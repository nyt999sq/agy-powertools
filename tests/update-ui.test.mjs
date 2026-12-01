import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function surface(release,project={name:'Agy Powertools'}){
  const states=[],effects=[],calls=[];let index=0,status={status:'idle'};
  const React={createElement:(type,props,...children)=>({type,props:props||{},children}),Fragment:'fragment',useState:initial=>{const n=index++;if(!(n in states))states[n]=initial;return[states[n],value=>{states[n]=value;}];},useEffect:effect=>effects.push(effect)};
  const context=vm.createContext({React,document:{createElement:()=>({dataset:{},remove(){}}),head:{append(){}}},URL,setInterval:()=>1,clearInterval(){},UP:'row',TP:'card',VP:'section',Uy:'button',k0:'disclosure',dq:'icon'});
  vm.runInContext(readFileSync(new URL('../lib/native-panels.js',import.meta.url),'utf8'),context);
  const panels=context.__agyPanels({version:'2.12.0',project,t:value=>value,options:()=>({language:'en'}),request:async(method,payload)=>{calls.push({method,payload});if(method==='update.check')return release;if(method==='update.install')return{status:'preparing',version:release.version};return status;}});
  const render=()=>{index=0;return panels.About();};
  function find(node,id){if(!node||typeof node!=='object')return null;if(node.props?.['data-testid']===id)return node;for(const value of [...node.children||[],node.props?.label,node.props?.description,node.props?.rightElement]){const values=Array.isArray(value)?value:[value];for(const item of values){const found=find(item,id);if(found)return found;}}return null;}
  function collectText(node){if(node==null||typeof node==='boolean')return '';if(typeof node==='string'||typeof node==='number')return String(node);if(Array.isArray(node))return node.map(collectText).join('');if(typeof node==='object')return collectText(node.children);return '';}
  return{calls,render,find,collectText,effects,setStatus:value=>{status=value;}};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('About renders a unified single row with linked project name, version badge, subscription, and check button',()=>{
  const project={name:'Agy Powertools',githubUrl:'https://github.com/WhiteBr1ck/agy-powertools',subscriptionUrl:'https://example.com/subscribe'};
  const ui=surface(null,project),tree=ui.render(),card=tree.children[0],rows=card.children;
  assert.equal(rows.filter(row=>row?.type==='row').length,1);
  const anchor=ui.find(tree,'agy-project-link');
  assert.equal(anchor.type,'a');assert.equal(anchor.children[0],project.name);
  assert.equal(anchor.props.href,project.githubUrl);assert.equal(anchor.props.target,'_blank');assert.equal(anchor.props.rel,'noopener noreferrer');
  assert.equal(ui.find(rows[0],'agy-about-version').children[0],'2.12.0');
  assert.equal(ui.find(rows[0],'agy-subscription-link').props.href,project.subscriptionUrl);
  assert.ok(ui.find(rows[0],'agy-check-update'));
});

test('About shows plain project text and hides subscription when links are missing or unsafe',()=>{
  for(const url of [undefined,'','javascript:alert(1)','data:text/html,test','https://user:secret@example.com/']){
    const ui=surface(null,{name:'Agy Powertools',githubUrl:url,subscriptionUrl:url}),tree=ui.render();
    assert.equal(ui.find(tree,'agy-project-link'),null);
    const name=ui.find(tree,'agy-project-name');assert.equal(name.type,'span');assert.equal(name.children[0],'Agy Powertools');assert.equal(name.props.href,undefined);
    assert.equal(ui.find(tree,'agy-subscription-link'),null);
  }
});

test('About morphs the single action button through check, install, progress, rollback, and completion',async()=>{
  const ui=surface({status:'available',version:'2.13.0',canInstall:true,releaseUrl:'https://github.com/test/project/releases/tag/v2.13.0'});
  ui.find(ui.render(),'agy-check-update').props.onClick();await tick();let tree=ui.render();
  assert.equal(ui.find(tree,'agy-check-update'),null);
  const installBtn=ui.find(tree,'agy-install-update');
  assert.ok(installBtn);
  assert.ok(ui.collectText(installBtn).includes('2.13.0'));
  installBtn.props.onClick();await tick();tree=ui.render();
  assert.equal(ui.find(tree,'agy-install-update').props.disabled,true);
  assert.deepEqual(ui.calls.find(call=>call.method==='update.install').payload.version,'2.13.0');
  assert.ok(ui.collectText(ui.find(tree,'agy-install-status')).includes('Preparing update…'));
  ui.setStatus({status:'rolled-back'});ui.effects[0]();await tick();tree=ui.render();
  assert.ok(ui.collectText(ui.find(tree,'agy-install-status')).includes('Update failed. Previous version restored.'));
  assert.equal(ui.find(tree,'agy-install-update').props.disabled,false);
  ui.setStatus({status:'completed'});ui.effects[0]();await tick();tree=ui.render();
  assert.ok(ui.collectText(ui.find(tree,'agy-install-status')).includes('Update installed'));
  assert.equal(ui.find(tree,'agy-install-update').props.disabled,true);
});

test('releases without an installable package morph into a download link without an install button',async()=>{
  const ui=surface({status:'available',version:'2.13.0',canInstall:false,releaseUrl:'https://github.com/test/project/releases/tag/v2.13.0'});
  ui.find(ui.render(),'agy-check-update').props.onClick();await tick();const tree=ui.render();
  assert.equal(ui.find(tree,'agy-install-update'),null);
  assert.equal(ui.find(tree,'agy-check-update'),null);
  assert.ok(ui.find(tree,'agy-update-download'));
  assert.equal(ui.calls.some(call=>call.method==='update.install'),false);
});

test('About renders GitHub release notes Markdown safely without raw syntax or unsafe links',async()=>{
  const md=[
    '## 中文说明',
    '- **新增功能**：支持 `v2.13.7` [查看详情](https://github.com/WhiteBr1ck/agy-powertools)',
    '  - 嵌套子项与 [恶意链接](javascript:alert(1))'
  ].join('\n');
  const ui=surface({status:'available',version:'2.13.8',canInstall:true,notes:md,releaseUrl:'https://github.com/WhiteBr1ck/agy-powertools/releases/tag/v2.13.8'});
  ui.find(ui.render(),'agy-check-update').props.onClick();await tick();
  const tree=ui.render();
  const body=ui.find(tree,'agy-release-notes-body');
  assert.ok(body);
  const walk=(node,fn)=>{if(!node||typeof node!=='object')return;fn(node);for(const c of [].concat(node.children||[]))walk(c,fn);};
  const tags=[],links=[],codes=[],strongs=[];
  walk(body,n=>{
    if(typeof n.type==='string')tags.push(n.type);
    if(n.type==='a')links.push(n.props.href);
    if(n.type==='code')codes.push(n.children[0]);
    if(n.type==='strong')strongs.push(n.children[0]);
  });
  assert.ok(tags.includes('h4'));
  assert.ok(tags.includes('ul'));
  assert.deepEqual(strongs,['新增功能']);
  assert.deepEqual(codes,['v2.13.7']);
  assert.deepEqual(links,['https://github.com/WhiteBr1ck/agy-powertools']);
});

test('About resets stale completed update state when running version is already >= completed version (Issue #47)', async () => {
  const ui = surface({ status: 'current', version: '2.12.0' });
  ui.setStatus({ status: 'completed', version: '2.12.0' });
  ui.render();
  ui.effects[0]();
  await tick();
  const tree = ui.render();
  assert.ok(ui.find(tree, 'agy-check-update'));
  assert.equal(ui.find(tree, 'agy-install-update'), null);
});

test('About auto-recovers from VERSION_CHANGED (both latest payload & check fallback) and exposes Check again on retry failure (Issue #124)', async () => {
  function customSurface({ onInstall, onCheck, lang = 'en' }) {
    const states = [], effects = [], calls = [], syncedNotices = [];
    let index = 0, status = { status: 'idle' };
    const React = {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
      Fragment: 'fragment',
      useState: initial => {
        const n = index++;
        if (!(n in states)) states[n] = typeof initial === 'function' ? initial() : initial;
        return [states[n], value => { states[n] = typeof value === 'function' ? value(states[n]) : value; }];
      },
      useEffect: effect => effects.push(effect)
    };
    const context = vm.createContext({ React, document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} } }, URL, setInterval: () => 1, clearInterval() {}, UP: 'row', TP: 'card', VP: 'section', Uy: 'button', k0: 'disclosure', dq: 'icon' });
    vm.runInContext(readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8'), context);
    const panels = context.__agyPanels({
      version: '2.12.0',
      project: { name: 'Agy Powertools' },
      t: value => value,
      options: () => ({ language: lang }),
      syncUpdateNotice: next => syncedNotices.push(next),
      request: async (method, payload) => {
        calls.push({ method, payload });
        if (method === 'update.check') return onCheck(payload);
        if (method === 'update.install') return onInstall(payload);
        return status;
      }
    });
    const render = () => { index = 0; return panels.About(); };
    function find(node, id) {
      if (!node || typeof node !== 'object') return null;
      if (node.props?.['data-testid'] === id) return node;
      for (const value of [...(node.children || []), node.props?.label, node.props?.description, node.props?.rightElement]) {
        const values = Array.isArray(value) ? value : [value];
        for (const item of values) { const found = find(item, id); if (found) return found; }
      }
      return null;
    }
    function collectText(node) {
      if (node == null || typeof node === 'boolean') return '';
      if (typeof node === 'string' || typeof node === 'number') return String(node);
      if (Array.isArray(node)) return node.map(collectText).join('');
      if (typeof node === 'object') return collectText(node.children);
      return '';
    }
    return { calls, syncedNotices, render, find, collectText, effects, setStatus: v => { status = v; } };
  }

  // Case 1: update.install returns structured VERSION_CHANGED with latest payload
  const latestRel = { status: 'available', version: '2.14.0', canInstall: true, releaseUrl: 'https://github.com/test/project/releases/tag/v2.14.0' };
  const ui1 = customSurface({
    onCheck: () => ({ status: 'available', version: '2.13.0', canInstall: true, releaseUrl: 'https://github.com/test/project/releases/tag/v2.13.0' }),
    onInstall: () => ({ status: 'failed', code: 'VERSION_CHANGED', error: '版本信息已变化', latest: latestRel })
  });
  ui1.find(ui1.render(), 'agy-check-update').props.onClick(); await tick();
  let tree1 = ui1.render();
  assert.ok(ui1.collectText(ui1.find(tree1, 'agy-install-update')).includes('2.13.0'));
  ui1.find(tree1, 'agy-install-update').props.onClick(); await tick();
  tree1 = ui1.render();
  assert.ok(ui1.collectText(ui1.find(tree1, 'agy-install-update')).includes('2.14.0'), 'should adopt latest version immediately');
  assert.ok(ui1.collectText(ui1.find(tree1, 'agy-update-status')).includes('Refreshed to latest version; click Update to continue'));
  assert.equal(ui1.syncedNotices.at(-1)?.version, '2.14.0');

  // Case 2: update.install rejects with 版本信息已变化 -> auto-triggers update.check to refresh
  let checkCount = 0;
  const ui2 = customSurface({
    onCheck: () => {
      checkCount++;
      return { status: 'available', version: checkCount === 1 ? '2.13.0' : '2.15.0', canInstall: true, releaseUrl: 'https://github.com/test/project/releases/tag/v2.15.0' };
    },
    onInstall: () => { throw new Error('版本信息已变化，请重新检查更新'); }
  });
  ui2.find(ui2.render(), 'agy-check-update').props.onClick(); await tick();
  let tree2 = ui2.render();
  ui2.find(tree2, 'agy-install-update').props.onClick(); await tick(); await tick();
  tree2 = ui2.render();
  assert.equal(checkCount, 2, 'must auto-call update.check on version-changed rejection');
  assert.ok(ui2.collectText(ui2.find(tree2, 'agy-install-update')).includes('2.15.0'));

  // Case 3: Generic install failure shows both Retry update and Check again (agy-about-recheck)
  let checkCalls3 = 0;
  const ui3 = customSurface({
    onCheck: () => {
      checkCalls3++;
      return { status: 'available', version: checkCalls3 === 1 ? '2.13.0' : '2.16.0', canInstall: true, releaseUrl: 'https://github.com/test/project/releases/tag/v2.16.0' };
    },
    onInstall: () => { throw new Error('network timeout'); }
  });
  ui3.find(ui3.render(), 'agy-check-update').props.onClick(); await tick();
  let tree3 = ui3.render();
  ui3.find(tree3, 'agy-install-update').props.onClick(); await tick();
  tree3 = ui3.render();
  assert.ok(ui3.find(tree3, 'agy-install-update'));
  const recheckBtn = ui3.find(tree3, 'agy-about-recheck');
  assert.ok(recheckBtn, 'expected secondary Check again button alongside Retry update');
  assert.ok(ui3.collectText(recheckBtn).includes('Check again'));
  recheckBtn.props.onClick(); await tick();
  tree3 = ui3.render();
  assert.equal(checkCalls3, 2);
  assert.ok(ui3.collectText(ui3.find(tree3, 'agy-install-update')).includes('2.16.0'));
});

test('About defers status polling while update.install is in flight and surfaces failed status with error details', async () => {
  const states = [], effects = [], intervals = [];
  let index = 0, resolveInstall;
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useState: initial => {
      const n = index++;
      if (!(n in states)) states[n] = typeof initial === 'function' ? initial() : initial;
      return [states[n], value => { states[n] = typeof value === 'function' ? value(states[n]) : value; }];
    },
    useEffect: effect => effects.push(effect)
  };
  let pollStatus = { status: 'idle' };
  const context = vm.createContext({
    React,
    document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} } },
    URL,
    setInterval: (fn, ms) => { const item = { fn, ms, cleared: false }; intervals.push(item); return intervals.length; },
    clearInterval: id => { if (intervals[id - 1]) intervals[id - 1].cleared = true; },
    UP: 'row', TP: 'card', VP: 'section', Uy: 'button', k0: 'disclosure', dq: 'icon'
  });
  vm.runInContext(readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8'), context);
  const panels = context.__agyPanels({
    version: '2.17.3',
    project: { name: 'Agy Powertools' },
    t: value => value,
    options: () => ({ language: 'en' }),
    request: async method => {
      if (method === 'update.check') return { status: 'available', version: '2.18.0', canInstall: true, releaseUrl: 'https://github.com/test/project/releases/tag/v2.18.0' };
      if (method === 'update.install') return new Promise(r => { resolveInstall = r; });
      return pollStatus;
    }
  });
  const render = () => { index = 0; effects.length = 0; return panels.About(); };
  const find = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (node.props?.['data-testid'] === id) return node;
    for (const value of [...(node.children || []), node.props?.label, node.props?.description, node.props?.rightElement]) {
      for (const item of Array.isArray(value) ? value : [value]) { const hit = find(item, id); if (hit) return hit; }
    }
    return null;
  };
  const collectText = node => node == null || typeof node === 'boolean' ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(collectText).join('') : typeof node === 'object' ? collectText(node.children) : '';

  find(render(), 'agy-check-update').props.onClick(); await tick();
  const treeAvail = render();
  find(treeAvail, 'agy-install-update').props.onClick();
  const treeSubmitting = render();
  assert.ok(collectText(find(treeSubmitting, 'agy-install-status')).includes('Preparing update…'));
  effects[2]();
  assert.equal(intervals.length, 0, 'must not start polling interval before update.install settles');

  resolveInstall({ status: 'preparing', version: '2.18.0' });
  await tick();
  render();
  effects[2]();
  assert.equal(intervals.length, 1, 'starts 1000ms status poll after update.install resolves');

  pollStatus = { ok: false, status: 'failed', version: '2.18.0', error: '安装包包含无效或重复路径' };
  intervals[0].fn();
  await tick();
  const treeFailed = render();
  assert.match(collectText(find(treeFailed, 'agy-install-status')), /Update failed\. Try again later\. \(安装包包含无效或重复路径\)/);
  assert.equal(find(treeFailed, 'agy-install-update').props.disabled, false);
  assert.ok(find(treeFailed, 'agy-about-recheck'));
});

test('About displays localized release notes, falls back to English section, and merges concurrent language fetches via functional state update', async () => {
  const bilingualNotes = [
    '## 中文更新说明',
    '- **子智能体**：新增中文说明',
    '',
    '---',
    '',
    '## English Release Notes',
    '- **Subagents**: English summary'
  ].join('\n');

  function makeUi({ lang = 'vi', release, onLocalize }) {
    const states = [], effects = [], calls = [];
    let index = 0, currentLang = lang;
    const React = {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
      Fragment: 'fragment',
      useState: initial => {
        const n = index++;
        if (!(n in states)) states[n] = typeof initial === 'function' ? initial() : initial;
        return [states[n], value => { states[n] = typeof value === 'function' ? value(states[n]) : value; }];
      },
      useEffect: effect => effects.push(effect)
    };
    const context = vm.createContext({ React, document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} } }, URL, setInterval: () => 1, clearInterval() {}, UP: 'row', TP: 'card', VP: 'section', Uy: 'button', k0: 'disclosure', dq: 'icon' });
    vm.runInContext(readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8'), context);
    const panels = context.__agyPanels({
      version: '2.17.3',
      project: { name: 'Agy Powertools' },
      t: value => value,
      options: () => ({ language: currentLang }),
      request: async (method, payload) => {
        calls.push({ method, payload });
        if (method === 'update.check') return release;
        if (method === 'update.localizeNotes') return onLocalize ? onLocalize(payload) : { notes: '' };
        return { status: 'idle' };
      }
    });
    const render = () => { index = 0; effects.length = 0; return panels.About(); };
    function find(node, id) {
      if (!node || typeof node !== 'object') return null;
      if (node.props?.['data-testid'] === id) return node;
      for (const value of [...(node.children || []), node.props?.label, node.props?.description, node.props?.rightElement]) {
        const values = Array.isArray(value) ? value : [value];
        for (const item of values) { const found = find(item, id); if (found) return found; }
      }
      return null;
    }
    function collectText(node) {
      if (node == null || typeof node === 'boolean') return '';
      if (typeof node === 'string' || typeof node === 'number') return String(node);
      if (Array.isArray(node)) return node.map(collectText).join('');
      if (typeof node === 'object') return collectText(node.children);
      return '';
    }
    return { calls, render, find, collectText, effects, setLang: next => { currentLang = next; } };
  }

  // 1. Bilingual fallback hides Chinese heading for non-ZH UI and fetches localized notes via effect
  const ui1 = makeUi({
    lang: 'vi',
    release: { status: 'available', version: '2.18.0', canInstall: true, notes: bilingualNotes, releaseUrl: 'https://github.com/WhiteBr1ck/agy-powertools/releases/tag/v2.18.0' },
    onLocalize: ({ language }) => language === 'vi'
      ? { version: '2.18.0', language: 'vi', notes: '- **Tác nhân phụ**: Hỗ trợ Tiếng Việt' }
      : { version: '2.18.0', language: 'fr', notes: '- **Sous-agents**: Prise en charge en français' }
  });
  ui1.find(ui1.render(), 'agy-check-update').props.onClick();
  await tick();
  const fallbackTree = ui1.render();
  const fallbackText = ui1.collectText(ui1.find(fallbackTree, 'agy-release-notes-body'));
  assert.match(fallbackText, /English Release Notes/);
  assert.doesNotMatch(fallbackText, /中文更新说明/);

  // Trigger localize effect for vi
  ui1.effects[3]?.();
  await tick();
  const localizedTree = ui1.render();
  assert.match(ui1.collectText(ui1.find(localizedTree, 'agy-release-notes-body')), /Tác nhân phụ/);
  assert.ok(ui1.calls.some(c => c.method === 'update.localizeNotes' && c.payload.language === 'vi'));

  // 2. Concurrent/sequential language switch uses functional setLocalizedMap(prev => ...) so neither language overwrites the other
  const resolvers = {};
  const uiConcurrent = makeUi({
    lang: 'vi',
    release: { status: 'available', version: '2.18.0', canInstall: true, notes: bilingualNotes, releaseUrl: 'https://github.com/WhiteBr1ck/agy-powertools/releases/tag/v2.18.0' },
    onLocalize: ({ language }) => new Promise(resolve => { resolvers[language] = resolve; })
  });
  uiConcurrent.find(uiConcurrent.render(), 'agy-check-update').props.onClick();
  await tick();
  uiConcurrent.render();
  uiConcurrent.effects[3]?.(); // starts vi request with empty localizedMap closure
  uiConcurrent.setLang('fr');
  uiConcurrent.render();
  uiConcurrent.effects[3]?.(); // starts fr request also with empty localizedMap closure
  resolvers.vi({ version: '2.18.0', language: 'vi', notes: '- **Tác nhân phụ**: Tiếng Việt' });
  await tick();
  resolvers.fr({ version: '2.18.0', language: 'fr', notes: '- **Sous-agents**: Français' });
  await tick();
  assert.match(uiConcurrent.collectText(uiConcurrent.find(uiConcurrent.render(), 'agy-release-notes-body')), /Français/);
  // Switching back to vi must still find vi cached in localizedMap without clobbering or re-requesting
  const callsBeforeSwitchBack = uiConcurrent.calls.filter(c => c.method === 'update.localizeNotes').length;
  uiConcurrent.setLang('vi');
  assert.match(uiConcurrent.collectText(uiConcurrent.find(uiConcurrent.render(), 'agy-release-notes-body')), /Tiếng Việt/);
  uiConcurrent.effects[3]?.();
  await tick();
  assert.equal(uiConcurrent.calls.filter(c => c.method === 'update.localizeNotes').length, callsBeforeSwitchBack);

  // 3. When localizedNotes.vi is already embedded, renders Vietnamese immediately without extra RPC
  const ui2 = makeUi({
    lang: 'vi',
    release: {
      status: 'available',
      version: '2.18.0',
      canInstall: true,
      notes: bilingualNotes,
      localizedNotes: { vi: '- **Bản dịch sẵn**: Hiển thị ngay' },
      releaseUrl: 'https://github.com/WhiteBr1ck/agy-powertools/releases/tag/v2.18.0'
    }
  });
  ui2.find(ui2.render(), 'agy-check-update').props.onClick();
  await tick();
  const preloadedTree = ui2.render();
  assert.match(ui2.collectText(ui2.find(preloadedTree, 'agy-release-notes-body')), /Bản dịch sẵn/);
  ui2.effects[3]?.();
  await tick();
  assert.equal(ui2.calls.some(c => c.method === 'update.localizeNotes'), false);
});

function createUpdateBannerHarness({ settings, onHost }) {
  const source = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');
  const intervals = [];
  const makeEl = tag => ({
    tagName: tag.toUpperCase(),
    dataset: {},
    style: { setProperty() {}, removeProperty() {} },
    attributes: new Map(),
    listeners: new Map(),
    children: [],
    textContent: '',
    isConnected: tag === 'body',
    setAttribute(k, v) { this.attributes.set(k, String(v)); },
    getAttribute(k) { return this.attributes.get(k) ?? null; },
    removeAttribute(k) { this.attributes.delete(k); },
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        if (typeof n === 'string') { this.textContent += n; continue; }
        n.parentNode = this;
        n.isConnected = this.isConnected;
        this.children.push(n);
      }
    },
    appendChild(n) { this.append(n); return n; },
    remove() {
      this.isConnected = false;
      if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this);
    },
    addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn); },
    querySelector: () => null,
    querySelectorAll: () => []
  });
  const body = makeEl('body');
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
    location: { pathname: '/c/conv-upd-test' },
    AbortController,
    React: { createElement: () => null, Fragment: 'fragment', useSyncExternalStore: (_, g) => g() },
    ReactDOM: { createRoot: () => ({ render() {}, unmount() {} }) },
    HC: () => null,
    __agyPanels: env => { capturedEnv = env; return { dispose() {} }; },
    __agyInitialSettings: { ...settings },
    __agyNativeAdapter: {
      wrap: el => el,
      installPage: () => true,
      executionState: () => ({ conversationId: 'conv-upd-test', status: 1 }),
      runningConversationIds: () => [],
      capabilities: () => ({}),
      setEnabled() {}, setStageUpdates() {}, setEfficientIO() {}, setContextLimit() {}, setSidebarProjectLimit() {},
      dispose() {}
    },
    __agyPowertoolsHost: raw => {
      const msg = JSON.parse(raw);
      onHost(msg, reply => ctx.__agyPowertoolsReceive(msg.id, reply));
    },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: (fn, ms) => { const item = { fn, ms, cleared: false }; intervals.push(item); return intervals.length; },
    clearInterval: id => { if (intervals[id - 1]) intervals[id - 1].cleared = true; },
    setTimeout: () => 1, clearTimeout() {}
  });
  vm.runInContext(source, ctx);
  const walk = (node, pred) => {
    if (!node) return null;
    if (pred(node)) return node;
    for (const c of node.children || []) { const hit = walk(c, pred); if (hit) return hit; }
    return null;
  };
  const collectText = node => !node ? '' : (node.textContent || '') + (node.children || []).map(collectText).join(' ');
  const activeBanner = () => body.children.filter(c => c.dataset?.testid === 'agy-update-prompt-banner' && c.isConnected).at(-1) || null;
  return { ctx, intervals, walk, collectText, activeBanner, env: () => capturedEnv };
}

test('update.status failure does not stall on Preparing and autoInstallUpdates still surfaces failure banner (Issue #177)', async () => {
  const settings = { enabled: true, autoCheckUpdates: true, autoInstallUpdates: true, language: 'zh-CN' };
  const statusReply = { status: 'failed', version: '2.99.0', error: '安装包包含无效或重复路径' };
  const h = createUpdateBannerHarness({
    settings,
    onHost(msg, reply) {
      if (msg.method === 'settings.get') reply({ ...settings });
      else if (msg.method === 'update.autoCheck') reply({ status: 'available', version: '2.99.0', canInstall: true, dismissedVersion: '', releaseUrl: 'https://github.com/test/repo/releases/tag/v2.99.0' });
      else if (msg.method === 'update.install') reply({ status: 'preparing', version: msg.version });
      else if (msg.method === 'update.status') reply(statusReply);
      else if (msg.method === 'update.dismiss') reply({ status: 'available', version: '2.99.0', dismissedVersion: msg.version });
      else reply({});
    }
  });
  await tick();

  // Trigger silent auto-install -> starts 900ms poll, banner stays hidden while preparing
  await h.env().checkForUpdateNotice({ force: true });
  await tick();
  await tick();
  assert.equal(h.activeBanner(), null, 'silent auto-install stays hidden while preparing');

  // First poll receives { status: 'failed', error } without ok:false -> must NOT reject, must stop polling and surface failure banner
  const pollTimer = h.intervals.find(i => i.ms === 900 && !i.cleared);
  assert.ok(pollTimer, 'expected 900ms update status poll timer');
  pollTimer.fn();
  await tick();
  await tick();

  assert.equal(pollTimer.cleared, true, 'poll timer stops once failed status arrives');
  const failedBanner = h.activeBanner();
  assert.ok(failedBanner, 'autoInstallUpdates failure must surface the error banner instead of staying hidden');
  assert.match(h.collectText(failedBanner), /安装包包含无效或重复路径/);
  assert.ok(h.walk(failedBanner, n => n.dataset?.testid === 'agy-update-banner-install'), 'retry button should be visible');

  // Clicking Skip version dismisses the failed banner cleanly
  const dismissBtn = h.walk(failedBanner, n => n.dataset?.testid === 'agy-update-banner-dismiss');
  assert.ok(dismissBtn);
  for (const fn of dismissBtn.listeners.get('click') || []) fn();
  await tick();
  assert.equal(h.activeBanner(), null, 'dismissing a failed update clears the banner');

  h.ctx.__agyPowertools.dispose();
});

test('floating update banner exposes close button during installing states without cancelling poll and resurfaces on completion or failure (Issue #197)', async () => {
  const settings = { enabled: true, autoCheckUpdates: true, autoInstallUpdates: false, language: 'zh-CN' };
  let statusReply = { status: 'downloading', version: '2.99.0' };
  let deferInstall = null;
  let dismissRpcCount = 0;
  const h = createUpdateBannerHarness({
    settings,
    onHost(msg, reply) {
      if (msg.method === 'settings.get') reply({ ...settings });
      else if (msg.method === 'update.autoCheck') reply({ status: 'available', version: '2.99.0', canInstall: true, dismissedVersion: '', releaseUrl: 'https://github.com/test/repo/releases/tag/v2.99.0' });
      else if (msg.method === 'update.install') {
        if (deferInstall) { deferInstall = () => reply({ status: 'preparing', version: msg.version }); }
        else reply({ status: 'preparing', version: msg.version });
      }
      else if (msg.method === 'update.status') reply(statusReply);
      else if (msg.method === 'update.dismiss') { dismissRpcCount++; reply({ status: 'available', version: '2.99.0', dismissedVersion: msg.version }); }
      else reply({});
    }
  });
  await tick();

  // 1. Available prompt appears without close button; clicking Update now enters installing state with close button
  await h.env().checkForUpdateNotice({ force: true });
  await tick();
  const availBanner = h.activeBanner();
  assert.ok(availBanner);
  assert.equal(h.walk(availBanner, n => n.dataset?.testid === 'agy-update-banner-close'), null);

  const installBtn = h.walk(availBanner, n => n.dataset?.testid === 'agy-update-banner-install');
  assert.ok(installBtn);
  for (const fn of installBtn.listeners.get('click') || []) fn();
  await tick();
  await tick();

  const preparingBanner = h.activeBanner();
  assert.ok(preparingBanner, 'expected installing progress banner');
  const closeBtn = h.walk(preparingBanner, n => n.dataset?.testid === 'agy-update-banner-close');
  assert.ok(closeBtn, 'installing banner must provide a close button');
  assert.equal(closeBtn.getAttribute('aria-label'), '关闭');
  assert.equal(closeBtn.textContent, '×');

  // 2. Clicking close hides banner immediately WITHOUT cancelling background poll or calling update.dismiss
  for (const fn of closeBtn.listeners.get('click') || []) fn();
  await tick();
  assert.equal(h.activeBanner(), null, 'clicking close hides the floating installing banner');
  assert.equal(dismissRpcCount, 0, 'closing installing banner must not permanently skip the version');
  const pollTimer = h.intervals.find(i => i.ms === 900 && !i.cleared);
  assert.ok(pollTimer, 'background install poll must stay active after closing banner');

  // 3. Banner stays hidden across downloading -> verifying -> installing polls
  for (const stage of ['downloading', 'verifying', 'installing']) {
    statusReply = { status: stage, version: '2.99.0' };
    pollTimer.fn();
    await tick();
    await tick();
    assert.equal(h.activeBanner(), null, `banner must remain hidden during ${stage}`);
    assert.equal(pollTimer.cleared, false);
  }

  // 4. Banner automatically resurfaces when install fails, and clicking Retry shows progress banner again with close button
  statusReply = { ok: false, status: 'failed', version: '2.99.0', error: 'download interrupted' };
  pollTimer.fn();
  await tick();
  await tick();
  assert.equal(pollTimer.cleared, true);
  const failedBanner = h.activeBanner();
  assert.ok(failedBanner, 'banner must resurface automatically on failure');
  assert.match(h.collectText(failedBanner), /download interrupted/);

  // 5. Retry starts a new attempt; closing even while update.install is still in flight keeps banner hidden until completed, then resurfaces on completion
  deferInstall = true;
  const retryBtn = h.walk(failedBanner, n => n.dataset?.testid === 'agy-update-banner-install');
  assert.ok(retryBtn);
  for (const fn of retryBtn.listeners.get('click') || []) fn();
  await tick();
  const retryPreparingBanner = h.activeBanner();
  assert.ok(retryPreparingBanner, 'retry attempt must display progress banner again');
  const retryCloseBtn = h.walk(retryPreparingBanner, n => n.dataset?.testid === 'agy-update-banner-close');
  assert.ok(retryCloseBtn);
  for (const fn of retryCloseBtn.listeners.get('click') || []) fn();
  await tick();
  assert.equal(h.activeBanner(), null);

  // Resolve deferred update.install -> stays hidden while preparing/downloading
  deferInstall();
  deferInstall = null;
  await tick();
  await tick();
  assert.equal(h.activeBanner(), null, 'banner must stay hidden after in-flight install resolves to preparing');

  const retryPoll = h.intervals.filter(i => i.ms === 900 && !i.cleared).at(-1);
  assert.ok(retryPoll);
  statusReply = { status: 'completed', version: '2.99.0' };
  retryPoll.fn();
  await tick();
  await tick();
  assert.equal(retryPoll.cleared, true);
  const completedBanner = h.activeBanner();
  assert.ok(completedBanner, 'banner must resurface automatically on completion');
  assert.ok(h.walk(completedBanner, n => n.dataset?.testid === 'agy-update-banner-done'));

  h.ctx.__agyPowertools.dispose();
});

test('About renders updateChannel selector, displays Beta badge for prerelease updates, resets stale notice/localizedMap on channel switch, and handles prerelease completed versions', async () => {
  const states = [];
  const effects = [];
  const calls = [];
  const changeCalls = [];
  const syncedNotices = [];
  let index = 0;
  let currentOpts = { enabled: true, language: 'fr', updateChannel: 'stable', autoCheckUpdates: true, autoInstallUpdates: false };
  let currentNotice = null;
  let currentVersion = '2.19.1';
  let statusReply = { status: 'idle' };
  let checkReply = { status: 'available', version: '2.20.0-beta.1', channel: 'beta', prerelease: true, canInstall: true, notes: '## English Release Notes\n- Beta preview feature', releaseUrl: 'https://github.com/test/project/releases/tag/v2.20.0-beta.1' };
  let localizeReply = { version: '2.20.0-beta.1', language: 'fr', notes: '- Aperçu bêta en français' };

  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useState: initial => {
      const n = index++;
      if (!(n in states)) states[n] = typeof initial === 'function' ? initial() : initial;
      return [states[n], value => { states[n] = typeof value === 'function' ? value(states[n]) : value; }];
    },
    useEffect: effect => effects.push(effect)
  };
  const context = vm.createContext({
    React,
    document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} } },
    URL,
    setInterval: () => 1,
    clearInterval() {},
    UP: 'row', TP: 'card', VP: 'section', Uy: 'button', XP: 'switch', k0: 'disclosure', dq: 'icon',
    kT: 'menu', lT: 'menu-trigger', mT: 'menu-content', nT: 'menu-item'
  });
  vm.runInContext(readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8'), context);

  const panels = context.__agyPanels({
    get version() { return currentVersion; },
    project: { name: 'Agy Powertools' },
    t: value => value,
    options: () => currentOpts,
    updateNotice: () => currentNotice,
    syncUpdateNotice: next => {
      syncedNotices.push(next);
      currentNotice = next;
    },
    change: async patch => {
      changeCalls.push(patch);
      currentOpts = { ...currentOpts, ...patch };
    },
    request: async (method, payload) => {
      calls.push({ method, payload });
      if (method === 'update.check') return checkReply;
      if (method === 'update.localizeNotes') return localizeReply;
      return statusReply;
    }
  });

  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type({ ...(node.props || {}), children: node.children }));
    const nextProps = { ...(node.props || {}) };
    for (const k of ['label', 'description', 'rightElement']) {
      if (nextProps[k] && typeof nextProps[k] === 'object') nextProps[k] = expand(nextProps[k]);
    }
    return { ...node, props: nextProps, children: (node.children || []).map(expand) };
  };
  const render = () => { index = 0; effects.length = 0; return expand(panels.About()); };
  const find = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (node.props?.['data-testid'] === id) return node;
    for (const value of [...(node.children || []), node.props?.label, node.props?.description, node.props?.rightElement]) {
      for (const item of Array.isArray(value) ? value : [value]) {
        const hit = find(item, id);
        if (hit) return hit;
      }
    }
    return null;
  };
  const collectText = node => node == null || typeof node === 'boolean' ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(collectText).join('') : typeof node === 'object' ? collectText(node.children) : '';

  // 1. Update channel selector renders in About with Stable / Beta options
  let tree = render();
  const channelRow = find(tree, 'agy-setting-row-updateChannel');
  assert.ok(channelRow, 'expected updateChannel row in About');
  assert.ok(find(channelRow, 'agy-update-channel-select'));
  const stableOpt = find(channelRow, 'agy-update-channel-select-stable');
  const betaOpt = find(channelRow, 'agy-update-channel-select-beta');
  assert.ok(stableOpt && betaOpt);
  assert.equal(stableOpt.props.selected, true);
  assert.equal(betaOpt.props.selected, false);
  assert.doesNotMatch(collectText(channelRow), /[\u00b7\u2022\u2027\u30fb]/u);

  // 2. Switching to Beta calls env.change({ updateChannel: 'beta' }) and clears stale notice
  betaOpt.props.onClick();
  await tick();
  assert.deepEqual({ ...changeCalls.at(-1) }, { updateChannel: 'beta' });
  assert.equal(syncedNotices.at(-1), null);

  // 3. Checking on Beta shows prerelease Beta pill and caches localized notes under channel key
  tree = render();
  assert.equal(find(tree, 'agy-update-channel-select-beta').props.selected, true);
  find(tree, 'agy-check-update').props.onClick();
  await tick();
  tree = render();
  const betaBadge = find(tree, 'agy-about-prerelease-badge');
  assert.ok(betaBadge, 'expected subtle Beta pill for prerelease update');
  assert.equal(collectText(betaBadge), 'Beta');
  assert.ok(collectText(find(tree, 'agy-update-status')).includes('2.20.0-beta.1'));
  assert.doesNotMatch(collectText(find(tree, 'agy-update-status')), /[\u00b7\u2022\u2027\u30fb]/u);

  // Trigger localized notes fetch for beta prerelease
  effects[3]?.();
  await tick();
  tree = render();
  assert.match(collectText(find(tree, 'agy-release-notes-body')), /Aperçu bêta/);

  // 4. Switching back to Stable clears stale beta notice, hides Beta badge, and prevents stale localizedMap reuse
  find(tree, 'agy-update-channel-select-stable').props.onClick();
  await tick();
  assert.deepEqual({ ...changeCalls.at(-1) }, { updateChannel: 'stable' });
  assert.equal(syncedNotices.at(-1), null);
  tree = render();
  assert.equal(find(tree, 'agy-about-prerelease-badge'), null, 'switching channel must clear stale Beta pill');
  assert.equal(find(tree, 'agy-install-update'), null, 'switching channel must clear stale beta install button');
  assert.ok(find(tree, 'agy-check-update'));

  // 5. Checking on Stable with non-prerelease update renders no Beta badge and requests fresh localized notes
  checkReply = { status: 'available', version: '2.20.0', channel: 'stable', prerelease: false, canInstall: true, notes: '## English Release Notes\n- Stable release', releaseUrl: 'https://github.com/test/project/releases/tag/v2.20.0' };
  localizeReply = { version: '2.20.0', language: 'fr', notes: '- Version stable en français' };
  find(tree, 'agy-check-update').props.onClick();
  await tick();
  tree = render();
  assert.equal(find(tree, 'agy-about-prerelease-badge'), null, 'stable release must not show Beta pill');
  effects[3]?.();
  await tick();
  tree = render();
  assert.match(collectText(find(tree, 'agy-release-notes-body')), /Version stable/);

  // 6. Prerelease completed state comparison: 2.19.1 < 2.20.0-beta.1 keeps completed status; 2.20.0-beta.1 >= 2.20.0-beta.1 clears it
  statusReply = { status: 'completed', version: '2.20.0-beta.1' };
  effects[0]?.();
  await tick();
  tree = render();
  assert.ok(find(tree, 'agy-install-status'), '2.19.1 < 2.20.0-beta.1 must NOT treat completed beta as stale');
  currentVersion = '2.20.0-beta.1';
  tree = render();
  assert.equal(find(tree, 'agy-install-status'), null, 'running 2.20.0-beta.1 must treat completed 2.20.0-beta.1 as stale');

  // 7. Idle snapshot returned from update.check (e.g. channel switch race) must not render an error status
  statusReply = { status: 'idle' };
  effects[0]?.();
  await tick();
  find(render(), 'agy-update-channel-select-beta').props.onClick();
  await tick();
  checkReply = { status: 'idle', channel: 'beta', version: '' };
  tree = render();
  find(tree, 'agy-check-update').props.onClick();
  await tick();
  tree = render();
  assert.equal(find(tree, 'agy-update-status'), null, 'idle snapshot reply must not render Check failed error status');
  assert.ok(find(tree, 'agy-check-update'));
});

test('floating update banner shows Beta tag for prerelease updates, supports prerelease semver, and clears on channel switch', async () => {
  const settings = { enabled: true, autoCheckUpdates: true, autoInstallUpdates: false, updateChannel: 'beta', language: 'zh-CN' };
  let autoCheckReply = {
    status: 'available',
    version: '2.99.0-beta.1',
    channel: 'beta',
    prerelease: true,
    canInstall: true,
    dismissedVersion: '',
    releaseUrl: 'https://github.com/test/repo/releases/tag/v2.99.0-beta.1'
  };
  let autoCheckCalls = 0;
  const h = createUpdateBannerHarness({
    settings,
    onHost(msg, reply) {
      if (msg.method === 'settings.get') reply({ ...settings });
      else if (msg.method === 'settings.set') {
        Object.assign(settings, msg.settings || {});
        reply({ ...settings });
      }
      else if (msg.method === 'update.autoCheck') {
        autoCheckCalls++;
        reply(autoCheckReply);
      }
      else reply({});
    }
  });
  await tick();

  // 1. Prerelease version 2.99.0-beta.1 > 2.19.1 displays banner with subtle Beta tag and zero forbidden dots
  await h.env().checkForUpdateNotice({ force: true });
  await tick();
  const betaBanner = h.activeBanner();
  assert.ok(betaBanner, 'prerelease update must trigger floating update banner');
  const verNode = h.walk(betaBanner, n => n.dataset?.testid === 'agy-update-banner-version');
  const betaTag = h.walk(betaBanner, n => n.dataset?.testid === 'agy-update-banner-beta');
  assert.ok(verNode && verNode.textContent.includes('2.99.0-beta.1'));
  assert.ok(betaTag, 'expected Beta tag next to prerelease version in banner');
  assert.equal(betaTag.textContent, 'Beta');
  assert.doesNotMatch(h.collectText(betaBanner), /[\u00b7\u2022\u2027\u30fb]/u);

  // 2. Switching updateChannel to stable clears stale beta banner and triggers fresh check for stable channel
  autoCheckReply = { status: 'current', version: '2.19.1', channel: 'stable' };
  const callsBeforeSwitch = autoCheckCalls;
  await h.env().change({ updateChannel: 'stable' });
  await tick();
  await tick();
  assert.equal(h.activeBanner(), null, 'switching back to stable must clear stale beta banner');
  assert.ok(autoCheckCalls > callsBeforeSwitch, 'switching channel with autoCheckUpdates enabled refreshes update notice');

  // 3. Stable available release renders banner without Beta tag
  autoCheckReply = {
    status: 'available',
    version: '2.99.0',
    channel: 'stable',
    prerelease: false,
    canInstall: true,
    dismissedVersion: '',
    releaseUrl: 'https://github.com/test/repo/releases/tag/v2.99.0'
  };
  await h.env().checkForUpdateNotice({ force: true });
  await tick();
  const stableBanner = h.activeBanner();
  assert.ok(stableBanner, 'stable update must render floating update banner');
  assert.equal(h.walk(stableBanner, n => n.dataset?.testid === 'agy-update-banner-beta'), null, 'stable banner must not show Beta tag');

  h.ctx.__agyPowertools.dispose();
});

test('Settings search matches updateChannel keywords without rendering empty search state', () => {
  const statesByComp = new Map();
  let curKey = '', idx = 0;
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'fragment',
    useState: initial => {
      const arr = statesByComp.get(curKey) || [];
      statesByComp.set(curKey, arr);
      const n = idx++;
      if (!(n in arr)) arr[n] = typeof initial === 'function' ? initial() : initial;
      return [arr[n], v => { arr[n] = typeof v === 'function' ? v(arr[n]) : v; }];
    },
    useEffect() {},
    useLayoutEffect() {},
    useRef: v => ({ current: v }),
    useId: () => 'id-test',
    useSyncExternalStore: (_, get) => get()
  };
  const context = vm.createContext({
    React,
    document: { createElement: () => ({ dataset: {}, remove() {} }), head: { append() {} } },
    URL,
    setInterval: () => 1,
    clearInterval() {},
    UP: 'row', TP: 'card', VP: 'section', Uy: 'button', XP: 'switch', k0: 'disclosure', dq: 'icon',
    kT: 'menu', lT: 'menu-trigger', mT: 'menu-content', nT: 'menu-item', HC: 'pop', IC: 'pop-t', JC: 'pop-c', Sy: 'tip'
  });
  vm.runInContext(readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8'), context);
  const opts = { enabled: true, language: 'zh-CN', updateChannel: 'stable', autoCheckUpdates: true, autoInstallUpdates: false };
  const panels = context.__agyPanels({
    version: '2.19.1',
    project: { name: 'Agy Powertools' },
    t: v => v,
    options: () => opts,
    defaults: opts,
    state: () => ({ contextWindow: { maxTokens: 0 } }),
    settingsError: () => '',
    customFontError: () => '',
    customFontNotice: () => '',
    fontInfo: () => ({}),
    beamPreview: () => false,
    sidebarBeamPreview: () => false,
    quotaTone: () => 'normal',
    updateNotice: () => null,
    change: async () => {},
    subscribe: () => () => {},
    revision: () => 1,
    request: async () => ({ status: 'idle' })
  });
  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') {
      const prevKey = curKey, prevIdx = idx;
      curKey = node.type.name || 'anon';
      idx = 0;
      const out = expand(node.type({ ...(node.props || {}), children: node.children }));
      curKey = prevKey; idx = prevIdx;
      return out;
    }
    const nextProps = { ...(node.props || {}) };
    for (const k of ['label', 'description', 'rightElement']) {
      if (nextProps[k] && typeof nextProps[k] === 'object') nextProps[k] = expand(nextProps[k]);
    }
    return { ...node, props: nextProps, children: (node.children || []).map(expand) };
  };
  const renderSettings = () => expand({ type: panels.Settings, props: {}, children: [] });
  const find = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (node.props?.['data-testid'] === id) return node;
    for (const value of [...(node.children || []), node.props?.label, node.props?.description, node.props?.rightElement]) {
      for (const item of Array.isArray(value) ? value : [value]) {
        const hit = find(item, id);
        if (hit) return hit;
      }
    }
    return null;
  };

  let tree = renderSettings();
  assert.equal(find(tree, 'agy-update-channel-select-stable').children[0], '稳定版 (Stable)');
  assert.equal(find(tree, 'agy-update-channel-select-beta').children[0], '测试版 (Beta)');
  for (const query of ['更新渠道', 'Update channel', '稳定版', '测试版', 'Stable', 'Beta', 'channel']) {
    find(tree, 'agy-settings-search').props.onChange({ target: { value: query } });
    tree = renderSettings();
    assert.equal(find(tree, 'agy-settings-search-empty'), null, `query "${query}" must not show empty search state`);
    assert.ok(find(tree, 'agy-setting-row-updateChannel'), `query "${query}" must show updateChannel row in About`);
  }
});
