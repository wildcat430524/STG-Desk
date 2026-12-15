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
