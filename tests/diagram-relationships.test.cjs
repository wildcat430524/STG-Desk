const { before, test } = require('node:test');
const assert = require('node:assert/strict');

let draw, engine, api;
before(async () => {
  engine = await (await import('../src/diagram-engine.js')).loadDiagramEngine();
  api = await import('../src/teaching-visual.js');
  draw = api.validateTeachingVisual;
});
const words = spec => draw(spec).svg.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const probe = card => JSON.parse(/data-vp="([^"]+)"/.exec(card.svg)[1].replaceAll('&quot;', '"').replaceAll('&amp;', '&'));

test('paired views share only explicit input, keep both timelines and round-trip as a single marker', () => {
  const data = [5, 3, 8, 2, 4, 6, 9];
  const query = { views: ['bst', { kind: 'bst', find: 4 }], data };
  const pair = draw(query);
  assert.equal(pair.type, 'views');
  assert.equal(pair.shared, true);
  assert.deepEqual(pair.panels, [draw({ bst: data }), draw({ bst: data, find: 4 })]);
  assert.deepEqual(pair.panels.map(v => v.steps.length), [7, 3]);
  const text = 'A\n<!--stg-visual ' + JSON.stringify(query) + ' -->\nB';
  const extract = () => api.extractVisualsFromText(text).visuals;
  assert.deepEqual(extract(), [pair]);
  assert.equal(extract()[0], extract()[0]);
  assert.deepEqual(data, [5, 3, 8, 2, 4, 6, 9]);

  const paired = draw({ views: ['box', 'hist'], data: [10, 2, 3, 5, 4, 1, 40] });
  const probes = paired.panels.map(probe);
  assert.equal(probes[0][3], 'rank');
  assert.equal(probes[1][3], 'rank');
  assert.ok(probes.every(p => p[1].at(-1)[2].includes('40')));
  assert.equal(draw({ views: [{ box: [1, 2, 3, 9] }, { hist: [4, 2, 3, 5] }] }).shared, false);
  assert.equal(draw({ 联图: ['直方图', '箱线图'], data: [1, 2, 4, 7, 9] }).panels.length, 2);
  for (const spec of [
    { views: ['hist'] }, { views: ['hist', 'box'], data: [1, 2, 3] },
    { views: ['hist', 'hist'], data }, { views: [{ bst: data }, query] },
    { views: [{ svg: '<svg viewBox="0 0 5 5"></svg>' }, { bst: data }] },
    { views: ['__proto__', 'hist'], data }, { views: ['fn', 'fn', 'fn'], data: 'x' },
  ]) assert.equal(draw(spec), null);
});

test('derivatives use a point, never a second curve or a line through a cusp', () => {
  assert.match(words({ derivative: ['x^2', 1] }), /f′\(1\) = 2 ÷ 1 = 2/);
  assert.match(words({ derivative: ['x^2', -2] }), /切线斜率 −4/);
  assert.match(words({ derivative: ['x^2', 0] }), /切线斜率 0/);
  assert.match(words({ derivative: { fn: 'x^2', at: 3 } }), /f′\(x\) = 2x/);
  for (const spec of [
    { derivative: ['abs(x)', 0] }, { tangent: ['abs(x)', 0] },
    { derivative: ['sqrt(x)', -1] }, { derivative: ['x^2', 1], at: 4 },
    { derivative: ['x^2', 2], domain: [4, 6] }, { projectile: { v: -20 }, angle: 45 }
  ]) assert.equal(draw(spec), null, JSON.stringify(spec));
});

test('real counts, denominators and reference intervals are respected', () => {
  const count = words({ bayes: { prior: '1%', sens: '90%', specificity: '91%' } });
  assert.match(count, /90 ÷ 981 = 9.2%/);
  assert.match(words({ bayes: [0.01, 0.9, 0.09], total: 1000 }), /89.1/);
  assert.equal(draw({ bayes: [0, 0, 0] }), null);
  assert.equal(draw({ bayes: [0.25, '110%', 0.1] }), null);
  assert.equal(draw({ normal: [0, 1], shade: [2, 1] }), null);
  assert.match(words({ normal: [0, 1], shade: [0, null] }), /0\.5/);
  assert.equal(draw({ hist: [1, 2, 10], width: 1e-12 }), null);
  assert.equal(draw({ markov: [[0.8, 0.4], [0.3, 0.7]] }), null);
  assert.match(words({ markov: [[0.8, 0.2], [0.4, 0.6]] }), /66\.7%.*33\.3%/);
  const paradox = words({ simpson: { X: [9, 10, 80, 100], Y: [30, 100, 2, 10] } });
  assert.match(paradox, /39\/110 35\.5%.*82\/110 74\.5%/);
  assert.match(paradox, /反转/);
  assert.doesNotMatch(words({ simpson: { X: [9, 10, 8, 10], Y: [3, 10, 2, 10] } }), /反转/);
  assert.equal(draw({ simpson: { X: [9, 0, 8, 10], Y: [3, 10, 2, 10] } }), null);
  const [, points, initial,, mode] = probe(draw({ normal: [0, 1] }));
  assert.equal(mode, 'area');
  assert.match(points[initial][2], /50%/);
  assert.equal(points.length, 75);
});

test('algorithm traces retain the final pass and distinguish omitted from explicit reverse bounds', () => {
  assert.match(words({ pyslice: 'ABCDEFGH[-2::-2]' }), /GECA/);
  assert.match(words({ pyslice: 'ABCDE[::-1]' }), /EDCBA/);
  assert.match(words({ pyslice: 'ABCDE[:-1:-1]' }), /长度 0/);
  assert.equal(draw({ pyslice: 'abc[::0]' }), null);
  assert.equal(draw({ array: '3x4' }).layout, 'dotarray');
  assert.match(words({ barmodel: '小明有 3 个，小红是他的 2 倍' }), /2 × 3 = 6/);
  assert.match(words({ maxsubarray: [-9, -2, -8] }), /\[1, 2\) = −2/);
  assert.match(words({ inversions: [3, 3, 1] }), /1 \+ 1 \+ 0 = 2/);
  assert.match(words({ rainwater: [3, 0, 2, 0, 4] }), /总水量 7/);
  assert.match(words({ histrect: [2, 1, 5, 6, 2, 3] }), /2 × 5 = 10/);
  assert.equal(draw({ merge: [[2, 1], [3, 4]] }), null);
  assert.equal(draw({ knapsack: [[0.5, 2]], cap: 3 }), null);
  assert.match(words({ knapsack: [[2, 3]], cap: 0 }), /最大价值 0/);
  const walk = draw({ quicksort: Array.from({ length: 12 }, (_, i) => 12 - i) });
  assert.equal(walk.steps.length, 12);
  assert.equal(walk.steps.at(-1).say, '1 2 3 4 5 6 7 8 9 10 11 12');
  assert.ok(Buffer.byteLength(walk.svg) < 20000);
});

test('moving a diagram uses the original barriers, optimum and physical events', () => {
  const [, pools, selected, , waterMode] = probe(draw({ rainwater: [3, 0, 2, 0, 4] }));
  assert.equal(waterMode, 'pool');
  assert.deepEqual(pools[selected].slice(2), ['min(3, 4) − 0 = 3', 0, 4]);
  assert.deepEqual(probe(draw({ rainwater: [3, 3, 0, 3, 3] }))[1][2].slice(3), [1, 3]);
  const [, spans, best, , mode] = probe(draw({ histrect: [2, 1, 5, 6, 2, 3] }));
  assert.equal(mode, 'span');
  assert.equal(spans[best][4] - spans[best][3], 2 * (spans[1][0] - spans[0][0]));
  const card = draw({ knapsack: [['A', 2, 3], ['B', 3, 4], ['C', 4, 8], ['D', 5, 8]], cap: 9 });
  const [, rows, cap, , packMode] = probe(card);
  assert.equal(packMode, 'pack');
  assert.equal(cap, 9);
  assert.deepEqual(rows.map(row => row[3]), [0, 0, 1, 2, 4, 4, 5, 6, 6, 12]);
  assert.match(rows[cap][2], /C \+ D.*16/);
  assert.equal((card.svg.match(/data-vitem=/g) || []).length, 4);
  const [, flight, apex] = probe(draw({ projectile: [20, 45] }));
  assert.equal(flight[apex][2][3], 'vᵧ 0 m/s');
  assert.equal(flight.at(-1)[2][2], 'y 0 m');
});

test('still panels select the correct layer and protect the concealed label', () => {
  const query = { picture: 'heart', hide: 'left ventricle' };
  const card = draw(query);
  assert.equal(card.steps.length, 2);
  assert.equal(card.steps[1].say, '左心室');
  assert.equal(draw({ picture: 'heart', hide: ['不存在的部位'] }), null);
  const panel = draw({ retell: { verdict: 'misconception', yours: query, corrected: { bst: [5, 3, 8] } } });
  assert.doesNotMatch(panel.yours.svg, /左心室|data-step/);
  assert.match(panel.yours.svg, /右心室/);
  assert.doesNotMatch(panel.corrected.svg, /data-step/);
  assert.match(panel.corrected.svg, />8<\/text>/);
});

test('new figures preserve plain JSON, reject malformed geometry and use only trusted drawing primitives', () => {
  for (const spec of [{ revision: ['one', 'two'] }, { gradient: ['#112233', '#445566'] }, { views: ['hist', 'box'], data: [1, 2, 3, 4] }]) {
    assert.equal(api.resolveFenceVisual('json', JSON.stringify({ title: 'Record', ...spec }), { tutor: true }), null);
  }
  const journey = api.resolveFenceVisual('mermaid', 'journey\n  title My day\n  section Go\n    Make tea: 5: Me', { tutor: true });
  assert.equal(journey.layout, 'journey');
  assert.match(journey.svg, /Make tea/);
  assert.equal(engine.mermaidSpec('journey\n A: 6: Sue'), null);
  const scene = draw({ scene: [['step', 'Group'], ['box', 40, 0, 70, 30, 'A&B'], ['step', 'Connect'], ['arrow', 75, 0, 120, 20]] });
  assert.equal(scene.steps.length, 2);
  assert.match(scene.svg, /A&amp;B/);
  for (const spec of [
    { scene: [['image', 'https://example.com']] }, { scene: [['dot:__proto__', 0, 0]] },
    { scene: [['poly', [[1, 2], [2, 3]]]] }, { scene: [['line', 0, 0, 80000, 0]] },
    { scene: Array(49).fill(['dot', 1, 2]) }, { alignment: [['red', '红'], ['hat', '帽']], order: [1, 1] },
    { gradient: ['url(external)', '#123456'] }, { shoelace: [[0, 0], [1, 1], [0, 1], [1, 0]] },
    { circlearea: 1, n: 7 }, { bump: { A: [1, 2], B: [2, 2] } },
  ]) assert.equal(draw(spec), null, JSON.stringify(spec));
  assert.match(words({ colorcontrast: ['#000000', '#FFFFFF'] }), /21 : 1/);
  assert.match(words({ gradient: ['#000000', '#FFFFFF'] }), /#808080.*#BCBCBC/);
  assert.match(words({ pitchratio: ['A4', 'A5'] }), /880 Hz/);
  assert.match(words({ shoelace: [[0, 0], [4, 0], [3, 2]] }), /S = \| \(8\) − \(0\) \| ÷ 2 = 4\b/);
  assert.match(probe(draw({ beats: [8, 9] }))[1][12][2], /·  0%/);
});

test('a specific visual relationship wins over a generic word, and a sent hint is not repeated', () => {
  const { nextVisualHint } = require('../lib/visual-protocol.cjs');
  for (const [question, key] of [
    ['切片 a[::-2] 的实际顺序', 'pyslice'], ['对比单位圆和正弦的关系', 'sinecircle'],
    ['把直方图和箱线图放一起看', 'views'], ['为什么会有采样混叠', 'aliasing'],
    ['看分组通过率的辛普森悖论', 'simpson'], ['画三分法构图', 'composition'],
    ['Bayes’ theorem with a test result', 'bayes'], ['概率树里的实际人数', 'bayes'],
    ['背包容量变小时选哪些', 'knapsack'], ['可视化一次三路划分', 'partition'],
    ['Compare two Bézier curves', 'bezier'], ['Compare word order in two languages', 'alignment'],
  ]) {
    const next = new Map();
    const block = nextVisualHint(question, new Map(), next);
    assert.ok(!block.includes(question), question);
    const match = [...block.matchAll(/<!--stg-visual (.+?) -->/g)];
    assert.equal(match.length, 1, question);
    assert.ok(Object.hasOwn(JSON.parse(match[0][1]), key), question);
    assert.equal(nextVisualHint(question, next, new Map()), '');
  }
  for (const question of ['不要画图，贝叶斯公式', '纯文字解释拍频', '只给提示，接雨水', 'Text only, no diagrams for sampling aliasing'])
    assert.equal(nextVisualHint(question, new Map(), new Map()), '');
});
