/** How memory, programs, models and tests behave: simulated or computed from what the tutor gives. */
import { C, P, TONES, atMost, clamp, facts, fmt, isNum, isObj, list, measureTextWidth, num, nums, of, opt, range, str, sum, sure, ticks, toneAt, tr } from './core.js';
import { Phi, phi } from './math.js';
import { drawArea, drawCurve, frame } from './plane.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const T = TONES;

/* ---------------------------------------------------------- forgetting */
/** What Ebbinghaus still saved when relearning, in % (1885). */
const KEPT = [
  [0, 100, '刚学完', 'just learnt'], [1, 58, '20 分钟', '20 min'], [2, 44, '1 小时', '1 hour'], [3, 36, '9 小时', '9 hours'],
  [4, 33, '1 天', '1 day'], [5, 28, '2 天', '2 days'], [6, 25, '6 天', '6 days'], [7, 21, '31 天', '31 days']
];
def(
  'forgetting forgettingcurve ebbinghaus spacedrepetition spacedreview 遗忘曲线 艾宾浩斯 艾宾浩斯遗忘曲线 间隔重复 间隔复习 复习计划',
  (d, o, S) => {
    const s = of(d, o),
      days = nums(
        Array.isArray(d) ? d
          : typeof d === 'string' ? d.split(/[,，、\s]+/)
          : opt(s, 'reviews', 'days', 'review', '复习') ?? []
      )
        .filter(v => v > 0)
        .filter(atMost(9))
        .sort((p, q) => p - q);
    if (!days.length) {
      const fr = frame(S, {
        x: [0, 7], y: [0, 100], w: 430, h: 220, box: 1, xt: KEPT.map(k => [k[0], tr(k[2], k[3])]),
        yl: tr('还记得 %', 'kept %')
      });
      const pts = KEPT.map(k => [fr.X(k[0]), fr.Y(k[1])]);
      S.path(`M0 ${fr.h}L${pts.map(p => P(...p)).join('L')}V${fr.h}Z`, { f: T.accent.line, o: 0.13, l: 'back' });
      S.line(pts, { s: T.accent.line, w: 2.6 });
      pts.forEach((p, i) => {
        S.dot(...p, { f: T.accent.line });
        S.label(...p, `${KEPT[i][1]}`, { b: 700, f: T.accent.text, p: 'ne' });
      });
      S.text(fr.X(1.6), fr.Y(82), tr('第一个小时掉得最快', 'most is lost in the first hour'), {
        a: 'l', b: 700, f: C.head, h: 1
      });
      facts(
        S,
        [[
          tr('数据', 'Data'),
          tr('艾宾浩斯 1885 年用无意义音节测得，重学时节省的百分比', 'Ebbinghaus 1885, nonsense syllables, effort saved on relearning')
        ]],
        { max: 440 }
      );
      return true;
    }
    // After every review the memory fades more slowly; the shape is a model, not a measurement.
    const last = Math.max(days.at(-1) * 1.25, days.at(-1) + 1),
      fr = frame(S, {
        x: [0, last], y: [0, 100], w: 430, h: 210, box: 1, xt: [[0, tr('学', 'learn')], ...days.map(v => [v, fmt(v)])],
        xl: tr('天', 'days'), yl: tr('还记得 %', 'kept %')
      });
    const left = (t, k) => 100 * Math.exp(-((t / k) ** 0.75));
    let k = 1.1, from = 0;
    drawCurve(S, fr, t => left(t, 1.1), { s: C.ink3, w: 1.8, d: '6 5' });
    S.text(fr.X(last) - 4, fr.Y(left(last, 1.1)) - 12, tr('不复习', 'no review'), { a: 'r', z: 12.5, f: C.ink2, h: 1 });
    days.concat(last).forEach((v, i) => {
      const start = from, power = k;
      drawCurve(S, fr, t => left(t - start, power), { s: T.accent.line, w: 2.6, from: start, to: v });
      if (i === days.length) return;
      const y = fr.Y(left(v - start, power));
      S.line([[fr.X(v), y - 4], [fr.X(v), fr.Y(100) + 7]], { s: T.teal.line, w: 2, e: 8 });
      k *= 2.35;
      from = v;
    });
    // Paint the counters after all curves so the next segment cannot cross a digit.
    days.forEach((v, i) => {
      S.circle(fr.X(v), fr.Y(100), 9, { f: T.teal.line });
      S.text(fr.X(v), fr.Y(100), String(i + 1), { z: 12, b: 700, f: C.sheet });
    });
    S.text(fr.w, -22, tr('圆圈里是第几次复习', 'circles count the reviews'), { a: 'r', z: 12.5, b: 600, f: T.teal.text });
    facts(
      S,
      [
        [tr('复习', 'Reviews'), tr(`第 ${days.map(v => fmt(v)).join('、')} 天`, `days ${days.map(v => fmt(v)).join(', ')}`)],
        [
          tr('看点', 'Notice'),
          tr('每复习一次，曲线更平，下次可以隔得更久', 'after each review the curve is flatter, so the next gap can be longer')
        ],
        [tr('说明', 'Note'), tr('曲线是示意，不是测量值', 'the curves are a sketch, not measurements')]
      ],
      { max: 440 }
    );
    return true;
  }
);

/* ---------------------------------------------------------- event loop */
/** One line of code → what it does when: at once, after this turn (micro) or in a later turn (macro). */
function taskOf(line) {
  const s = str(line, 90).trim().replace(/;$/, ''),
    said = /console\.\w+\(\s*(['"`]?)(.*?)\1\s*\)/.exec(s)
      || /^(?:log|print|sync|同步)\s*[:：(]?\s*(['"`]?)(.*?)\1\)?$/i.exec(s),
    text = said ? said[2] : '';
  if (/^(?:setTimeout|setInterval|setImmediate|timeout|macro|宏)/i.test(s))
    return {
      kind: 'macro', code: s,
      out: text || (/(?:timeout|macro|宏)\w*\s*[:：(]?\s*['"`]?([^'"`)]+)/i.exec(s)?.[1] ?? 'timeout')
    };
  if (/\.then\(|^(?:queueMicrotask|process\.nextTick|await|promise|micro|微)/i.test(s))
    return {
      kind: 'micro', code: s,
      out: text || (/(?:promise|micro|微)\w*\s*[:：(]?\s*['"`]?([^'"`)]+)/i.exec(s)?.[1] ?? 'then')
    };
  return { kind: 'now', code: s, out: said ? text : '' };
}
def('eventloop javascripteventloop microtask macrotask jseventloop 事件循环 微任务 宏任务 任务队列', (d, o, S) => {
  const src = Array.isArray(d) ? d
      : isObj(d) ? opt(d, 'code', 'lines', 'tasks', 'script')
      : typeof d === 'string' && d !== 'true' ? d.split(/\n|;\s*/)
      : [
          "console.log('1')", "setTimeout(() => console.log('2'), 0)", "Promise.resolve().then(() => console.log('3'))",
          "console.log('4')"
        ],
    tasks = (typeof src === 'string' ? src.split(/\n|;\s*/) : src || []).map(q => str(q, 90))
      .filter(Boolean)
      .map(taskOf)
      .filter(atMost(8));
  if (tasks.length < 2) return false;
  const steps = [], micro = [], macro = [], out = [],
    snap = (now, label, say, line = -1) => steps.push({
      now, micro: [...micro], macro: [...macro], out: [...out], label, say, line
    });
  tasks.forEach((t, i) => {
    if (t.kind === 'now') {
      if (t.out) out.push(t.out);
      snap(t.code, tr('立即执行', 'Runs now'), t.out ? tr(`打印 ${t.out}`, `prints ${t.out}`) : t.code, i);
      return;
    }
    (t.kind === 'micro' ? micro : macro).push(t.out);
    snap(
      t.code,
      t.kind === 'micro' ? tr('回调进微任务队列', 'Callback queued as a microtask')
        : tr('回调进宏任务队列', 'Callback queued as a macrotask'),
      tr('先登记，不执行', 'noted, not run yet'), i
    );
  });
  while (micro.length) {
    const v = micro.shift();
    out.push(v);
    snap(
      tr(`微任务 ${v}`, `microtask ${v}`), tr('同步代码跑完，先清空微任务', 'The script is done: microtasks first'),
      tr(`打印 ${v}`, `prints ${v}`)
    );
  }
  while (macro.length) {
    const v = macro.shift();
    out.push(v);
    snap(
      tr(`宏任务 ${v}`, `macrotask ${v}`), tr('微任务空了，才取一个宏任务', 'No microtasks left: take one macrotask'),
      tr(`打印 ${v}`, `prints ${v}`)
    );
  }
  if (steps.length > 12) return false;
  const W = Math.max(210, ...tasks.map(t => t.code.length * 7.7 + 30)), x = W + 34, B = 236, H = 54,
    y = i => i * (H + 24) + 14;
  S.text(0, -8, tr('代码', 'Code'), { a: 'l', b: 700, z: 13, f: C.ink2 });
  S.rect(0, 6, W, tasks.length * 28 + 14, { f: C.paper, s: C.rule2, w: 1.2, r: 8 });
  steps.forEach((q, i) => S.step(q.label, q.say));
  const areas = [
    [tr('调用栈（正在执行）', 'Call stack (running)'), T.accent], [tr('微任务队列', 'Microtask queue'), T.teal],
    [tr('宏任务队列', 'Macrotask queue'), T.warn], [tr('输出', 'Output'), T.info]
  ];
  areas.forEach(([name, t], i) => {
    S.text(x, y(i) - 11, name, { a: 'l', b: 700, z: 13, f: t.text });
    S.rect(x, y(i), B, H - 14, { f: t.soft, s: t.line, w: 1.7, r: 8 });
  });
  tasks.forEach((t, i) => S.text(14, 27 + i * 28, t.code, { a: 'l', m: 1, z: 12.5, f: C.ink }));
  // Equal neighbours share one drawing.
  const lane = (at, draw) => {
    let from = 0;
    steps.forEach((q, i) => {
      if (i + 1 < steps.length && at(steps[i + 1]) === at(q)) return;
      S.on(from + 1, i + 1, () => draw(steps[from]));
      from = i + 1;
    });
  };
  lane(q => q.line, q => {
    if (q.line >= 0) {
      S.rect(4, 13 + q.line * 28, W - 8, 27, { f: T.accent.line, o: 0.16, r: 5 });
      S.rect(4, 13 + q.line * 28, 4, 27, { f: T.accent.line, r: 2 });
    }
  });
  lane(q => q.now, q => {
    const code = q.now.length > 31 ? `${q.now.slice(0, 30)}…` : q.now;
    S.text(x + B / 2, y(0) + 20, code, {
      m: 1, z: Math.min(12.5, (B - 16) / (code.length * 0.62)), b: 600, f: T.accent.text
    });
  });
  const row = (key, i, t) => lane(q => q[key].join('|'), q => q[key].forEach((v, k) => {
    const w = Math.max(28, measureTextWidth(v, 13) + 16),
      at = x + 8 + sum(q[key].slice(0, k).map(p => Math.max(28, measureTextWidth(p, 13) + 16) + 6));
    S.rect(at, y(i) + 7, w, 26, { f: C.sheet, s: t.line, w: 1.6, r: 6 });
    S.text(at + w / 2, y(i) + 20, v, { z: 13, b: 700, f: t.text });
  }));
  row('micro', 1, T.teal);
  row('macro', 2, T.warn);
  row('out', 3, T.info);
  S.called = tr(`输出 ${out.join(' ')}`, `prints ${out.join(' ')}`);
  facts(
    S,
    [
      [tr('输出顺序', 'Output order'), out.join(' → ')],
      [
        tr('规则', 'Rule'),
        tr('同步代码 → 全部微任务 → 一个宏任务 → 再查微任务', 'script → all microtasks → one macrotask → microtasks again')
      ]
    ],
    { max: x + B }
  );
  return true;
});

/* -------------------------------------------------------------- B-tree */
def('btree bplustree b+tree multiwaytree btreeindex B树 B+树 B-树 多路平衡树 数据库索引', (d, o, S, key) => {
  const s = of(d, o),
    values = nums(
      Array.isArray(d) ? d
        : typeof d === 'string' ? d.split(/[,，\s]+/)
        : opt(s, 'keys', 'values', 'data', 'insert') ?? []
    ).filter(atMost(40)),
    order = clamp(num(opt(s, 'order', 'm', 'degree', '阶')) ?? 3, 3, 7),
    plus = /\+|plus/i.test(key) || opt(s, 'plus') === true, most = order - 1;
  if (values.length < 2) return false;
  let root = { keys: [], kids: [] };
  const put = (node, v) => {
    if (!node.kids.length) { node.keys.push(v); node.keys.sort((p, q) => p - q); } else {
      let i = node.keys.findIndex(q => v < q);
      if (i < 0) i = node.keys.length;
      const up = put(node.kids[i], v);
      if (up) { node.keys.splice(i, 0, up.key); node.kids.splice(i, 1, up.left, up.right); }
    }
    if (node.keys.length <= most) return null;
    const mid = Math.floor(node.keys.length / 2), leaf = !node.kids.length, key = node.keys[mid];
    // A B+ tree keeps every key in its leaves and lifts only a copy.
    return {
      key, left: { keys: node.keys.slice(0, mid), kids: node.kids.slice(0, mid + 1) },
      right: { keys: node.keys.slice(plus && leaf ? mid : mid + 1), kids: node.kids.slice(mid + 1) }
    };
  };
  for (const v of new Set(values)) {
    const up = put(root, v);
    if (up) root = { keys: [up.key], kids: [up.left, up.right] };
  }
  const U = Math.max(30, ...values.map(v => measureTextWidth(fmt(v), 14) + 14)), wide = n => n.keys.length * U,
    levels = [], find = num(opt(s, 'find', 'search', 'highlight', '查找'));
  let x = 0, depth = 0;
  const place = (n, level) => {
    depth = Math.max(depth, level);
    n.level = level;
    n.kids.forEach(k => place(k, level + 1));
    if (n.kids.length) n.x = (n.kids[0].x + n.kids.at(-1).x) / 2; else { n.x = x + wide(n) / 2; x += wide(n) + 18; }
    (levels[level] ||= []).push(n);
  };
  place(root, 0);
  if (x > 1100) return false;
  const path = new Set();
  if (isNum(find))
    for (let n = root; n;) {
      path.add(n);
      if (n.keys.includes(find) && (!plus || !n.kids.length)) break;
      const i = n.keys.findIndex(q => find < q);
      n = n.kids[i < 0 ? n.keys.length : i];
    }
  const Y = level => level * 78,
    draw = n => {
      const on = path.has(n), t = on ? T.accent : n.kids.length ? T.info : T.teal, x0 = n.x - wide(n) / 2;
      n.kids.forEach((k, i) => {
        const hot = on && path.has(k);
        S.line([[x0 + i * U, Y(n.level) + 30], [k.x, Y(k.level) - 2]], {
          s: hot ? T.accent.line : C.ink3, w: hot ? 2.4 : 1.4
        });
        draw(k);
      });
      S.rect(x0, Y(n.level), wide(n), 30, { f: t.soft, s: t.line, w: on ? 2.4 : 1.7, r: 6 });
      if (n.keys.length > 1)
        S.path(range(n.keys.length - 1, i => `M${P(x0 + (i + 1) * U, Y(n.level))}v30`).join(''), { s: t.line, w: 1.1 });
      n.keys.forEach((v, i) => {
        const hit = v === find && on;
        if (hit) S.rect(x0 + i * U + 2, Y(n.level) + 2, U - 4, 26, { f: T.accent.line, r: 4 });
        S.text(x0 + (i + 0.5) * U, Y(n.level) + 15, fmt(v), { b: 700, f: hit ? C.sheet : t.text });
      });
    };
  draw(root);
  if (plus) {
    const leaves = levels[depth];
    leaves.slice(1).forEach((n, i) => S.line(
      [[leaves[i].x + wide(leaves[i]) / 2 + 1, Y(depth) + 15], [n.x - wide(n) / 2 - 1, Y(depth) + 15]],
      { s: T.warn.line, w: 1.8, e: 6 }
    ));
  }
  facts(
    S,
    [
      [
        tr('阶', 'Order'),
        tr(`${order}：每个结点最多 ${most} 个键、${order} 个孩子`, `${order}: at most ${most} keys and ${order} children`)
      ],
      [tr('层数', 'Levels'), `${depth + 1}`],
      isNum(find)
        ? [tr(`查 ${fmt(find)}`, `Find ${fmt(find)}`), tr(`只读 ${path.size} 个结点`, `reads only ${path.size} nodes`)]
        : [tr('所有叶子', 'All leaves'), tr('在同一层', 'on one level')],
      plus && [tr('叶子', 'Leaves'), tr('存全部键并连成链表', 'hold every key, linked in order')]
    ],
    { max: Math.max(x, 380) }
  );
  return true;
});

/* ---------------------------------------------------------- union–find */
def('unionfind disjointset dsu 并查集 不相交集合', (d, o, S) => {
  const s = of(d, o), src = Array.isArray(d) ? d : opt(s, 'unions', 'union', 'edges', 'pairs') ?? [],
    ops = (typeof src === 'string' ? src.split(/[;；,，]\s*/) : src).map(q => (Array.isArray(q) ? q
      : str(q).split(/\s*[-–~ ]+\s*/)))
      .map(q => q.slice(0, 2).map(v => str(v)))
      .filter(sure(q => q.length === 2 && q[0] && q[1]))
      .filter(atMost(12)),
    names = [...new Set([
      ...list(opt(s, 'items', 'nodes', 'elements') ?? []).map(q => str(q)),
      ...(num(opt(s, 'n', 'size')) ? range(num(opt(s, 'n', 'size')), i => String(i + 1)) : []), ...ops.flat()
    ])].filter(atMost(16));
  if (!ops.length || names.length < 2) return false;
  if (names.every(q => isNum(num(q)))) names.sort((p, q) => num(p) - num(q));
  const up = new Map(names.map(q => [q, q])), size = new Map(names.map(q => [q, 1])),
    root = q => { while (up.get(q) !== q) q = up.get(q); return q; }, joined = new Map();
  let idle = 0;
  ops.forEach(([a, b], i) => {
    let [p, q] = [root(a), root(b)];
    if (p === q) { idle++; return; }
    if (size.get(p) < size.get(q)) [p, q] = [q, p];
    up.set(q, p);
    size.set(p, size.get(p) + size.get(q));
    joined.set(q, i + 1);
  });
  const kids = q => names.filter(v => v !== q && up.get(v) === q), roots = names.filter(q => up.get(q) === q),
    at = new Map(), U = 46;
  let x = 0, deep = 0;
  const place = (q, level) => {
    deep = Math.max(deep, level);
    const all = kids(q);
    if (!all.length) { at.set(q, [x, level * 62]); x += U; return; }
    all.forEach(k => place(k, level + 1));
    at.set(q, [(at.get(all[0])[0] + at.get(all.at(-1))[0]) / 2, level * 62]);
  };
  const tone = new Map(roots.map((q, i) => [q, toneAt(i)]));
  roots.forEach(q => { place(q, 0); x += 20; });
  names.forEach(q => {
    const p = up.get(q), t = tone.get(root(q));
    if (p !== q)
      S.line(
        [[at.get(q)[0], at.get(q)[1] - 17], [at.get(p)[0] + (at.get(q)[0] - at.get(p)[0]) * 0.27, at.get(p)[1] + 17]],
        { s: t.line, w: 1.9, e: 7 }
      );
  });
  names.forEach(q => {
    const t = tone.get(root(q)), [px, py] = at.get(q), top = up.get(q) === q;
    S.circle(px, py, 17, { f: top ? t.line : t.soft, s: t.line, w: 1.9 });
    S.text(px, py, q, { b: 700, z: q.length > 3 ? 11 : 14, f: top ? C.sheet : t.text });
  });
  const y = deep * 62 + 48, cw = Math.max(30, ...names.map(q => measureTextWidth(q, 13) + 12)),
    x0 = (Math.max(x - 66, 0) - cw * names.length) / 2 + 20;
  [tr('元素', 'item'), tr('上级', 'parent')].forEach((name, i) => S.text(
    x0 - 10, y + i * 26 + 13, name, { a: 'r', z: 12, f: C.ink2 }
  ));
  names.forEach((q, i) => {
    const t = tone.get(root(q));
    S.rect(x0 + i * cw, y, cw, 26, { f: C.paper, s: C.rule2, w: 1 });
    S.rect(x0 + i * cw, y + 26, cw, 26, { f: t.soft, s: t.line, w: 1.2 });
    S.text(x0 + (i + 0.5) * cw, y + 13, q, { z: 13 });
    S.text(x0 + (i + 0.5) * cw, y + 39, up.get(q), { z: 13, b: 700, f: t.text });
  });
  facts(
    S,
    [
      [tr('现在有', 'Now'), tr(`${roots.length} 组`, `${roots.length} sets`)],
      [tr('合并', 'Unions'), ops.map(q => q.join('–')).join(tr('，', ', '))],
      idle > 0 && [tr('本来就在一组', 'Already together'), tr(`${idle} 次`, `${idle}`)],
      [tr('实心', 'Solid'), tr('每组的代表', 'the head of each set')]
    ],
    { max: Math.max(x, 380) }
  );
  return true;
});

/* ------------------------------------------------- how a model learns */
def('attention selfattention attentionweights 注意力 注意力机制 自注意力 注意力权重', (d, o, S) => {
  const s = of(d, o),
    given = isObj(d) && !opt(d, 'tokens', 'words')
      ? Object.entries(d).filter(([k, v]) => isNum(num(v)) && k !== 'focus')
      : null,
    words = given ? given.map(q => q[0])
      : list(opt(s, 'tokens', 'words', 'text', '词') ?? (Array.isArray(d) ? d : [])).map(q => str(q)),
    weights = nums(given ? given.map(q => q[1]) : opt(s, 'weights', 'w', 'scores', '权重') ?? []),
    focus = opt(s, 'focus', 'query', 'from', '当前词'),
    from = isNum(num(focus)) && !words.includes(str(focus)) ? num(focus) : words.indexOf(str(focus ?? ''));
  if (words.length < 2 || words.length > 12 || weights.length !== words.length || weights.some(w => w < 0)
      || !sum(weights))
    return false;
  const total = sum(weights), share = weights.map(w => w / total),
    wide = words.map(w => Math.max(44, measureTextWidth(w, 16) + 24)),
    xs = wide.map((w, i) => sum(wide.slice(0, i)) + w / 2 + i * 10), at = from >= 0 ? from : words.length - 1, H = 128,
    top = Math.max(...share);
  words.forEach((w, i) => {
    S.path(
      `M${P(xs[at], 20)}C${P(xs[at], 20 + H * 0.5)} ${P(xs[i], H * 0.5)} ${P(xs[i], H - 2)}`,
      {
        s: T.accent.line, w: Number((1 + share[i] / top * 11).toFixed(1)),
        o: Number((0.2 + share[i] / top * 0.62).toFixed(2))
      },
      [xs[i], 20, xs[i], H]
    );
    S.rect(xs[i] - wide[i] / 2, H, wide[i], 34, { f: C.paper, s: C.rule2, w: 1.2, r: 8 });
    S.rect(xs[i] - wide[i] / 2, H, wide[i], 34, {
      f: T.accent.line, o: Number((share[i] / top * 0.42).toFixed(2)), r: 8
    });
    S.text(xs[i], H + 17, w, { z: 16, b: share[i] === top ? 700 : 500 });
    S.text(xs[i], H + 50, `${fmt(share[i] * 100, share[i] < 0.1 ? 1 : 0)}%`, {
      z: 13, b: 700, f: share[i] === top ? T.accent.text : C.ink2
    });
  });
  S.rect(xs[at] - wide[at] / 2, -16, wide[at], 36, { f: T.accent.soft, s: T.accent.line, w: 2.2, r: 8 });
  S.text(xs[at], 2, words[at], { z: 16, b: 700, f: T.accent.text });
  S.text(xs[at] + wide[at] / 2 + 10, 2, tr('正在看谁？', 'is looking at'), { a: 'l', z: 13, f: C.ink2 });
  const best = share.indexOf(top);
  facts(S, [
    [tr('最关注', 'Looks most at'), `${words[best]} ${fmt(top * 100, 0)}%`],
    [tr('线越粗', 'Thicker line'), tr('取用的信息越多', 'more information taken')]
  ]);
  return true;
});
/** Least-squares polynomial through points, by normal equations on x scaled to [−1, 1]. */
function fit(pts, degree) {
  const n = degree + 1,
    A = range(n, i => range(n + 1, j => (j < n ? sum(pts.map(p => p[0] ** (i + j)))
      : sum(pts.map(p => p[1] * p[0] ** i)))));
  for (let i = 0; i < n; i++) {
    const best = range(n - i, k => i + k).reduce((p, q) => (Math.abs(A[q][i]) > Math.abs(A[p][i]) ? q : p));
    [A[i], A[best]] = [A[best], A[i]];
    for (let r = 0; r < n; r++)
      if (r !== i) { const k = A[r][i] / A[i][i]; for (let j = i; j <= n; j++) A[r][j] -= k * A[i][j]; }
  }
  const c = range(n, i => A[i][n] / A[i][i]);
  return x => c.reduceRight((acc, k) => acc * x + k, 0);
}
def('overfitting overfit underfitting biasvariance modelcomplexity 过拟合 欠拟合 过拟合与欠拟合 偏差方差', (d, o, S) => {
  const truth = x => 1.05 * Math.sin(3 * x), noise = [0.2, -0.18, 0.16, 0.02, -0.2, 0.2, -0.16, 0.18, -0.2],
    train = noise.map((e, i) => { const x = -0.96 + i * 0.24; return [x, truth(x) + e]; }),
    unseen = [-0.84, -0.6, -0.12, 0.6, 0.84].map((x, i) => [x, truth(x) + [-0.1, 0.1, -0.08, 0.1, 0.1][i]]);
  const W = 156, H = 124, X = x => (x + 1.06) / 2.12 * W, Y = y => H / 2 - y * 40,
    off = f => pts => Math.sqrt(sum(pts.map(p => (f(p[0]) - p[1]) ** 2)) / pts.length);
  [
    [1, tr('欠拟合', 'Underfit'), tr('太简单，规律没学到', 'misses the pattern'), T.warn],
    [3, tr('刚刚好', 'Good fit'), tr('学到规律，忽略噪声', 'learns the pattern'), T.ok],
    [8, tr('过拟合', 'Overfit'), tr('连噪声也背下来', 'memorises the noise too'), T.accent]
  ].forEach(([deg, name, say, t], i) => {
    const x0 = i * (W + 20), f = fit(train, deg), err = off(f);
    S.rect(x0, 0, W, H, { f: C.paper, s: C.rule2, w: 1.2, r: 8 });
    S.text(x0 + W / 2, -15, name, { b: 700, z: 15, f: t.text });
    const line = range(121, k => -1.04 + 2.08 * k / 120).map(x => [x0 + X(x), Y(f(x))]);
    let d2 = '', inside = false;
    for (const p of line) {
      const ok = p[1] > 3 && p[1] < H - 3;
      if (ok) d2 += `${inside ? 'L' : 'M'}${P(...p)}`;
      inside = ok;
    }
    S.path(d2, { s: t.line, w: 2.6 }, [x0, 0, x0 + W, H]);
    train.forEach(p => S.dot(x0 + X(p[0]), Y(p[1]), { f: T.info.line, r: 4 }));
    unseen.forEach(p => S.dot(x0 + X(p[0]), Y(p[1]), { f: T.violet.line, r: 4, open: 1 }));
    S.text(x0 + W / 2, H + 17, say, { z: 12.5, f: C.ink2 });
    [[tr('见过的', 'seen'), err(train), T.info], [tr('没见过的', 'unseen'), err(unseen), T.violet]].forEach(
      ([label, v, tone], k) => {
        const y = H + 40 + k * 22;
        S.text(x0 + 50, y, label, { a: 'r', z: 12, f: C.ink2 });
        S.rect(x0 + 56, y - 6, Math.max(2, Math.min(1, v / 0.62) * 66), 12, { f: tone.line, r: 3 });
        S.text(
          x0 + 60 + Math.max(2, Math.min(1, v / 0.62) * 66) + 3, y, fmt(v < 5e-4 ? 0 : v, 2),
          { a: 'l', z: 12, b: 700, f: tone.text }
        );
      }
    );
  });
  facts(
    S,
    [
      [tr('误差', 'Error'), tr('均方根，由图中的点算出', 'root mean square, worked out from the points shown')],
      [tr('判断', 'Judge by'), tr('没见过的数据，不是见过的', 'the unseen data, not the seen')]
    ],
    { max: 500 }
  );
  return true;
});
def('crossvalidation kfold trainvalidation 交叉验证 K折 K折交叉验证', (d, o, S) => {
  const s = of(d, o), scores = nums(opt(s, 'scores', 'results', '得分') ?? (Array.isArray(d) ? d : [])),
    k = clamp(
      num(opt(s, 'k', 'folds', '折数') ?? (Array.isArray(d) || isObj(d) ? null : d)) ?? (scores.length || 5), 2, 10
    );
  if (!Number.isInteger(k) || (scores.length && scores.length !== k)) return false;
  const U = clamp(360 / k, 36, 72), H = 30;
  range(k, j => S.text((j + 0.5) * U, -14, tr(`第 ${j + 1} 份`, `Part ${j + 1}`), { z: U < 44 ? 10.5 : 12, f: C.ink2 }));
  range(k, i => {
    const y = i * (H + 9);
    S.text(-14, y + H / 2, tr(`第 ${i + 1} 轮`, `Round ${i + 1}`), { a: 'r', b: 600 });
    range(k, j => {
      const on = i === j, t = on ? T.accent : T.info;
      S.rect(j * U + 1.5, y, U - 3, H, { f: on ? t.line : t.soft, s: t.line, w: 1.5, r: 5 });
      S.text((j + 0.5) * U, y + H / 2, on ? tr('考', 'test') : tr('学', 'train'), {
        z: 13, b: on ? 700 : 500, f: on ? C.sheet : t.text
      });
    });
    if (scores.length) S.text(k * U + 14, y + H / 2, fmt(scores[i], 3), { a: 'l', b: 700, f: T.accent.text });
  });
  const mean = sum(scores) / (scores.length || 1);
  facts(
    S,
    [
      [tr('每一份', 'Every part'), tr(`当 1 次考题，当 ${k - 1} 次教材`, `is the test once and training ${k - 1} times`)],
      scores.length > 0
        && [
          tr('平均', 'Mean'),
          `${fmt(mean, 3)} ± ${fmt(Math.sqrt(sum(scores.map(v => (v - mean) ** 2)) / scores.length), 3)}`
        ]
    ],
    { max: k * U }
  );
  return true;
});

/* ------------------------------------------------------ statistical tests */
/** Upper-tail critical value of the standard normal distribution. */
const critical = tail => {
  let a = 0, b = 8;
  for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (1 - Phi(m) > tail) a = m; else b = m; }
  return (a + b) / 2;
};
def('hypothesis hypothesistest ztest significance pvalue 假设检验 显著性检验 p值 Z检验 拒绝域', (d, o, S) => {
  const s = of(d, o), mean = num(opt(s, 'mean', 'x', 'xbar', '样本均值')), mu = num(opt(s, 'mu', 'mu0', 'h0', '假设均值')),
    sd = num(opt(s, 'sd', 'sigma', 's', '标准差')), n = num(opt(s, 'n', '样本量')),
    z = num(isObj(d) ? opt(d, 'z', 't', 'statistic') : Array.isArray(d) ? d[0] : d)
      ?? ([mean, mu, sd].every(isNum) && sd > 0 ? (mean - mu) / (sd / Math.sqrt(n || 1)) : null),
    alpha = num(opt(s, 'alpha', 'level', 'a', '显著性水平')) ?? 0.05,
    tail = str(opt(s, 'tail', 'side', 'alternative', '方向') ?? 'two');
  if (!isNum(z) || alpha <= 0 || alpha >= 0.5 || Math.abs(z) > 12) return false;
  const side = /left|less|<|左/.test(tail) ? -1 : /right|greater|>|右|one|单/.test(tail) ? 1 : 0,
    c = critical(side ? alpha : alpha / 2), p = side ? 1 - Phi(side * z) : 2 * (1 - Phi(Math.abs(z))),
    reject = side ? side * z > c : Math.abs(z) > c, R = Math.max(3.6, Math.abs(z) + 0.6);
  const fr = frame(S, { x: [-R, R], y: [0, 0.44], w: 440, h: 190, box: 1, yt: false, grid: false, xl: 'z' });
  drawArea(S, fr, phi, -R, R, { f: T.info.line, o: 0.1 });
  for (const k of side ? [side] : [-1, 1]) {
    drawArea(S, fr, phi, k > 0 ? c : -R, k > 0 ? R : -c, { f: T.accent.line, o: 0.55 });
    S.line([[fr.X(k * c), fr.h], [fr.X(k * c), fr.Y(phi(c)) - 26]], { s: T.accent.line, w: 1.6, d: '5 4' });
    const near = Math.abs(z - k * c) < R * 0.13, side2 = z > k * c ? 'r' : 'l';
    S.text(
      fr.X(k * c) + (near ? (side2 === 'r' ? -6 : 6) : 0), fr.Y(phi(c)) - (near ? 22 : 36),
      `${k < 0 ? '−' : ''}${fmt(c, 2)}`, { b: 700, z: 13, f: T.accent.text, h: 1, a: near ? side2 : 'm' }
    );
    S.text(fr.X(k * (c + (R - c) * 0.55)), fr.Y(0.13), tr('拒绝域', 'reject'), {
      z: 12.5, b: 600, f: T.accent.text, h: 1
    });
  }
  drawCurve(S, fr, phi, { s: T.info.line, w: 2.4 });
  S.line([[fr.X(z), fr.h], [fr.X(z), 18]], { s: T.warn.line, w: 2.6 });
  S.chip(fr.X(z), 8, `z = ${fmt(z, 2)}`, { t: T.warn, z: 13, b: 700 });
  S.text(fr.X(0), fr.Y(0.12), tr('不拒绝', 'keep H₀'), { z: 13, b: 600, f: T.info.text, h: 1 });
  S.called = `z = ${fmt(z, 2)}`;
  facts(
    S,
    [
      ['α', fmt(alpha, 3)], ['p', p < 0.0001 ? '< 0.0001' : `= ${fmt(p, 4)}`],
      [
        tr('结论', 'Result'),
        reject ? tr('落在拒绝域，拒绝 H₀', 'in the rejection region: reject H₀')
          : tr('没落进拒绝域，不能拒绝 H₀', 'outside it: H₀ cannot be rejected')
      ]
    ],
    { max: 440 }
  );
  return true;
});
def('confidence confidenceinterval marginoferror 置信区间 区间估计 误差范围', (d, o, S) => {
  const s = of(d, o), a = Array.isArray(d) ? nums(d) : [], mean = num(opt(s, 'mean', 'x', 'xbar', '均值', '平均')) ?? a[0],
    sd = num(opt(s, 'sd', 'sigma', 's', '标准差')) ?? a[1], n = num(opt(s, 'n', 'size', '样本量')) ?? a[2],
    raw = num(opt(s, 'level', 'confidence', '置信水平')) ?? 95, level = raw > 1 ? raw / 100 : raw;
  if (![mean, sd, n].every(isNum) || sd <= 0 || n < 2 || level <= 0.5 || level >= 0.9999) return false;
  const se = sd / Math.sqrt(n), z = critical((1 - level) / 2), e = z * se,
    fr = frame(S, {
      x: [mean - 4 * se, mean + 4 * se], y: [0, phi(0) / se * 1.1], w: 430, h: 150, box: 1, yt: false, grid: false,
      xt: ticks(mean - 4 * se, mean + 4 * se, 7).filter(t => Math.abs(Math.abs(t - mean) - e) > 0.42 * se)
    }),
    f = x => phi((x - mean) / se) / se;
  drawArea(S, fr, f, mean - e, mean + e, { f: T.info.line, o: 0.2 });
  drawCurve(S, fr, f, { s: T.info.line, w: 2.4 });
  S.text(fr.X(mean), fr.Y(f(mean) * 0.42), `${fmt(level * 100, 1)}%`, { z: 20, b: 700, f: T.info.text, h: 1 });
  const y = fr.h + 46;
  S.line([[fr.X(mean - e), y], [fr.X(mean + e), y]], { s: T.accent.line, w: 3.4, k: 0 });
  for (const k of [-1, 1]) {
    S.line([[fr.X(mean + k * e), y - 9], [fr.X(mean + k * e), y + 9]], { s: T.accent.line, w: 2.6, k: 0 });
    S.line([[fr.X(mean + k * e), y - 12], [fr.X(mean + k * e), fr.Y(f(mean + e))]], {
      s: T.accent.line, w: 1.2, d: '4 4', k: 0
    });
    S.text(fr.X(mean + k * e), y + 22, fmt(mean + k * e, 2), { b: 700, f: T.accent.text });
  }
  S.dot(fr.X(mean), y, { f: T.accent.line, r: 5.5 });
  S.text(fr.X(mean), y + 22, fmt(mean, 2), { b: 700 });
  S.called = `${fmt(mean - e, 2)} – ${fmt(mean + e, 2)}`;
  facts(
    S,
    [
      [tr('标准误', 'Standard error'), `${fmt(sd, 3)} ÷ √${fmt(n)} = ${fmt(se, 3)}`],
      [tr('误差范围', 'Margin'), `${fmt(z, 2)} × ${fmt(se, 3)} = ${fmt(e, 2)}`],
      [
        tr('含义', 'Meaning'),
        tr(
          `反复抽样，约 ${fmt(level * 100, 1)}% 的这种区间会包住真实均值`,
          `of many such samples, about ${fmt(level * 100, 1)}% give an interval that holds the true mean`
        )
      ]
    ],
    { max: 440 }
  );
  return true;
});
