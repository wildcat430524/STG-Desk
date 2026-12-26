/** A small vocabulary for subjects without a named diagram. Only geometry,
 * fixed theme inks and local symbols. Never interpret a path, CSS or code. */
import { C, TONES, facts, isNum, measure, measureTextWidth, range, sum, toneAt, tr } from './core.js';
import { PICTOGRAMS, pictogramOf } from './icons.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const { info: I, accent: A, teal: T } = TONES;
const word = (s, n = 40) => typeof s === 'string' && s.trim().length > 0 && s.length <= n && !/[\u0000-\u001f]/.test(s);
const coord = n => isNum(n) && Math.abs(n) <= 1000;
const point = p => Array.isArray(p) && p.length === 2 && p.every(coord);
const symbol = s => word(s, 48) && (PICTOGRAMS.includes(s) ? s : pictogramOf(s));
const argCount = new Map(Object.entries({ dot: 2, note: 2, text: 2, icon: 3, circle: 3, box: 4, oval: 4,
  line: 4, dash: 4, arrow: 4, dim: 4, curve: 8 }));

def('scene plate 组合示意图 自由图解', (d, o, S) => {
  if (!Array.isArray(d) || d.length < 1 || d.length > 48) return false;
  let step = 0, drawn = 0, visible = 0;
  for (const entry of d) {
    if (!Array.isArray(entry) || !word(entry[0], 24)) return false;
    const [code, ...args] = entry, [op, ink, ...tail] = code.toLowerCase().split(':');
    if (tail.length || (ink !== undefined && !Object.hasOwn(TONES, ink))) return false;
    const t = TONES[ink] || I;
    if (op === 'step') {
      if (ink || !word(args[0]) || args.length > 2 || (args.length === 2 && !word(args[1], 180))
        || (step && !drawn) || step >= 12) return false;
      step = S.step(args[0], args[1] || args[0]);
      drawn = 0;
      continue;
    }
    if (op === 'poly' || op === 'linepath') {
      if (args.length > 2 || !Array.isArray(args[0]) || !args[0].every(point) || args[0].length > 40 ||
          args[0].length < (op === 'poly' ? 3 : 2) || (args.length > 1 && !word(args[1]))) return false;
      const pts = args[0], centre = k => sum(pts.map(p => p[k])) / pts.length;
      S.on(step, () => {
        if (op === 'poly') S.poly(pts, { s: t.line, f: t.soft, w: 1.8 });
        else S.line(pts, { s: t.line, w: 2.2 });
        if (args[1]) S.label(centre(0), centre(1), args[1], { f: t.text, b: 650 });
      });
    } else {
      const n = argCount.get(op);
      if (!n || (args.length !== n && args.length !== n + 1) || !args.slice(0, n).every(coord)) return false;
      const [x, y, a, b] = args, name = args[n];
      if (args.length > n && !word(name, 56)) return false;
      if ((op === 'text' || op === 'note' || op === 'dim') && !name) return false;
      if (op === 'icon' && (!(a >= 10 && a <= 200) || !symbol(name))) return false;
      if ((op === 'circle' || op === 'oval' || op === 'box') && (!(a > 0 && a <= 700) || (n === 4 && !(b > 0 && b <= 700)))) return false;
      if (['line', 'dash', 'arrow', 'dim'].includes(op) && x === a && y === b) return false;
      const look = { s: t.line, f: t.soft, w: 1.8 }, label = { f: t.text, b: 650 };
      S.on(step, () => {
        if (op === 'icon') S.icon(symbol(name), x, y, a, t);
        else if (op === 'text') S.text(x, y, name, { ...label, f: ink ? t.text : C.head, z: 14, h: 1 });
        else if (op === 'note' || op === 'dot') {
          S.dot(x, y, { f: t.line });
          if (name) S.label(x, y, name, label);
        } else if (op === 'dim') measure(S, x, y, a, b, name, { s: t.line, f: t.text, off: 0 });
        else if (op === 'curve') {
          const at = S.curve(...range(4, i => args.slice(i * 2, i * 2 + 2)), { s: t.line, w: 2.1, e: 8 });
          if (name) S.label(...at(0.5), name, { ...label, p: 'n' });
        } else if (op === 'line' || op === 'dash' || op === 'arrow') {
          S.line([[x, y], [a, b]], { s: t.line, w: 2, e: op === 'arrow', d: op === 'dash' });
          if (name) S.label((x + a) / 2, (y + b) / 2, name, { ...label, p: Math.abs(a - x) > Math.abs(b - y) ? 'n' : 'e' });
        } else {
          // All objects use centre coordinates.
          const w = op === 'box' ? a : 2 * a, h = op === 'circle' ? 2 * a : op === 'oval' ? 2 * b : b;
          if (op === 'circle') S.circle(x, y, a, look);
          if (op === 'oval') S.ellipse(x, y, a, b, look);
          if (op === 'box') S.rect(x - w / 2, y - h / 2, w, h, { ...look, r: Math.min(6, h / 4) });
          if (name && measureTextWidth(name, 13) <= w - 10 && h >= 19) S.text(x, y, name, label);
          else if (name) S.label(x, y, name, { ...label, g: Math.min(w, h) / 2 + 6, p: w > h ? 'n' : 'e' });
          S.block(x - w / 2, y - h / 2, x + w / 2, y + h / 2);
        }
      });
    }
    drawn++;
    visible++;
  }
  if (!visible || !drawn || step === 1 || (step && o.steps !== undefined)) return false;
  S.flush();
  return S.box[2] - S.box[0] <= 1200 && S.box[3] - S.box[1] <= 1200;
});

// Phrase alignment is given, never guessed from the target language.
// A permutation maps target order to the corresponding source phrases.
def('alignment wordorder phrasealignment 语序对照 短语对齐', (d, o, S) => {
  if (!Array.isArray(d) || d.length < 2 || d.length > 8 ||
      d.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(s => word(s, 28)))) return false;
  const order = o.order ?? range(d.length);
  if (!Array.isArray(order) || order.length !== d.length || new Set(order).size !== d.length ||
      order.some(i => !Number.isInteger(i) || i < 0 || i >= d.length)) return false;
  const widths = d.map(pair => Math.max(44, ...pair.map(v => measureTextWidth(v, 14) + 18)));
  if (sum(widths) > 820) return false;
  const gap = 8;
  function line(indices, k, y) {
    let x = 0;
    const anchors = [];
    indices.forEach(i => {
      const w = widths[i], t = toneAt(i), centre = x + w / 2;
      S.text(centre, y, d[i][k], { z: 14, b: 650, f: t.text });
      S.line([[x + 3, y + (k ? -15 : 15)], [x + w - 3, y + (k ? -15 : 15)]], { s: t.line, w: 2.6 });
      anchors[i] = centre;
      x += w + gap;
    });
    return anchors;
  }
  const a = line(range(d.length), 0, 0), b = line(order, 1, 120);
  const moved = order.filter((v, i) => v !== i);
  d.forEach((pair, i) => {
    const t = toneAt(i), changed = moved.includes(i);
    S.curve([a[i], 15], [a[i], 63], [b[i], 57], [b[i], 105], { s: t.line, w: changed ? 2.8 : 1.6, d: !changed, o: changed ? 1 : 0.7 });
  });
  if (moved.length) facts(S, [tr('实线连起换了位置的短语。', 'Solid lines follow the phrases that moved.')]);
  return true;
});

// Compute a word or character diff, then draw a line only through the edit.
function units(text) {
  if (Array.isArray(text)) return text;
  if (!word(text, 120)) return [];
  return text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{Letter}\d]+(?:['’][\p{Letter}]+)?|[^\s]/gu) || [];
}
def('revision textdiff wordingdiff 句子修改 改写对照 文本差异', (d, o, S) => {
  if (!Array.isArray(d) || d.length !== 2) return false;
  const [a, b] = d.map(units);
  if (![a, b].every(v => v.length > 0 && v.length <= 32 && v.every(s => word(s, 22)))) return false;
  const steps = range(a.length + 1, () => new Uint8Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    steps[i][j] = a[i] === b[j] ? steps[i + 1][j + 1] + 1 : Math.max(steps[i + 1][j], steps[i][j + 1]);
  const same = [new Set(), new Set()];
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) { same[0].add(i++); same[1].add(j++); }
    else if (steps[i + 1][j] >= steps[i][j + 1]) i++;
    else j++;
  }
  if (same[0].size === a.length && same[1].size === b.length) return false;
  let y = 0;
  [a, b].forEach((tokens, k) => {
    const t = k ? T : A;
    S.text(-16, y, k ? tr('改后', 'After') : tr('原句', 'Before'), { a: 'r', b: 650, f: t.text });
    let w = 0, offset = 0, runs = [];
    const flush = () => {
      S.text(0, y, runs, { a: 'l', z: 16 });
      y += 32;
      runs = [];
      w = 0;
    };
    tokens.forEach((s, i) => {
      const pos = typeof d[k] === 'string' ? d[k].indexOf(s, offset) : offset + 1;
      const size = measureTextWidth(s, 16) + (pos > offset ? 6 : 0);
      if (w && w + size > 425 && !/^[，。！？,.;?!]/.test(s)) flush();
      if (runs.length && pos > offset) runs.push([' ']);
      runs.push([s, same[k].has(i) ? {} : { f: t.text, b: 700, u: k ? 'underline' : 'line-through' }]);
      offset = pos + s.length;
      w += size;
    });
    flush();
    y += 18;
  });
  return true;
});

def('rhyme rhymescheme 韵脚 押韵方式 韵式', (d, o, S) => {
  if (!Array.isArray(d) || d.length < 2 || d.length > 10 ||
      d.some(q => !Array.isArray(q) || q.length < 2 || q.length > 3 || !word(q[0], 40) || !word(q[1], 9) ||
        q.length === 3 && !word(q[2], 6))) return false;
  const groups = [...new Set(d.map(q => q[2]).filter(Boolean))];
  if (groups.length > 6) return false;
  const w = Math.max(...d.map(q => measureTextWidth(q[0], 15))) + 15, end = Math.max(...d.map(q => measureTextWidth(q[1], 15))) + 19;
  d.forEach(([body, tail, group], i) => {
    const t = group ? toneAt(groups.indexOf(group)) : I, y = 39 * i, x = w + end / 2;
    S.text(w - 12, y, body, { a: 'r', z: 15 });
    S.rect(w, y - 14, end, 28, { r: 4, f: t.soft });
    S.text(x, y, tail, { z: 15, b: 700, f: t.text });
    if (!group) return;
    const pos = w + end + 36 + groups.indexOf(group) * 32;
    S.line([[w + end + 5, y], [pos - 10, y]], { s: t.line, d: '2 3', w: 1 });
    S.text(pos, y, group, { b: 700, f: t.text, h: 1 });
    const next = d.findIndex((row, j) => j > i && row[2] === group);
    if (next >= 0) S.line([[pos, y + 12], [pos, 39 * next - 12]], { s: t.line, w: 1.8 });
  });
  return true;
});

def('storyboard shotlist 分镜 镜头表 分镜图', (d, o, S) => {
  if (!Array.isArray(d) || d.length < 2 || d.length > 8 ||
    d.some(s => !Array.isArray(s) || s.length !== 3 || !word(s[0], 34) || !isNum(s[1]) || s[1] <= 0 || s[1] > 3600 || !symbol(s[2]))) return false;
  const cols = d.length < 4 ? d.length : d.length % 3 === 0 ? 3 : 4, w = 134, H = 161, total = sum(d.map(s => s[1]));
  const W = w * cols - 12, bottom = Math.ceil(d.length / cols) * H, xs = [];
  let at = 0;
  d.forEach(([caption, time, icon], i) => {
    const x = i % cols * w, y = Math.floor(i / cols) * H, t = toneAt(i), cx = x + (w - 12) / 2;
    S.rect(x, y, w - 12, 76, { f: t.soft, s: t.line, w: 1.4, r: 4 });
    S.icon(symbol(icon), cx, y + 38, 49, t);
    S.para(cx, y + 100, caption, w - 13, { n: 2, b: 650 });
    S.text(cx, y + 130, `${+at.toFixed(2)} – ${+(at + time).toFixed(2)} s`, { z: 12, f: t.text });
    const width = W * time / total, start = W * at / total;
    S.rect(start, bottom, width, 13, { f: t.line, s: C.sheet, w: 1 });
    xs.push([start + width / 2, bottom + 6.5, `${i + 1}  ·  ${caption}  ·  ${time} s`]);
    at += time;
  });
  S.probe(tr('按镜头看', 'Shot'), xs);
  facts(S, [[tr('总时长', 'Duration'), `${+at.toFixed(2)} s`]]);
  return true;
});
