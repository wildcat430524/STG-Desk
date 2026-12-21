// Exercise Desk with an isolated course and clipboard. Only STG_LIVE_ZCODE=1
// makes a real request, using the synthetic course below.
const {app}=require('electron');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const assert=require('node:assert/strict');
const {LocalTutorService}=require('../lib/local-tutor-service.cjs');
const live=process.env.STG_LIVE_ZCODE==='1';
let clipboard='',opened=0;
const electron={
  clipboard:{writeText:text=>{clipboard=text;},readText:()=>clipboard},
  shell:{openPath:async()=>{opened++;return '';}},
};
require('../lib/local-tutor-service.cjs').LocalTutorService=class extends LocalTutorService {
  constructor(options) {
    const real=live&&options.provider==='zcode';
    super({...options,...(real?{}:{
      electron,discover:async provider=>({command:provider==='doubao'?null:'cli',desktop:'test.lnk'}),
      run:async({provider,prompt})=>{
        if(provider==='claude')throw Error('403 authentication');
        if(provider==='antigravity')throw Error('429 quota');
        assert.match(prompt,/amount = 847/);
        return '847';
      },
    })});
  }
};
process.argv.push('--smoke-test');
process.env.STG_TUTOR_PROVIDER='zcode';
const entry=require.resolve('../electron/smoke.cjs');
require.cache[entry]={id:entry,filename:entry,loaded:true,exports:async(win,_app,shutdown)=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'stg-local-ui-'));
  const output=process.env.STG_SMOKE_OUTPUT||path.join(__dirname,'artifacts/local-tutor-ui');
  const js=code=>win.webContents.executeJavaScript(code,true);
  const state=()=>js('window.stg.dshState()');
  const click=id=>js(`document.getElementById('${id}').click()`);
  const set=(id,value,event='change')=>js(`{const e=document.getElementById('${id}');e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('${event}',{bubbles:true}));}`);
  const wait=async predicate=>{
    for(let n=0;n<(live?1500:200);n++){
      if(await predicate())return;
      await new Promise(resolve=>setTimeout(resolve,60));
    }
    throw Error('Timeout '+predicate+' / '+(await state()).status);
  };
  const choose=async id=>{
    await set('tutor-provider',id);
    await wait(async()=>{const s=await state();return s.provider===id&&!s.switching;});
    const s=await js('window.stg.dshConnect()');
    assert.ok(s.connected,s.status);
  };
  const ask=async text=>{
    await set('dsh-input',text,'input');
    await wait(()=>js("!document.querySelector('#dsh-send').disabled"));
    await click('dsh-send');
    await wait(async()=>{const s=await state();return !s.busy&&s.messages.length>0;});
  };
  let exit=1;
  try{
    await fs.mkdir(output,{recursive:true});
    await fs.writeFile(path.join(root,'README.md'),'# 实验笔记\n\n示例 amount = 847。');
    await wait(()=>js("!!document.querySelector('#recent')"));
    await js(`document.querySelector('#recent').innerHTML='<button id="recent-open"></button>';document.querySelector('#recent-open').dataset.root=${JSON.stringify(root)};document.querySelector('#recent-open').click()`);
    await wait(async()=>!!(await state()).root);
    assert.equal((await state()).provider,'zcode');
    await click('open-dsh');
    const first=await js('window.stg.dshConnect()');
    assert.ok(first.connected,first.status);
    await ask('实验笔记中示例 amount 的值是多少？只回复数字。');
    assert.match((await state()).messages.at(-1).text,/847/);
    await fs.writeFile(path.join(output,'zcode.png'),(await win.webContents.capturePage()).toPNG());
    await choose('doubao');
    assert.equal(clipboard,'');
    await ask('请给我一个例子');
    assert.match(clipboard,/amount = 847/);
    assert.equal(opened,1);
    assert.equal((await state()).messages.length,1);
    clipboard='这是例子。';
    await click('tutor-import');
    await wait(async()=>!(await state()).awaiting);
    assert.equal((await state()).messages.at(-1).text,clipboard);
    for(const id of ['antigravity','claude']){
      await choose(id);
      await ask('需要恢复的草稿 '+id);
      const s=await state();
      assert.equal(s.messages.at(-1).role,'error');
      assert.equal(s.draft,'需要恢复的草稿 '+id);
      assert.equal(await js("document.getElementById('dsh-input').value"),s.draft);
    }
    await choose('zcode');
    assert.equal((await state()).sessionId,first.sessionId);
    assert.equal((await state()).messages.length,2);
    assert.equal(await fs.readFile(path.join(root,'README.md'),'utf8'),'# 实验笔记\n\n示例 amount = 847。');
    console.log('PASS: ZCode '+(live?'live':'mock')+', isolated Doubao transfer and reply, both failed drafts, transcript restored');
    exit=0;
  }catch(error){
    console.error(error.stack);
    await fs.writeFile(path.join(output,'failure.png'),(await win.webContents.capturePage()).toPNG());
  }finally{
    await shutdown();
    await fs.rm(root,{recursive:true,force:true,maxRetries:4});
    app.exit(exit);
  }
}};
require('../electron/main.cjs');
