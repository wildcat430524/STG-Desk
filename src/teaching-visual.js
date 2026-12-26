import { validateSafeSvg } from './visual-svg.js';
import { lessonLayouts } from './lesson-layouts.js';
import { compileDiagram, compileDiagramSvg, inferDiagramLayout, normalizeDiagramSpec, normalizeDiagramSteps, resolveDiagramLayout } from './diagram-compiler.js';
import { clipText, pickText, parseLooseJson, findJsonEnd, hasUnsafeSvgContent, repairSvgMarkup, fallbackVisual } from './visual-repair.js';
import { mermaidToVisualSpec } from './mermaid-lite.js';
import { unfoldSpec, viewSpecs } from './named-spec.js';
import { diagramEngine, diagramEngineExpected, diagramEngineLanguage, diagramEngineRevision, loadDiagramEngine } from './diagram-engine.js';

/*
 * Teaching visuals arrive as `<!--stg-visual {JSON} -->` markers in tutor
 * replies and learning documents. Fast tutor models get the idea right and
 * the syntax slightly wrong, so everything here is forgiving about *form*
 * (marker spelling, fences, loose JSON, field aliases, missing summary) while
 * staying strict about *safety* (unsafe SVG is refused, never repaired).
 * A block that cannot be drawn but still carries words becomes a readable
 * `fallback` card instead of raw JSON in the reply.
 */

const VISUAL_TYPES = ['diagram', 'compare', 'steps', 'bars', 'draw', 'walkthrough', 'retell'];
const TYPE_ALIASES = {
  table: 'compare', comparison: 'compare', compare_table: 'compare', 'compare-table': 'compare', matrix: 'compare', versus: 'compare', vs: 'compare', contrast: 'compare',
  list: 'steps', step: 'steps', checklist: 'steps', procedure_list: 'steps',
  bar: 'bars', chart: 'bars', 'bar-chart': 'bars', barchart: 'bars', histogram: 'bars',
  svg: 'draw', drawing: 'draw', sketch: 'draw', figure: 'draw', picture: 'draw', illustration: 'draw',
  animation: 'walkthrough', stepper: 'walkthrough', 'step-by-step': 'walkthrough', walk: 'walkthrough', 'walk-through': 'walkthrough',
  recap: 'retell', retelling: 'retell', 'retell-compare': 'retell', reflection: 'retell',
};
const DEFAULT_TITLES = { diagram: '图解', compare: '对比', steps: '步骤', bars: '数据对比', draw: '示意图', walkthrough: '分步图解', retell: '复述对照' };
const TITLE_KEYS = ['title', 'name', 'heading', 'caption', 'topic'];
const SUMMARY_KEYS = ['summary', 'description', 'desc', 'subtitle', 'explanation', 'explain', 'intro'];
const TAKEAWAY_KEYS = ['takeaway', 'conclusion', 'insight', 'keyPoint', 'key_point', 'remember', 'tip'];
const MAX_BODY = 48000;
const MAX_TEXT = 200000;

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const firstArray = (obj, keys) => {
  for (const key of keys) if (Array.isArray(obj?.[key]) && obj[key].length) return obj[key];
  return null;
};

function resolveType(value) {
  const raw = String(value.type ?? '').trim().toLowerCase().replace(/\s+/g, '-');
  if (raw) {
    if (VISUAL_TYPES.includes(raw)) return raw;
    if (TYPE_ALIASES[raw] || TYPE_ALIASES[raw.replace(/-/g, '_')]) return TYPE_ALIASES[raw] || TYPE_ALIASES[raw.replace(/-/g, '_')];
    if (resolveDiagramLayout(raw)) return 'diagram';
    return null;
  }
  // No type: infer from the fields the tutor did write.
  if (typeof value.svg === 'string') return 'draw';
  if (value.yours || value.corrected) return 'retell';
  if (firstArray(value, ['columns', 'headers']) && firstArray(value, ['rows', 'aspects'])) return 'compare';
  if (resolveDiagramLayout(value.layout) || inferDiagramLayout(value)) return 'diagram';
  return null;
}

function baseFields(value, type, named = '') {
  const title = clipText(pickText(value, TITLE_KEYS), 100);
  const summary = clipText(pickText(value, SUMMARY_KEYS), 600);
  const alt = clipText(pickText(value, ['alt', 'aria', 'ariaLabel']), 300);
  const takeaway = clipText(pickText(value, TAKEAWAY_KEYS), 320);
  return {
    head: { version: 1, title: title || clipText(summary, 24) || clipText(named, 56) || DEFAULT_TITLES[type] || '图解', summary },
    alt,
    takeaway,
  };
}

/** A diagram that ended up with a single step keeps that sentence as text. */
function withSingleStep(head, takeaway, steps) {
  const say = steps?.length === 1 ? (steps[0].say || steps[0].detail || steps[0].label || '') : '';
  if (!say) return { head, takeaway };
  if (!head.summary) return { head: { ...head, summary: clipText(say, 600) }, takeaway };
  return { head, takeaway: takeaway || clipText(say, 320) };
}

function validateDiagram(value, fields) {
  const layoutWord = value.layout ?? (resolveDiagramLayout(value.type) ? value.type : undefined);
  const result = compileDiagram(layoutWord && !value.layout ? { ...value, layout: layoutWord } : value);
  if (!result) return null;
  const { spec, svg: compiled } = result;
  // The shared library deduplicates by kind and title. A generic title would
  // make unrelated untitled Mermaid diagrams replace each other on save.
  if (!pickText(value, TITLE_KEYS) && !fields.head.summary) {
    const nodes = [spec.nodes, spec.actors, spec.layers, spec.groups, spec.items].find(list => Array.isArray(list) && list.length);
    const labels = nodes?.map(node => node?.label).filter(Boolean) || [];
    const title = clipText(labels.join(' · '), 56);
    if (title) fields.head.title = title;
  }
  const steps = Array.isArray(spec.steps) ? spec.steps : null;
  const multi = steps && steps.length >= 2 ? steps : null;
  const checked = validateSafeSvg(compiled, multi ? { maxSteps: multi.length } : {});
  if (!checked.ok) return null;
  const { alt } = fields;
  if (multi && (checked.stepMarks.length || checked.hasSay)) {
    return {
      ...fields.head, type: 'walkthrough', layout: spec.layout,
      ...(alt ? { alt } : {}),
      ...(fields.takeaway ? { takeaway: fields.takeaway } : {}),
      steps: multi,
      svg: checked.svg,
    };
  }
  const { head, takeaway } = withSingleStep(fields.head, fields.takeaway, steps);
  return {
    ...head, type: 'draw', layout: spec.layout,
    ...(alt ? { alt } : {}),
    ...(takeaway ? { takeaway } : {}),
    svg: checked.svg,
  };
}

/** Hand-written SVG: refuse anything active, repair the rest, then validate strictly. */
function validateSvgVisual(value, fields, wantsSteps) {
  const raw = typeof value.svg === 'string' ? value.svg : (typeof value.content === 'string' && /<svg[\s>]/i.test(value.content) ? value.content : '');
  if (!raw.trim() || hasUnsafeSvgContent(raw)) return null;
  const steps = value.steps !== undefined ? normalizeDiagramSteps(value.steps) : null;
  const multi = steps && steps.length >= 2 ? steps : null;
  const repaired = repairSvgMarkup(raw, { maxSteps: multi ? multi.length : null });
  const checked = validateSafeSvg(repaired, multi ? { maxSteps: multi.length } : {});
  if (!checked.ok) return null;
  const { alt } = fields;
  // A walkthrough without step marks still works: one picture, captions step by step.
  if (multi && (wantsSteps || checked.stepMarks.length || checked.hasSay)) {
    return {
      ...fields.head, type: 'walkthrough',
      ...(alt ? { alt } : {}),
      ...(fields.takeaway ? { takeaway: fields.takeaway } : {}),
      steps: multi,
      svg: checked.svg,
    };
  }
  const { head, takeaway } = withSingleStep(fields.head, fields.takeaway, steps);
  return {
    ...head, type: 'draw',
    ...(alt ? { alt } : {}),
    ...(takeaway ? { takeaway } : {}),
    svg: checked.svg,
  };
}

/* ----------------------------------------------------------------------------
 * computed kinds
 * ------------------------------------------------------------------------- */
// Words and fields the layouts in this file and diagram-compiler.js own. Any
// other name asks the engine first, so {"tree":…} is never squeezed into a flow.
const CLASSIC_NAMES = new Set((
  'diagram compare steps bars draw walkthrough retell flow slots sequence layers concept trace timeline fractions numberline plot venn quadratic '
  + 'flowchart graph dag process chain workflow procedure path slot cells index indices sequencediagram interaction handshake protocol layer layered levels architecture '
  + 'nested scope scopes containment conceptmap map hub web groups group zones cluster clusters radial star table comparison comparetable versus vs contrast list step checklist '
  + 'bar chart barchart svg drawing sketch figure illustration animation stepper walk recap retelling reflection fraction '
  + 'nodes edges links arrows connections relations transitions vertices stages phases actors participants roles parties lanes messages msgs calls interactions exchanges '
  + 'tiers rings categories areas regions items array cuts ranges pointers columns headers rows aspects yours corrected values data elements concepts points '
  + 'version title summary takeaway alt type layout kind name heading caption topic description desc subtitle explanation explain intro conclusion insight keypoint remember tip lang theme '
  + 'direction variant slice center emphasis unit source highlights verdict').split(' '));
const plainName = name => String(name ?? '').trim().toLowerCase().replace(/[\s_\-·./]+/g, '');

/** Does this spec name something the classic layouts do not draw? */
function namesComputedKind(value) {
  const engine = diagramEngine();
  if (engine) {
    const [hit] = engine.readings(value);
    return Boolean(hit) && !CLASSIC_NAMES.has(plainName(hit.key))
      && (!hit.weak || !Object.keys(value).some(key => inferDiagramLayout({ [key]: value[key] })));
  }
  return [value.type, value.layout, value.kind].some(word => word && !CLASSIC_NAMES.has(plainName(word)))
    || Object.keys(value).some(key => value[key] && !CLASSIC_NAMES.has(plainName(key)));
}

/** Card for a picture the engine solved, laid out and drew from the tutor's data. */
function validateComputed(value, spec = null) {
  const made = diagramEngine()?.compileKind(spec || value);
  if (!made) return null;
  const written = value.steps === undefined ? null : normalizeDiagramSteps(value.steps);
  // The engine's steps change the picture. The tutor's own words replace its
  // captions when they line up, and caption a still picture otherwise.
  const steps = made.steps.length >= 2 ? (written?.length === made.steps.length ? made.steps.map((step, i) => ({ ...step, ...written[i] })) : made.steps)
    : written?.length >= 2 ? written : null;
  const checked = validateSafeSvg(made.svg, steps ? { maxSteps: steps.length } : {});
  if (!checked.ok) return null;
  const { head, alt, takeaway } = baseFields(value, 'diagram', made.title);
  return {
    ...head, type: steps ? 'walkthrough' : 'draw', layout: made.kind,
    ...(alt ? { alt } : {}),
    ...(takeaway ? { takeaway } : {}),
    ...(steps ? { steps } : {}),
    svg: checked.svg,
  };
}

const FULL = { groups: 9, members: 8, nodes: 14, edges: 20, slots: 12 };
/**
 * The same diagram for the engine. Flows, conversations and topics with their
 * companions are drawn there, with a small picture for what a label names; the
 * other native layouts go there only when they cannot hold everything. It is
 * built from the native reading, so every accepted spelling works alike.
 */
function engineSpec(value) {
  if (!isObject(value) || resolveType(value) !== 'diagram') return null;
  const spec = normalizeDiagramSpec(value.layout || !resolveDiagramLayout(value.type) ? value : { ...value, layout: value.type });
  if (!spec) return null;
  const { nodes = [], edges = [], groups = [], actors = [], messages = [], items = [], direction, steps } = spec;
  const shared = { ...(steps ? { steps } : {}), ...(direction ? { direction } : {}) };
  switch (spec.layout) {
    case 'flow':
      return { flowgraph: { nodes, edges: edges.length ? edges : nodes.slice(1).map((node, i) => ({ from: nodes[i].id, to: node.id })) }, ...shared };
    case 'concept': {
      if (!groups.length) return edges.length ? { flowgraph: { nodes, edges }, ...shared } : null;
      const all = groups.flatMap(group => group.nodes.map(node => ({ ...node, group: group.label })));
      const fits = groups.length <= FULL.groups && groups.every(group => group.nodes.length <= FULL.members) && nodes.length <= FULL.nodes && edges.length <= FULL.edges;
      return fits ? null : edges.length ? { flowgraph: { nodes: all, edges }, ...shared }
        : { kanban: Object.fromEntries(groups.map(group => [group.label, group.nodes.map(node => node.label)])), ...shared };
    }
    case 'sequence': return { msc: { actors, messages }, ...shared };
    case 'timeline': return { timeline: spec.rows, ...shared };
    // Levels with negative numbers are energies, not storeys.
    case 'layers': return isObject(value.levels) && Object.values(value.levels).length > 1 && Object.values(value.levels).every(v => typeof v === 'number' && v <= 0)
      ? { levels: value.levels, ...(value.jumps ? { jumps: value.jumps } : {}), ...shared } : null;
    // The picture with one row per step stays native; a still one is worked out in full.
    case 'fractions': return steps ? null : { fraction: spec.rows };
    case 'numberline': return steps || spec.rows.length > 1 ? null : { interval: spec.rows[0] };
    case 'venn': return steps ? null : { venn3: Object.fromEntries(spec.venn ?? spec.data) };
    case 'plot': return steps || !spec.quadratic ? null : { parabola: spec.quadratic };
    case 'slots': return items.length > FULL.slots && !steps && !items.some(item => Object.keys(item).some(key => !['id', 'label'].includes(key)))
      && !['cuts', 'ranges', 'pointers', 'links', 'altAxis'].some(key => spec[key]?.length) ? { cells: items.map(item => item.label) } : null;
    default: return null;
  }
}

/** Stand-in shown for the moment the engine script needs to arrive. */
function pendingVisual(value) {
  const { head } = baseFields(value, 'diagram');
  return { ...head, type: 'pending' };
}

/* ----------------------------------------------------------------------------
 * compare
 * ------------------------------------------------------------------------- */
const ASPECT_KEYS = ['aspect', 'dimension', 'label', 'name', 'key', 'feature', 'item', 'criterion', 'attribute', 'property', 'topic', 'title', '维度', '方面', '项目', '对比项'];
const ROW_VALUE_KEYS = ['values', 'cells', 'data', 'cols', 'columns', 'items'];

function cellText(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return clipText(value, 240);
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (Array.isArray(value)) return clipText(value.map(cellText).filter(Boolean).join('、'), 240);
  if (isObject(value)) return clipText(pickText(value, ['text', 'label', 'value', 'content', 'detail', 'desc']), 240);
  return '';
}

function normColumn(col) {
  if (typeof col === 'string' || typeof col === 'number') return { label: clipText(String(col), 80) };
  if (!isObject(col)) return { label: '' };
  const label = clipText(pickText(col, ['label', 'title', 'name', 'header', 'text', 'key']), 80);
  const sub = clipText(pickText(col, ['sub', 'subtitle', 'desc', 'description', 'note']), 120);
  const tone = typeof col.tone === 'string' ? col.tone.trim().slice(0, 20) : '';
  const values = firstArray(col, ['values', 'items', 'cells', 'data']);
  return { label, ...(sub ? { sub } : {}), ...(tone ? { tone } : {}), ...(values ? { _values: values } : {}) };
}

function compareRows(value, cols) {
  const rowsRaw = firstArray(value, ['rows', 'items', 'data', 'entries', 'body', 'aspects', 'dimensions']) || [];
  let aspectHeader = clipText(pickText(value, ['aspectHeader', 'aspect_header', 'rowHeader', 'cornerLabel']), 40);
  let columns = cols;
  const rows = [];

  // Column-major: each column carries its own values; rows (or aspects) are just names.
  if (cols.some(col => col._values)) {
    const aspects = (firstArray(value, ['aspects', 'dimensions', 'rows']) || []).map(cellText);
    const count = Math.max(aspects.length, ...cols.map(col => col._values?.length || 0));
    for (let ri = 0; ri < count; ri++) rows.push({ aspect: aspects[ri] || '', values: cols.map(col => cellText(col._values?.[ri])) });
    return { aspectHeader, columns, rows };
  }

  const arrays = rowsRaw.filter(Array.isArray);
  if (arrays.length && arrays.length >= rowsRaw.length / 2) {
    const longest = Math.max(...arrays.map(row => row.length));
    // Rows as long as the header list: the first header names the aspect column.
    if (longest <= cols.length && cols.length >= 2) {
      aspectHeader = aspectHeader || cols[0].label;
      columns = cols.slice(1);
    }
    for (const row of arrays) rows.push({ aspect: cellText(row[0]), values: columns.map((_, ci) => cellText(row[ci + 1])) });
    return { aspectHeader, columns, rows };
  }

  const objects = rowsRaw.filter(isObject);
  const labels = cols.map(col => col.label);
  const keyed = objects.length && objects.filter(row => labels.filter(label => label && row[label] !== undefined).length >= Math.max(1, Math.ceil(labels.length / 2))).length >= objects.length / 2;
  if (keyed && labels[0] && objects.every(row => typeof row[labels[0]] === 'string' || typeof row[labels[0]] === 'number') && !objects.some(row => ROW_VALUE_KEYS.some(key => Array.isArray(row[key])))) {
    // {"维度":"资源","进程":"…","线程":"…"}: the first column holds the aspect.
    const aspectKeyIsColumn = !ASPECT_KEYS.some(key => !labels.includes(key) && objects.every(row => row[key] !== undefined));
    if (aspectKeyIsColumn) {
      aspectHeader = aspectHeader || labels[0];
      columns = cols.slice(1);
      for (const row of objects) rows.push({ aspect: cellText(row[labels[0]]), values: columns.map(col => cellText(row[col.label])) });
      return { aspectHeader, columns, rows };
    }
  }
  for (const row of objects) {
    const valuesArr = ROW_VALUE_KEYS.map(key => row[key]).find(Array.isArray);
    const aspect = cellText(pickText(row, ASPECT_KEYS));
    const values = valuesArr ? columns.map((_, ci) => cellText(valuesArr[ci])) : columns.map(col => cellText(row[col.label]));
    rows.push({ aspect, values });
  }
  return { aspectHeader, columns, rows };
}

function validateCompare(value, fields) {
  let colsRaw = firstArray(value, ['columns', 'headers', 'header', 'cols', 'options', 'subjects', 'targets']);
  const rowsRaw = firstArray(value, ['rows', 'items', 'data', 'entries', 'body']);
  if (!colsRaw && rowsRaw) {
    // No header list: take it from a header row, or from the keys of keyed rows.
    if (Array.isArray(rowsRaw[0])) {
      colsRaw = rowsRaw[0];
      value = { ...value, rows: rowsRaw.slice(1) };
    } else if (isObject(rowsRaw[0])) {
      const aspectKey = ASPECT_KEYS.find(key => rowsRaw[0][key] !== undefined);
      colsRaw = Object.keys(rowsRaw[0]).filter(key => key !== aspectKey && !ROW_VALUE_KEYS.includes(key) && !['tone', 'id'].includes(key));
    }
  }
  if (!colsRaw) return null;
  const cols = colsRaw.map(normColumn);
  let { aspectHeader, columns, rows } = compareRows(value, cols);
  columns = columns.map(({ _values, ...col }) => ({ ...col, label: col.label || '—' }));
  rows = rows.filter(row => row.values.some(Boolean) || row.aspect).slice(0, 60);
  if (!columns.length || !rows.length || (columns.length < 2 && rows.length < 2)) return null;
  // Wide, short tables read better turned on their side.
  if (columns.length > 4 && rows.length < columns.length && rows.length <= 4) {
    const turned = columns.map((col, ci) => ({ aspect: col.label, values: rows.map(row => row.values[ci] || '') }));
    columns = rows.map(row => ({ label: clipText(row.aspect, 80) || '—' }));
    rows = turned;
    aspectHeader = '';
  }
  columns = columns.slice(0, 12);
  rows = rows.map(row => ({ aspect: clipText(row.aspect, 80), values: columns.map((_, ci) => row.values[ci] || '') }));
  return {
    ...fields.head, type: 'compare',
    ...(aspectHeader ? { aspectHeader } : {}),
    columns,
    rows,
    ...(fields.takeaway ? { takeaway: fields.takeaway } : {}),
  };
}

/* ----------------------------------------------------------------------------
 * steps / bars
 * ------------------------------------------------------------------------- */
function listItem(item) {
  if (typeof item === 'string' || typeof item === 'number') {
    const text = clipText(String(item), 400);
    const m = /^(.{1,24}?)[：:]\s*(.+)$/.exec(text);
    return m ? { label: m[1].trim(), detail: m[2].trim() } : { label: clipText(text, 80), detail: [...text].length > 80 ? text : '' };
  }
  if (!isObject(item)) return null;
  let label = clipText(pickText(item, ['label', 'title', 'name', 'heading', 'step']), 80);
  let detail = clipText(pickText(item, ['detail', 'desc', 'description', 'text', 'content', 'say', 'explain', 'note']), 400);
  if (!label && detail) {
    label = clipText(detail, 40);
    if ([...detail].length <= 40) detail = '';
  }
  return label ? { label, detail } : null;
}

function validateList(value, fields, type) {
  const named = type === 'bars' && ['items', 'bars', 'data', 'values'].map(key => value[key]).find(isObject);
  const raw = named ? Object.entries(named) : firstArray(value, type === 'steps' ? ['items', 'steps', 'list', 'points'] : ['items', 'bars', 'data', 'values']);
  if (!raw || raw.length < 2 || raw.length > 12) return null;
  const items = [];
  for (let entry of raw) {
    if (type === 'bars' && Array.isArray(entry)) entry = { label: entry[0], value: entry[1], detail: entry[2] };
    const item = listItem(entry);
    if (!item) return null;
    if (type === 'bars') {
      const n = entry?.value;
      if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 1e12) return null;
      item.value = n;
    }
    items.push(item);
  }
  if (type === 'bars') {
    const unit = clipText(pickText(value, ['unit', 'units']), 40);
    const source = clipText(pickText(value, ['source', 'sources', 'from']), 200);
    if (!unit || !source) return null;
    return { ...fields.head, type, unit, source, items };
  }
  return { ...fields.head, type, items };
}

/* ----------------------------------------------------------------------------
 * retell
 * ------------------------------------------------------------------------- */
const VERDICTS = {
  exact: 'exact', correct: 'exact', right: 'exact', perfect: 'exact', accurate: 'exact', mastered: 'exact', pass: 'exact', full: 'exact',
  'right-with-gap': 'right-with-gap', partial: 'right-with-gap', gap: 'right-with-gap', incomplete: 'right-with-gap', mostly: 'right-with-gap',
  almost: 'right-with-gap', 'partially-correct': 'right-with-gap', 'mostly-right': 'right-with-gap', 'right-but-gap': 'right-with-gap',
  misconception: 'misconception', wrong: 'misconception', incorrect: 'misconception', error: 'misconception', mistake: 'misconception',
  misunderstanding: 'misconception', 'misconceived': 'misconception', fail: 'misconception',
};

function resolvePanelSvg(panel) {
  if (typeof panel.svg === 'string' && panel.svg.trim()) {
    if (hasUnsafeSvgContent(panel.svg)) return null;
    return repairSvgMarkup(panel.svg, { maxSteps: 0 });
  }
  const spec = unfoldSpec(isObject(panel.diagram) ? panel.diagram : panel);
  const redrawn = engineSpec(spec), computed = from => diagramEngine()?.compileKind(from, { still: true })?.svg;
  return (namesComputedKind(spec) && computed(spec)) || (redrawn && computed(redrawn)) || compileDiagramSvg(spec, { compactPanel: true }) || computed(spec);
}

function validatePanel(panel, fallbackTitle) {
  if (typeof panel === 'string' && /<svg[\s>]/i.test(panel)) panel = { svg: panel };
  if (!isObject(panel)) return null;
  const rawSvg = resolvePanelSvg(panel);
  if (!rawSvg) return null;
  const checked = validateSafeSvg(rawSvg);
  if (!checked.ok) return null;
  const alt = clipText(pickText(panel, ['alt']), 300);
  return { title: clipText(pickText(panel, ['title', 'label', 'name']), 100) || fallbackTitle, ...(alt ? { alt } : {}), svg: checked.svg };
}

// In a pair of parallel chains, distinguish the one changed assertion.
// Do not infer errors from free-form paraphrases or from unrelated graphs.
function contrastChains(left, right) {
  const a = left?.nodes, b = right?.nodes;
  if (![left, right].every(p => Array.isArray(p?.nodes) && (!p.layout || p.layout === 'flow')
    && !p.svg && !p.edges && !p.diagram && !p.links)) return [left, right];
  if (a.length !== b.length || a.length < 2 || a.length > 12) return [left, right];
  const label = n => typeof n === 'string' ? n : n?.label;
  const changed = a.map((n, i) => label(n) !== label(b[i]) ? i : -1).filter(i => i >= 0);
  if (changed.length !== 1) return [left, right];
  return [left, right].map((panel, side) => ({
    ...panel,
    nodes: panel.nodes.map((n, i) => {
      if (i !== changed[0] || !label(n) || n.tone || n.color) return n;
      const node = typeof n === 'string' ? { label: n } : n;
      return { ...node, tone: side ? 'ok' : 'warn', emphasis: true };
    }),
  }));
}

function validateRetell(value, fields) {
  const pick = keys => keys.map(key => value[key]).find(panel => panel !== undefined && panel !== null);
  const verdictKey = String(value.verdict ?? value.result ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-');
  const original = pick(['yours', 'your', 'mine', 'learner', 'student', 'user', 'before', 'original']);
  const revision = pick(['corrected', 'correct', 'fixed', 'after', 'expert', 'answer', 'reference', 'model']);
  const [yoursRaw, correctedRaw] = VERDICTS[verdictKey] === 'exact'
    ? [original, revision] : contrastChains(original, revision);
  const yours = validatePanel(yoursRaw, '你讲的模型');
  if (!yours) return null;
  const corrected = correctedRaw ? validatePanel(correctedRaw, '修正后的模型') : null;
  const verdict = VERDICTS[verdictKey] || (corrected ? 'right-with-gap' : 'exact');
  const highlightsRaw = firstArray(value, ['highlights', 'points', 'notes', 'feedback']) || [];
  const highlights = highlightsRaw
    .map(item => clipText(typeof item === 'string' ? item : pickText(item, ['text', 'label', 'note', 'content']), 180))
    .filter(Boolean)
    .slice(0, 6);
  return {
    ...fields.head, type: 'retell', verdict,
    ...(highlights.length ? { highlights } : {}),
    yours,
    ...(corrected ? { corrected } : {}),
    ...(fields.takeaway ? { takeaway: fields.takeaway } : {}),
  };
}

/**
 * Validate one tutor-written visual into a safe, normalized card payload, or
 * null. Deliberately data-only: no scripts, external URLs, foreignObject HTML
 * or generated code ever reach the UI; unknown fields are dropped.
 */
export function validateTeachingVisual(written) {
  if (!isObject(written)) return null;
  if (Array.isArray(written.views) || Array.isArray(written.联图)) {
    const pair = viewSpecs(written);
    if (!pair) return null;
    const panels = pair.map(validateSingle);
    if (panels.some(v => !v?.svg || !['draw', 'walkthrough'].includes(v.type))
      || panels[0].svg === panels[1].svg) return null;
    const { head, takeaway } = baseFields(written, 'diagram');
    return { ...head, type: 'views', title: clipText(pickText(written, TITLE_KEYS), 100),
      panels, shared: Object.hasOwn(written, 'data'), ...(takeaway ? { takeaway } : {}) };
  }
  return validateSingle(written);
}

function validateSingle(written) {
  const value = unfoldSpec(written);
  const named = namesComputedKind(value);
  if (named) {
    const picture = validateComputed(value);
    if (picture) return picture;
  }
  const redrawn = engineSpec(value);
  return (redrawn && validateComputed(value, redrawn)) || validateClassic(value)
    // A bar chart without its unit and source stays refused.
    || (named || resolveType(value) === 'bars' ? null : validateComputed(value));
}

function validateClassic(value) {
  const type = resolveType(value);
  if (!type) return null;
  const fields = baseFields(value, type);
  switch (type) {
    case 'diagram': return validateDiagram(value, fields);
    case 'compare': return validateCompare(value, fields);
    case 'steps':
    case 'bars': return validateList(value, fields, type);
    case 'draw': return validateSvgVisual(value, fields, false);
    case 'walkthrough': return validateSvgVisual(value, fields, true);
    case 'retell': return validateRetell(value, fields);
    default: return null;
  }
}

/* ----------------------------------------------------------------------------
 * Finding visual blocks in text
 * ------------------------------------------------------------------------- */
const OPEN_SOURCE = '<!--[ \\t]*stg[-_ ]?visual\\b';
const HAS_OPEN = new RegExp(OPEN_SOURCE, 'i');
const openPattern = () => new RegExp(OPEN_SOURCE, 'gi');
// The start of a marker still being typed at the very end of a streaming answer.
const PARTIAL_OPEN_TAIL = /<!--[ \t]*(?:s(?:t(?:g(?:[-_ ]?(?:v(?:i(?:s(?:u(?:a(?:l)?)?)?)?)?)?)?)?)?)?$/i;

const ENGINE_MERMAID = /^\s*(?:---\n[\s\S]*?\n---\s*)?(?:%%.*\n\s*)*(?:pie|gantt|journey|stateDiagram|classDiagram|erDiagram|mindmap|timeline|quadrantChart|gitGraph|xychart|sankey|packet|kanban|radar|treemap)/i;
/** Is this block one that only the drawing engine, still on its way, can draw? */
function awaitsEngine(value, body, format) {
  if (!diagramEngineExpected()) return false;
  if (format === 'mermaid') return value ? namesComputedKind(value) || Boolean(engineSpec(value)) : ENGINE_MERMAID.test(body);
  if (!isObject(value)) return false;
  if (namesComputedKind(value)) return format !== 'json' || Boolean(pickText(value, ['title']));
  if (format === 'json') return false;
  const type = resolveType(value);
  const panels = type === 'retell' ? Object.values(value).filter(isObject).map(panel => isObject(panel.diagram) ? panel.diagram : panel) : [];
  return panels.some(namesComputedKind) || Boolean(engineSpec(value)) || (type !== 'bars' && !validateClassic(value));
}

/** Start fetching the engine while the tutor is still writing a diagram that needs it. */
function anticipateEngine(partial) {
  if (!diagramEngineExpected()) return;
  if (ENGINE_MERMAID.test(partial)) return void loadDiagramEngine();
  let depth = 0, string = -1, word = null, wantsValue = false;
  for (let i = 0; i < partial.length; i++) {
    const c = partial[i];
    if (string >= 0) {
      if (c === '\\') i++;
      else if (c === '"') {
        word = depth === 1 ? partial.slice(string + 1, i) : null; string = -1;
        if (wantsValue && word && !CLASSIC_NAMES.has(plainName(word))) return void loadDiagramEngine();
        wantsValue = false;
      }
    } else if (c === '"') string = i;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') depth--;
    else if (c === ':' && word !== null) {
      if (!CLASSIC_NAMES.has(plainName(word))) return void loadDiagramEngine();
      wantsValue = /^(?:type|layout|kind)$/i.test(word); word = null;
    }
  }
}

// Completed blocks are immutable. Reuse their identity across streaming
// updates and keep JSON examples, diagram markers and Mermaid in separate keys.
const resolveCache = new Map();
let resolvedWith = '', resolvedIn = '';
function dropOutdated() {
  const revision = diagramEngineRevision(), language = diagramEngineLanguage();
  if (revision === resolvedWith) return;
  // A finished picture stays the same object, so its card keeps its current step.
  for (const [key, data] of resolveCache) if (language !== resolvedIn || !data || data.type === 'pending' || data.type === 'fallback') resolveCache.delete(key);
  resolvedWith = revision; resolvedIn = language;
}

function resolveBody(body, format = 'marker') {
  if (typeof body !== 'string' || !body.trim() || body.length > MAX_BODY) return null;
  dropOutdated();
  const key = format + ':' + body;
  if (resolveCache.has(key)) return resolveCache.get(key);
  let data = null;
  try {
    const written = format === 'mermaid' ? mermaidToVisualSpec(body) ?? diagramEngine()?.mermaidSpec(body) : parseLooseJson(body);
    // An ordinary JSON listing is judged as it was written: its "steps" or "links" are data, not a picture.
    const value = format === 'json' ? written : unfoldSpec(written);
    if (awaitsEngine(value, body, format)) {
      void loadDiagramEngine();
      // A json block may be ordinary code, so it stays in view until the engine knows better.
      if (format !== 'json') data = pendingVisual(isObject(value) ? value : {});
    }
    if (!data && value && (format !== 'json' || looksLikeVisualJson(value))) data = validateTeachingVisual(value);
    if (!data && format === 'marker') data = fallbackVisual(value ?? body);
  } catch { data = null; }
  if (resolveCache.size >= 64) resolveCache.delete(resolveCache.keys().next().value);
  resolveCache.set(key, data);
  return data;
}

/**
 * Read one marker whose opener ends at `from`. The JSON value is matched
 * string-aware, so a `-->` inside a label never ends it early. Returns
 * `{ end, body, closed }`; with `final`, a balanced JSON value whose `-->`
 * was forgotten still counts as complete.
 */
function readMarker(text, from, { final = false } = {}) {
  let p = from;
  while (p < text.length && /[\s:：]/.test(text[p])) p++;
  if (text.startsWith('-->', p)) return { end: p + 3, body: '', closed: true };
  // During streaming, no closing comment means there is nothing to
  // parse yet. Avoid re-scanning a growing JSON value on every token.
  if (!final && text.indexOf('-->', p) < 0) return { end: text.length, body: null, closed: false };
  const jsonEnd = text[p] === '{' || text[p] === '[' ? findJsonEnd(text, p, MAX_BODY + 2000) : -1;
  if (jsonEnd > 0) {
    let q = jsonEnd;
    while (q < text.length && /\s/.test(text[q])) q++;
    if (text.startsWith('-->', q)) return { end: q + 3, body: text.slice(p, jsonEnd), closed: true };
    const close = text.indexOf('-->', jsonEnd);
    if (close >= 0 && close - jsonEnd <= 80 && !text.slice(jsonEnd, close).includes('<!--')) {
      return { end: close + 3, body: text.slice(p, jsonEnd), closed: true };
    }
    return final ? { end: jsonEnd, body: text.slice(p, jsonEnd), closed: true } : { end: text.length, body: null, closed: false };
  }
  // Unbalanced JSON: trust a `-->` on its own line first, then the first one.
  const lineClose = /\r?\n[ \t]*-->/g;
  lineClose.lastIndex = p;
  const onLine = lineClose.exec(text);
  for (const close of [onLine ? onLine.index + onLine[0].length - 3 : -1, text.indexOf('-->', p)]) {
    if (close >= 0 && !text.slice(p, close).includes('<!--')) return { end: close + 3, body: text.slice(p, close).trim(), closed: true };
  }
  // A finished answer cut off mid-marker (e.g. at the token limit): let loose JSON repair try the rest.
  if (final && (text[p] === '{' || text[p] === '[')) return { end: text.length, body: text.slice(p), closed: true };
  return { end: text.length, body: null, closed: false };
}

function fenceRanges(text) {
  const ranges = [];
  let open = null;
  let pos = 0;
  while (pos <= text.length) {
    const nl = text.indexOf('\n', pos);
    const lineEnd = nl < 0 ? text.length : nl;
    const line = text.slice(pos, lineEnd).replace(/\r$/, '');
    const m = /^[ \t]*(`{3,}|~{3,})(.*)$/.exec(line);
    if (m) {
      if (!open) {
        if (!(m[1][0] === '`' && m[2].includes('`'))) {
          open = { start: pos, fence: m[1], lang: normalizeFenceLang(m[2].trim().split(/\s+/)[0] || ''), contentStart: nl < 0 ? text.length : nl + 1 };
        }
      } else if (m[1][0] === open.fence[0] && m[1].length >= open.fence.length && !m[2].trim()) {
        ranges.push({ ...open, contentEnd: pos, end: lineEnd, closed: true });
        open = null;
      }
    }
    if (nl < 0) break;
    pos = nl + 1;
  }
  if (open) ranges.push({ ...open, contentEnd: text.length, end: text.length, closed: false });
  return ranges;
}

function scanMarkers(text, ranges, { chat = false, final = false } = {}) {
  const found = [];
  let cursor = 0, rangeIndex = 0;
  for (const m of text.matchAll(openPattern())) {
    const start = m.index;
    while (rangeIndex < ranges.length && ranges[rangeIndex].end <= start) rangeIndex++;
    if (start < cursor || ranges[rangeIndex]?.start <= start) continue;
    const before = text.slice(text.lastIndexOf('\n', start - 1) + 1, start);
    // Documents keep the strict own-line rule; chat also takes inline markers outside `code`.
    if (!chat && !/^ {0,3}$/.test(before)) continue;
    if (chat && ((before.match(/`+/g)?.length || 0) % 2 === 1 || /^(?: {4}|\t)/.test(before))) continue;
    const marker = readMarker(text, start + m[0].length, { final });
    found.push({ start, ...marker });
    cursor = marker.end;
  }
  return found;
}

function normalizeFenceLang(lang) {
  return String(lang ?? '').trim().toLowerCase().replace(/^[{.]+|[}]+$/g, '');
}

const VISUAL_FENCE_LANGS = new Set(['stg-visual', 'stgvisual', 'stg_visual', 'stg', 'visual', 'teaching-visual', 'diagram']);
const WRAPPER_FENCE_LANGS = new Set(['html', 'xml', 'htm', 'markdown', 'md', 'text', 'txt', 'plain', 'plaintext']);
const JSON_FENCE_LANGS = new Set(['json', 'json5', 'jsonc']);
/** Fence languages a tutor reply may wrap a visual in (the chat hides those code blocks). */
export const VISUAL_FENCE_LANGUAGES = Object.freeze([...VISUAL_FENCE_LANGS, ...WRAPPER_FENCE_LANGS, ...JSON_FENCE_LANGS, 'mermaid']);
// json and mermaid blocks are ordinary content outside tutor sessions, so only tutors' are converted.
const TUTOR_ONLY_FENCE = lang => JSON_FENCE_LANGS.has(lang) || lang === 'mermaid';

export function isVisualFenceLanguage(lang, { tutor = false } = {}) {
  const key = normalizeFenceLang(lang);
  return VISUAL_FENCE_LANGUAGES.includes(key) && (tutor || !TUTOR_ONLY_FENCE(key));
}

/** Body of the single marker that makes up all of `code`, else null. */
function soleMarkerBody(code) {
  const m = new RegExp(`^\\s*${OPEN_SOURCE}`, 'i').exec(code);
  if (!m) return null;
  const marker = readMarker(code, m[0].length, { final: true });
  if (!marker.closed || marker.body === null || code.slice(marker.end).trim()) return null;
  return marker.body;
}

function looksLikeVisualJson(value) {
  if (!isObject(value) || !pickText(value, ['title'])) return false;
  // These common application fields do not identify a teaching figure.
  // Keep JSON records verbatim unless the author explicitly marks a diagram.
  if (!value.type && !value.layout && !value.kind &&
      ['views', 'revision', 'scene', 'phase', 'gradient', 'merge', 'shares', 'alignment', 'composition', 'easing'].some(k => Object.hasOwn(value, k))) return false;
  const type = String(value.type ?? '').trim().toLowerCase();
  if (Array.isArray(value.quadratic) || lessonLayouts.some(key => Array.isArray(value[key]))) return true;
  // {"title":"Song","chord":"C"} is a record; a picture brings a list, a table or a formula.
  if (namesComputedKind(value)) {
    const rich = Object.entries(value).some(([k, v]) => k !== 'title' && k !== 'summary' && (typeof v === 'string' ? v.trim().length > 4 : v !== null && typeof v === 'object'));
    return rich && Boolean(diagramEngine()) && Object.keys(value).length <= 7;
  }
  const known = VISUAL_TYPES.includes(type) || TYPE_ALIASES[type] || resolveDiagramLayout(type) || resolveDiagramLayout(value.layout);
  return Boolean(known) && ['nodes', 'edges', 'actors', 'participants', 'messages', 'layers', 'groups', 'items', 'columns', 'rows', 'svg', 'yours', 'steps', 'data'].some(key => value[key] !== undefined);
}

/**
 * The visual a fenced code block stands for, or null when it is ordinary
 * code: visual languages always count, html/markdown/text only when the block
 * is exactly one marker. In tutor sessions json with a clear visual signature
 * counts too, and mermaid flowcharts / sequence diagrams are converted.
 */
export function resolveFenceVisual(lang, code, { tutor = false } = {}) {
  const key = normalizeFenceLang(lang);
  const body = String(code ?? '').trim();
  if (!body || body.length > MAX_BODY || !isVisualFenceLanguage(key, { tutor })) return null;
  if (key === 'mermaid') return resolveBody(body, 'mermaid');
  if (VISUAL_FENCE_LANGS.has(key)) return resolveBody(soleMarkerBody(body) ?? body);
  if (WRAPPER_FENCE_LANGS.has(key)) {
    const inner = soleMarkerBody(body);
    return inner === null ? null : resolveBody(inner);
  }
  if (JSON_FENCE_LANGS.has(key)) return resolveBody(body, 'json');
  return null;
}

/** While a fence is still streaming: does it already look like it will become a visual? */
export function fenceLooksLikeVisual(lang, code, { tutor = false } = {}) {
  const key = normalizeFenceLang(lang);
  const body = String(code ?? '');
  if (!isVisualFenceLanguage(key, { tutor })) return false;
  if (VISUAL_FENCE_LANGS.has(key) || key === 'mermaid') {
    anticipateEngine(body);
    return true;
  }
  if (WRAPPER_FENCE_LANGS.has(key)) return new RegExp(`^\\s*${OPEN_SOURCE}`, 'i').test(body);
  if (JSON_FENCE_LANGS.has(key)) return /"title"\s*:/.test(body) && /"(?:layout|nodes|actors|participants|messages|layers|groups|columns|yours|plot|quadratic|timeline|trace|numberline|fractions|venn)"\s*:/.test(body);
  return false;
}

// The editor keeps every code fence editable. Only explicit diagram languages
// receive a preview next to the code. In particular JSON and HTML stay examples.
export function documentFenceVisual(lang, code) {
  const key = normalizeFenceLang(lang);
  if (key !== 'mermaid' && !VISUAL_FENCE_LANGS.has(key)) return null;
  return resolveFenceVisual(key, code, { tutor: true });
}

/** Extract and mask in a single pass so the UI never hides more cards than it displays. */
export function extractVisualsFromText(text, { chat = false, final = true, pendingText = '图解生成中…', placeholder = null } = {}) {
  const visuals = [];
  if (typeof text !== 'string' || text.length > MAX_TEXT || (
    !HAS_OPEN.test(text) && !((chat || placeholder) && /(?:`{3,}|~{3,})/.test(text)) && (final || !PARTIAL_OPEN_TAIL.test(text))
  )) return { cleanedText: typeof text === 'string' ? text : '', visuals };

  const ranges = fenceRanges(text);
  const blocks = scanMarkers(text, ranges, { chat, final });
  if (chat || placeholder) {
    for (const range of ranges) {
      if (isVisualFenceLanguage(range.lang, { tutor: true })) blocks.push(range);
    }
    blocks.sort((a, b) => a.start - b.start);
  }
  let cursor = 0, cleanedText = '';
  for (const block of blocks) {
    if (visuals.length >= 6) break;
    if (block.start < cursor) continue;
    const code = block.fence ? text.slice(block.contentStart, block.contentEnd) : null;
    if (!block.closed && !final) {
      if (!block.fence) anticipateEngine(text.slice(block.start));
      if (!block.fence || fenceLooksLikeVisual(block.lang, code, { tutor: true })) {
        return { cleanedText: cleanedText + text.slice(cursor, block.start) + pendingText, visuals };
      }
      continue;
    }
    if (!block.closed) continue;
    const item = !block.fence ? resolveBody(block.body)
      : chat ? resolveFenceVisual(block.lang, code, { tutor: true }) : documentFenceVisual(block.lang, code);
    // A non-visual code example or a marker without usable text stays readable.
    if (!item) continue;
    cleanedText += text.slice(cursor, block.start);
    if (placeholder) cleanedText += placeholder(visuals.length);
    visuals.push(item);
    cursor = block.end;
  }
  let tail = text.slice(cursor);
  if (!final && ranges.at(-1)?.closed !== false && PARTIAL_OPEN_TAIL.test(tail)) {
    const before = tail.slice(tail.lastIndexOf('\n') + 1);
    if ((before.match(/`+/g)?.length || 0) % 2 === 0) tail = tail.replace(PARTIAL_OPEN_TAIL, pendingText);
  }
  return { cleanedText: cleanedText + tail, visuals };
}

/** The shared model store requires a non-empty summary even for shorthand diagrams. */
export function visualBookmarkPayload(data) {
  if (!data || !['draw', 'walkthrough', 'retell'].includes(data.type)) return null;
  const panel = data.type === 'retell' ? data.corrected || data.yours : data;
  return {
    kind: data.type, title: data.title,
    summary: data.summary || data.takeaway || panel.alt || data.title,
    alt: panel.alt || '', takeaway: data.takeaway || '', svg: panel.svg,
    ...(data.type === 'walkthrough' ? { steps: data.steps } : {}),
  };
}
