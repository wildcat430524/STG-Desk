/** Physics kinds: the numbers are solved from the givens, the drawing follows them. */
import { C, P, TONES, angleMark, atMost, clamp, facts, fmt, isNum, isObj, list, measure, measureTextWidth, num, nums, of, opt, pairs, rad, range, si, str, sub, sum, sure, toneAt, tr } from './core.js';
import { fnOf } from './math.js';
import { drawCurve, frame } from './plane.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const G = 9.8, first = d => (Array.isArray(d) ? d[0] : isObj(d) ? Object.values(d)[0] : d), n2 = x => fmt(x, 2);
const arrow = (S, x, y, dx, dy, t, name, q = {}) => {
  S.line([[x, y], [x + dx, y + dy]], { s: t.line, w: 2.6, e: 10, ...q });
  if (name) {
    const L = Math.hypot(dx, dy) || 1, w = measureTextWidth(name, 13) / 2;
    S.text(x + dx + dx / L * (9 + Math.abs(dx / L) * w), y + dy + dy / L * 12, name, { b: 700, f: t.text, h: 1 });
  }
};
const ground = (S, x1, x2, y) => {
  S.path(`M${P(x1, y)}H${P(x2)}`, { s: C.ink2, w: 1.8 }, [x1, y, x2, y + 7]);
  S.path(range(Math.floor((x2 - x1) / 11), i => `M${P(x1 + 9 + i * 11, y)}l-6 7`).join(''), { s: C.ink3, w: 1 });
};
/** Zigzag spring from (x1, y1) to (x2, y2). */
const coil = (S, x1, y1, x2, y2, q = {}, turns = 9) => {
  const L = Math.hypot(x2 - x1, y2 - y1), u = [(x2 - x1) / L, (y2 - y1) / L], n = [-u[1], u[0]],
    end = Math.min(10, L * 0.12),
    pts = [
      [x1, y1], [x1 + u[0] * end, y1 + u[1] * end],
      ...range(turns * 2, i => {
        const t = end + (L - 2 * end) * (i + 0.5) / (turns * 2), s = i % 2 ? 8 : -8;
        return [x1 + u[0] * t + n[0] * s, y1 + u[1] * t + n[1] * s];
      }),
      [x2 - u[0] * end, y2 - u[1] * end], [x2, y2]
    ];
  S.path(`M${pts.map(p => P(...p)).join('L')}`, { s: C.ink2, w: 1.7, ...q }, [
    Math.min(x1, x2) - 8, Math.min(y1, y2) - (u[0] ? 8 : 0), Math.max(x1, x2) + 8, Math.max(y1, y2) + (u[0] ? 8 : 0)
  ]);
};

/* ------------------------------------------------------------- mechanics */
const DIRS = { 上: 90, up: 90, 下: 270, down: 270, 左: 180, left: 180, 右: 0, right: 0, 左上: 135, 右上: 45, 左下: 225, 右下: 315 };
def('forces force freebody freebodydiagram 受力 受力分析 受力图 力的合成', (d, o, S) => {
  const src = isObj(d) && Array.isArray(d.forces) ? d.forces : d,
    GUESS = {
      g: 270, 重力: 270, weight: 270, gravity: 270, mg: 270, n: 90, 支持力: 90, normal: 90, 拉力: 0, f: 180, 摩擦力: 180,
      friction: 180, 浮力: 90, 推力: 0
    },
    items = (isObj(src)
      ? Object.entries(src).filter(([k]) => !/^(m|mass|质量)$/i.test(k)).map(([k, v]) => [k, ...[].concat(v)])
      : src).map(q => {
      const r = Array.isArray(q) ? q
        : isObj(q) ? [str(q), opt(q, 'angle', 'dir', 'direction'), opt(q, 'value', 'magnitude', 'size', 'F')]
        : [q];
      const isDir = v => DIRS[str(v).toLowerCase()] !== undefined;
      let a = r[1], m = r[2];
      if (r.length > 2 && isDir(r[2])) [a, m] = [r[2], r[1]];
      if (r.length === 2 && !isDir(r[1]) && isNum(num(r[1])) && GUESS[str(r[0]).toLowerCase()] !== undefined) {
        m = r[1];
        a = GUESS[str(r[0]).toLowerCase()];
      }
      return {
        k: str(r[0]), a: DIRS[str(a).toLowerCase()] ?? num(a) ?? GUESS[str(r[0]).toLowerCase()] ?? 0, m: num(m)
      };
    })
      .filter(atMost(10));
  if (!items.length) return false;
  const top = Math.max(...items.map(q => q.m || 0)) || 1, box = 27, same = {},
    unit = str(opt(o, 'unit') ?? (items.some(q => q.m) ? ' N' : ''));
  S.rect(-box, -box, 2 * box, 2 * box, { f: C.sheet, s: C.ink2, w: 1.8, r: 5 });
  S.text(0, 0, str(opt(o, 'body', 'object') ?? ''), { b: 600 });
  items.forEach((q, i) => {
    const a = rad(q.a), k = (same[q.a] = (same[q.a] || 0) + 1) - 1, L = q.m ? 26 + 72 * q.m / top : 74, c = Math.cos(a),
      s = -Math.sin(a), r = box / Math.max(Math.abs(c), Math.abs(s)), off = k * 15;
    arrow(
      S, c * r + (Math.abs(s) > 0.7 ? off : 0), s * r + (Math.abs(s) > 0.7 ? 0 : off), c * L, s * L, toneAt(i),
      q.m ? `${q.k} = ${fmt(q.m)}${unit}` : q.k
    );
  });
  if (items.every(q => q.m) && items.length > 1) {
    const x = sum(items.map(q => q.m * Math.cos(rad(q.a)))), y = sum(items.map(q => q.m * Math.sin(rad(q.a)))),
      F = Math.hypot(x, y), m = num(opt(o, 'm', 'mass'));
    if (F > top * 1e-6) {
      const a = Math.atan2(y, x), L = 26 + 72 * Math.min(1.1, F / top);
      const along = items.some(q => Math.abs(Math.sin((rad(q.a) - a) / 2)) < 0.12), g = along ? 15 : 0,
        ux = Math.cos(a), uy = -Math.sin(a), r0 = box / Math.max(Math.abs(ux), Math.abs(uy)),
        p0 = [ux * r0 - uy * g, uy * r0 + ux * g];
      S.line([p0, [p0[0] + ux * L, p0[1] + uy * L]], { s: C.head, w: 2.2, d: '6 4', e: 10 });
      S.label(p0[0] + ux * L * 0.62, p0[1] + uy * L * 0.62, tr('合力', 'net'), {
        z: 12, b: 600, p: Math.abs(ux) > 0.7 ? 's' : 'e'
      });
    }
    facts(S, [
      [
        tr('合力', 'Net force'),
        F > top * 1e-6
          ? `${n2(F)}${unit}${tr('，方向 ', ' at ')}${fmt((Math.atan2(y, x) * 180 / Math.PI + 360) % 360, 1)}°`
          : tr('0，受力平衡', '0, in balance')
      ],
      m && [tr('加速度', 'Acceleration'), `${n2(F / m)} m/s²`]
    ]);
  }
  return true;
});
def('incline inclinedplane slope 斜面', (d, o, S) => {
  const s = of(d, o), a = si(isObj(d) ? opt(d, 'angle', 'theta', 'a') : first(d)),
    m = si(opt(s, 'm', 'mass')) || (Array.isArray(d) ? si(d[1]) : 0) || 1, mu = si(opt(s, 'mu', 'μ', 'friction')) ?? 0,
    g = si(s.g) || G;
  if (!(a > 0 && a < 80)) return false;
  const t = rad(a), W = Math.min(300, 190 / Math.tan(t)), H = W * Math.tan(t), u = [Math.cos(t), -Math.sin(t)],
    n = [-Math.sin(t), -Math.cos(t)], c = [W * 0.52 + n[0] * 19, -H * 0.52 + n[1] * 19], w = m * g, N = w * Math.cos(t),
    F = w * Math.sin(t), f = Math.min(mu * N, F), slide = F > mu * N + 1e-9, k = 92;
  S.poly([[0, 0], [W, 0], [W, -H]], { f: TONES.info.soft, s: C.rule2, w: 1.4, j: 1 });
  S.line([[0, 0], [W, -H]], { s: TONES.info.line, w: 2.6 });
  angleMark(S, 0, 0, 0, -t, 32, { text: `${fmt(a)}°`, b: 700 });
  arrow(S, ...c, 0, k, TONES.accent, `G = ${n2(w)}`);
  const L1 = k * Math.cos(t), L2 = k * Math.sin(t);
  arrow(S, ...c, n[0] * (L1 + 14), n[1] * (L1 + 14), TONES.teal, `N = ${n2(N)}`);
  S.line([c, [c[0] - u[0] * L2, c[1] - u[1] * L2]], { s: TONES.accent.line, w: 1.7, d: '5 4', e: 8 });
  S.line([c, [c[0] - n[0] * L1, c[1] - n[1] * L1]], { s: TONES.accent.line, w: 1.7, d: '5 4', e: 8 });
  if (f > 0)
    arrow(
      S, c[0] + u[0] * 22, c[1] + u[1] * 22, u[0] * (16 + 60 * f / w), u[1] * (16 + 60 * f / w), TONES.warn,
      `f = ${n2(f)}`
    );
  const q = [[-22, -17], [22, -17], [22, 17], [-22, 17]].map(([x, y]) => [
    c[0] + x * u[0] - y * n[0], c[1] + x * u[1] - y * n[1]
  ]);
  S.poly(q, { f: TONES.info.line, s: TONES.info.line, w: 1.8, j: 1 });
  S.text(...c, `${fmt(m)} kg`, { z: 12, b: 700, f: C.sheet, t: -a });
  facts(S, [
    [tr('沿斜面', 'Along the slope'), `G sin θ = ${n2(F)} N`], [tr('垂直斜面', 'Into the slope'), `G cos θ = ${n2(N)} N`],
    mu > 0 && [tr('最大摩擦', 'Friction limit'), `μN = ${n2(mu * N)} N`],
    [tr('结果', 'Result'), slide ? `a = ${n2((F - mu * N) / m)} m/s²` : tr('静止不滑', 'it stays put')]
  ]);
  return true;
});
def('projectile throw 抛体 抛体运动 平抛 斜抛', (d, o, S) => {
  const s = of(d, o), v = si(isObj(d) ? opt(d, 'v', 'v0', 'speed') : first(d)),
    a = si(opt(s, 'angle', 'theta')) ?? (Array.isArray(d) ? si(d[1]) : null) ?? (si(opt(s, 'h', 'height')) ? 0 : 45),
    h = si(opt(s, 'h', 'height')) || 0, g = si(s.g) || G;
  if (!(v > 0) || a < 0 || a > 90) return false;
  const vx = a === 90 ? 0 : v * Math.cos(rad(a)), vy = v * Math.sin(rad(a)), T = (vy + Math.sqrt(vy * vy + 2 * g * h)) / g, R = vx * T,
    top = h + vy * vy / (2 * g), tt = vy / g;
  if (!(T > 0)) return false;
  const wide = Math.max(R, 1e-6), W = clamp(300 * Math.min(1, wide / top * 0.8), 120, 380),
    k = Math.min(W / wide, 210 / top), at = t => [vx * t * k, -(h + vy * t - g * t * t / 2) * k];
  ground(S, -24, R * k + 34, 0);
  if (h) {
    S.rect(-20, -h * k, 20, h * k, { f: C.paper, s: C.ink3, w: 1.3 });
    S.text(-28, -h * k / 2, `${fmt(h)} m`, { a: 'r', z: 12 });
  }
  // Constant acceleration gives an exact quadratic. Equal time intervals
  // project to equal horizontal distances, even with a raised launch.
  const end = R * k, arc = `M${P(...at(0))}Q${P(end / 2, -(h + vy * T / 2) * k)} ${P(end, 0)}`;
  const samples = range(7, i => at(T * i / 6));
  S.path(arc + 'H0Z', { f: TONES.info.line, o: 0.09, l: 'back' });
  S.path(arc, { s: TONES.info.line, w: 2.8 }, [0, -top * k, end, 0]);
  S.lines.push([samples, 1]);
  if (end > 120)
    S.path(samples.slice(1, -1).map(([x, y]) => `M${P(x, y)}V0`).join(''), { s: TONES.info.line, o: 0.5, d: '2 4', w: 1 });
  for (const p of samples) S.circle(...p, 4.1, { f: C.sheet, s: TONES.info.line, w: 2 });
  const vk = 46 / Math.max(v, Math.hypot(vx, vy - g * T));
  [0, tt > 0 && tt < T ? tt : T * 0.5, T * 0.86].forEach(t => {
    const p = at(t), y = vy - g * t;
    const length = Math.hypot(vx, y) * vk;
    if (length > 1) S.line([p, [p[0] + vx * vk, p[1] - y * vk]], { s: TONES.accent.line, w: 2.6, e: Math.min(8, length * 0.6) });
  });
  const p0 = at(0);
  S.label(p0[0] + vx * vk, p0[1] - vy * vk, `v₀ = ${fmt(v)} m/s`, {
    b: 700, f: TONES.accent.text, p: a > 60 ? 'e' : 'n'
  });
  if (a > 0) angleMark(S, ...p0, 0, -rad(a), 20, { text: `${fmt(a)}°`, z: 11.5 });
  if (tt > 0) {
    const p = at(tt);
    S.line([[p[0], p[1]], [p[0], 0]], { s: C.ink3, w: 1.2, d: '4 3' });
    S.label(p[0], (p[1]) * 0.45, `H = ${n2(top)} m`, { p: 'e', b: 600 });
  }
  measure(S, 0, 14, R * k, 14, `R = ${n2(R)} m`, { off: 6 });
  const times = range(41, i => i * T / 40);
  if (tt > 0 && tt < T) times[clamp(Math.round(tt * 40 / T), 1, 39)] = tt;
  S.probe(tr('飞行时间', 'Flight time'), times.map(t => {
    const p = at(t);
    // The apex and landing are exact events. Avoid tiny floating-point
    // residues masquerading as a nonzero speed or altitude.
    const height = t === T ? 0 : Math.max(0, h + vy * t - g * t * t / 2);
    return [...p, [`${n2(t)} s`, `x ${n2(vx * t)} m`, `y ${n2(height)} m`,
      `vᵧ ${n2(t === tt ? 0 : vy - g * t)} m/s`], p[0], 0];
  }), tt > 0 ? times.indexOf(tt) : 0);
  facts(S, [
    [tr('飞行时间', 'Time in air'), `${n2(T)} s`], [tr('水平速度', 'Horizontal speed'), `${n2(vx)} m/s`],
    [tr('落地速度', 'Landing speed'), `${n2(Math.hypot(vx, vy - g * T))} m/s`]
  ]);
  return true;
});
def('motion velocitytime vtgraph vt 速度时间 速度时间图 运动图像', (d, o, S) => {
  const acc = isObj(d) ? si(opt(d, 'a', 'acceleration', '加速度')) : null,
    t1 = isObj(d) ? si(opt(d, 't', 'time', '时间')) ?? 5 : 0,
    v0 = isObj(d) ? si(opt(d, 'v0', 'u', 'v', 'initial', '初速度')) ?? 0 : 0;
  const p = acc !== null ? [[0, v0], [t1, v0 + acc * t1]]
    : (Array.isArray(d) ? d : isObj(d) ? Object.entries(d) : []).map(nums).filter(sure(q => q.length > 1));
  if (p.length < 2) return false;
  const pos = /x-?t|position|位移图|位置/i.test(str(opt(o, 'mode', 'y', 'graph') ?? '')), ys = p.map(q => q[1]),
    fr = frame(S, {
      x: [Math.min(0, p[0][0]), p.at(-1)[0]], y: [Math.min(0, ...ys) * 1.1, Math.max(...ys, 0) * 1.15 || 1], w: 380,
      h: 210, xl: 't/s', yl: pos ? 'x/m' : 'v/(m·s⁻¹)'
    }),
    at = q => [fr.X(q[0]), fr.Y(q[1])];
  const out = [];
  p.slice(1).forEach((q, i) => {
    const a = p[i], k = (q[1] - a[1]) / (q[0] - a[0]), t = toneAt(i);
    if (!pos) S.poly([[fr.X(a[0]), fr.Y(0)], at(a), at(q), [fr.X(q[0]), fr.Y(0)]], { f: t.soft, l: 'back' });
    S.line([at(a), at(q)], { s: t.line, w: 2.6 });
    const m = [(a[0] + q[0]) / 2, (a[1] + q[1]) / 2];
    S.label(...at(m), `${pos ? 'v' : 'a'} = ${n2(k)}`, { b: 600, f: t.text, p: 'n', z: 12.5 });
    if (!pos) {
      const A = (a[1] + q[1]) / 2 * (q[0] - a[0]);
      if (Math.abs(fr.X(q[0]) - fr.X(a[0])) > 34 && Math.abs(fr.Y(m[1]) - fr.Y(0)) > 26)
        S.text(
          fr.X(a[1] === 0 ? a[0] + (q[0] - a[0]) * 0.66 : q[1] === 0 ? a[0] + (q[0] - a[0]) * 0.34 : m[0]),
          (fr.Y(m[1]) + fr.Y(0)) / 2 + 4, `${n2(A)} m`, { z: 12, f: t.text }
        );
      out.push(A);
    }
  });
  p.forEach(q => S.dot(...at(q), { r: 3.4 }));
  if (!pos)
    facts(S, [
      [tr('位移 = 面积', 'Displacement = area'), `${n2(sum(out))} m`],
      out.some(q => q < 0) && [tr('路程', 'Distance'), `${n2(sum(out.map(Math.abs)))} m`],
      [tr('平均速度', 'Average velocity'), `${n2(sum(out) / (p.at(-1)[0] - p[0][0]))} m/s`]
    ]);
  else
    facts(S, [[tr('斜率就是速度', 'Slope is velocity'), ' ']]);
  return true;
});
def('collision momentum 碰撞 动量守恒 动量', (d, o, S) => {
  const b = (Array.isArray(d) ? d
    : isNum(si(d.m1)) ? [[d.m1, opt(d, 'v1', 'u1') ?? 0], [d.m2, opt(d, 'v2', 'u2') ?? 0]]
    : [opt(d, 'a', 'A'), opt(d, 'b', 'B')]).map(q => (isObj(q) ? [si(q.m), si(q.v)] : nums(q)));
  if (b.length < 2 || b.some(q => q.length < 2 || !(q[0] > 0))) return false;
  const [[m1, v1], [m2, v2]] = b,
    e = si(o.e) ?? (/inelastic|非弹|粘|stick/i.test(str(opt(o, 'mode', 'variant', 'collision', 'how') ?? '')) ? 0 : 1),
    pT = m1 * v1 + m2 * v2, M = m1 + m2, u1 = (pT + m2 * e * (v2 - v1)) / M, u2 = (pT + m1 * e * (v1 - v2)) / M,
    E = (x, y) => (m1 * x * x + m2 * y * y) / 2, r = m => 15 + 13 * Math.sqrt(m / Math.max(m1, m2)),
    k = 62 / Math.max(...[v1, v2, u1, u2].map(Math.abs), 1e-9);
  [[0, v1, v2, tr('碰撞前', 'Before')], [96, u1, u2, tr('碰撞后', 'After')]].forEach(([y, x, z, t], row) => {
    ground(S, -150, 190, y + 30);
    S.text(-170, y, t, { a: 'r', b: 700 });
    const gap = row && e === 0 ? r(m1) + r(m2) - 1 : 150;
    [[m1, x, 0, TONES.info], [m2, z, gap, TONES.accent]].forEach(([m, v, q, T], i) => {
      const X = -52 + q, R = r(m);
      S.circle(X, y + 30 - R, R, { f: T.soft, s: T.line, w: 1.8 });
      S.text(X, y + 30 - R, `${fmt(m)}kg`, { z: 11.5, b: 700, f: T.text });
      const label = Math.abs(v) < 1e-9 ? 'v = 0' : `${n2(v)} m/s`;
      if (Math.abs(v) > 1e-9 && !(row && e === 0 && i))
        S.line([[X, y - 38], [X + v * k, y - 38]], { s: T.line, w: 2.4, e: 9 });
      if (!(row && e === 0 && i))
        S.text(X + (Math.abs(v) > 1e-9 ? v * k / 2 : 0), y - 50, label, { z: 12, b: 600, f: T.text });
    });
  });
  facts(S, [
    [tr('总动量', 'Momentum'), `${n2(pT)} → ${n2(m1 * u1 + m2 * u2)} kg·m/s`],
    [tr('动能', 'Kinetic energy'), `${n2(E(v1, v2))} → ${n2(E(u1, u2))} J`],
    [
      tr('类型', 'Type'),
      e === 1 ? tr('弹性碰撞，动能不变', 'elastic, energy kept')
        : e === 0 ? tr('粘在一起，动能损失最多', 'they stick; most energy lost')
        : `e = ${fmt(e)}`
    ]
  ]);
  return true;
});
def('spring hooke 弹簧 胡克定律 弹簧振子', (d, o, S) => {
  const s = of(d, o), k = si(isObj(d) ? opt(d, 'k', 'stiffness') : first(d)) || 100,
    m = si(opt(s, 'm', 'mass')) || (Array.isArray(d) ? si(d[1]) : 0),
    pull = si(opt(s, 'x', 'extension', 'stretch', '伸长')),
    F = si(opt(s, 'F', 'force')) ?? (pull ? k * pull : m ? m * G : 10), x = F / k, L0 = 92, ext = 52, X = 150;
  S.path(`M-30 0H${X + 60}`, { s: C.ink2, w: 2 }, [-30, -7, X + 60, 0]);
  S.path(range(21, i => `M${-26 + i * 11} 0l6 -7`).join(''), { s: C.ink3, w: 1 });
  coil(S, 0, 0, 0, L0);
  S.path(`M-13 ${L0}h26`, { s: C.ink2, w: 2 });
  coil(S, X, 0, X, L0 + ext, { s: TONES.info.line });
  S.rect(X - 22, L0 + ext, 44, 32, { f: TONES.info.soft, s: TONES.info.line, w: 1.7, r: 4 });
  S.text(X, L0 + ext + 16, m ? `${fmt(m)} kg` : 'm', { b: 700, f: TONES.info.text });
  S.path(`M16 ${L0}H${X + 42}`, { s: C.ink3, w: 1.1, d: '4 3' });
  measure(
    S, X + 24, L0 + ext, X + 24, L0, `x = ${x < 0.1 ? `${n2(x * 100)} cm` : `${fmt(x)} m`}`,
    { off: 10, f: TONES.accent.text, s: TONES.accent.line }
  );
  arrow(S, X, L0 + ext + 32, 0, 40, TONES.accent, `F = ${n2(F)} N`);
  S.text(0, L0 + 16, tr('原长', 'Rest length'), { z: 12, f: C.ink2 });
  facts(S, [
    ['F = kx', `${n2(F)} = ${fmt(k)} × ${fmt(x)}`], [tr('弹性势能', 'Stored energy'), `½kx² = ${fmt(k * x * x / 2)} J`],
    m && [tr('振动周期', 'Period'), `2π√(m/k) = ${n2(2 * Math.PI * Math.sqrt(m / k))} s`]
  ]);
  return true;
});
def('pendulum 单摆 摆', (d, o, S) => {
  const s = of(d, o), L = si(isObj(d) ? opt(d, 'L', 'l', 'length') : first(d)) || 1,
    a = clamp(si(opt(s, 'angle', 'theta')) || 25, 5, 60), g = si(s.g) || G, R = 165, t = rad(a),
    at = q => [R * Math.sin(q), R * Math.cos(q)];
  S.path('M-60 0H60', { s: C.ink2, w: 2 }, [-60, -7, 60, 0]);
  S.path(range(11, i => `M${-52 + i * 11} 0l6 -7`).join(''), { s: C.ink3, w: 1 });
  const sweep = `M${P(...at(-t))}A${R} ${R} 0 0 0 ${P(...at(t))}`;
  S.path(sweep + 'L0 0Z', { f: TONES.info.soft, l: 'back' });
  S.path(sweep, { s: TONES.info.line, w: 1.8, d: '4 4' });
  S.line([[0, 0], at(-t)], { s: TONES.info.line, w: 1.4, o: 0.48 });
  S.path(`M0 0V${R}`, { s: C.ink3, w: 1.1, d: '4 4' });
  const bob = Math.min(13, R * Math.sin(t) * 0.44);
  [-t, 0].forEach(q => S.circle(...at(q), bob, { f: C.sheet, s: TONES.info.line, w: 1.6, o: 0.68 }));
  const p = at(t);
  S.line([[0, 0], p], { s: C.ink2, w: 2 });
  S.circle(...p, bob, { f: TONES.info.line, s: TONES.info.text, w: 1.4 });
  S.circle(p[0] - bob * 0.29, p[1] - bob * 0.32, bob * 0.28, { f: C.sheet, o: 0.52 });
  S.circle(0, 0, 4.6, { s: C.head, f: C.sheet, w: 2 });
  angleMark(S, 0, 0, Math.PI / 2, Math.PI / 2 - t, 44, { text: `${fmt(a)}°`, b: 700 });
  S.text(p[0] / 2 + 14, p[1] / 2 - 4, `L = ${fmt(L)} m`, { a: 'l', b: 700, h: 1 });
  arrow(S, ...p, 0, 52, TONES.accent, 'mg');
  S.line(
    [p, [p[0] - Math.cos(t) * 52 * Math.sin(t), p[1] + Math.sin(t) * 52 * Math.sin(t)]],
    { s: TONES.teal.line, w: 2.6, e: Math.min(8, 26 * Math.sin(t)) }
  );
  S.block(-bob, R - bob, bob, R + bob);
  S.label(p[0] - Math.cos(t) * 52 * Math.sin(t), p[1] + 52 * Math.sin(t) ** 2, 'mg sin θ', {
    p: 'sw', f: TONES.teal.text, b: 600, z: 12
  });
  const T = 2 * Math.PI * Math.sqrt(L / g);
  facts(S, [
    [tr('小角度周期', 'Small-angle period'), `2π√(L/g) ≈ ${n2(T)} s`], [tr('频率', 'Frequency'), `${n2(1 / T)} Hz`],
    [tr('和质量', 'Mass'), tr('无关', 'does not matter')]
  ]);
  return true;
});
def('lever torque balance seesaw 杠杆 力矩 跷跷板', (d, o, S) => {
  const side = (v, k) => (Array.isArray(v?.[0]) ? v : [v]).map(q => {
      const [f, x] = isObj(q)
        ? [num(opt(q, 'weight', 'force', 'mass', 'load', 'F', 'm')), num(opt(q, 'arm', 'distance', 'at', 'd', 'r'))]
        : nums(q);
      return [k * x, f];
    }),
    src = isObj(d)
      ? opt(d, 'loads', 'weights')
          ?? (opt(d, 'left', '左') && opt(d, 'right', '右')
            ? [...side(opt(d, 'left', '左'), -1), ...side(opt(d, 'right', '右'), 1)]
            : Object.entries(d).filter(([k]) => isNum(num(k))))
      : d,
    w = (src || []).map(nums).filter(sure(q => q.length > 1)).filter(atMost(8));
  if (!w.length) return false;
  const far = Math.max(...w.map(q => Math.abs(q[0]))), X = x => x / far * 165, top = Math.max(...w.map(q => q[1])),
    net = sum(w.map(q => q[0] * q[1])), bal = Math.abs(net) < 1e-9 * (top * far || 1),
    a = bal ? 0 : clamp(Math.sign(net) * 7, -7, 7), t = rad(a), at = x => [X(x) * Math.cos(t), X(x) * Math.sin(t)];
  S.poly([[0, 5], [-20, 42], [20, 42]], { f: C.paper, s: C.ink2, w: 1.8, j: 1 });
  ground(S, -60, 60, 42);
  S.line([[-182 * Math.cos(t), -182 * Math.sin(t)], [182 * Math.cos(t), 182 * Math.sin(t)]], { s: C.head, w: 5 });
  w.forEach(([x, m], i) => {
    const [px, py] = at(x), T = x < 0 ? TONES.info : TONES.accent, z = 22 + 20 * m / top;
    S.rect(px - z / 2, py - z - 3, z, z, { f: T.soft, s: T.line, w: 1.6, r: 4 });
    S.text(px, py - z / 2 - 3, fmt(m), { b: 700, f: T.text, z: 12.5 });
    measure(S, 0, 62, px, 62, fmt(Math.abs(x)), { off: x < 0 ? -(4 + i * 20) : 4 + i * 20, g: x < 0 ? -9 : 9 });
  });
  const sideOf = q => w.filter(z => Math.sign(z[0]) === q);
  facts(S, [
    [
      tr('左边力矩', 'Left'),
      `${sideOf(-1).map(q => `${fmt(q[1])}×${fmt(-q[0])}`).join(' + ') || 0} = ${fmt(sum(sideOf(-1).map(q => -q[0] * q[1])))}`
    ],
    [
      tr('右边力矩', 'Right'),
      `${sideOf(1).map(q => `${fmt(q[1])}×${fmt(q[0])}`).join(' + ') || 0} = ${fmt(sum(sideOf(1).map(q => q[0] * q[1])))}`
    ],
    [
      tr('结果', 'Result'),
      bal ? tr('平衡', 'balanced') : net > 0 ? tr('右边下沉', 'right side drops') : tr('左边下沉', 'left side drops')
    ]
  ]);
  return true;
});
def('pulley pulleys 滑轮 滑轮组', (d, o, S) => {
  const s = of(d, o), n = clamp(Math.round(num(isObj(d) ? opt(d, 'n', 'ropes', 'strands') : first(d)) || 2), 1, 5),
    W = num(opt(s, 'W', 'weight', 'load', 'G')) || 100, R = 16, gap = 2 * R, y1 = 34, y2 = 150,
    fixedN = Math.max(1, n % 2 ? (n + 1) / 2 : n / 2), moveN = Math.floor(n / 2),
    w = Math.max(fixedN, moveN) * gap * 1.32;
  S.path(`M${P(-30)} 0H${P(w + 60)}`, { s: C.ink2, w: 2 }, [-30, -7, w + 60, 0]);
  S.path(range(Math.floor((w + 80) / 11), i => `M${-24 + i * 11} 0l6 -7`).join(''), { s: C.ink3, w: 1 });
  const pulley = (x, y, t) => {
    S.circle(x, y, R, { f: t.soft, s: t.line, w: 2 });
    S.circle(x, y, 2.6, { f: t.line });
  };
  // Rope strands sit one pulley diameter apart; even strands hang on fixed wheels, odd ones on moving wheels.
  const xs = range(n + 1, i => 14 + i * gap), rope = { s: TONES.accent.line, w: 2 };
  if (n === 1) {
    S.path(`M${P(xs[0], 118)}V${y1}`, rope);
    pulley(xs[0] + R, y1, TONES.info);
    S.path(`M${P(xs[0], y1)}A${R} ${R} 0 0 1 ${P(xs[1], y1)}V112`, rope);
    S.line([[xs[0] + R, 0], [xs[0] + R, y1 - R]], { s: C.ink2, w: 1.6 });
    S.rect(xs[0] - 20, 118, 40, 34, { f: TONES.info.soft, s: TONES.info.line, w: 1.7, r: 4 });
    S.text(xs[0], 135, fmt(W), { b: 700, f: TONES.info.text });
    arrow(S, xs[1], 108, 0, 40, TONES.accent, `F = ${n2(W / n)}`);
    facts(S, [[tr('定滑轮', 'Fixed pulley'), tr('不省力，只改变方向', 'no force saved, only the direction changes')]]);
    return true;
  }
  const startLow = n % 2 === 1, topWheels = [], lowWheels = [];
  let path = startLow ? `M${P(xs[0], y2)}` : `M${P(xs[0], y1)}`;
  for (let i = 0; i < n; i++) {
    const goingUp = startLow ? i % 2 === 0 : i % 2 === 1;
    path += `V${goingUp ? y1 : y2}`;
    const cx = xs[i] + R;
    if (goingUp) {
      topWheels.push(cx);
      path += `A${R} ${R} 0 0 1 ${P(xs[i + 1], y1)}`;
    } else {
      lowWheels.push(cx);
      path += `A${R} ${R} 0 0 0 ${P(xs[i + 1], y2)}`;
    }
  }
  const lastUp = startLow ? (n - 1) % 2 === 0 : (n - 1) % 2 === 1;
  topWheels.forEach(x => { S.line([[x, 0], [x, y1 - R]], { s: C.ink2, w: 1.6 }); pulley(x, y1, TONES.info); });
  if (!startLow) S.line([[xs[0], 0], [xs[0], y1]], { s: TONES.accent.line, w: 2 });
  lowWheels.forEach(x => pulley(x, y2, TONES.teal));
  path += lastUp ? `V${y2 + 6}` : `V${y1 + 20}`;
  S.path(path, rope, [xs[0], y1 - R, xs[n], y2 + R]);
  const mx = sum(lowWheels) / lowWheels.length, by = y2 + 40;
  S.path(
    `M${P(Math.min(...lowWheels), y2)}V${by - 10}H${P(Math.max(...lowWheels))}V${y2}M${P(mx, by - 10)}V${by}`,
    { s: C.ink2, w: 1.6 }
  );
  if (startLow) S.path(`M${P(xs[0], y2)}V${by - 10}H${P(mx)}`, { s: C.ink2, w: 1.6 });
  S.rect(mx - 26, by, 52, 34, { f: TONES.info.soft, s: TONES.info.line, w: 1.7, r: 4 });
  S.text(mx, by + 17, fmt(W), { b: 700, f: TONES.info.text });
  arrow(S, xs[n], lastUp ? y2 - 6 : y1 + 34, 0, lastUp ? 46 : -44, TONES.accent, `F = ${n2(W / n)}`);
  facts(S, [
    [tr('承重绳', 'Supporting strands'), `n = ${n}`], [tr('拉力', 'Pull'), `F = G / n = ${n2(W / n)}`],
    [tr('绳端多走', 'Rope moves'), `${n} × ${tr('物体升高', 'the lift')}`]
  ]);
  return true;
});
def('buoyancy float_sink archimedes density 浮力 阿基米德 密度 沉浮', (d, o, S) => {
  const s = of(d, o),
    KNOWN = {
      木: 0.6, 木块: 0.6, wood: 0.6, 冰: 0.92, ice: 0.92, 铁: 7.8, iron: 7.8, 铝: 2.7, 塑料: 0.95, 油: 0.8, 软木: 0.24, cork: 0.24,
      鸡蛋: 1.05, 金: 19.3, 石头: 2.6
    },
    items = (Array.isArray(d) ? d
      : isObj(d) && !d.items ? Object.entries(d).filter(([k]) => !/^(fluid|liquid|液体)$/i.test(k))
      : isObj(d) ? pairs(d.items)
      : [d]).map(q => (Array.isArray(q) ? [str(q[0]), si(q[1]) ?? KNOWN[str(q[0]).toLowerCase()]]
      : isNum(si(q)) ? [`${fmt(si(q))}`, si(q)]
      : [str(q), KNOWN[str(q).toLowerCase()]]))
      .filter(sure(q => q[1] > 0))
      .filter(atMost(6)),
    f = si(opt(s, 'fluid', 'liquid', '液体')) || 1;
  if (!items.length) return false;
  const n = items.length,
    words = items.map(([, r]) => (r > f ? tr('沉底', 'sinks')
      : Math.abs(r - f) < 1e-9 ? tr('悬浮', 'hovers')
      : tr(`浮，${fmt(r / f * 100, 0)}% 在水下`, `floats, ${fmt(r / f * 100, 0)}% under`))),
    step = Math.max(78, ...words.map(q => measureTextWidth(q, 12) * 1.05 + 14)), W = n * step + 16, z = 46, H = 170,
    y0 = 46;
  S.rect(0, y0, W, H - y0, { f: TONES.info.soft, r: 0 });
  S.path(`M0 0V${H}H${W}V0`, { s: C.ink2, w: 2 }, [0, 0, W, H]);
  S.path(`M0 ${y0}H${W}`, { s: TONES.info.line, w: 1.8 });
  items.forEach(([k, r], i) => {
    const x = 8 + (i + 0.5) * step - z / 2, t = toneAt(i + 1), part = Math.min(1, r / f),
      y = r > f ? H - z : Math.abs(r - f) < 1e-9 ? (y0 + H - z) / 2 + 6 : y0 - z * (1 - part);
    S.rect(x, y, z, z, { f: t.soft, s: t.line, w: 1.7, r: 4 });
    S.text(x + z / 2, y + z / 2, k, { b: 700, f: t.text, z: measureTextWidth(k, 13) > z - 4 ? 11 : 13 });
    if (r < f) S.path(`M${P(x, y0)}h${z}`, { s: TONES.info.line, w: 1.2, d: '3 3' });
    S.text(x + z / 2, H + 15, `ρ = ${fmt(r)}`, { z: 12, f: C.ink2 });
    S.text(x + z / 2, H + 32, words[i], { z: 12, b: 600, f: t.text });
  });
  facts(S, [
    [tr('液体密度', 'Fluid density'), `${fmt(f)} g/cm³`],
    [tr('浮在水面时', 'When floating'), tr('水下比例 = 物体密度 ÷ 液体密度', 'share under water = object ÷ fluid density')]
  ]);
  return true;
});
def('orbit kepler ellipseorbit 轨道 开普勒 行星轨道', (d, o, S) => {
  const KNOWN = {
      mercury: 0.206, 水星: 0.206, venus: 0.007, 金星: 0.007, earth: 0.017, 地球: 0.017, mars: 0.093, 火星: 0.093,
      jupiter: 0.048, 木星: 0.048, saturn: 0.056, 土星: 0.056, uranus: 0.047, 天王星: 0.047, neptune: 0.009, 海王星: 0.009,
      pluto: 0.249, 冥王星: 0.249, halley: 0.967, 哈雷彗星: 0.967
    },
    body = str(isObj(d) ? opt(d, 'planet', 'body', 'name') : d).toLowerCase(),
    hit = Object.keys(KNOWN).find(k => body.includes(k));
  const s = of(d, o),
    e = clamp(num(isObj(d) ? opt(d, 'e', 'eccentricity', '离心率') : first(d)) ?? KNOWN[hit] ?? 0.5, 0, 0.97),
    semi = num(opt(s, 'a', 'semimajor', 'semimajoraxis', '半长轴')), a = 165, b = a * Math.sqrt(1 - e * e), c = a * e,
    E = M => {
      let x = M;
      for (let i = 0; i < 12; i++) x -= (x - e * Math.sin(x) - M) / (1 - e * Math.cos(x));
      return x;
    },
    at = M => { const x = E(M); return [a * Math.cos(x), -b * Math.sin(x)]; }, F = [c, 0],
    sec = (m0, m1, t) => {
      const p = range(17, i => at(m0 + (m1 - m0) * i / 16));
      S.path(`M${P(...F)}L${p.map(q => P(...q)).join('L')}Z`, { f: t.soft, s: t.line, w: 1.4 });
    };
  const w = 0.62;
  sec(-w / 2, w / 2, TONES.accent);
  sec(Math.PI - w / 2, Math.PI + w / 2, TONES.teal);
  S.ellipse(0, 0, a, b, { s: TONES.info.line, w: 2 });
  S.circle(...F, 13, { f: TONES.warn.soft, s: TONES.warn.line, w: 2 });
  S.text(F[0], 25, str(opt(s, 'center', 'star') ?? '') || tr('太阳', 'Sun'), { b: 600, f: TONES.warn.text, h: 1 });
  const p = at(0.95), q = at(1.0), L = Math.hypot(q[0] - p[0], q[1] - p[1]);
  S.circle(...p, 8, { f: TONES.info.soft, s: TONES.info.line, w: 2 });
  S.line([p, [p[0] + (q[0] - p[0]) / L * 44, p[1] + (q[1] - p[1]) / L * 44]], { s: TONES.info.line, w: 2.2, e: 9 });
  S.text(a + 10, 0, tr('近日点', 'nearest'), { a: 'l', z: 12, f: TONES.accent.text });
  S.text(-a - 10, 0, tr('远日点', 'farthest'), { a: 'r', z: 12, f: TONES.teal.text });
  facts(S, [
    [tr('相同时间', 'Equal times'), tr('扫过的两块面积相等，所以近处走得快', 'sweep equal areas, so it moves faster when near')],
    [tr('离心率', 'Eccentricity'), fmt(e)],
    semi && [tr('近 / 远日点', 'Nearest / farthest'), `a(1−e) = ${n2(semi * (1 - e))}, a(1+e) = ${n2(semi * (1 + e))}`],
    [tr('最快 / 最慢', 'Fastest / slowest'), n2((1 + e) / (1 - e))]
  ]);
  return true;
});

/* ---------------------------------------------------- waves, light, sound */
def('wave sinewave transverse 波 波动 横波 正弦波', (d, o, S) => {
  const s = of(d, o), A = si(isObj(d) ? opt(d, 'A', 'amplitude', 'amp') : first(d)) || 1,
    L = si(opt(s, 'lambda', 'λ', 'wavelength', 'L')) || (Array.isArray(d) ? si(d[1]) : 0) || 2,
    f = si(opt(s, 'f', 'frequency', 'freq')) || (Array.isArray(d) ? si(d[2]) : 0), W = 380, H = 62, k = W / 2.25,
    y = x => -H * Math.sin(2 * Math.PI * x / k);
  S.path(`M-8 0H${W + 16}`, { s: C.ink3, w: 1.2 });
  S.line(range(121, i => [W * i / 120, y(W * i / 120)]), { s: TONES.info.line, w: 2.6 });
  const c1 = k / 4, c2 = c1 + k;
  S.dot(c1, -H, { f: TONES.info.line });
  S.dot(c2, -H, { f: TONES.info.line });
  S.dot(k * 0.75, H, { f: TONES.teal.line });
  S.line([[c1, -H - 16], [c2, -H - 16]], { s: TONES.accent.line, w: 1.7, e: 8, E: 8 });
  S.text((c1 + c2) / 2, -H - 28, `λ = ${fmt(L)}${str(s.unit) || ' m'}`, { b: 700, f: TONES.accent.text });
  S.line([[c1, -2], [c1, -H + 5]], { s: TONES.warn.line, w: 1.7, e: 8, E: 8 });
  S.text(c1 + 9, -H / 2, `A = ${fmt(A)}`, { a: 'l', b: 700, f: TONES.warn.text, h: 1 });
  S.text(c2 + 9, -H - 8, tr('波峰', 'crest'), { a: 'l', z: 12, f: C.ink2 });
  S.text(k * 0.75, H + 15, tr('波谷', 'trough'), { z: 12, f: C.ink2 });
  S.line([[W - 20, H + 10], [W + 26, H + 10]], { s: C.ink2, w: 2, e: 9 });
  if (f) S.text(W + 3, H + 25, `v = ${n2(L * f)} m/s`, { z: 12, b: 600 });
  facts(S, [
    f && [tr('频率', 'Frequency'), `${fmt(f)} Hz`], f && [tr('周期', 'Period'), `${fmt(1 / f)} s`],
    f && [tr('波速', 'Speed'), `λf = ${n2(L * f)} m/s`]
  ]);
  return true;
});
def('standing standingwave harmonics 驻波 谐波 泛音', (d, o, S) => {
  const s = of(d, o), ns = nums(isObj(d) ? opt(d, 'n', 'modes') ?? 3 : d),
    modes = ns.length > 1 ? ns.slice(0, 5) : range(clamp(ns[0] || 3, 1, 5), i => i + 1),
    v = si(opt(s, 'f', 'f1', 'fundamental')), L = si(opt(s, 'L', 'length')), W = 330;
  modes.forEach((n, i) => {
    const y0 = i * 72, y = x => 23 * Math.sin(n * Math.PI * x / W), t = toneAt(i);
    S.line(range(61, k => [W * k / 60, y0 - y(W * k / 60)]), { s: t.line, w: 2.4 });
    S.line(range(61, k => [W * k / 60, y0 + y(W * k / 60)]), { s: t.line, w: 1.5, d: '4 4', o: 0.6 });
    S.path(`M0 ${y0 - 26}v52M${W} ${y0 - 26}v52`, { s: C.ink2, w: 2 });
    range(n + 1, k => S.dot(W * k / n, y0, { r: 3.4 }));
    S.text(-14, y0, `n = ${n}`, { a: 'r', b: 700, f: t.text });
    S.text(
      W + 14, y0,
      [
        `λ = ${n === 1 ? '2L' : n === 2 ? 'L' : `2L/${n}`}${L ? ` = ${n2(2 * L / n)}` : ''}`,
        v ? `f = ${fmt(v * n)}` : `f = ${n === 1 ? '' : n}f₁`
      ].join('  '),
      { a: 'l', z: 12.5 }
    );
  });
  facts(S, [[tr('黑点', 'Dots'), tr('波节，始终不动', 'nodes, which never move')]]);
  return true;
});
def('superpose superposition interference 叠加 波的叠加 干涉', (d, o, S) => {
  const list0 = (Array.isArray(d) ? d : [d]).filter(atMost(4)),
    fs = list0.map(q => (typeof q === 'string' ? fnOf(q)
      : (() => { const [A = 1, k = 1, ph = 0] = nums(q); return x => A * Math.sin(k * x + ph * Math.PI / 180); })()));
  if (fs.length < 2 || fs.some(f => !f)) return false;
  const W = 370, X = 4 * Math.PI, all = [...fs, x => sum(fs.map(f => f(x)))],
    names = [...list0.map((q, i) => (typeof q === 'string' ? q : tr(`波 ${i + 1}`, `Wave ${i + 1}`))), tr('合成', 'Sum')],
    top = Math.max(...all.map(f => Math.max(...range(241, i => Math.abs(f(X * i / 240)))))), k = 40 / top;
  let y0 = 0;
  all.forEach((f, i) => {
    const last = i === fs.length, t = last ? TONES.accent : toneAt(i ? i + 1 : 0), h = last ? 48 : 44;
    y0 += i ? h + 34 : 0;
    S.path(`M0 ${y0}H${W}`, { s: C.rule2, w: 1 });
    S.line(range(161, j => [W * j / 160, y0 - f(X * j / 160) * k]), { s: t.line, w: last ? 2.8 : 2 });
    S.text(-12, y0, names[i], { a: 'r', b: 700, f: t.text });
    if (i) S.text(-12, y0 - (h + 34) / 2, last ? '=' : '+', { a: 'r', z: 16, f: C.ink2 });
  });
  return true;
});
def('doppler 多普勒 多普勒效应', (d, o, S) => {
  const s = of(d, o), v = clamp(si(isObj(d) ? opt(d, 'v', 'ratio', 'speed') : first(d)) ?? 0.5, 0, 340),
    c = si(opt(s, 'c', 'sound')) || (v > 2 ? 340 : 1), m = v / c, f = si(opt(s, 'f', 'frequency'));
  if (m >= 1.6) return false;
  const N = 6, R = 24;
  range(N, i => {
    const r = (N - i) * R, x = -(N - i) * R * m;
    S.circle(x, 0, r, { s: TONES.info.line, w: 1.7, o: Number((0.35 + i * 0.11).toFixed(2)) });
    S.dot(x, 0, { r: 2.4, f: C.ink3 });
  });
  S.circle(0, 0, 7, { f: TONES.accent.line });
  S.line([[10, 0], [48, 0]], { s: TONES.accent.line, w: 2.8, e: 10 });
  const l = -N * R * (1 + m) - 14, r = Math.max(N * R * (1 - m), 60) + 16;
  S.text(l, 0, tr('远离：波长变长', 'behind: longer waves'), { a: 'r', b: 600, f: TONES.teal.text });
  S.text(
    r, 0, m < 1 ? tr('靠近：波长变短', 'ahead: shorter waves') : tr('超过波速：激波', 'faster than the wave: shock'),
    { a: 'l', b: 600, f: TONES.accent.text }
  );
  facts(S, [
    [tr('波源速度', 'Source speed'), `${fmt(m, 2)} × ${tr('波速', 'wave speed')}`],
    m < 1 && [tr('前方频率', 'Ahead'), f ? `${n2(f / (1 - m))} Hz` : `${n2(1 / (1 - m))} f₀`],
    [tr('后方频率', 'Behind'), f ? `${n2(f / (1 + m))} Hz` : `${n2(1 / (1 + m))} f₀`]
  ]);
  return true;
});
function rays(S, f, u, mirror, name) {
  // Real-is-positive signs: 1/f = 1/u + 1/v; f < 0 for a diverging lens or convex mirror.
  const v = Math.abs(u - f) < 1e-9 ? Infinity : u * f / (u - f), m = -v / u,
    reach = Number.isFinite(v) ? Math.max(u, Math.abs(v), 2 * Math.abs(f)) : Math.max(u, 2 * Math.abs(f)),
    k = 205 / Math.min(reach, 5 * Math.max(u, Math.abs(f))), h = clamp(46 / Math.max(1, Math.abs(m)), 14, 46),
    X = x => x * k, si = mirror ? -1 : 1, Hh = Math.max(74, Number.isFinite(v) ? Math.abs(m * h) + 22 : 74, h + 26);
  const L = Math.max(X(u), X(Math.abs(f)) * 1.2) + 34,
    Rr = Number.isFinite(v) ? Math.max(X(Math.abs(v)), X(Math.abs(f))) + 40 : 210;
  const right = mirror ? (v < 0 ? X(-v) + 40 : 46) : Math.max(60, v > 0 ? Rr : X(Math.abs(f)) + 50),
    left = Math.max(L, mirror && v > 0 ? X(v) + 36 : 0);
  S.path(`M${P(-left, 0)}H${P(right)}`, { s: C.ink3, w: 1.2 }, [-left, -Hh, right, Hh]);
  if (mirror) {
    const b = f > 0 ? 18 : -18;
    S.path(`M${P(-b, -Hh)}Q${P(b, 0)} ${P(-b, Hh)}`, { s: C.head, w: 2.6 });
    S.path(
      range(9, i => {
        const y = -Hh + (i + 0.5) * Hh * 2 / 9, x = b * 0.5 * (1 - (y / Hh) ** 2) * 2 - b;
        return `M${P(x + 1, y)}l7 -6`;
      }).join(''),
      { s: C.ink3, w: 1 }
    );
  } else if (f > 0)
    S.path(`M0 ${P(-Hh)}Q15 0 0 ${P(Hh)}Q-15 0 0 ${P(-Hh)}Z`, { f: TONES.info.soft, s: TONES.info.line, w: 2 });
  else
    S.path(`M-9 ${P(-Hh)}H9Q-3 0 9 ${P(Hh)}H-9Q3 0 -9 ${P(-Hh)}Z`, { f: TONES.info.soft, s: TONES.info.line, w: 2 });
  (mirror ? [-1, -2] : [-1, 1, -2, 2]).forEach(q => {
    const x = X(Math.abs(f)) * q * (mirror && f < 0 ? -1 : 1);
    if (x < -left || x > right) return;
    S.dot(x, 0, { r: 3, f: C.ink2 });
    S.text(x, 14, Math.abs(q) === 1 ? 'F' : mirror ? 'C' : '2F', { z: 12, f: C.ink2, h: 1 });
  });
  arrow(S, -X(u), 0, 0, -h, TONES.accent, tr('物', 'object'));
  const img = Number.isFinite(v) ? [si * X(v), h * -m * -1 * -1] : null, tip = [-X(u), -h], hit1 = [0, -h],
    out = (p, q) => {
      const dx = q[0] - p[0], dy = q[1] - p[1], end = si > 0 ? right : -left, t = (end - p[0]) / dx,
        e = [p[0] + dx * t, p[1] + dy * t];
      const lim = Math.abs(e[1]) > Hh ? Math.abs((Math.sign(e[1]) * Hh - p[1]) / dy) : t;
      return [p[0] + dx * lim, p[1] + dy * lim];
    };
  const yi = img ? -(m * h) : 0, I = img ? [img[0], yi] : null;
  const TT = [TONES.info, TONES.teal];
  const through = [0, 0];
  [[hit1, TT[0]], [through, TT[1]]].forEach(([p, t]) => {
    S.line([tip, p], { s: t.line, w: 1.9 });
    const mid = [(tip[0] + p[0]) / 2, (tip[1] + p[1]) / 2];
    S.path(S.head(tip, mid, 8), { f: t.line });
    if (!I) {
      const dir = p === hit1 ? [si * X(f), h] : mirror ? [-X(u), h] : [X(u), h];
      const e = out(p, [p[0] + dir[0], p[1] + dir[1]]);
      S.line([p, e], { s: t.line, w: 1.9 });
      return;
    }
    const real = v > 0, q = real ? I : [2 * p[0] - I[0], 2 * p[1] - I[1]], e = out(p, q);
    S.line([p, e], { s: t.line, w: 1.9 });
    if (!real) S.line([p, I], { s: t.line, w: 1.3, d: '4 4' });
  });
  if (I) {
    S.line([[I[0], 0], I], { s: TONES.warn.line, w: 2.6, e: 10, d: v > 0 ? 0 : '5 3' });
    S.text(I[0], I[1] + (yi > 0 ? 13 : -13), tr('像', 'image'), { b: 700, f: TONES.warn.text, h: 1 });
  }
  facts(S, [
    [name, `1/f = 1/u + 1/v`],
    [tr('像距', 'Image at'), I ? `v = ${n2(v)}` : tr('平行射出，不成像', 'rays leave parallel: no image')],
    I && [tr('放大率', 'Magnification'), n2(Math.abs(m))],
    I
      && [
        tr('像的性质', 'Image'),
        [
          v > 0 ? tr('倒立', 'inverted') : tr('正立', 'upright'),
          Math.abs(Math.abs(m) - 1) < 1e-6 ? tr('等大', 'same size')
            : Math.abs(m) > 1 ? tr('放大', 'larger')
            : tr('缩小', 'smaller'),
          v > 0 ? tr('实像', 'real') : tr('虚像', 'virtual')
        ].join(tr('、', ', '))
      ]
  ]);
  return true;
}
def('lens convexlens concavelens 透镜 凸透镜 凹透镜 透镜成像', (d, o, S, key) => {
  const s = of(d, o), v = Array.isArray(d) ? nums(d) : [];
  let f = v[0] ?? num(opt(s, 'f', 'focal', 'focus')), u = v[1] ?? num(opt(s, 'u', 'object', 'do', 'distance', 'p'));
  if (!f || !(u > 0)) return false;
  if (/concave|凹|diverg/i.test(`${key} ${str(opt(s, 'lens', 'mode', 'shape') ?? '')}`)) f = -Math.abs(f);
  return rays(S, f, u, false, f > 0 ? tr('凸透镜', 'Converging lens') : tr('凹透镜', 'Diverging lens'));
});
def('mirror concavemirror convexmirror 面镜 凹面镜 凸面镜 球面镜', (d, o, S, key) => {
  const s = of(d, o), v = Array.isArray(d) ? nums(d) : [];
  let f = v[0] ?? num(opt(s, 'f', 'focal')) ?? (num(opt(s, 'R', 'r')) || 0) / 2,
    u = v[1] ?? num(opt(s, 'u', 'object', 'distance'));
  if (!f || !(u > 0)) return false;
  if (/convex|凸/i.test(`${key} ${str(opt(s, 'mode', 'shape') ?? '')}`)) f = -Math.abs(f);
  return rays(S, f, u, true, f > 0 ? tr('凹面镜', 'Concave mirror') : tr('凸面镜', 'Convex mirror'));
});
def('refract refraction snell reflection totalreflection 折射 反射 全反射 斯涅尔', (d, o, S) => {
  const MAT = { 空气: 1, air: 1, 水: 1.33, water: 1.33, 玻璃: 1.5, glass: 1.5, 钻石: 2.42, diamond: 2.42, 冰: 1.31 },
    s = of(d, o), raw = Array.isArray(d) ? d : isObj(d) ? [opt(d, 'n1', 'from'), opt(d, 'n2', 'to')] : list(d),
    ns = raw.slice(0, 2).map(q => MAT[str(q).toLowerCase()] ?? num(q)),
    names = raw.slice(0, 2).map(q => (isNum(num(q)) ? '' : str(q))),
    a = num(opt(s, 'angle', 'theta', 'i')) ?? num(raw[2]) ?? 45;
  if (ns.length < 2 || !ns.every(q => q > 0) || a < 0 || a >= 90) return false;
  const [n1, n2_] = ns, q = n1 * Math.sin(rad(a)) / n2_, W = 150, H = 112, t = rad(a), L = 118,
    b = q <= 1 ? Math.asin(q) : null;
  S.rect(-W, 0, 2 * W, H, { f: TONES.info.soft });
  S.rect(-W, -H, 2 * W, H, { f: C.sheet, s: C.rule, w: 1 });
  S.path(`M${-W} 0H${W}`, { s: TONES.info.line, w: 2 });
  S.path(`M0 ${-H}V${H}`, { s: C.ink3, w: 1.2, d: '5 4' });
  S.line([[-L * Math.sin(t), -L * Math.cos(t)], [0, 0]], { s: TONES.accent.line, w: 2.6 });
  S.path(
    S.head([-L * Math.sin(t), -L * Math.cos(t)], [-L * 0.48 * Math.sin(t), -L * 0.48 * Math.cos(t)], 10),
    { f: TONES.accent.line }
  );
  angleMark(S, 0, 0, -Math.PI / 2, -Math.PI / 2 - t, 34, {
    text: a ? `${fmt(a)}°` : '', b: 700, c: TONES.accent.text, right: false
  });
  S.line([[0, 0], [L * Math.sin(t), -L * Math.cos(t)]], {
    s: TONES.accent.line, w: b === null ? 2.6 : 1.4, e: 9, o: b === null ? 1 : 0.55
  });
  if (b !== null) {
    S.line([[0, 0], [L * Math.sin(b), L * Math.cos(b)]], { s: TONES.teal.line, w: 2.6, e: 10 });
    angleMark(S, 0, 0, Math.PI / 2, Math.PI / 2 - b, 40, {
      text: a ? `${fmt(b * 180 / Math.PI, 1)}°` : '', b: 700, c: TONES.teal.text, right: false
    });
  }
  S.text(-W + 10, -H + 15, `${names[0] || tr('介质 1', 'Medium 1')}  n = ${fmt(n1)}`, { a: 'l', z: 12.5, b: 600 });
  S.text(-W + 10, H - 14, `${names[1] || tr('介质 2', 'Medium 2')}  n = ${fmt(n2_)}`, { a: 'l', z: 12.5, b: 600 });
  const crit = n1 > n2_ ? Math.asin(n2_ / n1) * 180 / Math.PI : null;
  facts(S, [
    [
      'n₁ sin θ₁ = n₂ sin θ₂',
      b === null ? tr('无解：全反射', 'no solution: total reflection')
        : `${fmt(n1)} × ${fmt(Math.sin(t))} = ${fmt(n2_)} × ${fmt(Math.sin(b))}`
    ],
    crit && [tr('临界角', 'Critical angle'), `${fmt(crit, 1)}°`]
  ]);
  return true;
});

/* --------------------------------------------- electricity and quantum */
/** 3000 Ω → "3 kΩ", 0.004 A → "4 mA". */
const eng = (v, unit, gap = ' ') => {
  const a = Math.abs(v),
    [k, p] = a >= 1e6 ? [1e6, 'M']
      : a >= 1e4 || (a >= 1e3 && a % 100 === 0) ? [1e3, 'k']
      : !a || a >= 0.05 ? [1, '']
      : a >= 5e-5 ? [1e-3, 'm']
      : [1e-6, 'μ'];
  return `${n2(v / k)}${gap}${p}${unit}`;
};
/** "12V, 2 + (3 || 6)" → battery and resistor network. */
function parseCircuit(raw) {
  const text = raw.replace(/([\d.]+)\s*(m|k|K|M)(?=\s*(?:V|伏|Ω|欧|ohms?\b|[-+|)∥,\s]|$))/g, (_, n, p) => String(
    Number((n * { m: 1e-3, k: 1e3, K: 1e3, M: 1e6 }[p]).toPrecision(12))
  ));
  const m = /([\d.]+)\s*(?:V|伏)/i.exec(text),
    body = text.replace(/([\d.]+)\s*(?:V|伏)特?\s*[,，;；:]?/i, '')
      .replace(/Ω|欧姆?|ohms?/gi, '')
      .replace(/并联?|∥|\/\/|\|\|/g, '|')
      .replace(/串联?|(?<=[\d)])\s*-+\s*(?=[\w(])/g, '+'),
    t = body.match(/[A-Za-z]\w*\s*=\s*[\d.]+|\d+\.?\d*|[()+|]/g) || [];
  let i = 0, n = 0;
  const atom = () => {
      const q = t[i++];
      if (q === '(') { const e = ser(); i++; return e; }
      if (q === undefined || /[)+|]/.test(q)) throw 0;
      const [k, v] = q.includes('=') ? q.split('=') : ['', q];
      n++;
      return { R: Number(v), k: k.trim() || `R${sub(n)}` };
    },
    par = () => {
      const a = [atom()];
      while (t[i] === '|') { i++; a.push(atom()); }
      return a.length > 1 ? { par: a } : a[0];
    },
    ser = () => {
      const a = [par()];
      while (t[i] === '+') { i++; a.push(par()); }
      return a.length > 1 ? { ser: a.flatMap(q => q.ser || [q]) } : a[0];
    };
  const net = ser();
  if (i < t.length) throw 0;
  return { V: m ? Number(m[1]) : null, net };
}
def(
  'circuit series parallel seriescircuit parallelcircuit dccircuit resistors 电路 电路图 串并联 串联 并联',
  (d, o, S, key) => {
    const net = (x, glue = '+') => (Array.isArray(x) ? `(${x.map(q => net(q)).join(glue)})`
        : isObj(x)
        ? (x.series ? net(x.series)
            : x.parallel ? net(x.parallel, '|')
            : String(opt(x, 'R', 'ohms', 'value', 'resistance') ?? ''))
        : String(x)),
      joint = /parallel|并/i.test(`${key} ${str(opt(isObj(d) ? d : o, 'connection', 'mode', 'type', '连接') ?? '')}`)
          && !/串/.test(key)
        ? '|'
        : '+',
      volts = isObj(d) ? si(opt(d, 'V', 'v', 'voltage', 'battery', 'emf', 'source', '电压')) : null;
    let c;
    const src = isObj(d)
      ? `${volts ? `${volts}V,` : ''}${opt(d, 'series', 'parallel') ? net(d) : net(opt(d, 'resistors', 'net', 'circuit', 'R', 'load', 'resistance', '电阻') ?? '', joint)}`
      : Array.isArray(d) ? net(d, joint)
      : str(d, 200);
    try { c = parseCircuit(src); } catch { return false; }
    const V = c.V ?? si(opt(o, 'V', 'voltage')) ?? 0;
    const eq = e => (e.Q = e.ser ? sum(e.ser.map(eq)) : e.par ? 1 / sum(e.par.map(q => 1 / eq(q))) : e.R),
      size = e => {
        if (e.ser) {
          e.ser.forEach(size);
          e.w = sum(e.ser.map(q => q.w));
          e.up = Math.max(...e.ser.map(q => q.up));
          e.dn = Math.max(...e.ser.map(q => q.dn));
        } else if (e.par) {
          e.par.forEach(size);
          e.w = Math.max(...e.par.map(q => q.w)) + 34;
          e.off = [];
          let y = 0;
          e.par.forEach((q, i) => { y += i ? e.par[i - 1].dn + q.up + 10 : 0; e.off[i] = y; });
          const mid = y / 2;
          e.off = e.off.map(q => q - mid);
          e.up = -e.off[0] + e.par[0].up;
          e.dn = e.off.at(-1) + e.par.at(-1).dn;
        } else {
          e.w = 92;
          e.up = 24;
          e.dn = 26;
        }
        return e;
      };
    if (!(eq(c.net) > 0)) return false;
    size(c.net);
    if (c.net.w > 560) return false;
    const I = V / c.net.Q, wire = (...p) => S.line(p, { s: C.ink2, w: 1.7 }), rows = [];
    const draw = (e, x, y, i) => {
      if (e.ser) { let px = x; e.ser.forEach(q => { draw(q, px, y, i); px += q.w; }); return; }
      if (e.par) {
        const u = i * e.Q, a = x + 8, b = x + e.w - 8;
        wire([x, y], [a, y]);
        wire([b, y], [x + e.w, y]);
        wire([a, y + e.off[0]], [a, y + e.off.at(-1)]);
        wire([b, y + e.off[0]], [b, y + e.off.at(-1)]);
        S.dot(a, y, { r: 3 });
        S.dot(b, y, { r: 3 });
        e.par.forEach((q, k) => {
          const yy = y + e.off[k], pad = (b - a - q.w) / 2;
          wire([a, yy], [a + pad, yy]);
          wire([b - pad, yy], [b, yy]);
          draw(q, a + pad, yy, V ? u / q.Q : 0);
        });
        return;
      }
      const cx = x + e.w / 2;
      wire([x, y], [cx - 21, y]);
      wire([cx + 21, y], [x + e.w, y]);
      const t = toneAt(rows.length);
      S.rect(cx - 21, y - 9, 42, 18, { f: t.soft, s: t.line, w: 1.8, r: 2 });
      S.text(cx, y, eng(e.R, 'Ω', ''), { z: 12, b: 700, f: t.text });
      S.text(cx, y - 18, e.k, { z: 12, b: 600 });
      if (V) S.text(cx, y + 19, `${eng(i, 'A', '')} · ${eng(i * e.R, 'V', '')}`, { z: 11.5, f: C.ink2 });
      rows.push(e);
    };
    const W = Math.max(c.net.w, 150), y0 = 0, pad = (W - c.net.w) / 2, by = c.net.dn + 46;
    wire([-26, by], [-26, y0], [pad, y0]);
    wire([pad + c.net.w, y0], [W + 26, y0], [W + 26, by]);
    draw(c.net, pad, y0, I);
    const bx = W / 2;
    wire([-26, by], [bx - 5, by]);
    wire([bx + 5, by], [W + 26, by]);
    S.path(`M${P(bx - 5, by - 14)}v28`, { s: C.head, w: 2 });
    S.path(`M${P(bx + 5, by - 8)}v16`, { s: C.head, w: 4 });
    S.text(bx - 14, by - 13, '+', { b: 700 });
    if (V) {
      S.text(bx, by + 24, `${fmt(V)} V`, { b: 700 });
      S.path(S.head([-26, by], [-26, (by + y0) / 2 - 5], 10), { f: TONES.accent.line });
      S.text(-36, (by + y0) / 2, `I = ${eng(I, 'A')}`, { a: 'r', b: 700, f: TONES.accent.text });
    }
    facts(S, [
      [tr('总电阻', 'Total resistance'), eng(c.net.Q, 'Ω')],
      V && [tr('总电流', 'Current'), `${fmt(V)} ÷ ${n2(c.net.Q)} = ${eng(I, 'A')}`],
      V && [tr('总功率', 'Power'), eng(V * I, 'W')]
    ]);
    return true;
  }
);
def('field efield electricfield fieldlines charges 电场 电场线 电荷', (d, o, S) => {
  const q = (Array.isArray(d) ? d : str(d, 40).split(/\s+/)).map((e, i, all) => {
    if (Array.isArray(e)) {
      const v = str(e[0]), c = /^\+$|正/.test(v) ? 1 : /^[-−]$|负/.test(v) ? -1 : num(e[0]);
      return { c, x: num(e[1]) ?? i, y: num(e[2]) ?? 0 };
    }
    const c = /^\+$|正/.test(str(e)) ? 1 : /^[-−]$|负/.test(str(e)) ? -1 : num(e);
    return { c, x: (i - (all.length - 1) / 2) * 2, y: 0 };
  })
    .filter(sure(e => e.c && isNum(e.x)));
  if (!q.length || q.length > 5) return false;
  const span = Math.max(2, ...q.flatMap(a => q.map(b => Math.hypot(a.x - b.x, a.y - b.y)))), k = 130 / span,
    C0 = [sum(q.map(e => e.x)) / q.length, sum(q.map(e => e.y)) / q.length];
  q.forEach(e => { e.X = (e.x - C0[0]) * k; e.Y = -(e.y - C0[1]) * k; });
  const W = 200, H = 135,
    E = (x, y) => {
      let a = 0, b = 0;
      for (const e of q) {
        const dx = x - e.X, dy = y - e.Y, r = Math.hypot(dx, dy) ** 3 || 1;
        a += e.c * dx / r;
        b += e.c * dy / r;
      }
      return [a, b];
    },
    top = Math.max(...q.map(e => Math.abs(e.c))), plus = q.some(e => e.c > 0), heads = [];
  let path = '';
  for (const e of q.filter(z => (plus ? z.c > 0 : true))) {
    const n = Math.max(6, Math.round(16 * Math.abs(e.c) / top)), s = plus ? 1 : -1;
    range(n, i => {
      const a = (i + 0.5) / n * 2 * Math.PI;
      let x = e.X + 12 * Math.cos(a), y = e.Y + 12 * Math.sin(a);
      const p = [[x, y]];
      for (let j = 0; j < 260; j++) {
        const [u, v] = E(x, y), m = Math.hypot(u, v) || 1, u2 = E(x + s * u / m * 2, y + s * v / m * 2),
          m2 = Math.hypot(...u2) || 1;
        x += s * u2[0] / m2 * 4;
        y += s * u2[1] / m2 * 4;
        p.push([x, y]);
        if (Math.abs(x) > W || Math.abs(y) > H
            || q.some(z => z !== e && z.c * s < 0 && Math.hypot(x - z.X, y - z.Y) < 11))
          break;
      }
      const cut = p.filter((_, j) => j % 5 === 0 || j === p.length - 1);
      path += `M${cut.map(z => P(...z)).join('L')}`;
      const j = Math.min(p.length - 2, 11);
      if (j > 0) heads.push(S.head(s > 0 ? p[j - 1] : p[j + 1], p[j], 7));
    });
  }
  S.path(path, { s: TONES.info.line, w: 1.4 }, [-W, -H, W, H]);
  S.path(heads.join(''), { f: TONES.info.line });
  q.forEach(e => {
    const t = e.c > 0 ? TONES.accent : TONES.teal, r = 11 + 4 * Math.abs(e.c) / top;
    S.circle(e.X, e.Y, r, { f: t.soft, s: t.line, w: 2 });
    S.text(
      e.X, e.Y, e.c > 0 ? (Math.abs(e.c) === 1 ? '+' : `+${fmt(e.c)}`) : Math.abs(e.c) === 1 ? '−' : fmt(e.c),
      { b: 700, z: 15, f: t.text }
    );
  });
  facts(S, [[tr('线越密', 'Denser lines'), tr('电场越强；从正电荷出发，到负电荷结束', 'mean a stronger field; they run from + to −')]]);
  return true;
});
def('levels energylevels energylevel 能级 能级图 能级跃迁', (d, o, S) => {
  if (/^(h|hydrogen|氢|氢原子)$/i.test(str(d)))
    d = Object.fromEntries(range(5, i => [`n=${i + 1}`, fmt(-13.6 / (i + 1) ** 2, 2).replace('−', '-')]));
  const s = of(d, o),
    lv = (isObj(d) ? pairs(Object.fromEntries(Object.entries(d).filter(([, v]) => isNum(num(v))))) : pairs(d)).map(
      (q, i) => (q.length > 1 && isNum(num(q[1])) ? { k: str(q[0]) || `n=${i + 1}`, E: num(q[1]) }
        : { k: `n=${i + 1}`, E: num(q[0]) ?? num(q[1]) })
    )
      .filter(sure(q => isNum(q.E)))
      .sort((a, b) => a.E - b.E)
      .filter(atMost(10));
  if (lv.length < 2) return false;
  const lo = lv[0].E, hi = lv.at(-1).E, H = 230;
  let last = Infinity;
  lv.forEach(q => {
    q.y = -(q.E - lo) / (hi - lo || 1) * H;
    if (last - q.y < 19 && last !== Infinity) q.y = last - 19;
    last = q.y;
  });
  const jumps = list(opt(s, 'jumps', 'jump', 'transitions', 'emit', '跃迁') ?? []).map(q => (Array.isArray(q) ? q
      : String(q).split(/\s*(?:->|→|,)\s*/))),
    at = k =>
      lv.find(q => q.k === str(k)) || lv.find(q => q.k.replace(/^n\s*=\s*/, '') === String(k)) || lv[Number(k) - 1],
    W = Math.max(170, jumps.length * 58 + 50), unit = str(s.unit) || 'eV';
  lv.forEach((q, i) => {
    S.path(`M0 ${P(q.y)}H${W}`, { s: i ? TONES.info.line : C.head, w: i ? 1.8 : 2.6 }, [0, q.y, W, q.y]);
    S.text(-10, q.y, q.k, { a: 'r', b: 700 });
    S.text(W + 10, q.y, `${fmt(q.E)} ${unit}`, { a: 'l', z: 12.5, f: C.ink2 });
  });
  const out = [];
  jumps.filter(atMost(10)).forEach((j, i) => {
    const [a, b] = [at(j[0]), at(j[1])];
    if (!a || !b) return;
    const x = 40 + i * 58, t = toneAt(i + 1), dE = Math.abs(a.E - b.E);
    S.line([[x, a.y], [x, b.y + (b.y > a.y ? -2 : 2)]], { s: t.line, w: 2.3, e: 10 });
    S.text(x + 7, (a.y + b.y) / 2, fmt(dE, 2), { a: 'l', z: 12, b: 600, f: t.text, h: 1 });
    if (unit === 'eV') out.push([`${a.k} → ${b.k}`, `λ = ${fmt(1239.84 / dE, 1)} nm`]);
  });
  facts(S, out);
  return true;
});
def('decay halflife exponentialdecay 半衰期 衰变 指数衰减', (d, o, S) => {
  const s = of(d, o), T = num(isObj(d) ? opt(d, 'halflife', 'half', 'T', 't') : first(d)),
    N0 = num(opt(s, 'N0', 'start', 'amount')) || (Array.isArray(d) ? num(d[1]) : 0) || 100, unit = str(s.unit);
  if (!(T > 0)) return false;
  const n = 5,
    fr = frame(S, {
      x: [0, n * T], y: [0, N0 * 1.08], w: 380, h: 220, xl: `t${unit ? `/${unit}` : ''}`,
      xt: range(n, i => [(i + 1) * T, fmt((i + 1) * T)]), yt: range(5, i => N0 * i / 4)
    });
  drawCurve(S, fr, x => N0 * 2 ** (-x / T), { s: TONES.info.line, w: 2.6 });
  range(4, i => {
    const t = (i + 1) * T, y = N0 / 2 ** (i + 1);
    S.path(`M${P(fr.X(t), fr.Y(0))}V${P(fr.Y(y))}H${P(fr.X(0))}`, { s: C.ink3, w: 1.1, d: '4 3' });
    S.dot(fr.X(t), fr.Y(y), { f: TONES.accent.line });
    S.text(fr.X(t) + 8, fr.Y(y) - 10, `${fmt(y, 2)}`, { a: 'l', b: 600, f: TONES.accent.text, h: 1 });
  });
  facts(S, [
    [tr('半衰期', 'Half-life'), `${fmt(T)}${unit ? ` ${unit}` : ''}`],
    [tr('每过一个半衰期', 'Every half-life'), tr('剩下的再减半', 'halves what is left')],
    [tr('衰变常数', 'Decay constant'), `ln2 / T = ${fmt(Number((Math.LN2 / T).toPrecision(3)), 6)}`]
  ]);
  return true;
});
def('thermometer temperature 温度计 温度', (d, o, S) => {
  const raw = str(first(d)), v = num(raw);
  if (!isNum(v)) return false;
  const F = /f/i.test(raw) || /f/i.test(str(o.unit)), c = F ? (v - 32) * 5 / 9 : /k/i.test(raw) ? v - 273.15 : v,
    lo = Math.min(-20, Math.floor(c / 20) * 20), hi = Math.max(110, Math.ceil(c / 20) * 20), H = 250,
    Y = t => H - (t - lo) / (hi - lo) * H;
  S.rect(-11, -14, 22, H + 24, { f: C.sheet, s: C.ink3, w: 1.6, r: 11 });
  S.circle(0, H + 22, 19, { f: TONES.danger.line, s: C.ink3, w: 1.6 });
  S.rect(-5, Y(c), 10, H + 22 - Y(c), { f: TONES.danger.line, r: 4 });
  const step = hi - lo > 200 ? 50 : 20, out = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) {
    const y = Y(t);
    out.push(`M12 ${P(y)}h7M-12 ${P(y)}h-7`);
    S.text(24, y, fmt(t), { a: 'l', z: 11.5, f: C.ink2 });
    S.text(-24, y, fmt(t * 9 / 5 + 32), { a: 'r', z: 11.5, f: C.ink2 });
  }
  S.path(out.join(''), { s: C.ink3, w: 1.1 });
  S.text(27, -30, '°C', { b: 700, a: 'l' });
  S.text(-27, -30, '°F', { b: 700, a: 'r' });
  [[0, tr('水结冰', 'water freezes')], [37, tr('体温', 'body heat')], [100, tr('水沸腾', 'water boils')]].forEach(
    ([t, n]) => {
      S.path(`M54 ${P(Y(t))}h12`, { s: TONES.info.line, w: 1.4 });
      S.text(70, Y(t), n, { a: 'l', z: 12, f: TONES.info.text });
    }
  );
  facts(S, [`${fmt(c, 1)} °C = ${fmt(c * 9 / 5 + 32, 1)} °F = ${fmt(c + 273.15, 1)} K`]);
  return true;
});
