// Real Electron renderer and file I/O. Only the external Codex transport is replaced.
const {app}=require('electron');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const assert=require('node:assert/strict');
process.argv.push('--smoke-test');
let sends=0,connections=0;
const sessions=[{id:'main',title:'变量与赋值'}];
class TestService{
  async getStatus(){connections++;return {available:true};}
  async getModels(){return {sessions,sessionId:'main',models:[{id:'demo',label:'Demo'}]};}
  async newSession(){
    const sessionId='child'+sessions.length;
    sessions.push({id:sessionId,title:'分支问题 '+sessions.length});
    return {sessions,sessionId};
  }
  async selectSession({sessionId}){assert.ok(sessions.some(s=>s.id===sessionId));}
  async send(){sends++;throw new Error('Unexpected automatic send');}
  async close(){}
}
require('../lib/codex-service.cjs').CodexService=TestService;
const smoke=require.resolve('../electron/smoke.cjs');
require.cache[smoke]={id:smoke,filename:smoke,loaded:true,exports:async win=>{
  const base=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'stg-flow-')));
  const root=path.join(base,'Python 入门');
  const out=process.env.STG_SMOKE_OUTPUT||path.join(__dirname,'artifacts/learning-flow');
  await fs.mkdir(out,{recursive:true});
  const dir='我的学习/学科/Python/01-认识变量/';
  const guide=dir+'01_教学引导.md',answer=dir+'01_学生回答.md';
  const history='# 问答\n\n## 第一轮\n\n### 问题 1：赋值\n\n说明含义。\n\n**我的回答**\n\n最初的答案\n\n## 导师反馈\n\n试试看交换次序。\n\n';
  const worksheet=history+'## 第二轮\n\n### 问题 2：执行顺序\n\n执行 x = x + 1 后，x 的值是多少？请说明计算顺序。\n\n**我的回答**\n\n先用 x 的旧值计算 2 + 1，得到 3，再把 3 赋给 x。\n\n## 最终复评结果\n\n待填写\n';
  const diagram="<!--stg-visual {type:'flow',title:'取值顺序',nodes:['读取 x 的值','计算 2 + 1','更新 x 为 3'],steps:['取出 x 当前的值 2','计算右侧表达式，得到 3','将结果重新赋给 x'],} -->";
  const guideText=['# 变量与赋值','## 先看例子','这里是第一轮的铺垫。','## 第一轮','尝试交换语句次序。',...Array(20).fill('比较变量和值。'),'## 第二轮 · 赋值的顺序','先读取右边的值，再把它赋给左边的名字。试着按顺序读下面两行代码。','```python\nx = 2\nx = x + 1\n```',diagram,'### 如果把顺序颠倒呢？','在执行第二行时，右边的 x 代表哪个值？','```mermaid\nflowchart LR\nA[计算右侧] --> B[更新左侧]\n```',...Array(30).fill('再试一次，观察名字与值的关系。'),'![本地图](<./图 (1).svg>)','![拒绝](./bad.svg)'].join('\n\n');
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  const js=code=>win.webContents.executeJavaScript(code,true);
  const q=s=>'document.querySelector('+JSON.stringify(s)+')';
  const click=s=>js(q(s)+'.click()');
  const input=(s,text)=>js('(()=>{const e='+q(s)+';e.value='+JSON.stringify(text)+';e.dispatchEvent(new Event("input",{bubbles:true}))})()');
  const wait=async expr=>{
    for(let i=0;i<150;i++){
      if(await js('document.documentElement.dataset.busy!=="true" && ('+expr+')'))return;
      await pause(70);
    }
    throw Error('Timeout '+expr+' '+await js('document.querySelector("#toast")?.textContent'));
  };
  const shot=async name=>{await pause(330);await fs.writeFile(path.join(out,name+'.png'),(await win.webContents.capturePage()).toPNG());};
  const open=async folder=>{
    await js('document.querySelector("#recent").innerHTML=\'<button id="recent-open"></button>\';document.querySelector("#recent-open").dataset.root='+JSON.stringify(folder)+';document.querySelector("#recent-open").click()');
    await wait(q('#workspace-name')+'.title==='+JSON.stringify(folder));
  };
  const selectQuote=async()=>{
    await js('(()=>{const p=[...document.querySelectorAll("#editor p")].find(p=>p.textContent.includes("先读取右边"));p.scrollIntoView({block:"center"});const range=document.createRange();range.selectNodeContents(p);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);})()');
    await pause(120);
    await js('document.querySelector("#editor").dispatchEvent(new PointerEvent("pointerup",{bubbles:true}))');
    await wait('!!'+q('.study-quote:not(.hidden)'));
  };
  const result=[];
  const state=()=>js('window.stg.dshState()');
  try{
    win.setSize(1460,960);
    await fs.cp(path.join(__dirname,'../demo/StepsToGreat'),root,{recursive:true});
    const profile=path.join(root,'我的学习/00-学习档案.md');
    await fs.writeFile(profile,(await fs.readFile(profile,'utf8')).replace('| 当前轮次 | 第一轮 |','| 当前轮次 | 第二轮 |'));
    await fs.writeFile(path.join(root,guide),guideText);
    await fs.writeFile(path.join(root,answer),worksheet);
    await fs.writeFile(path.join(root,dir,'图 (1).svg'),'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="25"><rect x="0" y="0" width="120" height="25" rx="6" fill="#af5638"/><text x="14" y="18" fill="white">x = 2</text></svg>');
    await fs.writeFile(path.join(root,dir,'bad.svg'),'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><text>bad</text></svg>');
    await wait('!!'+q('#welcome-import'));await open(root);
    await wait(q('#answer-0')+'?.value==="先用 x 的旧值计算 2 + 1，得到 3，再把 3 赋给 x。"');
    await pause(380);
    console.log(await js(`JSON.stringify({scroll:document.querySelector("#editor").scrollTop,headings:[...document.querySelectorAll("#editor h2")].map(e=>[e.parentNode.className,e.textContent,e.offsetTop]),imgs:[...document.querySelectorAll("#editor img")].map(e=>[e.alt,e.src,e.naturalWidth]),cards:[...document.querySelectorAll("#editor .dshv-card")].map(e=>e.dataset.type)})`));
    await wait(q('#editor')+'.scrollTop>350');
    await wait(q('#editor img[alt="本地图"]')+'?.naturalWidth===120');
    await wait(q('#editor img[alt="拒绝"]')+'?.complete');
    assert.equal(await js(q('#editor img[alt="拒绝"]')+'.naturalWidth'),0);
    await wait('!!'+q('#editor .dshv-step-next')+' && !!'+q('#editor .dshv-card[data-type=draw] svg'));
    await click('#editor .dshv-step-next');
    await click('#editor .dshv-bookmark');
    await wait(q('#editor .dshv-bookmark')+'.getAttribute("aria-pressed")==="true"');
    assert.equal(JSON.parse(await fs.readFile(path.join(root,'.stg-desk/mental-models.json'),'utf8')).items[0].title,'取值顺序');
    for(const mode of ['light','dark']){
      await wait('document.documentElement.dataset.appTheme==='+JSON.stringify(mode));
      await shot('lesson-'+mode);
      const style=await js(`(()=>{
        const btn=document.querySelector('#assess'),bar=document.querySelector('#answer-footer');
        const {x,y,width,height}=bar.getBoundingClientRect();
        return {weight:getComputedStyle(btn).fontWeight,saveInk:getComputedStyle(document.querySelector('#submit')).color,bg:getComputedStyle(btn).backgroundColor,ink:getComputedStyle(btn).color,
          overflow:bar.scrollWidth-bar.clientWidth,bounds:{x:Math.floor(x),y:Math.floor(y),width:Math.floor(width),height:Math.floor(height)}};
      })()`);
      assert.equal(style.bg,mode==='light'?'rgb(186, 77, 46)':'rgb(191, 81, 51)');
      assert.equal(style.ink,'rgb(255, 255, 255)');
      assert.equal(style.weight,'600');
      assert.notEqual(style.saveInk,style.ink);
      assert.equal(style.overflow,0);
      await fs.writeFile(path.join(out,'footer-'+mode+'.png'),(await win.webContents.capturePage(style.bounds)).toPNG());
      await click('#app-theme-toggle');
    }
    result.push('Light and dark warm palette, readable primary actions, no footer overflow');
    result.push('SVG decoding and rejection, walkthrough, Mermaid, shared mental-model file');
    const savedTop=await js(q('#editor')+'.scrollTop+=156');
    await click('[data-models]');await wait('!!'+q('.stgdesk-models-grid .dshv-card'));
    await shot('models');
    await click('#tree [data-file]');await wait('!!'+q('#answer-0'));
    await pause(200);
    assert.ok(Math.abs(await js(q('#editor')+'.scrollTop')-savedTop)<3);
    await input('#answer-0','');
    assert.equal(await js(q('#assess')+'.disabled'),true);
    assert.ok(await js(q('#answer-draft-status')+'.textContent.includes("保留")'));
    await input('#answer-0','第二轮未保存修改');
    assert.equal(await js(q('#assess')+'.disabled'),false);
    assert.ok(await js(q('#answer-draft-status')+'.classList.contains("unsaved")'));
    await click('.practice-help summary');
    await wait(q('.practice-help')+'.open && '+q('.practice-help')+'.checkVisibility({checkOpacity:true})');
    await js('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
    assert.match(await js(q('.practice-help')+'.innerText'),/哪一拍.*|哪一秒/);
    assert.match(await js(q('.practice-help')+'.innerText'),/不会自动附上/);
    await wait('!document.getAnimations().some(a=>a.playState==="running" && Number.isFinite(a.effect?.getTiming().iterations))');
    await shot('practice-notes');
    await click('#app-language [data-locale=en]');
    await wait(q('.practice-help summary')+'.innerText.includes("What can I share?")');
    assert.match(await js(q('.practice-help')+'.innerText'),/Naming a file does not attach/);
    assert.equal(await js(q('#answer-0')+'.value'),'第二轮未保存修改');
    assert.equal(await fs.readFile(path.join(root,answer),'utf8'),worksheet);
    await click('#app-language [data-locale=zh-CN]');
    await wait(q('.practice-help summary')+'.innerText.includes("练习怎么记")');
    await click('.practice-help summary');
    result.push('Bilingual practice notes keep the answer draft and saved worksheet intact');
    await click('[data-quick-round][data-shared="1"]');await wait('!!'+q('#back-current'));
    assert.equal(await js(q('#editor')+'.scrollTop'),0);
    assert.ok(await js(q('#answer-records')+'.textContent.includes("最初的答案")&&'+q('#answer-records')+'.textContent.includes("试试看交换次序")'));
    assert.equal(await js(q('#answer-records')+'.textContent.includes("先用 x 的旧值计算 2 + 1，得到 3，再把 3 赋给 x。")'),false);
    await click('#back-current');await wait(q('#answer-0')+'?.value==="第二轮未保存修改"');
    await click('[data-revert="0"]');
    assert.equal(await js(q('#answer-0')+'.value'),'先用 x 的旧值计算 2 + 1，得到 3，再把 3 赋给 x。');
    assert.equal(await fs.readFile(path.join(root,answer),'utf8'),worksheet);
    result.push('Round positioning, per-round scroll restore, isolated review, draft and undo');
    await js('window.stg.dshDraft("请用简单的例子。")');
    await input('#answer-0','这是我的新尝试。');await click('#assess');
    await wait(q('#dsh-input')+'.value.includes("正式评估")');
    const assessment=(await state()).draft;
    assert.equal((await state()).write,true);
    assert.ok(assessment.includes(answer)&&assessment.includes(guide)&&assessment.startsWith('请用简单的例子。'));
    const saved=await fs.readFile(path.join(root,answer),'utf8');
    for(const msg of ['这是我的新尝试。','先用 x 的旧值计算 2 + 1，得到 3，再把 3 赋给 x。','试试看交换次序。'])assert.equal(saved.split(msg).length,2);
    await click('#assess');await wait(q('#dsh-input')+'.value.includes("正式评估")');
    assert.equal((await state()).draft,assessment);
    assert.equal(await fs.readFile(path.join(root,answer),'utf8'),saved);
    await click('[data-hint="0"]');await wait(q('#dsh-input')+'.value.includes("提示")');
    assert.ok(!(await state()).draft.includes('正式评估'));
    assert.equal((await state()).write,false);
    assert.equal(connections,0);
    await js('window.stg.dshConnect()');
    await selectQuote();await click('[data-inquiry="ask"]');
    await wait(q('#dsh-input')+'.value.includes("先读取右边")');
    const mainDraft=(await state()).draft;
    assert.ok(mainDraft.includes(guide)&&mainDraft.startsWith('请用简单的例子。'));
    result.push('Save before assessment, replacement, independent manual draft, quote and hint');
    await selectQuote();await click('[data-inquiry="branch"]');
    await wait(q('#dsh-input')+'.value.includes("探索支线")');
    assert.equal((await state()).sessionId,'child1');
    await click('#dsh-more');await click('#dsh-inquiry-map');
    await wait('!!'+q('.stgm-card[data-kind=branch][data-current=true]'));
    await shot('inquiry');
    await click('.stgm-card[data-kind=root] .stgm-card-main');
    await wait(q('#dsh-input')+'.value==='+JSON.stringify(mainDraft));
    await click('#dsh-more');
    await click('[data-pin-session=child1]');
    await js('(()=>{const e=document.querySelector("[data-session-phase=child1]");e.value="2";e.dispatchEvent(new Event("change",{bubbles:true}))})()');
    await click('[data-stage-filter="2"]');
    assert.equal(await js('document.querySelectorAll(".session-row").length'),1);
    assert.equal(await js(q('[data-pin-session=child1]')+'.getAttribute("aria-pressed")'),'true');
    await shot('sessions');
    const tips=await js('[document.querySelector("#toast").getBoundingClientRect().bottom,document.querySelector("#answer-footer").getBoundingClientRect().top]');
    assert.ok(tips[0]>0&&tips[0]<tips[1],JSON.stringify(tips));
    await click('#dsh-more');
    result.push('Pin and filter the branch by study status');
    await click('#blind-retell');await input('.stgdesk-retell-dialog textarea','先计算表达式，再写入变量。');
    await click('.stgdesk-dialog-foot .primary');
    await wait(q('#dsh-input')+'.value.includes("先计算表达式")');
    assert.equal((await state()).sessionId,'main');
    assert.equal(await fs.readFile(path.join(root,guide),'utf8'),guideText);
    result.push('Branch from quote, inquiry map, return to main draft, blind recall without modifying the guide');
    await click('#dsh-close');
    const blank=await fs.mkdtemp(path.join(root,'empty-'));
    await open(blank);
    await wait('!!'+q('#study-goal'));
    assert.ok(!(await js(q('#document')+'.innerText')).includes('01_学生回答'));
    await input('#study-goal','我想学习函数');await click('[data-stage=start]');
    await wait(q('#dsh-input')+'.value.includes("我想学习函数")');
    await input('#study-goal','我想把自己写的故事讲给小朋友听');await click('[data-stage=start]');
    await wait(q('#dsh-input')+'.value.includes("讲给小朋友听")');
    assert.match((await state()).draft,/练什么、交什么、怎样算做到/);
    assert.doesNotMatch((await state()).draft,/我想学习函数/);
    await click('[data-stage=clarify]');await wait(q('#dsh-input')+'.value.includes("必要问题")');
    assert.doesNotMatch((await state()).draft,/Markdown/);
    assert.equal((await state()).write,false);
    assert.equal((await state()).draft.includes('先计算表达式'),false);
    assert.equal(sends,0);
    assert.deepEqual(await fs.readdir(blank),[]);
    await shot('start');
    result.push('Two start modes, folder isolation and no automatic send');
    await fs.writeFile(path.join(blank,'01_教学引导.md'),'# 新课开始\n');
    await wait(q('#editor')+'.textContent.includes("新课开始")');
    result.push('Empty workspace opens the first new lesson when it arrives');
    await click('#choose-course');await wait('!!'+q('#lesson-search'));
    await input('#lesson-search','不存在的课程名');
    assert.equal(await js('document.querySelectorAll("#lesson-results button").length'),0);
    await input('#lesson-search',path.basename(root));
    await wait('!!'+q('#lesson-results [data-workspace]'));
    await click('#lesson-results [data-workspace]');
    await wait(q('#workspace-name')+'.title==='+JSON.stringify(root));
    assert.equal(await fs.readFile(path.join(root,answer),'utf8'),saved);
    result.push('Course search, recent folder switch, original file preserved');
    await fs.writeFile(path.join(out,'learning-flow.json'),JSON.stringify({passed:true,result},null,2));
    console.log(JSON.stringify(result));app.exit(0);
  }catch(error){
    await shot('flow-failure');
    console.error(error.stack,JSON.stringify(result),await js('document.querySelector("#toast")?.textContent'));
    app.exit(1);
  }finally{await fs.rm(base,{force:true,recursive:true}).catch(()=>{});}
}};
require('../electron/main.cjs');
