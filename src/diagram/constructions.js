/** Cut, move and measure. All marks use the same geometric scale within a plate. */
import { C, P, TONES, dial, facts, fmt, isNum, isObj, measureTextWidth, num, rad, range, sum, toneAt, tr, vertices } from './core.js';
import { exact } from './math.js';
import { thin } from './plane.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const { accent: A, info: I, teal: T, violet: V, warn: W } = TONES;
const pi = Math.PI, tau = pi * 2;
const pt = (x, y, radius, angle) => [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
const line = (S, p, q, t = I, width = 2, d = false) => S.line([p, q], { s: t.line, w: width, d });
const stroke = (t, w = 1.6) => ({ s: t.line, w, f: t.soft });
const positive = v => isNum(v) && v > 0 && v <= 1e5;
const value = (v, fallback) => v === true ? fallback : num(v);
const piTimes = v => `${v === 1 ? '' : fmt(v)}π`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function dimension(S, a, b, y, label, t = I) {
  S.path(`M${P(a, y)}H${P(b)}M${P(a, y - 4)}v8M${P(b, y - 4)}v8`, { s: t.line, w: 1.3 }, [a, y - 4, b, y + 4]);
  S.text((a + b) / 2, y + 16, label, { b: 650, f: t.text });
}
function sector(S, cx, cy, r, from, to, q) {
  const a = pt(cx, cy, r, from), b = pt(cx, cy, r, to);
  S.path(`M${P(cx, cy)}L${P(...a)}A${P(r, r)} 0 ${to - from > pi ? 1 : 0} 1 ${P(...b)}Z`, q);
}

def('circlearea rearrangecircle 圆面积 圆的面积 割圆拼接', (d, o, S) => {
  const r = value(isObj(d) ? d.r ?? d.radius : d, 1), n = num(o.n ?? d?.n ?? o.sectors ?? 16);
  if (!positive(r) || !Number.isInteger(n) || n < 6 || n > 48 || n % 2) return false;
  const R = 69, a = pi / n, q = R * Math.sin(a), H = R * Math.cos(a), x0 = 124, width = (n + 1) * q;
  const tones = [I, T];
  S.grow(-R, -R, x0 + width, R);
  for (let j = 0; j < n; j++) {
    const t = tones[j % 2], top = j % 2 === 1, side = top ? -1 : 1;
    sector(S, 0, 0, R, j * a * 2 - pi / 2, (j + 1) * a * 2 - pi / 2, { f: t.line, s: C.sheet, w: 1.1, o: top ? 0.86 : 1 });
    const x = x0 + j * q, y = side * H / 2;
    S.path(`M${P(x + q, -y)}L${P(x, y)}A${R} ${R} 0 0 ${top ? 1 : 0} ${P(x + q * 2, y)}Z`,
      { f: t.line, s: C.sheet, w: 1.1, o: top ? 0.86 : 1 });
  }
  S.line([[81, 0], [111, 0]], { s: C.ink2, e: 8, w: 1.8 });
  S.line([[0, 0], [0, -R]], { s: C.sheet, w: 2.8 });
  S.dot(0, 0, { f: C.sheet, r: 3 });
  S.text(0, -R - 17, `r = ${fmt(r)}`, { b: 700, z: 15, f: I.text });
  S.text(0, 90, tr(`等分成 ${n} 份`, `${n} equal sectors`), { b: 600, f: C.ink2 });
  dimension(S, x0, x0 + n * q, H / 2 + 16, '≈ πr');
  S.path(`M${P(x0 + width + 8, -H / 2)}h6v${P(H)}h-6`, { s: A.line, w: 1.6 });
  S.text(x0 + width + 22, 0, '≈ r', { a: 'l', f: A.text, b: 650 });
  S.text(x0 + width / 2, -64, tr('弧边各占周长的一半', 'Half the circumference on each side'), { f: I.text, b: 600 });
  S.text((x0 + width - R) / 2, 126, `πr × r = πr² = ${piTimes(r * r)}`, { b: 700, z: 18 });
  facts(S, [tr('分得越细，拼出的图形越接近长方形。', 'Finer cuts bring the shape closer to a rectangle.')]);
  return true;
});

def('circumference unroll 圆周长 滚一圈', (d, o, S) => {
  const r = value(d, 1);
  if (!positive(r)) return false;
  const R = 56, length = R * tau;
  S.grow(-R, -2 * R, length + R, 0);
  S.path(`M${-R} 0H${P(length + R)}`, { s: C.ink3, w: 1.4 });
  for (const i of [0, 1, 2, 3, 4]) {
    const angle = i * pi / 2, x = R * angle, end = pt(x, -R, R, pi / 2 + angle);
    S.circle(x, -R, R, { s: i % 4 ? C.rule2 : I.line, f: i % 4 ? 'none' : I.soft, d: i % 4 ? '4 5' : false, w: 1.5 });
    line(S, [x, -R], end, A, 1.9);
    S.dot(x, -R, { r: 2.6, f: C.head });
    S.dot(...end, { f: A.line, r: 4.6 });
  }
  range(4, i => S.path(`M${P(i * length / 4, 0)}h${P(length / 4)}`, { s: i % 2 ? T.line : I.line, w: 4 }));
  dimension(S, 0, length, 17, `2πr = ${piTimes(r * 2)} ≈ ${fmt(tau * r)}`);
  S.text(length / 2, -136, tr('同一个点再次触地，圆恰好滚了一圈', 'One full turn between contacts of the same point'), { b: 650 });
  S.probe(tr('滚过的路程', 'Distance rolled'), range(49, i => {
    const a = tau * i / 48, x = a * R;
    return [...pt(x, -R, R, pi / 2 + a), `${fmt(i * 7.5)}°  ·  s = ${fmt(a * r)}`, x, -R];
  }));
  return true;
});

def('cycloid 摆线 旋轮线', (d, o, S) => {
  const r = value(d, 1);
  if (!positive(r)) return false;
  const R = 59, pos = a => [R * (a - Math.sin(a)), -R * (1 - Math.cos(a))], L = R * tau;
  S.path(`M-8 0H${P(L + 8)}`, { s: C.ink3 });
  for (const i of [0, 1, 2]) {
    const a = pi * (i + 1) / 2, x = R * a;
    S.circle(x, -R, R, { ...stroke(i === 1 ? I : T), o: i === 1 ? 0.9 : 0.4 });
    line(S, [x, -R], pos(a), i === 1 ? I : T, 1.5, true);
    S.dot(x, -R, { f: C.ink2, r: 3 });
  }
  S.line(thin(range(141, i => pos(tau * i / 140))), { s: A.line, w: 3 });
  for (let i = 0; i <= 4; i++) S.dot(...pos(pi * i / 2), { f: A.line });
  dimension(S, 0, L, 16, `2πr ≈ ${fmt(r * tau)}`);
  S.text(L / 2, -2 * R - 18, `2r = ${fmt(2 * r)}`, { f: A.text, b: 650 });
  S.probe(tr('轮缘上的点', 'On the rim'), range(49, i => {
    const a = tau * i / 48, [x, y] = pos(a);
    return [x, y, `${fmt(i * 7.5)}° · (${fmt(r * x / R)}, ${fmt(-y * r / R)})`, R * a, -R];
  }), 24);
  return true;
});

def('sinecircle sineprojection 圆与正弦 正弦投影 单位圆展开', (d, o, S) => {
  const deg = value(d, 45);
  if (!isNum(deg) || deg < 0 || deg > 360) return false;
  const R = 64, start = R + 39, W = 291, X = a => start + W * a / tau, Y = a => -R * Math.sin(a);
  dial(S, R);
  S.path(`M-78 0H${start + W + 14}M0 -76V76M${start} -76V76`, { s: C.ink3, w: 1.2 }, [-78, -76, start + W + 14, 76]);
  for (let i = 0; i <= 4; i++) {
    const a = i * pi / 2;
    S.path(`M${P(X(a), -R)}v${2 * R}`, { s: C.rule2, w: 1, d: '3 5', l: 'back' });
    S.text(X(a), R + 18, ['0', 'π/2', 'π', '3π/2', '2π'][i], { f: C.ink2, z: 12 });
  }
  const a = rad(deg), cx = R * Math.cos(a), y = Y(a), x = X(a);
  // Keep the crest and trough distinct even before the slider is used.
  for (const half of [0, 1]) {
    const wave = thin(range(61, i => (i / 60 + half) * pi).map(u => [X(u), Y(u)])), t = half ? T : I;
    S.path(vertices(wave) + 'Z', { f: t.line, o: 0.14, l: 'back' });
    S.line(wave, { s: t.line, w: 2.9 });
  }
  S.tag('data-vref="original"', () => {
    line(S, [0, 0], [cx, y], I, 2.3);
    S.path(`M${P(cx, 0)}V${P(y)}M${P(x, 0)}V${P(y)}`, { s: A.line, w: 3 });
    S.line([[cx, y], [x, y]], { s: A.line, w: 1.7, d: '5 4' });
    for (const u of [x, cx]) S.dot(u, y, { f: A.line, r: 5.4 });
  });
  const read = q => [`θ = ${fmt(q)}°`, `sin θ = ${exact(Math.sin(rad(q)))}`];
  const initial = read(deg);
  S.tag('data-vread="0"', () => S.text(0, -92, initial[0], { b: 650, f: I.text }));
  S.tag('data-vread="1"', () => S.text(start + W / 2, -92, initial[1], { b: 700, f: A.text, z: 15 }));
  facts(S, [tr('圆上点的纵坐标，就是曲线在同一角度的高度。', 'Both points have the same height at the same angle.')]);
  const angles = range(73, i => i * 5);
  if (!angles.includes(deg)) { angles.push(deg); angles.sort((a, b) => a - b); }
  S.probe(tr('角度', 'Angle'), angles.map(q => {
    const v = rad(q);
    return [X(v), Y(v), read(q), R * Math.cos(v), Y(v)];
  }), angles.indexOf(deg), 'degrees', 'projection');
  return true;
});

def('completesquare completingthesquare 配方法 配方 补成正方形', (d, o, S) => {
  // Positive lengths: (x + b)² is exactly the union of these four pieces.
  const [x, b] = Array.isArray(d) ? d.map(num) : [num(d?.x), num(d?.b)];
  if (!positive(x) || !positive(b) || x / b > 8 || b / x > 5) return false;
  const size = 188, u = size * x / (x + b), v = size - u;
  function parts(at, full) {
    const tile = (px, py, w, h, name, t, missing = false) => {
      S.rect(at + px, py, w, h, missing ? { s: t.line, d: '4 4' } : stroke(t));
      S.text(at + px + w / 2, py + h / 2, name, { f: t.text, b: 700, z: 15, t: w < 34 && h > 50 ? -90 : 0 });
    };
    tile(0, 0, u, u, 'x²', I);
    tile(0, u, u, v, 'bx', T);
    tile(u, 0, v, u, 'bx', T);
    tile(u, u, v, v, full ? 'b²' : '?', A, !full);
    S.text(at + u / 2, -14, `x = ${fmt(x)}`, { f: I.text, b: 600 });
    S.text(at + u + v / 2, -14, 'b', { f: T.text, b: 600 });
    S.text(at + size / 2, size + 23, full ? `(x + b)² = ${fmt((x + b) ** 2)}` : `x² + 2bx = ${fmt(x * x + 2 * b * x)}`, { z: 15, b: 650 });
  }
  parts(0, false);
  const gap = Math.max(76, measureTextWidth(`+${fmt(b * b)}`) + 20);
  S.line([[size + 12, size / 2], [size + gap - 12, size / 2]], { e: 9, s: A.line, w: 2 });
  S.text(size + gap / 2, size / 2 - 17, `+${fmt(b * b)}`, { f: A.text, b: 700 });
  parts(size + gap, true);
  facts(S, [[tr('缺的一角', 'Missing corner'), `b² = ${fmt(b)} × ${fmt(b)} = ${fmt(b * b)}`]]);
  return true;
});

// Cartesian input is fitted with ONE scale factor and a flipped vertical axis.
function planePoints(d, min, max) {
  if (!Array.isArray(d) || d.length < min || d.length > max ||
      d.some(p => !Array.isArray(p) || p.length !== 2 || p.some(q => !isNum(q) || Math.abs(q) > 1e5))) return null;
  const xs = d.map(p => p[0]), ys = d.map(p => p[1]);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.max(...ys), bottom = Math.min(...ys);
  const scale = Math.min(332 / (right - left), 190 / (top - bottom));
  if (!isNum(scale)) return null;
  return d.map(([x, y]) => [190 + (x - (left + right) / 2) * scale, 122 - (y - (top + bottom) / 2) * scale]);
}
def('bezier beziercurve 贝塞尔 贝塞尔曲线 贝兹曲线', (d, o, S) => {
  const controls = planePoints(d, 3, 4), t = num(o.t ?? 0.5);
  if (!controls || !isNum(t) || t < 0 || t > 1) return false;
  const at = (ps, u, draw) => {
    let v = ps;
    while (v.length > 1) {
      const next = v.slice(1).map((p, i) => mix(v[i], p, u));
      if (draw && next.length > 1) {
        const tone = next.length === 2 ? T : V;
        S.line(next, { s: tone.line, w: 1.8 });
        for (const p of next) S.dot(...p, { f: tone.line, r: 3.5 });
      }
      v = next;
    }
    return v[0];
  };
  const fig = u => at(controls, u, false);
  S.line(controls, { s: C.ink3, d: '5 4', w: 1.3 });
  controls.forEach(([x, y], i) => {
    const endpoint = i === 0 || i === controls.length - 1;
    if (endpoint) S.dot(x, y, { f: I.line, r: 5 });
    else S.rect(x - 4.5, y - 4.5, 9, 9, { f: C.sheet, s: C.ink2, w: 1.7 });
    S.label(x, y, ['P₀', 'P₁', 'P₂', 'P₃'][i], { f: endpoint ? I.text : C.ink2, b: 650, p: y > 122 ? 's' : 'n' });
  });
  const p = at(controls, t, true), [x, y] = at(d, t, false);
  const curve = controls.length === 3 ? 'Q' : 'C';
  S.path(`M${P(...controls[0])}${curve}${controls.slice(1).map(q => P(...q)).join(' ')}`, { s: I.line, w: 3 });
  S.lines.push([range(31, i => fig(i / 30)), 1]);
  S.dot(...p, { f: A.line, r: 6 });
  S.label(...p, `t = ${fmt(t)}`, { f: A.text, b: 700, g: 12 });
  facts(S, [[tr('曲线上的点', 'Point on the curve'), `(${fmt(x)}, ${fmt(y)})`],
    tr('每层线段都按同一比例取点。', 'Use the same fraction along every segment.')]);
  const ts = range(41, i => i / 40);
  if (!ts.includes(t)) { ts.push(t); ts.sort((a, b) => a - b); }
  S.probe(tr('沿曲线走', 'On the curve'), ts.map(u => {
    const [a, b] = at(d, u, false);
    return [...fig(u), `t = ${fmt(u)}  ·  (${fmt(a)}, ${fmt(b)})`];
  }), ts.indexOf(t));
  return true;
});

// Each site keeps exactly the half-plane nearer to it for every other site.
def('voronoi thiessen nearestsite 泰森多边形 沃罗诺伊图 最近点分区', (d, o, S) => {
  const sites = planePoints(d, 2, 12);
  if (!sites || sites.some(([x, y], i) => sites.slice(0, i).some(([u, v]) => Math.hypot(x - u, y - v) < 25))) return false;
  const marks = o.labels ?? sites.map((_, i) => String.fromCharCode(65 + i));
  if (!Array.isArray(marks) || marks.length !== sites.length || marks.some(n => typeof n !== 'string' || !n.trim() || n.length > 14)) return false;
  sites.forEach(([x, y], i) => {
    let poly = [[0, 0], [380, 0], [380, 244], [0, 244]];
    sites.forEach(([u, v], j) => {
      if (j === i) return;
      const side = ([px, py]) => (2 * px - u - x) * (u - x) + (2 * py - v - y) * (v - y);
      const next = [];
      poly.forEach((a, k) => {
        const b = poly[(k + 1) % poly.length], A = side(a), B = side(b);
        if (A <= 0) next.push(a);
        if ((A <= 0) !== (B <= 0)) next.push(mix(a, b, A / (A - B)));
      });
      poly = next;
    });
    S.poly(poly, { f: toneAt(i).soft, s: C.ink3, w: 1.1 });
  });
  S.limit = [0, 0, 380, 244];
  sites.forEach(([x, y], i) => {
    S.dot(x, y, { f: toneAt(i).line, r: 5 });
    S.label(x, y, marks[i], { f: toneAt(i).text, b: 700 });
  });
  facts(S, [tr('分界线上的点到相邻两个站点一样远。', 'A point on a boundary is equally far from its two sites.')]);
  return true;
});

def('shoelace polygonarea 鞋带公式 坐标求面积', (d, o, S) => {
  const pts = planePoints(d, 3, 7);
  if (!pts || pts.some(([x, y], i) => pts.slice(0, i).some(([u, v]) => Math.hypot(x - u, y - v) < 20))) return false;
  const cross = ([x, y], [u, v], [a, b]) => (u - x) * (b - y) - (v - y) * (a - x);
  const n = pts.length;
  // The absolute signed area is the ordinary area only for a simple polygon.
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (!i && j === n - 1) continue;
    const a = d[i], b = d[i + 1], c = d[j], e = d[(j + 1) % n];
    if (cross(a, b, c) * cross(a, b, e) <= 0 && cross(c, e, a) * cross(c, e, b) <= 0) return false;
  }
  const a = sum(d.map(([x], i) => x * d[(i + 1) % n][1])), b = sum(d.map(([, y], i) => y * d[(i + 1) % n][0]));
  if (Math.abs(a - b) < 1e-8) return false;
  S.poly(pts, stroke(I, 2.3));
  pts.forEach(([x, y], i) => {
    S.dot(x, y, { f: I.line });
    S.label(x, y, `${'ABCDEFG'[i]} (${d[i].join(', ')})`, { b: 650, f: I.text, p: y > 122 ? 's' : 'n' });
  });
  S.flush();
  const x0 = S.box[2] + 46;
  if (d.flat().some(v => measureTextWidth(fmt(v), 13) > 30)) return false;
  for (let i = 0; i <= n; i++) {
    const y = i * 33, v = d[i % n];
    S.text(x0, y, 'ABCDEFG'[i % n], { b: 600, f: C.ink2 });
    S.text(x0 + 39, y, fmt(v[0]), { b: 650 });
    S.text(x0 + 115, y, fmt(v[1]), { b: 650 });
    if (i === n) continue;
    S.line([[x0 + 55, y + 4], [x0 + 99, y + 29]], { s: A.line, w: 1.7, e: 6 });
    S.line([[x0 + 99, y + 4], [x0 + 55, y + 29]], { s: T.line, w: 1.7, e: 6 });
  }
  const y = S.box[3] + 30, mid = (S.box[2] + S.box[0]) / 2;
  S.text(mid, y, [['S = | '], [`(${fmt(a)})`, { f: A.text }], [' − '], [`(${fmt(b)})`, { f: T.text }],
    [` | ÷ 2 = ${fmt(Math.abs(a - b) / 2)}`]], { z: 16, b: 650 });
  return true;
});

def('similarshadow shadowheight 测影 测高 影长 相似三角形测高', (d, o, S) => {
  if (!Array.isArray(d) || d.length !== 3) return false;
  const [h, shadow, target] = d.map(num);
  if (![h, shadow, target].every(positive)) return false;
  const height = h * target / shadow;
  const k = Math.min(336 / (shadow + target), 171 / Math.max(height, h));
  if (Math.min(height, target, shadow, h) * k < 16) return false;
  const unit = o.unit || '', mark = x => `${fmt(x)}${unit}`;
  const draw = (x, w, H, t) => {
    S.poly([[x, 0], [x + w, 0], [x, -H]], { f: t.soft });
    S.line([[x, -H], [x + w, 0]], { s: W.line, w: 1.8, d: '5 4' });
    S.line([[x, 0], [x, -H]], { s: t.line, w: 5 });
    S.path(`M${x + 3} -10h8v10`, { s: t.line, w: 1 });
    S.line([[x, 0], [x + w, 0]], { s: t.line, w: 2.4 });
    S.text(x - 10, -H / 2, mark(H / k), { a: 'r', b: 700, f: t.text });
    dimension(S, x, x + w, 12, mark(w / k), t);
  };
  const x2 = shadow * k + Math.max(72, measureTextWidth(mark(height)) + 22);
  S.path(`M-17 0H${P(x2 + target * k + 10)}`, { s: C.ink3, l: 'back' });
  draw(0, shadow * k, h * k, I);
  draw(x2, target * k, height * k, A);
  facts(S, [tr('同一时刻、水平地面', 'Same time, level ground'), [tr('高度', 'Height'), `${fmt(h)} × ${fmt(target)} ÷ ${fmt(shadow)} = ${mark(height)}`]]);
  return true;
});

def('inscribedpolygon polygonpi 割圆术 夹逼圆周率 内接正多边形', (d, o, S) => {
  const n = num(d);
  if (!Number.isInteger(n) || n < 3 || n > 96) return false;
  const R = 82, a = pi / n, start = -pi / 2;
  const low = n * Math.sin(a), high = n * Math.tan(a);
  const hull = range(n, i => pt(0, 0, R / Math.cos(a), start + (2 * i + 1) * a));
  S.poly(hull, stroke(A, 2));
  S.circle(0, 0, R, { s: C.head, f: C.sheet, w: 1.7 });
  S.poly(range(n, i => pt(0, 0, R, start + 2 * i * a)), stroke(I, 2));
  const x = S.box[2] + 54;
  S.text(x, -64, tr(`正 ${n} 边形`, `Regular ${n}-gon`), { a: 'l', b: 700, z: 16 });
  const stop = range(6, j => 3 * 2 ** j);
  stop.forEach((k, j) => {
    const b = pi / k, y = j * 23 - 31, on = n === k;
    S.text(x, y, k, { b: on ? 700 : 500, f: on ? C.head : C.ink2, a: 'r' });
    S.text(x + 16, y, [[fmt(k * Math.sin(b), 5), { f: I.text }], [' < π < '], [fmt(k * Math.tan(b), 5), { f: A.text }]],
      { b: on ? 700 : 500, a: 'l', m: 1 });
  });
  facts(S, [[tr('内接', 'Inside'), `n sin(π/n) ≈ ${fmt(low, 5)}`], [tr('外切', 'Outside'), `n tan(π/n) ≈ ${fmt(high, 5)}`]]);
  return true;
});
