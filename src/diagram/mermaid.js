/**
 * Mermaid sources other than flowcharts and sequence diagrams, read into the
 * same data the tutor would write by hand. A tutor that falls back to Mermaid
 * then still gets a picture, without being taught anything new.
 */
import { tr } from './core.js';

const clean = s => String(s ?? '')
  .trim()
  .replace(/^["'`]+|["'`]+$/g, '')
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<\/?[a-z][^>]*>/gi, '')
  .replace(/&quot;|#quot;/g, '"')
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ')
  .trim();
const cells = s => [...String(s).matchAll(/"([^"]*)"|([^,]+)/g)].map(m => clean(m[1] ?? m[2])).filter(Boolean);
const inside = s => /[[{](.*)[\]}]/.exec(s)?.[1] ?? '';
const titleOf = lines => {
  const i = lines.findIndex(l => /^\s*title\b/i.test(l));
  return i < 0 ? '' : clean(lines.splice(i, 1)[0].replace(/^\s*title\s*:?/i, ''));
};

function pie(lines, head) {
  const inline = /\btitle\s+(.+)$/i.exec(head)?.[1], title = clean(inline) || titleOf(lines), pie = {};
  for (const l of lines) { const m = /^\s*"([^"]+)"\s*:\s*([\d.]+)/.exec(l); if (m) pie[m[1]] = Number(m[2]); }
  return Object.keys(pie).length ? { title, pie } : null;
}

/* Tasks are "Name : done, id, 2026-01-05, 7d"; any part but the last may be missing. */
function gantt(lines) {
  const title = titleOf(lines), tasks = [], ids = new Map();
  let group = '', last = null;
  const DAY = 864e5, UNIT = { ms: 1 / DAY, s: 1 / 86400, m: 1 / 1440, h: 1 / 24, d: 1, w: 7, M: 30, y: 365 },
    date = s => (/^\d{4}-\d\d?-\d\d?/.test(s) ? Date.parse(`${s.slice(0, 10)}T00:00:00Z`) / DAY : null),
    iso = n => new Date(n * DAY).toISOString().slice(0, 10);
  for (const l of lines) {
    const s = /^\s*section\s+(.+)$/i.exec(l);
    if (s) { group = clean(s[1]); continue; }
    if (/^\s*(dateFormat|axisFormat|excludes|includes|todayMarker|tickInterval|weekday|weekend|inclusiveEndDates|click|%%)/i.test(
        l
      ))
      continue;
    const m = /^\s*(.+?)\s*:\s*(.+)$/.exec(l);
    if (!m) continue;
    const parts = m[2].split(',').map(q => q.trim()).filter(q => q && !/^(done|active|crit|milestone|vert)$/i.test(q));
    if (!parts.length) continue;
    const span = parts.pop(), from = parts.pop() ?? '', after = /^after\s+(.+)$/i.exec(from),
      known = after ? Math.max(...after[1].split(/\s+/).map(k => ids.get(k)?.end ?? -Infinity)) : date(from);
    const start = Number.isFinite(known) && known !== null ? known : last?.end ?? 0,
      len = /^([\d.]+)\s*(ms|[smhdwMy])$/.exec(span),
      end = len ? start + Number(len[1]) * UNIT[len[2]] : date(span) ?? start + 1,
      id = after || date(from) !== null ? parts.pop() : from || parts.pop();
    last = { name: clean(m[1]), start, end, group };
    if (id) ids.set(id, last);
    tasks.push(last);
  }
  if (!tasks.length) return null;
  const real = tasks[0].start > 3650, zero = Math.min(...tasks.map(t => t.start)),
    whole = tasks.every(t => Number.isInteger(t.start) && Number.isInteger(t.end));
  return {
    title,
    gantt: tasks.map(t => (real && whole
      ? [t.name, iso(t.start), iso(Math.max(t.start, t.end - 1)), ...(t.group ? [t.group] : [])]
      : [t.name, t.start - zero, t.end - t.start, ...(t.group ? [t.group] : [])]))
  };
}

function state(lines) {
  const title = titleOf(lines), names = new Map(), edges = [], accept = [];
  let start = '';
  const name = k => names.get(k) || k;
  for (const l of lines) {
    const m = /^\s*state\s+"([^"]+)"\s+as\s+(\S+)/i.exec(l)
      || (/^\s*(\w+)\s*:\s*(.+)$/.exec(l) && !/-->/.test(l) ? [0, /:\s*(.+)$/.exec(l)[1], /^\s*(\w+)/.exec(l)[1]]
        : null);
    if (m) names.set(m[2], clean(m[1]));
  }
  for (const l of lines) {
    const m = /^\s*(\[\*\]|[^\s:]+)\s*-->\s*(\[\*\]|[^\s:]+)\s*(?::\s*(.+))?$/.exec(l);
    if (!m) continue;
    if (m[1] === '[*]')
      start ||= name(m[2]);
    else if (m[2] === '[*]') accept.push(name(m[1])); else edges.push([name(m[1]), name(m[2]), clean(m[3])]);
  }
  return edges.length ? { title, automaton: edges, ...(start ? { start } : {}), ...(accept.length ? { accept } : {}) }
    : null;
}

function classes(lines) {
  const title = titleOf(lines), box = {}, relations = [];
  let open = null;
  const at = k => (box[k] ||= []), id = k => clean(k).replace(/~([^~]*)~/g, '<$1>').replace(/\[".*"\]$/, '');
  for (const l of lines) {
    const s = l.trim();
    if (!s || /^(direction|note|click|style|classDef|link|callback|namespace|%%)/i.test(s)) continue;
    if (open) { if (s.startsWith('}')) open = null; else if (!/^<</.test(s)) at(open).push(s); continue; }
    let m = /^class\s+([^\s{[]+)[^{]*(\{)?(.*)$/.exec(s);
    if (m) {
      const k = id(m[1]);
      at(k);
      if (m[2] && !m[3].includes('}'))
        open = k;
      else if (m[2]) at(k).push(...m[3].replace('}', '').split(';').map(q => q.trim()).filter(Boolean));
      continue;
    }
    m = /^(\S+)\s*(?:"[^"]*"\s*)?(<\|--|--\|>|<\|\.\.|\.\.\|>|\*--|--\*|o--|--o|<--|-->|<\.\.|\.\.>|--|\.\.)\s*(?:"[^"]*"\s*)?(\S+?)\s*(?::\s*(.+))?$/.exec(
      s
    );
    if (m) {
      const back = /^(<--|<\.\.|--\*|--o)$/.test(m[2]),
        arrow = { '<--': '-->', '<..': '-->', '--*': '*--', '--o': 'o--', '..>': '-->', '..': '--' }[m[2]] || m[2],
        a = id(back ? m[3] : m[1]), b = id(back ? m[1] : m[3]);
      at(a);
      at(b);
      relations.push(`${a} ${arrow} ${b}${m[4] ? ` : ${clean(m[4])}` : ''}`);
      continue;
    }
    m = /^([^\s:]+)\s*:\s*(.+)$/.exec(s);
    if (m) at(id(m[1])).push(clean(m[2]));
  }
  return Object.keys(box).length ? { title, class: box, relations } : null;
}

function er(lines) {
  const title = titleOf(lines), box = {}, relations = [];
  let open = null;
  const many = s => (/[{}]/.test(s) ? 'N' : '1');
  for (const l of lines) {
    const s = l.trim();
    if (!s || /^(direction|style|classDef|%%)/i.test(s)) continue;
    if (open) {
      if (s.startsWith('}'))
        open = null;
      else {
        const [type, field, ...key] = s.split(/\s+/);
        box[open].push(`${/PK/.test(key.join()) ? 'PK ' : /FK/.test(key.join()) ? 'FK ' : ''}${field || type}`);
      }
      continue;
    }
    let m = /^("[^"]+"|\S+)\s+([|}o{]{2})(?:--|\.\.)([|}o{]{2})\s+("[^"]+"|\S+)\s*(?::\s*(.+))?$/.exec(s);
    if (m) {
      const [a, b] = [clean(m[1]), clean(m[4])];
      box[a] ||= [];
      box[b] ||= [];
      relations.push([a, b, `${many(m[2])}:${many(m[3])}`, clean(m[5])]);
      continue;
    }
    m = /^("[^"]+"|[^\s{]+)\s*(\{)?\s*(\})?$/.exec(s);
    if (m) { box[clean(m[1])] ||= []; if (m[2] && !m[3]) open = clean(m[1]); }
  }
  return Object.keys(box).length ? { title, er: box, relations } : null;
}

/** Indented lines → { label, children }. */
function outline(lines, read) {
  const root = { children: [] }, stack = [[-1, root]];
  for (const l of lines) {
    if (!l.trim() || /^\s*(:::|%%)/.test(l)) continue;
    const depth = /^\s*/.exec(l)[0].replace(/\t/g, '    ').length, node = read(l.trim());
    if (!node) continue;
    while (stack.length > 1 && stack.at(-1)[0] >= depth) stack.pop();
    const at = stack.at(-1)[1];
    (at.children ||= []).push(node);
    stack.push([depth, node]);
  }
  return root.children;
}
const mindmap = lines => {
  const top = outline(lines, s => (/^icon|^::icon/.test(s) ? null
    : {
        label: clean(/^[^([{)>]*(?:\(\(|\{\{|\)\)|\)|\(|\[)+"?(.*?)"?(?:\)\)|\}\}|\(\(|\(|\)|\])+$/.exec(s)?.[1] ?? s)
      }));
  return top.length ? { mindmap: top[0] } : null;
};
const treemap = lines => {
  const top = outline(lines, s => {
      const m = /^"?([^":]+)"?\s*(?::\s*([\d.,]+))?/.exec(s);
      return m ? { label: clean(m[1]), ...(m[2] ? { value: Number(m[2].replace(/,/g, '')) } : {}) } : null;
    }),
    flat = (n, out) => {
      if (n.value) out[n.label] = n.value;
      (n.children || []).forEach(c => flat(c, out));
      return out;
    },
    all = flat({ children: top }, {});
  return Object.keys(all).length ? { treemap: all } : null;
};

function timeline(lines) {
  const title = titleOf(lines), out = [];
  for (const l of lines) {
    if (/^\s*section\b/i.test(l)) continue;
    const p = l.split(/\s+:\s+|^\s*:\s+/).map(clean).filter(Boolean);
    if (!p.length) continue;
    if (/^\s*:/.test(l) && out.length) out.at(-1)[1] += `；${p.join('；')}`; else out.push([p[0], p.slice(1).join('；')]);
  }
  return out.length ? { title, timeline: out } : null;
}

function quadrant(lines) {
  const title = titleOf(lines), items = [], names = ['', '', '', ''];
  let x = null, y = null;
  for (const l of lines) {
    let m = /^\s*([xy])-axis\s+(.+)$/i.exec(l);
    if (m) {
      const ends = m[2].split(/\s*-->\s*/).map(clean), v = ends.length > 1 ? ends : ends[0];
      if (/x/i.test(m[1])) x = v; else y = v;
      continue;
    }
    m = /^\s*quadrant-([1-4])\s+(.+)$/i.exec(l);
    if (m) { names[m[1] - 1] = clean(m[2]); continue; }
    m = /^\s*(.+?)\s*:\s*\[\s*([\d.]+)\s*,\s*([\d.]+)\s*\]/.exec(l);
    if (m) items.push([clean(m[1].replace(/:::.*$/, '')), Number(m[2]), Number(m[3])]);
  }
  return items.length || names.some(Boolean)
    ? {
        title, quadrant: { ...(x ? { x } : {}), ...(y ? { y } : {}), items }, ...(names.some(Boolean) ? { names } : {})
      }
    : null;
}

function xychart(lines) {
  const title = titleOf(lines), bars = [], lineRows = [];
  let labels = [], unit = '';
  for (const l of lines) {
    let m = /^\s*x-axis\s+(.+)$/i.exec(l);
    if (m) { labels = cells(inside(m[1])); continue; }
    m = /^\s*y-axis\s+"?([^"[\d]+)"?/i.exec(l);
    if (m) { unit = clean(m[1]); continue; }
    m = /^\s*(bar|line)\s+(?:"([^"]+)"\s*)?\[(.+)\]/i.exec(l);
    if (m) (/bar/i.test(m[1]) ? bars : lineRows).push([clean(m[2]), m[3].split(',').map(Number)]);
  }
  const rows = bars.length ? bars : lineRows;
  if (!rows.length) return null;
  const names = labels.length ? labels : rows[0][1].map((_, i) => String(i + 1)), many = rows.length > 1;
  return {
    title,
    [bars.length ? 'columns' : 'lines']: many
      ? [['', ...rows.map((r, i) => r[0] || String(i + 1))], ...names.map((n, i) => [n, ...rows.map(r => r[1][i])])]
      : Object.fromEntries(names.map((n, i) => [n, rows[0][1][i]])),
    ...(unit ? { unit } : {})
  };
}

const sankey = lines => {
  const rows = lines.map(l => cells(l))
    .filter(r => r.length === 3 && Number.isFinite(Number(r[2])))
    .map(r => [r[0], r[1], Number(r[2])]);
  return rows.length ? { sankey: rows } : null;
};
const packet = lines => {
  const title = titleOf(lines),
    rows = lines.map(l => /^\s*(?:(\d+)(?:\s*-\s*(\d+))?|\+(\d+))\s*:\s*(.+)$/.exec(l))
      .filter(Boolean)
      .map(m => [clean(m[4]), m[3] ? Number(m[3]) : Number(m[2] ?? m[1]) - Number(m[1]) + 1]);
  return rows.length ? { title, packet: rows } : null;
};
const kanban = lines => {
  const top = outline(lines, s => ({ label: clean(/\[(.+)\]/.exec(s)?.[1] ?? s.replace(/@\{.*$/, '')) })),
    out = Object.fromEntries(top.map(c => [c.label, (c.children || []).map(q => q.label)]));
  return top.length ? { kanban: out } : null;
};
function radar(lines) {
  const title = titleOf(lines), labels = [], keys = [], out = {};
  for (const l of lines) {
    let m = /^\s*axis\s+(.+)$/i.exec(l);
    if (m) {
      for (const q of m[1].matchAll(/([\w一-龥]+)(?:\s*\["?([^\]"]+)"?\])?/g)) {
        keys.push(q[1]);
        labels.push(clean(q[2] ?? q[1]));
      }
      continue;
    }
    m = /^\s*curve\s+([\w一-龥]+)(?:\s*\["?([^\]"]+)"?\])?\s*\{(.+)\}/i.exec(l);
    if (m) {
      const v = m[3].split(',').map(q => q.trim()),
        named = v.every(q => /:/.test(q)) ? Object.fromEntries(v.map(q => q.split(':').map(z => z.trim()))) : null;
      out[clean(m[2] ?? m[1])] = named ? keys.map(k => Number(named[k])) : v.map(Number);
    }
  }
  return labels.length && Object.keys(out).length ? { title, radar: out, labels } : null;
}

const git = lines => ({
  git: lines.map(l => l.trim()
    .replace(/^commit\b.*?(?:id|tag)\s*:\s*"([^"]+)".*$/i, 'commit $1')
    .replace(/^(merge\s+\S+).*$/i, '$1'))
    .filter(l => l && !/^%%/.test(l))
});
function journey(lines) {
  const title = titleOf(lines), tasks = [];
  let section = '';
  for (const row of lines) {
    if (!row.trim()) continue;
    const group = /^\s*section\s+(.+)$/i.exec(row);
    if (group) { section = clean(group[1]); continue; }
    const task = /^\s*([^:]+?)\s*:\s*([1-5])\s*(?::\s*([^:]*))?\s*$/.exec(row);
    if (!task) return null;
    tasks.push([clean(task[1]), Number(task[2]), clean(task[3]), section]);
  }
  return tasks.length ? { title, journey: tasks } : null;
}
const READ = [
  [/^journey\b/i, journey, '体验曲线', 'Journey'],
  [/^pie\b/i, pie, '占比', 'Shares'], [/^gantt\b/i, gantt, '计划安排', 'Plan'], [/^stateDiagram/i, state, '状态变化', 'States'],
  [/^classDiagram/i, classes, '类的关系', 'Classes'], [/^erDiagram/i, er, '数据关系', 'Data model'],
  [/^mindmap\b/i, mindmap, '思维导图', 'Mind map'], [/^timeline\b/i, timeline, '时间线', 'Timeline'],
  [/^quadrantChart/i, quadrant, '四象限', 'Quadrants'], [/^gitGraph/i, git, '分支历史', 'Branches'],
  [/^xychart/i, xychart, '数据对比', 'Data'], [/^sankey/i, sankey, '流向', 'Flows'],
  [/^packet/i, packet, '报文格式', 'Packet format'], [/^kanban/i, kanban, '看板', 'Board'],
  [/^radar/i, radar, '多维对比', 'Profile'], [/^treemap/i, treemap, '构成', 'Composition'],
];

/** A spec for one Mermaid source, or null when its kind is not covered. */
export function mermaidSpec(source) {
  let text = String(source ?? '').replace(/\r\n?/g, '\n'), title = '';
  const front = /^\s*---\n([\s\S]*?)\n---\s*\n/.exec(text);
  if (front) { title = clean(/^\s*title\s*:\s*(.+)$/m.exec(front[1])?.[1]); text = text.slice(front[0].length); }
  const lines = text.split('\n').filter(l => !/^\s*%%/.test(l)), at = lines.findIndex(l => l.trim());
  if (at < 0) return null;
  const head = lines[at].trim(), [, read, zh, en] = READ.find(([name]) => name.test(head)) || [];
  if (!read) return null;
  const spec = read(lines.slice(at + 1), head);
  if (!spec) return null;
  return { ...spec, title: title || spec.title || tr(zh, en) };
}
