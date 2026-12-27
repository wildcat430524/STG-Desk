/** Table-shaped kinds: matrices, dynamic programming, logic tables, bits, boards. */
import { C, P, TONES, atMost, clamp, facts, film, fmt, isNum, isObj, legend, list, measureTextWidth, num, nums, of, opt, pairs, range, str, sub, sum, sure, toneAt, tr, wrapText } from './core.js';
import { fdiv, fmul, fshow, fsub, toFrac } from './math.js';
import { readGraph } from './graphs.js';
import { pictogramsFor } from './icons.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };

/* -------------------------------------------------------------- helpers */
const rowsOf = d => {
  const src = typeof d === 'string' ? d.split(/\s*[;；\n]\s*/)
    : isObj(d) ? opt(d, 'rows', 'data', 'values', 'matrix') ?? Object.values(d)
    : d;
  return Array.isArray(src) ? src.map(r => (Array.isArray(r) ? r : list(r))) : null;
};
const wide = (rows, z = 13, pad = 18, min = 34) => Math.max(
  min, ...rows.flat().map(q => measureTextWidth(str(q), z) * 1.03 + pad)
);
/** Matrix brackets around a block. */
const brackets = (S, x, y, w, h) => S.path(
  `M${P(x + 6, y - 4)}H${P(x - 2)}V${P(y + h + 4)}h8M${P(x + w - 6, y - 4)}H${P(x + w + 2)}V${P(y + h + 4)}h-8`,
  { s: C.head, w: 1.8 }, [x - 2, y - 4, x + w + 2, y + h + 4]
);
const cell = (S, x, y, w, h, value, t = null, q = {}) => {
  if (t) S.rect(x + 1, y + 1, w - 2, h - 2, { f: t.soft, r: q.r ?? 4 });
  S.text(x + w / 2, y + h / 2, value, {
    b: q.b ?? (t ? 700 : 500), f: t ? t.text : q.c || C.ink, z: q.z, m: q.m, h: q.h
  });
};
/** Ruled table; `tint(i, j)` returns a tone or nothing. */
function table(S, x, y, rows, { cw, ch = 30, tint = () => null, head = true, side = false, z = 13, mono = false } = {}) {
  const n = Math.max(...rows.map(r => r.length)),
    widths = Array.isArray(cw) ? cw
      : range(n, j => cw || Math.max(34, ...rows.map(r => measureTextWidth(str(r[j]), z) * 1.03 + 20))),
    xs = widths.reduce((a, w) => [...a, a.at(-1) + w], [x]), W = xs.at(-1) - x, H = rows.length * ch;
  // Continuous header bands instead of a stack of individual cell backgrounds.
  if (head) S.rect(x, y, W, ch, { f: TONES.info.soft, l: 'back', r: 4 });
  if (side && rows.length > +head)
    S.rect(x, y + ch * +head, widths[0], H - ch * +head, { f: C.paper, l: 'back' });
  rows.forEach((r, i) => r.forEach((q, j) => {
    const t = tint(i, j), hd = (head && i === 0) || (side && j === 0);
    if (t) S.rect(xs[j], y + i * ch, widths[j], ch, { f: t.soft, l: 'back' });
    S.text(xs[j] + widths[j] / 2, y + (i + 0.5) * ch, str(q), {
      z, b: hd || t ? 700 : 0, f: t ? t.text : head && !i ? TONES.info.text : hd ? C.head : C.ink, m: mono && !hd
    });
  }));
  S.path(
    `${range(rows.length - 1, i => `M${P(x, y + (i + 1) * ch)}h${P(W)}`).join('')}${range(n - 1, j => `M${P(xs[j + 1], y)}v${P(H)}`).join('')}`,
    { s: C.rule, w: 1, l: 'back' }
  );
  S.rect(x, y, W, H, { s: C.rule2, w: 1, r: 4 });
  return { xs, widths, ch, w: W, h: H, at: (i, j) => [xs[j], y + i * ch, widths[j], ch] };
}

/* -------------------------------------------------------- linear algebra */
def('matrix matrices 矩阵', (d, o, S) => {
  const M = rowsOf(d);
  if (!M?.length || M.length > 12 || M[0].length > 12) return false;
  const w = wide(M), h = 32, mark = list(opt(o, 'mark', 'highlight') ?? []),
    on = (i, j) => mark.some(m => (Array.isArray(m) ? m[0] === i && m[1] === j : false)) || (o.diagonal && i === j),
    R = list(o.rows ?? []), K = list(opt(o, 'cols', 'columns') ?? []);
  M.forEach((r, i) => {
    r.forEach((q, j) => cell(S, j * w, i * h, w, h, str(q), on(i, j) ? TONES.accent : null));
    if (R[i] !== undefined) S.text(-12, (i + 0.5) * h, str(R[i]), { a: 'r', f: C.ink2, z: 12 });
  });
  K.forEach((k, j) => S.text((j + 0.5) * w, -16, str(k), { f: C.ink2, z: 12 }));
  brackets(S, 0, 0, w * M[0].length, h * M.length);
  if (o.augmented) S.path(`M${P((M[0].length - 1) * w, -4)}v${P(h * M.length + 8)}`, { s: C.ink3, w: 1.2, d: '4 3' });
  const N = M.map(r => r.map(num));
  if (N.every(r => r.length === N.length && r.every(isNum)) && N.length < 6 && !K.length)
    facts(S, [[tr('行列式', 'Determinant'), fmt(determinant(N))], [tr('迹', 'Trace'), fmt(sum(N.map((r, i) => r[i])))]]);
  return true;
});
function determinant(M) {
  const A = M.map(r => r.map(q => toFrac(q) || [q, 1]));
  let det = [1, 1];
  for (let k = 0; k < A.length; k++) {
    const p = A.findIndex((r, i) => i >= k && r[k][0]);
    if (p < 0) return 0;
    if (p !== k) { [A[p], A[k]] = [A[k], A[p]]; det = [-det[0], det[1]]; }
    det = fmul(det, A[k][k]);
    for (let i = k + 1; i < A.length; i++) {
      const f = fdiv(A[i][k], A[k][k]);
      for (let j = k; j < A.length; j++) A[i][j] = fsub(A[i][j], fmul(f, A[k][j]));
    }
  }
  return det[0] / det[1];
}
def('matmul matrixmultiply matrixproduct matrixmultiplication 矩阵乘法 矩阵相乘', (d, o, S) => {
  const [A, B] = (Array.isArray(d) ? d : [opt(d, 'a', 'A'), opt(d, 'b', 'B')]).map(rowsOf).map(M => M?.map(
    r => r.map(q => num(q))
  ));
  if (!A || !B || A[0].length !== B.length || !A.flat().concat(B.flat()).every(isNum) || A.length > 5
      || B[0].length > 5)
    return false;
  const K = A.map(r => B[0].map((_, j) => sum(r.map((a, k) => a * B[k][j])))), h = 34, wa = wide(A), wb = wide(B),
    wc = wide(K, 13, 20), Ha = A.length * h, Hb = B.length * h, H = Math.max(Ha, Hb), xa = 0,
    xb = A[0].length * wa + 44, xc = xb + B[0].length * wb + 50, ya = (H - Ha) / 2, yb = (H - Hb) / 2,
    total = A.length * B[0].length, live = total <= 9;
  const put = (M, x, y, w) => {
    M.forEach((r, i) => r.forEach((q, j) => cell(S, x + j * w, y + i * h, w, h, fmt(q))));
    brackets(S, x, y, w * M[0].length, h * M.length);
  };
  put(A, xa, ya, wa);
  put(B, xb, yb, wb);
  S.text(xb - 22, H / 2, '×', { z: 17, f: C.ink2 });
  S.text(xc - 25, H / 2, '=', { z: 17, f: C.ink2 });
  brackets(S, xc, ya, wc * B[0].length, Ha);
  S.block(xc, ya, xc + wc * B[0].length, ya + Ha);
  let at = 0;
  K.forEach((r, i) => r.forEach((q, j) => {
    at++;
    S.on(live ? at : 0, () => cell(S, xc + j * wc, ya + i * h, wc, h, fmt(q)));
    if (!live) return;
    S.on(at, at, () => {
      S.rect(xa + 1, ya + i * h + 2, wa * A[0].length - 2, h - 4, {
        f: TONES.info.soft, s: TONES.info.line, w: 1.6, r: 6, l: 'back'
      });
      S.rect(xb + j * wb + 2, yb + 1, wb - 4, Hb - 2, {
        f: TONES.accent.soft, s: TONES.accent.line, w: 1.6, r: 6, l: 'back'
      });
      S.rect(xc + j * wc + 2, ya + i * h + 2, wc - 4, h - 4, {
        f: TONES.ok.soft, s: TONES.ok.line, w: 1.6, r: 6, l: 'back'
      });
    });
    S.step(
      tr(`第 ${i + 1} 行 · 第 ${j + 1} 列`, `Row ${i + 1} · column ${j + 1}`),
      `${A[i].map((a, k) => `${fmt(a)}×${B[k][j] < 0 ? `(${fmt(B[k][j])})` : fmt(B[k][j])}`).join(' + ')} = ${fmt(q)}`
    );
  }));
  return true;
});
def('gauss elimination rref rowreduction linearsystem 高斯消元 消元 线性方程组', (d, o, S) => {
  const raw = rowsOf(d);
  if (!raw || raw.length > 4 || raw[0].length > 6) return false;
  let M = raw.map(r => r.map(toFrac));
  if (M.some(r => r.length !== M[0].length || r.some(q => !q))) return false;
  const n = M.length, m = M[0].length - 1, frames = [], sn = i => `R${sub(i + 1)}`,
    snap = (label, say, hot = []) => frames.push({ M: M.map(r => r.map(fshow)), label, say, hot });
  snap(tr('写成增广矩阵', 'Augmented matrix'), tr('竖线右边是常数项。', 'The constants sit right of the bar.'));
  let row = 0;
  const pivots = [];
  for (let c = 0; c < m && row < n; c++) {
    const p = range(n).filter(i => i >= row && M[i][c][0]).sort((a, b) =>
      (Math.abs(M[b][c][0] / M[b][c][1]) === 1) - (Math.abs(M[a][c][0] / M[a][c][1]) === 1) || a - b)[0];
    if (p === undefined) continue;
    if (p !== row) {
      [M[p], M[row]] = [M[row], M[p]];
      snap(`${sn(row)} ↔ ${sn(p)}`, tr('换行，让主元好算。', 'Swap rows for an easier pivot.'), [row, p]);
    }
    const v = M[row][c];
    if (fshow(v) !== '1') {
      M[row] = M[row].map(q => fdiv(q, v));
      snap(
        `${sn(row)} ÷ ${v[1] === 1 && v[0] > 0 ? fshow(v) : `(${fshow(v)})`}`, tr('主元化成 1。', 'Make the pivot 1.'), [row]
      );
    }
    const done = [];
    for (let i = 0; i < n; i++)
      if (i !== row && M[i][c][0]) {
        const f = M[i][c];
        M[i] = M[i].map((q, j) => fsub(q, fmul(f, M[row][j])));
        done.push(
          `${sn(i)} ${f[0] < 0 ? '+' : '−'} ${fshow([Math.abs(f[0]), f[1]]) === '1' ? '' : fshow([Math.abs(f[0]), f[1]])}${sn(row)}`
        );
      }
    if (done.length)
      snap(
        done.join(', '), tr(`第 ${c + 1} 列只留主元。`, `Only the pivot remains in column ${c + 1}.`),
        range(n).filter(i => i !== row)
      );
    pivots.push(c);
    row++;
  }
  if (frames.length > 12) frames.splice(6, frames.length - 12);
  const w = Math.max(...frames.map(f => wide(f.M))), h = 32;
  film(
    S, frames, range(n * (m + 1)),
    (f, k) => `${f.M[Math.floor(k / (m + 1))][k % (m + 1)]}${f.hot.includes(Math.floor(k / (m + 1))) ? '*' : ''}`,
    (k, v) => {
      const i = Math.floor(k / (m + 1)), j = k % (m + 1);
      cell(
        S, j * w + (j === m ? 12 : 0), i * h, w, h, v.replace('*', ''), v.endsWith('*') ? TONES.accent : null, { r: 0 }
      );
    }
  );
  brackets(S, 0, 0, w * (m + 1) + 12, h * n);
  S.path(`M${P(m * w + 6, 0)}v${P(h * n)}`, { s: C.ink3, w: 1.2 });
  frames.forEach(f => S.step(f.label, f.say));
  const names = list(o.vars ?? []).map(str), v = j => names[j] || (m <= 3 ? 'xyz'[j] : `x${sub(j + 1)}`),
    bad = M.some(r => r.slice(0, m).every(q => !q[0]) && r[m][0]);
  facts(S, [bad ? tr('出现 0 = 非零，无解', '0 = nonzero appears: no solution')
    : pivots.length < m ? tr('主元不足，有无穷多解', 'Fewer pivots than unknowns: infinitely many solutions')
    : [tr('解', 'Solution'), pivots.map((c, i) => `${v(c)} = ${fshow(M[i][m])}`).join(tr('，', ', '))]]);
  return true;
});
def('det determinant sarrus 行列式', (d, o, S) => {
  const M = rowsOf(d)?.map(r => r.map(num));
  if (!M || M.some(r => r.length !== M.length || !r.every(isNum)) || M.length < 2 || M.length > 3) return false;
  const n = M.length, w = wide(M, 14, 26, 44), h = 40, X = j => (j + 0.5) * w, Y = i => (i + 0.5) * h,
    put = (i, j, k) => S.text(X(k), Y(i), fmt(M[i][j]), { z: 15, b: 600, h: 1, f: k >= n ? C.ink3 : C.head });
  range(n, i => range(n === 3 ? 5 : 2, k => put(i, k % n, k)));
  [[0], [n]].forEach(([k]) => S.path(`M${P(k * w, 0)}v${P(n * h)}`, { s: C.head, w: 1.8 }));
  const plus = [], minus = [];
  range(n === 3 ? 3 : 1, k => {
    S.line(
      [[X(k) - w * 0.36, Y(0) - h * 0.36], [X(k + n - 1) + w * 0.36, Y(n - 1) + h * 0.36]],
      { s: TONES.info.line, w: 2, l: 'back', o: 0.6 }
    );
    plus.push(range(n, i => M[i][(k + i) % n]));
    S.line(
      [[X(k + n - 1) + w * 0.36, Y(0) - h * 0.36], [X(k) - w * 0.36, Y(n - 1) + h * 0.36]],
      { s: TONES.accent.line, w: 2, l: 'back', o: 0.6, d: '5 4' }
    );
    minus.push(range(n, i => M[i][(k + n - 1 - i) % n]));
  });
  const show = r => r.map(q => (q < 0 ? `(${fmt(q)})` : fmt(q))).join('·');
  legend(S, (n === 3 ? 5 : 2) * w / 2, n * h + 18, [
    [tr('相加', 'add'), TONES.info, 'line'], [tr('相减', 'subtract'), TONES.accent, 'dash']
  ]);
  facts(
    S,
    [`${plus.map(show).join(' + ')} − ${minus.map(show).join(' − ')} = ${fmt(sum(plus.map(r => r.reduce((a, b) => a * b, 1))) - sum(minus.map(r => r.reduce((a, b) => a * b, 1))))}`]
  );
  return true;
});
def('conv convolution 卷积', (d, o, S) => {
  const A = rowsOf(isObj(d) ? opt(d, 'input', 'image', 'a') : Array.isArray(d?.[0]?.[0]) ? d[0] : d)?.map(
      r => r.map(num)
    ),
    K = rowsOf(opt(of(d, o), 'kernel', 'filter', 'k') ?? d?.[1])?.map(r => r.map(num));
  if (!A || !K || A.length > 7 || K.length > 4 || K.length > A.length) return false;
  const s = num(o.stride) || 1, R = Math.floor((A.length - K.length) / s) + 1,
    Q = Math.floor((A[0].length - K[0].length) / s) + 1,
    out = range(R, i => range(Q, j => sum(K.map((r, a) => sum(r.map((q, b) => q * A[i * s + a][j * s + b])))))), z = 28,
    live = R * Q <= 12, H = Math.max(A.length, R) * z, xk = A[0].length * z + 40, xo = xk + K[0].length * z + 44;
  const grid = (M, x, y, t) => {
    M.forEach((r, i) => r.forEach((q, j) => S.text(
      x + (j + 0.5) * z, y + (i + 0.5) * z, fmt(q), { z: 12.5, f: t ? t.text : C.ink }
    )));
    S.path(
      `${range(M.length + 1, i => `M${P(x, y + i * z)}h${P(M[0].length * z)}`).join('')}${range(M[0].length + 1, j => `M${P(x + j * z, y)}v${P(M.length * z)}`).join('')}`,
      { s: t ? t.line : C.rule2, w: 1 }, [x, y, x + M[0].length * z, y + M.length * z]
    );
  };
  grid(A, 0, (H - A.length * z) / 2);
  const yk = (H - K.length * z) / 2, yo = (H - R * z) / 2, ya = (H - A.length * z) / 2;
  S.rect(xk, yk, K[0].length * z, K.length * z, { f: TONES.accent.soft, l: 'back' });
  grid(K, xk, yk, TONES.accent);
  S.text(xk - 20, H / 2, '∗', { z: 17, f: C.ink2 });
  S.text(xo - 22, H / 2, '=', { z: 17, f: C.ink2 });
  S.path(
    `${range(R + 1, i => `M${P(xo, yo + i * z)}h${P(Q * z)}`).join('')}${range(Q + 1, j => `M${P(xo + j * z, yo)}v${P(R * z)}`).join('')}`,
    { s: TONES.ok.line, w: 1 }, [xo, yo, xo + Q * z, yo + R * z]
  );
  [
    [A[0].length * z / 2, tr('输入', 'Input')], [xk + K[0].length * z / 2, tr('卷积核', 'Kernel')],
    [xo + Q * z / 2, tr('输出', 'Output')]
  ].forEach(([x, t]) => S.text(x, H + 16, t, { z: 12, f: C.ink2 }));
  let at = 0;
  range(R, i => range(Q, j => {
    at++;
    S.on(live ? at : 0, () => S.text(xo + (j + 0.5) * z, yo + (i + 0.5) * z, fmt(out[i][j]), {
      z: 12.5, b: 700, f: TONES.ok.text
    }));
    if (!live) return;
    S.on(at, at, () => {
      S.rect(j * s * z, ya + i * s * z, K[0].length * z, K.length * z, { f: TONES.accent.soft, l: 'back' });
      S.rect(j * s * z, ya + i * s * z, K[0].length * z, K.length * z, { s: TONES.accent.line, w: 2.2, r: 2 });
      S.rect(xo + j * z + 1, yo + i * z + 1, z - 2, z - 2, { f: TONES.ok.soft, l: 'back' });
    });
    S.step(
      tr(`输出 (${i + 1}, ${j + 1})`, `Output (${i + 1}, ${j + 1})`),
      `${K.flatMap((r, a) => r.map((q, b) => [q, A[i * s + a][j * s + b]])).filter(q => q[0]).map(([q, v]) => `${v}×${q < 0 ? `(${fmt(q)})` : fmt(q)}`).join(' + ')} = ${fmt(out[i][j])}`
    );
  }));
  return true;
});
def('heatmap heat correlation 热力图 热图 相关矩阵', (d, o, S) => {
  const M = rowsOf(d)?.map(r => r.map(num));
  if (!M?.length || M.length > 16 || M[0].length > 24 || M.some(r => !r.some(isNum))) return false;
  const all = M.flat().filter(isNum), lo = Math.min(...all), hi = Math.max(...all), both = lo < 0 && hi > 0,
    top = Math.max(Math.abs(lo), Math.abs(hi)), w = clamp(500 / M[0].length, 26, 54), h = Math.min(w, 36),
    R = list(o.rows ?? opt(o, 'labels') ?? []), K = list(opt(o, 'cols', 'columns') ?? opt(o, 'labels') ?? []);
  M.forEach((r, i) => {
    r.forEach((q, j) => {
      if (!isNum(q)) return;
      const k = both ? Math.abs(q) / top : (q - lo) / (hi - lo || 1),
        t = both && q < 0 ? TONES.info : both ? TONES.accent : TONES.info;
      S.rect(j * w + 1, i * h + 1, w - 2, h - 2, { f: t.line, o: Number((0.07 + k * 0.85).toFixed(2)), r: 3 });
      if (w > 28) S.text((j + 0.5) * w, (i + 0.5) * h, fmt(q, 2), { z: 11.5, f: k > 0.55 ? C.sheet : C.ink });
    });
    if (R[i] !== undefined) S.text(-8, (i + 0.5) * h, str(R[i]), { a: 'r', z: 12 });
  });
  const slant = K.some(k => measureTextWidth(str(k), 12) > w - 4);
  K.forEach((k, j) => (slant
    ? S.text((j + 0.5) * w - 2, -8 - measureTextWidth(str(k), 12) * 0.35, str(k), { z: 12, t: -45, a: 'm' })
    : S.text((j + 0.5) * w, -12, str(k), { z: 12 })));
  return true;
});
def('adjacency adjacencymatrix 邻接矩阵', (d, o, S) => {
  const g = readGraph(d, o), n = g.nodes.length;
  if (n < 2 || n > 10) return false;
  const M = range(n, () => Array(n).fill(0));
  g.edges.forEach(e => { const w = num(e.raw) ?? 1; M[e.from][e.to] = w; if (e.free || e.both) M[e.to][e.from] = w; });
  const names = g.nodes.map(q => q.label);
  table(S, 0, 0, [['', ...names], ...M.map((r, i) => [names[i], ...r])], {
    ch: 30, side: true, tint: (i, j) => (i && j && M[i - 1][j - 1] ? TONES.info : null)
  });
  facts(S, [M.every((r, i) => r.every((q, j) => q === M[j][i]))
    ? tr('关于对角线对称：无向图', 'Symmetric about the diagonal: undirected')
    : tr('不对称：有向图，行指向列', 'Not symmetric: directed, row to column')]);
  return true;
});

/* --------------------------------------------------- dynamic programming */
function dpTable(S, a, b, fill, trace, names) {
  const A = ['', ...a], B = ['', ...b], n = A.length, m = B.length, T = range(n, () => Array(m).fill(0));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) T[i][j] = fill(T, i, j);
  const path = trace(T), on = new Map(path.map(q => [`${q[0]},${q[1]}`, q[2]])), W = 30, H = 28;
  range(m, j => S.text((j + 1.5) * W, 0.5 * H, B[j] || 'ε', { b: 700, f: TONES.accent.text, m: 1 }));
  range(n, i => S.text(0.5 * W, (i + 1.5) * H, A[i] || 'ε', { b: 700, f: TONES.info.text, m: 1 }));
  S.path(
    `${range(n + 1, i => `M${P(W, (i + 1) * H)}h${P(m * W)}`).join('')}${range(m + 1, j => `M${P((j + 1) * W, H)}v${P(n * H)}`).join('')}`,
    { s: C.rule, w: 1, l: 'back' }, [0, 0, (m + 1) * W, (n + 1) * H]
  );
  T.forEach((r, i) => {
    S.on(n <= 11 ? i + 1 : 0, () => r.forEach((q, j) => {
      const hit = on.get(`${i},${j}`);
      if (hit !== undefined)
        S.on(n <= 11 ? n + 1 : 0, () => S.rect((j + 1) * W + 1, (i + 1) * H + 1, W - 2, H - 2, {
          f: hit ? TONES.ok.soft : TONES.warn.soft, s: hit ? TONES.ok.line : TONES.warn.line, w: 1.4, r: 4, l: 'back'
        }));
      S.text((j + 1.5) * W, (i + 1.5) * H, q, { z: 12.5, b: hit !== undefined ? 700 : 0, f: C.ink });
    }));
    if (n <= 11)
      S.step(
        i ? tr(`填 ${A[i]} 这一行`, `Fill row ${A[i]}`) : tr('第一行是边界', 'The first row is the base'),
        i ? names.row(T, i) : names.base
      );
  });
  if (n <= 11) S.step(tr('从右下角往回走', 'Walk back from the corner'), names.back);
  return T;
}
def('lcs longestcommonsubsequence 最长公共子序列', (d, o, S) => {
  const [a, b] = (Array.isArray(d) ? d : [d.a, d.b]).map(q => [...String(q ?? '')]);
  if (!a?.length || !b?.length || a.length > 12 || b.length > 14) return false;
  let word = '';
  dpTable(
    S, a, b,
    (T, i, j) => (!i || !j ? 0 : a[i - 1] === b[j - 1] ? T[i - 1][j - 1] + 1 : Math.max(T[i - 1][j], T[i][j - 1])),
    T => {
      const p = [];
      let i = a.length, j = b.length;
      while (i && j) {
        const same = a[i - 1] === b[j - 1];
        p.push([i, j, same]);
        if (same) { word = a[i - 1] + word; i--; j--; } else if (T[i - 1][j] >= T[i][j - 1]) i--; else j--;
      }
      return p;
    },
    {
      base: tr('和空串没有公共部分，全是 0。', 'Nothing in common with the empty string: all 0.'),
      row: () => tr('字符相同：左上角 +1；不同：取上和左的较大者。', 'Same letter: diagonal + 1. Different: the larger of up and left.'),
      back: tr('每次遇到绿色就收下一个字符。', 'Every green cell contributes one letter.')
    }
  );
  facts(S, [[tr('最长公共子序列', 'Longest common subsequence'), word || '∅'], [tr('长度', 'Length'), fmt([...word].length)]]);
  return true;
});
def('edit editdistance levenshtein 编辑距离', (d, o, S) => {
  const [a, b] = (Array.isArray(d) ? d : [opt(d, 'a', 'from'), opt(d, 'b', 'to')]).map(q => [...String(q ?? '')]);
  if (!a?.length || !b?.length || a.length > 12 || b.length > 14) return false;
  const ops = [];
  const T = dpTable(
    S, a, b,
    (T, i, j) => (!i ? j
      : !j ? i
      : a[i - 1] === b[j - 1] ? T[i - 1][j - 1]
      : 1 + Math.min(T[i - 1][j - 1], T[i - 1][j], T[i][j - 1])),
    T => {
      const p = [];
      let i = a.length, j = b.length;
      while (i || j) {
        const same = i && j && a[i - 1] === b[j - 1] && T[i][j] === T[i - 1][j - 1];
        p.push([i, j, Boolean(same)]);
        if (same) {
          i--;
          j--;
        } else if (i && j && T[i][j] === T[i - 1][j - 1] + 1) {
          ops.unshift(`${a[i - 1]}→${b[j - 1]}`);
          i--;
          j--;
        } else if (i && T[i][j] === T[i - 1][j] + 1) {
          ops.unshift(tr(`删 ${a[i - 1]}`, `drop ${a[i - 1]}`));
          i--;
        } else {
          ops.unshift(tr(`加 ${b[j - 1]}`, `add ${b[j - 1]}`));
          j--;
        }
      }
      p.push([0, 0, true]);
      return p;
    },
    {
      base: tr('空串变成前 j 个字符，要加 j 次。', 'Turning nothing into j letters takes j insertions.'),
      row: () => tr('字符相同：抄左上角；不同：三个邻居最小值 +1。', 'Same letter: copy the diagonal. Different: smallest neighbour + 1.'),
      back: tr('橙色格子是一次修改。', 'Each amber cell is one edit.')
    }
  );
  facts(S, [[tr('编辑距离', 'Edit distance'), fmt(T[a.length][b.length])], [tr('操作', 'Edits'), ops.join(tr('，', ', '))]]);
  return true;
});
def('knapsack 背包 01背包 背包问题', (d, o, S) => {
  const items = (isObj(d) && !d.items ? Object.entries(d).map(([k, v]) => [k, ...[].concat(v)])
      : isObj(d) ? d.items
      : d).map((q, i) => {
      const r = Array.isArray(q) ? q : [str(q), opt(q, 'weight', 'w'), opt(q, 'value', 'v')];
      return typeof r[0] === 'string' && r.length > 2 ? { k: r[0], w: num(r[1]), v: num(r[2]) }
        : { k: tr(`物品${i + 1}`, `Item ${i + 1}`), w: num(r[0]), v: num(r[1]) };
    }),
    cap = num(opt(isObj(d) && d.items ? { ...o, ...d } : o, 'cap', 'capacity', 'W', 'size') ?? 10);
  if (!items.length || items.length > 8 || !Number.isInteger(cap) || cap < 0 || cap > 16
      || items.some(q => !Number.isSafeInteger(q.w) || !(q.w > 0) || !isNum(q.v))) return false;
  const T = [Array(cap + 1).fill(0)];
  items.forEach((q, i) => T.push(range(cap + 1, c => Math.max(T[i][c], c >= q.w ? T[i][c - q.w] + q.v : 0))));
  function pack(capacity) {
    const chosen = [];
    let c = capacity;
    for (let i = items.length; i; i--) {
      if (T[i][c] !== T[i - 1][c]) { chosen.unshift(i - 1); c -= items[i - 1].w; }
    }
    return chosen;
  }
  const take = pack(cap);
  const rows = [
    [tr('容量', 'Capacity'), ...range(cap + 1)], [tr('不选', 'None'), ...T[0]],
    ...items.map((q, i) => [`${q.k} (${q.w}, ${q.v})`, ...T[i + 1]])
  ];
  const cellWidth = Math.max(30, ...T.flat().map(q => measureTextWidth(fmt(q), 12.5) + 14));
  const grid = table(S, 0, 0, rows, {
    cw: [Math.max(...rows.map(r => measureTextWidth(str(r[0]), 12.5))) + 22, ...range(cap + 1, () => cellWidth)], ch: 28,
    z: 12.5, side: true
  });
  if (cap > 0) {
    const width = grid.w / cap;
    S.rect(0, -47, grid.w, 30, { f: C.paper, s: C.rule2, r: 4 });
    let at = 0;
    // Draw each item once. A slider change only repositions the chosen
    // items. The weight scale and table remain fixed across capacities.
    for (const [idx, item] of items.entries()) {
      if (item.w > cap) continue;
      const dx = item.w * width, t = toneAt(idx), selected = take.includes(idx);
      S.tag(`data-vitem="${idx} ${item.w} ${grid.ch}" transform="translate(${P(selected ? at : 0)} 0)" opacity="${+selected}"`, () => {
        S.rect(1, -47, dx - 2, 30, { f: t.soft, s: t.line, r: 4 });
        const label = `${item.k} · ${item.w}`, fits = measureTextWidth(label, 13) < dx - 12;
        S.text(dx / 2, -32, fits ? label : item.w, { b: 700, f: t.text });
      });
      if (selected) at += dx;
    }
    if (cap > 1) S.path(range(cap - 1, j => `M${P(width * (j + 1), -17)}v-5`).join(''), { s: C.ink3, w: 1 });
    const names = chosen => chosen.map(i => items[i].k).join(' + ') || '∅';
    const chosen = range(cap + 1, c => pack(c));
    // The mask refers to item indices, so equally named items remain distinct.
    S.probe(tr('容量', 'Capacity'), chosen.map((set, c) => [
      grid.xs[c + 1] + cellWidth / 2, grid.h + 10,
      `${c}  ·  ${names(set)}  →  ${fmt(T.at(-1)[c])}`, set.reduce((bits, i) => bits | (1 << i), 0), grid.w
    ]), cap, '', 'pack');
    S.tag('data-vref="original"', () => {
      let col = cap;
      for (let i = items.length - 1; i >= 0; i--) {
        if (take.includes(i)) {
          S.rect(grid.xs[col + 1] + 2, (i + 2) * grid.ch + 2, cellWidth - 4, grid.ch - 4, { s: toneAt(i).line, w: 2, r: 4 });
          col -= items[i].w;
        }
      }
    });
    S.grow(0, grid.h + 16);
  }
  facts(S, [
    [tr(`容量 ${cap} 时最大价值`, `Best value at capacity ${cap}`), fmt(T.at(-1)[cap])], [tr('选', 'Take'), take.map(i => items[i].k).join(' + ') || '∅'],
    [tr('括号里', 'In brackets'), tr('重量，价值', 'weight, value')]
  ]);
  return true;
});

/* ----------------------------------------------------------------- logic */
const LOGIC = [
  [/<->|<=>|↔|⇔|\biff\b/gi, '='], [/->|=>|→|⇒|\bimplies\b/gi, '>'], [/∧|&&|&|\band\b|且|·|\*/gi, '&'],
  [/∨|\|\||\||\bor\b|或|\+/gi, '|'], [/⊕|\bxor\b|异或|\^/gi, '^'], [/¬|!|~|\bnot\b|非/gi, '!']
];
export function parseLogic(src) {
  let s = String(src);
  LOGIC.forEach(([re, c]) => { s = s.replace(re, ` ${c} `); });
  s = s.replace(/([A-Za-z)])\s*[’']/g, "$1'");
  const toks = (s.match(/[A-Za-z]\w*|[01]|[=>&|^!()']/g) || []).flatMap(t =>
    (/^(?:[A-Z]{2,5}|[pqrs]{2,4}|[xyz]{2,3})$/.test(t) ? [...t] : [t]));
  let i = 0;
  const PREC = { '=': 1, '>': 2, '|': 3, '^': 4, '&': 5 }, SHOW = { '=': '↔', '>': '→', '|': '∨', '^': '⊕', '&': '∧' };
  const atom = () => {
    const t = toks[i++];
    let e;
    if (t === '!') { const a = atom(); return { op: '!', a, s: `¬${a.op && a.op !== '!' ? `(${a.s})` : a.s}` }; }
    if (t === '(') {
      e = expr(0);
      if (toks[i++] !== ')') throw 0;
      e = { ...e, par: true };
    } else if (t && /^[A-Za-z]/.test(t))
      e = { v: t, s: t };
    else if (t === '0' || t === '1') e = { k: t === '1', s: t }; else throw 0;
    while (toks[i] === "'") { i++; e = { op: '!', a: e, s: `¬${e.op && e.op !== '!' ? `(${e.s})` : e.s}` }; }
    return e;
  };
  const expr = min => {
    let l = atom();
    for (;;) {
      let op = toks[i];
      if (op && (/^[A-Za-z(!]/.test(op))) op = '&&';
      const p = PREC[op === '&&' ? '&' : op];
      if (!p || p < min) return l;
      if (op !== '&&') i++; else op = '&';
      const r = expr(op === '>' ? p : p + 1),
        w = (e, side) => (e.op && e.op !== '!'
            && (PREC[e.op] < p
              || (PREC[e.op] === p
                && (op === '>' || op === '=' ? side === 'l' || e.op !== op : side === 'r' && e.op !== op)))
          ? `(${e.s})`
          : e.s);
      l = { op, a: l, b: r, s: `${w(l, 'l')} ${SHOW[op]} ${w(r, 'r')}` };
    }
  };
  try { const t = expr(0); return i === toks.length ? t : null; } catch { return null; }
}
export const evalLogic = (t, env) => (t.v ? Boolean(env[t.v])
  : t.k !== undefined ? t.k
  : t.op === '!' ? !evalLogic(t.a, env)
  : (([a, b]) => ({ '&': a && b, '|': a || b, '^': a !== b, '>': !a || b, '=': a === b })[t.op])(
      [evalLogic(t.a, env), evalLogic(t.b, env)]
    ));
export const logicVars = (t, out = new Set()) => {
  if (t.v) out.add(t.v);
  if (t.a) logicVars(t.a, out);
  if (t.b) logicVars(t.b, out);
  return out;
};
def('truth truthtable 真值表', (d, o, S) => {
  const exprs = (Array.isArray(d) ? d : [d]).map(q => parseLogic(str(q, 120)));
  if (!exprs.length || exprs.some(e => !e)) return false;
  const vars = [...new Set(exprs.flatMap(e => [...logicVars(e)]))].sort(), n = vars.length;
  if (!n || n > 4) return false;
  const parts = [];
  const go = t => { if (!t.op) return; go(t.a); if (t.b) go(t.b); if (!parts.some(q => q.s === t.s)) parts.push(t); };
  exprs.forEach(go);
  const main = new Set(exprs.map(e => e.s)), cols = parts.length > 6 ? exprs : parts,
    bit = o.symbols === 'TF' || /T/.test(str(o.style)) ? ['F', 'T'] : ['0', '1'];
  const envs = range(2 ** n, k => Object.fromEntries(vars.map((v, j) => [v, Boolean((k >> (n - 1 - j)) & 1)]))),
    rows = [
      [...vars, ...cols.map(c => c.s)],
      ...envs.map(e => [...vars.map(v => bit[Number(e[v])]), ...cols.map(c => bit[Number(evalLogic(c, e))])])
    ];
  table(S, 0, 0, rows, {
    ch: 27,
    tint: (i, j) => {
      const c = cols[j - n];
      return c && main.has(c.s) ? (i === 0 ? TONES.info : evalLogic(c, envs[i - 1]) ? TONES.ok : TONES.danger) : null;
    }
  });
  const verdict = exprs.map(e => {
    const v = envs.map(q => evalLogic(e, q));
    return v.every(Boolean) ? tr('永真式', 'a tautology') : v.some(Boolean) ? null : tr('矛盾式', 'a contradiction');
  });
  facts(S, [
    exprs.length === 2
      && [
        `${exprs[0].s}  ·  ${exprs[1].s}`,
        envs.every(e => evalLogic(exprs[0], e) === evalLogic(exprs[1], e))
          ? tr('每一行都相同：等价', 'equal in every row: equivalent')
          : tr('有行不同：不等价', 'some rows differ: not equivalent')
      ],
    ...verdict.map((v, i) => v && [exprs[i].s, v])
  ]);
  return true;
});
def('kmap karnaugh 卡诺图', (d, o, S) => {
  const named = opt(of(d, o), 'vars', 'variables');
  let vars = (typeof named === 'string' && /^[A-Za-z]{2,4}$/.test(named) ? [...named] : list(named ?? [])).map(
      q => str(q)
    ),
    on;
  const src = isObj(d) ? opt(d, 'minterms', 'expr', 'ones') : d;
  if (Array.isArray(src) || /^[\d,\s]+$/.test(String(src))) {
    on = new Set(nums(src));
    const n = vars.length || Math.max(2, Math.ceil(Math.log2(Math.max(...on) + 1)));
    vars = range(n, i => vars[i] || 'ABCD'[i]);
  } else {
    const t = parseLogic(str(src));
    if (!t) return false;
    vars = [...logicVars(t)].sort();
    on = new Set(range(2 ** vars.length).filter(k => evalLogic(
      t, Object.fromEntries(vars.map((v, j) => [v, (k >> (vars.length - 1 - j)) & 1]))
    )));
  }
  const n = vars.length, dc = new Set(nums(opt(o, 'dontcare', 'dc', 'x') ?? []));
  if (n < 2 || n > 4 || !on.size) return false;
  const rv = n >> 1, cv = n - rv, gray = k => range(2 ** k, i => i ^ (i >> 1)), R = gray(rv), K = gray(cv), z = 46,
    bits = (v, k) => v.toString(2).padStart(k, '0');
  // Quine–McCluskey, then a greedy cover: essential primes first.
  let terms = [...on, ...dc].map(v => ({ v, m: 0 })), primes = [];
  while (terms.length) {
    const next = new Map(), used = new Set();
    terms.forEach((a, i) => terms.forEach((b, j) => {
      if (j <= i || a.m !== b.m) return;
      const x = a.v ^ b.v;
      if (x && !(x & (x - 1))) {
        used.add(i);
        used.add(j);
        next.set(`${a.v & b.v},${a.m | x}`, { v: a.v & b.v, m: a.m | x });
      }
    }));
    terms.forEach((t, i) => { if (!used.has(i) && !primes.some(p => p.v === t.v && p.m === t.m)) primes.push(t); });
    terms = [...next.values()];
  }
  const cov = (p, k) => (k & ~p.m) === (p.v & ~p.m), size = p => bits(p.m, n).split('1').length - 1, left = new Set(on),
    pick = [];
  for (const k of on) {
    const c = primes.filter(p => cov(p, k));
    if (c.length === 1 && !pick.includes(c[0])) pick.push(c[0]);
  }
  pick.forEach(p => left.forEach(k => cov(p, k) && left.delete(k)));
  while (left.size) {
    const p = primes.filter(q => !pick.includes(q)).sort((a, b) =>
      [...left].filter(k => cov(b, k)).length - [...left].filter(k => cov(a, k)).length || size(b) - size(a))[0];
    pick.push(p);
    left.forEach(k => cov(p, k) && left.delete(k));
  }
  const name = p =>
    vars.map((v, j) => { const b = 1 << (n - 1 - j); return p.m & b ? '' : p.v & b ? v : `${v}′`; }).join('') || '1';
  S.path(
    `${range(R.length + 1, i => `M${P(0, i * z)}h${P(K.length * z)}`).join('')}${range(K.length + 1, j => `M${P(j * z, 0)}v${P(R.length * z)}`).join('')}`,
    { s: C.rule2, w: 1.2 }, [0, 0, K.length * z, R.length * z]
  );
  S.line([[0, 0], [-44, -36]], { s: C.rule2, w: 1.2 });
  S.text(-22, -34, vars.slice(rv).join(''), { a: 'l', b: 700 });
  S.text(-28, -8, vars.slice(0, rv).join(''), { b: 700, a: 'r' });
  K.forEach((c, j) => S.text((j + 0.5) * z, -20, bits(c, cv), { z: 12.5, f: C.ink2 }));
  R.forEach((r, i) => S.text(-16, (i + 0.5) * z, bits(r, rv), { z: 12.5, f: C.ink2, a: 'r' }));
  R.forEach((r, i) => K.forEach((c, j) => {
    const k = (r << cv) | c;
    S.text((j + 0.5) * z, (i + 0.5) * z, on.has(k) ? 1 : dc.has(k) ? '×' : 0, {
      z: on.has(k) ? 16 : 13, b: on.has(k) ? 700 : 0, f: on.has(k) ? C.head : C.ink3
    });
  }));
  const runs = (axis, inside) => {
    const len = axis.length, hit = axis.map(inside);
    if (hit.every(Boolean)) return [[0, len, 0, 0]];
    const out = [];
    let i = 0;
    while (i < len) {
      if (!hit[i]) { i++; continue; }
      let k = i;
      while (k < len && hit[k]) k++;
      out.push([i, k, 0, 0]);
      i = k;
    }
    if (out.length === 2 && out[0][0] === 0 && out[1][1] === len) { out[0][2] = 1; out[1][3] = 1; }
    return out;
  };
  pick.forEach((p, q) => {
    const t = toneAt(q), g = 4 + (q % 4) * 2.6;
    for (const [i0, i1, ot, ob] of runs(R, r => ((r << cv) & ~p.m & (((1 << rv) - 1) << cv)) === (p.v & ~p.m & (((1 << rv) - 1) << cv))))
      for (const [j0, j1, ol, or] of runs(K, c => (c & ~p.m & ((1 << cv) - 1)) === (p.v & ~p.m & ((1 << cv) - 1))))
        S.rect(
          j0 * z + (ol ? -9 : g), i0 * z + (ot ? -9 : g), (j1 - j0) * z + (ol ? 9 : -g) + (or ? 9 : -g),
          (i1 - i0) * z + (ot ? 9 : -g) + (ob ? 9 : -g), { s: t.line, w: 2.2, r: 12 }
        );
  });
  legend(S, K.length * z / 2, R.length * z + 24, pick.map((p, q) => [name(p), toneAt(q), 'line']));
  facts(S, [[tr('化简结果', 'Simplified'), `${str(o.name) || 'F'} = ${pick.map(name).join(' + ')}`]]);
  return true;
});

/* ------------------------------------------------------------- genetics */
def('punnett punnettsquare genetics 棋盘格 庞纳特方格 遗传棋盘 杂交', (d, o, S) => {
  const [a, b] = (Array.isArray(d) ? d : str(d).split(/\s*[x×X✕*,，]\s*/)).map(q => str(q));
  if (!a || !b) return false;
  const X = /\^|X.*Y|Y/.test(a + b) && /X/.test(a + b),
    genes = g => (X ? [g.match(/[XY](?:\^?[A-WZa-wz]|[ᴬᴮᵃᵇ])?/g) || []]
      : (g.match(/([A-Za-z])([A-Za-z])/g) || []).map(q => [...q])),
    ga = genes(a), gb = genes(b);
  if (!ga.length || ga.length !== gb.length || ga.length > 2 || ga.concat(gb).some(g => g.length !== 2)) return false;
  const gametes = g => { const all = g.length === 1 ? g[0] : g[0].flatMap(p => g[1].map(q => p + q)); return all; },
    A = gametes(ga), B = gametes(gb),
    pretty = g => g.replace(/\^/g, '').replace(/([XY])([a-zA-Z])/g, (_, c, e) =>
      c + ({ A: 'ᴬ', B: 'ᴮ', D: 'ᴰ', H: 'ᴴ', a: 'ᵃ', b: 'ᵇ', d: 'ᵈ', h: 'ʰ' }[e] || e)),
    order = q => [...q].sort((x, y) => x.toLowerCase().localeCompare(y.toLowerCase()) || (x < y ? -1 : 1)),
    join = (p, q) => (X ? [p, q].sort((x, y) => (x[0] === 'Y') - (y[0] === 'Y') || (x < y ? -1 : 1)).join('')
      : range(p.length, i => order(p[i] + q[i]).join('')).join(''));
  const w = ga.length > 1 ? 62 : 74, h = ga.length > 1 ? 40 : 50, geno = new Map(), pheno = new Map(),
    dominant = q => (X
      ? `${q.includes('Y') ? '♂' : '♀'} ${/[A-Z]/.test(q.replace(/[XY^]/g, '')) ? tr('显性', 'dominant') : tr('隐性', 'recessive')}`
      : range(ga.length, i => {
          const p = q.slice(i * 2, i * 2 + 2), c = p[0];
          return /[A-Z]/.test(p) ? `${c.toUpperCase()}_` : p;
        }).join('')),
    names = isObj(o.traits) ? o.traits : {}, cells = B.map(q => A.map(p => join(p, q)));
  cells.flat().forEach(q => {
    geno.set(q, (geno.get(q) || 0) + 1);
    pheno.set(dominant(q), (pheno.get(dominant(q)) || 0) + 1);
  });
  const kindsOf = [...pheno.keys()].sort((x, y) => pheno.get(y) - pheno.get(x));
  A.forEach((g, j) => S.text((j + 0.5) * w, -14, pretty(g), { b: 700, z: 14, f: TONES.info.text }));
  B.forEach((g, i) => S.text(-14, (i + 0.5) * h, pretty(g), { b: 700, z: 14, f: TONES.accent.text, a: 'r' }));
  cells.forEach((r, i) => r.forEach((q, j) => {
    const t = toneAt(kindsOf.indexOf(dominant(q)) + 2);
    S.rect(j * w + 1.5, i * h + 1.5, w - 3, h - 3, { f: t.soft, s: t.line, w: 1.1, r: 6 });
    S.text((j + 0.5) * w, (i + 0.5) * h, pretty(q), { b: 600, z: 14, f: t.text });
  }));
  S.text(A.length * w / 2, -36, `${tr('亲本', 'Parent')} ${pretty(a)}`, { z: 12, f: C.ink2 });
  S.text(-20, -14, pretty(b), { z: 12, f: C.ink2, a: 'r' });
  const reduce = m => {
    const g = m.reduce((x, y) => { while (y) [x, y] = [y, x % y]; return x; });
    return m.map(q => q / g).join(' : ');
  };
  facts(S, [
    [
      tr('表型比', 'Phenotypes'),
      `${kindsOf.map(k => str(names[k]) || k).join(' : ')} = ${reduce(kindsOf.map(k => pheno.get(k)))}`
    ],
    geno.size < 5
      && [tr('基因型比', 'Genotypes'), `${[...geno.keys()].map(pretty).join(' : ')} = ${reduce([...geno.values()])}`]
  ]);
  return true;
});

/* ------------------------------------------------------- bits and packets */
const bitRow = (S, y, bits, { x = 0, z = 28, tint = () => TONES.neutral, names } = {}) => bits.forEach(
  (b, i) => {
    const t = tint(i, b);
    S.rect(x + i * z, y, z, 28, { f: t.soft, s: C.rule2, w: 1 });
    S.text(x + (i + 0.5) * z, y + 14, b, { b: 700, m: 1, f: t.text });
    if (names) S.text(x + (i + 0.5) * z, y - 10, names[i], { z: 11, f: C.ink2 });
  }
);
def('bits binary bitwise twoscomplement 二进制 位运算 补码', (d, o, S) => {
  const list0 = Array.isArray(d) ? d
      : /[&|^~]|<<|>>/.test(str(d)) ? str(d).split(/\s*(<<|>>|[&|^~])\s*/).filter(Boolean)
      : [d],
    OPS = /^(&|\||\^|~|<<|>>|and|or|xor|not)$/i, op = list0.find(q => OPS.test(str(q))),
    vals = list0.filter(q => !OPS.test(str(q))).map(q => (/^0b[01]+$/i.test(q) ? parseInt(String(q).slice(2), 2)
      : typeof q === 'string' && /^[01][01\s]+$/.test(q.trim()) ? parseInt(q.replace(/\s/g, ''), 2)
      : /^0x/i.test(q) ? parseInt(q, 16)
      : num(q)));
  if (!vals.length || vals.some(q => !Number.isInteger(q))) return false;
  const signed = vals.some(q => q < 0) || /^(~|not)$/i.test(op || ''),
    n = num(opt(o, 'width', 'size')) || (Math.max(...vals.map(Math.abs)) > (signed ? 127 : 255) ? 16 : 8);
  if (n > 16) return false;
  const mask = 2 ** n - 1, z = n > 8 ? 24 : 32, row = v => range(n, i => ((v & mask) >> (n - 1 - i)) & 1), W = n * z,
    names = range(n, i => (signed && i === 0 ? `−${2 ** (n - 1)}` : n > 8 ? n - 1 - i : 2 ** (n - 1 - i)));
  if (!op) {
    const v = vals[0], b = row(v);
    bitRow(S, 0, b, { z, names, tint: (i, q) => (q ? TONES.info : TONES.neutral) });
    const parts = b.map((q, i) => (q ? (signed && i === 0 ? -(2 ** (n - 1)) : 2 ** (n - 1 - i)) : 0)).filter(Boolean);
    facts(S, [
      [tr('相加', 'Sum'), `${parts.map(q => fmt(q)).join(' + ') || 0} = ${fmt(v)}`],
      ['HEX', `0x${(v & mask).toString(16).toUpperCase()}`],
      signed && [tr('补码', 'Two’s complement'), tr('最高位的权是负的', 'the top bit weighs negative')]
    ]);
    return true;
  }
  const k = op.toLowerCase(),
    f = {
      '&': (a, b) => a & b, and: (a, b) => a & b, '|': (a, b) => a | b, or: (a, b) => a | b, '^': (a, b) => a ^ b,
      xor: (a, b) => a ^ b, '~': a => ~a, not: a => ~a, '<<': (a, b) => a << b, '>>': (a, b) => a >> b
    }[k],
    shift = /<<|>>/.test(k), res = f(vals[0], vals[1]),
    rows = shift || vals.length === 1 ? [vals[0]] : vals.filter(atMost(2)),
    show = v => { const u = v & mask; return signed && u > mask >> 1 ? u - mask - 1 : u; };
  rows.forEach((v, i) => {
    bitRow(S, i * 36, row(v), { z, names: i ? null : names, tint: (_, q) => (q ? TONES.info : TONES.neutral) });
    S.text(-10, i * 36 + 14, fmt(v), { a: 'r', b: 700, m: 1 });
  });
  const y = rows.length * 36 + 16;
  S.text(-10, y - 9, shift ? `${k} ${vals[1]}` : k.toUpperCase(), { a: 'r', z: 12, b: 700, f: TONES.accent.text });
  S.path(`M${P(-34, y - 1)}H${P(W)}`, { s: C.ink2, w: 1.4 }, [-34, y, W, y]);
  bitRow(S, y + 6, row(res), { z, tint: (_, q) => (q ? TONES.ok : TONES.neutral) });
  S.text(-10, y + 20, fmt(show(res)), { a: 'r', b: 700, m: 1, f: TONES.ok.text });
  facts(S, [{
    '&': tr('两位都是 1 才得 1', '1 only where both are 1'), '|': tr('有一位是 1 就得 1', '1 where either is 1'),
    '^': tr('两位不同才得 1', '1 where they differ'), '~': tr('每一位取反', 'every bit flips'),
    '<<': tr(`左移 ${vals[1]} 位，相当于乘 ${2 ** vals[1]}`, `Left by ${vals[1]}: multiplies by ${2 ** vals[1]}`),
    '>>': tr(
      `右移 ${vals[1]} 位，相当于除以 ${2 ** vals[1]} 取整`, `Right by ${vals[1]}: divides by ${2 ** vals[1]}, rounding down`
    )
  }[{ and: '&', or: '|', xor: '^', not: '~' }[k] || k]]);
  return true;
});
def('float ieee754 floatingpoint 浮点数 浮点', (d, o, S) => {
  const v = num(Array.isArray(d) ? d[0] : d);
  if (!isNum(v)) return false;
  const dbl = num(o.bits) === 64, buf = new DataView(new ArrayBuffer(8));
  if (dbl) buf.setFloat64(0, v); else buf.setFloat32(0, v);
  const n = 32, all = dbl ? null : range(n, i => (buf.getUint32(0) >>> (31 - i)) & 1);
  if (dbl) return false;
  const z = 17, y = 0;
  all.forEach((b, i) => {
    const t = i === 0 ? TONES.accent : i < 9 ? TONES.info : TONES.teal;
    S.rect(i * z, y, z, 26, { f: t.soft, s: C.rule2, w: 0.8 });
    S.text((i + 0.5) * z, y + 13, b, { z: 12, b: 700, m: 1, f: t.text });
  });
  const e = parseInt(all.slice(1, 9).join(''), 2), f = parseInt(all.slice(9).join(''), 2);
  [
    [0, 1, tr('符号', 'Sign'), all[0] ? '−' : '+', TONES.accent],
    [1, 9, tr('指数', 'Exponent'), `${e} − 127 = ${fmt(e - 127)}`, TONES.info],
    [9, 32, tr('尾数', 'Fraction'), fmt(1 + f / 2 ** 23, 7), TONES.teal]
  ].forEach(([a, b, k, q, t]) => {
    S.path(`M${P(a * z + 2, 33)}v5h${P((b - a) * z - 4)}v-5`, { s: t.line, w: 1.4 });
    const x = a === 0 ? z / 2 : (a + b) / 2 * z;
    S.text(x, 50, k, { z: 12, b: 700, f: t.text });
    S.text(x, 67, q, { z: 12, f: C.ink2 });
  });
  const back = buf.getFloat32(0);
  facts(S, [
    [
      tr('值', 'Value'),
      `${all[0] ? '−' : ''}${fmt(1 + f / 2 ** 23, 7)} × 2${[...String(e - 127)].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c] ?? '⁻').join('')} = ${String(back).replace('-', '−')}`
    ],
    back !== v && [tr('存不准，误差', 'Not exact, off by'), fmt(back - v)]
  ]);
  return true;
});
def('subnet cidr ip 子网 子网掩码 子网划分', (d, o, S) => {
  const m = /(\d+)\.(\d+)\.(\d+)\.(\d+)\s*\/\s*(\d+)/.exec(str(d));
  if (!m) return false;
  const oct = m.slice(1, 5).map(Number), p = Number(m[5]);
  if (oct.some(q => q > 255) || p > 32) return false;
  const ip = oct.reduce((a, b) => a * 256 + b, 0), size = 2 ** (32 - p), net = Math.floor(ip / size) * size,
    dot = v => range(4, i => Math.floor(v / 256 ** (3 - i)) % 256).join('.'), z = 15,
    bit = i => Math.floor(ip / 2 ** (31 - i)) % 2, X = i => i * z + Math.floor(i / 8) * 12;
  range(32, i => {
    const t = i < p ? TONES.info : TONES.accent;
    S.rect(X(i), 0, z, 26, { f: t.soft, s: C.rule2, w: 0.8 });
    S.text(X(i) + z / 2, 13, bit(i), { z: 12, m: 1, b: 700, f: t.text });
  });
  oct.forEach((q, i) => S.text(X(i * 8 + 3) + z, -13, q, { b: 700, z: 14 }));
  const br = (a, b, k, t) => {
    if (b <= a) return;
    const x1 = X(a) + 1, x2 = X(b - 1) + z - 1;
    S.path(`M${P(x1, 33)}v5H${P(x2)}v-5`, { s: t.line, w: 1.4 });
    S.text((x1 + x2) / 2, 50, k, { z: 12, b: 600, f: t.text });
  };
  br(0, p, tr(`网络号 ${p} 位`, `Network, ${p} bits`), TONES.info);
  br(p, 32, tr(`主机号 ${32 - p} 位`, `Host, ${32 - p} bits`), TONES.accent);
  facts(S, [
    [tr('网络地址', 'Network'), dot(net)], [tr('广播地址', 'Broadcast'), dot(net + size - 1)],
    [tr('掩码', 'Mask'), dot(2 ** 32 - size)],
    [tr('可用主机', 'Usable hosts'), p > 30 ? fmt(size) : `${dot(net + 1)} – ${dot(net + size - 2)} (${fmt(size - 2)})`]
  ]);
  return true;
});
def('packet frameformat header 报文 数据包 报文格式 帧格式', (d, o, S) => {
  const f = pairs(d).map(q => [str(q[0]), Math.max(1, num(q[1]) || 8), str(q[2] ?? '')]);
  if (!f.length || f.length > 24) return false;
  const per = num(opt(o, 'width', 'row')) || 32, z = 15.5, H = 36;
  let at = 0;
  range(per / 8 + 1, i => S.text(i * 8 * z, -10, i * 8, { z: 11, f: C.ink2 }));
  f.forEach(([k, n], i) => {
    const t = toneAt(i);
    let left = n, first = true;
    if (left > per && at % per === 0) {
      const rows = Math.min(2, Math.ceil(left / per)), y = Math.floor(at / per) * H;
      S.rect(0, y, per * z, rows * H, { f: t.soft, s: t.line, w: 1.2 });
      S.text(per * z / 2, y + rows * H / 2, `${k} (${n})`, { b: 600, f: t.text });
      at += rows * per;
      return;
    }
    while (left > 0) {
      const c = at % per, take = Math.min(left, per - c), w = take * z, y = Math.floor(at / per) * H;
      S.rect(c * z, y, w, H, { f: t.soft, s: t.line, w: 1.2 });
      if (first) {
        const name = measureTextWidth(`${k} (${n})`, 12) < w - 6 ? [`${k} (${n})`]
          : measureTextWidth(k, 12) < w - 4 ? [k, n]
          : wrapText(k, Math.max(20, w - 2), 11, 2);
        name.forEach((q, j) => S.text(
          c * z + w / 2, y + H / 2 + (j - (name.length - 1) / 2) * 13.5, q,
          { z: name.length > 1 ? 11 : 12, b: j && name.length === 2 && isNum(q) ? 0 : 600, f: t.text }
        ));
      }
      first = false;
      at += take;
      left -= take;
    }
  });
  return true;
});
def('hash hashtable hashmap 哈希表 散列表 哈希', (d, o, S) => {
  const src = of(d, o), keys = nums(isObj(d) ? opt(d, 'keys', 'insert', 'values') : d).filter(atMost(16)),
    n = num(opt(src, 'size', 'mod', 'm', 'buckets')) || Math.max(5, keys.length + 1),
    probe = /linear|open|probe|线性|开放/i.test(str(opt(src, 'mode', 'method', 'collision')));
  if (!keys.length || !(n >= 1 && n <= 16) || ![n, ...keys].every(Number.isInteger)) return false;
  const H = 34, z = 44, chain = range(n, () => []);
  if (probe && keys.length > n) return false;
  const slots = Array(n).fill(null);
  range(n, i => {
    S.rect(0, i * H, z, H - 4, { f: C.sheet, s: C.rule2, w: 1.2, r: 4 });
    S.text(-12, i * H + 15, i, { a: 'r', z: 12, f: C.ink2 });
  });
  keys.forEach((k, i) => {
    const h = ((k % n) + n) % n;
    S.on(i + 1, () => {
      if (probe) {
        let p = h, hop = 0;
        while (slots[p] !== null) { p = (p + 1) % n; hop++; }
        slots[p] = k;
        S.rect(1, p * H + 1, z - 2, H - 6, { f: (hop ? TONES.warn : TONES.info).soft, r: 4 });
        S.text(z / 2, p * H + 15, k, { b: 700, f: (hop ? TONES.warn : TONES.info).text });
        S.step(
          tr(`插入 ${k}`, `Insert ${k}`),
          `${k} mod ${n} = ${h}${hop ? tr(`，被占了，往后找 ${hop} 格到 ${p}。`, `; taken, so step ${hop} to slot ${p}.`) : tr('，空位，直接放。', '; free, so it goes there.')}`
        );
      } else {
        const j = chain[h].length, x = z + 26 + j * 66, y = h * H + 15;
        chain[h].push(k);
        S.line([[j ? x - 26 + 6 : z - 12, y], [x - 1, y]], { s: C.ink3, w: 1.4, e: 7 });
        S.rect(x, y - 14, 42, 28, {
          f: (j ? TONES.warn : TONES.info).soft, s: (j ? TONES.warn : TONES.info).line, w: 1.3, r: 6
        });
        S.text(x + 21, y, k, { b: 700, f: (j ? TONES.warn : TONES.info).text });
        S.step(
          tr(`插入 ${k}`, `Insert ${k}`),
          `${k} mod ${n} = ${h}${j ? tr(`，和 ${chain[h].slice(0, -1).join('、')} 冲突，接在链表后面。`, `; collides with ${chain[h].slice(0, -1).join(', ')}, so it joins the chain.`) : tr('，空桶。', '; empty bucket.')}`
        );
      }
    });
  });
  facts(S, [[tr('装载因子', 'Load factor'), `${keys.length} / ${n} = ${fmt(keys.length / n, 2)}`]]);
  return true;
});
def('lru pagereplacement cache fifo 页面置换 缓存 页面置换算法', (d, o, S) => {
  const src = of(d, o),
    ref = list(isObj(d) ? opt(d, 'refs', 'pages', 'access', 'sequence') : d).map(q => str(q)).filter(atMost(24)),
    n = num(opt(src, 'size', 'frames', 'capacity', 'cap', 'k')) || 3,
    how = str(opt(src, 'policy', 'method', 'algorithm', 'algo') ?? (o.fifo ? 'fifo' : 'lru')).toLowerCase();
  if (ref.length < 2 || !Number.isInteger(n) || n < 1 || n > 6) return false;
  S.called = how.toUpperCase();
  const slots = Array(n).fill(''), used = {}, came = {};
  let miss = 0;
  const W = 32, H = 30, live = ref.length <= 12;
  range(n, i => S.text(-12, (i + 1.5) * H + 6, tr(`槽 ${i + 1}`, `Slot ${i + 1}`), { a: 'r', z: 12, f: C.ink2 }));
  S.text(-12, H * 0.5, tr('访问', 'Access'), { a: 'r', z: 12, b: 700 });
  ref.forEach((p, t) => {
    const hit = slots.indexOf(p);
    let at = hit, out = '';
    if (hit < 0) {
      miss++;
      at = slots.indexOf('');
      if (at < 0) {
        const score = q => (/opt|最佳/.test(how) ? -(ref.indexOf(q, t) < 0 ? 1e9 : ref.indexOf(q, t))
          : /fifo|先进/.test(how) ? came[q]
          : used[q]);
        at = range(n).sort((a, b) => score(slots[a]) - score(slots[b]))[0];
        out = slots[at];
      }
      slots[at] = p;
      came[p] = t;
    }
    used[p] = t;
    const now = [...slots], x = t * W;
    S.on(live ? t + 1 : 0, () => {
      S.text(x + W / 2, H * 0.5, p, { b: 700 });
      now.forEach((q, i) => {
        const c = i === at ? (hit < 0 ? TONES.accent : TONES.ok) : null;
        S.rect(x + 1, (i + 1) * H + 6, W - 2, H - 2, { f: c ? c.soft : C.sheet, s: c ? c.line : C.rule, w: 1.1, r: 4 });
        S.text(x + W / 2, (i + 1.5) * H + 5, q, { b: c ? 700 : 0, f: c ? c.text : C.ink });
      });
      S.text(x + W / 2, (n + 1.5) * H + 4, hit < 0 ? '✗' : '✓', {
        b: 700, f: hit < 0 ? TONES.accent.text : TONES.ok.text
      });
    });
    if (live)
      S.step(
        `${tr('访问', 'Access')} ${p}`,
        hit < 0
          ? (out ? tr(`不在里面，换掉 ${out}。`, `Not there: replace ${out}.`)
              : tr('不在里面，放进空槽。', 'Not there: use a free slot.'))
          : tr('已经在里面，命中。', 'Already there: a hit.')
      );
  });
  facts(S, [
    [tr('算法', 'Policy'), how.toUpperCase()], [tr('缺页', 'Misses'), `${miss} / ${ref.length}`],
    [tr('命中率', 'Hit rate'), `${fmt((1 - miss / ref.length) * 100, 1)}%`]
  ]);
  return true;
});

/* ------------------------------------------------------ planning & boards */
const QUAD = [TONES.ok, TONES.info, TONES.warn, TONES.accent];
function four(S, cells, axis) {
  const W = 232, sizes = cells.map(q => q.items.map(i => wrapText(i, W - 34, 12.5, 2))),
    hs = sizes.map(q => 38 + sum(q.map(l => l.length * 16 + 4))),
    H = [Math.max(84, hs[0], hs[1]), Math.max(84, hs[2], hs[3])];
  cells.forEach((q, i) => {
    const x = (i % 2) * (W + 6), y = i < 2 ? 0 : H[0] + 6, t = QUAD[i];
    S.rect(x, y, W, H[i < 2 ? 0 : 1], { f: t.soft, s: t.line, w: 1.2, r: 9 });
    if (q.icon) S.icon(q.icon, x + 22, y + 20, 20, t);
    S.text(x + (q.icon ? 38 : 13), y + (q.icon ? 20 : 18), q.name, { a: 'l', b: 700, z: 13.5, f: t.text });
    let ty = y + (q.icon ? 43 : 40);
    sizes[i].forEach(l => {
      S.circle(x + 15, ty, 2.1, { f: t.line });
      l.forEach((s, k) => S.text(x + 23, ty + k * 16, s, { a: 'l', z: 12.5 }));
      ty += l.length * 16 + 4;
    });
  });
  if (axis) {
    S.text(W + 3, H[0] + H[1] + 24, axis[0], { z: 12, f: C.ink2 });
    S.text(-14, (H[0] + H[1]) / 2 + 3, axis[1], { z: 12, f: C.ink2, t: -90 });
  }
}
def('swot SWOT分析 态势分析', (d, o, S) => {
  const K = [['s', 'strengths', '优势'], ['w', 'weaknesses', '劣势'], ['o', 'opportunities', '机会'], ['t', 'threats', '威胁']],
    low = isObj(d) ? Object.fromEntries(Object.entries(d).map(([k, v]) => [k.toLowerCase(), v])) : null,
    names = [tr('优势 S', 'Strengths'), tr('劣势 W', 'Weaknesses'), tr('机会 O', 'Opportunities'), tr('威胁 T', 'Threats')],
    cells = K.map((k, i) => ({
      name: names[i], icon: ['trophy', 'wrench', 'rocket', 'alert'][i],
      items: list(low ? opt(low, ...k) ?? Object.values(d)[i] ?? [] : d[i] ?? []).map(q => str(q, 70)).filter(
        atMost(10)
      )
    }));
  if (cells.every(q => !q.items.length) || Object.keys(d).length > 4) return false;
  four(S, cells);
  return true;
});
def('quadrant quadrants matrix2x2 eisenhower prioritymatrix 象限 四象限 四象限图 四象限法则 优先矩阵 艾森豪威尔矩阵 2x2', (d, o, S) => {
  const src = isObj(d) ? d : {}, items = Array.isArray(d) ? d : opt(src, 'items', 'points', 'data'),
    ax = v => (Array.isArray(v) ? v.map(q => str(q)) : [tr('低', 'Low'), `${str(v)}${tr(' 高', ' high')}`]),
    xs = ax(opt(src, 'x') ?? opt(o, 'x') ?? tr('横轴', 'x')), ys = ax(opt(src, 'y') ?? opt(o, 'y') ?? tr('纵轴', 'y'));
  if (!items
      || (Array.isArray(items) && items.length === 4
        && items.every(q => Array.isArray(q) && q.every(e => typeof e === 'string')))) {
    // Four named boxes, each with a list or with a plain sentence.
    const own = Object.entries(src).filter(([k]) => !['x', 'y'].includes(k))
        .map(([k, v]) => [k, typeof v === 'string' ? v.split(/[、；;]\s*/) : v]).filter(e => Array.isArray(e[1])),
      q = items || own.map(e => e[1]), names = items ? [] : own.map(e => e[0]);
    if (!q || q.length !== 4) return false;
    four(
      S, q.map((e, i) => ({ name: names[i] || str(e[0]), items: (names[i] ? e : e.slice(1)).map(z => str(z, 70)) }))
    );
    return true;
  }
  const pts = pairs(items).map(q => [str(q[0]), num(q[1]), num(q[2])]).filter(sure(q => isNum(q[1]) && isNum(q[2])));
  if (!pts.length) return false;
  const W = 330, H = 250, top = Math.max(1, ...pts.flatMap(q => [Math.abs(q[1]), Math.abs(q[2])])),
    neg = pts.some(q => q[1] < 0 || q[2] < 0), scale = top <= 1 ? 1 : top <= 10 ? 10 : top <= 100 ? 100 : top,
    X = v => (neg ? (v / scale + 1) / 2 : v / scale) * W, Y = v => H - (neg ? (v / scale + 1) / 2 : v / scale) * H,
    names = list(opt(src, 'names', 'quadrants') ?? opt(o, 'names', 'quadrants') ?? []).map(q => str(q));
  [[1, 0, 0], [0, 0, 1], [0, 1, 2], [1, 1, 3]].forEach(([i, j, k]) => {
    S.rect(i * W / 2 + 1, j * H / 2 + 1, W / 2 - 2, H / 2 - 2, { f: QUAD[k].soft, r: 6, l: 'back' });
    if (names[k]) S.text((i + 0.5) * W / 2, j * H / 2 + 15, names[k], { z: 12, b: 700, f: QUAD[k].text });
  });
  S.line([[0, H + 10], [W, H + 10]], { s: C.ink3, w: 1.4, e: 8, k: 0 });
  S.line([[-10, H], [-10, 0]], { s: C.ink3, w: 1.4, e: 8, k: 0 });
  S.text(0, H + 24, xs[0], { z: 12, a: 'l', f: C.ink2 });
  S.text(W, H + 24, xs[1], { z: 12, a: 'r', f: C.ink2 });
  S.text(-22, H - measureTextWidth(ys[0], 12) / 2, ys[0], { z: 12, f: C.ink2, t: -90 });
  S.text(-22, measureTextWidth(ys[1], 12) / 2, ys[1], { z: 12, f: C.ink2, t: -90 });
  S.limit = [0, 0, W, H];
  pts.forEach(([k, a, b]) => {
    S.dot(X(a), Y(b), { f: C.head, r: 4.5 });
    S.label(X(a), Y(b), k, { z: 12.5, b: 600 });
  });
  S.flush();
  return true;
});
def('game prisonersdilemma prisonerdilemma payoff nash 博弈 收益矩阵 纳什均衡 囚徒困境', (d, o, S) => {
  if (d === true)
    d = {
      payoffs: [[[-1, -1], [-10, 0]], [[0, -10], [-5, -5]]], players: [tr('甲', 'A'), tr('乙', 'B')],
      moves: [tr('沉默', 'Stay silent'), tr('坦白', 'Confess')]
    };
  const src = of(d, o), M = (isObj(d) ? opt(d, 'payoffs', 'matrix', 'payoff') : d)?.map?.(r => r.map(q => nums(q)));
  if (!M?.length || M.some(r => r.length !== M[0].length || r.some(q => q.length !== 2)) || M.length > 4
      || M[0].length > 4)
    return false;
  const both = opt(src, 'strategies', 'moves', 'actions', '策略');
  if (Array.isArray(both?.[0])) { src.rows ??= both[0]; src.cols ??= both[1] ?? both[0]; }
  const R = list(opt(src, 'rows', 'row', 'moves', 'strategies', 'actions', '策略') ?? []).map(q => str(q)),
    K = list(opt(src, 'cols', 'col', 'moves', 'strategies') ?? opt(src, 'rows') ?? []).map(q => str(q)),
    who = list(opt(src, 'players', 'names') ?? []).map(q => str(q)),
    W = Math.max(92, ...K.map(k => measureTextWidth(k, 13) + 22)), H = 54,
    best1 = (i, j) => M.every(r => r[j][0] <= M[i][j][0]), best2 = (i, j) => M[i].every(q => q[1] <= M[i][j][1]),
    nash = [];
  M.forEach((r, i) => {
    S.text(-12, (i + 0.5) * H, R[i] || tr(`策略 ${i + 1}`, `Move ${i + 1}`), { a: 'r', b: 600, f: TONES.info.text });
    r.forEach((q, j) => {
      const eq = best1(i, j) && best2(i, j);
      if (eq) nash.push([i, j]);
      S.rect(j * W, i * H, W, H, {
        f: eq ? TONES.ok.soft : C.sheet, s: eq ? TONES.ok.line : C.rule2, w: eq ? 2 : 1.1, l: eq ? 'main' : 'back'
      });
      S.text((j + 0.3) * W, (i + 0.64) * H, fmt(q[0]), { z: 16, b: 700, f: TONES.info.text, u: best1(i, j) });
      S.text((j + 0.7) * W, (i + 0.36) * H, fmt(q[1]), { z: 16, b: 700, f: TONES.accent.text, u: best2(i, j) });
    });
  });
  M[0].forEach((_, j) => S.text(
    (j + 0.5) * W, -13, K[j] || tr(`策略 ${j + 1}`, `Move ${j + 1}`), { b: 600, f: TONES.accent.text }
  ));
  const left = Math.max(...M.map((_, i) => measureTextWidth(R[i] || 'Move 1', 13)));
  S.text(M[0].length * W / 2, -34, who[1] || tr('乙', 'Player 2'), { b: 700, z: 14, f: TONES.accent.text });
  S.text(-left - 34, M.length * H / 2, who[0] || tr('甲', 'Player 1'), { b: 700, z: 14, f: TONES.info.text, a: 'r' });
  facts(S, [
    [tr('下划线', 'Underlined'), tr('对方不变时的最好回应', 'best reply to the other player')],
    [
      tr('纳什均衡', 'Nash equilibrium'),
      nash.map(([i, j]) => `(${R[i] || i + 1}, ${K[j] || j + 1})`).join('、')
        || tr('没有纯策略均衡', 'none in pure strategies')
    ]
  ]);
  return true;
});
def('kanban board taskboard 看板', (d, o, S) => {
  const cols = pairs(d).map(q => [
    str(q[0]), (Array.isArray(q[1]) ? q[1] : q.slice(1)).map(e => str(e, 60)).filter(Boolean)
  ]);
  if (!cols.length || cols.length > 8) return false;
  const W = Math.min(cols.length < 4 ? 178 : 160, 640 / cols.length - 10), cards = cols.flatMap(c => c[1]),
    icons = W > 118 ? pictogramsFor(cards, [], { max: 60 }) : null, left = icons ? 41 : 19,
    sized = cols.map(c => c[1].filter(atMost(12)).map(q => wrapText(q, W - left - 17, 12.5, 3))),
    H = Math.max(90, ...sized.map(c => 38 + sum(c.map(l => l.length * 16 + 20))));
  let at = 0;
  cols.forEach(([k, all], i) => {
    const x = i * (W + 10), t = toneAt(i);
    S.rect(x, 0, W, H, { f: t.soft, r: 9 });
    S.path(`M${P(x, 5)}q0 -5 5 -5H${P(x + W - 5)}q5 0 5 5Z`, { f: t.line }, [x, 0, x + W, 5]);
    S.text(x + 12, 20, k, { a: 'l', b: 700, f: t.text });
    S.text(x + W - 12, 20, all.length, { a: 'r', z: 12.5, b: 700, f: t.text });
    let y = 36;
    sized[i].forEach(l => {
      const h = l.length * 16 + 13, icon = icons?.[at++];
      S.rect(x + 7, y, W - 14, h, { f: C.sheet, r: 6 });
      S.rect(x + 7, y + 5, 3, h - 10, { f: t.line, r: 1.5 });
      if (icon) S.icon(icon, x + 27, y + h / 2, 19);
      l.forEach((s, j) => S.text(x + left, y + 14 + j * 16, s, { a: 'l', z: 12.5 }));
      y += h + 7;
    });
  });
  return true;
});
def('calendar month 日历 月历', (d, o, S) => {
  const m = /(\d{4})\D+(\d{1,2})/.exec(str(isObj(d) ? d.month ?? Object.values(d)[0] : d));
  if (!m) return false;
  const y = Number(m[1]), mo = Number(m[2]), first = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7,
    days = new Date(Date.UTC(y, mo, 0)).getUTCDate(),
    raw = opt(o, 'mark', 'marks', 'events', 'days') ?? (isObj(d) ? opt(d, 'mark', 'events') : undefined) ?? [],
    marks = new Map((isObj(raw) ? Object.entries(raw) : list(raw).map(q => (Array.isArray(q) ? q : [q, '']))).map(
      ([k, v]) => [Number(String(k).match(/\d+$/)?.[0]), str(v)]
    )),
    z = 52, h = [...marks.values()].some(Boolean) ? 44 : 34;
  S.text(z * 3.5, -34, `${y}-${String(mo).padStart(2, '0')}`, { b: 700, z: 15 });
  tr('一二三四五六日', 'MTWTFSS').split('').forEach((c, i) => S.text((i + 0.5) * z, -12, c, { z: 12, f: C.ink2 }));
  range(days, i => {
    const c = (first + i) % 7, r = Math.floor((first + i) / 7), on = marks.has(i + 1), x = c * z, yy = r * h;
    S.rect(x + 1.5, yy + 1.5, z - 3, h - 3, {
      f: on ? TONES.accent.soft : C.sheet, s: on ? TONES.accent.line : C.rule, w: on ? 1.5 : 0.9, r: 5
    });
    const note = marks.get(i + 1);
    S.text(x + z / 2, yy + (note ? 14 : h / 2), i + 1, {
      b: on ? 700 : 0, f: on ? TONES.accent.text : c > 4 ? C.ink2 : C.ink
    });
    if (note) S.text(x + z / 2, yy + 31, wrapText(note, z - 6, 11, 1)[0], { z: 11, f: TONES.accent.text });
  });
  return true;
});
/** The board after moves in standard notation ("1. e4 e5 2. Nf3"), with the last move's squares; null when a move cannot be played. */
function afterMoves(text) {
  const B = ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'].map(
    r => [...r]
  );
  let white = true, last = [];
  const reach = (p, x0, y0, x, y, takes) => {
    const dx = x - x0, dy = y - y0, ax = Math.abs(dx), ay = Math.abs(dy), f = white ? -1 : 1;
    if (p === 'N') return ax * ay === 2;
    if (p === 'K') return Math.max(ax, ay) === 1;
    if (p === 'P')
      return takes ? ax === 1 && dy === f
        : !dx && B[y][x] === '.' && (dy === f || (dy === 2 * f && y0 === (white ? 6 : 1) && B[y0 + f][x] === '.'));
    if (!(dx && dy ? ax === ay && p !== 'R' : p !== 'B')) return false;
    for (let k = 1; k < Math.max(ax, ay); k++)
      if (B[y0 + Math.sign(dy) * k][x0 + Math.sign(dx) * k] !== '.') return false;
    return true;
  };
  for (const t of text.replace(/\{[^}]*\}|\d+\.+|1-0|0-1|1\/2-1\/2|\*/g, ' ').trim().split(/\s+/).filter(Boolean)) {
    const castle = /^[O0]-[O0](-[O0])?[+#]?$/.exec(t), home = white ? 7 : 0, own = p => (white ? p : p.toLowerCase());
    if (castle) {
      const [k, r, rook] = castle[1] ? [2, 3, 0] : [6, 5, 7];
      if (B[home][4] !== own('K') || B[home][rook] !== own('R')) return null;
      B[home][4] = B[home][rook] = '.';
      B[home][k] = own('K');
      B[home][r] = own('R');
      last = [[4, home], [k, home]];
      white = !white;
      continue;
    }
    const m = /^([KQRBN])?([a-h])?([1-8])?(x)?([a-h])([1-8])(?:=?([QRBN]))?[+#!?]*$/.exec(t);
    if (!m) return null;
    const p = m[1] || 'P', x = m[5].charCodeAt(0) - 97, y = 8 - m[6];
    let from = null;
    for (let y0 = 0; y0 < 8 && !from; y0++)
      for (let x0 = 0; x0 < 8; x0++)
        if (B[y0][x0] === own(p) && (!m[2] || x0 === m[2].charCodeAt(0) - 97) && (!m[3] || y0 === 8 - m[3])
            && reach(p, x0, y0, x, y, Boolean(m[4]))) {
          from = [x0, y0];
          break;
        }
    if (!from) return null;
    if (p === 'P' && m[4] && B[y][x] === '.') B[from[1]][x] = '.';
    B[from[1]][from[0]] = '.';
    B[y][x] = own(m[7] || p);
    last = [from, [x, y]];
    white = !white;
  }
  return { rows: B.map(r => r.join('').replace(/\.+/g, e => e.length)), last };
}
def('chess fen chessboard 国际象棋 棋盘', (d, o, S) => {
  const text = str(
      d === true ? 'start'
        : isObj(d) ? opt(d, 'fen', 'moves', 'pgn', 'position') ?? ''
        : Array.isArray(d) ? d.join(' ')
        : d,
      900
    ),
    played = /\//.test(text) && !/^\s*1\./.test(text) ? null : afterMoves(/^start/i.test(text) ? '' : text),
    fen = played ? played.rows : text.split(' ')[0].split('/');
  if (fen.length !== 8) return false;
  const z = 36, G = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  S.rect(0, 0, 8 * z, 8 * z, { f: C.sheet, s: C.ink3, w: 1.4 });
  S.path(
    range(32, k => {
      const r = k >> 2, c = (k % 4) * 2 + (r % 2 ? 0 : 1);
      return `M${P(c * z, r * z)}h${z}v${z}h-${z}z`;
    }).join(''),
    { f: C.rule }
  );
  const sq = q => [str(q).toLowerCase().charCodeAt(0) - 97, 8 - Number(str(q)[1])];
  if (played?.last.length)
    S.path(
      played.last.map(([c, r]) => `M${P(c * z + 1, r * z + 1)}h${z - 2}v${z - 2}h${2 - z}Z`).join(''),
      { f: TONES.warn.soft, s: TONES.warn.line, w: 1.4 }
    );
  list(opt(o, 'mark', 'highlight') ?? []).forEach(q => {
    const [c, r] = sq(q);
    if (c >= 0 && c < 8)
      S.rect(c * z + 1, r * z + 1, z - 2, z - 2, { f: TONES.accent.soft, s: TONES.accent.line, w: 1.6 });
  });
  fen.forEach((row, r) => {
    let c = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { c += Number(ch); continue; }
      const g = G[ch.toLowerCase()];
      if (g) {
        const white = ch !== ch.toLowerCase();
        S.add(
          `<text x="${(c + 0.5) * z}" y="${(r + 0.5) * z + 10}" font-size="28" font-family="'Segoe UI Symbol','Apple Symbols','Noto Sans Symbols2','DejaVu Sans',sans-serif" fill="${white ? C.sheet : C.head}" stroke="${C.head}" stroke-width="${white ? 1.1 : 0.4}">${g}\uFE0E</text>`
        );
      }
      c++;
    }
  });
  range(8, i => {
    S.text((i + 0.5) * z, 8 * z + 13, 'abcdefgh'[i], { z: 11, f: C.ink2 });
    S.text(-10, (i + 0.5) * z, 8 - i, { z: 11, f: C.ink2 });
  });
  const mv = list(opt(o, 'moves', 'arrows') ?? []);
  mv.forEach(q => {
    const m = /([a-h][1-8])\D*([a-h][1-8])/i.exec(str(q));
    if (!m) return;
    const [a, b] = [sq(m[1]), sq(m[2])].map(([c, r]) => [(c + 0.5) * z, (r + 0.5) * z]);
    S.line([a, b], { s: TONES.accent.line, w: 3.4, e: 12, o: 0.85, l: 'top' });
  });
  return true;
});
def('pixels bitmap grid tiles 像素 点阵 方格图', (d, o, S) => {
  const rows = (Array.isArray(d) ? d : str(d, 900).split(/[\n;/]/)).map(r => (typeof r === 'string'
    ? [...r.replace(/\s/g, '')]
    : r.map(q => str(q))));
  if (!rows.length || rows.length > 24 || Math.max(...rows.map(r => r.length)) > 32) return false;
  const n = Math.max(...rows.map(r => r.length)), z = clamp(420 / n, 13, 32),
    empty = new Set(['0', '.', '', '·', '-', '_']), seen = [...new Set(rows.flat().filter(c => !empty.has(c)))],
    digit = seen.every(c => /^[1#█x*X]$/.test(c));
  rows.forEach((r, i) => r.forEach((c, j) => {
    if (empty.has(c)) return;
    const t = digit ? { line: C.head } : toneAt(seen.indexOf(c));
    S.rect(j * z, i * z, z, z, { f: t.line });
    if (!digit && z > 18) S.text((j + 0.5) * z, (i + 0.5) * z, c, { z: 12, b: 700, f: C.sheet });
  }));
  S.path(
    `${range(rows.length + 1, i => `M${P(0, i * z)}h${P(n * z)}`).join('')}${range(n + 1, j => `M${P(j * z, 0)}v${P(rows.length * z)}`).join('')}`,
    { s: C.rule2, w: 0.9 }, [0, 0, n * z, rows.length * z]
  );
  return true;
});
def('maze gridpath 迷宫 网格寻路', (d, o, S) => {
  const G = (Array.isArray(d) ? d : str(d, 700).split(/[\n;/]/)).map(r => [...(Array.isArray(r) ? r.join('') : r)]);
  if (G.length < 2 || G.length > 14 || G[0].length > 20) return false;
  const R = G.length, K = G[0].length,
    wall = (i, j) => i < 0 || j < 0 || i >= R || j >= K || /[#█1]/.test(G[i][j] ?? '#'),
    find = (re, or) => {
      for (let i = 0; i < R; i++) for (let j = 0; j < K; j++) if (re.test(G[i][j])) return [i, j];
      return or;
    },
    s = find(/[sS起]/, [0, 0]), e = find(/[eEgG终]/, [R - 1, K - 1]), dist = new Map([[s.join(), 0]]), from = {},
    q = [s];
  while (q.length) {
    const [i, j] = q.shift();
    for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const k = `${i + a},${j + b}`;
      if (!wall(i + a, j + b) && !dist.has(k)) {
        dist.set(k, dist.get(`${i},${j}`) + 1);
        from[k] = `${i},${j}`;
        q.push([i + a, j + b]);
      }
    }
  }
  const z = clamp(400 / K, 24, 34), far = Math.max(...dist.values()), path = [];
  for (let k = e.join(); k && dist.has(k); k = from[k]) path.unshift(k.split(',').map(Number));
  range(R, i => range(K, j => {
    const v = dist.get(`${i},${j}`);
    if (wall(i, j))
      S.rect(j * z, i * z, z, z, { f: C.ink2 });
    else if (v !== undefined)
      S.rect(j * z, i * z, z, z, { f: TONES.info.line, o: Number((0.42 - 0.36 * v / (far || 1)).toFixed(2)) });
  }));
  S.path(
    `${range(R + 1, i => `M${P(0, i * z)}h${P(K * z)}`).join('')}${range(K + 1, j => `M${P(j * z, 0)}v${P(R * z)}`).join('')}`,
    { s: C.rule, w: 0.8 }, [0, 0, K * z, R * z]
  );
  if (path.length > 1)
    S.line(path.map(([i, j]) => [(j + 0.5) * z, (i + 0.5) * z]), { s: TONES.accent.line, w: 9, o: 0.32 });
  dist.forEach((v, k) => {
    const [i, j] = k.split(',').map(Number);
    if (k !== s.join() && k !== e.join()) S.text((j + 0.5) * z, (i + 0.5) * z, v, { z: 11 });
  });
  [[s, tr('起', 'S'), TONES.ok], [e, tr('终', 'E'), TONES.accent]].forEach(([[i, j], t, c]) => {
    S.circle((j + 0.5) * z, (i + 0.5) * z, z * 0.42, { f: c.soft, s: c.line, w: 1.6 });
    S.text((j + 0.5) * z, (i + 0.5) * z, t, { b: 700, z: 12, f: c.text });
  });
  facts(S, [
    [tr('格子里的数', 'Numbers'), tr('离起点几步', 'steps from the start')],
    path.length > 1 ? [tr('最短', 'Shortest'), tr(`${path.length - 1} 步`, `${path.length - 1} steps`)]
      : tr('走不到终点', 'The end cannot be reached')
  ]);
  return true;
});
def('sieve primesieve eratosthenes 筛法 埃氏筛 质数筛', (d, o, S) => {
  const n = clamp(Math.round(num(Array.isArray(d) ? d[0] : d) || 50), 10, 100), per = 10, z = 36, H = 28,
    by = Array(n + 1).fill(0), ps = [];
  for (let p = 2; p * p <= n; p++) if (!by[p]) { ps.push(p); for (let k = p * p; k <= n; k += p) by[k] = by[k] || p; }
  const all = range(n + 1).filter(k => k > 1 && !by[k]), rows = Math.ceil(n / per), frames = range(ps.length + 1);
  S.path(
    `${range(rows + 1, i => `M${P(0, i * H)}h${per * z}`).join('')}${range(per + 1, j => `M${P(j * z, 0)}v${rows * H}`).join('')}`,
    { s: C.rule, w: 1, l: 'back' }, [0, 0, per * z, rows * H]
  );
  film(
    S, frames, range(n, i => i + 1),
    (f, k) => (k === 1 ? 'one'
      : by[k] ? (ps.indexOf(by[k]) <= f ? `c${ps.indexOf(by[k])}` : 'open')
      : f === ps.length || ps.indexOf(k) >= 0 && ps.indexOf(k) <= f ? 'prime'
      : 'open'),
    (k, v) => {
      const x = ((k - 1) % per) * z, y = Math.floor((k - 1) / per) * H,
        t = v === 'prime' ? TONES.accent : v[0] === 'c' ? toneAt(Number(v.slice(1)) + 2) : null;
      if (t) S.rect(x + 1.5, y + 1.5, z - 3, H - 3, { f: t.soft, r: 4 });
      S.text(x + z / 2, y + H / 2, k, {
        z: 12.5, b: v === 'prime' ? 700 : 0, f: v === 'one' ? C.ink3 : t ? t.text : C.ink, o: v[0] === 'c' ? 0.75 : 0
      });
    }
  );
  ps.forEach(p => S.step(
    tr(`划掉 ${p} 的倍数`, `Cross out multiples of ${p}`),
    tr(`从 ${p}×${p} = ${p * p} 开始，更小的已经划过了。`, `Start at ${p}×${p} = ${p * p}; smaller ones are already gone.`)
  ));
  S.step(tr('剩下的都是质数', 'What is left is prime'), tr(`到 ${n} 为止共 ${all.length} 个。`, `${all.length} primes up to ${n}.`));
  return true;
});
def('times multiplication multiplicationtable 乘法表 九九表 九九乘法表', (d, o, S) => {
  const a = nums(d), n = clamp(Math.round(a[0] || 9), 3, 12), m = clamp(Math.round(a[1] || n), 3, 12),
    hi = nums(opt(o, 'mark', 'highlight') ?? []), z = 36, H = 28, one = hi.length > 1;
  S.path(
    `${range(n + 1, i => `M${P(z, (i + 1) * H)}h${m * z}`).join('')}${range(m + 1, j => `M${P((j + 1) * z, H)}v${n * H}`).join('')}`,
    { s: C.rule, w: 1, l: 'back' }, [0, 0, (m + 1) * z, (n + 1) * H]
  );
  if (one) {
    S.rect(z, hi[0] * H, hi[1] * z, H, { f: TONES.info.soft, l: 'back' });
    S.rect(hi[1] * z, H, z, hi[0] * H, { f: TONES.info.soft, l: 'back' });
  }
  S.text(z / 2, H / 2, '×', { b: 700, f: C.ink2 });
  range(m, j => S.text((j + 1.5) * z, H / 2, j + 1, { b: 700, f: TONES.info.text }));
  range(n, i => {
    S.text(z / 2, (i + 1.5) * H, i + 1, { b: 700, f: TONES.accent.text });
    range(m, j => {
      const on = one ? i + 1 === hi[0] && j + 1 === hi[1] : i === j;
      if (on)
        S.rect((j + 1) * z + 1, (i + 1) * H + 1, z - 2, H - 2, {
          f: TONES.ok.soft, s: one ? TONES.ok.line : 0, r: 3, l: 'back'
        });
      S.text((j + 1.5) * z, (i + 1.5) * H, (i + 1) * (j + 1), on ? { b: 700, f: TONES.ok.text } : {});
    });
  });
  facts(S, [one ? `${hi[0]} × ${hi[1]} = ${hi[0] * hi[1]}` : [tr('对角线', 'Diagonal'), tr('平方数', 'square numbers')]]);
  return true;
});
