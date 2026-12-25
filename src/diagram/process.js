/** Process kinds: flowcharts of any size, conversations with branches and loops, long rows of cells. */
import { C, P, TONES, atMost, clamp, dress, isNum, isObj, legend, list, measureTextWidth, node, nodeSize, nodeTone, of, opt, pairs, range, str, sum, sure, toneAt, toneOf, tr, wrapText } from './core.js';
import { drawLayered, marksOf, readGraph, roles } from './graphs.js';
import { drawHub, drawRound, drawRoute, hubOf, roundOf } from './journey.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };

/* ------------------------------------------------------------ flowcharts */
const ENDS = /^(开始|结束|起点|终点|start|begin|end|stop|finish|done)$/i;
const MOST_NODES = 48, MOST_EDGES = 90;

/**
 * The path every node lies on, or null. Up to four more links may leave the road
 * (a retry, a shortcut) as long as nothing on it is a decision.
 */
function chainOf(g) {
  const n = g.nodes.length, next = new Map(), into = new Set(), extra = [];
  if (g.edges.length < n - 1 || g.edges.length > n + 3 || g.edges.some(e => e.both || e.free || e.from === e.to))
    return null;
  if (g.edges.length === n - 1) {
    for (const e of g.edges) {
      if (next.has(e.from) || into.has(e.to)) return null;
      next.set(e.from, e);
      into.add(e.to);
    }
  } else {
    if (n > 8 || n < 3 || g.nodes.some(v => v.shape === 'diamond')) return null;
    for (const e of g.edges)
      if (e.to === e.from + 1 && !next.has(e.from)) { next.set(e.from, e); into.add(e.to); } else extra.push(e);
    if (next.size !== n - 1) return null;
  }
  const order = [], first = g.nodes.findIndex((_, i) => !into.has(i));
  for (let i = first, e; i >= 0; i = e ? e.to : -1) { order.push(i); e = next.get(i); }
  return order.length === n ? { order, edges: order.slice(0, -1).map(i => next.get(i)), extra } : null;
}

/** The two answers to a question leave it in two colours. */
const answerTone = e => (e.tone ? toneOf(e.tone)
  : /^(是|对|真|成立|满足|正确|通过|有|yes|y|true|t|ok|pass)$/i.test(e.label) ? TONES.ok
  : /^(否|不|不是|错|假|不成立|不满足|错误|不通过|没有|无|no|n|false|f|fail)$/i.test(e.label) ? TONES.accent
  : null);

/** Register the steps the tutor wrote and return how many there are, or 0 for a still picture. */
function tellSteps(S, steps) {
  const all = Array.isArray(steps) && steps.length > 1 ? steps.slice(0, 12) : [];
  for (const q of all)
    S.step(
      str(isObj(q) ? opt(q, 'label', 'title', 'name') ?? q.say : q), isObj(q) ? str(opt(q, 'say', 'text', 'note')) : ''
    );
  return all.length;
}
/** The step a part appears in: the one it names, or its share of the steps in order. */
const stepAt = (own, i, n, steps) => (isNum(own) ? clamp(Math.round(own), 1, steps) : Math.floor(i * steps / n) + 1);

def('flowgraph flowchart flow process pipeline workflow procedure chain 流程图 流程 工作流 步骤图 关系链 因果链', (d, o, S) => {
  const s = of(d, o), g = readGraph(d, o), n = g.nodes.length;
  if (n < 2 || n > MOST_NODES || g.edges.length > MOST_EDGES) return false;
  if (!g.edges.length) g.edges = range(n - 1, i => ({ from: i, to: i + 1, label: '' }));
  const named = [...new Set(g.nodes.map(v => v.group).filter(Boolean))],
    toneOfNode = v => nodeTone(v, named.length > 1 && v.group ? toneAt(named.indexOf(v.group))
      : v.shape === 'diamond' ? TONES.warn
      : ENDS.test(v.label) || (v.role === 'in' && !v.icon) ? TONES.info
      : v.role === 'out' && !v.icon ? TONES.teal
      : TONES.neutral);
  g.nodes.forEach((v, i) => {
    if (!v.shape && ENDS.test(v.label)) v.shape = 'pill';
    // A question with two ways out is a decision, whoever wrote it.
    if (!v.shape && /[?？]$/.test(v.label) && g.edges.filter(e => e.from === i).length > 1) v.shape = 'diamond';
  });
  const round = roundOf(g), chain = round ? null : chainOf(g), hub = chain || round ? -1 : hubOf(g),
    told = tellSteps(S, s.steps);
  dress(g.nodes);
  if (told) {
    const line = chain || round, rank = line ? new Map(line.order.map((v, i) => [v, i])) : null;
    g.nodes.forEach((v, i) => { v.step = stepAt(v.at, rank ? rank.get(i) : i, n, told); });
    // The ring stays on a part until the next one has its turn.
    for (const v of g.nodes) v.until = Math.min(told + 1, ...g.nodes.map(u => u.step).filter(k => k > v.step)) - 1;
  }
  if (chain)
    drawRoute(S, g, chain, toneOfNode, /^(tb|td|down|vert|竖|纵)/i.test(str(opt(s, 'dir', 'direction'))));
  else if (round)
    drawRound(S, round.order.map(i => g.nodes[i]), round.edges, { tones: toneOfNode, order: round.order });
  else if (hub >= 0)
    drawHub(S, g, hub, toneOfNode);
  else {
    roles(g);
    drawLayered(S, g, {
      dir: /^(tb|td|bt|down|vert|竖)/i.test(str(opt(s, 'dir', 'direction'))) ? 'TB'
        : /^(lr|rl|right|hori|横)/i.test(str(opt(s, 'dir', 'direction'))) ? 'LR'
        : null,
      nodeTone: toneOfNode, edgeTone: answerTone, arcs: true
    });
  }
  if (named.length > 1) legend(S, (S.box[0] + S.box[2]) / 2, S.box[3] + 20, named.map((name, i) => [name, toneAt(i)]));
  return true;
});

/* --------------------------------------------------------- conversations */
const ARROW = /^([^:：]+?)\s*(<<-{1,2}>>|-{1,2}>>|-{1,2}>|-{1,2}\)|[→⇒]|=>|⇢)\s*([+-]?)\s*([^:：]+?)\s*(?:[:：]\s*(.*))?$/;
const LOST = /^([^:：]+?)\s*(-{1,2}x)\s*([+-]?)\s*([^:：]+?)\s*(?:[:：]\s*(.*))?$/;
const FRAME = /^(alt|opt|loop|par|critical|break|rect|如果|可选|循环|并行)(?=[\s:：]|$)[\s:：]*(.*)$/i;
const BRANCH = /^(else|and|option|否则)(?=[\s:：]|$)[\s:：]*(.*)$/i;
const plain = s => String(s ?? '').replace(/<br\s*\/?>/gi, ' ').replace(/^["“]|["”]$/g, '').trim();

/** Mermaid text, "A->B: hi" lines, [from, to, label] rows or {actors, messages} → parties and events in order. */
function readTalk(d, o) {
  const who = [], ids = new Map(), events = [], open = [];
  const party = (id, more = {}) => {
    const key = plain(isObj(id) ? id.id ?? str(id) : id);
    if (!key) return -1;
    if (!ids.has(key)) {
      ids.set(key, who.length);
      who.push({ label: isObj(id) ? str(id) || key : key, note: isObj(id) ? str(opt(id, 'sub', 'note', 'role')) : '' });
    }
    Object.assign(who[ids.get(key)], more);
    return ids.get(key);
  };
  const src = isObj(d) ? { ...o, ...d } : o, given = opt(src, 'actors', 'participants', 'roles', 'parties');
  for (const a of list(given ?? [])) party(a);
  const ref = k => (isNum(k) && given && who[k] ? k : party(k));
  const say = (a, b, label, q = {}) => {
    const from = ref(a), to = ref(b);
    if (from >= 0 && to >= 0)
      events.push({ is: 'msg', a: from, b: to, label: plain(isObj(label) ? str(label) : label), ...q });
  };
  const line = raw => {
    const text = String(raw).trim().replace(/;$/, '');
    if (!text
        || /^(%%|autonumber|title\b|acctitle|accdescr|links?\b|properties|destroy\b|sequenceDiagram)/i.test(text))
      return;
    let m = /^(?:create\s+)?(?:participant|actor|参与者|角色)\s+(.+?)(?:\s+as\s+(.+))?$/i.exec(text);
    if (m) { party(m[1], m[2] ? { label: plain(m[2]) } : {}); return; }
    if ((m = /^note\s+(left of|right of|over)\s+([^:：]+)[:：]\s*(.+)$/i.exec(text))) {
      events.push({
        is: 'note', side: m[1].toLowerCase(), at: m[2].split(/[,，]/).map(v => party(v)).filter(v => v >= 0),
        text: plain(m[3])
      });
      return;
    }
    if (/^box\b/i.test(text)) { open.push('box'); return; }
    if ((m = FRAME.exec(text))) {
      open.push('frame');
      events.push({ is: 'open', kind: m[1].toLowerCase(), text: plain(m[2]) });
      return;
    }
    if ((m = BRANCH.exec(text)) && open.at(-1) === 'frame') {
      events.push({ is: 'else', kind: m[1].toLowerCase(), text: plain(m[2]) });
      return;
    }
    if (/^(end|结束)$/i.test(text) && open.length) { if (open.pop() === 'frame') events.push({ is: 'close' }); return; }
    if ((m = /^(de)?activate\s+(.+)$/i.exec(text))) { events.push({ is: 'act', at: party(m[2]), on: !m[1] }); return; }
    if ((m = /^(?:={2,}|\.{3})\s*(.*?)\s*(?:={2,}|\.{3})?$/.exec(text))) {
      events.push({ is: 'gap', text: plain(m[1]) });
      return;
    }
    if (!(m = ARROW.exec(text) || LOST.exec(text))) return;
    say(m[1], m[4], m[5], { dash: /^(<<)?--|⇢/.test(m[2]), lost: /x$/i.test(m[2]), both: /^<</.test(m[2]) });
    if (m[3] === '+') events.push({ is: 'act', at: events.at(-1).b, on: true });
    if (m[3] === '-') events.push({ is: 'act', at: events.at(-1).a, on: false });
  };
  let rows = isObj(d) ? opt(d, 'messages', 'events', 'calls', 'steps', 'lines') : d;
  if (typeof rows === 'string') rows = rows.split(/\r?\n|;(?!\w+;)/);
  for (const e of rows || []) {
    if (typeof e === 'string')
      line(e);
    else if (Array.isArray(e))
      e.length < 2 ? line(e[0]) : say(e[0], e[1], e[2], { note: str(e[3]) });
    else if (isObj(e)) {
      const a = opt(e, 'from', 'source'), b = opt(e, 'to', 'target');
      if (a !== undefined && b !== undefined)
        say(a, b, opt(e, 'label', 'text', 'message', 'action') ?? '', {
          dash: Boolean(opt(e, 'dashed', 'dash', 'reply')), tone: opt(e, 'tone'), note: str(opt(e, 'note', 'detail')),
          step: opt(e, 'step')
        });
    }
  }
  while (open.length) if (open.pop() === 'frame') events.push({ is: 'close' });
  return { who, events };
}

const FRAME_NAMES = {
  alt: ['二选一', 'either'], 如果: ['二选一', 'either'], opt: ['可选', 'optional'], 可选: ['可选', 'optional'], loop: ['循环', 'loop'],
  循环: ['循环', 'loop'], par: ['同时', 'together'], 并行: ['同时', 'together'], critical: ['必须完成', 'must finish'],
  break: ['中断', 'break'], rect: ['一段', 'part'], else: ['否则', 'or else'], 否则: ['否则', 'or else'], and: ['同时', 'and'],
  option: ['或者', 'or']
};
const frameName = kind => tr(...(FRAME_NAMES[kind] || [kind, kind]));

/** Years in "1969", "1969年7月" or "前221年"; other times have no distance to show. */
const yearOf = s => {
  const m = /^(公元前|前|公元)?\s*(\d{1,4})\s*(年|$|[-./]\d)/.exec(s);
  return m && (m[1] || m[2].length > 2) ? (/前/.test(m[1] || '') ? -1 : 1) * Number(m[2]) : null;
};
def('timeline moments milestones storyline 时间线 时间轴 大事记 发展历程 发展史 里程碑', (d, o, S) => {
  const s = of(d, o), src = isObj(d) ? opt(d, 'events', 'items', 'data') ?? d : d,
    rows = (Array.isArray(src) ? src : pairs(src)).map(q => {
      if (isObj(q))
        return {
          when: str(opt(q, 'time', 'when', 'date', 'year', 'at', '时间') ?? '', 40),
          label: str(opt(q, 'label', 'event', 'title', 'name', 'what', '事件') ?? '', 160),
          note: str(opt(q, 'note', 'detail', 'text', 'desc', 'say', '说明') ?? '', 300), ...marksOf(q)
        };
      const p = Array.isArray(q) ? q : String(q).split(/\s*[:：]\s*(.+)/s);
      return p.length > 1 && p[1]
        ? {
            when: str(p[0], 40), label: str(p[1], 160),
            note: list(p.slice(2)).map(v => str(v, 200)).filter(Boolean).join(tr('；', '; '))
          }
        : { when: '', label: str(p[0], 160), note: '' };
    })
      .filter(sure(q => q.label))
      .filter(atMost(24)),
    n = rows.length;
  if (n < 2) return false;
  dress(rows);
  const told = tellSteps(S, s.steps), years = rows.map(q => yearOf(q.when));
  if (told) {
    rows.forEach((v, i) => { v.step = stepAt(undefined, i, n, told); });
    for (const v of rows) v.until = Math.min(told + 1, ...rows.map(u => u.step).filter(k => k > v.step)) - 1;
  }
  // How long it took from one event to the next is worth seeing when the gaps differ.
  const gaps = years.slice(1).map((y, i) => (isNum(y) && isNum(years[i])
      ? y - years[i] - (years[i] < 0 && y > 0 ? 1 : 0)
      : 0)),
    apart = gaps.every(g => g > 0) && n > 2 && Math.max(...gaps) >= 2 * Math.min(...gaps);
  drawRoute(
    S, { nodes: rows, edges: [] },
    {
      order: range(n),
      edges: range(n - 1, i => ({ from: i, to: i + 1, label: apart ? tr(`${gaps[i]} 年`, `${gaps[i]} yr`) : '' }))
    },
    v => nodeTone(v), /^(tb|td|down|vert|竖|纵)/i.test(str(opt(s, 'dir', 'direction')))
  );
  return true;
});
/** Exchanges everybody teaches the same way: the name alone is enough. */
const TALKS = [
  [
    /挥手|close|teardown/i, '四次挥手', 'TCP close',
    () => {
      const [c, s] = [tr('客户端', 'Client'), tr('服务器', 'Server')];
      return [
        [c, s, 'FIN', tr('我说完了', 'I have finished')], [s, c, 'ACK', tr('知道了，我可能还有话', 'noted, I may have more')],
        [s, c, 'FIN', tr('我也说完了', 'I have finished too')], [c, s, 'ACK', tr('好，稍等一会儿再关', 'fine, closing after a wait')]
      ];
    }
  ],
  [
    /dns|域名/i, 'DNS 查询', 'DNS lookup',
    () => {
      const [b, l, r, t, a] = [
          tr('浏览器', 'Browser'), tr('本地 DNS', 'Resolver'), tr('根服务器', 'Root'), tr('.com 服务器', '.com server'),
          tr('权威服务器', 'Authority')
        ],
        q = 'example.com?';
      return [
        [b, l, q], [l, r, q], [r, l, tr('去问 .com', 'ask .com')], [l, t, q], [t, l, tr('去问权威服务器', 'ask its authority')],
        [l, a, q], [a, l, '203.0.113.7'], [l, b, '203.0.113.7', tr('记下来，下次直接答', 'kept for next time')]
      ];
    }
  ],
  [
    /tls|ssl|https/i, 'TLS 握手', 'TLS handshake',
    () => {
      const [c, s] = [tr('客户端', 'Client'), tr('服务器', 'Server')];
      return [
        [c, s, 'ClientHello', tr('我会这些加密方式，附上我的密钥份额', 'the ciphers I know, plus my key share')],
        [
          s, c, tr('ServerHello + 证书', 'ServerHello + certificate'),
          tr('选定一种，并证明我是谁', 'one chosen, and proof of who I am')
        ],
        [c, s, 'Finished', tr('证书没问题，两边算出同一把密钥', 'certificate checked, both derive one key')],
        [c, s, tr('加密的请求', 'encrypted request')], [s, c, tr('加密的回应', 'encrypted reply')]
      ];
    }
  ],
  [
    /handshake|tcp|三次握手/i, '三次握手', 'TCP handshake',
    () => {
      const [c, s] = [tr('客户端', 'Client'), tr('服务器', 'Server')];
      return [
        [c, s, 'SYN seq=x', tr('我想连接', 'I want to connect')],
        [s, c, 'SYN+ACK seq=y ack=x+1', tr('收到，你也确认一下', 'got it, please confirm')],
        [c, s, 'ACK ack=y+1', tr('收到，可以开始', 'got it, we can start')]
      ];
    }
  ]
];
def(
  'msc sequence sequencediagram messages interaction handshake protocol conversation tcp tcphandshake threewayhandshake tcpclose dns dnslookup tls tlshandshake https 时序图 交互图 顺序图 消息序列图 三次握手 四次挥手 域名解析 DNS解析 TLS握手',
  (d, o, S, key) => {
    const known = typeof d !== 'object' && TALKS.find(t => t[0].test(key));
    if (known) { d = known[3](); S.called = tr(known[1], known[2]); }
    const { who, events } = readTalk(d, o), talk = events.filter(e => e.is === 'msg');
    if (who.length < 2 || who.length > 10 || !talk.length || talk.length > 60 || events.length > 120) return false;
    // Every party has its own colour, and what it says keeps that colour, so the eye follows who is speaking.
    const pictured = dress(who, { share: 0.5 }), tones = who.map((a, i) => (a.tone ? toneOf(a.tone) : toneAt(i))),
      heads = who.map(a => nodeSize(a.label, a.note, { max: 132, min: 72 })),
      gaps = range(who.length - 1, i => (heads[i].w + heads[i + 1].w) / 2 + 18);
    // Every label gets the room it needs between its two lines.
    const ask = (lo, hi, need) => {
      const have = sum(gaps.slice(lo, hi));
      if (have < need) for (let i = lo; i < hi; i++) gaps[i] += (need - have) / (hi - lo);
    };
    const edge = [heads[0].w / 2, heads.at(-1).w / 2];
    const beside = (i, need, right) => {
      if (right ? i === who.length - 1 : i === 0) edge[right ? 1 : 0] = Math.max(edge[right ? 1 : 0], need);
      else ask(right ? i : i - 1, right ? i + 1 : i, need + 8);
    };
    const width = lines => Math.max(0, ...lines.map(l => measureTextWidth(l, 12)));
    for (const e of [...events].sort((a, b) => Math.abs((a.a ?? 0) - (a.b ?? 0)) - Math.abs((b.a ?? 0) - (b.b ?? 0)))) {
      if (e.is === 'msg' && e.a === e.b) {
        e.lines = wrapText(e.label, 150, 12, 3);
        beside(e.a, 40 + width(e.lines), true);
      } else if (e.is === 'msg')
        ask(Math.min(e.a, e.b), Math.max(e.a, e.b), Math.min(measureTextWidth(e.label, 12), 210) + 34);
      if (e.is === 'note') {
        e.lines = wrapText(e.text, 170, 12, 4);
        e.w = width(e.lines) + 18;
        if (/left/.test(e.side)) beside(e.at[0], e.w + 14, false);
        else if (/right/.test(e.side)) beside(e.at[0], e.w + 14, true);
        else if (e.at.length < 2) { beside(e.at[0], e.w / 2 + 4, false); beside(e.at[0], e.w / 2 + 4, true); }
        else ask(Math.min(...e.at), Math.max(...e.at), e.w - 30);
      }
    }
    // Remarks on messages stand in a column of their own at the right, level with what they explain.
    const X = range(who.length, i => sum(gaps.slice(0, i))), noteX = X.at(-1) + edge[1] + 20,
      headH = pictured ? 52 + Math.max(...heads.map(h => h.lines.length * 17.5 + h.sub.length * 15))
        : Math.max(...heads.map(h => h.h)),
      bars = who.map(() => []), frames = [], stack = [];
    const touch = (...at) => { for (const f of stack) { f.lo = Math.min(f.lo, ...at); f.hi = Math.max(f.hi, ...at); } };
    let y = headH + 14, count = 0;
    // The tutor's steps reveal the conversation as it goes on; a frame opens with its first message.
    const told = tellSteps(S, of(d, o).steps);
    talk.forEach((e, i) => { e.at = told ? stepAt(e.step, i, talk.length, told) : 0; });
    if (told) {
      let next = told;
      for (const e of [...events].reverse())
        if (e.is === 'msg') next = e.at; else if (/open|else|act|gap/.test(e.is)) e.when = next;
      next = 1;
      for (const e of events) if (e.is === 'msg') next = e.at; else if (/note|close/.test(e.is)) e.when = next;
    }
    const paint = [];
    for (const e of events) {
      const from = paint.length;
      if (e.is === 'msg') {
        const t = e.tone ? toneOf(e.tone) : e.lost ? TONES.danger : null,
          line = (t || tones[e.a]).line, order = ++count;
        touch(e.a, e.b);
        if (e.a === e.b) {
          const h = Math.max(24, e.lines.length * 15), top = y + 8;
          paint.push(() => {
            S.path(
              `M${P(X[e.a], top)}h20q7 0 7 7v${P(h - 14)}q0 7 -7 7h-14`, { s: line, w: 1.6, d: e.dash ? '5 4' : 0 },
              [X[e.a], top, X[e.a] + 28, top + h]
            );
            S.path(S.head([X[e.a] + 14, top + h], [X[e.a] + 1, top + h], 8), { f: line });
            e.lines.forEach((l, k) => S.text(
              X[e.a] + 35, top + h / 2 + (k - (e.lines.length - 1) / 2) * 15, l,
              { a: 'l', z: 12, h: 1, f: t ? t.text : C.ink }
            ));
          });
          e.y = top + h / 2;
          e.top = top;
          y = top + h + 10;
        } else {
          const span = Math.abs(X[e.b] - X[e.a]), lines = e.label ? wrapText(e.label, span - 18, 12, 3) : [],
            way = Math.sign(X[e.b] - X[e.a]);
          y += 10 + lines.length * 15;
          const at = y, end = e.lost ? X[e.b] - way * 14 : X[e.b] - way;
          paint.push(() => {
            S.line([[X[e.a], at], [end, at]], {
              s: line, w: 1.6, d: e.dash ? '5 4' : 0, e: e.lost ? 0 : 9, E: e.both ? 9 : 0
            });
            if (e.lost) S.path(`M${P(end - 5, at - 5)}l10 10M${P(end + 5, at - 5)}l-10 10`, { s: line, w: 2 });
            lines.forEach((l, k) => S.text(
              (X[e.a] + X[e.b]) / 2, at - 9 - (lines.length - 1 - k) * 15, l, { z: 12, h: 1, f: t ? t.text : C.ink }
            ));
          });
          e.y = at;
          y += 10;
        }
        if (talk.length > 1) paint.push(() => {
          const by = e.a === e.b ? e.top : e.y;
          S.circle(X[e.a], by, 9, { f: line });
          S.text(X[e.a], by, String(order), { z: 11, b: 700, f: C.sheet });
        });
        if (e.note) {
          const lines = wrapText(e.note, 210, 12, 5), h = lines.length * 15.5, top = e.y - h / 2;
          paint.push(() => {
            S.path(
              `M${P(Math.max(X[e.a], X[e.b]) + (e.a === e.b ? 40 + width(e.lines) : 10), e.y)}H${P(noteX - 8)}`,
              { s: C.rule, w: 1.2, d: '2 4', l: 'back' }
            );
            lines.forEach((l, k) => S.text(noteX, top + 7.75 + k * 15.5, l, { z: 12, a: 'l', f: C.ink2 }));
          });
          y = Math.max(y, top + h);
        }
      } else if (e.is === 'note') {
        const h = e.lines.length * 15 + 12, a = Math.min(...e.at), b = Math.max(...e.at), top = y + 4,
          w = e.at.length > 1 ? Math.max(e.w, X[b] - X[a] + 30) : e.w,
          x = /left/.test(e.side) ? X[a] - 10 - w : /right/.test(e.side) ? X[a] + 10 : (X[a] + X[b]) / 2 - w / 2;
        touch(a, b);
        paint.push(() => {
          S.rect(x, top, w, h, { f: TONES.warn.soft, s: TONES.warn.line, w: 1.1, r: 5 });
          e.lines.forEach((l, k) => S.text(x + w / 2, top + 13.5 + k * 15, l, { z: 12, f: TONES.warn.text }));
        });
        y = top + h + 6;
      } else if (e.is === 'open') {
        const f = { lo: 99, hi: -1, top: y + 8, depth: stack.length, head: e, cuts: [] };
        stack.push(f);
        frames.push(f);
        y += 32;
      } else if (e.is === 'else' && stack.length) {
        stack.at(-1).cuts.push({ y: y + 6, head: e });
        y += 28;
      } else if (e.is === 'close' && stack.length) {
        const f = stack.pop();
        f.end = y + 4;
        y += 12;
        if (f.hi >= 0) touch(f.lo, f.hi);
      } else if (e.is === 'act' && e.at >= 0) {
        const b = bars[e.at],
          last = b.findLast?.(v => v.end === undefined) ?? [...b].reverse().find(v => v.end === undefined);
        if (e.on)
          b.push({ from: y - 10, deep: b.filter(v => v.end === undefined).length, when: e.when || 0 });
        else if (last) last.end = y - 8;
      } else if (e.is === 'gap') {
        const at = y + 12;
        paint.push(() => {
          S.path(`M${P(-edge[0], at)}H${P(X.at(-1) + edge[1])}`, { s: C.rule2, w: 1.2, d: '2 4' });
          if (e.text) S.text((X[0] + X.at(-1)) / 2, at, e.text, { z: 12, b: 600, h: 1, f: C.ink2 });
        });
        y += 26;
      }
      const when = e.is === 'msg' ? e.at : e.when;
      if (when > 1)
        for (let i = from; i < paint.length; i++) { const draw = paint[i]; paint[i] = () => S.on(when, draw); }
    }
    const foot = y + 10, again = foot > 560;
    X.forEach((x, i) => S.path(`M${P(x, headH + 3)}V${P(foot)}`, {
      s: tones[i].line, w: 1.4, d: '4 4', o: 0.45, l: 'back'
    }));
    bars.forEach((b, i) => b.forEach(v => S.on(v.when, () => S.rect(
      X[i] - 4 + v.deep * 4, v.from, 8, Math.max(12, (v.end ?? foot - 6) - v.from),
      { f: tones[i].soft, s: tones[i].line, w: 1.1, r: 2 }
    ))));
    for (const f of frames.filter(v => v.hi >= 0)) {
      const inset = 8 * f.depth, words = e => `${frameName(e.kind)}${e.text ? `${tr('：', ': ')}${e.text}` : ''}`,
        need = Math.max(...[f.head, ...f.cuts.map(c => c.head)].map(e => measureTextWidth(words(e), 12) * 1.05)) + 26,
        x1 = X[f.lo] - (f.lo ? 26 : Math.max(26, edge[0] - 2)) + inset,
        x2 = Math.max(x1 + need, X[f.hi] + (f.hi < who.length - 1 ? 26 : Math.max(26, edge[1] - 2)) - inset),
        t = toneAt(1 + f.depth);
      S.on(f.head.when || 0, () => {
        S.rect(x1, f.top, x2 - x1, f.end - f.top, { s: t.line, w: 1.2, r: 6 });
        S.text(x1 + 10, f.top + 13, words(f.head), { a: 'l', z: 12, b: 600, h: 1, f: t.text });
      });
      for (const c of f.cuts) S.on(c.head.when || 0, () => {
        S.path(`M${P(x1, c.y)}H${P(x2)}`, { s: t.line, w: 1.1, d: '5 4' });
        S.text(x1 + 10, c.y + 13, words(c.head), { a: 'l', z: 12, b: 600, h: 1, f: t.text });
      });
    }
    paint.forEach(fn => fn());
    who.forEach((a, i) => {
      const t = tones[i], h = heads[i];
      if (pictured) {
        S.circle(X[i], 22, 22, { f: t.soft, s: t.line, w: 2 });
        if (a.icon) S.icon(a.icon, X[i], 22, 27, t, { f: C.sheet });
        else S.text(X[i], 22, [...a.label][0], { z: 17, b: 700, f: t.text });
        let ly = 58;
        for (const l of h.lines) { S.text(X[i], ly, l, { b: 700, z: 13, f: t.text, h: 1 }); ly += 17.5; }
        for (const l of h.sub) { S.text(X[i], ly - 1, l, { z: 11.5, f: C.ink2, h: 1 }); ly += 15; }
      } else node(S, X[i], headH / 2, { ...h, h: headH }, { t });
      if (again) node(S, X[i], foot + h.h / 2, h, { t });
    });
    return true;
  }
);

/* ----------------------------------------------------------- long arrays */
def('cells array slots 数组 格子 内存格', (d, o, S) => {
  const s = of(d, o), src = isObj(d) ? opt(d, 'items', 'cells', 'values', 'data', 'array') : d,
    items = (typeof src === 'string' ? (/[\s,，]/.test(src.trim()) ? src.trim().split(/[\s,，]+/) : [...src])
      : list(src)).map(v => (isObj(v) ? str(v) : String(v ?? '')));
  if (items.length < 2 || items.length > 160
      || ['cuts', 'ranges', 'pointers', 'links', 'slice'].some(k => opt(s, k) !== undefined))
    return false;
  const w = clamp(Math.max(...items.map(v => measureTextWidth(v, 13))) + 14, 34, 120), h = 32,
    per = items.length * w <= 640 ? items.length : [16, 10, 8, 5].find(k => k * w <= 660) || 4,
    base = isNum(opt(s, 'base', 'from')) ? opt(s, 'base', 'from') : 0;
  range(per, c => S.text((c + 0.5) * w, -11, String(c + (items.length <= per ? base : 0)), { z: 11.5, f: C.ink3 }));
  range(Math.ceil(items.length / per), r => {
    const row = items.slice(r * per, (r + 1) * per), y = r * (h + 8);
    if (items.length > per) S.text(-10, y + h / 2, `${base + r * per}+`, { a: 'r', z: 11.5, f: C.ink3 });
    S.path(
      `${row.map((_, c) => `M${P(c * w, y)}h${P(w)}v${h}h${P(-w)}Z`).join('')}`, { f: C.sheet, s: C.rule2, w: 1.3 },
      [0, y, row.length * w, y + h]
    );
    row.forEach((v, c) => S.text((c + 0.5) * w, y + h / 2, wrapText(v, w - 6, 13, 1)[0] || '', { b: 600, f: C.head }));
  });
  return true;
});
