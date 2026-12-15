const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {Workspace}=require('../lib/workspace.cjs');
const {relevantDocuments}=require('../lib/documents.cjs');
test('document navigation contains the active lesson and explicit local references, excludes unrelated files',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'stg-documents-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  await fs.cp(path.join(__dirname,'../demo/StepsToGreat'),root,{recursive:true});
  const guide='我的学习/学科/Python/01-认识变量/01_教学引导.md';
  await fs.writeFile(path.join(root,'无关文件.md'),'不要出现在导航');
  await fs.writeFile(path.join(root,'引用资料.md'),'被当前课引用');
  await fs.appendFile(path.join(root,guide),'\n[当前资料](../../../../引用资料.md)\n[越界](../../../../../outside.md)');
  const ws=new Workspace();await ws.open(root);
  const result=await relevantDocuments(ws);
  assert(result.documents.some(d=>d.path===guide));
  assert(result.documents.some(d=>d.kind==='answer'&&d.access==='读写'));
  assert(result.documents.some(d=>d.path==='引用资料.md'));
  assert(!result.documents.some(d=>d.path==='无关文件.md'||d.path.includes('outside')));
});

test('a saved teaching round keeps the chapter answer document beside it',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'stg-round-documents-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  await fs.cp(path.join(__dirname,'../demo/StepsToGreat'),root,{recursive:true});
  const dir='我的学习/学科/Python/01-认识变量/';
  const round=dir+'第1轮_教学引导.md',answer=dir+'01_学生回答.md';
  await fs.writeFile(path.join(root,round),'# Python · 认识变量｜第一轮教学引导\n\n本轮完整讲解');
  const ws=new Workspace();await ws.open(root);
  assert.equal((await ws.companion(round)).path,answer);
  const result=await relevantDocuments(ws,{currentPath:round});
  assert.deepEqual(result.documents.filter(d=>d.kind==='guide'||d.kind==='answer').map(d=>d.path),[round,answer]);
});

test('named rounds use the same cumulative Markdown companion for navigation, reading and saving',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'stg-named-round-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const guide='费曼诊断轮_教学引导.markdown',answer='01_学生回答.markdown';
  const original='## 第一轮\n### 问题 1\n旧题\n**我的回答**\n原答 A\n\n## 导师评估\n反馈\n\n';
  const current='## 费曼诊断轮\n**问题 1**：换个例子\n**你的回答**：原答 B\n**导师反馈**：补充说明\n';
  await fs.writeFile(path.join(root,guide),'# 费曼诊断轮');
  await fs.writeFile(path.join(root,answer),original+current);
  const ws=new Workspace();await ws.open(root);
  const doc=await ws.companion(guide);
  assert.equal(doc.path,answer);
  assert.equal(doc.questions.current.length,1);
  assert.equal(doc.questions.current[0].answer.value,'原答 B');
  assert.equal(doc.questions.current[0].prompt,'换个例子');
  assert.equal((await relevantDocuments(ws,{currentPath:guide})).documents.find(d=>d.kind==='answer').path,answer);
  const result=await ws.saveCurrent(answer,{content:doc.content,baseContent:doc.content,answers:[{...doc.questions.current[0],value:'补充例子'}]});
  assert.ok(result.content.startsWith(original+current.split('**导师反馈**')[0]));
  assert.ok(result.content.endsWith('**导师反馈**：补充说明\n'));
  assert.equal((await ws.companion(guide)).questions.current[0].answer.value,'补充例子');
});
