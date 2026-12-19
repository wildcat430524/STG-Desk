'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {Workspace}=require('../lib/workspace.cjs');
const {relevantDocuments}=require('../lib/documents.cjs');
const {parseQuestions,appendAnswers}=require('../lib/stg.cjs');
const {analyzeAnswerRecords}=require('../lib/answer-records.cjs');

// English protocol content keeps the standard Chinese paths in all clients.
const profile='我的学习/00-学习档案.md';
const folder='我的学习/学科/Python/01-Names and variables/';
const guide=folder+'01_教学引导.md', answer=folder+'01_学生回答.md';
const handoff=`# Learning profile
## Current handoff
| Field | Value |
| --- | --- |
| Other subject | Calculus |
| Current subject | Python |
| Next course | 02-Loops |
| **Current course** | 01-Names and variables |
| Current round | Round 2 |
| Teaching guide | [Guide](./学科/Python/01-Names and variables/01_教学引导.md) |
| Student answers | [Answers](./学科/Python/01-Names and variables/01_学生回答.md) |
| Status | In progress |

## Mastery
| Unit | Status |
| --- | --- |
| Names | Mastered |
| Assignment | Not mastered |
| Loops | — |
`;
const sheet=`# Variables
## Round 1
### Question 1
Name a variable.

**My answer**

price

## Tutor feedback
### Question 88
Explain why.

## Round 2
### Question 2
What is price after price = 25?

**My answer**

**Student answer · 19/12/2026, 11:20:00**

\`\`\`text
It is 25.
\`\`\`

### Question 3
Assign a value to size.

**My code**

<!--
## Round 3
### Question 4
-->

## Final Re-assessment
### Question 91
Tutor only.

## Correct Answers & Analysis
### Question 92
Tutor only.
`;

test('resume an English handoff, save a revision and reopen with the original records',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'desk-en-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  await fs.mkdir(path.join(root,folder),{recursive:true});
  await fs.writeFile(path.join(root,'.steps2great.json'),JSON.stringify({version:1,skill:'steps2great'}));
  await fs.writeFile(path.join(root,profile),handoff);
  await fs.writeFile(path.join(root,guide),'# Variables\n## Round 1\nNames\n## Round 2\nValues');
  await fs.writeFile(path.join(root,answer),sheet.replace(/\n/g,'\r\n'));
  const workspace=new Workspace();
  assert.equal((await workspace.open(root)).stg,true);
  const {learning,progress}=await relevantDocuments(workspace);
  assert.deepEqual(learning,{subject:'Python',lesson:'01-Names and variables',round:'Round 2',status:'In progress',
    guidePath:guide,answerPath:answer,profilePath:profile,warnings:[]});
  assert.equal(progress.chapter,'Round 2 · In progress');
  assert.equal(progress.overall,'学习档案 · 1 / 3 课已掌握（1 课待记录）');
  const {content,questions}=await workspace.companion(guide);
  assert.deepEqual(questions.questions.map(q=>q.number),['1','2','3']);
  assert.deepEqual(questions.current.map(q=>q.number),['2','3']);
  assert.equal(questions.questions[0].answer.value,'price');
  const [q]=questions.current;
  assert.equal(q.prompt,'What is price after price = 25?');
  assert.equal(q.answer.value,'It is 25.');
  const value='25\n## Round 99\n### Question 42\n```';
  await workspace.saveCurrent(answer,{content,baseContent:content,answers:[{...q,value}]});
  const reopened=new Workspace();
  await reopened.open(root);
  const saved=await reopened.companion(guide);
  assert.deepEqual(saved.questions.current.map(q=>q.number),['2','3']);
  assert.equal(saved.questions.current[0].answer.value,value);
  assert.equal((saved.content.match(/\*\*Student answer · /g)||[]).length,2);
  assert.doesNotMatch(saved.content,/(?<!\r)\n/);
  const records=analyzeAnswerRecords(saved.content);
  assert.deepEqual(records.rounds.map(r=>r.round),['Round 1','Round 2']);
  assert.equal(records.rounds[1].markers.studentAnswer,2);
  assert.match(records.rounds[0].mentorSections[0].content,/Question 88/);
  assert.match(records.rounds[1].content,/It is 25\./);
  assert.match(records.finalReview.content,/Question 91/);
  assert.match(records.answerKey.content,/Question 92/);
  assert.equal(records.blocks.map(r=>r.content).join(''),saved.content);
  assert.equal((await reopened.read(profile)).content,handoff);
});

test('English round headings navigate to the matching explanation, skipping mentions in titles',async()=>{
  const {roundNumber,roundAnchor}=await import('../src/learning-flow.mjs');
  assert.equal(roundNumber('Round 2 · Assignment'),2);
  assert.equal(roundNumber('Review of round 1'),null);
  assert.equal(roundAnchor(['Variables','Round 1','Names','Round 2','Values'],2),3);
});

test('protocol handoff and mastery table ignore code samples, comments and placeholder records',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'desk-profile-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  await fs.mkdir(path.join(root,'我的学习'));
  const workspace=new Workspace();
  await workspace.open(root);
  const pathToProfile=path.join(root,profile);
  const example=['~~~markdown','## 🚦 Current handoff','| Current subject | Example |','~~~',
    '<!--','## Current handoff','| Current subject | Old |','-->',''].join('\n');
  const template=['## Handoff Status','| Item | Current state |','| --- | --- |',
    '| **Current subject** | <subject name> |','| **Current lesson** | #NN <lesson> |',
    '| **Teaching guide** | `<path>` |','| **Answer document** | `<path>` |',
    '| **Current progress** | <guide published, answer document empty> |',
    '','~~~markdown','| Current round | Round 99 |','~~~','',
    '## 📊 Mastery table','| Topic | Status | Assessed | Notes |','| --- | --- | --- | --- |',
    '| Variables | ✅ Mastered | 2026-12-01 | Tested |','| Lists | ⚠️ Partially mastered | — | — |',
    '| Loops | ⏳ Awaiting answer | — | — |','| <topic> | ✅ Mastered | — | — |'].join('\n');
  await fs.writeFile(pathToProfile,example+template);
  const {learning,progress}=await relevantDocuments(workspace);
  for(const key of ['subject','lesson','round','status','guidePath','answerPath'])assert.equal(learning[key],null,key);
  assert.ok(learning.warnings.some(w=>w.includes('尚未开始')));
  assert.equal(progress.overall,'学习档案 · 1 / 3 项已掌握');
  await fs.writeFile(pathToProfile,'## 🚦 当前交接状态\n| 当前学科 | `<学科名>` |\n| 当前课次 | `#NN <课名>` |');
  const blank=(await relevantDocuments(workspace)).learning;
  assert.equal(blank.subject,null);
  assert.equal(blank.lesson,null);
});

test('bilingual questions, template slots and feedback stay separate from answers',()=>{
  const source='## 第一轮\n### 问题 1\n原题\n\n**我的回答**\n\n原答\n\n## Round 2\n**Question 2**: Write a loop.\n\n**My answer**\n\n<Leave blank; plain prose for text, an empty language-tagged code fence for code.>\n\n**Tutor feedback**\n\nKeep trying.\n\n## Round 2 · Assessment\n### Question 55\n\n## Answer key\n### Question 56\n';
  const parsed=parseQuestions(source);
  assert.deepEqual(parsed.questions.map(q=>q.number),['1','2']);
  assert.equal(parsed.current.length,1);
  const [q]=parsed.current;
  assert.equal(q.prompt,'Write a loop.');
  assert.equal(q.answer.value,'');
  const saved=appendAnswers(source,{[q.id]:'for item in items: print(item)'});
  assert.ok(saved.indexOf('**Student answer ·')<saved.indexOf('**Tutor feedback**'));
  assert.equal(parseQuestions(saved).current[0].answer.value,'for item in items: print(item)');
  assert.deepEqual(analyzeAnswerRecords(saved).rounds.map(r=>r.round),['第一轮','Round 2']);
  const named=parseQuestions('## Placement round\n### Question 1\nStart.\n## Feynman round · Question 2\nExplain.');
  assert.equal(named.round,'Feynman round');
  assert.deepEqual(named.current.map(q=>q.number),['2']);
});
