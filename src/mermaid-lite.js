/**
 * Mermaid → declarative STG diagram spec, for the common subset that tutor
 * models reach for out of habit: `graph`/`flowchart` and `sequenceDiagram`.
 *
 * DeepSeek Harness shows Mermaid fences as plain code, so a tutor that writes
 * one leaves the learner reading arrows in monospace. Converting the subset
 * into the native flow/sequence layouts gives the same picture in the same
 * card style as every other teaching visual. Anything outside the subset
 * returns null and the fence stays code.
 *
 * Everything in the source is kept. Subgraphs, and conversations with branches,
 * loops or many messages, come back as a spec for the drawing engine; what is
 * too large for any picture stays code rather than losing its tail.
 *
 * Pure functions, no DOM.
 */

const MAX_NODES = 48;
const MAX_EDGES = 90;
// What the native sequence layout holds; the engine draws longer conversations.
const MAX_ACTORS = 5;
const MAX_MESSAGES = 12;

const ID = /^[\p{L}\p{N}_][\p{L}\p{N}_.$]*/u;
// Longest openers first so `((` is not read as `(`.
const SHAPES = [
  ['(((', ')))', 'accent'], ['((', '))', 'accent'], ['([', '])', null], ['[[', ']]', null], ['[(', ')]', 'info'],
  ['{{', '}}', 'warn'], ['[/', '/]', null], ['[\\', '\\]', null], ['[/', '\\]', null], ['[\\', '/]', null],
  ['>', ']', null], ['{', '}', 'warn'], ['(', ')', null], ['[', ']', null],
];

function cleanLabel(raw) {
  return String(raw ?? '')
    .replace(/^\s*["'`]+|["'`]+\s*$/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/#quot;/g, '"').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/#(\d+);/g, (whole, code) => String.fromCodePoint(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Read `Id`, `Id[label]`, `Id{label}`, `Id((label))` … at the start of `src`. */
function readNode(src) {
  const id = ID.exec(src);
  if (!id) return null;
  let rest = src.slice(id[0].length);
  let label = '';
  let tone = null;
  for (const [open, close, shapeTone] of SHAPES) {
    if (!rest.startsWith(open)) continue;
    let inner = rest.slice(open.length);
    let end;
    if (inner.trimStart().startsWith('"')) {
      const q = inner.indexOf('"');
      const q2 = inner.indexOf('"', q + 1);
      end = q2 < 0 ? -1 : inner.indexOf(close, q2 + 1);
    } else {
      end = inner.indexOf(close);
    }
    if (end < 0) continue;
    label = cleanLabel(inner.slice(0, end));
    tone = shapeTone;
    rest = inner.slice(end + close.length);
    break;
  }
  // `A@{ shape: diam, label: "Ready?" }`
  const about = /^@\{([^}]*)\}/.exec(rest);
  if (about) {
    label = cleanLabel(/\blabel\s*:\s*("[^"]*"|[^,]+)/.exec(about[1])?.[1]);
    if (/\bshape\s*:\s*"?(?:diam|decision|question|rhombus)/.test(about[1])) tone = 'warn';
    rest = rest.slice(about[0].length);
  }
  // `:::className` styling suffix.
  rest = rest.replace(/^:::[\w-]+/, '');
  return { id: id[0], label, tone, rest };
}

// `-- text -->`, `== text ==>`, `-. text .->` (label written inside the arrow).
const INLINE_LABEL_ARROW = /^(<)?(--|==|-\.)\s+(.+?)\s+(-{2,}>|={2,}>|\.-+>|-{3,}|={3,}|\.-+-)/;
// `-->`, `---`, `==>`, `-.->`, `--x`, `--o`, `<-->`, optionally followed by `|label|`.
const PLAIN_ARROW = /^(<)?(-{2,}|={2,}|-\.+-?)([>xo])?/;

function readArrow(src) {
  const trimmed = src.replace(/^\s+/, '');
  let m = INLINE_LABEL_ARROW.exec(trimmed);
  if (m) {
    return {
      label: cleanLabel(m[3]),
      dashed: m[2] === '-.',
      thick: m[2] === '==',
      cross: false,
      rest: trimmed.slice(m[0].length),
    };
  }
  m = PLAIN_ARROW.exec(trimmed);
  if (!m) return null;
  let rest = trimmed.slice(m[0].length);
  let label = '';
  const pipe = /^\s*\|([^|]*)\|/.exec(rest);
  if (pipe) { label = cleanLabel(pipe[1]); rest = rest.slice(pipe[0].length); }
  return { label, dashed: m[2].includes('.'), thick: m[2].startsWith('='), cross: m[3] === 'x', rest };
}

function readNodeGroup(src) {
  const nodes = [];
  let rest = src.replace(/^\s+/, '');
  for (;;) {
    const node = readNode(rest);
    if (!node) break;
    nodes.push(node);
    rest = node.rest.replace(/^\s+/, '');
    if (!rest.startsWith('&')) break;
    rest = rest.slice(1).replace(/^\s+/, '');
  }
  return { nodes, rest };
}

function flowchartToSpec(lines, header) {
  const dir = (/^(?:graph|flowchart)\s+(\w+)/i.exec(header)?.[1] || 'TD').toUpperCase();
  const nodes = new Map();
  const edges = [];
  const titles = new Map(); // subgraph id → title
  const inside = [];
  const touch = node => {
    const existing = nodes.get(node.id);
    // A node belongs to the subgraph that mentions it first.
    if (existing && inside.length && !existing.group && !edges.some(e => e.from === node.id || e.to === node.id)) existing.group = inside.at(-1);
    if (existing) {
      if (node.label && (!existing.label || existing.label === existing.id)) existing.label = node.label;
      if (node.tone && !existing.tone) existing.tone = node.tone;
      return existing;
    }
    const created = { id: node.id, label: node.label || node.id, ...(node.tone ? { tone: node.tone } : {}), ...(inside.length ? { group: inside.at(-1) } : {}) };
    nodes.set(node.id, created);
    return created;
  };
  for (const raw of lines) {
    const line = raw.trim().replace(/;$/, '');
    if (!line || line.startsWith('%%')) continue;
    const box = /^subgraph\b\s*(.*)$/i.exec(line);
    if (box) {
      const head = readNode(box[1]);
      const title = (head && !head.rest.trim() && head.label) || cleanLabel(box[1]) || ' ';
      if (head) titles.set(head.id, title);
      inside.push(title);
      continue;
    }
    if (/^end$/i.test(line)) { inside.pop(); continue; }
    if (/^(?:classDef|class|style|linkStyle|click|direction)\b/i.test(line)) continue;
    let group = readNodeGroup(line);
    if (!group.nodes.length) continue;
    let sources = group.nodes.map(touch).filter(Boolean);
    let rest = group.rest;
    while (rest) {
      const arrow = readArrow(rest);
      if (!arrow) break;
      group = readNodeGroup(arrow.rest);
      if (!group.nodes.length) break;
      const targets = group.nodes.map(touch).filter(Boolean);
      for (const from of sources) {
        for (const to of targets) {
          edges.push({
            from: from.id,
            to: to.id,
            ...(arrow.label ? { label: arrow.label } : {}),
            ...(arrow.dashed ? { dashed: true } : {}),
            ...(arrow.cross ? { tone: 'danger' } : arrow.thick ? { tone: 'accent' } : {}),
          });
        }
      }
      sources = targets;
      rest = group.rest;
    }
  }
  if (nodes.size < 2 || nodes.size > MAX_NODES || edges.length > MAX_EDGES) return null;
  for (const node of nodes.values()) if (titles.has(node.id) && node.label === node.id) node.label = titles.get(node.id);
  return {
    version: 1,
    type: 'diagram',
    layout: 'flow',
    summary: '',
    direction: dir === 'LR' || dir === 'RL' ? 'horizontal' : 'vertical',
    nodes: [...nodes.values()],
    edges,
  };
}

// Branches, loops, activity bars and dividers say when a message is sent, so they must be shown.
const FRAMED = /^\s*(?:loop|alt|else|opt|par|critical|break|activate)\b/im;
const MESSAGE = /^([^\s:>+-][^:]*?)\s*(-{1,2}>>|-{1,2}>|-{1,2}x|-{1,2}\))\s*([+-]?)\s*([^:]+?)\s*(?::\s*(.*))?$/;

function sequenceToSpec(lines) {
  const whole = () => ({ version: 1, type: 'diagram', summary: '', msc: lines.join('\n') });
  if (FRAMED.test(lines.join('\n'))) return whole();
  const actors = new Map();
  const messages = [];
  const actor = (id, label) => {
    const key = cleanLabel(id);
    if (!key) return null;
    if (!actors.has(key)) {
      actors.set(key, { id: key, label: cleanLabel(label) || key });
    } else if (label) {
      actors.get(key).label = cleanLabel(label);
    }
    return actors.get(key);
  };
  let pendingNote = '';
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('%%')) continue;
    let m = /^(participant|actor)\s+(.+?)(?:\s+as\s+(.+))?$/i.exec(line);
    if (m) { actor(m[2], m[3]); continue; }
    m = /^note\s+(?:left of|right of|over)\s+[^:]+:\s*(.+)$/i.exec(line);
    if (m) {
      const note = cleanLabel(m[1]);
      if (messages.length) messages[messages.length - 1].note = [messages[messages.length - 1].note, note].filter(Boolean).join('；');
      else pendingNote = note;
      continue;
    }
    if (/^(?:loop|alt|else|opt|par|and|critical|break|rect|end|autonumber|activate|deactivate|box|title|create|destroy)\b/i.test(line)) continue;
    m = MESSAGE.exec(line);
    if (!m) continue;
    const from = actor(m[1]);
    const to = actor(m[4]);
    if (!from || !to) continue;
    messages.push({
      from: from.id,
      to: to.id,
      label: cleanLabel(m[5] || ''),
      ...(m[2].startsWith('--') ? { dashed: true } : {}),
      ...(m[2].endsWith('x') ? { tone: 'danger' } : {}),
      ...(pendingNote && !messages.length ? { note: pendingNote } : {}),
    });
  }
  if (actors.size < 2 || !messages.length) return null;
  if (actors.size > MAX_ACTORS || messages.length > MAX_MESSAGES) return whole();
  return {
    version: 1,
    type: 'diagram',
    layout: 'sequence',
    summary: '',
    actors: [...actors.values()],
    messages,
  };
}

/**
 * Convert Mermaid source into a teaching-visual spec, or null when the
 * diagram kind is not supported. A `title` in Mermaid front matter or a
 * `%% title:` comment becomes the card title.
 */
export function mermaidToVisualSpec(source) {
  if (typeof source !== 'string' || source.length > 20000) return null;
  let text = source.replace(/\r\n?/g, '\n');
  let title = '';
  const front = /^\s*---\n([\s\S]*?)\n---\s*\n/.exec(text);
  if (front) {
    title = cleanLabel(/^\s*title\s*:\s*(.+)$/m.exec(front[1])?.[1] || '');
    text = text.slice(front[0].length);
  }
  const commentTitle = /^\s*%%\s*title\s*[:：]\s*(.+)$/im.exec(text);
  if (!title && commentTitle) title = cleanLabel(commentTitle[1]);
  const lines = text.split('\n');
  const headerIndex = lines.findIndex(line => line.trim() && !line.trim().startsWith('%%'));
  if (headerIndex < 0) return null;
  const header = lines[headerIndex].trim();
  const body = lines.slice(headerIndex + 1);
  let spec = null;
  if (/^(?:graph|flowchart)\b/i.test(header)) {
    // `graph TD; A-->B; B-->C` on one line.
    const inline = header.replace(/^(?:graph|flowchart)\s*\w*\s*;?/i, '');
    // A semicolon ends a statement unless it closes an entity such as `#quot;`.
    spec = flowchartToSpec([inline, ...body].flatMap(line => line.split(/(?<![#&]\w{1,8});/)), header);
  } else if (/^sequenceDiagram\b/i.test(header)) {
    spec = sequenceToSpec(body);
  }
  if (spec && title) spec.title = title;
  return spec;
}
