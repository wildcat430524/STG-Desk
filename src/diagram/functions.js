/** Functions, equations, regions, vectors and the numerical methods built on them. */
import { C, P, TONES, atMost, clamp, facts, fmt, isNum, isObj, list, num, nums, of, opt, range, str, sub, sure, toneAt, tr } from './core.js';
import { build, cleanExpr, diff, exact, extrema, fnOf, integrate, parse, pretty, roots, show, slope, snap, varsOf } from './math.js';
import { contour, curveEnd, drawArea, drawCurve, frame } from './plane.js';
import { solveLine } from './solutions.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };

const interval = v => {
  const p = nums(Array.isArray(v) ? v : typeof v === 'string' ? v.split(/\.\.|[,，~]|至|to/) : []);
  return p.length >= 2 && p[0] !== p[1] ? [Math.min(p[0], p[1]), Math.max(p[0], p[1])] : null;
};
/** The x-range the tutor gave, in any of the usual words. */
const xRange = o => {
  const lo = num(opt(o, 'from', 'start', 'lower')), hi = num(opt(o, 'to', 'end', 'upper'));
  return interval(opt(o, 'x', 'xRange', 'domain', 'interval', 'range', '定义域'))
    || (isNum(lo) && isNum(hi) && lo < hi ? [lo, hi] : null);
};
const isTrig = t => /"f":"(?:arc)?(?:sin|cos|tan|cot|sec|csc)"/.test(JSON.stringify(t));
const pt = (x, y) => `(${exact(x)}, ${exact(y)})`;
/** Named constants in the spec ("a":2 or "a":[2,0,5]) become values of the expression. */
export function scopeOf(o) {
  const env = {};
  for (const [k, v] of Object.entries(o))
    if (/^[a-zA-Z]$/.test(k) && k !== 'x' && k !== 'y') {
      const n = num(Array.isArray(v) ? v[0] : v);
      if (isNum(n)) env[k] = n;
    }
  return env;
}
/** "x^2 if x<0" / "x^2, x<0" / "x^2 {x<0}" → expression plus condition. */
function piece(src, env) {
  const s = str(src, 200),
    m = /^(.*?)(?:\s*(?:,|，|;|\{|\(|\bif\b|\bwhen\b|当|若)\s*)([^,，{}]*[<>≤≥][^{}]*?)[})]?\s*$/i.exec(s);
  const f = fnOf(m ? m[1] : s, env);
  if (!f || !m) return f;
  const parts = cleanExpr(m[2]).split(/(<=|>=|<|>)/);
  let lo = -Infinity, hi = Infinity, loIn = false, hiIn = false;
  for (let i = 1; i < parts.length; i += 2) {
    const L = parts[i - 1].trim(), R = parts[i + 1].trim(), op = parts[i],
      n = L === f.arg ? num(R) ?? parseConst(R) : num(L) ?? parseConst(L);
    if (!isNum(n)) continue;
    const upper = (L === f.arg) === op.startsWith('<');
    if (upper) { hi = n; hiIn = op.length > 1; } else { lo = n; loIn = op.length > 1; }
  }
  return Object.assign(
    x => (x < lo || x > hi || (x === lo && !loIn) || (x === hi && !hiIn) ? NaN : f(x)), f,
    { raw: f, lo, hi, loIn, hiIn }
  );
}
const parseConst = s => { const t = parse(s); return t && !varsOf(t).size ? build(t)({}) : null; };

/** A window that shows what matters: zeros, turning points and the origin. */
function window1(fs, o) {
  const given = xRange(o);
  const trig = fs.some(f => isTrig(f.tree));
  const bounded = fs.every(f => isNum(f.lo) && isNum(f.hi));
  let x = given;
  if (!x && bounded) x = [Math.min(...fs.map(f => f.lo)), Math.max(...fs.map(f => f.hi))];
  if (!x && trig) x = [-2 * Math.PI, 2 * Math.PI];
  if (!x) {
    const keep = [0];
    for (const f of fs) {
      keep.push(...roots(f, -10, 10).slice(0, 6), ...extrema(f, -10, 10).slice(0, 6).map(e => e.x));
      if (isNum(f.lo)) keep.push(f.lo);
      if (isNum(f.hi)) keep.push(f.hi);
    }
    for (const [i, f] of fs.entries())
      for (const g of fs.slice(i + 1)) if (!g.prime) keep.push(...roots(t => f(t) - g(t), -10, 10).slice(0, 4));
    for (const p of [].concat(opt(o, 'tangent', 'at', 'points') ?? [])) {
      const n = num(Array.isArray(p) ? p[0] : p);
      if (isNum(n)) keep.push(n);
    }
    const area = interval(opt(o, 'area', 'integral', 'integrate', 'shade'));
    if (area) keep.push(...area);
    const lo = Math.min(...keep), hi = Math.max(...keep), pad = Math.max(1.6, (hi - lo) * 0.32);
    const grows = fs.some(f => /"op":"\^","a":(?:\{"n"|\{"v":"e")|"f":"exp"/.test(JSON.stringify(f.tree)));
    x = keep.length > 1 ? [lo - pad, hi + pad] : grows ? [-3, 3] : [-5, 5];
    const starts = fs.map(f => range(41, i => x[0] + (x[1] - x[0]) * i / 40).find(t => isNum(f(t)))).filter(isNum);
    if (starts.length === fs.length && Math.min(...starts) > x[0] + (x[1] - x[0]) * 0.3)
      x = [Math.min(...starts) - 1.2, Math.max(x[1], Math.min(...starts) + 8)];
  }
  let y = interval(opt(o, 'y', 'yRange', '值域'));
  if (!y) {
    const [a, b] = x, must = [0], all = [], turns = [];
    for (const f of fs) {
      const ys = range(161, i => f(a + (b - a) * i / 160)).filter(isNum); all.push(...ys);
      if (isNum(f(0)) && a <= 0 && b >= 0) must.push(f(0));
      const peaks = extrema(f, a, b);
      if (!f.prime) for (const e of peaks) turns.push(e.y);
      for (const e of peaks.slice(0, 8)) must.push(e.y);
    }
    if (!all.length) return null;
    all.sort((p, q) => p - q);
    const q = t => all[Math.floor((all.length - 1) * t)], spread = q(0.86) - q(0.14) || Math.abs(q(0.5)) || 1;
    let lo = Math.min(...must.filter(m => Math.abs(m) < spread * 30), q(0.1)),
      hi = Math.max(...must.filter(m => Math.abs(m) < spread * 30), q(0.9));
    if (new Set(turns.map(t => t.toFixed(4))).size > 1 && !trig) {
      const top = Math.max(0, ...turns), low = Math.min(0, ...turns), room = (top - low) * 0.7;
      lo = Math.max(all[0], low - room);
      hi = Math.min(all.at(-1), top + room);
    } else if (all[0] > lo - spread * 0.5) lo = Math.min(lo, all[0]);
    if (all.at(-1) < hi + spread * 0.5) hi = Math.max(hi, all.at(-1));
    const pad = (hi - lo || 2) * 0.13;
    y = [lo - pad, hi + pad];
  }
  return { x, y, pi: trig && x[1] - x[0] > 3 };
}

/** Vertical asymptotes: places where |f| blows up. */
function poles(f, a, b) {
  const out = [], n = 400, h = (b - a) / n;
  for (let i = 0; i <= n; i++) {
    const x = a + i * h, u = f(x - h * 0.51), w = f(x + h * 0.51);
    if (!isNum(u) || !isNum(w)) continue;
    let lo = x - h * 0.51, hi = x + h * 0.51;
    if (Math.sign(u) === Math.sign(w) && !(Math.abs(f(x)) > 50 * Math.max(Math.abs(u), Math.abs(w), 1e-9))
        && isNum(f(x)))
      continue;
    for (let k = 0; k < 40; k++) {
      const m = (lo + hi) / 2;
      if (Math.abs(f(lo)) > Math.abs(f(hi))) hi = m; else lo = m;
    }
    const m = (lo + hi) / 2;
    if (Math.abs(f(m - 1e-7)) > 1e4 || Math.abs(f(m + 1e-7)) > 1e4) {
      const s = snap(m);
      if (!out.length || s - out.at(-1) > h) out.push(s);
    }
  }
  return out.slice(0, 6);
}

// Reject periods too short for the sampling grid before looking for roots.
// Sampling the phase itself avoids aliasing very fast waves as slower ones.
function undersampled(tree, arg, env, limits) {
  if (!tree) return false;
  if (/^(sin|cos|tan|cot|sec|csc)$/.test(tree.f)) {
    const phase = build(tree.args[0]), [a, b] = limits;
    if (Math.abs(phase({ ...env, [arg]: b }) - phase({ ...env, [arg]: a })) > 120 * Math.PI) return true;
  }
  return [tree.a, tree.b, ...(tree.args || [])].some(t => t && undersampled(t, arg, env, limits));
}
function plot(S, sources, o) {
  const env = scopeOf(o),
    fs = sources.map(s => piece(isObj(s) ? opt(s, 'fn', 'expr', 'y', 'f', 'label') : s, env))
      .filter(sure(Boolean))
      .filter(atMost(6));
  if (!fs.length) return false;
  const limits = xRange(o) || [-10, 10];
  if (fs.some(f => undersampled(f.tree, f.arg, env, limits))) return false;
  const base = fs[0], wantsPrime = opt(o, 'derivative', 'prime', '导数');
  if (wantsPrime && fs.length === 1) {
    const d = diff(base.tree, base.arg);
    if (!d) return false;
    const run = build(d), scope = { ...env };
    fs.push(Object.assign(x => { scope[base.arg] = x; return run(scope); }, {
      tree: d, text: show(d), arg: base.arg, prime: true
    }));
  }
  const win = window1(fs, o);
  if (!win) return false;
  const fr = frame(S, { x: win.x, y: win.y, pi: win.pi, xl: base.arg, yl: 'y', h: 290 });
  const touch = opt(o, 'tangent', 'tangentAt', '切线');
  const touches = touch === undefined || touch === false ? [] : [].concat(touch).slice(0, 2);
  const focusAt = x => touches.some(value => Math.abs(x - (num(value) ?? 1)) < 1e-6);
  const [a, b] = win.x, info = [], solo = fs.length === 1;
  const area = interval(opt(o, 'area', 'integral', 'integrate', 'shade', '积分'));
  if (area) {
    const g = fs[1] && !fs[1].prime ? fs[1] : () => 0;
    drawArea(S, fr, base, area[0], area[1], { f: TONES.accent.line, o: 0.16 }, g);
    const between = g === fs[1],
      value = integrate(x => (between ? Math.abs(base(x) - g(x)) : base(x)), area[0], area[1]);
    for (const x of area)
      S.line([[fr.X(x), fr.Y(g(x))], [fr.X(x), fr.Y(base(x))]], { s: TONES.accent.line, w: 1.2, d: '4 3', k: 0.4 });
    info.push([
      between ? tr('围成的面积', 'Enclosed area') : `∫ ${exact(area[0])} → ${exact(area[1])}`, exact(value, { digits: 3 })
    ]);
  }
  for (const x of poles(base, a, b)) {
    S.line([[fr.X(x), 0], [fr.X(x), fr.h]], { s: C.ink3, w: 1.3, d: '5 4', k: 0.6 });
    if (solo) S.label(fr.X(x), 14, `${base.arg} = ${exact(x)}`, { z: 11.5, f: C.ink2, p: 'e' });
  }
  fs.forEach((f, i) => {
    const t = toneAt(i), pieces = drawCurve(S, fr, f, { s: t.line, d: f.prime ? '7 4' : 0 });
    if (!pieces.length) return;
    const [ex, ey] = curveEnd(pieces, fr), src = sources[i], given = isObj(src) ? str(opt(src, 'label', 'name')) : '';
    S.label(
      ex, ey, given || (f.prime ? `y′ = ${f.text}` : `${pieces.length && f.lo !== undefined ? '' : 'y = '}${f.text}`),
      { f: t.text, b: 600, p: 'nw', g: 9 }
    );
    if (f.lo !== undefined)
      for (const [x, inside] of [[f.lo, f.loIn], [f.hi, f.hiIn]])
        if (isNum(x) && x >= a - 1e-9 && x <= b + 1e-9 && isNum(f.raw(x)))
          S.dot(fr.X(x), fr.Y(f.raw(x)), { f: t.line, open: !inside });
  });
  if (solo || wantsPrime) {
    const zeros = roots(base, a, b), peaks = extrema(base, a, b).filter(p => p.y >= win.y[0] && p.y <= win.y[1]);
    const quiet = opt(o, 'points') === false || zeros.length + peaks.length > 9;
    if (!quiet) {
      zeros.slice(0, 6).forEach(x => {
        S.dot(fr.X(x), fr.Y(0), { f: TONES.info.line });
        if (!win.pi && !focusAt(x) && !peaks.some(p => Math.abs(p.x - x) < 1e-4))
          S.label(fr.X(x), fr.Y(0), pt(x, 0), { z: 12, p: 'ne' });
      });
      peaks.slice(0, 6).forEach(e => {
        S.dot(fr.X(e.x), fr.Y(e.y), { f: TONES.accent.line });
        if (!focusAt(e.x)) S.label(fr.X(e.x), fr.Y(e.y), pt(e.x, e.y), { z: 12, p: e.kind === 'max' ? 'n' : 's' });
      });
      const y0 = base(0);
      if (isNum(y0) && a < 0 && b > 0 && Math.abs(y0) > 1e-9 && !peaks.some(p => Math.abs(p.x) < 1e-3) && !win.pi) {
        S.dot(fr.X(0), fr.Y(y0), { f: C.ink2, r: 3.6 });
        S.label(fr.X(0), fr.Y(y0), pt(0, y0), { z: 12, f: C.ink2, p: 'e' });
      }
    }
    if (zeros.length && zeros.length < 5)
      info.push([tr('零点', 'Zeros'), `${base.arg} = ${zeros.map(x => exact(x)).join(', ')}`]);
    if (peaks.length && peaks.length < 4)
      for (const kind of ['max', 'min']) {
        const hit = peaks.filter(p => p.kind === kind);
        if (hit.length)
          info.push([
            kind === 'max' ? tr('极大值', 'Maximum') : tr('极小值', 'Minimum'), hit.map(p => exact(p.y)).join(', ')
          ]);
      }
    if (wantsPrime && fs[1]) info.push(['f′(x)', fs[1].text]);
  } else {
    let shown = 0;
    fs.forEach((f, i) => fs.slice(i + 1).forEach(g => {
      if (g.prime) return;
      for (const x of roots(t => f(t) - g(t), a, b).slice(0, 4)) {
        const y = f(x);
        if (shown > 6 || !isNum(y) || y < win.y[0] || y > win.y[1]) continue;
        shown++;
        S.dot(fr.X(x), fr.Y(y));
        S.label(fr.X(x), fr.Y(y), pt(x, y), { z: 12, p: 'e' });
      }
    }));
  }
  for (const raw of touches) {
    const x = num(raw) ?? 1, y = base(x), k = slope(base, x);
    if (!smoothAt(base, x, y, k)) return false;
    const kk = snap(k), c = snap(y - k * x), line = q => y + k * (q - x);
    drawCurve(S, fr, line, { s: TONES.accent.line, w: 1.9 });
    S.dot(fr.X(x), fr.Y(y), { f: TONES.accent.line, r: 5 });
    S.label(fr.X(x), fr.Y(y), pt(x, y), { p: 'se', b: 600 });
    info.push([tr(`x = ${exact(x)} 处斜率`, `Slope at x = ${exact(x)}`), exact(kk)], [
      tr('切线', 'Tangent'),
      `y = ${show({ op: c < 0 ? '-' : '+', a: { op: '*', a: { n: kk }, b: { v: 'x' } }, b: { n: Math.abs(c) } }).replace(/^(−?)1x/, '$1x').replace(/^0x [+−] /, c < 0 ? '−' : '')}`
    ]);
  }
  for (const p of Array.isArray(o.points) ? o.points : []) {
    const x = num(Array.isArray(p) ? p[0] : p), y = Array.isArray(p) && isNum(num(p[1])) ? num(p[1]) : base(x);
    if (isNum(x) && isNum(y)) {
      S.dot(fr.X(x), fr.Y(y));
      S.label(fr.X(x), fr.Y(y), str(Array.isArray(p) ? p[2] : '') || pt(x, y), { p: 'ne' });
    }
  }
  if (!touches.length && !area && (solo || fs[1]?.prime)) {
    const points = range(49, i => a + (b - a) * i / 48).map(x => {
      const y = base(x), other = fs[1]?.(x);
      if (!isNum(y) || y < fr.ya || y > fr.yb) return null;
      if (fs[1] && (!isNum(other) || other < fr.ya || other > fr.yb)) return null;
      return [fr.X(x), fr.Y(y), `${base.arg} = ${fmt(x)}   ·   y = ${fmt(y)}${fs[1] ? '   ·   y′ = ' + fmt(other) : ''}`,
        fr.X(x), fs[1] ? fr.Y(other) : fr.ay];
    }).filter(Boolean);
    S.probe(tr('沿曲线读数', 'Trace'), points, Math.floor(points.length / 2));
  }
  if (info.length) facts(S, info.slice(0, 5));
  return true;
}

/** x² + y² = 25, xy = 1 …: any relation between x and y. */
function implicit(S, sources, o) {
  const eqs = sources.map(s => {
    const m = /^(.*?)=(.*)$/.exec(cleanExpr(str(s, 200)));
    const l = m && parse(m[1]), r = m && parse(m[2]);
    return l && r ? { run: build({ op: '-', a: l, b: r }), text: pretty(s) } : null;
  })
    .filter(sure(Boolean))
    .filter(atMost(5));
  if (!eqs.length) return false;
  const env = scopeOf(o), F = eqs.map(e => {
    const point = { ...env, x: 0, y: 0 };
    return (x, y) => { point.x = x; point.y = y; return e.run(point); };
  });
  let x = interval(o.x), y = interval(o.y);
  if (!x || !y) {
    let R = 2;
    for (const size of [2, 4, 6, 10, 16, 30, 60, 120]) {
      R = size;
      const probe = { X: q => q, Y: q => q, xa: -size, xb: size, ya: -size, yb: size, w: 100, h: 100 };
      const pts = F.flatMap(f => contour(probe, f, 40)).flat();
      if (!pts.length) continue;
      const m = Math.max(...pts.flat().map(Math.abs));
      if (m < size * 0.97) { R = m * 1.28; break; }
      R = Math.min(size, 10);
      if (size >= 10) break;
    }
    x = x || [-R * 1.15, R * 1.15];
    y = y || [-R, R];
  }
  const fr = frame(S, { x, y, equal: true, w: 400, h: 330, xl: 'x', yl: 'y' });
  eqs.forEach((e, i) => {
    const lines = contour(fr, F[i], 100), t = toneAt(i);
    if (!lines.length) return;
    S.path(lines.map(l => `M${l.map(p => P(...p)).join('L')}`).join(''), { s: t.line, w: 2.2 });
    lines.forEach(l => S.lines.push([l, 1]));
    const spot = lines.flat().reduce((p, q) => (q[0] - q[1] > p[0] - p[1] ? q : p));
    S.label(spot[0], spot[1], e.text, { f: t.text, b: 600, p: 'ne' });
  });
  return true;
}

/** Feasible region of linear constraints, with the optimum solved at a vertex. */
function region(S, sources, o, plane = false) {
  const env = scopeOf(o), cons = [];
  for (const s of sources.flatMap(q => str(q, 200).split(/[;；]/))) {
    const parts = cleanExpr(s).split(/(<=|>=|<|>)/);
    for (let i = 1; i < parts.length; i += 2) {
      const l = parse(parts[i - 1]), r = parse(parts[i + 1]);
      if (!l || !r) return false;
      const sign = parts[i][0] === '<' ? 1 : -1, run = build({ op: '-', a: l, b: r });
      cons.push({
        g: (x, y) => sign * run({ ...env, x, y }), strict: parts[i].length < 2,
        text: pretty(`${parts[i - 1]}${parts[i]}${parts[i + 1]}`), plane: varsOf(l).has('y') || varsOf(r).has('y')
      });
    }
  }
  // One unknown needs only the number line, which is a kind of its own.
  if (!cons.length || (!plane && !cons.some(c => c.plane))) return false;
  for (const c of cons) {
    const c0 = c.g(0, 0);
    c.a = c.g(1, 0) - c0;
    c.b = c.g(0, 1) - c0;
    c.c = c0;
    c.linear = Math.abs(c.g(2, 3) - (2 * c.a + 3 * c.b + c0)) < 1e-6;
  }
  const linear = cons.every(c => c.linear), corners = [];
  if (linear)
    for (const [i, p] of cons.entries())
      for (const q of cons.slice(i + 1)) {
        const D = p.a * q.b - q.a * p.b;
        if (Math.abs(D) < 1e-9) continue;
        const x = snap((p.b * q.c - q.b * p.c) / D), y = snap((q.a * p.c - p.a * q.c) / D);
        if (cons.every(c => c.g(x, y) <= 1e-6) && !corners.some(k => Math.hypot(k[0] - x, k[1] - y) < 1e-6))
          corners.push([x, y]);
      }
  // Curved constraints: grow a window until the feasible set no longer touches it.
  if (!linear)
    for (const R of [2, 3, 5, 8, 12, 20, 40]) {
      const hit = [];
      for (let i = 0; i <= 60; i++)
        for (let j = 0; j <= 60; j++) {
          const px = -R + 2 * R * i / 60, py = -R + 2 * R * j / 60;
          if (cons.every(c => c.g(px, py) <= 0)) hit.push([px, py]);
        }
      if (!hit.length) continue;
      const m = Math.max(...hit.flat().map(Math.abs));
      if (m < R * 0.96 || R === 5) {
        corners.span = [
          [Math.min(...hit.map(p => p[0])), Math.min(...hit.map(p => p[1]))],
          [Math.max(...hit.map(p => p[0])), Math.max(...hit.map(p => p[1]))]
        ];
        if (m < R * 0.96) break;
      }
    }
  // An open region has too few corners to size the picture by: where its border lines cross the axes counts too.
  const open = linear && corners.length < 3,
    cross = open
      ? cons.flatMap(c => [[Math.abs(c.a) > 1e-9 ? -c.c / c.a : 0, 0], [0, Math.abs(c.b) > 1e-9 ? -c.c / c.b : 0]])
      : [],
    near = [[0, 0], ...corners, ...(corners.span || []), ...cross], xs = near.map(p => p[0]), ys = near.map(p => p[1]),
    span = Math.max(3, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)),
    pad = span * (open ? 0.5 : 0.24);
  const x = interval(o.x) || [Math.min(...xs) - pad, Math.max(...xs) + pad * 1.2],
    y = interval(o.y) || [Math.min(...ys) - pad, Math.max(...ys) + pad];
  const fr = frame(S, {
    x, y, xl: 'x', yl: 'y', w: 400, h: 310,
    equal: (x[1] - x[0]) / (y[1] - y[0]) < 3 && (y[1] - y[0]) / (x[1] - x[0]) < 2
  });
  let poly = [[fr.xa, fr.ya], [fr.xb, fr.ya], [fr.xb, fr.yb], [fr.xa, fr.yb]];
  if (linear)
    for (const c of cons) {
      const next = [];
      poly.forEach((p, i) => {
        const q = poly[(i + 1) % poly.length], u = c.g(...p), w = c.g(...q);
        if (u <= 1e-9) next.push(p);
        if ((u < 0 && w > 0) || (u > 0 && w < 0)) {
          const t = u / (u - w);
          next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
        }
      });
      poly = next;
      if (!poly.length) break;
    }
  if (linear && poly.length > 2)
    S.poly(poly.map(p => [fr.X(p[0]), fr.Y(p[1])]), { f: TONES.accent.line, o: 0.16, l: 'back' });
  if (!linear) {
    const n = 70, m = 50, w = fr.w / n, h = fr.h / m;
    let d = '';
    for (let j = 0; j < m; j++) {
      let start = -1;
      for (let i = 0; i <= n; i++) {
        const ok = i < n
          && cons.every(c =>
            c.g(fr.xa + (i + 0.5) / n * (fr.xb - fr.xa), fr.yb - (j + 0.5) / m * (fr.yb - fr.ya)) <= 0);
        if (ok && start < 0) start = i;
        if (!ok && start >= 0) {
          d += `M${P(start * w, j * h)}h${P((i - start) * w)}v${P(h + 0.2)}h${P(-(i - start) * w)}Z`;
          start = -1;
        }
      }
    }
    S.path(d, { f: TONES.accent.line, o: 0.16, l: 'back' });
  }
  cons.forEach((c, i) => {
    const lines = contour(fr, c.g, 60);
    if (!lines.length) return;
    const t = toneAt(i % 4 === 1 ? i + 3 : i);
    S.path(lines.map(l => `M${l.map(p => P(...p)).join('L')}`).join(''), {
      s: t.line, w: 1.9, d: c.strict ? '6 4' : 0
    });
    lines.forEach(l => S.lines.push([l, 1]));
    const l = lines[0], tip = [l[0], l.at(-1)].sort((p, q) => q[0] - p[0] || p[1] - q[1])[0];
    S.label(clamp(tip[0], 20, fr.w - 20), clamp(tip[1], 14, fr.h - 14), c.text, { z: 12, f: t.text, b: 600, p: 'nw' });
  });
  const goal = opt(o, 'max', 'min', 'maximize', 'minimize', 'objective'),
    wantMin = o.min !== undefined || o.minimize !== undefined;
  const z = goal !== undefined && parse(String(goal).replace(/^.*=/, '')), zv = z && build(z), info = [];
  corners.forEach(([px, py]) => { S.dot(fr.X(px), fr.Y(py)); });
  if (zv && corners.length) {
    const scored = corners.map(p => ({ p, v: zv({ ...env, x: p[0], y: p[1] }) })).sort((p, q) => (wantMin ? p.v - q.v
        : q.v - p.v)),
      best = scored[0];
    S.dot(fr.X(best.p[0]), fr.Y(best.p[1]), { f: TONES.accent.line, r: 6 });
    scored.forEach(({ p, v }, i) => S.label(
      fr.X(p[0]), fr.Y(p[1]), `${pt(...p)} z = ${exact(v)}`,
      { z: 12, b: i ? 400 : 700, f: i ? C.ink2 : TONES.accent.text }
    ));
    const base = zv({ ...env, x: 0, y: 0 }), a = zv({ ...env, x: 1, y: 0 }) - base,
      b = zv({ ...env, x: 0, y: 1 }) - base;
    if (b) drawCurve(S, fr, q => (best.v - base - a * q) / b, { s: TONES.accent.line, w: 1.7, d: '7 4' });
    info.push(
      [wantMin ? tr('最小值', 'Minimum') : tr('最大值', 'Maximum'), `z = ${show(z)} = ${exact(best.v)}`],
      [tr('在顶点', 'At vertex'), pt(...best.p)]
    );
  } else
    corners.forEach(p => S.label(fr.X(p[0]), fr.Y(p[1]), pt(...p), { z: 12 }));
  if (info.length) facts(S, info);
  return true;
}

const sourcesOf = d => (isObj(d) ? [opt(d, 'expr', 'fn', 'f', 'y', 'equation') ?? Object.values(d)[0]].flat()
  : Array.isArray(d) ? d
  : str(d, 400).split(/\s*[;；\n]\s*/)).filter(s => s !== '' && s !== null && s !== undefined);
def('fn plot graph function functions func f y curve graph-of 函数 函数图像 图像', (d, o, S) => {
  // Measured points are a chart, not a formula.
  if ([d, o].some(v => isObj(v) && Array.isArray(v.x) && Array.isArray(v.y))) return false;
  const list0 = sourcesOf(d);
  if (list0.some(s => /[<>≤≥]/.test(str(s)) && !piece(s, scopeOf(o))))
    return region(S, list0, o) || solveLine(S, list0, o);
  const relation = list0.every(s => {
    const m = /^(.*?)=(.*)$/.exec(cleanExpr(str(s, 200)));
    return m && !/^\s*(?:y|[a-zA-Z]\s*\(\s*[a-zA-Z]\s*\))\s*$/.test(m[1]);
  });
  return relation ? implicit(S, list0, o) : plot(S, list0, of(d, o));
});
const isReaction = s =>
  /->|→|⇌|⟶/.test(s)
    || (/=/.test(s) && s.split(/[+=]/).every(t => /^\s*\d*\s*(?:[A-Z][a-z]?\d*|\([A-Za-z0-9]+\)\d*)+\s*$/.test(t)));
def('equation implicit relation 方程曲线 隐函数', (d, o, S) =>
  !sourcesOf(d).some(isReaction) && (implicit(S, sourcesOf(d), o) || plot(S, sourcesOf(d), o)));
def('region inequality inequalities lp linearprogramming constraints feasible 不等式 可行域 线性规划', (d, o, S, key) => region(
  S, sourcesOf(d), of(d, o), !/^(?:ineq|不等式)/i.test(key)
));
// A symmetric difference alone gives a convincing but false slope at a cusp.
function smoothAt(f, x, y, k) {
  if (![x, y, k].every(isNum)) return false;
  const h = Math.max(1, Math.abs(x)) * 1e-6;
  const left = (y - f(x - h)) / h, right = (f(x + h) - y) / h;
  return Math.max(Math.abs(left - k), Math.abs(right - k)) < 0.0005 * Math.max(1, Math.abs(k));
}

/** A value after the function is an abscissa, not a second function.
 * Draw the rise over the run on the tangent itself, never on the curve. */
def('derivative differentiate 导数 导函数', (d, o, S) => {
  const opts = of(d, o), src = sourcesOf(d);
  const given = opt(opts, 'at', 'x0', 'point');
  const at = Array.isArray(d) && d.length === 2 ? d[1] : given;
  if (given !== undefined && num(at) !== num(given)) return false;
  if (at === undefined) return src.length === 1 && plot(S, src, { ...opts, derivative: true });
  if (src.length > 2 || !src.length || (Array.isArray(d) && d.length !== src.length)) return false;
  const x = typeof at === 'string' && !/^[\s+−\d./πpi√-]+$/i.test(at) ? null : num(at);
  if (!isNum(x) || Math.abs(x) > 1e6) return false;
  const env = scopeOf(opts), f = fnOf(src[0], env);
  if (!f || f.free.length > 1) return false;
  const tree = diff(f.tree, f.arg);
  if (!tree) return false;
  const y = f(x), k = build(tree)({ ...env, [f.arg]: x });
  if (!smoothAt(f, x, y, k)) return false;
  const span = xRange(opts) || [x - 2.5, x + 2.5];
  if (x < span[0] || x > span[1] || undersampled(f.tree, f.arg, env, span)) return false;
  const width = span[1] - span[0], sign = span[1] - x >= width * 0.32 ? 1 : -1;
  const dx = sign * (width >= 4 && width <= 8 ? 1 : width / 4), dy = k * dx;
  const ys = range(81, i => f(span[0] + i / 80 * width)).filter(isNum).sort((a, b) => a - b);
  if (ys.length < 3) return false;
  const lo = Math.min(y, y + dy, ys[Math.floor(ys.length * 0.08)]), hi = Math.max(y, y + dy, ys[Math.floor(ys.length * 0.92)]);
  const pad = (hi - lo || 2) * 0.14;
  const fr = frame(S, { x: span, y: [lo - pad, hi + pad], w: 392, h: 238, xl: f.arg, yl: 'y' });
  const { X, Y } = fr, a = [X(x), Y(y)], b = [X(x + dx), Y(y)], c = [b[0], Y(y + dy)];
  const base = TONES.info, line = TONES.accent, rise = TONES.teal;
  const curve = drawCurve(S, fr, f, { s: base.line, w: 2.8 });
  if (!curve.length) return false;
  const [ex, ey] = curveEnd(curve, fr);
  S.label(ex, ey, `y = ${f.text}`, { b: 650, f: base.text, p: 'nw' });
  if (dy) S.poly([a, b, c], { f: rise.line, o: 0.23, l: 'back' });
  const t = q => y + k * (q - x);
  drawCurve(S, fr, t, { s: line.line, w: 2.5 });
  const format = v => exact(v, { digits: 4 });
  const operand = v => /[−/]/.test(format(v)) ? `(${format(v)})` : format(v);
  if (Math.abs(b[1] - c[1]) > 7) {
    S.line([a, b, c], { s: rise.line, w: 2.3, e: 6 });
    if (Math.abs(c[1] - b[1]) > 20 && Math.abs(a[0] - b[0]) > 30)
      S.path(`M${P(b[0] - sign * 7, b[1])}v${-Math.sign(dy) * 7}h${sign * 7}`, { s: rise.line, w: 1.2 });
    S.label(c[0], (b[1] + c[1]) / 2, `Δy = ${format(dy)}`, { p: sign > 0 ? 'e' : 'w', f: rise.text, b: 650 });
  }
  S.label((a[0] + b[0]) / 2, a[1], `Δx = ${format(dx)}`, { p: dy >= 0 ? 's' : 'n', f: rise.text, b: 650 });
  S.circle(...a, 11, { f: line.line, o: 0.15 });
  S.dot(...a, { f: line.line, r: 5.8 });
  S.label(...a, pt(x, y), { p: sign > 0 ? 'nw' : 'ne', b: 650, f: line.text });
  S.flush();
  const resultY = S.box[3] + 28;
  S.text(196, resultY, [[`f′(${format(x)})`, { f: line.text }], [' = '],
    [`${operand(dy)} ÷ ${operand(dx)}`, { f: rise.text }], [` = ${format(k)}`, { f: line.text }]], { z: 17, b: 700 });
  facts(S, [[tr('导函数', 'Derivative'), `f′(${f.arg}) = ${show(tree)}`],
    [tr('切线斜率', 'Tangent slope'), format(k)]]);
  return true;
});
def('integral area-under 积分 定积分', (d, o, S) => {
  const a = Array.isArray(d) && d.length > 2 && isNum(num(d[1])) ? d : null,
    own = isObj(d) && isNum(num(d.a)) && isNum(num(d.b)) ? [num(d.a), num(d.b)] : null,
    area = a ? [num(a[1]), num(a[2])]
      : own || interval(opt(o, 'area')) || xRange({ ...o, ...(isObj(d) ? d : {}) }) || [0, 1];
  return plot(S, a ? [a[0]] : sourcesOf(d), {
    ...o, area, range: null, from: null, to: null, ...(a || own ? {} : { x: null })
  });
});
def('tangent 切线', (d, o, S) => {
  const a = Array.isArray(d) ? d : [d];
  return plot(S, [opt(o, 'fn', 'f') ?? a[0]], { ...o, tangent: num(opt(o, 'at', 'x0') ?? a[1]) ?? 1 });
});

def('parametric param 参数方程', (d, o, S) => {
  const a = isObj(d) ? [d.x, d.y, d.from, d.to] : list(d), fx = fnOf(a[0], scopeOf(o), 't'),
    fy = fnOf(a[1], scopeOf(o), 't');
  if (!fx || !fy) return false;
  const t0 = num(a[2]) ?? 0, t1 = num(a[3]) ?? 2 * Math.PI,
    pts = range(361, i => t0 + (t1 - t0) * i / 360).map(t => [fx(t), fy(t)]).filter(p => p.every(isNum));
  if (pts.length < 3) return false;
  return path2d(S, pts, `x = ${fx.text}, y = ${fy.text}`, [[tr('参数', 'Parameter'), `t: ${exact(t0)} → ${exact(t1)}`]]);
});
def('polar 极坐标', (d, o, S) => {
  const a = Array.isArray(d) ? d : [d], f = fnOf(str(a[0], 200).replace(/^r\s*=/, ''), scopeOf(o), 't');
  if (!f) return false;
  const t1 = num(a[2] ?? a[1]) ?? 2 * Math.PI,
    pts = range(481, i => t1 * i / 480).map(t => { const r = f(t); return [r * Math.cos(t), r * Math.sin(t)]; }).filter(
      p => p.every(isNum)
    );
  if (pts.length < 3) return false;
  return path2d(S, pts, `r = ${f.text.replace(/\bt\b/g, 'θ')}`, [], true);
});
function path2d(S, pts, name, info, rings = false) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]),
    m = Math.max(...xs.map(Math.abs), ...ys.map(Math.abs)) * 0.14 || 1;
  const fr = frame(S, {
    x: [Math.min(0, ...xs) - m, Math.max(0, ...xs) + m], y: [Math.min(0, ...ys) - m, Math.max(0, ...ys) + m],
    equal: true, w: 400, h: 320, xl: 'x', yl: 'y', grid: !rings
  });
  if (rings) {
    const R = Math.max(...pts.map(p => Math.hypot(...p))), k = fr.X(1) - fr.X(0);
    for (const q of [0.5, 1]) S.circle(fr.X(0), fr.Y(0), R * q * k, { s: C.rule, w: 1, l: 'back' });
    for (const deg of [30, 60, 120, 150]) {
      const c = Math.cos(deg * Math.PI / 180) * R * k, s = Math.sin(deg * Math.PI / 180) * R * k;
      S.path(`M${P(fr.X(0) - c, fr.Y(0) + s)}L${P(fr.X(0) + c, fr.Y(0) - s)}`, { s: C.rule, w: 1, l: 'back' });
    }
  }
  S.line(
    pts.map(p => [fr.X(p[0]), fr.Y(p[1])]).filter((p, i, all) =>
      !i || i === all.length - 1 || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 0.5 || i % 4 === 0),
    { s: TONES.info.line, w: 2.2 }
  );
  const k = Math.floor(pts.length * 0.1), [ax, ay] = pts[k], [bx, by] = pts[Math.min(pts.length - 1, k + 6)];
  S.path(S.head([fr.X(ax), fr.Y(ay)], [fr.X(bx), fr.Y(by)], 10), { f: TONES.info.line });
  const far = pts.reduce((p, q) => (q[0] + q[1] > p[0] + p[1] ? q : p));
  S.label(fr.X(far[0]), fr.Y(far[1]), name, { f: TONES.info.text, b: 600 });
  if (info.length) facts(S, info);
  return true;
}

/* ------------------------------------------------------------- conics */
function conic(S, type, d, o) {
  if (typeof d === 'string' && /[xy]/.test(d)) {
    // x²/25 + y²/9 = 1 gives a and b; any other form is drawn from the equation itself.
    const m = /^x\^\(?2\)?(?:\/\(?([\d.]+)(\^\(?2\)?)?\)?)?([-+])y\^\(?2\)?(?:\/\(?([\d.]+)(\^\(?2\)?)?\)?)?=1$/.exec(
        cleanExpr(d).replace(/\s+/g, '')
      ),
      half = (n, sq) => (n === undefined ? 1 : sq ? Number(n) : Math.sqrt(n));
    if (!m || (m[3] === '+') !== (type === 'ellipse')) return implicit(S, [d], o);
    d = [half(m[1], m[2]), half(m[4], m[5])];
  }
  const v = nums(isObj(d) ? [opt(d, 'a', 'p'), d.b] : d), a = v[0] || (type === 'parabola' ? 2 : 5), b = v[1] || 3;
  const F = {
    ellipse: () => Math.sqrt(Math.abs(a * a - b * b)), hyperbola: () => Math.hypot(a, b), parabola: () => a / 2
  }[type]();
  const flat = type !== 'ellipse' || a >= b,
    R = type === 'parabola' ? Math.max(4, a * 2.4) : type === 'ellipse' ? Math.max(a, b) * 1.28 : F * 1.75;
  const fr = frame(S, {
    x: type === 'parabola' ? [-a * 1.1, R] : [-R, R],
    y: type === 'hyperbola' ? [-R * 0.72, R * 0.72]
      : type === 'parabola' ? [-R * 0.8, R * 0.8]
      : [-Math.max(b * 1.35, R * 0.7), Math.max(b * 1.35, R * 0.7)],
    equal: true, w: 420, h: 310, xl: 'x', yl: 'y', grid: false
  });
  const at = (x, y) => [fr.X(x), fr.Y(y)], t = TONES.info,
    curve = pts => S.line(pts.map(p => at(...p)), { s: t.line, w: 2.3 });
  const info = [], foci = type === 'parabola' ? [[F, 0]] : flat ? [[-F, 0], [F, 0]] : [[0, -F], [0, F]];
  let P0;
  if (type === 'ellipse') {
    const k = fr.X(1) - fr.X(0);
    S.ellipse(...at(0, 0), a * k, b * k, { s: t.line, w: 2.3 });
    const th = 0.93;
    P0 = [a * Math.cos(th), b * Math.sin(th)];
    info.push(
      [tr('方程', 'Equation'), `x²/${fmt(a * a)} + y²/${fmt(b * b)} = 1`],
      [tr('焦距', 'Focal distance'), `c = ${exact(F)}`], [tr('离心率', 'Eccentricity'), exact(F / Math.max(a, b))],
      ['|PF₁| + |PF₂|', fmt(2 * Math.max(a, b))]
    );
    for (const p of [[a, 0], [0, b]]) S.dot(...at(...p), { r: 3.4, f: C.ink2 });
    S.label(...at(a, 0), `a = ${fmt(a)}`, { z: 12, p: 'ne' });
    S.label(...at(0, b), `b = ${fmt(b)}`, { z: 12, p: 'ne' });
  } else if (type === 'hyperbola') {
    for (const s of [1, -1])
      curve(range(61, i => { const u = -1.6 + 3.2 * i / 60; return [s * a * Math.cosh(u), b * Math.sinh(u)]; }).filter(
        p => Math.abs(p[0]) <= fr.xb && Math.abs(p[1]) <= fr.yb
      ));
    for (const s of [1, -1])
      S.line(
        [at(-fr.yb * a / b * 0.98, -s * fr.yb * 0.98), at(fr.yb * a / b * 0.98, s * fr.yb * 0.98)],
        { s: C.ink3, w: 1.2, d: '5 4', k: 0.5 }
      );
    P0 = [a * Math.cosh(0.95), b * Math.sinh(0.95)];
    info.push(
      [tr('方程', 'Equation'), `x²/${fmt(a * a)} − y²/${fmt(b * b)} = 1`],
      [tr('焦距', 'Focal distance'), `c = ${exact(F)}`], [tr('渐近线', 'Asymptotes'), `y = ±${exact(b / a)}x`],
      ['| |PF₁| − |PF₂| |', fmt(2 * a)]
    );
  } else {
    const ym = Math.min(fr.yb, Math.sqrt(2 * a * fr.xb));
    curve(range(61, i => { const y = -ym + 2 * ym * i / 60; return [y * y / (2 * a), y]; }));
    P0 = [1.2 * a, Math.sqrt(2 * a * 1.2 * a)];
    S.line([at(-F, fr.ya), at(-F, fr.yb)], { s: TONES.warn.line, w: 1.7, d: '6 4' });
    S.label(...at(-F, fr.yb * 0.86), tr(`准线 x = ${exact(-F)}`, `Directrix x = ${exact(-F)}`), {
      z: 12, f: TONES.warn.text, p: 'w'
    });
    S.line([at(-F, P0[1]), at(...P0)], { s: TONES.warn.line, w: 1.6 });
    info.push([tr('方程', 'Equation'), `y² = ${fmt(2 * a)}x`], [tr('焦点', 'Focus'), pt(F, 0)], [
      tr('|PF| = P 到准线的距离', '|PF| = distance to directrix'), exact(P0[0] + F)
    ]);
  }
  foci.forEach((f, i) => {
    S.line([at(...P0), at(...f)], { s: TONES.accent.line, w: 1.6 });
    S.dot(...at(...f), { f: TONES.accent.line });
    S.label(...at(...f), foci.length > 1 ? `F${sub(i + 1)}` : 'F', { b: 600, f: TONES.accent.text, p: 's' });
  });
  S.dot(...at(...P0));
  S.label(...at(...P0), 'P', { b: 600 });
  facts(S, info);
  return true;
}
def('ellipse 椭圆', (d, o, S) => conic(S, 'ellipse', d, o));
def('hyperbola 双曲线', (d, o, S) => conic(S, 'hyperbola', d, o));
/** [a, b, c] of y = ax² + bx + c, with a range after it or not. */
const quadraticOf = (d, o) => {
  const c = Array.isArray(d) ? d.map(num)
    : isObj(d) ? ['a', 'b', 'c'].map(k => num(d[k] ?? (k === 'a' ? null : 0)))
    : [];
  if (c.length < 3 || c.length > 5 || !c.every(isNum) || !c[0]) return null;
  const term = (k, x) => (k ? `${k < 0 ? '-' : '+'}${x && Math.abs(k) === 1 ? '' : Math.abs(k)}${x}` : '');
  return [
    `${term(c[0], 'x^2')}${term(c[1], 'x')}${term(c[2], '')}`.replace(/^\+/, ''),
    c.length === 5 ? { ...o, x: [c[3], c[4]] } : o
  ];
};
def('parabola quadratic quadraticfunction 抛物线 二次函数', (d, o, S) => (quadraticOf(d, o)
  ? plot(S, [S.called = pretty(quadraticOf(d, o)[0])], quadraticOf(d, o)[1])
  : typeof d === 'string' && /y\s*(?:\^\s*2|²)/.test(d) ? implicit(S, [d], o)
  : typeof d === 'string' && /x/.test(d) ? plot(S, [d], o)
  : conic(S, 'parabola', d, o)));

/* ------------------------------------------------------------ vectors */
def('vectors vec vector vectorsum 向量 向量加法', (d, o, S) => {
  if (Array.isArray(d) && d.length === 2 && d.every(q => isNum(num(q)))) d = [d];
  const op = String(opt(o, 'op', 'operation', 'show') ?? '').toLowerCase(),
    named = isObj(d) ? Object.entries(d)
      : list(d).map((q, i) => (isObj(q) ? [str(q), [q.x, q.y]]
          : Array.isArray(q) && q.length > 2 && isNaN(q[0]) ? [str(q[0]), q.slice(1)]
          : ['abcdef'[i], q]));
  const vs = named.map(([k, q]) => [k, nums(q)]).filter(([, q]) => q.length >= 2).filter(atMost(6));
  if (!vs.length) return false;
  const [a, b] = vs.map(q => q[1]), project = /proj|投影|dot|点积|数量积/.test(op), minus = /sub|减|diff|-/.test(op),
    pairUp = vs.length === 2,
    total = minus && pairUp ? [a[0] - b[0], a[1] - b[1]] : vs.reduce((p, [, q]) => [p[0] + q[0], p[1] + q[1]], [0, 0]);
  const showSum = !project && op !== 'none' && vs.length > 1,
    pts = [[0, 0], ...vs.map(q => q[1]), ...(showSum ? [total] : [])], m = 1;
  const fr = frame(S, {
    x: [Math.min(...pts.map(p => p[0])) - m, Math.max(...pts.map(p => p[0])) + m],
    y: [Math.min(...pts.map(p => p[1])) - m, Math.max(...pts.map(p => p[1])) + m], equal: true, w: 380, h: 300, xl: 'x',
    yl: 'y'
  });
  const at = p => [fr.X(p[0]), fr.Y(p[1])],
    arrow = (p, q, t, w = 2.4, dash = 0) => S.line([at(p), at(q)], { s: t.line, w, e: 10, d: dash });
  vs.forEach(([k, q], i) => {
    const t = toneAt(i ? i + 1 : 0);
    arrow([0, 0], q, t);
    S.label(...at([q[0] / 2, q[1] / 2]), k, { b: 700, i: 1, f: t.text, z: 14, p: 'nw' });
    S.label(...at(q), `(${fmt(q[0])}, ${fmt(q[1])})`, { z: 12, f: C.ink2 });
  });
  const info = vs.length < 4 ? vs.map(([k, q]) => [`|${k}|`, exact(Math.hypot(...q), { pi: false })]) : [];
  if (showSum) {
    if (pairUp && !minus) {
      S.line([at(a), at(total)], { s: toneAt(2).line, w: 1.4, d: '5 4', k: 0.5 });
      S.line([at(b), at(total)], { s: toneAt(0).line, w: 1.4, d: '5 4', k: 0.5 });
    }
    if (minus)
      S.line([at(b), at(a)], { s: TONES.accent.line, w: 2.4, e: 10 });
    else
      arrow([0, 0], total, TONES.accent, 2.8);
    const name = minus ? `${vs[0][0]} − ${vs[1][0]}` : vs.map(q => q[0]).join(' + ');
    S.label(
      ...at(minus ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : [total[0] * 0.62, total[1] * 0.62]), name,
      { b: 700, i: 1, f: TONES.accent.text, z: 14, p: 'se' }
    );
    info.push([name, `(${fmt(total[0])}, ${fmt(total[1])})`]);
  }
  if (pairUp) {
    const dot = a[0] * b[0] + a[1] * b[1],
      angle = Math.acos(clamp(dot / Math.hypot(...a) / Math.hypot(...b), -1, 1)) * 180 / Math.PI;
    if (project) {
      const k = dot / (a[0] ** 2 + a[1] ** 2), foot = [a[0] * k, a[1] * k];
      arrow([0, 0], foot, TONES.accent, 3);
      S.line([at(b), at(foot)], { s: C.ink3, w: 1.3, d: '5 4' });
      info.push([tr('投影长', 'Projection'), exact(dot / Math.hypot(...a), { pi: false })]);
    }
    info.push([`${vs[0][0]} · ${vs[1][0]}`, fmt(dot)], [tr('夹角', 'Angle'), `${fmt(angle, 1)}°`]);
  }
  facts(S, info);
  return true;
});
def('complex complexplane 复数 复平面', (d, o, S) => {
  const read = q => {
    if (Array.isArray(q)) return nums(q);
    if (isObj(q)) return [num(q.re) || 0, num(q.im) || 0];
    const s = cleanExpr(q).replace(/\s/g, ''), m = /^([-+]?\d*\.?\d+(?![\d.]*i))?(?:([-+]?\d*\.?\d*)\*?i)?$/.exec(s);
    return m && s
      ? [Number(m[1] || 0), m[2] === undefined ? 0 : m[2] === '' || m[2] === '+' ? 1 : m[2] === '-' ? -1 : Number(m[2])]
      : [];
  };
  const zs = (Array.isArray(d) && d.length === 2 && d.every(isNum) ? [d] : [].concat(d)).map(read)
    .filter(sure(z => z.length === 2))
    .filter(atMost(6));
  if (!zs.length) return false;
  const text = ([a, b]) => (b === 0 ? fmt(a)
    : a === 0 ? `${b === 1 ? '' : b === -1 ? '−' : fmt(b)}i`
    : `${fmt(a)} ${b < 0 ? '−' : '+'} ${Math.abs(b) === 1 ? '' : fmt(Math.abs(b))}i`);
  const R = Math.max(...zs.map(z => Math.hypot(...z))) * 1.25,
    fr = frame(S, {
      x: [Math.min(-R * 0.35, ...zs.map(z => z[0] * 1.3)), Math.max(R * 0.4, ...zs.map(z => z[0] * 1.35))],
      y: [Math.min(-R * 0.3, ...zs.map(z => z[1] * 1.3)), Math.max(R * 0.4, ...zs.map(z => z[1] * 1.3))], equal: true,
      w: 360, h: 300, xl: 'Re', yl: 'Im'
    });
  zs.forEach((z, i) => {
    const t = toneAt(i), p = [fr.X(z[0]), fr.Y(z[1])], O = [fr.X(0), fr.Y(0)];
    S.line([[p[0], O[1]], p, [O[0], p[1]]], { s: C.ink3, w: 1.1, d: '4 3', k: 0.3 });
    S.line([O, p], { s: t.line, w: 2.4, e: 9 });
    S.dot(...p, { f: t.line });
    S.label(...p, text(z), { b: 600, f: t.text });
    if (zs.length === 1) {
      const a = Math.atan2(z[1], z[0]), r = 26;
      S.path(
        `M${P(O[0] + r, O[1])}A${r} ${r} 0 0 ${a > 0 ? 0 : 1} ${P(O[0] + r * Math.cos(a), O[1] - r * Math.sin(a))}`,
        { s: TONES.accent.line, w: 1.5 }
      );
      S.label(O[0] + r * Math.cos(a / 2), O[1] - r * Math.sin(a / 2), 'θ', { i: 1, f: TONES.accent.text, g: 5 });
    }
  });
  const z = zs[0], th = Math.atan2(z[1], z[0]);
  facts(
    S,
    zs.length === 1
      ? [
          [tr('模', 'Modulus'), exact(Math.hypot(...z), { pi: false })],
          [tr('辐角', 'Argument'), `${fmt(th * 180 / Math.PI, 2)}°`], [tr('共轭', 'Conjugate'), text([z[0], -z[1]])]
        ]
      : [
          [tr('和', 'Sum'), text(zs.reduce((p, q) => [p[0] + q[0], p[1] + q[1]]))],
          [tr('积', 'Product'), text(zs.reduce((p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]]))]
        ]
  );

  return true;
});

/* ---------------------------------------------------- numerical methods */
def('riemann riemannsum 黎曼和', (d, o, S) => {
  const a = Array.isArray(d) ? d : [d], f = fnOf(a[0], scopeOf(o));
  if (!f) return false;
  const [x0, x1] = xRange(of(d, o)) || interval(opt(o, 'area') ?? a.slice(1, 3)) || [0, 2],
    n = clamp(Math.round(num(opt(o, 'n') ?? a[3]) ?? 6), 1, 24),
    side = String(opt(o, 'side', 'method') ?? 'mid').toLowerCase(),
    off = /left|左/.test(side) ? 0 : /right|右/.test(side) ? 1 : 0.5, h = (x1 - x0) / n;
  const pad = (x1 - x0) * 0.16, ys = range(101, i => f(x0 + (x1 - x0) * i / 100)).filter(isNum),
    top = Math.max(0, ...ys), low = Math.min(0, ...ys),
    fr = frame(S, {
      x: [Math.min(0, x0) - pad, x1 + pad], y: [low - (top - low) * 0.08, top * 1.14 || 1], xl: 'x', yl: 'y', h: 270
    });
  let total = 0;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + off) * h, y = f(x);
    total += y * h;
    const [px, py] = [fr.X(x0 + i * h), fr.Y(y)];
    S.rect(
      px + 0.8, Math.min(py, fr.Y(0)), fr.X(x0 + (i + 1) * h) - px - 1.6, Math.abs(fr.Y(0) - py),
      { f: TONES.accent.soft, s: TONES.accent.line, w: 1.1, l: 'back' }
    );
  }
  const pieces = drawCurve(S, fr, f, { s: TONES.info.line }), [ex, ey] = curveEnd(pieces, fr);
  S.label(ex, ey, `y = ${f.text}`, { f: TONES.info.text, b: 600, p: 'nw' });
  const real = integrate(f, x0, x1);
  facts(S, [
    [tr(`${n} 个矩形之和`, `Sum of ${n} rectangles`), fmt(total, 3)],
    [tr('精确积分', 'Exact integral'), exact(real, { digits: 3 })], [tr('误差', 'Error'), fmt(Math.abs(total - real), 3)]
  ]);
  return true;
});
def('taylor maclaurin taylorseries 泰勒 泰勒展开 泰勒级数 泰勒公式', (d, o, S) => {
  const a = Array.isArray(d) ? d : [d], f = fnOf(a[0], scopeOf(o));
  if (!f) return false;
  const c = num(opt(o, 'at', 'center')) ?? 0,
    orders = (nums(opt(o, 'n', 'order', 'orders') ?? a.slice(1)).length
      ? nums(opt(o, 'n', 'order', 'orders') ?? a.slice(1))
      : [1, 3, 5]).filter(atMost(5)),
    top = Math.min(9, Math.max(...orders));
  const co = [];
  let t = f.tree, fact = 1;
  for (let k = 0; k <= top; k++) {
    if (!t) return false;
    co.push(build(t)({ ...scopeOf(o), [f.arg]: c }) / fact);
    fact *= k + 1;
    t = k < top ? diff(t, f.arg) : t;
  }
  const X = interval(o.x) || (isTrig(f.tree) ? [c - 2 * Math.PI, c + 2 * Math.PI] : [c - 3, c + 3]),
    ys = range(101, i => f(X[0] + (X[1] - X[0]) * i / 100)).filter(isNum), lo = Math.min(...ys),
    hi = Math.min(Math.max(...ys), lo + 24), pad = (hi - lo || 2) * 0.45;
  const fr = frame(S, { x: X, y: interval(o.y) || [lo - pad, hi + pad], xl: 'x', yl: 'y', pi: isTrig(f.tree) });
  const main = drawCurve(S, fr, f, { s: TONES.info.line, w: 2.8 }), e = curveEnd(main, fr);
  S.label(...e, `y = ${f.text}`, { b: 600, f: TONES.info.text });
  orders.forEach((n, i) => {
    const tone = toneAt(i + 1), p = x => co.slice(0, n + 1).reduce((acc, k, j) => acc + k * (x - c) ** j, 0),
      pc = drawCurve(S, fr, p, { s: tone.line, w: 1.9, d: '7 4' }),
      q = pc.flat().filter(z => z[1] > 14 && z[1] < fr.h - 14).at(-1);
    if (q) S.label(...q, tr(`${n} 阶`, `n = ${n}`), { z: 12, b: 600, f: tone.text });
  });
  const v = c ? `(x − ${exact(c)})` : 'x',
    terms = co.map((k, j) => (Math.abs(k) < 1e-9 ? null
      : `${k < 0 ? '−' : '+'} ${j && Math.abs(Math.abs(k) - 1) < 1e-9 ? '' : exact(Math.abs(k), { pi: false, digits: 4 })}${j ? v + (j > 1 ? '⁰¹²³⁴⁵⁶⁷⁸⁹'[j] : '') : ''}`))
      .filter(Boolean)
      .slice(0, 5)
      .join(' ')
      .replace(/^\+ /, '')
      .replace(/^− /, '−');
  S.dot(fr.X(c), fr.Y(f(c)), { r: 5, f: TONES.accent.line });
  facts(S, [[tr('展开式', 'Series'), `${terms} …`]]);
  return true;
});
function iterate(S, d, o, mode) {
  const a = Array.isArray(d) ? d : [d], f = fnOf(opt(o, 'fn', 'f') ?? a[0], scopeOf(o));
  if (!f) return false;
  const from = num(opt(o, 'from', 'start', 'x0') ?? a[1]) ?? 3,
    lr = num(opt(o, 'lr', 'rate', 'step', 'eta') ?? a[2]) ?? 0.2,
    count = clamp(Math.round(num(opt(o, 'n', 'steps', 'times') ?? a[3]) ?? 5), 1, 8), xs = [from];
  for (let i = 0; i < count; i++) {
    const x = xs.at(-1), k = slope(f, x), next = mode === 'newton' ? x - f(x) / k : x - lr * k;
    if (!isNum(next) || Math.abs(next) > 1e6) break;
    xs.push(next);
    if (Math.abs(next - x) < 1e-5) break;
  }
  const lo = Math.min(...xs), hi = Math.max(...xs), pad = Math.max(0.6, (hi - lo) * 0.3),
    X = interval(o.x)
      || (mode === 'newton' ? [lo - pad, hi + pad * 0.7]
        : [Math.min(lo, 2 * xs.at(-1) - hi) - pad * 0.4, hi + pad * 0.5]),
    ys = range(81, i => f(X[0] + (X[1] - X[0]) * i / 80)).filter(isNum);
  const top = Math.max(...ys), low = Math.min(0, ...ys),
    fr = frame(S, {
      x: X, y: [low - (top - low) * 0.1, top * 1.05 + (top === low ? 1 : 0)], xl: f.arg, yl: 'y', h: 280
    });
  const pieces = drawCurve(S, fr, f, { s: TONES.info.line, w: 2.4 }), e = curveEnd(pieces, fr);
  S.label(...e, `y = ${f.text}`, { b: 600, f: TONES.info.text, p: 'nw' });
  const visible = xs.slice(0, 9);
  visible.forEach((x, i) => {
    const y = f(x), k = slope(f, x), next = visible[i + 1];
    S.on(i + 1, () => {
      S.dot(fr.X(x), fr.Y(y), { f: TONES.accent.line, r: 5 });
      if (i < 4) S.label(fr.X(x), fr.Y(y), `x${sub(i)}`, { b: 600, f: TONES.accent.text, p: 'ne' });
    });
    if (next === undefined) {
      S.step(
        tr(`第 ${i} 次`, `Step ${i}`),
        tr(
          `停在 x${sub(i)} ≈ ${fmt(x, 4)}，f(x) ≈ ${fmt(y, 4)}。`,
          `Stops at x${sub(i)} ≈ ${fmt(x, 4)}, f(x) ≈ ${fmt(y, 4)}.`
        )
      );
      return;
    }
    S.on(i + 1, () => {
      if (mode === 'newton') {
        S.line([[fr.X(x), fr.Y(y)], [fr.X(next), fr.Y(0)]], { s: TONES.accent.line, w: 1.7 });
        S.line([[fr.X(next), fr.Y(0)], [fr.X(next), fr.Y(f(next))]], { s: C.ink3, w: 1.3, d: '4 3' });
      } else
        S.line([[fr.X(x), fr.Y(y)], [fr.X(next), fr.Y(f(next))]], { s: TONES.accent.line, w: 1.8, e: 8 });
    });
    S.step(
      tr(`第 ${i + 1} 次`, `Step ${i + 1}`),
      mode === 'newton'
        ? tr(
            `在 x${sub(i)} = ${fmt(x, 4)} 作切线，斜率 ${fmt(k, 3)}，与横轴交于 x${sub(i + 1)} = ${fmt(next, 4)}。`,
            `The tangent at x${sub(i)} = ${fmt(x, 4)} (slope ${fmt(k, 3)}) meets the axis at x${sub(i + 1)} = ${fmt(next, 4)}.`
          )
        : tr(
            `x${sub(i)} = ${fmt(x, 3)} 处斜率 ${fmt(k, 3)}，向下走 ${fmt(lr)} × ${fmt(k, 3)}，到 ${fmt(next, 3)}。`,
            `Slope ${fmt(k, 3)} at x${sub(i)} = ${fmt(x, 3)}; step by ${fmt(lr)} × ${fmt(k, 3)} to ${fmt(next, 3)}.`
          )
    );
  });
  return true;
}
def('newton newtonmethod 牛顿法 牛顿迭代', (d, o, S) => iterate(S, d, o, 'newton'));
def('descent gradientdescent gradient 梯度下降', (d, o, S) => iterate(S, d, o, 'descent'));
def('slopefield directionfield 斜率场 方向场', (d, o, S) => {
  const t = parse(String([].concat(d)[0]).replace(/^.*=/, ''));
  if (!t) return false;
  const run = build(t), env = scopeOf(o), F = (x, y) => run({ ...env, x, y, t: x }), X = interval(o.x) || [-4, 4],
    Y = interval(o.y) || [-3, 3],
    fr = frame(S, { x: X, y: Y, xl: 'x', yl: 'y', equal: true, w: 400, h: 300, grid: false });
  let dd = '';
  const n = 17, m = 13, L = 8;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const x = X[0] + (X[1] - X[0]) * (i + 0.5) / n, y = Y[0] + (Y[1] - Y[0]) * (j + 0.5) / m, k = F(x, y);
      if (!isNum(k)) continue;
      const q = Math.hypot(1, k), ux = L / q, uy = L * k / q;
      dd += `M${P(fr.X(x) - ux, fr.Y(y) + uy)}L${P(fr.X(x) + ux, fr.Y(y) - uy)}`;
    }
  S.path(dd, { s: C.ink3, w: 1.3 });
  const start = nums(opt(o, 'from', 'start', 'point') ?? [0, 1]);
  for (const dir of [1, -1]) {
    let [x, y] = start, pts = [[x, y]];
    const h = dir * (X[1] - X[0]) / 200;
    for (let i = 0; i < 200 && x >= X[0] && x <= X[1] && y >= Y[0] && y <= Y[1]; i++) {
      const k1 = F(x, y), k2 = F(x + h / 2, y + h / 2 * k1), k3 = F(x + h / 2, y + h / 2 * k2),
        k4 = F(x + h, y + h * k3);
      x += h;
      y += h / 6 * (k1 + 2 * k2 + 2 * k3 + k4);
      if (!isNum(y)) break;
      pts.push([x, y]);
    }
    pts = pts.filter((p, i) => i % 5 === 0 && p[1] >= Y[0] && p[1] <= Y[1] && p[0] >= X[0] && p[0] <= X[1]);
    if (pts.length > 1) S.line(pts.map(p => [fr.X(p[0]), fr.Y(p[1])]), { s: TONES.accent.line, w: 2.3 });
  }
  S.dot(fr.X(start[0]), fr.Y(start[1]), { f: TONES.accent.line, r: 5 });
  S.label(fr.X(start[0]), fr.Y(start[1]), pt(...start), { b: 600 });
  facts(S, [["y′", show(t)], [tr('红线', 'Curve'), tr(`过 ${pt(...start)} 的解`, `Solution through ${pt(...start)}`)]]);
  return true;
});
