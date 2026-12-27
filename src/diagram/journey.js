/**
 * How a sequence is shown: as a route with stations, a round trip, or one thing
 * with its companions around it. A station carries the drawing of what happens
 * there, so the reader sees the story before reading a word.
 */
import { C, P, TONES, clamp, measureTextWidth, node, nodeSize, nodeTone, range, sum, toneAt, toneOf, wrapText } from './core.js';
import { hueOf, pictogramOf } from './icons.js';

/* Space a station leaves around its label. */
const ROAD = 5, WIDE = 530;

/**
 * A chain is drawn as a journey: one road, a station for every step, the goal
 * filled in. Stations show what the step is about, or its number. Long chains
 * turn round at the end of a row; long sentences run down the page instead.
 */
export function drawRoute(S, g, { order, edges, extra = [] }, toneOfNode = v => nodeTone(v), down = false) {
  const at = order.map(i => g.nodes[i]), n = at.length, pictured = at.some(v => v.icon),
    R = pictured ? (n > 8 ? 22 : n > 5 ? 25 : 29) : 18;
  for (const e of edges) e.lines = e.label ? wrapText(e.label, 92, 12, 2) : [];
  const said = Math.max(0, ...edges.flatMap(e => e.lines).map(l => measureTextWidth(l, 12))),
    least = Math.max(92, said ? said + 2 * R + 20 : 0), timed = at.some(v => v.when), late = timed ? 16 : 0,
    fit = p => {
      for (const v of at) {
        v.lines = wrapText(v.label, p - 16, 13.5, 9);
        v.sub = v.note ? wrapText(v.note, p - 14, 12, 9) : [];
      }
    },
    tall = p => { fit(p); return Math.max(...at.map(v => v.lines.length + v.sub.length * 0.85)); };
  let pitch = [92, 104, 116, 128, 142, 156].filter(p => p >= least - 12).find(p => tall(p) <= 2) ?? 0;
  if (!pitch) pitch = [116, 128, 142, 156, 170].find(p => p >= least && tall(p) <= (n > 5 ? 3 : 5)) ?? 0;
  if (!pitch && extra.length) { pitch = Math.max(170, least); fit(pitch); }
  if (!pitch || (down && !extra.length && n < 10)) { drawTrail(S, at, edges, order, toneOfNode, R); return; }
  const fits = Math.max(2, Math.floor(WIDE / pitch));
  let per = n;
  if (n > fits && !extra.length) {
    const left = k => n % k || k;
    per = range(fits - 1, i => fits - i)
      .sort((p, q) => (left(q) > 1) - (left(p) > 1) || Math.ceil(n / p) - Math.ceil(n / q)
        || (p - left(p)) - (q - left(q)))[0] || fits;
    pitch = Math.max(pitch, Math.min(144, (WIDE - 34) / per));
  } else pitch = clamp(WIDE / n, pitch, n < 4 ? 190 : 150);
  fit(pitch);
  if (timed && at.some(v => measureTextWidth(v.when, 13) * 1.05 > pitch - 6)) {
    drawTrail(S, at, edges, order, toneOfNode, R);
    return;
  }
  const rows = range(Math.ceil(n / per), r => at.slice(r * per, (r + 1) * per)),
    over = Math.max(0, ...edges.map(e => e.lines.length)) * 14 + 8;
  let y = 0;
  rows.forEach((row, r) => {
    const back = r % 2;
    if (r) y += Math.max(R + late, over - 4) + 20;
    row.forEach((v, c) => { v.x = (back ? per - 1 - c : c) * pitch; v.y = y; v.row = r; });
    y += R + 12 + Math.max(...row.map(v => v.lines.length * 17.5 + v.sub.length * 15.5));
  });
  edges.forEach((e, i) => S.tag(`data-ve="${e.from}-${e.to}"`, () => {
    const a = at[i], b = at[i + 1], t = e.tone ? toneOf(e.tone) : null, thin = e.dash,
      road = { s: t ? t.soft : TONES.info.soft, w: thin ? 3 : ROAD, d: thin ? '7 6' : 0, l: 'back' },
      mark = { s: t ? t.line : TONES.info.line, w: 2.2 }, text = { z: 12, f: t ? t.text : C.ink2, h: 1 };
    if (a.row === b.row) {
      const way = Math.sign(b.x - a.x), m = (a.x + b.x) / 2;
      S.path(`M${P(a.x, a.y)}H${P(b.x)}`, road, [a.x, a.y - 4, b.x, a.y + 4]);
      passed(S, a, b, q => S.path(`M${P(a.x, a.y)}H${P(b.x)}`, q));
      S.path(`M${P(m - way * 2.5, a.y - 5)}l${P(way * 5, 5)}l${P(-way * 5, 5)}`, mark);
      S.lines.push([[[a.x, a.y], [b.x, b.y]], 1]);
      e.lines.forEach((l, k) => S.text(m, a.y - 14 - (e.lines.length - 1 - k) * 14, l, text));
    } else {
      // The road leaves the row, passes the label of its last station and comes back below.
      const way = a.row % 2 ? -1 : 1, x = a.x + way * (pitch / 2 + 6), r = 16, m = (a.y + b.y) / 2,
        turn = `M${P(a.x, a.y)}H${P(x - way * r)}Q${P(x, a.y)} ${P(x, a.y + r)}V${P(b.y - r)}Q${P(x, b.y)} ${P(x - way * r, b.y)}H${P(b.x)}`;
      S.path(turn, road, [a.x, a.y, x + way * 4, b.y]);
      passed(S, a, b, q => S.path(turn, q));
      S.path(`M${P(x - 5, m - 2.5)}l5 5l5 -5`, mark);
      e.lines.forEach((l, k) => S.text(
        x + way * 11, m + (k - (e.lines.length - 1) / 2) * 14, l, { ...text, a: way > 0 ? 'l' : 'r' }
      ));
    }
  }));
  // A way back or a shortcut is what makes this journey special, so it stands out above the road.
  const seat = new Map(order.map((v, i) => [v, i])), spanOf = e => Math.abs(seat.get(e.to) - seat.get(e.from));
  [...extra].sort((p, q) => spanOf(p) - spanOf(q)).forEach((e, k) => {
    const a = g.nodes[e.from], b = g.nodes[e.to], way = Math.sign(b.x - a.x),
      t = e.tone ? toneOf(e.tone) : way < 0 ? TONES.accent : TONES.teal,
      h = 30 + spanOf(e) * 13 + k * 6 + (said ? 12 : 0), x1 = a.x + way * R * 0.42, x2 = b.x - way * R * 0.42,
      y0 = a.y - R * 0.92;
    S.tag(`data-ve="${e.from}-${e.to}"`, () => {
      const p = S.curve(
        [x1, y0 - 1], [x1 + way * 12, y0 - h * 1.3], [x2 - way * 12, y0 - h * 1.3], [x2, y0 - 2],
        { s: t.line, w: 2, e: 9, d: e.dash ? '5 4' : 0 }
      );
      if (e.label)
        S.para((x1 + x2) / 2, p(0.5)[1] - 11, e.label, Math.max(120, Math.abs(x2 - x1)), {
          z: 12, b: 600, f: t.text, h: 1, n: 2
        });
    });
  });
  at.forEach((v, i) => S.tag(`data-vn="${order[i]}"`, () => {
    station(S, v, i, i === n - 1, R, toneOfNode(v, order[i]));
    words(S, v, f => {
      if (v.when)
        S.text(v.x, v.y - R - 13, v.when, { z: 13, b: 700, f: f || whenTone(v, toneOfNode(v, order[i])).text });
      let ly = v.y + R + 14;
      for (const l of v.lines) { S.text(v.x, ly, l, { z: 13.5, b: 600, ...wordsOf(v, f) }); ly += 17.5; }
      for (const l of v.sub) { S.text(v.x, ly - 1, l, { z: 12, f: f || C.ink2 }); ly += 15.5; }
    });
  }));
}
const whenTone = (v, t) => (t !== TONES.neutral ? t : v.icon ? TONES[hueOf(v.icon)] : TONES.info);
const wordsOf = (v, f) => ({
  f: f || (v.missing ? TONES.danger.text : v.faded ? C.ink3 : undefined), u: v.struck ? 'line-through' : 0
});

/**
 * In a told picture the whole way is there from the start. A part whose step has
 * not come is only an outline (`before`), and the present one wears a ring.
 */
export function arrive(S, v, before, now, ring) {
  if (v.step > 1) S.on(1, v.step - 1, before);
  S.on(v.step || 0, now);
  if (v.until) S.on(v.step, v.until, ring);
}
/** The same for a card: its outline and words first, then all of it. */
export function card(S, v, x, y, size, q = {}) {
  const wide = q.shape === 'diamond' ? 20 : 5, high = q.shape === 'diamond' ? 14 : 5, w = size.w + wide * 2,
    h = size.h + high * 2;
  arrive(
    S, v,
    () => node(S, x, y, { ...size, icon: '', w: size.w, sub: [] }, {
      ...q, t: TONES.neutral, f: C.sheet, c: C.ink3, marks: {}
    }),
    () => node(S, x, y, size, q),
    () => S.rect(x - w / 2, y - h / 2, w, h, {
      s: TONES.accent.line, w: 2.2, o: 0.75, r: q.shape === 'pill' ? h / 2 : 14
    })
  );
}
/** The road already travelled. */
const passed = (S, a, b, draw) => { if (b.until) S.on(b.step, () => draw({ s: TONES.info.line, w: 2.4, l: 'back' })); };

/** One stop of a route: the thing itself, or its number; the last one is filled. */
function station(S, v, i, last, R, given) {
  arrive(S, v, () => {
    S.circle(v.x, v.y, R, { f: C.sheet, s: C.rule2, w: 1.6 });
    S.text(v.x, v.y, String(i + 1), { b: 600, z: R > 20 ? 16 : 14, f: C.ink3 });
  }, () => stop(S, v, i, last, R, given), () => S.circle(v.x, v.y, R + 5.5, { s: TONES.accent.line, w: 2.2, o: 0.75 }));
}
/** The words of a stop, quiet until its step has come. */
const words = (S, v, draw) => {
  if (v.step > 1) S.on(1, v.step - 1, () => draw(C.ink3));
  S.on(v.step || 0, () => draw());
};
function stop(S, v, i, last, R, given) {
  const t = given !== TONES.neutral ? given : v.icon ? TONES[hueOf(v.icon)] : TONES.info,
    solid = (last || v.emphasis) && !v.missing && !v.faded;
  S.circle(v.x, v.y, R, {
    f: solid ? t.line : v.missing ? C.sheet : t.soft, s: t.line, w: 1.7, d: v.missing || v.dashed ? '5 3.5' : 0, o: v.faded ? 0.55 : 1
  });
  if (v.icon)
    S.icon(v.icon, v.x, v.y, R * 1.29, t, solid ? { s: C.sheet, f: 'none' } : { f: C.sheet });
  else
    S.text(v.x, v.y, String(i + 1), { b: 700, z: R > 20 ? 17 : 14, f: solid ? C.sheet : t.text });
  if (v.tag) S.chip(v.x + R * 0.7, v.y - R * 0.86, v.tag, { z: 10.5, t, l: 'plain' });
  S.block(v.x - R, v.y - R, v.x + R, v.y + R);
}

/** The same journey down the page, for steps that take a sentence to say. */
function drawTrail(S, at, edges, order, toneOfNode, R0) {
  const n = at.length, R = Math.min(R0, 21), two = n > 9 && !at.some(v => v.when), width = two ? 250 : 440,
    half = two ? Math.ceil(n / 2) : n;
  let y = 0, top = 0;
  at.forEach((v, i) => {
    v.lines = wrapText(v.label, width, 13.5, 9);
    v.sub = v.note ? wrapText(v.note, width, 12, 9) : [];
    const h = Math.max(2 * R + 14, v.lines.length * 18 + v.sub.length * 15.5 + 16),
      asked = i ? edges[i - 1].lines.length * 15 + (edges[i - 1].lines.length ? 6 : 0) : 0;
    if (two && i === half) { top = y; y = 0; }
    else if (i) y += asked;
    v.x = two && i >= half ? width + 2 * R + 60 : 0;
    v.y = y + h / 2;
    y += h;
  });
  S.grow(0, 0, 0, Math.max(top, y));
  edges.forEach((e, i) => S.tag(`data-ve="${e.from}-${e.to}"`, () => {
    const a = at[i], b = at[i + 1], t = e.tone ? toneOf(e.tone) : null,
      road = { s: t ? t.soft : C.rule, w: e.dash ? 3 : ROAD, d: e.dash ? '7 6' : 0, l: 'back' },
      mark = { s: t ? t.line : C.ink3, w: 1.9 };
    if (a.x === b.x) {
      const m = (a.y + b.y) / 2;
      S.path(`M${P(a.x, a.y)}V${P(b.y)}`, road, [a.x - 4, a.y, a.x + 4, b.y]);
      passed(S, a, b, q => S.path(`M${P(a.x, a.y)}V${P(b.y)}`, q));
      S.path(`M${P(a.x - 5, m - 2.5)}l5 5l5 -5`, mark);
      e.lines.forEach((l, k) => S.text(
        a.x + R + 14, m + (k - (e.lines.length - 1) / 2) * 15, l, { z: 12, a: 'l', f: t ? t.text : C.ink2, i: 1 }
      ));
    } else {
      const x = b.x - R - 22, end = a.y + R + 14,
        turn = `M${P(a.x, a.y)}V${P(end - 12)}Q${P(a.x, end)} ${P(a.x + 12, end)}H${P(x - 12)}Q${P(x, end)} ${P(x, end - 12)}V${P(b.y + 12)}Q${P(x, b.y)} ${P(x + 12, b.y)}H${P(b.x)}`;
      S.path(turn, road, [a.x, b.y, b.x, end + 4]);
      passed(S, a, b, q => S.path(turn, q));
      S.path(`M${P(x - 5, (end + b.y) / 2 + 2.5)}l5 -5l5 5`, mark);
      e.lines.forEach((l, k) => S.text((a.x + x) / 2, end + 14 + k * 14, l, { z: 12, f: C.ink2 }));
    }
  }));
  at.forEach((v, i) => S.tag(`data-vn="${order[i]}"`, () => {
    station(S, v, i, i === n - 1, R, toneOfNode(v, order[i]));
    words(S, v, f => {
      if (v.when)
        wrapText(v.when, 110, 13, 3).forEach((l, k, all) => S.text(
          v.x - R - 12, v.y + (k - (all.length - 1) / 2) * 16, l,
          { z: 13, b: 700, a: 'r', f: f || whenTone(v, toneOfNode(v, order[i])).text }
        ));
      let ly = v.y - (v.lines.length * 18 + v.sub.length * 15.5) / 2 + 9;
      for (const l of v.lines) { S.text(v.x + R + 14, ly, l, { z: 13.5, b: 600, a: 'l', ...wordsOf(v, f) }); ly += 18; }
      for (const l of v.sub) { S.text(v.x + R + 14, ly - 1, l, { z: 12, a: 'l', f: f || C.ink2 }); ly += 15.5; }
    });
  }));
}

/** One closed round trip through every node, or null. */
export function roundOf(g) {
  const n = g.nodes.length;
  if (n < 3 || n > 10 || g.edges.length !== n) return null;
  const next = new Map(g.edges.map(e => [e.from, e]));
  if (next.size !== n || new Set(g.edges.map(e => e.to)).size !== n
      || g.edges.some(e => e.both || e.free || e.from === e.to))
    return null;
  const order = [0];
  while (order.length < n) { const to = next.get(order.at(-1)).to; if (to === 0) return null; order.push(to); }
  return { order, edges: order.map(i => next.get(i)) };
}

/** A cycle is a road that closes: stations on a ring, each saying its part outside or inside it. */
export function drawRound(S, at, edges, { tones, center = '', order = at.map((_, i) => i) } = {}) {
  const n = at.length, pictured = at.some(v => v.icon), R = pictured ? (n > 7 ? 22 : 26) : 17, span = n > 7 ? 104 : 124;
  for (const v of at) {
    v.lines = wrapText(v.label, span, 13.5, 3);
    v.sub = v.note ? wrapText(v.note, span + 24, 12, 4) : [];
  }
  const spoken = edges.map(e => (e?.label ? wrapText(e.label, 84, 12, 2) : [])), any = spoken.some(l => l.length),
    rx = clamp(n * 21 + 46, 104, 210) + (any ? 22 : 0), ry = clamp(n * 16 + 36, 84, 172) + (any ? 12 : 0);
  at.forEach((v, i) => {
    v.a = -Math.PI / 2 + i * 2 * Math.PI / n;
    v.x = rx * Math.cos(v.a);
    v.y = ry * Math.sin(v.a);
  });
  edges.forEach((e, i) => S.tag(`data-ve="${e.from}-${e.to}"`, () => {
    const a = at[i].a, b = a + 2 * Math.PI / n, m = (a + b) / 2, p = th => [rx * Math.cos(th), ry * Math.sin(th)],
      t = e.tone ? toneOf(e.tone) : null, [mx, my] = p(m), [qx, qy] = p(m + 0.02), u = Math.atan2(qy - my, qx - mx),
      turn = (x, y) => [mx + x * Math.cos(u) - y * Math.sin(u), my + x * Math.sin(u) + y * Math.cos(u)];
    S.path(
      `M${P(...p(a))}A${P(rx, ry)} 0 0 1 ${P(...p(b))}`,
      { s: t ? t.soft : C.rule, w: e.dash ? 3 : ROAD, d: e.dash ? '7 6' : 0, l: 'back' }, [-rx, -ry, rx, ry]
    );
    if (i < n - 1) passed(S, at[i], at[i + 1], q => S.path(`M${P(...p(a))}A${P(rx, ry)} 0 0 1 ${P(...p(b))}`, q));
    S.path(S.head(turn(-5, 0), turn(5.5, 0), 11), { f: t ? t.line : C.ink3 });
    spoken[i].forEach((l, k) => S.text(
      mx * (1 - 15 / rx) - Math.cos(m) * measureTextWidth(l, 12) / 2,
      my * (1 - 16 / ry) + (k - (spoken[i].length - 1) / 2) * 14, l, { z: 12, f: t ? t.text : C.ink2, h: 1 }
    ));
  }));
  at.forEach((v, i) => S.tag(`data-vn="${order[i]}"`, () => {
    station(S, v, i, false, R, tones?.(v, i) || TONES.neutral);
    const c = Math.cos(v.a), s = Math.sin(v.a), side = Math.abs(c) < 0.3 ? 'm' : c > 0 ? 'l' : 'r',
      high = v.lines.length * 17.5 + v.sub.length * 15.5, x = side === 'm' ? v.x : v.x + (c > 0 ? 1 : -1) * (R + 10);
    words(S, v, f => {
      let y = side === 'm' ? (s < 0 ? v.y - R - 8 - high : v.y + R + 8)
        : v.y - high / 2 + (Math.abs(s) > 0.8 ? s * 6 : 0);
      for (const l of v.lines) { S.text(x, y + 8.75, l, { z: 13.5, b: 600, a: side, ...wordsOf(v, f) }); y += 17.5; }
      for (const l of v.sub) { S.text(x, y + 7.5, l, { z: 12, a: side, f: f || C.ink2 }); y += 15.5; }
    });
  }));
  if (center) S.para(0, 0, center, (rx - R) * 1.3, { b: 700, z: 15, n: 3 });
}

/** One thing everything else hangs on: the node of a star, or -1. */
export function hubOf(g) {
  const n = g.nodes.length;
  if (n < 5 || n > 25 || g.edges.length !== n - 1) return -1;
  const deg = g.nodes.map((_, i) => g.edges.filter(e => e.from === i || e.to === i).length), hub = deg.indexOf(n - 1);
  return hub;
}
/** The centre in the middle, its companions in two columns beside it, what links them on the way. */
export function drawHub(S, g, hub, toneOfNode = v => nodeTone(v)) {
  const c = g.nodes[hub];
  // The centre is one big thing: it may show its drawing even when its companions have none.
  c.icon ||= pictogramOf(c.label);
  const rest = g.edges.map(e => ({
    e, v: g.nodes[e.from === hub ? e.to : e.from], i: e.from === hub ? e.to : e.from, out: e.from === hub
  })), pictured = rest.some(q => q.v.icon), into = rest.filter(q => !q.out), out = rest.filter(q => q.out),
    // What goes in stands at the left and what comes out at the right, unless one side would tower over the other.
    split = Math.min(into.length, out.length) > 0 && Math.abs(into.length - out.length) < 4, half = Math.ceil(
    rest.length / 2
  ), right = split ? out : rest.slice(0, half), left = split ? into : rest.slice(half), own = c.tone || c.group
    ? toneOfNode(c, hub)
    : c.icon ? TONES[hueOf(c.icon)]
    : TONES.info, said = Math.max(0, ...rest.map(q => measureTextWidth(q.e.label, 12)));
  c.size = nodeSize(c.label, c.note, { max: 132, z: 15, n: 4, min: 40 });
  const high = c.size.lines.length * 19 + c.size.sub.length * 15 + (c.icon ? 34 : 0),
    rc = clamp(Math.hypot(c.size.w - 24, high) / 2 + 9, 44, 82), gap = Math.max(56, Math.min(said, 120) + 34);
  rest.forEach((q, k) => {
    q.t = q.v.tone || q.v.missing || q.v.emphasis || q.v.group ? toneOfNode(q.v, q.i)
      : q.v.icon ? TONES[hueOf(q.v.icon)]
      : toneAt(k);
    q.size = nodeSize(q.v.label, q.v.note, { max: 170, icon: q.v.icon, min: pictured ? 96 : 60 });
  });
  for (const [side, col] of [[1, right], [-1, left]]) {
    const h = col.map(q => q.size.h + 14), all = sum(h) - 14, wide = Math.max(0, ...col.map(q => q.size.w));
    let y = -all / 2;
    col.forEach((q, k) => {
      const cy = y + q.size.h / 2, bend = all > 40 ? 1 - Math.abs(cy) / (all / 2) : 1,
        x = side * (rc + gap + bend * Math.min(26, col.length * 5));
      y += h[k];
      const cx = x + side * q.size.w / 2, a = Math.atan2(cy * 0.55, side * (rc + gap)),
        from = [rc * Math.cos(a), rc * Math.sin(a)], to = [x - side * 2, cy], mid = side * (rc + gap * 0.55);
      {
        S.tag(`data-ve="${q.e.from}-${q.e.to}"`, () => {
          const [p0, p3] = q.out ? [from, to] : [to, from];
          S.curve(p0, [mid, p0[1]], [mid, p3[1]], p3, {
            s: q.t.line, w: 2, e: q.e.free ? 0 : 8, d: q.e.dash ? '5 4' : 0, l: 'back'
          });
          if (q.e.label)
            S.para((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, q.e.label, gap - 20, { z: 12, f: C.ink2, h: 1, n: 2 });
        });
        S.tag(`data-vn="${q.i}"`, () => card(S, q.v, cx, cy, q.size, { t: q.t, f: C.sheet, marks: q.v, r: 11 }));
      }
    });
  }
  S.tag(`data-vn="${hub}"`, () => {
    S.circle(0, 0, rc, { f: own.line });
    let y = -high / 2;
    if (c.icon) { S.icon(c.icon, 0, y + 14, 30, own, { s: C.sheet, f: 'none' }); y += 34; }
    for (const l of c.size.lines) { S.text(0, y + 9.5, l, { z: 15, b: 700, f: C.sheet }); y += 19; }
    for (const l of c.size.sub) { S.text(0, y + 7.5, l, { z: 11.5, f: C.sheet, o: 0.85 }); y += 15; }
    if (c.until) S.on(c.step, c.until, () => S.circle(0, 0, rc + 6, { s: TONES.accent.line, w: 2.2, o: 0.75 }));
  });
}
