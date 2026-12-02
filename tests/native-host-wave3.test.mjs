import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  appendAutoAllowLog,
  nativeBundleHash,
  nativeSource,
  readAutoAllowLog,
  sanitizeAutoAllowLogEntry,
  startNativeIntegration
} from '../lib/native-host.mjs';
import { sshHostScope } from '../lib/credential-vault.mjs';
import { SETTINGS_EXPORT_FORMAT, SETTINGS_EXPORT_SCHEMA_VERSION } from '../lib/settings.mjs';

function createMockCdpClient({ origin, sshKind = '', sshHost = '', title = 'Antigravity', isBusy = () => false } = {}) {
  const listeners = new Set();
  const replies = [];
  const evals = [];
  const client = {
    listeners,
    replies,
    evals,
    onEvent(fn) { listeners.add(fn); },
    emit(event) { return Promise.all([...listeners].map(fn => fn(event))); },
    socket: { addEventListener() {}, close() {} },
    async send(method, params = {}) {
      if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'main-frame' } } };
      if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script-1' };
      if (method === 'Runtime.evaluate') {
        const expr = String(params.expression || '');
        evals.push(expr);
        if (expr.includes('navigator.userAgent')) {
          return {
            result: {
              value: {
                ua: 'Mozilla/5.0 Antigravity/2.34.0', isHub: true,
                sshKind,
                sshHost,
                title: sshHost ? `Proj - Antigravity (SSH: ${sshHost})` : title
              }
            }
          };
        }
        if (expr.includes('ssh.getState')) {
          return { result: { value: { sshHost, title: '' } } };
        }
        if (expr.includes('adapter.runningConversationIds()')) {
          return { result: { value: !isBusy() } };
        }
        if (expr.includes('globalThis.__agyPowertoolsReceive')) {
          const m = expr.match(/globalThis\.__agyPowertoolsReceive\?\.\((\d+),([\s\S]+)\)$/);
          if (m) replies.push({ id: Number(m[1]), payload: JSON.parse(m[2]) });
          return { result: { value: true } };
        }
        return { result: { value: false } };
      }
      return {};
    }
  };
  return {
    client,
    async attachContext(contextId = 10) {
      await client.emit({
        method: 'Runtime.executionContextCreated',
        params: { context: { id: contextId, origin, auxData: { isDefault: true, frameId: 'main-frame' } } }
      });
    },
    async rpc(id, body, contextId = 10) {
      await client.emit({
        method: 'Runtime.bindingCalled',
        params: { name: '__agyPowertoolsHost', executionContextId: contextId, payload: JSON.stringify({ id, ...body }) }
      });
      return replies.find(r => r.id === id)?.payload;
    }
  };
}

test('local subagent polling caches a full batch by file stamp and sessions.search returns resolved results', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-host-search-stats-'));
  const previousAppDataDir = process.env.ANTIGRAVITY_APP_DATA_DIR;
  process.env.ANTIGRAVITY_APP_DATA_DIR = dir;
  let stop;
  t.after(() => {
    stop?.();
    if (previousAppDataDir === undefined) delete process.env.ANTIGRAVITY_APP_DATA_DIR;
    else process.env.ANTIGRAVITY_APP_DATA_DIR = previousAppDataDir;
    rmSync(dir, { recursive: true, force: true });
  });
  const conversationIds = Array.from({ length: 64 }, (_, i) => `sub-${i}`);
  const transcripts = new Map();
  for (const id of conversationIds) {
    const logs = join(dir, 'brain', id, '.system_generated', 'logs');
    mkdirSync(logs, { recursive: true });
    const transcript = join(logs, 'transcript.jsonl');
    transcripts.set(id, transcript);
    writeFileSync(transcript, JSON.stringify({ step_index: 0, type: 'USER_INPUT', content: 'say "hello"' }) + '\n');
  }
  mkdirSync(join(dir, 'conversations'));
  const portFile = join(dir, 'port');
  writeFileSync(portFile, '12391\n');
  const origin = 'https://127.0.0.1:5031';
  t.mock.method(globalThis, 'fetch', async () => ({ json: async () => [
    { id: 'local-1', type: 'page', title: 'Antigravity', url: origin, webSocketDebuggerUrl: 'ws://127.0.0.1:12391/devtools/page/local' }
  ] }));
  const mock = createMockCdpClient({ origin });
  const parseSessionData = t.mock.fn(id => ({
    conversationId: id,
    telemetry: { stepCount: readFileSync(transcripts.get(id), 'utf8').trim().split('\n').length }
  }));
  stop = startNativeIntegration({
    portFile, dataDir: dir, onStatus() {}, parseSessionData,
    discover: async () => ['sampleNativeName'], connect: async () => mock.client
  });
  await stop.ready;
  await mock.attachContext();

  const request = { method: 'subagents.stats', conversationIds };
  const initial = await mock.rpc(1, request);
  assert.equal(Object.keys(initial.items).length, 64);
  assert.equal(parseSessionData.mock.callCount(), 64);
  assert.deepEqual(await mock.rpc(2, request), initial);
  assert.equal(parseSessionData.mock.callCount(), 64);

  appendFileSync(transcripts.get('sub-0'), '{"step_index":1,"type":"PLANNER_RESPONSE","content":"hello again"}\n');
  writeFileSync(join(dir, 'conversations', 'sub-1.db-wal'), 'WAL stamp');
  const updated = await mock.rpc(3, request);
  assert.equal(updated.items['sub-0'].telemetry.stepCount, 2);
  assert.deepEqual(parseSessionData.mock.calls.slice(64).map(call => call.arguments[0]), ['sub-0', 'sub-1']);

  const search = await mock.rpc(4, { method: 'sessions.search', query: '"hello"', conversationIds: ['sub-0'] });
  assert.equal(search.scannedConversations, 1);
  assert.equal(search.results[0].conversationId, 'sub-0');
  assert.equal(search.results[0].turnNumber, 1);
});

test('nativeSource parses cleanly with vm.Script, exports project dashboard helpers, and inlines auto-allow helpers', () => {
  const origin = 'https://127.0.0.1:5000';
  const source = nativeSource(origin, ['sampleNativeName']);
  assert.doesNotThrow(() => new vm.Script(source));
  assert.ok(source.includes('function installAutoAllow('));
  assert.ok(source.includes('function classifyApprovalCard('));
  assert.ok(source.includes('function sanitizeAutoAllowLogEntry('));
  assert.ok(source.includes('projectIdentity,summarizeProjects,distributionProjects'));

  // Execute only the dashboard/helper bootstrap IIFE to verify runtime exports
  const ctx = vm.createContext({
    location: { origin },
    window: null,
    top: null,
    document: {},
    setTimeout: () => 0,
    console
  });
  ctx.window = ctx;
  ctx.top = ctx;
  ctx.globalThis = ctx;
  vm.runInContext(source, ctx);

  assert.equal(typeof ctx.__agyDashboard?.projectIdentity, 'function');
  assert.equal(typeof ctx.__agyDashboard?.summarizeProjects, 'function');
  assert.equal(typeof ctx.__agyDashboard?.distributionProjects, 'function');

  const summary = ctx.__agyDashboard.summarizeProjects([
    { projectPath: '/srv/alpha', inputTokens: 100, cacheReadTokens: 50, outputTokens: 20, costUsd: 0.05, timestampMs: Date.now(), conversationId: 'c1' },
    { projectPath: '/srv/beta', inputTokens: 300, cacheReadTokens: 0, outputTokens: 10, costUsd: 0.1, timestampMs: Date.now(), conversationId: 'c2' }
  ]);
  assert.equal(summary.length, 2);
  assert.equal(summary[0].name, 'beta');
  const dist = ctx.__agyDashboard.distributionProjects(summary, { metric: 'tokens', limit: 1 });
  assert.equal(dist.length, 2);
  assert.equal(dist[0].name, 'beta');
  assert.equal(dist[1].id, '__other__');

  // Verify owned host/fs files contain zero forbidden middle dots
  for (const rel of ['lib/native-host.mjs', 'lib/atomic-fs.mjs']) {
    const content = readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
    for (const dot of ['\u00b7', '\u2022', '\u2027', '\u30fb']) {
      assert.equal(content.includes(dot), false, `${rel} must not contain forbidden middle dot`);
    }
  }
});

test('autoAllow.log / autoAllow.history RPCs sanitize entries, rotate JSONL at 200 lines, and reject invalid events', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-host-autoallow-'));
  const portFile = join(dir, 'port');
  writeFileSync(portFile, '12391\n');
  const originalFetch = globalThis.fetch;
  const targets = [
    { id: 'local-1', type: 'page', title: 'Local - Antigravity', url: 'https://127.0.0.1:5031/c/c-1', webSocketDebuggerUrl: 'ws://127.0.0.1:12391/devtools/page/local' }
  ];
  globalThis.fetch = async () => ({ json: async () => targets });
  const mock = createMockCdpClient({ origin: 'https://127.0.0.1:5031' });
  let stop;
  try {
    stop = startNativeIntegration({
      portFile,
      dataDir: dir,
      onStatus() {},
      parseSessionData: id => ({ conversationId: id, contextWindow: { usedTokens: 0, maxTokens: 1000, models: [] }, telemetry: {}, turns: [], requests: [], errors: [], progress: { status: 'complete', tasks: [] } }),
      discover: async () => ['sampleNativeName'],
      connect: async () => mock.client
    });
    await stop.ready;
    await mock.attachContext();

    // Empty history initially
    const emptyHist = await mock.rpc(1, { method: 'autoAllow.history' });
    assert.deepEqual(emptyHist, { ok: true, items: [] });

    // Invalid event rejected cleanly
    const bad = await mock.rpc(2, { method: 'autoAllow.log', entry: { event: 'unknown-event' } });
    assert.deepEqual(bad, { ok: false, entry: null });

    // Valid entry strips control characters and forbidden middle dots
    const logged = await mock.rpc(3, {
      method: 'autoAllow.log',
      entry: {
        event: 'approved',
        conversationId: 'conv-1',
        mode: 'options',
        scope: 'once',
        optionKind: 'once',
        turboOnly: true,
        attempt: 1,
        optionText: 'Yes, allow once\n\u00b7clean',
        promptSummary: 'Run\r\ncommand \u2022 safe'
      }
    });
    assert.equal(logged.ok, true);
    assert.equal(logged.entry.event, 'approved');
    assert.equal(logged.entry.conversationId, 'conv-1');
    assert.equal(logged.entry.optionText.includes('\u00b7'), false);
    assert.equal(logged.entry.promptSummary.includes('\u2022'), false);
    assert.equal(logged.entry.promptSummary.includes('\n'), false);

    // Direct helper export sanity
    assert.equal(sanitizeAutoAllowLogEntry({ event: 'skipped', reason: 'not-turbo' }).event, 'skipped');

    // Fill 205 entries to verify rotation to latest 200
    for (let i = 0; i < 205; i++) {
      appendAutoAllowLog(dir, { event: 'skipped', reason: 'not-turbo', promptSummary: `entry-${i}` });
    }
    const allStored = readAutoAllowLog(dir, { limit: 0 });
    assert.equal(allStored.length, 200);
    assert.equal(allStored[0].promptSummary, 'entry-5');
    assert.equal(allStored.at(-1).promptSummary, 'entry-204');

    const hist5 = await mock.rpc(4, { method: 'autoAllow.history', limit: 5 });
    assert.equal(hist5.ok, true);
    assert.equal(hist5.items.length, 5);
    assert.equal(hist5.items[0].promptSummary, 'entry-200');
    assert.equal(hist5.items[4].promptSummary, 'entry-204');

    // Limit > 200 clamped cleanly
    const histMax = await mock.rpc(5, { method: 'autoAllow.history', limit: 999 });
    assert.equal(histMax.ok, true);
    assert.equal(histMax.items.length, 200);
  } finally {
    await stop?.();
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Issue #168 launcher.windowsDirect* RPCs forward options and work with real inspector & overrides', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-host-winlaunch-'));
  const fakeHome = join(dir, 'home');
  const fakePluginDir = join(dir, 'plugin');
  const portFile = join(dir, 'port');
  writeFileSync(portFile, '12392\n');
  const originalFetch = globalThis.fetch;
  const targets = [
    { id: 'local-1', type: 'page', title: 'Local - Antigravity', url: 'https://127.0.0.1:5032/c/c-win', webSocketDebuggerUrl: 'ws://127.0.0.1:12392/devtools/page/local' }
  ];
  globalThis.fetch = async () => ({ json: async () => targets });
  const mock1 = createMockCdpClient({ origin: 'https://127.0.0.1:5032' });
  const mock2 = createMockCdpClient({ origin: 'https://127.0.0.1:5032' });
  let stop1;
  let stop2;
  try {
    // 1. Real launcher.mjs inspect/reveal on non-win32 returns supported: false cleanly
    stop1 = startNativeIntegration({
      portFile,
      dataDir: dir,
      home: fakeHome,
      pluginDir: fakePluginDir,
      platform: 'linux',
      env: { PATH: '' },
      onStatus() {},
      parseSessionData: id => ({ conversationId: id, contextWindow: { usedTokens: 0, maxTokens: 1000, models: [] }, telemetry: {}, turns: [], requests: [], errors: [], progress: { status: 'complete', tasks: [] } }),
      discover: async () => ['sampleNativeName'],
      connect: async () => mock1.client
    });
    await stop1.ready;
    await mock1.attachContext();

    const linuxStatus = await mock1.rpc(1, { method: 'launcher.windowsDirectStatus' });
    assert.equal(linuxStatus.supported, false);
    assert.equal(linuxStatus.exists, false);
    const linuxReveal = await mock1.rpc(2, { method: 'launcher.windowsDirectReveal' });
    assert.equal(linuxReveal.ok, false);
    assert.equal(linuxReveal.supported, false);
    assert.equal(linuxReveal.reason, 'not-win32');
    await stop1();
    stop1 = null;

    // 2. Override verifies exact parameter forwarding for all 4 Windows Direct Launcher RPCs
    const calls = [];
    const customEnv = { LOCALAPPDATA: join(fakeHome, 'AppData', 'Local') };
    stop2 = startNativeIntegration({
      portFile,
      dataDir: dir,
      home: fakeHome,
      pluginDir: fakePluginDir,
      platform: 'win32',
      env: customEnv,
      onStatus() {},
      parseSessionData: id => ({ conversationId: id, contextWindow: { usedTokens: 0, maxTokens: 1000, models: [] }, telemetry: {}, turns: [], requests: [], errors: [], progress: { status: 'complete', tasks: [] } }),
      windowsLauncher: {
        inspect(opts) { calls.push(['inspect', opts]); return { supported: true, exists: false, optIn: false, shortcutPath: join(fakeHome, 'Desktop', 'Antigravity (Powertools).lnk') }; },
        create(opts) { calls.push(['create', opts]); return { ok: true, supported: true, created: true, exists: true, optIn: true, shortcutPath: join(fakeHome, 'Desktop', 'Antigravity (Powertools).lnk') }; },
        reveal(opts) { calls.push(['reveal', opts]); return { ok: true, supported: true, revealed: true, exists: true, shortcutPath: join(fakeHome, 'Desktop', 'Antigravity (Powertools).lnk') }; },
        remove(opts) { calls.push(['remove', opts]); return { ok: true, supported: true, removed: true, exists: false, optIn: false, shortcutPath: join(fakeHome, 'Desktop', 'Antigravity (Powertools).lnk') }; }
      },
      discover: async () => ['sampleNativeName'],
      connect: async () => mock2.client
    });
    await stop2.ready;
    await mock2.attachContext();

    const st = await mock2.rpc(10, { method: 'launcher.windowsDirectStatus' });
    assert.equal(st.supported, true);
    const cr = await mock2.rpc(11, { method: 'launcher.windowsDirectCreate' });
    assert.equal(cr.ok, true);
    assert.equal(cr.created, true);
    const rv = await mock2.rpc(12, { method: 'launcher.windowsDirectReveal' });
    assert.equal(rv.ok, true);
    assert.equal(rv.revealed, true);
    const rm = await mock2.rpc(13, { method: 'launcher.windowsDirectRemove' });
    assert.equal(rm.ok, true);
    assert.equal(rm.removed, true);

    assert.deepEqual(calls.map(c => c[0]), ['inspect', 'create', 'reveal', 'remove']);
    assert.equal(calls[0][1].platform, 'win32');
    assert.equal(calls[0][1].home, fakeHome);
    assert.equal(calls[0][1].env, customEnv);
    assert.equal(calls[0][1].dataDir, dir);
    assert.equal(calls[0][1].pluginDir, fakePluginDir);
    assert.equal(calls[1][1].pluginDir, fakePluginDir);
    assert.equal(calls[2][1].dataDir, dir);
    assert.equal(calls[3][1].dataDir, dir);
  } finally {
    await stop1?.();
    await stop2?.();
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('PR #175 title auto-renamer has zero idle cost when disabled, renames new titles when enabled, syncs on all settings/provider changes, and stops on shutdown', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-host-titlerename-'));
  const portFile = join(dir, 'port');
  writeFileSync(portFile, '12393\n');
  const originalFetch = globalThis.fetch;
  const targets = [
    { id: 'local-1', type: 'page', title: 'Local - Antigravity', url: 'https://127.0.0.1:5033/c/c-title', webSocketDebuggerUrl: 'ws://127.0.0.1:12393/devtools/page/local' }
  ];
  globalThis.fetch = async () => ({ json: async () => targets });

  let serviceFetchCalls = 0;
  let purgeCacheCalls = 0;
  const translateCalls = [];
  const convUpdates = [];
  const convStore = new Map([
    ['old-conv', { id: 'old-conv', metadata: { createTime: new Date(Date.now() - 3600_000).toISOString() }, annotations: { title: 'Old English Title' } }],
    ['new-conv', { id: 'new-conv', metadata: { createTime: new Date(Date.now() + 60_000).toISOString() }, annotations: { title: 'New English Title' } }]
  ]);

  const mock1 = createMockCdpClient({ origin: 'https://127.0.0.1:5033' });
  const mock2 = createMockCdpClient({ origin: 'https://127.0.0.1:5033' });
  let stop1;
  let stop2;
  try {
    // 1. End-to-end with real createConversationTitleAutoRenamer
    stop1 = startNativeIntegration({
      portFile,
      dataDir: dir,
      env: { ...process.env, ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234', ANTIGRAVITY_CSRF_TOKEN: 'host-csrf' },
      onStatus() {},
      parseSessionData: id => ({ conversationId: id, contextWindow: { usedTokens: 0, maxTokens: 1000, models: [] }, telemetry: {}, turns: [], requests: [], errors: [], progress: { status: 'complete', tasks: [] } }),
      translator: {
        purgeCache() { purgeCacheCalls += 1; },
        async translate(opts) {
          translateCalls.push(opts);
          return { ok: true, text: `ZH:${opts.text}`, cached: false, skipped: false, engine: opts.engine };
        }
      },
      conversationServiceFetcher: async (url, init) => {
        serviceFetchCalls += 1;
        const method = String(url).split('/').pop();
        const body = JSON.parse(init.body || '{}');
        if (method === 'ListConversations') {
          return { ok: true, status: 200, async json() { return { conversations: [...convStore.values()] }; } };
        }
        if (method === 'GetConversation') {
          return { ok: true, status: 200, async json() { return convStore.get(body.conversationId); } };
        }
        if (method === 'UpdateConversation') {
          convUpdates.push(body);
          const conv = convStore.get(body.conversationId);
          conv.annotations = { ...conv.annotations, ...body.annotations };
          return { ok: true, status: 200, async json() { return conv; } };
        }
        throw new Error(`Unexpected method: ${method}`);
      },
      discover: async () => ['sampleNativeName'],
      connect: async () => mock1.client
    });
    await stop1.ready;
    await mock1.attachContext();

    // Disabled by default -> ZERO ConversationService calls and no state file
    assert.equal(serviceFetchCalls, 0);
    assert.equal(existsSync(join(dir, 'title-translate-state.json')), false);

    // Enable betaSidebarTitleTranslate independently
    purgeCacheCalls = 0;
    const enabled = await mock1.rpc(1, {
      method: 'settings.set',
      settings: { language: 'zh-CN', betaThinkingTranslate: false, betaThinkingTrigger: 'manual', betaSidebarTitleTranslate: true }
    });
    assert.equal(enabled.betaSidebarTitleTranslate, true);

    await stop1.pollTitleRenamer();
    assert.equal(convStore.get('old-conv').annotations.title, 'Old English Title');
    assert.equal(convStore.get('new-conv').annotations.title, 'ZH:New English Title');
    assert.equal(convUpdates.length, 1);
    assert.equal(translateCalls.at(-1).useCache, false);
    assert.equal(translateCalls.at(-1).kind, 'title');
    assert.equal(existsSync(join(dir, 'title-translate-state.json')), true);

    // Disabling betaSidebarTitleTranslate must not purge thinking translation cache
    purgeCacheCalls = 0;
    await mock1.rpc(2, { method: 'settings.set', settings: { betaSidebarTitleTranslate: false } });
    assert.equal(purgeCacheCalls, 0);

    await stop1();
    stop1 = null;

    // 2. Lifecycle spy verifying sync() on startup + all 5 mutation RPCs, and stop() on shutdown
    let syncCount = 0;
    let stopCount = 0;
    const dir2 = join(dir, 'spy');
    stop2 = startNativeIntegration({
      portFile,
      dataDir: dir2,
      onStatus() {},
      parseSessionData: id => ({ conversationId: id, contextWindow: { usedTokens: 0, maxTokens: 1000, models: [] }, telemetry: {}, turns: [], requests: [], errors: [], progress: { status: 'complete', tasks: [] } }),
      titleRenamer: {
        sync() { syncCount += 1; },
        stop() { stopCount += 1; },
        async pollOnce() { return { ok: true, renamed: 0 }; }
      },
      aiProvidersStore: {
        list: () => [],
        get: () => null,
        resolveModel: () => ({ ok: false }),
        upsert: p => ({ ok: true, provider: { id: 'p1', ...p }, providers: [{ id: 'p1', ...p }] }),
        remove: () => ({ removed: true, providers: [] })
      },
      discover: async () => ['sampleNativeName'],
      connect: async () => mock2.client
    });
    await stop2.ready;
    await mock2.attachContext();

    assert.equal(syncCount, 1, 'sync() called once on startup');

    await mock2.rpc(10, { method: 'settings.set', settings: { compact: false } });
    assert.equal(syncCount, 2, 'sync() called on settings.set');

    await mock2.rpc(11, { method: 'settings.reset' });
    assert.equal(syncCount, 3, 'sync() called on settings.reset');

    const importRes = await mock2.rpc(12, {
      method: 'settings.import',
      payload: {
        format: SETTINGS_EXPORT_FORMAT,
        schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
        settings: { compact: true }
      }
    });
    assert.equal(importRes.appliedCount, 1);
    assert.equal(syncCount, 4, 'sync() called on settings.import');

    const savedProv = await mock2.rpc(13, {
      method: 'beta.providerSave',
      provider: { name: 'Local', protocol: 'openai', baseUrl: 'http://127.0.0.1:11434/v1', apiKey: '' }
    });
    assert.equal(savedProv.ok, true);
    assert.equal(syncCount, 5, 'sync() called on beta.providerSave');

    const delProv = await mock2.rpc(14, { method: 'beta.providerDelete', providerId: 'p1' });
    assert.equal(delProv.ok, true);
    assert.equal(syncCount, 6, 'sync() called on beta.providerDelete');

    assert.equal(stopCount, 0);
    await stop2();
    stop2 = null;
    assert.equal(stopCount, 1, 'stop() called cleanly on shutdown');
  } finally {
    await stop1?.();
    await stop2?.();
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('PR #171 native host isolates SSH accounts & quota samples, routes all accounts.* RPCs per host, defers auto-switch across shared busy scopes, and preserves v2.18.0 RPCs', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-host-ssh-accts-'));
  const portFile = join(dir, 'port');
  writeFileSync(portFile, '12349\n');
  const originalFetch = globalThis.fetch;
  const targets = [
    { id: 'local-1', type: 'page', title: 'Local - Antigravity', url: 'https://127.0.0.1:5021/c/c-local', webSocketDebuggerUrl: 'ws://127.0.0.1:12349/devtools/page/local' },
    { id: 'ssh-1', type: 'page', title: 'Proj - Antigravity (SSH: myserver)', url: 'https://127.0.0.1:5022/c/c-remote', webSocketDebuggerUrl: 'ws://127.0.0.1:12349/devtools/page/ssh' },
    { id: 'ssh-unresolved', type: 'page', title: 'Loading - Antigravity', url: 'https://127.0.0.1:5023/c/c-pending', webSocketDebuggerUrl: 'ws://127.0.0.1:12349/devtools/page/ssh-unresolved' },
    { id: 'ssh-alias', type: 'page', title: 'Other - Antigravity (SSH: alias)', url: 'https://127.0.0.1:5024/c/c-other', webSocketDebuggerUrl: 'ws://127.0.0.1:12349/devtools/page/ssh-alias' }
  ];
  globalThis.fetch = async () => ({ json: async () => targets });

  const localCalls = [];
  const sshCalls = [];
  const clientsByEndpoint = new Map();
  const now = Date.now();
  const serverScopes = ['a'.repeat(64)];
  let aliasScopes = serverScopes;
  let aliasBusy = true;
  let stop;
  try {
    stop = startNativeIntegration({
      portFile,
      dataDir: dir,
      env: { ANTIGRAVITY_APP_DATA_DIR: join(dir, 'local-app-data') },
      onStatus() {},
      parseSessionData: id => ({ conversationId: id, contextWindow: { usedTokens: 0, maxTokens: 1000, models: [] }, telemetry: {}, turns: [], requests: [], errors: [], progress: { status: 'complete', tasks: [] } }),
      detectProxies: async () => ({ ok: true, candidates: [{ url: 'http://127.0.0.1:7890' }] }),
      externalAgent: {
        async listWorkers() { return { ok: true, workers: [{ id: 'codex' }] }; },
        getWorkerStatus() { return { ok: true, sessions: [] }; }
      },
      accountsStore: {
        list() { localCalls.push('list'); return { activeId: 'local-a', accounts: [{ id: 'local-a', email: 'local@example.com' }], vaultSupported: true }; },
        syncActive() { localCalls.push('syncActive'); return { activeId: 'local-a', accounts: [], vaultSupported: true, canRecordQuota: true, confirmedQuotaEmail: 'local@example.com' }; },
        canRecordQuota() { return true; }
      },
      remoteTelemetry: {
        async state() {
          return {
            conversationId: 'c-remote',
            contextWindow: { usedTokens: 100, maxTokens: 1000, models: [] },
            telemetry: {},
            turns: [],
            requests: [],
            errors: [],
            progress: { status: 'complete', tasks: [] },
            remoteAccount: { email: 'remote@example.com', tokenMtimeMs: now - 30_000 },
            remoteAccountTimeline: [{ email: 'remote@example.com', sinceMs: now - 30_000 }]
          };
        },
        async accountInspect() { return { credentialScopes: aliasScopes }; },
        async dashboard() {
          return {
            remoteAccount: { email: 'remote@example.com', tokenMtimeMs: now - 30_000 },
            remoteAccountTimeline: [{ email: 'remote@example.com', sinceMs: now - 30_000 }],
            requests: [
              { id: 'before-login', model: 'Gemini 4 Neon (High)', inputTokens: 1000, timestampMs: now - 60_000 },
              { id: 'after-login', model: 'Gemini 4 Neon (High)', inputTokens: 1000, timestampMs: now - 1000 }
            ]
          };
        }
      },
      sshHostAccountsStore: {
        async list(host) { sshCalls.push(['list', host]); return { isRemoteSsh: true, sshHost: host, sshManaged: true, vaultSupported: true, activeId: 'ssh-a', accounts: [{ id: 'ssh-a', email: 'remote@example.com' }] }; },
        async syncActive(host, snap, opts) { sshCalls.push(['syncActive', host, snap?.email, opts?.windowStartedAtMs]); return { isRemoteSsh: true, sshHost: host, sshManaged: true, vaultSupported: true, activeId: 'ssh-a', accounts: [{ id: 'ssh-a', email: snap?.email || '' }] }; },
        async prepareAdd(host, opts) { sshCalls.push(['prepareAdd', host, opts?.pendingAlias]); return { ok: true, sshHost: host }; },
        async completeAdd(host, opts) { sshCalls.push(['completeAdd', host, opts?.email]); return { ok: true, sshHost: host, sshReconnectRequired: true }; },
        async switchAccount(host, id, { auto, canAutoSwitch }) {
          if (auto && !await canAutoSwitch(serverScopes)) return { autoSwitchDeferred: true };
          sshCalls.push(['switchAccount', host, id]);
          return { ok: true, sshReconnectRequired: true, sshHost: host, isRemoteSsh: true, sshManaged: true, activeId: id, accounts: [] };
        },
        async renameAccount(host, id, alias) { sshCalls.push(['renameAccount', host, id, alias]); return { ok: true }; },
        async setDisabled(host, id, disabled) { sshCalls.push(['setDisabled', host, id, disabled]); return { ok: true }; },
        async reorderAccounts(host, ids) { sshCalls.push(['reorderAccounts', host, ids]); return { ok: true }; },
        async refreshCredentials(host, opts) { sshCalls.push(['refreshCredentials', host, opts?.accountId]); return { ok: true }; },
        async refreshLocalQuotas(host, opts) { sshCalls.push(['refreshLocalQuotas', host, opts?.accountId]); return { ok: true }; },
        async removeAccount(host, id) { sshCalls.push(['removeAccount', host, id]); return { ok: true }; },
        async pickAutoSwitch(host, group, { activeModel, canAutoSwitch }) {
          if (!await canAutoSwitch(serverScopes)) return { candidate: null, candidates: [], autoSwitchDeferred: true };
          sshCalls.push(['pickAutoSwitch', host, group, activeModel]);
          return { candidate: { id: 'ssh-b' }, candidates: [{ id: 'ssh-b' }], isRemoteSsh: true, sshHost: host, sshManaged: true };
        },
        canRecordQuota() { return true; }
      },
      discover: async () => ['sampleNativeName'],
      connect: async endpoint => {
        const isSsh = endpoint.endsWith('/ssh');
        const isAlias = endpoint.endsWith('/ssh-alias');
        const sshHost = isAlias ? 'alias' : (isSsh ? 'myserver' : '');
        const isUnresolved = endpoint.endsWith('/ssh-unresolved');
        const originMap = {
          '/local': 'https://127.0.0.1:5021',
          '/ssh': 'https://127.0.0.1:5022',
          '/ssh-unresolved': 'https://127.0.0.1:5023',
          '/ssh-alias': 'https://127.0.0.1:5024'
        };
        const suffix = Object.keys(originMap).find(k => endpoint.endsWith(k));
        const mock = createMockCdpClient({
          origin: originMap[suffix],
          sshKind: (sshHost || isUnresolved) ? 'ssh' : '',
          sshHost,
          isBusy: () => isAlias && aliasBusy
        });
        clientsByEndpoint.set(endpoint, mock);
        return mock.client;
      }
    });

    await stop.ready;
    const localMock = clientsByEndpoint.get('ws://127.0.0.1:12349/devtools/page/local');
    const sshMock = clientsByEndpoint.get('ws://127.0.0.1:12349/devtools/page/ssh');
    const unresolvedMock = clientsByEndpoint.get('ws://127.0.0.1:12349/devtools/page/ssh-unresolved');
    const aliasMock = clientsByEndpoint.get('ws://127.0.0.1:12349/devtools/page/ssh-alias');
    for (const m of [localMock, sshMock, unresolvedMock, aliasMock]) {
      await m.attachContext();
    }

    // Enable multiAccount
    await localMock.rpc(1, { method: 'settings.set', settings: { multiAccount: true } });

    const localList = await localMock.rpc(2, { method: 'accounts.list' });
    assert.equal(localList.accounts[0].email, 'local@example.com');

    const sshList = await sshMock.rpc(3, { method: 'accounts.list' });
    assert.equal(sshList.isRemoteSsh, true);
    assert.equal(sshList.sshHost, 'myserver');
    assert.equal(sshList.sshManaged, true);
    assert.equal(sshList.accounts[0].email, 'remote@example.com');

    const sshSync = await sshMock.rpc(4, { method: 'accounts.syncActive', snapshot: { email: 'remote@example.com' }, windowStartedAtMs: now - 5000 });
    assert.equal(sshSync.sshHost, 'myserver');

    const sshSwitch = await sshMock.rpc(5, { method: 'accounts.switch', accountId: 'ssh-b' });
    assert.equal(sshSwitch.sshReconnectRequired, true);
    assert.equal(sshSwitch.sshHost, 'myserver');

    // Unresolved SSH window MUST NOT fall through to local accountsStore!
    const localCallsBefore = localCalls.length;
    const unresolvedList = await unresolvedMock.rpc(6, { method: 'accounts.list' });
    assert.equal(unresolvedList.isRemoteSsh, true);
    assert.equal(unresolvedList.sshManaged, false);
    assert.equal(localCalls.length, localCallsBefore);
    const unresolvedSwitch = await unresolvedMock.rpc(7, { method: 'accounts.switch', accountId: 'local-a' });
    assert.match(unresolvedSwitch.error, /SSH/);
    assert.equal(localCalls.length, localCallsBefore);
    const unresolvedState = await unresolvedMock.rpc(70, { method: 'state', conversationId: 'c-pending' });
    assert.match(unresolvedState.error, /SSH/);

    // Auto-switch safety across shared busy SSH scopes
    const autoSwitch = { method: 'accounts.switch', accountId: 'ssh-a', auto: true };
    assert.equal((await sshMock.rpc(8, autoSwitch)).autoSwitchDeferred, true);
    assert.equal((await sshMock.rpc(80, { method: 'accounts.autoSwitchCandidate', depletedGroupKey: 'gemini' })).autoSwitchDeferred, true);
    aliasScopes = ['b'.repeat(64)];
    assert.equal((await sshMock.rpc(9, autoSwitch)).sshReconnectRequired, true);
    aliasScopes = serverScopes;
    aliasBusy = false;
    assert.equal((await sshMock.rpc(10, autoSwitch)).sshReconnectRequired, true);
    const cand = await sshMock.rpc(81, { method: 'accounts.autoSwitchCandidate', depletedGroupKey: 'gemini', activeModel: 'gemini-4' });
    assert.equal(cand.candidate.id, 'ssh-b');

    // Remaining SSH accounts.* RPC routing coverage
    assert.equal((await sshMock.rpc(82, { method: 'accounts.prepareAdd', pendingAlias: 'work' })).ok, true);
    assert.equal((await sshMock.rpc(83, { method: 'accounts.completeAdd', email: 'new@example.com' })).ok, true);
    assert.equal((await sshMock.rpc(84, { method: 'accounts.rename', accountId: 'ssh-a', alias: 'Main' })).ok, true);
    assert.equal((await sshMock.rpc(85, { method: 'accounts.setDisabled', accountId: 'ssh-a', disabled: true })).ok, true);
    assert.equal((await sshMock.rpc(86, { method: 'accounts.reorder', orderedIds: ['ssh-b', 'ssh-a'] })).ok, true);
    assert.equal((await sshMock.rpc(87, { method: 'accounts.refreshCredentials', accountId: 'ssh-a' })).ok, true);
    assert.equal((await sshMock.rpc(88, { method: 'accounts.refreshLocalQuotas', accountId: 'ssh-a' })).ok, true);
    assert.equal((await sshMock.rpc(89, { method: 'accounts.remove', accountId: 'ssh-b' })).ok, true);

    assert.deepEqual(sshCalls.slice(0, 5), [
      ['list', 'myserver'],
      ['syncActive', 'myserver', 'remote@example.com', now - 5000],
      ['switchAccount', 'myserver', 'ssh-b'],
      ['switchAccount', 'myserver', 'ssh-a'],
      ['switchAccount', 'myserver', 'ssh-a']
    ]);

    // SSH state strips remoteAccountTimeline & includes remoteAccountEmail
    const sshState = await sshMock.rpc(90, { method: 'state', conversationId: 'c-remote', accountKey: 'remote@example.com' });
    assert.equal(sshState.remoteAccountEmail, 'remote@example.com');
    assert.equal(Object.hasOwn(sshState, 'remoteAccountTimeline'), false);

    // Per-host SSH quota isolation & attribution
    await localMock.rpc(11, { method: 'accounts.syncActive', snapshot: { email: 'local@example.com' } });
    const quota = (bucketId, accountKey) => ({
      method: 'quota.observe', accountKey,
      groups: [{ displayName: 'Gemini', buckets: [{ bucketId, remainingFraction: 0.5, resetTimeMs: now + 600_000 }] }]
    });
    const remoteQuota = await sshMock.rpc(12, quota('gemini-remote', 'remote@example.com'));
    assert.equal(remoteQuota.estimates[0].observedRequests, 1);
    await aliasMock.rpc(13, quota('gemini-alias', 'remote@example.com'));
    assert.deepEqual(JSON.parse(readFileSync(join(dir, 'account-timeline.json'), 'utf8')).map(row => row.email), ['local@example.com']);
    for (const [host, id] of [['myserver', 'gemini-remote'], ['alias', 'gemini-alias']]) {
      const samples = JSON.parse(readFileSync(join(dir, 'ssh-quota', sshHostScope(host), 'quota-samples.json'), 'utf8'));
      assert.deepEqual(samples.map(row => row.id), [`remote@example.com::${id}`]);
    }
    const dash = await sshMock.rpc(14, { method: 'dashboard', accountKey: 'remote@example.com' });
    assert.equal(dash.isRemoteSsh, true);
    assert.equal(dash.activeAccountEmail, 'remote@example.com');
    assert.deepEqual(dash.accountEmails, ['remote@example.com']);
    assert.equal(Object.hasOwn(dash, 'remoteAccountTimeline'), false);
    assert.deepEqual(dash.quotaSamples.map(row => row.bucketId), ['gemini-remote']);
    assert.equal(dash.requests.find(r => r.id === 'after-login')?.accountEmail, 'remote@example.com');
    assert.equal(dash.requests.find(r => r.id === 'before-login')?.accountEmail, undefined);

    // SSH-window checks for proxy / file / sync & v2.18.0 RPC preservation
    const sshProxyDetect = await sshMock.rpc(15, { method: 'proxy.detect' });
    assert.deepEqual(sshProxyDetect, { ok: false, code: 'SSH_UNSUPPORTED' });
    const localProxyDetect = await localMock.rpc(16, { method: 'proxy.detect' });
    assert.equal(localProxyDetect.ok, true);
    const workersList = await localMock.rpc(17, { method: 'external.workers.list' });
    assert.equal(workersList.ok, true);
    assert.equal(workersList.workers[0].id, 'codex');
    const providersList = await localMock.rpc(18, { method: 'beta.providersList' });
    assert.equal(providersList.ok, true);
    assert.deepEqual(providersList.providers, []);
  } finally {
    await stop?.();
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('nativeSource and startNativeIntegration fingerprint bundles with bundleHash so same-version hot-installs reload live UI and health rejects stale hashes', async () => {
  const pkgVersion = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
  const expectedHash = nativeBundleHash();
  assert.match(expectedHash, /^[a-f0-9]{16}$/);

  const origin = 'https://127.0.0.1:5055';
  const source = nativeSource(origin, ['sampleNativeName']);
  assert.ok(source.includes(`globalThis.__agyBundleHash=${JSON.stringify(expectedHash)};`));

  // 1. Same version + SAME bundleHash + healthy -> outer guard stays idempotent (no dispose/boot)
  let sameDisposed = false;
  const sameCtx = vm.createContext({
    location: { origin },
    window: null,
    top: null,
    document: {},
    setTimeout: () => 0,
    console,
    __agyPowertools: { version: pkgVersion, bundleHash: expectedHash, status: { healthy: true }, dispose() { sameDisposed = true; } }
  });
  sameCtx.window = sameCtx; sameCtx.top = sameCtx; sameCtx.globalThis = sameCtx;
  vm.runInContext(source, sameCtx);
  assert.equal(sameDisposed, false);
  assert.equal(sameCtx.__agyBundleHash, undefined);

  // 2. Same version + STALE/MISSING bundleHash -> outer guard enters boot, sets __agyBundleHash, and disposes old instance
  let staleDisposed = false;
  const staleCtx = vm.createContext({
    location: { origin },
    window: null,
    top: null,
    document: { head: {}, body: {} },
    ReactDOM: { createRoot() {} },
    createFileRoute() {},
    setTimeout: () => 0,
    console: { ...console, error() {} },
    __agyPowertools: { version: pkgVersion, bundleHash: '0000000000000000', status: { healthy: true }, dispose() { staleDisposed = true; } }
  });
  staleCtx.window = staleCtx; staleCtx.top = staleCtx; staleCtx.globalThis = staleCtx;
  vm.runInContext(source, staleCtx);
  assert.equal(staleCtx.__agyBundleHash, expectedHash);
  assert.equal(staleDisposed, true);

  // 3. startNativeIntegration health() rejects stale same-version bundleHash and poll() restores when bundleHash mismatches
  const dir = mkdtempSync(join(tmpdir(), 'agy-bundle-hash-host-'));
  const portFile = join(dir, 'DevToolsActivePort');
  writeFileSync(portFile, '12455\n/devtools/browser/test\n');
  const originalFetch = globalThis.fetch;
  let reportedHash = '0000000000000000';
  let restoreEvals = 0;
  let stop;
  try {
    globalThis.fetch = async url => {
      if (String(url).includes('/json/list')) {
        return {
          ok: true,
          async json() {
            return [{
              id: 'win-hash',
              type: 'page',
              title: 'Antigravity',
              url: `${origin}/workspace`,
              webSocketDebuggerUrl: 'ws://127.0.0.1:12455/devtools/page/win-hash'
            }];
          }
        };
      }
      throw new Error(`unexpected fetch: ${url}`);
    };
    stop = startNativeIntegration({
      parseSessionData: () => ({}),
      portFile,
      dataDir: dir,
      onStatus() {},
      discover: async () => ['sampleNativeName'],
      connect: async () => ({
        socket: { addEventListener() {}, close() {} },
        onEvent() {},
        async send(method, params = {}) {
          if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame-1' } } };
          if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script-1' };
          if (method === 'Runtime.evaluate') {
            const expr = String(params.expression || '');
            if (expr.includes(`globalThis.__agyBundleHash=${JSON.stringify(expectedHash)};`)) {
              restoreEvals += 1;
              if (restoreEvals >= 2) reportedHash = expectedHash;
              return { result: { value: true } };
            }
            if (expr.includes('navigator.userAgent') && expr.includes('isHub')) {
              return { result: { value: { ua: 'Mozilla/5.0 Antigravity/2.34.0', isHub: true, sshKind: '', sshHost: '', title: 'Antigravity' } } };
            }
            if (expr.includes('compatibilityError')) {
              return {
                result: {
                  value: {
                    version: pkgVersion,
                    bundleHash: reportedHash,
                    healthy: true,
                    mounted: 1,
                    conversationId: 'c-1',
                    compatibilityError: '',
                    clientVersion: '2.34.0'
                  }
                }
              };
            }
            if (expr.includes('__agyPowertoolsPending')) {
              assert.ok(expr.includes(JSON.stringify(expectedHash)), 'poll restore check must compare against expectedBundleHash');
              return { result: { value: { restore: reportedHash !== expectedHash, cssReady: true, cssRev: 0, cssActive: false } } };
            }
          }
          return {};
        }
      })
    });
    await stop.ready;
    assert.equal(restoreEvals, 1, 'initial attach injects nativeSource once');

    const staleHealth = await stop.health();
    assert.equal(staleHealth.bundleHash, expectedHash);
    assert.equal(staleHealth.healthy, false, 'stale same-version bundleHash must not report healthy');
    assert.equal(staleHealth.windows[0].healthy, false);
    assert.equal(staleHealth.windows[0].bundleHash, '0000000000000000');

    await stop.check();
    assert.equal(restoreEvals, 2, 'poll check must re-inject nativeSource when bundleHash mismatches');

    const freshHealth = await stop.health();
    assert.equal(freshHealth.healthy, true);
    assert.equal(freshHealth.bundleHash, expectedHash);
    assert.equal(freshHealth.windows[0].healthy, true);
    assert.equal(freshHealth.windows[0].bundleHash, expectedHash);
  } finally {
    await stop?.();
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('betaTranslateTargetLang resolves host RPC fallbacks and aborts in-flight requests on target change without purging disk cache', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-host-target-lang-'));
  const portFile = join(dir, 'port');
  writeFileSync(portFile, '12399\n');
  const originalFetch = globalThis.fetch;
  const targets = [
    { id: 'local-1', type: 'page', title: 'Local - Antigravity', url: 'https://127.0.0.1:5039/c/c-lang', webSocketDebuggerUrl: 'ws://127.0.0.1:12399/devtools/page/local' }
  ];
  globalThis.fetch = async () => ({ json: async () => targets });

  let purgeCalls = 0;
  let abortedInFlight = false;
  let releasePending = null;
  const seenThinkingTargets = [];
  const seenBatchTargets = [];

  const mock = createMockCdpClient({ origin: 'https://127.0.0.1:5039' });
  let stop;
  try {
    stop = startNativeIntegration({
      portFile,
      dataDir: dir,
      onStatus() {},
      parseSessionData: id => ({ conversationId: id, contextWindow: { usedTokens: 0, maxTokens: 1000, models: [] }, telemetry: {}, turns: [], requests: [], errors: [], progress: { status: 'complete', tasks: [] } }),
      translator: {
        purgeCache() { purgeCalls += 1; },
        async translate(opts) {
          seenThinkingTargets.push(opts.targetLang);
          if (opts.text === 'HOLD') {
            return await new Promise((resolve, reject) => {
              releasePending = resolve;
              opts.signal?.addEventListener('abort', () => {
                abortedInFlight = true;
                const err = new Error('aborted');
                err.name = 'AbortError';
                reject(err);
              }, { once: true });
            });
          }
          return { ok: true, text: `[${opts.targetLang}] ${opts.text}`, cached: false, skipped: false, engine: opts.engine };
        },
        async translateBatch(opts) {
          seenBatchTargets.push(opts.targetLang);
          return {
            ok: true,
            engine: opts.engine,
            results: (opts.texts || []).map(t => ({ text: `[${opts.targetLang}] ${t}`, cached: false, skipped: false }))
          };
        }
      },
      discover: async () => ['sampleNativeName'],
      connect: async () => mock.client
    });
    await stop.ready;
    await mock.attachContext();

    await mock.rpc(1, {
      method: 'settings.set',
      settings: { language: 'zh-CN', betaThinkingTranslate: true, betaActivityTranslate: true, betaTranslateTargetLang: 'ja' }
    });

    // Omitting request.targetLang falls back to resolveTranslateTargetLang(settings) => 'ja'
    const trRes = await mock.rpc(2, { method: 'beta.translateThinking', text: 'Inspect cache' });
    assert.equal(trRes.ok, true);
    assert.equal(trRes.text, '[ja] Inspect cache');
    const batchRes = await mock.rpc(3, { method: 'beta.translateBatch', texts: ['Check tests'] });
    assert.equal(batchRes.ok, true);
    assert.equal(batchRes.results[0].text, '[ja] Check tests');
    assert.deepEqual(seenThinkingTargets, ['ja']);
    assert.deepEqual(seenBatchTargets, ['ja']);

    // Switching betaTranslateTargetLang while a request is in-flight aborts the request WITHOUT purging cache
    const heldPromise = mock.rpc(4, { method: 'beta.translateThinking', reqId: 'hold-1', text: 'HOLD' });
    await new Promise(r => setImmediate(r));
    purgeCalls = 0;
    await mock.rpc(5, { method: 'settings.set', settings: { betaTranslateTargetLang: 'en' } });
    const heldReply = await heldPromise;
    assert.equal(abortedInFlight, true);
    assert.equal(heldReply.aborted, true);
    assert.equal(purgeCalls, 0, 'changing betaTranslateTargetLang must preserve disk translation cache');
    void releasePending;

    // Resetting betaTranslateTargetLang back to '' falls back to UI language (zh-CN)
    await mock.rpc(6, { method: 'settings.set', settings: { betaTranslateTargetLang: '' } });
    const fallbackRes = await mock.rpc(7, { method: 'beta.translateThinking', text: 'Inspect cache' });
    assert.equal(fallbackRes.ok, true);
    assert.equal(fallbackRes.text, '[zh-CN] Inspect cache');
  } finally {
    await stop?.();
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('animation frame rate changes propagate between local and SSH windows', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-motion-windows-'));
  const portFile = join(dir, 'port');
  writeFileSync(portFile, '12349\n');
  const originalFetch = globalThis.fetch;
  const localOrigin = 'https://127.0.0.1:5021';
  const sshOrigin = 'https://127.0.0.1:5022';
  const local = createMockCdpClient({ origin: localOrigin });
  const ssh = createMockCdpClient({ origin: sshOrigin, sshKind: 'ssh', sshHost: 'myserver' });
  globalThis.fetch = async () => ({ json: async () => [
    { id: 'local', type: 'page', title: 'Local - Antigravity', url: localOrigin + '/c/local', webSocketDebuggerUrl: 'ws://127.0.0.1:12349/devtools/page/local' },
    { id: 'ssh', type: 'page', title: 'Remote - Antigravity (SSH: myserver)', url: sshOrigin + '/c/remote', webSocketDebuggerUrl: 'ws://127.0.0.1:12349/devtools/page/ssh' }
  ] });

  let stop;
  try {
    stop = startNativeIntegration({
      portFile, dataDir: dir, onStatus() {},
      parseSessionData: () => ({}),
      discover: async () => ['sampleNativeName'],
      connect: async endpoint => (endpoint.endsWith('/ssh') ? ssh : local).client
    });
    await stop.ready;
    await Promise.all([local.attachContext(), ssh.attachContext()]);
    assert.equal((await local.rpc(1, { method: 'settings.set', settings: { animationFps: 45 } })).animationFps, 45);
    assert.equal((await ssh.rpc(2, { method: 'settings.set', settings: { animationFps: 15 } })).animationFps, 15);
    for (const window of [local, ssh]) {
      assert.ok(window.client.evals.includes('globalThis.__agyPowertools?.setAnimationFps?.(45)'));
      assert.ok(window.client.evals.includes('globalThis.__agyPowertools?.setAnimationFps?.(15)'));
    }
  } finally {
    await stop?.();
    globalThis.fetch = originalFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});
