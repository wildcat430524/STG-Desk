/**
 * Computed diagram kinds.
 *
 * The tutor names a picture and gives the data in a notation it already
 * knows: {"fn":"x^2-2x"}, {"bst":[5,3,8]}, {"molecule":"CCO"}. The kinds here
 * parse, solve, lay out and draw it. Adding a kind means adding one `def(…)`
 * to a family file; nothing else in the pipeline needs to change.
 */
import { Scene, diagramLanguage, isNum, isObj, num, settings, startClock, sub } from './core.js';
import { pretty } from './math.js';
import { pictogramsFor, shapeOf } from './icons.js';
import { kinds as functions } from './functions.js';
import { kinds as stats } from './stats.js';
import { kinds as trees } from './trees.js';
import { kinds as graphs } from './graphs.js';
import { kinds as grids } from './grids.js';
import { kinds as geometry } from './geometry.js';
import { kinds as physics } from './physics.js';
import { kinds as chem } from './chem.js';
import { kinds as bio } from './bio.js';
import { kinds as pictures } from './pictures.js';
import { kinds as language } from './language.js';
import { kinds as music } from './music.js';
import { kinds as time } from './time.js';
import { kinds as quantity } from './quantity.js';
import { kinds as relations } from './relations.js';
import { kinds as algo } from './algo.js';
import { kinds as economy } from './economy.js';
import { kinds as fields } from './fields.js';
import { kinds as solutions } from './solutions.js';
import { kinds as fractions } from './fractions.js';
import { kinds as patterns } from './patterns.js';
import { kinds as nature } from './nature.js';
import { kinds as study } from './study.js';
import { kinds as matter } from './matter.js';
import { kinds as process } from './process.js';
import { kindName } from './titles.js';
import { kinds as studio } from './studio.js';
import { kinds as signals } from './signals.js';
import { kinds as scenes } from './scenes.js';
import { kinds as arrayStories } from './array-stories.js';
import { kinds as constructions } from './constructions.js';
import { kinds as contrasts } from './contrasts.js';

export { setDiagramTranslator } from './core.js';
export { mermaidSpec } from './mermaid.js';
export { attachProbe } from '../visual-probe.js';

const FAMILIES = [
  studio,
  signals,
  scenes,
  arrayStories,
  constructions,
  contrasts,
  functions, stats, trees, graphs, grids, geometry, physics, chem, bio, pictures, language, music, time, quantity,
  relations, algo, economy, fields, solutions, fractions, patterns, nature, study, matter, process
];
const KINDS = new Map();
const NAMES = new Map();
const norm = s => String(s ?? '').trim().toLowerCase().replace(/[\s_\-·./]+/g, '');
for (const family of FAMILIES)
  for (const [id, kind] of Object.entries(family)) {
    KINDS.set(id, kind);
    // One word may serve several kinds ("balance" an equation or a lever): the
    // kind it is the id of goes first, and the data decides between the rest.
    for (const name of new Set(kind.names.map(norm)))
      NAMES.set(name, name === norm(id) ? [id, ...(NAMES.get(name) || [])] : [...(NAMES.get(name) || []), id]);
  }
/** Kinds whose data may be written "k=100, x=0.2 m". */
const SETTINGS = new Set([stats, physics, chem, bio, music, time, algo, economy, fields].flatMap(Object.keys));
export const DIAGRAM_KINDS = Object.freeze([...KINDS.keys()]);
const idsOf = name => NAMES.get(norm(name)) || [];
export const kindOf = name => idsOf(name)[0] || null;

/** Fields that describe the card, never the picture. */
const CARD_FIELDS = new Set([
  'version', 'title', 'summary', 'takeaway', 'alt', 'steps', 'type', 'layout', 'kind', 'name', 'heading', 'caption',
  'topic', 'description', 'desc', 'subtitle', 'explanation', 'explain', 'intro', 'conclusion', 'insight', 'keypoint',
  'remember', 'tip', 'lang', 'theme'
]);
const DATA_FIELDS = [
  'data', 'values', 'value', 'items', 'input', 'content', 'spec', 'args', 'list', 'nodes', 'expr', 'text', 'edges'
];

/** Names that are usually an option of another kind; they only decide when nothing else does. */
const OPTION_WORDS = new Set([
  'angle', 'points', 'states', 'state', 'f', 'y', 'rotate', 'reflect', 'translate', 'circle', 'field', 'balance',
  'slope', 'region', 'range', 'order', 'path', 'mirror', 'force', 'scale', 'time', 'word', 'key', 'signal', 'stack',
  'queue', 'window', 'match', 'base', 'array', 'unit', 'units', 'ratio', 'percent', 'jumps'
]);

/** Every reading of a spec, best first: [{ id, data, key, weak }]; `weak` names are more often an option than a picture. */
const fieldsOf = spec => Object.keys(spec).filter(k =>
  !CARD_FIELDS.has(k.toLowerCase()) && spec[k] !== null && spec[k] !== undefined && spec[k] !== false);
export function readings(spec) {
  if (!isObj(spec)) return [];
  const out = [],
    // `from` is the field the data stands in; none when all fields together are the data.
    push = (id, data, key, from) => {
    if (!out.some(r => r.id === id && r.from === from))
      out.push({ id, data, key, from, weak: OPTION_WORDS.has(norm(key)) });
  };
  const fields = fieldsOf(spec);
  // A single unambiguous kind needs no ranking or alias arbitration.
  if (fields.length === 1 && !spec.type && !spec.layout && !spec.kind) {
    const k = fields[0], ids = idsOf(k);
    if (ids.length === 1) {
      push(ids[0], spec[k], k, k);
      return out;
    }
  }
  for (const field of ['type', 'layout', 'kind'])
    for (const id of typeof spec[field] === 'string' ? idsOf(spec[field]) : []) {
      const own = fields.find(k => idsOf(k).includes(id)),
        data = DATA_FIELDS.find(k => k !== own && spec[k] !== undefined);
      if (own !== undefined) push(id, spec[own], own, own);
      if (data !== undefined) push(id, spec[data], spec[field], data);
      // All fields together are another reading only when there is more than the one just tried.
      if (own === undefined && fields.length > (data === undefined ? 0 : 1)) push(id, Object.fromEntries(fields.map(k => [k, spec[k]])), spec[field]);
    }
  const named = fields.flatMap((k, i) => idsOf(k).map((id, j) => ({
    id, k, rank: (OPTION_WORDS.has(norm(k)) ? 100 : 0) + (norm(id) === norm(k) ? 0 : 20) + i + j * 40
  })));
  for (const { id, k } of named.sort((a, b) => a.rank - b.rank)) push(id, spec[k], k, k);
  return out.slice(0, 6);
}
/** Which kind a spec asks for, with its data, or null. */
export const findKind = spec => readings(spec)[0] || null;

/** Lesson-sized data only: pictures with thousands of values cannot be read anyway. */
function lessonSized(value, depth = 0, room = { left: 6_000 }) {
  if (--room.left < 0 || depth > 24) return false;
  if (typeof value === 'string') return value.length <= 4_000;
  if (typeof value === 'number') return Math.abs(value) < 1e100;
  return !value || typeof value !== 'object' || Object.values(value).every(part => lessonSized(part, depth + 1, room));
}

/* A wrong picture teaches worse than none. Many kinds have a standard figure to fall back on, so two checks make sure that numbers the
   tutor gave are really in the picture: a field nobody read, or a figure that stays the standard one whatever the numbers are, rejects it. */
const hasNumber = v => (typeof v === 'number' ? true
  : typeof v === 'string' ? /\d/.test(v)
  : isObj(v) || Array.isArray(v) ? Object.values(v).some(hasNumber)
  : false);
const shifted = v => (typeof v === 'number' ? v * 1.37 + 1
  : typeof v === 'string' ? v.replace(/\d/, c => (Number(c) + 3) % 10)
  : Array.isArray(v) ? v.map(shifted)
  : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, e]) => [k, shifted(e)]))
  : v);
const watch = (d, seen) =>
  new Proxy(d, { get: (t, k) => { if (typeof k === 'string' && Object.hasOwn(t, k)) seen.add(k); return t[k]; } });
/** Notes the fields read by their name; going through all of them (Object.entries) asks for each one's descriptor first. */
const asking = (d, names) => {
  let listed;
  return new Proxy(d, {
    getOwnPropertyDescriptor: (t, k) => Reflect.getOwnPropertyDescriptor(t, listed = k),
    get: (t, k) => {
      if (k !== listed && typeof k === 'string' && Object.hasOwn(t, k)) names.add(k);
      listed = null;
      return t[k];
    }
  });
};
const standard = new Map(), GARBAGE = /NaN|undefined|Infinity/;

function drawOnce(id, data, spec, key) {
  const S = new Scene();
  if (KINDS.get(id).draw(data, spec, S, key) === false) return null;
  const svg = S.render();
  // A failed sum shows as NaN. A lesson about `undefined` may write the word, but never inside a shape.
  if (!svg || (GARBAGE.test(svg) && (GARBAGE.test(svg.replace(/>[^<]*</g, '><')) || !GARBAGE.test(JSON.stringify([data, spec])))))
    return null;
  return { kind: id, svg, steps: S.steps.slice(0, 12), called: S.called, subject: S.subject, scene: S };
}
function drawChecked(id, data, spec, key, seen = new Set()) {
  const made = drawOnce(id, isObj(data) ? watch(data, seen) : data, spec, key);
  if (!made || data === true || !hasNumber(data)) return made;
  if (isObj(data)
      && Object.keys(data).some(k => !seen.has(k) && !CARD_FIELDS.has(k.toLowerCase()) && hasNumber(data[k])))
    return null;
  const at = `${diagramLanguage()} ${id} ${key}`;
  if (!standard.has(at)) {
    let plain = null;
    try { plain = drawOnce(id, true, {}, key); } catch { /* this kind has no standard figure */ }
    if (standard.size >= 640) standard.delete(standard.keys().next().value);
    standard.set(at, plain?.svg ?? null);
  }
  if (made.svg !== standard.get(at)) return made;
  let other = null;
  try { other = drawOnce(id, shifted(data), spec, key); } catch { return made; }
  return other?.svg === made.svg ? null : made;
}

/** {"type":"softmax","cat":3.2,"dog":1.3,"temperature":2}: what the kind reads as a setting is not part of its data. */
function drawFlat(id, data, spec, key, seen) {
  const asked = new Set(), n = Object.keys(data).length;
  let all = null;
  try { all = drawOnce(id, asking(data, asked), asking(spec, asked), key); } catch { /* only to learn what it asks for */ }
  // Failing that, the values that look alike are the data: numbers beside one word, lists of numbers beside a list of names.
  const parts = Object.entries(data), alike = {};
  for (const part of parts) (alike[typeKey(part[1])] ||= []).push(part);
  const main = Object.values(alike).sort((a, b) => b.length - a.length)[0] || [];
  for (const own of [parts.filter(([k]) => !asked.has(k)), all ? [] : main]) {
    if (!own.length || own.length === n || (all && own.length * 2 < n)) continue;
    try {
      const made = drawChecked(id, Object.fromEntries(own), spec, key);
      if (made) { own.forEach(([k]) => seen.add(k)); return made; }
    } catch { /* the kind wants its settings among the data */ }
  }
  return drawChecked(id, data, spec, key, seen);
}
const typeKey = v => (Array.isArray(v) ? `[${v.length ? typeKey(v[0]) : ''}` : isNum(num(v)) ? 'number' : typeof v);

const brief = v => { const s = String(v).replace(/\s+/g, ' ').trim(); return [...s].length > 26 ? '' : s; };
const FORMULAS = new Set([
  'fn', 'equation', 'region', 'derivative', 'integral', 'tangent', 'parabola', 'polar', 'parametric', 'taylor',
  'newton', 'riemann', 'descent', 'slopefield', 'solve', 'interval', 'limit', 'factoring'
]);
/** Typed data as it is read: x^2 as x², H2O as H₂O. */
const readable = (id, v) => (FORMULAS.has(id) ? String(v).split(/\s*;\s*/).map(pretty).join('; ')
  : id === 'balance'
  ? String(v).replace(/[A-Za-z)]\d+/g, sub).replace(/\s*(?:-+>|=+>?|→)\s*/g, ' → ').replace(/\s*\+\s*/g, ' + ')
  : v);
/** A heading for a picture without one: what it is and, when that is short, what it shows. */
function titleOf(id, data, called) {
  if (called && (id === 'sort' || id === 'heap')) return called;
  // The learner can change this angle. Only the live reading is a value.
  if (id === 'sinecircle' || id === 'unitcircle') return kindName(id, KINDS.get(id).names, diagramLanguage());
  const parts = isObj(data) ? data.nodes || data.actors || data.timeline : Array.isArray(data) ? data : null,
    plain = parts?.every?.(v => typeof v !== 'object'),
    name = q => (isObj(q) ? q.label ?? q.name ?? q.id ?? '' : Array.isArray(q) ? '' : q),
    shown = called !== undefined ? brief(called)
      : typeof data === 'string' || typeof data === 'number' ? brief(readable(id, data))
      : plain && !isObj(data) && parts.length < 10
      ? brief(FORMULAS.has(id) ? parts.map(q => readable(id, q)).join(', ') : parts.join(' '))
      : isObj(data) && Array.isArray(parts) && parts.length > 1 && name(parts[0])
      ? brief(`${name(parts[0])} → ${name(parts.at(-1))}`)
      : isObj(data) && !parts && Object.keys(data).length < 6
        && Object.keys(data).every(k => /[\u2e80-\u9fff]/.test(k))
      ? brief(Object.keys(data).join(' '))
      : '';
  return kindName(id, KINDS.get(id)?.names || [], diagramLanguage()) + (shown ? ` · ${shown}` : '');
}
/** Drawings for words outside a picture, such as the headings of a table: [body, lines, solid parts] each, or null. */
export const pictogramPaths = labels => pictogramsFor(labels)?.map(name => (name ? shapeOf(name) : null)) ?? null;

/**
 * Compile a spec to { kind, svg, steps, title } or null when it is not one of ours. Where it can be read
 * in several ways, the reading wins that uses everything the tutor wrote.
 */
export function compileKind(spec, { maxBytes = 20_000, debug = false, still = false } = {}) {
  if (!lessonSized(spec)) return null;
  let failure = null, best = null;
  startClock();
  const candidates = readings(spec);
  for (const hit of candidates) {
    // If the main problem is invalid, its angle, length or time is not
    // an alternative lesson. Ambiguous names still try their other readings.
    if (hit.weak && !candidates[0].weak && hit.from !== candidates[0].from) continue;
    const set = typeof hit.data === 'string' && SETTINGS.has(hit.id) ? settings(hit.data) : null;
    for (const data of set ? [set, hit.data] : [hit.data])
      try {
        const read = new Set([hit.from]);
        const made = (hit.from ? drawChecked : drawFlat)(
          hit.id, data, watch(spec, read), hit.key, hit.from ? undefined : read
        );
        if (!made || made.svg.length > maxBytes) continue;
        const left = fieldsOf(spec).filter(k => !read.has(k)).length;
        if (!best || left < best.left) best = { made, left, hit };
        if (!left) break;
      } catch (error) { failure ||= error; }
    if (best?.left === 0) break;
  }
  if (best) {
    const { called, subject, scene, ...made } = best.made;
    // Recall panels have no step controls. Flatten one real frame so
    // mutually exclusive overlays are never superimposed or exposed early.
    if (still && made.steps.length) {
      made.svg = scene.render({ page: scene.recall ? 1 : made.steps.length });
      made.steps = [];
    }
    const title = subject ? kindName(subject, KINDS.get(subject).names, diagramLanguage())
      : titleOf(made.kind, best.hit.data, called);
    return { ...made, title };
  }
  if (failure && debug) throw failure;
  return null;
}
