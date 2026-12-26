/** Limits, sequences and the patterns numbers make: worked out from the numbers alone. */
import { C, P, TONES, atMost, clamp, facts, fmt, isNum, isObj, list, num, nums, of, opt, range, str, sum, sup, ticks, tr } from './core.js';
import { build, choose, cleanExpr, exact, fnOf, gcd, parse, poly, pretty, snap, varsOf } from './math.js';
import { drawCurve, frame } from './plane.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };

/* --------------------------------------------------------------- limits */
const endless = v => (/^\+?(?:∞|inf(?:inity)?|oo|无穷大?|正无穷)$/i.test(str(v)) ? Infinity
  : /^(?:[-−](?:∞|inf(?:inity)?|oo)|负无穷)$/i.test(str(v)) ? -Infinity
  : null);
/** What f tends to as x comes to a from one side: a number, ±Infinity or null. */
function tendsTo(f, a, side) {
  const at = isNum(a) ? k => f(a + side * 10 ** -k) : k => f(Math.sign(a) * 10 ** k), v = range(5, i => at(i + 1));
  const [p, q, r] = v.slice(-3);
  if (![p, q, r].every(isNum)) return null;
  if (Math.abs(r) > 50 && Math.abs(r) > 2 * Math.abs(q) && Math.abs(q) > 2 * Math.abs(p))
    return r > 0 ? Infinity : -Infinity;
  // Two one-digit-closer values cancel the leading error; the first pair is far from rounding noise.
  const L = (10 * v[3] - v[2]) / 9;
  return Math.abs(v[3] - v[2]) < 0.02 * (1 + Math.abs(L)) && Math.abs(r - L) < 0.004 * (1 + Math.abs(L))
    ? snap(Math.abs(L) < 1e-6 ? 0 : L)
    : null;
}
/** A value beside its limit keeps the digits that show it has not arrived. */
const beside = (v, goal) => {
  const gap = isNum(goal) ? Math.abs(v - goal) : 0;
  return fmt(v, gap > 1e-9 && gap < 5e-5 ? Math.min(8, Math.ceil(-Math.log10(gap)) + 1) : 4);
};
def('limit limits lim limitof 极限 函数极限 左右极限', (d, o, S) => {
  const s = of(d, o),
    text = Array.isArray(d) ? str(d[0], 120)
      : isObj(d) ? str(opt(d, 'fn', 'f', 'expr', 'y') ?? Object.values(d)[0], 120)
      : str(d, 120),
    said = /^(.*?)(?:[,，;；]|\s+(?:as|when|当)\s+|\s+(?=x\s*(?:->|→)))\s*x?\s*(?:->|→|=|趋于)?\s*([-−+]?[\w./∞π]+)\s*$/.exec(
      text
    ),
    f = fnOf(said ? said[1] : text),
    to = Array.isArray(d) && d.length > 1 ? d[1]
      : opt(s, 'to', 'at', 'x0', 'a', 'x', 'point', '趋于') ?? (said ? said[2] : 0),
    end = endless(to), value = end === null ? parse(cleanExpr(str(to))) : null,
    a = end ?? num(to) ?? (value && !varsOf(value).size ? build(value)({}) : null);
  if (!f || f.free.some(k => k !== 'x' && k !== f.arg) || a === null) return false;
  const far = !isNum(a), L = far ? null : tendsTo(f, a, -1), R = tendsTo(f, a, 1), here = far ? null : f(a),
    both = far ? R : L === R ? L : null, name = far ? (a > 0 ? '+∞' : '−∞') : exact(a);
  const seen = [L, R].filter(isNum), span = far ? [a > 0 ? 0 : -12, a > 0 ? 12 : 0] : [a - 3, a + 3],
    ys = range(121, i => f(span[0] + (span[1] - span[0]) * i / 120)).filter(isNum).sort((p, q) => p - q),
    mid = seen.length ? sum(seen) / seen.length : ys[Math.floor(ys.length / 2)] ?? 0,
    lo = ys[Math.floor(ys.length * 0.08)] ?? -1, hi = ys[Math.floor(ys.length * 0.92)] ?? 1,
    reach = clamp(Math.max(hi - mid, mid - lo, 0.8 * Math.abs(mid)), 1, 60) * 1.15;
  const x = far ? [span[0], span[1]] : [Math.min(span[0], -0.4), Math.max(span[1], 0.4)],
    bottom = Math.min(mid - reach, 0), top = Math.max(mid + reach, 0.4),
    fr = frame(S, {
      x, y: [bottom, top], w: 400, h: 250, xl: 'x', yl: 'y',
      xt: far ? undefined : ticks(x[0], x[1], 6).filter(t => Math.abs(t - a) > (x[1] - x[0]) * 0.045),
      yt: ticks(bottom, top, 5).filter(t => !seen.some(v => Math.abs(v - t) < (top - bottom) * 0.045))
    });
  drawCurve(S, fr, f, { s: TONES.info.line, w: 2.4 });
  const formula = `y = ${f.text}`;
  if (far) {
    if (isNum(R)) {
      S.line([[0, fr.Y(R)], [fr.w, fr.Y(R)]], { s: TONES.accent.line, w: 1.7, d: '7 5' });
      S.label(a > 0 ? 36 : fr.w - 36, fr.Y(R), `y = ${exact(R)}`, { f: TONES.accent.text, b: 700, p: 'n' });
    }
    const u = a > 0 ? 9 : -9, v = a > 0 ? 11.4 : -11.4;
    if ([f(u), f(v)].every(isNum))
      S.line([[fr.X(u), fr.Y(f(u)) - 13], [fr.X(v), fr.Y(f(v)) - 13]], { s: TONES.accent.line, w: 2, e: 9, k: 0 });
  } else {
    for (const [side, v, t] of [[-1, L, TONES.accent], [1, R, TONES.teal]]) {
      // The road along the curve towards the place, from one side.
      const road = range(25, i => a + side * (1.35 - 1.2 * i / 24)).map(q => [fr.X(q), fr.Y(f(q))]).filter(
        p => p.every(isNum) && p[1] > -6 && p[1] < fr.h + 6
      );
      if (road.length > 5) S.line(road, { s: t.line, w: 4, e: 11 });
      if (isNum(v)) S.line([[fr.X(a), fr.Y(v)], [fr.X(0), fr.Y(v)]], { s: t.line, w: 1.2, d: '4 4', k: 0.4 });
    }
    S.line(
      [[fr.X(a), fr.Y(0)], [fr.X(a), isNum(both) ? fr.Y(both) : isNum(R) || isNum(L) ? fr.Y(L ?? R) : 0]],
      { s: C.ink2, w: 1.2, d: '4 4', k: 0.4 }
    );
    for (const v of new Set(seen))
      S.circle(fr.X(a), fr.Y(v), 5.2, {
        f: isNum(here) && Math.abs(here - v) < 1e-9 ? TONES.info.line : C.sheet, s: TONES.info.line, w: 2.2, l: 'top'
      });
    if (isNum(here) && !seen.some(v => Math.abs(here - v) < 1e-9))
      S.dot(fr.X(a), fr.Y(here), { f: TONES.info.line, r: 5 });
    if (Math.abs(a) > 1e-9) S.text(fr.X(a), fr.Y(0) + 14, name, { z: 13, b: 700, f: C.head, h: 1 });
    for (const v of new Set(seen))
      if (Math.abs(v) > 1e-9) {
        const q = { z: 13, b: 700, f: (v === L ? TONES.accent : TONES.teal).text };
        if (Math.abs(a) < 1e-9)
          S.label(fr.X(0), fr.Y(v), exact(v), { ...q, p: v === L && L !== R ? 'se' : 'ne', g: 12 });
        else
          S.text(fr.X(0) - 9, fr.Y(v), exact(v), { ...q, a: 'r', h: 1 });
      }
  }
  S.label(fr.w - 60, 10, formula, { f: TONES.info.text, b: 600, p: 's' });
  const near = far ? [10, 100, 1000].map(k => Math.sign(a) * k) : [-0.1, -0.01, 0.01, 0.1].map(k => a + k), cell = 82,
    y0 = fr.h + 34, x0 = (fr.w - cell * near.length) / 2 + 14;
  S.text(x0 - 8, y0, 'x', { a: 'r', i: 1 });
  S.text(x0 - 8, y0 + 22, 'y', { a: 'r', i: 1 });
  near.forEach((q, i) => {
    const t = far ? TONES.accent : i < 2 ? TONES.accent : TONES.teal;
    S.text(x0 + (i + 0.5) * cell, y0, fmt(q, 4), { z: 13 });
    S.text(x0 + (i + 0.5) * cell, y0 + 22, isNum(f(q)) ? beside(f(q), far || i > 1 ? R : L) : tr('没有', 'none'), {
      z: 13, b: 650, f: t.text
    });
  });
  S.line([[x0 - 22, y0 + 11], [x0 + cell * near.length, y0 + 11]], { s: C.rule2, w: 1, k: 0 });
  const say = v => (v === null ? tr('不存在', 'does not exist')
    : !isNum(v) ? (v > 0 ? '+∞' : '−∞')
    : Math.abs(v - Math.E) < 1e-3 ? 'e ≈ 2.718'
    : exact(v));
  S.called = `${f.text}, x → ${name}`;
  facts(S, far ? [[`x → ${name}`, `y → ${say(R)}`]] : [
    L !== R && [tr('从左边', 'From the left'), say(L)], L !== R && [tr('从右边', 'From the right'), say(R)],
    [tr('极限', 'Limit'), L === R ? say(L) : tr('左右不相等，不存在', 'the sides differ, so none')],
    [`f(${name})`, isNum(here) ? exact(here) : tr('没有定义', 'not defined')]
  ], { max: 420 });
  return true;
});

/* ---------------------------------------------------- linear transforms */
def(
  'lineartransform lineartransformation matrixtransform eigen eigenvector eigenvectors eigenvalue basischange 线性变换 矩阵变换 特征向量 特征值 基变换',
  (d, o, S) => {
    const m = nums(
      isObj(d) ? opt(d, 'matrix', 'm', 'a') ?? Object.values(d)
        : typeof d === 'string' ? d.split(/[,;，；\s[\]]+/)
        : d?.flat?.(2) ?? []
    );
    if (m.length !== 4) return false;
    const [a, b, c, e] = m, U = 40, N = 5, det = a * e - b * c,
      go = ([x, y]) => [(a * x + b * y) * U, -(c * x + e * y) * U], W = 190, H = 160,
      show = ([p, q]) => [clamp(p, -1e4, 1e4), clamp(q, -1e4, 1e4)];
    if (Math.max(...m.map(Math.abs)) > 6) return false;
    const clip = (p, q) => {
      // Liang–Barsky against the visible window.
      let t0 = 0, t1 = 1;
      const dx = q[0] - p[0], dy = q[1] - p[1];
      for (const [k, r] of [[-dx, p[0] + W], [dx, W - p[0]], [-dy, p[1] + H], [dy, H - p[1]]]) {
        if (!k) { if (r < 0) return ''; continue; }
        const t = r / k;
        if (k < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
        if (t0 > t1) return '';
      }
      return `M${P(p[0] + dx * t0, p[1] + dy * t0)}L${P(p[0] + dx * t1, p[1] + dy * t1)}`;
    };
    const lines = f => range(2 * N + 1, i => i - N).map(k =>
      clip(show(f([k, -9])), show(f([k, 9]))) + clip(show(f([-9, k])), show(f([9, k])))).join('');
    S.rect(-W, -H, 2 * W, 2 * H, { f: 'none' });
    S.path(lines(([x, y]) => [x * U, -y * U]), { s: C.rule2, w: 0.9, l: 'back' });
    if (Math.abs(det) > 1e-9) S.path(lines(go), { s: TONES.info.line, w: 1.1, o: 0.5, l: 'back' });
    S.path(`M${-W} 0H${W}M0 ${-H}V${H}`, { s: C.ink3, w: 1.2, l: 'back' });
    const i1 = go([1, 0]), j1 = go([0, 1]), far = go([1, 1]);
    S.poly([[0, 0], [U, 0], [U, -U], [0, -U]], { s: C.ink2, w: 1.4, d: '4 3' });
    if (Math.abs(det) > 1e-9) S.poly([[0, 0], i1, far, j1], { f: TONES.warn.line, o: 0.24 });
    const T = a + e, D = T * T - 4 * det,
      vals = D >= -1e-12
        ? [...new Set([(T + Math.sqrt(Math.max(0, D))) / 2, (T - Math.sqrt(Math.max(0, D))) / 2].map(snap))]
        : [];
    const own = Math.abs(b) + Math.abs(c) + Math.abs(a - e) < 1e-9 ? []
      : vals.map(k => {
          const v = Math.abs(b) > 1e-9 ? [b, k - a]
              : Math.abs(c) > 1e-9 ? [k - e, c]
              : Math.abs(k - a) < 1e-9 ? [1, 0]
              : [0, 1],
            n = Math.hypot(...v);
          return { k, v: v.map(q => q / n) };
        });
    own.forEach(({ k, v }) => {
      const r = Math.min(W / Math.max(Math.abs(v[0]), 1e-9), H / Math.max(Math.abs(v[1]), 1e-9)) - 4,
        s = v[1] < -1e-9 || (Math.abs(v[1]) < 1e-9 && v[0] < 0) ? -1 : 1;
      S.line([[-v[0] * r, v[1] * r], [v[0] * r, -v[1] * r]], { s: TONES.violet.line, w: 1.6, d: '7 5', k: 0.5 });
      S.label(s * v[0] * r * 0.86, -s * v[1] * r * 0.86, `λ = ${exact(k)}`, { f: TONES.violet.text, b: 700, p: 'e' });
    });
    S.line([[0, 0], i1], { s: TONES.accent.line, w: 3.2, e: 11 });
    S.line([[0, 0], j1], { s: TONES.teal.line, w: 3.2, e: 11 });
    S.label(...i1, `i → (${fmt(a)}, ${fmt(c)})`, { f: TONES.accent.text, b: 700, p: 'e' });
    S.label(...j1, `j → (${fmt(b)}, ${fmt(e)})`, { f: TONES.teal.text, b: 700, p: 'n' });
    facts(
      S,
      [
        [tr('单位方格的面积变成', 'The unit square’s area becomes'), `|det| = ${exact(Math.abs(det))}${tr(' 倍', '×')}`],
        det < 0 && [tr('方向', 'Orientation'), tr('翻转', 'flipped')],
        own.length ? [tr('方向不变的线', 'Directions kept'), own.map(q => `λ = ${exact(q.k)}`).join(tr('，', ', '))]
          : D < 0 ? [tr('方向不变的线', 'Directions kept'), tr('没有（带旋转）', 'none (it rotates)')]
          : null
      ],
      { max: 400 }
    );
    return true;
  }
);

/* ------------------------------------------------------------ sequences */
def(
  'progression sequenceterms arithmeticsequence geometricsequence arithmeticprogression geometricprogression 数列 等差数列 等比数列',
  (d, o, S, key) => {
    const s = of(d, o), a1 = num(opt(s, 'a1', 'first', 'start', 'a', '首项')),
      step = num(opt(s, 'd', 'diff', 'difference', '公差')), ratio = num(opt(s, 'q', 'r', 'ratio', '公比')),
      n = clamp(num(opt(s, 'n', 'terms', 'count', '项数')) ?? 6, 3, 12),
      given = nums(
        Array.isArray(d) ? d : typeof d === 'string' ? d.split(/[,，\s]+/) : opt(isObj(d) ? d : {}, 'terms', 'list', 'data') ?? []
      );
    const v = given.length > 2 ? given.filter(atMost(14))
      : isNum(a1) && isNum(ratio) ? range(n, i => a1 * ratio ** i)
      : isNum(a1) && isNum(step) ? range(n, i => a1 + i * step)
      : [];
    if (v.length < 3 || !v.every(isNum)) return false;
    const gaps = v.slice(1).map((q, i) => q - v[i]), folds = v.slice(1).map((q, i) => q / v[i]),
      same = list0 => list0.every(q => isNum(q) && Math.abs(q - list0[0]) < 1e-9 * Math.max(1, Math.abs(list0[0]))),
      even = same(gaps), geo = !even && same(folds);
    if (/arith|等差/i.test(key) && !even) return false;
    if (/geom|等比/i.test(key) && !geo && !even) return false;
    const lo = Math.min(0, ...v), hi = Math.max(0, ...v), H = 150, k = H / (hi - lo || 1),
      slot = clamp(420 / v.length, 34, 66), bw = Math.min(24, slot * 0.5), Y = q => -(q - Math.min(0, lo)) * k;
    const base = Y(0), tops = v.map(q => Math.min(Y(q), base));
    S.line([[-6, base], [slot * v.length + 6, base]], { s: C.ink3, w: 1.3, k: 0 });
    v.forEach((q, i) => {
      const x = (i + 0.5) * slot, y = Y(q), t = TONES.info, up = q >= 0;
      // The part every term adds to the one before it stands out.
      const from = i && even && up && v[i - 1] >= 0 && gaps[0] > 0 ? Y(v[i - 1]) : null;
      S.rect(x - bw / 2, Math.min(y, base), bw, Math.max(1.5, Math.abs(y - base)), { f: t.line, r: 3 });
      if (from !== null) S.rect(x - bw / 2, y, bw, from - y, { f: TONES.accent.line, r: 3 });
      S.text(x, up ? y - 12 : y + 13, fmt(q, 3), { b: 700, z: 13 });
      S.text(
        x, Math.max(base, ...v.map(Y)) + (lo < 0 ? 32 : 16),
        `a${'₁₂₃₄₅₆₇₈₉'[i] ?? [...String(i + 1)].map(c => '₀₁₂₃₄₅₆₇₈₉'[c]).join('')}`, { z: 12, f: C.ink2 }
      );
      if (i && (even || geo || v.length < 9)) {
        const x0 = x - slot, h0 = Math.min(tops[i - 1], tops[i]) - 27,
          label = geo ? `×${exact(folds[0])}` : `${gaps[i - 1] < 0 ? '−' : '+'}${fmt(Math.abs(gaps[i - 1]), 2)}`;
        S.path(
          `M${P(x0 + 4, Math.min(tops[i - 1], base) - 23)}Q${P((x0 + x) / 2, h0 - 13)} ${P(x - 5, tops[i] - 23)}`,
          { s: TONES.accent.line, w: 1.4 }, [x0, h0 - 12, x, h0]
        );
        S.path(S.head([(x0 + x) / 2, h0 - 12], [x - 3, tops[i] - 21], 6), { f: TONES.accent.line });
        S.text((x0 + x) / 2, h0 - 15, label, { z: 12, b: 650, f: TONES.accent.text, h: 1 });
      }
    });
    const g = gaps[0], q = folds[0], b0 = v[0] - g;
    facts(
      S,
      even
        ? [
            [tr('等差数列', 'Arithmetic'), `d = ${exact(g)}`],
            [
              'aₙ',
              `= ${exact(v[0])} + (n − 1)×${g < 0 ? `(${exact(g)})` : exact(g)}${g ? ` = ${Math.abs(g) === 1 ? (g < 0 ? '−' : '') : exact(g)}n${b0 ? ` ${b0 < 0 ? '−' : '+'} ${exact(Math.abs(b0))}` : ''}` : ''}`
            ],
            [
              tr(`前 ${v.length} 项和`, `Sum of ${v.length}`),
              `(${exact(v[0])} + ${v.at(-1) < 0 ? `(${exact(v.at(-1))})` : exact(v.at(-1))})×${v.length}/2 = ${exact(sum(v))}`
            ]
          ]
        : geo
        ? [
            [tr('等比数列', 'Geometric'), `q = ${exact(q)}`],
            ['aₙ', `= ${exact(v[0])}×${q < 0 || /\//.test(exact(q)) ? `(${exact(q)})` : exact(q)}ⁿ⁻¹`],
            [tr(`前 ${v.length} 项和`, `Sum of ${v.length}`), fmt(sum(v), 3)]
          ]
        : [[tr('相邻两项的差', 'Steps between terms'), gaps.map(w => fmt(w, 2)).join(', ')]]
    );
    return true;
  }
);

/* ----------------------------------------------------- Pascal's triangle */
def('pascal pascaltriangle binomialtheorem binomialexpansion 杨辉三角 帕斯卡三角 二项式定理 二项式展开', (d, o, S) => {
  const s = of(d, o), text = str(typeof d === 'string' ? d : opt(s, 'expr', 'expand') ?? ''),
    power = /\)\s*(?:\^|\*\*)?\s*\{?(\d+|[⁰¹²³⁴-⁹])\}?\s*$/.exec(text),
    n0 = power ? num(power[1]) ?? '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(power[1]) : num(opt(s, 'mark', 'row', 'n', 'power', '第几行')),
    rows = clamp(num(typeof d === 'number' ? d : opt(s, 'rows', 'size', '行数')) ?? Math.max(6, (n0 ?? 0) + 1), 2, 12);
  if (n0 !== null && n0 !== undefined && n0 >= rows) return false;
  const row = n0 ?? null, W = clamp(420 / rows, 40, 54), H = W * 0.82,
    inner = /^\(\s*(.+?)\s*([-+−])\s*(.+?)\s*\)/.exec(text);
  range(rows, i => range(i + 1, j => {
    const x = (j - i / 2) * W, y = i * H, on = row === i, v = choose(i, j),
      t = on ? TONES.accent : j === 0 || j === i ? TONES.info : TONES.neutral;
    S.circle(x, y, H * 0.44, {
      f: on ? TONES.accent.soft : j === 0 || j === i ? TONES.info.soft : C.sheet, s: t.line, w: on ? 2 : 1.3
    });
    S.text(x, y, String(v), { b: on ? 700 : 600, z: v > 99 ? 12.5 : 14.5, f: on ? TONES.accent.text : C.head });
  }));
  // One sum shown: the two above make the one below.
  const i = row && row > 1 ? row : Math.min(4, rows - 1), j = i > 1 ? Math.floor(i / 2) : 0;
  if (i > 1) {
    const at = (r, q) => [(q - r / 2) * W, r * H];
    for (const from of [at(i - 1, j - 1), at(i - 1, j)]) {
      const to = at(i, j), len = Math.hypot(to[0] - from[0], to[1] - from[1]),
        u = [(to[0] - from[0]) / len, (to[1] - from[1]) / len], r = H * 0.44;
      S.line(
        [[from[0] + u[0] * r, from[1] + u[1] * r], [to[0] - u[0] * (r + 1), to[1] - u[1] * (r + 1)]],
        { s: TONES.accent.line, w: 2, e: 7, k: 0 }
      );
    }
  }
  const [a, b, minus] = inner ? [inner[1], inner[3], inner[2] !== '+'] : ['a', 'b', false],
    wrap = (q, p) => (p === 0 ? '' : `${p > 1 && q.length > 1 ? `(${q})` : q}${p > 1 ? sup(String(p)) : ''}`),
    n = row ?? null,
    part = q => { const m = /^(\d*)([a-z]?)$/i.exec(q); return m && q ? [m[1] ? Number(m[1]) : 1, m[2]] : null; },
    [u, w] = [part(a), part(b)],
    term = k => {
      if (!u || !w) return `${choose(n, k) === 1 ? '' : choose(n, k)}${wrap(a, n - k)}${wrap(b, k)}`;
      const v = choose(n, k) * u[0] ** (n - k) * w[0] ** k,
        letters = (u[1] && n - k ? u[1] + (n - k > 1 ? sup(String(n - k)) : '') : '')
          + (w[1] && k ? w[1] + (k > 1 ? sup(String(k)) : '') : '');
      return `${v === 1 && letters ? '' : v}${letters}`;
    };
  S.called = n ? `(${a} ${minus ? '−' : '+'} ${b})${sup(String(n))}` : tr(`${rows} 行`, `${rows} rows`);
  facts(
    S,
    [
      i > 1
        && [
          tr('每个数', 'Every number'),
          tr(
            `是肩上两数之和：${choose(i - 1, j - 1)} + ${choose(i - 1, j)} = ${choose(i, j)}`,
            `is the sum of the two above: ${choose(i - 1, j - 1)} + ${choose(i - 1, j)} = ${choose(i, j)}`
          )
        ],
      n > 0 && [S.called, `= ${range(n + 1, k => `${k ? (minus && k % 2 ? ' − ' : ' + ') : ''}${term(k)}`).join('')}`]
    ],
    { max: 430 }
  );
  return true;
});

/* ------------------------------------------------------------ factoring */
/** ax² + bx + c = (px + q)(rx + s) over the integers, or null. */
function split([c, b, a]) {
  const k = gcd(gcd(a, b), c) * (a < 0 ? -1 : 1), [A, B, D] = [a / k, b / k, c / k];
  for (let p = 1; p * p <= A; p++) {
    if (A % p) continue;
    const r = A / p, top = Math.abs(D);
    for (let q = -top; q <= top; q++) {
      if (!q || D % q) continue;
      if (p * (D / q) + q * r === B) return { k, p, q, r, s: D / q };
    }
  }
  return null;
}
def(
  'factoring factorise factorize crossmethod crossmultiplication factorquadratic 因式分解 十字相乘 十字相乘法 分解因式',
  (d, o, S) => {
    const text = str(isObj(d) ? opt(d, 'expr', 'expression') ?? Object.values(d)[0] : Array.isArray(d) ? d[0] : d, 80).replace(
        /=\s*0\s*$/, ''
      ),
      tree = parse(cleanExpr(text)), x = tree && [...varsOf(tree)][0],
      c = x && varsOf(tree).size === 1 ? poly(tree, x) : null;
    if (!c || c.length !== 3 || !c.every(Number.isInteger) || !c[0] || !c[2]) return false;
    const f = split(c);
    if (!f) return false;
    const { k, p, q, r, s } = f, term = v => `${v < 0 ? '−' : ''}${Math.abs(v) === 1 ? '' : Math.abs(v)}${x}`,
      sign = v => (v < 0 ? '−' : '+') + Math.abs(v), W = 170, H = 78, A = TONES.info, B = TONES.accent, G = TONES.teal,
      head = `${k === 1 ? '' : k === -1 ? '−' : k}${k === 1 ? '' : '('}${pretty(`${c[2] / k}${x}^2${c[1] ? `${c[1] / k < 0 ? '' : '+'}${c[1] / k}${x}` : ''}${c[0] / k < 0 ? '' : '+'}${c[0] / k}`).replace(/^1(?=[a-z])/, '')}${k === 1 ? '' : ')'}`,
      pair = (u, v) => `(${term(u)} ${v < 0 ? '−' : '+'} ${Math.abs(v)})`;
    S.step(
      tr('拆两头', 'Split the ends'),
      tr(
        `${term(p)}·${term(r)} 得首项，${sign(q)}·${sign(s)} 得末项`,
        `${term(p)}·${term(r)} makes the first term, ${sign(q)}·${sign(s)} the last`
      )
    );
    S.step(
      tr('交叉相乘', 'Multiply across'),
      `${term(p)}·(${sign(s)}) = ${term(p * s)}${tr('，', ', ')}${term(r)}·(${sign(q)}) = ${term(r * q)}`
    );
    S.step(
      tr('看中间项', 'Check the middle'),
      `${term(p * s)} ${r * q < 0 ? '−' : '+'} ${term(Math.abs(r * q))} = ${c[1] ? term(c[1] / k) : 0} ✓`
    );
    S.text(W / 2, -58, pretty(text).replace(/\b1(?=[a-z])/g, ''), { z: 18, b: 700 });
    const cell = (tx, ty, value, t) => {
      S.rect(tx - 34, ty - 19, 68, 38, { f: t.soft, s: t.line, w: 1.7, r: 8 });
      S.text(tx, ty, value, { z: 17, b: 700, f: t.text });
    };
    S.on(2, null, () => {
      S.line([[38, 8], [W - 38, H - 8]], { s: B.line, w: 2.2, k: 0 });
      S.line([[38, H - 8], [W - 38, 8]], { s: G.line, w: 2.2, k: 0 });
      S.text(W + 62, 0, term(r * q), { z: 16, b: 650, f: G.text });
      S.text(W + 62, H, term(p * s), { z: 16, b: 650, f: B.text });
    });
    cell(0, 0, term(p), A);
    cell(0, H, term(r), A);
    cell(W, 0, sign(q), A);
    cell(W, H, sign(s), A);
    S.on(3, null, () => {
      S.line([[W + 36, H + 24], [W + 90, H + 24]], { s: C.ink2, w: 1.4, k: 0 });
      S.text(W + 62, H + 42, c[1] ? term(c[1] / k) : '0', { z: 17, b: 700 });
      S.rect(-42, -26, W + 84, 52, { s: TONES.warn.line, w: 1.6, d: '5 4', r: 12 });
      S.rect(-42, H - 26, W + 84, 52, { s: TONES.warn.line, w: 1.6, d: '5 4', r: 12 });
    });
    S.called = head;
    facts(
      S,
      [[
        tr('横着读', 'Read along the rows'),
        `${pretty(text)} = ${k === 1 ? '' : k === -1 ? '−' : k}${p === r && q === s ? `${pair(p, q)}²` : pair(p, q) + pair(r, s)}`
      ]],
      { max: 380 }
    );
    return true;
  }
);

/* --------------------------------------------------------------- ratios */
def(
  'ratio ratios proportion proportional doublenumberline equivalentratios 比 比例 比值 正比例 双数轴 等比例',
  (d, o, S) => {
    const s = of(d, o);
    let names = [], pair = null, ask = null;
    if (isObj(d)) {
      const own = Object.entries(d).filter(([k, v]) => isNum(num(v)) && !/^(?:total|sum|n|times|总数|一共|共)$/i.test(k));
      if (own.length !== 2) return false;
      names = own.map(q => q[0]);
      pair = own.map(q => num(q[1]));
    } else {
      const text = Array.isArray(d)
          ? d.flat().length === 2 ? d.flat().join(':') : d.map(q => (Array.isArray(q) ? q.join(':') : q)).join('=')
          : str(d, 80),
        m = /^\s*([\d.]+)\s*[:：/比]\s*([\d.]+)(?:\s*[=＝∷]\s*([\d.]+|[a-z?？])\s*[:：/比]\s*([\d.]+|[a-z?？]))?\s*$/i.exec(
          text
        );
      if (!m) return false;
      pair = [Number(m[1]), Number(m[2])];
      if (m[3]) ask = [num(m[3]), num(m[4])];
      names = list(opt(s, 'names', 'labels', 'units') ?? []).map(q => str(q));
    }
    if (!pair.every(q => q > 0)) return false;
    const total = num(opt(s, 'total', 'sum', '总数', '一共', '共')),
      k = ask ? (isNum(ask[0]) ? ask[0] / pair[0] : ask[1] / pair[1]) : total ? total / sum(pair) : null;
    if (ask && isNum(ask[0]) && isNum(ask[1]) && Math.abs(ask[0] * pair[1] - ask[1] * pair[0]) > 1e-9) return false;
    if (k !== null && (!isNum(k) || k <= 0)) return false;
    const whole = Number.isInteger(k) && k <= 9, n = whole ? Math.max(4, k + (k < 9 ? 1 : 0)) : 4,
      marks = whole || k === null ? range(n + 1) : [0, 1, k].sort((p, q) => p - q), W = 400,
      X = q => (whole || k === null ? q / n : q / (Math.max(1, k) * 1.18)) * W, H = 84, A = TONES.info,
      B = TONES.accent;
    if (names.length === 2) names.forEach((name, i) => S.text(-16, i * H, name, { a: 'r', b: 700, f: [A, B][i].text }));
    [A, B].forEach((t, i) => S.line([[0, i * H], [W + 18, i * H]], { s: t.line, w: 2.2, e: 9, k: 0 }));
    for (const q of marks) {
      const hot = k !== null && Math.abs(q - k) < 1e-9, x = X(q);
      S.line([[x, 0], [x, H]], { s: hot ? TONES.warn.line : C.rule2, w: hot ? 2 : 1.1, d: hot ? 0 : '3 4', k: 0 });
      pair.forEach((v, i) => {
        const t = [A, B][i], y = i * H + (i ? 21 : -21), text = fmt(v * q, 3), found = hot && ask && !isNum(ask[i]);
        S.circle(x, i * H, hot ? 6 : 4.2, { f: hot ? TONES.warn.line : t.line, s: C.sheet, w: 1.5 });
        if (hot)
          S.chip(x, y, text, { t: found ? TONES.accent : TONES.warn, z: found ? 15.5 : 14, b: 700 });
        else
          S.text(x, y, text, { z: 14, b: q === 1 ? 700 : 500, f: q === 1 ? t.text : C.ink });
      });
      if (hot || (k === null && q > 0))
        S.text(x, H / 2, `×${fmt(q, 2)}`, {
          z: hot ? 14 : 12.5, b: hot ? 700 : 600, f: hot ? TONES.warn.text : C.ink2, h: 1
        });
    }
    const g = pair.every(Number.isInteger) ? gcd(...pair) : 1;
    S.called = `${fmt(pair[0])} : ${fmt(pair[1])}`;
    facts(S, [
      [
        `${fmt(pair[0])} : ${fmt(pair[1])}`,
        g > 1 ? `= ${pair[0] / g} : ${pair[1] / g}` : `= ${fmt(pair[0] / pair[1], 3)}`
      ],
      ask && [tr('同时乘', 'Both times'), `${fmt(k, 3)} → ${fmt(pair[0] * k, 3)} : ${fmt(pair[1] * k, 3)}`],
      total && [tr('一共', 'In all'), `${fmt(total)} = ${pair.map(v => fmt(v * k, 3)).join(' + ')}`]
    ]);
    return true;
  }
);
