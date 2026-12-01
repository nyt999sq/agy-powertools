import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const uiSrc = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');
const panelsSrc = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');

function createHarness(initialSettings = {}, { pathname = '/c/conv-1' } = {}) {
  const observers = [];
  const fibers = new WeakMap();

  const parseSimpleSelector = sel => {
    const s = sel.trim();
    const attrs = [];
    let rest = s.replace(/\[([^\]]+)\]/g, (_, inner) => {
      const eq = inner.indexOf('=');
      if (eq < 0) {
        attrs.push({ name: inner.trim(), op: 'exists', value: null });
      } else {
        let name = inner.slice(0, eq).trim();
        let op = '=';
        if (name.endsWith('*')) { op = '*='; name = name.slice(0, -1).trim(); }
        const value = inner.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
        attrs.push({ name, op, value });
      }
      return '';
    });
    const classes = [];
    rest = rest.replace(/\.([a-zA-Z0-9_-]+)/g, (_, cls) => {
      classes.push(cls);
      return '';
    });
    const tag = rest.trim().toUpperCase();
    return { tag, classes, attrs };
  };

  const matchSimple = (el, sel) => {
    if (!sel) return false;
    if (sel.trim() === '*') return true;
    const { tag, classes, attrs } = parseSimpleSelector(sel);
    if (tag && tag !== '*' && el.tagName !== tag) return false;
    for (const cls of classes) {
      if (!el.className.split(/\s+/).includes(cls)) return false;
    }
    for (const { name, op, value } of attrs) {
      if (op === 'exists') {
        if (!el.hasAttribute(name)) return false;
      } else if (op === '=') {
        if (el.getAttribute(name) !== value) return false;
      } else if (op === '*=') {
        const actual = el.getAttribute(name);
        if (actual == null || !actual.includes(value)) return false;
      }
    }
    return true;
  };

  const makeEl = (tagName = 'DIV', { className = '', attrs = {}, textContent = '', onClick = null } = {}) => {
    const attrMap = new Map(Object.entries(attrs).map(([k, v]) => [k, String(v)]));
    const listeners = new Map();
    const children = [];
    const el = {
      nodeType: 1,
      tagName: tagName.toUpperCase(),
      className,
      dataset: {},
      children,
      parentElement: null,
      isConnected: true,
      clickCount: 0,
      style: { setProperty() {}, removeProperty() {} },
      get textContent() {
        if (children.length === 0) return textContent;
        return textContent + children.map(c => c.textContent).join('');
      },
      set textContent(v) { textContent = String(v); },
      get firstChild() { return children[0] || null; },
      get firstElementChild() { return children[0] || null; },
      get nextSibling() {
        if (!this.parentElement) return null;
        const i = this.parentElement.children.indexOf(this);
        return i >= 0 ? (this.parentElement.children[i + 1] || null) : null;
      },
      setAttribute(name, value) {
        const next = String(value);
        const prev = attrMap.get(name);
        attrMap.set(name, next);
        if (name.startsWith('data-')) {
          const k = name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          this.dataset[k] = next;
        }
        if (prev !== next) notifyObservers(this, 'attributes', name);
      },
      getAttribute(name) { return attrMap.has(name) ? attrMap.get(name) : null; },
      removeAttribute(name) {
        const had = attrMap.has(name);
        attrMap.delete(name);
        if (name.startsWith('data-')) {
          const k = name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          delete this.dataset[k];
        }
        if (had) notifyObservers(this, 'attributes', name);
      },
      hasAttribute(name) { return attrMap.has(name); },
      toggleAttribute(name, force) {
        const next = force === undefined ? !attrMap.has(name) : Boolean(force);
        if (next) this.setAttribute(name, '');
        else this.removeAttribute(name);
        return next;
      },
      append(...items) {
        const addedNodes = [];
        for (const item of items) {
          if (!item) continue;
          item.parentElement = this;
          item.isConnected = this.isConnected;
          children.push(item);
          addedNodes.push(item);
        }
        notifyObservers(this, 'childList', null, { addedNodes });
      },
      remove() {
        const parent = this.parentElement;
        if (parent) {
          const idx = parent.children.indexOf(this);
          if (idx >= 0) parent.children.splice(idx, 1);
          this.parentElement = null;
        }
        this.isConnected = false;
        if (parent) notifyObservers(parent, 'childList', null, { removedNodes: [this] });
      },
      contains(target) {
        for (let cur = target; cur; cur = cur.parentElement) if (cur === this) return true;
        return false;
      },
      addEventListener(type, fn, capture = false) {
        const key = `${type}:${Boolean(capture)}`;
        if (!listeners.has(key)) listeners.set(key, []);
        const list = listeners.get(key);
        if (!list.includes(fn)) list.push(fn);
      },
      removeEventListener(type, fn, capture = false) {
        const key = `${type}:${Boolean(capture)}`;
        const list = listeners.get(key);
        if (!list) return;
        const idx = list.indexOf(fn);
        if (idx >= 0) list.splice(idx, 1);
      },
      listenerCount(type, capture = true) {
        return (listeners.get(`${type}:${Boolean(capture)}`) || []).length;
      },
      dispatchEvent(event) {
        const path = [];
        for (let cur = this; cur; cur = cur.parentElement) path.push(cur);
        const evt = { target: this, defaultPrevented: false, isTrusted: false, ...event };
        for (let i = path.length - 1; i >= 0; i--) {
          const list = [...(path[i]._listeners.get(`${evt.type}:true`) || [])];
          for (const fn of list) fn(evt);
        }
        for (let i = 0; i < path.length; i++) {
          const list = [...(path[i]._listeners.get(`${evt.type}:false`) || [])];
          for (const fn of list) fn(evt);
        }
        return !evt.defaultPrevented;
      },
      click() {
        this.clickCount += 1;
        this.dispatchEvent({ type: 'click', isTrusted: false, button: 0 });
        if (typeof onClick === 'function') onClick(this);
      },
      _listeners: listeners,
      matches(selectorList) {
        return selectorList.split(',').some(sel => matchSimple(this, sel));
      },
      closest(selectorList) {
        for (let cur = this; cur; cur = cur.parentElement) {
          if (cur.matches(selectorList)) return cur;
        }
        return null;
      },
      querySelectorAll(selectorList) {
        const out = [];
        for (const rawPart of selectorList.split(',')) {
          const part = rawPart.trim();
          if (part.startsWith(':scope >')) {
            const sub = part.slice(':scope >'.length).trim();
            for (const ch of this.children) {
              if (matchSimple(ch, sub) && !out.includes(ch)) out.push(ch);
            }
            continue;
          }
          const tokens = part.split(/\s+/).filter(Boolean);
          const walk = node => {
            for (const ch of node.children) {
              if (tokens.length === 1) {
                if (matchSimple(ch, tokens[0]) && !out.includes(ch)) out.push(ch);
              } else if (matchSimple(ch, tokens[tokens.length - 1])) {
                let ancestor = ch.parentElement;
                let idx = tokens.length - 2;
                while (ancestor && idx >= 0) {
                  if (matchSimple(ancestor, tokens[idx])) idx--;
                  ancestor = ancestor.parentElement;
                }
                if (idx < 0 && !out.includes(ch)) out.push(ch);
              }
              walk(ch);
            }
          };
          walk(this);
        }
        return out;
      },
      querySelector(selectorList) {
        return this.querySelectorAll(selectorList)[0] || null;
      }
    };
    return el;
  };

  function notifyObservers(target, type, attributeName, { addedNodes = [], removedNodes = [] } = {}) {
    for (const obs of [...observers]) {
      if (!obs.active || !obs.target) continue;
      if (!obs.target.contains(target)) continue;
      if (type === 'attributes') {
        if (!obs.opts?.attributes) continue;
        if (Array.isArray(obs.opts.attributeFilter) && !obs.opts.attributeFilter.includes(attributeName)) continue;
      }
      if (type === 'childList' && !obs.opts?.childList) continue;
      obs.callback([{ type, target, attributeName, addedNodes, removedNodes }]);
    }
  }

  class MockMutationObserver {
    constructor(callback) {
      this.callback = callback;
      this.target = null;
      this.opts = null;
      this.active = false;
      observers.push(this);
    }
    observe(target, opts) {
      this.target = target;
      this.opts = opts;
      this.active = true;
    }
    disconnect() {
      this.active = false;
      this.target = null;
    }
  }

  const html = makeEl('html');
  const head = makeEl('head');
  const body = makeEl('body');
  html.append(head, body);

  const document = {
    readyState: 'complete',
    documentElement: html,
    head,
    body,
    title: 'Antigravity',
    createElement: tag => makeEl(tag),
    addEventListener: (...args) => html.addEventListener(...args),
    removeEventListener: (...args) => html.removeEventListener(...args),
    querySelector: sel => html.querySelector(sel),
    querySelectorAll: sel => html.querySelectorAll(sel)
  };

  const originalK0 = function nativeCollapsible() {};
  let stored = { enabled: true, autoExpandThinking: false, autoCollapseMcpTools: false, ...initialSettings };
  let env = null;
  const location = { pathname, search: '' };
  const context = vm.createContext({
    document,
    location,
    AbortController,
    k0: originalK0,
    React: { createElement() { return {}; } },
    ReactDOM: { createRoot() { return { render() {}, unmount() {} }; } },
    HC() {},
    MutationObserver: MockMutationObserver,
    __agyInitialSettings: stored,
    __agyNativeAdapter: {
      wrap() {},
      fiber: el => fibers.get(el) || null,
      installPage: () => true
    },
    __agyPanels: value => { env = value; return { dispose() {} }; },
    __agyPowertoolsHost: raw => {
      const req = JSON.parse(raw);
      if (req.method === 'settings.set') stored = { ...stored, ...req.settings };
      queueMicrotask(() => context.__agyPowertoolsReceive?.(req.id, req.method.startsWith('settings.') ? stored : {}));
    },
    setInterval: () => 1,
    clearInterval() {},
    setTimeout: () => 1,
    clearTimeout() {}
  });

  const makeConversationView = () => {
    const view = makeEl('div', { attrs: { 'data-testid': 'conversation-view' } });
    body.append(view);
    return view;
  };

  const makeThinkingTrigger = ({ expanded = false, broken = false } = {}) => {
    const btn = makeEl('button', {
      attrs: { 'data-testid': 'thinking-collapsible-trigger', 'aria-expanded': String(expanded) },
      textContent: 'Thought for 2s',
      onClick: el => {
        if (broken) return;
        const next = el.getAttribute('aria-expanded') === 'true' ? 'false' : 'true';
        el.setAttribute('aria-expanded', next);
      }
    });
    return btn;
  };

  const makeMcpStep = ({
    expanded = true,
    fiberProps = undefined,
    shimmer = false,
    waitingInput = false,
    waitingFooter = false,
    errorDom = false,
    broken = false,
    withSidePaneCta = false
  } = {}) => {
    const step = makeEl('div', { attrs: { 'data-testid': 'mcp-tool-step' } });
    const header = makeEl('div', {
      attrs: { role: 'button', 'aria-expanded': String(expanded) },
      onClick: el => {
        if (broken) return;
        const next = el.getAttribute('aria-expanded') === 'true' ? 'false' : 'true';
        el.setAttribute('aria-expanded', next);
      }
    });
    const title = makeEl('span', { className: shimmer ? 'animate-shimmer-text' : '', textContent: 'mcp_tool' });
    header.append(title);
    let sidePaneBtn = null;
    if (withSidePaneCta) {
      sidePaneBtn = makeEl('button', { attrs: { 'data-testid': 'mcp-app-open-in-side-pane' }, textContent: 'Open' });
      header.append(sidePaneBtn);
    }
    step.append(header);
    const bodyEl = makeEl('div', { className: 'mcp-body' });
    if (waitingInput) bodyEl.append(makeEl('input', { attrs: { type: 'text' } }));
    if (waitingFooter) bodyEl.append(makeEl('div', { textContent: 'Waiting...' }));
    if (errorDom) bodyEl.append(makeEl('div', { attrs: { role: 'alert' }, textContent: 'Tool failed' }));
    step.append(bodyEl);
    if (fiberProps !== undefined) {
      fibers.set(step, { memoizedProps: {}, return: { memoizedProps: fiberProps, return: null } });
    }
    return { step, header, title, bodyEl, sidePaneBtn };
  };

  const viewObservers = () => observers.filter(o => o.target && o.target.getAttribute?.('data-testid') === 'conversation-view');

  const boot = () => {
    vm.runInContext(uiSrc, context);
    return { env, powertools: context.__agyPowertools };
  };

  const userClick = el => {
    el.dispatchEvent({ type: 'click', isTrusted: true, button: 0 });
    const interactive = el.closest('[data-testid="thinking-collapsible-trigger"], [role="button"][aria-expanded]');
    const nested = el.closest('button, a, input, [role="button"]');
    if (nested && nested !== interactive) return;
    if (interactive && typeof interactive.getAttribute === 'function') {
      const next = interactive.getAttribute('aria-expanded') === 'true' ? 'false' : 'true';
      interactive.setAttribute('aria-expanded', next);
    }
  };

  const userKeydown = (el, key = 'Enter') => {
    el.dispatchEvent({ type: 'keydown', isTrusted: true, key, code: key === ' ' ? 'Space' : key });
    const interactive = el.closest('[data-testid="thinking-collapsible-trigger"], [role="button"][aria-expanded]');
    const nested = el.closest('button, a, input, [role="button"]');
    if (nested && nested !== interactive) return;
    if (interactive && (key === 'Enter' || key === ' ')) {
      const next = interactive.getAttribute('aria-expanded') === 'true' ? 'false' : 'true';
      interactive.setAttribute('aria-expanded', next);
    }
  };

  return {
    context,
    document,
    body,
    location,
    observers,
    fibers,
    originalK0,
    makeEl,
    makeConversationView,
    makeThinkingTrigger,
    makeMcpStep,
    viewObservers,
    boot,
    userClick,
    userKeydown,
    get env() { return env; }
  };
}

test('Issue #218 defaults are off with zero conversation-view observer/listeners and never monkey-patch k0', () => {
  const h = createHarness();
  const view = h.makeConversationView();
  const trigger = h.makeThinkingTrigger({ expanded: false });
  const mcp = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: false, error: null, requestedInteraction: null } });
  view.append(trigger, mcp.step);

  h.boot();
  assert.equal(h.context.__agyPowertools.settings.sidebarTitleContext, false);
  assert.equal(h.context.__agyPowertools.settings.autoExpandThinking, false);
  assert.equal(h.context.__agyPowertools.settings.autoCollapseMcpTools, false);
  assert.equal(h.context.k0, h.originalK0, 'must never monkey-patch globalThis.k0');
  assert.equal(h.viewObservers().length, 0, 'zero conversation-view MutationObserver when both toggles are off');
  assert.equal(view.listenerCount('click', true), 0);
  assert.equal(view.listenerCount('keydown', true), 0);
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(mcp.header.getAttribute('aria-expanded'), 'true');

  // Verify densityStyle includes PR #216 title prefix rule and panels include new toggles without forbidden dots
  const styleEls = h.document.head.children.filter(el => el.dataset?.agyDensityStyle === '');
  assert.equal(styleEls.length, 1);
  assert.match(styleEls[0].textContent, /\[data-agy-sidebar-title-prefix\]::before\{content:attr\(data-agy-sidebar-title-prefix\);color:var\(--muted-foreground\);opacity:\.78;font-weight:var\(--agy-fw-normal,400\);font-variant-numeric:tabular-nums;margin-right:6px\}/);
  assert.match(panelsSrc, /id:'sidebarTitleContext'/);
  assert.match(panelsSrc, /id:'autoExpandThinking'/);
  assert.match(panelsSrc, /id:'autoCollapseMcpTools'/);
  h.context.__agyPowertools.dispose();
});

test('autoExpandThinking expands collapsed triggers, re-expands on completion collapse, respects manual collapse, ignores subagent/side-question/powertools, and guards against loops', async () => {
  const h = createHarness({ autoExpandThinking: true });
  const view = h.makeConversationView();
  const mainTrigger = h.makeThinkingTrigger({ expanded: false });
  const brokenTrigger = h.makeThinkingTrigger({ expanded: false, broken: true });

  const subagentWrap = h.makeEl('div', { attrs: { 'data-testid': 'subagent-tab-conversation' } });
  const subagentTrigger = h.makeThinkingTrigger({ expanded: false });
  subagentWrap.append(subagentTrigger);

  const sideWrap = h.makeEl('div', { attrs: { 'data-testid': 'side-question-tab-conversation' } });
  const sideTrigger = h.makeThinkingTrigger({ expanded: false });
  sideWrap.append(sideTrigger);

  const ptWrap = h.makeEl('div', { attrs: { 'data-agy-powertools-root': 'custom' } });
  const ptTrigger = h.makeThinkingTrigger({ expanded: false });
  ptWrap.append(ptTrigger);

  view.append(mainTrigger, brokenTrigger, subagentWrap, sideWrap, ptWrap);
  h.boot();

  // Dedicated scoped observer connected with exact attributeFilter
  const obsList = h.viewObservers();
  assert.equal(obsList.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(obsList[0].opts)), { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-expanded'] });

  // Main trigger auto-expanded; excluded triggers untouched; broken trigger clicked only once (anti-loop)
  assert.equal(mainTrigger.getAttribute('aria-expanded'), 'true');
  assert.equal(mainTrigger.clickCount, 1);
  assert.equal(brokenTrigger.getAttribute('aria-expanded'), 'false');
  assert.equal(brokenTrigger.clickCount, 1);
  assert.equal(subagentTrigger.getAttribute('aria-expanded'), 'false');
  assert.equal(sideTrigger.getAttribute('aria-expanded'), 'false');
  assert.equal(ptTrigger.getAttribute('aria-expanded'), 'false');

  // Untrusted synthetic click does NOT record user collapse intent
  mainTrigger.dispatchEvent({ type: 'click', isTrusted: false, button: 0 });
  // Native k0 auto-collapses mainTrigger when thinking completes -> immediately re-expanded synchronously
  mainTrigger.setAttribute('aria-expanded', 'false');
  assert.equal(mainTrigger.getAttribute('aria-expanded'), 'true');
  assert.equal(mainTrigger.clickCount, 2);
  // Broken trigger still was not clicked again on subsequent sync pass
  assert.equal(brokenTrigger.clickCount, 1);

  // User manually collapses via trusted click -> stays collapsed
  h.userClick(mainTrigger);
  assert.equal(mainTrigger.getAttribute('aria-expanded'), 'false');
  assert.equal(mainTrigger.clickCount, 2);

  // User manually re-expands via Space keydown -> auto-expand resumes if k0 collapses later
  h.userKeydown(mainTrigger, ' ');
  assert.equal(mainTrigger.getAttribute('aria-expanded'), 'true');
  mainTrigger.setAttribute('aria-expanded', 'false');
  assert.equal(mainTrigger.getAttribute('aria-expanded'), 'true');
  assert.equal(mainTrigger.clickCount, 3);

  // User manually collapses via Enter keydown -> stays collapsed
  h.userKeydown(mainTrigger, 'Enter');
  assert.equal(mainTrigger.getAttribute('aria-expanded'), 'false');

  // New thinking trigger inserted later in streaming turn auto-expands immediately
  const laterTrigger = h.makeThinkingTrigger({ expanded: false });
  view.append(laterTrigger);
  assert.equal(laterTrigger.getAttribute('aria-expanded'), 'true');

  // Disabling toggle disconnects observer & listeners WITHOUT force-collapsing currently open blocks
  await h.env.change({ autoExpandThinking: false });
  assert.equal(h.viewObservers().length, 0);
  assert.equal(view.listenerCount('click', true), 0);
  assert.equal(view.listenerCount('keydown', true), 0);
  assert.equal(laterTrigger.getAttribute('aria-expanded'), 'true', 'must not force-collapse open thinking blocks on disable');

  h.context.__agyPowertools.dispose();
});

test('autoCollapseMcpTools collapses completed cards, protects running/waiting/error cards, respects manual expand, ignores inner CTAs, and cleans up on disable/dispose', async () => {
  const h = createHarness({ autoCollapseMcpTools: true });
  const view = h.makeConversationView();

  const doneCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: false, error: null, requestedInteraction: null }, withSidePaneCta: true });
  const canceledCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 6, loading: false, error: null, requestedInteraction: null } });
  const interruptedCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 12, loading: false, error: null, requestedInteraction: null } });
  const runningCards = [1, 2, 8, 11].map(status => h.makeMcpStep({ expanded: true, fiberProps: { status, loading: false, error: null, requestedInteraction: null } }));
  const loadingCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: true, error: null, requestedInteraction: null } });
  const waitingCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 9, loading: false, error: null, requestedInteraction: null } });
  const elicitationCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: false, error: null, requestedInteraction: { prompt: 'Approve?' } } });
  const errorStatusCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 7, loading: false, error: null, requestedInteraction: null } });
  const errorPropCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: false, error: 'timeout', requestedInteraction: null } });
  const brokenDoneCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: false, error: null, requestedInteraction: null }, broken: true });

  // DOM fallback cards (no fiber)
  const domDoneCard = h.makeMcpStep({ expanded: true });
  const domShimmerCard = h.makeMcpStep({ expanded: true, shimmer: true });
  const domFormCard = h.makeMcpStep({ expanded: true, waitingInput: true });
  const domWaitingFooterCard = h.makeMcpStep({ expanded: true, waitingFooter: true });
  const domErrorCard = h.makeMcpStep({ expanded: true, errorDom: true });

  // Excluded Powertools root
  const ptWrap = h.makeEl('div', { attrs: { 'data-agy-powertools-root': 'overlay' } });
  const ptMcpCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: false, error: null, requestedInteraction: null } });
  ptWrap.append(ptMcpCard.step);

  view.append(
    doneCard.step,
    canceledCard.step,
    interruptedCard.step,
    ...runningCards.map(c => c.step),
    loadingCard.step,
    waitingCard.step,
    elicitationCard.step,
    errorStatusCard.step,
    errorPropCard.step,
    brokenDoneCard.step,
    domDoneCard.step,
    domShimmerCard.step,
    domFormCard.step,
    domWaitingFooterCard.step,
    domErrorCard.step,
    ptWrap
  );

  h.boot();

  // Terminal non-error cards collapsed
  assert.equal(doneCard.header.getAttribute('aria-expanded'), 'false');
  assert.equal(canceledCard.header.getAttribute('aria-expanded'), 'false');
  assert.equal(interruptedCard.header.getAttribute('aria-expanded'), 'false');
  assert.equal(domDoneCard.header.getAttribute('aria-expanded'), 'false');

  // Running, loading, waiting, elicitation, error, DOM active/waiting/error, and Powertools root stay expanded
  for (const card of runningCards) assert.equal(card.header.getAttribute('aria-expanded'), 'true');
  assert.equal(loadingCard.header.getAttribute('aria-expanded'), 'true');
  assert.equal(waitingCard.header.getAttribute('aria-expanded'), 'true');
  assert.equal(elicitationCard.header.getAttribute('aria-expanded'), 'true');
  assert.equal(errorStatusCard.header.getAttribute('aria-expanded'), 'true');
  assert.equal(errorPropCard.header.getAttribute('aria-expanded'), 'true');
  assert.equal(domShimmerCard.header.getAttribute('aria-expanded'), 'true');
  assert.equal(domFormCard.header.getAttribute('aria-expanded'), 'true');
  assert.equal(domWaitingFooterCard.header.getAttribute('aria-expanded'), 'true');
  assert.equal(domErrorCard.header.getAttribute('aria-expanded'), 'true');
  assert.equal(ptMcpCard.header.getAttribute('aria-expanded'), 'true');

  // Anti-loop guard on unresponsive header
  assert.equal(brokenDoneCard.header.clickCount, 1);

  // Clicking inner CTA button ([data-testid="mcp-app-open-in-side-pane"]) does NOT mark card as user-expanded
  h.userClick(doneCard.sidePaneBtn);
  doneCard.header.setAttribute('aria-expanded', 'true');
  assert.equal(doneCard.header.getAttribute('aria-expanded'), 'false', 'inner CTA click must not block auto-collapse');

  // User manually expands collapsed card via trusted click -> stays expanded
  h.userClick(doneCard.title);
  assert.equal(doneCard.header.getAttribute('aria-expanded'), 'true');

  // User manually collapses it again -> clears userExpandedMcp, so future programmatic open collapses again
  h.userClick(doneCard.header);
  assert.equal(doneCard.header.getAttribute('aria-expanded'), 'false');
  doneCard.header.setAttribute('aria-expanded', 'true');
  assert.equal(doneCard.header.getAttribute('aria-expanded'), 'false');

  // User manually expands via Enter keydown -> stays expanded
  h.userKeydown(doneCard.header, 'Enter');
  assert.equal(doneCard.header.getAttribute('aria-expanded'), 'true');

  // Running card finishes (fiber transitions status 2 -> 3 and result node mounts) -> auto-collapses!
  const activeCard = runningCards[1];
  h.fibers.set(activeCard.step, { memoizedProps: { status: 3, loading: false, error: null, requestedInteraction: null }, return: null });
  activeCard.bodyEl.append(h.makeEl('pre', { textContent: '{"ok":true}' }));
  assert.equal(activeCard.header.getAttribute('aria-expanded'), 'false');
  assert.equal(brokenDoneCard.header.clickCount, 1, 'broken card still not re-clicked');

  // Dispose cleans up observer and capture-phase listeners cleanly
  h.context.__agyPowertools.dispose();
  assert.equal(h.viewObservers().length, 0);
  assert.equal(view.listenerCount('click', true), 0);
  assert.equal(view.listenerCount('keydown', true), 0);
});

test('conversation switch resets tracking WeakSets and re-attaches observer to the new conversation view', async () => {
  const h = createHarness({ autoExpandThinking: true, autoCollapseMcpTools: true }, { pathname: '/c/conv-a' });
  const viewA = h.makeConversationView();
  const triggerA = h.makeThinkingTrigger({ expanded: false });
  viewA.append(triggerA);
  h.boot();

  assert.equal(triggerA.getAttribute('aria-expanded'), 'true');
  h.userClick(triggerA);
  assert.equal(triggerA.getAttribute('aria-expanded'), 'false');

  // Switch conversation: replace viewA with viewB and navigate to /c/conv-b
  viewA.remove();
  const viewB = h.makeConversationView();
  const triggerB = h.makeThinkingTrigger({ expanded: false });
  const mcpB = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: false, error: null, requestedInteraction: null } });
  viewB.append(triggerB, mcpB.step);
  h.location.pathname = '/c/conv-b';
  // Trigger mount via settings sync / navigation
  await h.env.change({ autoExpandThinking: true });

  assert.equal(viewA.listenerCount('click', true), 0, 'old view listeners removed');
  assert.equal(viewB.listenerCount('click', true), 1, 'new view listeners attached');
  assert.equal(triggerB.getAttribute('aria-expanded'), 'true');
  assert.equal(mcpB.header.getAttribute('aria-expanded'), 'false');

  h.context.__agyPowertools.dispose();
});

test('non-bubbling __reactProps$*.onClick avoids firing document click listeners and falls back to .click() when absent', () => {
  const h = createHarness({ autoExpandThinking: true, autoCollapseMcpTools: true });
  const view = h.makeConversationView();

  let docBubblingClicks = 0;
  let docCaptureClicks = 0;
  h.document.addEventListener('click', () => { docBubblingClicks += 1; }, false);
  h.document.addEventListener('click', () => { docCaptureClicks += 1; }, true);

  const thinkingReactEvents = [];
  const reactThinking = h.makeThinkingTrigger({ expanded: false });
  reactThinking.__reactProps$test99 = {
    onClick(evt) {
      thinkingReactEvents.push(evt);
      const next = reactThinking.getAttribute('aria-expanded') === 'true' ? 'false' : 'true';
      reactThinking.setAttribute('aria-expanded', next);
    }
  };

  const mcpReactEvents = [];
  const reactMcp = h.makeMcpStep({
    expanded: true,
    fiberProps: { status: 3, loading: false, error: null, requestedInteraction: null }
  });
  reactMcp.header.__reactProps$test99 = {
    onClick(evt) {
      mcpReactEvents.push(evt);
      const next = reactMcp.header.getAttribute('aria-expanded') === 'true' ? 'false' : 'true';
      reactMcp.header.setAttribute('aria-expanded', next);
    }
  };

  // Anti-loop with __reactProps$.onClick that fails to flip aria-expanded
  let brokenReactCalls = 0;
  const brokenReactThinking = h.makeThinkingTrigger({ expanded: false, broken: true });
  brokenReactThinking.__reactProps$test99 = {
    onClick() { brokenReactCalls += 1; }
  };

  view.append(reactThinking, reactMcp.step, brokenReactThinking);
  h.boot();

  assert.equal(reactThinking.getAttribute('aria-expanded'), 'true');
  assert.equal(reactThinking.clickCount, 0, 'must invoke React onClick instead of native .click()');
  assert.equal(thinkingReactEvents.length, 1);
  assert.equal(thinkingReactEvents[0].bubbles, false);
  assert.equal(thinkingReactEvents[0].isTrusted, false);
  assert.equal(thinkingReactEvents[0].target, reactThinking);
  assert.equal(thinkingReactEvents[0].currentTarget, reactThinking);
  assert.equal(typeof thinkingReactEvents[0].preventDefault, 'function');
  assert.equal(typeof thinkingReactEvents[0].stopPropagation, 'function');

  assert.equal(reactMcp.header.getAttribute('aria-expanded'), 'false');
  assert.equal(reactMcp.header.clickCount, 0, 'must invoke React onClick instead of native .click()');
  assert.equal(mcpReactEvents.length, 1);
  assert.equal(mcpReactEvents[0].bubbles, false);
  assert.equal(mcpReactEvents[0].isTrusted, false);
  assert.equal(mcpReactEvents[0].target, reactMcp.header);
  assert.equal(mcpReactEvents[0].currentTarget, reactMcp.header);

  assert.equal(brokenReactCalls, 1, 'anti-loop WeakSet stops repeated React onClick attempts');
  assert.equal(docBubblingClicks, 0, 'document bubbling click listener MUST NOT fire for __reactProps$ onClick');
  assert.equal(docCaptureClicks, 0, 'document capture click listener MUST NOT fire for __reactProps$ onClick');

  // Plain DOM elements without __reactProps$ fall back cleanly to .click()
  const fallbackThinking = h.makeThinkingTrigger({ expanded: false });
  const fallbackMcp = h.makeMcpStep({
    expanded: true,
    fiberProps: { status: 3, loading: false, error: null, requestedInteraction: null }
  });
  view.append(fallbackThinking, fallbackMcp.step);

  assert.equal(fallbackThinking.getAttribute('aria-expanded'), 'true');
  assert.equal(fallbackThinking.clickCount, 1);
  assert.equal(fallbackMcp.header.getAttribute('aria-expanded'), 'false');
  assert.equal(fallbackMcp.header.clickCount, 1);
  assert.equal(docBubblingClicks, 2, 'fallback .click() fires DOM click as expected');
  assert.equal(brokenReactCalls, 1, 'broken React trigger still not re-invoked');

  h.context.__agyPowertools.dispose();
});

test('visible overlays pause programmatic toggling and immediately resume on dismissal while hidden portals never stall scanning', () => {
  const h = createHarness({ autoExpandThinking: true, autoCollapseMcpTools: true });
  const view = h.makeConversationView();

  // Hidden/collapsed portals already present must NOT block initial scan
  const hiddenQuick = h.makeEl('div', { attrs: { 'data-testid': 'agy-quick-popover', style: 'display: none' } });
  const hiddenDialog = h.makeEl('div', { attrs: { role: 'dialog', hidden: '' } });
  const closedPopper = h.makeEl('div', { attrs: { 'data-radix-popper-content-wrapper': '' } });
  closedPopper.append(h.makeEl('div', { attrs: { role: 'menu', 'data-state': 'closed' } }));
  h.body.append(hiddenQuick, hiddenDialog, closedPopper);

  const initialThinking = h.makeThinkingTrigger({ expanded: false });
  initialThinking.setAttribute('data-state', 'closed');
  const collapsibleWrap = h.makeEl('div', { attrs: { 'data-state': 'closed' } });
  collapsibleWrap.append(initialThinking);
  const initialMcp = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: false, error: null, requestedInteraction: null } });
  view.append(collapsibleWrap, initialMcp.step);
  h.boot();

  assert.equal(initialThinking.getAttribute('aria-expanded'), 'true', 'hidden portals and Radix collapsible data-state="closed" must not stall thinking expand');
  assert.equal(initialMcp.header.getAttribute('aria-expanded'), 'false', 'hidden portals must not stall MCP collapse');

  // 1. Open QuickPopover pauses toggling and resumes immediately when removed
  const openQuick = h.makeEl('div', { attrs: { 'data-testid': 'agy-quick-popover', role: 'dialog' } });
  h.body.append(openQuick);
  const t1 = h.makeThinkingTrigger({ expanded: false });
  const m1 = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: false, error: null, requestedInteraction: null } });
  view.append(t1, m1.step);
  assert.equal(t1.getAttribute('aria-expanded'), 'false', 'open QuickPopover pauses thinking expand');
  assert.equal(m1.header.getAttribute('aria-expanded'), 'true', 'open QuickPopover pauses MCP collapse');

  openQuick.remove();
  assert.equal(t1.getAttribute('aria-expanded'), 'true', 'closing QuickPopover resumes thinking expand immediately');
  assert.equal(m1.header.getAttribute('aria-expanded'), 'false', 'closing QuickPopover resumes MCP collapse immediately');

  // 2. Open Radix popper wrapper pauses toggling and resumes immediately when child flips data-state="closed"
  const openPopper = h.makeEl('div', { attrs: { 'data-radix-popper-content-wrapper': '' } });
  const popperContent = h.makeEl('div', { attrs: { role: 'menu', 'data-state': 'open' } });
  openPopper.append(popperContent);
  h.body.append(openPopper);

  const t2 = h.makeThinkingTrigger({ expanded: false });
  const m2 = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: false, error: null, requestedInteraction: null } });
  view.append(t2, m2.step);
  assert.equal(t2.getAttribute('aria-expanded'), 'false', 'open Radix popper pauses thinking expand');
  assert.equal(m2.header.getAttribute('aria-expanded'), 'true', 'open Radix popper pauses MCP collapse');

  popperContent.setAttribute('data-state', 'closed');
  assert.equal(t2.getAttribute('aria-expanded'), 'true', 'closing Radix popper resumes thinking expand immediately');
  assert.equal(m2.header.getAttribute('aria-expanded'), 'false', 'closing Radix popper resumes MCP collapse immediately');
  openPopper.remove();

  // 3. Open [role="dialog"] pauses toggling and resumes when hidden via attribute; dispose cleans up overlay observer
  const openDialog = h.makeEl('div', { attrs: { role: 'dialog' } });
  h.body.append(openDialog);
  const t3 = h.makeThinkingTrigger({ expanded: false });
  view.append(t3);
  assert.equal(t3.getAttribute('aria-expanded'), 'false', 'open dialog pauses toggling');

  openDialog.setAttribute('aria-hidden', 'true');
  assert.equal(t3.getAttribute('aria-expanded'), 'true', 'hiding dialog via aria-hidden resumes immediately');

  // Verify overlay watcher disconnects cleanly on dispose even if an overlay is open
  openDialog.removeAttribute('aria-hidden');
  const t4 = h.makeThinkingTrigger({ expanded: false });
  view.append(t4);
  assert.equal(t4.getAttribute('aria-expanded'), 'false');
  h.context.__agyPowertools.dispose();
  assert.equal(h.observers.filter(o => o.active && o.target === h.body && o.opts?.attributeFilter?.includes('data-state')).length, 0);
});

test('autoCollapseMcpMode "always" collapses running MCP cards immediately while protecting WAITING (9), ERROR (7), and manually expanded cards', async () => {
  const h = createHarness({ autoCollapseMcpTools: true, autoCollapseMcpMode: 'always' });
  const view = h.makeConversationView();

  const runningCards = [1, 2, 8, 11].map(status =>
    h.makeMcpStep({ expanded: true, fiberProps: { status, loading: false, error: null, requestedInteraction: null } })
  );
  const loadingCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: true, error: null, requestedInteraction: null } });
  const doneCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: false, error: null, requestedInteraction: null } });
  const domShimmerCard = h.makeMcpStep({ expanded: true, shimmer: true });

  // Strictly protected even in "always" mode
  const waitingCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 9, loading: false, error: null, requestedInteraction: null } });
  const elicitationCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 2, loading: false, error: null, requestedInteraction: { prompt: 'Approve?' } } });
  const errorStatusCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 7, loading: false, error: null, requestedInteraction: null } });
  const errorPropCard = h.makeMcpStep({ expanded: true, fiberProps: { status: 2, loading: false, error: 'boom', requestedInteraction: null } });
  const domWaitingInput = h.makeMcpStep({ expanded: true, waitingInput: true });
  const domWaitingFooter = h.makeMcpStep({ expanded: true, waitingFooter: true });
  const domErrorCard = h.makeMcpStep({ expanded: true, errorDom: true });
  const domRedIconError = h.makeMcpStep({ expanded: true });
  domRedIconError.header.append(h.makeEl('span', { className: 'stroke-red-600' }));

  view.append(
    ...runningCards.map(c => c.step),
    loadingCard.step,
    doneCard.step,
    domShimmerCard.step,
    waitingCard.step,
    elicitationCard.step,
    errorStatusCard.step,
    errorPropCard.step,
    domWaitingInput.step,
    domWaitingFooter.step,
    domErrorCard.step,
    domRedIconError.step
  );
  h.boot();

  assert.equal(h.context.__agyPowertools.settings.autoCollapseMcpMode, 'always');
  for (const card of runningCards) {
    assert.equal(card.header.getAttribute('aria-expanded'), 'false', 'running/pending/generating/queued MCP cards collapse immediately in always mode');
  }
  assert.equal(loadingCard.header.getAttribute('aria-expanded'), 'false');
  assert.equal(doneCard.header.getAttribute('aria-expanded'), 'false');
  assert.equal(domShimmerCard.header.getAttribute('aria-expanded'), 'false');

  // WAITING (9), elicitation, ERROR (7), error prop, and DOM waiting/error stay expanded
  assert.equal(waitingCard.header.getAttribute('aria-expanded'), 'true', 'WAITING (9) must NEVER collapse');
  assert.equal(elicitationCard.header.getAttribute('aria-expanded'), 'true', 'requestedInteraction must NEVER collapse');
  assert.equal(errorStatusCard.header.getAttribute('aria-expanded'), 'true', 'ERROR (7) must NEVER collapse');
  assert.equal(errorPropCard.header.getAttribute('aria-expanded'), 'true', 'error prop must NEVER collapse');
  assert.equal(domWaitingInput.header.getAttribute('aria-expanded'), 'true', 'DOM waiting input must NEVER collapse');
  assert.equal(domWaitingFooter.header.getAttribute('aria-expanded'), 'true', 'DOM waiting footer must NEVER collapse');
  assert.equal(domErrorCard.header.getAttribute('aria-expanded'), 'true', 'DOM error alert must NEVER collapse');
  assert.equal(domRedIconError.header.getAttribute('aria-expanded'), 'true', 'DOM red error icon must NEVER collapse');

  // Manually expanding a collapsed running card keeps it expanded
  const manualRunning = runningCards[1];
  h.userClick(manualRunning.header);
  assert.equal(manualRunning.header.getAttribute('aria-expanded'), 'true');
  manualRunning.bodyEl.append(h.makeEl('span', { textContent: 'progress update' }));
  assert.equal(manualRunning.header.getAttribute('aria-expanded'), 'true', 'manually expanded running card stays open');

  // Switching mode to "done" keeps newly rendered running cards expanded until finished
  await h.env.change({ autoCollapseMcpMode: 'done' });
  const laterRunning = h.makeMcpStep({ expanded: true, fiberProps: { status: 2, loading: false, error: null, requestedInteraction: null } });
  view.append(laterRunning.step);
  assert.equal(laterRunning.header.getAttribute('aria-expanded'), 'true', 'done mode keeps running card expanded');

  // Once finished, it collapses
  h.fibers.set(laterRunning.step, { memoizedProps: { status: 3, loading: false, error: null, requestedInteraction: null }, return: null });
  laterRunning.bodyEl.append(h.makeEl('pre', { textContent: '{"done":true}' }));
  assert.equal(laterRunning.header.getAttribute('aria-expanded'), 'false', 'done mode collapses once finished');

  h.context.__agyPowertools.dispose();
});

test('fold controller excludes and ignores mutations inside [data-agy-ext-root] companion plugin roots', () => {
  const h = createHarness({ autoExpandThinking: true, autoCollapseMcpTools: true, autoCollapseMcpMode: 'always' });
  const view = h.makeConversationView();

  const extRoot = h.makeEl('div', { attrs: { 'data-agy-ext-root': 'true' } });
  const extThinking = h.makeThinkingTrigger({ expanded: false });
  const extMcp = h.makeMcpStep({ expanded: true, fiberProps: { status: 3, loading: false, error: null, requestedInteraction: null } });
  extRoot.append(extThinking, extMcp.step);
  view.append(extRoot);
  h.boot();

  assert.equal(extThinking.getAttribute('aria-expanded'), 'false', 'thinking inside [data-agy-ext-root] must be ignored');
  assert.equal(extMcp.header.getAttribute('aria-expanded'), 'true', 'MCP card inside [data-agy-ext-root] must be ignored');

  // Verify mutations inside [data-agy-ext-root] do not wake a fold scan
  let queryCalls = 0;
  const origQueryAll = view.querySelectorAll.bind(view);
  view.querySelectorAll = sel => { queryCalls += 1; return origQueryAll(sel); };

  extRoot.append(h.makeEl('div', { textContent: 'companion update' }));
  extThinking.setAttribute('aria-expanded', 'false');
  const extSibling = h.makeEl('div', { attrs: { 'data-agy-ext-root': 'true' } });
  view.append(extSibling);
  assert.equal(queryCalls, 0, 'mutations inside or adding [data-agy-ext-root] must not trigger fold scans');

  h.context.__agyPowertools.dispose();
});
