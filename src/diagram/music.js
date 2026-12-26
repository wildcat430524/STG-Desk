/** Music kinds: pitches, chords and scales are spelled by rule; rhythm is drawn to scale. */
import { C, P, TONES, atMost, clamp, facts, fmt, isNum, isObj, list, measureTextWidth, num, of, opt, range, str, sum, sure, toneAt, tr } from './core.js';
import { lcm } from './math.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const LET = 'CDEFGAB', SEMI = [0, 2, 4, 5, 7, 9, 11], ACC = { '#': 1, '♯': 1, b: -1, '♭': -1, x: 2 },
  mod = (a, n) => ((a % n) + n) % n;
const accText = a => (a > 0 ? '♯'.repeat(a) : '♭'.repeat(-a));
/** "F#4" → {l, a, o, midi, step}; octave defaults to 4. */
const pitch = (s, oct = 4) => {
  const m = /^([A-Ga-g])([#♯b♭x]*)(-?\d)?$/.exec(str(s));
  if (!m) return null;
  const l = LET.indexOf(m[1].toUpperCase()), a = sum([...m[2]].map(c => ACC[c])),
    o = m[3] === undefined ? oct : Number(m[3]);
  return note(l, a, o);
};
const note = (l, a, o) => ({ l, a, o, midi: 12 * (o + 1) + SEMI[l] + a, step: o * 7 + l, name: LET[l] + accText(a) });
/** The pitch `semi` semitones and `steps` letters above p, spelled with the right letter. */
const above = (p, steps, semi) => {
  const step = p.step + steps, l = mod(step, 7), o = Math.floor(step / 7);
  return note(l, p.midi + semi - (12 * (o + 1) + SEMI[l]), o);
};
const QUALITY = [
  ['maj7|M7|Δ7?|大七', [[2, 4], [4, 7], [6, 11]], '大七和弦', 'major seventh'],
  ['m7b5|m7♭5|ø7?|半减七?', [[2, 3], [4, 6], [6, 10]], '半减七和弦', 'half-diminished'],
  ['dim7|°7|减七', [[2, 3], [4, 6], [6, 9]], '减七和弦', 'diminished seventh'],
  ['mM7|mmaj7', [[2, 3], [4, 7], [6, 11]], '小大七和弦', 'minor-major seventh'],
  ['m7|min7|-7|小七', [[2, 3], [4, 7], [6, 10]], '小七和弦', 'minor seventh'],
  ['add9', [[2, 4], [4, 7], [8, 14]], '加九和弦', 'added ninth'],
  ['9', [[2, 4], [4, 7], [6, 10], [8, 14]], '九和弦', 'dominant ninth'],
  ['m6', [[2, 3], [4, 7], [5, 9]], '小六和弦', 'minor sixth'], ['6', [[2, 4], [4, 7], [5, 9]], '六和弦', 'sixth'],
  ['7|dom7|属七', [[2, 4], [4, 7], [6, 10]], '属七和弦', 'dominant seventh'],
  ['sus2', [[1, 2], [4, 7]], '挂二和弦', 'suspended second'], ['sus4?|挂四', [[3, 5], [4, 7]], '挂四和弦', 'suspended fourth'],
  ['dim|°|o|减三?', [[2, 3], [4, 6]], '减三和弦', 'diminished'], ['aug|\\+|增三?', [[2, 4], [4, 8]], '增三和弦', 'augmented'],
  ['m|min|minor|-|小三?', [[2, 3], [4, 7]], '小三和弦', 'minor'], ['|M|maj|major|大三?', [[2, 4], [4, 7]], '大三和弦', 'major']
];
function readChord(s) {
  const m = /^([A-G])([#♯b♭]?)\s*(.*?)(?:和弦|\s*chord)?(?:\/([A-G][#♯b♭]?))?$/.exec(str(s));
  if (!m) return null;
  const q = QUALITY.find(([r]) => new RegExp(`^(?:${r})$`).test(m[3]));
  if (!q) return null;
  const root = pitch(m[1] + m[2], 4);
  return {
    root, name: m[1] + m[2].replace('#', '♯').replace('b', '♭') + (/[一-龥]/.test(m[3]) ? '' : m[3]),
    notes: [root, ...q[1].map(([st, se]) => above(root, st, se))], zh: q[2], en: q[3]
  };
}

/** Piano keys from C of octave `lo`; marks are {midi: [label, tone]}. */
function piano(S, x, y, lo, octaves, marks, { w = 22, h = 92, last = false } = {}) {
  const n = octaves * 7 + (last ? 1 : 0), base = 12 * (lo + 1), hits = [], X = i => x + i * w;
  S.rect(x, y, n * w, h, { f: C.sheet, s: C.ink2, w: 1.4, r: 3 });
  range(n, i => {
    const midi = base + 12 * Math.floor(i / 7) + SEMI[i % 7], m = marks[midi];
    if (m) {
      S.rect(X(i) + 0.7, y + 0.7, w - 1.4, h - 1.4, { f: m[1].soft });
      hits.push([X(i) + w / 2, y + h - w * 0.62, m]);
    }
  });
  S.path(range(n - 1, i => `M${P(X(i + 1), y)}v${h}`).join(''), { s: C.ink3, w: 1 });
  const bw = w * 0.62, bh = h * 0.62, black = [];
  range(n - 1, i => {
    const k = i % 7;
    if (k === 2 || k === 6) return;
    const midi = base + 12 * Math.floor(i / 7) + SEMI[k] + 1, m = marks[midi], bx = X(i + 1) - bw / 2;
    if (m) {
      S.rect(bx, y, bw, bh, { f: m[1].line, s: C.ink2, w: 1, l: 'top' });
      hits.push([bx + bw / 2, y + bh - 11, m, true]);
    } else
      black.push(`M${P(bx, y)}h${P(bw)}v${P(bh)}h${P(-bw)}Z`);
  });
  S.path(black.join(''), { f: C.head });
  const z = w > 16 ? 12 : 10.5;
  hits.forEach(([cx, cy, [label, t], dark]) => {
    if (!dark) S.circle(cx, cy, Math.min(10, w * 0.45), { f: t.line });
    if (label && (w > 14 || !dark))
      S.text(cx, cy, label, { z: dark ? Math.min(z, 11) : z, b: 700, f: C.sheet, l: 'plain' });
  });
}
def('keyboard piano pianokeys 钢琴 钢琴键盘 键盘 琴键', (d, o, S) => {
  const s = of(d, o), raw = isObj(d) ? opt(d, 'notes', 'keys', 'mark') ?? Object.keys(d).filter(k => pitch(k)) : d,
    chord = typeof raw === 'string' ? readChord(raw) : null,
    ns = chord ? chord.notes : list(raw === true ? [] : raw).map(q => pitch(q)).filter(sure(Boolean));
  const lo = ns.length ? Math.min(...ns.map(n => Math.floor((n.midi - 12) / 12))) : 4,
    hi = ns.length ? Math.max(...ns.map(n => Math.floor((n.midi - 12) / 12))) : 4, oct = clamp(hi - lo + 1, 1, 4),
    fingers = list(opt(s, 'fingers', 'fingering', '指法') ?? []);
  piano(
    S, 0, 0, lo, oct,
    Object.fromEntries(ns.map((n, i) => [n.midi, [fingers.length ? str(fingers[i]) : n.name, TONES.accent]])),
    { last: true, w: oct > 2 ? 17 : 22 }
  );
  if (!ns.length) range(8, i => S.text(i * 22 + 11, 80, LET[i % 7], { z: 12, b: 600 }));
  facts(S, [
    ns.length > 0 && [tr('音', 'Notes'), ns.map(n => n.name + n.o).join('  ')],
    chord && [chord.name, tr(chord.zh, chord.en)]
  ]);
  return true;
});
def('chord chordprogression progression chords triad 和弦 和弦进行', (d, o, S) => {
  const cs = (Array.isArray(d) ? d : isObj(d) ? Object.keys(d) : String(d).split(/\s*(?:[-–→,，|]|\s)\s*(?=[A-G])/)).map(
    readChord
  )
    .filter(sure(Boolean))
    .filter(atMost(12));
  if (!cs.length) return false;
  if (cs.length === 1) {
    const [c] = cs;
    piano(
      S, 0, 0, 4, 2,
      Object.fromEntries(c.notes.map((n, i) => [n.midi, [n.name, toneAt(i ? (i === 1 ? 1 : i === 2 ? 2 : 3) : 0)]]))
    );
    S.text(154, -20, `${c.name}  ${tr(c.zh, c.en)}`, { b: 700, z: 15 });
    const gaps = c.notes.slice(1).map((n, i) => n.midi - c.notes[i].midi),
      nm = { 2: ['大二度', 'M2'], 3: ['小三度', 'm3'], 4: ['大三度', 'M3'], 5: ['纯四度', 'P4'], 7: ['纯五度', 'P5'] };
    facts(S, [
      [tr('组成音', 'Notes'), c.notes.map(n => n.name).join(' – ')],
      [tr('叠置', 'Stack'), gaps.map(g => (nm[g] ? tr(...nm[g]) : tr(`${g} 个半音`, `${g} semitones`))).join(' + ')]
    ]);
    return true;
  }
  const key = opt(o, 'key', '调') ? pitch(String(opt(o, 'key', '调')).replace(/\s*(大调|小调|major|minor|m$).*/i, '')) : null,
    W = 11, per = cs.length === 4 ? 2 : 3, cw = 14 * W;
  cs.forEach((c, i) => {
    const x = (i % per) * (cw + 18), y = Math.floor(i / per) * 118;
    piano(S, x, y, 4, 2, Object.fromEntries(c.notes.map(n => [n.midi, ['', TONES.accent]])), { w: W, h: 48 });
    S.text(x + cw / 2, y - 15, c.name, { b: 700, z: 15 });
    S.text(x + cw / 2, y + 62, c.notes.map(n => n.name).join(' '), { z: 12, f: C.ink2 });
    if (key) {
      const deg = mod(c.root.midi - key.midi, 12),
        R = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'][deg],
        low = /小|减|minor|dimin/.test(c.zh);
      S.text(
        x + cw / 2 + measureTextWidth(c.name, 15) / 2 + 9, y - 15, low ? R.toLowerCase() : R,
        { a: 'l', z: 13, b: 600, f: TONES.info.text }
      );
    }
  });
  return true;
});
const SCALES = [
  [/harmonic\s*minor|和声小调/i, [2, 1, 2, 2, 1, 3, 1], '和声小调', 'harmonic minor'],
  [/melodic\s*minor|旋律小调/i, [2, 1, 2, 2, 2, 2, 1], '旋律小调', 'melodic minor'],
  [/minor\s*penta|小调五声|羽/i, [3, 2, 2, 3, 2], '小调五声音阶', 'minor pentatonic'],
  [/penta|五声|宫/i, [2, 2, 3, 2, 3], '大调五声音阶', 'major pentatonic'],
  [/blues|布鲁斯|蓝调/i, [3, 2, 1, 1, 3, 2], '布鲁斯音阶', 'blues'], [/dorian|多利亚/i, [2, 1, 2, 2, 2, 1, 2], '多利亚调式', 'Dorian'],
  [/phrygian|弗里几亚/i, [1, 2, 2, 2, 1, 2, 2], '弗里几亚调式', 'Phrygian'],
  [/mixolydian|混合利底亚/i, [2, 2, 1, 2, 2, 1, 2], '混合利底亚调式', 'Mixolydian'],
  [/lydian|利底亚/i, [2, 2, 2, 1, 2, 2, 1], '利底亚调式', 'Lydian'],
  [/locrian|洛克利亚/i, [1, 2, 2, 1, 2, 2, 2], '洛克利亚调式', 'Locrian'],
  [/whole|全音/i, [2, 2, 2, 2, 2, 2], '全音音阶', 'whole tone'], [/chromatic|半音/i, Array(12).fill(1), '半音阶', 'chromatic'],
  [/minor|小调|^m$/i, [2, 1, 2, 2, 1, 2, 2], '自然小调', 'natural minor'], [/./, [2, 2, 1, 2, 2, 2, 1], '大调', 'major']
];
def('musicalscale scale musicscale mode 音阶 调式 大调音阶 小调音阶', (d, o, S) => {
  const text = str(
      isObj(d) ? `${opt(d, 'root', 'tonic', 'key') ?? 'C'} ${opt(d, 'mode', 'name', 'quality') ?? ''}`
        : Array.isArray(d) ? d.join(' ')
        : d
    ),
    m = /^([A-G])([#♯b♭]?)\s*(.*)$/.exec(text.trim());
  if (!m) return false;
  const root = pitch(m[1] + m[2], 4),
    [, steps, zh, en] = SCALES.find(([r]) => r.test(m[3] || 'major')) || SCALES.at(-1), ns = [root];
  let semi = 0;
  steps.forEach((st, i) => {
    semi += st;
    ns.push(
      steps.length === 7 ? above(root, i + 1, semi)
        : (() => {
            const k = mod(root.midi + semi, 12), i7 = SEMI.indexOf(k);
            return i7 >= 0 ? note(i7, 0, Math.floor((root.midi + semi) / 12) - 1)
              : note(SEMI.indexOf(k - 1), 1, Math.floor((root.midi + semi) / 12) - 1);
          })()
    );
  });
  const w = 24,
    x = n => {
      const oct = Math.floor(n.midi / 12) - 5, k = mod(n.midi, 12), i = SEMI.indexOf(k);
      return i >= 0 ? (oct * 7 + i + 0.5) * w : (oct * 7 + SEMI.indexOf(k - 1) + 1) * w;
    };
  piano(
    S, 0, 0, 4, 2,
    Object.fromEntries(ns.map((n, i) => [
      n.midi, [i === steps.length ? '1' : String(i + 1), i % steps.length ? TONES.info : TONES.accent]
    ])),
    { w }
  );
  ns.slice(1).forEach((n, i) => {
    const a = x(ns[i]), b = x(n), half = steps[i] === 1,
      t = half ? TONES.accent : steps[i] === 2 ? TONES.muted : TONES.warn;
    S.path(
      `M${P(a + 2, -5)}Q${P((a + b) / 2, half ? -22 : -28, b - 2, -5)}`, { s: half ? t.line : C.ink3, w: 1.6 },
      [a, -20, b, -5]
    );
    S.text(
      (a + b) / 2, half ? -23 : -27, half ? tr('半', 'H') : steps[i] === 2 ? tr('全', 'W') : tr('一个半', 'W+H'),
      { z: 12, b: half ? 700 : 400, f: half ? t.text : C.ink2 }
    );
  });
  S.text(168, 112, `${root.name} ${tr(zh, en)}`, { b: 700, z: 15 });
  S.text(168, 133, ns.map(n => n.name).join('  '), { z: 13.5 });
  return true;
});
def('fifths circleoffifths 五度圈 五度循环', (d, o, S) => {
  const MAJ = 'C G D A E B F♯ D♭ A♭ E♭ B♭ F'.split(' '), MIN = 'Am Em Bm F♯m C♯m G♯m D♯m B♭m Fm Cm Gm Dm'.split(' '),
    q = str(d === true ? 'C' : isObj(d) ? opt(d, 'key', 'name') : Array.isArray(d) ? d[0] : d)
      .replace('#', '♯')
      .replace(/^([A-G])b/, '$1♭')
      .replace(/\s*(大调|major)/i, '')
      .replace(/\s*(小调|minor)/i, 'm');
  let at = MAJ.indexOf(q);
  const minor = at < 0 && MIN.includes(q);
  if (minor) at = MIN.indexOf(q);
  const R = 138, r = 92, r2 = 54,
    seg = (i, a, b) => {
      const t0 = (i - 0.5) * Math.PI / 6 - Math.PI / 2, t1 = t0 + Math.PI / 6,
        p = (q2, t) => P(q2 * Math.cos(t), q2 * Math.sin(t));
      return `M${p(a, t0)}A${a} ${a} 0 0 1 ${p(a, t1)}L${p(b, t1)}A${b} ${b} 0 0 0 ${p(b, t0)}Z`;
    };
  S.grow(-R - 26, -R - 26, R + 26, R + 26);
  range(12, i => {
    const near = at >= 0 && [0, 1, 11].includes(mod(i - at, 12)), main = i === at, a = i * Math.PI / 6 - Math.PI / 2,
      n = i <= 6 ? i : i - 12;
    S.path(seg(i, R, r), { f: main ? TONES.accent.soft : near ? TONES.info.soft : C.sheet, s: C.rule2, w: 1.2 });
    S.path(seg(i, r, r2), { f: near ? (main ? TONES.accent.soft : TONES.info.soft) : C.paper, s: C.rule2, w: 1.2 });
    S.text(115 * Math.cos(a), 115 * Math.sin(a), MAJ[i], { z: 17, b: 700, f: main ? TONES.accent.text : C.head });
    S.text(73 * Math.cos(a), 73 * Math.sin(a), MIN[i], {
      z: 12.5, b: main && minor ? 700 : 500, f: main ? TONES.accent.text : C.ink
    });
    S.text(154 * Math.cos(a), 154 * Math.sin(a), n ? `${Math.abs(n)}${n > 0 ? '♯' : '♭'}` : '0', { z: 12, f: C.ink2 });
  });
  S.path(`M-20 -14A25 25 0 0 1 21 -14`, { s: C.ink3, w: 1.5 });
  S.path(S.head([15, -19], [23, -11], 7), { f: C.ink3 });
  S.text(0, 6, tr('顺时针', 'clockwise'), { z: 12, f: C.ink2 });
  S.text(0, 22, tr('升五度', 'up a fifth'), { z: 12, f: C.ink2 });
  if (at >= 0)
    facts(S, [[
      tr(`${MAJ[at]} 大调的主要和弦`, `Main chords of ${MAJ[at]}`),
      `I=${MAJ[at]} · IV=${MAJ[mod(at - 1, 12)]} · V=${MAJ[mod(at + 1, 12)]} · vi=${MIN[at]}`
    ]]);
  return true;
});
const DUR = { w: 1, h: 2, q: 4, e: 8, s: 16, 全: 1, 二: 2, 四: 4, 八: 8 }, TREBLE = [0, 12, -4, 8, 20, 4, 16],
  FLATS = [16, 4, 20, 8, 24, 12, 28],
  SIG = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6 };
def('staff notes sheetmusic score melody notation 五线谱 乐谱 旋律 音符 简谱', (d, o, S) => {
  const s = of(d, o), src = isObj(d) ? opt(d, 'notes', 'melody', 'staff', 'score') : d,
    toks = (Array.isArray(src) ? src : str(src, 600).replace(/\|/g, ' | ').split(/[\s,，]+/)).map(
      t => (Array.isArray(t) ? t.join('+') : str(t))
    )
      .filter(Boolean)
      .filter(atMost(64)),
    keyName = str(opt(s, 'key', '调') ?? 'C').replace('♯', '#').replace('♭', 'b').replace(/\s*(大调|major)/i, ''),
    sig = SIG[keyName] ?? 0, tonic = pitch(keyName) || pitch('C'),
    sigAcc = l => (sig > 0 ? 'FCGDAEB'.slice(0, sig).includes(LET[l]) ? 1 : 0
      : 'BEADGCF'.slice(0, -sig).includes(LET[l]) ? -1
      : 0);
  let last = 4;
  const items = toks.map(t => {
    if (t === '|') return { bar: 1 };
    const [p, q] = t.split('/');
    let dur = q !== undefined ? DUR[q[0]] || parseInt(q, 10) || 4 : last, dot = /\.$/.test(t);
    const hold = (p.match(/[-—]+$/) || [''])[0].length;
    if (q !== undefined) last = dur;
    const body = p.replace(/[-—.]+$/, '');
    if (hold && q === undefined) dur = hold >= 3 ? 1 : hold === 2 ? 2 : 2;
    if (hold === 2 && q === undefined) dot = true;
    if (/^(r|rest|0|休止)$/i.test(body)) return { rest: 1, dur, dot };
    const ps = body.split('+').map(b => {
      const m = /^([1-7])([',]*)$/.exec(b);
      if (m) {
        const st = tonic.step + Number(m[1]) - 1 + 7 * [...m[2]].reduce((a, c) => a + (c === "'" ? 1 : -1), 0),
          l = mod(st, 7);
        return { ...note(l, sigAcc(l), Math.floor(st / 7)), num: m[1] };
      }
      return pitch(b);
    });
    return ps.every(Boolean) && ps.length ? { ps, dur, dot } : null;
  })
    .filter(Boolean);
  const only = items.filter(i => i.ps);
  if (!only.length) return false;
  const avg = sum(only.map(i => sum(i.ps.map(p => p.step)) / i.ps.length)) / only.length,
    bass = /bass|低音/i.test(str(s.clef)) || (!s.clef && avg < 26), E = bass ? 18 : 30, Y = p => 32 - (p.step - E) * 4,
    time = /(\d+)\s*\/\s*(\d+)/.exec(str(opt(s, 'time', 'meter', '拍号') ?? '')),
    full = time ? Number(time[1]) / Number(time[2]) : 0, len = i => (1 / i.dur) * (i.dot ? 1.5 : 1);
  if (full && !items.some(i => i.bar)) {
    let acc = 0;
    for (let i = 0; i < items.length; i++) {
      acc += len(items[i]);
      if (acc >= full - 1e-9) { acc = 0; if (i + 1 < items.length) { items.splice(i + 1, 0, { bar: 1 }); i++; } }
    }
  }
  const lyrics = list(opt(s, 'lyrics', 'words', 'labels', '歌词') ?? []), names = opt(s, 'names') !== false,
    W0 = 40 + Math.abs(sig) * 8 + (time ? 18 : 0),
    widths = items.map(i => (i.bar ? 12
      : 23 + 26 * Math.sqrt(len(i) * 2) + (i.ps?.some(p => p.a !== sigAcc(p.l)) ? 8 : 0)));
  const lines = [[]];
  let w = W0;
  items.forEach((it, i) => {
    if (w + widths[i] > 520 && lines.at(-1).length) { lines.push([]); w = W0; }
    lines.at(-1).push(i);
    w += widths[i];
  });
  let li = 0;
  const lowest = Math.max(32, ...only.flatMap(i => i.ps.map(Y))), GAP = lowest + 74;
  lines.forEach((row, r) => {
    const top = r * GAP, wide = W0 + sum(row.map(i => widths[i])) + 4;
    S.path(
      range(5, i => `M0 ${top + i * 8}H${P(wide)}`).join('') + `M${P(wide)} ${top}v32`, { s: C.ink3, w: 1.1 },
      [0, top - 14, wide, top + 44]
    );
    if (bass) {
      S.path(
        `M6 ${top + 8}C6 ${top - 1} 19 ${top - 1} 19 ${top + 9}C19 ${top + 18} 12 ${top + 25} 4 ${top + 29}`,
        { s: C.head, w: 2.4 }
      );
      S.circle(8, top + 8.5, 3, { f: C.head });
      S.circle(24, top + 4, 1.7, { f: C.head });
      S.circle(24, top + 12, 1.7, { f: C.head });
    } else {
      S.path(
        `M15 ${top + 28}C10.5 ${top + 27.5} 10.5 ${top + 20.5} 15.5 ${top + 19.5}C21.5 ${top + 18.5} 24 ${top + 24.5} 21.5 ${top + 28.5}C18 ${top + 34} 9 ${top + 33.5} 6.5 ${top + 27}C4 ${top + 19.5} 10 ${top + 12.5} 14.5 ${top + 7.5}C19 ${top + 2} 19.5 ${top - 5} 17 ${top - 9.5}C13.5 ${top - 9} 11.5 ${top - 2} 12.5 ${top + 4}L17 ${top + 36}C18 ${top + 43} 10 ${top + 44.5} 9 ${top + 39.5}`,
        { s: C.head, w: 2.1 }
      );
      S.circle(10.8, top + 39.5, 2.7, { f: C.head });
    }
    range(Math.abs(sig), i => S.text(
      35 + i * 8, top + (sig > 0 ? TREBLE[i] : FLATS[i] - 2) + (bass ? 8 : 0), sig > 0 ? '♯' : '♭', { z: 15, free: 1 }
    ));
    if (time && !r) {
      S.text(W0 - 10, top + 7, time[1], { z: 16, b: 700, free: 1 });
      S.text(W0 - 10, top + 25, time[2], { z: 16, b: 700, free: 1 });
    }
    let x = W0 + 6, beat = 0, group = [];
    const beams = () => {
        if (group.length > 1) {
          const mid = sum(group.map(g => g.y)) / group.length, up = mid > 16,
            ye = up ? Math.min(...group.map(g => g.y)) - 26 : Math.max(...group.map(g => g.y)) + 26;
          group.forEach(g => S.path(
            `M${P(g.x + (up ? 4.6 : -4.6), top + (up ? g.yb : g.yt))}V${P(top + ye)}`, { s: C.head, w: 1.4 }
          ));
          S.path(
            `M${P(group[0].x + (up ? 4.6 : -4.6) - 0.6, top + ye)}H${P(group.at(-1).x + (up ? 4.6 : -4.6) + 0.6)}`,
            { s: C.head, w: 4 }, [group[0].x, top + ye - 2, group.at(-1).x, top + ye + 2]
          );
          if (group.every(g => g.dur === 16))
            S.path(
              `M${P(group[0].x + (up ? 4.6 : -4.6) - 0.6, top + ye + (up ? 6 : -6))}H${P(group.at(-1).x + (up ? 4.6 : -4.6) + 0.6)}`,
              { s: C.head, w: 4 }
            );
        } else
          group.forEach(g => stem(g, true));
        group = [];
      },
      stem = (g, flag) => {
        const up = g.y >= 16, sx = g.x + (up ? 4.6 : -4.6), ye = up ? g.yt - 27 : g.yb + 27;
        S.path(`M${P(sx, top + (up ? g.yb : g.yt))}V${P(top + ye)}`, { s: C.head, w: 1.4 }, [
          sx, top + ye, sx, top + g.y
        ]);
        if (flag && g.dur >= 8)
          range(g.dur >= 16 ? 2 : 1, k => S.path(
            `M${P(sx, top + ye + (up ? 1 : -1) * k * 7)}c${up ? '1 8 9 8 6 17' : '1 -8 9 -8 6 -17'}`,
            { s: C.head, w: 1.8 }, [sx, top + ye, sx + 9, top + ye]
          ));
      };
    for (const i of row) {
      const it = items[i];
      if (it.bar) { beams(); S.path(`M${P(x + 2)} ${top}v32`, { s: C.ink2, w: 1.4 }); x += 12; beat = 0; continue; }
      if (it.ps?.some(p => p.a !== sigAcc(p.l))) x += 8;
      const cx = x + 8;
      if (it.rest) {
        beams();
        if (it.dur <= 2)
          S.rect(cx - 6, top + (it.dur === 1 ? 8 : 12), 12, 4, { f: C.head });
        else if (it.dur === 4)
          S.path(`M${P(cx - 3, top + 5)}l6 7q-5 4 1 9q-7 -2 -4 5`, { s: C.head, w: 2.3 });
        else {
          S.circle(cx - 3, top + 11, 2.4, { f: C.head });
          S.path(`M${P(cx - 3, top + 13)}q5 1 7 -3l-4 15`, { s: C.head, w: 1.6 });
        }
      } else {
        const ys = it.ps.map(Y),
          g = { x: cx, y: sum(ys) / ys.length, yt: Math.min(...ys), yb: Math.max(...ys), dur: it.dur };
        it.ps.forEach((p, k) => {
          const y = ys[k];
          S.ellipse(cx, top + y, it.dur === 1 ? 5.6 : 4.9, 3.6, {
            t: it.dur === 1 ? 0 : -20, ...(it.dur <= 2 ? { f: C.sheet, s: C.head, w: 1.9 } : { f: C.head })
          });
          for (let l = -8; l >= y; l -= 8) S.path(`M${P(cx - 9, top + l)}h18`, { s: C.ink2, w: 1.2 });
          for (let l = 40; l <= y; l += 8) S.path(`M${P(cx - 9, top + l)}h18`, { s: C.ink2, w: 1.2 });
          if (p.a !== sigAcc(p.l))
            S.text(cx - 13, top + y - (p.a < 0 ? 2 : 0), p.a ? accText(p.a) : '♮', { z: 15, free: 1 });
        });
        if (it.dot) S.circle(cx + 10, top + g.y - (g.y % 8 ? 0 : 3), 1.8, { f: C.head });
        if (it.dur >= 8) { group.push(g); } else { beams(); if (it.dur > 1) stem(g, false); }
        const label = lyrics[li] !== undefined ? str(lyrics[li])
          : names ? (it.ps[0].num || it.ps.map(p => p.name).join(''))
          : '';
        li++;
        if (label) S.text(cx, top + lowest + 25, label, { z: 12.5, b: 600, f: TONES.info.text });
      }
      beat += len(it) * 4;
      if (Math.abs(beat - Math.round(beat)) < 1e-9) beams();
      x += widths[i] - (it.ps?.some(p => p.a !== sigAcc(p.l)) ? 8 : 0);
    }
    beams();
  });
  return true;
});
def('rhythm beat drumpattern groove 节奏 鼓点 节拍 节奏型', (d, o, S) => {
  const s = of(d, o), HIT = /[xXoO1●*]/;
  let rows = [];
  const isPat = v => typeof v === 'string' && /^[xXoO1●*.\-_0\s|]+$/.test(v);
  if (isObj(d))
    rows = Object.entries(d).filter(([, v]) => isPat(v) || Array.isArray(v)).map(([k, v]) => [k, v]);
  else if (isPat(d))
    rows = [['', d]];
  else if (Array.isArray(d) && d.every(isPat))
    rows = d.map(v => ['', v]);
  else if (Array.isArray(d) && d.some(Array.isArray)
      && d.every(e => Array.isArray(e) && (isPat(e[1]) || Array.isArray(e[1]))))
    rows = d.map(e => [str(e[0]), e[1]]);
  const bpm = num(opt(s, 'bpm', 'tempo', '速度')),
    foot = bpm && [tr('一拍', 'One beat'), `60 ÷ ${fmt(bpm)} = ${fmt(60 / bpm, 2)} s`];
  const grid = rows.filter(([, v]) => isPat(v));
  if (grid.length) {
    const cells = grid.map(([k, v]) => [
        k, [...v.replace(/[\s|]/g, '')].map(c => (HIT.test(c) ? (/[XO]/.test(c) ? 2 : 1) : 0))
      ]),
      n = Math.max(...cells.map(c => c[1].length)),
      beats = num(opt(s, 'beats', 'beat')) || (n % 4 === 0 ? n / (n > 8 ? 4 : 2) : n % 3 === 0 ? n / 3 : n),
      per = n / beats, W = clamp(440 / n, 20, 42), H = 32;
    range(n + 1, i => S.path(
      `M${P(i * W, 0)}V${cells.length * H}`, { s: i % per === 0 ? C.ink3 : C.rule, w: i % per === 0 ? 1.4 : 1 },
      [i * W, 0, i * W, cells.length * H]
    ));
    range(beats, i => S.text((i * per + 0.5) * W, -13, i + 1, { b: 700, z: 13 }));
    if (per === 4 || per === 2)
      range(n, i => {
        if (i % per) S.text((i + 0.5) * W, -13, per === 2 ? '&' : ['', 'e', '&', 'a'][i % 4], { z: 12, f: C.ink3 });
      });
    cells.forEach(([k, c], r) => {
      const t = toneAt(r), y = r * H + H / 2;
      S.path(`M0 ${y}H${P(n * W)}`, { s: C.rule, w: 1 });
      if (k) S.text(-12, y, k, { a: 'r', b: 700, f: t.text });
      c.forEach((h, i) => { if (h) S.circle((i + 0.5) * W, y, h === 2 ? 10.5 : 8, { f: t.line }); });
    });
    facts(S, [foot]);
    return true;
  }
  const beatsOf = w => {
    const m = /^(dotted[\s-]*|附点)?(whole|half|quarter|eighth|sixteenth|crotchet|minim|quaver|semibreve|全|二分|四分|八分|十六分)/i.exec(
      str(w)
    );
    return m
      ? {
          whole: 4, semibreve: 4, 全: 4, half: 2, minim: 2, 二分: 2, quarter: 1, crotchet: 1, 四分: 1, eighth: 0.5,
          quaver: 0.5, 八分: 0.5, sixteenth: 0.25, 十六分: 0.25
        }[m[2].toLowerCase()] * (m[1] ? 1.5 : 1)
      : w;
  };
  const lanes = (rows.length ? rows : [['', d]]).map(([k, v]) => [
    k,
    (Array.isArray(v) ? v : list(v)).map(beatsOf)
      .map(e => (Array.isArray(e) ? [num(e[1]) ?? num(e[0]), str(isNum(num(e[0])) ? e[1] ?? '' : e[0])]
        : [num(isObj(e) ? opt(e, 'beats', 'value', 'duration', 'len') : e), isObj(e) ? str(e) : '']))
      .filter(e => e[0] > 0)
  ])
    .filter(l => l[1].length)
    .filter(atMost(8));
  if (!lanes.length) return false;
  const total = Math.max(...lanes.map(l => sum(l[1].map(e => e[0])))),
    bar = num(opt(s, 'meter', 'beats', '拍')) || (/^(\d+)\//.exec(str(opt(s, 'time', 'meter')))?.[1] | 0) || 4,
    U = clamp(480 / total, 14, 74), H = 40;
  range(Math.floor(total + 1e-9) + 1, i => {
    const strong = i % bar === 0;
    S.path(
      `M${P(i * U, -4)}V${lanes.length * H}`,
      { s: strong ? C.ink2 : C.rule2, w: strong ? 1.6 : 1, d: strong ? 0 : '3 4' }, [i * U, -4, i * U, lanes.length * H]
    );
    if (i < total - 1e-9)
      S.text((i + 0.5) * U, -14, (i % bar) + 1, { z: 12, b: strong ? 700 : 400, f: strong ? C.head : C.ink2 });
  });
  lanes.forEach(([k, es], r) => {
    let x = 0;
    const t = toneAt(r);
    if (k) S.text(-12, r * H + H / 2, k, { a: 'r', b: 700, f: t.text });
    es.forEach(([b, n]) => {
      const w = b * U, name = n || fmt(b);
      S.rect(x + 1.5, r * H + 6, w - 3, H - 12, { f: t.soft, s: t.line, w: 1.6, r: 5 });
      if (measureTextWidth(name, 12) < w - 5) S.text(x + w / 2, r * H + H / 2, name, { z: 12, b: 600, f: t.text });
      S.path(`M${P(x + 2.4)} ${r * H + 6}v${H - 12}`, { s: t.line, w: 3.6 });
      x += w;
    });
  });
  facts(S, [[tr('总长', 'Length'), tr(`${fmt(total)} 拍`, `${fmt(total)} beats`)], foot]);
  return true;
});
def('polyrhythm crossrhythm 复合节奏 交错节奏 多重节奏', (d, o, S) => {
  const ns = (isObj(d) ? Object.values(d) : Array.isArray(d) ? d : String(d).split(/[:：对vs,\s]+/)).map(num)
    .filter(sure(n => Number.isInteger(n) && n > 0 && n <= 12))
    .filter(atMost(3));
  if (ns.length < 2) return false;
  const L = ns.reduce((a, b) => lcm(a, b)), W = 420, H = 44;
  ns.forEach((n, r) => {
    const y = r * H, t = toneAt(r);
    S.path(`M0 ${y}H${W}`, { s: C.rule2, w: 1.4 });
    S.text(-14, y, n, { a: 'r', b: 700, z: 16, f: t.text });
    range(n, i => {
      S.path(`M${P(i * W / n, y)}h${P(W / n - 7)}`, { s: t.line, w: 5, o: 0.28 });
      S.circle(i * W / n, y, 8, { f: t.line });
    });
    S.circle(W, y, 7, { f: C.sheet, s: t.line, w: 1.8, d: '3 3' });
  });
  const y = ns.length * H - 6;
  S.path(range(L + 1, i => `M${P(i * W / L, y)}v${i % L ? 6 : 10}`).join(''), { s: C.ink3, w: 1.2 }, [0, y, W, y + 10]);
  range(L, i => {
    const hit = ns.filter(n => i % (L / n) === 0);
    if (L <= 24)
      S.text(i * W / L, y + 19, i + 1, {
        z: L > 16 ? 11 : 12, b: hit.length ? 700 : 400,
        f: hit.length === ns.length ? TONES.accent.text : hit.length ? C.head : C.ink3
      });
  });
  S.path(`M0 ${-14}V${y}`, { s: TONES.accent.line, w: 1.4, d: '4 3', l: 'back' });
  facts(S, [
    [tr('最小公倍数', 'Least common multiple'), tr(`${L}：把一轮切成 ${L} 小格数`, `${L}: count one cycle in ${L} parts`)],
    [tr('重合', 'Together'), tr('每轮只在第 1 格', 'only on count 1')]
  ]);
  return true;
});
const SHAPES = {
  C: 'x32010', D: 'xx0232', E: '022100', F: '133211', G: '320003', A: 'x02220', B: 'x24442', Cm: 'x35543', Dm: 'xx0231',
  Em: '022000', Fm: '133111', Gm: '355333', Am: 'x02210', Bm: 'x24432', C7: 'x32310', D7: 'xx0212', E7: '020100',
  G7: '320001', A7: 'x02020', B7: 'x21202', Cmaj7: 'x32000', Dmaj7: 'xx0222', Fmaj7: 'xx3210', Gmaj7: '320002',
  Amaj7: 'x02120', Am7: 'x02010', Em7: '022030', Dm7: 'xx0211', Bm7: 'x20202', Dsus4: 'xx0233', Asus4: 'x02230',
  Cadd9: 'x32030', 'F#m': '244222', 'C#m': 'x46654', Bb: 'x13331'
};
def('guitar guitarchord fretboard ukulele 吉他 吉他和弦 和弦图 指板', (d, o, S) => {
  const items = (isObj(d) ? Object.entries(d)
    : (Array.isArray(d) ? d : /^[xX\d]{4,6}$/.test(str(d)) ? [d] : list(d)).map(e => (Array.isArray(e) ? e
        : /^[xX\d]{4,6}$/.test(str(e)) ? ['', e]
        : [str(e), SHAPES[str(e).replace('♯', '#').replace('♭', 'b')]]))).filter(sure(e => /^[xX\d]{4,6}$/.test(
    String(e[1] ?? '')
  )))
    .filter(atMost(8));
  if (!items.length) return false;
  const G = 15, F = 22;
  items.forEach(([name, shape], i) => {
    const fr = [...String(shape)].map(c => (/x/i.test(c) ? -1 : Number(c))), n = fr.length,
      press = fr.filter(f => f > 0), lo = Math.max(...press, 0) > 4 ? Math.min(...press) : 1, x = (i % 4) * 128,
      y = Math.floor(i / 4) * 168;
    S.path(
      range(n, k => `M${P(x + k * G, y)}V${y + 4 * F}`).join('')
        + range(5, k => `M${x} ${y + k * F}h${(n - 1) * G}`).join(''),
      { s: C.ink2, w: 1.2 }, [x, y, x + (n - 1) * G, y + 4 * F]
    );
    if (lo === 1)
      S.path(`M${x - 1} ${y}h${(n - 1) * G + 2}`, { s: C.head, w: 4.5 });
    else
      S.text(x - 9, y + F / 2, lo, { a: 'r', z: 12, b: 600 });
    const bar = press.length > 3 && press.filter(f => f === lo).length > 1 && fr.every(f => f !== 0) ? lo : 0;
    if (bar) {
      const a = fr.findIndex(f => f === bar), b = fr.findLastIndex(f => f === bar);
      S.rect(x + a * G - 6, y + F / 2 - 6, (b - a) * G + 12, 12, { f: TONES.accent.line, r: 6 });
    }
    fr.forEach((f, k) => {
      const cx = x + k * G;
      if (f <= 0)
        S.text(cx, y - 13, f < 0 ? '×' : '○', { z: 13, f: C.ink2 });
      else if (f !== bar) S.circle(cx, y + (f - lo + 0.5) * F, 6.2, { f: TONES.accent.line });
    });
    if (name) S.text(x + (n - 1) * G / 2, y - 34, name, { b: 700, z: 17 });
    if (n === 6) S.text(x + (n - 1) * G / 2, y + 4 * F + 15, 'E A D G B E', { z: 11, f: C.ink2 });
  });
  return true;
});

// Each note has a start time and a duration. Simultaneous notes occupy
// separate pitch lanes, so a chord does not look like a fast arpeggio.
def('pianoroll midinotes 钢琴卷帘 钢琴窗 音符时值', (d, o, S) => {
  if (!Array.isArray(d) || !d.length || d.length > 32 || d.some(r => !Array.isArray(r) || r.length !== 3)) return false;
  const notes = d.map(([key, start, duration]) => ({ key: pitch(key), start, duration }));
  if (notes.some(p => !p.key || !isNum(p.start) || !isNum(p.duration) || p.duration <= 0 || p.start < 0 ||
      p.start + p.duration > 32 || p.key.midi < 0 || p.key.midi > 127)) return false;
  const lo = Math.min(...notes.map(n => n.key.midi)), hi = Math.max(...notes.map(n => n.key.midi));
  if (hi - lo > 23) return false;
  const beats = Math.ceil(Math.max(...notes.map(n => n.start + n.duration))), step = 412 / beats;
  const h = hi - lo > 14 ? 17 : 22, rows = hi - lo + 1;
  const names = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ');
  for (let i = 0; i < rows; i++) {
    const midi = hi - i, n = names[mod(midi, 12)], label = n + (Math.floor(midi / 12) - 1);
    S.rect(-48, i * h, 460, h, { f: n.includes('♯') ? C.paper : C.sheet, s: C.rule, w: 0.8, l: 'back' });
    S.text(-10, (i + 0.5) * h, label, { a: 'r', z: 12, b: n === 'C' ? 700 : 500, f: n === 'C' ? C.head : C.ink2 });
  }
  for (let i = 0; i <= beats; i++) {
    S.line([[i * step, 0], [i * step, rows * h]], { s: i % 4 ? C.rule : C.rule2, w: i % 4 ? 1 : 1.6 });
    if (beats < 16 || i % 2 === 0) S.text(i * step, -12, i, { z: 12, f: C.ink2 });
  }
  for (const [i, { key, start, duration }] of notes.entries()) {
    if (duration * step < 4 || notes.slice(0, i).some(q => q.key.midi === key.midi && Math.min(start + duration, q.start + q.duration) > Math.max(start, q.start) + 1e-9)) return false;
    const t = toneAt(mod(key.midi - lo, 12));
    S.rect(start * step + 1, (hi - key.midi) * h + 2, duration * step - 2, h - 4, { f: t.line, r: 3 });
  }
  const times = [...new Set(notes.flatMap(n => [n.start, n.start + n.duration]))].sort((a, b) => a - b);
  S.probe(tr('拍位', 'Beat'), times.map(t => {
    const chord = notes.filter(q => q.start <= t && t < q.start + q.duration).map(q => q.key.name + q.key.o).join(' + ');
    return [step * t, h * rows, `${fmt(t)}  ·  ${chord || tr('休止', 'Rest')}`, step * t, 0];
  }));
  facts(S, [tr('横向看时长，纵向看音高，竖着对齐的音同时响。', 'Width is duration. Higher is higher pitch. Aligned notes sound together.')]);
  return true;
});

def('pitchratio frequencyratio 音高频率 半音关系 十二平均律', (d, o, S) => {
  if (!Array.isArray(d) || d.length !== 2) return false;
  const notes = d.map(p => pitch(p));
  if (notes.some(q => !q || q.midi < 0 || q.midi > 127)) return false;
  const gap = notes[1].midi - notes[0].midi;
  if (Math.abs(gap) > 36) return false;
  const hz = notes.map(n => 440 * 2 ** ((n.midi - 69) / 12)), seconds = 3 / Math.min(...hz);
  hz.forEach((f, i) => {
    const t = toneAt(i), y = i * 104, c = f * seconds;
    S.text(-14, y - 10, notes[i].name + notes[i].o, { a: 'r', b: 700, f: t.text, z: 16 });
    S.text(-14, y + 14, `${fmt(f, 2)} Hz`, { a: 'r', f: C.ink2 });
    S.line([[0, y], [350, y]], { s: C.rule2, w: 1 });
    const n = Math.max(132, Math.ceil(c * 26));
    const wave = range(n + 1, j => P(j * 350 / n, y - 35 * Math.sin(2 * Math.PI * c * j / n)));
    S.path(`M${wave.join('L')}`, { s: t.line, w: 2 }, [0, y - 35, 350, y + 35]);
  });
  facts(S, [['A4', '440 Hz'], [tr('半音数', 'Semitones'), fmt(gap)], [tr('频率比', 'Ratio'), `2^(${gap}/12) ≈ ${fmt(hz[1] / hz[0], 4)}`]]);
  return true;
});
