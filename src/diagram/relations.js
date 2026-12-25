/** Relation kinds: sets, levels, scales, causes and logic circuits. */
import { C, P, TONES, atMost, clamp, facts, isNum, isObj, list, measureTextWidth, num, of, opt, pairs, range, str, toneAt, tr, wrapText } from './core.js';
import { evalLogic, logicVars, parseLogic } from './grids.js';
import { pictogramsFor } from './icons.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const wide = (s, z = 13, b = 1.03) => measureTextWidth(String(s), z) * b;
/** [[label, note]…] from strings, pairs, an object or labelled objects. */
const rowsOf = (d, max = 9) => pairs(d)
  .map(p => [
    str(p[0], 40),
    p.length > 1 && p[1] !== p[0]
      ? list(p.length > 2 ? p.slice(1) : p[1]).map(v => str(v, 60)).filter(Boolean).join(tr('、', ', '))
      : ''
  ])
  .filter(p => p[0])
  .filter(atMost(max));

/* ------------------------------------------------------------------ sets */
/** Exact outline of one region of overlapping equal circles, as SVG arcs. */
export function regionPath(cs, R, m) {
  const arcs = [], near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.5;
  cs.forEach((c, i) => {
    const on = t => [c[0] + R * Math.cos(t), c[1] + R * Math.sin(t)], cuts = [];
    cs.forEach((q, j) => {
      const d = Math.hypot(q[0] - c[0], q[1] - c[1]);
      if (j === i || d >= 2 * R) return;
      const a = Math.atan2(q[1] - c[1], q[0] - c[0]), h = Math.acos(d / 2 / R);
      cuts.push(a - h, a + h);
    });
    const ts = cuts.map(t => (t + 4 * Math.PI) % (2 * Math.PI)).sort((p, q) => p - q);
    if (!ts.length) ts.push(0);
    ts.forEach((t, k) => {
      const u = k + 1 < ts.length ? ts[k + 1] : ts[0] + 2 * Math.PI, mid = on((t + u) / 2);
      if (cs.every((q, j) => j === i || (Math.hypot(mid[0] - q[0], mid[1] - q[1]) < R) === m[j]))
        arcs.push(m[i] ? [on(t), on(u), u - t > Math.PI, 1] : [on(u), on(t), u - t > Math.PI, 0]);
    });
  });
  let out = '';
  while (arcs.length) {
    let cur = arcs.shift();
    const start = cur[0];
    out += `M${P(...start)}`;
    for (let g = 0; g < 20; g++) {
      out += `A${R} ${R} 0 ${cur[2] ? 1 : 0} ${cur[3]} ${P(...cur[1])}`;
      if (near(cur[1], start)) break;
      const k = arcs.findIndex(a => near(a[0], cur[1]));
      if (k < 0) break;
      cur = arcs.splice(k, 1)[0];
    }
    out += 'Z';
  }
  return out;
}
const setLogic = s => {
  let q = str(s, 120)
    .replace(/∩/g, '&')
    .replace(/∪/g, '|')
    .replace(/[△⊕]/g, '^')
    .replace(/[-−–\\∖]/g, '&!')
    .replace(/([A-Z])\s*['′ᶜ’]/g, '!$1');
  for (let g = 0; g < 6; g++) {
    const e = q.search(/\)\s*['′ᶜ’]/);
    if (e < 0) break;
    let k = e, n = 0;
    do { if (q[k] === ')') n++; if (q[k] === '(') n--; k--; } while (n && k >= 0);
    q = `${q.slice(0, k + 1)}!${q.slice(k + 1, e + 1)}${q.slice(e + 1).replace(/^\s*['′ᶜ’]/, '')}`;
  }
  return parseLogic(q);
};
def('venn3 setop venn sets euler 集合运算 三集合 韦恩图 文氏图 集合 集合关系', (d, o, S) => {
  const raw = isObj(d) && d.sets ? d.sets : d,
    text = typeof raw === 'string' ? raw : str(opt(o, 'shade', 'expr', '阴影') ?? ''),
    expr = text ? setLogic(text) : null,
    sets = typeof raw === 'string' ? []
      : pairs(raw)
          .filter(p => str(p[0]))
          .map(p => [str(p[0], 24), (p.length > 2 ? p.slice(1) : list(p[1])).map(v => str(v, 24)).filter(Boolean)])
          .filter(atMost(3));
  if (!expr && (sets.length < 2 || !sets.some(s => s[1].length))) return false;
  const names = sets.length > 1 ? sets.map(s => s[0]) : [...logicVars(expr)].sort(), n = names.length;
  if (n < 2 || n > 3) return false;
  const keys = sets.length > 1 && expr && [...logicVars(expr)].every(v => names.includes(v)) ? names
      : [...'ABC'].slice(0, n),
    vars = expr && !sets.length ? names : keys, all = [...new Set(sets.flatMap(s => s[1]))],
    masks = range(2 ** n - 1, k => range(n, i => Boolean((k + 1) >> i & 1))),
    inside = m => all.filter(v => sets.every((s, i) => s[1].includes(v) === m[i])),
    most = Math.max(0, ...masks.map(m => inside(m).length)), R = 88 + Math.max(0, most - 2) * 9, g = R * 0.6,
    cs = n === 2 ? [[-g, 0], [g, 0]] : [[-g, -g * 0.577], [g, -g * 0.577], [0, g * 1.155]],
    on = m => expr && evalLogic(expr, Object.fromEntries(vars.map((v, i) => [v, m[i]])));
  if (expr) {
    const none = on(range(n, () => false)),
      lim = [
        cs[0][0] - R - 26, Math.min(...cs.map(c => c[1])) - R - 40, cs[1][0] + R + 26,
        Math.max(...cs.map(c => c[1])) + R + 22
      ];
    if (none)
      S.path(
        `M${P(lim[0], lim[1])}H${P(lim[2])}V${P(lim[3])}H${P(lim[0])}Z${cs.map(c => `M${P(c[0] - R, c[1])}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0Z`).join('')}`,
        { f: 'none' }, lim
      );
    if (none || /'|′|ᶜ|补|U/.test(text)) {
      S.rect(lim[0], lim[1], lim[2] - lim[0], lim[3] - lim[1], {
        f: none ? TONES.accent.soft : 'none', s: C.ink3, w: 1.4, r: 4, l: 'back'
      });
      S.text(lim[0] + 13, lim[1] + 14, 'U', { i: 1, f: C.ink2 });
    }
    masks.forEach(m => {
      const p = regionPath(cs, R, m);
      if (on(m)) S.path(p, { f: TONES.accent.line, o: 0.42 }); else if (none) S.path(p, { f: C.sheet });
    });
  }
  cs.forEach((c, i) => S.circle(c[0], c[1], R, { f: expr ? 'none' : toneAt(i).soft, s: toneAt(i).line, w: 2, o: 1 }));
  if (!expr)
    masks.filter(m => m.filter(Boolean).length > 1).forEach(m => S.path(regionPath(cs, R, m), {
      f: toneAt(m.indexOf(true)).line, o: m.every(Boolean) && n === 3 ? 0.2 : 0.11
    }));
  names.forEach((s, i) => S.text(
    n === 3 && i === 2 ? cs[2][0] : cs[i][0] + (i ? 1 : -1) * R * 0.32,
    n === 3 && i === 2 ? cs[2][1] + R + 15 : cs[i][1] - R - 13, s, { b: 700, z: 15, f: toneAt(i).text }
  ));
  if (all.length)
    masks.forEach(m => {
      const vs = inside(m);
      let best = [0, 0, -1];
      for (let x = cs[0][0] - R; x <= cs[1][0] + R; x += 5)
        for (let y = -2 * R; y <= 2 * R; y += 5) {
          let q = 1e9;
          for (let i = 0; i < n; i++) {
            const k = Math.hypot(x - cs[i][0], y - cs[i][1]) - R;
            if ((k < 0) !== m[i]) { q = -1; break; }
            q = Math.min(q, Math.abs(k));
          }
          if (q > best[2] + 0.01) best = [x, y, q];
        }
      if (n === 2 && !m.every(Boolean)) best[1] = 0;
      if (n === 2 && m.every(Boolean)) best = [0, 0];
      const w = Math.max(0, ...vs.map(v => measureTextWidth(v, 13))), cols = vs.length > 4 && w < best[2] * 0.8 ? 2 : 1,
        per = Math.ceil(vs.length / cols);
      if (!vs.length) S.text(best[0], best[1], '∅', { f: C.ink3 });
      vs.forEach((v, i) => S.text(
        best[0] + (cols === 1 ? 0 : (Math.floor(i / per) - 0.5) * (w + 12)), best[1] + (i % per - (per - 1) / 2) * 18,
        v, { b: m.every(Boolean) ? 700 : 500 }
      ));
    });
  if (expr && !sets.length)
    facts(S, [[tr('阴影部分', 'Shaded'), text]]);
  else if (sets.length)
    facts(S, [
      n === 2 && [`${names[0]} ∩ ${names[1]}`, `{${inside([true, true]).join(', ')}}`],
      n === 3 && [tr('三者共有', 'In all three'), inside([true, true, true]).join(tr('、', ', ')) || '∅'],
      [tr('一共', 'Together'), tr(`${all.length} 个不同元素`, `${all.length} different elements`)]
    ]);
  return true;
});
def('onion concentric nested subset subsets rings 同心圆 圈层 洋葱模型 子集 包含关系 层层包含 嵌套 包含 作用域', (d, o, S) => {
  const rs = rowsOf(d, 7), n = rs.length;
  if (n < 2) return false;
  const first = Math.max(34, wide(rs[0][0], 13) / 2 + 12), G = 32, R = i => first + i * G;
  range(n, k => { const i = n - 1 - k, t = toneAt(i); S.circle(0, -i * 0, R(i), { f: t.soft, s: t.line, w: 1.6 }); });
  rs.forEach(([k, note], i) => {
    const y = i ? -R(i) + G / 2 : 0, t = toneAt(i);
    S.text(0, y, k, { b: 700, f: t.text, z: i ? 12.5 : 13.5 });
    if (note) {
      const x = R(n - 1) + 24, yy = (i - (n - 1) / 2) * -34,
        ex = Math.sqrt(Math.max(0, (R(i) - 6) ** 2 - Math.min(Math.abs(yy), R(i) - 8) ** 2));
      S.path(`M${P(ex, clamp(yy, -R(i) + 8, R(i) - 8))}L${P(x - 6, yy)}`, { s: C.ink3, w: 1 });
      S.circle(ex, clamp(yy, -R(i) + 8, R(i) - 8), 2.6, { f: t.line });
      S.text(x, yy, `${k}${tr('：', ': ')}${note}`, { a: 'l', z: 12.5 });
    }
  });
  return true;
});

/* ---------------------------------------------------------------- levels */
def('hierarchy pyramid levels maslow 金字塔 层级金字塔 需求层次 层次结构', (d, o, S) => {
  const rs = rowsOf(
      d === true || /^(maslow|马斯洛)$/i.test(str(d))
        ? [
            tr('自我实现', 'Self-actualisation'), tr('尊重', 'Esteem'), tr('归属与爱', 'Belonging'), tr('安全', 'Safety'),
            tr('生理', 'Physiological')
          ]
        : d,
      8
    ),
    n = rs.length;
  if (n < 2 || rs.every(r => isNum(num(r[1])))) return false;
  const up = !/bottom|自下|从下/.test(str(o.order)), items = up ? rs : [...rs].reverse(), H = 42,
    top = Math.max(46, wide(items[0][0], 13.5) + 22),
    need = Math.max(...items.map((r, i) => (i ? (wide(r[0], 13.5) + 26 - top) * n / i : 0)), 210),
    icons = pictogramsFor(items.map(r => r[0])), W = i => top + need * i / n + (icons ? 34 : 0);
  items.forEach(([k, note], i) => {
    const a = W(i), b = W(i + 1), y = i * (H + 3), t = toneAt(i), icon = icons?.[i], x = icon ? 13 : 0;
    S.poly([[-a / 2, y], [a / 2, y], [b / 2, y + H], [-b / 2, y + H]], { f: t.soft, s: t.line, w: 1.6, j: 1 });
    if (icon) S.icon(icon, x - wide(k, 13.5) / 2 - 15, y + H / 2, 22, t);
    S.text(x, y + H / 2, k, { b: 700, z: 13.5, f: t.text });
    if (note) {
      const x = W(n) / 2 + 24;
      S.path(`M${P((a + b) / 4 + 5, y + H / 2)}H${P(x - 6)}`, { s: C.rule2, w: 1, d: '3 4' });
      S.para(x, y + H / 2, note, 190, { a: 'l', z: 12.5, n: 2, lh: 16 });
    }
  });
  return true;
});
def('stairs staircase ladder bloom 阶梯 台阶 进阶 等级阶梯', (d, o, S) => {
  const rs = rowsOf(
      d === true
        ? [
            tr('记忆', 'Remember'), tr('理解', 'Understand'), tr('应用', 'Apply'), tr('分析', 'Analyse'), tr('评价', 'Evaluate'),
            tr('创造', 'Create')
          ]
        : d,
      9
    ),
    n = rs.length;
  if (n < 2) return false;
  const now = opt(o, 'now', 'current', 'at', '当前'),
    at = rs.findIndex((r, i) => r[0] === str(now) || i + 1 === num(now)),
    W = clamp(Math.max(...rs.map(r => Math.max(wide(r[0], 13), Math.min(110, wide(r[1], 12, 1))))) + 20, 76, 140),
    U = 30, base = n * U + 34;
  const icons = pictogramsFor(rs.map(r => r[0]));
  rs.forEach(([k, note], i) => {
    const x = i * W, y = (n - 1 - i) * U, t = i === at ? TONES.accent : TONES.info;
    S.rect(x, y, W - 3, base - y, { f: t.soft });
    if (icons?.[i] && !note) S.icon(icons[i], x + (W - 3) / 2, y + 21, 26, t);
    S.path(`M${P(x, y)}h${P(W - 3)}`, { s: t.line, w: 3 }, [x, y, x + W, base]);
    S.text(x + (W - 3) / 2, y - 14, k, { b: 700, f: t.text });
    if (note)
      wrapText(note, W - 14, 12, 3).forEach((l, j) => {
        if (y + 18 + j * 16 < base - 4) S.text(x + (W - 3) / 2, y + 18 + j * 16, l, { z: 12, f: C.ink2 });
      });
    if (i === at) {
      S.path(`M${P(x + (W - 3) / 2, y - 26)}l-6 -9h12Z`, { f: t.line }, [x, y - 36, x + W, y]);
      S.text(x + (W - 3) / 2, y - 44, tr('现在', 'now'), { z: 12, b: 600, f: t.text });
    }
  });
  return true;
});
def('iceberg 冰山 冰山模型 表层深层', (d, o, S) => {
  const src = of(d, o), up = isObj(d) ? opt(d, 'above', 'top', 'visible', 'surface', '水面上', '表面', '显性') : null,
    down = isObj(d) ? opt(d, 'below', 'bottom', 'hidden', 'deep', '水面下', '深层', '隐性') : null,
    e = Array.isArray(d) ? d : isObj(d) && up === undefined ? Object.values(d) : [],
    A = list(up ?? e[0]).map(v => str(v, 24)).filter(atMost(5)),
    B = list(down ?? e[1]).map(v => str(v, 24)).filter(atMost(10)),
    heads = isObj(d) && up === undefined ? Object.keys(d)
      : [str(src.surface) || tr('看得见', 'Visible'), tr('看不见', 'Hidden')];
  if (!A.length || !B.length) return false;
  const lh = 23, ha = Math.max(78, A.length * lh + 46), hb = Math.max(130, B.length * lh + 60),
    wa = Math.max(70, ...A.map(a => wide(a) / 2 + 26)), wb = Math.max(130, ...B.map(b => wide(b) / 2 + 40));
  const I = TONES.info, X = wb + 78, deep = hb + 22,
    sea = range(9, i => `q${P(X / 18, i % 2 ? 5 : -5)} ${P(X / 9, 0)}`).join(''),
    ice = (p, q) => S.poly(p, { j: 1, ...q });
  // The water darkens with depth; the ice has a lit side and a side in shadow.
  for (const [y, o] of [[0, 0.1], [deep * 0.36, 0.09], [deep * 0.7, 0.09]])
    S.path(`M${P(-X, y)}H${P(X)}V${P(deep)}H${P(-X)}Z`, { f: I.line, o, l: 'back' }, [-X, 0, X, deep]);
  const under = [
      [-wa, 0], [-wb, hb * 0.22], [-wb * 0.9, hb * 0.55], [-wb * 0.5, hb * 0.84], [-wb * 0.08, hb],
      [wb * 0.44, hb * 0.86], [wb * 0.88, hb * 0.56], [wb, hb * 0.2], [wa, 0]
    ],
    tip = [
      [-wa, 0], [-wa * 0.74, -ha * 0.5], [-wa * 0.36, -ha * 0.68], [-wa * 0.06, -ha], [wa * 0.3, -ha * 0.76],
      [wa * 0.72, -ha * 0.44], [wa, 0]
    ];
  ice(under, { f: C.sheet, o: 0.86 });
  ice(
    [[wa, 0], [wb, hb * 0.2], [wb * 0.88, hb * 0.56], [wb * 0.44, hb * 0.86], [-wb * 0.08, hb], [wb * 0.66, hb * 0.5]],
    { f: I.line, o: 0.13 }
  );
  ice([[-wa, 0], [-wb, hb * 0.22], [-wb * 0.9, hb * 0.55], [-wb * 0.76, hb * 0.3]], { f: I.line, o: 0.07 });
  ice(under, { s: I.line, w: 1.6 });
  ice(tip, { f: C.sheet });
  ice(
    [
      [-wa * 0.06, -ha], [wa * 0.3, -ha * 0.76], [wa * 0.72, -ha * 0.44], [wa, 0], [wa * 0.62, 0],
      [wa * 0.44, -ha * 0.4]
    ],
    { f: I.line, o: 0.16 }
  );
  ice(tip, { s: I.line, w: 2 });
  S.path(`M${P(-X, 0)}${sea}${sea}`, { s: I.line, w: 2.2 }, [-X, -4, X, 4]);
  A.forEach((a, i) => S.text(0, -14 - (A.length - 1 - i) * lh, a, { b: 700 }));
  B.forEach((b, i) => S.text(0, 28 + i * lh, b, { b: 600, f: TONES.info.text }));
  S.text(-X + 10, -18, heads[0], { a: 'l', z: 13, b: 700, f: C.ink2 });
  S.text(-X + 10, 20, heads[1] ?? '', { a: 'l', z: 13, b: 700, f: I.text });
  return true;
});
def('continuum spectrum axisline poles spectrumline gradient 连续体 两极 量表 程度轴 光谱轴', (d, o, S) => {
  const s = of(d, o), arr = Array.isArray(d) ? d : [],
    ends = opt(s, 'poles', 'ends', 'axis')
      ?? (opt(s, 'from', 'left') !== undefined ? [opt(s, 'from', 'left'), opt(s, 'to', 'right')]
        : arr.length === 3 && isObj(arr[2]) ? arr.slice(0, 2)
        : arr.every(v => typeof v === 'string') && arr.length === 2 ? arr
        : null),
    src = opt(s, 'items', 'points', 'at', 'marks')
      ?? (arr.length === 3 && isObj(arr[2]) ? arr[2]
        : isObj(d) ? Object.fromEntries(Object.entries(d).filter(([, v]) => isNum(num(v))))
        : arr),
    items = pairs(src).map(p => [str(p[0], 24), num(p[1])]).filter(p => p[0] && isNum(p[1])).filter(atMost(16));
  if (!items.length || (!ends && items.length < 2)) return false;
  const vs = items.map(i => i[1]), r = opt(s, 'range', 'scale'),
    lo = Array.isArray(r) ? num(r[0])
      : Math.min(...vs) < 0 ? -[1, 5, 10, 100].find(q => q >= Math.max(...vs.map(Math.abs))) || Math.min(...vs)
      : 0,
    hi = Array.isArray(r) ? num(r[1])
      : lo < 0 ? -lo
      : [1, 5, 7, 10, 100].find(q => q >= Math.max(...vs)) || Math.max(...vs),
    W = 470, X = v => (v - lo) / (hi - lo || 1) * W;
  S.line([[-14, 0], [W + 14, 0]], { s: C.ink2, w: 2, e: 9, E: 9 });
  S.path(`M${P(W / 2, -5)}v10`, { s: C.ink3, w: 1.3 });
  if (ends) {
    S.text(-14, 24, str(ends[0], 30), { a: 'l', b: 700, f: TONES.info.text });
    S.text(W + 14, 24, str(ends[1], 30), { a: 'r', b: 700, f: TONES.accent.text });
  }
  const rows = [[], [], [], []];
  [...items].sort((a, b) => a[1] - b[1]).forEach(([k, v]) => {
    const x = X(v), w = wide(k, 13) / 2 + 5;
    let q = rows.findIndex(z => z.every(([a, b]) => x - w > b || x + w < a));
    if (q < 0) q = 3;
    rows[q].push([x - w, x + w]);
    const y = -24 - q * 20;
    S.path(`M${P(x, -5)}V${P(y + 9)}`, { s: C.ink3, w: 1, l: 'back' });
    S.dot(x, 0, { r: 6, f: TONES.info.line });
    S.text(x, y, k, { b: 600, h: 1 });
  });
  return true;
});

/* ---------------------------------------------------------------- causes */
def('fishbone ishikawa causeeffect 鱼骨图 石川图 原因分析 因果分析', (d, o, S) => {
  const s = of(d, o),
    effect = str(opt(s, 'effect', 'problem', 'result', '结果', '问题') ?? '', 40)
      || (typeof d === 'string' ? str(d, 40) : '') || str(o.title, 30) || tr('结果', 'Effect'),
    causes = opt(s, 'causes', 'reasons', 'bones', '原因') ?? d,
    bones = (isObj(causes)
      ? Object.entries(causes).filter(([k, v]) => !/^(effect|problem|result|结果|问题|title)$/i.test(k)
          && (Array.isArray(v) || typeof v === 'string'))
      : pairs(causes)).map(([k, ...v]) => [
      str(k, 24), list(v.length > 1 ? v : v[0]).map(q => str(q, 30)).filter(Boolean).filter(atMost(6))
    ])
      .filter(b => b[0])
      .filter(atMost(10));
  if (bones.length < 2) return false;
  const LH = 23, deep = Math.max(1, ...bones.map(b => b[1].length)), H = deep * LH + 34, slant = 0.42,
    cols = Math.ceil(bones.length / 2);
  let x = 0;
  const spots = range(cols, i => {
    const pair = bones.slice(i * 2, i * 2 + 2),
      w = Math.max(66, ...pair.map(b => Math.max(wide(b[0], 13) / 2 + 24, ...b[1].map(c => wide(c, 12.5, 1) + 16))));
    x += w;
    return [x, pair];
  });
  const end = x + H * slant + 22, box = wrapText(effect, 128, 15, 3);
  S.line([[-4, 0], [end, 0]], { s: C.head, w: 3.2, e: 12 });
  const bw = Math.max(60, ...box.map(l => wide(l, 15))) + 24, bh = box.length * 20 + 20;
  S.rect(end + 1, -bh / 2, bw, bh, { f: TONES.accent.soft, s: TONES.accent.line, w: 1.8, r: 8 });
  box.forEach((l, i) => S.text(end + 1 + bw / 2, (i - (box.length - 1) / 2) * 20, l, {
    z: 15, b: 700, f: TONES.accent.text
  }));
  spots.forEach(([cx, pair], c) => pair.forEach(([k, cs], j) => {
    const up = j ? 1 : -1, t = toneAt((c * 2 + j) % 4 === 1 ? 4 : c * 2 + j), at = q => cx + (H - q) * slant;
    S.path(`M${P(at(H), up * H)}L${P(at(0), 0)}`, { s: t.line, w: 2.2 }, [
      cx, Math.min(0, up * H), at(0), Math.max(0, up * H)
    ]);
    const kw = wide(k, 13) + 18;
    S.rect(at(H) - kw / 2, up * (H + 13) - 13, kw, 26, { f: t.soft, s: t.line, w: 1.4, r: 6 });
    S.text(at(H), up * (H + 13), k, { b: 700, f: t.text });
    cs.forEach((q, i) => {
      const y = H - 26 - i * LH, bx = at(y), w = wide(q, 12.5, 1);
      S.path(
        `M${P(bx - w - 12, up * y + 9)}H${P(bx + (up < 0 ? 9 : -9) * slant * -1)}`, { s: C.ink3, w: 1.1 },
        [bx - w - 12, up * y, bx, up * y + 9]
      );
      S.text(bx - 9, up * y, q, { a: 'r', z: 12.5 });
    });
  }));
  return true;
});

/* --------------------------------------------------------- logic circuit */
def('gates logicgate gate logicgates logiccircuit circuitlogic 逻辑门 门电路 逻辑电路 与非门', (d, o, S) => {
  const bare = /^\s*(and|or|xor|nand|nor|not|与|或|异或|与非|或非|非)\s*(?:gate|门)?\s*$/i.exec(str(d));
  if (bare)
    d = {
      and: 'A and B', 与: 'A and B', or: 'A or B', 或: 'A or B', xor: 'A xor B', 异或: 'A xor B', nand: 'A nand B',
      与非: 'A nand B', nor: 'A nor B', 或非: 'A nor B', not: 'not A', 非: 'not A'
    }[bare[1].toLowerCase()];
  const s = of(d, o),
    src = str(isObj(d) ? opt(d, 'expr', 'expression', 'f') : Array.isArray(d) ? d[0] : d, 160)
      .replace(/^\s*[A-Za-z]\w*\s*=(?!=)/, '')
      .replace(/\bnand\b/gi, '⊼')
      .replace(/\bnor\b/gi, '⊽'),
    nand = /^\s*(\w+)\s*([⊼⊽])\s*(\w+)\s*$/.exec(src),
    root = parseLogic(nand ? `!(${nand[1]} ${nand[2] === '⊼' ? '&' : '|'} ${nand[3]})` : src);
  if (!root) return false;
  const vars = [...logicVars(root)].sort();
  if (!vars.length || vars.length > 6) return false;
  const vals = opt(s, 'inputs', 'values', 'at', 'with', '输入'),
    env = isObj(vals) ? Object.fromEntries(vars.map(v => [v, Boolean(num(vals[v]) ?? vals[v])])) : null,
    build = t => {
      if (t.op === '>') return build({ op: '|', a: { op: '!', a: t.a }, b: t.b });
      if (t.op === '!' && t.a.op && t.a.op !== '!' && t.a.op !== '>') {
        const q = build(t.a);
        return { ...q, neg: !q.neg, v: t };
      }
      if (t.op === '!') return { g: '!', in: [build(t.a)], v: t };
      if (t.op === '=') { return { g: '^', neg: true, in: [build(t.a), build(t.b)], v: t }; }
      if (t.op) {
        const flat = q => (q.op === t.op ? [...flat(q.a), ...flat(q.b)] : [q]);
        return { g: t.op, in: (t.op === '^' ? [t.a, t.b] : flat(t)).map(build), v: t };
      }
      return { leaf: t.v ?? (t.k ? '1' : '0'), v: t };
    },
    tree = build(root), level = q => (q.leaf ? 0 : (q.lv = 1 + Math.max(...q.in.map(level))));
  level(tree);
  let row = 0;
  const RAIL = 20, GX = 98, X0 = vars.length * RAIL + 26,
    put = q => { if (q.leaf) { q.y = row++ * 27; return; } q.in.forEach(put); q.y = (q.in[0].y + q.in.at(-1).y) / 2; };
  put(tree);
  if (row > 14) return false;
  const on = t => (env ? evalLogic(t, env) : null), ink = t => (env ? (on(t) ? TONES.accent.line : C.ink3) : C.ink2),
    bottom = {};
  const wire = (q, x, y) => {
    if (q.leaf) {
      const i = vars.indexOf(q.leaf);
      if (i < 0) {
        S.text(x - 24, q.y, q.leaf, { b: 700 });
        S.path(`M${P(x - 16, y)}H${P(x)}`, { s: ink(q.v), w: 1.8 });
        return;
      }
      const rx = i * RAIL;
      S.path(`M${P(rx, q.y)}H${P(x - 12)}V${P(y)}H${P(x)}`, { s: ink(q.v), w: 1.8 }, [rx, q.y, x, y]);
      S.circle(rx, q.y, 3, { f: ink(q.v) });
      bottom[i] = Math.max(bottom[i] ?? 0, q.y);
      return;
    }
    const ox = q.x + 46 + (q.neg || q.g === '!' ? 9 : 0) - (q.g === '!' ? 14 : 0);
    S.path(`M${P(ox, q.y)}H${P((ox + x) / 2)}V${P(y)}H${P(x)}`, { s: ink(q.v), w: 1.8 }, [
      ox, Math.min(q.y, y), x, Math.max(q.y, y)
    ]);
    if (env) S.text(ox + 9, q.y - 9, on(q.v) ? 1 : 0, { z: 12, b: 700, f: on(q.v) ? TONES.accent.text : C.ink2, h: 1 });
  };
  const gate = q => {
    if (q.leaf) return;
    q.x = X0 + (q.lv - 1) * GX;
    q.in.forEach(gate);
    const n = q.in.length, h = Math.max(17, n * 8), y = q.y, x = q.x,
      t = { '&': TONES.info, '|': TONES.teal, '^': TONES.violet, '!': TONES.warn }[q.g];
    q.in.forEach((c, i) => wire(
      c, x + (q.g === '|' || q.g === '^' ? 5 : 0), n === 1 ? y : y + (i - (n - 1) / 2) * (h * 2 / n)
    ));
    const p = {
      '&': `M${P(x, y - h)}h24a${22} ${h} 0 0 1 0 ${2 * h}h-24Z`,
      '|': `M${P(x, y - h)}q26 0 46 ${h}q-20 ${h} -46 ${h}q12 ${-h} 0 ${-2 * h}Z`,
      '^': `M${P(x, y - h)}q26 0 46 ${h}q-20 ${h} -46 ${h}q12 ${-h} 0 ${-2 * h}Z`,
      '!': `M${P(x, y - 13)}l30 13l-30 13Z`
    }[q.g];
    S.path(p, { f: t.soft, s: t.line, w: 1.9 }, [x, y - h, x + 46, y + h]);
    if (q.g === '^') S.path(`M${P(x - 6, y - h)}q12 ${h} 0 ${2 * h}`, { s: t.line, w: 1.9 });
    if (q.neg || q.g === '!') S.circle(x + (q.g === '!' ? 34.5 : 50.5), y, 4.4, { f: C.sheet, s: t.line, w: 1.8 });
    const nm = { '&': q.neg ? 'NAND' : 'AND', '|': q.neg ? 'NOR' : 'OR', '^': q.neg ? 'XNOR' : 'XOR' }[q.g];
    if (nm) S.text(x + (q.g === '&' ? 21 : 23), y, nm, { z: 11, b: 700, f: t.text });
  };
  gate(tree);
  const ex = (tree.x ?? 0) + 46 + 44;
  wire(tree, ex, tree.y);
  S.text(ex + 7, tree.y, str(opt(s, 'output', 'out') ?? '') || 'Y', { a: 'l', b: 700, z: 15 });
  vars.forEach((v, i) => {
    const x = i * RAIL;
    S.path(
      `M${P(x, -22)}V${P(bottom[i] ?? 0)}`, { s: env ? (env[v] ? TONES.accent.line : C.ink3) : C.ink2, w: 1.8 },
      [x, -22, x, bottom[i] ?? 0]
    );
    S.text(x, -33, v, { b: 700, z: 14 });
    if (env) S.text(x, -49, env[v] ? 1 : 0, { z: 12, b: 700, f: env[v] ? TONES.accent.text : C.ink2 });
  });
  facts(S, [['Y', `= ${root.s}${env ? ` = ${on(root) ? 1 : 0}` : ''}`]]);
  return true;
});
