/** Composition, optics and motion. The two frames always depict the same
 * subject. Only the variable the learner is comparing changes. */
import { C, P, TONES, facts, fmt, isNum, range, toneAt, tr } from './core.js';
import { thin } from './plane.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const { info: I, accent: A, teal: T, warn: W } = TONES;
const numbers = (values, lo, hi) => Array.isArray(values) && values.length >= 2 && values.length <= 4
  && values.every(x => isNum(x) && x >= lo && x <= hi);

function boat(S, x, y, size, dir = 1) {
  const p = (a, b) => [x + a * size * dir, y + b * size];
  S.poly([p(-23, 0), p(24, -1), p(17, 6), p(-16, 6)], { f: C.head });
  S.line([p(-1, 0), p(-1, -44)], { s: C.head, w: 1.5 });
  S.poly([p(-4, -39), p(-4, -5), p(-21, -5)], { f: A.line });
  S.poly([p(2, -35), p(21, -6), p(2, -5)], { f: W.line });
  S.poly([p(-1, -44), p(-13, -41), p(-1, -38)], { f: A.line });
  S.path(`M${P(...p(-30, 10))}l${P(32 * size * dir, 0)}m${P(7 * size * dir, 0)}l${P(13 * size * dir, 0)}M${P(...p(-12, 14))}l${P(19 * size * dir, 0)}`, { s: I.line, w: 1.3, o: 0.8 });
}

def('composition thirds ruleofthirds 三分法 三分构图 构图', (d, o, S) => {
  const dir = d === true || d === 'right' || d === '右' ? 1 : d === 'left' || d === '左' ? -1 : 0;
  if (!dir) return false;
  for (const i of [0, 1]) {
    const w = 222, h = 147, x = 242 * i, y = h * 2 / 3;
    const mid = x + w / 2, cx = mid - dir * i * w / 6;
    S.rect(x, 0, w, h, { f: C.sheet, s: C.rule2, r: 3 });
    S.circle(x + 177, 33, 16, { f: W.line, o: 0.88 });
    const mountains = [[0, 71], [30, 52], [59, 69], [90, 55], [118, 70], [154, 48], [190, 72], [222, 61], [222, y], [0, y]];
    S.poly(mountains.map(([u, v]) => [x + u, v]), { f: I.soft });
    S.poly([[x, 66], [x + 42, 76], [x + 88, 95], [x + 131, 92], [x + 204, 68], [x + w, 76], [x + w, y], [x, y]], { f: T.line, o: 0.45 });
    S.rect(x, y, w, h - y, { f: I.soft });
    S.path(`M${x} ${y}h${w}M${x + 9} 116h21M${x + 147} 135h51M${x + 25} 140h33M${x + 174} 110h24`, { s: I.line, w: 1, o: 0.68 });
    if (i) {
      for (const k of [1, 2]) S.path(`M${x + w * k / 3} 0v${h}M${x} ${h * k / 3}h${w}`, { s: C.ink2, o: 0.52, w: 1, d: '3 4' });
    } else S.path(`M${mid} 0v${h}`, { s: C.ink2, o: 0.52, d: '3 4', w: 1 });
    boat(S, cx, y + 14, 1.13, dir);
    S.text(mid, h + 23, i ? tr('给航行方向留空间', 'Space ahead') : tr('主体居中', 'Centred subject'), { b: 650, z: 14 });
  }
  facts(S, [tr('视线会沿着船头延伸。看船前方还剩多少水面。', 'Follow the bow. How much water lies ahead?')]);
  return true;
});

def('fov fieldofview 视角 镜头视角 视场角', (d, o, S) => {
  const sensor = o.sensor ?? 36;
  if (!numbers(d, 8, 800) || !isNum(sensor) || sensor < 3 || sensor > 100 || d.length > 3) return false;
  const views = d.map(f => ({ f, slope: sensor / (2 * f) })).sort((a, b) => b.slope - a.slope);
  const x = Math.min(285, 137 / views[0].slope);
  if (views.at(-1).slope * x < 8) return false;
  const ticks = views.map(v => v.slope * x);
  S.icon('camera', -26, 0, 38, I);
  S.line([[0, 0], [x + 10, 0]], { s: C.ink3, d: '4 4', l: 'back' });
  views.forEach(({ f, slope }, i) => {
    const h = ticks[i], t = toneAt(i), y = (i - (views.length - 1) / 2) * 54;
    S.poly([[0, 0], [x, -h], [x, h]], { f: t.soft, s: t.line, w: 1.6 });
    S.path(`M${P(x, -h)}V${P(h)}`, { s: t.line, w: 3 });
    S.line([[x + 13, y], [x + 32, y]], { s: t.line, w: 3 });
    S.text(x + 41, y - 9, `${fmt(f)} mm`, { a: 'l', f: t.text, b: 600 });
    S.text(x + 41, y + 11, `${fmt(Math.atan(slope) * 360 / Math.PI, 1)}°`, { a: 'l', f: t.text, b: 700, z: 17 });
  });
  facts(S, [[tr('画幅宽度', 'Sensor width'), `${fmt(sensor)} mm`], tr('同一机位，焦距越长，水平视角越窄。', 'Longer focal length narrows the horizontal view.')]);
  return true;
});

def('aperture fstop 光圈 进光量', (d, o, S) => {
  if (!numbers(d, 0.5, 32)) return false;
  const first = Math.min(...d), w = 128, R = 51;
  d.forEach((n, i) => {
    const x = w * i, pupil = R * 0.82 * first / n;
    S.circle(x, 0, R, { f: C.paper, s: C.ink3, w: 2 });
    S.circle(x, 0, R - 5, { f: C.rule2, s: C.rule2 });
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4;
      S.line([[x + pupil * Math.cos(a), pupil * Math.sin(a)], [x + (R - 5) * Math.cos(a + 0.6), (R - 5) * Math.sin(a + 0.6)]], { s: C.ink3, w: 1 });
    }
    S.circle(x, 0, pupil, { f: C.head, s: C.sheet, w: 1 });
    S.text(x, -R - 19, `f/${fmt(n)}`, { z: 15, b: 700 });
    S.text(x, R + 20, `${fmt(100 * (first / n) ** 2, 1)}%`, { z: 16, b: 700, f: I.text });
  });
  facts(S, [tr('焦距与快门不变，相对进光量正比于 1/N²。', 'At fixed focal length and exposure time, light scales as 1/N².')]);
  return true;
});

def('shutter motionblur 快门 运动模糊 快门速度', (d, o, S) => {
  const speed = o.speed ?? 600;
  if (!numbers(d, 1, 10000) || !d.every(Number.isInteger) || !isNum(speed) || speed <= 0 || speed > 1e6) return false;
  const length = d.map(n => speed / n), k = 282 / Math.max(...length);
  d.forEach((n, i) => {
    const y = 54 * i, w = k * length[i], t = toneAt(i);
    S.text(-24, y, `1/${n} s`, { a: 'r', f: C.ink2, b: 600 });
    S.line([[0, y], [282, y]], { s: C.rule2, w: 1, d: '3 4' });
    S.line([[0, y], [w, y]], { s: t.line, w: 26, o: 0.17 });
    S.circle(0, y, 13, { s: t.line, d: '2 3', w: 1.2 });
    S.circle(w, y, 13, { f: t.soft, s: t.line, w: 1.8 });
    S.line([[0, y], [w, y]], { s: t.line, w: 2.1 });
    S.text(313, y, `${fmt(length[i])} px`, { a: 'l', b: 650, f: t.text });
  });
  facts(S, [[tr('像面速度', 'Speed'), `${fmt(speed)} px/s`], tr('拖影长度 = 速度 × 曝光时间', 'Travel = speed × exposure time')]);
  return true;
});

def('easing timingfunction 缓动 速度曲线 缓动曲线', (d, o, S) => {
  if (!Array.isArray(d) || d.length !== 4 || !d.every(v => isNum(v) && v >= 0 && v <= 1)) return false;
  const [x1, y1, x2, y2] = d;
  const cubic = (p, q, t) => 3 * (1 - t) ** 2 * t * p + 3 * (1 - t) * t * t * q + t ** 3;
  const value = time => {
    let l = 0, r = 1;
    for (let it = 0; it < 26; it++) {
      const cur = (l + r) / 2;
      if (cubic(x1, x2, cur) < time) l = cur;
      else r = cur;
    }
    return time === 0 || time === 1 ? time : cubic(y1, y2, (l + r) / 2);
  };
  const W = 334, H = 174;
  S.path(`M0 0V${H}H${W}`, { s: C.ink3 }, [0, 0, W, H]);
  S.path(`M0 ${H}L${W} 0`, { s: C.ink3, d: '4 5' });
  for (const i of [0, 1, 2, 3, 4]) {
    const t = i / 4;
    S.text(W * t, H + 16, `${i * 25}%`, { z: 12, f: C.ink2 });
    if (i) S.text(-9, H * (1 - t), `${i * 25}%`, { z: 12, a: 'r', f: C.ink2 });
    if (i && i < 4) S.path(`M${P(W * t, 0)}V${H}M0 ${P(H * t)}H${W}`, { s: C.rule, w: 1, l: 'back' });
  }
  S.path(`M0 ${H}C${P(W * x1, H * (1 - y1), W * x2, H * (1 - y2), W, 0)}`, { s: I.line, w: 2.8 });
  S.text(0, -22, tr('已走完', 'Distance'), { b: 600, a: 'l', f: I.text });
  S.text(W + 28, H, tr('时间', 'Time'), { a: 'l', f: C.ink2 });
  const y = H + 53;
  S.path(`M0 ${y}H${W}`, { s: C.rule2, w: 1.2 });
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, v = value(t);
    S.dot(W * t, H * (1 - v), { f: I.line, r: 3.8 });
    S.circle(W * v, y, 5, { s: A.line, f: A.soft, w: 1.8 });
  }
  facts(S, [tr('下排每隔相同时间取一个位置。点越密，移动越慢。', 'Positions at equal times. Closer dots mean slower motion.')]);
  S.probe(tr('经过时间', 'Time'), range(41, i => {
    const t = i / 40, v = value(t);
    return [W * t, H * (1 - v), `${fmt(t * 100)}% → ${fmt(v * 100, 1)}%`, W * v, y];
  }), 20, '', 'pair');
  return true;
});

const hexColor = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const rgb = color => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255);
const linear = s => s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
const srgb = c => c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
const hex = channel => Math.round(255 * channel).toString(16).padStart(2, '0').toUpperCase();
const lum = color => {
  const [r, g, b] = rgb(color).map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
def('colorcontrast colourcontrast luminance 颜色对比 亮度对比', (d, o, S) => {
  if (!Array.isArray(d) || d.length !== 2 || !d.every(hexColor)) return false;
  const values = d.map(lum), ratio = (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
  d.forEach((color, i) => {
    const x = i * 188;
    S.rect(x, 0, 180, 104, { f: color, s: C.rule, w: 1, r: 5 });
    S.text(x + 90, 42, 'Aa', { z: 44, b: 650, f: d[1 - i] });
    S.text(x + 90, 83, tr('这行字清楚吗？', 'Easy to read?'), { z: 14, f: d[1 - i] });
    S.text(x + 90, 126, color.toUpperCase(), { m: 1, b: 600 });
    S.text(x + 90, 146, `L = ${fmt(values[i], 4)}`, { f: C.ink2 });
  });
  facts(S, [[tr('相对亮度对比', 'Contrast ratio'), `${fmt(ratio, 2)} : 1`]]);
  return true;
});
def('gradient colorinterpolation 渐变 颜色插值 线性光', (d, o, S) => {
  if (!Array.isArray(d) || d.length !== 2 || !d.every(hexColor)) return false;
  const [a, b] = d.map(rgb), mix = (u, v, t) => u + (v - u) * t;
  for (const i of [0, 1]) {
    const y = 107 * i;
    S.text(0, y - 17, i ? tr('线性光插值', 'Linear light') : tr('直接在 sRGB 数值间插值', 'sRGB code values'), { b: 650, a: 'l' });
    for (let j = 0; j <= 16; j++) {
      const t = j / 16, x = j * 23;
      const color = '#' + a.map((v, k) => hex(i ? srgb(mix(linear(v), linear(b[k]), t)) : mix(v, b[k], t))).join('');
      S.rect(x, y, 23, 47, { f: color });
      if (j % 8 === 0) S.text(j ? j === 16 ? 391 : 195.5 : 0, y + 63, color, { a: !j ? 'l' : j === 16 ? 'r' : 'm', m: 1, b: j === 8 ? 700 : 500 });
    }
    S.rect(0, y, 391, 47, { s: C.rule2, w: 1 });
    S.path(`M184 ${y - 3}h23v53h-23Z`, { s: C.head, w: 1.8 });
  }
  return true;
});
