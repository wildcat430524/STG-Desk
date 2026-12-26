/** Time-domain illustrations. Sample density is bounded by the shortest
 * visible period. A large carrier is shown as an envelope, never aliased. */
import { C, P, TONES, clamp, facts, fmt, isNum, legend, rad, range, tr } from './core.js';
import { thin } from './plane.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const { info: I, accent: A, teal: T } = TONES;
const amplitude = (v, digits) => fmt(Math.abs(v) < 1e-10 ? 0 : v, digits);
const tau = Math.PI * 2, width = 396;
const positive = v => isNum(v) && v > 0 && v <= 1e6;
const nums = (d, n, m = n) => Array.isArray(d) && d.length >= n && d.length <= m && d.every(isNum);
const path = ps => `M${thin(ps, 0.32).map(p => P(...p)).join('L')}`;
const wave = (S, y, h, fn, t, cycles, q = {}) => {
  const n = clamp(Math.ceil(cycles * 22), 80, 860);
  const pts = range(n + 1, i => [width * i / n, y - h * fn(i / n)]);
  S.path(path(pts), { s: t.line, w: 2.1, ...q }, [0, y - h, width, y + h]);
};
function axis(S, y, h, n = 4) {
  S.path(`M0 ${y}H${width}`, { s: C.rule2, w: 1.2, l: 'back' }, [0, y, width, y]);
  S.path(range(n + 1, i => `M${P(i * width / n, y - h)}v${2 * h}`).join(''), { s: C.rule, w: 1, d: '3 5', l: 'back' });
}

def('aliasing sampling nyquist 采样混叠 采样定理 混叠', (d, o, S) => {
  if (!nums(d, 2) || !d.every(positive)) return false;
  const [f, fs] = d, ratio = f / fs;
  if (ratio < 0.03 || ratio > 4) return false;
  const alias = Math.abs(f - Math.round(ratio) * fs), folded = f > fs / 2;
  const n = 9, signal = k => Math.cos(tau * ratio * k), visible = k => Math.cos(tau * alias * k / fs);
  axis(S, 0, 78, n);
  wave(S, 0, 68, u => signal(n * u), I, n * ratio, { w: 2 });
  if (folded) wave(S, 0, 68, u => visible(n * u), A, n * alias / fs, { d: '7 5', w: 2.6 });
  const points = range(n + 1, i => {
    const x = i * width / n, y = -68 * signal(i);
    S.dot(x, y, { f: C.head, r: 4.8 });
    S.text(x, 91, i, { z: 12, f: C.ink2 });
    return [x, y, `n = ${i}  ·  t = ${fmt(1000 * i / fs)} ms  ·  y = ${amplitude(signal(i))}`, x, 0];
  });
  legend(S, width / 2, -96, [[`${fmt(f)} Hz`, I, 'line'], ...(folded ? [[`${fmt(alias)} Hz`, A, 'dash']] : []),
    [tr('采样点', 'Samples'), C.head]]);
  facts(S, [[tr('每秒采样', 'Samples per second'), fmt(fs)], folded
    ? tr('两条曲线经过同一批采样点。', 'Both curves pass through the same samples.')
    : tr('这条余弦没有折叠成更低的频率。', 'This cosine does not fold to a lower frequency.')]);
  S.probe(tr('采样序号', 'Sample'), points);
  return true;
});

def('beats beatfrequency acousticbeats 拍频 拍音', (d, o, S) => {
  if (!nums(d, 2) || !d.every(positive) || d[0] === d[1]) return false;
  const delta = Math.abs(d[0] - d[1]), period = 1 / delta, duration = period * 2;
  if (!isNum(duration)) return false;
  const cycles = Math.max(...d) * duration, envelope = u => Math.abs(Math.cos(tau * u));
  const signal = u => (Math.cos(tau * d[0] * duration * u) + Math.cos(tau * d[1] * duration * u)) / 2;
  axis(S, 0, 84, 8);
  const upper = range(121, i => [width * i / 120, -74 * envelope(i / 120)]);
  S.path(`${path(upper)}L${path(upper.slice().reverse().map(([x, y]) => [x, -y])).slice(1)}Z`, { f: T.soft, l: 'back' });
  for (const sign of [1, -1]) wave(S, 0, 74, u => sign * envelope(u), T, 2, { w: 1.8 });
  if (cycles <= 34) wave(S, 0, 74, signal, I, cycles, { w: 1.5 });
  for (const i of [0, 1, 2]) S.text(width * i / 2, 92, `${fmt(period * 1000 * i)} ms`, { f: C.ink2, z: 12 });
  S.path(`M0 -88v-6h${width / 2}v6`, { s: A.line, w: 1.6 });
  S.text(width / 4, -109, `T = ${fmt(period * 1000)} ms`, { b: 650, f: A.text });
  facts(S, [[tr('拍频', 'Beat frequency'), `|${fmt(d[0])} − ${fmt(d[1])}| = ${fmt(delta)} Hz`],
    cycles > 34 && tr('这里只画振幅包络，省略快速振荡。', 'Envelope only. The fast oscillation is omitted.')]);
  S.probe(tr('相对振幅', 'Envelope'), range(49, i => [
    width * i / 48, -74 * envelope(i / 48),
    `${fmt(duration * 1000 * i / 48)} ms  ·  ${amplitude(100 * envelope(i / 48), 1)}%`, width * i / 48, 74 * envelope(i / 48)
  ]), 12);
  return true;
});

def('phase phasedifference phasedelay 相位差 相移', (d, o, S) => {
  if (!isNum(d) || Math.abs(d) > 360) return false;
  const r = 58, x0 = -103, y0 = 0, delta = rad(d);
  S.circle(x0, y0, r, { s: C.rule2 });
  for (const [phi, t] of [[0, I], [delta, A]]) {
    const x = x0 + r * Math.cos(phi), y = -r * Math.sin(phi);
    S.line([[x0, y0], [x, y]], { s: t.line, w: 2.5, e: 8 });
    S.line([[x, y], [0, y]], { s: t.line, d: '3 4', w: 1 });
  }
  S.text(x0, r + 20, `Δφ = ${fmt(d)}°`, { b: 700 });
  axis(S, 0, 72, 8);
  wave(S, 0, r, u => Math.sin(2 * tau * u), I, 2);
  wave(S, 0, r, u => Math.sin(2 * tau * u + delta), A, 2, { d: '7 4', w: 2.6 });
  const name = `sin(θ ${d < 0 ? '−' : '+'} ${fmt(Math.abs(d))}°)`;
  legend(S, width / 2, 84, [['sin θ', I, 'line'], [name, A, 'dash']]);
  S.probe(tr('同一时刻', 'Same instant'), range(49, i => {
    const a = i * tau / 24, v = Math.sin(a), w = Math.sin(a + delta);
    return [width * i / 48, -r * v, `θ = ${i * 15}°  ·  ${amplitude(v)}  /  ${amplitude(w)}`, width * i / 48, -r * w];
  }), 0);
  return true;
});

def('lissajous 李萨如图 利萨如图 李萨如曲线', (d, o, S) => {
  if (!nums(d, 2, 3)) return false;
  const [a, b, phase = 90] = d;
  if (![a, b].every(n => Number.isInteger(n) && n > 0 && n <= 8) || Math.abs(phase) > 360) return false;
  const pos = u => [94 * Math.sin(a * u + rad(phase)), -94 * Math.sin(b * u)];
  S.path('M-104 0H104M0 -104V104', { s: C.rule2, w: 1 });
  S.rect(-94, -94, 188, 188, { s: C.rule, w: 1 });
  const points = range(481, i => pos(tau * i / 480));
  S.path(path(points), { s: I.line, w: 2.1 });
  S.path(path(points.map(([x], i) => [x, -124 - i / 480 * 56])), { s: A.line, w: 1.6 }, [-94, -180, 94, -124]);
  S.path(path(points.map(([, y], i) => [124 + i / 480 * 56, y])), { s: T.line, w: 1.6 }, [124, -94, 180, 94]);
  S.text(0, -197, `x = sin(${a}t ${phase < 0 ? '−' : '+'} ${fmt(Math.abs(phase))}°)`, { f: A.text, b: 650 });
  S.text(213, 0, `y = sin(${b}t)`, { f: T.text, b: 650, t: 90 });
  S.probe(tr('沿轨迹走', 'Trace'), range(73, i => {
    const [x, y] = pos(tau * i / 72);
    return [x, y, `t = ${i * 5}°  ·  (${amplitude(x / 94)}, ${amplitude(-y / 94)})`];
  }));
  return true;
});

def('modulation amfm 调幅调频 调制', (d, o, S) => {
  const [carrier, index] = d === true ? [12, 0.7] : nums(d, 2) ? d : [];
  if (!Number.isInteger(carrier) || carrier < 5 || carrier > 18 || !(index > 0 && index <= 1)) return false;
  const phase = u => tau * carrier * u, source = u => Math.cos(tau * 2 * u), envelope = u => (1 + index * source(u)) / (1 + index);
  [[tr('信号', 'Signal'), I, source], ['AM', A, u => envelope(u) * Math.sin(phase(u))],
    ['FM', T, u => Math.sin(phase(u) + index * carrier / 2 * Math.sin(2 * tau * u))]].forEach(([label, t, f], i) => {
    const y = i * 94;
    S.text(-12, y, label, { a: 'r', b: 700, f: t.text });
    axis(S, y, 38, 8);
    wave(S, y, 33, f, t, i === 2 ? carrier * 2 : i ? carrier : 2);
    if (i === 1) for (const sign of [1, -1]) wave(S, y, 33, u => sign * envelope(u), A, 2, { d: '4 4', w: 1 });
  });
  facts(S, [tr('调幅看振幅大小，调频看波峰疏密。', 'AM varies the height. FM varies the spacing.')]);
  return true;
});

def('echo echolocation 回声 回声测距', (d, o, S) => {
  if (!nums(d, 2) || !d.every(positive)) return false;
  const [time, velocity] = d, distance = time * velocity / 2;
  S.icon('sound', 0, 0, 52, I);
  S.rect(334, -63, 18, 126, { f: C.rule, s: C.ink3 });
  for (let i = 0; i <= 8; i++) S.path(`M334 ${-50 + i * 13}l18 -12`, { s: C.ink3, w: 1.2 });
  for (const [sign, t] of [[1, I], [-1, A]]) {
    const y = -28 * sign, xs = sign > 0 ? [34, 332] : [332, 34];
    S.line([[xs[0], y], [xs[1], y]], { s: t.line, e: 10, w: 2.3 });
    range(4, j => S.path(`M${P(88 + 58 * j, y - 12)}q${sign * 14} 12 0 24`, { s: t.line, w: 1.6 }));
    S.text(182, y - 30 * sign, `${sign > 0 ? tr('去', 'Out') : tr('回', 'Back')}  ${fmt(time / 2)} s`, { f: t.text, b: 650 });
  }
  S.probe(tr('回声用时', 'Elapsed'), range(49, i => {
    const u = i / 24, p = Math.min(u, 2 - u);
    return [34 + 298 * p, u > 1 ? 28 : -28, `${fmt(time * u / 2)} s  ·  ${tr('距起点', 'from start')} ${fmt(distance * p)} m`];
  }), 24);
  facts(S, [[tr('单程距离', 'One-way distance'), `${fmt(velocity)} m/s × ${fmt(time)} s ÷ 2 = ${fmt(distance)} m`]]);
  return true;
});
