import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  buildCodexChildEnv,
  buildCodexResumeCommand,
  clearCodexCaches,
  CODEX_BINARY_CACHE_TTL_MS,
  CODEX_MODELS_CACHE_TTL_MS,
  detectCodexBinary,
  inferContextWindowLimit,
  listCodexModels,
  normalizeCodexModelEntry,
  readCodexConfigDefaults,
  readCodexDesktopEnabledEfforts,
  readCodexModelsCache,
  readCodexRolloutContext,
  runCodexAppServer,
  runCodexExec,
  runCodexTurn
} from '../lib/codex-bridge.mjs';

function makeTempDir(prefix = 'agy-codex-test-') {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  return {
    dir,
    clean: () => rmSync(dir, { recursive: true, force: true })
  };
}

function makeFakeSpawnForNodeScript(scriptPath, expectedBin) {
  return (cmd, args, opts) => {
    assert.equal(cmd, expectedBin);
    assert.equal(opts?.shell, false);
    assert.equal(opts?.windowsHide, true);
    return spawn(process.execPath, [scriptPath, ...args], {
      ...opts,
      shell: false,
      windowsHide: true
    });
  };
}

test('detectCodexBinary probes PATH, MSIX, LOCALAPPDATA, macOS/Linux paths, enforces exit code 0, and respects 20s TTL cache', async () => {
  clearCodexCaches();
  let clock = 100_000;
  let probeCalls = 0;

  // 1. Strictly requires exit code 0: all probes failing must NEVER report available: true
  const noneRes = await detectCodexBinary({
    platform: 'win32',
    home: 'C:\\FakeHome',
    env: { LOCALAPPDATA: 'C:\\FakeLocal', PATH: 'C:\\FakeBin' },
    now: () => clock,
    existsFn: p => p.endsWith('codex.exe'),
    execFn: async (cmd, args) => {
      probeCalls += 1;
      if (cmd === 'where.exe') return { ok: true, exitCode: 0, stdout: 'C:\\FakeBin\\codex.exe\r\n', stderr: '' };
      if (args[0] === '--version') return { ok: false, exitCode: 1, stdout: 'broken binary', stderr: 'crash' };
      return { ok: false, exitCode: 1, stdout: '', stderr: '' };
    }
  });
  assert.equal(noneRes.available, false);
  assert.equal(noneRes.path, '');
  assert.equal(noneRes.version, '');
  assert.equal(noneRes.source, '');
  assert.equal(noneRes.fromPath, false);
  const callsAfterFirst = probeCalls;

  // Within 20s TTL -> cached result, zero additional probes
  clock += CODEX_BINARY_CACHE_TTL_MS - 1000;
  const cachedRes = await detectCodexBinary({
    platform: 'win32',
    home: 'C:\\FakeHome',
    env: { LOCALAPPDATA: 'C:\\FakeLocal', PATH: 'C:\\FakeBin' },
    now: () => clock,
    existsFn: () => true,
    execFn: async () => {
      probeCalls += 1;
      return { ok: true, exitCode: 0, stdout: 'codex-cli 9.9.9\n', stderr: '' };
    }
  });
  assert.equal(cachedRes.available, false);
  assert.equal(probeCalls, callsAfterFirst);

  // force: true bypasses TTL cache -> finds Windows Store MSIX binary as codex-desktop
  const msixInstall = 'C:\\Program Files\\WindowsApps\\OpenAI.Codex_1.0.0';
  const msixExe = join(msixInstall, 'app', 'resources', 'codex.exe');
  const msixRes = await detectCodexBinary({
    force: true,
    platform: 'win32',
    home: 'C:\\FakeHome',
    env: { LOCALAPPDATA: 'C:\\FakeLocal', PATH: 'C:\\FakeBin' },
    now: () => clock,
    existsFn: p => p === msixExe || p === join('C:\\FakeHome', '.codex'),
    execFn: async (cmd, args) => {
      if (cmd === 'where.exe') return { ok: false, exitCode: 1, stdout: '', stderr: '' };
      if (cmd === 'powershell.exe') return { ok: true, exitCode: 0, stdout: `${msixInstall}\r\n`, stderr: '' };
      if (cmd === msixExe && args[0] === '--version') {
        return { ok: true, exitCode: 0, stdout: 'codex-cli 0.171.0-alpha.13.2\n', stderr: '' };
      }
      return { ok: false, exitCode: 1, stdout: '', stderr: '' };
    }
  });
  assert.equal(msixRes.available, true);
  assert.equal(msixRes.path, msixExe);
  assert.equal(msixRes.version, '0.171.0-alpha.13.2');
  assert.equal(msixRes.source, 'codex-desktop');
  assert.equal(msixRes.fromPath, false);
  assert.equal(msixRes.hasCodexHome, true);

  // After TTL expires -> re-probes and picks up LOCALAPPDATA desktop install
  clock += CODEX_BINARY_CACHE_TTL_MS + 1;
  const localDesktopExe = join('C:\\FakeLocal', 'Programs', 'Codex', 'resources', 'codex.exe');
  const localRes = await detectCodexBinary({
    platform: 'win32',
    home: 'C:\\FakeHome',
    env: { LOCALAPPDATA: 'C:\\FakeLocal', PATH: 'C:\\FakeBin' },
    now: () => clock,
    existsFn: p => p === localDesktopExe,
    execFn: async (cmd, args) => {
      if (cmd === localDesktopExe && args[0] === '--version') {
        return { ok: true, exitCode: 0, stdout: 'codex 1.2.3\n', stderr: '' };
      }
      return { ok: false, exitCode: 1, stdout: '', stderr: '' };
    }
  });
  assert.equal(localRes.available, true);
  assert.equal(localRes.path, localDesktopExe);
  assert.equal(localRes.version, '1.2.3');
  assert.equal(localRes.source, 'codex-desktop');
  assert.equal(localRes.fromPath, false);

  // macOS Desktop bundle detection
  const macExe = '/Applications/Codex.app/Contents/Resources/codex';
  const macRes = await detectCodexBinary({
    force: true,
    platform: 'darwin',
    home: '/Users/tester',
    env: { PATH: '/usr/bin' },
    existsFn: p => p === macExe,
    execFn: async (cmd, args) => {
      if (cmd === 'which') return { ok: false, exitCode: 1, stdout: '', stderr: '' };
      if (cmd === macExe && args[0] === '--version') {
        return { ok: true, exitCode: 0, stdout: 'codex-cli 0.99.0\n', stderr: '' };
      }
      return { ok: false, exitCode: 1, stdout: '', stderr: '' };
    }
  });
  assert.equal(macRes.available, true);
  assert.equal(macRes.path, macExe);
  assert.equal(macRes.source, 'codex-desktop');
  assert.equal(macRes.fromPath, false);

  // Linux PATH detection
  const linuxBin = '/usr/local/bin/codex';
  const linuxRes = await detectCodexBinary({
    force: true,
    platform: 'linux',
    home: '/home/tester',
    env: { PATH: '/usr/local/bin' },
    existsFn: () => false,
    execFn: async (cmd, args) => {
      if (cmd === 'which') return { ok: true, exitCode: 0, stdout: `${linuxBin}\n`, stderr: '' };
      if (cmd === linuxBin && args[0] === '--version') {
        return { ok: true, exitCode: 0, stdout: 'codex-cli 0.88.1\n', stderr: '' };
      }
      return { ok: false, exitCode: 1, stdout: '', stderr: '' };
    }
  });
  assert.equal(linuxRes.available, true);
  assert.equal(linuxRes.path, linuxBin);
  assert.equal(linuxRes.source, 'codex-cli');
  assert.equal(linuxRes.fromPath, true);
});

test('detectCodexBinary resolves native codex.exe from Windows npm shims and APPDATA\\npm fallback without spawning .cmd shims', async () => {
  clearCodexCaches();
  const npmPrefix = 'D:\\npm-global';
  const nestedX64Exe = join(
    npmPrefix,
    'node_modules',
    '@openai',
    'codex',
    'node_modules',
    '@openai',
    'codex-win32-x64',
    'vendor',
    'x86_64-pc-windows-msvc',
    'bin',
    'codex.exe'
  );
  const probedCommands = [];
  const shimRes = await detectCodexBinary({
    force: true,
    platform: 'win32',
    arch: 'x64',
    home: 'C:\\FakeHome',
    env: { LOCALAPPDATA: 'C:\\FakeLocal', APPDATA: 'C:\\FakeRoaming', PATH: npmPrefix },
    existsFn: p => p === nestedX64Exe || p === join('C:\\FakeHome', '.codex'),
    execFn: async (cmd, args) => {
      probedCommands.push(cmd);
      if (cmd === 'where.exe') {
        return { ok: true, exitCode: 0, stdout: `${npmPrefix}\\codex\r\n${npmPrefix}\\codex.cmd\r\n`, stderr: '' };
      }
      if (cmd === nestedX64Exe && args[0] === '--version') {
        return { ok: true, exitCode: 0, stdout: 'codex-cli 0.171.0\n', stderr: '' };
      }
      return { ok: false, exitCode: 1, stdout: '', stderr: '' };
    }
  });
  assert.equal(shimRes.available, true);
  assert.equal(shimRes.path, nestedX64Exe);
  assert.equal(shimRes.version, '0.171.0');
  assert.equal(shimRes.source, 'codex-cli');
  assert.equal(shimRes.fromPath, true);
  assert.equal(shimRes.hasCodexHome, true);
  assert.equal(probedCommands.includes(`${npmPrefix}\\codex`), false);
  assert.equal(probedCommands.includes(`${npmPrefix}\\codex.cmd`), false);
  assert.equal(probedCommands.includes('powershell.exe'), false);

  // Fallback to %APPDATA%\npm when where.exe finds nothing (hoisted arm64 layout)
  const hoistedArmExe = join(
    'C:\\FakeRoaming',
    'npm',
    'node_modules',
    '@openai',
    'codex-win32-arm64',
    'vendor',
    'aarch64-pc-windows-msvc',
    'bin',
    'codex.exe'
  );
  const appDataRes = await detectCodexBinary({
    force: true,
    platform: 'win32',
    arch: 'arm64',
    home: 'C:\\FakeHome',
    env: { LOCALAPPDATA: 'C:\\FakeLocal', APPDATA: 'C:\\FakeRoaming', PATH: 'C:\\Windows\\System32' },
    existsFn: p => p === hoistedArmExe,
    execFn: async (cmd, args) => {
      if (cmd === hoistedArmExe && args[0] === '--version') {
        return { ok: true, exitCode: 0, stdout: 'codex-cli 0.172.0\n', stderr: '' };
      }
      return { ok: false, exitCode: 1, stdout: '', stderr: '' };
    }
  });
  assert.equal(appDataRes.available, true);
  assert.equal(appDataRes.path, hoistedArmExe);
  assert.equal(appDataRes.version, '0.172.0');
  assert.equal(appDataRes.source, 'codex-cli');
  assert.equal(appDataRes.fromPath, false);

  // Legacy @openai/codex/vendor/<triple>/bin/codex.exe layout from PATH shim
  const legacyX64Exe = join(
    npmPrefix,
    'node_modules',
    '@openai',
    'codex',
    'vendor',
    'x86_64-pc-windows-msvc',
    'bin',
    'codex.exe'
  );
  const legacyRes = await detectCodexBinary({
    force: true,
    platform: 'win32',
    arch: 'x64',
    home: 'C:\\FakeHome',
    env: { LOCALAPPDATA: 'C:\\FakeLocal', APPDATA: 'C:\\FakeRoaming', PATH: npmPrefix },
    existsFn: p => p === legacyX64Exe,
    execFn: async (cmd, args) => {
      if (cmd === 'where.exe') {
        return { ok: true, exitCode: 0, stdout: `${npmPrefix}\\codex.cmd\r\n`, stderr: '' };
      }
      if (cmd === legacyX64Exe && args[0] === '--version') {
        return { ok: true, exitCode: 0, stdout: 'codex-cli 0.160.0\n', stderr: '' };
      }
      return { ok: false, exitCode: 1, stdout: '', stderr: '' };
    }
  });
  assert.equal(legacyRes.available, true);
  assert.equal(legacyRes.path, legacyX64Exe);
  assert.equal(legacyRes.version, '0.160.0');
  assert.equal(legacyRes.source, 'codex-cli');
  assert.equal(legacyRes.fromPath, true);
});

test('detectCodexBinary and listCodexModels surface an actionable status when Windows Store OpenAI.Codex fails with EACCES/Access is denied', async () => {
  clearCodexCaches();
  const msixInstall = 'C:\\Program Files\\WindowsApps\\OpenAI.Codex_26.1120.6357.0_x64__2p2nqsd0c76g0';
  const msixExe = join(msixInstall, 'app', 'resources', 'codex.exe');

  // 1. Only Microsoft Store OpenAI.Codex is found and spawn emits EACCES
  const blockedModels = await listCodexModels({
    force: true,
    platform: 'win32',
    arch: 'x64',
    home: 'C:\\FakeHome',
    env: { LOCALAPPDATA: 'C:\\FakeLocal', APPDATA: 'C:\\FakeRoaming', PATH: 'C:\\Windows\\System32' },
    existsFn: p => p === msixExe || p === join('C:\\FakeHome', '.codex'),
    spawnFn: cmd => {
      const child = new EventEmitter();
      child.stdout = new PassThrough();
      child.stderr = new PassThrough();
      child.exitCode = null;
      child.killed = false;
      child.kill = () => { child.killed = true; };
      queueMicrotask(() => {
        if (cmd === 'where.exe') {
          child.exitCode = 1;
          child.emit('close', 1);
          return;
        }
        if (cmd === 'powershell.exe') {
          child.stdout.end(`${msixInstall}\r\n`);
          child.stderr.end();
          child.exitCode = 0;
          child.emit('close', 0);
          return;
        }
        if (cmd === msixExe) {
          const err = new Error(`spawn ${msixExe} EACCES`);
          err.code = 'EACCES';
          child.emit('error', err);
          return;
        }
        child.exitCode = 1;
        child.emit('close', 1);
      });
      return child;
    }
  });
  assert.equal(blockedModels.available, false);
  assert.equal(blockedModels.hasCodexHome, true);
  assert.equal(blockedModels.statusCode, 'windows-store-access-denied');
  assert.equal(blockedModels.blockedPath, msixExe);
  assert.match(blockedModels.statusMessage, /WindowsApps/i);
  assert.match(blockedModels.statusMessage, /npm install -g @openai\/codex/i);

  // 2. Store OpenAI.Codex fails with "Access is denied" in stderr, but %APPDATA%\npm has working native codex.exe
  const appDataExe = join(
    'C:\\FakeRoaming',
    'npm',
    'node_modules',
    '@openai',
    'codex',
    'node_modules',
    '@openai',
    'codex-win32-x64',
    'vendor',
    'x86_64-pc-windows-msvc',
    'bin',
    'codex.exe'
  );
  const recovered = await detectCodexBinary({
    force: true,
    platform: 'win32',
    arch: 'x64',
    home: 'C:\\FakeHome',
    env: { LOCALAPPDATA: 'C:\\FakeLocal', APPDATA: 'C:\\FakeRoaming', PATH: 'C:\\Windows\\System32' },
    existsFn: p => p === msixExe || p === appDataExe,
    execFn: async (cmd, args) => {
      if (cmd === 'where.exe') return { ok: false, exitCode: 1, stdout: '', stderr: '' };
      if (cmd === 'powershell.exe') return { ok: true, exitCode: 0, stdout: `${msixInstall}\r\n`, stderr: '' };
      if (cmd === msixExe && args[0] === '--version') {
        return { ok: false, exitCode: 1, stdout: '', stderr: "Program 'codex.exe' failed to run: Access is denied" };
      }
      if (cmd === appDataExe && args[0] === '--version') {
        return { ok: true, exitCode: 0, stdout: 'codex-cli 0.171.0\n', stderr: '' };
      }
      return { ok: false, exitCode: 1, stdout: '', stderr: '' };
    }
  });
  assert.equal(recovered.available, true);
  assert.equal(recovered.path, appDataExe);
  assert.equal(recovered.source, 'codex-cli');
  assert.equal(recovered.statusCode, undefined);
  assert.equal(recovered.statusMessage, undefined);
  assert.equal(recovered.blockedPath, undefined);
});

test('readCodexConfigDefaults reads only top-level model, model_reasoning_effort, and model_context_window before any [section]', () => {
  const sampleToml = [
    '# Codex config',
    'api_key = "sk-top-secret-must-never-be-read"',
    'openai_base_url = "https://secret.example.com/v1"',
    'model = "cpa/GPT-6.2-Astra" # keep exact case',
    'model_reasoning_effort = "xhigh"',
    'model_context_window = 500_000 # 500k context',
    '',
    '[profiles.other]',
    'model = "should-not-override"',
    'model_reasoning_effort = "low"',
    'model_context_window = 128000',
    '',
    '[model_providers.custom]',
    'bearer_token = "tok-secret"'
  ].join('\n');

  const parsed = readCodexConfigDefaults({
    home: '/fake/home',
    env: {},
    existsFn: p => p.endsWith('config.toml'),
    readFileFn: () => sampleToml
  });

  assert.deepEqual(parsed, {
    model: 'cpa/GPT-6.2-Astra',
    reasoningEffort: 'xhigh',
    contextWindow: 500000
  });
  assert.equal(Object.keys(parsed).length, 3);
  assert.equal(JSON.stringify(parsed).includes('sk-top-secret'), false);
  assert.equal(JSON.stringify(parsed).includes('secret.example.com'), false);
});

test('listCodexModels queries app-server JSON-RPC over stdio preserving exact case-sensitive slugs, dynamic reasoning efforts, scrubbed env, and 60s cache', async () => {
  clearCodexCaches();
  const tmp = makeTempDir('agy-codex-appserver-');
  try {
    const fakeCodexScript = join(tmp.dir, 'mock-codex.mjs');
    const markerFile = join(tmp.dir, 'env-check.json');
    writeFileSync(fakeCodexScript, `
      import { writeFileSync } from 'node:fs';
      const args = process.argv.slice(2);
      if (args[0] === 'app-server') {
        writeFileSync(${JSON.stringify(markerFile)}, JSON.stringify({
          threadId: process.env.CODEX_THREAD_ID ?? null,
          sessionId: process.env.CODEX_SESSION_ID ?? null,
          noColor: process.env.NO_COLOR ?? null,
          args
        }));
        let buf = '';
        process.stdin.setEncoding('utf8');
        process.stdin.on('data', chunk => {
          buf += chunk;
          const lines = buf.split(/\\r?\\n/);
          buf = lines.pop() ?? '';
          for (const line of lines) {
            if (!line.trim()) continue;
            const msg = JSON.parse(line);
            if (msg.id === 1 && msg.method === 'initialize') {
              process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { serverInfo: { name: 'codex-mock' } } }) + '\\n');
            } else if (msg.id === 2 && msg.method === 'model/list') {
              process.stdout.write(JSON.stringify({
                jsonrpc: '2.0',
                id: 2,
                result: {
                  data: [
                    {
                      id: 'cpa/gpt-6.2-astra',
                      model: 'cpa/gpt-6.2-astra',
                      displayName: 'CPA Astra Lower',
                      description: 'Exact case lowercase',
                      isDefault: false,
                      defaultReasoningEffort: 'xhigh',
                      supportedReasoningEfforts: [
                        { reasoningEffort: 'none', description: 'No reasoning' },
                        { reasoningEffort: 'minimal', description: 'Minimal' },
                        { reasoningEffort: 'low', description: 'Low' },
                        { reasoningEffort: 'medium', description: 'Medium' },
                        { reasoningEffort: 'high', description: 'High' },
                        { reasoningEffort: 'xhigh', description: 'Extra high' },
                        { reasoningEffort: 'max', description: 'Maximum' },
                        { reasoningEffort: 'ultra', description: 'Ultra delegation' }
                      ],
                      contextWindow: 500000
                    },
                    {
                      id: 'cpa/GPT-6.2-Astra',
                      model: 'cpa/GPT-6.2-Astra',
                      displayName: 'CPA Astra MixedCase',
                      description: 'Case-sensitive distinct slug',
                      isDefault: true,
                      defaultReasoningEffort: 'ultra',
                      supportedReasoningEfforts: ['low', 'ultra'],
                      modelContextWindow: 258400
                    },
                    {
                      id: 'fast-no-effort',
                      model: 'fast-no-effort',
                      displayName: 'Fast Non-Reasoning',
                      supportedReasoningEfforts: []
                    }
                  ]
                }
              }) + '\\n');
            } else if (msg.id === 3 && msg.method === 'config/read') {
              process.stdout.write(JSON.stringify({
                jsonrpc: '2.0',
                id: 3,
                result: {
                  config: {
                    model: 'cpa/GPT-6.2-Astra',
                    model_reasoning_effort: 'ultra',
                    model_context_window: 500000,
                    openai_api_key: 'sk-must-not-leak'
                  }
                }
              }) + '\\n');
            }
          }
        });
        process.stdin.on('end', () => process.exit(0));
      } else {
        process.exit(1);
      }
    `, 'utf8');

    const fakeBin = join(tmp.dir, 'codex-bin');
    let clock = 500_000;
    let spawnCount = 0;
    const baseSpawn = makeFakeSpawnForNodeScript(fakeCodexScript, fakeBin);
    const countingSpawn = (...args) => {
      spawnCount += 1;
      return baseSpawn(...args);
    };

    const res = await listCodexModels({
      home: tmp.dir,
      env: {
        ...process.env,
        CODEX_THREAD_ID: 'leak-thread-id',
        CODEX_SESSION_ID: 'leak-session-id'
      },
      now: () => clock,
      spawnFn: countingSpawn,
      detectFn: async () => ({
        available: true,
        path: fakeBin,
        version: '0.171.0',
        source: 'codex-desktop',
        fromPath: false,
        hasCodexHome: true
      })
    });

    assert.equal(res.available, true);
    assert.equal(res.version, '0.171.0');
    assert.equal(res.source, 'codex-desktop');
    assert.equal(res.defaultModel, 'cpa/GPT-6.2-Astra');
    assert.equal(res.defaultEffort, 'ultra');
    assert.equal(res.defaultContextWindow, 500000);
    assert.equal(res.models.length, 3);
    assert.equal(res.models[0].model, 'cpa/gpt-6.2-astra');
    assert.equal(res.models[1].model, 'cpa/GPT-6.2-Astra');
    assert.deepEqual(
      res.models[0].supportedReasoningEfforts.map(e => e.reasoningEffort),
      ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra']
    );
    assert.deepEqual(
      res.models[1].supportedReasoningEfforts.map(e => e.reasoningEffort),
      ['low', 'ultra']
    );
    assert.deepEqual(res.models[2].supportedReasoningEfforts, []);
    assert.equal(res.models[0].contextWindow, 500000);
    assert.equal(res.models[1].contextWindow, 258400);
    assert.equal(res.models[2].contextWindow, null);
    assert.equal(JSON.stringify(res).includes('sk-must-not-leak'), false);

    // Verify child env scrubbing
    const envRecorded = JSON.parse(await import('node:fs').then(fs => fs.readFileSync(markerFile, 'utf8')));
    assert.equal(envRecorded.threadId, null);
    assert.equal(envRecorded.sessionId, null);
    assert.equal(envRecorded.noColor, '1');
    assert.equal(spawnCount, 1);

    // Cached within 60s
    clock += CODEX_MODELS_CACHE_TTL_MS - 1000;
    const cached = await listCodexModels({
      home: tmp.dir,
      env: process.env,
      now: () => clock,
      spawnFn: countingSpawn,
      detectFn: async () => ({ available: true, path: fakeBin, version: '0.171.0', source: 'codex-desktop', fromPath: false, hasCodexHome: true })
    });
    assert.equal(cached.models.length, 3);
    assert.equal(spawnCount, 1);

    // force: true refreshes
    await listCodexModels({
      force: true,
      home: tmp.dir,
      env: process.env,
      now: () => clock,
      spawnFn: countingSpawn,
      detectFn: async () => ({ available: true, path: fakeBin, version: '0.171.0', source: 'codex-desktop', fromPath: false, hasCodexHome: true })
    });
    assert.equal(spawnCount, 2);
  } finally {
    tmp.clean();
  }
});

test('listCodexModels falls back to debug models and then config.toml static default when dynamic probes fail', async () => {
  clearCodexCaches();
  const tmp = makeTempDir('agy-codex-fallback-');
  try {
    const failingScript = join(tmp.dir, 'fail-appserver.mjs');
    writeFileSync(failingScript, `
      const args = process.argv.slice(2);
      if (args[0] === 'app-server') process.exit(1);
      if (args[0] === 'debug' && args[1] === 'models') {
        process.stdout.write(JSON.stringify({
          models: [
            {
              slug: 'cpa/gpt-6.2-astra',
              display_name: 'GPT-6.2-Astra',
              description: 'From debug models',
              default_reasoning_level: 'high',
              supported_reasoning_levels: [
                { effort: 'low', description: 'Fast' },
                { effort: 'max', description: 'Deep' },
                { effort: 'ultra', description: 'Delegated' }
              ],
              context_window: 500000,
              visibility: 'list'
            },
            {
              slug: 'hidden-internal',
              display_name: 'Hidden',
              visibility: 'hide'
            }
          ]
        }));
        process.exit(0);
      }
      process.exit(1);
    `, 'utf8');

    const fakeBin = join(tmp.dir, 'codex-fallback');
    const fallbackRes = await listCodexModels({
      force: true,
      home: tmp.dir,
      spawnFn: makeFakeSpawnForNodeScript(failingScript, fakeBin),
      detectFn: async () => ({
        available: true,
        path: fakeBin,
        version: '0.171.0',
        source: 'codex-cli',
        fromPath: true,
        hasCodexHome: false
      })
    });

    assert.equal(fallbackRes.available, true);
    assert.equal(fallbackRes.models.length, 1);
    assert.equal(fallbackRes.models[0].model, 'cpa/gpt-6.2-astra');
    assert.equal(fallbackRes.models[0].displayName, 'GPT-6.2-Astra');
    assert.equal(fallbackRes.models[0].defaultReasoningEffort, 'high');
    assert.deepEqual(
      fallbackRes.models[0].supportedReasoningEfforts.map(e => e.reasoningEffort),
      ['low', 'max', 'ultra']
    );
    assert.equal(fallbackRes.models[0].contextWindow, 500000);

    // Both dynamic calls fail -> static fallback from ~/.codex/config.toml
    mkdirSync(join(tmp.dir, '.codex'), { recursive: true });
    writeFileSync(
      join(tmp.dir, '.codex', 'config.toml'),
      'model = "cpa/Custom-Static-Model"\nmodel_reasoning_effort = "max"\nmodel_context_window = 300000\n',
      'utf8'
    );
    const deadScript = join(tmp.dir, 'dead.mjs');
    writeFileSync(deadScript, 'process.exit(1);', 'utf8');
    const staticRes = await listCodexModels({
      force: true,
      home: tmp.dir,
      spawnFn: makeFakeSpawnForNodeScript(deadScript, fakeBin),
      detectFn: async () => ({
        available: true,
        path: fakeBin,
        version: '0.171.0',
        source: 'codex-cli',
        fromPath: true,
        hasCodexHome: true
      })
    });
    assert.equal(staticRes.available, true);
    assert.equal(staticRes.defaultModel, 'cpa/Custom-Static-Model');
    assert.equal(staticRes.defaultEffort, 'max');
    assert.equal(staticRes.defaultContextWindow, 300000);
    assert.equal(staticRes.models.length, 1);
    assert.equal(staticRes.models[0].model, 'cpa/Custom-Static-Model');
    assert.equal(staticRes.models[0].isDefault, true);
  } finally {
    tmp.clean();
  }
});

test('buildCodexResumeCommand and buildCodexChildEnv behave safely', () => {
  assert.equal(
    buildCodexResumeCommand({ binPath: '/usr/local/bin/codex', fromPath: true, sessionId: 'thread_12345' }),
    'codex resume thread_12345'
  );
  assert.equal(
    buildCodexResumeCommand({ binPath: 'C:\\Program Files\\Codex\\codex.exe', fromPath: false, sessionId: 'thread_12345' }),
    '"C:\\Program Files\\Codex\\codex.exe" resume thread_12345'
  );
  assert.equal(buildCodexResumeCommand({ binPath: 'codex', fromPath: true, sessionId: '../bad' }), '');

  const scrubbed = buildCodexChildEnv({
    PATH: '/usr/bin',
    CODEX_THREAD_ID: 't1',
    CODEX_SESSION_ID: 's1',
    codex_thread_id: 't2'
  });
  assert.equal(Object.hasOwn(scrubbed, 'CODEX_THREAD_ID'), false);
  assert.equal(Object.hasOwn(scrubbed, 'CODEX_SESSION_ID'), false);
  assert.equal(Object.hasOwn(scrubbed, 'codex_thread_id'), false);
  assert.equal(scrubbed.NO_COLOR, '1');
});

test('runCodexExec streams JSONL events for new and resume runs, preserves exact case & sandbox_mode, computes telemetry, and handles stdin errors explicitly', async () => {
  const tmp = makeTempDir('agy-codex-exec-');
  try {
    const ws = join(tmp.dir, 'workspace');
    mkdirSync(ws, { recursive: true });
    const argsLogFile = join(tmp.dir, 'exec-args.json');
    const mockCodex = join(tmp.dir, 'mock-codex-exec.mjs');
    writeFileSync(mockCodex, `
      import { writeFileSync } from 'node:fs';
      const args = process.argv.slice(2);
      let prompt = '';
      process.stdin.setEncoding('utf8');
      process.stdin.on('data', c => { prompt += c; });
      process.stdin.on('end', () => {
        writeFileSync(${JSON.stringify(argsLogFile)}, JSON.stringify({
          args,
          prompt,
          hasThreadEnv: Boolean(process.env.CODEX_THREAD_ID),
          hasSessionEnv: Boolean(process.env.CODEX_SESSION_ID),
          noColor: process.env.NO_COLOR
        }));
        const isResume = args[1] === 'resume';
        const events = [
          { type: 'thread.started', thread_id: isResume ? args[args.length - 2] : 'thr_abc12345' },
          { type: 'task_started', model_context_window: 500000 },
          { type: 'item.completed', item: { id: 'r1', type: 'reasoning', text: 'Inspecting project files.' } },
          { type: 'item.completed', item: { id: 'c1', type: 'command_execution', command: 'node --version', exit_code: 0, aggregated_output: 'v24.0.0\\n', duration_ms: 42 } },
          {
            type: 'item.completed',
            item: {
              id: 'f1',
              type: 'file_change',
              changes: [
                { path: 'src/app.mjs', kind: 'update', diff: '--- a/src/app.mjs\\n+++ b/src/app.mjs\\n-old\\n+new1\\n+new2\\n' }
              ]
            }
          },
          { type: 'item.completed', item: { id: 'm1', type: 'mcp_tool_call', server: 'docs', tool: 'lookup', arguments: { q: 'test' }, result: { ok: true } } },
          { type: 'item.completed', item: { id: 'a1', type: 'agent_message', text: isResume ? 'Resumed turn complete.' : 'Initial turn complete.' } },
          { type: 'turn.completed', usage: { input_tokens: 116500, cached_input_tokens: 58250, output_tokens: 279 } }
        ];
        for (const ev of events) {
          process.stdout.write(JSON.stringify(ev) + '\\n');
        }
        process.exit(0);
      });
    `, 'utf8');

    const fakeBin = join(tmp.dir, 'codex-exec-bin');
    let clock = 1_000_000;
    const liveUpdates = [];
    const res1 = await runCodexExec({
      binPath: fakeBin,
      fromPath: true,
      prompt: 'Fix src/app.mjs',
      cwd: ws,
      permission: 'workspace-exec',
      model: 'cpa/gpt-6.2-astra',
      reasoningEffort: 'ultra',
      platform: 'linux',
      env: { ...process.env, CODEX_THREAD_ID: 'stale-thread', CODEX_SESSION_ID: 'stale-session' },
      spawnFn: makeFakeSpawnForNodeScript(mockCodex, fakeBin),
      now: () => {
        clock += 200;
        return clock;
      },
      onStepUpdate: snap => {
        liveUpdates.push(snap);
      }
    });

    assert.equal(res1.ok, true);
    assert.equal(res1.threadId, 'thr_abc12345');
    assert.equal(res1.resumeCommand, 'codex resume thr_abc12345');
    assert.equal(res1.text, 'Initial turn complete.');
    assert.equal(res1.contextWindow, 500000);
    assert.equal(res1.lastInputTokens, 116500);
    assert.equal(res1.lastCachedTokens, 58250);
    assert.equal(res1.usage.inputTokens, 116500);
    assert.equal(res1.usage.cachedInputTokens, 58250);
    assert.equal(res1.usage.outputTokens, 279);
    assert.ok(typeof res1.speedTps === 'number' && res1.speedTps > 0);
    assert.deepEqual(res1.touchedFiles, [{ path: 'src/app.mjs', added: 2, removed: 1 }]);
    assert.equal(res1.totalAdded, 2);
    assert.equal(res1.totalRemoved, 1);
    assert.ok(liveUpdates.length >= 7);
    assert.equal(res1.steps[0].thinking, 'Inspecting project files.');
    assert.equal(res1.steps[0].toolCalls[0].name, 'run_command');
    assert.equal(res1.steps[0].toolCalls[0].ok, true);
    assert.equal(res1.steps[0].toolCalls[1].name, 'apply_patch');
    assert.equal(res1.steps[0].toolCalls[1].path, 'src/app.mjs');
    assert.equal(res1.steps[0].toolCalls[1].added, 2);
    assert.equal(res1.steps[0].toolCalls[1].removed, 1);
    assert.equal(res1.steps[0].toolCalls[2].name, 'docs/lookup');

    const recorded1 = JSON.parse(await import('node:fs').then(fs => fs.readFileSync(argsLogFile, 'utf8')));
    assert.deepEqual(recorded1.args, [
      'exec', '--json', '--skip-git-repo-check',
      '-C', ws,
      '-s', 'workspace-write',
      '-m', 'cpa/gpt-6.2-astra',
      '-c', 'model_reasoning_effort="ultra"',
      '-'
    ]);
    assert.equal(recorded1.args.includes('--dangerously-bypass-approvals-and-sandbox'), false);
    assert.equal(recorded1.prompt, 'Fix src/app.mjs');
    assert.equal(recorded1.hasThreadEnv, false);
    assert.equal(recorded1.hasSessionEnv, false);
    assert.equal(recorded1.noColor, '1');

    // Resume run: verifies `exec resume` with `-c sandbox_mode="read-only"` and exact case slug
    const res2 = await runCodexExec({
      binPath: fakeBin,
      fromPath: false,
      prompt: 'Follow-up check',
      cwd: ws,
      permission: 'read-only',
      model: 'cpa/GPT-6.2-Astra',
      reasoningEffort: 'xhigh',
      platform: 'win32',
      sessionId: 'thr_abc12345',
      spawnFn: makeFakeSpawnForNodeScript(mockCodex, fakeBin)
    });
    assert.equal(res2.ok, true);
    assert.equal(res2.text, 'Resumed turn complete.');
    assert.equal(res2.resumeCommand, `"${fakeBin}" resume thr_abc12345`);

    const recorded2 = JSON.parse(await import('node:fs').then(fs => fs.readFileSync(argsLogFile, 'utf8')));
    assert.deepEqual(recorded2.args, [
      'exec', 'resume', '--json', '--skip-git-repo-check',
      '-c', 'sandbox_mode="read-only"',
      '-c', 'windows.sandbox="unelevated"',
      '-m', 'cpa/GPT-6.2-Astra',
      '-c', 'model_reasoning_effort="xhigh"',
      'thr_abc12345',
      '-'
    ]);

    // Explicit stdin error handling: non-benign write error must reject explicitly
    const makeFakeChild = ({ stdinErr, exitCode }) => {
      const child = new EventEmitter();
      child.stdout = new PassThrough();
      child.stderr = new PassThrough();
      child.stdin = new PassThrough();
      child.exitCode = null;
      child.killed = false;
      child.kill = () => { child.killed = true; };
      child.stdin.end = (_data, _enc, cb) => {
        setImmediate(() => {
          if (stdinErr) {
            child.stdin.emit('error', stdinErr);
            if (typeof cb === 'function') cb(stdinErr);
          } else if (typeof cb === 'function') {
            cb(null);
          }
          child.stdout.end(JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'ok' } }) + '\n');
          child.exitCode = exitCode;
          child.emit('close', exitCode);
        });
      };
      return child;
    };

    const eioErr = Object.assign(new Error('I/O failure'), { code: 'EIO' });
    await assert.rejects(
      () => runCodexExec({
        binPath: fakeBin,
        prompt: 'test',
        cwd: ws,
        spawnFn: () => makeFakeChild({ stdinErr: eioErr, exitCode: 0 })
      }),
      err => err.code === 'EIO'
    );

    const epipeFailErr = Object.assign(new Error('broken pipe'), { code: 'EPIPE' });
    await assert.rejects(
      () => runCodexExec({
        binPath: fakeBin,
        prompt: 'test',
        cwd: ws,
        spawnFn: () => makeFakeChild({ stdinErr: epipeFailErr, exitCode: 1 })
      }),
      err => err.code === 'EPIPE'
    );

    // Benign EPIPE after clean exit (code === 0) is ignored cleanly
    const benignRes = await runCodexExec({
      binPath: fakeBin,
      prompt: 'test',
      cwd: ws,
      spawnFn: () => makeFakeChild({ stdinErr: epipeFailErr, exitCode: 0 })
    });
    assert.equal(benignRes.ok, true);
    assert.equal(benignRes.text, 'ok');

    // Rejects unsafe model / reasoningEffort / sessionId inputs
    await assert.rejects(() => runCodexExec({ binPath: fakeBin, prompt: 'hi', model: '-evil' }), err => err.code === 'invalid-model');
    await assert.rejects(() => runCodexExec({ binPath: fakeBin, prompt: 'hi', reasoningEffort: 'high;rm' }), err => err.code === 'invalid-reasoning-effort');
    await assert.rejects(() => runCodexExec({ binPath: fakeBin, prompt: 'hi', sessionId: '../escape' }), err => err.code === 'invalid-session-id');

    // normalizeCodexModelEntry preserves exact slug from id / slug fallback
    assert.equal(normalizeCodexModelEntry({ slug: 'cpa/My-Case-Model', supported_reasoning_levels: [{ effort: 'max' }] }).model, 'cpa/My-Case-Model');

    // Non-fatal config warning item.completed(error) must NOT fail a completed exit-0 run,
    // and MCP tool_call result.content[].text is cleanly unwrapped for UI display
    const makeStreamChild = (events, exitCode = 0) => {
      const child = new EventEmitter();
      child.stdout = new PassThrough();
      child.stderr = new PassThrough();
      child.stdin = new PassThrough();
      child.exitCode = null;
      child.killed = false;
      child.kill = () => { child.killed = true; };
      child.stdin.end = (_data, _enc, cb) => {
        setImmediate(() => {
          if (typeof cb === 'function') cb(null);
          child.stdout.end(events.map(e => JSON.stringify(e)).join('\n') + '\n');
          child.exitCode = exitCode;
          child.emit('close', exitCode);
        });
      };
      return child;
    };

    const warnOk = await runCodexExec({
      binPath: fakeBin,
      prompt: 'test warning resilience',
      cwd: ws,
      spawnFn: () => makeStreamChild([
        { type: 'item.completed', item: { type: 'error', message: 'Codex is ignoring 1 unrecognized configuration setting: tools.view_image' } },
        { type: 'item.completed', item: { id: 'mcp1', type: 'mcp_tool_call', server: 'node_repl', tool: 'js', arguments: { code: '1+1' }, result: { content: [{ type: 'text', text: '2' }] } } },
        { type: 'item.completed', item: { type: 'agent_message', text: 'All checks passed.' } },
        { type: 'turn.completed', usage: { input_tokens: 1000, cached_input_tokens: 600, output_tokens: 50 } }
      ], 0)
    });
    assert.equal(warnOk.ok, true);
    assert.equal(warnOk.text, 'All checks passed.');
    assert.equal(warnOk.warnings.length, 1);
    assert.equal(warnOk.steps[0].toolCalls[0].output, '2');

    // Fatal turn.failed must still reject even with exit code 0
    await assert.rejects(
      () => runCodexExec({
        binPath: fakeBin,
        prompt: 'test fatal turn',
        cwd: ws,
        spawnFn: () => makeStreamChild([
          { type: 'turn.failed', error: { message: 'Model quota exceeded' } }
        ], 0)
      }),
      err => err.code === 'codex-exec-failed' && /Model quota exceeded/.test(err.message)
    );

    // Standalone error event with no turn.completed and no text must still reject
    await assert.rejects(
      () => runCodexExec({
        binPath: fakeBin,
        prompt: 'test standalone error',
        cwd: ws,
        spawnFn: () => makeStreamChild([
          { type: 'error', message: 'Authentication failed' }
        ], 0)
      }),
      err => err.code === 'codex-exec-failed' && /Authentication failed/.test(err.message)
    );
  } finally {
    tmp.clean();
  }
});

test('runCodexExec resume uses rollout delta when turn.completed usage is thread cumulative', async () => {
  const tmp = makeTempDir('agy-codex-rollout-delta-');
  try {
    const home = join(tmp.dir, 'home');
    const sessionsDir = join(home, '.codex', 'sessions', '2026', '11', '30');
    mkdirSync(sessionsDir, { recursive: true });
    const threadId = 'thr_resume_delta';
    const rolloutPath = join(sessionsDir, `rollout-${threadId}.jsonl`);
    const tokenEvent = usage => JSON.stringify({
      type: 'event_msg',
      payload: {
        type: 'token_count',
        info: {
          last_token_usage: usage,
          total_token_usage: usage,
          model_context_window: 10000
        }
      }
    });
    writeFileSync(rolloutPath, `${tokenEvent({ input_tokens: 1000, cached_input_tokens: 100, output_tokens: 100, total_tokens: 1100 })}\n`, 'utf8');

    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.stdin = new PassThrough();
    child.exitCode = null;
    child.killed = false;
    child.kill = () => { child.killed = true; };
    child.stdin.end = (_data, _enc, cb) => {
      writeFileSync(rolloutPath, `${tokenEvent({ input_tokens: 1500, cached_input_tokens: 150, output_tokens: 250, total_tokens: 1750 })}\n`, 'utf8');
      setImmediate(() => {
        if (typeof cb === 'function') cb(null);
        child.stdout.end([
          { type: 'thread.started', thread_id: threadId },
          { type: 'agent_message', text: 'Resumed turn complete.' },
          { type: 'turn.completed', usage: { input_tokens: 1500, cached_input_tokens: 150, output_tokens: 250, total_tokens: 1750 } }
        ].map(event => JSON.stringify(event)).join('\n') + '\n');
        child.exitCode = 0;
        child.emit('close', 0);
      });
    };

    let nowCalls = 0;
    const result = await runCodexExec({
      binPath: join(tmp.dir, 'codex'),
      prompt: 'Continue the task',
      cwd: tmp.dir,
      sessionId: threadId,
      home,
      codexHome: join(home, '.codex'),
      spawnFn: () => child,
      now: () => {
        nowCalls += 1;
        return nowCalls === 1 ? 0 : 1000;
      }
    });

    assert.equal(result.ok, true);
    assert.deepEqual(result.usage, {
      inputTokens: 500,
      cachedInputTokens: 50,
      outputTokens: 150,
      totalTokens: 650
    });
    assert.equal(result.speedTps, 150);
  } finally {
    tmp.clean();
  }
});

test('inferContextWindowLimit resolves prefixed and case-varied model slugs consistently', () => {
  assert.equal(inferContextWindowLimit('cpa/GPT-6.2-Astra'), 258_400);
  assert.equal(inferContextWindowLimit('cpa/gpt-6.2-astra'), 258_400);
  assert.equal(inferContextWindowLimit('CPA/GPT-6.2-ASTRA'), 258_400);
  assert.equal(inferContextWindowLimit('openai/GPT-5.4'), 258_400);
  assert.equal(inferContextWindowLimit('cpa/gpt_5_codex'), 258_400);
  assert.equal(inferContextWindowLimit('codex::cpa/GPT-6.2-Astra'), 258_400);
  assert.equal(inferContextWindowLimit('gemini-relay::cpa/GPT-6.2-Astra'), 258_400);
  assert.equal(inferContextWindowLimit('cpa/o3-mini'), 258_400);
  assert.equal(inferContextWindowLimit('cpa/o4-mini'), 258_400);
  assert.equal(inferContextWindowLimit('cpa/GPT-4.1'), 1_000_000);
  assert.equal(inferContextWindowLimit('google/Gemini-2.5-Pro'), 1_000_000);
  assert.equal(inferContextWindowLimit('anthropic/Claude-Sonnet-4'), 200_000);
});

test('readCodexRolloutContext scans reverse-chronological sessions, skips null info, handles >256KB tails, and computes exact single-step metrics', () => {
  const tmp = makeTempDir('agy-codex-rollout-');
  try {
    const codexHome = join(tmp.dir, '.codex');
    const oldDay = join(codexHome, 'sessions', '2026', '11', '28');
    const newDay = join(codexHome, 'sessions', '2026', '11', '29');
    mkdirSync(oldDay, { recursive: true });
    mkdirSync(newDay, { recursive: true });

    const threadId = '019a1234-5678-7abc-def0-123456789abc';
    const rolloutFile = join(newDay, `rollout-2026-11-29T17-04-00-${threadId}.jsonl`);
    const fillerLine = JSON.stringify({
      type: 'response_item',
      payload: { type: 'message', text: 'x'.repeat(2048) }
    });
    // Build >300KB prefix so tail slicing (>256KB) is exercised
    const lines = [];
    for (let i = 0; i < 160; i++) lines.push(fillerLine);
    lines.push(JSON.stringify({
      type: 'event_msg',
      payload: {
        type: 'token_count',
        info: {
          total_token_usage: { input_tokens: 60000, cached_input_tokens: 45000, output_tokens: 200, total_tokens: 60200 },
          last_token_usage: { input_tokens: 60000, cached_input_tokens: 45000, output_tokens: 200, total_tokens: 60200 },
          model_context_window: 258400
        }
      }
    }));
    lines.push(JSON.stringify({
      type: 'event_msg',
      payload: {
        type: 'token_count',
        info: {
          total_token_usage: { input_tokens: 1103465, cached_input_tokens: 799744, output_tokens: 1679, total_tokens: 1105144 },
          last_token_usage: { input_tokens: 149663, cached_input_tokens: 141056, output_tokens: 527, reasoning_output_tokens: 28, total_tokens: 150190 },
          model_context_window: 258400
        }
      }
    }));
    // Trailing rate-limit-only token_count (info: null) and prose mentioning token_count must be ignored
    lines.push(JSON.stringify({ type: 'event_msg', payload: { type: 'token_count', info: null, rate_limits: {} } }));
    lines.push(JSON.stringify({ type: 'response_item', payload: { type: 'message', text: 'Inspect token_count and model_context_window fields.' } }));
    writeFileSync(rolloutFile, lines.join('\n') + '\n', 'utf8');

    // Invalid thread IDs and missing threads return null safely
    assert.equal(readCodexRolloutContext({ threadId: '../escape', codexHome }), null);
    assert.equal(readCodexRolloutContext({ threadId: 'thr_missing_999', codexHome }), null);

    const parsed = readCodexRolloutContext({ threadId, home: tmp.dir });
    assert.ok(parsed);
    assert.equal(parsed.path, rolloutFile);
    assert.equal(parsed.usedTokens, 149663);
    assert.equal(parsed.cachedTokens, 141056);
    assert.equal(parsed.newInputTokens, 8607);
    assert.equal(parsed.maxTokens, 258400);
    assert.equal(parsed.usedPercent, 57.9);
    assert.equal(parsed.cacheHitPercent, 94.2);
    assert.deepEqual(parsed.totalUsage, {
      inputTokens: 1103465,
      cachedInputTokens: 799744,
      outputTokens: 1679,
      totalTokens: 1105144
    });

    // cachedPath fast path works without scanning
    const viaCached = readCodexRolloutContext({ threadId, codexHome: join(tmp.dir, 'nonexistent'), cachedPath: rolloutFile });
    assert.equal(viaCached.usedTokens, 149663);
    assert.equal(viaCached.maxTokens, 258400);

    // Wide tail fallback: >256KB tool output after the last token_count event still resolves cleanly
    const wideThreadId = 'thr_wide_tail_001';
    const wideFile = join(newDay, `rollout-2026-11-29T17-05-00-${wideThreadId}.jsonl`);
    const wideLines = [
      JSON.stringify({
        type: 'event_msg',
        payload: {
          type: 'token_count',
          info: {
            total_token_usage: { input_tokens: 210000, cached_input_tokens: 180000, output_tokens: 400, total_tokens: 210400 },
            last_token_usage: { input_tokens: 92000, cached_input_tokens: 82800, output_tokens: 120, total_tokens: 92120 },
            model_context_window: 258400
          }
        }
      })
    ];
    for (let i = 0; i < 150; i++) wideLines.push(fillerLine);
    writeFileSync(wideFile, wideLines.join('\n') + '\n', 'utf8');

    const wideParsed = readCodexRolloutContext({ threadId: wideThreadId, codexHome });
    assert.ok(wideParsed);
    assert.equal(wideParsed.usedTokens, 92000);
    assert.equal(wideParsed.cachedTokens, 82800);
    assert.equal(wideParsed.newInputTokens, 9200);
    assert.equal(wideParsed.maxTokens, 258400);
    assert.equal(wideParsed.cacheHitPercent, 90);
  } finally {
    tmp.clean();
  }
});

test('runCodexExec reads live rollout token_count across multi-step execution and separates single-step contextWindow from cumulative usage', async () => {
  const tmp = makeTempDir('agy-codex-live-rollout-');
  try {
    const ws = join(tmp.dir, 'workspace');
    const codexHome = join(tmp.dir, '.codex');
    const sessionDayDir = join(codexHome, 'sessions', '2026', '11', '29');
    mkdirSync(ws, { recursive: true });
    mkdirSync(sessionDayDir, { recursive: true });

    const threadId = 'thr_multistep_258k';
    const rolloutFile = join(sessionDayDir, `rollout-2026-11-29T17-10-00-${threadId}.jsonl`);
    const mockCodex = join(tmp.dir, 'mock-codex-rollout.mjs');
    writeFileSync(mockCodex, `
      import { appendFileSync, writeFileSync } from 'node:fs';
      const rolloutFile = ${JSON.stringify(rolloutFile)};
      const threadId = ${JSON.stringify(threadId)};
      const emit = obj => process.stdout.write(JSON.stringify(obj) + '\\n');
      process.stdin.resume();
      process.stdin.on('end', () => {
        emit({ type: 'thread.started', thread_id: threadId });
        // Even if stdout reports 500000, rollout's real model_context_window (258400) must win
        emit({ type: 'task_started', model_context_window: 500000 });

        // Step 1 writes first token_count to rollout JSONL before step 1 item.completed
        writeFileSync(rolloutFile, JSON.stringify({
          type: 'event_msg',
          payload: {
            type: 'token_count',
            info: {
              total_token_usage: { input_tokens: 78000, cached_input_tokens: 62400, output_tokens: 300, total_tokens: 78300 },
              last_token_usage: { input_tokens: 78000, cached_input_tokens: 62400, output_tokens: 300, total_tokens: 78300 },
              model_context_window: 258400
            }
          }
        }) + '\\n', 'utf8');
        emit({ type: 'item.completed', item: { id: 'c1', type: 'command_execution', command: 'ls', exit_code: 0, aggregated_output: 'a.mjs\\n', duration_ms: 15 } });

        // Step 2 appends final token_count (cumulative 1,103,465 vs last step 149,663)
        setTimeout(() => {
          appendFileSync(rolloutFile, JSON.stringify({
            type: 'event_msg',
            payload: {
              type: 'token_count',
              info: {
                total_token_usage: { input_tokens: 1103465, cached_input_tokens: 799744, output_tokens: 1679, total_tokens: 1105144 },
                last_token_usage: { input_tokens: 149663, cached_input_tokens: 141056, output_tokens: 527, reasoning_output_tokens: 28, total_tokens: 150190 },
                model_context_window: 258400
              }
            }
          }) + '\\n', 'utf8');
          emit({ type: 'item.completed', item: { id: 'a1', type: 'agent_message', text: 'Multi-step rollout complete.' } });
          emit({ type: 'turn.completed', usage: { input_tokens: 1103465, cached_input_tokens: 799744, output_tokens: 1679 } });
          process.exit(0);
        }, 30);
      });
    `, 'utf8');

    const fakeBin = join(tmp.dir, 'codex-rollout-bin');
    const liveUpdates = [];
    const res = await runCodexExec({
      binPath: fakeBin,
      fromPath: true,
      prompt: 'Analyze workspace across multiple steps',
      cwd: ws,
      permission: 'read-only',
      model: 'cpa/GPT-6.2-Astra',
      home: tmp.dir,
      env: { ...process.env, CODEX_HOME: codexHome },
      spawnFn: makeFakeSpawnForNodeScript(mockCodex, fakeBin),
      onStepUpdate: snap => {
        liveUpdates.push(structuredClone(snap));
      }
    });

    assert.equal(res.ok, true);
    assert.equal(res.threadId, threadId);
    assert.equal(res.text, 'Multi-step rollout complete.');
    // Cumulative totals preserved in usage
    assert.equal(res.usage.inputTokens, 1103465);
    assert.equal(res.usage.cachedInputTokens, 799744);
    assert.equal(res.usage.outputTokens, 1679);
    // Single-step context window and real model_context_window from rollout
    assert.equal(res.contextWindow, 258400);
    assert.equal(res.lastInputTokens, 149663);
    assert.equal(res.lastCachedTokens, 141056);
    assert.deepEqual(res.codexContextWindow, {
      usedTokens: 149663,
      cachedTokens: 141056,
      newInputTokens: 8607,
      maxTokens: 258400,
      usedPercent: 57.9,
      cacheHitPercent: 94.2
    });

    // Live updates reflected step 1 rollout (78,000 / 258,400) before step 2 (149,663 / 258,400)
    const step1Snap = liveUpdates.find(u => u.codexContextWindow?.usedTokens === 78000);
    assert.ok(step1Snap, 'Expected live step 1 rollout context update');
    assert.equal(step1Snap.codexContextWindow.maxTokens, 258400);
    assert.equal(step1Snap.codexContextWindow.usedPercent, 30.2);
    assert.equal(step1Snap.codexContextWindow.cacheHitPercent, 80);

    const step2Snap = liveUpdates.find(u => u.codexContextWindow?.usedTokens === 149663);
    assert.ok(step2Snap, 'Expected live step 2 rollout context update');
    assert.equal(step2Snap.codexContextWindow.maxTokens, 258400);
    assert.equal(step2Snap.codexContextWindow.usedPercent, 57.9);
    assert.equal(step2Snap.codexContextWindow.cacheHitPercent, 94.2);
  } finally {
    tmp.clean();
  }
});

test('runCodexExec inactivity watchdog keeps active streaming runs alive past idleTimeoutMs and terminates genuinely stalled runs', async () => {
  const tmp = makeTempDir('agy-codex-idle-');
  try {
    const fakeBin = join(tmp.dir, 'codex-idle-bin');
    // 1. Active worker emitting chunks every 45ms survives past idleTimeoutMs=120ms and completes cleanly
    const activeRes = await runCodexExec({
      binPath: fakeBin,
      prompt: 'keep streaming',
      cwd: tmp.dir,
      timeoutMs: 5000,
      idleTimeoutMs: 120,
      spawnFn: () => {
        const child = new EventEmitter();
        child.stdout = new PassThrough();
        child.stderr = new PassThrough();
        child.stdin = new PassThrough();
        child.exitCode = null;
        child.killed = false;
        child.kill = () => { child.killed = true; child.exitCode = 1; child.emit('close', 1); };
        child.stdin.end = (_d, _e, cb) => {
          if (typeof cb === 'function') cb(null);
          setTimeout(() => child.stdout.write(JSON.stringify({ type: 'turn.started' }) + '\n'), 45);
          setTimeout(() => child.stdout.write(JSON.stringify({ type: 'item.completed', item: { type: 'reasoning', text: 'working' } }) + '\n'), 90);
          setTimeout(() => child.stdout.write(JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'Survived past idle window!' } }) + '\n'), 140);
          setTimeout(() => {
            child.stdout.end(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 100, output_tokens: 20 } }) + '\n');
            child.exitCode = 0;
            child.emit('close', 0);
          }, 175);
        };
        return child;
      }
    });
    assert.equal(activeRes.ok, true);
    assert.equal(activeRes.text, 'Survived past idle window!');

    // 2. Truly silent stalled process gets reaped cleanly by idleTimeoutMs=80ms well before timeoutMs=5000ms
    await assert.rejects(
      () => runCodexExec({
        binPath: fakeBin,
        prompt: 'hang forever',
        cwd: tmp.dir,
        timeoutMs: 5000,
        idleTimeoutMs: 80,
        spawnFn: () => {
          const child = new EventEmitter();
          child.stdout = new PassThrough();
          child.stderr = new PassThrough();
          child.stdin = new PassThrough();
          child.exitCode = null;
          child.killed = false;
          // Keep a ref'd handle simulating a live hung OS process so Node 22 does not trigger beforeExit before idleTimeoutMs fires.
          const keepAlive = setTimeout(() => {}, 10_000);
          child.kill = () => { clearTimeout(keepAlive); child.killed = true; child.exitCode = 1; child.emit('close', 1); };
          child.stdin.end = (_d, _e, cb) => { if (typeof cb === 'function') cb(null); };
          return child;
        }
      }),
      err => err.code === 'TIMEOUT' && /stalled with no activity/i.test(err.message)
    );
  } finally {
    tmp.clean();
  }
});

test('runCodexAppServer streams deltas, tracks delta usage/compaction/cacheHit, preserves hooks on disableExtras, handles ephemeral/outputSchema/fork/unarchive', async () => {
  const tmp = makeTempDir('agy-codex-app-server-');
  try {
    const ws = join(tmp.dir, 'workspace');
    mkdirSync(ws, { recursive: true });
    const mockScript = join(tmp.dir, 'mock-app-server.mjs');
    const fakeBin = join(tmp.dir, 'codex');

    writeFileSync(mockScript, `
      import { createInterface } from 'node:readline';
      const args = process.argv.slice(2);
      const mode = process.env.MOCK_MODE || 'normal';
      const send = obj => process.stdout.write(JSON.stringify(obj) + '\\n');
      const rl = createInterface({ input: process.stdin });
      let seenArchivedOnce = false;
      const recorded = { args, requests: [] };

      rl.on('line', raw => {
        const line = raw.trim();
        if (!line) return;
        let msg;
        try { msg = JSON.parse(line); } catch { return; }
        if (msg.method && Object.hasOwn(msg, 'id')) {
          recorded.requests.push({ method: msg.method, params: msg.params });
          if (msg.method === 'initialize') {
            if (mode === 'unsupported-init') {
              send({ jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Method not found: initialize' } });
              return;
            }
            send({ jsonrpc: '2.0', id: msg.id, result: { serverInfo: { name: 'codex-mock', version: '0.172.0' } } });
            return;
          }
          if (msg.method === 'thread/start') {
            const badSandbox = mode === 'policy-violation';
            send({
              jsonrpc: '2.0',
              id: msg.id,
              result: {
                thread: { id: 'thr_app_001' },
                cwd: msg.params.cwd,
                approvalPolicy: badSandbox ? 'on-request' : 'never',
                sandbox: badSandbox ? { type: 'dangerFullAccess' } : { type: msg.params.sandbox === 'workspace-write' ? 'workspaceWrite' : 'readOnly' },
                model: msg.params.model || 'gpt-6.2-sol',
                reasoningEffort: msg.params.reasoningEffort || 'high'
              }
            });
            return;
          }
          if (msg.method === 'thread/fork') {
            send({
              jsonrpc: '2.0',
              id: msg.id,
              result: {
                thread: { id: 'thr_forked_002' },
                cwd: msg.params.cwd,
                approvalPolicy: 'never',
                sandbox: { type: 'readOnly' },
                model: msg.params.model || 'gpt-6.2-sol',
                reasoningEffort: 'medium'
              }
            });
            return;
          }
          if (msg.method === 'thread/resume') {
            if (mode === 'archived-resume' && !seenArchivedOnce) {
              seenArchivedOnce = true;
              send({ jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: 'session ' + msg.params.threadId + ' is archived; run codex unarchive' } });
              return;
            }
            send({ jsonrpc: '2.0', method: 'thread/tokenUsage/updated', params: {
              threadId: msg.params.threadId, turnId: 'previous_turn',
              tokenUsage: {
                last: { inputTokens: 400, cachedInputTokens: 100, outputTokens: 5, totalTokens: 405 },
                total: { inputTokens: 9000, cachedInputTokens: 4000, outputTokens: 100, totalTokens: 9100 }
              }
            } });
            send({
              jsonrpc: '2.0',
              id: msg.id,
              result: {
                thread: { id: msg.params.threadId },
                cwd: msg.params.cwd,
                approvalPolicy: 'never',
                sandbox: { type: 'readOnly' },
                model: 'gpt-6.2-sol',
                reasoningEffort: 'high'
              }
            });
            return;
          }
          if (msg.method === 'thread/unarchive') {
            send({ jsonrpc: '2.0', id: msg.id, result: { ok: true } });
            return;
          }
          if (msg.method === 'turn/start') {
            const tid = msg.params.threadId;
            const turnId = 'turn_001';
            const startMessages = [
              { jsonrpc: '2.0', id: msg.id, result: { turn: { id: turnId } } },
              { jsonrpc: '2.0', method: 'turn/started', params: { threadId: tid, turnId } }
            ];
            if (mode === 'reroute' || mode === 'reroute-strict') {
              startMessages.push({ jsonrpc: '2.0', method: 'model/rerouted', params: { threadId: tid, turnId, fromModel: 'gpt-6.2-astra', toModel: 'gpt-6.2-sol', reason: 'capacity' } });
            }
            // Deliver the start response and immediate notifications in one write.
            process.stdout.write(startMessages.map(message => JSON.stringify(message) + '\\n').join(''));
            if (mode === 'reroute-strict') return;

            if (mode === 'post-start-fail') {
              setTimeout(() => {
                send({ jsonrpc: '2.0', method: 'turn/completed', params: { threadId: tid, turnId, turn: { id: turnId, status: 'failed', error: { message: 'boom after start' } } } });
              }, 15);
              return;
            }

            setTimeout(() => {
              send({ jsonrpc: '2.0', method: 'item/started', params: { threadId: tid, turnId, item: { id: 'rs_1', type: 'reasoning' } } });
              send({ jsonrpc: '2.0', method: 'item/reasoning/textDelta', params: { threadId: tid, turnId, itemId: 'rs_1', delta: 'Inspecting files...' } });
              send({ jsonrpc: '2.0', method: 'item/started', params: { threadId: tid, turnId, item: { id: 'cmd_1', type: 'commandExecution', command: '/bin/zsh -lc "npm test"' } } });
              send({ jsonrpc: '2.0', method: 'item/completed', params: { threadId: tid, turnId, item: { id: 'cmd_1', type: 'commandExecution', command: '/bin/zsh -lc "npm test"', exitCode: 0, aggregatedOutput: 'PASS', durationMs: 42 } } });
              send({ jsonrpc: '2.0', method: 'item/completed', params: { threadId: tid, turnId, item: { id: 'fc_1', type: 'fileChange', changes: [{ path: 'src/app.js', diff: '@@ -1 +1,2 @@\\n-old\\n+new\\n+extra' }] } } });
              const last = { inputTokens: 10000, cachedInputTokens: 6000, outputTokens: 120, totalTokens: 10120 };
              const total = mode === 'archived-resume'
                ? { inputTokens: 20000, cachedInputTokens: 10500, outputTokens: 260, totalTokens: 20260 }
                : last;
              send({ jsonrpc: '2.0', method: 'thread/tokenUsage/updated', params: { threadId: tid, turnId, tokenUsage: { modelContextWindow: 258400, last, total } } });
              send({ jsonrpc: '2.0', method: 'thread/compacted', params: { threadId: tid, turnId } });
              // Commentary item must NOT become finalText; final_answer item MUST become finalText
              send({ jsonrpc: '2.0', method: 'item/started', params: { threadId: tid, turnId, item: { id: 'msg_comment', type: 'agentMessage', phase: 'commentary' } } });
              send({ jsonrpc: '2.0', method: 'item/agentMessage/delta', params: { threadId: tid, turnId, itemId: 'msg_comment', delta: 'Checking partial note' } });
              send({ jsonrpc: '2.0', method: 'item/completed', params: { threadId: tid, turnId, item: { id: 'msg_comment', type: 'agentMessage', phase: 'commentary', text: 'Checking partial note' } } });
              send({ jsonrpc: '2.0', method: 'item/started', params: { threadId: tid, turnId, item: { id: 'msg_final', type: 'agentMessage', phase: 'final_answer' } } });
              send({ jsonrpc: '2.0', method: 'item/agentMessage/delta', params: { threadId: tid, turnId, itemId: 'msg_final', delta: JSON.stringify(recorded) } });
              send({ jsonrpc: '2.0', method: 'item/completed', params: { threadId: tid, turnId, item: { id: 'msg_final', type: 'agentMessage', phase: 'final_answer', text: JSON.stringify(recorded) } } });
              send({ jsonrpc: '2.0', method: 'turn/completed', params: { threadId: tid, turnId, turn: { id: turnId, status: 'completed' } } });
            }, 20);
            return;
          }
          if (msg.method === 'turn/interrupt' || msg.method === 'thread/unsubscribe') {
            send({ jsonrpc: '2.0', id: msg.id, result: { ok: true } });
            return;
          }
        }
      });
    `, 'utf8');

    const updates = [];
    const schema = { type: 'object', properties: { status: { type: 'string' } }, required: ['status'] };
    const res = await runCodexAppServer({
      binPath: fakeBin,
      prompt: 'Inspect repo',
      cwd: ws,
      permission: 'workspace-write',
      model: 'gpt-6.2-sol',
      reasoningEffort: 'high',
      ephemeral: true,
      disableExtras: true,
      outputSchema: schema,
      streamThrottleMs: 0,
      spawnFn: makeFakeSpawnForNodeScript(mockScript, fakeBin),
      onStepUpdate: snap => updates.push(snap)
    });

    assert.equal(res.ok, true);
    assert.equal(res.transport, 'app-server');
    assert.equal(res.ephemeral, true);
    assert.equal(res.resumeCommand, '');
    assert.equal(res.compacted, true);
    assert.equal(res.compactionCount, 1);
    assert.equal(res.codexContextWindow.usedTokens, 10000);
    assert.equal(res.codexContextWindow.maxTokens, 258400);
    assert.equal(res.codexContextWindow.cacheHitPercent, 60);
    assert.equal(res.firstRequestCacheHitRate, 0.6);
    assert.equal(res.touchedFiles.length, 1);
    assert.equal(res.touchedFiles[0].path, 'src/app.js');
    assert.equal(res.touchedFiles[0].added, 2);
    assert.equal(res.touchedFiles[0].removed, 1);
    assert.ok(updates.some(u => u.activeAction && u.activeAction.includes('npm test')), 'live activeAction streamed');
    assert.ok(!res.text.includes('Checking partial note'), 'commentary message must not overwrite finalText');

    const recorded = JSON.parse(res.text);
    assert.ok(recorded.args.includes('features.apps=false'));
    assert.ok(recorded.args.includes('features.multi_agent=false'));
    assert.equal(recorded.args.some(a => /features\.(?:codex_)?hooks=false/.test(a)), false, 'disableExtras must preserve hooks');
    const startReq = recorded.requests.find(r => r.method === 'thread/start');
    assert.equal(startReq.params.ephemeral, true);
    assert.equal(startReq.params.approvalPolicy, 'never');
    const turnReq = recorded.requests.find(r => r.method === 'turn/start');
    assert.deepEqual(turnReq.params.outputSchema, schema);

    // Fork test
    const forkRes = await runCodexAppServer({
      binPath: fakeBin,
      prompt: 'Branch off',
      cwd: ws,
      forkFromThreadId: 'thr_app_001',
      ephemeral: false,
      spawnFn: makeFakeSpawnForNodeScript(mockScript, fakeBin)
    });
    assert.equal(forkRes.threadId, 'thr_forked_002');
    assert.match(forkRes.resumeCommand, /resume thr_forked_002/);

    // Archived thread auto-unarchive retry test
    const archivedRes = await runCodexAppServer({
      binPath: fakeBin,
      prompt: 'Resume archived',
      cwd: ws,
      sessionId: 'thr_archived_009',
      env: { ...process.env, MOCK_MODE: 'archived-resume' },
      spawnFn: makeFakeSpawnForNodeScript(mockScript, fakeBin)
    });
    const archivedRecorded = JSON.parse(archivedRes.text);
    assert.ok(archivedRecorded.requests.some(r => r.method === 'thread/unarchive'));
    assert.equal(archivedRes.threadId, 'thr_archived_009');
    assert.deepEqual(archivedRes.usage, {
      inputTokens: 11000, cachedInputTokens: 6500, outputTokens: 160, reasoningTokens: 0, totalTokens: 11160
    }, 'resume replay supplies only the baseline for the current turn');
    assert.equal(archivedRes.firstRequestCacheHitRate, 0.6);

    // Reroute default (transparent warning) vs strictModel: true (hard fail)
    const reroutedRes = await runCodexAppServer({
      binPath: fakeBin,
      prompt: 'Allow reroute',
      cwd: ws,
      model: 'gpt-6.2-astra',
      strictModel: false,
      env: { ...process.env, MOCK_MODE: 'reroute' },
      spawnFn: makeFakeSpawnForNodeScript(mockScript, fakeBin)
    });
    assert.equal(reroutedRes.ok, true);
    assert.equal(reroutedRes.rerouted, true);
    assert.equal(reroutedRes.reroutedFrom, 'gpt-6.2-astra');
    assert.equal(reroutedRes.actualModel, 'gpt-6.2-sol');
    assert.ok(reroutedRes.warnings.some(w => /rerouted/i.test(w)));

    await assert.rejects(
      () => runCodexAppServer({
        binPath: fakeBin,
        prompt: 'Reject reroute',
        cwd: ws,
        model: 'gpt-6.2-astra',
        strictModel: true,
        env: { ...process.env, MOCK_MODE: 'reroute-strict' },
        spawnFn: makeFakeSpawnForNodeScript(mockScript, fakeBin)
      }),
      err => err.code === 'model-rerouted'
    );

    // Policy violation fails closed and runCodexTurn NEVER falls back to exec
    let execCalledOnPolicyViolation = false;
    await assert.rejects(
      () => runCodexTurn({
        binPath: fakeBin,
        prompt: 'Policy fail',
        cwd: ws,
        permission: 'read-only',
        env: { ...process.env, MOCK_MODE: 'policy-violation' },
        spawnFn: makeFakeSpawnForNodeScript(mockScript, fakeBin),
        runExecFn: async () => { execCalledOnPolicyViolation = true; return { ok: true }; }
      }),
      err => err.code === 'policy-violation'
    );
    assert.equal(execCalledOnPolicyViolation, false, 'policy-violation must never fall back to exec');

    // Post-turn/start failure NEVER falls back to exec
    let execCalledPostStart = false;
    await assert.rejects(
      () => runCodexTurn({
        binPath: fakeBin,
        prompt: 'Fail mid turn',
        cwd: ws,
        env: { ...process.env, MOCK_MODE: 'post-start-fail' },
        spawnFn: makeFakeSpawnForNodeScript(mockScript, fakeBin),
        runExecFn: async () => { execCalledPostStart = true; return { ok: true }; }
      }),
      err => err.code === 'codex-turn-failed'
    );
    assert.equal(execCalledPostStart, false, 'post-turn/start failure must never retry via exec');

    // Pre-turn/start unsupported RPC DOES fall back cleanly to exec
    let execFallbackArgs = null;
    const fallbackRes = await runCodexTurn({
      binPath: fakeBin,
      prompt: 'Fallback on old codex',
      cwd: ws,
      env: { ...process.env, MOCK_MODE: 'unsupported-init' },
      spawnFn: makeFakeSpawnForNodeScript(mockScript, fakeBin),
      runExecFn: async opts => {
        execFallbackArgs = opts;
        return { ok: true, transport: 'exec', text: 'via-exec', threadId: 'thr_exec_1' };
      }
    });
    assert.equal(fallbackRes.ok, true);
    assert.equal(fallbackRes.transport, 'exec');
    assert.equal(fallbackRes.text, 'via-exec');
    assert.equal(execFallbackArgs.prompt, 'Fallback on old codex');
  } finally {
    tmp.clean();
  }
});

test('listCodexModels falls back to local models_cache.json and config.toml [desktop] enabled-reasoning-efforts when live probes fail', async () => {
  clearCodexCaches();
  const tmp = makeTempDir('agy-codex-models-cache-');
  try {
    const codexHome = join(tmp.dir, '.codex');
    mkdirSync(codexHome, { recursive: true });
    writeFileSync(join(codexHome, 'config.toml'), [
      'model = "gpt-6.2-sol"',
      'model_reasoning_effort = "high"',
      '',
      '[desktop]',
      'enabled-reasoning-efforts = ["low", "medium", "high", "xhigh", "max"]'
    ].join('\n'), 'utf8');
    writeFileSync(join(codexHome, 'models_cache.json'), JSON.stringify({
      models: [
        {
          slug: 'gpt-6.2-sol',
          display_name: 'GPT-6.2-Sol',
          visibility: 'list',
          default_reasoning_level: 'low',
          supported_reasoning_levels: [
            { effort: 'low', description: 'Fast' },
            { effort: 'high', description: 'Deep' },
            { effort: 'max', description: 'Maximum' }
          ]
        },
        {
          slug: 'gpt-6.2-astra',
          display_name: 'GPT-6.2-Astra',
          visibility: 'list',
          default_reasoning_level: 'high',
          supported_reasoning_levels: [
            { effort: 'medium', description: 'Balanced' },
            { effort: 'max', description: 'Maximum' }
          ]
        },
        {
          slug: 'internal-hidden',
          visibility: 'hide',
          supported_reasoning_levels: [{ effort: 'low' }]
        }
      ]
    }), 'utf8');

    const failSpawn = () => {
      const child = new EventEmitter();
      child.stdout = new PassThrough();
      child.stderr = new PassThrough();
      child.stdin = new PassThrough();
      child.exitCode = null;
      child.kill = () => {};
      setImmediate(() => { child.exitCode = 1; child.emit('close', 1); });
      return child;
    };

    const cachedRes = await listCodexModels({
      force: true,
      home: tmp.dir,
      detectFn: async () => ({ available: true, path: '/fake/codex', version: '0.172.0', source: 'codex-cli', fromPath: true, hasCodexHome: true }),
      spawnFn: failSpawn,
      execFn: async () => ({ ok: false, exitCode: 1, stdout: '', stderr: 'timeout' })
    });
    assert.equal(cachedRes.available, true);
    assert.equal(cachedRes.catalogSource, 'models-cache');
    assert.deepEqual(cachedRes.models.map(m => m.model), ['gpt-6.2-sol', 'gpt-6.2-astra']);
    assert.deepEqual(
      cachedRes.models[1].supportedReasoningEfforts.map(e => e.reasoningEffort),
      ['medium', 'max']
    );

    // Without models_cache.json, static config.toml fallback still preserves [desktop] enabled-reasoning-efforts
    rmSync(join(codexHome, 'models_cache.json'));
    assert.deepEqual(readCodexDesktopEnabledEfforts({ home: tmp.dir }), ['low', 'medium', 'high', 'xhigh', 'max']);
    assert.equal(readCodexModelsCache({ home: tmp.dir }).ok, false);

    const staticRes = await listCodexModels({
      force: true,
      home: tmp.dir,
      detectFn: async () => ({ available: true, path: '/fake/codex', version: '0.172.0', source: 'codex-cli', fromPath: true, hasCodexHome: true }),
      spawnFn: failSpawn,
      execFn: async () => ({ ok: false, exitCode: 1, stdout: '', stderr: 'timeout' })
    });
    assert.equal(staticRes.catalogSource, 'config-toml');
    assert.equal(staticRes.models.length, 1);
    assert.equal(staticRes.models[0].model, 'gpt-6.2-sol');
    assert.deepEqual(
      staticRes.models[0].supportedReasoningEfforts.map(e => e.reasoningEffort),
      ['low', 'medium', 'high', 'xhigh', 'max']
    );
  } finally {
    tmp.clean();
  }
});
