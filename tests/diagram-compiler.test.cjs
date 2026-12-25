const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

const compilerUrl = pathToFileURL(path.join(__dirname, '..', 'src', 'diagram-compiler.js')).href;

test('STG Desk retains all five original layouts alongside the lesson layouts', async () => {
  const { compileDiagramSvg, normalizeDiagramSteps, DIAGRAM_LAYOUTS } = await import(compilerUrl);
  assert.deepEqual(DIAGRAM_LAYOUTS, ['flow', 'slots', 'sequence', 'layers', 'concept', 'trace', 'timeline', 'fractions', 'numberline', 'plot', 'venn']);

  const flow = compileDiagramSvg({
    layout: 'flow',
    nodes: [{ id: 'a', label: '输入', tone: 'accent' }, { id: 'b', label: '输出', tone: 'ok' }],
    edges: [{ from: 'a', to: 'b', label: '转换' }],
    steps: [{ label: '步 1', text: '进入' }, { label: '步 2', text: '完成' }],
  });
  assert.match(flow, /^<svg viewBox="/);
  assert.match(flow, /data-step="1"/);

  const slots = compileDiagramSvg({
    layout: 'slots',
    indexMode: 'gap',
    items: [{ value: 'a' }, { value: 'b', tone: 'accent' }],
    cuts: [{ at: 1, label: 'start=1' }],
  });
  assert.match(slots, />a</);
  assert.match(slots, /start=1/);

  const seq = compileDiagramSvg({
    layout: 'sequence',
    actors: [{ id: 'c', label: 'Client' }, { id: 's', label: 'Server' }],
    messages: [{ from: 'c', to: 's', label: 'REQ', note: '发起' }],
  });
  assert.match(seq, /paint-order="stroke"/);

  const layers = compileDiagramSvg({
    layout: 'layers',
    variant: 'nested',
    layers: [{ label: 'Outer', sub: '外层' }, { label: 'Inner', sub: '内层' }],
  });
  assert.match(layers, /Outer/);

  const concept = compileDiagramSvg({
    layout: 'concept',
    groups: [
      { id: 's', label: 'Stack', items: [{ id: 'fn', label: 'inc' }] },
      { id: 'h', label: 'Heap', items: [{ id: 'env', label: 'count=1', tone: 'ok' }] },
    ],
    edges: [{ from: 'fn', to: 'env', label: 'refs' }],
  });
  assert.match(concept, /count=1/);

  const steps = normalizeDiagramSteps([{ title: '步骤1', text: '说明1' }, '说明2']);
  assert.equal(steps.length, 2);
  assert.equal(steps[0].label, '步骤1');
  assert.equal(steps[0].say, '说明1');
});

test('STG Desk visual CSS has zero self-referential custom property cycles and covers all 4 themes', () => {
  const fs = require('node:fs');
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'teaching-visual-desk.css'), 'utf8');
  for (const match of css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;{}]+)/gi)) {
    const [, prop, value] = match;
    const selfRef = new RegExp(`var\\(\\s*${prop}(?:\\s*,|\\s*\\))`);
    assert.equal(selfRef.test(value), false, `Cyclic CSS custom property detected: ${prop}: ${value}`);
  }
  assert.match(css, /html\[data-app-palette=classic\]\s+\.dshv-card/);
  assert.match(css, /html\[data-app-theme=dark\]\s+\.dshv-card/);
  assert.match(css, /html\[data-app-palette=classic\]\[data-app-theme=dark\]\s+\.dshv-card/);
});

test('STG Desk visual-runtime step visibility and zoom levels work deterministically', async () => {
  const runtimeUrl = pathToFileURL(path.join(__dirname, '..', 'src', 'visual-runtime.js')).href;
  const { parseStepRange, isStepVisible, ZOOM_LEVELS } = await import(runtimeUrl);
  assert.deepEqual(ZOOM_LEVELS, [0.75, 1, 1.25, 1.5, 2, 2.5]);
  assert.deepEqual(parseStepRange('2-4'), { start: 2, end: 4 });
  assert.equal(parseStepRange('4-2'), null);
  assert.equal(isStepVisible('2-3', 0), false);
  assert.equal(isStepVisible('2-3', 1), true);
  assert.equal(isStepVisible('2-3', 2), true);
  assert.equal(isStepVisible('2-3', 3), false);
});
