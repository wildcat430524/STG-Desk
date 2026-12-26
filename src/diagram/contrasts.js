/** Quantities with a relationship: movement, rank, shares and uncertainty. */
import { C, P, TONES, clamp, facts, fmt, isNum, isObj, legend, measureTextWidth, num, range, str, sum, ticks, toneAt, tr } from './core.js';
import { mean, quantile } from './math.js';
import { frame } from './plane.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const { accent: A, info: I, teal: T } = TONES;
const pct = value => `${fmt(value * 100, 1)}%`;
const shift = v => (v > 0 ? '+' : '') + fmt(v);
const room = (v, z = 13) => measureTextWidth(String(v), z) * 1.05;
const caption = v => typeof v === 'string' && v.trim() && v.length <= 48 ? v.trim() : '';
const finite = v => isNum(v) && Math.abs(v) < 1e12;
// Avoid accepting a partially numeric text label as a measurement.
const number = v => finite(v) ? v : typeof v === 'string' && /^[-−+]?(?:\d+\.?\d*|\.\d+)%?$/.test(v.trim()) ? num(v) : null;
const labels = (o, fallback) => {
  const names = o.labels ?? o.columns;
  if (names === undefined) return fallback;
  if (!Array.isArray(names) || names.length !== fallback.length || names.some(s => !caption(s))) return null;
  return names;
};
function table(data, min, max = min, n = 8) {
  const rows = isObj(data) ? Object.entries(data).map(([name, v]) => [name, ...[].concat(v)]) : data;
  if (!Array.isArray(rows) || !rows.length || rows.length > n || !Array.isArray(rows[0])) return null;
  const cols = rows[0].length - 1;
  if (cols < min || cols > max || rows.some(v => !Array.isArray(v) || v.length !== cols + 1 || !caption(v[0]))) return null;
  const out = rows.map(([name, ...values]) => ({ name, v: values.map(number) }));
  return out.every(r => r.v.every(finite)) ? out : null;
}
function scale(values, width, zero = false) {
  const a = Math.min(...values, zero ? 0 : Infinity), b = Math.max(...values, zero ? 0 : -Infinity);
  const pad = a === b ? Math.max(1, Math.abs(a) * 0.1) : 0;
  const lo = a - pad, hi = b + pad;
  return v => (v - lo) / (hi - lo) * width;
}
// Labels move along one rail. The dot itself never moves off its true value.
function spread(positions, gap, h) {
  const order = positions.map((y, i) => ({ i, y })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < order.length; i++) order[i].y = Math.max(order[i].y, order[i - 1].y + gap);
  order.at(-1).y = Math.min(order.at(-1).y, h);
  for (let i = order.length - 2; i >= 0; i--) order[i].y = Math.min(order[i].y, order[i + 1].y - gap);
  return order.sort((a, b) => a.i - b.i).map(p => p.y);
}

def('slopechart slopegraph 斜率图 变化斜线图', (d, o, S) => {
  const rows = table(d, 2), names = labels(o, [tr('之前', 'Before'), tr('之后', 'After')]);
  if (!rows || !names || rows.length < 2) return false;
  const h = Math.max(136, rows.length * 26), w = 212;
  const y = scale(rows.flatMap(r => r.v), h), Y = v => h - y(v);
  const lanes = names.map((_, k) => spread(rows.map(r => Y(r.v[k])), 23, h));
  names.forEach((name, k) => {
    const x = k * w;
    S.line([[x, -10], [x, h + 10]], { s: C.rule2 });
    S.para(x, -36, name, 190, { z: 14, b: 650, n: 2 });
  });
  rows.forEach(({ name, v }, i) => {
    const diff = v[1] - v[0], t = toneAt(i), left = Y(v[0]), right = Y(v[1]);
    S.line([[0, left], [w, right]], { s: t.line, w: 2.4, d: diff ? 0 : '4 4' });
    v.forEach((q, k) => {
      const dir = k ? 1 : -1, x = k * w, y = lanes[k][i];
      if (Math.abs(Y(q) - y) > 1) S.line([[x, Y(q)], [x + dir * 12, y]], { s: t.line, w: 1 });
      S.dot(x, Y(q), { f: t.line, r: 4.8, open: !k });
      S.text(x + dir * 17, y, k ? `${fmt(q)}  ${name}` : `${name}  ${fmt(q)}`, { b: 650, f: t.text, a: k ? 'l' : 'r' });
    });
  });
  const biggest = rows.reduce((a, b) => Math.abs(b.v[1] - b.v[0]) > Math.abs(a.v[1] - a.v[0]) ? b : a);
  facts(S, [[tr('变化幅度最大', 'Largest change'), `${biggest.name}  ${shift(biggest.v[1] - biggest.v[0])}${str(o.unit)}`]]);
  return true;
});

def('dumbbell pairedpoints 哑铃图 前后对照 点差图', (d, o, S) => {
  const rows = table(d, 2), names = labels(o, [tr('之前', 'Before'), tr('之后', 'After')]);
  if (!rows || !names) return false;
  const X = scale(rows.flatMap(r => r.v), 276), h = 45;
  S.dot(0, -38, { f: I.line, open: true });
  S.text(11, -38, names[0], { a: 'l', f: I.text, b: 650 });
  const x2 = Math.max(118, room(names[0]) + 36);
  S.dot(x2, -38, { f: A.line });
  S.text(x2 + 11, -38, names[1], { a: 'l', f: A.text, b: 650 });
  S.text(352, -38, tr('变化', 'Change'), { a: 'r', b: 600, f: C.ink2 });
  rows.forEach(({ name, v: [a, b] }, i) => {
    const y = i * h, x = X(a), end = X(b);
    S.text(-18, y, name, { a: 'r', b: 600 });
    S.path(`M0 ${y}h276`, { s: C.rule, w: 1, l: 'back' });
    S.line([[x, y], [end, y]], { s: T.line, w: 3 });
    S.dot(x, y, { r: 5, f: I.line, open: true });
    S.dot(end, y, { r: Math.abs(end - x) < 10 ? 3 : 5, f: A.line });
    S.text(x, y - 14, fmt(a), { f: I.text, b: 600 });
    S.text(end, y + 14, fmt(b), { f: A.text, b: 650 });
    S.text(352, y, shift(b - a), { a: 'r', b: 700 });
  });
  if (o.unit) facts(S, [[tr('单位', 'Unit'), str(o.unit)]]);
  return true;
});

def('bump bumpchart rankchart 排名变化 名次图 排名图', (d, o, S) => {
  // Input is the actual rank, so last place cannot be mistaken for first.
  const rows = table(d, 2, 7, 7);
  if (!rows || rows.length < 2) return false;
  const n = rows.length, m = rows[0].v.length, head = labels(o, range(m, i => String(i + 1)));
  if (!head || rows.some(r => r.v.some(x => !Number.isInteger(x) || x < 1 || x > n)) ||
      head.some((_, j) => new Set(rows.map(r => r.v[j])).size !== n)) return false;
  const dx = clamp(320 / (m - 1), 58, 126), dy = 38;
  head.forEach((label, j) => {
    S.para(j * dx, -35, label, dx - 5, { b: 600, n: 2 });
    S.path(`M${P(j * dx, -13)}v${(n - 1) * dy + 26}`, { s: C.rule, w: 1, l: 'back' });
  });
  rows.forEach(({ name, v }, i) => {
    const t = toneAt(i), Y = k => (k - 1) * dy;
    S.text(-17, Y(v[0]), name, { b: 650, a: 'r', f: t.text });
    S.text((m - 1) * dx + 17, Y(v.at(-1)), name, { b: 650, a: 'l', f: t.text });
    v.forEach((k, j) => {
      const x = j * dx, y = Y(k);
      if (j) S.path(`M${P(x - dx, Y(v[j - 1]))}C${P(x - dx / 2, Y(v[j - 1]), x - dx / 2, y, x, y)}`, { s: t.line, w: 3, l: 'back' });
      S.circle(x, y, 10.5, { f: C.sheet, s: t.line, w: 2 });
      S.text(x, y, k, { z: 12, f: t.text, b: 700 });
    });
  });
  return true;
});

def('forestplot rangeplot intervalplot 区间对照 森林图 误差棒', (d, o, S) => {
  const rows = table(d, 3), base = number(o.base ?? 0);
  if (!rows || !finite(base) || rows.some(({ v: [a, x, b] }) => a > x || b < x)) return false;
  const X = scale([base, ...rows.flatMap(r => r.v)], 252), row = 38;
  S.line([[X(base), -14], [X(base), row * rows.length - 18]], { s: C.ink3, d: '4 4', w: 1.3 });
  S.text(X(base), -28, fmt(base), { b: 600, f: C.ink2 });
  rows.forEach(({ name, v: [a, x, b] }, i) => {
    const y = i * row, t = a <= base && b >= base ? I : A;
    S.text(-16, y, name, { a: 'r', b: 600 });
    S.path(`M${P(X(a), y - 6)}v12m0 -6H${P(X(b))}v-6v12`, { s: t.line, w: 2 });
    S.rect(X(x) - 5, y - 5, 10, 10, { f: t.line, s: C.sheet, w: 1 });
    S.text(270, y, [[fmt(x), { b: 700, f: t.text }], [`  [${fmt(a)}, ${fmt(b)}]`, { f: C.ink2 }]], { a: 'l' });
  });
  facts(S, [[tr('虚线', 'Reference'), fmt(base)], [tr('方点', 'Square'), tr('估计值', 'estimate')], [tr('横线', 'Line'), tr('给定区间', 'supplied interval')]]);
  return true;
});

def('tornado 敏感性分析 龙卷风图', (d, o, S) => {
  const rows = table(d, 2), base = number(o.base ?? 0);
  if (!rows || !finite(base) || rows.some(({ v: [l, r] }) => l > base || base > r)) return false;
  rows.sort((a, b) => (b.v[1] - b.v[0]) - (a.v[1] - a.v[0]));
  const extent = Math.max(...rows.flatMap(r => r.v.map(q => Math.abs(q - base))));
  if (!extent) return false;
  const X = v => (v - base) * 148 / extent;
  S.text(0, -30, `${tr('基准', 'Baseline')}  ${fmt(base)}`, { b: 650 });
  S.line([[0, -14], [0, rows.length * 34 - 20]], { s: C.head, w: 1.2 });
  rows.forEach(({ name, v: [l, r] }, i) => {
    const y = i * 34;
    S.text(-207, y, name, { a: 'r', b: 600 });
    S.rect(X(l), y - 9, -X(l), 18, { f: I.line });
    S.rect(0, y - 9, X(r), 18, { f: A.line });
    S.text(X(l) - 7, y, fmt(l), { a: 'r', b: 600, f: I.text });
    S.text(X(r) + 7, y, fmt(r), { a: 'l', b: 600, f: A.text });
  });
  return true;
});

// Same categories, three different questions. Absolute height, a common
// denominator, and relative area each encode a different fact.
function composition(d, o, S, kind) {
  const rows = table(d, 2, 5, 7);
  if (!rows || rows.some(r => r.v.some(x => x < 0) || !sum(r.v))) return false;
  const keys = labels(o, rows[0].v.map((_, j) => 'ABCDE'[j]));
  if (!keys) return false;
  const totals = rows.map(r => sum(r.v)), total = sum(totals), W = 392, H = 174;
  const mosaic = kind === 'mosaic', norm = kind !== 'stacked';
  if (mosaic && rows.length < 2) return false;
  let x = 0;
  rows.forEach(({ name, v }, i) => {
    const w = W * (mosaic ? totals[i] / total : 1 / rows.length), gap = mosaic ? 1 : Math.min(18, w / 4);
    const height = norm ? H : H * totals[i] / Math.max(...totals);
    let y = H;
    v.forEach((value, j) => {
      const t = toneAt(j), h = height * value / totals[i], label = norm ? pct(value / totals[i]) : fmt(value);
      if (h < 0.01) return;
      y -= h;
      S.rect(x + gap / 2, y, Math.max(0, w - gap), h, { f: t.soft, s: t.line, w: 1.3 });
      if (h >= 19 && w - gap > room(label) + 5) S.text(x + w / 2, y + h / 2, label, { b: 650, f: t.text });
    });
    if (w > room(fmt(totals[i])) + 3) S.text(x + w / 2, H - height - 14, fmt(totals[i]), { b: 650, f: C.head });
    if (w > 25) S.para(x + w / 2, H + 23, name, w - 5, { z: 12.5, b: 600, n: 2 });
    x += w;
  });
  legend(S, W / 2, H + 60, keys.map((k, j) => [k, toneAt(j)]), { max: W });
  if (mosaic) {
    if (totals.some(v => W * v / total < 26)) return false;
    facts(S, [tr('宽看组的大小，高看组内占比', 'Width shows group size. Height shows each share.')]);
  }
  return true;
}
def('stacked stackedbars 堆叠柱状图 堆叠柱', (d, o, S) => composition(d, o, S, 'stacked'));
def('shares percentstacked 百分比堆积图 百分比堆叠图', (d, o, S) => composition(d, o, S, 'shares'));
def('mosaic marimekko mekko 马赛克图 矩形分割', (d, o, S) => composition(d, o, S, 'mosaic'));

def('pareto 帕累托图 二八图', (d, o, S) => {
  const rows = table(d, 1);
  if (!rows || rows.length < 2 || rows.some(r => r.v[0] < 0)) return false;
  rows.sort((a, b) => b.v[0] - a.v[0]);
  const n = rows.length, total = sum(rows.map(r => r.v[0])), top = rows[0].v[0];
  if (!(top > 0)) return false;
  const w = clamp(388 / n, 52, 90), H = 178, width = w * n;
  const points = [], cut = H * 0.2;
  S.path(`M0 ${H}H${P(width)}`, { s: C.ink3 });
  S.path(`M0 ${P(cut)}H${P(width)}`, { s: A.line, d: '4 4', w: 1.1 });
  S.text(width + 7, cut, '80%', { a: 'l', z: 12, f: A.text });
  S.text(0, -26, str(o.unit) || tr('数量', 'Count'), { a: 'l', b: 650, f: I.text });
  S.text(width, -26, tr('累计占比', 'Cumulative share'), { a: 'r', b: 650, f: A.text });
  let acc = 0;
  rows.forEach(({ name, v: [value] }, i) => {
    acc += value;
    const x = (i + 0.5) * w, h = H * value / top;
    S.rect(x - w * 0.36, H - h, w * 0.72, h, { f: I.soft, s: I.line });
    S.text(x, H + 16, fmt(value), { f: I.text, b: 700 });
    S.para(x, H + 44, name, w - 5, { z: 12, n: 2 });
    points.push([x, H * (1 - acc / total)]);
  });
  S.line(points, { s: A.line, w: 2.6 });
  points.forEach(([x, y]) => S.dot(x, y, { f: A.line }));
  const count = points.findIndex(p => p[1] <= cut + 1e-8) + 1;
  S.probe(tr('累计占比', 'Cumulative share'), points.map(([x, y], i) => [x, y, tr(`前 ${i + 1} 项`, `First ${i + 1}`) + ` · ${pct(1 - y / H)}`, x, H]), count - 1);
  facts(S, [[tr('合计', 'Total'), fmt(total)], [tr('累计达到 80%', 'Reaches 80%'), tr(`前 ${count} 项`, `First ${count}`)]]);
  return true;
});

function observations(d) {
  if (!Array.isArray(d) || d.length < 2 || d.length > 80) return null;
  const a = d.map(number);
  return a.every(finite) ? a.sort((p, q) => p - q) : null;
}
def('ecdf empiricalcdf 经验分布函数 累积分布', (d, o, S) => {
  const v = observations(d);
  if (!v) return false;
  const gap = (v.at(-1) - v[0] || 1) / 14, fr = frame(S, {
    x: [v[0] - gap, v.at(-1) + gap], y: [0, 1], w: 392, h: 196, box: 1,
    yt: range(5, i => [i / 4, `${i * 25}%`]), xl: str(o.unit), yl: 'P(X ≤ x)'
  });
  const points = [], jumps = [];
  let path = `M0 ${fr.h}`;
  for (let i = 0; i < v.length;) {
    const x = v[i], before = i;
    while (v[i] === x) i++;
    const p = i / v.length, y = fr.Y(p), u = fr.X(x);
    path += `H${P(u)}V${P(y)}`;
    jumps.push([u, y, fr.Y(before / v.length)]);
    for (let j = before; j < i; j++) points.push([u, y, `P(X ≤ ${fmt(x)}) = ${i}/${v.length} = ${pct(p)}`, u, fr.h]);
  }
  S.path(`${path}H${fr.w}`, { s: I.line, w: 2.4 });
  if (jumps.length <= 18) for (const [x, y, start] of jumps) {
    S.dot(x, start, { open: true, f: I.line, r: 3.6 });
    S.dot(x, y, { f: I.line, r: 3.6 });
  }
  S.probe(tr('不超过该值', 'At or below'), points, Math.floor(v.length / 2), 'rank');
  return true;
});
def('stripplot dotplot 数轴点图 点带图', (d, o, S) => {
  const v = observations(d);
  if (!v) return false;
  const pad = (v.at(-1) - v[0] || 1) / 14, X = scale([v[0] - pad, v.at(-1) + pad], 392);
  const average = mean(v), center = quantile(v, 0.5), spots = [], last = [];
  const size = v.length > 45 ? 3.6 : v.length > 28 ? 4.6 : 6;
  for (const x of v) {
    let row = last.findIndex(px => X(x) - px > size * 2 + 2);
    if (row < 0) row = last.length;
    last[row] = X(x);
    spots.push([X(x), -12 - row * (size * 2 + 2)]);
  }
  const top = Math.min(-70, ...spots.map(p => p[1] - 18));
  S.path('M0 0H392', { s: C.ink3 });
  for (const tick of ticks(v[0] - pad, v.at(-1) + pad, 6)) {
    S.text(X(tick), 15, fmt(tick), { z: 12, f: C.ink2 });
  }
  for (const [x, name, t, level] of [[center, tr('中位数', 'Median'), T, 0], [average, tr('均值', 'Mean'), A, 1]]) {
    const y = top - 10 - 20 * level;
    S.line([[X(x), 0], [X(x), y + 8]], { s: t.line, d: level ? '3 3' : false, w: 1.6 });
    S.text(X(x), y, `${name}  ${fmt(x, 2)}`, { f: t.text, b: 650, h: 1 });
  }
  for (const [x, y] of spots) S.dot(x, y, { f: I.line, r: size });
  S.probe(tr('从小到大', 'Sorted'), spots.map(([x, y], i) => [x, y, `#${i + 1}  ·  ${fmt(v[i])}${str(o.unit)}`, x, 0]), Math.floor(v.length / 2), 'rank');
  return true;
});

// Compare the same two rates within groups, then pool *counts*. The width
// of each segment at the foot is the group's weight in that population.
def('simpson simpsonsparadox 辛普森悖论 分组合并 加权比例', (d, o, S) => {
  const rows = table(d, 4, 4, 5), names = labels(o, ['A', 'B']);
  if (!rows || rows.length < 2 || !names || names.some(n => room(n) > 104)) return false;
  if (rows.some(r => r.v.some((v, i, a) => !Number.isSafeInteger(v) || v < 0 || (i % 2 && (!v || v < a[i - 1]))))) return false;
  const counts = range(4, j => sum(rows.map(r => r.v[j])));
  const combined = tr('合并', 'Pooled'), w = 151, col = 210, pitch = 56;
  const difference = v => Math.sign(v[0] * v[3] - v[2] * v[1]);
  const first = difference(rows[0].v), overall = difference(counts);
  const reversal = first && rows.every(r => difference(r.v) === first) && overall === -first;
  const render = ({ name, v }, index) => {
    const y = index * pitch, pooled = index === rows.length;
    if (pooled) S.path(`M-4 ${y - 23}h${col + w + 8}`, { s: C.rule2, d: '4 4' });
    S.text(-14, y + 4, name, { a: 'r', b: pooled ? 750 : 600, f: pooled ? C.head : C.ink2 });
    for (const j of [0, 1]) {
      const x = j * col, a = v[j * 2], b = v[j * 2 + 1], t = j ? A : I;
      if (!index) S.text(x, -35, names[j], { a: 'l', z: 16, f: t.text, b: 700 });
      S.text(x, y, `${a}/${b}`, { a: 'l', f: C.ink2, z: 12 });
      S.text(x + w, y, pct(a / b), { a: 'r', f: t.text, z: pooled ? 16 : 14, b: 700 });
      S.rect(x, y + 13, w, 8, { f: C.rule, r: 2 });
      S.rect(x, y + 13, w * a / b, 8, { f: t.line, r: 2 });
    }
    const dir = difference(v);
    S.text((col + w) / 2, y + 7, dir === 0 ? '=' : dir > 0 ? '>' : '<', {
      z: pooled ? 22 : 17, b: 700, f: pooled ? C.head : C.ink2
    });
  };
  rows.forEach(render);
  render({ name: combined, v: counts }, rows.length);
  const y = pitch * (rows.length + 1) + 5;
  S.text(-14, y + 11, tr('各组权重', 'Weights'), { a: 'r', f: C.ink2, b: 600 });
  for (const j of [0, 1]) {
    const k = j * 2 + 1;
    let x = j * col;
    rows.forEach(({ v }, i) => {
      const ratio = v[k] / counts[k], width = w * ratio, t = toneAt(i + 2), text = pct(ratio);
      S.rect(x, y, width, 22, { f: t.soft, s: t.line, w: 1.1 });
      if (width > room(text, 12) + 5) S.text(x + width / 2, y + 11, text, { f: t.text, b: 650, z: 12 });
      x += width;
    });
  }
  legend(S, (col + w) / 2, y + 41, rows.map((r, i) => [r.name, toneAt(i + 2)]), { max: 388 });
  if (reversal) facts(S, [tr(
    `分组看，${names[first > 0 ? 0 : 1]} 每组都更高。合并时各组权重不同，结果反转。`,
    `${names[first > 0 ? 0 : 1]} leads in every group. Different group weights reverse the result.`
  )]);
  return true;
});

def('journey userjourney 旅程图 用户旅程 体验曲线', (d, o, S) => {
  if (!Array.isArray(d) || !d.length || d.length > 12) return false;
  const tasks = d.map(v => Array.isArray(v) ? v : isObj(v) ? [v.task ?? v.name, v.score, v.actor, v.section] : []);
  if (tasks.some(([task, score, actor, section]) => !caption(task) || !Number.isInteger(number(score))
    || number(score) < 1 || number(score) > 5 || (actor && !caption(actor)) || (section && !caption(section)))) return false;
  const width = clamp(Math.floor(480 / tasks.length), 72, 126), H = 138, X = i => (i + 0.5) * width, Y = v => H * (5 - v) / 4;
  const cols = tasks.length, pts = tasks.map((r, i) => [X(i), Y(number(r[1]))]);
  for (let i = 1; i <= 5; i++) {
    S.path(`M0 ${P(Y(i))}h${cols * width}`, { s: i === 3 ? C.rule2 : C.rule, d: i === 3 ? '4 4' : false, w: 1 });
    S.text(-14, Y(i), i, { z: 12, f: C.ink2 });
  }
  let start = 0;
  while (start < cols) {
    let end = start + 1;
    while (end < cols && tasks[end][3] === tasks[start][3]) end++;
    const label = tasks[start][3];
    if (label) {
      const span = (end - start) * width;
      S.para(start * width + span / 2, -40, label, span - 5, { n: 2, b: 650 });
      S.path(`M${start * width + 4} -19h${span - 8}`, { s: C.rule2, w: 2 });
    }
    start = end;
  }
  if (pts.length > 1) S.line(pts, { s: I.line, w: 2.7 });
  tasks.forEach(([task, score, actor], i) => {
    const [x, y] = pts[i], t = number(score) <= 2 ? A : number(score) > 3 ? T : I;
    S.line([[x, y + 11], [x, H + 12]], { s: t.line, d: '2 4', w: 1, o: 0.6, l: 'back' });
    S.circle(x, y, 11, { s: t.line, f: C.sheet, w: 2.2 });
    S.text(x, y, score, { b: 750, f: t.text });
    S.para(x, H + 33, task, width - 5, { b: 650, n: 2 });
    if (actor) S.para(x, H + 70, actor, width - 5, { z: 12, n: 2, f: C.ink2 });
  });
  return true;
});
