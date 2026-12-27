/**
 * Drawn-once textbook figures (cells, organs, earth, sky). A tutor names the
 * figure; the drawing, its part names and the leader lines live here. Labels
 * can be limited, highlighted, or hidden for a quick recall question.
 */
import { C, P, TONES, atMost, clamp, facts, isNum, isObj, list, num, opt, rad, range, str, sure, toneAt, tr } from './core.js';

export const kinds = {};
const PICTURES = new Map();
const fold = s => String(s ?? '').toLowerCase().replace(/[\s_\-的结构示意图]+/g, '');
const T = TONES, q = (t, w = 1.7) => ({ f: t.soft, s: t.line, w });
const dots = (S, pts, r, f) => S.path(
  pts.map(([x, y]) => `M${P(x - r, y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join(''), { f }
);

/** Interpret named parts before drawing a single answer. A multiword
 * anatomical name is one key in either interface language. */
function selectedParts(S, items, o) {
  const chosen = v => {
    if (typeof v === 'string' && items.some(it => [fold(it[0]), fold(it[1])].includes(fold(v)))) return [fold(v)];
    const parts = v === true ? ['all'] : list(v ?? []);
    if (parts.length > 64 || parts.some(k => typeof k !== 'string' || k.length > 100))
      throw new RangeError('Expected a short list of part names');
    return parts.map(fold);
  };
  const exact = new Set(items.flatMap(it => [fold(it[0]), fold(it[1])]));
  const hide = chosen(opt(o, 'hide', 'ask', 'quiz', 'blank')),
    mark = chosen(opt(o, 'mark', 'highlight', 'focus')), only = chosen(o.only),
    hit = (set, it) => set.some(k =>
      k && (exact.has(k) ? fold(it[0]) === k || fold(it[1]) === k : fold(it[0]).includes(k) || fold(it[1]).includes(k)));
  const show = items.filter(it => !only.length || hit(only, it)),
    quiz = hide.length ? show.filter(it => hide.includes('all') || hide.includes('全部') || hit(hide, it)) : [];
  if (!show.length || hide.some(k => !['all', '全部'].includes(k) && !quiz.some(it => hit([k], it))))
    throw new RangeError('Unknown part in a recall diagram');
  if (quiz.length) {
    S.recall = true;
    S.step(tr('先想一想', 'Recall first'), tr('问号处是什么？', 'What belongs at the question marks?'));
    S.step(tr('对答案', 'Check'), quiz.map(it => tr(it[0], it[1])).join(tr('、', ', ')));
  }
  return { show, quiz, marked: it => hit(mark, it) };
}

/** Part names in two aligned columns with leader lines that never cross. */
function callouts(S, items, o) {
  const { show, quiz, marked } = selectedParts(S, items, o);
  const [x1, y1, x2, y2] = S.box, mid = (x1 + x2) / 2;
  for (const side of [-1, 1]) {
    const col = show.filter(it => (it[4] ? it[4] === (side < 0 ? 'l' : 'r') : (it[2] < mid) === (side < 0)))
        .sort((a, b) => a[3] - b[3]),
      X = side < 0 ? x1 - 22 : x2 + 22;
    if (!col.length) continue;
    // Distribute dense labels on both sides of their true heights. A
    // one-way sweep would push the entire cluster down past the drawing.
    const gap = clamp((y2 - y1) / col.length, 20, 30);
    const y = col.map(it => it[3]);
    for (let i = 1; i < y.length; i++) {
      if (y[i] >= y[i - 1] + gap) continue;
      let lo = i, centre = y[i];
      while (lo && centre - (i - lo) * gap / 2 < y[lo - 1] + gap) {
        lo--;
        centre += (y[lo] - centre) / (i - lo + 1);
      }
      for (let j = lo; j <= i; j++) y[j] = centre + (j - (lo + i) / 2) * gap;
    }
    col.forEach((it, i) => {
      const on = marked(it), t = on ? T.accent : null, name = tr(it[0], it[1]);
      const end = X - side * 6;
      S.line([[it[2], it[3]], [end - side * 12, y[i]], [end, y[i]]],
        { s: t ? t.line : C.ink2, w: t ? 1.8 : 1, k: 0, o: t ? 1 : 0.82 });
      S.circle(it[2], it[3], on ? 4.2 : 2.9, { f: t ? t.line : C.head, s: C.sheet, w: 1.3 });
      const put = (s, z) => S.text(X, y[i], s, {
        a: side < 0 ? 'r' : 'l', b: on ? 750 : 550, f: t ? t.text : C.ink, ...z
      });
      if (quiz.includes(it)) {
        S.on(1, 1, () => put('?', { b: 700, f: T.accent.text, z: 15 }));
        S.on(2, null, () => put(name, { b: 700, f: T.accent.text }));
      } else
        put(name);
    });
  }
}
const pic = (names, draw, labels, note) => {
  const all = names.split(' '),
    run = (d, o, S) => {
      const opts = { ...o, ...(isObj(d) ? d : {}) };
      if (Array.isArray(d) || (typeof d === 'string' && !all.includes(d) && d !== 'true')) opts.mark = d;
      if (Array.isArray(d) && d.length > 64) return false;
      S.subject = all[0];
      draw(S, opts);
      if (labels) callouts(S, labels, opts);
      if (opt(opts, 'hide', 'ask', 'quiz', 'blank') && !S.steps.length) return false;
      if (note) facts(S, [[tr(note[0], note[1]), tr(note[2], note[3])]]);
      return true;
    };
  kinds[all[0]] = { names: all, draw: run };
  for (const n of all) PICTURES.set(fold(n), run);
};
kinds.picture = {
  names: 'picture 图片 示意图 结构图 anatomy illustration cell 细胞'.split(' '),
  draw: (d, o, S, key) => {
    const name = fold(
        /^(cell|细胞)$/i.test(key) ? `${str(d === true ? 'animal' : d)}${/[一-龥]/.test(str(d)) ? '细胞' : 'cell'}`
          : isObj(d) ? str(d) || opt(d, 'of')
          : Array.isArray(d) ? d[0]
          : d
      ),
      run = PICTURES.get(name)
        || [...PICTURES].find(([k]) => name.length > 1 && (k.includes(name) || name.includes(k)))?.[1];
    return run ? run(isObj(d) ? d : true, o, S) : false;
  }
};

/* ------------------------------------------------------------------ cells */
const mito = (S, x, y, a = 0, k = 1) => {
  S.tag(`transform="translate(${P(x, y)}) rotate(${a}) scale(${k})"`, () => {
    S.path('M-21 0C-20 -11 -10 -14 0 -10C7 -8 16 -11 21 -3C26 6 14 12 6 10C-6 7 -12 15 -19 8Q-22 5 -21 0Z',
      { f: '#f79764', s: '#aa4930', w: 1.5 });
    S.path('M-17 2Q-16 -8 -12 -7T-9 0Q-7 9 -5 1T-2 -6Q1 -6 0 0T4 2Q6 -7 9 -5T10 1Q11 9 15 2L17 -1',
      { s: '#fff1c8', w: 2.8 });
  });
  S.grow(x - 22 * k, y - 12 * k, x + 22 * k, y + 12 * k);
};
const nucleus = (S, x, y, r) => {
  S.circle(x, y, r, { f: '#b7a1de', s: '#72559f', w: 2.5 });
  S.circle(x, y, r - 4, { s: '#f4eaff', w: 1.4, d: '7 4' });
  S.tag(`transform="translate(${P(x, y)}) scale(${r / 42})"`, () => {
    S.path('M-33 -5C-26 -24 -13 -20 -19 -6S-4 22 -16 20S-27 8 -18 6M-14 -27Q-1 -36 1 -23T14 -19Q24 -27 28 -12T19 9Q16 25 5 23T-4 32M30 8Q26 24 16 26', { s: '#8063b2', w: 2 });
    S.path('M-22 -10Q-11 -22 -4 -19T10 -15M-27 7Q-21 21 -10 22T8 30', { s: '#f1e1ff', w: 1.6 });
  });
  S.circle(x + r * 0.12, y + r * 0.08, r * 0.29, { f: '#654390', s: '#efe4ff', w: 1.2 });
};
const golgi = (S, x, y) => {
  S.tag(`transform="translate(${x} ${y})"`, () => {
    S.path('M-21 -3Q-6 6 20 -6M-22 3Q-5 13 23 0M-19 11Q-3 19 22 7M-13 19Q-5 24 15 17', { s: '#d38426', w: 4.3 });
    S.path('M-21 -4Q-6 5 20 -7M-22 2Q-5 12 23 -1M-19 10Q-3 18 22 6M-13 18Q-5 23 15 16', { s: '#ffd891', w: 1.4 });
    dots(S, [[-24, 10], [23, 15], [8, -9]], 2.2, '#d9913b');
  });
  S.grow(x - 27, y - 12, x + 27, y + 23);
};
const er = (S, x, y) => {
  const waves = range(4, i => `M${P(x - 30 + i * 12, y - 46 - i * 2)}q31 17 23 47t-21 45`).join('');
  S.path(waves, { s: '#187782', w: 7 });
  S.path(waves, { s: '#79d7cd', w: 4 });
  dots(S, range(4, i => range(6, j => [x + i * 12 + [-12, -4, -2, -4, -8, -16][j], y - 41 + j * 15 - i * 2])).flat(), 1.8, '#16546b');
};
pic(
  'animalcell 动物细胞 动物细胞结构',
  S => {
    S.path(
      'M147 9C223 -8 316 40 313 115C310 193 243 216 176 221C92 228 4 191 9 116C13 58 62 27 147 9Z',
      { f: '#c5e9ee', s: '#236285', w: 3 }, [6, 4, 316, 226]
    );
    S.path('M148 15C223 -2 309 43 307 115C304 189 240 209 176 215C95 222 10 188 15 116C19 61 65 33 148 15Z',
      { s: '#54adbc', f: '#e0f5f4', w: 2 });
    S.path('M30 136Q51 161 109 160T211 180Q245 191 291 149C272 199 210 209 164 211Q61 207 30 136Z', { f: '#69c7c8', o: 0.22 });
    nucleus(S, 132, 112, 43);
    er(S, 190, 112);
    mito(S, 78, 52, -28);
    mito(S, 249, 61, 24);
    mito(S, 83, 167, 18);
    golgi(S, 246, 146);
    const vesicles = [[176, 192], [212, 186], [56, 118], [259, 100]];
    dots(S, vesicles, 8, '#178467');
    dots(S, vesicles.map(([x, y]) => [x - 1, y - 2]), 4.7, '#65c8a4');
    S.path('M137 183h17v8h-17ZM157 174v15h8v-15Z', { f: '#ffd79a', s: '#92551f', w: 1.3 });
    S.path('M141 183v8m4 -8v8m4 -8v8M157 178h8m-8 4h8m-8 4h8', { s: '#b4712d', w: 1.1 });
    dots(S, [[108, 34], [166, 29], [204, 32], [284, 108], [48, 146], [124, 201], [276, 90], [180, 42],
      [41, 83], [46, 87], [50, 78], [121, 46], [131, 42], [248, 120], [238, 115], [184, 173]], 1.8, '#16546b');
  },
  [
    ['细胞膜', 'cell membrane', 53, 45], ['细胞质', 'cytoplasm', 40, 96], ['溶酶体', 'lysosome', 56, 118],
    ['细胞核', 'nucleus', 108, 141], ['核仁', 'nucleolus', 136, 116, 'l'], ['中心体', 'centrosome', 148, 187, 'l'],
    ['核糖体', 'ribosome', 204, 32], ['线粒体', 'mitochondrion', 246, 60], ['内质网', 'endoplasmic reticulum', 218, 112],
    ['高尔基体', 'Golgi apparatus', 262, 150]
  ]
);
pic(
  'plantcell 植物细胞 植物细胞结构',
  S => {
    S.rect(0, 0, 320, 216, { f: '#a5d477', s: '#287154', w: 3.5, r: 22 });
    S.rect(8, 8, 304, 200, { f: '#e7f4d4', s: '#529a67', w: 1.8, r: 16 });
    S.path(
      'M98 40C140 24 224 26 252 46C274 64 272 146 250 166C222 182 134 184 106 168C84 150 80 56 98 40Z',
      { f: '#bceaf0', s: '#33899c', w: 2 }
    );
    S.path('M98 91Q92 55 116 48T200 39M140 168Q235 178 248 153T258 108', { s: '#eafbf9', w: 4 });
    nucleus(S, 52, 112, 29);
    for (const [x, y, a] of [[46, 40, -14], [286, 58, 84], [288, 150, 96], [170, 194, 2], [100, 194, -6], [170, 20, 0]]) {
      S.ellipse(x, y, 21, 9, { f: '#79c87f', s: '#14765e', w: 1.5, t: a });
      S.tag(`transform="translate(${x} ${y}) rotate(${a})"`, () => {
        S.path('M-17 0H17M-14 -3h7m-7 3h7m-7 3h7M-3 -5h6m-6 3h6m-6 4h6m-6 3h6M7 -3h7m-7 3h7m-7 3h7', { s: '#166f4e', w: 1.8 });
      });
    }
    mito(S, 48, 176, 20, 0.8);
    mito(S, 238, 194, 0, 0.72);
    golgi(S, 60, 58);
  },
  [
    ['叶绿体', 'chloroplast', 34, 40], ['高尔基体', 'Golgi apparatus', 62, 62, 'l'], ['细胞核', 'nucleus', 34, 114],
    ['线粒体', 'mitochondrion', 40, 176], ['细胞壁', 'cell wall', 300, 4], ['细胞膜', 'cell membrane', 312, 30],
    ['液泡', 'vacuole', 236, 100], ['细胞质', 'cytoplasm', 276, 190]
  ],
  ['动物细胞没有', 'Not in animal cells', '细胞壁、叶绿体、大液泡', 'cell wall, chloroplasts, large vacuole']
);
pic(
  'bacterium bacteria prokaryote 细菌 原核细胞 细菌结构',
  S => {
    S.path(
      range(9, i =>
        `M${30 + i * 26} ${i % 2 ? 14 : 12}l${i % 2 ? 4 : -4} -14M${30 + i * 26} ${i % 2 ? 128 : 130}l${i % 2 ? -4 : 4} 14`).join(
        ''
      ),
      { s: C.ink3, w: 1.3 }, [20, -4, 250, 146]
    );
    S.path('M260 70q14 -22 28 0t28 0t28 0t28 0', { s: C.ink2, w: 2.4 }, [260, 56, 372, 84]);
    S.rect(0, 10, 264, 122, { ...q(T.ok, 4), r: 61 });
    S.rect(9, 19, 246, 104, { f: T.info.soft, s: T.info.line, w: 1.5, r: 52 });
    S.path(
      'M82 66c10 -28 34 -22 36 -4s26 -24 38 -6s-20 24 -34 14s-14 28 -32 20s30 -14 52 2s34 -22 14 -28s-52 -26 -60 0s-22 18 -14 2Z',
      { s: T.violet.line, w: 2.2 }, [70, 40, 180, 100]
    );
    S.circle(212, 78, 11, { s: T.violet.line, w: 2.2 });
    dots(
      S,
      [
        [40, 50], [54, 92], [70, 40], [96, 108], [140, 110], [186, 104], [196, 44], [228, 56], [150, 34], [46, 72],
        [232, 98], [120, 32]
      ],
      2.2, C.head
    );
  },
  [
    ['细胞壁', 'cell wall', 30, 24], ['细胞膜', 'cell membrane', 16, 52], ['核糖体', 'ribosome', 54, 92],
    ['拟核（DNA）', 'nucleoid (DNA)', 100, 88, 'l'], ['菌毛', 'pili', 186, 4], ['质粒', 'plasmid', 218, 70, 'r'],
    ['鞭毛', 'flagellum', 330, 70]
  ],
  ['和动物细胞比', 'Unlike animal cells', '没有成形的细胞核', 'no true nucleus']
);
pic(
  'virus 病毒 病毒结构',
  S => {
    range(14, i => {
      const a = i / 14 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
      S.path(`M${P(110 + 84 * c, 110 + 84 * s)}L${P(110 + 99 * c, 110 + 99 * s)}`, { s: T.accent.line, w: 3 });
      S.circle(110 + 103 * c, 110 + 103 * s, 5, { f: T.accent.line });
    });
    S.circle(110, 110, 84, q(T.info, 2.4));
    S.poly(
      range(6, i => [110 + 56 * Math.cos(rad(60 * i - 90)), 110 + 56 * Math.sin(rad(60 * i - 90))]),
      { ...q(T.warn, 2.2), j: 1 }
    );
    S.path('M80 96q10 -16 20 0t20 0t20 0M82 122q10 16 20 0t20 0t18 0', { s: T.violet.line, w: 2.4 });
  },
  [
    ['刺突蛋白', 'spike protein', 17, 65], ['包膜', 'envelope', 34, 146], ['衣壳', 'capsid', 158, 138],
    ['遗传物质', 'genetic material', 136, 94]
  ],
  ['没有细胞结构', 'Not a cell', '必须寄生在活细胞里才能繁殖', 'it can only multiply inside living cells']
);
pic('neuron nervecell 神经元 神经细胞 神经元结构', S => {
  S.path(
    'M70 88C40 74 34 50 12 44M46 70C30 72 18 84 4 82M66 112C44 118 34 140 14 146M42 128C40 142 46 152 40 164M88 74C88 50 100 36 96 14M94 42C104 34 112 32 120 20M92 126C96 146 88 156 94 176',
    { s: T.info.line, w: 3.4 }, [4, 14, 120, 176]
  );
  S.path('M92 70C116 70 124 86 146 98C124 112 116 130 90 130C66 130 58 114 58 100C58 84 70 70 92 70Z', q(T.info, 2.2));
  S.circle(90, 100, 14, q(T.violet, 1.8));
  S.path('M144 99H452', { s: T.info.line, w: 4 });
  range(5, i => S.rect(160 + i * 56, 88, 46, 22, { ...q(T.warn, 1.8), r: 11 }));
  S.path(
    'M448 99C468 90 474 72 490 64M452 99H494M448 99C468 110 474 128 490 136', { s: T.info.line, w: 3.2 },
    [448, 64, 498, 136]
  );
  dots(S, [[493, 62], [498, 99], [493, 138]], 5.5, T.info.line);
  S.line([[196, 62], [330, 62]], { s: T.accent.line, w: 2, e: 9 });
  S.text(263, 49, tr('神经冲动的方向', 'direction of the impulse'), { z: 12, f: T.accent.text });
  [
    ['树突', 'dendrite', 24, 48, 20, -8], ['胞体', 'cell body', 76, 118, 60, 196], ['细胞核', 'nucleus', 92, 104, 132, 196],
    ['轴突', 'axon', 211, 99, 211, 146], ['髓鞘', 'myelin sheath', 296, 106, 296, 146],
    ['轴突末梢', 'axon terminal', 494, 134, 486, 170]
  ].forEach(([zh, en, ax, ay, x, y]) => {
    S.line([[ax, ay], [x, y + (y > ay ? -9 : 9)]], { s: C.ink3, w: 1 });
    S.circle(ax, ay, 2.6, { f: C.head, s: C.sheet, w: 1 });
    S.text(x, y, tr(zh, en), { b: 600 });
  });
});
pic(
  'synapse 突触 突触结构',
  S => {
    S.path(
      'M110 0V26C70 34 46 58 46 88C46 110 78 118 140 118C202 118 234 110 234 88C234 58 210 34 170 26V0', q(T.info, 2.2),
      [46, 0, 234, 118]
    );
    const ves = [[96, 66], [124, 52], [154, 60], [184, 72], [112, 90], [170, 94]];
    ves.forEach(([x, y]) => {
      S.circle(x, y, 10, { f: C.sheet, s: T.accent.line, w: 1.6 });
      dots(S, [[x - 3, y - 2], [x + 3, y - 3], [x, y + 4]], 1.8, T.accent.line);
    });
    mito(S, 140, 26, 0, 0.6);
    dots(
      S,
      [
        [106, 128], [120, 134], [134, 127], [148, 135], [162, 128], [176, 134], [92, 134], [140, 143], [110, 143],
        [168, 144]
      ],
      2, T.accent.line
    );
    S.path('M28 160H252C252 200 216 214 140 214C64 214 28 200 28 160Z', q(T.teal, 2.2), [28, 160, 252, 214]);
    S.path([84, 116, 148, 180].map(x => `M${x} 152v14M${x + 9} 152v14`).join(''), { s: T.warn.line, w: 4 });
  },
  [
    ['突触小泡', 'synaptic vesicle', 90, 66], ['突触前膜', 'presynaptic membrane', 62, 108], ['受体', 'receptor', 88, 158],
    ['线粒体', 'mitochondrion', 148, 26], ['神经递质', 'neurotransmitter', 176, 134], ['突触间隙', 'synaptic cleft', 222, 138],
    ['突触后膜', 'postsynaptic membrane', 236, 162]
  ],
  ['信号', 'Signal', '电信号 → 化学信号 → 电信号', 'electrical → chemical → electrical']
);
pic('helix doublehelix dnahelix 双螺旋 DNA双螺旋 DNA结构', S => {
  const W = 330, A = 34, f = (x, p) => A * Math.sin(x / W * 4 * Math.PI + p), pal = [T.info, T.accent, T.teal, T.warn];
  range(22, i => {
    const x = 8 + i * W / 22, y1 = f(x, 0), y2 = f(x, 2.2), k = i % 2 ? 0 : 2, m = (y1 + y2) / 2;
    S.path(`M${P(x, y1)}V${P(m)}`, { s: pal[k].line, w: 3.4 });
    S.path(`M${P(x, m)}V${P(y2)}`, { s: pal[k + 1].line, w: 3.4 });
  });
  [[0, C.head], [2.2, C.ink2]].forEach(([p, s]) => S.line(range(85, i => [i * W / 84, f(i * W / 84, p)]), { s, w: 5 }));
  S.text(-10, f(0, 0), "5′", { a: 'r', b: 700 });
  S.text(-10, f(0, 2.2), "3′", { a: 'r', b: 700 });
  S.line([[82, 54], [247, 54]], { s: C.ink3, w: 1.3, e: 7, E: 7 });
  S.text(165, 68, tr('一圈 3.4 nm，约 10 对碱基', 'one turn: 3.4 nm, about 10 pairs'), { z: 12.5, f: C.ink2 });
  facts(S, [[tr('外侧', 'Outside'), tr('磷酸与脱氧核糖交替', 'phosphate and sugar')], [tr('内侧', 'Inside'), 'A–T　G–C']]);
});

/* ----------------------------------------------------------------- organs */
pic(
  'heart circulation 心脏 血液循环 心脏结构 体循环 肺循环',
  (S, o) => {
    const B = T.info, R = T.accent,
      tube = (d, t, box) => { S.path(d, { s: t.line, w: 15 }, box); S.path(d, { s: t.soft, w: 11.4 }); };
    tube('M140 338H26V156H90', B, [18, 148, 140, 346]);
    tube('M206 34H290V156H240', R, [206, 26, 298, 164]);
    S.rect(118, 4, 94, 60, { ...q(T.violet, 1.8), r: 14 });
    S.rect(112, 308, 106, 60, { ...q(T.neutral, 1.8), s: C.ink2, r: 14 });
    S.path(
      'M165 122C146 106 84 108 74 156C66 206 116 256 165 278C214 256 264 206 256 156C246 108 184 106 165 122Z',
      { f: C.sheet, s: C.head, w: 2.4 }, [68, 108, 262, 278]
    );
    S.path('M159 128C140 116 92 116 83 158C82 168 82 176 84 184H159Z', q(B, 1.6));
    S.path('M171 128C190 116 238 116 247 158C248 168 248 176 246 184H171Z', q(R, 1.6));
    S.path('M159 194H87C94 222 126 248 159 264Z', q(B, 1.6));
    S.path('M171 194H243C236 222 204 248 171 264Z', q(R, 1.6));
    tube('M150 212V64', B, [142, 64, 158, 212]);
    tube('M180 212V88H322V338H218', R, [172, 80, 330, 346]);
    const { show, quiz, marked } = selectedParts(S, [
      ['肺', 'Lungs', 165, 34, T.violet], ['全身', 'Body', 165, 338, T.neutral],
      ['右心房', 'right atrium', 114, 152, B, 'm', true], ['左心房', 'left atrium', 218, 152, R, 'm', true],
      ['右心室', 'right ventricle', 117, 211, B, 'm', true], ['左心室', 'left ventricle', 213, 211, R, 'm', true],
      ['肺动脉', 'pulmonary artery', 136, 84, T.neutral, 'r'], ['肺静脉', 'pulmonary vein', 256, 16, T.neutral],
      ['腔静脉', 'vena cava', 12, 254, T.neutral, 'r'], ['主动脉', 'aorta', 336, 254, T.neutral, 'l']
    ], o);
    for (const it of show) {
      const [zh, en, x, y, t, anchor = 'm', chamber] = it;
      const focused = marked(it);
      if (focused && chamber) S.ellipse(x, y, 29, 17, { s: T.warn.line, w: 2 });
      const put = name => {
        const words = chamber ? name.split(' ') : [name];
        words.forEach((word, i) => S.text(x, y + (i - (words.length - 1) / 2) * 13, word, {
          a: anchor, b: 700, z: words.length > 1 ? 11.5 : chamber ? 13 : 13.5, f: t.text, l: 'plain', u: focused && !chamber
        }));
      };
      if (quiz.includes(it)) {
        S.on(1, 1, () => put('?'));
        S.on(2, () => put(tr(zh, en)));
      } else put(tr(zh, en));
    }
    [[114, B], [218, R]].forEach(([x, t]) => S.line([[x, 168], [x, 194]], { s: t.line, w: 2, e: 8 }));
    [[150, 92, 150, 76, B], [290, 92, 290, 108, R], [26, 262, 26, 244, B], [322, 244, 322, 262, R]].forEach(
      ([a, b, c, d, t]) => S.path(S.head([a, b], [c, d], 11), { f: t.line })
    );
  },
  null, ['肺循环去换气，体循环去送氧', 'Two loops', '蓝色缺氧，红色富氧', 'blue is low in oxygen, red is rich']
);
pic(
  'eye eyeball 眼睛 眼球 眼球结构',
  S => {
    S.circle(130, 110, 100, { f: C.sheet, s: C.ink2, w: 5 });
    S.path('M46 58C2 78 2 142 46 162', { f: T.info.soft, s: T.info.line, w: 3 }, [8, 58, 46, 162]);
    S.path('M216 60A98 98 0 0 1 60 176', { s: T.warn.line, w: 0 });
    S.path('M76 24A93 93 0 1 1 76 196', { s: T.accent.line, w: 4 });
    S.path('M58 58V88M58 132V162', { s: T.teal.line, w: 7 });
    S.ellipse(78, 110, 15, 33, q(T.info, 2));
    S.path('M66 62L72 80M66 158L72 140', { s: C.ink2, w: 4 });
    S.path('M212 146L262 172L250 196L196 172Z', q(T.warn, 2), [196, 146, 262, 196]);
    S.circle(223, 110, 4.5, { f: T.warn.line });
    S.line([[-46, 110], [222, 110]], { s: T.ok.line, w: 1.4, d: '5 4' });
    S.text(-50, 110, tr('光', 'light'), { a: 'r', z: 12.5, b: 600, f: T.ok.text });
  },
  [
    ['巩膜', 'sclera', 92, 18, 'l'], ['虹膜', 'iris', 58, 72], ['角膜', 'cornea', 16, 126], ['瞳孔', 'pupil', 57, 122, 'l'],
    ['睫状肌', 'ciliary muscle', 69, 150, 'l'], ['玻璃体', 'vitreous body', 150, 62, 'r'], ['晶状体', 'lens', 86, 92, 'r'],
    ['视网膜', 'retina', 212, 66], ['黄斑', 'fovea', 224, 111], ['视神经', 'optic nerve', 244, 176]
  ],
  ['成像', 'Image', '晶状体把光聚在视网膜上，成倒立缩小的实像', 'the lens focuses a small inverted image on the retina']
);
pic(
  'flower 花 花的结构 花朵结构',
  S => {
    S.path(
      'M130 176C96 140 14 120 10 58C40 40 100 72 126 150M130 176C164 140 246 120 250 58C220 40 160 72 134 150',
      { ...q(T.accent, 2) }, [10, 44, 250, 176]
    );
    S.path(
      'M130 178C104 172 72 176 56 150C84 144 112 156 130 174C148 156 176 144 204 150C188 176 156 172 130 178Z',
      q(T.ok, 1.8)
    );
    S.path(
      'M112 162C104 128 92 104 88 76M148 162C156 128 168 104 172 76M106 162C92 134 74 118 66 98M154 162C168 134 186 118 194 98',
      { s: T.warn.line, w: 2.4 }
    );
    [[88, 70], [172, 70], [64, 92], [196, 92]].forEach(([x, y]) => S.ellipse(x, y, 6, 10, q(T.warn, 1.8)));
    S.path('M130 168C108 164 108 132 124 122V62H136V122C152 132 152 164 130 168Z', q(T.teal, 2));
    S.ellipse(130, 56, 13, 7, q(T.teal, 2));
    S.ellipse(130, 146, 7, 10, { f: C.sheet, s: T.teal.line, w: 1.6 });
    S.path('M124 178V240M136 178V240', { s: T.ok.line, w: 2 }, [124, 178, 136, 240]);
    S.ellipse(130, 178, 17, 6, q(T.ok, 1.8));
  },
  [
    ['花瓣', 'petal', 30, 72], ['花药', 'anther', 64, 94], ['花丝', 'filament', 82, 126], ['萼片', 'sepal', 74, 158],
    ['花托', 'receptacle', 120, 180, 'l'], ['柱头', 'stigma', 136, 56], ['花柱', 'style', 134, 92], ['子房', 'ovary', 146, 138],
    ['胚珠', 'ovule', 132, 148, 'r']
  ],
  ['雄蕊 / 雌蕊', 'Stamen / pistil', '花药＋花丝 / 柱头＋花柱＋子房', 'anther + filament / stigma + style + ovary']
);

/* ------------------------------------------------------------------ earth */
pic('earthlayers earthinterior earthstructure 地球结构 地球内部 地球圈层 地球内部圈层 地球内部结构', S => {
  const k = 250 / 6371,
    L = [
      [6371, T.ok, '地壳', 'crust', '平均约 17 km', 'about 17 km on average'],
      [6336, T.accent, '地幔', 'mantle', '到 2 900 km', 'down to 2,900 km'],
      [3480, T.warn, '外核（液态）', 'outer core (liquid)', '到 5 150 km', 'down to 5,150 km'],
      [1220, T.violet, '内核（固态）', 'inner core (solid)', '到 6 371 km', 'down to 6,371 km']
    ],
    a = rad(-122), b = rad(-58);
  L.forEach(([r, t]) => {
    const R = r * k;
    S.path(
      `M0 0L${P(R * Math.cos(a), R * Math.sin(a))}A${P(R, R)} 0 0 1 ${P(R * Math.cos(b), R * Math.sin(b))}Z`, q(t, 1.8),
      [R * Math.cos(a), -R, R * Math.cos(b), 0]
    );
  });
  const ys = [-238, -178, -92, -24];
  L.forEach(([r, t, zh, en, z2, e2], i) => {
    const m = [6354, 4900, 2350, 700][i] * k, x = m * Math.cos(rad(-66)), y = m * Math.sin(rad(-66));
    S.line([[x, y], [152, ys[i]]], { s: C.ink3, w: 1 });
    S.dot(x, y, { r: 2.8 });
    S.text(158, ys[i] - 7, tr(zh, en), { a: 'l', b: 700, f: t.text });
    S.text(158, ys[i] + 9, tr(z2, e2), { a: 'l', z: 12, f: C.ink2 });
  });
  [tr('莫霍面', 'Moho'), tr('古登堡面', 'Gutenberg')].forEach((n, i) => {
    const r = [6336, 3480][i] * k;
    S.text(r * Math.cos(a) - 9, r * Math.sin(a) + 3, n, { a: 'r', z: 12, f: C.ink2 });
  });
});
pic('atmosphere 大气 大气层 大气分层 大气垂直分层', S => {
  const H = 300, km = 120, Y = h => H - h / km * H, W = 210,
    L = [
      [0, 12, T.info, '对流层', 'troposphere', '天气都在这里', 'all the weather'],
      [12, 50, T.teal, '平流层', 'stratosphere', '臭氧层；飞机贴着底部飞', 'ozone; jets cruise at its base'],
      [50, 85, T.violet, '中间层', 'mesosphere', '流星在这里烧掉', 'meteors burn up'],
      [85, 120, T.warn, '热层', 'thermosphere', '极光；空间站更高', 'aurora; the space station is higher']
    ];
  L.forEach(([a, b, t, zh, en, n, e]) => {
    S.rect(0, Y(b), W, Y(a) - Y(b), { f: t.soft });
    S.path(`M0 ${P(Y(b))}H${W}`, { s: C.ink3, w: 1, d: '5 4' });
    S.text(W + 14, (Y(a) + Y(b)) / 2 - 8, tr(zh, en), { a: 'l', b: 700, f: t.text, z: 14 });
    S.text(W + 14, (Y(a) + Y(b)) / 2 + 9, tr(n, e), { a: 'l', z: 12, f: C.ink2 });
    S.text(-10, Y(b), `${b} km`, { a: 'r', z: 12, f: C.ink2 });
  });
  S.path(`M0 ${H}H${W}`, { s: C.head, w: 2 });
  S.text(-10, H, '0', { a: 'r', z: 12, f: C.ink2 });
  const X = c => 20 + (c + 95) / 130 * 170,
    C0 = [[0, 15], [12, -56], [20, -56], [50, -2], [60, -25], [85, -90], [92, -88], [105, -40], [120, 30]];
  S.line(C0.map(([h, t]) => [X(t), Y(h)]), { s: T.accent.line, w: 2.6 });
  S.text(X(15) + 4, Y(4) - 12, '15°C', { a: 'l', z: 11.5, f: T.accent.text, h: 1 });
  S.label(X(-56), Y(16), '−56°C', { z: 11.5, f: T.accent.text, p: 'w' });
  S.label(X(-2), Y(50), '−2°C', { z: 11.5, f: T.accent.text, p: 'ne' });
  S.label(X(-90), Y(86), '−90°C', { z: 11.5, f: T.accent.text, p: 'e' });
  facts(S, [[tr('红线', 'Red line'), tr('气温随高度的变化', 'temperature by height')]]);
});
pic('watercycle hydrologic 水循环 水循环示意图', S => {
  // One watershed, from the snow line to the aquifer. The coloured
  // arrows follow the actual river and air flow through the section.
  const sea = '#126494', fresh = '#0d7184', air = '#9d441c', ink = '#193e58';
  S.rect(0, 0, 480, 302, { f: '#e0f3fb', r: 12 });
  S.circle(412, 44, 39, { f: '#fff4cd', o: 0.74 });
  S.circle(412, 44, 28, { f: '#ffca53' });
  S.path('M0 154L54 111L79 128L133 79L177 118L202 102L246 146L276 135L335 174Q402 190 480 166V214H0Z', { f: '#b8ddea' });
  S.path('M0 147L33 122L55 134L103 90L121 101L154 73L191 116L207 109L270 177L280 198H0Z', { f: '#769eb3' });
  S.path('M154 73L142 108L147 122L123 148L196 165L183 128L198 135L184 108ZM103 90L74 145L111 132L128 149L121 104Z', { f: '#456e89' });
  S.path('M86 106L103 90L121 101L154 73L184 108L166 99L170 112L151 96L144 113L141 103L121 116L110 105L104 112L102 102ZM194 119L207 109L227 131L208 121L202 127Z', { f: '#fff' });
  S.path('M0 166Q50 129 90 135Q138 148 191 142Q215 134 234 153L308 199H0Z', { f: '#67ae98' });
  S.path('M0 162Q71 141 128 155T228 170Q244 171 281 203H0Z', { f: '#398675' });
  // Forest canopies share a path, independent of the number of trees.
  for (const [x, y, n, f] of [[4, 174, 10, '#145e55'], [100, 178, 5, '#215f5a'], [196, 178, 4, '#205e54']]) {
    S.path(range(n, i => {
      const h = 22 + (i * 13 + x) % 19;
      return `M${x + 9 * i} ${y}l4 -11h-2l3 -8h-2l4 ${19 - h} 4 ${h - 19}h-2l4 8h-2l4 11Z`;
    }).join(''), { f });
  }
  S.path('M0 174Q69 153 127 174T229 185Q254 182 309 207L380 285H0Z', { f: '#9dc878' });
  S.path('M0 186Q53 171 133 185T249 198L298 207L367 268H0Z', { f: '#e7b878' });
  S.path('M0 201Q63 190 119 210T232 219T318 235L432 302H12Q0 302 0 290Z', { f: '#c3895d' });
  S.path('M0 256Q68 235 159 255T341 258L420 302H12Q0 302 0 290Z', { f: '#93674f' });
  S.path('M0 222Q68 210 139 230T307 235L366 251Q263 286 126 248Q65 231 0 247Z', { f: '#9ae4eb' });
  S.path('M0 278Q64 256 156 278T321 281M12 202h9M189 291h50', { s: '#f5ce97', w: 2, o: 0.58 });
  S.path('M279 196H480V290Q480 302 468 302H389C332 282 327 206 279 196Z', { f: '#168eb7' });
  S.path('M278 196H480V223Q403 215 327 230L311 216Z', { f: '#3fc3d0' });
  S.path('M335 252Q396 233 480 247V290Q480 302 468 302H389Q363 292 335 252Z', { f: '#126d9c' });
  S.path('M315 204h32m13 9h19m35 -6h42m-13 14h25m-98 12h14m19 29h19m-19 12h46M287 196H480', { s: '#c2f9f9', w: 1.7 });
  S.path('M148 113C139 149 196 150 169 164C130 185 235 171 249 189Q265 203 289 209L322 212Q278 202 259 185C239 166 160 176 178 165C207 145 145 141 148 113Z', { f: '#7feef8', s: '#207d9f', w: 1.1 });
  const cloud = (x, y, f) => {
    S.path(`M${x} ${y}a12 12 0 0 1 0 -24a19 19 0 0 1 36 -7a14 14 0 0 1 23 10a11 11 0 0 1 2 21Z`, { f });
    S.path(`M${x - 10} ${y - 6}q19 0 22 -5q9 8 23 3q12 -6 17 1l18 -2q-1 9 -9 9H${x}Z`, { f: '#4f8caa', o: 0.24 });
  };
  cloud(87, 62, '#f9fdff');
  cloud(304, 76, '#fff');
  S.path(range(10, i => `M${85 + i * 7} ${67 + (i % 2) * 5}l-4 10`).join(''), { s: sea, w: 1.8 });
  const arrow = (d, x, y, t, f) => {
    S.path(d, { s: f, w: 2.4 });
    S.path(S.head([x - Math.cos(t), y - Math.sin(t)], [x, y], 8), { f });
  };
  arrow('M287 45Q241 32 185 41', 178, 42, 3, ink);
  arrow('M400 186C370 157 426 136 398 103', 394, 98, -2.2, air);
  arrow('M440 186C417 161 463 141 439 114', 435, 109, -2.2, air);
  arrow('M38 137Q26 120 44 98', 48, 93, -0.9, fresh);
  arrow('M178 155C185 171 149 170 180 175L223 177', 230, 178, 0.08, sea);
  arrow('M108 183L117 218', 119, 225, 1.3, ink);
  arrow('M126 234Q208 261 324 245', 332, 244, -0.12, sea);
  const label = (x, y, zh, en, f = ink) => S.text(x, y, tr(zh, en), { z: 13.5, b: 700, f });
  label(232, 21, '水汽输送', 'Vapour transport');
  label(315, 91, '凝结', 'Condensation');
  label(119, 47, '降水', 'Rainfall', sea);
  label(55, 82, '蒸腾', 'Transpiration', fresh);
  label(312, 157, '地表径流', 'Runoff', sea);
  S.path('M289 164L254 187', { s: ink, w: 1.2 });
  label(425, 90, '蒸发', 'Evaporation', air);
  label(58, 205, '下渗', 'Infiltration');
  label(225, 275, '地下径流', 'Groundwater flow', '#fff');
});
pic(
  'volcano 火山 火山结构 火山剖面',
  S => {
    S.path('M0 230H360V300H0Z', { f: T.muted.soft, s: C.ink3, w: 1.2 }, [0, 230, 360, 300]);
    S.poly([[20, 230], [158, 60], [202, 60], [340, 230]], { ...q(T.warn, 2), j: 1 });
    S.path('M52 230L161 84M84 230L164 110M308 230L199 84M276 230L196 110', { s: T.warn.line, w: 1.5 });
    S.path(
      'M106 322C106 286 146 278 168 262L172 60H188L192 262C214 278 254 286 254 322C254 344 106 344 106 322Z',
      q(T.accent, 2.2), [106, 60, 254, 340]
    );
    S.path('M178 190L250 134L256 142L184 200Z', q(T.accent, 1.6));
    S.path(
      'M150 58C146 34 118 34 122 12C126 -12 160 -14 170 -2C182 -22 222 -18 224 6C248 8 244 38 214 36C212 46 208 52 206 58Z',
      { f: C.paper, s: C.ink2, w: 1.8 }, [118, -20, 246, 58]
    );
    S.path('M190 60C206 74 214 100 236 118C244 126 256 128 266 140', { s: T.accent.line, w: 6 });
  },
  [
    ['火山灰', 'ash cloud', 140, 14], ['火山口', 'crater', 174, 62, 'l'], ['熔岩与灰层', 'lava and ash layers', 98, 176],
    ['岩浆房', 'magma chamber', 134, 318], ['熔岩流', 'lava flow', 240, 122], ['侧火山口', 'side vent', 252, 138, 'r'],
    ['火山通道', 'conduit', 184, 224, 'r']
  ]
);
pic('plates platetectonics platemotion 板块 板块运动 板块边界 板块构造', S => {
  const W = 168, G = 26,
    names = [
      ['张裂边界', 'Divergent', '海岭、裂谷', 'ridges, rifts'],
      ['碰撞边界', 'Convergent', '海沟、火山、山脉', 'trenches, volcanoes, ranges'], ['平移边界', 'Transform', '地震', 'earthquakes']
    ];
  range(3, i => {
    const x = i * (W + G);
    S.rect(x, 60, W, 74, { f: T.accent.soft });
    S.text(x + W / 2, 158, tr(names[i][0], names[i][1]), { b: 700, z: 14 });
    S.text(x + W / 2, 177, tr(names[i][2], names[i][3]), { z: 12, f: C.ink2 });
  });
  S.path('M0 52H70L80 92H0Z', q(T.info, 1.8), [0, 52, 80, 92]);
  S.path(`M${W} 52H98L88 92H${W}Z`, q(T.info, 1.8));
  S.path('M84 134V60M84 60l-7 -12M84 60l7 -12', { s: T.accent.line, w: 5 });
  S.line([[52, 34], [14, 34]], { s: C.head, w: 2.2, e: 10 });
  S.line([[116, 34], [154, 34]], { s: C.head, w: 2.2, e: 10 });
  const a = W + G;
  S.path(`M${a} 62H${a + 78}L${a + 130} 128L${a + 112} 134L${a + 66} 88H${a}Z`, q(T.info, 1.8));
  S.path(
    `M${a + W} 46H${a + 118}L${a + 106} 26L${a + 92} 48L${a + 82} 60L${a + 104} 92H${a + W}Z`, q(T.ok, 1.8),
    [a + 82, 26, a + W, 92]
  );
  S.path(`M${a + 107} 88V30`, { s: T.accent.line, w: 2.6 });
  S.line([[a + 14, 42], [a + 56, 42]], { s: C.head, w: 2.2, e: 10 });
  S.line([[a + W - 6, 32], [a + W - 38, 32]], { s: C.head, w: 2.2, e: 10 });
  const b = 2 * (W + G);
  S.poly([[b, 56], [b + 82, 56], [b + 100, 92], [b, 92]], { ...q(T.info, 1.8), j: 1 });
  S.poly([[b + 86, 50], [b + W, 50], [b + W, 92], [b + 106, 92]], { ...q(T.ok, 1.8), j: 1 });
  S.line([[b + 44, 66], [b + 44, 86]], { s: C.head, w: 2.2, e: 9 });
  S.line([[b + 134, 84], [b + 134, 62]], { s: C.head, w: 2.2, e: 9 });
});
pic('fault faults 断层 断层类型', S => {
  const G = 176,
    names = [
      ['正断层', 'Normal', '上盘下降，受拉张', 'hanging wall drops: pulled'],
      ['逆断层', 'Reverse', '上盘上升，受挤压', 'hanging wall rises: squeezed'],
      ['平移断层', 'Strike-slip', '水平错动', 'slides sideways']
    ];
  range(3, i => {
    const x = i * G, dy = i === 0 ? 20 : i === 1 ? -20 : 0,
      stripes = (x1, x2, s1, s2, d) => [18, 38].map(h => `M${P(x1 + s1 * h, 30 + h + d)}H${P(x2 + s2 * h)}`).join('');
    if (i < 2) {
      S.path(`M${x} 30H${x + 58}L${x + 88} 96H${x}Z`, q(T.warn, 1.8), [x, 30, x + 88, 96]);
      S.path(stripes(x, x + 58, 0, 30 / 66, 0), { s: T.warn.line, w: 1.6 });
      S.path(`M${x + 62} ${30 + dy}H${x + 148}V${96 + dy}H${x + 92}Z`, q(T.info, 1.8), [
        x + 62, 30 + dy, x + 148, 96 + dy
      ]);
      S.path(
        [18, 38].map(h => `M${P(x + 62 + 30 / 66 * h, 30 + h + dy)}H${x + 148}`).join(''), { s: T.info.line, w: 1.6 }
      );
      S.line(
        [[x + 118, 63 + dy - (dy > 0 ? 24 : -24)], [x + 118, 63 + dy + (dy > 0 ? 18 : -18)]],
        { s: T.accent.line, w: 2.6, e: 10 }
      );
    } else {
      S.poly([[x, 52], [x + 40, 28], [x + 148, 28], [x + 108, 52]], { ...q(T.warn, 1.8), j: 1 });
      S.poly([[x - 6 + 24, 62], [x - 6 - 16 + 24, 86], [x + 92 + 24 - 8, 86], [x + 148, 62]], {
        ...q(T.info, 1.8), j: 1
      });
      S.line([[x + 50, 40], [x + 100, 40]], { s: T.accent.line, w: 2.6, e: 10 });
      S.line([[x + 96, 74], [x + 46, 74]], { s: T.accent.line, w: 2.6, e: 10 });
    }
    S.text(x + 74, 138, tr(names[i][0], names[i][1]), { b: 700, z: 14 });
    S.text(x + 74, 156, tr(names[i][2], names[i][3]), { z: 12, f: C.ink2 });
  });
});
pic('front coldfront warmfront weatherfront 锋面 冷锋 暖锋 天气系统', S => {
  const P1 = (x, cold) => {
    const c = T.info, w = T.accent;
    S.rect(x, 0, 230, 130, { f: w.soft });
    if (cold)
      S.path(`M${x} 130V24C${x + 60} 26 ${x + 116} 60 ${x + 138} 130Z`, q(c, 2));
    else
      S.path(`M${x + 230} 130V34C${x + 170} 52 ${x + 110} 92 ${x + 82} 130Z`, q(c, 2));
    S.path(`M${x} 130H${x + 230}`, { s: C.head, w: 2 });
    S.text(x + (cold ? 48 : 192), 104, tr('冷空气', 'cold air'), { b: 700, f: c.text });
    S.text(x + (cold ? 188 : 42), 104, tr('暖空气', 'warm air'), { b: 700, f: w.text });
    const cx = x + (cold ? 128 : 150), cy = cold ? 26 : 24;
    S.path(
      `M${cx - 34} ${cy + 12}a13 13 0 0 1 2 -26a20 20 0 0 1 36 -6a15 15 0 0 1 26 12a10 10 0 0 1 2 20Z`,
      { f: C.sheet, s: C.ink2, w: 1.7 }
    );
    S.path(range(5, i => `M${cx - 22 + i * 13} ${cy + 18}l-5 14`).join(''), { s: c.line, w: 1.8 });
    if (cold) {
      S.line([[x + 26, 76], [x + 78, 76]], { s: c.line, w: 2.4, e: 9 });
      S.line([[x + 158, 92], [x + 146, 52]], { s: w.line, w: 2.4, e: 9 });
    } else {
      S.line([[x + 74, 98], [x + 124, 66]], { s: w.line, w: 2.4, e: 9 });
    }
  };
  P1(0, true);
  P1(262, false);
  [
    [115, tr('冷锋', 'Cold front'), tr('冷空气主动，雨在锋后，短而急', 'short, heavy rain behind it')],
    [377, tr('暖锋', 'Warm front'), tr('暖空气爬升，雨在锋前，久而缓', 'long, gentle rain ahead of it')]
  ].forEach(([x, name, what]) => {
    S.text(x, 150, name, { b: 700, z: 13.5 });
    S.text(x, 169, what, { z: 12.5, f: C.ink2 });
  });
});
pic('seabreeze thermalcirculation landbreeze 热力环流 海陆风 海风', S => {
  [[0, true], [256, false]].forEach(([x, day]) => {
    S.rect(x, 120, 112, 22, q(T.ok, 1.6));
    S.rect(x + 112, 120, 112, 22, q(T.info, 1.6));
    S.text(x + 56, 131, tr('陆地', 'land'), { z: 12, b: 700, f: T.ok.text });
    S.text(x + 168, 131, tr('海洋', 'sea'), { z: 12, b: 700, f: T.info.text });
    const L = x + 46, R = x + 178, up = day ? L : R, dn = day ? R : L;
    S.line([[up, 106], [up, 30]], { s: T.accent.line, w: 2.6, e: 10 });
    S.line([[dn, 30], [dn, 106]], { s: T.info.line, w: 2.6, e: 10 });
    S.line(day ? [[L + 12, 20], [R - 12, 20]] : [[R - 12, 20], [L + 12, 20]], { s: C.ink2, w: 2, e: 9 });
    S.line(day ? [[R - 14, 104], [L + 14, 104]] : [[L + 14, 104], [R - 14, 104]], { s: C.head, w: 3, e: 11 });
    S.text(x + 112, 88, day ? tr('海风', 'sea breeze') : tr('陆风', 'land breeze'), { b: 700, z: 14 });
    S.text(up + (day ? -8 : 8), 66, tr('热，上升', 'warm, rises'), { t: 0, z: 11.5, a: day ? 'r' : 'l', f: T.accent.text });
    S.text(
      x + 112, 162, day ? tr('白天：陆地热得快', 'Day: land heats faster') : tr('夜晚：陆地冷得快', 'Night: land cools faster'),
      { b: 600, z: 13 }
    );
    if (day)
      S.circle(x + 112, -8, 11, q(T.warn, 1.8));
    else
      S.path(`M${x + 116} -20a12 12 0 1 0 8 20a10 10 0 0 1 -8 -20Z`, q(T.violet, 1.6), [x + 104, -20, x + 126, 4]);
  });
});

/* -------------------------------------------------------------------- sky */
// The night side stays dark on both paper and dark themes. The same
// globe and sunlight key are used for the orbit and the shadow diagrams.
const sky = '#10243f', stars = '#f2f7ff', dim = '#b2c9e0', day = '#ffcd70';
function globe(S, x, y, r) {
  S.circle(x, y, r, { f: '#3198d1', s: '#9ee5ff', w: 1.3 });
  S.tag(`transform="translate(${P(x, y)}) scale(${r / 24})"`, () => {
    S.path('M-22 -8L-17 -15L-10 -20L-4 -17L-5 -11L-10 -10L-9 -7L-13 -3L-10 0L-15 1Z M-12 1L-6 3L-4 6L0 7L-4 13L-9 19L-10 11L-14 7Z M0 -10L6 -17L12 -18L19 -12L22 -6L17 -7L12 -4L10 0L7 -6L2 -5Z M1 -4L8 -3L11 1L15 1L10 8L7 14L4 11L3 5L-2 3L-3 -1Z', { f: '#85d7ac' });
    S.path('M-14 -17Q-7 -12 2 -17M8 17Q14 14 16 10M-19 -5Q-15 -3 -12 -6', { s: '#dcf7ff', w: 2, o: 0.83 });
  });
}
function sunlight(S, x, y, r) {
  S.circle(x, y, r * 1.27, { f: day, o: 0.12 });
  S.circle(x, y, r * 1.12, { f: day, o: 0.25 });
  S.circle(x, y, r, { f: '#ffb346' });
  S.circle(x - r * 0.12, y - r * 0.09, r * 0.83, { f: day });
}
/** Lit part of a disc; phase 0 new, 0.5 full. */
const moon = (S, x, y, r, p) => {
  const k = Math.cos(2 * Math.PI * p), right = p < 0.5;
  S.circle(x, y, r, { f: '#293f5e', s: '#7592b0', w: 1 });
  if (p > 0 && p < 1) {
    const rx = Math.abs(k) * r;
    S.path(
      `M${P(x, y - r)}A${r} ${r} 0 0 ${+right} ${P(x, y + r)}A${P(rx, r)} 0 0 ${(k > 0) === right ? 0 : 1} ${P(x, y - r)}Z`,
      { f: '#fff1cd' }
    );
  }
  if (r >= 16) {
    S.path(`M${P(x - 6, y - 2)}a5 5 0 1 0 0 -10a5 5 0 0 0 0 10M${P(x + 3, y + 5)}a4 4 0 1 0 7 -2a4 4 0 1 0 -7 2M${P(x - 6, y + 8)}h3`, { f: '#797568', o: 0.24 });
  }
};
const PHASE = [
  ['新月', 'new moon', '初一'], ['上蛾眉月', 'waxing crescent', '初四'], ['上弦月', 'first quarter', '初八'],
  ['盈凸月', 'waxing gibbous', '十一'], ['满月', 'full moon', '十五'], ['亏凸月', 'waning gibbous', '十九'],
  ['下弦月', 'last quarter', '廿三'], ['下蛾眉月', 'waning crescent', '廿六']
];
pic('moonphases moonphase lunarphases 月相 月相变化 月相成因', S => {
  S.rect(-194, -180, 458, 360, { f: sky, r: 12 });
  S.circle(0, 0, 102, { f: '#153254' });
  S.circle(0, 0, 78, { s: '#7094b1', w: 1, d: '3 5' });
  globe(S, 0, 0, 25);
  S.path('M0 -25A25 25 0 0 0 0 25Z', { f: sky, o: 0.55 });
  S.text(0, 41, tr('地球', 'Earth'), { z: 12, b: 650, f: stars });
  const spokes = [];
  range(8, i => {
    const a = -i * Math.PI / 4, X = Math.cos(a), Y = Math.sin(a);
    spokes.push(`M${P(91 * X, 91 * Y)}L${P(109 * X, 109 * Y)}`);
    moon(S, 78 * X, 78 * Y, 10, 0.25);
    moon(S, 134 * X, 134 * Y, 19, i / 8);
    S.text(134 * X, 134 * Y + (Y < -0.1 ? -31 : 32), tr(PHASE[i][0], PHASE[i][1]),
      { f: stars, b: 600, z: 13 });
  });
  S.path(spokes.join(''), { s: dim, w: 1, d: '2 4' });
  S.path('M264 -130Q179 0 264 130Z', { f: day, o: 0.12 });
  S.path('M264 -100Q205 0 264 100Z', { f: day, o: 0.24 });
  S.path('M264 -82Q224 0 264 82Z', { f: day });
  range(5, i => S.line([[233, -48 + i * 24], [177, -48 + i * 24]], { s: day, w: 1.7, e: 8 }));
  S.text(198, -70, tr('太阳光', 'Sunlight'), { b: 700, f: day });
  facts(S, [
    [tr('内圈', 'Inner ring'), tr('从太空看，总有一半被照亮', 'from space: always half lit')],
    [tr('外圈', 'Outer ring'), tr('从地球看到的样子', 'as seen from Earth')]
  ]);
});
pic('seasons 四季 四季成因 四季变化 地球公转', S => {
  const A = 190, B = 78;
  S.ellipse(0, 0, A, B, { s: C.rule2, w: 1.5, d: '5 5' });
  sunlight(S, 0, 0, 25);
  S.text(0, 0, tr('太阳', 'Sun'), { b: 700, f: '#71360a' });
  [
    [180, '夏至 6月21日', 'June 21', '北半球夏', 'summer in the north'], [90, '秋分 9月23日', 'Sept 23', '', ''],
    [0, '冬至 12月22日', 'Dec 22', '北半球冬', 'winter in the north'], [270, '春分 3月21日', 'March 21', '', '']
  ].forEach(([g, zh, en, n, e]) => {
    const x = A * Math.cos(rad(g)), y = B * Math.sin(rad(g)), r = 21, toSun = Math.atan2(-y, -x), t = rad(23.5);
    globe(S, x, y, r);
    S.path(
      `M${P(x + r * Math.cos(toSun + Math.PI / 2), y + r * Math.sin(toSun + Math.PI / 2))}A${r} ${r} 0 0 1 ${P(x + r * Math.cos(toSun - Math.PI / 2), y + r * Math.sin(toSun - Math.PI / 2))}Z`,
      { f: sky, o: 0.6 }
    );
    const u = [Math.sin(t), -Math.cos(t)];
    S.line([[x - u[0] * 32, y - u[1] * 32], [x + u[0] * 32, y + u[1] * 32]], { s: T.accent.line, w: 2 });
    S.path(
      `M${P(x - r * Math.cos(t), y - r * Math.sin(t))}Q${P(x - u[0] * 6, y - u[1] * 6)} ${P(x + r * Math.cos(t), y + r * Math.sin(t))}`,
      { s: T.info.line, w: 1.4 }
    );
    const side = g === 0 ? 1 : g === 180 ? -1 : 0, ly = y + (y > 0.1 || side ? 48 : -48);
    S.text(x + side * 18, ly, tr(zh, en), { b: 700 });
    if (n) S.text(x + side * 18, ly + 17, tr(n, e), { z: 12, f: C.ink2 });
  });
  [[135], [45], [-45], [-135]].forEach(([g]) => {
    const p = t => [A * Math.cos(rad(t)), B * Math.sin(rad(t))];
    S.path(S.head(p(g + 4), p(g - 4), 9), { f: C.ink3 });
  });
  facts(S, [[
    tr('原因', 'Cause'), tr('地轴始终倾斜 23.5° 指向同一方向，不是离太阳远近', 'the axis keeps its 23.5° tilt; distance is not the cause')
  ]]);
});
const PLANETS = [
  ['水星', 'Mercury', 0.39, 0.38], ['金星', 'Venus', 0.72, 0.95], ['地球', 'Earth', 1, 1], ['火星', 'Mars', 1.52, 0.53],
  ['木星', 'Jupiter', 5.2, 11.2], ['土星', 'Saturn', 9.58, 9.45], ['天王星', 'Uranus', 19.2, 4],
  ['海王星', 'Neptune', 30.1, 3.88]
];
pic('solarsystem planets 太阳系 八大行星 行星', (S, o) => {
  const mark = list(o.mark ?? []).map(fold);
  const centers = [52, 92, 134, 174, 247, 332, 413, 461];
  const pigments = ['#b5aba2', '#ffca7a', '#51b3d8', '#f37e56', '#f6d4b1', '#efc589', '#85e0e7', '#649eff'];
  S.rect(-12, -112, 512, 224, { f: sky, r: 12 });
  S.path('M-12 -99Q62 0 -12 99Z', { f: '#884d2a' });
  S.path('M-12 -91Q51 0 -12 91Z', { f: '#ff9f32' });
  S.path('M-12 -83Q41 0 -12 83Z', { f: day });
  S.text(0, 0, tr('太阳', 'Sun'), { b: 700, f: '#73330c', t: -90 });
  // Separate the two halves of the rings so the back half is occluded.
  PLANETS.forEach(([zh, en, au, d], i) => {
    const r = 4 + 8.4 * Math.sqrt(d), x = centers[i], up = i % 2 ? -1 : 1;
    const on = mark.some(k => fold(zh).includes(k) || fold(en).includes(k));
    S.path(`M${x - 7} -112q14 112 0 224`, { s: '#25405e', w: 1 });
    S.path(`M${x} ${up * (r + 6)}V${up * 57}`, { s: on ? day : '#7294b4', w: 1 });
    if (on) S.circle(x, 0, r + 4, { s: day, w: 2 });
    if (i === 5) S.ellipse(x, 0, 49, 10, { t: -15, s: '#b69472', w: 5 });
    if (i === 2) globe(S, x, 0, r);
    else {
      S.circle(x, 0, r, { f: pigments[i] });
      if (i === 4) {
        S.path('M225 -21q22 8 44 1M218 -11q28 9 58 2M219 10q27 8 56 3M228 22q17 5 38 1', { s: '#bb7458', w: 5 });
        S.path('M217 -2q34 8 60 2M221 -15q22 8 52 3', { s: '#fff2d3', w: 3 });
        S.ellipse(258, 10, 8, 4.5, { f: '#b55841', s: '#ffe7bd', w: 1.4 });
      }
      if (i === 5) S.path('M307 -11q27 7 50 0M305 -2q29 6 54 0M312 16q19 6 40 0', { s: '#d59d62', w: 4 });
      if (i === 7) S.path('M444 -7q17 4 34 1M445 9q14 3 29 0', { s: '#4373c8', w: 3.5 });
      S.path(`M${P(x, -r)}A${P(r, r)} 0 0 1 ${P(x, r)}A${P(r * 0.61, r)} 0 0 0 ${P(x, -r)}Z`, { f: '#142346', o: 0.45 });
    }
    if (i === 5) {
      S.path('M284.7 12.7A49 10 -15 0 0 379.3 -12.7', { s: '#f6dbad', w: 5 });
      S.path('M284.7 12.7A49 10 -15 0 0 379.3 -12.7', { s: '#a5805a', w: 1.1 });
    }
    S.text(x, up * 71, tr(zh, en), { b: 700, z: 13.5, f: on ? day : stars });
    S.text(x, up * 90, `${au} AU`, { z: 12, f: dim });
  });
  S.path(range(24, k => `M${P(192 + (k * 7) % 13, -92 + k * 8)}h1.2`).join(''), { s: '#9e9a91', w: 2 });
  facts(S, [
    [tr('大小', 'Size'), tr('按比例压缩过，木星直径其实是地球的 11 倍', 'compressed; Jupiter is really 11 Earths wide')],
    ['1 AU', tr('日地距离，约 1.5 亿 km', 'Earth–Sun distance, about 150 million km')]
  ]);
});
pic('spectrum emspectrum electromagneticspectrum light 电磁波谱 光谱 可见光', S => {
  const B = [
      ['无线电波', 'radio', '> 1 m', T.info], ['微波', 'microwave', '1 mm–1 m', T.teal],
      ['红外线', 'infrared', '760 nm–1 mm', T.accent], ['可见光', 'visible', '380–760 nm', null],
      ['紫外线', 'ultraviolet', '10–380 nm', T.violet], ['X 射线', 'X-ray', '0.01–10 nm', T.warn],
      ['γ 射线', 'gamma', '< 0.01 nm', T.danger]
    ],
    W = 78, hue = [0, 28, 55, 130, 190, 225, 275];
  let d = 'M0 -34';
  const N = 546;
  let ph = 0;
  for (let x = 0; x <= N; x += 2) {
    ph += 0.12 * 2 ** (x / N * 3.4);
    d += `L${x} ${(-34 - 15 * Math.sin(ph)).toFixed(1)}`;
  }
  S.path(d, { s: C.ink2, w: 1.3 }, [0, -50, N, -18]);
  B.forEach(([zh, en, r, t], i) => {
    const x = i * W;
    if (t)
      S.rect(x, 0, W, 40, { f: t.soft, s: t.line, w: 1.3 });
    else
      hue.forEach((h, k) => S.rect(x + k * W / 7, 0, W / 7 + 0.4, 40, { f: `hsl(${h} 62% 55%)` }));
    S.text(x + W / 2, 20, tr(zh, en), { b: 700, z: tr('中', 'e') === 'e' ? 12 : 13, f: t ? t.text : '#fff' });
    S.text(x + W / 2, 54, r, { z: 11, f: C.ink2 });
  });
  S.path(`M${3 * W} 64L60 92M${4 * W} 64L486 92`, { s: C.ink3, w: 1, d: '3 3' });
  hue.forEach((h, k) => {
    const x = 60 + k * 426 / 7;
    S.rect(x, 92, 426 / 7 + 0.4, 26, { f: `hsl(${h} 62% 55%)` });
    S.text(
      x + 30, 130,
      tr(
        ...[
          ['红', 'red'], ['橙', 'orange'], ['黄', 'yellow'], ['绿', 'green'], ['青', 'cyan'], ['蓝', 'blue'], ['紫', 'violet']
        ][k]
      ),
      { z: 12, b: 600 }
    );
  });
  S.line([[0, -62], [N, -62]], { s: C.ink3, w: 1.4, e: 9 });
  S.text(N / 2, -74, tr('波长变短，频率变高，能量变大', 'shorter waves, higher frequency, more energy'), { z: 12.5, b: 600 });
});
pic('eclipse solareclipse lunareclipse 日食 月食 日月食', S => {
  S.rect(-58, -77, 480, 297, { f: sky, r: 12 });
  S.path('M-38 72H402', { s: '#35516f', w: 1 });
  const E = (y, solar) => {
    const ex = 275, mx = solar ? 193 : 356;
    // Rays start on opposite limbs of the sun. A narrower cone of
    // umbra and a wider penumbra make the order of the bodies readable.
    const x = solar ? mx : ex, r = solar ? 10 : 24, end = solar ? ex - 20 : 400;
    const slope = (r - 34) / x, inner = r + (end - x) * slope, outer = r + (end - x) * (r + 34) / x;
    S.poly([[x, y - r], [end, y - outer], [end, y + outer], [x, y + r]], { f: '#405776' });
    S.poly([[x, y - r], [end, y - inner], [end, y + inner], [x, y + r]], { f: '#030c1c' });
    S.path(`M0 ${y - 34}L${P(end, y - inner)}M0 ${y + 34}L${P(end, y + inner)}`, { s: day, w: 1.1 });
    sunlight(S, 0, y, 34);
    globe(S, ex, y, 24);
    S.path(`M275 ${y - 24}a24 24 0 0 1 0 48Z`, { f: sky, o: 0.69 });
    if (solar) S.circle(252, y, 3.2, { f: '#070e22' });
    S.circle(mx, y, 10, { f: solar ? '#aebcd0' : '#ba6655', s: solar ? stars : '#ec9273', w: 1.2 });
    S.text(0, y, tr('太阳', 'Sun'), { b: 700, f: '#723608' });
    S.text(ex, y - 40, tr('地球', 'Earth'), { b: 600, f: stars });
    S.text(mx, y - 39, tr('月球', 'Moon'), { b: 600, f: stars });
    S.text(65, y - 43, solar ? tr('日食', 'Solar eclipse') : tr('月食', 'Lunar eclipse'), { a: 'l', b: 700, z: 17, f: day });
    S.text(65, y + 45, solar ? tr('新月时，月影落在地球上', 'At new moon, the Moon can cast a shadow on Earth.')
      : tr('满月时，月球走进地球的影子', 'At full moon, the Moon can enter Earth’s shadow.'), { a: 'l', z: 13, f: stars });
  };
  E(0, true);
  E(145, false);
  facts(S, [[
    tr('不按比例', 'Not to scale'), tr('因为月球轨道倾斜约 5°，所以不是每月都发生', 'the Moon’s orbit is tilted 5°, so it is not monthly')
  ]]);
});
pic('tides tide 潮汐 大潮 小潮', S => {
  [[0, true], [300, false]].forEach(([x, spring]) => {
    S.ellipse(x + 60, 0, spring ? 47 : 40, spring ? 29 : 37, { f: T.info.soft, s: T.info.line, w: 1.8 });
    S.circle(x + 60, 0, 24, q(T.ok, 1.8));
    S.text(x + 60, 0, tr('地球', 'Earth'), { z: 11.5, b: 700, f: T.ok.text });
    const m = spring ? [x + 134, 0] : [x + 60, -78];
    S.circle(...m, 10, { f: C.sheet, s: C.ink2, w: 1.8 });
    S.text(m[0] + (spring ? 0 : 17), m[1] + (spring ? -20 : 0), tr('月球', 'Moon'), { z: 12, a: spring ? 'm' : 'l' });
    S.path(`M${x + 208} -34A60 60 0 0 0 ${x + 208} 34`, q(T.warn, 2), [x + 196, -34, x + 208, 34]);
    S.text(x + 214, 0, tr('太阳', 'Sun'), { a: 'l', z: 12, b: 600, f: T.warn.text });
    S.text(
      x + 100, 68,
      spring ? tr('大潮：日、地、月成一线', 'Spring tide: all in one line') : tr('小潮：日月成直角', 'Neap tide: at a right angle'),
      { b: 700, z: 13 }
    );
    S.text(
      x + 100, 86, spring ? tr('新月、满月时', 'at new and full moon') : tr('上弦、下弦时', 'at the quarters'), { z: 12, f: C.ink2 }
    );
  });
});
pic('osi osimodel tcpip networklayers 网络分层 OSI模型 七层模型 网络协议分层', S => {
  const L = [
      ['应用层', 'Application', 'HTTP DNS SMTP', '报文', 'data'],
      ['表示层', 'Presentation', tr('加密 压缩 编码', 'encrypt, encode'), '', ''],
      ['会话层', 'Session', tr('建立与保持会话', 'keep sessions'), '', ''], ['传输层', 'Transport', 'TCP UDP', '段', 'segment'],
      ['网络层', 'Network', 'IP ICMP', '包', 'packet'], ['数据链路层', 'Data link', 'Ethernet Wi-Fi', '帧', 'frame'],
      ['物理层', 'Physical', tr('电缆 光纤 无线电', 'cable, fibre, radio'), '比特', 'bits']
    ],
    H = 34;
  L.forEach(([zh, en, ex, u, ue], i) => {
    const t = [T.info, T.info, T.info, T.accent, T.teal, T.warn, T.warn][i], y = i * (H + 4);
    S.rect(0, y, 154, H, { ...q(t, 1.5), r: 6 });
    S.text(14, y + H / 2, 7 - i, { b: 700, f: t.text });
    S.text(28, y + H / 2, tr(zh, en), { a: 'l', b: 700, f: t.text });
    S.text(168, y + H / 2, ex, { a: 'l', z: 12.5, f: C.ink2 });
    if (u) S.text(312, y + H / 2, tr(u, ue), { b: 600 });
  });
  [
    [0, 3, '应用层', 'Application', T.info], [3, 1, '传输层', 'Transport', T.accent], [4, 1, '网际层', 'Internet', T.teal],
    [5, 2, '网络接口层', 'Link', T.warn]
  ].forEach(([a, n, zh, en, t]) => {
    S.rect(352, a * (H + 4), 108, n * (H + 4) - 4, { ...q(t, 1.5), r: 6 });
    S.text(406, a * (H + 4) + (n * (H + 4) - 4) / 2, tr(zh, en), { b: 700, f: t.text });
  });
  S.text(77, -14, 'OSI', { b: 700, f: C.ink2 });
  S.text(312, -14, tr('数据单位', 'unit'), { z: 12, f: C.ink2 });
  S.text(406, -14, 'TCP/IP', { b: 700, f: C.ink2 });
});
/** Orthographic globe turned towards the first place. */
kinds.globe = {
  names: 'globe latlong latitude longitude 经纬 经纬度 地球仪 经纬网'.split(' '),
  draw: (d, o, S) => {
    if (!Array.isArray(d) && opt(o, 'latitude', 'lat', '纬度') !== undefined
        && opt(o, 'longitude', 'lon', 'lng', '经度') !== undefined)
      d = [[opt(o, 'latitude', 'lat', '纬度'), opt(o, 'longitude', 'lon', 'lng', '经度')]];
    const CITY = {
        北京: [39.9, 116.4], beijing: [39.9, 116.4], 上海: [31.2, 121.5], 广州: [23.1, 113.3], 伦敦: [51.5, -0.1],
        london: [51.5, -0.1], 纽约: [40.7, -74], newyork: [40.7, -74], 东京: [35.7, 139.7], tokyo: [35.7, 139.7],
        悉尼: [-33.9, 151.2], sydney: [-33.9, 151.2], 巴黎: [48.9, 2.35], paris: [48.9, 2.35], 莫斯科: [55.8, 37.6],
        开罗: [30, 31.2], 新加坡: [1.35, 103.8], 旧金山: [37.8, -122.4], 里约热内卢: [-22.9, -43.2]
      },
      coord = v => { const n = num(v); return isNum(n) ? n * (/[sw南西]/i.test(str(v)) ? -1 : 1) : null; },
      one = e => {
        if (typeof e === 'string' && CITY[fold(e)]) return [e, ...CITY[fold(e)]];
        if (Array.isArray(e)) {
          const n = e.filter(v => isNum(coord(v)) && !CITY[fold(v)]);
          return [str(e.find(v => !isNum(coord(v))) ?? ''), coord(n[0]), coord(n[1])];
        }
        return isObj(e) ? [str(e), coord(opt(e, 'lat', 'latitude')), coord(opt(e, 'lon', 'lng', 'longitude'))] : null;
      },
      src = isObj(d) && !isNum(coord(opt(d, 'lat', 'latitude'))) ? Object.entries(d).map(([k, v]) => [k, ...list(v)])
        : Array.isArray(d) && isNum(coord(d[0])) ? [d]
        : d === true ? []
        : list(Array.isArray(d) ? d : [d]),
      pts = src.map(one).filter(sure(p => p && isNum(p[1]) && isNum(p[2]))).filter(atMost(10)), R = 128,
      lon0 = pts.length ? pts[0][2] - 14 : 100, lat0 = clamp(pts.length ? pts[0][1] * 0.45 : 18, -35, 35),
      a = rad(lat0),
      proj = (la, lo) => {
        const p = rad(la), l = rad(lo - lon0), z = Math.sin(a) * Math.sin(p) + Math.cos(a) * Math.cos(p) * Math.cos(l);
        return [
          R * Math.cos(p) * Math.sin(l), -R * (Math.cos(a) * Math.sin(p) - Math.sin(a) * Math.cos(p) * Math.cos(l)), z
        ];
      },
      trace = (f, n = 61) => {
        let s = '', on = false;
        range(n, i => {
          const [x, y, z] = f(i / (n - 1));
          if (z > 0) { s += `${on ? 'L' : 'M'}${P(x, y)}`; on = true; } else on = false;
        });
        return s;
      };
    S.circle(0, 0, R, { f: T.info.soft, s: T.info.line, w: 2 });
    S.path(
      range(12, i => trace(t => proj(-90 + 180 * t, i * 30))).join('')
        + [-60, -30, 30, 60].map(l => trace(t => proj(l, lon0 - 180 + 360 * t))).join(''),
      { s: T.info.line, w: 0.9, o: 0.5 }
    );
    [
      [0, T.accent, tr('赤道', 'Equator'), 0], [23.5, T.warn, tr('北回归线', 'Tropic of Cancer'), '5 4'],
      [-23.5, T.warn, tr('南回归线', 'Tropic of Capricorn'), '5 4'], [66.5, T.violet, tr('北极圈', 'Arctic Circle'), '3 4']
    ].forEach(([l, t, n, dash]) => {
      S.path(trace(u => proj(l, lon0 - 180 + 360 * u)), { s: t.line, w: l ? 1.5 : 2.2, d: dash });
      const e = range(181).map(i => proj(l, lon0 + i)).filter(p => p[2] > 0).at(-1);
      if (e)
        S.text(
          Math.sqrt(Math.max(0, R * R - Math.max(0, Math.abs(e[1]) - 8) ** 2)) + 8, e[1],
          `${n}${l ? ` ${Math.abs(l)}°` : ' 0°'}`, { a: 'l', z: 12, f: t.text }
        );
    });
    const zero = trace(t => proj(-90 + 180 * t, 0));
    if (zero) S.path(zero, { s: T.teal.line, w: 2 });
    pts.forEach(([n, la, lo], i) => {
      const [x, y, z] = proj(la, lo);
      if (z <= 0) return;
      S.dot(x, y, { r: 5, f: T.accent.line });
      S.label(x, y, n || tr('这里', 'here'), { b: 700, p: i % 2 ? 'sw' : 'nw', f: T.accent.text });
    });
    facts(
      S,
      pts.map(([n, la, lo]) => [
        n || tr('位置', 'Place'),
        `${Math.abs(la).toFixed(1)}°${la >= 0 ? 'N' : 'S'}, ${Math.abs(lo).toFixed(1)}°${lo >= 0 ? 'E' : 'W'}`
      ])
    );
    return true;
  }
};

// The same word also names an axis between two poles; its items say which is meant.
const waves = kinds.spectrum.draw;
kinds.spectrum.draw = (d, o, S, key) =>
  !(opt(o, 'items', 'points', 'at', 'poles') || isObj(d) || (Array.isArray(d) && d.length === 2))
    && waves(d, o, S, key);
