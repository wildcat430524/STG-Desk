/** Economics and money kinds: the curves are solved, so every price, area and total is right. */
import { C, P, TONES, atMost, clamp, facts, fmt, isNum, isObj, legend, list, measureTextWidth, num, nums, of, opt, pairs, range, str, sum, sure, toneAt, tr } from './core.js';
import { fnOf, integrate, parse, poly, roots, varsOf } from './math.js';
import { drawArea, drawCurve, frame } from './plane.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const pct = v => {
  const n = num(v);
  return n === null ? null : typeof v === 'string' && v.includes('%') ? n : Math.abs(n) > 0.6 ? n / 100 : n;
};
const { info: I, accent: A, teal: T, warn: W, ok: K, danger: X, muted: M } = TONES;
const money = v => (Math.abs(v) >= 1e4 ? String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ',').replace('-', '−')
  : fmt(v, 2));

/** Price as a function of quantity from "100-2q" or "50-0.5p"; `y=`/`P=`/`Qd=` prefixes are fine. */
function priceCurve(src) {
  const s = str(src, 60).replace(/^\s*[A-Za-z]\w*\s*=\s*/, '').replace(/P/g, 'p').replace(/Q[ds]?/g, 'q');
  let t;
  try { t = parse(s); } catch { return null; }
  if (!t) return null;
  const v = [...varsOf(t)][0] || 'q';
  if (v === 'p') { const c = poly(t, 'p'); return c?.length === 2 && c[1] ? q => (q - c[0]) / c[1] : null; }
  const f = fnOf(s, {}, v);
  return f && isNum(f(1)) ? f : null;
}
def('supplydemand market equilibrium demandsupply 供求 供需 供需曲线 供求曲线 市场均衡 供给需求', (d, o, S) => {
  const s = of(d, o), word = `${typeof d === 'string' ? d : ''} ${str(opt(s, 'shift', 'change', '变化') ?? '')}`,
    arr = Array.isArray(d) ? d : [], D1 = priceCurve(opt(s, 'demand', 'd', '需求') ?? arr[0] ?? ''),
    S1 = priceCurve(opt(s, 'supply', 's', '供给') ?? arr[1] ?? ''), real = Boolean(D1 && S1), D = real ? D1 : q => 10 - q,
    Sp = real ? S1 : q => 2 + q;
  const eq = (f, g, hi) => {
    const r = roots(q => f(q) - g(q), 0, hi).filter(q => q > 1e-9);
    return r.length ? r[0] : null;
  };
  let hi = 10;
  if (real) { hi = 1; while (hi < 1e9 && D(hi) > Sp(hi)) hi *= 2; }
  const q0 = eq(D, Sp, hi);
  if (!q0) return false;
  const p0 = D(q0), xm = q0 * (real ? 1.9 : 2.1), y1 = Math.max(D(xm * 0.02) || 0, Sp(xm) || 0),
    ym = Math.min(y1, p0 * 2.6) * 1.04,
    fr = frame(S, {
      x: [0, xm], y: [0, ym], w: 340, h: 250, xl: tr('数量 Q', 'quantity Q'), yl: tr('价格 P', 'price P'), grid: false,
      xt: false, yt: false
    }),
    { X: X0, Y, h } = fr,
    line = (f, t, name, q = {}) => {
      drawCurve(S, fr, f, { s: t.line, w: 2.6, ...q });
      let x = xm * 0.97;
      while (x > 0 && (f(x) < ym * 0.03 || f(x) > ym * 0.99)) x -= xm * 0.01;
      const falls = f(x) < f(x * 0.9), cutTop = !falls && x < xm * 0.96;
      S.text(X0(x) + (cutTop ? -12 : 9), Y(f(x)) + (falls ? -7 : cutTop ? 2 : 8), name, {
        a: cutTop ? 'r' : 'l', b: 700, z: 14, f: t.text, h: 1
      });
    },
    drop = (q, p, pn, qn, t = { line: C.ink3, text: C.ink }) => {
      S.path(`M0 ${P(Y(p))}H${P(X0(q))}V${P(h)}`, { s: t.line, w: 1.2, d: '4 4', l: 'back' });
      S.text(-8, Y(p), pn, { a: 'r', z: 12, b: 600, f: t.text });
      S.text(X0(q), h + 14, qn, { z: 12, b: 600, f: t.text });
    };
  const tax = num(opt(s, 'tax', '税')), sub = num(opt(s, 'subsidy', '补贴')),
    cap = num(opt(s, 'ceiling', 'pricecap', '限价', '最高价')), low = num(opt(s, 'floor', 'minimum', '最低价')),
    up = /\bup\b|increas|\bris|right|\+|增|升|右/i.test(word),
    down = /\bdown\b|decreas|\bfall|left|(^|\s)-|减|降|左/i.test(word),
    side = /demand|需求|\bd\b/i.test(word) ? 'D' : /supply|供给|\bs\b/i.test(word) ? 'S' : null,
    n1 = v => (real ? fmt(v, 2) : '');
  if (side && (up || down)) {
    const k = (up ? 1 : -1) * p0 * 0.42, D2 = side === 'D' ? q => D(q) + k : D, S2 = side === 'S' ? q => Sp(q) - k : Sp,
      q2 = eq(D2, S2, hi * 2), p2 = D2(q2);
    line(D, I, side === 'D' ? 'D₁' : 'D');
    line(Sp, A, side === 'S' ? 'S₁' : 'S');
    line(side === 'D' ? D2 : S2, side === 'D' ? I : A, `${side}₂`, { d: '7 4' });
    drop(q0, p0, 'P₁', 'Q₁');
    drop(q2, p2, 'P₂', 'Q₂', W);
    S.dot(X0(q0), Y(p0), { f: C.head });
    S.dot(X0(q2), Y(p2), { f: W.line, r: 5 });
    const f1 = side === 'D' ? D : Sp, f2 = side === 'D' ? D2 : S2, qa = q0 * 0.45,
      inv = (f, p) => eq(f, () => p, hi * 3), pa = f1(qa), qb = inv(f2, pa);
    if (qb)
      S.line([[X0(qa) + (qb > qa ? 7 : -7), Y(pa)], [X0(qb) - (qb > qa ? 5 : -5), Y(pa)]], { s: W.line, w: 2, e: 8 });
    const word2 = (a, b) => (b > a + 1e-6 ? tr('上升', 'rises') : tr('下降', 'falls'));
    facts(S, [[
      tr(
        side === 'D' ? `需求${up ? '增加' : '减少'}` : `供给${up ? '增加' : '减少'}`,
        `${side === 'D' ? 'Demand' : 'Supply'} ${up ? 'increases' : 'decreases'}`
      ),
      tr(
        `价格${word2(p0, p2)}，数量${q2 > q0 ? '增加' : '减少'}`,
        `price ${word2(p0, p2)}, quantity ${q2 > q0 ? 'rises' : 'falls'}`
      )
    ]]);
    return true;
  }
  const area = (f, g, a, b, t) => {
    const pts = range(25, i => a + (b - a) * i / 24);
    S.path(
      `M${pts.map(q => P(X0(q), Y(f(q)))).join('L')}L${[...pts].reverse().map(q => P(X0(q), Y(g(q)))).join('L')}Z`,
      { f: t.soft, l: 'back' }
    );
  };
  if (tax || sub) {
    const t = tax || -sub, q2 = eq(D, q => Sp(q) + t, hi * 2);
    if (!q2) return false;
    const pb = D(q2), ps = pb - t, rev = Math.abs(t) * q2,
      dwl = Math.abs(integrate(q => D(q) - Sp(q), Math.min(q2, q0), Math.max(q2, q0)));
    S.path(`M0 ${P(Y(pb))}H${P(X0(q2))}V${P(Y(ps))}H0Z`, { f: (tax ? W : T).soft, l: 'back' });
    area(D, Sp, Math.min(q2, q0), Math.max(q2, q0), X);
    line(D, I, 'D');
    line(Sp, A, 'S');
    line(q => Sp(q) + t, A, tax ? tr('S + 税', 'S + tax') : tr('S − 补贴', 'S − subsidy'), { d: '7 4', w: 1.8 });
    S.path(`M${P(X0(q2), Y(pb))}V${P(Y(ps))}`, { s: W.line, w: 3 });
    drop(q2, pb, n1(pb) || 'Pb', n1(q2) || 'Q₂', W);
    S.path(`M0 ${P(Y(ps))}H${P(X0(q2))}`, { s: W.line, w: 1.2, d: '4 4', l: 'back' });
    S.text(-8, Y(ps), n1(ps) || 'Ps', { a: 'r', z: 12, b: 600, f: W.text });
    S.dot(X0(q0), Y(p0), { f: C.head });
    if (X0(q2) > 60)
      S.text(X0(q2) / 2, (Y(pb) + Y(ps)) / 2, tax ? tr('税收', 'revenue') : tr('补贴支出', 'cost'), {
        z: 12, b: 600, f: (tax ? W : T).text, h: 1
      });
    facts(S, [
      [tr('原来', 'Before'), `P = ${fmt(p0, 2)}, Q = ${fmt(q0, 2)}`], [tr('买方付', 'Buyers pay'), fmt(pb, 2)],
      [tr('卖方得', 'Sellers get'), fmt(ps, 2)], [tax ? tr('税收', 'Revenue') : tr('补贴支出', 'Cost'), fmt(rev, 2)],
      [tr('无谓损失', 'Deadweight loss'), fmt(dwl, 2)]
    ]);
    return true;
  }
  const fix = cap ?? low;
  if (isNum(fix)) {
    const qd = eq(D, () => fix, hi * 3), qs = eq(Sp, () => fix, hi * 3);
    if (!qd || !qs) return false;
    line(D, I, 'D');
    line(Sp, A, 'S');
    drop(q0, p0, fmt(p0, 2), fmt(q0, 2));
    S.path(`M0 ${P(Y(fix))}H${fr.w}`, { s: W.line, w: 2.2 });
    S.text(fr.w + 9, Y(fix), cap !== null ? tr('最高价', 'ceiling') : tr('最低价', 'floor'), {
      a: 'l', b: 700, z: 12, f: W.text
    });
    S.text(-8, Y(fix), fmt(fix, 2), { a: 'r', z: 12, b: 700, f: W.text });
    [[qd, I], [qs, A]].forEach(([q, t]) => {
      S.path(`M${P(X0(q), Y(fix))}V${h}`, { s: t.line, w: 1.2, d: '4 4', l: 'back' });
      S.dot(X0(q), Y(fix), { f: t.line });
      S.text(X0(q), h + 14, fmt(q, 2), { z: 12, b: 600, f: t.text });
    });
    const gap = qd - qs, bind = cap !== null ? cap < p0 : low > p0;
    facts(S, [
      [tr('需求量', 'Demanded'), fmt(qd, 2)], [tr('供给量', 'Supplied'), fmt(qs, 2)],
      bind ? [gap > 0 ? tr('短缺', 'Shortage') : tr('过剩', 'Surplus'), fmt(Math.abs(gap), 2)]
        : tr('没有约束力：市场价已满足', 'not binding')
    ]);
    return true;
  }
  if (real || s.surplus) {
    area(D, () => p0, 0, q0, I);
    area(() => p0, Sp, 0, q0, A);
    S.text(X0(q0 * 0.3), Y((D(q0 * 0.3) + p0) / 2), tr('消费者剩余', 'consumer surplus'), {
      z: 12, b: 600, f: I.text, h: 1
    });
    S.text(X0(q0 * 0.3), Y((Sp(q0 * 0.3) + p0) / 2), tr('生产者剩余', 'producer surplus'), {
      z: 12, b: 600, f: A.text, h: 1
    });
  }
  line(D, I, tr('需求 D', 'D'));
  line(Sp, A, tr('供给 S', 'S'));
  drop(q0, p0, real ? fmt(p0, 2) : 'P*', real ? fmt(q0, 2) : 'Q*');
  S.dot(X0(q0), Y(p0), { f: C.head, r: 5 });
  if (real)
    facts(S, [
      [tr('均衡价格', 'Equilibrium price'), fmt(p0, 2)], [tr('均衡数量', 'quantity'), fmt(q0, 2)],
      [tr('消费者剩余', 'Consumer surplus'), fmt(integrate(q => D(q) - p0, 0, q0), 2)],
      [tr('生产者剩余', 'Producer surplus'), fmt(integrate(q => p0 - Sp(q), 0, q0), 2)]
    ]);
  return true;
});
def('breakeven costvolumeprofit cvp 盈亏平衡 保本点 本量利 盈亏平衡点', (d, o, S) => {
  const s = of(d, o), a = Array.isArray(d) ? d : [], F = num(opt(s, 'fixed', 'fixedcost', '固定成本') ?? a[0]),
    p = num(opt(s, 'price', '单价', '售价') ?? a[1]),
    v = num(opt(s, 'variable', 'cost', 'unitcost', 'variablecost', '变动成本', '单位成本') ?? a[2]);
  if (!(F > 0 && p > 0 && v >= 0) || p <= v) return false;
  const q = F / (p - v), xm = q * 2, ym = p * xm,
    fr = frame(S, {
      x: [0, xm], y: [0, ym], w: 380, h: 250, box: true, xl: tr('销量', 'units sold'), yl: tr('金额', 'money')
    }),
    { X: X0, Y } = fr;
  S.poly([[0, Y(0)], [0, Y(F)], [X0(q), Y(p * q)]], { f: X.soft, l: 'back' });
  S.poly([[X0(q), Y(p * q)], [X0(xm), Y(p * xm)], [X0(xm), Y(F + v * xm)]], { f: K.soft, l: 'back' });
  const L = (y0, y1, t, n, q2) => {
    S.path(`M0 ${P(Y(y0))}L${P(X0(xm), Y(y1))}`, { s: t.line, w: 2.4, ...q2 });
    S.lines.push([[[0, Y(y0)], [X0(xm), Y(y1)]], 1]);
    S.text(X0(xm) + 9, Y(y1), n, { a: 'l', b: 700, z: 12.5, f: t.text });
  };
  L(0, p * xm, I, tr('收入', 'revenue'));
  L(F, F + v * xm, A, tr('总成本', 'total cost'));
  L(F, F, M, tr('固定成本', 'fixed cost'), { s: C.ink3, w: 1.6, d: '5 4' });
  S.path(`M${P(X0(q), Y(p * q))}V${fr.h}`, { s: C.ink2, w: 1.3, d: '4 4' });
  S.dot(X0(q), Y(p * q), { r: 5.5, f: C.head });
  S.text(X0(q) * 0.3, Y(F * 0.62), tr('亏', 'loss'), { b: 700, f: X.text });
  S.text(X0(xm) * 0.87, Y((p * xm * 0.87 + F + v * xm * 0.87) / 2), tr('赚', 'profit'), { b: 700, f: K.text });
  S.label(X0(q), Y(p * q), tr(`保本：${fmt(q, 2)} 件`, `break-even: ${fmt(q, 2)}`), { p: 'nw', b: 700 });
  facts(S, [
    [tr('保本销量', 'Break-even'), `${fmt(F)} ÷ (${fmt(p)} − ${fmt(v)}) = ${fmt(q, 2)}`],
    !Number.isInteger(Number(q.toFixed(6)))
      && [tr('至少卖', 'At least'), tr(`${Math.ceil(q)} 件`, `${Math.ceil(q)} units`)],
    [tr('保本收入', 'Revenue there'), money(p * q)]
  ]);
  return true;
});
def('compound compoundinterest interest savings growth 复利 单利 利息 复利增长 存款', (d, o, S) => {
  const s = of(d, o), a = Array.isArray(d) ? d : [],
    p = num(opt(s, 'principal', 'p', 'P', 'start', 'amount', '本金') ?? a[0]) ?? 1000,
    r = pct(opt(s, 'rate', 'r', 'interest', '利率', '年利率') ?? a[1]),
    n = Math.round(num(opt(s, 'years', 'n', 't', 'periods', '年', '年数') ?? a[2]) ?? 30),
    add = num(opt(s, 'monthly', 'yearly', 'add', '每年存')) || 0;
  if (!(p > 0) || !(r > 0 && r < 1) || !(n >= 2 && n <= 60)) return false;
  const cp = range(n + 1, i => p * (1 + r) ** i + (add ? add * ((1 + r) ** i - 1) / r : 0)),
    sp = range(n + 1, i => p + p * r * i + add * i),
    fr = frame(S, { x: [0, n], y: [0, cp[n] * 1.08], w: 380, h: 240, box: true, xl: tr('年', 'years') }),
    pts = l => l.map((v, i) => [fr.X(i), fr.Y(v)]);
  S.path(
    `M${pts(cp).map(q => P(...q)).join('L')}L${pts(sp).reverse().map(q => P(...q)).join('L')}Z`,
    { f: A.soft, l: 'back' }
  );
  S.line(pts(sp), { s: I.line, w: 2.2 });
  S.line(pts(cp), { s: A.line, w: 2.8 });
  S.dot(fr.X(n), fr.Y(cp[n]), { f: A.line });
  S.dot(fr.X(n), fr.Y(sp[n]), { f: I.line });
  const near = fr.Y(sp[n]) - fr.Y(cp[n]) < 34, up = near ? 17 - (fr.Y(sp[n]) - fr.Y(cp[n])) / 2 : 0;
  S.text(fr.w + 10, fr.Y(cp[n]) - 8 - up, tr('复利', 'compound'), { a: 'l', b: 700, f: A.text });
  S.text(fr.w + 10, fr.Y(cp[n]) + 8 - up, money(cp[n]), { a: 'l', b: 700, f: A.text });
  S.text(fr.w + 10, fr.Y(sp[n]) - 8 + up, tr('单利', 'simple'), { a: 'l', b: 600, f: I.text });
  S.text(fr.w + 10, fr.Y(sp[n]) + 8 + up, money(sp[n]), { a: 'l', b: 600, f: I.text });
  const dbl = Math.log(2) / Math.log(1 + r);
  S.probe(tr('两条线的差', 'Gap'), cp.map((v, i) => [
    fr.X(i), fr.Y(v), tr(`第 ${i} 年 · 差额 ${money(v - sp[i])}`,
      `Year ${i} · gap ${money(v - sp[i])}`), fr.X(i), fr.Y(sp[i])
  ]), Math.ceil(n / 2));
  facts(S, [
    [tr('复利', 'Compound'), `${fmt(p)} × (1 + ${fmt(r, 4)})^${n}${add ? ' + …' : ''} = ${money(cp[n])}`],
    [tr('利滚利多出', 'Extra'), money(cp[n] - sp[n])],
    [tr('翻倍要', 'Doubles in'), tr(`${fmt(dbl, 1)} 年`, `${fmt(dbl, 1)} years`)]
  ]);
  return true;
});
def('lorenz gini lorenzcurve inequality 洛伦兹曲线 基尼系数 收入分配 贫富差距', (d, o, S) => {
  const vs = nums(isObj(d) ? opt(d, 'shares', 'income', 'values', 'data') ?? Object.values(d) : d).filter(v => v >= 0).sort(
    (a, b) => a - b
  );
  if (vs.length < 2 || !(sum(vs) > 0)) return false;
  const all = sum(vs), n = vs.length, c = [0];
  vs.forEach(v => c.push(c.at(-1) + v / all));
  const g = 1 - sum(range(n, i => (c[i] + c[i + 1]) / n)),
    fr = frame(S, {
      x: [0, 100], y: [0, 100], w: 260, h: 260, box: true, xl: tr('人口累计 %（从穷到富）', 'population %, poorest first'),
      yl: tr('收入累计 %', 'income %')
    }),
    pts = c.map((v, i) => [fr.X(i / n * 100), fr.Y(v * 100)]);
  S.path(`M${pts.map(q => P(...q)).join('L')}Z`, { f: A.soft });
  S.path(`M${P(0, 260)}L${P(260, 0)}`, { s: C.ink2, w: 1.6, d: '5 4' });
  S.line(pts, { s: A.line, w: 2.6 });
  pts.slice(1, -1).forEach(q => S.dot(...q, { f: A.line }));
  S.text(92, 152, tr('完全平均', 'perfect equality'), { z: 12, t: -45, f: C.ink2 });
  const wide = c.reduce((b, v, i) => (i / n - v > b[0] ? [i / n - v, i / n, v] : b), [0, 0.5, 0.3]);
  S.text(fr.X(wide[1] * 100 - 5), fr.Y((wide[1] + wide[2]) * 50 + 3), 'A', { b: 700, z: 17, f: A.text });
  S.text(236, 240, 'B', { b: 700, z: 17, f: C.ink2 });
  facts(S, [
    [tr('基尼系数', 'Gini'), `A ÷ (A + B) = ${fmt(g, 3)}`],
    [
      tr(`最富的 ${fmt(100 / n, 1)}%`, `Top ${fmt(100 / n, 1)}%`),
      tr(`占 ${fmt(vs.at(-1) / all * 100, 1)}%`, `hold ${fmt(vs.at(-1) / all * 100, 1)}%`)
    ]
  ]);
  return true;
});
def('taxbrackets progressivetax marginaltax taxes tieredpricing 累进税率 超额累进 个税 所得税 阶梯计价 阶梯电价', (d, o, S) => {
  const s = of(d, o), x = num(opt(s, 'income', 'amount', 'value', 'x', '收入', '用量')),
    raw = opt(s, 'brackets', 'rates', 'tiers', '税率', '档') ?? (Array.isArray(d) ? d : null);
  if (!(x > 0) || !raw) return false;
  const price = pairs(raw).some(q => num(q[1]) > 0 && num(q[1]) <= 0.6 && !/%/.test(str(q[1])))
      && Boolean(opt(s, 'unit', 'price')),
    bs = pairs(raw)
      .map(q => [q[0] === null || q[0] === '' ? 0 : num(q[0]), price ? num(q[1]) : pct(q[1])])
      .filter(sure(q => isNum(q[0]) && isNum(q[1])))
      .sort((a, b) => a[0] - b[0])
      .filter(atMost(10));
  if (!bs.length) return false;
  const cut = bs.map(([lo, r], i) => {
      const hi = bs[i + 1]?.[0] ?? Infinity, take = Math.max(0, Math.min(x, hi) - lo);
      return { lo, hi, r, take, tax: take * r };
    }),
    used = cut.filter(q => q.take > 0), total = sum(used.map(q => q.tax)), top = Math.max(...bs.map(q => q[1])),
    xm = Math.max(x * 1.12, (used.at(-1).hi < Infinity ? Math.min(used.at(-1).hi, x * 1.4) : 0)),
    fr = frame(S, {
      x: [0, xm], y: [0, top * (price ? 1 : 100) * 1.15], w: 440, h: 190, box: true,
      xl: price ? '' : tr('收入', 'income'), yl: price ? tr('单价', 'price') : tr('税率 %', 'rate %'),
      xt: used.map(q => [q.lo, money(q.lo)])
    }),
    v = q => fr.Y(q * (price ? 1 : 100));
  used.forEach((q, i) => {
    const t = toneAt(i), a = fr.X(q.lo), b = fr.X(q.lo + q.take);
    S.rect(a, v(q.r), b - a, fr.h - v(q.r), { f: t.soft, s: t.line, w: 1.6 });
    const label = money(q.tax);
    if (b - a > measureTextWidth(label, 13) + 6 && fr.h - v(q.r) > 20)
      S.text((a + b) / 2, (v(q.r) + fr.h) / 2, label, { b: 700, f: t.text });
    S.text((a + b) / 2, v(q.r) - 10, price ? fmt(q.r) : `${fmt(q.r * 100)}%`, { z: 12, b: 700, f: t.text });
  });
  S.path(`M${P(fr.X(x), -4)}V${fr.h}`, { s: C.head, w: 1.8, d: '5 4' });
  S.text(fr.X(x), -17, money(x), { b: 700 });
  facts(S, [
    [tr('每段的面积就是那段的', 'Each area is that part'), price ? tr('费用', 'of the bill') : tr('税', 'of the tax')],
    [
      tr('合计', 'Total'),
      used.length > 5 ? money(total) : `${used.map(q => money(q.tax)).join(' + ')} = ${money(total)}`
    ],
    [
      price ? tr('平均单价', 'Average price') : tr('实际税率', 'Effective rate'),
      price ? fmt(total / x) : `${fmt(total / x * 100, 2)}%`
    ]
  ]);
  return true;
});
def('candlestick kline ohlc candles k线 k线图 蜡烛图', (d, o, S) => {
  const rows = (Array.isArray(d) ? (d.length === 4 && d.every(q => isNum(num(q))) ? [d] : d)
    : isObj(d) ? Object.entries(d).map(([k, v]) => [k, ...list(v)])
    : []).map(r => {
    const a = Array.isArray(r) ? r
        : isObj(r) ? [str(r), opt(r, 'open', 'o'), opt(r, 'high', 'h'), opt(r, 'low', 'l'), opt(r, 'close', 'c')]
        : [],
      n = a.length > 4 ? a.slice(1, 5).map(num) : a.map(num);
    return { k: a.length > 4 ? str(a[0]) : '', v: n };
  })
    .filter(sure(r => r.v.length === 4 && r.v.every(isNum)))
    .filter(atMost(60));
  if (rows.length < 1) return false;
  const lo = Math.min(...rows.map(r => Math.min(...r.v))), hi = Math.max(...rows.map(r => Math.max(...r.v))),
    pad = (hi - lo) * 0.08 || 1, U = clamp(400 / rows.length, 14, 74),
    fr = frame(S, {
      x: [0, rows.length], y: [lo - pad, hi + pad], w: U * rows.length, h: 230, box: true,
      xt: rows.length <= 12 ? rows.map((r, i) => [i + 0.5, r.k]).filter(q => q[1]) : false,
      ...(rows.length === 1 ? { yt: false } : {})
    });
  rows.forEach(({ v: [a, h, l, c] }, i) => {
    const x = fr.X(i + 0.5), up = c >= a, t = up ? A : T, w = Math.min(26, U * 0.6), top = Math.max(h, a, c),
      bot = Math.min(l, a, c);
    S.path(
      `M${P(x, fr.Y(top))}V${P(fr.Y(Math.max(a, c)))}M${P(x, fr.Y(Math.min(a, c)))}V${P(fr.Y(bot))}`,
      { s: t.line, w: 1.6 }
    );
    S.rect(x - w / 2, fr.Y(Math.max(a, c)), w, Math.max(1.5, Math.abs(fr.Y(a) - fr.Y(c))), {
      f: up ? C.sheet : t.line, s: t.line, w: 1.6
    });
    if (rows.length === 1)
      [[tr('最高', 'high'), top, 1], [tr('最低', 'low'), bot, 1], [tr('开盘', 'open'), a, -1], [tr('收盘', 'close'), c, -1]].forEach(
        ([n, q, k]) => {
          S.path(`M${P(x + (k > 0 ? 4 : -w / 2 - 2), fr.Y(q))}h${k * 24}`, { s: C.ink3, w: 1 });
          S.text(x + k * 34 + (k < 0 ? -w / 2 + 2 : 0), fr.Y(q), `${n} ${fmt(q)}`, {
            a: k > 0 ? 'l' : 'r', z: 12, h: 1
          });
        }
      );
  });
  legend(S, fr.w / 2, fr.h + 36, [
    [tr('空心：收盘高于开盘（涨）', 'hollow: closed higher'), A, 'open'], [tr('实心：收盘低于开盘（跌）', 'filled: closed lower'), T]
  ]);
  return true;
});
def('cashflow npv dcf irr presentvalue 现金流 净现值 现值 折现 内部收益率', (d, o, S) => {
  const s = of(d, o),
    cf = nums(isObj(d) ? opt(d, 'flows', 'cashflow', 'cashflows', 'cf', 'cash', 'payments', 'values', '现金流') : d).filter(
      atMost(16)
    ),
    r = pct(opt(s, 'rate', 'r', 'discount', '折现率')) ?? 0.1;
  if (cf.length < 2) return false;
  const pv = cf.map((v, i) => v / (1 + r) ** i), npv = sum(pv), f = q => sum(cf.map((v, i) => v / (1 + q) ** i));
  let irr = null;
  {
    let a = -0.9, b = 5;
    if (f(a) * f(b) < 0) {
      for (let i = 0; i < 90; i++) { const m = (a + b) / 2; if (f(a) * f(m) <= 0) b = m; else a = m; }
      irr = (a + b) / 2;
    }
  }
  const top = Math.max(0, ...cf), low = Math.min(0, ...cf), U = clamp(440 / cf.length, 34, 82),
    fr = frame(S, {
      x: [0, cf.length], y: [low * 1.18, top * 1.18 || 1], w: U * cf.length, h: 230, box: true,
      xt: cf.map((_, i) => [i + 0.5, String(i)]), xl: tr('第几年', 'year'), yt: false, grid: false
    }),
    w = Math.min(38, U * 0.62);
  S.path(`M0 ${P(fr.Y(0))}H${fr.w}`, { s: C.ink2, w: 1.4 });
  cf.forEach((v, i) => {
    const x = (i + 0.5) * U, t = v >= 0 ? I : A, y = fr.Y(Math.max(v, 0)), hgt = Math.abs(fr.Y(v) - fr.Y(0));
    if (!v) return;
    S.rect(x - w / 2, y, w, hgt, { f: t.soft, s: t.line, w: 1.4, r: 3 });
    if (i) S.rect(x - w / 2, fr.Y(Math.max(pv[i], 0)), w, Math.abs(fr.Y(pv[i]) - fr.Y(0)), { f: t.line, r: 3 });
    S.text(x, v >= 0 ? y - 10 : y + hgt + 11, money(v), { z: 12, b: 600, f: t.text });
    if (i && Math.abs(fr.Y(pv[i]) - fr.Y(0)) > 17 && measureTextWidth(money(Math.round(pv[i])), 11.5) < w - 2)
      S.text(x, fr.Y(pv[i] / 2), money(Math.round(pv[i])), { z: 11.5, b: 600, f: C.sheet, l: 'plain' });
  });
  facts(S, [
    [tr('浅色', 'Light'), tr('那年收到的钱', 'cash that year')],
    [tr('深色', 'Dark'), tr(`折到今天（${fmt(r * 100)}%）`, `worth today at ${fmt(r * 100)}%`)], [tr('净现值', 'NPV'), money(npv)],
    irr !== null && [tr('内部收益率', 'IRR'), `${fmt(irr * 100, 2)}%`]
  ]);
  return true;
});
def('loan mortgage amortization 贷款 房贷 等额本息 按揭 还款', (d, o, S) => {
  const s = of(d, o), a = Array.isArray(d) ? d : [], p = num(opt(s, 'principal', 'amount', '本金', '贷款额') ?? a[0]),
    r = pct(opt(s, 'rate', 'r', '利率', '年利率') ?? a[1]),
    n = Math.round(num(opt(s, 'years', 'n', '年', '年数') ?? a[2]) ?? 0);
  if (!(p > 0 && r > 0 && r < 0.6 && n >= 1 && n <= 40)) return false;
  const i = r / 12, m = n * 12, pay = p * i * (1 + i) ** m / ((1 + i) ** m - 1), ys = [];
  let left = p;
  range(n, () => {
    let int = 0;
    range(12, () => { const q = left * i; int += q; left -= pay - q; });
    ys.push([int, pay * 12 - int]);
  });
  const U = clamp(430 / n, 11, 60),
    fr = frame(S, {
      x: [0, n], y: [0, pay * 12 * 1.06], w: U * n, h: 220, box: true,
      xt: range(n).filter(k => n <= 12 || (k + 1) % 5 === 0 || k === 0).map(k => [k + 0.5, String(k + 1)]),
      xl: tr('第几年', 'year')
    }),
    w = Math.max(6, U - 4), bars = (f, t) => S.path(ys.map((q, k) => f(q, k)).join(''), { f: t.line });
  bars(
    ([int, pr], k) => `M${P((k + 0.5) * U - w / 2, fr.h)}v${P(-(fr.h - fr.Y(pr)))}h${P(w)}v${P(fr.h - fr.Y(pr))}Z`, I
  );
  bars(
    ([int, pr], k) => `M${P((k + 0.5) * U - w / 2, fr.Y(pr) - 1.5)}V${P(fr.Y(pr + int))}h${P(w)}V${P(fr.Y(pr) - 1.5)}Z`,
    A
  );
  legend(S, fr.w / 2, fr.h + 54, [[tr('还的本金', 'principal'), I], [tr('还的利息', 'interest'), A]]);
  facts(S, [
    [tr('每月还', 'Monthly'), money(Math.round(pay * 100) / 100)],
    [tr('总利息', 'Total interest'), money(Math.round(pay * m - p))],
    [tr('利息相当于本金的', 'Interest / principal'), `${fmt((pay * m - p) / p * 100, 1)}%`]
  ]);
  return true;
});
def('ppf productionpossibility opportunitycost 生产可能性边界 生产可能性曲线 机会成本', (d, o, S) => {
  const e = (isObj(d) ? Object.entries(d) : pairs(d)).filter(q => num(q[1]) > 0)
    .map(q => [str(q[0], 16), num(q[1])])
    .filter(atMost(2));
  if (e.length < 2) return false;
  const [[xn, xm], [yn, ym]] = e,
    fr = frame(S, { x: [0, xm * 1.18], y: [0, ym * 1.18], w: 300, h: 250, xl: xn, yl: yn, grid: false }),
    f = x => ym * Math.sqrt(Math.max(0, 1 - (x / xm) ** 2));
  drawArea(S, fr, f, 0, xm, { f: I.soft });
  drawCurve(S, fr, f, { s: I.line, w: 2.8, from: 0, to: xm });
  const a = xm * 0.35, b = xm * 0.75,
    pt = (x, y, n, t, p) => {
      S.dot(fr.X(x), fr.Y(y), { r: 5, f: t.line });
      S.label(fr.X(x), fr.Y(y), n, { p, b: 700, f: t.text, g: 9 });
    };
  S.path(`M${P(fr.X(a), fr.Y(f(a)))}V${P(fr.Y(f(b)))}H${P(fr.X(b))}`, { s: A.line, w: 1.6, d: '4 3' });
  pt(a, f(a), 'A', A, 'ne');
  pt(b, f(b), 'B', A, 'ne');
  pt(xm * 0.3, ym * 0.3, tr('没用足', 'idle capacity'), W, 's');
  pt(xm * 0.98, ym * 0.85, tr('现在做不到', 'out of reach'), { line: C.ink3, text: C.ink2 }, 's');
  facts(S, [
    [
      tr('从 A 到 B', 'From A to B'),
      tr(
        `多 ${fmt(b - a, 1)} ${xn}，少 ${fmt(f(a) - f(b), 1)} ${yn}`,
        `${fmt(b - a, 1)} more ${xn} costs ${fmt(f(a) - f(b), 1)} ${yn}`
      )
    ],
    [tr('每多 1 份的代价', 'Cost of one more'), fmt((f(a) - f(b)) / (b - a), 2)]
  ]);
  return true;
});
