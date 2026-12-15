const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { saveMentalModel, readMentalModels, validateSafeSvg } = require('../lib/mental-models.cjs');
const modulePromise = import('../src/teaching-visual.js');

const marker = body => '<!--stg-visual ' + (typeof body === 'string' ? body : JSON.stringify(body)) + ' -->';
const fence = (lang, body) => ['~~~' + lang, body, '~~~'].join('\n');
const flow = { type: 'flow', title: '取值顺序', nodes: ['输入', '检查', '输出'], steps: ['先读', '再写'] };

test('loose visual markers, label references and short diagram names normalize to safe cards', async () => {
  const { extractVisualsFromText } = await modulePromise;
  const first = "<!-- stg_visual {type:'flow',title:'取值顺序',nodes:['输入','输出'],edges:[{source:'输入',target:'输出'}],steps:['先读','再写'],} -->";
  const second = marker({ type: 'slots', title: '序列', items: ['甲', '乙'] });
  const { cleanedText, visuals } = extractVisualsFromText(['正文', first, '下文', second].join('\n'));
  assert.equal(cleanedText, '正文\n\n下文\n');
  assert.deepEqual(visuals.map(item => [item.layout, item.type]), [['flow', 'walkthrough'], ['slots', 'draw']]);
  assert.deepEqual(visuals[0].steps.map(step => step.say), flow.steps);
  assert.match(visuals[0].svg, /data-step="2"/);
  assert.match(visuals[0].svg, />输入</);
  assert.ok(validateSafeSvg(visuals[0].svg, { maxSteps: 2 }).ok);
  assert.ok(validateSafeSvg(visuals[1].svg).ok);
});

test('comparison aliases retain aspect headings, numbers and keyed values', async () => {
  const { validateTeachingVisual } = await modulePromise;
  const rows = [['成本', 0, 1], ['难度', '低', '高']];
  for (const data of [rows, rows.map(([维度, 甲, 乙]) => ({ 维度, 甲, 乙 }))]) {
    const table = validateTeachingVisual({ type: 'table', headers: ['维度', '甲', '乙'], data });
    assert.equal(table.type, 'compare');
    assert.equal(table.aspectHeader, '维度');
    assert.deepEqual(table.columns.map(c => c.label), ['甲', '乙']);
    assert.deepEqual(table.rows, [{ aspect: '成本', values: ['0', '1'] }, { aspect: '难度', values: ['低', '高'] }]);
  }
});

test('pending answers mask unfinished markers and diagram fences, then resolve without new text', async () => {
  const { extractVisualsFromText } = await modulePromise;
  const stream = { chat: true, final: false, pendingText: 'Drawing…' };
  const unfinished = '<!--stg-visual ' + JSON.stringify(flow);
  for (const tail of ['<!-- stg-vi', '<!--stg-visual {"tit', unfinished, '~~~mermaid\ngraph LR\nA-->']) {
    const value = extractVisualsFromText('前文\n' + tail, stream);
    assert.equal(value.cleanedText, '前文\nDrawing…');
    assert.deepEqual(value.visuals, []);
  }
  const settled = extractVisualsFromText(unfinished, { chat: true });
  assert.equal(settled.cleanedText, '');
  assert.equal(settled.visuals[0].type, 'walkthrough');
  const complete = extractVisualsFromText(marker({ ...flow, title: 'a --> b' }) + '\n后文', stream);
  assert.equal(complete.visuals[0].title, 'a --> b');
  assert.equal(complete.cleanedText, '\n后文');
});

test('Mermaid flow and sequence fences resolve in tutor chat and produce editor previews', async () => {
  const { extractVisualsFromText, documentFenceVisual } = await modulePromise;
  const examples = [
    ['flow', 'graph LR\nA[输入] --> B[处理] --> C[输出]', '处理'],
    ['sequence', 'sequenceDiagram\n用户->>服务器: 请求\n服务器-->>用户: 结果', '请求'],
  ];
  for (const [layout, body, label] of examples) {
    const source = fence('mermaid', body);
    const doc = extractVisualsFromText(source);
    assert.equal(doc.cleanedText, source, 'the editor retains the original editable fence');
    const preview = documentFenceVisual('mermaid', body);
    assert.equal(preview.layout, layout);
    assert.match(preview.svg, new RegExp(label));
    assert.ok(validateSafeSvg(preview.svg).ok);
    const chat = extractVisualsFromText(source, { chat: true });
    assert.equal(chat.cleanedText, '');
    assert.deepEqual(chat.visuals, [preview]);
  }
});

test('read-only Markdown keeps card order, fenced examples and cross-card definitions together', async () => {
  const { extractVisualsFromText, visualBookmarkPayload } = await modulePromise;
  const sample = marker(flow);
  const example = fence('html', sample);
  const source = [
    '[原课][ref]', sample, example, fence('mermaid', 'graph LR\nA-->B'),
    fence('mermaid', 'graph LR\nC-->D'), '[ref]: lesson.md',
  ].join('\n\n');
  const { cleanedText, visuals } = extractVisualsFromText(source, { placeholder: index => 'Card' + index });
  assert.equal(cleanedText, ['[原课][ref]', 'Card0', example, 'Card1', 'Card2', '[ref]: lesson.md'].join('\n\n'));
  assert.deepEqual(visuals.map(v => v.type), ['walkthrough', 'draw', 'draw']);
  assert.notEqual(visualBookmarkPayload(visuals[1]).title, visualBookmarkPayload(visuals[2]).title);
});

test('examples, unrelated JSON, unknown Mermaid diagrams and excess markers stay readable', async () => {
  const { extractVisualsFromText, documentFenceVisual } = await modulePromise;
  const sample = marker(flow);
  const literal = String.fromCharCode(96);
  for (const source of [
    literal + sample + literal, literal.repeat(2) + sample + literal.repeat(2),
    '    ' + sample, fence('python', sample), fence('html', '<p>例</p>\n' + sample),
    fence('json', '{"type":"example","value":[1,2]}'), fence('mermaid', 'pie\ntitle Example'),
  ]) {
    assert.deepEqual(extractVisualsFromText(source, { chat: true }), { cleanedText: source, visuals: [] });
  }
  assert.equal(documentFenceVisual('html', sample), null);
  assert.equal(documentFenceVisual('json', JSON.stringify(flow)), null);
  assert.equal(extractVisualsFromText(fence('html', sample)).visuals.length, 0);
  assert.equal(extractVisualsFromText(fence('html', sample), { chat: true }).visuals.length, 1);
  const many = extractVisualsFromText((sample + '\n').repeat(7), { chat: true });
  assert.equal(many.visuals.length, 6);
  assert.equal(many.cleanedText.trim(), sample);
});

test('unsupported or unsafe diagrams retain useful text without executable markup', async () => {
  const { extractVisualsFromText, visualBookmarkPayload } = await modulePromise;
  const broken = marker({ type: 'flow', title: '过程', nodes: [], notes: [{ label: '准备' }, { label: '执行' }] });
  const [fallback] = extractVisualsFromText(broken).visuals;
  assert.equal(fallback.type, 'fallback');
  assert.deepEqual(fallback.points, ['准备', '执行']);
  assert.equal(visualBookmarkPayload(fallback), null);
  for (const content of ['<script>alert(1)</script>', '<rect onclick="run()"/>', '<use href="https://test.invalid"/>',
    '<foreignObject/>', '<style>@import "test"</style>', '<path fill="url(https://test.invalid)"/>']) {
    const source = marker({ type: 'draw', title: '保留标题', summary: '纯文本', svg: '<svg viewBox="0 0 20 20">' + content + '</svg>' });
    const [card] = extractVisualsFromText(source).visuals;
    assert.equal(card.type, 'fallback');
    assert.equal(card.summary, '纯文本');
    assert.equal(card.svg, undefined);
    assert.equal(JSON.stringify(card).includes(content), false);
  }
});

test('saving an abbreviated walkthrough and corrected retell preserves their actual SVG and captions', async t => {
  const { validateTeachingVisual, visualBookmarkPayload } = await modulePromise;
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'stg-diagram-bookmark-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const walkthrough = validateTeachingVisual(flow);
  const retell = validateTeachingVisual({
    type: 'retell', title: '复述', result: 'partial',
    before: { layout: 'flow', nodes: ['输入', '输出'] },
    after: { layout: 'flow', nodes: ['输入', '检查', '输出'] },
  });
  for (const data of [walkthrough, retell]) {
    const saved = await saveMentalModel(root, visualBookmarkPayload(data));
    assert.ok(saved.item.summary);
    assert.equal(saved.item.kind, data.type);
  }
  const { items } = await readMentalModels(root);
  assert.equal(items.length, 2);
  assert.deepEqual(items.find(item => item.kind === 'walkthrough').steps, walkthrough.steps);
  assert.equal(items.find(item => item.kind === 'retell').svg, retell.corrected.svg);
});
