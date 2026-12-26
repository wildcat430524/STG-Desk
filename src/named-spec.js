/*
 * "name": data — {"compare":[…]}, {"概念图":{…}}, {"retell":{…}}.
 * Every computed kind is written as its name with its data, so tutors write the
 * native cards that way too. This turns such a spec into the fields the native
 * cards have always had; anything else passes through untouched.
 */
const NAMES = new Map(Object.entries({
  compare: 'compare comparison comparetable table versus vs contrast 对比 对比表 比较 比较表 表格',
  concept: 'concept conceptmap hub 概念 概念图 关系网 中心图',
  layers: 'layers layer architecture 分层 分层图 层次 层次图 架构 架构图',
  slots: 'slots slot 切片 索引 下标',
  trace: 'trace tracetable 变量追踪 变量表 追踪表 执行过程',
  retell: 'retell recap 复述 复述对照',
  flow: 'flow flowchart process chain workflow 流程 流程图',
  edges: 'edges links',
  steps: 'steps 步骤 清单',
}).flatMap(([id, words]) => words.split(' ').map(word => [word, id])));
const plain = name => String(name).trim().toLowerCase().replace(/[\s_\-·./]+/g, '');
const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const isWord = value => typeof value === 'string' || typeof value === 'number';
const has = (value, ...keys) => keys.some(key => value[key] !== undefined);
const listOf = value => (Array.isArray(value) ? value : value === undefined || value === null || value === '' ? [] : [value]);

const ARROW = /\s*(?:-{1,2}>|=+>|→|⇒|➜|⟶)\s*/;
/** "A->B->C; B->D: no" → [["A","B"],["B","C"],["B","D","no"]], or null when a part has no arrow. */
export function linksOf(text) {
  const out = [];
  for (const part of String(text).split(/\s*[;；\n]\s*/).filter(Boolean)) {
    const said = /^(.*?)\s*[:：]\s*([^:：]*)$/.exec(part), body = said && ARROW.test(said[1]) ? said[1] : part, ends = body.split(ARROW);
    if (ends.length < 2 || ends.some(end => !end.trim())) return null;
    for (let i = 1; i < ends.length; i++) out.push([ends[i - 1].trim(), ends[i].trim(), ...(body !== part && i === ends.length - 1 ? [said[2]] : [])]);
  }
  return out.length ? out : null;
}

const UNFOLD = {
  compare(data, rest) {
    if (Array.isArray(data)) {
      if (data.every(isWord)) return has(rest, 'rows', 'items', 'data', 'aspects') ? { columns: data } : null;
      return { [data.every(item => isObject(item) && has(item, 'values', 'cells')) ? 'columns' : 'rows']: data };
    }
    if (!isObject(data)) return null;
    if (has(data, 'columns', 'rows', 'headers', 'items')) return data;
    const names = Object.keys(data), all = Object.values(data);
    if (names.length < 2) return null;
    if (all.every(Array.isArray)) return { columns: names.map((label, i) => ({ label, values: all[i] })) };
    if (!all.every(isObject)) return null;
    const aspects = [...new Set(all.flatMap(item => Object.keys(item)))];
    return { columns: names, rows: aspects.map(aspect => [aspect, ...all.map(item => item[aspect] ?? '')]) };
  },
  concept(data) {
    if (typeof data === 'string') return linksOf(data) && { layout: 'concept', edges: linksOf(data) };
    if (Array.isArray(data))
      return { layout: 'concept', ...(data.length > 1 && data.every(item => Array.isArray(item) && item.length > 1)
        ? { groups: data.map(([label, ...nodes]) => ({ label, nodes: nodes.flat() })) } : { nodes: data }) };
    if (!isObject(data)) return null;
    if (has(data, 'nodes', 'groups', 'edges', 'concepts', 'center', 'zones', 'clusters')) return { layout: 'concept', ...data };
    const parts = Object.entries(data);
    if (parts.length === 1) return { layout: 'concept', nodes: [parts[0][0], ...(isObject(parts[0][1]) ? Object.keys(parts[0][1]) : listOf(parts[0][1]))] };
    return { layout: 'concept', groups: parts.map(([label, nodes]) => ({ label, nodes: isObject(nodes) ? Object.keys(nodes) : listOf(nodes) })) };
  },
  layers(data) {
    const layer = (label, more) => (more.length > 1 ? { label, parts: more } : { label, ...(more.length ? { sub: String(more[0]) } : {}) });
    if (Array.isArray(data)) return { layers: data.map(item => (Array.isArray(item) ? layer(String(item[0] ?? ''), item.slice(1).flat()) : item)) };
    if (!isObject(data)) return null;
    return has(data, 'layers', 'levels', 'tiers', 'items', 'nodes') ? { layout: 'layers', ...data }
      : { layers: Object.entries(data).map(([label, more]) => layer(label, listOf(more))) };
  },
  slots: data => (isObject(data) ? { layout: 'slots', ...data } : null),
  trace(data) {
    if (isObject(data)) return has(data, 'rows', 'columns', 'headers') ? { trace: [...(data.columns || data.headers ? [data.columns || data.headers] : []), ...listOf(data.rows)] } : null;
    if (!Array.isArray(data) || !data.length || !data.every(isObject)) return Array.isArray(data) ? { trace: data } : null;
    const names = [...new Set(data.flatMap(row => Object.keys(row)))];
    return { trace: [names, ...data.map(row => names.map(name => row[name] ?? ''))] };
  },
  retell: data => (isObject(data) ? { type: 'retell', ...data } : null),
  flow(data) {
    if (typeof data === 'string') return linksOf(data) && { edges: linksOf(data) };
    if (Array.isArray(data)) {
      if (data.every(item => typeof item === 'string' && ARROW.test(item)) && linksOf(data.join('\n'))) return { edges: linksOf(data.join('\n')) };
      return data.length && data.every(item => Array.isArray(item) && item.length > 1) ? { edges: data } : { nodes: data };
    }
    if (!isObject(data)) return null;
    return has(data, 'nodes', 'edges', 'links', 'steps') ? data
      : { edges: Object.entries(data).flatMap(([from, to]) => (isObject(to) ? Object.entries(to).map(([end, label]) => [from, end, label]) : listOf(to).map(end => [from, end]))) };
  },
  edges: data => (typeof data === 'string' && linksOf(data) ? { edges: linksOf(data) } : null),
  steps: (data, rest) => (Array.isArray(data) && data.length > 1 && !has(rest, 'type', 'layout', 'kind', 'svg') && Object.keys(rest).every(key => CARD.has(plain(key)))
    ? { type: 'steps', items: data } : null),
};
const CARD = new Set('version title name heading caption topic summary description desc subtitle explanation explain intro takeaway conclusion insight keypoint remember tip alt aria arialabel lang theme'.split(' '));
const PANELS = ['yours', 'corrected'];

/**
 * Two representations of one question. A shared input is given just once:
 * {views:['hist','box'],data:[…]} or {views:[{kind:'bst',find:3},'heap'],data:[…]}.
 * Different inputs use two complete, independent specs. No recursive groups,
 * raw markup, expression interpolation or implicit copying of answers.
 */
export function viewSpecs(value) {
  const list = value.views ?? value.联图;
  if (!Array.isArray(list) || list.length !== 2) return null;
  const shared = Object.hasOwn(value, 'data');
  const specs = [];
  for (const entry of list) {
    const spec = typeof entry === 'string' ? { kind: entry } : entry;
    if (!isObject(spec) || has(spec, 'views', '联图', 'svg', 'yours', 'corrected', 'retell')) return null;
    if (!shared) {
      if (typeof entry === 'string') return null;
      specs.push(spec);
      continue;
    }
    const { kind, ...opts } = spec;
    if (typeof kind !== 'string' || !kind.trim() || kind.length > 60 ||
        has(opts, kind, 'type', 'layout', 'data') || CARD.has(plain(kind)) || kind in Object.prototype) return null;
    specs.push({ [kind]: value.data, ...opts });
  }
  return specs;
}

/** The same visual in the fields the native cards read. */
export function unfoldSpec(value) {
  if (isObject(value) && !has(value, 'type', 'layout', 'kind', 'slots', 'items', 'slice', 'dotarray', 'cuts', 'pointers')
    && typeof value.array === 'string' && /^\s*\d{1,2}\s*[x×]\s*\d{1,2}\s*$/i.test(value.array)) {
    const { array, ...rest } = value;
    if (Object.keys(rest).every(k => CARD.has(plain(k)))) return { ...rest, dotarray: array };
  }
  if (!isObject(value)) return value;
  let spec = value;
  for (const key of Object.keys(value)) {
    const id = NAMES.get(plain(key));
    if (!id) continue;
    const { [key]: data, ...rest } = value, made = UNFOLD[id](data, rest);
    if (!made) continue;
    spec = { ...(id === 'compare' ? { type: 'compare' } : {}), ...made, ...rest };
    break;
  }
  // A retelling often gives its two pictures as bare lists.
  if (PANELS.some(key => Array.isArray(spec[key]) || (typeof spec[key] === 'string' && ARROW.test(spec[key]))))
    spec = { ...spec, ...Object.fromEntries(PANELS.filter(key => spec[key] !== undefined && !isObject(spec[key])).map(key => [key, UNFOLD.flow(spec[key]) || spec[key]])) };
  return spec;
}
