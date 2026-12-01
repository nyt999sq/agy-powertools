import { renderAsync } from 'docx-preview';

const HTML_NS = 'http://www.w3.org/1999/xhtml';
const SVG_NS = 'http://www.w3.org/2000/svg';
const MATH_NS = 'http://www.w3.org/1998/Math/MathML';
const TAGS = new Map([
  [HTML_NS, new Set('style section article header footer aside div p span a img br hr table colgroup col thead tbody tfoot tr td th ul ol li sup sub strong em b i u s ins del h1 h2 h3 h4 h5 h6'.split(' '))],
  [SVG_NS, new Set('svg g path rect circle ellipse line polygon polyline image text tspan'.split(' '))],
  [MATH_NS, new Set('math mrow mi mn mo mtext ms mspace mfrac msqrt mroot msub msup msubsup munder mover munderover mtable mtr mtd mfenced menclose mpadded'.split(' '))]
]);
const HTML_ATTRS = new Set(['title', 'alt', 'colspan', 'rowspan', 'width', 'height', 'start', 'value', 'dir', 'lang']);
const SVG_ATTRS = new Set('x y x1 y1 x2 y2 cx cy r rx ry width height viewBox d points transform fill fill-opacity stroke stroke-width stroke-opacity stroke-dasharray stroke-linecap stroke-linejoin opacity preserveAspectRatio'.split(' '));
const MATH_ATTRS = new Set('display accent accentunder stretchy fence separator rowalign columnalign mathvariant width height depth lspace rspace'.split(' '));
const CSS_PROPERTIES = new Set((
  'background background-color border border-top border-bottom border-left border-right border-width border-style border-color ' +
  'border-top-width border-bottom-width border-left-width border-right-width border-top-color border-bottom-color border-left-color border-right-color ' +
  'border-top-style border-bottom-style border-left-style border-right-style border-collapse border-spacing box-sizing box-shadow ' +
  'color direction display flex flex-flow flex-direction align-items justify-content flex-wrap flex-grow flex-shrink flex-basis ' +
  'font font-family font-size font-style font-weight font-variant font-variant-caps hyphens letter-spacing line-height ' +
  'height width min-height min-width max-height max-width margin margin-top margin-bottom margin-left margin-right ' +
  'padding padding-top padding-bottom padding-left padding-right position top left right bottom vertical-align overflow overflow-wrap ' +
  'white-space word-break word-spacing text-align text-align-last text-decoration text-decoration-color text-decoration-line ' +
  'text-decoration-style text-transform text-indent text-shadow text-underline-position ' +
  'tab-size list-style-position list-style-type counter-reset counter-set counter-increment content ' +
  'break-before break-after break-inside page-break-before page-break-after page-break-inside table-layout ' +
  'column-count column-gap column-rule ' +
  'transform transform-origin clip-path opacity fill stroke z-index'
).split(' '));
const CSS_FUNCTIONS = new Set('rgb rgba hsl hsla calc min max clamp counter counters scale scaleX scaleY translate translateX translateY rotate matrix rect inset var'.toLowerCase().split(' '));
const cssThemeVar = /^--docx-(?:[\w-]+-color|(?:major|minor)[\w-]*-font)$/i;
const docxClass = /^agy-docx[\w-]*$/;

/**
 * Anchor navigation permits only document fragments and explicit web/mail
 * schemes. Images use a separate policy that permits embedded raster data.
 */
export function sanitizeOfficeUrl(raw) {
  const value = String(raw || '').trim();
  if (!value || /[\x00-\x20\x7f\\]/.test(value)) return '';
  if (value.startsWith('#')) return value;
  if (!/^(?:https?:\/\/|mailto:)/i.test(value)) return '';
  try {
    const url = new URL(value);
    return !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function safeEmbeddedImage(value) {
  return /^data:image\/(?:png|jpeg|jpg|gif|webp|bmp|tiff|x-ms-bmp);base64,[a-z0-9+/]+={0,2}$/i.test(value);
}

function safeCssValue(value) {
  if (!value || /[\\{};<>@\x00-\x08\x0b-\x1f\x7f]/.test(value)) return false;
  if (/\b(?:url|expression|image-set|src|attr)\s*\(/i.test(value)) return false;
  for (const match of value.matchAll(/(?<![\w-])([\w-]+)\s*\(/g)) {
    if (!CSS_FUNCTIONS.has(match[1].toLowerCase())) return false;
    if (match[1].toLowerCase() === 'var') {
      const namedVariable = /^\(\s*(--[\w-]+)\s*(?:[),])/.exec(value.slice(match.index + match[0].length - 1));
      if (!namedVariable || !cssThemeVar.test(namedVariable[1])) return false;
    }
  }
  return true;
}

function stripCssComments(css) {
  const segments = [];
  let cursor = 0;
  for (let start = css.indexOf('/*', cursor); start !== -1; start = css.indexOf('/*', cursor)) {
    segments.push(css.slice(cursor, start));
    const end = css.indexOf('*/', start + 2);
    if (end === -1) return segments.join('');
    cursor = end + 2;
  }
  segments.push(css.slice(cursor));
  return segments.join('');
}

function sanitizeDeclarations(css, scope) {
  const output = [];
  for (const declaration of css.split(';')) {
    const colon = declaration.indexOf(':');
    if (colon < 0) continue;
    const name = declaration.slice(0, colon).trim();
    const property = name.toLowerCase();
    const value = declaration.slice(colon + 1).trim();
    if (!CSS_PROPERTIES.has(property) && !cssThemeVar.test(name)) continue;
    if (!safeCssValue(value)) continue;
    if (property === 'position' && !/^(?:static|relative|absolute)$/i.test(value)) continue;
    const scopeVariable = variable => '--' + scope + '-' + variable.slice(2);
    const safeName = cssThemeVar.test(name) ? scopeVariable(name) : name;
    const safeValue = value.replace(/--docx-[\w-]+/gi, variable => cssThemeVar.test(variable) ? scopeVariable(variable) : variable);
    output.push(safeName + ': ' + safeValue);
  }
  return output.join('; ');
}

function sanitizeStylesheet(css, scope) {
  const output = [];
  const rules = stripCssComments(css).split('}');
  rules.pop();
  for (const rule of rules) {
    const open = rule.indexOf('{');
    if (open < 0 || open !== rule.lastIndexOf('{')) continue;
    const rawSelectors = rule.slice(0, open).split(';').at(-1);
    const declarations = rule.slice(open + 1);
    const selectors = rawSelectors.trim().split(',').map(s => s.trim());
    if (!selectors.every(selector => selector === ':root' ||
        (/^[\p{L}\p{N}_ .:>+~-]+$/u.test(selector) && /(?:^|[\s>+~.])agy-docx[\w-]*/.test(selector)))) continue;
    const safe = sanitizeDeclarations(declarations, scope);
    if (safe) output.push(selectors.map(s => s === ':root' ? '.' + scope : '.' + scope + ' ' + s).join(', ') + ' {' + safe + '}');
  }
  return output.join('\n');
}

export function sanitizeOfficeContainer(root, scope) {
  if (!/^[a-z][\w-]*$/i.test(scope)) throw new Error('Invalid DOCX style scope');
  for (const el of root.querySelectorAll('*')) {
    const tag = el.localName;
    const namespace = el.namespaceURI;
    if (!TAGS.get(namespace)?.has(tag)) {
      el.remove();
      continue;
    }
    if (tag === 'style') {
      for (const attr of Array.from(el.attributes)) el.removeAttributeNode(attr);
      el.textContent = sanitizeStylesheet(el.textContent || '', scope);
      continue;
    }
    for (const attr of Array.from(el.attributes)) {
      const { name, value } = attr;
      let safe = '';
      if (attr.namespaceURI) {
        // Namespaced attributes have different parsing rules after import.
      } else if (name === 'class') {
        safe = value.split(/\s+/).filter(cls => docxClass.test(cls)).join(' ');
      } else if (name === 'style') {
        safe = sanitizeDeclarations(stripCssComments(value), scope);
      } else if (name === 'id' && namespace === HTML_NS) {
        if (/^[\w.-]+$/.test(value)) safe = scope + '-' + value;
      } else if (name === 'href' && namespace === HTML_NS && tag === 'a') {
        safe = sanitizeOfficeUrl(value);
        if (safe.startsWith('#')) safe = /^[\w.-]+$/.test(safe.slice(1)) ? '#' + scope + '-' + safe.slice(1) : '';
      } else if ((name === 'src' && namespace === HTML_NS && tag === 'img') ||
                 (name === 'href' && namespace === SVG_NS && tag === 'image')) {
        if (safeEmbeddedImage(value)) safe = value;
      } else if (namespace === HTML_NS && HTML_ATTRS.has(name)) {
        safe = value;
      } else if ((namespace === SVG_NS && SVG_ATTRS.has(name) || namespace === MATH_NS && MATH_ATTRS.has(name)) &&
                 safeCssValue(value)) {
        safe = value;
      }
      if (!safe) el.removeAttributeNode(attr);
      else if (safe !== value) el.setAttribute(name, safe);
    }
    if (namespace === HTML_NS && tag === 'a' && /^(?:https?:|mailto:)/i.test(el.getAttribute('href') || '')) {
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener noreferrer');
    }
  }
  return root;
}



const PUA_SYMBOL_MAP = new Map([
  [0xf0b7, '\u2022'], [0xf09f, '\u2022'], [0xf06c, '\u2022'], [0xf0a0, '\u2022'],
  [0xf06f, '\u25e6'], [0xf0a1, '\u25e6'],
  [0xf0a7, '\u25aa'], [0xf06e, '\u25aa'], [0xf071, '\u25aa'], [0xf070, '\u25aa'],
  [0xf0a8, '\u25ab'], [0xf072, '\u25ab'],
  [0xf076, '\u25c6'], [0xf075, '\u25c6'], [0xf0b2, '\u25c6'],
  [0xf0d8, '\u25b8'], [0xf0e8, '\u25b8'], [0xf0de, '\u25b8'], [0xf0ae, '\u25b8'], [0xf02a, '\u25b8'],
  [0xf0fc, '\u2713'], [0xf0fe, '\u2611'], [0xf0fb, '\u2717'], [0xf0fd, '\u2612'],
  [0xf0be, '\u2013'], [0xf02d, '\u2013'], [0xf096, '\u2013'],
  [0xf0b0, '\u00b0'], [0xf0b1, '\u00b1'], [0xf0b4, '\u00d7'], [0xf0b8, '\u00f7'],
  [0xf0b3, '\u2265'], [0xf0a3, '\u2264'], [0xf0b9, '\u2260'], [0xf0bb, '\u2248'], [0xf0a5, '\u221e']
]);

const WINGDINGS_ASCII_MAP = new Map([
  ['§', '\u25aa'],
  ['n', '\u25aa'],
  ['l', '\u2022'],
  ['o', '\u25ab'],
  ['v', '\u25c6'],
  ['q', '\u25ab'],
  ['ü', '\u2713']
]);

const SYMBOL_FONT_RE = /(?:Symbol|Wingdings(?:\s*[23])?|Webdings)/i;

function mapPuaCharCode(code) {
  return PUA_SYMBOL_MAP.get(code) || '\u2022';
}

export function normalizeWordSymbolText(text, fontHint = '') {
  const raw = String(text || '');
  if (!raw) return raw;
  let out = raw.replace(/[\uf000-\uf0ff]/g, ch => mapPuaCharCode(ch.charCodeAt(0)));
  if (SYMBOL_FONT_RE.test(fontHint) && out.length === 1 && WINGDINGS_ASCII_MAP.has(out)) {
    out = WINGDINGS_ASCII_MAP.get(out);
  }
  return out;
}

/**
 * 规范化 docx-preview 生成的列表与符号字体样式，消除跨平台 PUA 方框并修复伪元素间距。
 * @param {string} cssText
 * @returns {string}
 */
export function normalizeWordSymbolCss(cssText) {
  let out = String(cssText || '');
  if (!out) return out;
  out = out.replace(/[\uf000-\uf0ff]/g, ch => mapPuaCharCode(ch.charCodeAt(0)));
  out = out.replace(/\\(?:00)?f0([0-9a-f]{2})\s?/gi, (_, hex) => {
    const code = Number.parseInt(`f0${hex}`, 16);
    return mapPuaCharCode(code);
  });
  out = out.replace(/\{[^{}]*\}/g, block => {
    let next = block;
    if (SYMBOL_FONT_RE.test(next)) {
      next = next.replace(/content\s*:\s*(['"])([^'"]*)\1/gi, (full, q, inner) => {
        const replaced = inner.replace(/^(.)(\\9|\\00a0|\\a0)?$/i, (_, ch, tail = '') => {
          return `${WINGDINGS_ASCII_MAP.get(ch) || ch}${tail}`;
        });
        return `content: ${q}${replaced}${q}`;
      });
    }
    next = next.replace(/font-family\s*:\s*['"]?(?:Symbol|Wingdings(?:\s*[23])?|Webdings)['"]?/gi, 'font-family: system-ui, -apple-system, "Segoe UI", sans-serif');
    next = next.replace(/(content\s*:\s*['"][^'"]*?)\\9([^'"]*['"])/gi, '$1  $2');
    return next;
  });
  return out;
}

function walkTextNodes(node, visit) {
  if (!node) return;
  if (node.nodeType === 3) {
    visit(node);
    return;
  }
  const children = node.childNodes;
  if (!children) return;
  for (let i = 0; i < children.length; i++) {
    walkTextNodes(children[i], visit);
  }
}

/**
 * 将容器内的 Word 私有符号字体及字符统一规范化为标准跨平台 Unicode 字符。
 * @param {Element|DocumentFragment|null} root
 */
export function normalizeWordSymbols(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return root;
  for (const styleEl of Array.from(root.querySelectorAll('style'))) {
    styleEl.textContent = normalizeWordSymbolCss(styleEl.textContent || '');
  }
  for (const el of Array.from(root.querySelectorAll('[style]'))) {
    const styleText = el.getAttribute?.('style') || '';
    if (SYMBOL_FONT_RE.test(styleText)) {
      const fontHint = styleText;
      walkTextNodes(el, textNode => {
        textNode.nodeValue = normalizeWordSymbolText(textNode.nodeValue, fontHint);
      });
      if (el.style) {
        el.style.fontFamily = 'system-ui, -apple-system, "Segoe UI", sans-serif';
      } else {
        el.setAttribute('style', styleText.replace(/font-family\s*:\s*[^;]+/gi, 'font-family: system-ui, -apple-system, "Segoe UI", sans-serif'));
      }
    }
  }
  walkTextNodes(root, textNode => {
    const val = textNode.nodeValue || '';
    if (/[\uf000-\uf0ff]/.test(val)) {
      textNode.nodeValue = normalizeWordSymbolText(val);
    }
  });
  return root;
}

let scopeSequence = 0;

function createInertRenderer(document) {
  function createNode(item) {
    if (typeof item === 'string') return document.createTextNode(item);
    if (item?.nodeType) return item;
    const { ns, tagName, className, style, children, ...props } = item;
    if (tagName === '#comment') return document.createComment(children?.[0] || '');
    const element = tagName === '#fragment'
      ? document.createDocumentFragment()
      : document.createElementNS(ns || HTML_NS, tagName);
    if (className) element.setAttribute('class', className);
    if (typeof style === 'string') element.setAttribute('style', style);
    else if (style) Object.assign(element.style, style);
    for (const [key, value] of Object.entries(props)) {
      if (value !== undefined) element[key] = value;
    }
    for (const child of children || []) element.appendChild(createNode(child));
    return element;
  }
  return createNode;
}

/**
 * docx-preview's element factory and both rendering containers belong to an
 * inactive document. Import only sanitized nodes and check the caller's
 * lifecycle immediately before taking ownership of its live target.
 */
export async function renderDocx(data, container, styleContainer = null, { shouldMount = () => true } = {}) {
  const live = container.ownerDocument;
  const inert = live.implementation.createHTMLDocument('');
  const body = inert.createElement('div');
  const styles = inert.createElement('div');
  const scope = 'agy-docx-scope-' + ++scopeSequence;
  await renderAsync(data, body, styles, {
    className: 'agy-docx',
    inWrapper: false,
    ignoreFonts: true,
    renderAltChunks: false,
    renderComments: false,
    experimental: false,
    useBase64URL: true,
    h: createInertRenderer(inert)
  });
  if (!shouldMount()) return false;

  normalizeWordSymbols(body);
  normalizeWordSymbols(styles);
  sanitizeOfficeContainer(body, scope);
  sanitizeOfficeContainer(styles, scope);

  const output = live.createElement('div');
  output.className = scope;
  output.style.contain = 'paint';
  // Styling stays with its corresponding document until the preview is removed.
  for (const node of [...styles.childNodes, ...body.childNodes]) {
    output.appendChild(live.importNode(node, true));
  }
  if (styleContainer && styleContainer !== container) styleContainer.replaceChildren();
  container.replaceChildren(output);
  return true;
}
