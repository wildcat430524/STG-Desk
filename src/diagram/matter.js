/** Heat, light, crystals, solutions, currents and winds: measured constants inside, the tutor names the case. */
import { C, P, TONES, atMost, clamp, facts, fmt, isNum, isObj, list, num, nums, of, opt, pairs, range, str, sub, sum, sure, toneAt, tr } from './core.js';
import { drawCurve, frame, thin } from './plane.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const T = TONES, q = (t, w = 1.7) => ({ f: t.soft, s: t.line, w });
const said = d => (d === true || d === undefined || d === null || d === 'true' ? ''
  : str(Array.isArray(d) ? d[0] : isObj(d) ? opt(d, 'of', 'substance', 'name', 'cell', 'type') ?? '' : d, 40).toLowerCase());

/* ------------------------------------------------------- phase diagram */
// Triple point, boiling point at 1 atm (or sublimation), critical point: °C and Pa. Melting line: °C gained up to 100 MPa.
const PHASES = {
  water: {
    zh: '水', en: 'Water', re: /^$|水|water|h2o/, triple: [0.01, 611.7], mid: [100, 101325], end: [373.9, 2.2064e7],
    ice: [-60, 1.08], melt: -9, x: [-60, 430], y: [2, 8]
  },
  co2: {
    zh: '二氧化碳', en: 'Carbon dioxide', re: /二氧化碳|co2|dryice|干冰/, triple: [-56.6, 518000], mid: [-20, 1.97e6],
    end: [31, 7.377e6], ice: [-78.5, 101325], melt: 19, x: [-120, 70], y: [4, 8]
  }
};
def('phasediagram phasediagramofwater triplepoint 相图 三相图 水的相图 三相点 临界点', (d, o, S) => {
  const s = of(d, o), name = said(d).replace(/[₂]/g, '2').replace(/\s/g, ''),
    it = Object.values(PHASES).find(p => p.re.test(name));
  if (!it) return false;
  const K = t => t + 273.15, log = Math.log10,
    fr = frame(S, {
      x: it.x, y: it.y, w: 430, h: 270, box: 1, xl: tr('温度 °C', 'temperature °C'), yl: tr('压强', 'pressure'),
      yt: range(it.y[1] - it.y[0] + 1, i => it.y[0] + i).filter(v => v > 2).map(v => [
        v, v < 6 ? `${fmt(10 ** (v - 3))} kPa` : `${fmt(10 ** (v - 6))} MPa`
      ])
    });
  // ln p is almost straight in 1/T, so three measured points fix the boiling line.
  const pts = [it.triple, it.mid, it.end].map(([t, p]) => [1 / K(t), log(p)]),
    boil = t => {
      const x = 1 / K(t);
      return sum(pts.map((a, i) =>
        a[1] * pts.reduce((acc, b, j) => (i === j ? acc : acc * (x - b[0]) / (a[0] - b[0])), 1)));
    },
    ice = t =>
      log(it.triple[1])
        + (log(it.ice[1]) - log(it.triple[1])) * (1 / K(t) - pts[0][0]) / (1 / K(it.ice[0]) - pts[0][0]),
    melt = v => it.triple[0] + it.melt * Math.min(1, 10 ** (v - 8)),
    line = (n, f) => range(n + 1, i => f(i / n)).map(([t, v]) => [fr.X(t), fr.Y(v)]).filter(p =>
      p[1] <= fr.h + 0.5 && p[0] >= -0.5),
    v3 = log(it.triple[1]), melting = line(40, k => { const v = v3 + (it.y[1] - v3) * k; return [melt(v), v]; }),
    boiling = line(40, k => { const t = it.triple[0] + (it.end[0] - it.triple[0]) * k; return [t, boil(t)]; }),
    subliming = line(40, k => { const t = it.x[0] + (it.triple[0] - it.x[0]) * k; return [t, ice(t)]; });
  const path = p => p.map(a => P(...a)).join('L'), end = boiling.at(-1), first = subliming[0];
  S.path(
    `M0 0L${path([...melting].reverse())}L${path([...subliming].reverse())}${first[0] > 1 ? `L0 ${fr.h}` : ''}Z`,
    { f: T.info.soft, l: 'back' }
  );
  S.path(`M${path(melting)}L${fr.w} 0V${P(end[1])}L${path([...boiling].reverse())}Z`, { f: T.teal.soft, l: 'back' });
  S.path(
    `M${path(subliming)}L${path(boiling)}L${fr.w} ${P(end[1])}V${fr.h}H${first[0] > 1 ? P(first[0]) : 0}Z`,
    { f: T.warn.soft, l: 'back' }
  );
  for (const l of [melting, boiling, subliming]) S.line(l, { s: C.head, w: 2.3 });
  const mid = (t, v) => [fr.X(t), fr.Y(v)],
    big = (at, zh, en, t) => S.text(...at, tr(zh, en), { b: 700, z: 18, f: t.text, h: 1 });
  if (it === PHASES.water) {
    big(mid(-32, 5.9), '固', 'solid', T.info);
    big(mid(130, 7.1), '液', 'liquid', T.teal);
    big(mid(230, 4), '气', 'gas', T.warn);
  } else {
    big(mid(-92, 6.6), '固', 'solid', T.info);
    big(mid(-18, 7.35), '液', 'liquid', T.teal);
    big(mid(12, 5.2), '气', 'gas', T.warn);
  }
  const Y1 = fr.Y(log(101325));
  S.line([[0, Y1], [fr.w, Y1]], { s: T.accent.line, w: 1.6, d: '7 5' });
  S.text(fr.w - 6, Y1 + 13, tr('平时的大气压 101 kPa', 'normal air pressure'), {
    a: 'r', z: 12.5, b: 600, f: T.accent.text, h: 1
  });
  for (const [t, label] of it === PHASES.water ? [[0, '0 °C'], [100, '100 °C']] : [[-78.5, '−78.5 °C']]) {
    S.dot(fr.X(t), Y1, { f: T.accent.line });
    S.text(fr.X(t) + 8, Y1 - 13, label, { a: 'l', z: 13, b: 700, f: T.accent.text, h: 1 });
  }
  const [a, b] = [mid(it.triple[0], v3), mid(it.end[0], log(it.end[1]))];
  S.dot(...a, { f: C.head, r: 5 });
  S.text(
    a[0] + 11, a[1] + 13, tr(`三相点 ${fmt(it.triple[0])} °C`, `triple point ${fmt(it.triple[0])} °C`),
    { a: 'l', z: 13, b: 700, h: 1 }
  );
  S.dot(...b, { f: C.head, r: 5 });
  S.text(
    b[0] - 10, b[1] - 14, tr(`临界点 ${fmt(it.end[0], 0)} °C`, `critical point ${fmt(it.end[0], 0)} °C`),
    { a: 'r', z: 13, b: 700, h: 1 }
  );
  const at = nums(list(opt(s, 'mark', 'point', 'at', '标出') ?? []));
  let state = '';
  if (at.length === 2 && at[1] > 0) {
    const [t, v] = [at[0], log(at[1] * 101325)], gas = v < (t < it.triple[0] ? ice(t) : t < it.end[0] ? boil(t) : -9),
      solid = !gas && t < melt(v);
    if (t < it.x[0] || t > it.x[1] || v < it.y[0] || v > it.y[1]) return false;
    state = gas ? tr('气', 'gas')
      : solid ? tr('固', 'solid')
      : t > it.end[0] ? tr('超临界', 'supercritical')
      : tr('液', 'liquid');
    S.circle(fr.X(t), fr.Y(v), 8, { s: T.violet.line, w: 2.4 });
    S.dot(fr.X(t), fr.Y(v), { f: T.violet.line });
    S.label(fr.X(t), fr.Y(v), `${fmt(t)} °C, ${fmt(at[1])} atm`, { b: 700, f: T.violet.text, p: 'ne', g: 12 });
  }
  S.called = tr(it.zh, it.en);
  facts(
    S,
    [
      state && [tr('标出的点', 'Marked point'), state],
      it === PHASES.water
        ? [tr('冰的特别处', 'Ice is special'), tr('熔化线向左倾：加压会让冰熔化', 'its melting line leans left: pressure melts it')]
        : [
            tr('干冰', 'Dry ice'),
            tr('常压线碰不到液态区，所以直接升华', 'normal pressure never meets the liquid, so it turns straight to gas')
          ],
      [tr('纵轴', 'Vertical axis'), tr('每格 10 倍', 'ten times per line')]
    ],
    { max: 440 }
  );
  return true;
});

/* ------------------------------------------------------------ p–V cycles */
def(
  'pv pvdiagram carnot carnotcycle heatengine otto ottocycle idealgas isotherm PV图 卡诺循环 卡诺热机 热机 奥托循环 理想气体 等温线 压强体积图',
  (d, o, S, key) => {
    const s = of(d, o),
      given = nums(
        Array.isArray(d) ? d.flat()
          : typeof d === 'string' ? d.split(/[^\d.]+/).filter(Boolean)
          : [opt(s, 'th', 'hot', '高温'), opt(s, 'tc', 'cold', '低温')].filter(v => v !== undefined)
      ),
      points = isObj(d) && !opt(d, 'th', 'hot', 'ratio', 'temps')
        ? Object.entries(d).filter(([, v]) => Array.isArray(v) && v.length === 2).map(([k, v]) => [k, ...nums(v)])
        : Array.isArray(d) && Array.isArray(d[0]) && d[0].length === 2 ? d.map((v, i) => ['ABCDEFGH'[i], ...nums(v)])
        : [];
    if (points.length > 2) {
      // A cycle of straight strokes from a problem sheet: the area is the work.
      if (points.length > 8 || points.some(p => p.length !== 3 || p[1] <= 0 || p[2] <= 0)) return false;
      const vx = Math.max(...points.map(p => p[1])), px = Math.max(...points.map(p => p[2])),
        fr = frame(S, {
          x: [0, vx * 1.2], y: [0, px * 1.2], w: 340, h: 250, xl: str(opt(o, 'xl') ?? 'V'),
          yl: str(opt(o, 'yl') ?? 'p')
        }),
        at = points.map(p => [fr.X(p[1]), fr.Y(p[2])]),
        area = sum(points.map((p, i) => {
          const r = points[(i + 1) % points.length];
          return (r[1] - p[1]) * (r[2] + p[2]) / 2;
        }));
      S.poly(at, { f: T.accent.line, o: 0.16 });
      at.forEach((p, i) => {
        const r = at[(i + 1) % at.length], m = [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2];
        S.line([p, r], { s: T.info.line, w: 2.6 });
        S.path(S.head(p, [m[0] + (r[0] - p[0]) * 0.06, m[1] + (r[1] - p[1]) * 0.06], 11), { f: T.info.line });
      });
      const cx = sum(at.map(p => p[0])) / at.length, cy = sum(at.map(p => p[1])) / at.length;
      at.forEach((p, i) => {
        S.dot(...p, { f: C.head });
        S.text(
          p[0] + Math.sign(p[0] - cx || 1) * 13, p[1] + Math.sign(p[1] - cy || 1) * 13, points[i][0],
          { b: 700, z: 15, h: 1 }
        );
      });
      S.text(cx, cy, `W = ${fmt(Math.abs(area), 3)}`, { b: 700, z: 15, f: T.accent.text, h: 1 });
      facts(S, [
        [tr('围住的面积', 'Area inside'), tr(`= 一圈做的净功 ${fmt(area, 3)}`, `= net work per cycle ${fmt(area, 3)}`)],
        [
          tr('方向', 'Direction'),
          area > 0 ? tr('顺时针：对外做功', 'clockwise: work done by the gas')
            : tr('逆时针：外界做功', 'anticlockwise: work done on the gas')
        ]
      ]);
      return true;
    }
    if (/iso|等温|ideal|理想/i.test(key) || (/^pv/i.test(key) && given.length > 2)) {
      const temps = (given.length ? given : [200, 300, 400]).filter(atMost(6))
          .filter(sure(v => v > 0))
          .sort((a, b) => a - b),
        top = temps.at(-1),
        fr = frame(S, {
          x: [0, 10], y: [0, top / 100 * 1.05], w: 380, h: 250, xt: false, yt: false, grid: false, xl: 'V', yl: 'p'
        });
      temps.forEach((t, i) => {
        drawCurve(S, fr, v => t / 100 / v, { s: toneAt(i).line, w: 2.5, from: 0.9 });
        S.label(fr.X(1.7), fr.Y(t / 170), `${fmt(t)} K`, { b: 700, f: toneAt(i).text, p: 'ne' });
      });
      facts(S, [
        ['pV = nRT', tr('温度不变时，p 与 V 成反比', 'at a fixed temperature p falls as V grows')],
        [tr('越高的曲线', 'The higher curve'), tr('温度越高', 'is the hotter one')]
      ]);
      return true;
    }
    const otto = /otto|奥托/i.test(key), g = otto ? 1.4 : 5 / 3;
    let V, p, names, eta, how;
    if (otto) {
      const r = clamp(num(opt(s, 'ratio', 'r', '压缩比')) ?? given[0] ?? 8, 2, 14);
      // Drawn with a mild ratio so that the strokes stay apart.
      const c = Math.min(r, 3), p2 = c ** g;
      V = [c, 1, 1, c];
      p = [1, p2, p2 * 2.2, 2.2];
      names = [
        [tr('压缩', 'compress'), T.info, 1], [tr('点火', 'ignite'), T.accent, 0], [tr('膨胀做功', 'expand'), T.warn, 1],
        [tr('排热', 'exhaust'), T.teal, 0]
      ];
      eta = 1 - r ** (1 - g);
      how = `1 − ${fmt(r)}⁻⁰·⁴`;
    } else {
      const [hot, cold] = [given[0] ?? 600, given[1] ?? 300];
      if (!(hot > cold) || cold <= 0) return false;
      // The shape uses a mild ratio so that the four strokes stay apart; the efficiency uses the real temperatures.
      const k = clamp(hot / cold, 1.3, 1.7), a = k ** (1 / (g - 1));
      V = [1, 2.7, 2.7 * a, a];
      p = [k, k / 2.7, 1 / (2.7 * a), 1 / a];
      names = [
        [tr('等温膨胀，吸热', 'heat in, hot'), T.accent, 0], [tr('绝热膨胀', 'adiabatic'), T.warn, 1],
        [tr('等温压缩，放热', 'heat out, cold'), T.info, 0], [tr('绝热压缩', 'adiabatic'), T.teal, 1]
      ];
      eta = 1 - cold / hot;
      how = `1 − ${fmt(cold)}/${fmt(hot)}`;
      S.called = `${fmt(hot)} K / ${fmt(cold)} K`;
    }
    const fr = frame(S, {
        x: [0, Math.max(...V) * 1.12], y: [0, Math.max(...p) * 1.1], w: 420, h: 270, xt: false, yt: false, grid: false,
        xl: 'V', yl: 'p'
      }),
      leg = i => {
        const [v0, v1, p0, p1] = [V[i], V[(i + 1) % 4], p[i], p[(i + 1) % 4]],
          n = Math.abs(v0 - v1) < 1e-9 ? 0 : Math.log(p0 / p1) / Math.log(v1 / v0);
        return range(31, k => {
          const v = v0 + (v1 - v0) * k / 30;
          return [fr.X(v), fr.Y(n ? p0 * (v0 / v) ** n : p0 + (p1 - p0) * k / 30)];
        });
      },
      legs = range(4, leg);
    S.path(`M${legs.flat().map(a => P(...a)).join('L')}Z`, { f: T.accent.line, o: 0.12, l: 'back' });
    legs.forEach((l, i) => {
      const t = names[i][1], m = otto && i % 2 ? 15 : [12, 15, 14, 15][i];
      S.line(l, { s: t.line, w: 3 });
      S.path(S.head(l[m - 1], l[m + 1], 12), { f: t.line });
      const up = otto ? [-1, 0, 1, 0][i] : [1, 1, -1, -1][i], x = l[m][0], y = l[m][1];
      S.text(x + (up ? up * 13 : 12), y - up * 13, names[i][0], {
        a: up < 0 ? 'r' : 'l', b: 700, z: 13, f: t.text, h: 1
      });
    });
    V.forEach((v, i) => {
      S.circle(fr.X(v), fr.Y(p[i]), 10, { f: C.sheet, s: C.head, w: 1.7, l: 'top' });
      S.text(fr.X(v), fr.Y(p[i]), String(i + 1), { b: 700, z: 12.5, l: 'top' });
    });
    const cx = sum(legs.flat().map(a => a[0])) / 124, cy = sum(legs.flat().map(a => a[1])) / 124;
    if (!otto) S.label(cx, cy, tr('净功', 'work'), { b: 700, z: 14, f: T.accent.text, g: 0 });
    facts(
      S,
      [
        [tr('最高效率', 'Best efficiency'), `η = ${how} = ${fmt(eta * 100, 1)}%`],
        [tr('围住的面积', 'Area inside'), tr('一圈对外做的功', 'the work done per cycle')],
        [tr('曲线', 'Curves'), tr('示意，不按比例', 'a sketch, not to scale')]
      ],
      { max: 440 }
    );
    return true;
  }
);

/* ----------------------------------------------- slits and interference */
/** An approximate screen colour for one visible wavelength in nm. */
export function lightColour(nm) {
  const [r, g, b] = nm < 440 ? [(440 - nm) / 60, 0, 1]
      : nm < 490 ? [0, (nm - 440) / 50, 1]
      : nm < 510 ? [0, 1, (510 - nm) / 20]
      : nm < 580 ? [(nm - 510) / 70, 1, 0]
      : nm < 645 ? [1, (645 - nm) / 65, 0]
      : [1, 0, 0],
    k = nm < 420 ? 0.45 + 0.55 * (nm - 380) / 40 : nm > 700 ? 0.45 + 0.55 * (760 - nm) / 60 : 1;
  return `#${[r, g, b].map(v => Math.round(225 * clamp(v, 0, 1) * clamp(k, 0.4, 1)).toString(16).padStart(2, '0')).join('')}`;
}
def(
  'doubleslit youngs youngsdoubleslit twoslit singleslit diffraction 双缝 双缝干涉 杨氏双缝 杨氏双缝干涉 单缝 单缝衍射 衍射',
  (d, o, S, key) => {
    const s = of(d, o), one = /single|diffraction|单缝|衍射/i.test(key), g = nums(Array.isArray(d) ? d : []),
      nm = num(opt(s, 'lambda', 'λ', 'wavelength', 'light', '波长')) ?? g[0] ?? 600,
      gap = num(opt(s, 'd', 'a', 'gap', 'slit', '缝距', '缝宽')) ?? g[1] ?? 0.2,
      L = num(opt(s, 'L', 'distance', 'D', '屏距')) ?? g[2] ?? 1;
    if (![nm, gap, L].every(v => isNum(v) && v > 0) || nm < 380 || nm > 760) return false;
    const dy = nm * L / gap / 1000, H = 260, mid = H / 2, X1 = 92, X2 = 330, half = one ? 0 : 23,
      paint = lightColour(nm), unit = one ? 46 : 27,
      I = y => {
        const u = (y - mid) / unit;
        if (one) { const b = Math.PI * u; return Math.abs(b) < 1e-6 ? 1 : (Math.sin(b) / b) ** 2; }
        return Math.cos(Math.PI * u) ** 2 * Math.exp(-((u / 5.2) ** 2));
      };
    range(5, i => S.line([[6 + i * 17, 30], [6 + i * 17, H - 30]], { s: paint, w: 2, o: 0.75, k: 0, l: 'back' }));
    const holes = one ? [mid] : [mid - half, mid + half], open = one ? 9 : 5,
      cuts = [0, ...holes.flatMap(y => [y - open, y + open]), H];
    range(cuts.length / 2, i => S.rect(X1, cuts[i * 2], 8, cuts[i * 2 + 1] - cuts[i * 2], { f: C.ink }));
    // Wave crests spread from every slit; they are cut before the screen.
    holes.forEach(y => range(9, i => {
      const r = 22 + i * 24, a = Math.min(1.15, Math.acos(clamp((r > X2 - X1 - 26 ? r - 30 : 0) / r, -1, 1)) || 1.15),
        up = Math.min(a, Math.asin(clamp((y - 6) / r, 0, 1)) || a),
        down = Math.min(a, Math.asin(clamp((H - 6 - y) / r, 0, 1)) || a);
      S.path(
        `M${P(X1 + 8 + r * Math.cos(up), y - r * Math.sin(up))}A${r} ${r} 0 0 1 ${P(X1 + 8 + r * Math.cos(down), y + r * Math.sin(down))}`,
        { s: paint, w: 1.5, o: 0.6, l: 'back' }
      );
    }));
    S.rect(X2, 0, 30, H, { f: '#17150f', r: 3 });
    // The bright bands, in the colour of the light itself.
    range(65, i => {
      const y = i * 4 + 2, v = I(y);
      if (v > 0.04) S.rect(X2, y - 2, 30, 4.2, { f: paint, o: Number(v.toFixed(2)) });
    });
    const curve = range(131, i => [X2 + 44 + I(i * 2) * 74, i * 2]);
    S.path(`M${X2 + 44} 0V${H}`, { s: C.ink3, w: 1.2 });
    S.line(curve, { s: T.accent.line, w: 2.2 });
    S.text(X1 + 4, H + 16, one ? tr('一条缝', 'one slit') : tr('两条缝', 'two slits'), { z: 13, b: 600 });
    S.text(X2 + 15, H + 16, tr('屏', 'screen'), { z: 13, b: 600 });
    S.text(X2 + 84, H + 16, tr('亮度', 'brightness'), { z: 13, b: 600, f: T.accent.text });
    if (!one) {
      const y0 = mid + unit, y1 = mid + 2 * unit, x = X2 + 134;
      S.line([[x, y0], [x, y1]], { s: C.head, w: 1.6, k: 0 });
      S.path(`M${x - 5} ${y0}h10M${x - 5} ${y1}h10`, { s: C.head, w: 1.6 });
      S.text(x + 10, (y0 + y1) / 2, `Δy = ${fmt(dy, 2)} mm`, { a: 'l', b: 700, f: C.head });
      S.text(X2 + 134, mid, tr('正中最亮', 'brightest in the middle'), { a: 'l', z: 12.5, f: C.ink2 });
    } else
      S.text(
        X2 + 134, mid, tr(`中央亮纹宽 ${fmt(2 * dy, 2)} mm`, `middle band ${fmt(2 * dy, 2)} mm`),
        { a: 'l', b: 700, f: C.head }
      );
    S.called = `λ = ${fmt(nm)} nm`;
    facts(
      S,
      [
        one
          ? [tr('中央亮纹宽', 'Middle band'), `2λL/a = 2×${fmt(nm)} nm×${fmt(L)} m ÷ ${fmt(gap)} mm = ${fmt(2 * dy, 2)} mm`]
          : [tr('条纹间距', 'Fringe spacing'), `Δy = λL/d = ${fmt(nm)} nm×${fmt(L)} m ÷ ${fmt(gap)} mm = ${fmt(dy, 2)} mm`],
        [
          tr('变宽的办法', 'To widen'),
          one ? tr('缝更窄、光更红、屏更远', 'narrower slit, redder light, farther screen')
            : tr('缝更近、光更红、屏更远', 'closer slits, redder light, farther screen')
        ]
      ],
      { max: 480 }
    );
    return true;
  }
);

/* -------------------------------------------------------------- crystals */
const corner = [0, 1].flatMap(x => [0, 1].flatMap(y => [0, 1].map(z => [x, y, z]))),
  face = [[0.5, 0.5, 0], [0.5, 0.5, 1], [0.5, 0, 0.5], [0.5, 1, 0.5], [0, 0.5, 0.5], [1, 0.5, 0.5]],
  edge = [0, 1].flatMap(a => [0, 1].flatMap(b => [[0.5, a, b], [a, 0.5, b], [a, b, 0.5]])), core = [[0.5, 0.5, 0.5]];
const CELLS = [
  [
    /nacl|氯化钠|食盐|岩盐|rocksalt|^$/, 'NaCl',
    [['Cl⁻', [...corner, ...face], 0.2, T.teal], ['Na⁺', [...edge, ...core], 0.125, T.violet]], 'NaCl', 6
  ],
  [/cscl|氯化铯/, 'CsCl', [['Cl⁻', corner, 0.21, T.teal], ['Cs⁺', core, 0.2, T.violet]], 'CsCl', 8],
  [
    /diamond|金刚石|硅|silicon|^si$|^c$/, '金刚石|Diamond',
    [
      ['C', [...corner, ...face], 0.13, T.info],
      [
        tr('C（内部）', 'C (inside)'), [[0.25, 0.25, 0.25], [0.75, 0.75, 0.25], [0.75, 0.25, 0.75], [0.25, 0.75, 0.75]],
        0.13, T.accent
      ]
    ],
    '34%', 4
  ],
  [
    /bcc|体心|^fe$|铁|钠|^na$|钨|^w$/, '体心立方|Body-centred cubic', [['', corner, 0.2, T.info], ['', core, 0.2, T.accent]],
    '68%', 8
  ],
  [
    /fcc|ccp|面心|^cu$|铜|铝|^al$|金|^au$|银|^ag$/, '面心立方|Face-centred cubic',
    [['', corner, 0.185, T.info], ['', face, 0.185, T.accent]], '74%', 12
  ],
  [/^sc$|simple|简单|^po$|钋/, '简单立方|Simple cubic', [['', corner, 0.23, T.info]], '52%', 6]
];
def(
  'lattice unitcell crystalstructure crystallattice fcc bcc nacl 晶胞 晶体结构 晶格 面心立方 体心立方 简单立方 晶体堆积',
  (d, o, S, key) => {
    const word = (said(d) || (/fcc|bcc|nacl|面心|体心|简单/i.test(key) ? key.toLowerCase() : '')).replace(/\s/g, ''),
      it = CELLS.find(c => c[0].test(word));
    if (!it) return false;
    const A = 190, at = ([x, y, z]) => [x * A + y * A * 0.42, -z * A - y * A * 0.3], [, name, sets, last, near] = it,
      line = (a, b, back) => S.line(
        [at(a), at(b)], back ? { s: C.ink3, w: 1.3, d: '5 4', k: 0, l: 'back' } : { s: C.ink2, w: 1.7, k: 0 }
      );
    for (const a of corner)
      for (let i = 0; i < 3; i++)
        if (!a[i]) {
          const b = a.map((v, j) => (j === i ? 1 : v)),
            hidden = [a, b].every(p => p[1] === 1 || i === 1)
              && (i === 0 ? a[1] === 1 && a[2] === 0 : i === 2 ? a[1] === 1 && a[0] === 0 : a[0] === 0 && a[2] === 0);
          line(a, b, hidden);
        }
    const balls = sets.flatMap(([label, pts, r, t], i) => pts.map(p => ({ p, r: r * A * 0.62, t, label, i })))
      .sort((a, b) => b.p[1] - a.p[1] || a.p[2] - b.p[2]);
    if (/diamond/.test(String(it[0])))
      for (const c of sets[1][1])
        for (const p of sets[0][1])
          if (Math.hypot(...c.map((v, i) => v - p[i])) < 0.44) S.line([at(c), at(p)], { s: C.ink2, w: 2.6, k: 0 });
    balls.forEach(b => {
      const [x, y] = at(b.p), k = 1 - b.p[1] * 0.12;
      S.circle(x, y, b.r * k, { f: C.sheet, s: b.t.line, w: 1.8 });
      S.circle(x, y, b.r * k, { f: b.t.line, o: b.p[1] ? 0.3 : 0.55 });
      S.circle(x - b.r * k * 0.32, y - b.r * k * 0.34, b.r * k * 0.24, { f: C.sheet, o: 0.75 });
    });
    const share = p => 1 / 2 ** p.filter(v => v === 0 || v === 1).length,
      counts = sets.map(([label, pts]) => ({
        label, n: sum(pts.map(share)),
        how: [[8, corner.length], [2, 6], [4, 12], [1, 1]].map(([k]) => [
          k, pts.filter(p => Math.abs(share(p) - 1 / k) < 1e-9).length
        ])
          .filter(v => v[1])
          .map(([k, n]) => (k === 1 ? `${n}` : `${n}×1/${k}`))
          .join(' + ')
      })),
      title = tr(name.split('|')[0], name.split('|').at(-1));
    S.called = title;
    if (sets[0][0] && sets.length > 1)
      sets.forEach(([label, , , t], i) => {
        S.circle(A * 1.42 + 34, -A * 0.95 + i * 30, 9, { f: t.line, o: 0.6, s: t.line, w: 1.6 });
        S.text(A * 1.42 + 50, -A * 0.95 + i * 30, label, { a: 'l', b: 700, z: 14, f: t.text });
      });
    facts(
      S,
      [
        ...(sets[0][0] && sets.length > 1 && !/diamond/.test(String(it[0]))
          ? counts.map(c => [tr(`一个晶胞里的 ${c.label}`, `${c.label} per cell`), `${c.how} = ${fmt(c.n)}`])
          : [[
              tr('一个晶胞里的原子', 'Atoms per cell'),
              `${counts.map(c => c.how).join(' + ')} = ${fmt(sum(counts.map(c => c.n)))}`
            ]]),
        [tr('配位数', 'Neighbours'), String(near)], /%/.test(last) && [tr('空间占满', 'Space filled'), last]
      ],
      { max: 400 }
    );
    return true;
  }
);

/* ----------------------------------------------------------- solubility */
// g per 100 g water, every 10 °C from 0 to 100.
const DISSOLVES = {
  KNO3: ['硝酸钾', [13.3, 20.9, 31.6, 45.8, 63.9, 85.5, 110, 138, 169, 202, 246]],
  NaCl: ['氯化钠', [35.7, 35.8, 36, 36.3, 36.6, 37, 37.3, 37.8, 38.4, 39, 39.8]],
  KCl: ['氯化钾', [27.6, 31, 34, 37, 40, 42.6, 45.5, 48.3, 51.1, 54, 56.7]],
  NH4Cl: ['氯化铵', [29.4, 33.3, 37.2, 41.4, 45.8, 50.4, 55.2, 60.2, 65.6, 71.3, 77.3]]
};
def('solubility solubilitycurve 溶解度 溶解度曲线 结晶 降温结晶', (d, o, S) => {
  const s = of(d, o),
    own = isObj(d) ? Object.entries(d).filter(([, v]) => Array.isArray(v) && Array.isArray(v[0])) : [],
    asked = own.length ? []
      : (Array.isArray(d) ? d
          : typeof d === 'string' ? d.split(/[,，、\s]+/)
          : list(opt(s, 'salts', 'of', 'substances', '物质') ?? [])).map(v => str(v))
          .filter(v => v && v !== 'true'),
    pick = asked.length
      ? asked.map(v => Object.keys(DISSOLVES).find(k =>
          k.toLowerCase() === v.replace(/[₀-₉]/g, c => '₀₁₂₃₄₅₆₇₈₉'.indexOf(c)).toLowerCase() || DISSOLVES[k][0] === v))
      : own.length ? []
      : ['KNO3', 'NaCl'];
  if (pick.some(v => !v)) return false;
  const all = own.length
    ? own.map(([name, v]) => ({ name, pts: v.map(nums).filter(sure(p => p.length === 2)).sort((a, b) => a[0] - b[0]) }))
    : pick.map(k => ({
        name: tr(DISSOLVES[k][0], k.replace(/\d/g, c => sub(c))), pts: DISSOLVES[k][1].map((v, i) => [i * 10, v])
      }));
  if (!all.length || all.length > 5 || all.some(a => a.pts.length < 2)) return false;
  const cool = nums(list(opt(s, 'cool', 'from', 'change', '降温') ?? [])),
    hi = cool.length ? Math.max(cool[0] * 1.25, 60) : 100,
    xs = [0, Math.min(100, Math.max(hi, ...own.flatMap(v => v[1].map(p => p[0]))))],
    read = (a, t) => {
      const i = clamp(a.pts.findIndex(p => p[0] >= t), 1, a.pts.length - 1), [p, r] = [a.pts[i - 1], a.pts[i]];
      return p[1] + (r[1] - p[1]) * (t - p[0]) / (r[0] - p[0]);
    };
  const top = Math.max(...all.flatMap(a => a.pts.filter(p => p[0] <= xs[1]).map(p => p[1]))),
    fr = frame(S, {
      x: xs, y: [0, top * 1.06], w: 420, h: 250, box: 1, xl: tr('温度 °C', 'temperature °C'),
      yl: tr('溶解度 g/100 g 水', 'g per 100 g water')
    });
  all.forEach((a, i) => {
    const pts = a.pts.filter(p => p[0] >= xs[0] && p[0] <= xs[1]), t = toneAt(i);
    S.line(pts.map(p => [fr.X(p[0]), fr.Y(p[1])]), { s: t.line, w: 2.6 });
    S.text(fr.w + 9, fr.Y(pts.at(-1)[1]), a.name, { a: 'l', b: 700, f: t.text });
  });
  const out = [];
  if (cool.length === 2 && cool[0] > cool[1]) {
    const a = all[0], [s1, s2] = [read(a, cool[0]), read(a, cool[1])], [x1, x2] = [fr.X(cool[0]), fr.X(cool[1])];
    S.line([[x1, fr.Y(s1)], [x2, fr.Y(s1)]], { s: T.accent.line, w: 2, e: 9, d: '6 4' });
    S.text((x1 + x2) / 2, fr.Y(s1) - 12, tr('降温', 'cool down'), { z: 13, b: 700, f: T.accent.text, h: 1 });
    S.line([[x2, fr.Y(s1)], [x2, fr.Y(s2)]], { s: T.accent.line, w: 4, k: 0 });
    S.dot(x1, fr.Y(s1), { f: T.accent.line });
    S.dot(x2, fr.Y(s2), { f: T.accent.line });
    S.text(x2 - 9, (fr.Y(s1) + fr.Y(s2)) / 2, `${fmt(s1 - s2, 1)} g`, {
      a: 'r', z: 16, b: 700, f: T.accent.text, h: 1
    });
    out.push([tr('析出晶体', 'Crystals'), `${fmt(s1, 1)} − ${fmt(s2, 1)} = ${fmt(s1 - s2, 1)} g`], [
      tr('条件', 'For'),
      tr(
        `100 g 水，${fmt(cool[0])} °C 饱和，降到 ${fmt(cool[1])} °C`,
        `100 g water, saturated at ${fmt(cool[0])} °C, cooled to ${fmt(cool[1])} °C`
      )
    ]);
  } else {
    const rise = all.map(a => ({ name: a.name, k: read(a, Math.min(80, xs[1])) / read(a, 20) }))
      .sort((a, b) => b.k - a.k);
    out.push(
      [rise[0].name, tr('受温度影响最大', 'changes most with heat')],
      rise.length > 1
        && [
          rise.at(-1).name,
          rise.at(-1).k < 1.25 ? tr('几乎不变，适合蒸发结晶', 'hardly changes: evaporate to get crystals')
            : tr('变化最小', 'changes least')
        ]
    );
  }
  facts(S, out, { max: 440 });
  return true;
});

/* --------------------------------------------------------- electrolysis */
// [cation, anion or the water that reacts, cathode equation, anode equation, product, product, whole]
const SPLIT = [
  [
    /^$|^电?解?水$|^water$|^h2o$|^purewater$|纯水/, '水|Water', 'H⁺', 'OH⁻', '4H⁺ + 4e⁻ → 2H₂↑', '4OH⁻ → O₂↑ + 2H₂O + 4e⁻',
    'H₂', 'O₂', '2H₂O → 2H₂↑ + O₂↑', [2, 1]
  ],
  [
    /食盐|盐水|brine|naclaq|nacl\(aq\)|饱和/, '饱和食盐水|Brine', 'H⁺, Na⁺', 'Cl⁻, OH⁻', '2H⁺ + 2e⁻ → H₂↑', '2Cl⁻ → Cl₂↑ + 2e⁻',
    'H₂', 'Cl₂', '2NaCl + 2H₂O → 2NaOH + H₂↑ + Cl₂↑', [1, 1]
  ],
  [
    /nacl|氯化钠/, '熔融氯化钠|Molten NaCl', 'Na⁺', 'Cl⁻', 'Na⁺ + e⁻ → Na', '2Cl⁻ → Cl₂↑ + 2e⁻', 'Na', 'Cl₂',
    '2NaCl → 2Na + Cl₂↑', [0, 1]
  ],
  [
    /cucl2|氯化铜/, '氯化铜溶液|CuCl₂ solution', 'Cu²⁺', 'Cl⁻', 'Cu²⁺ + 2e⁻ → Cu', '2Cl⁻ → Cl₂↑ + 2e⁻', 'Cu', 'Cl₂',
    'CuCl₂ → Cu + Cl₂↑', [0, 1]
  ],
  [
    /cuso4|硫酸铜/, '硫酸铜溶液|CuSO₄ solution', 'Cu²⁺', 'OH⁻, SO₄²⁻', '2Cu²⁺ + 4e⁻ → 2Cu', '4OH⁻ → O₂↑ + 2H₂O + 4e⁻', 'Cu',
    'O₂', '2CuSO₄ + 2H₂O → 2Cu + O₂↑ + 2H₂SO₄', [0, 1]
  ],
  [
    /al2o3|氧化铝|铝/, '熔融氧化铝|Molten Al₂O₃', 'Al³⁺', 'O²⁻', '4Al³⁺ + 12e⁻ → 4Al', '6O²⁻ → 3O₂↑ + 12e⁻', 'Al', 'O₂',
    '2Al₂O₃ → 4Al + 3O₂↑', [0, 1]
  ]
];
def('electrolysis electrolytic electrolyticcell electrolysisofwater 电解 电解池 电解水 电解质电解', (d, o, S, key) => {
  const word = (/水/.test(key) ? '水' : said(d)).replace(/[₀-₉]/g, c => '₀₁₂₃₄₅₆₇₈₉'.indexOf(c)).replace(/\s/g, ''),
    it = SPLIT.find(r => r[0].test(word));
  if (!it) return false;
  const [, name, plus, minus, left, right, a, b, whole, gas] = it, W = 280, H = 150, xs = [70, 210];
  S.rect(2, 44, W - 4, H - 46, { f: T.info.soft });
  S.path(`M0 0V${H}H${W}V0`, { s: C.ink2, w: 2.2 }, [0, 0, W, H]);
  S.path(`M2 44H${W - 2}`, { s: T.info.line, w: 1.4 });
  [[T.info, tr('阴极（−）', 'cathode (−)')], [T.accent, tr('阳极（+）', 'anode (+)')]].forEach(([t, label], i) => {
    const x = xs[i];
    S.rect(x - 9, -34, 18, 148, { f: C.paper, s: t.line, w: 2, r: 2 });
    // Metal grows as a crust, gas rises as bubbles, twice as many for twice the volume.
    if (!gas[i])
      S.path(
        `M${x - 9} 58q-9 6 0 13q-10 7 0 14q-9 7 0 14q-8 6 0 13M${x + 9} 58q9 6 0 13q10 7 0 14q9 7 0 14q8 6 0 13`,
        { s: T.warn.line, w: 4.5 }, [x - 19, 58, x + 19, 112]
      );
    else
      range(gas[i] * 6, k => S.circle(
        x + (k % 2 ? 1 : -1) * (15 + (k * 7) % 11), 104 - (k * 17) % 56, 3.2 + (k % 3),
        { s: t.line, w: 1.5, f: C.sheet }
      ));
    S.text(x + (i ? 84 : -84), 26, i ? b : a, { b: 700, z: 21, f: t.text, a: i ? 'l' : 'r' });
    S.text(x + (i ? 84 : -84), 48, gas[i] ? tr('气体', 'gas') : tr('镀在极板上', 'on the plate'), {
      z: 12, f: C.ink2, a: i ? 'l' : 'r'
    });
    S.text(x, H + 18, label, { b: 700, f: t.text });
  });
  S.line([[126, 78], [90, 78]], { s: T.info.line, w: 2.2, e: 9 });
  S.text(130, 78, plus, { a: 'l', b: 700, z: 14, f: T.info.text });
  S.line([[154, 112], [190, 112]], { s: T.accent.line, w: 2.2, e: 9 });
  S.text(150, 112, minus, { a: 'r', b: 700, z: 14, f: T.accent.text });
  // The battery: the short thick plate is the minus pole and feeds the cathode.
  S.line([[xs[0], -34], [xs[0], -74], [131, -74]], { s: C.ink2, w: 2, k: 0 });
  S.line([[149, -74], [xs[1], -74], [xs[1], -34]], { s: C.ink2, w: 2, k: 0 });
  S.path('M131 -84V-64', { s: C.head, w: 5 });
  S.path('M149 -92V-56', { s: C.head, w: 2.4 });
  S.text(124, -94, '−', { b: 700, z: 17 });
  S.text(158, -94, '+', { b: 700, z: 17 });
  S.line([[112, -62], [80, -62]], { s: T.teal.line, w: 2, e: 8 });
  S.text(97, -50, 'e⁻', { b: 700, z: 13, f: T.teal.text });
  S.line([[200, -62], [168, -62]], { s: T.teal.line, w: 2, e: 8 });
  S.text(184, -50, 'e⁻', { b: 700, z: 13, f: T.teal.text });
  S.called = tr(name.split('|')[0], name.split('|')[1]);
  facts(
    S,
    [
      [tr('阴极，得电子', 'Cathode, gains electrons'), left], [tr('阳极，失电子', 'Anode, loses electrons'), right],
      [tr('总反应', 'Overall'), whole], gas[0] === 2 && [tr('体积比', 'Volumes'), 'H₂ : O₂ = 2 : 1']
    ],
    { max: 440 }
  );
  return true;
});

/* -------------------------------------------------- photoelectric effect */
const WORK = {
  Cs: [1.95, '铯'], K: [2.29, '钾'], Na: [2.36, '钠'], Ca: [2.87, '钙'], Zn: [4.33, '锌'], Cu: [4.65, '铜'], Ag: [4.5, '银'],
  Au: [5.1, '金'], Pt: [5.65, '铂']
};
def('photoelectric photoelectriceffect workfunction 光电效应 逸出功 光电子', (d, o, S) => {
  const s = of(d, o), flat = Array.isArray(d) ? d : typeof d === 'string' ? d.split(/[,，\s]+/) : [],
    metal = str(
      opt(s, 'metal', 'of', '金属')
        ?? flat.find(v => /^[A-Z][a-z]?$/.test(str(v)) || Object.values(WORK).some(w => w[1] === str(v))) ?? 'Na'
    ),
    key = Object.keys(WORK).find(k => k === metal || WORK[k][1] === metal),
    W = num(opt(s, 'W', 'work', '逸出功')) ?? (key ? WORK[key][0] : null),
    nm = num(opt(s, 'light', 'lambda', 'wavelength', '波长')) ?? num(flat.find(v => isNum(num(v)))) ?? 400;
  if (!isNum(W) || W <= 0 || !(nm >= 50 && nm <= 2000)) return false;
  const E = 1239.84 / nm, out = E - W, go = out > 0,
    paint = nm >= 380 && nm <= 760 ? lightColour(nm) : nm < 380 ? T.violet.line : T.accent.line,
    name = key ? tr(WORK[key][1], key) : metal;
  S.rect(0, 150, 250, 42, q(T.muted, 1.8));
  S.text(12, 171, tr(`${name}板`, `${name} plate`), { a: 'l', b: 700, z: 14 });
  range(3, i => {
    const x0 = 6 + i * 38, y0 = 6, len = 128, n = 44, a = 0.95,
      pts = range(n + 1, k => {
        const u = k * (len - 14) / n, v = 5 * Math.sin(u / clamp(nm / 95, 1.6, 8));
        return [x0 + u * Math.cos(a) - v * Math.sin(a), y0 + u * Math.sin(a) + v * Math.cos(a)];
      });
    S.path(`M${pts.map(p => P(...p)).join('L')}`, { s: paint, w: 2.4 }, [x0 - 5, y0 - 5, x0 + 80, y0 + 110]);
    S.path(S.head([x0, y0], [x0 + len * Math.cos(a) * 1.04, y0 + len * Math.sin(a) * 1.04], 12), { f: paint });
  });
  S.text(20, -14, `${fmt(nm)} nm`, { a: 'l', b: 700, z: 14 });
  range(3, i => {
    const x = 104 + i * 40;
    if (go) {
      const v = 34 + 26 * Math.min(1.6, out);
      S.line([[x + 6, 141], [x + 6 + v * 0.72, 141 - v]], { s: T.teal.line, w: 2.2, e: 9 });
    }
    S.circle(x + 2, go ? 145 : 162, 7.5, { f: T.teal.line });
    S.text(x + 2, go ? 145 : 162, '−', { b: 700, z: 13, f: C.sheet });
  });
  const x = 318, k = 128 / Math.max(E, W), y0 = 192,
    bar = (bx, from, to, t, label) => {
      S.rect(bx, y0 - to * k, 34, (to - from) * k, { f: t.line, r: 3 });
      S.text(bx + 42, y0 - (from + to) / 2 * k, label, { a: 'l', b: 700, z: 13, f: t.text });
    };
  S.rect(x, y0 - E * k, 34, E * k, { f: paint, r: 3 });
  S.text(x + 17, y0 + 16, tr('一份光', 'one photon'), { z: 12.5, b: 600 });
  S.text(x + 17, y0 - E * k - 13, `${fmt(E, 2)} eV`, { z: 13, b: 700 });
  bar(x + 62, 0, W, T.muted, tr(`逸出功 ${fmt(W, 2)} eV`, `to escape ${fmt(W, 2)} eV`));
  if (go) bar(x + 62, W + 0.02, E, T.teal, tr(`动能 ${fmt(out, 2)} eV`, `motion ${fmt(out, 2)} eV`));
  S.text(x + 79, y0 + 16, tr('怎么花', 'spent on'), { z: 12.5, b: 600 });
  S.called = `${name}, ${fmt(nm)} nm`;
  facts(
    S,
    [
      [tr('结果', 'Result'), go ? tr('有电子飞出', 'electrons fly out') : tr('光再强也打不出电子', 'no electrons, however bright')],
      ['Eₖ = hν − W', `${fmt(E, 2)} − ${fmt(W, 2)} = ${fmt(out, 2)} eV`],
      [tr('极限波长', 'Longest wavelength'), `${fmt(1239.84 / W, 0)} nm`]
    ],
    { max: 440 }
  );
  return true;
});

/* ----------------------------------------------------------- induction */
def(
  'induction electromagneticinduction faraday faradayslaw lenz lenzlaw 电磁感应 法拉第 法拉第定律 楞次定律 感应电流 磁生电',
  (d, o, S) => {
    const W = 176;
    [
      [1, tr('插入', 'moving in'), tr('磁通量变大 → 有电流', 'more flux → current')],
      [0, tr('不动', 'at rest'), tr('磁通量不变 → 没有电流', 'steady flux → no current')],
      [-1, tr('拔出', 'moving out'), tr('磁通量变小 → 电流反向', 'less flux → current reversed')]
    ].forEach(([go, name, say], i) => {
      const x = i * (W + 18), cx = x + W / 2, top = go > 0 ? 4 : go ? 0 : 30;
      S.text(cx, -22, name, { b: 700, z: 15, f: go ? T.accent.text : C.ink2 });
      // The magnet: south above, north entering the coil.
      S.rect(cx - 13, top, 26, 34, { f: T.info.line, r: 3 });
      S.rect(cx - 13, top + 34, 26, 34, { f: T.accent.line, r: 3 });
      S.text(cx, top + 17, 'S', { b: 700, f: C.sheet });
      S.text(cx, top + 51, 'N', { b: 700, f: C.sheet });
      if (go)
        S.line(go > 0 ? [[cx + 30, 8], [cx + 30, 56]] : [[cx + 30, 56], [cx + 30, 8]], {
          s: T.accent.line, w: 4, e: 13
        });
      // Five turns; the half in front of the magnet is drawn over it.
      range(5, k => {
        const y = 88 + k * 12;
        S.path(
          `M${cx - 34} ${y}A34 8 0 0 1 ${cx + 34} ${y}`, { s: T.warn.line, w: 2, o: 0.5, l: 'back' },
          [cx - 34, y - 8, cx + 34, y]
        );
        S.path(`M${cx - 34} ${y}A34 8 0 0 0 ${cx + 34} ${y}`, { s: T.warn.line, w: 3.4 }, [cx - 34, y, cx + 34, y + 8]);
      });
      if (go) {
        const y = 117;
        S.path(S.head([cx - go * 10, y + 3], [cx + go * 8, y + 3], 13), { f: T.teal.line, l: 'top' });
      }
      S.line([[cx - 34, 88], [cx - 62, 88], [cx - 62, 178], [cx - 24, 178]], { s: C.ink2, w: 1.8, k: 0 });
      S.line(
        [[cx - 34, 136], [cx - 46, 136], [cx - 46, 158], [cx + 48, 158], [cx + 48, 178], [cx + 24, 178]],
        { s: C.ink2, w: 1.8, k: 0 }
      );
      S.circle(cx, 182, 24, { f: C.sheet, s: C.ink2, w: 2 });
      S.path(`M${cx - 15} 176A17 17 0 0 1 ${cx + 15} 176`, { s: C.ink3, w: 1.4 }, [cx - 15, 166, cx + 15, 176]);
      S.line([[cx, 195], [cx + go * 13, 173 - (go ? 0 : 4)]], { s: go ? T.teal.line : C.ink2, w: 2.6, k: 0 });
      S.para(cx, 224, say, W, { z: 13, b: 600, f: go ? T.teal.text : C.ink2 });
    });
    facts(
      S,
      [
        [tr('关键', 'Key'), tr('要变化才有电流，光有磁场不够', 'only a change makes a current; a field alone does not')],
        [tr('楞次定律', 'Lenz’s law'), tr('感应电流总是阻碍这个变化', 'the current always opposes the change')],
        ['E = −N ΔΦ/Δt', tr('越快、匝数越多，电压越大', 'faster or more turns, more voltage')]
      ],
      { max: 520 }
    );
    return true;
  }
);

/* --------------------------------------------------- pressure and winds */
def(
  'windbelts globalwinds pressurebelts hadley hadleycell globalcirculation atmosphericcirculation 气压带 风带 气压带风带 气压带和风带 三圈环流 大气环流 信风 西风带',
  (d, o, S) => {
    const R = 160, y = lat => -R * Math.sin(lat * Math.PI / 180), x = lat => R * Math.cos(lat * Math.PI / 180),
      belts = [
        [90, 'H', '极地高压', 'polar high'], [60, 'L', '副极地低压', 'subpolar low'], [30, 'H', '副热带高压', 'subtropical high'],
        [0, 'L', '赤道低压', 'equatorial low'], [-30, 'H', '副热带高压', 'subtropical high'],
        [-60, 'L', '副极地低压', 'subpolar low'], [-90, 'H', '极地高压', 'polar high']
      ];
    S.circle(0, 0, R, { f: T.info.soft, s: T.info.line, w: 2.2 });
    for (const [lat, kind] of belts) {
      if (Math.abs(lat) === 90) continue;
      const t = kind === 'H' ? T.warn : T.teal, [a, b] = [lat + 4.5, lat - 4.5];
      S.path(
        `M${P(-x(a), y(a))}H${P(x(a))}A${R} ${R} 0 0 1 ${P(x(b), y(b))}H${P(-x(b))}A${R} ${R} 0 0 1 ${P(-x(a), y(a))}Z`,
        { f: t.line, o: 0.3 }, [-x(b), y(a), x(b), y(b)]
      );
    }
    belts.forEach(([lat, kind, zh, en]) => {
      const t = kind === 'H' ? T.warn : T.teal, top = Math.abs(lat) === 90;
      S.text(
        R + 32, y(lat) * (top ? 1.02 : 1),
        tr(`${zh}${top ? '' : ` ${Math.abs(lat)}°`}`, `${en}${top ? '' : ` ${Math.abs(lat)}°`}`),
        { a: 'l', b: 700, z: 13, f: t.text }
      );
      S.line([[x(lat) + 4, y(lat)], [R + 26, y(lat) * (top ? 1.02 : 1)]], { s: C.rule2, w: 1, k: 0 });
    });
    // Winds blow from high to low and bend right in the north, left in the south.
    const wind = (from, to, dir, zh, en, t) => {
      const y1 = y(from), y2 = y(to), m = x((from + to) / 2);
      range(3, i => {
        const cx = (i - 1) * m * 0.62, half = 15 * dir;
        S.path(
          `M${P(cx - half, y1)}Q${P(cx - half * 0.2, (y1 + y2) / 2)} ${P(cx + half * 0.72, y2 - (y2 - y1) * 0.12)}`,
          { s: t.line, w: 2.4 }, [cx - 15, Math.min(y1, y2), cx + 15, Math.max(y1, y2)]
        );
        S.path(S.head([cx - half * 0.1, (y1 + y2) / 2], [cx + half, y2], 9), { f: t.line });
      });
      S.text(-R - 26, (y1 + y2) / 2, tr(zh, en), { a: 'r', b: 700, z: 13, f: t.text });
    };
    wind(82, 66, -1, '极地东风', 'polar easterlies', T.violet);
    wind(35, 54, 1, '盛行西风', 'westerlies', T.accent);
    wind(25, 6, -1, '东北信风', 'NE trade winds', T.info);
    wind(-25, -6, -1, '东南信风', 'SE trade winds', T.info);
    wind(-35, -54, 1, '盛行西风', 'westerlies', T.accent);
    wind(-82, -66, -1, '极地东风', 'polar easterlies', T.violet);
    facts(
      S,
      [
        [
          tr('风向', 'Direction'),
          tr('从高压吹向低压；北半球向右偏，南半球向左偏', 'from high to low, bent right in the north and left in the south')
        ],
        [tr('记法', 'Pattern'), tr('低、高、低、高，每隔 30° 交替', 'low, high, low, high, every 30°')]
      ],
      { max: 480 }
    );
    return true;
  }
);

/* ------------------------------------------------------- three views */
def('threeviews orthographic orthographicviews 三视图 主视图 左视图 俯视图 从三个方向看', (d, o, S) => {
  // Rows of numbers from the back to the front: how many cubes stand on each square.
  const g = (Array.isArray(d) ? d : opt(of(d, o), 'heights', 'cubes', 'grid', 'data') ?? [[3, 1, 2], [1, 0, 1]]).map(
    r => nums(Array.isArray(r) ? r : str(r).split(/[\s,，]+/))
  );
  if (!g.length || g.length > 6 || !g[0].length || g[0].length > 6
      || g.some(r => r.length !== g[0].length || r.some(v => v < 0 || v > 6 || !Number.isInteger(v)))
      || !sum(g.flat()))
    return false;
  const n = g[0].length, m = g.length, top = Math.max(...g.flat()),
    U = clamp(150 / Math.max(n + m * 0.5, top + m * 0.4), 24, 40),
    at = (x, y, z) => [x * U - y * U * 0.5, -z * U - y * U * 0.38];
  const [fr, si, up] = [T.info, T.accent, T.teal],
    quad = (pts, t, o2) => {
      S.poly(pts.map(p => at(...p)), { f: C.sheet });
      S.poly(pts.map(p => at(...p)), { f: t.line, o: o2, s: t.line, w: 1.2 });
    };
  // y counts from the front; the back is drawn first.
  range(m, r => r).forEach(r => {
    const y = m - 1 - r;
    range(n, i => {
      const x = n - 1 - i;
      range(g[r][x], z => {
        quad([[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]], fr, 0.34);
        quad([[x, y, z], [x, y + 1, z], [x, y + 1, z + 1], [x, y, z + 1]], si, 0.4);
        if (z === g[r][x] - 1)
          quad([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], up, 0.3);
      });
    });
  });
  const w0 = at(n, 0, 0)[0], X = w0 + 66, cell = Math.min(26, U), front = range(n, x => Math.max(...g.map(r => r[x]))),
    left = range(m, i => Math.max(...g[i])),
    view = (x0, y0, cols, rows, on, name, t) => {
      range(cols, i => range(rows, j => {
        if (on(i, j)) S.rect(x0 + i * cell, y0 - (j + 1) * cell, cell, cell, { f: t.soft, s: t.line, w: 1.7 });
      }));
      S.text(x0 + cols * cell / 2, y0 + 16, name, { b: 700, z: 14, f: t.text });
    };
  const base = -(m * cell) - 34;
  view(X, base, n, top, (i, j) => j < front[i], tr('主视图', 'front'), fr);
  view(X + n * cell + 50, base, m, top, (i, j) => j < left[i], tr('左视图', 'left'), si);
  view(X, 0, n, m, (i, j) => g[m - 1 - j][i] > 0, tr('俯视图', 'top'), up);
  S.line([[n * U / 2, 48], [n * U / 2, 12]], { s: fr.line, w: 2.4, e: 9 });
  S.text(n * U / 2, 60, tr('正面', 'front'), { b: 700, z: 13, f: fr.text });
  const [xl, yl] = at(0, m / 2, 0.5);
  S.line([[xl - 64, yl], [xl - 22, yl]], { s: si.line, w: 2.4, e: 9 });
  S.text(xl - 70, yl, tr('左面', 'left'), { a: 'r', b: 700, z: 13, f: si.text });
  facts(
    S,
    [
      [tr('一共', 'In all'), tr(`${sum(g.flat())} 个小正方体`, `${sum(g.flat())} cubes`)],
      [
        tr('长对正、高平齐、宽相等', 'Views line up'),
        tr('主俯同长，主左同高，俯左同宽', 'front and top share length, front and left share height')
      ]
    ],
    { max: 440 }
  );
  return true;
});

/* ------------------------------------------------------- Fourier series */
def('fourier fourierseries fouriersum harmonicseries 傅里叶 傅里叶级数 傅里叶变换 谐波合成', (d, o, S) => {
  const s = of(d, o), word = said(d) || str(opt(s, 'wave', 'shape') ?? ''),
    n = clamp(num(opt(s, 'n', 'terms', '项数')) ?? 3, 2, 5), saw = /saw|锯齿/.test(word), tri = /tri|三角/.test(word);
  if (word && !saw && !tri && !/square|方波|^\d/.test(word)) return false;
  const term = saw ? k => [k, 2 / (Math.PI * k) * (k % 2 ? 1 : -1)]
      : tri ? k => [2 * k - 1, 8 / (Math.PI * (2 * k - 1)) ** 2 * (k % 2 ? 1 : -1)]
      : k => [2 * k - 1, 4 / (Math.PI * (2 * k - 1))],
    goal = x => {
      const u = ((x / (2 * Math.PI)) % 1 + 1) % 1;
      return saw ? (u < 0.5 ? 2 * u : 2 * u - 2)
        : tri ? (u < 0.25 ? 4 * u : u < 0.75 ? 2 - 4 * u : 4 * u - 4)
        : u < 0.5 ? 1
        : -1;
    },
    all = range(n, i => term(i + 1)), W = 186, H = 62, G = 52, A = 26, X = x => x / (4 * Math.PI) * W,
    wave = (x0, y0, f, k, t, w) => S.line(
      thin(range(241, i => { const v = i * 4 * Math.PI / 240; return [x0 + X(v), y0 - f(v) * k]; }), 0.3),
      { s: t.line, w }
    );
  S.text(W / 2, -42, tr('一个个正弦波', 'single sine waves'), { b: 700, z: 14, f: C.ink2 });
  S.text(W + G + W / 2, -42, tr('加到这一个为止', 'added up so far'), { b: 700, z: 14, f: C.ink2 });
  all.forEach(([m, a], i) => {
    const y = i * (H + 16), t = toneAt(i);
    S.line([[0, y], [W, y]], { s: C.rule2, w: 1, k: 0 });
    S.line([[W + G, y], [2 * W + G, y]], { s: C.rule2, w: 1, k: 0 });
    wave(0, y, x => a * Math.sin(m * x), A, t, 2.2);
    S.text(-10, y, `${a < 0 ? '−' : ''}${fmt(Math.abs(a), 2)} sin ${m === 1 ? '' : m}x`, {
      a: 'r', b: 700, z: 13, f: t.text
    });
    // The target is made of straight pieces: only its corners are needed.
    const cut = saw ? [0, 1, 1, 3, 3, 4] : tri ? [0, 0.5, 1.5, 2.5, 3.5, 4] : [0, 1, 1, 2, 2, 3, 3, 4],
      dd = cut.map((u, k) => {
        const shift = k % 2 ? -1e-9 : 1e-9;
        return `${k && (tri || k % 2) ? 'L' : 'M'}${P(W + G + X(u * Math.PI), y - goal(u * Math.PI + shift) * A)}`;
      })
        .join('');
    S.path(dd, { s: C.ink3, w: 1.4, d: '4 3' }, [W + G, y - A, 2 * W + G, y + A]);
    wave(W + G, y, x => sum(all.slice(0, i + 1).map(([p, b]) => b * Math.sin(p * x))), A, T.accent, 2.4);
    S.path(`M${W + G / 2 - 11} ${y}h16`, { s: C.ink3, w: 1.6 });
    S.path(S.head([W + G / 2 - 11, y], [W + G / 2 + 12, y], 9), { f: C.ink3 });
    if (i) S.text(W + G / 2, y - 14, '+', { b: 700, z: 15, f: C.ink2 });
  });
  S.called = saw ? tr('锯齿波', 'sawtooth') : tri ? tr('三角波', 'triangle wave') : tr('方波', 'square wave');
  facts(
    S,
    [
      [tr('虚线', 'Dashed'), tr(`目标：${S.called}`, `the target: ${S.called}`)],
      [tr('看点', 'Notice'), tr('波加得越多，越贴近目标', 'the more waves, the closer the fit')]
    ],
    { max: 480 }
  );
  return true;
});

/* ------------------------------------------------------------ deadlock */
def('deadlock circularwait resourceallocation 死锁 循环等待 资源分配图', (d, o, S) => {
  // [thread, holds, waits for] each.
  const rows = (Array.isArray(d) ? d
    : isObj(d) && !opt(d, 'holds') ? pairs(d).map(([k, v]) => [k, ...list(v)])
    : [
        [tr('线程 A', 'Thread A'), tr('锁 1', 'Lock 1'), tr('锁 2', 'Lock 2')],
        [tr('线程 B', 'Thread B'), tr('锁 2', 'Lock 2'), tr('锁 1', 'Lock 1')]
      ]).map(r => list(r).map(v => str(v)))
    .filter(sure(r => r.length === 3 && r.every(Boolean)))
    .filter(atMost(5));
  if (rows.length < 2) return false;
  // Walk thread → lock it waits for → thread that holds it.
  const order = [rows[0]];
  while (order.length < rows.length) {
    const next = rows.find(r => r[1] === order.at(-1)[2] && !order.includes(r));
    if (!next) break;
    order.push(next);
  }
  const ring = order.length === rows.length && order.at(-1)[2] === rows[0][1];
  if (!ring) return false;
  const n = order.length * 2, R = n < 6 ? 104 : 84 + n * 13,
    at = i => { const a = -Math.PI * 0.75 + 2 * Math.PI * i / n; return [R * Math.cos(a) * 1.35, R * Math.sin(a)]; };
  order.forEach((r, i) => {
    const me = at(i * 2), next = at(i * 2 + 1), before = at((i * 2 - 1 + n) % n),
      pull = (a, b, k) => {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]), sx = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 56 : 27;
        return [b[0] - (b[0] - a[0]) / l * (sx + k), b[1] - (b[1] - a[1]) / l * (sx + k)];
      };
    S.line([pull(next, me, 2), pull(me, next, 4)], { s: T.accent.line, w: 2.6, e: 11, d: '7 5' });
    S.line([pull(me, before, 2), pull(before, me, 4)], { s: T.info.line, w: 2.6, e: 11 });
    const m1 = [(me[0] + next[0]) / 2, (me[1] + next[1]) / 2], m2 = [(me[0] + before[0]) / 2, (me[1] + before[1]) / 2],
      side = m => { const l = Math.hypot(...m) || 1; return [m[0] / l * 34, m[1] / l * 16]; };
    S.text(m1[0] + side(m1)[0], m1[1] + side(m1)[1], tr('等待', 'waits for'), { b: 700, z: 13, f: T.accent.text, h: 1 });
    S.text(m2[0] + side(m2)[0], m2[1] + side(m2)[1], tr('已占有', 'held by'), { b: 700, z: 13, f: T.info.text, h: 1 });
  });
  order.forEach((r, i) => {
    const a = at(i * 2), b = at(i * 2 + 1);
    S.rect(a[0] - 52, a[1] - 22, 104, 44, { f: T.info.soft, s: T.info.line, w: 1.9, r: 22 });
    S.icon('gear', a[0] - 32, a[1], 22);
    S.text(a[0] + 12, a[1], r[0], { b: 700, z: 14, f: T.info.text });
    S.rect(b[0] - 52, b[1] - 22, 104, 44, { f: T.warn.soft, s: T.warn.line, w: 1.9, r: 6 });
    S.icon('lock', b[0] - 32, b[1], 22);
    S.text(b[0] + 12, b[1], r[2], { b: 700, z: 14, f: T.warn.text });
  });
  S.text(0, 0, tr('谁也走不了', 'nobody can move'), { b: 700, z: 15, f: T.accent.text });
  facts(
    S, [[tr('怎么解开', 'Way out'), tr('大家按同一顺序拿锁，圈就断了', 'take the locks in one agreed order and the ring breaks')]],
    { max: 400 }
  );
  return true;
});
