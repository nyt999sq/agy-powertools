import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { nativeSource } from '../lib/native-host.mjs';

const clientSrc = readFileSync(new URL('../lib/native-client.js', import.meta.url), 'utf8');
const monitorSrc = readFileSync(new URL('../lib/native-sidebar-monitor.js', import.meta.url), 'utf8');
const uiSrc = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');

test('sidebar title context is opt-in and clears prefixes on reused rows or disposal', () => {
  const attributes = new Map();
  const label = {
    textContent: 'Write release notes',
    getAttribute: key => attributes.get(key),
    setAttribute: (key, value) => attributes.set(key, value),
    removeAttribute: key => attributes.delete(key)
  };
  let id = 'example';
  const row = {
    getAttribute: () => id,
    querySelector: selector => selector === 'span.truncate' ? label : null
  };
  const document = {
    querySelectorAll: selector => selector === '[data-testid="conversation-row-sidebar"][data-cascade-id]' ? [row] : []
  };
  const context = vm.createContext({ document, setTimeout, clearTimeout });
  vm.runInContext(monitorSrc, context);
  let enabled = false;
  const monitor = context.__agySidebarMonitor({
    document,
    options: () => ({ enabled: true, sidebarTitleContext: enabled }),
    adapter: { sidebarTitlePrefixes: ids => new Map([...ids].filter(value => value === 'example').map(value => [value, { date: '12-01', project: 'Example' }])) }
  });
  const prefix = 'data-agy-sidebar-title-prefix';
  monitor.sync();
  assert.equal(attributes.has(prefix), false);
  enabled = true;
  monitor.sync();
  assert.equal(attributes.get(prefix), '12-01 Example');
  assert.equal(label.textContent, 'Write release notes');
  id = 'unavailable';
  monitor.sync();
  assert.equal(attributes.has(prefix), false);
  id = 'example';
  monitor.sync();
  enabled = false;
  monitor.sync();
  assert.equal(attributes.has(prefix), false);
  enabled = true;
  monitor.sync();
  monitor.dispose();
  assert.equal(attributes.has(prefix), false);
});

test('sidebar title context skips inline-rename rows, ignores muted subtitle spans, and clears stale prefix nodes', () => {
  const makeNode = (tag, { className = '', attrs = {}, textContent = '' } = {}) => {
    const map = new Map(Object.entries(attrs));
    const children = [];
    const el = {
      tagName: tag.toUpperCase(),
      className,
      textContent,
      parentElement: null,
      children,
      append(...items) {
        for (const item of items) {
          item.parentElement = this;
          children.push(item);
        }
      },
      remove() {
        if (!this.parentElement) return;
        const idx = this.parentElement.children.indexOf(this);
        if (idx >= 0) this.parentElement.children.splice(idx, 1);
        this.parentElement = null;
      },
      getAttribute: k => map.has(k) ? map.get(k) : null,
      setAttribute: (k, v) => map.set(k, String(v)),
      removeAttribute: k => map.delete(k),
      hasAttribute: k => map.has(k),
      contains(target) {
        for (let cur = target; cur; cur = cur.parentElement) if (cur === this) return true;
        return false;
      },
      matches(sel) {
        return sel.split(',').some(raw => {
          const s = raw.trim();
          if (s === '[data-testid="conversation-row-sidebar"][data-cascade-id]') return this.getAttribute('data-testid') === 'conversation-row-sidebar' && this.hasAttribute('data-cascade-id');
          if (s === '[data-testid="inline-edit-input"]') return this.getAttribute('data-testid') === 'inline-edit-input';
          if (s === 'span.truncate') return this.tagName === 'SPAN' && this.className.split(/\s+/).includes('truncate');
          if (s === '.text-muted-foreground') return this.className.split(/\s+/).includes('text-muted-foreground');
          if (s === '[data-agy-powertools-root]') return this.hasAttribute('data-agy-powertools-root');
          if (s === '[data-testid="subagent-node"]') return this.getAttribute('data-testid') === 'subagent-node';
          if (s === '[data-agy-sidebar-title-prefix]') return this.hasAttribute('data-agy-sidebar-title-prefix');
          return false;
        });
      },
      closest(sel) {
        for (let cur = this; cur; cur = cur.parentElement) if (cur.matches(sel)) return cur;
        return null;
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = node => {
          for (const ch of node.children) {
            if (ch.matches(sel)) out.push(ch);
            walk(ch);
          }
        };
        walk(this);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    };
    return el;
  };

  const root = makeNode('div');
  // Row 1: has muted subtitle BEFORE title span (or after), should stamp title span only
  const row1 = makeNode('div', { attrs: { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'c1' } });
  const mutedWrap1 = makeNode('div', { className: 'text-muted-foreground text-xs' });
  const subtitle1 = makeNode('span', { className: 'truncate', textContent: 'my-branch' });
  mutedWrap1.append(subtitle1);
  const title1 = makeNode('span', { className: 'truncate font-medium', textContent: 'Fix sidebar prefix' });
  row1.append(mutedWrap1, title1);

  // Row 2: currently inline-renaming; only has inline-edit-input + muted subtitle span
  const row2 = makeNode('div', { attrs: { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'c2' } });
  const editInput = makeNode('input', { attrs: { 'data-testid': 'inline-edit-input' } });
  const mutedWrap2 = makeNode('div', { className: 'text-muted-foreground' });
  const subtitle2 = makeNode('span', { className: 'truncate', textContent: 'Project subtitle' });
  mutedWrap2.append(subtitle2);
  row2.append(editInput, mutedWrap2);

  // Row 3: stale externally stamped node (e.g., from a previous instance)
  const staleNode = makeNode('span', { className: 'truncate', attrs: { 'data-agy-sidebar-title-prefix': '11-30 Stale｜' }, textContent: 'Orphan' });

  root.append(row1, row2, staleNode);
  const document = {
    querySelectorAll: sel => root.querySelectorAll(sel),
    querySelector: sel => root.querySelector(sel)
  };
  const context = vm.createContext({ document, setTimeout, clearTimeout });
  vm.runInContext(monitorSrc, context);

  let enabled = true;
  const requestedIds = [];
  const monitor = context.__agySidebarMonitor({
    document,
    options: () => ({ enabled: true, sidebarTitleContext: enabled, sidebarRunningBeam: false, sidebarRunningGroup: false }),
    adapter: {
      sidebarTitlePrefixes: ids => {
        const list = [...ids];
        requestedIds.push(list);
        return new Map(list.map(id => [id, { date: '12-01', project: `Proj-${id}` }]));
      }
    }
  });

  const attr = 'data-agy-sidebar-title-prefix';
  monitor.sync();
  assert.deepEqual(requestedIds.at(-1), ['c1']);
  // Row 1 has a native muted subtitle, so project name is deduplicated to date-only
  assert.equal(title1.getAttribute(attr), '12-01');
  assert.equal(subtitle1.hasAttribute(attr), false);
  assert.equal(subtitle2.hasAttribute(attr), false);
  assert.equal(staleNode.hasAttribute(attr), false, 'stale prefix attribute should be cleared');

  // Row 1 enters inline rename: title1 replaced by input, only subtitle1 remains
  title1.remove();
  const editInput1 = makeNode('input', { attrs: { 'data-testid': 'inline-edit-input' } });
  row1.append(editInput1);
  monitor.sync();
  assert.equal(title1.hasAttribute(attr), false);
  assert.equal(subtitle1.hasAttribute(attr), false);

  // Restore row 1 and test disable + stale cleanup on dispose
  editInput1.remove();
  row1.append(title1);
  monitor.sync();
  assert.equal(title1.getAttribute(attr), '12-01');
  staleNode.setAttribute(attr, '11-30 Stale');
  enabled = false;
  monitor.sync();
  assert.equal(title1.hasAttribute(attr), false);
  assert.equal(staleNode.hasAttribute(attr), false);

  enabled = true;
  monitor.sync();
  assert.equal(title1.getAttribute(attr), '12-01');
  staleNode.setAttribute(attr, '11-30 Stale');
  monitor.dispose();
  assert.equal(title1.hasAttribute(attr), false);
  assert.equal(staleNode.hasAttribute(attr), false);
});

test('sidebar title context deduplicates native project context in grouped and subtitled rows and clamps fallback project names', () => {
  const makeNode = (tag, { className = '', attrs = {}, textContent = '' } = {}) => {
    const map = new Map(Object.entries(attrs));
    const children = [];
    const el = {
      tagName: tag.toUpperCase(),
      className,
      textContent,
      parentElement: null,
      children,
      append(...items) {
        for (const item of items) {
          item.parentElement = this;
          children.push(item);
        }
      },
      remove() {
        if (!this.parentElement) return;
        const idx = this.parentElement.children.indexOf(this);
        if (idx >= 0) this.parentElement.children.splice(idx, 1);
        this.parentElement = null;
      },
      getAttribute: k => map.has(k) ? map.get(k) : null,
      setAttribute: (k, v) => map.set(k, String(v)),
      removeAttribute: k => map.delete(k),
      hasAttribute: k => map.has(k),
      contains(target) {
        for (let cur = target; cur; cur = cur.parentElement) if (cur === this) return true;
        return false;
      },
      matches(sel) {
        return sel.split(',').some(raw => {
          const s = raw.trim();
          if (s === '[data-testid="conversation-row-sidebar"][data-cascade-id]') return this.getAttribute('data-testid') === 'conversation-row-sidebar' && this.hasAttribute('data-cascade-id');
          if (s === '[data-testid="inline-edit-input"]') return this.getAttribute('data-testid') === 'inline-edit-input';
          if (s === 'span.truncate') return this.tagName === 'SPAN' && this.className.split(/\s+/).includes('truncate');
          if (s === '.text-muted-foreground') return this.className.split(/\s+/).includes('text-muted-foreground');
          if (s === '[data-agy-powertools-root]') return this.hasAttribute('data-agy-powertools-root');
          if (s === '[data-testid="subagent-node"]') return this.getAttribute('data-testid') === 'subagent-node';
          if (s === '[data-agy-sidebar-title-prefix]') return this.hasAttribute('data-agy-sidebar-title-prefix');
          return false;
        });
      },
      closest(sel) {
        for (let cur = this; cur; cur = cur.parentElement) if (cur.matches(sel)) return cur;
        return null;
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = node => {
          for (const ch of node.children) {
            if (ch.matches(sel)) out.push(ch);
            walk(ch);
          }
        };
        walk(this);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    };
    return el;
  };

  const root = makeNode('div');
  // 1. Grouped row via pl-[30px] indentation class -> date only
  const groupedClassRow = makeNode('div', {
    className: 'agy-sidebar-row pl-[30px] flex items-center',
    attrs: { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'r-grouped-class' }
  });
  const groupedClassTitle = makeNode('span', { className: 'truncate', textContent: 'Fix build' });
  groupedClassRow.append(groupedClassTitle);

  // 2. Grouped row via React fiber groupBy: 'project' (4 fibers up) -> date only
  const groupedFiberRow = makeNode('div', {
    className: 'agy-sidebar-row flex items-center',
    attrs: { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'r-grouped-fiber' }
  });
  const groupedFiberTitle = makeNode('span', { className: 'truncate', textContent: 'Review PR' });
  groupedFiberRow.append(groupedFiberTitle);

  // 3. Ungrouped row with native .text-muted-foreground subtitle -> date only
  const subtitledRow = makeNode('div', {
    className: 'agy-sidebar-row flex items-center',
    attrs: { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'r-subtitled' }
  });
  const subtitledTitle = makeNode('span', { className: 'truncate', textContent: 'Investigate crash' });
  const nativeSubtitle = makeNode('div', { className: 'text-muted-foreground text-xs' });
  nativeSubtitle.append(makeNode('span', { className: 'truncate', textContent: 'agy-powertools' }));
  subtitledRow.append(subtitledTitle, nativeSubtitle);

  // 4. Ungrouped row with NO native subtitle -> date + project (no fullwidth bar, no middle dot)
  const ungroupedRow = makeNode('div', {
    className: 'agy-sidebar-row flex items-center',
    attrs: { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'r-ungrouped' }
  });
  const ungroupedTitle = makeNode('span', { className: 'truncate', textContent: 'Write changelog' });
  // Powertools-owned / subagent muted elements and empty icons must NOT count as a native subtitle
  const ptMuted = makeNode('span', { className: 'text-muted-foreground', attrs: { 'data-agy-powertools-root': 'badge' }, textContent: 'PT' });
  const subNode = makeNode('div', { attrs: { 'data-testid': 'subagent-node' } });
  subNode.append(makeNode('span', { className: 'text-muted-foreground', textContent: 'Subagent' }));
  const emptyMuted = makeNode('span', { className: 'text-muted-foreground', textContent: '   ' });
  ungroupedRow.append(ungroupedTitle, ptMuted, subNode, emptyMuted);

  // 5. Ungrouped row with very long project name -> clamped to 16 chars + ellipsis
  const longProjRow = makeNode('div', {
    className: 'agy-sidebar-row flex items-center',
    attrs: { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'r-long-proj' }
  });
  const longProjTitle = makeNode('span', { className: 'truncate', textContent: 'Refactor parser' });
  longProjRow.append(longProjTitle);

  // 6. Ungrouped row with empty project -> date only
  const noProjRow = makeNode('div', {
    className: 'agy-sidebar-row flex items-center',
    attrs: { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': 'r-no-proj' }
  });
  const noProjTitle = makeNode('span', { className: 'truncate', textContent: 'Quick scratch' });
  noProjRow.append(noProjTitle);

  root.append(groupedClassRow, groupedFiberRow, subtitledRow, ungroupedRow, longProjRow, noProjRow);
  const document = {
    querySelectorAll: sel => root.querySelectorAll(sel),
    querySelector: sel => root.querySelector(sel)
  };
  const fiberMap = new Map([
    [groupedFiberRow, { return: { return: { return: { return: { memoizedProps: { groupBy: 'project' } } } } } }],
    [ungroupedRow, { memoizedProps: { groupBy: 'none' } }]
  ]);
  const entries = new Map([
    ['r-grouped-class', { date: '12-01', project: 'CoreApp' }],
    ['r-grouped-fiber', { date: '12-01', project: 'CoreApp' }],
    ['r-subtitled', { date: '12-01', project: 'agy-powertools' }],
    ['r-ungrouped', { date: '12-01', project: 'Powertools' }],
    ['r-long-proj', { date: '12-01', project: 'super-long-workspace-project-name' }],
    ['r-no-proj', { date: '12-01', project: '' }]
  ]);

  const context = vm.createContext({ document, setTimeout, clearTimeout });
  vm.runInContext(monitorSrc, context);
  const monitor = context.__agySidebarMonitor({
    document,
    options: () => ({ enabled: true, sidebarTitleContext: true, sidebarRunningBeam: false, sidebarRunningGroup: false }),
    adapter: {
      fiber: el => fiberMap.get(el) || null,
      sidebarTitlePrefixes: ids => new Map([...ids].filter(id => entries.has(id)).map(id => [id, entries.get(id)]))
    }
  });

  const attr = 'data-agy-sidebar-title-prefix';
  monitor.sync();
  assert.equal(groupedClassTitle.getAttribute(attr), '12-01');
  assert.equal(groupedFiberTitle.getAttribute(attr), '12-01');
  assert.equal(subtitledTitle.getAttribute(attr), '12-01');
  assert.equal(ungroupedTitle.getAttribute(attr), '12-01 Powertools');
  assert.equal(longProjTitle.getAttribute(attr), '12-01 super-long-works\u2026');
  assert.equal(noProjTitle.getAttribute(attr), '12-01');

  for (const el of [groupedClassTitle, groupedFiberTitle, subtitledTitle, ungroupedTitle, longProjTitle, noProjTitle]) {
    const val = el.getAttribute(attr) || '';
    assert.equal(val.includes('｜'), false, 'prefix must never include fullwidth bar');
    assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(val), false, 'prefix must never include forbidden middle dot');
  }

  // Removing native subtitle dynamically causes project name fallback to appear on next sync
  nativeSubtitle.remove();
  monitor.sync();
  assert.equal(subtitledTitle.getAttribute(attr), '12-01 agy-powertools');

  // Switching fiber groupBy from 'project' to 'none' switches from date-only to date + project
  fiberMap.set(groupedFiberRow, { memoizedProps: { groupBy: 'none' } });
  monitor.sync();
  assert.equal(groupedFiberTitle.getAttribute(attr), '12-01 CoreApp');

  // Switching fiber groupBy to 'repo' or 'location' hides project name again
  fiberMap.set(groupedFiberRow, { return: { memoizedProps: { groupBy: 'repo' } } });
  monitor.sync();
  assert.equal(groupedFiberTitle.getAttribute(attr), '12-01');
  fiberMap.set(groupedFiberRow, { return: { memoizedProps: { groupBy: 'location' } } });
  monitor.sync();
  assert.equal(groupedFiberTitle.getAttribute(attr), '12-01');

  monitor.dispose();
  assert.equal(ungroupedTitle.hasAttribute(attr), false);
});

test('sidebar title context subscribes to Redux store even when beam and running group are OFF', () => {
  const attrs = new Map();
  const label = {
    textContent: 'Initial title',
    getAttribute: k => attrs.has(k) ? attrs.get(k) : null,
    setAttribute: (k, v) => attrs.set(k, String(v)),
    removeAttribute: k => attrs.delete(k)
  };
  const row = {
    getAttribute: k => k === 'data-cascade-id' ? 'c-async' : null,
    querySelector: sel => sel === 'span.truncate' ? label : null
  };
  const document = {
    querySelectorAll: sel => sel === '[data-testid="conversation-row-sidebar"][data-cascade-id]' ? [row] : []
  };
  let storeListener = null;
  let unsubCount = 0;
  let scheduledFn = null;
  const context = vm.createContext({
    document,
    setTimeout: fn => { scheduledFn = fn; return 1; },
    clearTimeout: () => { scheduledFn = null; }
  });
  vm.runInContext(monitorSrc, context);

  let opts = { enabled: true, sidebarTitleContext: true, sidebarRunningBeam: false, sidebarRunningGroup: false };
  let hydrated = false;
  let renamedPrefix = { date: '12-01', project: 'Alpha' };
  const monitor = context.__agySidebarMonitor({
    document,
    options: () => opts,
    adapter: {
      subscribeStore: fn => {
        storeListener = fn;
        return () => { unsubCount++; storeListener = null; };
      },
      sidebarTitlePrefixes: ids => {
        if (!hydrated) return new Map();
        return new Map([...ids].map(id => [id, renamedPrefix]));
      }
    }
  });

  // Initial sync before async store hydration: subscribed to store even though beam & group are false!
  monitor.sync();
  assert.equal(typeof storeListener, 'function', 'store subscription must attach for sidebarTitleContext alone');
  assert.equal(attrs.has('data-agy-sidebar-title-prefix'), false);

  // Store hydrates asynchronously -> listener schedules sync -> prefix appears immediately
  hydrated = true;
  storeListener();
  assert.equal(typeof scheduledFn, 'function');
  scheduledFn();
  assert.equal(attrs.get('data-agy-sidebar-title-prefix'), '12-01 Alpha');

  // Background title translate / project update changes prefix via store update
  renamedPrefix = { date: '12-01', project: 'Beta' };
  storeListener();
  scheduledFn();
  assert.equal(attrs.get('data-agy-sidebar-title-prefix'), '12-01 Beta');

  // Enabling and then disabling beam must NOT drop store subscription while sidebarTitleContext stays ON
  opts = { enabled: true, sidebarTitleContext: true, sidebarRunningBeam: true, sidebarRunningGroup: false };
  monitor.sync();
  opts = { enabled: true, sidebarTitleContext: true, sidebarRunningBeam: false, sidebarRunningGroup: false };
  monitor.sync();
  assert.equal(typeof storeListener, 'function', 'store subscription must remain active while sidebarTitleContext is ON');

  // Turning sidebarTitleContext OFF unsubscribes from store and removes prefix
  opts = { enabled: true, sidebarTitleContext: false, sidebarRunningBeam: false, sidebarRunningGroup: false };
  monitor.sync();
  assert.equal(unsubCount, 1);
  assert.equal(storeListener, null);
  assert.equal(attrs.has('data-agy-sidebar-title-prefix'), false);
  monitor.dispose();
});

function createMiniDom() {
  const makeEl = (tagName = 'DIV', props = {}) => {
    const attrs = new Map();
    const styles = new Map();
    const children = [];
    let hovered = props.hovered !== undefined ? Boolean(props.hovered) : true;
    const el = {
      tagName: tagName.toUpperCase(),
      className: props.className || '',
      textContent: props.textContent || '',
      dataset: {},
      setHovered(v) { hovered = Boolean(v); },
      style: {
        setProperty(k, v) { styles.set(k, String(v)); },
        removeProperty(k) { styles.delete(k); },
        getPropertyValue(k) { return styles.get(k) || ''; }
      },
      children,
      parentElement: null,
      isConnected: true,
      get firstChild() { return children[0] || null; },
      get nextSibling() {
        if (!this.parentElement) return null;
        const idx = this.parentElement.children.indexOf(this);
        return idx >= 0 ? (this.parentElement.children[idx + 1] || null) : null;
      },
      setAttribute(name, value) {
        attrs.set(name, String(value));
        if (name.startsWith('data-')) {
          const key = name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          this.dataset[key] = String(value);
        }
      },
      getAttribute(name) { return attrs.has(name) ? attrs.get(name) : null; },
      removeAttribute(name) {
        attrs.delete(name);
        if (name.startsWith('data-')) {
          const key = name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          delete this.dataset[key];
        }
      },
      hasAttribute(name) { return attrs.has(name); },
      toggleAttribute(name, force) {
        const next = force === undefined ? !attrs.has(name) : Boolean(force);
        if (next) this.setAttribute(name, '');
        else this.removeAttribute(name);
        return next;
      },
      append(child) {
        if (!child) return;
        child.parentElement = this;
        child.isConnected = true;
        children.push(child);
      },
      insertBefore(child, before) {
        if (!child) return;
        if (child.parentElement) child.remove();
        child.parentElement = this;
        child.isConnected = true;
        const idx = before ? children.indexOf(before) : -1;
        if (idx >= 0) children.splice(idx, 0, child);
        else children.push(child);
      },
      remove() {
        if (this.parentElement) {
          const idx = this.parentElement.children.indexOf(this);
          if (idx >= 0) this.parentElement.children.splice(idx, 1);
          this.parentElement = null;
        }
        this.isConnected = false;
      },
      getBoundingClientRect() { return props.rect || { width: 16, height: 16 }; },
      contains(target) {
        for (let cur = target; cur; cur = cur.parentElement) {
          if (cur === this) return true;
        }
        return false;
      },
      addEventListener() {},
      removeEventListener() {},
      matches(sel) {
        return sel.split(',').some(part => {
          const s = part.trim();
          if (!s) return false;
          if (s === '*') return true;
          if (s === ':hover') return hovered;
          if (s === '.agy-sidebar-row') return this.className.split(/\s+/).includes('agy-sidebar-row');
          if (s === '.agy-sidebar-row[data-agy-sb-running="true"]') return this.className.split(/\s+/).includes('agy-sidebar-row') && (this.dataset.agySbRunning === 'true' || this.getAttribute('data-agy-sb-running') === 'true');
          if (s === '.pt-run-item') return this.className.split(/\s+/).includes('pt-run-item');
          if (s === '.pt-run-hover-card') return this.className.split(/\s+/).includes('pt-run-hover-card');
          if (s === '.react-tooltip') return this.className.split(/\s+/).includes('react-tooltip');
          if (s === 'button') return this.tagName === 'BUTTON';
          if (s === '[role="button"]') return this.getAttribute('role') === 'button';
          if (s === '[role="tooltip"]') return this.getAttribute('role') === 'tooltip';
          if (s === '[data-testid="agy-sidebar-hover-card"]') return this.getAttribute('data-testid') === 'agy-sidebar-hover-card';
          if (s === '[data-testid="subagent-node"]') return this.getAttribute('data-testid') === 'subagent-node';
          if (s === '[data-radix-popper-content-wrapper]') return this.hasAttribute('data-radix-popper-content-wrapper');
          if (s === '[data-floating-ui-portal]') return this.hasAttribute('data-floating-ui-portal');
          if (s === '[data-base-ui-portal]') return this.hasAttribute('data-base-ui-portal');
          if (s === 'a[href]' || s === 'a[href^="/c/"]' || s === 'a[href="/customizations"]') {
            const href = this.getAttribute('href') || '';
            if (s === 'a[href="/customizations"]') return this.tagName === 'A' && href === '/customizations';
            return this.tagName === 'A' && (s === 'a[href]' ? Boolean(href) : href.startsWith('/c/'));
          }
          if (s === '[data-agy-powertools-root]') return Boolean(this.dataset.agyPowertoolsRoot || this.hasAttribute('data-agy-powertools-root'));
          if (s === '[data-agy-powertools-root="sidebar-beam"]') return this.dataset.agyPowertoolsRoot === 'sidebar-beam' || this.getAttribute('data-agy-powertools-root') === 'sidebar-beam';
          if (s === '[data-agy-sb-native-spinner]' || s === '[data-agy-sb-native-spinner="true"]') return this.dataset.agySbNativeSpinner === 'true' || this.getAttribute('data-agy-sb-native-spinner') === 'true';
          if (s === '[data-agy-sb-subtask-active]' || s === '[data-agy-sb-subtask-active="true"]') return this.dataset.agySbSubtaskActive === 'true' || this.getAttribute('data-agy-sb-subtask-active') === 'true';
          if (s === 'circle' || s === 'rect' || s === 'ellipse') return this.tagName === s.toUpperCase();
          return false;
        });
      },
      closest(sel) {
        for (let cur = this; cur; cur = cur.parentElement) {
          if (cur.matches(sel)) return cur;
        }
        return null;
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = node => {
          for (const child of node.children) {
            if (child.matches(sel)) out.push(child);
            walk(child);
          }
        };
        walk(this);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    };
    if (props.attrs) {
      for (const [k, v] of Object.entries(props.attrs)) el.setAttribute(k, v);
    }
    return el;
  };

  const head = makeEl('HEAD');
  const body = makeEl('BODY');
  const documentElement = makeEl('HTML');
  documentElement.append(head);
  documentElement.append(body);
  const document = {
    readyState: 'complete',
    head,
    body,
    documentElement,
    createElementNS: (_,tag) => makeEl(tag),
    createElement: tag => makeEl(tag),
    getElementById: id => documentElement.querySelectorAll('*').find(el => el.getAttribute('id') === id) || null,
    querySelectorAll: sel => documentElement.querySelectorAll(sel),
    querySelector: sel => documentElement.querySelector(sel),
    addEventListener() {},
    removeEventListener() {}
  };
  return { document, makeEl, head, body, documentElement };
}

function collectNodes(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    for (const item of node) collectNodes(item, out);
    return out;
  }
  out.push(node);
  if (Array.isArray(node.children)) collectNodes(node.children, out);
  if (node.props?.children) collectNodes(node.props.children, out);
  return out;
}

function collectText(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (!node || typeof node !== 'object') return '';
  if (Array.isArray(node)) return node.map(collectText).join('');
  return collectText(node.children || node.props?.children || '');
}

test('native-client runningConversations aggregates active top-level chats, subagent counts, waiting priority, and store subscriptions', () => {
  const summaries = {
    'chat-run': {
      status: 4, // CASCADE_RUN_STATUS_BUSY (must stay 'running', not misclassified as 'waiting')
      summary: 'IO监控页面菜单调整',
      stepCount: 14,
      lastModifiedTime: { seconds: 200 },
      trajectoryMetadata: { projectId: 'proj-a', workspaces: [{ absoluteUri: 'file:///F:/Work/PLCApp' }] }
    },
    'chat-wait': {
      status: 2,
      waitingSteps: [{ stepIndex: 7 }],
      annotations: { title: 'Excel Alarm Code Data Processing' },
      stepCount: 8,
      lastModifiedTime: { seconds: 150 },
      trajectoryMetadata: { projectId: 'proj-b' }
    },
    'chat-sub-host': {
      status: 1,
      notFullyIdle: true,
      summary: '后台多子任务汇总',
      stepCount: 5,
      lastModifiedTime: { seconds: 180 },
      trajectoryMetadata: { projectId: 'proj-a' }
    },
    'sub-1': {
      status: 2,
      parentConversationId: 'chat-sub-host',
      nestingDepth: 1,
      trajectoryMetadata: { subagentSpec: { role: 'Verifier' } }
    },
    'sub-2': {
      status: 4,
      parentConversationId: 'sub-1',
      nestingDepth: 2,
      trajectoryMetadata: { rootConversationId: 'chat-sub-host', subagentSpec: { role: 'Nested' } }
    },
    'chat-idle': {
      status: 1,
      notFullyIdle: false,
      summary: '已完成会话',
      lastModifiedTime: { seconds: 300 }
    },
    'chat-archived': {
      status: 2,
      annotations: { archived: true, title: '已归档' }
    },
    'chat-killed': {
      status: 2,
      killed: true,
      summary: '已终止'
    }
  };
  let listener = null;
  let unsubscribed = false;
  const reduxStore = {
    getState: () => ({
      trajectorySummaries: { summaries },
      projects: { projects: { 'proj-a': { name: 'PLC-HMI' }, 'proj-b': { name: 'AlarmTools' } } }
    }),
    dispatch() {},
    subscribe(fn) {
      listener = fn;
      return () => { unsubscribed = true; listener = null; };
    }
  };
  const element = { '__reactFiber$fixture': { tag: 10, type: {}, memoizedProps: { value: { store: reduxStore } }, return: null } };
  const context = vm.createContext({
    document: { querySelector: () => element, querySelectorAll: () => [] },
    location: { pathname: '/c/chat-run' }
  });
  vm.runInContext(clientSrc, context);

  const items = JSON.parse(JSON.stringify(context.__agyNativeAdapter.runningConversations()));
  assert.equal(items.length, 3);
  // Waiting conversations are prioritized first
  assert.equal(items[0].id, 'chat-wait');
  assert.equal(items[0].status, 'waiting');
  assert.equal(items[0].projectName, 'AlarmTools');
  // Then sorted by updatedAtMs descending
  assert.equal(items[1].id, 'chat-run');
  assert.equal(items[1].status, 'running');
  assert.equal(items[1].projectName, 'PLC-HMI');
  assert.equal(items[1].isCurrent, true);
  assert.equal(items[1].stepCount, 14);
  assert.equal(items[2].id, 'chat-sub-host');
  assert.equal(items[2].activeSubagents, 2);

  let notified = 0;
  const unsub = context.__agyNativeAdapter.subscribeStore(() => { notified++; });
  assert.equal(typeof listener, 'function');
  listener();
  assert.equal(notified, 1);
  unsub();
  assert.equal(unsubscribed, true);
});

function createBackgroundSideQuestionFixture(probeService, {
  sideQuestionProps = { isSideQuestion: true, parentCascadeId: 'chat-a' },
  sideQuestionDom = false
} = {}) {
  const { document } = createMiniDom();
  const location = { pathname: '/c/chat-a' };
  const summaries = {
    'chat-a': { status: 1, summary: 'Conversation A' },
    'chat-b': { status: 1, summary: 'Conversation B' }
  };
  const state = { trajectorySummaries: { summaries } };
  const reduxSubscribers = new Set();
  const reduxStore = {
    getState: () => state,
    dispatch() { assert.fail('Probe updates must not dispatch Redux actions'); },
    subscribe(listener) {
      reduxSubscribers.add(listener);
      return () => reduxSubscribers.delete(listener);
    }
  };
  const providerFiber = { tag: 10, memoizedProps: { value: { store: reduxStore } } };
  if (probeService) {
    providerFiber.return = { tag: 10, memoizedProps: { value: { forkConversation() {}, ...probeService } } };
  }
  const mainInput = { '__reactFiber$root': providerFiber };
  let snapshot = { conversationId: 'sq-1', status: 2 };
  const agentStateProvider = {
    getState() {
      if (!snapshot) throw new Error('Provider disposed');
      return snapshot;
    }
  };
  const sideInput = {
    closest: selector => sideQuestionDom && selector === '[data-testid="side-question-tab-conversation"]' ? {} : null,
    '__reactFiber$sq': {
      memoizedProps: { conversationId: 'sq-1', ...sideQuestionProps },
      return: {
        tag: 10,
        memoizedProps: {
          value: {
            getAgentStates() {},
            peek: id => id === 'sq-1' ? agentStateProvider : null
          }
        },
        return: providerFiber
      }
    }
  };
  const siblingInput = {
    '__reactFiber$sq2': {
      memoizedProps: { isSideQuestion: true, conversationId: 'sq-2', parentCascadeId: 'chat-a', agentStateProvider },
      return: providerFiber
    }
  };
  let focusedSideInput = sideInput;
  const querySelector = document.querySelector;
  document.querySelector = selector => selector.includes('Message input') ? mainInput : querySelector(selector);
  const querySelectorAll = document.querySelectorAll;
  document.querySelectorAll = selector => selector.includes('agent-input-box')
    ? [mainInput, ...(location.pathname === '/c/chat-a' ? [focusedSideInput] : [])]
    : querySelectorAll(selector);
  let now = 10000;
  let timerId = 0;
  const timers = new Map();
  let subscribeToMonitor;
  const context = vm.createContext({
    document,
    location,
    Date: class extends Date { static now() { return now; } },
    setTimeout: callback => { timers.set(++timerId, callback); return timerId; },
    clearTimeout: id => timers.delete(id),
    React: {
      createElement: (type, props, ...children) => ({ type, props, children }),
      useSyncExternalStore(subscribe, getSnapshot) {
        subscribeToMonitor = subscribe;
        return getSnapshot();
      }
    }
  });
  vm.runInContext(clientSrc, context);
  vm.runInContext(monitorSrc, context);
  const adapter = context.__agyNativeAdapter;
  const monitor = context.__agySidebarMonitor({
    document,
    adapter,
    options: () => ({ enabled: true, sidebarRunningGroup: true }),
    currentId: () => location.pathname.split('/').at(-1)
  });
  monitor.sync(true);
  return {
    adapter, monitor, state, summaries, timers,
    setProviderStatus(status) { snapshot = status == null ? null : { conversationId: 'sq-1', status }; },
    focusIdleSibling(conversationId = 'sq-2') {
      focusedSideInput = siblingInput;
      snapshot = { conversationId, status: 1 };
    },
    switchTo(id) { location.pathname = `/c/${id}`; },
    advance(ms) { now += ms; },
    notifyRedux() { for (const listener of reduxSubscribers) listener(); },
    watchGroup(listener) { return subscribeToMonitor(listener); },
    flushTimers() {
      for (const [id, callback] of timers) {
        timers.delete(id);
        callback();
      }
    }
  };
}

function assertSideQuestionVisible({ adapter, monitor }, isCurrent, status = 'running') {
  const items = adapter.runningConversations();
  assert.deepEqual(Array.from(items, item => item.id), ['chat-a']);
  assert.equal(items[0].activeSubagents, 1);
  assert.equal(items[0].isCurrent, isCurrent);
  assert.equal(items[0].status, status);
  assert.deepEqual([...adapter.runningConversationIds()].sort(), ['chat-a', 'sq-1']);
  assert.deepEqual(Array.from(adapter.subagents('chat-a'), sub => [sub.id, sub.parentId]), [['sq-1', 'chat-a']]);
  const nodes = collectNodes(monitor.RunningGroup());
  const rows = nodes.filter(node => node.props?.['data-testid'] === 'agy-sidebar-running-item');
  assert.deepEqual(rows.map(row => row.props['data-conversation-id']), ['chat-a']);
  assert.equal(rows[0].props['data-status'], status);
  const badge = status === 'running' ? 'subagents' : status;
  assert.ok(nodes.some(node => node.props?.['data-testid'] === `agy-run-badge-${badge}`));
}

function assertSideQuestionPruned({ adapter, monitor }) {
  assert.equal(adapter.runningConversations().length, 0);
  assert.equal(adapter.runningConversationIds().length, 0);
  assert.equal(adapter.subagents('chat-a').filter(sub => sub.status === 'running' || sub.status === 'stopping').length, 0);
  assert.equal(monitor.RunningGroup(), null);
}

test('Issue #272: side-question composers stay tracked after focusing an idle sibling tab', async t => {
  for (const [label, sideQuestionProps, sideQuestionDom] of [
    ['DOM marker', { parentConversationId: 'chat-a' }, true],
    ['fiber parentCascadeId', { parentCascadeId: 'chat-a' }, false],
    ['fiber baseTrajectoryIdentifier', { value: { baseTrajectoryIdentifier: { identifier: { value: 'chat-a' } } } }, false]
  ]) {
    await t.test(label, () => {
      const fixture = createBackgroundSideQuestionFixture(undefined, { sideQuestionProps, sideQuestionDom });
      assertSideQuestionVisible(fixture, true);
      fixture.focusIdleSibling();
      assertSideQuestionVisible(fixture, true);
    });
  }
});

test('Issue #272: an idle shared provider without a conversation ID keeps the background question tracked', () => {
  const fixture = createBackgroundSideQuestionFixture();
  fixture.focusIdleSibling('');
  assertSideQuestionVisible(fixture, true);
  fixture.setProviderStatus(1);
  assertSideQuestionPruned(fixture);
});

test('Issue #252: unlinked Redux summary keeps the background /btw under its parent until idle', () => {
  const fixture = createBackgroundSideQuestionFixture();
  fixture.summaries['sq-1'] = { status: 2 };
  assertSideQuestionVisible(fixture, true);
  fixture.switchTo('chat-b');
  assertSideQuestionVisible(fixture, false);
  fixture.summaries['sq-1'] = { status: 4, waitingSteps: [{ stepIndex: 3 }] };
  assertSideQuestionVisible(fixture, false, 'waiting');
  fixture.summaries['sq-1'] = { status: 1, terminationReason: 2 };
  fixture.notifyRedux();
  fixture.flushTimers();
  assertSideQuestionPruned(fixture);
  delete fixture.summaries['sq-1'];
  assertSideQuestionPruned(fixture);
});

test('Issue #252: detached provider and Redux side-question history can each end a background /btw', async t => {
  await t.test('provider becomes idle', () => {
    const fixture = createBackgroundSideQuestionFixture();
    fixture.switchTo('chat-b');
    assertSideQuestionVisible(fixture, false);
    fixture.setProviderStatus(1);
    assertSideQuestionPruned(fixture);
    fixture.setProviderStatus(2);
    assertSideQuestionPruned(fixture);
  });
  await t.test('Redux history records an error for the detached question', () => {
    const fixture = createBackgroundSideQuestionFixture();
    fixture.switchTo('chat-b');
    fixture.state.sideQuestion = {
      states: { 'chat-a': { cascadeId: 'sq-other', history: [null, { cascadeId: 'sq-1', status: 3 }] } }
    };
    assertSideQuestionVisible(fixture, false, 'stopping');
    fixture.state.sideQuestion.states['chat-a'].history[1] = { cascadeId: 'sq-1', error: 'Side question failed' };
    assertSideQuestionPruned(fixture);
  });
});

test('Issue #252: throttled native probes keep detached /btw visible and refresh RunningGroup when it finishes', async () => {
  const requests = [];
  const fixture = createBackgroundSideQuestionFixture({
    getCascadeTrajectory({ cascadeId }) {
      return new Promise(resolve => requests.push({ cascadeId, resolve }));
    }
  });
  assertSideQuestionVisible(fixture, true);
  fixture.switchTo('chat-b');
  fixture.setProviderStatus(null);
  assertSideQuestionVisible(fixture, false);
  await new Promise(setImmediate);
  assert.deepEqual(requests.map(request => request.cascadeId), ['sq-1']);
  requests[0].resolve({ trajectory: { steps: [] }, status: 2 });
  await new Promise(setImmediate);
  fixture.advance(3999);
  assertSideQuestionVisible(fixture, false);
  await new Promise(setImmediate);
  assert.equal(requests.length, 1);

  let revisions = 0;
  const unwatch = fixture.watchGroup(() => { revisions++; });
  fixture.advance(1);
  assertSideQuestionVisible(fixture, false);
  await new Promise(setImmediate);
  assert.equal(requests.length, 2);
  requests[1].resolve({ trajectory: { steps: [] }, status: 1 });
  await new Promise(setImmediate);
  assert.equal(fixture.timers.size, 1);
  fixture.flushTimers();
  assert.equal(revisions, 1);
  assertSideQuestionPruned(fixture);
  unwatch();
});

test('Issue #252: a frozen provider expires without a probe service', () => {
  const fixture = createBackgroundSideQuestionFixture();
  fixture.switchTo('chat-b');
  fixture.advance(59999);
  assertSideQuestionVisible(fixture, false);
  fixture.advance(1);
  assertSideQuestionPruned(fixture);
});

test('Issue #252: an idle mounted /btw is cleared before switching from its parent', () => {
  const fixture = createBackgroundSideQuestionFixture();
  assertSideQuestionVisible(fixture, true);
  fixture.setProviderStatus(1);
  assertSideQuestionPruned(fixture);
  fixture.switchTo('chat-b');
  fixture.setProviderStatus(2);
  assertSideQuestionPruned(fixture);
});

test('Issue #252: subagents recognize both side-question parent fields without a mounted composer', () => {
  const fixture = createBackgroundSideQuestionFixture();
  fixture.setProviderStatus(1);
  fixture.switchTo('chat-b');
  fixture.summaries['sq-1'] = { status: 1 };
  fixture.summaries['parent-id'] = { status: 2, trajectoryMetadata: { parentCascadeId: 'chat-a' } };
  fixture.summaries['base-id'] = { status: 3, baseTrajectoryIdentifier: { identifier: { case: 'cascadeId', value: 'chat-a' } } };
  const subs = fixture.adapter.subagents('chat-a');
  assert.deepEqual(Array.from(subs, ({ id, parentId, status }) => [id, parentId, status]), [
    ['base-id', 'chat-a', 'stopping'],
    ['parent-id', 'chat-a', 'running']
  ]);
  assert.deepEqual([...fixture.adapter.runningConversationIds()].sort(), ['base-id', 'chat-a', 'parent-id']);
});

test('Issue #252: a stale probe cannot clear a remounted /btw or restore tracking after dispose', async () => {
  const requests = [];
  const fixture = createBackgroundSideQuestionFixture({
    getCascadeTrajectorySummary: () => new Promise(resolve => requests.push(resolve))
  });
  fixture.switchTo('chat-b');
  assertSideQuestionVisible(fixture, false);
  await new Promise(setImmediate);
  assert.equal(requests.length, 1);
  fixture.switchTo('chat-a');
  assertSideQuestionVisible(fixture, true);
  requests[0]({ summary: { status: 1 } });
  await new Promise(setImmediate);
  assert.equal(fixture.timers.size, 0);
  fixture.switchTo('chat-b');
  assertSideQuestionVisible(fixture, false);
  await new Promise(setImmediate);
  assert.equal(requests.length, 1);
  fixture.advance(4000);
  assertSideQuestionVisible(fixture, false);
  await new Promise(setImmediate);
  assert.equal(requests.length, 2);
  fixture.adapter.dispose();
  requests[1]({ summary: { status: 3 } });
  await new Promise(setImmediate);
  assert.equal(fixture.timers.size, 0);
  assertSideQuestionPruned(fixture);
  fixture.switchTo('chat-a');
  assertSideQuestionPruned(fixture);
  fixture.monitor.dispose();
});

test('sidebar monitor decorates running rows with flowing beam, hides only 4-dot spinner without touching More options, and cleans up on dispose', () => {
  const { document, makeEl, body, documentElement } = createMiniDom();
  const makeSidebarRow = (cid, title, spinnerType) => {
    const row = makeEl('DIV', { className: 'agy-sidebar-row flex items-center' });
    const link = makeEl('A', { attrs: { href: `/c/${cid}` } });
    const titleSpan = makeEl('SPAN', { textContent: title });
    link.append(titleSpan);
    if (spinnerType === 'svg') {
      const svg = makeEl('SVG', { rect: { width: 16, height: 16 } });
      for (let i = 0; i < 4; i++) svg.append(makeEl('CIRCLE'));
      link.append(svg);
    } else if (spinnerType === 'grid') {
      const grid = makeEl('SPAN', { rect: { width: 14, height: 14 } });
      for (let i = 0; i < 4; i++) grid.append(makeEl('SPAN'));
      link.append(grid);
    }
    const moreBtn = makeEl('BUTTON', { attrs: { 'aria-label': 'More options' } });
    const moreIcon = makeEl('SVG', { rect: { width: 16, height: 16 } });
    for (let i = 0; i < 4; i++) moreIcon.append(makeEl('CIRCLE'));
    moreBtn.append(moreIcon);
    row.append(link);
    row.append(moreBtn);
    body.append(row);
    return { row, moreBtn, moreIcon };
  };

  const rowRun = makeSidebarRow('c-run', 'IO监控页面菜单调整', 'svg');
  const rowWait = makeSidebarRow('c-wait', 'Excel Alarm Code', 'grid');
  const rowIdle = makeSidebarRow('c-idle', '已完成会话', 'svg');

  let runningList = [
    { id: 'c-wait', title: 'Excel Alarm Code', projectId: 'p2', projectName: 'Alarm', status: 'waiting', activeSubagents: 0, stepCount: 6 },
    { id: 'c-run', title: 'IO监控页面菜单调整', projectId: 'p1', projectName: 'PLC', status: 'running', activeSubagents: 1, stepCount: 12 }
  ];
  let opts = {
    enabled: true,
    language: 'zh-CN',
    sidebarRunningBeam: true,
    sidebarRunningBeamPalette: 'aurora',
    sidebarHideNativeSpinner: true,
    sidebarRunningGroup: true
  };
  let preview = false;
  const navigated = [];

  let stateSlot = false;
  const context = vm.createContext({
    document,
    setTimeout,
    clearTimeout,
    React: {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useSyncExternalStore: (_, getSnap) => getSnap(),
      useState: init => [stateSlot, next => { stateSlot = typeof next === 'function' ? next(stateSlot) : next; }]
    }
  });
  vm.runInContext(monitorSrc, context);

  const css = context.__agySidebarMonitorHelpers.buildStylesheet();
  assert.match(css, /@keyframes agy-sb-sweep/);
  assert.match(css, /translate3d\(104%,0,0\)/);
  assert.match(css, /animation:agy-sb-sweep calc\(2\.8s \/ var\(--agy-sb-beam-speed,1\)\) linear infinite/);
  assert.match(css, /\.agy-sb-fade\{/);
  assert.match(css, /mask-image:linear-gradient\(90deg,transparent 0%/);
  assert.match(css, /\.agy-sb-beam-border\{[^}]*background:transparent;/);
  assert.match(css, /\.agy-sb-beam-layer\{[^}]*pointer-events:none;[^}]*z-index:20/);
  assert.match(css, /\.agy-sb-plume\{[^}]*opacity:\.32\}/);
  assert.match(css, /\.pt-run-group \.agy-sb-plume\{opacity:\.29\}/);
  assert.match(css, /agy-sb-edge/);
  assert.match(css, /var\(--agy-stop-5\)/);
  assert.match(css, /data-agy-sb-palette="gemini"\][^{]*\{[^}]*#FA8C33[^}]*#34A853/);
  assert.match(css, /data-agy-sb-palette="colorful"\][^{]*\{[^}]*#FA9E38/);
  assert.match(css, /data-agy-sb-palette="quota"\]\[data-agy-sb-quota-tone="warning"\]/);
  assert.match(css, /data-agy-sb-palette="quota"\]\[data-agy-sb-quota-tone="critical"\]/);
  assert.match(css, /\.pt-run-list\{[^}]*padding:1px 0 2px;/);
  assert.match(css, /\.pt-run-item\{[^}]*padding:6px 8px;/);
  // Must NEVER override position on native sidebar children (breaks Antigravity's absolute inset-0 row link)
  assert.doesNotMatch(css, /:not\(\.agy-sb-beam-layer\)\{[^}]*position:relative/);
  assert.doesNotMatch(css, /conic-gradient|offset-path|pt-run-head-dot|pt-run-pause-btn/);
  assert.match(css, /data-agy-sb-palette="aurora"/);
  assert.match(css, /data-agy-sb-palette="quota"/);
  // Pulse Inner & Pulse Outside razor-thin 1px 3-spotlight living engine, coprime timing, hue-rotate guard, masks, overflow guard, and reduced-motion rules
  assert.match(css, /@keyframes agy-sb-hue\{[\s\S]*?hue-rotate\(360deg\)/);
  assert.match(css, /@keyframes agy-sb-p1\{/);
  assert.match(css, /@keyframes agy-sb-p2\{/);
  assert.match(css, /@keyframes agy-sb-p3\{/);
  assert.match(css, /html\[data-agy-sb-style="pulse-inner"\][^{]*\.agy-sb-beam-border[^{]*\{[^}]*padding:1px;/);
  assert.match(css, /animation:agy-sb-hue calc\(10s \/ var\(--agy-sb-beam-speed,1\)\) linear infinite;/);
  assert.match(css, /animation:agy-sb-p1 calc\(4\.1s \/ var\(--agy-sb-beam-speed,1\)\) ease-in-out infinite;/);
  assert.match(css, /animation:agy-sb-p2 calc\(5\.7s \/ var\(--agy-sb-beam-speed,1\)\) ease-in-out calc\(-1\.9s \/ var\(--agy-sb-beam-speed,1\)\) infinite;/);
  assert.match(css, /animation:agy-sb-p3 calc\(7\.3s \/ var\(--agy-sb-beam-speed,1\)\) ease-in-out calc\(-3\.8s \/ var\(--agy-sb-beam-speed,1\)\) infinite;/);
  assert.match(css, /\[data-agy-sb-palette="accent"\][^{]*\.agy-sb-slide[^{]*\{[^}]*animation:none;[^}]*filter:none;/);
  assert.match(css, /\[data-agy-sb-palette="quota"\][^{]*\.agy-sb-slide[^{]*\{[^}]*animation:none;[^}]*filter:none;/);
  assert.match(css, /\[data-agy-sb-state="waiting"\] \.agy-sb-slide[^{]*\{[^}]*animation:none;[^}]*filter:none;/);
  assert.match(css, /html\[data-agy-sb-style="pulse-inner"\][^{]*\.agy-sb-beam-glow \.agy-sb-fade\{[^}]*transparent 10px[^}]*transparent 16px[^}]*mask-composite:add/);
  assert.match(css, /html\[data-agy-sb-style="pulse-inner"\][^{]*\.agy-sb-plume\{[^}]*filter:blur\(7px\) saturate\(1\.3\);[^}]*opacity:\.3;/);
  assert.match(css, /html\[data-agy-sb-style="pulse-outside"\] \[data-agy-sb-running="true"\]\{[^}]*overflow:visible!important/);
  assert.match(css, /html\[data-agy-sb-style="pulse-outside"\] \.pt-run-list\{[^}]*padding:4px 4px;[^}]*gap:4px;/);
  assert.match(css, /html\[data-agy-sb-style="pulse-outside"\][^{]*\.agy-sb-beam-glow\{[^}]*inset:-4px -3px;[^}]*padding:4px 3px;[^}]*border-radius:11px \/ 12px;[^}]*z-index:-1;[^}]*mask-composite:exclude/);
  assert.match(css, /html\[data-agy-sb-style="pulse-outside"\][^{]*\.agy-sb-beam-glow \.agy-sb-fade\{[^}]*3\.5px[^}]*2\.5px[^}]*mask-composite:intersect/);
  assert.match(css, /html\[data-agy-sb-style="pulse-outside"\][^{]*\.agy-sb-plume\{[^}]*inset:4px 3px;[^}]*opacity:\.46;/);
  assert.match(css, /html\[data-agy-sb-style="pulse-outside"\][^{]*\.agy-sb-plume \.agy-sb-p1::before[^{]*\{[^}]*inset:-1px;[^}]*filter:blur\(4px\) saturate\(1\.32\) brightness\(\.94\);[^}]*opacity:\.86;/);
  assert.match(css, /html\[data-agy-sb-style="pulse-outside"\][^{]*\.agy-sb-plume \.agy-sb-p1::after[^{]*\{[^}]*inset:-2px;[^}]*filter:blur\(6px\) saturate\(1\.32\) brightness\(\.94\);[^}]*opacity:\.54;/);
  // Issue #174: opt-in sidebar beam animations must NOT be frozen by prefers-reduced-motion: reduce
  assert.doesNotMatch(css, /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/);
  assert.doesNotMatch(css, /font-weight\s*:\s*\d+/);
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(monitorSrc), false);
  assert.deepEqual([...context.__agySidebarMonitorHelpers.BEAM_STYLES], ['sweep', 'pulse-inner', 'pulse-outside']);
  assert.equal(context.__agySidebarMonitorHelpers.resolveEffectiveStyle({}), 'sweep');
  assert.equal(context.__agySidebarMonitorHelpers.resolveEffectiveStyle({ sidebarRunningBeamStyle: 'pulse-inner' }), 'pulse-inner');
  assert.equal(context.__agySidebarMonitorHelpers.resolveEffectiveStyle({ sidebarRunningBeamStyle: 'pulse-outside' }), 'pulse-outside');
  assert.equal(context.__agySidebarMonitorHelpers.resolveEffectiveStyle({ sidebarRunningBeamStyle: 'bogus' }), 'sweep');
  assert.equal(context.__agySidebarMonitorHelpers.expandPaletteStops(context.__agySidebarMonitorHelpers.PALETTE_DEFS.gemini).length, 6);
  assert.equal(context.__agySidebarMonitorHelpers.resolveEffectivePalette({ sidebarRunningBeamPalette: 'sync', composerWorkingBeamPalette: 'aurora' }), 'aurora');
  assert.equal(context.__agySidebarMonitorHelpers.resolveEffectivePalette({ sidebarRunningBeamPalette: 'sync', composerWorkingBeamPalette: 'quota' }), 'quota');
  assert.equal(context.__agySidebarMonitorHelpers.resolveEffectivePalette({ sidebarRunningBeamPalette: 'neon', composerWorkingBeamPalette: 'aurora' }), 'neon');

  let liveQuotaTone = 'warning';
  const monitor = context.__agySidebarMonitor({
    document,
    adapter: { runningConversations: () => runningList, conversationDirectory: () => ({ byId: {} }) },
    options: () => opts,
    currentId: () => 'c-run',
    sidebarBeamPreview: () => preview,
    quotaTone: () => liveQuotaTone,
    navigateToConversation: (id, proj) => navigated.push({ id, proj })
  });

  // Verify sync palette tracks composerWorkingBeamPalette and live quotaTone
  opts = { ...opts, sidebarRunningBeamPalette: 'sync', composerWorkingBeamPalette: 'quota' };
  monitor.sync(true);
  assert.equal(documentElement.getAttribute('data-agy-sb-palette'), 'quota');
  assert.equal(documentElement.getAttribute('data-agy-sb-quota-tone'), 'warning');
  liveQuotaTone = 'critical';
  monitor.sync();
  assert.equal(documentElement.getAttribute('data-agy-sb-quota-tone'), 'critical');
  opts = { ...opts, sidebarRunningBeamPalette: 'sync', composerWorkingBeamPalette: 'aurora' };
  monitor.sync(true);
  assert.equal(documentElement.getAttribute('data-agy-sb-palette'), 'aurora');
  assert.equal(documentElement.getAttribute('data-agy-sb-quota-tone'), null);
  opts = { ...opts, composerWorkingBeamPalette: 'neon' };
  monitor.sync();
  assert.equal(documentElement.getAttribute('data-agy-sb-palette'), 'neon');
  opts = { ...opts, sidebarRunningBeamPalette: 'aurora' };
  monitor.sync(true);
  assert.equal(documentElement.getAttribute('data-agy-sb-palette'), 'aurora');
  assert.equal(documentElement.getAttribute('data-agy-sb-style'), 'sweep');
  assert.equal(documentElement.getAttribute('data-agy-sb-hide-spinner'), 'true');
  // Verify style attribute syncs across pulse-inner, pulse-outside, and removes cleanly when disabled
  opts = { ...opts, sidebarRunningBeamStyle: 'pulse-inner' };
  monitor.sync();
  assert.equal(documentElement.getAttribute('data-agy-sb-style'), 'pulse-inner');
  opts = { ...opts, sidebarRunningBeamStyle: 'pulse-outside', sidebarRunningBeamSpeed: 160 };
  monitor.sync();
  assert.equal(documentElement.getAttribute('data-agy-sb-style'), 'pulse-outside');
  assert.equal(documentElement.style.getPropertyValue('--agy-sb-beam-speed'), '1.6');
  opts = { ...opts, sidebarRunningBeamSpeed: 10 };
  monitor.sync();
  assert.equal(documentElement.style.getPropertyValue('--agy-sb-beam-speed'), '0.25');
  opts = { ...opts, sidebarRunningBeamSpeed: 300 };
  monitor.sync();
  assert.equal(documentElement.style.getPropertyValue('--agy-sb-beam-speed'), '2');
  opts = { ...opts, sidebarRunningBeam: false };
  monitor.sync();
  assert.equal(documentElement.getAttribute('data-agy-sb-palette'), null);
  assert.equal(documentElement.getAttribute('data-agy-sb-style'), null);
  assert.equal(documentElement.style.getPropertyValue('--agy-sb-beam-speed'), '');
  opts = { ...opts, sidebarRunningBeam: true, sidebarRunningBeamStyle: 'pulse-inner', sidebarRunningBeamSpeed: 100 };
  monitor.sync();
  assert.equal(documentElement.getAttribute('data-agy-sb-palette'), 'aurora');
  assert.equal(documentElement.getAttribute('data-agy-sb-style'), 'pulse-inner');
  assert.equal(documentElement.style.getPropertyValue('--agy-sb-beam-speed'), '1');
  assert.equal(rowRun.row.dataset.agySbRunning, 'true');
  assert.equal(rowRun.row.dataset.agySbState, 'running');
  assert.equal(rowRun.row.querySelectorAll('[data-agy-powertools-root="sidebar-beam"]').length, 1);
  assert.equal(rowRun.row.querySelectorAll('[data-agy-sb-native-spinner="true"]').length, 1);
  const beamLayer = rowRun.row.querySelector('[data-agy-powertools-root="sidebar-beam"]');
  assert.deepEqual(beamLayer.children.map(el => el.className), ['agy-sb-beam-glow', 'agy-sb-beam-border']);
  assert.equal(beamLayer.children[0].children[0].className, 'agy-sb-fade');
  assert.equal(beamLayer.children[0].children[0].children[0].className, 'agy-sb-slide');
  assert.equal(beamLayer.children[0].children[0].children[0].children[0].className, 'agy-sb-plume');
  assert.deepEqual(beamLayer.children[0].children[0].children[0].children[0].children.map(el => el.className), ['agy-sb-p1', 'agy-sb-p2', 'agy-sb-p3']);
  assert.equal(beamLayer.children[1].children[0].className, 'agy-sb-fade');
  assert.equal(beamLayer.children[1].children[0].children[0].className, 'agy-sb-slide');
  assert.equal(beamLayer.children[1].children[0].children[0].children[0].className, 'agy-sb-edge');
  assert.deepEqual(beamLayer.children[1].children[0].children[0].children[0].children.map(el => el.className), ['agy-sb-p1', 'agy-sb-p2', 'agy-sb-p3']);
  // Button "More options" and its inner SVG must NEVER be marked hidden
  assert.equal(rowRun.moreBtn.getAttribute('data-agy-sb-native-spinner'), null);
  assert.equal(rowRun.moreIcon.getAttribute('data-agy-sb-native-spinner'), null);

  assert.equal(rowWait.row.dataset.agySbRunning, 'true');
  assert.equal(rowWait.row.dataset.agySbState, 'waiting');
  assert.equal(rowWait.row.querySelectorAll('[data-agy-sb-native-spinner="true"]').length, 1);

  assert.equal(rowIdle.row.dataset.agySbRunning, undefined);
  assert.equal(rowIdle.row.querySelectorAll('[data-agy-powertools-root="sidebar-beam"]').length, 0);

  // Render RunningGroup and check badges, no pause button, collapse, click navigation, and zero middle dots
  const tree = monitor.RunningGroup();
  const nodes = collectNodes(tree);
  assert.equal(collectText(tree).includes('\u00b7'), false);
  const countNode = nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-count');
  assert.equal(collectText(countNode), '2');
  assert.equal(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-beam-pause'), undefined);

  const items = nodes.filter(n => n.props?.['data-testid'] === 'agy-sidebar-running-item');
  assert.equal(items.length, 2);
  assert.equal(items[0].props['data-conversation-id'], 'c-wait');
  assert.equal(items[1].props['aria-current'], 'page');
  items[0].props.onClick({ button: 0, preventDefault() {} });
  assert.deepEqual(navigated, [{ id: 'c-wait', proj: 'p2' }]);

  // Collapse hides the list while keeping header & count
  const toggleBtn = nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-toggle');
  toggleBtn.props.onClick();
  const collapsedTree = monitor.RunningGroup();
  const collapsedNodes = collectNodes(collapsedTree);
  assert.equal(collapsedNodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-list'), undefined);
  collapsedNodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-toggle').props.onClick();

  // When idle: group hides (returns null), rows lose beam; preview restores both cleanly
  runningList = [];
  monitor.sync(true);
  assert.equal(monitor.RunningGroup(), null);
  assert.equal(rowRun.row.dataset.agySbRunning, undefined);
  assert.equal(rowRun.row.querySelectorAll('[data-agy-powertools-root="sidebar-beam"]').length, 0);

  preview = true;
  monitor.sync(true);
  assert.equal(rowRun.row.dataset.agySbRunning, 'true');
  const previewTree = monitor.RunningGroup();
  assert.ok(collectNodes(previewTree).find(n => n.props?.['data-testid'] === 'agy-run-badge-preview'));

  // Dispose removes everything cleanly
  monitor.dispose();
  assert.equal(documentElement.getAttribute('data-agy-sb-palette'), null);
  assert.equal(documentElement.getAttribute('data-agy-sb-style'), null);
  assert.equal(documentElement.style.getPropertyValue('--agy-sb-beam-speed'), '');
  assert.equal(documentElement.getAttribute('data-agy-sb-quota-tone'), null);
  assert.equal(documentElement.getAttribute('data-agy-sb-hide-spinner'), null);
  assert.equal(documentElement.getAttribute('data-agy-sb-paused'), null);
  assert.equal(rowRun.row.dataset.agySbRunning, undefined);
  assert.equal(document.head.children.length, 0);
});

test('nativeSource bundles native-sidebar-monitor.js before native-ui.js and native-ui mounts RunningGroup after management nav', () => {
  const bundle = nativeSource('https://127.0.0.1:1234', []);
  const monitorIdx = bundle.indexOf('globalThis.__agySidebarMonitor = createSidebarMonitor');
  const uiIdx = bundle.indexOf('globalThis.__agyPowertools = {');
  assert.ok(monitorIdx > 0, 'native-sidebar-monitor.js should be bundled in nativeSource');
  assert.ok(uiIdx > monitorIdx, 'native-sidebar-monitor.js should load before native-ui.js');

  const { document, makeEl, body, documentElement } = createMiniDom();
  const nav = makeEl('DIV');
  const customizations = makeEl('A', { attrs: { href: '/customizations' } });
  nav.append(customizations);
  body.append(nav);

  const mountedKinds = [];
  const context = vm.createContext({
    document,
    location: { pathname: '/' },
    AbortController,
    __agyInitialSettings: { enabled: true, sidebarRunningGroup: true, sidebarRunningBeam: true, sidebarRunningBeamStyle: 'pulse-outside' },
    React: { createElement: (type, props, ...children) => ({ type, props: props || {}, children }), useSyncExternalStore: (_, g) => g(), useState: v => [typeof v === 'function' ? v() : v, () => {}] },
    ReactDOM: {
      createRoot(mount) {
        mountedKinds.push(mount.dataset.agyPowertoolsRoot);
        return { render() {}, unmount() {} };
      }
    },
    HC() {},
    __agyNativeAdapter: { wrap: el => el, installPage: () => true, runningConversations: () => [], conversationDirectory: () => ({ byId: {} }) },
    __agyPanels: () => ({ Page: () => null, Sidebar: () => null, dispose() {} }),
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}
  });
  vm.runInContext(monitorSrc, context);
  vm.runInContext(uiSrc, context);

  assert.ok(mountedKinds.includes('management'));
  assert.ok(mountedKinds.includes('sidebar-running-group'));
  assert.equal(documentElement.getAttribute('data-agy-sb-style'), 'pulse-outside');
  context.__agyPowertools.dispose();
  assert.equal(documentElement.getAttribute('data-agy-sb-style'), null);
});

test('Settings panel renders sidebar running beam palette, hide-spinner toggle, preview button, and running group toggle without middle dots', () => {
  const panelsSrc = readFileSync(new URL('../lib/native-panels.js', import.meta.url), 'utf8');
  const { document } = createMiniDom();
  const changes = [];
  let previewOn = false;
  const hookStates = new Map();
  let currentComp = 'Settings';
  let hookIdx = 0;
  const ctx = vm.createContext({
    document,
    URL,
    window: { addEventListener() {}, removeEventListener() {} },
    location: { pathname: '/powertools' },
    React: {
      Fragment: Symbol('Fragment'),
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useId: () => 'id-1',
      useState: init => {
        const key = `${currentComp}:${hookIdx++}`;
        if (!hookStates.has(key)) hookStates.set(key, typeof init === 'function' ? init() : init);
        return [hookStates.get(key), next => { hookStates.set(key, typeof next === 'function' ? next(hookStates.get(key)) : next); }];
      },
      useEffect() {},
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
  let panelQuotaTone = 'critical';
  const renderWith = opts => {
    const panels = ctx.__agyPanels({
      adapter: { router: () => ({ navigate() {} }) },
      t: s => s,
      version: '2.16.3',
      defaults: opts,
      project: { name: 'Agy Powertools', githubUrl: 'https://github.com/whitzard0421/agy-powertools', subscriptionUrl: '' },
      options: () => opts,
      settingsError: () => '',
      state: () => ({ contextWindow: { maxTokens: 200000 } }),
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
      quotaTone: () => panelQuotaTone,
      request: async () => ({ status: 'idle' }),
      change: patch => { changes.push(patch); },
      sidebarBeamPreview: () => previewOn,
      setSidebarBeamPreview: v => { previewOn = Boolean(v); },
      subscribe: () => () => {},
      revision: () => 0,
      platform: 'win32'
    });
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
    hookStates.clear();
    currentComp = 'Settings';
    hookIdx = 0;
    const initial = expand(panels.Settings());
    const beamsTab = collectNodes(initial).find(n => n.props?.['data-testid'] === 'agy-settings-cat-beams');
    assert.ok(beamsTab);
    beamsTab.props.onClick();
    currentComp = 'Settings';
    hookIdx = 0;
    return expand(panels.Settings());
  };

  const onTree = renderWith({ enabled: true, language: 'zh-CN', composerWorkingBeam: true, composerWorkingBeamPalette: 'quota', composerWorkingBeamSpeed: 125, sidebarRunningBeam: true, sidebarRunningBeamPalette: 'sync', sidebarRunningBeamStyle: 'pulse-outside', sidebarRunningBeamSpeed: 150, sidebarHideNativeSpinner: true, sidebarRunningGroup: true, sidebarProjectLimit: 0 });
  const panelStyleEl = document.head.children.find(el => el.dataset?.agyPanelStyle !== undefined);
  assert.ok(panelStyleEl);
  assert.match(panelStyleEl.textContent, /\.pt-bubble-panel\{padding:12px 12px 14px;/);
  assert.match(panelStyleEl.textContent, /\.pt-proxy-banner\{padding:10px 12px;/);
  assert.doesNotMatch(panelStyleEl.textContent, /\.pt-proxy-banner\{[^}]*border-top:/);
  assert.match(panelStyleEl.textContent, /\.pt-proxy-fields\{padding:12px 12px 14px;/);
  assert.doesNotMatch(panelStyleEl.textContent, /\.pt-proxy-fields\{[^}]*border-top:/);
  assert.match(panelStyleEl.textContent, /\.pt-release-notes\{margin:0;padding:4px 12px 14px;/);
  assert.match(panelStyleEl.textContent, /\.pt-settings-foot\{/);
  assert.match(panelStyleEl.textContent, /\.pt-beam-stage\{[^}]*padding:16px 18px;/);
  assert.doesNotMatch(panelStyleEl.textContent, /\.pt-beam-stage\[data-style="pulse-outside"\]/);
  assert.match(panelStyleEl.textContent, /\.pt-beam-sample\[data-style="pulse-inner"\] \.pt-beam-sample-border,\.pt-beam-sample\[data-style="pulse-outside"\] \.pt-beam-sample-border\{padding:1px\}/);
  assert.match(panelStyleEl.textContent, /\.pt-beam-sample\[data-style="pulse-outside"\]\{overflow:visible\}/);
  assert.match(panelStyleEl.textContent, /\.pt-beam-sample\[data-style="pulse-inner"\] \.pt-beam-sample-glow \.pt-beam-sample-fade\{[^}]*transparent 10px[^}]*transparent 16px[^}]*mask-composite:add/);
  assert.match(panelStyleEl.textContent, /\.pt-beam-sample\[data-style="pulse-outside"\] \.pt-beam-sample-glow\{inset:-6px -6px;padding:6px;border-radius:15px;overflow:visible;z-index:-1;/);
  assert.match(panelStyleEl.textContent, /\.pt-beam-sample\[data-style="pulse-outside"\] \.pt-beam-sample-glow \.pt-beam-sample-fade\{[^}]*#000 5px[^}]*mask-composite:intersect/);
  assert.match(panelStyleEl.textContent, /\.pt-beam-sample\[data-style="pulse-outside"\] \.pt-beam-sample-plume\{inset:6px;[^}]*opacity:\.48\}/);
  assert.match(panelStyleEl.textContent, /\.pt-beam-sample\[data-style="pulse-outside"\] \.pt-beam-sample-plume \.pt-beam-p1::before[^{]*\{inset:-1px;filter:blur\(4px\) saturate\(1\.32\) brightness\(\.94\);opacity:\.86\}/);
  assert.match(panelStyleEl.textContent, /\.pt-beam-sample\[data-style="pulse-outside"\] \.pt-beam-sample-plume \.pt-beam-p1::after[^{]*\{inset:-2px;filter:blur\(7px\) saturate\(1\.32\) brightness\(\.94\);opacity:\.56\}/);
  assert.match(panelStyleEl.textContent, /@keyframes pt-beam-hue\{0%\{filter:hue-rotate\(0deg\)\}100%\{filter:hue-rotate\(360deg\)\}\}/);
  assert.match(panelStyleEl.textContent, /animation:pt-beam-stage-sweep calc\(2\.8s \/ var\(--agy-sb-beam-speed,1\)\) linear infinite/);
  assert.match(panelStyleEl.textContent, /animation:pt-beam-hue calc\(10s \/ var\(--agy-sb-beam-speed,1\)\) linear infinite/);
  assert.match(panelStyleEl.textContent, /animation:pt-beam-p1 calc\(4\.1s \/ var\(--agy-sb-beam-speed,1\)\) ease-in-out infinite/);
  assert.match(panelStyleEl.textContent, /animation:pt-beam-p2 calc\(5\.7s \/ var\(--agy-sb-beam-speed,1\)\) ease-in-out calc\(-1\.9s \/ var\(--agy-sb-beam-speed,1\)\) infinite/);
  assert.match(panelStyleEl.textContent, /animation:pt-beam-p3 calc\(7\.3s \/ var\(--agy-sb-beam-speed,1\)\) ease-in-out calc\(-3\.8s \/ var\(--agy-sb-beam-speed,1\)\) infinite/);
  assert.match(panelStyleEl.textContent, /\[data-palette="quota"\] \.pt-beam-sample-slide\{animation:none;filter:none\}/);
  const onNodes = collectNodes(onTree);
  assert.ok(onNodes.find(n => n.props?.['data-testid'] === 'agy-setting-sidebarRunningBeam'));
  assert.ok(onNodes.find(n => n.props?.['data-testid'] === 'agy-setting-row-sidebarRunningBeamStyle'));
  // Issue #127 Part A: continuous speed sliders for composer & sidebar beams + live stage speed var
  assert.ok(onNodes.find(n => n.props?.['data-testid'] === 'agy-setting-row-composerWorkingBeamSpeed'));
  const composerSpeedSlider = onNodes.find(n => n.props?.['data-testid'] === 'agy-beam-speed-slider');
  assert.equal(composerSpeedSlider?.props?.value, 125);
  assert.equal(collectText(onNodes.find(n => n.props?.['data-testid'] === 'agy-beam-speed-value')), '1.25x');
  assert.ok(onNodes.find(n => n.props?.['data-testid'] === 'agy-setting-row-sidebarRunningBeamSpeed'));
  const sbSpeedSlider = onNodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-beam-speed-slider');
  assert.equal(sbSpeedSlider?.props?.value, 150);
  assert.equal(collectText(onNodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-beam-speed-value')), '1.5x');
  const sbPalettePanel = onNodes.find(n => n.props?.['data-testid'] === 'agy-setting-row-sidebarRunningBeamPalette');
  assert.ok(sbPalettePanel);
  const sbPaletteChildren = collectNodes(sbPalettePanel);
  assert.ok(sbPaletteChildren.find(n => n.props?.['data-testid'] === 'agy-setting-row-sidebarHideNativeSpinner'));
  assert.ok(sbPaletteChildren.find(n => n.props?.['data-testid'] === 'agy-setting-sidebarHideNativeSpinner'));
  assert.ok(onNodes.find(n => n.props?.['data-testid'] === 'agy-setting-sidebarRunningGroup'));
  const sbStage = onNodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-beam-stage');
  assert.equal(sbStage?.props?.['data-palette'], 'quota');
  assert.equal(sbStage?.props?.['data-style'], 'pulse-outside');
  assert.equal(sbStage?.props?.style?.['--pt-bs-1'], '#EF4444');
  assert.equal(sbStage?.props?.style?.['--agy-sb-beam-speed'], '1.5');
  // Beam style Select dropdown reflects active selection, localized labels, and calls env.change({ sidebarRunningBeamStyle })
  assert.ok(onNodes.find(n => n.props?.['data-testid'] === 'agy-sb-style-select'));
  assert.equal(onNodes.find(n => n.props?.['data-testid'] === 'agy-sb-style-select-sweep')?.props?.selected, false);
  assert.equal(onNodes.find(n => n.props?.['data-testid'] === 'agy-sb-style-select-pulse-inner')?.props?.selected, false);
  assert.equal(onNodes.find(n => n.props?.['data-testid'] === 'agy-sb-style-select-pulse-outside')?.props?.selected, true);
  assert.equal(collectText(onNodes.find(n => n.props?.['data-testid'] === 'agy-sb-style-select-pulse-inner')), '内发光脉冲');
  assert.equal(collectText(onNodes.find(n => n.props?.['data-testid'] === 'agy-sb-style-select-pulse-outside')), '外光晕脉冲');
  onNodes.find(n => n.props?.['data-testid'] === 'agy-sb-style-select-pulse-inner').props.onClick();
  onNodes.find(n => n.props?.['data-testid'] === 'agy-sb-style-select-sweep').props.onClick();
  // Composer working beam is a 360-degree WebGL perimeter orbit, so it MUST NOT render the inline bottom-sweep stage; keep Try preview button.
  assert.equal(onNodes.find(n => n.props?.['data-testid'] === 'agy-composer-beam-stage'), undefined);
  assert.ok(onNodes.find(n => n.props?.['data-testid'] === 'agy-beam-preview-toggle'));
  assert.equal(onNodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-beam-palette-sync')?.props?.['aria-pressed'], true);
  onNodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-beam-palette-neon').props.onClick();
  composerSpeedSlider.props.onChange({ target: { value: '175' } });
  sbSpeedSlider.props.onChange({ target: { value: '75' } });
  assert.deepEqual(JSON.parse(JSON.stringify(changes)), [
    { sidebarRunningBeamStyle: 'pulse-inner' },
    { sidebarRunningBeamStyle: 'sweep' },
    { sidebarRunningBeamPalette: 'neon' },
    { composerWorkingBeamSpeed: 175 },
    { sidebarRunningBeamSpeed: 75 }
  ]);
  const prevBtn = onNodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-beam-preview-toggle');
  assert.ok(prevBtn);
  prevBtn.props.onClick();
  assert.equal(previewOn, true);
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(collectText(onTree)), false);

  const innerTree = renderWith({ enabled: true, language: 'en', sidebarRunningBeam: true, sidebarRunningBeamPalette: 'gemini', sidebarRunningBeamStyle: 'pulse-inner', sidebarHideNativeSpinner: true, sidebarRunningGroup: false, sidebarProjectLimit: 0 });
  const innerNodes = collectNodes(innerTree);
  assert.equal(innerNodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-beam-stage')?.props?.['data-style'], 'pulse-inner');
  assert.equal(innerNodes.find(n => n.props?.['data-testid'] === 'agy-sb-style-select-pulse-inner')?.props?.selected, true);
  assert.equal(collectText(innerNodes.find(n => n.props?.['data-testid'] === 'agy-sb-style-select-pulse-inner')), 'Inner pulse');
  assert.equal(collectText(innerNodes.find(n => n.props?.['data-testid'] === 'agy-sb-style-select-pulse-outside')), 'Outer pulse');
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(collectText(innerTree)), false);

  const offTree = renderWith({ enabled: true, language: 'zh-CN', sidebarRunningBeam: false, sidebarRunningBeamPalette: 'gemini', sidebarRunningBeamStyle: 'pulse-inner', sidebarHideNativeSpinner: true, sidebarRunningGroup: true, sidebarProjectLimit: 0 });
  const offNodes = collectNodes(offTree);
  assert.equal(offNodes.find(n => n.props?.['data-testid'] === 'agy-setting-row-sidebarRunningBeamStyle'), undefined);
  assert.equal(offNodes.find(n => n.props?.['data-testid'] === 'agy-setting-row-sidebarRunningBeamPalette'), undefined);
  assert.equal(offNodes.find(n => n.props?.['data-testid'] === 'agy-setting-sidebarHideNativeSpinner'), undefined);
  assert.ok(offNodes.find(n => n.props?.['data-testid'] === 'agy-setting-sidebarRunningGroup'));
});

test('sidebar monitor keeps unread chats in RunningGroup when sidebarRunningGroupKeepUnread is enabled, without beam decoration, and removes them once read', () => {
  const { document, makeEl, body } = createMiniDom();
  const makeRow = cid => {
    const row = makeEl('DIV', { className: 'agy-sidebar-row flex items-center' });
    row.append(makeEl('A', { attrs: { href: `/c/${cid}` } }));
    body.append(row);
    return row;
  };
  const rowRun = makeRow('c-run');
  const rowUnread = makeRow('c-unread');

  let runningList = [
    { id: 'c-run', title: '运行中会话', projectId: 'p1', projectName: 'Alpha', status: 'running', activeSubagents: 0, stepCount: 5, updatedAtMs: 500 },
    { id: 'c-stop', title: '停止中会话', projectId: 'p1', projectName: 'Alpha', status: 'stopping', activeSubagents: 0, stepCount: 4, updatedAtMs: 600 },
    { id: 'c-wait', title: '待确认会话', projectId: 'p1', projectName: 'Alpha', status: 'waiting', activeSubagents: 0, stepCount: 3, updatedAtMs: 100 }
  ];
  let unreadList = [
    { id: 'c-run', title: '运行中会话', projectId: 'p1', projectName: 'Alpha', status: 'unread', activeSubagents: 0, stepCount: 5, updatedAtMs: 500 },
    { id: 'c-unread', title: '后台已完成未读', projectId: 'p2', projectName: 'Beta', status: 'unread', activeSubagents: 0, stepCount: 9, updatedAtMs: 300 }
  ];
  let opts = {
    enabled: true,
    language: 'zh-CN',
    sidebarRunningBeam: true,
    sidebarRunningGroup: true,
    sidebarRunningGroupKeepUnread: false
  };
  let activeId = 'c-other';
  const opened = [];
  const navigated = [];

  let stateSlot = false;
  const context = vm.createContext({
    document,
    setTimeout,
    clearTimeout,
    React: {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useSyncExternalStore: (_, getSnap) => getSnap(),
      useState: init => [stateSlot, next => { stateSlot = typeof next === 'function' ? next(stateSlot) : next; }]
    }
  });
  vm.runInContext(monitorSrc, context);

  const monitor = context.__agySidebarMonitor({
    document,
    adapter: {
      runningConversations: () => runningList,
      unreadConversations: () => unreadList,
      conversationDirectory: () => ({ byId: {} })
    },
    options: () => opts,
    currentId: () => activeId,
    isWindowFocused: () => true,
    onConversationOpen: id => opened.push(id),
    navigateToConversation: (id, proj) => navigated.push({ id, proj })
  });

  // Disabled by default: unread chats are NOT shown, order is waiting -> stopping -> running
  monitor.sync(true);
  let tree = monitor.RunningGroup();
  let nodes = collectNodes(tree);
  assert.deepEqual(
    nodes.filter(n => n.props?.['data-testid'] === 'agy-sidebar-running-item').map(i => i.props['data-conversation-id']),
    ['c-wait', 'c-stop', 'c-run']
  );
  assert.equal(collectText(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-toggle')).includes('进行中'), true);
  assert.equal(collectText(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-toggle')).includes('未读'), false);

  // Enabled: priority order is waiting -> unread -> stopping -> running (deduplicated by id)
  // Header shows 未读 / 进行中; unread uses dot indicator without text; running uses 4-dot spinner
  opts = { ...opts, sidebarRunningGroupKeepUnread: true };
  monitor.sync(true);
  assert.equal(rowRun.dataset.agySbRunning, 'true');
  assert.equal(rowUnread.dataset.agySbRunning, undefined);
  tree = monitor.RunningGroup();
  nodes = collectNodes(tree);
  assert.equal(/[\u00b7\u2022\u2027\u30fb]/.test(collectText(tree)), false);
  const toggleText = collectText(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-toggle'));
  assert.equal(toggleText.includes('未读 / 进行中'), true);
  assert.equal(collectText(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-count')), '4');
  const items = nodes.filter(n => n.props?.['data-testid'] === 'agy-sidebar-running-item');
  assert.deepEqual(items.map(i => i.props['data-conversation-id']), ['c-wait', 'c-unread', 'c-stop', 'c-run']);
  assert.equal(items[1].props['data-agy-sb-running'], undefined);
  assert.equal(items[1].props['data-status'], 'unread');
  const unreadDot = collectNodes(items[1]).find(n => n.props?.['data-testid'] === 'agy-run-badge-unread');
  assert.ok(unreadDot);
  assert.equal(unreadDot.props.className, 'pt-run-unread-dot');
  assert.equal(collectText(unreadDot), '');
  assert.equal(unreadDot.props['aria-label'], '未读');
  assert.equal(items[3].props['data-agy-sb-running'], 'true');
  const runSpinner = collectNodes(items[3]).find(n => n.props?.['data-testid'] === 'agy-run-indicator-running');
  assert.ok(runSpinner);
  assert.equal(runSpinner.children.length, 4);

  // Clicking unread item triggers open + navigation
  items[1].props.onClick({ button: 0, preventDefault() {} });
  assert.deepEqual(opened, ['c-unread']);
  assert.deepEqual(navigated, [{ id: 'c-unread', proj: 'p2' }]);

  // When running finishes and only unread remains: group stays visible with header 未读
  runningList = [];
  unreadList = [{ id: 'c-unread', title: '后台已完成未读', projectId: 'p2', projectName: 'Beta', status: 'unread', activeSubagents: 0, stepCount: 9 }];
  monitor.sync(true);
  tree = monitor.RunningGroup();
  nodes = collectNodes(tree);
  assert.equal(collectText(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-toggle')).includes('未读'), true);
  assert.equal(collectText(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-toggle')).includes('进行中'), false);
  assert.equal(collectText(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-count')), '1');

  // Once read (unread list empties), group hides cleanly
  unreadList = [];
  monitor.sync(true);
  assert.equal(monitor.RunningGroup(), null);
  monitor.dispose();
});

test('sidebar monitor shares Wave 3A native-client single unread source of truth across unreadCount, unreadConversations, and RunningGroup', () => {
  const { document } = createMiniDom();
  const summaries = {
    'c-run': { status: 2, summary: 'Running Chat', stepCount: 4, lastModifiedTime: { seconds: 500 }, annotations: { lastUserViewTime: { seconds: 100 } } },
    'c-sub-host': { status: 1, summary: 'Subagent Host', stepCount: 3, lastModifiedTime: { seconds: 450 }, annotations: { lastUserViewTime: { seconds: 100 } } },
    'c-sub-child': { status: 2, parentConversationId: 'c-sub-host', nestingDepth: 1, lastModifiedTime: { seconds: 460 } },
    'c-unread-bg': { status: 1, summary: 'Background Finished', stepCount: 7, lastModifiedTime: { seconds: 400 }, annotations: { lastUserViewTime: { seconds: 200 } } },
    'c-manual': { status: 1, summary: 'Manually Unread', stepCount: 2, lastModifiedTime: { seconds: 300 }, annotations: { markedAsUnread: true, lastUserViewTime: { seconds: 350 } } },
    'c-active-finished': { status: 1, summary: 'Active Finished While Blurred', stepCount: 5, lastModifiedTime: { seconds: 350 }, annotations: { lastUserViewTime: { seconds: 350 } } },
    'c-archived': { status: 1, summary: 'Archived Unread', lastModifiedTime: { seconds: 400 }, annotations: { archived: true, markedAsUnread: true } }
  };
  const reduxStore = {
    getState: () => ({
      trajectorySummaries: { summaries },
      conversation: { localLastViewedTimes: {} },
      projects: { projects: {} }
    }),
    dispatch() {},
    subscribe: () => () => {}
  };
  const providerEl = { '__reactFiber$fixture': { tag: 10, type: {}, memoizedProps: { value: { store: reduxStore } }, return: null } };
  const clientDoc = { ...document, querySelector: () => providerEl, querySelectorAll: () => [] };
  let activeId = 'c-active-finished';
  let focused = false;
  let extraIds = ['c-active-finished'];
  let stateSlot = false;
  const context = vm.createContext({
    document: clientDoc,
    location: { get pathname() { return `/c/${activeId}`; } },
    setTimeout,
    clearTimeout,
    React: {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useSyncExternalStore: (_, getSnap) => getSnap(),
      useState: init => [stateSlot, next => { stateSlot = typeof next === 'function' ? next(stateSlot) : next; }]
    }
  });
  vm.runInContext(clientSrc, context);
  vm.runInContext(monitorSrc, context);

  const adapter = context.__agyNativeAdapter;
  const monitor = context.__agySidebarMonitor({
    document,
    adapter,
    options: () => ({ enabled: true, language: 'en', sidebarRunningGroup: true, sidebarRunningGroupKeepUnread: true, sidebarRunningBeam: false }),
    currentId: () => activeId,
    isWindowFocused: () => focused,
    unfocusedFinishedIds: () => extraIds
  });

  // Unfocused: c-unread-bg, c-manual, c-active-finished are unread (3); c-run and c-sub-host are running (2)
  monitor.sync(true);
  let adapterUnreadCount = adapter.unreadCount(activeId, focused, extraIds);
  let adapterUnreadList = adapter.unreadConversations(activeId, focused, extraIds);
  let groupItems = monitor.getGroupItems();
  let groupUnreadItems = groupItems.filter(it => it.status === 'unread');
  assert.equal(adapterUnreadCount, 3);
  assert.equal(adapterUnreadList.length, adapterUnreadCount);
  assert.deepEqual(groupUnreadItems.map(it => it.id), adapterUnreadList.map(it => it.id));
  assert.equal(collectText(collectNodes(monitor.RunningGroup()).find(n => n.props?.['data-testid'] === 'agy-sidebar-running-count')), String(2 + adapterUnreadCount));

  // Window regains focus and clears extraIds: c-active-finished is no longer unread in BOTH adapter and monitor
  focused = true;
  extraIds = [];
  monitor.sync(true);
  adapterUnreadCount = adapter.unreadCount(activeId, focused, extraIds);
  adapterUnreadList = adapter.unreadConversations(activeId, focused, extraIds);
  groupUnreadItems = monitor.getGroupItems().filter(it => it.status === 'unread');
  assert.equal(adapterUnreadCount, 2);
  assert.deepEqual(groupUnreadItems.map(it => it.id), adapterUnreadList.map(it => it.id));
  assert.equal(adapter.conversationSummary('c-unread-bg', activeId, focused, extraIds)?.status, 'unread');
  assert.equal(adapter.conversationSummary('c-active-finished', activeId, focused, extraIds)?.status, 'idle');
  assert.equal(adapter.conversationSummary('c-sub-host', activeId, focused, extraIds)?.status, 'running');
  monitor.dispose();

  // Optional callbacks omitted: monitor still works gracefully with minimal env
  const minimal = context.__agySidebarMonitor({
    document,
    adapter,
    options: () => ({ enabled: true, language: 'en', sidebarRunningGroup: true, sidebarRunningGroupKeepUnread: true }),
    currentId: () => activeId
  });
  minimal.sync(true);
  assert.ok(minimal.RunningGroup());
  minimal.dispose();
});

test('sidebar monitor supports drag-resizing, keyboard resizing, Home/double-click reset, and localStorage persistence for RunningGroup height', () => {
  const { document } = createMiniDom();
  const storage = new Map();
  const winListeners = new Map();
  const win = {
    innerHeight: 1000,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      winListeners.get(type)?.delete(fn);
    },
    emit(type, evt) {
      for (const fn of [...(winListeners.get(type) || [])]) fn(evt);
    }
  };
  let stateSlot = false;
  const context = vm.createContext({
    document,
    window: win,
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k)
    },
    setTimeout,
    clearTimeout,
    React: {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useSyncExternalStore: (_, getSnap) => getSnap(),
      useState: init => [stateSlot, next => { stateSlot = typeof next === 'function' ? next(stateSlot) : next; }]
    }
  });
  vm.runInContext(monitorSrc, context);

  const runningList = [
    { id: 'c-1', title: 'Chat 1', projectId: 'p1', projectName: 'Alpha', status: 'running', activeSubagents: 0, stepCount: 3 }
  ];
  const createMon = () => context.__agySidebarMonitor({
    document,
    window: win,
    adapter: { runningConversations: () => runningList, unreadConversations: () => [], conversationDirectory: () => ({ byId: {} }) },
    options: () => ({ enabled: true, language: 'zh-CN', sidebarRunningGroup: true, sidebarRunningBeam: false }),
    currentId: () => ''
  });

  const mon1 = createMon();
  mon1.sync(true);
  let nodes = collectNodes(mon1.RunningGroup());
  let listNode = nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-list');
  let handleNode = nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-resize');
  assert.equal(listNode.props.style.maxHeight, '212px');
  assert.ok(handleNode);

  // Drag down by 140px from 212px -> 352px and persist on pointerup
  handleNode.props.onPointerDown({
    button: 0,
    clientY: 200,
    preventDefault() {},
    stopPropagation() {},
    currentTarget: { parentElement: { querySelector: () => ({ getBoundingClientRect: () => ({ height: 212 }) }) } }
  });
  win.emit('pointermove', { clientY: 340 });
  nodes = collectNodes(mon1.RunningGroup());
  assert.equal(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-list').props.style.maxHeight, '352px');
  assert.equal(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-resize').props['data-resizing'], 'true');
  win.emit('pointerup', {});
  assert.equal(storage.get('agy-powertools:sidebar-running-group-height'), '352');
  assert.equal(winListeners.get('pointermove')?.size || 0, 0);

  // New monitor instance restores persisted height
  mon1.dispose();
  const mon2 = createMon();
  mon2.sync(true);
  nodes = collectNodes(mon2.RunningGroup());
  assert.equal(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-list').props.style.maxHeight, '352px');

  // Keyboard ArrowUp shrinks by 24px; ArrowDown grows by 24px; Home resets to 212px
  handleNode = nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-resize');
  handleNode.props.onKeyDown({ key: 'ArrowUp', preventDefault() {} });
  nodes = collectNodes(mon2.RunningGroup());
  assert.equal(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-list').props.style.maxHeight, '328px');
  assert.equal(storage.get('agy-powertools:sidebar-running-group-height'), '328');

  handleNode = nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-resize');
  handleNode.props.onKeyDown({ key: 'ArrowDown', preventDefault() {} });
  nodes = collectNodes(mon2.RunningGroup());
  assert.equal(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-list').props.style.maxHeight, '352px');

  handleNode = nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-resize');
  handleNode.props.onKeyDown({ key: 'Home', preventDefault() {} });
  nodes = collectNodes(mon2.RunningGroup());
  assert.equal(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-list').props.style.maxHeight, '212px');
  assert.equal(storage.has('agy-powertools:sidebar-running-group-height'), false);

  // Grow again and double-click resets to 212px
  handleNode = nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-resize');
  handleNode.props.onKeyDown({ key: 'ArrowDown', preventDefault() {} });
  assert.equal(storage.get('agy-powertools:sidebar-running-group-height'), '236');
  handleNode = collectNodes(mon2.RunningGroup()).find(n => n.props?.['data-testid'] === 'agy-sidebar-running-resize');
  handleNode.props.onDoubleClick({ preventDefault() {} });
  nodes = collectNodes(mon2.RunningGroup());
  assert.equal(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-list').props.style.maxHeight, '212px');
  assert.equal(storage.has('agy-powertools:sidebar-running-group-height'), false);

  // Window blur mid-drag must restore body cursor/userSelect, release pointer capture, and detach listeners
  const blurBefore = winListeners.get('blur')?.size || 0;
  const keydownBefore = winListeners.get('keydown')?.size || 0;
  const capturedPointers = new Set();
  handleNode = collectNodes(mon2.RunningGroup()).find(n => n.props?.['data-testid'] === 'agy-sidebar-running-resize');
  handleNode.props.onPointerDown({
    button: 0,
    pointerId: 7,
    clientY: 200,
    preventDefault() {},
    stopPropagation() {},
    currentTarget: {
      setPointerCapture: id => capturedPointers.add(id),
      hasPointerCapture: id => capturedPointers.has(id),
      releasePointerCapture: id => capturedPointers.delete(id),
      parentElement: { querySelector: () => ({ getBoundingClientRect: () => ({ height: 212 }) }) }
    }
  });
  assert.equal(capturedPointers.has(7), true);
  assert.equal(document.body.style.cursor, 'row-resize');
  assert.equal(document.body.style.userSelect, 'none');
  win.emit('pointermove', { clientY: 260 });
  win.emit('blur', {});
  assert.equal(capturedPointers.has(7), false);
  assert.equal(document.body.style.cursor, '');
  assert.equal(document.body.style.userSelect, '');
  assert.equal(winListeners.get('pointermove')?.size || 0, 0);
  assert.equal(winListeners.get('blur')?.size || 0, blurBefore);
  assert.equal(storage.get('agy-powertools:sidebar-running-group-height'), '272');

  // Escape mid-drag reverts to prevMaxHeight (even when rendered list height is smaller) without persisting
  const heightBeforeEsc = storage.get('agy-powertools:sidebar-running-group-height');
  let escStorageWrites = 0;
  const origSetItem = context.localStorage.setItem;
  const origRemoveItem = context.localStorage.removeItem;
  context.localStorage.setItem = (...args) => { escStorageWrites++; return origSetItem(...args); };
  context.localStorage.removeItem = (...args) => { escStorageWrites++; return origRemoveItem(...args); };
  handleNode = collectNodes(mon2.RunningGroup()).find(n => n.props?.['data-testid'] === 'agy-sidebar-running-resize');
  handleNode.props.onPointerDown({
    button: 0,
    clientY: 200,
    preventDefault() {},
    stopPropagation() {},
    currentTarget: { parentElement: { querySelector: () => ({ getBoundingClientRect: () => ({ height: 120 }) }) } }
  });
  win.emit('pointermove', { clientY: 360 });
  nodes = collectNodes(mon2.RunningGroup());
  assert.equal(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-list').props.style.maxHeight, '280px');
  win.emit('keydown', { key: 'Escape', preventDefault() {} });
  context.localStorage.setItem = origSetItem;
  context.localStorage.removeItem = origRemoveItem;
  nodes = collectNodes(mon2.RunningGroup());
  assert.equal(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-list').props.style.maxHeight, '272px');
  assert.equal(document.body.style.cursor, '');
  assert.equal(document.body.style.userSelect, '');
  assert.equal(storage.get('agy-powertools:sidebar-running-group-height'), heightBeforeEsc);
  assert.equal(escStorageWrites, 0);
  assert.equal(winListeners.get('keydown')?.size || 0, keydownBefore);
  assert.equal(winListeners.get('pointermove')?.size || 0, 0);
  mon2.dispose();
});

test('sidebar monitor renders 150ms cold-hover reply preview card with 40-entry LRU, knownRev request fallback, and Markdown stripping', async () => {
  const { document, body } = createMiniDom();
  const win = { innerWidth: 1280, innerHeight: 800 };
  const scheduled = [];
  let timerSeq = 1;
  let stateSlot = false;
  const context = vm.createContext({
    document,
    window: win,
    setTimeout: (fn, ms) => {
      const entry = { id: timerSeq++, fn, ms, cleared: false };
      scheduled.push(entry);
      return entry.id;
    },
    clearTimeout: id => {
      const entry = scheduled.find(t => t.id === id);
      if (entry) entry.cleared = true;
    },
    React: {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useSyncExternalStore: (_, getSnap) => getSnap(),
      useState: init => [stateSlot, next => { stateSlot = typeof next === 'function' ? next(stateSlot) : next; }]
    }
  });
  vm.runInContext(monitorSrc, context);

  const now = Date.now();
  const requestCalls = [];
  let unreadItems = Array.from({ length: 42 }, (_, idx) => ({
    id: `c-${idx}`,
    title: idx === 0 ? 'Chat2DB Local Bug' : `Chat ${idx}`,
    projectId: 'p1',
    projectName: 'chat2db',
    status: 'unread',
    activeSubagents: 0,
    stepCount: 42,
    updatedAtMs: now - idx * 1000
  }));

  const monitor = context.__agySidebarMonitor({
    document,
    window: win,
    adapter: {
      runningConversations: () => [],
      unreadConversations: () => unreadItems,
      conversationDirectory: () => ({ byId: {} })
    },
    options: () => ({ enabled: true, language: 'en', sidebarRunningGroup: true, sidebarRunningGroupKeepUnread: true, sidebarRunningBeam: false }),
    currentId: () => '',
    request: async (method, params) => {
      requestCalls.push({ method, params });
      if (params.knownRev === 7) return { unchanged: true };
      return {
        stateRev: 7,
        turns: [{
          turnNumber: 6,
          prompt: 'Fix the **timeout** in `pool.js`',
          assistantPreview: '### Done\nUpdated [pool.js](file:///pool.js) ![icon](x.png) to release idle handles cleanly.',
          completedAtMs: now
        }]
      };
    }
  });

  monitor.sync(true);
  const itemNodes = collectNodes(monitor.RunningGroup()).filter(n => n.props?.['data-testid'] === 'agy-sidebar-running-item');
  assert.equal(itemNodes[0].props['data-pt-tip'], undefined);

  const fakeAnchor = {
    getBoundingClientRect: () => ({ left: 8, right: 240, top: 300, width: 232, height: 42 }),
    closest: () => ({ getBoundingClientRect: () => ({ left: 0, right: 252, top: 120, width: 252, height: 300 }) })
  };

  // Cold hover waits 150ms before opening
  itemNodes[0].props.onPointerEnter({ currentTarget: fakeAnchor });
  assert.equal(body.children.find(el => el.getAttribute?.('data-testid') === 'agy-sidebar-hover-card'), undefined);
  assert.equal(scheduled.length, 1);
  assert.equal(scheduled[0].ms, 150);
  scheduled[0].fn();
  await new Promise(resolve => setImmediate(resolve));

  const card = body.children.find(el => el.getAttribute?.('data-testid') === 'agy-sidebar-hover-card');
  assert.ok(card);
  assert.equal(card.getAttribute('data-open'), 'true');
  assert.equal(card.style.left, '262px');
  const collectDomText = el => `${el?.textContent || ''} ${(el?.children || []).map(collectDomText).join(' ')}`;
  const cardText = collectDomText(card);
  assert.equal(cardText.includes('Chat2DB Local Bug'), true);
  assert.equal(cardText.includes('chat2db'), true);
  assert.equal(cardText.includes('Updated '), true);
  assert.equal(cardText.includes('Unread'), true);
  assert.equal(cardText.includes('Fix the timeout in pool.js'), true);
  assert.equal(cardText.includes('Done Updated pool.js icon to release idle handles cleanly.'), true);
  assert.equal(cardText.includes('1 / 1') || cardText.includes('6 / 1'), true);
  assert.equal(requestCalls.length, 1);
  assert.equal(requestCalls[0].method, 'state');
  assert.equal(requestCalls[0].params.conversationId, 'c-0');
  assert.equal(requestCalls[0].params.knownRev, undefined);

  // Re-hovering same stepCount uses previewCache without refetching
  itemNodes[0].props.onPointerLeave();
  assert.equal(card.getAttribute('data-open'), null);
  itemNodes[0].props.onPointerEnter({ currentTarget: fakeAnchor });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(card.getAttribute('data-open'), 'true');
  assert.equal(requestCalls.length, 1);

  // Updating stepCount invalidates previewCache key and sends knownRev=7 on request fallback
  unreadItems = unreadItems.map((it, idx) => (idx === 0 ? { ...it, stepCount: 43 } : it));
  monitor.sync(true);
  const refreshedNodes = collectNodes(monitor.RunningGroup()).filter(n => n.props?.['data-testid'] === 'agy-sidebar-running-item');
  refreshedNodes[0].props.onPointerEnter({ currentTarget: fakeAnchor });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requestCalls.length, 2);
  assert.equal(requestCalls[1].params.knownRev, 7);

  // Fill 40 more distinct items to verify 40-entry LRU eviction
  for (let i = 1; i <= 40; i++) {
    refreshedNodes[i].props.onPointerEnter({ currentTarget: fakeAnchor });
    await new Promise(resolve => setImmediate(resolve));
  }
  const callsAfterFill = requestCalls.length;
  // c-40 is hot in LRU -> no fetch
  refreshedNodes[40].props.onPointerEnter({ currentTarget: fakeAnchor });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requestCalls.length, callsAfterFill);
  // c-0 was evicted from 40-entry previewCache -> triggers fetch
  refreshedNodes[0].props.onPointerEnter({ currentTarget: fakeAnchor });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requestCalls.length, callsAfterFill + 1);

  monitor.dispose();
  assert.equal(body.children.some(el => el.getAttribute?.('data-testid') === 'agy-sidebar-hover-card'), false);
});

test('sidebar monitor extends hover preview to native .agy-sidebar-row without observing document.body subtree or reading layout on mutations, and dismisses cleanly', async () => {
  const { document, makeEl, body, documentElement } = createMiniDom();
  const docListeners = new Map();
  const winListeners = new Map();
  const docElListeners = new Map();
  document.addEventListener = (type, fn) => {
    if (!docListeners.has(type)) docListeners.set(type, new Set());
    docListeners.get(type).add(fn);
  };
  document.removeEventListener = (type, fn) => {
    docListeners.get(type)?.delete(fn);
  };
  documentElement.addEventListener = (type, fn) => {
    if (!docElListeners.has(type)) docElListeners.set(type, new Set());
    docElListeners.get(type).add(fn);
  };
  documentElement.removeEventListener = (type, fn) => {
    docElListeners.get(type)?.delete(fn);
  };
  const win = {
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      winListeners.get(type)?.delete(fn);
    }
  };
  const emitDoc = (type, evt) => {
    for (const fn of [...(docListeners.get(type) || [])]) fn(evt);
  };
  const emitWin = (type, evt) => {
    for (const fn of [...(winListeners.get(type) || [])]) fn(evt);
  };

  const row = makeEl('DIV', { className: 'agy-sidebar-row', rect: { left: 8, right: 244, top: 360, width: 236, height: 32 } });
  const link = makeEl('A', { attrs: { href: '/c/c-native-idle' }, textContent: 'Ottermind Revenue' });
  const pinBtn = makeEl('BUTTON', { attrs: { 'aria-label': 'Pin' } });
  row.append(link);
  row.append(pinBtn);
  body.append(row);

  let tipLayoutReads = 0;
  const nativeTip = makeEl('DIV', {
    attrs: { role: 'tooltip' },
    textContent: 'Ottermind Revenue OtterMind Updated 17:14 Unread'
  });
  nativeTip.getBoundingClientRect = () => {
    tipLayoutReads++;
    return { left: 254, right: 470, top: 356, width: 216, height: 96 };
  };
  body.append(nativeTip);

  const observedCalls = [];
  let activeObserverCb = null;
  class SpyMutationObserver {
    constructor(cb) {
      this.cb = cb;
      activeObserverCb = cb;
    }
    observe(target, opts) {
      observedCalls.push({ target, opts });
    }
    disconnect() {}
  }

  let stateSlot = false;
  const context = vm.createContext({
    document,
    window: win,
    MutationObserver: SpyMutationObserver,
    setTimeout: fn => { fn(); return 1; },
    clearTimeout() {},
    React: {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useSyncExternalStore: (_, getSnap) => getSnap(),
      useState: init => [stateSlot, next => { stateSlot = typeof next === 'function' ? next(stateSlot) : next; }]
    }
  });
  vm.runInContext(monitorSrc, context);

  const now = Date.now();
  const monitor = context.__agySidebarMonitor({
    document,
    window: win,
    adapter: {
      runningConversations: () => [],
      unreadConversations: () => [],
      conversationSummary: id => id === 'c-native-idle'
        ? { id, title: 'Ottermind Revenue', projectId: 'p1', projectName: 'OtterMind', status: 'idle', activeSubagents: 0, stepCount: 211, updatedAtMs: now }
        : null,
      conversationDirectory: () => ({ byId: {} })
    },
    options: () => ({ enabled: true, language: 'en', sidebarRunningGroup: true, sidebarRunningBeam: false }),
    currentId: () => '',
    loadConversationPreview: async () => ({
      turnCount: 4,
      turnNumber: 4,
      prompt: 'Check revenue query',
      assistantPreview: 'Verified SQL aggregation against March cohort.',
      timeMs: now
    })
  });

  monitor.sync(true);
  emitDoc('pointerover', { target: link });
  await new Promise(resolve => setImmediate(resolve));

  // CRITICAL FIX #2: NEVER observe document.body or documentElement, NEVER observe subtree: true, and NEVER read layout on native tooltip candidates
  assert.equal(observedCalls.some(c => c.target === body || c.target === documentElement), false);
  assert.equal(observedCalls.some(c => c.opts?.subtree === true), false);
  assert.equal(tipLayoutReads, 0);

  const card = body.children.find(el => el.getAttribute?.('data-testid') === 'agy-sidebar-hover-card');
  assert.ok(card);
  assert.equal(card.getAttribute('data-open'), 'true');
  assert.equal(nativeTip.getAttribute('data-agy-native-hc-suppressed'), 'true');
  const collectDomText = el => `${el?.textContent || ''} ${(el?.children || []).map(collectDomText).join(' ')}`;
  const txt = collectDomText(card);
  assert.equal(txt.includes('Ottermind Revenue'), true);
  assert.equal(txt.includes('OtterMind'), true);
  assert.equal(txt.includes('Check revenue query'), true);
  assert.equal(txt.includes('Verified SQL aggregation against March cohort.'), true);
  assert.equal(txt.includes('Unread'), false);

  // Narrow attribute mutation on hovered link suppresses a dynamically referenced aria-describedby tooltip without layout reads
  const lateTip = makeEl('DIV', { attrs: { id: 'radix-tip-1' }, textContent: 'Ottermind Revenue' });
  body.append(lateTip);
  link.setAttribute('aria-describedby', 'radix-tip-1');
  activeObserverCb?.();
  assert.equal(lateTip.getAttribute('data-agy-native-hc-suppressed'), 'true');
  assert.equal(tipLayoutReads, 0);

  // Escape key dismisses hover card and restores suppressed native tooltips
  emitDoc('keydown', { key: 'Escape' });
  assert.equal(card.getAttribute('data-open'), null);
  assert.equal(nativeTip.getAttribute('data-agy-native-hc-suppressed'), null);
  assert.equal(lateTip.getAttribute('data-agy-native-hc-suppressed'), null);

  // Re-hover then dismiss via window blur
  emitDoc('pointerover', { target: link });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(card.getAttribute('data-open'), 'true');
  emitWin('blur', {});
  assert.equal(card.getAttribute('data-open'), null);

  // Hovering Pin button inside the native row hides hover card and restores native tooltips
  emitDoc('pointerover', { target: link });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(card.getAttribute('data-open'), 'true');
  emitDoc('pointerover', { target: pinBtn });
  assert.equal(card.getAttribute('data-open'), null);
  assert.equal(nativeTip.getAttribute('data-agy-native-hc-suppressed'), null);

  monitor.dispose();
  assert.equal(docListeners.get('pointerover')?.size || 0, 0);
  assert.equal(docListeners.get('keydown')?.size || 0, 0);
  assert.equal(winListeners.get('blur')?.size || 0, 0);
  assert.equal(docElListeners.get('pointerleave')?.size || 0, 0);
});

test('sidebar monitor retains opened unread item in-place until switched away, freezes removals while pointer is in group, and flushes on pointer leave', () => {
  const { document } = createMiniDom();
  let stateSlot = false;
  const context = vm.createContext({
    document,
    setTimeout,
    clearTimeout,
    React: {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useSyncExternalStore: (_, getSnap) => getSnap(),
      useState: init => [stateSlot, next => { stateSlot = typeof next === 'function' ? next(stateSlot) : next; }]
    }
  });
  vm.runInContext(monitorSrc, context);

  let activeId = 'c-other';
  let runningList = [];
  let unreadList = [
    { id: 'c-u1', title: 'Unread 1', projectId: 'p1', projectName: 'Alpha', status: 'unread', activeSubagents: 0, stepCount: 10, updatedAtMs: 200 },
    { id: 'c-u2', title: 'Unread 2', projectId: 'p1', projectName: 'Alpha', status: 'unread', activeSubagents: 0, stepCount: 8, updatedAtMs: 100 }
  ];
  const monitor = context.__agySidebarMonitor({
    document,
    adapter: {
      runningConversations: () => runningList,
      unreadConversations: () => unreadList.filter(it => it.id !== activeId),
      conversationDirectory: () => ({ byId: {} })
    },
    options: () => ({ enabled: true, language: 'en', sidebarRunningGroup: true, sidebarRunningGroupKeepUnread: true, sidebarRunningBeam: false }),
    currentId: () => activeId,
    navigateToConversation: id => { activeId = id; }
  });

  monitor.sync(true);
  let tree = monitor.RunningGroup();
  let nodes = collectNodes(tree);
  assert.equal(collectText(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-count')), '2');

  // Pointer enters group and user clicks c-u1: c-u1 stays in-place as current read (no jump, badge drops to 1)
  tree.props.onPointerEnter();
  let items = nodes.filter(n => n.props?.['data-testid'] === 'agy-sidebar-running-item');
  items[0].props.onClick({ button: 0, preventDefault() {} });
  monitor.sync(true);
  tree = monitor.RunningGroup();
  nodes = collectNodes(tree);
  items = nodes.filter(n => n.props?.['data-testid'] === 'agy-sidebar-running-item');
  assert.deepEqual(items.map(i => i.props['data-conversation-id']), ['c-u1', 'c-u2']);
  assert.equal(items[0].props['data-status'], 'read');
  assert.equal(items[0].props['aria-current'], 'page');
  assert.equal(collectNodes(items[0]).find(n => n.props?.['data-testid'] === 'agy-run-badge-unread'), undefined);
  assert.equal(collectText(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-count')), '1');

  // While pointer stays inside group, user clicks c-u2: c-u1 remains frozen in place (zero shift!)
  items[1].props.onClick({ button: 0, preventDefault() {} });
  unreadList = [];
  monitor.sync(true);
  tree = monitor.RunningGroup();
  nodes = collectNodes(tree);
  items = nodes.filter(n => n.props?.['data-testid'] === 'agy-sidebar-running-item');
  assert.deepEqual(items.map(i => i.props['data-conversation-id']), ['c-u1', 'c-u2']);
  assert.equal(items[0].props['data-status'], 'read');
  assert.equal(items[0].props['aria-current'], undefined);
  assert.equal(items[1].props['data-status'], 'read');
  assert.equal(items[1].props['aria-current'], 'page');
  assert.equal(collectText(nodes.find(n => n.props?.['data-testid'] === 'agy-sidebar-running-count')), '0');

  // Pointer leaves group: non-current c-u1 flushes out, while current c-u2 stays pinned!
  tree.props.onPointerLeave();
  tree = monitor.RunningGroup();
  nodes = collectNodes(tree);
  items = nodes.filter(n => n.props?.['data-testid'] === 'agy-sidebar-running-item');
  assert.deepEqual(items.map(i => i.props['data-conversation-id']), ['c-u2']);
  assert.equal(items[0].props['aria-current'], 'page');

  // Sending a reply in c-u2 smoothly transitions it back to running in-place
  runningList = [{ id: 'c-u2', title: 'Unread 2', projectId: 'p1', projectName: 'Alpha', status: 'running', activeSubagents: 0, stepCount: 9, updatedAtMs: 300 }];
  monitor.sync(true);
  tree = monitor.RunningGroup();
  items = collectNodes(tree).filter(n => n.props?.['data-testid'] === 'agy-sidebar-running-item');
  assert.equal(items[0].props['data-status'], 'running');

  // When c-u2 finishes and user switches away to c-other, group hides cleanly
  runningList = [];
  activeId = 'c-other';
  monitor.sync(true);
  assert.equal(monitor.RunningGroup(), null);
  monitor.dispose();
});

test('Issue #174: opt-in sidebarRunningBeam animations play unconditionally under prefers-reduced-motion: reduce', () => {
  const { document } = createMiniDom();
  const context = vm.createContext({ document, setTimeout, clearTimeout });
  vm.runInContext(monitorSrc, context);
  const css = context.__agySidebarMonitorHelpers.buildStylesheet();

  // Extract all @media (...prefers-reduced-motion...) blocks and verify none gate or freeze sidebar beam selectors
  const reducedMotionBlocks = [];
  const re = /@media\s*\([^)]*prefers-reduced-motion[^)]*\)\s*\{/g;
  let match;
  while ((match = re.exec(css)) !== null) {
    let depth = 1;
    let idx = match.index + match[0].length;
    while (idx < css.length && depth > 0) {
      if (css[idx] === '{') depth++;
      else if (css[idx] === '}') depth--;
      idx++;
    }
    reducedMotionBlocks.push(css.slice(match.index, idx));
  }

  for (const block of reducedMotionBlocks) {
    assert.doesNotMatch(block, /\.agy-sb-slide|\.agy-sb-p1|\.agy-sb-p2|\.agy-sb-p3|agy-sb-sweep|agy-sb-hue/);
  }
  assert.doesNotMatch(css, /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/);
  // Sweep and pulse-inner/pulse-outside beam animations remain active at top level
  assert.match(css, /\.agy-sb-slide\{animation:agy-sb-sweep calc\(2\.8s \/ var\(--agy-sb-beam-speed,1\)\) linear infinite\}/);
  assert.match(css, /animation:agy-sb-hue calc\(10s \/ var\(--agy-sb-beam-speed,1\)\) linear infinite;/);
  assert.match(css, /animation:agy-sb-p1 calc\(4\.1s \/ var\(--agy-sb-beam-speed,1\)\) ease-in-out infinite;/);
  assert.match(css, /animation:agy-sb-p2 calc\(5\.7s \/ var\(--agy-sb-beam-speed,1\)\) ease-in-out calc\(-1\.9s \/ var\(--agy-sb-beam-speed,1\)\) infinite;/);
  assert.match(css, /animation:agy-sb-p3 calc\(7\.3s \/ var\(--agy-sb-beam-speed,1\)\) ease-in-out calc\(-3\.8s \/ var\(--agy-sb-beam-speed,1\)\) infinite;/);
});

test('Issue #207: sidebar hover preview cancels 150ms cold timer on early exit, dismisses on non-row hover, pointermove out-of-bounds, pointercancel/mouseleave, stale async preview, and orphan cards', async () => {
  const { document, makeEl, body, documentElement } = createMiniDom();
  const docListeners = new Map();
  const docElListeners = new Map();
  const winListeners = new Map();
  document.hidden = false;
  document.addEventListener = (type, fn) => {
    if (!docListeners.has(type)) docListeners.set(type, new Set());
    docListeners.get(type).add(fn);
  };
  document.removeEventListener = (type, fn) => {
    docListeners.get(type)?.delete(fn);
  };
  documentElement.addEventListener = (type, fn) => {
    if (!docElListeners.has(type)) docElListeners.set(type, new Set());
    docElListeners.get(type).add(fn);
  };
  documentElement.removeEventListener = (type, fn) => {
    docElListeners.get(type)?.delete(fn);
  };
  const win = {
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      winListeners.get(type)?.delete(fn);
    }
  };
  const emitDoc = (type, evt) => {
    for (const fn of [...(docListeners.get(type) || [])]) fn(evt);
  };
  const emitDocEl = (type, evt) => {
    for (const fn of [...(docElListeners.get(type) || [])]) fn(evt);
  };

  // Pre-seed a stale orphan hover card in document.body to verify ensureHoverCard cleans it up
  const orphanCard = makeEl('DIV', {
    className: 'pt-run-hover-card',
    attrs: { 'data-testid': 'agy-sidebar-hover-card', 'data-open': 'true' }
  });
  body.append(orphanCard);

  const row = makeEl('DIV', {
    className: 'agy-sidebar-row',
    rect: { left: 8, right: 244, top: 200, bottom: 232, width: 236, height: 32 }
  });
  const link = makeEl('A', { attrs: { href: '/c/c-207' }, textContent: 'Stuck Hover Row' });
  row.append(link);
  const nonRowArea = makeEl('DIV', { className: 'main-chat-area' });
  const groupAnchor = makeEl('A', {
    className: 'pt-run-item',
    rect: { left: 8, right: 244, top: 100, bottom: 140, width: 236, height: 40 }
  });
  const groupChild = makeEl('SPAN', { className: 'pt-run-title', textContent: 'Running Item' });
  groupAnchor.append(groupChild);
  body.append(row);
  body.append(nonRowArea);
  body.append(groupAnchor);

  const timers = [];
  let timerSeq = 1;
  let resolvePreview = null;
  let stateSlot = false;
  const context = vm.createContext({
    document,
    window: win,
    setTimeout: (fn, ms) => {
      const entry = { id: timerSeq++, fn, ms, cleared: false };
      timers.push(entry);
      return entry.id;
    },
    clearTimeout: id => {
      const found = timers.find(t => t.id === id);
      if (found) found.cleared = true;
    },
    React: {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useSyncExternalStore: (_, getSnap) => getSnap(),
      useState: init => [stateSlot, next => { stateSlot = typeof next === 'function' ? next(stateSlot) : next; }]
    }
  });
  vm.runInContext(monitorSrc, context);

  // CSS enforces visibility:hidden when closed and visibility:visible when data-open="true"
  const css = context.__agySidebarMonitorHelpers.buildStylesheet();
  assert.match(css, /\.pt-run-hover-card\{[^}]*visibility:hidden;[^}]*opacity:0;/);
  assert.match(css, /\.pt-run-hover-card\[data-open="true"\]\{[^}]*visibility:visible;[^}]*opacity:1;/);

  const now = Date.now();
  const runningList = [{
    id: 'c-grp',
    title: 'Running Item',
    projectId: 'p1',
    projectName: 'Proj',
    status: 'running',
    activeSubagents: 0,
    stepCount: 3,
    updatedAtMs: now
  }];
  const monitor = context.__agySidebarMonitor({
    document,
    window: win,
    adapter: {
      runningConversations: () => runningList,
      unreadConversations: () => [],
      conversationSummary: id => id === 'c-207'
        ? { id, title: 'Stuck Hover Row', projectId: 'p1', projectName: 'Proj', status: 'idle', activeSubagents: 0, stepCount: 10, updatedAtMs: now }
        : null,
      conversationDirectory: () => ({ byId: {} })
    },
    options: () => ({ enabled: true, language: 'en', sidebarRunningGroup: true, sidebarRunningBeam: false }),
    currentId: () => '',
    loadConversationPreview: () => new Promise(resolve => { resolvePreview = resolve; })
  });

  monitor.sync(true);
  // Zero idle pointermove listener before any hover starts
  assert.equal(docListeners.get('pointermove')?.size || 0, 0);

  // 1. 150ms cold-start timer race: leaving within 150ms cancels timer immediately and prevents zombie popup
  emitDoc('pointerover', { target: link });
  const t1 = timers.filter(t => t.ms === 150).at(-1);
  assert.ok(t1 && !t1.cleared);
  assert.equal(docListeners.get('pointermove')?.size || 0, 1, 'On-demand pointermove attached during pending hover');
  emitDoc('pointerout', { target: link, relatedTarget: nonRowArea });
  assert.equal(t1.cleared, true, 'Early pointerout within 150ms MUST cancel cold-start hoverTimer');
  assert.equal(docListeners.get('pointermove')?.size || 0, 0, 'pointermove detached after early cancel');
  // Even if timer callback were invoked anyway, it must be a no-op
  t1.fn();
  assert.equal(body.children.filter(el => el !== orphanCard && el.getAttribute?.('data-testid') === 'agy-sidebar-hover-card').length, 0);

  // 2. Stale 150ms timer when :hover is false does NOT open zombie card
  emitDoc('pointerover', { target: link });
  const t2 = timers.filter(t => t.ms === 150 && !t.cleared).at(-1);
  assert.ok(t2);
  row.setHovered(false);
  t2.fn();
  assert.equal(body.children.filter(el => el !== orphanCard && el.getAttribute?.('data-testid') === 'agy-sidebar-hover-card').length, 0);
  assert.equal(docListeners.get('pointermove')?.size || 0, 0);

  // 3. Valid hover opens card, removes stale orphan card, and guards async loadPreview().then()
  row.setHovered(true);
  emitDoc('pointerover', { target: link });
  const t3 = timers.filter(t => t.ms === 150 && !t.cleared).at(-1);
  assert.ok(t3);
  t3.fn();
  assert.equal(orphanCard.isConnected, false, 'Stale orphan .pt-run-hover-card must be removed');
  const cards = body.children.filter(el => el.getAttribute?.('data-testid') === 'agy-sidebar-hover-card');
  assert.equal(cards.length, 1);
  const card = cards[0];
  assert.equal(card.getAttribute('data-open'), 'true');
  assert.equal(docListeners.get('pointermove')?.size || 0, 1);

  // If pointer left (:hover becomes false) before async preview resolves, .then() dismisses card instead of re-rendering
  row.setHovered(false);
  resolvePreview?.({ turnCount: 2, turnNumber: 2, prompt: 'Late prompt', assistantPreview: 'Late reply', timeMs: now });
  await new Promise(r => setImmediate(r));
  assert.equal(card.getAttribute('data-open'), null, 'Late async preview resolution must dismiss card when :hover is false');
  assert.equal(docListeners.get('pointermove')?.size || 0, 0);

  // 4. On-demand pointermove bounding-rect guard: stays open within +2px tolerance, closes immediately outside
  row.setHovered(true);
  emitDoc('pointerover', { target: link });
  const t4 = timers.filter(t => t.ms === 150 && !t.cleared).at(-1);
  if (t4) t4.fn();
  assert.equal(card.getAttribute('data-open'), 'true');
  emitDoc('pointermove', { target: nonRowArea, clientX: 246, clientY: 234 }); // within +2px tolerance
  assert.equal(card.getAttribute('data-open'), 'true');
  emitDoc('pointermove', { target: nonRowArea, clientX: 300, clientY: 260 }); // outside rect
  assert.equal(card.getAttribute('data-open'), null);
  assert.equal(docListeners.get('pointermove')?.size || 0, 0);

  // 5. pointerover on non-row target dismisses BOTH native and group hover cards, while moving within .pt-run-item preserves group card
  emitDoc('pointerover', { target: link });
  assert.equal(card.getAttribute('data-open'), 'true');
  emitDoc('pointerover', { target: nonRowArea });
  assert.equal(card.getAttribute('data-open'), null);

  const itemNode = collectNodes(monitor.RunningGroup()).find(n => n.props?.['data-testid'] === 'agy-sidebar-running-item');
  itemNode.props.onPointerEnter({ currentTarget: groupAnchor });
  assert.equal(card.getAttribute('data-open'), 'true');
  // Moving inside the same .pt-run-item must keep the group hover card open
  emitDoc('pointerover', { target: groupChild });
  assert.equal(card.getAttribute('data-open'), 'true');
  // Moving onto non-row area dismisses the group hover card too
  emitDoc('pointerover', { target: nonRowArea });
  assert.equal(card.getAttribute('data-open'), null);

  // 6. pointercancel, documentElement mouseleave, visibilitychange, and disconnected anchor all dismiss cleanly
  itemNode.props.onFocus({ currentTarget: groupAnchor });
  assert.equal(card.getAttribute('data-open'), 'true');
  emitDoc('pointercancel', {});
  assert.equal(card.getAttribute('data-open'), null);

  itemNode.props.onFocus({ currentTarget: groupAnchor });
  assert.equal(card.getAttribute('data-open'), 'true');
  emitDocEl('mouseleave', {});
  assert.equal(card.getAttribute('data-open'), null);

  itemNode.props.onFocus({ currentTarget: groupAnchor });
  assert.equal(card.getAttribute('data-open'), 'true');
  document.hidden = false;
  emitDoc('visibilitychange', {});
  assert.equal(card.getAttribute('data-open'), 'true');
  document.hidden = true;
  emitDoc('visibilitychange', {});
  assert.equal(card.getAttribute('data-open'), null);
  document.hidden = false;

  itemNode.props.onFocus({ currentTarget: groupAnchor });
  assert.equal(card.getAttribute('data-open'), 'true');
  groupAnchor.isConnected = false;
  emitDoc('pointermove', { target: groupAnchor, clientX: 50, clientY: 120 });
  assert.equal(card.getAttribute('data-open'), null);

  monitor.dispose();
  assert.equal(docListeners.get('pointermove')?.size || 0, 0);
  assert.equal(docListeners.get('pointercancel')?.size || 0, 0);
  assert.equal(docElListeners.get('mouseleave')?.size || 0, 0);
});

test('Issue #202 Part 1: sidebarHideNativeSpinner hides RunningGroup .pt-run-spinner, ALL native spinners in a row, and active subtask/subagent <button data-testid="subagent-node"> spinners without touching nested action buttons', () => {
  const { document, makeEl, body, documentElement } = createMiniDom();

  const makeSvgSpinner = () => {
    const svg = makeEl('SVG', { rect: { width: 16, height: 16 } });
    for (let i = 0; i < 4; i++) svg.append(makeEl('CIRCLE'));
    return svg;
  };
  const makeGridSpinner = () => {
    const grid = makeEl('SPAN', { rect: { width: 14, height: 14 } });
    for (let i = 0; i < 4; i++) grid.append(makeEl('SPAN'));
    return grid;
  };

  // Row 1: Top-level running sidebar row with TWO native spinners (SVG + 4-dot HTML grid) + More options button
  const parentRow = makeEl('DIV', { className: 'agy-sidebar-row flex items-center' });
  const parentLink = makeEl('A', { attrs: { href: '/c/c-root' } });
  parentLink.append(makeEl('SPAN', { textContent: 'Parent Task' }));
  const parentSpinner1 = makeSvgSpinner();
  const parentSpinner2 = makeGridSpinner();
  parentLink.append(parentSpinner1);
  parentLink.append(parentSpinner2);
  const parentMoreBtn = makeEl('BUTTON', { attrs: { 'aria-label': 'More options' } });
  const parentMoreIcon = makeSvgSpinner();
  parentMoreBtn.append(parentMoreIcon);
  parentRow.append(parentLink);
  parentRow.append(parentMoreBtn);
  body.append(parentRow);

  // Row 2: Child conversation rendered as its own .agy-sidebar-row
  const childSidebarRow = makeEl('DIV', { className: 'agy-sidebar-row flex items-center' });
  const childLink = makeEl('A', { attrs: { href: '/c/sub-row' } });
  childLink.append(makeEl('SPAN', { textContent: 'Child Sidebar Task' }));
  const childRowSpinner = makeSvgSpinner();
  childLink.append(childRowSpinner);
  childSidebarRow.append(childLink);
  body.append(childSidebarRow);

  // Row 3: Leaf subagent node where the row container ITSELF is <button data-testid="subagent-node"> with spinner + nested stop action button
  const leafSubBtn = makeEl('BUTTON', { attrs: { 'data-testid': 'subagent-node', 'data-cascade-id': 'sub-leaf-run' } });
  const leafSpinner = makeSvgSpinner();
  const leafGridSpinner = makeGridSpinner();
  const leafStopBtn = makeEl('SPAN', { attrs: { role: 'button', 'aria-label': 'Stop subagent' } });
  const leafStopIcon = makeSvgSpinner();
  leafStopBtn.append(leafStopIcon);
  leafSubBtn.append(leafSpinner);
  leafSubBtn.append(makeEl('SPAN', { textContent: 'Leaf Worker' }));
  leafSubBtn.append(leafGridSpinner);
  leafSubBtn.append(leafStopBtn);
  body.append(leafSubBtn);

  // Row 4: Completed sibling <button data-testid="subagent-node"> that must NOT be hidden
  const doneSubBtn = makeEl('BUTTON', { attrs: { 'data-testid': 'subagent-node', 'data-cascade-id': 'sub-leaf-done' } });
  const doneSpinner = makeSvgSpinner();
  doneSubBtn.append(doneSpinner);
  doneSubBtn.append(makeEl('SPAN', { textContent: 'Done Worker' }));
  body.append(doneSubBtn);

  let opts = {
    enabled: true,
    language: 'zh-CN',
    sidebarRunningBeam: true,
    sidebarHideNativeSpinner: true,
    sidebarRunningGroup: true
  };
  let activeSubIds = ['c-root', 'sub-row', 'sub-leaf-run'];
  let stateSlot = false;
  const context = vm.createContext({
    document,
    setTimeout,
    clearTimeout,
    React: {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
      useSyncExternalStore: (_, getSnap) => getSnap(),
      useState: init => [stateSlot, next => { stateSlot = typeof next === 'function' ? next(stateSlot) : next; }]
    }
  });
  vm.runInContext(monitorSrc, context);

  // Verify CSS covers RunningGroup .pt-run-spinner and active subtask nodes
  const css = context.__agySidebarMonitorHelpers.buildStylesheet();
  assert.match(css, /html\[data-agy-sb-hide-spinner="true"\] \.pt-run-item\[data-agy-sb-running="true"\] \.pt-run-spinner/);
  assert.match(css, /html\[data-agy-sb-hide-spinner="true"\] \[data-agy-sb-subtask-active="true"\] \[data-agy-sb-native-spinner="true"\]/);

  // Direct helper check: findNativeSpinners finds ALL spinners inside <button data-testid="subagent-node"> without touching nested role="button"
  const foundInLeaf = context.__agySidebarMonitorHelpers.findNativeSpinners(leafSubBtn);
  assert.equal(foundInLeaf.length, 2);
  assert.equal(foundInLeaf.includes(leafSpinner), true);
  assert.equal(foundInLeaf.includes(leafGridSpinner), true);
  assert.equal(foundInLeaf.includes(leafStopIcon), false);

  const monitor = context.__agySidebarMonitor({
    document,
    adapter: {
      runningConversations: () => [
        { id: 'c-root', title: 'Parent Task', projectId: 'p1', projectName: 'Proj', status: 'running', activeSubagents: 2, stepCount: 10 }
      ],
      runningConversationIds: () => activeSubIds,
      subagents: () => [
        { id: 'sub-row', status: 'running' },
        { id: 'sub-leaf-run', status: 'running' },
        { id: 'sub-leaf-done', status: 'done' }
      ],
      conversationDirectory: () => ({ byId: {} })
    },
    options: () => opts,
    currentId: () => 'c-root'
  });

  // 1. With beamOn + sidebarHideNativeSpinner: true
  monitor.sync(true);
  assert.equal(documentElement.getAttribute('data-agy-sb-hide-spinner'), 'true');
  // Both native spinners in parentRow are marked, while More options icon stays untouched
  assert.equal(parentSpinner1.getAttribute('data-agy-sb-native-spinner'), 'true');
  assert.equal(parentSpinner2.getAttribute('data-agy-sb-native-spinner'), 'true');
  assert.equal(parentMoreIcon.getAttribute('data-agy-sb-native-spinner'), null);
  // Child sidebar row gets decorated and hides its spinner
  assert.equal(childSidebarRow.getAttribute('data-agy-sb-running'), 'true');
  assert.equal(childRowSpinner.getAttribute('data-agy-sb-native-spinner'), 'true');
  // Active leaf <button data-testid="subagent-node"> hides BOTH spinners without touching nested Stop action button
  assert.equal(leafSubBtn.getAttribute('data-agy-sb-subtask-active'), 'true');
  assert.equal(leafSpinner.getAttribute('data-agy-sb-native-spinner'), 'true');
  assert.equal(leafGridSpinner.getAttribute('data-agy-sb-native-spinner'), 'true');
  assert.equal(leafStopIcon.getAttribute('data-agy-sb-native-spinner'), null);
  // Completed sibling subagent node stays untouched
  assert.equal(doneSubBtn.getAttribute('data-agy-sb-subtask-active'), null);
  assert.equal(doneSpinner.getAttribute('data-agy-sb-native-spinner'), null);
  // RunningGroup keeps the "2 子任务" pill but hides custom .pt-run-spinner
  let groupNodes = collectNodes(monitor.RunningGroup());
  assert.ok(groupNodes.find(n => n.props?.['data-testid'] === 'agy-run-badge-subagents'));
  assert.equal(groupNodes.find(n => n.props?.['data-testid'] === 'agy-run-indicator-running'), undefined);

  // 2. Turning sidebarHideNativeSpinner OFF restores all native spinners AND RunningGroup .pt-run-spinner
  opts = { ...opts, sidebarHideNativeSpinner: false };
  monitor.sync(true);
  assert.equal(documentElement.getAttribute('data-agy-sb-hide-spinner'), null);
  assert.equal(parentSpinner1.getAttribute('data-agy-sb-native-spinner'), null);
  assert.equal(parentSpinner2.getAttribute('data-agy-sb-native-spinner'), null);
  assert.equal(childRowSpinner.getAttribute('data-agy-sb-native-spinner'), null);
  assert.equal(leafSubBtn.getAttribute('data-agy-sb-subtask-active'), null);
  assert.equal(leafSpinner.getAttribute('data-agy-sb-native-spinner'), null);
  assert.equal(leafGridSpinner.getAttribute('data-agy-sb-native-spinner'), null);
  groupNodes = collectNodes(monitor.RunningGroup());
  assert.ok(groupNodes.find(n => n.props?.['data-testid'] === 'agy-run-indicator-running'));

  // 3. Re-enable and verify dispose cleans up subtask nodes too
  opts = { ...opts, sidebarHideNativeSpinner: true };
  monitor.sync(true);
  assert.equal(leafSubBtn.getAttribute('data-agy-sb-subtask-active'), 'true');
  assert.equal(leafSpinner.getAttribute('data-agy-sb-native-spinner'), 'true');
  monitor.dispose();
  assert.equal(leafSubBtn.getAttribute('data-agy-sb-subtask-active'), null);
  assert.equal(leafSpinner.getAttribute('data-agy-sb-native-spinner'), null);
  assert.equal(childSidebarRow.getAttribute('data-agy-sb-running'), null);
});

