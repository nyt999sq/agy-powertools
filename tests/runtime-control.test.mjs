import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { nativeBundleHash } from '../lib/native-host.mjs';
import { verifyRendererReadiness, waitForRuntime } from '../lib/runtime-control.mjs';

const installed = fileURLToPath(new URL('../', import.meta.url));
const version = JSON.parse(readFileSync(join(installed, 'plugin.json'), 'utf8')).version;
const hash = nativeBundleHash();
const token = 'a'.repeat(48);
const healthUrl = 'http://127.0.0.1:45679/health';
const origin = 'https://127.0.0.1:45680';
const healthy = { id: 'agy-powertools', version, healthy: true };
const rendererReady = { ...healthy, verification: 'renderer' };
const healthTimeout = () => { throw new DOMException('Test health timeout', 'TimeoutError'); };

function runtimeFixture(t, pid = process.pid) {
  const directory = mkdtempSync(join(tmpdir(), 'agy-runtime-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const file = join(directory, `${pid}-aced.json`);
  const record = { id: 'agy-powertools', version, port: 45679, token };
  writeFileSync(file, JSON.stringify(record));
  return { directory, file, record };
}

async function rendererFixture(t, directory) {
  const portFile = join(directory, 'DevToolsActivePort');
  const page = { type: 'page', title: 'Antigravity', url: origin + '/c/test' };
  const plugin = { version, bundleHash: hash, status: { healthy: true } };
  const adapter = { version };
  const window = {};
  window.top = window;
  const renderer = { page, plugin, adapter, window, location: { origin }, sockets: [], evaluations: [], mode: 'ready', redirects: 0 };
  const server = createServer((request, response) => {
    if (request.url === '/redirected') renderer.redirects++;
    if (renderer.mode === 'discovery-redirect' && request.url === '/json/list') {
      response.writeHead(302, { location: '/redirected' }).end();
      return;
    }
    response.end(JSON.stringify([page]));
  });
  server.on('upgrade', (request, socket) => {
    const closed = once(socket, 'close');
    socket.on('end', () => socket.end());
    socket.resume();
    renderer.sockets.push({ socket, closed });
    if (request.url === '/redirected') renderer.redirects++;
    if (renderer.mode === 'connecting') return;
    if (renderer.mode === 'error') return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    if (renderer.mode === 'socket-redirect' && request.url !== '/redirected') {
      return socket.end('HTTP/1.1 302 Found\r\nLocation: /redirected\r\nConnection: close\r\n\r\n');
    }
    const key = createHash('sha1').update(request.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${key}\r\n\r\n`);
    let received = Buffer.alloc(0), evaluated = false;
    socket.on('data', data => {
      if (evaluated) return;
      received = Buffer.concat([received, data]);
      if (received.length < 8) return;
      const length = received.readUInt16BE(2);
      if (received.length < length + 8) return;
      const requestBody = received.subarray(8, length + 8).map((byte, index) => byte ^ received[4 + index % 4]);
      const evaluation = JSON.parse(requestBody);
      evaluated = true;
      renderer.evaluations.push(evaluation);
      if (renderer.mode === 'evaluating') return;
      const value = runInNewContext(evaluation.params.expression, {
        window, location: renderer.location, __agyPowertools: plugin, __agyNativeAdapter: adapter
      });
      const reply = Buffer.from(JSON.stringify({ id: evaluation.id, result: { result: { value } } }));
      const header = Buffer.from([0x81, 126, reply.length >> 8, reply.length & 255]);
      socket.write(Buffer.concat([header, reply]));
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    for (const { socket } of renderer.sockets) socket.destroy();
    await new Promise(resolve => server.close(resolve));
  });
  const port = server.address().port;
  writeFileSync(portFile, `${port}\n`);
  page.webSocketDebuggerUrl = `ws://127.0.0.1:${port}/devtools/page/test`;
  return Object.assign(renderer, { port, verify: options => verifyRendererReadiness({ installed, portFile }, version, options) });
}

test('normal authenticated runtime health succeeds without renderer discovery', async t => {
  const { directory } = runtimeFixture(t);
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, healthUrl);
    assert.equal(options.headers.authorization, `Bearer ${token}`);
    return Response.json(healthy);
  });
  const verifyRenderer = t.mock.fn();
  assert.deepEqual(await waitForRuntime(directory, version, { verifyRenderer }), healthy);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(verifyRenderer.mock.callCount(), 0);
});

test('runtime health timeout accepts a verified renderer while the same sidecar stays alive', { timeout: 5000 }, async t => {
  const { directory } = runtimeFixture(t);
  const renderer = await rendererFixture(t, directory);
  const fetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === healthUrl) healthTimeout();
    return fetch(url, options);
  });
  assert.deepEqual(await waitForRuntime(directory, version, { timeout: 500, verifyRenderer: renderer.verify }), rendererReady);
  assert.equal(renderer.evaluations.length, 1);
  assert.equal(renderer.evaluations[0].method, 'Runtime.evaluate');
  assert.equal(renderer.evaluations[0].params.returnByValue, true);
  await renderer.sockets[0].closed;
});

test('a health response body aborted by the deadline can use renderer verification', async t => {
  const { directory } = runtimeFixture(t);
  t.mock.method(globalThis, 'fetch', async (url, { signal }) => ({
    async json() {
      await once(signal, 'abort');
      throw new DOMException('Health body aborted', 'AbortError');
    }
  }));
  const keepAlive = setTimeout(() => {}, 3000);
  t.after(() => clearTimeout(keepAlive));
  const verifyRenderer = t.mock.fn(async () => rendererReady);
  assert.deepEqual(await waitForRuntime(directory, version, { verifyRenderer }), rendererReady);
  assert.equal(verifyRenderer.mock.callCount(), 1);
});

test('non-timeout health errors do not trigger renderer verification', async t => {
  const { directory } = runtimeFixture(t);
  t.mock.method(globalThis, 'fetch', async () => { throw Error('Connection refused'); });
  const verifyRenderer = t.mock.fn(async () => rendererReady);
  await assert.rejects(waitForRuntime(directory, version, { timeout: 100, verifyRenderer }), /新版本未能正常启动/);
  assert.equal(verifyRenderer.mock.callCount(), 0);
});

test('a verified renderer cannot rescue a sidecar that exits during verification', async t => {
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 60000)'], { windowsHide: true });
  const exit = once(child, 'exit');
  t.after(async () => { if (child.exitCode === null && child.signalCode === null) child.kill(); await exit; });
  await once(child, 'spawn');
  const { directory, file } = runtimeFixture(t, child.pid);
  // The stale record remains after the child exits.
  let healthChecks = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    if (++healthChecks === 1) return Response.json({ ...healthy, healthy: false });
    healthTimeout();
  });
  const verifyRenderer = t.mock.fn(async () => {
    assert.equal(child.kill(), true);
    await exit;
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).token, token);
    return rendererReady;
  });
  await assert.rejects(waitForRuntime(directory, version, { timeout: 400, verifyRenderer }), /新版本未能正常启动/);
  assert.equal(verifyRenderer.mock.callCount(), 1);
});

test('runtime identity must still match after the renderer probe', async t => {
  const { directory, file, record } = runtimeFixture(t);
  t.mock.method(globalThis, 'fetch', async () => healthTimeout());
  const verifyRenderer = t.mock.fn(async () => {
    writeFileSync(file, JSON.stringify({ ...record, token: 'b'.repeat(48) }));
    return rendererReady;
  });
  await assert.rejects(waitForRuntime(directory, version, { timeout: 100, verifyRenderer }), /新版本未能正常启动/);
  assert.equal(verifyRenderer.mock.callCount(), 1);
});

test('renderer verification requires the installed version, fingerprint, adapter, origin and strict health', async t => {
  const { directory } = runtimeFixture(t);
  const renderer = await rendererFixture(t, directory);
  for (const [object, property, invalid] of [
    [renderer.plugin, 'version', 'previous'],
    [renderer.plugin, 'bundleHash', '0'.repeat(16)],
    [renderer.adapter, 'version', 'previous'],
    [renderer.plugin.status, 'healthy', false],
    [renderer.plugin.status, 'healthy', 'true'],
    [renderer.location, 'origin', 'https://example.invalid'],
    [renderer.window, 'top', {}]
  ]) {
    const original = object[property];
    object[property] = invalid;
    assert.equal(await renderer.verify(), null, property);
    object[property] = original;
  }
  const { port } = renderer;
  const previousCount = renderer.sockets.length;
  const targetCount = renderer.evaluations.length;
  for (const endpoint of [`ws://example.invalid:${port}/devtools/page/test`,
    `ws://127.0.0.1:${port === 65535 ? port - 1 : port + 1}/devtools/page/test`,
    `wss://127.0.0.1:${port}/devtools/page/test`]) {
    renderer.page.webSocketDebuggerUrl = endpoint;
    assert.equal(await renderer.verify(), null);
    assert.equal(renderer.sockets.length, previousCount);
  }
  renderer.page.webSocketDebuggerUrl = `ws://localhost:${port}/devtools/page/test`;
  assert.deepEqual(await renderer.verify(), rendererReady);
  renderer.page.url = 'https://example.invalid/c/test';
  assert.equal(await renderer.verify(), null);
  assert.equal(renderer.evaluations.length, targetCount + 1);
});

test('renderer probe closes sockets when connection or evaluation stalls or fails', { timeout: 5000 }, async t => {
  const { directory } = runtimeFixture(t);
  const renderer = await rendererFixture(t, directory);
  for (const mode of ['connecting', 'evaluating', 'error']) {
    renderer.mode = mode;
    const previousCount = renderer.sockets.length;
    assert.equal(await renderer.verify({ timeout: 400 }), null, mode);
    assert.equal(renderer.sockets.length, previousCount + 1, mode);
    await renderer.sockets.at(-1).closed;
  }
  assert.equal(renderer.evaluations.length, 1);
});

test('renderer discovery and WebSocket handshakes do not follow redirects', async t => {
  const { directory } = runtimeFixture(t);
  const renderer = await rendererFixture(t, directory);
  renderer.mode = 'discovery-redirect';
  assert.equal(await renderer.verify(), null);
  assert.equal(renderer.sockets.length, 0);
  renderer.mode = 'socket-redirect';
  assert.equal(await renderer.verify(), null);
  assert.equal(renderer.sockets.length, 1);
  assert.equal(renderer.redirects, 0);
});
