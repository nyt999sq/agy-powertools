import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readSync, unlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { atomicWriteFile, atomicWriteJson } from './atomic-fs.mjs';

export const CUSTOM_CSS_MAX_BYTES = 256 * 1024;
export const CUSTOM_CSS_THEMES_MAX_COUNT = 50;
export const CUSTOM_CSS_THEME_NAME_MAX_CHARS = 40;
export const THEME_INDEX_MAX_BYTES = 64 * 1024;
export const DEFAULT_CSS_THEME_ID = 'default';
export const CUSTOM_CSS_THEME_ID_RE = /^[a-z0-9][a-z0-9_-]{0,47}$/;
const WINDOWS_RESERVED_DEVICE_RE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;

const WARM_PAPER_CSS = [
  ':root, body, body[data-agy-theme] {',
  '  --background: #FAF7F2 !important;',
  '  --foreground: #2A2520 !important;',
  '  --card: #FFFFFF !important;',
  '  --card-foreground: #2A2520 !important;',
  '  --card-border: #E6DDD0 !important;',
  '  --card-edge: #D9CEBE !important;',
  '  --popover: #FFFDF9 !important;',
  '  --popover-foreground: #2A2520 !important;',
  '  --sidebar: #F2EDE4 !important;',
  '  --sidebar-foreground: #322C26 !important;',
  '  --sidebar-secondary: #EAE2D6 !important;',
  '  --sidebar-muted: #E6DDD0 !important;',
  '  --sidebar-accent: #E8DFD2 !important;',
  '  --sidebar-border: #DFD5C6 !important;',
  '  --secondary: #EFE8DC !important;',
  '  --secondary-foreground: #3B342C !important;',
  '  --muted: #F1EBE1 !important;',
  '  --muted-foreground: #6E655A !important;',
  '  --accent: #EAE1D3 !important;',
  '  --accent-foreground: #2A2520 !important;',
  '  --border: #E2D9CB !important;',
  '  --input: #D8CEBF !important;',
  '  --primary: #D97757 !important;',
  '  --primary-foreground: #FFFDF9 !important;',
  '  --ring: #D97757 !important;',
  '  --onyx-frame: #F2EDE4 !important;',
  '  --onyx-well: #EFE9DF !important;',
  '  --onyx-raised: #FFFFFF !important;',
  '  --onyx-selected: #E6DDD0 !important;',
  '  --onyx-key: #E2D8C8 !important;',
  '}',
  ':root.dark, body.dark, body[data-agy-theme].dark {',
  '  --background: #24221E !important;',
  '  --foreground: #EFE9DF !important;',
  '  --card: #2C2924 !important;',
  '  --card-foreground: #EFE9DF !important;',
  '  --card-border: #3E3931 !important;',
  '  --card-edge: #4A443B !important;',
  '  --popover: #302C27 !important;',
  '  --popover-foreground: #EFE9DF !important;',
  '  --sidebar: #1B1916 !important;',
  '  --sidebar-foreground: #E5DDD2 !important;',
  '  --sidebar-secondary: #26231F !important;',
  '  --sidebar-muted: #2B2722 !important;',
  '  --sidebar-accent: #312D27 !important;',
  '  --sidebar-border: #38332C !important;',
  '  --secondary: #302C26 !important;',
  '  --secondary-foreground: #E2DACF !important;',
  '  --muted: #2B2822 !important;',
  '  --muted-foreground: #A69C8F !important;',
  '  --accent: #35302A !important;',
  '  --accent-foreground: #EFE9DF !important;',
  '  --border: #3C372F !important;',
  '  --input: #474138 !important;',
  '  --primary: #D98A63 !important;',
  '  --primary-foreground: #1B1916 !important;',
  '  --ring: #D98A63 !important;',
  '  --onyx-frame: #1B1916 !important;',
  '  --onyx-well: #201E1A !important;',
  '  --onyx-raised: #2C2924 !important;',
  '  --onyx-selected: #38332C !important;',
  '  --onyx-key: #3D372F !important;',
  '}'
].join('\n');

const MORANDI_CSS = [
  ':root, body, body[data-agy-theme] {',
  '  --background: #EFF3F1 !important;',
  '  --foreground: #222B2A !important;',
  '  --card: #F8FAF9 !important;',
  '  --card-foreground: #222B2A !important;',
  '  --card-border: #D2DDD8 !important;',
  '  --card-edge: #C3D0CA !important;',
  '  --popover: #FAFDFB !important;',
  '  --popover-foreground: #222B2A !important;',
  '  --sidebar: #E3E9E6 !important;',
  '  --sidebar-foreground: #293332 !important;',
  '  --sidebar-secondary: #D8E1DD !important;',
  '  --sidebar-muted: #D5DFDA !important;',
  '  --sidebar-accent: #D7E1DC !important;',
  '  --sidebar-border: #CBD6D1 !important;',
  '  --secondary: #DFE7E3 !important;',
  '  --secondary-foreground: #2E3A38 !important;',
  '  --muted: #E3EBE7 !important;',
  '  --muted-foreground: #5C6B68 !important;',
  '  --accent: #D8E2DD !important;',
  '  --accent-foreground: #222B2A !important;',
  '  --border: #CFDAD5 !important;',
  '  --input: #C4D1CB !important;',
  '  --primary: #5A7D7C !important;',
  '  --primary-foreground: #F8FAF9 !important;',
  '  --ring: #5A7D7C !important;',
  '  --onyx-frame: #E3E9E6 !important;',
  '  --onyx-well: #E0E7E4 !important;',
  '  --onyx-raised: #F8FAF9 !important;',
  '  --onyx-selected: #D4DFDA !important;',
  '  --onyx-key: #CEDAD4 !important;',
  '}',
  ':root.dark, body.dark, body[data-agy-theme].dark {',
  '  --background: #181D20 !important;',
  '  --foreground: #E3EAEB !important;',
  '  --card: #20262A !important;',
  '  --card-foreground: #E3EAEB !important;',
  '  --card-border: #313B40 !important;',
  '  --card-edge: #3D494F !important;',
  '  --popover: #242B30 !important;',
  '  --popover-foreground: #E3EAEB !important;',
  '  --sidebar: #121619 !important;',
  '  --sidebar-foreground: #D7E0E2 !important;',
  '  --sidebar-secondary: #1B2125 !important;',
  '  --sidebar-muted: #1E2529 !important;',
  '  --sidebar-accent: #252E33 !important;',
  '  --sidebar-border: #2B353A !important;',
  '  --secondary: #22292E !important;',
  '  --secondary-foreground: #D5DFE1 !important;',
  '  --muted: #1E2529 !important;',
  '  --muted-foreground: #8FA0A6 !important;',
  '  --accent: #273036 !important;',
  '  --accent-foreground: #E3EAEB !important;',
  '  --border: #2F393F !important;',
  '  --input: #39454C !important;',
  '  --primary: #7BA6A8 !important;',
  '  --primary-foreground: #121619 !important;',
  '  --ring: #7BA6A8 !important;',
  '  --onyx-frame: #121619 !important;',
  '  --onyx-well: #151A1D !important;',
  '  --onyx-raised: #20262A !important;',
  '  --onyx-selected: #2A343A !important;',
  '  --onyx-key: #313C43 !important;',
  '}'
].join('\n');

export const BUILTIN_CSS_THEMES = Object.freeze({
  default: Object.freeze({
    id: 'default',
    builtin: true,
    isDefault: true,
    css: ''
  }),
  'warm-paper': Object.freeze({
    id: 'warm-paper',
    builtin: true,
    isDefault: false,
    css: WARM_PAPER_CSS
  }),
  morandi: Object.freeze({
    id: 'morandi',
    builtin: true,
    isDefault: false,
    css: MORANDI_CSS
  })
});

export const BUILTIN_CSS_THEME_IDS = Object.freeze(Object.keys(BUILTIN_CSS_THEMES));
export const BUILTIN_CSS_PRESET_IDS = Object.freeze(['warm-paper', 'morandi']);

export function normalizeCustomCss(css) {
  return typeof css === 'string' ? css.replaceAll('\r\n', '\n').toWellFormed() : '';
}

export function isValidCustomCssThemeId(id) {
  return typeof id === 'string' && CUSTOM_CSS_THEME_ID_RE.test(id) && !WINDOWS_RESERVED_DEVICE_RE.test(id);
}

export function isBuiltinCssThemeId(id) {
  return typeof id === 'string' && Object.hasOwn(BUILTIN_CSS_THEMES, id);
}

export function isValidUserCustomCssThemeId(id) {
  return isValidCustomCssThemeId(id) && !isBuiltinCssThemeId(id);
}

export function customCssThemesDir(dataDir) {
  return join(dataDir, 'themes');
}

export function customCssThemesIndexPath(dataDir) {
  return join(customCssThemesDir(dataDir), 'index.json');
}

export function customCssThemePath(dataDir, themeId = DEFAULT_CSS_THEME_ID) {
  if (!isValidCustomCssThemeId(themeId)) {
    throw new Error('Invalid custom CSS theme ID');
  }
  if (themeId === DEFAULT_CSS_THEME_ID) {
    return join(dataDir, 'custom.css');
  }
  const themesDir = customCssThemesDir(dataDir);
  const filePath = join(themesDir, `${themeId}.css`);
  if (dirname(resolve(filePath)) !== resolve(themesDir)) {
    throw new Error('Invalid custom CSS theme path');
  }
  return filePath;
}

function inspectThemesDir(dataDir) {
  const dirPath = customCssThemesDir(dataDir);
  const st = lstatSync(dirPath, { throwIfNoEntry: false });
  if (!st) return { status: 'missing', path: dirPath };
  if (st.isSymbolicLink()) return { status: 'symlink', path: dirPath };
  if (!st.isDirectory()) return { status: 'not-dir', path: dirPath };
  return { status: 'ok', path: dirPath, stat: st };
}

function ensureSafeThemesDir(dataDir) {
  const before = inspectThemesDir(dataDir);
  if (before.status === 'symlink') {
    throw new Error('Custom CSS themes directory must not be a symbolic link');
  }
  if (before.status === 'not-dir') {
    throw new Error('Custom CSS themes path must be a directory');
  }
  if (before.status === 'missing') {
    mkdirSync(before.path, { recursive: true });
    const after = inspectThemesDir(dataDir);
    if (after.status === 'symlink') {
      throw new Error('Custom CSS themes directory must not be a symbolic link');
    }
    if (after.status !== 'ok') {
      throw new Error('Custom CSS themes path must be a directory');
    }
  }
  return before.path;
}

function readFileSafe(filePath, maxBytes = CUSTOM_CSS_MAX_BYTES) {
  let fd;
  try {
    const before = lstatSync(filePath, { throwIfNoEntry: false });
    if (!before) return { status: 'missing', content: '' };
    if (before.isSymbolicLink() || !before.isFile()) {
      return { status: 'invalid', reason: before.isSymbolicLink() ? 'symlink' : 'not-file', content: '' };
    }
    fd = openSync(filePath, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
    const st = fstatSync(fd);
    if (!st.isFile() || st.size > maxBytes) {
      return { status: 'invalid', reason: st.size > maxBytes ? 'oversized' : 'not-file', content: '' };
    }
    // Windows lacks O_NOFOLLOW; re-verify path and opened inode/device before reading.
    const after = lstatSync(filePath, { throwIfNoEntry: false });
    if (!after || after.isSymbolicLink() || !after.isFile() ||
        [before, after].some(entry => entry.dev !== st.dev || entry.ino !== st.ino)) {
      return { status: 'invalid', reason: 'changed', content: '' };
    }
    const buffer = Buffer.allocUnsafe(maxBytes + 1);
    let bytes = 0;
    while (bytes < buffer.length) {
      const count = readSync(fd, buffer, bytes, buffer.length - bytes, null);
      if (count === 0) break;
      bytes += count;
    }
    if (bytes > maxBytes) {
      return { status: 'invalid', reason: 'oversized', content: '' };
    }
    return { status: 'ok', content: buffer.toString('utf8', 0, bytes) };
  } catch (err) {
    if (err?.code === 'ENOENT') return { status: 'missing', content: '' };
    return { status: 'invalid', reason: err?.code || 'error', content: '' };
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

function writeCssFileSafe(dataDir, themeId, css) {
  if (typeof css !== 'string') throw new TypeError('Custom CSS must be a string');
  const normalized = normalizeCustomCss(css);
  const bytes = Buffer.byteLength(normalized, 'utf8');
  if (bytes > CUSTOM_CSS_MAX_BYTES) throw new Error('Custom CSS exceeds 256 KB limit');
  const filePath = customCssThemePath(dataDir, themeId);
  if (themeId !== DEFAULT_CSS_THEME_ID) {
    const themesDir = ensureSafeThemesDir(dataDir);
    if (dirname(resolve(filePath)) !== resolve(themesDir)) {
      throw new Error('Invalid custom CSS theme path');
    }
  }
  const st = lstatSync(filePath, { throwIfNoEntry: false });
  if (st?.isSymbolicLink()) {
    throw new Error('Custom CSS path must not be a symbolic link');
  }
  if (st && !st.isFile()) {
    throw new Error('Custom CSS path must be a regular file');
  }
  atomicWriteFile(filePath, normalized);
  return { css: normalized, path: filePath, bytes };
}

function validateThemeName(rawName) {
  if (typeof rawName !== 'string') throw new TypeError('Theme name must be a string');
  const trimmed = rawName.trim().toWellFormed();
  if (!trimmed) throw new Error('Theme name cannot be empty');
  if (CONTROL_CHARS_RE.test(trimmed)) throw new Error('Theme name contains invalid characters');
  if (trimmed.length > CUSTOM_CSS_THEME_NAME_MAX_CHARS) {
    throw new Error(`Theme name must be ${CUSTOM_CSS_THEME_NAME_MAX_CHARS} characters or fewer`);
  }
  return trimmed;
}

function isValidStoredThemeName(rawName) {
  if (typeof rawName !== 'string') return false;
  const trimmed = rawName.trim();
  return Boolean(trimmed) && trimmed.length <= CUSTOM_CSS_THEME_NAME_MAX_CHARS && !CONTROL_CHARS_RE.test(trimmed);
}

function readUserThemeEntries(dataDir) {
  const dirState = inspectThemesDir(dataDir);
  if (dirState.status !== 'ok') return [];
  const res = readFileSafe(customCssThemesIndexPath(dataDir), THEME_INDEX_MAX_BYTES);
  if (res.status !== 'ok') return [];
  let parsed;
  try {
    parsed = JSON.parse(res.content);
  } catch {
    return [];
  }
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.themes)) return [];
  const seen = new Set();
  const entries = [];
  for (const raw of parsed.themes) {
    if (entries.length >= CUSTOM_CSS_THEMES_MAX_COUNT) break;
    if (!raw || typeof raw !== 'object') continue;
    const id = typeof raw.id === 'string' ? raw.id : '';
    if (!isValidUserCustomCssThemeId(id) || seen.has(id)) continue;
    if (!isValidStoredThemeName(raw.name)) continue;
    seen.add(id);
    entries.push({ id, name: raw.name.trim().toWellFormed() });
  }
  return entries;
}

function writeUserThemeEntries(dataDir, entries) {
  const themesDir = ensureSafeThemesDir(dataDir);
  const indexPath = join(themesDir, 'index.json');
  const st = lstatSync(indexPath, { throwIfNoEntry: false });
  if (st?.isSymbolicLink()) {
    throw new Error('Custom CSS theme index must not be a symbolic link');
  }
  if (st && !st.isFile()) {
    throw new Error('Custom CSS theme index must be a regular file');
  }
  atomicWriteJson(indexPath, {
    version: 1,
    themes: entries.map(({ id, name }) => ({ id, name }))
  });
}

function isBuiltinPresetModified(dataDir, themeId) {
  if (!BUILTIN_CSS_PRESET_IDS.includes(themeId)) return false;
  const dirState = inspectThemesDir(dataDir);
  if (dirState.status !== 'ok') return false;
  const res = readFileSafe(customCssThemePath(dataDir, themeId), CUSTOM_CSS_MAX_BYTES);
  if (res.status !== 'ok') return false;
  return normalizeCustomCss(res.content) !== normalizeCustomCss(BUILTIN_CSS_THEMES[themeId].css);
}

export function listCustomCssThemes(dataDir) {
  const builtins = BUILTIN_CSS_THEME_IDS.map(id => {
    const meta = BUILTIN_CSS_THEMES[id];
    return {
      id,
      name: '',
      builtin: true,
      isDefault: meta.isDefault,
      path: customCssThemePath(dataDir, id),
      modified: isBuiltinPresetModified(dataDir, id)
    };
  });
  const users = readUserThemeEntries(dataDir).map(({ id, name }) => ({
    id,
    name,
    builtin: false,
    isDefault: false,
    path: customCssThemePath(dataDir, id),
    modified: false
  }));
  return [...builtins, ...users];
}

export function resolveCustomCssTheme(dataDir, themeId = DEFAULT_CSS_THEME_ID) {
  const themes = listCustomCssThemes(dataDir);
  const requested = typeof themeId === 'string' && themeId ? themeId : DEFAULT_CSS_THEME_ID;
  const found = themes.find(item => item.id === requested);
  const active = found || themes[0];
  return {
    ...active,
    fallback: !found && requested !== DEFAULT_CSS_THEME_ID,
    themes
  };
}

export function loadThemeCss(dataDir, themeId = DEFAULT_CSS_THEME_ID, { materialize = false } = {}) {
  const resolved = resolveCustomCssTheme(dataDir, themeId);
  const activeId = resolved.id;
  const filePath = resolved.path;
  let css = '';
  let modified = false;

  if (activeId === DEFAULT_CSS_THEME_ID) {
    const res = readFileSafe(filePath, CUSTOM_CSS_MAX_BYTES);
    css = res.status === 'ok' ? res.content : '';
  } else if (resolved.builtin) {
    const builtinCss = BUILTIN_CSS_THEMES[activeId].css;
    const dirState = inspectThemesDir(dataDir);
    if (dirState.status === 'symlink' || dirState.status === 'not-dir') {
      css = '';
    } else if (dirState.status === 'missing') {
      css = builtinCss;
      if (materialize) {
        try {
          writeCssFileSafe(dataDir, activeId, builtinCss);
        } catch {}
      }
    } else {
      const res = readFileSafe(filePath, CUSTOM_CSS_MAX_BYTES);
      if (res.status === 'ok') {
        css = res.content;
        modified = normalizeCustomCss(css) !== normalizeCustomCss(builtinCss);
      } else if (res.status === 'missing') {
        css = builtinCss;
        if (materialize) {
          try {
            writeCssFileSafe(dataDir, activeId, builtinCss);
          } catch {}
        }
      } else {
        css = '';
      }
    }
  } else {
    const dirState = inspectThemesDir(dataDir);
    if (dirState.status === 'ok') {
      const res = readFileSafe(filePath, CUSTOM_CSS_MAX_BYTES);
      css = res.status === 'ok' ? res.content : '';
    }
  }

  const builtinCss = resolved.builtin ? BUILTIN_CSS_THEMES[activeId].css : '';
  const themes = resolved.themes.map(item => (item.id === activeId ? { ...item, modified } : item));
  return {
    ok: true,
    themeId: activeId,
    theme: {
      id: activeId,
      name: resolved.name,
      builtin: resolved.builtin,
      isDefault: resolved.isDefault,
      path: filePath,
      modified
    },
    css,
    path: filePath,
    bytes: Buffer.byteLength(css, 'utf8'),
    maxBytes: CUSTOM_CSS_MAX_BYTES,
    modified,
    builtin: resolved.builtin,
    builtinCss,
    fallback: resolved.fallback,
    themes
  };
}

export function saveThemeCss(dataDir, themeId = DEFAULT_CSS_THEME_ID, css) {
  if (!isValidCustomCssThemeId(themeId)) {
    throw new Error('Invalid custom CSS theme ID');
  }
  const themes = listCustomCssThemes(dataDir);
  const existing = themes.find(item => item.id === themeId);
  if (!existing) {
    throw new Error('Custom CSS theme not found');
  }
  const written = writeCssFileSafe(dataDir, themeId, css);
  const builtinCss = existing.builtin ? BUILTIN_CSS_THEMES[themeId].css : '';
  const modified = BUILTIN_CSS_PRESET_IDS.includes(themeId)
    ? normalizeCustomCss(written.css) !== normalizeCustomCss(builtinCss)
    : false;
  const nextThemes = listCustomCssThemes(dataDir);
  return {
    ok: true,
    themeId,
    theme: {
      ...existing,
      modified
    },
    css: written.css,
    path: written.path,
    bytes: written.bytes,
    maxBytes: CUSTOM_CSS_MAX_BYTES,
    modified,
    builtin: existing.builtin,
    builtinCss,
    themes: nextThemes
  };
}

export function resetBuiltinThemeCss(dataDir, themeId) {
  if (!isBuiltinCssThemeId(themeId)) {
    throw new Error('Only built-in themes can be reset');
  }
  const builtinCss = BUILTIN_CSS_THEMES[themeId].css;
  const written = writeCssFileSafe(dataDir, themeId, builtinCss);
  const themes = listCustomCssThemes(dataDir);
  const meta = BUILTIN_CSS_THEMES[themeId];
  return {
    ok: true,
    themeId,
    theme: {
      id: themeId,
      name: '',
      builtin: true,
      isDefault: meta.isDefault,
      path: written.path,
      modified: false
    },
    css: written.css,
    path: written.path,
    bytes: written.bytes,
    maxBytes: CUSTOM_CSS_MAX_BYTES,
    modified: false,
    builtin: true,
    builtinCss,
    themes
  };
}

function generateUniqueThemeId(dataDir, name, existingIds) {
  const rawSlug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);

  const isAvailable = candidate => {
    if (!isValidUserCustomCssThemeId(candidate) || existingIds.has(candidate)) return false;
    const p = customCssThemePath(dataDir, candidate);
    return !lstatSync(p, { throwIfNoEntry: false });
  };

  if (rawSlug) {
    const base = isValidUserCustomCssThemeId(rawSlug) ? rawSlug : `theme-${rawSlug}`.slice(0, 40);
    if (isAvailable(base)) return base;
    for (let i = 2; i < 1000; i++) {
      const candidate = `${base.slice(0, 42)}-${i}`;
      if (isAvailable(candidate)) return candidate;
    }
  }
  for (let i = 1; i < 10000; i++) {
    const candidate = `theme-${i}`;
    if (isAvailable(candidate)) return candidate;
  }
  throw new Error('Could not allocate unique theme ID');
}

export function createCustomCssTheme(dataDir, input) {
  const opts = typeof input === 'string' ? { name: input } : (input && typeof input === 'object' ? input : {});
  const name = validateThemeName(opts.name);
  ensureSafeThemesDir(dataDir);
  const indexPath = customCssThemesIndexPath(dataDir);
  if (lstatSync(indexPath, { throwIfNoEntry: false })?.isSymbolicLink()) {
    throw new Error('Custom CSS theme index must not be a symbolic link');
  }
  const existingEntries = readUserThemeEntries(dataDir);
  if (existingEntries.length >= CUSTOM_CSS_THEMES_MAX_COUNT) {
    throw new Error(`Custom theme limit reached (max ${CUSTOM_CSS_THEMES_MAX_COUNT})`);
  }
  const existingIds = new Set(existingEntries.map(e => e.id));
  let id;
  if (opts.id !== undefined) {
    if (isBuiltinCssThemeId(opts.id)) {
      throw new Error('Theme ID is reserved for built-in themes');
    }
    if (!isValidUserCustomCssThemeId(opts.id)) {
      throw new Error('Invalid custom CSS theme ID');
    }
    if (existingIds.has(opts.id)) {
      throw new Error('Custom CSS theme ID already exists');
    }
    id = opts.id;
  } else {
    id = generateUniqueThemeId(dataDir, name, existingIds);
  }
  const safeComment = name.replaceAll('*/', '* /');
  const initialCss = typeof opts.css === 'string' ? opts.css : `/* ${safeComment} */\n`;
  const written = writeCssFileSafe(dataDir, id, initialCss);
  try {
    writeUserThemeEntries(dataDir, [...existingEntries, { id, name }]);
  } catch (err) {
    try {
      const st = lstatSync(written.path, { throwIfNoEntry: false });
      if (st && !st.isSymbolicLink() && st.isFile()) unlinkSync(written.path);
    } catch {}
    throw err;
  }
  const themes = listCustomCssThemes(dataDir);
  return {
    ok: true,
    themeId: id,
    theme: {
      id,
      name,
      builtin: false,
      isDefault: false,
      path: written.path,
      modified: false
    },
    css: written.css,
    path: written.path,
    bytes: written.bytes,
    maxBytes: CUSTOM_CSS_MAX_BYTES,
    modified: false,
    builtin: false,
    builtinCss: '',
    themes
  };
}

export function deleteCustomCssTheme(dataDir, themeId) {
  if (isBuiltinCssThemeId(themeId)) {
    throw new Error('Built-in themes cannot be deleted');
  }
  if (!isValidUserCustomCssThemeId(themeId)) {
    throw new Error('Invalid custom CSS theme ID');
  }
  const dirState = inspectThemesDir(dataDir);
  if (dirState.status === 'symlink') {
    throw new Error('Custom CSS themes directory must not be a symbolic link');
  }
  if (dirState.status !== 'ok') {
    throw new Error('Custom CSS theme not found');
  }
  const indexPath = customCssThemesIndexPath(dataDir);
  if (lstatSync(indexPath, { throwIfNoEntry: false })?.isSymbolicLink()) {
    throw new Error('Custom CSS theme index must not be a symbolic link');
  }
  const existingEntries = readUserThemeEntries(dataDir);
  const idx = existingEntries.findIndex(entry => entry.id === themeId);
  if (idx === -1) {
    throw new Error('Custom CSS theme not found');
  }
  const cssPath = customCssThemePath(dataDir, themeId);
  const cssStat = lstatSync(cssPath, { throwIfNoEntry: false });
  if (cssStat?.isSymbolicLink()) {
    throw new Error('Custom CSS path must not be a symbolic link');
  }
  if (cssStat && !cssStat.isFile()) {
    throw new Error('Custom CSS path must be a regular file');
  }
  const nextEntries = existingEntries.filter(entry => entry.id !== themeId);
  writeUserThemeEntries(dataDir, nextEntries);
  if (cssStat?.isFile()) {
    const afterStat = lstatSync(cssPath, { throwIfNoEntry: false });
    if (afterStat && !afterStat.isSymbolicLink() && afterStat.isFile()) {
      unlinkSync(cssPath);
    }
  }
  return {
    ok: true,
    deletedId: themeId,
    themes: listCustomCssThemes(dataDir)
  };
}

export function customCssFileStamp(filePath) {
  try {
    const st = lstatSync(filePath);
    if (st.isSymbolicLink() || !st.isFile()) return '';
    return `${st.dev}:${st.ino}:${st.mode}:${st.mtimeMs}:${st.ctimeMs}:${st.size}`;
  } catch {
    return '';
  }
}

export function themeCssFileStamp(dataDir, themeId = DEFAULT_CSS_THEME_ID) {
  const resolved = resolveCustomCssTheme(dataDir, themeId);
  if (resolved.id !== DEFAULT_CSS_THEME_ID && inspectThemesDir(dataDir).status !== 'ok') {
    return `${resolved.id}|`;
  }
  return `${resolved.id}|${customCssFileStamp(resolved.path)}`;
}
