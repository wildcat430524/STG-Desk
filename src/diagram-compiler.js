import { i18n } from './i18n.js';
/**
 * Fast, deterministic declarative diagram-to-SVG compiler for STG learning visuals.
 *
 * Fast models rarely write the spec exactly as documented, so every spec first
 * goes through `normalizeDiagramSpec`: string nodes, `source`/`target` edges,
 * endpoints given by label or index, field aliases, a missing layout and
 * sentence-long labels are brought into one canonical shape before layout.
 *
 * No third-party dependencies — runs identically in Node and browser.
 */

import { clampSvgStepMarks, semanticColor } from './visual-repair.js';
import { MAX_SVG_BYTES } from './visual-svg.js';

import { esc, measureTextWidth, wrapText, renderMultilineText } from './diagram-text.js';
import { lessonLayouts, prepareLesson, compileLesson } from './lesson-layouts.js';
export { measureTextWidth, wrapText };

export const DIAGRAM_LAYOUTS = ['flow', 'slots', 'sequence', 'layers', 'concept', ...lessonLayouts];

const VALID_TONES = new Set(['neutral', 'muted', 'accent', 'info', 'ok', 'warn', 'danger', 'teal']);

const TONE = {
  neutral: {
    fill: 'var(--sheet)',
    stroke: 'var(--rule-strong)',
    text: 'var(--ink-heading)',
    sub: 'var(--ink-2)',
    strokeWidth: 1.2,
  },
  muted: {
    fill: 'var(--paper)',
    stroke: 'var(--rule)',
    text: 'var(--ink-2)',
    sub: 'var(--ink-3)',
    strokeWidth: 1.1,
  },
  accent: {
    fill: 'var(--accent-soft)',
    stroke: 'var(--accent)',
    text: 'var(--accent-text)',
    sub: 'var(--ink-2)',
    strokeWidth: 1.5,
  },
  info: {
    fill: 'var(--r-contains-soft)',
    stroke: 'var(--r-contains)',
    text: 'var(--r-contains-text)',
    sub: 'var(--ink-2)',
    strokeWidth: 1.4,
  },
  ok: {
    fill: 'var(--ok-soft)',
    stroke: 'var(--ok)',
    text: 'var(--ok-text)',
    sub: 'var(--ink-2)',
    strokeWidth: 1.5,
  },
  warn: {
    fill: 'var(--warn-soft)',
    stroke: 'var(--warn)',
    text: 'var(--warn-text)',
    sub: 'var(--ink-2)',
    strokeWidth: 1.4,
  },
  danger: {
    fill: 'var(--danger-soft)',
    stroke: 'var(--danger)',
    text: 'var(--danger-text)',
    sub: 'var(--ink-2)',
    strokeWidth: 1.5,
  },
  teal: {
    fill: 'var(--r-needs-soft)',
    stroke: 'var(--r-needs)',
    text: 'var(--r-needs-text)',
    sub: 'var(--ink-2)',
    strokeWidth: 1.4,
  },
};

// Words and colour names fast models use instead of the documented tone keys.
const TONE_ALIASES = {
  blue: 'info', contains: 'info', note: 'info', purple: 'info', violet: 'info', indigo: 'info',
  green: 'ok', success: 'ok', extends: 'ok', good: 'ok', pass: 'ok', done: 'ok', correct: 'ok', positive: 'ok', yes: 'ok', right: 'ok',
  amber: 'warn', yellow: 'warn', orange: 'warn', causes: 'warn', warning: 'warn', caution: 'warn', attention: 'warn', pending: 'warn', decision: 'warn', brown: 'warn', gold: 'warn',
  red: 'danger', error: 'danger', contrast: 'danger', fail: 'danger', failure: 'danger', bad: 'danger', wrong: 'danger', negative: 'danger', critical: 'danger', no: 'danger',
  cyan: 'teal', needs: 'teal', aqua: 'teal',
  primary: 'accent', highlight: 'accent', key: 'accent', important: 'accent', focus: 'accent', main: 'accent', core: 'accent', emphasis: 'accent', pink: 'accent',
  gray: 'muted', grey: 'muted', secondary: 'muted', disabled: 'muted', inactive: 'muted', faded: 'muted',
  default: 'neutral', normal: 'neutral', plain: 'neutral', white: 'neutral', black: 'neutral',
};
const VAR_TONE = { danger: 'danger', accent: 'accent', warn: 'warn', ok: 'ok', 'r-needs': 'teal', 'r-contains': 'info', 'r-isa': 'info', ink: 'neutral', 'ink-2': 'neutral', 'ink-3': 'muted', 'rule-strong': 'muted', rule: 'muted', sheet: 'neutral', paper: 'muted' };

function normTone(raw, fallback = 'neutral') {
  const key = String(raw || '').trim().toLowerCase();
  if (!key) return fallback;
  if (VALID_TONES.has(key)) return key;
  if (TONE_ALIASES[key]) return TONE_ALIASES[key];
  if (/^(?:#[0-9a-f]{3,8}|rgba?\(|hsla?\()/.test(key)) {
    const match = /^var\(--([\w-]+)\)$/.exec(semanticColor(key, 'stroke'));
    if (match && VAR_TONE[match[1]]) return VAR_TONE[match[1]];
  }
  return fallback;
}

function toneOf(raw, fallback = 'neutral') {
  return TONE[normTone(raw, fallback)];
}

function strokeColorFor(raw, fallback = 'var(--ink-3)') {
  if (!raw) return fallback;
  const key = normTone(raw, '');
  if (!key || key === 'neutral' || key === 'muted') return fallback;
  return TONE[key].stroke;
}

function markerIdFor(raw, fallback = 'm-muted') {
  const key = normTone(raw, '');
  if (!key || key === 'neutral' || key === 'muted') return fallback;
  return `m-${key}`;
}

function stepAttr(step) {
  if (step === undefined || step === null || step === '') return '';
  if (typeof step === 'number' && Number.isSafeInteger(step) && step >= 1) return ` data-step="${step}"`;
  if (typeof step === 'string' && /^\s*\d+(?:\s*-\s*\d+)?\s*$/.test(step)) return ` data-step="${step.trim()}"`;
  return '';
}

function startStepNumber(step) {
  if (typeof step === 'number' && Number.isSafeInteger(step) && step >= 1) return step;
  if (typeof step === 'string') {
    const m = /^\s*(\d+)/.exec(step);
    if (m) return Number(m[1]);
  }
  return null;
}

const arrows = [
    ['m-muted', 'var(--ink-3)'],
    ['m-accent', 'var(--accent)'],
    ['m-info', 'var(--r-contains)'],
    ['m-ok', 'var(--ok)'],
    ['m-warn', 'var(--warn)'],
    ['m-danger', 'var(--danger)'],
    ['m-teal', 'var(--r-needs)'],
  ].map(([id, color]) => [id,
    `<marker id="${id}" viewBox="0 0 10 10" refX="8.2" refY="5" markerWidth="6.2" markerHeight="6.2" orient="auto-start-reverse"><path d="M1.2 1.8L8.8 5L1.2 8.2z" fill="${color}"/></marker>`
  ]);
arrows.push(['m-dot', '<marker id="m-dot" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="4.6" markerHeight="4.6"><circle cx="4" cy="4" r="2.6" fill="var(--accent)"/></marker>']);

// Avoid copying, validating and sanitizing an entire marker palette per card.
function sharedMarkers(body) {
  if (!body.includes('url(#m-')) return '';
  let used = '';
  for (const [id, markup] of arrows) if (body.includes(`url(#${id})`)) used += markup;
  return `<defs>${used}</defs>`;
}

// Store local indices only, never interpolate the author's node IDs into markup.
function edgeMark(indices, from, to) {
  const i = indices.get(String(from)), j = indices.get(String(to));
  return i == null || j == null ? '' : ` data-ve="${i}-${j}"`;
}

function renderPillLabel(text, cx, cy, { tone = 'neutral', fontSize = 11.5, maxWidth = 136, step = null, edge = '' } = {}) {
  const label = String(text || '').trim();
  if (!label) return '';
  const style = toneOf(tone, 'neutral');
  const rawW = measureTextWidth(label, fontSize);
  const lines = rawW > maxWidth ? wrapText(label, maxWidth, fontSize - 0.5, 2) : [label];
  const usedFont = lines.length > 1 ? fontSize - 0.5 : fontSize;
  const maxLineW = Math.max(...lines.map(l => measureTextWidth(l, usedFont)));
  const w = Math.max(38, maxLineW + 16);
  const h = lines.length > 1 ? 33 : 21;
  const x = Math.round(cx - w / 2);
  const y = Math.round(cy - h / 2);
  const rx = lines.length > 1 ? 10 : 10.5;
  const fill = tone === 'neutral' ? 'var(--sheet)' : style.fill;
  const stroke = tone === 'neutral' ? 'var(--rule)' : style.stroke;
  const ink = tone === 'neutral' ? 'var(--ink-2)' : style.text;
  const txt = renderMultilineText(lines, cx, cy, { fontSize: usedFont, lineHeight: 13.5, fill: ink, weight: '600' });
  return `<g${stepAttr(step)}${edge}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="0.95"/>${txt}</g>`;
}

function renderFocusRing(x, y, w, h, rx, step) {
  const s = startStepNumber(step);
  if (!s) return '';
  return `<rect data-step="${s}-${s}" x="${x - 3.5}" y="${y - 3.5}" width="${w + 7}" height="${h + 7}" rx="${rx + 3.5}" fill="none" stroke="var(--accent)" stroke-opacity="0.32" stroke-width="3"/>`;
}

/** Title and sub lines of a card; a card without a sub may use three title lines. */
function cardLines(node, innerW, maxTitleLines = null) {
  const titleSize = node.emphasis ? 13.5 : 13;
  return {
    titleLines: wrapText(node.label, innerW, titleSize, maxTitleLines || (node.sub ? 2 : 3)),
    subLines: node.sub ? wrapText(node.sub, innerW, 11.5, maxTitleLines ? 2 : 3) : [],
  };
}

/** Height a card of width `w` needs so that its wrapped text never overflows. */
function cardHeight(node, w, { min = 50, maxTitleLines = null } = {}) {
  const { titleLines, subLines } = cardLines(node, Math.max(54, w - 24), maxTitleLines);
  return Math.max(min, Math.ceil(22 + titleLines.length * 17 + (subLines.length ? subLines.length * 15.5 + 6 : 0)));
}

function renderCardNode(x, y, w, h, node, { rx = 10, hasSteps = false, maxTitleLines = null, nodeIndex } = {}) {
  const isMissing = Boolean(node.missing);
  const isFaded = Boolean(node.faded);
  const toneKey = isMissing ? 'danger' : normTone(node.tone, node.emphasis ? 'accent' : 'neutral');
  const t = toneOf(toneKey);
  const fill = isMissing ? 'none' : t.fill;
  const dash = isMissing || node.dashed ? ' stroke-dasharray="5 3.5"' : '';
  const sw = node.emphasis ? Math.max(1.8, t.strokeWidth) : t.strokeWidth;
  const op = isFaded ? ' opacity="0.46"' : '';

  const titleSize = node.emphasis ? 13.5 : 13;
  const subSize = 11.5;
  const innerW = Math.max(54, w - 24);
  const { titleLines, subLines } = cardLines(node, innerW, maxTitleLines);

  const titleH = titleLines.length * 17;
  const subH = subLines.length ? subLines.length * 15.5 + 4 : 0;
  const blockH = titleH + subH;
  const startY = y + (h - blockH) / 2;
  const titleCenterY = startY + titleH / 2;
  const subCenterY = startY + titleH + 4 + (subLines.length * 15.5) / 2;
  const cx = Math.round(x + w / 2);

  let out = '';
  if (hasSteps && node.step && startStepNumber(node.step) > 1) {
    out += renderFocusRing(x, y, w, h, rx, node.step);
  }
  out += `<g${stepAttr(node.step)}${op}${nodeIndex == null ? '' : ` data-vn="${nodeIndex}"`}>`;
  out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${t.stroke}" stroke-width="${sw}"${dash}/>`;
  if (node.tag) {
    const tagW = Math.max(30, measureTextWidth(node.tag, 10) + 12);
    out += `<rect x="${x + 8}" y="${y - 9}" width="${tagW}" height="17" rx="8.5" fill="var(--sheet)" stroke="${t.stroke}" stroke-width="0.95"/>`;
    out += `<text x="${x + 8 + tagW / 2}" y="${y - 0.5}" font-size="10" font-weight="600" fill="${t.text}" text-anchor="middle" dominant-baseline="central">${esc(node.tag)}</text>`;
  }
  out += renderMultilineText(titleLines, cx, titleCenterY, {
    fontSize: titleSize,
    lineHeight: 17,
    fill: t.text,
    weight: '600',
    struck: Boolean(node.struck),
  });
  if (subLines.length) {
    out += renderMultilineText(subLines, cx, subCenterY, {
      fontSize: subSize,
      lineHeight: 15.5,
      fill: t.sub,
    });
  }
  out += '</g>';
  return out;
}

/* ============================================================================
 * 0. INPUT NORMALIZATION (string nodes, aliases, label/index references)
 * ========================================================================== */
const LABEL_KEYS = ['label', 'text', 'name', 'title', 'value', 'content', 'caption', 'heading'];
const SUB_KEYS = ['sub', 'subtitle', 'desc', 'description', 'detail', 'details', 'note', 'explain', 'explanation', 'hint'];
const FROM_KEYS = ['from', 'source', 'src', 'start', 'begin', 'head', 'parent', 'sender', 'origin'];
const TO_KEYS = ['to', 'target', 'dst', 'dest', 'end', 'tail', 'child', 'receiver', 'destination'];
const EDGE_LABEL_KEYS = ['label', 'text', 'name', 'relation', 'rel', 'title', 'verb', 'action', 'desc', 'description'];
const MESSAGE_LABEL_KEYS = ['label', 'text', 'msg', 'message', 'name', 'content', 'action', 'title', 'call', 'request'];
const MESSAGE_NOTE_KEYS = ['note', 'say', 'detail', 'desc', 'description', 'explain', 'explanation', 'comment'];
// What each layout shows in full. A larger diagram is declined as a whole, never
// cut: a picture that silently leaves out part of the lesson teaches it wrong.
const ROOM = Object.freeze({
  nodes: 12, edges: 20, concepts: 14, groups: 9, members: 8, slots: 26, marks: 12, layers: 12, parts: 10, actors: 5, messages: 12,
});
/** The most that is read at all. */
const MANY = 200;
const tooMany = (...pairs) => pairs.some(([list, room]) => Array.isArray(list) && list.length > room);

const NODE_FLAGS = ['emphasis', 'missing', 'dashed', 'struck', 'faded', 'step', 'group', 'accent', 'weight', 'index'];
const LONG_LABEL_PX = 300;

function textOf(value) {
  if (typeof value === 'string') return value.replace(/\s+/g, ' ').trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function pickStr(obj, keys) {
  if (!obj || typeof obj !== 'object') return '';
  for (const key of keys) {
    const text = textOf(obj[key]);
    if (text) return text;
  }
  return '';
}

function firstValue(obj, keys) {
  for (const key of keys) {
    const value = obj?.[key];
    if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) continue;
    return value;
  }
  return undefined;
}

function toneFrom(obj) {
  const raw = obj?.tone ?? obj?.color ?? obj?.colour ?? obj?.status ?? obj?.state;
  return typeof raw === 'string' ? normTone(raw, '') : '';
}

/** Arrays stay arrays; `{a: "甲"}` maps become `[{id: "a", label: "甲"}]`; "a, b" strings are split. */
function listOf(value) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') {
    return Object.entries(value).map(([key, item]) => {
      if (item && typeof item === 'object' && !Array.isArray(item)) return { id: key, ...item };
      if (Array.isArray(item)) return { id: key, label: key, nodes: item };
      return { id: key, label: textOf(item) || key };
    });
  }
  if (typeof value === 'string' && value.trim()) return value.split(/\r?\n|[;；]|\s*[,，、]\s*/).map(s => s.trim()).filter(Boolean);
  return [];
}

function normNode(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string' || typeof raw === 'number') {
    const label = textOf(raw);
    return label ? { id: label, label } : null;
  }
  if (Array.isArray(raw)) {
    const label = textOf(raw[0]);
    if (!label) return null;
    const sub = textOf(raw[1]);
    return sub && sub !== label ? { id: label, label, sub } : { id: label, label };
  }
  if (typeof raw !== 'object') return null;
  const ownId = textOf(raw.id ?? raw.key ?? raw.code ?? raw.ref);
  const label = pickStr(raw, LABEL_KEYS) || ownId;
  if (!label) return null;
  const node = { id: ownId || label, label };
  const sub = pickStr(raw, SUB_KEYS);
  if (sub && sub !== label) node.sub = sub;
  for (const key of NODE_FLAGS) if (raw[key] !== undefined && raw[key] !== null && raw[key] !== '') node[key] = raw[key];
  const tag = textOf(raw.tag ?? raw.badge);
  if (tag) node.tag = tag;
  const tone = toneFrom(raw);
  if (tone) node.tone = tone;
  if (!node.emphasis && ['highlight', 'important', 'primary', 'center', 'focus', 'main', 'core'].some(key => raw[key] === true)) node.emphasis = true;
  return node;
}

function uniqueIds(nodes) {
  const seen = new Set();
  for (const node of nodes) {
    let id = node.id;
    for (let k = 2; seen.has(id); k++) id = `${node.id}#${k}`;
    node.id = id;
    seen.add(id);
  }
  return nodes;
}

/**
 * A sentence-long label becomes a short title plus a sub line when it has a
 * natural break ("如果桶为空就放入，否则遍历链表" → title + detail).
 */
function splitLongLabel(node) {
  if (!node || node.sub || measureTextWidth(node.label, 13.5) <= LONG_LABEL_PX) return node;
  const text = node.label;
  const breaks = [...text.matchAll(/[，,。；;：:！!？?]|——|\s[-–—]\s/g)].map(m => m.index).reverse();
  for (const at of breaks) {
    const head = text.slice(0, at).trim();
    const tail = text.slice(at).replace(/^[\s，,。；;：:！!？?—–-]+/, '').trim();
    if ([...head].length >= 3 && [...tail].length >= 2 && measureTextWidth(head, 13.5) <= LONG_LABEL_PX) return { ...node, label: head, sub: tail };
  }
  return node;
}

const looseKey = value => String(value ?? '').toLowerCase().replace(/[\s_\-–—·•.,，。:：;；'"“”‘’()（）[\]【】<>《》]/g, '');

/** Resolve an edge endpoint written as an id, a label, a near-label or an index. */
function makeResolver(nodes) {
  const byId = new Map();
  const byLabel = new Map();
  const byLoose = new Map();
  for (const node of nodes) {
    byId.set(node.id, node.id);
    if (!byLabel.has(node.label)) byLabel.set(node.label, node.id);
    for (const key of [looseKey(node.id), looseKey(node.label)]) if (key && !byLoose.has(key)) byLoose.set(key, node.id);
  }
  return (ref, base = 0) => {
    const value = ref && typeof ref === 'object' ? (ref.id ?? ref.label ?? ref.name) : ref;
    const text = textOf(value);
    if (!text) return null;
    if (byId.has(text)) return text;
    if (byLabel.has(text)) return byLabel.get(text);
    const key = looseKey(text);
    if (key && byLoose.has(key)) return byLoose.get(key);
    if (/^\d+$/.test(text)) {
      const index = Number(text) - base;
      if (index >= 0 && index < nodes.length) return nodes[index].id;
    }
    if (key.length >= 2) {
      const hits = nodes.filter(node => {
        const other = looseKey(node.label);
        return other.length >= 2 && (other.includes(key) || key.includes(other));
      });
      if (hits.length === 1) return hits[0].id;
    }
    return null;
  };
}

/** Bare numbers as endpoints are 0-based indices unless they clearly count from 1. */
function indexBase(refs, count) {
  const nums = refs.map(ref => textOf(ref)).filter(ref => /^\d+$/.test(ref)).map(Number);
  return nums.length && !nums.includes(0) && Math.max(...nums) === count ? 1 : 0;
}

function parseArrowString(text) {
  const m = /^(.+?)\s*(?:-{1,2}>|={1,2}>|→|⟶|➜|➔|—>|–>)\s*(.+?)\s*(?:[:：|]\s*(.+))?$/.exec(String(text).trim());
  if (!m) return null;
  const label = textOf(m[3]);
  return { from: m[1].trim(), to: m[2].trim(), ...(label ? { label } : {}) };
}

/** Edges or messages as objects, `[from, to, label]` pairs, "A -> B: label" strings or adjacency maps. */
function normLinks(raw, labelKeys = EDGE_LABEL_KEYS, noteKeys = null) {
  const out = [];
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [from, targets] of Object.entries(raw)) {
      for (const to of [].concat(targets)) if (typeof to === 'string' || typeof to === 'number') out.push({ from, to });
    }
    return out;
  }
  const list = Array.isArray(raw) ? raw : (typeof raw === 'string' ? raw.split(/\r?\n|[;；]/) : []);
  for (const item of list) {
    if (Array.isArray(item)) {
      if (item.length < 2) continue;
      const label = textOf(item[2]);
      const note = noteKeys && textOf(item[3]);
      out.push({ from: item[0], to: item[1], ...(label ? { label } : {}), ...(note ? { note } : {}) });
      continue;
    }
    if (typeof item === 'string') {
      const parsed = parseArrowString(item);
      if (parsed) out.push(parsed);
      continue;
    }
    if (!item || typeof item !== 'object') continue;
    const from = firstValue(item, FROM_KEYS);
    const to = firstValue(item, TO_KEYS);
    if (from === undefined || to === undefined) continue;
    const extra = {};
    const label = pickStr(item, labelKeys);
    if (label) extra.label = label;
    if (noteKeys) {
      const note = pickStr(item, noteKeys);
      if (note && note !== label) extra.note = note;
    }
    const style = `${item.style ?? ''} ${item.type ?? ''} ${item.line ?? ''} ${item.kind ?? ''}`;
    if (item.dashed === true || /dash|dott|虚|return|response|reply|async|异步|返回/i.test(style)) extra.dashed = true;
    const tone = toneFrom(item);
    if (tone) extra.tone = tone;
    for (const key of ['step', 'curve', 'arc', 'badge']) if (item[key] !== undefined && item[key] !== null && item[key] !== '') extra[key] = item[key];
    for (const f of [].concat(from)) for (const t of [].concat(to)) out.push({ from: f, to: t, ...extra });
  }
  return out;
}

function resolveLinks(links, resolve, count, limit, dedupe = true) {
  const base = indexBase(links.flatMap(link => [link.from, link.to]), count);
  const seen = new Set();
  const out = [];
  for (const link of links) {
    const from = resolve(link.from, base);
    const to = resolve(link.to, base);
    if (!from || !to) continue;
    const key = `${from}\u0000${to}\u0000${link.label || ''}`;
    if (dedupe && seen.has(key)) continue;
    seen.add(key);
    out.push({ ...link, from, to });
    if (out.length >= limit) break;
  }
  return out;
}

/** Nodes in order of first appearance, for specs that only list edges or messages. */
function nodesFromLinks(links, limit) {
  const nodes = [];
  const seen = new Set();
  for (const link of links) {
    for (const ref of [link.from, link.to]) {
      const node = normNode(ref && typeof ref === 'object' ? ref : textOf(ref));
      if (!node || seen.has(node.label) || /^\d+$/.test(node.label)) continue;
      seen.add(node.label);
      nodes.push(node);
      if (nodes.length >= limit) return nodes;
    }
  }
  return nodes;
}

const LAYOUT_ALIASES = {
  flow: 'flow', flowchart: 'flow', process: 'flow', pipeline: 'flow', chain: 'flow', graph: 'flow', dag: 'flow',
  cycle: 'flow', loop: 'flow', causal: 'flow', workflow: 'flow', procedure: 'flow', path: 'flow',
  tree: 'flow:vertical', hierarchy: 'flow:vertical', 'decision-tree': 'flow:vertical',
  ...Object.fromEntries(lessonLayouts.map(key => [key, key])),
  'number-line': 'numberline', fraction: 'fractions',
  slots: 'slots', slot: 'slots', array: 'slots', cells: 'slots', memory: 'slots', 'linked-list': 'slots', linkedlist: 'slots',
  queue: 'slots', buffer: 'slots', index: 'slots', indices: 'slots',
  sequence: 'sequence', 'sequence-diagram': 'sequence', sequencediagram: 'sequence', interaction: 'sequence',
  handshake: 'sequence', protocol: 'sequence', swimlane: 'sequence', timing: 'sequence',
  layers: 'layers', layer: 'layers', layered: 'layers', levels: 'layers', stack: 'layers:stack', architecture: 'layers:stack',
  nested: 'layers:nested', onion: 'layers:nested', scope: 'layers:nested', scopes: 'layers:nested', concentric: 'layers:nested', containment: 'layers:nested',
  concept: 'concept', 'concept-map': 'concept', conceptmap: 'concept', map: 'concept', mindmap: 'concept', 'mind-map': 'concept',
  hub: 'concept', web: 'concept', network: 'concept', groups: 'concept', group: 'concept', zones: 'concept', cluster: 'concept',
  clusters: 'concept', radial: 'concept', star: 'concept',
};

/** `{ layout, variant?, direction? }` for a layout name or a common alias, else null. */
export function resolveDiagramLayout(raw) {
  const key = String(raw ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-');
  const hit = LAYOUT_ALIASES[key] || LAYOUT_ALIASES[key.replace(/-/g, '')];
  if (typeof hit !== 'string') return null;
  const [layout, extra] = hit.split(':');
  return {
    layout,
    ...(extra === 'stack' || extra === 'nested' ? { variant: extra } : {}),
    ...(extra === 'vertical' || extra === 'horizontal' ? { direction: extra } : {}),
  };
}

const LAYOUT_FIELDS = {
  sequence: ['actors', 'participants', 'roles', 'parties', 'lanes', 'messages', 'sequence', 'msgs', 'calls', 'interactions', 'exchanges'],
  layers: ['layers', 'levels', 'tiers', 'rings', 'scopes'],
  concept: ['groups', 'zones', 'clusters', 'categories', 'areas', 'regions'],
  edges: ['edges', 'connections', 'arrows', 'relations', 'transitions'],
  slots: ['items', 'cells', 'array', 'slots', 'cuts', 'ranges', 'pointers'],
  flow: ['nodes', 'flow', 'edges', 'links', 'connections', 'vertices', 'arrows', 'relations', 'transitions', 'stages', 'phases'],
};
// What each layout can also read when the tutor named the layout explicitly.
const LAYOUT_EXTRA_FIELDS = {
  flow: ['items', 'steps', 'elements', 'concepts'],
  slots: ['values', 'elements', 'nodes', 'data'],
  sequence: ['edges', 'arrows', 'events', 'nodes'],
  layers: ['items', 'nodes', 'stack'],
  concept: ['nodes', 'concepts', 'items', 'edges'],
};
const hasAnyField = (spec, keys) => keys.some(key => {
  const value = spec[key];
  return Array.isArray(value) ? value.length > 0 : Boolean(value && typeof value === 'object') || (typeof value === 'string' && value.trim() !== '');
});

/** Guess the layout from the fields a spec carries, or null. */
export function inferDiagramLayout(spec) {
  if (!spec || typeof spec !== 'object') return null;
  if (Array.isArray(spec.quadratic)) return 'plot';
  for (const key of lessonLayouts) if (Array.isArray(spec[key])) return key;
  if (hasAnyField(spec, LAYOUT_FIELDS.sequence)) return 'sequence';
  if (hasAnyField(spec, LAYOUT_FIELDS.layers)) return 'layers';
  if (hasAnyField(spec, LAYOUT_FIELDS.concept)) return 'concept';
  if (hasAnyField(spec, LAYOUT_FIELDS.edges)) return 'flow';
  if (hasAnyField(spec, LAYOUT_FIELDS.slots)) return 'slots';
  if (hasAnyField(spec, LAYOUT_FIELDS.flow)) return 'flow';
  return null;
}

function normDirection(raw) {
  const key = String(raw ?? '').trim().toLowerCase();
  if (!key) return '';
  if (/^(?:vertical|v|td|tb|bt|down|up|top[-_ ]?down|top[-_ ]?to[-_ ]?bottom|column|col|纵向|竖|竖向|竖直|从上到下|上下)$/.test(key)) return 'vertical';
  if (/^(?:horizontal|h|lr|rl|right|left|left[-_ ]?right|left[-_ ]?to[-_ ]?right|row|横向|横|水平|从左到右|左右)$/.test(key)) return 'horizontal';
  return '';
}

function normFlowSpec(spec) {
  const links = normLinks(firstValue(spec, ['edges', 'links', 'connections', 'arrows', 'relations', 'transitions', 'flows']));
  let nodes = listOf(firstValue(spec, ['nodes', 'flow', 'vertices', 'stages', 'phases', 'boxes', 'elements', 'items', 'concepts'])).map(normNode).filter(Boolean);
  if (!nodes.length && links.length) nodes = nodesFromLinks(links, MANY);
  if (!nodes.length && Array.isArray(spec.steps)) nodes = spec.steps.map(step => normNode(step.label || step.say)).filter(Boolean);
  nodes = uniqueIds(nodes.slice(0, MANY).map(splitLongLabel));
  return { ...spec, nodes, edges: resolveLinks(links, makeResolver(nodes), nodes.length, MANY) };
}

function normGroup(raw, index) {
  if (typeof raw === 'string' || typeof raw === 'number') {
    const label = textOf(raw);
    return label ? { id: label, label, nodes: [] } : null;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const label = pickStr(raw, ['label', 'name', 'title', 'text', 'heading']) || textOf(raw.id) || (i18n.locale === 'en' ? `Group ${index + 1}` : `分组 ${index + 1}`);
  const nodes = listOf(firstValue(raw, ['nodes', 'items', 'children', 'members', 'elements', 'concepts', 'list', 'values']))
    .map(normNode).filter(Boolean).slice(0, MANY).map(splitLongLabel);
  const group = { id: textOf(raw.id) || label, label, nodes };
  const tone = toneFrom(raw);
  if (tone) group.tone = tone;
  return group;
}

function normConceptSpec(spec) {
  const links = normLinks(firstValue(spec, ['edges', 'links', 'connections', 'arrows', 'relations']));
  let flat = listOf(firstValue(spec, ['nodes', 'concepts', 'items', 'elements', 'ideas'])).map(normNode).filter(Boolean).map(splitLongLabel);
  const groups = listOf(firstValue(spec, ['groups', 'zones', 'clusters', 'categories', 'areas', 'regions'])).map(normGroup).filter(Boolean).slice(0, MANY);
  groups.forEach((group, gi) => {
    if (group.nodes.length) return;
    group.nodes = flat.filter(node => node.group !== undefined && [group.id, group.label, String(gi)].includes(textOf(node.group)));
  });
  // Zones only help when at least one of them holds something.
  if (groups.some(group => group.nodes.length)) {
    const all = uniqueIds(groups.flatMap(group => group.nodes));
    return { ...spec, groups, nodes: [], edges: resolveLinks(links, makeResolver(all), all.length, MANY) };
  }
  if (!flat.length && links.length) flat = nodesFromLinks(links, MANY);
  flat = uniqueIds(flat.slice(0, MANY));
  return { ...spec, groups: [], nodes: flat, edges: resolveLinks(links, makeResolver(flat), flat.length, MANY) };
}

function normSequenceSpec(spec) {
  const messagesIn = normLinks(
    firstValue(spec, ['messages', 'sequence', 'msgs', 'calls', 'interactions', 'exchanges', 'requests', 'events', 'arrows', 'edges', 'flows']),
    MESSAGE_LABEL_KEYS,
    MESSAGE_NOTE_KEYS,
  );
  let actors = listOf(firstValue(spec, ['actors', 'participants', 'roles', 'parties', 'lanes', 'entities', 'objects', 'players', 'agents', 'nodes']))
    .map(normNode).filter(Boolean);
  if (!actors.length) actors = nodesFromLinks(messagesIn, MANY);
  actors = uniqueIds(actors.slice(0, MANY));
  let resolve = makeResolver(actors);
  const base = indexBase(messagesIn.flatMap(m => [m.from, m.to]), actors.length);
  // A participant the tutor forgot to declare is added rather than losing its messages.
  for (const message of messagesIn) {
    for (const ref of [message.from, message.to]) {
      if (actors.length >= MANY || resolve(ref, base)) continue;
      const extra = normNode(ref && typeof ref === 'object' ? ref : textOf(ref));
      if (!extra || /^\d+$/.test(extra.label)) continue;
      actors = uniqueIds([...actors, extra]);
      resolve = makeResolver(actors);
    }
  }
  return { ...spec, actors, messages: resolveLinks(messagesIn, resolve, actors.length, MANY, false) };
}

const PART_KEYS = ['parts', 'items', 'children', 'fields', 'segments', 'blocks', 'components', 'modules'];

function normPart(raw) {
  if (typeof raw === 'string' || typeof raw === 'number') {
    const label = textOf(raw);
    return label ? { label } : null;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const label = pickStr(raw, LABEL_KEYS);
  if (!label) return null;
  // Parts of a part have no box of their own, so their names join the label.
  const inner = listOf(firstValue(raw, PART_KEYS)).map(normPart).filter(Boolean).map(part => part.label);
  const part = { label: inner.length ? `${label}：${inner.join('、')}` : label };
  if (raw.accent === true || raw.emphasis === true || raw.highlight === true) part.accent = true;
  const tone = toneFrom(raw);
  if (tone) part.tone = tone;
  if (typeof raw.weight === 'number' && raw.weight > 0) part.weight = raw.weight;
  return part;
}

function normLayersSpec(spec) {
  const layers = listOf(firstValue(spec, ['layers', 'levels', 'tiers', 'rings', 'scopes', 'items', 'nodes', 'stack'])).map(raw => {
    const node = normNode(raw);
    if (!node) return null;
    const layer = { label: node.label };
    if (node.sub) layer.sub = node.sub;
    if (node.tone) layer.tone = node.tone;
    if (node.step !== undefined) layer.step = node.step;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const parts = listOf(firstValue(raw, PART_KEYS)).map(normPart).filter(Boolean).slice(0, MANY);
      if (parts.length) layer.parts = parts;
    }
    return layer;
  }).filter(Boolean).slice(0, MANY);
  const variantKey = String(spec.variant ?? spec.mode ?? '').trim().toLowerCase();
  const variant = /nest|onion|concentric|scope|contain|ring|circle|嵌套|包含|同心/.test(variantKey) ? 'nested' : 'stack';
  return { ...spec, layers, variant };
}

function slotIndex(value, items) {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value);
  const text = textOf(value);
  if (/^-?\d+$/.test(text)) return Number(text);
  if (!text) return Number.NaN;
  const found = items.findIndex(item => item.label === text);
  return found >= 0 ? found : Number.NaN;
}

function normSlotsSpec(spec) {
  let raw = firstValue(spec, ['items', 'cells', 'array', 'values', 'elements', 'slots', 'data', 'nodes']);
  // Split before applying layout limits. Long sequences can wrap in the
  // cells renderer, but must never turn into one abbreviated item.
  if (typeof raw === 'string') {
    if (Array.isArray(spec.slice)) raw = [...raw];
    else if (!/[\s,，、;；]/.test(raw.trim())) raw = [...raw.trim()];
  }
  if (Array.isArray(raw) && raw.length > MANY) return null;
  const items = listOf(raw).slice(0, MANY).map(item => {
    if (item === null || item === undefined) return { label: '' };
    if (typeof item !== 'object') return { label: textOf(item) };
    return normNode(item) || { label: '' };
  });
  if (Array.isArray(spec.slice) && !spec.cuts && !spec.ranges) {
    // Unit-stride, half-open slices. Derive the bounds from the full source,
    // never those of a shortened copy.
    if (!Array.isArray(raw) || raw.length > ROOM.slots || !raw.length || spec.slice.length !== 2 ||
      !spec.slice.every(v => v === null || Number.isSafeInteger(v))) return null;
    const size = items.length;
    const bound = v => v < 0 ? Math.max(0, size + v) : Math.min(size, v);
    const [a, b] = spec.slice;
    const from = bound(a ?? 0), to = bound(b ?? size);
    const length = Math.max(0, to - from);
    const label = (name, value, at) => name + '=' + (value != null && value !== at ? value + ' → ' : '') + at;
    const count = spec.steps?.length || 0;
    const cutStep = count >= 3 ? 2 : 1;
    return { ...spec, items, indexMode: 'gap', links: [], pointers: [],
      altAxis: spec.altAxis ?? items.map((_, i) => String(i - size)),
      cuts: [
        { at: from, label: label('start', a, from), tone: 'accent', step: cutStep },
        { at: to, label: label('stop', b, to), tone: 'info', step: cutStep },
      ],
      ranges: [{ from, to: Math.max(from, to), label: length ? `len = ${to} − ${from} = ${length}` : 'len = 0', tone: 'ok', step: count || 1 }],
    };
  }
  const objects = list => listOf(list).filter(item => item !== null && item !== undefined);
  const cuts = objects(spec.cuts).map(cut => (cut && typeof cut === 'object'
    ? { ...cut, at: slotIndex(cut.at ?? cut.index ?? cut.pos ?? cut.position ?? cut.gap, items) }
    : { at: slotIndex(cut, items) })).filter(cut => Number.isFinite(cut.at));
  const ranges = objects(spec.ranges).map(range => {
    if (Array.isArray(range)) return { from: slotIndex(range[0], items), to: slotIndex(range[1], items), ...(textOf(range[2]) ? { label: textOf(range[2]) } : {}) };
    if (!range || typeof range !== 'object') return null;
    const to = range.to ?? range.end ?? range.stop;
    return { ...range, from: slotIndex(range.from ?? range.start ?? range.begin ?? 0, items), ...(to !== undefined ? { to: slotIndex(to, items) } : {}) };
  }).filter(range => range && Number.isFinite(range.from) && (range.to === undefined || Number.isFinite(range.to)));
  const pointers = objects(spec.pointers).map(pointer => (pointer && typeof pointer === 'object' && !Array.isArray(pointer)
    ? { ...pointer, at: slotIndex(pointer.at ?? pointer.index ?? pointer.pos ?? pointer.position ?? pointer.target ?? pointer.to, items), label: pickStr(pointer, ['label', 'name', 'text']) }
    : null)).filter(pointer => pointer && Number.isFinite(pointer.at));
  const links = normLinks(spec.links).map(link => ({ ...link, from: slotIndex(link.from, items), to: slotIndex(link.to, items) }))
    .filter(link => Number.isFinite(link.from) && Number.isFinite(link.to));
  const modeKey = String(spec.indexMode ?? '').trim().toLowerCase();
  const indexMode = /gap|boundary|between|缝/.test(modeKey) ? 'gap' : /none|off|false|hide|无/.test(modeKey) ? 'none' : /cell|slot|index|格/.test(modeKey) ? 'cell' : undefined;
  const out = { ...spec, items, cuts, ranges, pointers, links };
  if (indexMode) out.indexMode = indexMode;
  else delete out.indexMode;
  return out;
}

/**
 * Bring a tutor-written diagram spec into canonical shape: resolve the
 * layout (name, alias or inferred from fields), normalize steps, nodes,
 * edges, actors, layers, groups and slots. Returns null when nothing
 * drawable remains.
 */
export function normalizeDiagramSpec(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const spec = { ...raw };
  let named = resolveDiagramLayout(spec.layout);
  // "timeline" was originally a horizontal flow alias.
  if (named?.layout === 'timeline' && !spec.timeline && !spec.data && !spec.events) {
    named = { layout: 'flow', direction: 'horizontal' };
  }
  let layout = named?.layout || null;
  if (!layout || (!lessonLayouts.includes(layout) && !hasAnyField(spec, LAYOUT_FIELDS[layout]) && !hasAnyField(spec, LAYOUT_EXTRA_FIELDS[layout]))) {
    layout = inferDiagramLayout(spec) || layout;
  }
  if (!layout) return null;
  spec.layout = layout;
  if (named?.layout === layout) {
    if (named.variant && !spec.variant) spec.variant = named.variant;
    if (named.direction && !spec.direction) spec.direction = named.direction;
  }
  const direction = normDirection(spec.direction ?? spec.orientation ?? spec.dir ?? spec.rankdir);
  if (direction) spec.direction = direction;
  else delete spec.direction;
  if (spec.steps !== undefined) {
    const steps = normalizeDiagramSteps(spec.steps);
    if (steps) spec.steps = steps;
    else delete spec.steps;
  }
  if (lessonLayouts.includes(layout)) {
    if (layout === 'timeline' && !spec.timeline && spec.events) spec.timeline = spec.events;
    return prepareLesson(spec);
  }
  switch (layout) {
    case 'flow': return normFlowSpec(spec);
    case 'concept': return normConceptSpec(spec);
    case 'sequence': return normSequenceSpec(spec);
    case 'layers': return normLayersSpec(spec);
    case 'slots': return normSlotsSpec(spec);
    default: return null;
  }
}

/* ============================================================================
 * 1. FLOW LAYOUT (Chains, Pipelines, Branches, Fan-in/Bowtie, Cycles)
 * ========================================================================== */
function compileFlow(spec, { hasSteps = false, compactPanel = false } = {}) {
  const nodes = spec.nodes || [];
  const edges = spec.edges || [];
  if (!nodes.length || tooMany([nodes, ROOM.nodes], [edges, ROOM.edges])) return null;

  const byId = new Map(nodes.map((n, i) => [String(n.id ?? i), { ...n, _id: String(n.id ?? i), _idx: i }]));
  const ordered = [...byId.values()];
  const indices = new Map(ordered.map(n => [n._id, n._idx]));

  // Build adjacency and detect ONLY true cycle back-edges via DFS (never misclassify
  // late-listed input sources like CO2 -> Calvin as back-edges!).
  const rawEdges = [];
  const adjAll = new Map(ordered.map(n => [n._id, []]));
  for (const e of edges) {
    const from = String(e.from ?? '');
    const to = String(e.to ?? '');
    if (!byId.has(from) || !byId.has(to)) continue;
    const item = { ...e, _from: from, _to: to, _back: from === to };
    rawEdges.push(item);
    if (from !== to) adjAll.get(from).push(item);
  }

  const dfsState = new Map(ordered.map(n => [n._id, 0])); // 0=unvisited, 1=visiting, 2=done
  const dfsVisit = u => {
    dfsState.set(u, 1);
    for (const edge of adjAll.get(u) || []) {
      const v = edge._to;
      const st = dfsState.get(v) || 0;
      if (st === 1) edge._back = true;
      else if (st === 0) dfsVisit(v);
    }
    dfsState.set(u, 2);
  };
  for (const n of ordered) {
    if ((dfsState.get(n._id) || 0) === 0) dfsVisit(n._id);
  }

  const outEdges = new Map(ordered.map(n => [n._id, []]));
  const inDegree = new Map(ordered.map(n => [n._id, 0]));
  const origInDegree = new Map(ordered.map(n => [n._id, 0]));
  const parsedEdges = rawEdges;
  for (const e of parsedEdges) {
    if (!e._back) {
      outEdges.get(e._from).push(e._to);
      inDegree.set(e._to, (inDegree.get(e._to) || 0) + 1);
      origInDegree.set(e._to, (origInDegree.get(e._to) || 0) + 1);
    }
  }

  // If no usable edges were supplied, connect the nodes in reading order.
  if (!parsedEdges.length && ordered.length > 1) {
    for (let i = 0; i < ordered.length - 1; i++) {
      const from = ordered[i]._id;
      const to = ordered[i + 1]._id;
      parsedEdges.push({ _from: from, _to: to, _back: false, step: ordered[i + 1].step });
      outEdges.get(from).push(to);
      inDegree.set(to, (inDegree.get(to) || 0) + 1);
      origInDegree.set(to, (origInDegree.get(to) || 0) + 1);
    }
  }

  // Assign topological column layers.
  const layerOf = new Map(ordered.map(n => [n._id, 0]));
  const queue = ordered.filter(n => (inDegree.get(n._id) || 0) === 0).map(n => n._id);
  const visited = new Set();
  while (queue.length) {
    const u = queue.shift();
    visited.add(u);
    const lu = layerOf.get(u) || 0;
    for (const v of outEdges.get(u) || []) {
      layerOf.set(v, Math.max(layerOf.get(v) || 0, lu + 1));
      const rem = (inDegree.get(v) || 1) - 1;
      inDegree.set(v, rem);
      if (rem <= 0 && !visited.has(v)) queue.push(v);
    }
  }

  // Pull isolated source inputs (like CO2 feeding Calvin Cycle) right next to their earliest target layer
  // so they don't fly across the entire graph from Column 0.
  for (const n of ordered) {
    if ((origInDegree.get(n._id) || 0) === 0) {
      const targets = outEdges.get(n._id) || [];
      if (targets.length) {
        const minTargetLayer = Math.min(...targets.map(tid => layerOf.get(tid) || 0));
        if (minTargetLayer >= 2) layerOf.set(n._id, minTargetLayer - 1);
      }
    }
  }

  const maxLayer = Math.max(0, ...layerOf.values());
  const layers = Array.from({ length: maxLayer + 1 }, () => []);
  for (const n of ordered) layers[layerOf.get(n._id) || 0].push(n);

  const isLinearChain = layers.every(col => col.length === 1);
  const backEdges = parsedEdges.filter(e => e._back);
  const pillWidthOf = label => {
    if (!label) return 0;
    const rawW = measureTextWidth(label, 11);
    const lines = rawW > 116 ? wrapText(label, 116, 10.5, 2) : [label];
    const usedFont = lines.length > 1 ? 10.5 : 11;
    return Math.max(38, Math.max(...lines.map(l => measureTextWidth(l, usedFont))) + 16);
  };

  // Sentence-long labels get wider cards and, for chains, a top-down layout
  // where each card can use the full width instead of shrinking the picture.
  const longText = ordered.some(n => measureTextWidth(n.label, 13.5) > 236 || (n.sub && measureTextWidth(n.sub, 11.5) > 300));
  const sizeAt = maxCardW => n => {
    const titleW = measureTextWidth(n.label, n.emphasis ? 13.5 : 13);
    const subW = n.sub ? measureTextWidth(n.sub, 11.5) : 0;
    const minCardW = compactPanel ? 168 : 106;
    const w = Math.max(minCardW, Math.min(maxCardW, Math.max(titleW + 26, Math.min(maxCardW, Math.ceil(subW / 1.45) + 28))));
    return { w, h: cardHeight(n, w) };
  };
  const horizontalCard = sizeAt(compactPanel ? 236 : (longText ? 196 : 168));

  // For long 5-8 node linear chains, wrap into a balanced 2-row S-flow so every card fits without scrolling!
  const explicitVertical = spec.direction === 'vertical';
  const explicitHorizontal = spec.direction === 'horizontal';
  const autoCompactVertical = compactPanel && !explicitHorizontal && ordered.length >= 3;
  // Only a plain chain wraps: an edge that skips ahead would share the row-wrap
  // channel and read as a branch of it, so those graphs keep the detour layouts.
  const chainIndex = new Map(ordered.map((n, i) => [n._id, i]));
  const plainChain = parsedEdges.every(e => chainIndex.get(e._to) - chainIndex.get(e._from) === 1);
  const useTwoRowChain = !explicitVertical && !autoCompactVertical && !longText && isLinearChain && plainChain && ordered.length >= 5 && ordered.length <= 8 && !backEdges.length;

  // Per-column horizontal gap estimation to check if a wide multi-column DAG should auto-pivot to vertical.
  const colWidths = layers.map(col => Math.max(...col.map(n => horizontalCard(n).w)));
  const colGaps = layers.slice(0, -1).map((_, li) => {
    let maxPill = 0;
    for (const e of parsedEdges) {
      if (e._back || !e.label) continue;
      const lf = layerOf.get(e._from) || 0;
      const lt = layerOf.get(e._to) || 0;
      if (lf === li && lt === li + 1) maxPill = Math.max(maxPill, pillWidthOf(e.label));
    }
    return maxPill > 0 ? Math.min(126, Math.max(60, maxPill + 20)) : 36;
  });
  const estHorizW = colWidths.reduce((a, b) => a + b, 0) + colGaps.reduce((a, b) => a + b, 0) + 48;
  const maxPerLayer = Math.max(...layers.map(col => col.length));
  const vertical = explicitVertical || autoCompactVertical || (!explicitHorizontal && !useTwoRowChain && (
    (layers.length >= 5 && estHorizW > 760)
    || (layers.length >= 3 && estHorizW > 760 && maxPerLayer <= 3)
    || (longText && layers.length >= 3 && maxPerLayer <= 2)
  ));
  const verticalCard = n => {
    const rowSize = layers[layerOf.get(n._id) || 0]?.length || 1;
    const maxW = compactPanel ? 236 : rowSize <= 1 ? (longText ? 320 : 220) : rowSize === 2 ? (longText ? 250 : 190) : 168;
    return sizeAt(maxW)(n);
  };
  const cardSize = vertical ? verticalCard : horizontalCard;

  const pos = new Map();
  let width = 520;
  let height = 180;
  const padX = 24;
  const padTop = (!vertical && backEdges.length) ? 64 + Math.max(0, backEdges.length - 1) * 24 : 24;
  const padBottom = 24;
  const maxFwdPillW = Math.max(0, ...parsedEdges.filter(e => !e._back && e.label).map(e => pillWidthOf(e.label)));

  if (vertical) {
    const hasVertLabels = parsedEdges.some(e => !e._back && e.label);
    const gapY = hasVertLabels ? 52 : 34;
    const gapX = hasVertLabels ? 44 : 26;
    const rightMargin = backEdges.length ? 124 : padX;
    let curY = padTop;
    const rowWidths = [];
    for (const row of layers) {
      const sizes = row.map(cardSize);
      const rowW = sizes.reduce((acc, s) => acc + s.w, 0) + gapX * Math.max(0, row.length - 1);
      rowWidths.push(rowW);
    }
    const maxRowW = Math.max(...rowWidths);
    const contentW = Math.max(compactPanel ? 250 : 380, maxRowW + padX + rightMargin);
    width = contentW;
    const centerShift = backEdges.length ? Math.round((contentW - rightMargin - padX - maxRowW) / 2) + padX : Math.round((contentW - maxRowW) / 2);
    for (let li = 0; li < layers.length; li++) {
      const row = layers[li];
      const sizes = row.map(cardSize);
      const rowH = Math.max(...sizes.map(s => s.h));
      const rowW = rowWidths[li];
      let curX = centerShift + Math.round((maxRowW - rowW) / 2);
      row.forEach((n, idx) => {
        const s = sizes[idx];
        pos.set(n._id, { x: curX, y: Math.round(curY + (rowH - s.h) / 2), w: s.w, h: s.h, row: li });
        curX += s.w + gapX;
      });
      curY += rowH + gapY;
    }
    height = curY - gapY + padBottom;
  } else if (useTwoRowChain) {
    const topCount = Math.ceil(ordered.length / 2);
    const topRow = ordered.slice(0, topCount);
    const bottomRow = ordered.slice(topCount);
    const gapX = Math.min(92, Math.max(46, maxFwdPillW + 18));
    const gapY = 50;
    const uniformW = Math.max(118, Math.min(148, Math.max(...ordered.map(n => horizontalCard(n).w))));
    const heightOf = n => cardHeight(n, uniformW);
    const topH = Math.max(...topRow.map(heightOf));
    const botH = Math.max(...bottomRow.map(heightOf));
    const topTotalW = topRow.length * uniformW + (topRow.length - 1) * gapX;
    width = Math.max(480, topTotalW + padX * 2);
    const startX = Math.round((width - topTotalW) / 2);

    topRow.forEach((n, i) => {
      const h = heightOf(n);
      pos.set(n._id, { x: startX + i * (uniformW + gapX), y: Math.round(padTop + (topH - h) / 2), w: uniformW, h, row: 0 });
    });
    const botTotalW = bottomRow.length * uniformW + (bottomRow.length - 1) * gapX;
    const botStartX = Math.round((width - botTotalW) / 2);
    const botY = padTop + topH + gapY;
    bottomRow.forEach((n, i) => {
      const h = heightOf(n);
      pos.set(n._id, { x: botStartX + i * (uniformW + gapX), y: Math.round(botY + (botH - h) / 2), w: uniformW, h, row: 1 });
    });
    height = botY + botH + padBottom;
  } else {
    const gapY = 22;
    const colHeights = layers.map(col => {
      const sizes = col.map(cardSize);
      return sizes.reduce((acc, s) => acc + s.h, 0) + gapY * Math.max(0, col.length - 1);
    });
    const maxColH = Math.max(...colHeights);
    const totalW = colWidths.reduce((a, b) => a + b, 0) + colGaps.reduce((a, b) => a + b, 0);
    width = Math.max(460, totalW + padX * 2);
    height = Math.max(150, padTop + maxColH + padBottom);
    let curX = Math.round((width - totalW) / 2);

    layers.forEach((col, li) => {
      const colW = colWidths[li];
      const sizes = col.map(cardSize);
      let curY = Math.round(padTop + (maxColH - colHeights[li]) / 2);
      col.forEach((n, idx) => {
        const s = sizes[idx];
        pos.set(n._id, { x: Math.round(curX + (colW - s.w) / 2), y: curY, w: s.w, h: s.h, col: li });
        curY += s.h + gapY;
      });
      curX += colW + (colGaps[li] || 0);
    });
  }

  // Forward edges that skip a layer would cut straight through the cards in
  // between; route them around instead (below the graph for left→right
  // layouts, along a left rail for top→down ones).
  const detours = [];
  if (!useTwoRowChain) {
    const rects = [...pos.entries()];
    const overlapsX = (p, r) => r.x < p.x + p.w && r.x + r.w > p.x;
    const overlapsY = (p, r) => r.y < p.y + p.h && r.y + r.h > p.y;
    const clearBelow = (id, p) => !rects.some(([other, r]) => other !== id && r.y > p.y && overlapsX(p, r));
    const clearLeft = (id, p) => !rects.some(([other, r]) => other !== id && r.x < p.x && overlapsY(p, r));
    for (const e of parsedEdges) {
      if (e._back) continue;
      const a = pos.get(e._from);
      const b = pos.get(e._to);
      if (!a || !b) continue;
      const crosses = rects.some(([id, r]) => {
        if (id === e._from || id === e._to) return false;
        if (vertical) {
          const y1 = a.y + a.h;
          const y2 = b.y;
          if (y2 - y1 < 8 || r.y < y1 - 1 || r.y + r.h > y2 + 1) return false;
          const t = (r.y + r.h / 2 - y1) / (y2 - y1);
          const x = a.x + a.w / 2 + (b.x + b.w / 2 - (a.x + a.w / 2)) * t;
          return x > r.x - 8 && x < r.x + r.w + 8;
        }
        const x1 = a.x + a.w;
        const x2 = b.x;
        if (x2 - x1 < 8 || r.x < x1 - 1 || r.x + r.w > x2 + 1) return false;
        const t = (r.x + r.w / 2 - x1) / (x2 - x1);
        const y = a.y + a.h / 2 + (b.y + b.h / 2 - (a.y + a.h / 2)) * t;
        return y > r.y - 8 && y < r.y + r.h + 8;
      });
      const routable = vertical ? clearLeft(e._from, a) && clearLeft(e._to, b) : clearBelow(e._from, a) && clearBelow(e._to, b);
      if (crosses && routable) {
        e._detour = detours.length;
        detours.push(e);
      }
    }
  }
  if (detours.length && vertical) {
    const maxPill = Math.max(0, ...detours.filter(e => e.label).map(e => pillWidthOf(e.label)));
    const need = 30 + (detours.length - 1) * 22 + Math.ceil(maxPill / 2) + 8;
    const minX = Math.min(...[...pos.values()].map(p => p.x));
    if (minX < need) {
      const shift = need - minX;
      for (const p of pos.values()) p.x += shift;
      width += shift;
    }
  }
  const detourLeft = Math.min(...[...pos.values()].map(p => p.x));
  const detourBottom = Math.max(...[...pos.values()].map(p => p.y + p.h));
  if (detours.length && !vertical) {
    height = Math.max(height, detourBottom + 26 + (detours.length - 1) * 20 + (detours.some(e => e.label) ? 20 : 10) + 8);
  }

  const globalMinY = Math.min(...[...pos.values()].map(p => p.y));
  const globalMaxX = Math.max(...[...pos.values()].map(p => p.x + p.w));
  let edgeLines = '';
  const pendingPills = [];
  let backIdx = 0;
  for (const e of parsedEdges) {
    const a = pos.get(e._from);
    const b = pos.get(e._to);
    if (!a || !b) continue;
    const color = strokeColorFor(e.tone, e._back ? 'var(--ok)' : 'var(--ink-3)');
    const marker = markerIdFor(e.tone, e._back ? 'm-ok' : 'm-muted');
    const dash = e.dashed || e.style === 'dashed' || e._back ? ' stroke-dasharray="5 3.5"' : '';
    const sw = (e.tone && e.tone !== 'neutral') || e._back ? 1.8 : 1.5;

    let d = '';
    let lx = 0;
    let ly = 0;

    if (e._detour !== undefined && vertical) {
      const railX = detourLeft - 26 - e._detour * 22;
      const y1 = Math.round(a.y + a.h / 2);
      const y2 = Math.round(b.y + b.h / 2);
      d = `M ${a.x} ${y1} H ${railX + 8} Q ${railX} ${y1} ${railX} ${y1 + 8} V ${y2 - 8} Q ${railX} ${y2} ${railX + 8} ${y2} H ${b.x - 3}`;
      lx = railX;
      ly = Math.round((y1 + y2) / 2);
    } else if (e._detour !== undefined) {
      const laneY = detourBottom + 26 + e._detour * 20;
      const x1 = Math.round(a.x + a.w / 2);
      const x2 = Math.round(b.x + b.w / 2);
      d = `M ${x1} ${a.y + a.h} V ${laneY - 8} Q ${x1} ${laneY} ${x1 + 8} ${laneY} H ${x2 - 8} Q ${x2} ${laneY} ${x2} ${laneY - 8} V ${b.y + b.h + 3}`;
      lx = Math.round((x1 + x2) / 2);
      ly = laneY;
    } else if (e._back && vertical) {
      backIdx++;
      const x1 = a.x + a.w;
      const y1 = Math.round(a.y + a.h / 2);
      const x2 = b.x + b.w + 3;
      const y2 = Math.round(b.y + b.h / 2);
      const railX = globalMaxX + 38 + (backIdx - 1) * 28;
      d = `M ${x1} ${y1} C ${railX + 26} ${y1}, ${railX + 26} ${y2}, ${x2} ${y2}`;
      lx = Math.round(0.25 * ((x1 + x2) / 2) + 0.75 * (railX + 26));
      ly = Math.round((y1 + y2) / 2);
    } else if (e._back) {
      backIdx++;
      const x1 = Math.round(a.x + a.w / 2);
      const y1 = a.y;
      const x2 = Math.round(b.x + b.w / 2);
      const y2 = b.y;
      // Route cleanly above the highest node in the whole graph so back-edges never slice intermediate cards.
      const laneY = Math.max(22, globalMinY - 34 - (backIdx - 1) * 24);
      const ctrlY = Math.max(6, laneY - 14);
      d = `M ${x1} ${y1} C ${x1} ${ctrlY}, ${x2} ${ctrlY}, ${x2} ${y2 - 3}`;
      lx = Math.round((x1 + x2) / 2);
      ly = Math.round(0.25 * ((y1 + y2) / 2) + 0.75 * ctrlY);
    } else if (vertical) {
      const x1 = Math.round(a.x + a.w / 2);
      const y1 = a.y + a.h;
      const x2 = Math.round(b.x + b.w / 2);
      const y2 = b.y - 2;
      const my = Math.round((y1 + y2) / 2);
      d = Math.abs(x1 - x2) < 2 ? `M ${x1} ${y1} V ${y2}` : `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
      const fromRowCount = layers[a.row]?.length || 1;
      const toRowCount = layers[b.row]?.length || 1;
      // Bias pill toward the wider row (fan-out -> child side, fan-in -> parent side) to maximize horizontal separation.
      lx = Math.abs(x1 - x2) < 2
        ? x1
        : (fromRowCount > toRowCount ? Math.round(x1 * 0.72 + x2 * 0.28) : Math.round(x1 * 0.28 + x2 * 0.72));
      ly = my;
    } else if (useTwoRowChain && a.row === 0 && b.row === 1) {
      // Smooth rounded connector from end of top row to start of bottom row.
      const x1 = Math.round(a.x + a.w / 2);
      const y1 = a.y + a.h;
      const x2 = Math.round(b.x + b.w / 2);
      const y2 = b.y - 2;
      const midY = Math.round((y1 + y2) / 2);
      d = `M ${x1} ${y1} V ${midY} H ${x2} V ${y2}`;
      lx = Math.round((x1 + x2) / 2);
      ly = midY;
    } else {
      const x1 = a.x + a.w;
      const y1 = Math.round(a.y + a.h / 2);
      const x2 = b.x - 2;
      const y2 = Math.round(b.y + b.h / 2);
      const mx = Math.round((x1 + x2) / 2);
      d = Math.abs(y1 - y2) < 2 ? `M ${x1} ${y1} H ${x2}` : `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
      lx = mx;
      ly = Math.round((y1 + y2) / 2) - (Math.abs(y1 - y2) < 2 ? 12 : 0);
    }

    const edge = edgeMark(indices, e._from, e._to);
    edgeLines += `<g${stepAttr(e.step)}${edge}><path d="${d}" fill="none" stroke="${color}" stroke-width="${sw}"${dash} marker-end="url(#${marker})"/></g>`;
    if (e.label) {
      pendingPills.push({
        edge,
        label: e.label,
        lx,
        ly,
        w: pillWidthOf(e.label),
        tone: e.tone || (e._back ? 'ok' : 'neutral'),
        step: e.step,
      });
    }
  }

  // De-overlap sibling edge pills on the same vertical band (e.g. fan-out / fan-in branches).
  for (let i = 0; i < pendingPills.length; i++) {
    for (let j = i + 1; j < pendingPills.length; j++) {
      const p1 = pendingPills[i];
      const p2 = pendingPills[j];
      if (Math.abs(p1.ly - p2.ly) > 22) continue;
      const minGap = (p1.w + p2.w) / 2 + 10;
      const dx = p2.lx - p1.lx;
      if (Math.abs(dx) < minGap) {
        const push = Math.ceil((minGap - Math.abs(dx)) / 2);
        if (dx >= 0) { p1.lx -= push; p2.lx += push; }
        else { p1.lx += push; p2.lx -= push; }
      }
    }
  }
  const edgeLabels = pendingPills.map(p => renderPillLabel(p.label, p.lx, p.ly, { tone: p.tone, fontSize: 11, maxWidth: 116, step: p.step, edge: p.edge })).join('');

  const nodeSvg = ordered.map(n => {
    const p = pos.get(n._id);
    return renderCardNode(p.x, p.y, p.w, p.h, n, { hasSteps, nodeIndex: n._idx });
  }).join('');

  return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">${sharedMarkers(edgeLines)}${edgeLines}${nodeSvg}${edgeLabels}</svg>`;
}

/* ============================================================================
 * 2. SLOTS LAYOUT (Arrays, Slices, Memory Cells, Pointers, Linked Links)
 * ========================================================================== */
function compileSlots(spec, { hasSteps = false } = {}) {
  const rawItems = spec.items || [];
  if (!rawItems.length || tooMany([rawItems, ROOM.slots], ...['cuts', 'ranges', 'pointers', 'links'].map(key => [spec[key], ROOM.marks]))) return null;
  const items = rawItems.map((item, i) => (
    typeof item === 'string' || typeof item === 'number'
      ? { label: String(item), index: i }
      : {
          label: String(item.label ?? item.value ?? item.text ?? item.name ?? ''),
          sub: item.sub,
          index: item.index ?? i,
          tone: item.tone,
          missing: item.missing,
          dashed: item.dashed,
          struck: item.struck,
          faded: item.faded,
          step: item.step,
        }
  ));

  const n = items.length;
  const cuts = spec.cuts || [];
  const ranges = (spec.ranges || []).map(r => {
    const from = Math.max(0, Math.min(n, r.from ?? 0));
    return { ...r, from, to: Math.max(from, Math.min(n, r.to ?? n)) };
  });
  const pointers = spec.pointers || [];
  const links = spec.links || [];
  const altAxis = Array.isArray(spec.altAxis) ? spec.altAxis.slice(0, n) : [];
  const indexMode = spec.indexMode || (links.length ? 'none' : 'cell'); // 'gap' | 'cell' | 'none'

  const maxLabelW = Math.max(
    ...items.map(it => Math.max(measureTextWidth(it.label, 14), measureTextWidth(it.sub || '', 11.5)))
  );
  const adjacentLabeledLinks = links.filter(lk => Number(lk.to) === Number(lk.from) + 1 && !lk.arc && lk.curve !== 'arc' && lk.label);
  const maxAdjLinkW = adjacentLabeledLinks.length
    ? Math.max(...adjacentLabeledLinks.map(lk => measureTextWidth(lk.label, 11.5)))
    : 0;
  const long = n > 10; // a long row stands closer together, so it still fits a page
  const letters = n > 18 && !links.length && maxLabelW <= 14 && items.every(it => [...it.label].length === 1 && !it.sub);
  const gap = adjacentLabeledLinks.length
    ? Math.max(54, maxAdjLinkW + 24)
    : (links.length ? 34 : letters ? 4 : long ? 6 : 12);
  const shortRow = !links.length && maxLabelW <= 28 && !items.some(item => item.sub);
  const slotW = letters ? 20 : shortRow ? Math.max(long ? 34 : 40, maxLabelW + (long ? 12 : 16)) : Math.max(long ? 56 : 70, Math.min(118, maxLabelW + (long ? 16 : 28)));
  const slotH = Math.max(52, ...items.map(it => cardHeight(it, slotW, { min: 52, maxTitleLines: 2 })));
  const totalSlotsW = n * slotW + (n - 1) * gap;
  const endLabels = cuts.filter(c => (c.at <= 0 || c.at >= n) && c.label);
  const padX = Math.max(34, Math.ceil(gap / 2) + 14,
    ...endLabels.map(c => Math.ceil((gap + Math.min(116, measureTextWidth(c.label, 12))) / 2) + 10));
  const width = Math.max(shortRow ? 300 : 460, totalSlotsW + padX * 2);
  const startX = Math.round((width - totalSlotsW) / 2);

  const hasArcLinks = links.some(lk => lk.arc || lk.curve === 'arc' || Number(lk.to) !== Number(lk.from) + 1);
  const hasTopAxis = indexMode !== 'none';
  const topY = 20 + (hasArcLinks ? 46 : (links.length ? 12 : 0)) + (hasTopAxis ? 26 : 0);
  const slotX = i => startX + i * (slotW + gap);
  const slotCenterX = i => Math.round(slotX(i) + slotW / 2);
  const gapX = idx => {
    const clamped = Math.max(0, Math.min(n, idx));
    if (clamped === 0) return startX - Math.round(gap / 2);
    if (clamped === n) return startX + totalSlotsW + Math.round(gap / 2);
    return Math.round(slotX(clamped - 1) + slotW + gap / 2);
  };

  let body = '';

  // Top index ticks
  if (indexMode === 'gap') {
    body += '<g font-size="12.5" font-weight="600" fill="var(--ink-2)" text-anchor="middle" dominant-baseline="central">';
    for (let i = 0; i <= n; i++) {
      const gx = gapX(i);
      body += `<text x="${gx}" y="${topY - 22}">${i}</text>`;
      body += `<line x1="${gx}" y1="${topY - 9}" x2="${gx}" y2="${topY - 3}" stroke="var(--rule-strong)" stroke-width="1.2"/>`;
    }
    body += '</g>';
  } else if (indexMode === 'cell') {
    body += '<g font-size="11.5" font-weight="500" fill="var(--ink-3)" text-anchor="middle" dominant-baseline="central">';
    for (let i = 0; i < n; i++) {
      body += `<text x="${slotCenterX(i)}" y="${topY - 14}">${esc(items[i].index)}</text>`;
    }
    body += '</g>';
  }

  // Slots
  for (let i = 0; i < n; i++) {
    const it = items[i];
    const x = slotX(i);
    body += renderCardNode(x, topY, slotW, slotH, it, { rx: letters ? 5 : 9, hasSteps, maxTitleLines: 2 });
  }

  // Outline just the selected cells. A zero-length slice has a boundary, no cell.
  for (const r of ranges) {
    const { from, to } = r;
    if (from === to) continue;
    const t = toneOf(r.tone || 'accent');
    const rx1 = slotX(from) - 3;
    const rx2 = slotX(to - 1) + slotW + 3;
    body += `<g${stepAttr(r.step)}><rect x="${rx1}" y="${topY - 3}" width="${rx2 - rx1}" height="${slotH + 6}" rx="12" fill="${t.stroke}" fill-opacity=".06" stroke="${t.stroke}" stroke-width="2"/></g>`;
  }

  // Links (e.g. linked list next arrows or bypass arcs)
  for (const lk of links) {
    const from = Number(lk.from);
    const to = Number(lk.to);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= n || to < 0 || to >= n) continue;
    const color = strokeColorFor(lk.tone, 'var(--ink-2)');
    const marker = markerIdFor(lk.tone, 'm-muted');
    const dash = lk.dashed ? ' stroke-dasharray="4 3"' : '';
    const sw = lk.tone && lk.tone !== 'neutral' ? 2 : 1.6;
    if (to === from + 1 && !lk.arc && lk.curve !== 'arc') {
      const x1 = slotX(from) + slotW;
      const x2 = slotX(to) - 2;
      const cy = Math.round(topY + slotH / 2);
      body += `<g${stepAttr(lk.step)}><line x1="${x1}" y1="${cy}" x2="${x2}" y2="${cy}" stroke="${color}" stroke-width="${sw}"${dash} marker-end="url(#${marker})"/>`;
      if (lk.label) body += `<text x="${Math.round((x1 + x2) / 2)}" y="${cy - 12}" font-size="11.5" font-weight="600" fill="${color}" text-anchor="middle" paint-order="stroke" stroke="var(--sheet)" stroke-width="3">${esc(lk.label)}</text>`;
      body += '</g>';
    } else {
      // Leave the index labels above the cells clear at both ends of the arc.
      const inset = indexMode === 'cell' ? Math.sign(to - from) * Math.min(14, slotW / 4) : 0;
      const x1 = slotCenterX(from) + inset;
      const x2 = slotCenterX(to) - inset;
      const archY = Math.max(14, topY - (hasTopAxis ? 68 : 40));
      body += `<g${stepAttr(lk.step)}><path d="M ${x1} ${topY} C ${x1} ${archY}, ${x2} ${archY}, ${x2} ${topY - 3}" fill="none" stroke="${color}" stroke-width="${sw}"${dash} marker-end="url(#${marker})"/>`;
      if (lk.label) body += renderPillLabel(lk.label, Math.round((x1 + x2) / 2), Math.round(0.25 * topY + 0.75 * archY), { tone: lk.tone || 'ok', fontSize: 11 });
      body += '</g>';
    }
  }

  // Keep all leaders above the annotation rows. Reserve label space across
  // steps so that neighboring cuts and pointers do not move or cover each other.
  const labelTop = topY + slotH + 23;
  const occupied = [];
  let bottomY = cuts.length || pointers.length ? labelTop : topY + slotH;
  function annotation(label, x, color) {
    if (!label) return '';
    const available = Math.min(116, 2 * (Math.min(x, width - x) - 8));
    const lines = wrapText(label, available, 12, 6);
    const half = Math.max(...lines.map(line => measureTextWidth(line, 12))) / 2 + 6;
    let y = labelTop;
    for (const box of occupied) {
      if (Math.abs(x - box.x) < half + box.half) y = Math.max(y, box.bottom + 4);
    }
    const bottom = y + lines.length * 16;
    occupied.push({ x, half, bottom });
    bottomY = Math.max(bottomY, bottom);
    return renderMultilineText(lines, x, (y + bottom) / 2, { fontSize: 12, lineHeight: 16, weight: '600', fill: color });
  }

  // Cuts (vertical boundary fences at gap positions)
  for (const c of cuts) {
    const gx = gapX(Number(c.at ?? 0));
    const t = toneOf(c.tone || 'accent');
    const dash = c.dashed ? ' stroke-dasharray="5 3"' : '';
    const lineBottom = topY + slotH + 16;
    const focusStep = startStepNumber(c.step);
    if (hasSteps && focusStep && indexMode === 'gap') {
      body += `<circle data-step="${focusStep}-${focusStep}" cx="${gx}" cy="${topY - 22}" r="10.5" fill="none" stroke="${t.stroke}" stroke-width="1.7"/>`;
    }
    body += `<g${stepAttr(c.step)}>`;
    body += `<line x1="${gx}" y1="${topY - 8}" x2="${gx}" y2="${lineBottom}" stroke="${t.stroke}" stroke-width="2.4"${dash}/>`;
    body += `<circle cx="${gx}" cy="${topY - 7}" r="3.2" fill="${t.stroke}"/>`;
    body += annotation(c.label, gx, t.text);
    body += '</g>';
  }

  // Pointers under specific slots
  for (const p of pointers) {
    const cx = slotCenterX(Math.max(0, Math.min(n - 1, p.at)));
    const t = toneOf(p.tone || 'info');
    const marker = markerIdFor(p.tone || 'info');
    body += `<g${stepAttr(p.step)}><line x1="${cx}" y1="${labelTop - 4}" x2="${cx}" y2="${topY + slotH + 5}" stroke="${t.stroke}" stroke-width="1.8" marker-end="url(#${marker})"/>`;
    body += annotation(p.label, cx, t.text);
    body += '</g>';
  }

  // Range bracket + summary pill below slots
  for (const r of ranges) {
    const { from, to } = r;
    const t = toneOf(r.tone || 'accent');
    const x1 = indexMode === 'gap' || from === to ? gapX(from) : slotX(from);
    const x2 = indexMode === 'gap' || from === to ? gapX(to) : slotX(to - 1) + slotW;
    const by = bottomY + 10;
    body += `<g${stepAttr(r.step)}>`;
    body += from === to
      ? `<circle cx="${x1}" cy="${by + 3}" r="3.5" fill="none" stroke="${t.stroke}" stroke-width="1.6"/>`
      : `<path d="M ${x1} ${by} V ${by + 7} H ${x2} V ${by}" fill="none" stroke="${t.stroke}" stroke-width="1.8"/>`;
    const pill = pillBoxOf(r.label, { fontSize: 12 });
    if (pill) {
      const cx = Math.max(pill.w / 2 + 6, Math.min(width - pill.w / 2 - 6, Math.round((x1 + x2) / 2)));
      body += renderPillLabel(r.label, cx, by + 13 + pill.h / 2, { tone: r.tone || 'accent', fontSize: 12 });
      bottomY = by + 17 + pill.h;
    } else {
      bottomY = by + 14;
    }
    body += '</g>';
  }

  // Optional bottom alternative axis (e.g. negative indices -5..-1)
  if (altAxis.length) {
    const ay = bottomY + 20;
    body += `<line x1="${startX + totalSlotsW + 8}" y1="${ay}" x2="${startX - 8}" y2="${ay}" stroke="var(--accent)" stroke-width="1.35" stroke-opacity="0.72" marker-end="url(#m-accent)"/>`;
    for (let i = 0; i < altAxis.length; i++) {
      const cx = indexMode === 'gap' ? gapX(i) : slotCenterX(i);
      body += `<line x1="${cx}" y1="${ay - 6}" x2="${cx}" y2="${ay}" stroke="var(--accent)" stroke-opacity="0.55" stroke-width="1.2"/>`;
      body += `<text x="${cx}" y="${ay + 15}" font-size="11.5" font-weight="600" fill="var(--accent-text)" text-anchor="middle" dominant-baseline="central">${esc(altAxis[i])}</text>`;
    }
    bottomY = ay + 28;
  }

  const height = Math.max(132, bottomY + 18);
  return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">${sharedMarkers(body)}${body}</svg>`;
}

/* ============================================================================
 * 3. SEQUENCE LAYOUT (Protocols, Client-Server, Async Flows, Side Whiteboard)
 * ========================================================================== */
function inferSequenceTone(m, x1, x2, isLast) {
  if (m.tone) return normTone(m.tone, 'accent');
  const lbl = String(m.label || '');
  if (/失效|失败|错误|拒绝|超时|清空登录|跳转登录|403|404|500/.test(lbl)) return 'danger';
  if (/401|过期|重试|告警/.test(lbl)) return 'warn';
  if (isLast || /200|成功|通过|ESTABLISHED|完成|业务数据/.test(lbl)) return 'ok';
  if (x1 === x2) return 'info';
  if (x2 < x1) return 'teal';
  return 'accent';
}

function compileSequence(spec, { hasSteps = false } = {}) {
  const actors = spec.actors || [];
  const messages = spec.messages || [];
  if (actors.length < 2 || !messages.length || tooMany([actors, ROOM.actors], [messages, ROOM.messages])) return null;

  const count = actors.length;
  const hasNotes = messages.some(m => m.note);
  const widest = Math.max(...actors.map(a => measureTextWidth(a.label, 13)));
  const shortNames = count <= 3 && widest <= 48 && !actors.some(a => a.sub) && !messages.some(m => m.from === m.to);
  const actorW = Math.max(shortNames ? 70 : 96, Math.min(count >= 4 ? 112 : 132, widest + 28));
  const actorH = Math.max(
    actors.some(a => a.sub) ? 46 : 36,
    ...actors.map(a => {
      const { titleLines, subLines } = cardLines(a, Math.max(54, actorW - 24));
      return Math.ceil(16 + titleLines.length * 17 + (subLines.length ? subLines.length * 15.5 + 4 : 0));
    })
  );

  // Lanes are spaced so most message labels fit on one line; past the cap they wrap to two.
  const actorIndex = new Map(actors.map((a, i) => [String(a.id ?? i), i]));
  const baseGap = shortNames ? (count === 3 ? 95 : 154) : [0, 0, 176, 138, 118, 108][count];
  const maxGap = [0, 0, 260, 190, 160, 132][count];
  let needGap = 0;
  for (const m of messages) {
    const i1 = actorIndex.get(String(m.from ?? ''));
    const i2 = actorIndex.get(String(m.to ?? ''));
    if (i1 === undefined || i2 === undefined || i1 === i2 || !m.label) continue;
    needGap = Math.max(needGap, Math.ceil((Math.min(measureTextWidth(m.label, 11.5), 320) + 26) / Math.abs(i1 - i2)));
  }
  const actorGap = Math.max(actorW + 14, Math.min(maxGap, Math.max(baseGap, needGap)));
  const leftPad = 24;
  const laneSpan = (count - 1) * actorGap + actorW;
  const noteColW = hasNotes ? (count >= 4 ? 184 : 210) : 0;
  const dividerX = leftPad + laneSpan + 18;
  const width = Math.max(shortNames ? 320 : 460, leftPad + laneSpan + (hasNotes ? noteColW + 34 : leftPad));
  const actorStart = hasNotes ? leftPad : Math.round((width - laneSpan) / 2);
  const labelRight = hasNotes ? dividerX - 14 : width - 14;
  // Keep row numbers next to the messages when narrow panes move notes below.
  const orderX = 16;

  const actorX = new Map();
  actors.forEach((a, i) => actorX.set(String(a.id ?? i), Math.round(actorStart + i * actorGap + actorW / 2)));

  const rows = messages.map((m, index) => {
    const x1 = actorX.get(String(m.from ?? ''));
    const x2 = actorX.get(String(m.to ?? ''));
    if (x1 === undefined || x2 === undefined) return null;
    const self = x1 === x2;
    const labelLines = !m.label ? [] : self
      ? (measureTextWidth(m.label, 11.5) > 168 ? ['', ''] : [''])
      : wrapText(m.label, Math.max(84, Math.abs(x2 - x1) - 16), 11.5, 2);
    const noteLines = m.note && hasNotes ? wrapText(m.note, noteColW - 22, 12, 3) : [];
    // A plain ordinal is already represented on the reading rail. Preserve
    // badges anchored to a specific actor and all non-ordinal content.
    const badge = typeof m.badge === 'object' && m.badge ? m.badge : { text: textOf(m.badge) };
    const ordinal = String(badge.text ?? badge.label) === String(index + 1);
    const showBadge = m.badge != null && (!ordinal || badge.actor != null || badge.tone);
    const badgeOffset = self ? 34 : 22;
    return {
      m, x1, x2, self, labelLines, noteLines, badge: showBadge ? badge : null, badgeOffset,
      showNumber: !ordinal || !showBadge,
      above: Math.max(labelLines.length * 14 + (self ? 18 : 14), noteLines.length * 8.25 + 6),
      below: Math.max(showBadge ? badgeOffset + 18 : (self ? 18 : 14), noteLines.length * 8.25 + 6),
    };
  }).filter(Boolean);
  if (!rows.length) return null;

  const top = 20 + actorH;
  let y = top + Math.max(34, rows[0].above + 8);
  rows.forEach((row, i) => {
    if (i > 0) y += Math.max(hasNotes ? 60 : 52, Math.ceil(rows[i - 1].below + row.above + 8));
    row.y = Math.round(y);
  });
  const last = rows[rows.length - 1];
  const endY = last.y + Math.max(34, Math.ceil(last.below + 12));
  const height = endY + 20;

  let body = '';
  // Lifelines
  for (const a of actors) {
    const cx = actorX.get(String(a.id ?? ''));
    body += `<line x1="${cx}" y1="${top}" x2="${cx}" y2="${endY}" stroke="var(--rule-strong)" stroke-width="1.3" stroke-dasharray="4 4"/>`;
  }
  if (rows.length > 1) {
    body += `<path d="M${orderX} ${rows[0].y}V${last.y}" fill="none" stroke="var(--rule-strong)"/>`;
  }
  // Actor headers
  actors.forEach((a, i) => {
    const cx = actorX.get(String(a.id ?? i));
    const defaultActorTone = ['info', 'teal', 'neutral', 'muted', 'warn'][i % 5];
    body += renderCardNode(Math.round(cx - actorW / 2), 20, actorW, actorH, { label: a.label, sub: a.sub, tone: a.tone || defaultActorTone }, { rx: 9 });
  });

  // Shared text attributes keep dense, fully annotated SVGs below the byte cap.
  body += '<g font-size="11.5" font-weight="600" text-anchor="middle">';
  rows.forEach((row, i) => {
    const { m, x1, x2, self } = row;
    const rowY = row.y;
    const isLast = i === rows.length - 1;
    const toneKey = inferSequenceTone(m, x1, x2, isLast && !/失效|失败|错误|401/.test(`${m.label || ''} ${m.note || ''}`));
    const t = toneOf(toneKey);
    const marker = markerIdFor(toneKey);
    const dash = m.dashed ? ' stroke-dasharray="5 3.5"' : '';
    const stepNum = hasSteps ? startStepNumber(m.step) : null;
    const sAttr = stepNum ? stepAttr(m.step) : '';

    if (stepNum) {
      body += `<rect data-step="${stepNum}-${stepNum}" x="6" y="${rowY - row.above}" width="${width - 12}" height="${row.above + row.below}" rx="9" fill="${t.fill}" fill-opacity=".76"/>`;
    }

    body += `<g${sAttr}>`;
    if (row.showNumber) {
      body += `<circle cx="${orderX}" cy="${rowY}" r="10" fill="var(--sheet)" stroke="${t.stroke}"/><text x="${orderX}" y="${rowY + 4}" fill="${t.text}">${i + 1}</text>`;
    }
    if (self) {
      body += `<path d="M ${x1} ${rowY - 6} H ${x1 + 42} V ${rowY + 12} H ${x1 + 4}" fill="none" stroke="${t.stroke}" stroke-width="1.8"${dash} marker-end="url(#${marker})"/>`;
      if (m.label) {
        const pillW = Math.min(180, Math.max(40, measureTextWidth(m.label, 11.5) + 16));
        const pillCx = Math.max(leftPad + Math.round(pillW / 2), Math.min(labelRight - 2 - Math.round(pillW / 2), x1 + 44));
        body += renderPillLabel(m.label, pillCx, rowY - 19 - (row.labelLines.length > 1 ? 6 : 0), { tone: toneKey, fontSize: 11.5, maxWidth: 168 });
      }
    } else {
      const dir = x2 > x1 ? 1 : -1;
      const sx = x1 + dir * 4;
      const ex = x2 - dir * 6;
      body += `<circle cx="${x1}" cy="${rowY}" r="3.2" fill="${t.stroke}"/>`;
      body += `<line x1="${sx}" y1="${rowY}" x2="${ex}" y2="${rowY}" stroke="${t.stroke}" stroke-width="1.9"${dash} marker-end="url(#${marker})"/>`;
      if (row.labelLines.length) {
        const lblW = Math.max(...row.labelLines.map(l => measureTextWidth(l, 11.5)));
        const rawMidX = Math.round((x1 + x2) / 2);
        const midX = Math.max(14 + Math.round(lblW / 2), Math.min(labelRight - Math.round(lblW / 2), rawMidX));
        const firstY = rowY - 11 - (row.labelLines.length - 1) * 14;
        const attrs = `x="${midX}" y="${firstY}" fill="${t.text}" paint-order="stroke" stroke="var(--sheet)" stroke-width="4"`;
        body += row.labelLines.length === 1
          ? `<text ${attrs}>${esc(row.labelLines[0])}</text>`
          : `<text ${attrs}>${row.labelLines.map((l, li) => `<tspan x="${midX}" dy="${li === 0 ? 0 : 14}">${esc(l)}</tspan>`).join('')}</text>`;
      }
    }
    if (row.badge) {
      const badge = row.badge;
      const actor = actorX.get(String(badge.actor ?? m.to)) ?? x2;
      const style = { tone: badge.tone || toneKey, fontSize: 10.5, maxWidth: 100 };
      const text = badge.text ?? badge.label;
      const half = (pillBoxOf(text, style)?.w || 0) / 2;
      const bx = Math.max((hasNotes ? 6 : orderX + 14) + half, Math.min(labelRight - half, actor));
      body += renderPillLabel(text, bx, rowY + row.badgeOffset, style);
    }
    if (row.noteLines.length) {
      const sayAttr = stepNum ? ` data-say="${stepNum}"` : '';
      body += `<g${sayAttr} data-vr="${i + 1}">`;
      body += renderMultilineText(row.noteLines, dividerX + 19, rowY, {
        fontSize: 12,
        lineHeight: 16.5,
        weight: '400',
        fill: 'var(--ink-2)',
        anchor: 'start',
      });
      body += '</g>';
    }
    body += '</g>';
  });
  body += '</g>';

  const lanes = hasNotes ? ` data-vw="${dividerX + 15}"` : '';
  return `<svg viewBox="0 0 ${width} ${height}"${lanes} xmlns="http://www.w3.org/2000/svg">${sharedMarkers(body)}${body}</svg>`;
}

/* ============================================================================
 * 4. LAYERS LAYOUT (Protocol Encapsulation Stack OR Nested Scopes)
 * ========================================================================== */
function compileNestedLayers(layers) {
  // Concentric rounded containers (outer -> inner); every header band is sized to its text.
  const padX = 22;
  const padBottom = 18;
  const last = layers[layers.length - 1];
  const innerW = Math.max(268, Math.min(390, Math.max(
    measureTextWidth(last.label || '', 13.5) + 64,
    Math.min(390, measureTextWidth(last.sub || '', 11.5) + 48)
  )));
  const innerTitle = wrapText(last.label, innerW - 32, 13.5, 2);
  const innerSub = last.sub ? wrapText(last.sub, innerW - 32, 11.5, 4) : [];
  const innerH = Math.max(58, 28 + innerTitle.length * 18 + (innerSub.length ? innerSub.length * 16 + 8 : 0));
  const totalW = innerW + (layers.length - 1) * padX * 2;

  const bands = layers.map((layer, idx) => {
    if (idx === layers.length - 1) return { h: 0, label: '', sub: [], inline: true };
    const w = totalW - idx * padX * 2;
    const label = wrapText(layer.label, w - 32, 12.5, 1)[0] || '';
    if (!layer.sub) return { h: 34, label, sub: [], inline: true };
    if (measureTextWidth(label, 12.5) + measureTextWidth(layer.sub, 11.2) + 48 <= w) return { h: 36, label, sub: [layer.sub], inline: true };
    const sub = wrapText(layer.sub, w - 32, 11.2, 4);
    return { h: 36 + sub.length * 15, label, sub, inline: false };
  });

  const totalH = innerH + bands.reduce((a, b) => a + b.h, 0) + (layers.length - 1) * padBottom;
  const margin = 22;
  const width = Math.max(480, totalW + margin * 2);
  const height = totalH + margin * 2;
  const originX = Math.round((width - totalW) / 2);

  let body = '';
  let topOffset = margin;
  layers.forEach((layer, idx) => {
    const x = originX + idx * padX;
    const y = topOffset;
    const w = totalW - idx * padX * 2;
    const h = innerH + bands.slice(idx).reduce((a, b) => a + b.h, 0) + (layers.length - 1 - idx) * padBottom;
    const rx = Math.max(8, 16 - idx * 3);
    const isLast = idx === layers.length - 1;
    const toneKey = normTone(layer.tone, isLast ? 'accent' : idx === 0 ? 'muted' : 'info');
    const t = toneOf(toneKey);
    body += `<g${stepAttr(layer.step)}>`;
    body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${t.fill}" stroke="${t.stroke}" stroke-width="${isLast ? 1.6 : 1.25}"/>`;
    if (isLast) {
      const titleH = innerTitle.length * 18;
      const subH = innerSub.length ? innerSub.length * 16 + 8 : 0;
      const startY = y + (h - (titleH + subH)) / 2;
      const cx = Math.round(x + w / 2);
      body += renderMultilineText(innerTitle, cx, Math.round((startY + titleH / 2) * 10) / 10, { fontSize: 13.5, lineHeight: 18, fill: t.text, weight: '600' });
      if (innerSub.length) {
        body += renderMultilineText(innerSub, cx, Math.round((startY + titleH + 8 + innerSub.length * 8) * 10) / 10, { fontSize: 11.5, lineHeight: 16, fill: t.sub });
      }
    } else {
      const band = bands[idx];
      body += `<text x="${x + 16}" y="${y + 18}" font-size="12.5" font-weight="600" fill="${t.text}" dominant-baseline="central">${esc(band.label)}</text>`;
      if (band.sub.length && band.inline) {
        body += `<text x="${x + w - 16}" y="${y + 18}" font-size="11.2" fill="${t.sub}" text-anchor="end" dominant-baseline="central">${esc(band.sub[0])}</text>`;
      } else if (band.sub.length) {
        body += renderMultilineText(band.sub, x + 16, y + 36 + ((band.sub.length - 1) * 15) / 2, { fontSize: 11.2, lineHeight: 15, fill: t.sub, anchor: 'start' });
      }
    }
    body += '</g>';
    topOffset += bands[idx].h;
  });
  return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">${sharedMarkers(body)}${body}</svg>`;
}

function compileLayers(spec, { hasSteps = false } = {}) {
  const layers = (spec.layers || []).filter(layer => layer && layer.label);
  if (!layers.length || tooMany([layers, ROOM.layers], ...layers.map(layer => [layer.parts, ROOM.parts]))) return null;
  const many = layers.length > 7; // a tall stack stands closer together
  if (spec.variant === 'nested') return compileNestedLayers(layers.map(layer => {
    const held = (Array.isArray(layer.parts) ? layer.parts : []).map(p => (typeof p === 'string' ? p : String(p?.text ?? p?.label ?? ''))).filter(Boolean);
    return held.length ? { ...layer, sub: [layer.sub, held.join(' · ')].filter(Boolean).join('：') } : layer;
  }));

  // Stack variant: horizontal bands (e.g. OSI encapsulation, system architecture),
  // widened for many parts and wrapped where a part is still too narrow.
  const partsOf = layer => (Array.isArray(layer.parts) ? layer.parts : [])
    .map(p => (typeof p === 'string' ? { label: p } : { ...p, label: String(p?.text ?? p?.label ?? '') }))
    .filter(p => p.label);
  const partMinW = p => Math.max(54, measureTextWidth(p.label, 12) + 22);
  const needW = Math.max(440, ...layers.map(layer => {
    const parts = partsOf(layer);
    const partsW = parts.length ? parts.reduce((a, p) => a + partMinW(p), 0) + 7 * (parts.length - 1) + 32 : 0;
    return Math.max(partsW, Math.min(600, measureTextWidth(layer.label, 13.5) + 48));
  }));
  const bandW = Math.min(600, needW);
  const bandX = 30;
  const width = bandW + bandX * 2;
  const cx = Math.round(bandX + bandW / 2);
  const gapY = spec.arrows === false ? (many ? 8 : 12) : many ? 16 : 24;
  let curY = 20;
  let body = '';

  layers.forEach((layer, idx) => {
    const toneKey = normTone(layer.tone, idx === 0 ? 'accent' : idx === layers.length - 1 ? 'ok' : 'info');
    const t = toneOf(toneKey);
    const parts = partsOf(layer);
    let inner = '';
    let h;

    if (parts.length) {
      const label = wrapText(layer.label, bandW - 32, 12.5, 1)[0] || '';
      const subInline = Boolean(layer.sub) && measureTextWidth(label, 12.5) + measureTextWidth(layer.sub, 11) + 48 <= bandW;
      const subLine = layer.sub && !subInline ? (wrapText(layer.sub, bandW - 32, 11, 1)[0] || '') : '';
      inner += `<text x="${bandX + 16}" y="${curY + 21}" font-size="12.5" font-weight="600" fill="${t.text}" dominant-baseline="central">${esc(label)}</text>`;
      if (subInline) {
        inner += `<text x="${bandX + bandW - 16}" y="${curY + 21}" font-size="11" fill="${t.sub}" text-anchor="end" dominant-baseline="central">${esc(layer.sub)}</text>`;
      } else if (subLine) {
        inner += `<text x="${bandX + 16}" y="${curY + 39}" font-size="11" fill="${t.sub}" dominant-baseline="central">${esc(subLine)}</text>`;
      }
      const partsTop = curY + (subLine ? 54 : 37);
      const pGap = 7;
      const innerW = bandW - 32;
      const weights = parts.map(p => {
        const minW = partMinW(p);
        return typeof p.weight === 'number' && p.weight > 0 ? Math.max(minW, p.weight * 72) : minW;
      });
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      const avail = innerW - pGap * (parts.length - 1);
      const widths = weights.map(w => Math.max(40, Math.floor((w / totalWeight) * avail)));
      let px = bandX + 16;
      const placed = parts.map((p, pi) => {
        const pw = pi === parts.length - 1 ? Math.max(40, bandX + 16 + innerW - px) : widths[pi];
        const fits = measureTextWidth(p.label, 12) <= pw - 10;
        const lines = fits ? [p.label] : wrapText(p.label, Math.max(30, pw - 10), 11.5, 2);
        const item = { p, x: px, w: pw, lines, fontSize: fits ? 12 : 11.5 };
        px += pw + pGap;
        return item;
      });
      const ph = placed.some(item => item.lines.length > 1) ? 42 : 30;
      for (const item of placed) {
        const { p } = item;
        const isAccented = p.accent === true || p.emphasis === true;
        const pTone = p.tone ? normTone(p.tone, 'neutral') : (isAccented ? toneKey : 'neutral');
        const pt = toneOf(pTone);
        const fill = pTone === 'neutral' ? 'var(--sheet)' : pt.fill;
        const stroke = pTone === 'neutral' ? 'var(--rule)' : pt.stroke;
        inner += `<rect x="${item.x}" y="${partsTop}" width="${item.w}" height="${ph}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="${isAccented ? 1.2 : 1}"/>`;
        inner += renderMultilineText(item.lines, Math.round(item.x + item.w / 2), partsTop + ph / 2, {
          fontSize: item.fontSize,
          lineHeight: 14,
          fill: pTone === 'neutral' ? 'var(--ink)' : pt.text,
          weight: pTone === 'neutral' ? '500' : '600',
        });
      }
      h = partsTop - curY + ph + 11;
    } else {
      const titleLines = wrapText(layer.label, bandW - 40, 13.5, 2);
      const subLines = layer.sub ? wrapText(layer.sub, bandW - 40, 11.5, 2) : [];
      const titleH = titleLines.length * 17;
      const subH = subLines.length ? subLines.length * 15.5 + 6 : 0;
      h = Math.max(many ? 34 : 44, Math.ceil((many ? 14 : 20) + titleH + subH));
      const startY = curY + (h - titleH - subH) / 2;
      inner += renderMultilineText(titleLines, cx, Math.round((startY + titleH / 2) * 10) / 10, { fontSize: 13.5, lineHeight: 17, fill: t.text, weight: '600' });
      if (subLines.length) {
        inner += renderMultilineText(subLines, cx, Math.round((startY + titleH + 6 + (subLines.length * 15.5) / 2) * 10) / 10, { fontSize: 11.5, lineHeight: 15.5, fill: t.sub });
      }
    }

    if (hasSteps && layer.step && startStepNumber(layer.step) > 1) {
      body += renderFocusRing(bandX, curY, bandW, h, 11, layer.step);
    }
    body += `<g${stepAttr(layer.step)}>`;
    body += `<rect x="${bandX}" y="${curY}" width="${bandW}" height="${h}" rx="11" fill="${t.fill}" stroke="${t.stroke}" stroke-width="1.35"/>`;
    body += inner;
    body += '</g>';

    if (idx < layers.length - 1 && spec.arrows !== false) {
      body += `<line${stepAttr(layers[idx + 1]?.step)} x1="${cx}" y1="${curY + h + 2}" x2="${cx}" y2="${curY + h + gapY - 4}" stroke="var(--ink-3)" stroke-width="1.5" marker-end="url(#m-muted)"/>`;
    }
    curY += h + gapY;
  });

  const height = curY - gapY + 20;
  return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">${sharedMarkers(body)}${body}</svg>`;
}

/* ============================================================================
 * 5. CONCEPT LAYOUT (Grouped Zones like Stack↔Heap, OR Hub / Relation Web)
 * ========================================================================== */
function pillBoxOf(text, { fontSize = 11, maxWidth = 136 } = {}) {
  const label = String(text || '').trim();
  if (!label) return null;
  const rawW = measureTextWidth(label, fontSize);
  const lines = rawW > maxWidth ? wrapText(label, maxWidth, fontSize - 0.5, 2) : [label];
  const usedFont = lines.length > 1 ? fontSize - 0.5 : fontSize;
  const maxLineW = Math.max(...lines.map(l => measureTextWidth(l, usedFont)));
  return { w: Math.max(38, maxLineW + 16), h: lines.length > 1 ? 33 : 21 };
}

const boxesOverlap = (a, b, padX = 0, padY = padX) => (
  a.x < b.x + b.w + padX && b.x < a.x + a.w + padX
  && a.y < b.y + b.h + padY && b.y < a.y + a.h + padY
);

function rectRayExit(box, tx, ty, gap = 0) {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const hw = box.w / 2 + gap;
  const hh = box.h / 2 + gap;
  const scale = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  if (scale >= 1) return { x: tx, y: ty };
  return { x: cx + dx * scale, y: cy + dy * scale };
}

function orderOuterRing(rawOuter, edges, cid, idOf) {
  if (rawOuter.length <= 2) return rawOuter;
  const idxById = new Map(rawOuter.map((n, i) => [idOf(n), i]));
  const adj = Array.from({ length: rawOuter.length }, () => new Set());
  let hasOuterEdge = false;
  for (const e of edges) {
    const f = String(e.from ?? '');
    const t = String(e.to ?? '');
    if (f === cid || t === cid || f === t) continue;
    const u = idxById.get(f);
    const v = idxById.get(t);
    if (u === undefined || v === undefined || u === v) continue;
    adj[u].add(v);
    adj[v].add(u);
    hasOuterEdge = true;
  }
  if (!hasOuterEdge) return rawOuter;
  const visited = new Uint8Array(rawOuter.length);
  const out = [];
  for (let i = 0; i < rawOuter.length; i++) {
    if (visited[i]) continue;
    if (!adj[i].size) {
      visited[i] = 1;
      out.push(rawOuter[i]);
      continue;
    }
    const comp = [];
    const q = [i];
    const seenComp = new Set([i]);
    while (q.length) {
      const cur = q.shift();
      comp.push(cur);
      for (const nb of adj[cur]) {
        if (!seenComp.has(nb)) {
          seenComp.add(nb);
          q.push(nb);
        }
      }
    }
    comp.sort((a, b) => a - b);
    let start = comp[0];
    for (const u of comp) {
      if (adj[u].size < adj[start].size) start = u;
    }
    const walk = u => {
      visited[u] = 1;
      out.push(rawOuter[u]);
      const nexts = [...adj[u]].filter(v => !visited[v]).sort((a, b) => (adj[a].size - adj[b].size) || (a - b));
      for (const v of nexts) if (!visited[v]) walk(v);
    };
    walk(start);
    for (const u of comp) if (!visited[u]) walk(u);
  }
  return out;
}

function compileConcept(spec, opts = {}) {
  const { hasSteps = false } = opts;
  const groups = (Array.isArray(spec.groups) ? spec.groups : []).filter(g => g && typeof g === 'object');
  const edges = spec.edges || [];
  if (tooMany([groups, ROOM.groups], [edges, ROOM.edges], [spec.nodes, ROOM.concepts], ...groups.map(g => [g.nodes, ROOM.members]))) return null;
  const pos = new Map();
  let bgSvg = '';
  let nodeSvg = '';
  let edgeLines = '';
  let edgeLabels = '';
  let width = 540;
  let height = 240;

  if (groups.length) {
    // Semantic zones (e.g. Call Stack vs Heap): one row up to three, then a grid.
    const zones = groups.map(g => ({ g, nodes: (Array.isArray(g.nodes) ? g.nodes : Array.isArray(g.items) ? g.items : []) }));
    const nodeZone = new Map();
    zones.forEach((z, zi) => z.nodes.forEach((n, ni) => nodeZone.set(String(n.id ?? `${z.g.id || 'g'}-${ni}`), zi)));
    const crossLabelW = Math.max(0, ...edges
      .filter(e => e.label && nodeZone.get(String(e.from)) !== nodeZone.get(String(e.to)))
      .map(e => Math.min(136, measureTextWidth(e.label, 11)) + 20));
    const hasIntraLabel = edges.some(e => e.label && nodeZone.has(String(e.from)) && nodeZone.get(String(e.from)) === nodeZone.get(String(e.to)));

    const cols = zones.length <= 3 ? zones.length : zones.length === 4 ? 2 : 3;
    const rowCount = Math.ceil(zones.length / cols);
    const zoneGapX = crossLabelW ? Math.max(58, crossLabelW + 24) : 34;
    const zoneGapY = crossLabelW ? 46 : 28;
    const pad = 20;
    const zonePadX = 16;
    const zoneHeaderH = 38;
    const nodeGapY = hasIntraLabel ? 38 : 18;

    const metrics = zones.map(z => {
      const cardW = Math.max(154, ...z.nodes.map(n => Math.min(210, Math.max(measureTextWidth(n.label, 13.5) + 32, Math.min(210, measureTextWidth(n.sub || '', 11.5) + 28)))));
      const sizes = z.nodes.map(n => ({ w: cardW, h: cardHeight(n, cardW) }));
      const contentH = sizes.reduce((a, s) => a + s.h, 0) + nodeGapY * Math.max(0, sizes.length - 1);
      const w = Math.max(cardW + zonePadX * 2, Math.min(260, measureTextWidth(z.g.label || '', 12.5) + 34));
      return { ...z, sizes, w, h: zoneHeaderH + contentH + 18, label: wrapText(z.g.label || '', w - 28, 12.5, 1)[0] || '' };
    });

    const colW = Array.from({ length: cols }, (_, c) => Math.max(...metrics.filter((_, i) => i % cols === c).map(z => z.w)));
    const rowH = Array.from({ length: rowCount }, (_, r) => Math.max(120, ...metrics.slice(r * cols, r * cols + cols).map(z => z.h)));
    const totalW = colW.reduce((a, b) => a + b, 0) + zoneGapX * (cols - 1);
    const totalH = rowH.reduce((a, b) => a + b, 0) + zoneGapY * (rowCount - 1);
    width = Math.max(500, totalW + pad * 2);
    height = totalH + pad * 2;
    const startX = Math.round((width - totalW) / 2);

    metrics.forEach((z, i) => {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const zx = startX + colW.slice(0, c).reduce((a, b) => a + b, 0) + zoneGapX * c;
      const zy = pad + rowH.slice(0, r).reduce((a, b) => a + b, 0) + zoneGapY * r;
      const zw = colW[c];
      const t = toneOf(z.g.tone || 'muted');
      bgSvg += `<rect x="${zx}" y="${zy}" width="${zw}" height="${rowH[r]}" rx="12" fill="${t.fill}" stroke="${t.stroke}" stroke-width="1.2"/>`;
      bgSvg += `<text x="${zx + 16}" y="${zy + 20}" font-size="12.5" font-weight="600" fill="${t.text}" dominant-baseline="central">${esc(z.label)}</text>`;
      let curY = zy + zoneHeaderH;
      z.nodes.forEach((n, ni) => {
        const s = z.sizes[ni];
        pos.set(String(n.id ?? `${z.g.id || 'g'}-${ni}`), { x: Math.round(zx + (zw - s.w) / 2), y: curY, w: s.w, h: s.h, node: n });
        curY += s.h + nodeGapY;
      });
    });

    const indices = new Map([...pos.keys()].map((id, i) => [id, i]));
    for (const [id, p] of pos) {
      nodeSvg += renderCardNode(p.x, p.y, p.w, p.h, p.node, { rx: 9, hasSteps, nodeIndex: indices.get(id) });
    }

    const pendingPills = [];
    for (const e of edges) {
      const a = pos.get(String(e.from ?? ''));
      const b = pos.get(String(e.to ?? ''));
      if (!a || !b || a === b) continue;
      const acx = a.x + a.w / 2;
      const acy = a.y + a.h / 2;
      const bcx = b.x + b.w / 2;
      const bcy = b.y + b.h / 2;
      const dx = bcx - acx;
      const dy = bcy - acy;
      let x1;
      let y1;
      let x2;
      let y2;
      let d;
      const isHorizontal = Math.abs(dx) >= Math.abs(dy);
      if (isHorizontal) {
        const right = dx >= 0;
        x1 = right ? a.x + a.w : a.x;
        y1 = Math.round(acy);
        x2 = right ? b.x - 2 : b.x + b.w + 2;
        y2 = Math.round(bcy);
        const mx = Math.round((x1 + x2) / 2);
        d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
      } else {
        const down = dy >= 0;
        x1 = Math.round(acx);
        y1 = down ? a.y + a.h : a.y;
        x2 = Math.round(bcx);
        y2 = down ? b.y - 2 : b.y + b.h + 2;
        const my = Math.round((y1 + y2) / 2);
        d = `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
      }
      const color = strokeColorFor(e.tone, 'var(--accent)');
      const marker = markerIdFor(e.tone, 'm-accent');
      const dash = e.dashed ? ' stroke-dasharray="5 3.5"' : '';
      const edge = edgeMark(indices, e.from, e.to);
      edgeLines += `<g${stepAttr(e.step)}${edge}><path d="${d}" fill="none" stroke="${color}" stroke-width="1.7"${dash} marker-end="url(#${marker})"/></g>`;
      if (e.label) {
        const pb = pillBoxOf(e.label, { fontSize: 11 });
        pendingPills.push({
          edge,
          label: e.label,
          cx: Math.round((x1 + x2) / 2),
          cy: Math.round((y1 + y2) / 2) - (isHorizontal ? 10 : 0),
          w: pb.w,
          h: pb.h,
          tone: e.tone || 'neutral',
          step: e.step,
        });
      }
    }
    for (let i = 0; i < pendingPills.length; i++) {
      for (let j = i + 1; j < pendingPills.length; j++) {
        const p1 = pendingPills[i];
        const p2 = pendingPills[j];
        const minGapX = (p1.w + p2.w) / 2 + 8;
        const minGapY = (p1.h + p2.h) / 2 + 6;
        const dx = p2.cx - p1.cx;
        const dy = p2.cy - p1.cy;
        if (Math.abs(dx) < minGapX && Math.abs(dy) < minGapY) {
          if (Math.abs(dy) <= Math.abs(dx)) {
            const push = Math.ceil((minGapY - Math.abs(dy)) / 2);
            if (dy >= 0) { p1.cy -= push; p2.cy += push; }
            else { p1.cy += push; p2.cy -= push; }
          } else {
            const push = Math.ceil((minGapX - Math.abs(dx)) / 2);
            if (dx >= 0) { p1.cx -= push; p2.cx += push; }
            else { p1.cx += push; p2.cx -= push; }
          }
        }
      }
    }
    edgeLabels = pendingPills.map(p => renderPillLabel(p.label, p.cx, p.cy, { tone: p.tone, fontSize: 11, step: p.step, edge: p.edge })).join('');
    return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">${sharedMarkers(edgeLines)}${bgSvg}${edgeLines}${nodeSvg}${edgeLabels}</svg>`;
  }

  // Hub-and-spoke web around the emphasized or best-connected node.
  const nodes = spec.nodes || [];
  if (!nodes.length) return null;
  const idOf = n => String(n.id ?? nodes.indexOf(n));
  const indices = new Map(nodes.map((n, i) => [idOf(n), i]));
  const degree = new Map(nodes.map(n => [idOf(n), 0]));
  for (const e of edges) {
    for (const end of [String(e.from ?? ''), String(e.to ?? '')]) if (degree.has(end)) degree.set(end, degree.get(end) + 1);
  }
  let center = nodes.find(n => n.emphasis) || null;
  if (!center && edges.length) {
    const best = nodes.reduce((a, n) => (degree.get(idOf(n)) > degree.get(idOf(a)) ? n : a), nodes[0]);
    // Without a real hub (a chain or a loose web) a left-to-right flow reads better.
    if (degree.get(idOf(best)) >= Math.max(3, Math.ceil((nodes.length - 1) * 0.6))) center = best;
    else if (nodes.length >= 3) return compileFlow({ ...spec, layout: 'flow', nodes, edges }, opts);
  }
  if (!center) center = nodes[0];
  const cid = idOf(center);
  const outer = orderOuterRing(nodes.filter(n => n !== center), edges, cid, idOf);

  const centerNode = { ...center, emphasis: true };
  const cW = Math.max(124, Math.min(180, Math.max(measureTextWidth(center.label, 13.5) + 32, measureTextWidth(center.sub || '', 11.5) + 28)));
  const cH = cardHeight(centerNode, cW, { min: center.sub ? 62 : 48 });
  const sizes = outer.map(n => {
    const w = Math.max(114, Math.min(168, Math.max(measureTextWidth(n.label, 13) + 28, Math.min(168, measureTextWidth(n.sub || '', 11.5) + 26))));
    return { w, h: cardHeight(n, w, { min: n.sub ? 56 : 44 }) };
  });

  // Concepts listed with no relations still read as one topic with parts.
  const spokes = !edges.length ? outer.map(n => ({ from: cid, to: idOf(n), step: n.step, _spoke: true })) : [];
  const allEdges = [...edges, ...spokes].filter(e => {
    const f = String(e.from ?? '');
    const t = String(e.to ?? '');
    return f && t && f !== t;
  });
  const outerIdx = new Map(outer.map((n, i) => [idOf(n), i]));
  const spokeEdges = [];
  const outerEdges = [];
  for (const e of allEdges) {
    const f = String(e.from);
    const t = String(e.to);
    if ((f === cid) !== (t === cid)) spokeEdges.push(e);
    else if (outerIdx.has(f) && outerIdx.has(t)) outerEdges.push(e);
  }

  // Group parallel/bidirectional spokes between hub and the same outer node.
  const spokeGroups = new Map();
  for (const e of spokeEdges) {
    const otherId = String(e.from) === cid ? String(e.to) : String(e.from);
    if (!spokeGroups.has(otherId)) spokeGroups.set(otherId, []);
    spokeGroups.get(otherId).push(e);
  }
  const spokeGroupMeta = new Map();
  for (const group of spokeGroups.values()) {
    let maxW = 0;
    let maxH = 0;
    for (const item of group) {
      if (!item.label) continue;
      const pb = pillBoxOf(item.label, { fontSize: 11 });
      if (pb.w > maxW) maxW = pb.w;
      if (pb.h > maxH) maxH = pb.h;
    }
    group.forEach((e, idx) => {
      spokeGroupMeta.set(e, { slot: idx - (group.length - 1) / 2, maxW, maxH });
    });
  }

  const spokeAnchorOn = (e, byId) => {
    const a = byId.get(String(e.from));
    const b = byId.get(String(e.to));
    const hub = byId.get(cid);
    const otherId = String(e.from) === cid ? String(e.to) : String(e.from);
    const outerBox = byId.get(otherId);
    if (!a || !b || !hub || !outerBox) return null;
    const acx = a.x + a.w / 2;
    const acy = a.y + a.h / 2;
    const bcx = b.x + b.w / 2;
    const bcy = b.y + b.h / 2;
    const hdx = (outerBox.x + outerBox.w / 2) - (hub.x + hub.w / 2);
    const hdy = (outerBox.y + outerBox.h / 2) - (hub.y + hub.h / 2);
    const hLen = Math.hypot(hdx, hdy) || 1;
    const nx = -hdy / hLen;
    const ny = hdx / hLen;
    const meta = spokeGroupMeta.get(e);
    const slot = meta?.slot || 0;
    if (!slot) {
      const p1 = rectRayExit(a, bcx, bcy, 0);
      const p2 = rectRayExit(b, acx, acy, e._spoke ? 0 : 2.5);
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      return { p1, p2, midX, midY, c1: null, c2: null };
    }
    const needX = Math.abs(nx) > 0.15 ? (meta.maxW + 12) / Math.abs(nx) : Infinity;
    const needY = Math.abs(ny) > 0.15 ? (meta.maxH + 10) / Math.abs(ny) : Infinity;
    const sep = Math.max(24, Math.min(needX, needY));
    const perpOffset = slot * sep;
    const p1 = rectRayExit(a, bcx + nx * perpOffset, bcy + ny * perpOffset, 0);
    const p2 = rectRayExit(b, acx + nx * perpOffset, acy + ny * perpOffset, e._spoke ? 0 : 2.5);
    const apexX = (p1.x + p2.x) / 2 + nx * perpOffset;
    const apexY = (p1.y + p2.y) / 2 + ny * perpOffset;
    const mChordX = (p1.x + p2.x) / 2;
    const mChordY = (p1.y + p2.y) / 2;
    const mCtrlX = (4 * apexX - mChordX) / 3;
    const mCtrlY = (4 * apexY - mChordY) / 3;
    const c1 = { x: mCtrlX - (p2.x - p1.x) * 0.24, y: mCtrlY - (p2.y - p1.y) * 0.24 };
    const c2 = { x: mCtrlX + (p2.x - p1.x) * 0.24, y: mCtrlY + (p2.y - p1.y) * 0.24 };
    return { p1, p2, midX: apexX, midY: apexY, c1, c2 };
  };

  // Grow the ellipse until no two cards touch and all labeled spoke pills fit cleanly.
  let rx = 196;
  let ry = 112;
  let boxes = [];
  for (let attempt = 0; attempt < 32; attempt++) {
    const centerBox = { x: -cW / 2, y: -cH / 2, w: cW, h: cH, id: cid, node: centerNode, phi: 0 };
    const outerBoxes = outer.map((n, i) => {
      const phi = -Math.PI / 2 + (i * Math.PI * 2) / Math.max(1, outer.length);
      const s = sizes[i];
      return { x: Math.cos(phi) * rx - s.w / 2, y: Math.sin(phi) * ry - s.h / 2, w: s.w, h: s.h, id: idOf(n), node: n, phi };
    });
    boxes = [centerBox, ...outerBoxes];
    let clash = boxes.some((a, i) => boxes.some((b, j) => j > i && boxesOverlap(a, b, 16, 14)));
    if (!clash) {
      const byId = new Map(boxes.map(b => [b.id, b]));
      const spokePills = [];
      for (const e of spokeEdges) {
        if (!e.label) continue;
        const geom = spokeAnchorOn(e, byId);
        if (!geom) continue;
        const pb = pillBoxOf(e.label, { fontSize: 11 });
        const rect = { x: geom.midX - pb.w / 2, y: geom.midY - pb.h / 2, w: pb.w, h: pb.h };
        if (boxes.some(card => boxesOverlap(rect, card, 5, 5)) || spokePills.some(sp => boxesOverlap(rect, sp, 5, 5))) {
          clash = true;
          break;
        }
        spokePills.push(rect);
      }
    }
    if (!clash) break;
    rx += 14;
    ry += 11;
  }

  const byId = new Map(boxes.map(b => [b.id, b]));
  const routedEdges = [];
  const placedPills = [];
  const boundPts = [];

  for (const e of spokeEdges) {
    const geom = spokeAnchorOn(e, byId);
    if (!geom) continue;
    if (e._spoke) {
      routedEdges.push({ e, ...geom, isSpokePlaceholder: true });
      continue;
    }
    routedEdges.push({ e, ...geom });
    if (geom.c1 && geom.c2) {
      boundPts.push({ x: geom.midX, y: geom.midY });
    }
    if (e.label) {
      const pb = pillBoxOf(e.label, { fontSize: 11 });
      const cx = Math.round(geom.midX);
      const cy = Math.round(geom.midY);
      const pill = { edge: edgeMark(indices, e.from, e.to), label: e.label, cx, cy, x: cx - pb.w / 2, y: cy - pb.h / 2, w: pb.w, h: pb.h, tone: e.tone || 'neutral', step: e.step };
      placedPills.push(pill);
    }
  }

  // Route outer-to-outer edges outside the perimeter so they never cross interior spokes.
  const m = outer.length;
  const pairSeen = new Map();
  for (const e of outerEdges) {
    const f = String(e.from);
    const t = String(e.to);
    const i = outerIdx.get(f);
    const j = outerIdx.get(t);
    const a = byId.get(f);
    const b = byId.get(t);
    if (i === undefined || j === undefined || !a || !b) continue;
    const pairKey = i < j ? `${i}:${j}` : `${j}:${i}`;
    const dupIdx = pairSeen.get(pairKey) || 0;
    pairSeen.set(pairKey, dupIdx + 1);

    let dStep = j - i;
    if (dStep > m / 2) dStep -= m;
    else if (dStep <= -m / 2) dStep += m;
    const antipodal = m % 2 === 0 && Math.abs(dStep) === m / 2;
    if (antipodal && m >= 4) {
      const cand1 = a.phi + (dStep * Math.PI) / m;
      const preferFlip = Math.sin(cand1) > 0;
      if (preferFlip ? (dupIdx % 2 === 0) : (dupIdx % 2 === 1)) dStep = -dStep;
    }
    const ringDist = Math.abs(dStep);
    const phiMid = (antipodal && m === 2)
      ? (dupIdx % 2 === 0 ? 0 : Math.PI)
      : a.phi + (dStep * Math.PI) / m;
    const nxRaw = ry * Math.cos(phiMid);
    const nyRaw = rx * Math.sin(phiMid);
    const nLen = Math.hypot(nxRaw, nyRaw) || 1;
    const ux = nxRaw / nLen;
    const uy = nyRaw / nLen;

    const acx = a.x + a.w / 2;
    const acy = a.y + a.h / 2;
    const bcx = b.x + b.w / 2;
    const bcy = b.y + b.h / 2;
    let baseX;
    let baseY;
    if (antipodal && m === 2) {
      baseX = (ux >= 0 ? 1 : -1) * (Math.max(cW, a.w, b.w) / 2);
      baseY = 0;
    } else if (ringDist === 1) {
      baseX = (acx + bcx) / 2;
      baseY = (acy + bcy) / 2;
    } else {
      baseX = Math.cos(phiMid) * rx;
      baseY = Math.sin(phiMid) * ry;
    }

    const pb = e.label ? pillBoxOf(e.label, { fontSize: 11 }) : { w: 18, h: 18 };
    let push = (ringDist === 1 && !(antipodal && m === 2) ? (e.label ? 24 : 14) : 36) + dupIdx * 28;
    let apexX = baseX + ux * push;
    let apexY = baseY + uy * push;
    let p1 = { x: acx, y: acy };
    let p2 = { x: bcx, y: bcy };
    let c1 = { x: apexX, y: apexY };
    let c2 = { x: apexX, y: apexY };

    for (let step = 0; step < 32; step++) {
      apexX = baseX + ux * push;
      apexY = baseY + uy * push;
      const nearAdjacent = ringDist === 1 && !(antipodal && m === 2);
      p1 = rectRayExit(a, nearAdjacent ? (bcx * 0.55 + apexX * 0.45) : (acx * 0.35 + apexX * 0.65), nearAdjacent ? (bcy * 0.55 + apexY * 0.45) : (acy * 0.35 + apexY * 0.65), 0);
      p2 = rectRayExit(b, nearAdjacent ? (acx * 0.55 + apexX * 0.45) : (bcx * 0.35 + apexX * 0.65), nearAdjacent ? (acy * 0.55 + apexY * 0.45) : (bcy * 0.35 + apexY * 0.65), 2.5);
      const mChordX = (p1.x + p2.x) / 2;
      const mChordY = (p1.y + p2.y) / 2;
      const mCtrlX = (4 * apexX - mChordX) / 3;
      const mCtrlY = (4 * apexY - mChordY) / 3;
      c1 = { x: mCtrlX - (p2.x - p1.x) * 0.26, y: mCtrlY - (p2.y - p1.y) * 0.26 };
      c2 = { x: mCtrlX + (p2.x - p1.x) * 0.26, y: mCtrlY + (p2.y - p1.y) * 0.26 };

      const rect = { x: apexX - pb.w / 2, y: apexY - pb.h / 2, w: pb.w, h: pb.h };
      const q1 = {
        x: 0.422 * p1.x + 0.422 * c1.x + 0.141 * c2.x + 0.016 * p2.x - 4,
        y: 0.422 * p1.y + 0.422 * c1.y + 0.141 * c2.y + 0.016 * p2.y - 4,
        w: 8,
        h: 8,
      };
      const q3 = {
        x: 0.016 * p1.x + 0.141 * c1.x + 0.422 * c2.x + 0.422 * p2.x - 4,
        y: 0.016 * p1.y + 0.141 * c1.y + 0.422 * c2.y + 0.422 * p2.y - 4,
        w: 8,
        h: 8,
      };
      const hitCard = boxes.some(card => (
        boxesOverlap(rect, card, 8, 8)
        || (card.id !== f && card.id !== t && (boxesOverlap(q1, card, 6, 6) || boxesOverlap(q3, card, 6, 6)))
      ));
      const hitPill = placedPills.some(pp => boxesOverlap(rect, pp, 8, 8));
      if (!hitCard && !hitPill) break;
      push += 8;
    }

    routedEdges.push({ e, p1, p2, c1, c2 });
    for (const st of [0.25, 0.5, 0.75]) {
      const omt = 1 - st;
      const sx = omt * omt * omt * p1.x + 3 * omt * omt * st * c1.x + 3 * omt * st * st * c2.x + st * st * st * p2.x;
      const sy = omt * omt * omt * p1.y + 3 * omt * omt * st * c1.y + 3 * omt * st * st * c2.y + st * st * st * p2.y;
      boundPts.push({ x: sx - 2, y: sy - 2 }, { x: sx + 2, y: sy + 2 });
    }
    if (e.label) {
      const cx = Math.round(apexX);
      const cy = Math.round(apexY);
      placedPills.push({ edge: edgeMark(indices, e.from, e.to), label: e.label, cx, cy, x: cx - pb.w / 2, y: cy - pb.h / 2, w: pb.w, h: pb.h, tone: e.tone || 'neutral', step: e.step });
    }
  }

  const xMins = [...boxes.map(b => b.x), ...placedPills.map(p => p.x), ...boundPts.map(pt => pt.x)];
  const xMaxs = [...boxes.map(b => b.x + b.w), ...placedPills.map(p => p.x + p.w), ...boundPts.map(pt => pt.x)];
  const yMins = [...boxes.map(b => b.y), ...placedPills.map(p => p.y), ...boundPts.map(pt => pt.y)];
  const yMaxs = [...boxes.map(b => b.y + b.h), ...placedPills.map(p => p.y + p.h), ...boundPts.map(pt => pt.y)];
  const minX = Math.min(...xMins);
  const maxX = Math.max(...xMaxs);
  const minY = Math.min(...yMins);
  const maxY = Math.max(...yMaxs);
  const padX = 28;
  const padY = 24;
  width = Math.max(420, Math.ceil(maxX - minX + padX * 2));
  height = Math.ceil(maxY - minY + padY * 2);
  const ox = (width - (maxX - minX)) / 2 - minX;
  const oy = padY - minY;

  for (const b of boxes) {
    nodeSvg += renderCardNode(Math.round(b.x + ox), Math.round(b.y + oy), b.w, b.h, b.node, { rx: 9, hasSteps, nodeIndex: indices.get(b.id) });
  }
  const fmt = n => Math.round((n) * 10) / 10;
  for (const item of routedEdges) {
    const { e, p1, p2, c1, c2, isSpokePlaceholder } = item;
    const x1 = fmt(p1.x + ox);
    const y1 = fmt(p1.y + oy);
    const x2 = fmt(p2.x + ox);
    const y2 = fmt(p2.y + oy);
    const d = c1 && c2
      ? `M ${x1} ${y1} C ${fmt(c1.x + ox)} ${fmt(c1.y + oy)}, ${fmt(c2.x + ox)} ${fmt(c2.y + oy)}, ${x2} ${y2}`
      : `M ${x1} ${y1} L ${x2} ${y2}`;
    if (isSpokePlaceholder) {
      edgeLines += `<g${stepAttr(e.step)}><path d="${d}" fill="none" stroke="var(--rule-strong)" stroke-width="1.4"/></g>`;
      continue;
    }
    const color = strokeColorFor(e.tone, 'var(--accent)');
    const marker = markerIdFor(e.tone, 'm-accent');
    const dash = e.dashed ? ' stroke-dasharray="5 3.5"' : '';
    edgeLines += `<g${stepAttr(e.step)}${edgeMark(indices, e.from, e.to)}><path d="${d}" fill="none" stroke="${color}" stroke-width="1.7"${dash} marker-end="url(#${marker})"/></g>`;
  }
  for (const p of placedPills) {
    edgeLabels += renderPillLabel(p.label, Math.round(p.cx + ox), Math.round(p.cy + oy), { tone: p.tone, fontSize: 11, step: p.step, edge: p.edge });
  }

  return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">${sharedMarkers(edgeLines)}${bgSvg}${edgeLines}${nodeSvg}${edgeLabels}</svg>`;
}

const spreadStep = (index, total, stepCount) => Math.min(stepCount, Math.floor((index * stepCount) / Math.max(1, total)) + 1);

function autoDistributeSteps(spec) {
  const stepCount = Array.isArray(spec.steps) ? spec.steps.length : 0;
  if (stepCount < 2) return spec;
  const hasAny = list => Array.isArray(list) && list.some(item => item && typeof item === 'object' && item.step !== undefined && item.step !== null && item.step !== '');
  const edgeSteps = (edges, stepById) => (edges || []).map(e => ({ ...e, step: Math.max(stepById.get(String(e.from ?? '')) || 1, stepById.get(String(e.to ?? '')) || 1) }));

  if (spec.layout === 'flow' && Array.isArray(spec.nodes) && !hasAny(spec.nodes) && !hasAny(spec.edges)) {
    const nodes = spec.nodes.map((n, i) => ({ ...n, step: spreadStep(i, spec.nodes.length, stepCount) }));
    const stepById = new Map(nodes.map((n, i) => [String(n.id ?? i), n.step]));
    return { ...spec, nodes, edges: edgeSteps(spec.edges, stepById) };
  }
  if (spec.layout === 'layers' && Array.isArray(spec.layers) && !hasAny(spec.layers)) {
    return { ...spec, layers: spec.layers.map((l, i) => ({ ...l, step: spreadStep(i, spec.layers.length, stepCount) })) };
  }
  if (spec.layout === 'sequence' && Array.isArray(spec.messages) && !hasAny(spec.messages)) {
    return { ...spec, messages: spec.messages.map((m, i) => ({ ...m, step: spreadStep(i, spec.messages.length, stepCount) })) };
  }
  if (spec.layout === 'slots' && Array.isArray(spec.items) && ![spec.items, spec.cuts, spec.ranges, spec.pointers, spec.links].some(hasAny)) {
    const items = spec.items.map((it, i) => ({
      ...(it && typeof it === 'object' ? it : { label: String(it ?? '') }),
      step: spreadStep(i, spec.items.length, stepCount),
    }));
    return { ...spec, items };
  }
  if (spec.layout === 'concept') {
    const groups = Array.isArray(spec.groups) ? spec.groups : [];
    const flatNodes = Array.isArray(spec.nodes) ? spec.nodes : [];
    const nodesOf = g => (Array.isArray(g.nodes) ? g.nodes : (Array.isArray(g.items) ? g.items : []));
    const allNodes = groups.length ? groups.flatMap(nodesOf) : flatNodes;
    if (allNodes.length && !hasAny(allNodes) && !hasAny(spec.edges)) {
      const stepById = new Map();
      let idx = 0;
      const assignNode = (n, fallbackId) => {
        const step = spreadStep(idx, allNodes.length, stepCount);
        idx++;
        stepById.set(String(n.id ?? fallbackId), step);
        return { ...n, step };
      };
      if (groups.length) {
        const nextGroups = groups.map(g => ({ ...g, nodes: nodesOf(g).map((n, ni) => assignNode(n, `${g.id || 'g'}-${ni}`)) }));
        return { ...spec, groups: nextGroups, edges: edgeSteps(spec.edges, stepById) };
      }
      const nextNodes = flatNodes.map((n, i) => assignNode(n, i));
      return { ...spec, nodes: nextNodes, edges: edgeSteps(spec.edges, stepById) };
    }
  }
  return spec;
}

/**
 * Compile a tutor-written declarative diagram spec into a clean `<svg>` string.
 * The spec is normalized first (aliases, string nodes, label references, a
 * missing layout). Step marks are clamped to the walkthrough's step count and
 * dropped when there is no walkthrough. Returns `null` when nothing drawable remains.
 */
export function compileDiagramSvg(rawSpec, options = {}) {
  return compileDiagram(rawSpec, options)?.svg ?? null;
}

// Keep the validated structure with its output. Walkthrough labels, bookmarks
// and the renderer must all refer to the exact same normalization pass.
export function compileDiagram(rawSpec, options = {}) {
  const normalized = normalizeDiagramSpec(rawSpec);
  if (!normalized) return null;
  if (options.compactPanel) delete normalized.steps;
  const spec = autoDistributeSteps(normalized);
  const stepCount = Array.isArray(spec.steps) ? spec.steps.length : 0;
  const hasSteps = stepCount >= 2;
  const opts = { hasSteps, stepCount, compactPanel: Boolean(options.compactPanel) };
  let svg = null;
  switch (spec.layout) {
    case 'flow': svg = compileFlow(spec, opts); break;
    case 'slots': svg = compileSlots(spec, opts); break;
    case 'sequence': svg = compileSequence(spec, opts); break;
    case 'layers': svg = compileLayers(spec, opts); break;
    case 'concept': svg = compileConcept(spec, opts); break;
    default: svg = compileLesson(spec, stepCount);
  }
  if (!svg) return null;
  if (svg.includes('data-step=') || svg.includes('data-say=')) {
    svg = clampSvgStepMarks(svg, hasSteps ? stepCount : 0);
  }
  // A near-limit diagram should still render without optional interaction hints.
  if (svg.length * 3 > MAX_SVG_BYTES && new TextEncoder().encode(svg).length > MAX_SVG_BYTES) {
    svg = svg.replace(/ data-v[nerw]="[\d.-]+"/g, '');
  }
  return { spec, svg };
}

const STEP_LABEL_KEYS = ['label', 'title', 'name', 'heading', 'head'];
const STEP_SAY_KEYS = ['say', 'text', 'caption', 'desc', 'description', 'content', 'explain', 'explanation', 'narration', 'note', 'body', 'message'];
const STEP_DETAIL_KEYS = ['detail', 'details', 'more', 'extra', 'why'];
// Only strip a separated list prefix. “第五步的误差” is part of the explanation.
const STEP_NUMBER = /^\s*(?:(?:step|步骤)\s*\d{1,2}(?:\s*[:：.、)）-]|\s+)|第\s*[一二三四五六七八九十\d]{1,3}\s*步(?:\s*[:：,，.、]|\s+)|[(（]?\d{1,2}[.)、:：）](?!\d)|[①-⑳])\s*(?=\S)/i;

/**
 * Normalize walkthrough steps from string arrays (`["第一步", "第二步"]`),
 * `[label, say]` pairs, objects with any common caption key, a numbered map or
 * a newline-separated string. Leading "1." / "Step 1:" / "第一步：" numbering is
 * dropped (the reader shows its own), entries without text are skipped and at
 * most 12 steps are kept. Returns null when no step has text.
 */
const MOST_STEPS = 12;
export function normalizeDiagramSteps(rawSteps) {
  let list = rawSteps;
  if (typeof list === 'string') list = list.split(/\r?\n+/);
  else if (list && typeof list === 'object' && !Array.isArray(list)) list = Object.values(list);
  if (!Array.isArray(list)) return null;
  const clip = (value, max) => (value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value);
  const out = [];
  for (const item of list) {
    let label = '';
    let say = '';
    let detail = '';
    if (typeof item === 'string' || typeof item === 'number') say = textOf(item);
    else if (Array.isArray(item)) {
      label = textOf(item[0]);
      say = textOf(item[1]);
    } else if (item && typeof item === 'object') {
      label = pickStr(item, STEP_LABEL_KEYS);
      say = pickStr(item, STEP_SAY_KEYS);
      detail = pickStr(item, STEP_DETAIL_KEYS);
    }
    label = clip(label.replace(STEP_NUMBER, ''), 80);
    say = clip(say.replace(STEP_NUMBER, ''), 400);
    detail = clip(detail, 400);
    if (label && label === say) label = '';
    if (!say && !detail && !label) continue;
    out.push({
      ...(label ? { label } : {}),
      ...(say ? { say } : {}),
      ...(detail ? { detail } : {}),
      ...(!say && !detail && label ? { say: label } : {}),
    });
  }
  // Beyond what anybody clicks through, the rest is told together at the end.
  if (out.length > MOST_STEPS) {
    const rest = out.splice(MOST_STEPS - 1);
    out.push({ ...rest[0], detail: clip(rest.slice(1).map(step => step.say || step.label).join(' '), 1200) });
  }
  return out.length ? out : null;
}
