import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import https from 'node:https';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { checkForUpdates, createUpdateFetcher } from '../lib/updates.mjs';
import { destroyProxyPools } from '../lib/proxy.mjs';
import {
  COMMON_PROXY_PORTS,
  DEFAULT_VERIFY_URL,
  detectLocalProxies,
  isTcpPortOpen,
  parseGsettingsProxy,
  parseMacScutilProxy,
  parseWindowsRegProxy,
  readEnvProxyCandidates,
  readSystemProxyCandidates,
  readWslHostIp,
  sanitizeProxyCandidate,
  verifyProxyCandidate
} from '../lib/proxy-detect.mjs';

function listenTcp(onConnection) {
  return new Promise((resolve, reject) => {
    const sockets = new Set();
    const server = net.createServer(socket => {
      sockets.add(socket);
      // Intentional protocol probes can reset a mock server connection on Windows.
      socket.on('error', err => { if (!['ECONNRESET', 'EPIPE'].includes(err.code)) throw err; });
      socket.once('close', () => sockets.delete(socket));
      onConnection(socket);
    });
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        port,
        activeSockets: () => sockets.size,
        close: () => new Promise(done => {
          server.close(() => done());
          for (const socket of sockets) socket.destroy();
        })
      });
    });
  });
}

function createSelfSignedCert(hostname) {
  const derLen = len => {
    if (len < 0x80) return Buffer.from([len]);
    const bytes = [];
    for (let n = len; n > 0; n >>= 8) bytes.unshift(n & 0xff);
    return Buffer.from([0x80 | bytes.length, ...bytes]);
  };
  const derTag = (tag, body) => Buffer.concat([Buffer.from([tag]), derLen(body.length), body]);
  const derSeq = (...items) => derTag(0x30, Buffer.concat(items));
  const derSet = (...items) => derTag(0x31, Buffer.concat(items));
  const derInt = num => {
    const bytes = [];
    let n = BigInt(num);
    do { bytes.unshift(Number(n & 0xffn)); n >>= 8n; } while (n > 0n);
    if (bytes[0] & 0x80) bytes.unshift(0x00);
    return derTag(0x02, Buffer.from(bytes));
  };
  const derOid = oid => {
    const parts = oid.split('.').map(Number);
    const out = [parts[0] * 40 + parts[1]];
    for (let i = 2; i < parts.length; i++) {
      let v = parts[i];
      const enc = [v & 0x7f];
      while ((v >>= 7) > 0) enc.unshift(0x80 | (v & 0x7f));
      out.push(...enc);
    }
    return derTag(0x06, Buffer.from(out));
  };
  const derBitString = buf => derTag(0x03, Buffer.concat([Buffer.from([0x00]), buf]));
  const derUtcTime = date => {
    const pad = n => String(n).padStart(2, '0');
    const s = `${String(date.getUTCFullYear()).slice(-2)}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
    return derTag(0x17, Buffer.from(s, 'ascii'));
  };

  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const spki = publicKey.export({ type: 'spki', format: 'der' });
  const sigAlg = derSeq(derOid('1.2.840.10045.4.3.2'));
  const name = derSeq(derSet(derSeq(derOid('2.5.4.3'), derTag(0x0c, Buffer.from(hostname, 'utf8')))));
  const now = Date.now();
  const validity = derSeq(derUtcTime(new Date(now - 86_400_000)), derUtcTime(new Date(now + 86_400_000)));
  const sanExt = derSeq(derOid('2.5.29.17'), derTag(0x04, derSeq(derTag(0x82, Buffer.from(hostname, 'ascii')))));
  const tbs = derSeq(derTag(0xa0, derInt(2)), derInt(1), sigAlg, name, validity, name, spki, derTag(0xa3, derSeq(sanExt)));
  const sig = crypto.sign('sha256', tbs, privateKey);
  const b64 = derSeq(tbs, sigAlg, derBitString(sig)).toString('base64').match(/.{1,64}/g).join('\n');
  return {
    key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
    cert: `-----BEGIN CERTIFICATE-----\n${b64}\n-----END CERTIFICATE-----\n`
  };
}

function listenHttps(options, handler) {
  return new Promise((resolve, reject) => {
    const server = https.createServer(options, handler);
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        port,
        close: () => new Promise(done => {
          server.close(() => done());
          server.closeAllConnections?.();
        })
      });
    });
  });
}

test('COMMON_PROXY_PORTS covers curated safe ports and excludes dev-server collision ports', () => {
  assert.deepEqual([...COMMON_PROXY_PORTS], [7897, 7890, 10808, 10809, 1080, 20171]);
  assert.equal(COMMON_PROXY_PORTS.includes(8080), false);
  assert.equal(COMMON_PROXY_PORTS.includes(8888), false);
  assert.equal(DEFAULT_VERIFY_URL, 'https://daily-cloudcode-pa.googleapis.com/');
});

test('updates tunnel release metadata and localized notes through Windows and macOS system proxies', async t => {
  const home = mkdtempSync(join(tmpdir(), 'agy-system-update-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const api = createSelfSignedCert('api.github.com');
  const raw = createSelfSignedCert('raw.githubusercontent.com');
  const targets = {
    'api.github.com': https.createServer(api, (_req, res) => res.end('{"tag_name":"v2.0.0"}')),
    'raw.githubusercontent.com': https.createServer(raw, (_req, res) => res.end('### v2.0.0\nNotes FR'))
  };
  const routes = [];
  const proxy = await listenTcp(socket => socket.once('data', data => {
    const host = data.toString().match(/^CONNECT ([\w.]+):443 /)?.[1];
    routes.push(host);
    socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    targets[host].emit('connection', socket);
  }));
  t.after(proxy.close);
  t.after(destroyProxyPools);
  for (const platform of ['win32', 'darwin']) {
    destroyProxyPools();
    routes.length = 0;
    const stdout = platform === 'win32'
      ? `    ProxyEnable REG_DWORD 0x1\r\n    ProxyServer REG_SZ 127.0.0.1:${proxy.port}\r\n`
      : `HTTPSEnable : 1\nHTTPSProxy : 127.0.0.1\nHTTPSPort : ${proxy.port}\n`;
    const fetcher = createUpdateFetcher({
      home, env: {}, tlsOptions: { ca: [api.cert, raw.cert] },
      readSystemProxies: () => readSystemProxyCandidates({ platform, execFile: async () => stdout }),
      fallback: () => assert.fail('unexpected direct request')
    });
    const result = await checkForUpdates({
      currentVersion: '1.0.0', project: { githubUrl: 'https://github.com/test/project' }, language: 'fr', fetcher
    });
    assert.equal(result.status, 'available');
    assert.equal(result.localizedNotes.fr, 'Notes FR');
    assert.deepEqual(routes, Object.keys(targets));
  }
});

test('updates prefer enabled settings then environment and retry direct when the system proxy stalls', async t => {
  const home = mkdtempSync(join(tmpdir(), 'agy-update-priority-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const calls = [];
  async function rejectingProxy(label) {
    const server = await listenTcp(socket => socket.once('data', () => {
      calls.push(label);
      socket.end('HTTP/1.1 407 Proxy Authentication Required\r\n\r\n');
    }));
    t.after(server.close);
    return `http://127.0.0.1:${server.port}`;
  }
  const savedProxy = await rejectingProxy('saved');
  const env = { HTTPS_PROXY: await rejectingProxy('env') };
  const staleProxy = await listenTcp(socket => socket.once('data', () => calls.push('stalled')));
  t.after(staleProxy.close);
  const data = join(home, '.gemini', 'antigravity', 'plugin_data', 'agy-powertools');
  mkdirSync(data, { recursive: true });
  const save = proxyEnabled => writeFileSync(join(data, 'settings.json'), JSON.stringify({ proxyEnabled, proxyUrl: savedProxy }));
  const fetcher = createUpdateFetcher({
    home, env,
    readSystemProxies: async () => {
      calls.push('system lookup');
      return [{ url: `http://127.0.0.1:${staleProxy.port}` }];
    },
    fallback: async (_url, options) => {
      options.signal.throwIfAborted();
      calls.push('direct');
      return new Response('ok');
    }
  });
  const request = async () => {
    const res = await fetcher('https://api.github.com/', { signal: AbortSignal.timeout(1000), timeoutMs: 1000 });
    assert.equal(await res.text(), 'ok');
    return calls.splice(0);
  };
  save(true);
  assert.deepEqual(await request(), ['saved', 'direct']);
  save(false);
  assert.deepEqual(await request(), ['env', 'direct']);
  delete env.HTTPS_PROXY;
  assert.deepEqual(await request(), ['system lookup', 'stalled', 'direct']);
  env.NO_PROXY = 'api.github.com';
  assert.deepEqual(await request(), ['direct']);

  const pending = createUpdateFetcher({
    home, env: {}, readSystemProxies: () => new Promise(() => {}),
    fallback: async (_url, { signal }) => { signal.throwIfAborted(); return 'direct'; }
  });
  assert.equal(await pending('https://api.github.com/', { signal: AbortSignal.timeout(1000), timeoutMs: 50 }), 'direct');
  const controller = new AbortController();
  const cancelled = pending('https://api.github.com/', { signal: controller.signal });
  controller.abort(new Error('cancelled update'));
  await assert.rejects(cancelled, /cancelled update/);
});

test('parseWindowsRegProxy requires ProxyEnable 0x1, parses single and scheme-mapped formats, strips secrets, and ignores ProxyOverride', () => {
  const disabled = `
HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings
    ProxyEnable    REG_DWORD    0x0
    ProxyServer    REG_SZ    127.0.0.1:7897
    ProxyOverride    REG_SZ    localhost;127.*;<local>
`;
  assert.deepEqual(parseWindowsRegProxy(disabled), []);

  const emptyServerFollowedByOverride = `
HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings
    ProxyEnable    REG_DWORD    0x1
    ProxyServer    REG_SZ    
    ProxyOverride    REG_SZ    127.0.0.1:7897
`;
  assert.deepEqual(parseWindowsRegProxy(emptyServerFollowedByOverride), []);

  const singleHostPort = `
HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings
    ProxyEnable    REG_DWORD    0x1
    ProxyServer    REG_SZ    127.0.0.1:7897
    ProxyOverride    REG_SZ    localhost;127.*;<local>
`;
  assert.deepEqual(parseWindowsRegProxy(singleHostPort), [
    { url: 'http://127.0.0.1:7897', protocol: 'http', host: '127.0.0.1', port: 7897, source: 'system' }
  ]);

  const schemeMapped = `
HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings
    ProxyEnable    REG_DWORD    0x00000001
    ProxyServer    REG_SZ    http=http://alice:topsecret@127.0.0.1:7890;https=127.0.0.1:7890;socks=127.0.0.1:7891;ftp=127.0.0.1:2121
`;
  const parsed = parseWindowsRegProxy(schemeMapped);
  assert.deepEqual(parsed, [
    { url: 'http://127.0.0.1:7890', protocol: 'http', host: '127.0.0.1', port: 7890, source: 'system' },
    { url: 'socks5://127.0.0.1:7891', protocol: 'socks5', host: '127.0.0.1', port: 7891, source: 'system' }
  ]);
  assert.equal(JSON.stringify(parsed).includes('topsecret'), false);

  const distinctSchemes = `
    ProxyEnable    REG_DWORD    1
    ProxyServer    REG_SZ    http=127.0.0.1:7890;https=https://corp.proxy:8443;socks=socks://user:pw@127.0.0.1:1080
`;
  assert.deepEqual(parseWindowsRegProxy(distinctSchemes), [
    { url: 'https://corp.proxy:8443', protocol: 'https', host: 'corp.proxy', port: 8443, source: 'system' },
    { url: 'http://127.0.0.1:7890', protocol: 'http', host: '127.0.0.1', port: 7890, source: 'system' },
    { url: 'socks5://127.0.0.1:1080', protocol: 'socks5', host: '127.0.0.1', port: 1080, source: 'system' }
  ]);
});

test('parseMacScutilProxy parses enabled HTTP/HTTPS/SOCKS entries, skips disabled entries, and deduplicates', () => {
  const scutilOut = `
<dictionary> {
  ExceptionsList : <array> {
    0 : 127.0.0.1
    1 : *.local
  }
  HTTPEnable : 1
  HTTPPort : 7897
  HTTPProxy : 127.0.0.1
  HTTPSEnable : 1
  HTTPSPort : 7897
  HTTPSProxy : 127.0.0.1
  SOCKSEnable : 1
  SOCKSPort : 7898
  SOCKSProxy : 127.0.0.1
}
`;
  assert.deepEqual(parseMacScutilProxy(scutilOut), [
    { url: 'http://127.0.0.1:7897', protocol: 'http', host: '127.0.0.1', port: 7897, source: 'system' },
    { url: 'socks5://127.0.0.1:7898', protocol: 'socks5', host: '127.0.0.1', port: 7898, source: 'system' }
  ]);

  const disabledScutil = `
<dictionary> {
  HTTPEnable : 0
  HTTPPort : 7890
  HTTPProxy : 127.0.0.1
  HTTPSEnable : 0
  HTTPSPort : 7890
  HTTPSProxy : 127.0.0.1
  SOCKSEnable : 0
  SOCKSPort : 1080
  SOCKSProxy : 127.0.0.1
}
`;
  assert.deepEqual(parseMacScutilProxy(disabledScutil), []);
});

test('parseGsettingsProxy and Linux readSystemProxyCandidates reject non-manual modes and query exact 2-arg subschemas', async () => {
  assert.deepEqual(parseGsettingsProxy({ mode: "'none'", httpHost: "'127.0.0.1'", httpPort: '7890' }), []);
  assert.deepEqual(parseGsettingsProxy({ mode: "'auto'", httpsHost: "'127.0.0.1'", httpsPort: '7890' }), []);
  assert.deepEqual(parseGsettingsProxy({ mode: '', httpHost: "'127.0.0.1'", httpPort: '7890' }), []);

  assert.deepEqual(parseGsettingsProxy({
    mode: "'manual'",
    httpsHost: "'127.0.0.1'",
    httpsPort: 'uint32 7897',
    httpHost: "'127.0.0.1'",
    httpPort: '7897',
    socksHost: "'127.0.0.1'",
    socksPort: 'int32 10808'
  }), [
    { url: 'http://127.0.0.1:7897', protocol: 'http', host: '127.0.0.1', port: 7897, source: 'system' },
    { url: 'socks5://127.0.0.1:10808', protocol: 'socks5', host: '127.0.0.1', port: 10808, source: 'system' }
  ]);

  // mode !== 'manual' MUST NOT invoke any subschema queries
  const callsWhenNone = [];
  const resNone = await readSystemProxyCandidates({
    platform: 'linux',
    isWsl: false,
    execFile: async (file, args, opts) => {
      callsWhenNone.push({ file, args, opts });
      return { stdout: "'none'\n" };
    }
  });
  assert.deepEqual(resNone, []);
  assert.equal(callsWhenNone.length, 1);
  assert.deepEqual(callsWhenNone[0].args, ['get', 'org.gnome.system.proxy', 'mode']);
  assert.equal(callsWhenNone[0].opts.shell, undefined);
  assert.equal(callsWhenNone[0].opts.windowsHide, true);

  // mode === 'manual' queries exact 2-arg subschemas (never 3-arg syntax)
  const callsWhenManual = [];
  const resManual = await readSystemProxyCandidates({
    platform: 'linux',
    isWsl: false,
    execFile: async (file, args) => {
      callsWhenManual.push([file, ...args]);
      const key = `${args[1]}.${args[2]}`;
      const table = {
        'org.gnome.system.proxy.mode': "'manual'\n",
        'org.gnome.system.proxy.https.host': "'127.0.0.1'\n",
        'org.gnome.system.proxy.https.port': '7897\n',
        'org.gnome.system.proxy.http.host': "''\n",
        'org.gnome.system.proxy.http.port': '0\n',
        'org.gnome.system.proxy.socks.host': "'127.0.0.1'\n",
        'org.gnome.system.proxy.socks.port': '1080\n'
      };
      return { stdout: table[key] || '' };
    }
  });
  assert.deepEqual(resManual, [
    { url: 'http://127.0.0.1:7897', protocol: 'http', host: '127.0.0.1', port: 7897, source: 'system' },
    { url: 'socks5://127.0.0.1:1080', protocol: 'socks5', host: '127.0.0.1', port: 1080, source: 'system' }
  ]);
  for (const call of callsWhenManual) {
    assert.equal(call[0], 'gsettings');
    assert.equal(call.length, 4, `expected 2-arg gsettings get <schema> <key>, got: ${call.join(' ')}`);
  }
});

test('readSystemProxyCandidates uses full %SystemRoot%\\System32\\reg.exe on win32 and /usr/sbin/scutil on darwin', async () => {
  const seen = [];
  await readSystemProxyCandidates({
    platform: 'win32',
    env: { SystemRoot: 'C:\\Windows' },
    execFile: async (file, args, opts) => {
      seen.push({ file, args, opts });
      return { stdout: '    ProxyEnable    REG_DWORD    0x1\n    ProxyServer    REG_SZ    127.0.0.1:7897\n' };
    }
  });
  assert.equal(seen[0].file, 'C:\\Windows\\System32\\reg.exe');
  assert.equal(seen[0].opts.windowsHide, true);
  assert.equal(seen[0].opts.shell, undefined);

  seen.length = 0;
  await readSystemProxyCandidates({
    platform: 'win32',
    env: {},
    execFile: async (file, args) => {
      seen.push({ file, args });
      return { stdout: '' };
    }
  });
  assert.equal(seen[0].file, 'reg.exe');

  seen.length = 0;
  await readSystemProxyCandidates({
    platform: 'darwin',
    execFile: async (file, args) => {
      seen.push({ file, args });
      return { stdout: '' };
    }
  });
  assert.equal(seen[0].file, '/usr/sbin/scutil');
  assert.deepEqual(seen[0].args, ['--proxy']);
});

test('readEnvProxyCandidates strips credentials, deduplicates canonically, and rejects unsafe or invalid URLs', () => {
  const candidates = readEnvProxyCandidates({
    HTTPS_PROXY: 'http://user:s3cr3t$pw@127.0.0.1:7897/',
    https_proxy: 'http://localhost:7897',
    HTTP_PROXY: 'http://192.168.1.50:7890',
    ALL_PROXY: 'socks5h://bob:hunter2@127.0.0.1:10808',
    all_proxy: 'socks5://127.0.0.1:10808'
  });

  assert.deepEqual(candidates, [
    { url: 'http://127.0.0.1:7897', protocol: 'http', host: '127.0.0.1', port: 7897, source: 'env' },
    { url: 'http://192.168.1.50:7890', protocol: 'http', host: '192.168.1.50', port: 7890, source: 'env' },
    { url: 'socks5h://127.0.0.1:10808', protocol: 'socks5h', host: '127.0.0.1', port: 10808, source: 'env' }
  ]);
  assert.equal(JSON.stringify(candidates).includes('s3cr3t'), false);
  assert.equal(JSON.stringify(candidates).includes('hunter2'), false);

  for (const bad of [
    '',
    '   ',
    '127.0.0.1:7897',
    'ftp://127.0.0.1:21',
    'socks4://127.0.0.1:1080',
    'http://127.0.0.1:7897/path',
    'http://127.0.0.1:7897?q=1',
    'http://127.0.0.1:7897;calc',
    'http://127.0.0.1:78\r\n97',
    'http://0.0.0.0:7897',
    'http://127.0.0.1:0'
  ]) {
    assert.equal(sanitizeProxyCandidate(bad), null, `expected rejected: ${JSON.stringify(bad)}`);
  }
});

test('WSL2 detects Windows host IP via /proc/net/route or /etc/resolv.conf, expands Windows system proxy, and scans both 127.0.0.1 and host IP', async () => {
  const routeContent = [
    'Iface\tDestination\tGateway\tFlags\tRefCnt\tUse\tMetric\tMask\tMTU\tWindow\tIRTT',
    'eth0\t00000000\t01A018AC\t0003\t0\t0\t0\t00000000\t0\t0\t0'
  ].join('\n');
  assert.equal(
    await readWslHostIp({ readFile: async path => (path === '/proc/net/route' ? routeContent : '') }),
    '172.24.160.1'
  );

  const resolvContent = '# generated by WSL\nnameserver 127.0.0.53\nnameserver 172.28.64.1\n';
  assert.equal(
    await readWslHostIp({
      readFile: async path => {
        if (path === '/proc/net/route') throw new Error('ENOENT');
        return resolvContent;
      }
    }),
    '172.28.64.1'
  );

  const regCalls = [];
  const sysCandidates = await readSystemProxyCandidates({
    platform: 'linux',
    isWsl: true,
    readFile: async path => (path === '/proc/net/route' ? routeContent : ''),
    execFile: async file => {
      regCalls.push(file);
      if (file === 'reg.exe') {
        const err = new Error('not found');
        err.code = 'ENOENT';
        throw err;
      }
      return { stdout: '    ProxyEnable    REG_DWORD    0x1\n    ProxyServer    REG_SZ    127.0.0.1:7897\n' };
    }
  });
  assert.deepEqual(regCalls, ['reg.exe', '/mnt/c/Windows/System32/reg.exe']);
  assert.deepEqual(sysCandidates, [
    { url: 'http://127.0.0.1:7897', protocol: 'http', host: '127.0.0.1', port: 7897, source: 'system' },
    { url: 'http://172.24.160.1:7897', protocol: 'http', host: '172.24.160.1', port: 7897, source: 'system' }
  ]);

  const scannedHosts = new Set();
  const wslResult = await detectLocalProxies({
    platform: 'linux',
    env: { WSL_DISTRO_NAME: 'Ubuntu' },
    ports: [7897],
    readFile: async path => (path === '/proc/net/route' ? routeContent : ''),
    execFile: async () => ({ stdout: '' }),
    checkTcpPort: async host => {
      scannedHosts.add(host);
      return host === '172.24.160.1';
    },
    probe: async url => ({ verified: url === 'http://172.24.160.1:7897', needsAuth: false, latencyMs: 14 })
  });
  assert.deepEqual([...scannedHosts].sort(), ['127.0.0.1', '172.24.160.1']);
  assert.equal(wslResult.recommended?.url, 'http://172.24.160.1:7897');
  assert.equal(wslResult.recommended?.source, 'port');

  // Non-WSL Linux must scan ONLY 127.0.0.1
  const nonWslHosts = new Set();
  await detectLocalProxies({
    platform: 'linux',
    isWsl: false,
    env: {},
    ports: [7897],
    execFile: async () => ({ stdout: "'none'\n" }),
    checkTcpPort: async host => {
      nonWslHosts.add(host);
      return false;
    }
  });
  assert.deepEqual([...nonWslHosts], ['127.0.0.1']);
});

test('real end-to-end verification rejects plain HTTP 200 dev servers and verifies real HTTP CONNECT, SOCKS5, and auth-required proxies', async () => {
  const verifyHost = 'verify-target.test';
  const { key, cert } = createSelfSignedCert(verifyHost);

  const httpsTarget = await listenHttps({ key, cert }, (_req, res) => {
    res.writeHead(204);
    res.end();
  });

  // 1. Plain HTTP dev server blindly replying 200 OK with HTML to CONNECT (keep-alive)
  const devServer200 = await listenTcp(socket => {
    socket.on('data', () => {
      if (!socket.destroyed && !socket.writableEnded) {
        socket.write('HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: 16\r\n\r\n<h1>Dev App</h1>');
      }
    });
  });

  // 1b. Plain HTTP dev server replying empty 200 OK then closing immediately
  const devServer200Close = await listenTcp(socket => {
    socket.once('data', () => {
      socket.end('HTTP/1.1 200 OK\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
    });
  });

  // 2. Plain HTTP dev server replying 405 Method Not Allowed
  const devServer405 = await listenTcp(socket => {
    socket.once('data', () => {
      socket.end('HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\n\r\n');
    });
  });

  // 3. HTTP proxy requiring authentication (HTTP 407)
  const httpAuthProxy = await listenTcp(socket => {
    socket.once('data', () => {
      socket.end('HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="corp"\r\n\r\n');
    });
  });

  // 4. SOCKS5 proxy requiring authentication (replies 0x05 0xFF)
  const socksAuthProxy = await listenTcp(socket => {
    socket.once('data', chunk => {
      if (chunk[0] === 0x05) socket.end(Buffer.from([0x05, 0xff]));
      else socket.destroy();
    });
  });

  // 5. Real working HTTP CONNECT proxy tunneling TLS to httpsTarget
  const httpProxy = await listenTcp(clientSocket => {
    let buf = Buffer.alloc(0);
    const onData = chunk => {
      buf = Buffer.concat([buf, chunk]);
      const endIdx = buf.indexOf('\r\n\r\n');
      if (endIdx === -1) return;
      clientSocket.off('data', onData);
      const line = buf.subarray(0, buf.indexOf('\r\n')).toString('latin1');
      if (!/^CONNECT\s+/i.test(line)) {
        clientSocket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
        return;
      }
      const leftover = buf.subarray(endIdx + 4);
      const upstream = net.connect(httpsTarget.port, '127.0.0.1', () => {
        clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        if (leftover.length) upstream.write(leftover);
        clientSocket.pipe(upstream);
        upstream.pipe(clientSocket);
      });
      upstream.on('error', () => clientSocket.destroy());
      clientSocket.on('error', () => upstream.destroy());
      upstream.on('close', () => clientSocket.destroy());
      clientSocket.on('close', () => upstream.destroy());
    };
    clientSocket.on('data', onData);
  });

  // 6. Real working SOCKS5-only proxy tunneling TLS to httpsTarget
  const socksProxy = await listenTcp(clientSocket => {
    let stage = 0;
    let buf = Buffer.alloc(0);
    const onData = chunk => {
      buf = Buffer.concat([buf, chunk]);
      if (stage === 0 && buf.length >= 2) {
        if (buf[0] !== 0x05) { clientSocket.destroy(); return; }
        const nmethods = buf[1];
        if (buf.length < 2 + nmethods) return;
        buf = buf.subarray(2 + nmethods);
        stage = 1;
        clientSocket.write(Buffer.from([0x05, 0x00]));
      }
      if (stage === 1 && buf.length >= 5) {
        if (buf[0] !== 0x05 || buf[1] !== 0x01 || buf[3] !== 0x03) { clientSocket.destroy(); return; }
        const hostLen = buf[4];
        const needed = 5 + hostLen + 2;
        if (buf.length < needed) return;
        const leftover = buf.subarray(needed);
        clientSocket.off('data', onData);
        const upstream = net.connect(httpsTarget.port, '127.0.0.1', () => {
          clientSocket.write(Buffer.from([0x05, 0x00, 0x00, 0x01, 127, 0, 0, 1, 0, 0]));
          if (leftover.length) upstream.write(leftover);
          clientSocket.pipe(upstream);
          upstream.pipe(clientSocket);
        });
        upstream.on('error', () => clientSocket.destroy());
        clientSocket.on('error', () => upstream.destroy());
        upstream.on('close', () => clientSocket.destroy());
        clientSocket.on('close', () => upstream.destroy());
      }
    };
    clientSocket.on('data', onData);
  });

  try {
    const verifyUrl = `https://${verifyHost}/`;
    const tlsOptions = { ca: cert };

    // Direct check: plain HTTP 200 dev servers MUST NOT verify!
    const devCheck = await verifyProxyCandidate(`http://127.0.0.1:${devServer200.port}`, { verifyUrl, tlsOptions, timeoutMs: 1500 });
    assert.equal(devCheck.verified, false);
    assert.equal(devCheck.needsAuth, false);
    const devCloseCheck = await verifyProxyCandidate(`http://127.0.0.1:${devServer200Close.port}`, { verifyUrl, tlsOptions, timeoutMs: 1500 });
    assert.equal(devCloseCheck.verified, false);
    assert.equal(devCloseCheck.needsAuth, false);

    // Full detection across all local servers using real TCP port checks + real TLS verification
    const result = await detectLocalProxies({
      platform: 'win32',
      env: { HTTPS_PROXY: `http://secret:token@127.0.0.1:${httpProxy.port}` },
      execFile: async () => ({
        stdout: `    ProxyEnable    REG_DWORD    0x1\n    ProxyServer    REG_SZ    127.0.0.1:${devServer200.port}\n`
      }),
      ports: [devServer200.port, devServer200Close.port, devServer405.port, httpAuthProxy.port, socksAuthProxy.port, socksProxy.port],
      verifyUrl,
      tlsOptions,
      timeoutMs: 4500
    });

    assert.equal(result.ok, true);
    const urls = result.candidates.map(c => c.url);
    assert.equal(urls.includes(`http://127.0.0.1:${devServer200.port}`), false, 'HTTP 200 dev server must be filtered out');
    assert.equal(urls.includes(`http://127.0.0.1:${devServer200Close.port}`), false, 'HTTP 200 close dev server must be filtered out');
    assert.equal(urls.includes(`http://127.0.0.1:${devServer405.port}`), false, 'HTTP 405 dev server must be filtered out');

    // Verified HTTP proxy from env (credentials stripped) ranks above verified SOCKS5 from port scan
    assert.equal(result.recommended?.url, `http://127.0.0.1:${httpProxy.port}`);
    assert.equal(result.recommended?.source, 'env');
    assert.equal(result.recommended?.verified, true);
    assert.equal(result.recommended?.needsAuth, false);

    const socksHit = result.candidates.find(c => c.port === socksProxy.port);
    assert.equal(socksHit?.protocol, 'socks5');
    assert.equal(socksHit?.source, 'port');
    assert.equal(socksHit?.verified, true);

    const httpAuthHit = result.candidates.find(c => c.port === httpAuthProxy.port);
    assert.equal(httpAuthHit?.verified, false);
    assert.equal(httpAuthHit?.needsAuth, true);

    const socksAuthHit = result.candidates.find(c => c.port === socksAuthProxy.port);
    assert.equal(socksAuthHit?.protocol, 'socks5');
    assert.equal(socksAuthHit?.verified, false);
    assert.equal(socksAuthHit?.needsAuth, true);

    // When ONLY dev servers and auth-required proxies exist, recommended MUST be null
    const authOnly = await detectLocalProxies({
      platform: 'linux',
      isWsl: false,
      env: {},
      execFile: async () => ({ stdout: "'none'\n" }),
      ports: [devServer200.port, httpAuthProxy.port],
      verifyUrl,
      tlsOptions,
      timeoutMs: 3000
    });
    assert.equal(authOnly.ok, true);
    assert.equal(authOnly.recommended, null);
    assert.equal(authOnly.candidates.length, 1);
    assert.equal(authOnly.candidates[0].needsAuth, true);
    assert.equal(authOnly.candidates[0].port, httpAuthProxy.port);

    // Wrong-scheme system candidate (http:// on a SOCKS5-only open port) falls back to socks5://
    const wrongScheme = await detectLocalProxies({
      platform: 'win32',
      env: {},
      execFile: async () => ({
        stdout: `    ProxyEnable    REG_DWORD    0x1\n    ProxyServer    REG_SZ    127.0.0.1:${socksProxy.port}\n`
      }),
      ports: [socksProxy.port],
      verifyUrl,
      tlsOptions,
      timeoutMs: 3000
    });
    assert.equal(wrongScheme.recommended?.url, `socks5://127.0.0.1:${socksProxy.port}`);
    assert.equal(wrongScheme.recommended?.verified, true);
  } finally {
    await Promise.all([
      httpsTarget.close(),
      devServer200.close(),
      devServer200Close.close(),
      devServer405.close(),
      httpAuthProxy.close(),
      socksAuthProxy.close(),
      httpProxy.close(),
      socksProxy.close()
    ]);
  }
});

test('detectLocalProxies ranks verified candidates by source (system > env > port) then latency, and rejects tunnelOk-only results', async () => {
  const result = await detectLocalProxies({
    platform: 'win32',
    env: {
      HTTPS_PROXY: 'http://127.0.0.1:7890',
      HTTP_PROXY: 'http://127.0.0.1:10809'
    },
    execFile: async () => ({
      stdout: '    ProxyEnable    REG_DWORD    0x1\n    ProxyServer    REG_SZ    127.0.0.1:7897\n'
    }),
    ports: [7897, 7890, 10808, 1080, 20171],
    checkTcpPort: async () => true,
    probe: async url => {
      const mock = {
        'http://127.0.0.1:7897': { verified: true, needsAuth: false, latencyMs: 80 },       // system (slower, still beats env!)
        'http://127.0.0.1:7890': { verified: true, needsAuth: false, latencyMs: 5 },        // env
        'http://127.0.0.1:10809': { verified: false, needsAuth: true, latencyMs: 2 },       // env needsAuth
        'http://127.0.0.1:10808': { ok: true, tunnelOk: true, latencyMs: 1 },               // tunnelOk WITHOUT verified -> rejected!
        'socks5://127.0.0.1:10808': { ok: true, tunnelOk: true, latencyMs: 1 },             // tunnelOk WITHOUT verified -> rejected!
        'http://127.0.0.1:1080': { verified: false, needsAuth: false, latencyMs: 4 },       // fails HTTP, falls back to SOCKS5
        'socks5://127.0.0.1:1080': { verified: true, needsAuth: false, latencyMs: 25 },     // port verified (slower)
        'http://127.0.0.1:20171': { verified: true, needsAuth: false, latencyMs: 10 }       // port verified (faster)
      };
      return mock[url] || { verified: false, needsAuth: false, latencyMs: 3 };
    }
  });

  assert.equal(result.ok, true);
  assert.deepEqual(
    result.candidates.map(c => ({ url: c.url, source: c.source, verified: c.verified, needsAuth: c.needsAuth, latencyMs: c.latencyMs })),
    [
      { url: 'http://127.0.0.1:7897', source: 'system', verified: true, needsAuth: false, latencyMs: 80 },
      { url: 'http://127.0.0.1:7890', source: 'env', verified: true, needsAuth: false, latencyMs: 5 },
      { url: 'http://127.0.0.1:20171', source: 'port', verified: true, needsAuth: false, latencyMs: 10 },
      { url: 'socks5://127.0.0.1:1080', source: 'port', verified: true, needsAuth: false, latencyMs: 25 },
      { url: 'http://127.0.0.1:10809', source: 'env', verified: false, needsAuth: true, latencyMs: 2 }
    ]
  );
  assert.equal(result.recommended?.url, 'http://127.0.0.1:7897');
});

test('AbortSignal and timeout budget cleanly abort hanging probes and destroy sockets without leaks', async () => {
  // Pre-aborted signal performs zero work
  const preAborted = new AbortController();
  preAborted.abort(new Error('cancelled'));
  let workCalled = false;
  const abortedRes = await detectLocalProxies({
    signal: preAborted.signal,
    execFile: async () => { workCalled = true; return { stdout: '' }; },
    checkTcpPort: async () => { workCalled = true; return true; },
    probe: async () => { workCalled = true; return { verified: true, latencyMs: 1 }; }
  });
  assert.deepEqual(abortedRes, { ok: true, candidates: [], recommended: null });
  assert.equal(workCalled, false);

  // Hanging blackhole TCP server drains incoming bytes without ever replying
  const blackhole = await listenTcp(socket => { socket.resume(); });
  try {
    const t0 = Date.now();
    const res = await detectLocalProxies({
      platform: 'linux',
      isWsl: false,
      env: {},
      execFile: async () => ({ stdout: "'none'\n" }),
      ports: [blackhole.port],
      timeoutMs: 250,
      probeTimeoutMs: 200
    });
    const elapsed = Date.now() - t0;
    assert.deepEqual(res, { ok: true, candidates: [], recommended: null });
    assert.ok(elapsed < 1500, `expected prompt timeout cleanup, took ${elapsed}ms`);

    // Confirm fast TCP pre-check itself cleans up immediately
    const open = await isTcpPortOpen('127.0.0.1', blackhole.port, { timeoutMs: 200 });
    assert.equal(open, true);

    await new Promise(resolve => setTimeout(resolve, 40));
    assert.equal(blackhole.activeSockets(), 0, 'all client sockets must be closed after abort/timeout');
  } finally {
    await blackhole.close();
  }
});

test('lib/proxy-detect.mjs adheres to async-only, no-shell, no-Chinese-string, and no-middle-dot hygiene rules', async () => {
  const sourcePath = fileURLToPath(new URL('../lib/proxy-detect.mjs', import.meta.url));
  const source = await readFile(sourcePath, 'utf8');

  assert.equal(/\b(?:spawnSync|execFileSync|execSync|readFileSync)\b/.test(source), false, 'must be 100% async');
  assert.equal(/shell\s*:\s*true/.test(source), false, 'must never use shell: true');
  assert.equal(source.includes('\u00b7'), false, 'must never use middle dot separator');
  assert.equal(/[\u4e00-\u9fff]/.test(source), false, 'must not contain hardcoded Chinese strings');
});
