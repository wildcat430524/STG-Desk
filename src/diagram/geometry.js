/** Geometry kinds: figures are solved first, then drawn to scale. */
import { C, P, TONES, angleMark, atMost, clamp, facts, fmt, isNum, isObj, list, measure, measureTextWidth, num, nums, of, opt, rad, range, str, sum, sure, toneAt, tr } from './core.js';
import { exact } from './math.js';
import { frame } from './plane.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const DEG = 180 / Math.PI, deg = x => fmt(x, 1) + '°', len = x => fmt(x, 2);
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k], minus = (a, b) => [a[0] - b[0], a[1] - b[1]],
  dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
  cross = (a, b) => a[0] * b[1] - a[1] * b[0], dot = (a, b) => a[0] * b[0] + a[1] * b[1];
/** Map figure coordinates (y up) to screen, filling at most w × h. */
export function fit(points, w = 330, h = 230, max = 90) {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys),
    k = Math.min(w / (Math.max(...xs) - x0 || 1), h / (Math.max(...ys) - y0 || 1), max);
  return Object.assign(([x, y]) => [(x - x0) * k, (Math.max(...ys) - y) * k], { k });
}
const dirOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const outward = (p, center, g) => {
  const d = Math.hypot(p[0] - center[0], p[1] - center[1]) || 1;
  return [p[0] + (p[0] - center[0]) / d * g, p[1] + (p[1] - center[1]) / d * g];
};
const vertex = (S, p, center, name, q = {}) => S.text(...outward(p, center, q.g ?? 14), name, {
  b: 700, z: 14, h: 1, ...q
});
/** Value beside the middle of a side, on the side away from the figure. */
function sideLabel(S, a, b, center, text, q = {}) {
  const m = mid(a, b), L = dist(a, b) || 1, n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L],
    s = dot(n, minus(m, center)) >= 0 ? 1 : -1, w = measureTextWidth(text, q.z || 13) / 2,
    g = 12 + Math.abs(n[0]) * w * 0.9 + (q.g || 0);
  S.text(m[0] + n[0] * s * g, m[1] + n[1] * s * g, text, { h: 1, b: 600, ...q });
}
const mean = ps => [sum(ps.map(p => p[0])) / ps.length, sum(ps.map(p => p[1])) / ps.length];
const area = ps => sum(ps.map((p, i) => cross(p, ps[(i + 1) % ps.length]))) / 2;
/** Interior angle at q, marked and optionally labelled. */
function interior(S, p, q, r, text, o = {}) {
  const a1 = dirOf(q, p), a2 = dirOf(q, r);
  let d = Math.abs(a1 - a2);
  if (d > Math.PI) d = 2 * Math.PI - d;
  const R = o.r ?? clamp(14 + (Math.PI / 2 - d) * 11, 14, 28);
  angleMark(S, q[0], q[1], a1, a2, R, { text, gap: clamp(7 + 9 / Math.max(0.3, d), 13, 30), ...o });
}

/* ------------------------------------------------------------- triangles */
/** Solve from any three known parts (sides a b c, angles A B C in degrees). */
export function solveTriangle(src) {
  const t = {};
  for (const k of 'abc') { const v = num(src[k]); if (v > 0) t[k] = v; }
  for (const k of 'ABC') { const v = num(src[k]); if (v > 0) t[k] = v * Math.PI / 180; }
  const S = 'abc', A = 'ABC', sides = [...S].filter(k => t[k]), angles = [...A].filter(k => t[k]),
    ssa = sides.length === 2 && angles.length === 1 && sides.includes(angles[0].toLowerCase());
  let two = null;
  for (let pass = 0; pass < 6; pass++) {
    const known = [...A].filter(k => t[k]);
    if (known.length === 2) {
      const k = [...A].find(q => !t[q]);
      t[k] = Math.PI - t[known[0]] - t[known[1]];
      if (t[k] <= 1e-6) return null;
    }
    const pair = range(3).find(i => t[S[i]] && t[A[i]]);
    if (pair !== undefined) {
      const k = t[S[pair]] / Math.sin(t[A[pair]]);
      range(3).forEach(i => {
        if (t[A[i]] && !t[S[i]])
          t[S[i]] = k * Math.sin(t[A[i]]);
        else if (t[S[i]] && !t[A[i]]) {
          const q = t[S[i]] / k;
          if (q > 1 + 1e-9) { t.bad = true; return; }
          const one = Math.asin(Math.min(1, q)), other = Math.PI - one;
          if (ssa && other + t[A[pair]] < Math.PI - 1e-6 && Math.abs(other - one) > 1e-6 && t[S[i]] > t[S[pair]])
            two = [A[i], other * DEG];
          t[A[i]] = one;
        }
      });
      if (t.bad) return null;
    }
    if ([...S].every(k => t[k])) {
      if (t.a + t.b <= t.c || t.a + t.c <= t.b || t.b + t.c <= t.a) return null;
      range(3).forEach(i => {
        const [x, y, z] = [t[S[i]], t[S[(i + 1) % 3]], t[S[(i + 2) % 3]]];
        t[A[i]] = Math.acos(clamp((y * y + z * z - x * x) / (2 * y * z), -1, 1));
      });
      return { ...t, two };
    }
    range(3).forEach(i => {
      const [j, k] = [(i + 1) % 3, (i + 2) % 3];
      if (t[A[i]] && t[S[j]] && t[S[k]] && !t[S[i]])
        t[S[i]] = Math.sqrt(t[S[j]] ** 2 + t[S[k]] ** 2 - 2 * t[S[j]] * t[S[k]] * Math.cos(t[A[i]]));
    });
  }
  return null;
}
def('triangle solvetriangle 三角形 解三角形', (d, o, S) => {
  const src = Array.isArray(d) ? { a: d[0], b: d[1], c: d[2] }
    : isObj(d) ? d
    : typeof d === 'string'
    ? Object.fromEntries((d.match(/([abcABC])\s*=?\s*([\d.√/]+)/g) || []).map(q => [
        q[0], q.slice(1).replace(/[=\s]/g, '')
      ]))
    : null;
  if (!src) return false;
  const t = solveTriangle({ ...o, ...src });
  if (!t) return false;
  const given = new Set(Object.keys(src).filter(k => /^[abcABC]$/.test(k) && num(src[k]) > 0));
  const raw = { A: [0, 0], B: [t.c, 0], C: [t.b * Math.cos(t.A), t.b * Math.sin(t.A)] },
    f = fit(Object.values(raw), 320, 210), p = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, f(v)])),
    ps = [p.A, p.B, p.C], G = mean(ps), names = list(opt(o, 'names', 'labels') ?? []).map(q => str(q));
  S.poly(ps, { f: TONES.info.soft, s: TONES.info.line, w: 2, j: 1 });
  const more = list(opt(o, 'show', 'with', 'lines') ?? []).map(q => str(q).toLowerCase()),
    has = re => more.some(m => re.test(m));
  const extra = [];
  const K = (t.a + t.b + t.c) / 2, area_ = Math.sqrt(K * (K - t.a) * (K - t.b) * (K - t.c));
  'ABC'.split('').forEach((k, i) => {
    const [q, r] = ['ABC'[(i + 1) % 3], 'ABC'[(i + 2) % 3]], a = raw[k], b = raw[q], c = raw[r], u = minus(c, b),
      tt = dot(minus(a, b), u) / dot(u, u), foot = add(b, u, tt);
    if (has(/altitude|height|高/) && (more.length > 1 || k === 'C')) {
      S.line([p[k], f(foot)], { s: TONES.accent.line, w: 1.7, d: '5 4' });
      if (tt < 0 || tt > 1) S.line([f(tt < 0 ? b : c), f(foot)], { s: C.ink3, w: 1.2, d: '3 3' });
      angleMark(S, ...f(foot), dirOf(f(foot), p[k]), dirOf(f(foot), f(tt > 0.5 ? b : c)), 13, { s: TONES.accent.line });
      S.label(...mid(p[k], f(foot)), `h = ${len(dist(a, foot))}`, { p: 'e', f: TONES.accent.text, b: 600, z: 12.5 });
    }
    if (has(/median|中线/)) S.line([p[k], f(mid(b, c))], { s: TONES.teal.line, w: 1.6 });
    if (has(/bisector|平分/)) {
      const s2 = dist(a, b) / (dist(a, b) + dist(a, c));
      S.line([p[k], f(add(b, u, s2))], { s: TONES.violet.line, w: 1.6 });
    }
  });
  if (has(/median|中线/)) {
    S.dot(...f(mean(Object.values(raw))), { f: TONES.teal.line });
    extra.push([tr('重心', 'Centroid'), tr('把每条中线分成 2 : 1', 'splits each median 2 : 1')]);
  }
  if (has(/incircle|内切/)) {
    const r = area_ / K,
      ctr = [
        (t.a * raw.A[0] + t.b * raw.B[0] + t.c * raw.C[0]) / (2 * K),
        (t.a * raw.A[1] + t.b * raw.B[1] + t.c * raw.C[1]) / (2 * K)
      ];
    S.circle(...f(ctr), r * f.k, { s: TONES.ok.line, w: 1.8 });
    S.dot(...f(ctr), { f: TONES.ok.line });
    extra.push([tr('内切圆半径', 'Inradius'), len(r)]);
  }
  if (has(/circum|外接/)) {
    const R = t.a * t.b * t.c / (4 * area_), ctr = circum(raw.A, raw.B, raw.C);
    S.circle(...f(ctr), R * f.k, { s: TONES.accent.line, w: 1.6 });
    S.dot(...f(ctr), { f: TONES.accent.line });
    extra.push([tr('外接圆半径', 'Circumradius'), len(R)]);
  }
  'ABC'.split('').forEach((k, i) => {
    const q = 'ABC'[(i + 1) % 3], r = 'ABC'[(i + 2) % 3], g = given.has(k);
    interior(
      S, p[q], p[k], p[r],
      !g && (Math.abs(t[k] - Math.PI / 2) < 1e-6 || has(/median|中线|bisector|平分/)) ? '' : deg(t[k] * DEG),
      { c: g ? C.head : C.ink2, b: g ? 700 : 0 }
    );
    vertex(S, p[k], G, names[i] || k);
    const s = k.toLowerCase();
    sideLabel(
      S, p[q], p[r], G, `${names.length ? '' : `${s} = `}${str(typeof src[s] === 'string' ? src[s] : len(t[s]))}`,
      given.has(s) ? { b: 700 } : { b: 500, f: C.ink2 }
    );
  });
  const right = 'ABC'.split('').find(k => Math.abs(t[k] - Math.PI / 2) < 1e-6),
    eq = new Set([t.a, t.b, t.c].map(q => q.toFixed(6))).size;
  facts(S, [
    [
      tr('类型', 'Type'),
      [
          eq === 1 ? tr('等边', 'equilateral') : eq === 2 ? tr('等腰', 'isosceles') : '',
          right ? tr('直角', 'right')
            : eq === 1 ? ''
            : Math.max(t.A, t.B, t.C) > Math.PI / 2 ? tr('钝角', 'obtuse')
            : tr('锐角', 'acute')
        ].filter(Boolean)
          .join(tr('', ' ')) + tr('三角形', ' triangle')
    ],
    [tr('面积', 'Area'), exact(area_)], [tr('周长', 'Perimeter'), len(2 * K)], ...extra,
    t.two && [tr('另一个解', 'Second solution'), `${t.two[0]} = ${deg(t.two[1])}`]
  ]);
  return true;
});
const circum = (a, b, c) => {
  const D = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])), q = p => p[0] ** 2 + p[1] ** 2;
  return [
    (q(a) * (b[1] - c[1]) + q(b) * (c[1] - a[1]) + q(c) * (a[1] - b[1])) / D,
    (q(a) * (c[0] - b[0]) + q(b) * (a[0] - c[0]) + q(c) * (b[0] - a[0])) / D
  ];
};
def('pythagoras pythagorean 勾股定理 勾股', (d, o, S) => {
  const sides = nums(d), [a, b, hypotenuse] = sides;
  if (!(a > 0 && b > 0)) return false;
  if (sides.length > 3 || (hypotenuse !== undefined &&
      Math.abs(hypotenuse - Math.hypot(a, b)) > 1e-9 * Math.hypot(a, b))) return false;
  const c = Math.hypot(a, b), k = Math.min(230 / (a + b + Math.max(a, b)), 46), A = a * k, B = b * k,
    u = [B / Math.hypot(A, B), A / Math.hypot(A, B)], L = c * k, p = [[0, 0], [B, 0], [0, -A]],
    sq = [p[2], p[1], [p[1][0] + u[1] * L, p[1][1] - u[0] * L], [p[2][0] + u[1] * L, p[2][1] - u[0] * L]];
  const grid = (n, x, y, w, t) => {
    S.rect(x, y, w, w, { f: t.soft, s: t.line, w: 1.6 });
    if (Number.isInteger(n) && n < 13)
      S.path(
        range(n - 1, i => `M${P(x + (i + 1) * k, y)}v${P(w)}M${P(x, y + (i + 1) * k)}h${P(w)}`).join(''),
        { s: t.line, w: 0.6, o: 0.5 }
      );
  };
  grid(a, -A, -A, A, TONES.info);
  grid(b, 0, 0, B, TONES.teal);
  S.poly(sq, { f: TONES.accent.soft, s: TONES.accent.line, w: 1.6 });
  if (Number.isInteger(c) && c < 14)
    S.path(
      range(c - 1, i => {
        const t = (i + 1) / c, m = (x, y) => [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t];
        return `M${P(...m(sq[0], sq[1]))}L${P(...m(sq[3], sq[2]))}M${P(...m(sq[1], sq[2]))}L${P(...m(sq[0], sq[3]))}`;
      }).join(''),
      { s: TONES.accent.line, w: 0.6, o: 0.5 }
    );
  S.poly(p, { f: C.sheet, s: C.head, w: 2, j: 1 });
  angleMark(S, 0, 0, 0, -Math.PI / 2, 13);
  const put = (x, y, n, t) => S.text(x, y, `${len(n)}² = ${len(n * n)}`, { b: 700, z: 14, h: 1, f: t.text });
  put(-A / 2, -A / 2, a, TONES.info);
  put(B / 2, B / 2, b, TONES.teal);
  const m = mean(sq);
  S.text(...m, `${len(c * c)}`, { b: 700, z: 15, h: 1, f: TONES.accent.text });
  facts(S, [`${len(a)}² + ${len(b)}² = ${len(a * a + b * b)} = c²`, [tr('斜边', 'Hypotenuse'), `c = ${exact(c)}`]]);
  return true;
});
def('trig sohcahtoa righttriangle trigonometricratios 三角比 锐角三角函数 直角三角形', (d, o, S) => {
  const th = num(isObj(d) ? opt(d, 'angle', 'theta', 'A') : Array.isArray(d) ? d[0] : d);
  if (!(th > 0 && th < 90)) return false;
  const h = num(opt(of(d, o), 'hyp', 'c', 'r')) || 1, a = h * Math.cos(rad(th)), b = h * Math.sin(rad(th)),
    k = Math.min(270 / a, 200 / b), W = a * k, H = b * k, p = [[0, 0], [W, 0], [W, -H]];
  S.poly(p, { f: C.sheet, s: C.ink3, w: 1.4 });
  S.line([p[0], p[1]], { s: TONES.info.line, w: 3 });
  S.line([p[1], p[2]], { s: TONES.accent.line, w: 3 });
  S.line([p[0], p[2]], { s: TONES.teal.line, w: 3 });
  angleMark(S, W, 0, Math.PI, -Math.PI / 2, 13);
  angleMark(S, 0, 0, 0, -rad(th), 34, { text: deg(th), b: 700, gap: 17 });
  const G = mean(p), v = x => exact(x);
  sideLabel(S, p[0], p[1], G, `${tr('邻边', 'adjacent')} ${v(a)}`, { f: TONES.info.text });
  sideLabel(S, p[1], p[2], G, `${tr('对边', 'opposite')} ${v(b)}`, { f: TONES.accent.text });
  sideLabel(S, p[0], p[2], G, `${tr('斜边', 'hypotenuse')} ${v(h)}`, { f: TONES.teal.text });
  const n = fmt(th);
  facts(S, [
    [`sin ${n}°`, `${tr('对/斜', 'opp/hyp')} = ${v(b / h)}`], [`cos ${n}°`, `${tr('邻/斜', 'adj/hyp')} = ${v(a / h)}`],
    [`tan ${n}°`, `${tr('对/邻', 'opp/adj')} = ${v(b / a)}`]
  ]);
  return true;
});
def('similar similartriangles 相似 相似三角形', (d, o, S) => {
  const s = nums(isObj(d) ? d.sides ?? Object.values(d) : d), k = num(opt(o, 'k', 'ratio', 'scale')) || s[3] || 2,
    t = solveTriangle({ a: s[0], b: s[1], c: s[2] });
  if (!t || !(k > 0)) return false;
  const base = [[0, 0], [t.c, 0], [t.b * Math.cos(t.A), t.b * Math.sin(t.A)]], big = Math.max(1, k),
    u = 250 / (t.c * (1 + k)), v = Math.min(u, 170 / (base[2][1] * big));
  [1, k].forEach((z, i) => {
    const x0 = i ? t.c * v + 70 : 0, p = base.map(q => [x0 + q[0] * z * v, -q[1] * z * v]), G = mean(p), T = toneAt(i),
      n = i ? ["A'", "B'", "C'"] : ['A', 'B', 'C'];
    S.poly(p, { f: T.soft, s: T.line, w: 2, j: 1 });
    [[1, 2, t.a], [0, 2, t.b], [0, 1, t.c]].forEach(([a, b, l]) => sideLabel(
      S, p[a], p[b], G, len(l * z), { f: T.text }
    ));
    p.forEach((q, j) => {
      vertex(S, q, G, n[j]);
      range(j + 1, m => {
        const a1 = dirOf(q, p[(j + 1) % 3]), a2 = dirOf(q, p[(j + 2) % 3]);
        angleMark(S, q[0], q[1], a1, a2, 12 + m * 3.5, { right: false, s: T.line, w: 1.1 });
      });
    });
  });
  facts(S, [[tr('相似比', 'Scale'), `1 : ${fmt(k)}`], [tr('面积比', 'Areas'), `1 : ${fmt(k * k)}`]]);
  return true;
});

/* --------------------------------------------------- circles and polygons */
def('circle sector arc 圆 扇形 弧长 圆的面积', (d, o, S) => {
  const src = of(d, o), r = num(isObj(d) ? opt(d, 'r', 'radius') : Array.isArray(d) ? d[0] : d) || num(src.d) / 2;
  if (!(r > 0)) return false;
  const th = num(opt(src, 'angle', 'theta', 'central', 'sector')), R = 96, pi = q => exact(q * Math.PI);
  S.circle(0, 0, R, { f: th ? C.sheet : TONES.info.soft, s: TONES.info.line, w: 2 });
  if (th > 0 && th < 360) {
    const a = rad(th), s0 = Math.PI / 2 - a / 2 - Math.PI / 2, p = q => [R * Math.cos(q), -R * Math.sin(q)],
      a0 = s0 - 0, A = p(a0), B = p(a0 + a);
    S.path(`M0 0L${P(...A)}A${R} ${R} 0 ${a > Math.PI ? 1 : 0} 0 ${P(...B)}Z`, {
      f: TONES.accent.soft, s: TONES.accent.line, w: 1.8
    });
    S.path(`M${P(...A)}A${R} ${R} 0 ${a > Math.PI ? 1 : 0} 0 ${P(...B)}`, { s: TONES.accent.line, w: 4 });
    if (th <= 110 || th > 200) S.line([A, B], { s: C.ink3, w: 1.3, d: '4 3' });
    angleMark(S, 0, 0, -a0, -(a0 + a), 22, { text: `${fmt(th)}°`, b: 700, gap: 15, right: false });
    sideLabel(S, [0, 0], A, B, `r = ${fmt(r)}`);
    S.dot(0, 0);
    facts(S, [
      [tr('弧长', 'Arc'), `${pi(2 * r * th / 360)} ≈ ${len(rad(th) * r)}`],
      [tr('扇形面积', 'Sector'), `${pi(r * r * th / 360)} ≈ ${len(rad(th) * r * r / 2)}`],
      [tr('弦长', 'Chord'), len(2 * r * Math.sin(rad(th) / 2))]
    ]);
    return true;
  }
  S.line([[0, 0], [R * 0.866, -R * 0.5]], { s: TONES.accent.line, w: 2.2 });
  S.text(R * 0.36, -R * 0.36, `r = ${fmt(r)}`, { b: 700, f: TONES.accent.text, h: 1 });
  S.line([[-R, 0], [R, 0]], { s: C.ink3, w: 1.4, d: '5 4' });
  S.text(-R * 0.42, 14, `d = ${fmt(2 * r)}`, { f: C.ink2, h: 1 });
  S.dot(0, 0);
  facts(S, [
    [tr('周长', 'Circumference'), `2πr = ${pi(2 * r)} ≈ ${len(2 * Math.PI * r)}`],
    [tr('面积', 'Area'), `πr² = ${pi(r * r)} ≈ ${len(Math.PI * r * r)}`]
  ]);
  return true;
});
def('inscribed inscribedangle circleangle 圆周角 圆心角', (d, o, S) => {
  const a = num(Array.isArray(d) ? d[0] : isObj(d) ? Object.values(d)[0] : d);
  if (!(a > 0 && a < 170)) return false;
  const R = 105, at = q => [R * Math.cos(rad(q)), -R * Math.sin(rad(q))], A = at(270 - a), B = at(270 + a), Q = at(105);
  S.circle(0, 0, R, { f: C.sheet, s: C.ink3, w: 1.8 });
  S.path(`M${P(...A)}A${R} ${R} 0 ${a > 90 ? 1 : 0} 0 ${P(...B)}`, { s: TONES.ok.line, w: 4 });
  S.line([A, Q, B], { s: TONES.info.line, w: 2 });
  S.line([A, [0, 0], B], { s: TONES.accent.line, w: 2 });
  interior(S, A, Q, B, deg(a), { r: 30, c: TONES.info.text, b: 700, s: TONES.info.line, right: false, gap: 16 });
  const c = 2 * a;
  angleMark(S, 0, 0, rad(90 - a), rad(90 + a) , c > 180 ? 18 : 20, { right: false, s: TONES.accent.line });
  S.text(0, c > 180 ? 34 : 38, deg(c), { b: 700, f: TONES.accent.text, h: 1 });
  vertex(S, A, [0, 0], 'A');
  vertex(S, B, [0, 0], 'B');
  vertex(S, Q, [0, 0], 'P');
  S.text(0, -13, 'O', { b: 700, h: 1 });
  S.dot(0, 0);
  facts(S, [[
    tr('同一段弧', 'Same arc'), tr(`圆心角 ${fmt(c)}° = 2 × 圆周角 ${fmt(a)}°`, `central ${fmt(c)}° = 2 × inscribed ${fmt(a)}°`)
  ]]);
  return true;
});
def(
  'polygon hexagon pentagon octagon heptagon nonagon decagon 六边形 五边形 八边形 正五边形 正六边形 正八边形 regularpolygon 多边形 正多边形',
  (d, o, S, key) => {
    const NAMES = {
        triangle: 3, square: 4, pentagon: 5, hexagon: 6, heptagon: 7, octagon: 8, nonagon: 9, decagon: 10, 正三角形: 3,
        正方形: 4, 正五边形: 5, 五边形: 5, 六边形: 6, 八边形: 8, 正六边形: 6, 正八边形: 8
      },
      own = NAMES[str(key).toLowerCase()], src = isObj(d) ? of(d, o) : own && num(d) ? { ...o, side: num(d) } : o,
      n = Math.round(
        own ?? NAMES[str(d).toLowerCase()] ?? num(isObj(d) ? opt(d, 'n', 'sides') : Array.isArray(d) ? d[0] : d)
      );
    if (!(n >= 3 && n <= 20)) return false;
    const s = num(opt(src, 'side', 'a', 's', 'length')), R = 104,
      p = range(n, i => {
        const a = Math.PI / 2 + Math.PI / n + i * 2 * Math.PI / n;
        return [R * Math.cos(a), R * Math.sin(a)];
      }),
      inn = 180 - 360 / n;
    S.poly(p, { f: TONES.info.soft, s: TONES.info.line, w: 2, j: 1 });
    if (n > 3) S.path(range(n - 3, i => `M${P(...p[0])}L${P(...p[i + 2])}`).join(''), { s: C.ink3, w: 1.1, d: '4 3' });
    interior(S, p[n - 1], p[n - 2], p[n - 3 < 0 ? n - 1 : n - 3], n <= 12 ? deg(inn) : '', {
      b: 600, s: TONES.accent.line, c: TONES.accent.text, r: 17
    });
    const a = p[0], b = p[n - 1];
    S.line([b, [b[0] + 46, b[1]]], { s: C.ink3, w: 1.3, d: '4 3' });
    angleMark(S, b[0], b[1], 0, dirOf(b, p[n - 2]), 20, {
      text: n <= 12 ? deg(360 / n) : '', s: TONES.teal.line, c: TONES.teal.text, right: false, gap: 17
    });
    if (s) S.text((a[0] + b[0]) / 2, a[1] + 14, fmt(s), { b: 700 });
    facts(S, [
      [tr('内角和', 'Angle sum'), `(${n} − 2) × 180° = ${fmt((n - 2) * 180)}°`], [tr('每个内角', 'Interior'), deg(inn)],
      [tr('每个外角', 'Exterior'), deg(360 / n)], n > 3 && [tr('对角线', 'Diagonals'), fmt(n * (n - 3) / 2)],
      s && [tr('面积', 'Area'), len(n * s * s / (4 * Math.tan(Math.PI / n)))]
    ]);
    return true;
  }
);
/** Quadrilaterals with their area formula. */
const QUADS = {
  rectangle: [
    'rect 矩形 长方形',
    q => {
      const a = q('a', 'w', 'width', 'l', 'length') ?? 5, b = q('b', 'h', 'height') ?? 3;
      return {
        p: [[0, 0], [a, 0], [a, b], [0, b]], sides: [[0, 1, a], [1, 2, b]], right: [0, 1, 2, 3],
        f: `${fmt(a)} × ${fmt(b)}`, v: a * b, dim: a === b
      };
    }
  ],
  parallelogram: [
    '平行四边形',
    q => {
      const a = q('a', 'base', 'b') ?? 6, h = q('h', 'height') ?? 3, s = h * 0.55;
      return {
        p: [[0, 0], [a, 0], [a + s, h], [s, h]], sides: [[0, 1, a]], h: [[s, h], [s, 0], h], f: `${fmt(a)} × ${fmt(h)}`,
        v: a * h, cut: [[0, 0], [s, 0], [s, h]], paste: [[a, 0], [a + s, 0], [a + s, h]]
      };
    }
  ],
  trapezoid: [
    'trapezium 梯形',
    q => {
      const a = q('a', 'top') ?? 3, b = q('b', 'bottom', 'base') ?? 6, h = q('h', 'height') ?? 4, s = (b - a) * 0.4;
      return {
        p: [[0, 0], [b, 0], [s + a, h], [s, h]], sides: [[0, 1, b], [2, 3, a]], h: [[s, h], [s, 0], h],
        f: `(${fmt(a)} + ${fmt(b)}) × ${fmt(h)} ÷ 2`, v: (a + b) * h / 2
      };
    }
  ],
  rhombus: [
    '菱形 kite 风筝形',
    q => {
      const a = q('a', 'd1', 'p') ?? 6, b = q('b', 'd2', 'q') ?? 4;
      return {
        p: [[0, b / 2], [a / 2, 0], [a, b / 2], [a / 2, b]], diag: [a, b], f: `${fmt(a)} × ${fmt(b)} ÷ 2`, v: a * b / 2
      };
    }
  ],
};
Object.entries(QUADS).forEach(([name, [alias, make]]) => def(`${name} ${alias}`, (d, o, S) => {
  const v = Array.isArray(d) || typeof d !== 'object' ? nums(d) : [], src = of(d, o),
    order = { rectangle: ['a', 'b'], parallelogram: ['a', 'h'], trapezoid: ['a', 'b', 'h'], rhombus: ['a', 'b'] }[name],
    q = (...k) => {
      const i = order.findIndex(z => k.includes(z));
      return i >= 0 && v[i] > 0 ? v[i] : num(opt(src, ...k)) ?? undefined;
    },
    g = make(q);
  if (g.p.flat().some(z => !isNum(z)) || !(g.v > 0)) return false;
  const f = fit(g.p, 290, 180), p = g.p.map(f), G = mean(p);
  S.poly(p, { f: TONES.info.soft, s: TONES.info.line, w: 2, j: 1 });
  if (g.cut) {
    S.poly(g.cut.map(f), { f: TONES.accent.soft });
    S.poly(g.paste.map(f), { s: TONES.accent.line, w: 1.3, d: '4 3' });
  }
  g.sides?.forEach(([i, j, t]) => sideLabel(S, p[i], p[j], G, len(t)));
  g.right?.forEach(i => interior(S, p[(i + 3) % 4], p[i], p[(i + 1) % 4], '', { r: 13 }));
  if (g.h) {
    const [a, b] = g.h.slice(0, 2).map(f);
    S.line([a, b], { s: TONES.accent.line, w: 1.8, d: '5 4' });
    angleMark(S, ...b, -Math.PI / 2, 0, 13, { s: TONES.accent.line });
    S.label(...mid(a, b), `h = ${len(g.h[2])}`, { p: 'e', b: 600, f: TONES.accent.text });
  }
  if (g.diag) {
    S.line([p[0], p[2]], { s: TONES.accent.line, w: 1.7, d: '5 4' });
    S.line([p[1], p[3]], { s: TONES.teal.line, w: 1.7, d: '5 4' });
    const m = mid(p[0], p[2]);
    angleMark(S, ...m, 0, -Math.PI / 2, 12);
    S.text(m[0] - (p[2][0] - p[0][0]) * 0.27, m[1] + 13, len(g.diag[0]), { b: 600, f: TONES.accent.text, h: 1 });
    S.text(m[0] + 14, m[1] + (p[1][1] - p[3][1]) * 0.27, len(g.diag[1]), { b: 600, f: TONES.teal.text, h: 1 });
  }
  facts(S, [
    [tr('面积', 'Area'), `${g.f} = ${len(g.v)}`],
    g.cut && tr('左边的三角形移到右边，正好拼成长方形', 'Move the left triangle to the right and it becomes a rectangle'),
    name === 'rectangle' && [tr('周长', 'Perimeter'), len(2 * (dist(g.p[0], g.p[1]) + dist(g.p[1], g.p[2])))]
  ]);
  return true;
}));

/* ---------------------------------------------------- angles and the plane */
def('angle protractor 角 量角器 角度', (d, o, S) => {
  const a = num(Array.isArray(d) ? d[0] : isObj(d) ? Object.values(d)[0] : d);
  if (!(a > 0 && a <= 360)) return false;
  const R = 130;
  if (a <= 180) {
    S.path(`M${-R} 0A${R} ${R} 0 0 1 ${R} 0Z`, { f: C.sheet, s: C.rule2, w: 1.3 }, [-R, -R, R, 0]);
    S.path(
      range(37, i => {
        const t = rad(i * 5), r = i % 2 ? 6 : i % 6 ? 10 : 14;
        return `M${P(R * Math.cos(t), -R * Math.sin(t))}L${P((R - r) * Math.cos(t), -(R - r) * Math.sin(t))}`;
      }).join(''),
      { s: C.ink3, w: 1 }
    );
    range(7, i => {
      const t = rad(i * 30);
      S.text((R - 25) * Math.cos(t), -(R - 25) * Math.sin(t) - (i % 6 ? 0 : 8), i * 30, { z: 11, f: C.ink2 });
    });
  }
  const L = a <= 180 ? R + 22 : 100, t = rad(a);
  if (a > 180)
    S.path(`M0 0L42 0A42 42 0 1 0 ${P(42 * Math.cos(t), -42 * Math.sin(t))}Z`, { f: TONES.accent.soft });
  else
    S.path(`M0 0L42 0A42 42 0 0 0 ${P(42 * Math.cos(t), -42 * Math.sin(t))}Z`, { f: TONES.accent.soft });
  S.line([[0, 0], [L, 0]], { s: TONES.info.line, w: 2.4, e: 9 });
  S.line([[0, 0], [L * Math.cos(t), -L * Math.sin(t)]], { s: TONES.accent.line, w: 2.4, e: 9 });
  S.path(`M42 0A42 42 0 ${a > 180 ? 1 : 0} 0 ${P(42 * Math.cos(t), -42 * Math.sin(t))}`, {
    s: TONES.accent.line, w: 1.8
  });
  S.dot(0, 0);
  S.text(62 * Math.cos(t / 2), -62 * Math.sin(t / 2), deg(a), { b: 700, z: 15, h: 1, f: TONES.accent.text });
  const T = a < 90 ? tr('锐角', 'acute')
    : a === 90 ? tr('直角', 'right')
    : a < 180 ? tr('钝角', 'obtuse')
    : a === 180 ? tr('平角', 'straight')
    : a < 360 ? tr('优角', 'reflex')
    : tr('周角', 'full turn');
  facts(S, [
    [tr('类型', 'Type'), T], a < 90 && [tr('余角', 'Complement'), deg(90 - a)],
    a < 180 && [tr('补角', 'Supplement'), deg(180 - a)], [tr('弧度', 'Radians'), exact(t)]
  ]);
  return true;
});
def('parallel parallellines transversal 平行线 同位角 内错角 三线八角', (d, o, S) => {
  const a = num(Array.isArray(d) ? d[0] : isObj(d) ? Object.values(d)[0] : d);
  if (!(a > 15 && a < 165)) return false;
  const W = 300, H = 92, t = rad(a), dx = H / Math.tan(t), x1 = W / 2 + dx / 2, x2 = W / 2 - dx / 2, ext = 62,
    u = [Math.cos(t), -Math.sin(t)];
  [0, H].forEach((y, i) => {
    S.line([[0, y], [W, y]], { s: TONES.info.line, w: 2 });
    S.path(`M${P(28, y - 5)}l7 5l-7 5`, { s: TONES.info.line, w: 1.8 });
    S.text(W + 12, y, i ? 'b' : 'a', { i: 1, b: 700 });
  });
  S.line([[x1 + u[0] * ext, u[1] * ext], [x2 - u[0] * ext, H - u[1] * ext]], { s: C.head, w: 2 });
  const four = (x, y, k) => [[0, -t], [-t, -Math.PI], [Math.PI, Math.PI - t], [Math.PI - t, 0]].forEach(
    ([p, q], i) => {
      const T = i % 2 ? TONES.teal : TONES.accent;
      angleMark(S, x, y, p, q, 17, { s: T.line, f: T.soft, right: false });
      const m = p + (((q - p + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) / 2;
      S.text(x + 38 * Math.cos(m), y + 30 * Math.sin(m), `∠${i + 1 + k}`, { z: 12, b: 600, f: T.text, h: 1 });
    }
  );
  four(x1, 0, 0);
  four(x2, H, 4);
  facts(S, [
    [tr('同位角', 'Corresponding'), `∠1 = ∠5 = ${deg(a)}`], [tr('内错角', 'Alternate interior'), `∠3 = ∠5`],
    [tr('同旁内角', 'Co-interior'), `∠4 + ∠5 = 180°`]
  ]);
  return true;
});
def('unitcircle trigonometric trigonometricfunctions 单位圆 三角函数', (d, o, S) => {
  let a = num(Array.isArray(d) ? d[0] : isObj(d) ? Object.values(d)[0] : d);
  if (!isNum(a)) return false;
  if (typeof d === 'string' && /π|pi/i.test(d)) a *= DEG;
  const R = 112, t = rad(a), x = R * Math.cos(t), y = -R * Math.sin(t);
  S.line([[-R - 24, 0], [R + 30, 0]], { s: C.ink3, w: 1.3, e: 8, k: 0.4 });
  S.line([[0, R + 24], [0, -R - 30]], { s: C.ink3, w: 1.3, e: 8, k: 0.4 });
  S.circle(0, 0, R, { s: C.ink2, w: 1.8 });
  const m = ((a % 360) + 360) % 360;
  S.tag('data-vref="original"', () => {
    S.path(`M0 0L${P(x, y)}L${P(x, 0)}Z`, { f: TONES.info.soft });
    S.line([[0, 0], [x, 0]], { s: TONES.info.line, w: 3.4 });
    S.line([[x, 0], [x, y]], { s: TONES.accent.line, w: 3.4 });
    S.line([[0, 0], [x, y]], { s: C.head, w: 2 });
    if (m) S.path(`M26 0A26 26 0 ${m > 180 ? 1 : 0} 0 ${P(26 * Math.cos(t), -26 * Math.sin(t))}`, { s: TONES.teal.line, w: 1.8 });
    S.dot(x, y, { f: C.head, r: 5 });
    const cs = exact(Math.cos(t)), sn = exact(Math.sin(t));
    S.label(x, y, `(${cs}, ${sn})`, { p: x >= 0 ? (y <= 0 ? 'ne' : 'se') : y <= 0 ? 'nw' : 'sw', b: 700 });
    S.label(36 * Math.cos(rad(m / 2)), -36 * Math.sin(rad(m / 2)), `${fmt(a, 1)}°`, {
      z: 12, b: 600, f: TONES.teal.text
    });
  });
  const angles = range(73, i => i * 5), selected = a >= 0 && a <= 360 ? a : m;
  if (!angles.includes(selected)) { angles.push(selected); angles.sort((l, r) => l - r); }
  const read = deg => {
    const u = rad(deg), cs = Math.cos(u), sn = Math.sin(u);
    return [`cos θ = ${exact(cs)}`, `sin θ = ${exact(sn)}`,
      `θ = ${fmt(deg)}° = ${exact(u)} rad`, `tan θ = ${Math.abs(cs) < 1e-9 ? tr('不存在', '—') : exact(sn / cs)}`];
  };
  const initial = read(a);
  S.flush();
  const y0 = Math.max(S.box[3], R + 24) + 21;
  initial.forEach((s, i) => S.tag(`data-vread="${i}"`, () => S.text(i % 2 ? 87 : -87, y0 + (i > 1 ? 23 : 0), s,
    { b: i < 2 ? 700 : 500, f: [TONES.info.text, TONES.accent.text, C.ink2, C.ink2][i] })));
  S.grow(-173, y0, 173, y0 + 32);
  S.probe(tr('转动半径', 'Rotate'), angles.map(deg => {
    const u = Math.cos(rad(deg)), v = Math.sin(rad(deg));
    return [R * u, -R * v, read(deg), 0, 0];
  }), angles.indexOf(selected), 'degrees', 'radius');
  return true;
});
def('coords coordinates points coordinate distance midpoint 坐标 坐标系 两点距离 中点', (d, o, S) => {
  const pts = (isObj(d) ? Object.entries(d)
    : d.map((p, i) => (isNum(num(p[0])) ? ['ABCDEFGH'[i], p] : [str(p[0]), Array.isArray(p[1]) ? p[1] : p.slice(1)]))).map(
    ([k, p]) => [k, nums(p)]
  )
    .filter(sure(p => p[1].length > 1))
    .filter(atMost(16));
  if (!pts.length) return false;
  const xs = pts.map(p => p[1][0]).concat(0), ys = pts.map(p => p[1][1]).concat(0),
    pad = Math.max(1, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 0.14),
    fr = frame(S, {
      x: [Math.min(...xs) - pad, Math.max(...xs) + pad], y: [Math.min(...ys) - pad, Math.max(...ys) + pad], w: 330,
      h: 270, equal: true, grid: true
    }),
    at = p => [fr.X(p[0]), fr.Y(p[1])];
  const join = opt(o, 'join', 'connect', 'closed') !== false && pts.length > 1;
  if (join) {
    if (pts.length > 2 && o.closed !== false)
      S.poly(pts.map(p => at(p[1])), { f: TONES.info.soft, s: TONES.info.line, w: 2, j: 1 });
    else
      S.line(pts.map(p => at(p[1])), { s: TONES.info.line, w: 2 });
  }
  pts.forEach(([k, p]) => {
    S.dot(...at(p), { f: TONES.info.line });
    S.label(...at(p), `${k}(${fmt(p[0])}, ${fmt(p[1])})`, { b: 600 });
  });
  if (pts.length === 2) {
    const [a, b] = pts.map(p => p[1]), c = [b[0], a[1]], m = mid(a, b);
    if (a[0] !== b[0] && a[1] !== b[1]) {
      S.line([at(a), at(c), at(b)], { s: C.ink3, w: 1.4, d: '4 3' });
      S.label(...at(mid(a, c)), fmt(Math.abs(b[0] - a[0])), { p: b[1] > a[1] ? 's' : 'n', f: C.ink2 });
      S.label(...at(mid(c, b)), fmt(Math.abs(b[1] - a[1])), { p: b[0] > a[0] ? 'e' : 'w', f: C.ink2 });
    }
    S.dot(...at(m), { f: TONES.accent.line });
    S.label(...at(m), `M(${fmt(m[0])}, ${fmt(m[1])})`, { p: 'nw', f: TONES.accent.text, b: 600 });
    facts(S, [
      [tr('距离', 'Distance'), exact(dist(a, b))], [tr('中点', 'Midpoint'), `(${fmt(m[0])}, ${fmt(m[1])})`],
      [tr('斜率', 'Slope'), a[0] === b[0] ? tr('不存在', 'undefined') : exact((b[1] - a[1]) / (b[0] - a[0]))]
    ]);
  } else if (join && pts.length > 2 && o.closed !== false)
    facts(S, [[tr('面积', 'Area'), fmt(Math.abs(area(pts.map(p => p[1]))))]]);
  return true;
});
def(
  'transform transformation rotate rotation reflect reflection translate translation dilation 变换 旋转 平移 轴对称 对称 位似',
  (d, o, S, key) => {
    const inner = isObj(d) && Object.entries(d).find(([, v]) => isObj(v) && opt(v, 'shape', 'points', 'figure'));
    if (inner) return kinds.transform.draw(inner[1], o, S, inner[0]);
    const src = of(d, o), shape = (isObj(d) ? opt(d, 'shape', 'points', 'figure') : d) || [[1, 1], [4, 1], [1, 3]],
      p = (Array.isArray(shape) ? shape : []).map(nums).filter(sure(q => q.length > 1));
    if (p.length < 2) return false;
    const c = nums(opt(src, 'center', 'about') ?? [0, 0]), notes = [];
    let f = q => q;
    const then = (g, n) => { const h = f; f = q => g(h(q)); notes.push(n); };
    const own = isObj(d) && !/^(transf|变换|对称$)/i.test(key) && !opt(d, key)
      ? opt(d, 'angle', 'degrees', 'by', 'vector', 'k', 'factor', 'axis', 'over', 'line', 'across')
      : undefined;
    if (own !== undefined) src[key] = own;
    for (const [k, v] of Object.entries(src)) {
      if (/^(rotate|rotation|旋转)$/i.test(k) && isNum(num(v))) {
        const t = rad(num(v)), [cs, sn] = [Math.cos(t), Math.sin(t)];
        then(
          q => [c[0] + (q[0] - c[0]) * cs - (q[1] - c[1]) * sn, c[1] + (q[0] - c[0]) * sn + (q[1] - c[1]) * cs],
          tr(
            `绕 (${c.map(q => fmt(q)).join(', ')}) 逆时针转 ${fmt(num(v))}°`,
            `Turn ${fmt(num(v))}° about (${c.map(q => fmt(q)).join(', ')})`
          )
        );
      } else if (/^(translate|translation|shift|move|平移)$/i.test(k) && nums(v).length > 1) {
        const m = nums(v);
        then(
          q => add(q, m), tr(`平移 (${m.map(q => fmt(q)).join(', ')})`, `Shift by (${m.map(q => fmt(q)).join(', ')})`)
        );
      } else if (/^(scale|dilate|dilation|enlarge|位似|放大)$/i.test(k) && isNum(num(v))) {
        const m = num(v);
        then(q => [c[0] + (q[0] - c[0]) * m, c[1] + (q[1] - c[1]) * m], tr(`放缩到 ${fmt(m)} 倍`, `Scale by ${fmt(m)}`));
      } else if (/^(reflect|mirror|flip|reflection|对称|翻折)$/i.test(k)) {
        const a = str(v).toLowerCase().replace(/\s|轴|axis/g, '');
        then(
          q => (a === 'x' || a === 'y=0' ? [q[0], -q[1]]
            : a === 'y' || a === 'x=0' ? [-q[0], q[1]]
            : a === 'y=x' ? [q[1], q[0]]
            : a === 'y=-x' ? [-q[1], -q[0]]
            : /^x=/.test(a) ? [2 * num(a.slice(2)) - q[0], q[1]]
            : /^y=/.test(a) ? [q[0], 2 * num(a.slice(2)) - q[1]]
            : [-q[0], -q[1]]),
          tr(
            `关于 ${a === 'x' || a === 'y' ? `${a} 轴` : a} 对称`,
            `Reflect in ${a === 'x' || a === 'y' ? `the ${a}-axis` : a}`
          )
        );
      } else if (k === 'matrix' && Array.isArray(v)) {
        const m = v.map(nums);
        then(
          q => [m[0][0] * q[0] + m[0][1] * q[1], m[1][0] * q[0] + m[1][1] * q[1]],
          tr(
            `矩阵 [${m.map(r => r.map(q => fmt(q)).join(' ')).join('; ')}]`,
            `Matrix [${m.map(r => r.map(q => fmt(q)).join(' ')).join('; ')}]`
          )
        );
      }
    }
    if (!notes.length) return false;
    const q = p.map(f), all = [...p, ...q, [0, 0]], xs = all.map(z => z[0]), ys = all.map(z => z[1]),
      fr = frame(S, {
        x: [Math.floor(Math.min(...xs)) - 1, Math.ceil(Math.max(...xs)) + 1],
        y: [Math.floor(Math.min(...ys)) - 1, Math.ceil(Math.max(...ys)) + 1], w: 340, h: 290, equal: true, grid: true
      }),
      at = z => [fr.X(z[0]), fr.Y(z[1])];
    const draw = (z, t, prime) => {
      const s = z.map(at), G = mean(s);
      if (z.length > 2) S.poly(s, { f: t.soft, s: t.line, w: 2, j: 1 }); else S.line(s, { s: t.line, w: 2.2 });
      s.forEach((v, i) => {
        const same = dist(p[i], q[i]) < 1e-9;
        S.dot(...v, { f: t.line, r: 3.6 });
        if (same && prime) return;
        const k = Math.round(dirOf(G, v) / (Math.PI / 4));
        S.label(
          ...v, same ? `${'ABCDEFGHIJ'[i]} = ${'ABCDEFGHIJ'[i]}′` : 'ABCDEFGHIJ'[i] + prime,
          { b: 700, f: t.text, g: 6, p: ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'][(k + 8) % 8] }
        );
      });
    };
    S.path(p.map((z, i) => `M${P(...at(z))}L${P(...at(q[i]))}`).join(''), { s: C.ink3, w: 1.1, d: '3 4' });
    draw(p, TONES.info, '');
    draw(q, TONES.accent, '′');
    facts(S, [
      notes.join(tr('，再', ', then ')),
      ...range(Math.min(3, p.length), i => [
        'ABC'[i], `(${p[i].map(z => fmt(z)).join(', ')}) → (${q[i].map(z => fmt(z, 2)).join(', ')})`
      ])
    ]);
    return true;
  }
);
def('compass bearing bearings direction 方位 方位角 指南针 方向', (d, o, S) => {
  const NAME = {
      n: 0, 北: 0, ne: 45, 东北: 45, e: 90, 东: 90, se: 135, 东南: 135, s: 180, 南: 180, sw: 225, 西南: 225, w: 270, 西: 270,
      nw: 315, 西北: 315
    },
    dir = v => {
      const s = str(v);
      const m = /^([NS北南])偏?\s*([EW东西])?\s*(\d+\.?\d*)°?\s*([EW东西])?$/i.exec(s);
      if (m) {
        const up = /[N北]/i.test(m[1]), right = /[E东]/i.test(m[2] || m[4] || 'E'), a = Number(m[3]);
        return up ? (right ? a : 360 - a) : right ? 180 - a : 180 + a;
      }
      return NAME[s.toLowerCase()] ?? num(s);
    },
    items = (isObj(d) ? Object.entries(d).map(([k, v]) => [k, ...[].concat(v)])
      : Array.isArray(d) && !Array.isArray(d[0])
      ? [d.length > 1 && typeof d[0] === 'string' && isNum(dir(d[1])) ? d : ['', d[0], d[1]]]
      : Array.isArray(d) ? d
      : [['', d]]).map(q => ({ k: str(q[0]), a: dir(q[1]), r: num(q[2]) }))
      .filter(sure(q => isNum(q.a)));
  if (!items.length) return false;
  const R = 108, far = Math.max(...items.map(q => q.r || 0)),
    pt = (a, r) => [r * Math.sin(rad(a)), -r * Math.cos(rad(a))];
  S.circle(0, 0, R, { f: C.sheet, s: C.rule2, w: 1.3 });
  S.path(
    range(24, i => { const a = i * 15; return `M${P(...pt(a, R))}L${P(...pt(a, R - (a % 45 ? 5 : 10)))}`; }).join(''),
    { s: C.ink3, w: 1 }
  );
  S.path(`M0 ${-R + 14}V${R - 14}M${-R + 14} 0H${R - 14}`, { s: C.rule2, w: 1.1, d: '4 4' });
  [[0, tr('北', 'N')], [90, tr('东', 'E')], [180, tr('南', 'S')], [270, tr('西', 'W')]].forEach(([a, t]) => S.text(
    ...pt(a, R + 14), t, { b: 700, f: a ? C.ink2 : TONES.danger.text, z: 14 }
  ));
  items.filter(atMost(6)).forEach((q, i) => {
    const t = toneAt(i), r = far && q.r ? 34 + 62 * q.r / far : 88, e = pt(q.a, r);
    S.line([[0, 0], e], { s: t.line, w: 2.4, e: 9 });
    if (items.length < 3 && q.a) {
      const g = 26 + i * 12;
      S.path(`M${P(...pt(0, g))}A${g} ${g} 0 ${q.a > 180 ? 1 : 0} 1 ${P(...pt(q.a, g))}`, { s: t.line, w: 1.5 });
    }
    S.label(
      ...e, `${q.k ? `${q.k} ` : ''}${fmt(q.a)}°${q.r ? ` · ${fmt(q.r)}${str(opt(o, 'unit') ?? '')}` : ''}`,
      { b: 600, f: t.text, p: e[0] >= 0 ? 'e' : 'w' }
    );
  });
  S.dot(0, 0);
  S.flush();
  const w = a => {
    const z = a % 180 === 0 ? (a % 360 ? tr('正南', 'due south') : tr('正北', 'due north'))
      : a % 90 === 0 ? (a === 90 ? tr('正东', 'due east') : tr('正西', 'due west'))
      : a < 90 ? tr(`北偏东 ${fmt(a)}°`, `N ${fmt(a)}° E`)
      : a < 180 ? tr(`南偏东 ${fmt(180 - a)}°`, `S ${fmt(180 - a)}° E`)
      : a < 270 ? tr(`南偏西 ${fmt(a - 180)}°`, `S ${fmt(a - 180)}° W`)
      : tr(`北偏西 ${fmt(360 - a)}°`, `N ${fmt(360 - a)}° W`);
    return z;
  };
  facts(S, items.slice(0, 4).map(q => [q.k || `${fmt(q.a)}°`, w(((q.a % 360) + 360) % 360)]));
  return true;
});

/* ----------------------------------------------------------------- solids */
const iso = (x, y, z) => [x + y * 0.42, -z - y * 0.36];
const hid = { s: C.ink3, w: 1.3, d: '4 4' }, vis = { s: TONES.info.line, w: 2 };
def(
  'solid solids 3d cube cuboid cylinder cone sphere pyramid prism 立体 立体图形 正方体 长方体 圆柱 圆锥 球 棱锥 棱柱',
  (d, o, S, key) => {
    const word = str(
        isObj(d) ? opt(d, 'type', 'kind', 'shape', 'name') ?? key : typeof d === 'string' && isNaN(Number(d)) ? d : key
      ).toLowerCase(),
      src = of(d, o), v = Array.isArray(d) || typeof d === 'number' ? nums(d) : [],
      g = (i, ...k) => v[i] ?? num(opt(src, ...k)),
      T = /cube|正方体|立方/.test(word) && !/cuboid/.test(word) ? 'cube'
        : /cuboid|box|长方|rect/.test(word) ? 'box'
        : /cylin|圆柱/.test(word) ? 'cyl'
        : /cone|圆锥/.test(word) ? 'cone'
        : /sphere|ball|球/.test(word) ? 'ball'
        : /pyramid|棱锥/.test(word) ? 'pyr'
        : /prism|棱柱/.test(word) ? 'prism'
        : '';
    if (!T || (Array.isArray(d) && d.length && !v.length)) return false;
    const L = (a, b, q) => S.line([a, b], q), pi = x => exact(x * Math.PI), out = [];
    if (T === 'cube' || T === 'box') {
      const a = g(0, 'a', 'l', 'length', 'side', 'edge', 'w') || 4,
        b = T === 'cube' ? a : g(1, 'b', 'w', 'width', 'd', 'depth') || a,
        h = T === 'cube' ? a : g(2, 'h', 'height', 'c') || a, k = Math.min(210 / (a + b * 0.42), 170 / (h + b * 0.36)),
        p = (x, y, z) => iso(x * a * k, y * b * k, z * h * k);
      S.poly([p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)], { f: TONES.info.soft });
      S.poly([p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1)], { f: TONES.info.soft, o: 0.7 });
      S.poly([p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], { f: TONES.info.soft, o: 0.45 });
      [[p(0, 1, 0), p(0, 0, 0)], [p(0, 1, 0), p(1, 1, 0)], [p(0, 1, 0), p(0, 1, 1)]].forEach(e => L(...e, hid));
      S.path(
        `M${[p(0, 0, 0), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1), p(0, 0, 1)].map(q => P(...q)).join('L')}ZM${P(...p(1, 0, 0))}L${P(...p(1, 0, 1))}L${P(...p(0, 0, 1))}M${P(...p(1, 0, 1))}L${P(...p(1, 1, 1))}`,
        vis
      );
      S.text(mid(p(0, 0, 0), p(1, 0, 0))[0], 15, fmt(a), { b: 700 });
      const m = mid(p(1, 0, 0), p(1, 1, 0));
      S.text(m[0] + 13, m[1] + 9, fmt(b), { b: 700 });
      S.text(-13, mid(p(0, 0, 0), p(0, 0, 1))[1], fmt(h), { b: 700, a: 'm' });
      if (o.diagonal) {
        L(p(0, 0, 0), p(1, 1, 1), { s: TONES.accent.line, w: 2 });
        L(p(0, 0, 0), p(1, 1, 0), { s: TONES.accent.line, w: 1.4, d: '5 4' });
        out.push([tr('体对角线', 'Space diagonal'), exact(Math.hypot(a, b, h))]);
      }
      out.unshift(
        [tr('体积', 'Volume'), `${fmt(a)} × ${fmt(b)} × ${fmt(h)} = ${fmt(a * b * h)}`],
        [tr('表面积', 'Surface'), fmt(2 * (a * b + b * h + a * h))]
      );
    }
    if (T === 'cyl' || T === 'cone') {
      const r = g(0, 'r', 'radius') || 3, h = g(1, 'h', 'height') || 5, k = Math.min(100 / r, 170 / h), R = r * k,
        H = h * k, e = R * 0.3;
      if (T === 'cyl') {
        S.path(
          `M${P(-R, 0)}A${P(R, e)} 0 0 0 ${P(R, 0)}V${P(-H)}A${P(R, e)} 0 0 1 ${P(-R, -H)}Z`, { f: TONES.info.soft },
          [-R, -H - e, R, e]
        );
        S.path(`M${P(-R, 0)}A${P(R, e)} 0 0 1 ${P(R, 0)}`, hid);
        S.path(`M${P(-R, -H)}V0A${P(R, e)} 0 0 0 ${P(R, 0)}V${P(-H)}`, vis);
        S.ellipse(0, -H, R, e, { f: C.sheet, ...vis });
        L([0, -H], [R, -H], { s: TONES.accent.line, w: 2 });
        S.dot(0, -H, { r: 3 });
        S.text(R / 2, -H - 10, `r = ${fmt(r)}`, { b: 700, h: 1, f: TONES.accent.text });
        out.push(
          [tr('体积', 'Volume'), `πr²h = ${pi(r * r * h)} ≈ ${len(Math.PI * r * r * h)}`],
          [tr('侧面积', 'Side'), `2πrh = ${pi(2 * r * h)}`], [tr('表面积', 'Surface'), pi(2 * r * (r + h))]
        );
      } else {
        const l = Math.hypot(r, h);
        S.path(
          `M${P(-R, 0)}L${P(0, -H)}L${P(R, 0)}A${P(R, e)} 0 0 1 ${P(-R, 0)}Z`, { f: TONES.info.soft }, [-R, -H, R, e]
        );
        S.path(`M${P(-R, 0)}A${P(R, e)} 0 0 1 ${P(R, 0)}`, hid);
        S.path(`M${P(0, -H)}L${P(-R, 0)}A${P(R, e)} 0 0 0 ${P(R, 0)}Z`, vis);
        L([0, 0], [0, -H], { s: TONES.accent.line, w: 1.7, d: '5 4' });
        L([0, 0], [R, 0], { s: TONES.accent.line, w: 1.9 });
        angleMark(S, 0, 0, 0, -Math.PI / 2, 11);
        S.text(R * 0.5, 12, `r = ${fmt(r)}`, { b: 700, h: 1, f: TONES.accent.text });
        S.text(-9, -H * 0.42, `h = ${fmt(h)}`, { b: 700, h: 1, a: 'r', f: TONES.accent.text });
        S.text(R / 2 + 10, -H / 2 - 8, `l = ${exact(l)}`, { b: 600, a: 'l', h: 1 });
        out.push(
          [tr('体积', 'Volume'), `⅓πr²h = ${pi(r * r * h / 3)} ≈ ${len(Math.PI * r * r * h / 3)}`],
          [tr('母线', 'Slant'), exact(l)], [tr('侧面积', 'Side'), `πrl = ${len(Math.PI * r * l)}`]
        );
      }
      if (T === 'cyl') measure(S, R, 0, R, -H, `h = ${fmt(h)}`, { off: 14 });
    }
    if (T === 'ball') {
      const r = g(0, 'r', 'radius') || 3, R = 88;
      S.circle(0, 0, R, { f: TONES.info.soft, ...vis });
      S.path(`M${-R} 0A${R} ${R * 0.28} 0 0 1 ${R} 0`, hid);
      S.path(`M${-R} 0A${R} ${R * 0.28} 0 0 0 ${R} 0`, { ...vis, w: 1.5 });
      L([0, 0], [R, 0], { s: TONES.accent.line, w: 2 });
      S.dot(0, 0);
      S.text(R / 2, -11, `r = ${fmt(r)}`, { b: 700, h: 1, f: TONES.accent.text });
      out.push(
        [tr('体积', 'Volume'), `⁴⁄₃πr³ = ${pi(4 * r ** 3 / 3)} ≈ ${len(4 / 3 * Math.PI * r ** 3)}`],
        [tr('表面积', 'Surface'), `4πr² = ${pi(4 * r * r)}`]
      );
    }
    if (T === 'pyr') {
      const a = g(0, 'a', 'base', 'side') || 4, h = g(1, 'h', 'height') || 5,
        k = Math.min(190 / (a * 1.42), 170 / (h + a * 0.3)), p = (x, y, z) => iso(x * a * k, y * a * k, z * h * k),
        top = p(0.5, 0.5, 1), O = p(0.5, 0.5, 0);
      S.poly([p(0, 0, 0), p(1, 0, 0), top], { f: TONES.info.soft });
      S.poly([p(1, 0, 0), p(1, 1, 0), top], { f: TONES.info.soft, o: 0.6 });
      [[p(0, 1, 0), p(0, 0, 0)], [p(0, 1, 0), p(1, 1, 0)], [p(0, 1, 0), top]].forEach(e => L(...e, hid));
      S.path(
        `M${P(...p(0, 0, 0))}L${P(...p(1, 0, 0))}L${P(...p(1, 1, 0))}L${P(...top)}ZM${P(...p(1, 0, 0))}L${P(...top)}`,
        vis
      );
      L(O, top, { s: TONES.accent.line, w: 1.7, d: '5 4' });
      S.dot(...O, { r: 3, f: TONES.accent.line });
      S.text(O[0] - 8, O[1] + (top[1] - O[1]) * 0.36, `h = ${fmt(h)}`, { a: 'r', b: 700, h: 1, f: TONES.accent.text });
      S.text(mid(p(0, 0, 0), p(1, 0, 0))[0], 15, fmt(a), { b: 700 });
      const sl = Math.hypot(h, a / 2);
      out.push(
        [tr('体积', 'Volume'), `⅓ × ${fmt(a)}² × ${fmt(h)} = ${len(a * a * h / 3)}`],
        [tr('斜高', 'Slant height'), exact(sl)], [tr('表面积', 'Surface'), len(a * a + 2 * a * sl)]
      );
    }
    if (T === 'prism') {
      const [a, b, c] = v.length > 3 ? v : [g(0, 'a') || 3, g(1, 'b') || 4, 0],
        H = v.length > 3 ? v[3] : g(2, 'h', 'height', 'l', 'length') || 6,
        t = solveTriangle({ a, b, c: c || Math.hypot(a, b) });
      if (!t) return false;
      const legs = !c,
        base = legs ? [[0, 0], [b, 0], [0, a]] : [[0, 0], [t.c, 0], [t.b * Math.cos(t.A), t.b * Math.sin(t.A)]],
        k = Math.min(230 / (base[1][0] + H * 0.62), 170 / (base[2][1] + H * 0.22)),
        F = base.map(q => [q[0] * k, -q[1] * k]), off = [H * k * 0.62, -H * k * 0.22], B = F.map(q => add(q, off));
      S.poly(F, { f: TONES.info.soft });
      S.poly([F[1], B[1], B[2], F[2]], { f: TONES.info.soft, o: 0.6 });
      L(F[0], B[0], hid);
      L(B[0], B[1], hid);
      L(B[0], B[2], hid);
      S.path(`M${F.map(q => P(...q)).join('L')}ZM${P(...F[1])}L${P(...B[1])}L${P(...B[2])}L${P(...F[2])}`, vis);
      const G = mean(F);
      [[0, 1, legs ? b : t.c], [0, 2, legs ? a : t.b], [1, 2, legs ? t.c : t.a]].forEach(([i, j, z], q) => (q === 2
        ? S.text(...add(mid(F[i], F[j]), [-13, 6]), len(z), { b: 700, h: 1 })
        : sideLabel(S, F[i], F[j], G, len(z), { b: 700 })));
      const m = mid(F[1], B[1]);
      S.text(m[0] + 10, m[1] + 12, fmt(H), { b: 700 });
      const K = Math.abs(area(base));
      out.push(
        [tr('体积', 'Volume'), `${tr('底面积', 'base')} ${len(K)} × ${fmt(H)} = ${len(K * H)}`],
        [tr('表面积', 'Surface'), len(2 * K + (t.a + t.b + t.c) * H)]
      );
    }
    facts(S, out);
    return true;
  }
);
def('net nets unfold 展开图 平面展开图', (d, o, S) => {
  const w = str(isObj(d) ? opt(d, 'type', 'shape', 'of') : Array.isArray(d) ? d[0] : d).toLowerCase(),
    v = nums(Array.isArray(d) ? d.slice(1) : isObj(d) ? d.dims ?? [] : opt(o, 'dims', 'size') ?? []), F = TONES.info,
    sq = (x, y, a, b, t, name) => {
      S.rect(x, y, a, b, { f: t.soft, s: t.line, w: 1.7 });
      if (name) S.text(x + a / 2, y + b / 2, name, { b: 600, f: t.text });
    };
  if (/cylin|圆柱/.test(w)) {
    const r = v[0] || 2, h = v[1] || 4, k = Math.min(290 / (2 * Math.PI * r), 110 / h), W = 2 * Math.PI * r * k,
      H = h * k, R = r * k;
    sq(0, 0, W, H, F, tr('侧面', 'Side'));
    S.circle(W / 2, -R, R, { f: TONES.accent.soft, s: TONES.accent.line, w: 1.7 });
    S.circle(W / 2, H + R, R, { f: TONES.accent.soft, s: TONES.accent.line, w: 1.7 });
    S.line([[W / 2, -R], [W / 2 + R, -R]], { s: TONES.accent.line, w: 1.6 });
    S.text(W / 2 + R / 2, -R - 9, 'r', { b: 700, f: TONES.accent.text });
    measure(S, 0, 0, 0, H, `h = ${fmt(h)}`, { off: 12 });
    facts(S, [[tr('侧面的长', 'Side width'), `2πr = ${exact(2 * Math.PI * r)} ≈ ${len(2 * Math.PI * r)}`]]);
    return true;
  }
  if (/cone|圆锥/.test(w)) {
    const r = v[0] || 3, h = v[1] || 4, l = Math.hypot(r, h), k = 130 / l, L = l * k, a = 2 * Math.PI * r / l,
      s = Math.PI / 2 - a / 2, p = q => [L * Math.cos(q), L * Math.sin(q)];
    S.path(
      `M0 0L${P(...p(s))}A${P(L, L)} 0 ${a > Math.PI ? 1 : 0} 1 ${P(...p(s + a))}Z`, { f: F.soft, s: F.line, w: 1.7 },
      [...p(s + a), ...p(s)]
    );
    S.grow(
      -L * (a > Math.PI ? 1 : Math.sin(a / 2)), a > Math.PI ? -L * Math.cos(Math.PI - a / 2 + Math.PI) : 0,
      L * (a > Math.PI ? 1 : Math.sin(a / 2)), L
    );
    S.circle(0, L + r * k, r * k, { f: TONES.accent.soft, s: TONES.accent.line, w: 1.7 });
    S.text(0, L + r * k, `r = ${fmt(r)}`, { b: 600, f: TONES.accent.text });
    S.text(0, L * 0.55, `l = ${exact(l)}`, { b: 600, f: F.text });
    angleMark(S, 0, 0, s, s + (a > Math.PI ? Math.PI * 0.999 : a), 20, { right: false });
    facts(S, [
      [tr('扇形圆心角', 'Sector angle'), `360° × r/l = ${fmt(360 * r / l, 1)}°`],
      [tr('弧长 = 底面周长', 'Arc = base circumference'), exact(2 * Math.PI * r)]
    ]);
    return true;
  }
  if (/pyramid|棱锥/.test(w)) {
    const a = 84, h = 74;
    sq(0, 0, a, a, TONES.accent, tr('底面', 'Base'));
    [
      [[0, 0], [a, 0], [a / 2, -h]], [[a, 0], [a, a], [a + h, a / 2]], [[a, a], [0, a], [a / 2, a + h]],
      [[0, a], [0, 0], [-h, a / 2]]
    ].forEach((t, i) => {
      S.poly(t, { f: F.soft, s: F.line, w: 1.7, j: 1 });
      S.text(...mean(t), tr(`侧面${i + 1}`, `Side ${i + 1}`), { z: 12, f: F.text });
    });
    return true;
  }
  const [a, b, c] = /cuboid|长方|box/.test(w) ? [v[0] || 5, v[1] || 3, v[2] || 2] : [1, 1, 1],
    k = Math.min(330 / (2 * (a + b)), 200 / (c + 2 * b)), A = a * k, B = b * k, H = c * k,
    n = [tr('前', 'Front'), tr('右', 'Right'), tr('后', 'Back'), tr('左', 'Left'), tr('上', 'Top'), tr('下', 'Bottom')];
  let x = 0;
  [A, B, A, B].forEach((z, i) => { sq(x, 0, z, H, i % 2 ? TONES.teal : F, n[i]); x += z; });
  sq(0, -B, A, B, TONES.accent, n[4]);
  sq(0, H, A, B, TONES.accent, n[5]);
  facts(S, [tr('相对的面同色，折起来互不相邻', 'Opposite faces share a colour and never touch')]);
  return true;
});

/* ------------------------------------------------------ free construction */
/** Plain statements ("triangle ABC", "M is the midpoint of AB", "高 CD") in the notation of the constructor below. */
function spelledOut(lines) {
  const out = [], known = new Set(), has = k => known.has(k),
    place = (ks, at) => {
      if (![...ks].every(k => !has(k))) return;
      [...ks].forEach((k, i) => { known.add(k); out.push(`${k} ${at[i].join(',')}`); });
    };
  for (const raw of lines) {
    const m = /^\s*([A-Z])\s*[:=(（]?\s*[(（]?\s*-?[\d.]+\s*[,，\s]/.exec(raw) || /^\s*([A-Z])\s*=/.exec(raw);
    if (m) known.add(m[1]);
  }
  for (const raw of lines) {
    let s = raw.trim().replace(/^(?:let|the|draw|connect|作|连接?)\s*/i, ''), m;
    if ((m = /^(.*?)(?:triangle|△|三角形)\s*([A-Z]{3})(.*)$/i.exec(s))) {
      const how = `${m[1]} ${m[3]}`, k = m[2];
      place(
        k,
        /equilat|等边|正/i.test(how) ? [[0, 0], [4, 0], [2, 3.464]]
          : /isos|等腰/i.test(how) ? [[2, 4], [0, 0], [4, 0]]
          : /right|直角|⊥/i.test(how) ? [[0, 3], [4, 0], [0, 0]]
          : [[0, 0], [5, 0], [1.7, 3.6]]
      );
      out.push(k);
      continue;
    }
    if ((m = /^(.*?)(square|rectangle|parallelogram|rhombus|trapezoid|正方形|矩形|长方形|平行四边形|菱形|梯形|▱)\s*([A-Z]{4})/i.exec(s))) {
      place(
        m[3],
        /square|正方/i.test(m[2]) ? [[0, 0], [4, 0], [4, 4], [0, 4]]
          : /rect|矩|长方/i.test(m[2]) ? [[0, 0], [6, 0], [6, 3.6], [0, 3.6]]
          : /rhom|菱/i.test(m[2]) ? [[0, 0], [5, 0], [8, 4], [3, 4]]
          : /trap|梯/i.test(m[2]) ? [[0, 0], [7, 0], [5, 3.4], [1.6, 3.4]]
          : [[0, 0], [5, 0], [6.6, 3.4], [1.6, 3.4]]
      );
      out.push(m[3]);
      continue;
    }
    if ((m = /^(?:midpoint|中点)\s*([A-Z])\s*(?:of|on|:|是|为|=)?\s*([A-Z]{2})/i.exec(s))
        || (m = /^([A-Z])\s*(?:=|is|是|为)?\s*(?:the\s*)?(?:midpoint\s*(?:of)?\s*([A-Z]{2})|([A-Z]{2})\s*的?中点)/i.exec(s))) {
      out.push(`${m[1]}=mid ${m[2] || m[3]}`);
      known.add(m[1]);
      continue;
    }
    if ((m = /^(?:altitude|height|perpendicular|高|垂线)\s*([A-Z])([A-Z])(?:\s*(?:⊥|to|on|垂直于?|交)\s*([A-Z])([A-Z]))?/i.exec(
        s
      ))) {
      const rest = [...known].filter(k => k !== m[1] && k !== m[2] && /^[A-Z]$/.test(k)).slice(0, 2),
        [a, b] = m[3] ? [m[3], m[4]] : rest;
      if (b && !has(m[2])) { out.push(`${m[2]}=foot ${m[1]} ${a}${b}`); known.add(m[2]); }
      out.push(`dash ${m[1]}${m[2]}`, `angle ${m[1]}${m[2]}${b}`);
      continue;
    }
    s = s.replace(/^(?:segment|line|side|median|bisector|diagonal|线段|中线|对角线|平分线)\s*(?=[A-Z]{2})/i, '');
    out.push(s);
  }
  return out;
}
def('geo geometry construct construction figure 几何 几何图 作图', (d, o, S) => {
  const lines = spelledOut(
      isObj(d)
        ? [
            ...Object.entries(d)
              .filter(([, v]) => Array.isArray(v) || typeof v === 'string' || isObj(v))
              .map(([k, v]) => (Array.isArray(v) && nums(v).length === 2 && v.length === 2 ? `${k} ${v.join(',')}`
                : `${k}=${v}`)),
            ...list(opt(o, 'draw', 'lines', 'shapes', 'with') ?? []).map(String)
          ]
        : (Array.isArray(d) ? d : str(d, 900).split(/\s*[;；\n]\s*/)).map(q => (Array.isArray(q)
            ? `${q[0]} ${q.slice(1).flat().join(',')}`
            : String(q)))
    ),
    pt = {}, todo = [], NAME = "[A-Z](?:'|′|\\d)?", letters = s => s.match(new RegExp(NAME, 'g')) || [];
  const at = k => { if (!pt[k]) throw 0; return pt[k]; },
    meet = (a, b, c, e) => {
      const u = minus(b, a), v = minus(e, c), k = cross(u, v);
      if (Math.abs(k) < 1e-9) throw 0;
      return add(a, u, cross(minus(c, a), v) / k);
    },
    foot = (p, a, b) => { const u = minus(b, a); return add(a, u, dot(minus(p, a), u) / dot(u, u)); },
    inc = (a, b, c) => {
      const [x, y, z] = [dist(b, c), dist(a, c), dist(a, b)], s = x + y + z;
      return [(x * a[0] + y * b[0] + z * c[0]) / s, (x * a[1] + y * b[1] + z * c[1]) / s];
    };
  try {
    for (const raw of lines) {
      const s = raw.trim();
      let m;
      if (!s) continue;
      if ((m = new RegExp(`^(${NAME})\\s*[:=(（]?\\s*[(（]?\\s*(-?[\\d.]+)\\s*[,，\\s]\\s*(-?[\\d.]+)\\s*[)）]?$`).exec(s))) {
        pt[m[1]] = [Number(m[2]), Number(m[3])];
        continue;
      }
      if ((m = new RegExp(`^(${NAME})\\s*=\\s*(.+)$`).exec(s)) && !/^[A-Z]{2}/.test(m[1])) {
        const e = m[2], L = letters(e).map(k => (pt[k] ? at(k) : null));
        const n = (e.match(/-?\d+(?:\.\d+)?(?:\/\d+)?/g) || []).map(num);
        pt[m[1]] = /mid|中点/i.test(e) ? mid(L[0], L[1])
          : /foot|perp|垂足/i.test(e) ? foot(L[0], L[1], L[2])
          : /centroid|重心/i.test(e) ? mean(L)
          : /incent|内心/i.test(e) ? inc(...L)
          : /circumc|外心/i.test(e) ? circum(...L)
          : /orthoc|垂心/i.test(e)
          ? (() => {
              const c = circum(...L);
              return [L[0][0] + L[1][0] + L[2][0] - 2 * c[0], L[0][1] + L[1][1] + L[2][1] - 2 * c[1]];
            })()
          : /bisect|平分/i.test(e)
          ? add(L[1], minus(L[2], L[1]), dist(L[0], L[1]) / (dist(L[0], L[1]) + dist(L[0], L[2])))
          : /rot|旋转/i.test(e)
          ? (() => {
              const t = rad(n.at(-1)), v = minus(L[0], L[1]);
              return [
                L[1][0] + v[0] * Math.cos(t) - v[1] * Math.sin(t), L[1][1] + v[0] * Math.sin(t) + v[1] * Math.cos(t)
              ];
            })()
          : /refl|mirror|对称/i.test(e) ? add(foot(L[0], L[1], L[2]), minus(foot(L[0], L[1], L[2]), L[0]))
          : /∩|×|\bx\b|meet|cross|交/i.test(e) ? meet(...L)
          : /\+/.test(e) ? [L[0][0] + L[1][0] - L[2][0], L[0][1] + L[1][1] - L[2][1]]
          : n.length ? add(L[0], minus(L[1], L[0]), n[0])
          : L[0];
        if (!pt[m[1]]?.every(Number.isFinite)) return false;
        continue;
      }
      todo.push(s);
    }
  } catch { return false; }
  const P0 = Object.entries(pt);
  if (P0.length < 2 || P0.length > 20) return false;
  const reach = P0.map(p => p[1]), circles = [], obj = [];
  try {
    for (const s of todo) {
      const L = letters(s), n = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number).at(-1);
      if (/^(circle|圆|⊙|incircle|内切圆|circumcircle|外接圆)/i.test(s)) {
        const c = /incircle|内切/i.test(s) ? inc(...L.map(at)) : L.length > 2 ? circum(...L.map(at)) : at(L[0]),
          r = /incircle|内切/i.test(s) ? dist(c, foot(c, at(L[0]), at(L[1])))
            : L.length > 2 ? dist(c, at(L[0]))
            : L.length === 2 ? dist(c, at(L[1]))
            : n;
        if (!(r > 0)) return false;
        circles.push([c, r]);
        reach.push([c[0] - r, c[1] - r], [c[0] + r, c[1] + r]);
      } else
        obj.push([s, L, n]);
    }
  } catch { return false; }
  const f = fit(reach, 350, 250), q = Object.fromEntries(P0.map(([k, v]) => [k, f(v)])), G = mean(Object.values(q)),
    nb = {};
  const near = (a, b) => { (nb[a] ??= []).push(b); (nb[b] ??= []).push(a); };
  circles.forEach(([c, r], i) => S.circle(...f(c), r * f.k, { s: toneAt(i + 2).line, w: 1.8 }));
  const seen = new Set(),
    seg = (a, b, look) => {
      near(a, b);
      const k = [a, b].sort().join();
      if (seen.has(k) && !look.force) return;
      seen.add(k);
      S.line([q[a], q[b]], look);
    },
    tick = (a, b, n) => {
      const m = mid(q[a], q[b]), t = dirOf(q[a], q[b]);
      S.path(
        range(n, i => {
          const g = (i - (n - 1) / 2) * 4.5, c = [m[0] + Math.cos(t) * g, m[1] + Math.sin(t) * g];
          return `M${P(c[0] - Math.sin(t) * 6, c[1] + Math.cos(t) * 6)}L${P(c[0] + Math.sin(t) * 6, c[1] - Math.cos(t) * 6)}`;
        }).join(''),
        { s: TONES.accent.line, w: 1.7 }
      );
    };
  let eq = 0, par = 0;
  const out = [], late = [];
  for (const [s, L, n] of obj) {
    if (L.some(k => !q[k])) return false;
    if (/^(angle|∠|角)/i.test(s) && L.length > 2) {
      late.push(() => {
        const [a, b, c] = L, u = minus(pt[a], pt[b]), v = minus(pt[c], pt[b]),
          t = Math.acos(clamp(dot(u, v) / Math.hypot(...u) / Math.hypot(...v), -1, 1)) * DEG;
        interior(
          S, q[a], q[b], q[c], /[?？]/.test(s) ? '?' : Math.abs(t - 90) < 0.01 ? '' : `${fmt(t, 1)}°`,
          { s: TONES.accent.line, c: TONES.accent.text, f: Math.abs(t - 90) < 0.01 ? 0 : TONES.accent.soft, b: 600 }
        );
      });
    } else if (/⊥|perp/i.test(s) && L.length > 3) {
      const x = meet(...L.map(at)), z = f(x);
      const far = (a, b) => (dist(z, q[a]) > dist(z, q[b]) ? q[a] : q[b]);
      seg(L[0], L[1], vis);
      seg(L[2], L[3], vis);
      angleMark(S, ...z, dirOf(z, far(L[0], L[1])), dirOf(z, far(L[2], L[3])), 14, { s: TONES.accent.line });
    } else if (/\/\/|∥|parallel/i.test(s) && L.length > 3) {
      par++;
      [[L[0], L[1]], [L[2], L[3]]].forEach(([a, b]) => {
        seg(a, b, vis);
        const m = mid(q[a], q[b]), t = dirOf(q[a], q[b]) + (Math.cos(dirOf(q[a], q[b])) < -0.01 ? Math.PI : 0);
        S.path(
          range(par, i => {
            const c = [m[0] + Math.cos(t) * i * 6, m[1] + Math.sin(t) * i * 6];
            return `M${P(c[0] - 7 * Math.cos(t - 0.6), c[1] - 7 * Math.sin(t - 0.6))}L${P(...c)}L${P(c[0] - 7 * Math.cos(t + 0.6), c[1] - 7 * Math.sin(t + 0.6))}`;
          }).join(''),
          { s: TONES.teal.line, w: 1.7 }
        );
      });
    } else if (/=/.test(s) && L.length > 3) {
      eq++;
      for (let i = 0; i + 1 < L.length; i += 2) { seg(L[i], L[i + 1], vis); tick(L[i], L[i + 1], eq); }
    } else if (/^(line|直线)/i.test(s)) {
      const [a, b] = L, t = minus(q[b], q[a]), k = 34 / (Math.hypot(...t) || 1);
      near(a, b);
      S.line([add(q[a], t, -k), add(q[b], t, k)], vis);
    } else if (/^(ray|射线)/i.test(s)) {
      const [a, b] = L, t = minus(q[b], q[a]), k = 34 / (Math.hypot(...t) || 1);
      near(a, b);
      S.line([q[a], add(q[b], t, k)], { ...vis, e: 9 });
    } else if (/^(len|length|长)/i.test(s)) {
      seg(L[0], L[1], vis);
      late.push(() => sideLabel(S, q[L[0]], q[L[1]], G, exact(dist(pt[L[0]], pt[L[1]]))));
    } else if (/^(area|面积)/i.test(s))
      out.push([`S(${L.join('')})`, fmt(Math.abs(area(L.map(at))))]);
    else if (/^(dash|dashed|虚线)/i.test(s))
      seg(L[0], L[1], { s: TONES.accent.line, w: 1.6, d: '5 4' });
    else if (/^(fill|shade|阴影)/i.test(s))
      S.poly(L.map(k => q[k]), { f: TONES.accent.soft, l: 'back' });
    else if (L.length > 2) {
      S.poly(L.map(k => q[k]), { f: TONES.info.soft, l: 'back', o: seen.size ? 0.55 : 1 });
      L.forEach((k, i) => seg(k, L[(i + 1) % L.length], { ...vis, s: TONES.info.line }));
    } else if (L.length === 2) {
      seg(L[0], L[1], { s: seen.size > 2 ? TONES.teal.line : TONES.info.line, w: 2 });
      if (n && /:|=/.test(s)) late.push(() => sideLabel(S, q[L[0]], q[L[1]], G, fmt(n)));
    }
  }
  if (!obj.length && !circles.length) S.poly(Object.values(q), { f: TONES.info.soft, s: TONES.info.line, w: 2, j: 1 });
  late.forEach(z => z());
  Object.entries(q).forEach(([k, p]) => {
    S.dot(...p, { r: 3.4 });
    const dirs = (nb[k] || []).map(j => dirOf(p, q[j]));
    const best = range(16, i => i * Math.PI / 8).map(a => [
      Math.min(1.5, ...dirs.map(u => Math.abs(Math.atan2(Math.sin(a - u), Math.cos(a - u)))))
        + 0.1 * Math.cos(a - dirOf(G, p)),
      a
    ]).sort((a, b) => b[0] - a[0])[0][1];
    S.text(p[0] + Math.cos(best) * 14, p[1] + Math.sin(best) * 14, k, { b: 700, z: 14, h: 1 });
  });
  facts(S, out);
  return true;
});

/* --------------------------------------------------------------- patterns */
def('fractal koch sierpinski 分形 科赫雪花 谢尔宾斯基', (d, o, S, key) => {
  const w = `${str(isObj(d) ? opt(d, 'type', 'name') : typeof d === 'string' ? d : '')} ${key}`.toLowerCase(),
    n = clamp(
      Math.round(
        num(
            isObj(d) ? opt(d, 'n', 'depth')
              : Array.isArray(d) ? d.at(-1)
              : typeof d === 'number' ? d
              : opt(o, 'n', 'depth', 'level')
          ) || 4
      ),
      1, 5
    ),
    R = 200, h = R * Math.sqrt(3) / 2;
  if (/sierp|谢尔/.test(w)) {
    let T = [[[0, h], [R, h], [R / 2, 0]]];
    range(n + 1).forEach(k => {
      S.on(k + 1, k === n ? null : k + 1, () => S.path(
        T.map(t => `M${t.map(p => P(...p)).join('L')}Z`).join(''), { f: TONES.info.line }, [0, 0, R, h]
      ));
      S.step(
        tr(`第 ${k} 层`, `Level ${k}`),
        tr(
          `${3 ** k} 个三角形，剩下面积 ${fmt((3 / 4) ** k * 100, 1)}%。`,
          `${3 ** k} triangles, ${fmt((3 / 4) ** k * 100, 1)}% of the area left.`
        )
      );
      T = T.flatMap(([a, b, c]) => [[a, mid(a, b), mid(a, c)], [mid(a, b), b, mid(b, c)], [mid(a, c), mid(b, c), c]]);
    });
    return true;
  }
  const m = Math.min(n, 4);
  let L = [[0, h], [R / 2, 0], [R, h], [0, h]];
  range(m + 1).forEach(k => {
    S.on(k + 1, k === m ? null : k + 1, () => S.path(
      `M${L.map(p => P(...p)).join('L')}Z`, { f: TONES.info.soft, s: TONES.info.line, w: 1.3 }, [0, 0, R, h * 4 / 3]
    ));
    S.step(
      tr(`第 ${k} 次`, `Round ${k}`),
      tr(
        `${3 * 4 ** k} 条边，周长是最初的 ${fmt((4 / 3) ** k, 2)} 倍。`, `${3 * 4 ** k} edges, perimeter ×${fmt((4 / 3) ** k, 2)}.`
      )
    );
    L = L.slice(1).reduce(
      (out, b, i) => {
        const a = L[i], v = minus(b, a), p = add(a, v, 1 / 3), q = add(a, v, 2 / 3), u = minus(q, p), c = Math.PI / 3;
        out.push(
          p, [p[0] + u[0] * Math.cos(-c) - u[1] * Math.sin(-c), p[1] + u[0] * Math.sin(-c) + u[1] * Math.cos(-c)], q, b
        );
        return out;
      },
      [L[0]]
    );
  });
  return true;
});
def('spiral fibonacci goldenspiral fibonaccispiral goldenratio golden 斐波那契螺旋 黄金螺旋 黄金分割', (d, o, S) => {
  const n = clamp(Math.round(num(Array.isArray(d) ? d.length : isObj(d) ? Object.values(d)[0] : d) || 8), 3, 10),
    F = [1, 1];
  while (F.length < n) F.push(F.at(-1) + F.at(-2));
  let [x1, y1, x2, y2] = [0, 0, 1, 1];
  const sq = [[0, 0, 1, 0]];
  for (let i = 1; i < n; i++) {
    const s = F[i], k = (i - 1) % 4;
    if (k === 0) {
      sq.push([x2, y2 - s, s, 1]);
      x2 += s;
      y1 = Math.min(y1, y2 - s);
    } else if (k === 1) {
      sq.push([x2 - s, y1 - s, s, 2]);
      y1 -= s;
    } else if (k === 2) { sq.push([x1 - s, y1, s, 3]); x1 -= s; } else { sq.push([x1, y2, s, 0]); y2 += s; }
  }
  const u = 330 / (x2 - x1);
  let path = '';
  sq.forEach(([x, y, s], i) => {
    const X = (x - x1) * u, Y = (y - y1) * u, L = s * u, k = (i + 3) % 4, t = toneAt(i);
    S.rect(X, Y, L, L, { f: t.soft, s: C.sheet, w: 1.2 });
    if (L > 15) S.text(X + L / 2, Y + L / 2, s, { b: 700, z: clamp(L * 0.24, 11, 22), f: t.text });
    const A = {
      3: [[X, Y], [X + L, Y + L]], 0: [[X, Y + L], [X + L, Y]], 1: [[X + L, Y + L], [X, Y]],
      2: [[X + L, Y], [X, Y + L]]
    }[k];
    path += `M${P(...A[0])}A${P(L, L)} 0 0 0 ${P(...A[1])}`;
  });
  S.path(path, { s: C.head, w: 2.2 });
  facts(S, [
    [tr('相邻两项的比', 'Neighbour ratio'), `${F[n - 1]} / ${F[n - 2]} = ${fmt(F[n - 1] / F[n - 2], 4)}`],
    [tr('黄金比', 'Golden ratio'), '1.6180…']
  ]);
  return true;
});
