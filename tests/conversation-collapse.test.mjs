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
        for (const item of items) {
          if (!item) continue;
          item.parentElement = this;
          item.isConnected = this.isConnected;
          children.push(item);
        }
        notifyObservers(this, 'childList', null);
      },
      remove() {
        const parent = this.parentElement;
        if (parent) {
          const idx = parent.children.indexOf(this);
          if (idx >= 0) parent.children.splice(idx, 1);
          this.parentElement = null;
        }
        this.isConnected = false;
        if (parent) notifyObservers(parent, 'childList', null);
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

  function notifyObservers(target, type, attributeName) {
    for (const obs of [...observers]) {
      if (!obs.active || !obs.target) continue;
      if (!obs.target.contains(target)) continue;
      if (type === 'attributes') {
        if (!obs.opts?.attributes) continue;
        if (Array.isArray(obs.opts.attributeFilter) && !obs.opts.attributeFilter.includes(attributeName)) continue;
      }
      if (type === 'childList' && !obs.opts?.childList) continue;
      obs.callback([{ type, target, attributeName }]);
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
