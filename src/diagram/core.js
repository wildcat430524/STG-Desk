/**
 * Drawing kernel shared by every computed diagram kind.
 *
 * A tutor writes intent and data; the kinds in this folder solve the numbers,
 * and this file turns them into one small, theme-aware SVG. It owns the parts
 * every picture needs: colours, text that fits, labels that avoid each other,
 * arrowheads, step ranges and a viewBox that always contains the drawing.
 *
 * Pure strings and arithmetic: no DOM, no dependencies, same output in Node
 * and in the browser.
 */
import { esc, measureTextWidth, wrapText } from '../diagram-text.js';
import { hueOf, pictogramsFor, shapeOf } from './icons.js';

export { esc, measureTextWidth, wrapText };

let translate = zh => zh;
/** Each host passes its own translator, so this folder stays identical everywhere. */
export function setDiagramTranslator(fn) { if (typeof fn === 'function') translate = fn; }
export const tr = (zh, en) => translate(zh, en);
export const diagramLanguage = () => tr('zh', 'en');

const v = name => `var(--${name})`;
export const C = {
  ink: v('ink'), head: v('ink-heading'), ink2: v('ink-2'), ink3: v('ink-3'),
  rule: v('rule'), rule2: v('rule-strong'), sheet: v('sheet'), paper: v('paper'),
};
const tone = (line, soft, text) => ({ line: v(line), soft: v(soft), text: v(text) });
/** Picture colours are chosen as a set, apart from the page's accent; an older page falls back to its own. */
const own = (n, line) => ({
  line: `var(--d${n},${v(line)})`, soft: `var(--d${n}-soft,${v(`${line}-soft`)})`,
  text: `var(--d${n}-text,${v(`${line}-text`)})`
});
export const TONES = {
  neutral: { line: C.rule2, soft: C.sheet, text: C.head },
  muted: { line: C.rule, soft: C.paper, text: C.ink2 },
  info: tone('r-contains', 'r-contains-soft', 'r-contains-text'),
  accent: own(2, 'accent'),
  teal: own(3, 'r-needs'),
  warn: own(4, 'warn'),
  violet: own(5, 'r-isa'),
  ok: tone('ok', 'ok-soft', 'ok-text'),
  danger: tone('danger', 'danger-soft', 'danger-text'),
};
/** Identity order. Neighbours stay apart for colour-blind readers; every series is also named. */
export const SERIES = ['info', 'accent', 'teal', 'warn', 'violet', 'ok'];
export const toneAt = i => TONES[SERIES[((i % SERIES.length) + SERIES.length) % SERIES.length]];

const TONE_WORDS = {
  blue: 'info', primary: 'info', red: 'danger', error: 'danger', wrong: 'danger', green: 'ok', success: 'ok',
  right: 'ok', orange: 'warn', yellow: 'warn', amber: 'warn', warning: 'warn', cyan: 'teal', purple: 'violet',
  indigo: 'violet', gray: 'muted', grey: 'muted', highlight: 'accent', focus: 'accent',
};
export function toneOf(name, fallback = 'neutral') {
  const key = String(name ?? '').trim().toLowerCase();
  return TONES[key] || TONES[TONE_WORDS[key]] || TONES[fallback] || TONES.neutral;
}

/* ---------------------------------------------------------------- numbers */
export const isNum = x => typeof x === 'number' && Number.isFinite(x);
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const rad = deg => deg * Math.PI / 180;
export const sum = list => list.reduce((a, b) => a + b, 0);
/* A picture is drawn while the page waits, so work that could run away is cut short: the visual then falls back to its text. */
const MOST = 20_000, LONGEST = 1_200;
let deadline = Infinity;
export const startClock = () => { deadline = performance.now() + LONGEST; };
export const stopIf = tooMuch => {
  if (tooMuch || performance.now() > deadline) throw new RangeError('This picture is too large to draw');
};
export const range = (n, f = i => i) => {
  stopIf(n > MOST);
  return Array.from({ length: Math.max(0, Math.floor(n)) }, (_, i) => f(i));
};
const r1 = x => { const n = Math.round(x * 10) / 10; return Object.is(n, -0) ? 0 : n; };
/** Coordinates for path data. */
// Points dominate the drawing loop. Format them without a temporary
// array for every vertex (and keep the same rounding for curves).
export function P(x, y, ...tail) {
  if (arguments.length === 1) return String(r1(x));
  if (!arguments.length) return '';
  let out = `${r1(x)} ${r1(y)}`;
  for (const v of tail) out += ' ' + r1(v);
  return out;
}
export function vertices(points) {
  let out = '';
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    out += (i ? 'L' : 'M') + r1(p[0]) + ' ' + r1(p[1]);
  }
  return out;
}

/** A number the way a textbook prints it: real minus sign, no float dust. */
export function fmt(x, digits = 3) {
  if (typeof x !== 'number') return String(x ?? '');
  if (Number.isNaN(x)) return '—';
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞';
  const abs = Math.abs(x);
  let s;
  if (abs !== 0 && (abs >= 1e7 || abs < 1e-4)) {
    const [m, e] = x.toExponential(2).split('e');
    s = `${Number(m)}×10${sup(Number(e))}`;
  } else s = String(Number(x.toFixed(abs >= 1000 ? Math.min(digits, 1) : abs >= 100 ? Math.min(digits, 2) : digits)));
  return s === '-0' ? '0' : s.replace(/^-/, '−');
}
const SUP = {
  '-': '⁻', '+': '⁺', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', n: 'ⁿ', x: 'ˣ'
};
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋' };
export const sup = s => [...String(s)].map(c => SUP[c] ?? c).join('');
export const sub = s => [...String(s)].map(c => SUB[c] ?? c).join('');

/** Round tick positions covering [a, b]. */
export function ticks(a, b, count = 6) {
  const span = Math.abs(b - a) || 1;
  const raw = span / Math.max(1, count);
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(k => k * pow).find(k => k >= raw * 0.999) || 10 * pow;
  const out = [];
  for (let t = Math.ceil(Math.min(a, b) / step - 1e-9) * step; t <= Math.max(a, b) + step * 1e-9 && out.length < 60; t += step)
    out.push(Math.abs(t) < step * 1e-9 ? 0 : Number(t.toPrecision(12)));
  return Object.assign(out, { step });
}

/* ------------------------------------------------------------ loose input */
/** 3, "3", "1/2", "1 1/2", "50%", "2π", "√3", "3×10^8", "−4", "12V" → number; anything else → null. */
export function num(value) {
  if (isNum(value)) return value;
  if (typeof value !== 'string') return null;
  const s = value.trim().replace(/[−–]/g, '-').replace(/,(?=\d{3}\b)/g, '').replace(/^=+/, '');
  let m = /^([-+]?\d*\.?\d+)\s*\/\s*(\d*\.?\d+)$/.exec(s);
  if (m) return Number(m[1]) / Number(m[2]);
  m = /^([-+]?\d*\.?\d*)\s*(?:\*\s*)?(?:π|pi)(?:\s*\/\s*(\d+\.?\d*))?$/i.exec(s);
  if (m) return (m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : Number(m[1])) * Math.PI / Number(m[2] || 1);
  m = /^(-?)(\d+)\s+(\d+)\/(\d+)$/.exec(s);
  if (m) return (Number(m[2]) + m[3] / m[4]) * (m[1] ? -1 : 1);
  m = /^([-+]?\d*\.?\d*)\s*√\(?(\d+\.?\d*)\)?(?:\s*\/\s*(\d+))?$/.exec(s);
  if (m) return (/\d/.test(m[1]) ? Number(m[1]) : m[1] === '-' ? -1 : 1) * Math.sqrt(m[2]) / (m[3] || 1);
  m = /^([-+]?\d*\.?\d+)\s*[×xX*·]\s*10\s*(?:\^|\*\*)?\s*([-+]?\d+|[⁻⁰¹²³⁴-⁹]+)/.exec(s);
  if (m)
    return Number(m[1]) * 10 ** Number(m[2].replace(/⁻/g, '-').replace(/[⁰¹²³⁴-⁹]/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)));
  // A unit may follow ("5 kg"), but "3:4" is a ratio and "2=x" an equation, not a number.
  m = /^([-+]?\d*\.?\d+(?:e[-+]?\d+)?)(?!\d*\.?\d*\s*[:：=])\s*(%?)/i.exec(s);
  return m && Number.isFinite(Number(m[1])) ? Number(m[1]) / (m[2] ? 100 : 1) : null;
}
const UNIT = {
  'km/h': 1 / 3.6, kmh: 1 / 3.6, kph: 1 / 3.6, 'cm/s': 0.01, min: 60, h: 3600, hr: 3600, g: 1e-3, mg: 1e-6, t: 1e3,
  L: 1e-3, mL: 1e-6, ml: 1e-6, 'cm²': 1e-4, 'cm^2': 1e-4, 'cm³': 1e-6, 'cm^3': 1e-6, rad: 180 / Math.PI
};
const PREFIX = {
  p: 1e-12, n: 1e-9, u: 1e-6, μ: 1e-6, µ: 1e-6, m: 1e-3, c: 0.01, d: 0.1, k: 1e3, K: 1e3, M: 1e6, G: 1e9
};
/** A quantity in the base unit the formulas use: "20 cm" → 0.2, "2 kΩ" → 2000, "72 km/h" → 20. Without a unit it is taken as it is. */
export function si(value) {
  const n = num(value),
    unit = typeof value === 'string' && n !== null
      ? /(?:\d|π|⁰|[¹-⁹])\s*([A-Za-zμµΩ][A-Za-zΩ/²³^]*\d?)\s*$/.exec(value.trim())?.[1]
      : '';
  if (!unit) return n;
  if (UNIT[unit]) return n * UNIT[unit];
  const m = /^([pnuμµmcdkKMG])(m|s|N|Pa|J|W|V|A|Ω|ohms?|F|C|T|H|Hz)$/.exec(unit);
  return m ? n * PREFIX[m[1]] : n;
}
export const isObj = x => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
const LABEL_KEYS = ['label', 'name', 'title', 'text', 'term', 'key', 'id', 'event', 'item', 'task'];
const VALUE_KEYS = ['value', 'amount', 'count', 'size', 'n', 'v', 'number', 'weight', 'percent', 'y'];
const NOTE_KEYS = ['note', 'sub', 'desc', 'detail', 'description', 'say', 'meaning'];
const firstOf = (o, keys) => {
  for (const k of keys) if (o[k] !== undefined && o[k] !== null) return o[k];
  return undefined;
};
/** Any scalar or labelled object as display text. */
export function str(x, max = 80) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'number') return fmt(x);
  if (typeof x === 'boolean') return x ? '✓' : '✗';
  if (Array.isArray(x)) return str(x[0], max);
  const s = isObj(x) ? str(firstOf(x, LABEL_KEYS) ?? '', max) : String(x).trim().replace(/\s+/g, ' ');
  return s.length > max ? `${[...s].slice(0, max - 1).join('')}…` : s;
}
export const noteOf = x => (isObj(x) ? str(firstOf(x, NOTE_KEYS) ?? '', 120) : '');
/**
 * `.filter(atMost(8))`: a list from the tutor is drawn whole or not at all.
 * Cutting its tail would teach something the tutor did not say.
 */
export const atMost = n => (_, i) => {
  if (i >= n) throw new RangeError(`more than ${n} entries`);
  return true;
};
/** `.filter(sure(isNum))`: an entry that cannot be read declines the picture instead of vanishing from it. */
export const sure = test => (v, i) => {
  if (!test(v, i)) throw new RangeError(`cannot read entry ${i + 1}`);
  return true;
};
/** Arrays stay arrays; "a, b, c" and "a b c" split; an object gives its values. */
export function list(x) {
  if (Array.isArray(x)) return x;
  if (isObj(x)) return Object.values(x);
  if (typeof x === 'number') return [x];
  if (typeof x !== 'string') return [];
  const s = x.trim();
  if (!s) return [];
  const parts = /[,，;；、|\n]/.test(s) ? s.split(/[,，;；、|\n]+/) : s.split(/\s+/);
  return parts.map(p => p.trim()).filter(Boolean);
}
/** The numbers of a list; one that is no number declines the picture. */
export const nums = x => list(x).map(e => num(isObj(e) ? firstOf(e, VALUE_KEYS) : e)).filter(sure(isNum));
/** [[name, value, note]…] from an object, pairs, labelled objects or "name:value" strings. */
export function pairs(x) {
  if (isObj(x)) return Object.entries(x).map(([k, val]) => (Array.isArray(val) ? [k, ...val] : [k, val]));
  return list(x).map(e => {
    if (Array.isArray(e)) return e;
    if (isObj(e)) {
      const out = [
        str(firstOf(e, LABEL_KEYS) ?? Object.keys(e)[0]),
        firstOf(e, VALUE_KEYS) ?? Object.values(e).find(q => typeof q !== 'object' && q !== firstOf(e, LABEL_KEYS))
      ];
      const note = noteOf(e);
      if (note) out.push(note);
      return out;
    }
    if (typeof e === 'number') return ['', e];
    const m = /^(.+?)\s*[:：=]\s*(.+)$/.exec(String(e));
    return m ? [m[1], m[2]] : [String(e)];
  });
}
/** First present option among several spellings. */
const GREEK = {
  α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', η: 'eta', θ: 'theta', λ: 'lambda', μ: 'mu', µ: 'mu',
  ν: 'nu', ρ: 'rho', σ: 'sigma', τ: 'tau', φ: 'phi', ω: 'omega'
};
const foldKey = k => {
  const lower = k.toLowerCase();
  if (!/[α-ωµ\s_-]/.test(lower)) return lower;
  return lower.replace(/[α-ωµ]/g, c => GREEK[c] || c).replace(/[\s_-]+/g, '');
};
const foldedKeys = new WeakMap();
const given = v => v !== undefined && v !== null && v !== '';
/** First of `keys` that o carries. Words also match in another case or spelling (fixedCost, fixed_cost); single letters never do, since m and M differ. */
export function opt(o, ...keys) {
  if (!isObj(o)) return undefined;
  for (const k of keys) {
    const value = o[k];
    if (given(value)) return value;
  }
  let own = foldedKeys.get(o);
  if (!own)
    foldedKeys.set(
      o, own = new Map(Object.keys(o).filter(k => k.length > 2 || /[α-ωµ]/.test(k)).map(k => [foldKey(k), k]))
    );
  if (!own.size) return undefined;
  for (const k of keys) { const hit = k.length > 1 && own.get(foldKey(k)); if (hit && given(o[hit])) return o[hit]; }
  return undefined;
}

/** Options of a spec with the data object's own keys laid over them. Keys are read through, so the engine can tell which ones a kind knows. */
export function of(d, o) {
  if (!isObj(d)) return o;
  const own = {};
  return new Proxy(d, {
    get: (t, k) => {
      const v = k in own ? own[k] : t[k];
      return v === undefined || v === Object.prototype[k] ? o[k] : v;
    },
    has: (t, k) => k in own || k in t || k in o, set: (_, k, v) => { own[k] = v; return true; },
    ownKeys: t => [...new Set([t, o, own].flatMap(Reflect.ownKeys))],
    getOwnPropertyDescriptor: (t, k) => [own, t, o].map(q => Reflect.getOwnPropertyDescriptor(q, k)).find(Boolean),
  });
}
/** "k = 100, x = 0.2 m" → { k: '100', x: '0.2 m' }: every part must set a short name to a number; else null. */
export function settings(text) {
  const out = {};
  for (const part of text.split(/[,，;；\n]+/)) {
    const m = /^\s*([A-Za-zα-ωΑ-Ω一-龥][\w一-龥₀-₉]{0,15}?)(?:\s*[=:：]\s*|\s+(?=[-+]?[\d.]))(.+?)\s*$/.exec(part);
    if (!m || num(m[2]) === null) return null;
    out[m[1].replace(/[₀-₉]/g, c => '₀₁₂₃₄₅₆₇₈₉'.indexOf(c))] = m[2];
  }
  return out;
}

/* ------------------------------------------------------------------ scene */
const BASE = 13;
const boxHit = (a, b, m = 0) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + m) * Math.max(
    0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + m
  );
/** Length of segment pq inside box b (Liang–Barsky). */
export function segInBox(px, py, qx, qy, b) {
  // Most sampled curve segments lie entirely outside the candidate label.
  // Reject them before allocating edge pairs or computing their length.
  if ((px < b[0] && qx < b[0]) || (px > b[2] && qx > b[2])
    || (py < b[1] && qy < b[1]) || (py > b[3] && qy > b[3])) return 0;
  let t0 = 0, t1 = 1;
  const dx = qx - px, dy = qy - py;
  for (const [p, q] of [[-dx, px - b[0]], [dx, b[2] - px], [-dy, py - b[1]], [dy, b[3] - py]]) {
    if (p === 0) { if (q < 0) return 0; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return 0; if (r > t0) t0 = r; } else { if (r < t0) return 0; if (r < t1) t1 = r; }
  }
  return (t1 - t0) * Math.hypot(dx, dy);
}

/*
 * Options are single letters because every kind uses them on every mark:
 *   f fill   s stroke   w width   d dash   o opacity   r corner radius
 *   z font size   b weight   a anchor (l|m|r)   h halo   m mono   i italic
 *   e arrow at end   E arrow at start
 *   l layer: back, main, top (text with a halo) or plain (last, no halo)
 */
export class Scene {
  constructor() {
    this.parts = { back: [], main: [], top: [], plain: [] };
    this.box = [Infinity, Infinity, -Infinity, -Infinity];
    this.steps = [];
    this.at = '';
    this.wrap = '';
    this.texts = [];
    this.lines = [];
    this.queue = [];
    this.notes = [];
    this.size = 0;
  }

  grow(x1, y1, x2 = x1, y2 = y1) {
    const b = this.box;
    if (!isNum(x1) || !isNum(y1) || !isNum(x2) || !isNum(y2)) return;
    b[0] = Math.min(b[0], x1, x2); b[1] = Math.min(b[1], y1, y2);
    b[2] = Math.max(b[2], x1, x2); b[3] = Math.max(b[3], y1, y2);
  }

  add(markup, layer = 'main') {
    this.size += markup.length; stopIf(this.size > 160_000);
    this.parts[layer].push([this.at, this.wrap, markup]);
    return this;
  }

  /** Everything drawn by `fn` belongs to steps `from` … `to` (open-ended without `to`). */
  on(from, to, fn) {
    if (typeof to === 'function') { fn = to; to = null; }
    const keep = this.at;
    this.at = from ? (to ? `${from}-${to}` : from > 1 ? String(from) : '') : '';
    fn();
    this.at = keep;
    return this;
  }

  /** Interaction marks (`data-vn`, `data-ve`) around what `fn` draws. */
  tag(attrs, fn) {
    const keep = this.wrap;
    this.wrap = attrs;
    fn();
    this.wrap = keep;
    return this;
  }

  /** Add one step caption and return its number. */
  step(label, say = '') {
    this.steps.push({ label: str(label, 40), say: str(say, 220) });
    return this.steps.length;
  }

  paint({ f, s, w, d, o, r } = {}, closed = false) {
    return `${f || !closed ? ` fill="${f || 'none'}"` : ' fill="none"'}${s ? ` stroke="${s}"` : ''}${s && w && w !== 1.5 ? ` stroke-width="${w}"` : ''}${d ? ` stroke-dasharray="${d === true ? '5 4' : d}"` : ''}${o !== undefined && o < 1 ? ` opacity="${o}"` : ''}${r ? ` rx="${r}"` : ''}`;
  }

  rect(x, y, w, h, q = {}) {
    this.grow(x, y, x + w, y + h);
    return this.add(`<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${this.paint(q, true)}/>`, q.l);
  }

  circle(x, y, r, q = {}) {
    this.grow(x - r, y - r, x + r, y + r);
    return this.add(`<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}"${this.paint(q, true)}/>`, q.l);
  }

  ellipse(x, y, rx, ry, q = {}) {
    this.grow(x - rx, y - ry, x + rx, y + ry);
    return this.add(
      `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}"${q.t ? ` transform="rotate(${r1(q.t)} ${r1(x)} ${r1(y)})"` : ''}${this.paint(q, true)}/>`,
      q.l
    );
  }

  /** Raw path data; give `box` when the extent matters for the viewBox. */
  path(d, q = {}, box = null) {
    if (box) this.grow(...box);
    return this.add(`<path d="${d}"${this.paint(q)}/>`, q.l);
  }

  /** Straight or poly line through points; `e` / `E` add arrowheads. */
  line(points, q = {}) {
    let pts = points.filter(p => p.every(Number.isFinite));
    if (pts.length < 2) return this;
    for (const [x, y] of pts) this.grow(x, y);
    const head = q.e === true || q.e === 1 ? 8 : q.e || 0;
    const tail = q.E === true || q.E === 1 ? 8 : q.E || 0;
    const heads = [];
    if (head) {
      const [a, b] = pts.slice(-2);
      heads.push(this.head(a, b, head, q));
      pts = [...pts.slice(0, -1), pull(a, b, head * 0.8)];
    }
    if (tail) {
      const [b, a] = pts;
      heads.push(this.head(a, b, tail, q));
      pts = [pull(a, b, tail * 0.8), ...pts.slice(1)];
    }
    if (q.k !== 0) this.lines.push([pts, q.k ?? 1]);
    this.add(`<path d="${vertices(pts)}${q.c ? 'Z' : ''}"${this.paint(q)}/>`, q.l);
    if (heads.length) this.add(`<path d="${heads.join('')}" fill="${q.s || C.ink2}"/>`, q.l);
    return this;
  }

  head([ax, ay], [bx, by], size) {
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const ux = (bx - ax) / len, uy = (by - ay) / len;
    const half = size * 0.44, cx = bx - ux * size, cy = by - uy * size;

    return `M${P(bx, by)}L${P(cx - uy * half, cy + ux * half)}L${P(cx + uy * half, cy - ux * half)}Z`;
  }

  /** Cubic edge with an arrowhead that follows the curve. */
  curve(p0, p1, p2, p3, q = {}) {
    const at = t => {
      const u = 1 - t;
      return [0, 1].map(i => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i]);
    };
    const pts = range(13, i => at(i / 12));
    for (const [x, y] of pts) this.grow(x, y);
    this.lines.push([pts, q.k ?? 1]);
    const head = q.e === true || q.e === 1 ? 8 : q.e || 0;
    let end = p3;
    if (head) {
      const from = Math.hypot(p3[0] - p2[0], p3[1] - p2[1]) > 1 ? p2 : at(0.9);
      end = pull(from, p3, head * 0.8);
      this.add(`<path d="${this.head(from, p3, head)}" fill="${q.s || C.ink2}"/>`, q.l);
    }
    this.add(`<path d="M${P(...p0)}C${P(...p1)} ${P(...p2)} ${P(...end)}"${this.paint(q)}/>`, q.l);
    return at;
  }

  /** Filled polygon. */
  poly(points, q = {}) {
    for (const [x, y] of points) this.grow(x, y);
    return this.add(
      `<path d="${vertices(points)}Z"${this.paint(q)}${q.j ? ' stroke-linejoin="round"' : ''}/>`, q.l
    );
  }

  dot(x, y, q = {}) {
    const r = q.r ?? 4.2;
    this.grow(x - r, y - r, x + r, y + r);
    this.texts.push([x - r, y - r, x + r, y + r]);
    return this.add(
      `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${q.open ? C.sheet : q.f || C.head}" stroke="${q.open ? q.f || C.head : C.sheet}"${q.open ? ' stroke-width="1.8"' : ''}/>`,
      q.l
    );
  }

  /** One text run centred vertically on y. Returns its box. */
  text(x, y, value, q = {}) {
    // Runs `[text, { b, f, dx }]` share one text element: the browser spaces them with
    // the real font, so a wider system font never pushes one into the next.
    const runs = Array.isArray(value) && value.every(r => Array.isArray(r) && (r[1] === undefined || isObj(r[1])))
      ? value.map(([t, p]) => [String(t ?? ''), p || {}])
      : null;
    const s = runs ? runs.map(r => r[0]).join('') : String(value ?? '');
    if (!s) return null;
    const z = q.z || BASE;
    const w = runs ? sum(runs.map(([t, p]) => measureTextWidth(t, z) * ((p.b ?? q.b) >= 600 ? 1.03 : 1) + (p.dx || 0)))
      : q.m ? [...String(s)].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e7f ? 1 : 0.602), 0) * z
      : measureTextWidth(s, z) * (q.b >= 600 ? 1.03 : 1);
    const x0 = q.a === 'l' ? x : q.a === 'r' ? x - w : x - w / 2;
    const box = [x0, y - z * 0.6, x0 + w, y + z * 0.6];
    const tilt = q.t ? ` transform="rotate(${r1(q.t)} ${r1(x)} ${r1(y)})"` : '';
    if (!q.t) {
      this.grow(...box);
      if (!q.free) this.texts.push(box);
    } else {
      const a = Math.abs(Math.sin(rad(q.t))) * w / 2 + z * 0.6, c = Math.abs(Math.cos(rad(q.t))) * w / 2 + z * 0.6;
      this.grow(x - c, y - a, x + c, y + a);
      if (!q.free) this.texts.push([x - c, y - a, x + c, y + a]);
    }
    const layer = q.l || (q.h ? 'top' : 'main');
    this.add(
      `<text x="${r1(x)}" y="${r1(y + z * 0.36)}"${tilt}${z !== BASE ? ` font-size="${z}"` : ''}${q.b ? ` font-weight="${q.b}"` : ''}${q.a === 'l' ? ' text-anchor="start"' : q.a === 'r' ? ' text-anchor="end"' : ''}${q.f ? ` fill="${q.f}"` : ''}${q.i ? ' font-style="italic"' : ''}${q.m ? ' font-family="var(--stg-font-mono,ui-monospace,Consolas,monospace)"' : ''}${q.u ? ` text-decoration="${q.u === true ? 'underline' : q.u}"` : ''}${q.o ? ` opacity="${q.o}"` : ''}>${runs ? runs.map(([t, p]) => `<tspan${p.dx ? ` dx="${p.dx}"` : ''}${p.b ? ` font-weight="${p.b}"` : ''}${p.f ? ` fill="${p.f}"` : ''}${p.u ? ` text-decoration="${p.u}"` : ''}>${esc(t)}</tspan>`).join('') : esc(s)}</text>`,
      layer
    );
    return box;
  }

  /** A small drawing from icons.js centred on (x, y), in the colours of `t` or its own. */
  icon(name, x, y, size = 24, t = TONES[hueOf(name)], q = {}) {
    const [body, lines, solid] = shapeOf(name), k = size / 24, s = q.s || t.line;
    if (!body && !lines) return this;
    this.grow(x - size / 2, y - size / 2, x + size / 2, y + size / 2);
    return this.add(
      `<g transform="translate(${r1(x - size / 2)} ${r1(y - size / 2)}) scale(${Math.round(k * 100) / 100})" fill="none" stroke="${s}" stroke-width="${Math.round(170 / k ** 0.6) / 100}" stroke-linecap="round" stroke-linejoin="round">${body ? `<path d="${body}" fill="${q.f || t.soft}"/>` : ''}${lines ? `<path d="${lines}"/>` : ''}${solid ? `<path d="${solid}" fill="${s}" stroke="none"/>` : ''}</g>`,
      q.l
    );
  }

  /** Wrapped text block centred on (x, y). Returns { w, h, lines }. */
  para(x, y, value, width, q = {}) {
    const z = q.z || BASE, lh = q.lh || Math.round(z * 1.34);
    const lines = wrapText(str(value, 400), width, z, q.n || 4);
    lines.forEach((line, i) => this.text(x, y + (i - (lines.length - 1) / 2) * lh, line, q));
    return { w: Math.max(0, ...lines.map(l => measureTextWidth(l, z))), h: lines.length * lh, lines };
  }

  /** Text on its own small plate; keeps a label readable on top of lines. */
  chip(x, y, value, q = {}) {
    const z = q.z || 12, t = q.t || TONES.neutral;
    const w = measureTextWidth(value, z) + (q.px ?? 12), h = q.ht || Math.round(z * 1.7);
    this.rect(x - w / 2, y - h / 2, w, h, {
      f: q.f || t.soft, s: q.s === undefined ? t.line : q.s, w: 1.1, r: q.r ?? h / 2, l: q.l || 'top'
    });
    this.text(x, y, value, { z, b: q.b || 600, f: q.c || t.text, l: q.l || 'top' });
    return [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
  }

  /**
   * A label beside a point. Tries positions around the anchor and keeps the
   * one that touches the fewest texts and lines. Runs after the drawing is
   * complete, so later curves count too.
   */
  label(x, y, value, q = {}) {
    const s = String(value ?? '');
    if (!s) return this;
    const at = this.at, wrap = this.wrap;
    this.queue.push(() => {
      const z = q.z || BASE, w = measureTextWidth(s, z) * (q.b >= 600 ? 1.03 : 1), h = z * 1.1;
      const prefer = q.p || 'ne';
      let best = null;
      const dirs = ORDER[Object.hasOwn(ORDER, prefer) ? prefer : 'ne'];
      for (let ring = 0; ring < 3; ring++) {
        const gap = (q.g ?? 8) + (ring === 0 ? 0 : ring === 1 ? 9 : 22);
        for (let i = 0; i < dirs.length; i++) {
          let cost = i * 5 + ring * 16;
          if (best && cost >= best.cost) break;
          const dir = dirs[i];
          const [ux, uy] = DIR[dir];
          const cx = x + ux * (gap + w / 2) * (uy ? (ux ? 0.86 : 1) : 1), cy = y + uy * (gap + h / 2) * (ux ? 0.86 : 1);
          const b = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
          if (this.limit) {
            const m = this.limit;
            cost += (Math.max(0, m[0] - b[0]) + Math.max(0, b[2] - m[2]) + Math.max(0, m[1] - b[1])
              + Math.max(0, b[3] - m[3])) * 7;
          }
          if (best && cost >= best.cost) continue;
          const padded = [b[0] - 4, b[1], b[2] + 4, b[3]];
          for (const t of this.texts) {
            cost += boxHit(padded, t, 2) * 1.6;
            if (best && cost >= best.cost) break;
          }
          if (best && cost >= best.cost) continue;
          for (const [pts, k] of this.lines) {
            if (k === 0) continue;
            for (let n = 0; n + 1 < pts.length; n++) {
              cost += segInBox(pts[n][0], pts[n][1], pts[n + 1][0], pts[n + 1][1], b) * 2.2 * k;
              if (best && cost >= best.cost) break;
            }
            if (best && cost >= best.cost) break;
          }
          if (!best || cost < best.cost) best = { cost, cx, cy };
        }
        if (best.cost < 14 + ring * 16) break;
      }
      const keepAt = this.at, keepWrap = this.wrap;
      this.at = at;
      this.wrap = wrap;
      this.text(best.cx, best.cy, s, { h: true, ...q, a: 'm', p: undefined, g: undefined });
      this.at = keepAt;
      this.wrap = keepWrap;
    });
    return this;
  }

  /** Reserve space no automatic label should cover. */
  block(x1, y1, x2, y2) { this.texts.push([x1, y1, x2, y2]); return this; }

  flush() { while (this.queue.length) this.queue.shift()(); }

  // Readouts are computed from the original data, not interpolated from the
  // simplified display path. A probe is optional even on a static export.
  probe(label, rows, initial = 0, key = '', mode = '') {
    if (rows.length < 2 || rows.length > 81) return;
    const points = rows.map(row => row.map((v, i) => i === 2 ? v : r1(v)));
    if (points.some(p => p.some((v, i) => i === 2 ? ![].concat(v).every(s => typeof s === 'string' && s.length <= 120) : !isNum(v)))) return;
    const value = JSON.stringify([label, points, initial, key, mode]);
    if (value.length <= 8000) this.probeAttr = ` data-vp="${esc(value)}"`;
  }

  /** Final SVG string. */
  render({ pad = 12, minW = 120, page = 0 } = {}) {
    this.flush();
    let [x1, y1, x2, y2] = this.box;
    if (!Number.isFinite(x1)) return null;
    x1 = Math.floor(x1 - pad);
    y1 = Math.floor(y1 - pad);
    x2 = Math.ceil(x2 + pad);
    y2 = Math.ceil(y2 + pad);
    if (x2 - x1 < minW) { const g = Math.ceil((minW - (x2 - x1)) / 2); x1 -= g; x2 += g; }
    const layer = items => {
      let out = '', open = '';
      for (const [at, wrap, markup] of items) {
        if (page && at) {
          const [from, to] = at.split('-').map(Number);
          if (page < from || (to !== undefined && page > to)) continue;
        }
        const key = `${at && !page ? ` data-step="${at}"` : ''}${wrap ? ` ${wrap}` : ''}`;
        if (key !== open) { if (open) out += '</g>'; if (key) out += `<g${key}>`; open = key; }
        out += markup;
      }
      return open ? `${out}</g>` : out;
    };
    const top = layer(this.parts.top);
    const svg = `<svg${this.subject ? ' data-vplate="1"' : ''} xmlns="http://www.w3.org/2000/svg" viewBox="${x1} ${y1} ${x2 - x1} ${y2 - y1}"><g text-anchor="middle" font-size="${BASE}" stroke-width="1.5">${layer(this.parts.back)}${layer(this.parts.main)}${top ? `<g paint-order="stroke" stroke="${C.sheet}" stroke-width="4" stroke-linejoin="round">${top}</g>` : ''}${layer(this.parts.plain)}</g></svg>`;
    if (!this.probeAttr || this.steps.length > 1) return svg;
    const interactive = '<svg' + this.probeAttr + svg.slice(4);
    return new TextEncoder().encode(interactive).length <= 20000 ? interactive : svg;
  }
}
const pull = ([ax, ay], [bx, by], by2) => {
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const k = Math.min(by2, len * 0.9) / len;
  return [bx - (bx - ax) * k, by - (by - ay) * k];
};
const DIR = { n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0], nw: [-1, -1] };
const ORDER = {
  n: ['n', 'ne', 'nw', 'e', 'w', 's', 'se', 'sw'], ne: ['ne', 'nw', 'n', 'e', 'se', 'w', 'sw', 's'],
  e: ['e', 'ne', 'se', 'n', 's', 'w', 'nw', 'sw'], se: ['se', 'sw', 's', 'e', 'ne', 'w', 'nw', 'n'],
  s: ['s', 'se', 'sw', 'e', 'w', 'n', 'ne', 'nw'], sw: ['sw', 'se', 's', 'w', 'nw', 'e', 'ne', 'n'],
  w: ['w', 'nw', 'sw', 'n', 's', 'e', 'ne', 'se'], nw: ['nw', 'ne', 'n', 'w', 'sw', 'e', 'se', 's'],
};

/* ---------------------------------------------------------- small shapes */
/** Angle mark at a vertex between two directions (radians, screen axes). */
export function angleMark(S, x, y, a1, a2, r, q = {}) {
  let d = (a2 - a1) % (2 * Math.PI);
  if (d <= -Math.PI) d += 2 * Math.PI; else if (d > Math.PI) d -= 2 * Math.PI;
  const p = a => [x + r * Math.cos(a), y + r * Math.sin(a)];
  if (Math.abs(Math.abs(d) - Math.PI / 2) < 0.009 && q.right !== false) {
    const s = r * 0.62, u = [Math.cos(a1) * s, Math.sin(a1) * s], w = [Math.cos(a2) * s, Math.sin(a2) * s];
    S.path(
      `M${P(x + u[0], y + u[1])}L${P(x + u[0] + w[0], y + u[1] + w[1])}L${P(x + w[0], y + w[1])}`,
      { s: q.s || C.ink2, w: q.w || 1.3 }
    );
  } else {
    if (q.f) S.path(`M${P(x, y)}L${P(...p(a1))}A${P(r, r)} 0 0 ${d > 0 ? 1 : 0} ${P(...p(a1 + d))}Z`, { f: q.f });
    S.path(`M${P(...p(a1))}A${P(r, r)} 0 0 ${d > 0 ? 1 : 0} ${P(...p(a1 + d))}`, { s: q.s || C.ink2, w: q.w || 1.3 });
  }
  if (q.text) {
    const m = a1 + d / 2, g = r + (q.gap ?? 13);
    S.text(x + g * Math.cos(m), y + g * Math.sin(m), q.text, { z: q.z || 12, f: q.c || C.ink, h: true, b: q.b });
  }
}

/** Dimension line with end ticks and a centred value. */
export function measure(S, x1, y1, x2, y2, text, q = {}) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len, ny = (x2 - x1) / len, k = q.off ?? 16, t = 4;
  const a = [x1 + nx * k, y1 + ny * k], b = [x2 + nx * k, y2 + ny * k];
  S.path(
    `M${P(...a)}L${P(...b)}M${P(a[0] - nx * t, a[1] - ny * t)}L${P(a[0] + nx * t, a[1] + ny * t)}M${P(b[0] - nx * t, b[1] - ny * t)}L${P(b[0] + nx * t, b[1] + ny * t)}`,
    { s: q.s || C.ink3, w: 1.1 },
    [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]
  );
  if (text)
    S.text(
      (a[0] + b[0]) / 2 + nx * (q.g ?? (ny ? 9 : 4)), (a[1] + b[1]) / 2 + ny * (q.g ?? 9), text,
      { z: q.z || 12, f: q.f || C.ink2, h: true, a: Math.abs(nx) > 0.7 ? (nx > 0 ? 'l' : 'r') : 'm' }
    );
}

/** Swatch + name entries on one or more centred rows. */
export function legend(S, cx, y, entries, q = {}) {
  const z = q.z || 12, gap = 18, max = q.max || 520;
  const items = entries.filter(e => e?.[0]).map(([name, t, shape]) => ({
    name, t, shape, w: measureTextWidth(name, z) + 17
  }));
  let row = [], width = 0, top = y;
  const flush = () => {
    let x = cx - (width - gap) / 2;
    for (const it of row) {
      if (it.shape === 'line')
        S.path(`M${P(x, top)}h13`, { s: it.t.line || it.t, w: 2.2 }, [x, top - 2, x + 13, top + 2]);
      else if (it.shape === 'dash')
        S.path(`M${P(x, top)}h13`, { s: it.t.line || it.t, w: 1.8, d: '4 3' }, [x, top - 2, x + 13, top + 2]);
      else if (it.shape === 'open')
        S.circle(x + 5, top, 4, { f: C.sheet, s: it.t.line || it.t, w: 1.8 });
      else
        S.rect(x, top - 5, 10, 10, { f: it.t.line || it.t, r: 2.5 });
      S.text(x + 17, top, it.name, { z, a: 'l', f: C.ink2 });
      x += it.w + gap;
    }
    row = [];
    width = 0;
    top += Math.round(z * 1.6);
  };
  for (const it of items) { if (row.length && width + it.w > max) flush(); row.push(it); width += it.w + gap; }
  if (row.length) flush();
  return top;
}

/**
 * Frame-by-frame drawing without repeating what stays put: for every key the
 * value is asked per frame and painted once for each run of equal values.
 */
export function film(S, frames, keys, get, paint) {
  const n = frames.length;
  for (const key of keys) {
    let from = 0, was = get(frames[0], key, 0);
    for (let f = 1; f <= n; f++) {
      const now = f < n ? get(frames[f], key, f) : undefined;
      if (f < n && now === was) continue;
      if (was !== undefined && was !== '' && was !== null) {
        const a = from + 1, b = f;
        S.on(a === 1 && b === n ? 0 : a, b === n ? null : b, () => paint(key, was, frames[from], from));
      }
      from = f;
      was = now;
    }
  }
}

/** Give every node of a picture its drawing, when enough of them name something that can be drawn. */
export function dress(nodes, q = {}) {
  const icons = pictogramsFor(nodes.map(n => n.label), nodes.map(n => n.icon), q);
  nodes.forEach((n, i) => { n.icon = icons?.[i] || ''; });
  return Boolean(icons);
}
/** The colours of a node: its own tone, then what it stands for. */
export const nodeTone = (n, fallback = TONES.neutral) => (n.missing ? TONES.danger
  : n.tone ? toneOf(n.tone)
  : n.emphasis ? TONES.accent
  : fallback);

const TILE = 38;
/** Tick marks on the unit circle and on its projection. */
export function dial(S, radius) {
  S.circle(0, 0, radius, { s: TONES.info.line, w: 1.9, f: TONES.info.soft, l: 'back' });
  const marks = range(24, i => {
    const a = rad(15 * i), c = Math.cos(a), s = Math.sin(a), start = radius - (i % 2 ? 4 : 8);
    return `M${P(start * c, start * s)}L${P(c * radius, s * radius)}`;
  });
  S.path(marks.join(''), { s: TONES.info.line, w: 1.2, l: 'back' });
}

/** Card-like node: soft fill, tone border, up to two text levels and a drawing. Returns its size. */
export function nodeSize(label, note = '', { max = 150, min = 56, z = 13, n = 3, px = 24, icon = '', tight = false } = {}) {
  const tile = icon ? (tight ? TILE - 8 : TILE) : 0, lines = wrapText(label || ' ', max - px, z, n);
  const sub = note ? wrapText(note, max - px + 6, 11.5, 2) : [];
  const w = Math.max(
    min, ...lines.map(l => measureTextWidth(l, z) * 1.03 + px), ...sub.map(l => measureTextWidth(l, 11.5) + px - 4)
  );
  return {
    w: Math.min(max + 6, Math.ceil(w)) + tile,
    h: Math.max(icon && !tight ? 46 : 34, lines.length * 17.5 + sub.length * 15 + (tight ? 13 : 15)), lines, sub, z,
    icon, tight
  };
}
export function node(S, x, y, size, q = {}) {
  const t = q.t || TONES.neutral, { w, h, lines, sub: notes, z, icon } = size, marks = q.marks || {};
  const q2 = {
    f: q.f || t.soft, s: q.s || t.line, w: q.w || (marks.emphasis ? 2 : 1.3),
    d: marks.missing || marks.dashed ? '5 3.5' : 0, o: marks.faded ? 0.5 : 1
  };
  if (q.shape === 'pill')
    S.rect(x - w / 2, y - h / 2, w, h, { ...q2, r: h / 2 });
  else if (q.shape === 'circle')
    S.circle(x, y, Math.max(w, h) / 2, q2);
  else if (q.shape === 'diamond')
    S.poly([[x, y - h / 2 - 7], [x + w / 2 + 12, y], [x, y + h / 2 + 7], [x - w / 2 - 12, y]], { ...q2, j: 1 });
  else if (q.shape === 'none')
    S.grow(x - w / 2, y - h / 2, x + w / 2, y + h / 2);
  else
    S.rect(x - w / 2, y - h / 2, w, h, { ...q2, r: q.r ?? (icon ? 11 : 8) });
  const total = lines.length * 17.5 + notes.length * 15;
  let ty = y - total / 2, tx = x;
  if (icon) {
    const r = size.tight ? 12 : 16, cx = x - w / 2 + r + 8, own = t === TONES.neutral ? TONES[hueOf(icon)] : t;
    S.circle(cx, y, r, { f: t === TONES.neutral ? own.soft : C.sheet, o: marks.faded ? 0.5 : 1 });
    S.icon(icon, cx, y, r * 1.3, own);
    tx = cx + r + 7;
  }
  const a = icon ? 'l' : undefined;
  for (const line of lines) {
    S.text(tx, ty + 8.75, line, {
      z, a, b: q.b ?? 600, f: q.c || (marks.faded ? C.ink3 : t.text), m: q.m, u: marks.struck ? 'line-through' : 0
    });
    ty += 17.5;
  }
  for (const line of notes) { S.text(tx, ty + 7, line, { z: 11.5, a, f: C.ink2 }); ty += 15; }
  if (marks.tag) S.chip(x, y - h / 2, marks.tag, { z: 10.5, t: t === TONES.neutral ? TONES.muted : t, l: 'plain' });
  S.block(x - w / 2, y - h / 2, x + w / 2, y + h / 2);
}

/** A row of coloured letter cells in few bytes: one path per tone, one text run. */
export function strip(S, x, y, cells, { w = 23, h = 22, z = 13, gap = 1 } = {}) {
  const by = new Map();
  cells.forEach(([, t], i) => by.set(
    t, `${by.get(t) || ''}M${P(x + i * w + gap, y - h / 2)}h${w - 2 * gap}v${h}h${2 * gap - w}Z`
  ));
  S.grow(x, y - h / 2, x + cells.length * w, y + h / 2);
  for (const [t, d] of by) S.path(d, { f: t.soft, s: t.line, w: 1.2 });
  S.add(
    `<text y="${r1(y + z * 0.36)}" font-size="${z}" font-weight="700">${cells.map(([c, t], i) => `<tspan x="${r1(x + (i + 0.5) * w)}" fill="${t.text}">${esc(c)}</tspan>`).join('')}</text>`
  );
}

/**
 * Computed results in one quiet line under the drawing: [["面积", "6"], …] or
 * plain strings. Values the engine solved belong here, so nobody has to trust
 * a number the tutor worked out in its head.
 */
export function facts(S, entries, q = {}) {
  // In a stepped picture the result is what the steps arrive at.
  if (S.steps.length > 1 && !S.at && !q.now)
    return void S.on(S.steps.length, () => facts(S, entries, { ...q, now: true }));
  const items = entries.filter(Boolean)
    .map(e => (Array.isArray(e) ? [str(e[0]), str(e[1], 120)] : ['', str(e, 120)]))
    .filter(e => e[1]);
  if (!items.length) return;
  S.flush();
  const z = 13, gap = 20, [x1, , x2, y2] = S.box;
  const cx = q.x ?? (x1 + x2) / 2, max = Math.max(q.max || 0, x2 - x1, 300);
  const w = item => item.width ??= (item[0] ? measureTextWidth(item[0], z) + 6 : 0)
    + measureTextWidth(item[1], z) * 1.05;
  // A long explanation wraps instead of widening (and so shrinking) the picture.
  for (let i = 0; i < items.length; i++)
    if (w(items[i]) > max * 1.04) {
      const [k, val] = items[i], head = k ? measureTextWidth(k, z) + 6 : 0,
        lines = wrapText(val, (max - head) / 1.03, z, 3);
      items.splice(i, 1, ...lines.map((line, n) => Object.assign([n ? '' : k, line], { own: true })));
      i += lines.length - 1;
    }
  let rows = [[]], used = 0;
  for (const it of items) {
    const need = w(it);
    if (rows.at(-1).length && (used + gap + need > max || it.own || rows.at(-1).at(-1).own)) {
      rows.push([]);
      used = 0;
    }
    used += (rows.at(-1).length ? gap : 0) + need;
    rows.at(-1).push(it);
  }
  // Keep related quantities in balanced rows instead of leaving a
  // short result on its own below three wide pairs.
  if (rows.length > 1 && rows.at(-1).length === 1 && rows.at(-2).length >= 3) {
    const last = rows.at(-1), prev = rows.at(-2), pair = prev.at(-1);
    if (!last[0].own && w(pair) + gap + w(last[0]) <= max) last.unshift(prev.pop());
  }
  let y = y2 + (q.gap ?? 25);
  // One text run per row: the browser spaces it with the real font, so a wider
  // system font can never push a value into its neighbour.
  for (const row of rows) {
    const width = sum(row.map(w)) + gap * (row.length - 1);
    S.grow(cx - width / 2, y - 8, cx + width / 2, y + 8);
    S.texts.push([cx - width / 2, y - 8, cx + width / 2, y + 8]);
    S.add(
      `<text x="${Math.round(cx)}" y="${Math.round(y + 4.5)}" font-size="${z}" font-weight="600" fill="${C.head}">${row.map(([k, val], i) => `${k ? `<tspan${i ? ` dx="${gap}"` : ''} font-weight="400" fill="${C.ink2}">${esc(k)}</tspan>` : ''}<tspan dx="${k ? 6 : i ? gap : 0}"${k && val.length <= 16 ? ` fill="${TONES.info.text}" font-weight="700"` : ''}>${esc(val)}</tspan>`).join('')}</text>`
    );
    y += 22;
  }
}
