import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import vm from 'node:vm';
import {
  BUILTIN_CSS_THEMES,
  BUILTIN_CSS_THEME_IDS,
  CUSTOM_CSS_MAX_BYTES,
  CUSTOM_CSS_THEMES_MAX_COUNT,
  createCustomCssTheme,
  customCssThemePath,
  deleteCustomCssTheme,
  listCustomCssThemes,
  loadThemeCss,
  resetBuiltinThemeCss,
  resolveCustomCssTheme,
  saveThemeCss,
  themeCssFileStamp
} from '../lib/custom-css-themes.mjs';
import {
  loadCustomCss,
  nativeSource,
  saveCustomCss,
  startNativeIntegration,
  swarmI18nSource
} from '../lib/native-host.mjs';
import { createSettingsStore, DEFAULT_SETTINGS, exportSettingsPayload, sanitizeImportedSettings } from '../lib/settings.mjs';
import { toZhTw } from '../lib/zh-tw.mjs';

function makeTempDir(prefix = 'agy-custom-css-') {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  return {
    dir,
    clean: () => rmSync(dir, { recursive: true, force: true })
  };
}

function makeHubVm({ initialSettings = {}, customCss = '', customCssTheme = 'default', customCssRevision = 0, hostHandler = null } = {}) {
  const nodes = [];
  const element = () => ({
    dataset: {}, setAttribute() {}, addEventListener() {},
    append(child) { child.parentNode = this; },
    remove() { this.parentNode = null; }
  });
  const head = element();
  const document = {
    readyState: 'complete', head, body: element(),
    documentElement: { toggleAttribute() {}, removeAttribute() {} },
    createElement() { const node = element(); nodes.push(node); return node; },
    getElementById(id) { return nodes.find(node => node.id === id && node.parentNode); },
    addEventListener() {}, querySelectorAll: () => [], querySelector: () => null
  };
  let env = null;
  let stored = { ...DEFAULT_SETTINGS, enabled: true, customCssEnabled: true, customCssTheme, ...initialSettings };
  const ctx = vm.createContext({
    document, location: { pathname: '/' }, AbortController,
    React: { createElement() { return {}; } }, ReactDOM: { createRoot() {} }, HC() {},
    __agyNativeAdapter: { wrap() {}, installPage: () => true },
    __agyDefaultSettings: DEFAULT_SETTINGS,
    __agyInitialSettings: stored,
    __agyCustomCss: customCss,
    __agyCustomCssTheme: stored.customCssTheme || 'default',
    __agyCustomCssRevision: customCssRevision,
    __agyPanels(value) { env = value; return { dispose() {} }; },
    __agyPowertoolsHost(raw) {
      const req = JSON.parse(raw);
      if (hostHandler) {
        hostHandler(req, reply => queueMicrotask(() => ctx.__agyPowertoolsReceive?.(req.id, reply)), () => stored, next => { stored = next; });
        return;
      }
      if (req.method === 'settings.set') stored = { ...stored, ...req.settings };
      else if (req.method === 'settings.reset') stored = { ...DEFAULT_SETTINGS };
      else if (req.method === 'settings.import') stored = { ...stored, ...(req.payload?.settings || {}) };
      queueMicrotask(() => {
        if (req.method === 'settings.import') {
          ctx.__agyPowertoolsReceive?.(req.id, { settings: stored, appliedCount: 1, importedKeys: Object.keys(req.payload?.settings || {}), skippedKeys: [] });
        } else if (req.method.startsWith('settings.')) {
          ctx.__agyPowertoolsReceive?.(req.id, stored);
        } else if (req.method === 'i18n.pack') {
          ctx.__agyPowertoolsReceive?.(req.id, { pack: null, custom: [] });
        } else {
          ctx.__agyPowertoolsReceive?.(req.id, {});
        }
      });
    },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}
  });
  vm.runInContext(readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8'), ctx);
  return { ctx, document, env: () => env };
}

function makePanelsHarness({ lang = 'zh-CN', initialOptions = {}, envOverrides = {}, onCopy } = {}) {
  const findNodes = (tree, pred, out = []) => {
    if (!tree || typeof tree !== 'object') return out;
    if (Array.isArray(tree)) { for (const item of tree) findNodes(item, pred, out); return out; }
    if (pred(tree)) out.push(tree);
    if (tree.props?.children) findNodes(tree.props.children, pred, out);
    if (tree.props?.rightElement) findNodes(tree.props.rightElement, pred, out);
    return out;
  };
  const collectText = node => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) return node.map(collectText).join('');
    return collectText(node.props?.children);
  };
  const hookMap = new Map();
  let activeKey = '';
  let hookIndex = 0;
  let currentOpts = { ...DEFAULT_SETTINGS, language: lang, enabled: true, customCssEnabled: true, customCssTheme: 'default', ...initialOptions };
  const React = {
    createElement(type, props, ...children) {
      return { type, props: { ...(props || {}), children: children.length <= 1 ? children[0] : children } };
    },
    useState(init) {
      let slots = hookMap.get(activeKey);
      if (!slots) { slots = []; hookMap.set(activeKey, slots); }
      const idx = hookIndex++;
      if (idx >= slots.length) slots.push(typeof init === 'function' ? init() : init);
      return [slots[idx], val => { slots[idx] = typeof val === 'function' ? val(slots[idx]) : val; }];
    },
    useEffect() {},
    useMemo(fn) { return fn(); },
    useRef(init) { return { current: init }; },
    useCallback(fn) { return fn; },
    useSyncExternalStore(_sub, getSnap) { return getSnap(); }
  };
  const renderTree = (el, path = 'root') => {
    if (!el || typeof el !== 'object') return el;
    if (Array.isArray(el)) return el.map((item, i) => renderTree(item, `${path}.${i}`));
    if (typeof el.type === 'function') {
      const prevKey = activeKey;
      const prevIdx = hookIndex;
      activeKey = `${path}:${el.type.name || 'fn'}`;
      hookIndex = 0;
      try { return renderTree(el.type(el.props || {}), `${path}.fn`); }
      finally { activeKey = prevKey; hookIndex = prevIdx; }
    }
    const nextProps = { ...(el.props || {}) };
    if ('children' in nextProps) nextProps.children = renderTree(nextProps.children, `${path}.c`);
    if ('rightElement' in nextProps) nextProps.rightElement = renderTree(nextProps.rightElement, `${path}.r`);
    return { ...el, props: nextProps };
  };
  const noopComp = props => React.createElement('div', props, props?.children);
  const ctx = vm.createContext({
    React,
    B: noopComp, Uy: noopComp, XP: noopComp, UP: noopComp, TP: noopComp, VP: noopComp,
    HC: noopComp, IC: noopComp, JC: noopComp, KC: noopComp, GC: noopComp,
    dq: noopComp, k0: noopComp, Sy: noopComp, kT: noopComp, lT: noopComp, mT: noopComp, nT: noopComp, um: noopComp, HU: noopComp,
    document: { head: { append() {} }, createElement: () => ({ dataset: {}, remove() {} }), getElementById: () => null },
    navigator: { clipboard: { writeText: async text => { onCopy?.(text); } } },
    __agyToZhTw: toZhTw,
    __agyI18n: {
      t: s => s,
      uiText: (zh, en, l) => l === 'en' ? en : l === 'zh-TW' ? toZhTw(zh) : l === 'zh-CN' ? zh : en
    },
    setTimeout: () => 1, clearTimeout() {}
  });
  vm.runInContext(readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8'), ctx);
  const panels = ctx.__agyPanels({
    adapter: { capabilities: () => ({}) },
    bindings: { Uy: noopComp, XP: noopComp, UP: noopComp, TP: noopComp, VP: noopComp, HC: noopComp, IC: noopComp, JC: noopComp, dq: noopComp, k0: noopComp },
    t: s => s, version: '2.19.1', defaults: DEFAULT_SETTINGS,
    options: () => currentOpts,
    customCssText: () => '',
    customCssTheme: () => currentOpts.customCssTheme,
    loadCustomCss: async () => ({ ok: true, themeId: 'default', css: '', path: '/tmp/custom.css', maxBytes: CUSTOM_CSS_MAX_BYTES, modified: false, builtin: true, builtinCss: '' }),
    saveCustomCss: async css => ({ ok: true, themeId: currentOpts.customCssTheme, css }),
    createCustomCssTheme: async name => ({ ok: true, themeId: 'custom-1', css: `/* ${name} */\n` }),
    deleteCustomCssTheme: async () => ({ ok: true, activeTheme: 'default', themeId: 'default', css: '' }),
    resetCustomCssTheme: async id => ({ ok: true, themeId: id, css: BUILTIN_CSS_THEMES[id]?.css || '', modified: false }),
    change: async patch => { currentOpts = { ...currentOpts, ...patch }; },
    subscribe: () => () => {}, revision: () => 0,
    settingsError: () => '', customFontError: () => '', customFontNotice: () => '',
    proxyStatus: () => null, updateNotice: () => null, updateInstallState: () => null,
    state: () => null, dashboard: () => null, account: () => null, accounts: () => null, estimates: () => [], fxRate: () => 7,
    ...envOverrides
  });
  return {
    panels,
    render: () => renderTree(React.createElement(panels.Settings, {})),
    findNodes,
    collectText,
    getOptions: () => currentOpts,
    setOptions: next => { currentOpts = { ...currentOpts, ...next }; }
  };
}

test('loadCustomCss and saveCustomCss persist default custom.css safely, enforce 256 KB cap, and clear cleanly', () => {
  const tmp = makeTempDir();
  try {
    assert.equal(loadCustomCss(tmp.dir), '');

    const sample = '/* Hide archive button */\r\n.agy-row-actions [data-testid="conversation-archive-button"] { display: none !important; }\r\n';
    const saved = saveCustomCss(tmp.dir, sample);
    assert.equal(saved.ok, true);
    assert.equal(saved.themeId, 'default');
    assert.equal(saved.path, join(tmp.dir, 'custom.css'));
    assert.equal(saved.maxBytes, CUSTOM_CSS_MAX_BYTES);
    assert.equal(saved.css, sample.replaceAll('\r\n', '\n'));
    assert.equal(saved.bytes, Buffer.byteLength(saved.css, 'utf8'));
    assert.equal(loadCustomCss(tmp.dir), saved.css);

    assert.throws(() => saveCustomCss(tmp.dir, 123), TypeError);
    assert.throws(() => saveCustomCss(tmp.dir, 'a'.repeat(CUSTOM_CSS_MAX_BYTES + 1)), /256 KB/);
    assert.equal(loadCustomCss(tmp.dir), saved.css, 'Failed oversized save must not corrupt existing custom.css');

    const limit = 'x'.repeat(CUSTOM_CSS_MAX_BYTES);
    writeFileSync(join(tmp.dir, 'custom.css'), limit, 'utf8');
    assert.equal(loadCustomCss(tmp.dir), limit);
    writeFileSync(join(tmp.dir, 'custom.css'), `${limit}x`, 'utf8');
    assert.equal(loadCustomCss(tmp.dir), '');

    const cleared = saveCustomCss(tmp.dir, '');
    assert.equal(cleared.ok, true);
    assert.equal(cleared.bytes, 0);
    assert.equal(loadCustomCss(tmp.dir), '');
  } finally {
    tmp.clean();
  }
});

test('BUILTIN_CSS_THEMES satisfy strict safety invariants, lazily materialize on disk, track modified, and reset cleanly', () => {
  const tmp = makeTempDir();
  try {
    assert.deepEqual(BUILTIN_CSS_THEME_IDS, ['default', 'warm-paper', 'morandi']);
    assert.equal(BUILTIN_CSS_THEMES.default.css, '');
    for (const presetId of ['warm-paper', 'morandi']) {
      const css = BUILTIN_CSS_THEMES[presetId].css;
      assert.ok(typeof css === 'string' && css.length > 0, `Expected CSS for ${presetId}`);
      assert.doesNotMatch(css, /Anthropic|Styrene|Tiempos|Copernicus|Sohne/i, `${presetId} must not reference proprietary fonts`);
      assert.doesNotMatch(css, /font-family/i, `${presetId} must not override font-family`);
      assert.doesNotMatch(css, /:nth-child/i, `${presetId} must not use fragile :nth-child hacks`);
      assert.doesNotMatch(css, /data-agy-management-page/i, `${presetId} must never touch management page`);
      assert.doesNotMatch(css, /@import|url\(/i, `${presetId} must stay static with no remote imports`);
      assert.doesNotMatch(css, /[\u00b7\u2022\u2027\u30fb]/, `${presetId} must contain zero forbidden middle dots`);
      assert.match(css, /:root, body, body\[data-agy-theme\]\s*\{[\s\S]*--background:[^;\n]+!important;[\s\S]*--card:[^;\n]+!important;[\s\S]*--card-border:[^;\n]+!important;[\s\S]*--card-edge:[^;\n]+!important;[\s\S]*--sidebar:[^;\n]+!important;[\s\S]*--sidebar-secondary:[^;\n]+!important;[\s\S]*--secondary:[^;\n]+!important;[\s\S]*--border:[^;\n]+!important;[\s\S]*--onyx-frame:[^;\n]+!important;[\s\S]*--onyx-well:[^;\n]+!important;[\s\S]*--onyx-raised:[^;\n]+!important;[\s\S]*--onyx-selected:[^;\n]+!important;[\s\S]*--onyx-key:[^;\n]+!important;/);
      assert.match(css, /:root\.dark, body\.dark, body\[data-agy-theme\]\.dark\s*\{[\s\S]*--background:[^;\n]+!important;[\s\S]*--card:[^;\n]+!important;[\s\S]*--card-border:[^;\n]+!important;[\s\S]*--card-edge:[^;\n]+!important;[\s\S]*--sidebar:[^;\n]+!important;[\s\S]*--sidebar-secondary:[^;\n]+!important;[\s\S]*--secondary:[^;\n]+!important;[\s\S]*--border:[^;\n]+!important;[\s\S]*--onyx-frame:[^;\n]+!important;[\s\S]*--onyx-well:[^;\n]+!important;[\s\S]*--onyx-raised:[^;\n]+!important;[\s\S]*--onyx-selected:[^;\n]+!important;[\s\S]*--onyx-key:[^;\n]+!important;/);
    }

    // Listing themes is read-only and does NOT prematurely materialize built-in files
    const listed = listCustomCssThemes(tmp.dir);
    assert.deepEqual(listed.map(t => t.id), ['default', 'warm-paper', 'morandi']);
    assert.equal(existsSync(join(tmp.dir, 'themes')), false);
    assert.equal(listed.every(t => t.modified === false), true);

    // Lazy materialization creates themes/warm-paper.css when selected/loaded with materialize: true
    const warmPath = join(tmp.dir, 'themes', 'warm-paper.css');
    const loadedWarm = loadThemeCss(tmp.dir, 'warm-paper', { materialize: true });
    assert.equal(existsSync(warmPath), true);
    assert.equal(loadedWarm.themeId, 'warm-paper');
    assert.equal(loadedWarm.path, warmPath);
    assert.equal(loadedWarm.css, BUILTIN_CSS_THEMES['warm-paper'].css);
    assert.equal(loadedWarm.modified, false);
    assert.equal(readFileSync(warmPath, 'utf8'), BUILTIN_CSS_THEMES['warm-paper'].css);

    // CRLF line endings matching factory default still evaluate modified=false
    writeFileSync(warmPath, BUILTIN_CSS_THEMES['warm-paper'].css.replaceAll('\n', '\r\n'), 'utf8');
    assert.equal(loadThemeCss(tmp.dir, 'warm-paper').modified, false);

    // Modifying warm-paper marks modified=true, and resetBuiltinThemeCss restores factory CSS & clears modified
    const customWarm = `${BUILTIN_CSS_THEMES['warm-paper'].css}\n/* tweak */\n.card { border-radius: 14px; }`;
    const savedWarm = saveThemeCss(tmp.dir, 'warm-paper', customWarm);
    assert.equal(savedWarm.modified, true);
    assert.equal(listCustomCssThemes(tmp.dir).find(t => t.id === 'warm-paper').modified, true);

    const resetWarm = resetBuiltinThemeCss(tmp.dir, 'warm-paper');
    assert.equal(resetWarm.ok, true);
    assert.equal(resetWarm.modified, false);
    assert.equal(resetWarm.css, BUILTIN_CSS_THEMES['warm-paper'].css);
    assert.equal(readFileSync(warmPath, 'utf8'), BUILTIN_CSS_THEMES['warm-paper'].css);
    assert.equal(listCustomCssThemes(tmp.dir).find(t => t.id === 'warm-paper').modified, false);

    // Built-in themes cannot be deleted
    for (const id of ['default', 'warm-paper', 'morandi']) {
      assert.throws(() => deleteCustomCssTheme(tmp.dir, id), /Built-in/);
    }
  } finally {
    tmp.clean();
  }
});

test('custom user themes support create, save, list, delete, missing-theme fallback, validation, and 50-theme cap', () => {
  const tmp = makeTempDir();
  try {
    // Create ASCII, duplicate ASCII, CJK, reserved-word, and comment-breaking names
    const c1 = createCustomCssTheme(tmp.dir, { name: 'Ocean Blue' });
    assert.equal(c1.themeId, 'ocean-blue');
    assert.equal(c1.theme.name, 'Ocean Blue');
    assert.equal(existsSync(join(tmp.dir, 'themes', 'ocean-blue.css')), true);
    assert.equal(existsSync(join(tmp.dir, 'themes', 'index.json')), true);

    const c2 = createCustomCssTheme(tmp.dir, { name: 'Ocean Blue' });
    assert.equal(c2.themeId, 'ocean-blue-2');

    const c3 = createCustomCssTheme(tmp.dir, { name: '深夜护眼' });
    assert.equal(c3.themeId, 'theme-1');
    assert.equal(c3.theme.name, '深夜护眼');

    const c4 = createCustomCssTheme(tmp.dir, { name: 'CON' });
    assert.equal(c4.themeId, 'theme-con');

    const c5 = createCustomCssTheme(tmp.dir, { name: 'default' });
    assert.equal(c5.themeId, 'theme-default');

    const c6 = createCustomCssTheme(tmp.dir, { name: 'Safe */ Comment' });
    assert.equal(readFileSync(c6.path, 'utf8').includes('/* Safe * / Comment */'), true);

    // Verify atomic index.json format
    const index = JSON.parse(readFileSync(join(tmp.dir, 'themes', 'index.json'), 'utf8'));
    assert.equal(index.version, 1);
    assert.equal(index.themes.length, 6);

    // Save custom CSS and verify stamp changes
    const stampBefore = themeCssFileStamp(tmp.dir, 'ocean-blue');
    const saved = saveThemeCss(tmp.dir, 'ocean-blue', 'body[data-agy-theme] { --primary: #0077cc !important; }');
    assert.equal(saved.ok, true);
    assert.equal(loadThemeCss(tmp.dir, 'ocean-blue').css, 'body[data-agy-theme] { --primary: #0077cc !important; }');
    assert.notEqual(themeCssFileStamp(tmp.dir, 'ocean-blue'), stampBefore);

    // Cannot reset a user custom theme
    assert.throws(() => resetBuiltinThemeCss(tmp.dir, 'ocean-blue'), /built-in/i);

    // Delete user theme removes both index entry and .css file
    const deleted = deleteCustomCssTheme(tmp.dir, 'ocean-blue');
    assert.equal(deleted.ok, true);
    assert.equal(deleted.deletedId, 'ocean-blue');
    assert.equal(existsSync(join(tmp.dir, 'themes', 'ocean-blue.css')), false);
    assert.equal(listCustomCssThemes(tmp.dir).some(t => t.id === 'ocean-blue'), false);

    // Missing theme gracefully falls back to default (custom.css)
    saveCustomCss(tmp.dir, '.default-fallback { opacity: 0.95; }');
    const resolved = resolveCustomCssTheme(tmp.dir, 'missing-from-other-machine');
    assert.equal(resolved.id, 'default');
    assert.equal(resolved.fallback, true);
    assert.equal(resolved.path, join(tmp.dir, 'custom.css'));
    const fallbackLoaded = loadThemeCss(tmp.dir, 'missing-from-other-machine');
    assert.equal(fallbackLoaded.themeId, 'default');
    assert.equal(fallbackLoaded.fallback, true);
    assert.equal(fallbackLoaded.css, '.default-fallback { opacity: 0.95; }');

    // Validation errors
    assert.throws(() => createCustomCssTheme(tmp.dir, { name: '' }), /empty/i);
    assert.throws(() => createCustomCssTheme(tmp.dir, { name: '   ' }), /empty/i);
    assert.throws(() => createCustomCssTheme(tmp.dir, { name: 'a'.repeat(41) }), /40/);
    assert.throws(() => createCustomCssTheme(tmp.dir, { name: 'bad\nname' }), /invalid/i);
    assert.throws(() => createCustomCssTheme(tmp.dir, { name: 'Valid', id: 'warm-paper' }), /reserved/i);
    assert.throws(() => createCustomCssTheme(tmp.dir, { name: 'Valid', id: '../escape' }), /Invalid/);
    assert.throws(() => createCustomCssTheme(tmp.dir, { name: 'Valid', id: 'con' }), /Invalid/);
    assert.throws(() => customCssThemePath(tmp.dir, '../evil'), /Invalid/);
    assert.throws(() => customCssThemePath(tmp.dir, 'nul'), /Invalid/);
    assert.throws(() => saveThemeCss(tmp.dir, 'nonexistent', '.a{}'), /not found/i);
    assert.throws(() => deleteCustomCssTheme(tmp.dir, 'nonexistent'), /not found/i);

    // Enforce max 50 custom themes
    const capTmp = makeTempDir('agy-theme-cap-');
    try {
      for (let i = 1; i <= CUSTOM_CSS_THEMES_MAX_COUNT; i++) {
        createCustomCssTheme(capTmp.dir, { name: `Theme ${i}` });
      }
      assert.throws(() => createCustomCssTheme(capTmp.dir, { name: 'Theme 51' }), /50/);
    } finally {
      capTmp.clean();
    }
  } finally {
    tmp.clean();
  }
});

test('symlink protections reject symlinks on custom.css, themes/ directory, themes/index.json, and themes/<id>.css without touching targets', t => {
  const tmp = makeTempDir();
  try {
    // 1. Symlinked themes/ directory (junction on Windows, dir symlink on POSIX)
    const externalDir = join(tmp.dir, 'external-dir');
    mkdirSync(externalDir, { recursive: true });
    const secretFile = join(externalDir, 'warm-paper.css');
    writeFileSync(secretFile, '/* secret */', 'utf8');
    const themesLink = join(tmp.dir, 'themes');
    symlinkSync(externalDir, themesLink, process.platform === 'win32' ? 'junction' : 'dir');

    assert.equal(loadThemeCss(tmp.dir, 'warm-paper', { materialize: true }).css, '', 'Symlinked themes/ dir must never be read');
    assert.throws(() => saveThemeCss(tmp.dir, 'warm-paper', '.x{}'), /symbolic link/);
    assert.throws(() => resetBuiltinThemeCss(tmp.dir, 'warm-paper'), /symbolic link/);
    assert.throws(() => createCustomCssTheme(tmp.dir, { name: 'Evil' }), /symbolic link/);
    assert.equal(readFileSync(secretFile, 'utf8'), '/* secret */');

    // 2. File symlinks for custom.css, themes/warm-paper.css, and themes/<custom>.css
    const tmp2 = makeTempDir('agy-css-file-link-');
    try {
      const target = join(tmp2.dir, 'other.css');
      const css = '.target { color: red; }';
      writeFileSync(target, css);
      try {
        symlinkSync(target, join(tmp2.dir, 'custom.css'), 'file');
      } catch (error) {
        if (process.platform === 'win32' && error.code === 'EPERM') {
          t.skip('Windows requires permission to create file symlinks');
          return;
        }
        throw error;
      }
      assert.equal(loadCustomCss(tmp2.dir), '');
      assert.throws(() => saveCustomCss(tmp2.dir, ''), /symbolic link/);
      assert.equal(readFileSync(target, 'utf8'), css);

      mkdirSync(join(tmp2.dir, 'themes'), { recursive: true });
      symlinkSync(target, join(tmp2.dir, 'themes', 'warm-paper.css'), 'file');
      assert.equal(loadThemeCss(tmp2.dir, 'warm-paper', { materialize: true }).css, '');
      assert.throws(() => saveThemeCss(tmp2.dir, 'warm-paper', '.override{}'), /symbolic link/);
      assert.throws(() => resetBuiltinThemeCss(tmp2.dir, 'warm-paper'), /symbolic link/);
      assert.equal(readFileSync(target, 'utf8'), css);

      const created = createCustomCssTheme(tmp2.dir, { name: 'Linked' });
      rmSync(created.path);
      symlinkSync(target, created.path, 'file');
      assert.equal(loadThemeCss(tmp2.dir, created.themeId).css, '');
      assert.throws(() => saveThemeCss(tmp2.dir, created.themeId, '.override{}'), /symbolic link/);
      assert.throws(() => deleteCustomCssTheme(tmp2.dir, created.themeId), /symbolic link/);
      assert.equal(readFileSync(target, 'utf8'), css);
    } finally {
      tmp2.clean();
    }
  } finally {
    tmp.clean();
  }
});

test('Hub applies single-layer CSS, explicit false immediately, retains it for CSS-only updates, and ignores stale revisions', () => {
  const { ctx, document } = makeHubVm();
  try {
    const css = '.test { color: red; }';
    const id = 'agy-powertools-custom-css';
    ctx.__agyApplyCustomCss(css, true, 7, 'default');
    assert.equal(document.getElementById(id)?.textContent, css);
    assert.equal(ctx.__agyCustomCssAppliedTheme, 'default');

    // Switching to another theme replaces style text cleanly in a single layer (no leftover rules!)
    ctx.__agyApplyCustomCss(BUILTIN_CSS_THEMES['warm-paper'].css, true, 8, 'warm-paper');
    assert.equal(document.getElementById(id)?.textContent, BUILTIN_CSS_THEMES['warm-paper'].css);
    assert.equal(document.getElementById(id)?.textContent.includes('.test'), false);
    assert.equal(ctx.__agyCustomCssAppliedTheme, 'warm-paper');

    ctx.__agyApplyCustomCss(css, false);
    assert.equal(document.getElementById(id), undefined);
    assert.equal(ctx.__agyCustomCssAppliedRev, 8);
    assert.equal(ctx.__agyCustomCssAppliedActive, false);
    ctx.__agyApplyCustomCss('.test { color: blue; }');
    assert.equal(document.getElementById(id), undefined);
    // Stale lower revision must not resurrect CSS or roll back state
    ctx.__agyApplyCustomCss('.stale { color: green; }', true, 7, 'default');
    assert.equal(document.getElementById(id), undefined);
    assert.equal(ctx.__agyCustomCssAppliedRev, 8);
    assert.equal(ctx.__agyCustomCssAppliedActive, false);
  } finally {
    ctx.__agyPowertools.dispose();
  }
});

test('local options toggles (customCssEnabled / enabled) take effect immediately without being suppressed by stale hostCustomCssActive', async () => {
  const { ctx, document, env } = makeHubVm({ customCss: '.a { color: red; }', customCssRevision: 1 });
  const id = 'agy-powertools-custom-css';
  try {
    assert.equal(typeof env().loadCustomCss, 'function');
    assert.equal(typeof env().saveCustomCss, 'function');
    assert.equal(typeof env().createCustomCssTheme, 'function');
    assert.equal(typeof env().deleteCustomCssTheme, 'function');
    assert.equal(typeof env().resetCustomCssTheme, 'function');

    ctx.__agyApplyCustomCss('.a { color: red; }', true, 2, 'default');
    assert.equal(document.getElementById(id)?.textContent, '.a { color: red; }');
    assert.equal(ctx.__agyCustomCssAppliedActive, true);

    await env().change({ customCssEnabled: false });
    assert.equal(document.getElementById(id), undefined, 'Disabling customCssEnabled must immediately remove injected style');
    assert.equal(ctx.__agyCustomCssAppliedActive, false);

    await env().change({ customCssEnabled: true });
    assert.equal(document.getElementById(id)?.textContent, '.a { color: red; }', 'Re-enabling customCssEnabled must immediately re-apply style');
    assert.equal(ctx.__agyCustomCssAppliedActive, true);

    ctx.__agyApplyCustomCss('.a { color: blue; }', true, 3, 'default');
    assert.equal(document.getElementById(id)?.textContent, '.a { color: blue; }');
    await env().change({ enabled: false });
    assert.equal(document.getElementById(id), undefined, 'Disabling Powertools master switch must immediately remove style');
    assert.equal(ctx.__agyCustomCssAppliedActive, false);

    await env().change({ enabled: true });
    assert.equal(document.getElementById(id)?.textContent, '.a { color: blue; }');
    assert.equal(ctx.__agyCustomCssAppliedActive, true);
  } finally {
    ctx.__agyPowertools.dispose();
  }
});

test('native-ui env custom CSS theme helpers send themeId on wire without colliding with numeric RPC id and update live style cleanly', async () => {
  const seen = [];
  const { ctx, document, env } = makeHubVm({
    initialSettings: { enabled: true, customCssEnabled: true, customCssTheme: 'default' },
    customCss: '.orig { color: red; }',
    customCssRevision: 1,
    hostHandler(req, reply, getStored) {
      seen.push(req);
      assert.equal(Number.isInteger(req.id), true, `RPC id must stay integer for ${req.method}`);
      if (req.method === 'customCss.createTheme') {
        reply({ ok: true, themeId: 'ocean', activeTheme: 'ocean', isActiveTheme: true, css: '/* Ocean */\n', active: true, revision: 2 });
      } else if (req.method === 'customCss.set') {
        reply({ ok: true, themeId: req.themeId, activeTheme: req.themeId, isActiveTheme: true, css: req.css, active: true, revision: 3 });
      } else if (req.method === 'customCss.resetTheme') {
        reply({ ok: true, themeId: req.themeId, activeTheme: req.themeId, isActiveTheme: true, css: BUILTIN_CSS_THEMES['warm-paper'].css, active: true, revision: 4 });
      } else if (req.method === 'customCss.deleteTheme') {
        reply({ ok: true, deletedId: req.themeId, switchedToDefault: true, activeTheme: 'default', themeId: 'default', isActiveTheme: true, css: '.orig { color: red; }', active: true, revision: 5 });
      } else if (req.method === 'settings.get') {
        reply(getStored());
      } else {
        reply({ ok: true });
      }
    }
  });
  const id = 'agy-powertools-custom-css';
  try {
    await env().createCustomCssTheme('Ocean');
    assert.equal(seen.find(r => r.method === 'customCss.createTheme')?.name, 'Ocean');
    assert.equal(document.getElementById(id)?.textContent, '/* Ocean */\n');
    assert.equal(env().customCssTheme(), 'ocean');

    await env().saveCustomCss('.ocean { color: teal; }', 'ocean');
    assert.equal(seen.find(r => r.method === 'customCss.set')?.themeId, 'ocean');
    assert.equal(document.getElementById(id)?.textContent, '.ocean { color: teal; }');

    await env().resetCustomCssTheme('warm-paper');
    assert.equal(seen.find(r => r.method === 'customCss.resetTheme')?.themeId, 'warm-paper');

    await env().deleteCustomCssTheme('ocean');
    assert.equal(seen.find(r => r.method === 'customCss.deleteTheme')?.themeId, 'ocean');
    assert.equal(env().customCssTheme(), 'default');
    assert.equal(document.getElementById(id)?.textContent, '.orig { color: red; }');
  } finally {
    ctx.__agyPowertools.dispose();
  }
});

test('concurrent __agyApplyCustomCss push arriving during async i18n.pack fetch is preserved', async () => {
  let resolvePack = null;
  const { ctx, document, env } = makeHubVm({
    initialSettings: { language: 'zh-CN', enabled: true, customCssEnabled: true },
    customCss: '.live { color: red; }',
    customCssRevision: 1,
    hostHandler(req, reply, getStored, setStored) {
      if (req.method === 'settings.set') {
        const next = { ...getStored(), ...req.settings };
        setStored(next);
        reply(next);
      } else if (req.method === 'i18n.pack') {
        resolvePack = () => reply({ pack: null, custom: [] });
      } else {
        reply(getStored());
      }
    }
  });
  const id = 'agy-powertools-custom-css';
  try {
    assert.equal(document.getElementById(id)?.textContent, '.live { color: red; }');
    const changePromise = env().change({ language: 'en' });
    await new Promise(r => setImmediate(r));
    assert.equal(typeof resolvePack, 'function', 'acceptSettings should be awaiting i18n.pack');
    ctx.__agyApplyCustomCss('.live { color: red; }', false, 2, 'default');
    assert.equal(document.getElementById(id), undefined);
    resolvePack();
    await changePromise;
    assert.equal(document.getElementById(id), undefined);
    assert.equal(ctx.__agyCustomCssAppliedActive, false);
  } finally {
    ctx.__agyPowertools.dispose();
  }
});

test('nativeSource and swarmI18nSource inject ONLY the active single-layer theme CSS with zero leftover custom.css override', () => {
  const tmp = makeTempDir();
  try {
    const defaultOverride = 'body { background: magenta !important; }';
    saveCustomCss(tmp.dir, defaultOverride);

    // Default off: zero custom CSS embedded in Hub or Swarm, and built-in presets are NOT prematurely materialized
    const hubDefault = nativeSource('https://127.0.0.1:1088', [], { dataDir: tmp.dir });
    assert.ok(hubDefault.includes('globalThis.__agyCustomCss="";'));
    assert.ok(hubDefault.includes('globalThis.__agyCustomCssTheme="default";'));
    assert.equal(hubDefault.includes('__agyCustomCssPresets'), false);
    const swarmDefault = swarmI18nSource(undefined, { dataDir: tmp.dir });
    assert.ok(swarmDefault.includes('let active = false;'));
    assert.ok(swarmDefault.includes('let themeId = "default";'));
    assert.equal(swarmDefault.includes('__agyCustomCssPresets'), false);
    assert.ok(swarmDefault.includes('applyCss("", active, globalThis.__agyCustomCssRevision, themeId);'));

    // Enabled with warm-paper: injects ONLY warm-paper CSS — ZERO leftover magenta override from custom.css!
    const hubWarm = nativeSource('https://127.0.0.1:1088', [], {
      dataDir: tmp.dir,
      settingsObj: { ...DEFAULT_SETTINGS, enabled: true, customCssEnabled: true, customCssTheme: 'warm-paper' }
    });
    assert.ok(hubWarm.includes(`globalThis.__agyCustomCss=${JSON.stringify(BUILTIN_CSS_THEMES['warm-paper'].css)};`));
    assert.ok(hubWarm.includes('globalThis.__agyCustomCssTheme="warm-paper";'));
    assert.equal(hubWarm.includes('magenta'), false, 'Active warm-paper theme must NEVER inherit leftover custom.css rules');
    assert.equal(existsSync(join(tmp.dir, 'themes', 'warm-paper.css')), true, 'Selecting warm-paper lazily materializes themes/warm-paper.css');

    const swarmMorandi = swarmI18nSource({ enabled: true, customCssEnabled: true, customCssTheme: 'morandi', language: 'zh-CN' }, { dataDir: tmp.dir });
    assert.ok(swarmMorandi.includes("const styleId = 'agy-powertools-custom-css';"));
    assert.ok(swarmMorandi.includes('let active = true;'));
    assert.ok(swarmMorandi.includes('let themeId = "morandi";'));
    assert.ok(swarmMorandi.includes(`applyCss(${JSON.stringify(BUILTIN_CSS_THEMES.morandi.css)}, active, globalThis.__agyCustomCssRevision, themeId);`));
    assert.equal(swarmMorandi.includes('magenta'), false, 'Swarm morandi theme must NEVER inherit leftover custom.css rules');

    // Missing custom theme gracefully falls back to default (custom.css)
    const hubMissing = nativeSource('https://127.0.0.1:1088', [], {
      dataDir: tmp.dir,
      settingsObj: { ...DEFAULT_SETTINGS, enabled: true, customCssEnabled: true, customCssTheme: 'missing-theme' }
    });
    assert.ok(hubMissing.includes('globalThis.__agyCustomCssTheme="default";'));
    assert.ok(hubMissing.includes(`globalThis.__agyCustomCss=${JSON.stringify(defaultOverride)};`));

    const swarmPaused = swarmI18nSource({ enabled: true, customCssEnabled: false, customCssTheme: 'warm-paper', language: 'zh-CN' }, { dataDir: tmp.dir });
    assert.ok(swarmPaused.includes('let active = false;'));
    assert.ok(swarmPaused.includes('applyCss("", active, globalThis.__agyCustomCssRevision, themeId);'));
  } finally {
    tmp.clean();
  }
});

test('native-host single-layer theme RPCs (get/set/createTheme/deleteTheme/resetTheme), recovery mode, and 4s disk hot-reload for ALL themes', async () => {
  const tmp = makeTempDir();
  const portFile = join(tmp.dir, 'DevToolsActivePort');
  writeFileSync(portFile, '9222\n/devtools/browser/test\n', 'utf8');

  const hubEvals = [];
  const swarmEvals = [];
  let bindingHandler = null;
  let hubCssState = { cssReady: true, cssRev: 0, cssActive: false, cssTheme: 'default' };
  const origFetch = globalThis.fetch;

  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ([
      {
        id: 'hub-1',
        type: 'page',
        title: 'Antigravity',
        url: 'https://127.0.0.1:1088/c/test',
        webSocketDebuggerUrl: 'ws://127.0.0.1:9222/hub-1'
      },
      {
        id: 'swarm-1',
        type: 'iframe',
        title: 'Swarm',
        url: 'plugin://swarm--swarm_board-abc/index.html',
        webSocketDebuggerUrl: 'ws://127.0.0.1:9222/swarm-1'
      }
    ])
  });

  const makeMockClient = (url, evalLog) => ({
    socket: { addEventListener() {}, close() {} },
    onEvent(fn) {
      if (url.endsWith('/hub-1')) bindingHandler = fn;
    },
    async send(method, params) {
      if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'main-frame' } } };
      if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script-1' };
      if (method === 'Runtime.evaluate' && params?.expression?.includes('navigator.userAgent')) return { result: { value: { isHub: true } } };
      if (method === 'Runtime.evaluate') {
        evalLog.push(params.expression);
        if (params.expression.includes('ready:Boolean(globalThis.__agyLocalization)')) {
          return { result: { value: { ready: true, lang: 'zh-CN', cssRev: 0, cssActive: false, cssTheme: 'default', cssStyleOk: true } } };
        }
        if (params.expression.includes('__agyPowertoolsPending')) {
          return { result: { value: hubCssState } };
        }
        return { result: { value: true } };
      }
      return {};
    }
  });

  let host = null;
  try {
    const store = createSettingsStore(tmp.dir);
    store.set({ enabled: false, customCssEnabled: true });

    host = startNativeIntegration({
      portFile,
      dataDir: tmp.dir,
      onStatus() {},
      parseSessionData: () => ({}),
      discover: async () => [],
      connect: async url => makeMockClient(url, url.endsWith('/hub-1') ? hubEvals : swarmEvals)
    });

    await host.ready;
    assert.ok(bindingHandler, 'Hub binding event handler should be attached');
    await bindingHandler({
      method: 'Runtime.executionContextCreated',
      params: { context: { id: 1, origin: 'https://127.0.0.1:1088', auxData: { isDefault: true, frameId: 'main-frame' } } }
    });

    const invokeRpc = async (id, payload) => {
      const before = hubEvals.length;
      await bindingHandler({
        method: 'Runtime.bindingCalled',
        params: {
          name: '__agyPowertoolsHost',
          executionContextId: 1,
          payload: JSON.stringify({ id, ...payload })
        }
      });
      const replyExpr = hubEvals.slice(before).find(e => e.includes(`__agyPowertoolsReceive?.(${id},`) || e.includes(`__agyPowertoolsReceive(${id},`));
      assert.ok(replyExpr, `Expected reply for RPC ${id}`);
      const m = replyExpr.match(/__agyPowertoolsReceive(?:\?\.)?\(\d+,([\s\S]+)\)$/);
      return JSON.parse(m[1]);
    };

    // 1. Even with Powertools disabled, customCss.get / set / resetTheme / deleteTheme work for recovery
    const initReply = await invokeRpc(1, { method: 'customCss.get' });
    assert.equal(initReply.ok, true);
    assert.equal(initReply.themeId, 'default');
    assert.equal(initReply.css, '');
    assert.equal(initReply.path, join(tmp.dir, 'custom.css'));
    assert.deepEqual(initReply.themes.map(t => t.id), ['default', 'warm-paper', 'morandi']);

    const rule1 = 'body { background: magenta !important; }';
    const setReply = await invokeRpc(2, { method: 'customCss.set', css: rule1 });
    assert.equal(setReply.ok, true);
    assert.equal(setReply.css, rule1);
    assert.equal(setReply.revision, 1);
    assert.equal(readFileSync(join(tmp.dir, 'custom.css'), 'utf8'), rule1);

    for (const [index, css] of [undefined, null, 123, {}, false].entries()) {
      const invalid = await invokeRpc(10 + index, { method: 'customCss.set', css });
      assert.equal(invalid.error, 'Custom CSS must be a string');
      assert.equal(readFileSync(join(tmp.dir, 'custom.css'), 'utf8'), rule1);
    }

    // Missed-broadcast catchup while disabled sends ("", false, 1, "default")
    const missedBroadcast = hubEvals.length;
    await host.check();
    assert.ok(hubEvals.slice(missedBroadcast).includes('globalThis.__agyApplyCustomCss?.("",false,1,"default");'));
    hubCssState = { cssReady: true, cssRev: 1, cssActive: false, cssTheme: 'default' };

    // While disabled, disk edits do NOT trigger 4s poll broadcasts
    const ruleOff = '.ignored-while-off { color: purple; }\n';
    writeFileSync(join(tmp.dir, 'custom.css'), ruleOff, 'utf8');
    const offHubBefore = hubEvals.length;
    await host.check();
    assert.equal(hubEvals.slice(offHubBefore).some(e => e.includes(JSON.stringify(ruleOff))), false);

    // 2. Enable Powertools + customCssEnabled -> broadcasts default custom.css
    const enableHubBefore = hubEvals.length;
    const enableSwarmBefore = swarmEvals.length;
    await invokeRpc(30, { method: 'settings.set', settings: { enabled: true, customCssEnabled: true } });
    assert.ok(hubEvals.slice(enableHubBefore).some(e => e.includes('__agyApplyCustomCss?.(') && e.includes(JSON.stringify(ruleOff)) && e.includes(',true,')));
    assert.ok(swarmEvals.slice(enableSwarmBefore).some(e => e.includes('__agyApplyCustomCss?.(') && e.includes(JSON.stringify(ruleOff)) && e.includes(',true,')));
    hubCssState = { cssReady: true, cssRev: 2, cssActive: true, cssTheme: 'default' };

    // 3. Switch to built-in preset 'warm-paper': materializes themes/warm-paper.css and broadcasts ONLY warm-paper CSS (zero ruleOff!)
    const warmHubBefore = hubEvals.length;
    const warmSwarmBefore = swarmEvals.length;
    await invokeRpc(31, { method: 'settings.set', settings: { customCssTheme: 'warm-paper' } });
    const warmPath = join(tmp.dir, 'themes', 'warm-paper.css');
    assert.equal(existsSync(warmPath), true, 'Switching to warm-paper must materialize themes/warm-paper.css');
    const warmHubPush = hubEvals.slice(warmHubBefore).find(e => e.includes('__agyApplyCustomCss?.('));
    const warmSwarmPush = swarmEvals.slice(warmSwarmBefore).find(e => e.includes('__agyApplyCustomCss?.('));
    assert.ok(warmHubPush.includes(JSON.stringify(BUILTIN_CSS_THEMES['warm-paper'].css)) && warmHubPush.includes('"warm-paper"'));
    assert.equal(warmHubPush.includes('ignored-while-off'), false, 'Single-layer switch must NOT include default custom.css rules');
    assert.ok(warmSwarmPush.includes(JSON.stringify(BUILTIN_CSS_THEMES['warm-paper'].css)) && warmSwarmPush.includes('"warm-paper"'));
    assert.equal(readFileSync(join(tmp.dir, 'custom.css'), 'utf8'), ruleOff, 'custom.css stays untouched');
    hubCssState = { cssReady: true, cssRev: 3, cssActive: true, cssTheme: 'warm-paper' };

    // 4. External Agent edit to themes/warm-paper.css hot-reloads on next poll and marks modified=true
    const warmEdited = `${BUILTIN_CSS_THEMES['warm-paper'].css}\n/* agent edit */\n.surface-composer-card { border-radius: 18px !important; }\n`;
    writeFileSync(warmPath, warmEdited, 'utf8');
    const warmReloadHub = hubEvals.length;
    const warmReloadSwarm = swarmEvals.length;
    await host.check();
    assert.ok(hubEvals.slice(warmReloadHub).some(e => e.includes('__agyApplyCustomCss?.(') && e.includes('border-radius: 18px')));
    assert.ok(swarmEvals.slice(warmReloadSwarm).some(e => e.includes('__agyApplyCustomCss?.(') && e.includes('border-radius: 18px')));
    hubCssState = { cssReady: true, cssRev: 4, cssActive: true, cssTheme: 'warm-paper' };

    const warmGetReply = await invokeRpc(32, { method: 'customCss.get' });
    assert.equal(warmGetReply.themeId, 'warm-paper');
    assert.equal(warmGetReply.modified, true);

    // 5. customCss.resetTheme restores factory warm-paper CSS on disk, broadcasts, and clears modified
    const resetHubBefore = hubEvals.length;
    const resetReply = await invokeRpc(33, { method: 'customCss.resetTheme', themeId: 'warm-paper' });
    assert.equal(resetReply.ok, true);
    assert.equal(resetReply.modified, false);
    assert.equal(resetReply.css, BUILTIN_CSS_THEMES['warm-paper'].css);
    assert.equal(readFileSync(warmPath, 'utf8'), BUILTIN_CSS_THEMES['warm-paper'].css);
    assert.ok(hubEvals.slice(resetHubBefore).some(e => e.includes('__agyApplyCustomCss?.(') && e.includes(JSON.stringify(BUILTIN_CSS_THEMES['warm-paper'].css))));
    hubCssState = { cssReady: true, cssRev: 5, cssActive: true, cssTheme: 'warm-paper' };

    // 6. customCss.createTheme creates custom theme, switches active theme, broadcasts, and hot-reloads external edits
    const createHubBefore = hubEvals.length;
    const createReply = await invokeRpc(34, { method: 'customCss.createTheme', name: 'Midnight Studio' });
    assert.equal(createReply.ok, true);
    assert.equal(createReply.themeId, 'midnight-studio');
    assert.equal(store.get().customCssTheme, 'midnight-studio');
    assert.equal(existsSync(join(tmp.dir, 'themes', 'midnight-studio.css')), true);
    assert.ok(hubEvals.slice(createHubBefore).some(e => e.includes('__agyApplyCustomCss?.(') && e.includes('"midnight-studio"')));
    hubCssState = { cssReady: true, cssRev: 6, cssActive: true, cssTheme: 'midnight-studio' };

    const customAgentCss = '/* Midnight Studio */\n:root, body, body[data-agy-theme] { --primary: #3366ff !important; }\n';
    writeFileSync(join(tmp.dir, 'themes', 'midnight-studio.css'), customAgentCss, 'utf8');
    const customReloadHub = hubEvals.length;
    const customReloadSwarm = swarmEvals.length;
    await host.check();
    assert.ok(hubEvals.slice(customReloadHub).some(e => e.includes('__agyApplyCustomCss?.(') && e.includes('#3366ff')));
    assert.ok(swarmEvals.slice(customReloadSwarm).some(e => e.includes('__agyApplyCustomCss?.(') && e.includes('#3366ff')));
    hubCssState = { cssReady: true, cssRev: 7, cssActive: true, cssTheme: 'midnight-studio' };

    // 7. customCss.deleteTheme rejects built-ins, deletes custom theme, switches back to 'default', and broadcasts default CSS
    const delBuiltin = await invokeRpc(35, { method: 'customCss.deleteTheme', themeId: 'warm-paper' });
    assert.match(delBuiltin.error, /Built-in/);

    const delHubBefore = hubEvals.length;
    const delSwarmBefore = swarmEvals.length;
    const delReply = await invokeRpc(36, { method: 'customCss.deleteTheme', themeId: 'midnight-studio' });
    assert.equal(delReply.ok, true);
    assert.equal(delReply.deletedId, 'midnight-studio');
    assert.equal(delReply.switchedToDefault, true);
    assert.equal(delReply.activeTheme, 'default');
    assert.equal(delReply.css, ruleOff);
    assert.equal(store.get().customCssTheme, 'default');
    assert.equal(existsSync(join(tmp.dir, 'themes', 'midnight-studio.css')), false);
    assert.ok(hubEvals.slice(delHubBefore).some(e => e.includes('__agyApplyCustomCss?.(') && e.includes(JSON.stringify(ruleOff)) && e.includes('"default"')));
    assert.ok(swarmEvals.slice(delSwarmBefore).some(e => e.includes('__agyApplyCustomCss?.(') && e.includes(JSON.stringify(ruleOff)) && e.includes('"default"')));
  } finally {
    globalThis.fetch = origFetch;
    await host?.();
    tmp.clean();
  }
});

test('CustomCssSetting renders streamlined 3-row UI and formats Copy Agent prompt for zh-CN, zh-TW, and non-Chinese locales', async () => {
  for (const [lang, expectedCopyBtn, expectedAgentBtn, expectedPromptCheck] of [
    ['zh-CN', '复制路径', '复制 Agent 提示词', text => text.includes('请帮我通过编辑') && text.includes('/tmp/custom.css') && text.includes('[data-agy-management-page]') && text.includes('body[data-agy-theme]') && text.includes('--onyx-frame')],
    ['zh-TW', '複製路徑', '複製 Agent 提示詞', text => text.includes('請幫我透過編輯') && text.includes('氣泡') && text.includes('遮擋') && text.includes('約 4 秒') && text.includes('[data-agy-management-page]') && text.includes('--onyx-frame')],
    ['en', 'Copy path', 'Copy Agent prompt', text => text.includes('Help me customize my Antigravity UI') && text.includes('/tmp/custom.css') && text.includes('[data-agy-management-page]') && text.includes('body[data-agy-theme]') && text.includes('--onyx-frame')],
    ['de', 'Copy path', 'Copy Agent prompt', text => text.includes('Help me customize my Antigravity UI') && !text.includes('请帮我') && text.includes('[data-agy-management-page]') && text.includes('--onyx-frame')]
  ]) {
    let copied = '';
    const h = makePanelsHarness({
      lang,
      onCopy: text => { copied = text; },
      envOverrides: {
        customCssText: () => '.demo { color: red; }',
        loadCustomCss: async () => ({
          ok: true,
          themeId: 'default',
          css: '.demo { color: red; }',
          path: '/tmp/custom.css',
          maxBytes: CUSTOM_CSS_MAX_BYTES,
          modified: false,
          builtin: true,
          builtinCss: ''
        })
      }
    });
    try {
      const settingsPage = h.render();
      assert.equal(h.findNodes(settingsPage, n => n.props?.['data-testid'] === 'agy-custom-css-path').length, 0);
      assert.equal(h.findNodes(settingsPage, n => n.props?.['data-testid'] === 'agy-custom-css-reload').length, 0);
      assert.equal(h.findNodes(settingsPage, n => n.props?.['data-testid'] === 'agy-custom-css-safety-hint').length, 0);
      assert.equal(h.findNodes(settingsPage, n => n.props?.['data-testid'] === 'agy-custom-css-feedback').length, 0);

      const copyPathBtn = h.findNodes(settingsPage, n => n.props?.['data-testid'] === 'agy-custom-css-copy-path')[0];
      assert.ok(copyPathBtn, `${lang}: Copy path button should exist`);
      assert.equal(h.collectText(copyPathBtn), expectedCopyBtn);
      assert.ok(typeof copyPathBtn.props['data-pt-tip'] === 'string' && copyPathBtn.props['data-pt-tip'].includes('custom.css'));

      const copyBtn = h.findNodes(settingsPage, n => n.props?.['data-testid'] === 'agy-custom-css-copy-ai-prompt')[0];
      assert.ok(copyBtn, `${lang}: Copy Agent prompt button should exist`);
      assert.equal(h.collectText(copyBtn), expectedAgentBtn);
      copyBtn.props.onClick();
      await new Promise(r => setImmediate(r));
      assert.ok(expectedPromptCheck(copied), `${lang}: unexpected Agent prompt: ${copied}`);
      assert.doesNotMatch(copied, /[\u00b7\u2022\u2027\u30fb]/);
    } finally {
      h.panels.dispose();
    }
  }
});

test('CustomCssSetting supports WYSIWYG theme switching, per-theme unsaved drafts, built-in Reset preset, inline + New create, and 2-click Delete', async () => {
  const tmp = makeTempDir('agy-ui-themes-');
  try {
    let activeId = 'default';
    const h = makePanelsHarness({
      lang: 'zh-CN',
      envOverrides: {
        customCssText: () => loadThemeCss(tmp.dir, activeId).css,
        customCssTheme: () => activeId,
        loadCustomCss: async themeId => loadThemeCss(tmp.dir, themeId || activeId, { materialize: true }),
        saveCustomCss: async (css, themeId) => saveThemeCss(tmp.dir, themeId || activeId, css),
        createCustomCssTheme: async name => {
          const created = createCustomCssTheme(tmp.dir, { name });
          activeId = created.themeId;
          h.setOptions({ customCssTheme: activeId });
          return { ...created, activeTheme: activeId };
        },
        deleteCustomCssTheme: async id => {
          const deleted = deleteCustomCssTheme(tmp.dir, id);
          activeId = 'default';
          h.setOptions({ customCssTheme: 'default' });
          const fallback = loadThemeCss(tmp.dir, 'default');
          return { ...fallback, deletedId: deleted.deletedId, switchedToDefault: true, activeTheme: 'default' };
        },
        resetCustomCssTheme: async id => resetBuiltinThemeCss(tmp.dir, id || activeId),
        change: async patch => {
          if (patch.customCssTheme) activeId = patch.customCssTheme;
          h.setOptions(patch);
        }
      }
    });

    try {
      // 1. Initial render: default FIRST, then warm-paper, morandi
      let tree = h.render();
      const trigger = h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-theme-select')[0];
      assert.ok(trigger);
      assert.equal(h.collectText(trigger), '默认');
      const themeOpts = h.findNodes(tree, n => String(n.props?.['data-testid'] || '').startsWith('agy-custom-css-theme-select-'));
      assert.deepEqual(
        themeOpts.map(o => [o.props['data-testid'], h.collectText(o)]),
        [
          ['agy-custom-css-theme-select-default', '默认'],
          ['agy-custom-css-theme-select-warm-paper', '暖纸书卷'],
          ['agy-custom-css-theme-select-morandi', '莫兰迪矿物']
        ]
      );
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-reset-theme').length, 0);
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-delete-theme').length, 0);

      // 2. Switch to warm-paper: WYSIWYG textarea immediately loads warm-paper CSS
      themeOpts[1].props.onClick();
      await new Promise(r => setImmediate(r));
      tree = h.render();
      assert.equal(h.collectText(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-theme-select')[0]), '暖纸书卷');
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-textarea')[0].props.value, BUILTIN_CSS_THEMES['warm-paper'].css);
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-reset-theme').length, 0, 'Unmodified preset hides Reset preset');
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-clear').length, 0, 'Built-in preset hides Clear');

      // 3. Edit warm-paper without saving -> Reset preset & Unsaved badge appear; switch to default & back -> unsaved draft preserved!
      const editedWarmDraft = `${BUILTIN_CSS_THEMES['warm-paper'].css}\n/* unsaved draft */`;
      h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-textarea')[0].props.onChange({ target: { value: editedWarmDraft } });
      tree = h.render();
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-dirty').length, 1);
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-reset-theme').length, 1);

      // Switch to default and back to warm-paper
      h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-theme-select-default')[0].props.onClick();
      await new Promise(r => setImmediate(r));
      tree = h.render();
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-textarea')[0].props.value, '');

      h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-theme-select-warm-paper')[0].props.onClick();
      await new Promise(r => setImmediate(r));
      tree = h.render();
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-textarea')[0].props.value, editedWarmDraft, 'Per-theme unsaved draft must survive theme switching');

      // 4. Save modified warm-paper -> shows 已保存 + 已修改 badge + 还原预设; click 还原预设 -> restores factory CSS
      h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-save')[0].props.onClick();
      await new Promise(r => setImmediate(r));
      tree = h.render();
      assert.equal(h.collectText(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-save')[0]), '已保存');
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-modified').length, 1);
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-reset-theme').length, 1);

      h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-reset-theme')[0].props.onClick();
      await new Promise(r => setImmediate(r));
      tree = h.render();
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-textarea')[0].props.value, BUILTIN_CSS_THEMES['warm-paper'].css);
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-modified').length, 0);
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-reset-theme').length, 0);

      // 5. Click + 新建 -> Escape cancels; open again -> Enter creates user theme and switches to it
      h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-new-theme')[0].props.onClick();
      tree = h.render();
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-create-row').length, 1);
      h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-new-theme-input')[0].props.onKeyDown({ key: 'Escape', preventDefault() {} });
      tree = h.render();
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-create-row').length, 0);

      h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-new-theme')[0].props.onClick();
      tree = h.render();
      h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-new-theme-input')[0].props.onChange({ target: { value: '深夜护眼' } });
      tree = h.render();
      h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-new-theme-input')[0].props.onKeyDown({ key: 'Enter', preventDefault() {} });
      await new Promise(r => setImmediate(r));
      tree = h.render();
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-create-row').length, 0);
      assert.equal(h.collectText(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-theme-select')[0]), '深夜护眼');
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-textarea')[0].props.value, '/* 深夜护眼 */\n');

      // 6. User custom theme shows 2-click Delete confirm (删除 -> 确认删除 -> switches back to 默认)
      const delBtn1 = h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-delete-theme')[0];
      assert.equal(h.collectText(delBtn1), '删除');
      delBtn1.props.onClick();
      tree = h.render();
      const delBtn2 = h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-delete-theme')[0];
      assert.equal(h.collectText(delBtn2), '确认删除');
      delBtn2.props.onClick();
      await new Promise(r => setImmediate(r));
      tree = h.render();
      assert.equal(h.collectText(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-theme-select')[0]), '默认');
      assert.equal(h.findNodes(tree, n => n.props?.['data-testid'] === 'agy-custom-css-delete-theme').length, 0);
      assert.doesNotMatch(h.collectText(tree), /[\u00b7\u2022\u2027\u30fb]/);
    } finally {
      h.panels.dispose();
    }
  } finally {
    tmp.clean();
  }
});

test('customCssEnabled defaults to false: zero style injection on boot, editor hidden in Settings until toggled ON, and survives portable export/import', async () => {
  const tmp = makeTempDir();
  try {
    assert.equal(DEFAULT_SETTINGS.customCssEnabled, false);
    const store = createSettingsStore(tmp.dir);
    assert.equal(store.get().customCssEnabled, false);

    const { ctx, document, env } = makeHubVm({ initialSettings: { customCssEnabled: false }, customCss: '.default-off { color: red; }', customCssRevision: 1 });
    try {
      assert.equal(document.getElementById('agy-powertools-custom-css'), undefined, 'Default OFF must not inject custom CSS <style>');
      assert.equal(ctx.__agyCustomCssAppliedActive, false);
      await env().change({ customCssEnabled: true });
      assert.equal(document.getElementById('agy-powertools-custom-css')?.textContent, '.default-off { color: red; }');
      assert.equal(ctx.__agyCustomCssAppliedActive, true);
    } finally {
      ctx.__agyPowertools.dispose();
    }

    let loadCalls = 0;
    const React = {
      createElement(type, props, ...children) {
        return { type, props: { ...(props || {}), children: children.length <= 1 ? children[0] : children } };
      },
      useState(init) { return [typeof init === 'function' ? init() : init, () => {}]; },
      useEffect(fn) { fn(); },
      useMemo(fn) { return fn(); },
      useRef(init) { return { current: init }; },
      useCallback(fn) { return fn; },
      useSyncExternalStore(_sub, getSnap) { return getSnap(); }
    };
    const renderTree = el => {
      if (!el || typeof el !== 'object') return el;
      if (Array.isArray(el)) return el.map(renderTree);
      if (typeof el.type === 'function') return renderTree(el.type(el.props || {}));
      const nextProps = { ...(el.props || {}) };
      if ('children' in nextProps) nextProps.children = renderTree(nextProps.children);
      if ('rightElement' in nextProps) nextProps.rightElement = renderTree(nextProps.rightElement);
      return { ...el, props: nextProps };
    };
    const findNodes = (tree, pred, out = []) => {
      if (!tree || typeof tree !== 'object') return out;
      if (Array.isArray(tree)) { for (const item of tree) findNodes(item, pred, out); return out; }
      if (pred(tree)) out.push(tree);
      if (tree.props?.children) findNodes(tree.props.children, pred, out);
      if (tree.props?.rightElement) findNodes(tree.props.rightElement, pred, out);
      return out;
    };
    const noopComp = props => React.createElement('div', props, props?.children);
    const panelCtx = vm.createContext({
      React,
      B: noopComp, Uy: noopComp, XP: noopComp, UP: noopComp, TP: noopComp, VP: noopComp,
      HC: noopComp, IC: noopComp, JC: noopComp, KC: noopComp, GC: noopComp,
      dq: noopComp, k0: noopComp, Sy: noopComp, kT: noopComp, lT: noopComp, mT: noopComp, nT: noopComp, um: noopComp, HU: noopComp,
      document: { head: { append() {} }, createElement: () => ({ dataset: {}, remove() {} }), getElementById: () => null },
      __agyToZhTw: toZhTw,
      __agyI18n: { t: s => s, uiText: (zh, en, l) => l === 'en' ? en : zh },
      setTimeout: () => 1, clearTimeout() {}
    });
    vm.runInContext(readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8'), panelCtx);
    const panels = panelCtx.__agyPanels({
      adapter: { capabilities: () => ({}) },
      bindings: { Uy: noopComp, XP: noopComp, UP: noopComp, TP: noopComp, VP: noopComp, HC: noopComp, IC: noopComp, JC: noopComp, dq: noopComp, k0: noopComp },
      t: s => s, version: '2.19.1', defaults: DEFAULT_SETTINGS,
      options: () => ({ ...DEFAULT_SETTINGS, language: 'zh-CN', enabled: true }),
      customCssText: () => '.saved { color: red; }',
      loadCustomCss: async () => { loadCalls += 1; return { ok: true, css: '.saved { color: red; }' }; },
      saveCustomCss: async css => ({ ok: true, css }),
      change: async () => {}, subscribe: () => () => {}, revision: () => 0,
      settingsError: () => '', customFontError: () => '', customFontNotice: () => '',
      proxyStatus: () => null, updateNotice: () => null, updateInstallState: () => null,
      state: () => null, dashboard: () => null, account: () => null, accounts: () => null, estimates: () => [], fxRate: () => 7
    });
    try {
      const settingsTree = renderTree(React.createElement(panels.Settings, {}));
      assert.equal(findNodes(settingsTree, n => n.props?.['data-testid'] === 'agy-setting-customCssEnabled')[0]?.props?.checked, false);
      assert.equal(findNodes(settingsTree, n => n.props?.['data-testid'] === 'agy-setting-row-customCssEditor').length, 0, 'Editor must be hidden when customCssEnabled is false');
      assert.equal(findNodes(settingsTree, n => n.props?.['data-testid'] === 'agy-custom-css-toggle-editor').length, 0, 'Edit toggle button must be hidden when customCssEnabled is false');
      assert.equal(loadCalls, 0, 'Settings mount must not read custom.css from disk when customCssEnabled is false');
    } finally {
      panels.dispose();
    }

    store.set({ customCssEnabled: true });
    assert.equal(store.get().customCssEnabled, true);
    const exportedTrue = exportSettingsPayload(store.get(), { pluginVersion: '2.19.1' });
    assert.equal(exportedTrue.settings.customCssEnabled, true);
    assert.equal(sanitizeImportedSettings(JSON.stringify(exportedTrue)).patch.customCssEnabled, true);

    store.set({ customCssEnabled: false });
    assert.equal(store.get().customCssEnabled, false);
    const exportedFalse = exportSettingsPayload(store.get(), { pluginVersion: '2.19.1' });
    assert.equal(exportedFalse.settings.customCssEnabled, false);
    assert.equal(sanitizeImportedSettings(JSON.stringify(exportedFalse)).patch.customCssEnabled, false);
  } finally {
    tmp.clean();
  }
});

test('docs/CUSTOM_CSS_AGENT.md exists, documents theme files, stable selectors, and recovery without forbidden middle dots', () => {
  const docPath = resolve('docs/CUSTOM_CSS_AGENT.md');
  assert.equal(existsSync(docPath), true);
  const text = readFileSync(docPath, 'utf8');
  assert.ok(text.includes('custom.css'));
  assert.ok(text.includes('themes/warm-paper.css'));
  assert.ok(text.includes('themes/index.json'));
  assert.ok(text.includes('conversation-archive-button'));
  assert.ok(text.includes('[data-agy-management-page]'));
  assert.ok(text.includes('256 KB'));
  assert.doesNotMatch(text, /[\u00b7\u2022\u2027\u30fb]/);
});
