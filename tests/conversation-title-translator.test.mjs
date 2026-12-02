import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  callConversationService,
  createConversationTitleAutoRenamer,
  isConversationTitlePlaceholder,
  resolveConversationServiceConfig,
  sanitizeTranslatedTitle,
  shouldSkipConversationTitle
} from '../lib/conversation-title-translator.mjs';
import { createThinkingTranslator } from '../lib/translator.mjs';

test('free translation falls back after 4500ms, then dispatches two segments and emits them in order', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const requests = [];
  const pending = new Map();
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const translator = createThinkingTranslator({
    dataDir: null,
    fetcher: async (url, init) => {
      if (url.includes('translateHtml')) {
        requests.push(['html', init.timeoutMs]);
        return new Promise((_, reject) => {
          init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true });
        });
      }
      assert.match(url, /translate_a\/single/);
      const segment = new URLSearchParams(init.body).get('q');
      requests.push([segment, init.timeoutMs]);
      return new Promise(resolve => pending.set(segment, text => resolve({
        ok: true, json: async () => [[[text]]]
      })));
    }
  });
  const source = ['Inspect the first module.', 'Review the second module.', 'Verify the third module.'];
  const deltas = [];
  const run = translator.translate({
    text: source.join('\n\n'), targetLang: 'zh-CN', useCache: false,
    onDelta: (delta, text) => deltas.push([delta, text])
  });
  assert.deepEqual(requests, [['html', 4500]]);
  t.mock.timers.tick(4500);
  await tick();
  assert.deepEqual(requests, [['html', 4500], [source[0], 4500]]);
  pending.get(source[0])('第一段');
  await tick();
  assert.deepEqual(requests.slice(2), [[source[1], 4500], [source[2], 4500]]);
  assert.deepEqual(deltas, [['第一段\n\n', '第一段\n\n']]);
  pending.get(source[2])('第三段');
  await tick();
  assert.equal(deltas.length, 1);
  pending.get(source[1])('第二段');
  const result = await run;
  assert.equal(result.transport, 'google-gtx');
  assert.equal(result.text, '第一段\n\n第二段\n\n第三段');
  assert.deepEqual(deltas.map(([delta]) => delta), ['第一段\n\n', '第二段\n\n', '第三段']);
});

test('AI single and batch translation disable thinking only for Gemini 2.5 Flash', async () => {
  const payloads = [];
  const translator = createThinkingTranslator({
    dataDir: null,
    fetcher: async (_url, init) => {
      payloads.push(JSON.parse(init.body));
      return Response.json({ candidates: [{ content: { parts: [{ text: '译文' }] } }] });
    }
  });
  const aiConfig = { provider: 'gemini', model: 'models/Gemini-2.5-Flash-preview', apiKey: 'test-key' };
  const options = { aiConfig, engine: 'ai', targetLang: 'zh-CN' };
  await translator.translate({ ...options, text: 'Translate this text.', useCache: false });
  await translator.translateBatch({ ...options, texts: ['Translate a second text.'] });
  await translator.translate({
    ...options, aiConfig: { ...aiConfig, model: 'gemini-2.5-pro' }, text: 'Translate this text.', useCache: false, stream: false
  });
  assert.deepEqual(payloads.map(body => body.generationConfig.thinkingConfig), [
    { thinkingBudget: 0 }, { thinkingBudget: 0 }, undefined
  ]);
});

test('resolveConversationServiceConfig strictly accepts loopback endpoints with non-empty CSRF token and rejects SSRF/spoofing', () => {
  assert.deepEqual(
    resolveConversationServiceConfig({ ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234', ANTIGRAVITY_CSRF_TOKEN: 'tok-1' }),
    { baseUrl: 'http://127.0.0.1:51234', csrfToken: 'tok-1' }
  );
  assert.deepEqual(
    resolveConversationServiceConfig({ ANTIGRAVITY_LS_ADDRESS: 'http://127.0.0.1:51234/', ANTIGRAVITY_CSRF_TOKEN: 'tok-1' }),
    { baseUrl: 'http://127.0.0.1:51234', csrfToken: 'tok-1' }
  );
  assert.deepEqual(
    resolveConversationServiceConfig({ ANTIGRAVITY_LS_ADDRESS: 'LOCALHOST:40000', ANTIGRAVITY_CSRF_TOKEN: 'tok-2' }),
    { baseUrl: 'http://localhost:40000', csrfToken: 'tok-2' }
  );
  assert.deepEqual(
    resolveConversationServiceConfig({ ANTIGRAVITY_LS_ADDRESS: '[::1]:40001', ANTIGRAVITY_CSRF_TOKEN: 'tok-3' }),
    { baseUrl: 'http://[::1]:40001', csrfToken: 'tok-3' }
  );
  assert.deepEqual(
    resolveConversationServiceConfig({ ANTIGRAVITY_LS_ADDRESS: 'http://[::1]:40001', ANTIGRAVITY_CSRF_TOKEN: 'tok-3' }),
    { baseUrl: 'http://[::1]:40001', csrfToken: 'tok-3' }
  );
  assert.deepEqual(
    resolveConversationServiceConfig({ ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:80', ANTIGRAVITY_CSRF_TOKEN: 'tok-80' }),
    { baseUrl: 'http://127.0.0.1:80', csrfToken: 'tok-80' }
  );

  const invalidCases = [
    { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234' },
    { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234', ANTIGRAVITY_CSRF_TOKEN: '   ' },
    { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234', ANTIGRAVITY_CSRF_TOKEN: 'tok\r\nX-Injected: 1' },
    { ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: 'https://127.0.0.1:51234', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: 'ws://127.0.0.1:51234', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: 'evil.example.com:8080', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: '10.0.0.5:8080', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: '0.0.0.0:8080', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: '127.0.0.2:51234', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: '2130706433:51234', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234/extra', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234?a=1', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234#frag', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: 'user:pass@127.0.0.1:51234', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234\\@evil.example.com', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:0', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:080', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
    { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:65536', ANTIGRAVITY_CSRF_TOKEN: 'tok' }
  ];
  for (const env of invalidCases) {
    assert.equal(resolveConversationServiceConfig(env), null, `Expected rejection for ${JSON.stringify(env)}`);
  }
});

test('callConversationService enforces loopback validation, redirect: error, and blocks CSRF token leakage on HTTP redirects', async () => {
  let fetchCalled = 0;
  const spyFetcher = async () => {
    fetchCalled += 1;
    return { ok: true, status: 200, async json() { return {}; } };
  };

  await assert.rejects(
    () => callConversationService({ baseUrl: 'http://evil.example.com:8080', csrfToken: 'secret', method: 'ListConversations', fetcher: spyFetcher }),
    /loopback/i
  );
  await assert.rejects(
    () => callConversationService({ baseUrl: 'http://127.0.0.1:51234', csrfToken: '', method: 'ListConversations', fetcher: spyFetcher }),
    /loopback|CSRF/i
  );
  await assert.rejects(
    () => callConversationService({ baseUrl: 'http://127.0.0.1:51234', csrfToken: 'secret', method: '../bad', fetcher: spyFetcher }),
    /method/i
  );
  assert.equal(fetchCalled, 0, 'Invalid endpoint, token, or method must fail before calling fetch');

  // Verify redirect: 'error' option and defense-in-depth rejection of redirected response
  let seenInit = null;
  await assert.rejects(
    () => callConversationService({
      baseUrl: 'http://127.0.0.1:51234',
      csrfToken: 'secret-tok',
      method: 'ListConversations',
      body: { pageSize: 5 },
      fetcher: async (_url, init) => {
        seenInit = init;
        return { ok: true, status: 200, redirected: true, async json() { return {}; } };
      }
    }),
    /redirect/i
  );
  assert.equal(seenInit?.redirect, 'error');
  assert.equal(seenInit?.headers?.['x-antigravity-csrf-token'], 'secret-tok');
  assert.equal(seenInit?.headers?.['Connect-Protocol-Version'], '1');

  // End-to-end local HTTP redirect test with real globalThis.fetch
  let targetHitCount = 0;
  let leakedToken = '';
  const targetServer = http.createServer((req, res) => {
    targetHitCount += 1;
    leakedToken = String(req.headers['x-antigravity-csrf-token'] || '');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{}');
  });
  await new Promise(resolve => targetServer.listen(0, '127.0.0.1', resolve));
  const targetPort = targetServer.address().port;

  const redirectServer = http.createServer((_req, res) => {
    res.writeHead(302, { Location: `http://127.0.0.1:${targetPort}/steal` });
    res.end();
  });
  await new Promise(resolve => redirectServer.listen(0, '127.0.0.1', resolve));
  const redirectPort = redirectServer.address().port;

  try {
    await assert.rejects(
      () => callConversationService({
        baseUrl: `http://127.0.0.1:${redirectPort}`,
        csrfToken: 'super-secret-csrf',
        method: 'ListConversations',
        body: { pageSize: 1 }
      })
    );
    assert.equal(targetHitCount, 0, 'Redirect target must never receive a request');
    assert.equal(leakedToken, '', 'CSRF token must never leak across redirects');
  } finally {
    await new Promise(resolve => redirectServer.close(resolve));
    await new Promise(resolve => targetServer.close(resolve));
  }
});

test('placeholder detection, title skipping, and sanitization protect non-translatable and target-language titles', () => {
  for (const ph of ['', '   ', 'New Conversation', 'New chat', 'Untitled', 'Loading...', 'Thinking...', '新建会话', '新建會話', '新对话']) {
    assert.equal(isConversationTitlePlaceholder(ph), true, `Expected placeholder: ${ph}`);
  }
  assert.equal(isConversationTitlePlaceholder('Google Gemini Demolab Repository Review'), false);

  assert.equal(shouldSkipConversationTitle('New Conversation', 'zh-CN'), true);
  assert.equal(shouldSkipConversationTitle('修复 GitHub Actions CI 失败', 'zh-CN'), true);
  assert.equal(shouldSkipConversationTitle('长征精神与青年科研报国PPT', 'zh-CN'), true);
  assert.equal(shouldSkipConversationTitle('https://github.com/example/repo', 'zh-CN'), true);
  assert.equal(shouldSkipConversationTitle('/srv/app/server.mjs', 'zh-CN'), true);
  assert.equal(shouldSkipConversationTitle('C:\\Projects\\demo\\index.js', 'zh-CN'), true);
  assert.equal(shouldSkipConversationTitle('API', 'zh-CN'), true);
  assert.equal(shouldSkipConversationTitle('25m', 'zh-CN'), true);
  assert.equal(shouldSkipConversationTitle('x', 'zh-CN'), true);
  assert.equal(shouldSkipConversationTitle('a '.repeat(200), 'zh-CN'), true);

  assert.equal(shouldSkipConversationTitle('Google Gemini Demolab Repository Review', 'zh-CN'), false);
  assert.equal(shouldSkipConversationTitle('サイドバーの会話タイトル翻訳', 'zh-CN'), false);
  assert.equal(shouldSkipConversationTitle('사이드바 대화 제목 번역', 'zh-CN'), false);

  assert.equal(shouldSkipConversationTitle('Google Gemini Demolab Repository Review', 'en'), true);
  assert.equal(shouldSkipConversationTitle('长征精神与青年科研报国PPT', 'en'), false);
  assert.equal(shouldSkipConversationTitle('サイドバーの会話タイトル翻訳', 'ja'), true);
  assert.equal(shouldSkipConversationTitle('사이드바 대화 제목 번역', 'ko'), true);
  assert.equal(shouldSkipConversationTitle('Привет мир тест', 'ru'), true);

  assert.equal(sanitizeTranslatedTitle('"Google Gemini Demolab 仓库评测"\n', 'Google Gemini Demolab Repository Review'), 'Google Gemini Demolab 仓库评测');
  assert.equal(sanitizeTranslatedTitle('「Magpie 路由原理」', 'Magpie Routing Principle'), 'Magpie 路由原理');
  assert.equal(sanitizeTranslatedTitle('"Keep Quotes"', '"Keep Quotes Original"'), '"Keep Quotes"');
  assert.equal(sanitizeTranslatedTitle('Line 1\n\tLine   2', 'Original'), 'Line 1 Line 2');
  assert.equal(sanitizeTranslatedTitle('Same Title', 'Same Title'), '');
  assert.equal(sanitizeTranslatedTitle('   ', 'Original'), '');
  assert.equal(sanitizeTranslatedTitle('x'.repeat(250), 'Original').length, 200);
});

test('createConversationTitleAutoRenamer has zero idle cost when disabled or missing loopback service', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-title-idle-'));
  try {
    let fetchCalls = 0;
    let translateCalls = 0;
    let settings = {
      enabled: true,
      language: 'zh-CN',
      betaSidebarTitleTranslate: false,
      betaThinkingEngine: 'free'
    };

    const renamer = createConversationTitleAutoRenamer({
      getSettings: () => settings,
      translator: {
        async translate() {
          translateCalls += 1;
          return { ok: true, text: 'unused' };
        }
      },
      env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234', ANTIGRAVITY_CSRF_TOKEN: 'csrf-tok' },
      fetcher: async () => {
        fetchCalls += 1;
        return { ok: true, status: 200, async json() { return { conversations: [] }; } };
      },
      dataDir: dir,
      pollIntervalMs: 50
    });

    renamer.sync();
    assert.equal(renamer.isRunning(), false);
    assert.deepEqual(await renamer.pollOnce(), { ok: true, renamed: 0, skipped: 'disabled' });

    // Master switch disabled while betaSidebarTitleTranslate is true -> still zero idle cost
    settings = { ...settings, enabled: false, betaSidebarTitleTranslate: true };
    renamer.sync();
    assert.equal(renamer.isRunning(), false);
    assert.deepEqual(await renamer.pollOnce(), { ok: true, renamed: 0, skipped: 'disabled' });

    assert.equal(fetchCalls, 0);
    assert.equal(translateCalls, 0);
    assert.equal(existsSync(join(dir, 'title-translate-state.json')), false, 'Must not read or write state file while disabled');
    renamer.stop();

    // Enabled but missing loopback service -> no timer started
    const noServiceRenamer = createConversationTitleAutoRenamer({
      getSettings: () => ({ enabled: true, language: 'zh-CN', betaSidebarTitleTranslate: true }),
      translator: { async translate() { return { ok: true, text: 'x' }; } },
      env: { ANTIGRAVITY_LS_ADDRESS: 'evil.example.com:8080', ANTIGRAVITY_CSRF_TOKEN: 'csrf-tok' },
      fetcher: async () => {
        fetchCalls += 1;
        return { ok: true, status: 200, async json() { return { conversations: [] }; } };
      },
      dataDir: dir,
      pollIntervalMs: 50
    });
    noServiceRenamer.sync();
    assert.equal(noServiceRenamer.isRunning(), false);
    assert.deepEqual(await noServiceRenamer.pollOnce(), { ok: false, renamed: 0, skipped: 'no-service' });
    assert.equal(fetchCalls, 0);
    noServiceRenamer.stop();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('createConversationTitleAutoRenamer persists enabledSince watermark and processed LRU, protects concurrent and post-restart manual renames', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-title-persist-'));
  try {
    const baseNow = Date.parse('2026-11-29T10:30:00Z');
    let curNow = baseNow;
    let settings = {
      enabled: true,
      language: 'zh-CN',
      betaSidebarTitleTranslate: true,
      betaThinkingEngine: 'free'
    };

    const store = new Map([
      ['old-conv', {
        id: 'old-conv',
        metadata: { createTime: '2026-11-29T08:00:00Z' },
        annotations: { title: 'Historical English Conversation' }
      }],
      ['undated-conv', {
        id: 'undated-conv',
        metadata: {},
        annotations: { title: 'Undated Legacy Conversation' }
      }],
      ['new-placeholder', {
        id: 'new-placeholder',
        metadata: { createTime: '2026-11-29T10:30:05Z' },
        annotations: { title: '' }
      }],
      ['new-subagent', {
        id: 'new-subagent',
        metadata: { createTime: '2026-11-29T10:30:06Z', parentConversationId: 'new-placeholder' },
        annotations: { title: 'Child Subagent Task' }
      }],
      ['new-zh', {
        id: 'new-zh',
        metadata: { createTime: '2026-11-29T10:30:07Z' },
        annotations: { title: '修复 GitHub Actions CI 失败' }
      }],
      ['new-race', {
        id: 'new-race',
        metadata: { createTime: '2026-11-29T10:30:08Z' },
        annotations: { title: 'Race Condition Title' }
      }]
    ]);

    const serviceCalls = [];
    const translateCalls = [];
    const env = { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234', ANTIGRAVITY_CSRF_TOKEN: 'csrf-secret' };

    const mockFetcher = async (url, init) => {
      assert.equal(init.redirect, 'error');
      assert.equal(init.headers['Connect-Protocol-Version'], '1');
      assert.equal(init.headers['x-antigravity-csrf-token'], 'csrf-secret');
      const method = String(url).split('/').pop();
      const body = JSON.parse(init.body || '{}');
      serviceCalls.push({ method, body });

      if (method === 'ListConversations') {
        return { ok: true, status: 200, async json() { return { conversations: [...store.values()] }; } };
      }
      if (method === 'GetConversation') {
        return { ok: true, status: 200, async json() { return store.get(body.conversationId); } };
      }
      if (method === 'UpdateConversation') {
        const conv = store.get(body.conversationId);
        conv.annotations = { ...conv.annotations, ...body.annotations };
        return { ok: true, status: 200, async json() { return conv; } };
      }
      throw new Error(`Unexpected method ${method}`);
    };

    const mockTranslator = {
      async translate(opts) {
        translateCalls.push(opts);
        assert.equal(opts.useCache, false);
        assert.equal(opts.stream, false);
        assert.equal(opts.kind, 'title');
        if (opts.text === 'Race Condition Title') {
          store.get('new-race').annotations.title = 'User Manual Title';
        }
        const map = {
          'Google Gemini Demolab Repository Review': 'Google Gemini Demolab 仓库评测',
          'Race Condition Title': '竞态条件标题'
        };
        return { ok: true, text: map[opts.text] || `译:${opts.text}`, cached: false, skipped: false };
      }
    };

    const renamer1 = createConversationTitleAutoRenamer({
      getSettings: () => settings,
      translator: mockTranslator,
      resolveModelConfig: () => ({ ok: false }),
      env,
      fetcher: mockFetcher,
      dataDir: dir,
      pollIntervalMs: 0,
      now: () => curNow
    });

    // Poll 1: skips historical, undated, subagent, already-zh; waits on placeholder; blocks race-condition overwrite
    const poll1 = await renamer1.pollOnce();
    assert.equal(poll1.ok, true);
    assert.equal(poll1.renamed, 0);
    assert.equal(store.get('old-conv').annotations.title, 'Historical English Conversation');
    assert.equal(store.get('undated-conv').annotations.title, 'Undated Legacy Conversation');
    assert.equal(store.get('new-subagent').annotations.title, 'Child Subagent Task');
    assert.equal(store.get('new-zh').annotations.title, '修复 GitHub Actions CI 失败');
    assert.equal(store.get('new-race').annotations.title, 'User Manual Title');
    assert.equal(serviceCalls.some(c => c.method === 'UpdateConversation'), false);

    // State file exists with watermark enabledSince
    const statePath = join(dir, 'title-translate-state.json');
    assert.equal(existsSync(statePath), true);
    if (process.platform !== 'win32') {
      assert.equal(statSync(statePath).mode & 0o777, 0o600);
    }
    let persisted = JSON.parse(readFileSync(statePath, 'utf8'));
    assert.equal(persisted.enabledSince, baseNow);

    // Poll 2: Antigravity populates auto-title -> renamer translates and renames
    curNow = baseNow + 10_000;
    store.get('new-placeholder').annotations.title = 'Google Gemini Demolab Repository Review';
    const poll2 = await renamer1.pollOnce();
    assert.equal(poll2.ok, true);
    assert.equal(poll2.renamed, 1);
    assert.equal(store.get('new-placeholder').annotations.title, 'Google Gemini Demolab 仓库评测');
    persisted = JSON.parse(readFileSync(statePath, 'utf8'));
    const entry = persisted.processed.find(item => item.id === 'new-placeholder');
    assert.ok(entry);
    assert.equal(entry.title, 'Google Gemini Demolab Repository Review');
    assert.equal(entry.translatedTitle, 'Google Gemini Demolab 仓库评测');
    renamer1.stop();

    // User manually renames new-placeholder back to English, then sidecar restarts (brand-new renamer instance!)
    store.get('new-placeholder').annotations.title = 'My Custom English Title';
    curNow = baseNow + 3600_000;
    const translateCountBeforeRestart = translateCalls.length;
    const updateCountBeforeRestart = serviceCalls.filter(c => c.method === 'UpdateConversation').length;

    const renamer2 = createConversationTitleAutoRenamer({
      getSettings: () => settings,
      translator: mockTranslator,
      resolveModelConfig: () => ({ ok: false }),
      env,
      fetcher: mockFetcher,
      dataDir: dir,
      pollIntervalMs: 0,
      now: () => curNow
    });

    const pollAfterRestart = await renamer2.pollOnce();
    assert.equal(pollAfterRestart.ok, true);
    assert.equal(pollAfterRestart.renamed, 0);
    assert.equal(store.get('new-placeholder').annotations.title, 'My Custom English Title');
    assert.equal(store.get('new-race').annotations.title, 'User Manual Title');
    assert.equal(store.get('old-conv').annotations.title, 'Historical English Conversation');
    assert.equal(translateCalls.length, translateCountBeforeRestart, 'Restart must not re-translate already processed conversations');
    assert.equal(serviceCalls.filter(c => c.method === 'UpdateConversation').length, updateCountBeforeRestart);
    renamer2.stop();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('persisted processed LRU is bounded at max 2000 entries and recovers cleanly from corrupted state', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-title-lru-'));
  try {
    const statePath = join(dir, 'title-translate-state.json');
    const baseNow = Date.parse('2026-11-29T12:00:00Z');

    // Seed 2005 entries on disk; loading + renaming 1 new conversation must enforce the 2000-entry LRU bound
    const seeded = Array.from({ length: 2005 }, (_, i) => ({
      id: `conv-${i}`,
      title: `Original ${i}`,
      translatedTitle: `译文 ${i}`,
      processedAt: baseNow + i
    }));
    writeFileSync(statePath, JSON.stringify({ version: 1, enabledSince: baseNow, processed: seeded }), 'utf8');

    const store = new Map([
      ['conv-2005', {
        id: 'conv-2005',
        metadata: { createTime: '2026-11-29T12:05:00Z' },
        annotations: { title: 'Fresh Architecture Discussion' }
      }]
    ]);

    const renamer = createConversationTitleAutoRenamer({
      getSettings: () => ({ enabled: true, language: 'zh-CN', betaSidebarTitleTranslate: true, betaThinkingEngine: 'free' }),
      translator: { async translate() { return { ok: true, text: '全新架构讨论' }; } },
      env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
      fetcher: async (url, init) => {
        const method = String(url).split('/').pop();
        const body = JSON.parse(init.body || '{}');
        if (method === 'ListConversations') return { ok: true, status: 200, async json() { return { conversations: [...store.values()] }; } };
        if (method === 'GetConversation') return { ok: true, status: 200, async json() { return store.get(body.conversationId); } };
        if (method === 'UpdateConversation') {
          const conv = store.get(body.conversationId);
          conv.annotations = { ...conv.annotations, ...body.annotations };
          return { ok: true, status: 200, async json() { return conv; } };
        }
        throw new Error(`Unexpected ${method}`);
      },
      dataDir: dir,
      pollIntervalMs: 0,
      now: () => baseNow + 300_000
    });

    const res = await renamer.pollOnce();
    assert.equal(res.renamed, 1);
    assert.equal(renamer.handledCount(), 2000);

    const saved = JSON.parse(readFileSync(statePath, 'utf8'));
    assert.equal(saved.processed.length, 2000);
    assert.equal(saved.processed[0].id, 'conv-6', 'Oldest 6 entries (conv-0..conv-5) must be evicted in LRU order');
    assert.equal(saved.processed.at(-1).id, 'conv-2005');
    renamer.stop();

    // Corrupt JSON on disk recovers cleanly without throwing
    writeFileSync(statePath, '{corrupted-json', 'utf8');
    const recovered = createConversationTitleAutoRenamer({
      getSettings: () => ({ enabled: true, language: 'zh-CN', betaSidebarTitleTranslate: true, betaThinkingEngine: 'free' }),
      translator: { async translate() { return { ok: true, text: '恢复测试' }; } },
      env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
      fetcher: async () => ({ ok: true, status: 200, async json() { return { conversations: [] }; } }),
      dataDir: dir,
      pollIntervalMs: 0,
      now: () => baseNow + 400_000
    });
    const recRes = await recovered.pollOnce();
    assert.equal(recRes.ok, true);
    assert.equal(JSON.parse(readFileSync(statePath, 'utf8')).enabledSince, baseNow + 400_000);
    recovered.stop();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('AI engine validation, retry cap, toggle watermark advancement, and stop lifecycle behave safely', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-title-ai-'));
  try {
    let curNow = Date.parse('2026-11-29T14:00:00Z');
    let settings = {
      enabled: true,
      language: 'zh-CN',
      betaSidebarTitleTranslate: true,
      betaThinkingEngine: 'ai',
      betaAiTranslateModel: 'p1:gpt-4o-mini'
    };
    let modelConfigured = false;
    let fetchCalls = 0;
    let translateAttempts = 0;

    const store = new Map([
      ['conv-fail', {
        id: 'conv-fail',
        metadata: { createTime: '2026-11-29T14:00:05Z' },
        annotations: { title: 'Failing Title Translation' }
      }]
    ]);

    const renamer = createConversationTitleAutoRenamer({
      getSettings: () => settings,
      resolveModelConfig: () => modelConfigured
        ? { ok: true, protocol: 'openai', baseUrl: 'https://api.example.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-test' }
        : { ok: false },
      translator: {
        async translate(opts) {
          translateAttempts += 1;
          assert.equal(opts.engine, 'ai');
          assert.equal(opts.aiConfig?.model, 'gpt-4o-mini');
          return { ok: false, error: 'upstream error' };
        }
      },
      env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:51234', ANTIGRAVITY_CSRF_TOKEN: 'tok' },
      fetcher: async (url, init) => {
        fetchCalls += 1;
        const method = String(url).split('/').pop();
        if (method === 'ListConversations') return { ok: true, status: 200, async json() { return { conversations: [...store.values()] }; } };
        if (method === 'GetConversation') return { ok: true, status: 200, async json() { return store.get(JSON.parse(init.body).conversationId); } };
        throw new Error(`Unexpected ${method}`);
      },
      dataDir: dir,
      pollIntervalMs: 60_000,
      maxRetries: 2,
      now: () => curNow
    });

    // Unconfigured AI model returns immediately without hitting ConversationService
    assert.deepEqual(await renamer.pollOnce(), { ok: false, renamed: 0, skipped: 'ai-unconfigured' });
    assert.equal(fetchCalls, 0);

    // Once configured, fails twice and then stops retrying (marked processed)
    modelConfigured = true;
    await renamer.pollOnce();
    await renamer.pollOnce();
    await renamer.pollOnce();
    assert.equal(translateAttempts, 2, 'Must stop retrying after maxRetries failures');

    // Sync starts timer, disabling stops timer, re-enabling advances watermark
    renamer.sync();
    assert.equal(renamer.isRunning(), true);

    settings = { ...settings, betaSidebarTitleTranslate: false };
    renamer.sync();
    assert.equal(renamer.isRunning(), false);

    // Conversation created while disabled must not be translated after re-enabling
    curNow = Date.parse('2026-11-29T14:10:00Z');
    store.set('conv-while-off', {
      id: 'conv-while-off',
      metadata: { createTime: '2026-11-29T14:05:00Z' },
      annotations: { title: 'Created While Disabled' }
    });
    settings = { ...settings, betaSidebarTitleTranslate: true };
    renamer.sync();
    assert.equal(renamer.isRunning(), true);
    await renamer.pollOnce();
    assert.equal(translateAttempts, 2, 'Conversations created while disabled must stay untouched after re-enabling');

    renamer.stop();
    assert.equal(renamer.isRunning(), false);
    renamer.sync();
    assert.equal(renamer.isRunning(), false);
    assert.deepEqual(await renamer.pollOnce(), { ok: true, renamed: 0, skipped: 'stopped' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('createThinkingTranslator supports useCache: false and kind: title for free and AI engines without touching thinking cache', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-translator-title-'));
  try {
    const cacheFile = join(dir, 'thinking-translate-cache.json');
    let freeCalls = 0;
    const freeFetcher = async (_url, init) => {
      freeCalls += 1;
      const body = JSON.parse(init.body);
      const rawHtml = body[0][0][0];
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        async json() { return [[`ZH#${freeCalls}:${rawHtml}`], ['en']]; },
        async text() { return JSON.stringify([[`ZH#${freeCalls}:${rawHtml}`], ['en']]); }
      };
    };

    const translator = createThinkingTranslator({ dataDir: dir, fetcher: freeFetcher });

    // 1. Free engine with useCache: false never writes disk cache or memory cache, and repeats network call
    const free1 = await translator.translate({
      text: 'Fix SSH account reconnect fallback',
      targetLang: 'zh-CN',
      engine: 'free',
      stream: false,
      useCache: false,
      kind: 'title'
    });
    assert.equal(free1.ok, true);
    assert.equal(free1.cached, false);
    assert.equal(free1.text, 'ZH#1:Fix SSH account reconnect fallback');
    assert.equal(translator.cacheSize(), 0);
    assert.equal(existsSync(cacheFile), false);

    const free2 = await translator.translate({
      text: 'Fix SSH account reconnect fallback',
      targetLang: 'zh-CN',
      engine: 'free',
      stream: false,
      useCache: false,
      kind: 'title'
    });
    assert.equal(free2.cached, false);
    assert.equal(free2.text, 'ZH#2:Fix SSH account reconnect fallback');
    assert.equal(freeCalls, 2);
    assert.equal(translator.cacheSize(), 0);
    assert.equal(existsSync(cacheFile), false);

    // 2. Even when an entry is already cached via default thinking translation, useCache: false bypasses cache read
    const cachedThinking = await translator.translate({
      text: 'Fix SSH account reconnect fallback',
      targetLang: 'zh-CN',
      engine: 'free',
      stream: false
    });
    assert.equal(cachedThinking.cached, false);
    assert.equal(cachedThinking.text, 'ZH#3:Fix SSH account reconnect fallback');
    assert.equal(translator.cacheSize(), 1);
    assert.equal(existsSync(cacheFile), true);

    const bypassed = await translator.translate({
      text: 'Fix SSH account reconnect fallback',
      targetLang: 'zh-CN',
      engine: 'free',
      stream: false,
      useCache: false,
      kind: 'title'
    });
    assert.equal(bypassed.cached, false);
    assert.equal(bypassed.text, 'ZH#4:Fix SSH account reconnect fallback');
    assert.equal(translator.cacheSize(), 1);

    // 3. AI engine with kind: 'title' uses single-line title system prompt, caps maxTokens at 256, and skips cache when useCache: false
    const aiRequests = [];
    const aiFetcher = async (_url, init) => {
      const body = JSON.parse(init.body);
      aiRequests.push(body);
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        async json() { return { choices: [{ message: { content: `标题#${aiRequests.length}` } }] }; },
        async text() { return JSON.stringify({ choices: [{ message: { content: `标题#${aiRequests.length}` } }] }); }
      };
    };

    const aiTitleDefaultMax = await translator.translate({
      text: 'Refactor sidebar title renamer',
      targetLang: 'zh-CN',
      engine: 'ai',
      stream: false,
      useCache: false,
      kind: 'title',
      contextPrev: 'Should not appear in title system prompt',
      aiConfig: {
        provider: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        apiKey: 'sk-title-test',
        fetcher: aiFetcher
      }
    });
    assert.equal(aiTitleDefaultMax.ok, true);
    assert.equal(aiTitleDefaultMax.cached, false);
    assert.equal(aiTitleDefaultMax.text, '标题#1');
    assert.equal(translator.cacheSize(), 1, 'AI title translation with useCache: false must not insert into thinking cache');
    const titleSysPrompt = aiRequests[0].messages.find(m => m.role === 'system')?.content || '';
    assert.match(titleSysPrompt, /short conversation title/i);
    assert.match(titleSysPrompt, /single line/i);
    assert.doesNotMatch(titleSysPrompt, /reasoning trace/i);
    assert.doesNotMatch(titleSysPrompt, /Should not appear in title system prompt/);
    assert.equal(aiRequests[0].max_tokens, 256);

    // Larger aiConfig.maxTokens is clamped to 256 for kind: 'title'
    await translator.translate({
      text: 'Refactor sidebar title renamer',
      targetLang: 'zh-CN',
      engine: 'ai',
      stream: false,
      useCache: false,
      kind: 'title',
      aiConfig: {
        provider: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        apiKey: 'sk-title-test',
        maxTokens: 2048,
        fetcher: aiFetcher
      }
    });
    assert.equal(aiRequests[1].max_tokens, 256);

    // Smaller aiConfig.maxTokens is preserved for kind: 'title'
    await translator.translate({
      text: 'Refactor sidebar title renamer',
      targetLang: 'zh-CN',
      engine: 'ai',
      stream: false,
      useCache: false,
      kind: 'title',
      aiConfig: {
        provider: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        apiKey: 'sk-title-test',
        maxTokens: 128,
        fetcher: aiFetcher
      }
    });
    assert.equal(aiRequests[2].max_tokens, 128);

    // Default kind: 'thinking' preserves reasoning-trace prompt, contextPrev, maxTokens 2048, and writes cache
    const aiThinking = await translator.translate({
      text: 'Inspecting cache invariants across translation modes.',
      targetLang: 'zh-CN',
      engine: 'ai',
      stream: false,
      contextPrev: 'Previous paragraph terminology',
      aiConfig: {
        provider: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        apiKey: 'sk-title-test',
        fetcher: aiFetcher
      }
    });
    assert.equal(aiThinking.ok, true);
    assert.equal(aiThinking.cached, false);
    const thinkingSysPrompt = aiRequests[3].messages.find(m => m.role === 'system')?.content || '';
    assert.match(thinkingSysPrompt, /AI reasoning trace/i);
    assert.match(thinkingSysPrompt, /Previous paragraph terminology/);
    assert.equal(aiRequests[3].max_tokens, 2048);
    assert.equal(translator.cacheSize(), 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('sidecars/inspector/main.mjs wires betaSidebarTitleTranslateSince, syncTitleRenamer, and paths.home for updateStatus', () => {
  const mainSrc = readFileSync(new URL('../sidecars/inspector/main.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(mainSrc, /updateStatus\(\s*undefined\b/);
  assert.match(mainSrc, /update:\s*updateStatus\(paths\.home,\s*version\)/);
  assert.match(mainSrc, /onUpdateStatus:\s*\(\)\s*=>\s*updateStatus\(paths\.home,\s*version\)/);
  assert.match(mainSrc, /betaSidebarTitleTranslateSince\s*=\s*Date\.now\(\)/);
  assert.match(mainSrc, /stop\.syncTitleRenamer\?\.\(\)/);
});

test('createConversationTitleAutoRenamer honors betaTranslateTargetLang independently from UI language and resets retries on change', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-title-target-lang-'));
  try {
    const startMs = Date.parse('2026-06-01T00:00:00Z');
    const createdIso = new Date(startMs + 2000).toISOString();
    const convs = new Map([
      ['conv-zh-to-en', { id: 'conv-zh-to-en', metadata: { createTime: createdIso }, annotations: { title: '修复缓存失效问题' } }],
      ['conv-en-to-ja', { id: 'conv-en-to-ja', metadata: { createTime: createdIso }, annotations: { title: 'Refactor cache invalidation' } }]
    ]);
    const updates = [];
    const seenTargets = [];
    let failFirst = true;

    const fetcher = async (url, init) => {
      const method = url.split('/').pop();
      const body = JSON.parse(init.body || '{}');
      if (method === 'ListConversations') {
        return { ok: true, status: 200, async json() { return { conversations: [...convs.values()] }; } };
      }
      if (method === 'GetConversation') {
        return { ok: true, status: 200, async json() { return convs.get(body.conversationId); } };
      }
      if (method === 'UpdateConversation') {
        updates.push(body);
        const item = convs.get(body.conversationId);
        item.annotations = { ...item.annotations, ...body.annotations };
        return { ok: true, status: 200, async json() { return item; } };
      }
      throw new Error(`Unexpected method: ${method}`);
    };

    const settings = {
      enabled: true,
      language: 'zh-CN',
      betaTranslateTargetLang: 'en',
      betaSidebarTitleTranslate: true,
      betaSidebarTitleTranslateSince: startMs,
      betaThinkingEngine: 'free'
    };

    const renamer = createConversationTitleAutoRenamer({
      getSettings: () => settings,
      translator: {
        async translate({ text, targetLang }) {
          seenTargets.push({ text, targetLang });
          if (failFirst) {
            failFirst = false;
            return { ok: false, text: '' };
          }
          return { ok: true, text: `[${targetLang}] ${text}` };
        }
      },
      env: { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:42001', ANTIGRAVITY_CSRF_TOKEN: 'tok-target' },
      fetcher,
      dataDir: dir,
      pollIntervalMs: 0,
      maxRetries: 2,
      now: () => startMs + 5000
    });

    // UI is zh-CN, target is en -> Chinese title translates to en, English title is skipped as already target language
    await renamer.pollOnce();
    assert.equal(convs.get('conv-en-to-ja').annotations.title, 'Refactor cache invalidation');
    assert.equal(seenTargets.length, 1);
    assert.deepEqual(seenTargets[0], { text: '修复缓存失效问题', targetLang: 'en' });

    // Switching betaTranslateTargetLang clears failure counter in sync() and translates using the new target language
    settings.betaTranslateTargetLang = 'ja';
    renamer.sync();
    await renamer.pollOnce();
    assert.equal(convs.get('conv-zh-to-en').annotations.title, '[ja] 修复缓存失效问题');
    assert.deepEqual(seenTargets[1], { text: '修复缓存失效问题', targetLang: 'ja' });

    // Clearing betaTranslateTargetLang falls back to UI language (zh-CN)
    convs.set('conv-fallback', { id: 'conv-fallback', metadata: { createTime: createdIso }, annotations: { title: 'Debug proxy startup' } });
    settings.betaTranslateTargetLang = '';
    renamer.sync();
    await renamer.pollOnce();
    assert.equal(convs.get('conv-fallback').annotations.title, '[zh-CN] Debug proxy startup');
    assert.equal(updates.length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
