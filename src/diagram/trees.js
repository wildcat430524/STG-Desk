/** Tree-shaped kinds: hierarchies, search trees, codes, recursion, probability, syntax. */
import { C, P, TONES, atMost, dress, facts, fmt, isNum, isObj, list, measureTextWidth, node, nodeSize, noteOf, num, nums, opt, pairs, range, str, strip, sum, sup, sure, toneAt, toneOf, tr } from './core.js';
import { build, factorize, parse, show, varsOf } from './math.js';
import { tidyTree, walk } from './layout.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const T = (label, kids = [], more = {}) => ({ label: str(label, 90), kids, ...more });

/* ------------------------------------------------------ reading a tree */
const KIDS = ['children', 'kids', 'nodes', 'items', 'branches', 'subs', 'sub', 'members', 'subtopics', '子节点'];
/** "[S [NP 我] [VP 吃 饭]]", "S(NP(我) VP(吃))" or an indented outline. */
function readText(s) {
  const text = String(s).trim();
  if (/^[^\n]*[[(]/.test(text) && /[\])]\s*;?$/.test(text)) {
    // Commas mean Newick — ((A,B),C)Root; — where a name follows its children.
    const newick = /,/.test(text) && !text.includes('[');
    let i = 0;
    const word = () => {
      let w = '';
      while (i < text.length && !/[[\](),;\s]/.test(text[i])) w += text[i++];
      return w;
    };
    const skip = () => { while (/[\s,;]/.test(text[i] || '')) i++; };
    const one = () => {
      skip(); let label = '';
      if (!/[[(]/.test(text[i])) label = word();
      skip(); const kids = [];
      if (/[[(]/.test(text[i] || '')) {
        i++; skip();
        if (!newick && !label && !/[[(]/.test(text[i])) label = word();
        for (;;) { skip(); if (i >= text.length || /[\])]/.test(text[i])) { i++; break; } kids.push(one()); }
        if (!label) label = word();
      }
      return T(label.replace(/:[\d.]+$/, ''), kids);
    };
    const t = one();
    return t.label || t.kids.length ? t : null;
  }
  const lines = text.split(/\n/).filter(l => l.trim());
  if (!lines.length) return null;
  const root = { kids: [], in: -1 }, stack = [root];
  for (const l of lines) {
    const m = /^([\s│├└─|+\-*•>]*)(.*)$/.exec(l), lvl = m[1].replace(/\t/g, '  ').length, n = { ...T(m[2]), in: lvl };
    while (stack.at(-1).in >= lvl) stack.pop();
    stack.at(-1).kids.push(n);
    stack.push(n);
  }
  return root.kids.length === 1 ? root.kids[0] : T('', root.kids);
}
export function readTree(d, top = '') {
  if (d === null || d === undefined) return null;
  if (typeof d === 'string') return /[[(\n]/.test(d) ? readText(d) : T(d);
  if (typeof d === 'number') return T(d);
  if (Array.isArray(d)) {
    if (d.every(e => typeof e === 'string' && /->|→|>/.test(e))
        || (d.length > 1 && d.every(e => Array.isArray(e) && e.length === 2 && e.every(q => typeof q !== 'object'))
          && linked(d)))
      return fromEdges(d);
    if (typeof d[0] === 'string' && d.slice(1).some(e => typeof e === 'object')) {
      const kids = d.length === 2 && Array.isArray(d[1]) && (d[1].length !== 1 || Array.isArray(d[1][0]))
          && !(typeof d[1][0] === 'string' && d[1].slice(1).some(Array.isArray))
        ? d[1]
        : d.slice(1);
      return T(d[0], kids.map(k => readTree(k)).filter(Boolean));
    }
    if (d.length === 1) return readTree(d[0], top);
    return T(top, d.map(k => readTree(k)).filter(Boolean));
  }
  const kids = opt(d, ...KIDS),
    label = opt(d, 'label', 'name', 'title', 'text', 'root', 'value', 'topic', 'center', 'id');
  if (label !== undefined && !isObj(label))
    return {
      ...T(
        label,
        kids === undefined ? []
          : Array.isArray(kids) ? kids.map(k => readTree(k)).filter(Boolean)
          : readTree(kids)?.kids || []
      ),
      note: noteOf(d), tone: opt(d, 'tone', 'color'), edge: str(opt(d, 'edge', 'via', 'relation', 'when') ?? '')
    };
  const e = Object.entries(d).map(([k, v]) => {
    if (v === null || v === true || v === '') return T(k);
    if (Array.isArray(v)) return T(k, v.map(q => readTree(q)).filter(Boolean));
    if (isObj(v)) { const t = readTree(v); return T(k, t.label ? [t] : t.kids); }
    return T(k, [T(v)]);
  });
  return e.length === 1 ? e[0] : T(top, e);
}
const linked = rows => {
  const from = new Set(rows.map(r => String(r[0])));
  return rows.some(r => from.has(String(r[1]))) || from.size < rows.length;
};
function fromEdges(rows) {
  const by = new Map(), child = new Set(), get = k => by.get(k) || by.set(k, T(k)).get(k);
  for (const r of rows) {
    const [a, b, via] = Array.isArray(r) ? r.map(q => str(q))
      : (() => {
          const m = /^(.*?)\s*-*(?:->|→|>)\s*(.*?)(?:\s*[:：]\s*(.*))?$/.exec(r);
          return m ? [m[1], m[2], m[3]] : [];
        })();
    if (!a || !b || child.has(b)) continue;
    const n = get(b);
    n.edge = via || '';
    get(a).kids.push(n);
    child.add(b);
  }
  const roots = [...by.values()].filter(n => !child.has(n.label));
  return roots.length === 1 ? roots[0] : roots.length ? T('', roots) : null;
}
const count = t => 1 + sum(t.kids.map(count));

/* --------------------------------------------------------------- drawing */
/** Boxes joined by elbows; turns sideways when a level would get too wide. */
export function drawTree(S, root, q = {}) {
  let index = 0;
  const measureAll = max => walk(root, n => {
    n.size = n.size && !q.max ? n.size : nodeSize(n.label, n.note, { max, z: 13, icon: n.icon, tight: q.tight });
    n.w = n.label ? n.size.w : 2;
    n.h = n.label ? n.size.h : 2;
  });
  measureAll(q.max || 150);
  // The trial layout already contains the coordinates and depths when it fits.
  const dir = q.dir || (tidyTree(root, { gapX: 16, gapY: 40 }).w > 600 ? 'LR' : 'TB');
  if (dir === 'LR') {
    walk(root, n => { [n.w, n.h] = [n.h, n.w]; });
    tidyTree(root, { gapX: 10, gapY: 46 });
    walk(root, n => { const y = n.x, x = n.y; [n.w, n.h] = [n.h, n.w]; n.x = x + n.w / 2; n.y = y - n.h / 2; });
  } else if (q.dir) tidyTree(root, { gapX: 16, gapY: 40 });
  walk(root, n => { n.id = index++; });
  walk(root, (n, p) => {
    if (!p || !p.label) return;
    const draw = () => {
      if (dir === 'TB') {
        const y1 = p.y + p.h, my = y1 + 18;
        S.path(
          n.edge ? `M${P(p.x, y1)}V${P(my)}H${P(n.x)}V${P(n.y)}`
            : `M${P(p.x, y1)}C${P(p.x, my + 9, n.x, my - 6, n.x, n.y)}`,
          { s: n.hue?.line || p.hue?.line || C.rule2, w: n.hue ? (p.hue ? 1.8 : 2.6) : 1.5, l: 'back' },
          [Math.min(p.x, n.x), y1, Math.max(p.x, n.x), n.y]
        );
        if (n.edge) S.text(n.x, (my + n.y) / 2 + 1, n.edge, { z: 12, h: 1, f: C.ink2 });
      } else {
        const x1 = p.x + p.w / 2, x2 = n.x - n.w / 2, y1 = p.y + p.h / 2, y2 = n.y + n.h / 2;
        S.path(
          `M${P(x1, y1)}C${P(x1 + 24, y1)} ${P(x2 - 24, y2)} ${P(x2, y2)}`,
          { s: n.hue?.line || C.rule2, w: 1.5, l: 'back' }, [x1, Math.min(y1, y2), x2, Math.max(y1, y2)]
        );
        if (n.edge) S.text((x1 + x2) / 2 + 6, (y1 + y2) / 2, n.edge, { z: 12, h: 1, f: C.ink2 });
      }
    };
    draw();
  });
  walk(root, (n, p) => {
    if (!n.label) return;
    const depth = n.depth;
    node(S, n.x, n.y + n.h / 2, n.size, {
      t: n.tone ? toneOf(n.tone) : q.tone ? q.tone(n, p, depth) : depth === 0 ? TONES.info : TONES.neutral
    });
  });
}
def(
  'tree hierarchy taxonomy org orgchart classification family structure 树 树状图 树形图 层级 分类 组织结构 组织架构',
  (d, o, S) => {
    const t = readTree(d, str(o.root) || '');
    if (!t || count(t) < 2 || count(t) > 60) return false;
    const all = [];
    walk(t, n => { if (n.label) all.push(n); });
    dress(all);
    // Every branch keeps one colour down to its leaves, so a leaf shows at once where it belongs.
    if (!all.some(n => n.tone))
      (function paint(n, hue) {
        n.hue = hue;
        n.kids.forEach((k, i) => paint(k, hue || (n.kids.length > 1 ? toneAt(i) : null)));
      })(t, null);
    drawTree(S, t, {
      dir: /^(lr|right|horizontal|横)/i.test(str(opt(o, 'dir', 'direction'))) ? 'LR' : null, tight: all.length > 9,
      tone: (n, p) => (n === t ? { line: C.head, soft: C.head, text: C.sheet }
        : !n.hue ? TONES.neutral
        : p?.hue ? { line: n.hue.line, soft: C.sheet, text: C.head }
        : n.hue)
    });
    return true;
  }
);

def('mindmap mind brainstorm 思维导图 脑图 导图', (d, o, S) => {
  const t = readTree(d, str(opt(o, 'center', 'root', 'title') ?? ''));
  if (!t || !t.kids.length || count(t) > 70) return false;
  if (!t.label) t.label = str(opt(o, 'center', 'root', 'title') ?? tr('主题', 'Topic'));
  dress(t.kids);
  t.size = nodeSize(t.label, '', { max: 170, z: 15 });
  walk(t, (n, p) => {
    if (p)
      n.size = nodeSize(n.label, n.note, {
        max: 150, z: p === t ? 13.5 : 12.5, px: p === t ? 24 : 6, min: 20, icon: p === t ? n.icon : '', tight: true
      });
  });
  // Balance the two sides by leaf count.
  const leaves = n => (n.kids.length ? sum(n.kids.map(leaves)) : 1), right = [], left = [];
  let r = 0, l = 0;
  const all = sum(t.kids.map(leaves));
  t.kids.forEach(k => {
    if (r < all / 2 || t.kids.length < 3) { right.push(k); r += leaves(k); } else { left.push(k); l += leaves(k); }
  });
  const color = new Map(t.kids.map((k, i) => [k, toneAt(i)]));
  for (const [side, kids] of [[1, right], [-1, left]]) {
    if (!kids.length) continue;
    const root = { kids, w: 2, h: t.size.w };
    walk(root, n => { if (n !== root) { n.w = n.size.h - (kids.includes(n) ? 0 : 10); n.h = n.size.w; } });
    tidyTree(root, { gapX: 9, gapY: 34 });
    walk(root, (n, p) => {
      if (n === root) return;
      const top = kids.includes(n) ? n : null;
      n.top = top || p.top;
      const c = color.get(n.top), w = n.size.w, cx = side * (n.y - t.size.w / 2 + w / 2), cy = n.x - root.x;
      n.cx = cx;
      n.cy = cy;
      const x1 = p === root ? side * (t.size.w / 2 - 6) : p.cx + side * p.size.w / 2,
        y1 = p === root ? 0 : p.cy + (kids.includes(p) ? 0 : p.size.h / 2 - 5), x2 = cx - side * w / 2,
        y2 = cy + (top ? 0 : n.size.h / 2 - 5);
      S.path(
        `M${P(x1, y1)}C${P(x1 + side * 22, y1)} ${P(x2 - side * 22, y2)} ${P(x2, y2)}${top ? '' : `H${P(cx + side * w / 2)}`}`,
        { s: c.line, w: top ? 2.4 : 1.5, l: 'back' },
        [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)]
      );
      node(S, cx, cy, n.size, top ? { t: c, shape: 'pill' } : { t: TONES.neutral, shape: 'none', b: 500, c: C.ink });
    });
  }
  node(S, 0, 0, t.size, { t: { line: C.head, soft: C.head, text: C.sheet }, r: 12, b: 700 });
  return true;
});

def('filetree directory folder dirtree outline 目录 文件树 大纲', (d, o, S) => {
  const t = readTree(d, str(o.root) || '');
  if (!t || count(t) > 40) return false;
  let row = 0;
  const H = 25;
  (function go(n, depth, x0) {
    const y = row * H, x = depth * 24;
    if (n.label) {
      row++;
      const dir = n.kids.length > 0;
      if (dir)
        S.path(
          `M${P(x, y - 5)}h5l2 2.5h7v9.5h-14z`, { f: TONES.warn.soft, s: TONES.warn.line, w: 1.2 },
          [x, y - 6, x + 14, y + 7]
        );
      else
        S.path(`M${P(x + 2, y - 6)}h6l3 3v9.5h-9z`, { f: C.sheet, s: C.ink3, w: 1.1 }, [x, y - 6, x + 12, y + 7]);
      S.text(x + 21, y, n.label, { a: 'l', b: dir ? 600 : 0, m: /^[\w.\-/]+$/.test(n.label) ? 1 : 0, z: 12.5 });
      if (n.note) S.text(x + 32 + measureTextWidth(n.label, 12.5) * 1.06, y, n.note, { a: 'l', z: 11.5, f: C.ink2 });
      if (x0 !== null) S.path(`M${P(x - 17, x0)}V${P(y)}h12`, { s: C.rule2, w: 1.2, l: 'back' }, [x - 17, y, x, y]);
    }
    n.kids.forEach(k => go(k, n.label ? depth + 1 : depth, n.label ? y + 9 : null));
  })(t, 0, null);
  return true;
});

/** Linguistic tree: categories above, words on one baseline. */
def('syntax syntaxtree parsetree constituency phrase-structure 句法树 语法树 短语结构', (d, o, S) => {
  const t = readTree(d);
  if (!t || count(t) < 3 || count(t) > 60) return false;
  walk(t, n => { n.w = measureTextWidth(n.label, 14) + 8; n.h = 18; });
  const box = tidyTree(t, { gapX: 14, gapY: 30 }), base = box.h;
  walk(t, (n, p) => {
    const leaf = !n.kids.length;
    const y = leaf ? base - 9 : n.y + 9;
    n.cy = y;
    if (p)
      S.path(
        `M${P(p.x, p.cy + 11)}L${P(n.x, y - 11)}`,
        { s: leaf ? C.rule2 : C.ink3, w: 1.4, d: leaf && y - p.cy > 60 ? '3 4' : 0 }, [n.x, p.cy, n.x, y]
      );
    S.text(
      n.x, y, n.label,
      leaf ? { z: 14, f: C.head }
        : {
            z: 13, b: 700,
            f: /^N/.test(n.label) ? TONES.info.text
              : /^V/.test(n.label) ? TONES.accent.text
              : /^(P|Adj|Adv|A)/.test(n.label) ? TONES.teal.text
              : C.ink
          }
    );
  });
  return true;
});
def('phylo phylogeny cladogram newick evolution 系统发育树 进化树', (d, o, S) => {
  const t = readTree(d);
  if (!t || count(t) < 3 || count(t) > 50) return false;
  const leaves = [];
  walk(t, n => { if (!n.kids.length) leaves.push(n); });
  leaves.forEach((n, i) => { n.y = i * 28; });
  const depth = n => (n.kids.length ? 1 + Math.max(...n.kids.map(depth)) : 0), D = depth(t),
    unit = Math.min(70, 300 / D);
  (function go(n) {
    n.kids.forEach(go);
    if (n.kids.length) n.y = (n.kids[0].y + n.kids.at(-1).y) / 2;
    n.x = (D - depth(n)) * unit;
  })(t);
  walk(t, n => {
    if (n.kids.length) {
      S.path(`M${P(n.x, n.kids[0].y)}V${P(n.kids.at(-1).y)}`, { s: TONES.info.line, w: 2 }, [n.x, n.y, n.x, n.y]);
      n.kids.forEach(k => S.path(`M${P(n.x, k.y)}H${P(k.x)}`, { s: TONES.info.line, w: 2 }, [n.x, k.y, k.x, k.y]));
      S.dot(n.x, n.y, { f: TONES.accent.line, r: 3.8 });
      if (n.label) S.text(n.x - 7, n.y - 10, n.label, { a: 'r', z: 12, b: 600, f: TONES.accent.text, h: 1 });
    } else
      S.text(n.x + 9, n.y, n.label, { a: 'l', z: 13 });
  });
  S.path(`M${P(-22, t.y)}H0`, { s: TONES.info.line, w: 2 }, [-22, t.y, 0, t.y]);
  return true;
});

/* ------------------------------------------------------- search trees */
const R = 17;
function placeBinary(root) {
  // in-order x keeps left/right honest
  let i = 0;
  const D = [];
  (function go(n, d) { if (!n) return; go(n.l, d + 1); n.x = i++ * 38; n.y = d * 56; D.push(n); go(n.r, d + 1); })(
    root, 0
  );
  return D;
}
const ballLink = (S, a, b, q = {}) => {
  const dx = b.x - a.x, dy = b.y - a.y, k = R / Math.hypot(dx, dy);
  S.path(
    `M${P(a.x + dx * k, a.y + dy * k)}L${P(b.x - dx * k, b.y - dy * k)}`, { s: C.ink3, w: 1.5, l: 'back', ...q },
    [a.x, a.y, b.x, b.y]
  );
};
const ball = (S, n, t = TONES.neutral, q = {}) => {
  S.circle(n.x, n.y, R, { f: t.soft, s: t.line, w: q.w || 1.5 });
  S.text(n.x, n.y, str(n.k), { b: 700, f: t.text, z: String(n.k).length > 3 ? 11 : 13 });
};
const cmp = (a, b) => (isNum(a) && isNum(b) ? a - b : String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0);
const keysOf = d => list(isObj(d) ? opt(d, 'insert', 'values', 'data', 'keys') ?? Object.values(d)[0] : d).map(
  x => { const n = num(x); return isNum(n) && /^[-−\d.\s]+$/.test(String(x)) ? n : str(x); }
);
def('bst binarysearchtree searchtree 二叉搜索树 二叉查找树 二叉排序树', (d, o, S) => {
  const keys = keysOf(d).filter(atMost(24));
  if (!keys.length) return false;
  let root = null;
  const log = [];
  for (const k of keys) {
    const path = [];
    let at = root, last = null, side = '';
    while (at && cmp(k, at.k)) { path.push(at); last = at; side = cmp(k, at.k) < 0 ? 'l' : 'r'; at = at[side]; }
    if (at) continue;
    const n = { k, path, side, p: last };
    if (last) last[side] = n; else root = n;
    log.push(n);
  }
  placeBinary(root);
  const find = opt(o, 'find', 'search', '查找'), stepwise = log.length <= 12 && o.steps !== false && find === undefined;
  if (find !== undefined) S.called = tr(`查找 ${str(find)}`, `Find ${str(find)}`);
  if (stepwise && log.length > 1) {
    const cw = Math.max(34, ...log.map(n => measureTextWidth(str(n.k), 13) + 14));
    const left = (log.length - 1) * (38 - cw) / 2;
    S.text(left - cw / 2 - 8, -55, tr('插入顺序', 'Insert'), { a: 'r', f: C.ink2, z: 12 });
    log.forEach((n, i) => {
      const x = left + cw * i;
      S.on(i + 1, i + 1, () => S.rect(x - cw / 2 + 2, -69, cw - 4, 28, {
        r: 5, f: TONES.accent.soft, s: TONES.accent.line, l: 'back'
      }));
      S.text(x, -55, str(n.k), { b: 600 });
    });
    S.path(`M${P(left - cw / 2, -33)}h${P(log.length * cw)}`, { s: C.rule, w: 1 });
  }
  log.forEach((n, i) => {
    const at = stepwise ? i + 1 : 0;
    S.on(at, () => { if (n.p) ballLink(S, n.p, n); });
    if (!stepwise || at < log.length) S.on(stepwise ? at + 1 : 0, () => ball(S, n));
    if (!stepwise) return;
    S.on(at, at, () => {
      n.path.forEach((p, j) => {
        ballLink(S, p, n.path[j + 1] || n, { s: TONES.accent.line, w: 2.4 });
        S.circle(p.x, p.y, R + 3.5, { s: TONES.accent.line, w: 1.4, d: '3 3' });
      });
      ball(S, n, TONES.accent, { w: 2.2 });
    });
    S.step(
      `${tr('插入', 'Insert')} ${str(n.k)}`,
      n.p
        ? n.path.map(
              p => `${str(n.k)} ${cmp(n.k, p.k) < 0 ? '<' : '>'} ${str(p.k)} ${cmp(n.k, p.k) < 0 ? tr('向左', 'go left') : tr('向右', 'go right')}`
            )
              .join(tr('，', ', ')) + tr('，这里是空位。', '; the spot is free.')
        : tr('树还是空的，它就是根。', 'The tree is empty, so it becomes the root.')
    );
  });
  if (find !== undefined) {
    const k = isNum(num(find)) && isNum(keys[0]) ? num(find) : str(find), path = [];
    let at = root;
    while (at) { path.push(at); if (!cmp(k, at.k)) break; at = cmp(k, at.k) < 0 ? at.l : at.r; }
    path.forEach((p, i) => {
      S.on(i + 1, () => {
        if (i) ballLink(S, path[i - 1], p, { s: TONES.accent.line, w: 2.6 });
        S.circle(p.x, p.y, R + 2, { s: (cmp(k, p.k) ? TONES.accent : TONES.ok).line, w: 2.5 });
      });
      S.step(
        tr(`第 ${i + 1} 次比较`, `Compare ${i + 1}`),
        cmp(k, p.k)
          ? `${str(k)} ${cmp(k, p.k) < 0 ? '<' : '>'} ${str(p.k)}${tr(cmp(k, p.k) < 0 ? '，只看左边。' : '，只看右边。', cmp(k, p.k) < 0 ? ', only the left side matters.' : ', only the right side matters.')}${i === path.length - 1 ? tr('那里没有节点，找不到。', ' Nothing there: not found.') : ''}`
          : tr(`${str(p.k)} 就是要找的，比较了 ${i + 1} 次。`, `Found ${str(p.k)} after ${i + 1} comparisons.`)
      );
    });
  }
  return true;
});
/* --------------------------------------------- any binary tree, and walks through it */
const NONE = /^(?:null|nil|none|nan|#|∅|空)?$/i;
const leaf = x => { const n = num(x); return { k: isNum(n) && /^[-−\d.\s]+$/.test(String(x)) ? n : str(x) }; };
const absent = x => x === null || x === undefined || (!isObj(x) && !Array.isArray(x) && NONE.test(String(x).trim()));
/** [1,2,3,null,4] level by level, [1,[2,4,5],3] or {val,left,right}; null when an entry has no place. */
function binaryOf(d) {
  if (isObj(d)) {
    const k = opt(d, 'val', 'value', 'key', 'root', 'label', '值', '根'), kids = [opt(d, 'left', 'l', '左', '左子树'), opt(d, 'right', 'r', '右', '右子树')];
    if (k === undefined) return null;
    const [l, r] = kids.map(e => (absent(e) ? null : isObj(e) || Array.isArray(e) ? binaryOf(e) : leaf(e)));
    return kids.some((e, i) => !absent(e) && ![l, r][i]) ? null : { ...leaf(k), l, r };
  }
  const all = Array.isArray(d) ? d : str(d, 400).replace(/^\s*\[|\]\s*$/g, '').split(/\s*[,，、]\s*|\s+/);
  if (absent(all[0]) || isObj(all[0]) || Array.isArray(all[0])) return null;
  if (all.some(e => isObj(e) || Array.isArray(e))) {
    if (all.length > 3) return null;
    const [l, r] = [1, 2].map(i => (absent(all[i]) ? null : isObj(all[i]) || Array.isArray(all[i]) ? binaryOf(all[i]) : leaf(all[i])));
    return [1, 2].some(i => !absent(all[i]) && ![l, r][i - 1]) ? null : { ...leaf(all[0]), l, r };
  }
  // Level by level the way LeetCode writes it (a missing node has no children listed) or, when that leaves entries over, by index 2i+1, 2i+2.
  const root = leaf(all[0]), line = [root];
  let i = 1;
  for (const n of line) {
    if (i >= all.length) break;
    for (const side of ['l', 'r']) { if (i < all.length && !absent(all[i])) line.push(n[side] = leaf(all[i])); i++; }
  }
  if (i >= all.length) return root;
  const at = all.map(e => (absent(e) ? null : leaf(e)));
  if (at.some((n, j) => n && j && !at[(j - 1) >> 1])) return null;
  at.forEach((n, j) => { if (n) [n.l, n.r] = [at[2 * j + 1], at[2 * j + 2]]; });
  return at[0];
}
const WALKS = {
  pre: [/pre|前序|先序|先根|前根/i, '前序', 'Preorder', '先自己，再左，再右', 'itself, left, right'],
  in: [/in-?order|中序|中根/i, '中序', 'Inorder', '先左，再自己，再右', 'left, itself, right'],
  post: [/post|后序|后根/i, '后序', 'Postorder', '先左，再右，最后自己', 'left, right, itself'],
  level: [/level|bfs|层序|层次|按层|广度/i, '层序', 'Level order', '一层一层，从左到右', 'row by row, left to right']
};
function visits(root, how) {
  if (how === 'level') { const line = [root]; for (const n of line) line.push(...[n.l, n.r].filter(Boolean)); return line; }
  const out = [];
  (function go(n) {
    if (!n) return;
    if (how === 'pre') out.push(n);
    go(n.l);
    if (how === 'in') out.push(n);
    go(n.r);
    if (how === 'post') out.push(n);
  })(root);
  return out;
}
def(
  'binarytree traversal treetraversal inorder preorder postorder levelorder inordertraversal preordertraversal postordertraversal levelordertraversal 二叉树 遍历 树的遍历 二叉树遍历 二叉树的遍历 前序遍历 先序遍历 中序遍历 后序遍历 层序遍历 层次遍历',
  (d, o, S, key) => {
    const inner = isObj(d) && opt(d, 'val', 'value', 'key', 'root', 'label', '值', '根') === undefined ? opt(d, 'tree', 'nodes', 'data', 'values', '树') : undefined,
      root = binaryOf(inner ?? d), said = `${key} ${str(opt(o, 'order', 'traversal', 'walk', 'mode', '顺序', '遍历') ?? (inner === undefined ? '' : opt(d, 'order', 'traversal', '顺序')) ?? '')}`;
    if (!root) return false;
    const nodes = placeBinary(root);
    if (nodes.length < 2 || !atMost(31)(1, nodes.length - 1)) return false;
    for (const n of nodes) for (const c of [n.l, n.r]) if (c) { c.p = n; ballLink(S, n, c); }
    const how = Object.keys(WALKS).find(id => WALKS[id][0].test(said)), line = how && visits(root, how), told = line && line.length <= 15;
    if (!told) nodes.forEach(n => ball(S, n));
    if (!line) {
      if (nodes.length <= 12)
        facts(S, Object.keys(WALKS).map(id => [tr(WALKS[id][1], WALKS[id][2]), visits(root, id).map(n => str(n.k)).join(' ')]));
      return true;
    }
    const w = Math.max(28, ...nodes.map(n => measureTextWidth(str(n.k), 13) + 12)), y = Math.max(...nodes.map(n => n.y)) + 58,
      x = (Math.min(...nodes.map(n => n.x)) + Math.max(...nodes.map(n => n.x)) - w * line.length) / 2;
    if (!told) line.forEach((n, i) => S.text(n.x + R + 1, n.y - R + 2, i + 1, { z: 11, b: 700, f: TONES.accent.text, h: 1 }));
    line.forEach((n, i) => {
      if (!told) return void strip(S, x + i * w, y, [[str(n.k), TONES.ok]], { w });
      if (i) S.on(1, i, () => ball(S, n));
      S.on(i + 1, i + 1, () => { ball(S, n, TONES.accent, { w: 2.4 }); S.circle(n.x, n.y, R + 4, { s: TONES.accent.line, w: 1.6, d: '3 3' }); });
      if (i < line.length - 1) S.on(i + 2, () => ball(S, n, TONES.ok));
      S.on(i + 1, () => strip(S, x + i * w, y, [[str(n.k), TONES.ok]], { w }));
      const why = how === 'level'
        ? tr(`第 ${n.y / 56 + 1} 层，从左到右。`, `Level ${n.y / 56 + 1}, from the left.`)
        : how === 'pre'
        ? (n.p ? tr(`从 ${str(n.p.k)} 往${n.p.l === n ? '左' : '右'}走，一到就记下。`, `Go ${n.p.l === n ? 'left' : 'right'} from ${str(n.p.k)} and note it on arrival.`) : tr('从根开始，一到就记下。', 'Start at the root and note it on arrival.'))
        : how === 'in'
        ? (n.l ? tr('它的左子树走完了，轮到它。', 'Its left side is done, so it is next.') : tr('左边没有节点，直接记下。', 'Nothing on its left, so note it.'))
        : n.l || n.r ? tr('它的子树都走完了，轮到它。', 'Everything below it is done, so it is next.') : tr('下面没有节点，直接记下。', 'Nothing below it, so note it.');
      S.step(`${tr('访问', 'Visit')} ${str(n.k)}`, why);
    });
    S.called = `${tr(WALKS[how][1], WALKS[how][2])} ${line.map(n => str(n.k)).join(' ')}`;
    facts(S, [[tr(`${WALKS[how][1]}遍历`, WALKS[how][2]), tr(WALKS[how][3], WALKS[how][4])]], { now: true });
    return true;
  }
);
def('avl avltree balancedtree 平衡二叉树 平衡树', (d, o, S) => {
  const keys = keysOf(d).filter(atMost(14));
  if (!keys.length) return false;
  const H = n => (n ? n.h : 0), up = n => { n.h = 1 + Math.max(H(n.l), H(n.r)); return n; }, bf = n => H(n.l) - H(n.r),
    copy = n => (n ? { k: n.k, h: n.h, l: copy(n.l), r: copy(n.r) } : null), frames = [];
  const rotR = n => { const x = n.l; n.l = x.r; x.r = n; up(n); return up(x); },
    rotL = n => { const x = n.r; n.r = x.l; x.l = n; up(n); return up(x); };
  let root = null, note = '';
  const raw = (n, k) => {
    if (!n) return { k, h: 1 };
    if (cmp(k, n.k) < 0) n.l = raw(n.l, k); else if (cmp(k, n.k) > 0) n.r = raw(n.r, k);
    return up(n);
  };
  const fix = (n, k) => {
    if (!n) return n;
    if (cmp(k, n.k) < 0) n.l = fix(n.l, k); else if (cmp(k, n.k) > 0) n.r = fix(n.r, k);
    up(n);
    const b = bf(n);
    if (b > 1) {
      note = cmp(k, n.l.k) < 0 ? tr(`${str(n.k)} 左边高出 2，右旋一次。`, `${str(n.k)} is left-heavy by 2: rotate right.`)
        : tr(`${str(n.k)} 左高、折向右，先左旋再右旋。`, `${str(n.k)} is left-right heavy: rotate left, then right.`);
      if (cmp(k, n.l.k) > 0) n.l = rotL(n.l);
      return rotR(n);
    }
    if (b < -1) {
      note = cmp(k, n.r.k) > 0 ? tr(`${str(n.k)} 右边高出 2，左旋一次。`, `${str(n.k)} is right-heavy by 2: rotate left.`)
        : tr(`${str(n.k)} 右高、折向左，先右旋再左旋。`, `${str(n.k)} is right-left heavy: rotate right, then left.`);
      if (cmp(k, n.r.k) < 0) n.r = rotR(n.r);
      return rotL(n);
    }
    return n;
  };
  for (const k of keys) {
    root = raw(root, k);
    const before = copy(root);
    note = '';
    root = fix(root, k);
    if (note)
      frames.push(
        [
          before, k, tr(`插入 ${str(k)}，失衡`, `Insert ${str(k)}: unbalanced`),
          tr('有节点左右高度差到了 2。', 'A node’s sides now differ in height by 2.')
        ],
        [copy(root), k, tr('旋转', 'Rotate'), note]
      );
    else
      frames.push([
        before, k, tr(`插入 ${str(k)}`, `Insert ${str(k)}`),
        tr('每个节点左右高度差都不超过 1。', 'Every node’s sides differ by at most 1.')
      ]);
  }
  const shown = frames.slice(-12),
    W = Math.max(...shown.map(f => { const q = placeBinary(f[0]); return Math.max(...q.map(n => n.x)); }));
  shown.forEach(([t, k, label, say], i) => {
    const all = placeBinary(t), w = Math.max(...all.map(n => n.x));
    all.forEach(n => { n.x += (W - w) / 2; });
    S.on(i + 1, i + 1, () => {
      all.forEach(n => [n.l, n.r].forEach(c => c && ballLink(S, n, c)));
      all.forEach(n => {
        const b = bf(n);
        ball(S, n, Math.abs(b) > 1 ? TONES.danger : n.k === k ? TONES.accent : TONES.neutral);
        S.text(n.x + R + 1, n.y - R + 1, fmt(b), {
          z: 11, a: 'l', f: Math.abs(b) > 1 ? TONES.danger.text : C.ink2, h: 1
        });
      });
    });
    S.step(label, say);
  });
  return true;
});
def('heap maxheap minheap 大顶堆 小顶堆 大根堆 小根堆 priorityqueue 堆 二叉堆 优先队列', (d, o, S, key) => {
  const how = `${key} ${str(opt(o, 'order', 'mode', 'variant') ?? '')}`, keys = keysOf(d).filter(atMost(31)),
    isMin = /min|小/i.test(how) || o.min === true || !/max|大/i.test(`${how} ${str(o.title)}`) && !o.max;
  if (keys.length < 2) return false;
  S.called = isMin ? tr('小顶堆', 'Min heap') : tr('大顶堆', 'Max heap');
  const a = [...keys], better = (x, y) => (isMin ? cmp(x, y) < 0 : cmp(x, y) > 0),
    frames = [{
      a: [...a], sw: [], label: tr('按层放进树', 'Fill level by level'),
      say: tr('下标 i 的孩子在 2i+1 和 2i+2。', 'The children of index i sit at 2i+1 and 2i+2.')
    }];
  for (let i = (a.length >> 1) - 1; i >= 0; i--)
    for (let p = i; ;) {
      let b = p;
      for (const c of [2 * p + 1, 2 * p + 2]) if (c < a.length && better(a[c], a[b])) b = c;
      if (b === p) break;
      [a[p], a[b]] = [a[b], a[p]];
      frames.push({
        a: [...a], sw: [p, b], label: tr(`交换 ${str(a[b])} 和 ${str(a[p])}`, `Swap ${str(a[b])} and ${str(a[p])}`),
        say: tr(
          `${str(a[p])} 更${isMin ? '小' : '大'}，上移到下标 ${p}。`,
          `${str(a[p])} is ${isMin ? 'smaller' : 'larger'}, so it moves up to index ${p}.`
        )
      });
      p = b;
    }
  frames.push({
    a: [...a], sw: [], done: true, label: tr('堆成', 'Heap ready'),
    say: tr(
      `每个父节点都不${isMin ? '大' : '小'}于孩子，堆顶 ${str(a[0])} 最${isMin ? '小' : '大'}。`,
      `No parent is ${isMin ? 'larger' : 'smaller'} than its children; the top ${str(a[0])} is the ${isMin ? 'smallest' : 'largest'}.`
    )
  });
  const depth = Math.floor(Math.log2(a.length)), W = Math.max(2 ** depth * 44, a.length * 34),
    pos = i => {
      const l = Math.floor(Math.log2(i + 1)), k = i - (2 ** l - 1);
      return { x: W * (k + 0.5) / 2 ** l, y: l * 54 };
    },
    ay = depth * 54 + 58, cw = Math.min(36, W / a.length), ax = (W - cw * a.length) / 2;
  range(a.length, i => {
    const p = pos(i);
    for (const c of [2 * i + 1, 2 * i + 2]) if (c < a.length) ballLink(S, p, pos(c));
    S.rect(ax + i * cw, ay - 14, cw, 28, { f: C.sheet, s: C.rule2, w: 1.2 });
    S.text(ax + (i + 0.5) * cw, ay + 25, i, { z: 11, f: C.ink2 });
  });
  const show = frames.length > 12 ? [frames[0], ...frames.slice(-11)] : frames;
  range(a.length, i => {
    let from = 0;
    for (let f = 1; f <= show.length; f++) {
      const same = f < show.length && show[f].a[i] === show[from].a[i]
        && show[f].sw.includes(i) === show[from].sw.includes(i) && Boolean(show[f].done) === Boolean(show[from].done);
      if (same) continue;
      const hot = show[from].sw.includes(i),
        t = hot ? TONES.accent : show[from].done && i === 0 ? TONES.ok : TONES.neutral;
      S.on(from + 1, f, () => {
        ball(S, { ...pos(i), k: show[from].a[i] }, t);
        if (hot) S.rect(ax + i * cw + 1, ay - 13, cw - 2, 26, { f: t.soft });
        S.text(ax + (i + 0.5) * cw, ay, str(show[from].a[i]), { b: 600, f: t.text });
      });
      from = f;
    }
  });
  show.forEach(f => S.step(f.label, f.say));
  return true;
});
def('trie prefixtree 字典树 前缀树', (d, o, S) => {
  const words = [...new Set(list(d).map(w => str(w)))].filter(Boolean).filter(atMost(14));
  if (!words.length) return false;
  const root = { k: '', kids: [] };
  for (const w of words) {
    let n = root;
    for (const ch of w) { let k = n.kids.find(q => q.k === ch); if (!k) n.kids.push(k = { k: ch, kids: [] }); n = k; }
    n.end = w;
  }
  let total = 0;
  walk(root, n => { n.w = 34; n.h = 34; total++; });
  if (total > 48) return false;
  tidyTree(root, { gapX: 14, gapY: 26 });
  walk(root, (n, p) => { n.y += 17; if (p) ballLink(S, p, n); });
  walk(root, n => {
    if (n === root) { S.circle(n.x, n.y, 7, { f: C.ink3 }); return; }
    ball(S, n, n.end ? TONES.accent : TONES.neutral);
    if (n.end) {
      S.circle(n.x, n.y, R + 3.5, { s: TONES.accent.line, w: 1.2 });
      S.text(n.x, n.y + R + 13, n.end, { z: 11.5, f: TONES.accent.text, b: 600, h: 1 });
    }
  });
  const letters = sum(words.map(w => [...w].length));
  facts(S, [
    [tr('字母总数', 'Letters'), fmt(letters)], [tr('实际节点', 'Nodes stored'), fmt(total - 1)],
    [tr('共享省下', 'Shared'), fmt(letters - total + 1)]
  ]);
  return true;
});
def('huffman huffmantree huffmancoding 哈夫曼 哈夫曼树 霍夫曼编码 霍夫曼树', (d, o, S) => {
  let freq = typeof d === 'string' && !/[:：=]/.test(d)
    ? [...[...d].reduce((m, c) => m.set(c, (m.get(c) || 0) + 1), new Map())]
    : pairs(d).map(q => [str(q[0]), num(q[1])]);
  freq = freq.filter(q => q[1] > 0).filter(atMost(16));
  if (freq.length < 2) return false;
  let id = 0;
  const heap = freq.map(([k, w]) => ({ k: k === ' ' ? '␣' : k, f: w, kids: [], id: id++ })), leaves = [...heap],
    merges = [];
  while (heap.length > 1) {
    heap.sort((a, b) => a.f - b.f || a.id - b.id);
    const [a, b] = heap.splice(0, 2), n = { f: Number((a.f + b.f).toFixed(6)), kids: [a, b], id: id++ };
    merges.push(n);
    heap.push(n);
  }
  const root = heap[0];
  walk(root, n => { n.w = n.kids.length ? 38 : 40; n.h = 36; });
  tidyTree(root, { gapX: 12, gapY: 26 });
  (function code(n, c) { n.code = c; n.kids.forEach((k, i) => code(k, c + i)); })(root, '');
  walk(root, n => { n.y += 18; });
  leaves.forEach(n => {
    S.rect(n.x - 19, n.y - 18, 38, 36, { f: TONES.info.soft, s: TONES.info.line, w: 1.4, r: 7 });
    S.text(n.x, n.y - 7, n.k, { b: 700, f: TONES.info.text, z: 14 });
    S.text(n.x, n.y + 9, fmt(n.f), { z: 11.5, f: C.ink2 });
  });
  merges.forEach((n, i) => {
    const at = i + 1;
    S.on(at, () => {
      n.kids.forEach((k, j) => {
        ballLink(S, n, k);
        S.text((n.x + k.x) / 2 + (k.x < n.x ? -9 : 9), (n.y + k.y) / 2, j, {
          z: 12, b: 700, f: TONES.accent.text, h: 1
        });
      });
      S.circle(n.x, n.y, R, { f: C.sheet, s: C.ink3, w: 1.4 });
      S.text(n.x, n.y, fmt(n.f), { b: 600, z: String(n.f).length > 3 ? 11 : 13 });
    });
    S.step(
      tr(`第 ${at} 次合并`, `Merge ${at}`),
      tr(
        `最小的两份 ${fmt(n.kids[0].f)} 和 ${fmt(n.kids[1].f)}，合成 ${fmt(n.f)}。`,
        `The two smallest, ${fmt(n.kids[0].f)} and ${fmt(n.kids[1].f)}, make ${fmt(n.f)}.`
      )
    );
  });
  const last = merges.length;
  const bits = sum(leaves.map(n => n.f * n.code.length)),
    flat = Math.ceil(Math.log2(leaves.length)) * sum(leaves.map(n => n.f));
  S.on(last, () => facts(S, [
    ...leaves.sort((a, b) => a.code.length - b.code.length || (a.code < b.code ? -1 : 1)).map(n => [n.k, n.code]),
    [tr('总长', 'Total'), tr(`${fmt(bits)} 位，定长要 ${fmt(flat)} 位`, `${fmt(bits)} bits, fixed length needs ${fmt(flat)}`)]
  ]));
  return true;
});

/* ---------------------------------------------------- recursion & math */
const RULES = {
  fib: ['fib(n-1)+fib(n-2)', { 0: 0, 1: 1 }], fact: ['n*fact(n-1)', { 0: 1, 1: 1 }],
  factorial: ['n*factorial(n-1)', { 0: 1, 1: 1 }], hanoi: ['hanoi(n-1)+1+hanoi(n-1)', { 0: 0, 1: 1 }],
  sum: ['n+sum(n-1)', { 0: 0, 1: 1 }], climb: ['climb(n-1)+climb(n-2)', { 0: 1, 1: 1 }]
};
def('recursion recursiontree recursive calltree 递归 递归树 调用树', (d, o, S) => {
  const bare = str(Array.isArray(d) ? d[0] : isObj(d) ? opt(d, 'call', 'fn', 'f', 'function', 'name') : d),
    size = num(opt(isObj(d) ? d : o, 'n', 'input', 'arg')), call = /\(/.test(bare) ? bare : `${bare}(${size ?? 4})`,
    m = /^([a-zA-Z_]\w*)\s*\(\s*(\d+)\s*\)/.exec(call);
  if (!m) return false;
  const name = m[1],
    rule = opt(o, 'rule', 'def', 'formula') ?? opt(isObj(d) ? d : {}, 'rule') ?? RULES[name.toLowerCase()]?.[0],
    base = opt(o, 'base', 'bases') ?? opt(isObj(d) ? d : {}, 'base') ?? RULES[name.toLowerCase()]?.[1]
      ?? { 0: 0, 1: 1 };
  if (!rule) return false;
  const body = String(rule).replace(/^.*?=(?!=)/, ''),
    bases = isObj(base) ? base : Object.fromEntries(pairs(base).map(q => [q[0], num(q[1])]));
  let total = 0;
  const ruleName = RULES[name.toLowerCase()] && !opt(o, 'rule')
    ? RULES[name.toLowerCase()][0].slice(0).match(/[a-z]+(?=\()/)[0]
    : name;
  const run = n => {
    if (++total > 90) throw 0;
    const t = T(`${name}(${n})`, [], { arg: n });
    if (String(n) in bases || n <= 0) { t.val = num(bases[n]) ?? 0; t.base = true; return t; }
    let s = body;
    const re = new RegExp(`${ruleName}\\s*\\(([^()]*)\\)`);
    for (let k = 0; k < 6; k++) {
      const q = re.exec(s);
      if (!q) break;
      const a = parse(q[1]);
      if (!a) throw 0;
      const kid = run(Math.floor(build(a)({ n, x: n })));
      t.kids.push(kid);
      s = s.replace(q[0], `(${kid.val})`);
    }
    const e = parse(s);
    t.val = e ? build(e)({ n, x: n }) : NaN;
    return t;
  };
  let t;
  try { t = run(Number(m[2])); } catch { return false; }
  if (total > 45) return false;
  const seen = new Map();
  walk(t, n => { seen.set(n.arg, (seen.get(n.arg) || 0) + 1); });
  const first = new Set();
  walk(t, n => {
    n.size = nodeSize(n.label, '', { z: 12.5, px: 16, min: 44 });
    n.w = n.size.w;
    n.h = 28;
    n.size.h = 28;
  });
  tidyTree(t, { gapX: 8, gapY: 34 });
  walk(t, (n, p) => {
    if (p) {
      S.path(`M${P(p.x, p.y + 28)}L${P(n.x, n.y)}`, { s: C.rule2, w: 1.4, l: 'back' }, [n.x, n.y, n.x, n.y]);
      S.text((p.x + n.x) / 2 + (n.x <= p.x ? -9 : 9), (p.y + 28 + n.y) / 2, fmt(n.val), {
        z: 11.5, b: 600, f: TONES.ok.text, h: 1
      });
    }
  });
  walk(t, n => {
    const again = seen.get(n.arg) > 1 && !n.base && first.has(n.arg);
    first.add(n.arg);
    node(S, n.x, n.y + 14, n.size, { t: n.base ? TONES.ok : again ? TONES.warn : TONES.info, m: 0 });
  });
  const repeats = [...seen].filter(([k, c]) => c > 1 && !(String(k) in bases));
  facts(S, [
    [tr('结果', 'Result'), `${name}(${m[2]}) = ${fmt(t.val)}`], [tr('调用次数', 'Calls'), fmt(total)],
    [tr('不同的参数', 'Distinct arguments'), fmt(seen.size)],
    repeats.length
      && [tr('橙色：重复计算', 'Amber: repeated work'), repeats.map(([k, c]) => `${name}(${k}) ×${c}`).join(', ')]
  ]);
  return true;
});
def('factor factortree primefactors factorization 质因数分解 因数树 分解质因数', (d, o, S) => {
  const n = Math.round(num([].concat(d)[0]));
  if (!(n > 1) || n > 1e9) return false;
  const primes = factorize(n),
    grow = (v, ps) => (ps.length < 2 ? { v, kids: [], prime: true }
      : { v, kids: [{ v: ps[0], kids: [], prime: true }, grow(v / ps[0], ps.slice(1))] }),
    t = grow(n, primes);
  walk(t, q => { q.w = Math.max(34, measureTextWidth(String(q.v), 13) + 14); q.h = 34; });
  tidyTree(t, { gapX: 20, gapY: 24 });
  walk(t, (q, p) => { q.y += 17; if (p) ballLink(S, p, q); });
  walk(t, q => {
    const c = q.prime ? TONES.accent : TONES.neutral;
    if (q.prime)
      S.circle(q.x, q.y, Math.max(R, q.w / 2 - 2), { f: c.soft, s: c.line, w: 1.6 });
    else
      S.rect(q.x - q.w / 2, q.y - 15, q.w, 30, { f: c.soft, s: c.line, w: 1.4, r: 7 });
    S.text(q.x, q.y, fmt(q.v), { b: 700, f: c.text });
  });
  const pw = [...primes.reduce((m, p) => m.set(p, (m.get(p) || 0) + 1), new Map())];
  facts(S, [
    [fmt(n), `= ${pw.map(([p, k]) => p + (k > 1 ? sup(k) : '')).join(' × ')}`],
    [tr('因数个数', 'Divisors'), fmt(pw.reduce((a, [, k]) => a * (k + 1), 1))]
  ]);
  return true;
});
def('expr expression expressiontree ast 表达式树 表达式 抽象语法树', (d, o, S) => {
  const src = str(Array.isArray(d) ? d[0] : d, 200), t0 = parse(src);
  if (!t0) return false;
  const conv = t => (t.n !== undefined ? { label: fmt(t.n), kids: [], val: t.n }
    : t.v ? { label: t.v, kids: [] }
    : t.f ? { label: t.f, kids: t.args.map(conv), op: 1, t }
    : t.op === 'neg' ? { label: '−', kids: [conv(t.a)], op: 1, t }
    : { label: { '*': '×', '/': '÷', '-': '−', '^': '^', '+': '+' }[t.op], kids: [conv(t.a), conv(t.b)], op: 1, t });
  const root = conv(t0), numeric = !varsOf(t0).size;
  if (count(root) > 40) return false;
  walk(root, n => { n.w = Math.max(34, measureTextWidth(n.label, 13) + 14); n.h = 34; });
  tidyTree(root, { gapX: 18, gapY: 26 });
  walk(root, (n, p) => { n.y += 17; if (p) ballLink(S, p, n); });
  walk(root, n => {
    const c = n.op ? TONES.info : TONES.neutral;
    S.circle(n.x, n.y, Math.max(R, n.w / 2 - 4), { f: c.soft, s: c.line, w: 1.5 });
    S.text(n.x, n.y, n.label, { b: 700, f: c.text, z: n.op && n.label.length < 2 ? 16 : 13 });
  });
  if (numeric) {
    const order = [];
    (function post(n) { n.kids.forEach(post); if (n.op) order.push(n); })(root);
    if (order.length <= 12)
      order.forEach((n, i) => {
        n.val = build(n.t)({});
        const args = n.kids.map(k => fmt(k.val));
        S.on(i + 1, () => S.chip(
          n.x + Math.max(R, n.w / 2 - 4) + 4 + measureTextWidth(fmt(n.val), 12) / 2, n.y - 17, fmt(n.val),
          { t: TONES.accent, px: 10 }
        ));
        S.step(
          tr(`第 ${i + 1} 步`, `Step ${i + 1}`),
          n.kids.length > 1 ? `${args[0]} ${n.label} ${args[1]} = ${fmt(n.val)}`
            : `${n.label}(${args[0]}) = ${fmt(n.val)}`
        );
      });
  }
  facts(S, [[tr('式子', 'Expression'), show(t0) + (numeric ? ` = ${fmt(build(t0)({}))}` : '')]]);
  return true;
});
def('segtree segmenttree 线段树', (d, o, S) => {
  const a = nums(d).filter(atMost(16));
  if (a.length < 2) return false;
  const mode = str(opt(o, 'op', 'mode') ?? 'sum').toLowerCase(),
    f = /max|大/.test(mode) ? Math.max : /min|小/.test(mode) ? Math.min : (x, y) => x + y;
  const make = (l, r) => {
      if (l === r) return { l, r, v: a[l], kids: [] };
      const m = (l + r) >> 1, A = make(l, m), B = make(m + 1, r);
      return { l, r, v: f(A.v, B.v), kids: [A, B] };
    },
    t = make(0, a.length - 1);
  walk(t, n => { n.w = 48; n.h = 38; });
  tidyTree(t, { gapX: 8, gapY: 26 });
  const q = nums(opt(o, 'query', 'range') ?? []), used = new Set();
  if (q.length > 1)
    (function pick(n) {
      if (n.r < q[0] || n.l > q[1]) return;
      if (n.l >= q[0] && n.r <= q[1]) { used.add(n); return; }
      n.kids.forEach(pick);
    })(t);
  walk(t, (n, p) => {
    if (p) S.path(`M${P(p.x, p.y + 38)}L${P(n.x, n.y)}`, { s: C.rule2, w: 1.4, l: 'back' });
    const c = used.has(n) ? TONES.accent : n.kids.length ? TONES.info : TONES.neutral;
    S.rect(n.x - 24, n.y, 48, 38, { f: c.soft, s: c.line, w: 1.4, r: 6 });
    S.text(n.x, n.y + 13, fmt(n.v), { b: 700, f: c.text });
    S.text(n.x, n.y + 28, n.l === n.r ? `[${n.l}]` : `[${n.l}, ${n.r}]`, { z: 10.5, f: C.ink2 });
  });
  if (used.size)
    facts(S, [
      [tr(`查询 [${q[0]}, ${q[1]}]`, `Query [${q[0]}, ${q[1]}]`), fmt([...used].map(n => n.v).reduce(f))],
      [tr('只用到', 'Nodes used'), fmt(used.size)]
    ]);
  return true;
});
def('probtree probabilitytree 概率树 树形图概率', (d, o, S) => {
  const read = q => {
    if (Array.isArray(q))
      return q.map(e => {
        if (Array.isArray(e)) {
          const p = e.slice(1).find(z => !Array.isArray(z) && !isObj(z) && isNum(num(z))),
            kids = e.slice(1).find(z => Array.isArray(z) || isObj(z));
          return { k: str(e[0]), p: num(p), raw: p, kids: kids ? read(kids) : [] };
        }
        if (isObj(e)) {
          const p = opt(e, 'p', 'prob', 'probability', 'value'), kids = opt(e, ...KIDS, 'then', 'next');
          return { k: str(e), p: num(p), raw: p, kids: kids ? read(kids) : [] };
        }
        const m = pairs([e])[0];
        return { k: str(m[0]), p: num(m[1]), raw: m[1], kids: [] };
      });
    if (isObj(q))
      return Object.entries(q).map(([k, v]) => {
        if (isNum(num(v))) return { k, p: num(v), raw: v, kids: [] };
        if (Array.isArray(v)) return { k, p: num(v[0]), raw: v[0], kids: v[1] ? read(v[1]) : [] };
        const m = /^(.*?)[\s:：(（]+([\d./%]+)[)）]?$/.exec(k);
        return {
          k: m ? m[1] : k, p: num(m ? m[2] : opt(v, 'p') ?? null), raw: m?.[2],
          kids: read(Object.fromEntries(Object.entries(v).filter(([z]) => z !== 'p')))
        };
      });
    return [];
  };
  let kids = read(d);
  if (!kids.length) return false;
  const stages = num(opt(o, 'stages', 'times', 'n'));
  if (stages > 1 && kids.every(k => !k.kids.length)) {
    const again = n => kids.map(k => ({ ...k, kids: n > 1 ? again(n - 1) : [] }));
    kids = again(Math.min(4, stages));
  }
  const root = { k: '', kids, joint: 1, path: [] };
  let leaves = 0;
  (function go(n) {
    n.kids.forEach(k => { k.joint = n.joint * (k.p ?? NaN); k.path = [...n.path, k]; go(k); });
    if (!n.kids.length) leaves++;
  })(root);
  if (leaves > 18) return false;
  walk(root, n => {
    n.w = n.kids.length ? 28 : 30;
    n.h = n === root ? 8 : Math.max(44, measureTextWidth(n.k, 13) + 18);
  });
  const deep = [0];
  walk(root, n => { const l = n.path.length; deep[l] = Math.max(deep[l] || 0, n.h); });
  tidyTree(root, { gapX: 7, gapY: 62 });
  let lastX = 0;
  walk(root, n => { [n.X, n.Y] = [n.y, n.x]; lastX = Math.max(lastX, n.X + n.h); });
  const text = k => (typeof k.raw === 'string' ? k.raw.trim() : fmt(k.p, 3));
  S.circle(4, root.Y, 5, { f: C.head });
  walk(root, (n, p) => {
    if (!p) return;
    const x1 = p === root ? 10 : p.X + p.h, x2 = n.X, t = toneAt(p.kids.indexOf(n));
    S.path(`M${P(x1, p.Y)}L${P(x2, n.Y)}`, { s: C.ink3, w: 1.5, l: 'back' });
    S.text((x1 + x2) / 2, (p.Y + n.Y) / 2 - (Math.abs(p.Y - n.Y) < 6 ? 9 : 0), text(n), {
      z: 12, b: 600, h: 1, f: t.text
    });
    S.rect(x2, n.Y - 13, n.h, 26, { f: t.soft, s: t.line, w: 1.3, r: 13 });
    S.text(x2 + n.h / 2, n.Y, n.k, { b: 600, f: t.text });
  });
  walk(root, n => {
    if (n.kids.length || n === root || !isNum(n.joint)) return;
    S.text(
      lastX + 16, n.Y,
      [
        [`${n.path.length > 1 ? n.path.map(text).join(' × ') : 'P'} = `, { f: C.ink2 }],
        [fmt(n.joint, 4), { b: 700, f: C.head }]
      ],
      { a: 'l', z: 12.5 }
    );
  });
  return true;
});
def('decision decisiontree 决策树 判断树', (d, o, S) => {
  const YES = ['yes', 'true', '是', 'y', 'ifYes'], NO = ['no', 'false', '否', 'n', 'ifNo'],
    read = q => {
      if (!isObj(q) && !Array.isArray(q)) return T(q);
      if (Array.isArray(q))
        return T(
          q[0],
          q.slice(1).map((k, i) => ({ ...read(k), edge: q.length === 3 ? [tr('是', 'Yes'), tr('否', 'No')][i] : '' })),
          { ask: q.length > 1 }
        );
      const label = opt(q, 'q', 'question', 'if', 'label', 'ask', '问'), yes = opt(q, ...YES), no = opt(q, ...NO);
      if (label !== undefined && (yes !== undefined || no !== undefined))
        return T(
          label,
          [
            yes !== undefined && { ...read(yes), edge: tr('是', 'Yes') },
            no !== undefined && { ...read(no), edge: tr('否', 'No') }
          ].filter(Boolean),
          { ask: true }
        );
      const e = Object.entries(q);
      if (label === undefined && e.length === 1 && isObj(e[0][1]))
        return T(e[0][0], Object.entries(e[0][1]).map(([k, v]) => ({ ...read(v), edge: k })), { ask: true });
      return readTree(q);
    };
  const t = read(d);
  if (!t || count(t) < 3 || count(t) > 40) return false;
  const ends = [];
  walk(t, n => { if (!n.kids.length) ends.push(n); });
  dress(ends);
  drawTree(S, t, {
    max: 160, tight: ends.length > 6, dir: count(t) > 14 ? 'LR' : null,
    tone: n => (n.kids.length ? TONES.info : TONES.ok)
  });
  return true;
});
def('minimax gametree alphabeta 博弈树 极大极小 剪枝', (d, o, S) => {
  const read = q => (Array.isArray(q) ? { kids: q.map(read) } : { v: num(q), kids: [] }), t = read(d);
  if (!t.kids.length || count(t) > 45) return false;
  const prune = opt(o, 'prune', 'alphabeta', 'alphaBeta') !== false,
    first = !/min|小/.test(str(opt(o, 'first', 'root') ?? 'max'));
  const run = (n, max, a, b) => {
    if (!n.kids.length) return n.v;
    let v = max ? -Infinity : Infinity;
    n.kids.forEach(k => {
      if (prune && a >= b) { walk(k, q => { q.cut = true; }); return; }
      const w = run(k, !max, a, b);
      if (max ? w > v : w < v) { v = w; n.best = k; }
      if (max) a = Math.max(a, v); else b = Math.min(b, v);
    });
    n.v = v;
    return v;
  };
  run(t, first, -Infinity, Infinity);
  walk(t, n => { n.w = 36; n.h = 34; });
  tidyTree(t, { gapX: 12, gapY: 34 });
  const on = new Set();
  for (let n = t; n; n = n.best) on.add(n);
  walk(t, (n, p) => {
    n.y += 17;
    if (p)
      S.path(`M${P(p.x, p.y + 15)}L${P(n.x, n.y - 15)}`, {
        s: n.cut ? C.rule2 : on.has(n) && on.has(p) ? TONES.accent.line : C.ink3, w: on.has(n) && on.has(p) ? 2.6 : 1.4,
        d: n.cut ? '3 4' : 0, l: 'back'
      });
  });
  (function go(n, max) {
    const c = n.cut ? TONES.muted : on.has(n) ? TONES.accent : max ? TONES.info : TONES.teal, { x, y } = n;
    if (!n.kids.length)
      S.rect(x - 16, y - 14, 32, 28, {
        f: c === TONES.info || c === TONES.teal ? C.sheet : c.soft,
        s: n.cut ? C.rule2 : c === TONES.accent ? c.line : C.ink3, w: 1.4, r: 5
      });
    else
      S.poly(
        max ? [[x, y - 18], [x + 20, y + 15], [x - 20, y + 15]] : [[x, y + 18], [x + 20, y - 15], [x - 20, y - 15]],
        { f: c.soft, s: c.line, w: 1.5, j: 1 }
      );
    S.text(
      x, y + (n.kids.length ? (max ? 5 : -5) : 0), n.cut && n.v === undefined ? '×' : fmt(n.v),
      { b: 700, z: 12.5, f: n.cut ? C.ink3 : c.text }
    );
    n.kids.forEach(k => go(k, !max));
  })(t, first);
  const cut = [];
  walk(t, n => { if (n.cut && !n.kids.length) cut.push(n); });
  facts(S, [
    [tr('△ 取最大　▽ 取最小　根的值', '△ takes max   ▽ takes min   Root'), fmt(t.v)],
    cut.length && [tr('剪掉的叶子', 'Leaves pruned'), fmt(cut.length)]
  ]);
  return true;
});
def('tournament bracket knockout 淘汰赛 对阵图', (d, o, S) => {
  const names = list(d).map(q => str(q)).filter(Boolean);
  if (names.length < 2 || names.length > 16) return false;
  const size = 2 ** Math.ceil(Math.log2(names.length)), seeds = [...names, ...Array(size - names.length).fill('')],
    winners = list(opt(o, 'winners', 'results') ?? []).map(q => str(q)).filter(sure(q => !q || names.includes(q))),
    H = 34,
    W = Math.min(130, Math.max(80, ...names.map(n => measureTextWidth(n, 13) + 26)));
  let round = seeds.map((k, i) => ({ k, y: i * H })), x = 0, used = 0;
  const rounds = Math.log2(size);
  for (let r = 0; r <= rounds; r++) {
    round.forEach(q => {
      if (r === 0 && !q.k) return;
      const win = r === rounds && q.k;
      S.rect(x, q.y - 13, W, 26, {
        f: win ? TONES.ok.soft : q.k ? C.sheet : C.paper, s: win ? TONES.ok.line : C.rule2, w: 1.3, r: 5
      });
      S.text(x + W / 2, q.y, q.k || '?', { b: r ? 600 : 500, f: q.k ? (win ? TONES.ok.text : C.ink) : C.ink3 });
    });
    if (r === rounds) break;
    const next = [];
    for (let i = 0; i < round.length; i += 2) {
      const [a, b] = [round[i], round[i + 1]], y = (a.y + b.y) / 2,
        k = !b.k && r === 0 ? a.k : !a.k && r === 0 ? b.k : winners[used++] || '';
      for (const q of [a, b])
        if (r || q.k)
          S.path(
            `M${P(x + W, q.y)}h13V${P(y)}h13`,
            { s: k && k === q.k ? TONES.accent.line : C.rule2, w: k && k === q.k ? 2 : 1.4, l: 'back' },
            [x + W, q.y, x + W + 26, y]
          );
      next.push({ k, y });
    }
    round = next;
    x += W + 26;
  }
  return true;
});
