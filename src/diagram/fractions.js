/** Fractions as strips and areas: compared, brought to equal parts, added, multiplied, divided. */
import { C, P, TONES, atMost, facts, fmt, isNum, isObj, measureTextWidth, num, range, str, sum, toneAt, tr } from './core.js';
import { exact, fadd, fdiv, fmul, fr, fshow, fsub, lcm, toFrac } from './math.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };

/* ------------------------------------------------------------- reading */
const NUMBER = /^\s*(?:(\d+)\s+(\d+)\s*\/\s*(\d+)|(\d+)\s*\/\s*(\d+)|(\d+(?:\.\d+)?)(%?))/;
const SIGNS = {
  '+': '+', '-': '-', '−': '-', '×': '*', '*': '*', '·': '*', x: '*', X: '*', of: '*', 的: '*', '÷': '/', ':': '/'
};
/** "1/2 + 1/3" → [[1, 2], '+', [1, 3]]; every fraction as it was written, not reduced. */
function tokens(text) {
  let s = str(text, 80)
    .normalize('NFKC')
    .replace(/\u2044/g, '/')
    .replace(/(\d)(\d\/\d)(?=\D|$)/g, (m, a, b) => (/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/.test(str(text)) ? `${a} ${b}` : m))
    .replace(/\\d?frac\s*\{(\d+)\}\s*\{(\d+)\}/g, '$1/$2')
    .replace(/\\(?:times|cdot)/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\)\s*\/\s*\(/g, '÷')
    .replace(/[()（）$]/g, ' ')
    .replace(/\s*=\s*[?？]?\s*$/, '')
    .trim();
  const out = [];
  while (s) {
    const m = NUMBER.exec(s);
    if (!m) return null;
    const v = m[1] ? [Number(m[1]) * Number(m[3]) + Number(m[2]), Number(m[3])]
      : m[4] ? [Number(m[4]), Number(m[5])]
      : m[7] ? fr(Math.round(Number(m[6]) * 100), 10000)
      : Number.isInteger(Number(m[6])) ? [Number(m[6]), 1]
      : toFrac(Number(m[6]));
    if (!v || !v[1] || !v.every(Number.isSafeInteger)) return null;
    out.push(v);
    s = s.slice(m[0].length);
    if (!s.trim()) break;
    const sign = /^\s*(of|[-+−×*·xX÷:的])/.exec(s);
    if (!sign) return null;
    out.push(SIGNS[sign[1]]);
    s = s.slice(sign[0].length);
  }
  return out.length % 2 ? out : null;
}
const one = v => {
  if (Array.isArray(v))
    return v.length >= 2 && v.slice(0, 2).every(q => Number.isSafeInteger(num(q))) && num(v[1]) > 0
      ? [num(v[0]), num(v[1])]
      : null;
  const t = tokens(v);
  return t?.length === 1 ? t[0] : null;
};

/* ------------------------------------------------------------- drawing */
const WIDE = 380, TALL = 34;
/** Numerator over denominator, centred on (x, y). */
function stacked(S, x, y, [a, b], q = {}) {
  const z = q.z || 15, f = q.f || C.head, w = Math.max(measureTextWidth(fmt(a), z), measureTextWidth(fmt(b), z)) + 5;
  if (b === 1) return void S.text(x, y, fmt(a), { z: z * 1.1, b: 650, f });
  S.text(x, y - z * 0.68, fmt(a), { z, b: 650, f });
  S.line([[x - w / 2, y], [x + w / 2, y]], { s: f, w: 1.5, k: 0 });
  S.text(x, y + z * 0.72, fmt(b), { z, b: 650, f });
}
/** `wholes` wholes in a row, each cut into b parts, a of them filled from part `from` on. */
function strip(S, y, [a, b], t, { U, wholes = 1, from = 0, h = TALL, empty = true } = {}) {
  const part = U / b, x = i => i * part;
  if (empty) range(wholes, i => S.rect(i * U, y, U, h, { f: C.paper, s: C.ink3, w: 1.3 }));
  if (empty && !y && wholes > 1)
    range(wholes, i => S.text((i + 1) * U, -13, String(i + 1), { z: 12.5, b: 600, f: C.ink2 }));
  if (a) S.rect(x(from), y, x(a), h, { f: t.line });
  const cuts = range(wholes * b - 1, i => i + 1).filter(i => i % b || !empty), lies = i => i > from && i < from + a;
  const mark = (list, s, w) => list.length && S.path(list.map(i => `M${P(x(i), y)}v${h}`).join(''), { s, w });
  if (empty) mark(cuts.filter(i => !lies(i)), C.ink3, 0.9);
  mark(range(wholes * b - 1, i => i + 1).filter(lies), C.sheet, part < 9 ? 0.9 : 1.6);
}
const tag = ([a, b]) => (b === 1 ? fmt(a) : `${fmt(a)}/${fmt(b)}`);
const chain = (v, common) => {
  const same = fr(...v), out = [tag(v)];
  if (common && common !== v[1]) out.push(tag([v[0] * common / v[1], common]));
  else if (same[1] !== v[1]) out.push(tag(same));
  return out.join(' = ');
};

function single(S, v) {
  const [a, b] = v, wholes = Math.max(1, Math.ceil(a / b)), t = TONES.accent, r = 58;
  if (b > 60 || wholes > 4) return false;
  const left = wholes * (2 * r + 16), U = 230, x0 = left + 22;
  range(wholes, k => {
    const cx = r + k * (2 * r + 16),
      at = i => { const q = -Math.PI / 2 + 2 * Math.PI * i / b; return [cx + r * Math.cos(q), r * Math.sin(q)]; },
      n = Math.min(b, Math.max(0, a - k * b));
    S.circle(cx, 0, r, { f: C.paper, s: C.ink3, w: 1.3 });
    if (n === b)
      S.circle(cx, 0, r, { f: t.line });
    else if (n)
      S.path(`M${P(cx, 0)}L${P(...at(0))}A${r} ${r} 0 ${n / b > 0.5 ? 1 : 0} 1 ${P(...at(n))}Z`, { f: t.line });
    if (b > 1)
      S.path(range(b, i => `M${P(cx, 0)}L${P(...at(i))}`).join(''), { s: n ? C.sheet : C.ink3, w: b > 24 ? 0.8 : 1.6 });
    S.circle(cx, 0, r, { s: n ? t.line : C.ink3, w: 1.6 });
  });
  stacked(S, x0 + 12, 0, v, { z: 27, f: t.text });
  const about = (x, digits) =>
    `${Math.abs(x * 10 ** digits - Math.round(x * 10 ** digits)) < 1e-9 ? '=' : '≈'} ${fmt(x, digits)}`;
  S.text(x0 + 46, -13, about(a / b, 3), { a: 'l', z: 16, b: 600 });
  S.text(x0 + 46, 13, `${about(a / b * 100, 1)}%`, { a: 'l', z: 16, b: 600 });
  const small = fr(a, b);
  facts(
    S,
    [
      b > 1
        && [
          tr('意思', 'Meaning'),
          a > b ? tr(`每个 1 都平均分成 ${b} 份，一共取 ${a} 份`, `every whole cut into ${b} equal parts, ${a} parts taken in all`)
            : tr(`把 1 平均分成 ${b} 份，取 ${a} 份`, `one whole cut into ${b} equal parts, ${a} of them taken`)
        ],
      small[1] !== b && [tr('约分', 'Reduced'), `${tag(v)} = ${tag(small)}`]
    ],
    { max: Math.max(left + U, 320) }
  );
  return true;
}

function compared(S, rows) {
  const common = rows.reduce((p, q) => lcm(p, q.v[1]), 1),
    wholes = Math.max(1, ...rows.map(q => Math.ceil(q.v[0] / q.v[1]))), U = WIDE / wholes, gap = 56,
    names = Math.max(0, ...rows.map(q => measureTextWidth(q.name, 13.5)));
  if (rows.some(q => q.v[1] > 60) || wholes > 6) return false;
  const values = [...new Set(rows.map(q => fshow(fr(...q.v))))], differ = new Set(rows.map(q => q.v[1])).size > 1;
  rows.forEach(({ v, name }, i) => {
    const y = i * gap, t = toneAt(values.length === 1 ? 1 : i % 6);
    if (name) S.text(-46 - names, y + TALL / 2, name, { a: 'l', z: 13.5, b: 600 });
    stacked(S, -24, y + TALL / 2, v, { f: t.text });
    strip(S, y, v, t, { U, wholes });
    if (differ && common <= 400 && common !== v[1] && values.length > 1)
      S.text(WIDE + 12, y + TALL / 2, `= ${tag([v[0] * common / v[1], common])}`, {
        a: 'l', z: 13.5, b: 600, f: t.text
      });
  });
  // Where one strip ends, seen across the others.
  if (values.length <= 3)
    for (const x of new Set(rows.map(q => q.v[0] / q.v[1] * U)))
      if (x > 0)
        S.line([[x, -9], [x, rows.length * gap - gap + TALL + 9]], { s: C.ink, w: 1.3, d: '3 4', k: 0, l: 'top' });
  const sorted = [...rows].map(q => ({ ...q, x: q.v[0] / q.v[1] })).sort((p, q) => q.x - p.x),
    order = f => sorted.map((q, i) => (i ? (Math.abs(sorted[i - 1].x - q.x) < 1e-12 ? ' = ' : ' > ') : '') + f(q))
      .join('');
  facts(
    S,
    [
      rows.length > 1
        && [
          values.length === 1 ? tr('一样大', 'The same size') : tr('从大到小', 'Largest first'),
          order(q => (q.name ? `${q.name} ` : '') + tag(q.v))
        ],
      differ && values.length > 1 && common <= 400
        && [tr('通分后', 'In equal parts'), order(q => tag([q.v[0] * common / q.v[1], common]))]
    ],
    { max: WIDE + 60 }
  );
  return true;
}

function added(S, t) {
  const terms = range((t.length + 1) / 2, i => ({ v: t[2 * i], minus: i > 0 && t[2 * i - 1] === '-' })),
    common = terms.reduce((p, q) => lcm(p, q.v[1]), 1),
    total = terms.reduce((p, q) => (q.minus ? fsub : fadd)(p, q.v), [0, 1]);
  if (terms.length > 5 || common > 120 || total[0] < 0) return false;
  let run = [0, 1], most = 0;
  for (const q of terms) {
    run = (q.minus ? fsub : fadd)(run, q.v);
    if (run[0] < 0) return false;
    most = Math.max(most, run[0] / run[1], q.v[0] / q.v[1]);
  }
  const wholes = Math.max(1, Math.ceil(most - 1e-12)), U = WIDE / wholes, gap = 54,
    recut = terms.some(q => q.v[1] !== common), last = recut ? 3 : 2, parts = q => q.v[0] * common / q.v[1],
    n = sum(terms.map(q => (q.minus ? -1 : 1) * parts(q))), y = terms.length * gap + 16, tone = i => toneAt(i);
  if (wholes > 5) return false;
  const plus = terms.every(q => !q.minus);
  S.step(
    terms.map((q, i) => `${i ? (q.minus ? ' − ' : ' + ') : ''}${tag(q.v)}`).join(''),
    recut ? tr('每一份的大小不同，不能直接加减份数', 'The parts differ in size, so they cannot be counted together yet')
      : tr('每一份一样大，可以直接加减份数', 'The parts have the same size, so they can be counted together')
  );
  if (recut)
    S.step(
      tr('通分', 'Equal parts'),
      `${tr('都切成', 'Cut both into')} 1/${common}${tr('：', ': ')}${terms.map(q => `${tag(q.v)} = ${tag([parts(q), common])}`).join(tr('，', ', '))}`
    );
  S.step(
    plus ? tr('合起来', 'Together') : tr('结果', 'Result'),
    `${terms.map((q, i) => `${i ? (q.minus ? ' − ' : ' + ') : ''}${parts(q)}`).join('')} = ${n} ${tr('份', 'parts')} → ${chain([n, common])}`
  );
  terms.forEach((q, i) => {
    const top = i * gap;
    if (i) S.text(-56, top + TALL / 2, q.minus ? '−' : '+', { z: 18, b: 600 });
    stacked(S, -24, top + TALL / 2, q.v, { f: tone(i).text });
    S.on(1, q.v[1] !== common ? 1 : null, () => strip(S, top, q.v, tone(i), { U, wholes }));
    if (q.v[1] !== common) S.on(2, () => {
      strip(S, top, [parts(q), common], tone(i), { U, wholes });
      S.text(WIDE + 12, top + TALL / 2, `= ${tag([parts(q), common])}`, { a: 'l', z: 14, b: 650, f: tone(i).text });
    });
  });
  S.on(last, () => {
    S.line([[-68, y - 13], [WIDE, y - 13]], { s: C.ink3, w: 1.2, k: 0 });
    S.text(-56, y + TALL / 2, '=', { z: 18, b: 600 });
    stacked(S, -24, y + TALL / 2, [n, common], {});
    range(wholes, i => S.rect(i * U, y, U, TALL, { f: C.paper, s: C.ink3, w: 1.3 }));
    strip(S, y, [0, common], TONES.neutral, { U, wholes });
    let at = 0;
    terms.forEach((q, i) => {
      const k = parts(q);
      if (!q.minus) { strip(S, y, [k, common], tone(i), { U, wholes, from: at, empty: false }); at += k; return; }
      // What is taken away stays visible as an outline.
      at -= k;
      const x1 = at * U / common, w = k * U / common;
      S.rect(x1, y, w, TALL, { f: C.sheet, s: tone(i).line, w: 1.6, d: '4 3' });
      S.path(
        range(k, j => `M${P(x1 + (j + 0.22) * w / k, y + TALL - 7)}L${P(x1 + (j + 0.78) * w / k, y + 7)}`).join(''),
        { s: tone(i).line, w: 1.5 }
      );
    });
    const small = fr(n, common);
    if (small[1] !== common)
      S.text(WIDE + 12, y + TALL / 2, `= ${tag(small)}`, { a: 'l', z: 15, b: 700, f: TONES.accent.text });
  });
  facts(S, [[
    terms.map((q, i) => `${i ? (q.minus ? ' − ' : ' + ') : ''}${tag(q.v)}`).join(''),
    `${recut ? '' : ''}= ${chain([n, common])}`
  ]]);
  return true;
}

/** a/b × c/d as the part of a square that both have in common. */
function area(S, p, q) {
  const [a, b] = p, [c, d] = q;
  if (b > 16 || d > 16 || a > b || c > d) return false;
  const W = 260, H = 200, cw = W / b, ch = H / d, A = TONES.info, B = TONES.accent, v = [a * c, b * d];
  S.step(
    `${tr('先取', 'First take')} ${tag(p)}`, tr(`竖着平均分成 ${b} 份，取 ${a} 份`, `Cut into ${b} equal columns and take ${a}`)
  );
  S.step(
    `${tr('再取它的', 'Then')} ${tag(q)}${tr('', ' of it')}`,
    tr(`横着平均分成 ${d} 份，取 ${c} 份`, `Cut into ${d} equal rows and take ${c}`)
  );
  S.step(
    tr('重叠的部分', 'What both share'),
    tr(`${a}×${c} = ${v[0]} 格，一共 ${b}×${d} = ${v[1]} 格`, `${a}×${c} = ${v[0]} cells out of ${b}×${d} = ${v[1]}`)
  );
  S.rect(0, 0, W, H, { f: C.paper, s: C.ink3, w: 1.4 });
  S.rect(0, 0, a * cw, H, { f: A.line, o: 0.3 });
  S.path(range(b - 1, i => `M${P((i + 1) * cw, 0)}v${H}`).join(''), { s: C.ink3, w: 1 });
  stacked(S, a * cw / 2, -26, p, { f: A.text });
  S.line([[0, -4], [a * cw, -4]], { s: A.line, w: 3, k: 0 });
  S.on(2, null, () => {
    S.rect(0, 0, W, c * ch, { f: B.line, o: 0.26 });
    S.path(range(d - 1, i => `M${P(0, (i + 1) * ch)}h${W}`).join(''), { s: C.ink3, w: 1 });
    stacked(S, -24, c * ch / 2, q, { f: B.text });
    S.line([[-4, 0], [-4, c * ch]], { s: B.line, w: 3, k: 0 });
  });
  S.on(3, null, () => {
    S.rect(0, 0, a * cw, c * ch, { f: TONES.violet.line, o: 0.62 });
    S.path(
      range(a - 1, i => `M${P((i + 1) * cw, 0)}v${P(c * ch)}`).join('')
        + range(c - 1, i => `M${P(0, (i + 1) * ch)}h${P(a * cw)}`).join(''),
      { s: C.sheet, w: 1.3 }
    );
    S.rect(0, 0, a * cw, c * ch, { s: TONES.violet.line, w: 2.4 });
  });
  facts(S, [[`${tag(p)} × ${tag(q)}`, `= ${chain(v)}`]]);
  return true;
}
/** a/b of N things: the strip is N, one part is N ÷ b. */
function share(S, [a, b], N) {
  if (b > 20 || a > 2 * b) return false;
  const wholes = Math.max(1, Math.ceil(a / b)), U = WIDE / wholes, each = N / b, t = TONES.accent, y = 0;
  strip(S, y, [a, b], t, { U, wholes, h: 42 });
  if (U / b > measureTextWidth(exact(each), 13) + 6)
    range(wholes * b, i => S.text((i + 0.5) * U / b, y + 21, exact(each), {
      z: 13, b: 650, f: i < a ? C.sheet : C.ink2
    }));
  S.line([[0, -12], [U, -12]], { s: C.ink2, w: 1.3, e: 1, E: 1, k: 0 });
  S.text(U / 2, -25, `${fmt(N)} = ${tr(`${b} 份`, `${b} parts`)}`, { b: 650 });
  S.line([[0, 55], [a * U / b, 55]], { s: t.line, w: 1.6, e: 1, E: 1, k: 0 });
  S.text(a * U / b / 2, 70, `${tr(`${a} 份`, `${a} parts`)} = ${exact(a * each)}`, { b: 700, f: t.text });
  facts(S, [
    [tr('一份', 'One part'), `${fmt(N)} ÷ ${b} = ${exact(each)}`],
    [`${fmt(N)} × ${tag([a, b])}`, `= ${a} × ${exact(each)} = ${exact(a * each)}`]
  ]);
  return true;
}
/** p ÷ q: how many pieces of size q fit into p. */
function fits(S, p, q) {
  const n = fdiv(p, q), count = n[0] / n[1], wholes = Math.max(1, Math.ceil(p[0] / p[1] - 1e-12)), U = WIDE / wholes,
    size = q[0] / q[1] * U;
  if (!(count > 0) || count > 24 || wholes > 6 || p[1] > 60 || size < 8) return false;
  const full = Math.floor(count + 1e-9), rest = fr(n[0] - full * n[1], n[1]), y = 58, A = TONES.info, B = TONES.accent,
    end = p[0] / p[1] * U;
  stacked(S, -24, TALL / 2, p, { f: A.text });
  strip(S, 0, p, A, { U, wholes });
  stacked(S, -24, y + TALL / 2, q, { f: B.text });
  range(full, i => {
    S.rect(i * size, y, size, TALL, { f: B.soft, s: B.line, w: 1.7, r: 3 });
    if (size > 15) S.text((i + 0.5) * size, y + TALL / 2, String(i + 1), { b: 700, f: B.text });
  });
  if (rest[0]) {
    S.rect(full * size, y, size, TALL, { s: B.line, w: 1.4, d: '4 3', r: 3 });
    S.rect(full * size, y, end - full * size, TALL, { f: B.soft, s: B.line, w: 1.7, r: 3 });
    if (end - full * size > measureTextWidth(tag(rest), 13) + 4)
      S.text((full * size + end) / 2, y + TALL / 2, tag(rest), { z: 13, b: 700, f: B.text });
  }
  S.line([[end, -8], [end, y + TALL + 8]], { s: C.ink, w: 1.3, d: '3 4', k: 0, l: 'top' });
  facts(
    S,
    [
      [
        tr('能分出', 'It holds'),
        full && rest[0] ? tr(`${full} 段，再加一段的 ${tag(rest)}`, `${full} pieces and ${tag(rest)} of a piece`)
          : full ? tr(`${full} 段`, `${full} pieces`)
          : tr(`一段的 ${tag(rest)}`, `${tag(rest)} of a piece`)
      ],
      [`${tag(p)} ÷ ${tag(q)}`, `= ${tag(p)} × ${tag([q[1], q[0]])} = ${tag(n)}`]
    ],
    { max: WIDE + 40 }
  );
  return true;
}

def(
  'fraction fractions fractionop fractionaddition fractionsubtraction fractionmultiplication fractiondivision addfractions fractionadd fractionmath fractionbar fractionbars fractionstrip equivalentfractions 分数 分数运算 分数条 分数比较 分数大小 通分 约分 分数加法 分数减法 分数加减 分数乘法 分数除法 等值分数',
  (d, o, S, key) => {
    const sign = [[/add|加法/i, '+'], [/subtract|减法/i, '-'], [/multipl|乘法/i, '*'], [/division|除法/i, '÷']].find(
      q => q[0].test(key)
    );
    if (sign && Array.isArray(d)) d = d.map(q => (Array.isArray(q) ? q.join('/') : str(q))).join(sign[1]);
    if (isObj(d) && Object.keys(d).length === 1 && /^expr(?:ession)?$/.test(Object.keys(d)[0])) [d] = Object.values(d);
    if (isObj(d) || Array.isArray(d)) {
      const asOne = Array.isArray(d) && d.length <= 3 && !Array.isArray(d[0])
          && d.slice(0, 2).every(q => typeof q === 'number')
        ? one(d)
        : null;
      if (asOne) return single(S, asOne);
      const rows = (isObj(d) ? Object.entries(d).map(([k, v]) => ({ name: k, v: one(v) }))
        : d.map(q => (isObj(q) ? { name: str(q), v: one(q.value ?? q.fraction ?? [q.num ?? q.a, q.den ?? q.b]) }
            : { name: Array.isArray(q) ? str(q[2]) : '', v: one(q) }))).filter(atMost(8));
      if (!rows.length || rows.some(q => !q.v || q.v[0] < 0)) return false;
      return rows.length === 1 && !rows[0].name ? single(S, rows[0].v) : compared(S, rows);
    }
    const several = str(d, 200)
      .replace(/=\s*[?？]?\s*$/, '')
      .split(/\s*(?:[<>=≤≥,，、;；?？]|\bvs\.?\b|和|与|比较?)\s*/i)
      .filter(Boolean);
    if (several.length > 1 && several.every(q => tokens(q)?.length === 1))
      return compared(S, several.map(q => ({ name: '', v: tokens(q)[0] })).filter(atMost(8)));
    const t = tokens(d);
    if (!t) return false;
    if (t.length === 1) return single(S, t[0]);
    const signs = t.filter((_, i) => i % 2);
    if (signs.every(q => q === '+' || q === '-')) return added(S, t);
    if (t.length > 3) return false;
    const [p, , q] = t;
    if (signs[0] === '/') return fits(S, p, q);
    // Of two factors, the whole number is what the fraction is taken of.
    if (p[1] === 1 && q[1] === 1) return false;
    if (p[1] === 1 || q[1] === 1) return share(S, p[1] === 1 ? q : p, p[1] === 1 ? p[0] : q[0]);
    return area(S, p, q);
  }
);
