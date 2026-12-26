/** Language kinds: words, sentences, sounds, arguments and stories. */
import { C, P, TONES, atMost, clamp, facts, isNum, isObj, list, measureTextWidth, node, nodeSize, num, of, opt, pairs, range, str, sure, toneAt, tr } from './core.js';
import { flow, tidyTree, walk } from './layout.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const W13 = (s, z = 13, b = 1) => measureTextWidth(String(s), z) * b;
/** Break items with a width into centred rows no wider than `max`. */
const rowsOf = (items, max, gap) => {
  const rows = [[]];
  let w = 0;
  for (const it of items) {
    if (rows.at(-1).length && w + gap + it.w > max) { rows.push([]); w = 0; }
    w += (rows.at(-1).length ? gap : 0) + it.w;
    rows.at(-1).push(it);
  }
  return rows;
};

def('gloss interlinear wordbyword 逐词 逐词对照 注音 逐字翻译', (d, o, S) => {
  const src = isObj(d) ? Object.entries(d).map(([k, v]) => [k, ...[].concat(v)])
      : (Array.isArray(d) ? d : list(d)).map(e => (Array.isArray(e) ? e : str(e).split(/\s*[|/=:：]\s*/))),
    items = src.filter(e => str(e[0]))
      .filter(atMost(60))
      .map(e => {
        const t = e.slice(0, 4).map(v => str(v, 40));
        return { t, w: Math.max(W13(t[0], 18, 1.03), ...t.slice(1).map(v => W13(v, 12.5))) + 8 };
      });
  if (!items.length) return false;
  const deep = Math.max(...items.map(i => i.t.length)), rows = rowsOf(items, 500, 14), h = 26 + (deep - 1) * 18 + 20;
  rows.forEach((r, k) => {
    let x = 0;
    const y = k * h;
    for (const it of r) {
      const cx = x + it.w / 2;
      it.t.forEach((v, i) => S.text(
        cx, y + (i ? 24 + (i - 1) * 18 : 0), v,
        i ? { z: 12.5, f: i === 1 && deep > 2 ? TONES.info.text : C.ink2 } : { z: 18, b: 600 }
      ));
      if (deep > 1) S.path(`M${P(x + 2, y + 12)}h${P(it.w - 4)}`, { s: C.rule2, w: 1 });
      x += it.w + 14;
    }
  });
  return true;
});
def('dependency dependencytree arcs grammararcs 依存 依存句法 句法关系', (d, o, S) => {
  const s = of(d, o), text = isObj(d) ? opt(d, 'sentence', 'text', 'words', 'tokens') : d,
    words = (Array.isArray(text) ? text
      : /\s/.test(String(text ?? '').trim()) ? String(text).trim().split(/\s+/)
      : [...String(text ?? '')]).map(w => str(w))
      .filter(atMost(20)),
    at = r => (isNum(r) ? r : words.indexOf(str(r))),
    arcs = list(opt(s, 'arcs', 'relations', 'edges', 'links', '关系') ?? [])
      .map(a => (Array.isArray(a) ? a : isObj(a) ? [opt(a, 'from', 'head'), opt(a, 'to', 'dep'), str(a)] : []))
      .map(([h, k, l]) => [at(h), at(k), str(l)])
      .filter(sure(([h, k]) => words[k] !== undefined && h !== k));
  if (words.length < 2 || !arcs.length) return false;
  let x = 0;
  const X = words.map(w => {
    const [t] = w.split('/'), p = Math.max(W13(t, 16, 1.03), W13(w.split('/')[1] || '', 11.5)) + 26, c = x + p / 2;
    x += p;
    return c;
  });
  const level = {};
  [...arcs].filter(a => words[a[0]])
    .sort((a, b) => Math.abs(a[0] - a[1]) - Math.abs(b[0] - b[1]))
    .forEach(([h, k, l], i) => {
      const lo = Math.min(h, k), hi = Math.max(h, k);
      let lv = 1;
      while (Object.values(level).some(q => q.lv === lv && Math.max(q.lo, lo) < Math.min(q.hi, hi))) lv++;
      level[i] = { lo, hi, lv };
      const y = -20 - lv * 27, dir = Math.sign(X[k] - X[h]), r = 9, a = X[h] + dir * 5, b = X[k] - dir * 3,
        t = toneAt(i);
      S.path(
        `M${P(a, -14)}V${P(y + r)}Q${P(a, y, a + dir * r, y)}H${P(b - dir * r)}Q${P(b, y, b, y + r)}V-20`,
        { s: t.line, w: 1.7 }, [Math.min(a, b), y, Math.max(a, b), -14]
      );
      S.path(S.head([b, -26], [b, -13], 8), { f: t.line });
      if (l) S.chip((a + b) / 2, y, l, { z: 11.5, t });
    });
  words.forEach((w, i) => {
    const [t, p] = w.split('/');
    S.text(X[i], 0, t, { z: 16, b: 600 });
    if (p) S.text(X[i], 19, p, { z: 11.5, f: C.ink2 });
  });
  const root = arcs.find(a => !words[a[0]]);
  if (root) {
    S.line(
      [[X[root[1]], -20 - 27 * (1 + Math.max(0, ...Object.values(level).map(q => q.lv)))], [X[root[1]], -13]],
      { s: C.ink2, w: 1.7, e: 8 }
    );
  }
  return true;
});
const ROLE = /^(主语?|谓语?|宾语?|定语?|状语?|补语?|表语|同位语|从句|主句|介词|连词|动词|名词|形容词|副词|冠词|代词|助词|subject|verb|predicate|object|adverb\w*|adjective|complement|attribute|modifier|clause|prep\w*|noun|det\w*|conj\w*|[SVOC]|I?O|topic|comment)$/i;
def('sentence sentenceparts syntaxparts clause 句子成分 句子结构 句子 语法分析', (d, o, S) => {
  const pr = pairs(isObj(d) && d.parts ? d.parts : d).map(p => [
    str(p[0], 60), str(p[1] ?? '', 40), str(p[2] ?? '', 60)
  ]).filter(p => p[0]);
  if (pr.length < 2) return false;
  const flip = pr.every(p => ROLE.test(p[0]) && !ROLE.test(p[1])), roles = [],
    items = pr.filter(atMost(20)).map(p => {
      const [t, r, n] = flip ? [p[1], p[0], p[2]] : p;
      if (r && !roles.includes(r)) roles.push(r);
      return { t, r, n, w: Math.max(W13(t, 16, 1.03), W13(r, 12, 1.03), W13(n, 11.5)) + 14 };
    });
  rowsOf(items, 500, 8).forEach((row, k) => {
    let x = 0;
    const y = k * (items.some(i => i.n) ? 78 : 62);
    for (const it of row) {
      const t = it.r ? toneAt(roles.indexOf(it.r)) : TONES.neutral, cx = x + it.w / 2;
      S.rect(x, y - 15, it.w, 30, { f: t.soft, r: 5 });
      S.text(cx, y, it.t, { z: 16, b: 600 });
      S.path(`M${P(x + 2, y + 16)}h${P(it.w - 4)}`, { s: t.line, w: 2.4 });
      if (it.r) S.text(cx, y + 28, it.r, { z: 12, b: 700, f: t.text });
      if (it.n) S.text(cx, y + 44, it.n, { z: 11.5, f: C.ink2 });
      x += it.w + 8;
    }
  });
  return true;
});
def(
  'morph morpheme morphemes morphology wordparts wordformation etymology affix 构词 词根 词缀 词根词缀 单词拆分',
  (d, o, S) => {
    const s = of(d, o),
      src = isObj(d) ? d.parts || Object.entries(d).filter(([k]) => !/^(word|meaning|whole)$/i.test(k))
        : typeof d === 'string' ? d.split(/\s*[-+·|]\s*/)
        : d,
      items = (src || []).map(e => (Array.isArray(e) ? e : [e]))
        .map(e => ({ t: str(e[0]).replace(/^-|-$/g, ''), n: str(e[1] ?? '', 40), k: str(e[2] ?? '', 20) }))
        .filter(e => e.t)
        .filter(atMost(10));
    if (items.length < 2) return false;
    items.forEach(e => { e.w = Math.max(W13(e.t, 19, 1.03) + 26, W13(e.n, 12.5) + 16, 54); });
    let x = 0;
    const mids = [];
    items.forEach((e, i) => {
      const t = toneAt(i), cx = x + e.w / 2;
      mids.push(cx);
      S.rect(x, -19, e.w, 38, { f: t.soft, s: t.line, w: 1.6, r: 7 });
      S.text(cx, 0, e.t, { z: 19, b: 700, f: t.text });
      if (e.n) S.text(cx, 34, e.n, { z: 12.5 });
      if (e.k) S.text(cx, 51, e.k, { z: 11.5, f: C.ink2 });
      if (i + 1 < items.length) S.text(x + e.w + 9, 0, '+', { z: 16, f: C.ink2 });
      x += e.w + 18;
    });
    x -= 18;
    const y = items.some(e => e.k) ? 70 : items.some(e => e.n) ? 54 : 34;
    S.path(`M4 ${y}v7H${P(x - 4)}v-7M${P(x / 2, y + 7)}v9`, { s: C.ink3, w: 1.4 }, [0, y, x, y + 16]);
    const whole = str(opt(s, 'word', 'whole') ?? '') || items.map(e => e.t).join(''),
      m = str(opt(s, 'meaning', 'means') ?? '');
    S.text(x / 2, y + 32, whole, { z: 19, b: 700 });
    if (m) S.text(x / 2, y + 53, m, { z: 13, f: C.ink2 });
    return true;
  }
);
/** kind: point, bar, link (event reaching a reference point), habit; positions −1 … 1 with now = 0. */
const TENSES = {
  simplepast: ['一般过去时', 'Simple past', 'point', -0.55, null, 'did'],
  pastprogressive: ['过去进行时', 'Past progressive', 'bar', [-0.72, -0.38], -0.55, 'was / were doing'],
  pastperfect: ['过去完成时', 'Past perfect', 'link', -0.75, -0.38, 'had done'],
  pastperfectprogressive: ['过去完成进行时', 'Past perfect progressive', 'bar', [-0.85, -0.38], -0.38, 'had been doing'],
  simplepresent: ['一般现在时', 'Simple present', 'habit', 0, null, 'do / does'],
  presentprogressive: ['现在进行时', 'Present progressive', 'bar', [-0.17, 0.17], null, 'am / is / are doing'],
  presentperfect: ['现在完成时', 'Present perfect', 'link', -0.55, 0, 'have / has done'],
  presentperfectprogressive: ['现在完成进行时', 'Present perfect progressive', 'bar', [-0.6, 0], 0, 'have / has been doing'],
  simplefuture: ['一般将来时', 'Simple future', 'point', 0.55, null, 'will do'],
  futureprogressive: ['将来进行时', 'Future progressive', 'bar', [0.38, 0.72], 0.55, 'will be doing'],
  futureperfect: ['将来完成时', 'Future perfect', 'link', 0.35, 0.72, 'will have done'],
  futureperfectprogressive: ['将来完成进行时', 'Future perfect progressive', 'bar', [0.1, 0.72], 0.72, 'will have been doing']
};
def('tense tenses verbtense 时态 英语时态', (d, o, S) => {
  if (Array.isArray(d) && d.length > 12) return false;
  const norm = q => str(q).toLowerCase().replace(/continuous/g, 'progressive').replace(/[\s_-]+/g, ''),
    find = q => {
      const k = norm(q);
      return TENSES[k] || TENSES[k.replace(/^(past|present|future)simple$/, 'simple$1')] || TENSES[`simple${k}`]
        || Object.values(TENSES).find(t => t[0] === str(q) || t[0].replace('时', '') === str(q));
    },
    src = isObj(d) ? (d.name ? [[d.name, d.example]] : Object.entries(d))
      : d === true || /all|全部/.test(str(d)) ? Object.keys(TENSES).map(k => [k])
      : (Array.isArray(d) ? d : list(typeof d === 'string' ? d.replace(/\s+(?=\w)/g, '_') : d)).map(
          e => (Array.isArray(e) ? e : [e])
        ),
    rows = src.map(([k, e]) => [find(k), str(e ?? '', 80)]).filter(r => r[0]).filter(atMost(12));
  if (!rows.length) return false;
  if (rows.length === 1 && !rows[0][1]) rows[0][1] = str(opt(o, 'example', 'sentence') ?? '', 80);
  const L = 176, H = rows.some(r => r[1]) ? 74 : 52, X = p => p * L;
  rows.forEach(([t, ex], i) => {
    const y = i * H, c = toneAt(t[2] === 'bar' ? 0 : t[2] === 'link' ? 1 : t[2] === 'habit' ? 2 : 3);
    S.line([[-L, y], [L + 6, y]], { s: C.ink3, w: 1.4, e: 7 });
    S.path(`M0 ${y - 9}v18`, { s: C.head, w: 2 });
    if (t[4] !== null && t[4] !== 0) { S.path(`M${P(X(t[4]), y - 9)}v18`, { s: C.ink2, w: 1.6, d: '3 3' }); }
    if (t[2] === 'point') S.circle(X(t[3]), y, 6.5, { f: c.line });
    if (t[2] === 'habit')
      S.path(
        [-0.62, -0.31, 0, 0.31, 0.62].map(p => `M${P(X(p) - 4.5, y)}a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0`).join(''),
        { f: c.line }
      );
    if (t[2] === 'bar') S.rect(X(t[3][0]), y - 6, X(t[3][1]) - X(t[3][0]), 12, { f: c.line, r: 6 });
    if (t[2] === 'link') {
      S.circle(X(t[3]), y, 6.5, { f: c.line });
      S.curve(
        [X(t[3]), y - 9], [X(t[3]) + 14, y - 25], [X(t[4]) - 14, y - 25], [X(t[4]), y - 10], { s: c.line, w: 1.8, e: 8 }
      );
    }
    S.text(-L - 14, y - 8, tr(t[0], t[1]), { a: 'r', b: 700 });
    S.text(-L - 14, y + 9, t[5], { a: 'r', z: 12, f: c.text });
    if (ex) S.text(0, y + 27, ex, { z: 13, i: 1 });
  });
  const y = (rows.length - 1) * H + (rows.at(-1)[1] ? 48 : 26);
  [[-L * 0.55, tr('过去', 'past')], [0, tr('现在', 'now')], [L * 0.55, tr('将来', 'future')]].forEach(
    ([x, n]) => S.text(x, y, n, { z: 12, f: C.ink2 })
  );
  return true;
});
const MARKS = {
  ā: 'a1', á: 'a2', ǎ: 'a3', à: 'a4', ē: 'e1', é: 'e2', ě: 'e3', è: 'e4', ī: 'i1', í: 'i2', ǐ: 'i3', ì: 'i4', ō: 'o1',
  ó: 'o2', ǒ: 'o3', ò: 'o4', ū: 'u1', ú: 'u2', ǔ: 'u3', ù: 'u4', ǖ: 'ü1', ǘ: 'ü2', ǚ: 'ü3', ǜ: 'ü4'
};
def('tones tone pinyin 声调 拼音 四声 汉语声调', (d, o, S) => {
  if (typeof d === 'string' && /^[一-龥]{4}$/.test(d)) d = [...d].map((c, i) => `${c}${i + 1}`);
  const items = (d === true ? ['mā', 'má', 'mǎ', 'mà']
    : isObj(d) ? Object.entries(d).map(([k, v]) => `${k} ${v}`)
    : list(d)).map(e => (Array.isArray(e) ? e.map(v => str(v)).join(' ') : str(e)))
    .filter(atMost(12))
    .map(t => {
      const p = t.normalize('NFC'), hit = [...p].map(c => MARKS[c]).find(Boolean),
        n = hit ? Number(hit[1]) : Number(/([1-5])(?:\s|$)/.exec(p)?.[1] || 5),
        py = /[A-Za-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+/i.exec(p)?.[0] || '', han = /[一-龥]+/.exec(p)?.[0] || '';
      return { py, han, n };
    });
  if (!items.length || items.every(i => i.n === 5)) return false;
  const SH = {
      1: [[0, 5], [1, 5]], 2: [[0, 3], [1, 5]], 3: [[0, 2], [0.35, 1], [0.6, 1.2], [1, 4]], 4: [[0, 5], [1, 1]],
      5: [[0.35, 2.6], [0.65, 2.4]]
    },
    NAME = {
      1: ['一声 55', 'high level 55'], 2: ['二声 35', 'rising 35'], 3: ['三声 214', 'dipping 214'],
      4: ['四声 51', 'falling 51'], 5: ['轻声', 'neutral']
    },
    G = 86, Y = v => (5 - v) * 20;
  range(5, i => S.path(`M-6 ${P(Y(i + 1))}H${P(items.length * G - 14)}`, { s: C.rule, w: 1 }));
  S.text(-14, Y(5), '5', { a: 'r', z: 11.5, f: C.ink2 });
  S.text(-14, Y(1), '1', { a: 'r', z: 11.5, f: C.ink2 });
  let sandhi = '';
  items.forEach((it, i) => {
    const x = i * G + 6, t = toneAt([0, 0, 1, 2, 3, 4][it.n]), pts = SH[it.n].map(([u, v]) => [x + u * (G - 30), Y(v)]);
    let use = pts;
    const changed = it.n === 3 && items[i + 1]?.n === 3;
    if (changed) {
      use = SH[2].map(([u, v]) => [x + u * (G - 30), Y(v)]);
      S.line(pts, { s: t.line, w: 1.4, d: '3 4', o: 0.6 });
      sandhi = tr('两个三声相连，前一个读二声', 'two third tones: the first becomes rising');
    }
    S.path(
      use.length > 2
        ? `M${P(...use[0])}C${P(use[1][0] - 4, use[1][1] + 6, use[2][0], use[2][1] + 7, use[3][0], use[3][1])}`
        : `M${use.map(p => P(...p)).join('L')}`,
      { s: (changed ? TONES.accent : t).line, w: 4 }, [x, 0, x + G - 30, 80]
    );
    S.path(S.head(use.at(-2), use.at(-1), 9), { f: (changed ? TONES.accent : t).line });
    const cx = x + (G - 30) / 2;
    S.text(cx, 104, it.han || it.py, { z: 18, b: 600 });
    if (it.han && it.py) S.text(cx, 125, it.py, { z: 13, f: C.ink2 });
    S.text(
      cx, it.han && it.py ? 144 : 126, changed ? tr('读作 35', 'said as 35') : tr(...NAME[it.n]),
      { z: 12, b: 600, f: (changed ? TONES.accent : t).text }
    );
  });
  if (sandhi) facts(S, [[tr('变调', 'Sandhi'), sandhi]]);
  return true;
});
def('stress wordstress syllables meter scansion prosody 重音 音节 格律 平仄 韵律', (d, _o, S) => {
  const lines = (Array.isArray(d) ? d
    : isObj(d) ? list(opt(d, 'lines', 'words', 'text'))
    : String(d ?? '').split(/\n|\s*\/\/\s*/)).map(l => str(l, 160))
    .filter(Boolean)
    .filter(atMost(12));
  if (!lines.length) return false;
  const parsed = lines.map(l => {
    const han = /^[平仄○●中|\s，。]+$/.test(l),
      feet = l.split('|').map(f => {
        const syl = (han ? [...f.replace(/\s/g, '')]
          : f.trim().split(/[-·\s]+/).flatMap(q => q.match(/[A-Z]{2,}|(?:(?![A-Z]{2}).)+/g) || [])).filter(Boolean)
          .map(q => ({
            t: q.replace(/[ˈ*]|^'/g, ''), on: han ? /[仄●]/.test(q) : /[ˈ*]|^'/.test(q) || /^[A-Z]{2,}$/.test(q)
          }));
        if (!han && syl.length > 1 && !syl.some(q => q.on)) {
          const one = syl.find(q => /^[A-Z]$/.test(q.t));
          if (one) one.on = true;
        }
        return syl;
      });
    return { feet, han };
  });
  if (!parsed.some(l => l.feet.flat().some(q => q.on))) return false;
  let wide = 0;
  const word = lines.length === 1 && parsed[0].feet.flat().length <= 7;
  parsed.forEach((l, i) => {
    let x = 0;
    const y = i * 62;
    l.feet.forEach((f, j) => {
      if (j) { S.path(`M${P(x + 1, y - 18)}v42`, { s: C.rule2, w: 1.3 }); x += 11; }
      f.forEach(q => {
        const z = word ? 18 : 14.5, w = Math.max(26, W13(q.t, z, 1.03) + (word ? 16 : 11)), cx = x + w / 2,
          r = word ? (q.on ? 11 : 5.5) : q.on ? 7 : 4;
        if (q.on)
          S.circle(cx, y - (word ? 20 : 8), r, { f: TONES.accent.line });
        else
          S.circle(cx, y - (word ? 20 : 8), r, { f: C.sheet, s: C.ink2, w: 1.6 });
        S.text(cx, y + 14, l.han ? q.t : q.t.toLowerCase(), {
          z, b: q.on ? 700 : 400, f: q.on ? TONES.accent.text : C.ink
        });
        x += w;
      });
    });
    wide = Math.max(wide, x);
  });
  const one = parsed[0].feet,
    foot = one.length > 1
        && one.slice(0, -1).every(f => f.map(q => Number(q.on)).join('') === one[0].map(q => Number(q.on)).join(''))
      ? {
          '01': ['抑扬格', 'iambic'], '10': ['扬抑格', 'trochaic'], '001': ['抑抑扬格', 'anapestic'], '100': ['扬抑抑格', 'dactylic']
        }[one[0].map(q => Number(q.on)).join('')]
      : null;
  facts(S, [
    [tr('实心', 'Filled'), parsed[0].han ? tr('仄声', 'oblique tone') : tr('重读', 'stressed')],
    foot && [tr('格律', 'Metre'), tr(`${foot[0]}，每行 ${one.length} 步`, `${foot[1]}, ${one.length} feet`)]
  ]);
  return true;
});
def('argument argumentmap toulmin debate 论证 论证图 论证结构 正反观点 辩论', (d, o, S) => {
  let remaining = 64;
  const PRO = /^(for|pro|pros|support|supports|because|reason|reasons|evidence|premises?|grounds?|支持|理由|论据|证据|正方|前提)$/i,
    CON = /^(against|con|cons|objections?|but|rebuttals?|反对|反驳|反方|质疑)$/i,
    read = (x, side) => {
      if (--remaining < 0) throw new RangeError('Too many parts for a single argument map');
      if (!isObj(x)) return { text: str(x, 120), side, kids: [] };
      const e = Object.entries(x), named = opt(x, 'claim', 'text', 'point', '主张', '观点', '结论', 'conclusion'), kids = [];
      let text = named !== undefined ? str(named, 120) : '';
      for (const [k, v] of e) {
        if (/^(claim|text|point|主张|观点|结论|conclusion|title|summary|version|type|steps)$/i.test(k)) continue;
        if (PRO.test(k) || CON.test(k))
          for (const q of isObj(v) ? [v] : list(v)) kids.push(read(q, CON.test(k) ? 'con' : 'pro'));
        else if (/^[+＋]/.test(k))
          kids.push({
            ...read(v === true || v === null ? k.slice(1) : { claim: k.slice(1), for: v }, 'pro'), side: 'pro'
          });
        else if (/^[-－−]/.test(k))
          kids.push({
            ...read(v === true || v === null ? k.slice(1) : { claim: k.slice(1), for: v }, 'con'), side: 'con'
          });
        else if (!text && isObj(v)) { const inner = read({ claim: k, ...v }, side); return inner; }
      }
      return { text, side, kids };
    };
  const [claim, ...reasons] = Array.isArray(d) ? d : [d],
    root = read(isObj(d) ? d : { claim, ...(reasons.length ? { for: reasons } : {}), ...o }, 'root');
  if (!root.text || !root.kids.length) return false;
  walk(root, n => {
    Object.assign(n, nodeSize(n.text, '', { max: n.side === 'root' ? 260 : 156, n: 4 }));
    n.size = { w: n.w, h: n.h, lines: n.lines, sub: n.sub, z: n.z };
  });
  tidyTree(root, { gapX: 16, gapY: 48 });
  walk(root, (n, p) => {
    const t = n.side === 'root' ? TONES.neutral : n.side === 'con' ? TONES.danger : TONES.ok;
    if (p) {
      const y1 = n.y, y2 = p.y + p.h;
      S.curve([n.x, y1], [n.x, y1 - 24], [p.x, y2 + 26], [p.x, y2 + 3], { s: t.line, w: 1.9, e: 8 });
    }
  });
  walk(root, (n, p) => {
    const t = n.side === 'root' ? TONES.neutral : n.side === 'con' ? TONES.danger : TONES.ok;
    node(S, n.x, n.y + n.h / 2, n.size, { t, w: n.side === 'root' ? 2 : 1.4, s: n.side === 'root' ? C.head : t.line });
    if (p) S.circle(n.x - n.w / 2 + 2, n.y + 2, 8.5, { f: t.line, s: C.sheet, w: 1.5, l: 'top' });
    if (p) S.text(n.x - n.w / 2 + 2, n.y + 2, n.side === 'con' ? '−' : '+', { b: 700, z: 14, f: C.sheet, l: 'plain' });
  });
  return true;
});
def('story storyarc plotarc narrative freytag 故事弧 情节 情节曲线 故事结构 起承转合', (d, o, S) => {
  const raw = pairs(
      d === true
        ? [
            tr('开端', 'Opening'), tr('上升', 'Rising action'), tr('高潮', 'Climax'), tr('回落', 'Falling action'),
            tr('结局', 'Ending')
          ]
        : d
    ).filter(atMost(12)).map(p => ({
      k: str(p[0], 24), v: p.length > 1 ? num(p.find((q, i) => i && isNum(num(q)))) : null,
      n: str(p.find((q, i) => i && !isNum(num(q))) ?? '', 60)
    })),
    n = raw.length;
  if (n < 3) return false;
  const peak = Math.max(0, raw.findIndex(r => /高潮|climax|转折|转$/i.test(r.k))) || Math.round((n - 1) * 0.6),
    given = raw.filter(r => isNum(r.v)), hi = Math.max(...given.map(r => r.v), 1),
    lo = Math.min(...given.map(r => r.v), 0), G = clamp(460 / (n - 1), 74, 130),
    pts = raw.map((r, i) => {
      const u = isNum(r.v) ? (r.v - lo) / (hi - lo)
        : i <= peak ? 0.08 + 0.92 * (i / peak) ** 1.5
        : 1 - 0.75 * ((i - peak) / (n - 1 - peak)) ** 0.8;
      return [i * G, 150 - u * 140];
    });
  S.path(flow(pts, true), { s: TONES.info.line, w: 3 }, [0, 0, (n - 1) * G, 150]);
  S.lines.push([pts, 1]);
  S.path(`M0 172H${P((n - 1) * G)}`, { s: C.rule2, w: 1.2 });
  raw.forEach((r, i) => {
    const top = i === peak && !given.length, t = top || (given.length && r.v === hi) ? TONES.accent : TONES.info;
    S.path(`M${P(pts[i][0], pts[i][1] + 6)}V172`, { s: C.rule, w: 1, d: '3 4' });
    S.dot(...pts[i], { r: 6, f: t.line });
    S.text(pts[i][0], 187, r.k, { b: 700, f: t.text });
    if (r.n) S.para(pts[i][0], 212, r.n, G - 8, { z: 12, f: C.ink2, n: 3, lh: 15 });
  });
  S.text(-16, 80, tr('张力', 'tension'), { t: -90, z: 12, f: C.ink2 });
  return true;
});
def('hangul korean 韩文 韩语字母 谚文', (d, o, S) => {
  const L = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', V = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', T = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ',
    rL = 'g kk n d tt r m b pp s ss - j jj ch k t p h'.split(' '),
    rV = 'a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i'.split(' '),
    rT = ' g kk gs n nj nh d l lg lm lb ls lt lp lh m b bs s ss ng j ch k t p h'.split(' '),
    chars = [...str(isObj(d) ? Object.values(d)[0] : Array.isArray(d) ? d.join('') : d)].filter(
      c => c >= '가' && c <= '힣'
    )
      .filter(atMost(8));
  if (!chars.length) return false;
  chars.forEach((c, i) => {
    const n = c.charCodeAt(0) - 0xac00, a = Math.floor(n / 588), b = Math.floor((n % 588) / 28), f = n % 28,
      x = i * 132, tall = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅣ'.includes(V[b]), H = f ? 62 : 92,
      parts = [
        [L[a], TONES.info, tall ? [0, 0, 46, H] : [0, 0, 92, H / 2], rL[a] === '-' ? '' : rL[a]],
        [V[b], TONES.accent, tall ? [46, 0, 46, H] : [0, H / 2, 92, H / 2], rV[b]],
        ...(f ? [[T[f], TONES.teal, [0, 62, 92, 30], rT[f]]] : [])
      ];
    parts.forEach(([ch, t, [px, py, w, h]]) => {
      S.rect(x + px + 1, py + 1, w - 2, h - 2, { f: t.soft, s: t.line, w: 1.5, r: 4 });
      S.text(x + px + w / 2, py + h / 2, ch, { z: Math.min(30, h * 0.72), b: 600, f: t.text });
    });
    S.text(x + 46, -26, c, { z: 28, b: 600 });
    S.text(x + 46, 108, parts.map(p => p[3]).join(''), { z: 14, b: 600, f: C.ink2 });
  });
  facts(S, [
    [tr('蓝', 'Blue'), tr('初声', 'initial')], [tr('红', 'Red'), tr('中声（元音）', 'vowel')],
    [tr('青', 'Teal'), tr('终声', 'final')]
  ]);
  return true;
});
const VOWELS = {
  i: [0, 0, 0], y: [0, 0, 1], ɪ: [0.14, 0.17, 0], ʏ: [0.18, 0.17, 1], e: [0, 0.33, 0], ø: [0, 0.33, 1], ɛ: [0, 0.67, 0],
  œ: [0, 0.67, 1], æ: [0, 0.83, 0], a: [0, 1, 0], ɨ: [0.5, 0, 0], ə: [0.5, 0.5, 0], ɜ: [0.5, 0.67, 0],
  ɐ: [0.5, 0.83, 0], ɯ: [1, 0, 0], u: [1, 0, 1], ʊ: [0.84, 0.17, 1], o: [1, 0.33, 1], ɤ: [1, 0.33, 0], ʌ: [1, 0.67, 0],
  ɔ: [1, 0.67, 1], ɑ: [1, 1, 0], ɒ: [1, 1, 1]
};
def('vowels vowelchart ipavowels 元音 元音图 元音舌位图 舌位图', (d, o, S) => {
  const want = d === true ? []
      : (Array.isArray(d) ? d : isObj(d) ? Object.keys(d) : String(d).split(/[\s,，、/]+/)).map(v => str(v).replace(
          /[/[\]ː:]/g, ''
        ))
          .filter(Boolean)
          .filter(sure(v => VOWELS[v])),
    W = 250, H = 170, at = ([b, h]) => [h * 96 + b * (W - h * 96), h * H];
  S.poly([at([0, 0]), at([1, 0]), at([1, 1]), at([0, 1])], { f: C.sheet, s: C.rule2, w: 1.4, j: 1, l: 'back' });
  [[0.33], [0.67]].forEach(([h]) => S.path(`M${P(...at([0, h]))}L${P(...at([1, h]))}`, { s: C.rule2, w: 1 }));
  S.path(`M${P(...at([0.5, 0]))}L${P(...at([0.5, 1]))}`, { s: C.rule2, w: 1 });
  [[tr('闭', 'close'), 0], [tr('半闭', 'close-mid'), 0.33], [tr('半开', 'open-mid'), 0.67], [tr('开', 'open'), 1]].forEach(
    ([n, h]) => S.text(-30, h * H, n, { a: 'r', z: 12, f: C.ink2 })
  );
  [[tr('前', 'front'), 0], [tr('央', 'central'), 0.5], [tr('后', 'back'), 1]].forEach(([n, b]) => S.text(
    b * W, -24, n, { z: 12, f: C.ink2 }
  ));
  const on = v => !want.length || want.includes(v);
  for (const [v, p] of Object.entries(VOWELS)) {
    const [x, y] = at(p), pair = Object.entries(VOWELS).some(([w, q]) => w !== v && q[0] === p[0] && q[1] === p[1]),
      X = x + (pair ? (p[2] ? 15 : -15) : p[1] === 1 || p[0] % 0.5 === 0 ? 15 : 0);
    if (X !== x) S.dot(x, y, { r: 2.6, f: C.ink3 });
    if (on(v) && want.length) { S.circle(X, y, 12, { f: TONES.accent.soft, s: TONES.accent.line, w: 1.6 }); }
    S.text(X, y, v, {
      z: 16, b: on(v) ? 700 : 400, f: on(v) ? (want.length ? TONES.accent.text : C.head) : C.ink3,
      h: want.length && on(v) ? 0 : 1, l: 'top'
    });
  }
  if (want.length > 1 && want.every(v => VOWELS[v]) && /diph|glide|双元音/i.test(`${str(o.mode)}${str(o.title)}`)) {
    const [a, b] = want.map(v => at(VOWELS[v]));
    S.line([a, b], { s: TONES.accent.line, w: 2, e: 9 });
  }
  facts(S, [[tr('成对的', 'Pairs'), tr('左边展唇，右边圆唇', 'left unrounded, right rounded')]]);
  return true;
});
def('hanzi character characterparts 汉字 汉字结构 字形 部件 偏旁 造字', (d, o, S) => {
  const s = of(d, o), SH = { '⿰': 'lr', '⿱': 'tb', '⿴': 'in', '⿺': 'lb', '⿸': 'lt', '⿵': 'top' },
    one = (k, v) => {
      const p = (Array.isArray(v) ? v : isObj(v) ? Object.entries(v) : String(v).split(/\s*[+＋,，、]\s*/)).map(
          e => (Array.isArray(e) ? e : str(e).split(/\s*[:：=]\s*/))
        )
          .map(e => [str(e[0]).replace(/[⿰-⿻]/g, ''), str(e[1] ?? '', 20)])
          .filter(e => e[0]),
        raw = `${JSON.stringify(v)}${str(opt(s, 'structure', 'layout', 'form', '结构') ?? '')}`;
      const sh = Object.entries(SH).find(([c]) => raw.includes(c))?.[1]
        || (/上下|top/.test(raw) ? 'tb' : /包围|surround/.test(raw) ? 'in' : /左下|半包/.test(raw) ? 'lb' : 'lr');
      return { k, p, sh };
    },
    src = isObj(d) ? Object.entries(d).filter(([k]) => [...k].length === 1)
      : (Array.isArray(d) && !Array.isArray(d[0]) ? [d] : Array.isArray(d) ? d : [str(d).split(/\s*[=＝]\s*/)]).map(
          e => [e[0], e.length > 2 ? e.slice(1) : e[1]]
        ),
    items = src.filter(e => e[1]).map(([k, v]) => one(str(k), v)).filter(e => e.p.length > 1).filter(atMost(6));
  if (!items.length) {
    const cs = [...str(d)].filter(c => /[一-龥]/.test(c)).filter(atMost(8));
    cs.forEach((c, i) => {
      const x = i * 112;
      S.rect(x, 0, 100, 100, { f: C.sheet, s: TONES.accent.line, w: 1.6 });
      S.path(`M${x + 50} 0V100M${x} 50H${x + 100}M${x} 0l100 100M${x + 100} 0l-100 100`, {
        s: TONES.accent.line, w: 0.9, d: '4 4', o: 0.5
      });
      S.text(x + 50, 50, c, { z: 78 });
    });
    return cs.length > 0;
  }
  items.forEach(({ k, p, sh }, i) => {
    const x = i * 250, B = 96;
    S.rect(x, 0, B, B, { f: C.sheet, s: C.ink2, w: 1.6, r: 4 });
    S.path(`M${x + B / 2} 0V${B}M${x} ${B / 2}H${x + B}`, { s: C.rule, w: 1, d: '4 4' });
    S.text(x + B / 2, B / 2, k, { z: 74, b: 500 });
    S.text(x + B + 15, B / 2, '=', { z: 18, f: C.ink2 });
    const n = p.length, X = x + B + 30,
      box = sh === 'tb' ? p.map((_, j) => [0, j * B / n, B, B / n])
        : sh === 'in' ? [[0, 0, B, B], [B * 0.27, B * 0.27, B * 0.46, B * 0.46]]
        : sh === 'lb' ? [[0, 0, B, B], [B * 0.4, 0, B * 0.6, B * 0.62]]
        : sh === 'lt' || sh === 'top' ? [[0, 0, B, B], [B * 0.36, B * 0.36, B * 0.6, B * 0.6]]
        : p.map((_, j) => [j * B / n, 0, B / n, B]);
    p.slice(0, box.length).forEach(([c, note], j) => {
      const [bx, by, w, h] = box[j], t = toneAt(j), nest = /in|lb|lt|top/.test(sh) && !j;
      S.rect(X + bx + 1, by + 1, w - 2, h - 2, {
        f: j && /in|lb|lt|top/.test(sh) ? C.sheet : t.soft, s: t.line, w: 1.5, r: 4
      });
      S.text(
        nest ? X + (sh === 'in' ? B / 2 : 16) : X + bx + w / 2, nest ? (sh === 'in' ? 13 : B - 15) : by + h / 2, c,
        { z: nest ? 20 : Math.min(w, h) * 0.66, b: 600, f: t.text }
      );
      if (note)
        S.text(
          sh === 'lr' ? X + bx + w / 2 : X + B / 2, B + 16 + (sh === 'lr' && W13(note, 12) < w + 8 ? 0 : j * 17), note,
          { z: 12, b: 600, f: t.text }
        );
    });
  });
  return true;
});
