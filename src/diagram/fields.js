/** Staple figures of single subjects, computed from their data: geography, medicine, engineering, machine learning, art and games. */
import { C, P, TONES, atMost, clamp, facts, film, fmt, isNum, isObj, legend, list, measureTextWidth, num, nums, of, opt, pairs, range, str, sum, sure, toneAt, tr } from './core.js';
import { mean } from './math.js';
import { frame, thin } from './plane.js';
import { regionPath } from './relations.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const { info: I, accent: A, teal: T, warn: W, violet: V, ok: K, danger: X } = TONES;

/* ------------------------------------------------------------- geography */
def('climograph climate climatechart temperaturerainfall 气候图 气温降水图 气候资料图 气温降水', (d, o, S) => {
  const s = of(d, o), a = Array.isArray(d) ? d : [], t = nums(opt(s, 'temp', 'temperature', 't', '气温') ?? a[0]),
    r = nums(opt(s, 'rain', 'precipitation', 'precip', 'p', '降水') ?? a[1]);
  if (t.length !== 12 || r.length !== 12) return false;
  const U = 34, W2 = 12 * U, mon = range(12, i => i + 1), lo = Math.min(...t), hi = Math.max(...t),
    y0 = Math.min(0, Math.floor(lo / 10) * 10), y1 = Math.ceil((hi + 1) / 10) * 10, H1 = 116, H2 = 116,
    Y1 = v => H1 - (v - y0) / (y1 - y0) * H1, rm = Math.max(50, Math.ceil(Math.max(...r) / 50) * 50), top = H1 + 44,
    Y2 = v => top + H2 - v / rm * H2, step = (y1 - y0) > 40 ? 20 : 10;
  range(Math.round((y1 - y0) / step) + 1, i => y0 + i * step).forEach(v => {
    S.path(`M0 ${P(Y1(v))}h${W2}`, { s: v ? C.rule : C.ink3, w: 1 });
    S.text(-8, Y1(v), fmt(v), { a: 'r', z: 11.5, f: C.ink2 });
  });
  [0, rm / 2, rm].forEach(v => {
    S.path(`M0 ${P(Y2(v))}h${W2}`, { s: v ? C.rule : C.ink3, w: 1 });
    S.text(-8, Y2(v), fmt(v), { a: 'r', z: 11.5, f: C.ink2 });
  });
  S.text(0, -16, tr('气温 °C', 'temperature °C'), { a: 'l', z: 12, b: 600, f: A.text });
  S.text(0, top - 15, tr('降水 mm', 'rainfall mm'), { a: 'l', z: 12, b: 600, f: I.text });
  const pts = t.map((v, i) => [(i + 0.5) * U, Y1(v)]);
  S.line(pts, { s: A.line, w: 2.6 });
  pts.forEach(p => S.dot(...p, { f: A.line }));
  r.forEach((v, i) => { if (v > 0) S.rect(i * U + 6, Y2(v), U - 12, v / rm * H2, { f: I.line, r: 3 }); });
  mon.forEach((m, i) => S.text((i + 0.5) * U, top + H2 + 14, m, { z: 12, f: C.ink2 }));
  S.text(W2 + 10, top + H2 + 14, tr('月', 'month'), { a: 'l', z: 12, f: C.ink2 });
  const iMax = t.indexOf(hi), iMin = t.indexOf(lo), wet = r.indexOf(Math.max(...r)), total = sum(r),
    north = iMax >= 4 && iMax <= 8,
    summer = sum(range(6, i =>
      r[(north ? 4 : 10) + i - (north ? 0 : 12) + (north ? 0 : 12) > 11 ? (north ? 4 : 10) + i - 12
        : (north ? 4 : 10) + i]));
  [[iMax, hi, 'n'], [iMin, lo, 's']].forEach(([i, v, p]) => S.label(
    (i + 0.5) * U, Y1(v), `${fmt(v, 1)}°`, { p, b: 700, z: 12, f: A.text }
  ));
  facts(S, [
    [tr('年均温', 'Mean'), `${fmt(mean(t), 1)} °C`], [tr('年较差', 'Range'), `${fmt(hi - lo, 1)} °C`],
    [tr('年降水', 'Rain'), `${fmt(Math.round(total))} mm`], [tr('最湿', 'Wettest'), tr(`${wet + 1} 月`, `month ${wet + 1}`)],
    Math.abs(hi - lo) > 4
      && [
        tr('最热在', 'Hottest in'),
        tr(`${iMax + 1} 月，${north ? '北' : '南'}半球`, `month ${iMax + 1}: ${north ? 'northern' : 'southern'} hemisphere`)
      ],
    total > 0 && [tr('夏半年降水', 'Summer half'), `${fmt(summer / total * 100, 0)}%`]
  ]);
  return true;
});
def('populationpyramid agepyramid agestructure 人口金字塔 年龄结构 人口结构', (d, o, S) => {
  const s = of(d, o),
    rows = Array.isArray(d) ? d.map(r => (Array.isArray(r) ? r : [str(r), opt(r, 'male', 'm'), opt(r, 'female', 'f')]))
      : range(nums(opt(s, 'male', 'm', '男') ?? []).length, i => [
          list(opt(s, 'ages', 'age', 'labels', '年龄') ?? [])[i] ?? '', nums(opt(s, 'male', 'm', '男'))[i],
          nums(opt(s, 'female', 'f', '女'))[i]
        ]),
    rs = rows.map(r => [str(r[0]), num(r[1]), num(r[2])]).filter(sure(r => isNum(r[1]) && isNum(r[2])))
      .filter(atMost(24));
  if (rs.length < 3) return false;
  const top = Math.max(...rs.flatMap(r => [r[1], r[2]])), W2 = 170, H = rs.length > 12 ? 17 : 23,
    G = Math.max(24, ...rs.map(r => measureTextWidth(r[0], 12))) / 2 + 8, n = rs.length,
    old = opt(s, 'order') === 'desc' || (parseInt(rs[0][0], 10) > parseInt(rs.at(-1)[0], 10)),
    list2 = old ? rs : [...rs].reverse();
  list2.forEach(([k, m, f], i) => {
    const y = i * H, a = m / top * W2, b = f / top * W2;
    S.rect(-G - a, y + 1, a, H - 2, { f: I.line, r: 2 });
    S.rect(G, y + 1, b, H - 2, { f: A.line, r: 2 });
    S.text(0, y + H / 2, k, { z: 12 });
    if (n <= 12) {
      S.text(-G - a - 6, y + H / 2, fmt(m), { a: 'r', z: 11.5, f: C.ink2 });
      S.text(G + b + 6, y + H / 2, fmt(f), { a: 'l', z: 11.5, f: C.ink2 });
    }
  });
  S.text(-G - W2 / 2, -14, tr('男', 'male'), { b: 700, f: I.text });
  S.text(G + W2 / 2, -14, tr('女', 'female'), { b: 700, f: A.text });
  const all = sum(rs.map(r => r[1] + r[2])), asc = old ? [...rs].reverse() : rs, third = Math.max(1, Math.round(n / 4)),
    young = sum(asc.slice(0, third).map(r => r[1] + r[2])) / all,
    aged = sum(asc.slice(-third).map(r => r[1] + r[2])) / all;
  facts(S, [
    [tr('性别比', 'Sex ratio'), `${fmt(sum(rs.map(r => r[1])) / sum(rs.map(r => r[2])) * 100, 1)} : 100`],
    [tr(`最年轻 ${third} 组`, `Youngest ${third}`), `${fmt(young * 100, 1)}%`],
    [tr(`最年长 ${third} 组`, `Oldest ${third}`), `${fmt(aged * 100, 1)}%`]
  ]);
  return true;
});

/* -------------------------------------------------------------- medicine */
def('ecg ekg electrocardiogram heartbeat 心电图 心电波形', (d, o, S) => {
  const s = of(d, o),
    bpm = clamp(num(opt(s, 'rate', 'bpm', 'hr', '心率') ?? (d === true ? null : isObj(d) ? null : d)) ?? 75, 30, 200),
    rr = 60 / bpm, beats = Math.min(4, Math.max(2, Math.ceil(1.6 / rr))), PX = 250, total = beats * rr, W2 = total * PX,
    q = Math.min(1, rr / 0.8) ** 0.5, bump = (t, c, w, a) => a * Math.exp(-((t - c) ** 2) / (2 * w * w)),
    one = t =>
      bump(t, 0.12 * q, 0.022 * q, 0.14) + bump(t, 0.255, 0.0085, -0.13) + bump(t, 0.28, 0.0095, 1.1)
        + bump(t, 0.306, 0.0095, -0.24) + bump(t, 0.5 * q + 0.03, 0.036 * q, 0.28),
    Y = v => -v * 92, grid = [];
  for (let x = 0; x <= W2 + 0.1; x += PX * 0.04) grid.push([x, 0]);
  const y1 = Y(1.25), y2 = Y(-0.5), fine = [], bold = [];
  range(Math.floor(W2 / 10) + 1, i => (i % 5 ? fine : bold).push(`M${i * 10} ${P(y1)}V${P(y2)}`));
  range(Math.floor((y2 - y1) / 10) + 1, i => (i % 5 ? fine : bold).push(`M0 ${P(y1 + i * 10)}H${P(W2)}`));
  S.path(fine.join(''), { s: X.line, w: 0.5, o: 0.22, l: 'back' }, [0, y1, W2, y2]);
  S.path(bold.join(''), { s: X.line, w: 0.9, o: 0.32, l: 'back' });
  const pts = thin(
    range(Math.round(W2 * 1.6) + 1, i => {
      const t = i / 1.6 / PX;
      return [t * PX, Y(range(beats, k => one(t - k * rr)).reduce((a, b) => a + b, 0))];
    }),
    0.35
  );
  S.path(`M${pts.map(p => P(...p)).join('L')}`, { s: C.head, w: 2.2 });
  [
    ['P', 0.12 * q, 0.14, -13], ['Q', 0.248, -0.13, 13], ['R', 0.28, 1.1, -11], ['S', 0.314, -0.24, 14],
    ['T', 0.5 * q + 0.03, 0.28, -13]
  ].forEach(([n, t, v, dy]) => S.text(
    t * PX + (n === 'Q' ? -5 : n === 'S' ? 6 : 0), Y(v) + dy, n, { b: 700, z: 14, f: A.text, h: 1 }
  ));
  if (beats > 1) {
    const a = 0.28 * PX, b = (0.28 + rr) * PX, y = Y(1.25) - 12;
    S.line([[a, y], [b, y]], { s: I.line, w: 1.5, e: 7, E: 7 });
    S.text((a + b) / 2, y - 12, `R–R ${fmt(rr, 2)} s`, { z: 12, b: 600, f: I.text });
  }
  facts(S, [
    ['P', tr('心房去极化', 'atria depolarise')], ['QRS', tr('心室去极化', 'ventricles depolarise')],
    ['T', tr('心室复极化', 'ventricles repolarise')],
    [tr('心率', 'Rate'), `60 ÷ ${fmt(rr, 2)} = ${fmt(bpm)} ${tr('次/分', 'bpm')}`]
  ]);
  return true;
});
def('actionpotential nerveimpulse membranepotential 动作电位 膜电位 神经冲动', (d, o, S) => {
  const key = [
      [0, -70], [0.9, -70], [1.2, -62], [1.42, -55], [1.62, 0], [1.78, 32], [1.88, 38], [2.02, 30], [2.4, -20],
      [2.75, -66], [3.05, -79], [3.4, -80], [4, -74], [4.6, -70.5], [5, -70]
    ],
    fr = frame(S, {
      x: [0, 5], y: [-90, 50], w: 400, h: 240, box: true, xl: tr('时间 ms', 'time ms'),
      yl: tr('膜电位 mV', 'membrane potential mV'), yt: [-90, -70, -55, 0, 40]
    }),
    pts = key.map(([x, y]) => [fr.X(x), fr.Y(y)]), n = pts.length,
    dl = range(n - 1, i => (pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0])),
    m = range(n, i => (i === 0 || i === n - 1 || dl[i - 1] * dl[i] <= 0 ? 0
      : 2 * dl[i - 1] * dl[i] / (dl[i - 1] + dl[i])));
  let p = `M${P(...pts[0])}`;
  range(n - 1, i => {
    const h = (pts[i + 1][0] - pts[i][0]) / 3;
    p += `C${P(pts[i][0] + h, pts[i][1] + m[i] * h, pts[i + 1][0] - h, pts[i + 1][1] - m[i + 1] * h, ...pts[i + 1])}`;
  });
  S.path(`M0 ${P(fr.Y(-55))}H${fr.w}`, { s: W.line, w: 1.4, d: '5 4' });
  S.text(fr.w - 4, fr.Y(-55) - 10, tr('阈值 −55', 'threshold −55'), { a: 'r', z: 12, b: 600, f: W.text });
  S.path(p, { s: I.line, w: 3 });
  S.lines.push([pts, 1]);
  [[0.45, -70, '1', -14, 0], [1.62, -5, '2', 0, -19], [2.4, -20, '3', 0, 19], [3.4, -80, '4', -13, 0]].forEach(
    ([x, y, t, dy, dx]) => {
      S.circle(fr.X(x) + dx, fr.Y(y) + dy, 9, { f: A.soft, s: A.line, w: 1.4, l: 'top' });
      S.text(fr.X(x) + dx, fr.Y(y) + dy, t, { z: 12, b: 700, f: A.text, l: 'plain' });
    }
  );
  facts(S, [
    ['1', tr('静息', 'resting')], ['2', tr('去极化：Na⁺ 流入', 'depolarisation: Na⁺ in')],
    ['3', tr('复极化：K⁺ 流出', 'repolarisation: K⁺ out')], ['4', tr('超极化后恢复', 'undershoot, then rest')]
  ]);
  return true;
});
def('dosing doseresponse pharmacokinetics drugconcentration 血药浓度 给药 半衰期给药 药代动力学', (d, o, S) => {
  const s = of(d, o), a = Array.isArray(d) ? d : [], dose = num(opt(s, 'dose', '剂量') ?? a[0]) ?? 100,
    half = num(opt(s, 'half', 'halflife', 'halfLife', 't12', '半衰期') ?? a[1]),
    every = num(opt(s, 'every', 'interval', 'tau', '间隔') ?? a[2]);
  if (!(half > 0 && every > 0)) return false;
  const n = clamp(Math.round(num(opt(s, 'times', 'doses', 'n')) ?? Math.ceil(6 * half / every) + 1), 2, 16),
    k = Math.log(2) / half, end = n * every,
    c = t => sum(range(n, i => (t >= i * every - 1e-9 ? dose * Math.exp(-k * (t - i * every)) : 0))),
    peak = dose / (1 - Math.exp(-k * every)), low = peak * Math.exp(-k * every),
    fr = frame(S, {
      x: [0, end], y: [0, peak * 1.15], w: 420, h: 220, box: true, xl: tr('小时', 'hours'),
      yl: tr('体内药量', 'amount in the body')
    }),
    pts = [];
  range(n, i => {
    const t0 = i * every;
    if (i) pts.push([fr.X(t0), fr.Y(c(t0) - dose)]);
    range(15, j => { const t = t0 + every * j / 14; pts.push([fr.X(t), fr.Y(c(Math.min(t, t0 + every - 1e-6)))]); });
  });
  S.rect(0, fr.Y(peak), fr.w, fr.Y(low) - fr.Y(peak), { f: K.soft, l: 'back' });
  S.path(`M${thin(pts, 0.3).map(p => P(...p)).join('L')}`, { s: I.line, w: 2.4 });
  S.text(fr.w + 8, fr.Y(peak), fmt(peak, 1), { a: 'l', z: 12, b: 600, f: K.text });
  S.text(fr.w + 8, fr.Y(low), fmt(low, 1), { a: 'l', z: 12, b: 600, f: K.text });
  const st = 5 * half;
  if (st < end) {
    S.path(`M${P(fr.X(st), 0)}V${fr.h}`, { s: W.line, w: 1.5, d: '5 4' });
    S.text(fr.X(st), -12, tr('约 5 个半衰期后稳定', 'steady after about 5 half-lives'), { z: 12, b: 600, f: W.text });
  }
  facts(S, [
    [
      tr('稳定时', 'At steady state'),
      tr(`在 ${fmt(low, 1)}–${fmt(peak, 1)} 之间波动`, `between ${fmt(low, 1)} and ${fmt(peak, 1)}`)
    ],
    [tr('每次剂量', 'Dose'), `${fmt(dose)}`], [tr('半衰期', 'Half-life'), tr(`${fmt(half)} 小时`, `${fmt(half)} h`)]
  ]);
  return true;
});
def('bloodtype bloodtypes transfusion abo 血型 输血 血型配对 ABO血型', (d, o, S) => {
  const me = str(d === true ? '' : isObj(d) ? opt(d, 'type', 'recipient', 'patient') ?? '' : d).toUpperCase().replace(
      /型/g, ''
    ),
    rh = /[+-−]/.test(me) || o.rh === true, base = ['O', 'A', 'B', 'AB'],
    ty = rh ? base.flatMap(b => [`${b}−`, `${b}+`]) : base, anti = t => [...t.replace(/[O−]/g, '')],
    ok = (from, to) => anti(from).every(a => anti(to).includes(a)), U = rh ? 38 : 52, who = me.replace('-', '−');
  ty.forEach((t, i) => {
    S.text((i + 0.5) * U, -14, t, { b: 700, f: I.text });
    S.text(-12, (i + 0.5) * U, t, { a: 'r', b: 700, f: t === who ? A.text : C.head });
  });
  const box = want => ty.flatMap((to, r) => ty.map((from, c) => (ok(from, to) === want
    ? `M${c * U + 1.5} ${r * U + 1.5}h${U - 3}v${U - 3}h${3 - U}Z`
    : '')))
    .join('');
  S.path(box(false), { f: C.sheet, s: C.rule2, w: 1 }, [0, 0, ty.length * U, ty.length * U]);
  S.path(box(true), { f: K.soft, s: K.line, w: 1 });
  ty.forEach((to, r) => S.add(
    `<text y="${(r + 0.5) * U + 6}" font-size="17" font-weight="700" fill="${C.ink3}">${ty.map((from, c) => `<tspan x="${(c + 0.5) * U}"${ok(from, to) ? ` fill="${K.text}">✓` : '>✗'}</tspan>`).join('')}</text>`
  ));
  if (ty.includes(who)) S.rect(-1, ty.indexOf(who) * U - 0.5, ty.length * U + 2, U + 1, { s: A.line, w: 2.4, r: 5 });
  S.text(ty.length * U / 2, -36, tr('供血者（红细胞）', 'donor red cells'), { z: 12.5, b: 600, f: C.ink2 });
  S.text(-46, ty.length * U / 2, tr('受血者', 'recipient'), { z: 12.5, b: 600, f: C.ink2, t: -90 });
  facts(S, [
    [tr('规则', 'Rule'), tr('供血者红细胞上的抗原，受血者必须都有', 'the recipient must already have every donor antigen')],
    ty.includes(who) && [tr(`${who} 型可接受`, `${who} can receive`), ty.filter(f => ok(f, who)).join(tr('、', ', '))]
  ]);
  return true;
});

/* ----------------------------------------------------------- engineering */
def('beam shearmoment bendingmoment simplysupportedbeam 梁 简支梁 剪力图 弯矩图 剪力弯矩图 受力梁', (d, o, S) => {
  const s = of(d, o), L = num(opt(s, 'length', 'span', 'l', 'L') || s.长度 || s.跨度) ?? 6,
    fix = /cantilever|悬臂/i.test(`${str(s.kind)} ${str(s.support)}`),
    pl = (Array.isArray(d) ? d : opt(s, 'loads', 'load', 'points', 'point', '集中力') ?? []),
    P1 = (Array.isArray(pl) && isNum(num(pl[0])) && !Array.isArray(pl[0]) ? [pl] : list(pl)).map(
      q => (Array.isArray(q) ? [num(q[0]), num(q[1])] : [num(opt(q, 'at', 'x')), num(opt(q, 'force', 'p', 'value'))])
    )
      .filter(sure(q => isNum(q[0]) && isNum(q[1])))
      .filter(atMost(8)),
    ud = opt(s, 'udl', 'distributed', 'w', '均布'),
    U = (ud === undefined ? [] : Array.isArray(ud) ? (Array.isArray(ud[0]) ? ud : [ud]) : [[0, L, ud]]).map(
      q => q.map(num)
    )
      .map(q => (q.length === 1 ? [0, L, q[0]] : q))
      .filter(sure(q => q.length === 3 && q.every(isNum)))
      .slice(0, 2);
  if (!(L > 0) || (!P1.length && !U.length)) return false;
  const sup = fix ? [0] : nums(opt(s, 'supports', '支座') ?? [0, L]).slice(0, 2),
    [a, b] = sup.length === 2 ? sup : [0, L], F = sum(P1.map(q => q[1])) + sum(U.map(q => q[2] * (q[1] - q[0]))),
    Ma = sum(P1.map(q => q[1] * (q[0] - a))) + sum(U.map(q => q[2] * (q[1] - q[0]) * ((q[0] + q[1]) / 2 - a))),
    Rb = fix ? 0 : Ma / (b - a), Ra = F - Rb,
    V1 = x =>
      (x >= a ? Ra : 0) + (!fix && x >= b ? Rb : 0) - sum(P1.map(q => (x >= q[0] ? q[1] : 0))) - sum(
        U.map(q => q[2] * clamp(x - q[0], 0, q[1] - q[0]))
      ),
    M1 = x =>
      (fix ? -Ma : 0) + (x > a ? Ra * (x - a) : 0) + (!fix && x > b ? Rb * (x - b) : 0) - sum(P1.map(
        q => (x > q[0] ? q[1] * (x - q[0]) : 0)
      )) - sum(U.map(q => {
        const t = clamp(x - q[0], 0, q[1] - q[0]);
        return t ? q[2] * t * (x - q[0] - t / 2) : 0;
      })),
    W2 = 400, X0 = x => x / L * W2,
    cuts = [...new Set([0, a, ...(fix ? [] : [b]), L, ...P1.map(q => q[0]), ...U.flatMap(q => [q[0], q[1]])])].sort(
      (p, q) => p - q
    ),
    xs = cuts.flatMap((c, i) => (i + 1 < cuts.length
      ? range(U.length ? 13 : 2, j => {
          const h = cuts[i + 1] - c, u = j / (U.length ? 12 : 1);
          return c + clamp(u * h, 1e-7 * L, h - 1e-7 * L);
        })
      : []));
  S.rect(0, -6, W2, 12, { f: I.soft, s: I.line, w: 1.8 });
  if (fix) {
    S.path(`M0 -26V26${range(6, i => `M0 ${-22 + i * 9}l-9 7`).join('')}`, { s: C.ink2, w: 2 }, [-10, -26, 0, 30]);
  } else {
    S.poly([[X0(a), 7], [X0(a) - 10, 24], [X0(a) + 10, 24]], { f: C.sheet, s: C.ink2, w: 1.8 });
    S.circle(X0(b), 14.5, 7.5, { f: C.sheet, s: C.ink2, w: 1.8 });
    S.path(`M${P(X0(a) - 16, 24)}h32M${P(X0(b) - 16, 24)}h32`, { s: C.ink2, w: 1.6 });
  }
  U.forEach(q => {
    const n = Math.max(3, Math.round((X0(q[1]) - X0(q[0])) / 30));
    S.path(`M${P(X0(q[0]), -34)}H${P(X0(q[1]))}`, { s: T.line, w: 1.8 });
    range(n + 1, i => S.line(
      [[X0(q[0] + (q[1] - q[0]) * i / n), -34], [X0(q[0] + (q[1] - q[0]) * i / n), -8]], { s: T.line, w: 1.4, e: 6 }
    ));
    S.text(
      X0(q[0] + (q[1] - q[0]) * (P1.some(p => Math.abs(X0(p[0]) - X0((q[0] + q[1]) / 2)) < 46) ? 0.22 : 0.5)), -46,
      `${fmt(q[2])} kN/m`, { b: 600, z: 12, f: T.text, h: 1 }
    );
  });
  P1.forEach(q => {
    S.line([[X0(q[0]), U.length ? -74 : -52], [X0(q[0]), -8]], { s: A.line, w: 2.6, e: 10 });
    S.text(X0(q[0]), U.length ? -84 : -62, `${fmt(q[1])} kN`, { b: 700, f: A.text });
  });
  [[a, Ra], ...(fix ? [] : [[b, Rb]])].forEach(([x, r]) => {
    S.line([[X0(x) + (fix ? 14 : 0), 62], [X0(x) + (fix ? 14 : 0), fix ? 10 : 28]], { s: K.line, w: 2.2, e: 9 });
    S.text(X0(x) + (fix ? 14 : 0), 73, `${fmt(r, 2)} kN`, { b: 700, z: 12.5, f: K.text });
  });
  const panel = (f, y0, name, unit, t) => {
    const vs = xs.map(f), hi = Math.max(0, ...vs), lo = Math.min(0, ...vs), H = 78, k = H / (hi - lo || 1),
      Y = v => y0 + (hi - v) * k;
    S.path(
      `M0 ${P(Y(0))}L${thin(xs.map((x, i) => [X0(x), Y(vs[i])]), 0.15).map(p => P(...p)).join('L')}L${P(W2, Y(0))}Z`,
      { f: t.soft, s: t.line, w: 1.9 }, [0, y0, W2, y0 + H]
    );
    S.path(`M0 ${P(Y(0))}H${W2}`, { s: C.ink2, w: 1.3 });
    S.text(-12, Y(0), name, { a: 'r', b: 700, f: t.text });
    const pick = [[hi, vs.indexOf(hi)], [lo, vs.indexOf(lo)]].filter(q => Math.abs(q[0]) > 1e-6 * (hi - lo));
    pick.forEach(([v, i]) => S.text(
      clamp(X0(xs[i]), 24, W2 - 24), Y(v) + (v > 0 ? -10 : 11), `${fmt(v, 2)} ${unit}`,
      { z: 12, b: 600, f: t.text, h: 1 }
    ));
    return y0 + H;
  };
  const y1 = panel(V1, 108, tr('剪力 V', 'shear V'), 'kN', V);
  panel(M1, y1 + 42, tr('弯矩 M', 'moment M'), 'kN·m', I);
  const ms = xs.map(M1), im = ms.reduce((q, v, i) => (Math.abs(v) > Math.abs(ms[q]) ? i : q), 0);
  facts(S, [
    [
      tr('支座反力', 'Reactions'),
      fix ? `R = ${fmt(Ra, 2)} kN, M = ${fmt(Ma, 2)} kN·m` : `${fmt(Ra, 2)} + ${fmt(Rb, 2)} = ${fmt(F, 2)} kN`
    ],
    [
      tr('最大弯矩', 'Largest moment'),
      tr(
        `${fmt(Math.abs(ms[im]), 2)} kN·m，在 x = ${fmt(Number(xs[im].toFixed(3)), 2)} m`,
        `${fmt(Math.abs(ms[im]), 2)} kN·m at x = ${fmt(Number(xs[im].toFixed(3)), 2)} m`
      )
    ]
  ]);
  return true;
});
def('gears gear geartrain gearratio 齿轮 齿轮传动 传动比 齿轮组', (d, o, S) => {
  const s = of(d, o),
    z = nums(isObj(d) ? opt(d, 'teeth', 'gears', '齿数') : typeof d === 'string' ? d.split(/[:：,\s]+/) : d)
      .map(Math.round)
      .filter(sure(v => v >= 6 && v <= 120))
      .filter(atMost(6)),
    rpm = num(opt(s, 'rpm', 'speed', '转速'));
  if (z.length < 2) return false;
  const k = Math.min(3.1, 520 / (2 * sum(z))), add2 = clamp(k * 1.5, 3, 7);
  let x = 0;
  const cs = z.map((n, i) => { const r = n * k; if (i) x += z[i - 1] * k + r; return [x, r, n]; });
  cs.forEach(([cx, r, n], i) => {
    const t = toneAt(i), ph = i % 2 ? Math.PI + Math.PI / n : 0,
      pt = (q, u) => P(cx + q * Math.cos(u), q * Math.sin(u)), w = 2 * Math.PI / n,
      teeth = range(n, j => {
        const u = ph + j * w;
        return `${j ? 'L' : 'M'}${pt(r - add2, u - w * 0.3)}L${pt(r + add2 * 0.8, u - w * 0.14)}L${pt(r + add2 * 0.8, u + w * 0.14)}L${pt(r - add2, u + w * 0.3)}`;
      }).join('');
    S.path(`${teeth}Z`, { f: t.soft, s: t.line, w: 1.4 }, [cx - r - add2, -r - add2, cx + r + add2, r + add2]);
    S.circle(cx, 0, 4.5, { f: t.line });
    const a = r * 0.62, dir = i % 2 ? -1 : 1, u0 = -Math.PI / 2 - dir * 0.75, u1 = -Math.PI / 2 + dir * 0.75,
      q = u => [cx + a * Math.cos(u), a * Math.sin(u)];
    if (r > 24) {
      S.path(`M${P(...q(u0))}A${P(a, a)} 0 0 ${dir > 0 ? 1 : 0} ${P(...q(u1))}`, { s: t.line, w: 2.2 });
      S.path(S.head(q(u1 - dir * 0.12), q(u1 + dir * 0.1), 9), { f: t.line });
      S.text(cx, Math.max(18, r * 0.36), tr(`${n} 齿`, `${n} teeth`), { b: 700, f: t.text, z: r > 40 ? 13 : 11.5 });
    } else
      S.text(cx, r + 20, tr(`${n} 齿`, `${n} teeth`), { b: 700, z: 12, f: t.text });
    if (rpm) S.text(cx, Math.max(...cs.map(c => c[1])) + 30, `${fmt(rpm * z[0] / n, 1)} rpm`, { b: 600, f: t.text });
  });
  const ratio = z.at(-1) / z[0];
  facts(S, [
    [tr('传动比', 'Ratio'), `${z.at(-1)} ÷ ${z[0]} = ${fmt(ratio, 3)}`],
    ratio > 1
      ? tr(
          `末轮慢 ${fmt(ratio, 2)} 倍，力矩大 ${fmt(ratio, 2)} 倍`,
          `last gear ${fmt(ratio, 2)}× slower, ${fmt(ratio, 2)}× the torque`
        )
      : tr(`末轮快 ${fmt(1 / ratio, 2)} 倍`, `last gear ${fmt(1 / ratio, 2)}× faster`),
    [tr('转向', 'Direction'), z.length % 2 ? tr('首末相同', 'same as the first') : tr('首末相反', 'opposite to the first')],
    z.length > 2 && tr('中间的轮只改变转向', 'gears between only change direction')
  ]);
  return true;
});
def('stressstrain tensiletest yieldpoint 应力应变 应力应变曲线 拉伸曲线', (d, o, S) => {
  const W2 = 400, H = 240,
    Q = [[0, 0], [52, -150], [60, -160], [70, -151], [100, -150], [150, -190], [230, -222], [270, -220], [330, -190]],
    n = Q.length, dl = range(n - 1, i => (Q[i + 1][1] - Q[i][1]) / (Q[i + 1][0] - Q[i][0])),
    m = range(n, i => (i === 0 ? dl[0]
      : i === n - 1 ? dl[n - 2]
      : dl[i - 1] * dl[i] <= 0 ? 0
      : 2 * dl[i - 1] * dl[i] / (dl[i - 1] + dl[i])));
  let p = 'M0 0';
  range(n - 1, i => {
    const h = (Q[i + 1][0] - Q[i][0]) / 3;
    p += i ? `C${P(Q[i][0] + h, Q[i][1] + m[i] * h, Q[i + 1][0] - h, Q[i + 1][1] - m[i + 1] * h, ...Q[i + 1])}`
      : `L${P(...Q[1])}`;
  });
  [
    [0, 52, I, tr('弹性', 'elastic')], [52, 100, W, tr('屈服', 'yield')], [100, 230, T, tr('强化', 'hardening')],
    [230, 330, A, tr('颈缩', 'necking')]
  ].forEach(([a, b, t, name]) => {
    S.rect(a, -H, b - a, H, { f: t.soft, l: 'back' });
    S.text((a + b) / 2, -H - 12, name, { z: 12, b: 700, f: t.text });
  });
  S.line([[0, 0], [W2, 0]], { s: C.ink2, w: 1.6, e: 8 });
  S.line([[0, 0], [0, -H - 26]], { s: C.ink2, w: 1.6, e: 8 });
  S.path(p, { s: C.head, w: 3 });
  S.lines.push([Q, 1]);
  S.text(W2 - 4, 16, tr('应变 ε', 'strain ε'), { a: 'r', f: C.ink2 });
  S.text(-10, -H + 6, tr('应力 σ', 'stress σ'), { a: 'r', f: C.ink2 });
  [
    [56, -158, tr('屈服点', 'yield point'), 'nw'], [240, -222.5, tr('强度极限', 'ultimate strength'), 'n'],
    [330, -190, tr('断裂', 'fracture'), 'e']
  ].forEach(([x, y, t, dir]) => { S.dot(x, y, { r: 5, f: A.line }); S.label(x, y, t, { p: dir, b: 700, f: A.text }); });
  S.path('M14 -40h16v-46', { s: I.line, w: 1.4 });
  S.text(36, -58, 'E', { b: 700, i: 1, a: 'l', f: I.text, h: 1 });
  facts(S, [
    [tr('直线段斜率', 'Slope of the straight part'), tr('弹性模量 E = σ/ε', 'Young’s modulus E = σ/ε')],
    tr('屈服前卸力能恢复原状，之后不能', 'before yield it springs back; after, it does not')
  ]);
  return true;
});

/* ------------------------------------------------------ machine learning */
def('roc rocauc auc roccurve roc曲线', (d, o, S) => {
  const s = of(d, o), sc = nums(opt(s, 'scores', 'score', 'probs') ?? []),
    lb = list(opt(s, 'labels', 'label', 'y') ?? []).map(v => (num(v) ? 1 : 0));
  let pts, marks = [];
  if (sc.length && sc.length === lb.length) {
    const pos = sum(lb), neg = lb.length - pos;
    if (!pos || !neg) return false;
    const idx = range(sc.length).sort((a, b) => sc[b] - sc[a]);
    let tp = 0, fp = 0;
    pts = [[0, 0]];
    idx.forEach((i, k) => {
      if (lb[i]) tp++; else fp++;
      if (k + 1 === idx.length || sc[idx[k + 1]] !== sc[i]) {
        pts.push([fp / neg, tp / pos]);
        marks.push([fp / neg, tp / pos, sc[i]]);
      }
    });
  } else {
    pts = (Array.isArray(d) ? d : list(opt(s, 'points') ?? [])).map(q => (Array.isArray(q) ? q.slice(0, 2).map(num)
      : []))
      .filter(q => q.length === 2 && q.every(isNum))
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (pts.length < 2) return false;
    if (pts[0][0] || pts[0][1]) pts.unshift([0, 0]);
    if (pts.at(-1)[0] !== 1) pts.push([1, 1]);
  }
  const auc = sum(range(pts.length - 1, i => (pts[i + 1][0] - pts[i][0]) * (pts[i][1] + pts[i + 1][1]) / 2)),
    fr = frame(S, {
      x: [0, 1], y: [0, 1], w: 260, h: 260, box: true, xl: tr('假阳性率（误报）', 'false positive rate'),
      yl: tr('真阳性率（抓到）', 'true positive rate')
    }),
    q = pts.map(p => [fr.X(p[0]), fr.Y(p[1])]);
  S.path(`M${q.map(p => P(...p)).join('L')}V260H0Z`, { f: I.soft, l: 'back' });
  S.path('M0 260L260 0', { s: C.ink3, w: 1.5, d: '5 4' });
  S.text(168, 112, tr('瞎猜', 'guessing'), { z: 12, t: -45, f: C.ink2 });
  S.line(q, { s: I.line, w: 2.6 });
  q.slice(1, -1).forEach(p => S.dot(...p, { f: I.line }));
  if (marks.length && marks.length <= 12) {
    const best = marks.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
    S.dot(fr.X(best[0]), fr.Y(best[1]), { r: 6, f: A.line });
    S.label(fr.X(best[0]), fr.Y(best[1]), tr(`阈值 ${fmt(best[2])}`, `cut-off ${fmt(best[2])}`), {
      p: 'se', b: 700, f: A.text
    });
  }
  facts(S, [
    ['AUC', fmt(auc, 3)],
    [tr('含义', 'Meaning'), tr('随机取一正一负，正例得分更高的概率', 'chance a random positive outscores a random negative')]
  ]);
  return true;
});
const PT = d => (Array.isArray(d) ? d : list(opt(d, 'points', 'data') ?? [])).map(q => (Array.isArray(q)
  ? [num(q[0]), num(q[1]), q[2] === undefined ? null : str(q[2])]
  : isObj(q) ? [num(q.x), num(q.y), str(opt(q, 'label', 'class') ?? '')]
  : []))
  .filter(sure(q => isNum(q[0]) && isNum(q[1])))
  .filter(atMost(80));
const span = (vs, k = 0.12) => {
  const lo = Math.min(...vs), hi = Math.max(...vs), p = (hi - lo || 1) * k;
  return [lo - p, hi + p];
};
def('kmeans clustering clusters k均值 聚类 kmeans聚类', (d, o, S) => {
  const s = of(d, o), ps = PT(d), k = clamp(Math.round(num(opt(s, 'k', 'clusters')) ?? 2), 2, 5);
  if (ps.length < k + 1) return false;
  const D = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, init = opt(s, 'centers', 'init');
  let c = Array.isArray(init) && init.length === k ? init.map(q => q.map(num)) : [ps[0].slice(0, 2)];
  while (c.length < k)
    c.push(ps.reduce(
      (b, p) => { const v = Math.min(...c.map(q => D(p, q))); return v > b[0] ? [v, p] : b; }, [-1, null]
    )[1]
      .slice(0, 2));
  const frames = [{ who: ps.map(() => -1), c }],
    notes = [[tr('选起点', 'Start'), tr(`先放 ${k} 个中心`, `place ${k} centres`)]];
  for (let it = 0; it < 5; it++) {
    const who = ps.map(p => c.reduce((b, q, i) => (D(p, q) < D(p, c[b]) ? i : b), 0));
    if (it && who.every((w, i) => w === frames.at(-1).who[i])) break;
    frames.push({ who, c });
    notes.push([tr(`第 ${it + 1} 次分组`, `Assign ${it + 1}`), tr('每个点归到最近的中心', 'each point joins its nearest centre')]);
    const nc = c.map((q, i) => {
      const m = ps.filter((_, j) => who[j] === i);
      return m.length ? [mean(m.map(p => p[0])), mean(m.map(p => p[1]))] : q;
    });
    if (nc.every((q, i) => D(q, c[i]) < 1e-12)) break;
    c = nc;
    frames.push({ who, c });
    notes.push([
      tr(`第 ${it + 1} 次移动`, `Move ${it + 1}`), tr('中心移到自己那组的平均位置', 'each centre moves to the mean of its group')
    ]);
  }
  const fr = frame(S, { x: span(ps.map(p => p[0])), y: span(ps.map(p => p[1])), w: 380, h: 270, box: true });
  notes.slice(0, 12).forEach(q => S.step(...q));
  film(S, frames.slice(0, 12), range(ps.length), (f, i) => f.who[i], (i, w) => S.circle(
    fr.X(ps[i][0]), fr.Y(ps[i][1]), 5.6, w < 0 ? { f: C.sheet, s: C.ink3, w: 1.6 } : { f: toneAt(w).line, s: C.sheet }
  ));
  film(S, frames.slice(0, 12), range(k), (f, i) => P(fr.X(f.c[i][0]), fr.Y(f.c[i][1])), (i, at) => {
    const [x, y] = at.split(' ').map(Number), t = toneAt(i);
    S.path(`M${P(x - 8, y - 8)}l16 16M${P(x + 8, y - 8)}l-16 16`, { s: C.sheet, w: 7, l: 'plain' });
    S.path(`M${P(x - 8, y - 8)}l16 16M${P(x + 8, y - 8)}l-16 16`, { s: t.line, w: 3.6, l: 'plain' });
  });
  facts(S, [
    [tr('叉', 'Crosses'), tr('各组中心', 'group centres')],
    [tr('最后各组', 'Final sizes'), range(k, i => frames.at(-1).who.filter(w => w === i).length).join(' / ')]
  ]);
  return true;
});
def('knn nearestneighbors nearestneighbours k近邻 最近邻', (d, o, S) => {
  const s = of(d, o), ps = PT(d), q = nums(opt(s, 'query', 'new', 'x', '新点') ?? []),
    k = clamp(Math.round(num(opt(s, 'k')) ?? 3), 1, 9);
  if (ps.length < k || q.length !== 2 || ps.some(p => !p[2])) return false;
  const cl = [...new Set(ps.map(p => p[2]))].filter(atMost(6)),
    near = range(ps.length).sort((a, b) =>
      Math.hypot(ps[a][0] - q[0], ps[a][1] - q[1]) - Math.hypot(ps[b][0] - q[0], ps[b][1] - q[1])).slice(0, k),
    vote = cl.map(c => [c, near.filter(i => ps[i][2] === c).length]).sort((a, b) => b[1] - a[1]),
    fr = frame(S, {
      x: span([...ps.map(p => p[0]), q[0]]), y: span([...ps.map(p => p[1]), q[1]]), w: 380, h: 280, box: true,
      equal: true
    }),
    r = Math.hypot(ps[near.at(-1)][0] - q[0], ps[near.at(-1)][1] - q[1]) * fr.w / (fr.xb - fr.xa) + 7, X0 = fr.X(q[0]),
    Y0 = fr.Y(q[1]);
  S.circle(X0, Y0, r, { f: W.soft, s: W.line, w: 1.6, d: '5 4', l: 'back' });
  near.forEach(i => S.path(`M${P(X0, Y0)}L${P(fr.X(ps[i][0]), fr.Y(ps[i][1]))}`, { s: C.ink3, w: 1.3 }));
  ps.forEach(p => S.dot(fr.X(p[0]), fr.Y(p[1]), { r: 6, f: toneAt(cl.indexOf(p[2])).line }));
  S.poly(
    range(10, i => {
      const a = -Math.PI / 2 + i * Math.PI / 5, z = i % 2 ? 4.5 : 11;
      return [X0 + z * Math.cos(a), Y0 + z * Math.sin(a)];
    }),
    { f: C.head, s: C.sheet, w: 1.4 }
  );
  legend(S, fr.w / 2, fr.h + 38, cl.map((c, i) => [c, toneAt(i)]));
  facts(S, [
    [tr(`最近的 ${k} 个`, `Nearest ${k}`), vote.filter(v => v[1]).map(v => `${v[0]} ${v[1]}`).join(tr('，', ', '))],
    [tr('判为', 'Predicted'), vote[0][1] === vote[1]?.[1] ? tr('平票', 'a tie') : vote[0][0]]
  ]);
  return true;
});
def('softmax logits 归一化指数 softmax函数', (d, o, S) => {
  const s = of(d, o),
    ps = pairs(isObj(d) ? opt(d, 'logits', 'values', 'scores') ?? d : d)
      .map((q, i) => (q.length > 1 && q[0] !== '' ? [str(q[0], 14), num(q[1])]
        : [`${tr('类', 'class ')}${i + 1}`, num(q.at(-1))]))
      .filter(sure(q => isNum(q[1])))
      .filter(atMost(10)),
    t = num(opt(s, 'temperature', 't', 'T', '温度')) || 1;
  if (ps.length < 2) return false;
  const m = Math.max(...ps.map(p => p[1] / t)), e = ps.map(p => Math.exp(p[1] / t - m)), z = sum(e),
    pr = e.map(v => v / z), raw = ps.map(p => Math.exp(p[1] / t)), best = pr.indexOf(Math.max(...pr)), H = 32;
  [[70, tr('得分 z', 'score z')], [170, t === 1 ? 'eᶻ' : `e^(z/${fmt(t)})`]].forEach(([x, n]) => S.text(
    x, -18, n, { z: 12, b: 600, f: C.ink2 }
  ));
  S.text(232, -18, tr('概率', 'probability'), { a: 'l', z: 12, b: 600, f: C.ink2 });
  ps.forEach(([k, v], i) => {
    const y = i * H, q = i === best ? A : I;
    S.text(0, y, k, { a: 'r', b: 600 });
    S.text(70, y, fmt(v), { z: 14 });
    S.line([[96, y], [134, y]], { s: C.rule2, w: 1.3, e: 6 });
    S.text(170, y, raw[i] > 1e6 ? '…' : fmt(raw[i], 2), { z: 14 });
    S.rect(232, y - 10, Math.max(1.5, pr[i] * 190), 20, { f: q.line, r: 3 });
    S.text(232 + pr[i] * 190 + 8, y, `${fmt(pr[i] * 100, 1)}%`, { a: 'l', b: 700, f: q.text });
  });
  facts(S, [
    raw.length < 7 && raw.every(v => v < 1e6)
      && [tr('总和', 'Sum'), `${raw.map(v => fmt(v, 2)).join(' + ')} = ${fmt(sum(raw), 2)}`],
    [tr('每项除以总和', 'Divide each by it'), tr('加起来正好 100%', 'they add up to 100%')]
  ]);
  return true;
});

/* ------------------------------------------------------------- art, games */
const HUES = [
  ['红', 'red', '#d6322b'], ['红橙', 'red-orange', '#e2622b'], ['橙', 'orange', '#ec8b27'],
  ['黄橙', 'yellow-orange', '#f2ae2c'], ['黄', 'yellow', '#f4d93b'], ['黄绿', 'yellow-green', '#a5c43c'],
  ['绿', 'green', '#3f9d4b'], ['蓝绿', 'blue-green', '#25908d'], ['蓝', 'blue', '#2b63b0'],
  ['蓝紫', 'blue-violet', '#4c4a9f'], ['紫', 'violet', '#7a3d92'], ['红紫', 'red-violet', '#ac3069']
];
def('colorwheel colourwheel colorscheme palette 色相环 色轮 色环 配色 互补色 对比色', (d, o, S) => {
  const s = of(d, o),
    w = `${str(typeof d === 'string' ? d : opt(s, 'scheme', 'type', 'mode', '方案') ?? '')} ${str(opt(s, 'base', 'color', 'colour', '主色') ?? '')}`.toLowerCase(),
    SCH = [
      [/split|分裂/, [0, 5, 7], ['分裂互补', 'split complementary']], [/compl|互补/, [0, 6], ['互补色', 'complementary']],
      [/triad|三角|三色/, [0, 4, 8], ['三角配色', 'triadic']], [/tetrad|square|四/, [0, 3, 6, 9], ['四角配色', 'tetradic']],
      [/analog|相邻|邻近|类似/, [0, 1, 2], ['邻近色', 'analogous']]
    ],
    hit = SCH.find(q => q[0].test(w)),
    at = [...HUES.entries()].filter(([, h]) => w.includes(h[0]) || new RegExp(`(^|[^-a-z])${h[1]}($|[^-a-z])`).test(w))
        .sort((a, b) => b[1][0].length - a[1][0].length)[0]?.[0] ?? 0,
    on = hit ? hit[1].map(k => (at + k) % 12) : [], R = 122, r = 62, p = (q, a) => P(q * Math.cos(a), q * Math.sin(a));
  HUES.forEach((h, i) => {
    const a = (i - 0.5) * Math.PI / 6 - Math.PI / 2, b = a + Math.PI / 6, sel = !on.length || on.includes(i),
      Q = on.includes(i) ? R + 9 : R, m = (a + b) / 2;
    S.path(
      `M${p(Q, a)}A${Q} ${Q} 0 0 1 ${p(Q, b)}L${p(r, b)}A${r} ${r} 0 0 0 ${p(r, a)}Z`,
      { f: h[2], s: C.sheet, w: 2, o: sel ? 1 : 0.32 }, [-Q, -Q, Q, Q]
    );
    S.text((R + 28) * Math.cos(m), (R + 24) * Math.sin(m), tr(h[0], h[1]), {
      z: 12, b: on.includes(i) ? 700 : 400, f: sel ? C.head : C.ink3
    });
  });
  if (on.length)
    S.poly(
      on.map(i => [
        r * 0.86 * Math.cos(i * Math.PI / 6 - Math.PI / 2), r * 0.86 * Math.sin(i * Math.PI / 6 - Math.PI / 2)
      ]),
      { s: C.head, w: 1.8, f: 'none', j: 1 }
    );
  on.forEach(i => S.circle(
    r * 0.86 * Math.cos(i * Math.PI / 6 - Math.PI / 2), r * 0.86 * Math.sin(i * Math.PI / 6 - Math.PI / 2), 4.5,
    { f: HUES[i][2], s: C.head, w: 1.3 }
  ));
  facts(
    S,
    on.length ? [[tr(...hit[2]), on.map(i => tr(HUES[i][0], HUES[i][1])).join(' + ')]]
      : [
          [tr('正对面', 'Opposite'), tr('互补，对比最强', 'complementary, strongest contrast')],
          [tr('挨着', 'Next to'), tr('邻近，最协调', 'analogous, most harmonious')]
        ]
  );
  return true;
});
def('colormix colormixing rgbmix additivecolor subtractivecolor 混色 三原色 加色混合 减色混合 光的三原色 颜料三原色', (d, o, S, key) => {
  const w = `${key} ${str(isObj(d) ? opt(d, 'mode', 'type') : d)} ${str(o.mode)}`.toLowerCase(),
    sub = /cmy|subtract|减|颜料|paint|ink|印刷/.test(w),
    names = sub ? [['青', 'cyan', '#1fa6d6'], ['品红', 'magenta', '#d8237d'], ['黄', 'yellow', '#f6dd2b']]
      : [['红', 'red', '#e0322c'], ['绿', 'green', '#28a745'], ['蓝', 'blue', '#2456d6']],
    mix = sub
      ? {
          3: ['蓝', 'blue', '#2f3f9e'], 5: ['绿', 'green', '#3a9d48'], 6: ['红', 'red', '#d6352b'],
          7: ['黑', 'black', '#2a2624']
        }
      : {
          3: ['黄', 'yellow', '#f6dc34'], 5: ['品红', 'magenta', '#d63bb5'], 6: ['青', 'cyan', '#2cbcd2'],
          7: ['白', 'white', '#ffffff']
        },
    R = 82, g = 50, cs = [[-g, -g * 0.577], [g, -g * 0.577], [0, g * 1.155]];
  range(7, k => k + 1).forEach(q => {
    const m = [1, 2, 4].map(b => Boolean(q & b)), h = q & (q - 1) ? mix[q] : names[[1, 2, 4].indexOf(q)];
    S.path(regionPath(cs, R, m), { f: h[2] }, [-g - R, -g * 0.577 - R, g + R, g * 1.155 + R]);
  });
  cs.forEach(c => S.circle(...c, R, { s: C.sheet, w: 1.6 }));
  const lab = [
    [cs[0][0] - 28, cs[0][1] - 24, names[0], '#fff'], [cs[1][0] + 28, cs[1][1] - 24, names[1], sub ? '#fff' : '#fff'],
    [0, cs[2][1] + 40, names[2], sub ? '#2a2624' : '#fff'], [0, -52, mix[3], sub ? '#fff' : '#2a2624'],
    [-45, 27, mix[5], '#fff'], [45, 27, mix[6], sub ? '#fff' : '#2a2624'], [0, 2, mix[7], sub ? '#fff' : '#2a2624']
  ];
  lab.forEach(([x, y, h, f]) => S.text(x, y, tr(h[0], h[1]), { b: 700, f, z: tr('中', 'e') === 'e' ? 12 : 14 }));
  facts(S, [sub ? tr('颜料吸收光：越混越暗', 'pigments absorb light: mixing darkens')
    : tr('光相加：越混越亮', 'light adds up: mixing brightens')]);
  return true;
});
def('perspective vanishingpoint onepoint twopoint 透视 一点透视 两点透视 消失点 灭点', (d, o, S, key) => {
  const w = `${key} ${str(isObj(d) ? opt(d, 'points', 'type', 'n') : d)}`, two = /two|两|2/i.test(w), W2 = 460, hz = 0;
  S.path(`M0 0H${W2}`, { s: C.ink3, w: 1.6 });
  S.text(W2 - 2, -12, tr('视平线', 'horizon'), { a: 'r', z: 12, f: C.ink2 });
  const to = (p, v, t) => [p[0] + (v[0] - p[0]) * t, p[1] + (v[1] - p[1]) * t];
  if (two) {
    const L = [18, hz], R = [W2 - 18, hz],
      box = (x, y1, y2, tl, tr2, t) => {
        const a = [x, y1], b = [x, y2], a1 = to(a, L, tl), b1 = to(b, L, tl), a2 = to(a, R, tr2), b2 = to(b, R, tr2);
        [a, b].forEach(p => [L, R].forEach(v => S.path(`M${P(...p)}L${P(...v)}`, {
          s: C.rule2, w: 1, d: '4 4', l: 'back'
        })));
        S.poly([a, a1, b1, b], { f: t.soft, s: t.line, w: 2, j: 1 });
        S.poly([a, a2, b2, b], { f: C.sheet, s: t.line, w: 2, j: 1 });
      };
    box(210, 36, 128, 0.42, 0.36, I);
    box(300, -96, -24, 0.24, 0.42, A);
    [L, R].forEach((v, i) => {
      S.dot(...v, { r: 5.5, f: W.line });
      S.text(v[0], 18, `${tr('消失点', 'VP')} ${i + 1}`, { z: 12, b: 700, f: W.text, h: 1 });
    });
    S.grow(-10, -100, W2 + 10, 132);
  } else {
    const Vp = [230, hz],
      box = (x, y, bw, bh, t, tone2) => {
        const f = [[x, y], [x + bw, y], [x + bw, y + bh], [x, y + bh]], b = f.map(p => to(p, Vp, t));
        f.forEach(p => S.path(`M${P(...p)}L${P(...Vp)}`, { s: C.rule2, w: 1, d: '4 4', l: 'back' }));
        const side = x + bw < Vp[0] ? [1, 2] : x > Vp[0] ? [0, 3] : null,
          cap = y > hz ? [0, 1] : y + bh < hz ? [3, 2] : null;
        for (const e of [side, cap])
          if (e) S.poly([f[e[0]], b[e[0]], b[e[1]], f[e[1]]], { f: tone2.soft, s: tone2.line, w: 2, j: 1 });
        S.poly(f, { f: C.sheet, s: tone2.line, w: 2.2, j: 1 });
      };
    box(28, 40, 88, 74, 0.42, I);
    box(330, -98, 84, 66, 0.42, A);
    box(188, 62, 84, 56, 0.42, T);
    S.dot(...Vp, { r: 5.5, f: W.line });
    S.text(Vp[0], -15, tr('消失点', 'vanishing point'), { b: 700, f: W.text, h: 1 });
  }
  facts(S, [
    two ? tr('竖线保持竖直，两组水平线各奔一个消失点', 'verticals stay vertical; two sets of edges meet at two points')
      : tr('正面不变形，所有纵深线汇到一点', 'front faces keep their shape; depth lines meet at one point'),
    [tr('视平线以下', 'Below eye level'), tr('看得见顶面', 'you see the top')]
  ]);
  return true;
});
def('formation soccer football lineup footballformation 足球阵型 阵型 足球', (d, o, S) => {
  const src = isObj(d) ? Object.entries(d).filter(([, v]) => /^\d(\s*-\s*\d)+$/.test(str(v)))
      : (Array.isArray(d) ? d : [d]).map((v, i) => [i ? tr('客队', 'away') : '', v]),
    teams = src.map(([k, v]) => [str(k), str(v).split('-').map(Number)])
      .filter(sure(t => t[1].length > 1 && sum(t[1]) === 10))
      .slice(0, 2);
  if (!teams.length) return false;
  const names = list(opt(o, 'players', 'names', '球员') ?? []), W2 = 250, H = 360,
    L = (p, q = {}) => S.path(p, { s: K.line, w: 1.4, o: 0.75, ...q });
  S.rect(0, 0, W2, H, { f: K.soft, s: K.line, w: 1.8 });
  L(
    `M0 ${H / 2}H${W2}M${W2 / 2 - 34} ${H / 2}a34 34 0 1 0 68 0a34 34 0 1 0 -68 0M${W2 / 2 - 62} 0v50h124v-50M${W2 / 2 - 28} 0v18h56v-18M${W2 / 2 - 62} ${H}v-50h124v50M${W2 / 2 - 28} ${H}v-18h56v18`
  );
  let c = 0;
  teams.forEach(([, f], k) => {
    const t = k ? A : I, solo = teams.length === 1,
      y = q => { const v = solo ? H - 22 - q * (H - 70) : H - 18 - q * (H / 2 - 34); return k ? H - v : v; },
      put = (x, yy, n) => {
        S.circle(x, yy, solo ? 12.5 : 10.5, { f: t.line, s: C.sheet, w: 1.6 });
        S.text(x, yy, n, { z: solo ? 12 : 11, b: 700, f: C.sheet, l: 'plain' });
        const nm = names[c++];
        if (nm && solo) S.text(x, yy + 21, str(nm, 10), { z: 11.5, b: 600, h: 1 });
      };
    let no = 1;
    put(W2 / 2, y(0), no++);
    f.forEach((n, r) => range(n, i => put(
      W2 * (i + 1) / (n + 1) + (n > 1 ? (i - (n - 1) / 2) * 6 : 0), y((r + 1) / f.length * (solo ? 1 : 0.98)), no++
    )));
  });
  facts(
    S,
    teams.map(([k, f]) => [k || tr('阵型', 'Formation'), f.join('-')]).concat([[
      tr('从后往前', 'Back to front'), tr('后卫、中场、前锋', 'defence, midfield, attack')
    ]])
  );
  return true;
});
def('goban go baduk weiqi 围棋 棋形 打吃 围棋棋盘', (d, o, S) => {
  const s = of(d, o),
    at = v => {
      const m = /^([A-HJ-T])\s*(\d{1,2})$/i.exec(str(v));
      if (!m) return Array.isArray(v) ? v.map(num) : null;
      const c = 'ABCDEFGHJKLMNOPQRST'.indexOf(m[1].toUpperCase());
      return [c, Number(m[2]) - 1];
    },
    B = list(opt(s, 'black', 'b', '黑') ?? []).map(at).filter(sure(Boolean)),
    Wh = list(opt(s, 'white', 'w', '白') ?? []).map(at).filter(sure(Boolean)), far = Math.max(8, ...[...B, ...Wh].flat()) + 1,
    n = num(opt(s, 'size', 'n')) || (far <= 9 ? 9 : far <= 13 ? 13 : 19);
  if (!B.length && !Wh.length) return false;
  const U = n > 13 ? 20 : 27, m = new Map(), key = (x, y) => `${x},${y}`;
  B.forEach(([x, y]) => m.set(key(x, y), 1));
  Wh.forEach(([x, y]) => m.set(key(x, y), 2));
  const L = (n - 1) * U, Y = y => L - y * U;
  S.rect(-U * 0.7, -U * 0.7, L + U * 1.4, L + U * 1.4, { f: W.soft, s: W.line, w: 1.4, r: 4 });
  S.path(range(n, i => `M${i * U} 0v${L}M0 ${i * U}h${L}`).join(''), { s: C.ink2, w: 1 });
  const st = n === 19 ? [3, 9, 15] : n === 13 ? [3, 6, 9] : [2, 4, 6];
  S.path(
    st.flatMap(x => st.map(y => `M${x * U - 2.4} ${y * U}a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0`)).join(''),
    { f: C.ink2 }
  );
  range(n, i => {
    S.text(i * U, L + U * 0.7 + 12, 'ABCDEFGHJKLMNOPQRST'[i], { z: 11, f: C.ink2 });
    S.text(-U * 0.7 - 10, Y(i), i + 1, { z: 11, f: C.ink2 });
  });
  const seen = new Set(), atari = [];
  for (const [k0, c] of m) {
    if (seen.has(k0)) continue;
    const grp = [k0], lib = new Set();
    seen.add(k0);
    for (const k of grp) {
      const [x, y] = k.split(',').map(Number);
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (a < 0 || b < 0 || a >= n || b >= n) continue;
        const q = key(a, b);
        if (!m.has(q)) lib.add(q); else if (m.get(q) === c && !seen.has(q)) { seen.add(q); grp.push(q); }
      }
    }
    if (lib.size === 1) atari.push([c, [...lib][0], grp.length]);
  }
  for (const [k, c] of m) {
    const [x, y] = k.split(',').map(Number);
    S.circle(
      x * U, Y(y), U * 0.46, c === 1 ? { f: '#23201e', s: '#23201e', w: 1 } : { f: '#fbfaf6', s: '#23201e', w: 1.2 }
    );
  }
  atari.slice(0, 4).forEach(([, k]) => {
    const [x, y] = k.split(',').map(Number);
    S.path(`M${P(x * U - 5, Y(y) - 5)}l10 10m0 -10l-10 10`, { s: A.line, w: 2.6 });
  });
  facts(S, [
    atari.length > 0
      && tr(
        atari.map(([c, , g]) => `${c === 1 ? '黑' : '白'}方 ${g} 子只剩一口气`).join('；'),
        atari.map(([c, , g]) => `${c === 1 ? 'black' : 'white'}: ${g} stone${g > 1 ? 's' : ''} with one liberty`)
          .join('; ')
      ),
    atari.length > 0 && [tr('叉', 'Cross'), tr('最后一口气', 'the last liberty')]
  ]);
  return true;
});
