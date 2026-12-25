const test = require('node:test');
const assert = require('node:assert/strict');
const samples = require('./diagram-samples.json');
const { shapes } = require('../lib/visual-protocol.cjs');
const { validateSafeSvg } = require('../lib/mental-models.cjs');

test('a single lazy import repaints pending diagrams and preserves ordinary JSON', async () => {
  const engine = await import('../src/diagram-engine.js');
  const read = text => extractVisualsFromText(text, {chat:true}).visuals;
  const { resolveFenceVisual, extractVisualsFromText } = await import('../src/teaching-visual.js');
  assert.equal(engine.diagramEngine(), null);
  engine.repaintWithDiagramEngine();
  let arrivals = 0;
  const off = engine.onDiagramEngine(() => arrivals++);
  const tree = () => read('Before\n<!--stg-visual {"title":"Tree","bst":[5,3,8]} -->\nAfter');
  const pie = () => resolveFenceVisual('mermaid', 'pie\n "A": 2\n "B": 5', { tutor:true });
  assert.equal(tree()[0].type, 'pending');
  assert.equal(pie().type, 'pending');
  const pending = engine.loadDiagramEngine();
  assert.equal(engine.loadDiagramEngine(), pending);
  assert.ok(await pending);
  assert.equal(arrivals, 1);
  off();
  assert.deepEqual(tree().map(c => c.layout), ['bst']);
  assert.equal(tree()[0].steps.length, 3);
  assert.equal(pie().layout, 'pie');
  assert.equal(resolveFenceVisual('json','{"title":"Dune","pages":412}', { tutor:true }), null);
  engine.redrawDiagrams();
  assert.equal(arrivals, 1);
});

test('long strings keep every character and half-open slice indices', async () => {
  const { validateTeachingVisual } = await import('../src/teaching-visual.js');
  await (await import('../src/diagram-engine.js')).loadDiagramEngine();
  const slots = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const draw = opts => validateTeachingVisual({ title:'Alphabet', slots, ...opts });
  for (const opts of [{}, {slice:[-4,null]}, {slice:[4,1]}]) {
    const {svg} = draw(opts);
    assert.deepEqual([...svg.matchAll(/>([A-Z])</g)].map(m => m[1]), [...slots]);
    assert.ok(Buffer.byteLength(svg) <= 20 * 1024);
    assert.doesNotMatch(svg, /…/);
  }
  assert.match(draw({slice:[-4,null]}).svg, /len = 26 − 22 = 4/);
  assert.match(draw({slice:[4,1]}).svg, /len = 0/);
  assert.equal(draw({slots:slots+'!',slice:[0,2]}), null);
  assert.equal(draw({slots:'a'.repeat(500)}), null);
});

test('every computed kind produces a bounded SVG accepted by Desk bookmarks in both languages', async () => {
  const { loadDiagramEngine, setDiagramEngineTranslator } = await import('../src/diagram-engine.js');
  const { validateTeachingVisual, visualBookmarkPayload } = await import('../src/teaching-visual.js');
  const { DIAGRAM_KINDS } = await loadDiagramEngine();
  assert.deepEqual(Object.keys(samples).sort(), [...DIAGRAM_KINDS].sort());
  assert.ok(DIAGRAM_KINDS.length >= 327);
  try {
    for (const language of ['zh','en']) {
      setDiagramEngineTranslator((zh, en) => language === 'en' ? en : zh);
      for (const [kind, spec] of Object.entries(samples)) {
        const card = validateTeachingVisual({title:kind, ...spec});
        assert.equal(card?.layout, kind, language + ' ' + kind);
        const model = visualBookmarkPayload(card);
        assert.ok(Buffer.byteLength(model.svg) <= 20 * 1024, kind);
        assert.doesNotMatch(model.svg, /NaN|Infinity|\bundefined\b/, kind);
        const result = validateSafeSvg(model.svg, {maxSteps:card.steps?.length});
        assert.ok(result.ok, kind + ' ' + result.reason);
      }
    }
  } finally { setDiagramEngineTranslator(zh => zh); }
});

test('each on-demand tutor example renders as a card', async () => {
  const { extractVisualsFromText } = await import('../src/teaching-visual.js');
  await (await import('../src/diagram-engine.js')).loadDiagramEngine();
  assert.ok(shapes.length >= 131);
  for (const [,fields] of shapes) {
    const data = JSON.stringify({title:'Example', ...fields});
    const {visuals, cleanedText} = extractVisualsFromText('<!--stg-visual '+data+' -->', {chat:true});
    assert.equal(cleanedText, '', data);
    assert.equal(visuals.length, 1, data);
    assert.ok(!['pending','fallback'].includes(visuals[0].type), data);
  }
});
