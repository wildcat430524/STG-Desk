const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const { readMentalModels, saveMentalModel, validateSafeSvg } = require('../lib/mental-models.cjs');
const { buildDesktopContext } = require('../lib/tutor-context.cjs');

const modules = Promise.all([
  import('../src/teaching-visual.js'), import('../src/diagram-compiler.js'),
  import('./complex-lessons.mjs'), import('./visual-cases.mjs'),
]);

test('complex lessons render every panel and round-trip all bookmarkable diagrams', async t => {
  const [{extractVisualsFromText, visualBookmarkPayload}, , {cases}, {marker, lessons}] = await modules;
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'stg-diagram-'));
  t.after(() => fs.rm(dir, {recursive:true, force:true}));
  const expected = [
    ['flow','compare'], ['sequence','trace'], ['slots','trace','trace'],
    ['plot','plot','numberline'], ['fractions','compare','fractions'],
  ];
  const saved = new Map();
  for (const [i, lesson] of [...cases, {visuals:[lessons.at(-1)]}].entries()) {
    const source = lesson.visuals.map(marker).join('\n\n');
    const {cleanedText, visuals} = extractVisualsFromText(source, {chat:true});
    assert.equal(cleanedText.trim(), '');
    assert.deepEqual(visuals.map(v => v.layout || v.type), expected[i] || ['retell']);
    for (const card of visuals) {
      if (card.type === 'compare') continue;
      const model = visualBookmarkPayload(card);
      assert.equal(model.svg, card.type === 'retell' ? card.corrected.svg : card.svg);
      assert.ok(Buffer.byteLength(model.svg) <= 20 * 1024);
      const checked = validateSafeSvg(model.svg, {maxSteps:card.steps?.length});
      assert.ok(checked.ok, card.title);
      for (let k = 1; k <= (card.steps?.length || 0); k++) {
        assert.match(card.svg, new RegExp('data-step="' + k + '[-"]'), card.title);
      }
      const {item} = await saveMentalModel(dir, model);
      saved.set(item.id, item);
    }
  }
  const {items} = await readMentalModels(dir);
  assert.equal(items.length, 12);
  for (const item of items) assert.deepEqual(item, saved.get(item.id));
});

test('branch counts, base-rate change and pooled vs equal weighting agree with the diagrams', async () => {
  const [, , {cases}] = await modules;
  const [tree, table] = cases[0].visuals;
  const sizes = [10_000];
  for (const [from, to, percentage] of tree.edges) {
    sizes[to] = sizes[from] * parseFloat(percentage) / 100;
    assert.ok((tree.nodes[to].label || tree.nodes[to]).replaceAll(',', '').endsWith(' ' + sizes[to]));
  }
  assert.deepEqual(sizes, [10000,100,9900,90,10,495,9405]);
  const rate = fp => (100 * sizes[3] / (sizes[3] + fp)).toFixed(2) + '%';
  assert.ok(table.rows.at(-1)[2].endsWith(rate(sizes[5])));
  assert.ok(cases[0].answer.includes(rate(sizes[2] / 100)));
  const [strata, pooled, weighted] = cases[4].visuals;
  const frac = ([a,b]) => a / b;
  const [easyA,easyB,hardA,hardB] = strata.fractions.map(frac);
  assert.ok(easyA > easyB && hardA > hardB);
  const totals = [0,1].map(i => {
    const [a,b] = strata.fractions[i], [c,d] = strata.fractions[i+2];
    assert.ok(pooled.rows.at(-1)[i+1].startsWith(`${a+c} / ${b+d}`));
    return (a+c)/(b+d);
  });
  assert.ok(totals[0] < totals[1]);
  assert.deepEqual(weighted.fractions.map(frac), [(easyA+hardA)/2,(easyB+hardB)/2]);
});

test('event loop trace matches actual execution and the synchronous Q variant', {timeout:3000}, async () => {
  const [, , {cases,eventExample}] = await modules;
  // Only the fixed source in this test fixture is executed, never diagram input.
  const run = code => new Promise(resolve => {
    const logs = [];
    vm.runInNewContext(code, {setTimeout, queueMicrotask, console:{log(s) {
      logs.push(s);
      if (s === 'T') resolve(logs);
    }}});
  });
  const [arrows, states] = cases[1].visuals;
  const output = await run(eventExample);
  assert.equal(output.join(' '), 'A B D P C Q T');
  const queue = [];
  let i = 0;
  for (const [, , action] of arrows.messages) {
    const [op, job] = action.split(' ');
    if (op === '加入') queue.push(job);
    if (op === '执行') {
      assert.deepEqual(states.trace[++i].slice(1), [queue.join('、') || '空', output.slice(0, i + 2).join(' ')]);
      assert.equal(queue.shift() || 'T', job);
      assert.equal(output[i + 2], job);
    }
  }
  assert.equal(states.trace.at(-1)[2], output.join(' '));
  const other = await run(eventExample.replace('queueMicrotask(() => console.log("Q"))','console.log("Q")'));
  assert.equal(other.join(' '), 'A B D P Q C T');
  assert.ok(cases[1].answer.includes(other.join(' ')));
});

test('knapsack dependency and the highlighted change in every update use the matching iteration', async () => {
  const [{validateTeachingVisual}, , {cases}] = await modules;
  const [array, ...traces] = cases[2].visuals;
  const [{from,to}] = array.links;
  assert.equal(to - from, 2);
  for (const [i, spec] of traces.entries()) {
    const state = [...array.items];
    const {steps} = validateTeachingVisual(spec);
    assert.deepEqual(spec.trace[1].slice(1), state);
    for (const [j,c] of (i ? [4,3,2] : [2,3,4]).entries()) {
      const before = state[c];
      state[c] = Math.max(state[c], state[c-2] + 3);
      assert.deepEqual(spec.trace[j+2].slice(1), state);
      assert.equal(steps[j+1].say.replace(/\s+/g, ' '), `dp[${c}] ${before} → ${state[c]}`);
    }
    assert.equal(state[4], i ? 3 : 6);
  }
});

test('quadratic vertex, signed errors, step text and open convergence interval stay faithful', async () => {
  const [{validateTeachingVisual}, {compileDiagram}, {cases}] = await modules;
  const [curve, errors, domain] = cases[3].visuals;
  const compiled = compileDiagram(curve);
  assert.deepEqual(compiled.spec.rows, [[-3,16],[1,0],[5,16]]);
  assert.match(compiled.svg, /Q[\d.]+ /);
  assert.match(compiled.svg, />\(1, 0\)</);
  let x = 5;
  const card = validateTeachingVisual(errors);
  for (const [k,point] of errors.plot.entries()) {
    assert.deepEqual(point, [k, x-1]);
    assert.ok(card.svg.includes('>' + (x-1) + '<'));
    x -= 0.75 * 2 * (x-1);
  }
  assert.equal(card.steps.at(-1).say, errors.steps.at(-1));
  assert.deepEqual(domain.numberline, [0,1,'()']);
  assert.equal((compileDiagram(domain).svg.match(/<circle[^>]+fill="var\(--sheet\)"/g)||[]).length,2);
});

test('compact syntax preserves all seven full cards, covers eleven layouts and reuses completed blocks', async () => {
  const [{validateTeachingVisual,extractVisualsFromText}, {DIAGRAM_LAYOUTS}, , {lessons,pairs,marker}] = await modules;
  assert.equal(pairs.length, 7);
  for (const {compact,full} of pairs) {
    assert.ok(validateTeachingVisual(compact));
    assert.deepEqual(validateTeachingVisual(compact),validateTeachingVisual(full));
  }
  assert.equal(DIAGRAM_LAYOUTS.length, 11);
  assert.deepEqual(new Set(lessons.map(v => validateTeachingVisual(v).layout).filter(Boolean)), new Set(DIAGRAM_LAYOUTS));
  const first = marker(lessons[0]), second = marker(lessons[1]);
  const parsed = extractVisualsFromText(first).visuals[0];
  for (let k = 17; k < second.length; k += 4) {
    const result = extractVisualsFromText(first + '\n' + second.slice(0,k), {chat:true,final:false});
    assert.equal(result.visuals.length,1);
    assert.equal(result.visuals[0],parsed);
    assert.equal(result.cleanedText.trim(),'图解生成中…');
  }
  assert.equal(extractVisualsFromText(first + '\n' + second).visuals.length,2);
});

test('invalid data fail closed, labels remain text and slice endpoints are exact', async () => {
  const [, {compileDiagram,compileDiagramSvg,normalizeDiagramSteps}] = await modules;
  for (const data of [
    {quadratic:[0,1,1,-2,2]}, {quadratic:[1,0,0,2,-2]}, {plot:[[0,Infinity],[1,1]]},
    {venn:[['A',[1]],['B',['1']]]}, {fractions:[[5,4]]}, {numberline:[2,2,'()']},
    {trace:[['a','b'],[1,2],[3]]}, {slots:'ABC',slice:[0,2,2]}, {slots:'A'.repeat(27),slice:[0,2]},
  ]) assert.equal(compileDiagramSvg(data),null);
  assert.match(compileDiagramSvg({timeline:[[1,'<script>'],[2,'&']]}),/&lt;script&gt;/);
  const range = slice => compileDiagram({slots:'abcde',slice}).spec.ranges[0];
  assert.deepEqual([range([-9,-1]).from,range([-9,-1]).to], [0,4]);
  assert.equal(range([4,1]).label,'len = 0');
  assert.equal(range([null,null]).to,5);
  assert.deepEqual(normalizeDiagramSteps(['第一步：读题','第五步的误差','Step 2: check']).map(s=>s.say),['读题','第五步的误差','check']);
});

test('only one relevant format hint per committed session, no hint for text-only or assessment', () => {
  const first = buildDesktopContext([],new Map(),'画图解释切片');
  assert.match(first.block,/"slice"/);
  assert.match(buildDesktopContext([],new Map(),'画图解释切片').block,/"slice"/);
  const next = buildDesktopContext([],first.nextHashes,'给我画二次函数');
  assert.match(next.block,/"quadratic"/);
  for (const query of ['切片','抛物线','只给提示，画图','纯文字分析区间','正式评估循环','昨天的笔记']) {
    assert.equal(buildDesktopContext([],next.nextHashes,query).block,'');
  }
});

test('structural questions get a renderable format hint without copying the question into the example', async () => {
  const [{extractVisualsFromText}] = await modules;
  for (const [text,layout] of [
    ['图解条件概率与先验概率','flow'], ['JS 事件循环如何处理微任务','trace'],
    ['用时序图画出事件循环','sequence'], ['0/1 背包为什么倒序更新','trace'],
    ['梯度下降为什么来回跳','plot'], ['解释分组比例与合并比例','compare'],
    ['Bayesian inference','flow'], ['Explain the knapsack problem','trace'],
    ['Show iterations of gradient descent','plot'], ["Simpson's paradox",'compare'],
  ]) {
    const {block} = buildDesktopContext([],new Map(),text);
    assert.ok(!block.includes(text));
    const {visuals} = extractVisualsFromText(block);
    assert.equal(visuals.length,1,text);
    assert.equal(visuals[0].layout || visuals[0].type,layout,text);
    if (layout === 'flow') assert.match(visuals[0].svg, /data-ve="0-2"/);
  }
});
