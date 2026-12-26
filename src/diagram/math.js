/**
 * Small math kit for computed diagrams: a safe expression parser (no eval),
 * symbolic derivatives, root and extremum search, exact fractions and the
 * recognition of textbook values such as 3/2, √2 or 2π/3.
 */
import { fmt, isNum, range, sup } from './core.js';

const FUNCS = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, cot: x => 1 / Math.tan(x), sec: x => 1 / Math.cos(x),
  csc: x => 1 / Math.sin(x), asin: Math.asin, acos: Math.acos, atan: Math.atan, arcsin: Math.asin, arccos: Math.acos,
  arctan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, exp: Math.exp, ln: Math.log, lg: Math.log10,
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round,
  sign: Math.sign, sgn: Math.sign, log: (x, b) => (b === undefined ? Math.log10(x) : Math.log(x) / Math.log(b)),
  log2: Math.log2, log10: Math.log10, min: Math.min, max: Math.max, mod: (a, b) => ((a % b) + b) % b,
  sigmoid: x => 1 / (1 + Math.exp(-x)), relu: x => Math.max(0, x), fact: n => gamma(n + 1),
};
const CONST = { pi: Math.PI, π: Math.PI, e: Math.E, tau: 2 * Math.PI };
function gamma(z) {
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  if (Number.isInteger(z) && z < 171) { let p = 1; for (let i = 2; i < z; i++) p *= i; return p; }
  const g = [
    676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];
  let x = 0.99999999999980993;
  z -= 1;
  g.forEach((k, i) => { x += k / (z + i + 1); });
  const t = z + g.length - 0.5;
  return Math.sqrt(2 * Math.PI) * t ** (z + 0.5) * Math.exp(-t) * x;
}

const SUPS = {
  '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9, '⁻': '-', ⁿ: 'n', ˣ: 'x'
};
/** Bring typed, unicode and light LaTeX notation to one spelling. */
export function cleanExpr(src) {
  let s = String(src ?? '').trim().replace(/^\$+|\$+$/g, '');
  for (let i = 0; i < 4 && /\\d?frac/.test(s); i++)
    s = s.replace(/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '(($1)/($2))');
  return s.replace(/\\sqrt\s*\{([^{}]*)\}/g, 'sqrt($1)')
    .replace(/\\(?:left|right|,|;|!)/g, '')
    .replace(/\\(?:cdot|times)/g, '*')
    .replace(/\\leq?\b/g, '<=')
    .replace(/\\geq?\b/g, '>=')
    .replace(/\\([a-zA-Z]+)/g, '$1')
    .replace(/\^\s*\{([^{}]*)\}/g, '^($1)')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻ⁿˣ]+/g, m => `^(${[...m].map(c => SUPS[c]).join('')})`)
    .replace(/[×·∙⋅＊]/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–]/g, '-')
    .replace(/\*\*/g, '^')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≠/g, '!=')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/，/g, ',')
    .replace(/θ/g, 't')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*(\d+\.?\d*|[a-zA-Zπ])/g, 'sqrt($1)');
}

const FUNCTION_PREFIXES = Object.keys(FUNCS).filter(name => name.length > 2).sort((a, b) => b.length - a.length);
/** Parse to a small tree, or null when the text is not an expression. */
export function parse(src) {
  const s = cleanExpr(src);
  const toks = [];
  for (let i = 0; i < s.length;) {
    const rest = s.slice(i);
    let m;
    if ((m = /^\s+/.exec(rest))) { i += m[0].length; continue; }
    if (toks.length >= 160) return null;
    if ((m = /^\d*\.?\d+(?:e[-+]?\d+(?![a-z(]))?/i.exec(rest))) {
      toks.push({ n: Number(m[0]) });
      i += m[0].length;
      continue;
    }
    if ((m = /^[a-zA-Zπ]+\d*/.exec(rest))) {
      const word = m[0];
      let name = [word, word.replace(/\d+$/, '')].find(w => Object.hasOwn(FUNCS, w) || Object.hasOwn(CONST, w));
      if (!name && word.length > 2) name = FUNCTION_PREFIXES.find(f => word.startsWith(f));
      if (!name) name = word.startsWith('pi') ? 'pi' : word[0];
      toks.push(Object.hasOwn(FUNCS, name) ? { f: name } : { v: name });
      i += name.length;
      continue;
    }
    if ((m = /^[-+*/^(),|!]/.exec(rest))) { toks.push({ o: m[0] }); i += 1; continue; }
    return null;
  }
  let p = 0, bars = 0;
  const peek = o => toks[p]?.o === o;
  const eat = o => peek(o) && (p++, true);
  const starts = () => {
    const t = toks[p];
    return t && (t.n !== undefined || t.v || t.f || t.o === '(' || (t.o === '|' && !bars));
  };
  function expr() {
    let a = term();
    while (peek('+') || peek('-')) { const op = toks[p++].o; a = { op, a, b: term() }; }
    return a;
  }
  function term() {
    let a = unary();
    for (;;) {
      if (peek('*') || peek('/')) {
        const op = toks[p++].o;
        a = { op, a, b: unary() };
      } else if (starts())
        a = { op: '*', a, b: power() };
      else
        return a;
    }
  }
  function unary() { if (eat('-')) return { op: 'neg', a: unary() }; if (eat('+')) return unary(); return power(); }
  function power() { const a = post(); return eat('^') ? { op: '^', a, b: unary() } : a; }
  function post() { let a = atom(); while (eat('!')) a = { f: 'fact', args: [a] }; return a; }
  function atom() {
    const t = toks[p++];
    if (!t) throw 0;
    if (t.n !== undefined) return { n: t.n };
    if (t.v) return { v: t.v };
    if (t.o === '(') { const a = expr(); if (!eat(')')) throw 0; return a; }
    if (t.o === '|') { bars++; const a = expr(); bars--; if (!eat('|')) throw 0; return { f: 'abs', args: [a] }; }
    if (t.f) {
      let pow = null;
      if (eat('^')) pow = atom();
      let args;
      if (eat('(')) {
        args = [expr()];
        while (eat(',')) args.push(expr());
        if (!eat(')')) throw 0;
      } else
        args = [implicit()];
      const call = { f: t.f, args };
      return pow ? { op: '^', a: call, b: pow } : call;
    }
    throw 0;
  }
  // sin 2x, ln x: the argument runs to the next + or −.
  function implicit() {
    let a = power();
    while (toks[p] && (toks[p].n !== undefined || toks[p].v)) a = { op: '*', a, b: power() };
    return a;
  }
  try { const tree = expr(); return p === toks.length ? tree : null; } catch { return null; }
}

export function varsOf(t, out = new Set()) {
  if (!t) return out;
  if (t.v && !(t.v in CONST)) out.add(t.v);
  if (t.a) varsOf(t.a, out); if (t.b) varsOf(t.b, out); if (t.args) t.args.forEach(q => varsOf(q, out));
  return out;
}

/** Tree → (env) => number. */
export function build(t) {
  if (t.n !== undefined) { const c = t.n; return () => c; }
  if (t.v) { const k = t.v; return env => (k in env ? env[k] : CONST[k] ?? NaN); }
  if (t.f) {
    const fn = FUNCS[t.f], args = t.args.map(build);
    return args.length === 1 ? env => fn(args[0](env)) : env => fn(...args.map(q => q(env)));
  }
  const a = build(t.a), b = t.b && build(t.b);
  switch (t.op) {
    case '+': return env => a(env) + b(env);
    case '-': return env => a(env) - b(env);
    case '*': return env => a(env) * b(env);
    case '/': return env => a(env) / b(env);
    case 'neg': return env => -a(env);
    default:
      return env => {
        const x = a(env), y = b(env);
        if (x < 0 && !Number.isInteger(y)) {
          const q = 1 / y;
          if (Math.abs(q - Math.round(q)) < 1e-9 && Math.round(q) % 2) return -((-x) ** y);
        }
        return x ** y;
      };
  }
}

/** f(x) from text; accepts "y=…", "f(x)=…". Null when it cannot be read. */
export function fnOf(src, env = {}, arg = 'x') {
  const body = String(src ?? '').replace(/^\s*(?:[a-zA-Z]\s*(?:\(\s*[a-zA-Zθ]\s*\))?)\s*=\s*/, '');
  const tree = parse(body);
  if (!tree) return null;
  const run = build(tree), scope = { ...env };
  const free = [...varsOf(tree)].filter(k => !(k in scope));
  const x = free.includes(arg) ? arg : free[0] || arg;
  const f = value => { scope[x] = value; return run(scope); };
  return Object.assign(f, { tree, text: show(simplifyConst(tree, env)), arg: x, free });
}
/** Put named constants into the printed form: a·sin(bx) with a = 2, b = 1 reads 2sin(x). */
function simplifyConst(t, env) {
  if (!Object.keys(env).some(k => varsOf(t).has(k))) return t;
  const put = q => (q.v && q.v in env ? N(env[q.v])
    : q.n !== undefined || q.v ? q
    : q.f ? { f: q.f, args: q.args.map(put) }
    : { op: q.op, a: put(q.a), ...(q.b ? { b: put(q.b) } : {}) });
  return simplify(put(t));
}

/* ------------------------------------------------------- symbolic helpers */
const N = n => ({ n });
const val = t => (t?.n !== undefined ? t.n : t?.op === 'neg' && t.a.n !== undefined ? -t.a.n : null);
const letter = q => q.v && q.v !== 'e';
const rank = q => (letter(q) || (q.op === '^' && letter(q.a)) ? 0 : q.op === '^' && !q.a.f ? 1 : 2);
const join = (k, rest) => {
  rest.sort((p, q) => rank(p) - rank(q));
  const body = rest.reduce((p, q) => (p ? { op: '*', a: p, b: q } : q), null);
  if (!body) return N(k);
  const abs = Math.abs(k), out = abs === 1 ? body : { op: '*', a: N(abs), b: body };
  return k < 0 ? { op: 'neg', a: out } : out;
};
/** Coefficients [c0, c1, …] when t is a polynomial in x, else null. */
export function poly(t, x = 'x') {
  if (t.n !== undefined) return [t.n];
  if (t.v) return t.v === x ? [0, 1] : null;
  if (t.f) return null;
  const a = poly(t.a, x), b = t.b && poly(t.b, x);
  if (!a || (t.b && !b)) return null;
  const times = (p, q) => {
    const out = Array(p.length + q.length - 1).fill(0);
    p.forEach((u, i) => q.forEach((w, j) => { out[i + j] += u * w; }));
    return out;
  };
  switch (t.op) {
    case 'neg': return a.map(c => -c);
    case '+':
    case '-': return range(Math.max(a.length, b.length), i => (a[i] || 0) + (t.op === '+' ? 1 : -1) * (b[i] || 0));
    case '*': return times(a, b);
    case '/': return b.length === 1 && b[0] ? a.map(c => c / b[0]) : null;
    default:
      {
        if (b.length !== 1 || !Number.isInteger(b[0]) || b[0] < 0 || b[0] > 8) return null;
        let out = [1];
        for (let i = 0; i < b[0]; i++) out = times(out, a);
        return out;
      }
  }
}
const polyTree = (c, x) => c.reduceRight((acc, k, i) => {
  if (!k) return acc;
  const pw = i === 0 ? null : i === 1 ? { v: x } : { op: '^', a: { v: x }, b: N(i) }, abs = Math.abs(k);
  const term = !pw ? N(abs) : abs === 1 ? pw : { op: '*', a: N(abs), b: pw };
  return acc ? { op: k < 0 ? '-' : '+', a: acc, b: term } : k < 0 ? { op: 'neg', a: term } : term;
}, null) || N(0);
export function simplify(t) {
  const out = reduce(t);
  if (!out || !out.op || out.op === '/' || out.op === '^') return out;
  const names = [...varsOf(out)];
  const c = names.length === 1 && !JSON.stringify(out).includes('"e"') ? poly(out, names[0]) : null;
  return c ? polyTree(c, names[0]) : out;
}
function reduce(t) {
  if (!t || t.n !== undefined || t.v) return t;
  if (t.f) return { f: t.f, args: t.args.map(simplify) };
  const a = simplify(t.a), b = t.b && simplify(t.b), x = val(a), y = val(b);
  switch (t.op) {
    case 'neg': return x !== null ? N(-x) : a.op === 'neg' ? a.a : { op: 'neg', a };
    case '+':
      if (x !== null && y !== null) return N(x + y);
      if (x === 0) return b;
      if (y === 0) return a;
      if (y !== null && y < 0) return { op: '-', a, b: N(-y) };
      if (b.op === 'neg') return { op: '-', a, b: b.a };
      return { op: '+', a, b };
    case '-':
      if (x !== null && y !== null) return N(x - y);
      if (y === 0) return a;
      if (x === 0) return simplify({ op: 'neg', a: b });
      if (b.op === 'neg') return { op: '+', a, b: b.a };
      return { op: '-', a, b };
    case '*': {
      let k = 1;
      const rest = [];
      const take = q => {
        const c = val(q);
        if (c !== null)
          k *= c;
        else if (q.op === '*') {
          take(q.a);
          take(q.b);
        } else if (q.op === 'neg') { k = -k; take(q.a); } else rest.push(q);
      };
      take(a);
      take(b);
      if (k === 0) return N(0);
      const over = rest.findIndex(q => q.op === '/' && val(q.a) !== null);
      if (over >= 0) {
        const [q] = rest.splice(over, 1);
        k *= val(q.a);
        const top = join(k, rest);
        return simplify({ op: '/', a: top, b: q.b });
      }
      return join(k, rest);
    }
    case '/':
      if (x === 0) return N(0);
      if (y === 1) return a;
      if (x !== null && x < 0) return { op: 'neg', a: { op: '/', a: N(-x), b } };
      if (a.op === 'neg') return { op: 'neg', a: simplify({ op: '/', a: a.a, b }) };
      return { op: '/', a, b };
    default:
      if (y === 0) return N(1);
      if (y === 1) return a;
      if (x !== null && y !== null && Math.abs(x ** y) < 1e6 && Number.isInteger(x ** y)) return N(x ** y);
      return { op: '^', a, b };
  }
}
export function diff(t, x = 'x') {
  const d = q => diff(q, x);
  if (t.n !== undefined) return N(0);
  if (t.v) return N(t.v === x ? 1 : 0);
  const mul = (a, b) => ({ op: '*', a, b }), div = (a, b) => ({ op: '/', a, b }), pow = (a, b) => ({ op: '^', a, b }),
    f = (n, a) => ({ f: n, args: [a] });
  let out;
  if (t.f) {
    const u = t.args[0], du = d(u);
    const table = {
      sin: () => f('cos', u), cos: () => ({ op: 'neg', a: f('sin', u) }), tan: () => div(N(1), pow(f('cos', u), N(2))),
      exp: () => f('exp', u), ln: () => div(N(1), u), sqrt: () => div(N(1), mul(N(2), f('sqrt', u))),
      log: () => div(N(1), mul(u, f('ln', t.args[1] || N(10)))), lg: () => div(N(1), mul(u, f('ln', N(10)))),
      log2: () => div(N(1), mul(u, f('ln', N(2)))),
      asin: () => div(N(1), f('sqrt', { op: '-', a: N(1), b: pow(u, N(2)) })),
      atan: () => div(N(1), { op: '+', a: N(1), b: pow(u, N(2)) }), abs: () => f('sign', u),
    };
    const make = table[t.f] || table[t.f.replace('arc', 'a')];
    if (!make) return null;
    out = mul(make(), du);
  } else if (t.op === 'neg')
    out = { op: 'neg', a: d(t.a) };
  else if (t.op === '+' || t.op === '-')
    out = { op: t.op, a: d(t.a), b: d(t.b) };
  else if (t.op === '*')
    out = { op: '+', a: mul(d(t.a), t.b), b: mul(t.a, d(t.b)) };
  else if (t.op === '/')
    out = varsOf(t.b).has(x) ? div({ op: '-', a: mul(d(t.a), t.b), b: mul(t.a, d(t.b)) }, pow(t.b, N(2)))
      : div(d(t.a), t.b);
  else if (!varsOf(t.b).has(x))
    out = mul(mul(t.b, pow(t.a, { op: '-', a: t.b, b: N(1) })), d(t.a));
  else if (!varsOf(t.a).has(x))
    out = mul(t.a.v === 'e' ? t : mul(t, f('ln', t.a)), d(t.b));
  else
    return null;
  if (JSON.stringify(out).includes('null')) return null;
  out = simplify(simplify(out));
  const c = poly(out, x);
  return c ? polyTree(c, x) : out;
}

const PREC = { '+': 1, '-': 1, neg: 1.5, '*': 2, '/': 2, '^': 4 };
/** Tree → textbook text: 2x² − 3x + 1. */
export function show(t, parent = 0) {
  if (t.n !== undefined) { const s = fmt(t.n, 4); return t.n < 0 && parent > 1 ? `(${s})` : s; }
  if (t.v) return t.v === 'pi' ? 'π' : t.v;
  if (t.f) {
    const inner = t.args.map(q => show(q)).join(', ');
    if (t.f === 'abs') return `|${inner}|`;
    if (t.f === 'sqrt') return /^[\wπ]$|^\d+$/.test(inner) ? `√${inner}` : `√(${inner})`;
    if (t.f === 'exp') return /^[-−]?[\wπ]+$/.test(inner) ? `e${superscript(inner) || `^(${inner})`}` : `e^(${inner})`;
    if (t.f === 'fact') return /^\w+$/.test(inner) ? `${inner}!` : `(${inner})!`;
    return `${t.f}(${inner})`;
  }
  const p = PREC[t.op];
  let s;
  if (t.op === 'neg')
    s = `−${show(t.a, 1.6)}`;
  else if (t.op === '^') {
    const base = t.a.f ? show(t.a) : show(t.a, 5), e = show(t.b), u = superscript(e);
    s = t.a.f && !['abs', 'sqrt', 'exp', 'fact'].includes(t.a.f) && u
      ? `${t.a.f}${u}(${t.a.args.map(q => show(q)).join(', ')})`
      : base + (u || (/^[\w.]+$/.test(e) ? `^${e}` : `^(${e})`));
  } else if (t.op === '*') {
    const l = show(t.a, 2), r = show(t.b, 2);
    const tight = !/^[\d.]/.test(r)
      && !(/[a-zA-Z)]$/.test(l) && /^[a-z]{2,}/.test(r) && !/^\d+$/.test(l) && !/\)$/.test(l));
    s = tight ? l + r : `${l}·${r}`;
  } else if (t.op === '/')
    s = `${show(t.a, t.a.op === 'neg' && !parent ? 0 : 2)}/${show(t.b, 3)}`;
  else
    s = `${show(t.a, 1)} ${t.op === '-' ? '−' : '+'} ${show(t.b, t.op === '-' ? 1.6 : 1)}`;

  return p < parent ? `(${s})` : s;
}
const superscript = e => (/^[-−]?[\dnx]+$/.test(e) && e.length <= 3 ? sup(e.replace('−', '-')) : '');
/** Typed math as display text, whether or not it parses. */
export function pretty(src) {
  const s = String(src ?? '');
  const eq = /^(.*?)(<=|>=|=|<|>|≤|≥)(.*)$/.exec(cleanExpr(s));
  const side = q => { const t = parse(q); return t ? show(t) : q.trim(); };
  return eq ? `${side(eq[1])} ${eq[2].replace('<=', '≤').replace('>=', '≥')} ${side(eq[3])}` : side(s);
}

/* -------------------------------------------------------------- analysis */
export const slope = (f, x, h = 1e-5) => (f(x + h) - f(x - h)) / (2 * h);
function refine(f, a, b) {
  let fa = f(a);
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2, fm = f(m);
    if (fm === 0) return m;
    if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m;
  }
  return (a + b) / 2;
}
const tidy = x => { const n = Math.round(x * 1e6) / 1e6; return Object.is(n, -0) ? 0 : n; };
const distinct = (xs, eps) => xs.sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1] > eps);
/** Zeros of f on [a, b], touching ones included, jumps excluded. */
export function roots(f, a, b, n = 480) {
  const h = (b - a) / n, out = [];
  const xs = range(n + 1, i => a + i * h), ys = xs.map(f),
    scale = Math.max(1e-9, ...ys.filter(isNum).map(Math.abs).sort((p, q) => p - q).slice(0, Math.ceil(n * 0.8)));
  for (let i = 0; i <= n; i++) {
    if (Math.abs(ys[i]) < 1e-12) { out.push(xs[i]); continue; }
    if (i && isNum(ys[i]) && isNum(ys[i - 1]) && ys[i - 1] !== 0 && ys[i] * ys[i - 1] < 0) {
      const x = refine(f, xs[i - 1], xs[i]);
      if (Math.abs(f(x)) < scale * 0.02) out.push(x);
    }
    if (i && i < n && isNum(ys[i]) && Math.abs(ys[i]) <= Math.abs(ys[i - 1]) && Math.abs(ys[i]) <= Math.abs(ys[i + 1])
        && ys[i - 1] * ys[i + 1] > 0 && Math.abs(ys[i]) < scale * 0.01) {
      const x = peak(q => -Math.abs(f(q)), xs[i - 1], xs[i + 1]);
      if (Math.abs(f(x)) < scale * 1e-6) out.push(x);
    }
  }
  return distinct(out.map(tidy), h * 0.6);
}
function peak(f, a, b) {
  for (let i = 0; i < 70; i++) {
    const m1 = a + (b - a) * 0.382, m2 = b - (b - a) * 0.382;
    if (f(m1) < f(m2)) a = m1; else b = m2;
  }
  return (a + b) / 2;
}
/** Local maxima and minima strictly inside [a, b]. */
export function extrema(f, a, b, n = 480) {
  const h = (b - a) / n, xs = range(n + 1, i => a + i * h), ys = xs.map(f), out = [];
  for (let i = 1; i < n; i++) {
    const [p, q, r] = [ys[i - 1], ys[i], ys[i + 1]];
    if (![p, q, r].every(isNum) || (q === p && q === r)) continue;
    const kind = q >= p && q >= r ? 'max' : q <= p && q <= r ? 'min' : null;
    if (!kind) continue;
    const x = peak(kind === 'max' ? f : t => -f(t), xs[i - 1], xs[i + 1]), y = f(x);
    if (Math.abs(y) > 50 * (Math.abs(p) + Math.abs(r) + 1e-6)) continue;
    if (!isNum(y) || Math.abs(y - q) > (Math.max(...ys.filter(isNum)) - Math.min(...ys.filter(isNum))) * 0.2) continue;
    if (!out.length || x - out.at(-1).x > h) out.push({ x: snap(x), y: snap(y), kind });
  }
  return out;
}
/** Golden-section answers are good to about 1e-7; settle them on nearby clean values. */
export function snap(x) {
  for (const d of [1, 2, 3, 4, 5, 6, 8, 10, 12]) {
    const k = Math.round(x * d) / d;
    if (Math.abs(k - x) < 2e-5) return Object.is(k, -0) ? 0 : k;
  }
  return x;
}
export function integrate(f, a, b, n = 400) {
  const h = (b - a) / n;
  let s = 0;
  for (let i = 0; i <= n; i++) {
    const y = f(a + i * h);
    if (!isNum(y)) return NaN;
    s += y * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2);
  }
  return s * h / 3;
}

/** 1.5 → 3/2, 1.41421 → √2, 2.0944 → 2π/3; otherwise a short decimal. */
export function exact(x, { pi = true, digits = 2 } = {}) {
  if (!isNum(x)) return fmt(x);
  const near = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));
  if (near(x, Math.round(x))) return fmt(Math.round(x));
  const s = x < 0 ? '−' : '', y = Math.abs(x);
  for (let d = 2; d <= 12; d++)
    if (near(y * d, Math.round(y * d))) {
      const n = Math.round(y * d);
      if (d === 10 || d === 5) return fmt(x, 2);
      return `${s}${n}/${d}`;
    }
  if (pi)
    for (const d of [1, 2, 3, 4, 6, 8, 12]) {
      const n = Math.round(y / Math.PI * d);
      if (n && near(y / Math.PI * d, n)) return `${s}${n === 1 ? '' : n}π${d === 1 ? '' : `/${d}`}`;
    }
  const q = y * y;
  if (q < 1000)
    for (const d of [1, 4, 9, 16]) {
      const n = Math.round(q * d);
      if (n && near(q * d, n)) {
        let k = 1, m = n;
        for (let i = 31; i > 1; i--) if (m % (i * i) === 0) { k *= i; m /= i * i; }
        const den = Math.sqrt(d), g = gcd(k, den);
        return `${s}${k / g === 1 ? '' : k / g}√${m}${den / g === 1 ? '' : `/${den / g}`}`;
      }
    }
  return fmt(x, digits);
}

/* ------------------------------------------------------------- fractions */
export const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
export const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);
/** Exact rational [numerator, denominator]. */
export const fr = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return [n / g, d / g]; };
export function toFrac(x) {
  if (Array.isArray(x)) return fr(x[0], x[1]);
  if (typeof x === 'string') {
    const m = /^\s*([-−+]?\d+)\s*\/\s*(\d+)\s*$/.exec(x);
    if (m) return fr(Number(m[1].replace('−', '-')), Number(m[2]));
    x = Number(x.replace('−', '-'));
  }
  if (Number.isInteger(x)) return [x, 1];
  for (let d = 2; d <= 1000; d++) if (Math.abs(x * d - Math.round(x * d)) < 1e-9 * d) return fr(Math.round(x * d), d);
  return fr(Math.round(x * 1e4), 1e4);
}
export const fadd = (a, b) => fr(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
export const fsub = (a, b) => fr(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
export const fmul = (a, b) => fr(a[0] * b[0], a[1] * b[1]);
export const fdiv = (a, b) => fr(a[0] * b[1], a[1] * b[0]);
export const fshow = a => fmt(a[0]) + (a[1] === 1 ? '' : `/${a[1]}`);
export const factorize = n => {
  const out = [];
  for (let p = 2; p * p <= n; p++) while (n % p === 0) { out.push(p); n /= p; }
  if (n > 1) out.push(n);
  return out;
};

/* ------------------------------------------------------------ statistics */
export const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
export const sd = (xs, sample = false) => {
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - (sample ? 1 : 0)));
};
export function quantile(sorted, q) {
  const i = (sorted.length - 1) * q, k = Math.floor(i);
  return sorted[k] + (i - k) * ((sorted[k + 1] ?? sorted[k]) - sorted[k]);
}
export const phi = z => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
export function Phi(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const p = phi(z) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - p : p;
}
export const choose = (n, k) => {
  let r = 1;
  for (let i = 1; i <= k; i++) r = r * (n - k + i) / i;
  return Math.round(r);
};
