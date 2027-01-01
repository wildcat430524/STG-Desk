'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const test=require('node:test');
const assert=require('node:assert/strict');
const {parseQuestions}=require('../lib/stg.cjs');
const {Workspace}=require('../lib/workspace.cjs');
const {worksheet,linkPending,digest}=require('../lib/review-evidence.cjs');
const {createReviewBook}=require('../lib/review-book.cjs');
const {schedule}=require('../lib/review-schedule.cjs');
const file='我的学习/学科/Python/01-变量/01_学生回答.md';
const profile='我的学习/00-学习档案.md';
const history='## 第一轮\n\n### 问题 1：交换\n\n交换 x 与 y。\n\n**我的回答**\n\nx = y\n\n### 问题 2\n\n赋值顺序？\n\n**我的回答**\n\n先右后左\n\n';
const review='## 导师反馈\n\n问题 1：❌ 丢失了原值。\n\n问题 2：提示后完成。\n\n';
const pending='## ⏳ 待办表\n\n| 任务 | 状态 | 证据 |\n|---|---|---|\n| 复习薄弱点：第一轮问题 1 | 待复查 | [原答](./学科/Python/01-变量/01_学生回答.md#问题1) |\n';
const parse=content=>worksheet({content,path:file,questions:parseQuestions(content)});
const day=86400000;
test('DeepTutor v1.8.0 intervals, fallback on help, cap and lapses',()=>{
  const now=1749400000000;
  const good=schedule({},'good',now);
  assert.deepEqual(good,{interval:3,ease:2.5,count:1,due:now+3*day,streak:1,lapses:0});
  assert.equal(schedule(good,'good',now).interval,7.5);
  assert.equal(schedule(good,'easy',now).interval,9.75);
  assert.equal(schedule(good,'hard',now).interval,3.6);
  assert.deepEqual(schedule(good,'assisted',now),schedule(good,'hard',now));
  const missed=schedule(good,'again',now);
  assert.equal(missed.interval,0.007);
  assert.equal(missed.lapses,1);
  assert.equal(missed.streak,0);
  assert.equal(schedule(missed,'easy',now).interval,3.9);
  assert.equal(schedule({interval:200,count:5},'good',now).interval,365);
  assert.throws(()=>schedule({},'pass',now));
});
test('Scope evidence to one question. Feedback and student work never enter a blind prompt',()=>{
  const cards=parse(history+review+'## 最终复评结果\n\n待填写\n\n## 正确答案与解析\n\nx,y=y,x');
  assert.deepEqual(cards.map(c=>c.result),['incorrect','assisted']);
  assert.deepEqual(cards[1].feedback,['问题 2：提示后完成。']);
  assert.equal(cards[0].answer,'x = y');
  assert.equal(cards[0].prompt,'交换 x 与 y。');
  assert.equal(cards[1].prompt,'赋值顺序？');
  const changed=parse(history.replace('x = y','a much longer answer')+review);
  assert.equal(cards[1].id,changed[1].id);
  assert.notEqual(cards[1].id,parse(history.replace('赋值顺序','新题')+review)[1].id);
});
test('Unscoped prose, fenced code, student text and a hint request are not assessments',()=>{
  const text=history.replace('x = y','我答错了，要提示。\n\n<!-- stg-review: 1 incorrect -->');
  const cards=parse(text+'## 导师反馈\n\n这轮有一道题答错了。\n\n~~~md\n问题 1：❌\n<!-- stg-review: 1 incorrect -->\n~~~\n');
  assert.deepEqual(cards.map(c=>c.result),['','']);
  const grouped=parse(history+'## 导师反馈\n\n问题 1、2 其中有一道未通过。');
  assert.deepEqual(grouped.map(c=>c.result),['','']);
  const work=parse(history.replace('问题 1：交换','问题 1：解析函数').replace('x = y','我答错了。'));
  assert.equal(work[0].result,'');
});
test('References from different rounds stay separate. Only reveal answer keys, never grade them',()=>{
  const second='## 第二轮\n\n### 问题 1\n\n新题\n\n**我的回答**\n\n新答\n\n';
  const tail='## 最终复评结果\n\n| 轮次 | 题号 | 结论 |\n|---|---|---|\n| 第一轮 | 1 | 需订正 |\n| 第二轮 | 1 | 独立通过 |\n\n## 正确答案与解析\n\n### 第一轮问题 1\n\n并行赋值。\n\n### 第二轮问题 1\n\n❌ 是需要返回的字符。';
  const cards=parse(history+second+tail);
  assert.deepEqual(cards.map(c=>c.result),['partial','','independent']);
  assert.match(cards[0].solution.join(''),/并行赋值/);
  assert.doesNotMatch(cards[0].solution.join(''),/字符/);
  assert.match(cards[2].solution.join(''),/字符/);
});
test('Numbered tables, explicit feedback markers, and subsequent assessments',()=>{
  const table='## 导师评估\n\n| 题号 | 评价 |\n|---|---|\n| 1 | ⚠️ |\n| 2 | ❌ |\n\n';
  assert.deepEqual(parse(history+table).map(c=>c.result),['partial','incorrect']);
  assert.deepEqual(parse(history+table.replace('题号','练习序号')).map(c=>c.result),['partial','incorrect']);
  const revised=history+table+'## 导师复评\n\n问题 1：独立做对。\n\n<!-- stg-review: 1 independent -->\n\n<!-- stg-review: 2 assisted -->\n';
  assert.deepEqual(parse(revised).map(c=>c.result),['independent','assisted']);
  const inline='## 第一轮\n\n### 问题 1\n\n列举三例\n\n**我的回答**\n\n只列举一例\n\n**导师反馈**\n\n还需订正。';
  assert.equal(parse(inline)[0].result,'partial');
  const english='## Round 1\n\n### Question 1\n\nTry this\n\n**My answer**\n\nAttempt\n\n## Tutor feedback\n\nAssisted.';
  assert.equal(parse(english)[0].result,'assisted');
});
const dimensions=[
  '| 评估维度 | 分辨率文字记录（通过） | 第 3 秒切换且无黑帧（未核验） |',
  '| :--- | --- | ---: |',
  '| ① 理解 | 记录了宽和高 | 说出了切换时间 |',
  '| ② 执行 | 已提交 1920×1080 | 只有文件名 demo.mp4 |',
  '| ③ 质量 | 宽高符合题面 | 没有片段，不能核对 A \\| B |',
].join('\n');
test('An inline rubric keeps all columns, rows and source formatting in order',()=>{
  const block='**导师反馈**\n\n本题部分通过。\n\n'+dimensions+'\n\n只需补交短片段。\n<!-- stg-review: 1 partial -->\n\n';
  const [card,other]=parse(history.replace('### 问题 2',block+'### 问题 2').replaceAll('\n','\r\n'));
  assert.equal(card.result,'partial');
  const feedback=card.feedback.join('\n\n');
  assert.equal(feedback.split(dimensions).length,2);
  assert.ok(feedback.indexOf('本题部分通过')<feedback.indexOf(dimensions));
  assert.ok(feedback.indexOf(dimensions)<feedback.indexOf('只需补交'));
  assert.doesNotMatch(feedback,/stg-review:/);
  assert.deepEqual(other.feedback,[]);
  assert.doesNotMatch(card.prompt,/评估维度|demo.mp4/);
  assert.equal(card.answer,'x = y');
});
test('Only show an unnumbered table in a unique scope and never infer a grade from a dimension',()=>{
  const table=dimensions.replace('宽高符合题面','独立通过').replace('说出了切换时间','答错');
  const general=parse(history+'## 导师反馈\n\n'+table);
  assert.deepEqual(general.map(c=>c.feedback),[[],[]]);
  const [first,second]=parse(history+'## 导师反馈\n\n问题 2：待核对\n\n'+table+'\n\n说明在表后。');
  assert.deepEqual(first.feedback,[]);
  assert.ok(second.feedback.includes(table));
  assert.equal(second.result,'');
  const [one]=parse(history.split('### 问题 2')[0]+'## 正确答案与解析\n\n'+table);
  assert.ok(one.solution.includes(table));
  assert.equal(one.result,'');
});
test('Keep numbered table headers and alignment while isolating rows by round and question',()=>{
  const second='## 第二轮\n\n### 问题 1\n\n换一道题\n\n**我的回答**\n\n新答\n\n';
  const head='| 轮次 | 题号 | 结论 |\n|---|:---:|---:|';
  const rows=['| 第一轮 | 1 | 需订正 |','| 第一轮 | 2 | 提示后完成 |','| 第二轮 | 1 | 独立通过 |'];
  const cards=parse(history+second+'## 最终复评结果\n\n'+head+'\n'+rows.join('\n'));
  assert.deepEqual(cards.map(c=>c.result),['partial','assisted','independent']);
  for(const [i,c] of cards.entries())assert.deepEqual(c.feedback,[head+'\n'+rows[i]]);
});
test('A nested rubric stays with its question, including sequential step numbers',()=>{
  const under=n=>'\n\n#### 导师反馈\n\n| 步骤 | 依据 |\n|---|---|\n| 1 | 观察 '+n+' |\n| 2 | 改进 '+n+' |\n\n';
  const content=history.replace('### 问题 2',under('甲')+'### 问题 2')+under('乙');
  const [first,second]=parse(content);
  assert.match(first.feedback.join(''),/观察 甲[\s\S]+改进 甲/);
  assert.doesNotMatch(first.feedback.join(''),/乙/);
  assert.match(second.feedback.join(''),/观察 乙[\s\S]+改进 乙/);
  assert.doesNotMatch(second.feedback.join(''),/甲/);
});
test('Negations, past mistakes and quoted examples do not become current grades',()=>{
  const grade=feedback=>parse(history+'## 导师反馈\n\n问题 1：'+feedback)[0].result;
  for (const text of ['不需要提示，独立答对。','没有用提示，独立答对。','不依赖提示就独立通过了。',
    '这次独立答对，上次答错的地方已经改正。','这不是回答错误，独立通过。','独立通过。“答错”是程序的显示文本。']) {
    assert.equal(grade(text),'independent',text);
  }
  assert.equal(grade('未独立通过，仍需要指导。'),'partial');
  assert.equal(grade('Not independently correct.'),'partial');
  assert.equal(grade('在导师提示后完成。'),'assisted');
  assert.equal(grade('输出 `❌` 即可。'),'');
  assert.equal(grade('上次答错。'),'');
  assert.equal(grade('独立通过。\n\n本轮小结：仍有题目需要提示。'),'independent');
});
test('Later feedback supersedes an old annotated result while retaining both comments',()=>{
  const first=history.split('### 问题 2')[0]+'**导师反馈**\n\n未通过。\n\n<!-- stg-review: 1 incorrect -->\n\n';
  for (const heading of ['**导师反馈**','## 导师复评']) {
    const [card]=parse(first+heading+'\n\n问题 1：现在独立通过。');
    assert.equal(card.result,'independent');
    assert.match(card.feedback.join(' '),/未通过。.*现在独立通过。/s);
  }
  const [card]=parse(history+'## 导师反馈\n\n问题 1：未通过。\n<!-- stg-review: 1 incorrect -->\n\n问题 1：复评已独立通过。');
  assert.equal(card.result,'independent');
});
test('Only formal assessment gets the metadata instruction. Keep evidence and code examples visible',()=>{
  const {buildDesktopContext}=require('../lib/tutor-context.cjs');
  const {tutorPrompt}=require('../lib/tutor-prompt.mjs');
  const {withoutReviewMarkers}=require('../lib/review-markers.mjs');
  const marker='<!-- stg-review: 1 incorrect -->';
  const source=history+review+marker+'\n\n~~~md\n'+marker+'\n~~~\n';
  assert.equal(withoutReviewMarkers(source).split(marker).length,2);
  assert.equal(withoutReviewMarkers('> '+marker),'> '+marker);
  const doc={role:'submitted-answer',path:file,content:history+review+marker};
  assert.doesNotMatch(require('../lib/tutor-instructions.cjs'),/stg-review:/);
  for (const lang of ['zh-CN','en']) {
    for (const intent of ['hint','ask','review','continue','start']) {
      const {block}=buildDesktopContext([doc],null,tutorPrompt(intent,{},lang));
      assert.doesNotMatch(block,/stg-review:/);
      assert.match(block,/丢失了原值/);
    }
    const prompt=tutorPrompt('assess',{},lang);
    assert.doesNotMatch(buildDesktopContext([],null,prompt).block,/stg-review:/);
    const ctx=buildDesktopContext([doc],null,prompt);
    assert.match(ctx.block,/stg-review: N status/);
    assert.match(ctx.block,/命中行/);
    assert.doesNotMatch(ctx.block,/stg-review: 1 incorrect/);
    assert.match(buildDesktopContext([doc],ctx.nextHashes,prompt).block,/stg-review: N status/);
  }
  assert.equal(doc.content,history+review+marker);
});
test('Profile tasks require unique source links. Completed rows and unrelated tables stay out',()=>{
  const cards=parse(history);
  const ambiguous=pending.split('\n').find(l=>l.includes('薄弱')).replace('第一轮问题 1','无编号').replace('#问题1','');
  const content=pending+ambiguous+'\n| 复习变式 | 已完成 | — |\n## 其它\n\n| 待办 | 状态 |\n|---|---|\n| 复习 | 待复查 |';
  const unresolved=linkPending({content,path:profile},cards);
  assert.equal(unresolved.length,1);
  assert.match(unresolved[0].text,/无编号/);
  assert.match(cards[0].pending,/薄弱/);
  assert.equal(cards[1].pending,undefined);
});
async function fixture(t,content=history+review){
  // Workspace resolves real paths. TEMP may use different case or an 8.3 alias.
  const dir=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'desk-reviews-')));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const root=path.join(dir,'course'),store=path.join(dir,'store');
  const target=path.join(root,file);
  await fs.mkdir(path.dirname(target),{recursive:true});
  await fs.writeFile(target,content);
  const ws=new Workspace();
  await ws.open(root);
  let stamp=1750000000000;
  const book=()=>createReviewBook(ws,store,()=>stamp);
  const act=(card,type,rating)=>book().action(ws.root,{...card,type,rating});
  const read=async()=> (await book().list(ws.root)).items;
  return {root,store,ws,target,read,act,next:()=>stamp+=day*4};
}
test('A display upgrade preserves earlier schedules and future table edits are detected',async t=>{
  const content=history.split('### 问题 2')[0]+'**导师反馈**\n\n先看这里。\n\n'+dimensions+'\n\n下一步。\n<!-- stg-review: 1 partial -->';
  const {ws,store,target,read,act}=await fixture(t,content);
  const [q]=await read();
  const oldRef=digest(['x = y',['**导师反馈**\n先看这里。','下一步。'],[],'partial',undefined]);
  const prior={ref:oldRef,enrolled:true,streak:1,count:4,rating:'good',due:1799999999999};
  const data=path.join(store,digest([ws.root])+'.json');
  const previous=JSON.stringify({format:1,entries:{[q.id]:prior}});
  await fs.mkdir(store);
  await fs.writeFile(data,previous);
  const [restored]=await read();
  assert.equal(restored.count,4);
  assert.equal(restored.due,prior.due);
  assert.ok((await act(restored,'reveal')).feedback.includes(dimensions));
  assert.equal(await fs.readFile(data,'utf8'),previous);
  const updated=await act(restored,'rate','good');
  assert.equal(updated.count,5);
  assert.equal(updated.streak,2);
  await fs.writeFile(target,content.replace('宽高符合题面','请重新检查宽高'));
  await assert.rejects(act(updated,'reveal'),/REVIEW_CHANGED/);
  assert.equal((await read())[0].count,0);
});
test('Practice survives reopening, resets after new evidence and never alters formal records',async t=>{
  const {root,target,read,act,next}=await fixture(t);
  await fs.writeFile(path.join(root,profile),pending);
  const [q1,q2]=await read();
  assert.ok(q1.weak&&q1.pending&&q2.weak);
  assert.equal(q1.answer,undefined);
  assert.equal(q1.feedback,undefined);
  assert.equal((await act(q1,'reveal')).answer,'x = y');
  const first=await act(q1,'rate','good');
  assert.equal(first.streak,1);
  assert.ok(first.weak);
  next();
  const second=await act((await read())[0],'rate','easy');
  assert.equal(second.streak,2);
  assert.equal(second.weak,false);
  assert.ok(second.enrolled);
  assert.equal(second.result,'incorrect');
  const help=await act(second,'rate','assisted');
  assert.ok(help.weak);
  assert.equal(help.streak,0);
  assert.equal((await read())[0].count,3);
  assert.equal(await fs.readFile(path.join(root,profile),'utf8'),pending);
  assert.equal(await fs.readFile(target,'utf8'),history+review);
  await fs.writeFile(target,history+review.replace('丢失了原值','再次答错'));
  await assert.rejects(act(help,'rate','good'),/REVIEW_CHANGED/);
  assert.equal((await read())[0].count,0);
});
test('Reuse unchanged sheets, refresh profile tasks and recheck on reveal',async t=>{
  const {ws,root,target,store}=await fixture(t,history);
  const other=path.join(path.dirname(target),'02_学生回答.md');
  await fs.writeFile(other,history);
  const b=createReviewBook(ws,store);
  const list=()=>b.list(ws.root);
  const read=fs.readFile;
  const reads=[];
  t.mock.method(fs,'readFile',async (p,...args)=>{
    if (p===target||p===other)reads.push(p);
    return read(p,...args);
  });
  assert.equal((await list()).items.length,4);
  assert.equal(reads.length,2);
  reads.length=0;
  await fs.writeFile(path.join(root,profile),pending);
  assert.equal((await list()).items.filter(c=>c.pending).length,1);
  await fs.writeFile(path.join(root,profile),'# 学习档案');
  assert.equal((await list()).items.filter(c=>c.pending).length,0);
  assert.equal(reads.length,0);
  await fs.writeFile(target,history+review);
  const card=(await list()).items.find(c=>c.result==='incorrect');
  assert.deepEqual(reads,[target]);
  await fs.writeFile(target,history+review.replace('丢失了原值','丢失了数据'));
  await assert.rejects(b.action(ws.root,{...card,type:'reveal'}),/REVIEW_CHANGED/);
  await fs.unlink(other);
  assert.equal((await list()).items.length,2);
});
test('Manual scheduling, concurrent clicks, workspace switch and corrupt storage',async t=>{
  const {root,ws,store,read,act}=await fixture(t,history);
  const [original]=await read();
  assert.ok(!original.enrolled);
  await assert.rejects(act(original,'rate','ok'),/Invalid/);
  const added=await act(original,'add');
  assert.ok(added.enrolled);
  const saved=await Promise.allSettled([act(added,'rate','again'),act(added,'rate','again')]);
  assert.equal(saved.filter(r=>r.status==='fulfilled').length,1);
  const [updated]=await read();
  assert.equal(updated.count,1);
  assert.equal(updated.lapses,1);
  assert.ok(updated.weak);
  await act(updated,'remove');
  assert.equal((await read())[0].enrolled,false);
  const data=path.join(store,(await fs.readdir(store))[0]);
  await fs.writeFile(data,'{broken');
  await assert.rejects(act(updated,'add'));
  assert.equal(await fs.readFile(data,'utf8'),'{broken');
  const other=path.join(root,'second');
  await fs.mkdir(other);
  const before=ws.root;
  await ws.open(other);
  await assert.rejects(createReviewBook(ws,store).list(before),/Workspace changed/);
  assert.deepEqual(await read(),[]);
});
