import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import net from 'node:net';
import vm from 'node:vm';
import { createAccountsStore } from '../lib/accounts.mjs';
import { renderAuxPaneHtml, startSidecarWebUi } from '../lib/sidecar-ui.mjs';
import { getLocalePack, SUPPORTED_LANGUAGES } from '../lib/locales/index.mjs';
import { startNativeIntegration } from '../lib/native-host.mjs';
import { scheduleRelaunchWithDebugPort } from '../lib/launcher.mjs';

const FORBIDDEN_DOTS = /[\u00b7\u2022\u2027\u30fb]/u;

function createFakeVault(initial = {}) {
  const slots = new Map(Object.entries(initial));
  const hashOf = v => `H_${String(v)}`;
  return {
    supported: true,
    slots,
    has(target) { return slots.has(target); },
    inspect(target) {
      const value = slots.get(target);
      return slots.has(target) ? { exists: true, hash: hashOf(value), email: `${String(value).slice(4)}@example.com` } : { exists: false, hash: '' };
    },
    copy(from, to) {
      if (!slots.has(from)) return { ok: false, error: 'missing source' };
      const val = slots.get(from);
      slots.set(to, val);
      return { ok: true, bytes: 128, hash: hashOf(val) };
    },
    remove(target) { slots.delete(target); return { ok: true }; },
    saveActiveTo(id) { return this.copy('gemini:antigravity', `agy-powertools:account:${id}`); },
    restoreToActive(id) { return this.copy(`agy-powertools:account:${id}`, 'gemini:antigravity'); },
    hasSaved(id) { return this.has(`agy-powertools:account:${id}`); },
    inspectSaved(id) { return this.inspect(`agy-powertools:account:${id}`); },
    inspectActive() { return this.inspect('gemini:antigravity'); },
    removeSaved(id) { return this.remove(`agy-powertools:account:${id}`); }
  };
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

test('accounts.switchAccount and completeAdd return manualRestartRequired when relaunch returns blocked without throwing (sync and async)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-relaunch-fallback-acct-'));
  const manualCmd = '"/opt/antigravity/Antigravity" --remote-debugging-port=9222';
  try {
    // 1. Synchronous relaunch mock returning { scheduled: false, manualRestartRequired: true, reason: 'relaunch-blocked' }
    const syncVault = createFakeVault({ 'gemini:antigravity': 'tok-alpha' });
    const syncStore = createAccountsStore(join(dir, 'sync'), {
      vault: syncVault,
      relaunch: () => ({ scheduled: false, confirmed: false, manualRestartRequired: true, reason: 'relaunch-blocked', manualCommand: manualCmd })
    });
    const s1 = syncStore.syncActive({ email: 'alpha@example.com', name: 'Alpha' });
    const alphaId = s1.activeId;
    const prep = syncStore.prepareAdd({ pendingAlias: 'Beta' });
    syncVault.slots.set('gemini:antigravity', 'tok-beta');
    const addedSync = syncStore.completeAdd({
      email: 'beta@example.com',
      prevEmail: 'alpha@example.com',
      prevCredHash: prep.prevCredHash,
      triggerRelaunch: true
    });
    assert.equal(addedSync.ok, true);
    assert.equal(addedSync.accountChanged, true);
    assert.equal(addedSync.relaunching, false);
    assert.equal(addedSync.manualRestartRequired, true);
    assert.equal(addedSync.relaunchReason, 'relaunch-blocked');
    assert.equal(addedSync.manualCommand, manualCmd);

    const switchedSync = syncStore.switchAccount(alphaId, { triggerRelaunch: true });
    assert.equal(switchedSync.ok, true);
    assert.equal(switchedSync.relaunching, false);
    assert.equal(switchedSync.manualRestartRequired, true);
    assert.equal(switchedSync.relaunchReason, 'relaunch-blocked');
    assert.equal(switchedSync.manualCommand, manualCmd);
    assert.equal(syncVault.slots.get('gemini:antigravity'), 'tok-alpha');

    // 2. Async relaunch mock resolving to blocked without throwing, and rejecting on failure
    const asyncVault = createFakeVault({ 'gemini:antigravity': 'tok-a' });
    let nextAsyncMode = 'blocked';
    const asyncStore = createAccountsStore(join(dir, 'async'), {
      vault: asyncVault,
      relaunch: async () => {
        if (nextAsyncMode === 'blocked') {
          return { scheduled: false, confirmed: false, manualRestartRequired: true, reason: 'relaunch-blocked', manualCommand: manualCmd };
        }
        if (nextAsyncMode === 'reject') {
          throw new Error('AV quarantined launcher');
        }
        return { scheduled: true, confirmed: true, manualRestartRequired: false };
      }
    });
    const a1 = asyncStore.syncActive({ email: 'a@example.com', name: 'A' });
    const aId = a1.activeId;
    const prepA = asyncStore.prepareAdd();
    asyncVault.slots.set('gemini:antigravity', 'tok-b');

    const addedAsync = await asyncStore.completeAdd({
      email: 'b@example.com',
      prevEmail: 'a@example.com',
      prevCredHash: prepA.prevCredHash,
      triggerRelaunch: true
    });
    assert.equal(addedAsync.ok, true);
    assert.equal(addedAsync.relaunching, false);
    assert.equal(addedAsync.manualRestartRequired, true);
    assert.equal(addedAsync.relaunchReason, 'relaunch-blocked');
    assert.equal(addedAsync.manualCommand, manualCmd);

    const switchedBlocked = await asyncStore.switchAccount(aId, { triggerRelaunch: true });
    assert.equal(switchedBlocked.ok, true);
    assert.equal(switchedBlocked.relaunching, false);
    assert.equal(switchedBlocked.manualRestartRequired, true);
    assert.equal(switchedBlocked.relaunchReason, 'relaunch-blocked');
    assert.equal(switchedBlocked.manualCommand, manualCmd);

    // Clear pendingSwitch as if user restarted into A, then switch to B with rejected async relaunch
    asyncStore.syncActive({ email: 'a@example.com', name: 'A' });
    const bId = asyncStore.list().accounts.find(a => a.email === 'b@example.com').id;
    nextAsyncMode = 'reject';
    const switchedReject = await asyncStore.switchAccount(bId, { triggerRelaunch: true });
    assert.equal(switchedReject.ok, true);
    assert.equal(switchedReject.relaunching, false);
    assert.equal(switchedReject.manualRestartRequired, true);
    assert.equal(switchedReject.relaunchReason, 'relaunch-failed');
    assert.ok(switchedReject.relaunchError.includes('AV quarantined launcher'));

    // Clear pendingSwitch and confirm positive ACK sets relaunching: true
    asyncStore.syncActive({ email: 'b@example.com', name: 'B' });
    nextAsyncMode = 'ok';
    const switchedOk = await asyncStore.switchAccount(aId, { triggerRelaunch: true });
    assert.equal(switchedOk.ok, true);
    assert.equal(switchedOk.relaunching, true);
    assert.equal(switchedOk.manualRestartRequired, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function createSidecarDomSandbox(html, { fetchImpl, clock = Date }) {
  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scriptMatches.length >= 1, 'Expected inline script in sidecar HTML');
  const scriptCode = scriptMatches[scriptMatches.length - 1][1];

  const elements = new Map();
  const makeEl = id => {
    const el = {
      id,
      hidden: false,
      disabled: false,
      checked: false,
      textContent: '',
      href: '',
      dataset: {},
      listeners: new Map(),
      addEventListener(type, fn) {
        if (!this.listeners.has(type)) this.listeners.set(type, []);
        this.listeners.get(type).push(fn);
      },
      async trigger(type) {
        const list = this.listeners.get(type) || [];
        for (const fn of list) await fn();
      }
    };
    elements.set(id, el);
    return el;
  };
  for (const id of [
    'dot', 'state-text', 'title', 'desc', 'compat-box', 'primary-actions', 'relaunch-btn',
    'copy-cmd-btn', 'copy-diag-btn', 'cmd-box', 'mac-auto-relaunch-row', 'mac-auto-relaunch-title',
    'mac-auto-relaunch-desc', 'mac-auto-relaunch-toggle', 'feedback', 'update-box',
    'check-update-btn', 'install-update-btn', 'download-link', 'update-feedback', 'update-notes'
  ]) {
    makeEl(id);
  }
  elements.get('cmd-box').hidden = true;
  elements.get('copy-cmd-btn').hidden = true;
  elements.get('feedback').hidden = true;
  elements.get('install-update-btn').hidden = true;
  elements.get('download-link').hidden = true;
  elements.get('update-feedback').hidden = true;
  elements.get('update-notes').hidden = true;

  const timeouts = [];
  const intervals = [];
  const ctx = vm.createContext({
    Date: clock,
    URLSearchParams,
    location: { search: '?token=test-tok', reload() {} },
    document: {
      documentElement: { lang: 'zh-CN' },
      getElementById: id => elements.get(id) || null
    },
    navigator: { clipboard: { writeText: async () => {} } },
    fetch: fetchImpl,
    setTimeout: (fn, ms) => {
      const entry = { id: timeouts.length + 1, fn, ms, cleared: false };
      timeouts.push(entry);
      return entry.id;
    },
    clearTimeout: id => {
      const entry = timeouts.find(t => t.id === id);
      if (entry) entry.cleared = true;
    },
    setInterval: (fn, ms) => {
      const entry = { id: intervals.length + 1, fn, ms, cleared: false };
      intervals.push(entry);
      return entry.id;
    },
    clearInterval: id => {
      const entry = intervals.find(t => t.id === id);
      if (entry) entry.cleared = true;
    }
  });
  vm.runInContext(scriptCode, ctx);
  return { elements, timeouts, intervals };
}

test('renderAuxPaneHtml includes relaunchBlocked copy across the tested languages and preserves blocked/timeout feedback across healthy polls', async () => {
  for (const lang of SUPPORTED_LANGUAGES) {
    const html = renderAuxPaneHtml({ version: '2.18.0', language: lang });
    assert.ok(html.includes('relaunchBlocked'), `${lang} HTML missing relaunchBlocked`);
    const pack = getLocalePack(lang);
    if (pack) {
      assert.ok(pack.sidecar?.relaunchBlocked?.trim(), `${lang} pack missing sidecar.relaunchBlocked`);
      assert.doesNotMatch(pack.sidecar.relaunchBlocked, FORBIDDEN_DOTS, `${lang} sidecar.relaunchBlocked has forbidden dot`);
      assert.ok(html.includes(JSON.stringify(pack.sidecar.relaunchBlocked)), `${lang} HTML should embed localized relaunchBlocked`);
    }
  }

  // Case 1: Proxy mismatch + relaunch-blocked -> shows relaunchBlocked + manual command immediately,
  // persists across subsequent healthy+proxy-mismatch 3s polls, and clears once proxy resolves!
  let statusPayload = {
    healthy: true,
    enabled: true,
    language: 'zh-CN',
    manualCommand: 'Antigravity.exe --remote-debugging-port=9222',
    proxy: { configured: true, mismatch: true }
  };
  let relaunchResponse = {
    ok: true,
    scheduled: false,
    manualRestartRequired: true,
    reason: 'relaunch-blocked'
  };
  const sb1 = createSidecarDomSandbox(renderAuxPaneHtml({ version: '2.18.0', language: 'zh-CN' }), {
    fetchImpl: async url => {
      if (String(url).startsWith('/api/status')) return { ok: true, json: async () => statusPayload };
      if (String(url).startsWith('/api/relaunch')) return { ok: true, json: async () => relaunchResponse };
      return { ok: true, json: async () => ({}) };
    }
  });
  await new Promise(r => setImmediate(r));

  const btn1 = sb1.elements.get('relaunch-btn');
  const feedback1 = sb1.elements.get('feedback');
  const cmdBox1 = sb1.elements.get('cmd-box');
  const copyBtn1 = sb1.elements.get('copy-cmd-btn');
  const pollInterval1 = sb1.intervals.find(i => i.ms === 3000);
  assert.ok(pollInterval1);

  await btn1.trigger('click');
  assert.equal(btn1.disabled, false, 'Button must re-enable immediately when relaunch is blocked');
  assert.equal(feedback1.hidden, false);
  assert.ok(feedback1.textContent.includes('安全软件拦截'));
  assert.equal(cmdBox1.hidden, false);
  assert.equal(cmdBox1.textContent, 'Antigravity.exe --remote-debugging-port=9222');
  assert.equal(copyBtn1.hidden, false);

  // Subsequent 3s poll with healthy: true & proxy still pending MUST NOT wipe feedback or cmdBox
  await pollInterval1.fn();
  assert.equal(feedback1.hidden, false, '3s poll must not hide blocked feedback');
  assert.equal(cmdBox1.hidden, false, '3s poll must not hide manual command box');
  assert.equal(copyBtn1.hidden, false, '3s poll must not hide copy command button');

  // Once proxy mismatch is resolved, 3s poll clears the proxy relaunch notice cleanly
  statusPayload = { ...statusPayload, proxy: { configured: true, mismatch: false } };
  await pollInterval1.fn();
  assert.equal(feedback1.hidden, true, 'Resolved proxy mismatch should clear feedback');
  assert.equal(cmdBox1.hidden, true, 'Resolved proxy mismatch should hide cmdBox');
  assert.equal(copyBtn1.hidden, true, 'Resolved proxy mismatch should hide copyBtn');

  // Case 2: Non-proxy timeout preserves feedback + cmdBox even when a later poll returns healthy: true
  let statusPayload2 = {
    healthy: false,
    enabled: true,
    language: 'en',
    manualCommand: '/Applications/Antigravity.app/Contents/MacOS/Antigravity --remote-debugging-port=9222'
  };
  const sb2 = createSidecarDomSandbox(renderAuxPaneHtml({ version: '2.18.0', language: 'en' }), {
    fetchImpl: async url => {
      if (String(url).startsWith('/api/status')) return { ok: true, json: async () => statusPayload2 };
      if (String(url).startsWith('/api/relaunch')) return { ok: true, json: async () => ({ ok: true, scheduled: true }) };
      return { ok: true, json: async () => ({}) };
    }
  });
  await new Promise(r => setImmediate(r));
  await sb2.elements.get('relaunch-btn').trigger('click');
  const relaunchTimeoutEntry = sb2.timeouts.find(t => t.ms === 15000 && !t.cleared);
  assert.ok(relaunchTimeoutEntry, 'Expected 15s relaunch timeout');
  relaunchTimeoutEntry.fn();

  assert.equal(sb2.elements.get('feedback').hidden, false);
  assert.ok(sb2.elements.get('feedback').textContent.includes('Relaunch timed out'));
  assert.equal(sb2.elements.get('cmd-box').hidden, false);
  assert.equal(sb2.elements.get('copy-cmd-btn').hidden, false);

  statusPayload2 = { ...statusPayload2, healthy: true };
  await sb2.intervals.find(i => i.ms === 3000).fn();
  assert.equal(sb2.elements.get('feedback').hidden, false, 'Healthy poll must preserve timeout notice');
  assert.equal(sb2.elements.get('cmd-box').hidden, false, 'Healthy poll must preserve manual command box');
  assert.equal(sb2.elements.get('copy-cmd-btn').hidden, false, 'Healthy poll must preserve copy button');

  // Case 3: startSidecarWebUi /api/relaunch forwards async manualRestartRequired response verbatim
  const port = await getFreePort();
  const close = await startSidecarWebUi({
    port,
    token: 'tok-fallback',
    version: '2.18.0',
    getStatus: async () => ({ healthy: false, enabled: true, language: 'en' }),
    onRelaunch: async () => ({ scheduled: false, confirmed: false, manualRestartRequired: true, reason: 'relaunch-blocked' })
  });
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/relaunch`, {
      method: 'POST',
      headers: { 'x-sidecar-token': 'tok-fallback', 'Content-Type': 'application/json' },
      body: '{}'
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.scheduled, false);
    assert.equal(body.manualRestartRequired, true);
    assert.equal(body.reason, 'relaunch-blocked');
  } finally {
    await close();
  }
});

test('native-ui resets switchingInProgress on manualRestartRequired across switch, completeAdd, autoSwitch, proxy relaunch, and 20s safety timeout', async () => {
  const source = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');
  const timeouts = [], intervals = [];
  const notifications = [];
  const draftStorage = new Map();
  let editorMounted = false;
  let quotaUnavailable = false;
  let pendingSyncReply = null;
  let syncCalls = 0;
  let waitForReply = false;
  let giveReply;
  const editor = {
    textContent: '',
    __lexicalEditor: {
      update(cb) { cb(); },
      getEditorState: () => ({ _nodeMap: new Map([['root', { selectEnd: () => ({ insertText: text => { editor.textContent = text; } }) }]]) })
    }
  };
  const card = { querySelector: () => editor };
  let switchReply = {
    ok: true,
    relaunching: false,
    manualRestartRequired: true,
    relaunchReason: 'relaunch-blocked',
    relaunchError: 'relaunch-blocked',
    account: { id: 'acct-b', email: 'b@example.com', name: 'Beta' },
    activeId: 'acct-b',
    accounts: [
      { id: 'acct-a', email: 'a@example.com', name: 'Alpha' },
      { id: 'acct-b', email: 'b@example.com', name: 'Beta' }
    ]
  };
  let completeAddReply = {
    ok: true,
    accountChanged: true,
    relaunching: false,
    manualRestartRequired: true,
    relaunchReason: 'relaunch-blocked',
    account: { id: 'acct-c', email: 'c@example.com', name: 'Gamma' },
    activeId: 'acct-c',
    accounts: [
      { id: 'acct-a', email: 'a@example.com', name: 'Alpha' },
      { id: 'acct-b', email: 'b@example.com', name: 'Beta' },
      { id: 'acct-c', email: 'c@example.com', name: 'Gamma' }
    ]
  };
  let proxyRelaunchReply = {
    ok: false,
    relaunching: false,
    manualRestartRequired: true,
    reason: 'relaunch-blocked',
    manualCommand: 'Antigravity.exe --remote-debugging-port=9222'
  };
  let capEmail = 'a@example.com';

  const makeEl = tag => ({
    tagName: String(tag || 'div').toUpperCase(),
    dataset: {},
    style: {},
    className: '',
    textContent: '',
    children: [],
    listeners: new Map(),
    isConnected: true,
    append(...items) { this.children.push(...items); },
    appendChild(item) { this.children.push(item); return item; },
    remove() { this.isConnected = false; },
    contains() { return false; },
    setAttribute() {},
    getAttribute() { return null; },
    removeAttribute() {},
    addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn); },
    removeEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => []
  });
  const body = makeEl('body');
  const customizations = { isConnected: true, nextSibling: null, parentElement: { insertBefore(node) { node.isConnected = true; } } };
  let capturedEnv = null;

  const ctx = vm.createContext({
    document: {
      readyState: 'complete',
      head: makeEl('head'),
      body,
      documentElement: { toggleAttribute() {}, removeAttribute() {}, setAttribute() {}, style: { setProperty() {}, removeProperty() {} } },
      createElement: tag => makeEl(tag),
      addEventListener() {},
      removeEventListener() {},
      querySelector: selector => selector === 'a[href="/customizations"]' ? customizations
        : (editorMounted && selector.startsWith('.surface-composer-card ') ? editor : null),
      querySelectorAll: selector => editorMounted && selector === '.surface-composer-card' ? [card] : []
    },
    window: { addEventListener() {}, removeEventListener() {} },
    location: { pathname: '/c/conv-fallback' },
    localStorage: {
      getItem: key => draftStorage.get(key) || null,
      setItem: (key, value) => draftStorage.set(key, value),
      removeItem: key => draftStorage.delete(key)
    },
    AbortController,
    React: { createElement: (type, props, ...children) => ({ type, props, children }), Fragment: 'fragment', useSyncExternalStore: (_, g) => g(), useEffect: fn => fn() },
    ReactDOM: { createRoot: () => ({ render(el) { if (typeof el?.type === 'function') el.type(el.props || {}); }, unmount() {} }) },
    HC: () => null,
    um: () => payload => { notifications.push(payload); },
    __agyPanels: env => { capturedEnv = env; return { Sidebar: () => null, dispose() {} }; },
    __agyInitialSettings: { enabled: true, multiAccount: true, autoSwitchAccount: false, proxyEnabled: true, proxyUrl: 'http://127.0.0.1:7897', language: 'zh-CN' },
    __agyNativeAdapter: {
      wrap: el => el,
      installPage: () => true,
      executionState: () => ({ conversationId: 'conv-fallback', status: 1 }),
      runningConversationIds: () => [],
      capabilities: () => ({ email: capEmail, name: 'User', model: 'Claude Opus 5.5' }),
      startAccountLogin: async () => { capEmail = 'c@example.com'; },
      service: () => ({
        retrieveUserQuotaSummary: async () => {
          if (quotaUnavailable) throw new Error('quota offline');
          return { response: { groups: [{ displayName: 'Gemini Models', buckets: [{ bucketId: 'g-5h', remainingFraction: 0.8, resetTimeMs: Date.now() + 3600_000 }] }] } };
        }
      }),
      setEnabled() {}, setStageUpdates() {}, setEfficientIO() {}, setContextLimit() {}, setSidebarProjectLimit() {},
      dispose() {}
    },
    __agyPowertoolsHost: raw => {
      const msg = JSON.parse(raw);
      queueMicrotask(() => {
        if (msg.method === 'settings.get') {
          ctx.__agyPowertoolsReceive(msg.id, { enabled: true, multiAccount: true, autoSwitchAccount: false, proxyEnabled: true, proxyUrl: 'http://127.0.0.1:7897', language: 'zh-CN' });
        } else if (msg.method === 'proxy.status') {
          ctx.__agyPowertoolsReceive(msg.id, {
            configured: true,
            configuredUrl: 'http://127.0.0.1:7897',
            configuredDisplayUrl: 'http://127.0.0.1:7897',
            configuredForceHttp1: false,
            active: false,
            mismatch: true,
            reason: 'not-applied',
            canRelaunch: true
          });
        } else if (msg.method === 'proxy.relaunch') {
          ctx.__agyPowertoolsReceive(msg.id, proxyRelaunchReply);
        } else if (msg.method === 'accounts.syncActive' && pendingSyncReply) {
          syncCalls += 1;
          assert.equal(msg.snapshot.email, capEmail);
          ctx.__agyPowertoolsReceive(msg.id, pendingSyncReply);
        } else if (msg.method === 'accounts.list' || msg.method === 'accounts.syncActive' || msg.method === 'accounts.refreshLocalQuotas') {
          ctx.__agyPowertoolsReceive(msg.id, {
            ok: true,
            activeId: 'acct-a',
            accounts: [
              { id: 'acct-a', email: 'a@example.com', name: 'Alpha' },
              { id: 'acct-b', email: 'b@example.com', name: 'Beta' }
            ]
          });
        } else if (msg.method === 'accounts.prepareAdd') {
          ctx.__agyPowertoolsReceive(msg.id, { ok: true, prevCredHash: 'H_a' });
        } else if (msg.method === 'accounts.switch') {
          if (waitForReply) giveReply = () => ctx.__agyPowertoolsReceive(msg.id, switchReply);
          else ctx.__agyPowertoolsReceive(msg.id, switchReply);
        } else if (msg.method === 'accounts.completeAdd') {
          ctx.__agyPowertoolsReceive(msg.id, completeAddReply);
        } else {
          ctx.__agyPowertoolsReceive(msg.id, {});
        }
      });
    },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; },
    clearInterval: () => {},
    setTimeout: (fn, ms) => {
      const item = { id: timeouts.length + 1, fn, ms, cleared: false };
      timeouts.push(item);
      return item.id;
    },
    clearTimeout: id => {
      const item = timeouts.find(t => t.id === id);
      if (item) item.cleared = true;
    }
  });
  vm.runInContext(source, ctx);
  await new Promise(r => setTimeout(r, 20));
  assert.ok(capturedEnv);

  // 1. switchAccount returning manualRestartRequired resets switchingInProgress cleanly
  const swRes = await capturedEnv.switchAccount('acct-b');
  assert.equal(swRes.manualRestartRequired, true);
  const afterSwitch = await capturedEnv.refreshAccountQuotas();
  assert.equal(afterSwitch.ok, true, 'switchingInProgress must reset when switchAccount returns manualRestartRequired');

  // 2. startAddAccount (completeAdd) returning manualRestartRequired resets switchingInProgress cleanly
  const addRes = await capturedEnv.startAddAccount('Gamma');
  assert.equal(addRes.manualRestartRequired, true);
  const afterAdd = await capturedEnv.refreshAccountQuotas();
  assert.equal(afterAdd.ok, true, 'switchingInProgress must reset when completeAdd returns manualRestartRequired');

  // 3. relaunchWithProxy returning manualRestartRequired resets switchingInProgress, returns structured fallback, and shows error banner
  const proxyRes = await capturedEnv.relaunchWithProxy();
  assert.equal(proxyRes.ok, false);
  assert.equal(proxyRes.relaunching, false);
  assert.equal(proxyRes.manualRestartRequired, true);
  assert.equal(proxyRes.reason, 'relaunch-blocked');
  assert.equal(proxyRes.manualCommand, 'Antigravity.exe --remote-debugging-port=9222');
  const afterProxy = await capturedEnv.refreshAccountQuotas();
  assert.equal(afterProxy.ok, true, 'switchingInProgress must reset when relaunchWithProxy returns manualRestartRequired');
  const proxyBanner = body.children.filter(c => c.dataset?.testid === 'agy-proxy-prompt-banner' && c.isConnected).at(-1);
  assert.ok(proxyBanner, 'Proxy error banner must stay visible on manualRestartRequired');
  assert.ok(proxyBanner.children[0].textContent.includes('安全软件拦截'));
  assert.doesNotMatch(proxyBanner.children[0].textContent, FORBIDDEN_DOTS);

  // 4. 20s safety timeout: when relaunching: true never actually closes Antigravity, safety timer unwedges switchingInProgress
  switchReply = { ...switchReply, relaunching: true, manualRestartRequired: false };
  await capturedEnv.switchAccount('acct-b');
  const whileSwitching = await capturedEnv.refreshAccountQuotas();
  assert.equal(whileSwitching.ok, false, 'switchingInProgress should be active while awaiting relaunch');
  assert.equal(whileSwitching.synced, false, 'refreshAccount must be skipped while switchingInProgress is true');
  const safetyTimer = timeouts.filter(t => t.ms === 20000 && !t.cleared).at(-1);
  assert.ok(safetyTimer, 'Expected 20s safety timeout for switchingInProgress');
  safetyTimer.fn();
  const afterSafety = await capturedEnv.refreshAccountQuotas();
  assert.equal(afterSafety.ok, true, '20s safety timer must reset switchingInProgress if Antigravity stayed open');

  // The switch can take longer than the normal ten-second RPC timeout. Do not
  // release the busy state or misrepresent a structured failure as success.
  waitForReply = true;
  editorMounted = true;
  editor.textContent = 'unsent draft';
  const timerStart = timeouts.length;
  const switchPending = capturedEnv.switchAccount('acct-b');
  await Promise.resolve();
  assert.equal(typeof giveReply, 'function');
  assert.equal(timeouts.slice(timerStart).some(t => t.ms === 90000 && !t.cleared), true);
  assert.equal(timeouts.slice(timerStart).some(t => t.ms === 20000), false);
  assert.equal((await capturedEnv.refreshAccountQuotas()).synced, false);
  await assert.rejects(() => capturedEnv.switchAccount('acct-b'), /正在切换/);
  switchReply = { ok: false, error: 'worker-not-ready' };
  giveReply();
  await assert.rejects(switchPending, /worker-not-ready/);
  assert.equal((await capturedEnv.refreshAccountQuotas()).ok, true);
  assert.equal(JSON.parse([...draftStorage.values()][0])['conv:conv-fallback'].text, 'unsent draft');

  // With quota offline we still check the desktop identity against the worker receipt.
  waitForReply = false;
  quotaUnavailable = true;
  capEmail = 'b@example.com';
  switchReply = { ok: true, relaunching: true, switchPending: true, activeId: 'acct-a', account: { id: 'acct-b', email: capEmail }, accounts: [
    { id: 'acct-a', email: 'a@example.com' }, { id: 'acct-b', email: capEmail }
  ] };
  await capturedEnv.switchAccount('acct-b');
  const restartNotice = notifications.findLast(item => item.tag === 'agy-account-switch');
  assert.match(restartNotice.message, /启动后将确认/);
  assert.equal(notifications.some(item => item.tag === 'agy-account-switch-confirmed'), false);
  timeouts.findLast(t => t.ms === 20000 && !t.cleared).fn();
  pendingSyncReply = { activeId: 'acct-b', accounts: switchReply.accounts, canRecordQuota: true, confirmedQuotaEmail: capEmail };
  intervals.find(item => item.ms === 2000).fn();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(syncCalls, 1);
  assert.equal(ctx.__agyPowertools.accounts.activeId, 'acct-b');
  assert.ok(notifications.some(item => item.tag === 'agy-account-switch-confirmed'));
  assert.equal(draftStorage.size, 1, 'the initiating renderer must keep the backup');

  // The new renderer has no conversation snapshot yet. The route is the stable draft key.
  ctx.__agyPowertools.dispose();
  editor.textContent = '';
  editorMounted = false;
  const restartTimers = timeouts.length;
  vm.runInContext(source, ctx);
  await new Promise(resolve => setImmediate(resolve));
  const draftTimers = timeouts.slice(restartTimers).filter(t => t.ms === 600 || t.ms === 2200);
  draftTimers[0].fn();
  assert.equal(draftStorage.size, 1, 'an editor that has not mounted cannot consume a draft');
  editorMounted = true;
  draftTimers[1].fn();
  assert.equal(editor.textContent, 'unsent draft');
  assert.equal(draftStorage.size, 0);
  ctx.__agyPowertools.dispose();
});

test('ProxySettings surfaces error feedback and never wedges on green relaunching text when relaunchWithProxy returns manualRestartRequired', async () => {
  const componentStates = new Map();
  let activeComponent = 'settings';
  let hookIdx = 0;
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useId: () => 'tip-1',
    useState: init => {
      if (!componentStates.has(activeComponent)) componentStates.set(activeComponent, []);
      const states = componentStates.get(activeComponent);
      const i = hookIdx++;
      if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
      return [states[i], val => { states[i] = typeof val === 'function' ? val(states[i]) : val; }];
    },
    useEffect: () => {},
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  const dashboardCode = readFileSync(new URL('../lib/dashboard.mjs', import.meta.url), 'utf8').replaceAll('export function', 'function');
  const helperCode = readFileSync(new URL('../lib/account-helpers.mjs', import.meta.url), 'utf8').replaceAll('export function', 'function');
  const panelsCode = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const context = vm.createContext({
    React,
    Intl,
    URL,
    window: { addEventListener() {}, removeEventListener() {} },
    location: { pathname: '/' },
    document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} }, querySelector: () => null },
    setInterval: () => 1,
    clearInterval: () => {},
    UP: 'row', TP: 'card', VP: 'section', Uy: 'button', XP: 'switch', k0: 'disclosure',
    dq: ({ name }) => ({ type: 'icon', props: { name }, children: [] }),
    Sy: 'tooltip',
    navigator: { clipboard: { writeText: async () => {} } },
    HC: 'popover', IC: 'popover-trigger', JC: 'popover-content',
    kT: 'select', lT: 'select-trigger', mT: 'select-menu', nT: 'select-item'
  });
  vm.runInContext(`(() => { ${dashboardCode}\n${helperCode}\nglobalThis.__agyDashboard = { modelIdentity, timestampToMs, resolveWeeklyQuotaWindow, dateRange, summarizeRequests, subscriptionIdentity, distributionModels }; globalThis.__agyAccounts = { quotaGroupMeta, accountBucketStatus, summarizeAccountQuota, formatRelativeTime, formatResetCountdown, formatCompactCountdown, accountInitials, selectAutoSwitchCandidate }; })();`, context);
  vm.runInContext(panelsCode, context);

  const opts = {
    enabled: true,
    language: 'zh-CN',
    proxyEnabled: true,
    proxyUrl: 'http://127.0.0.1:7897',
    proxyBypass: 'localhost,127.0.0.1,::1',
    proxyForceHttp1: false
  };
  const panels = context.__agyPanels({
    version: '2.18.0',
    t: v => v,
    defaults: opts,
    options: () => opts,
    settingsError: () => '',
    state: () => ({ contextWindow: { maxTokens: 200000 } }),
    accounts: () => null,
    account: () => null,
    accountFetchedAt: () => null,
    dashboard: () => null,
    proxyStatus: () => ({
      configured: true,
      configuredDisplayUrl: 'http://127.0.0.1:7897',
      mismatch: true,
      reason: 'not-applied',
      canRelaunch: true
    }),
    relaunchWithProxy: async () => ({
      ok: false,
      relaunching: false,
      manualRestartRequired: true,
      reason: 'relaunch-blocked'
    }),
    capabilities: () => ({}),
    estimates: () => [],
    subscribe: () => () => {},
    revision: () => 0,
    request: () => Promise.resolve({ status: 'idle' }),
    change: async patch => { Object.assign(opts, patch); },
    loadDashboard: async () => null,
    loadAccounts: async () => null,
    loadProxyStatus: async () => null,
    isTurnRunning: () => false
  });

  function renderChild(node) {
    const prevComp = activeComponent;
    const prevIdx = hookIdx;
    activeComponent = `${prevComp}>${node.type.name || 'fn'}:${node.props?.key ?? ''}`;
    hookIdx = 0;
    try { return node.type({ ...node.props, children: node.children }); }
    finally { activeComponent = prevComp; hookIdx = prevIdx; }
  }
  function collectText(node) {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    if (typeof node === 'object') {
      if (typeof node.type === 'function') return collectText(renderChild(node));
      const children = Array.isArray(node.children) ? node.children : [node.children];
      return [collectText(children), collectText(node.props?.label), collectText(node.props?.rightElement), collectText(node.props?.extraContent)].filter(Boolean).join(' ');
    }
    return '';
  }
  function find(node, id) {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const item of node) { const r = find(item, id); if (r) return r; } return null; }
    if (node.props?.['data-testid'] === id) return node;
    if (typeof node.type === 'function') return find(renderChild(node), id);
    for (const value of [...(Array.isArray(node.children) ? node.children : [node.children]), node.props?.label, node.props?.rightElement, node.props?.extraContent]) {
      const r = find(value, id);
      if (r) return r;
    }
    return null;
  }

  const renderSettings = () => { activeComponent = 'settings'; hookIdx = 0; return panels.Settings(); };
  let tree = renderSettings();
  find(tree, 'agy-settings-cat-accounts').props.onClick();
  tree = renderSettings();
  const applyBtn = find(tree, 'agy-proxy-apply-btn');
  assert.ok(applyBtn);

  applyBtn.props.onClick();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  tree = renderSettings();
  const fb = find(tree, 'agy-proxy-feedback');
  assert.ok(fb, 'Expected proxy feedback element after blocked relaunch');
  assert.equal(fb.props['data-tone'], 'error');
  assert.equal(fb.props.role, 'alert');
  const fbText = collectText(fb);
  assert.ok(fbText.includes('安全软件拦截'), `Expected blocked relaunch message, got: ${fbText}`);
  assert.equal(fbText.includes('正在重启 Antigravity'), false);
  assert.doesNotMatch(fbText, FORBIDDEN_DOTS);
  assert.equal(find(tree, 'agy-proxy-apply-btn').props.disabled, false);
});

test('native-host proxy.relaunch returns fail-closed manualRestartRequired with manualCommand and clears relaunchPendingUntil immediately when blocked', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-host-relaunch-fallback-'));
  const portFile = join(dataDir, 'port');
  const origin = 'https://127.0.0.1:5055';
  const fetchBefore = globalThis.fetch;
  let stop, receiveEvent, lastReply, verifyCalls = 0;
  try {
    writeFileSync(portFile, '12345\n');
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ enabled: true, proxyEnabled: false, language: 'zh-CN' }));
    globalThis.fetch = async () => ({
      json: async () => [{
        id: 'win-1',
        type: 'page',
        title: 'Antigravity',
        url: origin + '/c/a',
        webSocketDebuggerUrl: 'ws://127.0.0.1:12345/devtools/page/a'
      }]
    });
    stop = startNativeIntegration({
      portFile,
      dataDir,
      parseSessionData: () => ({}),
      onStatus: () => {},
      discover: async () => [],
      scheduleRelaunch: () => ({ scheduled: true, target: join(dataDir, 'Antigravity.exe'), ackFile: join(dataDir, 'relaunch-ack.json') }),
      verifyRelaunch: async scheduled => {
        verifyCalls++;
        return { ...scheduled, scheduled: false, confirmed: false, manualRestartRequired: true, reason: 'relaunch-blocked' };
      },
      connect: async () => ({
        socket: { addEventListener() {}, close() {} },
        onEvent(cb) { receiveEvent = cb; },
        async send(method, params) {
          if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
          if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
          if (method === 'Runtime.evaluate' && params?.expression?.includes('navigator.userAgent')) return { result: { value: { isHub: true } } };
          if (params?.expression?.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
            vm.runInNewContext(params.expression, {
              __agyPowertoolsReceive: (id, data) => { lastReply = JSON.parse(JSON.stringify(data)); }
            });
          }
          return { result: { value: false } };
        }
      })
    });
    await stop.ready;
    await receiveEvent({ method: 'Runtime.executionContextCreated', params: { context: { id: 10, origin, auxData: { isDefault: true, frameId: 'frame' } } } });

    // First call blocked -> fails closed with manualRestartRequired, manualCommand, and NO error lock
    lastReply = null;
    await receiveEvent({ method: 'Runtime.bindingCalled', params: { name: '__agyPowertoolsHost', executionContextId: 10, payload: JSON.stringify({ id: 1, method: 'proxy.relaunch', force: true }) } });
    assert.equal(verifyCalls, 1);
    assert.equal(lastReply.ok, false);
    assert.equal(lastReply.relaunching, false);
    assert.equal(lastReply.manualRestartRequired, true);
    assert.equal(lastReply.reason, 'relaunch-blocked');
    assert.equal(typeof lastReply.manualCommand, 'string');
    assert.ok(lastReply.manualCommand.includes('--remote-debugging-port'));

    // Immediate retry must NOT fail with the 10s "正在重启 Antigravity，请稍候" lockout
    lastReply = null;
    await receiveEvent({ method: 'Runtime.bindingCalled', params: { name: '__agyPowertoolsHost', executionContextId: 10, payload: JSON.stringify({ id: 2, method: 'proxy.relaunch', force: true }) } });
    assert.equal(verifyCalls, 2);
    assert.equal(lastReply.error, undefined);
    assert.equal(lastReply.manualRestartRequired, true);
  } finally {
    await stop?.();
    globalThis.fetch = fetchBefore;
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('Issue #100: Aux Pane resets update progress on installing -> idle, updates version badge, stops 900ms poll, and preserves manual check feedback across idle polls', async () => {
  // Case 1: installing -> idle via /api/status poll after new sidecar boots
  let statusPayload = {
    version: '2.18.0',
    healthy: true,
    enabled: true,
    language: 'zh-CN',
    update: { status: 'idle' }
  };
  let updateStatusPayload = { status: 'installing', version: '2.18.1' };
  let checkResponse = {
    status: 'available',
    version: '2.18.1',
    canInstall: true,
    releaseUrl: 'https://github.com/WhiteBr1ck/agy-powertools/releases/tag/v2.18.1',
    notes: 'Fix Aux Pane stuck progress'
  };
  const sb = createSidecarDomSandbox(renderAuxPaneHtml({ version: '2.18.0', language: 'zh-CN' }), {
    fetchImpl: async url => {
      if (String(url).startsWith('/api/status')) return { ok: true, json: async () => statusPayload };
      if (String(url).startsWith('/api/update/check')) return { ok: true, json: async () => checkResponse };
      if (String(url).startsWith('/api/update/install')) return { ok: true, json: async () => ({ status: 'preparing', version: '2.18.1' }) };
      if (String(url).startsWith('/api/update/status')) return { ok: true, json: async () => updateStatusPayload };
      return { ok: true, json: async () => ({}) };
    }
  });
  await new Promise(r => setImmediate(r));

  const stateText = sb.elements.get('state-text');
  const checkBtn = sb.elements.get('check-update-btn');
  const installBtn = sb.elements.get('install-update-btn');
  const downloadLink = sb.elements.get('download-link');
  const updateFeedback = sb.elements.get('update-feedback');
  const updateNotes = sb.elements.get('update-notes');
  const statusPoll = sb.intervals.find(i => i.ms === 3000);
  assert.ok(statusPoll);

  await checkBtn.trigger('click');
  await new Promise(r => setImmediate(r));
  assert.equal(installBtn.hidden, false);
  assert.equal(updateFeedback.hidden, false);
  assert.ok(updateFeedback.textContent.includes('2.18.1'));

  await installBtn.trigger('click');
  await new Promise(r => setImmediate(r));
  const updatePoll = sb.intervals.find(i => i.ms === 900);
  assert.ok(updatePoll, 'Expected 900ms update poll timer');
  assert.equal(updatePoll.cleared, false);
  assert.equal(checkBtn.disabled, true);
  assert.equal(installBtn.disabled, true);

  // Move to installing state
  await updatePoll.fn();
  assert.equal(updateFeedback.hidden, false);
  assert.equal(updateFeedback.textContent, '正在安装并启动新版本…');
  assert.equal(checkBtn.disabled, true);

  // New sidecar v2.18.1 comes online and reports idle via /api/status
  statusPayload = {
    version: '2.18.1',
    healthy: true,
    enabled: true,
    language: 'zh-CN',
    update: { status: 'idle' }
  };
  await statusPoll.fn();

  assert.equal(stateText.textContent, 'Agy Powertools 2.18.1', 'Version badge must reflect new sidecar version');
  assert.equal(updatePoll.cleared, true, '900ms update poll timer must stop on installing -> idle');
  assert.equal(checkBtn.disabled, false, 'Check update button must re-enable after installing -> idle');
  assert.equal(installBtn.hidden, true, 'Stale install button must hide once on latest version');
  assert.equal(downloadLink.hidden, true);
  assert.equal(updateNotes.hidden, true);
  assert.equal(updateFeedback.hidden, true, 'Progress feedback must clear and hide on installing -> idle');
  assert.equal(updateFeedback.textContent, '');

  // Manual check returning upToDate MUST NOT be wiped by subsequent idle status polls
  checkResponse = { status: 'current', version: '2.18.1' };
  await checkBtn.trigger('click');
  await new Promise(r => setImmediate(r));
  assert.equal(updateFeedback.hidden, false);
  assert.equal(updateFeedback.textContent, '已是最新版本');

  await statusPoll.fn();
  assert.equal(updateFeedback.hidden, false, 'Idle status poll must not wipe manual upToDate feedback');
  assert.equal(updateFeedback.textContent, '已是最新版本');

  // Case 2: installing -> idle arriving via 900ms /api/update/status poll first also resets and triggers /api/status refresh
  let statusPayload2 = {
    version: '2.18.0',
    healthy: true,
    enabled: true,
    language: 'en',
    update: { status: 'idle' }
  };
  let updateStatusPayload2 = { status: 'installing', version: '2.18.2' };
  const sb2 = createSidecarDomSandbox(renderAuxPaneHtml({ version: '2.18.0', language: 'en' }), {
    fetchImpl: async url => {
      if (String(url).startsWith('/api/status')) return { ok: true, json: async () => statusPayload2 };
      if (String(url).startsWith('/api/update/check')) {
        return {
          ok: true,
          json: async () => ({ status: 'available', version: '2.18.2', canInstall: true })
        };
      }
      if (String(url).startsWith('/api/update/install')) return { ok: true, json: async () => ({ status: 'installing', version: '2.18.2' }) };
      if (String(url).startsWith('/api/update/status')) return { ok: true, json: async () => updateStatusPayload2 };
      return { ok: true, json: async () => ({}) };
    }
  });
  await new Promise(r => setImmediate(r));
  await sb2.elements.get('check-update-btn').trigger('click');
  await new Promise(r => setImmediate(r));
  await sb2.elements.get('install-update-btn').trigger('click');
  await new Promise(r => setImmediate(r));
  const updatePoll2 = sb2.intervals.find(i => i.ms === 900);
  assert.ok(updatePoll2);
  assert.equal(sb2.elements.get('check-update-btn').disabled, true);

  // New sidecar answers /api/update/status with idle before 3s /api/status fires
  statusPayload2 = { ...statusPayload2, version: '2.18.2', update: { status: 'idle' } };
  updateStatusPayload2 = { status: 'idle' };
  await updatePoll2.fn();
  await new Promise(r => setImmediate(r));

  assert.equal(updatePoll2.cleared, true);
  assert.equal(sb2.elements.get('check-update-btn').disabled, false);
  assert.equal(sb2.elements.get('install-update-btn').hidden, true);
  assert.equal(sb2.elements.get('update-feedback').hidden, true);
  assert.equal(sb2.elements.get('update-feedback').textContent, '');
  assert.equal(sb2.elements.get('state-text').textContent, 'Agy Powertools 2.18.2');
});

test('PR #106: Aux Pane guards submitting phase, out-of-order status/progress polls, non-active POST replies, and retry failure timestamps', async () => {
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const idle = { status: 'idle' };
  const available = { status: 'available', version: '2.20.0', canInstall: true, notes: 'Release notes', releaseUrl: 'https://example.org/release' };

  async function makeSidecar(initial = idle, clock = Date, version = '') {
    const replies = {
      '/api/status': { healthy: true, update: initial, ...(version ? { version } : {}) },
      '/api/update/check': available,
      '/api/update/install': { status: 'preparing' },
      '/api/update/status': idle
    };
    const { elements, intervals } = createSidecarDomSandbox(renderAuxPaneHtml({ version, language: 'en' }), {
      clock,
      fetchImpl: async url => {
        const data = await replies[url.split('?')[0]];
        return { ok: !data.error || !!data.status, json: async () => data };
      }
    });
    await tick();
    const el = id => elements.get(id);
    return {
      replies,
      el,
      check: el('check-update-btn'),
      install: el('install-update-btn'),
      feedback: el('update-feedback'),
      click: async btn => { await btn.trigger('click'); await tick(); },
      fastPoll: () => intervals.find(i => i.ms === 900 && !i.cleared),
      poll: () => intervals.find(i => i.ms === 3000).fn()
    };
  }

  // 1. Out-of-order submitting POST, delayed idle /api/status, and stale installing /api/status vs fast idle /api/update/status
  const ui = await makeSidecar();
  await ui.click(ui.check);
  const post = Promise.withResolvers();
  ui.replies['/api/update/install'] = post.promise;
  await ui.click(ui.install);
  await ui.poll(); // idle while POST is still pending (submitting phase)
  assert.equal(ui.check.disabled, true);
  assert.equal(ui.install.disabled, true);
  assert.match(ui.feedback.textContent, /Preparing/);

  const delayed = Promise.withResolvers();
  ui.replies['/api/status'] = delayed.promise;
  const oldIdle = ui.poll();
  post.resolve({ status: 'preparing' });
  await tick();
  delayed.resolve({ healthy: true, update: idle });
  await oldIdle;
  assert.match(ui.feedback.textContent, /Preparing/);
  assert.equal(ui.check.disabled, true);

  const stale = Promise.withResolvers();
  ui.replies['/api/status'] = stale.promise;
  const oldProgress = ui.poll();
  const fast = ui.fastPoll();
  await fast.fn(); // dedicated /api/update/status returns idle with higher requestId
  stale.resolve({ healthy: true, update: { status: 'installing' } });
  await oldProgress;
  assert.equal(fast.cleared, true);
  assert.equal(ui.feedback.hidden, true);
  assert.equal(ui.check.disabled, false);
  for (const id of ['install-update-btn', 'download-link', 'update-notes']) assert.equal(ui.el(id).hidden, true, id);

  // 2. Non-active POST reply (failed/error) preserves retry error without starting fast poll
  const uiErr = await makeSidecar({ status: 'completed' });
  assert.match(uiErr.feedback.textContent, /completed/i);
  uiErr.replies['/api/status'].update = idle;
  await uiErr.poll();
  assert.equal(uiErr.feedback.hidden, true);

  await uiErr.click(uiErr.check);
  uiErr.replies['/api/update/install'] = { error: 'Worker could not start' };
  await uiErr.click(uiErr.install);
  await uiErr.poll();
  assert.equal(uiErr.feedback.textContent, 'Worker could not start');
  assert.equal(uiErr.feedback.hidden, false);
  assert.equal(uiErr.install.hidden, false);
  assert.equal(uiErr.install.disabled, false);
  assert.equal(uiErr.fastPoll(), undefined);

  // 3. Older persisted failure (at < lastUpdateActionAt) cannot clobber a newer retry install POST error
  let now = 1000;
  const uiRetry = await makeSidecar(idle, { now: () => now });
  await uiRetry.click(uiRetry.check);
  await uiRetry.click(uiRetry.install);
  now += 100;
  const previousFailure = { status: 'failed', at: now, error: 'Invalid package' };
  uiRetry.replies['/api/update/status'] = previousFailure;
  await uiRetry.fastPoll().fn();
  assert.match(uiRetry.feedback.textContent, /Invalid package/);

  now += 100;
  uiRetry.replies['/api/update/install'] = { error: 'Worker could not start' };
  await uiRetry.click(uiRetry.install);
  uiRetry.replies['/api/status'].update = previousFailure;
  await uiRetry.poll();
  assert.equal(uiRetry.feedback.textContent, 'Worker could not start');
  assert.equal(uiRetry.install.disabled, false);

  // 4. Non-active HTTP 200 POST reply ({ status: 'failed', error: 'bad' }) does not start fast poll
  const uiNonActive = await makeSidecar();
  await uiNonActive.click(uiNonActive.check);
  uiNonActive.replies['/api/update/install'] = { status: 'failed', error: 'checksum invalid' };
  await uiNonActive.click(uiNonActive.install);
  assert.match(uiNonActive.feedback.textContent, /checksum invalid/);
  assert.equal(uiNonActive.fastPoll(), undefined);

  // 5. Version check before clearing availableUpdate preserves Install button if version did NOT advance
  const uiVersionGuard = await makeSidecar(idle, Date, '2.19.0');
  await uiVersionGuard.click(uiVersionGuard.check);
  await uiVersionGuard.click(uiVersionGuard.install);
  uiVersionGuard.replies['/api/status'] = { healthy: true, version: '2.19.0', update: idle };
  await uiVersionGuard.poll();
  assert.equal(uiVersionGuard.install.hidden, false, 'Install button stays available if version did not advance');
});

test('Issue #124: Aux Pane adopts latest release or re-checks on VERSION_CHANGED and sidecar HTTP route returns structured 409 payload', async () => {
  const tick = () => new Promise(resolve => setImmediate(resolve));

  // 1. Direct VERSION_CHANGED payload with latest release updates Aux Pane immediately without triggering 900ms poll
  let checkCalls = 0;
  const latestRelease = {
    status: 'available',
    version: '2.21.0',
    canInstall: true,
    releaseUrl: 'https://github.com/WhiteBr1ck/agy-powertools/releases/tag/v2.21.0',
    notes: 'Fresh release notes'
  };
  const sbDirect = createSidecarDomSandbox(renderAuxPaneHtml({ version: '2.19.0', language: 'zh-CN' }), {
    fetchImpl: async url => {
      const path = String(url).split('?')[0];
      if (path === '/api/status') return { ok: true, json: async () => ({ version: '2.19.0', healthy: true, enabled: true, language: 'zh-CN', update: { status: 'idle' } }) };
      if (path === '/api/update/check') {
        checkCalls++;
        return { ok: true, json: async () => ({ status: 'available', version: '2.20.0', canInstall: true }) };
      }
      if (path === '/api/update/install') {
        return {
          ok: false,
          status: 409,
          json: async () => ({ ok: false, status: 'failed', code: 'VERSION_CHANGED', latest: latestRelease, error: '版本信息已变化，请重新检查' })
        };
      }
      return { ok: true, json: async () => ({}) };
    }
  });
  await tick();
  await sbDirect.elements.get('check-update-btn').trigger('click');
  await tick();
  assert.equal(sbDirect.elements.get('install-update-btn').textContent, '立即更新到 v2.20.0');
  await sbDirect.elements.get('install-update-btn').trigger('click');
  await tick();
  assert.equal(checkCalls, 1, 'Should adopt embedded latest release directly without extra check call');
  assert.equal(sbDirect.elements.get('install-update-btn').hidden, false);
  assert.equal(sbDirect.elements.get('install-update-btn').disabled, false);
  assert.equal(sbDirect.elements.get('install-update-btn').textContent, '立即更新到 v2.21.0');
  assert.ok(sbDirect.elements.get('update-feedback').textContent.includes('2.21.0'));
  assert.equal(sbDirect.elements.get('update-notes').textContent, 'Fresh release notes');
  assert.equal(sbDirect.intervals.find(i => i.ms === 900 && !i.cleared), undefined);

  // 2. Legacy VERSION_CHANGED error message without latest triggers checkUpdates() automatically
  let fallbackChecks = 0;
  const sbFallback = createSidecarDomSandbox(renderAuxPaneHtml({ version: '2.19.0', language: 'zh-CN' }), {
    fetchImpl: async url => {
      const path = String(url).split('?')[0];
      if (path === '/api/status') return { ok: true, json: async () => ({ version: '2.19.0', healthy: true, enabled: true, language: 'zh-CN', update: { status: 'idle' } }) };
      if (path === '/api/update/check') {
        fallbackChecks++;
        return {
          ok: true,
          json: async () => ({ status: 'available', version: fallbackChecks === 1 ? '2.20.0' : '2.22.0', canInstall: true })
        };
      }
      if (path === '/api/update/install') {
        return { ok: false, status: 500, json: async () => ({ error: '版本信息已变化，请重新检查' }) };
      }
      return { ok: true, json: async () => ({}) };
    }
  });
  await tick();
  await sbFallback.elements.get('check-update-btn').trigger('click');
  await tick();
  await sbFallback.elements.get('install-update-btn').trigger('click');
  await tick();
  await tick();
  assert.equal(fallbackChecks, 2, 'Should trigger automatic re-check when latest payload is absent');
  assert.equal(sbFallback.elements.get('install-update-btn').textContent, '立即更新到 v2.22.0');
  assert.equal(sbFallback.elements.get('install-update-btn').disabled, false);

  // 3. startSidecarWebUi POST /api/update/install maps thrown VERSION_CHANGED error to HTTP 409 JSON with latest
  const freePort = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
  const close = await startSidecarWebUi({
    port: freePort,
    token: 'tok-124',
    version: '2.19.0',
    getStatus: async () => ({ healthy: true, enabled: true, language: 'zh-CN' }),
    onInstallUpdate: async () => {
      const err = new Error('版本信息已变化，请重新检查');
      err.code = 'VERSION_CHANGED';
      err.latestRelease = latestRelease;
      throw err;
    }
  });
  try {
    const res = await fetch(`http://127.0.0.1:${freePort}/api/update/install`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-sidecar-token': 'tok-124' },
      body: JSON.stringify({ version: '2.20.0' })
    });
    assert.equal(res.status, 409);
    const body = await res.json();
    assert.equal(body.ok, false);
    assert.equal(body.code, 'VERSION_CHANGED');
    assert.equal(body.latest?.version, '2.21.0');
  } finally {
    await close();
  }
});

test('Issues #141, #145 & PR #143: native-host exposes proxy autoRelaunchState and resets circuit, hot-reloads custom-i18n.json, stamps beta.ensureLoaded, and hardens beta.translateBatch', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-host-v2172-'));
  const portFile = join(dataDir, 'port');
  const origin = 'https://127.0.0.1:5088';
  const fetchBefore = globalThis.fetch;
  let stop, hubReceiveEvent;
  const replies = new Map();
  const hubEvals = [];
  const swarmEvals = [];
  const translateBatchCalls = [];
  const translateSingleCalls = [];
  let pendingBatchCtrl = null;
  let pendingThinkingCtrl = null;
  try {
    writeFileSync(portFile, '12388\n');
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({
      enabled: true,
      language: 'zh-CN',
      proxyEnabled: true,
      proxyUrl: 'http://127.0.0.1:7897',
      betaThinkingTranslate: true,
      betaActivityTranslate: true,
      betaThinkingTrigger: 'auto',
      betaThinkingEngine: 'free'
    }));
    const nowMs = Date.now();
    writeFileSync(join(dataDir, 'relaunch-state.json'), JSON.stringify({
      consecutiveProxyAutoRelaunches: 2,
      lastProxyAutoRelaunchAt: nowMs,
      proxyCircuitOpenedAt: nowMs
    }));
    globalThis.fetch = async () => ({
      json: async () => [
        {
          id: 'hub-1',
          type: 'page',
          title: 'Antigravity',
          url: origin + '/c/a',
          webSocketDebuggerUrl: 'ws://127.0.0.1:12388/devtools/page/a'
        },
        {
          id: 'swarm-1',
          type: 'iframe',
          title: 'Swarm',
          url: 'plugin://swarm--swarm_board-1/index.html',
          webSocketDebuggerUrl: 'ws://127.0.0.1:12388/devtools/page/swarm'
        }
      ]
    });

    const mockTranslator = {
      purgeCache() {},
      async translate(opts) {
        translateSingleCalls.push(opts);
        if (opts.text === 'HOLD_THINKING') {
          return await new Promise((resolve, reject) => {
            pendingThinkingCtrl = { resolve, reject, signal: opts.signal };
            opts.signal?.addEventListener('abort', () => {
              const err = new Error('aborted');
              err.name = 'AbortError';
              reject(err);
            });
          });
        }
        return { ok: true, text: `ZH:${opts.text}`, cached: false, engine: opts.engine };
      },
      async translateBatch(opts) {
        translateBatchCalls.push(opts);
        if (opts.items?.[0] === 'HOLD_BATCH') {
          return await new Promise((resolve, reject) => {
            pendingBatchCtrl = { resolve, reject, signal: opts.signal };
            opts.signal?.addEventListener('abort', () => {
              const err = new Error('aborted');
              err.name = 'AbortError';
              reject(err);
            });
          });
        }
        return {
          ok: true,
          results: opts.items.map(t => ({ text: `ZH:${t}`, cached: false, skipped: false })),
          engine: opts.engine
        };
      }
    };

    stop = startNativeIntegration({
      portFile,
      dataDir,
      parseSessionData: () => ({}),
      onStatus: () => {},
      discover: async () => [],
      translator: mockTranslator,
      scheduleRelaunch: () => ({ scheduled: true, target: join(dataDir, 'Antigravity.exe') }),
      verifyRelaunch: async scheduled => ({ ...scheduled, scheduled: true, confirmed: true, manualRestartRequired: false }),
      connect: async wsUrl => {
        const isSwarm = wsUrl.includes('/swarm');
        return {
          socket: { addEventListener() {}, close() {} },
          onEvent(cb) { if (!isSwarm) hubReceiveEvent = cb; },
          async send(method, params) {
            if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
            if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
            if (method === 'Runtime.evaluate' && params?.expression?.includes('navigator.userAgent')) return { result: { value: { isHub: true } } };
            if (method === 'Runtime.evaluate') {
              const expr = String(params?.expression || '');
              if (isSwarm) swarmEvals.push(expr);
              else hubEvals.push(expr);
              if (expr.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
                vm.runInNewContext(expr, {
                  __agyPowertoolsReceive: (id, data) => { replies.set(id, JSON.parse(JSON.stringify(data))); }
                });
              }
              if (expr.includes('ready:Boolean(globalThis.__agyLocalization)')) {
                return { result: { value: { ready: true, lang: 'zh-CN' } } };
              }
            }
            return { result: { value: false } };
          }
        };
      }
    });

    await stop.ready;
    await hubReceiveEvent({ method: 'Runtime.executionContextCreated', params: { context: { id: 1, origin, auxData: { isDefault: true, frameId: 'frame' } } } });
    const callRpc = async (id, payload) => {
      replies.delete(id);
      await hubReceiveEvent({
        method: 'Runtime.bindingCalled',
        params: { name: '__agyPowertoolsHost', executionContextId: 1, payload: JSON.stringify({ id, ...payload }) }
      });
      return replies.get(id);
    };

    // 1. Issue #141: proxy.status includes open autoRelaunchState, and proxy settings.set resets it
    const stBefore = await callRpc(1, { method: 'proxy.status' });
    assert.equal(stBefore.autoRelaunchState.circuitOpen, true);
    assert.equal(stBefore.autoRelaunchState.consecutiveFailures, 2);
    assert.ok(stBefore.autoRelaunchState.retryAfterMs > 0);

    await callRpc(2, { method: 'settings.set', settings: { proxyUrl: 'http://127.0.0.1:7898' } });
    const stAfterSet = await callRpc(3, { method: 'proxy.status' });
    assert.equal(stAfterSet.autoRelaunchState.circuitOpen, false);
    assert.equal(stAfterSet.autoRelaunchState.consecutiveFailures, 0);

    // Re-open circuit and confirm proxy.relaunch resets it too
    writeFileSync(join(dataDir, 'relaunch-state.json'), JSON.stringify({
      consecutiveProxyAutoRelaunches: 2,
      lastProxyAutoRelaunchAt: nowMs,
      proxyCircuitOpenedAt: nowMs
    }));
    await callRpc(4, { method: 'proxy.relaunch', force: true });
    const stAfterRelaunch = await callRpc(5, { method: 'proxy.status' });
    assert.equal(stAfterRelaunch.autoRelaunchState.circuitOpen, false);

    // 2. Issue #145: editing custom-i18n.json hot-reloads into both hub and swarm clients on next poll
    hubEvals.length = 0;
    swarmEvals.length = 0;
    writeFileSync(join(dataDir, 'custom-i18n.json'), JSON.stringify({ 'Hello World': '你好世界' }));
    await stop.check();
    assert.ok(hubEvals.some(e => e.includes('globalThis.__agyCustomI18n=[["Hello World","你好世界"]]') && e.includes('rescan?.()')));
    assert.ok(swarmEvals.some(e => e.includes('globalThis.__agyCustomI18n=[["Hello World","你好世界"]]') && e.includes('rescan?.()')));

    // 3. PR #143: beta.ensureLoaded embeds SHA-256 __stamp
    hubEvals.length = 0;
    const loaded = await callRpc(6, { method: 'beta.ensureLoaded' });
    assert.equal(loaded.ok, true);
    assert.ok(hubEvals.some(e => e.includes('globalThis.__agyBetaAi.__stamp=')));

    // 4. PR #143: beta.translateThinking supports stream: false (no onDelta callback)
    const noStream = await callRpc(7, { method: 'beta.translateThinking', text: 'Check stream', stream: false });
    assert.equal(noStream.ok, true);
    assert.equal(translateSingleCalls.at(-1).onDelta, undefined);

    // 5. PR #143: beta.translateBatch caps at 16 items & 1000 chars and sets maxConcurrency=4 for free engine
    const oversized = Array.from({ length: 20 }, (_, i) => `item-${i}-` + 'a'.repeat(1200));
    const batchOk = await callRpc(8, { method: 'beta.translateBatch', reqId: 'act-1', items: oversized });
    assert.equal(batchOk.ok, true);
    assert.equal(batchOk.items.length, 16);
    assert.equal(batchOk.results.length, 16);
    assert.equal(translateBatchCalls.at(-1).items.length, 16);
    assert.equal(translateBatchCalls.at(-1).items[0].length, 1000);
    assert.equal(translateBatchCalls.at(-1).maxConcurrency, 4);

    // 6. Issue #271: beta.translateBatch stays allowed when betaThinkingTrigger === 'manual' (and even when betaThinkingTranslate === false)
    await callRpc(9, { method: 'settings.set', settings: { betaThinkingTrigger: 'manual' } });
    const manualAllowed = await callRpc(10, { method: 'beta.translateBatch', items: ['allowed-in-manual'] });
    assert.equal(manualAllowed.ok, true);
    assert.equal(manualAllowed.items.length, 1);

    // 7. Disabling betaActivityTranslate aborts in-flight activity batch without aborting unrelated thinking request
    await callRpc(11, { method: 'settings.set', settings: { betaThinkingTrigger: 'auto', betaActivityTranslate: true } });
    const thinkingPromise = callRpc(12, { method: 'beta.translateThinking', reqId: 'trb-think-1', text: 'HOLD_THINKING' });
    const batchPromise = callRpc(13, { method: 'beta.translateBatch', reqId: 'act-hold-1', items: ['HOLD_BATCH'] });
    await new Promise(r => setTimeout(r, 20));
    assert.ok(pendingBatchCtrl && pendingThinkingCtrl);

    await callRpc(14, { method: 'settings.set', settings: { betaActivityTranslate: false } });
    const batchAbortedReply = await batchPromise;
    assert.equal(batchAbortedReply.ok, false);
    assert.equal(batchAbortedReply.aborted, true);
    assert.equal(pendingThinkingCtrl.signal.aborted, false, 'Unrelated thinking request must stay alive');
    pendingThinkingCtrl.resolve({ ok: true, text: 'DONE', cached: false, engine: 'free' });
    const thinkDone = await thinkingPromise;
    assert.equal(thinkDone.ok, true);
    assert.equal(thinkDone.text, 'DONE');
    const disabledDenied = await callRpc(15, { method: 'beta.translateBatch', items: ['blocked'] });
    assert.equal(disabledDenied.ok, false);
    assert.equal(disabledDenied.code, 'disabled');
    assert.deepEqual(disabledDenied.items, []);
  } finally {
    await stop?.();
    globalThis.fetch = fetchBefore;
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('native-host owns the account switch lock through preflight and relaunch, then unlocks on worker failure', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-host-verified-switch-'));
  const dataDir = join(root, 'plugin-data');
  const profile = join(root, 'profile');
  const exe = join(root, 'Antigravity.exe');
  const portFile = join(profile, 'DevToolsActivePort');
  const origin = 'https://127.0.0.1:5055';
  const fetchBefore = globalThis.fetch;
  const accountsPath = join(dataDir, 'accounts.json');
  const first = { exists: true, email: 'one@example.test', hash: '111111111111', refreshHash: 'aaaaaaaaaaaa' };
  const second = { exists: true, email: 'two@example.test', hash: '222222222222', refreshHash: 'bbbbbbbbbbbb' };
  const accountsVault = {
    backend: 'win32-credman', supported: true,
    inspectSaved: id => id === 'acct-b' ? second : first,
    inspectActive: () => first,
    saveActiveTo: () => ({ ...first, ok: true }),
    restoreToActive: () => assert.fail('only the worker can restore a Windows credential')
  };
  const replies = new Map();
  const requests = [];
  let stop, receiveEvent, finishVerify, verifiedStart;
  const env = { ANTIGRAVITY_USER_DATA_DIR: profile, ANTIGRAVITY_LS_ADDRESS: 'old-ls', ANTIGRAVITY_AGENTAPI_EXE: join(root, 'resources', 'bin', 'language_server.exe') };
  try {
    mkdirSync(dataDir);
    mkdirSync(profile);
    writeFileSync(exe, 'fixture');
    writeFileSync(portFile, '12345\n');
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ enabled: true, multiAccount: true }));
    writeFileSync(accountsPath, JSON.stringify({ activeId: 'acct-a', accounts: [
      { id: 'acct-a', email: first.email, credHash: first.hash, refreshHash: first.refreshHash },
      { id: 'acct-b', email: second.email, credHash: second.hash, refreshHash: second.refreshHash }
    ] }));
    globalThis.fetch = async () => ({ json: async () => [{ id: 'win', type: 'page', title: 'Antigravity', url: origin + '/c/a', webSocketDebuggerUrl: 'ws://127.0.0.1:12345/devtools/page/a' }] });
    const started = new Promise(resolve => { verifiedStart = resolve; });
    stop = startNativeIntegration({
      dataDir, portFile, home: root, env, platform: 'win32', wsl: false, accountsVault,
      parseSessionData: () => ({}), onStatus: () => {}, discover: async () => [],
      scheduleRelaunch: opts => {
        assert.equal(opts.env, env);
        const spawned = [];
        const requested = scheduleRelaunchWithDebugPort({
          ...opts,
          spawnProcess(cmd, args) { spawned.push({ cmd, args }); return { unref() {} }; }
        });
        assert.equal(requested.launchMethod, 'node-worker');
        assert.equal(spawned.some(s => /wscript/i.test(s.cmd) || s.args.some(a => /\.vbs$/i.test(String(a)))), false);
        requests.push(JSON.parse(readFileSync(requested.jobPath, 'utf8')));
        return requested;
      },
      verifyRelaunch: scheduled => new Promise(resolve => {
        finishVerify = result => resolve({ ...scheduled, ...result });
        verifiedStart?.();
      }),
      connect: async () => ({
        socket: { addEventListener() {}, close() {} },
        onEvent(cb) { receiveEvent = cb; },
        async send(method, params) {
          if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
          if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
          if (method === 'Runtime.evaluate' && params?.expression?.includes('navigator.userAgent')) return { result: { value: { isHub: true } } };
          if (params?.expression?.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
            vm.runInNewContext(params.expression, { __agyPowertoolsReceive: (id, data) => replies.set(id, data) });
          }
          return { result: { value: false } };
        }
      })
    });
    await stop.ready;
    await receiveEvent({ method: 'Runtime.executionContextCreated', params: { context: { id: 7, origin, auxData: { isDefault: true, frameId: 'frame' } } } });
    const rpc = async (id, method, payload = {}) => {
      await receiveEvent({ method: 'Runtime.bindingCalled', params: { name: '__agyPowertoolsHost', executionContextId: 7, payload: JSON.stringify({ id, method, ...payload }) } });
      return replies.get(id);
    };
    const firstAttempt = rpc(1, 'accounts.switch', { accountId: 'acct-b' });
    await started;
    assert.equal(requests.length, 1);
    assert.equal(requests[0].credentialSwitch.accountId, 'acct-b');
    assert.equal(requests[0].target, exe);
    const getState = () => JSON.parse(readFileSync(accountsPath, 'utf8'));
    const pendingId = getState().pendingSwitch.switchId;
    assert.equal(requests[0].credentialSwitch.switchId, pendingId);
    assert.match((await rpc(2, 'proxy.relaunch', { force: true })).error, /正在切换账号或重启/);
    assert.match((await rpc(3, 'accounts.switch', { accountId: 'acct-a' })).error, /正在切换账号或重启/);
    assert.equal(getState().pendingSwitch.switchId, pendingId);
    finishVerify({ scheduled: false, confirmed: false, reason: 'relaunch-blocked' });
    assert.match((await firstAttempt).error, /relaunch-blocked/);
    assert.equal(getState().pendingSwitch, null);

    let waitForSecond;
    const startedAgain = new Promise(resolve => { waitForSecond = resolve; });
    verifiedStart = waitForSecond;
    const secondAttempt = rpc(4, 'accounts.switch', { accountId: 'acct-b' });
    await startedAgain;
    finishVerify({ scheduled: true, confirmed: true });
    assert.equal((await secondAttempt).switchPending, true);
    assert.equal(requests.length, 2);
  } finally {
    await stop?.();
    globalThis.fetch = fetchBefore;
    rmSync(root, { recursive: true, force: true });
  }
});
