/** Data and probability: charts, distributions and the numbers read from them. */
import { C, P, TONES, atMost, clamp, facts, fmt, isNum, isObj, legend, list, measureTextWidth, node, num, nums, opt, pairs, range, str, sum, sure, ticks, toneAt, tr, vertices, wrapText } from './core.js';
import { Phi, choose, mean, phi, quantile, sd } from './math.js';
import { drawArea, drawCurve, frame } from './plane.js';
import { pictogramsFor } from './icons.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const pct = (x, d = 1) => `${fmt(x * 100, d)}%`;
const nice = (lo, hi, zero = true) => {
  const a = zero ? Math.min(0, lo) : lo, b = zero ? Math.max(0, hi) : hi, t = ticks(a, b || a + 1, 5), s = t.step;
  return [Math.floor(a / s + 1e-9) * s, Math.ceil(b / s - 1e-9) * s || s];
};
/** Axis name plus unit, e.g. 温度 (°C). */
const axis = (o, ...keys) => { const v = opt(o, ...keys); return typeof v === 'string' ? str(v) : ''; };
/** `axes: ["time s", "distance m"]` over measured points names the two axes, not the points. */
const axisNames = (d, o) => {
  const two = opt(o, 'axes') ?? (isObj(d) ? d.axes : undefined),
    points = isObj(d) ? Array.isArray(d.x) && Array.isArray(d.y)
      : Array.isArray(d) && d.every(q => Array.isArray(q) && q.length < 4 && isNum(num(q[0])) && isNum(num(q[1])));
  return points && Array.isArray(two) && two.length === 2 ? two.map(q => str(q)) : null;
};

/* --------------------------------------------------------------- series */
/** One value of a table: a blank is a gap, anything else must be a number. */
const cell = v => {
  if (v === null || v === undefined || /^\s*[-–—]?\s*$/.test(String(v))) return undefined;
  const n = num(v);
  if (!isNum(n)) throw new RangeError(`cannot read ${v}`);
  return n;
};
const LABELS = ['x', 'labels', 'categories', 'xAxis', 'axes', 'names', 'dimensions'];
function table(d, o) {
  const inside = isObj(d) ? LABELS.find(k => Array.isArray(d[k])) : undefined;
  let names = list(opt(o, ...LABELS) ?? d?.[inside] ?? []).map(q => str(q)), series = [];
  if (isObj(d)) {
    const e = Object.entries(d).filter(([k]) => k !== inside);
    if (e.every(([, v]) => !Array.isArray(v) && !isObj(v))) {
      names = e.map(q => q[0]);
      series = [['', e.map(q => cell(q[1]))]];
    } else if (e.every(([, v]) => isObj(v))) {
      names = [...new Set(e.flatMap(([, v]) => Object.keys(v)))];
      series = e.map(([k, v]) => [k, names.map(n => cell(v[n]))]);
    } else
      series = e.map(([k, v]) => [k, list(v).map(q => (Array.isArray(q) ? q.map(cell) : cell(q)))]);
  } else {
    const rows = list(d);
    if (rows.every(r => !Array.isArray(r) && !isObj(r) && isNum(num(r))))
      series = [['', rows.map(num)]];
    else if (Array.isArray(rows[0]) && rows[0].length > 2 && rows[0].slice(1).every(q => !isNum(num(q)))) {
      const [head, ...body] = rows;
      names = body.map(r => str(r[0]));
      series = head.slice(1).map((h, i) => [str(h), body.map(r => cell(r[i + 1]))]);
    } else {
      const p = pairs(rows);
      names = p.map(q => str(q[0]));
      const width = Math.max(...p.map(q => q.length)) - 1;
      series = range(width, i => ['', p.map(q => cell(q[i + 1]))]).filter(s => s[1].some(isNum));
    }
  }
  return { names, series: series.filter(s => s[1].length).filter(atMost(6)) };
}
def('columns bar bars barplot column-chart barchart bargraph 柱状图 条形图', (d, o, S) => {
  const { names, series } = table(d, o);
  if (!series.length) return false;
  const n = Math.max(...series.map(s => s[1].length)), all = series.flatMap(s => s[1]).filter(isNum);
  if (!all.length) return false;
  const stacked = Boolean(opt(o, 'stacked', 'stack')),
    tops = stacked ? range(n, i => sum(series.map(s => s[1][i] || 0))) : all,
    [lo, hi] = nice(Math.min(0, ...all), Math.max(...tops));
  const slot = clamp(420 / n, 34, 88), W = slot * n,
    fr = frame(S, { x: [0, n], y: [lo, hi], w: W, h: 220, box: 1, xt: false, yl: axis(o, 'unit', 'y', 'yl') });
  // What each column counts stands under it as a small picture, and the one the tutor points at is coloured.
  const icons = pictogramsFor(names), low = icons ? 26 : 0, focus = opt(o, 'highlight', 'focus', 'emphasis', '重点'),
    hot = i =>
      focus !== undefined
        && list(focus).some(q => str(q) === names[i] || (isNum(q) && !names.includes(String(q)) && q === i));
  const k = stacked ? 1 : series.length, bw = Math.min(k === 1 ? 43 : 26, (slot * 0.74 - 2 * (k - 1)) / k), zero = fr.Y(0);
  const solo = series.length === 1 && !stacked;
  const peak = Math.max(...all), highlight = solo && focus === undefined && n > 1 && peak > 0 && all.filter(v => v === peak).length === 1;
  range(n, i => {
    let base = 0;
    series.forEach(([, v], j) => {
      const y = v[i];
      if (!isNum(y)) return;
      const cx = slot * (i + 0.5), x = stacked ? cx - bw / 2 : cx - (k * bw + 2 * (k - 1)) / 2 + j * (bw + 2),
        a = fr.Y(stacked ? base : 0), b = fr.Y((stacked ? base : 0) + y);
      base += y;
      const marked = series.length === 1 && (hot(i) || (highlight && y === peak));
      const t = marked ? TONES.accent : toneAt(j), h = Math.abs(a - b) - (stacked && j ? 2 : 0),
        r = stacked && series.slice(j + 1).some(q => q[1][i] > 0) ? 0 : Math.min(4, h, bw / 2);
      if (h > 0.5)
        S.path(
          y >= 0
            ? `M${P(x, b + h)}V${P(b + r)}Q${P(x, b)} ${P(x + r, b)}H${P(x + bw - r)}Q${P(x + bw, b)} ${P(x + bw, b + r)}V${P(b + h)}Z`
            : `M${P(x, a)}V${P(b - r)}Q${P(x, b)} ${P(x + r, b)}H${P(x + bw - r)}Q${P(x + bw, b)} ${P(x + bw, b - r)}V${P(a)}Z`,
          { f: t.line, o: solo && !marked ? 0.84 : 1 }
        );
      if (solo) S.text(cx, y >= 0 ? b - 12 : b + 12, fmt(y),
        { z: marked ? 15 : 13, b: 700, f: marked ? t.text : C.head, h: true });
    });
    if (icons?.[i]) S.icon(icons[i], slot * (i + 0.5), fr.h + 19, 24);
    S.para(slot * (i + 0.5), fr.h + 17 + low, names[i] ?? String(i + 1), slot - 4, {
      z: icons ? 12.5 : 11.5, f: C.ink2, n: 2, lh: 13
    });
  });
  if (lo < 0) S.path(`M${P(0, zero)}H${P(W)}`, { s: C.ink3, w: 1.2 });
  if (series.length > 1) legend(S, W / 2, fr.h + 48 + low, series.map((s, i) => [s[0] || `${i + 1}`, toneAt(i)]));
  return true;
});
def('lines linechart line plot trend 折线图 折线 趋势图 走势图', (d, o, S) => {
  const two = axisNames(d, o), { names, series } = table(d, two ? { ...o, axes: undefined } : o);
  if (!series.length) return false;
  const pts = series.map(([k, v]) => [k, v.map((q, i) => (Array.isArray(q) ? q : [i, q])).filter(p => p.every(isNum))])
    .filter(q => q[1].length > 1);
  if (!pts.length) return false;
  const numericX = names.length && names.every(q => isNum(num(q)) && /^[-−+\d.\s]+$/.test(q)),
    xs = numericX ? names.map(num) : null;
  if (xs) pts.forEach(q => q[1].forEach(p => { p[0] = xs[p[0]] ?? p[0]; }));
  const X = pts.flatMap(q => q[1].map(p => p[0])), Y = pts.flatMap(q => q[1].map(p => p[1])), lo = Math.min(...Y),
    hi = Math.max(...Y), zero = lo >= 0 && lo < hi * 0.55, [ya, yb] = nice(lo, hi, zero || lo < 0), x0 = Math.min(...X),
    x1 = Math.max(...X), cat = names.length && !xs;
  const fr = frame(S, {
    x: [x0, x1], y: [ya, yb], w: 400, h: 220, box: 1, zero: 1, xl: two?.[0] || axis(o, 'xl', 'xName'),
    yl: two?.[1] || axis(o, 'unit', 'y', 'yl'),
    ...(cat ? { xt: names.map((n, i) => [i, n]).filter((_, i) => i % Math.ceil(names.length / 9) === 0) } : {})
  });
  const ends = pts.map(([k, p], i) => {
    const t = toneAt(i), q = p.map(a => [fr.X(a[0]), fr.Y(a[1])]);
    // Only fill a series against a visible zero and ordered positions.
    if (pts.length === 1 && ya <= 0 && yb >= 0 && q.every(([x], j) => !j || x > q[j - 1][0]))
      S.path(`${vertices(q)}V${P(fr.Y(0))}H${P(q[0][0])}Z`, { f: t.line, o: 0.12, l: 'back' });
    S.line(q, { s: t.line, w: pts.length === 1 ? 3 : 2.5 });
    if (p.length <= 14) q.forEach(a => S.dot(...a, { f: t.line, r: 3.8 }));
    return { k, t, x: q.at(-1)[0], y: q.at(-1)[1], v: p.at(-1)[1] };
  })
    .sort((a, b) => a.y - b.y);
  if (pts.length > 1) {
    ends.forEach((e, i) => { if (i && e.y < ends[i - 1].ly + 15) e.ly = ends[i - 1].ly + 15; else e.ly = e.y; });
    ends.forEach(e => {
      if (Math.abs(e.ly - e.y) > 3) S.path(`M${P(e.x + 5, e.y)}L${P(e.x + 13, e.ly)}`, { s: e.t.line, w: 1 });
      S.text(e.x + 15, e.ly, e.k, { a: 'l', z: 12, b: 600, f: e.t.text });
    });
  } else {
    const p = pts[0][1], top = p.reduce((a, b) => (b[1] > a[1] ? b : a)),
      low = p.reduce((a, b) => (b[1] < a[1] ? b : a));
    for (const q of new Set([top, low, p.at(-1)]))
      S.label(fr.X(q[0]), fr.Y(q[1]), fmt(q[1]), { z: 13, b: 700, f: TONES.info.text, p: q === low ? 's' : 'n' });
  }
  return true;
});
def('scatter regression correlation 散点图 回归 相关', (d, o, S) => {
  const raw = isObj(d) && Array.isArray(d.x) ? d.x.map((x, i) => [x, d.y?.[i]]) : pairs(d),
    p = raw.map(q => [num(q[0]), num(q[1]), str(q[2])]).filter(sure(q => isNum(q[0]) && isNum(q[1])));
  if (p.length < 2) return false;
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]), mx = mean(xs), my = mean(ys),
    sxy = sum(p.map(q => (q[0] - mx) * (q[1] - my))), sxx = sum(xs.map(x => (x - mx) ** 2)),
    syy = sum(ys.map(y => (y - my) ** 2)), k = sxy / sxx, b = my - k * mx, r = sxy / Math.sqrt(sxx * syy);
  const pad = (a, z) => { const g = (z - a || 1) * 0.1; return [a >= 0 && a - g < 0 ? 0 : a - g, z + g]; },
    X = pad(Math.min(...xs), Math.max(...xs)), Y = pad(Math.min(...ys), Math.max(...ys)), two = axisNames(d, o),
    fr = frame(S, {
      x: X, y: Y, w: 380, h: 240, box: 1, xl: two?.[0] || axis(o, 'x', 'xl'), yl: two?.[1] || axis(o, 'y', 'yl')
    });
  const fit = opt(o, 'fit', 'line', 'regression') !== false && isNum(k) && p.length > 2;
  if (fit) {
    const f = x => k * x + b;
    if (opt(o, 'residuals', '残差'))
      p.forEach(q => S.line([[fr.X(q[0]), fr.Y(q[1])], [fr.X(q[0]), fr.Y(f(q[0]))]], {
        s: TONES.warn.line, w: 1.2, d: '3 3'
      }));
    drawCurve(S, fr, f, { s: TONES.accent.line, w: 2 });
  }
  p.forEach(q => {
    S.dot(fr.X(q[0]), fr.Y(q[1]), { f: TONES.info.line, r: 4.6 });
    if (q[2]) S.label(fr.X(q[0]), fr.Y(q[1]), q[2], { z: 11.5, f: C.ink2 });
  });
  if (fit)
    facts(S, [
      [tr('回归线', 'Fit'), `y = ${fmt(k, 3)}x ${b < 0 ? '−' : '+'} ${fmt(Math.abs(b), 2)}`], ['r', fmt(r, 3)],
      ['R²', fmt(r * r, 3)], ['n', fmt(p.length)]
    ]);
  return true;
});
def('hist histogram distribution 直方图', (d, o, S) => {
  const v = nums(isObj(d) ? opt(d, 'data', 'values') : d).sort((a, b) => a - b);
  if (v.length < 3) return false;
  const lo = v[0], hi = v.at(-1), want = num(opt(o, 'bins', 'n')) || Math.ceil(Math.log2(v.length)) + 1,
    t = ticks(lo, hi, clamp(want, 3, 14)), w = num(opt(o, 'width', 'binWidth')) ?? t.step;
  if (!(w > 0) || !isNum(w) || Math.abs(lo / w) > 1e12) return false;
  const a = Math.floor(lo / w + 1e-9) * w, bin = x => Math.max(0, Math.floor((x - a) / w + 1e-9)), n = bin(hi) + 1;
  if (!Number.isSafeInteger(n) || n > 40) return false;
  const bins = Array(n).fill(0);
  v.forEach(x => { bins[bin(x)]++; });
  const m = bins.length,
    fr = frame(S, {
      x: [a, a + m * w], y: nice(0, Math.max(...bins)), w: clamp(m * 46, 240, 420), h: 200, box: 1,
      xt: range(m + 1, i => a + i * w).filter((_, i) => i % Math.ceil(m / 10) === 0), xl: axis(o, 'unit', 'x', 'xl'),
      yl: tr('频数', 'Count')
    }),
    bw = fr.w / m;
  bins.forEach((c, i) => {
    if (!c) return;
    const top = fr.Y(c), height = fr.h - top;
    S.rect(i * bw + 1, top, bw - 2, height, { f: TONES.info.line, o: 0.21 });
    S.rect(i * bw + 1, top, bw - 2, Math.min(height, 4), { f: TONES.info.line });
    if (measureTextWidth(String(c), 12) + 2 < bw)
      S.text((i + 0.5) * bw, top - 11, c, { z: 13, b: 700, f: TONES.info.text, h: true });
  });
  const avg = mean(v), mid = quantile(v, 0.5);
  if (v.length <= 81) S.probe(tr('从小到大', 'Sorted'), v.map((x, i) => {
    const count = bins[bin(x)];
    return [fr.X(x), fr.Y(count), tr(`第 ${i + 1} 个 · ${fmt(x)}，同组 ${count} 个`, `#${i + 1} · ${fmt(x)}, ${count} in bin`), fr.X(x), fr.h];
  }), Math.floor(v.length / 2), 'rank');
  S.line([[fr.X(avg), -26], [fr.X(avg), fr.h]], { s: TONES.accent.line, w: 2, d: '5 4' });
  S.text(fr.X(avg), -38, tr('平均 ', 'Mean ') + fmt(avg, 2), { z: 12, b: 600, f: TONES.accent.text, h: 1 });
  facts(S, [
    ['n', fmt(v.length)], [tr('平均数', 'Mean'), fmt(avg, 2)], [tr('中位数', 'Median'), fmt(mid, 2)],
    [tr('标准差', 'SD'), fmt(sd(v), 2)]
  ]);
  return true;
});
def('box boxplot quartile quartiles 箱线图 四分位', (d, o, S) => {
  const groups = (isObj(d) ? Object.entries(d)
    : Array.isArray(d?.[0]) && d[0].length > 2
    ? d.map((q, i) => (typeof q[0] === 'string' && isNaN(Number(q[0])) ? [q[0], Array.isArray(q[1]) ? q[1] : q.slice(1)]
        : [String(i + 1), q]))
    : [['', d]]).map(([k, q]) => [k, nums(q).sort((a, b) => a - b)])
    .filter(sure(q => q[1].length > 3))
    .filter(atMost(10));
  if (!groups.length) return false;
  const all = groups.flatMap(q => q[1]), g = (Math.max(...all) - Math.min(...all) || 1) * 0.06, row = 62,
    fr = frame(S, {
      x: [Math.min(...all) - g, Math.max(...all) + g], y: [0, 1], w: 420, h: groups.length * row, box: 1, yt: false,
      xl: axis(o, 'unit', 'x', 'xl')
    });
  groups.forEach(([k, v], i) => {
    const y = row * (i + 0.5), [q1, q2, q3] = [0.25, 0.5, 0.75].map(q => quantile(v, q)), iqr = q3 - q1,
      inside = v.filter(x => x >= q1 - 1.5 * iqr && x <= q3 + 1.5 * iqr), a = inside[0], b = inside.at(-1), X = fr.X,
      t = toneAt(i);
    S.path(
      `M${P(X(a), y)}H${P(X(q1))}M${P(X(q3), y)}H${P(X(b))}M${P(X(a), y - 7)}V${P(y + 7)}M${P(X(b), y - 7)}V${P(y + 7)}`,
      { s: C.ink2, w: 1.5 }
    );
    S.rect(X(q1), y - 13, X(q3) - X(q1), 26, { f: t.soft, s: t.line, w: 1.5, r: 3 });
    S.path(`M${P(X(q2), y - 13)}V${P(y + 13)}`, { s: t.line, w: 3 });
    const outliers = [...new Set(v.filter(x => x < a || x > b))];
    let lastOutlier = -Infinity;
    outliers.forEach(x => {
      S.dot(X(x), y, { f: TONES.danger.line, open: 1 });
      const room = measureTextWidth(fmt(x), 12) / 2 + 2;
      if (X(x) - room > lastOutlier) {
        S.text(X(x), y - 14, fmt(x), { z: 12, f: C.ink2 });
        lastOutlier = X(x) + room;
      }
    });
    if (groups.length === 1 && v.length <= 81) S.probe(tr('从小到大', 'Sorted'), v.map((x, j) => [
      X(x), y, `#${j + 1} · ${fmt(x)}  ${x < a || x > b ? tr('离群值', 'outlier') : x === q2 ? tr('中位数', 'median') : ''}`.trim()
    ]), Math.floor(v.length / 2), 'rank');
    if (k) S.text(-10, y, k, { a: 'r', b: 600, z: 12.5 });
    if (groups.length < 4) {
      const labels = [];
      for (const [x, n] of [[q2, 1], [a, 0], [b, 0], [q1, 0], [q3, 0]]) {
        const px = X(x), half = measureTextWidth(fmt(x, 2), 11) / 2 + 4;
        if (labels.some(([cx, r]) => Math.abs(cx - px) < half + r)) continue;
        S.text(px, y + 23, fmt(x, 2), { z: 11, b: n ? 700 : 0, f: n ? t.text : C.ink2 });
        labels.push([px, half]);
      }
    }
  });
  if (groups.length === 1) {
    const v = groups[0][1], [q1, q2, q3] = [0.25, 0.5, 0.75].map(q => quantile(v, q));
    facts(S, [['Q1', fmt(q1, 2)], [tr('中位数', 'Median'), fmt(q2, 2)], ['Q3', fmt(q3, 2)], ['IQR', fmt(q3 - q1, 2)]]);
  }
  return true;
});

/* -------------------------------------------------------- distributions */
def('normal gaussian normaldistribution 正态分布', (d, o, S) => {
  if (typeof d === 'string') {
    const notation = /^N\s*\(\s*([+-]?[\d.]+)\s*[,，]\s*([\d.]+)\s*(?:\^\s*2|²)\s*\)$/i.exec(d.trim());
    if (notation) d = [Number(notation[1]), Number(notation[2])];
  }
  const v = nums(isObj(d) ? [opt(d, 'mean', 'mu') ?? 0, opt(d, 'sd', 'sigma') ?? 1] : d), mu = v[0] ?? 0,
    s = v[1] ?? 1,
    shade = Array.isArray(d) && d.length > 2 ? d.slice(2)
      : [].concat(opt(o, 'shade', 'between', 'area', 'range') ?? opt(o, 'P', 'p') ?? []);
  if (!(s > 0) || (Array.isArray(d) && (!isNum(num(d[0])) || !isNum(num(d[1]))))) return false;
  const inf = q => (q === null || q === undefined || /^-|−/.test(String(q)) && /inf|∞/.test(String(q)) ? -Infinity
      : /inf|∞/.test(String(q)) ? Infinity
      : num(q)),
    a = shade.length ? inf(shade[0]) : null, b = shade.length > 1 && shade[1] != null ? inf(shade[1]) : shade.length ? Infinity : null,
    f = x => phi((x - mu) / s) / s;
  if (shade.length && (a === null || b === null || a >= b || (a === -Infinity && b === Infinity))) return false;
  const fr = frame(S, {
    x: [mu - 3.7 * s, mu + 3.7 * s], y: [0, f(mu) * 1.12], w: 440, h: 190, box: 1, yt: false, grid: false,
    xt: range(7, i => { const x = mu + (i - 3) * s; return [x, fmt(x, 2)]; })
  });
  range(7, i => {
    const x = mu + (i - 3) * s;
    S.line([[fr.X(x), fr.Y(f(x))], [fr.X(x), fr.h]], { s: C.rule2, w: 1, d: i === 3 ? 0 : '4 3', k: 0.2, l: 'back' });
  });
  if (a === null) S.probe(tr('左侧面积', 'Area to the left'), range(75, i => {
    const z = (i - 37) / 10, x = mu + s * z;
    return [fr.X(x), fr.Y(f(x)), `P(X ≤ ${fmt(x)}) = ${pct(Phi(z), 2)}`, fr.X(x), fr.h];
  }), 37, '', 'area');
  if (a !== null) {
    const A = Math.max(a, fr.xa), B = Math.min(b, fr.xb);
    if (A >= B) return false;
    drawArea(S, fr, f, A, B, { f: TONES.accent.line, o: 0.24 });
    const p = Phi((b - mu) / s) - Phi((a - mu) / s);
    S.label(
      fr.X(clamp((A + B) / 2, mu - 2 * s, mu + 2 * s)), fr.Y(f(clamp((A + B) / 2, mu - 1.4 * s, mu + 1.4 * s)) * 0.45),
      pct(p, 2), { b: 700, z: 14, f: TONES.accent.text, g: 0, p: 'n' }
    );
    facts(S, [
      ['μ', fmt(mu)], ['σ', fmt(s)],
      [
        Number.isFinite(a) && Number.isFinite(b) ? `P(${fmt(a)} < X < ${fmt(b)})`
          : Number.isFinite(b) ? `P(X < ${fmt(b)})`
          : `P(X > ${fmt(a)})`,
        fmt(p, 4)
      ],
      ...(Number.isFinite(a) && !Number.isFinite(b) ? [['z', fmt((a - mu) / s, 2)]]
        : Number.isFinite(b) && !Number.isFinite(a) ? [['z', fmt((b - mu) / s, 2)]]
        : [])
    ]);
  } else {
    [[1, '68.3%'], [2, '95.4%'], [3, '99.7%']].forEach(([k, label], i) => {
      const y = fr.h + 39 + i * 25, x1 = fr.X(mu - k * s), x2 = fr.X(mu + k * s), t = toneAt(i);
      S.rect(x1, y - 11, x2 - x1, 22, { f: t.soft, r: 4 });
      S.path(`M${P(x1, y - 9)}v18M${P(x2, y - 9)}v18`, { s: t.line, w: 2 });
      S.text(fr.X(mu), y, [[`±${k === 1 ? '' : k}σ`], [label, { b: 750, dx: 9 }]], { z: 13, b: 500, f: t.text });
    });
    S.tag('data-vref="shade"', () => drawArea(S, fr, f, mu - s, mu + s, { f: TONES.info.line, o: 0.16 }));
  }
  drawCurve(S, fr, f, { s: TONES.info.line, w: 2.9 });
  return true;
});
function discrete(S, ps, first, name, info, mark) {
  const top = Math.max(...ps), keep = ps.map((p, i) => [first + i, p]).filter(([, p]) => p > top * 0.004),
    n = keep.length, slot = clamp(420 / n, 15, 46),
    fr = frame(S, { x: [0, n], y: nice(0, top), w: slot * n, h: 200, box: 1, xt: false, xl: name, yl: 'P(X = k)' }),
    bw = Math.min(24, slot - 2);
  keep.forEach(([k, p], i) => {
    const on = mark?.(k);
    S.rect(slot * (i + 0.5) - bw / 2, fr.Y(p), bw, fr.h - fr.Y(p), {
      f: on ? TONES.accent.line : TONES.info.line, o: mark && !on ? 0.42 : 1, r: Math.min(3, bw / 4)
    });
    if (n < 14 || k % Math.ceil(n / 12) === 0) S.text(slot * (i + 0.5), fr.h + 14, k, { z: 11, f: C.ink2 });
    if (n < 12) S.text(slot * (i + 0.5), fr.Y(p) - 9, fmt(p, 3), { z: 10.5, f: C.ink2 });
  });
  facts(S, info);
  return true;
}
const target = o => {
  const q = opt(o, 'k', 'at', 'P', 'p_of', 'range', 'between');
  if (q === undefined) return null;
  const m = /^\s*([<>≤≥]=?)\s*(\d+)/.exec(String(q));
  if (m) {
    const k = Number(m[2]), op = m[1];
    return {
      test: x => (op === '<' ? x < k : op === '>' ? x > k : /^(<=|≤)/.test(op) ? x <= k : x >= k),
      text: `X ${op.replace('<=', '≤').replace('>=', '≥')} ${k}`
    };
  }
  const v = nums(q);
  return v.length > 1 ? { test: x => x >= v[0] && x <= v[1], text: `${v[0]} ≤ X ≤ ${v[1]}` }
    : v.length ? { test: x => x === v[0], text: `X = ${v[0]}` }
    : null;
};
def('binomial 二项分布', (d, o, S) => {
  const v = nums(isObj(d) ? [d.n, d.p] : d), n = clamp(Math.round(v[0] ?? 10), 1, 200), p = clamp(v[1] ?? 0.5, 0, 1),
    ps = range(n + 1, k => Math.exp(
      sum(range(k, i => Math.log((n - i) / (i + 1)))) + (k ? k * Math.log(p) : 0)
        + (n - k ? (n - k) * Math.log(1 - p) : 0)
    )),
    t = target(o);
  return discrete(
    S, ps, 0, tr('成功次数 k', 'Successes k'),
    [
      ['n', fmt(n)], ['p', fmt(p)], [tr('期望', 'Mean'), fmt(n * p, 2)],
      [tr('标准差', 'SD'), fmt(Math.sqrt(n * p * (1 - p)), 2)],
      t && [`P(${t.text})`, fmt(sum(ps.filter((_, k) => t.test(k))), 4)]
    ],
    t?.test
  );
});
def('poisson 泊松 泊松分布', (d, o, S) => {
  const L = num(isObj(d) ? opt(d, 'lambda', 'λ', 'mean') : [].concat(d)[0]) ?? 3,
    n = Math.ceil(L + 5 * Math.sqrt(L) + 3), ps = [];
  if (!(L > 0 && L <= 200)) return false;
  let p = Math.exp(-L);
  for (let k = 0; k <= n; k++) { ps.push(p); p *= L / (k + 1); }
  const t = target(o);
  return discrete(
    S, ps, 0, tr('发生次数 k', 'Events k'),
    [
      ['λ', fmt(L)], [tr('标准差', 'SD'), fmt(Math.sqrt(L), 2)],
      t && [`P(${t.text})`, fmt(sum(ps.filter((_, k) => t.test(k))), 4)]
    ],
    t?.test
  );
});

/* ---------------------------------------------------------- composition */
def('pie donut share proportion 饼图 占比', (d, o, S) => {
  // "3:4" and "3:4=x:10" are ratios, not shares of a whole.
  if (typeof d === 'string' && /^[\s\d.]+[:：]/.test(d)) return false;
  const given = pairs(d).map(q => [str(q[0]), num(q[1])]).filter(sure(q => q[1] >= 0)).filter(atMost(40)),
    all = sum(given.map(q => q[1])), unit = str(opt(o, 'unit') ?? '');
  if (!all) return false;
  // A ninth colour would look like one of the eight, so the smallest parts share a slice and are listed below.
  const bySize = [...given].sort((p, q) => q[1] - p[1]),
    small = new Set(given.length > 8 ? bySize.slice(7) : bySize.filter(q => !q[1])),
    e = given.filter(q => !small.has(q)), rest = sum([...small].map(q => q[1]));
  if (rest) e.push([tr('其他', 'Other'), rest]);
  const R = 96, r = 57, most = e.reduce((p, q) => (q[1] > p[1] ? q : p)), other = i => (rest && i === e.length - 1);
  let a = -Math.PI / 2;
  e.forEach(([k, v], i) => {
    const t = other(i) ? TONES.neutral : toneAt(i), da = v / all * 2 * Math.PI, m = a + da / 2, share = v / all,
      gap = e.length > 1 ? 0.012 : 0, big = da > Math.PI ? 1 : 0,
      at = (q, ang) => P(q * Math.cos(ang), q * Math.sin(ang));
    if (e.length === 1)
      S.circle(0, 0, (R + r) / 2, { s: t.line, w: R - r });
    else
      S.path(
        `M${at(R, a + gap)}A${R} ${R} 0 ${big} 1 ${at(R, a + da - gap)}L${at(r, a + da - gap * 1.6)}A${r} ${r} 0 ${big} 0 ${at(r, a + gap * 1.6)}Z`,
        { f: t.line, o: 0.92 }, [-R, -R, R, R]
      );
    if (share > 0.075 && e[i] !== most)
      S.text((R + r) / 2 * Math.cos(m), (R + r) / 2 * Math.sin(m), pct(share, 0), { b: 700, f: C.sheet, z: 12.5 });
    const right = Math.cos(m) >= -0.01, x = (R + 12) * Math.cos(m), y = (R + 12) * Math.sin(m);
    e[i].spot = {
      x, y, right, i, text: `${k}  ${fmt(v)}${unit}`, thin: share <= 0.075 ? pct(share, 1) : ''
    };
    a += da;
  });
  // The hole holds what the picture is about: the largest share.
  const name = wrapText(most[0], 2 * r - 22, 12.5, 2);
  S.text(0, name.length > 1 ? -14 : -8, pct(most[1] / all, 0), { z: 27, b: 700 });
  name.forEach((l, i) => S.text(0, (name.length > 1 ? 12 : 17) + i * 15, l, { z: 12.5, f: C.ink2 }));
  for (const side of [true, false]) {
    const col = e.map(q => q.spot).filter(q => q.right === side).sort((p, q) => p.y - q.y);
    col.forEach((q, i) => { q.ly = i ? Math.max(q.y, col[i - 1].ly + 17) : q.y; });
    const over = (col.at(-1)?.ly || 0) - R - 14;
    if (over > 0)
      for (let i = col.length - 1; i >= 0; i--) col[i].ly = Math.min(col[i].ly, (col[i + 1]?.ly ?? R + 31) - 17);
    col.forEach(q => {
      const x = (R + 22) * (side ? 1 : -1);
      S.path(
        `M${P(q.x * 0.93, q.y * 0.93)}L${P(q.x, q.y)}L${P(x, q.ly)}`,
        { s: (other(q.i) ? TONES.neutral : toneAt(q.i)).line, w: 1.1 }, [q.x, q.y, x, q.ly]
      );
      S.text(x + (side ? 5 : -5), q.ly, q.text + (q.thin ? `  ${q.thin}` : ''), { a: side ? 'l' : 'r', z: 12.5 });
    });
  }
  const told = given.filter(q => small.has(q));
  if (told.length) facts(S, [[tr('其他', 'Other'), told.map(([k, v]) => `${k} ${fmt(v)}${unit}`).join(tr('、', ', '))]]);
  return true;
});
def('radar spider spiderchart 雷达图', (d, o, S) => {
  const { names, series } = table(d, o), n = names.length || series[0]?.[1].length;
  if (!n || n < 3 || n > 12 || series.some(s => s[1].length !== n || !s[1].every(isNum))) return false;
  const max = num(opt(o, 'max')) || nice(0, Math.max(...series.flatMap(s => s[1]).filter(isNum)))[1], R = 104,
    at = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [r * Math.cos(a), r * Math.sin(a)]; };
  S.path(
    [1, 2, 3, 4].map(k => `M${range(n, i => P(...at(i, R * k / 4))).join('L')}Z`).join('')
      + range(n, i => `M0 0L${P(...at(i, R))}`).join(''),
    { s: C.rule2, w: 1, l: 'back' }, [-R, -R, R, R]
  );
  series.forEach(([, v], j) => {
    const t = toneAt(j), p = range(n, i => at(i, R * clamp((v[i] || 0) / max, 0, 1.05)));
    S.path(`M${p.map(q => P(...q)).join('L')}Z`, { f: t.line, o: 0.14 });
    S.line([...p, p[0]], { s: t.line, w: 2.1 });
    p.forEach(q => S.dot(...q, { f: t.line, r: 3.6 }));
  });
  range(n, i => {
    const [x, y] = at(i, R + 13), v = series.length === 1 ? `  ${fmt(series[0][1][i])}` : '';
    S.text(x, y + (Math.abs(x) < 4 ? (y < 0 ? -2 : 4) : 0), `${names[i] ?? i + 1}${v}`, {
      z: 12.5, a: Math.abs(x) < 4 ? 'm' : x > 0 ? 'l' : 'r'
    });
  });
  if (series.length > 1) legend(S, 0, R + 44, series.map((s, i) => [s[0] || String(i + 1), toneAt(i)]));
  return true;
});
def('waterfall bridge-chart 瀑布图', (d, o, S) => {
  const e = pairs(d).map(q => [str(q[0]), num(q[1])]).filter(sure(q => isNum(q[1]))).filter(atMost(14));
  if (e.length < 2) return false;
  let run = 0;
  const bars = e.map(([k, v], i) => {
    const isTotal = i === 0 || /总|合计|期末|余额|total|end|net|final/i.test(k);
    if (isTotal && i) { const b = { k, a: 0, b: run, total: true, v: run }; return b; }
    const a = i ? run : 0;
    run = (i ? run : 0) + v;
    return { k, a, b: run, v, total: i === 0 };
  });
  if (!bars.at(-1).total) bars.push({ k: tr('结果', 'Result'), a: 0, b: run, v: run, total: true });
  const [lo, hi] = nice(Math.min(...bars.map(b => Math.min(b.a, b.b))), Math.max(...bars.map(b => Math.max(b.a, b.b)))),
    slot = clamp(440 / bars.length, 46, 76),
    fr = frame(S, {
      x: [0, bars.length], y: [lo, hi], w: slot * bars.length, h: 210, box: 1, xt: false, yl: axis(o, 'unit')
    }),
    bw = 24;
  bars.forEach((b, i) => {
    const x = slot * (i + 0.5) - bw / 2, y1 = fr.Y(Math.max(b.a, b.b)), h = Math.abs(fr.Y(b.a) - fr.Y(b.b)),
      t = b.total ? TONES.info : b.v >= 0 ? TONES.ok : TONES.danger;
    S.rect(x, y1, bw, Math.max(1.5, h), { f: t.line, r: 2.5 });
    if (i + 1 < bars.length) S.path(`M${P(x + bw + 1, fr.Y(b.b))}H${P(x + slot - 1)}`, { s: C.ink3, w: 1, d: '3 3' });
    S.text(x + bw / 2, y1 - 9, b.total ? fmt(b.v) : `${b.v >= 0 ? '+' : ''}${fmt(b.v)}`, {
      z: 12, b: 600, f: b.total ? C.head : t.text
    });
    S.para(x + bw / 2, fr.h + 16, b.k, slot - 6, { z: 11.5, f: C.ink2, n: 2, lh: 13 });
  });
  return true;
});
def('funnel 漏斗图', (d, o, S) => {
  const e = pairs(d).map(q => [str(q[0]), num(q[1])]).filter(sure(q => q[1] > 0)).filter(atMost(10));
  if (e.length < 2) return false;
  const W = 300, H = 40, max = Math.max(...e.map(q => q[1]));
  e.forEach(([k, v], i) => {
    const w = Math.max(16, W * v / max), y = i * (H + 22);
    S.rect(-w / 2, y, w, H, { f: TONES.info.line, o: 0.95 - i * 0.55 / e.length, r: 5 });
    const inside = w > measureTextWidth(fmt(v), 13) + 18;
    S.text(inside ? 0 : w / 2 + 8, y + H / 2, fmt(v), { b: 700, a: inside ? 'm' : 'l', f: inside ? C.sheet : C.head });
    S.text(-W / 2 - 14, y + H / 2, k, { a: 'r', b: 600 });
    if (i) { S.text(0, y - 11, `↓ ${pct(v / e[i - 1][1])}`, { z: 12, f: C.ink2 }); }
  });
  facts(S, [[tr('总转化率', 'Overall'), pct(e.at(-1)[1] / e[0][1], 2)]]);
  return true;
});
def('treemap 矩形树图', (d, o, S) => {
  const e = pairs(d)
      .map(q => [str(q[0]), num(q[1])])
      .filter(sure(q => q[1] > 0))
      .sort((a, b) => b[1] - a[1])
      .filter(atMost(24)),
    all = sum(e.map(q => q[1]));
  if (!all) return false;
  const place = (items, x, y, w, h) => {
    if (!items.length) return;
    if (items.length === 1) {
      const [[k, v, i]] = items, t = toneAt(i);
      S.rect(x + 1, y + 1, w - 2, h - 2, { f: t.soft, s: t.line, w: 1.1, r: 4 });
      const wide = w > 46 && h > 30;
      if (wide) {
        const p = S.para(x + w / 2, y + h / 2 - (h > 44 ? 9 : 0), k, w - 10, { b: 600, f: t.text, n: 2, z: 12.5 });
        if (h > 44) S.text(x + w / 2, y + h / 2 + p.h / 2 + 2, pct(v / all), { z: 12, f: C.ink2 });
      }
      return;
    }
    const total = sum(items.map(q => q[1]));
    let acc = 0, cut = 1, best = 1e9;
    items.slice(0, -1).forEach((q, i) => {
      acc += q[1];
      const gap = Math.abs(acc - total / 2);
      if (gap < best) { best = gap; cut = i + 1; }
    });
    const share = sum(items.slice(0, cut).map(q => q[1])) / total;
    if (w >= h) {
      place(items.slice(0, cut), x, y, w * share, h);
      place(items.slice(cut), x + w * share, y, w * (1 - share), h);
    } else {
      place(items.slice(0, cut), x, y, w, h * share);
      place(items.slice(cut), x, y + h * share, w, h * (1 - share));
    }
  };
  place(e.map((q, i) => [q[0], q[1], i]), 0, 0, 440, 260);
  return true;
});

/* ------------------------------------------------- tests and conditioning */
def('confusion confusionmatrix 混淆矩阵', (d, o, S) => {
  const v = isObj(d) ? [opt(d, 'TP', 'tp'), opt(d, 'FP', 'fp'), opt(d, 'FN', 'fn'), opt(d, 'TN', 'tn')].map(num)
    : nums(Array.isArray(d?.[0]) ? [d[0][0], d[1]?.[0], d[0][1], d[1]?.[1]] : d);
  if (v.length < 4 || v.some(q => !isNum(q))) return false;
  const [tp, fp, fn, tn] = v,
    cell = (x, y, n, name, t) => {
      S.rect(x, y, 128, 74, { f: t.soft, s: t.line, w: 1.2, r: 6 });
      S.text(x + 64, y + 29, fmt(n), { z: 20, b: 700, f: C.head });
      S.text(x + 64, y + 54, name, { z: 12, f: t.text });
    };
  S.text(131, -30, tr('实际', 'Actual'), { z: 12, f: C.ink2 });
  S.text(64, -11, tr('是', 'Yes'), { b: 600 });
  S.text(196, -11, tr('否', 'No'), { b: 600 });
  S.text(-46, 76, tr('预测', 'Predicted'), { z: 12, f: C.ink2, a: 'r' });
  S.text(-12, 37, tr('是', 'Yes'), { b: 600, a: 'r' });
  S.text(-12, 115, tr('否', 'No'), { b: 600, a: 'r' });
  cell(0, 0, tp, tr('真阳 TP', 'True positive'), TONES.ok);
  cell(132, 0, fp, tr('假阳 FP', 'False positive'), TONES.danger);
  cell(0, 78, fn, tr('假阴 FN', 'False negative'), TONES.danger);
  cell(132, 78, tn, tr('真阴 TN', 'True negative'), TONES.ok);
  const pr = tp / (tp + fp), re = tp / (tp + fn);
  facts(
    S,
    [
      [tr('准确率', 'Accuracy'), pct((tp + tn) / (tp + fp + fn + tn))], [tr('精确率', 'Precision'), pct(pr)],
      [tr('召回率', 'Recall'), pct(re)], ['F1', fmt(2 * pr * re / (pr + re), 3)]
    ],
    { max: 320 }
  );
  return true;
});
def('bayes bayestheorem 贝叶斯', (d, o, S) => {
  const from = (...keys) => (isObj(d) ? opt(d, ...keys) : undefined) ?? opt(o, ...keys);
  const probability = raw => {
    if (typeof raw === 'string' && !/^\s*(?:\d*\.?\d+\s*%?|\d+\s*\/\s*\d+)\s*$/.test(raw)) return null;
    const v = num(raw);
    if (!isNum(v) || v < 0 || v > 100) return null;
    if (v <= 1) return v;
    return /[%/]/.test(String(raw)) ? null : v / 100;
  };
  const input = isObj(d) ? [
    from('prior', 'base', '患病率', 'p'), from('sens', 'sensitivity', 'hit', 'tpr', '灵敏度'),
    from('fpr', 'falseAlarm', 'false_positive', '误报率')
  ] : list(d);
  if (input.length !== 3) return false;
  const [prior, sens, given] = input.map(probability);
  const specificity = probability(from('spec', 'specificity', '特异度'));
  const fpr = input[2] === undefined && specificity != null ? 1 - specificity : given;
  if (![prior, sens, fpr].every(isNum) || (specificity != null && Math.abs(1 - specificity - fpr) > 1e-8)) return false;
  const base = from('total', 'n', 'N');
  const weights = [prior, prior * sens, (1 - prior) * fpr];
  const whole = n => weights.every(q => Math.abs(n * q - Math.round(n * q)) < 1e-7);
  const total = base === undefined ? [1000, 10000, 100000, 1000000].find(whole) || 10000 : num(base);
  if (!Number.isSafeInteger(total) || total <= 0 || total > 1e9) return false;
  const names = list(from('labels', 'names') ?? []), a = str(names[0]) || tr('有病', 'Has it'),
    b = str(names[1]) || tr('没病', 'Does not'), yes = str(names[2]) || tr('阳性', 'Positive'),
    no = str(names[3]) || tr('阴性', 'Negative');
  const ap = total * weights[1], bp = total * weights[2], positive = ap + bp;
  if (!(positive > 0)) return false;
  const p = ap / positive, count = v => fmt(Math.abs(v - Math.round(v)) < 1e-8 ? Math.round(v) : v, 3);
  const left = TONES.accent, right = TONES.info;
  const groups = [[a, prior, sens, ap, left], [b, 1 - prior, fpr, bp, right]];
  const texts = groups.map(([name, rate, hit, pass]) => [
    `${name}  ${count(total * rate)}  (${pct(rate, 2)})`,
    `${yes}  ${count(pass)}  (${pct(hit, 2)})`,
    `${no}  ${count(total * rate - pass)}`
  ]);
  const W = Math.max(412, ...texts.flat().map(s => measureTextWidth(s, 14) * 2.22 + 38));
  if (W > 720) return false;
  // Each band has its own denominator. The first is the whole sample.
  // The second contains just the positives, in the same colour order.
  S.text(W / 2, 0, tr(`以 ${total} 个样本估算`, `Expected counts in ${total} cases`), { b: 600, z: 14 });
  function band(y, h, split) {
    if (split) S.rect(0, y, W * split, h, { f: left.line });
    if (split < 1) S.rect(W * split, y, W * (1 - split), h, { f: right.line });
    if (Math.min(split, 1 - split) * W > 4) S.path(`M${P(W * split, y)}v${h}`, { s: C.sheet, w: 1.5 });
  }
  band(19, 10, prior);
  groups.forEach(([, rate, hit, pass, t], i) => {
    const x = W * (i ? 0.75 : 0.25), origin = W * (i ? 1 + prior : prior) / 2;
    if (rate) S.path(`M${P(origin, 29)}C${P(origin, 46, x, 33, x, 49)}`, { s: t.line });
    S.text(x, 63, texts[i][0], { b: 650, f: t.text, z: 14 });
    S.text(x, 86, texts[i][2], { z: 12, f: C.ink2 });
    S.text(x, 113, [[yes + '  '], [count(pass), { b: 750 }], [`  (${pct(hit, 2)})`, { b: 500 }]],
      { b: 600, f: t.text, z: 15 });
    if (!pass) return;
    const l = i ? W * p : 0, r = i ? W : W * p;
    const half = Math.min(40, (r - l) / 2);
    S.path(`M${P(x - half, 128)}H${P(x + half)}C${P(x + half, 151, r, 141, r, 170)}H${P(l)}C${P(l, 141, x - half, 151, x - half, 128)}Z`,
      { f: t.line, o: 0.18 });
    const dest = (l + r) / 2;
    S.curve([x, 128], [x, 152], [dest, 141], [dest, 167], { s: t.line, w: 1.8, e: 7 });
  });
  band(170, 20, p);
  S.text(W / 2, 210, tr(`只看 ${count(positive)} 个${yes}样本`, `Among ${count(positive)} ${yes.toLowerCase()} cases`), { f: C.ink2 });
  S.text(W / 2, 241, [[`P(${a} | ${yes}) = `], [count(ap), { f: left.text }], [` ÷ ${count(positive)} = `],
    [pct(p), { f: left.text }]], { b: 700, z: 18 });
  return true;
});
def('galton clt 高尔顿板 中心极限定理', (d, o, S) => {
  const n = clamp(Math.round(num([].concat(d)[0]) ?? 8), 2, 12), p = range(n + 1, k => choose(n, k) / 2 ** n);
  const g = 24;
  for (let r = 0; r < n; r++) for (let i = 0; i <= r; i++) S.circle((i - r / 2) * g, r * 17, 2.6, { f: C.ink3 });
  p.forEach((q, k) => {
    const x = (k - n / 2) * g, h = q / Math.max(...p) * 96;
    S.rect(x - 10, n * 17 + 106 - h, 20, h, { f: TONES.info.line, r: 2.5 });
    S.text(x, n * 17 + 118, choose(n, k), { z: 11, f: C.ink2 });
  });
  S.path(`M${P(-(n + 1) / 2 * g, n * 17 + 107)}h${(n + 1) * g}`, { s: C.ink3, w: 1.2 });
  facts(S, [
    [tr('层数', 'Rows'), fmt(n)], [tr('路径总数', 'Paths'), fmt(2 ** n)],
    [tr('格下数字', 'Numbers below'), tr('到达该格的路径数', 'paths that end there')]
  ]);
  return true;
});
