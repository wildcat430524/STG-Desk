/** Local traces derived from the original positions, including duplicate keys. */
import { C, P, TONES, clamp, facts, fmt, isNum, isObj, measureTextWidth, range, strip, sum, tr } from './core.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const { info: I, accent: A, teal: T, muted: M, ok: K, violet: V } = TONES;
const array = (v, max = 12) => Array.isArray(v) && v.length > 1 && v.length <= max &&
  v.every(x => isNum(x) && Math.abs(x) < 1e5);
const pitch = a => Math.max(...a.map(v => measureTextWidth(String(v), 14) + 14), Math.floor(clamp(380 / a.length, 31, 56)));
const mid = (w, i) => (i + 0.5) * w;
const index = (S, a, w, y = -27) => a.forEach((_, i) => S.text(mid(w, i), y, i, { f: C.ink2, z: 12 }));
const row = (S, a, w, y, color = () => I, x = 0) => strip(S, x, y, a.map((v, i) => [v, color(i)]), { w, h: 30, z: 14, gap: 1.6 });
const bridge = (S, x, y, target, end, t, width = 1.9) => {
  const h = (end - y) * 0.56;
  S.path(`M${P(x, y)}C${P(x, y + h, target, end - h, target, end)}`, { s: t.line, w: width, l: 'back' });
  S.dot(target, end, { f: t.line, r: 3 });
};

// Implement the start/stop/stride rules directly. An omitted negative stop
// and an explicit -1 are different. The supplied text is never executed.
def('pyslice stride stridedslice 步长切片 反向切片', (d, o, S) => {
  let src, args;
  if (typeof d === 'string') {
    const m = /^([^\r\n[\]]{1,40})\[(-?\d{0,6}):(-?\d{0,6})(?::(-?\d{0,6}))?\]$/.exec(d);
    if (!m) return false;
    src = m[1];
    args = m.slice(2).map(v => v ? Number(v) : null);
  } else if (Array.isArray(d)) [src, ...args] = d;
  else if (isObj(d)) { src = d.items ?? d.text; args = [d.start ?? null, d.stop ?? null, d.step ?? null]; }
  if (!args || args.length < 2 || args.length > 3 || !args.every(q => q === null || Number.isSafeInteger(q))) return false;
  const a = typeof src === 'string' ? [...src] : src;
  if (!Array.isArray(a) || !a.length || a.length > 26 ||
      a.some(v => !isNum(v) && (typeof v !== 'string' || !v.length || v.length > 5))) return false;
  const [from, to, given] = args, jump = given ?? 1, n = a.length;
  if (!jump) return false;
  const forward = jump > 0;
  const resolve = (bound, fallback) => bound === null ? fallback :
    clamp(bound < 0 ? n + bound : bound, forward ? 0 : -1, forward ? n : n - 1);
  const start = resolve(from, forward ? 0 : n - 1), end = resolve(to, forward ? n : -1), ids = [];
  for (let j = start; forward ? j < end : j > end; j += jump) ids.push(j);
  const w = pitch(a), W = n * w, x0 = (W - w * ids.length) / 2;
  index(S, a, w);
  row(S, a, w, 0, i => ids.includes(i) ? I : M);
  S.text(W / 2, -59, `[${from ?? ''}:${to ?? ''}${given == null ? '' : ':' + given}]`, { b: 700, m: 1, z: 17 });
  const walkY = 39;
  if (ids.length) {
    ids.forEach((j, i) => {
      const x = mid(w, j), next = mid(w, ids[i + 1]);
      S.dot(x, walkY, { f: i === 0 ? A.line : T.line, r: 4.5 });
      if (i < ids.length - 1) {
        const dir = forward ? 1 : -1;
        S.line([[x + dir * 6, walkY], [next - dir * 7, walkY]], { s: T.line, e: 6, w: 1.8 });
      }
    });
    const y = forward ? 113 : 132;
    // Reverse order has many crossings. Read the source indices on the
    // result row instead of drawing an unreadable web of crossing lines.
    ids.forEach((j, i) => {
      const x = x0 + mid(w, i);
      if (forward) bridge(S, mid(w, j), 46, x, y - 32, I, 1.3);
      S.text(x, y - 24, j, { b: 600, f: I.text, z: 12 });
    });
    if (!forward) S.text(W / 2, 76, tr('按箭头方向依次取出', 'Read from right to left'), { f: T.text, b: 650 });
    row(S, ids.map(i => a[i]), w, y, () => T, x0);
  } else S.text(W / 2, 51, tr('没有落在取值范围内的下标', 'No indices in this interval'), { b: 650, f: A.text });
  facts(S, [[tr('步长', 'Stride'), String(jump)], [tr('长度', 'Length'), String(ids.length)],
    [tr('结果', 'Result'), typeof src === 'string' ? JSON.stringify(ids.map(j => a[j]).join('')) : JSON.stringify(ids.map(j => a[j]))]]);
  return true;
});

def('inversions inversioncount 逆序对 逆序数', (d, o, S) => {
  if (!array(d)) return false;
  const w = pitch(d), order = d.map((v, i) => ({ v, i })).sort((p, q) => p.v - q.v || p.i - q.i);
  const counts = d.map((v, i) => d.slice(i + 1).filter(n => n < v).length);
  index(S, d, w);
  row(S, d, w, 0, i => counts[i] ? A : I);
  order.forEach(({ i }, j) => {
    const x = mid(w, i), to = mid(w, j);
    bridge(S, x, 23, to, 119, counts[i] ? A : I, counts[i] ? 2.3 : 1.6);
    S.text(x, -54, counts[i], { f: counts[i] ? A.text : C.ink2, b: 700 });
  });
  S.text(-9, -54, tr('右侧更小', 'Smaller to right'), { a: 'r', f: A.text, z: 12 });
  row(S, order.map(q => q.v), w, 144, j => counts[order[j].i] ? A : I);
  facts(S, [[tr('逆序对', 'Inversions'), `${counts.join(' + ')} = ${sum(counts)}`],
    tr('两条连线交叉，说明这一对换了先后。', 'A pair of crossing lines has reversed its order.')]);
  return true;
});

def('partition threewaypartition 三路划分 三向切分', (d, o, S) => {
  if (!array(d)) return false;
  const pivot = o.pivot ?? d.at(-1);
  if (!isNum(pivot)) return false;
  const w = pitch(d), W = w * d.length;
  const group = v => v < pivot ? 0 : v === pivot ? 1 : 2, tones = [I, A, T];
  const ids = range(3, j => range(d.length).filter(i => group(d[i]) === j));
  row(S, d, w, 0, i => tones[group(d[i])]);
  S.text(W / 2, -38, `${tr('基准', 'Pivot')}  ${fmt(pivot)}`, { f: A.text, b: 700, z: 15 });
  const widths = ids.map(list => Math.max(w * list.length, 52 + measureTextWidth(fmt(pivot))));
  let start = (W - sum(widths) - 28) / 2;
  ids.forEach((list, j) => {
    const x0 = start + (widths[j] - w * list.length) / 2, t = tones[j];
    list.forEach((i, n) => bridge(S, mid(w, i), 20, x0 + mid(w, n), 88, t));
    if (list.length) row(S, list.map(i => d[i]), w, 112, () => t, x0);
    else S.text(start + widths[j] / 2, 112, '∅', { f: C.ink2 });
    S.text(start + widths[j] / 2, 145, `${['<', '=', '>'][j]} ${fmt(pivot)}`, { f: t.text, b: 700 });
    start += widths[j] + 14;
  });
  facts(S, [tr('分好三组后，组内仍保留原来的顺序。', 'This partition keeps the input order within each group.')]);
  return true;
});

def('merge mergearrays 合并有序数组 归并两列', (d, o, S) => {
  if (!Array.isArray(d) || d.length !== 2 || d.some(a => !Array.isArray(a) || !a.length || a.some((v, i) => i && v < a[i - 1]))) return false;
  const all = d.flat();
  if (!array(all, 10)) return false;
  const w = pitch(all), W = w * all.length, p = [0, 0], tones = [I, T];
  const start = [-14, d[0].length * w + 14];
  d.forEach((a, j) => row(S, a, w, 0, () => tones[j], start[j]));
  const out = [];
  while (out.length < all.length) {
    const [a, b] = d.map((row, j) => row[p[j]]);
    const take = b === undefined || (a !== undefined && a <= b) ? 0 : 1;
    const k = out.length, i = p[take]++, v = d[take][i], t = tones[take];
    out.push(v);
    S.step(tr(`取 ${v}`, `Take ${v}`), a === undefined || b === undefined ? tr('另一列已空，依次取剩下的数。', 'One list is empty. Take the remaining values in order.')
      : a === b ? tr('相等时先取左列，保持稳定。', 'Break the tie in favour of the left list.')
      : `${a} ${a < b ? '<' : '>'} ${b}`);
    const x = start[take] + mid(w, i);
    S.on(k + 1, k + 1, () => {
      S.rect(x - w / 2 + 1, -16, w - 2, 32, { s: A.line, w: 2.7, r: 2 });
      bridge(S, x, 20, mid(w, k), 91, t, 2.6);
    });
    S.on(k + 1, () => row(S, [v], w, 115, () => t, k * w));
  }
  S.path(`M0 136H${W}`, { s: C.rule2 });
  facts(S, [[tr('合并', 'Merged'), out.join('  ')]]);
  return true;
});

def('monostack nextgreater monotonicstack 单调栈 下一个更大元素', (d, o, S) => {
  if (!array(d, 10)) return false;
  const pending = [], w = pitch(d), W = w * d.length;
  index(S, d, w);
  row(S, d, w, 0);
  S.text(-10, 72, tr('栈', 'Stack'), { a: 'r', b: 600, f: T.text });
  S.text(-10, 137, tr('右侧首个更大值', 'Next greater'), { a: 'r', b: 600, f: I.text });
  S.line([[0, 93], [W, 93]], { s: C.rule2, w: 1 });
  d.forEach((v, i) => {
    const popped = [];
    while (pending.length && d[pending.at(-1)] < v) {
      const j = pending.pop();
      popped.push(d[j]);
      S.on(i + 1, () => row(S, [v], w, 137, () => I, w * j));
    }
    pending.push(i);
    S.step(tr(`读到 ${v}`, `Read ${v}`), popped.length ? tr(`${popped.join('、')} 依次出栈，等到的第一个更大值是 ${v}。`, `Pop ${popped.join(', ')}. Their first greater value is ${v}.`)
      : tr(`把 ${v} 入栈，继续向右找。`, `Push ${v} and keep looking.`));
    S.on(i + 1, i + 1, () => {
      S.rect(w * i + 1, -16, w - 2, 32, { s: A.line, r: 2, w: 2.6 });
      row(S, pending.map(j => d[j]), w, 72, j => j === pending.length - 1 ? A : T);
    });
  });
  S.on(d.length, () => pending.forEach(i => row(S, ['∅'], w, 137, () => M, w * i)));
  facts(S, [tr('∅ 表示右侧没有更大的数。', '∅ means there is no greater value to the right.')]);
  return true;
});

function skyline(S, d) {
  const w = pitch(d), W = w * d.length, H = 154, h = v => v * H / Math.max(...d);
  S.path(`M0 0H${W}`, { s: C.ink3 });
  S.grow(0, -H, W, 0);
  index(S, d, w, 16);
  d.forEach((v, i) => {
    if (v > 0) {
      S.rect(i * w + 1, -h(v), w - 2, h(v), { f: I.line, o: 0.84, r: Math.min(3, h(v) / 2) });
      S.path(`M${P(i * w + 3, -h(v))}h${w - 6}`, { s: I.line, w: 2.3 });
    }
    S.text(mid(w, i), -h(v) - 12, v, { b: 650, f: I.text, h: 1 });
  });
  return { w, h };
}

def('rainwater trappingrainwater 接雨水 雨水量', (d, o, S) => {
  if (!array(d, 18) || d.some(v => v < 0 || !Number.isInteger(v)) || !Math.max(...d)) return false;
  const { w, h } = skyline(S, d), left = [], right = [];
  let l = 0, r = 0;
  for (let i = 0; i < d.length; i++) {
    const j = d.length - 1 - i;
    left.push(l = Math.max(l, d[i]));
    right[j] = r = Math.max(r, d[j]);
  }
  const level = d.map((_, i) => Math.min(left[i], right[i])), water = d.map((v, i) => level[i] - v);
  water.forEach((amount, i) => {
    if (amount === 0) return;
    const y = -h(level[i]);
    S.rect(w * i, y, w, h(amount), { f: T.line, o: 0.28, l: 'back' });
    S.path(`M${P(w * i, y)}h${w}`, { s: T.line, w: 2.4 });
    if (h(amount) >= 43) S.text(mid(w, i), y + 14, `+${amount}`, { f: T.text, b: 700, z: 12 });
  });
  S.probe(tr('每一格', 'Water per bar'), water.map((amount, i) => [
    mid(w, i), -h(level[i]), `min(${left[i]}, ${right[i]}) − ${d[i]} = ${amount}`,
    d.lastIndexOf(left[i], i), d.indexOf(right[i], i)
  ]), water.indexOf(Math.max(...water)), 'index', 'pool');
  facts(S, [[tr('总水量', 'Water trapped'), fmt(sum(water))], tr('两边较矮的高墙决定水面。', 'The lower of the two barriers sets the level.')]);
  return true;
});

def('histrect largestrectangle 直方图最大矩形 柱状图最大矩形', (d, o, S) => {
  if (!array(d, 18) || d.some(v => v < 0) || !Math.max(...d)) return false;
  const { w, h } = skyline(S, d);
  const spans = d.map((v, i) => {
    let l = i, r = i;
    while (l && d[l - 1] >= v) l--;
    while (r + 1 < d.length && d[r + 1] >= v) r++;
    return { l, r, v, area: (r - l + 1) * v };
  });
  const best = spans.reduce((a, b) => b.area > a.area ? b : a);
  S.rect(best.l * w, -h(best.v), (best.r - best.l + 1) * w, h(best.v), { s: A.line, w: 2.8 });
  S.path(`M${P(best.l * w, 27)}v6h${(best.r - best.l + 1) * w}v-6`, { s: A.line, w: 1.8 });
  S.text((best.r + best.l + 1) * w / 2, 50, `${best.r - best.l + 1} × ${best.v} = ${fmt(best.area)}`, { z: 16, b: 700, f: A.text });
  S.probe(tr('以这根柱为高', 'For this bar'), spans.map(({ l, r, v, area }, i) => [
    mid(w, i), -h(v), `[${l}, ${r}]  ·  ${r - l + 1} × ${fmt(v)} = ${fmt(area)}`, w * l, w * (r + 1)
  ]), spans.indexOf(best), 'index', 'span');
  return true;
});

def('maxsubarray kadane 最大子数组 最大连续子段和', (d, o, S) => {
  if (!array(d, 15)) return false;
  const p = [0];
  d.forEach(v => p.push(p.at(-1) + v));
  let best = -Infinity, l = 0, r = 1, min = 0;
  const choices = [];
  for (let i = 1; i < p.length; i++) {
    const v = p[i] - p[min];
    if (v > best) { best = v; l = min; r = i; }
    choices.push([min, i, v]);
    if (p[i] < p[min]) min = i;
  }
  const w = pitch(d), max = Math.max(...p), low = Math.min(...p), Y = v => 40 + 118 * (max - v) / (max - low || 1);
  index(S, d, w);
  row(S, d, w, 0, i => i >= l && i < r ? T : M);
  S.rect(l * w, 24, (r - l) * w, 150, { f: T.soft, l: 'back' });
  S.path(`M0 ${P(Y(0))}h${d.length * w}`, { s: C.rule2, d: '3 5', w: 1 });
  S.line(p.map((v, i) => [i * w, Y(v)]), { s: I.line, w: 2.2 });
  p.forEach((v, i) => {
    const x = i * w, y = Y(v), end = i === l || i === r;
    S.dot(x, y, { f: end ? A.line : I.line, r: end ? 5.5 : 3.4 });
    if (end || d.length < 9) S.label(x, y, fmt(v), { f: end ? A.text : C.ink2, b: 650, p: i === l ? 's' : 'n' });
  });
  S.probe(tr('选右边界', 'Right boundary'), choices.map(([j, i, v]) => [
    i * w, Y(p[i]), `[${j}, ${i})   ·   ${fmt(p[i])} − (${fmt(p[j])}) = ${fmt(v)}`, j * w, Y(p[j])
  ]), r - 1);
  facts(S, [[tr('最大连续和', 'Best contiguous sum'), `[${l}, ${r}) = ${fmt(best)}`],
    tr('前缀和减去左边出现过的最小值。', 'Subtract the lowest earlier prefix sum.')]);
  return true;
});

def('lis longestincreasingsubsequence 最长递增子序列 最长上升子序列', (d, o, S) => {
  if (!array(d, 16)) return false;
  const size = d.map(() => 1), prev = d.map(() => -1);
  for (let i = 1; i < d.length; i++)
    for (let j = 0; j < i; j++)
      if (d[i] > d[j] && size[i] < size[j] + 1) { size[i] = size[j] + 1; prev[i] = j; }
  const length = Math.max(...size), ids = [];
  for (let p = size.indexOf(length); p >= 0; p = prev[p]) ids.unshift(p);
  const w = pitch(d), low = Math.min(...d), high = Math.max(...d);
  const pts = d.map((v, i) => [mid(w, i), 112 - (v - low) * 112 / (high - low || 1)]);
  S.line(pts, { s: C.rule2, d: '3 4', w: 1.4 });
  S.line(ids.map(i => pts[i]), { s: T.line, w: 3 });
  pts.forEach(([x, y], i) => {
    const chosen = ids.includes(i);
    S.dot(x, y, { f: chosen ? T.line : C.ink3, open: !chosen, r: chosen ? 5.3 : 3.5 });
    S.label(x, y, fmt(d[i]), { f: chosen ? T.text : C.ink2, b: 650, p: 'n' });
  });
  S.text(-8, 158, tr('以此项结尾', 'Ends here'), { a: 'r', f: C.ink2, z: 12 });
  row(S, size, w, 158, i => ids.includes(i) ? T : M);
  facts(S, [[tr('长度', 'Length'), fmt(length)], [tr('一种选法', 'One solution'), ids.map(i => fmt(d[i])).join(' → ')]]);
  return true;
});

def('rle runlength 游程编码 连续计数', (d, o, S) => {
  if (typeof d !== 'string' || !d || [...d].length > 18 || /\s/.test(d)) return false;
  const a = [...d], groups = [], w = pitch(a);
  for (const [j, v] of a.entries()) {
    if (groups.at(-1)?.v === v) groups.at(-1).n++;
    else groups.push({ v, first: j, n: 1 });
  }
  const box = Math.max(46, w), W = a.length * w, x0 = (W - box * groups.length) / 2;
  groups.forEach(({ v, first, n }, i) => {
    const x = first * w, t = [I, T, V, A][i % 4], end = x0 + i * box;
    row(S, a.slice(first, first + n), w, 0, () => t, x);
    S.poly([[x + 2, 18], [x + w * n - 2, 18], [end + box - 2, 72], [end + 2, 72]], { f: t.soft });
    S.rect(end + 2, 74, box - 4, 28, { f: t.soft, s: t.line, r: 4 });
    S.text(end + box / 2, 88, `${v}×${n}`, { b: 650, f: t.text });
  });
  facts(S, [[tr('原长度', 'Length'), fmt(a.length)], [tr('连续段数', 'Runs'), fmt(groups.length)]]);
  return true;
});
