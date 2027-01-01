const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {Workspace} = require('../lib/workspace.cjs');
const {relevantDocuments} = require('../lib/documents.cjs');
const {parseQuestions, appendAnswers} = require('../lib/stg.cjs');

test('the renderer and main process agree on round identity and bounded mentor drafts', async () => {
  const { roundNumber, tutorPrompt } = await import('../src/learning-flow.mjs');
  const core = require('../lib/learning-core.cjs');
  for (const value of ['第十二轮','Round 12 · Test','Review of round 1','摸底轮']) {
    assert.equal(roundNumber(value),core.roundNumber(value));
  }
  for (const intent of ['branch','ask','hint']) {
    const quote = 'X'.repeat(1199) + '🎓' + 'x'.repeat(1400) + 'END-OF-FILE';
    const prompt = tutorPrompt(intent,{quote,guide:'Python.md'},'en');
    assert.match(prompt,/Python\.md/);
    assert.match(prompt,/Excerpt only/);
    assert.ok(prompt.includes(core.selectionExcerpt(quote,intent==='branch').text));
    assert.equal(prompt.isWellFormed(),true);
    assert.doesNotMatch(prompt,/END-OF-FILE/);
  }
});

test('text search and refresh avoid the worksheet reader and observe external changes', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'desk-overview-'));
  t.after(() => fs.rm(root,{recursive:true,force:true}));
  await fs.cp(path.join(__dirname,'../demo/StepsToGreat'),root,{recursive:true});
  const w = new Workspace();
  await w.open(root);
  const file = '我的学习/00-学习档案.md';
  const reads = [];
  const readText = w.readText.bind(w);
  w.readText = async name => { reads.push(name); return readText(name); };
  w.read = async () => { throw Error('Unexpected full question parsing'); };
  const first = await relevantDocuments(w);
  assert.equal(first.learning.subject,'Python');
  assert.equal(reads.filter(p=>p===file).length,1);
  assert.equal(reads.filter(p=>p===first.learning.guidePath).length,1);
  assert.equal((await w.search('Python')).results.some(row=>row.path===file),true);
  const updated = (await readText(file)).replace('| 当前轮次 | 第一轮 |','| Current round | Round 2 |');
  await fs.writeFile(path.join(root,file),updated);
  assert.equal((await relevantDocuments(w)).learning.round,'Round 2');
});

test('parallel search retains traversal order, skips unreadable text and keeps the 200-result cap', async () => {
  const ws = new Workspace();
  const paths = ['first.md','bad.md','third.md','fourth.md','unused.md'];
  ws.tree = async () => ({children:paths.map(path=>({path, readable:true}))});
  ws.readText = async file => {
    if (file === 'bad.md') throw Error('invalid UTF-8');
    if (file === 'first.md') await new Promise(resolve => setImmediate(resolve));
    return ('Value in ' + file + '\n').repeat(120);
  };
  const {results,truncated} = await ws.search('value');
  assert.equal(truncated,true);
  assert.equal(results.length,200);
  assert.deepEqual(results[119],{path:'first.md',line:120,text:'Value in first.md'});
  assert.deepEqual(results[199],{path:'third.md',line:80,text:'Value in third.md'});
});

test('mixed headings resolve to one current round without changing question IDs or labels', () => {
  const source = '## 第 二 轮\n### 问题 1：解析函数\n写出含义。\n\n## Round 2\n### Question 2\nExplain.\n';
  const {current} = parseQuestions(source);
  assert.deepEqual(current.map(q=>q.round),['第二轮','Round 2']);
  assert.equal(current[1].id,String(source.indexOf('### Question 2')));
  const saved = appendAnswers(source,{[current[1].id]:'line 1\nline 2'});
  const [a,b] = parseQuestions(saved).current;
  assert.equal(a.answer.value,'');
  assert.equal(b.answer.value,'line 1\nline 2');
  assert.equal(appendAnswers(saved,{[b.id]:'line 1\r\nline 2'}), saved);
});

test('a revision section filed by the tutor is history, not another question', () => {
  const { analyzeAnswerRecords } = require('../lib/answer-records.cjs');
  const source = [
    '## 第一轮', '### 问题 1：求导', '题面一', '**我的回答**', '原答一', '',
    '### 问题 2：极值', '题面二', '**我的回答**', '原答二', '',
    '### 第一轮评估（2026-12-23）', '两题都要改。', '',
    '### 第一轮修订（问题 1、问题 2）', '改后的两题。', '',
    '### 第一轮复评', '通过。', '',
    '## 第二轮', '### 问题 3：换一个函数', '题面三', '**我的回答**', '',
  ].join('\n');
  const parsed = parseQuestions(source);
  assert.deepEqual(parsed.questions.map(q => q.title), ['问题 1：求导', '问题 2：极值', '问题 3：换一个函数']);
  assert.deepEqual(parsed.questions.map(q => q.answer.value), ['原答一', '原答二', '']);
  assert.deepEqual(analyzeAnswerRecords(source).rounds.map(r => r.round), ['第一轮', '第二轮']);

  // Tutors also file one question at a time, as "问题 2 修订（日期）".
  const single = source.replace('### 第一轮修订（问题 1、问题 2）', '### 问题 2 修订（2026-12-23）');
  assert.deepEqual(parseQuestions(single).questions.map(q => q.title), parsed.questions.map(q => q.title));
  const english = '## Round 1\n### Question 1\nTask\n**My answer**\nA\n### Question 1 revision (2026-12-23)\nB\n';
  assert.deepEqual(parseQuestions(english).questions.map(q => q.answer.value), ['A']);

  // A new question about revising stays a question, even when numbering restarts.
  const asked = source.replace('### 问题 3：换一个函数', '### 问题 1 改正（改正下面的句子）').replace(/题面三[\s\S]*$/, '题面三\n');
  assert.equal(parseQuestions(asked).questions.at(-1).title, '问题 1 改正（改正下面的句子）');
  assert.equal(parseQuestions(source.replace('问题 3：换一个函数', '问题 3：修订一封邮件')).questions.length, 3);

  // Two peers at the same level must stay one round in the record view too.
  const peer = '## 第一轮\n### 问题 1\n题\n**我的回答**\n甲\n## 第一轮修订\n乙\n';
  assert.deepEqual(parseQuestions(peer).current.map(q => q.answer.value), ['甲']);
  assert.equal(analyzeAnswerRecords(peer).rounds.length, 1);
});

test('revision sections that still need the learner keep their questions', () => {
  const retry = '## 第一轮\n### 问题 1\n题\n**我的回答**\n甲\n### 第一轮修订\n#### 问题 1\n再试一次\n**我的回答**\n\n';
  assert.deepEqual(parseQuestions(retry).current.map(q => q.answer.value), ['甲', '']);
  const fresh = '## 第一轮\n### 问题 1\n题\n**我的回答**\n甲\n## 第二轮：修订\n### 问题 2\n把公告改短\n';
  assert.deepEqual(parseQuestions(fresh).current.map(q => q.number), ['2']);
  assert.equal(parseQuestions('### 问题 1：修订一封邮件\n题\n**我的回答**\n稿\n').current.length, 1);
  assert.equal(parseQuestions('## Round 1\n### Question 1\nX\n**My answer**\nA\n### Round 1 revision (Question 1)\nB\n').questions.length, 1);
});
