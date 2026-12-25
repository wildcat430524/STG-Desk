/**
 * Layout engines: tidy trees, layered graphs and small undirected networks.
 * They take sizes and links and return positions; drawing stays elsewhere.
 * Deterministic, so the same spec always gives the same picture.
 */
import { P, range, segInBox, sum } from './core.js';

/* ------------------------------------------------------------ tidy tree */
/**
 * Children hang centred under their parent; subtrees sit as close as their
 * outlines allow. Nodes need { w, h, kids }; x (centre) and y (top) are set.
 */
export function tidyTree(root, { gapX = 18, gapY = 38, align = 'top' } = {}) {
  const rows = [];
  (function depth(n, d) { n.depth = d; rows[d] = Math.max(rows[d] || 0, n.h); n.kids.forEach(k => depth(k, d + 1)); })(
    root, 0
  );
  const tops = [];
  rows.reduce((y, h, i) => { tops[i] = y; return y + h + gapY; }, 0);
  const shift = (n, dx) => { n.x += dx; n.kids.forEach(k => shift(k, dx)); };
  function place(n) {
    n.y = tops[n.depth] + (align === 'middle' ? (rows[n.depth] - n.h) / 2 : 0);
    if (!n.kids.length) { n.x = 0; return [[-n.w / 2, n.w / 2]]; }
    let outline = null;
    n.kids.forEach((k, i) => {
      const o = place(k);
      if (!outline) { outline = o; return; }
      let dx = -Infinity;
      for (let d = 0; d < Math.min(outline.length, o.length); d++)
        dx = Math.max(dx, outline[d][1] - o[d][0] + gapX + (d && i ? 4 : 0));
      shift(k, dx);
      o.forEach((q, d) => { outline[d] = [outline[d] ? outline[d][0] : q[0] + dx, q[1] + dx]; });
    });
    const mid = (n.kids[0].x + n.kids.at(-1).x) / 2;
    n.kids.forEach(k => shift(k, -mid));
    n.x = 0;
    return [[-n.w / 2, n.w / 2], ...outline.map(q => [q[0] - mid, q[1] - mid])];
  }
  const outline = place(root), left = Math.min(...outline.map(q => q[0]));
  shift(root, -left);
  return { w: Math.max(...outline.map(q => q[1])) - left, h: tops.at(-1) + rows.at(-1), rows, tops };
}
export const walk = (n, fn, parent = null, i = 0) => { fn(n, parent, i); n.kids.forEach((k, j) => walk(k, fn, n, j)); };

/* -------------------------------------------------------- layered graph */
/** Positions that keep order and gaps while moving as little as possible (isotonic regression). */
function settle(want, gaps, weight) {
  const blocks = [];
  let off = 0;
  want.forEach((d, i) => {
    if (i) off += gaps[i - 1];
    let b = { v: (d - off) * weight[i], w: weight[i], n: 1 };
    while (blocks.length && blocks.at(-1).v / blocks.at(-1).w > b.v / b.w) {
      const a = blocks.pop();
      b = { v: a.v + b.v, w: a.w + b.w, n: a.n + b.n };
    }
    blocks.push(b);
  });
  const out = [];
  off = 0;
  let i = 0;
  for (const b of blocks) for (let k = 0; k < b.n; k++, i++) { if (i) off += gaps[i - 1]; out.push(b.v / b.w + off); }
  return out;
}
const crossings = (layers, down) => {
  let total = 0;
  layers.forEach((layer, r) => {
    if (!layers[r + 1]) return;
    const ends = layer.flatMap(n => [...(down.get(n) || [])].map(q => q.pos).sort((a, b) => a - b));
    for (let i = 1; i < ends.length; i++) for (let j = 0; j < i; j++) if (ends[j] > ends[i]) total++;
  });
  return total;
};

/**
 * nodes: [{ w, h }], edges: [{ from, to, label:{w,h}? }]. Direction TB or LR.
 * Labels get their own slot between ranks, so they never sit on a node or on
 * another edge. Returns node centres and one point list per edge.
 */
export function layered(nodes, edges, { dir = 'TB', gapN = 26, gapR = 30, ranks = null } = {}) {
  const flip = dir === 'LR', N = nodes.length, W = i => (flip ? nodes[i].h : nodes[i].w),
    H = i => (flip ? nodes[i].w : nodes[i].h);
  const real = edges.map((e, i) => ({ ...e, i })).filter(e => e.from !== e.to);
  // 1. Break cycles: edges that close a loop in reading order are laid out reversed.
  const out = range(N, () => []);
  real.forEach(e => out[e.from].push(e));
  const state = Array(N).fill(0), indeg = Array(N).fill(0);
  real.forEach(e => indeg[e.to]++);
  const visit = n => {
    state[n] = 1;
    for (const e of out[n]) { if (state[e.to] === 1) e.back = true; else if (!state[e.to]) visit(e.to); }
    state[n] = 2;
  };
  range(N).filter(n => !indeg[n]).forEach(n => { if (!state[n]) visit(n); });
  range(N).forEach(n => { if (!state[n]) visit(n); });
  const E = real.map(e => ({ ...e, a: e.back ? e.to : e.from, b: e.back ? e.from : e.to }));
  // 2. Ranks: longest path, then pull sources down to shorten long edges.
  const labelled = E.some(e => e.label), step = labelled ? 2 : 1, rank = Array(N).fill(0);
  if (ranks)
    ranks.forEach((r, i) => { rank[i] = r * step; });
  else {
    for (let k = 0; k <= N; k++) {
      let moved = false;
      for (const e of E) if (rank[e.b] < rank[e.a] + step) { rank[e.b] = rank[e.a] + step; moved = true; }
      if (!moved) break;
    }
    for (let k = 0; k < 3; k++)
      for (let n = N - 1; n >= 0; n--) {
        const o = E.filter(e => e.a === n), i = E.filter(e => e.b === n);
        if (o.length && o.length > i.length) {
          const r = Math.min(...o.map(e => rank[e.b])) - step;
          if (r > rank[n]) rank[n] = r;
        }
      }
  }
  // 3. Long edges pass through a chain of small slots, one per rank.
  const top = Math.max(0, ...rank), layers = range(top + 1, () => []), up = new Map(), down = new Map(),
    link = (p, q) => { down.set(p, [...(down.get(p) || []), q]); up.set(q, [...(up.get(q) || []), p]); };
  const cells = range(N, i => ({ n: i, r: rank[i], w: W(i), h: H(i) })),
    chains = E.map(e => {
      const chain = [cells[e.a]], mid = Math.round((rank[e.a] + rank[e.b]) / 2),
        at = labelled && (mid % 2 === 0) ? mid - 1 : mid;
      if (rank[e.a] === rank[e.b]) { link(cells[e.a], cells[e.b]); return [cells[e.a], cells[e.b]]; }
      for (let r = rank[e.a] + 1; r < rank[e.b]; r++) {
        const has = e.label && r === at;
        chain.push({
          v: 1, r, w: has ? (flip ? e.label.h : e.label.w) + 6 : 4, h: has ? (flip ? e.label.w : e.label.h) + 4 : 0,
          label: has
        });
      }
      chain.push(cells[e.b]);
      for (let i = 1; i < chain.length; i++) link(chain[i - 1], chain[i]);
      return chain;
    });
  for (const c of [...cells, ...chains.flatMap(c => c.filter(q => q.v))]) layers[c.r].push(c);
  // 4. Order inside ranks: barycentre sweeps plus neighbour swaps from several starts.
  const number = () => layers.forEach(l => l.forEach((c, i) => { c.pos = i; }));
  let best = null;
  const starts = [
    ls => ls, ls => ls.map(l => [...l].reverse()),
    ls => ls.map(l => [...l].sort((a, b) => (down.get(b)?.length || 0) - (down.get(a)?.length || 0)))
  ];
  const original = layers.map(l => [...l]);
  for (const start of starts) {
    start(original).forEach((l, i) => { layers[i] = [...l]; });
    number();
    for (let sweep = 0; sweep < 10; sweep++) {
      const dn = sweep % 2 === 0, seq = dn ? range(layers.length) : range(layers.length).reverse(),
        near = dn ? up : down;
      for (const r of seq) {
        const key = c => { const q = near.get(c); return q?.length ? sum(q.map(p => p.pos)) / q.length : c.pos; };
        layers[r] = layers[r].map((c, i) => [key(c), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(q => q[2]);
        layers[r].forEach((c, i) => { c.pos = i; });
      }
      const x = crossings(layers, down);
      if (!best || x < best.x) best = { x, order: layers.map(l => [...l]) };
      if (!x) break;
    }
    if (best.x === 0) break;
  }
  best.order.forEach((l, i) => { layers[i] = l; });
  number();
  for (let pass = 0, x = best.x; pass < 4 && x > 0; pass++) {
    let better = false;
    layers.forEach(l => {
      for (let i = 0; i + 1 < l.length; i++) {
        [l[i], l[i + 1]] = [l[i + 1], l[i]];
        l[i].pos = i;
        l[i + 1].pos = i + 1;
        const y = crossings(layers, down);
        if (y < x) {
          x = y;
          better = true;
        } else {
          [l[i], l[i + 1]] = [l[i + 1], l[i]];
          l[i].pos = i;
          l[i + 1].pos = i + 1;
        }
      }
    });
    best.x = x;
    if (!better) break;
  }
  // 5. Coordinates: each rank moves towards its neighbours without breaking gaps.
  const gap = (a, b) => (a.w + b.w) / 2 + (a.v && b.v ? 12 : a.v || b.v ? 14 : gapN);
  layers.forEach(l => {
    let x = 0;
    l.forEach((c, i) => { x = i ? x + gap(l[i - 1], c) : 0; c.x = x; });
    const m = x / 2;
    l.forEach(c => { c.x -= m; });
  });
  for (let k = 0; k < 14; k++) {
    const seq = k % 2 ? range(layers.length).reverse() : range(layers.length);
    for (const r of seq) {
      const l = layers[r];
      if (!l.length) continue;
      const want = l.map(c => {
        const q = k % 2 ? down.get(c) : up.get(c), both = [...(up.get(c) || []), ...(down.get(c) || [])],
          use = k > 9 ? both : q?.length ? q : both;
        if (!use.length) return c.x;
        const xs = use.map(p => p.x).sort((a, b) => a - b), m = xs.length >> 1;
        return xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2;
      });
      const x = settle(
        want, l.slice(1).map((c, i) => gap(l[i], c)), l.map(c => (c.v ? 3 : 1 + (up.get(c)?.length || 0) * 0.3))
      );
      l.forEach((c, i) => { c.x = x[i]; });
    }
  }
  const height = layers.map(l => Math.max(0, ...l.map(c => c.h))), tops = [];
  let y = 0;
  height.forEach((h, r) => {
    tops[r] = y;
    const labelRank = labelled && r % 2 === 1;
    y += h + (labelled ? (labelRank ? gapR * 0.5 : gapR * 0.5 + (height[r + 1] ? 0 : 4)) : gapR + 8);
  });
  const minX = Math.min(...layers.flat().map(c => c.x - c.w / 2));
  layers.forEach((l, r) => l.forEach(c => { c.x -= minX; c.y = tops[r] + height[r] / 2; }));
  const out2 = c => (flip ? [c.y, c.x] : [c.x, c.y]);
  const place = cells.map(out2), routes = Array(edges.length).fill(null);
  E.forEach((e, k) => {
    const c = chains[k],
      pts = c.map(q => ({ p: out2(q), h: flip ? 0 : q.h, w: flip ? q.h : 0, v: q.v, label: q.label }));
    if (e.back) pts.reverse();
    routes[e.i] = {
      pts, back: Boolean(e.back), label: pts.find(q => q.label)?.p || null, flat: rank[e.a] === rank[e.b]
    };
  });
  const all = layers.flat(), wide = Math.max(...all.map(c => c.x + c.w / 2)), tall = tops.at(-1) + height.at(-1);
  return {
    place, routes, crossings: best.x, w: flip ? tall : wide, h: flip ? wide : tall, dir, ranks: rank.map(r => r / step)
  };
}

/** Leave a node on its border, aimed at a point. */
export function border([x, y], { w, h }, [tx, ty], round = false, pad = 0) {
  const dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1;
  if (round) { const r = Math.max(w, h) / 2 + pad; return [x + dx / d * r, y + dy / d * r]; }
  const k = Math.min(
    Math.abs(dx) > 1e-6 ? (w / 2 + pad) / Math.abs(dx) : Infinity,
    Math.abs(dy) > 1e-6 ? (h / 2 + pad) / Math.abs(dy) : Infinity
  );
  return [x + dx * Math.min(k, 1), y + dy * Math.min(k, 1)];
}

/* ------------------------------------------------- undirected networks */
/** Stress layout for small networks; keeps the start with the cleanest result. */
export function network(n, links, { size = 92, radius = 20 } = {}) {
  if (n === 1) return [[0, 0]];
  const D = range(n, i => range(n, j => (i === j ? 0 : Infinity)));
  links.forEach(([a, b]) => { D[a][b] = D[b][a] = 1; });
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) D[i][j] = Math.min(D[i][j], D[i][k] + D[k][j]);
  const far = Math.max(1, ...D.flat().filter(Number.isFinite));
  for (const row of D) row.forEach((d, i) => { if (!Number.isFinite(d)) row[i] = far + 0.6; });
  const order = (() => {
    const seen = new Set(), out = [], next = range(n, () => []);
    links.forEach(([a, b]) => { next[a].push(b); next[b].push(a); });
    const go = i => { if (seen.has(i)) return; seen.add(i); out.push(i); next[i].forEach(go); };
    range(n).forEach(go);
    return out;
  })();
  let best = null;
  for (const seed of range(7)) {
    const seq = seed === 0 ? order
        : seed === 1 ? range(n)
        : range(n, i => (i * [2, 3, 5, 7, 4][seed - 2] + (seed > 4 ? Math.floor(i / 2) : 0)) % n),
      pos = Array(n);
    range(n).forEach(i => {
      const slot = seq.indexOf(i) < 0 ? i : seq.indexOf(i), a = slot / n * 2 * Math.PI - Math.PI * 0.75;
      pos[i] = [
        Math.cos(a) * size * far * 0.5 * 1.15 + i * 0.37, Math.sin(a) * size * far * 0.5 * 0.85 + ((i * 7) % 5) * 0.41
      ];
    });
    for (let it = 0; it < 90; it++)
      for (let i = 0; i < n; i++) {
        let wx = 0, wy = 0, ws = 0;
        for (let j = 0; j < n; j++) {
          if (i === j) continue;
          const want = D[i][j] * size, w = 1 / (want * want), dx = pos[i][0] - pos[j][0], dy = pos[i][1] - pos[j][1],
            d = Math.hypot(dx, dy) || 0.1;
          wx += w * (pos[j][0] + dx / d * want);
          wy += w * (pos[j][1] + dy / d * want * 0.94);
          ws += w;
        }
        pos[i] = [wx / ws, wy / ws];
      }
    let cost = 0;
    links.forEach(([a, b], i) => {
      links.slice(i + 1).forEach(([c, d]) => {
        if (![a, b].includes(c) && ![a, b].includes(d) && cross(pos[a], pos[b], pos[c], pos[d])) cost += 60;
      });
      range(n).forEach(k => {
        if (k !== a && k !== b
            && segInBox(...pos[a], ...pos[b], [
              pos[k][0] - radius, pos[k][1] - radius, pos[k][0] + radius, pos[k][1] + radius
            ]) > 0)
          cost += 90;
      });
    });
    const xs = pos.map(p => p[0]), ys = pos.map(p => p[1]), w = Math.max(...xs) - Math.min(...xs),
      h = Math.max(...ys) - Math.min(...ys);
    cost += Math.max(0, h - w) * 0.1 + Math.max(0, w - 460) * 0.2;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < i; j++) {
        const d = Math.hypot(pos[i][0] - pos[j][0], pos[i][1] - pos[j][1]);
        if (d < size * 0.62) cost += (size * 0.62 - d) * 2;
      }
    if (!best || cost < best.cost - 1e-6) best = { cost, pos };
    if (cost < 5) break;
  }
  // Turn the drawing so its longest axis is horizontal.
  const pos = best.pos, cx = sum(pos.map(p => p[0])) / n, cy = sum(pos.map(p => p[1])) / n;
  let sxx = 0, syy = 0, sxy = 0;
  pos.forEach(([x, y]) => { sxx += (x - cx) ** 2; syy += (y - cy) ** 2; sxy += (x - cx) * (y - cy); });
  const th = -0.5 * Math.atan2(2 * sxy, sxx - syy), c = Math.cos(th), s = Math.sin(th);
  const turned = pos.map(([x, y]) => [(x - cx) * c - (y - cy) * s, (x - cx) * s + (y - cy) * c]);
  const mirror = turned[0][0] > 0 ? -1 : 1, x0 = Math.min(...turned.map(p => p[0] * mirror)),
    y0 = Math.min(...turned.map(p => p[1]));
  return turned.map(([x, y]) => [x * mirror - x0, y - y0]);
}
export function cross(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

/**
 * Smooth route through ranked points: a monotone cubic along the flow, so an
 * edge never overshoots, never wiggles and always meets a node head-on.
 */
export function flow(points, flip = false) {
  const p = points.map(q => (flip ? q : [q[1], q[0]])), n = p.length - 1,
    d = range(n, i => (p[i + 1][1] - p[i][1]) / ((p[i + 1][0] - p[i][0]) || 1e-6));
  const m = range(n + 1, i => (i === 0 || i === n || d[i - 1] * d[i] <= 0 ? 0
      : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))),
    at = (t, c) => (flip ? P(t, c) : P(c, t));
  let out = `M${at(...p[0])}`;
  for (let i = 0; i < n; i++) {
    const h = (p[i + 1][0] - p[i][0]) / 3;
    out += Math.abs(p[i + 1][1] - p[i][1]) < 0.6 && !m[i] && !m[i + 1] ? `L${at(...p[i + 1])}`
      : `C${at(p[i][0] + h, p[i][1] + m[i] * h)} ${at(p[i + 1][0] - h, p[i + 1][1] - m[i + 1] * h)} ${at(...p[i + 1])}`;
  }
  return out;
}

/** Even spots on an ellipse, first one at the top. */
export const ring = (n, rx, ry = rx, start = -Math.PI / 2) => range(n, i => [
  rx * Math.cos(start + i / n * 2 * Math.PI), ry * Math.sin(start + i / n * 2 * Math.PI)
]);
