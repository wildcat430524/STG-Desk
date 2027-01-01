'use strict';
// Hidden Electron, real preload + renderer + disk, no network or student data.
const {app}=require('electron');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const os=require('node:os');
process.argv.push('--smoke-test');
process.env.STG_SMOKE_HIDDEN='1';
process.env.STG_TUTOR_PROVIDER='codex';
let sends=0;
require('../lib/codex-service.cjs').CodexService=class {
  async getStatus(){return {available:true};}
  async getModels(){return {sessions:[],models:[]};}
  async send(){sends++;throw Error('Unexpected send');}
  async close(){}
};
const smoke=require.resolve('../electron/smoke.cjs');
require.cache[smoke]={id:smoke,filename:smoke,loaded:true,exports:async(win,application,dispose)=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'stg-review-ui-'));
  const root=path.join(base,'Python 入门');
  const out=process.env.STG_SMOKE_OUTPUT;
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const js=cmd=>win.webContents.executeJavaScript(cmd,true);
  const el=s=>'document.querySelector('+JSON.stringify(s)+')';
  const click=s=>js(el(s)+'.click()');
  const fill=(s,value)=>js('(()=>{const e='+el(s)+';e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("input",{bubbles:true}))})()');
  const wait=async condition=>{
    for(let i=0;i<140;i++){
      if(await js('document.documentElement.dataset.busy!=="true" && ('+condition+')'))return;
      await pause(50);
    }
    throw Error('Timeout: '+condition+' | '+await js(el('#toast')+'?.textContent'));
  };
  const present=s=>wait('!!'+el(s));
  const shot=async name=>{
    if(!out)return;
    await fs.mkdir(out,{recursive:true});
    // A hidden Chromium surface may hold the previous compositor frame.
    await js('document.getAnimations().forEach(a=>{if(Number.isFinite(a.effect.getTiming().iterations)) a.finish()})');
    const capture=()=>win.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true});
    await capture();
    win.webContents.invalidate();
    await pause(360);
    await fs.writeFile(path.join(out,name+'.png'),(await capture()).toPNG());
    assert.equal(win.isVisible(),false);
  };
  const worksheet=`## 第一轮

### 问题 1：交换两个变量

现在 x = 1，y = 2。怎样让 x 和 y 交换值？

**我的回答**

x = y
y = x

### 问题 2：赋值顺序

变量 a 的初值是 2。执行 a = a + 1 后，a 是多少？

**我的回答**

先计算右边，所以是 3。

## 导师反馈

问题 1：❌ 第二行用到的 x 已经是新值。想想怎样保留原来的值。

| 步骤 | 评语 |
| --- | --- |
| 1 | 覆盖了 x 的原值。 |
| 2 | 读到的是新值。 |

问题 2：提示后完成。先求右边的值，再赋给左边的名字。

<!-- stg-review: 1 incorrect -->

<!-- stg-review: 2 assisted -->

## 第二轮

### 问题 3：列表引用

用自己的话说明两个变量引用同一列表的含义。

**我的回答**

共享同一个对象。

## 导师评估

问题 3：独立答对。

## 最终复评结果

待填写
`;
  let code=0;
  try{
    assert.equal(win.isVisible(),false);
    win.setSize(1180,790);
    await fs.cp(path.join(__dirname,'../demo/StepsToGreat'),root,{recursive:true});
    const course=path.join(root,'我的学习/学科/Python/01-认识变量');
    const answer=path.join(course,'01_学生回答.md');
    const profile=path.join(root,'我的学习/00-学习档案.md');
    const profileText=(await fs.readFile(profile,'utf8')).replace('当前轮次 | 第一轮','当前轮次 | 第二轮');
    await fs.writeFile(profile,profileText);
    await fs.writeFile(answer,worksheet);
    await fs.writeFile(path.join(course,'01_教学引导.md'),'# 变量\n\n## 第一轮\n\n交换与赋值\n\n## 第二轮\n\n列表引用\n');
    await present('#welcome-import');
    await js('document.querySelector("#recent").innerHTML=\'<button id="recent-open"></button>\';document.querySelector("#recent-open").dataset.root='+JSON.stringify(root)+';document.querySelector("#recent-open").click()');
    await wait(el('#answer-0')+'?.value==="共享同一个对象。"');
    await wait(el('#tree [data-recall=book] small')+'?.textContent==="2"');
    await fill('#answer-0','本轮还没保存的思路');
    await click('[data-quick-round][data-shared="1"]');
    await present('[data-recall=round]');
    assert.equal(await js(el('#answer-records details')+'.open'),false);
    await js(el('#answer-records details')+'.open=true');
    assert.match(await js(el('#answer-records')+'.innerText'),/第二行用到/);
    assert.doesNotMatch(await js(el('#answer-records')+'.innerText'),/stg-review:/);
    await js(el('#answer-records details')+'.open=false');
    win.setSize(1050,720);
    await pause(100);
    assert.equal(await js(el('#tree [data-recall=book]')+'.getBoundingClientRect().right<='+el('#tree')+'.getBoundingClientRect().right+1'),true);
    await click('[data-recall=round]');
    await present('[data-filter=current][aria-pressed=true]');
    assert.equal(await js('document.querySelectorAll("[data-practice]").length'),2);
    await shot('01-round');
    await click('#review-start');
    await present('#review-entry');
    assert.equal(await js(el('#review-sheet')+'.textContent.includes("第二行用到")'),false);
    assert.equal(await js(el('#review-sheet')+'.textContent.includes("覆盖了 x")'),false);
    assert.equal(await js(el('#review-sheet')+'.textContent.includes("x = y")'),false);
    await fill('#review-entry','先保留 x 的值，再交换。');
    await shot('02-blind');
    await click('#modal-close');
    await click('[data-recall=round]');
    await present('#review-start');
    await click('#review-start');
    await wait(el('#review-entry')+'?.value==="先保留 x 的值，再交换。"');
    await click('#review-reveal');
    await present('[data-rate=good]');
    assert.match(await js(el('#review-diff')+'.innerText'),/第二行用到/);
    assert.deepEqual(await js('Array.from(document.querySelectorAll("#review-feedback tr"),r=>Array.from(r.cells,c=>c.textContent))'),
      [['步骤','评语'],['1','覆盖了 x 的原值。'],['2','读到的是新值。']]);
    assert.doesNotMatch(await js(el('#review-diff')+'.innerText'),/提示后完成/);
    assert.equal(await js(el('#modal-actions')+'.clientWidth>='+el('#modal-actions')+'.scrollWidth'),true);
    await shot('03-compare');
    await click('[data-rate=assisted]');
    await present('.review-notice');
    await click('#modal-close');
    await click('#back-current');
    await wait(el('#answer-0')+'?.value==="本轮还没保存的思路"');
    await click('#go-home');
    await wait(el('#home-reviews small')+'.innerText.includes("1 题到期")');
    await shot('04-home');
    await click('#home-reviews');
    await present('[data-filter=due][aria-pressed=true]');
    await click('#review-start');
    await present('#review-entry');
    await click('#review-reveal');
    await present('[data-rate=again]');
    assert.equal(await js('!!'+el('[data-rate=good]')),false);
    await click('[data-rate=again]');
    await present('.review-notice');
    await click('[data-filter=all]');
    await present('[data-filter=all][aria-pressed=true]');
    await fill('#review-query','列表引用');
    assert.equal(await js('document.querySelectorAll("[data-toggle]").length'),1);
    await click('[data-toggle]');
    await wait(el('[data-toggle]')+'.textContent==="移出计划"');
    await click('#modal-close');
    await click('#home-resume');
    await wait(el('#answer-0')+'?.value==="本轮还没保存的思路"');
    await click('#app-language [data-locale=en]');
    await wait('document.documentElement.lang.startsWith("en")');
    await click('[data-answer-tab=records]');
    await present('[data-recall=book]');
    await click('#tree [data-recall=book]');
    await present('[data-filter=all]');
    await click('[data-filter=book]');
    await wait('document.querySelectorAll("[data-practice]").length===3');
    await js('document.documentElement.dataset.appTheme="dark"');
    await shot('05-book-en');
    await click('#review-start');
    await present('#review-entry');
    await click('#modal-actions button:nth-child(2)');
    await wait('!'+el('#review-sheet'));
    const draft=await js('window.stg.dshState().then(s=>s.draft)');
    assert.match(draft,/fresh problem/);
    assert.equal(sends,0);
    assert.equal(await fs.readFile(answer,'utf8'),worksheet);
    assert.equal(await fs.readFile(profile,'utf8'),profileText);
    console.log('PASS review UI, blind practice, draft restore, self-rating, manual scheduling, language, variation and original files');
  } catch(e) {
    code=1;
    await shot('error');
    console.error(e.stack,await js(el('#toast')+'?.textContent'));
  } finally {
    await dispose();
    await fs.rm(base,{recursive:true,force:true});
    app.exit(code);
  }
}};
require('../electron/main.cjs');
