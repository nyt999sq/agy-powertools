import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { getLocalePack } from '../lib/locales/index.mjs';
import { toZhTw } from '../lib/zh-tw.mjs';
import { findComposerPasteTarget } from '../lib/native-composer-drop.mjs';

const source = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');

function page(ready = false) {
  const callbacks = new Map();
  const nodes = [];
  const node = () => ({
    dataset: {}, isConnected: false,
    append(child) { child.isConnected = true; },
    setAttribute() {}, addEventListener() {}, remove() { this.isConnected = false; }
  });
  const attrs = new Set();
  const document = {
    readyState: ready ? 'complete' : 'loading',
    head: ready ? node() : null, body: ready ? node() : null,
    documentElement: { toggleAttribute(name, force) { if (force === undefined ? !attrs.has(name) : force) attrs.add(name); else attrs.delete(name); }, removeAttribute(name) { attrs.delete(name); }, hasAttribute(name) { return attrs.has(name); } },
    createElement() { const element = node(); nodes.push(element); return element; },
    addEventListener(event, callback) { if (!callbacks.has(event)) callbacks.set(event, []); callbacks.get(event).push(callback); },
    querySelectorAll() { return []; },
    querySelector() { return null; }
  };
  const context = vm.createContext({
    document, location: { pathname: '/' }, AbortController, findComposerPasteTarget,
    React: { createElement() { return {}; } }, ReactDOM: { createRoot() { throw new Error('No DOM roots expected'); } }, HC() {},
    __agyNativeAdapter: { wrap() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}
  });
  return { context, document, nodes, callbacks, node };
}

test('new-document injection waits for head and body and initializes exactly once', () => {
  const p = page();
  vm.runInContext(source, p.context);
  vm.runInContext(source, p.context);
  assert.equal(p.nodes.length, 0);
  assert.equal(p.context.__agyPowertools, undefined);
  assert.equal(p.callbacks.get('DOMContentLoaded').length, 1);
  p.document.head = p.node(); p.document.body = p.node();
  p.callbacks.get('DOMContentLoaded')[0]();
  assert.equal(p.context.__agyPowertools.status.healthy, true);
  assert.equal(p.context.__agyPowertoolsPending, undefined);
  assert.equal(p.nodes.length, 1);
  vm.runInContext(source, p.context);
  assert.equal(p.nodes.length, 1);
});

test('already-loaded injection initializes without waiting and disposes cleanly', () => {
  const p = page(true);
  vm.runInContext(source, p.context);
  assert.equal(p.callbacks.has('DOMContentLoaded'), false);
  assert.equal(p.context.__agyPowertools.status.healthy, true);
  assert.equal(p.document.documentElement.hasAttribute('data-agy-keep-outline'), true);
  p.context.__agyPowertools.dispose();
  assert.equal(p.context.__agyPowertools, undefined);
  assert.equal(p.document.documentElement.hasAttribute('data-agy-keep-outline'), false);
  assert.ok(p.nodes.every(n => !n.isConnected));
});

function fontPage(initial = {}) {
  const p = page(true), properties = new Map(), writes = [];
  let env, stored = { enabled: true, customFont: '', ...initial };
  p.document.documentElement.style = { setProperty: (k, v) => properties.set(k, v), removeProperty: k => properties.delete(k) };
  const create = p.document.createElement;
  p.document.createElement = tag => {
    if (tag !== 'canvas') return create(tag);
    return { getContext: () => ({
      font: '',
      measureText() {
        // 首个等宽基准恰好同宽，第二个基准仍能识别已安装字体。
        return { width: this.font.includes('"Maple Mono NF CN"') ? 100 : this.font.includes('serif') ? 80 : 100 };
      }
    }) };
  };
  vm.runInContext(readFileSync(new URL('../lib/native-fonts.js', import.meta.url),'utf8'), p.context);
  p.context.__agyPanels = value => { env = value; return { dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyInitialSettings = stored;
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'settings.set') { writes.push(req.settings); stored = { ...stored, ...req.settings }; }
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, req.method.startsWith('settings.') ? stored : {}));
  };
  vm.runInContext(source, p.context);
  return { ...p, properties, writes, env, setStored: patch => { stored = { ...stored, ...patch }; } };
}

test('本地字体保存后立即应用，清空、总开关和卸载均恢复客户端样式', async () => {
  const p = fontPage();
  await new Promise(resolve => setImmediate(resolve));
  await p.env.change({ customFontWeight: 500 });
  assert.equal(p.properties.get('--agy-custom-weight'), '500');
  assert.equal(p.properties.has('--agy-custom-font'), false);
  const densityCss = p.nodes.find(el => el.dataset?.agyDensityStyle === '')?.textContent || '';
  assert.match(densityCss, /html\[data-agy-custom-weight\]\{--agy-fw-light:.*--agy-fw-normal:.*--agy-fw-medium:.*--agy-fw-semibold:.*--agy-fw-bold:/);
  assert.match(densityCss, /html\[data-agy-custom-weight\] body\{--font-weight-light:var\(--agy-fw-light\)!important;.*--font-weight-medium:var\(--agy-fw-medium\)!important;.*--font-weight-semibold:var\(--agy-fw-semibold\)!important;.*--font-weight-bold:var\(--agy-fw-bold\)!important\}/);
  assert.match(densityCss, /html\[data-agy-custom-weight\] :where\(\.font-medium\)\{font-weight:var\(--agy-fw-medium\)\}/);
  assert.match(densityCss, /html\[data-agy-custom-font\] body\{[^}]*font-variation-settings:normal!important/);
  for (const rel of ['../lib/native-panels.js', '../lib/native-sidebar-monitor.js']) {
    const cssSrc = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.equal(/font-weight:(?:400|500|600)(?=[;}!])/.test(cssSrc), false, `${rel} should route CSS font-weight through --agy-fw-* vars`);
  }
  await p.env.change({ customFont: 'Maple Mono NF CN' });
  assert.equal(p.env.settingsError(), '');
  assert.equal(p.context.__agyPowertools.settings.customFont, 'Maple Mono NF CN');
  assert.equal(p.properties.get('--agy-custom-font'), '"Maple Mono NF CN"');
  assert.equal(p.document.documentElement.hasAttribute('data-agy-custom-font'), true);
  await p.env.change({ enabled: false });
  assert.equal(p.properties.has('--agy-custom-font'), false);
  assert.equal(p.document.documentElement.hasAttribute('data-agy-custom-font'), false);
  await p.env.change({ enabled: true });
  assert.equal(p.properties.get('--agy-custom-font'), '"Maple Mono NF CN"');
  await p.env.change({ customFont: '' });
  assert.equal(p.properties.has('--agy-custom-font'), false);
  await p.env.change({ customFont: 'Maple Mono NF CN' });
  p.context.__agyPowertools.dispose();
  assert.equal(p.properties.has('--agy-custom-font'), false);
  assert.equal(p.document.documentElement.hasAttribute('data-agy-custom-font'), false);
});

test('不存在或格式错误的字体明确报错，不保存、不覆盖已生效字体', async () => {
  const p = fontPage({ customFont: 'Maple Mono NF CN' });
  await new Promise(resolve => setImmediate(resolve));
  for (const customFont of ['Missing Font', 'Maple\nMono', 'Inter;serif', 'Bad\\Font', 123]) {
    await p.env.change({ customFont });
    assert.match(p.env.customFontError(), /字体/);
    assert.equal(p.writes.length, 0);
    assert.equal(p.properties.get('--agy-custom-font'), '"Maple Mono NF CN"');
  }
  await p.env.change({ customFont: '' });
  assert.equal(p.env.settingsError(), '');
  p.context.__agyPowertools.dispose();
});

test('旧设置中的字体在本机不可用时显示错误，清空后可以恢复', async () => {
  const p = fontPage({ customFont: 'Missing Font' });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(p.env.customFontError(), /未检测到本地字体/);
  assert.equal(p.document.documentElement.hasAttribute('data-agy-custom-font'), false);
  await p.env.change({ customFont: '' });
  assert.equal(p.env.settingsError(), '');
  p.context.__agyPowertools.dispose();
});

test('字体检测错误不污染代理保存，语言切换及安装后同名重试可恢复', async () => {
  const p = fontPage({ customFont: 'Missing Font' });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(p.env.customFontError(), /未检测到/);
  await p.env.change({ proxyUrl: 'http://127.0.0.1:7890', proxyEnabled: true });
  assert.equal(p.env.settingsError(), '');
  assert.equal(p.env.options().proxyUrl, 'http://127.0.0.1:7890');
  await p.env.change({ language: 'en' });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(p.env.customFontError(), /Local font/);
  p.context.queryLocalFonts = async () => [{ family: 'Missing Font' }];
  p.context.navigator = { permissions: { query: async () => ({ state: 'granted' }) } };
  await p.env.change({ customFont: 'Missing Font' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(p.env.customFontError(), '');
  assert.equal(p.document.documentElement.hasAttribute('data-agy-custom-font'), true);
  p.context.__agyPowertools.dispose();
});

test('系统字体清单规范化去重，接受 Canvas 同宽的已安装字体，并保留读取错误', async () => {
  const p = fontPage();
  await new Promise(resolve => setImmediate(resolve));
  p.context.queryLocalFonts = async () => [
    { family: ' Inter ' }, { family: 'Inter' }, { family: 'System' },
    { family: '' }, { family: 'bad\nfont' }, { family: 'x'.repeat(129) }, { family: null }
  ];
  const families = await p.env.loadLocalFonts();
  assert.deepEqual(Array.from(families), ['Inter', 'System']);
  await p.env.change({ customFont: 'inter' });
  assert.equal(p.env.customFontError(), '');
  assert.equal(p.env.options().customFont, 'inter');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(p.properties.get('--agy-custom-font'), '"inter"');
  p.context.queryLocalFonts = async () => [];
  await assert.rejects(p.env.loadLocalFonts, /未读取到/);
  p.context.queryLocalFonts = async () => { throw new Error('权限被拒绝'); };
  await assert.rejects(p.env.loadLocalFonts, /权限被拒绝/);
  delete p.context.queryLocalFonts;
  await assert.rejects(p.env.loadLocalFonts, /不支持读取/);
  p.context.__agyPowertools.dispose();
});

test('权限接口异常或缺少用户手势时继续核验字形，并保留失败原因', async () => {
  for (const mode of ['unsupported-name', 'missing-method', 'security-error']) {
    const p = fontPage();
    await new Promise(resolve => setImmediate(resolve));
    p.context.queryLocalFonts = async () => { throw new Error('SecurityError: requires user activation'); };
    p.context.navigator = { permissions: mode === 'missing-method' ? {} : {
      query: async () => { if (mode === 'unsupported-name') throw new TypeError('Unsupported permission local-fonts'); return { state: 'granted' }; }
    } };
    await p.env.change({ customFont: 'Maple Mono NF CN' });
    assert.equal(p.env.customFontError(), '');
    assert.equal(p.properties.get('--agy-custom-font'), '"Maple Mono NF CN"');
    if (mode !== 'missing-method') assert.match(p.env.customFontNotice(), /Unsupported permission|SecurityError/);
    await p.env.change({ customFont: 'Missing Font' });
    assert.match(p.env.customFontError(), /未检测到/);
    if (mode !== 'missing-method') assert.match(p.env.customFontError(), /Unsupported permission|SecurityError/);
    assert.equal(p.env.options().customFont, 'Maple Mono NF CN');
    p.context.__agyPowertools.dispose();
  }
});

test('await 字体保存返回后已清除旧运行时错误并完成样式同步', async () => {
  const p = fontPage({ customFont: 'Missing Font' });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(p.env.customFontError(), /未检测到/);
  await p.env.change({ customFont: 'Maple Mono NF CN' });
  assert.equal(p.env.customFontError(), '');
  assert.equal(p.properties.get('--agy-custom-font'), '"Maple Mono NF CN"');
  p.context.__agyPowertools.dispose();
});

test('异步字体检测完成后不覆盖已关闭的插件，也不会在卸载后重新加样式', async () => {
  const p = fontPage();
  await new Promise(resolve => setImmediate(resolve));
  let resolveFonts;
  p.context.queryLocalFonts = () => new Promise(resolve => { resolveFonts = resolve; });
  p.context.navigator = { permissions: { query: async () => ({ state: 'granted' }) } };
  // 通过外部同步设置触发检测，而非阻塞保存中的验证。
  p.setStored({ customFont: 'Inter' });
  await p.env.change({ language: 'en' });
  await new Promise(resolve => setImmediate(resolve));
  await p.env.change({ enabled: false });
  resolveFonts([{ family: 'Inter' }]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(p.properties.has('--agy-custom-font'), false);
  p.context.__agyPowertools.dispose();
  assert.equal(p.document.documentElement.hasAttribute('data-agy-custom-font'), false);
});

test('multi-pane conversations with multiple composers stay healthy without triggering reload loops', () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-1';
  const renderedRings = [];
  p.context.ReactDOM = { createRoot(mount) { renderedRings.push(mount); return { render() {}, unmount() {} }; } };
  p.context.getComputedStyle = () => ({ display: 'flex' });
  const makeComposerTrigger = () => {
    const parent = { insertBefore(child) { child.isConnected = true; } };
    return { isConnected: true, parentElement: parent, nextSibling: null, closest: sel => sel === '.surface-composer-card' ? {} : null };
  };
  const twoTriggers = [makeComposerTrigger(), makeComposerTrigger()];
  let ringNodes = [{}, {}];
  p.document.querySelectorAll = sel => {
    if (sel === '[data-testid="model-selector-trigger"]') return twoTriggers;
    if (sel === '[data-testid="agy-context-ring-trigger"]') return ringNodes;
    return [];
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true };
  vm.runInContext(source, p.context);
  assert.equal(renderedRings.length, 2);
  assert.equal(p.context.__agyPowertools.status.healthy, true);
  p.context.__agyPowertools.dispose();
});

test('side-question and split-pane composers fetch and render independent context and telemetry per cascadeId', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/main-conv';
  const renderedByMount = new Map();
  const mountOrder = [];
  p.context.React = { createElement: (type, props, ...children) => ({ type, props, children }) };
  p.context.ReactDOM = {
    createRoot(mount) {
      mountOrder.push(mount);
      return {
        render(el) { renderedByMount.set(mount, el); },
        unmount() {}
      };
    }
  };
  p.context.getComputedStyle = () => ({ display: 'flex' });
  const makeComposerTrigger = cid => {
    const parent = { insertBefore(child) { child.isConnected = true; } };
    const card = { cid };
    return { cid, isConnected: true, parentElement: parent, nextSibling: null, closest: sel => sel === '.surface-composer-card' ? card : null };
  };
  const mainTrigger = makeComposerTrigger('main-conv');
  const btwTrigger = makeComposerTrigger('btw-conv');
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.composerCascadeId = el => el?.cid || '';
  const stateRequests = [];
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'settings.get') {
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true }));
      return;
    }
    if (req.method === 'state') {
      stateRequests.push(req.conversationId);
      const reply = req.conversationId === 'btw-conv'
        ? { conversationId: 'btw-conv', contextWindow: { usedPercent: 80.4, usedTokens: 632000, maxTokens: 786432, categories: [] }, telemetry: { tps: 38, latestTps: 60.4 }, turns: [], requests: [] }
        : { conversationId: 'main-conv', contextWindow: { usedPercent: 78.2, usedTokens: 615000, maxTokens: 786432, categories: [] }, telemetry: { tps: 38, latestTps: 51.7 }, turns: [], requests: [] };
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, reply));
      return;
    }
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, {}));
  };
  p.document.querySelectorAll = sel => {
    if (sel === '[data-testid="model-selector-trigger"]') return [mainTrigger, btwTrigger];
    if (sel === '[data-testid="agy-context-ring-trigger"]') return [{}, {}];
    return [];
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 40));
  assert.ok(stateRequests.includes('main-conv'));
  assert.ok(stateRequests.includes('btw-conv'));
  assert.equal(mountOrder.length, 2);
  const mainData = renderedByMount.get(mountOrder[0])?.props?.data;
  const btwData = renderedByMount.get(mountOrder[1])?.props?.data;
  assert.equal(mainData?.conversationId, 'main-conv');
  assert.equal(mainData?.contextWindow?.usedPercent, 78.2);
  assert.equal(btwData?.conversationId, 'btw-conv');
  assert.equal(btwData?.contextWindow?.usedPercent, 80.4);
  assert.equal(btwData?.telemetry?.latestTps, 60.4);
  assert.equal(p.context.__agyPowertools.status.healthy, true);
  p.context.__agyPowertools.dispose();
});

test('accountSwitcher respects multiAccount master switch, toggles native settings hide attr, and cleans up on dispose', () => {
  const pOff = page(true);
  const offMounts = [];
  const offSettingsBtn = { isConnected: true, parentElement: { insertBefore(node) { node.isConnected = true; offMounts.push(node); } } };
  pOff.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  pOff.context.__agyNativeAdapter.installPage = () => true;
  pOff.context.__agyPanels = () => ({ Page: () => null, Sidebar: () => null, AccountSwitcher: () => null, dispose() {} });
  pOff.document.querySelector = sel => sel === '[data-testid="settings-button"]' ? offSettingsBtn : null;
  pOff.context.__agyInitialSettings = { enabled: true, multiAccount: false, accountSwitcher: true };
  vm.runInContext(source, pOff.context);
  assert.equal(offMounts.length, 0);
  assert.equal(pOff.document.documentElement.hasAttribute('data-agy-account-switcher'), false);
  pOff.context.__agyPowertools.dispose();

  const p = page(true);
  const mountedNodes = [];
  const settingsBtn = {
    isConnected: true,
    parentElement: {
      children: [],
      insertBefore(node, before) {
        node.isConnected = true;
        mountedNodes.push({ node, before });
      }
    }
  };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = () => ({
    Page: () => null,
    Sidebar: () => null,
    AccountSwitcher: () => null,
    dispose() {}
  });
  p.document.querySelector = sel => sel === '[data-testid="settings-button"]' ? settingsBtn : null;
  p.context.__agyInitialSettings = { enabled: true, multiAccount: true, accountSwitcher: true };
  vm.runInContext(source, p.context);
  assert.equal(mountedNodes.length, 1);
  assert.equal(mountedNodes[0].node.dataset.agyPowertoolsRoot, 'account-switcher');
  assert.equal(mountedNodes[0].before, settingsBtn);
  assert.equal(p.document.documentElement.hasAttribute('data-agy-account-switcher'), true);
  p.context.__agyPowertools.dispose();
  assert.equal(mountedNodes[0].node.isConnected, false);
  assert.equal(p.document.documentElement.hasAttribute('data-agy-account-switcher'), false);
});

test('renderRoot does not repeatedly call insertBefore when before equals existing mount', () => {
  const p = page(true);
  let insertCount = 0;
  const link = { isConnected: true, nextSibling: null };
  const parent = {
    insertBefore(node) {
      insertCount++;
      node.isConnected = true;
      link.nextSibling = node;
    }
  };
  link.parentElement = parent;
  let observerCb = null;
  p.context.MutationObserver = class {
    constructor(cb) { observerCb = cb; }
    observe() {}
    disconnect() {}
  };
  let scheduled = null;
  p.context.setTimeout = cb => { scheduled = cb; return 1; };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = () => ({ Page: () => null, Sidebar: () => null, dispose() {} });
  p.document.querySelector = sel => sel === 'a[href="/customizations"]' ? link : null;
  p.context.__agyInitialSettings = { enabled: true };
  vm.runInContext(source, p.context);
  assert.equal(insertCount, 1);
  // Trigger a second mount cycle after link.nextSibling points to entry.mount
  observerCb?.([{ target: { closest: () => null } }]);
  scheduled?.();
  assert.equal(insertCount, 1);
  p.context.__agyPowertools.dispose();
});

test('Powertools sidebar entry repositions after /customizations once /customizations mounts later', () => {
  const p = page(true);
  const children = [];
  const syncSiblings = () => {
    for (let i = 0; i < children.length; i++) children[i].nextSibling = children[i + 1] || null;
  };
  let insertCount = 0;
  const navContainer = {
    isConnected: true,
    insertBefore(node, before) {
      insertCount++;
      const existingIdx = children.indexOf(node);
      if (existingIdx >= 0) children.splice(existingIdx, 1);
      node.isConnected = true;
      if (before && children.includes(before)) children.splice(children.indexOf(before), 0, node);
      else children.push(node);
      syncSiblings();
    }
  };
  const newChat = { id: 'new-chat', isConnected: true, parentElement: navContainer, nextSibling: null };
  children.push(newChat);
  let custLink = null;
  let observerCb = null;
  let scheduled = null;
  p.context.MutationObserver = class {
    constructor(cb) { observerCb = cb; }
    observe() {}
    disconnect() {}
  };
  p.context.setTimeout = cb => { scheduled = cb; return 1; };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = () => ({ Page: () => null, Sidebar: () => null, dispose() {} });
  p.document.querySelector = sel => {
    if (sel === 'a[href="/customizations"]') return custLink;
    if (sel === '[data-testid="sidebar-navigation-items"]') return navContainer;
    return null;
  };
  p.context.__agyInitialSettings = { enabled: true };
  vm.runInContext(source, p.context);
  assert.equal(children.length, 2);
  assert.equal(children[1].dataset.agyPowertoolsRoot, 'management');

  // Now native React mounts Automations and Customizations after Powertools
  const automations = { id: 'auto', isConnected: true, parentElement: navContainer, nextSibling: null };
  custLink = { id: 'cust', isConnected: true, parentElement: navContainer, nextSibling: null };
  children.push(automations, custLink);
  syncSiblings();
  observerCb?.([{ target: { closest: () => null } }]);
  scheduled?.();
  assert.deepEqual(children.map(c => c.id || c.dataset?.agyPowertoolsRoot), ['new-chat', 'auto', 'cust', 'management']);
  const countAfterMove = insertCount;

  // Next mount tick must be a no-op (no flicker loop)
  observerCb?.([{ target: { closest: () => null } }]);
  scheduled?.();
  assert.equal(insertCount, countAfterMove);

  p.context.__agyPowertools.dispose();
  assert.equal(children.find(c => c.dataset?.agyPowertoolsRoot === 'management')?.isConnected, false);
});

test('cold-start proxy prompt banner appears on mismatch, handles unreachable port, dismisses, and cleans up on dispose', async () => {
  const p = page(true);
  const bodyChildren = [];
  const makeEl = () => {
    const listeners = new Map();
    const el = {
      dataset: {},
      children: [],
      isConnected: false,
      textContent: '',
      append(...items) {
        for (const item of items) {
          item.isConnected = true;
          this.children.push(item);
        }
      },
      setAttribute() {},
      addEventListener(type, fn) { listeners.set(type, fn); },
      click() { listeners.get('click')?.(); },
      remove() {
        this.isConnected = false;
        const idx = bodyChildren.indexOf(this);
        if (idx >= 0) bodyChildren.splice(idx, 1);
      }
    };
    return el;
  };
  p.document.createElement = () => makeEl();
  p.document.body = {
    append(el) { el.isConnected = true; bodyChildren.push(el); }
  };

  const sent = [];
  p.context.__agyPowertoolsHost = payload => {
    const req = JSON.parse(payload);
    sent.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, proxyEnabled: true, proxyUrl: 'http://127.0.0.1:7897', language: 'zh-CN' });
      } else if (req.method === 'proxy.status') {
        p.context.__agyPowertoolsReceive(req.id, {
          configured: true,
          configuredUrl: 'http://127.0.0.1:7897',
          configuredDisplayUrl: 'http://127.0.0.1:7897',
          configuredForceHttp1: false,
          active: false,
          mismatch: true,
          reason: 'not-applied',
          canRelaunch: true
        });
      } else if (req.method === 'proxy.relaunch') {
        p.context.__agyPowertoolsReceive(req.id, req.force
          ? { ok: true, relaunching: true, proxyActive: true }
          : { ok: false, portUnreachable: true, message: '代理端口 127.0.0.1:7897 无法连接' });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, proxyEnabled: true, proxyUrl: 'http://127.0.0.1:7897', language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(resolve => setTimeout(resolve, 20));

  const findBanner = () => bodyChildren.find(el => el.dataset.testid === 'agy-proxy-prompt-banner');
  const findBtn = (banner, testId) => banner?.children?.flatMap(c => c.children || []).find(b => b.dataset?.testid === testId);

  let banner = findBanner();
  assert.ok(banner);
  assert.ok(banner.children[0].textContent.includes('http://127.0.0.1:7897'));
  assert.equal(banner.children[0].textContent.includes('\u00b7'), false);

  // Clicking relaunch when port is closed warns instead of restarting immediately
  findBtn(banner, 'agy-proxy-banner-relaunch').click();
  await new Promise(resolve => setTimeout(resolve, 20));
  banner = findBanner();
  assert.ok(banner);
  assert.ok(banner.children[0].textContent.includes('无法连接'));
  assert.ok(findBtn(banner, 'agy-proxy-banner-force'));

  // Dismiss removes banner cleanly
  findBtn(banner, 'agy-proxy-banner-dismiss').click();
  assert.equal(findBanner(), undefined);

  p.context.__agyPowertools.dispose();
  assert.equal(bodyChildren.some(el => el.dataset.testid === 'agy-proxy-prompt-banner'), false);
});

test('native-bindings resolves 2.34.0 notification hook without type:"add" and stays optional when absent', () => {
  const bindingsSource = readFileSync(new URL('../lib/native-bindings.js', import.meta.url), 'utf8');
  const makeEnv = (toastHook, jcImpl = null) => {
    const Sy = () => null; Sy.displayName = 'CompactTooltipBaseUi';
    const ctx = vm.createContext({
      React: {},
      createFileRoute: () => opts => opts,
      HC: () => ({ defaultOpen: 1, matchTriggerWidth: 1, disableMobileSheet: 1 }),
      IC: () => ({ startDragTracking: 1, tag: 'popover-trigger-element', asChild: 1 }),
      JC: jcImpl || (() => ({ scrollContainerClassName: 1, arrowNavigable: 1, matchTriggerWidth: 1 })),
      KC: () => ({ asChild: 1, isMobile: 1, setIsOpen: 1 }),
      GC: () => ({ tooltipPlace: 1, secondaryAction: 1, tag: 'main-row-trigger' }),
      Uy: () => ({ paddingClassName: 1, computedAriaLabel: 1, asChild: 1 }),
      XP: () => ({ onCheckedChange: 1, desc: 'aria-describedby', role:"switch" }),
      UP: ({label: a}) => ({ rightElement: a, extraContent: 1, descriptionId: 1 }),
      TP: () => 'agy-card bg-transparent rounded-xl border border-border overflow-hidden divide-y divide-border',
      VP: () => ({ headerRight: 1, defaultCollapsed: 1, forceExpanded: 1 }),
      dq: ({name: a}) => ({ cls: 'google-symbols', kind: 'Icon', a }),
      k0: ({trigger: a}) => ({ triggerVisible: a, onCollapseComplete: 1, defaultExpanded: 1 }),
      Sy,
      kT: () => ({ ownsHighlight: 1, onHighlightExit: 1, onSearchQueryChange: 1 }),
      lT: () => ({ asChild: 1, openOnHover: 1, closeDelay: 1, attr: "data-no-drag" }),
      mT: () => ({ collisionBoundary: 1, pad: 1, alignOffset: 1, keepMounted: 1 }),
      nT: () => ({ highlighted: 1, selected: 1, action: 1, description: 1, managedHighlight: 1 }),
      HU: s => s.sourceTrajectoryStepInfo?.stepIndex,
      Kc: x => x,
      resolveFn: () => { const c = Kc(Proto.CascadeConfigSchema, { lookupCustomModelInfo: 1, customModelInfoOverride: 1, checkpointConfig: void 0 }); return c; },
      segmentFn: () => ({ getStepRendererConfig: 1, hasBeenCollapsed: 1, leadingSteps: 1 }),
      menuFn: function m(a,{onRenameClick:b}) { return { b, onRestoreClick: 1, onCreateGroup: 1 }; },
      Proto: { CascadeConfigSchema: {} },
      Wb: x => { const o = Object.create(null); o.$typeName=x.members+'oneof'; return o; },
      IJ: s => { const x = {}; x._dirtyElements=1; x._dirtyLeaves=1; x._parsed=!0; return JSON.parse(s); },
      LN: s => JSON.stringify({ version:1, singleParagraph: s, type:"root" }),
      ...(toastHook ? { kn: toastHook } : {})
    });
    // Ensure resolveFn contains exact matcher literal checkpointConfig=void 0
    vm.runInContext(`resolveFn = function(checkpointConfig=void 0){ const x=Kc(Proto.CascadeConfigSchema, checkpointConfig); return { lookupCustomModelInfo: x, customModelInfoOverride: 1 }; };`, ctx);
    vm.runInContext(bindingsSource, ctx);
    return ctx.__agyResolveNativeBindings([]);
  };

  // 2.34.0 style (action creator Mqa instead of inline type:"add")
  const toast234 = function () { return ({ autoDismissMs: m, plainTextFallback: p, primaryActionLabel: l }) => b.showNotification({ primaryActionLabel: l, autoDismissMs: m, plainTextFallback: p }); };
  const resolved234 = makeEnv(toast234);
  assert.equal(resolved234.names.um, 'kn');
  assert.equal(resolved234.bindings.um, toast234);

  // Absent toast hook degrades gracefully without throwing
  const resolvedNoToast = makeEnv(null);
  assert.equal(resolvedNoToast.bindings.um, undefined);

  // 2.35.0 style JC (scrollContainerClassName removed, keeps arrowNavigable + matchTriggerWidth + collisionAvoidance / contentRef.current=)
  const jc235 = function LQ({ arrowNavigable: l, matchTriggerWidth: k, collisionAvoidance: n }) { const y = { contentRef: {} }; y.contentRef.current = l || k || n; return y; };
  const resolved235 = makeEnv(toast234, jc235);
  assert.equal(resolved235.names.JC, 'JC');
  assert.equal(resolved235.bindings.JC, jc235);

  // Optional native c4 markdown renderer binding (resolves when present, stays undefined cleanly when absent)
  assert.equal(resolved235.bindings.markdown, undefined);
  const makeEnvWithMd = mdComp => {
    const Sy = () => null; Sy.displayName = 'CompactTooltipBaseUi';
    const ctx = vm.createContext({
      React: {},
      createFileRoute: () => opts => opts,
      HC: () => ({ defaultOpen: 1, matchTriggerWidth: 1, disableMobileSheet: 1 }),
      IC: () => ({ startDragTracking: 1, tag: 'popover-trigger-element', asChild: 1 }),
      JC: jc235,
      KC: () => ({ asChild: 1, isMobile: 1, setIsOpen: 1 }),
      GC: () => ({ tooltipPlace: 1, secondaryAction: 1, tag: 'main-row-trigger' }),
      Uy: () => ({ paddingClassName: 1, computedAriaLabel: 1, asChild: 1 }),
      XP: () => ({ onCheckedChange: 1, desc: 'aria-describedby', role:"switch" }),
      UP: ({label: a}) => ({ rightElement: a, extraContent: 1, descriptionId: 1 }),
      TP: () => 'agy-card bg-transparent rounded-xl border border-border overflow-hidden divide-y divide-border',
      VP: () => ({ headerRight: 1, defaultCollapsed: 1, forceExpanded: 1 }),
      dq: ({name: a}) => ({ cls: 'google-symbols', kind: 'Icon', a }),
      k0: ({trigger: a}) => ({ triggerVisible: a, onCollapseComplete: 1, defaultExpanded: 1 }),
      Sy,
      kT: () => ({ ownsHighlight: 1, onHighlightExit: 1, onSearchQueryChange: 1 }),
      lT: () => ({ asChild: 1, openOnHover: 1, closeDelay: 1, attr: "data-no-drag" }),
      mT: () => ({ collisionBoundary: 1, pad: 1, alignOffset: 1, keepMounted: 1 }),
      nT: () => ({ highlighted: 1, selected: 1, action: 1, description: 1, managedHighlight: 1 }),
      HU: s => s.sourceTrajectoryStepInfo?.stepIndex,
      Kc: x => x,
      segmentFn: () => ({ getStepRendererConfig: 1, hasBeenCollapsed: 1, leadingSteps: 1 }),
      menuFn: function m(a,{onRenameClick:b}) { return { b, onRestoreClick: 1, onCreateGroup: 1 }; },
      Proto: { CascadeConfigSchema: {} },
      Wb: x => { const o = Object.create(null); o.$typeName=x.members+'oneof'; return o; },
      IJ: s => { const x = {}; x._dirtyElements=1; x._dirtyLeaves=1; x._parsed=!0; return JSON.parse(s); },
      LN: s => JSON.stringify({ version:1, singleParagraph: s, type:"root" }),
      c4: mdComp
    });
    vm.runInContext(`resolveFn = function(checkpointConfig=void 0){ const x=Kc(Proto.CascadeConfigSchema, checkpointConfig); return { lookupCustomModelInfo: x, customModelInfoOverride: 1 }; };`, ctx);
    vm.runInContext(bindingsSource, ctx);
    return ctx.__agyResolveNativeBindings([]);
  };
  const nativeMd = function c4({ markdown, disableBrowserPreview: d = false, latexFeature = true }) { return { plannerResponse: markdown, d, latexFeature }; };
  const resolvedMd = makeEnvWithMd(nativeMd);
  assert.equal(resolvedMd.names.markdown, 'c4');
  assert.equal(resolvedMd.bindings.markdown, nativeMd);
});

test('overview mounts both progress and overviewQuota in stable order without insertBefore ping-pong', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-ov';
  const children = [];
  let insertCount = 0;
  const syncSiblings = () => {
    for (let i = 0; i < children.length; i++) children[i].nextSibling = children[i + 1] || null;
  };
  const overview = {
    isConnected: true,
    insertBefore(node, before) {
      insertCount++;
      const idx = children.indexOf(node);
      if (idx >= 0) children.splice(idx, 1);
      node.isConnected = true;
      if (before && children.includes(before)) children.splice(children.indexOf(before), 0, node);
      else children.push(node);
      syncSiblings();
    }
  };
  let observerCb = null;
  let scheduled = null;
  p.context.MutationObserver = class {
    constructor(cb) { observerCb = cb; }
    observe() {}
    disconnect() {}
  };
  p.context.setTimeout = cb => { scheduled = cb; return 1; };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = () => ({ Page: () => null, Sidebar: () => null, Progress: () => null, OverviewQuota: () => null, dispose() {} });
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'settings.get') {
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { enabled: true, progress: true, overviewQuota: true }));
      return;
    }
    if (req.method === 'state') {
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { conversationId: 'conv-ov', turns: [], requests: [], progress: { status: 'complete', tasks: [] } }));
      return;
    }
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, {}));
  };
  p.document.querySelector = sel => sel === '[data-testid="overview-panel"]' ? overview : null;
  p.context.__agyInitialSettings = { enabled: true, progress: true, overviewQuota: true };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(children.map(c => c.dataset.agyPowertoolsRoot).join(','), 'progress,overview-quota');
  const stableCount = insertCount;
  // Re-trigger mount cycles multiple times -> zero extra insertBefore mutations
  for (let i = 0; i < 4; i++) {
    observerCb?.([{ target: { closest: () => null } }]);
    scheduled?.();
  }
  assert.equal(insertCount, stableCount);
  p.context.__agyPowertools.dispose();
});

test('startAddAccount awaits active sync and calls accounts.completeAdd, and refreshAccount skips quota.observe on credentialMismatch', async () => {
  const p = page(true);
  let capturedEnv = null;
  let currentEmail = 'alpha@example.com';
  const calls = [];
  let mismatchNextSync = false;
  let pendingIgnoredNextSync = false;
  let quotaRemaining = 0.9;

  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.capabilities = () => ({
    email: currentEmail,
    name: currentEmail.split('@')[0],
    plan: 'Google AI Ultra',
    planId: 'g1-ultra-tier'
  });
  p.context.__agyNativeAdapter.service = () => ({
    retrieveUserQuotaSummary: async () => ({
      response: {
        groups: [{
          displayName: 'Gemini Models',
          buckets: [{ bucketId: 'gemini-5h', window: '5h', remaining: { case: 'remainingFraction', value: quotaRemaining }, resetTime: null }]
        }]
      }
    })
  });
  p.context.__agyNativeAdapter.startAccountLogin = async () => {
    currentEmail = 'beta@example.com';
    return { ok: true, email: currentEmail };
  };
  p.context.__agyPanels = env => {
    capturedEnv = env;
    return { Page: () => null, Sidebar: () => null, AccountSwitcher: () => null, dispose() {} };
  };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    calls.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, multiAccount: true, autoSwitchAccount: true, language: 'zh-CN' });
      } else if (req.method === 'accounts.autoSwitchCandidate') {
        p.context.__agyPowertoolsReceive(req.id, { candidate: { id: 'acct-a', email: 'alpha@example.com', name: 'Alpha' }, cooldownRemainingMs: 0 });
      } else if (req.method === 'accounts.prepareAdd') {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, backedUpId: 'acct-a', prevCredHash: 'HASH_A', prevRefreshHash: 'RF_HASH_A', activeId: 'acct-a', accounts: [{ id: 'acct-a', email: 'alpha@example.com', hasCredential: true }] });
      } else if (req.method === 'accounts.syncActive') {
        if (mismatchNextSync) {
          p.context.__agyPowertoolsReceive(req.id, {
            activeId: 'acct-b',
            accounts: [{ id: 'acct-b', email: 'beta@example.com', hasCredential: true }],
            credentialMismatch: { uiEmail: 'beta@example.com', credentialEmail: 'alpha@example.com' }
          });
        } else if (pendingIgnoredNextSync) {
          p.context.__agyPowertoolsReceive(req.id, {
            activeId: 'acct-b',
            accounts: [
              { id: 'acct-a', email: 'alpha@example.com', hasCredential: true },
              { id: 'acct-b', email: 'beta@example.com', hasCredential: true }
            ],
            pendingSwitchIgnored: true
          });
        } else {
          p.context.__agyPowertoolsReceive(req.id, {
            activeId: 'acct-b',
            accounts: [
              { id: 'acct-a', email: 'alpha@example.com', hasCredential: true },
              { id: 'acct-b', email: 'beta@example.com', hasCredential: true }
            ]
          });
        }
      } else if (req.method === 'accounts.completeAdd') {
        p.context.__agyPowertoolsReceive(req.id, {
          ok: true,
          relaunching: false,
          manualRestartRequired: true,
          account: { id: 'acct-b', email: 'beta@example.com', name: 'beta' },
          activeId: 'acct-b',
          accounts: [
            { id: 'acct-a', email: 'alpha@example.com', hasCredential: true },
            { id: 'acct-b', email: 'beta@example.com', hasCredential: true }
          ]
        });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, multiAccount: true, autoSwitchAccount: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 20));
  assert.ok(capturedEnv);

  // Even when the newly signed-in account has a depleted bucket and autoSwitchAccount is enabled,
  // startAddAccount suppresses auto-switch so it never races with completeAdd / relaunch.
  quotaRemaining = 0;
  const addRes = await capturedEnv.startAddAccount('Backup');
  assert.equal(addRes.ok, true);
  assert.equal(addRes.manualRestartRequired, true);
  assert.equal(calls.some(c => c.method === 'accounts.autoSwitchCandidate'), false);
  assert.equal(p.context.document.querySelector('[data-testid="agy-autoswitch-banner"]'), null);
  quotaRemaining = 0.9;
  const methods = calls.map(c => c.method);
  const prepIdx = methods.indexOf('accounts.prepareAdd');
  const syncIdx = methods.lastIndexOf('accounts.syncActive');
  const completeIdx = methods.indexOf('accounts.completeAdd');
  assert.ok(prepIdx >= 0 && syncIdx > prepIdx && completeIdx > syncIdx, `Expected prepareAdd -> syncActive -> completeAdd, got ${methods.join(',')}`);
  const completeCall = calls[completeIdx];
  assert.equal(completeCall.email, 'beta@example.com');
  assert.equal(completeCall.prevEmail, 'alpha@example.com');
  assert.equal(completeCall.prevCredHash, 'HASH_A');
  assert.equal(completeCall.prevRefreshHash, 'RF_HASH_A');
  assert.equal(completeCall.relaunch, true);

  // P2 #9: when syncActive returns pendingSwitchIgnored, refreshAccount MUST NOT trigger maybeAutoSwitch even when quota is depleted
  quotaRemaining = 0;
  pendingIgnoredNextSync = true;
  await capturedEnv.refreshAccountQuotas('acct-b');
  assert.equal(calls.some(c => c.method === 'accounts.autoSwitchCandidate'), false);
  pendingIgnoredNextSync = false;
  quotaRemaining = 0.9;

  // When syncActive reports credentialMismatch, refreshAccount MUST NOT call quota.observe
  const beforeObserve = calls.filter(c => c.method === 'quota.observe').length;
  mismatchNextSync = true;
  await capturedEnv.refreshAccountQuotas('acct-b');
  const afterObserve = calls.filter(c => c.method === 'quota.observe').length;
  assert.equal(afterObserve, beforeObserve);

  p.context.__agyPowertools.dispose();
});

test('refreshAccount handles out-of-order concurrency, failure retry without 60s lockout, missing buckets, vaultReason preservation, and loadDashboard(true) override', async () => {
  const p = page(true);
  let capturedEnv = null;
  const calls = [];
  const quotaCalls = [];
  let pendingFirstQuota = null;
  let quotaMode = 'stall-first';
  let failSyncActive = false;
  let pendingDashboard = null;
  let stallFirstDashboard = true;

  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.capabilities = () => ({
    email: 'alice@example.com',
    name: 'Alice',
    plan: 'Google AI Ultra',
    planId: 'g1-ultra-tier'
  });
  p.context.__agyNativeAdapter.service = () => ({
    retrieveUserQuotaSummary: opts => {
      quotaCalls.push(opts || {});
      if (quotaMode === 'stall-first') {
        quotaMode = 'fresh-second';
        return new Promise(resolve => { pendingFirstQuota = resolve; });
      }
      if (quotaMode === 'fresh-second') {
        quotaMode = 'normal';
        return Promise.resolve({
          response: {
            groups: [
              { displayName: 'Missing Buckets Group' },
              {
                displayName: 'Gemini Models',
                buckets: [
                  { bucketId: 'g-5h', window: '5h', remaining: { case: 'remainingFraction', value: 0.42 }, resetTime: { seconds: 1800000000n } },
                  { bucketId: 'g-untouched', window: 'weekly', remaining: { case: 'remainingFraction', value: 1 }, resetTime: { seconds: 1800600000n }, description: '' },
                  { bucketId: 'g-off', window: '5h', remaining: { case: 'remainingFraction', value: 0 }, disabled: true }
                ]
              }
            ]
          }
        });
      }
      if (quotaMode === 'fail-once') {
        quotaMode = 'normal';
        return Promise.reject(new Error('network blip'));
      }
      return Promise.resolve({
        response: {
          groups: [{
            displayName: 'Gemini Models',
            buckets: [{ bucketId: 'g-5h', window: '5h', remaining: { case: 'remainingFraction', value: 0.66 }, resetTime: null }]
          }]
        }
      });
    }
  });
  p.context.__agyPanels = env => {
    capturedEnv = env;
    return { Page: () => null, Sidebar: () => null, AccountSwitcher: () => null, dispose() {} };
  };
  const baseAccounts = {
    activeId: 'acct-1',
    vaultSupported: false,
    vaultReason: 'Keyring unavailable in sandbox',
    lastAutoSwitchAtMs: 0,
    accounts: [
      { id: 'acct-1', email: 'alice@example.com', name: 'Alice', hasCredential: true },
      { id: 'acct-2', email: 'bob@example.com', name: 'Bob', hasCredential: true }
    ]
  };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    calls.push(req);
    if (req.method === 'dashboard' && stallFirstDashboard && !req.force) {
      stallFirstDashboard = false;
      pendingDashboard = () => p.context.__agyPowertoolsReceive(req.id, { requests: [{ id: 'stale-dash' }] });
      return;
    }
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, multiAccount: true, composerQuota: true, language: 'zh-CN' });
      } else if (req.method === 'accounts.list' || req.method === 'accounts.rename' || req.method === 'accounts.refreshLocalQuotas') {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, ...baseAccounts });
      } else if (req.method === 'accounts.syncActive') {
        if (failSyncActive) {
          p.context.__agyPowertoolsReceive(req.id, { error: 'syncActive timeout' });
        } else {
          p.context.__agyPowertoolsReceive(req.id, { ...baseAccounts });
        }
      } else if (req.method === 'dashboard') {
        p.context.__agyPowertoolsReceive(req.id, { requests: [{ id: req.force ? 'fresh-dash' : 'normal-dash' }] });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, estimates: [] });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, multiAccount: true, composerQuota: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 20));
  assert.ok(capturedEnv);
  assert.ok(pendingFirstQuota, 'Initial passive refreshAccount should be in-flight');

  // 1. Trigger forced refreshAccountQuotas('acct-1') while passive refresh is still pending
  const refreshPromise = capturedEnv.refreshAccountQuotas('acct-1');
  await refreshPromise;
  // Fresh forced value (0.42) applied; groups sanitized (missing buckets survived, disabled filtered, untouched 100% description:'' stripped)
  assert.equal(p.context.__agyPowertools.account.groups[1].buckets[0].remaining.value, 0.42);
  const lastSync = calls.filter(c => c.method === 'accounts.syncActive').at(-1);
  assert.equal(lastSync.snapshot.groups.length, 2);
  assert.deepEqual(lastSync.snapshot.groups[0].buckets, []);
  assert.equal(lastSync.snapshot.groups[1].buckets.length, 2);
  assert.equal(lastSync.snapshot.groups[1].buckets[1].resetTimeMs, null);
  // Active-target refresh MUST pass accountId: '' to accounts.refreshLocalQuotas so inactive windows update too
  const lastLocal = calls.filter(c => c.method === 'accounts.refreshLocalQuotas').at(-1);
  assert.equal(lastLocal.accountId, '');

  // Now resolve the stale first passive request with 0.99 -> MUST NOT overwrite 0.42!
  pendingFirstQuota({
    response: {
      groups: [{ displayName: 'Gemini Models', buckets: [{ bucketId: 'g-5h', window: '5h', remaining: { case: 'remainingFraction', value: 0.99 }, resetTime: null }] }]
    }
  });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(p.context.__agyPowertools.account.groups[1].buckets[0].remaining.value, 0.42);

  // 2. 'live-current' also resolves as active refresh and passes accountId: '' to refreshLocalQuotas
  await capturedEnv.refreshAccountQuotas('live-current');
  assert.equal(calls.filter(c => c.method === 'accounts.refreshLocalQuotas').at(-1).accountId, '');

  // 3. vaultReason is preserved across renameAccount and refreshAccountQuotas
  await capturedEnv.renameAccount('acct-1', 'Work');
  assert.equal(p.context.__agyPowertools.accounts.vaultReason, 'Keyring unavailable in sandbox');

  // 4. Failed retrieveUserQuotaSummary propagates error without locking out immediate retry, and syncActive error rejects refreshAccountQuotas
  quotaMode = 'fail-once';
  await assert.rejects(() => capturedEnv.refreshAccountQuotas('acct-1'), /network blip/);
  await capturedEnv.refreshAccountQuotas('acct-1');
  assert.equal(p.context.__agyPowertools.account.groups[0].buckets[0].remaining.value, 0.66);

  failSyncActive = true;
  await assert.rejects(() => capturedEnv.refreshAccountQuotas('acct-1'), /syncActive timeout/);
  failSyncActive = false;

  // 5. loadDashboard(true) while loadDashboard(false) is in-flight MUST NOT be swallowed, and stale dashboard(false) MUST NOT overwrite dashboard(true)
  const passiveDash = capturedEnv.loadDashboard(false);
  const forcedDash = capturedEnv.loadDashboard(true);
  await forcedDash;
  assert.equal(p.context.__agyPowertools.dashboard.requests[0].id, 'fresh-dash');
  pendingDashboard();
  await passiveDash;
  assert.equal(p.context.__agyPowertools.dashboard.requests[0].id, 'fresh-dash');
  assert.ok(quotaCalls.some(c => c.forceRefresh === true));

  p.context.__agyPowertools.dispose();
});

async function quotaRefreshHarness(t, settings = {}) {
  const p = page(true);
  p.context.location.pathname = '/c/conv-turn';
  const intervalCbs = [];
  p.context.setInterval = (cb, ms) => { intervalCbs.push({ cb, ms }); return intervalCbs.length; };
  let env;
  let execState = { conversationId: 'conv-turn', status: 2 };
  let remainingFraction = 0.5;
  let quickPanelOpen = false;
  let pendingSwitch = false;
  let manualSwitch = false;
  const quotaCalls = [];
  const accountCalls = [];
  let fakeNow = 1_795_600_000_000;
  const options = { enabled: true, ...settings };
  const accounts = { activeId: 'acct-a', accounts: [{ id: 'acct-a', email: 'alice@example.com' }] };
  p.context.Date = class extends Date {
    static now() { return fakeNow; }
  };
  const querySelector = p.document.querySelector.bind(p.document);
  p.document.querySelector = selector => selector === '[data-testid="agy-titlebar-quick-trigger"][aria-expanded="true"]'
    ? (quickPanelOpen ? {} : null)
    : querySelector(selector);
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = value => { env = value; return { Page: () => null, dispose() {} }; };
  p.context.__agyNativeAdapter.executionState = () => execState;
  p.context.__agyNativeAdapter.capabilities = () => ({ email: 'alice@example.com', name: 'Alice' });
  p.context.__agyNativeAdapter.service = () => ({
    retrieveUserQuotaSummary: opts => {
      quotaCalls.push({ ...opts });
      return Promise.resolve({ response: { groups: [{ displayName: 'Gemini Models', buckets: [{ remainingFraction }] }] } });
    }
  });
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, options);
      else if (req.method === 'settings.set') p.context.__agyPowertoolsReceive(req.id, Object.assign(options, req.settings));
      else if (req.method === 'state') p.context.__agyPowertoolsReceive(req.id, { conversationId: 'conv-turn', turns: [], requests: [] });
      else if (req.method === 'accounts.list' || req.method === 'accounts.refreshLocalQuotas') p.context.__agyPowertoolsReceive(req.id, { ...accounts, switchPending: pendingSwitch });
      else if (req.method === 'accounts.syncActive') {
        accountCalls.push(req.snapshot);
        const manualSwitchConfirmed = pendingSwitch && manualSwitch;
        pendingSwitch = false;
        p.context.__agyPowertoolsReceive(req.id, { ...accounts, canRecordQuota: true, confirmedQuotaEmail: 'alice@example.com', manualSwitchConfirmed });
      }
      else p.context.__agyPowertoolsReceive(req.id, { ok: true });
    });
  };
  p.context.__agyInitialSettings = options;
  vm.runInContext(source, p.context);
  t.after(() => p.context.__agyPowertools.dispose());
  const flush = () => new Promise(resolve => setImmediate(resolve));
  await flush();
  return {
    env, quotaCalls, accountCalls, flush,
    advance: ms => { fakeNow += ms; },
    tick: async (ms = 0, running = execState.status === 2) => {
      fakeNow += ms;
      execState = { conversationId: 'conv-turn', status: running ? 2 : 1, notFullyIdle: false };
      intervalCbs.find(interval => interval.ms === 2000).cb();
      await flush();
    },
    openManagement: open => { p.context.location.pathname = open ? '/powertools' : '/c/conv-turn'; },
    openQuickPanel: open => { quickPanelOpen = open; },
    setQuota: fraction => { remainingFraction = fraction; },
    startSwitch: async manual => { pendingSwitch = true; manualSwitch = manual; await env.loadAccounts(); }
  };
}

test('periodic and turn-finish quota sync read the cache with a 15-second turn-finish gap', async t => {
  const quota = await quotaRefreshHarness(t, { composerQuota: true });
  assert.deepEqual(quota.quotaCalls, [{}]);
  await quota.tick(14_999, false);
  assert.deepEqual(quota.quotaCalls, [{}]);
  await quota.tick(0, true);
  await quota.tick(1, false);
  assert.deepEqual(quota.quotaCalls, [{}, {}]);
  await quota.tick(180_000);
  assert.deepEqual(quota.quotaCalls, [{}, {}, {}]);
});

test('idle quota polling starts and stops with management and QuickPopover visibility', async t => {
  const quota = await quotaRefreshHarness(t, { multiAccount: true, titlebarQuickPanel: true });
  await quota.tick(180_000, false);
  assert.deepEqual(quota.quotaCalls, []);
  quota.openManagement(true);
  await quota.tick();
  assert.deepEqual(quota.quotaCalls, [{}]);
  quota.openManagement(false);
  await quota.tick(60_000);
  assert.deepEqual(quota.quotaCalls, [{}]);
  quota.openQuickPanel(true);
  await quota.tick();
  assert.deepEqual(quota.quotaCalls, [{}, {}]);
  quota.openQuickPanel(false);
  await quota.tick(60_000);
  assert.deepEqual(quota.quotaCalls, [{}, {}]);
});

test('dashboard loads read the cache and manual quota refreshes share a 30-second cooldown', async t => {
  const quota = await quotaRefreshHarness(t);
  await quota.env.loadDashboard(false);
  await quota.flush();
  quota.advance(180_000);
  await quota.env.loadDashboard(false);
  await quota.flush();
  assert.deepEqual(quota.quotaCalls, [{}, {}]);
  await quota.env.loadDashboard(true);
  await quota.flush();
  await quota.env.refreshAccountQuotas();
  quota.advance(29_999);
  await quota.env.loadDashboard(true);
  await quota.flush();
  quota.advance(1);
  await quota.env.loadDashboard(true);
  await quota.flush();
  assert.deepEqual(quota.quotaCalls, [{}, {}, { forceRefresh: true }, {}, {}, { forceRefresh: true }]);
});

test('confirmed manual account switch forces quota refresh during the manual cooldown', async t => {
  const quota = await quotaRefreshHarness(t, { multiAccount: true });
  await quota.env.refreshAccountQuotas();
  await quota.startSwitch(false);
  await quota.tick(2500);
  assert.deepEqual(quota.quotaCalls, [{ forceRefresh: true }]);
  await quota.startSwitch(true);
  await quota.tick(2500);
  assert.equal(quota.accountCalls.at(-2).groups, undefined, 'confirm identity before querying quota');
  assert.deepEqual(quota.quotaCalls, [{ forceRefresh: true }, { forceRefresh: true }]);
  await quota.env.refreshAccountQuotas();
  assert.deepEqual(quota.quotaCalls.at(-1), {});
});

test('enabling multi-account syncs quota once and usage sync only reloads dashboard data', async t => {
  const quota = await quotaRefreshHarness(t);
  await quota.env.change({ syncEnabled: true });
  await quota.env.runUsageSync();
  await quota.flush();
  assert.deepEqual(quota.quotaCalls, []);
  await quota.env.change({ multiAccount: true });
  await quota.flush();
  assert.deepEqual(quota.quotaCalls, [{ forceRefresh: true }]);
  await quota.tick(180_000, false);
  assert.deepEqual(quota.quotaCalls, [{ forceRefresh: true }]);
});

test('auto-switch verification requires near depletion and waits five minutes between forced requests', async t => {
  const quota = await quotaRefreshHarness(t, { multiAccount: true, autoSwitchAccount: true });
  quota.setQuota(0.05);
  await quota.tick(15_000, false);
  assert.deepEqual(quota.quotaCalls, [{}, {}]);
  await quota.tick(0, true);
  await quota.tick(0, false);
  assert.deepEqual(quota.quotaCalls, [{}, {}, { forceRefresh: true }]);
  await quota.tick(60_000, true);
  assert.deepEqual(quota.quotaCalls.at(-1), {});
  await quota.tick(239_999, false);
  assert.deepEqual(quota.quotaCalls.at(-1), {});
  await quota.tick(0, true);
  await quota.tick(1, false);
  assert.deepEqual(quota.quotaCalls, [{}, {}, { forceRefresh: true }, {}, {}, { forceRefresh: true }]);
});

test('userBubbleStrength updates CSS variables and readable foreground contrast, and worked-for merges split/sibling triggers without duplicates or middle dots', async () => {
  const p = page(true);
  const styleProps = new Map();
  p.document.documentElement.style = {
    setProperty: (k, v) => styleProps.set(k, v),
    removeProperty: k => styleProps.delete(k)
  };
  const renderedCompletions = [];
  p.context.React = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }) };
  p.context.HU = m => m?.index;
  p.context.ReactDOM = {
    createRoot: mount => ({
      render(el) {
        if (mount.dataset?.agyPowertoolsRoot === 'completion') renderedCompletions.push(el);
      },
      unmount() {}
    })
  };
  p.context.location.pathname = '/c/conv-worked';

  // Build a turn where native worked-for button lives in the enclosing turn scope (not inside agent-response)
  // and has split spans: "Worked for 8m 28s" + "<dot> 4 updates"
  const mainSpan = { isConnected: true, textContent: 'Worked for 8m 28s', contains: () => false };
  const updSpan = { isConnected: true, textContent: '\u00b7 4 updates', contains: () => false };
  const attrs = new Map();
  const workedBtn = {
    isConnected: true,
    get textContent() { return `${mainSpan.textContent} ${updSpan.textContent}`; },
    closest: () => null,
    querySelectorAll: sel => sel === 'span' ? [mainSpan, updSpan] : [],
    getAttribute: k => attrs.get(k) ?? null,
    setAttribute: (k, v) => attrs.set(k, v),
    removeAttribute: k => attrs.delete(k)
  };
  const response = {
    isConnected: true,
    firstChild: null,
    children: [],
    insertBefore(child) { child.isConnected = true; this.children.unshift(child); },
    closest: sel => sel === '[data-turn-content]' ? turnScopeEl : null,
    querySelector: () => null,
    querySelectorAll: () => []
  };
  const turnScopeEl = {
    querySelector: () => null,
    querySelectorAll: sel => sel === 'button,[role="button"]' ? [workedBtn] : []
  };
  p.document.querySelectorAll = sel => sel === '[data-testid="agent-response"]' ? [response] : [];
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.onEditChange = () => () => {};
  p.context.__agyNativeAdapter.fiber = () => ({ memoizedProps: { container: { steps: [{ step: { case: 'userInput' }, metadata: { index: 0 } }] } }, return: null });
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, {
          enabled: true, timing: true, userBubbleTint: true,
          userBubblePreset: 'custom', userBubbleColor: '#173E76', userBubbleStrength: 100, language: 'zh-CN'
        });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, {
          conversationId: 'conv-worked',
          turns: [{ turnNumber: 1, stepIndexStart: 0, stepIndexEnd: 5, status: 'complete', completedAtIso: '2026-11-24T00:00:00Z', durationMs: 508000, toolCalls: [] }],
          requests: []
        });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = {
    enabled: true, timing: true, userBubbleTint: true,
    userBubblePreset: 'custom', userBubbleColor: '#173E76', userBubbleStrength: 100, language: 'zh-CN'
  };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 30));

  // Verify Issue #27 solid tint + readable contrast foreground
  assert.equal(styleProps.get('--agy-bubble-tint'), '#173E76');
  assert.equal(styleProps.get('--agy-bubble-bg'), '100%');
  assert.equal(styleProps.get('--agy-bubble-border'), '100%');
  assert.equal(styleProps.get('--agy-bubble-fg'), '#ffffff');
  assert.equal(p.document.documentElement.hasAttribute('data-agy-bubble-fg'), true);

  // Verify Issue #29 in-place merge without duplicate row or middle dots
  assert.equal(mainSpan.textContent, '用时 8分28秒 4 条进度');
  assert.equal(mainSpan.textContent.includes('\u00b7'), false);
  assert.equal(updSpan.textContent, '');
  assert.equal(attrs.get('data-tooltip-id'), 'agy-completed-conv-worked-1');
  assert.ok(renderedCompletions.length >= 1);
  const findTooltipOnly = node => {
    if (!node || typeof node !== 'object') return undefined;
    if (node.props && 'tooltipOnly' in node.props) return node.props.tooltipOnly;
    for (const c of Array.isArray(node.children) ? node.children : [node.children]) {
      const hit = findTooltipOnly(c);
      if (hit !== undefined) return hit;
    }
    return undefined;
  };
  assert.equal(findTooltipOnly(renderedCompletions.at(-1)), true);

  // Verify Issue #25 CSS prevents OverviewQuota wrapping
  const panelsSrc = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  assert.ok(panelsSrc.includes('grid-auto-columns:72px'));
  assert.ok(panelsSrc.includes('width:72px;height:21px;padding:0 6px;border-radius:6px;font-size:11px;white-space:nowrap'));

  // Dispose restores both split worked-for spans and clears bubble CSS vars
  p.context.__agyPowertools.dispose();
  assert.equal(mainSpan.textContent, 'Worked for 8m 28s');
  assert.equal(updSpan.textContent, '\u00b7 4 updates');
  assert.equal(attrs.has('data-tooltip-id'), false);
  assert.equal(styleProps.has('--agy-bubble-bg'), false);
  assert.equal(styleProps.has('--agy-bubble-fg'), false);
});

test('titlebarQuickPanel mounts left of titlebar-more-actions, falls back to overview/aux toggles, and unmounts when disabled', async () => {
  const makeTitlebarEnv = (selectors) => {
    const p = page(true);
    const mounts = [];
    let unmounted = 0;
    const parent = {
      children: [],
      insertBefore(node, before) {
        const idx = this.children.indexOf(node);
        if (idx >= 0) this.children.splice(idx, 1);
        node.isConnected = true;
        if (before && this.children.includes(before)) this.children.splice(this.children.indexOf(before), 0, node);
        else this.children.push(node);
        for (let i = 0; i < this.children.length; i++) this.children[i].nextSibling = this.children[i + 1] || null;
        mounts.push({ node, before });
      }
    };
    const anchors = {};
    for (const key of ['more', 'overview', 'aux']) {
      anchors[key] = { id: key, isConnected: true, parentElement: parent, nextSibling: null };
      if (selectors[key]) parent.children.push(anchors[key]);
    }
    for (let i = 0; i < parent.children.length; i++) parent.children[i].nextSibling = parent.children[i + 1] || null;
    p.context.ReactDOM = { createRoot() { return { render() {}, unmount() { unmounted++; } }; } };
    p.context.__agyNativeAdapter.installPage = () => true;
    let capturedEnv = null;
    p.context.__agyPanels = env => {
      capturedEnv = env;
      return { Page: () => null, Sidebar: () => null, QuickPopover: () => null, dispose() {} };
    };
    p.document.querySelector = sel => {
      if (sel === '[data-testid="titlebar-more-actions"]' && selectors.more) return anchors.more;
      if (sel === '[data-testid="toggle-overview-panel"]' && selectors.overview) return anchors.overview;
      if (sel === '[data-testid="toggle-aux-sidebar"]' && selectors.aux) return anchors.aux;
      return null;
    };
    return { p, mounts, anchors, parent, getUnmounted: () => unmounted, getEnv: () => capturedEnv };
  };

  const primary = makeTitlebarEnv({ more: true, overview: true, aux: true });
  let currentSettings = { enabled: true, titlebarQuickPanel: true };
  primary.p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.set') {
        currentSettings = { ...currentSettings, ...req.settings };
        primary.p.context.__agyPowertoolsReceive(req.id, currentSettings);
      } else if (req.method === 'settings.get') {
        primary.p.context.__agyPowertoolsReceive(req.id, currentSettings);
      } else {
        primary.p.context.__agyPowertoolsReceive(req.id, {});
      }
    });
  };
  primary.p.context.__agyInitialSettings = { enabled: true, titlebarQuickPanel: true };
  vm.runInContext(source, primary.p.context);
  assert.equal(primary.mounts.length, 1);
  assert.equal(primary.mounts[0].node.dataset.agyPowertoolsRoot, 'titlebar-quick');
  assert.equal(primary.mounts[0].before, primary.anchors.more);

  await primary.getEnv().change({ titlebarQuickPanel: false });
  assert.equal(primary.getUnmounted(), 1);
  primary.p.context.__agyPowertools.dispose();

  const fallback = makeTitlebarEnv({ more: false, overview: false, aux: true });
  fallback.p.context.__agyInitialSettings = { enabled: true, titlebarQuickPanel: true };
  vm.runInContext(source, fallback.p.context);
  assert.equal(fallback.mounts.length, 1);
  assert.equal(fallback.mounts[0].before, fallback.anchors.aux);
  fallback.p.context.__agyPowertools.dispose();
});

test('composerWorkingBeam cross-fades with ComposerQuotaHalo when active and stays idle/unmounted cleanly', async () => {
  const p = page(true);
  const renderedTrees = [];
  let unmounted = 0;
  const card = {
    children: [],
    isConnected: true,
    firstChild: null,
    getBoundingClientRect() { return { width: 640, height: 104 }; },
    insertBefore(node, before) {
      const idx = this.children.indexOf(node);
      if (idx >= 0) this.children.splice(idx, 1);
      node.isConnected = true;
      if (before && this.children.includes(before)) this.children.splice(this.children.indexOf(before), 0, node);
      else this.children.push(node);
      this.firstChild = this.children[0] || null;
      for (let i = 0; i < this.children.length; i++) this.children[i].nextSibling = this.children[i + 1] || null;
    }
  };
  const model = {
    isConnected: true,
    textContent: 'Gemini 4 Neon',
    parentElement: { children: [], insertBefore() {} },
    nextSibling: null,
    closest: sel => sel === '.surface-composer-card' ? card : null
  };
  p.context.getComputedStyle = el => el === card ? { borderRadius: '20px', display: 'flex' } : { display: 'flex', color: 'rgb(66, 133, 244)' };
  p.context.React.createElement = (type, props, ...children) => ({ type, props: props || {}, children });
  p.context.React.Fragment = 'fragment';
  p.context.React.useRef = init => ({ current: init });
  p.context.React.useId = () => ':r1:';
  p.context.React.useState = init => [typeof init === 'function' ? init() : init, () => {}];
  p.context.React.useEffect = fn => { fn(); };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(tree) {
          if (mount.dataset?.agyPowertoolsRoot === 'quota-halo') renderedTrees.push(tree);
        },
        unmount() { if (mount.dataset?.agyPowertoolsRoot === 'quota-halo') unmounted++; }
      };
    }
  };
  p.document.querySelectorAll = sel => sel === '[data-testid="model-selector-trigger"]' ? [model] : [];
  let execStatus = 1;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-beam-1';
  p.context.__agyNativeAdapter.executionState = cid => cid === 'conv-beam-1' ? { conversationId: cid, status: execStatus, notFullyIdle: false } : null;
  p.context.__agyNativeAdapter.service = () => ({
    retrieveUserQuotaSummary: async () => ({
      response: { groups: [{ displayName: 'Gemini Models', buckets: [{ bucketId: 'g-5h', window: '5h', remainingFraction: 0.72 }] }] }
    })
  });
  let currentSettings = { enabled: true, composerQuotaHalo: true, composerWorkingBeam: true, composerWorkingBeamPalette: 'aurora' };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.set') {
        currentSettings = { ...currentSettings, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, currentSettings);
      } else if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, currentSettings);
      } else {
        p.context.__agyPowertoolsReceive(req.id, {});
      }
    });
  };
  let capturedPanelsEnv = null;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = env => {
    capturedPanelsEnv = env;
    return { Page: () => null, Sidebar: () => null, dispose() {} };
  };
  p.context.__agyInitialSettings = { ...currentSettings };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 30));

  const renderNode = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(renderNode);
    if (typeof node.type === 'function') {
      const states = [];
      let idx = 0;
      const prevState = p.context.React.useState;
      const prevEffect = p.context.React.useEffect;
      p.context.React.useState = init => {
        const i = idx++;
        if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
        return [states[i], v => { states[i] = typeof v === 'function' ? v(states[i]) : v; }];
      };
      p.context.React.useEffect = fn => { fn(); };
      try {
        let out = node.type({ ...node.props, children: node.children });
        idx = 0;
        p.context.React.useEffect = () => {};
        out = node.type({ ...node.props, children: node.children });
        return renderNode(out);
      } finally {
        p.context.React.useState = prevState;
        p.context.React.useEffect = prevEffect;
      }
    }
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(renderNode) };
  };
  const findById = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const x of node) { const r = findById(x, id); if (r) return r; } return null; }
    if (node.props?.['data-testid'] === id) return node;
    return findById(node.children, id);
  };

  assert.ok(renderedTrees.length >= 1);
  // 1. Idle state: quota halo full brightness (not dimmed), working beam inactive
  const idleTree = renderNode(renderedTrees.at(-1));
  const idleQuota = findById(idleTree, 'agy-composer-quota-halo');
  const idleBeam = findById(idleTree, 'agy-composer-working-beam');
  assert.ok(idleQuota);
  assert.equal(idleQuota.props['data-dimmed'], undefined);
  assert.ok(idleBeam);
  assert.equal(idleBeam.props['data-active'], 'false');
  assert.equal(idleBeam.props['data-palette'], 'aurora');

  // 2. Preview toggle forces beam active and completely hides quota halo even while idle
  assert.equal(source.includes('.agy-quota-halo-svg[data-dimmed=true]{opacity:0}'), true);
  capturedPanelsEnv.setBeamPreview(true);
  const previewTree = renderNode(renderedTrees.at(-1));
  assert.equal(findById(previewTree, 'agy-composer-quota-halo').props['data-dimmed'], 'true');
  assert.equal(findById(previewTree, 'agy-composer-working-beam').props['data-active'], 'true');
  capturedPanelsEnv.setBeamPreview(false);
  assert.equal(findById(renderNode(renderedTrees.at(-1)), 'agy-composer-working-beam').props['data-active'], 'false');

  // 3. Running state: Plan A cross-fade hides quota halo and activates beam
  execStatus = 2;
  const activeTree = renderNode(renderedTrees.at(-1));
  const activeQuota = findById(activeTree, 'agy-composer-quota-halo');
  const activeBeam = findById(activeTree, 'agy-composer-working-beam');
  assert.equal(activeQuota.props['data-dimmed'], 'true');
  assert.equal(activeBeam.props['data-active'], 'true');
  assert.equal(activeBeam.props['data-speed'], '100');

  // 4. Issue #127 Part A: composerWorkingBeamSpeed updates live via haloSig and SVG fallback uses --agy-beam-speed CSS var
  const beforeSpeedRenders = renderedTrees.length;
  await capturedPanelsEnv.change({ composerWorkingBeamSpeed: 175 });
  assert.ok(renderedTrees.length > beforeSpeedRenders, 'haloSig must re-render when composerWorkingBeamSpeed changes');
  assert.equal(findById(renderNode(renderedTrees.at(-1)), 'agy-composer-working-beam').props['data-speed'], '175');
  assert.match(source, /\.agy-beam-fallback-arc\{animation:agy-beam-dash calc\(2\.8s \/ var\(--agy-beam-speed,1\)\) linear infinite\}/);

  p.context.__agyPowertools.dispose();
  assert.ok(unmounted >= 1);
});

test('SSH command paste observes setting changes without reinstalling its listener', async () => {
  const p = page(true);
  const settings = { enabled: true };
  p.context.__agyInitialSettings = settings;
  let change, enabled, installs = 0;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = env => { change = env.change; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.installSshCommandPaste = (_document, options) => { enabled = options.enabled; installs++; };
  p.context.__agyPowertoolsHost = raw => {
    const { id, method, settings: patch } = JSON.parse(raw);
    if (method === 'settings.set') Object.assign(settings, patch);
    queueMicrotask(() => p.context.__agyPowertoolsReceive?.(id, { ...settings }));
  };
  vm.runInContext(source, p.context);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(enabled(), true);
  await change({ sshCommandPaste: false });
  assert.equal(enabled(), false);
  await change({ sshCommandPaste: true });
  assert.equal(enabled(), true);
  assert.equal(installs, 1);
  p.context.__agyPowertools.dispose();
});

test('sidebar folder drop observes setting changes, checks local Electron support, excludes SSH windows, and initializes global toast via sidebar', async () => {
  const p = page(true);
  const settings = { enabled: true };
  p.context.__agyInitialSettings = settings;
  let change, dropOpts, installs = 0;
  const createProjectCalls = [];
  p.context.electronNative = { getPathForFile: f => f?.mockPath || '' };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.createProjectsFromDroppedEntries = (entries, opts) => {
    createProjectCalls.push({ entries, opts });
    return { created: entries, existing: [], skippedFiles: 0, pinned: Boolean(opts?.pin) };
  };
  p.context.__agyPanels = env => { change = env.change; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.installSidebarFolderDrop = (_document, opts) => { dropOpts = opts; installs++; };
  p.context.__agyPowertoolsHost = raw => {
    const { id, method, settings: patch } = JSON.parse(raw);
    if (method === 'settings.set') Object.assign(settings, patch);
    queueMicrotask(() => p.context.__agyPowertoolsReceive?.(id, { ...settings }));
  };
  vm.runInContext(source, p.context);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(installs, 1);
  assert.equal(dropOpts.enabled(), true);
  assert.equal(dropOpts.pinProject(), false);
  assert.equal(dropOpts.isSupported(), true);
  assert.equal(dropOpts.getPathForFile({ mockPath: '/fixtures/team/app' }), '/fixtures/team/app');
  await change({ sidebarFolderDropPin: true });
  assert.equal(dropOpts.pinProject(), true);
  dropOpts.createProjects([{ path: '/fixtures/team/app' }], { pin: true });
  assert.deepEqual(createProjectCalls.at(-1)?.opts, { pin: true });
  const styleNode = p.nodes.find(n => 'agyDensityStyle' in (n.dataset || {}));
  assert.match(styleNode?.textContent || '', /@keyframes agy-project-drop-highlight/);
  assert.match(styleNode?.textContent || '', /\[data-agy-project-highlight="true"\]/);
  await change({ sidebarFolderDrop: false });
  assert.equal(dropOpts.enabled(), false);
  await change({ sidebarFolderDrop: true });
  assert.equal(dropOpts.enabled(), true);
  p.context.sshRemote = { kind: 'ssh' };
  assert.equal(dropOpts.isSupported(), false);
  p.context.sshRemote = { kind: 'local' };
  assert.equal(dropOpts.isSupported(), true);
  delete p.context.electronNative;
  assert.equal(dropOpts.isSupported(), false);
  p.context.__agyPowertools.dispose();

  // Verify SidebarEntry initializes global toast even without a mounted conversation composer
  const pToast = page(true);
  const toasts = [];
  const custLink = { isConnected: true, nextSibling: null, parentElement: { insertBefore(n) { n.isConnected = true; } } };
  pToast.document.querySelector = sel => sel === 'a[href="/customizations"]' ? custLink : null;
  pToast.context.electronNative = { getPathForFile: f => f?.mockPath || '' };
  pToast.context.React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useEffect: fn => { fn(); }
  };
  pToast.context.ReactDOM = {
    createRoot: () => ({
      render(tree) {
        if (typeof tree?.type === 'function') tree.type(tree.props || {});
      },
      unmount() {}
    })
  };
  pToast.context.um = () => payload => toasts.push(payload);
  let sidebarDropOpts;
  pToast.context.installSidebarFolderDrop = (_document, opts) => { sidebarDropOpts = opts; };
  pToast.context.__agyNativeAdapter.wrap = el => el;
  pToast.context.__agyNativeAdapter.installPage = () => true;
  pToast.context.__agyPanels = () => ({ Page: () => null, Sidebar: () => null, dispose() {} });
  pToast.context.__agyInitialSettings = { enabled: true };
  vm.runInContext(source, pToast.context);
  sidebarDropOpts.notify({ title: 'Project created', message: 'demo' });
  assert.deepEqual(toasts, [{ title: 'Project created', message: 'demo' }]);
  pToast.context.__agyPowertools.dispose();
});

test('long-conversation mount skips redundant document style writes, skips unchanged root renders, and defers during IME/touch', async () => {
  const p = page(true);
  let styleWrites = 0;
  const styleProps = new Map();
  p.document.documentElement.style = {
    setProperty(k, v) { styleWrites++; styleProps.set(k, v); },
    removeProperty(k) { styleProps.delete(k); }
  };
  let renderCount = 0;
  const userActions = { children: [], isConnected: true, insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const userStep = { isConnected: true, querySelector: sel => sel === '[data-testid="user-message-actions"]' ? userActions : null };
  p.document.querySelectorAll = sel => sel === '[data-testid="user-input-step"]' ? [userStep] : [];
  p.context.location.pathname = '/c/conv-perf-1';
  p.context.ReactDOM = { createRoot() { return { render() { renderCount++; }, unmount() {} }; } };
  let observerCb = null;
  p.context.MutationObserver = class {
    constructor(cb) { observerCb = cb; }
    observe() {}
    disconnect() {}
  };
  const timers = [];
  p.context.setTimeout = (fn, delay) => { const entry = { fn, delay, cleared: false }; timers.push(entry); return entry; };
  p.context.clearTimeout = entry => { if (entry) entry.cleared = true; };
  p.context.__agyInitialSettings = { enabled: true, userBubbleTint: true, userBubblePreset: 'ocean', userBubbleStrength: 40, messageEdit: true };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, p.context.__agyInitialSettings);
      else if (req.method === 'state') p.context.__agyPowertoolsReceive(req.id, { conversationId: 'conv-perf-1', turns: [{ turnNumber: 1, status: 'complete' }], contextWindow: {} });
      else p.context.__agyPowertoolsReceive(req.id, {});
    });
  };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  const writesAfterBoot = styleWrites;
  const rendersAfterBoot = renderCount;
  assert.ok(writesAfterBoot > 0);
  assert.ok(rendersAfterBoot >= 1);

  // Mutations inside [contenteditable], [data-markdown-root], or [data-agy-ext-root] (plus direct [data-agy-ext-root] childList nodes) should be ignored completely
  const timersBefore = timers.length;
  observerCb([{ target: { closest: sel => sel.includes('[contenteditable]') ? {} : null } }]);
  observerCb([{ target: { closest: sel => sel.includes('[data-markdown-root]') ? {} : null } }]);
  observerCb([{ target: { closest: sel => sel.includes('[data-agy-ext-root]') ? {} : null } }]);
  observerCb([{ type: 'childList', target: { closest: () => null }, addedNodes: [{ nodeType: 1, matches: sel => sel.includes('[data-agy-ext-root]') }], removedNodes: [] }]);
  observerCb([{ type: 'childList', target: { closest: () => null }, addedNodes: [], removedNodes: [{ nodeType: 1, matches: sel => sel.includes('[data-agy-ext-root]') }] }]);
  assert.equal(timers.length, timersBefore);

  // During active IME composition, non-ignored mutations defer mount until compositionend
  const compStart = p.callbacks.get('compositionstart')?.[0];
  const compEnd = p.callbacks.get('compositionend')?.[0];
  assert.ok(compStart && compEnd);
  compStart();
  observerCb([{ target: { closest: () => null } }]);
  assert.equal(timers.length, timersBefore);
  compEnd();
  assert.ok(timers.length > timersBefore);
  // Running the deferred mount should do ZERO redundant style writes and ZERO redundant MessageEdit renders
  const lastTimer = timers.at(-1);
  lastTimer.fn();
  assert.equal(styleWrites, writesAfterBoot);
  assert.equal(renderCount, rendersAfterBoot);
  p.context.__agyPowertools.dispose();
});

test('loadDashboard returns local dashboard immediately without blocking on slow remote quota RPC', async () => {
  const p = page(true);
  let capturedEnv = null;
  let resolveQuota = null;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.service = () => ({
    retrieveUserQuotaSummary: () => new Promise(resolve => { resolveQuota = resolve; })
  });
  p.context.__agyPanels = env => {
    capturedEnv = env;
    return { Page: () => null, Sidebar: () => null, dispose() {} };
  };
  p.context.__agyInitialSettings = { enabled: true };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'dashboard') {
        p.context.__agyPowertoolsReceive(req.id, { requests: [{ id: 'local-fast-1' }], errors: [] });
      } else {
        p.context.__agyPowertoolsReceive(req.id, req.method === 'settings.get' ? { enabled: true } : {});
      }
    });
  };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  const data = await capturedEnv.loadDashboard(true);
  assert.equal(data.requests[0].id, 'local-fast-1');
  assert.equal(p.context.__agyPowertools.dashboard.requests[0].id, 'local-fast-1');
  resolveQuota?.({ response: { groups: [] } });
  p.context.__agyPowertools.dispose();
});

test('theme-adaptive delegated tooltip lazily mounts, adapts to light/dark CSS, clamps viewport, and cleans up on dispose', () => {
  const listeners = new Map();
  const timers = [];
  const created = [];
  const makeEl = tag => {
    const attrs = new Map();
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: '',
      className: '',
      textContent: '',
      dataset: {},
      style: {},
      children: [],
      isConnected: false,
      offsetWidth: 260,
      offsetHeight: 64,
      append(...items) { for (const c of items) { c.isConnected = true; this.children.push(c); } },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      removeAttribute(k) { attrs.delete(k); },
      getBoundingClientRect() { return { left: 0, top: 0, width: this.offsetWidth, height: this.offsetHeight }; },
      remove() { this.isConnected = false; }
    };
    return el;
  };
  const body = makeEl('body'); body.isConnected = true;
  const head = makeEl('head'); head.isConnected = true;
  const docAttrs = new Set();
  const doc = {
    readyState: 'complete',
    head,
    body,
    documentElement: {
      clientWidth: 1000,
      clientHeight: 700,
      toggleAttribute(name, force) { if (force === undefined ? !docAttrs.has(name) : force) docAttrs.add(name); else docAttrs.delete(name); },
      removeAttribute(name) { docAttrs.delete(name); },
      hasAttribute(name) { return docAttrs.has(name); }
    },
    createElement(tag) { const el = makeEl(tag); created.push(el); return el; },
    addEventListener(type, fn, opts) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
      opts?.signal?.addEventListener?.('abort', () => {
        const list = listeners.get(type) || [];
        const idx = list.indexOf(fn);
        if (idx >= 0) list.splice(idx, 1);
      }, { once: true });
    },
    querySelectorAll() { return []; },
    querySelector() { return null; }
  };
  const fire = (type, evt) => { for (const fn of [...(listeners.get(type) || [])]) fn(evt); };
  let nextTid = 1;
  const ctx = vm.createContext({
    document: doc,
    location: { pathname: '/' },
    innerWidth: 1000,
    innerHeight: 700,
    AbortController,
    React: { createElement() { return {}; } },
    ReactDOM: { createRoot() { throw new Error('No DOM roots expected'); } },
    HC() {},
    __agyNativeAdapter: { wrap() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1,
    clearInterval() {},
    setTimeout: (fn, ms) => { const entry = { id: nextTid++, fn, ms, cleared: false }; timers.push(entry); return entry.id; },
    clearTimeout: id => { const found = timers.find(t => t.id === id); if (found) found.cleared = true; }
  });
  vm.runInContext(source, ctx);

  // Lazy creation: only densityStyle exists at boot, with both light and .dark rules
  assert.equal(created.length, 1);
  assert.match(created[0].textContent, /\.pt-tip-pop\{[^}]*background:var\(--card\)[^}]*color:var\(--foreground\)/);
  assert.match(created[0].textContent, /\.dark \.pt-tip-pop\{/);
  assert.match(created[0].textContent, /\.pt-tip-pop\[data-mono=true\]\{/);

  const makeHost = (attrsMap, rect) => {
    const attrs = new Map(Object.entries(attrsMap));
    const host = {
      isConnected: true,
      getAttribute: k => (attrs.has(k) ? attrs.get(k) : null),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: k => attrs.delete(k),
      closest: sel => (sel === '[data-pt-tip]' ? host : null),
      getBoundingClientRect: () => rect
    };
    return host;
  };
  const trailNode = makeHost(
    { 'data-pt-tip': 'npm test && node scripts/build-release.mjs', 'data-pt-tip-mono': 'true', 'data-pt-tip-place': 'left' },
    { left: 760, right: 980, top: 320, bottom: 344, width: 220, height: 24 }
  );
  const cellNode = makeHost(
    { 'data-pt-tip': '2026-11-25: 1.2M', 'aria-describedby': 'existing-desc' },
    { left: 20, right: 32, top: 12, bottom: 24, width: 12, height: 12 }
  );

  // Cold hover waits for 180ms intent delay before creating/opening the portal
  fire('pointerover', { target: trailNode });
  assert.equal(created.length, 1);
  const tipTimer = timers.find(t => !t.cleared && t.ms === 180);
  assert.ok(tipTimer);
  tipTimer.fn();

  const pop = body.children.find(c => c.className === 'pt-tip-pop');
  assert.ok(pop);
  assert.equal(pop.dataset.open, 'true');
  assert.equal(pop.dataset.mono, 'true');
  assert.equal(pop.getAttribute('role'), 'tooltip');
  assert.equal(pop.children[0].textContent, 'npm test && node scripts/build-release.mjs');
  assert.equal(trailNode.getAttribute('aria-describedby'), 'agy-pt-tip-pop');
  // Left placement from x=760 with width=260 and gap=8 -> x=492, cleanly within [10, 730]
  assert.equal(pop.style.left, '492px');

  // Moving directly to another tooltip host transitions immediately without waiting, clears mono, clamps top->bottom, preserves existing aria-describedby
  fire('pointerout', { target: trailNode, relatedTarget: cellNode });
  assert.equal(trailNode.getAttribute('aria-describedby'), null);
  assert.equal(pop.dataset.open, 'true');
  assert.equal(pop.dataset.mono, undefined);
  assert.equal(pop.children[0].textContent, '2026-11-25: 1.2M');
  assert.equal(cellNode.getAttribute('aria-describedby'), 'existing-desc');
  assert.equal(pop.style.top, '32px');
  assert.equal(pop.style.left, '10px');

  // Escape and pointerdown hide immediately; dispose removes portal
  fire('keydown', { key: 'Escape' });
  assert.equal(pop.dataset.open, 'false');
  fire('focusin', { target: trailNode });
  assert.equal(pop.dataset.open, 'true');
  fire('pointerdown', { target: trailNode });
  assert.equal(pop.dataset.open, 'false');

  ctx.__agyPowertools.dispose();
  assert.equal(pop.isConnected, false);
});

test('native-panels and native-ui replace raw HTML/SVG title tooltips with theme-adaptive data-pt-tip attributes', () => {
  const panelsSrc = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const uiSrc = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');
  assert.equal(panelsSrc.includes("h('title'"), false);
  assert.match(panelsSrc, /pt-trail-node'[^\n]*'data-pt-tip':call\.detail\|\|call\.label,'data-pt-tip-mono':call\.detail\?'true':undefined,'data-pt-tip-place':'left'/);
  assert.match(panelsSrc, /pt-donut-segment[^\n]*'data-pt-tip':segTip,'aria-label':segTip/);
  assert.match(uiSrc, /'data-testid': 'agy-subagent-badge',\s*'data-subagent-id': subId,\s*'data-pt-tip':/);
});


test('chat image right-click opens MediaContextMenu with attach, copy, and save actions while ignoring file icons', async () => {
  const listeners = new Map();
  let renderedTree = null;
  const attached = [];
  const makeEl = tag => ({
    tagName: String(tag || 'div').toUpperCase(),
    dataset: {},
    style: {},
    className: '',
    isConnected: true,
    children: [],
    append(...items) { this.children.push(...items); },
    appendChild(item) { this.children.push(item); return item; },
    remove() { this.isConnected = false; },
    click() { this.clicked = true; },
    setAttribute() {},
    getAttribute() { return null; },
    removeAttribute() {},
    querySelector: () => null,
    querySelectorAll: () => []
  });
  const doc = {
    readyState: 'complete',
    head: makeEl('head'),
    body: makeEl('body'),
    documentElement: { toggleAttribute() {}, removeAttribute() {}, setAttribute() {}, style: { setProperty() {}, removeProperty() {} } },
    createElement: tag => makeEl(tag),
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    querySelector: () => null,
    querySelectorAll: () => []
  };
  const h = (type, props, ...children) => ({ type, props: props || {}, children });
  const wrapTag = tag => ({ children, ...p }) => h(tag, p, ...(Array.isArray(children) ? children : [children]));
  const ctx = vm.createContext({
    document: doc,
    window: { addEventListener() {}, removeEventListener() {}, innerWidth: 1280, innerHeight: 800 },
    location: { pathname: '/c/conv-img', href: 'http://127.0.0.1/' },
    AbortController,
    Blob,
    File: class MockFile { constructor(parts, name, opts) { this.parts = parts; this.name = name; this.type = opts?.type || ''; this.size = 4; } },
    atob,
    btoa,
    TextEncoder,
    React: { createElement: h, Fragment: 'fragment', useState: v => [typeof v === 'function' ? v() : v, () => {}], useLayoutEffect: () => {}, useEffect: () => {} },
    ReactDOM: { createRoot: () => ({ render(tree) { renderedTree = tree; }, unmount() {} }) },
    HC: wrapTag('HC'), IC: wrapTag('IC'), JC: wrapTag('JC'), KC: wrapTag('KC'), GC: wrapTag('GC'), dq: wrapTag('dq'),
    __agyNativeAdapter: {
      wrap: el => el,
      attachFileToComposer: async info => { attached.push(info); return { ok: true }; },
      fileTreeEntry: () => null,
      executionState: () => null,
      capabilities: () => ({}),
      setEnabled() {}, setStageUpdates() {}, setEfficientIO() {}, setContextLimit() {}, setSidebarProjectLimit() {},
      dispose() {}
    },
    __agyInitialSettings: { enabled: true, fileContextMenu: true },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}
  });
  vm.runInContext(source, ctx);

  const fireContextMenu = target => {
    let prevented = false, stopped = false;
    for (const fn of listeners.get('contextmenu') || []) {
      fn({ target, clientX: 120, clientY: 160, preventDefault() { prevented = true; }, stopPropagation() { stopped = true; } });
    }
    return { prevented, stopped };
  };

  // 1. File-type icon (/symbols-icons/...) must NOT trigger MediaContextMenu
  const iconImg = {
    getAttribute: k => (k === 'src' ? '/symbols-icons/icons/files/js.svg' : null),
    closest: sel => (sel.includes('file://') ? null : sel.includes('agent-response') ? {} : sel === 'img' ? iconImg : null)
  };
  assert.equal(fireContextMenu(iconImg).prevented, false);

  // 2. Real user-uploaded JPEG image (even with mislabeled data:image/png header) opens MediaContextMenu
  // Minimal JPEG magic bytes FF D8 FF E0 + 8 bytes -> base64 "/9j/4AAAAAAAAAAA"
  const chatImg = {
    alt: 'User uploaded media 1',
    getAttribute: k => (k === 'src' ? 'data:image/png;base64,/9j/4AAAAAAAAAAA' : null),
    closest: sel => {
      if (sel.includes('file://')) return null;
      if (sel.includes('user-input-step')) return { dataset: { testid: 'user-input-step' } };
      if (sel === 'img') return chatImg;
      return null;
    }
  };
  const res = fireContextMenu(chatImg);
  assert.equal(res.prevented, true);
  assert.equal(res.stopped, true);
  assert.ok(renderedTree);

  // Render MediaContextMenu node and trigger "引用到输入框"
  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: (node.children || []).map(expand) };
  };
  const findTestId = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (node.props?.['data-testid'] === id) return node;
    for (const c of Array.isArray(node.children) ? node.children : [node.children]) {
      const hit = findTestId(c, id);
      if (hit) return hit;
    }
    return null;
  };
  const menuTree = expand(renderedTree);
  assert.ok(findTestId(menuTree, 'agy-media-context-menu'));
  const attachBtn = findTestId(menuTree, 'agy-media-attach-chat');
  assert.ok(attachBtn);
  assert.ok(findTestId(menuTree, 'agy-media-copy-image'));
  assert.ok(findTestId(menuTree, 'agy-media-save-image'));
  await attachBtn.props.onClick();
  await new Promise(r => setImmediate(r));
  assert.equal(attached.length, 1);
  assert.equal(attached[0].mode, 'media');
  assert.equal(attached[0].mimeType, 'image/jpeg');
  assert.match(attached[0].name, /\.jpg$/);
  assert.equal(attached[0].base64, '/9j/4AAAAAAAAAAA');

  ctx.__agyPowertools.dispose();
});


test('response toolbar Copy button overrides clipboard with only the final response while preserving native check animation (Issue #50)', async () => {
  const listeners = new Map();
  const copiedValues = [];
  const makeEl = () => ({ dataset: {}, style: {}, className: '', isConnected: true, children: [], append() {}, appendChild() {}, remove() {}, setAttribute() {}, getAttribute: () => null, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
  const doc = {
    readyState: 'complete',
    head: makeEl(),
    body: makeEl(),
    documentElement: { toggleAttribute() {}, removeAttribute() {}, setAttribute() {}, style: { setProperty() {}, removeProperty() {} } },
    createElement: () => makeEl(),
    addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, []); listeners.get(type).push(fn); },
    querySelector: () => null,
    querySelectorAll: () => []
  };
  const clipProto = { writeText: async text => { copiedValues.push(text); } };
  const clipboard = Object.create(clipProto);
  const ctx = vm.createContext({
    document: doc,
    window: { addEventListener() {}, removeEventListener() {} },
    navigator: { clipboard },
    location: { pathname: '/c/conv-copy' },
    AbortController,
    React: { createElement: () => null },
    ReactDOM: { createRoot: () => ({ render() {}, unmount() {} }) },
    HC: () => null,
    __agyNativeAdapter: {
      wrap: el => el,
      finalResponseText: () => ({ finalText: 'Final clean answer only.', hasIntermediate: true }),
      executionState: () => null,
      capabilities: () => ({}),
      setEnabled() {}, setStageUpdates() {}, setEfficientIO() {}, setContextLimit() {}, setSidebarProjectLimit() {},
      dispose() {}
    },
    __agyInitialSettings: { enabled: true, stageUpdates: true },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}
  });
  vm.runInContext(source, ctx);

  const copyBtn = { closest: sel => (sel.includes('cascade-system-message-toolbar') ? copyBtn : null) };
  for (const fn of listeners.get('click') || []) fn({ target: copyBtn });
  // Simulate native onClick writing full turn (intermediate updates + tool logs + final answer)
  await clipboard.writeText('Intermediate update...\nRan npm test\nFinal clean answer only.');
  assert.deepEqual(copiedValues, ['Final clean answer only.']);

  // Normal unrelated clipboard copies are untouched
  await clipboard.writeText('Normal copy text');
  assert.deepEqual(copiedValues, ['Final clean answer only.', 'Normal copy text']);

  ctx.__agyPowertools.dispose();
  assert.equal(Object.prototype.hasOwnProperty.call(clipboard, 'writeText'), false);
});


test('auto-switch waits for background running tabs and interactive banner supports target override, pause/resume, and immediate switch', async () => {
  let runningIds = ['bg-conv-1'];
  const switchedCalls = [];
  const intervals = [];
  const makeEl = tag => {
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      dataset: {},
      style: {},
      className: '',
      textContent: '',
      value: '',
      children: [],
      listeners: new Map(),
      isConnected: true,
      append(...items) { this.children.push(...items); },
      appendChild(item) { this.children.push(item); return item; },
      remove() { this.isConnected = false; },
      setAttribute() {},
      getAttribute() { return null; },
      removeAttribute() {},
      addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn); },
      querySelector: () => null,
      querySelectorAll: () => []
    };
    return el;
  };
  const body = makeEl('body');
  const doc = {
    readyState: 'complete',
    head: makeEl('head'),
    body,
    documentElement: { toggleAttribute() {}, removeAttribute() {}, setAttribute() {}, style: { setProperty() {}, removeProperty() {} } },
    createElement: tag => makeEl(tag),
    addEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => []
  };
  const candA = { id: 'acct-b', email: 'b@example.com', alias: '备用号B' };
  const candB = { id: 'acct-c', email: 'c@example.com', alias: '备用号C' };
  const ctx = vm.createContext({
    document: doc,
    window: { addEventListener() {}, removeEventListener() {} },
    location: { pathname: '/c/active-conv' },
    AbortController,
    React: { createElement: () => null, Fragment: 'fragment', useSyncExternalStore: (_, g) => g() },
    ReactDOM: { createRoot: () => ({ render() {}, unmount() {} }) },
    HC: () => null,
    __agyInitialSettings: { enabled: true, multiAccount: true, autoSwitchAccount: true },
    __agyNativeAdapter: {
      wrap: el => el,
      executionState: () => ({ conversationId: 'active-conv', status: 1 }),
      runningConversationIds: () => runningIds,
      capabilities: () => ({ email: 'a@example.com', model: 'Claude Opus 5.5', models: [{ modelId: 'Claude Opus 5.5' }] }),
      service: () => ({
        retrieveUserQuotaSummary: async () => ({
          response: { groups: [{ displayName: 'Claude and GPT models', buckets: [{ bucketId: '3p-5h', remainingFraction: 0, resetTimeMs: Date.now() + 3600_000 }] }] }
        })
      }),
      setEnabled() {}, setStageUpdates() {}, setEfficientIO() {}, setContextLimit() {}, setSidebarProjectLimit() {},
      dispose() {}
    },
    __agyPowertoolsHost: raw => {
      const msg = JSON.parse(raw);
      if (msg.method === 'settings.get') ctx.__agyPowertoolsReceive(msg.id, { enabled: true, multiAccount: true, autoSwitchAccount: true });
      else if (msg.method === 'accounts.list' || msg.method === 'accounts.syncActive') {
        ctx.__agyPowertoolsReceive(msg.id, { activeId: 'acct-a', accounts: [{ id: 'acct-a', email: 'a@example.com' }, candA, candB] });
      } else if (msg.method === 'accounts.autoSwitchCandidate') {
        assert.equal(msg.activeModel, 'Claude Opus 5.5');
        ctx.__agyPowertoolsReceive(msg.id, { candidate: candA, candidates: [candA, candB], cooldownRemainingMs: 0 });
      } else if (msg.method === 'accounts.switch') {
        switchedCalls.push(msg);
        ctx.__agyPowertoolsReceive(msg.id, { ok: true, relaunching: true });
      } else {
        ctx.__agyPowertoolsReceive(msg.id, {});
      }
    },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: (fn, ms) => { const item = { fn, ms, cleared: false }; intervals.push(item); return intervals.length; },
    clearInterval: id => { if (intervals[id - 1]) intervals[id - 1].cleared = true; },
    setTimeout: () => 1,
    clearTimeout: () => {}
  });
  vm.runInContext(source, ctx);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  // 1. Background tab 'bg-conv-1' is running -> banner must NOT appear yet
  assert.equal(body.children.some(c => c.dataset?.testid === 'agy-autoswitch-banner'), false);

  // 2. Once background tab finishes, next poll opens interactive banner with target dropdown & buttons
  runningIds = [];
  const mainPoll = intervals.find(i => i.ms === 2000 && !i.cleared);
  assert.ok(mainPoll);
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  const banner = body.children.find(c => c.dataset?.testid === 'agy-autoswitch-banner' && c.isConnected);
  assert.ok(banner, 'expected interactive autoswitch banner');

  const walk = (node, pred) => {
    if (!node) return null;
    if (pred(node)) return node;
    for (const c of node.children || []) { const hit = walk(c, pred); if (hit) return hit; }
    return null;
  };
  const select = walk(banner, n => n.dataset?.testid === 'agy-autoswitch-target-select');
  const menu = walk(banner, n => n.dataset?.testid === 'agy-autoswitch-target-menu');
  const optC = walk(banner, n => n.dataset?.testid === 'agy-autoswitch-target-option-acct-c');
  const pauseBtn = walk(banner, n => n.dataset?.testid === 'agy-autoswitch-pause');
  const nowBtn = walk(banner, n => n.dataset?.testid === 'agy-autoswitch-now');
  assert.ok(select && menu && optC && pauseBtn && nowBtn);
  assert.equal(select.tagName, 'BUTTON', 'auto-switch banner must use custom Antigravity dropdown rather than native <select>');
  assert.equal(walk(banner, n => n.tagName === 'SELECT'), null);

  // Open custom picker, select candB (acct-c), and pause countdown
  for (const fn of select.listeners.get('click') || []) fn({ stopPropagation() {} });
  for (const fn of optC.listeners.get('click') || []) fn({ stopPropagation() {} });
  for (const fn of pauseBtn.listeners.get('click') || []) fn();
  const countdownTick = intervals.find(i => i.ms === 1000 && !i.cleared);
  for (let i = 0; i < 10; i++) countdownTick.fn();
  assert.equal(switchedCalls.length, 0, 'paused countdown must not switch');

  // Click Switch Now while another background tab starts running -> defers while preserving depletedGroupKey ('claude')
  runningIds = ['bg-conv-2'];
  for (const fn of nowBtn.listeners.get('click') || []) fn();
  await new Promise(r => setImmediate(r));
  assert.equal(switchedCalls.length, 0);

  // Once background tab finishes, deferred resume re-queries candidates with preserved group key and lets us switch
  runningIds = [];
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  const banner2 = body.children.find(c => c.dataset?.testid === 'agy-autoswitch-banner' && c.isConnected);
  assert.ok(banner2, 'deferred banner must reappear once background tasks finish');
  const optC2 = walk(banner2, n => n.dataset?.testid === 'agy-autoswitch-target-option-acct-c');
  const nowBtn2 = walk(banner2, n => n.dataset?.testid === 'agy-autoswitch-now');
  for (const fn of optC2.listeners.get('click') || []) fn({ stopPropagation() {} });
  for (const fn of nowBtn2.listeners.get('click') || []) fn();
  await new Promise(r => setImmediate(r));
  assert.equal(switchedCalls.length, 1);
  assert.equal(switchedCalls[0].accountId, 'acct-c');

  ctx.__agyPowertools.dispose();
});

test('native-ui auto-switch resets switchingInProgress when relaunching is false without manualRestartRequired and preserves depletedGroupKey on deferral', async () => {
  const source = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');
  const intervals = [];
  const candidateGroupKeys = [];
  const switchedCalls = [];
  let runningIds = [];
  let switchReply = { ok: true, unchanged: true, relaunching: false, manualRestartRequired: false };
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
  const candA = { id: 'acct-b', email: 'b@example.com', alias: '备用号B' };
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
      querySelector: () => null,
      querySelectorAll: () => []
    },
    window: { addEventListener() {}, removeEventListener() {} },
    location: { pathname: '/c/active-conv' },
    AbortController,
    React: { createElement: () => null, Fragment: 'fragment', useSyncExternalStore: (_, g) => g() },
    ReactDOM: { createRoot: () => ({ render() {}, unmount() {} }) },
    HC: () => null,
    __agyPanels: env => { capturedEnv = env; return { dispose() {} }; },
    __agyInitialSettings: { enabled: true, multiAccount: true, autoSwitchAccount: true },
    __agyNativeAdapter: {
      wrap: el => el,
      installPage: () => true,
      executionState: () => ({ conversationId: 'active-conv', status: 1 }),
      runningConversationIds: () => runningIds,
      capabilities: () => ({ email: 'a@example.com', model: 'Claude Opus 5.5', models: [{ modelId: 'Claude Opus 5.5' }] }),
      service: () => ({
        retrieveUserQuotaSummary: async ({ forceRefresh } = {}) => ({
          response: { groups: [
            ...(forceRefresh ? [{ displayName: 'Gemini Models', buckets: [{ bucketId: 'g-5h', remainingFraction: 0 }] }] : []),
            { displayName: 'Claude and GPT models', buckets: [{ bucketId: '3p-5h', remainingFraction: 0, resetTimeMs: Date.now() + 3600_000 }] }
          ] }
        })
      }),
      setEnabled() {}, setStageUpdates() {}, setEfficientIO() {}, setContextLimit() {}, setSidebarProjectLimit() {},
      dispose() {}
    },
    __agyPowertoolsHost: raw => {
      const msg = JSON.parse(raw);
      if (msg.method === 'settings.get') ctx.__agyPowertoolsReceive(msg.id, { enabled: true, multiAccount: true, autoSwitchAccount: true });
      else if (msg.method === 'accounts.list' || msg.method === 'accounts.syncActive') {
        ctx.__agyPowertoolsReceive(msg.id, { activeId: 'acct-a', accounts: [{ id: 'acct-a', email: 'a@example.com' }, candA] });
      } else if (msg.method === 'accounts.autoSwitchCandidate') {
        candidateGroupKeys.push(msg.depletedGroupKey);
        ctx.__agyPowertoolsReceive(msg.id, { candidate: candA, candidates: [candA], cooldownRemainingMs: 0 });
      } else if (msg.method === 'accounts.switch') {
        switchedCalls.push(msg);
        ctx.__agyPowertoolsReceive(msg.id, switchReply);
      } else if (msg.method === 'accounts.refreshLocalQuotas') {
        ctx.__agyPowertoolsReceive(msg.id, { ok: true, activeId: 'acct-a', accounts: [{ id: 'acct-a', email: 'a@example.com' }, candA] });
      } else {
        ctx.__agyPowertoolsReceive(msg.id, {});
      }
    },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: (fn, ms) => { const item = { fn, ms, cleared: false }; intervals.push(item); return intervals.length; },
    clearInterval: id => { if (intervals[id - 1]) intervals[id - 1].cleared = true; },
    setTimeout: () => 1,
    clearTimeout: () => {}
  });
  vm.runInContext(source, ctx);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.ok(capturedEnv);

  const walk = (node, pred) => {
    if (!node) return null;
    if (pred(node)) return node;
    for (const c of node.children || []) { const hit = walk(c, pred); if (hit) return hit; }
    return null;
  };
  const banner1 = body.children.find(c => c.dataset?.testid === 'agy-autoswitch-banner' && c.isConnected);
  assert.ok(banner1);
  assert.equal(candidateGroupKeys.at(-1), 'claude');

  // 1. Trigger Switch Now while runningIds becomes non-empty -> defers preserving 'claude'
  runningIds = ['bg-1'];
  const now1 = walk(banner1, n => n.dataset?.testid === 'agy-autoswitch-now');
  for (const fn of now1.listeners.get('click') || []) fn();
  await new Promise(r => setImmediate(r));
  assert.equal(switchedCalls.length, 0);

  // 2. Resume after background task ends -> must pass 'claude' (NOT '') to accounts.autoSwitchCandidate!
  runningIds = [];
  const mainPoll = intervals.find(i => i.ms === 2000 && !i.cleared);
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(candidateGroupKeys.at(-1), 'claude', 'deferred auto-switch must preserve depletedGroupKey');

  // 3. Switch returns unchanged / relaunching: false without manualRestartRequired -> MUST NOT wedge switchingInProgress!
  const banner2 = body.children.find(c => c.dataset?.testid === 'agy-autoswitch-banner' && c.isConnected);
  assert.ok(banner2);
  const now2 = walk(banner2, n => n.dataset?.testid === 'agy-autoswitch-now');
  for (const fn of now2.listeners.get('click') || []) fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(switchedCalls.length, 1);

  // Prove switchingInProgress was cleanly reset: refreshAccountQuotas succeeds instead of skipping!
  const postRefresh = await capturedEnv.refreshAccountQuotas();
  assert.equal(postRefresh.ok, true);
  assert.notEqual(postRefresh.skipped, true);
  ctx.__agyPowertools.dispose();
});

test('long-conversation polling skips ring re-renders, completed response fiber walks, and unchanged refresh mounts (Issue #51)', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-long-51';
  const intervals = [];
  let fakeNow = 1_795_700_000_000;
  p.context.Date = class extends Date { static now() { return fakeNow; } };
  p.context.setInterval = (fn, ms) => { const entry = { fn, ms }; intervals.push(entry); return intervals.length; };
  p.context.clearInterval = () => {};

  const footers = [];
  let footerEnabled = true, thinkingTokens = 1, turnStatus = 'complete';
  let ringRenders = 0;
  let fiberWalks = 0;
  const card = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const flexParent = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const model = {
    isConnected: true,
    textContent: 'Gemini 4 Carbon',
    parentElement: flexParent,
    nextSibling: null,
    closest: sel => sel === '.surface-composer-card' ? card : null
  };
  const actionRow = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const copyBtn = { parentElement: actionRow, closest: () => null };
  const scopeEl = { querySelector: sel => sel === '[aria-label="Bad response"]' ? copyBtn : null, querySelectorAll: () => [] };
  const responseEl = {
    isConnected: true,
    firstChild: null,
    children: [],
    insertBefore(n) { n.isConnected = true; this.children.unshift(n); },
    closest: sel => sel === '[data-turn-content]' ? scopeEl : null,
    querySelector: () => null,
    querySelectorAll: () => []
  };
  p.document.querySelectorAll = sel => {
    if (sel === '[data-testid="model-selector-trigger"]') return [model];
    if (sel === '[data-testid="agent-response"]') return [responseEl];
    return [];
  };
  p.context.getComputedStyle = () => ({ display: 'flex' });
  p.context.HU = m => m?.index;
  p.context.React = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }) };
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(tree) {
          if (mount.dataset?.agyPowertoolsRoot === 'turn-meta') footers.push(tree.type(tree.props).props['data-pt-tip']);
          if (mount.dataset?.agyPowertoolsRoot === 'ring') ringRenders++; },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-long-51';
  p.context.__agyNativeAdapter.fiber = () => {
    fiberWalks++;
    return { memoizedProps: { container: { steps: [{ step: { case: 'userInput' }, metadata: { index: 0 } }] } }, return: null };
  };

  let stateVersion = 1, turnCost = null;
  let stateRequests = 0;
  const makeStateReply = () => ({
    conversationId: 'conv-long-51',
    modelName: 'Gemini 4 Carbon',
    costUsd: 0.12,
    contextWindow: { usedTokens: 42000 * stateVersion, maxTokens: 1000000, usedPercent: 4.2 * stateVersion, inputTokens: 1000, cacheReadTokens: 41000, categories: [] },
    telemetry: { turnCount: 1, stepCount: 5, totalTokens: 45000 * stateVersion, requestCount: 2, errorCount: 0, toolCount: 1, tps: 88, latestTps: 88, cacheHitPercent: 97.6 },
    progress: { status: 'complete', phase: 'done', phaseDetail: '', toolCount: 1, recentActivity: [], tasks: [] },
    turns: [{ turnNumber: 1, stepIndexStart: 0, stepIndexEnd: 4, status: turnStatus, costUsd: turnCost, thinkingTokens, shortModel: 'Fixture', completedAtIso: '2026-11-25T00:00:00Z', durationMs: 4200, toolCalls: [] }],
    requests: [{ id: 'req-1', timestampMs: 1_795_699_995_000 }],
    errors: [],
    settings: { turnMeta: footerEnabled, enabled: true, contextRing: true, speedStats: true, timing: true, responseBranch: true, language: 'zh-CN' }
  });
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true, timing: true, responseBranch: true, language: 'zh-CN' });
      else if (req.method === 'state') { stateRequests++; p.context.__agyPowertoolsReceive(req.id, makeStateReply()); }
      else p.context.__agyPowertoolsReceive(req.id, { ok: true });
    });
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true, timing: true, responseBranch: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 25));

  const initialRingRenders = ringRenders;
  const initialFiberWalks = fiberWalks;
  const initialStateReqs = stateRequests;
  assert.ok(initialRingRenders >= 1);
  assert.equal(initialFiberWalks, 1);

  const mainPoll = intervals.find(i => i.ms === 2000);
  assert.ok(mainPoll);

  // Idle poll within 6s skips state IPC completely
  fakeNow += 2000;
  mainPoll.fn();
  await new Promise(r => setTimeout(r, 15));
  assert.equal(stateRequests, initialStateReqs);

  // Idle poll after 6s fetches a brand-new JSON object with identical values -> 0 new ring renders and 0 new fiber walks
  fakeNow += 7000;
  mainPoll.fn();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(stateRequests, initialStateReqs + 1);
  assert.equal(ringRenders, initialRingRenders);
  assert.equal(fiberWalks, initialFiberWalks);

  // When token usage actually changes, ring re-renders once while completed historical turn still skips fiber walk!
  stateVersion = 2;
  fakeNow += 7000;
  mainPoll.fn();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(ringRenders, initialRingRenders + 1);
  assert.equal(fiberWalks, initialFiberWalks);

  const poll = async () => {
    fakeNow += 7000;
    mainPoll.fn();
    await new Promise(r => setTimeout(r, 20));
  };
  const footerMount = () => actionRow.children.filter(n => n.isConnected && n.dataset.agyPowertoolsRoot === 'turn-meta');
  turnCost = 0.0035;
  await poll();
  assert.match(footers.at(-1), /费用: \$0\.0035/);
  thinkingTokens = 17;
  await poll();
  assert.match(footers.at(-1), /17/);
  footerEnabled = false;
  await poll();
  assert.equal(footerMount().length, 0);
  turnStatus = 'running'; footerEnabled = true;
  await poll();
  assert.equal(footerMount().length, 0);
  turnStatus = 'complete';
  await poll();
  assert.equal(footerMount().length, 1);
  p.context.__agyPowertools.dispose();
});

test('pure /compact metadata stays right-aligned under the matching user step through response redraws and cleanup', async t => {
  const p = page(true);
  p.context.location.pathname = '/c/compact';
  const nativeUiChild = () => ({
    isConnected: true, closest: () => null, querySelector: () => null, querySelectorAll: () => [],
    get nextSibling() { return this.parentElement?.children[this.parentElement.children.indexOf(this) + 1] ?? null; }
  });
  const list = () => ({
    ...nativeUiChild(), children: [],
    insertBefore(child, before) {
      if (child === before) return;
      child.remove?.();
      const index = before ? this.children.indexOf(before) : this.children.length;
      assert.ok(index >= 0);
      this.children.splice(index, 0, child);
      child.parentElement = this;
      child.isConnected = true;
    }
  });
  const create = p.document.createElement;
  p.document.createElement = tag => {
    const node = create(tag);
    node.remove = function () {
      if (this.parentElement) this.parentElement.children.splice(this.parentElement.children.indexOf(this), 1);
      this.parentElement = null;
      this.isConnected = false;
    };
    return node;
  };
  const row = list();
  const nativeButton = nativeUiChild();
  row.insertBefore(nativeButton, null);
  const makeUser = (index, cascadeId = 'compact') => Object.assign(nativeUiChild(), { index, cascadeId });
  const nativeTurn = (index, actionRow = null) => {
    const container = list(), user = makeUser(index), response = nativeUiChild();
    response.index = index;
    response.querySelector = sel => sel === '[aria-label="Bad response"]' && actionRow ? nativeButton : null;
    container.insertBefore(user, null);
    container.insertBefore(response, null);
    return { container, user, response };
  };
  const compact = nativeTurn(5, row);
  const next = nativeTurn(9);
  const otherChat = nativeTurn(5);
  otherChat.user.cascadeId = 'other';
  let users = [otherChat.user, compact.user], responses = [compact.response];
  p.document.querySelectorAll = sel => sel === '[data-testid="user-input-step"]' ? users : sel === '[data-testid="agent-response"]' ? responses : [];
  p.context.HU = m => m?.index;
  const adapter = p.context.__agyNativeAdapter;
  adapter.fiber = node => ({ memoizedProps: { container: { steps: [{ step: { case: 'userInput' }, metadata: { index: node.index } }] } } });
  adapter.userMessage = node => ({ cascadeId: node.cascadeId, metadata: { index: node.index } });
  adapter.wrap = el => el;
  adapter.installPage = () => true;
  p.context.React.createElement = (type, props, ...children) => ({ type, props: props || {}, children });
  p.context.ReactDOM.createRoot = node => ({
    render(tree) { if (node.dataset.agyPowertoolsRoot.endsWith('turn-meta')) node.tree = tree.type(tree.props); },
    unmount() { delete node.tree; }
  });
  let redraw, env;
  p.context.MutationObserver = class { constructor(callback) { redraw = callback; } observe() {} disconnect() {} };
  p.context.setTimeout = setTimeout;
  p.context.clearTimeout = clearTimeout;
  p.context.__agyPanels = value => { env = value; return { dispose() {} }; };
  let settings = { enabled: true, turnMeta: true, contextRing: false, timing: false, messageEdit: false, responseBranch: false, language: 'en' };
  const compactTurn = {
    turnNumber: 1, stepIndexStart: 5, stepIndexEnd: 8, status: 'complete', isCompactionTurn: true, compactionCount: 2,
    shortModel: 'Hydrogen', modelName: 'Gemini 4 Hydrogen (High)', newInputTokens: 2000, cacheReadTokens: 8000,
    totalInputTokens: 10000, outputTokens: 300, thinkingTokens: 10, cacheHitPercent: 80, durationMs: 2500, costUsd: 0.0035
  };
  let turns = [{ turnNumber: 1, stepIndexStart: 5, stepIndexEnd: 8, status: 'complete', modelName: 'Gemini 4 Neon', shortModel: 'Neon' }];
  p.context.__agyInitialSettings = settings;
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'settings.set') settings = { ...settings, ...req.settings };
    const reply = req.method.startsWith('settings.') ? settings : req.method === 'state' ? {
      conversationId: req.conversationId, turns: req.conversationId === 'compact' ? turns : [], settings
    } : {};
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, reply));
  };
  vm.runInContext(source, p.context);
  t.after(() => p.context.__agyPowertools?.dispose());
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const mutate = async () => {
    redraw([{ target: compact.container }]);
    await new Promise(resolve => setTimeout(resolve, 110));
  };
  const mounts = () => p.nodes.filter(n => n.isConnected && n.dataset.agyPowertoolsRoot === 'compact-turn-meta');
  await tick();
  const [oldFooter] = p.nodes.filter(n => n.isConnected && n.dataset.agyPowertoolsRoot === 'turn-meta');
  assert.match(oldFooter.tree.props['data-pt-tip'], /Neon/);
  assert.deepEqual(row.children, [nativeButton, oldFooter]);
  assert.deepEqual(mounts(), []);

  const responseIndex = compact.response.index;
  delete compact.response.index;
  turns = [compactTurn];
  await env.refreshState();
  const [initial] = mounts();
  assert.equal(oldFooter.isConnected, false);
  assert.equal(oldFooter.tree, undefined);
  assert.deepEqual(compact.container.children, [compact.user, initial, compact.response]);
  assert.deepEqual(row.children, [nativeButton]);
  assert.deepEqual(mounts(), [initial]);
  compact.response.index = responseIndex;
  await mutate();
  assert.deepEqual(mounts(), [initial]);
  assert.equal(p.nodes.some(n => n.isConnected && n.dataset.agyPowertoolsRoot === 'turn-meta'), false);
  const css = p.nodes.find(n => n.dataset.agyDensityStyle === '').textContent;
  assert.match(css, /\[data-agy-powertools-root="compact-turn-meta"\]\{[^}]*justify-content:flex-end[^}]*text-align:right/);
  assert.match(initial.tree.props.className, /justify-end/);
  const text = tree => typeof tree === 'string' ? tree : (tree?.children || []).map(text).filter(Boolean).join(' ');
  assert.match(text(initial.tree), /Compact Hydrogen Cache 80% In 10\.0k \/ Out 300 \$0\.0035/);
  assert.doesNotMatch(text(initial.tree), /\u00b7/);
  const tooltip = initial.tree.props['data-pt-tip'];
  assert.match(tooltip, /Context compaction\nModel: Gemini 4 Hydrogen \(High\)/);
  assert.match(tooltip, /Total input: 10\.0k \(New 2\.0k \/ Cached 8\.0k\)/);
  assert.match(tooltip, /Compaction duration: 3s/);

  // Sending a follow-up replaces the response with an empty container; ordinals in the DOM change.
  const empty = { ...nativeUiChild(), index: 5 };
  compact.container.children.pop();
  compact.container.insertBefore(empty, null);
  users = [next.user, compact.user];
  responses = [next.response, empty];
  turns = [...turns, { turnNumber: 2, stepIndexStart: 9, stepIndexEnd: 10, status: 'complete' }];
  await env.refreshState();
  assert.equal(env.state().turns.length, 2);
  await mutate();
  assert.deepEqual(mounts(), [initial]);
  assert.deepEqual(compact.container.children, [compact.user, initial, empty]);
  assert.deepEqual(next.container.children, [next.user, next.response]);

  // A remounted user step replaces the old anchor even if its former parent is still connected.
  const rebuilt = nativeTurn(5);
  users = [rebuilt.user, next.user];
  responses = [next.response, rebuilt.response];
  await mutate();
  const [replacement] = mounts();
  assert.notEqual(replacement, initial);
  assert.equal(initial.isConnected, false);
  assert.deepEqual(rebuilt.container.children, [rebuilt.user, replacement, rebuilt.response]);
  assert.equal(replacement.tree.props['data-pt-tip'], tooltip);

  await env.change({ turnMeta: false });
  assert.deepEqual(mounts(), []);
  await env.change({ turnMeta: true });
  assert.equal(mounts().length, 1);
  await env.change({ enabled: false });
  assert.deepEqual(mounts(), []);
  await env.change({ enabled: true });
  assert.equal(mounts().length, 1);
  p.context.location.pathname = '/c/other';
  await mutate();
  assert.deepEqual(mounts(), []);
  assert.deepEqual(rebuilt.container.children, [rebuilt.user, rebuilt.response]);
  p.context.location.pathname = '/c/compact';
  await mutate();
  assert.equal(mounts().length, 1);
  p.context.__agyPowertools.dispose();
  assert.deepEqual(mounts(), []);
});

test('SSH remote window mounts remote AccountSwitcher, syncs per-host accounts, forwards windowStartedAtMs/accountKey, handles autoSwitchDeferred & SSH reconnect (PR #171)', async () => {
  const p = page(true);
  p.context.sshRemote = { kind: 'ssh', host: 'devbox' };
  p.context.performance = { timeOrigin: 1730000123456.78 };
  p.context.location.pathname = '/c/ssh-conv-1';
  const calls = [];
  const reconnectCalls = [];
  let mountedSwitcher = 0;
  let capturedEnv = null;
  let quotaRemaining = 0.5;
  let autoSwitchCandidateReply = { autoSwitchDeferred: true, candidates: [], cooldownRemainingMs: 0 };
  const settingsParent = { children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const settingsBtn = { isConnected: true, parentElement: settingsParent, nextSibling: null };
  p.document.querySelector = sel => sel === '[data-testid="settings-button"]' ? settingsBtn : null;
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render() { if (mount.dataset?.agyPowertoolsRoot === 'account-switcher') mountedSwitcher++; },
        unmount() {}
      };
    }
  };
  p.context.__agyPanels = env => {
    capturedEnv = env;
    return { Page: () => null, Sidebar: () => null, AccountSwitcher: () => null, dispose() {} };
  };
  let currentCap = { email: 'Remote@Example.com', name: 'Remote User' };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.capabilities = () => currentCap;
  p.context.__agyNativeAdapter.startAccountLogin = async () => {
    currentCap = { email: 'remote3@example.com', name: 'Remote Three' };
  };
  p.context.__agyNativeAdapter.reconnectSshWindow = async (host, opts) => {
    reconnectCalls.push({ host, opts });
    return { reconnected: false, manualReconnectRequired: true };
  };
  p.context.__agyNativeAdapter.service = () => ({
    retrieveUserQuotaSummary: async () => ({
      response: {
        groups: [{
          displayName: 'Gemini Models',
          buckets: [{ bucketId: 'g-5h', window: '5h', remaining: { case: 'remainingFraction', value: quotaRemaining }, resetTime: null }]
        }]
      }
    })
  });
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    calls.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, multiAccount: true, accountSwitcher: true, autoSwitchAccount: true });
      } else if (req.method === 'accounts.list' || req.method === 'accounts.syncActive') {
        p.context.__agyPowertoolsReceive(req.id, {
          isRemoteSsh: true,
          sshHost: 'devbox',
          sshManaged: true,
          remoteCredentialMode: 'oauth-standalone',
          canRecordQuota: true,
          confirmedQuotaEmail: 'confirmed-remote@example.com',
          vaultSupported: true,
          activeId: 'ssh-1',
          accounts: [
            { id: 'ssh-1', email: 'remote@example.com', name: 'Remote User', hasCredential: true, groups: [] },
            { id: 'ssh-2', email: 'remote2@example.com', name: 'Remote Two', hasCredential: true, groups: [] }
          ]
        });
      } else if (req.method === 'accounts.autoSwitchCandidate') {
        p.context.__agyPowertoolsReceive(req.id, autoSwitchCandidateReply);
      } else if (req.method === 'accounts.switch') {
        p.context.__agyPowertoolsReceive(req.id, {
          ok: true,
          isRemoteSsh: true,
          sshHost: 'devbox',
          sshManaged: true,
          sshReconnectRequired: true,
          sshUsesCustomConfig: false,
          relaunching: false,
          account: { id: 'ssh-2', email: 'remote2@example.com', name: 'Remote Two' },
          activeId: 'ssh-2',
          accounts: [
            { id: 'ssh-1', email: 'remote@example.com', name: 'Remote User', hasCredential: true, groups: [] },
            { id: 'ssh-2', email: 'remote2@example.com', name: 'Remote Two', hasCredential: true, groups: [] }
          ],
          vaultSupported: true
        });
      } else if (req.method === 'accounts.prepareAdd') {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, prevCredHash: 'h1', prevRefreshHash: 'r1' });
      } else if (req.method === 'accounts.completeAdd') {
        p.context.__agyPowertoolsReceive(req.id, {
          ok: true,
          isRemoteSsh: true,
          sshHost: 'devbox',
          sshManaged: true,
          sshReconnectRequired: true,
          sshUsesCustomConfig: true,
          account: { id: 'ssh-3', email: 'remote3@example.com', name: 'Remote Three' },
          activeId: 'ssh-3',
          accounts: [
            { id: 'ssh-1', email: 'remote@example.com', name: 'Remote User', hasCredential: true, groups: [] },
            { id: 'ssh-2', email: 'remote2@example.com', name: 'Remote Two', hasCredential: true, groups: [] },
            { id: 'ssh-3', email: 'remote3@example.com', name: 'Remote Three', hasCredential: true, groups: [] }
          ],
          vaultSupported: true
        });
      } else p.context.__agyPowertoolsReceive(req.id, { ok: true, estimates: [] });
    });
  };
  p.context.__agyInitialSettings = { enabled: true, multiAccount: true, accountSwitcher: true, autoSwitchAccount: true };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 40));

  assert.equal(p.document.documentElement.hasAttribute('data-agy-account-switcher'), true);
  assert.ok(mountedSwitcher >= 1);
  assert.equal(calls.some(c => c.method === 'accounts.list'), true);
  assert.equal(calls.some(c => c.method === 'accounts.syncActive'), true);
  assert.equal(p.context.__agyPowertools.accounts?.sshHost, 'devbox');
  assert.equal(p.context.__agyPowertools.accounts?.sshManaged, true);
  assert.equal(p.context.__agyPowertools.accounts?.remoteCredentialMode, 'oauth-standalone');

  // Verify windowStartedAtMs is floored performance.timeOrigin across state/dashboard/quota.observe/accounts.syncActive
  await capturedEnv.loadDashboard(true);
  await new Promise(resolve => setImmediate(resolve));
  const stateReq = calls.find(c => c.method === 'state');
  const dashReq = calls.find(c => c.method === 'dashboard');
  const syncReq = calls.find(c => c.method === 'accounts.syncActive');
  const obsReq = calls.find(c => c.method === 'quota.observe');
  assert.equal(stateReq?.windowStartedAtMs, 1730000123456);
  assert.equal(stateReq?.accountKey, 'remote@example.com');
  assert.equal(dashReq?.windowStartedAtMs, 1730000123456);
  assert.equal(syncReq?.windowStartedAtMs, 1730000123456);
  assert.equal(obsReq?.windowStartedAtMs, 1730000123456);
  assert.equal(obsReq?.accountKey, 'confirmed-remote@example.com');

  // Depleted SSH quota with sshManaged=true queries autoSwitchCandidate and respects autoSwitchDeferred
  quotaRemaining = 0;
  await capturedEnv.refreshAccountQuotas('ssh-1');
  await new Promise(r => setTimeout(r, 15));
  assert.equal(calls.some(c => c.method === 'accounts.autoSwitchCandidate'), true);
  assert.equal(calls.some(c => c.method === 'accounts.switch'), false);

  // Manual SSH switch triggers reconnectSshWindow with allowHostConnect=true when sshUsesCustomConfig=false
  const switchRes = await capturedEnv.switchAccount('ssh-2');
  assert.equal(switchRes.sshReconnectRequired, true);
  assert.equal(switchRes.manualReconnectRequired, true);
  assert.deepEqual(JSON.parse(JSON.stringify(reconnectCalls)), [{ host: 'devbox', opts: { allowHostConnect: true } }]);

  // startAddAccount on SSH triggers reconnectSshWindow with allowHostConnect=false when sshUsesCustomConfig=true
  const addRes = await capturedEnv.startAddAccount('Remote 3');
  assert.equal(addRes.sshReconnectRequired, true);
  assert.equal(addRes.manualReconnectRequired, true);
  assert.deepEqual(JSON.parse(JSON.stringify(reconnectCalls.at(-1))), { host: 'devbox', opts: { allowHostConnect: false } });

  p.context.__agyPowertools.dispose();
});

test('auto-check update banner shows one-click update/dismiss and optional autoInstallUpdates waits for idle same-major only (Issue #45)', async () => {
  const timeouts = [];
  const calls = [];
  let runningIds = ['busy-conv-1'];
  let remoteReply = {
    status: 'available',
    version: '2.98.0',
    releaseUrl: 'https://github.com/WhiteBr1ck/agy-powertools/releases/tag/v2.98.0',
    notes: '## 中文说明\n- **体验优化**：新增低频自动查更新与轻量提醒',
    canInstall: true,
    dismissedVersion: '',
    clientUpgraded: false
  };
  const makeEl = tag => {
    const el = {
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
      setAttribute() {},
      getAttribute: () => null,
      removeAttribute() {},
      addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn); },
      querySelector: () => null,
      querySelectorAll: () => []
    };
    return el;
  };
  const body = makeEl('body');
  const intervals = [];
  const settings = { enabled: true, autoCheckUpdates: true, autoInstallUpdates: false, language: 'zh-CN' };
  let capturedEnv = null;
  const ctx = vm.createContext({
    document: {
      readyState: 'complete',
      head: makeEl('head'),
      body,
      documentElement: { toggleAttribute() {}, removeAttribute() {}, setAttribute() {}, style: { setProperty() {}, removeProperty() {} } },
      createElement: tag => makeEl(tag),
      addEventListener() {},
      querySelector: () => null,
      querySelectorAll: () => []
    },
    window: { addEventListener() {}, removeEventListener() {} },
    navigator: { userAgent: 'Antigravity/2.36.0' },
    location: { pathname: '/c/conv-upd' },
    AbortController,
    React: { createElement: () => null, Fragment: 'fragment', useSyncExternalStore: (_, g) => g() },
    ReactDOM: { createRoot: () => ({ render() {}, unmount() {} }) },
    HC: () => null,
    __agyPanels: env => { capturedEnv = env; return { dispose() {} }; },
    __agyInitialSettings: { ...settings },
    __agyNativeAdapter: {
      wrap: el => el,
      installPage: () => true,
      executionState: () => ({ conversationId: 'conv-upd', status: 1 }),
      runningConversationIds: () => runningIds,
      capabilities: () => ({}),
      setEnabled() {}, setStageUpdates() {}, setEfficientIO() {}, setContextLimit() {}, setSidebarProjectLimit() {},
      dispose() {}
    },
    __agyPowertoolsHost: raw => {
      const msg = JSON.parse(raw);
      calls.push(msg);
      if (msg.method === 'settings.get') ctx.__agyPowertoolsReceive(msg.id, { ...settings });
      else if (msg.method === 'settings.set') { Object.assign(settings, msg.settings); ctx.__agyPowertoolsReceive(msg.id, { ...settings }); }
      else if (msg.method === 'update.autoCheck') ctx.__agyPowertoolsReceive(msg.id, { ...remoteReply });
      else if (msg.method === 'update.dismiss') { remoteReply.dismissedVersion = msg.version; ctx.__agyPowertoolsReceive(msg.id, { ...remoteReply }); }
      else if (msg.method === 'update.install') ctx.__agyPowertoolsReceive(msg.id, { status: 'preparing', version: msg.version });
      else if (msg.method === 'update.status') ctx.__agyPowertoolsReceive(msg.id, { status: 'completed', version: '2.98.0' });
      else ctx.__agyPowertoolsReceive(msg.id, {});
    },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: (fn, ms) => { const item = { fn, ms, cleared: false }; intervals.push(item); return intervals.length; },
    clearInterval: id => { if (intervals[id - 1]) intervals[id - 1].cleared = true; },
    setTimeout: (fn, ms) => { const item = { fn, ms, cleared: false }; timeouts.push(item); return timeouts.length; },
    clearTimeout: id => { if (timeouts[id - 1]) timeouts[id - 1].cleared = true; }
  });
  vm.runInContext(source, ctx);
  await new Promise(r => setImmediate(r));

  // Trigger startup 15s update check timer
  const startupCheck = timeouts.find(t => t.ms === 15000 && !t.cleared);
  assert.ok(startupCheck);
  startupCheck.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  const autoReq = calls.find(c => c.method === 'update.autoCheck');
  assert.ok(autoReq);
  assert.equal(autoReq.clientVersion, '2.36.0');
  const banner = body.children.find(c => c.dataset?.testid === 'agy-update-prompt-banner' && c.isConnected);
  assert.ok(banner, 'expected bottom-right update reminder banner');
  const walk = (node, pred) => {
    if (!node) return null;
    if (pred(node)) return node;
    for (const c of node.children || []) { const hit = walk(c, pred); if (hit) return hit; }
    return null;
  };
  assert.ok(walk(banner, n => n.dataset?.testid === 'agy-update-banner-install'));
  const dismissBtn = walk(banner, n => n.dataset?.testid === 'agy-update-banner-dismiss');
  assert.ok(dismissBtn);

  // Clicking dismiss persists update.dismiss and removes banner
  for (const fn of dismissBtn.listeners.get('click') || []) fn();
  await new Promise(r => setImmediate(r));
  assert.equal(calls.some(c => c.method === 'update.dismiss' && c.version === '2.98.0'), true);
  assert.equal(banner.isConnected, false);

  // New version arrives + autoInstallUpdates enabled -> waits while runningIds non-empty, then auto-installs once idle
  remoteReply = { ...remoteReply, version: '2.99.0', dismissedVersion: '' };
  await capturedEnv.change({ autoInstallUpdates: true });
  await capturedEnv.checkForUpdateNotice({ force: true });
  assert.equal(calls.some(c => c.method === 'update.install'), false, 'must wait while a turn is running');

  runningIds = [];
  const mainPoll = intervals.find(i => i.ms === 2000 && !i.cleared);
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(calls.some(c => c.method === 'update.install' && c.version === '2.99.0'), true);

  ctx.__agyPowertools.dispose();
});

test('native-ui retries applyOptions after transient boot failure and re-applies adapter options on remote settingsChanged (Issue #66)', async () => {
  const source = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');
  const intervals = [];
  let failSetEnabledCount = 3; // Fail initial boot applyOptions + mount() refresh + queued startup refresh
  const applied = { enabled: null, stageUpdates: null, efficientIO: null, contextLimit: null, sidebarProjectLimit: null };
  let remoteSettings = { enabled: true, stageUpdates: true, efficientIO: false, contextLimit: 500000, sidebarProjectLimit: 5 };
  let settingsGetCount = 0;

  const ctx = vm.createContext({
    document: {
      readyState: 'complete',
      visibilityState: 'visible',
      title: 'Antigravity (SSH: remote-box)',
      head: { append() {}, appendChild() {}, querySelector: () => null },
      body: { append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [] },
      documentElement: { toggleAttribute() {}, removeAttribute() {}, setAttribute() {}, style: { setProperty() {}, removeProperty() {} } },
      createElement: () => ({ dataset: {}, style: {}, remove() {} }),
      addEventListener() {},
      querySelector: () => null,
      querySelectorAll: () => []
    },
    window: { addEventListener() {}, removeEventListener() {} },
    navigator: { userAgent: 'Antigravity/2.35.2' },
    location: { pathname: '/c/conv-ssh-66' },
    AbortController,
    React: { createElement: () => null, Fragment: 'fragment', useSyncExternalStore: (_, g) => g() },
    ReactDOM: { createRoot: () => ({ render() {}, unmount() {} }) },
    HC: () => null,
    __agyInitialSettings: { ...remoteSettings },
    __agyNativeAdapter: {
      wrap: el => el,
      installPage: () => true,
      executionState: () => ({ conversationId: 'conv-ssh-66', status: 2 }),
      runningConversationIds: () => ['conv-ssh-66'],
      capabilities: () => ({}),
      setEnabled(v) {
        if (failSetEnabledCount > 0) { failSetEnabledCount--; throw new Error('Antigravity conversation service is unavailable'); }
        applied.enabled = v;
      },
      setStageUpdates(v) { applied.stageUpdates = v; },
      setEfficientIO(v) { applied.efficientIO = v; },
      setContextLimit(v) { applied.contextLimit = v; },
      setSidebarProjectLimit(v) { applied.sidebarProjectLimit = v; },
      dispose() {}
    },
    __agyPowertoolsHost: raw => {
      const msg = JSON.parse(raw);
      if (msg.method === 'settings.get') {
        settingsGetCount++;
        ctx.__agyPowertoolsReceive(msg.id, { ...remoteSettings });
      } else if (msg.method === 'state') {
        ctx.__agyPowertoolsReceive(msg.id, {
          conversationId: 'conv-ssh-66',
          turns: [],
          requests: [],
          errors: [],
          contextWindow: {},
          telemetry: {},
          progress: {},
          settings: { ...remoteSettings }
        });
      } else {
        ctx.__agyPowertoolsReceive(msg.id, {});
      }
    },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: (fn, ms) => { const item = { fn, ms, cleared: false }; intervals.push(item); return intervals.length; },
    clearInterval: id => { if (intervals[id - 1]) intervals[id - 1].cleared = true; },
    setTimeout: () => 1,
    clearTimeout() {}
  });

  vm.runInContext(source, ctx);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  // Initial sync applyOptions and startup refresh attempts all threw -> settingsLoaded must remain false so next poll retries.
  assert.ok(settingsGetCount >= 1);
  assert.equal(applied.stageUpdates, null);

  const beforeRetryCount = settingsGetCount;
  const mainPoll = intervals.find(i => i.ms === 2000 && !i.cleared);
  assert.ok(mainPoll);
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  assert.equal(settingsGetCount, beforeRetryCount + 1);
  assert.equal(applied.enabled, true);
  assert.equal(applied.stageUpdates, true);
  assert.equal(applied.efficientIO, false);
  assert.equal(applied.contextLimit, 500000);
  assert.equal(applied.sidebarProjectLimit, 5);

  // Simulate another window updating settings; state poll returns updated settings and must re-apply adapter options.
  remoteSettings = { enabled: true, stageUpdates: false, efficientIO: true, contextLimit: 1000000, sidebarProjectLimit: 3 };
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  assert.equal(applied.stageUpdates, false);
  assert.equal(applied.efficientIO, true);
  assert.equal(applied.contextLimit, 1000000);
  assert.equal(applied.sidebarProjectLimit, 3);

  ctx.__agyPowertools.dispose();
});

test('management Page scrolls within its tab viewport, keeps its header fixed, and resets scroll on tab switch', () => {
  const panelsCode = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const styles = [];
  const states = [];
  const refs = [];
  const effects = [];
  let stateIdx = 0;
  let refIdx = 0;
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useId: () => 'id-1',
    useState: init => {
      const i = stateIdx++;
      if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
      return [states[i], val => { states[i] = typeof val === 'function' ? val(states[i]) : val; }];
    },
    useRef: init => {
      const i = refIdx++;
      if (!(i in refs)) refs[i] = { current: init };
      return refs[i];
    },
    useEffect: (fn, deps) => { effects.push({ fn, deps }); },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  const wrapTag = name => ({ children, ...p }) => React.createElement(name, p, ...(Array.isArray(children) ? children : [children]));
  const ctx = vm.createContext({
    React,
    Intl,
    URL,
    document: {
      createElement: tag => ({ tagName: tag, dataset: {}, textContent: '', remove() {} }),
      head: { append: node => styles.push(node) }
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    __agyDashboard: {
      dateRange: () => ({ preset: 'weeklyQuota', start: 0, end: 1, activePools: [], status: 'unstarted' }),
      summarizeRequests: () => ({ requests: [], success: 0, errors: 0, tokens: 0, inputTokens: 0, cacheReadTokens: 0, outputTokens: 0, cost: 0, priced: 0, points: [], models: [] }),
      distributionModels: () => [],
      subscriptionIdentity: () => ({ family: 'pro', style: 'pro', label: 'Pro' }),
      annotateCacheAnomalies: () => new Map()
    },
    setInterval: () => 1,
    clearInterval: () => {},
    Uy: 'button',
    Sy: 'tooltip',
    dq: ({ name }) => ({ type: 'icon', props: { name }, children: [] }),
    kT: wrapTag('kT'),
    lT: wrapTag('lT'),
    mT: wrapTag('mT'),
    nT: wrapTag('nT'),
    HC: wrapTag('HC'),
    IC: wrapTag('IC'),
    JC: wrapTag('JC'),
    VP: wrapTag('VP'),
    TP: wrapTag('TP'),
    UP: wrapTag('UP'),
    XP: wrapTag('XP')
  });
  vm.runInContext(panelsCode, ctx);
  let mockDashboard = null;
  const panels = ctx.__agyPanels({
    t: v => v,
    options: () => ({ enabled: true, titlebarQuickPanel: true, language: 'zh-CN', multiAccount: false }),
    dashboard: () => mockDashboard,
    loadDashboard: () => Promise.resolve(null),
    subscribe: () => () => {},
    revision: () => 0,
    consumeRequestedTab: () => '',
    state: () => null,
    capabilities: () => ({ models: [] })
  });

  assert.equal(styles.length, 1);
  const css = styles[0].textContent;
  assert.match(css, /\.pt-header-wrap\{[^}]*position:relative;z-index:20;/);
  assert.match(css, /\.pt-header-wrap\[data-scrolled\]\{border-bottom-color:var\(--border\)\}/);
  assert.match(css, /\.pt-page\[data-sticky-filter=true\] \.pt-header-wrap\[data-scrolled\]\{border-bottom-color:transparent\}/);
  assert.match(css, /\.pt-page \.pt-filter-bar\{position:sticky;top:0;z-index:19;background:var\(--background\);padding:16px 4px 12px;margin:0 -4px;/);
  assert.match(css, /\.pt-page\[data-sticky-filter=true\]\[data-scrolled\] \.pt-filter-bar\{border-bottom-color:var\(--border\)\}/);
  assert.doesNotMatch(css, /\[data-scrolled=true\]/);
  assert.match(css, /\.pt-page\{[^}]*grid-template-rows:auto minmax\(0,1fr\);overflow:clip;/);
  assert.match(css, /\.pt-page\[data-sticky-filter=true\] \.pt-content\{padding-top:0;scroll-padding-top:64px\}/);
  assert.doesNotMatch(css, /\.pt-qp[^{]*\.pt-filter-bar/);

  stateIdx = 0;
  refIdx = 0;
  effects.length = 0;
  const tree = panels.Page();
  assert.equal(tree.props['data-testid'], 'agy-management-page');
  assert.equal(tree.props.className, 'pt-page');
  assert.equal(tree.props['data-sticky-filter'], 'true');
  const [headerWrap, content] = tree.children;
  assert.equal(headerWrap.props['data-testid'], 'agy-management-header');
  assert.equal(headerWrap.props.className, 'pt-header-wrap');
  assert.equal(content.props.className, 'pt-content');

  const pageListeners = new Map();
  const pageAttrs = new Map();
  const pageEl = {
    toggleAttribute: (name, force) => {
      if (force === undefined ? !pageAttrs.has(name) : force) pageAttrs.set(name, '');
      else pageAttrs.delete(name);
    },
    hasAttribute: name => pageAttrs.has(name),
    getAttribute: name => pageAttrs.has(name) ? pageAttrs.get(name) : null
  };
  const contentEl = {
    scrollTop: 0,
    removeAttribute() {},
    addEventListener: (type, fn) => {
      if (!pageListeners.has(type)) pageListeners.set(type, []);
      pageListeners.get(type).push(fn);
    },
    removeEventListener: (type, fn) => {
      const list = pageListeners.get(type) || [];
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }
  };
  const wrapAttrs = new Map();
  const headerWrapEl = {
    toggleAttribute: (name, force) => {
      if (force === undefined ? !wrapAttrs.has(name) : force) wrapAttrs.set(name, '');
      else wrapAttrs.delete(name);
    },
    hasAttribute: name => wrapAttrs.has(name),
    getAttribute: name => wrapAttrs.has(name) ? wrapAttrs.get(name) : null
  };
  tree.props.ref.current = pageEl;
  headerWrap.props.ref.current = headerWrapEl;
  content.props.ref.current = contentEl;

  const cleanups = effects.map(e => e.fn()).filter(fn => typeof fn === 'function');
  assert.equal(pageListeners.get('scroll')?.length, 1);
  assert.equal(pageEl.hasAttribute('data-scrolled'), false);
  assert.equal(headerWrapEl.hasAttribute('data-scrolled'), false);

  contentEl.scrollTop = 48;
  for (const fn of pageListeners.get('scroll')) fn();
  assert.equal(pageEl.hasAttribute('data-scrolled'), true);
  assert.equal(pageEl.getAttribute('data-scrolled'), '');
  assert.equal(headerWrapEl.hasAttribute('data-scrolled'), true);
  assert.equal(headerWrapEl.getAttribute('data-scrolled'), '');

  contentEl.scrollTop = 2;
  for (const fn of pageListeners.get('scroll')) fn();
  assert.equal(pageEl.hasAttribute('data-scrolled'), false);
  assert.equal(headerWrapEl.hasAttribute('data-scrolled'), false);

  // Switching tabs resets scrollTop and clears data-scrolled on both page and headerWrap
  contentEl.scrollTop = 120;
  for (const fn of pageListeners.get('scroll')) fn();
  assert.equal(pageEl.hasAttribute('data-scrolled'), true);
  assert.equal(headerWrapEl.hasAttribute('data-scrolled'), true);
  const headerNode = headerWrap.children[0];
  const toolbarNode = headerNode.children[1];
  const tabsComp = toolbarNode.children[0];
  const tabsTree = tabsComp.type(tabsComp.props);
  const requestsBtn = tabsTree.children.find(c => c.props?.['data-testid'] === 'agy-tab-requests');
  assert.ok(requestsBtn);
  requestsBtn.props.onClick();
  assert.equal(states[0], 'requests');
  assert.equal(contentEl.scrollTop, 0);
  assert.equal(pageEl.hasAttribute('data-scrolled'), false);
  assert.equal(headerWrapEl.hasAttribute('data-scrolled'), false);

  // Switching to settings clears data-sticky-filter; overview/requests/errors keep it and render .pt-filter-bar
  mockDashboard = { requests: [], errors: [], activeAccountEmail: '' };
  const findByTestId = (node, tid) => {
    if (!node || typeof node !== 'object') return null;
    if (node.props?.['data-testid'] === tid) return node;
    for (const child of Array.isArray(node.children) ? node.children : [node.children]) {
      const hit = findByTestId(child, tid);
      if (hit) return hit;
    }
    return null;
  };
  const renderTab = tabName => {
    states[0] = tabName;
    stateIdx = 0;
    refIdx = 0;
    return panels.Page();
  };
  const reqPage = renderTab('requests');
  assert.equal(reqPage.props['data-sticky-filter'], 'true');
  const reqComp = reqPage.children[1].children[1].children[0];
  stateIdx = 10;
  const reqTree = reqComp.type(reqComp.props);
  assert.match(findByTestId(reqTree, 'agy-requests-filter-bar')?.props?.className || '', /\bpt-filter-bar\b/);

  const errPage = renderTab('errors');
  assert.equal(errPage.props['data-sticky-filter'], 'true');
  const errComp = errPage.children[1].children[1].children[0];
  stateIdx = 20;
  const errTree = errComp.type(errComp.props);
  assert.match(findByTestId(errTree, 'agy-errors-filter-bar')?.props?.className || '', /\bpt-filter-bar\b/);

  const ovPage = renderTab('overview');
  assert.equal(ovPage.props['data-sticky-filter'], 'true');
  const ovComp = ovPage.children[1].children[1].children[0];
  stateIdx = 30;
  const ovTree = ovComp.type(ovComp.props);
  assert.match(findByTestId(ovTree, 'agy-overview-filter-bar')?.props?.className || '', /\bpt-filter-bar\b/);

  const settingsPage = renderTab('settings');
  assert.equal(settingsPage.props['data-sticky-filter'], undefined);

  // QuickPopover uses .pt-qp / .pt-qp-scroll rather than .pt-page, keeping sticky filter bars scoped to .pt-page only
  stateIdx = 50;
  refIdx = 50;
  let qpTree = panels.QuickPopover();
  qpTree.children[0].props.onOpenChange(true);
  stateIdx = 50;
  refIdx = 50;
  qpTree = panels.QuickPopover();
  const qpCard = qpTree.children[0].children[1].children[0];
  assert.equal(qpCard.props.className, 'pt-qp');
  assert.equal(qpCard.props['data-sticky-filter'], undefined);
  assert.equal(qpCard.children[1].props['data-testid'], 'agy-quick-body');
  assert.equal(qpCard.children[1].props.className, 'pt-qp-scroll');
  assert.equal(findByTestId(qpTree, 'agy-management-page'), null);

  for (const cleanup of cleanups) cleanup();
  assert.equal(pageListeners.get('scroll')?.length, 0);
  panels.dispose();
});

test('state polling passes knownRev and short-circuits unchanged replies, conversation switch avoids .pt-outline flash, and running turn cancels stranded inline edit (Issues #62, #74, #70)', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-a';
  const intervals = [];
  const timeouts = [];
  let fakeNow = 1_795_900_000_000;
  p.context.Date = class extends Date { static now() { return fakeNow; } };
  p.context.setInterval = (fn, ms) => { const entry = { fn, ms, cleared: false }; intervals.push(entry); return intervals.length; };
  p.context.clearInterval = id => { if (intervals[id - 1]) intervals[id - 1].cleared = true; };
  p.context.setTimeout = (fn, ms) => { const entry = { fn, ms, cleared: false }; timeouts.push(entry); return timeouts.length; };
  p.context.clearTimeout = id => { if (timeouts[id - 1]) timeouts[id - 1].cleared = true; };

  let outlineRenders = 0;
  let hasNativeNav = false;
  const overviewEl = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const viewEl = {
    isConnected: true,
    children: [],
    insertBefore(n) { n.isConnected = true; this.children.push(n); },
    querySelector: sel => (sel === '[data-testid="conversation-navigator"]' && hasNativeNav ? { isConnected: true } : null)
  };
  p.document.querySelector = sel => {
    if (sel === '[data-testid="overview-panel"]') return overviewEl;
    if (sel === '[data-testid="conversation-view"]') return viewEl;
    return null;
  };
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render() { if (mount.dataset?.agyPowertoolsRoot === 'outline') outlineRenders++; },
        unmount() {}
      };
    }
  };
  let capturedEnv = null;
  p.context.__agyPanels = env => {
    capturedEnv = env;
    return { Page: () => null, Sidebar: () => null, Outline: () => null, Progress: () => null, dispose() {} };
  };
  p.context.__agyNativeAdapter.installPage = () => true;

  let execState = { conversationId: 'conv-a', status: 1 };
  const cancelEditOpts = [];
  let pendingEditObj = { cascadeId: 'conv-a', submitting: false };
  Object.defineProperty(p.context.__agyNativeAdapter, 'pendingEdit', { get: () => pendingEditObj, configurable: true });
  p.context.__agyNativeAdapter.cancelEdit = opts => { cancelEditOpts.push(opts); pendingEditObj = null; };
  p.context.__agyNativeAdapter.executionState = () => execState;

  const stateReqs = [];
  const resetReqs = [];
  let revA = 11;
  let serverSettings = { enabled: true, keepTurnOutline: true, language: 'zh-CN' };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, serverSettings);
      else if (req.method === 'settings.reset') {
        resetReqs.push(req);
        serverSettings = { enabled: true, keepTurnOutline: true, language: 'en' };
        p.context.__agyPowertoolsReceive(req.id, serverSettings);
      }
      else if (req.method === 'state') {
        stateReqs.push(req);
        if (req.conversationId === 'conv-a' && req.knownRev === revA) {
          p.context.__agyPowertoolsReceive(req.id, { unchanged: true, conversationId: 'conv-a', stateRev: revA });
        } else {
          p.context.__agyPowertoolsReceive(req.id, {
            conversationId: req.conversationId,
            stateRev: req.conversationId === 'conv-a' ? revA : 22,
            settings: serverSettings,
            turns: [{ turnNumber: 1, status: 'complete' }, { turnNumber: 2, status: 'complete' }],
            contextWindow: {},
            telemetry: {},
            requests: []
          });
        }
      } else {
        p.context.__agyPowertoolsReceive(req.id, {});
      }
    });
  };
  p.context.__agyDefaultSettings = { language: 'en' };
  p.context.__agyInitialSettings = { enabled: true, keepTurnOutline: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  // 1. Issue #62: second poll sends knownRev: 11 and cleanly handles { unchanged: true }
  const mainPoll = intervals.find(i => i.ms === 2000 && !i.cleared);
  fakeNow += 7000;
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(stateReqs.at(-1).knownRev, 11);

  // 1b. Settings-only revision bump (same stateValueSig!) MUST still advance state.stateRev so next poll sends knownRev: 12
  revA = 12;
  serverSettings = { ...serverSettings, compact: false };
  fakeNow += 7000;
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  fakeNow += 7000;
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(stateReqs.at(-1).knownRev, 12, 'settings-only state reply must still advance state.stateRev');

  // 1c. Restore defaults calls backend settings.reset and keeps backend OS default language ('en') instead of hardcoded 'zh-CN'
  assert.equal(capturedEnv.defaults.language, 'en');
  await capturedEnv.resetSettings();
  assert.equal(resetReqs.length, 1);
  assert.equal(capturedEnv.options().language, 'en');

  // 2. Issue #70: when conv-a enters running state while an unsubmitted pendingEdit is open,
  // cancelEdit restores composer home AND preserves pre-edit draft/attachments (restoreDraft: true)
  execState = { conversationId: 'conv-a', status: 2 };
  fakeNow += 7000;
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  assert.equal(cancelEditOpts.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(cancelEditOpts[0])), { restoreDraft: true });

  // 3. Issue #74: switching from conv-a -> conv-b suppresses fallback .pt-outline during the 220ms grace window;
  // when native conversation-navigator mounts within that window, fallback outline is never mounted!
  const rendersBeforeSwitch = outlineRenders;
  execState = { conversationId: 'conv-b', status: 1 };
  p.context.location.pathname = '/c/conv-b';
  fakeNow += 1000;
  mainPoll.fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(outlineRenders, rendersBeforeSwitch, 'must not flash fallback .pt-outline immediately on conversation switch');
  hasNativeNav = true;
  fakeNow += 300;
  const graceTimer = timeouts.find(t => t.ms === 230 && !t.cleared);
  if (graceTimer) graceTimer.fn();
  const mountDebounce = timeouts.at(-1);
  if (mountDebounce && !mountDebounce.cleared) mountDebounce.fn();
  assert.equal(outlineRenders, rendersBeforeSwitch, 'native conversation-navigator appeared so fallback outline must stay unmounted');

  p.context.__agyPowertools.dispose();
});

test('composer popover buttons retain accessible names without hover tips', () => {
  for (const id of ['agy-context-ring-trigger', 'agy-subagent-context-ring-trigger', 'agy-speed-stats-trigger']) {
    const index = source.indexOf(`'data-testid': '${id}'`);
    assert.notEqual(index, -1);
    const props = source.slice(source.lastIndexOf('h(Uy, {', index), source.indexOf('}, h(', index));
    assert.match(props, /'aria-label': t\('[^']+'\)/);
    assert.doesNotMatch(props, /data-pt-tip/);
  }
});

test('Issue #89: composer ring skips re-renders on popover-only changes while open popovers stay live', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-ime-89';
  const intervals = [];
  let fakeNow = 1_795_950_000_000;
  p.context.Date = class extends Date { static now() { return fakeNow; } };
  p.context.setInterval = (fn, ms) => { const entry = { fn, ms }; intervals.push(entry); return intervals.length; };
  p.context.clearInterval = () => {};

  let ringRenders = 0;
  let lastRingEl = null;
  const card = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const flexParent = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const model = {
    isConnected: true,
    textContent: 'Gemini 4 Carbon',
    parentElement: flexParent,
    nextSibling: null,
    closest: sel => sel === '.surface-composer-card' ? card : null
  };
  p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [model] : []);
  p.context.getComputedStyle = () => ({ display: 'flex' });
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useEffect() {},
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = () => null;
  p.context.IC = 'IC';
  p.context.JC = 'JC';
  p.context.Uy = 'Uy';
  p.context.k0 = 'k0';
  p.context.__agyDashboard = { cacheObservation: () => null };
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(tree) {
          if (mount.dataset?.agyPowertoolsRoot === 'ring') {
            ringRenders++;
            lastRingEl = tree;
          }
        },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-ime-89';
  p.context.__agyNativeAdapter.executionState = () => ({ conversationId: 'conv-ime-89', status: 2 });

  const serverState = {
    conversationId: 'conv-ime-89',
    modelName: 'Gemini 4 Carbon',
    costUsd: 0.05,
    contextWindow: {
      usedTokens: 50000,
      maxTokens: 1000000,
      usedPercent: 5,
      inputTokens: 1000,
      cacheReadTokens: 49000,
      compactedPending: false,
      compactions: 0,
      categories: [{ key: 'chat', label: 'Chat Messages', tokens: 50000, percent: 5 }],
      models: []
    },
    telemetry: {
      turnCount: 1,
      stepCount: 3,
      totalTokens: 50000,
      requestCount: 2,
      errorCount: 0,
      toolCount: 1,
      tps: 55,
      peakTps: 60,
      latestTps: 55,
      cacheHitPercent: 98,
      inputTokens: 1000,
      cacheReadTokens: 49000,
      outputTokens: 200,
      thinkingTokens: 0,
      modelTimeMs: 1000,
      toolTimeMs: 500,
      avgTtftMs: 200
    },
    progress: { status: 'running', phase: 'tools', toolCount: 1, recentActivity: [], tasks: [] },
    turns: [{ turnNumber: 1, status: 'running' }],
    requests: [{ id: 'req-1', timestampMs: fakeNow - 2000 }],
    errors: []
  };

  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(serverState)));
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 25));

  assert.ok(ringRenders >= 1);
  const initialRingTree = lastRingEl.type(lastRingEl.props);
  const collectText = node => {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    if (typeof node === 'object') {
      if (typeof node.type === 'function') return collectText(node.type(node.props));
      return collectText(node.children);
    }
    return '';
  };
  const findNode = (node, pred) => {
    if (!node || typeof node !== 'object') return null;
    if (pred(node)) return node;
    for (const c of Array.isArray(node.children) ? node.children : [node.children]) {
      const hit = findNode(c, pred);
      if (hit) return hit;
    }
    return null;
  };
  const ctxPopup = findNode(initialRingTree, n => n.props?.['data-testid'] === 'agy-context-popup');
  const statsPopup = findNode(initialRingTree, n => n.props?.['data-testid'] === 'agy-stats-popup');
  const ctxDetailsEl = ctxPopup.children[0];
  const statsDetailsEl = statsPopup.children[0];
  assert.equal(typeof ctxDetailsEl.type, 'function');
  assert.equal(typeof statsDetailsEl.type, 'function');

  const mainPoll = intervals.find(i => i.ms === 2000);
  const poll = async () => {
    fakeNow += 2000;
    mainPoll.fn();
    await new Promise(r => setTimeout(r, 20));
  };

  // Mutate popover-only fields (stepCount, toolCount, costUsd, cacheReadTokens, peakTps, compactions)
  // while keeping closed composer trigger values (usedPercent, compactedPending, latestTps) unchanged.
  const rendersBeforePopoverChanges = ringRenders;
  serverState.costUsd = 0.42;
  serverState.contextWindow.cacheReadTokens = 48500;
  serverState.contextWindow.inputTokens = 1500;
  serverState.contextWindow.compactions = 1;
  serverState.telemetry.stepCount = 14;
  serverState.telemetry.toolCount = 9;
  serverState.telemetry.peakTps = 112;
  serverState.telemetry.totalTokens = 92000;
  await poll();

  assert.equal(ringRenders, rendersBeforePopoverChanges, 'popover-only telemetry changes must not re-render composer ring root');

  // Re-rendering already-mounted popovers with their original stale data prop must read fresh live state via stateForConversation()
  const freshCtxText = collectText(ctxDetailsEl.type(ctxDetailsEl.props));
  assert.match(freshCtxText, /已压缩 1 次/);
  assert.match(freshCtxText, /48\.5k/);
  assert.match(freshCtxText, /1\.5k/);

  const freshStatsText = collectText(statsDetailsEl.type(statsDetailsEl.props));
  assert.match(freshStatsText, /1 \/ 14/);
  assert.match(freshStatsText, /92\.0k/);
  assert.match(freshStatsText, /\$0\.42/);
  assert.match(freshStatsText, /112 tok\/s/);

  // Subagent ContextDetails must keep using its own passed stats rather than main conversation state
  const subCtxText = collectText(ctxDetailsEl.type({
    isSubagent: true,
    data: {
      conversationId: 'conv-ime-89',
      contextWindow: { usedTokens: 12000, maxTokens: 200000, usedPercent: 6, compactions: 3, categories: [] },
      telemetry: {}
    }
  }));
  assert.match(subCtxText, /已压缩 3 次/);
  assert.match(subCtxText, /已使用 6%/);

  // Mutating closed-button visible fields MUST re-render the composer ring root
  serverState.contextWindow.usedPercent = 6.5;
  await poll();
  assert.equal(ringRenders, rendersBeforePopoverChanges + 1);

  serverState.contextWindow.compactedPending = true;
  await poll();
  assert.equal(ringRenders, rendersBeforePopoverChanges + 2);

  serverState.telemetry.latestTps = 72;
  await poll();
  assert.equal(ringRenders, rendersBeforePopoverChanges + 3);

  p.context.__agyPowertools.dispose();
});

test('PR #92: update RPC methods use 18000 ms timeout alongside pricing.refresh', async () => {
  const p = page(true);
  const timeoutByMethod = new Map();
  let pendingMs = 0;
  p.context.setTimeout = (_fn, ms) => { pendingMs = ms; return 1; };
  let capturedEnv = null;
  p.context.__agyPanels = env => { capturedEnv = env; return { dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (!timeoutByMethod.has(req.method)) timeoutByMethod.set(req.method, pendingMs);
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { ok: true }));
  };
  p.context.__agyInitialSettings = { enabled: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));

  for (const method of ['pricing.refresh', 'update.check', 'update.autoCheck', 'update.install', 'settings.export']) {
    pendingMs = 0;
    await capturedEnv.request(method, { version: '2.17.0' });
  }
  assert.equal(timeoutByMethod.get('pricing.refresh'), 18000);
  assert.equal(timeoutByMethod.get('update.check'), 18000);
  assert.equal(timeoutByMethod.get('update.autoCheck'), 18000);
  assert.equal(timeoutByMethod.get('update.install'), 18000);
  assert.equal(timeoutByMethod.get('settings.export'), 10000);

  p.context.__agyPowertools.dispose();
});

test('Issue #88: exportSettings/importSettings handle downloads, size guards, cross-OS missing fonts, and Settings UI renders clean feedback without middle dots', async () => {
  // Part A: native-ui env.exportSettings & env.importSettings
  const p = fontPage({ enabled: true, compact: true, language: 'zh-CN', pricingMode: 'standard', proxyEnabled: false, proxyUrl: '' });
  const downloads = [];
  const revokedUrls = [];
  let createdBlobText = '';
  p.context.Blob = class MockBlob {
    constructor(parts, opts) { this.parts = parts; this.type = opts?.type || ''; createdBlobText = parts.join(''); }
  };
  p.context.URL = {
    createObjectURL: () => 'blob:mock-settings-1',
    revokeObjectURL: url => { revokedUrls.push(url); }
  };
  const origCreateEl = p.document.createElement;
  p.document.createElement = tag => {
    if (tag === 'a') {
      const a = { tagName: 'A', style: {}, clicked: false, removed: false, click() { this.clicked = true; downloads.push({ href: this.href, download: this.download }); }, remove() { this.removed = true; } };
      return a;
    }
    return origCreateEl(tag);
  };
  const rpcCalls = [];
  let storedSettings = { enabled: true, compact: true, language: 'zh-CN', pricingMode: 'standard', customFont: '', customFontWeight: 0 };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    rpcCalls.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.export') {
        p.context.__agyPowertoolsReceive(req.id, {
          format: 'agy-powertools-settings',
          schemaVersion: 1,
          pluginVersion: '2.16.9',
          exportedAt: '2026-11-27T00:00:00.000Z',
          settings: { ...storedSettings },
          strippedProxyAuth: true
        });
      } else if (req.method === 'settings.import') {
        const parsed = JSON.parse(req.payload);
        storedSettings = { ...storedSettings, ...parsed.settings };
        const importedKeys = Object.keys(parsed.settings || {});
        p.context.__agyPowertoolsReceive(req.id, {
          settings: { ...storedSettings },
          appliedCount: 4,
          importedKeys,
          skippedKeys: ['futureFlag'],
          strippedProxyAuth: true
        });
      } else if (req.method === 'settings.set') {
        storedSettings = { ...storedSettings, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, { ...storedSettings });
      } else if (req.method === 'i18n.pack') {
        p.context.__agyPowertoolsReceive(req.id, { pack: null, custom: [] });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ...storedSettings });
      }
    });
  };
  await new Promise(r => setImmediate(r));

  const expRes = await p.env.exportSettings();
  assert.equal(expRes.ok, true);
  assert.equal(expRes.strippedProxyAuth, true);
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].download, 'agy-powertools-settings.json');
  assert.equal(downloads[0].href, 'blob:mock-settings-1');
  assert.ok(createdBlobText.endsWith('\n'));
  const exportedObj = JSON.parse(createdBlobText);
  assert.equal(exportedObj.format, 'agy-powertools-settings');
  assert.equal(exportedObj.schemaVersion, 1);
  assert.equal('strippedProxyAuth' in exportedObj, false);

  await assert.rejects(() => p.env.importSettings('   '), /为空|empty/i);
  await assert.rejects(() => p.env.importSettings('a'.repeat(128 * 1024 + 1)), /128 KB/);

  const importPayload = JSON.stringify({
    format: 'agy-powertools-settings',
    schemaVersion: 1,
    settings: { compact: false, language: 'en', pricingMode: 'promo', customFont: 'PingFang SC', customFontWeight: 500 }
  });
  const impRes = await p.env.importSettings(importPayload);
  assert.equal(impRes.ok, true);
  assert.equal(impRes.appliedCount, 4);
  assert.deepEqual(Array.from(impRes.skippedKeys), ['futureFlag']);
  assert.equal(impRes.strippedProxyAuth, true);
  assert.equal(impRes.missingFont, 'PingFang SC');
  assert.equal(p.env.options().compact, false);
  assert.equal(p.env.options().language, 'en');
  assert.equal(p.env.options().pricingMode, 'promo');
  assert.equal(p.env.options().customFont, '');
  assert.equal(p.env.options().customFontWeight, 0);
  assert.equal(p.env.customFontError(), '');
  assert.ok(rpcCalls.some(c => c.method === 'settings.set' && c.settings?.customFont === '' && c.settings?.customFontWeight === 0));
  p.context.__agyPowertools.dispose();

  // Part B: native-panels Settings renders export/import controls and inline feedback without middle dots
  const panelsCode = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const states = [];
  const refs = [];
  let stateIdx = 0, refIdx = 0;
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useId: () => 'id-88',
    useState: init => {
      const i = stateIdx++;
      if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
      return [states[i], val => { states[i] = typeof val === 'function' ? val(states[i]) : val; }];
    },
    useRef: init => {
      const i = refIdx++;
      if (!(i in refs)) refs[i] = { current: init };
      return refs[i];
    },
    useEffect() {},
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  const wrapTag = name => ({ children, ...props }) => React.createElement(name, props, ...(Array.isArray(children) ? children : [children]));
  const panelCtx = vm.createContext({
    React,
    Intl,
    URL,
    document: { createElement: tag => ({ tagName: tag, dataset: {}, textContent: '', remove() {} }), head: { append() {} } },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    __agyDashboard: {
      dateRange: () => ({ preset: 'weeklyQuota', start: 0, end: 1, activePools: [], status: 'unstarted' }),
      summarizeRequests: () => ({ requests: [], success: 0, errors: 0, tokens: 0, inputTokens: 0, cacheReadTokens: 0, outputTokens: 0, cost: 0, priced: 0, points: [], models: [] }),
      distributionModels: () => [],
      subscriptionIdentity: () => ({ family: 'pro', style: 'pro', label: 'Pro' }),
      annotateCacheAnomalies: () => new Map()
    },
    setInterval: () => 1,
    clearInterval: () => {},
    Uy: 'button',
    Sy: 'tooltip',
    dq: ({ name }) => ({ type: 'icon', props: { name }, children: [] }),
    kT: wrapTag('kT'), lT: wrapTag('lT'), mT: wrapTag('mT'), nT: wrapTag('nT'),
    HC: wrapTag('HC'), IC: wrapTag('IC'), JC: wrapTag('JC'),
    VP: wrapTag('VP'), TP: wrapTag('TP'), UP: wrapTag('UP'), XP: wrapTag('XP')
  });
  vm.runInContext(panelsCode, panelCtx);

  let exportCalls = 0;
  const importPayloads = [];
  let importMode = 'ok';
  const currentOpts = { enabled: true, language: 'zh-CN', multiAccount: false, contextLimit: 0, sidebarProjectLimit: 0, overviewRange: 'weeklyQuota', pricingMode: 'standard' };
  const panels = panelCtx.__agyPanels({
    t: v => v,
    version: '2.16.9',
    defaults: { ...currentOpts },
    project: {},
    options: () => currentOpts,
    dashboard: () => null,
    loadDashboard: () => Promise.resolve(null),
    subscribe: () => () => {},
    revision: () => 0,
    consumeRequestedTab: () => 'settings',
    state: () => ({ contextWindow: { maxTokens: 1000000 } }),
    settingsError: () => '',
    customFontError: () => '',
    customFontNotice: () => '',
    fontInfo: () => ({}),
    capabilities: () => ({ models: [] }),
    change: async () => {},
    resetSettings: async () => {},
    exportSettings: async () => { exportCalls++; return { ok: true, strippedProxyAuth: true }; },
    importSettings: async raw => {
      importPayloads.push(raw);
      if (importMode === 'error') throw new Error('Invalid settings format');
      return { ok: true, appliedCount: 5, skippedKeys: [], strippedProxyAuth: true, missingFont: 'PingFang SC' };
    }
  });

  const findByTestId = (node, tid) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) {
      for (const item of node) { const hit = findByTestId(item, tid); if (hit) return hit; }
      return null;
    }
    if (node.props?.['data-testid'] === tid) return node;
    const extras = [node.props?.rightElement, node.props?.extraContent];
    for (const child of [...(Array.isArray(node.children) ? node.children : [node.children]), ...extras]) {
      const hit = findByTestId(child, tid);
      if (hit) return hit;
    }
    return null;
  };
  const renderSettings = () => {
    stateIdx = 0; refIdx = 0;
    const pageTree = panels.Page();
    const settingsComp = pageTree.children[1].children[1].children[0];
    stateIdx = 20; refIdx = 20;
    return settingsComp.type(settingsComp.props);
  };

  let tree = renderSettings();
  findByTestId(tree, 'agy-settings-cat-system').props.onClick();
  tree = renderSettings();
  const exportBtn = findByTestId(tree, 'agy-export-settings-btn');
  const importBtn = findByTestId(tree, 'agy-import-settings-btn');
  const importInput = findByTestId(tree, 'agy-import-settings-input');
  assert.ok(exportBtn);
  assert.ok(importBtn);
  assert.ok(importInput);
  assert.equal(importInput.props.accept, '.json,application/json');

  // Clicking export calls env.exportSettings and renders clean status without middle dots
  exportBtn.props.onClick();
  await new Promise(r => setImmediate(r));
  assert.equal(exportCalls, 1);
  tree = renderSettings();
  const exportStatus = findByTestId(tree, 'agy-settings-transfer-status');
  assert.ok(exportStatus);
  assert.equal(exportStatus.props.role, 'status');
  const exportMsg = exportStatus.children.join('');
  assert.match(exportMsg, /已导出配置/);
  assert.match(exportMsg, /代理账号密码/);
  assert.doesNotMatch(exportMsg, /[\u00b7\u2022\u2027\u30fb]/);

  // Clicking import triggers hidden file input click, and selecting a file calls env.importSettings
  let inputClicked = false;
  importInput.props.ref.current = { click() { inputClicked = true; }, value: 'backup.json' };
  importBtn.props.onClick();
  assert.equal(inputClicked, true);

  await importInput.props.onChange({
    target: {
      value: 'backup.json',
      files: [{ size: 42, text: async () => '{"format":"agy-powertools-settings"}' }]
    }
  });
  assert.deepEqual(importPayloads, ['{"format":"agy-powertools-settings"}']);
  tree = renderSettings();
  const importStatus = findByTestId(tree, 'agy-settings-transfer-status');
  assert.ok(importStatus);
  assert.equal(importStatus.props.role, 'status');
  const importMsg = importStatus.children.join('');
  assert.match(importMsg, /已导入配置/);
  assert.match(importMsg, /5/);
  assert.match(importMsg, /PingFang SC/);
  assert.match(importMsg, /代理账号密码/);
  assert.doesNotMatch(importMsg, /[\u00b7\u2022\u2027\u30fb]/);

  // Invalid file renders inline error alert with zero middle dots
  importMode = 'error';
  await importInput.props.onChange({
    target: {
      value: 'bad.json',
      files: [{ size: 12, text: async () => '{bad' }]
    }
  });
  tree = renderSettings();
  const errStatus = findByTestId(tree, 'agy-settings-transfer-status');
  assert.ok(errStatus);
  assert.equal(errStatus.props.role, 'alert');
  assert.equal(errStatus.props['data-tone'], 'error');
  const errMsg = errStatus.children.join('');
  assert.match(errMsg, /导入失败/);
  assert.match(errMsg, /Invalid settings format/);
  assert.doesNotMatch(errMsg, /[\u00b7\u2022\u2027\u30fb]/);

  panels.dispose();
});

test('partial import without customFont never invokes checkCustomFont or wipes existing customFont', async () => {
  const p = fontPage({ enabled: true, compact: true, language: 'zh-CN', customFont: 'Uninstalled Local Font', customFontWeight: 500 });
  let canvasMeasures = 0;
  const origCreate = p.document.createElement;
  p.document.createElement = tag => {
    if (tag !== 'canvas') return origCreate(tag);
    return {
      getContext: () => ({
        font: '',
        measureText() {
          canvasMeasures++;
          return { width: 100 };
        }
      })
    };
  };
  let stored = { enabled: true, compact: true, language: 'zh-CN', customFont: 'Uninstalled Local Font', customFontWeight: 500 };
  const setCalls = [];
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.import') {
        const parsed = JSON.parse(req.payload);
        stored = { ...stored, ...parsed.settings };
        p.context.__agyPowertoolsReceive(req.id, {
          settings: { ...stored },
          appliedCount: Object.keys(parsed.settings).length,
          importedKeys: Object.keys(parsed.settings),
          skippedKeys: [],
          strippedProxyAuth: false
        });
      } else if (req.method === 'settings.set') {
        setCalls.push(req.settings);
        stored = { ...stored, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else {
        p.context.__agyPowertoolsReceive(req.id, {});
      }
    });
  };
  await new Promise(r => setImmediate(r));
  canvasMeasures = 0;

  const res = await p.env.importSettings(JSON.stringify({
    format: 'agy-powertools-settings',
    schemaVersion: 1,
    settings: { compact: false }
  }));
  await new Promise(r => setImmediate(r));

  assert.equal(res.ok, true);
  assert.equal(res.appliedCount, 1);
  assert.equal(res.missingFont, '');
  assert.equal(canvasMeasures, 0, 'checkCustomFont must not run when customFont is not in importedKeys');
  assert.equal(setCalls.length, 0, 'existing customFont must not be cleared via settings.set');
  assert.equal(p.env.options().compact, false);
  assert.equal(p.env.options().customFont, 'Uninstalled Local Font');
  assert.equal(p.env.options().customFontWeight, 500);
  p.context.__agyPowertools.dispose();
});

test('acceptSettings and refresh fetch i18n.pack when locale pack is missing even if language matches', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-lang-race';
  let env;
  p.context.__agyPanels = value => { env = value; return { dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyInitialSettings = { enabled: true, language: 'zh-CN' };
  p.context.__agyLocalePack = null;

  const packRequests = [];
  let failPackOnce = true;
  let stored = { enabled: true, language: 'zh-CN' };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'settings.set') {
        stored = { ...stored, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'i18n.pack') {
        packRequests.push(req.language);
        if (failPackOnce && req.language === 'ja') {
          failPackOnce = false;
          p.context.__agyPowertoolsReceive(req.id, { error: 'transient pack failure' });
          return;
        }
        p.context.__agyPowertoolsReceive(req.id, { pack: getLocalePack(req.language), custom: [] });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, {
          conversationId: 'conv-lang-race',
          stateRev: 2,
          settings: { ...stored },
          contextWindow: {},
          telemetry: {},
          turns: [],
          requests: []
        });
      } else {
        p.context.__agyPowertoolsReceive(req.id, {});
      }
    });
  };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));

  // 1. Concurrent refresh delivers external language change to 'ja'; first i18n.pack fails transiently
  //    so options.language becomes 'ja' while __agyLocalePack is still null.
  stored = { enabled: true, language: 'ja' };
  await env.refreshState();
  assert.deepEqual(packRequests, ['ja']);
  assert.equal(env.options().language, 'ja');
  assert.equal(p.context.__agyLocalePack, null);

  // 2. Next acceptSettings call with same language ('ja') must STILL fetch i18n.pack because __agyLocalePack?.lang !== 'ja'.
  await env.change({ language: 'ja' });
  assert.deepEqual(packRequests, ['ja', 'ja']);
  assert.equal(p.context.__agyLocalePack?.lang, 'ja');

  // 3. Another external language switch via refresh() to 'fr' fetches and installs the 'fr' pack cleanly.
  stored = { enabled: true, language: 'fr' };
  await env.refreshState();
  assert.deepEqual(packRequests, ['ja', 'ja', 'fr']);
  assert.equal(env.options().language, 'fr');
  assert.equal(p.context.__agyLocalePack?.lang, 'fr');

  p.context.__agyPowertools.dispose();
});

test('import validation error codes localize across zh-TW, en, fr, and ja without raw Simplified Chinese leaks or middle dots', async () => {
  const errorCodes = [
    'too-large',
    'invalid-json',
    'invalid-data',
    'invalid-format',
    'unsupported-version',
    'missing-settings',
    'no-applicable-settings'
  ];
  const simplifiedOnly = /[万与个为义于产仅从仓们价优会传体余侧关内写准减凑凭击划则刚创删务动区协单占却历压参发变号后听启周响唤围图圆场声处备头夹实审对导将尝尽层带帮并广库应开异强归当录径忆态总战执扩扬抢护报担拦择挂换据数断无旧时昵显暂机权条来栏树样档检汇没洁浅测浏滚满点热状独环现电监盘码确碍离积称稳筛签简类紧级线组细织终结给络绝统继续缓编缩网联脑范营补装观规视览触计订认让议记许设访证识诊试话询该详语误说请读调败账费资转轮软载较辅辑输边过运这进远违连迟适选遥邮采钟钥钮链销错键长闭问闲间阅队阶际险随隐静页顶项顺顿预频题额风馈驻验骤麦标彻]/;
  const i18nSrc = readFileSync(new URL('../lib/native-i18n.js', import.meta.url), 'utf8');
  const panelsSrc = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');

  for (const lang of ['zh-TW', 'en', 'fr', 'ja']) {
    // A. Test native-ui importSettings localization with simulated Simplified Chinese host error + errorCode
    const p = fontPage({ enabled: true, language: lang });
    p.context.__agyToZhTw = toZhTw;
    p.context.__agyLocalePack = getLocalePack(lang);
    p.context.NodeFilter = { SHOW_TEXT: 4 };
    p.document.createTreeWalker = () => ({ nextNode: () => null });
    vm.runInContext(i18nSrc, p.context);

    let nextErrCode = 'invalid-format';
    p.context.__agyPowertoolsHost = raw => {
      const req = JSON.parse(raw);
      queueMicrotask(() => {
        if (req.method === 'settings.import') {
          p.context.__agyPowertoolsReceive(req.id, {
            error: '设置导入文件格式无效（原始简体）',
            errorCode: nextErrCode
          });
        } else if (req.method === 'i18n.pack') {
          p.context.__agyPowertoolsReceive(req.id, { pack: getLocalePack(req.language), custom: [] });
        } else {
          p.context.__agyPowertoolsReceive(req.id, { enabled: true, language: lang });
        }
      });
    };
    await new Promise(r => setImmediate(r));

    for (const code of errorCodes) {
      nextErrCode = code;
      let caught = null;
      try {
        await p.env.importSettings('{"format":"test"}');
      } catch (err) {
        caught = err;
      }
      assert.ok(caught && typeof caught.message === 'string', `${lang}/${code}: expected rejection`);
      assert.equal(caught.code, code);
      assert.ok(caught.message.length > 0);
      assert.doesNotMatch(caught.message, /原始简体/, `${lang}/${code}: leaked raw Simplified Chinese host message`);
      assert.doesNotMatch(caught.message, /[\u00b7\u2022\u2027\u30fb]/, `${lang}/${code}: forbidden middle dot`);
      if (lang === 'en' || lang === 'fr') {
        assert.doesNotMatch(caught.message, /[\u4e00-\u9fff]/, `${lang}/${code}: unexpected CJK in "${caught.message}"`);
      } else if (lang === 'zh-TW') {
        assert.doesNotMatch(caught.message, simplifiedOnly, `${lang}/${code}: simplified glyph in "${caught.message}"`);
      }
    }
    p.context.__agyPowertools.dispose();

    // B. Test native-panels Settings renders localized error code in alert banner
    const states = [];
    const refs = [];
    let stateIdx = 0, refIdx = 0;
    const React = {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
      Fragment: 'fragment',
      useId: () => 'id-i18n-err',
      useState: init => {
        const i = stateIdx++;
        if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
        return [states[i], val => { states[i] = typeof val === 'function' ? val(states[i]) : val; }];
      },
      useRef: init => {
        const i = refIdx++;
        if (!(i in refs)) refs[i] = { current: init };
        return refs[i];
      },
      useEffect() {},
      useSyncExternalStore: (_, getSnap) => getSnap()
    };
    const wrapTag = name => ({ children, ...props }) => React.createElement(name, props, ...(Array.isArray(children) ? children : [children]));
    const panelDoc = {
      nodeType: 9,
      createElement: tag => ({ tagName: tag, dataset: {}, textContent: '', remove() {} }),
      head: { append() {} },
      createTreeWalker: () => ({ nextNode: () => null }),
      querySelectorAll: () => []
    };
    const panelCtx = vm.createContext({
      React, Intl, URL,
      document: panelDoc,
      NodeFilter: { SHOW_TEXT: 4 },
      MutationObserver: class { observe() {} disconnect() {} },
      localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      __agyToZhTw: toZhTw,
      __agyLocalePack: getLocalePack(lang),
      __agyDashboard: {
        dateRange: () => ({ preset: 'weeklyQuota', start: 0, end: 1, activePools: [], status: 'unstarted' }),
        summarizeRequests: () => ({ requests: [], success: 0, errors: 0, tokens: 0, inputTokens: 0, cacheReadTokens: 0, outputTokens: 0, cost: 0, priced: 0, points: [], models: [] }),
        distributionModels: () => [],
        subscriptionIdentity: () => ({ family: 'pro', style: 'pro', label: 'Pro' }),
        annotateCacheAnomalies: () => new Map()
      },
      setInterval: () => 1, clearInterval: () => {},
      Uy: 'button', Sy: 'tooltip', dq: ({ name }) => ({ type: 'icon', props: { name }, children: [] }),
      kT: wrapTag('kT'), lT: wrapTag('lT'), mT: wrapTag('mT'), nT: wrapTag('nT'),
      HC: wrapTag('HC'), IC: wrapTag('IC'), JC: wrapTag('JC'),
      VP: wrapTag('VP'), TP: wrapTag('TP'), UP: wrapTag('UP'), XP: wrapTag('XP')
    });
    vm.runInContext(i18nSrc, panelCtx);
    vm.runInContext(panelsSrc, panelCtx);

    const currentOpts = { enabled: true, language: lang, multiAccount: false, contextLimit: 0, sidebarProjectLimit: 0, overviewRange: 'weeklyQuota', pricingMode: 'standard' };
    const panels = panelCtx.__agyPanels({
      t: v => panelCtx.__agyI18n.t(v, lang),
      version: '2.16.9',
      defaults: { ...currentOpts },
      project: {},
      options: () => currentOpts,
      dashboard: () => null,
      loadDashboard: () => Promise.resolve(null),
      subscribe: () => () => {},
      revision: () => 0,
      consumeRequestedTab: () => 'settings',
      state: () => ({ contextWindow: { maxTokens: 1000000 } }),
      settingsError: () => '',
      customFontError: () => '',
      customFontNotice: () => '',
      fontInfo: () => ({}),
      capabilities: () => ({ models: [] }),
      change: async () => {},
      resetSettings: async () => {},
      exportSettings: async () => ({ ok: true }),
      importSettings: async () => {
        const err = new Error('原始简体兜底');
        err.code = 'no-applicable-settings';
        throw err;
      }
    });
    const findByTestId = (node, tid) => {
      if (!node || typeof node !== 'object') return null;
      if (Array.isArray(node)) {
        for (const item of node) { const hit = findByTestId(item, tid); if (hit) return hit; }
        return null;
      }
      if (node.props?.['data-testid'] === tid) return node;
      const extras = [node.props?.rightElement, node.props?.extraContent];
      for (const child of [...(Array.isArray(node.children) ? node.children : [node.children]), ...extras]) {
        const hit = findByTestId(child, tid);
        if (hit) return hit;
      }
      return null;
    };
    const renderSettings = () => {
      stateIdx = 0; refIdx = 0;
      const pageTree = panels.Page();
      const settingsComp = pageTree.children[1].children[1].children[0];
      stateIdx = 20; refIdx = 20;
      return settingsComp.type(settingsComp.props);
    };
    let tree = renderSettings();
    findByTestId(tree, 'agy-settings-cat-system').props.onClick();
    tree = renderSettings();
    const importInput = findByTestId(tree, 'agy-import-settings-input');
    await importInput.props.onChange({ target: { value: 'empty.json', files: [{ size: 20, text: async () => '{}' }] } });
    tree = renderSettings();
    const errEl = findByTestId(tree, 'agy-settings-transfer-status');
    const rendered = errEl.children.join('');
    assert.doesNotMatch(rendered, /原始简体/);
    assert.doesNotMatch(rendered, /[\u00b7\u2022\u2027\u30fb]/);
    if (lang === 'en') assert.equal(rendered, 'Import failed: No applicable settings found in file');
    else if (lang === 'fr') assert.equal(rendered, 'Échec de l’importation: Aucun paramètre applicable trouvé dans le fichier');
    else if (lang === 'ja') assert.equal(rendered, 'インポートに失敗しました: 適用可能な設定項目が見つかりませんでした');
    else if (lang === 'zh-TW') assert.equal(rendered, '導入失敗: 未找到可應用的有效設定項');
    panels.dispose();
  }
});

test('composerRingSig gates contextWindow and speedStats fields on their respective toggles', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-sig';
  let renderCount = 0;
  p.context.React = { createElement: (type, props, ...children) => ({ type, props, children }) };
  p.context.ReactDOM = {
    createRoot() {
      return {
        render() { renderCount++; },
        unmount() {}
      };
    }
  };
  p.context.getComputedStyle = () => ({ display: 'flex' });
  const parent = { insertBefore(child) { child.isConnected = true; } };
  const card = { cid: 'conv-sig' };
  const trigger = { cid: 'conv-sig', isConnected: true, parentElement: parent, nextSibling: null, closest: sel => sel === '.surface-composer-card' ? card : null };
  p.document.querySelectorAll = sel => sel === '[data-testid="model-selector-trigger"]' ? [trigger] : [];
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.composerCascadeId = el => el?.cid || '';
  let env;
  p.context.__agyPanels = value => { env = value; return { dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;

  let curSettings = { enabled: true, contextRing: false, speedStats: true, language: 'en' };
  let curState = { conversationId: 'conv-sig', stateRev: 1, settings: curSettings, contextWindow: { usedPercent: 10, usedTokens: 1000, maxTokens: 10000 }, telemetry: { latestTps: 42 }, turns: [], requests: [] };
  p.context.__agyInitialSettings = { ...curSettings };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, { ...curSettings });
      else if (req.method === 'settings.set') { curSettings = { ...curSettings, ...req.settings }; p.context.__agyPowertoolsReceive(req.id, { ...curSettings }); }
      else if (req.method === 'state') p.context.__agyPowertoolsReceive(req.id, { ...curState, settings: { ...curSettings } });
      else p.context.__agyPowertoolsReceive(req.id, {});
    });
  };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  const baseline = renderCount;

  // Context window changes while contextRing is disabled must not trigger ring re-render
  curState = { ...curState, stateRev: 2, contextWindow: { usedPercent: 75, usedTokens: 7500, maxTokens: 10000 } };
  await env.refreshState();
  assert.equal(renderCount, baseline);

  // Switch toggles: contextRing=true, speedStats=false
  await env.change({ contextRing: true, speedStats: false });
  const afterToggle = renderCount;
  assert.ok(afterToggle > baseline);

  // Telemetry speed changes while speedStats is disabled must not trigger ring re-render
  curState = { ...curState, stateRev: 3, telemetry: { latestTps: 99.5 } };
  await env.refreshState();
  assert.equal(renderCount, afterToggle);

  p.context.__agyPowertools.dispose();
});

test('overview native title tooltips preserve original English key across language switches, restore and pause when disabled, and prune detached hosts', async () => {
  const i18nSrc = readFileSync(new URL('../lib/native-i18n.js', import.meta.url), 'utf8');
  const jaPack = getLocalePack('ja');

  const docListeners = new Map();
  const matchesAtom = (el, atom) => {
    if (!el || el.nodeType !== 1) return false;
    const mEq = atom.match(/^\[([^=\]]+)="([^"]*)"\]$/);
    if (mEq) return el.getAttribute(mEq[1]) === mEq[2];
    const mAttr = atom.match(/^\[([^\]]+)\]$/);
    if (mAttr) return el.hasAttribute(mAttr[1]);
    return false;
  };
  const matchesDescendant = (el, sel) => {
    for (const part of sel.split(',')) {
      const tokens = part.trim().split(/\s+/).filter(Boolean);
      if (!tokens.length) continue;
      if (!matchesAtom(el, tokens[tokens.length - 1])) continue;
      let ok = true;
      let cur = el.parentElement;
      for (let i = tokens.length - 2; i >= 0; i--) {
        while (cur && !matchesAtom(cur, tokens[i])) cur = cur.parentElement;
        if (!cur) { ok = false; break; }
        cur = cur.parentElement;
      }
      if (ok) return el;
    }
    return null;
  };
  const makeEl = tag => ({
    nodeType: 1,
    tagName: String(tag || 'div').toUpperCase(),
    attrs: {},
    dataset: {},
    style: {},
    className: '',
    children: [],
    parentElement: null,
    isConnected: true,
    textContent: '',
    getBoundingClientRect: () => ({ top: 200, bottom: 224, left: 600, right: 820, width: 220, height: 24 }),
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    removeAttribute(k) { delete this.attrs[k]; },
    append(...items) {
      for (const it of items) {
        if (it && typeof it === 'object') { it.parentElement = this; it.isConnected = true; this.children.push(it); }
      }
    },
    appendChild(it) { this.append(it); return it; },
    remove() {
      if (this.parentElement) {
        const idx = this.parentElement.children.indexOf(this);
        if (idx >= 0) this.parentElement.children.splice(idx, 1);
      }
      this.isConnected = false;
      this.parentElement = null;
    },
    closest(sel) {
      for (let cur = this; cur; cur = cur.parentElement) {
        const hit = matchesDescendant(cur, sel);
        if (hit) return hit;
      }
      return null;
    },
    querySelector: () => null,
    querySelectorAll: () => []
  });

  const head = makeEl('head');
  const body = makeEl('body');
  const ovPanel = makeEl('div');
  ovPanel.setAttribute('data-testid', 'overview-panel');
  // Bug 1 fixture: element pre-translated by native-i18n.js before hover
  const preTranslatedRow = makeEl('div');
  preTranslatedRow.setAttribute('data-agy-original-title', 'Modified Files');
  preTranslatedRow.setAttribute('title', '已修改文件');
  const zhRow = makeEl('div');
  zhRow.setAttribute('title', '这是中文产物摘要');
  // Bug 3 fixture: element detached after promotion
  const detachableRow = makeEl('div');
  detachableRow.setAttribute('title', 'Background Tasks');
  const freshRow = makeEl('div');
  freshRow.setAttribute('title', 'Overview');
  // Bug 2 fixture: untouched element hovered while Powertools is disabled
  const disabledRow = makeEl('div');
  disabledRow.setAttribute('title', 'Side Questions');
  // P2 #5 fixture: Overview rows named Folders / Preview must NOT be mistranslated on hover via tAttr
  const foldersRow = makeEl('div');
  foldersRow.setAttribute('title', 'Folders');
  const previewRow = makeEl('div');
  previewRow.setAttribute('title', 'Preview');
  ovPanel.append(preTranslatedRow, zhRow, detachableRow, freshRow, disabledRow, foldersRow, previewRow);
  body.append(ovPanel);

  const document = {
    nodeType: 9,
    head,
    body,
    documentElement: { toggleAttribute() {}, removeAttribute() {}, setAttribute() {}, style: { setProperty() {}, removeProperty() {} }, clientWidth: 1280, clientHeight: 800 },
    readyState: 'complete',
    createElement: tag => makeEl(tag),
    createTreeWalker: () => ({ nextNode: () => null }),
    addEventListener(type, fn) { if (!docListeners.has(type)) docListeners.set(type, []); docListeners.get(type).push(fn); },
    removeEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => []
  };

  let stored = { enabled: true, language: 'zh-CN' };
  let env = null;
  const ctx = vm.createContext({
    document,
    window: { addEventListener() {}, removeEventListener() {} },
    innerWidth: 1280,
    innerHeight: 800,
    location: { pathname: '/c/conv-tip' },
    NodeFilter: { SHOW_TEXT: 4 },
    MutationObserver: class { observe() {} disconnect() {} },
    AbortController,
    getComputedStyle: () => ({ display: 'block' }),
    React: { createElement: () => null, Fragment: 'fragment', useSyncExternalStore: (_, g) => g() },
    ReactDOM: { createRoot: () => ({ render() {}, unmount() {} }) },
    HC: () => null,
    __agyToZhTw: toZhTw,
    __agyPanels: value => { env = value; return { dispose() {} }; },
    __agyInitialSettings: { ...stored },
    __agyNativeAdapter: {
      wrap: el => el,
      installPage: () => true,
      executionState: () => null,
      runningConversationIds: () => [],
      capabilities: () => ({}),
      service: () => ({}),
      setEnabled() {}, setStageUpdates() {}, setEfficientIO() {}, setContextLimit() {}, setSidebarProjectLimit() {},
      dispose() {}
    },
    __agyPowertoolsHost: raw => {
      const req = JSON.parse(raw);
      queueMicrotask(() => {
        if (req.method === 'settings.get') {
          ctx.__agyPowertoolsReceive(req.id, { ...stored });
        } else if (req.method === 'settings.set') {
          stored = { ...stored, ...req.settings };
          ctx.__agyPowertoolsReceive(req.id, { ...stored });
        } else if (req.method === 'i18n.pack') {
          ctx.__agyPowertoolsReceive(req.id, { pack: req.language === 'ja' ? jaPack : null, custom: [] });
        } else {
          ctx.__agyPowertoolsReceive(req.id, {});
        }
      });
    },
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout,
    clearTimeout,
    queueMicrotask
  });

  vm.runInContext(i18nSrc, ctx);
  vm.runInContext(source, ctx);
  await new Promise(r => setTimeout(r, 20));
  assert.ok(env);

  const fire = (type, evt) => { for (const fn of docListeners.get(type) || []) fn(evt); };

  // Bug 1 check: pre-translated Overview row promotes using data-agy-original-title ("Modified Files"), not Chinese title
  fire('pointerover', { target: preTranslatedRow });
  assert.equal(preTranslatedRow.hasAttribute('title'), false);
  assert.equal(preTranslatedRow.hasAttribute('data-agy-original-title'), false);
  assert.equal(preTranslatedRow.getAttribute('data-agy-native-title'), 'Modified Files');
  assert.equal(preTranslatedRow.getAttribute('data-pt-tip-place'), 'left');
  fire('focusin', { target: preTranslatedRow });

  const pop = body.children.find(c => c.id === 'agy-pt-tip-pop');
  assert.ok(pop);
  assert.equal(pop.dataset.open, 'true');
  assert.equal(pop.children[0].textContent, '已修改文件');

  // Switching to English renders the true original English string instead of staying locked in Chinese
  await env.change({ language: 'en' });
  fire('focusin', { target: preTranslatedRow });
  assert.equal(pop.children[0].textContent, 'Modified Files');

  // Switching to Japanese re-translates cleanly from the preserved English original
  ctx.__agyLocalePack = jaPack;
  await env.change({ language: 'ja' });
  fire('focusin', { target: preTranslatedRow });
  assert.equal(pop.children[0].textContent, jaPack.entries['Modified Files']);
  assert.notEqual(pop.children[0].textContent, 'Modified Files');
  assert.notEqual(pop.children[0].textContent, '已修改文件');

  // Untranslated Chinese row stays intact
  fire('focusin', { target: zhRow });
  assert.equal(zhRow.hasAttribute('title'), false);
  assert.equal(pop.children[0].textContent, '这是中文产物摘要');

  // Bug 3 check: detached promoted host is pruned on subsequent promotion/cleanup and no longer retained
  fire('pointerover', { target: detachableRow });
  assert.equal(detachableRow.getAttribute('data-agy-native-title'), 'Background Tasks');
  detachableRow.remove();
  assert.equal(detachableRow.isConnected, false);
  fire('pointerover', { target: freshRow });
  assert.equal(freshRow.getAttribute('data-agy-native-title'), 'Overview');
  // Re-marking isConnected=true after pruning proves detachableRow was already deleted from promotedNativeTitles
  detachableRow.isConnected = true;

  // Bug 2 check: disabling Powertools restores all connected promoted titles immediately and stops promoting new hovers
  await env.change({ enabled: false });
  assert.equal(preTranslatedRow.getAttribute('title'), 'Modified Files');
  assert.equal(preTranslatedRow.hasAttribute('data-pt-tip'), false);
  assert.equal(preTranslatedRow.hasAttribute('data-agy-native-title'), false);
  assert.equal(zhRow.getAttribute('title'), '这是中文产物摘要');
  assert.equal(freshRow.getAttribute('title'), 'Overview');
  assert.equal(detachableRow.hasAttribute('title'), false);
  assert.equal(pop.dataset.open, 'false');

  fire('pointerover', { target: disabledRow });
  fire('focusin', { target: disabledRow });
  assert.equal(disabledRow.getAttribute('title'), 'Side Questions');
  assert.equal(disabledRow.hasAttribute('data-pt-tip'), false);
  assert.equal(disabledRow.hasAttribute('data-agy-native-title'), false);
  assert.equal(pop.dataset.open, 'false');

  // Re-enabling resumes promotion cleanly and dispose restores remaining promoted rows
  ctx.__agyLocalePack = null;
  await env.change({ enabled: true, language: 'zh-CN' });
  fire('focusin', { target: disabledRow });
  assert.equal(disabledRow.hasAttribute('title'), false);
  assert.equal(disabledRow.getAttribute('data-agy-native-title'), 'Side Questions');
  assert.equal(pop.children[0].textContent, '侧边对话');

  // P2 #5 check: Overview rows named Folders / Preview stay untranslated in promoted tooltips
  fire('focusin', { target: foldersRow });
  assert.equal(pop.children[0].textContent, 'Folders');
  fire('focusin', { target: previewRow });
  assert.equal(pop.children[0].textContent, 'Preview');

  ctx.__agyPowertools.dispose();
  assert.equal(disabledRow.getAttribute('title'), 'Side Questions');
  assert.equal(disabledRow.hasAttribute('data-pt-tip'), false);
  assert.equal(foldersRow.getAttribute('title'), 'Folders');
  assert.equal(previewRow.getAttribute('title'), 'Preview');
  assert.equal(pop.isConnected, false);
});

test('accounts.syncActive switchMismatch surfaces a clear error toast without middle dots (Issue #97)', async () => {
  const p = page(true);
  const toasts = [];
  let env = null;
  const customizations = { isConnected: true, nextSibling: null, parentElement: { insertBefore(n) { n.isConnected = true; } } };
  p.document.querySelector = sel => sel === 'a[href="/customizations"]' ? customizations : null;
  p.context.um = () => payload => { toasts.push(payload); };
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useEffect: fn => { fn(); }
  };
  p.context.ReactDOM = {
    createRoot: () => ({
      render(el) { if (typeof el?.type === 'function') el.type(el.props || {}); },
      unmount() {}
    })
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.capabilities = () => ({ email: 'old@example.com', name: 'Old', plan: 'Pro', planId: 'pro' });
  p.context.__agyNativeAdapter.service = () => ({ retrieveUserQuotaSummary: async () => ({ response: { groups: [] } }) });
  p.context.__agyPanels = value => { env = value; return { Sidebar: () => null, Page: () => null, dispose() {} }; };

  let lang = 'zh-CN';
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, multiAccount: true, language: lang });
      } else if (req.method === 'settings.set') {
        if (req.settings?.language) lang = req.settings.language;
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, multiAccount: true, language: lang });
      } else if (req.method === 'accounts.syncActive') {
        p.context.__agyPowertoolsReceive(req.id, {
          activeId: 'acct-old',
          accounts: [
            { id: 'acct-old', email: 'old@example.com', hasCredential: true },
            { id: 'acct-target', email: 'target@example.com', hasCredential: false }
          ],
          switchMismatch: { expectedEmail: 'target@example.com', actualEmail: 'old@example.com' }
        });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, multiAccount: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 20));
  assert.ok(env);

  await env.refreshAccountQuotas('acct-old');
  const zhToast = toasts.find(t => t.tag === 'agy-account-switch-mismatch');
  assert.ok(zhToast);
  assert.equal(zhToast.message, '切号未生效：当前登录的仍是其他账号，已标记目标凭据失效，请重新登录目标账号。');
  assert.doesNotMatch(zhToast.message, /[\u00b7\u2022\u2027\u30fb]/);

  toasts.length = 0;
  await env.change({ language: 'en' });
  await env.refreshAccountQuotas('acct-old');
  const enToast = toasts.find(t => t.tag === 'agy-account-switch-mismatch');
  assert.ok(enToast);
  assert.equal(enToast.message, 'Account switch failed: logged in as another account. Please re-login the target account.');
  assert.doesNotMatch(enToast.message, /[\u00b7\u2022\u2027\u30fb]/);

  p.context.__agyPowertools.dispose();
});

test('About panel surfaces update.install error message when request rejects (Issue #96)', async () => {
  const panelsSrc = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const head = { append() {} };
  const states = [];
  let idx = 0;
  const ctx = vm.createContext({
    document: { head, createElement: () => ({ dataset: {}, textContent: '', remove() {} }) },
    URL,
    window: { addEventListener() {}, removeEventListener() {} },
    location: { pathname: '/powertools' },
    React: {
      Fragment: Symbol('Fragment'),
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useId: () => 'id-about',
      useState: init => {
        const slot = idx++;
        if (!(slot in states)) states[slot] = typeof init === 'function' ? init() : init;
        return [states[slot], next => { states[slot] = typeof next === 'function' ? next(states[slot]) : next; }];
      },
      useEffect() {},
      useRef: v => ({ current: v }),
      useMemo: fn => fn(),
      useCallback: fn => fn,
      useSyncExternalStore: (_, g) => g()
    },
    HC: ({ children }) => children,
    IC: ({ children }) => children,
    JC: ({ children }) => children,
    KC: ({ children }) => children,
    GC: ({ children }) => children,
    kT: ({ children }) => children,
    lT: ({ children }) => children,
    mT: ({ children }) => children,
    nT: ({ children }) => children,
    Uy: props => ({ type: 'button', props, children: [] }),
    XP: props => ({ type: 'switch', props, children: [] }),
    UP: props => ({ type: 'row', props, children: [props.description, props.rightElement, props.extraContent] }),
    TP: ({ children }) => ({ type: 'card', props: {}, children }),
    VP: ({ children }) => ({ type: 'section', props: {}, children }),
    dq: props => ({ type: 'icon', props, children: [] }),
    Sy: ({ children }) => children,
    Wz: ({ children }) => children
  });
  vm.runInContext(panelsSrc, ctx);
  const panels = ctx.__agyPanels({
    adapter: { router: () => ({ navigate() {} }) },
    t: s => s,
    version: '2.16.10',
    defaults: { enabled: true, language: 'en' },
    project: { name: 'Agy Powertools', githubUrl: 'https://github.com/whitzard0421/agy-powertools', subscriptionUrl: '' },
    options: () => ({ enabled: true, language: 'en' }),
    updateNotice: () => ({ status: 'available', version: '2.16.11', canInstall: true, releaseUrl: 'https://github.com/whitzard0421/agy-powertools/releases/tag/v2.16.11' }),
    updateInstallState: () => ({ status: 'idle' }),
    consumeExpandUpdateNotes: () => false,
    consumeScrollToAbout: () => false,
    request: async method => {
      if (method === 'update.install') throw new Error('EACCES: permission denied');
      return { status: 'idle' };
    },
    subscribe: () => () => {},
    revision: () => 0
  });
  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: Array.isArray(node.children) ? node.children.map(expand) : node.children };
  };
  const findByTestId = (node, tid) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const c of node) { const hit = findByTestId(c, tid); if (hit) return hit; } return null; }
    if (node.props?.['data-testid'] === tid) return node;
    return findByTestId(node.children, tid);
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join('');
    return collectText(node.children);
  };

  idx = 0;
  let tree = expand(panels.About());
  const installBtn = findByTestId(tree, 'agy-install-update');
  assert.ok(installBtn);
  installBtn.props.onClick();
  await new Promise(r => setImmediate(r));

  idx = 0;
  tree = expand(panels.About());
  const statusEl = findByTestId(tree, 'agy-install-status');
  assert.ok(statusEl);
  assert.match(collectText(statusEl), /EACCES: permission denied/);
  panels.dispose();
});

test('installThemeTooltips ignores non-focus-visible programmatic focusin/focusout while allowing keyboard focus-visible', () => {
  const listeners = new Map();
  const makeEl = tag => ({
    tagName: String(tag || 'div').toUpperCase(),
    dataset: {},
    style: {},
    className: '',
    textContent: '',
    isConnected: true,
    attrs: new Map(),
    children: [],
    append(...items) { this.children.push(...items); },
    remove() { this.isConnected = false; },
    setAttribute(k, v) { this.attrs.set(k, String(v)); },
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; },
    removeAttribute(k) { this.attrs.delete(k); },
    getBoundingClientRect: () => ({ width: 200, height: 28, left: 0, top: 0, right: 200, bottom: 28 })
  });
  const head = makeEl('head');
  const body = makeEl('body');
  const doc = {
    readyState: 'complete',
    head,
    body,
    documentElement: { toggleAttribute() {}, removeAttribute() {}, style: { setProperty() {}, removeProperty() {} }, clientWidth: 1000, clientHeight: 700 },
    createElement: tag => makeEl(tag),
    addEventListener(type, fn, opts) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
      opts?.signal?.addEventListener?.('abort', () => {
        const list = listeners.get(type) || [];
        const idx = list.indexOf(fn);
        if (idx >= 0) list.splice(idx, 1);
      }, { once: true });
    },
    querySelectorAll: () => [],
    querySelector: () => null
  };
  const fire = (type, evt) => { for (const fn of [...(listeners.get(type) || [])]) fn(evt); };
  const ctx = vm.createContext({
    document: doc,
    location: { pathname: '/' },
    innerWidth: 1000,
    innerHeight: 700,
    AbortController,
    React: { createElement() { return {}; } },
    ReactDOM: { createRoot() { throw new Error('No DOM roots expected'); } },
    HC() {},
    __agyNativeAdapter: { wrap() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1,
    clearInterval() {},
    setTimeout: () => 1,
    clearTimeout() {}
  });
  vm.runInContext(source, ctx);

  const makeFocusableHost = (tip, isFocusVisible) => {
    let focusVisible = isFocusVisible;
    const attrs = new Map([['data-pt-tip', tip]]);
    const host = {
      isConnected: true,
      setFocusVisible(v) { focusVisible = v; },
      matches: sel => (sel === ':focus-visible' ? focusVisible : false),
      getAttribute: k => (attrs.has(k) ? attrs.get(k) : null),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: k => attrs.delete(k),
      closest: sel => (sel === '[data-pt-tip]' ? host : null),
      getBoundingClientRect: () => ({ left: 200, right: 360, top: 120, bottom: 148, width: 160, height: 28 })
    };
    return host;
  };

  const firstRow = makeFocusableHost('First subagent tooltip', false);
  const secondRow = makeFocusableHost('Second subagent tooltip', false);

  // Programmatic/pointer focus (not :focus-visible) must NOT auto-open tooltip on popover open
  fire('focusin', { target: firstRow });
  assert.equal(body.children.find(c => c.className === 'pt-tip-pop'), undefined);

  // Keyboard Tab focus (:focus-visible === true) MUST open tooltip immediately
  firstRow.setFocusVisible(true);
  fire('focusin', { target: firstRow });
  const pop = body.children.find(c => c.className === 'pt-tip-pop');
  assert.ok(pop);
  assert.equal(pop.dataset.open, 'true');
  assert.equal(pop.children[0].textContent, 'First subagent tooltip');

  // Moving focus programmatically to another non-focus-visible element must hide instead of popping up next tooltip
  fire('focusout', { target: firstRow, relatedTarget: secondRow });
  assert.equal(pop.dataset.open, 'false');

  // Moving keyboard focus to secondRow opens secondRow's tooltip
  secondRow.setFocusVisible(true);
  fire('focusin', { target: secondRow });
  assert.equal(pop.dataset.open, 'true');
  assert.equal(pop.children[0].textContent, 'Second subagent tooltip');

  ctx.__agyPowertools.dispose();
});

test('ContextDetails scopes subagent tooltip to name span only and SessionStatsDetails removes Cache observation while keeping Cache hit', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-ui-polish';
  let lastRingEl = null;
  const flexParent = { children: [], style: {}, append() {}, insertBefore() {} };
  const card = { dataset: {}, querySelector: () => null };
  const model = {
    isConnected: true,
    parentElement: flexParent,
    nextSibling: null,
    closest: sel => (sel === '.surface-composer-card' ? card : null)
  };
  p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [model] : []);
  p.context.getComputedStyle = () => ({ display: 'flex' });
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useEffect() {},
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = () => null;
  p.context.IC = 'IC';
  p.context.JC = 'JC';
  p.context.Uy = 'Uy';
  p.context.k0 = 'k0';
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(tree) {
          if (mount.dataset?.agyPowertoolsRoot === 'ring') lastRingEl = tree;
        },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-ui-polish';
  p.context.__agyNativeAdapter.executionState = () => ({ conversationId: 'conv-ui-polish', status: 2 });
  p.context.__agyNativeAdapter.subagents = () => ([
    { id: 'sub-1', parentId: 'conv-ui-polish', depth: 1, title: 'Codebase Researcher', status: 'done', stepCount: 4, lastModifiedAtMs: Date.now() }
  ]);

  const nowMs = Date.now();
  const mainState = {
    conversationId: 'conv-ui-polish',
    modelName: 'Gemini 4 Carbon',
    costUsd: 0.12,
    contextWindow: {
      usedTokens: 50000,
      maxTokens: 1000000,
      usedPercent: 5,
      inputTokens: 1000,
      cacheReadTokens: 49000,
      compactedPending: false,
      compactions: 0,
      categories: [{ key: 'chat', label: 'Chat Messages', tokens: 50000, percent: 5 }],
      models: []
    },
    telemetry: {
      turnCount: 2,
      stepCount: 5,
      totalTokens: 50000,
      requestCount: 3,
      errorCount: 0,
      toolCount: 2,
      tps: 62,
      peakTps: 84,
      latestTps: 60,
      cacheHitPercent: 98,
      inputTokens: 1000,
      cacheReadTokens: 49000,
      outputTokens: 300,
      thinkingTokens: 0,
      modelTimeMs: 1200,
      toolTimeMs: 400,
      avgTtftMs: 180
    },
    progress: { status: 'complete', toolCount: 2, recentActivity: [], tasks: [] },
    turns: [{ turnNumber: 1, status: 'complete' }],
    requests: [{ id: 'req-1', model: 'Claude Sonnet 4.6', timestampMs: nowMs - 15000, inputTokens: 1000, cacheReadTokens: 49000 }],
    errors: []
  };
  const subState = {
    conversationId: 'sub-1',
    modelName: 'Gemini 3.1 Pro (High)',
    shortModel: 'G3.1 Pro',
    costUsd: 0.03,
    contextWindow: { usedTokens: 24000, maxTokens: 200000, usedPercent: 12, compactions: 0, categories: [] },
    telemetry: { totalTokens: 28000, inputTokens: 2000, cacheReadTokens: 26000, cacheHitPercent: 92.9, tps: 71, requestCount: 2, toolCount: 3 }
  };

  let stored = { enabled: true, contextRing: true, speedStats: true, subagentTelemetry: true, language: 'zh-CN' };
  let env = null;
  p.context.__agyPanels = value => { env = value; return { dispose() {} }; };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'settings.set') {
        stored = { ...stored, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(mainState)));
      } else if (req.method === 'subagents.stats') {
        p.context.__agyPowertoolsReceive(req.id, { items: { 'sub-1': subState } });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { ...stored };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 40));

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: Array.isArray(node.children) ? node.children.map(expand) : node.children };
  };
  const findAll = (node, pred, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { for (const c of node) findAll(c, pred, acc); return acc; }
    if (pred(node)) acc.push(node);
    findAll(node.children, pred, acc);
    return acc;
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };

  assert.ok(lastRingEl);
  const ringTree = lastRingEl.type(lastRingEl.props);
  const ctxPopup = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-context-popup')[0];
  const statsPopup = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-stats-popup')[0];
  assert.ok(ctxPopup && statsPopup);

  // 1a: ContextDetails subagent row button has NO data-pt-tip; only the subagent name span has data-pt-tip
  const ctxTree = expand(ctxPopup.children[0]);
  const subRowBtn = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-subagent-ctx-sub-1')[0];
  assert.ok(subRowBtn);
  assert.equal(subRowBtn.props['data-pt-tip'], undefined);
  const tippedInsideRow = findAll(subRowBtn, n => Boolean(n.props?.['data-pt-tip']));
  assert.equal(tippedInsideRow.length, 1);
  assert.equal(tippedInsideRow[0].type, 'span');
  assert.equal(collectText(tippedInsideRow[0]).trim(), 'Codebase Researcher');
  assert.equal(tippedInsideRow[0].props['data-pt-tip'], 'Codebase Researcher (Gemini 3.1 Pro (High))');

  // 3: SessionStatsDetails removes Cache observation row in zh-CN and en while preserving Cache hit and other stats
  const statsTreeZh = expand(statsPopup.children[0]);
  assert.equal(findAll(statsTreeZh, n => n.props?.['data-testid'] === 'agy-cache-observation').length, 0);
  const statsTextZh = collectText(statsTreeZh);
  assert.equal(statsTextZh.includes('缓存观察'), false);
  assert.equal(statsTextZh.includes('Cache window'), false);
  assert.ok(statsTextZh.includes('缓存命中'));
  assert.ok(statsTextZh.includes('98%'));
  assert.ok(statsTextZh.includes('62 tok/s'));
  assert.equal(statsTextZh.includes('\u00b7'), false);

  await env.change({ language: 'en' });
  const statsTreeEn = expand(statsPopup.children[0]);
  assert.equal(findAll(statsTreeEn, n => n.props?.['data-testid'] === 'agy-cache-observation').length, 0);
  const statsTextEn = collectText(statsTreeEn);
  assert.equal(statsTextEn.includes('Cache window'), false);
  assert.equal(statsTextEn.includes('Cache watch'), false);
  assert.ok(statsTextEn.includes('98%'));

  p.context.__agyPowertools.dispose();
});

test('PR #102: refreshAccount skips quota.observe on pendingSwitchIgnored/syncSkipped and surfaces toast on credentialMismatch.afterSwitch', async () => {
  const p = page(true);
  const calls = [];
  const toasts = [];
  let syncReply = {
    activeId: 'acct-a',
    accounts: [{ id: 'acct-a', email: 'alpha@example.com', hasCredential: true }],
    pendingSwitchIgnored: true,
    syncSkipped: true
  };
  let capturedEnv = null;
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useEffect: fn => { fn(); }
  };
  const custLink = { isConnected: true, nextSibling: null, parentElement: { insertBefore(n) { n.isConnected = true; } } };
  p.document.querySelector = sel => sel === 'a[href="/customizations"]' ? custLink : null;
  p.context.ReactDOM = {
    createRoot: () => ({
      render(tree) { if (typeof tree?.type === 'function') tree.type(tree.props || {}); },
      unmount() {}
    })
  };
  p.context.um = () => payload => toasts.push(payload);
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.capabilities = () => ({ email: 'alpha@example.com', name: 'Alpha' });
  p.context.__agyNativeAdapter.service = () => ({
    retrieveUserQuotaSummary: async () => ({
      response: {
        groups: [{
          displayName: 'Gemini Models',
          buckets: [{ bucketId: 'g-5h', window: '5h', remaining: { case: 'remainingFraction', value: 0 }, resetTime: null }]
        }]
      }
    })
  });
  p.context.__agyPanels = env => {
    capturedEnv = env;
    return { Page: () => null, Sidebar: () => null, dispose() {} };
  };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    calls.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, multiAccount: true, autoSwitchAccount: true, language: 'zh-CN' });
      } else if (req.method === 'accounts.syncActive') {
        p.context.__agyPowertoolsReceive(req.id, syncReply);
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, activeId: 'acct-a', accounts: syncReply.accounts });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, multiAccount: true, autoSwitchAccount: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 30));
  assert.ok(capturedEnv);

  // 1. pendingSwitchIgnored / syncSkipped MUST skip quota.observe and autoSwitchCandidate
  const obsBefore = calls.filter(c => c.method === 'quota.observe').length;
  await capturedEnv.refreshAccountQuotas('acct-a');
  assert.equal(calls.filter(c => c.method === 'quota.observe').length, obsBefore);
  assert.equal(calls.some(c => c.method === 'accounts.autoSwitchCandidate'), false);

  // 2. syncSkipped alone also skips quota.observe
  syncReply = {
    activeId: 'acct-a',
    accounts: [{ id: 'acct-a', email: 'alpha@example.com', hasCredential: true }],
    syncSkipped: true
  };
  await capturedEnv.refreshAccountQuotas('acct-a');
  assert.equal(calls.filter(c => c.method === 'quota.observe').length, obsBefore);

  // 3. credentialMismatch.afterSwitch surfaces switch-mismatch toast and skips quota.observe
  toasts.length = 0;
  syncReply = {
    activeId: 'acct-a',
    accounts: [
      { id: 'acct-a', email: 'alpha@example.com', hasCredential: true },
      { id: 'acct-b', email: 'beta@example.com', hasCredential: false }
    ],
    credentialMismatch: { uiEmail: 'alpha@example.com', targetEmail: 'beta@example.com', afterSwitch: true }
  };
  await capturedEnv.refreshAccountQuotas('acct-a');
  assert.equal(calls.filter(c => c.method === 'quota.observe').length, obsBefore);
  const mismatchToast = toasts.find(t => t.tag === 'agy-account-switch-mismatch');
  assert.ok(mismatchToast);
  assert.doesNotMatch(mismatchToast.message, /[\u00b7\u2022\u2027\u30fb]/);

  p.context.__agyPowertools.dispose();
});

test('PR #102 & macOS direct-launch RPCs: native-host guards quota attribution and wires launcher.mac* handlers', async () => {
  const { mkdtempSync, writeFileSync, rmSync, readFileSync: readFs } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join, resolve } = await import('node:path');
  const { startNativeIntegration } = await import('../lib/native-host.mjs');
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-host-w2-'));
  const portFile = join(dataDir, 'port');
  const origin = 'https://127.0.0.1:5123';
  const fetchBefore = globalThis.fetch;
  let stop, receiveEvent, lastReply;
  const macCalls = [];
  let confirmed = '';
  const fakeAccounts = {
    list: () => ({ activeId: 'a1', accounts: [{ id: 'a1', email: 'a@example.com' }, { id: 'b1', email: 'b@example.com' }], vaultSupported: true }),
    confirmedQuotaEmail: () => confirmed,
    canRecordQuota: (email, { multiAccountEnabled = true } = {}) => {
      if (!multiAccountEnabled) return true;
      const clean = String(email || '').trim().toLowerCase();
      return Boolean(clean && confirmed && confirmed === clean);
    },
    clearConfirmedQuota: () => { confirmed = ''; },
    syncActive: snapshot => {
      if (snapshot?.email === 'pending@example.com') {
        confirmed = '';
        return { activeId: 'a1', accounts: [{ id: 'a1', email: 'a@example.com' }], confirmedQuotaEmail: '', canRecordQuota: false, pendingSwitchIgnored: true, syncSkipped: true };
      }
      confirmed = String(snapshot?.email || '').trim().toLowerCase();
      return { activeId: 'a1', accounts: [{ id: 'a1', email: confirmed }, { id: 'b1', email: 'b@example.com' }], confirmedQuotaEmail: confirmed, canRecordQuota: Boolean(confirmed) };
    },
    completeAdd: async () => {
      confirmed = '';
      return { ok: true, accountChanged: true, relaunching: true, account: { id: 'b1', email: 'b@example.com' }, activeId: 'b1', accounts: [{ id: 'a1', email: 'a@example.com' }, { id: 'b1', email: 'b@example.com' }] };
    },
    switchAccount: async () => {
      confirmed = '';
      return { ok: true, relaunching: true, account: { id: 'b1', email: 'b@example.com' }, activeId: 'b1', accounts: [{ id: 'a1', email: 'a@example.com' }, { id: 'b1', email: 'b@example.com' }] };
    }
  };
  try {
    writeFileSync(portFile, '12345\n');
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ enabled: true, multiAccount: true }));
    globalThis.fetch = async () => ({ json: async () => [{ id: 'w1', type: 'page', title: 'Antigravity', url: origin + '/c/a', webSocketDebuggerUrl: 'ws://127.0.0.1:12345/devtools/page/a' }] });
    stop = startNativeIntegration({
      portFile,
      dataDir,
      platform: 'darwin',
      home: '/Users/demo',
      accountsStore: fakeAccounts,
      macLauncher: {
        inspect: opts => { macCalls.push({ fn: 'inspect', opts }); return { supported: true, exists: false, cliCommand: 'node launch' }; },
        create: opts => { macCalls.push({ fn: 'create', opts }); return { ok: true, exists: true, appPath: '/Users/demo/Applications/Antigravity (Powertools).app' }; },
        remove: opts => { macCalls.push({ fn: 'remove', opts }); return { ok: true, removed: true, exists: false }; },
        reveal: opts => { macCalls.push({ fn: 'reveal', opts }); return { ok: true, revealed: true }; }
      },
      parseSessionData: () => ({}),
      onStatus: () => {},
      discover: async () => [],
      connect: async () => ({
        socket: { addEventListener() {}, close() {} },
        onEvent(cb) { receiveEvent = cb; },
        async send(method, params) {
          if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
          if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
          if (method === 'Runtime.evaluate' && params?.expression?.includes('navigator.userAgent')) return { result: { value: { isHub: true } } };
          if (params?.expression?.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
            vm.runInNewContext(params.expression, { __agyPowertoolsReceive: (_id, data) => { lastReply = JSON.parse(JSON.stringify(data)); } });
          }
          return { result: { value: false } };
        }
      })
    });
    await stop.ready;
    await receiveEvent({ method: 'Runtime.executionContextCreated', params: { context: { id: 7, origin, auxData: { isDefault: true, frameId: 'frame' } } } });
    const rpc = async (method, payload = {}) => {
      lastReply = null;
      await receiveEvent({ method: 'Runtime.bindingCalled', params: { name: '__agyPowertoolsHost', executionContextId: 7, payload: JSON.stringify({ id: 1, method, ...payload }) } });
      return lastReply;
    };

    // Unconfirmed account: dashboard & quota.observe & switch & completeAdd must NOT write timeline
    await rpc('dashboard', { accountKey: 'unconfirmed@example.com' });
    const obsSkipped = await rpc('quota.observe', { groups: [], accountKey: 'unconfirmed@example.com' });
    assert.equal(obsSkipped.skipped, true);
    await rpc('accounts.switch', { accountId: 'b1' });
    await rpc('accounts.completeAdd', { email: 'b@example.com' });
    await rpc('accounts.syncActive', { snapshot: { email: 'pending@example.com' } });
    let timelineExists = false;
    try { readFs(join(dataDir, 'account-timeline.json'), 'utf8'); timelineExists = true; } catch {}
    assert.equal(timelineExists, false);

    // Confirmed syncActive records quota timeline and allows quota.observe
    await rpc('accounts.syncActive', { snapshot: { email: 'a@example.com' } });
    const timeline = JSON.parse(readFs(join(dataDir, 'account-timeline.json'), 'utf8'));
    assert.equal(timeline.at(-1)?.email, 'a@example.com');
    const obsAllowed = await rpc('quota.observe', { groups: [], accountKey: 'a@example.com' });
    assert.equal(obsAllowed.skipped, undefined);

    // macOS direct-launch RPC handlers forward home, dataDir, pluginDir, platform, nodePath
    assert.equal((await rpc('launcher.macStatus')).exists, false);
    assert.equal((await rpc('launcher.macCreate')).exists, true);
    assert.equal((await rpc('launcher.macReveal')).revealed, true);
    assert.equal((await rpc('launcher.macRemove')).removed, true);
    assert.deepEqual(macCalls.map(c => c.fn), ['inspect', 'create', 'reveal', 'remove']);
    assert.equal(macCalls[0].opts.pluginDir, resolve('.'));
    assert.equal(macCalls[1].opts.nodePath, process.execPath);
    assert.equal(macCalls[1].opts.platform, 'darwin');
    assert.equal(macCalls[1].opts.home, '/Users/demo');
  } finally {
    await stop?.();
    globalThis.fetch = fetchBefore;
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('Settings macDirectLauncher row renders only on macOS, toggles Create vs Reveal+Delete, copies CLI, handles errors, and has zero middle dots', async () => {
  const panelsSrc = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const i18nSrc = readFileSync(new URL('../lib/native-i18n.js', import.meta.url), 'utf8');
  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: Array.isArray(node.children) ? node.children.map(expand) : node.children };
  };
  const findByTestId = (node, tid) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const c of node) { const hit = findByTestId(c, tid); if (hit) return hit; } return null; }
    if (node.props?.['data-testid'] === tid) return node;
    return findByTestId(node.children, tid);
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };

  const renderSettings = ({ platform, language = 'zh-CN', initialStatus = null, createFail = '', copiedOut = [] }) => {
    const states = new Map();
    let currentComp = null;
    let slotIdx = 0;
    let status = initialStatus;
    const calls = [];
    const ctx = vm.createContext({
      document: {
        head: { append() {} },
        createElement: () => ({ dataset: {}, textContent: '', remove() {} }),
        createTreeWalker: () => ({ nextNode: () => null }),
        querySelectorAll: () => []
      },
      NodeFilter: { SHOW_TEXT: 4 },
      MutationObserver: class { observe() {} disconnect() {} },
      URL,
      window: { addEventListener() {}, removeEventListener() {} },
      navigator: {
        platform: platform === 'darwin' ? 'MacIntel' : platform === 'win32' ? 'Win32' : 'Linux x86_64',
        userAgent: '',
        clipboard: { writeText: async txt => { copiedOut.push(txt); } }
      },
      location: { pathname: '/powertools' },
      setTimeout: fn => { fn; return 1; },
      clearTimeout() {},
      __agyToZhTw: toZhTw,
      React: {
        Fragment: Symbol('Fragment'),
        createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
        useId: () => 'id-mac',
        useState: init => {
          const key = `${currentComp}:${slotIdx++}`;
          if (!states.has(key)) states.set(key, typeof init === 'function' ? init() : init);
          return [states.get(key), next => { states.set(key, typeof next === 'function' ? next(states.get(key)) : next); }];
        },
        useEffect: fn => { fn(); },
        useRef: v => ({ current: v }),
        useMemo: fn => fn(),
        useCallback: fn => fn,
        useSyncExternalStore: (_, g) => g()
      },
      HC: ({ children }) => children,
      IC: ({ children }) => children,
      JC: ({ children }) => children,
      KC: ({ children }) => children,
      GC: ({ children }) => children,
      kT: ({ children }) => children,
      lT: ({ children }) => children,
      mT: ({ children }) => children,
      nT: ({ children }) => children,
      Uy: props => ({ type: 'button', props, children: props.children || [] }),
      XP: props => ({ type: 'switch', props, children: [] }),
      UP: props => ({ type: 'row', props, children: [props.label, props.description, props.rightElement, props.extraContent] }),
      TP: ({ children }) => ({ type: 'card', props: {}, children }),
      VP: ({ children }) => ({ type: 'section', props: {}, children }),
      dq: props => ({ type: 'icon', props, children: [] }),
      Sy: ({ children }) => children,
      Wz: ({ children }) => children
    });
    const prevExpand = expand;
    const expandStateful = node => {
      if (!node || typeof node !== 'object') return node;
      if (Array.isArray(node)) return node.map(expandStateful);
      if (typeof node.type === 'function') {
        const prevComp = currentComp, prevSlot = slotIdx;
        currentComp = node.type.name || 'anon';
        slotIdx = 0;
        const out = node.type({ ...(node.props || {}), children: node.children });
        const res = expandStateful(out);
        currentComp = prevComp;
        slotIdx = prevSlot;
        return res;
      }
      return { ...node, children: Array.isArray(node.children) ? node.children.map(expandStateful) : node.children };
    };
    vm.runInContext(i18nSrc, ctx);
    vm.runInContext(panelsSrc, ctx);
    const panels = ctx.__agyPanels({
      adapter: { router: () => ({ navigate() {} }) },
      t: s => s,
      version: '2.16.11',
      platform,
      defaults: { enabled: true, language },
      project: { name: 'Agy Powertools', githubUrl: '', subscriptionUrl: '' },
      options: () => ({ enabled: true, language, macAutoRelaunch: true }),
      state: () => ({ contextWindow: { maxTokens: 1000000 } }),
      settingsError: () => '',
      proxyStatus: () => null,
      loadProxyStatus: async () => null,
      macDirectLauncher: () => status,
      refreshMacDirectLauncher: async () => { calls.push('refresh'); return status; },
      createMacDirectLauncher: async () => {
        calls.push('create');
        if (createFail) throw new Error(createFail);
        status = { supported: true, exists: true, cliCommand: 'node "$HOME/.gemini/config/plugins/agy-powertools/scripts/launch-macos.mjs"' };
        return status;
      },
      removeMacDirectLauncher: async () => {
        calls.push('remove');
        status = { supported: true, exists: false, cliCommand: 'node "$HOME/.gemini/config/plugins/agy-powertools/scripts/launch-macos.mjs"' };
        return status;
      },
      revealMacDirectLauncher: async () => { calls.push('reveal'); return { ok: true, revealed: true }; },
      change: async () => {},
      subscribe: () => () => {},
      revision: () => 0
    });
    const render = () => expandStateful({ type: panels.Settings, props: {}, children: [] });
    return { panels, render, calls, prevExpand };
  };

  // Hidden completely on Windows & Linux (including under System tab)
  for (const os of ['win32', 'linux']) {
    const view = renderSettings({ platform: os });
    let tree = view.render();
    findByTestId(tree, 'agy-settings-cat-system').props.onClick();
    tree = view.render();
    assert.equal(findByTestId(tree, 'agy-setting-row-macAutoRelaunch'), null);
    assert.equal(findByTestId(tree, 'agy-setting-row-macDirectLauncher'), null);
    view.panels.dispose();
  }

  // Shown on macOS under System tab: Create -> Reveal+Delete -> Delete -> Create, plus Copy CLI & zero middle dots
  const copied = [];
  const mac = renderSettings({
    platform: 'darwin',
    language: 'zh-CN',
    initialStatus: { supported: true, exists: false, cliCommand: 'node "$HOME/.gemini/config/plugins/agy-powertools/scripts/launch-macos.mjs"' },
    copiedOut: copied
  });
  let tree = mac.render();
  findByTestId(tree, 'agy-settings-cat-system').props.onClick();
  tree = mac.render();
  const row = findByTestId(tree, 'agy-setting-row-macDirectLauncher');
  assert.ok(row);
  assert.ok(findByTestId(tree, 'agy-setting-row-macAutoRelaunch'));
  const createBtn = findByTestId(row, 'agy-mac-launcher-create');
  const copyBtn = findByTestId(row, 'agy-mac-launcher-copy-cli');
  assert.ok(createBtn && copyBtn);
  assert.equal(findByTestId(row, 'agy-mac-launcher-reveal'), null);
  assert.equal(findByTestId(row, 'agy-mac-launcher-remove'), null);
  assert.doesNotMatch(collectText(row), /[\u00b7\u2022\u2027\u30fb]/);

  await createBtn.props.onClick();
  await new Promise(r => setImmediate(r));
  tree = mac.render();
  const rowAfterCreate = findByTestId(tree, 'agy-setting-row-macDirectLauncher');
  assert.equal(findByTestId(rowAfterCreate, 'agy-mac-launcher-create'), null);
  const revealBtn = findByTestId(rowAfterCreate, 'agy-mac-launcher-reveal');
  const removeBtn = findByTestId(rowAfterCreate, 'agy-mac-launcher-remove');
  const feedbackOk = findByTestId(rowAfterCreate, 'agy-mac-launcher-feedback');
  assert.ok(revealBtn && removeBtn && feedbackOk);
  assert.equal(feedbackOk.props['data-tone'], 'ok');
  assert.doesNotMatch(collectText(rowAfterCreate), /[\u00b7\u2022\u2027\u30fb]/);

  await revealBtn.props.onClick();
  await copyBtn.props.onClick();
  await new Promise(r => setImmediate(r));
  assert.equal(copied.at(-1), 'node "$HOME/.gemini/config/plugins/agy-powertools/scripts/launch-macos.mjs"');

  await removeBtn.props.onClick();
  await new Promise(r => setImmediate(r));
  tree = mac.render();
  assert.ok(findByTestId(tree, 'agy-mac-launcher-create'));
  assert.equal(findByTestId(tree, 'agy-mac-launcher-remove'), null);
  mac.panels.dispose();

  // Error handling surfaces inline error feedback cleanly
  const errMac = renderSettings({
    platform: 'darwin',
    language: 'en',
    initialStatus: { supported: true, exists: false, cliCommand: 'node launch-macos.mjs' },
    createFail: 'Antigravity.app was not found'
  });
  let errTree = errMac.render();
  findByTestId(errTree, 'agy-settings-cat-system').props.onClick();
  errTree = errMac.render();
  await findByTestId(errTree, 'agy-mac-launcher-create').props.onClick();
  await new Promise(r => setImmediate(r));
  errTree = errMac.render();
  const fbErr = findByTestId(errTree, 'agy-mac-launcher-feedback');
  assert.ok(fbErr);
  assert.equal(fbErr.props['data-tone'], 'error');
  assert.match(collectText(fbErr), /Antigravity\.app was not found/);
  assert.doesNotMatch(collectText(errTree), /[\u00b7\u2022\u2027\u30fb]/);
  errMac.panels.dispose();
});

test('duration carries >= 1h, tokens carry >= 1e9 to B and format zh 万/亿/萬/億, and moneyText converts USD/CNY live across SessionStatsDetails, ContextDetails, and ResponseTurnMeta', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-fmt';
  p.context.__agyToZhTw = toZhTw;
  let capturedEnv = null;
  const renderedByKind = new Map();
  p.context.React = {
    Fragment: Symbol('Fragment'),
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    useEffect() {},
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(el) { renderedByKind.set(mount.dataset.agyPowertoolsRoot, el); },
        unmount() {}
      };
    }
  };
  p.context.getComputedStyle = () => ({ display: 'flex' });
  p.context.HC = ({ children }) => ({ type: 'popover', props: {}, children });
  p.context.IC = ({ children }) => ({ type: 'trigger', props: {}, children });
  p.context.JC = props => ({ type: 'dialog', props, children: props.children || [] });
  p.context.Uy = props => ({ type: 'button', props, children: props.children || [] });
  p.context.k0 = props => ({ type: 'disclosure', props, children: [props.trigger, ...(props.children || [])] });
  p.context.Sy = props => ({ type: 'tooltip', props, children: props.children || [] });
  p.context.dq = props => ({ type: 'icon', props, children: [] });
  p.context.HU = m => m?.stepIndex;
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-fmt';
  p.context.__agyPanels = env => { capturedEnv = env; return { Page: () => null, Sidebar: () => null, dispose() {} }; };

  const parent = { insertBefore(child) { child.isConnected = true; } };
  const trigger = { isConnected: true, parentElement: parent, nextSibling: null, closest: sel => sel === '.surface-composer-card' ? {} : null };
  const feedbackBtn = { parentElement: { insertBefore(child) { child.isConnected = true; } } };
  const responseEl = {
    isConnected: true,
    firstChild: null,
    children: [],
    insertBefore(child) { child.isConnected = true; },
    closest: sel => sel === '[data-turn-content]' ? {
      querySelector: s => s === '[aria-label="Bad response"]' ? feedbackBtn : null,
      querySelectorAll: () => []
    } : null,
    querySelector: () => null,
    querySelectorAll: () => []
  };
  p.context.__agyNativeAdapter.fiber = el => el === responseEl ? { memoizedProps: { container: { steps: [{ step: { case: 'userInput' }, metadata: { stepIndex: 1 } }] } }, return: null } : null;
  p.document.querySelectorAll = sel => {
    if (sel === '[data-testid="model-selector-trigger"]') return [trigger];
    if (sel === '[data-testid="agent-response"]') return [responseEl];
    return [];
  };

  let stored = { enabled: true, contextRing: true, speedStats: true, timing: true, turnMeta: true, language: 'zh-CN', tokenUnit: 'compact', currency: 'USD' };
  let serverFxRate;
  const sampleState = {
    conversationId: 'conv-fmt',
    modelName: 'Gemini 4 Carbon',
    costUsd: 10.5,
    contextWindow: {
      usedPercent: 24,
      usedTokens: 237700,
      maxTokens: 1000000,
      inputTokens: 8540,
      cacheReadTokens: 229160,
      categories: [
        { key: 'msgs', label: 'Chat Messages', tokens: 237700, percent: 23.8 },
        { key: 'free', label: '剩余空间', tokens: 762300, percent: 76.2 }
      ]
    },
    telemetry: {
      turnCount: 3,
      stepCount: 20,
      totalTokens: 1183000000,
      inputTokens: 14210000,
      cacheReadTokens: 237700,
      outputTokens: 8540,
      thinkingTokens: 381,
      requestCount: 12,
      errorCount: 0,
      toolCount: 6,
      tps: 54,
      peakTps: 88,
      latestTps: 60,
      cacheHitPercent: 92,
      modelTimeMs: 78798000,
      toolTimeMs: 125000,
      avgTtftMs: 42000
    },
    turns: [{
      turnNumber: 1,
      status: 'done',
      stepIndexStart: 1,
      stepIndexEnd: 5,
      durationMs: 78798000,
      completedAtIso: '2026-11-27T10:00:00Z',
      toolCalls: [],
      toolGroups: [],
      modelName: 'Gemini 4 Carbon',
      shortModel: 'Carbon',
      newInputTokens: 8540,
      cacheReadTokens: 229160,
      totalInputTokens: 237700,
      outputTokens: 15000,
      thinkingTokens: 0,
      cacheHitPercent: 96,
      requestCount: 2,
      tps: 58,
      costUsd: 0.0008
    }],
    requests: [],
    errors: []
  };

  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, { ...stored });
      else if (req.method === 'settings.set') { stored = { ...stored, ...req.settings }; p.context.__agyPowertoolsReceive(req.id, { ...stored }); }
      else if (req.method === 'state') {
        const reply = JSON.parse(JSON.stringify(sampleState));
        if (serverFxRate != null) reply.fxRate = serverFxRate;
        p.context.__agyPowertoolsReceive(req.id, reply);
      }
      else p.context.__agyPowertoolsReceive(req.id, { ok: true });
    });
  };
  p.context.__agyInitialSettings = { ...stored };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 25));

  const collectText = node => {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    if (typeof node === 'object') {
      if (typeof node.type === 'function') return collectText(node.type({ ...(node.props || {}), children: node.children }));
      return collectText(node.children);
    }
    return '';
  };

  // 1. Default zh-CN + compact + USD: hours carry, >=1e9 carries to B, USD formatted
  let ringText = collectText(renderedByKind.get('ring'));
  let compText = collectText(renderedByKind.get('completion'));
  let metaText = collectText(renderedByKind.get('turn-meta'));
  assert.match(ringText, /1\.18B/);
  assert.match(ringText, /14\.2M/);
  assert.match(ringText, /237\.7k/);
  assert.match(ringText, /\$10\.50/);
  assert.match(ringText, /21小时53分18秒/);
  assert.match(ringText, /2分5秒/);
  assert.match(ringText, /42秒/);
  assert.match(compText, /用时 21小时53分18秒/);
  assert.match(metaText, /\$0\.0008/);
  assert.doesNotMatch(`${ringText} ${compText} ${metaText}`, /[\u00b7\u2022\u2027\u30fb]/);

  // 2. Switch to zh-CN + zh units + CNY with absent live FX rate -> uses silent 6.7 fallback
  assert.equal(capturedEnv.fxRate(), 6.7);
  await capturedEnv.change({ tokenUnit: 'zh', currency: 'CNY' });
  ringText = collectText(renderedByKind.get('ring'));
  metaText = collectText(renderedByKind.get('turn-meta'));
  assert.match(ringText, /11\.83亿/);
  assert.match(ringText, /1421万/);
  assert.match(ringText, /23\.77万 \/ 100万/);
  assert.match(ringText, /\b8540\b/);
  assert.match(ringText, /\b381\b/);
  assert.match(ringText, /¥70\.35/);
  assert.match(metaText, /23\.77万/);
  assert.match(metaText, /1\.5万/);
  assert.match(metaText, /¥0\.0054/);
  assert.doesNotMatch(`${ringText} ${metaText}`, /[\u00b7\u2022\u2027\u30fb]/);

  // 2b. Live FX broadcast (7.5) updates rendered CNY prices silently and instantaneously
  p.context.__agyPowertoolsSetFxRate(7.5);
  assert.equal(capturedEnv.fxRate(), 7.5);
  ringText = collectText(renderedByKind.get('ring'));
  metaText = collectText(renderedByKind.get('turn-meta'));
  assert.match(ringText, /¥78\.75/);
  assert.match(metaText, /¥0\.0060/);

  // 3. Switch to zh-TW + zh units + CNY with state-delivered live FX rate 7.2: Traditional 小時 / 億 / 萬
  serverFxRate = 7.2;
  await capturedEnv.change({ language: 'zh-TW' });
  await capturedEnv.refreshState();
  assert.equal(capturedEnv.fxRate(), 7.2);
  ringText = collectText(renderedByKind.get('ring'));
  compText = collectText(renderedByKind.get('completion'));
  assert.match(ringText, /21小時53分18秒/);
  assert.match(ringText, /11\.83億/);
  assert.match(ringText, /23\.77萬 \/ 100萬/);
  assert.match(ringText, /¥75\.60/);
  assert.match(compText, /21小時53分18秒/);

  // 4. Switch to en + compact + USD: 21h 53m 18s / 2m 5s / 42s / 1.18B / $10.50
  await capturedEnv.change({ language: 'en', tokenUnit: 'compact', currency: 'USD' });
  ringText = collectText(renderedByKind.get('ring'));
  compText = collectText(renderedByKind.get('completion'));
  assert.match(ringText, /21h 53m 18s/);
  assert.match(ringText, /2m 5s/);
  assert.match(ringText, /42s/);
  assert.match(ringText, /1\.18B/);
  assert.match(ringText, /\$10\.50/);
  assert.match(compText, /Worked for 21h 53m 18s/);

  // 5. Zero-decimal JPY & live multi-currency FX broadcast (JPY + THB) and Thai duration formatting
  await capturedEnv.change({ language: 'th', tokenUnit: 'compact', currency: 'JPY' });
  ringText = collectText(renderedByKind.get('ring'));
  metaText = collectText(renderedByKind.get('turn-meta'));
  assert.match(ringText, /21 ชม\. 53 น\. 18 วิ/);
  assert.match(ringText, /¥1,575/);
  assert.match(metaText, /¥0\.12/);
  p.context.__agyPowertoolsSetFxRate(7.4, { CNY: 7.4, JPY: 160, THB: 35, EUR: 0.90 });
  assert.equal(capturedEnv.fxRates().JPY, 160);
  assert.equal(capturedEnv.fxRates().THB, 35);
  ringText = collectText(renderedByKind.get('ring'));
  metaText = collectText(renderedByKind.get('turn-meta'));
  assert.match(ringText, /¥1,680/);
  assert.match(metaText, /¥0\.13/);
  await capturedEnv.change({ currency: 'THB' });
  ringText = collectText(renderedByKind.get('ring'));
  assert.match(ringText, /฿367\.50/);
  await capturedEnv.change({ currency: 'EUR' });
  ringText = collectText(renderedByKind.get('ring'));
  assert.match(ringText, /€9\.45/);
  p.context.__agyPowertools.dispose();
});

test('QuickPopover tracks available width and preserves its content and width during dismissal', () => {
  const panelsCode = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const styles = [];
  const states = [];
  const effects = [];
  const resizeObservers = [];
  const winListeners = new Map();
  let stateIdx = 0;
  let quickEnabled = true;

  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useId: () => 'qp-tip-1',
    useState: init => {
      const i = stateIdx++;
      if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
      return [states[i], val => { states[i] = typeof val === 'function' ? val(states[i]) : val; }];
    },
    useEffect: (fn, deps) => { effects.push({ fn, deps }); },
    useLayoutEffect: (fn, deps) => { effects.push({ fn, deps }); },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };

  let innerWidth = 1024;
  let anchorRect = { left: 955, right: 983, top: 38, bottom: 66, width: 28, height: 28 };
  let anchorConnected = true;
  const anchorEl = {
    get isConnected() { return anchorConnected; },
    getBoundingClientRect: () => anchorRect,
    closest: () => null,
    parentElement: null
  };

  const ctx = vm.createContext({
    React,
    Intl,
    URL,
    ResizeObserver: class MockResizeObserver {
      constructor(cb) {
        this.cb = cb;
        this.observed = [];
        this.disconnected = false;
        resizeObservers.push(this);
      }
      observe(el) { this.observed.push(el); }
      disconnect() { this.disconnected = true; }
      trigger() { this.cb([], this); }
    },
    get innerWidth() { return innerWidth; },
    window: {
      addEventListener: (type, fn) => {
        if (!winListeners.has(type)) winListeners.set(type, new Set());
        winListeners.get(type).add(fn);
      },
      removeEventListener: (type, fn) => {
        winListeners.get(type)?.delete(fn);
      }
    },
    document: {
      createElement: tag => ({ tagName: tag, dataset: {}, textContent: '', remove() {} }),
      head: { append: node => styles.push(node) },
      body: { nodeName: 'BODY' },
      documentElement: {}
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    __agyDashboard: {
      dateRange: () => ({ preset: 'weeklyQuota', start: 0, end: 1, activePools: [], status: 'unstarted' }),
      summarizeRequests: () => ({ requests: [], success: 0, errors: 0, tokens: 0, inputTokens: 0, cacheReadTokens: 0, outputTokens: 0, cost: 0, priced: 0, points: [], models: [] }),
      distributionModels: () => [],
      subscriptionIdentity: () => ({ family: 'pro', style: 'pro', label: 'Pro' }),
      annotateCacheAnomalies: () => new Map()
    },
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    Uy: 'button',
    Sy: 'tooltip',
    dq: ({ name }) => ({ type: 'icon', props: { name }, children: [] }),
    HC: ({ children, ...p }) => React.createElement('popover', p, ...(Array.isArray(children) ? children : [children])),
    IC: ({ children, ...p }) => React.createElement('popover-trigger', p, ...(Array.isArray(children) ? children : [children])),
    JC: ({ children, ...p }) => React.createElement('popover-content', p, ...(Array.isArray(children) ? children : [children])),
    VP: 'section',
    TP: 'card',
    UP: 'row',
    XP: 'switch'
  });

  vm.runInContext(panelsCode, ctx);
  const panels = ctx.__agyPanels({
    t: v => v,
    options: () => ({ enabled: true, titlebarQuickPanel: quickEnabled, language: 'zh-CN' }),
    dashboard: () => null,
    loadDashboard: () => Promise.resolve(null),
    loadProxyStatus: () => Promise.resolve(null),
    subscribe: () => () => {},
    revision: () => 0,
    capabilities: () => ({ models: [] })
  });

  const css = styles[0].textContent;
  assert.doesNotMatch(css, /\.pt-qp-pop\{[^}]*64vw/);
  assert.match(css, /\.pt-qp-pop\{[^}]*width:min\(940px,var\(--pt-qp-max-w,calc\(100vw - 24px\)\)\)!important;max-width:calc\(100vw - 24px\)!important;/);

  const render = () => {
    stateIdx = 0;
    effects.length = 0;
    const tree = panels.QuickPopover();
    if (tree?.props?.ref) tree.props.ref(anchorEl);
    return tree;
  };
  const renderAndRunEffects = () => {
    const tree = render();
    const cleanups = effects.map(e => e.fn()).filter(fn => typeof fn === 'function');
    return { tree, cleanups };
  };
  const popupOf = tree => tree.children[0].children[1];
  const popupWidth = () => popupOf(render()).props.style['--pt-qp-max-w'];

  // Closed by default: no width variable or resize listener active
  let pass = renderAndRunEffects();
  assert.equal(popupWidth(), undefined);
  assert.equal(winListeners.get('resize')?.size || 0, 0);

  // Opening at 1024px window keeps 971px available width so min(940px, 971px) stays at full 940px
  pass.tree.children[0].props.onOpenChange(true);
  assert.equal(popupWidth(), '971px');
  for (const fn of pass.cleanups) fn();
  pass = renderAndRunEffects();
  assert.equal(popupWidth(), '971px');
  assert.equal(winListeners.get('resize')?.size, 1);

  // Re-observing the same geometry preserves the existing width
  resizeObservers.at(-1).trigger();
  assert.equal(popupWidth(), '971px');

  // Shrinking to 960px (half-screen) caps to 907px (rect.right - 12px left margin) rather than 64vw (614px)
  innerWidth = 960;
  anchorRect = { left: 891, right: 919, top: 38, bottom: 66, width: 28, height: 28 };
  for (const fn of winListeners.get('resize')) fn();
  assert.equal(popupWidth(), '907px');

  // Expanding back to wide 1728px updates available width to 1674px (so min(940px, 1674px) returns to 940px)
  innerWidth = 1728;
  anchorRect = { left: 1658, right: 1686, top: 38, bottom: 66, width: 28, height: 28 };
  resizeObservers.at(-1).trigger();
  assert.equal(popupWidth(), '1674px');

  // Left-half anchor edge case prefers larger right-side space instead of collapsing against left margin
  innerWidth = 1000;
  anchorRect = { left: 20, right: 48, top: 38, bottom: 66, width: 28, height: 28 };
  resizeObservers.at(-1).trigger();
  assert.equal(popupWidth(), '968px');

  // Disconnected or zero-size anchor skips overwriting
  anchorRect = { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
  resizeObservers.at(-1).trigger();
  assert.equal(popupWidth(), '968px');
  anchorConnected = false;
  anchorRect = { left: 955, right: 983, top: 38, bottom: 66, width: 28, height: 28 };
  resizeObservers.at(-1).trigger();
  assert.equal(popupWidth(), '968px');

  // The native primitive keeps the card visible until its exit animation ends
  anchorConnected = true;
  pass.tree.children[0].props.onOpenChange(false);
  for (const fn of pass.cleanups) fn();
  pass = renderAndRunEffects();
  assert.equal(pass.tree.children[0].props.open, false);
  assert.equal(popupWidth(), '968px');
  assert.equal(popupOf(pass.tree).children[0].props.className, 'pt-qp');
  assert.equal(winListeners.get('resize')?.size || 0, 0);
  assert.equal(resizeObservers.every(ro => ro.disconnected), true);

  // Reopening measures the current anchor before presenting the card
  pass.tree.children[0].props.onOpenChange(true);
  for (const fn of pass.cleanups) fn();
  pass = renderAndRunEffects();
  assert.equal(popupWidth(), '971px');
  quickEnabled = false;
  for (const fn of pass.cleanups) fn();
  pass = renderAndRunEffects();
  assert.equal(pass.tree, null);
  assert.equal(winListeners.get('resize')?.size || 0, 0);
  panels.dispose();
});

test('Issues #115/#116: muted & icon-only composer indicators (main + subagent), inline composer quota + 268px MD3 wavy popover, independent composerQuotaWindow, and monochrome halo', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-115-116';
  const renderedByKind = new Map();
  const rootMounts = new Map();
  let sidebarInsertCalls = 0;

  const makeBox = extra => ({
    children: [],
    isConnected: true,
    firstChild: null,
    nextSibling: null,
    parentElement: null,
    getBoundingClientRect() { return { width: 640, height: 104 }; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    insertBefore(node, before) {
      if (this === sidebarFooter) sidebarInsertCalls++;
      const idx = this.children.indexOf(node);
      if (idx >= 0) this.children.splice(idx, 1);
      node.isConnected = true;
      node.parentElement = this;
      if (before && this.children.includes(before)) this.children.splice(this.children.indexOf(before), 0, node);
      else this.children.push(node);
      this.firstChild = this.children[0] || null;
      for (let i = 0; i < this.children.length; i++) this.children[i].nextSibling = this.children[i + 1] || null;
    },
    remove() {
      if (this.parentElement) {
        const idx = this.parentElement.children.indexOf(this);
        if (idx >= 0) this.parentElement.children.splice(idx, 1);
        this.parentElement.firstChild = this.parentElement.children[0] || null;
        for (let i = 0; i < this.parentElement.children.length; i++) {
          this.parentElement.children[i].nextSibling = this.parentElement.children[i + 1] || null;
        }
      }
      this.isConnected = false;
      this.parentElement = null;
    },
    ...extra
  });

  const mainCard = makeBox({ cid: 'conv-115-116' });
  const flexRow = makeBox({});
  const model = makeBox({
    textContent: 'Gemini 4 Carbon',
    parentElement: flexRow,
    closest: sel => sel === '.surface-composer-card' ? mainCard : null
  });
  mainCard.querySelector = sel => sel === '[data-testid="model-selector-trigger"]' ? model : null;

  const subLeftRow = makeBox({});
  const subCard = makeBox({
    cid: 'sub-115',
    querySelector: sel => sel.includes('agy-composer-footer') ? subLeftRow : null
  });

  const sidebarFooter = makeBox({});
  const settingsBtn = makeBox({ parentElement: sidebarFooter });
  sidebarFooter.children.push(settingsBtn);
  sidebarFooter.firstChild = settingsBtn;

  p.document.querySelector = sel => sel === '[data-testid="settings-button"]' ? settingsBtn : null;
  p.document.querySelectorAll = sel => {
    if (sel === '[data-testid="model-selector-trigger"]') return [model];
    if (sel === '.surface-composer-card') return [mainCard, subCard];
    return [];
  };
  p.context.getComputedStyle = el => el === mainCard ? { borderRadius: '20px', display: 'flex' } : { display: 'flex' };
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useRef: init => ({ current: init }),
    useId: () => ':r115:',
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useEffect: fn => { fn(); },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = ({ children }) => children;
  p.context.IC = ({ children }) => children;
  p.context.JC = ({ children, ...props }) => ({ type: 'div', props, children });
  p.context.KC = ({ children }) => children;
  p.context.Uy = 'button';
  p.context.k0 = 'div';
  p.context.dq = 'icon';
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.composerCascadeId = el => el?.cid || '';
  const navigated = [];
  p.context.__agyNativeAdapter.router = () => ({ navigate: arg => navigated.push(arg) });
  p.context.__agyNativeAdapter.subagents = () => [{ id: 'sub-115', parentId: 'conv-115-116', title: 'Worker', status: 'running', stepCount: 2 }];

  let quotaFractionGemini = 0.88;
  let quotaFractionGeminiWeekly = 0.42;
  let quotaFractionClaude = 0.14;
  p.context.__agyNativeAdapter.service = () => ({
    retrieveUserQuotaSummary: async () => ({
      response: {
        groups: [
          {
            displayName: 'Gemini Models',
            buckets: [
              { bucketId: 'gemini-5h', window: '5h', remainingFraction: quotaFractionGemini, resetTimeMs: Date.now() + 3_600_000 },
              { bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: quotaFractionGeminiWeekly, resetTimeMs: Date.now() + 86_400_000 * 2 }
            ]
          },
          {
            displayName: 'Claude / GPT',
            buckets: [
              { bucketId: 'claude-5h', window: '5h', remainingFraction: quotaFractionClaude, resetTimeMs: Date.now() + 1_800_000 }
            ]
          }
        ]
      }
    })
  });

  let ringRenderCount = 0;
  p.context.ReactDOM = {
    createRoot(mount) {
      const kind = mount.dataset?.agyPowertoolsRoot;
      rootMounts.set(kind, mount);
      return {
        render(tree) {
          renderedByKind.set(kind, tree);
          if (kind === 'ring') ringRenderCount++;
        },
        unmount() {
          if (rootMounts.get(kind) === mount) rootMounts.delete(kind);
        }
      };
    }
  };

  let env = null;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = value => {
    env = value;
    return {
      Page: () => null,
      Sidebar: () => null,
      AccountSwitcher: () => ({ type: 'div', props: { 'data-testid': 'mock-switcher' }, children: [] }),
      dispose() {}
    };
  };

  let curSettings = {
    enabled: true,
    language: 'zh-CN',
    contextRing: true,
    speedStats: true,
    composerIndicatorTone: 'semantic',
    composerIndicatorCompact: false,
    composerQuota: true,
    composerQuotaWindow: 'auto',
    composerQuotaHalo: true,
    composerQuotaHaloWindow: 'auto',
    composerQuotaHaloTone: 'semantic',
    multiAccount: true,
    accountSwitcher: true,
    subagentTelemetry: true
  };
  const makeState = () => ({
    conversationId: 'conv-115-116',
    stateRev: 1,
    settings: { ...curSettings },
    contextWindow: { usedPercent: 88, usedTokens: 88000, maxTokens: 100000, categories: [] },
    telemetry: { turnCount: 1, stepCount: 3, totalTokens: 90000, latestTps: 78, tps: 78, requestCount: 1, errorCount: 0, toolCount: 1 },
    progress: { status: 'complete', tasks: [] },
    turns: [],
    requests: []
  });

  p.context.__agyInitialSettings = { ...curSettings };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, { ...curSettings });
      else if (req.method === 'settings.set') { curSettings = { ...curSettings, ...req.settings }; p.context.__agyPowertoolsReceive(req.id, { ...curSettings }); }
      else if (req.method === 'state') p.context.__agyPowertoolsReceive(req.id, makeState());
      else if (req.method === 'subagents.stats') {
        p.context.__agyPowertoolsReceive(req.id, {
          items: {
            'sub-115': {
              conversationId: 'sub-115',
              modelName: 'Gemini 4 Flash',
              shortModel: 'Flash',
              contextWindow: { usedPercent: 96, usedTokens: 96000, maxTokens: 100000, categories: [] },
              telemetry: { totalTokens: 96000, tps: 84, latestTps: 84, requestCount: 1, errorCount: 0, toolCount: 1 }
            }
          }
        });
      } else {
        p.context.__agyPowertoolsReceive(req.id, {});
      }
    });
  };

  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 40));

  const renderTree = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(renderTree);
    if (typeof node.type === 'function') {
      const states = [];
      let idx = 0;
      const prevState = p.context.React.useState;
      const prevEffect = p.context.React.useEffect;
      p.context.React.useState = init => {
        const i = idx++;
        if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
        return [states[i], v => { states[i] = typeof v === 'function' ? v(states[i]) : v; }];
      };
      p.context.React.useEffect = fn => { fn(); };
      try {
        let out = node.type({ ...node.props, children: node.children });
        idx = 0;
        p.context.React.useEffect = () => {};
        out = node.type({ ...node.props, children: node.children });
        return renderTree(out);
      } finally {
        p.context.React.useState = prevState;
        p.context.React.useEffect = prevEffect;
      }
    }
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(renderTree) };
  };
  const findById = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const x of node) { const r = findById(x, id); if (r) return r; } return null; }
    if (node.props?.['data-testid'] === id) return node;
    return findById(node.children, id);
  };
  const findAll = (node, pred, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const x of node) findAll(x, pred, out); return out; }
    if (pred(node)) out.push(node);
    findAll(node.children, pred, out);
    return out;
  };
  const collectText = node => {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };

  // 1. Semantic mode: bright warning/success colors on main + subagent triggers, auto window picks lower weekly 42% (warning amber)
  let mainTree = renderTree(renderedByKind.get('ring'));
  let subTree = renderTree(renderedByKind.get('subagent-composer'));
  let haloTree = renderTree(renderedByKind.get('quota-halo'));
  assert.equal(findById(mainTree, 'agy-context-ring-trigger').props.style.color, 'var(--warning)');
  assert.equal(findById(mainTree, 'agy-speed-stats-trigger').props.style.color, 'var(--success)');
  const quotaTrigger = findById(mainTree, 'agy-composer-quota-trigger');
  assert.ok(quotaTrigger);
  assert.equal(quotaTrigger.props['data-window'], 'weekly');
  assert.equal(quotaTrigger.props['data-percent'], '42');
  assert.equal(quotaTrigger.props.style.color, 'var(--warning)');
  assert.ok(collectText(quotaTrigger).includes('42%'));
  assert.equal(findAll(mainTree, n => String(n.props?.className || '').includes('agy-composer-label')).length, 3);

  // Popover renders 268px MD3 Expressive wavy bar layout (no 当前 pill, 13px group headers > sub-rows, wavy SVG bars, sleek ghost link footer)
  const quotaPop = findById(mainTree, 'agy-composer-quota-popover');
  assert.ok(quotaPop);
  assert.match(String(quotaPop.props.className || ''), /!w-\[268px\]/);
  const densityCss = p.nodes.find(el => el.dataset?.agyDensityStyle === '')?.textContent || '';
  assert.match(densityCss, /\[data-testid="agy-composer-quota-popover"\]\{width:268px!important\}/);
  const popText = collectText(quotaPop);
  assert.ok(popText.includes('Gemini'));
  assert.ok(popText.includes('88%'));
  assert.ok(popText.includes('42%'));
  assert.ok(popText.includes('Claude/GPT'));
  assert.ok(popText.includes('14%'));
  assert.equal(popText.includes('当前'), false, 'ComposerQuotaDetails must not show loud 当前 pill badge');
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(popText), false);
  const group0 = findById(quotaPop, 'agy-composer-quota-group-0');
  const group1 = findById(quotaPop, 'agy-composer-quota-group-1');
  assert.equal(group0.props['data-active'], 'true');
  assert.equal(group1.props['data-active'], undefined);
  const title0 = findById(group0, 'agy-composer-quota-group-title-0');
  const title1 = findById(group1, 'agy-composer-quota-group-title-1');
  assert.equal(title0.props.style.fontSize, 13);
  assert.equal(title0.props.style.fontWeight, 'var(--agy-fw-semibold, 600)');
  assert.equal(title0.props.style.color, 'var(--foreground)');
  assert.equal(title1.props.style.fontSize, 13);
  assert.equal(title1.props.style.color, 'color-mix(in srgb, var(--foreground) 84%, transparent)');
  const activeDot = findAll(group0, n => String(n.props?.className || '').includes('w-1.5 h-1.5 rounded-full'))[0];
  const inactiveDot = findAll(group1, n => String(n.props?.className || '').includes('w-1.5 h-1.5 rounded-full'))[0];
  assert.equal(activeDot.props.style.background, 'var(--primary)');
  assert.equal(inactiveDot.props.style.background, 'color-mix(in srgb, var(--muted-foreground) 45%, transparent)');
  const quotaBars = findAll(quotaPop, n => n.props?.['data-testid'] === 'agy-quota-progress-bar');
  assert.equal(quotaBars.length, 3);
  for (const bar of quotaBars) {
    assert.equal(bar.type, 'div');
    assert.equal(bar.props.style.height, 6);
    assert.equal(bar.props.style.borderRadius, 9999);
    const fills = findAll(bar, n => n.props?.['data-testid'] === 'agy-quota-progress-fill');
    assert.equal(fills.length, 1, 'partial quota must render straight rounded fill bar');
    assert.equal(fills[0].props.style.borderRadius, 9999);
  }
  assert.equal(findAll(quotaBars[0], n => n.props?.['data-testid'] === 'agy-quota-progress-fill')[0].props.style.background, 'var(--primary)');
  assert.equal(findAll(quotaBars[2], n => n.props?.['data-testid'] === 'agy-quota-progress-fill')[0].props.style.background, 'var(--warning)');
  const openTabBtn = findById(quotaPop, 'agy-composer-quota-open-tab');
  assert.equal(openTabBtn.type, 'button');
  assert.equal(openTabBtn.props.variant, undefined, 'Footer link must be sleek ghost link button, not secondary block button');
  assert.match(String(openTabBtn.props.className || ''), /justify-between/);
  assert.equal(findAll(openTabBtn, n => n.type === 'svg').length, 1);
  openTabBtn.props.onClick();
  assert.deepEqual(JSON.parse(JSON.stringify(navigated)), [{ to: '/powertools' }]);

  // Subagent semantic colors
  assert.equal(findById(subTree, 'agy-subagent-context-ring-trigger').props.style.color, 'var(--error)');
  const subSpeedTrigger = findById(subTree, 'agy-subagent-speed-stats-trigger');
  assert.equal(subSpeedTrigger.children[0].props.style.color, 'var(--success)');
  assert.equal(findAll(subTree, n => String(n.props?.className || '').includes('agy-composer-label')).length, 2);

  // Semantic halo uses linearGradient with amber stop
  const semHalo = findById(haloTree, 'agy-composer-quota-halo');
  assert.equal(semHalo.props['data-halo-tone'], 'semantic');
  assert.ok(findAll(semHalo, n => n.type === 'linearGradient').length === 1);

  // Sidebar footer mounts only AccountSwitcher above settingsBtn (no sidebar quota strip) with zero insertBefore ping-pong
  assert.deepEqual(
    sidebarFooter.children.map(c => c.dataset?.agyPowertoolsRoot || 'settings-btn'),
    ['account-switcher', 'settings-btn']
  );
  const insertsBeforeStableRefresh = sidebarInsertCalls;
  await env.refreshState();
  assert.equal(sidebarInsertCalls, insertsBeforeStableRefresh, 'account-switcher must not ping-pong insertBefore');

  // 2. Muted + Compact mode + Monochrome halo + independent composerQuotaWindow (5h) vs composerQuotaHaloWindow (weekly)
  const rendersBeforeTone = ringRenderCount;
  await env.change({ composerIndicatorTone: 'muted', composerIndicatorCompact: true, composerQuotaWindow: '5h', composerQuotaHaloWindow: 'weekly', composerQuotaHaloTone: 'monochrome' });
  assert.ok(ringRenderCount > rendersBeforeTone, 'composerRingSig must re-render NativeEntry on tone/compact/window change');

  mainTree = renderTree(renderedByKind.get('ring'));
  subTree = renderTree(renderedByKind.get('subagent-composer'));
  haloTree = renderTree(renderedByKind.get('quota-halo'));

  // Main composer triggers: muted gray (color undefined), icon-only (size: 'icon', 0 .agy-composer-label spans), composerQuotaWindow='5h' -> 88%
  for (const id of ['agy-context-ring-trigger', 'agy-speed-stats-trigger', 'agy-composer-quota-trigger']) {
    const btn = findById(mainTree, id);
    assert.ok(btn, `Expected ${id}`);
    assert.equal(btn.props.style.color, undefined, `${id} must suppress bright color in muted mode`);
    assert.equal(btn.props.size, 'icon', `${id} must use compact icon size when composerIndicatorCompact is true`);
    assert.equal(btn.props['data-indicator-tone'], 'muted');
    assert.equal(btn.props['data-indicator-compact'], 'true');
  }
  assert.equal(findById(mainTree, 'agy-composer-quota-trigger').props['data-window'], '5h');
  assert.equal(findById(mainTree, 'agy-composer-quota-trigger').props['data-percent'], '88');
  assert.equal(findAll(mainTree, n => String(n.props?.className || '').includes('agy-composer-label')).length, 0);

  // Subagent composer triggers: muted gray + icon-only
  const subCtx = findById(subTree, 'agy-subagent-context-ring-trigger');
  const subSpd = findById(subTree, 'agy-subagent-speed-stats-trigger');
  assert.equal(subCtx.props.style.color, undefined);
  assert.equal(subCtx.props.size, 'icon');
  assert.equal(subSpd.children[0].props.style.color, undefined);
  assert.equal(subSpd.props.size, 'icon');
  assert.equal(findAll(subTree, n => String(n.props?.className || '').includes('agy-composer-label')).length, 0);

  // Monochrome halo stays on composerQuotaHaloWindow='weekly' (42%) independently of composerQuotaWindow='5h' (88%)
  const monoHalo = findById(haloTree, 'agy-composer-quota-halo');
  assert.equal(monoHalo.props['data-halo-tone'], 'monochrome');
  assert.equal(monoHalo.props['data-window'], 'weekly');
  assert.equal(monoHalo.props['data-percent'], '42');
  assert.equal(findAll(monoHalo, n => n.type === 'linearGradient').length, 0);
  const strokePath = findAll(monoHalo, n => n.props?.className === 'agy-quota-halo-stroke')[0];
  assert.equal(strokePath.props.stroke, 'color-mix(in srgb, var(--foreground) 38%, transparent)');

  // Swapping windows updates each surface independently
  const rendersBeforeSwap = ringRenderCount;
  await env.change({ composerQuotaWindow: 'weekly', composerQuotaHaloWindow: '5h' });
  assert.ok(ringRenderCount > rendersBeforeSwap, 'composerRingSig must re-render on composerQuotaWindow change');
  mainTree = renderTree(renderedByKind.get('ring'));
  haloTree = renderTree(renderedByKind.get('quota-halo'));
  assert.equal(findById(mainTree, 'agy-composer-quota-trigger').props['data-window'], 'weekly');
  assert.equal(findById(mainTree, 'agy-composer-quota-trigger').props['data-percent'], '42');
  assert.equal(findById(haloTree, 'agy-composer-quota-halo').props['data-window'], '5h');
  assert.equal(findById(haloTree, 'agy-composer-quota-halo').props['data-percent'], '88');

  // Dual mode (composerQuotaWindow='both') merges 5h + weekly into ONE single concentric-ring button + ONE popover (方案 A1)
  const rendersBeforeBoth = ringRenderCount;
  await env.change({ composerQuotaWindow: 'both', composerIndicatorTone: 'semantic', composerIndicatorCompact: false });
  assert.ok(ringRenderCount > rendersBeforeBoth, 'composerRingSig must re-render on composerQuotaWindow="both"');
  mainTree = renderTree(renderedByKind.get('ring'));
  const dualTrigger = findById(mainTree, 'agy-composer-quota-trigger');
  assert.ok(dualTrigger, 'composerQuotaWindow="both" must render unified quota trigger');
  assert.equal(findById(mainTree, 'agy-composer-quota-weekly-trigger'), null, 'must NOT duplicate into a second separate button');
  assert.equal(findAll(mainTree, n => n.props?.['data-testid'] === 'agy-composer-quota-popover').length, 1, 'must open ONE unified quota popover');
  assert.equal(dualTrigger.props['data-window'], 'both');
  assert.equal(dualTrigger.props['data-percent'], '88/42');
  assert.equal(dualTrigger.props['data-percent-5h'], '88');
  assert.equal(dualTrigger.props['data-percent-weekly'], '42');
  const dualRingSvg = findById(dualTrigger, 'agy-dual-quota-ring');
  assert.ok(dualRingSvg, 'dual mode must render concentric DualQuotaRing SVG');
  const outerArc = findAll(dualRingSvg, n => n.props?.['data-ring'] === '5h')[0];
  const innerArc = findAll(dualRingSvg, n => n.props?.['data-ring'] === 'weekly')[0];
  assert.equal(outerArc?.props?.stroke, 'var(--success)', 'outer 5h ring colored independently');
  assert.equal(innerArc?.props?.stroke, 'var(--warning)', 'inner weekly ring colored independently');
  const lbl5h = findById(dualTrigger, 'agy-composer-quota-5h-label');
  const lblWeekly = findById(dualTrigger, 'agy-composer-quota-weekly-label');
  assert.equal(collectText(lbl5h), '88%');
  assert.equal(lbl5h.props.style.color, 'var(--success)');
  assert.equal(collectText(lblWeekly), '42%');
  assert.equal(lblWeekly.props.style.color, 'var(--warning)');
  assert.match(collectText(dualTrigger), /88%\s*\/\s*42%/);

  // Dual mode respects muted & compact settings (single concentric ring icon only!)
  await env.change({ composerIndicatorTone: 'muted', composerIndicatorCompact: true });
  mainTree = renderTree(renderedByKind.get('ring'));
  const compactDual = findById(mainTree, 'agy-composer-quota-trigger');
  assert.ok(compactDual);
  assert.equal(compactDual.props.size, 'icon');
  assert.equal(compactDual.props['data-indicator-tone'], 'muted');
  assert.equal(compactDual.props['data-indicator-compact'], 'true');
  assert.equal(findById(compactDual, 'agy-composer-quota-5h-label'), null, 'icon-only mode hides inline numbers');
  const mutedDualSvg = findById(compactDual, 'agy-dual-quota-ring');
  assert.equal(findAll(mutedDualSvg, n => n.props?.['data-ring'] === '5h')[0]?.props?.stroke, 'currentColor');
  assert.equal(findAll(mutedDualSvg, n => n.props?.['data-ring'] === 'weekly')[0]?.props?.stroke, 'currentColor');

  // 3. Responsive @container input-footer CSS rules & OBSERVER_IGNORE_SELECTOR cover unified quota trigger/popover, and NativeEntry has no useRevision() (Issue #89)
  assert.match(source, /@container input-footer \(max-width: 500px\)[\s\S]*agy-composer-quota-trigger/);
  assert.match(source, /@container input-footer \(max-width: 240px\)[\s\S]*agy-composer-quota-trigger/);
  assert.match(source, /OBSERVER_IGNORE_SELECTOR[\s\S]*agy-composer-quota-popover/);
  const nativeEntrySrc = source.slice(source.indexOf('function NativeEntry('), source.indexOf('function ToolDetails('));
  assert.equal(nativeEntrySrc.includes('useRevision'), false, 'NativeEntry must not call useRevision() to preserve Issue #89 IME guard');

  // 4. Single-account mode unmounts AccountSwitcher cleanly leaving only settings-btn
  await env.change({ multiAccount: false });
  assert.equal(rootMounts.has('account-switcher'), false);
  assert.deepEqual(
    sidebarFooter.children.filter(c => c.isConnected).map(c => c.dataset?.agyPowertoolsRoot || 'settings-btn'),
    ['settings-btn']
  );

  p.context.__agyPowertools.dispose();
});

test('ComposerQuotaDetails straight progress bars cover 0%, 1%, partial, and 100% states with clean hierarchy', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-md3-wavy';
  let ringTree = null;
  const makeBox = extra => ({
    children: [],
    isConnected: true,
    firstChild: null,
    nextSibling: null,
    parentElement: null,
    querySelector: () => null,
    querySelectorAll: () => [],
    insertBefore(node) { node.isConnected = true; this.children.push(node); },
    remove() { this.isConnected = false; },
    ...extra
  });
  const card = makeBox({ cid: 'conv-md3-wavy' });
  const flexRow = makeBox({});
  const model = makeBox({
    textContent: 'Gemini 4 Pro',
    parentElement: flexRow,
    closest: sel => sel === '.surface-composer-card' ? card : null
  });
  card.querySelector = sel => sel === '[data-testid="model-selector-trigger"]' ? model : null;
  p.document.querySelectorAll = sel => sel === '[data-testid="model-selector-trigger"]' ? [model] : [];
  p.context.getComputedStyle = () => ({ display: 'flex' });
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useEffect: fn => { fn(); },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = ({ children }) => children;
  p.context.IC = ({ children }) => children;
  p.context.JC = ({ children, ...props }) => ({ type: 'div', props, children });
  p.context.KC = ({ children }) => children;
  p.context.Uy = 'button';
  p.context.dq = 'icon';
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.composerCascadeId = el => el?.cid || '';
  p.context.__agyNativeAdapter.service = () => ({
    retrieveUserQuotaSummary: async () => ({
      response: {
        groups: [
          {
            displayName: 'Gemini Models',
            buckets: [
              { bucketId: 'g-5h', window: '5h', remainingFraction: 0.87, resetTimeMs: Date.now() + 4_020_000 },
              { bucketId: 'g-wk', window: 'weekly', remainingFraction: 0.09, resetTimeMs: Date.now() + 86_400_000 * 5 }
            ]
          },
          {
            displayName: 'Claude / GPT',
            buckets: [
              { bucketId: 'c-5h', window: '5h', remainingFraction: 1.0, resetTimeMs: null },
              { bucketId: 'c-wk', window: 'weekly', remainingFraction: 0.0, resetTimeMs: Date.now() + 86_400_000 }
            ]
          },
          {
            displayName: 'Argon',
            buckets: [
              { bucketId: 'a-5h', window: '5h', remainingFraction: 0.01, resetTimeMs: Date.now() + 3_600_000 }
            ]
          }
        ]
      }
    })
  });
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(tree) { if (mount.dataset?.agyPowertoolsRoot === 'ring') ringTree = tree; },
        unmount() {}
      };
    }
  };
  const settings = { enabled: true, language: 'zh-CN', composerQuota: true, composerQuotaWindow: 'auto', contextRing: false, speedStats: false };
  p.context.__agyInitialSettings = { ...settings };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, { ...settings });
      else if (req.method === 'state') p.context.__agyPowertoolsReceive(req.id, { conversationId: 'conv-md3-wavy', contextWindow: { usedPercent: 10, usedTokens: 1000, maxTokens: 10000, categories: [] }, telemetry: {}, turns: [], requests: [] });
      else p.context.__agyPowertoolsReceive(req.id, {});
    });
  };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 40));

  const renderTree = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(renderTree);
    if (typeof node.type === 'function') return renderTree(node.type({ ...node.props, children: node.children }));
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(renderTree) };
  };
  const findAll = (node, pred, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const x of node) findAll(x, pred, out); return out; }
    if (pred(node)) out.push(node);
    findAll(node.children, pred, out);
    return out;
  };
  const findById = (node, id) => findAll(node, n => n.props?.['data-testid'] === id)[0] || null;
  const collectText = node => {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };

  const tree = renderTree(ringTree);
  const pop = findById(tree, 'agy-composer-quota-popover');
  assert.ok(pop);
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(collectText(pop)), false);

  // Typography hierarchy: 13px group titles > 12px percentages > 11.5px window labels > 11px countdowns
  const title0 = findById(pop, 'agy-composer-quota-group-title-0');
  assert.equal(title0.props.style.fontSize, 13);
  const g5h = findById(pop, 'agy-composer-quota-bucket-0-5h');
  const g5hSpans = findAll(g5h, n => n.type === 'span' && n.props?.style?.fontSize != null);
  assert.deepEqual(g5hSpans.map(s => s.props.style.fontSize), [11.5, 11, 12]);
  assert.equal(g5hSpans[2].props.style.color, 'var(--foreground)');

  // 87% active pool -> 6px rounded bar + primary fill
  const bar87 = findAll(g5h, n => n.props?.['data-testid'] === 'agy-quota-progress-bar')[0];
  assert.equal(bar87.props.style.height, 6);
  const fill87 = findAll(bar87, n => n.props?.['data-testid'] === 'agy-quota-progress-fill');
  assert.equal(fill87.length, 1);
  assert.equal(fill87[0].props.style.width, '87%');
  assert.equal(fill87[0].props.style.background, 'var(--primary)');

  // 9% critical -> red error color on pct and bar fill
  const gWk = findById(pop, 'agy-composer-quota-bucket-0-weekly');
  const bar9 = findAll(gWk, n => n.props?.['data-testid'] === 'agy-quota-progress-bar')[0];
  assert.equal(findAll(bar9, n => n.props?.['data-testid'] === 'agy-quota-progress-fill')[0].props.style.background, 'var(--error)');

  // 100% inactive pool -> full 100% fill with slate-blue mix color
  const c5h = findById(pop, 'agy-composer-quota-bucket-1-5h');
  const bar100 = findAll(c5h, n => n.props?.['data-testid'] === 'agy-quota-progress-bar')[0];
  const fill100 = findAll(bar100, n => n.props?.['data-testid'] === 'agy-quota-progress-fill');
  assert.equal(fill100.length, 1);
  assert.equal(fill100[0].props.style.width, '100%');
  assert.equal(fill100[0].props.style.background, 'color-mix(in srgb, var(--primary) 52%, var(--muted-foreground))');

  // 0% empty -> omits active fill, shows clean rounded track only
  const cWk = findById(pop, 'agy-composer-quota-bucket-1-weekly');
  const bar0 = findAll(cWk, n => n.props?.['data-testid'] === 'agy-quota-progress-bar')[0];
  assert.equal(bar0.props['data-percent'], '0');
  assert.equal(findAll(bar0, n => n.props?.['data-testid'] === 'agy-quota-progress-fill').length, 0);

  // 1% tiny -> visible rounded fill cap with minWidth: 4
  const a5h = findById(pop, 'agy-composer-quota-bucket-2-5h');
  const bar1 = findAll(a5h, n => n.props?.['data-testid'] === 'agy-quota-progress-bar')[0];
  const fill1 = findAll(bar1, n => n.props?.['data-testid'] === 'agy-quota-progress-fill');
  assert.equal(fill1.length, 1);
  assert.equal(fill1[0].props.style.width, '1%');
  assert.equal(fill1[0].props.style.minWidth, 4);

  p.context.__agyPowertools.dispose();
});

test('Issue #114: pinOverview keeps Overview docked in narrow windows, mounts inline header Pin button, and cleans up cleanly', async () => {
  const p = page(true);
  let fakeNow = 10_000;
  const origDateNow = Date.now;
  const scheduledTimers = [];
  let timerSeq = 1;
  const winResizeListeners = new Set();
  const rootMounts = new Map();
  const renderedByKind = new Map();
  let env = null;
  let stored = { enabled: true, pinOverview: false, keepTurnOutline: true, keepOverviewOpen: true, language: 'zh-CN' };

  const headerFlex = {
    isConnected: true,
    children: [],
    insertCount: 0,
    syncSiblings() {
      for (let i = 0; i < this.children.length; i++) {
        this.children[i].parentElement = this;
        this.children[i].nextSibling = this.children[i + 1] || null;
      }
    },
    insertBefore(child, before) {
      this.insertCount++;
      const existing = this.children.indexOf(child);
      if (existing >= 0) this.children.splice(existing, 1);
      child.isConnected = true;
      const origRemove = child.remove;
      child.remove = () => {
        const idx = this.children.indexOf(child);
        if (idx >= 0) this.children.splice(idx, 1);
        this.syncSiblings();
        origRemove?.call(child);
      };
      const idx = before ? this.children.indexOf(before) : -1;
      if (idx >= 0) this.children.splice(idx, 0, child);
      else this.children.push(child);
      this.syncSiblings();
    }
  };
  const customizeTrigger = {
    isConnected: true,
    parentElement: headerFlex,
    dataset: {},
    getAttribute: k => k === 'data-testid' ? 'overview-panel-customize-trigger' : null
  };
  headerFlex.children.push(customizeTrigger);
  headerFlex.syncSiblings();

  let overviewPresent = true;
  const overviewPanel = {
    isConnected: true,
    querySelector: sel => sel === '[data-testid="overview-panel-customize-trigger"]' ? customizeTrigger : null
  };

  let ovCalls = [];
  let overlayCalls = [];
  let toggleCalls = 0;
  let ovState = {
    cascadeId: 'conv-pin-1',
    presentation: 'panel',
    breakpoint: 'small',
    hasContent: true,
    hydrated: true,
    isOpen: true,
    overlayOpen: false,
    isPanelVisible: false,
    setBreakpoint(bp, id) {
      ovCalls.push({ bp, id });
      ovState.breakpoint = bp;
      ovState.isPanelVisible = bp !== 'small' && ovState.isOpen;
    },
    setOverlayOpen(v) {
      overlayCalls.push(v);
      ovState.overlayOpen = v;
    },
    setDropdownOpen() {},
    togglePanel() {
      toggleCalls++;
      ovState.isOpen = !ovState.isOpen;
      ovState.isPanelVisible = ovState.isOpen && ovState.breakpoint !== 'small';
    }
  };

  p.context.Date = class MockDate extends Date {
    static now() { return fakeNow; }
  };
  p.context.setTimeout = (cb, delay) => {
    const id = timerSeq++;
    scheduledTimers.push({ id, cb, delay, cleared: false });
    return id;
  };
  p.context.clearTimeout = id => {
    const item = scheduledTimers.find(t => t.id === id);
    if (item) item.cleared = true;
  };
  p.context.window = {
    addEventListener(type, fn, opts) {
      if (type !== 'resize') return;
      winResizeListeners.add(fn);
      opts?.signal?.addEventListener?.('abort', () => winResizeListeners.delete(fn), { once: true });
    },
    removeEventListener(type, fn) {
      if (type === 'resize') winResizeListeners.delete(fn);
    }
  };
  p.context.location = { pathname: '/c/conv-pin-1' };
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.ReactDOM = {
    createRoot(mount) {
      const kind = mount.dataset?.agyPowertoolsRoot || '';
      rootMounts.set(kind, mount);
      return {
        render(el) { renderedByKind.set(kind, el); },
        unmount() { rootMounts.delete(kind); renderedByKind.delete(kind); }
      };
    }
  };
  p.context.__agyPanels = value => { env = value; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.__agyNativeAdapter = {
    wrap: el => el,
    installPage: () => true,
    overview: () => ovState,
    dispose() {}
  };
  p.context.__agyInitialSettings = { ...stored };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'settings.set') {
      stored = { ...stored, ...req.settings };
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { ...stored }));
      return;
    }
    if (req.method === 'settings.get') {
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { ...stored }));
      return;
    }
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, {}));
  };
  p.document.querySelector = sel => (sel === '[data-testid="overview-panel"]' && overviewPresent) ? overviewPanel : null;

  const renderTree = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(renderTree);
    if (typeof node.type === 'function') return renderTree(node.type({ ...node.props, children: node.children }));
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(renderTree) };
  };
  const findById = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const x of node) { const r = findById(x, id); if (r) return r; } return null; }
    if (node.props?.['data-testid'] === id) return node;
    return findById(node.children, id);
  };
  const findAll = (node, pred, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const x of node) findAll(x, pred, out); return out; }
    if (pred(node)) out.push(node);
    findAll(node.children, pred, out);
    return out;
  };

  try {
    vm.runInContext(source, p.context);
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));

    // 1. Narrow-viewport CSS and keepTurnOutline CSS are installed in densityStyle
    const densityCss = p.nodes.find(el => el.dataset?.agyDensityStyle === '')?.textContent || '';
    assert.match(densityCss, /@media \(max-width: 1120px\)\{[\s\S]*html\[data-agy-pin-overview\] \[data-testid="overview-panel-host"\][^\{]*\{--overview-panel-reserve:clamp\(220px,28vw,320px\)!important\}/);
    assert.match(densityCss, /@media \(max-width: 1120px\)\{[\s\S]*html\[data-agy-pin-overview\] \[data-testid="overview-panel-host-sibling"\]\{width:clamp\(220px,28vw,320px\)!important;max-width:clamp\(220px,28vw,320px\)!important\}/);
    assert.match(densityCss, /html\[data-agy-keep-outline\]\[data-agy-pin-overview\] \[data-testid="overview-panel-host"\][^\{]*\{--conversation-nav-reserve:3\.5rem\}/);

    // 2. Default state: pinOverview=false -> attribute off, breakpoint stays 'small', inline pin button mounted directly before customize trigger
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), false);
    assert.equal(ovCalls.length, 0);
    assert.equal(ovState.breakpoint, 'small');
    assert.deepEqual(
      headerFlex.children.map(c => c.dataset?.agyPowertoolsRoot || 'customize-trigger'),
      ['overview-pin', 'customize-trigger']
    );
    const insertsAfterInit = headerFlex.insertCount;
    assert.equal(insertsAfterInit, 1);

    // Inspect unpinned button: inline outline SVG push-pin icon, native monochrome muted style, aria-pressed=false, left tooltip
    let pinTree = renderTree(renderedByKind.get('overview-pin'));
    let pinBtn = findById(pinTree, 'agy-overview-pin-btn');
    assert.ok(pinBtn);
    assert.equal(pinBtn.props['aria-pressed'], false);
    assert.equal(pinBtn.props['data-pt-tip'], '固定概览面板（窄窗口不自动隐藏）');
    assert.equal(pinBtn.props['aria-label'], '固定概览面板（窄窗口不自动隐藏）');
    assert.equal(pinBtn.props['data-pt-tip-place'], 'left');
    assert.equal(pinBtn.props.style?.color, 'var(--muted-foreground)');
    assert.equal(pinBtn.props.style?.background, 'transparent');
    assert.equal(pinBtn.props.style?.opacity, 0.55);
    const svgs = findAll(pinBtn, n => n.type === 'svg');
    assert.equal(svgs.length, 1);
    assert.equal(svgs[0].props.fill, 'none');
    assert.equal(svgs[0].props.strokeWidth, 1.5);
    assert.ok(findAll(svgs[0], n => n.type === 'path').length >= 2);
    assert.doesNotMatch(densityCss, /\.agy-overview-pin-btn[^\n]*var\(--primary\)/);

    // 3. Clicking the Pin button toggles pinOverview=true, sets data-agy-pin-overview, promotes breakpoint -> 'medium', closes overlay if open
    ovState.overlayOpen = true;
    pinBtn.props.onClick({ stopPropagation() {} });
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));

    assert.equal(stored.pinOverview, true);
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), true);
    assert.deepEqual(ovCalls, [{ bp: 'medium', id: 'conv-pin-1' }]);
    assert.deepEqual(overlayCalls, [false]);
    assert.equal(ovState.breakpoint, 'medium');
    assert.equal(ovState.overlayOpen, false);

    // Zero insertBefore ping-pong after toggle + repeated mounts; pinned uses solid monochrome ink without blue box
    assert.equal(headerFlex.insertCount, insertsAfterInit);
    pinTree = renderTree(renderedByKind.get('overview-pin'));
    pinBtn = findById(pinTree, 'agy-overview-pin-btn');
    assert.equal(pinBtn.props['aria-pressed'], true);
    assert.equal(pinBtn.props['data-pt-tip'], '取消固定概览面板');
    assert.equal(pinBtn.props['aria-label'], '取消固定概览面板');
    assert.equal(pinBtn.props.style?.color, 'var(--foreground)');
    assert.equal(pinBtn.props.style?.background, 'transparent');
    assert.equal(pinBtn.props.style?.opacity, 0.85);
    const pinnedSvg = findAll(pinBtn, n => n.type === 'svg')[0];
    assert.equal(pinnedSvg.props.fill, 'currentColor');
    assert.equal(pinnedSvg.props.strokeWidth, 1.2);

    // 4. Resize listener promotes narrow breakpoint back to 'medium' and obeys tight-loop throttle (<60ms)
    assert.equal(winResizeListeners.size, 1);
    ovState.breakpoint = 'small';
    // Within 60ms for same (cascadeId, breakpoint) -> throttled
    fakeNow += 20;
    for (const fn of winResizeListeners) fn();
    assert.equal(ovCalls.length, 1);
    // Advance > 80ms -> leading resize promotes immediately
    fakeNow += 100;
    for (const fn of winResizeListeners) fn();
    assert.equal(ovCalls.length, 2);
    assert.deepEqual(ovCalls.at(-1), { bp: 'medium', id: 'conv-pin-1' });
    // Trailing timer catches delayed ResizeObserver flip to 'small'
    ovState.breakpoint = 'small';
    fakeNow += 150;
    for (const t of [...scheduledTimers]) {
      if (!t.cleared && t.delay === 140) { t.cleared = true; t.cb(); }
    }
    assert.equal(ovCalls.length, 3);
    assert.equal(ovState.breakpoint, 'medium');

    // 5. Promotes even when Antigravity 2.35.2 transiently reports isOpen=false/hasContent=false at 'small',
    //    but respects hostMounted === false, presentation === 'dropdown', and explicit user close
    fakeNow += 200;
    ovState.isOpen = false;
    ovState.hasContent = false;
    ovState.breakpoint = 'small';
    ovState.isPanelVisible = false;
    for (const fn of winResizeListeners) fn();
    assert.equal(ovCalls.length, 4);
    assert.equal(ovState.breakpoint, 'medium');

    fakeNow += 200;
    ovState.breakpoint = 'small';
    ovState.hostMounted = false;
    for (const fn of winResizeListeners) fn();
    assert.equal(ovCalls.length, 4);
    assert.equal(toggleCalls, 0);

    fakeNow += 200;
    ovState.hostMounted = true;
    ovState.isOpen = true;
    ovState.hasContent = true;
    ovState.presentation = 'dropdown';
    for (const fn of winResizeListeners) fn();
    assert.equal(ovCalls.length, 4);

    // 6. English tooltips & no ping-pong on language switch
    ovState.presentation = 'panel';
    await env.change({ language: 'en' });
    assert.equal(headerFlex.insertCount, insertsAfterInit);
    pinBtn = findById(renderTree(renderedByKind.get('overview-pin')), 'agy-overview-pin-btn');
    assert.equal(pinBtn.props['data-pt-tip'], 'Unpin Overview panel');
    await env.change({ pinOverview: false });
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), false);
    pinBtn = findById(renderTree(renderedByKind.get('overview-pin')), 'agy-overview-pin-btn');
    assert.equal(pinBtn.props['data-pt-tip'], 'Pin Overview in narrow windows');

    // 7. Re-pin, then disable master switch -> removes data-agy-pin-overview & unmounts pin button cleanly
    await env.change({ pinOverview: true });
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), true);
    assert.equal(rootMounts.has('overview-pin'), true);

    await env.change({ enabled: false });
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), false);
    assert.equal(rootMounts.has('overview-pin'), false);
    assert.deepEqual(
      headerFlex.children.map(c => c.dataset?.agyPowertoolsRoot || 'customize-trigger'),
      ['customize-trigger']
    );

    // Re-enable -> restores attribute and button; dispose -> removes both and detaches resize listener
    await env.change({ enabled: true });
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), true);
    assert.equal(rootMounts.has('overview-pin'), true);

    p.context.__agyPowertools.dispose();
    assert.equal(p.document.documentElement.hasAttribute('data-agy-pin-overview'), false);
    assert.equal(rootMounts.has('overview-pin'), false);
    assert.equal(winResizeListeners.size, 0);
  } finally {
    Date.now = origDateNow;
    p.context.__agyPowertools?.dispose?.();
  }
});

test('Issue #114: Settings panel places pinOverview below keepOverviewOpen under Sidebar & layout with bilingual search', () => {
  const panelsCode = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const hookStore = new Map();
  let curHooks = [];
  let stateIdx = 0;
  const changes = [];
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useId: () => 'id-1',
    useState: init => {
      const i = stateIdx++;
      if (!(i in curHooks)) curHooks[i] = typeof init === 'function' ? init() : init;
      const bag = curHooks;
      return [bag[i], val => { bag[i] = typeof val === 'function' ? val(bag[i]) : val; }];
    },
    useEffect: () => {},
    useLayoutEffect: () => {},
    useRef: v => ({ current: v }),
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  const ctx = vm.createContext({
    React,
    Intl,
    URL,
    document: {
      createElement: () => ({ dataset: {}, textContent: '', remove() {} }),
      head: { append() {} },
      body: {},
      documentElement: { style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' } }
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    __agyDashboard: {
      dateRange: () => ({ preset: 'weeklyQuota', start: 0, end: 1 }),
      summarizeRequests: () => ({ requests: [], success: 0, errors: 0, tokens: 0, inputTokens: 0, cacheReadTokens: 0, outputTokens: 0, cost: 0, priced: 0, points: [], models: [] }),
      distributionModels: () => [],
      subscriptionIdentity: () => ({ family: 'pro', style: 'pro', label: 'Pro' }),
      annotateCacheAnomalies: () => new Map()
    },
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    Uy: 'button',
    Sy: 'tooltip',
    dq: ({ name }) => ({ type: 'icon', props: { name }, children: [] }),
    HC: 'popover',
    IC: 'popover-trigger',
    JC: 'popover-content',
    VP: 'section',
    TP: 'card',
    UP: 'row',
    XP: 'switch'
  });
  vm.runInContext(panelsCode, ctx);
  let opts = { enabled: true, language: 'zh-CN', keepOverviewOpen: true, pinOverview: false };
  const panels = ctx.__agyPanels({
    t: s => s,
    options: () => opts,
    revision: () => 1,
    subscribe: () => () => {},
    fxRate: () => 6.7,
    capabilities: () => ({}),
    settingsError: () => '',
    customFontError: () => '',
    customFontNotice: () => '',
    fontInfo: () => ({}),
    proxyStatus: () => null,
    updateNotice: () => null,
    macDirectLauncher: () => null,
    change: patch => { changes.push(patch); opts = { ...opts, ...patch }; }
  });

  const renderTree = (node, path = 'root') => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map((child, idx) => renderTree(child, `${path}.${idx}`));
    if (typeof node.type === 'function') {
      const key = `${path}:${node.type.name || 'fn'}`;
      if (!hookStore.has(key)) hookStore.set(key, []);
      const prevHooks = curHooks, prevIdx = stateIdx;
      curHooks = hookStore.get(key);
      stateIdx = 0;
      let out;
      try { out = node.type({ ...node.props, children: node.children }); }
      finally { curHooks = prevHooks; stateIdx = prevIdx; }
      return renderTree(out, key);
    }
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map((child, idx) => renderTree(child, `${path}/${idx}`)) };
  };
  const findAll = (node, pred, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const x of node) findAll(x, pred, out); return out; }
    if (pred(node)) out.push(node);
    findAll(node.children, pred, out);
    return out;
  };
  const findById = (node, id) => findAll(node, n => n.props?.['data-testid'] === id)[0] || null;

  // Render Settings -> click 'beams' category tab -> verify pinOverview sits right after keepOverviewOpen
  let tree = renderTree(React.createElement(panels.Settings));
  const beamsTab = findById(tree, 'agy-settings-cat-beams');
  assert.ok(beamsTab);
  beamsTab.props.onClick();

  tree = renderTree(React.createElement(panels.Settings));
  const rows = findAll(tree, n => n.type === 'row' && typeof n.props?.['data-testid'] === 'string');
  const rowIds = rows.map(r => r.props['data-testid']);
  const keepIdx = rowIds.indexOf('agy-setting-row-keepOverviewOpen');
  const pinIdx = rowIds.indexOf('agy-setting-row-pinOverview');
  assert.ok(keepIdx >= 0 && pinIdx === keepIdx + 1, `Expected pinOverview right after keepOverviewOpen, got ${rowIds.join(',')}`);
  const pinRow = rows[pinIdx];
  assert.equal(pinRow.props.label, '窄窗口固定概览面板');
  assert.equal(pinRow.props.description, '默认关闭。开启后在窗口缩窄时保持右侧概览侧停不自动隐藏，也可点概览右上角图钉快速切换。');
  pinRow.props.rightElement.props.onCheckedChange(true);
  assert.deepEqual(JSON.parse(JSON.stringify(changes)), [{ pinOverview: true }]);

  // Bilingual search finds pinOverview by Chinese & English keywords
  const searchInput = findById(tree, 'agy-settings-search');
  assert.ok(searchInput);
  for (const query of ['图钉', '窄窗口', 'dock', 'narrow', 'pin']) {
    searchInput.props.onChange({ target: { value: query } });
    const filtered = renderTree(React.createElement(panels.Settings));
    assert.ok(findById(filtered, 'agy-setting-row-pinOverview'), `Expected query "${query}" to match pinOverview`);
  }
  panels.dispose();
});

test('Beta AI backend RPCs: zero-byte injection when off, lazy beta.ensureLoaded, local provider CRUD, streaming delta throttle, abort on disconnect, and cache auto-purge', async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { nativeSource, startNativeIntegration } = await import('../lib/native-host.mjs');

  // 1. ZERO-BYTE INJECTION: nativeSource must never bundle native-beta-ai.js
  const bootCode = nativeSource('https://127.0.0.1:5200', []);
  assert.equal(bootCode.includes('extractThinkingMarkdown'), false);
  assert.equal(bootCode.includes('renderSafeMarkdown'), false);
  assert.equal(bootCode.includes('data-agy-translate-root'), false);
  assert.equal(bootCode.includes('agy-composer-ghost-text'), false);

  const dataDir = mkdtempSync(join(tmpdir(), 'agy-beta-host-'));
  const portFile = join(dataDir, 'port');
  const origin = 'https://127.0.0.1:5200';
  const fetchBefore = globalThis.fetch;
  let stop, receiveEvent, closeListeners = [];
  const replies = new Map();
  const evalExprs = [];
  const deltaPushes = [];

  let purgeCount = 0;
  let lastTranslateCall = null;
  let lastTranslateSignal = null;
  const mockTranslator = {
    purgeCache() { purgeCount++; return { ok: true, cleared: true }; },
    async translate(args) {
      lastTranslateCall = args;
      lastTranslateSignal = args.signal;
      if (args.text === 'HOLD_FOR_ABORT') {
        return await new Promise((resolve, reject) => {
          args.signal?.addEventListener('abort', () => {
            const err = new Error('aborted');
            err.name = 'AbortError';
            reject(err);
          }, { once: true });
        });
      }
      args.onDelta?.('A', '第一步');
      args.onDelta?.('B', '第一步完成');
      return { ok: true, text: '第一步完成', cached: false, engine: args.engine };
    }
  };

  let clearPredictCount = 0;
  let lastPredictCall = null;
  let lastPredictSignal = null;
  const mockPredictor = {
    clear() { clearPredictCount++; },
    async predict(args) {
      lastPredictCall = args;
      lastPredictSignal = args.signal;
      if (args.turnId === 'HOLD_DISCONNECT') {
        return await new Promise(resolve => {
          args.signal?.addEventListener('abort', () => resolve({ ok: false, aborted: true, suggestion: '', error: 'Request aborted' }), { once: true });
        });
      }
      return { ok: true, suggestion: '帮我补充单元测试', skipped: false };
    }
  };

  let lastListModelsArgs = null;
  let lastTestConnArgs = null;
  const mockAi = {
    listModels: async args => {
      lastListModelsArgs = args;
      return { ok: true, models: ['gpt-4o-mini', 'gpt-4.1-mini'] };
    },
    testConnection: async args => {
      lastTestConnArgs = args;
      return { ok: true, latencyMs: 142, model: args.model || 'gpt-4o-mini' };
    }
  };

  try {
    writeFileSync(portFile, '12355\n');
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ enabled: true, language: 'zh-CN' }));
    globalThis.fetch = async () => ({ json: async () => [{ id: 'w-beta', type: 'page', title: 'Antigravity', url: origin + '/c/b1', webSocketDebuggerUrl: 'ws://127.0.0.1:12355/devtools/page/b1' }] });

    stop = startNativeIntegration({
      portFile,
      dataDir,
      wsl: false,
      parseSessionData: () => ({}),
      onStatus: () => {},
      discover: async () => [],
      translator: mockTranslator,
      intentPredictor: mockPredictor,
      aiProvider: mockAi,
      connect: async () => ({
        socket: {
          addEventListener(type, fn) { if (type === 'close') closeListeners.push(fn); },
          close() { for (const fn of [...closeListeners]) fn(); }
        },
        onEvent(cb) { receiveEvent = cb; },
        async send(method, params = {}) {
          if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
          if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
          if (method === 'Runtime.evaluate') {
            const expr = String(params.expression || '');
            evalExprs.push(expr);
            if (expr.includes('navigator.userAgent')) return { result: { value: { ua: 'Antigravity/2.35.2', isHub: true, sshKind: '', sshHost: '', title: 'Antigravity' } } };
            if (expr.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
              vm.runInNewContext(expr, { __agyPowertoolsReceive: (id, data) => { replies.set(id, JSON.parse(JSON.stringify(data))); } });
              return { result: { value: true } };
            }
            if (expr.startsWith('globalThis.__agyBetaTranslateDelta?.(')) {
              vm.runInNewContext(expr, { __agyBetaTranslateDelta: (reqId, acc) => { deltaPushes.push({ reqId, acc }); } });
              return { result: { value: true } };
            }
            return { result: { value: true } };
          }
          return {};
        }
      })
    });

    await stop.ready;
    await receiveEvent({ method: 'Runtime.executionContextCreated', params: { context: { id: 99, origin, auxData: { isDefault: true, frameId: 'frame' } } } });
    let seq = 1;
    const rpc = async (method, payload = {}) => {
      const id = seq++;
      await receiveEvent({ method: 'Runtime.bindingCalled', params: { name: '__agyPowertoolsHost', executionContextId: 99, payload: JSON.stringify({ ...payload, id, method }) } });
      return replies.get(id);
    };

    // 2. Lazy loader: evaluates native-beta-ai.js ONLY when beta.ensureLoaded is invoked
    assert.equal(evalExprs.some(e => e.includes('if(!globalThis.__agyBetaAi)')), false);
    const loaded = await rpc('beta.ensureLoaded');
    assert.equal(loaded.ok, true);
    assert.equal(evalExprs.some(e => e.includes('if(!globalThis.__agyBetaAi)') && e.includes('mountBetaAi')), true);

    // 3. Local provider store CRUD + URL scheme validation (Issue #201 allows LAN/remote http:// directly)
    const secret = 'sk-super-secret-token-98765';
    const emptyList = await rpc('beta.providersList');
    assert.equal(emptyList.ok, true);
    assert.deepEqual(emptyList.providers, []);

    const badScheme = await rpc('beta.providerSave', {
      provider: { name: 'Bad', protocol: 'openai', baseUrl: 'ftp://remote.example.com/v1', apiKey: secret, models: [] }
    });
    assert.equal(badScheme.ok, false);
    assert.equal(badScheme.code, 'unsupported-protocol');

    const lanHttp = await rpc('beta.providerSave', {
      provider: { name: 'LAN Gateway', protocol: 'openai', baseUrl: 'http://192.168.1.50:8080/v1', apiKey: secret, models: ['local-llm'] }
    });
    assert.equal(lanHttp.ok, true);
    assert.equal(lanHttp.provider.baseUrl, 'http://192.168.1.50:8080/v1');
    const delLan = await rpc('beta.providerDelete', { providerId: lanHttp.provider.id });
    assert.equal(delLan.ok, true);
    assert.equal(delLan.removed, true);

    const saved = await rpc('beta.providerSave', {
      provider: { name: 'My Relay', protocol: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: secret, models: ['gpt-4o-mini', 'gpt-4.1-mini'] }
    });
    assert.equal(saved.ok, true);
    assert.equal(saved.provider.name, 'My Relay');
    assert.equal(saved.provider.apiKey, secret);
    const pid = saved.provider.id;

    // 4. aiListModels & aiTest resolve saved provider or inline draft
    const modelsRes = await rpc('beta.aiListModels', { providerId: pid });
    assert.equal(modelsRes.ok, true);
    assert.deepEqual(modelsRes.models, ['gpt-4o-mini', 'gpt-4.1-mini']);
    assert.equal(lastListModelsArgs.apiKey, secret);

    const testRes = await rpc('beta.aiTest', { providerId: pid, model: 'gpt-4o-mini' });
    assert.equal(testRes.ok, true);
    assert.equal(testRes.latencyMs, 142);
    assert.equal(lastTestConnArgs.apiKey, secret);
    assert.equal(lastTestConnArgs.model, 'gpt-4o-mini');

    // 5. Translation disabled by default; when enabled streams deltas and supports abort + auto-purge on toggle OFF
    const disabledTr = await rpc('beta.translateThinking', { reqId: 'r-off', text: 'Let me inspect the files.' });
    assert.equal(disabledTr.ok, false);
    assert.equal(disabledTr.code, 'disabled');

    await rpc('settings.set', {
      settings: {
        betaThinkingTranslate: true,
        betaThinkingEngine: 'ai',
        betaAiModel: `${pid}::gpt-4o-mini`,
        betaAiTranslateModel: `${pid}::gpt-4.1-mini`
      }
    });
    const trRes = await rpc('beta.translateThinking', { reqId: 'r-1', text: 'Let me inspect the files.', targetLang: 'zh-CN' });
    assert.equal(trRes.ok, true);
    assert.equal(trRes.text, '第一步完成');
    assert.equal(trRes.engineUsed, 'ai');
    assert.equal(lastTranslateCall.aiConfig.model, 'gpt-4.1-mini');
    assert.equal(lastTranslateCall.aiConfig.apiKey, secret);
    assert.ok(deltaPushes.some(d => d.reqId === 'r-1'));

    // Concurrent abortTranslate aborts in-flight translate
    const holdId = seq++;
    const holdPromise = receiveEvent({
      method: 'Runtime.bindingCalled',
      params: { name: '__agyPowertoolsHost', executionContextId: 99, payload: JSON.stringify({ id: holdId, method: 'beta.translateThinking', reqId: 'r-abort', text: 'HOLD_FOR_ABORT' }) }
    });
    await new Promise(r => setImmediate(r));
    assert.equal(lastTranslateSignal.aborted, false);
    const abortReply = await rpc('beta.abortTranslate', { reqId: 'r-abort' });
    assert.equal(abortReply.ok, true);
    assert.equal(abortReply.aborted, true);
    assert.equal(lastTranslateSignal.aborted, true);
    await holdPromise;
    assert.equal(replies.get(holdId).aborted, true);

    // clearTranslateCache + auto-purge on transitioning betaThinkingTranslate -> false
    const purgesBefore = purgeCount;
    await rpc('beta.clearTranslateCache');
    assert.equal(purgeCount, purgesBefore + 1);
    await rpc('settings.set', { settings: { betaThinkingTranslate: false } });
    assert.equal(purgeCount, purgesBefore + 2);

    // 6. predictIntent: disabled when off, resolves betaAiPredictModel || betaAiModel when on, aborts on socket close
    const disabledPred = await rpc('beta.predictIntent', { reqId: 'p-off', conversationId: 'c1', turnId: 't1', turns: [{ user: 'hi', assistant: 'hello' }] });
    assert.equal(disabledPred.ok, false);
    assert.equal(disabledPred.skipped, true);

    await rpc('settings.set', { settings: { betaComposerPredict: true, betaAiModel: `${pid}::gpt-4o-mini`, betaAiPredictModel: '' } });
    const predRes = await rpc('beta.predictIntent', { reqId: 'p-1', conversationId: 'c1', turnId: 't1', turns: [{ user: 'fix bug', assistant: 'Fixed.' }], language: 'zh-CN' });
    assert.equal(predRes.ok, true);
    assert.equal(predRes.suggestion, '帮我补充单元测试');
    assert.equal(lastPredictCall.aiConfig.model, 'gpt-4o-mini');
    assert.equal(lastPredictCall.aiConfig.apiKey, secret);

    // Disconnect aborts in-flight predict request cleanly
    const discId = seq++;
    const discPromise = receiveEvent({
      method: 'Runtime.bindingCalled',
      params: { name: '__agyPowertoolsHost', executionContextId: 99, payload: JSON.stringify({ id: discId, method: 'beta.predictIntent', reqId: 'p-disc', conversationId: 'c1', turnId: 'HOLD_DISCONNECT', turns: [{ user: 'a', assistant: 'b' }] }) }
    });
    await new Promise(r => setImmediate(r));
    assert.equal(lastPredictSignal.aborted, false);
    for (const fn of [...closeListeners]) fn();
    await discPromise;
    assert.equal(lastPredictSignal.aborted, true);

    // Delete provider also clears dangling model references from settings
    const delRes = await rpc('beta.providerDelete', { providerId: pid });
    assert.equal(delRes.ok, true);
    assert.equal(delRes.removed, true);
    assert.deepEqual(delRes.providers, []);
    assert.equal(delRes.settings.betaAiModel, '');
    assert.equal(delRes.settings.betaAiTranslateModel, '');
  } finally {
    await stop?.();
    globalThis.fetch = fetchBefore;
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('native-ui lazy-loads Beta AI only when a Beta toggle is enabled and disposes cleanly when toggled off', async () => {
  const p = page(true);
  const hostCalls = [];
  const timeoutsRecorded = [];
  let mountedArgs = null;
  let syncCalls = 0;
  let disposeCalls = 0;
  let stored = { enabled: true, betaThinkingTranslate: false, betaComposerPredict: false, language: 'zh-CN' };
  let env = null;

  p.context.setTimeout = (_fn, ms) => { timeoutsRecorded.push(ms); return timeoutsRecorded.length; };
  p.context.clearTimeout = () => {};
  p.context.__agyPanels = value => { env = value; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyInitialSettings = { ...stored };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    hostCalls.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'settings.set') {
        stored = { ...stored, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'beta.ensureLoaded') {
        p.context.__agyBetaAi = {
          mountBetaAi(args) {
            mountedArgs = args;
            return {
              sync() { syncCalls++; },
              dispose() { disposeCalls++; }
            };
          }
        };
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };

  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  // Default OFF: never calls beta.ensureLoaded and never mounts Beta AI
  assert.equal(hostCalls.some(c => c.method === 'beta.ensureLoaded'), false);
  assert.equal(mountedArgs, null);

  // Verify env exposes Beta provider bridge helpers and RPC timeout tiers
  for (const fnName of ['betaProvidersList', 'betaProviderSave', 'betaProviderDelete', 'betaAiListModels', 'betaAiTest', 'betaClearTranslateCache']) {
    assert.equal(typeof env[fnName], 'function', `env.${fnName} missing`);
  }
  for (const removedFn of ['betaSecretStatus', 'betaSaveKey', 'betaClearKey']) {
    assert.equal(env[removedFn], undefined, `legacy env.${removedFn} should be removed`);
  }
  assert.equal('betaAiProvider' in env.options(), false, 'defaults fallback must omit removed betaAiProvider');
  assert.equal('betaAiBaseUrl' in env.options(), false, 'defaults fallback must omit removed betaAiBaseUrl');

  timeoutsRecorded.length = 0;
  const callsBeforeBeta = hostCalls.length;
  await env.betaProvidersList();
  await env.betaProviderSave({ id: 'prov-1', name: 'OpenAI', protocol: 'openai', baseUrl: 'https://api.openai.com/v1' });
  await env.betaProviderDelete('prov-1');
  await env.betaAiListModels({ providerId: 'prov-1' });
  await env.betaAiTest({ providerId: 'prov-1', model: 'gpt-4o-mini' });
  await env.betaClearTranslateCache();
  await env.request('beta.translateThinking', { reqId: 't1', text: 'hi' });
  await env.request('beta.predictIntent', { reqId: 'p1', turns: [] });
  const betaCalls = hostCalls.slice(callsBeforeBeta);
  assert.deepEqual(betaCalls.map(c => c.method), [
    'beta.providersList',
    'beta.providerSave',
    'beta.providerDelete',
    'beta.aiListModels',
    'beta.aiTest',
    'beta.clearTranslateCache',
    'beta.translateThinking',
    'beta.predictIntent'
  ]);
  assert.equal(typeof betaCalls[1].id, 'number', 'RPC correlation id must remain numeric when saving provider with id');
  assert.equal(betaCalls[1].providerId, 'prov-1');
  assert.equal(betaCalls[1].provider?.id, 'prov-1');
  assert.equal(typeof betaCalls[2].id, 'number', 'RPC correlation id must remain numeric when deleting provider');
  assert.equal(betaCalls[2].providerId, 'prov-1');
  assert.ok(timeoutsRecorded.includes(10000));
  assert.ok(timeoutsRecorded.includes(20000));
  assert.ok(timeoutsRecorded.includes(25000));
  assert.ok(timeoutsRecorded.includes(30000));
  assert.ok(timeoutsRecorded.includes(12000));

  // Enabling betaThinkingTranslate lazily invokes beta.ensureLoaded and mounts with full contract
  await env.change({ betaThinkingTranslate: true });
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(hostCalls.filter(c => c.method === 'beta.ensureLoaded').length, 1);
  assert.ok(mountedArgs);
  for (const key of ['document', 'window', 'adapter', 'options', 'currentId', 'isTurnRunning', 'subscribe', 'request', 'uiText', 't']) {
    assert.ok(key in mountedArgs, `mountBetaAi missing ${key}`);
  }
  assert.ok(syncCalls >= 1);

  // Toggling OFF immediately disposes Beta AI controller
  await env.change({ betaThinkingTranslate: false });
  assert.equal(disposeCalls, 1);

  // Re-enabling via betaComposerPredict re-mounts without re-calling beta.ensureLoaded
  await env.change({ betaComposerPredict: true });
  await new Promise(r => setImmediate(r));
  assert.equal(hostCalls.filter(c => c.method === 'beta.ensureLoaded').length, 1);

  // Master dispose cleans up Beta AI controller
  p.context.__agyPowertools.dispose();
  assert.equal(disposeCalls, 2);
});

test('mountBetaAi scopes isTurnRunning to the current conversation so background turns do not lock the composer', async () => {
  const p = page(true);
  let mountedArgs = null;
  let env = null;
  const execByConv = {
    'conv-idle': { conversationId: 'conv-idle', status: 1, terminationReason: 1 },
    'conv-bg': { conversationId: 'conv-bg', status: 2 }
  };
  let runningIds = ['conv-bg'];
  const stored = { enabled: true, betaComposerPredict: true, language: 'zh-CN' };

  p.context.location.pathname = '/c/conv-idle';
  p.context.__agyPanels = value => { env = value; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.executionState = cid => execByConv[cid] ?? null;
  p.context.__agyNativeAdapter.runningConversationIds = () => runningIds;
  p.context.__agyInitialSettings = { ...stored };
  p.context.__agyBetaAi = {
    mountBetaAi(args) {
      mountedArgs = args;
      return { sync() {}, dispose() {} };
    }
  };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };

  vm.runInContext(source, p.context);
  try {
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));

    assert.ok(mountedArgs, 'Beta AI should mount when intent prediction is enabled');
    assert.equal(env.isTurnRunning(), true, 'global checks should see the background turn');
    assert.equal(mountedArgs.isTurnRunning(), false, 'the current idle conversation should stay available');

    p.context.location.pathname = '/';
    assert.equal(env.isTurnRunning(), true);
    assert.equal(mountedArgs.isTurnRunning(), false, 'a new conversation should stay available');

    p.context.location.pathname = '/c/conv-bg';
    assert.equal(mountedArgs.isTurnRunning(), true, 'the current conversation has an active execution');

    p.context.location.pathname = '/c/conv-unhydrated';
    runningIds = ['conv-bg', 'conv-unhydrated'];
    assert.equal(mountedArgs.isTurnRunning(), true, 'running IDs should cover missing execution state');
    runningIds = ['conv-bg'];
    assert.equal(mountedArgs.isTurnRunning(), false);

    execByConv['conv-idle'] = { conversationId: 'conv-bg', status: 2 };
    p.context.location.pathname = '/c/conv-idle';
    assert.equal(mountedArgs.isTurnRunning(), false, 'execution state from another conversation should be ignored');
  } finally {
    p.context.__agyPowertools.dispose();
  }
});

test('Settings Advanced 6th category tab renders inline Beta tags, dropdowns, custom provider modal, unified model assignment, and bilingual search with zero middle dots', async () => {
  const panelsCode = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const i18nCode = readFileSync(new URL('../lib/native-i18n.js', import.meta.url), 'utf8');
  const hookStore = new Map();
  let curHooks = [];
  let stateIdx = 0;
  const changes = [];
  const rpcLog = [];
  let savedProviders = [];
  let opts = {
    enabled: true,
    language: 'zh-CN',
    betaThinkingTranslate: false,
    betaThinkingEngine: 'free',
    betaTranslateTargetLang: '',
    betaThinkingDisplay: 'replace',
    betaThinkingTrigger: 'auto',
    betaComposerPredict: false,
    betaAiModel: '',
    betaAiTranslateModel: '',
    betaAiPredictModel: ''
  };
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    Fragment: 'fragment',
    useId: () => 'id-beta',
    useState: init => {
      const i = stateIdx++;
      if (!(i in curHooks)) curHooks[i] = typeof init === 'function' ? init() : init;
      const bag = curHooks;
      return [bag[i], val => { bag[i] = typeof val === 'function' ? val(bag[i]) : val; }];
    },
    useEffect: (fn, deps) => {
      const i = stateIdx++;
      const prev = curHooks[i];
      const changed = !prev || !deps || deps.length !== prev.length || deps.some((d, idx) => d !== prev[idx]);
      if (changed) { curHooks[i] = deps ? [...deps] : null; fn(); }
    },
    useLayoutEffect: () => {},
    useRef: v => ({ current: v }),
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  const ctx = vm.createContext({
    React,
    Intl,
    URL,
    document: {
      createElement: () => ({ dataset: {}, textContent: '', remove() {} }),
      head: { append() {} },
      body: {},
      documentElement: { style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' } },
      createTreeWalker: () => ({ nextNode: () => null }),
      querySelectorAll: () => []
    },
    NodeFilter: { SHOW_TEXT: 4 },
    MutationObserver: class { observe() {} disconnect() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    __agyToZhTw: toZhTw,
    __agyDashboard: {
      dateRange: () => ({ preset: 'weeklyQuota', start: 0, end: 1 }),
      summarizeRequests: () => ({ requests: [], success: 0, errors: 0, tokens: 0, inputTokens: 0, cacheReadTokens: 0, outputTokens: 0, cost: 0, priced: 0, points: [], models: [] }),
      distributionModels: () => [],
      subscriptionIdentity: () => ({ family: 'pro', style: 'pro', label: 'Pro' }),
      annotateCacheAnomalies: () => new Map()
    },
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    Uy: props => ({ type: 'button', props, children: props.children || [] }),
    Sy: 'tooltip',
    dq: ({ name }) => ({ type: 'icon', props: { name }, children: [] }),
    HC: ({ children }) => ({ type: 'popover', props: {}, children }),
    IC: ({ children }) => ({ type: 'popover-trigger', props: {}, children }),
    JC: props => ({ type: 'popover-content', props, children: props.children || [] }),
    kT: ({ children }) => ({ type: 'select', props: {}, children }),
    lT: ({ children }) => ({ type: 'select-trigger', props: {}, children }),
    mT: ({ children }) => ({ type: 'select-menu', props: {}, children }),
    nT: props => ({ type: 'select-item', props, children: props.children || [] }),
    VP: props => ({ type: 'section', props, children: props.children || [] }),
    TP: ({ children }) => ({ type: 'card', props: {}, children }),
    UP: props => ({ type: 'row', props, children: [props.label, props.description, props.rightElement, props.extraContent] }),
    XP: props => ({ type: 'switch', props, children: [] })
  });
  vm.runInContext(i18nCode, ctx);
  vm.runInContext(panelsCode, ctx);
  const panels = ctx.__agyPanels({
    t: s => s,
    options: () => opts,
    revision: () => 1,
    subscribe: () => () => {},
    fxRate: () => 6.7,
    capabilities: () => ({}),
    settingsError: () => '',
    customFontError: () => '',
    customFontNotice: () => '',
    fontInfo: () => ({}),
    proxyStatus: () => null,
    updateNotice: () => null,
    macDirectLauncher: () => null,
    change: async patch => { changes.push(patch); opts = { ...opts, ...patch }; },
    betaProvidersList: async () => {
      rpcLog.push(['providersList']);
      return { ok: true, providers: savedProviders };
    },
    betaProviderSave: async payload => {
      rpcLog.push(['providerSave', payload]);
      const p = payload?.provider || payload;
      const saved = { id: p.id || 'prov_test1', name: p.name, protocol: p.protocol, baseUrl: p.baseUrl, apiKey: p.apiKey, models: p.models || [] };
      savedProviders = [...savedProviders.filter(x => x.id !== saved.id), saved];
      return { ok: true, provider: saved, providers: savedProviders };
    },
    betaProviderDelete: async id => {
      rpcLog.push(['providerDelete', id]);
      savedProviders = savedProviders.filter(x => x.id !== id);
      return { ok: true, removed: true, providers: savedProviders };
    },
    betaAiListModels: async params => {
      rpcLog.push(['listModels', params]);
      return { ok: true, models: ['gpt-4o-mini', 'gpt-4.1-mini', 'o3-mini'] };
    },
    betaAiTest: async params => {
      rpcLog.push(['test', params]);
      return { ok: true, latencyMs: 88, model: params.model || 'gpt-4o-mini' };
    },
    betaClearTranslateCache: async () => {
      rpcLog.push(['clearCache']);
      return { ok: true };
    }
  });

  const renderTree = (node, path = 'root') => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map((child, idx) => renderTree(child, `${path}.${idx}`));
    if (typeof node.type === 'function') {
      const key = `${path}:${node.type.name || 'fn'}`;
      if (!hookStore.has(key)) hookStore.set(key, []);
      const prevHooks = curHooks, prevIdx = stateIdx;
      curHooks = hookStore.get(key);
      stateIdx = 0;
      let out;
      try { out = node.type({ ...node.props, children: node.children }); }
      finally { curHooks = prevHooks; stateIdx = prevIdx; }
      return renderTree(out, key);
    }
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map((child, idx) => renderTree(child, `${path}/${idx}`)) };
  };
  const findAll = (node, pred, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const x of node) findAll(x, pred, out); return out; }
    if (pred(node)) out.push(node);
    findAll(node.children, pred, out);
    return out;
  };
  const findById = (node, id) => findAll(node, n => n.props?.['data-testid'] === id)[0] || null;
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };

  // 1. Advanced (高级功能) is the 6th category tab right after system
  let tree = renderTree(React.createElement(panels.Settings));
  const tabsNav = findById(tree, 'agy-settings-categories');
  const tabBtns = findAll(tabsNav, n => typeof n.props?.['data-testid'] === 'string' && n.props['data-testid'].startsWith('agy-settings-cat-'));
  assert.deepEqual(tabBtns.map(n => n.props['data-testid']), [
    'agy-settings-cat-general',
    'agy-settings-cat-beams',
    'agy-settings-cat-features',
    'agy-settings-cat-accounts',
    'agy-settings-cat-system',
    'agy-settings-cat-beta'
  ]);
  assert.equal(collectText(tabBtns[5]).trim(), '高级功能');

  // 2. Click Advanced tab -> verify NO notice banner, deduplicated section headings, inline (Beta) tags, updated prediction copy, custom providers section
  findById(tree, 'agy-settings-cat-beta').props.onClick();
  tree = renderTree(React.createElement(panels.Settings));
  await new Promise(r => setImmediate(r));
  tree = renderTree(React.createElement(panels.Settings));
  assert.equal(findById(tree, 'agy-beta-notice'), null, 'experimental notice banner must be removed');
  const collectBetaSectionHeadings = root => findAll(root, n => (n.type === 'section' && typeof n.props?.title === 'string') || (n.type === 'h2' && n.props?.className === 'pt-section-title'))
    .map(n => (n.type === 'section' ? n.props.title : collectText(n)).trim());
  const zhHeadings = collectBetaSectionHeadings(tree);
  assert.deepEqual(zhHeadings, ['翻译', '辅助与代理', '自定义供应商', '模型分配', '关于']);
  assert.equal(new Set(zhHeadings).size, zhHeadings.length, 'Beta tab must not have duplicate section headings');
  const betaVpSections = findAll(tree, n => n.type === 'section' && typeof n.props?.title === 'string');
  const translateSec = betaVpSections.find(n => n.props.title === '翻译');
  const assistSec = betaVpSections.find(n => n.props.title === '辅助与代理');
  assert.ok(translateSec && assistSec, 'Translation and Assistance & agents groups must render');
  assert.ok(findById(translateSec, 'agy-setting-row-betaThinkingTranslate'));
  assert.ok(findById(translateSec, 'agy-setting-row-betaActivityTranslate'));
  assert.ok(findById(translateSec, 'agy-setting-row-betaSidebarTitleTranslate'));
  assert.ok(findById(assistSec, 'agy-setting-row-betaComposerPredict'));
  assert.ok(findById(assistSec, 'agy-setting-row-externalSubagents'));
  assert.equal(findAll(assistSec, n => n !== assistSec && n.type === 'section').length, 0, 'ExternalSubagentsSection must not render a redundant inner section heading');
  for (const rowId of ['agy-setting-row-betaThinkingTranslate', 'agy-setting-row-betaActivityTranslate', 'agy-setting-row-betaSidebarTitleTranslate', 'agy-setting-row-betaComposerPredict', 'agy-setting-row-externalSubagents']) {
    const row = findById(tree, rowId);
    assert.ok(row, `${rowId} must render`);
    const labelText = collectText(row.props.label).replace(/\(Beta\)/g, '').trim();
    assert.equal(zhHeadings.includes(labelText), false, `Section heading must not duplicate toggle title "${labelText}"`);
  }
  assert.match(collectText(findById(tree, 'agy-setting-row-betaThinkingTranslate')), /思维过程翻译.*\(Beta\)/);
  assert.match(collectText(findById(tree, 'agy-setting-row-betaActivityTranslate')), /同步翻译步骤与命令摘要.*\(Beta\)/);
  assert.match(collectText(findById(tree, 'agy-setting-row-betaSidebarTitleTranslate')), /新会话标题自动翻译.*\(Beta\)/);
  assert.match(collectText(findById(tree, 'agy-setting-row-betaComposerPredict')), /输入框意图预测.*\(Beta\)/);
  assert.match(collectText(findById(tree, 'agy-setting-row-externalSubagents')), /子智能体 \(Powertools\).*\(Beta\)/);
  assert.match(collectText(findById(tree, 'agy-setting-row-betaComposerPredict')), /空闲且输入框为空时在行内显示续写建议，按 Tab 采纳；需在下方配置自定义 AI 模型。/);
  assert.ok(findById(tree, 'agy-ai-providers-section'));
  assert.ok(findById(tree, 'agy-ai-provider-add'));

  // Toggle externalSubagents ON -> expandable options stay inside Assistance & agents without adding an extra heading
  findById(tree, 'agy-setting-externalSubagents').props.onCheckedChange(true);
  await new Promise(r => setImmediate(r));
  tree = renderTree(React.createElement(panels.Settings));
  const assistSecExpanded = findAll(tree, n => n.type === 'section' && n.props?.title === '辅助与代理')[0];
  assert.ok(findById(assistSecExpanded, 'agy-setting-row-externalSubagentsOptions'));
  assert.deepEqual(collectBetaSectionHeadings(tree), ['翻译', '辅助与代理', '自定义供应商', '模型分配', '关于']);
  findById(tree, 'agy-setting-externalSubagents').props.onCheckedChange(false);
  await new Promise(r => setImmediate(r));
  tree = renderTree(React.createElement(panels.Settings));

  // Verify English & zh-TW group headings have no duplicates either
  opts = { ...opts, language: 'en' };
  const enTree = renderTree(React.createElement(panels.Settings));
  assert.deepEqual(collectBetaSectionHeadings(enTree).slice(0, 4), ['Translation', 'Assistance & agents', 'Custom providers', 'Model selection']);
  opts = { ...opts, language: 'zh-TW' };
  const twTree = renderTree(React.createElement(panels.Settings));
  assert.deepEqual(collectBetaSectionHeadings(twTree).slice(0, 4), ['翻譯', '輔助與代理', '自訂供應商', '模型分配']);
  opts = { ...opts, language: 'zh-CN' };
  tree = renderTree(React.createElement(panels.Settings));

  // 3. Turn ON betaThinkingTranslate -> sub-drawer uses uniform Select dropdowns
  findById(tree, 'agy-setting-betaThinkingTranslate').props.onCheckedChange(true);
  await new Promise(r => setImmediate(r));
  tree = renderTree(React.createElement(panels.Settings));
  assert.ok(findById(tree, 'agy-setting-row-betaThinkingOptions'));
  assert.ok(findById(tree, 'agy-beta-engine-select'));
  assert.ok(findById(tree, 'agy-beta-target-lang-select'));
  assert.ok(findById(tree, 'agy-beta-display-select'));
  assert.ok(findById(tree, 'agy-beta-trigger-select'));
  assert.match(collectText(findById(tree, 'agy-beta-target-lang-select')), /跟随界面语言/);
  findById(tree, 'agy-beta-target-lang-select-en').props.onClick();
  await new Promise(r => setImmediate(r));
  tree = renderTree(React.createElement(panels.Settings));
  assert.equal(opts.betaTranslateTargetLang, 'en');
  assert.match(collectText(findById(tree, 'agy-beta-target-lang-select')), /English/);

  // Turn ON betaSidebarTitleTranslate -> shares the same target language selector and syncs updates
  findById(tree, 'agy-setting-betaSidebarTitleTranslate').props.onCheckedChange(true);
  await new Promise(r => setImmediate(r));
  tree = renderTree(React.createElement(panels.Settings));
  assert.ok(findById(tree, 'agy-beta-title-engine-select'));
  assert.ok(findById(tree, 'agy-beta-title-target-lang-select'));
  assert.match(collectText(findById(tree, 'agy-beta-title-target-lang-select')), /English/);
  findById(tree, 'agy-beta-title-target-lang-select-').props.onClick();
  await new Promise(r => setImmediate(r));
  tree = renderTree(React.createElement(panels.Settings));
  assert.equal(opts.betaTranslateTargetLang, '');
  assert.match(collectText(findById(tree, 'agy-beta-target-lang-select')), /跟随界面语言/);
  findById(tree, 'agy-setting-betaSidebarTitleTranslate').props.onCheckedChange(false);
  await new Promise(r => setImmediate(r));
  tree = renderTree(React.createElement(panels.Settings));
  findById(tree, 'agy-beta-clear-cache').props.onClick();
  await new Promise(r => setImmediate(r));
  tree = renderTree(React.createElement(panels.Settings));
  assert.ok(rpcLog.some(([op]) => op === 'clearCache'));

  // 4. Open Add Provider modal -> 4 .pt-price-mode protocols (no ollama), eye key toggle, fetch models, test & save
  findById(tree, 'agy-ai-provider-add').props.onClick();
  tree = renderTree(React.createElement(panels.Settings));
  assert.ok(findById(tree, 'agy-ai-provider-modal'));
  assert.ok(findById(tree, 'agy-provider-proto-openai'));
  assert.ok(findById(tree, 'agy-provider-proto-openai-responses'));
  assert.ok(findById(tree, 'agy-provider-proto-anthropic'));
  assert.ok(findById(tree, 'agy-provider-proto-gemini'));
  assert.equal(findById(tree, 'agy-provider-proto-ollama'), null);
  assert.equal(findById(tree, 'agy-provider-api-key').props.type, 'password');
  findById(tree, 'agy-provider-key-toggle').props.onClick();
  tree = renderTree(React.createElement(panels.Settings));
  assert.equal(findById(tree, 'agy-provider-api-key').props.type, 'text');
  findById(tree, 'agy-provider-name').props.onChange({ target: { value: 'My Relay' } });
  findById(tree, 'agy-provider-base-url').props.onChange({ target: { value: 'https://relay.example.com/v1' } });
  findById(tree, 'agy-provider-api-key').props.onChange({ target: { value: 'sk-relay-key' } });
  findById(tree, 'agy-provider-models').props.onChange({ target: { value: 'gpt-4o-mini, gpt-4.1-mini' } });
  tree = renderTree(React.createElement(panels.Settings));
  findById(tree, 'agy-provider-test-conn').props.onClick();
  await new Promise(r => setImmediate(r));
  tree = renderTree(React.createElement(panels.Settings));
  assert.match(collectText(findById(tree, 'agy-ai-provider-modal')), /88 ms/);
  const modalForm = findAll(findById(tree, 'agy-ai-provider-modal'), n => n.type === 'form')[0];
  assert.ok(modalForm);
  await modalForm.props.onSubmit({ preventDefault() {} });
  await new Promise(r => setImmediate(r));
  tree = renderTree(React.createElement(panels.Settings));
  assert.ok(findById(tree, 'agy-ai-provider-row-prov_test1'));

  // 5. Zero middle dots anywhere in Advanced Settings tab
  assert.doesNotMatch(collectText(tree), /[\u00b7\u2022\u2027\u30fb]/);

  // 6. Cross-category bilingual search finds Advanced settings from General tab
  findById(tree, 'agy-settings-cat-general').props.onClick();
  tree = renderTree(React.createElement(panels.Settings));
  const searchInput = findById(tree, 'agy-settings-search');
  for (const [q, expectedId] of [
    ['翻译', 'agy-setting-row-betaThinkingTranslate'],
    ['目标语言', 'agy-setting-row-betaThinkingTranslate'],
    ['target language', 'agy-setting-row-betaSidebarTitleTranslate'],
    ['Translation', 'agy-setting-row-betaSidebarTitleTranslate'],
    ['thinking', 'agy-setting-row-betaThinkingTranslate'],
    ['ghost', 'agy-setting-row-betaComposerPredict'],
    ['预测', 'agy-setting-row-betaComposerPredict'],
    ['辅助', 'agy-setting-row-betaComposerPredict'],
    ['Assistance', 'agy-setting-row-externalSubagents'],
    ['codex', 'agy-setting-row-externalSubagents'],
    ['anthropic', 'agy-ai-providers-section'],
    ['gemini', 'agy-ai-providers-section']
  ]) {
    searchInput.props.onChange({ target: { value: q } });
    const filtered = renderTree(React.createElement(panels.Settings));
    assert.ok(findById(filtered, expectedId), `Expected query "${q}" to match ${expectedId}`);
  }
  panels.dispose();
});

test('MultiDeviceSyncSection skips loadSyncStatus while disabled, loads on demand when enabled, runs sync, and Overview/EventTable filter by device', async t => {
  const i18nSrc = readFileSync('lib/native-i18n.js', 'utf8');
  const dashboardSrc = readFileSync('lib/dashboard.mjs', 'utf8').replaceAll('export function', 'function');
  const panelsSrc = readFileSync('lib/native-panels.js', 'utf8');

  const findByTestId = (node, tid) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const c of node) { const hit = findByTestId(c, tid); if (hit) return hit; } return null; }
    if (node.props?.['data-testid'] === tid) return node;
    return findByTestId(node.children, tid);
  };
  const collectAllByTestId = (node, tid, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const c of node) collectAllByTestId(c, tid, out); return out; }
    if (node.props?.['data-testid'] === tid) out.push(node);
    collectAllByTestId(node.children, tid, out);
    return out;
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };

  const states = new Map();
  const effects = new Map();
  let currentComp = null;
  let slotIdx = 0;
  let effIdx = 0;
  let opts = {
    enabled: true,
    language: 'fr',
    syncEnabled: false,
    syncDeviceName: '',
    syncDir: '',
    syncSshHosts: '',
    syncPrivacyMode: false,
    syncSharedQuotaPool: false,
    overviewRange: 'all',
    pricingMode: 'standard',
    tokenUnit: 'compact',
    currency: 'USD'
  };
  const changeCalls = [];
  let loadSyncStatusCalls = 0;
  let runSyncCalls = 0;
  let syncStatus = {
    enabled: true,
    deviceId: 'dev-1',
    deviceName: 'PC-Perso',
    defaultDeviceName: 'PC-Perso',
    syncDir: '',
    resolvedSyncDir: '',
    sshHosts: [],
    discoveredSshHosts: ['nas', 'vps'],
    privacyMode: false,
    peers: [],
    lastError: ''
  };
  const copiedTexts = [];
  const now = Date.now();
  const dashboardData = {
    activeAccountEmail: 'user@example.com',
    accountEmails: ['user@example.com'],
    devices: [
      { deviceId: 'dev-1', deviceName: 'PC-Perso', kind: 'local', isLocal: true, requestCount: 1, updatedAtMs: now },
      { deviceId: 'dev-2', deviceName: 'PC-Boulot', kind: 'device', isLocal: false, requestCount: 1, updatedAtMs: now - 5000 }
    ],
    syncStatus: null,
    requests: [
      {
        id: 'req-1',
        conversationId: 'conv-1',
        deviceId: 'dev-1',
        deviceName: 'PC-Perso',
        isRemotePeer: false,
        accountEmail: 'user@example.com',
        model: 'Gemini 4 Carbon (High)',
        timestampMs: now - 1000,
        inputTokens: 100,
        cacheReadTokens: 200,
        outputTokens: 50,
        cacheHitPercent: 66.7,
        status: 'success',
        tps: 80,
        ttftMs: 500,
        costUsd: 0.01
      },
      {
        id: 'req-2',
        conversationId: 'conv-2',
        deviceId: 'dev-2',
        deviceName: 'PC-Boulot',
        isRemotePeer: true,
        accountEmail: 'user@example.com',
        model: 'Gemini 4 Neon (High)',
        timestampMs: now - 2000,
        inputTokens: 300,
        cacheReadTokens: 100,
        outputTokens: 80,
        cacheHitPercent: 25,
        status: 'success',
        tps: 90,
        ttftMs: 400,
        costUsd: 0.02
      }
    ],
    errors: []
  };

  const ctx = vm.createContext({
    document: {
      head: { append() {} },
      createElement: () => ({ dataset: {}, textContent: '', remove() {} }),
      createTreeWalker: () => ({ nextNode: () => null }),
      querySelectorAll: () => []
    },
    NodeFilter: { SHOW_TEXT: 4 },
    MutationObserver: class { observe() {} disconnect() {} },
    URL,
    window: { addEventListener() {}, removeEventListener() {} },
    navigator: {
      platform: 'Win32',
      userAgent: '',
      clipboard: { writeText: async txt => { copiedTexts.push(txt); } }
    },
    location: { pathname: '/powertools' },
    setTimeout: () => 1,
    clearTimeout() {},
    __agyToZhTw: toZhTw,
    React: {
      Fragment: Symbol('Fragment'),
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useId: () => 'id-sync',
      useState: init => {
        const key = `${currentComp}:${slotIdx++}`;
        if (!states.has(key)) states.set(key, typeof init === 'function' ? init() : init);
        return [states.get(key), next => { states.set(key, typeof next === 'function' ? next(states.get(key)) : next); }];
      },
      useEffect: (fn, deps) => {
        const key = `${currentComp}:eff:${effIdx++}`;
        const prev = effects.get(key);
        const changed = !prev || !Array.isArray(deps) || deps.length !== prev.length || deps.some((d, i) => !Object.is(d, prev[i]));
        if (changed) {
          effects.set(key, Array.isArray(deps) ? [...deps] : null);
          fn();
        }
      },
      useRef: v => ({ current: v }),
      useMemo: fn => fn(),
      useCallback: fn => fn,
      useSyncExternalStore: (_, g) => g()
    },
    HC: ({ children }) => children,
    IC: ({ children }) => children,
    JC: ({ children }) => children,
    KC: ({ children }) => children,
    GC: ({ children }) => children,
    kT: ({ children }) => children,
    lT: ({ children }) => children,
    mT: ({ children }) => children,
    nT: props => ({ type: 'menu-item', props, children: props.children || [] }),
    Uy: props => ({ type: 'button', props, children: props.children || [] }),
    XP: props => ({ type: 'switch', props, children: [] }),
    UP: props => ({ type: 'row', props, children: [props.label, props.description, props.rightElement, props.extraContent] }),
    TP: ({ children }) => ({ type: 'card', props: {}, children }),
    VP: ({ children }) => ({ type: 'section', props: {}, children }),
    dq: props => ({ type: 'icon', props, children: [] }),
    Sy: ({ children }) => children,
    Wz: ({ children }) => children
  });
  vm.runInContext(`(() => { ${dashboardSrc}; globalThis.__agyDashboard = { modelIdentity, timestampToMs, resolveWeeklyQuotaWindow, dateRange, summarizeRequests, subscriptionIdentity, distributionModels, summarizeDevices, distributionDevices, annotateCacheAnomalies, isBufferedTailFlush, resolveRequestSpeed, robustPeakTps }; })();`, ctx);
  vm.runInContext(i18nSrc, ctx);
  vm.runInContext(panelsSrc, ctx);

  const expandStateful = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expandStateful);
    if (typeof node.type === 'function') {
      const prevComp = currentComp, prevSlot = slotIdx, prevEff = effIdx;
      currentComp = node.type.name || 'anon';
      slotIdx = 0;
      effIdx = 0;
      const out = node.type({ ...(node.props || {}), children: node.children });
      const res = expandStateful(out);
      currentComp = prevComp;
      slotIdx = prevSlot;
      effIdx = prevEff;
      return res;
    }
    return { ...node, children: Array.isArray(node.children) ? node.children.map(expandStateful) : node.children };
  };

  const panels = ctx.__agyPanels({
    adapter: { router: () => ({ navigate() {} }) },
    t: s => s,
    version: '2.17.2',
    platform: 'win32',
    defaults: { enabled: true, language: 'fr' },
    project: { name: 'Agy Powertools', githubUrl: '', subscriptionUrl: '' },
    options: () => opts,
    dashboard: () => dashboardData,
    state: () => ({ contextWindow: { maxTokens: 1000000 } }),
    capabilities: () => ({ email: 'user@example.com', models: [] }),
    settingsError: () => '',
    proxyStatus: () => null,
    loadProxyStatus: async () => null,
    loadSyncStatus: async () => { loadSyncStatusCalls++; return syncStatus; },
    runUsageSync: async () => {
      runSyncCalls++;
      syncStatus = {
        ...syncStatus,
        enabled: true,
        peers: [{ deviceId: 'dev-2', deviceName: 'PC-Boulot', kind: 'device', requestCount: 1 }]
      };
      return { ok: true, status: syncStatus };
    },
    change: async patch => {
      changeCalls.push(patch);
      opts = { ...opts, ...patch };
    },
    subscribe: () => () => {},
    revision: () => 0
  });

  const renderSettings = () => expandStateful({ type: panels.Settings, props: {}, children: [] });
  let tree = renderSettings();
  findByTestId(tree, 'agy-settings-cat-system').props.onClick();
  tree = renderSettings();

  const masterSwitch = findByTestId(tree, 'agy-setting-syncEnabled');
  assert.ok(masterSwitch);
  assert.equal(findByTestId(tree, 'agy-sync-dir-input'), null);
  assert.equal(findByTestId(tree, 'agy-setting-syncSharedQuotaPool'), null);
  assert.equal(loadSyncStatusCalls, 0, 'MultiDeviceSyncSection must not call loadSyncStatus while syncEnabled is false');

  // Enabling syncEnabled triggers loadSyncStatus on demand and renders controls cleanly
  await masterSwitch.props.onCheckedChange(true);
  tree = renderSettings();
  await new Promise(r => setImmediate(r));
  tree = renderSettings();
  assert.equal(loadSyncStatusCalls, 1, 'MultiDeviceSyncSection must call loadSyncStatus once when syncEnabled becomes true');
  assert.ok(findByTestId(tree, 'agy-sync-device-name-input'));
  assert.ok(findByTestId(tree, 'agy-sync-dir-input'));
  assert.ok(findByTestId(tree, 'agy-sync-ssh-hosts-input'));
  assert.ok(findByTestId(tree, 'agy-sync-save-btn'));
  const syncNowBtn = findByTestId(tree, 'agy-sync-now-btn');
  const privacySwitch = findByTestId(tree, 'agy-setting-syncPrivacyMode');
  const sharedPoolSwitch = findByTestId(tree, 'agy-setting-syncSharedQuotaPool');
  assert.ok(syncNowBtn && privacySwitch && sharedPoolSwitch);
  assert.equal(sharedPoolSwitch.props.checked, false);

  await privacySwitch.props.onCheckedChange(true);
  assert.equal(changeCalls.at(-1)?.syncPrivacyMode, true);
  await sharedPoolSwitch.props.onCheckedChange(true);
  assert.equal(changeCalls.at(-1)?.syncSharedQuotaPool, true);
  tree = renderSettings();
  assert.equal(findByTestId(tree, 'agy-setting-syncSharedQuotaPool')?.props.checked, true);
  await findByTestId(tree, 'agy-setting-syncSharedQuotaPool').props.onCheckedChange(false);
  assert.equal(changeCalls.at(-1)?.syncSharedQuotaPool, false);

  // Settings search indexes Shared quota pool (Family Group) in Chinese and English
  const searchInput = findByTestId(tree, 'agy-settings-search');
  assert.ok(searchInput);
  for (const query of ['家庭组', 'family', 'quota pool']) {
    searchInput.props.onChange({ target: { value: query } });
    const filtered = renderSettings();
    assert.ok(findByTestId(filtered, 'agy-setting-row-syncSharedQuotaPool'), `Expected query "${query}" to match syncSharedQuotaPool`);
  }
  searchInput.props.onChange({ target: { value: '' } });
  tree = renderSettings();

  // 1-click SSH host chips toggle host in input and Copy Agent setup prompt copies prompt
  assert.ok(findByTestId(tree, 'agy-sync-ssh-suggestions'));
  const nasChip = findByTestId(tree, 'agy-sync-ssh-chip-nas');
  assert.ok(nasChip);
  assert.equal(nasChip.props['aria-pressed'], false);
  nasChip.props.onClick();
  tree = renderSettings();
  assert.equal(findByTestId(tree, 'agy-sync-ssh-hosts-input').props.value, 'nas');
  assert.equal(findByTestId(tree, 'agy-sync-ssh-chip-nas').props['aria-pressed'], true);

  const copyPromptBtn = findByTestId(tree, 'agy-sync-copy-prompt-btn');
  assert.ok(copyPromptBtn);
  await copyPromptBtn.props.onClick();
  await new Promise(r => setImmediate(r));
  tree = renderSettings();
  assert.equal(copiedTexts.length, 1);
  assert.match(copiedTexts[0], /SYNC_AGENT\.md/);
  assert.match(copiedTexts[0], /--ssh "nas"/);
  assert.doesNotMatch(copiedTexts[0], /[\u00b7\u2022\u2027\u30fb]/);
  const copyFeedback = findByTestId(tree, 'agy-sync-feedback');
  assert.ok(copyFeedback);
  assert.equal(copyFeedback.props['data-tone'], 'ok');
  assert.doesNotMatch(collectText(copyFeedback), /[\u00b7\u2022\u2027\u30fb]/);

  // Toggle chip off removes host cleanly
  findByTestId(tree, 'agy-sync-ssh-chip-nas').props.onClick();
  tree = renderSettings();
  assert.equal(findByTestId(tree, 'agy-sync-ssh-hosts-input').props.value, '');

  await syncNowBtn.props.onClick();
  await new Promise(r => setImmediate(r));
  tree = renderSettings();
  assert.equal(runSyncCalls, 1);
  const feedback = findByTestId(tree, 'agy-sync-feedback');
  assert.ok(feedback);
  assert.equal(feedback.props['data-tone'], 'ok');
  assert.doesNotMatch(collectText(feedback), /[\u00b7\u2022\u2027\u30fb]/);

  // Overview and EventTable device filter
  const renderOverview = () => expandStateful({ type: panels.Overview, props: { dashboard: dashboardData }, children: [] });
  const renderRequests = () => expandStateful({ type: panels.EventTable, props: { dashboard: dashboardData }, children: [] });

  let ovTree = renderOverview();
  assert.ok(findByTestId(ovTree, 'agy-overview-device-filter'));
  assert.ok(findByTestId(ovTree, 'agy-overview-device-filter-all'));
  assert.ok(findByTestId(ovTree, 'agy-overview-device-filter-dev-1'));
  assert.ok(findByTestId(ovTree, 'agy-device-distribution'));
  assert.ok(findByTestId(ovTree, 'agy-device-usage-donut'));
  assert.ok(findByTestId(ovTree, 'agy-device-cost-donut'));
  const devLegend = findByTestId(ovTree, 'agy-device-distribution-legend');
  assert.ok(devLegend);
  const ovRowDev2 = findByTestId(ovTree, 'agy-device-distribution-row-dev-2');
  assert.ok(ovRowDev2);
  assert.match(collectText(ovRowDev2), /PC-Boulot/);
  ovRowDev2.props.onClick();
  ovTree = renderOverview();
  assert.equal(findByTestId(ovTree, 'agy-overview-device-filter-dev-2').props.selected, true);
  assert.equal(findByTestId(ovTree, 'agy-device-distribution'), null);

  findByTestId(ovTree, 'agy-overview-device-filter-all').props.onClick();
  ovTree = renderOverview();
  assert.ok(findByTestId(ovTree, 'agy-device-distribution'));

  const modelStatsTable = findByTestId(ovTree, 'agy-model-statistics');
  assert.ok(modelStatsTable);
  const thNodes = [];
  const collectByType = (node, tag, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { node.forEach(n => collectByType(n, tag, acc)); return acc; }
    if (node.type === tag) acc.push(node);
    if (node.children) collectByType(node.children, tag, acc);
    return acc;
  };
  collectByType(modelStatsTable, 'th', thNodes);
  assert.deepEqual(
    thNodes.map(th => collectText(th).trim()),
    ['模型', '请求次数', 'Token', '缓存命中', '费用', 'Avg TTFT', '平均速度', '峰值速度']
  );
  const ttftCells = collectAllByTestId(modelStatsTable, 'agy-model-avg-ttft');
  assert.deepEqual(ttftCells.map(td => collectText(td).trim()), ['0.4s', '0.5s']);

  let reqTree = renderRequests();
  assert.ok(findByTestId(reqTree, 'agy-device-filter'));
  assert.equal(collectAllByTestId(reqTree, 'agy-request-device').length, 2);
  findByTestId(reqTree, 'agy-device-filter-dev-2').props.onClick();
  reqTree = renderRequests();
  assert.equal(findByTestId(reqTree, 'agy-device-filter-dev-2').props.selected, true);
  assert.equal(collectAllByTestId(reqTree, 'agy-request-device').length, 0);
  assert.match(collectText(findByTestId(reqTree, 'agy-requests-table')), /Gemini 4 Neon/);
  assert.doesNotMatch(collectText(findByTestId(reqTree, 'agy-requests-table')), /Gemini 4 Carbon/);

  await t.test('Overview weekly quota counts all accounts within the active account window', () => {
    const day = 86_400_000;
    dashboardData.quotaSamples = [{ bucketId: 'gemini-weekly', resetTimeMs: now + 6 * day }];
    dashboardData.requests[1].accountEmail = 'peer@example.com';
    dashboardData.requests.push(
      { ...dashboardData.requests[1], id: 'peer-before-window', model: 'Gemini 4 Hydrogen', timestampMs: now - 2 * day },
      { ...dashboardData.requests[0], id: 'unattributed', model: 'Gemini 4 Argon', accountEmail: '' }
    );
    ovTree = renderOverview();
    findByTestId(ovTree, 'agy-range-weeklyQuota').props.onClick();
    ovTree = renderOverview();
    findByTestId(ovTree, 'agy-overview-account-filter-all').props.onClick();
    const modelRows = () => {
      const table = findByTestId(renderOverview(), 'agy-model-statistics');
      const body = collectByType(table, 'tbody')[0];
      return collectByType(body, 'tr').map(row => {
        const [model, count] = collectByType(row, 'td');
        return [collectText(model).trim(), collectText(count).trim()];
      }).sort();
    };
    assert.deepEqual(modelRows(), [['gemini-4-argon', '1'], ['gemini-4-carbon', '1'], ['gemini-4-neon', '1']]);

    ovTree = renderOverview();
    findByTestId(ovTree, 'agy-overview-account-filter-user@example.com').props.onClick();
    assert.deepEqual(modelRows(), [['gemini-4-carbon', '1']]);
  });

  await t.test('Overview defaults to All accounts when syncSharedQuotaPool is enabled with multiple accounts and still allows manual single-account selection (#237)', () => {
    const clearOverviewHooks = () => {
      for (const map of [states, effects]) {
        for (const k of [...map.keys()]) {
          if (k.startsWith('Overview:')) map.delete(k);
        }
      }
    };
    const modelRows = () => {
      const table = findByTestId(renderOverview(), 'agy-model-statistics');
      const body = collectByType(table, 'tbody')[0];
      return collectByType(body, 'tr').map(row => {
        const [model, count] = collectByType(row, 'td');
        return [collectText(model).trim(), collectText(count).trim()];
      }).sort();
    };

    // Default syncSharedQuotaPool: false -> defaults to activeEmail
    clearOverviewHooks();
    opts = { ...opts, overviewRange: 'weeklyQuota', syncSharedQuotaPool: false };
    ovTree = renderOverview();
    assert.equal(findByTestId(ovTree, 'agy-overview-account-filter-user@example.com').props.selected, true);
    assert.equal(findByTestId(ovTree, 'agy-overview-account-filter-all').props.selected, false);
    assert.deepEqual(modelRows(), [['gemini-4-carbon', '1']]);

    // Toggling syncSharedQuotaPool: true before manual pick switches default to 'all'
    opts = { ...opts, syncSharedQuotaPool: true };
    ovTree = renderOverview();
    ovTree = renderOverview();
    assert.equal(findByTestId(ovTree, 'agy-overview-account-filter-all').props.selected, true);
    assert.deepEqual(modelRows(), [['gemini-4-argon', '1'], ['gemini-4-carbon', '1'], ['gemini-4-neon', '1']]);

    // Fresh mount with syncSharedQuotaPool: true -> immediately defaults to 'all'
    clearOverviewHooks();
    ovTree = renderOverview();
    assert.equal(findByTestId(ovTree, 'agy-overview-account-filter-all').props.selected, true);
    assert.deepEqual(modelRows(), [['gemini-4-argon', '1'], ['gemini-4-carbon', '1'], ['gemini-4-neon', '1']]);

    // User can still manually pick a single email at any time and manual selection persists across re-renders
    findByTestId(ovTree, 'agy-overview-account-filter-user@example.com').props.onClick();
    ovTree = renderOverview();
    assert.equal(findByTestId(ovTree, 'agy-overview-account-filter-user@example.com').props.selected, true);
    assert.equal(findByTestId(ovTree, 'agy-overview-account-filter-all').props.selected, false);
    assert.deepEqual(modelRows(), [['gemini-4-carbon', '1']]);
  });

  panels.dispose();
});

test('Issue #136 dual composerQuotaWindow="both" renders exactly 1 trigger for a single-bucket model (no duplicate)', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-single-bucket';
  let ringEl = null;
  const makeBox = extra => ({
    children: [], isConnected: true, firstChild: null, nextSibling: null, parentElement: null,
    querySelector: () => null, querySelectorAll: () => [],
    insertBefore(node) { node.isConnected = true; this.children.push(node); },
    remove() { this.isConnected = false; },
    ...extra
  });
  const card = makeBox({ cid: 'conv-single-bucket' });
  const flexRow = makeBox({});
  const model = makeBox({
    textContent: 'Argon Preview',
    parentElement: flexRow,
    closest: sel => sel === '.surface-composer-card' ? card : null
  });
  card.querySelector = sel => sel === '[data-testid="model-selector-trigger"]' ? model : null;
  p.document.querySelectorAll = sel => sel === '[data-testid="model-selector-trigger"]' ? [model] : [];
  p.context.getComputedStyle = () => ({ display: 'flex' });
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useEffect: fn => { fn(); },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = ({ children }) => children;
  p.context.IC = ({ children }) => children;
  p.context.JC = ({ children, ...props }) => ({ type: 'div', props, children });
  p.context.KC = ({ children }) => children;
  p.context.Uy = 'button';
  p.context.dq = 'icon';
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.composerCascadeId = el => el?.cid || '';
  p.context.__agyNativeAdapter.service = () => ({
    retrieveUserQuotaSummary: async () => ({
      response: {
        groups: [
          {
            displayName: 'Argon',
            buckets: [{ bucketId: 'argon-5h', window: '5h', remainingFraction: 0.64 }]
          }
        ]
      }
    })
  });
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(el) { if (mount.dataset?.agyPowertoolsRoot === 'ring') ringEl = el; },
        unmount() {}
      };
    }
  };
  const settings = { enabled: true, composerQuota: true, composerQuotaWindow: 'both', contextRing: false, speedStats: false };
  p.context.__agyInitialSettings = { ...settings };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, { ...settings });
      else p.context.__agyPowertoolsReceive(req.id, {});
    });
  };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 30));

  const renderTree = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(renderTree);
    if (typeof node.type === 'function') return renderTree(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(renderTree) };
  };
  const findAll = (node, pred, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const x of node) findAll(x, pred, out); return out; }
    if (pred(node)) out.push(node);
    findAll(node.children, pred, out);
    return out;
  };
  const tree = renderTree(ringEl);
  const triggers = findAll(tree, n => String(n.props?.['data-testid'] || '').startsWith('agy-composer-quota-') && String(n.props?.['data-testid']).endsWith('-trigger'));
  assert.equal(triggers.length, 1, 'single-bucket model must render exactly 1 trigger under both mode');
  assert.equal(triggers[0].props['data-testid'], 'agy-composer-quota-trigger');
  assert.equal(triggers[0].props['data-window'], '5h');
  assert.equal(triggers[0].props['data-percent'], '64');
  p.context.__agyPowertools.dispose();
});

test('Issue #124 floating update banner auto-recovers on VERSION_CHANGED (latest payload & force recheck) and supports pt-BR worked/updates patterns', async () => {
  assert.match(source, /WORKED_RE[\s\S]*Trabalhou por[\s\S]*Tempo de trabalho/);
  assert.match(source, /UPDATES_RE[\s\S]*atualiza\\u00e7\(\?:\\u00e3o\|\\u00f5es\)/);

  const calls = [];
  let autoCheckCount = 0;
  let installMode = 'latest-payload';
  const makeEl = tag => ({
    tagName: String(tag || 'div').toUpperCase(),
    dataset: {},
    style: { setProperty() {}, removeProperty() {} },
    className: '',
    textContent: '',
    children: [],
    listeners: new Map(),
    isConnected: true,
    append(...items) { this.children.push(...items); },
    appendChild(item) { this.children.push(item); return item; },
    remove() { this.isConnected = false; },
    setAttribute() {},
    getAttribute: () => null,
    removeAttribute() {},
    addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn); },
    querySelector: () => null,
    querySelectorAll: () => []
  });
  const body = makeEl('body');
  const settings = { enabled: true, autoCheckUpdates: true, autoInstallUpdates: false, language: 'zh-CN' };
  let capturedEnv = null;
  const ctx = vm.createContext({
    document: {
      readyState: 'complete',
      head: makeEl('head'),
      body,
      documentElement: { toggleAttribute() {}, removeAttribute() {}, setAttribute() {}, style: { setProperty() {}, removeProperty() {} } },
      createElement: tag => makeEl(tag),
      addEventListener() {},
      querySelector: () => null,
      querySelectorAll: () => []
    },
    window: { addEventListener() {}, removeEventListener() {} },
    navigator: { userAgent: 'Antigravity/2.36.0' },
    location: { pathname: '/c/conv-upd-124' },
    AbortController,
    React: { createElement: () => null, Fragment: 'fragment', useSyncExternalStore: (_, g) => g() },
    ReactDOM: { createRoot: () => ({ render() {}, unmount() {} }) },
    HC: () => null,
    __agyPanels: env => { capturedEnv = env; return { dispose() {} }; },
    __agyInitialSettings: { ...settings },
    __agyNativeAdapter: {
      wrap: el => el,
      installPage: () => true,
      executionState: () => ({ conversationId: 'conv-upd-124', status: 1 }),
      runningConversationIds: () => [],
      capabilities: () => ({}),
      setEnabled() {}, setStageUpdates() {}, setEfficientIO() {}, setContextLimit() {}, setSidebarProjectLimit() {},
      dispose() {}
    },
    __agyPowertoolsHost: raw => {
      const msg = JSON.parse(raw);
      calls.push(msg);
      if (msg.method === 'settings.get') ctx.__agyPowertoolsReceive(msg.id, { ...settings });
      else if (msg.method === 'update.autoCheck') {
        autoCheckCount++;
        const ver = autoCheckCount === 1 ? '2.97.0' : '2.99.2';
        ctx.__agyPowertoolsReceive(msg.id, { status: 'available', version: ver, canInstall: true, dismissedVersion: '', releaseUrl: `https://github.com/test/repo/releases/tag/v${ver}` });
      } else if (msg.method === 'update.install') {
        if (installMode === 'latest-payload') {
          ctx.__agyPowertoolsReceive(msg.id, {
            ok: false,
            status: 'failed',
            code: 'VERSION_CHANGED',
            error: '版本信息已变化',
            latest: { status: 'available', version: '2.98.5', canInstall: true, dismissedVersion: '', releaseUrl: 'https://github.com/test/repo/releases/tag/v2.98.5' }
          });
        } else {
          ctx.__agyPowertoolsReceive(msg.id, { error: '版本信息已变化，请重新检查' });
        }
      } else {
        ctx.__agyPowertoolsReceive(msg.id, {});
      }
    },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1, clearInterval() {},
    setTimeout: () => 1, clearTimeout() {}
  });
  vm.runInContext(source, ctx);
  await new Promise(r => setImmediate(r));

  const walk = (node, pred) => {
    if (!node) return null;
    if (pred(node)) return node;
    for (const c of node.children || []) { const hit = walk(c, pred); if (hit) return hit; }
    return null;
  };
  const activeBanner = () => body.children.filter(c => c.dataset?.testid === 'agy-update-prompt-banner' && c.isConnected).at(-1) || null;

  // 1. Seed initial update notice (v2.97.0)
  await capturedEnv.checkForUpdateNotice({ force: true });
  assert.ok(walk(activeBanner(), n => n.dataset?.testid === 'agy-update-banner-version')?.textContent.includes('v2.97.0'));

  // 2. Clicking install returns VERSION_CHANGED + latest (v2.98.5) -> banner immediately refreshes to v2.98.5
  await capturedEnv.installAvailableUpdate('2.97.0');
  assert.equal(ctx.__agyPowertools.updateNotice.version, '2.98.5');
  assert.ok(walk(activeBanner(), n => n.dataset?.testid === 'agy-update-banner-version')?.textContent.includes('v2.98.5'));
  assert.equal(walk(activeBanner(), n => n.dataset?.testid === 'agy-update-banner-install')?.textContent, '立即更新');

  // 3. Rejecting with 版本信息已变化 triggers force autoCheck -> banner refreshes to v2.99.2
  installMode = 'reject';
  await capturedEnv.installAvailableUpdate('2.98.5');
  assert.equal(autoCheckCount, 2);
  assert.equal(calls.filter(c => c.method === 'update.autoCheck' && c.force === true).length, 2);
  assert.equal(ctx.__agyPowertools.updateNotice.version, '2.99.2');
  assert.ok(walk(activeBanner(), n => n.dataset?.testid === 'agy-update-banner-version')?.textContent.includes('v2.99.2'));

  // 4. syncUpdateNotice directly syncs updateNotice and refreshes the floating banner
  capturedEnv.syncUpdateNotice({ status: 'available', version: '2.99.9', canInstall: true, dismissedVersion: '' });
  assert.equal(ctx.__agyPowertools.updateNotice.version, '2.99.9');
  assert.ok(walk(activeBanner(), n => n.dataset?.testid === 'agy-update-banner-version')?.textContent.includes('v2.99.9'));

  ctx.__agyPowertools.dispose();
});

test('v2.17.2 native-ui: betaActivityTranslate default, 60s beta.translateBatch timeout, dispose clears __agyBetaAi, and Turkish (tr) duration/worked/updates wiring', async () => {
  // 1. Source regex sanity for Turkish WORKED_RE & UPDATES_RE
  const workedMatch = source.match(/const WORKED_RE = (\/.*\/);/);
  const updatesMatch = source.match(/const UPDATES_RE = (\/.*\/i);/);
  assert.ok(workedMatch && updatesMatch);
  const WORKED_RE = vm.runInNewContext(workedMatch[1]);
  const UPDATES_RE = vm.runInNewContext(updatesMatch[1]);
  assert.equal(WORKED_RE.test('Çalışma: 12sn'), true);
  assert.equal(WORKED_RE.test('Çalışma : 1sa 2dk 3sn'), true);
  assert.equal('Çalışma: 12sn 3 adım'.match(UPDATES_RE)?.[1], '3');
  assert.equal('Çalışma: 2dk 5sn 12 güncelleme'.match(UPDATES_RE)?.[1], '12');

  // 2. Runtime test: defaults.betaActivityTranslate === false, beta.translateBatch 60s timeout, dispose deletes __agyBetaAi
  const p = page(true);
  let env = null;
  const timeouts = [];
  let betaDisposeCalls = 0;
  p.context.setTimeout = (fn, ms) => { timeouts.push(ms); return 1; };
  p.context.location.pathname = '/c/conv-tr-1';
  p.context.__agyPanels = e => { env = e; return { dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.composerCascadeId = el => el?.cid || '';
  p.context.__agyNativeAdapter.fiber = el => (
    typeof el?.turnIdx === 'number'
      ? { memoizedProps: { container: { steps: [{ step: { case: 'userInput' }, metadata: { stepIndex: el.turnIdx * 10 } }] } }, return: null }
      : null
  );
  p.context.HU = m => m?.stepIndex;
  p.context.__agyInitialSettings = { enabled: true, language: 'tr', timing: true, responseBranch: false, turnMeta: false, composerQuota: true, composerQuotaWindow: 'both', contextRing: false, speedStats: false };

  let ringEl = null;
  const now = Date.now();
  const makeBox = extra => ({
    children: [], isConnected: true, firstChild: null, nextSibling: null, parentElement: null,
    textContent: '',
    attrs: new Map(),
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; },
    setAttribute(k, v) { this.attrs.set(k, String(v)); },
    removeAttribute(k) { this.attrs.delete(k); },
    closest: () => null,
    contains: () => false,
    querySelector: () => null,
    querySelectorAll: () => [],
    insertBefore(node) { node.isConnected = true; this.children.push(node); },
    remove() { this.isConnected = false; },
    ...extra
  });
  const card = makeBox({ cid: 'conv-tr-1' });
  const flexRow = makeBox({});
  const model = makeBox({
    textContent: 'Gemini 3 Pro',
    parentElement: flexRow,
    closest: sel => sel === '.surface-composer-card' ? card : null
  });
  card.querySelector = sel => sel === '[data-testid="model-selector-trigger"]' ? model : null;

  // Worked-for collapsible DOM in Turkish to verify WORKED_RE, UPDATES_RE, and Turkish duration formatting end-to-end
  const makeWorkedResp = (id, labelText, updateText, turnIdx) => {
    const labelSpan = makeBox({ textContent: labelText });
    const updateSpan = updateText ? makeBox({ textContent: updateText }) : null;
    const trigger = makeBox({
      textContent: updateText ? `${labelText} ${updateText}` : labelText,
      querySelectorAll: sel => sel === 'span' ? (updateSpan ? [labelSpan, updateSpan] : [labelSpan]) : []
    });
    const resp = makeBox({
      id,
      turnIdx,
      querySelector: sel => sel === '[data-testid="worked-for-collapsible"]' ? trigger : null,
      querySelectorAll: () => []
    });
    trigger.closest = sel => sel === '[data-testid="agent-response"]' ? resp : null;
    labelSpan.closest = sel => sel === '[data-testid="agent-response"]' ? resp : null;
    if (updateSpan) updateSpan.closest = sel => sel === '[data-testid="agent-response"]' ? resp : null;
    return { resp, trigger, labelSpan, updateSpan };
  };
  const r1 = makeWorkedResp('r1', 'Çalışma: 10sn', '3 adım', 0);
  const r2 = makeWorkedResp('r2', 'Çalışma: 5sn', '2 güncelleme', 1);
  const r3 = makeWorkedResp('r3', 'Çalışma: 1sn', '', 2);
  p.document.querySelectorAll = sel => {
    if (sel === '[data-testid="model-selector-trigger"]') return [model];
    if (sel === '[data-testid="agent-response"]') return [r1.resp, r2.resp, r3.resp];
    return [];
  };
  p.context.getComputedStyle = () => ({ display: 'flex' });
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useEffect: fn => { fn(); },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = ({ children }) => children;
  p.context.IC = ({ children }) => children;
  p.context.JC = ({ children, ...props }) => ({ type: 'div', props, children });
  p.context.KC = ({ children }) => children;
  p.context.Uy = 'button';
  p.context.dq = 'icon';
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(el) { if (mount.dataset?.agyPowertoolsRoot === 'ring') ringEl = el; },
        unmount() {}
      };
    }
  };
  p.context.__agyI18n = {
    t: s => s,
    uiText: (zh, en, lang) => {
      if (lang === 'tr') {
        if (zh === '用时') return 'Çalışma:';
        if (zh === '条进度') return en === 'update' ? 'adım' : 'güncelleme';
      }
      return en;
    }
  };
  p.context.__agyNativeAdapter.service = () => ({
    retrieveUserQuotaSummary: async () => ({
      response: {
        groups: [
          {
            displayName: 'Gemini Models',
            buckets: [
              { bucketId: 'gemini-5h', window: '5h', remainingFraction: 0.5, resetTimeMs: now + 4 * 3600_000 + 15 * 60_000 },
              { bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.8, resetTimeMs: now + 2 * 86400_000 + 3 * 3600_000 }
            ]
          },
          {
            displayName: 'Claude and GPT models',
            buckets: [
              { bucketId: 'claude-5h', window: '5h', remainingFraction: 0.9, resetTimeMs: now + 20 * 60_000 }
            ]
          }
        ]
      }
    })
  });
  let storedSettings = { enabled: true, language: 'tr', timing: true, responseBranch: false, turnMeta: false, composerQuota: true, composerQuotaWindow: 'both', contextRing: false, speedStats: false };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { ...storedSettings });
      } else if (req.method === 'settings.set') {
        storedSettings = { ...storedSettings, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, { ...storedSettings });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, {
          conversationId: 'conv-tr-1',
          turns: [
            { turnNumber: 1, stepIndexStart: 0, stepIndexEnd: 5, status: 'complete', completedAtIso: '2026-11-28T10:00:00Z', durationMs: 3723_000, toolCalls: [], requests: [] },
            { turnNumber: 2, stepIndexStart: 10, stepIndexEnd: 15, status: 'complete', completedAtIso: '2026-11-28T10:02:00Z', durationMs: 125_000, toolCalls: [], requests: [] },
            { turnNumber: 3, stepIndexStart: 20, stepIndexEnd: 25, status: 'complete', completedAtIso: '2026-11-28T10:03:00Z', durationMs: 9_000, toolCalls: [], requests: [] }
          ],
          requests: []
        });
      } else if (req.method === 'beta.ensureLoaded') {
        p.context.__agyBetaAi = {
          mountBetaAi: () => ({ sync() {}, dispose() { betaDisposeCalls++; } })
        };
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };

  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  // Verify default betaActivityTranslate is false
  assert.equal(env.options().betaActivityTranslate, false);
  assert.equal(p.context.__agyPowertools.settings.betaActivityTranslate, false);

  // Verify beta.translateBatch uses 60000ms timeout
  timeouts.length = 0;
  await env.request('beta.translateBatch', { reqId: 'tb-1', items: [{ key: 'k1', text: 'Run tests' }] });
  assert.ok(timeouts.includes(60000), `Expected 60000ms timeout for beta.translateBatch, got ${timeouts.join(',')}`);

  // Verify Turkish duration formatting & WORKED_RE/UPDATES_RE end-to-end
  assert.equal(r1.labelSpan.textContent, 'Çalışma: 1sa 2dk 3sn 3 güncelleme');
  assert.equal(r2.labelSpan.textContent, 'Çalışma: 2dk 5sn 2 güncelleme');
  assert.equal(r3.labelSpan.textContent, 'Çalışma: 9sn');

  // Verify Turkish compact reset countdown (g/sa/dk) in ComposerQuota popover
  const renderTree = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(renderTree);
    if (typeof node.type === 'function') return renderTree(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(renderTree) };
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };
  const quotaText = collectText(renderTree(ringEl));
  assert.match(quotaText, /4sa 1[45]dk/);
  assert.match(quotaText, /2g 3sa/);
  assert.match(quotaText, /20dk|19dk/);
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(quotaText), false);

  // Verify dispose() disposes Beta AI and deletes globalThis.__agyBetaAi
  await env.change({ betaThinkingTranslate: true });
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.ok(p.context.__agyBetaAi, 'Expected __agyBetaAi loaded before dispose');
  p.context.__agyPowertools.dispose();
  assert.equal(betaDisposeCalls, 1);
  assert.equal(p.context.__agyBetaAi, undefined, 'dispose() must delete globalThis.__agyBetaAi');
});

test('PR #149 cherry-picks: ContextDetails hover-linked segments + 2-color step cache split bar and SessionStatsDetails scoped SVG throughput sparkline', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-pr149';
  let lastRingEl = null;
  const flexParent = { children: [], style: {}, append() {}, insertBefore() {} };
  const card = { dataset: {}, querySelector: () => null };
  const model = {
    isConnected: true,
    parentElement: flexParent,
    nextSibling: null,
    closest: sel => (sel === '.surface-composer-card' ? card : null)
  };
  p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [model] : []);
  p.context.getComputedStyle = () => ({ display: 'flex' });

  const stateStores = new Map();
  let activeSlot = 'root';
  let hookIdx = 0;
  let idSeq = 0;
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    Fragment: 'fragment',
    useEffect() {},
    useId: () => `:r${++idSeq}:`,
    useRef: init => ({ current: init }),
    useState: init => {
      if (!stateStores.has(activeSlot)) stateStores.set(activeSlot, []);
      const arr = stateStores.get(activeSlot);
      const i = hookIdx++;
      if (!(i in arr)) arr[i] = typeof init === 'function' ? init() : init;
      return [arr[i], v => { arr[i] = typeof v === 'function' ? v(arr[i]) : v; }];
    },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = ({ children }) => ({ type: 'HC', props: {}, children });
  p.context.IC = ({ children }) => ({ type: 'IC', props: {}, children });
  p.context.JC = props => ({ type: 'JC', props, children: props.children || [] });
  p.context.Uy = props => ({ type: 'Uy', props, children: props.children || [] });
  p.context.k0 = props => ({ type: 'k0', props, children: props.children || [] });
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(tree) {
          if (mount.dataset?.agyPowertoolsRoot === 'ring') lastRingEl = tree;
        },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-pr149';

  const baseTs = Date.UTC(2026, 10, 28, 12, 0, 0);
  const requests = Array.from({ length: 18 }, (_, i) => ({
    id: `req-${i + 1}`,
    model: i % 2 === 0 ? 'Gemini 3.1 Pro' : 'Claude Sonnet 4.6',
    timestampMs: baseTs + i * 30_000,
    tps: i === 2 ? 0 : 40 + i * 3,
    inputTokens: i === 17 ? 4000 : 1000,
    cacheReadTokens: i === 17 ? 6000 : 9000,
    outputTokens: 300
  }));
  const sampleState = {
    conversationId: 'conv-pr149',
    modelName: 'Gemini 3.1 Pro',
    costUsd: 0.25,
    contextWindow: {
      usedTokens: 120000,
      maxTokens: 1000000,
      usedPercent: 12,
      inputTokens: 4000,
      cacheReadTokens: 16000,
      compactedPending: false,
      compactions: 0,
      categories: [
        { key: 'chat', label: 'Chat Messages', tokens: 80000, percent: 8 },
        { key: 'tools', label: 'Tools', tokens: 40000, percent: 4 },
        { key: 'free', label: '剩余空间', tokens: 880000, percent: 88 }
      ],
      models: []
    },
    telemetry: {
      turnCount: 4,
      stepCount: 18,
      totalTokens: 250000,
      requestCount: 18,
      errorCount: 0,
      toolCount: 7,
      tps: 68.5,
      peakTps: 91,
      latestTps: 91,
      cacheHitPercent: 90,
      inputTokens: 18000,
      cacheReadTokens: 162000,
      outputTokens: 5400,
      thinkingTokens: 1200,
      modelTimeMs: 4200,
      toolTimeMs: 1100,
      avgTtftMs: 260
    },
    progress: { status: 'complete', toolCount: 7, recentActivity: [], tasks: [] },
    turns: [{ turnNumber: 1, status: 'complete' }],
    requests,
    errors: []
  };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(sampleState)));
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 30));

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(expand) };
  };
  const findAll = (node, pred, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { for (const c of node) findAll(c, pred, acc); return acc; }
    if (pred(node)) acc.push(node);
    findAll(node.children, pred, acc);
    return acc;
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };
  const renderSlot = (slot, el) => {
    activeSlot = slot;
    hookIdx = 0;
    return expand(el);
  };

  assert.ok(lastRingEl);
  activeSlot = 'ring';
  hookIdx = 0;
  const ringTree = lastRingEl.type(lastRingEl.props);
  const ctxPopup = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-context-popup')[0];
  const statsPopup = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-stats-popup')[0];
  assert.ok(ctxPopup && statsPopup);
  const ctxDetailsEl = ctxPopup.children[0];
  const statsDetailsEl = statsPopup.children[0];
  assert.equal(typeof ctxDetailsEl.type, 'function');
  assert.equal(typeof statsDetailsEl.type, 'function');

  // 1. ContextDetails: hover-linked segments & rows + 2-color theme-var step cache split bar
  let ctxTree = renderSlot('ctx', ctxDetailsEl);
  const chatSeg = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-chat')[0];
  const toolsSeg = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-tools')[0];
  assert.ok(chatSeg && toolsSeg);
  assert.equal(chatSeg.props['data-active'], undefined);

  // Hover bar segment -> highlights matching segment & row, dims others
  chatSeg.props.onMouseEnter();
  ctxTree = renderSlot('ctx', ctxDetailsEl);
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-chat')[0].props['data-active'], 'true');
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-tools')[0].props['data-dimmed'], 'true');
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-chat')[0].props['data-active'], 'true');
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-tools')[0].props['data-dimmed'], 'true');

  // Hover legend row -> bidirectionally highlights its bar segment
  findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-tools')[0].props.onMouseEnter();
  ctxTree = renderSlot('ctx', ctxDetailsEl);
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-tools')[0].props['data-active'], 'true');
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-chat')[0].props['data-dimmed'], 'true');
  findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-row-tools')[0].props.onMouseLeave();
  ctxTree = renderSlot('ctx', ctxDetailsEl);
  assert.equal(findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-tools')[0].props['data-active'], undefined);

  // 2-color horizontal step input cache split bar (80% cached vs 20% new) using theme CSS vars
  const cacheBar = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-step-cache-bar')[0];
  const cachedSeg = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-step-cache-bar-cached')[0];
  const newSeg = findAll(ctxTree, n => n.props?.['data-testid'] === 'agy-step-cache-bar-new')[0];
  assert.ok(cacheBar && cachedSeg && newSeg);
  assert.equal(cachedSeg.props.style.width, '80.00%');
  assert.equal(newSeg.props.style.width, '20.00%');
  assert.match(cachedSeg.props.style.background, /^var\(--/);
  assert.match(newSeg.props.style.background, /^var\(--/);
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(collectText(ctxTree)), false);

  // 2. SessionStatsDetails: scoped SVG dual-line sparkline (speed + cache hit rate, capped at 14), theme vars only, interactive hover, full tok/s kept
  let statsTree = renderSlot('stats', statsDetailsEl);
  const sparkCard = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-throughput-sparkline')[0];
  const sparkSvg = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-svg')[0];
  const avgLine = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-avg-line')[0];
  const cacheLine = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-line')[0];
  const sparkLegend = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-legend')[0];
  assert.ok(sparkCard && sparkSvg && avgLine && cacheLine && sparkLegend);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-axis').length, 0);
  assert.equal(cacheLine.props.stroke, 'var(--success)');
  assert.ok(collectText(sparkLegend).includes('速度 (tok/s)') && collectText(sparkLegend).includes('缓存命中率 (%)'));

  const grad = findAll(sparkSvg, n => n.type === 'linearGradient')[0];
  const areaPath = findAll(sparkSvg, n => n.type === 'path' && String(n.props?.fill || '').startsWith('url(#'))[0];
  assert.ok(grad && areaPath);
  assert.match(grad.props.id, /^agy-spark-grad-r\d+$/);
  assert.equal(areaPath.props.fill, `url(#${grad.props.id})`);

  // Zero hardcoded raw hex colors inside sparkline
  const sparkJson = JSON.stringify(sparkCard);
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(sparkJson), false, `Sparkline must use theme CSS variables only, found hex in: ${sparkJson}`);

  // Default header shows last 14 count and full tok/s average
  const statsTextBefore = collectText(statsTree);
  assert.ok(statsTextBefore.includes('近 14 次'));
  assert.ok(statsTextBefore.includes('68.5 tok/s'));
  assert.ok(statsTextBefore.includes('91 tok/s'));
  assert.ok(statsTextBefore.includes('4 / 18'));
  assert.ok(statsTextBefore.includes('$0.25'));
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(statsTextBefore), false);

  // Pointer hover near left edge picks first point of the last-14 slice (request #5, tps = 40 + 4*3 = 52, cacheHit = 90%)
  sparkSvg.props.onMouseMove({
    clientX: 10,
    currentTarget: { getBoundingClientRect: () => ({ left: 10, width: 244 }) }
  });
  statsTree = renderSlot('stats', statsDetailsEl);
  const reqLabel = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-req')[0];
  const readout = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-readout')[0];
  const cacheReadout = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-readout')[0];
  const meta = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-meta')[0];
  const cacheDotLeft = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-dot')[0];
  assert.ok(reqLabel && readout && cacheReadout && meta && cacheDotLeft);
  assert.ok(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-crosshair')[0]);
  assert.ok(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-dot')[0]);
  assert.equal(collectText(reqLabel), '#5');
  assert.equal(collectText(readout), '52 tok/s');
  assert.equal(collectText(cacheReadout), '90%');
  assert.ok(collectText(meta).includes('Gemini 3.1 Pro'));
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(collectText(statsTree)), false);

  // Pointer hover near right edge picks last point (#18, tps = 91, cacheHit = 60% -> lower cy than 90%)
  findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-svg')[0].props.onMouseMove({
    clientX: 254,
    currentTarget: { getBoundingClientRect: () => ({ left: 10, width: 244 }) }
  });
  statsTree = renderSlot('stats', statsDetailsEl);
  assert.equal(collectText(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-req')[0]), '#18');
  assert.equal(collectText(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-readout')[0]), '91 tok/s');
  assert.equal(collectText(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-readout')[0]), '60%');
  const cacheDotRight = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-dot')[0];
  assert.ok(Number(cacheDotRight.props.cy) > Number(cacheDotLeft.props.cy));

  // Mouse leave clears crosshair & hover readout
  findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-svg')[0].props.onMouseLeave();
  statsTree = renderSlot('stats', statsDetailsEl);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-crosshair').length, 0);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-dot').length, 0);

  // Graceful single-series fallback when requests lack cache hit metrics
  const noCacheState = {
    ...sampleState,
    conversationId: 'conv-nocache',
    requests: requests.map(r => ({ id: r.id, model: r.model, timestampMs: r.timestampMs, tps: r.tps, outputTokens: r.outputTokens }))
  };
  statsTree = renderSlot('stats', { ...statsDetailsEl, props: { data: noCacheState } });
  assert.ok(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-throughput-sparkline')[0]);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-line').length, 0);
  assert.equal(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-cache-axis').length, 0);

  p.context.__agyPowertools.dispose();
});

test('Issue #135 long paste auto-attaches unique .txt files with strict safety guards and rejection recovery, and env exposes detectProxies', async () => {
  const setup = (initialSettings = {}, { attachImpl, existingAttachments = () => [], supportedMimeTypes, sshRemote = null, execCommandImpl, pasteError, pasteFileMaxBytes } = {}) => {
    const p = page(true);
    let env = null;
    const hostCalls = [];
    const attachedBatches = [];
    const dispatchedEvents = [];
    const execCalls = [];
    const pasteCalls = [];
    const fileReferences = [];
    let pasteRead;
    p.document.execCommand = (cmd, ui, val) => {
      execCalls.push({ cmd, ui, val });
      return typeof execCommandImpl === 'function' ? execCommandImpl(cmd, ui, val) : true;
    };
    p.context.File = File;
    p.context.Blob = Blob;
    p.context.TextEncoder = TextEncoder;
    if (pasteFileMaxBytes !== undefined) p.context.__agyPasteFileMaxBytes = pasteFileMaxBytes;
    p.context.FileReader = class {
      readAsDataURL(blob) {
        pasteRead = blob.arrayBuffer().then(bytes => {
          this.result = `data:application/octet-stream;base64,${Buffer.from(bytes).toString('base64')}`;
          this.onload();
        });
      }
    };
    if (sshRemote) p.context.sshRemote = sshRemote;
    const composerEditable = {
      nodeType: 1,
      isConnected: true,
      focused: false,
      focus() { this.focused = true; },
      dispatchEvent(evt) { dispatchedEvents.push(evt); return true; },
      closest(sel) {
        if (sel.includes('[contenteditable="true"]')) return composerEditable;
        if (sel.includes('.surface-composer-card') || sel.includes('agent-input-box')) return { className: 'surface-composer-card' };
        return null;
      }
    };
    const box = {
      supportedMimeTypes,
      getMediaAttachments: () => existingAttachments(),
      attachFiles: files => {
        attachedBatches.push(files);
        if (typeof attachImpl === 'function') return attachImpl(files);
        return Promise.resolve();
      }
    };
    const lexicalEditor = { focused: false, focus() { this.focused = true; } };
    p.context.__agyNativeAdapter.findComposer = el => (el === composerEditable ? { box, editor: lexicalEditor } : null);
    p.context.__agyNativeAdapter.canAttachMention = el => el === composerEditable;
    p.context.__agyNativeAdapter.attachFileToComposer = async (file, el) => {
      assert.equal(el, composerEditable);
      fileReferences.push(file);
    };
    p.context.__agyPanels = value => { env = value; return { dispose() {} }; };
    p.context.__agyNativeAdapter.installPage = () => true;
    p.context.__agyInitialSettings = { enabled: true, pasteCollapse: true, pasteCollapseThreshold: 2000, ...initialSettings };
    p.context.__agyPowertoolsHost = raw => {
      const req = JSON.parse(raw);
      hostCalls.push(req);
      queueMicrotask(() => {
        if (req.method === 'settings.get') {
          p.context.__agyPowertoolsReceive?.(req.id, p.context.__agyInitialSettings);
        } else if (req.method === 'proxy.detect') {
          p.context.__agyPowertoolsReceive?.(req.id, { ok: true, candidates: [], recommended: null });
        } else {
          p.context.__agyPowertoolsReceive?.(req.id, { ok: true });
        }
      });
    };
    p.context.__agyPowertoolsPasteHost = raw => {
      const req = JSON.parse(raw);
      pasteCalls.push(req);
      queueMicrotask(() => p.context.__agyPowertoolsReceive?.(req.id, pasteError
        ? { error: pasteError }
        : { mode: 'mention', kind: 'file', uri: 'file:///test/pasted.txt', path: '/test/pasted.txt', name: 'pasted.txt' }));
    };
    vm.runInContext(source, p.context);
    const firePaste = ({ target = composerEditable, text = '', files = [], items = [], defaultPrevented = false } = {}) => {
      const evt = {
        target,
        defaultPrevented,
        prevented: false,
        stopped: false,
        clipboardData: {
          files,
          items,
          getData: type => (type === 'text/plain' ? text : '')
        },
        preventDefault() { this.prevented = true; this.defaultPrevented = true; },
        stopImmediatePropagation() { this.stopped = true; }
      };
      for (const cb of p.callbacks.get('paste') || []) cb(evt);
      return evt;
    };
    const settlePaste = async () => {
      await pasteRead;
      await new Promise(resolve => setImmediate(resolve));
    };
    return { p, env, hostCalls, attachedBatches, dispatchedEvents, execCalls, pasteCalls, fileReferences, composerEditable, lexicalEditor, firePaste, settlePaste };
  };

  // 1. env.detectProxies calls proxy.detect RPC
  {
    const s = setup();
    const res = await s.env.detectProxies();
    assert.equal(res.ok, true);
    assert.ok(s.hostCalls.some(c => c.method === 'proxy.detect'));
    s.p.context.__agyPowertools.dispose();
  }

  // 2. pasteCollapse: false is a strict zero-op
  {
    const s = setup({ pasteCollapse: false });
    const evt = s.firePaste({ text: 'a'.repeat(5000) });
    assert.equal(evt.prevented, false);
    assert.equal(evt.stopped, false);
    assert.equal(s.attachedBatches.length, 0);
    s.p.context.__agyPowertools.dispose();
  }

  // 3. Below threshold (1999 < 2000) passes through untouched
  {
    const s = setup({ pasteCollapse: true, pasteCollapseThreshold: 2000 });
    const evt = s.firePaste({ text: 'b'.repeat(1999) });
    assert.equal(evt.prevented, false);
    assert.equal(s.attachedBatches.length, 0);
    s.p.context.__agyPowertools.dispose();
  }

  // 4. >= threshold attaches pasted-1.txt and avoids collision with existing pasted-1.txt -> pasted-2.txt
  {
    const currentMedia = [];
    const s = setup({ pasteCollapse: true, pasteCollapseThreshold: 2000 }, { existingAttachments: () => currentMedia });
    const longText1 = 'x'.repeat(2000);
    const evt1 = s.firePaste({ text: longText1 });
    assert.equal(evt1.prevented, true);
    assert.equal(evt1.stopped, true);
    assert.equal(s.attachedBatches.length, 1);
    assert.equal(s.attachedBatches[0][0].name, 'pasted-1.txt');
    assert.equal(s.attachedBatches[0][0].type, 'text/plain');
    assert.equal(await s.attachedBatches[0][0].text(), longText1);

    currentMedia.push({ description: 'pasted-1.txt' });
    const longText2 = 'y'.repeat(2500);
    const evt2 = s.firePaste({ text: longText2 });
    assert.equal(evt2.prevented, true);
    assert.equal(s.attachedBatches.length, 2);
    assert.equal(s.attachedBatches[1][0].name, 'pasted-2.txt');
    assert.equal(await s.attachedBatches[1][0].text(), longText2);
    s.p.context.__agyPowertools.dispose();
  }

  // 5. Oversized UTF-8 text becomes a file reference without entering the editor.
  {
    const s = setup({ pasteCollapse: true, pasteCollapseThreshold: 2000 }, { pasteFileMaxBytes: 32 * 1024 * 1024 });
    const hugeUtf8 = '0123456789abcdef\r\n'.repeat(200_000) + '日志'.repeat(546_667) + 'end';
    assert.equal(Buffer.byteLength(hugeUtf8), 6_880_005);
    const evt = s.firePaste({ text: hugeUtf8 });
    assert.equal(evt.prevented, true);
    assert.equal(evt.stopped, true);
    await s.settlePaste();
    assert.equal(s.pasteCalls.length, 1);
    assert.equal(s.pasteCalls[0].method, 'file.savePastedText');
    assert.equal(Buffer.from(s.pasteCalls[0].base64, 'base64').toString('utf8'), hugeUtf8);
    assert.equal(s.fileReferences.length, 1);
    assert.equal(s.fileReferences[0].uri, 'file:///test/pasted.txt');
    assert.equal(s.attachedBatches.length, 0);
    assert.equal(s.execCalls.length, 0);
    assert.equal(s.dispatchedEvents.length, 0);
    s.p.context.__agyPowertools.dispose();
  }

  for (const { text, sshRemote, pasteError, detached, expectedCalls } of [
    { text: 'x'.repeat(32 * 1024 * 1024 + 1), expectedCalls: 0 },
    { text: '日志'.repeat(180_000), sshRemote: { kind: 'ssh' }, expectedCalls: 0 },
    { text: '日志'.repeat(180_000), pasteError: 'disk full', expectedCalls: 1 },
    { text: '日志'.repeat(180_000), detached: true, expectedCalls: 1 }
  ]) {
    const s = setup({}, { pasteError, sshRemote });
    const evt = s.firePaste({ text });
    if (detached) s.composerEditable.isConnected = false;
    assert.equal(evt.prevented, true);
    assert.equal(evt.stopped, true);
    await s.settlePaste();
    assert.equal(s.pasteCalls.length, expectedCalls);
    assert.equal(s.fileReferences.length, 0);
    assert.equal(s.attachedBatches.length, 0);
    assert.equal(s.execCalls.length, 0);
    assert.equal(s.dispatchedEvents.length, 0);
    s.p.context.__agyPowertools.dispose();
  }

  // 6. >= 5 existing attachments falls back to native paste
  {
    const fiveMedia = Array.from({ length: 5 }, (_, i) => ({ description: `file-${i}.png` }));
    const s = setup({ pasteCollapse: true, pasteCollapseThreshold: 2000 }, { existingAttachments: () => fiveMedia });
    const evt = s.firePaste({ text: 'z'.repeat(3000) });
    assert.equal(evt.prevented, false);
    assert.equal(s.attachedBatches.length, 0);
    s.p.context.__agyPowertools.dispose();
  }

  // 7. Clipboard image/file passthrough (both clipboardData.files and clipboardData.items kind==='file')
  {
    const s = setup({ pasteCollapse: true, pasteCollapseThreshold: 2000 });
    const evtFiles = s.firePaste({ text: 'i'.repeat(3000), files: [new File(['png'], 'shot.png', { type: 'image/png' })] });
    assert.equal(evtFiles.prevented, false);
    const evtItems = s.firePaste({ text: 'i'.repeat(3000), items: [{ kind: 'file', type: 'image/png' }] });
    assert.equal(evtItems.prevented, false);
    assert.equal(s.attachedBatches.length, 0);
    s.p.context.__agyPowertools.dispose();
  }

  // 8. Non-composer targets (Settings input, Monaco, terminal, non-composer contenteditable) pass through untouched
  {
    const s = setup({ pasteCollapse: true, pasteCollapseThreshold: 2000 });
    const nonComposerTargets = [
      { nodeType: 1, closest: sel => (sel.includes('input') ? {} : null) },
      { nodeType: 1, closest: sel => (sel.includes('.monaco-editor') ? {} : null) },
      { nodeType: 1, closest: sel => (sel.includes('.xterm') ? {} : null) },
      { nodeType: 1, closest: sel => (sel.includes('[data-agy-powertools-root]') ? {} : null) },
      { nodeType: 1, closest: sel => (sel.includes('[contenteditable="true"]') ? { closest: () => null } : null) }
    ];
    for (const target of nonComposerTargets) {
      const evt = s.firePaste({ target, text: 'n'.repeat(3000) });
      assert.equal(evt.prevented, false);
    }
    assert.equal(s.attachedBatches.length, 0);
    s.p.context.__agyPowertools.dispose();
  }

  // 9. SSH remote window or supportedMimeTypes rejecting text/plain falls back to native paste
  {
    const sshSetup = setup({ pasteCollapse: true, pasteCollapseThreshold: 2000 }, { sshRemote: { kind: 'ssh' } });
    assert.equal(sshSetup.firePaste({ text: 'r'.repeat(3000) }).prevented, false);
    assert.equal(sshSetup.attachedBatches.length, 0);
    sshSetup.p.context.__agyPowertools.dispose();

    const noTextMime = setup({ pasteCollapse: true, pasteCollapseThreshold: 2000 }, { supportedMimeTypes: new Map([['text/plain', false]]) });
    assert.equal(noTextMime.firePaste({ text: 'm'.repeat(3000) }).prevented, false);
    assert.equal(noTextMime.attachedBatches.length, 0);
    noTextMime.p.context.__agyPowertools.dispose();
  }

  // 10. attachFiles rejection recovers full pasted text via execCommand, and via beforeinput fallback when execCommand returns false
  {
    const textBody = 'recover-me-'.repeat(220);
    const s1 = setup(
      { pasteCollapse: true, pasteCollapseThreshold: 2000 },
      { attachImpl: () => Promise.reject(new Error('upload failed')), execCommandImpl: () => true }
    );
    const evt1 = s1.firePaste({ text: textBody });
    assert.equal(evt1.prevented, true);
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));
    assert.equal(s1.execCalls.length, 1);
    assert.equal(s1.execCalls[0].cmd, 'insertText');
    assert.equal(s1.execCalls[0].val, textBody);
    s1.p.context.__agyPowertools.dispose();

    const s2 = setup(
      { pasteCollapse: true, pasteCollapseThreshold: 2000 },
      { attachImpl: () => Promise.reject(new Error('upload failed')), execCommandImpl: () => false }
    );
    const evt2 = s2.firePaste({ text: textBody });
    assert.equal(evt2.prevented, true);
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));
    assert.equal(s2.dispatchedEvents.length, 1);
    assert.equal(s2.dispatchedEvents[0].type, 'beforeinput');
    assert.equal(s2.dispatchedEvents[0].inputType, 'insertText');
    assert.equal(s2.dispatchedEvents[0].data, textBody);
    s2.p.context.__agyPowertools.dispose();
  }
});

test('v2.18.0 native-host RPCs wire 4-protocol providers and full External Subagent RPCs cleanly without SIWC', async () => {
  const { mkdtempSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { startNativeIntegration } = await import('../lib/native-host.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'agy-subagent-rpc-'));
  const portFile = join(dir, 'DevToolsActivePort');
  writeFileSync(portFile, '19222\n/devtools/browser/test\n');
  const fetchBefore = globalThis.fetch;
  globalThis.fetch = async url => {
    if (String(url).includes('/json/list')) {
      return {
        ok: true,
        json: async () => [{
          id: 'win-w2',
          type: 'page',
          title: 'Antigravity',
          url: 'https://127.0.0.1:45123/c/conv-w2',
          webSocketDebuggerUrl: 'ws://127.0.0.1:19222/devtools/page/win-w2'
        }]
      };
    }
    throw new Error(`unexpected fetch: ${url}`);
  };

  let onEventHandler = null;
  const replies = new Map();
  let seq = 1;
  let lastListModelsArgs = null;
  let lastTestConnArgs = null;
  const extCalls = [];
  let releasePendingTurn = null;

  const mockExternalAgent = {
    async listWorkers(opts) {
      extCalls.push({ method: 'listWorkers', opts });
      return { ok: true, enabled: true, settings: {}, codex: { available: false, version: '', source: '', path: '', defaultModel: '', defaultEffort: '', models: [] }, providers: [], activeWorkers: [], recentWorkers: [] };
    },
    getWorkerStatus(opts) {
      extCalls.push({ method: 'getWorkerStatus', opts });
      return { ok: true, active: [], recent: [] };
    },
    getSessionDetail(opts) {
      extCalls.push({ method: 'getSessionDetail', opts });
      return { ok: true, session: { sessionId: opts.sessionId, role: 'Reviewer', turns: [] } };
    },
    continueWorker(opts) {
      extCalls.push({ method: 'continueWorker', opts });
      if (opts.prompt === 'long-turn') {
        return new Promise(resolve => { releasePendingTurn = () => resolve({ ok: true, sessionId: opts.sessionId }); });
      }
      if (opts.prompt === 'reject-bg') {
        return new Promise((_, reject) => {
          setTimeout(() => reject(new Error('background failure')), 35);
        });
      }
      return Promise.resolve({ ok: true, sessionId: opts.sessionId, status: 'completed' });
    },
    abortWorker(opts) {
      extCalls.push({ method: 'abortWorker', opts });
      return { ok: true, sessionId: opts.sessionId, signaled: true };
    },
    clearRecentWorkers() {
      extCalls.push({ method: 'clearRecentWorkers' });
      return { ok: true, cleared: 2 };
    },
    deleteSession(opts) {
      extCalls.push({ method: 'deleteSession', opts });
      return { ok: true, deleted: true, sessionId: opts.sessionId };
    }
  };

  let stop;
  try {
    stop = startNativeIntegration({
      parseSessionData: () => ({ conversationId: 'conv-w2', requests: [], turns: [], contextWindow: {}, telemetry: {} }),
      portFile,
      dataDir: dir,
      wsl: false,
      onStatus() {},
      discover: async () => [],
      externalAgent: mockExternalAgent,
      aiProvider: {
        async listModels(args) {
          lastListModelsArgs = args;
          return { ok: true, models: ['gpt-6.2-astra', 'gpt-5-mini'] };
        },
        async testConnection(args) {
          lastTestConnArgs = args;
          return { ok: true, latencyMs: 65, model: args.model || 'gpt-6.2-astra' };
        }
      },
      connect: async () => ({
        socket: { addEventListener() {}, close() {} },
        onEvent(fn) { onEventHandler = fn; },
        async send(method, params = {}) {
          if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'f-w2' } } };
          if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 's-w2' };
          if (method === 'Runtime.evaluate') {
            const expr = String(params.expression || '');
            if (expr.includes('navigator.userAgent')) return { result: { value: { ua: 'Antigravity/2.36.0', isHub: true, sshKind: '', sshHost: '', title: 'Antigravity' } } };
            const m = expr.match(/globalThis\.__agyPowertoolsReceive\?\.\((\d+),([\s\S]+)\)$/);
            if (m) replies.set(Number(m[1]), JSON.parse(m[2]));
          }
          return { result: { value: true } };
        }
      })
    });

    await stop.ready;
    await onEventHandler({
      method: 'Runtime.executionContextCreated',
      params: { context: { id: 77, origin: 'https://127.0.0.1:45123', auxData: { isDefault: true, frameId: 'f-w2' } } }
    });
    const rpc = async (method, payload = {}) => {
      const id = seq++;
      await onEventHandler({
        method: 'Runtime.bindingCalled',
        params: { name: '__agyPowertoolsHost', executionContextId: 77, payload: JSON.stringify({ id, method, ...payload }) }
      });
      return replies.get(id);
    };

    // 1. SIWC RPCs are completely removed
    const siwcRemoved = await rpc('ai.siwc.start', { name: 'ChatGPT' });
    assert.ok(siwcRemoved.error);

    // 2. Clean 4-protocol provider save, list models, test connection
    const saved = await rpc('beta.providerSave', {
      provider: { name: 'My Relay', protocol: 'openai-responses', baseUrl: 'https://relay.example.com/v1', apiKey: 'sk-relay-secret-999', models: ['gpt-6.2-astra'] }
    });
    assert.equal(saved.ok, true);
    const pid = saved.provider.id;
    const modelsRes = await rpc('beta.aiListModels', { providerId: pid });
    assert.equal(modelsRes.ok, true);
    assert.equal(lastListModelsArgs.protocol, 'openai-responses');
    assert.equal(lastListModelsArgs.apiKey, 'sk-relay-secret-999');
    const testRes = await rpc('beta.aiTest', { providerId: pid, model: 'gpt-6.2-astra' });
    assert.equal(testRes.ok, true);
    assert.equal(lastTestConnArgs.model, 'gpt-6.2-astra');

    // 3. All 7 External Subagent RPCs work cleanly (including forceCodexCatalog forwarding, non-blocking long-turn send & safe background rejection catch)
    const workersList = await rpc('external.workers.list');
    assert.equal(workersList.ok, true);
    const workersListForced = await rpc('external.workers.list', { forceCodexCatalog: true });
    assert.equal(workersListForced.ok, true);
    assert.deepEqual(extCalls[0].opts, { forceCodexCatalog: false });
    assert.deepEqual(extCalls[1].opts, { forceCodexCatalog: true });
    const workerStatus = await rpc('external.workers.status', { sessionId: 'sub_1' });
    assert.equal(workerStatus.ok, true);
    const workerDetail = await rpc('external.workers.detail', { sessionId: 'sub_1' });
    assert.equal(workerDetail.ok, true);
    assert.equal(workerDetail.session.sessionId, 'sub_1');
    const workerSendFast = await rpc('external.workers.send', { sessionId: 'sub_1', prompt: 'quick check' });
    assert.equal(workerSendFast.ok, true);
    assert.equal(workerSendFast.started, true);
    const workerSendLong = await rpc('external.workers.send', { sessionId: 'sub_1', prompt: 'long-turn' });
    assert.equal(workerSendLong.ok, true);
    assert.equal(workerSendLong.started, true);
    releasePendingTurn?.();
    const workerSendBgReject = await rpc('external.workers.send', { sessionId: 'sub_1', prompt: 'reject-bg' });
    assert.equal(workerSendBgReject.ok, true);
    await new Promise(r => setTimeout(r, 60));
    const workerAbort = await rpc('external.workers.abort', { sessionId: 'sub_1' });
    assert.equal(workerAbort.ok, true);
    const workerClear = await rpc('external.workers.clear');
    assert.equal(workerClear.ok, true);
    assert.equal(workerClear.cleared, 2);
    const workerDelete = await rpc('external.workers.delete', { sessionId: 'sub_1' });
    assert.equal(workerDelete.ok, true);
    assert.equal(workerDelete.deleted, true);

    assert.deepEqual(
      extCalls.map(c => c.method),
      ['listWorkers', 'listWorkers', 'getWorkerStatus', 'getSessionDetail', 'continueWorker', 'continueWorker', 'continueWorker', 'abortWorker', 'clearRecentWorkers', 'deleteSession']
    );

    // 4. Deleting provider clears dangling externalWorkerTarget
    await rpc('settings.set', { settings: { externalWorkerTarget: `${pid}::gpt-6.2-astra` } });
    const delRes = await rpc('beta.providerDelete', { providerId: pid });
    assert.equal(delRes.ok, true);
    assert.equal(delRes.settings.externalWorkerTarget, '');
    assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(JSON.stringify({ workersList, workerDetail, workerSendFast, workerAbort, workerClear, workerDelete })), false);
  } finally {
    await stop?.();
    globalThis.fetch = fetchBefore;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('v2.18.0 native-ui env exposes External Subagents RPC & navigation helpers with expected defaults and timeouts', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-origin-42';
  const hostCalls = [];
  const timeouts = [];
  const navigated = [];
  let env = null;
  p.context.setTimeout = (_fn, ms) => { timeouts.push(ms); return timeouts.length; };
  p.context.clearTimeout = () => {};
  const fakeNativeMd = function c4() { return null; };
  const fakeNativeK0 = function k0() { return null; };
  p.context.__agyNativeBindings = { markdown: fakeNativeMd, k0: fakeNativeK0 };
  p.context.__agyPanels = value => { env = value; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.router = () => ({ navigate: async arg => { navigated.push(arg); } });
  let storedSettings = { enabled: true, language: 'zh-CN' };
  p.context.__agyInitialSettings = { ...storedSettings };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    hostCalls.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, storedSettings);
      else if (req.method === 'settings.set') {
        storedSettings = { ...storedSettings, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, storedSettings);
      }
      else p.context.__agyPowertoolsReceive(req.id, { ok: true });
    });
  };
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  assert.equal(env.options().externalSubagents, false);
  assert.equal(env.options().externalWorkerTarget, '');
  assert.equal(env.options().externalWorkerEffort, '');
  assert.equal(env.options().externalCodexEffort, '');
  assert.equal(env.options().externalPermission, 'read-only');
  assert.equal(env.startSiwcLogin, undefined);
  assert.equal(env.pollSiwcLogin, undefined);
  assert.equal(env.cancelSiwcLogin, undefined);
  assert.equal(env.logoutSiwc, undefined);

  const startIdx = hostCalls.length;
  timeouts.length = 0;
  await env.listExternalWorkers();
  await env.listExternalWorkers({ forceCodexCatalog: true });
  await env.getExternalWorkerStatus({ sessionId: 'sub_1' });
  await env.getExternalWorkerDetail('sub_1');
  await env.sendExternalWorkerMessage('sub_1', 'please run tests');
  await env.abortExternalWorker('sub_1');
  await env.clearExternalWorkers();
  await env.deleteExternalWorker('sub_1');

  const calls = hostCalls.slice(startIdx);
  assert.deepEqual(calls.map(c => c.method), [
    'external.workers.list',
    'external.workers.list',
    'external.workers.status',
    'external.workers.detail',
    'external.workers.send',
    'external.workers.abort',
    'external.workers.clear',
    'external.workers.delete'
  ]);
  assert.equal(calls[0].forceCodexCatalog, false);
  assert.equal(calls[1].forceCodexCatalog, true);
  assert.equal(calls[2].sessionId, 'sub_1');
  assert.equal(calls[3].sessionId, 'sub_1');
  assert.equal(calls[4].sessionId, 'sub_1');
  assert.equal(calls[4].prompt, 'please run tests');
  assert.equal(calls[5].sessionId, 'sub_1');
  assert.equal(calls[7].sessionId, 'sub_1');
  assert.deepEqual(timeouts.slice(0, 8), [15000, 15000, 10000, 10000, 15000, 10000, 10000, 10000]);

  // Native bindings pass-through to __agyPanels (markdown & k0)
  assert.equal(env.bindings?.markdown, fakeNativeMd);
  assert.equal(env.bindings?.k0, fakeNativeK0);

  // Default openExternalSubagent opens in docked aux pane WITHOUT navigating away from /c/conv-origin-42
  await env.change({ externalSubagents: true });
  env.openExternalSubagent('sub_99');
  assert.equal(navigated.length, 0, 'Default openExternalSubagent must stay on current conversation');
  assert.equal(env.activeAuxSubagent(), 'sub_99');
  assert.equal(env.externalReturnPath(), '/c/conv-origin-42');
  assert.equal(env.consumeRequestedExternalSubagent(), '');
  env.closeExternalSubagent();
  assert.equal(env.activeAuxSubagent(), '');

  // Full-screen expansion & dock-back round-trip
  env.openExternalSubagent('sub_99');
  env.expandExternalSubagentFullscreen('sub_99');
  assert.equal(navigated.at(-1)?.to, '/powertools');
  assert.equal(env.activeAuxSubagent(), '');
  assert.equal(env.externalReturnPath(), '/c/conv-origin-42');
  assert.equal(env.consumeRequestedExternalSubagent(), 'sub_99');
  assert.equal(env.consumeRequestedExternalSubagent(), '');

  // Docking back navigates to /c/conv-origin-42 and restores activeAuxSubagent
  env.dockExternalSubagent('sub_99');
  assert.equal(navigated.at(-1)?.to, '/c/conv-origin-42');
  assert.equal(env.activeAuxSubagent(), 'sub_99');

  // Explicit { fullscreen: true } & returnFromPowertools
  env.openExternalSubagent('sub_101', { fullscreen: true });
  assert.equal(navigated.at(-1)?.to, '/powertools');
  assert.equal(env.consumeRequestedExternalSubagent(), 'sub_101');
  env.returnFromPowertools();
  assert.equal(navigated.at(-1)?.to, '/c/conv-origin-42');
  assert.equal(env.externalReturnPath(), '');
  p.context.__agyPowertools.dispose();
});

test('overview mounts OverviewExternalWorkers between progress and overviewQuota only when externalSubagents is enabled', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-ov-ext';
  let insertCount = 0;
  let env = null;
  let floating = true;
  const makeNode = (className = '') => {
    const attrs = new Map(), css = new Map();
    return {
      isConnected: true, className, dataset: {}, children: [],
      contains(node) { return this === node || this.children.some(child => child.contains?.(node)); },
      setAttribute: (key, value) => attrs.set(key, value),
      hasAttribute: key => attrs.has(key),
      removeAttribute: key => attrs.delete(key),
      style: { setProperty: (k, v) => css.set(k, v), getPropertyValue: k => css.get(k), removeProperty: k => css.delete(k) },
      insertBefore(node, before) {
        insertCount++;
        if (node.parentElement) node.remove();
        assert.ok(!before || this.children.includes(before), 'reference node must share the parent');
        this.children.splice(before ? this.children.indexOf(before) : this.children.length, 0, node);
        node.parentElement = this;
        node.isConnected = true;
        const sync = () => this.children.forEach((child, i) => { child.nextSibling = this.children[i + 1] || null; });
        node.remove = () => {
          this.children.splice(this.children.indexOf(node), 1);
          node.isConnected = false;
          node.parentElement = null;
          sync();
        };
        sync();
      }
    };
  };
  const overview = makeNode('flex flex-col');
  const toolbar = makeNode(), trigger = makeNode(), row = makeNode(), sash = makeNode();
  let nativeRows = [row];
  const triggerWrap = makeNode();
  const body = makeNode('overflow-y-auto');
  const intermediate = makeNode('flex flex-col');
  overview.insertBefore(toolbar, null);
  toolbar.insertBefore(trigger, null);
  overview.insertBefore(sash, null);
  overview.insertBefore(row, null);
  overview.querySelector = sel => sel === '[data-testid="overview-panel-customize-trigger"]' ? trigger : null;
  overview.querySelectorAll = sel => sel.includes('overview-panel-row-') ? nativeRows : [];
  overview.getBoundingClientRect = () => ({ top: 93 });
  overview.closest = sel => floating && sel.includes('overview-panel-host-overlay') ? overview : null;
  let observerCb = null;
  let scheduled = null;
  p.context.MutationObserver = class {
    constructor(cb) { observerCb = cb; }
    observe() {}
    disconnect() {}
  };
  p.context.setTimeout = cb => { scheduled = cb; return 1; };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = value => {
    env = value;
    return { Page: () => null, Sidebar: () => null, Progress: () => null, OverviewQuota: () => null, OverviewExternalWorkers: () => null, dispose() {} };
  };
  let currentSettings = { enabled: true, progress: true, overviewQuota: true, externalSubagents: true };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'settings.get') {
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, currentSettings));
      return;
    }
    if (req.method === 'settings.set') {
      currentSettings = { ...currentSettings, ...req.settings };
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, currentSettings));
      return;
    }
    if (req.method === 'state') {
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, { conversationId: 'conv-ov-ext', turns: [], requests: [], progress: { status: 'complete', tasks: [] } }));
      return;
    }
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, {}));
  };
  p.document.querySelector = sel => sel === '[data-testid="overview-panel"]' ? overview : null;
  p.context.__agyInitialSettings = currentSettings;
  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  const kinds = node => node.children.map(c => c.dataset.agyPowertoolsRoot).filter(Boolean);
  const all = ['progress', 'overview-external-workers', 'overview-quota'];
  assert.deepEqual(kinds(overview), all);
  const pin = toolbar.children[0];
  assert.deepEqual(toolbar.children, [pin, trigger]);
  assert.deepEqual(kinds(toolbar), ['overview-pin']);
  assert.ok(overview.hasAttribute('data-agy-ov-scroll'));
  assert.ok(toolbar.hasAttribute('data-agy-ov-toolbar'));
  assert.equal(sash.hasAttribute('data-agy-ov-toolbar'), false);
  assert.ok(overview.hasAttribute('data-agy-ov-floating'));
  assert.equal(overview.style.getPropertyValue('--pt-ov-top'), '93px');
  const css = p.nodes.find(el => el.dataset?.agyDensityStyle === '')?.textContent || '';
  assert.match(css, /data-agy-ov-scroll[^}]*flex:1 1 auto;min-height:0[^;]*;overflow-y:auto[^;]*;overscroll-behavior:contain/);
  assert.match(css, /max-block-size:calc\(100vh - var\(--pt-ov-top,72px\) - 16px\)/);
  floating = false;
  overview.insertBefore(intermediate, null);
  intermediate.insertBefore(body, null);
  body.insertBefore(row, null);
  body.scrollHeight = body.clientHeight = 120;
  const remount = () => {
    observerCb?.([{ target: { closest: () => null } }]);
    scheduled?.();
  };
  toolbar.insertBefore(triggerWrap, null);
  triggerWrap.insertBefore(trigger, null);
  remount();
  assert.ok(toolbar.hasAttribute('data-agy-ov-toolbar') === false, 'separate scroll body leaves toolbar outside scroll');
  assert.deepEqual(kinds(triggerWrap), ['overview-pin']);
  row.remove();
  nativeRows = [];
  remount();
  assert.deepEqual(kinds(body), all, 'empty native body remains the scroll host');
  assert.ok(body.hasAttribute('data-agy-ov-native-scroll'));
  body.remove();
  remount();
  assert.ok(toolbar.hasAttribute('data-agy-ov-toolbar'), 'outer toolbar is sticky despite nested trigger');
  assert.equal(triggerWrap.hasAttribute('data-agy-ov-toolbar'), false);
  assert.deepEqual(kinds(triggerWrap), ['overview-pin']);
  intermediate.insertBefore(body, null);
  body.insertBefore(row, body.children[0]);
  nativeRows = [row];
  remount();
  assert.deepEqual(kinds(body), all);
  assert.equal(body.children[0], row);
  assert.deepEqual(kinds(overview), []);
  assert.deepEqual(toolbar.children, [triggerWrap]);
  assert.equal(overview.hasAttribute('data-agy-ov-floating'), false);
  assert.equal(overview.hasAttribute('data-agy-ov-scroll'), false);
  assert.ok(intermediate.hasAttribute('data-agy-ov-flex'));
  assert.ok(body.hasAttribute('data-agy-ov-native-scroll'));
  const stableCount = insertCount;
  for (let i = 0; i < 4; i++) remount();
  assert.equal(insertCount, stableCount, 'Repeated mount cycles must cause zero insertBefore ping-pong');

  // Turning externalSubagents off unmounts overview-external-workers cleanly
  await env.change({ externalSubagents: false });
  assert.deepEqual(kinds(body), ['progress', 'overview-quota']);
  await env.change({ externalSubagents: true });
  assert.deepEqual(kinds(body), all);
  p.context.__agyPowertools.dispose();
  assert.deepEqual(body.children, [row]);
  assert.deepEqual(toolbar.children, [triggerWrap]);
  assert.deepEqual(triggerWrap.children, [trigger]);
  assert.equal(body.hasAttribute('data-agy-ov-native-scroll'), false);
});

test('docked aux pane split mounts inside aux-pane-split, respects width persistence & native aux overlay, and cleans up on close/toggle/dispose', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-aux-split';
  p.context.innerWidth = 1400;
  const storage = new Map();
  p.context.localStorage = {
    getItem: k => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: k => storage.delete(k)
  };
  const navigated = [];
  let env = null;
  let unmountCount = 0;
  const renderedProps = [];

  const makeEl = (width = 0) => {
    const attrs = new Map();
    const styleProps = new Map();
    const style = {
      flex: '',
      width: width ? `${width}px` : '',
      setProperty: (k, v) => styleProps.set(k, v),
      getPropertyValue: k => styleProps.get(k) || '',
      removeProperty: k => styleProps.delete(k)
    };
    const el = {
      dataset: {},
      style,
      isConnected: true,
      children: [],
      _width: width,
      getBoundingClientRect: () => ({ width: el._width, left: el._left ?? 0, right: (el._left ?? 0) + el._width, top: 0, height: 800 }),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: k => attrs.get(k) ?? null,
      removeAttribute: k => attrs.delete(k),
      hasAttribute: k => attrs.has(k),
      remove() { el.isConnected = false; },
      insertBefore(node, before) {
        const idx = el.children.indexOf(node);
        if (idx >= 0) el.children.splice(idx, 1);
        node.isConnected = true;
        node.parentElement = el;
        node.remove = () => {
          const pos = el.children.indexOf(node);
          if (pos >= 0) el.children.splice(pos, 1);
          node.isConnected = false;
        };
        if (before && el.children.includes(before)) el.children.splice(el.children.indexOf(before), 0, node);
        else el.children.push(node);
      }
    };
    return el;
  };

  p.document.createElement = () => {
    const el = makeEl(0);
    p.nodes.push(el);
    return el;
  };

  const auxSplit = makeEl(1200);
  auxSplit._left = 0;
  const chatPane = makeEl(1200);
  const nativeSash = makeEl(0);
  const nativeAux = makeEl(0);
  nativeAux._left = 1200;
  auxSplit.children.push(chatPane, nativeSash, nativeAux);

  p.document.querySelector = sel => sel === '[data-testid="aux-pane-split"]' ? auxSplit : null;
  p.context.getComputedStyle = el => ({ display: el._hidden ? 'none' : 'flex', visibility: 'visible' });
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children })
  };
  p.context.ReactDOM = {
    createRoot() {
      return {
        render(tree) { renderedProps.push(tree); },
        unmount() { unmountCount++; }
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.router = () => ({ navigate: async arg => { navigated.push(arg); } });
  p.context.__agyPanels = value => {
    env = value;
    return {
      Page: () => null,
      Sidebar: () => null,
      DockedSubagentPane: props => ({ kind: 'docked', props }),
      SubagentWorkspaceView: props => ({ kind: 'ws', props }),
      dispose() {}
    };
  };

  let currentSettings = { enabled: true, externalSubagents: true };
  p.context.__agyInitialSettings = currentSettings;
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    if (req.method === 'settings.get') {
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, currentSettings));
      return;
    }
    if (req.method === 'settings.set') {
      currentSettings = { ...currentSettings, ...req.settings };
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, currentSettings));
      return;
    }
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, {}));
  };

  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  // 1. Open subagent in docked mode -> stays on /c/conv-aux-split, mounts inside aux-pane-split with default width min(50%, 640px) = 600px
  env.openExternalSubagent('sub_dock_1');
  assert.equal(navigated.length, 0);
  const paneMount = auxSplit.children.find(c => c.getAttribute('data-testid') === 'agy-ext-aux-pane');
  assert.ok(paneMount, 'Must mount data-testid="agy-ext-aux-pane" directly inside aux-pane-split');
  assert.equal(paneMount.dataset.agyPowertoolsRoot, 'ext-aux-pane');
  assert.equal(auxSplit.getAttribute('data-agy-ext-aux-open'), 'split');
  assert.equal(paneMount.dataset.auxMode, 'split');
  assert.equal(paneMount.style.flex, '0 0 600px');
  assert.equal(paneMount.style.width, '600px');

  // 2. Width clamping [360px, 72%] & localStorage persistence
  assert.equal(env.setAuxPaneWidth(200, { persist: true }), 360);
  assert.equal(storage.get('agy_powertools_ext_aux_width'), '360');
  assert.equal(paneMount.style.flex, '0 0 360px');
  assert.equal(env.setAuxPaneWidth(1100, { persist: true }), Math.round(1200 * 0.72));
  assert.equal(storage.get('agy_powertools_ext_aux_width'), String(Math.round(1200 * 0.72)));

  // 3. When Antigravity native aux pane child 2 is open (width > 0), switches to overlay-aux matching ONLY child 2 column
  nativeAux._width = 480;
  nativeAux._left = 720;
  env.selectAuxSubagent('sub_dock_2');
  assert.equal(env.activeAuxSubagent(), 'sub_dock_2');
  assert.equal(auxSplit.getAttribute('data-agy-ext-aux-open'), 'overlay-aux');
  assert.equal(paneMount.dataset.auxMode, 'overlay-aux');
  assert.equal(paneMount.style.width, '480px');
  assert.equal(paneMount.style.flex, '');

  // 4. Closing unmounts cleanly & restores host layout attributes
  env.closeExternalSubagent();
  assert.equal(env.activeAuxSubagent(), '');
  assert.equal(auxSplit.children.some(c => c.getAttribute('data-testid') === 'agy-ext-aux-pane'), false);
  assert.equal(auxSplit.hasAttribute('data-agy-ext-aux-open'), false);
  assert.ok(unmountCount >= 1);

  // 5. Re-open with persisted width, then toggle externalSubagents OFF -> unmounts cleanly
  nativeAux._width = 0;
  nativeAux._left = 1200;
  storage.set('agy_powertools_ext_aux_width', '500');
  env.openExternalSubagent('sub_dock_3');
  const paneMount2 = auxSplit.children.find(c => c.getAttribute('data-testid') === 'agy-ext-aux-pane');
  assert.ok(paneMount2);
  assert.equal(paneMount2.style.width, '500px');
  await env.change({ externalSubagents: false });
  assert.equal(env.activeAuxSubagent(), '');
  assert.equal(auxSplit.children.some(c => c.getAttribute('data-testid') === 'agy-ext-aux-pane'), false);
  assert.equal(auxSplit.hasAttribute('data-agy-ext-aux-open'), false);

  // 6. Re-enable, open docked pane, then dispose -> cleans up cleanly
  await env.change({ externalSubagents: true });
  env.openExternalSubagent('sub_dock_4');
  assert.ok(auxSplit.children.find(c => c.getAttribute('data-testid') === 'agy-ext-aux-pane'));
  p.context.__agyPowertools.dispose();
  assert.equal(auxSplit.children.some(c => c.getAttribute('data-testid') === 'agy-ext-aux-pane'), false);
  assert.equal(auxSplit.hasAttribute('data-agy-ext-aux-open'), false);
});

test('native aux-pane tab integration mounts tab pill in native tab bar, switches cleanly with native tabs, and auto-closes on main conversation switch', async () => {
  const source = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');
  const p = page(true);
  p.context.location.pathname = '/c/conv-tab-a';
  p.context.innerWidth = 1440;

  let env = null;
  let toggleClicks = 0;

  const makeEl = (tag = 'div', width = 0) => {
    const attrs = new Map();
    const styleMap = new Map();
    const listeners = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      nodeType: 1,
      _width: width,
      _left: 0,
      dataset: {},
      className: '',
      textContent: '',
      children: [],
      parentElement: null,
      nextElementSibling: null,
      nextSibling: null,
      isConnected: true,
      style: {
        setProperty(k, v) { styleMap.set(k, String(v)); },
        getPropertyValue(k) { return styleMap.get(k) || ''; },
        removeProperty(k) { styleMap.delete(k); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      getBoundingClientRect() { return { left: this._left, right: this._left + this._width, width: this._width, height: 900, top: 30, bottom: 930 }; },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
      dispatchClick(target) {
        for (const fn of listeners.get('click') || []) fn({ target });
      },
      insertBefore(node, before) {
        const idx = this.children.indexOf(node);
        if (idx >= 0) this.children.splice(idx, 1);
        node.parentElement = this;
        node.isConnected = true;
        node.remove = () => {
          const pos = this.children.indexOf(node);
          if (pos >= 0) this.children.splice(pos, 1);
          node.isConnected = false;
          node.parentElement = null;
        };
        if (before && this.children.includes(before)) this.children.splice(this.children.indexOf(before), 0, node);
        else this.children.push(node);
        for (let i = 0; i < this.children.length; i++) {
          this.children[i].nextSibling = this.children[i + 1] || null;
          this.children[i].nextElementSibling = this.children[i + 1] || null;
        }
        return node;
      },
      querySelector() { return null; }
    };
    return el;
  };

  const origCreate = p.document.createElement.bind(p.document);
  p.document.createElement = tag => {
    const raw = origCreate(tag);
    if (!raw.setAttribute) return makeEl(tag, 0);
    return raw;
  };

  const auxSplit = makeEl('div', 1440);
  const chatPane = makeEl('div', 700);
  const nativeSash = makeEl('div', 0);
  const nativeAux = makeEl('div', 0);
  const tabBar = makeEl('div', 740);
  tabBar.className = 'agy-layout-vars shrink-0 flex items-center border-b';
  const tabStrip = makeEl('div', 600);
  tabStrip.className = 'flex items-center overflow-x-auto';
  const auxBody = makeEl('div', 740);
  auxBody.className = 'flex-grow basis-0 overflow-hidden';
  tabBar.querySelector = sel => sel === '.overflow-x-auto' ? tabStrip : null;
  tabBar.nextElementSibling = auxBody;
  nativeAux.querySelector = sel => sel.includes('border-b') ? tabBar : null;
  auxSplit.children.push(chatPane, nativeSash, nativeAux);

  const toggleAuxBtn = {
    click() {
      toggleClicks++;
      nativeAux._width = nativeAux._width > 0 ? 0 : 740;
      nativeAux._left = nativeAux._width > 0 ? 700 : 1440;
    }
  };

  p.document.querySelector = sel => {
    if (sel === '[data-testid="aux-pane-split"]') return auxSplit;
    if (sel === '[data-testid="toggle-aux-sidebar"]') return toggleAuxBtn;
    return null;
  };
  p.context.getComputedStyle = () => ({ display: 'flex', visibility: 'visible' });
  p.context.React = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }) };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.router = () => ({ navigate: async () => {} });
  p.context.__agyPanels = value => {
    env = value;
    return {
      Page: () => null,
      Sidebar: () => null,
      AuxSubagentTab: props => ({ kind: 'tab', props }),
      DockedSubagentPane: props => ({ kind: 'docked', props }),
      SubagentWorkspaceView: props => ({ kind: 'ws', props }),
      dispose() {}
    };
  };

  const currentSettings = { enabled: true, externalSubagents: true };
  p.context.__agyInitialSettings = currentSettings;
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, req.method === 'settings.get' ? currentSettings : {}));
  };

  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  // 1. Opening external subagent auto-opens native aux pane and mounts tab pill in native tabStrip + body in auxBody
  env.openExternalSubagent('sub_tab_1', { role: 'Codex Audit' });
  assert.equal(toggleClicks, 1, 'Opens closed native aux pane once');
  assert.equal(env.activeAuxSubagent(), 'sub_tab_1');
  assert.equal(env.isAuxSubagentSelected(), true);
  assert.ok(tabStrip.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-tab'), 'Mounts tab pill inside native tabStrip');
  const bodyMount = auxBody.children.find(c => c.dataset.agyPowertoolsRoot === 'ext-aux-pane');
  assert.ok(bodyMount, 'Mounts subagent body inside native auxBody');
  assert.equal(bodyMount.dataset.auxMode, 'native-tab');
  assert.equal(auxBody.getAttribute('data-agy-ext-aux-body'), '1');

  // 2. Clicking a native tab in tabBar deactivates body overlay while keeping our tab pill in tabStrip
  tabBar.dispatchClick({ closest: () => null });
  assert.equal(env.isAuxSubagentSelected(), false);
  assert.equal(auxBody.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-pane'), false);
  assert.ok(tabStrip.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-tab'), 'Tab pill remains in tab bar for 1-click return');

  // 3. Clicking our tab pill reactivates body overlay
  env.activateAuxSubagentTab();
  assert.equal(env.isAuxSubagentSelected(), true);
  assert.ok(auxBody.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-pane'));

  // 4. Switching main conversation (/c/conv-tab-a -> /c/conv-tab-b) auto-closes the external subagent tab & body!
  p.context.location.pathname = '/c/conv-tab-b';
  await env.refreshState();
  assert.equal(env.activeAuxSubagent(), '');
  assert.equal(tabStrip.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-tab'), false);
  assert.equal(auxBody.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-pane'), false);

  // 5. Re-open on conv-tab-b, then close tab explicitly -> closes empty native aux pane too
  nativeAux._width = 0;
  env.openExternalSubagent('sub_tab_2', { role: 'API Worker' });
  assert.equal(toggleClicks, 2);
  env.closeExternalSubagent();
  assert.equal(toggleClicks, 3, 'Closing sole tab cleanly toggles empty native aux pane closed');
  assert.equal(env.activeAuxSubagent(), '');
  p.context.__agyPowertools.dispose();
});

test('Issue #169: installThemeTooltips hides via visibility, dedupes stale popups, cancels unhovered timers, uses on-demand pointermove, and dismisses on cancel/leave/hidden', () => {
  const docListeners = new Map();
  const rootListeners = new Map();
  const created = [];
  const timers = [];
  let nextTid = 1;
  const makeEl = tag => {
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: '',
      dataset: {},
      style: {},
      className: '',
      textContent: '',
      isConnected: true,
      attrs: new Map(),
      children: [],
      append(...items) { this.children.push(...items); },
      remove() {
        this.isConnected = false;
        const idx = body.children.indexOf(this);
        if (idx >= 0) body.children.splice(idx, 1);
      },
      setAttribute(k, v) { this.attrs.set(k, String(v)); },
      getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; },
      removeAttribute(k) { this.attrs.delete(k); },
      hasAttribute(k) { return this.attrs.has(k); },
      getBoundingClientRect: () => ({ width: 200, height: 28, left: 0, top: 0, right: 200, bottom: 28 })
    };
    created.push(el);
    return el;
  };
  const head = { children: [], append(...items) { this.children.push(...items); } };
  const body = { children: [], append(...items) { this.children.push(...items); } };
  const addTo = (map, type, fn, opts) => {
    if (!map.has(type)) map.set(type, []);
    map.get(type).push(fn);
    opts?.signal?.addEventListener?.('abort', () => {
      const list = map.get(type) || [];
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }, { once: true });
  };
  const removeFrom = (map, type, fn) => {
    const list = map.get(type) || [];
    const idx = list.indexOf(fn);
    if (idx >= 0) list.splice(idx, 1);
  };
  const docEl = {
    toggleAttribute() {},
    removeAttribute() {},
    style: { setProperty() {}, removeProperty() {} },
    clientWidth: 1000,
    clientHeight: 700,
    addEventListener: (type, fn, opts) => addTo(rootListeners, type, fn, opts),
    removeEventListener: (type, fn) => removeFrom(rootListeners, type, fn)
  };
  const doc = {
    readyState: 'complete',
    hidden: false,
    head,
    body,
    documentElement: docEl,
    createElement: tag => makeEl(tag),
    addEventListener: (type, fn, opts) => addTo(docListeners, type, fn, opts),
    removeEventListener: (type, fn) => removeFrom(docListeners, type, fn),
    querySelectorAll: sel => (sel === '#agy-pt-tip-pop' ? body.children.filter(c => c.id === 'agy-pt-tip-pop') : []),
    querySelector: () => null
  };
  // Seed a stale duplicate #agy-pt-tip-pop left in body before boot
  const stalePop = makeEl('div');
  stalePop.id = 'agy-pt-tip-pop';
  stalePop.dataset.open = 'true';
  body.children.push(stalePop);

  const fireDoc = (type, evt) => { for (const fn of [...(docListeners.get(type) || [])]) fn(evt); };
  const fireRoot = (type, evt) => { for (const fn of [...(rootListeners.get(type) || [])]) fn(evt); };

  const ctx = vm.createContext({
    document: doc,
    location: { pathname: '/' },
    innerWidth: 1000,
    innerHeight: 700,
    AbortController,
    React: { createElement() { return {}; } },
    ReactDOM: { createRoot() { throw new Error('No DOM roots expected'); } },
    HC() {},
    __agyNativeAdapter: { wrap() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1,
    clearInterval() {},
    setTimeout: (fn, ms) => { const entry = { id: nextTid++, fn, ms, cleared: false }; timers.push(entry); return entry.id; },
    clearTimeout: id => { const found = timers.find(t => t.id === id); if (found) found.cleared = true; }
  });
  vm.runInContext(source, ctx);

  // 1. CSS rules enforce visibility:hidden by default and visibility:visible when data-open=true
  const styleEl = head.children[0];
  assert.match(styleEl.textContent, /\.pt-tip-pop\{[^}]*visibility:hidden;[^}]*opacity:0;/);
  assert.match(styleEl.textContent, /\.pt-tip-pop\[data-open=true\]\{visibility:visible;opacity:1;/);
  // Zero idle pointermove listener before any tooltip is active
  assert.equal((docListeners.get('pointermove') || []).length, 0);

  const makeTipHost = (tip, rect, { hovered = true, focusVisible = false } = {}) => {
    const attrs = new Map([['data-pt-tip', tip]]);
    let isHovered = hovered;
    let isFocusVis = focusVisible;
    const host = {
      isConnected: true,
      setHovered(v) { isHovered = v; },
      setFocusVisible(v) { isFocusVis = v; },
      matches: sel => (sel === ':hover' ? isHovered : sel === ':focus-visible' ? isFocusVis : false),
      contains: node => node === host,
      getAttribute: k => (attrs.has(k) ? attrs.get(k) : null),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: k => attrs.delete(k),
      hasAttribute: k => attrs.has(k),
      closest: sel => (sel === '[data-pt-tip]' ? host : null),
      getBoundingClientRect: () => rect
    };
    return host;
  };

  const footerBtn = makeTipHost('Copy response', { left: 100, right: 140, top: 300, bottom: 328, width: 40, height: 28 }, { hovered: true });
  const unrelatedEl = { closest: () => null };

  // 2. Stale 180ms timer does NOT pop open zombie tooltip if mouse left (:hover === false)
  fireDoc('pointerover', { target: footerBtn });
  assert.equal((docListeners.get('pointermove') || []).length, 1, 'On-demand pointermove attached while activeTarget is set');
  footerBtn.setHovered(false);
  const timer1 = timers.filter(t => !t.cleared && t.ms === 180).at(-1);
  assert.ok(timer1);
  timer1.fn();
  assert.equal(body.children.filter(c => c.id === 'agy-pt-tip-pop' && c !== stalePop).length, 0, 'Zombie tooltip must not open');
  assert.equal((docListeners.get('pointermove') || []).length, 0, 'pointermove detached after stale timer hides');

  // 3. Valid hover opens tooltip, removes stale duplicate #agy-pt-tip-pop, and keeps tooltip open while pointer is inside rect (+2px tol)
  footerBtn.setHovered(true);
  fireDoc('pointerover', { target: footerBtn });
  const timer2 = timers.filter(t => !t.cleared && t.ms === 180).at(-1);
  assert.ok(timer2);
  timer2.fn();
  assert.equal(stalePop.isConnected, false, 'Stale duplicate #agy-pt-tip-pop must be removed');
  const pops = body.children.filter(c => c.id === 'agy-pt-tip-pop');
  assert.equal(pops.length, 1);
  const pop = pops[0];
  assert.equal(pop.dataset.open, 'true');
  assert.equal((docListeners.get('pointermove') || []).length, 1);

  // Pointermove inside target (+2px tolerance) keeps tooltip open
  fireDoc('pointermove', { target: unrelatedEl, clientX: 142, clientY: 330 });
  assert.equal(pop.dataset.open, 'true');
  // Pointermove outside target (>2px outside) immediately hides and detaches pointermove (zero idle cost)
  fireDoc('pointermove', { target: unrelatedEl, clientX: 150, clientY: 360 });
  assert.equal(pop.dataset.open, 'false');
  assert.equal((docListeners.get('pointermove') || []).length, 0);

  // 4. Disconnected activeTarget hides immediately on pointermove
  fireDoc('pointerover', { target: footerBtn }); // warm transition opens immediately
  assert.equal(pop.dataset.open, 'true');
  footerBtn.isConnected = false;
  fireDoc('pointermove', { target: footerBtn, clientX: 110, clientY: 310 });
  assert.equal(pop.dataset.open, 'false');
  assert.equal((docListeners.get('pointermove') || []).length, 0);
  footerBtn.isConnected = true;

  // 5. pointercancel, documentElement pointerleave/mouseleave, and document visibilitychange (hidden) all dismiss cleanly
  footerBtn.setFocusVisible(true);
  fireDoc('focusin', { target: footerBtn });
  assert.equal(pop.dataset.open, 'true');
  fireDoc('pointercancel', {});
  assert.equal(pop.dataset.open, 'false');

  fireDoc('focusin', { target: footerBtn });
  assert.equal(pop.dataset.open, 'true');
  fireRoot('pointerleave', {});
  assert.equal(pop.dataset.open, 'false');

  fireDoc('focusin', { target: footerBtn });
  assert.equal(pop.dataset.open, 'true');
  fireRoot('mouseleave', {});
  assert.equal(pop.dataset.open, 'false');

  fireDoc('focusin', { target: footerBtn });
  assert.equal(pop.dataset.open, 'true');
  doc.hidden = false;
  fireDoc('visibilitychange', {});
  assert.equal(pop.dataset.open, 'true', 'visibilitychange with hidden=false keeps tooltip open');
  doc.hidden = true;
  fireDoc('visibilitychange', {});
  assert.equal(pop.dataset.open, 'false', 'visibilitychange with hidden=true hides tooltip');
  assert.equal((docListeners.get('pointermove') || []).length, 0);

  ctx.__agyPowertools.dispose();
});

test('Issue #174, PR #162 & Issue #254: opt-in ComposerWorkingBeam animates under prefers-reduced-motion:reduce, throttles on visible blur, and pauses on document.hidden', async () => {
  const p = page(true);
  const docListeners = new Map();
  const winListeners = new Map();
  const addTo = (map, type, fn) => { if (!map.has(type)) map.set(type, new Set()); map.get(type).add(fn); };
  const removeFrom = (map, type, fn) => { map.get(type)?.delete(fn); };
  p.document.hidden = false;
  let focused = true;
  p.document.hasFocus = () => focused;
  const origDocAdd = p.document.addEventListener;
  p.document.addEventListener = (type, fn, opts) => { addTo(docListeners, type, fn); origDocAdd?.(type, fn, opts); };
  p.document.removeEventListener = (type, fn) => removeFrom(docListeners, type, fn);
  p.context.window = {
    addEventListener: (type, fn) => addTo(winListeners, type, fn),
    removeEventListener: (type, fn) => removeFrom(winListeners, type, fn)
  };
  // Simulate OS prefers-reduced-motion: reduce (e.g. Windows visual effects disabled)
  p.context.matchMedia = q => ({
    matches: /prefers-reduced-motion:\s*reduce/i.test(q),
    addEventListener() {},
    removeEventListener() {}
  });

  const rafQueue = new Map();
  let nextRaf = 1;
  let cancelledRafs = 0;
  p.context.requestAnimationFrame = cb => {
    const id = nextRaf++;
    rafQueue.set(id, cb);
    return id;
  };
  p.context.cancelAnimationFrame = id => {
    if (rafQueue.delete(id)) cancelledRafs++;
  };

  const phases = [];
  const uniformLocs = new Map();
  const mockGl = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    COMPILE_STATUS: 3,
    LINK_STATUS: 4,
    ARRAY_BUFFER: 5,
    STATIC_DRAW: 6,
    FLOAT: 7,
    COLOR_BUFFER_BIT: 8,
    TRIANGLE_STRIP: 9,
    createShader: () => ({}),
    shaderSource() {},
    compileShader() {},
    getShaderParameter: () => true,
    deleteShader() {},
    createProgram: () => ({}),
    attachShader() {},
    linkProgram() {},
    getProgramParameter: () => true,
    deleteProgram() {},
    createBuffer: () => ({}),
    bindBuffer() {},
    bufferData() {},
    deleteBuffer() {},
    getAttribLocation: () => 0,
    enableVertexAttribArray() {},
    vertexAttribPointer() {},
    useProgram() {},
    getUniformLocation: (_prog, name) => { uniformLocs.set(name, name); return name; },
    viewport() {},
    uniform2f() {},
    uniform1f: (loc, val) => { if (loc === 'u_phase') phases.push(val); },
    uniform4fv() {},
    uniform1i() {},
    clearColor() {},
    clear() {},
    drawArrays() {}
  };
  const mockCanvas = { width: 0, height: 0, getContext: () => mockGl };

  const renderedTrees = [];
  const card = {
    children: [],
    isConnected: true,
    firstChild: null,
    getBoundingClientRect() { return { width: 640, height: 104 }; },
    insertBefore(node) { node.isConnected = true; this.children.push(node); }
  };
  const model = {
    isConnected: true,
    textContent: 'Gemini 4 Neon',
    parentElement: { children: [], insertBefore() {} },
    nextSibling: null,
    closest: sel => sel === '.surface-composer-card' ? card : null
  };
  p.context.getComputedStyle = () => ({ borderRadius: '20px', display: 'flex', color: 'rgb(66, 133, 244)' });
  p.context.React.createElement = (type, props, ...children) => ({ type, props: props || {}, children });
  p.context.React.Fragment = 'fragment';
  p.context.React.useId = () => ':r-beam:';
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(tree) { if (mount.dataset?.agyPowertoolsRoot === 'quota-halo') renderedTrees.push(tree); },
        unmount() {}
      };
    }
  };
  p.document.querySelectorAll = sel => sel === '[data-testid="model-selector-trigger"]' ? [model] : [];
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-beam-174';
  p.context.__agyNativeAdapter.executionState = cid => ({ conversationId: cid, status: 2, notFullyIdle: true });
  p.context.__agyInitialSettings = { enabled: true, composerWorkingBeam: true, composerWorkingBeamPalette: 'gemini' };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, req.method === 'settings.get' ? p.context.__agyInitialSettings : {}));
  };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 20));

  // CSS assertions: opt-in beam fallback arc is NOT frozen under prefers-reduced-motion:reduce, while general UI keeps it
  const styleText = p.nodes[0]?.textContent || '';
  assert.doesNotMatch(styleText, /@media\(prefers-reduced-motion:reduce\)\{[^}]*\.agy-beam-fallback-arc/);
  assert.match(styleText, /\.agy-beam-fallback-svg:not\(\[data-active=true\]\) \.agy-beam-fallback-arc\{animation-play-state:paused\}/);
  assert.match(styleText, /@media\(prefers-reduced-motion:reduce\)\{\.agy-overview-pin-btn/);
  assert.match(styleText, /@media\(prefers-reduced-motion:reduce\)\{\.pt-tip-pop\{transition:none\}\}/);

  // Locate ComposerWorkingBeam element inside rendered ComposerQuotaHalo tree
  const haloTree = renderedTrees.at(-1);
  const refs = [];
  let refIdx = 0;
  const states = [];
  let stateIdx = 0;
  const cleanups = [];
  p.context.React.useRef = init => {
    const i = refIdx++;
    if (!(i in refs)) refs[i] = { current: init };
    return refs[i];
  };
  p.context.React.useState = init => {
    const i = stateIdx++;
    if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
    return [states[i], v => { states[i] = typeof v === 'function' ? v(states[i]) : v; }];
  };
  const pendingEffects = [];
  p.context.React.useEffect = fn => { pendingEffects.push(fn); };

  // Render ComposerQuotaHalo -> extract ComposerWorkingBeam child
  const haloOut = haloTree.type(haloTree.props);
  pendingEffects.splice(0).forEach(fn => fn());
  refIdx = 0; stateIdx = 0;
  const haloOut2 = haloTree.type(haloTree.props);
  const beamEl = (Array.isArray(haloOut2.children) ? haloOut2.children : [haloOut2.children]).find(c => c && typeof c.type === 'function');
  assert.ok(beamEl, 'ComposerWorkingBeam must be rendered when active');

  // Render ComposerWorkingBeam and attach mock WebGL canvas to canvasRef
  const timerQueue = new Map();
  let nextTimer = 1;
  let cancelledTimers = 0;
  const origSetTimeout = p.context.setTimeout;
  const origClearTimeout = p.context.clearTimeout;
  p.context.setTimeout = (cb, ms) => {
    const id = nextTimer++;
    timerQueue.set(id, { cb, ms });
    return id;
  };
  p.context.clearTimeout = id => {
    if (timerQueue.delete(id)) cancelledTimers++;
  };
  refs.length = 0; states.length = 0; refIdx = 0; stateIdx = 0; pendingEffects.length = 0;
  const canvasNode = beamEl.type(beamEl.props);
  assert.equal(canvasNode.type, 'canvas');
  canvasNode.props.ref.current = mockCanvas;
  for (const fn of pendingEffects.splice(0)) {
    const cleanup = fn();
    if (typeof cleanup === 'function') cleanups.push(cleanup);
  }

  // 1. Even under prefers-reduced-motion:reduce, WebGL RAF schedules and advances phase smoothly
  assert.equal(rafQueue.size, 1);
  assert.equal(timerQueue.size, 0);
  const runNextFrame = ts => {
    const first = rafQueue.entries().next().value;
    assert.ok(first, 'Expected scheduled RAF frame');
    rafQueue.delete(first[0]);
    first[1](ts);
  };
  const runNextTimer = () => {
    const first = timerQueue.entries().next().value;
    assert.ok(first, 'Expected scheduled throttle timer');
    timerQueue.delete(first[0]);
    first[1].cb();
    return first[1].ms;
  };
  runNextFrame(100);
  runNextFrame(132);
  runNextFrame(164);
  assert.equal(phases.length, 3);
  assert.ok(phases[1] > phases[0] && phases[2] > phases[1], 'Beam phase must advance under prefers-reduced-motion: reduce');
  assert.equal(rafQueue.size, 1, 'Beam must continue scheduling frames');

  // 2. Window blur while still visible cancels native RAF and switches to throttled ~20fps (50ms) timer instead of freezing (Issue #254)
  focused = false;
  for (const fn of [...(winListeners.get('blur') || [])]) fn();
  assert.equal(rafQueue.size, 0, 'blur must cancel native RAF');
  assert.ok(cancelledRafs >= 1);
  assert.equal(timerQueue.size, 1, 'visible blur must schedule throttled timer');
  const phaseBeforeBlurTick = phases.at(-1);
  assert.equal(runNextTimer(), 50);
  assert.equal(rafQueue.size, 1, 'throttled timer must queue a single RAF draw');
  runNextFrame(220);
  assert.ok(phases.at(-1) > phaseBeforeBlurTick, 'Beam phase must keep advancing while unfocused but visible');
  assert.equal(rafQueue.size, 0, 'unfocused draw must not chain full-rate RAF');
  assert.equal(timerQueue.size, 1, 'unfocused draw must schedule next throttled timer');

  // 3. Window focus cancels throttle timer and immediately resumes full-rate RAF
  focused = true;
  for (const fn of [...(winListeners.get('focus') || [])]) fn();
  assert.equal(timerQueue.size, 0, 'focus must cancel pending throttle timer');
  assert.ok(cancelledTimers >= 1);
  assert.equal(rafQueue.size, 1, 'focus must immediately resume native RAF');
  const phaseBeforeResume = phases.at(-1);
  runNextFrame(250);
  assert.ok(phases.at(-1) > phaseBeforeResume);
  assert.equal(rafQueue.size, 1);

  // 4. document.hidden=true pauses completely (both focused RAF and unfocused throttle timer)
  p.document.hidden = true;
  for (const fn of [...(docListeners.get('visibilitychange') || [])]) fn();
  assert.equal(rafQueue.size, 0, 'document.hidden must cancel RAF');
  assert.equal(timerQueue.size, 0, 'document.hidden must not schedule throttle timer');

  // Restoring visibility while unfocused resumes throttled mode; hiding again clears the throttle timer
  focused = false;
  p.document.hidden = false;
  for (const fn of [...(docListeners.get('visibilitychange') || [])]) fn();
  assert.equal(rafQueue.size, 0);
  assert.equal(timerQueue.size, 1, 'visible unfocused restore must resume throttled timer');

  p.document.hidden = true;
  for (const fn of [...(docListeners.get('visibilitychange') || [])]) fn();
  assert.equal(timerQueue.size, 0, 'document.hidden must cancel throttle timer');

  focused = true;
  p.document.hidden = false;
  for (const fn of [...(docListeners.get('visibilitychange') || [])]) fn();
  assert.equal(rafQueue.size, 1, 'document visible & focused must resume RAF');

  // 5. Cleanup detaches listeners and cancels RAF/timers
  for (const fn of cleanups) fn();
  assert.equal(rafQueue.size, 0);
  assert.equal(timerQueue.size, 0);
  p.context.setTimeout = origSetTimeout;
  p.context.clearTimeout = origClearTimeout;
  p.context.__agyPowertools.dispose();
});

test('ComposerWorkingBeam avoids document.body mutations in accent palette and falls back on webglcontextlost', async () => {
  const p = page(true);
  const canvasListeners = new Map();
  const addTo = (map, type, fn) => { if (!map.has(type)) map.set(type, new Set()); map.get(type).add(fn); };
  let bodyAppends = 0;
  const origBodyAppend = p.document.body.append;
  p.document.body.append = (...args) => { bodyAppends++; return origBodyAppend?.apply(p.document.body, args); };
  p.document.hidden = false;
  p.document.hasFocus = () => true;
  p.context.getComputedStyle = el => ({
    color: 'rgb(66, 133, 244)',
    getPropertyValue: prop => (el === p.document.documentElement && prop === '--primary' ? '#4285F4' : '')
  });
  const rafQueue = new Map();
  let nextRaf = 1;
  p.context.requestAnimationFrame = cb => { const id = nextRaf++; rafQueue.set(id, cb); return id; };
  p.context.cancelAnimationFrame = id => { rafQueue.delete(id); };

  const mockGl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4,
    ARRAY_BUFFER: 5, STATIC_DRAW: 6, FLOAT: 7, COLOR_BUFFER_BIT: 8, TRIANGLE_STRIP: 9,
    createShader: () => ({}), shaderSource() {}, compileShader() {}, getShaderParameter: () => true, deleteShader() {},
    createProgram: () => ({}), attachShader() {}, linkProgram() {}, getProgramParameter: () => true, deleteProgram() {},
    createBuffer: () => ({}), bindBuffer() {}, bufferData() {}, deleteBuffer() {},
    getAttribLocation: () => 0, enableVertexAttribArray() {}, vertexAttribPointer() {}, useProgram() {},
    getUniformLocation: (_prog, name) => name, viewport() {}, uniform2f() {}, uniform1f() {},
    uniform4fv() {}, uniform1i() {}, clearColor() {}, clear() {}, drawArrays() {},
    isContextLost: () => false
  };
  const mockCanvas = {
    width: 0, height: 0,
    getContext: () => mockGl,
    addEventListener: (type, fn) => addTo(canvasListeners, type, fn),
    removeEventListener: (type, fn) => canvasListeners.get(type)?.delete(fn)
  };
  const origCreateEl = p.document.createElement;
  p.document.createElement = tag => {
    const el = origCreateEl.call(p.document, tag);
    if (tag === 'canvas') {
      el.getContext = () => ({ clearRect() {}, fillRect() {}, getImageData: () => ({ data: [66, 133, 244, 255] }) });
    }
    return el;
  };

  const renderedTrees = [];
  const card = {
    children: [], isConnected: true, firstChild: null,
    getBoundingClientRect() { return { width: 640, height: 104 }; },
    insertBefore(node) { node.isConnected = true; this.children.push(node); }
  };
  const model = {
    isConnected: true,
    textContent: 'Gemini 4 Neon',
    parentElement: { children: [], insertBefore() {} },
    nextSibling: null,
    closest: sel => (sel === '.surface-composer-card' ? card : null)
  };
  p.context.getComputedStyle = el => ({
    borderRadius: '20px',
    display: 'flex',
    color: 'rgb(66, 133, 244)',
    getPropertyValue: prop => (el === p.document.documentElement && prop === '--primary' ? '#4285F4' : '')
  });
  p.context.React.createElement = (type, props, ...children) => ({ type, props: props || {}, children });
  p.context.React.Fragment = 'fragment';
  p.context.React.useId = () => ':r-beam-accent:';
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(tree) { if (mount.dataset?.agyPowertoolsRoot === 'quota-halo') renderedTrees.push(tree); },
        unmount() {}
      };
    }
  };
  p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [model] : []);
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-beam-accent';
  p.context.__agyNativeAdapter.executionState = cid => ({ conversationId: cid, status: 2, notFullyIdle: true });
  p.context.__agyInitialSettings = { enabled: true, composerWorkingBeam: true, composerWorkingBeamPalette: 'accent' };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, req.method === 'settings.get' ? p.context.__agyInitialSettings : {}));
  };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 20));

  const haloTree = renderedTrees.at(-1);
  assert.ok(haloTree);
  const refs = [];
  const states = [];
  let refIdx = 0; let stateIdx = 0;
  const pendingEffects = [];
  const cleanups = [];
  let fallbackTriggered = false;
  p.context.React.useRef = v => { if (refIdx >= refs.length) refs.push({ current: v }); return refs[refIdx++]; };
  p.context.React.useState = init => {
    const i = stateIdx++;
    if (i >= states.length) states.push(typeof init === 'function' ? init() : init);
    return [states[i], v => {
      const next = typeof v === 'function' ? v(states[i]) : v;
      states[i] = next;
      if (next === true) fallbackTriggered = true;
    }];
  };
  p.context.React.useEffect = fn => { pendingEffects.push(fn); };

  haloTree.type(haloTree.props);
  for (const fn of pendingEffects.splice(0)) { const c = fn(); if (typeof c === 'function') cleanups.push(c); }
  refIdx = 0; stateIdx = 0;
  const haloOut = haloTree.type(haloTree.props);
  const beamEl = (Array.isArray(haloOut.children) ? haloOut.children : [haloOut.children]).find(c => c && typeof c.type === 'function');
  assert.ok(beamEl);

  refs.length = 0; states.length = 0; refIdx = 0; stateIdx = 0; pendingEffects.length = 0;
  const canvasNode = beamEl.type(beamEl.props);
  canvasNode.props.ref.current = mockCanvas;
  for (const fn of pendingEffects.splice(0)) { const c = fn(); if (typeof c === 'function') cleanups.push(c); }

  // Run multiple frames spanning >500ms palette refresh intervals; document.body must never be mutated
  bodyAppends = 0;
  for (const ts of [100, 700, 1400]) {
    const [id, cb] = rafQueue.entries().next().value;
    rafQueue.delete(id);
    cb(ts);
  }
  assert.equal(bodyAppends, 0, 'resolveAccentRgb must not append temporary probe elements to document.body');

  // webglcontextlost must stop RAF and switch to SVG fallback cleanly
  let prevented = false;
  for (const fn of [...(canvasListeners.get('webglcontextlost') || [])]) {
    fn({ preventDefault() { prevented = true; } });
  }
  assert.equal(prevented, true);
  assert.equal(rafQueue.size, 0);
  assert.equal(fallbackTriggered, true);

  for (const fn of cleanups) fn();
  p.context.__agyPowertools.dispose();
});

test('PR #166: native-ui syncs defaults, wires installAutoAllow with localizer.originalText, logs autoAllow.log RPC, and exposes autoAllowLog', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-auto-1';
  const rpcCalls = [];
  let capturedEnv = null;
  let capturedInstallOpts = null;
  let syncCount = 0;
  let disposedCtrl = false;
  p.context.__agyLocalization = {
    apply() {},
    dispose() {},
    originalText: el => el?.orig || ''
  };
  p.context.installAutoAllow = (doc, opts) => {
    capturedInstallOpts = { doc, ...opts };
    return {
      sync() { syncCount++; },
      dispose() { disposedCtrl = true; }
    };
  };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = env => {
    capturedEnv = env;
    return { Page: () => null, Sidebar: () => null, dispose() {} };
  };
  let currentSettings = { enabled: true, autoAllow: false, autoAllowScope: 'once', autoAllowTurboOnly: true };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    rpcCalls.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, currentSettings);
      else if (req.method === 'settings.set') {
        currentSettings = { ...currentSettings, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, currentSettings);
      } else p.context.__agyPowertoolsReceive(req.id, { ok: true });
    });
  };
  p.context.__agyInitialSettings = { ...currentSettings };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 25));

  // Verify Wave 4B defaults sync
  assert.equal(capturedEnv.defaults.autoAllow, false);
  assert.equal(capturedEnv.defaults.autoAllowScope, 'once');
  assert.equal(capturedEnv.defaults.autoAllowTurboOnly, true);
  assert.equal(capturedEnv.defaults.sidebarRunningGroupKeepUnread, false);
  assert.equal(capturedEnv.defaults.betaSidebarTitleTranslate, false);

  assert.ok(capturedInstallOpts);
  assert.equal(capturedInstallOpts.doc, p.document);
  assert.equal(capturedInstallOpts.getOriginalText({ orig: 'Yes, allow this time' }), 'Yes, allow this time');
  assert.ok(syncCount >= 1, 'applyOptions must call autoAllowController.sync()');

  // Emitting an event records into __agyPowertools.autoAllowLog and dispatches autoAllow.log RPC
  capturedInstallOpts.onEvent({ event: 'approved', mode: 'options', scope: 'once', optionKind: 'once', promptSummary: 'Run unit tests' });
  await new Promise(r => setTimeout(r, 15));
  const log = p.context.__agyPowertools.autoAllowLog;
  assert.equal(log.length, 1);
  assert.equal(log[0].conversationId, 'conv-auto-1');
  assert.equal(log[0].event, 'approved');
  // Returned array is a defensive copy
  log.push({ fake: true });
  assert.equal(p.context.__agyPowertools.autoAllowLog.length, 1);
  const logRpc = rpcCalls.find(c => c.method === 'autoAllow.log');
  assert.ok(logRpc);
  assert.equal(logRpc.entry.conversationId, 'conv-auto-1');
  assert.equal(logRpc.entry.promptSummary, 'Run unit tests');

  // Changing settings calls sync() again
  const prevSync = syncCount;
  await capturedEnv.change({ autoAllow: true, autoAllowScope: 'session' });
  assert.ok(syncCount > prevSync);
  assert.equal(capturedInstallOpts.getOptions().autoAllow, true);
  assert.equal(capturedInstallOpts.getOptions().autoAllowScope, 'session');

  // Dispose cleans up controller and aborts signal
  assert.equal(capturedInstallOpts.signal.aborted, false);
  p.context.__agyPowertools.dispose();
  assert.equal(disposedCtrl, true);
  assert.equal(capturedInstallOpts.signal.aborted, true);
});

test('Issue #168: native-ui exposes windowsDirectLauncher env bridge mirroring macDirectLauncher on Windows and no-oping on macOS', async () => {
  // 1. Non-Windows host skips launcher.windowsDirectStatus RPC
  const macPage = page(true);
  const macCalls = [];
  let macEnv = null;
  macPage.context.__agyPlatform = 'darwin';
  macPage.context.__agyNativeAdapter.installPage = () => true;
  macPage.context.__agyPanels = env => { macEnv = env; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  macPage.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    macCalls.push(req.method);
    queueMicrotask(() => macPage.context.__agyPowertoolsReceive?.(req.id, { enabled: true }));
  };
  vm.runInContext(source, macPage.context);
  assert.equal(await macEnv.refreshWindowsDirectLauncher(), null);
  assert.equal(macCalls.includes('launcher.windowsDirectStatus'), false);
  macPage.context.__agyPowertools.dispose();

  // 2. Windows host wires all 4 launcher.windowsDirect* RPCs, dedupes concurrent refresh, and emits revisions
  const winPage = page(true);
  const winCalls = [];
  let winEnv = null;
  winPage.context.__agyPlatform = 'win32';
  winPage.context.__agyNativeAdapter.installPage = () => true;
  winPage.context.__agyPanels = env => { winEnv = env; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  winPage.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    winCalls.push(req.method);
    queueMicrotask(() => {
      if (req.method === 'launcher.windowsDirectStatus') {
        winPage.context.__agyPowertoolsReceive?.(req.id, { supported: true, installed: false, shortcutPath: 'C:\\Desktop\\Antigravity.lnk' });
      } else if (req.method === 'launcher.windowsDirectCreate') {
        winPage.context.__agyPowertoolsReceive?.(req.id, { ok: true, installed: true, shortcutPath: 'C:\\Desktop\\Antigravity.lnk' });
      } else if (req.method === 'launcher.windowsDirectRemove') {
        winPage.context.__agyPowertoolsReceive?.(req.id, { ok: true, installed: false });
      } else if (req.method === 'launcher.windowsDirectReveal') {
        winPage.context.__agyPowertoolsReceive?.(req.id, { ok: true });
      } else {
        winPage.context.__agyPowertoolsReceive?.(req.id, { enabled: true });
      }
    });
  };
  vm.runInContext(source, winPage.context);
  assert.equal(winEnv.windowsDirectLauncher(), null);

  let notifyCount = 0;
  const unsub = winEnv.subscribe(() => { notifyCount++; });
  const [s1, s2] = await Promise.all([winEnv.refreshWindowsDirectLauncher(), winEnv.refreshWindowsDirectLauncher()]);
  assert.deepEqual(s1, s2);
  assert.equal(winCalls.filter(m => m === 'launcher.windowsDirectStatus').length, 1, 'Concurrent refresh calls must dedupe');
  assert.equal(winEnv.windowsDirectLauncher()?.installed, false);
  assert.ok(notifyCount >= 1);

  const createdRes = await winEnv.createWindowsDirectLauncher();
  assert.equal(createdRes.ok, true);
  assert.equal(winEnv.windowsDirectLauncher()?.installed, true);
  assert.equal(winEnv.windowsDirectLauncher()?.supported, true);

  const revealedRes = await winEnv.revealWindowsDirectLauncher();
  assert.equal(revealedRes.ok, true);
  assert.equal(winCalls.includes('launcher.windowsDirectReveal'), true);

  const removedRes = await winEnv.removeWindowsDirectLauncher();
  assert.equal(removedRes.ok, true);
  assert.equal(winEnv.windowsDirectLauncher()?.installed, false);

  unsub();
  winPage.context.__agyPowertools.dispose();
  assert.equal(winEnv.windowsDirectLauncher(), null);
});

test('PR #172: sidebarMonitor receives focus/unfocusedFinishedIds/preview helpers and syncs unified unreadCount with taskbar badge', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-unread-1';
  let focused = true;
  p.document.title = 'Antigravity';
  p.document.hasFocus = () => focused;
  const docListeners = new Map();
  const winListeners = new Map();
  const addTo = (map, type, fn) => { if (!map.has(type)) map.set(type, []); map.get(type).push(fn); };
  const origDocAdd = p.document.addEventListener;
  p.document.addEventListener = (type, fn, opts) => { addTo(docListeners, type, fn); origDocAdd?.(type, fn, opts); };
  p.context.window = { addEventListener: (type, fn) => addTo(winListeners, type, fn) };

  let monitorEnv = null;
  let monitorSyncCalls = 0;
  p.context.__agySidebarMonitor = env => {
    monitorEnv = env;
    return {
      RunningGroup: () => null,
      sync() { monitorSyncCalls++; },
      dispose() {}
    };
  };

  let execStatus = 2;
  const unreadCalls = [];
  const storeUnreadIds = new Set(['conv-other-unread']);
  p.context.__agyNativeAdapter.executionState = cid => ({ conversationId: cid, status: execStatus, notFullyIdle: execStatus === 2 });
  p.context.__agyNativeAdapter.unreadCount = (activeId, isFocused, extraIds) => {
    const merged = new Set(storeUnreadIds);
    if (extraIds) for (const id of extraIds) if (!(id === activeId && isFocused)) merged.add(id);
    unreadCalls.push({ activeId, isFocused, extraIds: extraIds ? [...extraIds] : [] });
    return merged.size;
  };
  const rpcCalls = [];
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    rpcCalls.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, taskbarBadge: true, sidebarRunningGroup: true, sidebarRunningGroupKeepUnread: true });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, {
          conversationId: req.conversationId,
          stateRev: 7,
          progress: { status: 'running', phaseDetail: 'Running tests' },
          turns: [{ turnNumber: 2, prompt: 'Fix tooltip', assistantPreview: 'Patched pointermove guard', completedAtMs: 1730000500000 }]
        });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, taskbarBadge: true, sidebarRunningGroup: true, sidebarRunningGroupKeepUnread: true };
  let panelsEnv = null;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyPanels = env => { panelsEnv = env; return { Page: () => null, Sidebar: () => null, dispose() {} }; };

  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 30));
  assert.ok(monitorEnv);
  assert.equal(monitorEnv.isWindowFocused(), true);
  assert.deepEqual([...monitorEnv.unfocusedFinishedIds()], []);
  assert.equal(p.document.title, '(1) Antigravity');

  // 1. Blur window -> active conversation finishes -> added to unfocusedFinishedIds, unified unreadCount sees both IDs -> "(2) Antigravity"
  focused = false;
  const syncBeforeBlur = monitorSyncCalls;
  for (const fn of winListeners.get('blur') || []) fn();
  assert.ok(monitorSyncCalls > syncBeforeBlur);
  assert.equal(monitorEnv.isWindowFocused(), false);

  execStatus = 1;
  await panelsEnv.refreshState();
  assert.deepEqual([...monitorEnv.unfocusedFinishedIds()], ['conv-unread-1']);
  assert.equal(p.document.title, '(2) Antigravity', 'Unified unreadCount must sum store unread + unfocusedFinishedIds');
  assert.deepEqual(unreadCalls.at(-1), { activeId: 'conv-unread-1', isFocused: false, extraIds: ['conv-unread-1'] });

  // 2. Clicking conversation in sidebarMonitor calls onConversationOpen -> clears unfocusedFinishedIds & updates taskbar badge immediately
  const syncBeforeOpen = monitorSyncCalls;
  monitorEnv.onConversationOpen('conv-unread-1');
  assert.deepEqual([...monitorEnv.unfocusedFinishedIds()], []);
  assert.equal(p.document.title, '(1) Antigravity');
  assert.ok(monitorSyncCalls > syncBeforeOpen);

  // 3. visibilitychange triggers sidebarMonitor.sync()
  const syncBeforeVis = monitorSyncCalls;
  for (const fn of docListeners.get('visibilitychange') || []) fn();
  assert.ok(monitorSyncCalls > syncBeforeVis);

  // 4. focus event clears unfocusedFinishedIds for active conversation and syncs monitor
  focused = false;
  execStatus = 2;
  await panelsEnv.refreshState();
  execStatus = 1;
  await panelsEnv.refreshState();
  assert.deepEqual([...monitorEnv.unfocusedFinishedIds()], ['conv-unread-1']);
  focused = true;
  const syncBeforeFocus = monitorSyncCalls;
  for (const fn of winListeners.get('focus') || []) fn();
  assert.deepEqual([...monitorEnv.unfocusedFinishedIds()], []);
  assert.ok(monitorSyncCalls > syncBeforeFocus);
  assert.equal(p.document.title, '(1) Antigravity');

  // 5. loadConversationPreview dedupes in-flight state fetch and populates getCachedConversationPreview
  const [p1, p2] = await Promise.all([
    monitorEnv.loadConversationPreview('conv-preview-9'),
    monitorEnv.loadConversationPreview('conv-preview-9')
  ]);
  assert.deepEqual(p1, p2);
  assert.equal(rpcCalls.filter(c => c.method === 'state' && c.conversationId === 'conv-preview-9').length, 1);
  assert.equal(p1.prompt, 'Fix tooltip');
  assert.equal(p1.assistantPreview, 'Patched pointermove guard');
  assert.equal(p1.progressText, 'Running tests');
  assert.equal(p1.turnCount, 1);
  assert.equal(p1.turnNumber, 2);
  assert.equal(monitorEnv.getCachedConversationPreview('conv-preview-9')?.prompt, 'Fix tooltip');

  p.context.__agyPowertools.dispose();
});

test('per-session external subagents: docked aux pane hides on empty session B, restores on back to A, respects manual close, and switches directly to session C workers', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-a';
  p.context.innerWidth = 1400;
  let env = null;
  const renderedProps = [];
  const statusCalls = [];
  const clearCalls = [];

  const makeEl = (width = 0) => {
    const attrs = new Map();
    const styleProps = new Map();
    const el = {
      dataset: {},
      style: {
        flex: '',
        width: width ? `${width}px` : '',
        setProperty: (k, v) => styleProps.set(k, v),
        getPropertyValue: k => styleProps.get(k) || '',
        removeProperty: k => styleProps.delete(k)
      },
      isConnected: true,
      children: [],
      _width: width,
      _left: 0,
      getBoundingClientRect: () => ({ width: el._width, left: el._left, right: el._left + el._width, top: 0, height: 800 }),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: k => attrs.get(k) ?? null,
      removeAttribute: k => attrs.delete(k),
      hasAttribute: k => attrs.has(k),
      remove() { el.isConnected = false; },
      insertBefore(node, before) {
        const idx = el.children.indexOf(node);
        if (idx >= 0) el.children.splice(idx, 1);
        node.isConnected = true;
        node.parentElement = el;
        node.remove = () => {
          const pos = el.children.indexOf(node);
          if (pos >= 0) el.children.splice(pos, 1);
          node.isConnected = false;
        };
        if (before && el.children.includes(before)) el.children.splice(el.children.indexOf(before), 0, node);
        else el.children.push(node);
      }
    };
    return el;
  };

  p.document.createElement = () => {
    const el = makeEl(0);
    p.nodes.push(el);
    return el;
  };

  const auxSplit = makeEl(1200);
  const chatPane = makeEl(1200);
  const nativeSash = makeEl(0);
  const nativeAux = makeEl(0);
  nativeAux._left = 1200;
  auxSplit.children.push(chatPane, nativeSash, nativeAux);

  p.document.querySelector = sel => (sel === '[data-testid="aux-pane-split"]' ? auxSplit : null);
  p.context.getComputedStyle = () => ({ display: 'flex', visibility: 'visible' });
  p.context.React = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }) };
  p.context.ReactDOM = {
    createRoot() {
      return {
        render(tree) { renderedProps.push(tree); },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.router = () => ({ navigate: async () => {} });
  p.context.__agyPanels = value => {
    env = value;
    return {
      Page: () => null,
      Sidebar: () => null,
      DockedSubagentPane: props => ({ kind: 'docked', props }),
      SubagentWorkspaceView: props => ({ kind: 'ws', props }),
      dispose() {}
    };
  };

  const workersByConv = {
    'conv-a': {
      ok: true,
      conversationId: 'conv-a',
      active: [{ sessionId: 'sub_a1', parentConversationId: 'conv-a', role: 'Alpha Auditor', status: 'running' }],
      recent: [],
      totalActiveCount: 1,
      totalRecentCount: 2
    },
    'conv-b': {
      ok: true,
      conversationId: 'conv-b',
      active: [],
      recent: [],
      totalActiveCount: 1,
      totalRecentCount: 2
    },
    'conv-c': {
      ok: true,
      conversationId: 'conv-c',
      active: [],
      recent: [
        { sessionId: 'sub_c1', parentConversationId: 'conv-c', role: 'Gamma Reviewer', status: 'completed' },
        { sessionId: 'sub_c2', parentConversationId: 'conv-c', role: 'Gamma Tester', status: 'completed' }
      ],
      totalActiveCount: 1,
      totalRecentCount: 2
    }
  };

  const currentSettings = { enabled: true, externalSubagents: true };
  p.context.__agyInitialSettings = currentSettings;
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, currentSettings);
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, { conversationId: req.conversationId, turns: [], requests: [] });
      } else if (req.method === 'external.workers.status') {
        statusCalls.push(req);
        p.context.__agyPowertoolsReceive(req.id, workersByConv[req.conversationId] || { ok: true, active: [], recent: [] });
      } else if (req.method === 'external.workers.clear') {
        clearCalls.push(req);
        p.context.__agyPowertoolsReceive(req.id, { ok: true, clearedCount: 1, active: [], recent: [] });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };

  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  // 1. Open sub_a1 in conversation A
  assert.equal(env.currentConversationId(), 'conv-a');
  env.openExternalSubagent('sub_a1', { role: 'Alpha Auditor', status: 'running' });
  assert.equal(env.activeAuxSubagent(), 'sub_a1');
  assert.ok(auxSplit.children.some(c => c.getAttribute('data-testid') === 'agy-ext-aux-pane'));

  // 2. Switch A -> B (B has NO subagents): docked pane immediately hides/unmounts
  p.context.location.pathname = '/c/conv-b';
  await env.refreshState();
  await new Promise(r => setImmediate(r));
  assert.equal(env.currentConversationId(), 'conv-b');
  assert.equal(env.activeAuxSubagent(), '');
  assert.equal(auxSplit.children.some(c => c.getAttribute('data-testid') === 'agy-ext-aux-pane'), false);

  // 3. Switch back B -> A: cleanly restores A's docked subagent sub_a1
  p.context.location.pathname = '/c/conv-a';
  await env.refreshState();
  await new Promise(r => setImmediate(r));
  assert.equal(env.activeAuxSubagent(), 'sub_a1');
  assert.ok(auxSplit.children.some(c => c.getAttribute('data-testid') === 'agy-ext-aux-pane'));
  assert.equal(renderedProps.at(-1)?.props?.conversationId, 'conv-a');

  // 4. Switch directly A -> C (C has its own subagents): switches docked pane to C's sub_c1 (never leaves A's sub_a1)
  p.context.location.pathname = '/c/conv-c';
  await env.refreshState();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(env.currentConversationId(), 'conv-c');
  assert.equal(env.activeAuxSubagent(), 'sub_c1');
  assert.ok(auxSplit.children.some(c => c.getAttribute('data-testid') === 'agy-ext-aux-pane'));
  assert.equal(renderedProps.at(-1)?.props?.conversationId, 'conv-c');

  // 5. Manually close docked pane on C -> switch C -> B -> back to C: respects manual close (does NOT reopen!)
  env.closeExternalSubagent();
  assert.equal(env.activeAuxSubagent(), '');
  assert.equal(auxSplit.children.some(c => c.getAttribute('data-testid') === 'agy-ext-aux-pane'), false);
  p.context.location.pathname = '/c/conv-b';
  await env.refreshState();
  await new Promise(r => setImmediate(r));
  p.context.location.pathname = '/c/conv-c';
  await env.refreshState();
  await new Promise(r => setImmediate(r));
  assert.equal(env.activeAuxSubagent(), '', 'Manual close on conv-c must be respected when switching back');
  assert.equal(auxSplit.children.some(c => c.getAttribute('data-testid') === 'agy-ext-aux-pane'), false);

  // 6. Scoped clearExternalWorkers forwards conversationId cleanly
  await env.clearExternalWorkers({ conversationId: 'conv-c' });
  assert.equal(clearCalls.at(-1)?.conversationId, 'conv-c');
  assert.ok(statusCalls.some(c => c.conversationId === 'conv-b'));
  assert.ok(statusCalls.some(c => c.conversationId === 'conv-c'));

  // 7. GPT P1.2: filterWorkersForConv in native-ui strictly excludes legacy unscoped records even if payload carries conversationId
  workersByConv['conv-a'] = {
    ok: true,
    conversationId: 'conv-a',
    active: [{ sessionId: 'sub_a1', parentConversationId: 'conv-a', role: 'Alpha Auditor', status: 'running' }],
    recent: [{ sessionId: 'sub_legacy_1', role: 'Legacy Unscoped', status: 'completed' }],
    totalActiveCount: 1,
    totalRecentCount: 1
  };
  p.context.location.pathname = '/c/conv-a';
  await env.refreshState();
  await new Promise(r => setImmediate(r));
  const convASeed = env.externalWorkersForConversation('conv-a');
  assert.deepEqual(convASeed.active.map(w => w.sessionId), ['sub_a1']);
  assert.deepEqual(convASeed.recent, [], 'Scoped conversation cache must not implicitly include legacy unscoped records');

  p.context.__agyPowertools.dispose();
});

test('native-host writes active-context.json on state updates when externalSubagents is enabled and forwards conversationId on external worker RPCs', async () => {
  const { mkdtempSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { startNativeIntegration } = await import('../lib/native-host.mjs');
  const { readActiveConversationContext } = await import('../lib/external-agent.mjs');

  const dir = mkdtempSync(join(tmpdir(), 'agy-host-ext-ctx-'));
  const portFile = join(dir, 'DevToolsActivePort');
  writeFileSync(portFile, '19223\n/devtools/browser/test\n');
  writeFileSync(join(dir, 'settings.json'), JSON.stringify({ enabled: true, externalSubagents: true }), 'utf8');

  const fetchBefore = globalThis.fetch;
  globalThis.fetch = async url => {
    if (String(url).includes('/json/list')) {
      return {
        ok: true,
        json: async () => [{
          id: 'win-ctx-1',
          type: 'page',
          title: 'Antigravity',
          url: 'https://127.0.0.1:45124/c/conv-host-a',
          webSocketDebuggerUrl: 'ws://127.0.0.1:19223/devtools/page/win-ctx-1'
        }]
      };
    }
    throw new Error(`unexpected fetch: ${url}`);
  };

  let onEventHandler = null;
  const replies = new Map();
  let seq = 1;
  const extCalls = [];
  const mockExternalAgent = {
    async listWorkers(opts) { extCalls.push({ method: 'listWorkers', opts }); return { ok: true, enabled: true, activeWorkers: [], recentWorkers: [] }; },
    getWorkerStatus(opts) { extCalls.push({ method: 'getWorkerStatus', opts }); return { ok: true, active: [], recent: [] }; },
    clearRecentWorkers(opts) { extCalls.push({ method: 'clearRecentWorkers', opts }); return { ok: true, clearedCount: 0 }; }
  };

  let stop;
  try {
    stop = startNativeIntegration({
      parseSessionData: cid => ({ conversationId: cid, requests: [], turns: [], contextWindow: {}, telemetry: {}, workspace: { name: 'repo', path: '/work/repo' } }),
      portFile,
      dataDir: dir,
      wsl: false,
      onStatus() {},
      discover: async () => [],
      externalAgent: mockExternalAgent,
      connect: async () => ({
        socket: { addEventListener() {}, close() {} },
        onEvent(fn) { onEventHandler = fn; },
        async send(method, params = {}) {
          if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'f-ctx' } } };
          if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 's-ctx' };
          if (method === 'Runtime.evaluate') {
            const expr = String(params.expression || '');
            if (expr.includes('navigator.userAgent')) return { result: { value: { ua: 'Antigravity/2.36.0', isHub: true, sshKind: '', sshHost: '', title: 'Antigravity' } } };
            const m = expr.match(/globalThis\.__agyPowertoolsReceive\?\.\((\d+),([\s\S]+)\)$/);
            if (m) replies.set(Number(m[1]), JSON.parse(m[2]));
          }
          return { result: { value: true } };
        }
      })
    });

    await stop.ready;
    await onEventHandler({
      method: 'Runtime.executionContextCreated',
      params: { context: { id: 88, origin: 'https://127.0.0.1:45124', auxData: { isDefault: true, frameId: 'f-ctx' } } }
    });
    const rpc = async (method, payload = {}) => {
      const id = seq++;
      await onEventHandler({
        method: 'Runtime.bindingCalled',
        params: { name: '__agyPowertoolsHost', executionContextId: 88, payload: JSON.stringify({ id, method, ...payload }) }
      });
      return replies.get(id);
    };

    await rpc('state', {
      conversationId: 'conv-host-a',
      windowFocused: true,
      runningConversationIds: ['conv-host-a'],
      subagentParents: { 'native-sub-a': 'conv-host-a' }
    });

    const ctx1 = readActiveConversationContext(dir);
    assert.ok(ctx1, 'active-context.json must be written on local state update');
    assert.equal(ctx1.activeConversationId, 'conv-host-a');
    assert.deepEqual(ctx1.runningConversationIds, ['conv-host-a']);
    assert.equal(ctx1.subagentParents['native-sub-a'], 'conv-host-a');
    assert.equal(ctx1.windows[0]?.cwd, '/work/repo');

    await rpc('state', { conversationId: 'conv-host-b', windowFocused: true, runningConversationIds: [] });
    const ctx2 = readActiveConversationContext(dir);
    assert.equal(ctx2.activeConversationId, 'conv-host-b');

    await rpc('external.workers.status', { conversationId: 'conv-host-b' });
    await rpc('external.workers.list', { conversationId: 'conv-host-b' });
    await rpc('external.workers.clear', { conversationId: 'conv-host-b' });
    assert.deepEqual(extCalls[0], { method: 'getWorkerStatus', opts: { conversationId: 'conv-host-b' } });
    assert.deepEqual(extCalls[1], { method: 'listWorkers', opts: { forceCodexCatalog: false, conversationId: 'conv-host-b' } });
    assert.deepEqual(extCalls[2], { method: 'clearRecentWorkers', opts: { conversationId: 'conv-host-b' } });
  } finally {
    await stop?.();
    globalThis.fetch = fetchBefore;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Requests table formats timestamps as 19-char YYYY-MM-DD HH:mm:ss across locales and clips .pt-date overflow', () => {
  const styles = [];
  let opts = { enabled: true, language: 'ko' };
  const ts1 = new Date(2026, 10, 30, 12, 54, 36).getTime();
  const ts2 = new Date(2026, 0, 5, 0, 5, 9).getTime();
  const dashboardData = {
    requests: [
      { id: 'req-ko-1', conversationId: 'conv-1', model: 'Gemini 4 Hydrogen (High)', timestampMs: ts1, inputTokens: 100, cacheReadTokens: 200, outputTokens: 50, cacheHitPercent: 66.7, status: 'success', tps: 80, ttftMs: 500, costUsd: 0.01 },
      { id: 'req-ko-2', conversationId: 'conv-1', model: 'Gemini 4 Hydrogen (High)', timestampMs: ts2, inputTokens: 100, cacheReadTokens: 0, outputTokens: 20, cacheHitPercent: 0, status: 'success', tps: 50, ttftMs: 400, costUsd: 0.005 }
    ],
    errors: []
  };
  const passThrough = ({ children }) => children;
  const ctx = vm.createContext({
    document: { head: { append(el) { styles.push(el); } }, createElement: () => ({ dataset: {}, textContent: '', remove() {} }) },
    React: {
      Fragment: Symbol('Fragment'),
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useState: init => [typeof init === 'function' ? init() : init, () => {}],
      useEffect: () => {}
    },
    __agyDashboard: {},
    kT: passThrough, lT: passThrough, mT: passThrough,
    nT: props => ({ type: 'menu-item', props, children: props.children || [] }),
    Uy: props => ({ type: 'button', props, children: props.children || [] }),
    dq: props => ({ type: 'icon', props, children: [] })
  });
  vm.runInContext(readFileSync('lib/native-panels.js', 'utf8'), ctx);

  const expand = node => !node || typeof node !== 'object' ? node : Array.isArray(node) ? node.map(expand) : typeof node.type === 'function' ? expand(node.type({ ...(node.props || {}), children: node.children })) : { ...node, children: Array.isArray(node.children) ? node.children.map(expand) : node.children };
  const findByTestId = (node, id) => !node || typeof node !== 'object' ? null : Array.isArray(node) ? node.reduce((hit, n) => hit || findByTestId(n, id), null) : node.props?.['data-testid'] === id ? node : findByTestId(node.children, id);
  const collectText = node => node == null || typeof node === 'boolean' ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(collectText).join(' ') : collectText(node.children);

  const panels = ctx.__agyPanels({ t: s => s, options: () => opts, state: () => ({}), capabilities: () => ({}) });

  // 1. Date cells in the fixed-layout Requests table clip overflow so timestamps cannot overlap the Model column
  assert.match(styles.map(s => s.textContent).join('\n'), /\.pt-requests \.pt-date\{[^}]*overflow:hidden[^}]*text-overflow:ellipsis/);

  // 2. Timestamps use a fixed 19-char ISO 8601-based local format (YYYY-MM-DD HH:mm:ss) across locales, including zero-padded midnight
  const renderTableText = () => collectText(findByTestId(expand({ type: panels.EventTable, props: { dashboard: dashboardData }, children: [] }), 'agy-requests-table'));
  for (const language of ['ko', 'en']) {
    opts = { enabled: true, language };
    const text = renderTableText();
    assert.ok(text.includes('2026-11-30 12:54:36'));
    assert.ok(text.includes('2026-01-05 00:05:09'));
    assert.doesNotMatch(text, /\d+시 \d+분 \d+초/);
  }
  panels.dispose();
});

test('SubagentWorkspaceView user prompt bubble uses crisp self-contained rounded border with parent containment and breathing room (no corner clipping)', () => {
  const panelsSrc = readFileSync('lib/native-panels.js', 'utf8');

  // 1. Scroll host, column, turn, and bubble row prevent horizontal overflow and provide edge breathing room in docked & fullscreen modes
  assert.match(panelsSrc, /\.pt-subws-scroll\{[^}]*overflow-y:auto;overflow-x:hidden;[^}]*box-sizing:border-box/);
  assert.match(panelsSrc, /\.pt-subws-page\[data-mode=docked\] \.pt-subws-scroll\{padding:12px 16px\}/);
  assert.match(panelsSrc, /\.pt-subws-col,\.pt-subws-feed-inner\{[^}]*min-width:0;[^}]*box-sizing:border-box/);
  assert.match(panelsSrc, /\.pt-subws-turn\{[^}]*width:100%;min-width:0;box-sizing:border-box/);
  assert.match(panelsSrc, /\.pt-ext-user-bubble-row\{[^}]*padding:1px 2px;box-sizing:border-box/);

  // 2. Bubble frame uses a real 1px border + border-radius:12px + overflow:hidden + background-clip:padding-box (no fragile p-px / 12px-vs-11px seam)
  assert.match(panelsSrc, /\.pt-ext-user-bubble-frame\{[^}]*max-width:88%;min-width:0;[^}]*border-radius:12px;border:1px solid [^;]+;padding:0;[^}]*background-clip:padding-box;overflow:hidden;box-sizing:border-box/);
  assert.match(panelsSrc, /\.pt-ext-user-bubble-inner\{[^}]*border-radius:inherit;background:transparent;[^}]*overflow-wrap:anywhere;min-width:0;max-width:100%;box-sizing:border-box/);
  assert.match(panelsSrc, /html\[data-agy-user-bubble\] \.pt-ext-user-bubble-frame\{border-color:color-mix\([^}]*!important;background:color-mix\([^}]*!important\}/);
  assert.match(panelsSrc, /html\[data-agy-user-bubble\] \.pt-ext-user-bubble-inner\{background:transparent!important\}/);

  // 3. SubagentWorkspaceView bubble DOM does not inherit conflicting native agy-user-bubble-frame / p-px / max-w-full classes
  assert.doesNotMatch(panelsSrc, /className:'agy-user-bubble-frame[^']*pt-ext-user-bubble-frame'/);
  assert.match(panelsSrc, /className:'pt-ext-user-bubble-frame','data-testid':`agy-subws-prompt-frame-\$\{ti\}`/);

  // 4. Flex step/markdown/tool containers enforce min-width:0, max-width:100%, and overflow-wrap:anywhere so long URLs/code blocks never expand the column and clip bubbles or text
  assert.match(panelsSrc, /\.pt-subws-col,\.pt-subws-feed-inner\{[^}]*max-width:min\(680px,100%\);width:100%;min-width:0;[^}]*box-sizing:border-box/);
  assert.match(panelsSrc, /\.pt-subws-step\{[^}]*width:100%;min-width:0;max-width:100%;box-sizing:border-box/);
  assert.match(panelsSrc, /\.pt-ext-native-md-host,\.pt-ext-native-md,\.pt-subws-md\{width:100%;min-width:0;max-width:100%;overflow-wrap:anywhere;word-break:break-word;box-sizing:border-box\}/);
  assert.match(panelsSrc, /\.pt-ext-native-md pre,\.pt-ext-native-md table,\.pt-subws-md pre\{max-width:100%;overflow-x:auto;box-sizing:border-box\}/);
  assert.match(panelsSrc, /\.pt-ext-native-md a,\.pt-ext-native-md code,\.pt-subws-md a,\.pt-subws-md code\{overflow-wrap:anywhere;word-break:break-word\}/);
  assert.match(panelsSrc, /\.pt-ext-native-md pre code,\.pt-subws-md pre code\{white-space:pre;overflow-wrap:normal;word-break:normal\}/);
  for (const cls of ['.pt-subws-think-body', '.pt-subws-tool', '.pt-subws-tool-detail', '.pt-subws-pre', '.pt-subws-files-card', '.pt-subws-details']) {
    const escaped = cls.replace('.', '\\.');
    assert.match(panelsSrc, new RegExp(`${escaped}\\{[^}]*min-width:0;max-width:100%;box-sizing:border-box`), `${cls} must enforce min-width:0;max-width:100%;box-sizing:border-box`);
  }

  // 5. No unverified Material Symbols names (format_quote / public) are passed to dq
  assert.doesNotMatch(panelsSrc, /icon\(\s*['"]format_quote['"]/);
  assert.doesNotMatch(panelsSrc, /['"]public['"]/);
});

test('SubagentWorkspaceView selection quote renders clamped floating pill, attaches/removes composer chips, serializes blockquotes on send, and clears on session switch', async () => {
  const panelsSrc = readFileSync('lib/native-panels.js', 'utf8');
  assert.match(panelsSrc, /\.pt-subws-page\{[^}]*position:relative;/);
  assert.match(panelsSrc, /\.pt-subws-quote-pop\{[^}]*position:absolute;[^}]*border-radius:9999px/);
  assert.match(panelsSrc, /\.pt-subws-quote-chip-text\{[^}]*overflow:hidden;text-overflow:ellipsis;white-space:nowrap/);

  const docListeners = new Map();
  const winListeners = new Map();
  const addListener = (map, evt, fn) => {
    if (!map.has(evt)) map.set(evt, new Set());
    map.get(evt).add(fn);
  };
  const removeListener = (map, evt, fn) => { map.get(evt)?.delete(fn); };
  const emitEvent = (map, evt, payload = {}) => {
    for (const fn of [...(map.get(evt) || [])]) fn(payload);
  };

  let activeSelection = null;
  let removedRanges = 0;
  let focusCount = 0;
  let closeCount = 0;
  let language = 'zh-CN';
  const sentPayloads = [];
  let sendBehavior = async (sid, prompt) => {
    sentPayloads.push({ sid, prompt });
    return { ok: true };
  };

  const mockFeedEl = {
    tagName: 'DIV',
    contains(node) {
      let cur = node;
      while (cur) {
        if (cur === mockFeedEl) return true;
        cur = cur.parentNode || cur.parentElement || null;
      }
      return false;
    }
  };
  const mockStepBodyEl = {
    nodeType: 1,
    tagName: 'DIV',
    parentNode: mockFeedEl,
    parentElement: mockFeedEl,
    closest: () => null
  };
  const mockStepTextNode = {
    nodeType: 3,
    parentNode: mockStepBodyEl,
    parentElement: mockStepBodyEl
  };
  const mockButtonInsideFeed = {
    nodeType: 1,
    tagName: 'BUTTON',
    parentNode: mockFeedEl,
    parentElement: mockFeedEl,
    closest: sel => sel.includes('button') ? {} : null
  };
  const mockComposerTextarea = {
    nodeType: 1,
    tagName: 'TEXTAREA',
    parentNode: null,
    parentElement: null,
    style: {},
    focus() { focusCount += 1; },
    closest: sel => sel.includes('textarea') ? {} : null
  };
  const mockPageEl = {
    getBoundingClientRect: () => ({ left: 100, top: 50, width: 520, height: 460 })
  };

  const makeSelection = ({ text, node = mockStepTextNode, rect = { left: 260, top: 210, bottom: 230, width: 120, height: 20 }, collapsed = false } = {}) => ({
    isCollapsed: collapsed,
    rangeCount: collapsed ? 0 : 1,
    anchorNode: node,
    focusNode: node,
    toString: () => text,
    getRangeAt: () => ({
      startContainer: node,
      endContainer: node,
      commonAncestorContainer: node,
      getBoundingClientRect: () => rect
    }),
    removeAllRanges() {
      removedRanges += 1;
      activeSelection = null;
    }
  });

  const hookSlots = [];
  let hookIdx = 0;
  const effectSlots = [];
  let queuedEffects = [];

  const React = {
    Fragment: Symbol('Fragment'),
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    useState(init) {
      const idx = hookIdx++;
      if (idx >= hookSlots.length) hookSlots.push(typeof init === 'function' ? init() : init);
      return [hookSlots[idx], next => { hookSlots[idx] = typeof next === 'function' ? next(hookSlots[idx]) : next; }];
    },
    useRef(init) {
      const idx = hookIdx++;
      if (idx >= hookSlots.length) hookSlots.push({ current: init });
      return hookSlots[idx];
    },
    useEffect(effect, deps) { queuedEffects.push({ effect, deps }); },
    useSyncExternalStore(_sub, getSnap) { return getSnap(); }
  };

  const passThrough = ({ children }) => children;
  const ctx = vm.createContext({
    document: {
      head: { append() {} },
      createElement: () => ({ dataset: {}, textContent: '', remove() {} }),
      addEventListener: (evt, fn) => addListener(docListeners, evt, fn),
      removeEventListener: (evt, fn) => removeListener(docListeners, evt, fn),
      getSelection: () => activeSelection,
      querySelector: () => null,
      activeElement: null
    },
    window: {
      innerWidth: 800,
      innerHeight: 600,
      addEventListener: (evt, fn) => addListener(winListeners, evt, fn),
      removeEventListener: (evt, fn) => removeListener(winListeners, evt, fn),
      getSelection: () => activeSelection
    },
    React,
    Uy: props => ({ type: 'button', props, children: props.children || [] }),
    dq: props => ({ type: 'icon', props, children: [] }),
    HC: passThrough, IC: passThrough, JC: passThrough, KC: passThrough, GC: passThrough,
    XP: passThrough, UP: passThrough, TP: passThrough, VP: passThrough,
    kT: passThrough, lT: passThrough, mT: passThrough, nT: passThrough,
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}
  });
  vm.runInContext(panelsSrc, ctx);

  const sessionA = {
    sessionId: 'sub_q_a',
    parentConversationId: 'conv-q',
    role: 'Quote Auditor',
    model: 'gpt-5',
    status: 'completed',
    turns: [{ id: 't1', prompt: 'Check module', steps: [{ text: 'Line 1 bug in parser\nLine 2 detail' }] }]
  };
  const sessionB = {
    sessionId: 'sub_q_b',
    parentConversationId: 'conv-q',
    role: 'Second Auditor',
    model: 'gpt-5',
    status: 'completed',
    turns: [{ id: 't2', prompt: 'Inspect other file', steps: [{ text: 'All clean' }] }]
  };

  const panels = ctx.__agyPanels({
    t: s => (s === 'Quote' ? (language === 'en' ? 'Quote' : '引用') : s),
    options: () => ({ enabled: true, language, externalSubagents: true }),
    state: () => ({ conversationId: 'conv-q' }),
    capabilities: () => ({}),
    externalWorkers: () => ({ active: [], recent: [sessionA, sessionB], totalActiveCount: 0, totalRecentCount: 2 }),
    externalWorkerDetail: id => (id === 'sub_q_a' ? sessionA : id === 'sub_q_b' ? sessionB : null),
    getExternalWorkerStatus: async () => ({ ok: true, active: [], recent: [sessionA, sessionB], totalActiveCount: 0, totalRecentCount: 2 }),
    getExternalWorkerDetail: async id => ({ ok: true, session: id === 'sub_q_a' ? sessionA : sessionB }),
    sendExternalWorkerMessage: (sid, prompt) => sendBehavior(sid, prompt),
    subscribe: () => () => {},
    revision: () => 0
  });

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    const children = Array.isArray(node.children) ? node.children.map(expand) : expand(node.children);
    return { ...node, children };
  };
  const findByTestId = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) return node.reduce((hit, n) => hit || findByTestId(n, id), null);
    if (node.props?.['data-testid'] === id) return node;
    return findByTestId(node.children, id);
  };
  const findByClass = (node, cls) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) return node.reduce((hit, n) => hit || findByClass(n, cls), null);
    if (typeof node.props?.className === 'string' && node.props.className.includes(cls)) return node;
    return findByClass(node.children, cls);
  };
  const collectText = node => {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(collectText).join('');
    return collectText(node.children);
  };

  let curProps = { initialSessionId: 'sub_q_a', conversationId: 'conv-q', mode: 'docked', onClose: () => { closeCount += 1; } };
  const flushEffects = () => {
    queuedEffects.forEach(({ effect, deps }, i) => {
      const prev = effectSlots[i];
      if (deps && prev?.deps?.length === deps.length && deps.every((d, j) => Object.is(d, prev.deps[j]))) return;
      prev?.cleanup?.();
      effectSlots[i] = { deps, cleanup: effect() };
    });
    queuedEffects = [];
  };
  const render = (nextProps = curProps) => {
    curProps = nextProps;
    hookIdx = 0;
    queuedEffects = [];
    const tree = expand(panels.SubagentWorkspaceView(curProps));
    const pageNode = findByTestId(tree, 'agy-subagent-workspace');
    if (pageNode?.props?.ref) pageNode.props.ref.current = mockPageEl;
    const feedNode = findByClass(tree, 'pt-subws-feed-inner');
    if (feedNode?.props?.ref) feedNode.props.ref.current = mockFeedEl;
    const inputNode = findByTestId(tree, 'agy-ext-subagent-input');
    if (inputNode?.props?.ref) inputNode.props.ref.current = mockComposerTextarea;
    flushEffects();
    return tree;
  };

  try {
    let tree = render();
    assert.equal(findByTestId(tree, 'agy-subws-quote-btn'), null, 'No floating quote button without selection');

    // 1. Selection inside composer textarea or button inside feed must be ignored
    activeSelection = makeSelection({ text: 'composer text', node: mockComposerTextarea });
    emitEvent(docListeners, 'mouseup');
    tree = render();
    assert.equal(findByTestId(tree, 'agy-subws-quote-btn'), null, 'Selection in composer textarea must be ignored');

    activeSelection = makeSelection({ text: 'button label', node: mockButtonInsideFeed });
    emitEvent(docListeners, 'mouseup');
    tree = render();
    assert.equal(findByTestId(tree, 'agy-subws-quote-btn'), null, 'Selection inside button must be ignored');

    // 2. Valid selection inside message body shows clamped floating "引用" pill
    activeSelection = makeSelection({
      text: '  Line 1 bug in parser\nLine 2 detail  ',
      node: mockStepTextNode,
      rect: { left: 60, top: 65, bottom: 85, width: 30, height: 20 }
    });
    emitEvent(docListeners, 'mouseup');
    tree = render();
    let quoteBtn = findByTestId(tree, 'agy-subws-quote-btn');
    assert.ok(quoteBtn, 'Floating quote pill must render on valid message-body selection');
    assert.equal(collectText(quoteBtn), '引用');
    const findNode = (node, pred) => {
      if (!node || typeof node !== 'object') return null;
      if (Array.isArray(node)) return node.reduce((hit, n) => hit || findNode(n, pred), null);
      if (pred(node)) return node;
      return findNode(node.children, pred);
    };
    const pillSvg = findNode(quoteBtn, n => n.type === 'svg');
    assert.ok(pillSvg, 'Floating quote pill must render an inline <svg> icon instead of Material font format_quote');
    assert.equal(findNode(quoteBtn, n => n.type === 'icon' && n.props?.name === 'format_quote'), null);
    assert.equal(quoteBtn.props.style.left, '48px', 'Left coordinate clamps cleanly inside pane bounds');
    assert.equal(quoteBtn.props.style.top, '43px', 'Top flips below selection when above would clip header');

    // Escape dismisses floating quote pill WITHOUT closing docked pane
    let escPrevented = false;
    emitEvent(winListeners, 'keydown', { key: 'Escape', defaultPrevented: false, preventDefault() { escPrevented = true; this.defaultPrevented = true; } });
    tree = render();
    assert.equal(escPrevented, true);
    assert.equal(closeCount, 0, 'Escape while quote pill is open must not close docked pane');
    assert.equal(findByTestId(tree, 'agy-subws-quote-btn'), null, 'Escape must hide floating quote pill');

    // Re-show pill, verify scroll hides it
    emitEvent(docListeners, 'selectionchange');
    tree = render();
    assert.ok(findByTestId(tree, 'agy-subws-quote-btn'));
    findByClass(tree, 'pt-subws-scroll').props.onScroll({ currentTarget: { scrollHeight: 500, scrollTop: 10, clientHeight: 400 } });
    tree = render();
    assert.equal(findByTestId(tree, 'agy-subws-quote-btn'), null, 'Scroll must hide floating quote pill');

    // Re-show pill, verify outside mousedown hides it, while mousedown on pill prevents selection collapse
    emitEvent(docListeners, 'mouseup');
    tree = render();
    assert.ok(findByTestId(tree, 'agy-subws-quote-btn'));
    emitEvent(docListeners, 'mousedown', { target: { closest: () => null } });
    tree = render();
    assert.equal(findByTestId(tree, 'agy-subws-quote-btn'), null, 'Outside mousedown must hide floating quote pill');

    emitEvent(docListeners, 'mouseup');
    tree = render();
    quoteBtn = findByTestId(tree, 'agy-subws-quote-btn');
    let mdPrevented = false;
    quoteBtn.props.onMouseDown({ preventDefault() { mdPrevented = true; }, stopPropagation() {} });
    assert.equal(mdPrevented, true, 'Quote pill mousedown must prevent collapsing selection');

    // 3. Clicking floating quote pill attaches chip, clears selection, hides pill, focuses textarea, and enables Send even with empty draft
    quoteBtn.props.onClick({ preventDefault() {}, stopPropagation() {} });
    tree = render();
    assert.equal(findByTestId(tree, 'agy-subws-quote-btn'), null);
    assert.equal(removedRanges, 1);
    assert.equal(focusCount, 1, 'Attaching quote must focus follow-up textarea');
    assert.equal(collectText(findByTestId(tree, 'agy-subws-quote-chip-text-0')), 'Line 1 bug in parser Line 2 detail');
    const firstChip = findByTestId(tree, 'agy-subws-quote-chip-0');
    assert.ok(findNode(firstChip, n => n.type === 'svg'), 'Quote chip must render an inline <svg> icon instead of Material font format_quote');
    assert.equal(findNode(firstChip, n => n.type === 'icon' && n.props?.name === 'format_quote'), null);
    assert.equal(findByTestId(tree, 'agy-ext-subagent-send').props.disabled, false, 'Send button enables with attached quote');

    // Attach a second quote and verify English label too
    language = 'en';
    activeSelection = makeSelection({ text: 'Second snippet to check', node: mockStepTextNode });
    emitEvent(docListeners, 'mouseup');
    tree = render();
    quoteBtn = findByTestId(tree, 'agy-subws-quote-btn');
    assert.equal(collectText(quoteBtn), 'Quote');
    quoteBtn.props.onClick({ preventDefault() {}, stopPropagation() {} });
    tree = render();
    assert.ok(findByTestId(tree, 'agy-subws-quote-chip-0'));
    assert.ok(findByTestId(tree, 'agy-subws-quote-chip-1'));

    // Attach a third quote and remove the middle chip
    activeSelection = makeSelection({ text: 'Third snippet', node: mockStepTextNode });
    emitEvent(docListeners, 'mouseup');
    tree = render();
    findByTestId(tree, 'agy-subws-quote-btn').props.onClick({ preventDefault() {}, stopPropagation() {} });
    tree = render();
    findByTestId(tree, 'agy-subws-quote-remove-1').props.onClick();
    tree = render();
    assert.equal(collectText(findByTestId(tree, 'agy-subws-quote-chip-text-0')), 'Line 1 bug in parser Line 2 detail');
    assert.equal(collectText(findByTestId(tree, 'agy-subws-quote-chip-text-1')), 'Third snippet');
    assert.equal(findByTestId(tree, 'agy-subws-quote-chip-2'), null);

    // 4. Failed send restores both quotes and draft; successful send serializes Markdown blockquotes + user text and clears composer
    findByTestId(tree, 'agy-ext-subagent-input').props.onChange({ target: { value: '修复这个' } });
    tree = render();
    sendBehavior = async () => ({ ok: false, error: 'temporary error' });
    findByTestId(tree, 'agy-ext-subagent-send').props.onClick();
    await new Promise(r => setImmediate(r));
    tree = render();
    assert.ok(findByTestId(tree, 'agy-ext-subagent-error'));
    assert.equal(findByTestId(tree, 'agy-ext-subagent-input').props.value, '修复这个', 'Failed send restores draft');
    assert.ok(findByTestId(tree, 'agy-subws-quote-chip-1'), 'Failed send restores attached quotes');

    sendBehavior = async (sid, prompt) => {
      sentPayloads.push({ sid, prompt });
      return { ok: true };
    };
    findByTestId(tree, 'agy-ext-subagent-send').props.onClick();
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));
    tree = render();
    assert.equal(sentPayloads.length, 1);
    assert.equal(sentPayloads[0].sid, 'sub_q_a');
    assert.equal(
      sentPayloads[0].prompt,
      '> Line 1 bug in parser\n> Line 2 detail\n\n> Third snippet\n\n修复这个'
    );
    assert.equal(findByTestId(tree, 'agy-subws-quotes'), null, 'Successful send clears attached quotes');
    assert.equal(findByTestId(tree, 'agy-ext-subagent-input').props.value, '');

    // 5. Quote-only send (without additional draft text) submits clean blockquote
    activeSelection = makeSelection({ text: 'Quote only line', node: mockStepTextNode });
    emitEvent(docListeners, 'mouseup');
    tree = render();
    findByTestId(tree, 'agy-subws-quote-btn').props.onClick({ preventDefault() {}, stopPropagation() {} });
    tree = render();
    findByTestId(tree, 'agy-ext-subagent-send').props.onClick();
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));
    tree = render();
    assert.equal(sentPayloads.at(-1).prompt, '> Quote only line');

    // 6. Session switch clears attached quotes and floating quote pill
    activeSelection = makeSelection({ text: 'Pending quote before switch', node: mockStepTextNode });
    emitEvent(docListeners, 'mouseup');
    tree = render();
    findByTestId(tree, 'agy-subws-quote-btn').props.onClick({ preventDefault() {}, stopPropagation() {} });
    tree = render();
    activeSelection = makeSelection({ text: 'Open pill before switch', node: mockStepTextNode });
    emitEvent(docListeners, 'mouseup');
    tree = render();
    assert.ok(findByTestId(tree, 'agy-subws-quote-chip-0'));
    assert.ok(findByTestId(tree, 'agy-subws-quote-btn'));

    findByTestId(tree, 'agy-subws-side-row-sub_q_b').props.onClick();
    tree = render();
    assert.equal(findByTestId(tree, 'agy-subws-quotes'), null, 'Switching session via sidebar must clear attached quotes');
    assert.equal(findByTestId(tree, 'agy-subws-quote-btn'), null, 'Switching session via sidebar must hide floating quote pill');
    assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(collectText(tree)), false);
  } finally {
    effectSlots.forEach(e => e?.cleanup?.());
    panels.dispose();
  }
});

test('QuickPopover and Page Settings panels prevent flex-shrink clipping on direct children', () => {
  const panelsSrc = readFileSync('lib/native-panels.js', 'utf8');
  // Unconditional .pt-settings-panel>* flex:none ensures TP cards inside QuickPopover (.pt-qp) never shrink-clip bottom rows
  assert.match(panelsSrc, /(?:^|\n)\s*\.pt-settings-panel>\*\{box-sizing:border-box;flex:none;width:100%\}/);
  assert.match(panelsSrc, /\.pt-page \.pt-settings-panel>\*\{max-width:var\(--pt-page-width\);margin-inline:auto\}/);
  // Non-settings QuickPopover scroll children also never flex-shrink, while .pt-settings stays flex:1;min-height:0
  assert.match(panelsSrc, /\.pt-qp-scroll>\*:not\(\.pt-settings\)\{flex:none\}/);
  assert.match(panelsSrc, /\.pt-settings,\.pt-settings-panel\{flex:1;min-width:0;min-height:0\}/);
});

test('Issue #205: progressOrb sub-toggle nests under Task Progress in Settings and cleanly unmounts ProgressOrb canvas/rAF with zero layout gap when off', () => {
  const panelsSrc = readFileSync('lib/native-panels.js', 'utf8');
  const uiSrc = readFileSync('lib/native-ui.js', 'utf8');
  assert.match(uiSrc, /progress:\s*true,\s*progressOrb:\s*true/);
  assert.match(panelsSrc, /\.pt-progress-header\[data-no-orb=true\]\{gap:8px\}/);

  const head = { children: [], append(el) { this.children.push(el); } };
  const doc = {
    head,
    body: { append() {} },
    documentElement: { classList: { contains: () => false } },
    createElement: tag => ({ tagName: tag.toUpperCase(), dataset: {}, style: {}, remove() {} }),
    addEventListener() {},
    removeEventListener() {}
  };
  let rafScheduled = 0;
  let rafCancelled = 0;
  const hookStates = new Map();
  let currentComp = 'root';
  let hookIdx = 0;
  const ctx = vm.createContext({
    document: doc,
    URL,
    window: { addEventListener() {}, removeEventListener() {}, devicePixelRatio: 1 },
    location: { pathname: '/powertools' },
    requestAnimationFrame: () => ++rafScheduled,
    cancelAnimationFrame: () => { rafCancelled++; },
    setInterval: () => 1,
    clearInterval() {},
    setTimeout: () => 1,
    clearTimeout() {},
    React: {
      Fragment: Symbol('Fragment'),
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useId: () => 'id-205',
      useState: init => {
        const key = `${currentComp}:${hookIdx++}`;
        if (!hookStates.has(key)) hookStates.set(key, typeof init === 'function' ? init() : init);
        return [hookStates.get(key), next => { hookStates.set(key, typeof next === 'function' ? next(hookStates.get(key)) : next); }];
      },
      useEffect: fn => { fn(); },
      useRef: v => ({ current: v }),
      useMemo: fn => fn(),
      useCallback: fn => fn,
      useSyncExternalStore: (_, g) => g()
    },
    B: { createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }) },
    HC: ({ children }) => children,
    IC: ({ children }) => children,
    JC: ({ children }) => children,
    KC: ({ children }) => children,
    GC: ({ children }) => children,
    kT: ({ children }) => children,
    lT: ({ children }) => children,
    mT: ({ children }) => children,
    nT: props => ({ type: 'select-item', props, children: props.children || [] }),
    Uy: props => ({ type: 'button', props, children: [] }),
    XP: props => ({ type: 'switch', props, children: [] }),
    UP: props => ({ type: 'row', props, children: [props.rightElement, props.extraContent] }),
    TP: ({ children }) => ({ type: 'card', props: {}, children }),
    VP: ({ children }) => ({ type: 'section', props: {}, children }),
    dq: props => ({ type: 'icon', props, children: [] }),
    Sy: ({ children }) => children,
    Wz: ({ children }) => children
  });
  vm.runInContext(panelsSrc, ctx);

  const collect = (node, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) { for (const c of node) collect(c, out); return out; }
    out.push(node);
    if (Array.isArray(node.children)) collect(node.children, out);
    if (node.props?.children) collect(node.props.children, out);
    return out;
  };
  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') {
      const prevComp = currentComp, prevIdx = hookIdx;
      currentComp = `${prevComp}>${node.type.name || 'fn'}:${node.props?.key ?? ''}`;
      hookIdx = 0;
      try {
        return expand(node.type({ ...(node.props || {}), children: node.children }));
      } finally {
        currentComp = prevComp;
        hookIdx = prevIdx;
      }
    }
    return { ...node, children: Array.isArray(node.children) ? node.children.map(expand) : node.children };
  };

  let opts = { enabled: true, language: 'zh-CN', progress: true, progressOrb: true };
  const changes = [];
  const sampleState = {
    conversationId: 'c-205',
    progress: {
      status: 'running',
      phase: 'tool',
      phaseDetail: 'read_file',
      tasks: [
        { title: 'Inspect', status: 'complete' },
        { title: 'Edit', status: 'running' }
      ],
      toolCount: 3,
      elapsedMs: 4200
    }
  };
  const panels = ctx.__agyPanels({
    adapter: { router: () => ({ navigate() {} }) },
    t: s => s,
    version: '2.19.2',
    defaults: opts,
    project: { name: 'Agy Powertools', githubUrl: 'https://github.com/whitzard0421/agy-powertools', subscriptionUrl: '' },
    options: () => opts,
    settingsError: () => '',
    state: () => sampleState,
    currentState: () => sampleState,
    account: () => null,
    dashboard: () => null,
    estimates: () => [],
    capabilities: () => ({ contextSelectionEnabled: false }),
    proxyStatus: () => null,
    accounts: () => null,
    updateNotice: () => null,
    updateInstallState: () => ({ status: 'idle' }),
    consumeExpandUpdateNotes: () => false,
    consumeScrollToAbout: () => false,
    beamPreview: () => false,
    setBeamPreview() {},
    sidebarBeamPreview: () => false,
    setSidebarBeamPreview() {},
    quotaTone: () => '',
    request: async () => ({}),
    change: patch => { changes.push(patch); },
    subscribe: () => () => {},
    revision: () => 0,
    platform: 'win32'
  });

  // 1. Progress() with progressOrb: true mounts ProgressOrb
  hookStates.clear(); currentComp = 'Progress'; hookIdx = 0;
  const onProgress = expand(panels.Progress());
  const onNodes = collect(onProgress);
  const onHeader = onNodes.find(n => n.props?.className === 'pt-progress-header');
  assert.ok(onHeader);
  assert.equal(onHeader.props['data-no-orb'], undefined);
  assert.ok(onNodes.find(n => n.props?.['data-testid'] === 'agy-progress-orb'));
  assert.ok(onNodes.find(n => n.type === 'canvas'));

  // 2. Progress() with progressOrb: false unmounts ProgressOrb cleanly (no canvas, no rAF, clean header children)
  rafScheduled = 0;
  opts = { ...opts, progressOrb: false };
  hookStates.clear(); currentComp = 'Progress'; hookIdx = 0;
  const offProgress = expand(panels.Progress());
  const offNodes = collect(offProgress);
  const offHeader = offNodes.find(n => n.props?.className === 'pt-progress-header');
  assert.ok(offHeader);
  assert.equal(offHeader.props['data-no-orb'], 'true');
  assert.equal(offNodes.find(n => n.props?.['data-testid'] === 'agy-progress-orb'), undefined);
  assert.equal(offNodes.find(n => n.type === 'canvas'), undefined);
  assert.equal(rafScheduled, 0, 'ProgressOrb off must not schedule any rAF');
  // Header children contain ONLY heading + percentage (no leftover orb wrapper)
  const truthyHeaderKids = offHeader.children.filter(Boolean);
  assert.deepEqual(truthyHeaderKids.map(c => c.props?.className), ['pt-progress-heading', 'pt-progress-pct']);

  // 3. Settings panel under Features shows progressOrb sub-drawer when progress is ON, triggers env.change, and hides when progress is OFF
  opts = { enabled: true, language: 'zh-CN', progress: true, progressOrb: true };
  hookStates.clear(); currentComp = 'Settings'; hookIdx = 0;
  let settingsTree = expand(panels.Settings());
  collect(settingsTree).find(n => n.props?.['data-testid'] === 'agy-settings-cat-features').props.onClick();
  currentComp = 'Settings'; hookIdx = 0;
  settingsTree = expand(panels.Settings());
  const settingsNodes = collect(settingsTree);
  const orbRow = settingsNodes.find(n => n.props?.['data-testid'] === 'agy-setting-row-progressOrb');
  const orbSwitch = settingsNodes.find(n => n.props?.['data-testid'] === 'agy-setting-progressOrb');
  assert.ok(orbRow);
  assert.ok(orbSwitch);
  assert.equal(orbSwitch.props.checked, true);
  orbSwitch.props.onCheckedChange(false);
  assert.deepEqual(JSON.parse(JSON.stringify(changes)), [{ progressOrb: false }]);

  opts = { enabled: true, language: 'zh-CN', progress: false, progressOrb: true };
  currentComp = 'Settings'; hookIdx = 0;
  const parentOffSettings = expand(panels.Settings());
  assert.equal(collect(parentOffSettings).find(n => n.props?.['data-testid'] === 'agy-setting-row-progressOrb'), undefined);
  assert.equal(collect(parentOffSettings).find(n => n.props?.['data-testid'] === 'agy-setting-progressOrb'), undefined);

  panels.dispose();
});

test('Issue #215 & PR #162: ProgressOrb keeps animating under prefers-reduced-motion:reduce while pausing on blur/hidden and stopping cleanly on unmount', () => {
  const panelsSrc = readFileSync('lib/native-panels.js', 'utf8');
  const docListeners = new Map();
  const winListeners = new Map();
  const addTo = (map, type, fn) => { if (!map.has(type)) map.set(type, new Set()); map.get(type).add(fn); };
  const removeFrom = (map, type, fn) => { map.get(type)?.delete(fn); };

  let focused = true;
  const doc = {
    hidden: false,
    hasFocus: () => focused,
    head: { children: [], append(el) { this.children.push(el); } },
    body: { append() {} },
    documentElement: { classList: { contains: () => false } },
    createElement: tag => ({ tagName: tag.toUpperCase(), dataset: {}, style: {}, remove() {} }),
    addEventListener: (type, fn) => addTo(docListeners, type, fn),
    removeEventListener: (type, fn) => removeFrom(docListeners, type, fn)
  };

  let reducedMotionListeners = 0;
  const matchMedia = q => ({
    matches: /prefers-reduced-motion:\s*reduce/i.test(q),
    addEventListener() { reducedMotionListeners++; },
    removeEventListener() { reducedMotionListeners = Math.max(0, reducedMotionListeners - 1); }
  });

  const rafQueue = new Map();
  let nextRaf = 1;
  let cancelledRafs = 0;
  const requestAnimationFrame = cb => {
    const id = nextRaf++;
    rafQueue.set(id, cb);
    return id;
  };
  const cancelAnimationFrame = id => {
    if (rafQueue.delete(id)) cancelledRafs++;
  };

  const frames = [];
  let currentFrameArcs = null;
  const canvasCtx = {
    clearRect() { currentFrameArcs = []; frames.push(currentFrameArcs); },
    save() {},
    restore() {},
    setTransform() {},
    beginPath() {},
    arc(x, y, r) { currentFrameArcs?.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000, Math.round(r * 1000) / 1000]); },
    fill() {},
    stroke() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    roundRect() {}
  };

  const refs = [];
  let refIdx = 0;
  const pendingEffects = [];
  const cleanups = [];
  const ctx = vm.createContext({
    document: doc,
    URL,
    devicePixelRatio: 2,
    matchMedia,
    window: {
      addEventListener: (type, fn) => addTo(winListeners, type, fn),
      removeEventListener: (type, fn) => removeFrom(winListeners, type, fn),
      matchMedia,
      devicePixelRatio: 2
    },
    requestAnimationFrame,
    cancelAnimationFrame,
    React: {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useRef: init => {
        const i = refIdx++;
        if (!(i in refs)) refs[i] = { current: init };
        return refs[i];
      },
      useEffect: fn => { pendingEffects.push(fn); },
      useSyncExternalStore: (_, g) => g()
    }
  });
  vm.runInContext(panelsSrc, ctx);

  const panels = ctx.__agyPanels({
    t: s => s,
    options: () => ({ enabled: true, language: 'zh-CN', progress: true, progressOrb: true }),
    state: () => null,
    subscribe: () => () => {},
    revision: () => 0
  });

  const runNextFrame = ts => {
    const first = rafQueue.entries().next().value;
    assert.ok(first, 'Expected scheduled ProgressOrb RAF frame');
    rafQueue.delete(first[0]);
    first[1](ts);
  };

  // 1. Animated mode mounts under prefers-reduced-motion: reduce -> schedules RAF & advances particles every frame
  refIdx = 0;
  const orbEl = panels.ProgressOrb({ status: 'running', phase: 'tool', phaseDetail: 'read_file', size: 40 });
  assert.equal(orbEl.props['data-orb-mode'], 'searching');
  orbEl.props.ref.current = { closest: () => null };
  orbEl.children[0].props.ref.current = { width: 0, height: 0, getContext: () => canvasCtx };
  for (const fn of pendingEffects.splice(0)) {
    const cleanup = fn();
    if (typeof cleanup === 'function') cleanups.push(cleanup);
  }

  assert.equal(reducedMotionListeners, 0, 'ProgressOrb must not subscribe to prefers-reduced-motion changes');
  assert.equal(rafQueue.size, 1, 'ProgressOrb must schedule RAF even when prefers-reduced-motion: reduce matches');
  runNextFrame(100);
  runNextFrame(132);
  runNextFrame(164);
  assert.equal(frames.length, 3);
  assert.ok(frames[0].length > 0 && frames[1].length > 0 && frames[2].length > 0);
  assert.notDeepEqual(frames[0], frames[1], 'Particle positions must advance between frames under prefers-reduced-motion: reduce');
  assert.notDeepEqual(frames[1], frames[2], 'Particle positions must continue animating smoothly');
  assert.equal(rafQueue.size, 1, 'ProgressOrb must keep scheduling next RAF frame while foregrounded');

  // 2. Window blur pauses RAF immediately (PR #162 battery/CPU optimization preserved)
  focused = false;
  for (const fn of [...(winListeners.get('blur') || [])]) fn();
  assert.equal(rafQueue.size, 0, 'blur must cancel scheduled RAF');
  assert.ok(cancelledRafs >= 1);

  // 3. Window focus resumes RAF and animation continues
  const framesBeforeFocus = frames.length;
  focused = true;
  for (const fn of [...(winListeners.get('focus') || [])]) fn();
  assert.equal(rafQueue.size, 1, 'focus must resume RAF');
  runNextFrame(500);
  assert.equal(frames.length, framesBeforeFocus + 1);
  assert.notDeepEqual(frames.at(-1), frames[framesBeforeFocus - 1]);

  // 4. Tab hidden pauses RAF immediately; becoming visible resumes RAF
  doc.hidden = true;
  for (const fn of [...(docListeners.get('visibilitychange') || [])]) fn();
  assert.equal(rafQueue.size, 0, 'document.hidden must cancel scheduled RAF');
  const framesBeforeShow = frames.length;
  doc.hidden = false;
  for (const fn of [...(docListeners.get('visibilitychange') || [])]) fn();
  assert.equal(rafQueue.size, 1, 'visibilitychange back to visible must resume RAF');
  runNextFrame(800);
  assert.equal(frames.length, framesBeforeShow + 1);

  // 5. Unmount cleanup (e.g. progressOrb toggled off) cancels RAF and detaches all listeners
  for (const cleanup of cleanups.splice(0)) cleanup();
  assert.equal(rafQueue.size, 0, 'unmount must cancel active RAF');
  assert.equal(docListeners.get('visibilitychange')?.size || 0, 0);
  assert.equal(winListeners.get('focus')?.size || 0, 0);
  assert.equal(winListeners.get('blur')?.size || 0, 0);

  // 6. Static terminal state still renders synchronously without scheduling RAF
  refs.length = 0; refIdx = 0; pendingEffects.length = 0;
  const doneEl = panels.ProgressOrb({ status: 'complete', size: 40 });
  assert.equal(doneEl.props['data-orb-mode'], 'complete');
  doneEl.props.ref.current = { closest: () => null };
  doneEl.children[0].props.ref.current = { width: 0, height: 0, getContext: () => canvasCtx };
  const framesBeforeStatic = frames.length;
  for (const fn of pendingEffects.splice(0)) {
    const cleanup = fn();
    if (typeof cleanup === 'function') cleanups.push(cleanup);
  }
  assert.equal(rafQueue.size, 0, 'Static complete orb must not schedule RAF on mount');
  assert.equal(frames.length, framesBeforeStatic + 1, 'Static complete orb must draw its initial target frame');
  for (const cleanup of cleanups.splice(0)) cleanup();

  panels.dispose();
});

test('same-version bundleHash mismatch disposes and re-initializes native-ui and native-client, while identical bundleHash stays idempotent', () => {
  const clientSource = readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8');
  const p = page(true);
  p.context.B = { createElement: () => ({}) };
  p.context.globalThis = p.context;

  // 1. Mount initial native-client + native-ui with bundleHash A
  p.context.__agyBundleHash = 'aaaaaaaaaaaaaaaa';
  vm.runInContext(clientSource, p.context);
  const adapterA = p.context.__agyNativeAdapter;
  assert.equal(adapterA.bundleHash, 'aaaaaaaaaaaaaaaa');
  assert.equal(adapterA.active, true);

  vm.runInContext(source, p.context);
  const uiA = p.context.__agyPowertools;
  assert.equal(uiA.bundleHash, 'aaaaaaaaaaaaaaaa');
  assert.equal(uiA.status.healthy, true);
  const nodesAfterA = p.nodes.length;

  // 2. Re-injecting with the SAME version and SAME bundleHash is a no-op (idempotent)
  vm.runInContext(clientSource, p.context);
  assert.equal(p.context.__agyNativeAdapter, adapterA);
  assert.equal(adapterA.active, true);
  vm.runInContext(source, p.context);
  assert.equal(p.context.__agyPowertools, uiA);
  assert.equal(p.nodes.length, nodesAfterA);

  // 3. Re-injecting with the SAME version and a DIFFERENT bundleHash disposes old instances and re-mounts cleanly
  p.context.__agyBundleHash = 'bbbbbbbbbbbbbbbb';
  vm.runInContext(clientSource, p.context);
  const adapterB = p.context.__agyNativeAdapter;
  assert.notEqual(adapterB, adapterA);
  assert.equal(adapterA.active, false);
  assert.equal(adapterB.active, true);
  assert.equal(adapterB.bundleHash, 'bbbbbbbbbbbbbbbb');

  let uiADisposed = false;
  const origDisposeA = uiA.dispose;
  uiA.dispose = () => { uiADisposed = true; origDisposeA(); };
  vm.runInContext(source, p.context);
  const uiB = p.context.__agyPowertools;
  assert.equal(uiADisposed, true);
  assert.notEqual(uiB, uiA);
  assert.equal(uiB.bundleHash, 'bbbbbbbbbbbbbbbb');
  assert.equal(uiB.status.healthy, true);
  assert.ok(p.nodes.length > nodesAfterA);

  uiB.dispose();
  assert.equal(p.context.__agyPowertools, undefined);
  assert.equal(adapterB.active, false);
});

test('native-client and native-ui wire manual OAuth authorization code fallback login and re-hydrate auth status on cancel (#195)', async () => {
  const clientSource = readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8');
  const p = page(true);
  p.context.B = { createElement: () => ({}) };
  p.context.URL = URL;
  p.context.globalThis = p.context;

  let snap = {
    active: false,
    authUrl: '',
    mode: 'none'
  };
  let currentEmail = 'alpha@example.com';
  const sessionListeners = [];
  const authCalls = [];
  let resolveRedirectLogin = null;
  let supportAuthCode = false;

  const authSvc = {
    getLoginSessionSnapshot: () => snap,
    onDidChangeLoginSession: cb => {
      sessionListeners.push(cb);
      return { dispose() { const i = sessionListeners.indexOf(cb); if (i >= 0) sessionListeners.splice(i, 1); } };
    },
    loginWithRedirect: () => {
      snap = { active: true, authUrl: 'https://accounts.google.com/o/oauth2/v2/auth?redirect_uri=http%3A%2F%2Flocalhost%3A4000%2Fauth%2Fcallback', mode: 'loopback' };
      for (const cb of sessionListeners) cb(snap);
      return new Promise(resolve => { resolveRedirectLogin = resolve; });
    },
    cancelLogin: async () => {
      authCalls.push('cancelLogin');
      snap = { active: false, authUrl: '', mode: 'none' };
    },
    checkCurrentAuthStatus: async () => {
      authCalls.push('checkCurrentAuthStatus');
    },
    refreshUserStatus: async () => {
      authCalls.push('refreshUserStatus');
    }
  };

  const storeState = {
    userStatus: {
      get email() { return currentEmail; },
      get name() { return currentEmail.split('@')[0]; },
      userTier: { id: 'g1-ultra-tier', name: 'Google AI Ultra' }
    }
  };
  const rootEl = {
    '__reactFiber$test': {
      tag: 10,
      type: {},
      memoizedProps: { value: { core: { authService: authSvc } } },
      return: {
        tag: 10,
        type: {},
        memoizedProps: { value: { store: { getState: () => storeState, dispatch() {} } } },
        return: {
          tag: 10,
          type: {},
          memoizedProps: {
            value: {
              forkConversation() {},
              retrieveUserQuotaSummary: async () => ({ response: { groups: [] } })
            }
          },
          return: null
        }
      }
    }
  };
  p.document.body.firstElementChild = rootEl;
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };

  let capturedEnv = null;
  p.context.__agyPanels = env => {
    capturedEnv = env;
    return { Page: () => null, Sidebar: () => null, AccountSwitcher: () => null, dispose() {} };
  };
  const hostCalls = [];
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    hostCalls.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, multiAccount: true, language: 'zh-CN' });
      } else if (req.method === 'accounts.prepareAdd') {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, backedUpId: 'acct-a', prevCredHash: 'H_A', prevRefreshHash: 'R_A', activeId: 'acct-a', accounts: [] });
      } else if (req.method === 'accounts.syncActive') {
        p.context.__agyPowertoolsReceive(req.id, { activeId: 'acct-b', accounts: [{ id: 'acct-b', email: currentEmail, hasCredential: true }] });
      } else if (req.method === 'accounts.completeAdd') {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, relaunching: false, manualRestartRequired: true, account: { id: 'acct-b', email: currentEmail }, activeId: 'acct-b', accounts: [{ id: 'acct-b', email: currentEmail, hasCredential: true }] });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };

  vm.runInContext(clientSource, p.context);
  const adapter = p.context.__agyNativeAdapter;
  adapter.installPage = () => true;
  vm.runInContext(source, p.context);
  assert.ok(capturedEnv);

  // 1. Without switchLoginToAuthCode & submitLoginAuthCode, canSwitchToAuthCode is false
  assert.equal(capturedEnv.loginSession().canSwitchToAuthCode, false);

  // 2. Enable authService manual auth-code methods and verify capability detection + event snapshots
  const switchCalls = [];
  const submitCalls = [];
  authSvc.switchLoginToAuthCode = async (openBrowser = false) => {
    switchCalls.push(openBrowser);
    snap = {
      active: true,
      authUrl: 'https://accounts.google.com/o/oauth2/v2/auth?redirect_uri=https%3A%2F%2Fantigravity.google%2Foauth-callback',
      mode: 'authCode'
    };
    for (const cb of sessionListeners) cb(snap);
    return snap;
  };
  authSvc.submitLoginAuthCode = async code => {
    submitCalls.push(code);
    if (code === 'expired-code') return { accepted: false, retryError: 'Authorization code expired' };
    supportAuthCode = true;
    currentEmail = 'beta@example.com';
    snap = { active: false, authUrl: '', mode: 'none' };
    resolveRedirectLogin?.();
    return { accepted: true };
  };

  const observedSessions = [];
  const unsub = capturedEnv.onLoginSessionChange(s => observedSessions.push({ ...s }));

  // Start add-account flow (keeps loginWithRedirect pending)
  const addPromise = capturedEnv.startAddAccount('WSL2 备用');
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(capturedEnv.loginSession().mode, 'loopback');
  assert.equal(capturedEnv.loginSession().canSwitchToAuthCode, true);
  assert.equal(observedSessions.at(-1)?.canSwitchToAuthCode, true);

  // Switch to auth-code mode: ALWAYS passes openBrowser = false
  const switched = await capturedEnv.switchLoginToAuthCode({ openBrowser: false });
  assert.deepEqual(switchCalls, [false]);
  assert.deepEqual({ ...switched }, {
    active: true,
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth?redirect_uri=https%3A%2F%2Fantigravity.google%2Foauth-callback',
    mode: 'authCode',
    canSwitchToAuthCode: true
  });

  // Empty code is rejected cleanly before hitting authService
  const emptyRes = await capturedEnv.submitLoginAuthCode('   ');
  assert.equal(emptyRes.accepted, false);
  assert.ok(emptyRes.retryError.length > 0);
  assert.equal(submitCalls.length, 0);

  // Plain invalid code surfaces retryError cleanly
  const badRes = await capturedEnv.submitLoginAuthCode('  expired-code  ');
  assert.deepEqual({ ...badRes }, { accepted: false, retryError: 'Authorization code expired' });
  assert.deepEqual(submitCalls, ['expired-code']);

  // URL without ?code= falls back to trimmed string
  authSvc.submitLoginAuthCode = async code => {
    submitCalls.push(code);
    if (code.startsWith('https://')) return { accepted: false, retryError: 'Missing code query param' };
    currentEmail = 'beta@example.com';
    snap = { active: false, authUrl: '', mode: 'none' };
    resolveRedirectLogin?.();
    return { accepted: true };
  };
  const noCodeUrlRes = await capturedEnv.submitLoginAuthCode('https://antigravity.google/oauth-callback?state=only');
  assert.deepEqual({ ...noCodeUrlRes }, { accepted: false, retryError: 'Missing code query param' });
  assert.equal(submitCalls.at(-1), 'https://antigravity.google/oauth-callback?state=only');

  // Full callback URL with ?code= extracts decoded code, resolves loginWithRedirect, and finishes startAddAccount -> completeAdd
  const okRes = await capturedEnv.submitLoginAuthCode('  https://antigravity.google/oauth-callback?state=xyz&code=4%2F0AeanS0validCode#done  ');
  assert.deepEqual({ ...okRes }, { accepted: true, retryError: '' });
  assert.equal(submitCalls.at(-1), '4/0AeanS0validCode');

  const completed = await addPromise;
  assert.equal(completed.ok, true);
  assert.equal(completed.account?.email, 'beta@example.com');
  assert.ok(hostCalls.some(c => c.method === 'accounts.completeAdd' && c.email === 'beta@example.com'));
  void supportAuthCode;
  unsub();

  // 3. cancelAccountLogin calls cancelLogin followed by checkCurrentAuthStatus and refreshUserStatus (even if checkCurrentAuthStatus rejects)
  authCalls.length = 0;
  authSvc.checkCurrentAuthStatus = async () => {
    authCalls.push('checkCurrentAuthStatus');
    throw new Error('transient status error');
  };
  const cancelRes = await capturedEnv.cancelAccountLogin();
  assert.equal(cancelRes, true);
  assert.deepEqual(authCalls, ['cancelLogin', 'checkCurrentAuthStatus', 'refreshUserStatus']);

  p.context.__agyPowertools.dispose();
  adapter.dispose();
});

test('PR #196 & Issue #208 native-ui wiring: zero-injection lazy-load when disabled, betaPromptEnhance mount contract & 48s timeout, and includeCliUsage dashboard refresh', async () => {
  const p = page(true);
  const hostCalls = [];
  const timeoutsRecorded = [];
  let mountedArgs = null;
  let disposeCalls = 0;
  let memoClears = 0;
  let cacheClearOk = false;
  let stored = {
    enabled: true,
    includeCliUsage: true,
    betaThinkingTranslate: false,
    betaComposerPredict: false,
    betaPromptEnhance: false,
    betaPromptEnhanceContext: true,
    betaPromptEnhanceHistory: false,
    betaPromptEnhanceGlobalRules: false,
    betaPromptEnhanceInstructions: '',
    betaAiEnhanceModel: '',
    language: 'zh-CN'
  };
  let env = null;
  let adapterReplaceResult = true;
  let adapterRestoreResult = true;

  p.context.setTimeout = (_fn, ms) => { timeoutsRecorded.push(ms); return timeoutsRecorded.length; };
  p.context.clearTimeout = () => {};
  p.context.__agyPanels = value => { env = value; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.workspaceUri = cid => `file:///ws/${cid || 'default'}`;
  p.context.__agyNativeAdapter.readComposerDraft = () => ({ text: 'draft', snapshot: { json: '{}' } });
  p.context.__agyNativeAdapter.replaceComposerText = () => adapterReplaceResult;
  p.context.__agyNativeAdapter.restoreComposerSnapshot = () => adapterRestoreResult;
  p.context.__agyInitialSettings = { ...stored };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    hostCalls.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'settings.set') {
        stored = { ...stored, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'beta.ensureLoaded') {
        p.context.__agyBetaAi = {
          mountBetaAi(args) {
            mountedArgs = args;
            return {
              sync() {},
              clearTranslationMemo() { memoClears++; },
              dispose() { disposeCalls++; }
            };
          }
        };
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      } else if (req.method === 'beta.enhancePrompt') {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, enhanced: 'enhanced draft' });
      } else if (req.method === 'beta.abortEnhance') {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, aborted: true });
      } else if (req.method === 'beta.clearTranslateCache') {
        p.context.__agyPowertoolsReceive(req.id, { ok: cacheClearOk });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, requests: [], errors: [] });
      }
    });
  };

  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  // 1. Zero-injection when all Beta AI toggles (including betaPromptEnhance) are false
  assert.equal(hostCalls.some(c => c.method === 'beta.ensureLoaded'), false);
  assert.equal(mountedArgs, null);

  // 2. Enabling betaPromptEnhance alone triggers lazy beta.ensureLoaded and passes full prompt-enhancer contract
  await env.change({ betaPromptEnhance: true });
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(hostCalls.filter(c => c.method === 'beta.ensureLoaded').length, 1);
  assert.ok(mountedArgs);
  assert.equal(mountedArgs.options().betaPromptEnhance, true);
  assert.equal(mountedArgs.options().betaPromptEnhanceContext, true);
  assert.equal(mountedArgs.options().betaPromptEnhanceHistory, false);
  assert.equal(mountedArgs.workspaceUri('c1'), 'file:///ws/c1');
  assert.deepEqual(mountedArgs.readComposerDraft({}), { text: 'draft', snapshot: { json: '{}' } });

  // Boolean failure propagation on draft write / snapshot restore
  assert.equal(mountedArgs.replaceComposerText('next', {}), true);
  adapterReplaceResult = false;
  assert.equal(mountedArgs.replaceComposerText('next', {}), false);
  assert.equal(mountedArgs.restoreComposerSnapshot({}, {}), true);
  adapterRestoreResult = false;
  assert.equal(mountedArgs.restoreComposerSnapshot({}, {}), false);

  // 48s UI timeout on enhancePrompt and 5s on abortEnhance
  timeoutsRecorded.length = 0;
  const enhRes = await mountedArgs.enhancePrompt({ reqId: 'e1', prompt: 'hi' });
  assert.equal(enhRes.ok, true);
  assert.ok(timeoutsRecorded.includes(48000));
  const abtRes = await mountedArgs.abortEnhance('e1');
  assert.equal(abtRes.aborted, true);

  assert.equal((await env.betaClearTranslateCache()).ok, false);
  assert.equal(memoClears, 0);
  cacheClearOk = true;
  assert.equal((await env.betaClearTranslateCache()).ok, true);
  assert.equal(memoClears, 1);

  // Disabling betaPromptEnhance disposes Beta AI immediately
  await env.change({ betaPromptEnhance: false });
  assert.equal(disposeCalls, 1);

  // 3. Issue #208: toggling includeCliUsage refreshes dashboard immediately
  const dashCallsBefore = hostCalls.filter(c => c.method === 'dashboard').length;
  await env.change({ includeCliUsage: false });
  await new Promise(r => setImmediate(r));
  assert.ok(hostCalls.filter(c => c.method === 'dashboard').length > dashCallsBefore);

  p.context.__agyPowertools.dispose();
});

test('PR #164 Office Preview lazy-loads only when enabled, guards in-flight ensureLoaded against disable/dispose races, and gates file context menu', async () => {
  const hostCalls = [];
  const timeoutsRecorded = [];
  const renderedTrees = [];
  let env = null;
  let stored = {
    enabled: true,
    fileContextMenu: true,
    officePreview: false,
    language: 'en'
  };
  let deferEnsureLoaded = false;
  let resolveDeferredEnsure = null;
  let officeSyncCalls = 0;
  let officeOpenCalls = 0;
  let officeDisposeCalls = 0;

  const p = page(true);
  p.document.body.appendChild = child => p.document.body.append(child);
  const activeOfficeTab = {
    getAttribute: name => name === 'data-testid' ? 'tab-file__sheet.xlsx' : null,
    textContent: 'sheet.xlsx'
  };
  p.document.querySelectorAll = sel => {
    if (String(sel).includes('[role="tab"]')) return [activeOfficeTab];
    return [];
  };
  p.context.window = { addEventListener() {}, innerWidth: 1280, innerHeight: 800 };
  p.context.setTimeout = (_fn, ms) => { timeoutsRecorded.push(ms); return timeoutsRecorded.length; };
  p.context.clearTimeout = () => {};
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: Symbol('Fragment'),
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useRef: init => ({ current: init }),
    useEffect: () => {},
    useLayoutEffect: () => {}
  };
  p.context.ReactDOM = {
    createRoot: () => ({
      render(tree) { renderedTrees.push(tree); },
      unmount() {}
    })
  };
  p.context.HC = props => props?.children;
  p.context.IC = 'IC';
  p.context.JC = 'JC';
  p.context.KC = 'KC';
  p.context.GC = 'GC';
  p.context.dq = 'dq';
  p.context.__agyPanels = value => { env = value; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.wrap = tree => tree;
  p.context.__agyInitialSettings = { ...stored };

  const installMockOfficeModule = () => {
    p.context.__agyLoadOfficeVendor = () => ({});
    p.context.__agyOfficePreview = {
      sync() { officeSyncCalls++; return true; },
      async openNativeTabOrSync() { officeOpenCalls++; return true; },
      isActive() { return officeSyncCalls > 0 || officeOpenCalls > 0; },
      dispose() { officeDisposeCalls++; }
    };
  };

  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    hostCalls.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'settings.set') {
        stored = { ...stored, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'office.ensureLoaded') {
        if (deferEnsureLoaded) {
          resolveDeferredEnsure = () => {
            if (p.context.__agyPowertools?.settings?.enabled && p.context.__agyPowertools?.settings?.officePreview === true) {
              installMockOfficeModule();
            }
            p.context.__agyPowertoolsReceive?.(req.id, { ok: true });
          };
          return;
        }
        installMockOfficeModule();
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, apps: [] });
      }
    });
  };

  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  // 1. Zero office.ensureLoaded calls while officePreview is false, even with an active .xlsx tab
  assert.equal(hostCalls.some(c => c.method === 'office.ensureLoaded'), false);

  const findTestId = (node, testId) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) return node.map(c => findTestId(c, testId)).find(Boolean) || null;
    if (typeof node.type === 'function') {
      return findTestId(node.type({ ...(node.props || {}), children: node.children }), testId);
    }
    if (node.props?.['data-testid'] === testId) return node;
    for (const child of node.children || []) {
      const hit = Array.isArray(child)
        ? child.map(c => findTestId(c, testId)).find(Boolean)
        : findTestId(child, testId);
      if (hit) return hit;
    }
    return null;
  };

  const contextMenuHandler = p.callbacks.get('contextmenu')[0];
  const makeLinkTarget = uri => ({
    closest: sel => String(sel).includes('a[href^="file://"]')
      ? { getAttribute: attr => attr === 'href' ? uri : null }
      : null
  });

  // 2. Context menu omits Office Preview item when officePreview is false
  renderedTrees.length = 0;
  contextMenuHandler({
    clientX: 20, clientY: 30,
    target: makeLinkTarget('file:///ws/sheet.xlsx'),
    preventDefault() {}, stopPropagation() {}
  });
  assert.equal(findTestId(renderedTrees.at(-1), 'agy-file-office-preview'), null);

  // 3. In-flight ensureLoaded race: turning officePreview off before ensureLoaded resolves must NOT mount/sync/open
  deferEnsureLoaded = true;
  await env.change({ officePreview: true });
  assert.equal(hostCalls.filter(c => c.method === 'office.ensureLoaded').length, 1);
  assert.ok(timeoutsRecorded.includes(15000));

  for (const [ext, label] of [
    ['xlsx', 'Preview spreadsheet'],
    ['csv', 'Preview spreadsheet'],
    ['tsv', 'Preview spreadsheet'],
    ['docx', 'Preview document'],
    ['xls', null],
    ['doc', null]
  ]) {
    renderedTrees.length = 0;
    contextMenuHandler({
      clientX: 20, clientY: 30,
      target: makeLinkTarget('file:///ws/report.' + ext),
      preventDefault() {}, stopPropagation() {}
    });
    const menuItem = findTestId(renderedTrees.at(-1), 'agy-file-office-preview');
    assert.deepEqual(menuItem?.children ?? null, label ? [label] : null, ext);
  }

  for (const ext of ['xls', 'doc']) {
    let intercepted = false;
    const link = { getAttribute: attr => attr === 'href' ? 'file:///ws/report.' + ext : null };
    for (const handler of p.callbacks.get('click')) {
      handler({
        button: 0,
        target: { closest: sel => sel.includes('[data-testid="agent-response"]') ? link : null },
        preventDefault() { intercepted = true; },
        stopPropagation() { intercepted = true; }
      });
    }
    assert.equal(intercepted, false, ext);
  }

  // Turn officePreview off BEFORE in-flight ensureLoaded resolves (even if module was injected just before toggle)
  installMockOfficeModule();
  await env.change({ officePreview: false });
  assert.ok(officeDisposeCalls >= 1);
  resolveDeferredEnsure();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(officeSyncCalls, 0);
  assert.equal(officeOpenCalls, 0);
  delete p.context.__agyOfficePreview;
  delete p.context.__agyLoadOfficeVendor;

  // 4. In-flight ensureLoaded race on dispose(): late response cleans up globals and never mounts
  resolveDeferredEnsure = null;
  await env.change({ officePreview: true });
  assert.equal(typeof resolveDeferredEnsure, 'function');
  p.context.__agyPowertools.dispose();
  resolveDeferredEnsure();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(officeSyncCalls, 0);
  assert.equal(officeOpenCalls, 0);
  assert.equal(p.context.__agyOfficePreview, undefined);
  assert.equal(p.context.__agyLoadOfficeVendor, undefined);
});

test('Overview model statistics table displays Avg TTFT column after Cost with buffered-tail filtering, en/zh-CN headers, and dash for missing samples', () => {
  const panelsSrc = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const dashboardSrc = readFileSync(new URL('../lib/dashboard.mjs', import.meta.url), 'utf8').replace(/\bexport\s+/g, '');
  const i18nSrc = readFileSync(new URL('../lib/native-i18n.js', import.meta.url), 'utf8');
  const now = Date.now();
  const dashboardData = {
    activeAccountEmail: '',
    accountEmails: [],
    devices: [],
    requests: [
      {
        id: 'r1',
        conversationId: 'c1',
        model: 'Gemini 4 Hydrogen (High)',
        timestampMs: now - 1000,
        inputTokens: 1000,
        cacheReadTokens: 2000,
        outputTokens: 500,
        status: 'success',
        tps: 200,
        ttftMs: 1240,
        streamingMs: 2500,
        durationMs: 3740,
        costUsd: 0.12
      },
      {
        id: 'r2',
        conversationId: 'c1',
        model: 'Gemini 4 Hydrogen (Medium)',
        timestampMs: now - 2000,
        inputTokens: 500,
        cacheReadTokens: 500,
        outputTokens: 300,
        status: 'success',
        tps: 180,
        ttftMs: 2260,
        streamingMs: 1667,
        durationMs: 3927,
        costUsd: 0.08
      },
      {
        id: 'r2b',
        conversationId: 'c1',
        model: 'Gemini 4 Hydrogen (High)',
        timestampMs: now - 2200,
        inputTokens: 400,
        cacheReadTokens: 0,
        outputTokens: 1000,
        status: 'success',
        tps: 40,
        ttftMs: 25000,
        streamingMs: 100,
        durationMs: 25100,
        tpsMode: 'whole',
        costUsd: 0.06
      },
      {
        id: 'r3',
        conversationId: 'c2',
        model: 'Gemini 4 Carbon (High)',
        timestampMs: now - 2500,
        inputTokens: 600,
        cacheReadTokens: 0,
        outputTokens: 900,
        status: 'success',
        tps: 63,
        ttftMs: 14200,
        streamingMs: 100,
        durationMs: 14300,
        tpsMode: 'whole',
        costUsd: 0.07
      },
      {
        id: 'r4',
        conversationId: 'c3',
        model: 'Gemini 4 Neon (High)',
        timestampMs: now - 3000,
        inputTokens: 400,
        cacheReadTokens: 0,
        outputTokens: 100,
        status: 'success',
        tps: 100,
        ttftMs: null,
        streamingMs: 1000,
        durationMs: 1000,
        costUsd: 0.05
      },
      {
        id: 'r5',
        conversationId: 'c3',
        model: 'Gemini 4 Neon (Medium)',
        timestampMs: now - 3200,
        inputTokens: 100,
        cacheReadTokens: 0,
        outputTokens: 50,
        status: 'success',
        tps: 50,
        ttftMs: 0,
        streamingMs: 1000,
        durationMs: 1000,
        costUsd: 0.01
      }
    ],
    errors: []
  };

  let slotIdx = 0;
  const states = new Map();
  const ctx = vm.createContext({
    document: {
      head: { append() {} },
      createElement: () => ({ dataset: {}, textContent: '', remove() {} }),
      createTreeWalker: () => ({ nextNode: () => null }),
      querySelectorAll: () => []
    },
    NodeFilter: { SHOW_TEXT: 4 },
    MutationObserver: class { observe() {} disconnect() {} },
    URL,
    window: { addEventListener() {}, removeEventListener() {} },
    navigator: { platform: 'Linux', userAgent: '' },
    location: { pathname: '/powertools' },
    setTimeout: () => 1,
    clearTimeout() {},
    __agyToZhTw: toZhTw,
    React: {
      Fragment: Symbol('Fragment'),
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useState: init => {
        const key = `slot:${slotIdx++}`;
        if (!states.has(key)) states.set(key, typeof init === 'function' ? init() : init);
        return [states.get(key), next => { states.set(key, typeof next === 'function' ? next(states.get(key)) : next); }];
      },
      useEffect: () => {},
      useRef: v => ({ current: v }),
      useMemo: fn => fn(),
      useCallback: fn => fn,
      useSyncExternalStore: (_, g) => g()
    },
    HC: ({ children }) => children,
    IC: ({ children }) => children,
    JC: ({ children }) => children,
    KC: ({ children }) => children,
    GC: ({ children }) => children,
    kT: ({ children }) => children,
    lT: ({ children }) => children,
    mT: ({ children }) => children,
    nT: props => ({ type: 'menu-item', props, children: props.children || [] }),
    Uy: props => ({ type: 'button', props, children: props.children || [] }),
    XP: props => ({ type: 'switch', props, children: [] }),
    UP: props => ({ type: 'row', props, children: [props.label] }),
    TP: ({ children }) => ({ type: 'card', props: {}, children }),
    VP: ({ children }) => ({ type: 'section', props: {}, children }),
    dq: props => ({ type: 'icon', props, children: [] }),
    Sy: ({ children }) => children,
    Wz: ({ children }) => children
  });
  vm.runInContext(`(() => { ${dashboardSrc}; globalThis.__agyDashboard = { modelIdentity, timestampToMs, resolveWeeklyQuotaWindow, dateRange, summarizeRequests, subscriptionIdentity, distributionModels, summarizeDevices, distributionDevices, annotateCacheAnomalies, isBufferedTailFlush, resolveRequestSpeed, robustPeakTps }; })();`, ctx);
  vm.runInContext(i18nSrc, ctx);
  vm.runInContext(panelsSrc, ctx);

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: Array.isArray(node.children) ? node.children.map(expand) : node.children };
  };
  const collectByTag = (node, tag, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { node.forEach(n => collectByTag(n, tag, acc)); return acc; }
    if (node.type === tag) acc.push(node);
    if (node.children) collectByTag(node.children, tag, acc);
    return acc;
  };
  const findById = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const n of node) { const hit = findById(n, id); if (hit) return hit; } return null; }
    if (node.props?.['data-testid'] === id) return node;
    return node.children ? findById(node.children, id) : null;
  };
  const collectAllById = (node, id, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { node.forEach(n => collectAllById(n, id, acc)); return acc; }
    if (node.props?.['data-testid'] === id) acc.push(node);
    if (node.children) collectAllById(node.children, id, acc);
    return acc;
  };
  const textOf = node => {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(textOf).join('');
    return node.children ? textOf(node.children) : '';
  };

  let lang = 'en';
  const panels = ctx.__agyPanels({
    adapter: { router: () => ({ navigate() {} }) },
    t: s => ctx.__agyI18n.t(s, lang),
    version: '2.19.5',
    platform: 'linux',
    defaults: { enabled: true, language: 'en' },
    project: { name: 'Agy Powertools', githubUrl: '', subscriptionUrl: '' },
    options: () => ({ enabled: true, language: lang, overviewRange: 'today' }),
    dashboard: () => dashboardData,
    state: () => null,
    capabilities: () => ({ models: [] }),
    subscribe: () => () => {},
    revision: () => 0
  });

  slotIdx = 0;
  const enTree = expand({ type: panels.Overview, props: { dashboard: dashboardData }, children: [] });
  const enTable = findById(enTree, 'agy-model-statistics');
  assert.ok(enTable);
  const enHeaders = collectByTag(enTable, 'th').map(th => textOf(th).trim());
  const costIdx = enHeaders.indexOf('Cost');
  assert.ok(costIdx >= 0);
  assert.equal(enHeaders[costIdx + 1], 'Avg TTFT');
  assert.equal(enHeaders[costIdx + 2], 'Average speed');
  const rows = collectByTag(collectByTag(enTable, 'tbody')[0], 'tr');
  assert.equal(rows.length, 3);
  const rowCells = rows.map(tr => collectByTag(tr, 'td').map(td => textOf(td).trim()));
  assert.equal(rowCells[0][costIdx + 1], '1.8s');
  assert.equal(rowCells[1][costIdx + 1], '14.2s');
  assert.equal(rowCells[2][costIdx + 1], '-');
  assert.deepEqual(
    collectAllById(enTable, 'agy-model-avg-ttft').map(td => textOf(td).trim()),
    ['1.8s', '14.2s', '-']
  );

  lang = 'zh-CN';
  slotIdx = 0;
  const zhTree = expand({ type: panels.Overview, props: { dashboard: dashboardData }, children: [] });
  const zhHeaders = collectByTag(findById(zhTree, 'agy-model-statistics'), 'th').map(th => textOf(th).trim());
  const zhCostIdx = zhHeaders.indexOf('费用');
  assert.ok(zhCostIdx >= 0);
  assert.equal(zhHeaders[zhCostIdx + 1], '平均首字');
  assert.equal(zhHeaders[zhCostIdx + 2], '平均速度');

  panels.dispose();
});

test('Issue #248: active built-in browser tab switches to sibling non-browser native tab without clearing auxSubagentSelected (sync & async React commit)', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-browser-t1';
  p.context.innerWidth = 1440;
  const timers = new Map();
  let nextTimerId = 1;
  p.context.setTimeout = (fn, ms = 0) => {
    const id = nextTimerId++;
    timers.set(id, { fn, ms });
    return id;
  };
  p.context.clearTimeout = id => { timers.delete(id); };
  const flushShortTimers = (maxMs = 200) => {
    for (const [id, entry] of [...timers.entries()]) {
      if (entry.ms <= maxMs) {
        timers.delete(id);
        entry.fn();
      }
    }
  };

  let env = null;
  const navigated = [];
  let browserActive = true;
  let asyncSwitchMode = false;
  let browserTabClicks = 0;
  let reviewTabClicks = 0;
  let closeBtnClicks = 0;
  let newTabClicks = 0;

  const makeEl = (tag = 'div', width = 0, opts = {}) => {
    const attrs = new Map(Object.entries(opts.attrs || {}));
    const styleMap = new Map();
    const listeners = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      nodeType: 1,
      _width: width,
      _left: 0,
      dataset: { ...(opts.dataset || {}) },
      className: opts.className || '',
      textContent: opts.textContent || '',
      children: [],
      parentElement: null,
      nextElementSibling: null,
      nextSibling: null,
      isConnected: true,
      style: {
        setProperty(k, v) { styleMap.set(k, String(v)); },
        getPropertyValue(k) { return styleMap.get(k) || ''; },
        removeProperty(k) { styleMap.delete(k); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      getBoundingClientRect() { return { left: this._left, right: this._left + this._width, width: this._width, height: 32, top: 0, bottom: 32 }; },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
      dispatchClick(target) {
        for (const fn of listeners.get('click') || []) fn({ target });
      },
      closest(sel) {
        if (sel.includes('agy-ext-aux-tab') && this.getAttribute('data-testid') === 'agy-ext-aux-tab') return this;
        if (sel.includes('data-agy-powertools-root') && (this.dataset?.agyPowertoolsRoot || this.hasAttribute('data-agy-powertools-root'))) return this;
        return this.parentElement?.closest?.(sel) || null;
      },
      insertBefore(node, before) {
        const idx = this.children.indexOf(node);
        if (idx >= 0) this.children.splice(idx, 1);
        node.parentElement = this;
        node.isConnected = true;
        node.remove = () => {
          const pos = this.children.indexOf(node);
          if (pos >= 0) this.children.splice(pos, 1);
          node.isConnected = false;
          node.parentElement = null;
        };
        if (before && this.children.includes(before)) this.children.splice(this.children.indexOf(before), 0, node);
        else this.children.push(node);
        for (let i = 0; i < this.children.length; i++) {
          this.children[i].nextSibling = this.children[i + 1] || null;
          this.children[i].nextElementSibling = this.children[i + 1] || null;
        }
        return node;
      },
      querySelector() { return null; },
      querySelectorAll() { return []; }
    };
    return el;
  };

  const origCreate = p.document.createElement.bind(p.document);
  p.document.createElement = tag => {
    const raw = origCreate(tag);
    if (!raw.setAttribute) return makeEl(tag, 0);
    return raw;
  };

  const auxSplit = makeEl('div', 1440);
  const chatPane = makeEl('div', 700);
  const nativeSash = makeEl('div', 0);
  const nativeAux = makeEl('div', 740);
  nativeAux._left = 700;
  const tabBar = makeEl('div', 740, { className: 'agy-layout-vars shrink-0 flex items-center border-b' });
  const tabStrip = makeEl('div', 600, { className: 'flex items-center overflow-x-auto' });
  const auxBody = makeEl('div', 740, { className: 'flex-grow basis-0 overflow-hidden' });
  const browserUrlBar = makeEl('div', 680, { attrs: { 'data-testid': 'browser-url-bar' } });
  auxBody.querySelector = sel => (sel === '[data-testid="browser-url-bar"]' && browserActive ? browserUrlBar : null);

  // Native active browser tab wrapper (with inner close button)
  const browserTab = makeEl('div', 140, { attrs: { 'data-state': 'active', 'data-testid': 'aux-tab-browser' }, textContent: 'Browser' });
  const browserCloseBtn = makeEl('button', 18, { attrs: { 'aria-label': 'Close tab', 'data-testid': 'aux-tab-close' }, textContent: '×' });
  browserCloseBtn.click = () => { closeBtnClicks++; tabBar.dispatchClick(browserCloseBtn); };
  browserTab.insertBefore(browserCloseBtn, null);
  browserTab.click = () => {
    browserTabClicks++;
    tabBar.dispatchClick(browserTab);
    browserActive = true;
    browserTab.setAttribute('data-state', 'active');
    reviewTab.setAttribute('data-state', 'inactive');
  };

  // Native inactive sibling non-browser tab wrapper (close button placed first to ensure close button is skipped)
  const reviewTab = makeEl('div', 120, { attrs: { 'data-state': 'inactive', 'data-testid': 'aux-tab-review' }, textContent: 'Review' });
  const reviewCloseBtn = makeEl('button', 18, { attrs: { 'aria-label': 'Close tab', 'data-testid': 'aux-tab-close' }, textContent: '×' });
  reviewCloseBtn.click = () => { closeBtnClicks++; tabBar.dispatchClick(reviewCloseBtn); };
  const reviewTriggerBtn = makeEl('button', 96, { textContent: 'Review' });
  reviewTriggerBtn.click = () => {
    reviewTabClicks++;
    // Real DOM capture phase delivers click to tabBar BEFORE target handler runs
    tabBar.dispatchClick(reviewTriggerBtn);
    const commitSwitch = () => {
      browserActive = false;
      browserTab.setAttribute('data-state', 'inactive');
      reviewTab.setAttribute('data-state', 'active');
    };
    if (asyncSwitchMode) queueMicrotask(commitSwitch);
    else commitSwitch();
  };
  reviewTab.insertBefore(reviewCloseBtn, null);
  reviewTab.insertBefore(reviewTriggerBtn, null);
  reviewTab.querySelectorAll = () => [reviewCloseBtn, reviewTriggerBtn];

  // Native '+' new-tab button inside tabStrip (must never be clicked)
  const newTabBtn = makeEl('button', 24, { attrs: { 'aria-label': 'New tab', 'data-testid': 'new-tab-button' }, textContent: '+' });
  newTabBtn.click = () => { newTabClicks++; tabBar.dispatchClick(newTabBtn); };

  tabStrip.insertBefore(browserTab, null);
  tabStrip.insertBefore(reviewTab, null);
  tabStrip.insertBefore(newTabBtn, null);
  tabBar.querySelector = sel => sel === '.overflow-x-auto' ? tabStrip : null;
  tabBar.nextElementSibling = auxBody;
  nativeAux.querySelector = sel => sel.includes('border-b') ? tabBar : null;
  auxSplit.children.push(chatPane, nativeSash, nativeAux);

  p.document.querySelector = sel => sel === '[data-testid="aux-pane-split"]' ? auxSplit : null;
  p.context.getComputedStyle = () => ({ display: 'flex', visibility: 'visible' });
  p.context.React = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }) };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.router = () => ({ navigate: async opts => { navigated.push(opts?.to || ''); } });
  p.context.__agyPanels = value => {
    env = value;
    return {
      Page: () => null,
      Sidebar: () => null,
      AuxSubagentTab: props => ({ kind: 'tab', props }),
      DockedSubagentPane: props => ({ kind: 'docked', props }),
      SubagentWorkspaceView: props => ({ kind: 'ws', props }),
      dispose() {}
    };
  };

  const currentSettings = { enabled: true, externalSubagents: true };
  p.context.__agyInitialSettings = currentSettings;
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => p.context.__agyPowertoolsReceive?.(req.id, req.method === 'settings.get' ? currentSettings : {}));
  };

  vm.runInContext(source, p.context);
  try {
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));

    // 1. Opening subagent while browser tab is active switches to sibling Review tab without clearing auxSubagentSelected
    env.openExternalSubagent('sub_browser_t1', { role: 'Reviewer' });
    assert.equal(reviewTabClicks, 1, 'Clicks sibling non-browser native tab once');
    assert.equal(browserTabClicks, 0, 'Never clicks active browser tab');
    assert.equal(closeBtnClicks, 0, 'Never clicks tab close buttons');
    assert.equal(newTabClicks, 0, 'Never clicks new-tab button');
    assert.equal(browserActive, false, 'Antigravity switched away from built-in browser tab');
    assert.equal(env.isAuxSubagentSelected(), true, 'suppressAuxTabDeactivate guard keeps auxSubagentSelected true');
    assert.equal(navigated.length, 0, 'Stays docked instead of navigating to fullscreen');
    assert.ok(auxBody.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-pane'), 'Docked subagent body mounts inside auxBody');
    assert.ok(tabStrip.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-tab'), 'Tab pill mounts in tabStrip');
    assert.equal(tabStrip.getAttribute('data-agy-ext-tab-active'), '1');
    assert.equal(auxBody.getAttribute('data-agy-ext-aux-body'), '1');

    // 2. Real user click back on browser tab still deactivates auxSubagentSelected (guard was properly reset in finally)
    browserTab.click();
    assert.equal(browserActive, true);
    assert.equal(env.isAuxSubagentSelected(), false, 'User click on browser tab deactivates docked subagent');
    assert.equal(auxBody.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-pane'), false);
    assert.ok(tabStrip.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-tab'), 'Tab pill remains clickable');

    // 3. Re-activating ext-aux-tab when Antigravity commits tab switch asynchronously (React 18 batched commit) stays docked cleanly
    asyncSwitchMode = true;
    env.activateAuxSubagentTab();
    assert.equal(reviewTabClicks, 2, 'Clicking ext-aux-tab triggers Tier 1 sibling tab click');
    await new Promise(r => setImmediate(r));
    flushShortTimers();
    assert.equal(browserActive, false, 'Async tab switch cleared browser-url-bar');
    assert.equal(navigated.length, 0, 'Async React commit must NOT falsely fall back to fullscreen');
    assert.equal(env.isAuxSubagentSelected(), true, 'Docked subagent stays selected after async tab switch');
    assert.ok(auxBody.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-pane'));
  } finally {
    p.context.__agyPowertools?.dispose?.();
  }
});

test('Issue #248: sole built-in browser tab falls back to fullscreen on explicit open/tab-click, stays non-intrusive on passive restore, and handles failed sibling switch', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-a';
  p.context.innerWidth = 1440;
  const timers = new Map();
  let nextTimerId = 1;
  p.context.setTimeout = (fn, ms = 0) => {
    const id = nextTimerId++;
    timers.set(id, { fn, ms });
    return id;
  };
  p.context.clearTimeout = id => { timers.delete(id); };
  const flushShortTimers = (maxMs = 200) => {
    for (const [id, entry] of [...timers.entries()]) {
      if (entry.ms <= maxMs) {
        timers.delete(id);
        entry.fn();
      }
    }
  };

  let env = null;
  const navigated = [];
  let browserActive = true;
  let browserTabClicks = 0;
  let closeBtnClicks = 0;
  let dudTabClicks = 0;

  const makeEl = (tag = 'div', width = 0, opts = {}) => {
    const attrs = new Map(Object.entries(opts.attrs || {}));
    const styleMap = new Map();
    const listeners = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      nodeType: 1,
      _width: width,
      _left: 0,
      dataset: { ...(opts.dataset || {}) },
      className: opts.className || '',
      textContent: opts.textContent || '',
      children: [],
      parentElement: null,
      nextElementSibling: null,
      nextSibling: null,
      isConnected: true,
      style: {
        setProperty(k, v) { styleMap.set(k, String(v)); },
        getPropertyValue(k) { return styleMap.get(k) || ''; },
        removeProperty(k) { styleMap.delete(k); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      getBoundingClientRect() { return { left: this._left, right: this._left + this._width, width: this._width, height: 32, top: 0, bottom: 32 }; },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
      dispatchClick(target) {
        for (const fn of listeners.get('click') || []) fn({ target });
      },
      closest(sel) {
        if (sel.includes('agy-ext-aux-tab') && this.getAttribute('data-testid') === 'agy-ext-aux-tab') return this;
        if (sel.includes('data-agy-powertools-root') && (this.dataset?.agyPowertoolsRoot || this.hasAttribute('data-agy-powertools-root'))) return this;
        return this.parentElement?.closest?.(sel) || null;
      },
      insertBefore(node, before) {
        const idx = this.children.indexOf(node);
        if (idx >= 0) this.children.splice(idx, 1);
        node.parentElement = this;
        node.isConnected = true;
        node.remove = () => {
          const pos = this.children.indexOf(node);
          if (pos >= 0) this.children.splice(pos, 1);
          node.isConnected = false;
          node.parentElement = null;
        };
        if (before && this.children.includes(before)) this.children.splice(this.children.indexOf(before), 0, node);
        else this.children.push(node);
        for (let i = 0; i < this.children.length; i++) {
          this.children[i].nextSibling = this.children[i + 1] || null;
          this.children[i].nextElementSibling = this.children[i + 1] || null;
        }
        return node;
      },
      querySelector() { return null; },
      querySelectorAll() { return []; }
    };
    return el;
  };

  const origCreate = p.document.createElement.bind(p.document);
  p.document.createElement = tag => {
    const raw = origCreate(tag);
    if (!raw.setAttribute) return makeEl(tag, 0);
    return raw;
  };

  const auxSplit = makeEl('div', 1440);
  const chatPane = makeEl('div', 700);
  const nativeSash = makeEl('div', 0);
  const nativeAux = makeEl('div', 740);
  nativeAux._left = 700;
  const tabBar = makeEl('div', 740, { className: 'agy-layout-vars shrink-0 flex items-center border-b' });
  const tabStrip = makeEl('div', 600, { className: 'flex items-center overflow-x-auto' });
  const auxBody = makeEl('div', 740, { className: 'flex-grow basis-0 overflow-hidden' });
  const browserUrlBar = makeEl('div', 680, { attrs: { 'data-testid': 'browser-url-bar' } });
  auxBody.querySelector = sel => (sel === '[data-testid="browser-url-bar"]' && browserActive ? browserUrlBar : null);

  const browserTab = makeEl('button', 140, { attrs: { role: 'tab', 'aria-selected': 'true', 'data-testid': 'aux-tab-browser' }, textContent: 'Browser' });
  browserTab.click = () => { browserTabClicks++; tabBar.dispatchClick(browserTab); };
  const closeOnlyBtn = makeEl('button', 18, { attrs: { 'aria-label': 'Close tab' }, textContent: '×' });
  closeOnlyBtn.click = () => { closeBtnClicks++; tabBar.dispatchClick(closeOnlyBtn); };

  tabStrip.insertBefore(browserTab, null);
  tabStrip.insertBefore(closeOnlyBtn, null);
  tabBar.querySelector = sel => sel === '.overflow-x-auto' ? tabStrip : null;
  tabBar.nextElementSibling = auxBody;
  nativeAux.querySelector = sel => sel.includes('border-b') ? tabBar : null;
  auxSplit.children.push(chatPane, nativeSash, nativeAux);

  p.document.querySelector = sel => sel === '[data-testid="aux-pane-split"]' ? auxSplit : null;
  p.context.getComputedStyle = () => ({ display: 'flex', visibility: 'visible' });
  p.context.React = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }) };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.router = () => ({ navigate: async opts => { navigated.push(opts?.to || ''); } });
  p.context.__agyPanels = value => {
    env = value;
    return {
      Page: () => null,
      Sidebar: () => null,
      AuxSubagentTab: props => ({ kind: 'tab', props }),
      DockedSubagentPane: props => ({ kind: 'docked', props }),
      SubagentWorkspaceView: props => ({ kind: 'ws', props }),
      dispose() {}
    };
  };

  const workersByConv = {
    'conv-a': {
      ok: true,
      conversationId: 'conv-a',
      active: [{ sessionId: 'sub_passive_a', parentConversationId: 'conv-a', role: 'Passive Worker', status: 'running' }],
      recent: []
    },
    'conv-b': { ok: true, conversationId: 'conv-b', active: [], recent: [] }
  };
  const currentSettings = { enabled: true, externalSubagents: true };
  p.context.__agyInitialSettings = currentSettings;
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') p.context.__agyPowertoolsReceive?.(req.id, currentSettings);
      else if (req.method === 'state') p.context.__agyPowertoolsReceive?.(req.id, { conversationId: req.conversationId, turns: [], requests: [] });
      else if (req.method === 'external.workers.status') p.context.__agyPowertoolsReceive?.(req.id, workersByConv[req.conversationId] || { ok: true, active: [], recent: [] });
      else p.context.__agyPowertoolsReceive?.(req.id, { ok: true });
    });
  };

  vm.runInContext(source, p.context);
  try {
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));

    // 1. Explicit open when built-in browser tab is the ONLY native tab -> falls back immediately to Fullscreen workspace
    env.openExternalSubagent('sub_sole_browser', { role: 'Solo Worker' });
    assert.equal(browserTabClicks, 0);
    assert.equal(closeBtnClicks, 0);
    assert.deepEqual(navigated, ['/powertools'], 'Falls back to Fullscreen workspace on sole browser tab');
    assert.equal(env.consumeRequestedExternalSubagent(), 'sub_sole_browser');
    assert.equal(env.externalReturnPath(), '/c/conv-a');
    assert.equal(env.isAuxSubagentSelected(), false, 'auxSubagentSelected stays off so no occluded overlay remains');
    assert.equal(env.activeAuxSubagent(), '');
    assert.equal(auxBody.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-pane'), false);
    assert.equal(tabStrip.hasAttribute('data-agy-ext-tab-active'), false);
    assert.equal(auxBody.hasAttribute('data-agy-ext-aux-body'), false);

    // 2. Passive conversation-switch restore with sole browser tab must NOT hijack screen into fullscreen
    navigated.length = 0;
    browserActive = false; // Dock normally on conv-a first
    env.openExternalSubagent('sub_passive_a', { role: 'Passive Worker', status: 'running' });
    assert.equal(env.isAuxSubagentSelected(), true);
    // Switch conv-a -> conv-b (empty)
    p.context.location.pathname = '/c/conv-b';
    await env.refreshState();
    await new Promise(r => setImmediate(r));
    assert.equal(env.activeAuxSubagent(), '');
    // Now browser tab is active and sole native tab when switching back conv-b -> conv-a
    browserActive = true;
    p.context.location.pathname = '/c/conv-a';
    await env.refreshState();
    await new Promise(r => setImmediate(r));
    assert.equal(navigated.length, 0, 'Passive restore must NOT unexpectedly hijack user into fullscreen');
    assert.equal(env.activeAuxSubagent(), 'sub_passive_a');
    assert.equal(env.isAuxSubagentSelected(), false, 'Passive restore deactivates docked overlay instead of showing occluded pane');
    assert.equal(auxBody.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-pane'), false);
    assert.equal(tabStrip.hasAttribute('data-agy-ext-tab-active'), false);
    assert.ok(tabStrip.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-tab'), 'Keeps ext-aux-tab pill clickable in tabStrip');

    // 3. Clicking the kept ext-aux-tab pill explicitly while sole browser tab is active opens Fullscreen (zero dead clicks!)
    env.activateAuxSubagentTab();
    assert.deepEqual(navigated, ['/powertools'], 'Explicit click on ext-aux-tab falls back to Fullscreen');
    assert.equal(env.consumeRequestedExternalSubagent(), 'sub_passive_a');
    assert.equal(env.isAuxSubagentSelected(), false);

    // 4. Clicking a sibling tab that fails to clear [data-testid="browser-url-bar"] falls back cleanly to Fullscreen
    navigated.length = 0;
    const dudTab = makeEl('button', 110, { attrs: { role: 'tab', 'aria-selected': 'false' }, textContent: 'Inert Tab' });
    dudTab.click = () => {
      dudTabClicks++;
      tabBar.dispatchClick(dudTab);
      // Intentionally does NOT clear browserActive / browser-url-bar
    };
    tabStrip.insertBefore(dudTab, null);
    env.openExternalSubagent('sub_browser_stuck', { role: 'Stuck Worker' });
    assert.equal(dudTabClicks, 1, 'Tries clicking sibling tab first');
    await new Promise(r => setImmediate(r));
    flushShortTimers();
    assert.deepEqual(navigated, ['/powertools'], 'Falls back to Fullscreen when sibling click did not clear browser-url-bar');
    assert.equal(env.consumeRequestedExternalSubagent(), 'sub_browser_stuck');
    assert.equal(env.isAuxSubagentSelected(), false);
    assert.equal(auxBody.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-pane'), false);
  } finally {
    p.context.__agyPowertools?.dispose?.();
  }
});

test('Issue #248: non-browser active native aux tab preserves unchanged docked behavior without clicking sibling tabs', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-non-browser';
  p.context.innerWidth = 1440;

  let env = null;
  const navigated = [];
  let reviewClicks = 0;
  let terminalClicks = 0;

  const makeEl = (tag = 'div', width = 0, opts = {}) => {
    const attrs = new Map(Object.entries(opts.attrs || {}));
    const styleMap = new Map();
    const listeners = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      nodeType: 1,
      _width: width,
      _left: 0,
      dataset: { ...(opts.dataset || {}) },
      className: opts.className || '',
      textContent: opts.textContent || '',
      children: [],
      parentElement: null,
      nextElementSibling: null,
      nextSibling: null,
      isConnected: true,
      style: {
        setProperty(k, v) { styleMap.set(k, String(v)); },
        getPropertyValue(k) { return styleMap.get(k) || ''; },
        removeProperty(k) { styleMap.delete(k); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      getBoundingClientRect() { return { left: this._left, right: this._left + this._width, width: this._width, height: 32, top: 0, bottom: 32 }; },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
      dispatchClick(target) {
        for (const fn of listeners.get('click') || []) fn({ target });
      },
      closest() { return null; },
      insertBefore(node, before) {
        const idx = this.children.indexOf(node);
        if (idx >= 0) this.children.splice(idx, 1);
        node.parentElement = this;
        node.isConnected = true;
        node.remove = () => {
          const pos = this.children.indexOf(node);
          if (pos >= 0) this.children.splice(pos, 1);
          node.isConnected = false;
          node.parentElement = null;
        };
        if (before && this.children.includes(before)) this.children.splice(this.children.indexOf(before), 0, node);
        else this.children.push(node);
        for (let i = 0; i < this.children.length; i++) {
          this.children[i].nextSibling = this.children[i + 1] || null;
          this.children[i].nextElementSibling = this.children[i + 1] || null;
        }
        return node;
      },
      querySelector() { return null; },
      querySelectorAll() { return []; }
    };
    return el;
  };

  const origCreate = p.document.createElement.bind(p.document);
  p.document.createElement = tag => {
    const raw = origCreate(tag);
    if (!raw.setAttribute) return makeEl(tag, 0);
    return raw;
  };

  const auxSplit = makeEl('div', 1440);
  const chatPane = makeEl('div', 700);
  const nativeSash = makeEl('div', 0);
  const nativeAux = makeEl('div', 740);
  nativeAux._left = 700;
  const tabBar = makeEl('div', 740, { className: 'agy-layout-vars shrink-0 flex items-center border-b' });
  const tabStrip = makeEl('div', 600, { className: 'flex items-center overflow-x-auto' });
  const auxBody = makeEl('div', 740, { className: 'flex-grow basis-0 overflow-hidden' });
  // No [data-testid="browser-url-bar"] inside auxBody!
  auxBody.querySelector = () => null;

  const reviewTab = makeEl('button', 120, { attrs: { role: 'tab', 'aria-selected': 'true' }, textContent: 'Review' });
  reviewTab.click = () => { reviewClicks++; tabBar.dispatchClick(reviewTab); };
  const terminalTab = makeEl('button', 120, { attrs: { role: 'tab', 'aria-selected': 'false' }, textContent: 'Terminal' });
  terminalTab.click = () => { terminalClicks++; tabBar.dispatchClick(terminalTab); };
  tabStrip.insertBefore(reviewTab, null);
  tabStrip.insertBefore(terminalTab, null);

  tabBar.querySelector = sel => sel === '.overflow-x-auto' ? tabStrip : null;
  tabBar.nextElementSibling = auxBody;
  nativeAux.querySelector = sel => sel.includes('border-b') ? tabBar : null;
  auxSplit.children.push(chatPane, nativeSash, nativeAux);

  p.document.querySelector = sel => sel === '[data-testid="aux-pane-split"]' ? auxSplit : null;
  p.context.getComputedStyle = () => ({ display: 'flex', visibility: 'visible' });
  p.context.React = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }) };
  p.context.ReactDOM = { createRoot() { return { render() {}, unmount() {} }; } };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.router = () => ({ navigate: async opts => { navigated.push(opts); } });
  p.context.__agyPanels = value => {
    env = value;
    return {
      Page: () => null,
      Sidebar: () => null,
      AuxSubagentTab: props => ({ kind: 'tab', props }),
      DockedSubagentPane: props => ({ kind: 'docked', props }),
      SubagentWorkspaceView: props => ({ kind: 'ws', props }),
      dispose() {}
    };
  };

  const currentSettings = { enabled: true, externalSubagents: true };
  p.context.__agyInitialSettings = currentSettings;
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => p.context.__agyPowertoolsReceive?.(req.id, req.method === 'settings.get' ? currentSettings : {}));
  };

  vm.runInContext(source, p.context);
  try {
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));

    env.openExternalSubagent('sub_normal_1', { role: 'Normal Worker' });
    assert.equal(reviewClicks, 0, 'Does not touch active non-browser native tab');
    assert.equal(terminalClicks, 0, 'Does not click sibling native tabs when browser is not active');
    assert.equal(navigated.length, 0);
    assert.equal(env.isAuxSubagentSelected(), true);
    assert.ok(tabStrip.children.some(c => c.dataset.agyPowertoolsRoot === 'ext-aux-tab'));
    const paneMount = auxBody.children.find(c => c.dataset.agyPowertoolsRoot === 'ext-aux-pane');
    assert.ok(paneMount);
    assert.equal(paneMount.dataset.auxMode, 'native-tab');
    assert.equal(tabStrip.getAttribute('data-agy-ext-tab-active'), '1');
    assert.equal(auxBody.getAttribute('data-agy-ext-aux-body'), '1');
  } finally {
    p.context.__agyPowertools?.dispose?.();
  }
});

test('Issue #237: native-host quota.observe wires settings.syncSharedQuotaPool for local multi-email sync and SSH quota', async t => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { startNativeIntegration } = await import('../lib/native-host.mjs');
  const { buildPeerSnapshot, preparePeerRequests, writePeerSnapshot } = await import('../lib/usage-sync.mjs');

  const dir = mkdtempSync(join(tmpdir(), 'agy-host-shared-pool-'));
  const syncDir = join(dir, 'sync');
  mkdirSync(syncDir, { recursive: true });
  const portFile = join(dir, 'port');
  const origin = 'https://127.0.0.1:5000';
  const fetchBefore = globalThis.fetch;
  const now = Date.now();
  let stop;
  let receiveEvent;
  let lastReply;
  t.after(async () => {
    await stop?.();
    globalThis.fetch = fetchBefore;
    rmSync(dir, { recursive: true, force: true });
  });

  writeFileSync(portFile, '12345\n');
  writeFileSync(join(dir, 'settings.json'), JSON.stringify({
    enabled: true,
    syncEnabled: true,
    syncDir,
    syncSharedQuotaPool: false
  }));
  const peerReqs = preparePeerRequests([
    {
      id: 'family-req-1',
      conversationId: 'conv-f1',
      timestampMs: now - 30_000,
      model: 'Gemini 4 Neon',
      inputTokens: 1_000_000,
      cacheReadTokens: 0,
      outputTokens: 50_000,
      status: 'success',
      accountEmail: 'family@example.com'
    },
    {
      id: 'family-req-2',
      conversationId: 'conv-f2',
      timestampMs: now - 20_000,
      model: 'Gemini 4 Neon',
      inputTokens: 1_000_000,
      cacheReadTokens: 0,
      outputTokens: 50_000,
      status: 'success',
      accountEmail: 'family@example.com'
    },
    {
      id: 'family-req-3',
      conversationId: 'conv-f3',
      timestampMs: now - 10_000,
      model: 'Gemini 4 Neon',
      inputTokens: 1_000_000,
      cacheReadTokens: 0,
      outputTokens: 50_000,
      status: 'success',
      accountEmail: 'family@example.com'
    }
  ], { deviceId: 'peer-family-pc', deviceName: 'Family-PC', now });
  writePeerSnapshot(syncDir, 'device-peer-family-pc.json', buildPeerSnapshot({
    deviceId: 'peer-family-pc',
    deviceName: 'Family-PC',
    requests: peerReqs,
    now
  }));

  globalThis.fetch = async () => ({
    json: async () => [{ id: 'win-1', type: 'page', title: 'Antigravity', url: `${origin}/c/a`, webSocketDebuggerUrl: 'ws://127.0.0.1:12345/devtools/page/a' }]
  });
  stop = startNativeIntegration({
    portFile,
    dataDir: dir,
    home: dir,
    env: {},
    parseSessionData: () => ({}),
    onStatus: () => {},
    discover: async () => [],
    connect: async () => ({
      socket: { addEventListener() {}, close() {} },
      onEvent(cb) { receiveEvent = cb; },
      async send(method, params) {
        if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
        if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
        if (method === 'Runtime.evaluate' && params?.expression?.includes('navigator.userAgent')) {
          return { result: { value: { ua: 'Antigravity/2.36.0', isHub: true, sshKind: '', sshHost: '', title: 'Antigravity' } } };
        }
        if (params?.expression?.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
          vm.runInNewContext(params.expression, { __agyPowertoolsReceive: (_id, data) => { lastReply = JSON.parse(JSON.stringify(data)); } });
        }
        return { result: { value: false } };
      }
    })
  });
  await stop.ready;
  await receiveEvent({ method: 'Runtime.executionContextCreated', params: { context: { id: 9, origin, auxData: { isDefault: true, frameId: 'frame' } } } });
  const rpc = async (method, payload = {}) => {
    lastReply = null;
    await receiveEvent({ method: 'Runtime.bindingCalled', params: { name: '__agyPowertoolsHost', executionContextId: 9, payload: JSON.stringify({ id: 1, method, ...payload }) } });
    return lastReply;
  };

  const groups = [{ displayName: 'Gemini', buckets: [{ bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.9, resetTimeMs: now + 6 * 86_400_000 }] }];

  // Load synced peer requests into coordinator cache first
  const synced = await rpc('sync.run');
  assert.equal(synced.ok, true);

  // Default syncSharedQuotaPool: false -> family@example.com synced requests are isolated out
  const isolated = await rpc('quota.observe', { groups, accountKey: 'owner@example.com', force: true });
  assert.equal(isolated.estimates[0].observedRequests, 0);

  // Opt-in syncSharedQuotaPool: true -> family@example.com synced requests are pooled into quota estimate
  await rpc('settings.set', { settings: { syncSharedQuotaPool: true } });
  const pooled = await rpc('quota.observe', { groups, accountKey: 'owner@example.com', force: true });
  assert.equal(pooled.estimates[0].observedRequests, 3);
  assert.ok(pooled.estimates[0].estimateTokens > 0);
});

test('Office Preview lazy-loads for active Office tabs and follows native clicks without intercepting them', async () => {
  const hostCalls = [];
  const openCalls = [];
  let officeSyncCalls = 0;
  let env = null;
  let stored = {
    enabled: true,
    fileContextMenu: true,
    officePreview: false,
    language: 'en'
  };
  let nextTimerId = 1;
  const activeTimers = new Map();
  const clearedTimerIds = [];
  const renderedTrees = [];

  const p = page(true);
  p.document.body.appendChild = child => p.document.body.append(child);
  let activeTabContainer = { getAttribute: name => name === 'data-active-tab-id' ? 'file__/ws/index.ts' : null };
  let tabHostAttrNode = activeTabContainer;
  const docxTabButton = {
    className: 'bg-secondary',
    getAttribute: name => name === 'data-tab-id' ? 'file__/ws/report.docx' : null,
    closest: sel => String(sel) === '[data-active-tab-id]' ? tabHostAttrNode : null
  };
  p.document.querySelector = sel => {
    if (String(sel) === '[data-active-tab-id]') return activeTabContainer;
    return null;
  };
  p.document.querySelectorAll = sel => {
    if (String(sel).includes('button[data-tab-id^="file__"]')) return [docxTabButton];
    return [];
  };
  p.context.window = { addEventListener() {}, innerWidth: 1280, innerHeight: 800 };
  p.context.sshRemote = { kind: 'local' };
  p.context.setTimeout = (fn, ms) => {
    const id = nextTimerId++;
    activeTimers.set(id, { fn, ms });
    return id;
  };
  p.context.clearTimeout = id => {
    clearedTimerIds.push(id);
    activeTimers.delete(id);
  };
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: Symbol('Fragment'),
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useRef: init => ({ current: init }),
    useEffect: () => {},
    useLayoutEffect: () => {}
  };
  p.context.ReactDOM = {
    createRoot: () => ({
      render(tree) { renderedTrees.push(tree); },
      unmount() {}
    })
  };
  p.context.HC = props => props?.children;
  p.context.IC = 'IC';
  p.context.JC = 'JC';
  p.context.KC = 'KC';
  p.context.GC = 'GC';
  p.context.dq = 'dq';
  p.context.__agyPanels = value => { env = value; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.wrap = tree => tree;
  p.context.__agyInitialSettings = { ...stored };

  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    hostCalls.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.get' || req.method === 'settings.set') {
        if (req.method === 'settings.set') stored = { ...stored, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'office.ensureLoaded') {
        p.context.__agyLoadOfficeVendor = () => ({});
        p.context.__agyOfficePreview = {
          sync() { officeSyncCalls++; return true; },
          async openNativeTabOrSync(...args) { openCalls.push(args); return true; },
          isActive() { return officeSyncCalls > 0; },
          dispose() {}
        };
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, apps: [] });
      }
    });
  };

  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  const click = (closest, onIntercept = () => {}) => {
    for (const handler of p.callbacks.get('click')) {
      handler({ button: 0, target: { closest }, preventDefault: onIntercept, stopPropagation: onIntercept });
    }
  };
  const sourceTab = {
    textContent: 'index.ts',
    getAttribute: name => name === 'data-tab-id' ? 'file__/ws/index.ts' : null
  };
  const findSourceTab = sel => sel.includes('button[data-tab-id]') ? sourceTab : null;
  const officeLoads = () => hostCalls.filter(c => c.method === 'office.ensureLoaded').length;

  // The Office button is inactive according to its own tab container.
  await env.change({ officePreview: true });
  await new Promise(r => setImmediate(r));
  assert.equal(officeLoads(), 0);
  click(findSourceTab);
  assert.equal([...activeTimers.values()].some(v => v.ms === 40), false);
  assert.equal(officeLoads(), 0);

  // Hover styling alone is insufficient, with or without classList.
  activeTabContainer = { getAttribute: name => name === 'data-active-tab-id' ? 'chat' : null };
  tabHostAttrNode = null;
  docxTabButton.className = 'hover:bg-secondary';
  await env.change({ officePreview: true });
  await new Promise(r => setImmediate(r));
  assert.equal(officeLoads(), 0);

  docxTabButton.classList = { contains: name => docxTabButton.className.split(' ').includes(name) };
  await env.change({ officePreview: true });
  await new Promise(r => setImmediate(r));
  assert.equal(officeLoads(), 0);

  // An unrelated tab container does not override the button's active marker.
  docxTabButton.className = 'bg-secondary';
  await env.change({ officePreview: true });
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(officeLoads(), 1);
  assert.equal(officeSyncCalls, 1);

  // The context menu forwards a single payload object.
  const findTestId = (node, testId) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) return node.map(c => findTestId(c, testId)).find(Boolean) || null;
    if (typeof node.type === 'function') return findTestId(node.type({ ...(node.props || {}), children: node.children }), testId);
    if (node.props?.['data-testid'] === testId) return node;
    for (const child of node.children || []) {
      const hit = Array.isArray(child) ? child.map(c => findTestId(c, testId)).find(Boolean) : findTestId(child, testId);
      if (hit) return hit;
    }
    return null;
  };
  const sourceLink = { getAttribute: attr => attr === 'href' ? 'file:///ws/report.docx' : null };
  renderedTrees.length = 0;
  p.callbacks.get('contextmenu')[0]({
    clientX: 12, clientY: 16,
    target: { closest: sel => String(sel).includes('a[href^="file://"]') ? sourceLink : null },
    preventDefault() {}, stopPropagation() {}
  });
  const previewBtn = findTestId(renderedTrees.at(-1), 'agy-file-office-preview');
  assert.ok(previewBtn);
  previewBtn.props.onClick();
  await new Promise(r => setImmediate(r));
  assert.equal(openCalls.length, 1);
  assert.equal(openCalls[0].length, 1);
  assert.equal(openCalls[0][0].uri, 'file:///ws/report.docx');
  assert.equal(openCalls[0][0].source, sourceLink);
  assert.equal(typeof openCalls[0][0].request, 'function');

  // Let the native chat link open its tab and sync after the renderer updates.
  officeSyncCalls = 0;
  for (const [id, entry] of [...activeTimers.entries()]) {
    if (entry.ms === 40 || entry.ms === 60 || entry.ms === 200) activeTimers.delete(id);
  }
  const xlsxLink = { getAttribute: attr => attr === 'href' ? 'file:///ws/sheet.xlsx' : null };
  const findChatLink = sel => sel.includes('[data-testid="agent-response"]') ? xlsxLink : null;
  for (const rootSelector of ['[data-agy-ext-root]', '[data-agy-powertools-root]']) {
    click(sel => sel.includes(rootSelector) ? {} : findChatLink(sel));
    assert.equal([...activeTimers.values()].some(v => v.ms === 60), false);
  }
  let intercepted = false;
  click(findChatLink, () => { intercepted = true; });
  assert.equal(intercepted, false);
  const syncTimerEntry = [...activeTimers.entries()].find(([, v]) => v.ms === 60);
  assert.ok(syncTimerEntry);
  activeTimers.delete(syncTimerEntry[0]);
  syncTimerEntry[1].fn();
  assert.equal(officeSyncCalls, 1);
  const followupEntry = [...activeTimers.entries()].find(([, v]) => v.ms === 200);
  assert.ok(followupEntry);
  activeTimers.delete(followupEntry[0]);
  followupEntry[1].fn();
  assert.equal(officeSyncCalls, 2);

  // Switching away from Office syncs a loaded preview, and disposal cancels the followup.
  click(findSourceTab);
  const tabSyncEntry = [...activeTimers.entries()].find(([, v]) => v.ms === 40);
  assert.ok(tabSyncEntry);
  activeTimers.delete(tabSyncEntry[0]);
  tabSyncEntry[1].fn();
  assert.equal(officeSyncCalls, 3);
  const pendingFollowup = [...activeTimers.entries()].find(([, v]) => v.ms === 200);
  assert.ok(pendingFollowup);
  p.context.__agyPowertools.dispose();
  assert.ok(clearedTimerIds.includes(pendingFollowup[0]));
});

test('Issue #254: ComposerHalo renders subtle closed full-perimeter track behind partial and empty rings and omits it when full', async () => {
  const renderQuotaHalo = async remainingFraction => {
    const p = page(true);
    const renderedTrees = [];
    const card = {
      children: [], isConnected: true, firstChild: null,
      getBoundingClientRect() { return { width: 640, height: 104 }; },
      insertBefore(node, before) {
        const idx = this.children.indexOf(node);
        if (idx >= 0) this.children.splice(idx, 1);
        node.isConnected = true;
        if (before && this.children.includes(before)) this.children.splice(this.children.indexOf(before), 0, node);
        else this.children.push(node);
        this.firstChild = this.children[0] || null;
        for (let i = 0; i < this.children.length; i++) this.children[i].nextSibling = this.children[i + 1] || null;
      }
    };
    const model = {
      isConnected: true,
      textContent: 'Gemini 4 Neon',
      parentElement: { children: [], insertBefore() {} },
      nextSibling: null,
      closest: sel => (sel === '.surface-composer-card' ? card : null)
    };
    p.context.getComputedStyle = el => (el === card ? { borderRadius: '20px', display: 'flex' } : { display: 'flex', color: 'rgb(66, 133, 244)' });
    p.context.React.createElement = (type, props, ...children) => ({ type, props: props || {}, children });
    p.context.React.Fragment = 'fragment';
    p.context.React.useRef = init => ({ current: init });
    p.context.React.useId = () => ':r-halo-track:';
    p.context.React.useState = init => [typeof init === 'function' ? init() : init, () => {}];
    p.context.React.useEffect = fn => { fn(); };
    p.context.__agyNativeAdapter.wrap = el => el;
    p.context.ReactDOM = {
      createRoot(mount) {
        return {
          render(tree) { if (mount.dataset?.agyPowertoolsRoot === 'quota-halo') renderedTrees.push(tree); },
          unmount() {}
        };
      }
    };
    p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [model] : []);
    p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-halo-254';
    p.context.__agyNativeAdapter.executionState = () => null;
    p.context.__agyNativeAdapter.service = () => ({
      retrieveUserQuotaSummary: async () => ({
        response: { groups: [{ displayName: 'Gemini Models', buckets: [{ bucketId: 'g-5h', window: '5h', remainingFraction }] }] }
      })
    });
    const settings = { enabled: true, composerQuotaHalo: true, composerWorkingBeam: false };
    p.context.__agyInitialSettings = { ...settings };
    p.context.__agyPowertoolsHost = raw => {
      const req = JSON.parse(raw);
      queueMicrotask(() => p.context.__agyPowertoolsReceive(req.id, req.method === 'settings.get' ? settings : {}));
    };
    vm.runInContext(source, p.context);
    await new Promise(r => setTimeout(r, 30));

    const renderNode = node => {
      if (!node || typeof node !== 'object') return node;
      if (Array.isArray(node)) return node.map(renderNode);
      if (typeof node.type === 'function') {
        const states = [];
        let idx = 0;
        const prevState = p.context.React.useState;
        const prevEffect = p.context.React.useEffect;
        p.context.React.useState = init => {
          const i = idx++;
          if (!(i in states)) states[i] = typeof init === 'function' ? init() : init;
          return [states[i], v => { states[i] = typeof v === 'function' ? v(states[i]) : v; }];
        };
        p.context.React.useEffect = fn => { fn(); };
        try {
          let out = node.type({ ...node.props, children: node.children });
          idx = 0;
          p.context.React.useEffect = () => {};
          out = node.type({ ...node.props, children: node.children });
          return renderNode(out);
        } finally {
          p.context.React.useState = prevState;
          p.context.React.useEffect = prevEffect;
        }
      }
      return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(renderNode) };
    };
    const findById = (node, id) => {
      if (!node || typeof node !== 'object') return null;
      if (Array.isArray(node)) { for (const x of node) { const r = findById(x, id); if (r) return r; } return null; }
      if (node.props?.['data-testid'] === id) return node;
      return findById(node.children, id);
    };

    try {
      const styleText = p.nodes[0]?.textContent || '';
      const tree = renderNode(renderedTrees.at(-1));
      const svg = findById(tree, 'agy-composer-quota-halo');
      return { svg, styleText };
    } finally {
      p.context.__agyPowertools.dispose();
    }
  };

  // 1. Partially depleted quota (85%): closed full-perimeter track sits behind glow + active stroke with matching geometry
  const partial = await renderQuotaHalo(0.85);
  assert.ok(partial.svg, 'Expected quota halo SVG at 85%');
  assert.equal(partial.svg.props['data-percent'], '85');
  assert.match(partial.styleText, /\.agy-quota-halo-track\{stroke:color-mix\(in srgb,var\(--foreground,#888\) 12%,transparent\);transition:opacity 260ms ease\}/);
  assert.match(partial.styleText, /\.dark \.agy-quota-halo-track\{stroke:color-mix\(in srgb,var\(--foreground,#888\) 14%,transparent\)\}/);
  assert.match(partial.styleText, /@media\(prefers-reduced-motion:reduce\)\{[^\n]*\.agy-quota-halo-track[^\n]*transition:none\}/);

  const partialPaths = (partial.svg.children || []).filter(c => c && c.type === 'path');
  const partialTrackIdx = partialPaths.findIndex(n => n.props?.className === 'agy-quota-halo-track');
  const partialGlowIdx = partialPaths.findIndex(n => n.props?.className === 'agy-quota-halo-glow');
  const partialStrokeIdx = partialPaths.findIndex(n => n.props?.className === 'agy-quota-halo-stroke');
  assert.equal(partialTrackIdx, 0, 'Track path must render first behind glow and stroke');
  assert.ok(partialGlowIdx > partialTrackIdx && partialStrokeIdx > partialGlowIdx, 'Order must be track -> glow -> stroke');

  const partialTrack = partialPaths[partialTrackIdx];
  const partialStroke = partialPaths[partialStrokeIdx];
  assert.equal(partialTrack.props.fill, 'none');
  assert.equal(partialTrack.props.strokeWidth, partialStroke.props.strokeWidth);
  assert.equal(partialTrack.props.strokeDasharray, undefined);
  assert.equal(partialTrack.props.d, `${partialStroke.props.d} Z`, 'Track must be the closed full-perimeter version of the active stroke path');
  assert.equal(partialStroke.props.strokeDasharray, '85.00 100');
  assert.equal(partialStroke.props.strokeDashoffset, -15);

  // 2. Full quota (100% / >= 99.8%): omits redundant track and renders clean full closed stroke
  const full = await renderQuotaHalo(1);
  assert.ok(full.svg, 'Expected quota halo SVG at 100%');
  assert.equal(full.svg.props['data-percent'], '100');
  const fullPaths = (full.svg.children || []).filter(c => c && c.type === 'path');
  assert.equal(fullPaths.filter(n => n.props?.className === 'agy-quota-halo-track').length, 0, 'Full halo must omit redundant track');
  const fullStroke = fullPaths.find(n => n.props?.className === 'agy-quota-halo-stroke');
  assert.ok(fullStroke && fullStroke.props.d.endsWith(' Z'));
  assert.equal(fullStroke.props.strokeDasharray, undefined);

  // 3. Empty quota (0% / <= 0.4%): renders subtle closed full-perimeter track behind dashed empty stroke without glow
  const empty = await renderQuotaHalo(0);
  assert.ok(empty.svg, 'Expected quota halo SVG at 0%');
  assert.equal(empty.svg.props['data-percent'], '0');
  const emptyPaths = (empty.svg.children || []).filter(c => c && c.type === 'path');
  assert.deepEqual(emptyPaths.map(n => n.props?.className), ['agy-quota-halo-track', 'agy-quota-halo-stroke']);
  assert.equal(emptyPaths[0].props.d, emptyPaths[1].props.d);
  assert.equal(emptyPaths[0].props.d.endsWith(' Z'), true);
  assert.equal(emptyPaths[1].props.strokeDasharray, '4 4');
});

test('Issue #250: autoSwitchQuotaGroup filters both 5% forced verification and depletion auto-switch across any, gemini, claude, and active modes', async t => {
  async function createHarness({ autoSwitchQuotaGroup = 'any', model = 'Gemini 4 Neon', geminiFrac = 0.8, claudeFrac = 0.8, holdCandidate = false } = {}) {
    const p = page(true);
    p.context.location.pathname = '/c/conv-qgroup';
    const intervals = new Map();
    let intervalId = 0;
    p.context.setInterval = (cb, ms) => { intervals.set(++intervalId, { cb, ms }); return intervalId; };
    p.context.clearInterval = id => intervals.delete(id);
    const findInterval = ms => [...intervals.values()].find(i => i.ms === ms);
    const createElement = p.document.createElement;
    p.document.createElement = () => Object.assign(createElement(), { style: {} });
    let execState = { conversationId: 'conv-qgroup', status: 1 };
    let fakeNow = 1_795_700_000_000;
    let curModel = model;
    let curGemini = geminiFrac;
    let curClaude = claudeFrac;
    const quotaCalls = [];
    const candidateCalls = [];
    const switchCalls = [];
    let replyToCandidate;
    let env;
    const options = { enabled: true, multiAccount: true, autoSwitchAccount: true, autoSwitchQuotaGroup };
    const cand = { id: 'acct-b', email: 'bob@example.com', name: 'Bob', hasCredential: true, disabled: false, groups: [] };
    const accounts = { activeId: 'acct-a', accounts: [{ id: 'acct-a', email: 'alice@example.com', hasCredential: true }, cand] };
    p.context.Date = class extends Date {
      static now() { return fakeNow; }
    };
    p.context.__agyNativeAdapter.installPage = () => true;
    p.context.__agyPanels = value => { env = value; return { Page: () => null, dispose() {} }; };
    p.context.__agyNativeAdapter.executionState = () => execState;
    p.context.__agyNativeAdapter.capabilities = () => ({ email: 'alice@example.com', name: 'Alice', model: curModel });
    p.context.__agyNativeAdapter.service = () => ({
      retrieveUserQuotaSummary: opts => {
        quotaCalls.push({ ...opts });
        return Promise.resolve({
          response: {
            groups: [
              { displayName: 'Gemini Models', buckets: [{ bucketId: 'gemini-5h', window: '5h', remainingFraction: curGemini, resetTimeMs: fakeNow + 3600_000 }] },
              ...(curClaude === null ? [] : [{ displayName: 'Claude and GPT models', buckets: [{ bucketId: '3p-5h', window: '5h', remainingFraction: curClaude, resetTimeMs: fakeNow + 3600_000 }] }])
            ]
          }
        });
      }
    });
    p.context.__agyPowertoolsHost = raw => {
      const req = JSON.parse(raw);
      queueMicrotask(() => {
        if (req.method === 'settings.get') p.context.__agyPowertoolsReceive(req.id, options);
        else if (req.method === 'settings.set') p.context.__agyPowertoolsReceive(req.id, Object.assign(options, req.settings));
        else if (req.method === 'state') p.context.__agyPowertoolsReceive(req.id, { conversationId: 'conv-qgroup', turns: [], requests: [] });
        else if (req.method === 'accounts.list' || req.method === 'accounts.syncActive') p.context.__agyPowertoolsReceive(req.id, accounts);
        else if (req.method === 'accounts.autoSwitchCandidate') {
          candidateCalls.push({ depletedGroupKey: req.depletedGroupKey, activeModel: req.activeModel, autoSwitchQuotaGroup: req.autoSwitchQuotaGroup });
          const reply = () => p.context.__agyPowertoolsReceive(req.id, { candidate: cand, candidates: [cand], cooldownRemainingMs: 0 });
          if (holdCandidate) replyToCandidate = reply;
          else reply();
        } else if (req.method === 'accounts.switch') {
          switchCalls.push(req);
          p.context.__agyPowertoolsReceive(req.id, { ok: true, relaunching: true });
        } else {
          p.context.__agyPowertoolsReceive(req.id, { ok: true });
        }
      });
    };
    p.context.__agyInitialSettings = options;
    vm.runInContext(source, p.context);
    t.after(() => p.context.__agyPowertools.dispose());
    const flush = async () => {
      await new Promise(resolve => setImmediate(resolve));
      await new Promise(resolve => setImmediate(resolve));
    };
    await flush();
    const tick = async (ms = 0, running = false) => {
      fakeNow += ms;
      execState = { conversationId: 'conv-qgroup', status: running ? 2 : 1, notFullyIdle: false };
      findInterval(2000).cb();
      await flush();
    };
    return {
      quotaCalls,
      candidateCalls,
      switchCalls,
      tick,
      banner: () => p.nodes.find(node => node.dataset.testid === 'agy-autoswitch-banner' && node.isConnected),
      countdownTick: () => findInterval(1000)?.cb(),
      countdownRunning: () => Boolean(findInterval(1000)),
      refreshQuotas: () => env.refreshAccountQuotas(),
      setMode: mode => env.change({ autoSwitchQuotaGroup: mode }),
      async releaseCandidate() {
        replyToCandidate();
        await flush();
      },
      flush,
      setModel: m => { curModel = m; },
      setQuotas: ({ gemini, claude }) => {
        if (gemini !== undefined) curGemini = gemini;
        if (claude !== undefined) curClaude = claude;
      }
    };
  }

  // 1. Default 'any': depleted Claude triggers auto-switch even when active model is Gemini
  const anyH = await createHarness({ autoSwitchQuotaGroup: 'any', model: 'Gemini 4 Neon', geminiFrac: 0.9, claudeFrac: 0 });
  assert.equal(anyH.candidateCalls.length, 1);
  assert.deepEqual(anyH.candidateCalls[0], {
    depletedGroupKey: 'claude',
    activeModel: 'Gemini 4 Neon',
    autoSwitchQuotaGroup: 'any'
  });

  // 2. 'gemini': low/depleted Claude (3p) NEVER triggers 5% forced verification OR auto-switch;
  //    depleted Gemini DOES trigger verification & switches with activeModel: '' even when UI model is Claude!
  const gemH = await createHarness({ autoSwitchQuotaGroup: 'gemini', model: 'Claude Opus 5.5', geminiFrac: 0.85, claudeFrac: 0.03 });
  assert.equal(gemH.candidateCalls.length, 0);
  await gemH.tick(1000, true);
  await gemH.tick(1000, false);
  assert.equal(gemH.quotaCalls.some(c => c.forceRefresh === true), false, 'gemini mode must not force-verify when only Claude is <= 5%');
  gemH.setQuotas({ gemini: 0.85, claude: 0 });
  await gemH.tick(65_000, false);
  assert.equal(gemH.candidateCalls.length, 0, 'gemini mode must ignore depleted Claude group');
  gemH.setQuotas({ gemini: 0.04, claude: 0 });
  await gemH.tick(65_000, false);
  await gemH.tick(1000, true);
  gemH.setQuotas({ gemini: 0, claude: 0.9 });
  await gemH.tick(1000, false);
  assert.equal(gemH.quotaCalls.some(c => c.forceRefresh === true), true, 'gemini mode must force-verify when Gemini is <= 5%');
  assert.equal(gemH.candidateCalls.length, 1);
  assert.deepEqual(gemH.candidateCalls[0], {
    depletedGroupKey: 'gemini',
    activeModel: '',
    autoSwitchQuotaGroup: 'gemini'
  });

  // 3. 'claude': low/depleted Gemini NEVER triggers 5% forced verification OR auto-switch;
  //    depleted Claude DOES trigger verification & switches with activeModel: '' even when UI model is Gemini!
  const claudeH = await createHarness({ autoSwitchQuotaGroup: 'claude', model: 'Gemini 4 Neon', geminiFrac: 0.02, claudeFrac: 0.85 });
  assert.equal(claudeH.candidateCalls.length, 0);
  await claudeH.tick(1000, true);
  await claudeH.tick(1000, false);
  assert.equal(claudeH.quotaCalls.some(c => c.forceRefresh === true), false, 'claude mode must not force-verify when only Gemini is <= 5%');
  claudeH.setQuotas({ gemini: 0, claude: 0.85 });
  await claudeH.tick(65_000, false);
  assert.equal(claudeH.candidateCalls.length, 0, 'claude mode must ignore depleted Gemini group');
  claudeH.setQuotas({ gemini: 0.9, claude: 0.03 });
  await claudeH.tick(65_000, false);
  await claudeH.tick(1000, true);
  claudeH.setQuotas({ gemini: 0.9, claude: 0 });
  await claudeH.tick(1000, false);
  assert.equal(claudeH.quotaCalls.some(c => c.forceRefresh === true), true, 'claude mode must force-verify when Claude is <= 5%');
  assert.equal(claudeH.candidateCalls.length, 1);
  assert.deepEqual(claudeH.candidateCalls[0], {
    depletedGroupKey: 'claude',
    activeModel: '',
    autoSwitchQuotaGroup: 'claude'
  });

  // 4. 'active': triggers verification & switch ONLY when the currently selected model's group depletes
  const actH = await createHarness({ autoSwitchQuotaGroup: 'active', model: 'Gemini 4 Neon', geminiFrac: 0.85, claudeFrac: 0 });
  assert.equal(actH.candidateCalls.length, 0, 'active mode on Gemini must ignore depleted Claude');
  await actH.tick(1000, true);
  await actH.tick(1000, false);
  assert.equal(actH.quotaCalls.some(c => c.forceRefresh === true), false, 'active mode on Gemini must not force-verify when only Claude is depleted');
  actH.setModel('Claude Opus 5.5');
  await actH.tick(1000, true);
  await actH.tick(1000, false);
  assert.equal(actH.quotaCalls.some(c => c.forceRefresh === true), true, 'active mode on Claude must force-verify when Claude is depleted');
  assert.equal(actH.candidateCalls.length, 1);
  assert.deepEqual(actH.candidateCalls[0], {
    depletedGroupKey: 'claude',
    activeModel: 'Claude Opus 5.5',
    autoSwitchQuotaGroup: 'active'
  });

  await t.test('opposite depleted groups cannot bounce accounts with Gemini selected', async () => {
    const model = 'Orchestrator (Gemini 4 Neon High)';
    const accountA = await createHarness({ autoSwitchQuotaGroup: 'active', model, geminiFrac: 0, claudeFrac: 0.8 });
    const accountB = await createHarness({ autoSwitchQuotaGroup: 'active', model, geminiFrac: 0.8, claudeFrac: 0 });
    assert.deepEqual(accountA.candidateCalls, [{ depletedGroupKey: 'gemini', activeModel: model, autoSwitchQuotaGroup: 'active' }]);
    assert.deepEqual(accountB.candidateCalls, []);
  });

  await t.test('active mode uses a single quota group when no model is selected', async () => {
    const quota = await createHarness({ autoSwitchQuotaGroup: 'active', model: '', geminiFrac: 0, claudeFrac: null });
    assert.deepEqual(quota.candidateCalls, [{ depletedGroupKey: 'gemini', activeModel: '', autoSwitchQuotaGroup: 'active' }]);
    assert.ok(quota.banner());
    for (let i = 0; i < 6; i++) quota.countdownTick();
    await quota.flush();
    assert.deepEqual(quota.switchCalls.map(call => [call.accountId, call.relaunch]), [['acct-b', true]]);

    const multipleGroups = await createHarness({ autoSwitchQuotaGroup: 'active', model: '', geminiFrac: 0 });
    assert.deepEqual(multipleGroups.candidateCalls, []);
  });

  await t.test('a model change while the candidate request is in flight prevents the banner', async () => {
    const quota = await createHarness({ autoSwitchQuotaGroup: 'active', geminiFrac: 0, claudeFrac: 0, holdCandidate: true });
    assert.equal(quota.candidateCalls.length, 1);
    quota.setModel('Claude Opus 5.5');
    await quota.releaseCandidate();
    assert.equal(quota.banner(), undefined);
    assert.equal(quota.countdownRunning(), false);
    assert.deepEqual(quota.switchCalls, []);
  });

  for (const [label, invalidate] of [
    ['the model changes', quota => quota.setModel('Claude Opus 5.5')],
    ['quota recovers', async quota => {
      quota.setQuotas({ gemini: 0.8 });
      await quota.refreshQuotas();
    }],
    ['the configured group changes', quota => quota.setMode('claude')]
  ]) {
    await t.test(`the countdown cancels without switching when ${label}`, async () => {
      const quota = await createHarness({ autoSwitchQuotaGroup: 'active', geminiFrac: 0, claudeFrac: 0 });
      assert.ok(quota.banner());
      quota.countdownTick();
      await invalidate(quota);
      for (let i = 0; i < 5; i++) quota.countdownTick();
      await quota.flush();
      assert.equal(quota.banner(), undefined);
      assert.equal(quota.countdownRunning(), false);
      assert.deepEqual(quota.switchCalls, []);
    });
  }
});

test('SessionStatsDetails excludes aux compaction requests from sparkline, aligns window avg, and formats sub-second TTFT', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-spark-pr1';
  const card = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const modelBtn = {
    isConnected: true,
    parentElement: card,
    nextSibling: null,
    textContent: 'Gemini 4 Neon (High)',
    closest: sel => (sel === '.surface-composer-card' ? card : null)
  };
  p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [modelBtn] : []);
  p.context.getComputedStyle = () => ({ display: 'flex' });

  let lastRingEl = null;
  let idSeq = 0;
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    Fragment: 'fragment',
    useEffect() {},
    useId: () => `:r${++idSeq}:`,
    useRef: init => ({ current: init }),
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = ({ children }) => ({ type: 'HC', props: {}, children });
  p.context.IC = ({ children }) => ({ type: 'IC', props: {}, children });
  p.context.JC = props => ({ type: 'JC', props, children: props.children || [] });
  p.context.Uy = props => ({ type: 'Uy', props, children: props.children || [] });
  p.context.k0 = props => ({ type: 'k0', props, children: props.children || [] });
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(el) { if (mount.dataset?.agyPowertoolsRoot === 'ring') lastRingEl = el; },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.composerCascadeId = () => 'conv-spark-pr1';
  const baseTs = 1796000000000;
  // Earlier session avg was slow (30 tok/s), recent decode requests are 80 & 100 tok/s, plus an aux compaction at 8 tok/s
  const requests = [
    { id: 'r1', tps: 80, outputTokens: 800, tpsDurationMs: 10000, model: 'Gemini 4 Neon', timestampMs: baseTs + 1000 },
    { id: 'cp1', kind: 'compaction', role: 'compaction', tps: 8, outputTokens: 80, tpsDurationMs: 10000, model: 'Gemini 4 Neon', timestampMs: baseTs + 2000 },
    { id: 'r2', tps: 100, outputTokens: 1000, tpsDurationMs: 10000, model: 'Gemini 4 Neon', timestampMs: baseTs + 3000 }
  ];
  const sampleState = {
    conversationId: 'conv-spark-pr1',
    modelName: 'Gemini 4 Neon (High)',
    costUsd: 0.12,
    contextWindow: { usedTokens: 50000, maxTokens: 1000000, usedPercent: 5, categories: [] },
    telemetry: {
      turnCount: 2, stepCount: 6, totalTokens: 60000, requestCount: 3, errorCount: 0, toolCount: 1,
      tps: 30, peakTps: 100, latestTps: 100, cacheHitPercent: 80,
      inputTokens: 10000, cacheReadTokens: 40000, outputTokens: 1880, thinkingTokens: 200,
      modelTimeMs: 25000, toolTimeMs: 1000, avgTtftMs: 260
    },
    progress: { status: 'complete', toolCount: 1, recentActivity: [], tasks: [] },
    turns: [{ turnNumber: 1, status: 'complete' }],
    requests,
    errors: []
  };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(sampleState)));
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 30));

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(expand) };
  };
  const findAll = (node, pred, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { for (const c of node) findAll(c, pred, acc); return acc; }
    if (pred(node)) acc.push(node);
    findAll(node.children, pred, acc);
    return acc;
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };

  const ringTree = lastRingEl.type(lastRingEl.props);
  const statsPopup = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-stats-popup')[0];
  const statsTree = expand(statsPopup.children[0]);
  const text = collectText(statsTree);

  // Compaction request excluded -> only 2 decode requests plotted, weighted window avg = (800+1000)/(20s) = 90 tok/s (not session avg 30)
  assert.ok(text.includes('近 2 次 均值 90 tok/s'), `Expected window avg 90 tok/s for 2 decode requests, got: ${text}`);
  // Sub-second TTFT displays milliseconds instead of rounding to 0秒
  assert.ok(text.includes('260ms'), `Expected 260ms TTFT readout, got: ${text}`);
  assert.equal(text.includes('0秒'), false, `Sub-second TTFT must not round to 0秒: ${text}`);

  p.context.__agyPowertools.dispose();
});

test('ContextDetails handles post-compact cache suppression, unknown/overflow capacity bars, swatch index alignment, and partial payloads', async () => {
  const mountWithState = async sampleState => {
    const p = page(true);
    p.context.location.pathname = `/c/${sampleState.conversationId}`;
    const card = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
    const modelBtn = {
      isConnected: true,
      parentElement: card,
      nextSibling: null,
      textContent: 'Gemini 4 Neon (High)',
      closest: sel => (sel === '.surface-composer-card' ? card : null)
    };
    p.document.querySelectorAll = sel => (sel === '[data-testid="model-selector-trigger"]' ? [modelBtn] : []);
    p.context.getComputedStyle = () => ({ display: 'flex' });

    let lastRingEl = null;
    let idSeq = 0;
    p.context.React = {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      Fragment: 'fragment',
      useEffect() {},
      useId: () => `:r${++idSeq}:`,
      useRef: init => ({ current: init }),
      useState: init => [typeof init === 'function' ? init() : init, () => {}],
      useSyncExternalStore: (_, getSnap) => getSnap()
    };
    p.context.HC = ({ children }) => ({ type: 'HC', props: {}, children });
    p.context.IC = ({ children }) => ({ type: 'IC', props: {}, children });
    p.context.JC = props => ({ type: 'JC', props, children: props.children || [] });
    p.context.Uy = props => ({ type: 'Uy', props, children: props.children || [] });
    p.context.k0 = props => ({ type: 'k0', props, children: props.children || [] });
    p.context.ReactDOM = {
      createRoot(mount) {
        return {
          render(el) { if (mount.dataset?.agyPowertoolsRoot === 'ring') lastRingEl = el; },
          unmount() {}
        };
      }
    };
    p.context.__agyNativeAdapter.wrap = el => el;
    p.context.__agyNativeAdapter.installPage = () => true;
    p.context.__agyNativeAdapter.composerCascadeId = () => sampleState.conversationId;
    p.context.__agyPowertoolsHost = raw => {
      const req = JSON.parse(raw);
      queueMicrotask(() => {
        if (req.method === 'settings.get') {
          p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' });
        } else if (req.method === 'state') {
          p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(sampleState)));
        } else {
          p.context.__agyPowertoolsReceive(req.id, { ok: true });
        }
      });
    };
    p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true, language: 'zh-CN' };
    vm.runInContext(source, p.context);
    await new Promise(r => setTimeout(r, 30));

    const expand = node => {
      if (!node || typeof node !== 'object') return node;
      if (Array.isArray(node)) return node.map(expand);
      if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
      return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(expand) };
    };
    const findAll = (node, pred, acc = []) => {
      if (!node || typeof node !== 'object') return acc;
      if (Array.isArray(node)) { for (const c of node) findAll(c, pred, acc); return acc; }
      if (pred(node)) acc.push(node);
      findAll(node.children, pred, acc);
      return acc;
    };
    const ringTree = expand(lastRingEl);
    return { p, ringTree, findAll };
  };

  // 1. compactedPending hides stale pre-compact step cache breakdown
  const compacted = await mountWithState({
    conversationId: 'conv-ctx-pr2-compact',
    contextWindow: {
      usedTokens: 18000, maxTokens: 200000, usedPercent: 9,
      compactedPending: true, preCompactPercent: 88, compactions: 1,
      inputTokens: 12000, cacheReadTokens: 165000,
      categories: [{ key: 'chat', label: 'Chat Messages', tokens: 18000, percent: 9 }]
    },
    telemetry: { turnCount: 5, stepCount: 12, totalTokens: 200000, requestCount: 5, errorCount: 0, toolCount: 2 },
    requests: [], turns: [], errors: []
  });
  assert.equal(compacted.findAll(compacted.ringTree, n => n.props?.['data-testid'] === 'agy-compact-pending-badge').length, 1);
  assert.equal(compacted.findAll(compacted.ringTree, n => n.props?.['data-testid'] === 'agy-step-cache-breakdown').length, 0);
  compacted.p.context.__agyPowertools.dispose();

  // 2. Over-capacity (maxTokens: null, usedTokens > reportedMaxTokens): full error ring + relative category bars + aligned fallback colors
  const overflow = await mountWithState({
    conversationId: 'conv-ctx-pr2-overflow',
    contextWindow: {
      usedTokens: 300000, maxTokens: null, reportedMaxTokens: 256000, usedPercent: null,
      compactedPending: false, compactions: 0,
      categories: [
        { key: 'zero-cat', label: 'CustomZero', tokens: 0, percent: null },
        { key: 'alpha', label: 'CustomAlpha', tokens: 225000, percent: null },
        { key: 'beta', label: 'CustomBeta', tokens: 75000, percent: null }
      ]
    },
    telemetry: { turnCount: 2, stepCount: 4, totalTokens: 300000, requestCount: 2, errorCount: 0, toolCount: 0 },
    requests: [], turns: [], errors: []
  });
  const trigger = overflow.findAll(overflow.ringTree, n => n.props?.['data-testid'] === 'agy-context-ring-trigger')[0];
  assert.equal(trigger.props.style.color, 'var(--error)');
  const ringCircles = overflow.findAll(trigger, n => n.type === 'circle');
  assert.equal(ringCircles[1].props.strokeDashoffset, 0, 'Over-capacity ring must render full (offset 0) instead of empty');
  const alphaSeg = overflow.findAll(overflow.ringTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-alpha')[0];
  const betaSeg = overflow.findAll(overflow.ringTree, n => n.props?.['data-testid'] === 'agy-ctx-seg-beta')[0];
  const alphaRow = overflow.findAll(overflow.ringTree, n => n.props?.['data-testid'] === 'agy-ctx-row-alpha')[0];
  assert.ok(alphaSeg && betaSeg && alphaRow);
  assert.equal(alphaSeg.props.style.width, '75%');
  assert.equal(betaSeg.props.style.width, '25%');
  assert.equal(alphaSeg.props.style.background, alphaRow.children[0].props.style.background, 'Bar segment and legend swatch must share color index');
  overflow.p.context.__agyPowertools.dispose();

  // 3. Partial payload without contextWindow/telemetry must not throw
  const partial = await mountWithState({
    conversationId: 'conv-ctx-pr2-partial',
    requests: [], turns: [], errors: []
  });
  assert.equal(partial.findAll(partial.ringTree, n => n.props?.['data-testid'] === 'agy-context-breakdown').length, 1);
  assert.equal(partial.findAll(partial.ringTree, n => n.props?.['data-testid'] === 'agy-session-stats').length, 1);
  partial.p.context.__agyPowertools.dispose();
});

test('Composer telemetry polish: <0.1% label, logarithmic SpeedIcon dial, thinking token share/tip, subagent parity, and letterboxed SVG hover', async () => {
  const p = page(true);
  p.context.location.pathname = '/c/conv-polish-pr3';
  const card = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const modelBtn = {
    isConnected: true,
    parentElement: card,
    nextSibling: null,
    textContent: 'Gemini 4 Neon (High)',
    closest: sel => (sel === '.surface-composer-card' ? card : null)
  };
  const subLeftRow = { isConnected: true, children: [], insertBefore(n) { n.isConnected = true; this.children.push(n); } };
  const subCard = {
    isConnected: true,
    querySelector: sel => (sel.includes('agy-composer-footer') ? subLeftRow : null)
  };
  p.document.querySelectorAll = sel => {
    if (sel === '[data-testid="model-selector-trigger"]') return [modelBtn];
    if (sel === '.surface-composer-card') return [subCard];
    return [];
  };
  p.context.getComputedStyle = () => ({ display: 'flex' });

  const rendered = new Map();
  const stateStores = new Map();
  let activeSlot = 'root';
  let hookIdx = 0;
  let idSeq = 0;
  p.context.React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    Fragment: 'fragment',
    useEffect() {},
    useId: () => `:r${++idSeq}:`,
    useRef: init => ({ current: init }),
    useState: init => {
      if (!stateStores.has(activeSlot)) stateStores.set(activeSlot, []);
      const arr = stateStores.get(activeSlot);
      const i = hookIdx++;
      if (!(i in arr)) arr[i] = typeof init === 'function' ? init() : init;
      return [arr[i], v => { arr[i] = typeof v === 'function' ? v(arr[i]) : v; }];
    },
    useSyncExternalStore: (_, getSnap) => getSnap()
  };
  p.context.HC = ({ children }) => ({ type: 'HC', props: {}, children });
  p.context.IC = ({ children }) => ({ type: 'IC', props: {}, children });
  p.context.JC = props => ({ type: 'JC', props, children: props.children || [] });
  p.context.Uy = props => ({ type: 'Uy', props, children: props.children || [] });
  p.context.k0 = props => ({ type: 'k0', props, children: props.children || [] });
  p.context.ReactDOM = {
    createRoot(mount) {
      return {
        render(el) { rendered.set(mount.dataset?.agyPowertoolsRoot, el); },
        unmount() {}
      };
    }
  };
  p.context.__agyNativeAdapter.wrap = el => el;
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyNativeAdapter.composerCascadeId = el => (el === subCard ? 'sub-pr3' : 'conv-polish-pr3');
  p.context.__agyNativeAdapter.subagents = () => [{ id: 'sub-pr3', parentId: 'conv-polish-pr3', title: 'Helper', status: 'running', stepCount: 2 }];

  const baseTs = 1796000000000;
  const sampleState = {
    conversationId: 'conv-polish-pr3',
    modelName: 'Gemini 4 Neon (High)',
    costUsd: 0.05,
    contextWindow: {
      usedTokens: 420, maxTokens: 1000000, usedPercent: 0,
      compactedPending: false, compactions: 0,
      categories: [{ key: 'chat', label: 'Chat Messages', tokens: 420, percent: 0 }],
      hasOrchestrator: true,
      models: [
        { key: 'planner:neon', role: 'planner', shortName: 'Neon', fullName: 'Gemini 4 Neon', usedTokens: 420, maxTokens: 1000000, usedPercent: 0.1, compactions: 0, isCurrent: true },
        { key: 'execution:hydrogen', role: 'execution', shortName: 'Hydrogen', fullName: 'Gemini 4 Hydrogen', usedTokens: 200, maxTokens: 1000000, usedPercent: 0.1, compactions: 0, isCurrent: false }
      ]
    },
    telemetry: {
      turnCount: 1, stepCount: 3, totalTokens: 5420, requestCount: 2, errorCount: 0, toolCount: 0,
      tps: 110, peakTps: 200, latestTps: 180, cacheHitPercent: 50,
      inputTokens: 2000, cacheReadTokens: 2000, outputTokens: 1000, thinkingTokens: 300,
      modelTimeMs: 3000, toolTimeMs: null, avgTtftMs: 500
    },
    progress: { status: 'complete', toolCount: 0, recentActivity: [], tasks: [] },
    turns: [{ turnNumber: 1, status: 'complete' }],
    requests: [
      { id: 'r1', tps: 100, model: 'Gemini 4 Neon', timestampMs: baseTs + 1000 },
      { id: 'r2', tps: 180, model: 'Gemini 4 Neon', timestampMs: baseTs + 2000 }
    ],
    errors: []
  };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { enabled: true, contextRing: true, speedStats: true, subagentTelemetry: true, language: 'zh-CN' });
      } else if (req.method === 'state') {
        p.context.__agyPowertoolsReceive(req.id, JSON.parse(JSON.stringify(sampleState)));
      } else if (req.method === 'subagents.stats') {
        p.context.__agyPowertoolsReceive(req.id, {
          items: {
            'sub-pr3': {
              conversationId: 'sub-pr3',
              modelName: 'Gemini 4 Hydrogen',
              shortModel: 'Hydrogen',
              contextWindow: { usedTokens: 12000, maxTokens: 200000, usedPercent: 6, compactedPending: true, categories: [] },
              telemetry: { totalTokens: 12000, tps: 95, latestTps: 140, requestCount: 2, errorCount: 0, toolCount: 0 }
            }
          }
        });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      }
    });
  };
  p.context.__agyInitialSettings = { enabled: true, contextRing: true, speedStats: true, subagentTelemetry: true, language: 'zh-CN' };
  vm.runInContext(source, p.context);
  await new Promise(r => setTimeout(r, 40));

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    return { ...node, children: (Array.isArray(node.children) ? node.children : [node.children]).map(expand) };
  };
  const findAll = (node, pred, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) { for (const c of node) findAll(c, pred, acc); return acc; }
    if (pred(node)) acc.push(node);
    findAll(node.children, pred, acc);
    return acc;
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    return collectText(node.children);
  };
  const renderSlot = (slot, el) => { activeSlot = slot; hookIdx = 0; return expand(el); };

  const ringTree = renderSlot('ring', rendered.get('ring'));
  // 1. Non-zero tokens with 0% rounded percentage displays <0.1%
  const ctxTrigger = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-context-ring-trigger')[0];
  assert.ok(collectText(ctxTrigger).includes('<0.1%'));

  // 2. SpeedIcon needle differentiates high-TPS models (180 tok/s does not saturate at 105 deg)
  const spdTrigger = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-speed-stats-trigger')[0];
  const needle = findAll(spdTrigger, n => n.type === 'line')[0];
  const degMatch = String(needle.props.style.transform || '').match(/rotate\((-?\d+)deg\)/);
  assert.ok(degMatch, 'Expected needle rotation');
  const deg180 = Number(degMatch[1]);
  assert.ok(deg180 > 60 && deg180 < 105, `Expected 180 tok/s needle between 60 and 105 deg, got ${deg180}`);

  // 3. Thinking token row is indented, shows share %, and explains inclusion in Output without middle dots
  const thinkingRow = findAll(ringTree, n => n.props?.['data-testid'] === 'agy-stats-thinking-row')[0];
  assert.ok(thinkingRow);
  assert.match(thinkingRow.props.className, /\bpl-4\b/);
  assert.ok(String(thinkingRow.props['data-pt-tip'] || '').includes('输出'));
  assert.ok(collectText(thinkingRow).includes('30%'));
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(collectText(ringTree)), false);

  // 4. Letterboxed SVG hover maps cursor inside centered viewBox accurately
  const rawRing = rendered.get('ring').type(rendered.get('ring').props);
  const statsPopup = findAll(rawRing, n => n.props?.['data-testid'] === 'agy-stats-popup')[0];
  const statsEl = statsPopup.children[0];
  let statsTree = renderSlot('stats-hover', statsEl);
  const sparkSvg = findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-svg')[0];
  // Rendered box is 344x52 (244x52 viewBox centered with 50px left/right letterbox). clientX=55 -> relX=5 -> point #1
  sparkSvg.props.onMouseMove({ clientX: 55, currentTarget: { getBoundingClientRect: () => ({ left: 0, width: 344, height: 52 }) } });
  statsTree = renderSlot('stats-hover', statsEl);
  assert.equal(collectText(findAll(statsTree, n => n.props?.['data-testid'] === 'agy-spark-readout')[0]), '#1 100 tok/s');

  // 5. SubagentComposerEntry parity: uses latestTps (140) and ≈ prefix when compactedPending
  const subTree = renderSlot('sub', rendered.get('subagent-composer'));
  const subCtxTrigger = findAll(subTree, n => n.props?.['data-testid'] === 'agy-subagent-context-ring-trigger')[0];
  const subSpdTrigger = findAll(subTree, n => n.props?.['data-testid'] === 'agy-subagent-speed-stats-trigger')[0];
  assert.ok(collectText(subCtxTrigger).includes('≈6%'));
  assert.ok(collectText(subSpdTrigger).includes('140 tok/s'));

  p.context.__agyPowertools.dispose();
});

test('Issue #271 native-ui: enabling only betaActivityTranslate lazy-loads native-beta-ai.js and disposes cleanly on disable', async () => {
  const p = page(true);
  const hostCalls = [];
  let mountedArgs = null;
  let syncCalls = 0;
  let disposeCalls = 0;
  let stored = {
    enabled: true,
    betaThinkingTranslate: false,
    betaActivityTranslate: false,
    betaThinkingTrigger: 'manual',
    betaComposerPredict: false,
    betaPromptEnhance: false,
    language: 'zh-CN'
  };
  let env = null;

  p.context.__agyPanels = value => { env = value; return { Page: () => null, Sidebar: () => null, dispose() {} }; };
  p.context.__agyNativeAdapter.installPage = () => true;
  p.context.__agyInitialSettings = { ...stored };
  p.context.__agyPowertoolsHost = raw => {
    const req = JSON.parse(raw);
    hostCalls.push(req);
    queueMicrotask(() => {
      if (req.method === 'settings.get') {
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'settings.set') {
        stored = { ...stored, ...req.settings };
        p.context.__agyPowertoolsReceive(req.id, { ...stored });
      } else if (req.method === 'beta.ensureLoaded') {
        p.context.__agyBetaAi = {
          mountBetaAi(args) {
            mountedArgs = args;
            return {
              sync() { syncCalls++; },
              dispose() { disposeCalls++; }
            };
          }
        };
        p.context.__agyPowertoolsReceive(req.id, { ok: true });
      } else {
        p.context.__agyPowertoolsReceive(req.id, { ok: true, requests: [], errors: [] });
      }
    });
  };

  vm.runInContext(source, p.context);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));

  assert.equal(hostCalls.some(c => c.method === 'beta.ensureLoaded'), false);
  assert.equal(mountedArgs, null);

  // Enabling ONLY betaActivityTranslate (with betaThinkingTranslate === false & manual trigger) lazy-loads Beta AI
  await env.change({ betaActivityTranslate: true });
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(hostCalls.filter(c => c.method === 'beta.ensureLoaded').length, 1);
  assert.ok(mountedArgs);
  assert.equal(mountedArgs.options().betaThinkingTranslate, false);
  assert.equal(mountedArgs.options().betaActivityTranslate, true);
  assert.equal(mountedArgs.options().betaThinkingTrigger, 'manual');
  assert.ok(syncCalls >= 1);

  // Disabling betaActivityTranslate disposes Beta AI when all other Beta AI toggles are off
  await env.change({ betaActivityTranslate: false });
  assert.equal(disposeCalls, 1);

  p.context.__agyPowertools.dispose();
});
