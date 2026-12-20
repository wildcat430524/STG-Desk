const fs=require('node:fs/promises');
const path=require('node:path');
const {relevantDocuments}=require('../lib/documents.cjs');
const {atomicRename}=require('../lib/settings-store.cjs');
const {appIcon}=require('./app-icon.cjs');
const localization=require('./localization.cjs');

module.exports=function attachDsh({app,ipcMain,BrowserWindow,workspace,getWindow,dev,smokeTest,serviceFactory,translate}){
  const tr=(key,params)=>translate?translate(key,params):localization.translate('zh-CN',key,params);
  let floating,service,currentPath=null,connecting=null,autoConnect=false;
  const conversations=new Map();
  const state={visible:false,mode:'docked',pinned:false,root:null,title:tr('dsh.title.default'),status:tr('dsh.status.importFirst'),draft:'',draftRevision:0,model:null,models:[],messages:[],busy:false,connected:false,switching:false,sessionId:null,sessions:[],archivedSessions:[],contextLabel:null,contextPath:null};
  // Keep the current draft at the original top level for old Desk installations.
  // Only inactive sessions live in the map. The local archive never calls DSH.
  let drafts=new Map(),archived=new Set(),prepared=null,sessionList=[];
  function refreshSessions(){
    state.sessions=sessionList.filter(row=>!archived.has(row.id));
    state.archivedSessions=sessionList.filter(row=>archived.has(row.id));
  }
  function setDraft(value,segment=null){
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
        prepared=value.endsWith(suffix)?{text:prepared.text,start:value.length-suffix.length}:null;
      }
      if(prepared){
        const before=value[prepared.start-1],after=value[prepared.start+prepared.text.length];
        if((before&&before!=='\n')||(after&&after!=='\n'))prepared=null;
      }
    }
    state.draft=value;
  }
  async function prepare({root,text,sessionId}={}){
    const target=sessionId===undefined?{root}:{root,sessionId};
    checkTarget(target);
    if(state.switching)throw new Error(tr('error.sessionBusy'));
    if(typeof text!=='string'||!text.trim())throw new Error(tr('error.messageEmpty'));
    text=text.replace(/\r\n?/g,'\n');
    let prefix=state.draft?state.draft+'\n\n':'',suffix='';
    if(prepared&&state.draft.startsWith(prepared.text,prepared.start)){
      prefix=state.draft.slice(0,prepared.start);
      suffix=state.draft.slice(prepared.start+prepared.text.length);
    }
    setDraft(prefix+text+suffix,{text,start:prefix.length});
    broadcast();
    await save();
    checkTarget(target);
    return {...state};
  }
  function activate(id){
    if(!id||id===state.sessionId)return;
    // The first successful connection takes ownership of a draft written offline.
    if(state.sessionId){
      if(state.draft)drafts.set(state.sessionId,{draft:state.draft,prepared});
      else drafts.delete(state.sessionId);
      const next=drafts.get(id);
      setDraft(next?.draft||'',next?.prepared);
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
    const stale=target&&(target.root!==state.root||('sessionId' in target&&target.sessionId!==state.sessionId));
    if(state.root!==workspace.root||stale)throw new Error(tr('error.dshChanged'));
  }
  const storage=path.join(app.getPath('userData'),'dsh-conversations.json');
  let persistence=Promise.resolve();
  const makeId=()=>require('node:crypto').randomUUID();
  const errorText=e=>String(e?.message||e).replace(/(?:Bearer\s+)[^\s]+/gi,tr('dsh.error.credentialsHidden'));
  const save=()=>{
    if(!state.root)return persistence;
    conversations.set(state.root,{draft:state.draft,prepared,model:state.model,title:state.title,sessionId:state.sessionId,drafts:Object.fromEntries(drafts),archived:[...archived]});
    const data=JSON.stringify(Object.fromEntries(conversations));
    persistence=persistence.catch(()=>{}).then(async()=>{
      await fs.mkdir(path.dirname(storage),{recursive:true});
      const tmp=`${storage}.${makeId()}.tmp`;
      try{await fs.writeFile(tmp,data);await atomicRename(tmp,storage);}
      finally{await fs.unlink(tmp).catch(()=>{});}
    });
    return persistence;
  };
  const restore=fs.readFile(storage,'utf8').then(text=>{for(const [root,value]of Object.entries(JSON.parse(text)))conversations.set(root,value);}).catch(()=>{});
  const statusFromCode=(code,fallback)=>code==='connected'?tr('dsh.status.connected'):code==='closed'?tr('dsh.status.closed'):code==='disconnected'?tr('dsh.status.disconnected'):fallback;
  const isLocalizedDefault=(value,key)=>value===localization.ZH[key]||value===localization.EN[key];
  const broadcast=()=>{for(const w of [getWindow(),floating])if(w&&!w.isDestroyed())w.webContents.send('dsh-state',{...state});};
  const publish=()=>{broadcast();save().catch(e=>{state.status=tr('dsh.status.notSaved',{error:errorText(e)});broadcast();});};
  const report=e=>{state.status=errorText(e);state.busy=false;state.messages.push({id:makeId(),role:'error',text:state.status});publish();};
  function onEvent(event){
    const root=event.cwd||state.root;
    const active=root===state.root;
    // Late snapshots from a detached workspace must never change another draft
    // or cause the transcript to be copied to the local settings file.
    if(!active)return;
    if(event.type==='sync'){
      const previousModel=state.model,previousSession=state.sessionId;
      activate(event.sessionId);
      if(Array.isArray(event.messages))state.messages=event.messages;
      for(const key of ['model','busy','connected'])if(event[key]!==undefined)state[key]=event[key];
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
    if(event.type==='done'){state.busy=false;state.status=event.stopReason==='error'?tr('dsh.status.requestFailed'):event.cancelled?tr('dsh.status.stopped'):tr('dsh.status.connected');state.replyId=null;}
    if(event.type==='error'){state.busy=false;state.messages.push({id:makeId(),role:'error',text:event.message||event.text||tr('dsh.error.interrupted')});state.status=tr('dsh.status.check');}
    publish();
  }
  function getService(){if(!service){const options={onEvent,storagePath:path.join(app.getPath('userData'),'dsh-desktop-sessions.json')};if(serviceFactory)service=serviceFactory(options);else{const {DshDesktopService}=require('../lib/dsh-desktop-service.cjs');service=new DshDesktopService(options);}}return service;}
  async function context(){
    if(!workspace.root)throw new Error(tr('error.importFirst'));
    const info=await relevantDocuments(workspace,{currentPath});
    const documents=[];
    const roles={answer:'submitted-answer',guide:'teaching-guide',profile:'learning-profile',rules:'learning-rules',route:'course-route',material:'reference',document:'reference'};
    for(const d of info.documents){try{const doc=await workspace.read(d.path);documents.push({path:d.path,role:roles[d.kind]||'reference',access:d.access,content:doc.content});}catch{}}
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
  async function connect(){
    if(!state.root){state.status=tr('error.importFirst');broadcast();return state;}
    if(connecting)return connecting;
    if(state.switching||state.busy)throw new Error(tr('error.sessionBusy'));
    const root=state.root;
    connecting=Promise.resolve().then(async()=>{
      try{
        state.status=tr('dsh.status.connecting');broadcast();
        const backend=getService(),status=await backend.getStatus();
        if(!status.available)throw new Error(status.message||tr('dsh.status.desktopRequired'));
        if(state.root!==root)return;
        const result=await backend.getModels({cwd:root});
        if(state.root!==root)return;
        state.models=result.models||[];
        sessionList=result.sessions||[];
        activate(result.sessionId);
        refreshSessions();
        state.model=result.selectedModel||state.models[0]?.id||null;
        state.connected=true;
        state.status=state.busy?tr('dsh.status.replying'):statusFromCode(result.statusCode,result.message)||tr('dsh.status.connected');
        publish();
      }
      catch(error){if(state.root===root){state.connected=false;state.models=[];state.status=errorText(error);state.busy=false;broadcast();}}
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
        await backend.selectSession({cwd,sessionId});
        checkTarget({root:cwd});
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
  function handle(name,fn){ipcMain.handle(name,async(event,...args)=>{const owner=[getWindow(),floating].find(w=>w&&!w.isDestroyed()&&w.webContents===event.sender);if(!owner||event.senderFrame!==owner.webContents.mainFrame)throw new Error(tr('error.illegalDsh'));return fn(...args);});}
  handle('dsh-state',()=>({...state}));
  handle('dsh-visible',async(visible,options={})=>{
    if(!visible)return closeTutor();
    state.visible=true;
    autoConnect=options?.connect!==false;
    if(state.mode==='floating')await showFloating();
    publish();
    if(autoConnect&&state.root&&!state.connected&&!state.busy&&!state.switching&&!smokeTest)connect();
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
  handle('dsh-review-prompt',()=>state.draft.trim()?{...state}:prepare({root:state.root,text:tr('dsh.reviewPrompt')}));
  handle('dsh-model',async model=>{
    if(state.busy||state.switching)throw new Error(tr('error.modelBusy'));
    if(!state.models.some(m=>m.id===model))throw new Error(tr('error.modelUnavailable'));
    const target={root:state.root,sessionId:state.sessionId};
    await getService().selectModel?.({cwd:state.root,model});
    checkTarget(target);
    state.model=model;publish();
  });
  handle('dsh-session',sessionId=>{if(!sessionId)throw new Error(tr('error.dshChanged'));return switchSession(sessionId);});
  handle('dsh-archive',id=>archiveSession(id,true));
  handle('dsh-restore',id=>archiveSession(id,false));
  handle('dsh-open-desktop',async()=>{const discovery=require('../lib/dsh-discovery.cjs');const runtime=process.env.DSH_DESKTOP_HOME||process.env.STG_DSH_RUNTIME||discovery();if(!runtime)throw new Error(tr('error.dshMissing'));const executable=discovery.extractDesktopExecutable(runtime);await fs.access(executable);const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=require('node:child_process').spawn(executable,[],{detached:true,stdio:'ignore',windowsHide:true,env});await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});child.unref();return {...state};});
  handle('dsh-connect',()=>{autoConnect=true;return connect();});
  handle('dsh-quote',async()=>{await updateContext();return {...state};});
  handle('dsh-cancel',async()=>{if(state.busy)await getService().cancel({cwd:state.root});});
  handle('dsh-new',()=>switchSession());
  handle('dsh-send',async({text,model,target}={})=>{
    checkTarget(target);
    if(state.busy||state.switching)throw new Error(tr('error.dshBusy'));
    if(typeof text!=='string'||!text.trim())throw new Error(tr('error.messageEmpty'));
    if(target&&text!==state.draft)throw new Error(tr('error.dshChanged'));
    if(!state.connected&&!smokeTest)throw new Error(tr('error.connectFirst'));
    if(model&&!state.models.some(m=>m.id===model))throw new Error(tr('error.modelStale'));
    if(model)state.model=model;
    const root=state.root,segment=text===state.draft?prepared:null;
    setDraft('');state.busy=true;state.status=tr('dsh.status.thinking');publish();
    try{const ctx=await context();checkTarget(target);const result=await getService().send({cwd:root,text,model:model||state.model,context:ctx});activate(result.sessionId);state.replyId=result.requestId;publish();return result;}
    catch(error){setDraft(state.draft?text+'\n\n'+state.draft:text,segment);report(error);throw error;}
  });
  return {
    async onWorkspaceOpened(root){
      if(state.busy)throw new Error(tr('error.busyWorkspace'));
      await restore;
      await save();
      state.root=root;currentPath=null;
      const record=conversations.get(root)||{};
      drafts=new Map(Object.entries(record.drafts||{}));
      archived=new Set(Array.isArray(record.archived)?record.archived:[]);
      sessionList=[];refreshSessions();
      setDraft(record.draft||'',record.prepared);
      state.messages=[];state.sessionId=record.sessionId||null;state.replyId=null;
      state.model=null;state.models=[];state.connected=false;state.status=tr('dsh.status.openDesktop');
      state.title=tr('dsh.title.default');state.busy=false;state.switching=false;
      await updateContext();
      if(state.visible&&autoConnect&&!smokeTest)connect();
    },
    async onDocumentSelected(p){await workspace.resolve(p);currentPath=p;await updateContext();},
    // The floating DSH window must be able to read/update the shared UI language,
    // exactly like the main window and detached document windows.
    ownsWindow(event){
      return !!floating&&!floating.isDestroyed()&&floating.webContents===event.sender&&event.senderFrame===event.sender.mainFrame;
    },
    async dispose(){app.isQuitting=true;await save();await service?.dispose();floating?.destroy();},
    applyLanguage(){
      if(floating&&!floating.isDestroyed())floating.setTitle(tr('app.dshWindowTitle'));
      // Republish so the renderer re-reads the localized fallback status/title.
      if(!state.title||isLocalizedDefault(state.title,'dsh.title.default'))state.title=tr('dsh.title.default');
      if(!state.root)state.status=tr('dsh.status.importFirst');
      else if(state.connected){
        if(state.busy&&isLocalizedDefault(state.status,'dsh.status.replying'))state.status=tr('dsh.status.replying');
        else if(state.busy&&isLocalizedDefault(state.status,'dsh.status.thinking'))state.status=tr('dsh.status.thinking');
        else if(isLocalizedDefault(state.status,'dsh.status.connected'))state.status=tr('dsh.status.connected');
      }else{
        if(isLocalizedDefault(state.status,'dsh.status.closed'))state.status=tr('dsh.status.closed');
        else if(isLocalizedDefault(state.status,'dsh.status.disconnected'))state.status=tr('dsh.status.disconnected');
        else state.status=tr('dsh.status.openDesktop');
      }
      broadcast();
    },
    state,
    get floatingWindow(){return floating;}
  };
};
