const fs=require('node:fs/promises');
const path=require('node:path');
const {relevantDocuments}=require('../lib/documents.cjs');
const {atomicRename}=require('../lib/settings-store.cjs');
const {appIcon}=require('./app-icon.cjs');
const localization=require('./localization.cjs');
const tutors=require('../lib/tutors.json');

module.exports=function attachDsh({app,ipcMain,BrowserWindow,workspace,getWindow,dev,smokeTest,serviceFactory,translate,provider='codex',openExternal}){
  let codex=provider==='codex',changingProvider=false;
  const local=()=>!!tutors[provider]?.guide;
  const tr=(key,params)=>translate?translate(key,params,provider):localization.translate('zh-CN',key,params,provider);
  let floating,service,serviceGeneration=0,currentPath=null,connecting=null,autoConnect=false;
  let conversations=new Map();
  let pending=null;
  const state={provider,connecting:false,setup:null,effort:null,write:false,locked:false,turnWrite:false,visible:false,mode:'docked',pinned:false,root:null,title:tr('dsh.title.default'),status:tr('dsh.status.importFirst'),draft:'',draftRevision:0,model:null,models:[],messages:[],busy:false,connected:false,switching:false,sessionId:null,sessions:[],archivedSessions:[],contextLabel:null,contextPath:null};
  // Keep the current draft at the original top level for old Desk installations.
  // Only inactive sessions live in the map. The local archive never calls DSH.
  let drafts=new Map(),archived=new Set(),prepared=null,sessionList=[];
  function refreshSessions(){
    state.sessions=sessionList.filter(row=>!archived.has(row.id));
    state.archivedSessions=sessionList.filter(row=>archived.has(row.id));
  }
  function setDraft(value,segment=null,write=false){
    state.write=(codex||local())&&!!write;
    state.draft=value;
    prepared=Number.isInteger(segment?.start)&&segment.start>=0&&typeof segment.text==='string'&&value.startsWith(segment.text,segment.start)?segment:null;
    state.draftRevision++;
  }
  function editDraft(value){
    // Track the inserted span across edits before/after it. Once the user edits
    // the request itself, it becomes their text and must never be overwritten.
    if(prepared){
      const end=prepared.start+prepared.text.length;
      if(!value.startsWith(state.draft.slice(0,end))){
        const suffix=state.draft.slice(prepared.start);
        prepared=value.endsWith(suffix)?{...prepared,start:value.length-suffix.length}:null;
      }
      if(prepared){
        const before=value[prepared.start-1],after=value[prepared.start+prepared.text.length];
        if((before&&before!=='\n')||(after&&after!=='\n'))prepared=null;
      }
    }
    state.draft=value;
    if(state.write&&!value.trim()){state.write=false;broadcast();}
  }
  async function prepare({root,text,sessionId,intent,provider:tutor}={}){
    const target={root,provider:tutor};
    if(sessionId!==undefined)target.sessionId=sessionId;
    checkTarget(target);
    if(state.switching)throw new Error(tr('error.sessionBusy'));
    if(typeof text!=='string'||!text.trim())throw new Error(tr('error.messageEmpty'));
    text=text.replace(/\r\n?/g,'\n');
    let prefix=state.draft?state.draft+'\n\n':'',suffix='';
    if(prepared&&state.draft.startsWith(prepared.text,prepared.start)){
      prefix=state.draft.slice(0,prepared.start);
      suffix=state.draft.slice(prepared.start+prepared.text.length);
    }
    setDraft(prefix+text+suffix,{text,...(intent==='start'||intent==='variation'?{intent}:{}),start:prefix.length,document:intent==='assess'?currentPath:null},intent==='assess'||intent==='start');
    broadcast();
    await save();
    checkTarget(target);
    return {...state};
  }
  function activate(id){
    if(!id||id===state.sessionId)return;
    // The first successful connection takes ownership of a draft written offline.
    if(state.sessionId){
      if(state.draft)drafts.set(state.sessionId,{draft:state.draft,prepared,write:state.write});
      else drafts.delete(state.sessionId);
      const next=drafts.get(id);
      setDraft(next?.draft||'',next?.prepared,next?.write);
      drafts.delete(id);
    }
    state.sessionId=id;
    state.replyId=null;
    state.messages=[];
    state.title=sessionList.find(row=>row.id===id)?.title||tr('dsh.title.default');
    if(archived.delete(id))refreshSessions();
  }
  function checkTarget(target){
    if(!state.root)throw new Error(tr('error.importFirst'));
    const stale=target&&(target.root!==state.root||(target.provider!==undefined&&target.provider!==provider)||('sessionId' in target&&target.sessionId!==state.sessionId));
    if(state.root!==workspace.root||stale)throw new Error(tr('error.dshChanged'));
  }
  const storageFor=tutor=>path.join(app.getPath('userData'),tutor+'-conversations.json');
  let persistence=Promise.resolve();
  const makeId=()=>require('node:crypto').randomUUID();
  const errorText=e=>String(e?.message||e).replace(/(?:Bearer\s+)[^\s]+/gi,tr('dsh.error.credentialsHidden'));
  const save=()=>{
    if(!state.root)return persistence;
    const storage=storageFor(provider);
    conversations.set(state.root,{draft:state.draft,prepared,write:state.write,model:state.model,effort:state.effort,title:state.title,sessionId:state.sessionId,drafts:Object.fromEntries(drafts),archived:[...archived]});
    const data=JSON.stringify(Object.fromEntries(conversations));
    persistence=persistence.catch(()=>{}).then(async()=>{
      await fs.mkdir(path.dirname(storage),{recursive:true});
      const tmp=`${storage}.${makeId()}.tmp`;
      try{await fs.writeFile(tmp,data);await atomicRename(tmp,storage);}
      finally{await fs.unlink(tmp).catch(()=>{});}
    });
    return persistence;
  };
  async function readConversations(tutor){
    try{return new Map(Object.entries(JSON.parse(await fs.readFile(storageFor(tutor),'utf8'))));}
    catch(error){if(error.code==='ENOENT')return new Map();throw error;}
  }
  const restore=readConversations(provider).then(records=>{conversations=records;}).catch(()=>{});
  const statusFromCode=(code,fallback)=>code==='connected'?tr('dsh.status.connected'):code==='closed'?tr('dsh.status.closed'):code==='disconnected'?tr('dsh.status.disconnected'):fallback;
  const isLocalizedDefault=(value,key)=>['zh-CN','en'].some(locale=>value===localization.translate(locale,key,undefined,provider));
  const broadcast=()=>{for(const w of [getWindow(),floating])if(w&&!w.isDestroyed())w.webContents.send('dsh-state',{...state});};
  const publish=()=>{broadcast();save().catch(e=>{state.status=tr('dsh.status.notSaved',{error:errorText(e)});broadcast();});};
  const report=e=>{state.status=errorText(e);state.busy=false;state.messages.push({id:makeId(),role:'error',text:state.status});publish();};
  function recoverPending(){
    if(!pending)return;
    const {text,segment,write}=pending;
    pending=null;
    setDraft(state.draft?text+'\n\n'+state.draft:text,segment,write&&!state.draft);
  }
  function onEvent(event){
    const root=event.cwd||state.root;
    const active=root===state.root;
    // Late snapshots from a detached workspace must never change another draft
    // or cause the transcript to be copied to the local settings file.
    if(!active)return;
    if(event.type==='login'){
      if(event.success)connect().catch(report);
      else{state.status=tr('codex.loginFailed');broadcast();}
      return;
    }
    if(event.type==='disconnected'){
      recoverPending();
      state.connected=false;state.busy=false;state.status=event.message||tr('dsh.status.disconnected');
      publish();return;
    }
    if(event.type==='sync'){
      if(event.busy===false&&pending){
        if(event.failed)recoverPending();else pending=null;
      }
      if(event.replaces){
        const old=event.replaces,id=event.sessionId;
        if(state.sessionId===old)state.sessionId=null;
        if(drafts.has(old)){drafts.set(id,drafts.get(old));drafts.delete(old);}
        if(archived.delete(old))archived.add(id);
        state.remapped={old,id};
      }
      const previousModel=state.model,previousSession=state.sessionId;
      activate(event.sessionId);
      if(Array.isArray(event.messages))state.messages=event.messages;
      for(const key of ['model','effort','busy','connected','locked','delivery','awaiting'])if(event[key]!==undefined)state[key]=event[key];
      if(event.title){
        state.title=event.title;
        const row=sessionList.find(row=>row.id===state.sessionId);
        if(row)row.title=state.title;
      }
      state.status=statusFromCode(event.statusCode,event.status)||(state.connected?(state.busy?tr('dsh.status.replying'):tr('dsh.status.connected')):tr('dsh.status.openDesktop'));
      if(previousModel!==state.model||previousSession!==state.sessionId||event.busy===false)publish();
      else broadcast();
      return;
    }
    if(event.type==='session')activate(event.sessionId);
    if(event.type==='status'){
      state.status=event.message||event.text||tr('dsh.status.working');
      if(Array.isArray(event.configOptions)){
        const option=event.configOptions.find(o=>o.id==='model');
        if(option){state.models=(option.options||[]).flatMap(group=>Array.isArray(group.options)?group.options.map(o=>({id:o.value,label:o.name,provider:group.name})): [{id:group.value,label:group.name,provider:''}]);state.model=option.currentValue||state.model;}
      }
    }
    if(event.type==='tool')state.status=event.message||event.text||tr('dsh.status.usingTool');
    if(event.type==='text'){
      if(event.channel==='thought'){state.status=tr('dsh.status.thinking');broadcast();return;}
      const id=event.messageId?`${event.requestId||state.replyId}:${event.messageId}`:event.requestId||state.replyId;
      let message=state.messages.find(m=>m.id===id&&m.role==='assistant');
      if(!message){message={id:id||makeId(),role:'assistant',text:''};state.messages.push(message);}
      if(event.isSnapshot)message.text=event.text||'';else message.text+=event.text||'';
    }
    if(event.type==='done'){pending=null;state.busy=false;state.status=event.stopReason==='error'?tr('dsh.status.requestFailed'):event.cancelled?tr('dsh.status.stopped'):tr('dsh.status.connected');state.replyId=null;}
    if(event.type==='error'){recoverPending();state.busy=false;state.messages.push({id:makeId(),role:'error',text:event.message||event.text||tr('dsh.error.interrupted')});state.status=tr('dsh.status.check');}
    publish();
  }
  function getService(){
    if(!service){
      // A late socket close or login notification belongs to its original service.
      const generation=++serviceGeneration;
      const options={app,provider,onEvent:event=>{if(generation===serviceGeneration)onEvent(event);},tr,storagePath:path.join(app.getPath('userData'),provider+'-desktop-sessions.json')};
      if(serviceFactory)service=serviceFactory(options);
      else if(codex)service=new (require('../lib/codex-service.cjs').CodexService)(options);
      else if(local())service=new (require('../lib/local-tutor-service.cjs').LocalTutorService)(options);
      else service=new (require('../lib/dsh-desktop-service.cjs').DshDesktopService)(options);
    }
    return service;
  }
  async function context(writing){
    if(!workspace.root)throw new Error(tr('error.importFirst'));
    const info=await relevantDocuments(workspace,{currentPath});
    const documents=[];
    const roles={answer:'submitted-answer',guide:'teaching-guide',profile:'learning-profile',rules:'learning-rules',route:'course-route',material:'reference',document:'reference'};
    for(const d of info.documents){
      try{
        const doc=await workspace.read(d.path);
        documents.push({path:d.path,role:roles[d.kind]||'reference',access:d.access,content:doc.content});
      }catch(error){
        if(writing||d.kind==='answer'||d.kind==='guide')throw error;
      }
    }
    return {documents,subject:info.learning.subject,lesson:info.learning.lesson,round:info.learning.round};
  }
  async function updateContext(){
    if(!workspace.root)return;
    const root=state.root,selected=currentPath;
    const info=await relevantDocuments(workspace,{currentPath});
    if(root!==state.root||selected!==currentPath)return;
    state.contextPath=currentPath||info.learning.guidePath||info.learning.profilePath;
    state.contextLabel=info.documents.find(d=>d.path===state.contextPath)?.label||null;
    if(!state.connected){state.title=info.learning.lesson||tr('dsh.title.default');
    if(currentPath){const description=require('../lib/learning.cjs').describeFile(currentPath);if(description.lesson)state.title=description.lesson;else if(['guide','answer'].includes(description.kind)&&currentPath.includes('/'))state.title=path.posix.basename(path.posix.dirname(currentPath));}}
    publish();
  }
  async function connect(desktop=false){
    if(!state.root){state.status=tr('error.importFirst');broadcast();return state;}
    if(connecting)return connecting;
    if(state.switching||state.busy)throw new Error(tr('error.sessionBusy'));
    const root=state.root;
    connecting=Promise.resolve().then(async()=>{
      try{
        state.connecting=true;state.setup=null;
        state.status=tr('dsh.status.connecting');broadcast();
        const backend=getService(),status=await backend.getStatus({desktop});
        if(state.root!==root)return;
        if(!status.available){state.setup=status.action||null;throw new Error(status.message||tr('dsh.status.desktopRequired'));}
        const parked=codex?[...drafts].map(([id,item])=>({id,title:item.draft?.trim().slice(0,60)})):[];
        const result=await backend.getModels({cwd:root,sessionId:state.sessionId,model:state.model,effort:state.effort,drafts:parked});
        if(state.root!==root)return;
        state.models=result.models||[];
        state.delivery=result.delivery||null;state.hasDesktop=!!result.hasDesktop;
        sessionList=result.sessions||[];
        activate(result.sessionId);
        refreshSessions();
        state.model=result.selectedModel||state.models[0]?.id||null;
        state.effort=result.effort||null;
        state.connected=true;
        state.status=state.busy?tr('dsh.status.replying'):statusFromCode(result.statusCode,result.message)||tr('dsh.status.connected');
        publish();
      }
      catch(error){if(state.root===root){state.connected=false;state.models=[];state.status=errorText(error);state.busy=false;}}
      finally{state.connecting=false;broadcast();}
      return {...state};
    }).finally(()=>{connecting=null;if(state.root!==root&&state.visible&&autoConnect&&!smokeTest)connect();});
    return connecting;
  }
  async function switchSession(sessionId){
    checkTarget();
    if(state.busy||state.switching||connecting)throw new Error(tr('error.sessionBusy'));
    if(!state.connected)throw new Error(tr('error.connectFirst'));
    const cwd=state.root;
    if(sessionId!==undefined){
      if(!state.sessions.some(row=>row.id===sessionId))throw new Error(tr('error.dshChanged'));
      if(sessionId===state.sessionId)return {...state};
    }
    state.switching=true;
    broadcast();
    let attached=false;
    try{
      const backend=getService();
      if(sessionId===undefined){
        const created=await backend.newSession({cwd});
        checkTarget({root:cwd});
        if(!created?.sessionId)throw new Error(tr('error.dshChanged'));
        sessionId=created.sessionId;
        if(Array.isArray(created.sessions))sessionList=created.sessions;
        else if(!sessionList.some(row=>row.id===sessionId))sessionList.unshift({id:sessionId,title:tr('dsh.title.default')});
        refreshSessions();
      }else{
        const selected=await backend.selectSession({cwd,sessionId});
        checkTarget({root:cwd});
        if((codex||local())&&selected?.sessionId){
          sessionId=selected.sessionId;
          if(Array.isArray(selected.sessions)){sessionList=selected.sessions;refreshSessions();}
        }
      }
      // The socket may already have delivered the target snapshot. Only change
      // scope once so that a late RPC completion cannot erase that transcript.
      activate(sessionId);
      attached=true;
      await save();
      checkTarget({root:cwd,sessionId});
    }catch(error){
      // attach() can replace the transport before the first snapshot arrives.
      // Reconnect before sending again if the visible and native targets may differ.
      if(!attached&&state.root===cwd){
        state.connected=false;
        state.status=tr('dsh.status.disconnected');
      }
      throw error;
    }finally{
      if(state.root===cwd){state.switching=false;broadcast();}
    }
    return {...state};
  }
  async function archiveSession(id,hide){
    checkTarget();
    if(state.switching||state.busy)throw new Error(tr('error.sessionBusy'));
    if(!sessionList.some(row=>row.id===id))throw new Error(tr('error.dshChanged'));
    if(hide&&id===state.sessionId)throw new Error(tr('error.dshCurrent'));
    if(hide)archived.add(id);
    else archived.delete(id);
    refreshSessions();
    broadcast();
    await save();
    return {...state};
  }
  function closeTutor(){
    // Closing ends the pop-out. Minimizing keeps it available for restore.
    state.visible=false;
    state.mode='docked';
    autoConnect=false;
    floating?.hide();
    publish();
    return {...state};
  }
  async function ensureFloating(){
    if(floating&&!floating.isDestroyed())return floating;
    floating=new BrowserWindow({width:510,height:740,minWidth:400,minHeight:460,show:false,icon:appIcon(app),title:tr('app.dshWindowTitle'),backgroundColor:'#00000000',transparent:true,hasShadow:false,roundedCorners:true,autoHideMenuBar:true,frame:false,resizable:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
    floating.webContents.setWindowOpenHandler(()=>({action:'deny'}));floating.webContents.on('will-navigate',e=>e.preventDefault());
    floating.on('close',event=>{if(!app.isQuitting){event.preventDefault();closeTutor();}});
    floating.on('closed',()=>floating=null);
    if(dev)await floating.loadURL(dev+'?dsh=1');else await floating.loadFile(path.join(__dirname,'../dist/index.html'),{query:{dsh:'1'}});
    floating.setAlwaysOnTop(state.pinned);return floating;
  }
  async function showFloating(){
    const w=await ensureFloating();
    if(!state.visible||state.mode!=='floating'||w.isDestroyed())return;
    if(w.isMinimized?.())w.restore();
    w.show();w.focus();
  }
  function handle(name,fn){
    ipcMain.handle(name,async(event,...args)=>{
      const owner=[getWindow(),floating].find(w=>w&&!w.isDestroyed()&&w.webContents===event.sender);
      if(!owner||event.senderFrame!==owner.webContents.mainFrame)throw new Error(tr('error.illegalDsh'));
      if(changingProvider&&name!=='dsh-state')throw new Error(tr('error.tutorBusy'));
      if(!codex&&name.startsWith('codex-'))throw new Error(tr('error.dshChanged'));
      return fn(...args);
    });
  }
  handle('dsh-state',()=>({...state}));
  handle('dsh-visible',async(visible,options={})=>{
    if(!visible)return closeTutor();
    state.visible=true;
    autoConnect=options?.connect!==false;
    if(state.mode==='floating')await showFloating();
    publish();
    if((autoConnect||local())&&state.root&&!state.connected&&!state.busy&&!state.switching&&!smokeTest)connect();
    return {...state};
  });
  handle('dsh-mode',async mode=>{
    if(!['docked','floating'].includes(mode))throw new Error(tr('error.unknownWindowMode'));
    state.mode=mode;state.visible=true;
    if(mode==='floating')await showFloating();
    else floating?.hide();
    publish();return {...state};
  });
  handle('dsh-pin',pinned=>{state.pinned=!!pinned;floating?.setAlwaysOnTop(state.pinned);publish();});
  handle('dsh-minimize',()=>{if(floating&&!floating.isDestroyed())floating.minimize();});
  handle('dsh-draft',(text,target)=>{checkTarget(target);if(typeof text!=='string')throw new Error(tr('error.messageText'));editDraft(text);return save();});
  handle('dsh-prepare',prepare);
  handle('dsh-review-prompt',()=>state.draft.trim()?{...state}:prepare({root:state.root,text:tr('dsh.reviewPrompt'),intent:'assess'}));
  handle('dsh-model',async model=>{
    if(state.busy||state.switching||connecting)throw new Error(tr('error.modelBusy'));
    if(!state.models.some(m=>m.id===model))throw new Error(tr('error.modelUnavailable'));
    const target={root:state.root,sessionId:state.sessionId,provider};
    const result=await getService().selectModel?.({cwd:state.root,model});
    checkTarget(target);
    state.model=model;state.effort=result?.effort||null;publish();
  });
  handle('codex-effort',async(effort,target)=>{
    checkTarget(target);
    if(state.busy||state.switching||connecting||!state.connected)throw new Error(tr('error.modelBusy'));
    const spec=state.models.find(m=>m.id===state.model);
    if(!spec?.efforts?.includes(effort))throw new Error(tr('codex.effortUnavailable'));
    await getService().selectModel({cwd:state.root,model:state.model,effort});
    checkTarget(target);
    state.effort=effort;publish();
  });
  function setAccess(write,target){
    checkTarget(target);
    if(state.busy||state.switching)throw new Error(tr('error.sessionBusy'));
    state.write=write===true;publish();
  }
  handle('codex-access',setAccess);
  handle('tutor-access',(write,target)=>{
    if(!local()||target?.provider!==provider)throw new Error(tr('error.dshChanged'));
    return setAccess(write,target);
  });
  handle('tutor-setup',target=>{
    checkTarget(target);
    if(!local()||target?.provider!==provider||state.setup!=='install')throw new Error(tr('error.dshChanged'));
    return openExternal(tutors[provider].guide);
  });
  handle('tutor-import',async target=>{
    checkTarget(target);
    if(!local()||target?.provider!==provider||!state.connected||!state.awaiting)throw new Error(tr('error.dshChanged'));
    if(state.busy||state.switching||connecting)throw new Error(tr('error.sessionBusy'));
    state.switching=true;broadcast();
    try{await getService().importReply({cwd:state.root});}
    finally{state.switching=false;broadcast();}
  });
  handle('dsh-open-desktop',async target=>{
    if(target?.provider&&target.provider!==provider)throw new Error(tr('error.dshChanged'));
    if(local()){
      checkTarget(target);
      if(target?.provider!==provider||!state.hasDesktop)throw new Error(tr('error.dshChanged'));
      return connect(true);
    }
    if(!codex)return openDshDesktop();
    checkTarget(target);
    if(state.busy||state.switching||connecting)throw new Error(tr('error.sessionBusy'));
    if(!state.connected||!state.messages.length||!/^[0-9a-f-]{36}$/i.test(state.sessionId))throw new Error(tr('error.dshChanged'));
    state.switching=true;broadcast();
    try{
      // Release the writer before the desktop app tries to resume it.
      await service.dispose();service=null;
      state.connected=false;state.status=tr('dsh.status.disconnected');
      await openExternal('codex://threads/'+state.sessionId);
      state.status=tr('codex.handoff');
    }finally{state.switching=false;broadcast();}
  });
  handle('codex-setup',async()=>{
    if(state.setup==='install')return openExternal('https://developers.openai.com/codex/cli/');
    if(state.setup!=='login'||state.connected||connecting)return;
    const backend=getService();
    await backend.login(openExternal);
    if(service===backend){state.status=tr('codex.loginPending');broadcast();}
  });
  handle('dsh-session',sessionId=>{if(!sessionId)throw new Error(tr('error.dshChanged'));return switchSession(sessionId);});
  handle('dsh-archive',id=>archiveSession(id,true));
  handle('dsh-restore',id=>archiveSession(id,false));
  async function openDshDesktop(){const discovery=require('../lib/dsh-discovery.cjs');const runtime=process.env.DSH_DESKTOP_HOME||process.env.STG_DSH_RUNTIME||discovery();if(!runtime)throw new Error(tr('error.dshMissing'));const executable=discovery.extractDesktopExecutable(runtime);await fs.access(executable);const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=require('node:child_process').spawn(executable,[],{detached:true,stdio:'ignore',windowsHide:true,env});await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});child.unref();return {...state};}
  handle('dsh-connect',()=>{autoConnect=true;return connect();});
  handle('dsh-quote',async()=>{await updateContext();return {...state};});
  handle('dsh-cancel',async()=>{
    if(!state.busy)return;
    if(pending?.preparing){pending.cancelled=true;return;}
    await getService().cancel({cwd:state.root});
  });
  handle('dsh-new',()=>switchSession());
  handle('dsh-send',async({text,model,target,write=false}={})=>{
    checkTarget(target);
    if(local()&&(target?.provider!==provider||target.delivery!==state.delivery))throw new Error(tr('error.dshChanged'));
    if(state.busy||state.switching||connecting)throw new Error(tr('error.dshBusy'));
    if(typeof text!=='string'||!text.trim())throw new Error(tr('error.messageEmpty'));
    if((codex||local())&&write&&prepared?.document&&prepared.document!==currentPath)throw new Error(tr('codex.lessonChanged'));
    if((target&&text!==state.draft)||((codex||local())&&write!==state.write))throw new Error(tr('error.dshChanged'));
    if(!state.connected&&(!smokeTest||local()))throw new Error(tr('error.connectFirst'));
    if(state.locked)throw new Error(tr('codex.locked'));
    if(model&&!state.models.some(m=>m.id===model))throw new Error(tr('error.modelStale'));
    if(model)state.model=model;
    const root=state.root,segment=text===state.draft?prepared:null;
    state.turnWrite=(codex||local())&&write===true;
    pending={text,segment,write,preparing:true};
    setDraft('');state.busy=true;state.status=tr('dsh.status.thinking');publish();
    try{
      const selected=currentPath;
      // A review problem may be from another course. Its prepared request
      // already contains the question. Do not attach the open worksheet.
      const variation=segment?.intent==='variation'&&segment.text===text&&!state.turnWrite;
      const ctx=variation?{documents:[]}:await context(state.turnWrite);checkTarget(target);
      if(state.turnWrite){
        for(const doc of ctx.documents){
          if(!pending||pending.cancelled)break;
          if(doc.access==='读写'||doc.role==='teaching-guide')await workspace.backupBeforeTutor(doc.path,doc.content);
        }
        if(selected!==currentPath)throw new Error(tr('codex.lessonChanged'));
      }
      if(!pending||pending.cancelled){
        if(pending){recoverPending();state.busy=false;state.status=tr('dsh.status.stopped');publish();}
        return;
      }
      pending.preparing=false;
      const result=await getService().send({cwd:root,text,model:model||state.model,effort:state.effort,context:ctx,write:state.turnWrite,
        ...(codex&&segment?.intent==='start'&&segment.text===text?{intent:'start'}:{})});
      activate(result.sessionId);state.replyId=state.busy?result.requestId:null;publish();return result;
    }
    catch(error){recoverPending();report(error);throw error;}
  });
  function loadConversation(root){
    state.delivery=null;state.hasDesktop=false;state.awaiting=false;
    state.root=root;state.setup=null;state.remapped=null;state.locked=false;state.turnWrite=false;
    const record=conversations.get(root)||{};
    drafts=new Map(Object.entries(record.drafts||{}));
    archived=new Set(Array.isArray(record.archived)?record.archived:[]);
    sessionList=[];refreshSessions();
    setDraft(record.draft||'',record.prepared,record.write);
    state.messages=[];state.sessionId=record.sessionId||null;state.replyId=null;
    state.model=codex?record.model||null:null;state.effort=codex?record.effort||null:null;
    state.models=[];state.connected=false;state.status=tr(root?'dsh.status.openDesktop':'dsh.status.importFirst');
    state.title=tr('dsh.title.default');state.busy=false;state.switching=false;
  }
  return {
    async setProvider(next,persist){
      if(typeof next!=='string'||!Object.hasOwn(tutors,next))throw new Error(tr('error.illegalRequest'));
      if(state.busy||state.switching||connecting||pending)throw new Error(tr('error.tutorBusy'));
      if(next===provider)return;
      changingProvider=state.switching=true;
      broadcast();
      try{
        await restore;
        const records=await readConversations(next);
        await save();
        if(state.busy||pending)throw new Error(tr('error.tutorBusy'));
        const previous=service;
        serviceGeneration++;
        service=null;
        autoConnect=state.connected=false;
        if(previous)state.status=tr('dsh.status.disconnected');
        await previous?.dispose?.();
        await persist();
        state.provider=provider=next;
        codex=provider==='codex';
        conversations=records;
        // Keep the lesson, answer editor and window placement. A choice alone
        // must not connect to a service or send any course material.
        loadConversation(state.root);
        if(floating&&!floating.isDestroyed())floating.setTitle(tr('app.dshWindowTitle'));
      }finally{
        changingProvider=state.switching=false;
        broadcast();
      }
      if(local()&&state.visible&&state.root&&!smokeTest)await connect();
    },
    async onWorkspaceOpened(root){
      if(state.busy||changingProvider||state.switching)throw new Error(tr('error.busyWorkspace'));
      await restore;
      await save();
      if((codex||local())&&state.root!==root&&service){serviceGeneration++;await service.dispose?.();service=null;}
      currentPath=null;
      loadConversation(root);
      await updateContext();
      if(state.visible&&(autoConnect||local())&&!smokeTest)connect();
    },
    async onDocumentSelected(p){await workspace.resolve(p);currentPath=p;await updateContext();},
    // The floating DSH window must be able to read/update the shared UI language,
    // exactly like the main window and detached document windows.
    ownsWindow(event){
      return !!floating&&!floating.isDestroyed()&&floating.webContents===event.sender&&event.senderFrame===event.sender.mainFrame;
    },
    async dispose(){app.isQuitting=true;recoverPending();await save();await service?.dispose?.();floating?.destroy();},
    applyLanguage(){
      if(floating&&!floating.isDestroyed())floating.setTitle(tr('app.dshWindowTitle'));
      // Republish so the renderer re-reads the localized fallback status/title.
      if(!state.title||isLocalizedDefault(state.title,'dsh.title.default'))state.title=tr('dsh.title.default');
      if(!state.root)state.status=tr('dsh.status.importFirst');
      else if(state.connected){
        if(local()&&!state.busy)state.status=tr(state.delivery==='desktop'?'tutor.manual':'tutor.ready');
        else if(state.locked)state.status=tr('codex.locked');
        else if(state.busy&&isLocalizedDefault(state.status,'dsh.status.replying'))state.status=tr('dsh.status.replying');
        else if(state.busy&&isLocalizedDefault(state.status,'dsh.status.thinking'))state.status=tr('dsh.status.thinking');
        else if(isLocalizedDefault(state.status,'dsh.status.connected'))state.status=tr('dsh.status.connected');
      }else{
        if(state.setup==='install')state.status=tr(local()?'tutor.missing':'codex.missing');
        else if(state.setup==='login')state.status=tr('codex.loginRequired');
        else if(isLocalizedDefault(state.status,'dsh.status.closed'))state.status=tr('dsh.status.closed');
        else if(isLocalizedDefault(state.status,'dsh.status.disconnected'))state.status=tr('dsh.status.disconnected');
        else state.status=tr('dsh.status.openDesktop');
      }
      broadcast();
    },
    state,
    get floatingWindow(){return floating;}
  };
};
