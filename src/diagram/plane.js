/** Coordinate frame shared by every kind that plots against axes. */
import { C, P, fmt, isNum, range, segInBox, ticks, vertices, measureTextWidth } from './core.js';
import { exact } from './math.js';

/**
 * q: { x:[a,b], y:[c,d], w, h, xl, yl, equal, pi, grid, box, xt, yt }
 * `box` keeps the axes on the left and bottom edge (statistics); otherwise
 * they cross at zero (functions).
 */
export function frame(S, q) {
  let [xa, xb] = q.x, [ya, yb] = q.y;
  let w = q.w || 420, h = q.h || 280;
  if (q.equal) {
    const k = Math.min(w / (xb - xa), h / (yb - ya));
    w = Math.max(220, Math.round((xb - xa) * k)); h = Math.round((yb - ya) * k);
    const k2 = w / (xb - xa);
    if (Math.abs(k2 - k) > 1e-6) { const extra = w / k - (xb - xa); xa -= extra / 2; xb += extra / 2; }
  }
  const X = x => (x - xa) / (xb - xa) * w, Y = y => h - (y - ya) / (yb - ya) * h;
  const tx = q.xt === false ? []
    : Array.isArray(q.xt) ? q.xt
    : q.pi ? piTicks(xa, xb)
    : ticks(xa, xb, Math.max(3, Math.round(w / 62)));
  const ty = q.yt === false ? [] : Array.isArray(q.yt) ? q.yt : ticks(ya, yb, Math.max(3, Math.round(h / 46)));
  const zeroX = !q.box && xa <= 0 && xb >= 0 ? 0 : xa, zeroY = !q.box && ya <= 0 && yb >= 0 ? 0 : ya;
  const at = t => (Array.isArray(t) ? t[0] : t),
    name = (t, pi) => (Array.isArray(t) ? String(t[1]) : pi ? exact(t) : fmt(t));
  const inside = (t, a, b) => t >= a - 1e-9 && t <= b + 1e-9;
  if (q.grid !== false) {
    const lines = [
      ...(q.box ? [] : tx).filter(t => inside(at(t), xa, xb)).map(t => `M${P(X(at(t)), 0)}V${P(h)}`),
      ...ty.filter(t => inside(at(t), ya, yb)).map(t => `M${P(0, Y(at(t)))}H${P(w)}`)
    ];
    if (lines.length) S.path(lines.join(''), { s: C.rule2, w: 0.9, d: '2 5', o: 0.77, l: 'back' }, [0, 0, w, h]);
  }
  S.grow(0, 0, w, h);
  const ay = Y(zeroY), ax = X(zeroX);
  if (q.box) {
    S.path(`M${P(0, h)}H${P(w)}${q.zero && ya < 0 && yb > 0 ? `M${P(0, Y(0))}H${P(w)}` : ''}`, { s: C.ink3, w: 1.3, l: 'back' });
  } else {
    S.path(
      `M${P(-6, ay)}H${P(w + 9)}M${P(ax, h + 6)}V${P(-9)}`, { s: C.ink3, w: 1.3, l: 'back' }, [-6, -9, w + 9, h + 6]
    );
    S.path(`M${P(w + 15, ay)}l-8 -3.6v7.2ZM${P(ax, -15)}l-3.6 8h7.2Z`, { f: C.ink3, l: 'back' }, [0, -15, w + 15, h]);
  }
  const labelY = q.box ? h + 14 : ay + 13;
  let right = -Infinity;
  for (const t of tx) {
    const p = at(t); if (!inside(p, xa, xb) || (!q.box && Math.abs(p - zeroX) < 1e-9 && zeroX === 0)) continue;
    if (!q.box && X(p) > w - 4 && Array.isArray(t) === false && X(p) > w + 1) continue;
    const label = name(t, q.pi), x = X(p), half = measureTextWidth(label, 12) / 2;
    // Thin automatic numeric ticks only. Categories and explicit marks
    // carry information and must remain visible.
    if (!Array.isArray(q.xt) && !Array.isArray(t) &&
        (x - half < right + 5 || (!q.box && zeroX === 0 && Math.abs(x - ax) < half + 10))) continue;
    right = x + half;
    S.text(x, labelY, label, { z: 12, f: C.ink2, h: !q.box });
  }
  for (const t of ty) {
    const p = at(t); if (!inside(p, ya, yb) || (!q.box && Math.abs(p - zeroY) < 1e-9 && zeroY === 0)) continue;
    S.text(q.box ? -9 : ax - 8, Y(p), name(t), { z: 12, a: 'r', f: C.ink2, h: !q.box });
  }
  if (!q.box && zeroX === 0 && zeroY === 0) S.text(ax - 7, ay + 12, 'O', { z: 11, a: 'r', f: C.ink2, i: 1, h: true });
  if (q.xl)
    S.text(q.box ? w / 2 : w + 18, q.box ? h + 34 : ay, q.xl, {
      z: 12, a: q.box ? 'm' : 'l', f: C.ink2, i: !q.box && q.xl.length < 3 ? 1 : 0
    });
  if (q.yl)
    S.text(q.box ? 0 : ax, q.box ? -16 : -23, q.yl, {
      z: 12, a: q.box ? 'l' : 'm', f: C.ink2, i: !q.box && q.yl.length < 3 ? 1 : 0
    });
  S.limit = [-4, -10, w + 4, h + 6];
  S.lines.push([[[0, ay], [w, ay]], 0.5], [[[ax, 0], [ax, h]], 0.5]);
  return { X, Y, w, h, xa, xb, ya, yb, ax, ay };
}

function piTicks(a, b) {
  const span = b - a,
    step = [1 / 6, 1 / 4, 1 / 3, 1 / 2, 1, 2, 4].map(k => k * Math.PI).find(k => span / k <= 9)
      || Math.PI * Math.ceil(span / Math.PI / 8);
  const out = [];
  for (let k = Math.ceil(a / step - 1e-9); k * step <= b + 1e-9 && out.length < 40; k++) out.push(k * step);
  return out;
}

/** Drop points that do not change the shape (Ramer–Douglas–Peucker). */
export function thin(points, eps = 0.22) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [x1, y1] = points[a], [x2, y2] = points[b], len = Math.hypot(x2 - x1, y2 - y1), loop = len < 1e-6;
    let far = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = loop ? Math.hypot(points[i][0] - x1, points[i][1] - y1)
        : Math.abs((points[i][0] - x1) * (y2 - y1) - (points[i][1] - y1) * (x2 - x1)) / len;
      if (d > far) { far = d; at = i; }
    }
    if (far > eps) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return points.filter((_, i) => keep[i]);
}

/** Visible pieces of y = f(x) in pixel space, split at jumps and clipped to the frame. */
export function curvePieces(fr, f, a = fr.xa, b = fr.xb, n = 420) {
  const pieces = [];
  let cur = [], prev = null;
  const lo = -14, hi = fr.h + 14, end = () => { if (cur.length > 1) pieces.push(cur); cur = []; };
  for (let i = 0; i <= n; i++) {
    const x = a + (b - a) * i / n, y = f(x), py = isNum(y) ? fr.Y(y) : NaN, px = fr.X(x);
    if (!Number.isFinite(py)) { end(); prev = null; continue; }
    if (prev) {
      const jump = Math.abs(py - prev[1]) > fr.h * 0.9;
      if (jump) {
        const m = f((x + prev[2]) / 2), pm = isNum(m) ? fr.Y(m) : NaN;
        if (!(pm >= Math.min(py, prev[1]) - 1 && pm <= Math.max(py, prev[1]) + 1)
            || Math.abs(py - prev[1]) > fr.h * 4) {
          end();
          prev = [px, py, x];
          if (py >= lo && py <= hi) cur.push([px, py]);
          continue;
        }
      }
      const a2 = prev[1], outA = a2 < lo || a2 > hi, outB = py < lo || py > hi;
      if (outA && !outB) {
        const edge = a2 < lo ? lo : hi, t = (edge - a2) / (py - a2);
        cur.push([prev[0] + (px - prev[0]) * t, edge]);
      }
      if (!outA && outB) {
        const edge = py < lo ? lo : hi, t = (edge - a2) / (py - a2);
        cur.push([prev[0] + (px - prev[0]) * t, edge]);
        end();
        prev = [px, py, x];
        continue;
      }
      if (!outB) cur.push([px, py]);
    } else if (py >= lo && py <= hi) cur.push([px, py]);
    prev = [px, py, x];
  }
  end();
  return pieces.map(p => thin(p));
}
export function drawCurve(S, fr, f, q = {}) {
  const pieces = curvePieces(fr, f, q.from, q.to);
  if (pieces.length) S.path(pieces.map(vertices).join(''), { w: 2.5, ...q });
  for (const p of pieces) S.lines.push([p, q.k ?? 1]);
  return pieces;
}
/** Region between y = f and y = g (default the x-axis) on [a, b]. */
export function drawArea(S, fr, f, a, b, q = {}, g = () => 0) {
  const n = 90, clampY = y => Math.max(-14, Math.min(fr.h + 14, y));
  const top = thin(range(n + 1, i => { const x = a + (b - a) * i / n; return [fr.X(x), clampY(fr.Y(f(x)))]; }).filter(
    p => p.every(Number.isFinite)
  ));
  const low = thin(range(n + 1, i => { const x = b - (b - a) * i / n; return [fr.X(x), clampY(fr.Y(g(x)))]; }).filter(
    p => p.every(Number.isFinite)
  ));
  if (top.length > 1) S.path(`${vertices(top.concat(low))}Z`, { l: 'back', ...q });
}
/** Where a curve can carry its own name: a visible spot near its right end. */
export function curveEnd(pieces, fr) {
  const all = pieces.flat().filter(([, y]) => y > 12 && y < fr.h - 12);
  if (!all.length) return pieces.at(-1)?.at(-1) || [fr.w, 0];
  const right = all.at(-1);
  return right;
}
/** Zero contour of F(x, y) by marching squares, joined into polylines (pixel space). */
export function contour(fr, F, n = 84) {
  return contourGrid(fr, F, n)(0);
}

/** Sample once even when a terrain is cut at many altitudes. Use a flat
 * array and reject uniform cells before making points for the drawing. */
export function contourGrid(fr, F, n = 84) {
  const m = Math.max(24, Math.round(n * fr.h / fr.w)), dx = (fr.xb - fr.xa) / n, dy = (fr.yb - fr.ya) / m;
  if (!(n > 0 && m > 0 && (m + 1) * (n + 1) <= 50000)) throw new RangeError('Unbounded grid');
  const stride = n + 1, v = new Float64Array(stride * (m + 1));
  for (let j = 0; j <= m; j++) {
    const y = fr.ya + j * dy;
    for (let i = 0; i <= n; i++) v[j * stride + i] = F(fr.xa + i * dx, y);
  }
  return level => {
    const segs = [];
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const p = j * stride + i;
        const a = v[p] - level, b = v[p + 1] - level, c = v[p + stride + 1] - level, d = v[p + stride] - level;
        if ((a > 0) === (b > 0) && (a > 0) === (c > 0) && (a > 0) === (d > 0)) continue;
        if (!(isNum(a) && isNum(b) && isNum(c) && isNum(d))) continue;
        const point = (x, y) => [fr.X(fr.xa + x * dx), fr.Y(fr.ya + y * dy)], hit = [];
        if ((a > 0) !== (b > 0)) hit.push(point(i + a / (a - b), j));
        if ((b > 0) !== (c > 0)) hit.push(point(i + 1, j + b / (b - c)));
        if ((c > 0) !== (d > 0)) hit.push(point(i + 1 - c / (c - d), j + 1));
        if ((d > 0) !== (a > 0)) hit.push(point(i, j + 1 - d / (d - a)));
        if (hit.length === 2) segs.push(hit);
        // Resolve the saddle using the bilinear interpolant of this cell.
        else if (a * c < b * d) segs.push([hit[0], hit[3]], [hit[1], hit[2]]);
        else segs.push([hit[0], hit[1]], [hit[2], hit[3]]);
      }
    return joinContours(segs);
  };
}
function joinContours(segs) {
  const key = p => `${Math.round(p[0] * 20)},${Math.round(p[1] * 20)}`;
  const by = new Map();
  segs.forEach((s, i) => s.forEach(p => { const k = key(p); by.set(k, [...(by.get(k) || []), i]); }));
  const used = new Set(), out = [];
  for (let i = 0; i < segs.length; i++) {
    if (used.has(i)) continue;
    used.add(i);
    const line = [...segs[i]];
    for (const dir of [1, 0])
      for (;;) {
        const tip = dir ? line.at(-1) : line[0];
        const next = (by.get(key(tip)) || []).find(k => !used.has(k));
        if (next === undefined) break;
        used.add(next);
        const s = segs[next], p = key(s[0]) === key(tip) ? s[1] : s[0];
        if (dir) line.push(p); else line.unshift(p);
      }
    if (line.length > 2) out.push(thin(line, 0.3));
  }
  return out;
}
export const hitsFrame = (fr, p, q) => segInBox(p[0], p[1], q[0], q[1], [0, 0, fr.w, fr.h]) > 0;
