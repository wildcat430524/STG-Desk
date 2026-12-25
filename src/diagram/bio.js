/** Life-science kinds: sequences are translated, crosses and pedigrees are inferred, energy follows the 10 % rule. */
import { C, P, TONES, atMost, facts, fmt, isNum, isObj, list, measureTextWidth, num, of, opt, range, str, strip, sum, toneAt, tr } from './core.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const first = d => (Array.isArray(d) ? d[0] : isObj(d) ? Object.values(d)[0] : d);

/* ------------------------------------------------------------ molecules of life */
const CODON = (() => {
  const b = 'UCAG', aa = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG', m = {};
  let i = 0;
  for (const x of b) for (const y of b) for (const z of b) m[x + y + z] = aa[i++];
  return m;
})();
const AMINO = {
  A: ['Ala', '丙'], R: ['Arg', '精'], N: ['Asn', '天冬酰胺'], D: ['Asp', '天冬'], C: ['Cys', '半胱'], Q: ['Gln', '谷氨酰胺'],
  E: ['Glu', '谷'], G: ['Gly', '甘'], H: ['His', '组'], I: ['Ile', '异亮'], L: ['Leu', '亮'], K: ['Lys', '赖'],
  M: ['Met', '甲硫'], F: ['Phe', '苯丙'], P: ['Pro', '脯'], S: ['Ser', '丝'], T: ['Thr', '苏'], W: ['Trp', '色'],
  Y: ['Tyr', '酪'], V: ['Val', '缬'], '*': ['Stop', '终止']
};
const BASE_TONE = { A: 'info', T: 'accent', U: 'accent', G: 'teal', C: 'warn' };
def('dna rna gene transcription translation centraldogma 基因 转录 翻译 碱基 碱基配对 中心法则', (d, o, S) => {
  const s = of(d, o),
    raw = str(isObj(d) ? opt(d, 'coding', 'sequence', 'seq', 'dna', 'template') : first(d), 400)
      .toUpperCase()
      .replace(/[^ACGTU]/g, '');
  if (raw.length < 3 || raw.length > 36) return false;
  const template = /template|模板/i.test(`${str(opt(s, 'mode', 'strand') ?? '')}`) || (isObj(d) && d.template),
    flip = { A: 'T', T: 'A', U: 'A', G: 'C', C: 'G' }, top = [...raw.replace(/U/g, 'T')],
    coding = template ? top.map(c => flip[c]) : top, temp = coding.map(c => flip[c]),
    mrna = coding.map(c => (c === 'T' ? 'U' : c)), W = 23, n = coding.length,
    row = (seq, y, name) => {
      S.text(-14, y, name, { a: 'r', z: 12.5, b: 600 });
      strip(S, 0, y, seq.map(c => [c, TONES[BASE_TONE[c]]]), { w: W });
    };
  row(coding, 0, tr('编码链 5′', 'Coding 5′'));
  S.path(
    coding.map((c, i) => {
      const x = i * W + W / 2, k = c === 'G' || c === 'C' ? [-3.5, 0, 3.5] : [-2.2, 2.2];
      return k.map(q => `M${P(x + q, 14)}v7`).join('');
    })
      .join(''),
    { s: C.ink3, w: 1.2 }
  );
  row(temp, 35, tr('模板链 3′', 'Template 3′'));
  S.line([[n * W / 2, 52], [n * W / 2, 72]], { s: C.ink2, w: 1.8, e: 8 });
  S.text(n * W / 2 + 10, 61, tr('转录', 'transcription'), { a: 'l', z: 12, f: C.ink2 });
  row(mrna, 90, 'mRNA 5′');
  const words = range(Math.floor(n / 3), i => mrna.slice(i * 3, i * 3 + 3).join('')),
    start = Math.max(0, words.indexOf('AUG')), stop = words.findIndex((w, i) => i >= start && CODON[w] === '*'),
    out = [];
  S.line([[n * W / 2, 112], [n * W / 2, 130]], { s: C.ink2, w: 1.8, e: 8 });
  S.text(n * W / 2 + 10, 120, tr('翻译', 'translation'), { a: 'l', z: 12, f: C.ink2 });
  words.forEach((w, i) => {
    const x = i * 3 * W, a = CODON[w], on = i >= start && (stop < 0 || i <= stop),
      t = a === '*' ? TONES.danger : on ? TONES.violet : TONES.muted;
    S.path(`M${P(x + 3, 106)}v4H${P(x + 3 * W - 3)}v-4`, { s: on ? t.line : C.rule2, w: 1.3 });
    S.rect(x + 3, 137, 3 * W - 6, 30, { f: t.soft, s: t.line, w: 1.4, r: 15 });
    S.text(x + 1.5 * W, 152, AMINO[a][0], { b: 700, f: t.text, z: 13 });
    if (tr('中', 'e') === '中')
      S.text(x + 1.5 * W, 177, a === '*' ? '终止' : `${AMINO[a][1]}氨酸`.replace('酰胺氨酸', '酰胺'), { z: 11, f: C.ink2 });
    if (on && a !== '*') out.push(AMINO[a][0]);
  });
  facts(S, [
    [tr('配对', 'Pairing'), 'A–T(U)　G–C'], [tr('多肽', 'Peptide'), out.join('–')],
    stop > 0 && [tr('到', 'Stops at'), tr('终止密码子停止', 'the stop codon')]
  ]);
  return true;
});
def('pedigree familytree inheritance 系谱图 家系图 遗传系谱', (d, _o, S) => {
  // [["I-1:m","I-2:f*"],["II-1:m*",…]] or [{father,mother,kids}] style couples: [["父 m","母 f*",["子 m*","女 f"]]]
  const src = isObj(d) ? opt(d, 'families', 'couples') || Object.values(d)[0] : d,
    read = q => {
      const t = isObj(q) ? `${str(q)} ${q.sex || ''}${q.affected ? '*' : ''}${q.carrier ? '~' : ''}` : str(q);
      return {
        male: !/(?:^|[\s:：_-])f\b|女|母|♀|姐|妹|妻|girl|female|mother|daughter/i.test(t), hit: /\*|患|病|affected/.test(t),
        half: /~|携带|carrier/.test(t),
        name: t.replace(/[*~]|\s*[:：_]?\s*\b(?:m|f|male|female)\b|[♀♂]|[（(].*?[)）]/gi, '').trim()
      };
    },
    fams = (Array.isArray(src?.[0]) ? src : [src]).filter(Array.isArray).filter(atMost(6));
  if (!fams.length) return false;
  const people = new Map(), R = 15, GX = 58, GY = 88;
  let auto = 0;
  const get = (q, gen) => {
    const p = read(q), key = p.name || `#${auto++}`;
    if (!people.has(key))
      people.set(key, { ...p, key, gen });
    else {
      const old = people.get(key);
      old.hit ||= p.hit;
      old.half ||= p.half;
    }
    return people.get(key);
  };
  const unions = fams.map(f => {
    const kids = f.find(Array.isArray) || f.slice(2), par = f.filter(q => !Array.isArray(q)).slice(0, 2);
    const a = get(par[0], 0), b = par[1] !== undefined ? get(par[1], a.gen) : null;
    if (b) { const g = Math.max(a.gen, b.gen); a.gen = b.gen = g; }
    const u = {
      a, b,
      kids: kids.map(k => {
        const q = get(k, a.gen + 1);
        q.gen = Math.max(q.gen, a.gen + 1);
        q.from = true;
        return q;
      })
    };
    return u;
  });
  for (let t = 0; t < 4; t++)
    for (const u of unions) {
      if (u.b) u.a.gen = u.b.gen = Math.max(u.a.gen, u.b.gen);
      u.kids.forEach(k => { k.gen = u.a.gen + 1; });
    }
  const mates = p => unions.filter(u => u.a === p || u.b === p);
  let next = 0;
  const done = new Set(),
    placeUnion = u => {
      if (done.has(u)) return;
      done.add(u);
      const xs = [];
      for (const k of u.kids) {
        const m = mates(k)[0];
        if (m && !done.has(m)) { placeUnion(m); } else if (k.x === undefined) k.x = next++ * GX;
        xs.push(k.x);
      }
      const mid = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : next++ * GX;
      if (u.b) {
        const free = [u.a, u.b].filter(p => p.x === undefined);
        if (free.length === 2) {
          u.a.x = mid - GX / 2;
          u.b.x = mid + GX / 2;
          const gap = Math.max(
            ...[...people.values()].filter(p => p !== u.a && p !== u.b && p.gen === u.a.gen && p.x !== undefined)
              .map(p => p.x),
            -Infinity
          );
          if (gap > u.a.x - GX) { const dx = gap + GX - u.a.x; u.a.x += dx; u.b.x += dx; }
          next = Math.max(next, Math.ceil(u.b.x / GX) + 1);
        } else if (free.length === 1) {
          const p = free[0], q = p === u.a ? u.b : u.a;
          p.x = q.x + GX;
          next = Math.max(next, p.x / GX + 1);
        }
      } else if (u.a.x === undefined) u.a.x = mid;
    };
  const roots = unions.filter(u => !u.a.from && !(u.b && u.b.from));
  (roots.length ? roots : unions).forEach(placeUnion);
  unions.forEach(placeUnion);
  for (const p of people.values()) p.y = p.gen * GY;
  for (const u of unions) {
    const mx = u.b ? (u.a.x + u.b.x) / 2 : u.a.x;
    if (u.b) S.line([[Math.min(u.a.x, u.b.x) + R, u.a.y], [Math.max(u.a.x, u.b.x) - R, u.a.y]], { s: C.ink2, w: 1.6 });
    if (!u.kids.length) continue;
    const y1 = u.a.y + (u.b ? 0 : R), y2 = u.kids[0].y - 32, xs = u.kids.map(k => k.x);
    S.path(
      `M${P(mx, y1)}V${P(y2)}M${P(Math.min(...xs, mx), y2)}H${P(Math.max(...xs, mx))}${u.kids.map(k => `M${P(k.x, y2)}V${P(k.y - R)}`).join('')}`,
      { s: C.ink2, w: 1.6 }
    );
  }
  const rows = [...new Set([...people.values()].map(p => p.gen))].sort();
  for (const p of people.values()) {
    const t = p.hit ? TONES.accent : TONES.neutral,
      q = { f: p.hit ? TONES.accent.line : C.sheet, s: p.hit ? TONES.accent.line : C.ink2, w: 1.8 };
    if (p.male) S.rect(p.x - R, p.y - R, 2 * R, 2 * R, q); else S.circle(p.x, p.y, R, q);
    if (p.half && !p.hit)
      S.path(
        p.male ? `M${P(p.x, p.y - R)}h${R}v${2 * R}h${-R}Z` : `M${P(p.x, p.y - R)}A${R} ${R} 0 0 1 ${P(p.x, p.y + R)}Z`,
        { f: TONES.accent.line }
      );
    if (!/^#/.test(p.key))
      S.text(p.x, p.y + R + 11, p.name, { z: 12, b: p.hit ? 700 : 400, f: t === TONES.accent ? t.text : C.ink, h: 1 });
  }
  const x0 = Math.min(...[...people.values()].map(p => p.x)) - 46;
  rows.forEach(g => S.text(x0, g * GY, ['I', 'II', 'III', 'IV', 'V'][g] || g + 1, { b: 700, f: C.ink2 }));
  const box = S.box, cx = (box[0] + box[2]) / 2;
  const y = box[3] + 22, items = [[tr('男', 'male'), 0, 0], [tr('女', 'female'), 1, 0], [tr('患者', 'affected'), 0, 1]],
    w = items.map(q => measureTextWidth(q[0], 12) + 40), W = sum(w);
  let x = cx - W / 2;
  items.forEach(([n, c, h], i) => {
    const q = { f: h ? TONES.accent.line : C.sheet, s: h ? TONES.accent.line : C.ink2, w: 1.5 };
    if (c) S.circle(x + 7, y, 6.5, q); else S.rect(x + 1, y - 6, 12, 12, q);
    S.text(x + 19, y, n, { a: 'l', z: 12, f: C.ink2 });
    x += w[i];
  });
  // What the pattern rules out, read off the drawing itself.
  const full = unions.filter(u => u.b && u.kids.length),
    hint = full.some(u => !u.a.hit && !u.b.hit && u.kids.some(k => k.hit))
      ? tr(
          `双亲正常却有患病子女 → 隐性遗传${full.some(u => !u.a.hit && !u.b.hit && u.kids.some(k => k.hit && !k.male)) ? '；患病的是女儿且父亲正常 → 常染色体隐性' : ''}`,
          `unaffected parents, affected child → recessive${full.some(u => !u.a.hit && !u.b.hit && u.kids.some(k => k.hit && !k.male)) ? '; an affected daughter of an unaffected father → autosomal' : ''}`
        )
      : full.some(u => u.a.hit && u.b.hit && u.kids.some(k => !k.hit))
      ? tr('双亲患病却有正常子女 → 显性遗传', 'affected parents, unaffected child → dominant')
      : '';
  facts(S, [hint && [tr('判断', 'Reading'), hint]]);
  return true;
});
def('foodpyramid energypyramid trophic ecologicalpyramid 能量金字塔 食物金字塔 营养级 生态金字塔', (d, o, S) => {
  const s = of(d, o), src = isObj(d) ? opt(d, 'levels', 'items') || Object.keys(d) : d,
    own = isObj(d) && !d.levels && !d.items ? Object.values(d).map(num) : [],
    names = list(
      Array.isArray(src) && src.length > 3 && src.every((q, i) => (i % 2 ? isNum(num(q)) : !isNum(num(q))))
        ? src.filter((q, i) => (i % 2 ? own.push(num(q)) < 0 : true))
        : src === true ? [tr('草', 'grass'), tr('兔', 'rabbit'), tr('蛇', 'snake'), tr('鹰', 'hawk')]
        : src
    ).map(q => str(q)).filter(atMost(6)),
    rate = num(opt(s, 'rate', 'transfer', '传递率')) ?? 0.1, E = num(opt(s, 'energy', 'E', 'start')) || 10000,
    n = names.length;
  if (n < 2) return false;
  const role = [
      tr('生产者', 'producer'), tr('初级消费者', 'primary consumer'), tr('次级消费者', 'secondary consumer'),
      tr('三级消费者', 'tertiary consumer'), tr('四级消费者', 'quaternary consumer'), ''
    ],
    W = 330, h = 44;
  names.forEach((k, i) => {
    const y = (n - 1 - i) * h, w1 = W * (1 - i / (n + 0.4)), w2 = W * (1 - (i + 1) / (n + 0.4)) + 6,
      t = toneAt([2, 0, 3, 1, 4, 5][i]);
    S.poly([[-w1 / 2, y + h - 3], [-w2 / 2, y], [w2 / 2, y], [w1 / 2, y + h - 3]], {
      f: t.soft, s: t.line, w: 1.6, j: 1
    });
    S.text(0, y + h / 2, k, { b: 700, f: t.text, z: 14 });
    S.text(
      W / 2 + 18, y + h / 2 - 1,
      `${fmt(own.every(isNum) && own.length ? own[i] : E * rate ** i)} ${str(s.unit) || (own.length ? '' : 'kJ')}`.trim(),
      { a: 'l', b: 700, z: 13 }
    );
    S.text(-W / 2 - 14, y + h / 2 - 1, role[i], { a: 'r', z: 12, f: C.ink2 });
    if (i) {
      S.path(`M${P(W / 2 + 34, y + h + 6)}v-10`, { s: C.ink3, w: 1.3 });
      S.path(S.head([W / 2 + 34, y + h], [W / 2 + 34, y + h - 7], 6), { f: C.ink3 });
      S.text(
        W / 2 + 44, y + h - 2, `×${fmt((own.length && own.every(isNum) ? own[i] / own[i - 1] : rate) * 100, 1)}%`,
        { a: 'l', z: 11, f: C.ink2 }
      );
    }
  });
  facts(S, [[
    tr('每升一级', 'Each level up'),
    tr(
      `只剩约 ${fmt((own.length > 1 && own.every(isNum) ? (own.at(-1) / own[0]) ** (1 / (own.length - 1)) : rate) * 100, 0)}%，其余多半变成了热`,
      `keeps about ${fmt(rate * 100)}%; most of the rest is lost as heat`
    )
  ]]);
  return true;
});

/* --------------------------------------------------------- drawn structures */
/** One cell with chromosomes; `k` picks the moment. */
function phaseCell(S, x, y, k, t) {
  const R = 38, A = TONES.info, B = TONES.accent,
    chr = (cx, cy, T, a = 0, half = false) => {
      const c = Math.cos(a), q = Math.sin(a), L = 10,
        seg = (dx, dy, ex, ey) =>
          `M${P(cx + dx * c - dy * q, cy + dx * q + dy * c)}Q${P(cx, cy)} ${P(cx + ex * c - ey * q, cy + ex * q + ey * c)}`;
      S.path(half ? seg(-6, -L * 0.7, -6, L * 0.7) : seg(-5, -L, -5, L) + seg(5, -L, 5, L), { s: T.line, w: 3.6 });
    },
    ring = (cx, cy, rx, ry = rx) => S.ellipse(cx, cy, rx, ry, { f: t.soft, s: t.line, w: 1.7 }),
    nuc = (cx, cy, r) => S.circle(cx, cy, r, { f: C.sheet, s: C.ink3, w: 1.3, d: '3 3' }),
    spindle = (cx, cy, h, w) => {
      S.path(
        range(5, i => {
          const q = (i - 2) / 2 * w;
          return `M${P(cx, cy - h)}Q${P(cx + q * 1.3, cy)} ${P(cx, cy + h)}`;
        }).join(''),
        { s: C.ink3, w: 0.9 }
      );
      S.dot(cx, cy - h, { r: 2.6, f: C.ink2 });
      S.dot(cx, cy + h, { r: 2.6, f: C.ink2 });
    };
  if (k === 'inter') {
    ring(x, y, R);
    S.circle(x, y, 20, { f: C.sheet, s: C.ink2, w: 1.5 });
    S.path(`M${P(x - 12, y - 4)}q6 -9 12 0t11 2M${P(x - 9, y + 7)}q8 7 17 -1`, { s: A.line, w: 1.6 });
    S.path(`M${P(x - 7, y - 11)}q9 5 14 -1M${P(x - 14, y + 4)}q7 4 13 0`, { s: B.line, w: 1.6 });
  } else if (k === 'pro') {
    ring(x, y, R);
    nuc(x, y, 25);
    chr(x - 11, y - 8, A, 0.4);
    chr(x + 11, y - 7, B, -0.5);
    chr(x - 9, y + 11, B, -0.3);
    chr(x + 11, y + 10, A, 0.6);
  } else if (k === 'meta') {
    ring(x, y, R);
    spindle(x, y, 31, 26);
    [A, B, A, B].forEach((T, i) => chr(x - 21 + i * 14, y, T));
  } else if (k === 'ana') {
    S.ellipse(x, y, R - 2, R + 7, { f: t.soft, s: t.line, w: 1.7 });
    spindle(x, y, 37, 24);
    [A, B, A, B].forEach((T, i) => {
      const px = x - 18 + i * 12;
      S.path(`M${P(px - 5, y - 12)}q5 -10 10 0M${P(px - 5, y + 12)}q5 10 10 0`, { s: T.line, w: 3.2 });
    });
  } else if (k === 'telo') {
    [-1, 1].forEach(q => {
      S.circle(x, y + q * 23, 24, { f: t.soft, s: t.line, w: 1.7 });
      nuc(x, y + q * 23, 15);
      [A, B, A, B].forEach((T, i) => S.path(`M${P(x - 9 + i * 6, y + q * 23 - 5)}v10`, { s: T.line, w: 2.8 }));
    });
  }
}
def('mitosis celldivision cellcycle meiosis 有丝分裂 细胞分裂 减数分裂 细胞周期', (d, o, S, key) => {
  if (/meiosis|减数/i.test(`${key}${str(d)}`)) {
    const A = TONES.info, B = TONES.accent, cell = (x, y, r) => S.circle(x, y, r, { f: C.sheet, s: C.ink2, w: 1.7 }),
      rod = (x, y, T, h = 12, tip = null) => {
        S.path(`M${P(x, y - h)}V${P(y + h)}`, { s: T.line, w: 4 });
        if (tip) S.path(`M${P(x, y + h - 6)}V${P(y + h)}`, { s: tip.line, w: 4 });
      };
    cell(0, 0, 34);
    rod(-13, 0, A);
    rod(13, 0, B);
    S.text(0, 50, tr('2n，复制前', '2n, before copying'), { z: 12 });
    cell(112, 0, 38);
    rod(97, 0, A, 14);
    rod(104, 0, A, 14, B);
    rod(119, 0, B, 14, A);
    rod(126, 0, B, 14);
    S.text(112, 54, tr('复制、联会、交换', 'copy, pair, swap'), { z: 12 });
    S.line([[40, 0], [68, 0]], { s: C.ink2, w: 1.8, e: 8 });
    [-1, 1].forEach(q => {
      cell(226, q * 46, 28);
      const [T, U] = q < 0 ? [A, B] : [B, A];
      rod(222, q * 46, T, 12);
      rod(230, q * 46, T, 12, U);
      S.line([[153, q * 12], [194, q * 34]], { s: C.ink2, w: 1.6, e: 8 });
      [-1, 1].forEach(p => {
        const y = q * 46 + p * 23;
        cell(334, y, 20);
        rod(334, y, T, 9, p > 0 ? U : null);
        S.line([[256, q * 46 + p * 6], [311, y - p * 2]], { s: C.ink2, w: 1.5, e: 7 });
      });
    });
    S.text(190, -106, tr('第一次分裂', 'Division I'), { z: 13, b: 700, f: TONES.accent.text });
    S.text(190, 106, tr('同源染色体分开', 'homologues part'), { z: 11.5, f: C.ink2 });
    S.text(306, -106, tr('第二次分裂', 'Division II'), { z: 13, b: 700, f: TONES.info.text });
    S.text(312, 106, tr('姐妹染色单体分开', 'chromatids part'), { z: 11.5, f: C.ink2 });
    S.text(364, 0, tr('4 个 n', '4 × n'), { a: 'l', b: 700 });
    facts(S, [[
      tr('复制一次、分裂两次', 'One copy, two divisions'), tr('染色体数减半，四个子细胞互不相同', 'half the chromosomes; four different cells')
    ]]);
    return true;
  }
  const P5 = [
      ['inter', '间期', 'Interphase', 'DNA 复制', 'DNA is copied'],
      ['pro', '前期', 'Prophase', '染色体出现，核膜消失', 'chromosomes appear'],
      ['meta', '中期', 'Metaphase', '排在赤道板上', 'lined up in the middle'],
      ['ana', '后期', 'Anaphase', '姐妹染色单体分开', 'chromatids part'],
      ['telo', '末期', 'Telophase', '形成两个子细胞', 'two daughter cells']
    ],
    want = list(isObj(d) ? d.phases || [] : d === true ? [] : d).map(q => str(q).toLowerCase()),
    pick = P5.filter(p =>
      !want.length || want.some(w => w.includes(p[1]) || p[2].toLowerCase().startsWith(w.slice(0, 4)))),
    show = pick.length ? pick : P5, G = 128;
  show.forEach(([k, zh, en, a, b], i) => {
    phaseCell(S, i * G, 0, k, TONES.teal);
    S.text(i * G, 66, tr(zh, en), { b: 700, z: 14 });
    S.text(i * G, 84, tr(a, b), { z: 11.5, f: C.ink2 });
    if (i) S.line([[(i - 1) * G + 46, 0], [i * G - 46, 0]], { s: C.ink3, w: 1.6, e: 8 });
  });
  facts(S, [[
    tr('结果', 'Result'), tr('复制一次、分裂一次，两个子细胞与母细胞相同', 'one copy, one division: two cells identical to the parent')
  ]]);
  return true;
});
def(
  'growthcurve logisticgrowth exponentialgrowth population populationgrowth logistic 种群增长 种群数量 J型 S型 逻辑斯谛',
  (d, o, S) => {
    const s = of(d, o), K = num(opt(s, 'K', 'capacity', '环境容纳量')) || 1000, N0 = num(opt(s, 'N0', 'start')) || K / 50,
      r = num(opt(s, 'r', 'rate')) || 0.5, T = num(opt(s, 't', 'time')) || Math.log((K / N0 - 1) * 60) / r, W = 380,
      H = 220, X = t => t / T * W, Y = n => H - n / (K * 1.35) * H;
    S.line([[0, H], [W + 16, H]], { s: C.ink2, e: 8 });
    S.line([[0, H], [0, -14]], { s: C.ink2, e: 8 });
    S.text(W + 22, H, tr('时间', 'time'), { a: 'l', z: 12, f: C.ink2 });
    S.text(0, -24, tr('个体数', 'population'), { z: 12, f: C.ink2 });
    S.path(`M0 ${P(Y(K))}H${W}`, { s: TONES.teal.line, w: 1.6, d: '6 4' });
    S.text(W + 6, Y(K), `K = ${fmt(K)}`, { a: 'l', b: 700, f: TONES.teal.text });
    const tJ = Math.log(K * 1.3 / N0) / r,
      J = range(61, i => { const t = tJ * i / 60; return [X(t), Y(N0 * Math.exp(r * t))]; }),
      L = range(121, i => { const t = T * i / 120; return [X(t), Y(K / (1 + (K / N0 - 1) * Math.exp(-r * t)))]; });
    S.line(J, { s: TONES.accent.line, w: 2.6 });
    S.line(L, { s: TONES.info.line, w: 2.6 });
    const th = Math.log(K / N0 - 1) / r;
    S.dot(X(th), Y(K / 2), { f: TONES.info.line });
    S.label(X(th), Y(K / 2), tr('K/2：增长最快', 'K/2: fastest growth'), { p: 'e', b: 600, f: TONES.info.text });
    S.text(J.at(-1)[0] - 8, J.at(-1)[1] + 8, tr('J 型', 'J-shaped'), { a: 'r', b: 700, f: TONES.accent.text, h: 1 });
    S.label(...L[96], tr('S 型', 'S-shaped'), { b: 700, f: TONES.info.text, p: 'se' });
    facts(S, [
      [tr('J 型', 'J-shaped'), tr('资源无限', 'unlimited resources')],
      [tr('S 型', 'S-shaped'), tr('越接近 K，增长越慢', 'slows as it nears K')], ['r', fmt(r)],
      K > 2 * N0
        && [
          tr('长到 K/2 要', 'Reaches K/2 at'),
          `t = ln(${fmt((K - N0) / N0, 1)}) ÷ ${fmt(r)} = ${fmt(Math.log((K - N0) / N0) / r, 1)}`
        ]
    ]);
    return true;
  }
);
def('enzyme enzymeactivity 酶 酶活性 酶促反应', (d, o, S) => {
  const s = of(d, o), T = num(opt(s, 'T', 'temperature', 'temp', 'optimum', 'optimal', 'best', '最适温度')) ?? 37,
    pH = num(opt(s, 'pH', 'ph')) ?? 7, W = 190, H = 140,
    panel = (x0, f, a, b, best, name, unit, t) => {
      S.line([[x0, H], [x0 + W, H]], { s: C.ink2, e: 7 });
      S.line([[x0, H], [x0, -8]], { s: C.ink2, e: 7 });
      S.line(
        range(81, i => { const v = a + (b - a) * i / 80; return [x0 + (W - 16) * i / 80, H - f(v) * (H - 14)]; }),
        { s: t.line, w: 2.5 }
      );
      const x = x0 + (best - a) / (b - a) * (W - 16);
      S.path(`M${P(x, H)}V14`, { s: C.ink3, w: 1.2, d: '4 3' });
      S.dot(x, 14, { f: t.line });
      S.text(x, H + 14, `${fmt(best)}${unit}`, { b: 700, f: t.text });
      S.text(x0 + W / 2, H + 34, name, { z: 12.5, b: 600 });
      S.text(x0 + 2, -18, tr('活性', 'activity'), { z: 11.5, f: C.ink2 });
    };
  panel(
    0, v => (v <= T ? 2 ** ((v - T) / 11) : Math.max(0, 1 - ((v - T) / 17) ** 1.6)), 0, Math.max(T + 25, 60), T,
    tr('温度', 'temperature'), '°C', TONES.accent
  );
  panel(W + 56, v => Math.exp(-((v - pH) ** 2) / 1.9), 0, 14, pH, 'pH', '', TONES.info);
  facts(S, [
    [tr('低温', 'Cold'), tr('只是变慢，升温能恢复', 'only slower; it recovers')],
    [tr('高温、过酸过碱', 'Heat, extreme pH'), tr('结构被破坏，不能恢复', 'the shape is lost for good')]
  ]);
  return true;
});
