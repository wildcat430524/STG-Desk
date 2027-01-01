const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {validImage,svgResponse}=require('../lib/svg-asset.cjs');
test('standalone local SVG keeps styles and fragment references, isolates each document',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'desk-svg-'));
  t.after(()=>fs.rm(dir,{force:true,recursive:true}));
  const file=path.join(dir,'步骤 (1).svg');
  const svg='<?xml version="1.0"?><!-- 课程 --><svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="ink"/></defs><style>.p {fill: url("#ink")}</style><use href="#ink"/></svg>';
  await fs.writeFile(file,svg);
  const response=await svgResponse(file);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'image/svg+xml; charset=utf-8');
  assert.match(response.headers.get('content-security-policy'),/default-src 'none'.*sandbox/);
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  assert.equal(await response.text(),svg);
  await fs.writeFile(file,'<svg><script/></svg>');
  assert.equal((await svgResponse(file)).status,403);
  await fs.writeFile(file,' '.repeat(2*1024*1024+1));
  assert.equal((await svgResponse(file)).status,413);
});
test('standalone SVG refuses active content, imports and external references',()=>{
  for(const node of ['<script/>','<a href="#x"/>','<image/>','<foreignObject/>','<animate/>','<svg:script/>','<?xml-stylesheet?>','<!DOCTYPE svg>','<!ENTITY x "test">','<![CDATA[x]]>','<g onload="f()"/>','<g fill="url(https://example.test)"/>','<use xlink:href="elsewhere.svg#x"/>','<style>@import "test";</style>','<g xml:base="https://example.test"/>']){
    assert.equal(validImage('<svg>'+node+'</svg>'),false,node);
  }
  assert.equal(validImage('<svg><path fill="url(#ink)"/><use href = "#shape"/></svg>'),true);
});
test('navigation keeps first-round explanations in view and anchors later rounds by number',async()=>{
  const {roundNumber,roundAnchor}=await import('../src/learning-flow.mjs');
  assert.equal(roundNumber('第 十二 轮'),12);
  const headings=['课程','先理解','示例','第一轮','练习','第2轮'];
  assert.equal(roundAnchor(headings,1),0);
  assert.equal(roundAnchor(headings,2),5);
  assert.equal(roundAnchor(['另一个文件','第2轮'],2),0);
});
test('tutor requests separate formal assessment, quote, hint and first goal',async()=>{
  const {tutorPrompt}=await import('../src/learning-flow.mjs');
  const location={lesson:'变量',guide:'课程/引导.md',answer:'课程/回答.md',round:'第二轮',question:'2'};
  const assessment=tutorPrompt('assess',location);
  for(const value of [...Object.values(location),'正式评估','保留历次原答'])assert.ok(assessment.includes(value));
  assert.match(tutorPrompt('ask',{...location,quote:'一行\n二行'}),/> 一行\n> 二行/);
  assert.match(tutorPrompt('hint',location),/不要给出答案/);
  assert.match(tutorPrompt('start',{goal:'写一个解析器'}),/写一个解析器/);
  assert.match(tutorPrompt('clarify',{},'en'),/one question at a time/);
});

test('a saved single task starts in chat and uses a published first round', async () => {
  const {tutorPrompt}=await import('../src/learning-flow.mjs');
  assert.match(tutorPrompt('start'),/先在对话里.*再保存.*没有在学课.*正式第一轮.*更新档案/);
  assert.match(tutorPrompt('start',{},'en'),/in chat before saving.*no active lesson.*formal Round 1/);
  assert.match(tutorPrompt('continue'),/分轮引导和作答区.*教学总入口.*当前轮次/);
  assert.match(tutorPrompt('continue',{},'en'),/round guide and answer sheet.*guide index.*Current round/);
  const instructions=require('../lib/tutor-instructions.cjs');
  assert.match(instructions,/established basics directly.*common syntax.*Verify specific sources/);
  assert.match(instructions,/casual chat, skip formal verdicts/);
  assert.match(instructions,/In text chat.*Never require an upload to start/);
  assert.match(instructions,/Do not combine unpublished introductory status/);
  assert.match(instructions,/brings their own draft.*leave the revision to them.*finished version only if/);
  assert.match(instructions,/transfer task.*Never preview its key step.*root cause returns.*⏳/);
  assert.match(instructions,/00-课程路线\.md in the subject folder/);
});

test('skill practice drafts respect the task, evidence limits and read-only review',async()=>{
  const {tutorPrompt}=await import('../src/learning-flow.mjs');
  const goal='用英语介绍自己的摄影作品，最后回答听众的问题';
  const start=tutorPrompt('start',{goal});
  assert.ok(start.startsWith(goal));
  assert.match(start,/练什么、交什么、怎样算做到/);
  assert.doesNotMatch(tutorPrompt('clarify',{goal}),/Markdown/);
  assert.match(tutorPrompt('start',{goal:'Compare two data sets'},'en'),/what to share and how to check/);
  assert.match(tutorPrompt('assess'),/实际看到的和我的自述/);
  assert.match(tutorPrompt('assess',{},'en'),/what you observed from what I reported/);
  assert.match(tutorPrompt('review'),/换个条件.*不改记录/);
  assert.match(tutorPrompt('review',{},'en'),/one changed condition.*records unchanged/);
  assert.match(tutorPrompt('continue'),/缺证据就先补证据/);
});

test('performance notes and draft comparisons round-trip as attempts without changing the rubric or feedback',()=>{
  const {parseQuestions,appendAnswers}=require('../lib/stg.cjs');
  const worksheet='## 第一轮\n### 问题 1：跟拍\n记录哪一拍开始失准。\n**我的回答**\n\n### 问题 2：修改旁白\n对照两版开头。\n**我的回答**\n';
  const first='节拍器 80。第 3 拍慢了。\n录音 take1.wav 00:04';
  const second='初稿：我走了。\n改稿：门合上，我没有回头。';
  const [one,two]=parseQuestions(worksheet).current;
  const recorded=appendAnswers(worksheet,{[one.id]:first,[two.id]:second})+'\n## 导师反馈\n录音尚未核实。\n';
  const edited=appendAnswers(recorded,{[one.id]:'重试时降到 72，第三拍跟上了。'});
  assert.ok(edited.includes(first));
  assert.ok(edited.endsWith('## 导师反馈\n录音尚未核实。\n'));
  assert.deepEqual(parseQuestions(edited).current.map(q=>q.answer.value),['重试时降到 72，第三拍跟上了。',second]);
});
