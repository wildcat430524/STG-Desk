/** Algorithm kinds: each one is really run here, and every frame comes from that run. */
import { C, P, TONES, atMost, clamp, facts, film, fmt, isNum, isObj, list, measureTextWidth, num, nums, of, opt, pairs, range, str, strip, sum, sure, toneAt, tr } from './core.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const wide = (s, z = 13, b = 1.03) => measureTextWidth(String(s), z) * b;
const arrayOf = (d, ...more) => (isObj(d) ? opt(d, 'array', 'data', 'list', 'numbers', 'values', 'arr', ...more) : d);
const { info: I, accent: A, muted: M, ok: K, teal: T, neutral: N, warn: W, danger: X } = TONES;

/* --------------------------------------------------------------- sorting */
// Compare every pass with the same input. The height scale and the positions
// of the slots stay put, so the learner can follow a value across the gap.
function sortPasses(S, rows, cw) {
  const first = rows[0].cells, n = first.length, W = n * cw;
  const top = Math.max(...first.map(c => c[2])), low = Math.min(...first.map(c => c[2]));
  const h = v => low < 0 || top === 0 ? 8 : Math.max(2, Math.round(v * 40 / top));
  const dense = n * (rows.length - 1) > 70;
  const cx = i => (i + 0.5) * cw;
  const bar = Math.round(cw * 0.32);
  const put = (cells, y, input) => {
    const paths = new Map();
    cells.forEach(([, t, v], j) => {
      const height = h(v), colour = input ? I : t === N ? M : t;
      paths.set(colour, (paths.get(colour) || '') + `M${P(cx(j) - bar, y)}v-${height}h${2 * bar}v${height}Z`);
    });
    for (const [t, path] of paths) S.path(path, { f: t.line, o: input ? 0.76 : 1 });
    if (input) {
      S.path(`M0 0H${W}M0 118H${W}`, { s: C.rule2, w: 1 });
      S.text(-10, -11, tr('原序', 'Input'), { a: 'r', b: 600, f: C.ink2 });
      S.text(-10, 107, tr('当前', 'Now'), { a: 'r', b: 600, f: C.head });
    }
    // Only formatted finite numbers occur here.
    S.add(`<text y="${y + 18}" font-size="14" font-weight="650">${cells.map(([v], j) => `<tspan x="${cx(j)}">${v}</tspan>`).join('')}</text>`);
    S.grow(0, y - 40, W, y + 24);
  };
  put(first, 0, true);
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i], used = new Set(), lines = ['', '', ''];
    r.cells.forEach(([, , v], j) => {
      const start = first.findIndex((cell, k) => cell[2] === v && !used.has(k));
      used.add(start);
      const x = cx(start), x1 = cx(j);
      if (dense && start === j) return;
      lines[start === j ? 0 : start < j ? 1 : 2] += `M${x} 26C${x} 56 ${x1} 42 ${x1} 72`;
    });
    S.step(r.label, r.say);
    S.on(i, i, () => {
      lines.forEach((path, j) => {
        if (path) S.path(path, { s: [C.rule2, A.line, T.line][j], d: j ? false : '2 4', w: j ? 2.3 : 1.2 });
      });
      put(r.cells, 118, false);
      if (r.cut(1) || r.cells.some((_, j) => r.cut(j))) {
        for (let j = 1; j < n; j++)
          if (r.cut(j - 1) !== r.cut(j)) S.path(`M${j * cw} 76v64`, { s: C.ink3, d: '3 3' });
      }
    });
  }
}

def(
  'sort sorting bubblesort insertionsort selectionsort quicksort mergesort radixsort 排序 冒泡排序 插入排序 选择排序 快速排序 归并排序 基数排序 冒泡 快排 归并',
  (d, o, S, key) => {
    const s = of(d, o), a = nums(arrayOf(d)).filter(atMost(12)), n = a.length,
      w = `${key} ${str(opt(s, 'algo', 'algorithm', 'method', 'by') ?? '')}`.toLowerCase();
    if (n < 3) return false;
    const algo = /insert|插入/.test(w) ? 'insertion'
        : /select|选择/.test(w) ? 'selection'
        : /quick|快/.test(w) ? 'quick'
        : /merge|归并/.test(w) ? 'merge'
        : /radix|基数/.test(w) ? 'radix'
        : 'bubble',
      rows = [];
    S.called = {
      insertion: tr('插入排序', 'Insertion sort'), selection: tr('选择排序', 'Selection sort'),
      quick: tr('快速排序', 'Quicksort'), merge: tr('归并排序', 'Merge sort'),
      radix: tr('基数排序', 'Radix sort'), bubble: tr('冒泡排序', 'Bubble sort'),
    }[algo];
    let cmp = 0, mov = 0;
    const shot = (label, say, tone, cut = () => 0) => rows.push({
        label, say, cells: a.map((v, i) => [fmt(v), tone(i), v]), cut
      }),
      swap = (i, j) => { if (i !== j) { [a[i], a[j]] = [a[j], a[i]]; mov++; } };
    shot(tr('开始', 'start'), a.map(v => fmt(v)).join(' '), () => N);
    if (algo === 'bubble')
      for (let i = 0; i < n - 1; i++) {
        let any = false;
        for (let j = 0; j < n - 1 - i; j++) { cmp++; if (a[j] > a[j + 1]) { swap(j, j + 1); any = true; } }
        if (!any) {
          shot(tr('检查一遍', 'last look'), tr('一次都没交换，已经有序，可以停了', 'no swap was needed, so it is sorted'), () => K);
          break;
        }
        shot(
          tr(`第 ${i + 1} 轮`, `pass ${i + 1}`),
          tr(
            `比较相邻的数，确定第 ${n - i} 位是 ${fmt(a[n - 1 - i])}。`,
            `neighbours are compared; ${fmt(a[n - 1 - i])} ends in place ${n - i}`
          ),
          j => (j > n - 2 - i ? K : I)
        );
      }
    if (algo === 'insertion')
      for (let i = 1; i < n; i++) {
        const v = a[i];
        let j = i;
        while (j > 0 && (cmp++, a[j - 1] > v)) { a[j] = a[j - 1]; j--; mov++; }
        a[j] = v;
        const at = j;
        shot(
          tr(`插入 ${fmt(v)}`, `insert ${fmt(v)}`),
          at === i ? tr(`${fmt(v)} 不小于左边，留在原处`, `${fmt(v)} already fits`)
            : tr(`比 ${fmt(v)} 大的 ${i - at} 个数各右移一格`, `${i - at} larger numbers move one place right`),
          q => (q === at ? A : q <= i ? K : I)
        );
      }
    if (algo === 'selection')
      for (let i = 0; i < n - 1; i++) {
        let m = i;
        for (let j = i + 1; j < n; j++) { cmp++; if (a[j] < a[m]) m = j; }
        swap(i, m);
        shot(
          tr(`第 ${i + 1} 轮`, `pass ${i + 1}`),
          tr(`剩下的数里 ${fmt(a[i])} 最小，换到第 ${i + 1} 位`, `${fmt(a[i])} is the smallest left; it goes to place ${i + 1}`),
          q => (q === i ? A : q < i || i === n - 2 ? K : I)
        );
      }
    if (algo === 'quick') {
      let segs = [[0, n - 1]];
      const done = new Set();
      while (segs.length && rows.length < 12) {
        const next = [], tone = new Map(), piv = [];
        for (const [lo, hi] of segs) {
          if (lo > hi) continue;
          if (lo === hi) { done.add(lo); continue; }
          const p = a[hi];
          let i = lo;
          for (let j = lo; j < hi; j++) { cmp++; if (a[j] < p) swap(i++, j); }
          swap(i, hi);
          for (let q = lo; q <= hi; q++) tone.set(q, q < i ? I : q > i ? W : A);
          piv.push(p);
          done.add(i);
          next.push([lo, i - 1], [i + 1, hi]);
        }
        if (!piv.length) break;
        const snap = new Set(done);
        shot(
          tr(`基准 ${piv.map(v => fmt(v)).join('、')}`, `pivot ${piv.map(v => fmt(v)).join(', ')}`),
          tr('小的放左边，大的放右边，基准就位', 'smaller left, larger right, pivot settled'), q => tone.get(q) || (snap.has(q) ? K : I)
        );
        segs = next;
      }
      shot(tr('完成', 'done'), a.map(v => fmt(v)).join(' '), () => K);
    }
    if (algo === 'merge') {
      for (let len = 1; len < n; len *= 2) {
        for (let lo = 0; lo < n; lo += 2 * len) {
          const L = a.slice(lo, lo + len), R = a.slice(lo + len, lo + 2 * len);
          let k = lo;
          while (L.length || R.length) {
            if (L.length && R.length) cmp++;
            a[k++] = !R.length || (L.length && L[0] <= R[0]) ? L.shift() : R.shift();
            mov++;
          }
        }
        const g = 2 * len;
        shot(
          tr(`每 ${Math.min(g, n)} 个一组`, `runs of ${Math.min(g, n)}`),
          tr('相邻两组合并：每次取两组队头里较小的', 'merge neighbours: always take the smaller head'),
          q => (g >= n ? K : toneAt(Math.floor(q / g))), q => Math.floor(q / g)
        );
      }
      rows[0].cut = q => q;
    }
    if (algo === 'radix') {
      if (a.some(v => v < 0 || !Number.isInteger(v))) return false;
      for (let e = 1, k = 0; Math.max(...a) / e >= 1; e *= 10, k++) {
        const b = range(10, () => []);
        a.forEach(v => { b[Math.floor(v / e) % 10].push(v); mov++; });
        a.splice(0, n, ...b.flat());
        shot(
          tr(['按个位', '按十位', '按百位', '按千位', '按万位'][k] || `第 ${k + 1} 位`, `digit ${k + 1}`),
          tr('按这一位从小到大收集，相同的保持先后', 'collect by this digit, keeping ties in order'),
          q => toneAt(Math.floor(a[q] / e) % 10)
        );
      }
    }
    const cw = Math.max(34, Math.max(...a.map(v => wide(fmt(v), 14))) + 12), peak = Math.max(...a),
      // Heights make the order visible: the skyline turns into a staircase.
      tall = Math.min(...a) < 0 || !peak ? 0 : rows.length > 8 ? 22 : rows.length > 5 ? 30 : 40;
    if (rows.length >= 3 && algo !== 'radix') {
      sortPasses(S, rows, 2 * Math.ceil(Math.max(cw, Math.min(60, 330 / n)) / 2));
    } else rows.slice(0, 12).forEach((r, i) => {
      S.step(r.label, r.say);
      S.on(i + 1, null, () => {
        const y = i * (tall ? tall + 32 : 36);
        S.text(-12, y - (tall ? tall / 2 - 4 : 0), r.label, { a: 'r', z: 12.5, f: i ? C.ink : C.ink2 });
        const parts = [];
        r.cells.forEach((c, q) => { const g = r.cut(q); (parts[g] ||= [q, []])[1].push(c); });
        parts.forEach(([q, cs], g) => {
          const x = q * cw + g * 7;
          if (!tall) { strip(S, x, y, cs, { w: cw, h: 28, z: 14, gap: 1.5 }); return; }
          cs.forEach(([text, t, v], k) => {
            const h = Math.max(2, v / peak * tall);
            S.rect(x + k * cw + 2, y - h, cw - 4, h, { f: t === N ? C.rule2 : t.line, r: Math.min(3, h / 2) });
            S.text(x + (k + 0.5) * cw, y + 11, text, { z: 13.5, b: 700, f: t === N ? C.ink : t.text });
          });
          S.path(`M${P(x, y + 0.6)}h${P(cs.length * cw)}`, { s: C.rule2, w: 1.2 });
        });
      });
    });
    facts(S, [
      algo !== 'radix' && [tr('比较', 'Comparisons'), tr(`${cmp} 次`, String(cmp))],
      algo !== 'merge' && algo !== 'radix'
        && [algo === 'insertion' ? tr('移动', 'Shifts') : tr('交换', 'Swaps'), tr(`${mov} 次`, String(mov))],
      [tr('最坏', 'Worst case'), { merge: 'O(n log n)', radix: 'O(d·n)' }[algo] || 'O(n²)']
    ]);
    return true;
  }
);

/* ------------------------------------------------------------- searching */
/** Rows of one array with moving pointers; `rows` = [{label, say, tone(i), at:{name:i}, note}] */
function scan(S, a, rows, { cw = Math.max(34, Math.max(...a.map(v => wide(v, 14))) + 12), index = true } = {}) {
  cw = Math.ceil(Math.max(cw, Math.min(55, 380 / a.length)));
  const W = a.length * cw, center = i => (i + 0.5) * cw;
  a.forEach((v, i) => {
    if (index) S.text(center(i), -30, i, { z: 12, f: C.ink2 });
    S.rect(i * cw + 2, -17, cw - 4, 34, { r: 5, f: C.paper, s: C.rule, w: 1, l: 'back' });
    S.text(center(i), 0, v, { z: 15, b: 650, f: C.head, l: 'plain' });
  });
  // The active interval stays over the original indices. A narrow trace
  // underneath preserves the ranges already examined, without future values.
  const shown = rows.length > 12 ? rows.slice(0, 11).concat(rows.at(-1)) : rows;
  shown.forEach((r, i) => {
    const skipped = i === 11 && rows.length > 12 ? rows.slice(11, -1).map(q => q.note || q.label).join(' → ') : '';
    S.step(r.label, skipped ? `${skipped} → ${r.say}` : r.say);
    const active = a.map((_, q) => r.tone(q) !== M);
    const l = active.indexOf(true), h = active.lastIndexOf(true), trace = 70 + i * 9;
    if (l >= 0) S.on(i + 1, () => {
      S.rect(l * cw + 2, trace, (h - l + 1) * cw - 4, 5, { r: 2.5, f: r.hot ? K.line : I.line, o: 0.7 });
      if (r.at?.mid !== undefined) S.circle(center(r.at.mid), trace + 2.5, 4, { f: r.hot ? K.line : A.line, s: C.sheet });
    });
    S.on(i + 1, i + 1, () => {
      if (l >= 0) {
        S.rect(l * cw + 1, -17, (h - l + 1) * cw - 2, 34, { f: I.soft, s: I.line, r: 5 });
        for (let j = l; j <= h; j++) {
          const t = r.tone(j);
          if (t !== I) S.rect(j * cw + 1, -17, cw - 2, 34, { f: t.soft, s: t.line, w: 2.5, r: 5 });
        }
      }
      const by = {};
      for (const [k, q] of Object.entries(r.at || {})) if (q >= 0 && q < a.length) (by[q] ||= []).push(k);
      for (const [q, ks] of Object.entries(by))
        S.text(center(+q), 29, `↑${ks.join('=')}`, { z: 12, b: 600, f: ks.includes('mid') ? A.text : C.ink2 });
      if (r.note) S.text(W / 2, 51, r.note, { z: 15, b: 650, f: r.hot ? K.text : C.head });
    });
  });
  S.grow(0, -17, W, 70 + shown.length * 9);
}
def('binarysearch bisect bisection 二分查找 二分搜索 折半查找 二分', (d, o, S) => {
  const s = of(d, o), nested = Array.isArray(d) && Array.isArray(d[0]),
    t = num(opt(s, 'target', 'find', 'x', 'key', '目标')) ?? (Array.isArray(d) && Array.isArray(d[0]) ? num(d[1]) : null),
    a = nums(nested ? d[0] : arrayOf(d)).filter(atMost(20));
  if (a.length < 3 || !isNum(t)) return false;
  const reordered = a.some((v, i) => i && v < a[i - 1]);
  if (reordered) a.sort((p, q) => p - q);
  const rows = [];
  let lo = 0, hi = a.length - 1, hit = -1;
  while (lo <= hi && rows.length < 8) {
    const m = (lo + hi) >> 1, L = lo, H = hi, v = a[m];
    rows.push({
      label: tr(`看中间 ${fmt(v)}`, `middle ${fmt(v)}`),
      say: v === t ? tr(`${fmt(v)} 就是要找的数`, 'found')
        : v < t ? tr(`${fmt(v)} < ${fmt(t)}，左半边不可能有，去掉`, `${fmt(v)} < ${fmt(t)}: drop the left half`)
        : tr(`${fmt(v)} > ${fmt(t)}，右半边不可能有，去掉`, `${fmt(v)} > ${fmt(t)}: drop the right half`),
      tone: q => (q === m ? (v === t ? K : A) : q >= L && q <= H ? I : M), at: { lo: L, mid: m, hi: H },
      note: v === t ? tr('找到', 'found') : `${fmt(v)} ${v < t ? '<' : '>'} ${fmt(t)}`, hot: v === t
    });
    if (v === t) { hit = m; break; }
    if (v < t) lo = m + 1; else hi = m - 1;
  }
  if (reordered) S.text(0, -56, tr('先升序排列，下标从排序后算起', 'Sorted first. Indices refer to this order.'), { a: 'l', b: 600 });
  scan(S, a.map(v => fmt(v)), rows);
  facts(S, [
    [
      tr('结果', 'Result'),
      hit >= 0 ? tr(`下标 ${hit}，看了 ${rows.length} 次`, `index ${hit} after ${rows.length} looks`)
        : tr(`没有 ${fmt(t)}，应插在下标 ${lo}`, `${fmt(t)} is absent; it belongs at ${lo}`)
    ],
    [
      tr('最多', 'At most'),
      tr(
        `${Math.floor(Math.log2(a.length)) + 1} 次（${a.length} 个数）`,
        `${Math.floor(Math.log2(a.length)) + 1} looks for ${a.length} numbers`
      )
    ]
  ]);
  return true;
});
def('twopointers twosum 双指针 两数之和 对撞指针', (d, o, S) => {
  const s = of(d, o),
    a = (Array.isArray(d) && Array.isArray(d[0]) ? nums(d[0]) : nums(arrayOf(d))).filter(atMost(16))
      .sort((p, q) => p - q),
    t = num(opt(s, 'target', 'sum', '目标')) ?? (Array.isArray(d) && Array.isArray(d[0]) ? num(d[1]) : null);
  if (a.length < 3 || !isNum(t)) return false;
  const rows = [];
  let i = 0, j = a.length - 1, hit = null;
  while (i < j) {
    const L = i, R = j, v = a[i] + a[j];
    rows.push({
      label: `${fmt(a[i])} + ${fmt(a[j])} = ${fmt(v)}`,
      say: v === t ? tr('正好等于目标', 'exactly the target')
        : v < t ? tr(`比 ${fmt(t)} 小，左指针右移`, `below ${fmt(t)}: move left pointer right`)
        : tr(`比 ${fmt(t)} 大，右指针左移`, `above ${fmt(t)}: move right pointer left`),
      tone: q => (q === L || q === R ? (v === t ? K : A) : q > L && q < R ? I : M), at: { L, R },
      note: `${fmt(a[i])} + ${fmt(a[j])} = ${fmt(v)}`, hot: v === t
    });
    if (v === t) { hit = [i, j]; break; }
    if (v < t) i++; else j--;
  }
  scan(S, a.map(v => fmt(v)), rows);
  facts(S, [[
    tr('结果', 'Result'), hit ? `${fmt(a[hit[0]])} + ${fmt(a[hit[1]])} = ${fmt(t)}` : tr('没有这样的两个数', 'no such pair')
  ]]);
  return true;
});
def('slidingwindow window 滑动窗口', (d, o, S) => {
  const s = of(d, o), k = Math.round(num(opt(s, 'k', 'size', 'width', '窗口')) ?? 0),
    src = arrayOf(d, 's', 'text', 'string');
  if (typeof src === 'string' && !k && !/[\s,]/.test(src.trim())) {
    const a = [...src.trim()].filter(atMost(14)), rows = [];
    let i = 0, best = [0, 0];
    for (let j = 0; j < a.length; j++) {
      const dup = a.slice(i, j).indexOf(a[j]);
      if (dup >= 0) i += dup + 1;
      if (j - i + 1 > best[1] - best[0]) best = [i, j + 1];
      const L = i, R = j;
      rows.push({
        label: a.slice(L, R + 1).join(''),
        say: dup >= 0 ? tr(`“${a[j]}”重复了，左边收缩到它后面`, `"${a[j]}" repeats: shrink from the left`)
          : tr(`加入“${a[j]}”，没有重复`, `add "${a[j]}": still unique`),
        tone: q => (q >= L && q <= R ? (dup >= 0 && q === R ? A : I) : M), at: { L, R },
        note: tr(`长 ${R - L + 1}`, `length ${R - L + 1}`), hot: R - L + 1 === best[1] - best[0] && R === best[1] - 1
      });
    }
    scan(S, a, rows, { index: false });
    facts(S, [[tr('最长不重复子串', 'Longest without repeats'), `${a.slice(...best).join('')} (${best[1] - best[0]})`]]);
    return true;
  }
  const a = nums(src).filter(atMost(14));
  if (a.length < 3 || k < 1 || k >= a.length) return false;
  const sums = range(a.length - k + 1, i => sum(a.slice(i, i + k))), top = Math.max(...sums),
    rows = sums.map((v, i) => ({
      label: `${tr('和', 'sum')} ${fmt(v)}`,
      say: i
        ? tr(
            `减去离开的 ${fmt(a[i - 1])}，加上进来的 ${fmt(a[i + k - 1])}：${fmt(sums[i - 1])} − ${fmt(a[i - 1])} + ${fmt(a[i + k - 1])} = ${fmt(v)}`,
            `${fmt(sums[i - 1])} − ${fmt(a[i - 1])} + ${fmt(a[i + k - 1])} = ${fmt(v)}`
          )
        : `${a.slice(0, k).map(q => fmt(q)).join(' + ')} = ${fmt(v)}`,
      tone: q => (q >= i && q < i + k ? (v === top ? A : I) : M),
      note: i ? `${fmt(sums[i - 1])} − ${fmt(a[i - 1])} + ${fmt(a[i + k - 1])} = ${fmt(v)}` : `= ${fmt(v)}`,
      hot: v === top
    }));
  scan(S, a.map(v => fmt(v)), rows);
  facts(S, [[tr(`长 ${k} 的窗口，最大和`, `Largest sum of ${k}`), fmt(top)]]);
  return true;
});
def('prefixsum prefixsums 前缀和 区间和', (d, o, S) => {
  const s = of(d, o), a = nums(arrayOf(d)).filter(atMost(16)), q = nums(opt(s, 'query', 'range', 'sum', '区间') ?? []);
  if (a.length < 2) return false;
  const p = [0];
  a.forEach(v => p.push(p.at(-1) + v));
  const [l, r] = q.length === 2 ? q : [null, null], cw = Math.max(38, Math.max(...p.map(v => wide(fmt(v), 14))) + 12),
    on = isNum(l) && r >= l && r < a.length;
  S.text(-12, 0, 'a', { a: 'r', b: 700, z: 15, i: 1 });
  S.text(-12, 58, 'P', { a: 'r', b: 700, z: 15, i: 1 });
  a.forEach((_, i) => S.text((i + 1) * cw, -25, i, { z: 11.5, f: C.ink3 }));
  strip(S, cw / 2, 0, a.map((v, i) => [fmt(v), on && i >= l && i <= r ? A : I]), { w: cw, h: 28, z: 14, gap: 1.5 });
  strip(S, 0, 58, p.map((v, i) => [fmt(v), on && (i === l || i === r + 1) ? A : N]), { w: cw, h: 28, z: 14, gap: 1.5 });
  p.forEach((_, i) => S.text((i + 0.5) * cw, 83, i, { z: 11.5, f: C.ink3 }));
  S.path(a.map((_, i) => `M${P((i + 1) * cw, 15)}L${P((i + 1.35) * cw, 42)}`).join(''), { s: C.rule2, w: 1.2 });
  facts(S, [
    ['P[i+1]', 'P[i] + a[i]'],
    on
      && [
        tr(`a[${l}]…a[${r}] 的和`, `sum a[${l}]…a[${r}]`),
        `P[${r + 1}] − P[${l}] = ${fmt(p[r + 1])} − ${fmt(p[l])} = ${fmt(p[r + 1] - p[l])}`
      ]
  ]);
  return true;
});

/* ------------------------------------------------------- stacks, lists … */
const opsOf = d => (Array.isArray(d)
  ? d.map(e => (Array.isArray(e) ? e.join(' ') : isObj(e) ? Object.entries(e)[0].join(' ') : str(e)))
  : String(d ?? '').split(/\s*[,，;；\n]\s*/)).map(e => e.trim())
  .filter(Boolean)
  .filter(atMost(12))
  .map(e => {
    const m = /^(pop|dequeue|deq|poll|shift|leave|return|ret|出栈|出队|弹出|返回|-)\s*(.*)$/i.exec(e);
    return m ? { out: true, v: m[2] }
      : { v: e.replace(/^(push|enqueue|enq|offer|add|call|enter|入栈|入队|压入|调用|\+)\s*/i, '').replace(/^\((.*)\)$/, '$1') };
  });
def('stack callstack stackframes lifo 栈 堆栈 调用栈 函数调用栈', (d, o, S, key) => {
  const ops = opsOf(isObj(d) ? opt(d, 'ops', 'operations', 'steps', 'calls', 'items') : d);
  if (!ops.length || (ops.length === 1 && !ops[0].v)) return false;
  const call = /call|frame|调用/i.test(key), st = [],
    frames = ops.map(op => {
      let got = null, bad = false;
      if (op.out) { if (st.length) got = st.pop(); else bad = true; } else st.push(op.v);
      return { st: [...st], got, bad, op };
    }),
    cw = clamp(Math.max(...ops.map(q => wide(q.v, 13))) + 16, 44, 116),
    deep = Math.max(1, ...frames.map(f => f.st.length)), per = Math.max(1, Math.floor(600 / (cw + 16))),
    H = deep * 27 + 62, shown = frames;
  shown.forEach((f, i) => {
    const name = f.op.out ? (f.bad ? tr('空栈！', 'empty!') : call ? tr('返回', 'return') : 'pop')
        : call ? tr('调用', 'call')
        : 'push',
      x = (i % per) * (cw + 16), y = Math.floor(i / per) * H;
    S.step(
      f.op.out ? `${name} ${f.got ?? ''}` : `${name} ${f.op.v}`,
      f.bad ? tr('栈是空的，不能再出栈', 'nothing to pop')
        : f.op.out
        ? (call
            ? tr(
                `${f.got} 结束${f.op.v ? `，带回 ${f.op.v}` : ''}，回到调用它的地方`,
                `${f.got} ends${f.op.v ? ` with ${f.op.v}` : ''} and control returns to its caller`
              )
            : tr(`最后进去的 ${f.got} 最先出来`, `${f.got} went in last, so it leaves first`))
        : tr(`${f.op.v} 放到栈顶`, `${f.op.v} goes on top`)
    );
    S.on(i + 1, null, () => {
      S.path(
        `M${P(x, y - deep * 27 - 5)}V${P(y)}h${P(cw)}V${P(y - deep * 27 - 5)}`, { s: C.ink3, w: 1.6 },
        [x, y - deep * 27 - 5, x + cw, y]
      );
      f.st.forEach((v, j) => {
        const top = j === f.st.length - 1, t = top && !f.op.out ? A : I;
        S.rect(x + 3, y - 2 - (j + 1) * 27, cw - 6, 25, { f: t.soft, s: t.line, w: 1.4, r: 3 });
        S.text(x + cw / 2, y - 14.5 - j * 27, v, { b: 600, f: t.text });
      });
      S.text(x + cw / 2, y + 15, name, { z: 12, b: 600, f: f.bad ? X.text : f.op.out ? W.text : A.text });
      S.text(
        x + cw / 2, y + 31, f.op.out ? (call && f.op.v ? f.op.v : f.got !== null ? `→ ${f.got}` : '') : f.op.v,
        { z: 12, f: C.ink2 }
      );
    });
  });
  return true;
});
def('queue fifo 队列', (d, o, S) => {
  const ops = opsOf(isObj(d) ? opt(d, 'ops', 'operations', 'steps', 'items') : d).filter(atMost(12));
  if (!ops.length) return false;
  const q = [], cw = clamp(Math.max(...ops.map(p => wide(p.v, 13))) + 16, 40, 110);
  let deep = 1;
  ops.forEach((op, i) => {
    let got = null;
    if (op.out) got = q.shift() ?? null; else q.push(op.v);
    deep = Math.max(deep, q.length);
    const now = [...q], y = i * 38;
    S.step(
      op.out ? tr(`出队 ${got ?? ''}`, `dequeue ${got ?? ''}`) : tr(`入队 ${op.v}`, `enqueue ${op.v}`),
      op.out
        ? (got === null ? tr('队列是空的', 'the queue is empty')
            : tr(`最先进来的 ${got} 先走`, `${got} came first and leaves first`))
        : tr(`${op.v} 排到队尾`, `${op.v} joins the back`)
    );
    S.on(i + 1, null, () => {
      S.text(-14 - cw - 8, y, op.out ? tr('出队', 'dequeue') : tr('入队', 'enqueue'), {
        a: 'r', z: 12.5, b: 600, f: op.out ? W.text : A.text
      });
      if (got !== null) {
        S.rect(-10 - cw, y - 13, cw, 26, { f: C.sheet, s: W.line, w: 1.4, d: '4 3', r: 3 });
        S.text(-10 - cw / 2, y, got, { b: 600, f: W.text });
      }
      if (now.length)
        strip(S, 0, y, now.map((v, j) => [v, !op.out && j === now.length - 1 ? A : I]), { w: cw, h: 26, gap: 1.5 });
      else
        S.text(cw / 2, y, '∅', { f: C.ink3 });
    });
  });
  S.text(0, -28, tr('队头', 'front'), { a: 'l', z: 12, f: C.ink2 });
  if (deep > 1) S.text(deep * cw, -28, tr('队尾', 'back'), { a: 'r', z: 12, f: C.ink2 });
  return true;
});
def('brackets parentheses bracketmatching 括号匹配 括号', (d, o, S) => {
  const text = str(isObj(d) ? Object.values(d)[0] : Array.isArray(d) ? d.join('') : d, 60).replace(/\s/g, ''),
    chars = [...text].filter(atMost(28)), PAIR = { ')': '(', ']': '[', '}': '{', '）': '（', '】': '【' };
  if (chars.length < 2 || !chars.some(c => '([{（【'.includes(c))) return false;
  const st = [], pairsAt = [];
  let bad = null, deep = 0;
  chars.forEach((c, i) => {
    if ('([{（【'.includes(c)) {
      st.push(i);
      deep = Math.max(deep, st.length);
    } else if (PAIR[c] && bad === null) {
      const j = st.at(-1);
      if (j !== undefined && chars[j] === PAIR[c]) { st.pop(); pairsAt.push([j, i, st.length]); } else bad = i;
    }
  });
  if (bad === null && st.length) bad = st.at(-1);
  const U = 21;
  pairsAt.forEach(([a, b, k]) => {
    const h = 16 + Math.min(74, (b - a) * 6), t = toneAt(k);
    S.path(
      `M${P((a + 0.5) * U, -15)}C${P((a + 0.5) * U, -15 - h, (b + 0.5) * U, -15 - h, (b + 0.5) * U, -15)}`,
      { s: t.line, w: 1.8 }, [a * U, -15 - h * 0.76, (b + 1) * U, -15]
    );
  });
  chars.forEach((c, i) => {
    const p = pairsAt.find(q => q[0] === i || q[1] === i), t = i === bad ? X : p ? toneAt(p[2]) : null;
    if (i === bad) S.rect(i * U + 1, -13, U - 2, 27, { f: X.soft, s: X.line, w: 1.5, r: 4 });
    S.text((i + 0.5) * U, 0, c, { z: 18, b: t ? 700 : 400, m: 1, f: t ? t.text : C.ink });
  });
  facts(S, [
    bad === null ? tr('全部配对', 'All matched')
      : [
          tr(`第 ${bad + 1} 个字符`, `Character ${bad + 1}`),
          PAIR[chars[bad]] ? tr('没有对应的左括号', 'has no matching opener') : tr('一直没有闭合', 'is never closed')
        ],
    [tr('最深', 'Deepest'), tr(`${deep} 层`, `${deep} levels`)]
  ]);
  return true;
});
def('linkedlist linked singlylinkedlist doublylinkedlist 链表 单链表 双向链表 循环链表 反转链表', (d, o, S, key) => {
  const s = of(d, o),
    vs = list(
      isObj(d) ? opt(d, 'values', 'nodes', 'items', 'list', 'data')
        : typeof d === 'string' ? d.split(/\s*(?:<?->|→|⇄|,|，|\s)\s*/)
        : d
    )
      .map(v => str(v, 12))
      .filter(v => v && !/^(null|none|nil|∅)$/i.test(v))
      .filter(atMost(10)),
    n = vs.length;
  if (!n) return false;
  const dbl = /doubl|双向/i.test(`${key} ${str(s.mode)}`) || s.doubly === true, ins = opt(s, 'insert', 'add', '插入'),
    del = opt(s, 'delete', 'remove', '删除'), rev = s.reverse === true || /reverse|反转/i.test(`${key} ${str(s.op)}`),
    cyc = num(opt(s, 'cycle', 'loop', '环')), w = Math.max(56, Math.max(...vs.map(v => wide(v, 14))) + 38), G = 34,
    x = i => i * (w + G),
    box = (cx, y, v, t = I) => {
      S.rect(cx, y - 16, w, 32, { f: t.soft, s: t.line, w: 1.6, r: 5 });
      S.path(`M${P(cx + w - 21, y - 16)}v32`, { s: t.line, w: 1.2 });
      S.text(cx + (w - 21) / 2, y, v, { b: 700, z: 14, f: t.text });
      S.circle(cx + w - 10.5, y, 3, { f: t.line });
    },
    link = (i, y = 0, q = {}) => {
      S.line([[x(i) + w - 10.5, y + (dbl ? -5 : 0)], [x(i + 1) - 1, y + (dbl ? -5 : 0)]], {
        s: C.ink2, w: 1.7, e: 8, ...q
      });
      if (dbl) S.line([[x(i + 1), y + 7], [x(i) + w + 1, y + 7]], { s: C.ink3, w: 1.5, e: 7, ...q });
    },
    tail = (y = 0) => {
      S.line([[x(n - 1) + w - 10.5, y], [x(n - 1) + w + 20, y]], { s: C.ink2, w: 1.7, e: 8 });
      S.text(x(n - 1) + w + 31, y, '∅', { z: 15, f: C.ink2 });
    },
    head = (i, y = 0, t = 'head') => {
      S.text(x(i) + (w - 21) / 2, y - 42, t, { z: 12, b: 600, f: A.text });
      S.line([[x(i) + (w - 21) / 2, y - 34], [x(i) + (w - 21) / 2, y - 18]], { s: A.line, w: 1.6, e: 7 });
    };
  if (rev) {
    S.text(-12, 0, tr('反转前', 'before'), { a: 'r', z: 12, f: C.ink2 });
    vs.forEach((v, i) => box(x(i), 0, v));
    range(n - 1, i => link(i));
    tail();
    head(0);
    S.text(-52, 106, tr('反转后', 'after'), { a: 'r', z: 12, f: C.ink2 });
    vs.forEach((v, i) => box(x(i), 106, v, A));
    range(n - 1, i => S.line([[x(i + 1), 106], [x(i) + w + 1, 106]], { s: A.line, w: 1.9, e: 8 }));
    S.line([[0, 106], [-26, 106]], { s: A.line, w: 1.9, e: 8 });
    S.text(-37, 106, '∅', { z: 15, f: C.ink2 });
    head(n - 1, 106);
    facts(S, [[tr('每个结点', 'Every node'), tr('next 改为指向前一个，head 移到最后一个', 'next points back; head moves to the last')]]);
    return true;
  }
  const at = q => { const i = vs.indexOf(str(q)); return i >= 0 ? i : num(q); };
  if (ins !== undefined) {
    const spot = isObj(ins) ? opt(ins, 'at', 'index', 'position', 'pos')
        : Array.isArray(ins) && !vs.includes(str(ins[1])) && num(ins[0]) < n ? ins[0]
        : opt(s, 'at', 'index', 'position'),
      v = str(
        isObj(ins) ? opt(ins, 'value', 'v', 'x', 'val')
          : Array.isArray(ins) ? (spot === ins[0] ? ins[1] : ins[0])
          : ins,
        12
      ),
      i = clamp(
        (num(spot) !== null && spot !== undefined ? num(spot) - 1
            : at(
                (isObj(ins) ? opt(ins, 'after') : Array.isArray(ins) ? ins[1] : undefined) ?? opt(s, 'after') ?? vs[0]
              )) ?? 0,
        0, n - 1
      ),
      nx = x(i) + w / 2 + G / 2 + (i < n - 1 ? 0 : 16);
    vs.forEach((q, j) => box(x(j), 0, q));
    range(n - 1, j => { if (j !== i) link(j); });
    if (i < n - 1) tail();
    head(0);
    S.step(tr('原来的链表', 'Before'), vs.join(' → '));
    S.step(
      tr('新结点先连后面', 'New node points on'),
      i < n - 1 ? tr(`${v}.next 指向 ${vs[i + 1]}：先接上，后半段才不会丢`, `${v}.next = ${vs[i + 1]}, so the rest is not lost`)
        : tr(`${v}.next 为空`, `${v}.next is null`)
    );
    S.step(tr('前一个改指新结点', 'Previous points to it'), `${vs[i]}.next = ${v}`);
    S.on(1, 2, () => { if (i < n - 1) link(i); else tail(); });
    S.on(3, null, () => { if (i < n - 1) link(i, 0, { d: '4 4', s: C.ink3, w: 1.2 }); });
    S.on(2, null, () => {
      box(nx, 74, v, A);
      if (i < n - 1)
        S.line([[nx + w - 10.5, 74], [x(i + 1) + w * 0.52, 74], [x(i + 1) + w * 0.52, 18]], {
          s: A.line, w: 1.9, e: 8
        });
      else {
        S.line([[nx + w - 10.5, 74], [nx + w + 20, 74]], { s: A.line, w: 1.9, e: 8 });
        S.text(nx + w + 31, 74, '∅', { z: 15, f: C.ink2 });
      }
    });
    S.on(3, null, () => S.line([[x(i) + w - 10.5, 3], [x(i) + w - 10.5, 40], [nx + 8, 57]], {
      s: A.line, w: 1.9, e: 8
    }));
    return true;
  }
  if (del !== undefined) {
    const i = clamp(at(del) ?? 0, 0, n - 1);
    range(n - 1, j => { if (j !== i - 1 && j !== i) link(j); });
    vs.forEach((q, j) => { if (j !== i) box(x(j), 0, q); });
    if (i < n - 1) tail();
    S.step(tr('原来的链表', 'Before'), vs.join(' → '));
    S.step(tr('绕过它', 'Go round it'), i ? `${vs[i - 1]}.next = ${vs[i + 1] ?? 'null'}` : `head = ${vs[1] ?? 'null'}`);
    S.on(1, 1, () => { box(x(i), 0, vs[i], W); if (i) link(i - 1); if (i < n - 1) link(i); else tail(); head(0); });
    S.on(2, null, () => {
      S.rect(x(i), -16, w, 32, { s: C.ink3, w: 1.4, d: '4 4', r: 5 });
      S.text(x(i) + w / 2, 0, vs[i], { b: 600, f: C.ink3 });
      if (i) {
        const a = [x(i - 1) + w - 10.5, 4], b = i < n - 1 ? x(i + 1) + 14 : x(i) + w + 26;
        S.curve(a, [a[0] + 6, 58], [b - 10, 58], [b, 18], { s: A.line, w: 2, e: 9 });
        if (i === n - 1) S.text(b, 8, '∅', { z: 15, f: C.ink2 });
        head(0);
      } else if (n > 1) head(1);
    });
    return true;
  }
  vs.forEach((v, i) => box(x(i), 0, v));
  range(n - 1, i => link(i));
  head(0);
  if (isNum(cyc) && cyc >= 0 && cyc < n) {
    S.line(
      [[x(n - 1) + w - 10.5, 3], [x(n - 1) + w - 10.5, 48], [x(cyc) + w / 2 - 8, 48], [x(cyc) + w / 2 - 8, 18]],
      { s: A.line, w: 2, e: 9 }
    );
    S.text(
      (x(cyc) + x(n - 1) + w) / 2, 62, tr(`有环：最后一个又指回 ${vs[cyc]}`, `cycle: the last points back to ${vs[cyc]}`),
      { z: 12, b: 600, f: A.text }
    );
  } else
    tail();
  return true;
});
def('hanoi towerofhanoi 汉诺塔 河内塔', (d, o, S) => {
  const n = Math.round(num(isObj(d) ? Object.values(d)[0] : Array.isArray(d) ? d[0] : d) ?? 3);
  if (!(n >= 1 && n <= 8)) return false;
  const pegs = [range(n, i => n - i), [], []],
    shot = () => Object.fromEntries(pegs.flatMap((p, k) => p.map((q, j) => [q, `${k},${j}`]))), frames = [shot()],
    notes = [[tr('开始', 'Start'), tr('每次只移一个，大的不能压小的', 'one disc at a time, never larger on smaller')]],
    move = (a, b) => pegs[b].push(pegs[a].pop()),
    go = (k, a, b, c, rec) => {
      if (!k) return;
      go(k - 1, a, c, b, rec);
      move(a, b);
      if (rec) {
        frames.push(shot());
        notes.push([
          tr(`第 ${frames.length - 1} 步`, `Move ${frames.length - 1}`),
          `${tr('盘', 'disc ')}${k}: ${'ABC'[a]} → ${'ABC'[b]}`
        ]);
      }
      go(k - 1, c, b, a, rec);
    };
  if (n <= 3)
    go(n, 0, 2, 1, true);
  else {
    go(n - 1, 0, 1, 2, false);
    frames.push(shot());
    notes.push([
      tr(`上面 ${n - 1} 个先挪开`, `Top ${n - 1} aside`),
      tr(`A → B，用 ${2 ** (n - 1) - 1} 步`, `A → B in ${2 ** (n - 1) - 1} moves`)
    ]);
    move(0, 2);
    frames.push(shot());
    notes.push([tr('最大的到位', 'Largest home'), tr('A → C，1 步', 'A → C, one move')]);
    go(n - 1, 1, 2, 0, false);
    frames.push(shot());
    notes.push([
      tr(`那 ${n - 1} 个盖上来`, `The ${n - 1} on top`),
      tr(`B → C，又是 ${2 ** (n - 1) - 1} 步`, `B → C in ${2 ** (n - 1) - 1} moves`)
    ]);
  }
  const PX = 168, H = 20, top = -n * H - 26;
  range(3, k => {
    S.rect(k * PX - 3, top, 6, -top, { f: C.rule2, r: 3 });
    S.rect(k * PX - 74, 0, 148, 7, { f: C.ink3, r: 3 });
    S.text(k * PX, 23, 'ABC'[k], { b: 700, z: 14 });
  });
  notes.forEach(q => S.step(...q));
  film(S, frames, range(n, i => i + 1), (f, q) => f[q], (q, at) => {
    const [k, j] = at.split(',').map(Number), w = 34 + (q - 1) * (104 / Math.max(3, n)), t = toneAt(q - 1);
    S.rect(k * PX - w / 2, -(j + 1) * H, w, H - 2, { f: t.soft, s: t.line, w: 1.7, r: 6 });
    S.text(k * PX, -(j + 0.5) * H - 1, q, { z: 12, b: 700, f: t.text });
  });
  facts(S, [[tr('最少步数', 'Fewest moves'), `2${['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸'][n]} − 1 = ${2 ** n - 1}`]]);
  return true;
});

/* ---------------------------------------------------------------- memory */
def('memory references reference pointer pointers heap 内存 内存图 引用 指针 变量内存 浅拷贝', (d, o, S) => {
  const vars = isObj(d) ? d.vars || d : Object.fromEntries(pairs(d)), es = Object.entries(vars).filter(atMost(9)),
    objs = [];
  if (!es.length) return false;
  const ref = v => (typeof v === 'string' ? /^(?:=|&|->|→|\*)\s*([\w一-龥.]+)$/.exec(v.trim())?.[1] : null),
    target = new Map();
  es.forEach(([k, v]) => {
    if (v && typeof v === 'object') { target.set(k, objs.length); objs.push({ v, ks: [k] }); }
  });
  for (let g = 0; g < 4; g++)
    es.forEach(([k, v]) => {
      const r = ref(v);
      if (r && target.has(r) && !target.has(k)) { target.set(k, target.get(r)); objs[target.get(r)].ks.push(k); }
    });
  if (!objs.length && !es.some(([, v]) => ref(v))) return false;
  const vw = Math.max(54, ...es.map(([k]) => wide(k, 14))) + 14,
    valw = Math.max(46, ...es.map(([k, v]) => (target.has(k) ? 0 : wide(str(v), 14) + 16)));
  let y = 0;
  const OX = vw + valw + 96;
  objs.forEach(q => {
    const arr = Array.isArray(q.v),
      cells = arr ? q.v.map(v => str(v, 14) || '…') : Object.entries(q.v).map(([k, v]) => [k, str(v, 16) || '{…}']);
    q.y = y;
    if (arr) {
      const cw = Math.max(34, ...cells.map(c => wide(c, 14) + 14));
      cells.filter(atMost(14)).forEach((_, i) => S.text(OX + (i + 0.5) * cw, y - 22, i, { z: 11, f: C.ink3 }));
      strip(S, OX, y, cells.map(c => [c, T]), { w: cw, h: 30, z: 14, gap: 1 });
      if (!cells.length) {
        S.rect(OX, y - 15, 46, 30, { f: T.soft, s: T.line, r: 3 });
        S.text(OX + 23, y, '[ ]', { f: T.text });
      }
      y += 66;
    } else {
      const kw = Math.max(...cells.map(c => wide(c[0], 13)), 20) + 14,
        w = Math.max(...cells.map(c => wide(c[1], 13)), 20) + 16, h = cells.length * 24;
      S.rect(OX, y - 15, kw + w, h, { f: T.soft, s: T.line, w: 1.4, r: 4 });
      cells.forEach(([k, v], i) => {
        S.text(OX + 8, y - 3 + i * 24, k, { a: 'l', f: C.ink2 });
        S.text(OX + kw + 4, y - 3 + i * 24, v, { a: 'l', b: 600, f: T.text });
        if (i) S.path(`M${P(OX, y - 15 + i * 24)}h${P(kw + w)}`, { s: C.rule, w: 1 });
      });
      y += h + 32;
    }
  });
  const total = Math.max(y - 40, 0), gap = Math.max(40, Math.min(66, total / Math.max(1, es.length - 1))),
    y0 = (total - gap * (es.length - 1)) / 2;
  es.forEach(([k, v], i) => {
    const yy = y0 + i * gap, t = target.has(k) ? objs[target.get(k)] : null;
    S.text(vw - 10, yy, k, { a: 'r', z: 14, b: 700 });
    S.rect(vw, yy - 15, valw, 30, { f: C.sheet, s: C.ink2, w: 1.5, r: 4 });
    if (t) {
      S.circle(vw + valw / 2, yy, 4, { f: A.line });
      S.curve([vw + valw / 2 + 4, yy], [vw + valw + 44, yy], [OX - 46, t.y], [OX - 2, t.y], {
        s: A.line, w: 1.8, e: 9
      });
    } else
      S.text(vw + valw / 2, yy, str(v), { z: 14, b: 600 });
  });
  const shared = objs.filter(q => q.ks.length > 1);
  facts(S, [shared.length > 0
    && tr(
      `${shared[0].ks.join('、')} 指向同一个对象：改一个，另一个也变`,
      `${shared[0].ks.join(' and ')} share one object: change it through either`
    )]);
  return true;
});
def('paging pagetable addresstranslation virtualmemory 分页 页表 地址转换 虚拟内存 虚拟地址', (d, o, S) => {
  const s = of(d, o), hex = v => (typeof v === 'string' && /^0x/i.test(v) ? parseInt(v, 16) : num(v)),
    va = hex(opt(s, 'address', 'addr', 'va', 'virtual', '地址') ?? (Array.isArray(d) ? d[0] : isObj(d) ? undefined : d)),
    size = hex(opt(s, 'page', 'pagesize', 'pageSize', 'size', '页大小')) || 4096,
    tbl = opt(s, 'table', 'frames', 'map', '页表');
  if (!isNum(va) || !tbl) return false;
  const T0 = new Map((Array.isArray(tbl) && !Array.isArray(tbl[0]) ? tbl.map((v, i) => [i, v]) : pairs(tbl)).map(
      ([k, v]) => [Number(k), v === null || /^(-|x|无|缺页)$/i.test(str(v)) ? null : num(v)]
    )),
    vpn = Math.floor(va / size), off = va % size, fr = T0.get(vpn), pa = isNum(fr) ? fr * size + off : null,
    cell = (x, y, w, a, b, t) => {
      S.rect(x, y, w, 34, { f: t.soft, s: t.line, w: 1.6, r: 3 });
      S.text(x + w / 2, y + 17, b, { b: 700, z: 14, f: t.text });
      S.text(x + w / 2, y - 11, a, { z: 12, f: C.ink2 });
    };
  S.text(-12, 17, tr('虚拟地址', 'Virtual'), { a: 'r', b: 700 });
  cell(0, 0, 112, tr('页号', 'page'), vpn, A);
  cell(114, 0, 130, tr('页内偏移', 'offset'), off, I);
  const rows = [...T0].filter(atMost(10)), ty = 78;
  S.text(56, ty - 8, tr('页表', 'Page table'), { z: 12, b: 600, f: C.ink2 });
  rows.forEach(([k, v], i) => {
    const y = ty + 6 + i * 25, on = k === vpn;
    S.rect(0, y, 112, 25, { f: on ? A.soft : C.sheet, s: on ? A.line : C.rule2, w: on ? 1.8 : 1 });
    S.text(28, y + 12.5, k, { f: on ? A.text : C.ink2, b: on ? 700 : 400 });
    S.text(82, y + 12.5, v === null ? tr('不在内存', 'absent') : v, {
      z: v === null ? 11.5 : 13, b: on ? 700 : 400, f: on ? A.text : C.ink
    });
    S.path(`M56 ${y}v25`, { s: C.rule, w: 1 });
  });
  const by = ty + rows.length * 25 + 46, hit = rows.findIndex(r => r[0] === vpn);
  S.line(
    [[-8, 34], [-22, 34], [-22, ty + 18 + hit * 25], [-2, ty + 18 + hit * 25]].slice(hit < 0 ? 4 : 0),
    { s: A.line, w: 1.7, e: 8 }
  );
  if (pa !== null) {
    S.text(-12, by + 17, tr('物理地址', 'Physical'), { a: 'r', b: 700 });
    cell(0, by, 112, tr('页框号', 'frame'), fr, A);
    cell(114, by, 130, tr('页内偏移', 'offset'), off, I);
    S.line([[179, 36], [179, by - 22]], { s: I.line, w: 1.7, e: 8 });
    S.text(190, (by + 20) / 2, tr('偏移不变', 'unchanged'), { a: 'l', z: 12, f: I.text });
  }
  facts(S, [
    [tr('拆开', 'Split'), `${va} = ${vpn} × ${size} + ${off}`],
    pa !== null ? [tr('合成', 'Join'), `${fr} × ${size} + ${off} = ${pa}`]
      : tr(`第 ${vpn} 页不在内存：缺页中断`, `page ${vpn} is absent: page fault`)
  ]);
  return true;
});

/* --------------------------------------------------------------- strings */
def('kmp stringmatch stringmatching patternmatching bruteforce 字符串匹配 模式匹配 子串查找', (d, o, S, key) => {
  const s = of(d, o),
    [t, p] = (isObj(d) ? [opt(d, 'text', 's', 'haystack'), opt(d, 'pattern', 'p', 'needle')]
      : Array.isArray(d) ? d
      : [d, opt(o, 'pattern', 'find')]).map(v => str(v, 40));
  if (!t || !p || p.length > t.length || t.length > 26 || p.length < 2) return false;
  const naive = /brute|naive|暴力|朴素/i.test(`${key} ${str(opt(s, 'algo', 'method') ?? '')}`), fail = [0];
  for (let i = 1, k = 0; i < p.length; i++) {
    while (k && p[i] !== p[k]) k = fail[k - 1];
    if (p[i] === p[k]) k++;
    fail[i] = k;
  }
  const rows = [];
  let at = 0, keep = 0, found = [], cmp = 0;
  while (at + p.length <= t.length && rows.length < 11) {
    let j = keep;
    while (j < p.length && t[at + j] === p[j]) { j++; cmp++; }
    if (j < p.length) cmp++;
    const ok = j === p.length, from = keep, here = at;
    rows.push({ at: here, j, ok, from });
    if (ok) found.push(at);
    const move = naive ? 1 : j ? j - fail[j - 1] : 1;
    keep = naive ? 0 : j ? fail[j - 1] : 0;
    at += move;
  }
  const U = 21;
  [...t].forEach((_, i) => { if (t.length <= 20) S.text((i + 0.5) * U, -24, i, { z: 11, f: C.ink3 }); });
  strip(
    S, 0, 0, [...t].map((c, i) => [c, found.some(f => i >= f && i < f + p.length) ? K : N]), { w: U, h: 26, z: 14 }
  );
  rows.forEach((r, i) => {
    S.step(
      r.ok ? tr('匹配成功', 'Match') : tr(`对齐到 ${r.at}`, `At ${r.at}`),
      r.ok ? tr(`从下标 ${r.at} 开始完全相同`, `equal from index ${r.at}`)
        : r.j
        ? tr(
            `前 ${r.j} 个相同，第 ${r.j + 1} 个不同${naive ? '，右移一格' : `；相同部分的前后缀长 ${fail[r.j - 1]}，右移 ${r.j - fail[r.j - 1]}`}`,
            `${r.j} equal, then a mismatch${naive ? '; shift by 1' : `; shift by ${r.j - fail[r.j - 1]}`}`
          )
        : tr('第一个就不同，右移一格', 'first letter differs; shift by 1')
    );
    S.on(i + 1, null, () => strip(
      S, r.at * U, 38 + i * 31, [...p].map((c, j) => [c, j < r.j ? (j < r.from ? T : K) : j === r.j ? X : M]),
      { w: U, h: 26, z: 14 }
    ));
  });
  facts(S, [
    [tr('结果', 'Found'), found.length ? tr(`下标 ${found.join('、')}`, `at ${found.join(', ')}`) : tr('没有', 'nowhere')],
    [tr('比较', 'Comparisons'), String(cmp)], !naive && ['next', `[${fail.join(', ')}]`]
  ]);
  return true;
});
def('caesar caesarcipher shiftcipher rot13 凯撒密码 移位密码 恺撒密码', (d, o, S, key) => {
  const s = of(d, o),
    text = str(isObj(d) ? opt(d, 'text', 'plain', 'message') : Array.isArray(d) ? d[0] : d, 40).toUpperCase(),
    k = ((Math.round(
        num(opt(s, 'shift', 'key', 'k', 'offset') ?? (Array.isArray(d) ? d[1] : null)) ?? (/13/.test(key) ? 13 : 3)
      ) % 26) + 26) % 26;
  if (!/[A-Z]/.test(text)) return false;
  const AZ = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], use = new Set(text), U = 19.5,
    enc = [...text].map(c => (/[A-Z]/.test(c) ? AZ[(c.charCodeAt(0) - 65 + k) % 26] : c)).join('');
  S.text(-10, 0, tr('明文', 'plain'), { a: 'r', z: 12.5, f: C.ink2 });
  S.text(-10, 52, tr('密文', 'cipher'), { a: 'r', z: 12.5, f: C.ink2 });
  strip(S, 0, 0, AZ.map(c => [c, use.has(c) ? I : N]), { w: U, h: 24, z: 12.5 });
  strip(S, 0, 52, AZ.map((c, i) => [AZ[(i + k) % 26], use.has(c) ? A : N]), { w: U, h: 24, z: 12.5 });
  S.path(AZ.map((c, i) => (use.has(c) ? `M${P((i + 0.5) * U, 13)}V39` : '')).join(''), { s: C.ink3, w: 1.3 });
  S.text(13 * U, 92, text, { z: 18, b: 700, m: 1, f: I.text });
  S.text(13 * U, 120, enc, { z: 18, b: 700, m: 1, f: A.text });
  facts(S, [[tr('规则', 'Rule'), tr(`每个字母向后移 ${k} 位，解密时移回 ${k} 位`, `shift every letter by ${k}; shift back to read`)]]);
  return true;
});
const powmod = (b, e, n) => {
    let r = 1n;
    b = BigInt(b) % BigInt(n);
    e = BigInt(e);
    const m = BigInt(n);
    while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; }
    return Number(r);
  },
  prime = n => {
    if (!(n > 1) || !Number.isInteger(n)) return false;
    for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
    return true;
  },
  gcd2 = (a, b) => (b ? gcd2(b, a % b) : a);
def('rsa publickey asymmetric 公钥加密 非对称加密', (d, o, S) => {
  const s = of(d === true ? {} : d, o),
    [p0, q0, e0, m0] = Array.isArray(d) ? d.map(num)
      : [num(s.p), num(s.q), num(s.e), num(opt(s, 'm', 'message', '明文'))],
    p = p0 ?? 5, q = q0 ?? (p === 11 ? 5 : 11), n = p * q, f = (p - 1) * (q - 1);
  if (n > 1e7 || !prime(p) || !prime(q) || p === q || (isNum(e0) && gcd2(e0, f) !== 1)) return false;
  let e = Number.isInteger(e0) && e0 > 1 && gcd2(e0, f) === 1 ? e0 : 3;
  while (gcd2(e, f) !== 1) e += 2;
  let k = 1;
  while ((k * f + 1) % e) k++;
  const dk = (k * f + 1) / e, m = Number.isInteger(m0) && m0 >= 0 && m0 < n ? m0 : Math.min(7, n - 2),
    c = powmod(m, e, n), back = powmod(c, dk, n), W2 = 172,
    box = (x, y, w, t, head, lines) => {
      S.rect(x, y, w, 30 + lines.length * 21, { f: t.soft, s: t.line, w: 1.6, r: 8 });
      S.text(x + w / 2, y + 16, head, { b: 700, f: t.text });
      lines.forEach((l, i) => S.text(x + w / 2, y + 38 + i * 21, l, { z: 13.5, m: 1 }));
    };
  const TOP = 114;
  S.step(
    tr('造钥匙', 'Make keys'),
    tr(`两个质数 ${p}、${q} 相乘得 n = ${n}；φ = ${p - 1}×${q - 1} = ${f}`, `n = ${p}×${q} = ${n}; φ = ${f}`)
  );
  S.step(tr('用公钥加密', 'Encrypt'), `${m}^${e} mod ${n} = ${c}`);
  S.step(tr('用私钥解密', 'Decrypt'), `${c}^${dk} mod ${n} = ${back}`);
  box(0, 0, 420, N, tr('造钥匙', 'Make keys'), [
    `n = ${p} × ${q} = ${n}${tr('，', ', ')}φ = ${p - 1} × ${q - 1} = ${f}`, `${e} × ${dk} = ${k} × ${f} + 1`
  ]);
  S.chip(118, 86, `${tr('公钥', 'public')} (${e}, ${n})`, { t: I });
  S.chip(302, 86, `${tr('私钥', 'private')} (${dk}, ${n})`, { t: A });
  S.on(2, null, () => box(0, TOP, W2 + 26, I, tr('加密：谁都能做', 'Encrypt: anyone'), [`${m}^${e} mod ${n}`, `= ${c}`]));
  S.on(3, null, () => {
    box(420 - W2 - 26, TOP, W2 + 26, A, tr('解密：只有持私钥的人', 'Decrypt: key owner'), [`${c}^${dk} mod ${n}`, `= ${back}`]);
    S.line([[W2 + 28, TOP + 36], [420 - W2 - 28, TOP + 36]], { s: C.ink2, w: 1.8, e: 8 });
  });
  return true;
});

/* -------------------------------------------------------- machines, data */
def('pipeline cpupipeline instructionpipeline 流水线 指令流水线 五级流水线', (d, o, S) => {
  const s = of(d, o),
    ins = (isObj(d) ? list(opt(d, 'instructions', 'code', 'ins'))
      : Array.isArray(d) ? d
      : isNum(num(d)) ? range(clamp(num(d), 1, 8), i => tr(`指令 ${i + 1}`, `instr ${i + 1}`))
      : String(d).split(/\s*[;；\n]\s*/)).map(v => str(v, 34))
      .filter(Boolean)
      .filter(atMost(10));
  if (ins.length < 2) return false;
  const fwd = opt(s, 'forwarding', 'bypass', '旁路') !== false, ST = ['IF', 'ID', 'EX', 'MEM', 'WB'],
    read = l => {
      const m = /^\s*(\w+)\s+(.*)$/.exec(l), rs = m ? m[2].match(/\$?[a-z]+\d+|\$\w+/gi) || [] : [],
        store = /^s[wbhd]|^st/i.test(m?.[1] || ''), br = /^b/i.test(m?.[1] || '');
      return {
        load: /^l[wbhd]|^ld/i.test(m?.[1] || ''), w: store || br ? null : rs[0], r: store || br ? rs : rs.slice(1)
      };
    },
    info2 = ins.map(read), when = [];
  info2.forEach((q, i) => {
    if (!i) { when.push([1, 2, 3, 4, 5]); return; }
    const p = when[i - 1], IF = p[1], ID = Math.max(IF + 1, p[2]);
    let EX = Math.max(ID + 1, p[3]);
    for (let b = 1; b <= 3 && i - b >= 0; b++) {
      const w = info2[i - b];
      if (!w.w || !q.r.includes(w.w)) continue;
      EX = Math.max(EX, (fwd ? when[i - b][w.load ? 3 : 2] : when[i - b][4]) + 1);
      break;
    }
    when.push([IF, ID, EX, EX + 1, EX + 2]);
  });
  const stalls = when.at(-1)[4] - ins.length - 4;
  const cyc = Math.max(...when.map(w => w[4])), U = 38, H = 32;
  range(cyc, i => S.text((i + 0.5) * U, -14, i + 1, { z: 12, f: C.ink2 }));
  S.path(
    range(cyc + 1, i => `M${P(i * U, -4)}V${ins.length * H}`).join(''), { s: C.rule, w: 1 },
    [0, -4, cyc * U, ins.length * H]
  );
  when.forEach((w, i) => {
    S.text(-12, (i + 0.5) * H, ins[i], { a: 'r', z: 13, m: 1 });
    w.forEach((c, k) => {
      const end = k < 4 ? w[k + 1] : c + 1, t = toneAt(k);
      S.rect((c - 1) * U + 1.5, i * H + 3, U - 3, H - 6, { f: t.soft, s: t.line, w: 1.4, r: 4 });
      S.text((c - 0.5) * U, (i + 0.5) * H, ST[k], { z: 12, b: 700, f: t.text });
      if (end - c > 1) range(end - c - 1, q => S.text((c + q + 0.5) * U, (i + 0.5) * H, '•', { f: C.ink3, z: 16 }));
    });
  });
  facts(S, [
    [tr('总周期', 'Cycles'), tr(`${cyc}（不用流水线要 ${ins.length * 5}）`, `${cyc} (${ins.length * 5} without a pipeline)`)],
    stalls > 0 && [tr('停顿', 'Stalls'), tr(`${stalls} 个：等前一条算出数据`, `${stalls}, waiting for data`)],
    ['CPI', fmt(cyc / ins.length, 2)]
  ]);
  return true;
});
def('join sqljoin tablejoin leftjoin rightjoin innerjoin fulljoin 表连接 连接查询 左连接 右连接 内连接 全连接', (d, o, S, key) => {
  const s = of(d, o), names = isObj(d) ? Object.keys(d).filter(k => Array.isArray(d[k])) : [],
    [A0, B0] = Array.isArray(d) ? d : [opt(s, 'left', 'a') ?? d?.[names[0]], opt(s, 'right', 'b') ?? d?.[names[1]]];
  if (!Array.isArray(A0) || !Array.isArray(B0) || !A0.length || !B0.length) return false;
  const w = `${key} ${str(opt(s, 'type', 'mode', 'how', 'kind') ?? '')}`.toLowerCase(),
    how = /full|全|outer/.test(w) && !/left|right/.test(w) ? 'full'
      : /left|左/.test(w) ? 'left'
      : /right|右/.test(w) ? 'right'
      : 'inner',
    rows = t => t.filter(atMost(9)).map(r => (Array.isArray(r) ? r : isObj(r) ? Object.values(r) : [r]).filter(
      atMost(4)
    )
      .map(v => str(v, 14))),
    L = rows(A0), R = rows(B0), out = [], used = new Set(),
    col = t => range(Math.max(...t.map(r => r.length)), j => Math.max(30, ...t.map(r => wide(r[j] ?? '', 13))) + 16);
  L.forEach((l, i) => {
    const m = R.map((r, j) => [r, j]).filter(([r]) => r[0] === l[0]);
    m.forEach(([r, j]) => { used.add(j); out.push([l, r, i, j]); });
    if (!m.length && /left|full/.test(how)) out.push([l, null, i, -1]);
  });
  if (/right|full/.test(how)) R.forEach((r, j) => { if (!used.has(j)) out.push([null, r, -1, j]); });
  if (out.length > 12) return false;
  const cl = col(L), cr = col(R), H = 26,
    cell = (x, y, cw, v, t, b) => {
      S.rect(x, y, cw, H, { f: t.soft, s: C.rule2, w: 1 });
      S.text(x + cw / 2, y + H / 2, v ?? 'NULL', {
        b, f: v === undefined ? C.ink3 : t.text, z: v === undefined ? 11.5 : 13
      });
    },
    table = (x, y, t, cs, tone) => t.forEach((r, i) => {
      let q = x;
      cs.forEach((cw, j) => { cell(q, y + i * H, cw, r[j] ?? '', tone(i, j), j ? 400 : 700); q += cw; });
    }),
    wl = sum(cl), wr = sum(cr), RX = wl + 92, hasL = i => out.some(q => q[2] === i),
    hasR = j => out.some(q => q[3] === j);
  S.text(
    wl / 2, -14, str(opt(s, 'leftName') ?? '') || names[0]?.replace(/^(left|a)$/i, '') || tr('左表', 'left'),
    { b: 700, f: I.text }
  );
  S.text(RX + wr / 2, -14, names[1]?.replace(/^(right|b)$/i, '') || tr('右表', 'right'), { b: 700, f: A.text });
  table(0, 0, L, cl, i => (hasL(i) ? I : M));
  table(RX, 0, R, cr, i => (hasR(i) ? A : M));
  out.filter(q => q[2] >= 0 && q[3] >= 0).forEach(([, , i, j]) => S.path(
    `M${P(wl, (i + 0.5) * H)}C${P(wl + 40, (i + 0.5) * H, RX - 40, (j + 0.5) * H, RX, (j + 0.5) * H)}`,
    { s: C.ink2, w: 1.6 }
  ));
  const Y = Math.max(L.length, R.length) * H + 46, X0 = (RX + wr - wl - sum(cr.slice(1))) / 2;
  S.text((RX + wr) / 2, Y - 15, `${how.toUpperCase()} JOIN`, { b: 700, m: 1 });
  out.forEach(([l, r], i) => {
    let x = X0;
    cl.forEach((cw, j) => {
      cell(x, Y + i * H, cw, j ? l?.[j] ?? (l ? '' : undefined) : (l || r)[0], l ? I : M, j ? 400 : 700);
      x += cw;
    });
    cr.slice(1).forEach((cw, j) => {
      cell(x, Y + i * H, cw, r?.[j + 1] ?? (r ? '' : undefined), r ? A : M, 400);
      x += cw;
    });
  });
  if (!out.length) S.text((RX + wr) / 2, Y + 12, '∅', { f: C.ink3, z: 16 });
  facts(S, [
    [tr('结果', 'Result'), tr(`${out.length} 行`, `${out.length} rows`)],
    how !== 'inner' && [tr('灰色', 'Grey'), tr('没有对应，补 NULL', 'no match, filled with NULL')]
  ]);
  return true;
});
const GROW = {
  1: ['O(1)', () => 1], logn: ['O(log n)', n => Math.log2(Math.max(1, n))], n: ['O(n)', n => n],
  nlogn: ['O(n log n)', n => n * Math.log2(Math.max(1, n))], n2: ['O(n²)', n => n * n], n3: ['O(n³)', n => n ** 3],
  '2n': ['O(2ⁿ)', n => 2 ** n], 'n!': ['O(n!)', n => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }]
};
def('bigo complexity growthrate timecomplexity 复杂度 时间复杂度 增长速度 大O', (d, o, S) => {
  const norm = v => str(v)
      .toLowerCase()
      .replace(/^o\((.*)\)$/, '$1')
      .replace(/[\s*·]/g, '')
      .replace(/²|\^2/g, '2')
      .replace(/³|\^3/g, '3')
      .replace(/ⁿ|\^n/g, 'n')
      .replace(/log2?\(n\)/g, 'logn')
      .replace(/log₂n/g, 'logn'),
    ks = (d === true ? ['1', 'logn', 'n', 'nlogn', 'n2', '2n'] : list(d).map(norm)).filter(sure(k => GROW[k]))
      .filter(atMost(7));
  if (!ks.length) return false;
  const W2 = 330, H = 230, N2 = 20, top = 100, X2 = n => n / N2 * W2, Y = v => H - v / top * H;
  S.path(range(5, i => `M0 ${P(H - (i + 1) * H / 5)}h${W2}`).join(''), { s: C.rule, w: 1 });
  S.path(`M0 -6V${H}H${W2 + 8}`, { s: C.ink3, w: 1.4 }, [0, -6, W2 + 8, H]);
  [0, 5, 10, 15, 20].forEach(n => S.text(X2(n), H + 14, n, { z: 11.5, f: C.ink2 }));
  [0, 20, 40, 60, 80, 100].forEach(v => S.text(-8, Y(v), v, { a: 'r', z: 11.5, f: C.ink2 }));
  S.text(W2 / 2, H + 32, tr('数据量 n', 'input size n'), { z: 12, f: C.ink2 });
  S.text(0, -20, tr('步数', 'steps'), { a: 'l', z: 12, f: C.ink2 });
  const ends = ks.map((k, i) => {
    const f = GROW[k][1], pts = [];
    let end = [W2, Y(f(N2))];
    for (let n = k === '1' ? 0 : 1; n <= N2 + 1e-9; n += 0.25) {
      const v = k === 'n!' ? f(Math.floor(n)) : f(n);
      if (v > top) {
        const p = pts.at(-1), y1 = Y(v);
        if (p) { const u = (0 - p[1]) / (y1 - p[1]); end = [p[0] + (X2(n) - p[0]) * u, 0]; pts.push(end); }
        break;
      }
      pts.push([X2(n), Y(v)]);
    }
    S.path(`M${pts.map(p => P(...p)).join('L')}`, { s: toneAt(i).line, w: 2.4 });
    return { k, end, t: toneAt(i) };
  });
  let last = H + 20;
  ends.filter(e => e.end[0] >= W2 - 1)
    .sort((a, b) => b.end[1] - a.end[1])
    .forEach(e => {
      const y = Math.min(e.end[1], last - 16);
      last = y;
      S.text(W2 + 12, y, GROW[e.k][0], { a: 'l', b: 700, f: e.t.text });
    });
  let px = -99;
  ends.filter(e => e.end[0] < W2 - 1)
    .sort((a, b) => a.end[0] - b.end[0])
    .forEach(e => {
      const x = Math.max(e.end[0], px + 58);
      px = x;
      S.text(x, -14, GROW[e.k][0], { b: 700, f: e.t.text });
    });
  const head = [10, 100, 1000];
  S.text(0, H + 62, 'n', { a: 'l', z: 12, f: C.ink2 });
  head.forEach((n, i) => S.text(150 + i * 105, H + 62, n, { z: 12, f: C.ink2 }));
  ks.forEach((k, r) => {
    const y = H + 84 + r * 21;
    S.text(0, y, GROW[k][0], { a: 'l', b: 700, f: toneAt(r).text });
    head.forEach((n, i) => S.text(150 + i * 105, y, fmt(Math.round(GROW[k][1](n))), { z: 12.5 }));
  });
  return true;
});
def('sudoku 数独', (d, o, S) => {
  const cells = (Array.isArray(d) ? d.flat().map(v => str(v))
      : [...String(isObj(d) ? Object.values(d)[0] : d).replace(/[\s|/,-]/g, '')]).map(c => (/[1-9]/.test(c) ? c : '')),
    n = Math.round(Math.sqrt(cells.length));
  if (n * n !== cells.length || ![4, 6, 9].includes(n)) return false;
  const U = 32, bw = n === 6 ? 3 : Math.sqrt(n), bh = n === 6 ? 2 : Math.sqrt(n), clash = new Set();
  cells.forEach((c, i) => cells.forEach((e, j) => {
    if (i < j && c && c === e) {
      const [r1, c1, r2, c2] = [Math.floor(i / n), i % n, Math.floor(j / n), j % n];
      if (r1 === r2 || c1 === c2
          || (Math.floor(r1 / bh) === Math.floor(r2 / bh) && Math.floor(c1 / bw) === Math.floor(c2 / bw))) {
        clash.add(i);
        clash.add(j);
      }
    }
  }));
  S.rect(0, 0, n * U, n * U, { f: C.sheet, s: C.head, w: 2.2 });
  clash.forEach(i => S.rect((i % n) * U, Math.floor(i / n) * U, U, U, { f: X.soft }));
  S.path(range(n - 1, i => `M${(i + 1) * U} 0v${n * U}M0 ${(i + 1) * U}h${n * U}`).join(''), { s: C.rule2, w: 1 });
  S.path(
    [
      ...range(n / bw - 1, i => `M${(i + 1) * bw * U} 0v${n * U}`),
      ...range(n / bh - 1, i => `M0 ${(i + 1) * bh * U}h${n * U}`)
    ].join(''),
    { s: C.head, w: 2 }
  );
  cells.forEach((c, i) => {
    if (c)
      S.text((i % n + 0.5) * U, (Math.floor(i / n) + 0.5) * U, c, { z: 17, b: 600, f: clash.has(i) ? X.text : C.head });
  });
  facts(S, [
    [tr('已填', 'Given'), tr(`${cells.filter(Boolean).length} 格`, `${cells.filter(Boolean).length} cells`)],
    clash.size > 0 && tr('红色的格子互相冲突', 'red cells clash')
  ]);
  return true;
});
