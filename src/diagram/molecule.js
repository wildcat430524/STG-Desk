/**
 * Molecules from SMILES: parse, assign double bonds, lay out in 2-D, name the
 * functional groups. Common names and formulas are looked up first, because a
 * tutor writes "水" or "CO2" as naturally as "CCO".
 */
import { isNum, rad, range, sum } from './core.js';
import { cross as crosses, network } from './layout.js';

export const ELEMENTS = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(
  ' '
);
export const ELEMENT_ZH = [...'氢氦锂铍硼碳氮氧氟氖钠镁铝硅磷硫氯氩钾钙钪钛钒铬锰铁钴镍铜锌镓锗砷硒溴氪铷锶钇锆铌钼锝钌铑钯银镉铟锡锑碲碘氙铯钡镧铈镨钕钷钐铕钆铽镝钬铒铥镱镥铪钽钨铼锇铱铂金汞铊铅铋钋砹氡钫镭锕钍镤铀镎钚镅锔锫锎锿镄钔锘铹'];
const MASS = '1.008 4.003 6.94 9.012 10.81 12.011 14.007 15.999 18.998 20.18 22.99 24.305 26.982 28.085 30.974 32.06 35.45 39.95 39.098 40.078 44.956 47.867 50.942 51.996 54.938 55.845 58.933 58.693 63.546 65.38 69.723 72.63 74.922 78.971 79.904 83.798 85.468 87.62 88.906 91.224 92.906 95.95 97 101.07 102.91 106.42 107.87 112.41 114.82 118.71 121.76 127.6 126.9 131.29 132.91 137.33 138.91 140.12 140.91 144.24 145 150.36 151.96 157.25 158.93 162.5 164.93 167.26 168.93 173.05 174.97 178.49 180.95 183.84 186.21 190.23 192.22 195.08 196.97 200.59 204.38 207.2 208.98 209 210 222 223 226 227 232.04 231.04 238.03'.split(
  ' '
)
  .map(Number);
const ENGLISH = {
  hydrogen: 1, helium: 2, lithium: 3, beryllium: 4, boron: 5, carbon: 6, nitrogen: 7, oxygen: 8, fluorine: 9, neon: 10,
  sodium: 11, magnesium: 12, aluminum: 13, aluminium: 13, silicon: 14, phosphorus: 15, sulfur: 16, sulphur: 16,
  chlorine: 17, argon: 18, potassium: 19, calcium: 20, iron: 26, copper: 29, zinc: 30, bromine: 35, silver: 47,
  iodine: 53, gold: 79, mercury: 80, lead: 82, uranium: 92
};
/** Atomic number from 11, "Na", "钠" or "sodium"; 0 when unknown. */
export function atomicNumber(x) {
  const s = String(x ?? '').trim(), n = Number(s);
  if (s && Number.isInteger(n)) return n >= 1 && n <= 118 ? n : 0;
  return ELEMENTS.indexOf(s) + 1 || ELEMENT_ZH.indexOf(s.replace(/原子|元素/g, '')) + 1 || ENGLISH[s.toLowerCase()]
    || ELEMENTS.findIndex(e => e.toLowerCase() === s.toLowerCase()) + 1;
}
export const massOf = counts => sum(Object.entries(counts).map(([e, n]) => (MASS[ELEMENTS.indexOf(e)] ?? NaN) * n));

const NAMED = {
  'O': '水 water h2o', 'N': '氨 氨气 ammonia nh3', 'C': '甲烷 methane ch4', 'CC': '乙烷 ethane c2h6', 'CCC': '丙烷 propane c3h8',
  'CCCC': '丁烷 butane c4h10', 'C=C': '乙烯 ethylene ethene c2h4', 'C#C': '乙炔 acetylene ethyne c2h2',
  'O=C=O': '二氧化碳 carbondioxide co2', '[C-]#[O+]': '一氧化碳 carbonmonoxide', 'O=O': '氧气 oxygen o2', 'N#N': '氮气 nitrogen n2',
  '[H][H]': '氢气 hydrogen h2', 'ClCl': '氯气 chlorine cl2', 'FF': '氟气 fluorine f2', 'BrBr': '溴 bromine br2',
  'II': '碘 iodine i2', 'Cl': '氯化氢 盐酸 hydrogenchloride hcl', 'F': '氟化氢 hf', 'Br': '溴化氢 hbr',
  'S': '硫化氢 hydrogensulfide h2s', 'OO': '过氧化氢 双氧水 hydrogenperoxide h2o2', 'O=[O+][O-]': '臭氧 ozone o3',
  'O=S=O': '二氧化硫 sulfurdioxide so2', 'O=S(=O)=O': '三氧化硫 so3', 'OS(=O)(=O)O': '硫酸 sulfuricacid h2so4',
  'O[N+](=O)[O-]': '硝酸 nitricacid hno3', 'OP(=O)(O)O': '磷酸 phosphoricacid h3po4', 'OC(=O)O': '碳酸 carbonicacid h2co3',
  'O=[N+][O-]': '二氧化氮 no2', '[N]=O': '一氧化氮 no', 'C#N': '氰化氢 hcn', '[NH4+]': '铵根 铵根离子 ammonium nh4+',
  '[OH3+]': '水合氢离子 hydronium h3o+', '[OH-]': '氢氧根 hydroxide oh-', '[O-]C(=O)[O-]': '碳酸根 carbonate co32- co3^2-',
  '[O-][N+](=O)[O-]': '硝酸根 nitrate no3-', '[O-]S(=O)(=O)[O-]': '硫酸根 sulfate so42- so4^2-',
  'CO': '甲醇 methanol ch3oh ch4o', 'CCO': '乙醇 酒精 ethanol alcohol c2h5oh c2h6o ch3ch2oh', 'OCCO': '乙二醇 ethyleneglycol',
  'OCC(O)CO': '甘油 丙三醇 glycerol', 'C=O': '甲醛 formaldehyde ch2o hcho', 'CC=O': '乙醛 acetaldehyde ch3cho',
  'CC(=O)C': '丙酮 acetone', 'OC=O': '甲酸 formicacid hcooh', 'CC(=O)O': '乙酸 醋酸 aceticacid ch3cooh c2h4o2',
  'CCOC(=O)C': '乙酸乙酯 ethylacetate', 'COC': '二甲醚 甲醚 dimethylether', 'CCOCC': '乙醚 diethylether', 'NC(=O)N': '尿素 urea',
  'CC(O)C(=O)O': '乳酸 lacticacid', 'OC(=O)CC(O)(CC(=O)O)C(=O)O': '柠檬酸 citricacid', 'OC(=O)C(=O)O': '草酸 乙二酸 oxalicacid',
  'NCC(=O)O': '甘氨酸 glycine', 'CC(N)C(=O)O': '丙氨酸 alanine', 'CC(C)CO': '异丁醇 isobutanol', 'CC(C)C': '异丁烷 isobutane',
  'CC(C)(C)C': '新戊烷 neopentane', 'c1ccccc1': '苯 benzene c6h6', 'Cc1ccccc1': '甲苯 toluene', 'Oc1ccccc1': '苯酚 phenol',
  'Nc1ccccc1': '苯胺 aniline', 'OC(=O)c1ccccc1': '苯甲酸 benzoicacid', 'O=Cc1ccccc1': '苯甲醛 benzaldehyde',
  'C=Cc1ccccc1': '苯乙烯 styrene', 'c1ccc2ccccc2c1': '萘 naphthalene', 'C1CCCCC1': '环己烷 cyclohexane',
  'Oc1ccccc1C(=O)O': '水杨酸 salicylicacid', 'c1ccncc1': '吡啶 pyridine', 'c1cc[nH]c1': '吡咯 pyrrole',
  'CC(=O)Oc1ccccc1C(=O)O': '阿司匹林 乙酰水杨酸 aspirin', 'CC(C)Cc1ccc(cc1)C(C)C(=O)O': '布洛芬 ibuprofen',
  'CC(=O)Nc1ccc(O)cc1': '对乙酰氨基酚 扑热息痛 paracetamol acetaminophen', 'Cn1cnc2c1c(=O)n(C)c(=O)n2C': '咖啡因 caffeine',
  'CN1CCCC1c1cccnc1': '尼古丁 nicotine', 'NCCc1ccc(O)c(O)c1': '多巴胺 dopamine',
  'NCCc1c[nH]c2ccc(O)cc12': '血清素 五羟色胺 serotonin', 'CNCC(O)c1ccc(O)c(O)c1': '肾上腺素 adrenaline epinephrine',
  'OCC1OC(O)C(O)C(O)C1O': '葡萄糖 glucose c6h12o6', 'OCC(O)C(O)C(O)C(O)C=O': '链状葡萄糖 openglucose',
  'OCC1OC(O)(CO)C(O)C1O': '果糖 fructose', 'OCC1OC(OC2(CO)OC(CO)C(O)C2O)C(O)C(O)C1O': '蔗糖 sucrose',
  'OCC(O)C1OC(=O)C(O)=C1O': '维生素c 抗坏血酸 vitaminc ascorbicacid',
  'CC(C)CCCC(C)C1CCC2C1(C)CCC1C2CC=C2CC(O)CCC12C': '胆固醇 cholesterol', 'Nc1ncnc2[nH]cnc12': '腺嘌呤 adenine',
  'Cc1c[nH]c(=O)[nH]c1=O': '胸腺嘧啶 thymine', 'Nc1nc2[nH]cnc2c(=O)[nH]1': '鸟嘌呤 guanine',
  'Nc1cc[nH]c(=O)n1': '胞嘧啶 cytosine', 'O=c1cc[nH]c(=O)[nH]1': '尿嘧啶 uracil',
  'Nc1ncnc2n(cnc12)C1OC(COP(=O)(O)OP(=O)(O)OP(=O)(O)O)C(O)C1O': '三磷酸腺苷 atp', 'C=CC=C': '丁二烯 butadiene',
  'C=C(C)C=C': '异戊二烯 isoprene', 'C=CC': '丙烯 propene propylene', 'FC(F)(F)F': '四氟化碳', 'C=CCl': '氯乙烯 vinylchloride',
  'ClC(Cl)Cl': '氯仿 三氯甲烷 chloroform', 'CCCCCCCC': '辛烷 octane', 'CCCCCC': '己烷 hexane', 'CCCCC': '戊烷 pentane',
  'CCCCCCCCCCCCCCCC(=O)O': '棕榈酸 软脂酸 palmiticacid', 'FS(F)(F)(F)(F)F': '六氟化硫 sf6', 'F[Xe](F)(F)F': '四氟化氙 xef4',
};
const LOOKUP = new Map();
for (const [smi, names] of Object.entries(NAMED)) for (const n of names.split(' ')) LOOKUP.set(n, smi);
const UNSUB = { '₀': 0, '₁': 1, '₂': 2, '₃': 3, '₄': 4, '₅': 5, '₆': 6, '₇': 7, '₈': 8, '₉': 9 };
const plain = s => String(s ?? '').trim().replace(/[₀-₉]/g, c => UNSUB[c]);

/** "水", "CO2", "PCl5" or SMILES → SMILES. */
export function resolveSmiles(text, hint = '') {
  const raw = plain(text), key = raw.toLowerCase().replace(/[\s\-_]+(?=[a-z])|分子$/g, '');
  if (raw === 'CO' && /一氧化碳|monoxide/i.test(hint)) return '[C-]#[O+]';
  // Upper-case C, N, O … are both formulas and SMILES; names and formulas with digits are not.
  if (LOOKUP.has(key) && !(parseSmiles(raw) && /^[BCNOPSFI]+$/.test(raw) && raw !== 'NO')) return LOOKUP.get(key);
  const m = /^([A-Z][a-z]?)(H|F|Cl|Br|I)([2-6])$/.exec(raw)
    || (/^(H|F|Cl|Br|I)([2-6])([A-Z][a-z]?)$/.exec(raw) || []).reduce(
      (a, v, i) => { a[[0, 2, 3, 1][i]] = v; return a; }, []
    );
  if (m && m[1] && ELEMENTS.includes(m[1])) {
    const a = /^(B|C|N|O|P|S)$/.test(m[1]) ? m[1] : `[${m[1]}]`, l = m[2] === 'H' ? '[H]' : m[2], n = Number(m[3]);
    return `${l}${a}${`(${l})`.repeat(n - 2)}${l}`;
  }
  return raw;
}

const VALENCE = { B: [3], C: [4], N: [3, 5], O: [2], P: [3, 5], S: [2, 4, 6], F: [1], Cl: [1], Br: [1], I: [1] };
/** SMILES → { atoms:[{e,h,q,nb,ar,ring}], bonds:[{a,b,o}], rings } or null. */
export function parseSmiles(s) {
  const atoms = [], bonds = [], open = {}, stack = [];
  let prev = -1, order = 0, mark = '', i = 0;
  if (!s || s.length > 200) return null;
  const join = (a, b, o, d, ring) => {
    bonds.push({ a, b, o: o || (atoms[a].ar && atoms[b].ar ? 1.5 : 1), d, ring });
    atoms[a].nb.push(b);
    atoms[b].nb.push(a);
  };
  const atom = q => {
    atoms.push({ nb: [], h: null, q: 0, ar: 0, ...q });
    const n = atoms.length - 1;
    if (prev >= 0) join(prev, n, order, mark);
    prev = n;
    order = 0;
    mark = '';
  };
  while (i < s.length) {
    const c = s[i], two = s.slice(i, i + 2);
    if (two === 'Cl' || two === 'Br') {
      atom({ e: two });
      i += 2;
    } else if (/[BCNOPSFI]/.test(c)) {
      atom({ e: c });
      i++;
    } else if (/[bcnops]/.test(c)) {
      atom({ e: c.toUpperCase(), ar: 1 });
      i++;
    } else if (c === '[') {
      const m = /^\[(\d*)([A-Z][a-z]?|[bcnops])(@{0,2})(H\d*)?([+-]+\d*)?(?::\d+)?\]/.exec(s.slice(i));
      if (!m) return null;
      atom({
        e: m[2].length > 1 ? m[2] : m[2].toUpperCase(), ar: /^[a-z]/.test(m[2]) ? 1 : 0, iso: m[1],
        h: m[4] ? Number(m[4].slice(1) || 1) : 0,
        q: m[5] ? (m[5][0] === '+' ? 1 : -1) * (Number(m[5].replace(/[+-]/g, '')) || m[5].length) : 0
      });
      i += m[0].length;
    } else if (c === '(') {
      stack.push(prev);
      i++;
    } else if (c === ')') {
      if (!stack.length) return null;
      prev = stack.pop();
      i++;
    } else if ('-=#:'.includes(c)) {
      order = { '-': 1, '=': 2, '#': 3, ':': 1.5 }[c];
      i++;
    } else if (c === '/' || c === '\\') {
      mark = c;
      i++;
    } else if (/[\d%]/.test(c)) {
      const k = c === '%' ? s.slice(i + 1, i + 3) : c;
      i += c === '%' ? 3 : 1;
      if (prev < 0) return null;
      if (open[k]) {
        join(open[k][0], prev, order || open[k][1], '', true);
        delete open[k];
      } else
        open[k] = [prev, order];
      order = 0;
    } else if (c === '.') { prev = -1; i++; } else return null;
  }
  if (!atoms.length || Object.keys(open).length || stack.length || atoms.length > 70
      || atoms.some(a => !ELEMENTS.includes(a.e)))
    return null;
  const at = (a, b) => bonds.find(q => (q.a === a && q.b === b) || (q.a === b && q.b === a)),
    used = n => sum(atoms[n].nb.map(m => at(n, m).o === 1.5 ? 1 : at(n, m).o));
  // Kekulé form: aromatic atoms that still owe one bond are matched in pairs.
  const need = range(atoms.length).filter(n => {
      const a = atoms[n];
      if (!a.ar) return false;
      if (a.nb.some(m => at(n, m).o === 2)) return false;
      if (a.e === 'C') return true;
      if (a.e === 'N') return a.h ? false : a.nb.length < 3 || a.q > 0;
      return a.q > 0;
    }),
    left = new Set(need), pick = [];
  let budget = 20000;
  const match = () => {
    if (!left.size) return true;
    if (--budget < 0) return false;
    let best = null, free = null;
    for (const n of left) {
      const o = atoms[n].nb.filter(m => left.has(m) && at(n, m).o === 1.5);
      if (!best || o.length < free.length) { best = [n]; free = o; }
    }
    const n = best[0];
    left.delete(n);
    for (const m of free) { left.delete(m); pick.push([n, m]); if (match()) return true; pick.pop(); left.add(m); }
    left.add(n);
    return false;
  };
  if (need.length) { if (!match()) return null; for (const [a, b] of pick) at(a, b).o = 2; }
  for (const b of bonds)
    if (b.o === 1.5) { b.o = 1; b.ar = true; } else if (atoms[b.a].ar && atoms[b.b].ar) b.ar = true;
  atoms.forEach((a, n) => {
    if (a.h === null) { const u = used(n), v = VALENCE[a.e]?.find(k => k >= u); a.h = v === undefined ? 0 : v - u; }
  });
  // Smallest set of smallest rings: shortest rings through every bond, kept while independent.
  const rings = [], want = bonds.filter(q => q.ring).length;
  if (want) {
    const shortest = (b, cut = null) => {
      const from = { [b.a]: -1 }, q = [b.a];
      while (q.length && from[b.b] === undefined) {
        const n = q.shift();
        for (const m of atoms[n].nb)
          if (from[m] === undefined && !(n === b.a && m === b.b) && !(cut && cut.includes(n) && cut.includes(m))) {
            from[m] = n;
            q.push(m);
          }
      }
      if (from[b.b] === undefined) return null;
      const r = [];
      for (let n = b.b; n !== -1; n = from[n]) r.push(n);
      return r;
    };
    const found = new Map(),
      keep = r => {
        if (r && r.length > 2) {
          const key = [...r].sort((x, y) => x - y).join();
          if (!found.has(key)) found.set(key, r);
        }
      };
    for (const b of bonds) {
      const r = shortest(b);
      keep(r);
      if (r) r.forEach((n, i) => { if (i + 1 < r.length) keep(shortest(b, [n, r[i + 1]])); });
    }
    const index = new Map(bonds.flatMap((b, i) => [[`${b.a},${b.b}`, i], [`${b.b},${b.a}`, i]])), basis = [];
    for (const r of [...found.values()].sort((x, y) => x.length - y.length)) {
      if (rings.length === want) break;
      let v = 0n; r.forEach((n, i) => { v ^= 1n << BigInt(index.get(`${n},${r[(i + 1) % r.length]}`)); });
      for (const w of basis) if ((v ^ w) < v) v ^= w;
      if (v) { basis.push(v); basis.sort((x, y) => (x > y ? -1 : 1)); rings.push(r); }
    }
  }
  for (const r of rings) for (const n of r) atoms[n].ring = 1;
  return { atoms, bonds, rings, at };
}

/** Hydrogens become real atoms (structural formulas, Lewis structures). */
export function withHydrogens(mol) {
  const { atoms, bonds } = mol, n0 = atoms.length;
  for (let n = 0; n < n0; n++) {
    for (let k = 0; k < atoms[n].h; k++) {
      atoms.push({ e: 'H', nb: [n], h: 0, q: 0, ar: 0 });
      atoms[n].nb.push(atoms.length - 1);
      bonds.push({ a: n, b: atoms.length - 1, o: 1 });
    }
    atoms[n].h = 0;
  }
  return mol;
}
export function formulaOf(mol) {
  const c = {};
  for (const a of mol.atoms) { c[a.e] = (c[a.e] || 0) + 1; if (a.h) c.H = (c.H || 0) + a.h; }
  const keys = Object.keys(c).sort((x, y) =>
    (c.C ? ({ C: 0, H: 1 }[x] ?? 2) - ({ C: 0, H: 1 }[y] ?? 2) : 0)
      || (x === 'H' ? -1
        : y === 'H' ? 1
        : c.C ? x.localeCompare(y)
        : ({ O: 2, F: 3, Cl: 3 }[x] ?? 1) - ({ O: 2, F: 3, Cl: 3 }[y] ?? 1)));
  if (!c.C && c.N && c.H && keys.length === 2) keys.reverse();
  return { counts: Object.fromEntries(keys.map(k => [k, c[k]])), charge: sum(mol.atoms.map(a => a.q)) };
}

/** Functional groups as { zh, en, atoms } so the drawing can name and tint them. */
export function functionalGroups(mol) {
  const { atoms, bonds, at } = mol, out = [], done = new Set(),
    add = (zh, en, ...ids) => { out.push({ zh, en, atoms: ids }); ids.forEach(i => done.add(i)); };
  if (!atoms.some(a => a.e === 'C') || atoms.length < 2) return out;
  const nb = (n, e, o) => atoms[n].nb.filter(m => atoms[m].e === e && (!o || at(n, m).o === o));
  atoms.forEach((a, n) => {
    if (a.e !== 'C') return;
    const dO = nb(n, 'O', 2);
    if (dO.length !== 1) return;
    const sO = nb(n, 'O', 1), N = nb(n, 'N', 1);
    if (sO.length && sO.some(m => atoms[m].h || atoms[m].q < 0) && !(sO.length > 1))
      add('羧基', 'carboxyl', n, dO[0], sO[0]);
    else if (sO.length === 1)
      add('酯基', 'ester', n, dO[0], sO[0]);
    else if (N.length)
      add('酰胺基', 'amide', n, dO[0], N[0]);
    else if (a.h) add('醛基', 'aldehyde', n, dO[0]); else if (!sO.length) add('羰基', 'carbonyl', n, dO[0]);
  });
  atoms.forEach((a, n) => {
    if (done.has(n)) return;
    if (a.e === 'O' && a.h === 1 && nb(n, 'C').length)
      add(atoms[nb(n, 'C')[0]].ar ? '酚羟基' : '羟基', atoms[nb(n, 'C')[0]].ar ? 'phenol' : 'hydroxyl', n);
    else if (a.e === 'O' && !a.ar && nb(n, 'C').length === 2)
      add('醚键', 'ether', n);
    else if (a.e === 'N' && !a.ar && !a.q && nb(n, 'C').length === a.nb.length && a.nb.length && !nb(n, 'C', 3).length
        && !nb(n, 'C', 2).length)
      add('氨基', 'amine', n);
    else if (/^(F|Cl|Br|I)$/.test(a.e) && nb(n, 'C').length)
      add('卤原子', 'halogen', n);
    else if (a.e === 'P' && nb(n, 'O', 2).length) add('磷酸基', 'phosphate', n);
  });
  for (const b of bonds)
    if (atoms[b.a].e === 'C' && atoms[b.b].e === 'C' && !b.ar) {
      if (b.o === 2) add('碳碳双键', 'C=C double bond', b.a, b.b);
      if (b.o === 3) add('碳碳三键', 'C≡C triple bond', b.a, b.b);
    }
  if (mol.rings.some(r => r.length === 6 && r.every(n => atoms[n].ar && atoms[n].e === 'C')))
    out.push({ zh: '苯环', en: 'benzene ring', atoms: [] });
  return out;
}

/* ----------------------------------------------------------- coordinates */
const turnBy = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
/** Adds x, y (bond length 1) to every atom. `cross` uses the right angles of printed structural formulas. */
export function layoutMolecule(mol, { cross = false } = {}) {
  const { atoms, bonds, rings, at } = mol, N = atoms.length, pos = Array(N).fill(null), sizeMemo = new Map();
  const weight = (n, from) => {
    const key = n * 1000 + from;
    if (sizeMemo.has(key)) return sizeMemo.get(key);
    const seen = new Set([from, n]), q = [n];
    let c = 0;
    while (q.length) {
      const m = q.pop();
      c += atoms[m].e === 'H' ? 0.01 : 1;
      for (const k of atoms[m].nb) if (!seen.has(k)) { seen.add(k); q.push(k); }
    }
    sizeMemo.set(key, c);
    return c;
  };
  // Fused ring systems are placed as one rigid piece.
  const systems = [];
  rings.forEach((r, i) => {
    const hit = systems.filter(s => s.some(j => rings[j].some(n => r.includes(n))));
    const all = [i, ...hit.flat()];
    for (const h of hit) systems.splice(systems.indexOf(h), 1);
    systems.push(all);
  });
  let bad = false;
  const placed = systems.map(ids => {
    const p = {}, todo = [...ids].sort((a, b) => rings[b].length - rings[a].length || a - b), centers = [];
    const mainRing = todo.reduce((a, b) =>
      (todo.filter(j => j !== b && rings[j].some(n => rings[b].includes(n))).length > todo.filter(
          j => j !== a && rings[j].some(n => rings[a].includes(n))
        ).length
        ? b
        : a));
    todo.splice(todo.indexOf(mainRing), 1);
    const r0 = rings[mainRing], R0 = 0.5 / Math.sin(Math.PI / r0.length);
    r0.forEach((n, k) => {
      const a = -Math.PI / 2 + k * 2 * Math.PI / r0.length;
      p[n] = [R0 * Math.cos(a), R0 * Math.sin(a)];
    });
    centers.push([0, 0]);
    while (todo.length) {
      const i = todo.reduce((a, b) => (rings[b].filter(n => p[n]).length > rings[a].filter(n => p[n]).length ? b : a)),
        r = rings[i], n = r.length;
      todo.splice(todo.indexOf(i), 1);
      const have = r.filter(m => p[m]);
      if (have.length === n) continue;
      if (!have.length) { bad = true; break; }
      if (have.length === 1) {
        const s = p[have[0]], nbs = atoms[have[0]].nb.filter(m => p[m]),
          d = nbs.reduce((a, m) => [a[0] + s[0] - p[m][0], a[1] + s[1] - p[m][1]], [0, 0]), L = Math.hypot(...d) || 1,
          R = 0.5 / Math.sin(Math.PI / n), c = [s[0] + d[0] / L * R, s[1] + d[1] / L * R],
          a0 = Math.atan2(s[1] - c[1], s[0] - c[0]), k0 = r.indexOf(have[0]);
        r.forEach((m, k) => {
          if (!p[m]) {
            const a = a0 + (k - k0) * 2 * Math.PI / n;
            p[m] = [c[0] + R * Math.cos(a), c[1] + R * Math.sin(a)];
          }
        });
        centers.push(c);
        continue;
      }
      let k0 = r.findIndex((m, k) => p[m] && !p[r[(k + 1) % n]]);
      if (have.length > 2 && r.filter((m, k) => p[m] && !p[r[(k + 1) % n]]).length > 1) bad = true;
      const gap = [];
      for (let k = k0 + 1; !p[r[k % n]]; k++) gap.push(r[k % n]);
      const A = p[r[k0]], B = p[r[(k0 + gap.length + 1) % n]], chord = Math.hypot(B[0] - A[0], B[1] - A[1]),
        m = gap.length + 1;
      let lo = 0.01, hi = 2 * Math.PI - 0.01;
      for (let t = 0; t < 50; t++) {
        const f = (lo + hi) / 2;
        if (Math.sin(f / 2) / Math.sin(f / (2 * m)) > chord) lo = f; else hi = f;
      }
      const f = (lo + hi) / 2, R = 0.5 / Math.sin(f / (2 * m)), mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2],
        u = [(B[0] - A[0]) / chord, (B[1] - A[1]) / chord],
        near = have.concat(have.flatMap(q => atoms[q].nb.filter(z => p[z]))),
        g = [sum(near.map(q => p[q][0])) / near.length, sum(near.map(q => p[q][1])) / near.length],
        side = Math.sign((g[0] - mid[0]) * -u[1] + (g[1] - mid[1]) * u[0]) || 1, h = R * Math.cos(f / 2),
        ctr = [mid[0] - side * u[1] * h, mid[1] + side * u[0] * h], a0 = Math.atan2(A[1] - ctr[1], A[0] - ctr[0]),
        a1 = Math.atan2(B[1] - ctr[1], B[0] - ctr[0]);
      let d = a1 - a0;
      while (d < 0) d += 2 * Math.PI;
      if (Math.abs(d - f) > Math.abs(2 * Math.PI - d - f)) d -= 2 * Math.PI;
      gap.forEach((q, k) => {
        const a = a0 + d * (k + 1) / m;
        p[q] = [ctr[0] + R * Math.cos(a), ctr[1] + R * Math.sin(a)];
      });
      centers.push(ctr);
    }
    const put = Object.values(p);
    if (put.some((a, i) => put.some((b, j) => j < i && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.35))) bad = true;
    return { ids, p };
  });
  if (bad) {
    const links = bonds.map(b => [b.a, b.b]), pts = network(N, links, { size: 100, radius: 20 }),
      L = sum(links.map(([a, b]) => Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]))) / links.length || 1;
    atoms.forEach((a, n) => { a.x = pts[n][0] / L; a.y = pts[n][1] / L; });
    return mol;
  }
  const systemAt = n => placed.find(s => s.p[n]);
  const setSystem = (n, xy, away) => {
    const s = systemAt(n), o = s.p[n], inRing = atoms[n].nb.filter(m => s.p[m]),
      out = inRing.reduce((a, m) => [a[0] + o[0] - s.p[m][0], a[1] + o[1] - s.p[m][1]], [0, 0]),
      a = away === null ? 0 : away - Math.atan2(out[1], out[0]);
    for (const [m, q] of Object.entries(s.p)) {
      const v = turnBy([q[0] - o[0], q[1] - o[1]], a);
      pos[m] = [xy[0] + v[0], xy[1] + v[1]];
    }
    return Object.keys(s.p).map(Number);
  };
  const D60 = Math.PI / 3, D90 = Math.PI / 2;
  const grow = (n, from, phi, turn) => {
    const kids = atoms[n].nb.filter(m => !pos[m]).sort((a, b) => weight(b, n) - weight(a, n));
    if (!kids.length) return;
    const a = atoms[n], sp = bonds.filter(b => b.a === n || b.b === n),
      linear = sp.some(b => b.o === 3) || sp.filter(b => b.o === 2).length > 1 && a.nb.length === 2;
    let dirs;
    if (a.ring && systemAt(n)) {
      const o = pos[n], inRing = a.nb.filter(m => pos[m]),
        v = inRing.reduce((q, m) => [q[0] + o[0] - pos[m][0], q[1] + o[1] - pos[m][1]], [0, 0]),
        b = Math.atan2(v[1], v[0]);
      dirs = kids.length === 1 ? [b]
        : range(kids.length, k => b + (k - (kids.length - 1) / 2) * rad(kids.length > 2 ? 50 : 66));
    } else if (phi === null) {
      const k = kids.length;
      dirs = cross
        ? (k === 4 ? [0, Math.PI, -D90, D90]
            : k === 3 ? (a.e === 'C' || a.e === 'B' ? [0, rad(-120), rad(120)] : [0, Math.PI, D90])
            : k === 2
            ? (linear || a.e === 'Be' ? [0, Math.PI]
                : /^[OS]$/.test(a.e) && !a.q ? [rad(37.7), rad(142.3)]
                : [0, Math.PI])
            : k > 4 ? range(k, j => -D90 + j * 2 * Math.PI / k)
            : [0])
        : k === 1 ? [-D60 / 2]
        : k === 2 ? (linear ? [0, Math.PI] : [-D60 / 2, Math.PI + D60 / 2])
        : k === 3 ? [-D60 / 2, Math.PI + D60 / 2, D90]
        : k === 4 ? [0, Math.PI, -D90, D90]
        : range(k, j => -D90 + j * 2 * Math.PI / k);
      if (cross && k === 1 && a.e !== 'H') dirs = [0];
    } else if (linear)
      dirs = [phi];
    else if (cross) {
      const total = a.nb.length;
      dirs = total >= 4 ? [phi, phi - D90, phi + D90, phi + D90 / 2, phi - D90 / 2]
        : total === 3 ? [phi + turn * D60, phi - turn * D60]
        : [phi];
    } else
      dirs = kids.length === 1 ? [phi + turn * D60]
        : kids.length === 2 ? [phi + turn * D60, phi - turn * D60]
        : [phi + turn * D60 * 0.9, phi - turn * D60 * 0.9, phi + turn * rad(160), phi];
    if (!cross && kids.length === 3 && phi !== null) dirs = [phi, phi + D90, phi - D90];
    kids.forEach((m, k) => {
      if (pos[m]) return;
      let d = dirs[k % dirs.length], t = -Math.sign(Math.sin(d - (phi ?? d - turn))) || -turn;
      const b = at(n, m);
      // cis/trans marks around a double bond: equal marks keep the zigzag, different ones fold it.
      if (from !== null && from !== undefined && at(from, n)?.o === 2 && b.d && k === 0) {
        const before = bonds.find(q => q.d && q !== b && (q.b === from || q.a === from));
        if (before && before.d !== b.d) { d = phi - turn * D60; t = turn; }
      }
      pos[m] = [pos[n][0] + Math.cos(d), pos[n][1] + Math.sin(d)];
      if (atoms[m].ring && systemAt(m)) {
        const xy = pos[m];
        const all = setSystem(m, xy, d + Math.PI);
        for (const q of all) if (q !== m) grow(q, null, null, 1);
        grow(m, n, d, t);
      } else
        grow(m, n, d, t);
    });
  };
  // Start from a ring when there is one, otherwise from one end of the longest chain.
  let shift = 0;
  for (let s = 0; s < N; s++) {
    if (pos[s]) continue;
    const part = [s];
    for (const n of part) for (const m of atoms[n].nb) if (!part.includes(m)) part.push(m);
    const inRing = part.filter(n => atoms[n].ring);
    let root;
    if (inRing.length) {
      const big = placed.filter(q => part.some(n => q.p[n])).sort((a, b) =>
        Object.keys(b.p).length - Object.keys(a.p).length)[0];
      root = Number(Object.keys(big.p)[0]);
      const all = setSystem(root, [shift, 0], null);
      for (const n of all) grow(n, null, null, 1);
    } else {
      const far = n => {
        const d = { [n]: 0 }, q = [n];
        let end = n;
        while (q.length) {
          const c = q.shift();
          if (atoms[c].e !== 'H' && d[c] >= d[end]) end = c;
          for (const m of atoms[c].nb) if (d[m] === undefined) { d[m] = d[c] + 1; q.push(m); }
        }
        return end;
      };
      const heavy = part.filter(n => atoms[n].e !== 'H');
      root = heavy.length > 2 ? Math.min(far(far(heavy[0])), far(heavy[0])) : heavy[0] ?? s;
      if (heavy.length > 2 && heavy.length < 6) {
        const hub = heavy.find(n =>
          atoms[n].nb.filter(m => heavy.includes(m)).length >= 3 && atoms[n].nb.length >= heavy.length - 1);
        if (hub !== undefined && !cross) root = hub;
      }
      pos[root] = [shift, 0];
      grow(root, null, null, 1);
    }
    shift = Math.max(...part.map(n => pos[n][0])) + 2.2;
    const lo = Math.min(...part.map(n => pos[n][0])),
      base = s === 0 ? 0
        : Math.max(...range(N).filter(n => pos[n] && !part.includes(n)).map(n => pos[n][0])) + 1.8 - lo;
    if (base) part.forEach(n => { pos[n][0] += base; });
  }
  // Fold or swing branches when atoms land on each other or bonds cross.
  const near = () => {
    let c = 0;
    for (let i = 0; i < N; i++)
      for (let j = i + 1; j < N; j++) {
        const d = (pos[i][0] - pos[j][0]) ** 2 + (pos[i][1] - pos[j][1]) ** 2;
        if (d < 0.78 && !atoms[i].nb.includes(j)) c += 1 / (d + 0.05);
      }
    for (let i = 0; i < bonds.length; i++)
      for (let j = i + 1; j < bonds.length; j++) {
        const p = bonds[i], q = bonds[j];
        if (p.a !== q.a && p.a !== q.b && p.b !== q.a && p.b !== q.b
            && crosses(pos[p.a], pos[p.b], pos[q.a], pos[q.b]))
          c += 6;
      }
    return c;
  };
  let cost = near();
  for (let pass = 0; pass < 3 && cost > 0; pass++)
    for (const b of bonds) {
      if (cost === 0) break;
      if (rings.some(r => r.includes(b.a) && r.includes(b.b))) continue;
      const side = [b.b], seen = new Set([b.a, b.b]);
      for (const n of side) for (const m of atoms[n].nb) if (!seen.has(m)) { seen.add(m); side.push(m); }
      const A = pos[b.a], u = [pos[b.b][0] - A[0], pos[b.b][1] - A[1]], keep = side.map(n => pos[n]);
      let best = keep;
      for (const move of [null, 60, -60, 30, -30]) {
        side.forEach((n, k) => {
          const v = [keep[k][0] - A[0], keep[k][1] - A[1]];
          if (move === null) {
            const t = 2 * (v[0] * u[0] + v[1] * u[1]) / (u[0] ** 2 + u[1] ** 2);
            pos[n] = [A[0] + t * u[0] - v[0], A[1] + t * u[1] - v[1]];
          } else {
            const w = turnBy(v, rad(move));
            pos[n] = [A[0] + w[0], A[1] + w[1]];
          }
        });
        const now = near() + (move ? Math.abs(move) / 100 : 0);
        if (now < cost - 1e-9) { cost = now; best = side.map(n => pos[n]); }
      }
      side.forEach((n, k) => { pos[n] = best[k]; });
    }
  // Lay the long side flat, in 30° turns so ring bonds stay upright.
  if (!cross && N > 3) {
    let best = null;
    for (let k = 0; k < 12; k++) {
      const q = pos.map(z => turnBy(z, k * Math.PI / 6)),
        w = Math.max(...q.map(z => z[0])) - Math.min(...q.map(z => z[0])),
        h = Math.max(...q.map(z => z[1])) - Math.min(...q.map(z => z[1])),
        c = h * 1.25 - w * 0.25 + (k > 6 ? 12 - k : k) * 0.012;
      if (!best || c < best.c - 1e-6) best = { c, q };
    }
    best.q.forEach((z, n) => { pos[n] = z; });
  }
  atoms.forEach((a, n) => { a.x = pos[n][0]; a.y = pos[n][1]; });
  return mol;
}
export const isMolecule = m => Boolean(m) && isNum(m.atoms?.[0]?.x);
