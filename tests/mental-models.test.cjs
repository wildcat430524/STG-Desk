const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { validateSafeSvg, parseStepRange, readMentalModels, saveMentalModel, deleteMentalModel } = require('../lib/mental-models.cjs');

const SAMPLE_SVG = '<svg viewBox="0 0 600 200" xmlns="http://www.w3.org/2000/svg"><g data-step="1"><rect x="20" y="30" width="140" height="60" rx="8"/><text x="90" y="65" text-anchor="middle">起点</text></g><g data-step="2"><rect x="200" y="30" width="140" height="60" rx="8"/><text x="270" y="65" text-anchor="middle">终点</text></g></svg>';

test('STG Desk validateSafeSvg accepts clean SVG and rejects scripts, events, and external URLs', () => {
  assert.equal(validateSafeSvg(SAMPLE_SVG, { maxSteps: 2 }).ok, true);
  assert.equal(validateSafeSvg(SAMPLE_SVG, { maxSteps: 1 }).ok, false);
  assert.deepEqual(parseStepRange('2-3'), { start: 2, end: 3 });
  for (const evil of [
    '<svg viewBox="0 0 100 100"><script>alert(1)</script></svg>',
    '<svg viewBox="0 0 100 100"><foreignObject><div>x</div></foreignObject></svg>',
    '<svg viewBox="0 0 100 100"><rect onclick="x()" width="10" height="10"/></svg>',
    '<svg viewBox="0 0 100 100"><use href="https://evil.example/a.svg#x"/></svg>',
    '<svg viewBox="0 0 100 100"><rect fill="url(https://evil.example/bg)" width="10" height="10"/></svg>',
  ]) {
    assert.equal(validateSafeSvg(evil).ok, false);
  }
});

test('STG Desk shares .stg-desk/mental-models.json format with dsh-stg-plugin (save, dedupe, delete)', async () => {
  const dir = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'stg-desk-models-')));
  try {
    assert.deepEqual((await readMentalModels(dir)).items, []);
    const saved = await saveMentalModel(dir, {
      kind: 'walkthrough',
      title: '列表切片两拍演示',
      summary: '先找起点，再在右边界之前停下',
      steps: [{ label: '起点', say: '定位索引 1' }, { label: '停点', say: '在 3 前停下' }],
      svg: SAMPLE_SVG,
      courseTitle: 'Python · 列表与切片',
      sourcePath: '我的学习/学科/Python/01-列表与切片/01_教学引导.md',
    });
    assert.match(saved.item.id, /^mm-[a-f0-9]{24}$/);
    assert.equal(saved.items.length, 1);

    // Same kind, title and diagram update in place without creating duplicates.
    const updated = await saveMentalModel(dir, {
      kind: 'walkthrough',
      title: '列表切片两拍演示',
      summary: '更新后的摘要',
      steps: [{ label: '起点', say: '定位索引 1' }, { label: '停点', say: '在 3 前停下' }],
      svg: SAMPLE_SVG,
    });
    assert.equal(updated.item.id, saved.item.id);
    assert.equal(updated.items.length, 1);

    // Rejects malicious SVG.
    await assert.rejects(
      saveMentalModel(dir, { kind: 'draw', title: 'bad', summary: 'bad', svg: '<svg viewBox="0 0 10 10"><script>1</script></svg>' }),
      /Invalid model SVG/,
    );

    const removed = await deleteMentalModel(dir, saved.item.id);
    assert.equal(removed.removed, true);
    assert.equal(removed.items.length, 0);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Desk and DSH use the same diagram identity and protect unrecognized libraries',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'stg-models-shared-'));
  t.after(()=>fs.rm(dir,{force:true,recursive:true}));
  const source={kind:'draw',title:'结构图',summary:'第一部分',svg:SAMPLE_SVG};
  const record=await saveMentalModel(dir,source);
  const fingerprint=require('node:crypto').createHash('sha256').update(['draw','结构图',SAMPLE_SVG].join('\0')).digest('hex').slice(0,24);
  assert.equal(record.item.id,'mm-'+fingerprint);
  const second=await saveMentalModel(dir,{...source,svg:SAMPLE_SVG.replace('起点','条件')});
  assert.equal(second.items.length,2);
  assert.notEqual(second.item.id,record.item.id);
  const file=path.join(dir,'.stg-desk','mental-models.json');
  for(const raw of ['{', '{"schema":2,"items":[]}', '{"schema":1,"items":[{}]}']){
    await fs.writeFile(file,raw);
    await assert.rejects(saveMentalModel(dir,source));
    await assert.rejects(deleteMentalModel(dir,record.item.id));
    assert.equal(await fs.readFile(file,'utf8'),raw);
  }
});
