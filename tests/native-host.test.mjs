import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, truncateSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { startNativeIntegration } from '../lib/native-host.mjs';

const origin = 'https://127.0.0.1:54999';
const fileMethods = ['open', 'openWithList', 'openWith', 'reveal', 'copy', 'path', 'attach'];
const pasteBinding = '__agyPowertoolsPasteHost';
const pasteMethod = 'file.savePastedText';

async function startHost(t, { evaluateProbe, platform = process.platform, env = {}, settings = {}, translator, options = {} }) {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-host-security-'));
  const portFile = join(dataDir, 'DevToolsActivePort');
  const localFile = join(dataDir, 'Downloads sample.png');
  writeFileSync(portFile, '54999');
  writeFileSync(localFile, 'sample');
  const target = { id: 'hub', type: 'page', url: origin, title: 'Antigravity', webSocketDebuggerUrl: 'ws://127.0.0.1:54999/devtools/page/hub' };
  t.mock.method(globalThis, 'fetch', async () => ({ json: async () => [target] }));
  const calls = [];
  const replies = new Map();
  let receive;
  let closed = false;
  let requestId = 0;
  let contextId = 1;
  const createContext = () => receive({ method: 'Runtime.executionContextCreated', params: { context: {
    id: contextId, origin, auxData: { isDefault: true, frameId: 'frame' }
  } } });
  const sendBinding = async (name, method, payload) => {
    const id = ++requestId;
    await receive({ method: 'Runtime.bindingCalled', params: {
      name, executionContextId: contextId, payload: JSON.stringify({ ...payload, id, method })
    } });
    return replies.get(id);
  };
  const rpc = (method, uri = pathToFileURL(localFile).href, params = {}) => sendBinding('__agyPowertoolsHost', method, { uri, ...params });
  const host = startNativeIntegration({
    dataDir, portFile, platform, env, wsl: false,
    settings: { get: () => ({ enabled: true, fileContextMenu: true, ...settings }) },
    translator,
    parseSessionData: () => ({}),
    ...options,
    onStatus() {},
    discover: async () => [],
    connect: async () => ({
      socket: { addEventListener() {}, close() { closed = true; } },
      onEvent(fn) { receive = fn; },
      async send(method, params = {}) {
        calls.push({ method, params });
        if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
        if (method === 'Runtime.enable') await createContext();
        if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
        if (method === 'Runtime.evaluate' && params.expression.includes('const isHub=')) {
          return evaluateProbe(params, rpc);
        }
        if (method === 'Runtime.evaluate' && params.expression.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
          runInNewContext(params.expression, {
            __agyPowertoolsReceive: (id, value) => replies.set(id, JSON.parse(JSON.stringify(value)))
          });
        }
        return { result: { value: false } };
      }
    })
  });
  t.after(async () => {
    await host();
    rmSync(dataDir, { recursive: true, force: true });
  });
  await host.ready;
  return {
    host, calls, dataDir, localFile, rpc, sendBinding, isClosed: () => closed,
    async navigate() {
      await receive({ method: 'Runtime.executionContextsCleared' });
      contextId += 1;
      await createContext();
    }
  };
}

test('Thinking RPC forwards the cache opt-out and native shutdown flushes the translator', async t => {
  const options = [];
  let flushes = 0;
  const { rpc, host } = await startHost(t, {
    evaluateProbe: () => ({ result: { value: { isHub: true } } }),
    settings: { betaThinkingTranslate: true },
    translator: {
      translate(opts) {
        options.push(opts);
        return { ok: true, text: 'Translated text', engine: 'free' };
      },
      flushCache() { flushes += 1; }
    }
  });
  assert.equal((await rpc('beta.translateThinking', undefined, { text: 'Streaming tail', useCache: false })).ok, true);
  assert.equal((await rpc('beta.translateThinking', undefined, { text: 'Complete paragraph' })).ok, true);
  assert.deepEqual(options.map(opts => opts.useCache), [false, true]);
  assert.equal(flushes, 0);
  await host();
  assert.equal(flushes, 1);
});

test('local state revises cached pricing at UTC midnight and sends settings changes without reparsing', async t => {
  const appDataDir = mkdtempSync(join(tmpdir(), 'agy-host-state-'));
  const previous = process.env.ANTIGRAVITY_APP_DATA_DIR;
  process.env.ANTIGRAVITY_APP_DATA_DIR = appDataDir;
  t.after(() => {
    if (previous === undefined) delete process.env.ANTIGRAVITY_APP_DATA_DIR;
    else process.env.ANTIGRAVITY_APP_DATA_DIR = previous;
    rmSync(appDataDir, { recursive: true, force: true });
  });
  const conversationId = 'conv-state';
  const logs = join(appDataDir, 'brain', conversationId, '.system_generated', 'logs');
  mkdirSync(logs, { recursive: true });
  writeFileSync(join(logs, 'transcript.jsonl'), '{}\n');

  const promoTime = Date.parse('2026-11-30T23:59:59Z');
  t.mock.timers.enable({ apis: ['Date'], now: promoTime });
  let settings = { enabled: true, pricingMode: 'promo', language: 'en' };
  const request = { model: 'Gemini 4 Argon (High)', inputTokens: 1_000_000 };
  let parses = 0;
  const { rpc, dataDir } = await startHost(t, {
    evaluateProbe: () => ({ result: { value: { isHub: true } } }),
    options: {
      settings: { get: () => ({ ...settings }) },
      parseSessionData(id) {
        parses++;
        return { conversationId: id, requests: [request, { ...request, timestampMs: promoTime }] };
      }
    }
  });
  const state = knownRev => rpc('state', undefined, { conversationId, knownRev });
  const first = await state();
  assert.equal(first.costUsd, 4);
  assert.equal(parses, 1);
  assert.equal((await state(first.stateRev)).unchanged, true);

  settings = { ...settings, language: 'zh-CN' };
  const updated = await state(first.stateRev);
  assert.equal(updated.settings.language, 'zh-CN');
  assert.equal(updated.costUsd, 4);
  assert.notEqual(updated.stateRev, first.stateRev);
  assert.equal(parses, 1);
  assert.equal((await state(updated.stateRev)).unchanged, true);

  t.mock.timers.tick(1000);
  const nextDay = await state(updated.stateRev);
  assert.equal(nextDay.costUsd, 6);
  assert.notEqual(nextDay.stateRev, updated.stateRev);
  assert.equal(parses, 2);

  writeFileSync(join(dataDir, 'pricing.json'), JSON.stringify({
    rates: [{ model: 'gemini-4-argon', input: 7, cache: 0, output: 0 }]
  }));
  const newPricing = await state(nextDay.stateRev);
  assert.equal(newPricing.costUsd, 14);
  assert.notEqual(newPricing.stateRev, nextDay.stateRev);
  assert.equal((await state(newPricing.stateRev)).unchanged, true);
});

test('CDP retries the hub probe before installing its binding and preserves local attachment after navigation', async t => {
  let probes = 0;
  let initialized = true;
  let earlyReply;
  let initialContext;
  const state = await startHost(t, {
    async evaluateProbe(params, rpc) {
      probes += 1;
      if (probes === 1) {
        initialContext = params.contextId;
        earlyReply = await rpc('file.attach');
        throw new Error('Execution context initializing');
      }
      const value = await runInNewContext(params.expression, {
        location: { origin },
        navigator: { userAgent: initialized && probes !== 2 ? 'Antigravity/2.36.0' : '' },
        document: { title: 'Antigravity' }
      });
      return { result: { value } };
    }
  });
  assert.equal(initialContext, 1);
  assert.equal(earlyReply, undefined);
  assert.equal(probes, 3);
  assert.deepEqual(state.calls.slice(0, 6).map(call => call.method), [
    'Page.getFrameTree', 'Runtime.enable', 'Runtime.evaluate', 'Runtime.evaluate', 'Runtime.evaluate', 'Runtime.addBinding'
  ]);
  assert.equal(state.calls[5].params.name, '__agyPowertoolsHost');
  assert.equal(state.calls[6].method, 'Runtime.addBinding');
  assert.equal(state.calls[6].params.name, pasteBinding);
  assert.equal(state.isClosed(), false);
  assert.equal((await state.rpc('file.attach')).base64, Buffer.from('sample').toString('base64'));

  initialized = false;
  await state.navigate();
  for (const method of fileMethods) {
    assert.match((await state.rpc(`file.${method}`)).error, /正在识别文件所在的窗口/);
  }
  initialized = true;
  assert.equal((await state.rpc('file.path')).path, state.localFile);
  assert.equal((await state.rpc('file.attach')).mode, 'media');
});

test('CDP closes rejected or unavailable hub probes without binding or injection', async t => {
  for (const verdict of [false, undefined, 'true', new Error('Probe failed')]) {
    await t.test(String(verdict), async sub => {
      const state = await startHost(sub, {
        evaluateProbe() {
          if (verdict instanceof Error) throw verdict;
          return { result: { value: { isHub: verdict } } };
        }
      });
      assert.equal(state.isClosed(), true);
      assert.equal((await state.host.health()).connected, false);
      assert.deepEqual(state.calls.map(call => call.method), [
        'Page.getFrameTree', 'Runtime.enable', 'Runtime.evaluate', 'Runtime.evaluate', 'Runtime.evaluate'
      ]);
      assert.equal(await state.rpc('file.attach'), undefined);
    });
  }
});

test('SSH renderer or SSH host configuration blocks every local file RPC', async t => {
  for (const windowSsh of [true, false]) {
    await t.test(windowSsh ? 'renderer SSH' : 'host SSH', async sub => {
      const { rpc, sendBinding } = await startHost(sub, {
        platform: 'linux',
        env: windowSsh ? {} : { SSH_CONNECTION: '127.0.0.1 12345 127.0.0.1 22' },
        settings: { pasteCollapse: true },
        evaluateProbe: () => ({ result: { value: { isHub: true, sshKind: windowSsh ? 'ssh' : '' } } })
      });
      for (const method of ['open', 'openWith', 'reveal', 'copy']) {
        assert.match((await rpc(`file.${method}`)).error, /SSH/);
      }
      assert.deepEqual(await rpc('file.openWithList'), { ok: true, sshUnsupported: true, apps: [] });
      assert.equal((await rpc('file.path', 'file:///remote/sample.png')).path, '/remote/sample.png');
      const attachment = await rpc('file.attach', 'file:///remote/sample.png');
      assert.equal(attachment.mode, 'mention');
      assert.equal(attachment.path, '/remote/sample.png');
      assert.equal(attachment.base64, undefined);
      assert.match((await sendBinding(pasteBinding, pasteMethod, { base64: 'dGVzdA==' })).error, /SSH/);
    });
  }
});

test('Issue #271: beta.translateBatch and translation cache/abort lifecycle stay decoupled from betaThinkingTranslate and manual trigger', async t => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-host-issue271-'));
  const portFile = join(dataDir, 'DevToolsActivePort');
  writeFileSync(portFile, '54998');
  const hostOrigin = 'https://127.0.0.1:54998';
  const target = { id: 'hub', type: 'page', url: hostOrigin, title: 'Antigravity', webSocketDebuggerUrl: 'ws://127.0.0.1:54998/devtools/page/hub' };
  t.mock.method(globalThis, 'fetch', async () => ({ json: async () => [target] }));

  let receive;
  let requestId = 0;
  const replies = new Map();
  let purgeCalls = 0;
  let pendingThinking = null;
  let pendingBatch = null;

  const mockTranslator = {
    purgeCache() { purgeCalls += 1; },
    async translate(opts) {
      if (opts.text === 'HOLD_THINK') {
        return await new Promise((resolve, reject) => {
          pendingThinking = { resolve, reject, signal: opts.signal };
          opts.signal?.addEventListener('abort', () => {
            const err = new Error('aborted');
            err.name = 'AbortError';
            reject(err);
          }, { once: true });
        });
      }
      return { ok: true, text: `[${opts.targetLang}] ${opts.text}`, cached: false, engine: opts.engine };
    },
    async translateBatch(opts) {
      if (opts.items?.[0] === 'HOLD_BATCH') {
        return await new Promise((resolve, reject) => {
          pendingBatch = { resolve, reject, signal: opts.signal };
          opts.signal?.addEventListener('abort', () => {
            const err = new Error('aborted');
            err.name = 'AbortError';
            reject(err);
          }, { once: true });
        });
      }
      return {
        ok: true,
        engine: opts.engine,
        items: (opts.items || []).map(item => ({ text: `[${opts.targetLang}] ${item}`, cached: false, skipped: false }))
      };
    }
  };

  const rpc = async (method, payload = {}) => {
    const id = ++requestId;
    await receive({
      method: 'Runtime.bindingCalled',
      params: {
        name: '__agyPowertoolsHost',
        executionContextId: 1,
        payload: JSON.stringify({ id, method, ...payload })
      }
    });
    return replies.get(id);
  };

  const host = startNativeIntegration({
    dataDir,
    portFile,
    wsl: false,
    parseSessionData: () => ({}),
    onStatus() {},
    discover: async () => [],
    translator: mockTranslator,
    titleRenamer: { sync() {}, stop() {}, async pollOnce() { return { ok: true, renamed: 0 }; } },
    connect: async () => ({
      socket: { addEventListener() {}, close() {} },
      onEvent(fn) { receive = fn; },
      async send(method, params = {}) {
        if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
        if (method === 'Runtime.enable') {
          await receive({
            method: 'Runtime.executionContextCreated',
            params: { context: { id: 1, origin: hostOrigin, auxData: { isDefault: true, frameId: 'frame' } } }
          });
        }
        if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
        if (method === 'Runtime.evaluate' && params.expression.includes('const isHub=')) {
          return { result: { value: { isHub: true, sshKind: '' } } };
        }
        if (method === 'Runtime.evaluate' && params.expression.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
          runInNewContext(params.expression, {
            __agyPowertoolsReceive: (id, value) => replies.set(id, JSON.parse(JSON.stringify(value)))
          });
        }
        return { result: { value: false } };
      }
    })
  });

  t.after(async () => {
    await host();
    rmSync(dataDir, { recursive: true, force: true });
  });
  await host.ready;

  // 1. beta.translateBatch works when betaThinkingTranslate is false AND betaThinkingTrigger is manual
  await rpc('settings.set', {
    settings: {
      enabled: true,
      language: 'zh-CN',
      betaThinkingTranslate: false,
      betaThinkingTrigger: 'manual',
      betaActivityTranslate: true
    }
  });
  const decoupledRes = await rpc('beta.translateBatch', { reqId: 'trb-decoupled', texts: ['Run tests'] });
  assert.equal(decoupledRes.ok, true);
  assert.equal(decoupledRes.results[0].text, '[zh-CN] Run tests');

  // 2. Switching betaThinkingTrigger to manual does NOT abort an in-flight activity batch
  await rpc('settings.set', { settings: { betaThinkingTranslate: true, betaThinkingTrigger: 'auto', betaActivityTranslate: true } });
  pendingThinking = null;
  pendingBatch = null;
  const thinkPromise = rpc('beta.translateThinking', { reqId: 'tr-hold-1', text: 'HOLD_THINK' });
  const batchPromise = rpc('beta.translateBatch', { reqId: 'trb-hold-1', texts: ['HOLD_BATCH'] });
  await new Promise(r => setTimeout(r, 20));
  assert.ok(pendingThinking && pendingBatch);

  await rpc('settings.set', { settings: { betaThinkingTrigger: 'manual' } });
  assert.equal(pendingBatch.signal.aborted, false, 'switching trigger to manual must not abort activity batches');

  // 3. Turning off betaThinkingTranslate while betaActivityTranslate is ON aborts ONLY thinking, NOT activity batch, and keeps shared cache
  purgeCalls = 0;
  await rpc('settings.set', { settings: { betaThinkingTranslate: false } });
  const thinkReply = await thinkPromise;
  assert.equal(thinkReply.ok, false);
  assert.equal(thinkReply.aborted, true);
  assert.equal(pendingBatch.signal.aborted, false, 'turning off betaThinkingTranslate must not abort in-flight activity batch');
  assert.equal(purgeCalls, 0, 'turning off betaThinkingTranslate must not purge shared cache while betaActivityTranslate is on');

  pendingBatch.resolve({ ok: true, engine: 'free', items: [{ text: 'BATCH_DONE', cached: false, skipped: false }] });
  const batchDone = await batchPromise;
  assert.equal(batchDone.ok, true);
  assert.equal(batchDone.results[0].text, 'BATCH_DONE');

  // 4. Changing betaTranslateTargetLang while only betaActivityTranslate is ON aborts in-flight activity batch without purging cache
  pendingBatch = null;
  const langBatchPromise = rpc('beta.translateBatch', { reqId: 'trb-hold-lang', texts: ['HOLD_BATCH'] });
  await new Promise(r => setTimeout(r, 20));
  assert.ok(pendingBatch);
  purgeCalls = 0;
  await rpc('settings.set', { settings: { betaTranslateTargetLang: 'ja' } });
  const langBatchReply = await langBatchPromise;
  assert.equal(langBatchReply.ok, false);
  assert.equal(langBatchReply.aborted, true);
  assert.equal(purgeCalls, 0);

  // 5. Turning off betaActivityTranslate while all other translation consumers are off aborts in-flight batch AND purges cache
  pendingBatch = null;
  const finalBatchPromise = rpc('beta.translateBatch', { reqId: 'trb-hold-off', texts: ['HOLD_BATCH'] });
  await new Promise(r => setTimeout(r, 20));
  assert.ok(pendingBatch);
  purgeCalls = 0;
  await rpc('settings.set', { settings: { betaActivityTranslate: false } });
  const finalBatchReply = await finalBatchPromise;
  assert.equal(finalBatchReply.ok, false);
  assert.equal(finalBatchReply.aborted, true);
  assert.equal(purgeCalls, 1, 'turning off the last translation consumer must purge shared cache');

  // 6. Turning off betaThinkingTranslate while betaSidebarTitleTranslate is ON does NOT purge shared cache
  await rpc('settings.set', { settings: { betaThinkingTranslate: true, betaSidebarTitleTranslate: true } });
  purgeCalls = 0;
  await rpc('settings.set', { settings: { betaThinkingTranslate: false } });
  assert.equal(purgeCalls, 0);

  // 7. beta.translateBatch rejects with code='disabled' when betaActivityTranslate is false or enabled is false
  const offRes = await rpc('beta.translateBatch', { texts: ['blocked'] });
  assert.equal(offRes.ok, false);
  assert.equal(offRes.code, 'disabled');
});

test('The long-paste binding saves lossless files inside PowerTools data with the file menu disabled', async t => {
  const settings = { fileContextMenu: false, pasteCollapse: true };
  const { dataDir, localFile, sendBinding } = await startHost(t, {
    settings,
    evaluateProbe: () => ({ result: { value: { isHub: true } } })
  });
  const bytes = Buffer.from('INFO 日志\r\n'.repeat(200_000));
  const base64 = bytes.toString('base64');
  assert.equal(await sendBinding('__agyPowertoolsHost', pasteMethod, { base64: 'dGVzdA==' }), undefined);
  assert.equal(await sendBinding(pasteBinding, 'file.path', { uri: pathToFileURL(localFile).href }), undefined);
  for (const invalid of ['', 'invalid!', 'YQ', 'YQ=\n', 'YR==', 'YWJ=']) {
    assert.match((await sendBinding(pasteBinding, pasteMethod, { base64: invalid })).error, /无效/);
  }
  const dir = join(dataDir, 'pasted-text');
  const file = await sendBinding(pasteBinding, pasteMethod, { base64, path: localFile });
  assert.equal(file.path, join(dir, file.name));
  assert.equal(file.uri, pathToFileURL(file.path).href);
  assert.equal(file.mode, 'mention');
  assert.deepEqual(readdirSync(dir), [file.name]);
  assert.deepEqual(readFileSync(file.path), bytes);
  assert.equal(readFileSync(localFile, 'utf8'), 'sample');

  settings.pasteCollapse = false;
  assert.match((await sendBinding(pasteBinding, pasteMethod, { base64: 'dGVzdA==' })).error, /长文本粘贴已关闭/);
});

test('Saving pasted text prunes stale files and removes the oldest fresh files first when over budget', async t => {
  const { dataDir, sendBinding } = await startHost(t, {
    settings: { pasteCollapse: true },
    evaluateProbe: () => ({ result: { value: { isHub: true } } })
  });
  const dir = join(dataDir, 'pasted-text');
  mkdirSync(dir);
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const fixtures = [
    ['pasted-stale.txt', 15, 1],
    ['pasted-older.txt', 2, 129 * 1024 * 1024],
    ['pasted-recent.txt', 1, 128 * 1024 * 1024],
    ['unrelated.txt', 15, 1]
  ];
  for (const [name, daysAgo, size] of fixtures) {
    const path = join(dir, name);
    writeFileSync(path, 'x');
    truncateSync(path, size);
    const timestamp = new Date(now - daysAgo * day);
    utimesSync(path, timestamp, timestamp);
  }
  const linkedDir = join(dir, 'pasted-link.txt');
  symlinkSync(dataDir, linkedDir, 'junction');

  const file = await sendBinding(pasteBinding, pasteMethod, { base64: 'dGVzdA==' });
  assert.deepEqual(readdirSync(dir).sort(), [file.name, 'pasted-link.txt', 'pasted-recent.txt', 'unrelated.txt'].sort());
  assert.equal(readFileSync(file.path, 'utf8'), 'test');
  assert.equal(readFileSync(join(linkedDir, 'Downloads sample.png'), 'utf8'), 'sample');
});

test('Saving pasted text rejects a linked destination directory', async t => {
  const { dataDir, sendBinding } = await startHost(t, {
    settings: { pasteCollapse: true },
    evaluateProbe: () => ({ result: { value: { isHub: true } } })
  });
  const target = join(dataDir, 'other-directory');
  mkdirSync(target);
  symlinkSync(target, join(dataDir, 'pasted-text'), 'junction');

  assert.match((await sendBinding(pasteBinding, pasteMethod, { base64: 'dGVzdA==' })).error, /目录无效/);
  assert.deepEqual(readdirSync(target), []);
});
