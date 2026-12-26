/** Node-link kinds: networks, state machines, algorithms on graphs, structure diagrams. */
import { C, P, Scene, TONES, atMost, clamp, dress, facts, fmt, isNum, isObj, list, measureTextWidth, node, nodeSize, nodeTone, noteOf, num, nums, of, opt, pairs, range, str, sub, sum, sure, toneAt, toneOf, tr, wrapText } from './core.js';
import { card, drawHub, drawRound, hubOf, roundOf } from './journey.js';
import { border, flow, layered, network, ring } from './layout.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };

/* ------------------------------------------------------ reading a graph */
/** What a tutor may say about one node besides its words. */
export const marksOf = q => {
  if (!isObj(q)) return {};
  const out = { icon: str(q.icon), tag: str(q.tag ?? q.badge, 16) };
  for (const k of ['emphasis', 'missing', 'dashed', 'struck', 'faded']) if (q[k]) out[k] = true;
  if (['accent', 'highlight', 'important', 'primary', 'center', 'focus', 'main', 'core'].some(k => q[k] === true))
    out.emphasis = true;
  return out;
};
const LINK = /\s*(<-+>|<=+>|↔|-+>|=+>|→|⇒|~>|-->|—+|--+|-(?=\s*[^\s\d>-])|-(?=\d))\s*/;
/** Edge strings ("A->B:3", "A-B 5", "A->B->C"), arrays, objects or an adjacency map. */
export function readGraph(d, o = {}) {
  const nodes = [], index = new Map(), edges = [];
  const add = (key, more = {}) => {
    const k = String(isObj(key) ? key.id ?? str(key) : key).trim();
    if (!index.has(k)) {
      if (nodes.length >= 128) throw new RangeError('Too many diagram nodes');
      index.set(k, nodes.length);
      nodes.push({
        id: k, label: isObj(key) ? str(key) || k : str(k), note: isObj(key) ? noteOf(key) : '',
        tone: isObj(key) ? opt(key, 'tone', 'color') : undefined, shape: isObj(key) ? key.shape : undefined,
        group: isObj(key) ? str(key.group) : '', at: isObj(key) ? key.step : undefined, ...marksOf(key), ...more
      });
    }
    return index.get(k);
  };
  const given = o.nodes ?? (isObj(d) ? d.nodes : undefined);
  for (const n of list(given ?? [])) add(Array.isArray(n) ? { label: n[0], note: n[1] } : n);
  const ref = k => (isNum(k) && given && nodes[k] ? k : add(k));
  const put = (a, b, label, q = {}) => {
    if (a === undefined || b === undefined || a === '' || b === '') return;
    if (edges.length >= 256) throw new RangeError('Too many diagram edges');
    edges.push({
      from: ref(a), to: ref(b), label: label === undefined || label === null ? '' : str(label, 60), raw: label, ...q
    });
  };
  const line = s => {
    let text = String(s).trim();
    if (!text) return;
    if (!LINK.test(text)) { add(text); return; }
    let label;
    const m = /^(.*?[^\s:：])\s*[:：]\s*(.+)$/.exec(text);
    if (m && LINK.test(m[1])) {
      text = m[1];
      label = m[2];
    } else {
      const w = /^(.*\S)\s+([-+]?\d+(?:\.\d+)?)$/.exec(text) || /^(.*?)\s*[(（]([^()（）]+)[)）]$/.exec(text);
      if (w && LINK.test(w[1])) { text = w[1]; label = w[2]; }
    }
    const parts = text.split(LINK);
    for (let i = 1; i < parts.length; i += 2) {
      const op = parts[i], both = /^<|↔/.test(op), dir = both || /[>→⇒]/.test(op);
      for (const a of parts[i - 1].split(/\s*[,，]\s*/))
        for (const b of parts[i + 1].split(/\s*[,，]\s*/)) put(a, b, label, { both, free: !dir });
    }
  };
  let rows = isObj(d) ? opt(d, 'edges', 'links', 'transitions') : d;
  if (isObj(d) && !rows) {
    for (const [a, q] of Object.entries(d)) {
      if (['nodes', 'start', 'accept', 'end'].includes(a)) continue;
      add(a);
      if (isObj(q))
        for (const [b, w] of Object.entries(q)) put(a, b, w);
      else
        for (const b of list(q)) Array.isArray(b) ? put(a, b[0], b[1]) : put(a, isObj(b) ? str(b) : b, undefined);
    }
    rows = [];
  }
  if (typeof rows === 'string') rows = rows.split(/\s*[;；\n]\s*|\s*[,，]\s*(?=[^,，]*(?:->|→|-))/);
  for (const e of rows || []) {
    if (typeof e === 'string')
      line(e);
    else if (Array.isArray(e)) {
      if (e.length === 1) add(e[0]); else put(e[0], e[1], e[2], { more: e.slice(3) });
    } else if (isObj(e)) {
      const a = opt(e, 'from', 'source', 'a', 'start', 'u'), b = opt(e, 'to', 'target', 'b', 'end', 'v');
      if (a !== undefined && b !== undefined)
        put(a, b, opt(e, 'label', 'weight', 'w', 'cost', 'text', 'on', 'value'), {
          both: opt(e, 'both', 'bidirectional'), dash: opt(e, 'dashed', 'dash'), tone: opt(e, 'tone', 'color'),
          at: e.step
        });
      else
        add(e);
    }
  }
  return {
    nodes, edges, index, find: k => index.get(String(k ?? '').trim()) ?? nodes.findIndex(n => n.label === str(k))
  };
}

/* --------------------------------------------------------------- drawing */
const fits = L =>
  L.crossings * 60 + Math.max(0, L.w - 700) * 1.6 + Math.max(0, L.h - 400) * 1.1 + L.h * 0.45 + L.w * 0.07;
/** Edges that lead back to where the flow already was, found by walking it in the order it is told. */
function backEdges(g) {
  const state = g.nodes.map(() => 0), back = new Set(),
    into = new Set(g.edges.filter(e => e.from !== e.to).map(e => e.to));
  const walk = i => {
    state[i] = 1;
    for (const e of g.edges)
      if (e.from === i && e.to !== i) { if (state[e.to] === 1) back.add(e); else if (!state[e.to]) walk(e.to); }
    state[i] = 2;
  };
  g.nodes.forEach((_, i) => { if (!into.has(i) && !state[i]) walk(i); });
  g.nodes.forEach((_, i) => { if (!state[i]) walk(i); });
  return back;
}
/** Ways round the outside for edges that lead back, leaving out those with a card in the way. */
function arcsAround(g, back, across) {
  const box = n => {
      const w = n.size.w / 2 + (n.shape === 'diamond' ? 12 : 0), h = n.size.h / 2 + (n.shape === 'diamond' ? 7 : 0);
      return [n.x - w, n.y - h, n.x + w, n.y + h];
    },
    all = g.nodes.map(box), out = [],
    far = e => Math.abs(g.nodes[e.from].x - g.nodes[e.to].x) + Math.abs(g.nodes[e.from].y - g.nodes[e.to].y);
  for (const e of [...back].sort((p, q) => far(p) - far(q))) {
    const A = all[e.from], B = all[e.to], a = g.nodes[e.from], b = g.nodes[e.to], [l, h] = across ? [0, 2] : [1, 3],
      lo = Math.min(across ? a.x : a.y, across ? b.x : b.y), hi = Math.max(across ? a.x : a.y, across ? b.x : b.y),
      near = all.filter(n => n[h] > lo && n[l] < hi);
    let clear = null;
    // Above or at the right first, then the other side.
    for (const s of across ? [-1, 1] : [1, -1]) {
      const edge = n => (across ? (s < 0 ? n[1] : n[3]) : s < 0 ? n[0] : n[2]),
        reach = s * Math.max(...near.map(n => s * edge(n))) + s * (26 + out.filter(q => q.s === s).length * 21),
        from = edge(A) + s, to = edge(B) + s * 2, c = (8 * reach - from - to) / 6,
        p = across ? [[a.x, from], [a.x, c], [b.x, c], [b.x, to]] : [[from, a.y], [c, a.y], [c, b.y], [to, b.y]];
      const free = range(23, i => {
        const k = (i + 1) / 24, u = 1 - k,
          at = [0, 1].map(j =>
            u * u * u * p[0][j] + 3 * u * u * k * p[1][j] + 3 * u * k * k * p[2][j] + k * k * k * p[3][j]);
        return all.some((n, j) =>
          j !== e.from && j !== e.to && at[0] > n[0] - 5 && at[0] < n[2] + 5 && at[1] > n[1] - 5 && at[1] < n[3] + 5);
      }).every(hit => !hit);
      if (free) {
        clear = { e, p, s, across, mid: across ? [(a.x + b.x) / 2, reach] : [reach, (a.y + b.y) / 2] };
        break;
      }
    }
    if (clear) out.push(clear);
  }
  return out;
}
/** Ranks for what is connected; parts without any relation stand in rows below instead of making one rank endless. */
function placed(boxes, links, options) {
  const tied = boxes.map((_, i) => options.ranks || links.some(e => e.from === i || e.to === i)),
    some = tied.filter(Boolean).length;
  if (boxes.length - some < 2) return layered(boxes, links, options);
  const seat = [], kept = boxes.filter((_, i) => tied[i] && seat.push(i)), index = new Map(seat.map((i, k) => [i, k])),
    L = some ? layered(kept, links.map(e => ({ ...e, from: index.get(e.from), to: index.get(e.to) })), options)
      : { w: 0, h: 0, place: [], routes: [], crossings: 0, dir: options.dir },
    wide = Math.max(L.w, 560), place = boxes.map((_, i) => (tied[i] ? L.place[index.get(i)] : null));
  let x = 0, y = some ? L.h + 26 : 0, high = 0, w = L.w;
  boxes.forEach((b, i) => {
    if (tied[i]) return;
    if (x && x + b.w > wide) { x = 0; y += high + 14; high = 0; }
    place[i] = [x + b.w / 2, y + b.h / 2];
    x += b.w + 14;
    w = Math.max(w, x - 14);
    high = Math.max(high, b.h);
  });
  return { ...L, place, w, h: y + high };
}
/** Layered drawing with ports, label slots and clickable relations. */
export function drawLayered(S, g, q = {}) {
  let back = q.arcs && g.nodes.length < 16 ? [...backEdges(g)] : [];
  while (back.length && back.length < 4) {
    // Laid out on a spare sheet first: an edge gets its arc only where the way round is clear.
    const rest = { ...g, edges: g.edges.filter(e => !back.includes(e)) }, plan = { ...q, arcs: false },
      arcs = arcsAround(g, back, drawLayered(new Scene(), rest, plan).dir === 'LR');
    if (arcs.length < back.length)
      back = arcs.map(arc => arc.e);
    else {
      const L = drawLayered(S, rest, plan);
      arcs.forEach(({ e, p, mid, across }, i) => S.tag(`data-ve="${e.from}-${e.to}"`, () => {
        const t = q.edgeTone?.(e, i) || (e.tone ? toneOf(e.tone) : TONES.accent),
          z = { z: 12, b: 600, f: t.text, h: 1 };
        S.curve(...p, { s: t.line, w: 2, e: 9, d: e.dash ? '5 4' : 0 });
        if (!e.label) return;
        if (across)
          S.para(...mid, e.label, Math.max(110, Math.abs(p[0][0] - p[3][0]) - 60), { ...z, n: 2 });
        else {
          const lines = wrapText(e.label, 96, 12, 3), side = mid[0] > p[0][0] ? 1 : -1;
          lines.forEach((l, k) => S.text(
            mid[0] + side * 7, mid[1] + (k - (lines.length - 1) / 2) * 15, l, { ...z, a: side > 0 ? 'l' : 'r' }
          ));
        }
      }));
      return L;
    }
  }
  // A large graph gets smaller cards, so it still fits on the page.
  const tight = g.nodes.length > 11, loops = new Map();
  g.edges.forEach((e, i) => { if (e.from === e.to) loops.set(e.from, [...(loops.get(e.from) || []), i]); });
  g.nodes.forEach(n => {
    n.size = n.size
      || (n.dot ? { w: 14, h: 14, lines: [], sub: [], z: 12 }
        : nodeSize(n.label, n.note, { max: q.max || 148, min: q.min || 54, tight,
          icon: n.shape === 'diamond' || n.shape === 'circle' ? '' : n.icon }));
    if (n.shape === 'circle') { const r = Math.max(38, n.size.w, n.size.h); n.size = { ...n.size, w: r, h: r }; }
    if (n.shape === 'diamond') n.size = { ...n.size, w: n.size.w + 14, h: n.size.h + 8 };
  });
  // Loops sit across the flow: beside a node when ranks run down, above it when they run right.
  const wide = i => (loops.has(i)
    ? 2 * (30 + Math.max(0, ...loops.get(i).map(k => measureTextWidth(g.edges[k].label, 12))))
    : 0);
  const boxes = dir => g.nodes.map((n, i) => (dir === 'LR' ? { w: n.size.w, h: n.size.h + (loops.has(i) ? 88 : 0) }
      : { w: n.size.w + wide(i), h: n.size.h })),
    links = g.edges.map(e => ({
      from: e.from, to: e.to,
      label: e.label
        ? (() => {
            e.lines = wrapText(e.label, 120, 12, 2);
            return { w: Math.max(...e.lines.map(l => measureTextWidth(l, 12))), h: e.lines.length * 15 + 3 };
          })()
        : null
    }));
  const tries = (q.dir ? [q.dir] : ['LR', 'TB']).map(dir => placed(boxes(dir), links, {
      dir, gapN: q.gapN ?? 26, gapR: q.gapR ?? (dir === 'LR' ? 34 : tight ? 24 : 30), ranks: q.ranks
    })),
    L = tries.sort((a, b) => fits(a) - fits(b))[0], flip = L.dir === 'LR', up = q.up;
  const Y = y => (up && !flip ? L.h - y : y);
  g.nodes.forEach((n, i) => { n.x = L.place[i][0]; n.y = Y(L.place[i][1]); });
  const twin = new Set(g.edges.filter(e => g.edges.some(f => f.from === e.to && f.to === e.from && f !== e))
    .map(e => `${e.from}-${e.to}`));
  g.edges.forEach((e, i) => {
    const t = q.edgeTone?.(e, i) || (e.tone ? toneOf(e.tone) : null), s = t ? t.line : C.ink3,
      look = { s, w: t ? 2.1 : 1.5, d: e.dash ? '5 4' : 0 };
    const paint = () => {
      if (e.from === e.to) {
        const n = g.nodes[e.from], k = loops.get(e.from).indexOf(i);
        if (flip)
          loopTop(S, n.x, n.y - n.size.h / 2, e.label, look, t, k);
        else {
          const x = n.x + n.size.w / 2, r = 15 + k * 7;
          S.path(
            `M${P(x - 1, n.y - 8)}C${P(x + r * 1.6, n.y - 24 - k * 6)} ${P(x + r * 1.6, n.y + 24 + k * 6)} ${P(x + 6, n.y + 9)}`,
            look, [x, n.y - 24, x + 26, n.y + 24]
          );
          S.path(S.head([x + 14, n.y + 13], [x, n.y + 7], 8), { f: s });
          if (e.label) S.text(x + r * 1.25 + 6, n.y, e.label, { a: 'l', z: 12, f: t ? t.text : C.ink2, h: 1 });
        }
        return;
      }
      const r = L.routes[i], pts = r.pts.map(p => [p.p[0], Y(p.p[1])]), a = g.nodes[e.from], b = g.nodes[e.to],
        off = twin.has(`${e.from}-${e.to}`) && !r.label ? (e.from < e.to ? -9 : 9) : 0;
      const port = (n, to, out) => {
        const ang = [to[0] - n.x, to[1] - n.y];
        if (r.flat) return border([n.x, n.y], n.size, to);
        if (flip) {
          const side = Math.sign(ang[0]) || (out ? 1 : -1),
            reach = n.shape === 'diamond' || n.shape === 'circle' ? 0 : n.size.h / 2 - 9;
          return [
            n.x + side * (n.size.w / 2 + (n.shape === 'diamond' ? 12 : 0)),
            n.y + clamp(ang[1] * 0.22 + off, -reach, reach)
          ];
        }
        const side = Math.sign(ang[1]) || (out ? 1 : -1),
          reach = n.shape === 'diamond' || n.shape === 'circle' ? 0 : n.size.w / 2 - 12;
        return [
          n.x + clamp(ang[0] * 0.22 + off, -reach, reach),
          n.y + side * (n.size.h / 2 + (n.shape === 'diamond' ? 7 : 0))
        ];
      };
      const from = port(a, pts[1], true), to = port(b, pts.at(-2), false), mid = pts.slice(1, -1),
        way = [from, ...mid, to];
      const head = e.free ? 0 : 8, tip = to,
        back = flip ? [tip[0] - Math.sign(tip[0] - way.at(-2)[0]) * head * 0.8, tip[1]]
          : [tip[0], tip[1] - Math.sign(tip[1] - way.at(-2)[1]) * head * 0.8];
      if (!r.flat) way[way.length - 1] = back;
      if (r.flat) { S.line([from, to], { ...look, e: head }); return; }
      const dd = flow(way, flip);
      const xs = way.map(p => p[0]), ys = way.map(p => p[1]);
      S.path(dd, look, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
      S.lines.push([way, 1]);
      if (head) S.path(S.head(back, tip, head), { f: s });
      if (e.both) S.path(S.head(way[1], from, 8), { f: s });
      if (r.label) {
        const [lx, ly] = [r.label[0], Y(r.label[1])];
        e.lines.forEach((l, k) => S.text(lx, ly + (k - (e.lines.length - 1) / 2) * 15, l, {
          z: 12, f: t ? t.text : C.ink2, h: 1, b: t ? 600 : 0
        }));
      }
    };
    const run = () => (g.nodes.length < 100 ? S.tag(`data-ve="${e.from}-${e.to}"`, paint) : paint());
    if (q.edgeStep?.(e, i)) S.on(q.edgeStep(e, i), run); else run();
  });
  g.nodes.forEach((n, i) => {
    const paint = () => S.tag(`data-vn="${i}"`, () => {
      if (n.dot) {
        S.circle(n.x, n.y, 7, { f: C.head });
        if (n.dot === 'end') S.circle(n.x, n.y, 11, { s: C.head, w: 1.4 });
        return;
      }
      if (n.draw) { n.draw(S, n); return; }
      card(
        S, n, n.x, n.y, n.shape === 'diamond' ? { ...n.size, w: n.size.w - 14, h: n.size.h - 8 } : n.size,
        { t: q.nodeTone?.(n, i) || nodeTone(n), shape: n.shape, marks: n }
      );
      if (n.double)
        S.circle(n.x, n.y, Math.max(n.size.w, n.size.h) / 2 - 4, {
          s: (q.nodeTone?.(n, i) || TONES.neutral).line, w: 1.2
        });
    });
    if (n.step && !n.until) S.on(n.step, paint); else paint();
  });
  return L;
}

/** Self-loop drawn above a node whose top edge is at y. */
function loopTop(S, x, y, label, look, t, k = 0, down = false) {
  const s = down ? -1 : 1, h = 30 + k * 12, w = 17 + k * 4;
  S.path(
    `M${P(x - 9, y + s * 2)}C${P(x - w - 4, y - s * h)} ${P(x + w + 4, y - s * h)} ${P(x + 11, y - s * 5)}`, look,
    [x - w, Math.min(y, y - s * (h - 6)), x + w, Math.max(y, y - s * (h - 6))]
  );
  S.path(S.head([x + 15, y - s * 13], [x + 8, y + s * 1], 8), { f: look.s });
  if (label) S.text(x, y - s * (h * 0.75 + 9), label, { z: 12, f: t ? t.text : C.ink2, h: 1, b: t ? 600 : 0 });
}

/** Undirected drawing with circles and straight links; returns positions. */
function drawNetwork(g, q = {}) {
  const r = q.r || clamp(Math.max(...g.nodes.map(n => measureTextWidth(n.label, 13))) / 2 + 8, 18, 34),
    pos = network(
      g.nodes.length, g.edges.filter(e => e.from !== e.to).map(e => [e.from, e.to]),
      { size: q.size || Math.max(92, r * 3.5), radius: r + 4 }
    );
  g.nodes.forEach((n, i) => { [n.x, n.y] = pos[i]; n.r = r; });
  return r;
}
const link = (S, a, b, r, q = {}) => {
  const p1 = border([a.x, a.y], { w: 2 * r, h: 2 * r }, [b.x, b.y], true, 1),
    p2 = border([b.x, b.y], { w: 2 * r, h: 2 * r }, [a.x, a.y], true, q.e ? 2 : 1);
  S.line([p1, p2], { s: C.ink3, w: 1.6, ...q });
};
const bead = (S, n, t = TONES.neutral, w = 1.5) => {
  S.circle(n.x, n.y, n.r, { f: t.soft, s: t.line, w });
  const lines = wrapText(n.label, n.r * 2 - 4, 13, 2);
  lines.forEach((l, i) => S.text(n.x, n.y + (i - (lines.length - 1) / 2) * 15, l, { b: 700, f: t.text }));
  S.block(n.x - n.r, n.y - n.r, n.x + n.r, n.y + n.r);
};
const weightLabel = (S, a, b, text, q = {}) => {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, s = dx < 0 || (dx === 0 && dy < 0) ? -1 : 1;
  S.text((a.x + b.x) / 2 + s * dy / d * 11, (a.y + b.y) / 2 - s * dx / d * 11, text, {
    z: 12.5, b: 600, h: 1, f: C.ink2, ...q
  });
};

/** Which parts a picture starts from and which it leads to. */
export const roles = g => g.nodes.forEach((v, i) => {
  const out = g.edges.some(e => e.from === i), into = g.edges.some(e => e.to === i);
  v.role = out && !into ? 'in' : into && !out ? 'out' : '';
});

def(
  'graph network digraph dag dependency dependencies relation relationship 图 网络 网络图 关系图 依赖图 有向图 无向图',
  (d, o, S) => {
    if (typeof d === 'string' && /=/.test(d) && !/[-=]>|→|--/.test(d)) return false;
    const g = readGraph(d, o);
    if (g.nodes.length < 2 || g.nodes.length > 30 || !g.edges.length) return false;
    if (g.edges.every(e => e.free)) {
      const r = drawNetwork(g);
      g.edges.forEach(e => S.tag(`data-ve="${e.from}-${e.to}"`, () => {
        link(S, g.nodes[e.from], g.nodes[e.to], r);
        if (e.label) weightLabel(S, g.nodes[e.from], g.nodes[e.to], e.label);
      }));
      g.nodes.forEach((n, i) => S.tag(`data-vn="${i}"`, () => bead(S, n, n.tone ? toneOf(n.tone) : TONES.info)));
      return true;
    }
    dress(g.nodes);
    // One thing with its companions around it, a closed round trip, or a net that leads somewhere.
    const round = roundOf(g), hub = round ? -1 : hubOf(g);
    if (round)
      drawRound(S, round.order.map(i => g.nodes[i]), round.edges, { tones: v => nodeTone(v), order: round.order });
    else if (hub >= 0)
      drawHub(S, g, hub);
    else {
      roles(g);
      drawLayered(S, g, {
        dir: /^(tb|td|down|竖)/i.test(str(o.dir)) ? 'TB' : /^(lr|right|横)/i.test(str(o.dir)) ? 'LR' : null, arcs: true,
        nodeTone: v => nodeTone(
          v, v.icon ? TONES.neutral : v.role === 'in' ? TONES.info : v.role === 'out' ? TONES.teal : TONES.neutral
        )
      });
    }
    return true;
  }
);
def('foodweb foodchain food-chain 食物网 食物链', (d, o, S) => {
  const chain = Array.isArray(d) && d.every(q => typeof q === 'string' && !LINK.test(q));
  const g = readGraph(chain ? d.slice(1).map((q, i) => [d[i], q]) : d, o);
  if (g.nodes.length < 2 || g.nodes.length > 24) return false;
  const inn = i => g.edges.filter(e => e.to === i).map(e => e.from), memo = [],
    lvl = (i, seen = []) => (memo[i] ??= seen.includes(i) ? 0
      : inn(i).length ? 1 + Math.max(...inn(i).map(k => lvl(k, [...seen, i])))
      : 0),
    L = g.nodes.map((_, i) => lvl(i)), tones = [TONES.ok, TONES.teal, TONES.warn, TONES.accent, TONES.danger];
  dress(g.nodes);
  drawLayered(S, g, { dir: 'TB', up: true, ranks: L, nodeTone: (n, i) => tones[Math.min(4, L[i])] });
  facts(S, [
    [tr('箭头指向', 'Arrows point to'), tr('吃它的一方（能量去向）', 'the eater, where the energy goes')],
    [tr('营养级', 'Trophic levels'), fmt(Math.max(...L) + 1)]
  ]);
  return true;
});
def('state statemachine statediagram fsm states 状态机 状态图 状态转换图', (d, o, S) => {
  const g = readGraph(d, o);
  if (g.nodes.length < 2 || g.nodes.length > 20) return false;
  g.nodes.forEach(n => {
    if (/^(\[\*\]|\*|start|开始|●)$/i.test(n.label))
      n.dot = 'start';
    else if (/^(end|结束|◎)$/i.test(n.label)) n.dot = 'end'; else n.shape = 'pill';
  });
  const star = g.nodes.find(n => n.label === '[*]');
  if (star && g.edges.some(e => g.nodes[e.to] === star)) {
    const k = g.nodes.length;
    g.nodes.push({ id: '[end]', label: 'end', dot: 'end' });
    g.edges.forEach(e => { if (g.nodes[e.to] === star) e.to = k; });
  }
  const from = opt(o, 'start', 'initial'), at = from !== undefined ? g.find(from) : g.nodes.some(n => n.dot) ? -1 : 0;
  if (at >= 0) {
    g.nodes.push({ id: '[start]', label: 'start', dot: 'start' });
    g.edges.push({ from: g.nodes.length - 1, to: at, label: '' });
  }
  drawLayered(S, g, { nodeTone: (n, i) => (n.tone ? toneOf(n.tone) : i === at ? TONES.info : TONES.neutral) });
  return true;
});

/* ------------------------------------------------------------ automata */
/**
 * States in one row, the way textbooks draw them: neighbours joined directly,
 * longer jumps as arcs (forward above, back below), loops on the free side.
 */
function stateRow(S, g, start, accept) {
  const n = g.nodes.length, es = g.edges,
    r = clamp(Math.max(...g.nodes.map(q => measureTextWidth(q.label, 13))) / 2 + 9, 20, 34),
    arcs = es.filter(e => e.from !== e.to);
  let best = null;
  const seat = Array(n);
  (function place(order, left) {
    if (!left.length) {
      order.forEach((k, i) => { seat[k] = i; });
      let cost = 0;
      const span = arcs.map(e => [
        Math.min(seat[e.from], seat[e.to]), Math.max(seat[e.from], seat[e.to]), seat[e.from] < seat[e.to]
      ]);
      span.forEach(([a, b, up], i) => {
        cost += (b - a - 1) * 3 + (up ? 0 : 1);
        for (let j = 0; j < i; j++)
          if (span[j][2] === up && b - a > 1 && span[j][1] - span[j][0] > 1
              && ((a < span[j][0] && span[j][0] < b && b < span[j][1])
                || (span[j][0] < a && a < span[j][1] && span[j][1] < b)))
            cost += 5;
      });
      accept.forEach(k => { cost += (n - 1 - seat[k]) * 0.4; });
      if (!best || cost < best.cost) best = { cost, order: [...order] };
      return;
    }
    for (const k of left) place([...order, k], left.filter(q => q !== k));
  })([start], range(n).filter(k => k !== start));
  best.order.forEach((k, i) => { seat[k] = i; });
  const text = Math.max(0, ...arcs.map(e => measureTextWidth(e.label, 12))),
    gap = clamp(text + 2 * r + 34, 2 * r + 48, 2 * r + 120);
  g.nodes.forEach((q, i) => { q.x = seat[i] * gap; q.y = 0; q.r = r; });
  const far = arcs.filter(e => Math.abs(seat[e.from] - seat[e.to]) > 1),
    over = (i, up) => far.some(e =>
      (seat[e.from] < seat[e.to]) === up && seat[i] >= Math.min(seat[e.from], seat[e.to])
        && seat[i] <= Math.max(seat[e.from], seat[e.to]));
  const under = g.nodes.map((_, i) => over(i, true) && !over(i, false)),
    high = up => 24 * Number(es.some(e => e.from === e.to && under[e.from] !== up && over(e.from, up)));
  const draw = (e, look, t) => {
    const a = g.nodes[e.from], b = g.nodes[e.to];
    if (a === b) { loopTop(S, a.x, under[e.from] ? r : -r, e.label, look, t, 0, under[e.from]); return; }
    const span = seat[e.to] - seat[e.from], up = span > 0 ? -1 : 1,
      twin = arcs.some(f => f.from === e.to && f.to === e.from), c = t ? t.text : C.ink2, b6 = t ? 600 : 0;
    if (Math.abs(span) === 1 && !twin) {
      S.line([[a.x + Math.sign(span) * (r + 1), 0], [b.x - Math.sign(span) * (r + 2), 0]], { ...look, e: 9 });
      S.text((a.x + b.x) / 2, up * 11 || -11, e.label, { z: 12, f: c, h: 1, b: b6 });
      return;
    }
    const H = Math.abs(span) === 1 ? 17 : r + 16 + 22 * (Math.abs(span) - 1) + high(span > 0), dx = b.x - a.x,
      k = Math.abs(span) === 1 ? 0.3 : 0.2, q1 = [a.x + dx * k, up * H * 1.34], q2 = [b.x - dx * k, up * H * 1.34],
      p1 = border([a.x, 0], { w: 2 * r, h: 2 * r }, q1, true, 1),
      p2 = border([b.x, 0], { w: 2 * r, h: 2 * r }, q2, true, 2);
    S.curve(p1, q1, q2, p2, { ...look, e: 9 });
    S.text((a.x + b.x) / 2, up * (Math.abs(span) === 1 ? H + 9 : H + 9), e.label, { z: 12, f: c, h: 1, b: b6 });
  };
  es.forEach(e => S.tag(`data-ve="${e.from}-${e.to}"`, () => draw(e, { s: C.ink3, w: 1.6 })));
  g.nodes.forEach((q, i) => S.tag(`data-vn="${i}"`, () => {
    const t = accept.has(i) ? TONES.ok : i === start ? TONES.info : TONES.neutral;
    bead(S, q, t);
    if (accept.has(i)) S.circle(q.x, q.y, r - 3.5, { s: t.line, w: 1.2 });
  }));
  S.line([[g.nodes[start].x - r - 30, 0], [g.nodes[start].x - r - 2, 0]], { s: C.ink3, w: 1.6, e: 9 });
  return { r, draw };
}
function drawAutomaton(S, g, start, accept, o, reads = null) {
  const merged = new Map();
  g.edges.forEach(e => {
    const k = `${e.from}-${e.to}`;
    if (merged.has(k)) merged.get(k).label += `, ${e.label}`; else merged.set(k, { ...e });
  });
  const all = g.edges;
  g.edges = [...merged.values()];
  const word = opt(o, 'run', 'input', 'word', 'string', '输入'), chars = word === undefined ? [] : [...String(word)],
    takes = reads || ((e, ch) => String(e.label).split(/\s*[,，|/]\s*/).includes(ch));
  let path = null;
  if (chars.length && chars.length < 12) {
    path = [{ at: start }];
    for (const ch of chars) {
      const e = all.find(q => q.from === path.at(-1).at && takes(q, ch));
      if (!e) { path.push({ at: path.at(-1).at, dead: true }); break; }
      path.push({ at: e.to, via: g.edges.find(q => q.from === e.from && q.to === e.to) });
    }
  }
  let ringOf, redraw = () => {};
  if (g.nodes.length < 8) {
    const L = stateRow(S, g, start, accept);
    ringOf = () => L.r;
    // Highlight the traversed edge only. The base drawing already owns its label.
    redraw = e => L.draw({ ...e, label: '' }, { s: TONES.accent.line, w: 2.6 }, TONES.accent);
  } else {
    g.nodes.forEach((n, i) => { n.shape = 'circle'; n.double = accept.has(i); });
    g.nodes.push({ id: '', label: '', size: { w: 2, h: 2, lines: [], sub: [], z: 12 }, draw: () => {} });
    g.edges.push({ from: g.nodes.length - 1, to: start, label: '' });
    drawLayered(S, g, { min: 40, nodeTone: (n, i) => (accept.has(i) ? TONES.ok : TONES.neutral) });
    ringOf = n => Math.max(n.size.w, n.size.h) / 2;
  }
  if (path)
    path.forEach((p, i) => {
      const n = g.nodes[p.at], last = i === path.length - 1, c = p.dead ? TONES.danger : TONES.accent;
      S.on(i + 1, i + 1, () => { if (p.via) redraw(p.via); S.circle(n.x, n.y, ringOf(n) + 4, { s: c.line, w: 3 }); });
      S.step(
        i ? tr(`读入 ${chars[i - 1]}`, `Read ${chars[i - 1]}`) : tr('起点', 'Start'),
        p.dead ? tr(`${n.label} 遇到 ${chars[i - 1]} 没有出路，拒绝。`, `${n.label} has no move on ${chars[i - 1]}: rejected.`)
          : `${tr('已读 ', 'Read so far: ')}${chars.slice(0, i).join('') || 'ε'}${tr('，处在 ', ', now in ')}${n.label}${last ? (accept.has(p.at) ? tr('，是接受状态，接受。', ', an accepting state: accepted.') : tr('，不是接受状态，拒绝。', ', not accepting: rejected.')) : tr('。', '.')}`
      );
    });
  return true;
}
def('automaton dfa nfa finite-automaton 自动机 有限自动机 有限状态自动机', (d, o, S) => {
  const src = of(d, o),
    g = readGraph(
      isObj(d) && !d.edges && !d.transitions
        ? Object.fromEntries(Object.entries(d).filter(([k]) => !/^(start|accept|accepting|final|run|input)$/i.test(k)))
        : d,
      {}
    );
  if (g.nodes.length < 1 || g.nodes.length > 14 || !g.edges.length) return false;
  // {"q0":{"0":"q1"}}: the key is the symbol, the value the next state.
  if (isObj(d) && !d.edges && !d.transitions && Object.values(d).some(isObj)) {
    const states = Object.keys(d).filter(k => isObj(d[k])),
      h = readGraph(
        states.flatMap(a => Object.entries(d[a]).flatMap(([sym, to]) => list(to).map(t => [a, t, sym]))),
        { nodes: states }
      );
    return drawAutomaton(
      S, h, Math.max(0, h.find(src.start ?? states[0])),
      new Set(list(opt(src, 'accept', 'accepting', 'final', 'end', '接受') ?? []).map(h.find).filter(sure(i => i >= 0))),
      src
    );
  }
  return drawAutomaton(
    S, g, Math.max(0, g.find(opt(src, 'start', 'initial') ?? g.nodes[0].label)),
    new Set(list(opt(src, 'accept', 'accepting', 'final', 'end', '接受') ?? g.nodes.at(-1).label).map(g.find).filter(
      i => i >= 0
    )),
    src
  );
});
/** Characters a token such as a, \\d, . or [a-c] can match; null means anything. */
function charset(tok) {
  const ESC = { d: '0-9', w: 'a-zA-Z0-9_', s: ' ' },
    span = t => {
      const out = new Set();
      for (let i = 0; i < t.length; i++) {
        if (t[i] === '\\' && ESC[t[i + 1]]) { span(ESC[t[++i]]).forEach(c => out.add(c)); continue; }
        if (t[i + 1] === '-' && t[i + 2]) {
          for (let c = t.charCodeAt(i); c <= t.charCodeAt(i + 2); c++) out.add(String.fromCharCode(c));
          i += 2;
        } else
          out.add(t[i]);
      }
      return out;
    };
  if (tok === '.') return null;
  if (tok[0] === '[') return tok[1] === '^' ? null : span(tok.slice(1, -1));
  if (tok[0] === '\\') return ESC[tok[1]] ? span(ESC[tok[1]]) : new Set(tok[1]);
  return new Set([tok]);
}
def('regex regexp 正则 正则表达式', (d, o, S) => {
  const src = str(Array.isArray(d) ? d[0] : d, 60).replace(/^\/|\/[a-z]*$|^\^|\$$/g, '');
  let i = 0;
  const sym = ['']; // Glushkov positions, then subset construction and minimisation.
  const follow = new Map(), join = (l, f) => l.forEach(x => follow.set(x, new Set([...(follow.get(x) || []), ...f])));
  const alt = () => {
    let a = cat();
    while (src[i] === '|') { i++; const b = cat(); a = { n: a.n || b.n, f: [...a.f, ...b.f], l: [...a.l, ...b.l] }; }
    return a;
  };
  const cat = () => {
    let a = { n: true, f: [], l: [] };
    while (i < src.length && src[i] !== '|' && src[i] !== ')') {
      const b = rep();
      join(a.l, b.f);
      a = { n: a.n && b.n, f: a.n ? [...a.f, ...b.f] : a.f, l: b.n ? [...a.l, ...b.l] : b.l };
    }
    return a;
  };
  const rep = () => {
    let a = atom();
    while ('*+?'.includes(src[i] || ' ')) {
      const op = src[i++];
      if (op !== '?') join(a.l, a.f);
      a = { ...a, n: op === '+' ? a.n : true };
    }
    return a;
  };
  const atom = () => {
    if (src[i] === '(') { i++; if (src.startsWith('?:', i)) i += 2; const a = alt(); i++; return a; }
    let c = src[i++];
    if (c === '\\') c += src[i++] || '';
    if (c === '[') { while (i < src.length && src[i] !== ']') c += src[i++]; c += src[i++] || ']'; }
    sym.push(c);
    return { n: false, f: [sym.length - 1], l: [sym.length - 1] };
  };
  const all = alt();
  if (i < src.length || sym.length < 2 || sym.length > 14) return false;
  follow.set(0, new Set(all.f));
  const final = new Set([...all.l, ...(all.n ? [0] : [])]), alphabet = [...new Set(sym.slice(1))],
    sets = alphabet.map(charset),
    apart = sets.every((a, x) => sets.every((b, y) => x === y || (a && b && ![...a].some(c => b.has(c))))),
    hit = (tok, ch) => { const s = charset(tok); return s ? s.has(ch) : tok[0] !== '[' || !span2(tok).has(ch); },
    span2 = tok => charset(`[${tok.slice(2)}`);
  let states, move, ok;
  if (apart) {
    const key = s => [...s].sort((a, b) => a - b).join(), subsets = [new Set([0])], id = new Map([['0', 0]]);
    move = [];
    for (let k = 0; k < subsets.length && k < 40; k++) {
      move[k] = {};
      for (const c of alphabet) {
        const t = new Set([...subsets[k]].flatMap(q => [...(follow.get(q) || [])]).filter(q => sym[q] === c));
        if (!t.size) continue;
        if (!id.has(key(t))) { id.set(key(t), subsets.length); subsets.push(t); }
        move[k][c] = id.get(key(t));
      }
    }
    ok = subsets.map(s => [...s].some(q => final.has(q)));
    let part = ok.map(Number);
    for (;;) {
      const sig = move.map((m, k) => `${part[k]}|${alphabet.map(c => (m[c] === undefined ? '-' : part[m[c]])).join()}`),
        names = [...new Set(sig)], next = sig.map(q => names.indexOf(q));
      if (new Set(next).size === new Set(part).size) { part = next; break; }
      part = next;
    }
    const order = [], seen = new Set(), queue = [0];
    while (queue.length) {
      const k = queue.shift();
      if (seen.has(part[k])) continue;
      seen.add(part[k]);
      order.push(k);
      queue.push(...Object.values(move[k]));
    }
    states = order.map((_, k) => `q${sub(k)}`);
    const no = k => order.findIndex(q => part[q] === part[k]);
    const edges = order.flatMap((k, a) => Object.entries(move[k]).map(([c, b]) => ({ from: a, to: no(b), label: c })));
    ok = new Set(order.map((k, a) => (ok[k] ? a : -1)).filter(a => a >= 0));
    if (states.length > 12) return false;
    return drawAutomaton(
      S, { nodes: states.map(label => ({ id: label, label })), edges }, 0, ok, o, (e, ch) => hit(e.label, ch)
    );
  }
  const edges = [];
  [...follow].forEach(([a, to]) => to.forEach(b => edges.push({ from: a, to: b, label: sym[b] })));
  if (sym.length > 10) return false;
  return drawAutomaton(
    S, { nodes: sym.map((_, k) => ({ id: String(k), label: `q${sub(k)}` })), edges }, 0, final, o,
    (e, ch) => hit(e.label, ch)
  );
});
def('markov markovchain 马尔可夫链 马尔科夫链 转移概率', (d, o, S) => {
  let names = list(opt(o, 'states', 'nodes', 'labels') ?? []).map(q => str(q)), M;
  if (isObj(d)) {
    names = [...new Set([...Object.keys(d), ...Object.values(d).flatMap(q => Object.keys(q || {}))])];
    if (names.length > 7) return false;
    M = names.map(a => names.map(b => d[a]?.[b] === undefined ? 0 : num(d[a][b])));
  } else if (Array.isArray(d?.[0]) && d.every(r => r.length === d.length && r.every(q => isNum(num(q)))))
    M = d.map(r => r.map(num));
  else {
    if (Array.isArray(d) && d.length > 60) return false;
    const g = readGraph(d, o);
    if (g.nodes.length > 7) return false;
    names = g.nodes.map(n => n.label);
    M = names.map(() => names.map(() => 0));
    g.edges.forEach(e => { M[e.from][e.to] = num(e.raw) || 0; });
  }
  const n = M.length;
  if (n < 2 || n > 7) return false;
  names = range(n, i => names[i] || `S${sub(i + 1)}`);
  if (M.some(row => row.some(p => !isNum(p) || p < 0)
    || (sum(row) <= 1.5 && Math.abs(sum(row) - 1) > 1e-6))) return false;
  M = M.map(row => { const total = sum(row); return row.map(p => p / total); });
  const R = n === 2 ? 0 : 84, spots = n === 2 ? [[0, 0], [190, 0]] : ring(n, 104, R),
    r = clamp(Math.max(...names.map(k => measureTextWidth(k, 13))) / 2 + 9, 23, 36),
    ns = names.map((label, i) => ({ label, x: spots[i][0], y: spots[i][1], r }));
  M.forEach((row, i) => row.forEach((p, j) => {
    if (p <= 0) return;
    const a = ns[i], b = ns[j], w = 1.2 + p * 2.6, t = toneAt(i);
    if (i === j) {
      const ang = n === 2 ? (i ? 0 : Math.PI) : Math.atan2(a.y, a.x), cx = a.x + Math.cos(ang) * (r + 11),
        cy = a.y + Math.sin(ang) * (r + 11), at = q => [cx + 14 * Math.cos(q), cy + 14 * Math.sin(q)],
        s0 = ang + Math.PI * 0.72, s1 = ang - Math.PI * 0.72;
      S.path(`M${P(...at(s0))}A14 14 0 1 0 ${P(...at(s1))}`, { s: t.line, w }, [cx - 14, cy - 14, cx + 14, cy + 14]);
      S.path(S.head(at(s1 + 0.5), at(s1), 8), { f: t.line });
      S.text(cx + Math.cos(ang) * 30, cy + Math.sin(ang) * 25, fmt(p, 2), { z: 12, b: 600, f: t.text, h: 1 });
      return;
    }
    const dx = b.x - a.x, dy = b.y - a.y, D = Math.hypot(dx, dy), nx = dy / D, ny = -dx / D, bow = M[j][i] > 0 ? 25 : 0,
      c = [(a.x + b.x) / 2 + nx * bow * 2, (a.y + b.y) / 2 + ny * bow * 2],
      p1 = border([a.x, a.y], { w: 2 * r, h: 2 * r }, c, true, 1),
      p2 = border([b.x, b.y], { w: 2 * r, h: 2 * r }, c, true, 2);
    const q1 = [p1[0] + (c[0] - p1[0]) * 2 / 3, p1[1] + (c[1] - p1[1]) * 2 / 3],
      q2 = [p2[0] + (c[0] - p2[0]) * 2 / 3, p2[1] + (c[1] - p2[1]) * 2 / 3];
    const where = S.curve(p1, q1, q2, p2, { s: t.line, w, e: 9 })(bow && n > 2 ? 0.36 : 0.5), g = bow ? 9 : 10;
    S.text(where[0] + nx * g, where[1] + ny * g, fmt(p, 2), { z: 12, b: 600, f: t.text, h: 1 });
  }));
  ns.forEach((q, i) => bead(S, q, toneAt(i)));
  // The lazy chain has the same stationary distributions, even when the
  // original alternates. Do not print a transient value as a long-run fact.
  let v = Array(n).fill(1 / n), w = Array(n), converged = false;
  for (let k = 0; k < 4000; k++) {
    let residual = 0;
    for (let j = 0; j < n; j++) {
      let next = 0;
      for (let i = 0; i < n; i++) next += v[i] * M[i][j];
      residual += Math.abs(next - v[j]);
      w[j] = (v[j] + next) / 2;
    }
    if (residual < 1e-12) { converged = true; break; }
    const temp = w; w = v; v = temp;
  }
  if (converged) facts(S, [[tr('长期占比（均匀起始）', 'Long run (uniform start)'), v.map((q, i) => `${names[i]} ${fmt(q * 100, 1)}%`).join('  ')]]);
  return true;
});

/* --------------------------------------------------- graph algorithms */
function algoGraph(d, o) {
  const src = isObj(d) && (opt(d, 'edges', 'graph')) ? { ...o, ...d } : o,
    g = readGraph(
      isObj(d) && d.graph ? d.graph
        : opt(o, 'graph', 'edges') !== undefined && !Array.isArray(d) && !isObj(d) ? opt(o, 'graph', 'edges')
        : d,
      src
    );
  g.directed = g.edges.some(e => !e.free) && (g.edges.some(e => e.free === false) || src.directed === true);
  g.src = src;
  return g;
}
const neighbours = g => {
  const m = g.nodes.map(() => []);
  g.edges.forEach((e, i) => {
    const w = num(e.raw) ?? 1;
    m[e.from].push({ to: e.to, w, i });
    if (!g.directed) m[e.to].push({ to: e.from, w, i });
  });
  m.forEach(l => l.sort((a, b) => (g.nodes[a.to].label < g.nodes[b.to].label ? -1 : 1)));
  return m;
};
/** Base picture once, then per-step overlays: compact and never re-lays out. */
function stage(S, g, frames) {
  const r = drawNetwork(g), weighted = g.edges.some(e => isNum(num(e.raw)));
  g.edges.forEach(e => {
    link(S, g.nodes[e.from], g.nodes[e.to], r, g.directed ? { e: 8 } : {});
    if (weighted) weightLabel(S, g.nodes[e.from], g.nodes[e.to], fmt(num(e.raw)));
  });
  // Tags go to the widest gap between a node's edges, so no line runs through them.
  const free = g.nodes.map((n, i) => {
    const used = g.edges.filter(e => e.from !== e.to && (e.from === i || e.to === i)).map(e => {
        const m = g.nodes[e.from === i ? e.to : e.from];
        return Math.atan2(m.y - n.y, m.x - n.x);
      }),
      best = range(16, k => k * Math.PI / 8).map(a => [
        Math.min(1.2, ...used.map(u => Math.abs(Math.atan2(Math.sin(a - u), Math.cos(a - u))))) - 0.16 * Math.abs(
          Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))
        ),
        a
      ]).sort((p, q) => q[0] - p[0])[0][1];
    return [n.x + Math.cos(best) * (r + 13), n.y + Math.sin(best) * (r + 11)];
  });
  const show = frames.slice(0, 12),
    runs = (get, paint) => {
      let from = 0;
      for (let f = 1; f <= show.length; f++)
        if (f === show.length || get(show[f]) !== get(show[from])) {
          paint(show[from], from + 1, f === show.length ? null : f);
          from = f;
        }
    };
  g.edges.forEach((e, i) => runs(f => f.edge?.[i] || '', (f, a, b) => {
    const t = f.edge?.[i];
    if (t)
      S.on(a, b, () => link(S, g.nodes[e.from], g.nodes[e.to], r, {
        s: TONES[t].line, w: 3.2, ...(g.directed ? { e: 10 } : {})
      }));
  }));
  g.nodes.forEach((n, i) => {
    runs(f => f.node[i] || '', (f, a, b) => S.on(a === 1 && !b ? 0 : a, b, () => bead(
      S, n, TONES[f.node[i]] || TONES.neutral, f.node[i] ? 2.2 : 1.5
    )));
    if (show.some(f => f.tag?.[i] !== undefined))
      runs(f => f.tag?.[i] ?? '', (f, a, b) => {
        if (f.tag?.[i] !== undefined)
          S.on(a, b, () => S.text(...free[i], f.tag[i], { z: 12.5, b: 700, f: TONES.accent.text, h: 1 }));
      });
  });
  const y = S.box[3] + 26, x = (S.box[0] + S.box[2]) / 2;
  if (show.some(f => f.line))
    runs(f => f.line || '', (f, a, b) => { if (f.line) S.on(a, b, () => S.text(x, y, f.line, { z: 13, f: C.ink })); });
  show.forEach(f => S.step(f.label, f.say));
  return true;
}
function traverse(S, d, o, deep) {
  const g = algoGraph(d, o);
  if (g.nodes.length < 2 || g.nodes.length > 14) return false;
  const adj = neighbours(g), s = Math.max(0, g.find(opt(g.src, 'from', 'start', 'source', 'root') ?? g.nodes[0].label)),
    L = i => g.nodes[i].label, seen = new Set([s]), done = [], tree = {}, frames = [];
  let box = [s];
  const snap = (label, say, cur) => frames.push({
    label, say,
    node: g.nodes.map((_, i) => (i === cur ? 'accent' : done.includes(i) ? 'ok' : box.includes(i) ? 'info' : '')),
    edge: { ...tree },
    line: `${deep ? tr('栈', 'Stack') : tr('队列', 'Queue')}: ${box.length ? box.map(L).join(deep ? ' ' : ' ← ') : tr('空', 'empty')}     ${tr('访问顺序', 'Visited')}: ${done.map(L).join(' ') || '—'}`
  });
  if (deep) {
    const go = (i, via) => {
      done.push(i);
      seen.add(i);
      box.push(i);
      if (via !== undefined) tree[via] = 'ok';
      snap(
        tr(`访问 ${L(i)}`, `Visit ${L(i)}`),
        (() => {
          const next = adj[i].find(e => !seen.has(e.to));
          return next ? tr(`先一路往下，接着去 ${L(next.to)}。`, `Go deeper first: next is ${L(next.to)}.`)
            : tr('没有新邻居，退回上一个。', 'No new neighbours, so back up.');
        })(),
        i
      );
      for (const e of adj[i]) if (!seen.has(e.to)) go(e.to, e.i);
      box.pop();
    };
    box = [];
    go(s);
  } else {
    snap(tr('从起点出发', 'Start'), tr(`${L(s)} 先进队列。`, `${L(s)} enters the queue.`));
    while (box.length) {
      const i = box.shift(), fresh = [];
      done.push(i);
      for (const e of adj[i])
        if (!seen.has(e.to)) { seen.add(e.to); box.push(e.to); tree[e.i] = 'ok'; fresh.push(e.to); }
      snap(
        tr(`访问 ${L(i)}`, `Visit ${L(i)}`),
        fresh.length
          ? tr(
              `新邻居 ${fresh.map(L).join('、')} 排到队尾。`,
              `New neighbours ${fresh.map(L).join(', ')} join the back of the queue.`
            )
          : tr('没有新邻居。', 'No new neighbours.'),
        i
      );
    }
  }
  return stage(S, g, frames);
}
def('bfs breadthfirst 广度优先 广度优先搜索 宽度优先', (d, o, S) => traverse(S, d, o, false));
def('dfs depthfirst 深度优先 深度优先搜索', (d, o, S) => traverse(S, d, o, true));
def('dijkstra shortestpath 最短路 最短路径 迪杰斯特拉', (d, o, S) => {
  const g = algoGraph(d, o);
  if (g.nodes.length < 2 || g.nodes.length > 12) return false;
  const adj = neighbours(g), s = Math.max(0, g.find(opt(g.src, 'from', 'start', 'source') ?? g.nodes[0].label)),
    goal = opt(g.src, 'to', 'end', 'target') !== undefined ? g.find(opt(g.src, 'to', 'end', 'target')) : -1,
    n = g.nodes.length, dist = Array(n).fill(Infinity), prev = Array(n).fill(null), done = new Set(),
    L = i => g.nodes[i].label, frames = [];
  dist[s] = 0;
  const tags = () => dist.map(q => (Number.isFinite(q) ? fmt(q) : '∞')),
    trees = () => Object.fromEntries(prev.map((p, i) => (p && done.has(i) ? [p.e, 'ok'] : p ? [p.e, 'info'] : null))
      .filter(Boolean));
  frames.push({
    label: tr('起点距离为 0', 'Start at distance 0'),
    say: tr('其他点先记成 ∞，表示还没找到路。', 'Every other node starts at ∞: no route yet.'),
    node: g.nodes.map((_, i) => (i === s ? 'accent' : '')), edge: {}, tag: tags()
  });
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done.has(i) && Number.isFinite(dist[i]) && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0) break;
    done.add(u);
    const news = [];
    for (const e of adj[u])
      if (!done.has(e.to) && dist[u] + e.w < dist[e.to]) {
        news.push(`${L(e.to)}: ${Number.isFinite(dist[e.to]) ? fmt(dist[e.to]) : '∞'} → ${fmt(dist[u] + e.w)}`);
        dist[e.to] = dist[u] + e.w;
        prev[e.to] = { u, e: e.i };
      }
    frames.push({
      label: tr(`确定 ${L(u)}（${fmt(dist[u])}）`, `Settle ${L(u)} (${fmt(dist[u])})`),
      say: (u === s ? '' : tr('剩下的点里它最近。', 'It is the closest one left. '))
        + (news.length ? tr(`更新 ${news.join('，')}。`, `Update ${news.join(', ')}.`)
          : tr('没有更短的路要更新。', 'Nothing gets shorter.')),
      node: g.nodes.map((_, i) => (i === u ? 'accent' : done.has(i) ? 'ok' : Number.isFinite(dist[i]) ? 'info' : '')),
      edge: trees(), tag: tags()
    });
    if (u === goal) break;
  }
  if (goal >= 0 && Number.isFinite(dist[goal])) {
    const path = [goal], used = {};
    while (prev[path[0]]) { used[prev[path[0]].e] = 'accent'; path.unshift(prev[path[0]].u); }
    const last = {
      label: tr('最短路径', 'Shortest path'), say: `${path.map(L).join(' → ')}${tr('，总长', ', length')} ${fmt(dist[goal])}`,
      node: g.nodes.map((_, i) => (path.includes(i) ? 'accent' : '')), edge: used, tag: tags()
    };
    if (frames.length > 11) frames.length = 11;
    frames.push(last);
  }
  return stage(S, g, frames);
});
def('mst spanningtree kruskal prim 最小生成树', (d, o, S) => {
  const g = algoGraph(d, o);
  if (g.nodes.length < 2 || g.nodes.length > 12) return false;
  g.directed = false;
  const up = g.nodes.map((_, i) => i), find = i => (up[i] === i ? i : (up[i] = find(up[i]))), L = i => g.nodes[i].label,
    used = {}, frames = [],
    sorted = g.edges.map((e, i) => ({ ...e, i, w: num(e.raw) ?? 1 })).sort((a, b) => a.w - b.w);
  let total = 0, taken = 0;
  frames.push({
    label: tr('先按权重排序', 'Sort by weight'), say: sorted.map(e => `${L(e.from)}${L(e.to)} ${fmt(e.w)}`).join(', '),
    node: g.nodes.map(() => ''), edge: {}
  });
  for (const e of sorted) {
    const a = find(e.from), b = find(e.to), ok = a !== b;
    if (ok) { up[a] = b; total += e.w; taken++; used[e.i] = 'ok'; }
    frames.push({
      label: `${L(e.from)}–${L(e.to)} (${fmt(e.w)})`,
      say: ok ? tr(`两端还没连通，选它。累计 ${fmt(total)}。`, `Its ends are not connected yet: take it. Total ${fmt(total)}.`)
        : tr('两端已经连通，再加就成环，跳过。', 'Its ends are already connected; it would close a loop. Skip.'),
      node: g.nodes.map((_, i) => (i === e.from || i === e.to ? (ok ? 'accent' : 'danger') : '')),
      edge: ok ? { ...used } : { ...used, [e.i]: 'danger' },
      line: tr(`已选 ${taken} 条，总权重 ${fmt(total)}`, `${taken} edges chosen, total ${fmt(total)}`)
    });
    if (taken === g.nodes.length - 1) break;
  }
  return stage(S, g, frames);
});
def('topo topologicalsort topologicalorder toposort topological 拓扑排序', (d, o, S) => {
  const g = readGraph(d, o);
  if (g.nodes.length < 2 || g.nodes.length > 14) return false;
  const deg = g.nodes.map((_, i) => g.edges.filter(e => e.to === i).length), order = [],
    left = new Set(range(g.nodes.length));
  while (left.size) {
    const i = [...left].find(k => deg[k] === 0);
    if (i === undefined) break;
    left.delete(i);
    order.push(i);
    g.edges.filter(e => e.from === i).forEach(e => deg[e.to]--);
  }
  if (left.size) {
    drawLayered(S, g, { nodeTone: (_, i) => (left.has(i) ? TONES.danger : TONES.neutral) });
    facts(S, [[
      tr('有环，排不出顺序', 'There is a cycle, so no order exists'), [...left].map(i => g.nodes[i].label).join(' ')
    ]]);
    return true;
  }
  drawLayered(S, g, {});
  order.filter(atMost(12)).forEach((i, k) => {
    const n = g.nodes[i], w = n.size.w, h = n.size.h;
    S.on(k + 1, () => {
      S.rect(n.x - w / 2, n.y - h / 2, w, h, { s: TONES.ok.line, w: 2.2, r: 8 });
      S.circle(n.x + w / 2 - 1, n.y - h / 2 + 1, 9, { f: TONES.ok.line, s: C.sheet, w: 1.5, l: 'plain' });
      S.text(n.x + w / 2 - 1, n.y - h / 2 + 1, k + 1, { z: 11, b: 700, f: C.sheet, l: 'plain' });
    });
    S.step(
      g.nodes[i].label,
      tr(
        `现在没有别的先修项挡着它，排第 ${k + 1}。`, `Nothing blocks it any more, so it goes ${k + 1}${['st', 'nd', 'rd'][k] || 'th'}.`
      )
    );
  });
  S.flush();
  facts(S, [[tr('顺序', 'Order'), order.map(i => g.nodes[i].label).join(' → ')]]);
  return true;
});
def('cpm criticalpath pert 关键路径 网络计划', (d, o, S) => {
  const rows = (isObj(d) ? Object.entries(d).map(([k, v]) => [k, ...[].concat(v)]) : d).map(r => (isObj(r)
    ? [str(r), opt(r, 'days', 'time', 'duration', 'dur', 'value'), opt(r, 'after', 'deps', 'needs', 'pre') ?? []]
    : r))
    .map(r => ({
      k: str(r[0]), t: num(r[1]) ?? 0,
      need: r.slice(2)
        .flatMap(q => (typeof q === 'string' ? q.split(/\s*[,，;；、]\s*/) : list(q)))
        .map(q => str(q))
        .filter(q => q && !/^(-|—|无|none)$/i.test(q))
    }));
  if (rows.length < 2 || rows.length > 16) return false;
  const at = k => {
    const hit = rows.findIndex(r => r.k === k);
    return hit >= 0 ? hit : rows.findIndex(r => r.k.split(/[\s:：.、]/)[0] === k);
  };
  rows.forEach(r => { r.need = r.need.map(at).filter(sure(i => i >= 0)); });
  for (let k = 0; k <= rows.length; k++)
    rows.forEach(r => { r.es = Math.max(0, ...r.need.map(i => rows[i].ef || 0)); r.ef = r.es + r.t; });
  const end = Math.max(...rows.map(r => r.ef));
  rows.forEach(r => { r.lf = end; });
  for (let k = 0; k <= rows.length; k++)
    rows.forEach((r, i) => {
      const next = rows.filter(q => q.need.includes(i));
      r.lf = next.length ? Math.min(...next.map(q => q.lf - q.t)) : end;
    });
  const hot = r => Math.abs(r.lf - r.ef) < 1e-9;
  const g = {
    nodes: rows.map(r => ({ id: r.k, label: r.k, size: { w: Math.max(96, measureTextWidth(r.k, 13) + 40), h: 58 }, r })),
    edges: rows.flatMap((r, i) => r.need.map(k => ({
      from: k, to: i, label: '', hot: hot(r) && hot(rows[k]) && Math.abs(rows[k].ef - r.es) < 1e-9
    })))
  };
  g.nodes.forEach(n => {
    n.draw = () => {
      const t = hot(n.r) ? TONES.accent : TONES.neutral, { w, h } = n.size, x = n.x - w / 2, y = n.y - h / 2;
      S.rect(x, y, w, h, { f: t.soft, s: t.line, w: hot(n.r) ? 2 : 1.3, r: 6 });
      S.path(`M${P(x, y + 18)}h${w}M${P(x, y + h - 18)}h${w}`, { s: t.line, w: 0.8 });
      const cell = (px, py, v, a) => S.text(px, py, v, { z: 11, a, f: C.ink2 });
      cell(x + 7, y + 9.5, fmt(n.r.es), 'l');
      cell(x + w - 7, y + 9.5, fmt(n.r.ef), 'r');
      cell(x + 7, y + h - 9, fmt(n.r.lf - n.r.t), 'l');
      cell(x + w - 7, y + h - 9, fmt(n.r.lf), 'r');
      S.text(n.x, y + 9.5, fmt(n.r.t), { z: 11.5, b: 700, f: t.text });
      S.text(n.x, n.y, n.label, { b: 700, f: t.text });
      S.text(n.x, y + h - 9, hot(n.r) ? '0' : `+${fmt(n.r.lf - n.r.ef)}`, {
        z: 11, b: 600, f: hot(n.r) ? t.text : C.ink2
      });
    };
  });
  drawLayered(S, g, { edgeTone: e => (e.hot ? TONES.accent : null), dir: 'LR' });
  facts(S, [
    [tr('总工期', 'Total'), fmt(end) + str(opt(o, 'unit') ?? '')],
    [tr('关键路径', 'Critical path'), rows.filter(hot).sort((a, b) => a.es - b.es).map(r => r.k).join(' → ')],
    [
      tr('框内', 'In each box'),
      tr('上：最早开始·工期·最早完成，下：最晚开始·机动·最晚完成', 'top: earliest start, length, finish; bottom: latest start, slack, finish')
    ]
  ]);
  return true;
});

/* --------------------------------------------------------- structures */
def('causal causalloop feedback systemdynamics 因果回路 因果图 反馈回路', (d, o, S) => {
  const g = readGraph(d, o), n = g.nodes.length;
  if (n < 2 || n > 12 || !g.edges.length) return false;
  g.edges.forEach(e => {
    const m = /^\s*([+＋−–-])/.exec(e.label);
    e.sign = m ? (/[+＋]/.test(m[1]) ? 1 : -1) : /减|降|抑制|less|down|opposite|反/i.test(e.label) ? -1 : 1;
  });
  const cycles = [];
  range(n).forEach(s => (function go(path, sign) {
    for (const e of g.edges.filter(q => q.from === path.at(-1))) {
      if (e.to === s)
        cycles.push({ path: [...path], sign: sign * e.sign });
      else if (e.to > s && !path.includes(e.to) && path.length < 9) go([...path, e.to], sign * e.sign);
    }
  })([s], 1));
  const main = cycles.sort((a, b) => b.path.length - a.path.length)[0],
    ringed = main && main.path.length > 2 && main.path.length >= n * 0.6,
    sizes = g.nodes.map(q => nodeSize(q.label, q.note, { max: 120, px: 18 })), wide = Math.max(...sizes.map(q => q.w));
  let spots = Array(n), rx = 0, ry = 0;
  if (ringed) {
    const k = main.path.length;
    rx = clamp(k * 30, 104, 190);
    ry = clamp(k * 22, 74, 132);
    ring(k, rx, ry).forEach((p, i) => { spots[main.path[i]] = p; });
    range(n).filter(i => !main.path.includes(i)).forEach((i, j, extra) => {
      const mates = g.edges.filter(e => e.from === i || e.to === i)
          .map(e => spots[e.from === i ? e.to : e.from])
          .filter(Boolean),
        [mx, my] = mates.length ? [sum(mates.map(p => p[0])) / mates.length, sum(mates.map(p => p[1])) / mates.length]
          : [0, 0],
        a = Math.atan2(my, mx || 0.01);
      spots[i] = mates.length > 1 && extra.length === 1 ? [mx * 0.2, my * 0.2]
        : [
            Math.cos(a) * (rx + 125) * (Math.abs(Math.cos(a)) > 0.3 ? 1 : 0.6) + j * 6,
            Math.sin(a) * (ry + 66) + (j % 2 ? 34 : -12)
          ];
    });
  } else
    spots = network(n, g.edges.filter(e => e.from !== e.to).map(e => [e.from, e.to]), {
      size: wide + 88, radius: wide / 2
    });
  g.edges.forEach(e => S.tag(`data-ve="${e.from}-${e.to}"`, () => {
    const [a, b] = [spots[e.from], spots[e.to]], t = e.sign > 0 ? TONES.info : TONES.accent, mx = (a[0] + b[0]) / 2,
      my = (a[1] + b[1]) / 2, r = Math.hypot(mx, my),
      onRing = ringed && main.path.includes(e.from) && main.path.includes(e.to), f = onRing && r > 20 ? 1 + 26 / r : 1,
      two = g.edges.some(q => q.from === e.to && q.to === e.from), bow = ringed ? 0.16 : two ? 0.3 : 0.12;
    const c = onRing && r > 20 ? [mx * f, my * f] : [mx + (b[1] - a[1]) * bow, my - (b[0] - a[0]) * bow],
      p1 = border(a, sizes[e.from], c, false, 3), p2 = border(b, sizes[e.to], c, false, 4);
    S.curve(
      p1, [p1[0] + (c[0] - p1[0]) * 0.66, p1[1] + (c[1] - p1[1]) * 0.66],
      [p2[0] + (c[0] - p2[0]) * 0.66, p2[1] + (c[1] - p2[1]) * 0.66], p2, { s: t.line, w: 1.9, e: 9 }
    );
    const dx = p2[0] - c[0], dy = p2[1] - c[1], L = Math.hypot(dx, dy) || 1, side = ringed ? -1 : 1;
    S.text(
      p2[0] - dx / L * 17 + side * dy / L * 11, p2[1] - dy / L * 17 - side * dx / L * 11, e.sign > 0 ? '+' : '−',
      { b: 700, z: 16, f: t.text, h: 1 }
    );
  }));
  g.nodes.forEach((q, i) => S.tag(`data-vn="${i}"`, () => node(S, ...spots[i], sizes[i], {
    t: q.tone ? toneOf(q.tone) : TONES.neutral
  })));
  const name = c => (c.sign > 0 ? tr('增强回路', 'Reinforcing') : tr('平衡回路', 'Balancing')),
    mark = (c, x, y, long) => {
      S.text(x, y - (long ? 8 : 0), c.sign > 0 ? 'R' : 'B', {
        z: long ? 20 : 17, b: 700, f: c.sign > 0 ? TONES.accent.text : TONES.teal.text
      });
      if (long) S.text(x, y + 12, name(c), { z: 12, f: C.ink2 });
    };
  if (ringed && n === main.path.length)
    mark(main, 0, 0, true);
  else if (!ringed)
    cycles.slice(0, 4).forEach(c => mark(
      c, sum(c.path.map(i => spots[i][0])) / c.path.length, sum(c.path.map(i => spots[i][1])) / c.path.length
    ));
  facts(S, [
    ['+', tr('同向变化', 'same direction')], ['−', tr('反向变化', 'opposite direction')],
    ...(ringed && n === main.path.length ? cycles.slice(1, 4) : cycles.slice(0, 4)).map(c => [
      `${c.sign > 0 ? 'R' : 'B'} ${name(c)}`, c.path.map(i => g.nodes[i].label).join(' → ')
    ])
  ]);
  return true;
});
def('cycle loop circular lifecycle 循环 循环图 周期 生命周期', (d, o, S) => {
  const e = pairs(d).map(q => [str(q[0]), q.length > 1 ? str(q[1], 80) : '']).filter(q => q[0]).filter(atMost(12)),
    n = e.length;
  if (n < 2) return false;
  const at = e.map(q => ({ label: q[0], note: q[1] })), pictured = dress(at);
  drawRound(S, at, range(n, i => ({ from: i, to: (i + 1) % n, label: '' })), {
    tones: (v, i) => (pictured || n > 6 ? TONES.neutral : toneAt(i)), center: str(opt(o, 'center', 'name') ?? '')
  });
  return true;
});
def('mapping function-mapping bijection 映射 对应关系', (d, o, S) => {
  const g = isObj(d) && !d.edges ? { rows: Object.entries(d).flatMap(([k, v]) => list(v).map(q => [k, str(q)])) }
      : {
          rows: (() => {
            const q = readGraph(d, {});
            return q.edges.map(e => [q.nodes[e.from].label, q.nodes[e.to].label]);
          })()
        },
    A = [...new Set([...list(opt(o, 'from', 'domain') ?? []).map(q => str(q)), ...g.rows.map(r => str(r[0]))])],
    B = [...new Set([
      ...g.rows.map(r => str(r[1])), ...list(opt(o, 'to', 'codomain', 'range') ?? []).map(q => str(q))
    ])];
  if (!A.length || !B.length || A.length > 10 || B.length > 10) return false;
  const H = Math.max(A.length, B.length) * 36 + 26, X = 220, ya = i => (i - (A.length - 1) / 2) * 36,
    yb = i => (i - (B.length - 1) / 2) * 36, names = list(opt(o, 'names', 'sets') ?? []);
  [0, X].forEach((x, i) => {
    S.ellipse(x, 0, 52, H / 2, { f: toneAt(i).soft, s: toneAt(i).line, w: 1.5, l: 'back' });
    S.text(x, -H / 2 - 13, str(names[i]) || 'AB'[i], { b: 700, f: toneAt(i).text });
  });
  g.rows.forEach(r => {
    S.line(
      [[A.length ? 34 : 0, ya(A.indexOf(str(r[0])))], [X - 34, yb(B.indexOf(str(r[1])))]], { s: C.ink2, w: 1.5, e: 8 }
    );
  });
  A.forEach((q, i) => { S.text(4, ya(i), q, { b: 600 }); S.circle(31, ya(i), 2.6, { f: C.ink2 }); });
  B.forEach((q, i) => S.text(X, yb(i), q, { b: 600 }));
  const out = A.map(a => g.rows.filter(r => str(r[0]) === a).length),
    inn = B.map(b => g.rows.filter(r => str(r[1]) === b).length), fn = out.every(k => k === 1),
    inj = fn && inn.every(k => k <= 1), sur = fn && inn.every(k => k >= 1);
  facts(S, [!fn ? tr('不是函数：有元素没有对应，或对应了多个', 'Not a function: some input has zero or several outputs')
    : inj && sur ? tr('一一对应（双射）', 'One-to-one and onto (bijective)')
    : inj ? tr('单射：不同的输入给出不同的输出', 'Injective: different inputs, different outputs')
    : sur ? tr('满射：每个输出都用到了', 'Surjective: every output is used')
    : tr('是函数，但既不单射也不满射', 'A function, neither one-to-one nor onto')]);
  return true;
});
def('sankey flows energyflow 桑基图 能量流 流向图', (d, o, S) => {
  const g = readGraph(d, o);
  g.edges = g.edges.map(e => ({ ...e, v: num(e.raw) })).filter(e => e.v > 0);
  if (g.nodes.length < 2 || g.nodes.length > 20 || !g.edges.length) return false;
  const inn = i => sum(g.edges.filter(e => e.to === i).map(e => e.v)),
    out = i => sum(g.edges.filter(e => e.from === i).map(e => e.v)), rank = g.nodes.map(() => 0);
  for (let k = 0; k < g.nodes.length; k++)
    g.edges.forEach(e => { rank[e.to] = Math.max(rank[e.to], rank[e.from] + 1); });
  if (Math.max(...rank) >= g.nodes.length) return false;
  const cols = range(Math.max(...rank) + 1, r => range(g.nodes.length).filter(i => rank[i] === r)),
    val = i => Math.max(inn(i), out(i)), tall = Math.max(...cols.map(c => sum(c.map(val)))), k = 190 / tall,
    H = Math.max(...cols.map(c => sum(c.map(val)) * k + (c.length - 1) * 22)),
    gap = clamp(420 / Math.max(1, cols.length - 1), 130, 230), W = 13;
  for (let pass = 0; pass < 3; pass++)
    cols.forEach((c, r) => {
      if (r) {
        const mid = i => {
          const e = g.edges.filter(q => q.to === i);
          return sum(e.map(q => (g.nodes[q.from].y || 0) * q.v)) / (sum(e.map(q => q.v)) || 1);
        };
        c.sort((a, b) => mid(a) - mid(b));
      }
      const h = sum(c.map(val)) * k + (c.length - 1) * 22;
      let y = (H - h) / 2;
      c.forEach(i => {
        const n = g.nodes[i];
        n.x = r * gap;
        n.y = y;
        n.h = Math.max(2, val(i) * k);
        y += n.h + 22;
        n.o = 0;
        n.i = 0;
      });
    });
  g.nodes.forEach((n, i) => { n.t = n.tone ? toneOf(n.tone) : toneAt(i); });
  [...g.edges].sort((a, b) => g.nodes[a.to].y - g.nodes[b.to].y).forEach(e => {
    const n = g.nodes[e.from];
    e.y1 = n.y + n.o;
    n.o += e.v * k;
  });
  [...g.edges].sort((a, b) => g.nodes[a.from].y - g.nodes[b.from].y).forEach(e => {
    const n = g.nodes[e.to];
    e.y2 = n.y + n.i;
    n.i += e.v * k;
  });
  g.edges.forEach(e => {
    const a = g.nodes[e.from], b = g.nodes[e.to], x1 = a.x + W, x2 = b.x, m = (x1 + x2) / 2, h = e.v * k;
    S.path(
      `M${P(x1, e.y1)}C${P(m, e.y1)} ${P(m, e.y2)} ${P(x2, e.y2)}V${P(e.y2 + h)}C${P(m, e.y2 + h)} ${P(m, e.y1 + h)} ${P(x1, e.y1 + h)}Z`,
      { f: a.t.line, o: 0.26 }
    );
  });
  const last = cols.length - 1, unit = str(opt(o, 'unit') ?? '');
  g.nodes.forEach((n, i) => {
    S.rect(n.x, n.y, W, n.h, { f: n.t.line, r: 2 });
    const right = rank[i] < last || cols.length === 1, x = right ? n.x + W + 6 : n.x - 6, both = n.h > 30;
    S.text(
      x, n.y + n.h / 2 - (both ? 7 : 0), both ? n.label : `${n.label}  ${fmt(val(i))}${unit}`,
      { a: right ? 'l' : 'r', b: 600, h: 1 }
    );
    if (both) S.text(x, n.y + n.h / 2 + 9, fmt(val(i)) + unit, { a: right ? 'l' : 'r', z: 12, f: C.ink2, h: 1 });
  });
  return true;
});
def('neural neuralnetwork nn mlp perceptron 神经网络', (d, o, S) => {
  const layers = nums(isObj(d) ? d.layers ?? d : d).map(q => Math.max(1, Math.round(q))).filter(atMost(8));
  if (layers.length < 2) return false;
  const X = Math.min(130, 420 / (layers.length - 1)), show = layers.map(n => Math.min(n, 6)), r = 12,
    H = Math.max(...show) * 36,
    spot = (l, i) => [l * X, (i - (show[l] - 1) / 2) * 36 + (layers[l] > 6 && i > 2 ? 10 : 0)],
    names = list(opt(o, 'names', 'labels') ?? []);
  let dd = '';
  range(layers.length - 1, l => range(show[l], i => range(show[l + 1], j => {
    const [a, b] = [spot(l, i), spot(l + 1, j)];
    dd += `M${P(a[0] + r, a[1])}L${P(b[0] - r, b[1])}`;
  })));
  S.path(dd, { s: C.rule2, w: 1, l: 'back' });
  layers.forEach((n, l) => {
    const t = l === 0 ? TONES.info : l === layers.length - 1 ? TONES.accent : TONES.teal;
    range(show[l], i => S.circle(...spot(l, i), r, { f: t.soft, s: t.line, w: 1.6 }));
    if (n > 6) S.text(l * X, (spot(l, 2)[1] + spot(l, 3)[1]) / 2, '⋮', { b: 700, z: 14, f: t.text });
    S.text(
      l * X, H / 2 + 22,
      str(names[l])
        || (l === 0 ? tr('输入', 'Input') : l === layers.length - 1 ? tr('输出', 'Output') : tr(`隐藏 ${l}`, `Hidden ${l}`)),
      { z: 12, b: 600 }
    );
    S.text(l * X, H / 2 + 38, n, { z: 12, f: C.ink2 });
  });
  facts(S, [
    [tr('权重', 'Weights'), layers.slice(1).map((n, i) => `${layers[i]}×${n}`).join(' + ')],
    [tr('参数总数', 'Parameters'), fmt(sum(layers.slice(1).map((n, i) => (layers[i] + 1) * n)))]
  ]);
  return true;
});
def('swimlane swimlanes crossfunctional 泳道图 泳道', (d, o, S) => {
  const steps = (isObj(d) ? Object.entries(d).flatMap(([k, v]) => list(v).map(w => [k, w])) : pairs(d)).map(
    q => ({ who: str(q[0]), what: str(q[1], 60), to: q[2] })
  )
    .filter(sure(q => q.who && q.what))
    .filter(atMost(20));
  if (steps.length < 2) return false;
  const lanes = [...new Set([...list(opt(o, 'lanes', 'actors') ?? []).map(q => str(q)), ...steps.map(q => q.who)])];
  if (lanes.length > 6) return false;
  const sizes = steps.map(q => nodeSize(q.what, '', { max: 118, px: 18, min: 60 })),
    LH = Math.max(56, ...sizes.map(s => s.h + 22)), head = Math.max(...lanes.map(l => measureTextWidth(l, 13))) + 24;
  let x = head + 14;
  steps.forEach((q, i) => {
    const same = i && steps[i - 1].who === q.who, s = sizes[i];
    if (i) x += same ? 28 : -Math.min(sizes[i - 1].w, s.w) * 0.35 + 22;
    q.x = x + s.w / 2;
    x += s.w;
    q.y = lanes.indexOf(q.who) * LH + LH / 2;
  });
  const W = Math.max(...steps.map((q, i) => q.x + sizes[i].w / 2)) + 16;
  lanes.forEach((l, i) => {
    S.rect(0, i * LH, W, LH, { f: i % 2 ? C.sheet : C.paper, s: C.rule, w: 1, l: 'back' });
    S.path(`M${P(head, i * LH)}v${LH}`, { s: C.rule, w: 1, l: 'back' });
    S.text(head / 2, i * LH + LH / 2, l, { b: 700, f: toneAt(i).text });
  });
  steps.slice(1).forEach((q, i) => {
    const p = steps[i], a = sizes[i], b = sizes[i + 1];
    if (p.y === q.y)
      S.line([[p.x + a.w / 2, p.y], [q.x - b.w / 2, q.y]], { s: C.ink3, w: 1.6, e: 8 });
    else {
      const down = q.y > p.y ? 1 : -1, x1 = p.x + a.w / 2, y2 = q.y - down * b.h / 2;
      if (q.x > x1 + 8)
        S.line([[x1, p.y], [q.x, p.y], [q.x, y2]], { s: C.ink3, w: 1.6, e: 8 });
      else
        S.line(
          [[p.x, p.y + down * a.h / 2], [p.x, (p.y + q.y) / 2], [q.x, (p.y + q.y) / 2], [q.x, y2]],
          { s: C.ink3, w: 1.6, e: 8 }
        );
    }
  });
  steps.forEach((q, i) => node(S, q.x, q.y, sizes[i], { t: toneAt(lanes.indexOf(q.who)) }));
  return true;
});
/** Compartment box used by class and entity diagrams. */
function record(n, title, parts, t, stereo) {
  const rows = parts.map(p => list(p).map(q => str(q, 46))),
    w = Math.max(
      92, measureTextWidth(title, 13) * 1.04 + 26, ...rows.flat().map(r => measureTextWidth(r, 12) * 1.04 + 20)
    ),
    head = stereo ? 38 : 27, h = head + sum(rows.map(r => (r.length ? r.length * 17 + 8 : 6)));
  n.size = { w, h, lines: [], sub: [], z: 13 };
  n.draw = S => {
    const x = n.x - w / 2, y = n.y - h / 2;
    S.rect(x, y, w, h, { f: C.sheet, s: t.line, w: 1.4, r: 6 });
    S.path(
      `M${P(x + 0.7, y + head)}V${P(y + 6)}q0 -5.3 5.3 -5.3H${P(x + w - 6)}q5.3 0 5.3 5.3V${P(y + head)}Z`,
      { f: t.soft }
    );
    if (stereo) S.text(n.x, y + 12, `«${stereo}»`, { z: 11, f: C.ink2 });
    S.text(n.x, y + head - 13, title, { b: 700, f: t.text, i: stereo === 'abstract' });
    let yy = y + head;
    rows.forEach(r => {
      S.path(`M${P(x, yy)}h${P(w)}`, { s: t.line, w: 1 });
      r.forEach((q, i) => S.text(x + 9, yy + 13 + i * 17, q, { z: 12, a: 'l', u: /^(PK|\*|🔑)/.test(q) }));
      yy += r.length ? r.length * 17 + 8 : 6;
    });
  };
}
def('class classdiagram uml classes 类图', (d, o, S) => {
  const rows = isObj(d)
    ? Object.entries(d).map(([k, v]) => (Array.isArray(v) ? [k, ...v]
        : isObj(v)
        ? [
            k, opt(v, 'fields', 'attributes', 'attrs', 'props') ?? [], opt(v, 'methods', 'ops') ?? [],
            opt(v, 'extends', 'parent', 'inherits') !== undefined ? `<${opt(v, 'extends', 'parent', 'inherits')}`
              : null,
            opt(v, 'implements') !== undefined ? `<<${opt(v, 'implements')}` : null,
            ...list(opt(v, 'has', 'contains', 'uses') ?? []).map(q => `*${q}`)
          ]
        : [k]))
    : list(d).map(q => (Array.isArray(q) ? q
        : isObj(q) ? [str(q), opt(q, 'fields', 'attributes') ?? [], q.methods ?? [], q.extends ? `<${q.extends}` : null]
        : [q]));
  if (!rows.length || rows.length > 12) return false;
  const names = rows.map(r => str(r[0]).replace(/^(interface|abstract)\s+/i, '')), nodes = [], edges = [];
  rows.forEach((r, i) => {
    const parts = r.slice(1).filter(Array.isArray), links = r.slice(1).filter(q => typeof q === 'string');
    const plain = links.filter(q => !/^(<<?|\*|->|:|extends|implements)/.test(q)),
      f = parts[0] ?? plain.filter(q => !/\(/.test(q)), m = parts[1] ?? plain.filter(q => /\(/.test(q)),
      kind = /^(interface|abstract)\s+/i.exec(str(r[0]))?.[1].toLowerCase(), n = { id: names[i], label: names[i] };
    record(n, names[i], [f, m], kind ? TONES.teal : TONES.info, kind);
    nodes.push(n);
    links.forEach(q => {
      const z = /^(<<|<|\*|->|:|extends\s|implements\s)\s*(.+)$/.exec(q);
      if (z) edges.push({ a: names[i], b: z[2].trim(), rel: { extends: '<', implements: '<<' }[z[1].trim()] || z[1] });
    });
  });
  for (const e of list(opt(o, 'relations', 'edges', 'links') ?? [])) {
    const q = typeof e === 'string'
      ? /^(.+?)\s*(<\|--|--\|>|<\|\.\.|\.\.\|>|\*--|o--|-->|->|--)\s*(.+?)(?:\s*[:：]\s*(.+))?$/.exec(e)
      : null;
    if (q) {
      const back = /^<\|/.test(q[2]);
      edges.push({
        a: back ? q[3] : q[1], b: back ? q[1] : q[3],
        rel: /\|/.test(q[2]) ? (/\./.test(q[2]) ? '<<' : '<') : q[2][0] === '*' ? '*' : q[2][0] === 'o' ? 'o' : '->',
        label: q[4]
      });
    } else if (Array.isArray(e))
      edges.push({
        a: str(e[0]), b: str(e[1]),
        rel: /ext|继承|is-?a/i.test(str(e[2])) ? '<' : /impl|实现/i.test(str(e[2])) ? '<<' : '->',
        label: /ext|impl|继承|实现|is-?a/i.test(str(e[2])) ? '' : str(e[2])
      });
  }
  for (const [k, rel] of [['extends', '<'], ['inherits', '<'], ['继承', '<'], ['implements', '<<'], ['实现', '<<'], ['has', '*'], ['uses', '->']])
    for (const e of Array.isArray(o[k]) ? o[k] : isObj(o[k]) ? Object.entries(o[k]) : [])
      if (Array.isArray(e)) edges.push({ a: str(e[0]), b: str(e[1]), rel });
  const at = k => names.indexOf(str(k)),
    es = edges.filter(sure(e => at(e.a) >= 0 && at(e.b) >= 0)).map(e => {
      const up = e.rel === '<' || e.rel === '<<';
      return {
        from: up ? at(e.b) : at(e.a), to: up ? at(e.a) : at(e.b), label: e.label || '', rel: e.rel, free: true,
        dash: e.rel === '<<'
      };
    }),
    g = { nodes, edges: es };
  const L = drawLayered(S, g, { dir: 'TB', gapR: 40 });
  es.forEach((e, i) => {
    const r = L.routes[i];
    if (!r) return;
    const a = nodes[e.from], b = nodes[e.to], y = a.y + a.size.h / 2, to = r.pts[1].p,
      x = a.x + clamp((to[0] - a.x) * 0.22, -a.size.w / 2 + 12, a.size.w / 2 - 12);
    if (e.rel === '<' || e.rel === '<<')
      S.path(`M${P(x, y + 1)}l7 12h-14Z`, { f: C.sheet, s: C.ink3, w: 1.5 });
    else if (e.rel === '*' || e.rel === 'o')
      S.path(`M${P(x, y + 1)}l5.5 8 -5.5 8 -5.5 -8Z`, { f: e.rel === '*' ? C.ink3 : C.sheet, s: C.ink3, w: 1.4 });
    else {
      const q = r.pts.at(-2).p, bx = b.x + clamp((q[0] - b.x) * 0.22, -b.size.w / 2 + 12, b.size.w / 2 - 12),
        by = b.y - b.size.h / 2;
      S.path(`M${P(bx - 5, by - 9)}L${P(bx, by - 1)}L${P(bx + 5, by - 9)}`, { s: C.ink3, w: 1.5 });
    }
  });
  const used = new Set(es.map(e => e.rel));
  facts(S, [
    (used.has('<') || used.has('<<')) && ['△', tr('继承 / 实现', 'extends / implements')],
    used.has('*') && ['◆', tr('组成', 'made of')], used.has('->') && ['→', tr('使用', 'uses')]
  ]);
  return true;
});
def('er erd entityrelationship entity database schema 实体关系图 er图 数据库表', (d, o, S) => {
  const src = isObj(d) && (opt(d, 'tables', 'entities')) ? opt(d, 'tables', 'entities') : d,
    tables = isObj(src) ? Object.entries(src)
      : list(src).map(q => (Array.isArray(q) ? [str(q[0]), q.slice(1).flat()]
          : isObj(q) ? [str(q), opt(q, 'fields', 'columns') ?? []]
          : [str(q), []])),
    names = tables.map(t => str(t[0])),
    rels = list(opt(isObj(d) && d.relations ? d : o, 'relations', 'links', 'edges') ?? []).map(e => {
      if (Array.isArray(e))
        return e.length > 2 && !names.includes(str(e[1])) && names.includes(str(e[2]))
          ? {
              a: str(e[0]), b: str(e[2]),
              card: e.length > 4 ? `${str(e[3])}:${str(e[4])}`.toUpperCase() : str(e[3]) || '1:N', label: str(e[1])
            }
          : { a: str(e[0]), b: str(e[1]), card: str(e[2]) || '1:N', label: str(e[3]) };
      const m = /^(.+?)\s*(?:\|\|--o\{|\|\|--\|\{|1\s*[:-]+\s*[nN*]|->|-|→)\s*(.+?)(?:\s*[:：]\s*(.+))?$/.exec(
        String(e)
      );
      return m ? { a: m[1].trim(), b: m[2].trim(), card: '1:N', label: m[3] || '' } : null;
    }).filter(Boolean);
  if (!names.length || names.length > 10) return false;
  tables.forEach(([k, f]) => list(isObj(f) ? Object.entries(f).map(([q, t]) => `${q} ${str(t)}`) : f).forEach(
    q => {
      const m = /^(.+?)[_ ]?id\b/i.exec(str(q)),
        hit = m && names.find(n => n.toLowerCase().replace(/s$/, '') === m[1].toLowerCase().replace(/s$/, ''));
      if (hit && hit !== k && !rels.some(r => (r.a === hit && r.b === k) || (r.b === hit && r.a === k)))
        rels.push({ a: hit, b: k, card: '1:N', label: '' });
    }
  ));
  const nodes = tables.map(([k, f]) => {
      const n = { id: k, label: k };
      record(n, str(k), [list(isObj(f) ? Object.entries(f).map(([q, t]) => `${q}  ${str(t)}`) : f)], TONES.info);
      return n;
    }),
    g = {
      nodes,
      edges: rels.filter(r => names.includes(r.a) && names.includes(r.b)).map(r => ({
        from: names.indexOf(r.a), to: names.indexOf(r.b), label: r.label, card: r.card, free: true
      }))
    },
    L = drawLayered(S, g, { gapR: 56, dir: nodes.length < 4 ? 'LR' : null }), flip = L.dir === 'LR';
  g.edges.forEach((e, i) => {
    const r = L.routes[i];
    if (!r) return;
    const ends = String(e.card).split(/[:：\-\s]+/);
    [[g.nodes[e.from], r.pts[1].p, ends[0] || '1'], [g.nodes[e.to], r.pts.at(-2).p, ends[1] || 'N']].forEach(
      ([n, to, t]) => {
        const x = flip ? n.x + Math.sign(to[0] - n.x) * (n.size.w / 2 + 12)
            : n.x + clamp((to[0] - n.x) * 0.22, -n.size.w / 2 + 12, n.size.w / 2 - 12) + 10,
          y = flip ? n.y + clamp((to[1] - n.y) * 0.22, -n.size.h / 2 + 9, n.size.h / 2 - 9) - 10
            : n.y + Math.sign(to[1] - n.y) * (n.size.h / 2 + 11);
        S.text(x, y, t, { b: 700, z: 12.5, f: TONES.accent.text, h: 1 });
      }
    );
  });
  return true;
});
def('git gitgraph branches 分支图 提交历史', (d, o, S) => {
  const cmds = Array.isArray(d) ? d.map(q => str(q, 80)) : str(d, 800).split(/\s*[;；\n]\s*/), lanes = ['main'],
    tip = {}, commits = [];
  let cur = 'main', n = 0;
  const commit = (label, more = {}) => {
    const c = { id: n++, label, lane: lanes.indexOf(cur), from: tip[cur] !== undefined ? [tip[cur]] : [], ...more };
    commits.push(c);
    tip[cur] = c.id;
    return c;
  };
  for (const raw of cmds) {
    const c = raw.trim();
    if (!c || /^gitgraph/i.test(c)) continue;
    let m;
    if ((m = /^(?:git\s+)?(?:branch|checkout\s+-b|switch\s+-c)\s+(\S+)/i.exec(c))) {
      if (!lanes.includes(m[1])) lanes.push(m[1]);
      tip[m[1]] = tip[cur];
      if (!/^(?:git\s+)?branch/i.test(c)) cur = m[1];
    } else if ((m = /^(?:git\s+)?(?:checkout|switch)\s+(\S+)/i.exec(c))) {
      if (!lanes.includes(m[1])) { lanes.push(m[1]); tip[m[1]] = tip[cur]; }
      cur = m[1];
    } else if ((m = /^(?:git\s+)?merge\s+(\S+)/i.exec(c))) {
      const k = tip[m[1]], q = commit(tr(`合并 ${m[1]}`, `merge ${m[1]}`), { merge: true });
      if (k !== undefined) q.from.push(k);
    } else if ((m = /^(?:git\s+)?commit(?:\s+-m)?\s*(?:id\s*:)?\s*["']?(.*?)["']?$/i.exec(c)))
      commit(m[1] || `C${n + 1}`);
    else if ((m = /^(\S+?)\s*[:：]\s*(.+)$/.exec(c))) {
      const [name, base] = m[1].split('@');
      if (!lanes.includes(name)) {
        lanes.push(name);
        tip[name] = base ? commits.find(q => q.label === base)?.id ?? tip[cur] : tip[cur];
      }
      cur = name;
      m[2].split(/\s+/).forEach(q => commit(q));
    } else
      commit(c);
  }
  if (!commits.length || commits.length > 16) return false;
  const X = Math.min(76, 520 / commits.length), Y = 48, at = c => [c.id * X, c.lane * Y];
  lanes.forEach((l, i) => S.text(-24, i * Y, l, { a: 'r', b: 700, f: toneAt(i).text }));
  commits.forEach(c => c.from.forEach((p, k) => {
    const a = at(commits[p]), b = at(c), t = toneAt(k ? commits[p].lane : c.lane);
    if (a[1] === b[1])
      S.line([a, b], { s: t.line, w: 2.6, l: 'back' });
    else
      S.path(
        `M${P(...a)}C${P(a[0] + X * 0.6, a[1])} ${P(b[0] - X * 0.6, b[1])} ${P(...b)}`,
        { s: t.line, w: 2.4, l: 'back' }, [...a, ...b]
      );
  }));
  commits.forEach(c => {
    const [x, y] = at(c), t = toneAt(c.lane);
    S.circle(x, y, c.merge ? 9 : 7.5, { f: c.merge ? C.sheet : t.line, s: t.line, w: 2.4 });
    S.para(x, y + (c.lane ? 23 : -21), c.label, X + 14, { z: 11.5, n: 2, lh: 13, f: C.ink2, h: 1 });
  });
  return true;
});
