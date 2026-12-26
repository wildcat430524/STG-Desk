/** Number-sense kinds: arithmetic written the way it is taught, solved step by step. */
import { C, P, TONES, atMost, clamp, facts, fmt, isNum, isObj, list, measureTextWidth, num, nums, of, opt, pairs, range, str, sum, sure, toneAt, tr } from './core.js';
import { fadd, fdiv, fr, fshow, fsub, lcm, parse, poly, toFrac } from './math.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const first = d => (Array.isArray(d) ? d[0] : d);
const brace = (S, x1, x2, y, text, q = {}) => {
  const m = (x1 + x2) / 2, k = q.up ? -1 : 1;
  S.path(
    `M${P(x1, y)}q0 ${6 * k} 6 ${6 * k}H${P(m - 6)}q6 0 6 ${6 * k}q0 ${-6 * k} 6 ${-6 * k}H${P(x2 - 6)}q6 0 6 ${-6 * k}`,
    { s: q.s || C.ink3, w: 1.4 }, [x1, y, x2, y + 12 * k]
  );
  if (text) S.text(m, y + 22 * k, text, { b: 700, f: q.f || C.head, z: 13 });
};

def('barmodel tapediagram tape stripdiagram 线段图 条形模型 份数图 和差倍', (d, o, S) => {
  if (typeof d === 'string') {
    // Only an explicit two-party multiple, with an unambiguous antecedent.
    // “多了两倍” and “比…多两个” are different operations.
    const m = /^\s*([\p{L}]{1,8})有\s*(\d+(?:\.\d+)?)\s*(?:个|只|本|件|枚|颗|支|份|元)?\s*[,，]\s*([\p{L}]{1,8})是\s*(?:[他她它]|([\p{L}]{1,8}))的\s*(\d{1,2})\s*倍[。.]?\s*$/u.exec(d);
    if (m) {
      const [, a, each, b, source, count] = m;
      if (a === b || (source && source !== a) || !(Number(each) > 0) || !(Number(count) >= 1 && Number(count) <= 20)) return false;
      d = [[a, 1], [b, Number(count)]];
      o = { ...o, each: Number(each) };
    }
  }
  const s = of(d, o),
    rows = pairs(
      isObj(d)
        ? Object.fromEntries(Object.entries(d).filter(([k]) => !/^(total|sum|diff|unit|each|difference|一份)$/i.test(k)))
        : d
    )
      .map(p => [
        str(p[0]),
        /份|×|x|units?|parts?/i.test(str(p[1])) || opt(s, 'total', 'diff', 'each', 'unit') !== undefined ? num(p[1])
          : null,
        num(p[1])
      ])
      .filter(sure(r => r[2] > 0))
      .filter(atMost(8));
  if (!rows.length) return false;
  const parts = rows.every(r => r[1] && Number.isInteger(r[1]) && r[1] <= 20), top = Math.max(...rows.map(r => r[2])),
    W = 340, U = W / top, H = 46, total = num(opt(s, 'total', 'sum', '总数', '一共')),
    diff = num(opt(s, 'diff', 'difference', '相差')), n = sum(rows.map(r => r[2])),
    each = parts
      ? num(opt(s, 'each', '一份'))
          ?? (total ? total / n
            : diff && rows.length > 1 && rows[0][2] !== rows[1][2] ? diff / Math.abs(rows[0][2] - rows[1][2])
            : null)
      : null;
  rows.forEach(([k, , v], i) => {
    const y = i * H, t = toneAt(i), w = v * U;
    S.text(-12, y + 14, k, { a: 'r', b: 700 });
    S.rect(0, y, w, 28, { f: t.soft, s: t.line, w: 1.7, r: 3 });
    if (parts) {
      S.path(range(v - 1, j => `M${P((j + 1) * U, y)}v28`).join(''), { s: t.line, w: 1.2 });
      if (each && U > 24) range(v, j => S.text((j + 0.5) * U, y + 14, fmt(each), { z: 12, b: 600, f: t.text }));
    }
    S.text(
      w + 10, y + 14, parts ? (each ? `${v} × ${fmt(each)} = ${fmt(v * each)}` : tr(`${v} 份`, `${v} parts`)) : fmt(v),
      { a: 'l', b: 700, f: t.text }
    );
  });
  const y = rows.length * H - 8;
  if (diff && rows.length > 1)
    brace(
      S, Math.min(rows[0][2], rows[1][2]) * U, Math.max(rows[0][2], rows[1][2]) * U, y,
      tr(`相差 ${fmt(diff)}`, `difference ${fmt(diff)}`)
    );
  facts(S, [
    total
      && [
        tr('一共', 'Total'),
        parts ? `${rows.map(r => r[2]).join(' + ')} = ${n}${tr(' 份', ' parts')} = ${fmt(total)}` : fmt(total)
      ],
    each && [tr('一份', 'One part'), total ? `${fmt(total)} ÷ ${n} = ${fmt(each)}` : fmt(each)],
    !parts && !total && rows.length > 1 && [tr('一共', 'Total'), fmt(n)]
  ]);
  return true;
});
/** Digits of |v| with `dp` decimals, right-aligned cells. */
def(
  'column columnaddition columnsubtraction columnmultiplication verticaladdition columnarithmetic verticalarithmetic longmultiplication longdivision 竖式 列竖式 竖式计算 长除法 竖式除法 竖式乘法',
  (d, o, S) => {
    const text = str(isObj(d) ? opt(d, 'expr', 'expression', 'calc') : Array.isArray(d) ? d.join('') : d)
        .replace(/\s/g, '')
        .replace(/=.*$/, '')
        .replace(/[−–]/g, '-')
        .replace(/[×xX]/g, '*')
        .replace(/[÷:]/g, '/'),
      m = /^(\d+(?:\.\d+)?)([-+*/])(\d+(?:\.\d+)?)$/.exec(text);
    if (!m) return false;
    const [, A, op, B] = m, W = 21, LH = 28, z = 18;
    const put = (s, right, y, q = {}) => [...s].reverse().forEach((c, i) => S.text(
      (right - i) * W, y, c, { z, m: 1, b: 600, ...q }
    ));
    if (op === '/') {
      if (/\./.test(A + B) || Number(B) === 0 || A.length > 7) return false;
      const b = Number(B);
      let rem = 0, q = '', y = LH;
      const n = A.length, started = [];
      S.text(-14, 0, B, { a: 'r', z, m: 1, b: 600 });
      S.path(
        `M-8 ${-LH * 0.45}q8 ${LH * 0.45} 0 ${LH * 0.95}M-8 ${-LH * 0.5}H${P(n * W - W / 2 + 6)}`,
        { s: C.head, w: 1.8 }, [-10, -LH * 0.5, n * W, LH * 0.5]
      );
      [...A].forEach((c, i) => S.text((i + 0.5) * W - 0, 0, c, { z, m: 1, b: 600 }));
      const steps = [];
      [...A].forEach((c, i) => {
        rem = rem * 10 + Number(c);
        const k = Math.floor(rem / b);
        if (k || q || i === n - 1) {
          q += k;
          started.push([i, k]);
          steps.push([i, rem, k, k * b, rem - k * b]);
          rem -= k * b;
        }
      });
      const names = steps.filter(s => s[2]).filter(atMost(9));
      S.step(tr('写成竖式', 'Set it up'), `${A} ÷ ${B}`);
      let step = 1;
      started.forEach(([i, k]) => {
        const hit = names.findIndex(s => s[0] === i),
          at = hit >= 0 ? hit + 2 : Math.min(names.length + 1, 1 + names.filter(s => s[0] < i).length + 1);
        S.on(at, null, () => S.text((i + 0.5) * W, -LH, k, { z, m: 1, b: 700, f: TONES.accent.text }));
      });
      names.forEach(([i, r, k, prod, left], j) => {
        step = j + 2;
        S.step(
          tr(`商 ${k}`, `digit ${k}`),
          tr(
              `${r} 里有 ${k} 个 ${b}：${k} × ${b} = ${prod}，余 ${left}`,
              `${b} goes into ${r} ${k} times: ${prod}, leaving ${left}`
            )
            + (names[j + 1] || i === n - 1 ? ''
              : tr(`；落下 ${A.slice(i + 1)}，不够除，商补 0`, `; bring down ${A.slice(i + 1)}, too small, write 0`))
        );
        S.on(step, null, () => {
          const p = String(prod);
          [...p].reverse().forEach((c, u) => S.text((i - u + 0.5) * W, y, c, { z, m: 1, f: TONES.info.text }));
          S.text((i - p.length + 0.5) * W - 3, y, '−', { z: 15, f: C.ink2 });
          S.path(`M${P((i - p.length + 0.6) * W, y + LH / 2)}H${P((i + 1) * W)}`, { s: C.ink2, w: 1.4 });
          const next = names[j + 1], show = String(next ? next[1] : Number(A) % b), end = next ? next[0] : n - 1;
          [...show].reverse().forEach((c, u) => S.text((end - u + 0.5) * W, y + LH, c, {
            z, m: 1, b: next ? 400 : 700, f: next ? C.ink : TONES.accent.text
          }));
        });
        y += 2 * LH;
      });
      facts(
        S,
        [`${A} ÷ ${B} = ${fmt(Math.floor(Number(A) / b))}${Number(A) % b ? tr(` 余 ${Number(A) % b}`, ` r ${Number(A) % b}`) : ''}`]
      );
      return true;
    }
    const dA = (A.split('.')[1] || '').length, dB = (B.split('.')[1] || '').length;
    if (op === '*') {
      const a = A.replace('.', ''), b = B.replace('.', '');
      if (a.length > 5 || b.length > 4) return false;
      const full = String(BigInt(a) * BigInt(b)), n = Math.max(full.length, a.length, b.length + 1),
        dot = (s, dp, y, q) => { if (dp) S.circle((n - 1 - dp) * W + W / 2, y + 7, 2.2, { f: q || C.head }); },
        L = (n - b.length - 1) * W - 4;
      put(a, n - 1, 0);
      dot(a, dA, 0);
      put(b, n - 1, LH);
      dot(b, dB, LH);
      S.text(L, LH, '×', { z });
      S.path(`M${P(-W / 2)} ${LH * 1.55}H${P((n - 0.5) * W)}`, { s: C.head, w: 1.8 }, [
        -W / 2, 0, (n - 0.5) * W, LH * 1.55
      ]);
      let y = LH * 2.1;
      const ds = [...b].reverse(), many = ds.length > 1;
      S.step(tr('对齐', 'Line up'), `${A} × ${B}`);
      if (many)
        ds.forEach((c, i) => {
          const p = String(Number(a) * Number(c)), t = toneAt(i);
          S.step(`× ${c}${'0'.repeat(i)}`, `${a} × ${c} = ${p}${i ? tr(`，向左错 ${i} 位`, `, shifted ${i} left`) : ''}`);
          S.on(i + 2, null, () => {
            put(p, n - 1 - i, y, { f: t.text });
            S.text((n + 0.1) * W, y, `${a} × ${c}${'0'.repeat(i)}`, { a: 'l', z: 12, f: t.text });
          });
          y += LH;
        });
      if (many) { S.path(`M${P(-W / 2)} ${y - LH * 0.45}H${P((n - 0.5) * W)}`, { s: C.head, w: 1.8 }); y += LH * 0.1; }
      S.step(tr('相加', 'Add up'), `${A} × ${B} = ${fmt(Number(A) * Number(B), 6)}`);
      S.on(many ? ds.length + 2 : 2, null, () => {
        put(full.padStart(dA + dB + 1, '0'), n - 1, y, { b: 700, f: TONES.accent.text });
        dot(full, dA + dB, y, TONES.accent.line);
      });
      return true;
    }
    const dp = Math.max(dA, dB), a = Math.round(Number(A) * 10 ** dp), b = Math.round(Number(B) * 10 ** dp),
      r = op === '+' ? a + b : a - b;
    if (r < 0 || String(Math.max(a, b)).length > 9) return false;
    const sa = String(a).padStart(dp + 1, '0'), sb = String(b).padStart(dp + 1, '0'),
      sr = String(r).padStart(dp + 1, '0'), n = Math.max(sa.length, sb.length, sr.length) + 1,
      dot = (y, f = C.head) => { if (dp) S.circle((n - 1 - dp) * W + W / 2, y + 7, 2.2, { f }); };
    put(sa, n - 1, 0);
    put(sb, n - 1, LH);
    dot(0);
    dot(LH);
    S.text((n - Math.max(sa.length, sb.length) - 1) * W, LH, op === '+' ? '+' : '−', { z });
    S.path(`M${P(-W / 2)} ${LH * 1.55}H${P((n - 0.5) * W)}`, { s: C.head, w: 1.8 }, [
      -W / 2, 0, (n - 0.5) * W, LH * 1.55
    ]);
    const L = Math.max(sa.length, sb.length),
      PLACE = [
        ['个位', 'ones'], ['十位', 'tens'], ['百位', 'hundreds'], ['千位', 'thousands'], ['万位', 'ten-thousands'],
        ['十万位', 'hundred-thousands'], ['百万位', 'millions'], ['千万位', 'ten-millions'], ['亿位', 'hundred-millions']
      ];
    let carry = 0;
    S.step(tr('数位对齐', 'Line up the places'), text.replace('-', ' − ').replace('+', ' + '));
    for (let i = 0; i < L; i++) {
      const x = Number(sa[sa.length - 1 - i] || 0), y = Number(sb[sb.length - 1 - i] || 0), was = carry,
        v = op === '+' ? x + y + carry : x - y - carry, digit = ((v % 10) + 10) % 10;
      carry = op === '+' ? (v > 9 ? 1 : 0) : v < 0 ? 1 : 0;
      const place = i - dp, name = place >= 0 ? tr(...PLACE[place]) : tr(`小数第 ${-place} 位`, `decimal place ${-place}`);
      S.step(
        name,
        op === '+'
          ? `${x} + ${y}${was ? ' + 1' : ''} = ${v}${carry ? tr('，写 ' + digit + ' 进 1', `, write ${digit}, carry 1`) : ''}`
          : `${carry ? `${x + 10}` : x} − ${y}${was ? ' − 1' : ''} = ${digit}${carry ? tr('，不够减，借 1', ', borrow 1') : ''}`
      );
      S.on(i + 2, null, () => {
        if (i < sr.length)
          S.text(
            (n - 1 - i) * W, LH * 2.1, i === L - 1 && carry && op === '+' ? digit : sr[sr.length - 1 - i],
            { z, m: 1, b: 700, f: TONES.accent.text }
          );
        if (i === L - 1 && carry && op === '+')
          S.text((n - 2 - i) * W, LH * 2.1, '1', { z, m: 1, b: 700, f: TONES.accent.text });
        if (carry && i < L - 1 + (op === '+' ? 1 : 0))
          S.text(
            (n - 2 - i) * W + 7, op === '+' ? LH * 1.32 : -LH * 0.62, op === '+' ? '1' : '·',
            { z: op === '+' ? 11 : 20, b: 700, f: TONES.info.text }
          );
      });
    }
    S.on(L + 1, null, () => dot(LH * 2.1, TONES.accent.line));
    facts(S, [`${A} ${op === '+' ? '+' : '−'} ${B} = ${fmt(r / 10 ** dp, 6)}`]);
    return true;
  }
);
def('areamodel boxmethod multiplicationarea 面积模型 乘法面积 方格乘法 分配律', (d, o, S) => {
  const text = str(
      isObj(d) ? opt(d, 'expr', 'expression') ?? Object.values(d).join('×') : Array.isArray(d) ? d.join('×') : d
    ).replace(/\s/g, ''),
    algebra = /[a-z]/i.test(text);
  let A, B, v = '';
  if (algebra) {
    const m = /^\((.+?)\)\*?×?\((.+?)\)$/.exec(text) || /^\((.+?)\)(?:\^2|²)$/.exec(text);
    if (!m) return false;
    v = /[a-z]/i.exec(text)[0];
    const split = q => {
      const c = poly(parse(q), v);
      return c && c.length <= 3 ? c.map((k, i) => [k, i]).filter(e => e[0]).reverse() : null;
    };
    A = split(m[1]);
    B = split(m[2] || m[1]);
    if (!A || !B || A.length < 1 || B.length < 1) return false;
  } else {
    const n = text.split(/[×*xX·,]/).map(Number);
    if (n.length !== 2 || !n.every(q => Number.isInteger(q) && q > 0 && q < 10000)) return false;
    const parts = q => [...String(q)].map((c, i, all) => Number(c) * 10 ** (all.length - 1 - i))
      .filter(Boolean)
      .map(q2 => [q2, 0]);
    [A, B] = n.map(parts);
  }
  const term = ([k, p]) => (p === 0 ? fmt(k)
      : `${k === 1 ? '' : k === -1 ? '−' : fmt(k)}${v}${p > 1 ? '²'.repeat(p === 2) || `^${p}` : ''}`),
    size = (l, full) => {
      const w = l.map(([k, p]) => (algebra ? (p ? 1.7 : clamp(Math.abs(k) / 4, 0.8, 1.5))
        : 0.55 + Math.sqrt(k / l[0][0])));
      const t = sum(w);
      return w.map(q => q / t * full);
    },
    ws = size(A, 250), hs = size(B, B.length > 1 ? 150 : 74);
  let y = 0;
  const terms = new Map();
  B.forEach((b, j) => {
    let x = 0;
    A.forEach((a, i) => {
      const p = [a[0] * b[0], a[1] + b[1]], t = toneAt(algebra ? 2 - p[1] + (p[1] === 0 ? 0 : 0) : i + j);
      terms.set(p[1], (terms.get(p[1]) || 0) + p[0]);
      S.rect(x, y, ws[i], hs[j], { f: t.soft, s: t.line, w: 1.6 });
      S.text(x + ws[i] / 2, y + hs[j] / 2, term(p), { z: 15, b: 700, f: t.text });
      if (!j) S.text(x + ws[i] / 2, -14, term(a), { b: 700 });
      x += ws[i];
    });
    S.text(-12, y + hs[j] / 2, term(b), { a: 'r', b: 700 });
    y += hs[j];
  });
  const show = l => l.map((q, i) =>
    `${i ? (q[0] < 0 ? ' − ' : ' + ') : ''}${i && q[0] < 0 ? term([-q[0], q[1]]) : term(q)}`)
    .join('');
  facts(
    S,
    algebra
      ? [[
          text.replace(/\*/g, ''),
          show([...terms].sort((p, q) => q[0] - p[0]).map(([p, k]) => [k, p]).filter(q => q[0]))
        ]]
      : [[
          `${sum(A.map(q => q[0]))} × ${sum(B.map(q => q[0]))}`,
          `${B.flatMap(b => A.map(a => fmt(a[0] * b[0]))).join(' + ')} = ${fmt([...terms.values()][0])}`
        ]]
  );
  return true;
});
def('placevalue digits baseten 数位 位值 计数单位 数的组成', (d, o, S) => {
  const n = num(isObj(d) ? Object.values(d)[0] : first(d));
  if (!Number.isInteger(n) || n < 1 || n > 9999) return false;
  const ds = [...String(n)].map(Number),
    names = [['千', 'thousands', 1000], ['百', 'hundreds', 100], ['十', 'tens', 10], ['个', 'ones', 1]].slice(-ds.length),
    W = 128;
  ds.forEach((c, i) => {
    const [zh, en, v] = names[i], x = i * W, t = toneAt(i), u = 7, paths = [];
    const big = v === 1000, sq = (px, py, m) => `M${P(px, py)}h${m * u}v${m * u}h${-m * u}Z`;
    if (v >= 100)
      range(c, k => {
        const px = x + 14 + (k % 5) * (big ? 15 : 12), py = 44 + Math.floor(k / 5) * (big ? 52 : 46) + (k % 5) * 3;
        paths.push(`M${P(px, py)}h38v38h-38Z`);
        if (big) paths.push(`M${P(px, py)}l7 -7h38l-7 7M${P(px + 38, py + 38)}l7 -7v-38`);
      });
    else if (v === 10)
      range(c, k => paths.push(
        `M${P(x + 18 + k * 10, 40)}h${u}v70h${-u}Z${range(9, q => `M${P(x + 18 + k * 10, 47 + q * 7)}h${u}`).join('')}`
      ));
    else
      range(c, k => paths.push(sq(x + 32 + (k % 5) * 13, 48 + Math.floor(k / 5) * 14, 1.2)));
    if (paths.length)
      S.path(paths.join(''), { f: t.soft, s: t.line, w: 1.2 }, [x + 14, 36, x + 100, v >= 100 && c > 5 ? 150 : 112]);
    S.text(x + W / 2, 0, c, { z: 30, b: 700, f: t.text });
    S.text(x + W / 2, 24, tr(`${zh}位`, en), { z: 12, f: C.ink2 });
    if (i) S.path(`M${x + 2} -14V118`, { s: C.rule, w: 1, d: '3 4' });
  });
  facts(S, [[fmt(n), ds.map((c, i) => (c ? `${c}×${names[i][2]}` : '')).filter(Boolean).join(' + ')]]);
  return true;
});
/** Linear side as [x coefficient, constant] in exact fractions. */
const side = q => {
  const c = poly(parse(q), /[a-z]/i.exec(q)?.[0] || 'x');
  return c && c.length <= 2 ? [toFrac(c[1] || 0), toFrac(c[0] || 0)] : null;
};
def('solve linearequation equationsteps balancescale 解方程 天平 方程步骤 一元一次方程', (d, o, S) => {
  const text = str(isObj(d) ? opt(d, 'equation', 'expr') : first(d)).replace(/＝/g, '='), [l, r] = text.split('=');
  if (!r) return false;
  const v = /[a-z]/i.exec(text)?.[0] || 'x';
  let L = side(l), R = side(r);
  if (!L || !R) return false;
  const show = ([a, b]) => {
      const t = a[0] === 0 ? ''
        : a[1] === 1 ? `${Math.abs(a[0]) === 1 ? (a[0] < 0 ? '−' : '') : fmt(a[0])}${v}`
        : `${Math.abs(a[0]) === 1 ? (a[0] < 0 ? '−' : '') : fmt(a[0])}${v}/${a[1]}`;
      return !t ? fshow(b) : b[0] === 0 ? t : `${t} ${b[0] < 0 ? '−' : '+'} ${fshow([Math.abs(b[0]), b[1]])}`;
    },
    frames = [{ L, R, say: tr('两边相等，像一架平衡的天平', 'both sides balance'), op: '' }],
    go = (f, op, say) => { L = f(L); R = f(R); frames.push({ L, R, op, say }); },
    neg = q => (q[0] < 0 ? `+ ${fshow([-q[0], q[1]])}` : `− ${fshow(q)}`);
  if (R[0][0]) {
    const k = R[0];
    go(
      q => [fsub(q[0], k), q[1]], `${k[0] < 0 ? '+' : '−'} ${show([[Math.abs(k[0]), k[1]], [0, 1]])}`,
      tr(`两边同时${k[0] < 0 ? '加' : '减'} ${show([[Math.abs(k[0]), k[1]], [0, 1]])}`, `move the ${v} terms to one side`)
    );
  }
  if (L[1][0]) {
    const k = L[1];
    go(
      q => [q[0], fsub(q[1], k)], neg(k),
      tr(
        `两边同时${k[0] < 0 ? '加' : '减'} ${fshow([Math.abs(k[0]), k[1]])}`,
        `${k[0] < 0 ? 'add' : 'subtract'} ${fshow([Math.abs(k[0]), k[1]])} on both sides`
      )
    );
  }
  if (!L[0][0]) return false;
  if (!(L[0][0] === 1 && L[0][1] === 1)) {
    const k = L[0], inv = Math.abs(k[0]) === 1 && k[1] !== 1;
    go(
      q => [fdiv(q[0], k), fdiv(q[1], k)],
      inv ? `× ${fshow([k[1] * k[0], 1])}` : `÷ ${k[1] === 1 ? fshow(k) : `(${fshow(k)})`}`,
      tr(
        `两边同时${inv ? `乘 ${fshow([k[1] * k[0], 1])}` : `除以 ${fshow(k)}`}`,
        inv ? `multiply both sides by ${k[1] * k[0]}` : `divide both sides by ${fshow(k)}`
      )
    );
  }
  const xr = Math.max(...frames.map(f => measureTextWidth(show(f.R), 17))) + 46,
    small = q => q[0][1] === 1 && q[1][1] === 1 && q[0][0] >= 0 && q[1][0] >= 0 && q[0][0] <= 5 && q[1][0] <= 16,
    scale = frames.every(f => small(f.L) && small(f.R));
  frames.forEach((f, i) => S.step(i ? f.op : tr('原方程', 'Start'), f.say));
  const H = 32, top = scale ? 168 : 0;
  if (scale) {
    S.path('M0 118H-150M0 118H150M0 118V148M-26 148H26', { s: C.ink2, w: 2.6 }, [-160, 118, 160, 150]);
    [-1, 1].forEach(k => S.path(
      `M${k * 150} 118h${-k * 0}M${k * 88 - 62} 104H${k * 88 + 62}l-7 12H${k * 88 - 55}Z`,
      { f: C.paper, s: C.ink2, w: 1.8 }, [k * 88 - 62, 104, k * 88 + 62, 116]
    ));
    frames.forEach((f, i) => S.on(i + 1, i + 1 < frames.length ? i + 1 : null, () => [[f.L, -88], [f.R, 88]].forEach(
      ([q, cx]) => {
        const xs = q[0][0], ones = q[1][0], per = 5, w = xs * 25 + (xs && ones ? 6 : 0) + Math.min(per, ones) * 13;
        let x = cx - w / 2;
        range(xs, () => {
          S.rect(x + 1, 81, 22, 22, { f: TONES.info.soft, s: TONES.info.line, w: 1.6, r: 3 });
          S.text(x + 12, 92, v, { b: 700, i: 1, f: TONES.info.text });
          x += 25;
        });
        if (xs && ones) x += 6;
        if (ones)
          S.path(
            range(ones, j => {
              const px = x + (j % per) * 13 + 6, py = 97 - Math.floor(j / per) * 13;
              return `M${P(px - 5.4, py)}a5.4 5.4 0 1 0 10.8 0a5.4 5.4 0 1 0 -10.8 0`;
            }).join(''),
            { f: TONES.accent.soft, s: TONES.accent.line, w: 1.5 }
          );
      }
    )));
  }
  frames.forEach((f, i) => S.on(i + 1, null, () => {
    const y = top + i * H, last = i === frames.length - 1;
    S.text(-12, y, show(f.L), { a: 'r', z: 17, b: last ? 700 : 500, f: last ? TONES.accent.text : C.head });
    S.text(0, y, '=', { z: 17 });
    S.text(12, y, show(f.R), { a: 'l', z: 17, b: last ? 700 : 500, f: last ? TONES.accent.text : C.head });
    if (f.op) S.text(xr, y - H / 2, f.op, { z: 13, b: 600, f: TONES.info.text });
  }));
  S.grow(-xr, top - 14, xr + 24, top + (frames.length - 1) * H + 14);
  return true;
});
def('jumps numberjumps numberlinejumps hops 数轴跳跃 数轴加减 跳格', (d, o, S) => {
  const v = (Array.isArray(d) ? d
    : isObj(d) ? [opt(d, 'start', 'from') ?? 0, ...list(opt(d, 'jumps', 'steps', 'moves') ?? [])]
    : str(d).replace(/[−–]/g, '-').replace(/\s/g, '').match(/[-+]?\d+(?:\.\d+)?/g) || []).map(num)
    .filter(sure(isNum))
    .filter(atMost(12));
  if (v.length < 2) return false;
  const at = [v[0]];
  v.slice(1).forEach(j => at.push(at.at(-1) + j));
  const lo = Math.min(0, ...at), hi = Math.max(0, ...at), span = hi - lo || 1,
    whole = v.every(Number.isInteger) && span <= 30, W = 420, X = q => (q - lo) / span * W;
  S.line([[-14, 0], [W + 18, 0]], { s: C.ink2, w: 1.7, e: 8, E: 8 });
  const ts = whole ? range(span + 1, i => lo + i) : at;
  ts.forEach(t => {
    S.path(`M${P(X(t), -4)}v8`, { s: C.ink2, w: t === 0 ? 2.4 : 1.3 });
    if (!whole || span <= 16 || t % 5 === 0 || at.includes(t))
      S.text(X(t), 17, fmt(t), { z: 12.5, b: at.includes(t) ? 700 : 400, f: at.includes(t) ? C.head : C.ink2 });
  });
  v.slice(1).forEach((j, i) => {
    const a = X(at[i]), b = X(at[i + 1]), h = clamp(Math.abs(b - a) * 0.55, 24, 78),
      t = j >= 0 ? TONES.info : TONES.accent, k = j >= 0 ? -1 : 1;
    if (!j) return;
    S.curve(
      [a, k * 6 + (k > 0 ? 20 : 0)], [a + (b - a) * 0.2, k * h + (k > 0 ? 20 : 0)],
      [b - (b - a) * 0.2, k * h + (k > 0 ? 20 : 0)], [b, k * 7 + (k > 0 ? 20 : 0)], { s: t.line, w: 2.2, e: 9 }
    );
    S.text(
      (a + b) / 2, k * (h * 0.76 + 12) + (k > 0 ? 20 : 0), `${j > 0 ? '+' : '−'}${fmt(Math.abs(j))}`,
      { b: 700, z: 14, f: t.text }
    );
  });
  S.dot(X(at[0]), 0, { r: 5.4, f: C.head });
  S.dot(X(at.at(-1)), 0, { r: 6, f: TONES.accent.line });
  facts(
    S, [`${fmt(v[0])}${v.slice(1).map(j => ` ${j < 0 ? '−' : '+'} ${fmt(Math.abs(j))}`).join('')} = ${fmt(at.at(-1))}`]
  );
  return true;
});
def('baseconversion radix base numberbase 进制转换 进制 短除法 二进制转换', (d, o, S) => {
  const v = isObj(d) ? [opt(d, 'n', 'number', 'value'), opt(d, 'to', 'base') ?? 2, opt(d, 'from')]
      : Array.isArray(d) ? d
      : [d, 2],
    from = num(v[2]) || (/^0b/i.test(str(v[0])) ? 2 : /^0x/i.test(str(v[0])) ? 16 : 10),
    to = num(v[1]) || num(opt(o, 'to')) || 2, n = parseInt(String(v[0]).replace(/^0[bx]/i, ''), from);
  if (!(n > 0) || n > 1e6 || to < 2 || to > 16) return false;
  const D = '0123456789ABCDEF';
  if (from !== 10) {
    const ds = [...n.toString(from).toUpperCase()], W = 46;
    ds.forEach((c, i) => {
      const p = ds.length - 1 - i, x = i * W, k = D.indexOf(c), t = k ? TONES.accent : TONES.muted;
      S.rect(x, 0, W - 4, 32, { f: t.soft, s: t.line, w: 1.5, r: 4 });
      S.text(x + W / 2 - 2, 16, c, { z: 17, b: 700, m: 1, f: t.text });
      S.text(
        x + W / 2 - 2, -13, `${from}${['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'][p] ?? `^${p}`}`,
        { z: 12, f: C.ink2 }
      );
      S.text(x + W / 2 - 2, 48, k ? fmt(k * from ** p) : '0', { z: 12, b: k ? 700 : 400, f: k ? C.head : C.ink3 });
    });
    facts(S, [`${ds.map((c, i) => D.indexOf(c) * from ** (ds.length - 1 - i)).filter(Boolean).join(' + ')} = ${n}`]);
    return true;
  }
  const rows = [];
  let q = n;
  while (q > 0 && rows.length < 20) { rows.push([q, q % to]); q = Math.floor(q / to); }
  const H = rows.length > 9 ? 23 : 28;
  rows.forEach(([a, r], i) => {
    const y = i * H, x = i * 5;
    S.text(x - 10, y, to, { a: 'r', z: 15, f: C.ink2, m: 1 });
    S.path(`M${P(x - 4, y - H * 0.42)}V${P(y + H * 0.42)}H${P(82)}`, { s: C.ink2, w: 1.5 }, [
      x - 4, y - H * 0.42, 82, y + H * 0.42
    ]);
    S.text(70, y, a, { a: 'r', z: 16, m: 1, b: 600 });
    S.text(104, y, '…', { f: C.ink3 });
    S.text(130, y, D[r], { z: 16, m: 1, b: 700, f: TONES.accent.text });
  });
  S.text(70, rows.length * H, '0', { a: 'r', z: 16, m: 1, f: C.ink3 });
  S.line([[158, (rows.length - 1) * H + 6], [158, -6]], { s: TONES.accent.line, w: 2, e: 9 });
  S.para(210, (rows.length - 1) * H / 2, tr('余数从下往上读', 'read upwards'), 84, {
    z: 12.5, f: TONES.accent.text, n: 2, lh: 17
  });
  facts(S, [`${n}₁₀ = ${n.toString(to).toUpperCase()}${[...String(to)].map(c => '₀₁₂₃₄₅₆₇₈₉'[c]).join('')}`]);
  return true;
});
def('percent hundredgrid percentage 百分比 百格图 百分数', (d, o, S) => {
  const src = isObj(d) ? pairs(d) : Array.isArray(d) && d.length > 1 ? pairs(d) : [['', first(d)]],
    items = src.map(p => {
      const raw = p[1] ?? p[0], v = num(raw);
      return [
        p[1] === undefined ? '' : str(p[0]),
        v === null ? null : /%/.test(str(raw)) ? v * 100 : v <= 1 && !Number.isInteger(v) ? v * 100 : v
      ];
    })
      .filter(sure(p => isNum(p[1]) && p[1] >= 0))
      .filter(atMost(6));
  if (!items.length || sum(items.map(i => i[1])) > 100.5) return false;
  const U = 17;
  S.rect(0, 0, 10 * U, 10 * U, { f: C.sheet, s: C.ink3, w: 1.4 });
  let c = 0;
  items.forEach(([, v], i) => {
    const t = toneAt(i === 0 && items.length === 1 ? 1 : i), n = Math.round(v),
      cells = range(n, k => {
        const q = c + k;
        return `M${Math.floor(q / 10) * U + 1} ${(9 - q % 10) * U + 1}h${U - 2}v${U - 2}h${2 - U}Z`;
      });
    if (cells.length) S.path(cells.join(''), { f: t.line, o: 0.85 });
    c += n;
  });
  S.path(range(9, i => `M${(i + 1) * U} 0v${10 * U}M0 ${(i + 1) * U}h${10 * U}`).join(''), { s: C.rule2, w: 0.8 });
  if (items.length === 1) {
    const v = items[0][1], f = fr(Math.round(v * 100), 10000);
    S.text(10 * U + 26, 62, `${fmt(v, 2)}%`, { a: 'l', z: 28, b: 700, f: TONES.accent.text });
    S.text(10 * U + 26, 96, `= ${fmt(v / 100, 4)}`, { a: 'l', z: 15 });
    S.text(10 * U + 26, 120, `= ${fshow(f)}`, { a: 'l', z: 15 });
  } else
    items.forEach(([k, v], i) => {
      S.rect(10 * U + 22, 10 + i * 26, 12, 12, { f: toneAt(i).line, r: 3 });
      S.text(10 * U + 42, 16 + i * 26, `${k} ${fmt(v, 1)}%`, { a: 'l', b: 600 });
    });
  return true;
});
def('gcd euclid euclidean lcmgcd 最大公约数 辗转相除 辗转相除法 欧几里得算法 最小公倍数', (d, o, S) => {
  const [a0, b0] = nums(isObj(d) ? Object.values(d) : d).map(Math.round);
  if (!(a0 > 0 && b0 > 0) || a0 > 1e6 || b0 > 1e6) return false;
  const [A, B] = a0 >= b0 ? [a0, b0] : [b0, a0], steps = [];
  let [a, b] = [A, B];
  while (b) { steps.push([a, b, Math.floor(a / b), a % b]); [a, b] = [b, a % b]; }
  const g = a, W = 300, k = W / A, show = B * k >= 26 && sum(steps.map(s => s[2])) <= 40;
  let x = 0, y = 0, w = A, h = B, i = 0;
  if (show) {
    S.rect(0, 0, W, B * k, { s: C.ink2, w: 1.8 });
    for (const [, , q] of steps) {
      const t = toneAt(i++), side2 = Math.min(w, h);
      range(q, j => {
        const px = w >= h ? x + j * side2 : x, py = w >= h ? y : y + j * side2;
        S.rect(px * k, py * k, side2 * k, side2 * k, { f: t.soft, s: t.line, w: 1.4 });
        if (side2 * k > 20)
          S.text((px + side2 / 2) * k, (py + side2 / 2) * k, side2, {
            z: clamp(side2 * k / 3, 11, 18), b: 700, f: t.text
          });
      });
      if (w >= h) { x += q * side2; w -= q * side2; } else { y += q * side2; h -= q * side2; }
    }
    S.text(W / 2, -13, A, { b: 700 });
    S.text(-10, B * k / 2, B, { a: 'r', b: 700 });
  }
  const y0 = show ? B * k + 26 : 0;
  steps.filter(atMost(14)).forEach(([p, q, n, r], j) => S.text(
    W / 2, y0 + j * 22, `${p} = ${n} × ${q} + ${r}`,
    { z: 14, b: r ? 500 : 700, f: r ? toneAt(j).text : TONES.accent.text }
  ));
  facts(S, [
    [tr('最大公约数', 'Greatest common divisor'), String(g)], [tr('最小公倍数', 'Least common multiple'), fmt(A * B / g)]
  ]);
  return true;
});
def('dotarray dots dotgrid arrays multiplicationarray 点阵 乘法阵列 阵列', (d, o, S) => {
  const [r, c] = (Array.isArray(d) || isObj(d) ? nums(isObj(d) ? Object.values(d) : d)
    : (str(d).match(/\d+/g) || []).map(Number)).map(Math.round);
  if (!(r > 0 && c > 0) || r > 15 || c > 24) return false;
  const U = 21, split = c > 6 ? 5 : 0;
  S.path(
    range(r * c, i => {
      const x = (i % c) * U + (split && i % c >= split ? 10 : 0), y = Math.floor(i / c) * U;
      return `M${x - 7} ${y}a7 7 0 1 0 14 0a7 7 0 1 0 -14 0`;
    }).join(''),
    { f: TONES.info.line }, [-7, -7, (c - 1) * U + 7 + (split ? 10 : 0), (r - 1) * U + 7]
  );
  const W = (c - 1) * U + (split ? 10 : 0);
  brace(S, -7, W + 7, -14, tr(`每行 ${c} 个`, `${c} in a row`), { up: 1 });
  S.text(-22, (r - 1) * U / 2, tr(`${r} 行`, `${r} rows`), { a: 'r', b: 700 });
  facts(S, [
    `${r} × ${c} = ${r * c}`, split && `${r} × 5 + ${r} × ${c - 5} = ${r * 5} + ${r * (c - 5)}`,
    r !== c && `${c} × ${r} = ${r * c}`
  ]);
  return true;
});
const UNITS = [
  [['km', 1000, '千米'], ['m', 1, '米'], ['dm', 0.1, '分米'], ['cm', 0.01, '厘米'], ['mm', 0.001, '毫米']],
  [['t', 1000, '吨'], ['kg', 1, '千克'], ['g', 0.001, '克'], ['mg', 1e-6, '毫克']],
  [['m³', 1000, '立方米'], ['L', 1, '升'], ['mL', 0.001, '毫升']],
  [['km²', 1e6, '平方千米'], ['ha', 1e4, '公顷'], ['m²', 1, '平方米'], ['dm²', 0.01, '平方分米'], ['cm²', 1e-4, '平方厘米']],
  [['d', 86400, '天'], ['h', 3600, '小时'], ['min', 60, '分'], ['s', 1, '秒'], ['ms', 0.001, '毫秒']],
  [['TB', 1024 ** 4, 'TB'], ['GB', 1024 ** 3, 'GB'], ['MB', 1024 ** 2, 'MB'], ['KB', 1024, 'KB'], ['B', 1, '字节']]
];
def('units convert conversion unitconversion unitladder 单位换算 单位 换算 单位阶梯', (d, o, S) => {
  const text = `${isObj(d) ? Object.values(d).join(' ') : Array.isArray(d) ? d.join(' ') : str(d)} ${str(opt(o, 'to') ?? '')}`.replace(
      /([a-z])\^?2(?=\s|$)/gi, "$1²"
    )
      .replace(/([a-z])\^?3(?=\s|$)/gi, "$1³"),
    has = u => new RegExp(`(?:^|[\\d\\s,，→>])(?:${u[0]}|${u[2]})(?=$|[\\s,，→\\-])`, u[0].length > 1 ? 'i' : '').test(
      text
    ),
    ladder = UNITS.map(l => [l, l.filter(has).length]).sort((a, b) => b[1] - a[1])[0];
  if (!ladder[1]) return false;
  const L = ladder[0], v = num((/[\d.]+/.exec(text) || [])[0]), used = L.filter(has),
    pos = u => text.search(new RegExp(`(?:^|[\\d\\s,，→>])(?:${u[0]}|${u[2]})(?=$|[\\s,，→\\-])`, 'i')),
    src = isNum(v) ? used.reduce((a, b) => (pos(a) <= pos(b) ? a : b)) : null, W = 96, H = 34;
  L.forEach((u, i) => {
    const x = i * W, y = i * H, on = used.includes(u) && (isNum(v) || used.length < L.length),
      t = on ? TONES.accent : TONES.info;
    S.path(`M${x} ${y}h${W}v${H}`, { s: C.rule2, w: 1.4 }, [x, y, x + W, y + H]);
    S.rect(x + 14, y - 34, W - 28, 28, { f: t.soft, s: t.line, w: 1.6, r: 5 });
    S.text(x + W / 2, y - 20, u[0], { b: 700, z: 15, f: t.text });
    if (u[2] !== u[0] && tr('中', 'e') === '中') S.text(x + W / 2, y + 13, u[2], { z: 12, f: C.ink2 });
    if (src)
      S.text(x + W / 2, y - 46, fmt(v * src[1] / u[1], 6), {
        z: 12.5, b: on ? 700 : 500, f: on ? TONES.accent.text : C.ink
      });
    if (i) {
      const k = L[i - 1][1] / u[1];
      S.text(x + (src ? 12 : 4), y - H / 2 - (src ? 46 : 28), `×${fmt(k)}`, {
        z: 12, b: 600, f: TONES.teal.text, a: 'l', h: 1
      });
    }
  });
  facts(S, [[tr('往下走', 'Down'), tr('乘进率', 'multiply')], [tr('往上走', 'Up'), tr('除以进率', 'divide')]]);
  return true;
});
def('modulo modular congruence clockarithmetic 模运算 同余 取模 余数', (d, o, S) => {
  const [a, n] = nums(isObj(d) ? Object.values(d) : typeof d === 'string' ? d.match(/-?\d+/g) || [] : d);
  if (!Number.isInteger(a) || !Number.isInteger(n) || n < 2 || n > 24) return false;
  const r = ((a % n) + n) % n, R = Math.max(74, n * 7), ang = i => -Math.PI / 2 + i * 2 * Math.PI / n;
  S.circle(0, 0, R, { s: C.rule2, w: 1.6 });
  range(n, i => {
    const x = R * Math.cos(ang(i)), y = R * Math.sin(ang(i)), on = i === r;
    S.circle(x, y, 14, { f: on ? TONES.accent.soft : C.sheet, s: on ? TONES.accent.line : C.ink3, w: on ? 2.2 : 1.3 });
    S.text(x, y, i, { b: on ? 700 : 500, f: on ? TONES.accent.text : C.ink });
  });
  const turns = Math.floor(Math.abs(a) / n), total = clamp(turns, 0, 3) + (Math.abs(a) % n) / n, dir = a < 0 ? -1 : 1,
    pts = range(121, i => {
      const u = i / 120, q = -Math.PI / 2 + dir * u * total * 2 * Math.PI,
        rr = R - 28 - (total > 1 ? (1 - u) * 0 + u * Math.min(26, total * 9) : 0);
      return [rr * Math.cos(q), rr * Math.sin(q)];
    });
  if (total > 0) S.line(pts, { s: TONES.info.line, w: 2.2, e: 9, k: 0 });
  facts(S, [`${fmt(a)} = ${fmt(Math.floor(a / n))} × ${n} + ${r}`, [tr('所以', 'So'), `${fmt(a)} ≡ ${r} (mod ${n})`]]);
  return true;
});
