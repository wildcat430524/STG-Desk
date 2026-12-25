/**
 * Forgiving input layer for tutor-authored teaching visuals.
 *
 * Fast, low-reasoning tutor models (e.g. DeepSeek v4.1 Flash) usually get the
 * *idea* of a visual right and the *syntax* slightly wrong: trailing commas,
 * `//` comments, unescaped quotes inside Chinese prose, raw newlines in
 * strings, hard-coded SVG colours, a missing viewBox. Rejecting those outright
 * leaves the learner staring at raw JSON, so this module repairs what can be
 * repaired deterministically. It never relaxes the safety rules: everything it
 * returns still goes through the strict validators and DOMPurify afterwards.
 *
 * Pure functions, no DOM: runs in Node (host, tests) and in the browser.
 */

/* ----------------------------------------------------------------------------
 * Text helpers
 * ------------------------------------------------------------------------- */

/** Trim, collapse runs of blank space, and clip to `max` characters with a clean ellipsis. */
export function clipText(value, max) {
  if (value === undefined || value === null) return '';
  const raw = typeof value === 'string' ? value : (typeof value === 'number' && Number.isFinite(value) ? String(value) : '');
  const text = raw.replace(/\r\n?/g, '\n').replace(/[ \t\f\v]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if ([...text].length <= max) return text;
  const chars = [...text].slice(0, Math.max(1, max - 1));
  let cut = chars.join('');
  // Prefer to stop at a natural break in the last third rather than mid-word.
  const breakAt = Math.max(cut.lastIndexOf('，'), cut.lastIndexOf('。'), cut.lastIndexOf('；'), cut.lastIndexOf(', '), cut.lastIndexOf('. '), cut.lastIndexOf(' '));
  if (breakAt > cut.length * 0.66) cut = cut.slice(0, breakAt);
  return `${cut.replace(/[，。；,.;:：\s]+$/u, '')}…`;
}

/** First non-empty string (or finite number) among `keys` of `obj`. */
export function pickText(obj, keys) {
  if (!obj || typeof obj !== 'object') return '';
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return '';
}

/* ----------------------------------------------------------------------------
 * Loose JSON
 * ------------------------------------------------------------------------- */

const VALUE_END = /["}\]\deEl]$/;
const STRUCTURAL_AFTER_STRING = new Set([',', '}', ']', ':']);

function nextSignificant(src, from) {
  let i = from;
  while (i < src.length && /\s/.test(src[i])) i++;
  return i;
}

function startsValue(ch) {
  return ch === '"' || ch === '{' || ch === '[' || ch === '-' || ch === "'" || ch === '“' || /[0-9tfn]/.test(ch || '');
}

/**
 * Whether the quote at `pos` really closes the string: it must be followed by
 * a structural character, and a `,`/`:` must itself lead into a value or key.
 * `"他说"好"，然后"` and `"it's "closure", which"` therefore keep their inner quotes.
 */
function closesString(src, pos) {
  const i = nextSignificant(src, pos + 1);
  if (i >= src.length) return true;
  const ch = src[i];
  if (!STRUCTURAL_AFTER_STRING.has(ch)) return false;
  if (ch === '}' || ch === ']') return true;
  const j = nextSignificant(src, i + 1);
  if (j >= src.length) return true;
  const after = src[j];
  if (ch === ',') return startsValue(after) || after === '}' || after === ']' || /^[A-Za-z_$][\w$-]*\s*:/.test(src.slice(j, j + 60));
  return startsValue(after);
}

function readLooseString(src, start, heuristic = true) {
  const open = src[start];
  const close = open === '“' ? '”' : open === '‘' ? '’' : open;
  let value = '';
  let i = start + 1;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\' && i + 1 < src.length) {
      const esc = src[i + 1];
      const simple = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', "'": "'" };
      if (esc === 'u' && /^[0-9a-fA-F]{4}$/.test(src.slice(i + 2, i + 6))) {
        value += String.fromCharCode(parseInt(src.slice(i + 2, i + 6), 16));
        i += 6;
        continue;
      }
      if (Object.prototype.hasOwnProperty.call(simple, esc)) {
        value += simple[esc];
        i += 2;
        continue;
      }
      // `\d`, `\(`, `\_` … are not JSON escapes: the author meant the backslash.
      value += ch;
      i += 1;
      continue;
    }
    if (ch === close && (!heuristic || closesString(src, i))) {
      return { value, next: i + 1, terminated: true };
    }
    value += ch;
    i++;
  }
  return { value, next: src.length, terminated: false };
}

/**
 * Rewrite near-JSON into strict JSON. Returns `{ text, balanced }` where
 * `balanced` is false when brackets had to be closed or a string ran off the
 * end — i.e. the input was probably cut short rather than merely sloppy.
 */
export function repairJsonText(input, { heuristic = true } = {}) {
  const src = String(input ?? '');
  let out = '';
  const stack = [];
  let balanced = true;
  let started = false;
  let i = 0;
  const lastSig = () => out.replace(/\s+$/, '').slice(-1);
  const beforeValue = () => {
    if (stack.length && VALUE_END.test(out.replace(/\s+$/, ''))) {
      const last = lastSig();
      if (last !== ':' && last !== ',' && last !== '[' && last !== '{') out += ',';
    }
  };
  while (i < src.length) {
    const ch = src[i];
    if (started && !stack.length) break; // Ignore prose after the top-level value.
    if (/\s/.test(ch)) { out += ch; i++; continue; }
    if (ch === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (ch === '/' && src[i + 1] === '*') { const end = src.indexOf('*/', i + 2); i = end < 0 ? src.length : end + 2; continue; }
    if (ch === '{' || ch === '[') { beforeValue(); stack.push(ch); out += ch; started = true; i++; continue; }
    if (ch === '}' || ch === ']') {
      out = out.replace(/,(\s*)$/, '$1');
      const want = ch === '}' ? '{' : '[';
      if (!stack.length) { i++; continue; }
      while (stack.length && stack[stack.length - 1] !== want) {
        out += stack.pop() === '{' ? '}' : ']';
        balanced = false;
      }
      if (!stack.length) { i++; continue; }
      stack.pop();
      out += ch;
      i++;
      continue;
    }
    if (!started) { i++; continue; } // Leading prose such as `json` before the first brace.
    if (ch === ',') {
      if (/[,{[]$/.test(out.replace(/\s+$/, ''))) { i++; continue; }
      out += ch; i++; continue;
    }
    if (ch === ':' || ch === '：') {
      if (lastSig() === '"') out += ':';
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '“' || ch === '‘') {
      beforeValue();
      let read = readLooseString(src, i, heuristic);
      // The inner-quote heuristic swallowed the rest of the input: the quotes
      // were probably plain delimiters after all, so take the first closer.
      if (!read.terminated) read = readLooseString(src, i, false);
      const { value, next, terminated } = read;
      if (!terminated) balanced = false;
      out += JSON.stringify(value);
      i = next;
      continue;
    }
    const num = /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(src.slice(i, i + 40));
    if (num && (/[\d.-]/.test(ch))) {
      beforeValue();
      const n = Number(num[0]);
      out += Number.isFinite(n) ? String(n) : JSON.stringify(num[0]);
      i += num[0].length;
      continue;
    }
    const word = /^[A-Za-z_$一-鿿][\w$\-一-鿿]*/u.exec(src.slice(i, i + 200));
    if (word) {
      beforeValue();
      const w = word[0];
      const literal = { true: 'true', false: 'false', null: 'null', True: 'true', False: 'false', None: 'null', undefined: 'null' }[w];
      out += literal || JSON.stringify(w);
      i += w.length;
      continue;
    }
    i++; // Stray characters such as `…` or a lone backtick.
  }
  out = out.replace(/,(\s*)$/, '$1');
  while (stack.length) { out += stack.pop() === '{' ? '}' : ']'; balanced = false; }
  return { text: out, balanced };
}

/**
 * Parse JSON as written by a model: strict first, then repaired. Returns
 * `{ value, exact, balanced }` or `null` when nothing object-like survives.
 */
export function parseLooseJsonDetailed(input) {
  if (typeof input !== 'string') return null;
  const text = input.replace(/^﻿/, '').trim();
  if (!text) return null;
  try { return { value: JSON.parse(text), exact: true, balanced: true }; } catch { /* repair below */ }
  if (!/[{[]/.test(text)) return null;
  for (const heuristic of [true, false]) {
    const { text: repaired, balanced } = repairJsonText(text, { heuristic });
    try {
      const value = JSON.parse(repaired);
      if (value && typeof value === 'object') return { value, exact: false, balanced };
    } catch { /* try the plainer reading */ }
  }
  return null;
}

export function parseLooseJson(input) {
  return parseLooseJsonDetailed(input)?.value ?? null;
}

/**
 * Index just past the JSON object or array that starts at `from` (after
 * optional blank space), or -1 when it does not close. Strings are skipped,
 * so a `-->` or `}` inside a label never ends the value early.
 */
export function findJsonEnd(text, from = 0, limit = 60000) {
  const src = String(text ?? '');
  let i = from;
  while (i < src.length && /[\s:：]/.test(src[i])) i++;
  if (src[i] !== '{' && src[i] !== '[') return -1;
  let depth = 0;
  let close = '';
  for (const end = Math.min(src.length, i + limit); i < end; i++) {
    const ch = src[i];
    if (close) {
      if (ch === '\\') i++;
      else if (ch === close) close = '';
      continue;
    }
    if (ch === '"') close = '"';
    else if (ch === '“') close = '”';
    else if (ch === '{' || ch === '[') depth++;
    else if ((ch === '}' || ch === ']') && --depth === 0) return i + 1;
  }
  return -1;
}

/* ----------------------------------------------------------------------------
 * Colours → semantic theme variables
 * ------------------------------------------------------------------------- */

const NAMED = {
  black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00',
  orange: '#ffa500', purple: '#800080', pink: '#ffc0cb', brown: '#a52a2a', gray: '#808080', grey: '#808080',
  cyan: '#00ffff', teal: '#008080', navy: '#000080', maroon: '#800000', olive: '#808000', lime: '#00ff00',
  silver: '#c0c0c0', gold: '#ffd700', crimson: '#dc143c', tomato: '#ff6347', coral: '#ff7f50', salmon: '#fa8072',
  orangered: '#ff4500', darkorange: '#ff8c00', goldenrod: '#daa520', khaki: '#f0e68c', beige: '#f5f5dc', ivory: '#fffff0',
  lightgray: '#d3d3d3', lightgrey: '#d3d3d3', darkgray: '#a9a9a9', darkgrey: '#a9a9a9', dimgray: '#696969', dimgrey: '#696969',
  gainsboro: '#dcdcdc', whitesmoke: '#f5f5f5', snow: '#fffafa', lavender: '#e6e6fa', slategray: '#708090', slategrey: '#708090',
  lightblue: '#add8e6', skyblue: '#87ceeb', steelblue: '#4682b4', royalblue: '#4169e1', dodgerblue: '#1e90ff', darkblue: '#00008b',
  cornflowerblue: '#6495ed', lightgreen: '#90ee90', forestgreen: '#228b22', limegreen: '#32cd32', darkgreen: '#006400', seagreen: '#2e8b57',
  mediumseagreen: '#3cb371', lightyellow: '#ffffe0', lightpink: '#ffb6c1', hotpink: '#ff69b4', violet: '#ee82ee', indigo: '#4b0082',
  darkred: '#8b0000', firebrick: '#b22222', indianred: '#cd5c5c', lightcoral: '#f08080', peachpuff: '#ffdab9', mistyrose: '#ffe4e1',
  honeydew: '#f0fff0', aliceblue: '#f0f8ff', azure: '#f0ffff', mintcream: '#f5fffa', linen: '#faf0e6', oldlace: '#fdf5e6',
  lightcyan: '#e0ffff', darkcyan: '#008b8b', turquoise: '#40e0d0', aqua: '#00ffff', magenta: '#ff00ff', fuchsia: '#ff00ff',
  chocolate: '#d2691e', sienna: '#a0522d', tan: '#d2b48c', wheat: '#f5deb3', cornsilk: '#fff8dc', lemonchiffon: '#fffacd',
};

function parseColor(raw) {
  const value = String(raw || '').trim().toLowerCase();
  if (!value) return null;
  const hex = NAMED[value] || value;
  let m = /^#([0-9a-f]{3,8})$/.exec(hex);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map(c => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
  }
  m = /^rgba?\(\s*([\d.]+)%?\s*[, ]\s*([\d.]+)%?\s*[, ]\s*([\d.]+)%?\s*(?:[,/]\s*([\d.]+%?))?\s*\)$/.exec(value);
  if (m) {
    const alpha = m[4] === undefined ? 1 : (m[4].endsWith('%') ? Number.parseFloat(m[4]) / 100 : Number(m[4]));
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: Number.isFinite(alpha) ? alpha : 1 };
  }
  m = /^hsla?\(\s*([\d.]+)(?:deg)?\s*[, ]\s*([\d.]+)%\s*[, ]\s*([\d.]+)%\s*(?:[,/]\s*([\d.]+%?))?\s*\)$/.exec(value);
  if (m) {
    const h = Number(m[1]) % 360, s = Number(m[2]) / 100, l = Number(m[3]) / 100;
    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    const alpha = m[4] === undefined ? 1 : (m[4].endsWith('%') ? Number.parseFloat(m[4]) / 100 : Number(m[4]));
    return { r: f(0) * 255, g: f(8) * 255, b: f(4) * 255, a: Number.isFinite(alpha) ? alpha : 1 };
  }
  return null;
}

function toHsl({ r, g, b }) {
  const rr = r / 255, gg = g / 255, bb = b / 255;
  const max = Math.max(rr, gg, bb), min = Math.min(rr, gg, bb);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rr) h = ((gg - bb) / d + (gg < bb ? 6 : 0));
  else if (max === gg) h = (bb - rr) / d + 2;
  else h = (rr - gg) / d + 4;
  return { h: h * 60, s, l };
}

function hueFamily(h) {
  if (h < 12 || h >= 340) return 'danger';
  if (h < 36) return 'accent';
  if (h < 66) return 'warn';
  if (h < 165) return 'ok';
  if (h < 195) return 'r-needs';
  if (h < 245) return 'r-contains';
  if (h < 300) return 'r-isa';
  return 'danger';
}

/**
 * Map a literal colour to the theme variable that plays the same role, so a
 * hand-drawn diagram stays legible in light, dark and classic palettes.
 * `role` is `text`, `stroke` or `fill`. Unknown values are returned unchanged.
 */
export function semanticColor(raw, role = 'fill') {
  const value = String(raw ?? '').trim();
  if (!value || /^(?:none|transparent|currentcolor|inherit|initial|unset)$/i.test(value) || /^var\(/i.test(value) || /^url\(/i.test(value) || /^color-mix\(/i.test(value)) return value;
  const rgb = parseColor(value);
  if (!rgb) return value;
  if (rgb.a === 0) return 'none';
  const { h, s, l } = toHsl(rgb);
  if (s < 0.18 || (l > 0.96 || l < 0.06)) {
    if (role === 'text') return l < 0.35 ? 'var(--ink)' : l < 0.6 ? 'var(--ink-2)' : l < 0.85 ? 'var(--ink-3)' : 'var(--sheet)';
    if (role === 'stroke') return l < 0.35 ? 'var(--ink-2)' : l < 0.62 ? 'var(--ink-3)' : l < 0.9 ? 'var(--rule-strong)' : 'var(--rule)';
    return l > 0.94 ? 'var(--sheet)' : l > 0.8 ? 'var(--paper)' : l > 0.6 ? 'var(--rule-strong)' : l > 0.35 ? 'var(--ink-3)' : 'var(--ink-2)';
  }
  const fam = hueFamily(h);
  if (role === 'text') return `var(--${fam}-text)`;
  if (role === 'stroke') return `var(--${fam})`;
  return l > 0.72 ? `var(--${fam}-soft)` : `var(--${fam})`;
}

/* ----------------------------------------------------------------------------
 * SVG repair
 * ------------------------------------------------------------------------- */

const PRESENTATION_PROPS = new Set([
  'fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity',
  'stroke-opacity', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline', 'letter-spacing',
  'text-decoration', 'stop-color', 'stop-opacity', 'marker-end', 'marker-start', 'marker-mid',
]);
const COLOR_PROPS = new Set(['fill', 'stroke', 'stop-color', 'color', 'flood-color', 'lighting-color']);
const TEXT_TAGS = new Set(['text', 'tspan', 'textpath']);
const DROP_BLOCK = /<(style|script|foreignObject|iframe|object|embed|title|desc|metadata|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const DROP_SINGLE = /<\/?(?:style|script|foreignObject|iframe|object|embed|image|img|link|meta|animate\w*|set|discard|handler|title|desc|metadata|noscript)\b[^>]*>/gi;

function parseDeclarations(text) {
  const out = {};
  for (const part of String(text || '').split(';')) {
    const idx = part.indexOf(':');
    if (idx < 0) continue;
    const prop = part.slice(0, idx).trim().toLowerCase();
    const value = part.slice(idx + 1).replace(/!important/gi, '').trim();
    if (prop && value) out[prop] = value;
  }
  return out;
}

function parseStyleRules(css) {
  const rules = [];
  const clean = String(css || '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const decls = parseDeclarations(match[2]);
    for (const selector of match[1].split(',')) {
      const sel = selector.trim();
      const m = /^([a-zA-Z][\w-]*)?(?:\.([\w-]+))?(?:#([\w-]+))?$/.exec(sel);
      if (!m || (!m[1] && !m[2] && !m[3])) continue;
      rules.push({ tag: m[1]?.toLowerCase() || '', cls: m[2] || '', id: m[3] || '', decls, weight: (m[3] ? 100 : 0) + (m[2] ? 10 : 0) + (m[1] ? 1 : 0) });
    }
  }
  return rules.sort((a, b) => a.weight - b.weight);
}

function cssValueToAttr(prop, value) {
  const v = String(value).trim();
  if (prop === 'font-size' || prop === 'stroke-width' || prop === 'letter-spacing') {
    const m = /^(-?[\d.]+)(px)?$/.exec(v);
    if (m) return m[1];
    const em = /^(-?[\d.]+)(em|rem)$/.exec(v);
    if (em) return String(Math.round(Number(em[1]) * 14 * 10) / 10);
    return null;
  }
  return v;
}

function estimateExtent(svg) {
  let maxX = 0, maxY = 0;
  const num = s => Number.parseFloat(s);
  for (const tag of svg.matchAll(/<([a-zA-Z]+)\b([^>]*)>/g)) {
    const name = tag[1].toLowerCase();
    if (name === 'svg' || name === 'marker' || name === 'defs') continue;
    const attrs = {};
    for (const a of tag[2].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1].toLowerCase()] = a[2] ?? a[3];
    const x = num(attrs.x) || 0, y = num(attrs.y) || 0;
    if (attrs.width && attrs.height && !String(attrs.width).includes('%')) { maxX = Math.max(maxX, x + num(attrs.width)); maxY = Math.max(maxY, y + num(attrs.height)); }
    for (const [ax, ay] of [['x', 'y'], ['x1', 'y1'], ['x2', 'y2'], ['cx', 'cy']]) {
      if (attrs[ax] !== undefined || attrs[ay] !== undefined) {
        const r = num(attrs.r ?? attrs.rx) || 0;
        const fs = name === 'text' ? (num(attrs['font-size']) || 14) : 0;
        maxX = Math.max(maxX, (num(attrs[ax]) || 0) + r + (name === 'text' ? fs * 4 : 0));
        maxY = Math.max(maxY, (num(attrs[ay]) || 0) + r + fs * 0.4);
      }
    }
    const pts = attrs.points || attrs.d || '';
    const values = (pts.match(/-?\d*\.?\d+/g) || []).map(Number);
    if (attrs.points) for (let k = 0; k + 1 < values.length; k += 2) { maxX = Math.max(maxX, values[k]); maxY = Math.max(maxY, values[k + 1]); }
    else if (attrs.d && !/[a-z]/.test(attrs.d.replace(/e-?\d/gi, ''))) for (let k = 0; k + 1 < values.length; k += 2) { maxX = Math.max(maxX, values[k]); maxY = Math.max(maxY, values[k + 1]); }
  }
  return { w: Math.ceil(Math.min(2400, Math.max(120, maxX + 16))), h: Math.ceil(Math.min(2400, Math.max(80, maxY + 16))) };
}

function serializeAttrs(attrs) {
  return Object.entries(attrs).map(([k, v]) => ` ${k}="${String(v).replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}"`).join('');
}

const ACTIVE_TAG = /<\s*\/?\s*(?:script|foreignobject|iframe|object|embed|handler|link|meta|image|img)\b/i;

/**
 * Whether an SVG tries to run code or load something from outside: scripts,
 * event handlers, `javascript:`/`data:` URLs, embedded documents, images or
 * external references. Such a picture is refused as a whole rather than
 * "repaired", so a hostile payload never reaches the learner in any form.
 * Cosmetic problems (styles, fonts, colours, a missing viewBox) are not unsafe.
 */
export function hasUnsafeSvgContent(raw) {
  const svg = String(raw ?? '');
  if (ACTIVE_TAG.test(svg)) return true;
  for (const style of svg.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) {
    if (/@import|url\(\s*['"]?\s*(?!#)|expression\s*\(|(?:javascript|vbscript|data)\s*:/i.test(style[1])) return true;
  }
  for (const tag of svg.matchAll(/<[a-zA-Z][\w:-]*\b([^>]*)>/g)) {
    for (const attr of tag[1].matchAll(/([^\s=/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
      const key = attr[1].toLowerCase();
      const value = (attr[2] ?? attr[3] ?? attr[4] ?? '').trim();
      if (/^on[a-z]{2,}$/.test(key)) return true;
      if (/(?:javascript|vbscript|data)\s*:/i.test(value)) return true;
      if ((key === 'href' || key === 'xlink:href' || key === 'src') && value && !value.startsWith('#')) return true;
      if (/url\(\s*['"]?\s*(?!#)/i.test(value)) return true;
    }
  }
  return false;
}

/** Clamp `data-step` / `data-say` marks into `1..maxSteps`; marks that cannot be read are dropped. */
export function clampSvgStepMarks(svg, maxSteps) {
  if (typeof svg !== 'string' || !Number.isSafeInteger(maxSteps)) return svg;
  return svg.replace(/\sdata-(step|say)\s*=\s*"([^"]*)"/g, (whole, kind, raw) => {
    const m = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(raw);
    if (!m || maxSteps < 1) return '';
    const start = Math.max(1, Math.min(maxSteps, Number(m[1])));
    if (kind === 'say') return ` data-say="${start}"`;
    return m[2] !== undefined
      ? ` data-step="${start}-${Math.max(start, Math.min(maxSteps, Number(m[2])))}"`
      : ` data-step="${start}"`;
  });
}

/**
 * Repair a model-written SVG string so it can pass the strict validator and
 * read well in every theme: keep only the `<svg>` element, drop forbidden
 * elements/attributes instead of rejecting the whole picture, inline simple
 * `<style>` rules, map literal colours to semantic theme variables, drop
 * author fonts, add a missing viewBox, and clamp step marks to `maxSteps`.
 * Callers refuse pictures for which `hasUnsafeSvgContent` is true first.
 */
export function repairSvgMarkup(raw, { maxSteps = null } = {}) {
  if (typeof raw !== 'string') return raw;
  let svg = raw.trim();
  const start = svg.search(/<svg[\s>]/i);
  if (start < 0) return raw;
  const end = svg.toLowerCase().lastIndexOf('</svg>');
  svg = end > start ? svg.slice(start, end + 6) : `${svg.slice(start)}</svg>`;
  svg = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');
  const rules = parseStyleRules([...svg.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)].map(m => m[1]).join('\n'));
  svg = svg.replace(DROP_BLOCK, '').replace(DROP_SINGLE, '').replace(/<a\b[^>]*>/gi, '').replace(/<\/a\s*>/gi, '');

  let sawRoot = false;
  svg = svg.replace(/<([a-zA-Z][\w:-]*)\b([^>]*?)(\/?)>/g, (whole, rawTag, rawAttrs, selfClose) => {
    const tag = rawTag.toLowerCase();
    const attrs = {};
    for (const a of rawAttrs.matchAll(/([^\s=/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
      attrs[a[1]] = a[2] ?? a[3] ?? a[4] ?? '';
    }
    for (const key of Object.keys(attrs)) {
      const lower = key.toLowerCase();
      const value = String(attrs[key]);
      if (/^on/i.test(key) || /(?:javascript|vbscript|data)\s*:/i.test(value)) { delete attrs[key]; continue; }
      if ((lower === 'href' || lower === 'xlink:href') && !value.trim().startsWith('#')) { delete attrs[key]; continue; }
      if (/url\(\s*['"]?(?!#)/i.test(value)) { delete attrs[key]; continue; }
      if (lower === 'font-family') { delete attrs[key]; continue; }
    }
    // Cascade: element attributes < tag rules < class rules < id rules < inline style.
    const classes = String(attrs.class || '').split(/\s+/).filter(Boolean);
    const merged = {};
    for (const rule of rules) {
      if (rule.tag && rule.tag !== tag) continue;
      if (rule.cls && !classes.includes(rule.cls)) continue;
      if (rule.id && attrs.id !== rule.id) continue;
      Object.assign(merged, rule.decls);
    }
    if (attrs.style !== undefined) { Object.assign(merged, parseDeclarations(attrs.style)); delete attrs.style; }
    for (const [prop, value] of Object.entries(merged)) {
      if (!PRESENTATION_PROPS.has(prop)) continue;
      const converted = cssValueToAttr(prop, value);
      if (converted !== null && converted !== '') attrs[prop] = converted;
    }
    delete attrs.class;
    for (const key of Object.keys(attrs)) {
      const lower = key.toLowerCase();
      if (!COLOR_PROPS.has(lower)) continue;
      const role = lower === 'stroke' ? 'stroke' : (TEXT_TAGS.has(tag) && lower === 'fill') ? 'text' : 'fill';
      attrs[key] = semanticColor(attrs[key], role);
    }
    if (tag === 'svg' && !sawRoot) {
      sawRoot = true;
      if (!Object.keys(attrs).some(k => k.toLowerCase() === 'viewbox')) {
        const w = Number.parseFloat(attrs.width), h = Number.parseFloat(attrs.height);
        const usable = Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0 && !String(attrs.width).includes('%') && !String(attrs.height).includes('%');
        attrs.viewBox = usable ? `0 0 ${Math.min(2400, Math.round(w))} ${Math.min(2400, Math.round(h))}` : '__ESTIMATE__';
      }
      if (!attrs.xmlns) attrs.xmlns = 'http://www.w3.org/2000/svg';
    }
    if (maxSteps !== null) {
      for (const key of ['data-step', 'data-say']) {
        if (attrs[key] === undefined) continue;
        const m = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(String(attrs[key]));
        if (!m || maxSteps < 1) { delete attrs[key]; continue; }
        const s = Math.max(1, Math.min(maxSteps, Number(m[1])));
        if (key === 'data-say') attrs[key] = String(s);
        else attrs[key] = m[2] !== undefined ? `${s}-${Math.max(s, Math.min(maxSteps, Number(m[2])))}` : String(s);
      }
    }
    return `<${rawTag}${serializeAttrs(attrs)}${selfClose ? '/' : ''}>`;
  });
  if (svg.includes('__ESTIMATE__')) {
    const { w, h } = estimateExtent(svg);
    svg = svg.replace('__ESTIMATE__', `0 0 ${w} ${h}`);
  }
  // Text such as "A --> B" or "data: 3" is harmless as words but trips the
  // marker and protocol checks, so only the characters are re-encoded.
  svg = svg.replace(/>([^<]+)</g, (whole, text) => `>${text.replace(/--(?=>)/g, '-&#45;').replace(/\b(javascript|vbscript|data)(\s*):/gi, '$1$2&#58;')}<`);
  return svg;
}

/* ----------------------------------------------------------------------------
 * Fallback: keep the words when the picture cannot be drawn
 * ------------------------------------------------------------------------- */

const POINT_KEYS = ['label', 'text', 'name', 'aspect', 'say', 'content', 'detail', 'note', 'sub'];
// Relation words such as "促进" or "调用" mean nothing once the arrows are gone.
const SKIP_KEYS = new Set(['svg', 'title', 'summary', 'takeaway', 'edges', 'links', 'connections', 'arrows', 'relations', 'cuts', 'pointers', 'ranges', 'id', 'tone', 'style']);

function pushPoint(out, text) {
  const clean = clipText(text, 120);
  if (clean && !out.includes(clean)) out.push(clean);
}

function collectPoints(value, out, depth = 0, parentKey = '') {
  if (out.length >= 16 || depth > 6 || value === null || value === undefined) return;
  if (typeof value === 'string') { if (depth > 0 && value.trim() && !value.trim().startsWith('<')) pushPoint(out, value); return; }
  if (Array.isArray(value)) {
    // Preserve numeric evidence even if the drawing itself exceeded the
    // geometry or byte budget. Keep each observation together as plain text.
    if (['trace', 'fractions', 'plot', 'numberline', 'timeline', 'data'].includes(parentKey)
      && value.length && value.every(v => typeof v === 'string' || Number.isFinite(v))) {
      const line = parentKey === 'fractions' ? value.join('/') :
        parentKey === 'plot' ? '(' + value.join(', ') + ')' : value.join(' · ');
      pushPoint(out, line);
      return;
    }
    const isRow = parentKey === 'rows' && value.length > 1 && value.every(cell => typeof cell === 'string' || typeof cell === 'number');
    // A table row stays on one line so its columns read together.
    if (isRow) { pushPoint(out, `${value[0]}：${value.slice(1).join('｜')}`); return; }
    // Anywhere else a name with its number is one point too: ["Asia", 47].
    if (value.length > 1 && value.length <= 8 && value.every(v => typeof v === 'string' || Number.isFinite(v)) && value.some(Number.isFinite) && value.some(v => typeof v === 'string')) {
      pushPoint(out, value.join(' · '));
      return;
    }
    for (const item of value) collectPoints(item, out, depth + 1, Array.isArray(item) ? parentKey : '');
    return;
  }
  if (typeof value !== 'object') return;
  if (Array.isArray(value.values) && (typeof value.aspect === 'string' || typeof value.label === 'string')) {
    pushPoint(out, `${value.aspect ?? value.label}：${value.values.map(v => String(v ?? '')).join('｜')}`);
    return;
  }
  const amount = Number.isFinite(value.value) ? `：${value.value}` : '';
  POINT_KEYS.filter(key => typeof value[key] === 'string' && value[key].trim())
    .forEach((key, i) => pushPoint(out, i ? value[key] : value[key] + amount));
  // {"Asia": 47, "Africa": 14}
  const entries = Object.entries(value);
  if (depth && entries.length > 1 && entries.every(([key, v]) => Number.isFinite(v) && !SKIP_KEYS.has(key) && key.length > 1)) {
    for (const [key, v] of entries) pushPoint(out, `${key}：${v}`);
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    if (SKIP_KEYS.has(key) || POINT_KEYS.includes(key)) continue;
    if (child && typeof child === 'object') collectPoints(child, out, depth + 1, key);
  }
}

/**
 * Best-effort readable remains of a visual block that could not be drawn:
 * its title, summary, the labels it mentions and its takeaway. Returns null
 * when the block carries nothing a learner could use.
 */
export function fallbackVisual(body) {
  const parsed = typeof body === 'string' ? parseLooseJson(body) : body;
  let title = '', summary = '', takeaway = '';
  const points = [];
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    title = clipText(pickText(parsed, ['title', 'name', 'caption', 'heading']), 100);
    summary = clipText(pickText(parsed, ['summary', 'description', 'desc', 'alt']), 600);
    takeaway = clipText(pickText(parsed, ['takeaway', 'conclusion']), 320);
    collectPoints(parsed, points);
  } else if (typeof body === 'string') {
    const grab = key => { const m = new RegExp(`["“]${key}["”]\\s*[:：]\\s*["“]([^"”]{1,400})`).exec(body); return m ? m[1] : ''; };
    title = clipText(grab('title'), 100);
    summary = clipText(grab('summary'), 600);
    takeaway = clipText(grab('takeaway'), 320);
    for (const m of body.matchAll(/["“](?:label|text|name|aspect)["”]\s*[:：]\s*["“]([^"”]{1,120})/g)) {
      if (points.length < 16 && !points.includes(m[1].trim())) points.push(m[1].trim());
    }
  }
  const usable = points.filter(p => p && p !== title).slice(0, 12);
  if (!title && !summary && usable.length < 2) return null;
  return {
    version: 1,
    type: 'fallback',
    title: title || '图解（按文字显示）',
    summary,
    points: usable,
    ...(takeaway ? { takeaway } : {}),
  };
}
