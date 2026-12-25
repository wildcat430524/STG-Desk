/** One unknown on the number line: inequalities, systems of them, intervals and marked points. */
import { C, P, TONES, atMost, clamp, facts, fmt, isNum, isObj, measureTextWidth, num, opt, range, str, ticks, toneAt, tr } from './core.js';
import { build, cleanExpr, exact, parse, poly, pretty, roots, snap, varsOf } from './math.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };

/* ------------------------------------------------------------- reading */
const valueOf = s => {
  const t = str(s).replace(/\s+/g, '');
  if (/^\+?(?:∞|inf(?:inity)?|oo|\\infty)$/i.test(t)) return Infinity;
  if (/^[-−–](?:∞|inf(?:inity)?|oo|\\infty)$/i.test(t)) return -Infinity;
  const tree = parse(cleanExpr(t));
  return num(t) ?? (tree && !varsOf(tree).size ? build(tree)({}) : null);
};
const OPEN = /[(（\]]/, inside = (x, p) => x === p || Math.abs(x - p) < 1e-9 * Math.max(1, Math.abs(p));

/** "[-2, 3)" → { test, cuts }. */
function bracket(s) {
  const m = /^\s*([[(（\]])\s*([^,，;；]+)[,，;；]([^\])）[]+)([\])）[])\s*$/.exec(s);
  if (!m) return null;
  const a = valueOf(m[2]), b = valueOf(m[3]);
  if (typeof a !== 'number' || typeof b !== 'number' || !(a <= b)) return null;
  const left = !OPEN.test(m[1]), right = m[4] === ']';
  return {
    cuts: [a, b].filter(isNum),
    test: x => (x > a && x < b && !inside(x, a) && !inside(x, b)) || (left && inside(x, a)) || (right && inside(x, b))
  };
}
/** Where h changes sign, touches zero, jumps or stops being defined. */
function breaks(tree, name, h) {
  const c = poly(tree, name);
  if (c) {
    while (c.length > 1 && Math.abs(c.at(-1)) < 1e-12) c.pop();
    if (c.length < 2) return [];
    if (c.length === 2) return [-c[0] / c[1]];
    if (c.length === 3) {
      const D = c[1] * c[1] - 4 * c[2] * c[0];
      return D < -1e-12 ? [] : [-1, 1].map(k => (-c[1] + k * Math.sqrt(Math.max(0, D))) / (2 * c[2]));
    }
  }
  const R = c ? Math.min(200, 1 + Math.max(...c.slice(0, -1).map(q => Math.abs(q / c.at(-1))))) : 30, n = 1500,
    out = roots(h, -R, R, n), side = x => { const v = h(x); return isNum(v) ? Math.sign(v) : 'none'; };
  let before = side(-R);
  for (let i = 1; i <= n; i++) {
    const now = side(-R + 2 * R * i / n);
    if (now !== before && now !== 0 && before !== 0) {
      let a = -R + 2 * R * (i - 1) / n, b = -R + 2 * R * i / n;
      for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if (side(m) === before) a = m; else b = m; }
      out.push((a + b) / 2);
    }
    before = now;
  }
  return out;
}
const HOLDS = {
  '<': v => v < 0, '>': v => v > 0, '≤': v => v <= 0, '≥': v => v >= 0, '=': v => v === 0, '≠': v => v !== 0
};
/** "x^2 - x > 6", "-1 <= x < 4", "x != 3" → { test, cuts, name }. */
function relation(s, given) {
  const parts = str(s, 200)
    .replace(/≤|⩽|<=|=<|\\leq?\b/g, '≤')
    .replace(/≥|⩾|>=|\\geq?\b/g, '≥')
    .replace(/≠|!=|<>|\\neq?\b/g, '≠')
    .split(/([<>≤≥≠=])/);
  if (parts.length < 3 || parts.length % 2 === 0) return null;
  const sides = parts.filter((_, i) => i % 2 === 0).map(q => parse(cleanExpr(q)));
  if (sides.some(q => !q)) return null;
  const names = [...new Set(sides.flatMap(q => [...varsOf(q)]))].filter(k => !(k in given));
  if (names.length !== 1) return null;
  const [name] = names, cuts = [];
  let curve = null;
  const tests = range(sides.length - 1, i => {
    const tree = { op: '-', a: sides[i], b: sides[i + 1] }, run = build(tree), env = { ...given },
      h = x => { env[name] = x; return run(env); }, bound = Object.keys(given).length ? null : tree;
    cuts.push(...breaks(bound || { f: 'free', args: [] }, name, h));
    if (sides.length === 2 && !/[=≠]/.test(parts[1]) && [0.3, 1.7, 4.1, -2.6, 7.9].some(v => {
      const [p, q, r] = [h(v), h(v + 1), h(v + 2)];
      return !isNum(p + q + r) || Math.abs(p - 2 * q + r) > 1e-7 * (1 + Math.abs(q));
    })) curve = h;
    return x => {
      let v = h(x);
      if (!isNum(v)) return false;
      const near = Math.max(1, ...[h(x + 1), h(x - 1)].filter(isNum).map(Math.abs));
      if (Math.abs(v) < 1e-7 * near) v = 0;
      return HOLDS[parts[2 * i + 1]](v);
    };
  });
  return { cuts, name, curve, test: x => tests.every(t => t(x)) };
}
const AND = /\s*(?:且|并且|\band\b|&&|∧|∩|[;；\n])\s*/i, OR = /\s*(?:或者?|\bor\b|∪|∨)\s*/i;
/** A condition in words, brackets or signs, as a test with the places where it may change. */
function condition(text, given) {
  const some = str(text, 300).split(OR).map(part => part.split(AND).filter(Boolean).map(q => {
    if (/^\s*(?:R|ℝ|实数|全体实数)\s*$/.test(q)) return { cuts: [], test: () => true };
    if (/^\s*(?:∅|空集|无解)\s*$/.test(q)) return { cuts: [], test: () => false };
    return bracket(q) || relation(q, given) || bracket(q.replace(/^.*∈\s*/, ''));
  }));
  if (!some.length || some.some(all => !all.length || all.some(q => !q))) return null;
  const every = some.flat(2);
  return {
    cuts: every.flatMap(q => q.cuts), name: every.map(q => q.name).find(Boolean),
    curve: every.length === 1 ? every[0].curve : null, test: x => some.some(all => all.every(q => q.test(x)))
  };
}
/** The set itself: its parts from left to right. */
function solve({ cuts, test }) {
  const at = [...new Set(cuts.filter(isNum).map(x => { const s = snap(x); return Object.is(s, -0) ? 0 : s; }))].sort(
    (a, b) => a - b
  )
    .filter((x, i, all) => !i || x - all[i - 1] > 1e-7);
  const spots = at.flatMap((x, i) => [{ x: i ? (at[i - 1] + x) / 2 : x - 1, gap: true }, { x }])
    .concat({ x: at.length ? at.at(-1) + 1 : 0, gap: true });
  const parts = [];
  let open = null;
  spots.forEach((q, i) => {
    const ok = test(q.x);
    if (ok && !open) open = { a: q.gap ? (i ? spots[i - 1].x : -Infinity) : q.x, ca: !q.gap };
    if (!ok && open) { const p = spots[i - 1]; parts.push({ ...open, b: p.gap ? q.x : p.x, cb: !p.gap }); open = null; }
  });
  if (open) parts.push({ ...open, b: Infinity, cb: false });
  return Object.assign(parts, { cuts: at });
}

/* ------------------------------------------------------------- wording */
const end = x => (x === Infinity ? '+∞' : x === -Infinity ? '−∞' : exact(x));
const asBrackets = set =>
  !set.length ? '∅'
    : set.map(q => (q.a === q.b ? `{${end(q.a)}}` : `${q.ca ? '[' : '('}${end(q.a)}, ${end(q.b)}${q.cb ? ']' : ')'}`))
        .join(' ∪ ');
function asSigns(set, x) {
  if (!set.length) return tr('无解', 'no solution');
  if (set.length === 1 && set[0].a === -Infinity && set[0].b === Infinity) return tr('全体实数', 'all real numbers');
  const holes = set.slice(1).every((q, i) => q.a === set[i].b) && set[0].a === -Infinity && set.at(-1).b === Infinity;
  if (holes) return set.slice(1).map(q => `${x} ≠ ${end(q.a)}`).join(tr(' 且 ', ' and '));
  return set.map(q => q.a === q.b ? `${x} = ${end(q.a)}`
    : q.a === -Infinity ? `${x} ${q.cb ? '≤' : '<'} ${end(q.b)}`
    : q.b === Infinity ? `${x} ${q.ca ? '≥' : '>'} ${end(q.a)}`
    : `${end(q.a)} ${q.ca ? '≤' : '<'} ${x} ${q.cb ? '≤' : '<'} ${end(q.b)}`).join(tr(' 或 ', ' or '));
}

/* ------------------------------------------------------------- drawing */
const WIDTH = 430;
/** The line itself, wide enough for every place that matters; returns its scale. `quiet`: only the places in `marks` are written. */
function line(S, marks, { quiet = false } = {}) {
  const lo = Math.min(...marks), hi = Math.max(...marks), span = hi - lo,
    pad = span ? Math.max(span * 0.26, 0.6) : Math.max(2.4, Math.abs(lo) * 0.2), A = lo - pad, B = hi + pad,
    X = v => clamp((v - A) / (B - A), 0, 1) * WIDTH;
  S.line([[-8, 0], [WIDTH + 14, 0]], { s: C.ink2, w: 1.7, e: 1 });
  const taken = marks.map(v => [X(v), measureTextWidth(end(v), 13.5) / 2]);
  for (const t of ticks(A, B, B - A <= 13 ? B - A : 9)) {
    if (X(t) < 6 || X(t) > WIDTH - 10) continue;
    S.line([[X(t), -4], [X(t), 4]], { s: C.ink3, w: 1.2 });
    if (!quiet && taken.every(([x, w]) => Math.abs(x - X(t)) > w + measureTextWidth(fmt(t), 12) / 2 + 7))
      S.text(X(t), 19, fmt(t), { z: 12, f: C.ink3 });
  }
  return { X, A, B };
}
const sides = (q, X) => [q.a === -Infinity ? -8 : X(q.a), q.b === Infinity ? WIDTH + 4 : X(q.b)];
/** A set over the line: posts at its ends and a roof across, open towards infinity. */
function cover(S, set, { X }, h, t, { solid = false } = {}) {
  for (const q of set) {
    const [a, b] = sides(q, X), left = q.a === -Infinity, right = q.b === Infinity;
    if (q.a === q.b) { S.line([[a, 0], [a, -h]], { s: t.line, w: 1.6, d: '3 4' }); continue; }
    if (solid) S.rect(a, -h, b - a, h, { f: t.line, o: 0.13, l: 'back' });
    S.path(
      left ? `M${P(b, 0)}${right ? `M${P(b, -h)}` : `V${P(-h)}`}H${P(a)}`
        : `M${P(a, 0)}V${P(-h)}H${P(b)}${right ? '' : 'V0'}`,
      { s: t.line, w: solid ? 2.4 : 1.9 }, [a, -h, b, 0]
    );
    if (left) S.path(S.head([b, -h], [a - 5, -h], 9), { f: t.line }, [a - 5, -h - 4, a, -h + 4]);
    if (right) S.path(S.head([a, -h], [b + 5, -h], 9), { f: t.line }, [b, -h - 4, b + 5, -h + 4]);
  }
}
/** A ring where the end itself is left out, a full dot where it belongs to the set. */
function ends(S, set, { X }, t) {
  const seen = new Map();
  for (const q of set) {
    if (isNum(q.a)) seen.set(q.a, seen.get(q.a) || q.ca);
    if (isNum(q.b)) seen.set(q.b, seen.get(q.b) || q.cb);
  }
  for (const [x, closed] of seen) S.circle(X(x), 0, 5.4, { f: closed ? t.line : C.sheet, s: t.line, w: 2.2, l: 'top' });
}
/** The shared part, lying on the line itself. */
function onLine(S, set, { X }, t) {
  for (const q of set)
    if (q.a !== q.b) { const [a, b] = sides(q, X); S.line([[a, 0], [b, 0]], { s: t.line, w: 4.4, k: 0 }); }
}
const middle = (set, { X }) => {
  const size = q => Math.min(q.b, 1e9) - Math.max(q.a, -1e9), q = [...set].sort((p, r) => size(r) - size(p))[0],
    [a, b] = sides(q, X);
  return (Math.max(0, a) + Math.min(WIDTH, b)) / 2;
};

/**
 * The curve of (left side − right side) over the line, not to scale in height:
 * the answer is where it runs above (or below) the line.
 */
function sketch(S, curve, set, cuts, fr, t, label) {
  const { X, A, B } = fr, n = 240, H = 50, at = range(n + 1, i => A + (B - A) * i / n), ys = at.map(curve),
    inner = ys.filter((y, i) =>
      isNum(y)
        && (cuts.length > 1 ? at[i] > cuts[0] && at[i] < cuts.at(-1)
          : Math.abs(at[i] - (cuts[0] ?? 0)) < (B - A) * 0.22))
      .map(Math.abs),
    top = Math.max(...inner.sort((a, b) => a - b).slice(0, Math.ceil(inner.length * 0.92)), 1e-9),
    k = (cuts.length > 1 ? 32 : 40) / top;
  // Between two samples on different sides of a cut the curve passes through the cut itself.
  const pts = [];
  at.forEach((x, i) => {
    if (i)
      for (const c of cuts)
        if (c > at[i - 1] && c < x) {
          const v = curve(c);
          pts.push([c, isNum(v) && Math.abs(v) < 1e-6 * (1 + top) ? 0 : NaN]);
        }
    pts.push([x, ys[i]]);
  });
  const within = x => set.some(q => x >= q.a - 1e-9 && x <= q.b + 1e-9), runs = [];
  pts.forEach(([x, y], i) => {
    const before = pts[i - 1];
    if (!isNum(y) || (before && isNum(before[1]) && Math.abs(y - before[1]) * k > 4 * H)) return void runs.push(null);
    const inSet = i + 1 < pts.length ? within((x + pts[i + 1][0]) / 2) : within(x),
      p = [X(x), -clamp(y * k, -H, H), y * k];
    if (Math.abs(y * k) > H * 1.02 && before && Math.abs(before[1] * k) > H * 1.02) return void runs.push(null);
    const run = runs.at(-1);
    if (run) run.pts.push(p);
    if (!run || run.on !== inSet) runs.push({ on: inSet, pts: [p] });
  });
  for (const run of runs) {
    if (!run || run.pts.length < 2) continue;
    const d = `M${run.pts.map(p => P(p[0], p[1])).join('L')}`, xs = run.pts.map(p => p[0]),
      box = [xs[0], -H, xs.at(-1), H];
    if (run.on) S.path(`${d}L${P(xs.at(-1), 0)}L${P(xs[0], 0)}Z`, { f: t.line, o: 0.16, l: 'back' });
    S.path(d, { s: run.on ? t.line : C.ink3, w: run.on ? 2.6 : 1.7 }, box);
    S.lines.push([run.pts.map(p => [p[0], p[1]]), 1]);
  }
  for (const c of cuts) {
    const e = (B - A) * 0.02, l = curve(c - e), r = curve(c + e), z = 13.5, w = measureTextWidth(end(c), z) / 2 + 8,
      up = v => !isNum(v) || v > 0, side = up(l) === up(r) ? 0 : up(l) ? -1 : 1;
    S.text(X(c) + side * w, up(l) || up(r) ? 17 : -17, end(c), { z, b: 650, f: t.text, h: 1 });
  }
  const tip = pts.filter(p => isNum(p[1]) && Math.abs(p[1] * k) < H).at(-1);
  if (label && tip)
    S.label(X(tip[0]), -clamp(tip[1] * k, -H, H), label, { z: 12.5, f: C.ink2, p: tip[1] > 0 ? 'nw' : 'sw' });
}

const SIGN = /(<=|>=|!=|<>|[<>=≤≥≠])/, SHOWN = { '<=': '≤', '>=': '≥', '!=': '≠', '<>': '≠' };
const written = text => (SIGN.test(text)
  ? text.split(SIGN).map((q, i) => (i % 2 ? ` ${SHOWN[q] || q} ` : pretty(q))).join('')
  : text).replace(/\s+/g, ' ')
  .trim();
const plainly = q => q.replace(/\s/g, '');

/** Draw conditions on one unknown, or false when one of them cannot be read. */
export function solveLine(S, sources, o = {}) {
  const given = {};
  for (const [k, v] of Object.entries(o)) if (/^[a-wyz]$/.test(k) && isNum(num(v))) given[k] = num(v);
  let texts = sources.flatMap(q => str(q, 300).split(/\s*[;；\n]\s*/)).filter(Boolean).filter(atMost(4)), any = false;
  // "A ∩ B" and an overlapping "A ∪ B" are two sets and what becomes of them.
  if (texts.length === 1)
    for (const [sign, joined] of [[/\s*(?:∩|\bintersect(?:ion)?\b|交)\s*/i, false], [/\s*(?:∪|\bunion\b|并)\s*/i, true]]) {
      const parts = texts[0].split(sign), sets = parts.map(q => condition(q, given));
      if (parts.length < 2 || parts.length > 4 || sets.some(q => !q)) continue;
      const solved = sets.map(solve), pairs = solved.flatMap((a, i) => solved.slice(i + 1).map(b => [a, b]));
      if (joined && !pairs.some(([a, b]) => a.some(p => b.some(q => Math.max(p.a, q.a) < Math.min(p.b, q.b)))))
        continue;
      texts = parts;
      any = joined;
      break;
    }
  const rows = texts.map(text => ({ text, rule: condition(text, given) }));
  if (!rows.length || rows.some(q => !q.rule)) return false;
  if (new Set(rows.map(q => q.rule.name).filter(Boolean)).size > 1) return false;
  const x = rows.map(q => q.rule.name).find(Boolean) || 'x', many = rows.length > 1,
    sets = rows.map(q => solve(q.rule)),
    all = solve({
      cuts: rows.flatMap(q => q.rule.cuts), test: v => rows[any ? 'some' : 'every'](q => q.rule.test(v))
    });
  const { curve } = rows[0].rule, drawn = !many && curve && all.cuts.length > 0 && all.cuts.length <= 6,
    marks = [...new Set(
      [...(drawn ? all.cuts : []), ...[...sets, all].flatMap(set => set.flatMap(q => [q.a, q.b]))].filter(isNum)
    )];
  if (marks.length > 12) return false;
  const fr = line(S, marks.length ? marks : [0], { quiet: drawn }), main = TONES.accent,
    own = rows.map(q => written(q.text));
  if (drawn) {
    const [l, r] = rows[0].text.split(SIGN).filter((_, i) => i % 2 === 0), right = plainly(r || ''),
      f = right === '0' ? pretty(l) : l && r ? pretty(`${l}-(${r})`) : '';
    sketch(S, curve, all, all.cuts, fr, main, f.length <= 14 ? `y = ${f}` : '');
    onLine(S, all, fr, main);
    ends(S, all, fr, main);
    S.text(WIDTH / 2, -74, own[0], { z: 14, b: 650 });
  } else
    rows.forEach((q, i) => {
      const t = many ? [TONES.info, TONES.teal, TONES.warn, TONES.violet][i] : main, set = sets[i],
        h = many ? 30 * (rows.length - i) + 8 : 34, signs = asSigns(set, x), same = plainly(signs) === plainly(own[i]),
        says = same || (many && !SIGN.test(q.text) && own[i].length < 3) ? own[i] : `${own[i]}  →  ${signs}`;
      const paint = () => {
        cover(S, set, fr, h, t, { solid: !many });
        ends(S, set, fr, t);
        for (const v of new Set(set.flatMap(p => [p.a, p.b]).filter(isNum)))
          S.text(fr.X(v), 20, end(v), { z: 13.5, b: 650, f: t.text });
        const label = many ? says : own[i], w = measureTextWidth(label, 13) / 2;
        S.text(set.length ? clamp(middle(set, fr), w, WIDTH - w) : WIDTH / 2, -h - 11, label, {
          z: 13, b: 600, f: t.text, h: 1
        });
      };
      if (!many) return paint();
      S.step(own[i], says);
      S.on(i + 1, paint);
    });
  if (many) {
    S.step(any ? tr('合在一起', 'All together') : tr('取公共部分', 'What they share'), all.length ? asSigns(all, x)
      : tr('没有重叠，所以无解', 'No overlap, so no solution'));
    S.on(rows.length + 1, () => {
      for (const q of all)
        if (q.a !== q.b) {
          const [a, b] = sides(q, fr.X);
          S.rect(a, -38, b - a, 38, { f: main.line, o: 0.16, l: 'back' });
        }
      onLine(S, all, fr, main);
      ends(S, all, fr, main);
    });
  }
  let whole = null;
  if (opt(o, 'integers', 'integer', '整数解', '整数') && all.length && all.every(q => isNum(q.a) && isNum(q.b))
      && all.at(-1).b - all[0].a < 40) {
    whole = range(Math.floor(all.at(-1).b) - Math.ceil(all[0].a) + 1, i => Math.ceil(all[0].a) + i)
      .filter(v => all.some(q => (v > q.a && v < q.b) || (q.ca && inside(v, q.a)) || (q.cb && inside(v, q.b))));
    S.on(many ? rows.length + 1 : 0, null, () => whole.forEach(v => S.circle(fr.X(v), 0, 3.8, {
      f: main.line, s: C.sheet, w: 1.2, l: 'top'
    })));
  }
  const signs = asSigns(all, x), title = own.join(tr('，', ', '));
  S.called = title.length > 26 ? signs : title;
  facts(S, [
    (many || plainly(signs) !== plainly(own[0])) && [tr('解', 'Solution'), signs],
    all.length > 0 && [tr('区间', 'Interval'), asBrackets(all)],
    whole && [tr('整数解', 'Integers'), whole.length ? whole.map(v => fmt(v)).join(tr('、', ', ')) : tr('没有', 'none')]
  ]);
  return true;
}
/** Marked points: [-3, 0, 2.5] or {"A": -3, "B": 2}. */
function points(S, named) {
  const fr = line(S, named.map(q => q[1]));
  let last = -1e9, under = -1e9, lift = 0;
  [...named].sort((a, b) => a[1] - b[1]).forEach(([name, v, typed], i) => {
    const x = fr.X(v), t = toneAt(i % 4), half = measureTextWidth(typed, 13) / 2 + 5, crowded = x - half < under,
      label = crowded && name ? `${name} = ${typed}` : name || (crowded ? typed : ''),
      w = measureTextWidth(label, 13.5) / 2 + 8;
    lift = label && x - w < last ? lift + 1 : 0;
    if (lift) S.line([[x, -8], [x, -13 - 17 * lift]], { s: t.line, w: 1.2 });
    S.circle(x, 0, 6, { f: t.line, s: C.sheet, w: 2, l: 'top' });
    if (label) { S.text(x, -19 - 17 * lift, label, { z: 13.5, b: 650, f: t.text }); last = x + w; }
    if (!crowded) { S.text(x, 20, typed, { z: 13, b: 600, f: t.text }); under = x + half; }
  });
  return true;
}

/** A plain number, however it is typed; a condition such as "2x > 3" is not one. */
const plain = v => isNum(v) || (typeof v === 'string' && !/[<>≤≥≠=∪∩∈,，;；|]/.test(v) && isNum(num(v)));
const typed = v => (typeof v === 'string' ? v.trim().replace(/^-/, '−') : fmt(v));
def(
  'interval intervals solutionset numberline numberaxis inequality inequalities 数轴 区间 解集 不等式 不等式组 不等式的解集',
  (d, o, S) => {
    if (isObj(d)) {
      const named = Object.entries(d);
      if (named.length && named.length <= 12 && named.every(q => plain(q[1])))
        return points(S, named.map(([k, v]) => [k, num(v), typed(v)]));
      const inner = d.conditions ?? d.inequalities ?? d.sets ?? d.set ?? d.interval ?? d.expr;
      return inner !== undefined && solveLine(S, [inner].flat(), { ...o, ...d });
    }
    const one = Array.isArray(d) && d.length === 3 && /^\s*[[(].*[\])]\s*$/.test(d[2]) && plain(d[0]) && plain(d[1]),
      all = (one || !Array.isArray(d) ? [d] : d).filter(atMost(12));
    if (all.length && all.every(plain)) return points(S, all.map(v => ['', num(v), typed(v)]));
    return solveLine(
      S, all.map(v => (Array.isArray(v) ? `${v[2]?.[0] || '['}${v[0]},${v[1]}${v[2]?.[1] || ']'}` : v)), o
    );
  }
);
