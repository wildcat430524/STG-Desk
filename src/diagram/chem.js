/** Chemistry kinds: structures from SMILES, electrons from the atomic number, coefficients from linear algebra. */
import { C, P, TONES, atMost, facts, fmt, isNum, isObj, legend, list, measureTextWidth, num, nums, of, opt, pairs, rad, range, str, sub, sum, sup, sure, toneAt, tr } from './core.js';
import { gcd, lcm } from './math.js';
import { frame } from './plane.js';
import { ELEMENTS, ELEMENT_ZH, atomicNumber, formulaOf, functionalGroups, layoutMolecule, massOf, parseSmiles, resolveSmiles, withHydrogens } from './molecule.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const first = d => (Array.isArray(d) ? d[0] : d);
const ATOM_TONE = { O: 'accent', N: 'info', S: 'warn', P: 'violet', F: 'teal', Cl: 'teal', Br: 'teal', I: 'teal' };
const toneOfAtom = e => (e === 'C' || e === 'H' ? { line: C.head, soft: C.paper, text: C.head }
  : TONES[ATOM_TONE[e]] || TONES.violet);
const chargeText = q => (q ? sup(`${Math.abs(q) > 1 ? Math.abs(q) : ''}${q > 0 ? '+' : '-'}`) : '');
/** "Fe2(SO4)3" → {counts, charge}; accepts states, hydrates and ion charges. */
export function readFormula(text) {
  let s = String(text)
      .trim()
      .replace(/[₀-₉]/g, c => '₀₁₂₃₄₅₆₇₈₉'.indexOf(c))
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/g, c =>
        '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻'.indexOf(c) < 10 ? `^${'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)}` : c === '⁺' ? '+' : '-')
      .replace(/\^(\d)\^(\d)/g, '^$1$2')
      .replace(/−/g, '-'),
    state = '', charge = 0;
  s = s.replace(/\((aq|s|l|g)\)$/i, (_, q) => { state = q.toLowerCase(); return ''; }).replace(/[↑↓]$/, '');
  if (/^e\^?-$/.test(s)) return { counts: {}, charge: -1, body: 'e', state };
  let m = /\^\(?(\d*)([+-])\)?$|\^\(?([+-])(\d*)\)?$/.exec(s);
  if (m) {
    charge = (Number(m[1] || m[4]) || 1) * ((m[2] || m[3]) === '+' ? 1 : -1);
    s = s.slice(0, m.index);
  } else if ((m = /(\d*)([+-])$/.exec(s))) {
    const head = s.slice(0, m.index), single = /^[A-Z][a-z]?$/.test(head), n = m[1];
    charge = m[2] === '+' ? 1 : -1;
    if (n && single) {
      charge *= Number(n);
      s = head;
    } else if (n.length > 1) { charge *= Number(n.at(-1)); s = head + n.slice(0, -1); } else s = head + n;
  }
  const counts = {}, body = s, parts = s.split(/[·•*.]/);
  for (const part of parts) {
    const k0 = /^(\d+)/.exec(part), mul = k0 ? Number(k0[1]) : 1,
      t = part.slice(k0 ? k0[0].length : 0).match(/[A-Z][a-z]?|\d+|[()[\]]/g) || [], stack = [{}];
    if (t.join('') !== part.slice(k0 ? k0[0].length : 0)) return null;
    for (let i = 0; i < t.length; i++) {
      if (/[([]/.test(t[i]))
        stack.push({});
      else {
        let g;
        if (/[)\]]/.test(t[i])) {
          if (stack.length < 2) return null;
          g = stack.pop();
        } else if (/^\d/.test(t[i])) return null; else { if (!ELEMENTS.includes(t[i])) return null; g = { [t[i]]: 1 }; }
        const n = /^\d+$/.test(t[i + 1] || '') ? Number(t[++i]) : 1;
        for (const [e, c] of Object.entries(g)) stack.at(-1)[e] = (stack.at(-1)[e] || 0) + c * n;
      }
    }
    if (stack.length !== 1) return null;
    for (const [e, c] of Object.entries(stack[0])) counts[e] = (counts[e] || 0) + c * mul;
  }
  return Object.keys(counts).length ? { counts, charge, body, state } : null;
}
const pretty = f => (f.body === 'e' ? 'e⁻'
  : f.body.replace(/(^|[·•*.])(\d+)|(\d+)/g, (m, a, lead, n) => (lead ? `${a ? '·' : ''}${lead}` : sub(n)))
        .replace(/[*.•]/g, '·') + chargeText(f.charge));

/* ----------------------------------------------------------- structures */
/** Draw a laid-out molecule with its centre at (cx, cy). */
function paintMolecule(S, mol, { k = 33, cx = 0, cy = 0, labels = 'hetero', pairs: showPairs = false, tint = {} } = {}) {
  const { atoms, bonds, rings } = mol, xs = atoms.map(a => a.x), ys = atoms.map(a => a.y),
    ox = (Math.min(...xs) + Math.max(...xs)) / 2, oy = (Math.min(...ys) + Math.max(...ys)) / 2;
  atoms.forEach((a, n) => {
    a.X = cx + (a.x - ox) * k;
    a.Y = cy + (a.y - oy) * k;
    a.show = labels === 'all' || a.e !== 'C' || a.q || !a.nb.length || (labels === 'ends' && a.nb.length < 2);
    a.n = n;
  });
  const inset = a => (a.show ? (a.e === 'H' ? 7.5 : 9.5) : 0), core = [];
  for (const b of bonds) {
    const A = atoms[b.a], B = atoms[b.b], L = Math.hypot(B.X - A.X, B.Y - A.Y) || 1,
      u = [(B.X - A.X) / L, (B.Y - A.Y) / L], w = [-u[1], u[0]],
      seg = (off, s1 = 0, s2 = 0) => {
        const i1 = inset(A) + s1, i2 = inset(B) + s2;
        return `M${P(A.X + u[0] * i1 + w[0] * off, A.Y + u[1] * i1 + w[1] * off)}L${P(B.X - u[0] * i2 + w[0] * off, B.Y - u[1] * i2 + w[1] * off)}`;
      };
    const ring = rings.filter(r => r.includes(b.a) && r.includes(b.b)).sort((p, q) =>
      Number(q.every(n => atoms[n].ar)) - Number(p.every(n => atoms[n].ar)) || p.length - q.length)[0];
    if (b.o === 3)
      core.push(seg(0), seg(4), seg(-4));
    else if (b.o === 2) {
      let side = 0;
      if (ring) {
        const c = [sum(ring.map(n => atoms[n].X)) / ring.length, sum(ring.map(n => atoms[n].Y)) / ring.length];
        side = Math.sign((c[0] - A.X) * w[0] + (c[1] - A.Y) * w[1]) || 1;
      } else if (!A.show && !B.show) {
        const o = [...A.nb.filter(n => n !== b.b), ...B.nb.filter(n => n !== b.a)];
        side = Math.sign(sum(o.map(n => (atoms[n].X - A.X) * w[0] + (atoms[n].Y - A.Y) * w[1]))) || 1;
      }
      if (side)
        core.push(seg(0), seg(side * 5, A.show ? 0 : 4.5, B.show ? 0 : 4.5));
      else
        core.push(seg(2.6), seg(-2.6));
    } else
      core.push(seg(0));
    S.lines.push([[[A.X, A.Y], [B.X, B.Y]], 1]);
  }
  S.path(core.join(''), { s: C.head, w: 1.7 });
  atoms.forEach((a, n) => {
    S.grow(a.X - 4, a.Y - 4, a.X + 4, a.Y + 4);
    const t = tint[n] || toneOfAtom(a.e), dirs = a.nb.map(m => [atoms[m].X - a.X, atoms[m].Y - a.Y]),
      z = a.e === 'H' && atoms.length > 1 ? 12.5 : 14;
    if (a.show) {
      const w0 = measureTextWidth(a.e, z) * 1.03, H = a.h ? `H${a.h > 1 ? sub(a.h) : ''}` : '',
        q = { z, b: 600, f: t.text, l: 'plain' }, ch = chargeText(a.q),
        right = dirs.some(v => v[0] > 6 && Math.abs(v[1]) < 20),
        left = dirs.some(v => v[0] < -6 && Math.abs(v[1]) < 20), any = sum(dirs.map(v => v[0]));
      if (H && right && left) {
        const up = sum(dirs.map(v => v[1])) > 0;
        S.text(a.X, a.Y, a.e + ch, q);
        S.text(a.X, a.Y + (up ? -18 : 18), H, { ...q, z: 13 });
      } else if (H && (right || (!left && any > 3)))
        S.text(a.X + w0 / 2, a.Y, H + a.e + ch, { ...q, a: 'r' });
      else
        S.text(a.X - w0 / 2, a.Y, a.e + H + ch, { ...q, a: 'l' });
    }
    if (showPairs && a.e !== 'H') {
      const lone = Math.max(
        0, Math.round((valenceOf(a.e) - a.q - sum(bonds.filter(b => b.a === n || b.b === n).map(b => b.o)) - a.h) / 2)
      );
      a.lone = lone;
      const taken = dirs.map(v => Math.atan2(v[1], v[0]));
      // Spread the pairs over the free arcs between the bonds.
      const arcs = taken.sort((p, q) => p - q).map((p, i) => ({
        p, g: (taken[(i + 1) % taken.length] - p + 2 * Math.PI) % (2 * Math.PI) || 2 * Math.PI, m: 0
      }));
      if (!arcs.length) arcs.push({ p: Math.PI / 2, g: 2 * Math.PI, m: 0 });
      for (let i = 0; i < lone; i++) arcs.reduce((x, y) => (y.g / (y.m + 1) > x.g / (x.m + 1) + 1e-6 ? y : x)).m++;
      for (const { p: from, g, m } of arcs)
        range(m, j => {
          const c = from + g * (j + 1) / (m + 1), r = a.e.length > 1 ? 16 : 13.5,
            at = [a.X + r * Math.cos(c), a.Y + r * Math.sin(c)], w = [-Math.sin(c) * 3.4, Math.cos(c) * 3.4];
          S.circle(at[0] + w[0], at[1] + w[1], 1.9, { f: t.line });
          S.circle(at[0] - w[0], at[1] - w[1], 1.9, { f: t.line });
        });
    }
  });
}
const valenceOf = e => {
  const z = ELEMENTS.indexOf(e) + 1;
  return z <= 2 ? z : z <= 10 ? z - 2 : z <= 18 ? z - 10 : { Se: 6, Br: 7, Kr: 8, As: 5, I: 7, Xe: 8, Te: 6 }[e] ?? 0;
};
const hill = f =>
  `${Object.entries(f.counts).map(([e, n]) => e + (n > 1 ? sub(n) : '')).join('')}${chargeText(f.charge)}`;

def('molecule smiles structure structuralformula 分子 分子结构 结构式 有机物 结构简式', (d, o, S) => {
  const s = of(d, o), given = isObj(d) ? opt(d, 'smiles', 'name', 'formula', 'molecule') : d,
    titled = isObj(d) && given === undefined
      ? Object.entries(d).filter(q => typeof q[1] === 'string' && parseSmiles(resolveSmiles(q[1]))).filter(atMost(6))
      : null,
    many = titled ? titled.map(q => q[1]) : Array.isArray(given) ? given.filter(atMost(6)) : [given],
    modeText = str(opt(s, 'mode', 'style', 'variant') ?? '');
  let x = 0;
  const names = [];
  for (const [i, raw] of many.entries()) {
    const text = str(raw, 200), mol = parseSmiles(resolveSmiles(text, `${o.title || ''}${o.summary || ''}`));
    if (!mol) return false;
    const heavy = mol.atoms.filter(a => a.e !== 'H').length, carbon = mol.atoms.some(a => a.e === 'C'),
      full = /full|structur|完整|结构式/i.test(modeText) || (heavy <= 3 && !/skelet|键线|简/i.test(modeText)),
      f = formulaOf(mol), groups = functionalGroups(mol), tint = {};
    if (full) withHydrogens(mol);
    layoutMolecule(mol, { cross: full });
    const k = full ? 36 : heavy > 26 ? 27 : 33,
      w = (Math.max(...mol.atoms.map(a => a.x)) - Math.min(...mol.atoms.map(a => a.x))) * k + 40;
    paintMolecule(S, mol, {
      k, cx: x + w / 2, labels: full ? 'all' : heavy <= 6 && !mol.rings.length ? 'all' : 'hetero', tint
    });
    if (many.length > 1) {
      const hh = (Math.max(...mol.atoms.map(a => a.y)) - Math.min(...mol.atoms.map(a => a.y))) * k / 2;
      names.push([
        x + w / 2, hh, titled ? titled[i][0] : /^[A-Z[]/.test(text) && parseSmiles(text) ? hill(f) : text, hill(f)
      ]);
    } else
      facts(S, [
        [tr('分子式', 'Formula'), hill(f)],
        isNum(massOf(f.counts)) && [tr('摩尔质量', 'Molar mass'), `${fmt(massOf(f.counts), 2)} g/mol`],
        carbon && groups.length
          && [tr('官能团', 'Functional groups'), [...new Set(groups.map(g => tr(g.zh, g.en)))].join(tr('、', ', '))]
      ]);
    x += w + 26;
  }
  if (names.length) {
    const y = Math.max(...names.map(n => n[1])) + 34;
    names.forEach(([cx, , t, f]) => {
      S.text(cx, y, t, { b: 700 });
      if (t !== f) S.text(cx, y + 17, f, { z: 12, f: C.ink2 });
    });
  }
  return true;
});
const SHAPES = {
  '2,0': ['直线形', 'linear', 180], '3,0': ['平面三角形', 'trigonal planar', 120], '2,1': ['V 形', 'bent', 119],
  '4,0': ['正四面体形', 'tetrahedral', 109.5], '3,1': ['三角锥形', 'trigonal pyramidal', 107], '2,2': ['V 形', 'bent', 104.5],
  '5,0': ['三角双锥形', 'trigonal bipyramidal', '90 / 120'], '4,1': ['跷跷板形', 'seesaw', ''], '3,2': ['T 形', 'T-shaped', 90],
  '2,3': ['直线形', 'linear', 180], '6,0': ['正八面体形', 'octahedral', 90], '5,1': ['四角锥形', 'square pyramidal', 90],
  '4,2': ['平面正方形', 'square planar', 90]
};
def('lewis vsepr lewisstructure electrondot 电子式 路易斯结构 价层电子对 分子构型', (d, o, S) => {
  const text = str(isObj(d) ? opt(d, 'smiles', 'formula', 'name') : first(d), 200),
    mol = parseSmiles(resolveSmiles(text, str(o.title)));
  if (!mol || mol.atoms.length > 16) return false;
  const f = formulaOf(mol);
  withHydrogens(mol);
  layoutMolecule(mol, { cross: true });
  paintMolecule(S, mol, { k: 42, labels: 'all', pairs: true });
  const hub = mol.atoms.filter(a => a.nb.length > 1), c = hub.length === 1 ? hub[0] : null,
    shape = c && SHAPES[`${c.nb.length},${c.lone}`],
    total = sum(Object.entries(f.counts).map(([e, n]) => valenceOf(e) * n)) - f.charge;
  facts(S, [
    [tr('分子式', 'Formula'), hill(f)], [tr('价电子总数', 'Valence electrons'), String(total)],
    shape && [tr('孤电子对', 'Lone pairs on centre'), String(c.lone)],
    shape
      && [
        tr('空间构型', 'Shape'), `${tr(shape[0], shape[1])}${shape[2] ? `，${shape[2]}°` : ''}`.replace('，', tr('，', ', '))
      ]
  ]);
  return true;
});

/* ------------------------------------------------------------ electrons */
const ORDER = '1s 2s 2p 3s 3p 4s 3d 4p 5s 4d 5p 6s 4f 5d 6p 7s 5f 6d 7p'.split(' '), CAP = { s: 2, p: 6, d: 10, f: 14 },
  NOBLE = [2, 10, 18, 36, 54, 86];
const ODD = {
  24: '4s1 3d5', 29: '4s1 3d10', 41: '5s1 4d4', 42: '5s1 4d5', 44: '5s1 4d7', 45: '5s1 4d8', 46: '5s0 4d10',
  47: '5s1 4d10', 57: '4f0 5d1', 58: '4f1 5d1', 64: '4f7 5d1', 78: '6s1 5d9', 79: '6s1 5d10', 89: '5f0 6d1',
  90: '5f0 6d2', 91: '5f2 6d1', 92: '5f3 6d1', 93: '5f4 6d1', 96: '5f7 6d1', 103: '6d0 7p1'
};
function configOf(Z, charge = 0) {
  let left = Z;
  const c = {};
  for (const s of ORDER) { if (!left) break; c[s] = Math.min(left, CAP[s[1]]); left -= c[s]; }
  for (const q of (ODD[Z] || '').split(' ').filter(Boolean)) c[q.slice(0, 2)] = Number(q.slice(2));
  const outer = () =>
    Object.keys(c).filter(k => c[k]).sort((a, b) => b[0] - a[0] || 'spdf'.indexOf(b[1]) - 'spdf'.indexOf(a[1]))[0];
  for (let i = 0; i < charge; i++) c[outer()]--;
  for (let i = 0; i > charge; i--) { const k = ORDER.find(q => (c[q] ?? 0) < CAP[q[1]]); c[k] = (c[k] || 0) + 1; }
  return Object.entries(c).filter(q => q[1]).sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]));
}
const shellsOf = cfg => {
  const n = [];
  for (const [k, v] of cfg) n[k[0] - 1] = (n[k[0] - 1] || 0) + v;
  return Array.from(n, q => q || 0);
};
const ionOf = x => {
  const m = /^([A-Za-z]+|[一-龥]+?)(?:离子)?\^?(\d*)([+\-−⁺⁻])$/.exec(str(x).replace(
    /[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)
  ));
  return m ? { Z: atomicNumber(m[1]), q: (Number(m[2]) || 1) * (/[+⁺]/.test(m[3]) ? 1 : -1) }
    : { Z: atomicNumber(str(x)), q: 0 };
};
function drawAtom(S, cx, cy, Z, q, t) {
  const shells = shellsOf(configOf(Z, q)), r0 = 21, gap = shells.length > 5 ? 14 : 18;
  shells.forEach((n, i) => {
    const r = r0 + 15 + i * gap, last = i === shells.length - 1;
    S.circle(cx, cy, r, { s: C.rule2, w: 1.2 });
    const at = -Math.PI / 2, el = [];
    range(n, j => {
      const a = at + (j + 0.5 * (i % 2)) * 2 * Math.PI / n;
      el.push(`M${P(cx + r * Math.cos(a) - 3.4, cy + r * Math.sin(a))}a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0`);
    });
    S.path(el.join(''), { f: last ? TONES.accent.line : TONES.info.line, s: C.sheet, w: 1 });
  });
  S.circle(cx, cy, r0, { f: (t || TONES.warn).soft, s: (t || TONES.warn).line, w: 1.8 });
  S.text(cx, cy, `+${Z}`, { b: 700, z: 14, f: (t || TONES.warn).text });
  return { shells, R: r0 + 15 + (shells.length - 1) * gap };
}
def('atom shell bohr atomicstructure electronshell 原子结构 原子结构示意图 电子层 电子排布 原子', (d, o, S) => {
  const items = (Array.isArray(d) ? d : [isObj(d) ? opt(d, 'element', 'symbol', 'Z', 'z', 'atom') : d]).filter(atMost(6))
    .map(ionOf);
  if (!items.length || items.some(q => !q.Z)) return false;
  let x = 0;
  const row = [];
  items.forEach(({ Z, q }) => {
    const n = shellsOf(configOf(Z, q)).length, R = 36 + (n - 1) * (n > 5 ? 14 : 18), cx = x + R;
    const { shells } = drawAtom(S, cx, 0, Z, q);
    row.push([cx, R, `${ELEMENTS[Z - 1]}${chargeText(q)}`, shells.join(' '), Z, q]);
    x += 2 * R + 44;
  });
  const y = Math.max(...row.map(q => q[1])) + 20;
  row.forEach(([cx, , name, sh, Z]) => {
    S.text(cx, y, tr(`${name} ${ELEMENT_ZH[Z - 1] || ''}`, name), { b: 700, z: 14 });
    S.text(cx, y + 19, sh, { z: 12.5, f: C.ink2 });
  });
  if (items.length === 1) {
    const [{ Z, q }] = items, cfg = configOf(Z, q), core = [...NOBLE].reverse().find(n => n < Z - q);
    facts(S, [
      [
        tr('电子排布', 'Configuration'),
        (core && Z > 18 ? `[${ELEMENTS[core - 1]}] ` : '')
          + cfg.filter(([k]) => !(core && Z > 18 && configOf(core).some(c => c[0] === k)))
            .map(([k, v]) => k + sup(v))
            .join(' ')
      ],
      [tr('最外层', 'Outer shell'), tr(`${shellsOf(cfg).at(-1)} 个电子`, `${shellsOf(cfg).at(-1)} electrons`)]
    ]);
  }
  return true;
});
def('orbital orbitals electronconfiguration orbitaldiagram 轨道 轨道表示式 轨道图 电子排布图', (d, o, S) => {
  const { Z, q } = ionOf(isObj(d) ? opt(d, 'element', 'symbol', 'Z') : first(d));
  if (!Z || Z - q < 1) return false;
  const cfg = configOf(Z, q), core = [...NOBLE].reverse().find(n => n < Z - q && Z > 18),
    show = cfg.filter(([k]) => !(core && configOf(core).some(c => c[0] === k))), B = 25;
  show.forEach(([k, n], i) => {
    const m = CAP[k[1]] / 2, y = -i * 38, x = 'spdf'.indexOf(k[1]) * 62, t = toneAt('spdf'.indexOf(k[1]));
    range(m, j => {
      S.rect(x + j * B, y - B / 2, B, B, { f: t.soft, s: t.line, w: 1.4 });
      if (n > j)
        S.line(
          [[x + j * B + (n > m + j ? 8 : B / 2), y + 8], [x + j * B + (n > m + j ? 8 : B / 2), y - 8]],
          { s: C.head, w: 1.6, e: 6 }
        );
      if (n > m + j) S.line([[x + j * B + 17, y - 8], [x + j * B + 17, y + 8]], { s: C.head, w: 1.6, e: 6 });
    });
    S.text(x - 9, y, k, { a: 'r', b: 700, f: t.text });
  });
  const top = -(show.length - 1) * 38 - 20,
    un = sum(show.map(([k, n]) => { const m = CAP[k[1]] / 2; return n <= m ? n : 2 * m - n; }));
  S.line([[-44, 14], [-44, top]], { s: C.ink3, w: 1.4, e: 8 });
  S.text(-54, (top + 14) / 2, tr('能量', 'Energy'), { t: -90, z: 12, f: C.ink2 });
  facts(S, [
    [
      `${ELEMENTS[Z - 1]}${chargeText(q)}`,
      `${core ? `[${ELEMENTS[core - 1]}] ` : ''}${show.map(([k, n]) => k + sup(n)).join(' ')}`
    ],
    [tr('未成对电子', 'Unpaired electrons'), String(un)]
  ]);
  return true;
});
const GROUPS = [
  ['非金属', 'nonmetal', 'info', 'H C N O P S Se'], ['卤素', 'halogen', 'teal', 'F Cl Br I At Ts'],
  ['稀有气体', 'noble gas', 'violet', 'He Ne Ar Kr Xe Rn Og'], ['碱金属', 'alkali', 'accent', 'Li Na K Rb Cs Fr'],
  ['碱土金属', 'alkaline earth', 'warn', 'Be Mg Ca Sr Ba Ra'], ['半金属', 'metalloid', 'ok', 'B Si Ge As Sb Te']
];
const slotOf = Z => {
  if (Z >= 57 && Z <= 71) return [2 + (Z - 57), 7.5];
  if (Z >= 89 && Z <= 103) return [2 + (Z - 89), 8.5];
  const starts = [1, 3, 11, 19, 37, 55, 87], p = starts.findLastIndex(q => Z >= q), n = Z - starts[p];
  if (p === 0) return [n ? 17 : 0, 0];
  if (p < 3) return [n < 2 ? n : n + 10, p];
  if (p < 5) return [n, p];
  return [n < 2 ? n : n - 14, p];
};
def('periodic periodictable elements 元素周期表 周期表', (d, o, S) => {
  const hits = new Map((d === true || d === 1 ? []
      : isObj(d) ? Object.entries(d)
      : list(d).map(e => (Array.isArray(e) ? e : [e]))).map(([k, n]) => [
      atomicNumber(k), n === undefined || n === true ? '' : str(n, 30)
    ])
      .filter(sure(q => q[0]))),
    W = 29, H = 27, tones = {};
  GROUPS.forEach(([, , t, l]) => l.split(' ').forEach(e => { tones[e] = TONES[t]; }));
  const plain = [], used = new Set();
  range(118, i => i + 1).forEach(Z => {
    const [c, r] = slotOf(Z), e = ELEMENTS[Z - 1], t = tones[e], on = hits.has(Z), x = c * W, y = r * H;
    if (on) {
      S.rect(x, y, W, H, { f: t?.line || C.ink2, s: C.head, w: 2, l: 'top' });
      S.text(x + W / 2, y + H / 2, e, { z: 12.5, b: 700, f: C.sheet, l: 'plain' });
    } else
      plain.push([x, y, e, t]);
    if (on && t) used.add(t);
  });
  const tint = new Map();
  for (const [x, y, , t] of plain) if (t) tint.set(t, `${tint.get(t) || ''}M${x} ${y}h${W}v${H}h-${W}Z`);
  S.box = [0, 0, 18 * W, 9.5 * H];
  for (const [t, p] of tint) S.path(p, { f: t.soft });
  S.path(plain.map(([x, y]) => `M${x} ${y}h${W}v${H}h-${W}Z`).join(''), { s: C.rule2, w: 0.8 });
  const rows = new Map();
  // Keep discontinuous runs separate, so highlighted elements are not
  // inside another text's hit box when selecting or reading a row.
  for (const [x, y, e] of plain) {
    let row = rows.get(y);
    if (!row) rows.set(y, row = []);
    if (!row.length || row.at(-1).until !== x) row.push({ text: '' });
    row.at(-1).text += `<tspan x="${x + W / 2}">${e}</tspan>`;
    row.at(-1).until = x + W;
  }
  for (const [y, runs] of rows) for (const { text } of runs)
    S.add(`<text y="${y + H / 2 + 4}" font-size="12" fill="${hits.size ? C.ink2 : C.ink}">${text}</text>`);
  legend(S, 9 * W, 9.5 * H + 18, GROUPS.map(([zh, en, t]) => [tr(zh, en), TONES[t]]));
  if (hits.size)
    facts(
      S,
      [...hits].slice(0, 6).map(([Z, n]) => [
        tr(`${ELEMENTS[Z - 1]} ${ELEMENT_ZH[Z - 1] || ''}`, ELEMENTS[Z - 1]),
        n
          || tr(
            `第 ${Z} 号，${isNum(massOf({ [ELEMENTS[Z - 1]]: 1 })) ? fmt(massOf({ [ELEMENTS[Z - 1]]: 1 })) : ''}`,
            `no. ${Z}`
          )
      ])
    );
  return true;
});
def('ionic ionicbond 离子键 离子化合物 得失电子', (d, o, S) => {
  const [a, b] = (typeof d === 'string' && /^(?:[A-Z][a-z]?\d*){2}$/.test(d) ? d.match(/[A-Z][a-z]?/g)
    : list(isObj(d) ? Object.keys(d) : d)).map(atomicNumber);
  if (!a || !b) return false;
  const v = Z => shellsOf(configOf(Z)).at(-1), [m, x] = v(a) <= v(b) ? [a, b] : [b, a], give = v(m), take = 8 - v(x);
  if (!(give <= 3 && take >= 1 && take <= 4)) return false;
  const L = lcm(give, take), nm = L / give, nx = L / take;
  if (nm > 3 || nx > 3) return false;
  const gapY = 74, rows = Math.max(nm, nx), y = (i, n) => (i + (rows - n) / 2) * gapY, E = Z => ELEMENTS[Z - 1],
    dots = (cx, cy, n, t, extra = 0) => {
      const slot = [[0, -1, -1], [0, -1, 1], [1, 0, -1], [1, 0, 1], [0, 1, -1], [0, 1, 1], [-1, 0, -1], [-1, 0, 1]],
        seq = n > 4 || extra ? [0, 1, 2, 3, 4, 5, 6, 7] : [2, 0, 4, 6];
      range(n + extra, i => {
        const [ux, uy, s] = slot[seq[i]];
        S.circle(cx + ux * 19 + (uy ? s * 4 : 0), cy + uy * 16 + (ux ? s * 4 : 0), 2.4, {
          f: i < n ? t.line : TONES.accent.line
        });
      });
    };
  const X1 = 0, X2 = 104, X3 = 236;
  range(nm, i => {
    S.text(X1, y(i, nm), E(m), { b: 700, z: 17, f: TONES.accent.text });
    dots(X1, y(i, nm), give, TONES.accent);
  });
  range(nx, i => {
    S.text(X2, y(i, nx), E(x), { b: 700, z: 17, f: TONES.info.text });
    dots(X2, y(i, nx), v(x), TONES.info);
  });
  range(L, k => {
    const i = Math.floor(k / give), j = Math.floor(k / take), y1 = y(i, nm), y2 = y(j, nx),
      bow = (k % 2 ? 1 : -1) * (12 + 4 * (k % give));
    S.curve(
      [X1 + 27, y1 + (k % give - (give - 1) / 2) * 5], [X1 + 48, y1 + bow], [X2 - 48, y2 + bow],
      [X2 - 27, y2 + (k % take - (take - 1) / 2) * 6], { s: TONES.accent.line, w: 1.6, e: 7 }
    );
  });
  const my = (rows - 1) * gapY / 2;
  S.line([[X2 + 40, my], [X3 - 58, my]], { s: C.ink2, w: 2, e: 9 });
  const brackets = (cx, cy, name, n, t, q) => {
    S.text(cx, cy, name, { b: 700, z: 17, f: t.text });
    if (n) dots(cx, cy, v(x), TONES.info, take);
    if (n)
      S.path(
        `M${P(cx - 23, cy - 25)}h-6v50h6M${P(cx + 23, cy - 25)}h6v50h-6`, { s: C.ink2, w: 1.5 },
        [cx - 29, cy - 25, cx + 29, cy + 25]
      );
    S.text(cx + (n ? 34 : 13), cy - (n ? 22 : 9), chargeText(q), { a: 'l', b: 700, z: 14 });
  };
  let cx = X3;
  if (nm > 1) { S.text(cx - 16, my, nm, { b: 700, z: 17 }); cx += 6; }
  brackets(cx, my, E(m), 0, TONES.accent, give);
  cx += 76;
  if (nx > 1) { S.text(cx - 40, my, nx, { b: 700, z: 17 }); cx += 8; }
  brackets(cx, my, E(x), 1, TONES.info, -take);
  facts(S, [
    [tr('化学式', 'Formula'), `${E(m)}${nm > 1 ? sub(nm) : ''}${E(x)}${nx > 1 ? sub(nx) : ''}`],
    [tr('失去的电子', 'Electrons lost'), `${nm} × ${give} = ${L}`],
    [tr('得到的电子', 'Electrons gained'), `${nx} × ${take} = ${L}`]
  ]);
  return true;
});

/* ------------------------------------------------------------ reactions */
/** Smallest whole-number coefficients, or null when there is not exactly one answer. */
export function balanceEquation(left, right) {
  const all = [...left, ...right], keys = [...new Set(all.flatMap(f => Object.keys(f.counts)))];
  if (all.some(f => f.charge)) keys.push('charge');
  const n = all.length,
    M = keys.map(k => all.map((f, j) => (j < left.length ? 1 : -1) * (k === 'charge' ? f.charge : f.counts[k] || 0)));
  let r = 0;
  const piv = [];
  for (let c = 0; c < n && r < M.length; c++) {
    const p = M.findIndex((row, i) => i >= r && row[c]);
    if (p < 0) continue;
    [M[r], M[p]] = [M[p], M[r]];
    for (let i = 0; i < M.length; i++) {
      if (i === r || !M[i][c]) continue;
      const a = M[r][c], b = M[i][c];
      M[i] = M[i].map((v, j) => v * a - M[r][j] * b);
      const g = M[i].reduce((x, v) => (v ? gcd(x, v) : x), 0) || 1;
      M[i] = M[i].map(v => v / g);
    }
    piv.push(c);
    r++;
  }
  const free = range(n).filter(c => !piv.includes(c));
  if (free.length !== 1) return null;
  const f = free[0], den = piv.reduce((L, c, i) => lcm(L, Math.abs(M[i][c]) / gcd(M[i][c], M[i][f] || M[i][c])), 1),
    x = Array(n).fill(0);
  x[f] = den;
  piv.forEach((c, i) => { x[c] = -M[i][f] * den / M[i][c]; });
  const g = x.reduce((a, v) => (v ? gcd(a, v) : a), 0) || 1, out = x.map(v => Math.round(v / g));
  return out.every(v => v > 0) ? out : out.every(v => v < 0) ? out.map(v => -v) : null;
}
def('balance equation equationbalance chemicalequation reaction 配平 化学方程式 化学反应 方程式配平', (d, o, S) => {
  const text = str(isObj(d) ? opt(d, 'equation', 'reaction', 'text') : Array.isArray(d) ? d.join(' + ') : d, 300),
    [l, r] = text.split(/\s*(?:<?=+>?|<?-+>|→|⇌|⟶|↔)\s*/);
  if (!r) return false;
  const read = q => q.split(/\s+\+\s+|\+(?=\s*[A-Z(\d])/)
      .map(e => e.trim().replace(/^\d+\s*(?=[A-Z([])/, ''))
      .filter(Boolean)
      .map(readFormula),
    L = read(l), R = read(r);
  if ([...L, ...R].some(q => !q) || L.length + R.length > 8) return false;
  const k = balanceEquation(L, R);
  if (!k) return false;
  const all = [...L, ...R], els = [...new Set(all.flatMap(f => Object.keys(f.counts)))],
    tone = Object.fromEntries(els.map((e, i) => [e, toneAt(i)])),
    balls = sum(all.map((f, i) => sum(Object.values(f.counts)) * k[i])) <= 60
      && all.every(f => sum(Object.values(f.counts)) <= 13),
    z = 18;
  const rOf = e => (e === 'H' ? 8 : 11),
    cluster = f => {
      const at = Object.entries(f.counts).flatMap(([e, n]) => range(n, () => e)),
        one = Object.entries(f.counts).filter(q => q[1] === 1 && q[0] !== 'H').map(q => q[0]);
      if (at.length === 1) return [[at[0], 0, 0]];
      if (at.length === 2) return [[at[0], -rOf(at[0]) + 1, 0], [at[1], rOf(at[1]) - 1, 0]];
      const mid = one.length === 1 || (one.length > 1 && at.length < 7) ? one.find(e => e === 'C') || one[0] : null,
        rest = [...at];
      if (mid) {
        rest.splice(rest.indexOf(mid), 1);
        const bent = rest.length === 2 && rest.every(e => e === 'H'),
          R2 = Math.max(rOf(mid) + 7, rest.length > 5 ? rest.length * 3.6 : 0);
        return [
          ...rest.map((e, i) => {
            const a = bent ? rad(40 + 100 * i)
              : -Math.PI / 2 * (rest.length === 3 ? 1 : 0)
                  + (rest.length === 2 ? Math.PI * i : 2 * Math.PI * i / rest.length);
            return [e, Math.cos(a) * R2, Math.sin(a) * R2];
          }),
          [mid, 0, 0]
        ];
      }
      const per = Math.ceil(Math.sqrt(at.length * 1.4));
      const minor = Object.entries(f.counts).sort((a, b) => a[1] - b[1])[0][0], seq = [];
      const A = at.filter(e => e === minor), B = at.filter(e => e !== minor);
      if (at.length <= 7) {
        while (A.length || B.length) { if (B.length) seq.push(B.shift()); if (A.length) seq.push(A.shift()); }
        return seq.map((e, i) => [e, (i - (seq.length - 1) / 2) * 15, i % 2 ? -5 : 5]);
      }
      return at.map((e, i) => [
        e, (i % per - (per - 1) / 2) * 18 + (Math.floor(i / per) % 2 ? 6 : 0),
        (Math.floor(i / per) - (Math.ceil(at.length / per) - 1) / 2) * 16
      ]);
    };
  let x = 0;
  const cols = all.map((f, i) => {
      const name = pretty(f), cw = measureTextWidth(name, z) * 1.1,
        kw = k[i] > 1 ? measureTextWidth(String(k[i]), z) * 1.1 + 2 : 0, c = cluster(f),
        bw = Math.max(...c.map(q => q[1] + rOf(q[0]))) - Math.min(...c.map(q => q[1] - rOf(q[0]))),
        bh = Math.max(...c.map(q => q[2] + rOf(q[0]))) - Math.min(...c.map(q => q[2] - rOf(q[0]))),
        per = k[i] > 3 ? Math.ceil(k[i] / Math.ceil(k[i] / 3)) : k[i], rows = Math.ceil(k[i] / per),
        grid = balls ? per * bw + (per - 1) * 8 : 0;
      return {
        f, name, cw, kw, c, bw, bh, per, rows, w: Math.max(cw + kw, grid) + 8, tall: rows * bh + (rows - 1) * 7,
        off: [
          -(Math.max(...c.map(q => q[1] + rOf(q[0]))) + Math.min(...c.map(q => q[1] - rOf(q[0])))) / 2,
          -(Math.max(...c.map(q => q[2] + rOf(q[0]))) + Math.min(...c.map(q => q[2] - rOf(q[0])))) / 2
        ]
      };
    }),
    tall = Math.max(...cols.map(c => c.tall));
  cols.forEach((c, i) => {
    if (i === L.length) {
      S.line([[x + 4, 0], [x + 38, 0]], { s: C.ink2, w: 2, e: 9 });
      x += 48;
    } else if (i) { S.text(x + 8, 0, '+', { z: 17, f: C.ink2 }); x += 22; }
    const cx = x + c.w / 2, left = cx - (c.cw + c.kw) / 2;
    S.text(
      left, 0, c.kw ? [[k[i], { b: 700, f: TONES.accent.text }], [c.name, { dx: 2 }]] : c.name, { a: 'l', z, b: 600 }
    );
    if (balls)
      range(k[i], n => {
        const row = Math.floor(n / c.per), inRow = Math.min(c.per, k[i] - row * c.per),
          bx = cx + (n % c.per - (inRow - 1) / 2) * (c.bw + 8) + c.off[0],
          by = 28 + (tall - c.tall) / 2 + c.bh / 2 + row * (c.bh + 7) + c.off[1];
        c.c.forEach(([e, dx, dy]) => S.circle(bx + dx, by + dy, rOf(e), { f: tone[e].soft, s: tone[e].line, w: 1.5 }));
        if (c.c.length <= 9)
          c.c.forEach(([e, dx, dy]) => S.text(bx + dx, by + dy, e, { z: 10.5, b: 700, f: tone[e].text }));
      });
    x += c.w;
  });
  facts(
    S,
    els.map(e => {
      const a = sum(L.map((f, i) => (f.counts[e] || 0) * k[i])),
        b = sum(R.map((f, i) => (f.counts[e] || 0) * k[L.length + i]));
      return [tr(`${e} 原子`, `${e} atoms`), `${a} = ${b}`];
    })
  );
  return true;
});
def('ph phscale acidbase 酸碱 酸碱度 pH值 酸碱性', (d, o, S) => {
  const items = (isObj(d) ? pairs(d) : isNum(num(d)) ? [['', num(d)]] : pairs(d)).map(q => [
    str(q[0]), num(q[1]) ?? num(q[0])
  ])
    .filter(sure(q => isNum(q[1]) && q[1] >= -1 && q[1] <= 15))
    .sort((a, b) => a[1] - b[1])
    .filter(atMost(14));
  if (!items.length) return false;
  const W = 32, X = p => (p + 0.5) * W;
  range(15, i => {
    const t = i < 7 ? TONES.accent : i > 7 ? TONES.info : TONES.ok, k = Math.abs(i - 7) / 7;
    S.rect(i * W, 0, W, 34, { f: t.line, o: Number((0.12 + 0.8 * k).toFixed(2)) });
    S.text(X(i), 17, i, { z: 13, b: 700, f: k > 0.55 ? C.sheet : C.head });
  });
  S.rect(0, 0, 15 * W, 34, { s: C.ink3, w: 1 });
  const lanes = [[], []];
  items.forEach(([k, v], i) => {
    const up = i % 2 === 0, name = k && !isNum(num(k)) ? `${k} ${fmt(v)}` : fmt(v),
      w = measureTextWidth(name, 12.5) / 2 + 6, L = lanes[up ? 0 : 1];
    let row = 0;
    while (L.some(q => q[0] === row && Math.abs(q[1] - X(v)) < q[2] + w)) row++;
    L.push([row, X(v), w]);
    const y = up ? -20 - row * 19 : 54 + row * 19;
    S.line([[X(v), up ? -2 : 36], [X(v), up ? y + 9 : y - 9]], { s: C.ink3, w: 1.1, l: 'back' });
    S.poly([[X(v), up ? -1 : 35], [X(v) - 4, up ? -8 : 42], [X(v) + 4, up ? -8 : 42]], { f: C.head });
    S.text(X(v), y, name, { z: 12.5, b: 600, h: 1 });
  });
  facts(S, [
    items.length === 1 && ['[H⁺]', `10${sup(fmt(-items[0][1], 1).replace('−', '-'))} mol/L`],
    [tr('左酸右碱', 'Acid left, base right'), tr('pH 每差 1，氢离子浓度差 10 倍', 'each step of 1 means ten times the H⁺')]
  ]);
  return true;
});
def('titration 滴定 滴定曲线 酸碱滴定', (d, o, S) => {
  const s = of(d, o), Ca = num(opt(s, 'Ca', 'acid', 'c', 'concentration')) || 0.1,
    Va = num(opt(s, 'Va', 'volume', 'V')) || 25, Cb = num(opt(s, 'Cb', 'base')) || Ca,
    pKa = num(opt(s, 'pKa', 'pka'))
      ?? (num(s.Ka) ? -Math.log10(num(s.Ka))
        : /weak|弱|醋酸|乙酸/i.test(`${str(d)}${str(opt(s, 'mode', 'variant') ?? '')}`) ? 4.76
        : null),
    Ve = Ca * Va / Cb,
    pH = v => {
      let a = 0, b = 14;
      const Vt = Va + v;
      for (let i = 0; i < 50; i++) {
        const m = (a + b) / 2, H = 10 ** -m, A = Ca * Va / Vt * (pKa === null ? 1 : 10 ** -pKa / (10 ** -pKa + H));
        if (H + Cb * v / Vt - 1e-14 / H - A > 0) a = m; else b = m;
      }
      return (a + b) / 2;
    };
  if (!(Ve > 0)) return false;
  const fr = frame(S, {
    x: [0, Ve * 2], y: [0, 14], w: 380, h: 230, xl: tr('碱 / mL', 'base / mL'), yl: 'pH', yt: [2, 4, 6, 8, 10, 12, 14]
  });
  [[tr('酚酞', 'phenolphthalein'), 8.2, 10, TONES.accent], [tr('甲基橙', 'methyl orange'), 3.1, 4.4, TONES.warn]].forEach(
    ([n, a, b, t]) => {
      S.rect(0, fr.Y(b), fr.w, fr.Y(a) - fr.Y(b), { f: t.soft, l: 'back' });
      S.text(fr.w - 6, (fr.Y(a) + fr.Y(b)) / 2, n, { a: 'r', z: 11.5, f: t.text, h: 1 });
    }
  );
  S.line(range(201, i => { const v = Ve * 2 * i / 200; return [fr.X(v), fr.Y(pH(v))]; }), {
    s: TONES.info.line, w: 2.6
  });
  const e = [fr.X(Ve), fr.Y(pH(Ve))];
  S.path(`M${P(e[0], fr.Y(0))}V${P(e[1])}`, { s: C.ink3, w: 1.2, d: '4 3' });
  S.dot(...e, { f: TONES.accent.line, r: 5 });
  S.label(
    ...e, tr(`终点 ${fmt(Ve, 2)} mL，pH ${fmt(pH(Ve), 1)}`, `end point ${fmt(Ve, 2)} mL, pH ${fmt(pH(Ve), 1)}`),
    { b: 700, f: TONES.accent.text, p: 'w' }
  );
  if (pKa !== null) {
    const h = [fr.X(Ve / 2), fr.Y(pH(Ve / 2))];
    S.dot(...h, { f: TONES.teal.line });
    S.label(...h, tr(`一半处 pH = pKₐ = ${fmt(pKa, 2)}`, `halfway pH = pKₐ = ${fmt(pKa, 2)}`), {
      f: TONES.teal.text, b: 600, p: 'n', z: 12
    });
  }
  facts(S, [
    [tr('起始 pH', 'Start pH'), fmt(pH(0), 2)],
    [tr('为什么突跃', 'Why it jumps'), tr('终点附近一滴碱就让 pH 变化好几个单位', 'near the end point one drop moves pH by several units')]
  ]);
  return true;
});
def('reactionenergy energyprofile activationenergy enthalpy 反应能量 能量变化 活化能 反应历程 焓变', (d, o, S) => {
  const s = of(d, o),
    at = ['reactants', 'peak', 'products'].map(k => num(opt(
      s, k, { reactants: '反应物', peak: 'transition', products: '生成物' }[k]
    ))),
    raw = Array.isArray(d) ? nums(d) : at.every(isNum) ? at : [],
    v = raw.length === 3 && raw[1] >= Math.max(raw[0], raw[2]) ? [raw[1] - raw[0], raw[2] - raw[0]] : raw,
    Ea = num(opt(s, 'Ea', 'ea', 'activation', '活化能')) ?? v[0] ?? 80,
    dH = num(opt(s, 'dH', 'ΔH', 'dh', 'enthalpy', '焓变')) ?? v[1] ?? -40,
    cat = num(opt(s, 'catalyst', 'cat', '催化剂', 'Ec')) ?? (opt(s, 'catalyst', 'cat', '催化剂') ? Ea * 0.6 : null);
  if (!(Ea > 0) || Ea < dH) return false;
  const lo = Math.min(0, dH), hi = Math.max(Ea, 0), H = 200, y = e => (hi - e) / (hi - lo) * H,
    bump = (top, q) => S.path(
      `M0 ${P(y(0))}H70C${P(110, y(0), 120, y(top), 165, y(top))}S${P(215, y(dH), 260, y(dH))}H330`, q,
      [0, y(top), 330, y(lo)]
    );
  if (cat) bump(cat, { s: TONES.teal.line, w: 2.2, d: '6 4' });
  bump(Ea, { s: TONES.info.line, w: 2.6 });
  S.line([[-16, H + 26], [-16, -20]], { s: C.ink3, w: 1.4, e: 8 });
  S.line([[-16, H + 26], [350, H + 26]], { s: C.ink3, w: 1.4, e: 8 });
  S.text(-28, H / 2, tr('能量', 'Energy'), { t: -90, z: 12, f: C.ink2 });
  S.text(310, H + 40, tr('反应进程', 'Progress'), { z: 12, f: C.ink2 });
  S.text(35, y(0) + (dH > 0 ? 15 : 15), str(opt(s, 'from', 'reactants')) || tr('反应物', 'Reactants'), { b: 700 });
  S.text(296, y(dH) + 15, str(opt(s, 'to', 'products')) || tr('生成物', 'Products'), { b: 700 });
  S.path(`M70 ${P(y(0))}H330`, { s: C.ink3, w: 1.1, d: '4 4' });
  S.line([[165, y(0)], [165, y(Ea) + 3]], { s: TONES.accent.line, w: 1.8, e: 8, E: 8 });
  S.text(158, (y(0) * 0.72 + y(Ea) * 0.28), `Eₐ = ${fmt(Ea)}`, { a: 'r', b: 700, f: TONES.accent.text, h: 1 });
  if (Math.abs(dH) > 1e-9) {
    S.line([[322, y(0)], [322, y(dH)]], { s: TONES.warn.line, w: 1.8, e: 8 });
    S.text(330, (y(0) + y(dH)) / 2, `ΔH = ${fmt(dH)}`, { a: 'l', b: 700, f: TONES.warn.text, h: 1 });
  }
  if (cat)
    legend(S, 165, y(Ea) - 24, [
      [tr('无催化剂', 'without catalyst'), TONES.info, 'line'], [tr('有催化剂', 'with catalyst'), TONES.teal, 'dash']
    ]);
  facts(S, [
    [
      tr('反应类型', 'Type'),
      dH < 0 ? tr('放热，生成物能量更低', 'exothermic: products lie lower')
        : tr('吸热，生成物能量更高', 'endothermic: products lie higher')
    ],
    [tr('逆反应活化能', 'Reverse barrier'), `${fmt(Ea - dH)} kJ/mol`],
    cat && [tr('催化剂', 'Catalyst'), tr('只降低能垒，不改变 ΔH', 'lowers the barrier, not ΔH')]
  ]);
  return true;
});
def('states statesofmatter particles phasechange 物态 三态 物态变化 固液气', (d, o, S) => {
  const names = (Array.isArray(d) && d.length >= 3 ? d : [tr('固态', 'Solid'), tr('液态', 'Liquid'), tr('气态', 'Gas')]).filter(atMost(3)).map(q => str(q)),
    W = 116, G = 96;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  names.forEach((n, i) => {
    const x0 = i * (W + G), t = toneAt(i), p = [];
    S.rect(x0, 0, W, W, { f: C.sheet, s: C.ink3, w: 1.6, r: 6 });
    if (i === 0)
      range(5, r => range(6, c => p.push([x0 + 13 + c * 18, W - 12 - r * 16])));
    else if (i === 1)
      range(4, r => range(6 - (r % 2), c => p.push([
        x0 + 13 + c * 18.4 + (r % 2) * 9 + (rnd() - 0.5) * 6, W - 11 - r * 17 + (rnd() - 0.5) * 5
      ])));
    else
      for (let k = 0; p.length < 8 && k < 400; k++) {
        const q = [x0 + 14 + rnd() * (W - 28), 14 + rnd() * (W - 28)];
        if (p.every(z => Math.hypot(z[0] - q[0], z[1] - q[1]) > 31)) p.push(q);
      }
    S.path(p.map(([x, y]) => `M${P(x - 7, y)}a7 7 0 1 0 14 0a7 7 0 1 0 -14 0`).join(''), {
      f: t.soft, s: t.line, w: 1.5
    });
    if (i === 2)
      p.forEach(([x, y], k) => {
        const a = k * 2.4;
        S.line(
          [[x + 8 * Math.cos(a), y + 8 * Math.sin(a)], [x + 19 * Math.cos(a), y + 19 * Math.sin(a)]],
          { s: t.line, w: 1.3, e: 5, k: 0 }
        );
      });
    S.text(x0 + W / 2, W + 17, n, { b: 700, f: t.text });
    S.text(
      x0 + W / 2, W + 34,
      [
        tr('排列整齐，只能振动', 'ordered, only vibrate'), tr('挤在一起，可以滑动', 'close, slide past'),
        tr('相距很远，自由飞', 'far apart, fly free')
      ][i],
      { z: 11.5, f: C.ink2 }
    );
  });
  [[tr('熔化', 'melt'), tr('凝固', 'freeze')], [tr('汽化', 'boil'), tr('液化', 'condense')]].forEach(([a, b], i) => {
    const x = W + i * (W + G) + 10, e = x + G - 20;
    S.line([[x, 44], [e, 44]], { s: TONES.accent.line, w: 2, e: 9 });
    S.text((x + e) / 2, 31, a, { z: 12.5, b: 600, f: TONES.accent.text });
    S.line([[e, 74], [x, 74]], { s: TONES.info.line, w: 2, e: 9 });
    S.text((x + e) / 2, 88, b, { z: 12.5, b: 600, f: TONES.info.text });
  });
  S.path(
    `M${W / 2} -8C${W * 0.9} -52 ${2.5 * W + 2 * G - W * 0.4} -52 ${2.5 * W + 2 * G} -8`,
    { s: TONES.accent.line, w: 1.6, d: '5 4' }, [W / 2, -44, 2.5 * W + 2 * G, -8]
  );
  S.path(S.head([2.5 * W + 2 * G - 12, -22], [2.5 * W + 2 * G, -6], 8), { f: TONES.accent.line });
  S.text(1.5 * W + G, -50, tr('升华 →　　← 凝华', 'sublime →     ← deposit'), { z: 12.5, b: 600, f: TONES.accent.text });
  facts(S, [[tr('向右', 'Rightwards'), tr('吸热', 'takes in heat')], [tr('向左', 'Leftwards'), tr('放热', 'gives out heat')]]);
  return true;
});
def('heating heatingcurve 加热曲线 熔化曲线 沸腾曲线 熔化沸腾', (d, o, S) => {
  const s = of(d, o), m = num(opt(s, 'm', 'mass', 'kg')) || (isNum(num(d)) ? num(d) : 1),
    a = num(opt(s, 'from', 'T1')) ?? -20, b = num(opt(s, 'to', 'T2')) ?? 120,
    melt = num(opt(s, 'melt', 'mp', '熔点')) ?? 0, boil = num(opt(s, 'boil', 'bp', '沸点')) ?? 100, c = [2.09, 4.18, 2.01],
    Lf = 334, Lv = 2260;
  if (!(a < b) || melt >= boil) return false;
  const seg = [];
  let T = a;
  const heat = (t, i, n) => { if (t > T) { seg.push([T, t, m * c[i] * (t - T), n]); T = t; } };
  if (a < melt) heat(Math.min(b, melt), 0, tr('冰升温', 'ice warms'));
  if (a <= melt && b > melt) seg.push([melt, melt, m * Lf, tr('熔化', 'melting')]);
  if (T < boil) { T = Math.max(T, melt); heat(Math.min(b, boil), 1, tr('水升温', 'water warms')); }
  if (b > boil && a <= boil) seg.push([boil, boil, m * Lv, tr('沸腾', 'boiling')]);
  if (b > boil) { T = Math.max(a, boil); heat(b, 2, tr('水蒸气升温', 'steam warms')); }
  const Q = sum(seg.map(q => q[2])),
    fr = frame(S, {
      x: [0, Q * 1.02], y: [Math.min(a, 0) - 8, b + 10], w: 400, h: 220, xl: tr('吸收的热量 / kJ', 'heat / kJ'),
      yl: 'T / °C', yt: [...new Set([a, melt, boil, b])]
    });
  let x = 0;
  seg.forEach(([t1, t2, q, n]) => {
    const flat = t1 === t2, t = flat ? TONES.accent : TONES.info;
    S.line([[fr.X(x), fr.Y(t1)], [fr.X(x + q), fr.Y(t2)]], { s: t.line, w: 3 });
    const wide = fr.X(q) - fr.X(0);
    S.label(fr.X(x + q / 2), fr.Y((t1 + t2) / 2), wide > 60 ? `${n} ${fmt(q, 0)} kJ` : n, {
      b: 600, z: 12.5, f: t.text, p: flat ? 's' : 'e'
    });
    x += q;
  });
  facts(S, [
    [tr('平的两段', 'Flat parts'), tr('热量用来拆开粒子，温度不变', 'heat pulls particles apart, temperature holds')],
    [tr('一共', 'Total'), `${fmt(Q, 0)} kJ`]
  ]);
  return true;
});
const E0 = {
  Li: [-3.04, 1], K: [-2.93, 1], Ca: [-2.87, 2], Na: [-2.71, 1], Mg: [-2.37, 2], Al: [-1.66, 3], Zn: [-0.76, 2],
  Fe: [-0.44, 2], Ni: [-0.26, 2], Sn: [-0.14, 2], Pb: [-0.13, 2], H: [0, 1], Cu: [0.34, 2], Ag: [0.8, 1], Hg: [0.85, 2],
  Pt: [1.18, 2], Au: [1.5, 3]
};
def('galvanic galvaniccell battery voltaic electrochemicalcell 原电池 电池 电化学 锌铜电池', (d, o, S) => {
  const m = list(isObj(d) ? Object.values(d) : typeof d === 'string' ? d.split(/[\s,，、|/-]+/) : d)
    .map(e => ELEMENTS[atomicNumber(str(e)) - 1])
    .filter(sure(e => E0[e]))
    .filter(atMost(2));
  if (m.length < 2 || m[0] === m[1]) return false;
  m.sort((a, b) => E0[a][0] - E0[b][0]);
  const V = E0[m[1]][0] - E0[m[0]][0], W = 116, H = 96, X = [0, 190];
  m.forEach((e, i) => {
    const x = X[i], t = i ? TONES.info : TONES.accent;
    S.rect(x + 2, 34, W - 4, H - 36, { f: t.soft });
    S.path(`M${x} 0V${H}H${x + W}V0`, { s: C.ink2, w: 2 }, [x, 0, x + W, H]);
    S.path(`M${x + 2} 34H${x + W - 2}`, { s: t.line, w: 1.4 });
    const ex = i ? x + W - 44 : x + 19;
    S.rect(ex, -34, 25, 104, { f: C.paper, s: t.line, w: 1.8, r: 2 });
    S.text(ex + 12.5, -14, e, { b: 700, f: t.text });
    S.text(x + W / 2 + (i ? -22 : 22), 82, `${e}${chargeText(E0[e][1])}`, { b: 600, z: 13, f: t.text });
    S.text(
      x + W / 2, H + 17, i ? tr('正极（还原）', 'cathode (reduction)') : tr('负极（氧化）', 'anode (oxidation)'),
      { b: 700, f: t.text }
    );
    const n = E0[e][1], ion = `${e}${chargeText(n)}`, el = `${n > 1 ? n : ''}e⁻`;
    S.text(x + W / 2, H + 35, i ? `${ion} + ${el} → ${e}` : `${e} → ${ion} + ${el}`, { z: 12.5 });
  });
  const x1 = 31, x2 = X[1] + W - 31;
  S.line([[x1, -34], [x1, -66], [x2, -66], [x2, -36]], { s: C.ink2, w: 2, e: 8 });
  const mx = (x1 + x2) / 2;
  S.circle(mx, -66, 21, { f: C.sheet, s: C.ink2, w: 1.8 });
  S.text(mx, -66, `${fmt(V, 2)}V`, { b: 700, z: 12 });
  S.text((x1 + mx) / 2 - 6, -79, 'e⁻ →', { b: 700, f: TONES.accent.text });
  S.path(
    `M84 60V22Q84 8 98 8H208Q222 8 222 22V60h14V20Q236 -6 210 -6H96Q70 -6 70 20V60Z`,
    { f: TONES.warn.soft, s: TONES.warn.line, w: 1.6 }, [70, -6, 236, 60]
  );
  S.text(153, 1, tr('盐桥', 'salt bridge'), { z: 12, b: 600, f: TONES.warn.text });
  facts(S, [
    [tr('标准电动势', 'Standard voltage'), `${fmt(E0[m[1]][0], 2)} − (${fmt(E0[m[0]][0], 2)}) = ${fmt(V, 2)} V`],
    [
      tr('更活泼的', 'The more reactive'),
      tr(`${m[0]} 失电子，电子经导线流向 ${m[1]}`, `${m[0]} loses electrons; they flow to ${m[1]}`)
    ]
  ]);
  return true;
});
