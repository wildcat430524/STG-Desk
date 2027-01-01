const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {EventEmitter}=require('node:events');
const {Workspace}=require('../lib/workspace.cjs');
const attachController=require('../electron/dsh-controller.cjs');
const attach=options=>attachController({...options,provider:'dsh'});

class FakeWindow extends EventEmitter{
  constructor(options={}){super();this.options=options;this.webContents={mainFrame:{},send(){},setWindowOpenHandler(){},on(){}};}
  isDestroyed(){return false;}async loadFile(){}show(){this.visible=true;}hide(){this.visible=false;}focus(){}setAlwaysOnTop(value){this.pinned=value;}destroy(){this.emit('closed');}
  minimize(){this.minimized=true;}isMinimized(){return !!this.minimized;}restore(){this.minimized=false;}
}

async function tutorFixture(t,legacyDraft,provider='dsh'){
  const home=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'stg-tutor-')));
  const storage=path.join(home,'dsh-conversations.json');
  const first=path.join(home,'a'),second=path.join(home,'b');
  await fs.mkdir(first);await fs.mkdir(second);
  if(legacyDraft)await fs.writeFile(storage,JSON.stringify({[first]:{draft:legacyDraft}}));
  const workspace=new Workspace();
  const window=new FakeWindow(),handlers=new Map(),calls=[];
  let controller,events;
  const sessions=[{id:'s1',title:'第一轮'},{id:'s2',title:'支线'}];
  const backend={
    async getStatus(){calls.push('status');return {available:true};},
    async getModels(){
      calls.push('models');
      return {sessionId:'s1',sessions:structuredClone(sessions),models:[{id:'m1'}]};
    },
    async selectSession({cwd,sessionId}){
      calls.push('select');
      events({type:'sync',cwd,sessionId,connected:true,messages:[{role:'assistant',text:sessionId}]});
    },
    async newSession({cwd}){
      calls.push('new');
      const id='s'+(sessions.length+1);
      sessions.push({id,title:'新话题'});
      events({type:'sync',cwd,sessionId:id,messages:[],connected:true});
      return {sessionId:id,sessions:structuredClone(sessions)};
    },
    async dispose(){},
  };
  const start=()=>{
    controller=attachController({
      provider,app:{getPath:()=>home},
      ipcMain:{handle:(name,fn)=>handlers.set(name,fn)},BrowserWindow:FakeWindow,
      workspace,getWindow:()=>window,
      serviceFactory:({onEvent})=>{events=onEvent;return backend;},
    });
  };
  const open=async root=>{await workspace.open(root);await controller.onWorkspaceOpened(workspace.root);};
  const call=(name,...args)=>handlers.get(name)({sender:window.webContents,senderFrame:window.webContents.mainFrame},...args);
  t.after(async()=>{await controller.dispose();await fs.rm(home,{recursive:true,force:true});});
  start();
  return {
    call,first,second,storage,open,calls,backend,
    emit:event=>events(event),
    changeTutor:(next,persist=async()=>{})=>controller.setProvider(next,persist),
    selectDocument:file=>controller.onDocumentSelected(file),
    restart:async()=>{await controller.dispose();start();},
    state:()=>controller.state,
  };
}

test('additional tutors isolate permissions, reject stale requests and restore failed drafts',async t=>{
  const {first,open,changeTutor,state,call,backend}=await tutorFixture(t,null,'codex');
  await open(first);
  for(const provider of ['antigravity','claude','zcode','doubao']){
    await changeTutor(provider);
    await call('dsh-connect');
    const target={root:first,provider,sessionId:state().sessionId,delivery:state().delivery};
    await assert.rejects(call('dsh-send',{text:'旧请求',target:{...target,delivery:'desktop'}}),/切换/);
    assert.equal(state().write,false);
    await call('tutor-access',true,target);
    await call('dsh-draft',provider,target);
    await assert.rejects(call('tutor-access',false,{...target,provider:'codex'}),/切换/);
    backend.send=async()=>{throw Error(provider==='claude'?'403':'quota');};
    await assert.rejects(call('dsh-send',{target,text:provider,write:true}),/quota|403/);
    assert.equal(state().draft,provider);
    assert.equal(state().write,true);
    assert.equal(state().busy,false);
  }
  await changeTutor('claude');
  assert.equal(state().draft,'claude');
  assert.equal(state().write,true);
  await changeTutor('codex');
  assert.equal(state().write,false);
});

test('Changing tutors keeps the lesson, separates drafts and rejects events for the old tutor',async t=>{
  const f=await tutorFixture(t,'原导师的草稿','codex');
  const {call,first,open,state,changeTutor,backend,calls,emit}=f;
  await open(first);
  await call('dsh-visible',true,{connect:false});
  await call('dsh-draft','Codex 草稿');
  await call('codex-access',true,{root:first,provider:'codex'});
  await call('dsh-connect');
  const previous=state().sessionId;
  const stale={root:first,provider:'codex',sessionId:null};
  emit({type:'sync',cwd:first,sessionId:previous,connected:true,messages:[{role:'assistant',text:'原会话'}]});
  let closed=0,saved=0;
  backend.dispose=async()=>{closed++;};
  await changeTutor('dsh',async()=>{saved++;});
  assert.equal(saved,1);
  assert.equal(closed,1);
  assert.deepEqual(calls,['status','models']);
  assert.equal(state().root,first);
  assert.equal(state().visible,true);
  assert.equal(state().provider,'dsh');
  assert.equal(state().draft,'原导师的草稿');
  assert.equal(state().write,false);
  assert.equal(state().connected,false);
  assert.equal(state().sessionId,null);
  assert.deepEqual(state().messages,[]);
  assert.deepEqual(state().models,[]);
  await assert.rejects(call('dsh-draft','过期输入',stale),/已切换/);
  await assert.rejects(call('dsh-prepare',{...stale,text:'过期提问'}),/已切换/);
  await assert.rejects(call('codex-access',true,{root:first}),/已切换/);
  await assert.rejects(call('dsh-open-desktop',stale),/已切换/);
  await call('dsh-draft','新草稿',{root:first,provider:'dsh'});
  await changeTutor('codex');
  assert.equal(state().draft,'Codex 草稿');
  assert.equal(state().sessionId,previous);
  assert.equal(state().write,true);
  emit({type:'sync',cwd:first,sessionId:'stale',messages:[{role:'assistant',text:'过期回复'}]});
  assert.equal(state().sessionId,previous);
  assert.deepEqual(state().messages,[]);
  await changeTutor('dsh');
  assert.equal(state().draft,'新草稿');
  assert.equal(state().write,false);
});

test('Tutor changes are blocked during connection, reply or switch and recover from a failed save',async t=>{
  const {changeTutor,backend,open,first,state,call,emit}=await tutorFixture(t,null,'codex');
  await assert.rejects(changeTutor('other'),/非法/);
  await open(first);
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  backend.getStatus=async()=>{await gate;return {available:true};};
  const connecting=call('dsh-connect');
  await assert.rejects(changeTutor('dsh'),/更换导师/);
  release();await connecting;
  emit({type:'sync',cwd:first,busy:true});
  await assert.rejects(changeTutor('dsh'),/更换导师/);
  emit({type:'sync',cwd:first,busy:false});
  await call('dsh-draft','保留这条');
  const switching=changeTutor('dsh',async()=>{throw new Error('disk full');});
  await assert.rejects(changeTutor('dsh'),/更换导师/);
  await assert.rejects(switching,/disk full/);
  assert.equal(state().draft,'保留这条');
  assert.equal(state().switching,false);
  assert.equal(state().provider,'codex');
  await changeTutor('dsh');
  assert.equal(state().provider,'dsh');
});

test('A read-only variation excludes unrelated open coursework without changing normal help',async t=>{
  const {first,open,selectDocument,call,backend,state,emit}=await tutorFixture(t,null,'codex');
  const file='01_学生回答.md';
  await fs.writeFile(path.join(first,file),'## 第一轮\n\n### 问题 1\n\n**我的回答**\n\n不相关的原答');
  await open(first);
  await selectDocument(file);
  await call('dsh-connect');
  const target={root:first,sessionId:'s1'};
  const sent=[];
  backend.send=async options=>{sent.push(options);return {sessionId:'s1',requestId:'x'};};
  const text='换一道考察变量交换的新题。';
  await call('dsh-prepare',{root:first,text,intent:'variation'});
  assert.equal(state().write,false);
  await call('dsh-send',{target,text,write:false});
  assert.deepEqual(sent[0].context.documents,[]);
  assert.equal(sent[0].text,text);
  assert.equal(sent[0].write,false);
  emit({type:'sync',cwd:first,sessionId:'s1',connected:true,busy:false});
  const hint='请看当前题，给一个提示。';
  await call('dsh-prepare',{root:first,text:hint,intent:'hint'});
  await call('dsh-send',{target,text:hint,write:false});
  assert.ok(sent[1].context.documents.some(d=>d.path===file&&d.content.includes('不相关的原答')));
});

test('Codex passes the start intent only for the intact course request, including a restored draft',async t=>{
  const {first,open,call,backend,state,emit,restart}=await tutorFixture(t,null,'codex');
  await open(first);
  const text=require('../lib/tutor-prompt.mjs').tutorPrompt('start',{goal:'练习按类别求和'});
  await call('dsh-prepare',{root:first,text,intent:'start'});
  await restart();await open(first);
  await call('dsh-connect');
  const target={root:first,sessionId:'s1'};
  const sent=[];
  backend.send=async options=>{sent.push(options);return {sessionId:'s1',requestId:'x'};};
  assert.equal(state().write,true);
  await call('dsh-send',{target,text,write:true});
  assert.equal(sent[0].intent,'start');
  emit({type:'sync',cwd:first,sessionId:'s1',connected:true,busy:false});
  await call('dsh-prepare',{root:first,text,intent:'start'});
  const modified=text+'\n先看我的笔记。';
  await call('dsh-draft',modified,target);
  await call('dsh-send',{target,text:modified,write:true});
  assert.equal(sent[1].intent,undefined);
});

test('Codex isolates legacy chats, checks write mode on send, and restores failed drafts across restart',async t=>{
  const f=await tutorFixture(t,'旧导师草稿','codex');
  const {first,open,call,state,backend,emit}=f;
  await open(first);
  assert.equal(state().draft,'');
  assert.equal(state().provider,'codex');
  assert.match(state().status,/Codex/);
  backend.getModels=async()=>({models:[{id:'m',efforts:['high','max']}],selectedModel:'m',effort:'high',sessions:[{id:'s'}],sessionId:'s'});
  backend.selectModel=async({effort})=>({effort});
  await call('dsh-prepare',{root:first,text:'提交评估',intent:'assess'});
  assert.equal(state().write,true);
  await call('dsh-connect');
  const target={root:first,sessionId:'s'};
  await assert.rejects(call('codex-effort','unknown',target),/推理/);
  await call('codex-effort','max',target);
  await assert.rejects(call('dsh-send',{target,text:'提交评估',write:false}),/已切换/);
  let sent;
  backend.send=async options=>{sent=options;return {sessionId:'s',requestId:'x'};};
  await call('dsh-send',{target,text:'提交评估',write:true});
  assert.equal(sent.write,true);
  assert.equal(sent.effort,'max');
  assert.equal(state().write,false);
  assert.equal(state().busy,true);
  await assert.rejects(call('codex-access',true,target),/切换会话/);
  emit({type:'sync',cwd:first,sessionId:'s',busy:false,failed:true,messages:[{role:'error',text:'bad'}]});
  assert.equal(state().draft,'提交评估');
  await call('dsh-prepare',{...target,text:'只要提示',intent:'hint'});
  assert.equal(state().write,false);
  await f.restart();await open(first);
  assert.equal(state().draft,'只要提示');
  assert.equal(state().effort,'max');
  assert.equal(JSON.parse(await fs.readFile(f.storage,'utf8'))[first].draft,'旧导师草稿');
  const codex=JSON.parse(await fs.readFile(path.join(path.dirname(f.storage),'codex-conversations.json'),'utf8'));
  assert.equal(Object.hasOwn(codex[first],'messages'),false);
});

test('Offline tutor requests replace only their unedited span, preserve surrounding user text and require an explicit connection',async t=>{
  const {first,second,open,restart,call,calls,state}=await tutorFixture(t,'手写笔记');
  await open(first);
  assert.equal(state().draft,'手写笔记');
  const prepare=text=>call('dsh-prepare',{text,root:first});
  await assert.rejects(call('dsh-prepare',{text:'错目录',root:second}),/已切换/);
  await assert.rejects(prepare('  '),/填写消息/);
  assert.equal((await prepare('问题一')).draft,'手写笔记\n\n问题一');
  assert.equal(state().visible,false);
  await call('dsh-visible',true,{connect:false});
  await call('dsh-draft','补充 '+state().draft);
  await call('dsh-draft',state().draft+'\n保留尾注');
  assert.equal((await prepare('问题二')).draft,'补充 手写笔记\n\n问题二\n保留尾注');
  await restart();await open(first);
  assert.equal((await prepare('问题三')).draft,'补充 手写笔记\n\n问题三\n保留尾注');
  await call('dsh-draft',state().draft.replace('问题三','我改写的问题'));
  assert.equal((await prepare('复述')).draft,'补充 手写笔记\n\n我改写的问题\n保留尾注\n\n复述');
  await call('dsh-draft',state().draft+'时只提示我');
  assert.match((await prepare('另一个问题')).draft,/复述时只提示我\n\n另一个问题$/);
  await assert.rejects(call('dsh-new'),/连接/);
  await assert.rejects(call('dsh-send',{text:'复述'}),/连接/);
  assert.deepEqual(calls,[]);
  await call('dsh-connect');
  assert.equal(state().sessionId,'s1');
  assert.match(state().draft,/我改写的问题/);
  assert.deepEqual(calls,['status','models']);
});

test('Tutor drafts survive switching, creating, hiding, restoring, restarting and changing folders',async t=>{
  const {first,second,storage,open,restart,call,calls,state,emit}=await tutorFixture(t);
  await open(first);
  await call('dsh-connect');
  await call('dsh-prepare',{root:first,text:'第一轮草稿'});
  await call('dsh-session','s2');
  assert.equal(state().draft,'');
  assert.equal(state().messages.at(-1).text,'s2');
  await call('dsh-draft','支线草稿');
  const created=await call('dsh-new');
  assert.equal(created.sessionId,'s3');
  assert.equal(created.draft,'');
  assert.deepEqual(created.messages,[]);
  await assert.rejects(call('dsh-draft','过期事件',{root:first,sessionId:'s2'}),/已切换/);
  await assert.rejects(call('dsh-archive','s3'),/其他会话/);
  await call('dsh-archive','s2');
  assert.deepEqual(state().sessions.map(s=>s.id),['s1','s3']);
  assert.deepEqual(state().archivedSessions.map(s=>s.id),['s2']);
  await assert.rejects(call('dsh-session','s2'),/已切换/);
  assert.deepEqual(calls,['status','models','select','new']);
  await call('dsh-session','s1');
  assert.equal(state().draft,'第一轮草稿');
  await call('dsh-prepare',{root:first,text:'再问第一轮'});
  assert.equal(state().draft,'再问第一轮');
  await restart();await open(first);await call('dsh-connect');
  assert.deepEqual(state().archivedSessions.map(s=>s.id),['s2']);
  assert.equal(state().draft,'再问第一轮');
  await open(second);await call('dsh-connect');
  assert.equal(state().draft,'');
  assert.deepEqual(state().archivedSessions,[]);
  await call('dsh-draft','新空间');
  emit({type:'sync',cwd:first,sessionId:'s2',messages:[{role:'assistant',text:'迟到的回答'}]});
  assert.equal(state().sessionId,'s1');
  assert.equal(state().draft,'新空间');
  await open(first);await call('dsh-connect');
  await call('dsh-restore','s2');
  assert.equal(state().draft,'再问第一轮');
  await call('dsh-session','s2');
  assert.equal(state().draft,'支线草稿');
  const data=JSON.parse(await fs.readFile(storage,'utf8'));
  assert.equal(data[first].draft,'支线草稿');
  assert.equal(data[second].draft,'新空间');
  assert.equal(Object.hasOwn(data[first],'messages'),false);
});

test('An interrupted tutor switch leaves the draft usable and a stale selection cannot send',async t=>{
  const {first,open,call,state,backend}=await tutorFixture(t);
  await open(first);await call('dsh-connect');await call('dsh-draft','未发送');
  let fail;
  backend.selectSession=()=>new Promise((_,reject)=>{fail=reject;});
  const selecting=call('dsh-session','s2');
  await assert.rejects(call('dsh-new'),/切换会话/);
  await assert.rejects(call('dsh-send',{text:'未发送'}),/正在回复/);
  fail(new Error('切换中断'));
  await assert.rejects(selecting,/切换中断/);
  assert.equal(state().switching,false);
  assert.equal(state().connected,false);
  assert.equal(state().draft,'未发送');
  await assert.rejects(call('dsh-send',{text:'未发送'}),/连接/);
  await call('dsh-connect');
  await assert.rejects(call('dsh-send',{text:'过期',target:{root:first,sessionId:'s2'}}),/已切换/);
  await assert.rejects(call('dsh-send',{text:'草稿已变',target:{root:first,sessionId:'s1'}}),/已切换/);
  assert.equal(state().draft,'未发送');
});
test('DSH native windows share the draft, hide without losing it, and reject iframe or unrelated IPC',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'stg-dsh-controller-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const workspaceRoot=path.join(root,'workspace');await fs.cp(path.join(__dirname,'../demo/StepsToGreat'),workspaceRoot,{recursive:true});
  const workspace=new Workspace();await workspace.open(workspaceRoot);
  const window=new FakeWindow(),handlers=new Map();
  const app={getPath:()=>root};
  const controller=attach({app,ipcMain:{handle:(name,fn)=>handlers.set(name,fn)},BrowserWindow:FakeWindow,workspace,getWindow:()=>window,smokeTest:true});
  const call=(name,...args)=>handlers.get(name)({sender:window.webContents,senderFrame:window.webContents.mainFrame},...args);
  await controller.onWorkspaceOpened(workspace.root);
  await call('dsh-draft','已有的提问草稿');await call('dsh-review-prompt');assert.equal(controller.state.draft,'已有的提问草稿');
  await call('dsh-mode','floating');const floating=controller.floatingWindow;assert.equal(floating.visible,true);assert.equal(floating.options.frame,false);assert.equal(floating.options.webPreferences.nodeIntegration,false);
  const state=await handlers.get('dsh-state')({sender:floating.webContents,senderFrame:floating.webContents.mainFrame});assert.equal(state.draft,'已有的提问草稿');
  await call('dsh-minimize');assert.equal(floating.minimized,true);assert.equal(controller.state.visible,true);
  await call('dsh-visible',true);assert.equal(floating.minimized,false);assert.equal(controller.state.draft,'已有的提问草稿');
  let prevented=false;floating.emit('close',{preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal(controller.state.visible,false);assert.equal(controller.state.draft,'已有的提问草稿');
  assert.equal(controller.state.mode,'docked');
  await call('dsh-visible',true);assert.equal(floating.visible,false);assert.equal(controller.state.visible,true);
  await call('dsh-mode','floating');assert.equal(floating.visible,true);
  await call('dsh-pin',true);assert.equal(floating.pinned,true);
  await handlers.get('dsh-visible')({sender:floating.webContents,senderFrame:floating.webContents.mainFrame},false);
  assert.equal(controller.state.visible,false);assert.equal(controller.state.mode,'docked');
  await call('dsh-visible',true);assert.equal(floating.visible,false);assert.equal(controller.state.draft,'已有的提问草稿');
  await call('dsh-mode','floating');assert.equal(floating.visible,true);
  await call('dsh-mode','docked');assert.equal(floating.visible,false);assert.equal(controller.state.draft,'已有的提问草稿');
  await assert.rejects(handlers.get('dsh-state')({sender:window.webContents,senderFrame:{}}),/非法/);
  await assert.rejects(handlers.get('dsh-state')({sender:{},senderFrame:{}}),/非法/);
  await assert.rejects(controller.onDocumentSelected('../outside.md'));
  await controller.dispose();
  const saved=JSON.parse(await fs.readFile(path.join(root,'dsh-conversations.json'),'utf8'));assert.equal(saved[workspace.root].draft,'已有的提问草稿');
});
test('DSH controller sends only saved related documents and preserves draft when transport fails',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'stg-dsh-send-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const workspaceRoot=path.join(root,'workspace');await fs.cp(path.join(__dirname,'../demo/StepsToGreat'),workspaceRoot,{recursive:true});
  await fs.writeFile(path.join(workspaceRoot,'无关文档.md'),'不应发送给模型');
  const workspace=new Workspace();await workspace.open(workspaceRoot);const window=new FakeWindow(),handlers=new Map();let emitter,received,fail=false;
  const backend={async getStatus(){return {available:true};},async getModels(){return {models:[{id:'model-a',label:'模型 A'}],selectedModel:'model-a'};},async send(options){received=options;if(fail)throw new Error('连接失败');return {requestId:'r1',sessionId:'s1'};},async cancel(){emitter({type:'done',cwd:workspace.root});},async dispose(){}};
  const controller=attach({app:{getPath:()=>root},ipcMain:{handle:(name,fn)=>handlers.set(name,fn)},BrowserWindow:FakeWindow,workspace,getWindow:()=>window,smokeTest:true,serviceFactory:options=>{emitter=options.onEvent;return backend;}});
  const call=(name,...args)=>handlers.get(name)({sender:window.webContents,senderFrame:window.webContents.mainFrame},...args);
  await controller.onWorkspaceOpened(workspace.root);await call('dsh-connect');await call('dsh-draft','请解释当前题目');await call('dsh-send',{text:'请解释当前题目',model:'model-a'});
  assert.equal(received.model,'model-a');assert(!received.context.documents.some(d=>d.path==='无关文档.md'));assert(received.context.documents.some(d=>d.path.endsWith('学生回答.md')));assert.equal(controller.state.busy,true);
  await assert.rejects(call('dsh-send',{text:'重复请求'}),/正在回复/);
  emitter({type:'text',cwd:workspace.root,requestId:'r1',text:'第一段'});emitter({type:'text',cwd:workspace.root,requestId:'r1',text:'第二段'});assert.equal(controller.state.messages.filter(m=>m.role==='assistant').length,1);assert.equal(controller.state.messages.at(-1).text,'第一段第二段');
  emitter({type:'text',cwd:workspace.root,requestId:'r1',channel:'thought',text:'隐藏的推理'});assert(!controller.state.messages.some(m=>m.text.includes('隐藏的推理')));
  emitter({type:'text',cwd:workspace.root,requestId:'r1',messageId:'m2',isSnapshot:true,text:'完整回复'});emitter({type:'text',cwd:workspace.root,requestId:'r1',messageId:'m2',isSnapshot:true,text:'完整回复更新'});assert.equal(controller.state.messages.at(-1).text,'完整回复更新');
  emitter({type:'status',cwd:workspace.root,configOptions:[{id:'model',currentValue:'model-b',options:[{name:'原生提供方',options:[{value:'model-b',name:'模型 B'}]}]}]});assert.equal(controller.state.model,'model-b');assert.deepEqual(controller.state.models,[{id:'model-b',label:'模型 B',provider:'原生提供方'}]);
  emitter({type:'status',cwd:workspace.root,configOptions:[{id:'model',currentValue:'model-a',options:[{value:'model-a',name:'模型 A'}]}]});
  await call('dsh-cancel');assert.equal(controller.state.busy,false);
  fail=true;await assert.rejects(call('dsh-send',{text:'需要保留的请求',model:'model-a'}),/连接失败/);assert.equal(controller.state.draft,'需要保留的请求');assert.equal(controller.state.busy,false);
  await controller.dispose();
});

test('Preparing saved context keeps the sending workspace fixed, and switching folders clears old session identity',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'stg-dsh-switch-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const first=path.join(root,'first'),second=path.join(root,'second');
  await fs.cp(path.join(__dirname,'../demo/StepsToGreat'),first,{recursive:true});await fs.cp(first,second,{recursive:true});
  const workspace=new Workspace();await workspace.open(first);const firstRoot=workspace.root;
  const window=new FakeWindow(),handlers=new Map();let sent;
  const backend={async send(options){sent=options;return {sessionId:'first-session',requestId:'first-request'};},async dispose(){}};
  const controller=attach({app:{getPath:()=>root},ipcMain:{handle:(name,fn)=>handlers.set(name,fn)},BrowserWindow:FakeWindow,workspace,getWindow:()=>window,smokeTest:true,serviceFactory:()=>backend});
  const call=(name,...args)=>handlers.get(name)({sender:window.webContents,senderFrame:window.webContents.mainFrame},...args);
  await controller.onWorkspaceOpened(workspace.root);
  const read=workspace.read.bind(workspace);let startRead,releaseRead;
  const started=new Promise(resolve=>startRead=resolve),release=new Promise(resolve=>releaseRead=resolve);
  workspace.read=async(...args)=>{startRead();await release;return read(...args);};
  const sending=call('dsh-send',{text:'解释当前题目'});await started;
  try{assert.equal(controller.state.busy,true);await assert.rejects(controller.onWorkspaceOpened(second),/停止 DSH 回复/);await assert.rejects(call('dsh-send',{text:'重复发送'}),/正在回复/);}
  finally{releaseRead();await sending;}
  assert.equal(sent.cwd,firstRoot);assert.equal(controller.state.sessionId,'first-session');
  controller.state.busy=false;controller.state.messages=[{role:'assistant',text:'旧文件夹的回答'}];
  await workspace.open(second);await controller.onWorkspaceOpened(workspace.root);
  assert.equal(controller.state.root,workspace.root);assert.notEqual(controller.state.root,firstRoot);assert.equal(controller.state.sessionId,null);assert.equal(controller.state.replyId,null);assert.deepEqual(controller.state.messages,[]);assert.deepEqual(controller.state.sessions,[]);assert.equal(controller.state.connected,false);
  await controller.dispose();
});
