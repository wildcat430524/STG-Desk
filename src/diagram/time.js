/** Time kinds: everything sits where its number says, and schedules are simulated. */
import { C, P, TONES, atMost, clamp, facts, fmt, isNum, isObj, legend, list, measureTextWidth, num, of, opt, pairs, range, str, sum, sure, ticks, toneAt, tr } from './core.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
/** "2026-03-01", "3/1", "2026-03", 3 → days or the plain number. */
const day = v => {
  if (isNum(v)) return v;
  const m = /^(?:(\d{4})[-/.年])?(\d{1,2})[-/.月](\d{1,2})日?$/.exec(str(v));
  if (m) return Date.UTC(Number(m[1] || 2026), Number(m[2]) - 1, Number(m[3])) / 864e5;
  const y = /^(\d{4})[-/.年](\d{1,2})月?$/.exec(str(v));
  return y ? Date.UTC(Number(y[1]), Number(y[2]) - 1, 1) / 864e5 : num(v);
};
const isDate = v => typeof v === 'string' && /\d[-/.年月]\d/.test(v);
const dateText = t => { const x = new Date(t * 864e5); return `${x.getUTCMonth() + 1}/${x.getUTCDate()}`; };

def('gantt ganttchart projectplan 甘特图 进度表 项目计划', (d, o, S) => {
  const s = of(d, o),
    src = isObj(d)
      ? d.tasks
          || Object.entries(d)
            .filter(([, v]) => Array.isArray(v) || isObj(v))
            .map(([k, v]) => (Array.isArray(v) ? [k, ...v] : { name: k, ...v }))
      : d,
    byName = new Map(), dated = JSON.stringify(src).match(/\d[-/.年月]\d/), rows = [];
  let cursor = 0;
  for (const e of (src || []).filter(atMost(30))) {
    const a = Array.isArray(e) ? e : null, name = str(a ? a[0] : e), from = a ? a[1] : opt(e, 'start', 'from', 'after'),
      to = a ? a[2] : opt(e, 'end', 'to'), len = a ? null : num(opt(e, 'duration', 'days', 'length', 'len')),
      group = str(
        a ? a.slice(3).find(q => typeof q === 'string') ?? '' : opt(e, 'group', 'section', 'phase', 'owner') ?? ''
      ),
      pre = byName.get(str(from).replace(/^after\s+/i, '')) || (!a && byName.get(str(e.after))),
      x1 = pre ? pre.b : day(from) ?? cursor, raw = isDate(to) ? day(to) + 1 : num(to);
    if (!isNum(x1)) continue;
    const x2 = len ? x1 + len
        : raw === null ? x1
        : isDate(to) ? raw
        : pre || isDate(from) ? x1 + raw
        : raw >= x1 ? raw
        : x1 + raw,
      row = { name, a: x1, b: x2, group, pre, done: num(opt(isObj(e) ? e : {}, 'done', 'progress')) };
    if (!name) continue;
    rows.push(row);
    byName.set(name, row);
    cursor = x2;
  }
  if (!rows.length) return false;
  const lo = Math.min(...rows.map(r => r.a)), hi = Math.max(...rows.map(r => r.b)), span = hi - lo || 1, W = 390,
    H = 30, X = v => (v - lo) / span * W, groups = [...new Set(rows.map(r => r.group))],
    whole = rows.every(r => Number.isInteger(r.a) && Number.isInteger(r.b)),
    gap = whole
      ? (dated ? [1, 2, 5, 7, 14, 30, 61, 91, 182, 365] : [1, 2, 5, 10, 20, 50, 100, 200, 500]).find(
            q => span / q <= 8
          ) || Math.ceil(span / 8)
      : 0,
    ts = gap ? range(Math.floor(hi / gap) - Math.ceil(lo / gap) + 1, i => (Math.ceil(lo / gap) + i) * gap)
      : ticks(lo, hi, 7);
  ts.forEach(t => {
    S.path(`M${P(X(t), -4)}V${rows.length * H + 2}`, { s: C.rule, w: 1 }, [X(t), -4, X(t), rows.length * H]);
    S.text(X(t), -14, dated ? dateText(t) : fmt(t), { z: 12, f: C.ink2 });
  });
  rows.forEach((r, i) => {
    r.y = i * H + H / 2;
    const t = toneAt(Math.max(0, groups.indexOf(r.group))), w = X(r.b) - X(r.a);
    S.text(-12, r.y, r.name, { a: 'r', b: 600 });
    if (r.b === r.a)
      S.poly([[X(r.a), r.y - 9], [X(r.a) + 9, r.y], [X(r.a), r.y + 9], [X(r.a) - 9, r.y]], { f: TONES.accent.line });
    else {
      S.rect(X(r.a), r.y - 9, w, 18, { f: t.soft, s: t.line, w: 1.5, r: 5 });
      if (r.done > 0)
        S.rect(X(r.a), r.y - 9, w * clamp(r.done > 1 ? r.done / 100 : r.done, 0, 1), 18, { f: t.line, r: 5 });
      const txt = fmt(r.b - r.a);
      if (measureTextWidth(txt, 12) < w - 6 && !r.done)
        S.text((X(r.a) + X(r.b)) / 2, r.y, txt, { z: 12, b: 600, f: t.text });
    }
    if (r.pre) {
      const x = X(r.a);
      S.path(`M${P(X(r.pre.b), r.pre.y)}h5V${P(r.y)}H${P(x)}`, { s: C.ink3, w: 1.1, l: 'back' });
    }
  });
  const now = day(opt(s, 'today', 'now', '今天'));
  if (isNum(now) && now >= lo && now <= hi) {
    S.path(`M${P(X(now), -6)}V${rows.length * H + 4}`, { s: TONES.accent.line, w: 1.8 });
    S.text(X(now), rows.length * H + 14, tr('今天', 'today'), { z: 12, b: 600, f: TONES.accent.text });
  }
  const named = groups.filter(Boolean);
  if (named.length > 1) legend(S, W / 2, S.box[3] + 16, named.map(g => [g, toneAt(groups.indexOf(g))]));
  facts(S, [[
    tr('总工期', 'Total'),
    dated ? tr(`${fmt(span)} 天`, `${fmt(span)} days`) : `${fmt(span)}${str(s.unit) ? ` ${str(s.unit)}` : ''}`
  ]]);
  return true;
});
def(
  'schedule cpuschedule scheduling fcfs sjf srtf roundrobin rr 进程调度 调度算法 CPU调度 时间片轮转 先来先服务 短作业优先',
  (d, o, S, key) => {
    const s = of(d, o),
      src = isObj(d)
        ? opt(d, 'jobs', 'processes')
            || Object.entries(d).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, ...v])
        : d,
      jobs = (src || []).map((e, i) => (Array.isArray(e)
        ? (isNum(num(e[0])) && !/[a-z一-龥]/i.test(str(e[0])) ? [`P${i + 1}`, ...e] : e)
        : isObj(e)
        ? [
            str(e) || `P${i + 1}`, opt(e, 'arrival', 'arrive', 'at') ?? 0, opt(e, 'burst', 'time', 'duration'),
            e.priority
          ]
        : [`P${i + 1}`, 0, e]))
        .map(([n, a, b, p]) => ({ n: str(n), a: num(a) ?? 0, b: num(b) ?? num(a) ?? 0, p: num(p) }))
        .filter(sure(j => j.b > 0))
        .filter(atMost(10));
    if (!jobs.length) return false;
    const w = `${key} ${str(opt(s, 'algo', 'algorithm', 'method', 'mode') ?? '')}`.toLowerCase(),
      algo = /srtf|抢占式短|最短剩余/.test(w) ? 'srtf'
        : /rr|round|轮转/.test(w) ? 'rr'
        : /sjf|短作业|shortest/.test(w) ? 'sjf'
        : /prio|优先级/.test(w) ? 'prio'
        : s.quantum ? 'rr'
        : 'fcfs',
      Q = num(opt(s, 'quantum', 'q', 'slice', '时间片')) || 2, left = new Map(jobs.map(j => [j, j.b])), out = [];
    let t = 0;
    const queue = [], seen = new Set(),
      arrive = () => jobs.filter(j => j.a <= t && !seen.has(j))
        .sort((x, y) => x.a - y.a)
        .forEach(j => { seen.add(j); queue.push(j); });
    let guard = 0;
    const run = (j, n) => {
      if (out.at(-1)?.j === j && out.at(-1).b === t && algo !== 'rr')
        out.at(-1).b += n;
      else
        out.push({ j, a: t, b: t + n });
      t += n;
      left.set(j, left.get(j) - n);
      if (left.get(j) <= 1e-9) j.end = t;
    };
    arrive();
    while (jobs.some(j => left.get(j) > 1e-9) && guard++ < 400) {
      const ready = queue.filter(j => left.get(j) > 1e-9);
      if (!ready.length) { t = Math.min(...jobs.filter(j => !seen.has(j)).map(j => j.a)); arrive(); continue; }
      if (algo === 'rr') {
        const j = queue.shift();
        if (left.get(j) <= 1e-9) continue;
        run(j, Math.min(Q, left.get(j)));
        arrive();
        if (left.get(j) > 1e-9) queue.push(j);
      } else if (algo === 'srtf') {
        const j = ready.reduce((x, y) => (left.get(y) < left.get(x) ? y : x)),
          next = Math.min(...jobs.filter(q => q.a > t).map(q => q.a), Infinity);
        run(j, Math.min(left.get(j), next - t));
        arrive();
      } else {
        const j = algo === 'sjf' ? ready.reduce((x, y) => (y.b < x.b ? y : x))
          : algo === 'prio' ? ready.reduce((x, y) => ((y.p ?? 99) < (x.p ?? 99) ? y : x))
          : ready[0];
        run(j, left.get(j));
        arrive();
      }
    }
    if (out.length > 60) return false;
    const W = 420, U = W / t, H = 32;
    S.rect(0, 0, W, 34, { f: C.paper, s: C.rule2, w: 1 });
    out.forEach(({ j, a, b }) => {
      const tone = toneAt(jobs.indexOf(j));
      S.rect(a * U, 0, (b - a) * U, 34, { f: tone.soft, s: tone.line, w: 1.5 });
      if ((b - a) * U > measureTextWidth(j.n, 13) + 4) S.text((a + b) / 2 * U, 17, j.n, { b: 700, f: tone.text });
    });
    const marks = [...new Set([0, ...out.flatMap(q => [q.a, q.b])])].sort((x, y) => x - y);
    let last = -99;
    marks.forEach(m => {
      if (m * U - last < 13) return;
      last = m * U;
      S.path(`M${P(m * U, 34)}v5`, { s: C.ink3, w: 1.1 });
      S.text(m * U, 48, fmt(m), { z: 11.5, f: C.ink2 });
    });
    jobs.forEach((j, i) => {
      const y = 76 + i * H, tone = toneAt(i);
      S.text(-10, y, j.n, { a: 'r', b: 700, f: tone.text });
      S.path(`M${P(j.a * U, y)}H${P(j.end * U)}`, { s: C.rule2, w: 2, d: '3 4' }, [j.a * U, y, j.end * U, y]);
      out.filter(q => q.j === j).forEach(q => S.path(`M${P(q.a * U, y)}H${P(q.b * U)}`, { s: tone.line, w: 8 }));
      S.path(`M${P(j.a * U, y - 7)}v14`, { s: C.head, w: 1.8 });
      S.text(
        W + 14, y,
        tr(
          `等待 ${fmt(j.end - j.a - j.b)}　周转 ${fmt(j.end - j.a)}`,
          `wait ${fmt(j.end - j.a - j.b)}, turnaround ${fmt(j.end - j.a)}`
        ),
        { a: 'l', z: 12 }
      );
    });
    facts(S, [
      [
        tr('算法', 'Policy'),
        {
          fcfs: tr('先来先服务', 'first come, first served'), sjf: tr('短作业优先', 'shortest job first'),
          srtf: tr('最短剩余时间优先', 'shortest remaining time first'),
          rr: tr(`时间片轮转，每片 ${fmt(Q)}`, `round robin, slice ${fmt(Q)}`), prio: tr('优先级（数小者先）', 'priority, small first')
        }[algo]
      ],
      [tr('平均等待', 'Mean wait'), fmt(sum(jobs.map(j => j.end - j.a - j.b)) / jobs.length, 2)],
      [tr('平均周转', 'Mean turnaround'), fmt(sum(jobs.map(j => j.end - j.a)) / jobs.length, 2)]
    ]);
    return true;
  }
);
const year = v => {
  const s = str(v), n = num(s.replace(/^(公元前|前|BC\s*)|\s*BCE?$/i, '').replace(/年|约|c\.|公元|AD\s*/gi, '').trim());
  return isNum(n) ? (/公元前|^前|BC/i.test(s) ? -Math.abs(n) : n) : null;
};
const yearText = y => (y < 0 ? tr(`前${-y}`, `${-y} BC`) : String(y));
def('eras era historytimeline chronology dynasties 历史年表 年代 朝代 历史时间轴 年表', (d, o, S) => {
  const s = of(d, o),
    pool = isObj(d) && (opt(d, 'eras', 'periods', 'events'))
      ? [...pairs(opt(d, 'eras', 'periods') || []), ...pairs(d.events || [])]
      : pairs(d),
    ev = pairs(o.events || []),
    all = [...pool, ...ev].map(p => {
      const ys = p.slice(1)
        .flatMap(q => (Array.isArray(q) ? q
          : typeof q === 'string' && /\d\s*[-–—~至到]\s*[\d前公]/.test(q) ? q.split(/\s*[-–—~至到]\s*/)
          : [q]))
        .map(year)
        .filter(isNum);
      return isNum(year(p[0])) && !ys.length ? { n: str(p[1], 40), a: year(p[0]) }
        : { n: str(p[0], 40), a: ys[0], b: ys[1] };
    })
      .filter(sure(e => e.n && isNum(e.a)))
      .filter(atMost(40));
  if (all.length < 2) return false;
  const lo = Math.min(...all.map(e => e.a)), hi = Math.max(...all.map(e => e.b ?? e.a)), pad = (hi - lo) * 0.02 || 1,
    W = 500, X = y => (y - lo + pad) / (hi - lo + 2 * pad) * W,
    bars = all.filter(e => isNum(e.b) && e.b > e.a).sort((p, q) => p.a - q.a),
    pts = all.filter(e => !(isNum(e.b) && e.b > e.a)).sort((p, q) => p.a - q.a), lanes = [];
  bars.forEach(e => {
    let k = lanes.findIndex(x => x <= e.a + 1e-9);
    if (k < 0) k = lanes.push(0) - 1;
    lanes[k] = e.b;
    e.k = k;
  });
  const H = 30, top = -lanes.length * H - 8;
  bars.forEach((e, i) => {
    const t = toneAt(i), x = X(e.a), w = X(e.b) - x, y = -(e.k + 1) * H - 4, label = `${e.n}`;
    S.rect(x, y, w, H - 6, { f: t.soft, s: t.line, w: 1.4, r: 4 });
    const inside = measureTextWidth(label, 13) * 1.03 < w - 6;
    if (inside) S.text(x + w / 2, y + H / 2 - 3, label, { b: 700, f: t.text }); else { e.out = t; }
  });
  let far = -Infinity, flip = 0;
  bars.filter(e => e.out).forEach(e => {
    const cx = (X(e.a) + X(e.b)) / 2;
    flip = cx - far < measureTextWidth(e.n, 12) + 8 ? flip + 1 : 0;
    far = cx;
    S.text(cx, top - 8 - (flip % 3) * 16, e.n, { z: 12, b: 600, f: e.out.text });
    if (flip % 3 || e.k + 1 < lanes.length)
      S.path(`M${P(cx, top - (flip % 3) * 16)}V${P(-(e.k + 1) * H - 5)}`, { s: C.rule2, w: 1 });
  });
  S.line([[-6, 0], [W + 14, 0]], { s: C.ink2, w: 1.8, e: 9 });
  ticks(lo, hi, 7).forEach(t => {
    S.path(`M${P(X(t), -4)}v8`, { s: C.ink2, w: 1.3 });
    S.text(X(t), 16, yearText(t), { z: 12, f: C.ink2 });
  });
  const rows = [[], [], [], [], []];
  pts.forEach((e, i) => {
    const label = `${yearText(e.a)} ${e.n}`, w = measureTextWidth(label, 12.5) * 1.03, x = X(e.a),
      left = clamp(x - w / 2, -6, W + 14 - w);
    let r = rows.findIndex(q => q.every(([a, b]) => left > b + 8 || left + w < a - 8));
    if (r < 0) r = 4;
    rows[r].push([left, left + w]);
    const y = 42 + r * 21;
    S.path(`M${P(x, 0)}V${P(y - 9)}`, { s: C.ink3, w: 1, d: '3 3', l: 'back' });
    S.circle(x, 0, 4.6, { f: TONES.accent.line, s: C.sheet, w: 1.4 });
    S.text(left, y, label, { a: 'l', z: 12.5, b: 600, f: TONES.accent.text, h: 1 });
  });
  facts(S, [
    bars.length === 0 && pts.length > 1 && [tr('跨度', 'Span'), tr(`${fmt(hi - lo)} 年`, `${fmt(hi - lo)} years`)],
    bars.length > 0
      && (() => {
        const m = bars.reduce((p, q) => (q.b - q.a > p.b - p.a ? q : p));
        return [tr('最长', 'Longest'), tr(`${m.n}，${fmt(m.b - m.a)} 年`, `${m.n}, ${fmt(m.b - m.a)} years`)];
      })()
  ]);
  return true;
});
const hm = v => {
  const m = /(\d{1,2})\s*[:：点时]\s*(\d{1,2})?/.exec(str(v));
  if (m) return Number(m[1]) * 60 + Number(m[2] || 0) + (/pm|下午|晚/i.test(str(v)) && Number(m[1]) < 12 ? 720 : 0);
  const n = num(v);
  return isNum(n) ? n * 60 : null;
};
def('clock clocks watch 钟表 时钟 钟面 认识时间', (d, o, S) => {
  const ts = (Array.isArray(d) ? d
    : isObj(d) ? Object.values(d)
    : typeof d === 'string' ? d.split(/\s*(?:->|→|~|至|到|,|，)\s*/)
    : [d]).map(hm)
    .filter(sure(isNum))
    .filter(atMost(6));
  if (!ts.length) return false;
  const R = 66;
  ts.forEach((t, i) => {
    const x = i * (2 * R + 58);
    S.circle(x, 0, R, { f: C.sheet, s: C.ink2, w: 2.6 });
    S.path(
      range(60, k => {
        const a = k * Math.PI / 30, r = k % 5 ? R - 5 : R - 9;
        return `M${P(x + (R - 2) * Math.sin(a), -(R - 2) * Math.cos(a))}L${P(x + r * Math.sin(a), -r * Math.cos(a))}`;
      }).join(''),
      { s: C.ink3, w: 1.2 }
    );
    range(12, k => {
      const a = (k + 1) * Math.PI / 6;
      S.text(x + (R - 19) * Math.sin(a), -(R - 19) * Math.cos(a), k + 1, { z: 13, b: 600 });
    });
    const m = t % 60, h = (t / 60) % 12, am = m * Math.PI / 30, ah = h * Math.PI / 6;
    S.path(
      `M${P(x - 8 * Math.sin(ah), 8 * Math.cos(ah))}L${P(x + 31 * Math.sin(ah), -31 * Math.cos(ah))}`,
      { s: TONES.info.line, w: 5 }
    );
    S.path(
      `M${P(x - 9 * Math.sin(am), 9 * Math.cos(am))}L${P(x + 47 * Math.sin(am), -47 * Math.cos(am))}`,
      { s: TONES.accent.line, w: 3.2 }
    );
    S.circle(x, 0, 4, { f: C.head });
    S.text(x, R + 18, `${Math.floor(t / 60)}:${String(Math.round(m)).padStart(2, '0')}`, { b: 700, z: 16 });
    if (i) {
      const dt = (t - ts[i - 1] + 1440) % 1440;
      S.line([[x - R - 48, 0], [x - R - 10, 0]], { s: C.ink2, w: 1.8, e: 8 });
      S.text(
        x - R - 29, -14,
        `${dt >= 60 ? tr(`${Math.floor(dt / 60)} 时${dt % 60 ? ' ' : ''}`, `${Math.floor(dt / 60)} h`) : ''}${dt % 60 || dt < 60 ? tr(`${dt % 60} 分`, ` ${dt % 60} m`) : ''}`,
        { z: 12, b: 600, f: TONES.accent.text }
      );
    }
  });
  facts(S, [[tr('短针', 'Short hand'), tr('时', 'hours')], [tr('长针', 'Long hand'), tr('分', 'minutes')]]);
  return true;
});
const ZONE = {
  北京: 8, beijing: 8, 上海: 8, 香港: 8, 新加坡: 8, singapore: 8, 东京: 9, tokyo: 9, 首尔: 9, 悉尼: 10, sydney: 10, 伦敦: 0, london: 0,
  巴黎: 1, paris: 1, 柏林: 1, berlin: 1, 莫斯科: 3, 迪拜: 4, dubai: 4, 新德里: 5.5, delhi: 5.5, 纽约: -5, newyork: -5, 芝加哥: -6,
  chicago: -6, 丹佛: -7, 洛杉矶: -8, losangeles: -8, 旧金山: -8, 圣保罗: -3, 开罗: 2, 曼谷: 7, utc: 0, gmt: 0
};
def('timezones timezone worldclock 时区 时差 世界时间', (d, o, S) => {
  const s = of(d, o),
    src = isObj(d) ? Object.entries(d.zones || d).filter(([k]) => !/^(at|time|from)$/.test(k))
      : list(d).map(e => (Array.isArray(e) ? e : [str(e), ZONE[str(e).toLowerCase().replace(/\s/g, '')]])),
    zs = src.map(([k, v]) => [str(k), num(v) ?? ZONE[str(k).toLowerCase().replace(/\s/g, '')]])
      .filter(sure(z => isNum(z[1])))
      .filter(atMost(10));
  if (zs.length < 2) return false;
  const base = hm(opt(s, 'at', 'time', '时间') ?? '12:00') ?? 720, U = 17, H = 40;
  zs.forEach(([n, z], i) => {
    const y = i * H, shift = z - zs[0][1], t = ((base / 60 + shift) % 24 + 24) % 24,
      dayOff = Math.floor((base / 60 + shift) / 24);
    S.text(-12, y - 6, n, { a: 'r', b: 700 });
    S.text(-12, y + 10, `UTC${z >= 0 ? '+' : '−'}${fmt(Math.abs(z))}`, { a: 'r', z: 11.5, f: C.ink2 });
    const at = h => ((h - shift) % 24 + 24) % 24, up = at(6), down = at(18);
    S.rect(0, y - 13, 24 * U, 26, { f: TONES.info.line, o: 0.82 });
    (up < down ? [[up, down]] : [[0, down], [up, 24]]).forEach(([p, q]) => {
      if (q > p) S.rect(p * U, y - 13, (q - p) * U, 26, { f: TONES.warn.soft });
    });
    S.path(range(23, h => `M${P((h + 1) * U, y - 13)}v26`).join(''), { s: C.sheet, w: 0.8 }, [
      0, y - 13, 24 * U, y + 13
    ]);
    [0, 6, 12, 18].forEach(q => {
      if (at(q) <= 23)
        S.text((at(q) + 0.5) * U, y, q, {
          z: 11, b: 600, f: q === 6 || q === 12 ? TONES.warn.text : C.sheet, l: 'plain'
        });
    });
    const x = base / 60 * U;
    S.text(
      24 * U + 14, y,
      `${String(Math.floor(t)).padStart(2, '0')}:${String(Math.round(t % 1 * 60)).padStart(2, '0')}${dayOff ? tr(dayOff > 0 ? ' 次日' : ' 前一天', dayOff > 0 ? ' +1 day' : ' −1 day') : ''}`,
      { a: 'l', b: 700, z: 14, f: TONES.accent.text }
    );
    if (!i)
      S.path(
        `M${P(x, -20)}V${zs.length * H - 20}`, { s: TONES.accent.line, w: 2.4, l: 'plain' },
        [x, -20, x, zs.length * H - 20]
      );
  });
  facts(S, [
    [tr('浅色', 'Light'), tr('当地 6–18 点', 'local 6:00–18:00')],
    [
      tr('时差', 'Difference'),
      tr(
        `${zs[0][0]}与${zs[1][0]}差 ${fmt(Math.abs(zs[0][1] - zs[1][1]))} 小时（未计夏令时）`,
        `${zs[0][0]} and ${zs[1][0]}: ${fmt(Math.abs(zs[0][1] - zs[1][1]))} h (no daylight saving)`
      )
    ]
  ]);
  return true;
});
def('waveform timingdiagram digitaltiming signal signals 时序图 数字波形 逻辑波形 信号波形', (d, o, S) => {
  const rows = (isObj(d) ? Object.entries(d) : Array.isArray(d) && Array.isArray(d[0]) ? d : [['', d]]).map(
    ([k, v]) => [
      str(k),
      Array.isArray(v) ? v.map(q => str(q))
        : /\S\s+\S/.test(String(v)) ? String(v).trim().split(/\s+/)
        : [...String(v)]
    ]
  )
    .filter(sure(r => r[1].length > 1))
    .filter(atMost(12));
  if (!rows.length || !rows.every(r => r[1].every(c => /^[01xzXZ.=]$/.test(c) || r[1].length <= 16))) return false;
  const n = Math.max(...rows.map(r => r[1].length)), U = clamp(430 / n, 18, 46), H = 42,
    clk = rows.find(r => /clk|clock|时钟|ck/i.test(r[0]));
  if (clk)
    clk[1].forEach((c, i) => {
      if (c === '1' && clk[1][i - 1] !== '1')
        S.path(`M${P(i * U, -8)}V${rows.length * H - 8}`, { s: C.rule2, w: 1, d: '3 4' }, [
          i * U, -8, i * U, rows.length * H - 8
        ]);
    });
  rows.forEach(([k, v], r) => {
    const y1 = r * H, y0 = y1 + 24, t = toneAt(r);
    S.text(-12, y1 + 12, k, { a: 'r', b: 700, f: t.text });
    if (v.every(c => /^[01xzXZ.]$/.test(c))) {
      let p = '', last = null;
      v.forEach((c0, i) => {
        const c = c0 === '.' ? last ?? '0' : c0, y = c === '1' ? y1 : c === '0' ? y0 : y1 + 12;
        p += last === null ? `M0 ${y}` : c === last ? '' : `V${y}`;
        p += `H${P((i + 1) * U)}`;
        last = c;
      });
      S.path(p, { s: t.line, w: 2.3 }, [0, y1, v.length * U, y0]);
    } else {
      let i = 0;
      while (i < v.length) {
        let j = i + 1;
        while (j < v.length && (v[j] === '.' || v[j] === v[i])) j++;
        const a = i * U, b = j * U;
        S.path(
          `M${P(a, y1 + 12)}l4 -12H${P(b - 4)}l4 12l-4 12H${P(a + 4)}Z`,
          { f: /^[xX]$/.test(v[i]) ? C.rule : t.soft, s: t.line, w: 1.7 }, [a, y1, b, y0]
        );
        if (!/^[xX]$/.test(v[i])) S.text((a + b) / 2, y1 + 12, v[i], { z: 12, b: 600, f: t.text });
        i = j;
      }
    }
  });
  return true;
});
