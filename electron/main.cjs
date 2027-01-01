const {app,BrowserWindow,ipcMain,dialog,protocol,net,shell,Menu,screen}=require('electron');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs/promises');
const chokidar=require('chokidar');
const {Workspace}=require('../lib/workspace.cjs');
const {DraftStore}=require('../lib/drafts.cjs');
const {svgResponse}=require('../lib/svg-asset.cjs');
const {readSettings,updateSettings,clampPreferences}=require('../lib/settings-store.cjs');
const {appIcon}=require('./app-icon.cjs');
const localization=require('./localization.cjs');
const {createDeskUpdater,blockReason}=require('./desktop-update.cjs');
const {failure}=require('./release-update.cjs');
const workspace=new Workspace();
let window,watcher,dirty=false,closing=false;
let drafts,closeRequested=false;
let dsh,openingWorkspace=false;
let documentWindows;
let documentWindowNotifications=Promise.resolve();
let uiLanguage=localization.normalize(process.env.STG_UI_LANGUAGE);
let appThemeMode='light';
let appThemePalette='warm';
const THEME_CHROME={
  warm:{light:{bg:'#efece8',symbolColor:'#5f5953'},dark:{bg:'#191714',symbolColor:'#dcd9d3'}},
  classic:{light:{bg:'#eef0f3',symbolColor:'#545b65'},dark:{bg:'#111418',symbolColor:'#d2d6dd'}},
};
const normalizeThemeMode=value=>value==='dark'?'dark':'light';
const normalizeThemePalette=value=>value==='classic'?'classic':'warm';
const currentThemeChrome=()=>THEME_CHROME[appThemePalette][appThemeMode];
function applyWindowThemeChrome(target){
  if(!target||target.isDestroyed()||!target.webContents)return;
  const url=target.webContents.getURL();
  if(url){try{if(new URL(url).searchParams.has('dsh'))return;}catch{}}
  const chrome=currentThemeChrome();
  target.setBackgroundColor(chrome.bg);
  target.setTitleBarOverlay?.({color:chrome.bg,symbolColor:chrome.symbolColor,height:34});
}
async function loadAppTheme(){
  const current=await settings();
  appThemeMode=normalizeThemeMode(current.themeMode);
  appThemePalette=normalizeThemePalette(current.themePalette);
  return {mode:appThemeMode,palette:appThemePalette};
}
const dev=process.env.STG_DEV_URL;
const smokeTest=process.argv.includes('--smoke-test');
if(smokeTest) app.setPath('userData',path.join(app.getPath('temp'),'stg-desktop-smoke-profile-'+process.pid));
if(smokeTest) app.disableHardwareAcceleration();
if(smokeTest) app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
protocol.registerSchemesAsPrivileged([{scheme:'stg-asset',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
const settingsPath=()=>path.join(app.getPath('userData'),'settings.json');
async function settings() { return readSettings(settingsPath()); }
const tr=(key,params)=>localization.translate(uiLanguage,key,params,dsh?.state.provider);
// The renderer persists its choice through the existing settings file so the
// native dialogs, window titles and every window agree after a restart.
async function loadUiLanguage(){const current=await settings();uiLanguage=localization.normalize(process.env.STG_UI_LANGUAGE||current.language);return uiLanguage;}
async function setUiLanguage(locale){
  uiLanguage=localization.normalize(locale);
  await updateSettings(settingsPath(),current=>({...current,language:uiLanguage}));
  if(window&&!window.isDestroyed())window.setTitle(tr('app.title'));
  documentWindows?.applyLanguage?.();
  dsh?.applyLanguage?.();
  // file:// origins do not reliably deliver cross-window `storage` events, so
  // the native process fans the choice out to every renderer explicitly.
  for(const target of [window,documentWindows?.eachWindow?.(),dsh?.floatingWindow].flat().filter(Boolean)){
    if(target?.isDestroyed?.()||!target.webContents)continue;
    target.webContents.send('ui-language-changed',uiLanguage);
  }
  return uiLanguage;
}
async function open(root) {
  if(openingWorkspace||dsh?.state.busy||dsh?.state.switching)throw new Error(tr('error.busyWorkspace'));
  openingWorkspace=true;
  try{return await openWorkspace(root);}
  finally{openingWorkspace=false;}
}
async function openWorkspace(root){
  const info=decorateTree(await workspace.open(root));
  if(watcher) await watcher.close();
  watcher=chokidar.watch(root,{ignoreInitial:true,ignored:p=>/(?:^|[\\/])(?:\.[^\\/]+|node_modules|vendor|release)(?:[\\/]|$)/.test(p),depth:24,awaitWriteFinish:{stabilityThreshold:350,pollInterval:100}});
  let timer;
  watcher.on('all',(_event,file)=>{
    if(!/\.(md|markdown|txt)$/i.test(file)) return;
    clearTimeout(timer); timer=setTimeout(()=>{if(window&&!window.isDestroyed())window.webContents.send('workspace-changed');},300);
  });
  watcher.on('error',error=>{if(window&&!window.isDestroyed())window.webContents.send('workspace-warning',error.message);});
  await updateSettings(settingsPath(),current=>({...current,lastRoot:info.root}));
  await dsh?.onWorkspaceOpened(info.root);
  return info;
}
function decorateTree(info){const {describeFile}=require('../lib/learning.cjs');const walk=nodes=>{for(const n of nodes){if(n.children)walk(n.children);else n.description=describeFile(n.path);}};walk(info.children);return info;}
function handle(name,fn) {
  ipcMain.handle(name,async(event,...args)=>{
    if(event.senderFrame!==event.sender.mainFrame)throw new Error(tr('error.illegalRequest'));
    if(documentWindows?.handles(event)){
      // These handlers are app-wide rather than document-scoped, so a detached
      // window may call them directly instead of hitting its restricted bridge.
      if(name==='answer-records'||name==='ui-language')return fn(...args);
      return documentWindows.invoke(event,name,args);
    }
    // The floating DSH window is its own window with a narrow bridge; the UI
    // language and workspace mental-model bookmarks are shared across windows.
    if((name==='ui-language'||name==='mental-models-list'||name==='mental-models-save'||name==='mental-models-delete')&&dsh?.ownsWindow?.(event))return fn(...args);
    if(event.sender!==window?.webContents || event.senderFrame!==window.webContents.mainFrame) throw new Error(tr('error.illegalRequest'));
    return fn(...args);
  });
}
app.whenReady().then(async()=>{
  await loadUiLanguage();
  await loadAppTheme();
  ipcMain.handle('show-home',event=>{
    const child=documentWindows?.handles(event)||dsh?.ownsWindow(event);
    if(!child||event.senderFrame!==event.sender.mainFrame)throw new Error(tr('error.illegalRequest'));
    if(!window||window.isDestroyed()||closing)return false;
    if(window.isMinimized())window.restore();
    window.show();window.focus();
    window.webContents.send('shortcut','home');
    return true;
  });
  ipcMain.handle('app-theme',async(event,payload)=>{
    const owner=BrowserWindow.fromWebContents(event.sender);
    if(!owner||owner.isDestroyed()||event.senderFrame!==owner.webContents.mainFrame)throw new Error(tr('error.illegalTheme'));
    if(payload===undefined||payload===null)return {mode:appThemeMode,palette:appThemePalette};
    let nextMode=appThemeMode,nextPalette=appThemePalette;
    if(typeof payload==='string'){
      if(!['dark','light'].includes(payload))throw new Error(tr('error.illegalTheme'));
      nextMode=payload;
    }else if(payload&&typeof payload==='object'){
      if(payload.mode!==undefined){
        if(!['dark','light'].includes(payload.mode))throw new Error(tr('error.illegalTheme'));
        nextMode=payload.mode;
      }
      if(payload.palette!==undefined){
        if(!['warm','classic'].includes(payload.palette))throw new Error(tr('error.illegalTheme'));
        nextPalette=payload.palette;
      }
    }else{
      throw new Error(tr('error.illegalTheme'));
    }
    const changed=nextMode!==appThemeMode||nextPalette!==appThemePalette;
    appThemeMode=nextMode;appThemePalette=nextPalette;
    const state={mode:appThemeMode,palette:appThemePalette};
    const targets=[window,documentWindows?.eachWindow?.(),dsh?.floatingWindow].flat().filter(Boolean);
    for(const target of targets){
      if(target?.isDestroyed?.()||!target.webContents)continue;
      applyWindowThemeChrome(target);
      if(changed&&target.webContents!==event.sender)target.webContents.send('app-theme-changed',state);
    }
    if(changed)await updateSettings(settingsPath(),current=>({...current,themeMode:appThemeMode,themePalette:appThemePalette})).catch(()=>{});
    return state;
  });
  drafts=new DraftStore(path.join(app.getPath('userData'),'drafts'));
  documentWindows=require('./document-windows.cjs').createDocumentWindows({app,BrowserWindow,workspace,drafts,dev,smokeTest,getThemeChrome:currentThemeChrome,translate:(key,params)=>tr(key,params),onStateChange:state=>{
    documentWindowNotifications=documentWindowNotifications.catch(()=>{}).then(async()=>{
      try{if(state.type==='closed'){
        const namespace=require('node:crypto').createHash('sha256').update(state.root+'\0'+state.path).digest('hex');
        const local=new DraftStore(path.join(app.getPath('userData'),'document-drafts',namespace));
        const record=await local.get(state.root,state.path);
        if(record)await drafts.put(state.root,state.path,record);else await drafts.remove(state.root,state.path);
        await local.remove(state.root,state.path);
      }}catch(error){if(window&&!window.isDestroyed())window.webContents.send('workspace-warning',tr('warning.draftHandoff',{error:error.message}));}
      if(window&&!window.isDestroyed())window.webContents.send('document-windows-changed',state);
    });
  }});
  const saved=await settings();
  const override=process.env.STG_TUTOR_PROVIDER;
  const tutors=require('../lib/tutors.json');
  const provider=[override,saved.tutorProvider].find(id=>typeof id==='string'&&Object.hasOwn(tutors,id))||'codex';
  // Newly created renderers read this process-local value in preload.
  process.env.STG_TUTOR_PROVIDER=provider;
  dsh=require('./dsh-controller.cjs')({app,ipcMain,BrowserWindow,workspace,getWindow:()=>window,dev,smokeTest,provider,openExternal:url=>shell.openExternal(url),translate:(key,params,tutor)=>localization.translate(uiLanguage,key,params,tutor)});
  handle('tutor-provider',async next=>{
    if(openingWorkspace||closing||closeRequested)throw new Error(tr('error.tutorBusy'));
    await dsh.setProvider(next,()=>updateSettings(settingsPath(),{tutorProvider:next}));
    process.env.STG_TUTOR_PROVIDER=next;
    for(const target of documentWindows.eachWindow()){
      if(!target.isDestroyed())target.webContents.send('tutor-provider-changed',next);
    }
    return next;
  });
  workspace.retention=saved.backupRetention||20;
  protocol.handle('stg-asset',async request=>{
    try {
      const url=new URL(request.url);
      const assetWorkspace=url.hostname==='workspace'?workspace:documentWindows.assetWorkspace(url.hostname);
      if(!assetWorkspace)return new Response('Forbidden',{status:403});
      const relative=decodeURIComponent(url.pathname.slice(1));
      if(!/\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i.test(relative)) return new Response('Unsupported',{status:403});
      const file=await assetWorkspace.resolve(relative);
      if(path.extname(file).toLowerCase()!==path.extname(relative).toLowerCase())return new Response('Forbidden',{status:403});
      if(/\.svg$/i.test(file))return await svgResponse(file);
      return net.fetch(pathToFileURL(file).toString());
    } catch {return new Response('Not found',{status:404});}
  });
  handle('open-dialog',async()=>{
    const result=await dialog.showOpenDialog(window,{title:tr('dialog.importTitle'),properties:['openDirectory']});
    return result.canceled?null:open(result.filePaths[0]);
  });
  handle('open-root',open);
  handle('open-demo',async()=>{
    const root=path.join(app.getPath('userData'),'演示工作区');
    try {await fs.access(root);}catch {await fs.cp(app.isPackaged?path.join(process.resourcesPath,'demo/StepsToGreat'):path.join(__dirname,'../demo/StepsToGreat'),root,{recursive:true});}
    return open(root);
  });
  handle('tree',async()=>decorateTree(await workspace.tree()));
  handle('read',p=>workspace.read(p));
  handle('save',(p,c,v)=>workspace.save(p,c,v));
  handle('save-current',(p,changes)=>workspace.saveCurrent(p,changes));
  handle('compose-answers',(content,entries)=>require('../lib/save-current.cjs').composeAnswers(content,entries));
  handle('companion',p=>workspace.companion(p));
  handle('answer-records',content=>({...require('../lib/answer-records.cjs').analyzeAnswerRecords(content),questions:require('../lib/stg.cjs').parseQuestions(content)}));
  handle('document-window-open',p=>documentWindows.open(p));
  handle('document-window-info',()=>null);
  handle('document-window-list',()=>documentWindows.list());
  handle('submit',(p,a,v)=>workspace.submit(p,a,v));
  handle('learning',()=>require('../lib/learning.cjs').getLearningState(workspace));
  const reviews=require('../lib/review-book.cjs').createReviewBook(workspace,path.join(app.getPath('userData'),'reviews'));
  handle('review-list',root=>reviews.list(root));
  handle('review-action',(root,request)=>reviews.action(root,request));
  handle('documents',options=>require('../lib/documents.cjs').relevantDocuments(workspace,options));
  handle('document-context',p=>dsh.onDocumentSelected(p));
  handle('describe',p=>require('../lib/learning.cjs').describeFile(p));
  handle('search',query=>workspace.search(query));
  handle('draft-get',p=>drafts.get(workspace.root,p));
  handle('draft-put',(p,data)=>drafts.put(workspace.root,p,data));
  handle('draft-remove',p=>drafts.remove(workspace.root,p));
  handle('draft-list',()=>drafts.list(workspace.root));
  handle('backups',p=>workspace.backups(p));
  handle('backup-read',(p,id)=>workspace.readBackup(p,id));
  handle('backup-restore',(p,id,version)=>workspace.restoreBackup(p,id,version));
  handle('preferences',async value=>{
    if(!value){const current=await settings();return clampPreferences(null,current.preferences);}
    let saved;
    await updateSettings(settingsPath(),current=>{
      saved=clampPreferences(value,current.preferences);
      return {...current,backupRetention:saved.backupRetention,preferences:saved};
    });
    workspace.retention=saved.backupRetention;
    return saved;
  });
  let updateClose;
  const blocked=()=>blockReason({dirty,documents:documentWindows.eachWindow().length,
    tutor:dsh.state.busy||dsh.state.switching,opening:openingWorkspace||closing||closeRequested});
  handle('app-update',createDeskUpdater({app,shell,blocked,disabled:smokeTest||!!dev,
    requestClose:replacement=>new Promise((resolve,reject)=>{
      updateClose={replacement,resolve,reject};
      window.close();
    }),
  }));
  handle('close-ready',async ok=>{
    closeRequested=false;
    if(updateClose){
      const pending=updateClose;
      updateClose=null;
      try{
        const reason=blocked();
        if(!ok||reason)throw failure(reason||'draft');
        closeRequested=true;
        await documentWindowNotifications;
        await dsh.dispose();
        await pending.replacement.commit();
        closing=true;
        pending.resolve();
        window.close();
      }catch(error){
        closeRequested=false;
        pending.reject(error);
      }
      return;
    }
    if(!ok){await dialog.showMessageBox(window,{type:'error',message:tr('dialog.closeFailed')});return;}
    await dsh.dispose();closing=true;window.close();
  });
  handle('last-root',async()=>(await settings()).lastRoot||null);
  handle('dirty',value=>{dirty=!!value;});
  handle('ui-language',async value=>{
    if(value===undefined||value===null)return uiLanguage;
    if(!['zh-CN','en'].includes(value))throw new Error(tr('error.illegalRequest'));
    return setUiLanguage(value);
  });
  handle('confirm-leave',async()=>{
    const result=await dialog.showMessageBox(window,{type:'question',title:tr('dialog.keepUnsavedTitle'),message:tr('dialog.keepUnsavedMessage'),buttons:[tr('dialog.keepEditing'),tr('dialog.discard')],defaultId:0,cancelId:0});
    return result.response===1;
  });
  handle('external',async url=>{if(/^https?:\/\//i.test(url)) await shell.openExternal(url);});
  handle('reveal',async p=>shell.showItemInFolder(await workspace.resolve(p)));
  const notifyMentalModels=()=>{
    for(const target of [window,documentWindows?.eachWindow?.(),dsh?.floatingWindow].flat().filter(Boolean)){
      if(target?.isDestroyed?.()||!target.webContents)continue;
      target.webContents.send('mental-models-changed');
    }
  };
  handle('mental-models-list',async()=>{
    if(!workspace.root)return {items:[]};
    return require('../lib/mental-models.cjs').readMentalModels(workspace.root);
  });
  handle('mental-models-save',async model=>{
    if(!workspace.root)throw new Error(tr('error.importFirst'));
    const result=await require('../lib/mental-models.cjs').saveMentalModel(workspace.root,model);
    notifyMentalModels();
    return result;
  });
  handle('mental-models-delete',async id=>{
    if(!workspace.root)throw new Error(tr('error.importFirst'));
    const result=await require('../lib/mental-models.cjs').deleteMentalModel(workspace.root,id);
    notifyMentalModels();
    return result;
  });
  handle('export-draft',async content=>{
    const result=await dialog.showSaveDialog(window,{title:tr('dialog.exportDraftTitle'),defaultPath:tr('dialog.draftDefaultName'),filters:[{name:'Markdown',extensions:['md']}]});
    if(!result.canceled) {await fs.writeFile(result.filePath,content,'utf8');return true;} return false;
  });
  const available=screen.getPrimaryDisplay().workAreaSize;
  const chrome=currentThemeChrome();
  window=new BrowserWindow({show:!smokeTest||process.env.STG_SMOKE_HIDDEN!=='1',
    width:Math.min(1460,available.width),height:Math.min(960,available.height),minWidth:Math.min(1050,available.width),minHeight:Math.min(720,available.height),icon:appIcon(app),title:tr('app.title'),titleBarStyle:'hidden',titleBarOverlay:{color:chrome.bg,symbolColor:chrome.symbolColor,height:34},autoHideMenuBar:true,backgroundColor:chrome.bg,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:!smokeTest}});
  Menu.setApplicationMenu(null);
  window.webContents.on('before-input-event',(event,input)=>{
    if(input.type!=='keyDown')return;
    if(input.key==='F11'){event.preventDefault();window.setFullScreen(!window.isFullScreen());return;}
    if(!(input.control||input.meta)||input.alt)return;
    const key=input.key.toLowerCase();
    if(key==='s'||key==='o'){event.preventDefault();window.webContents.send('shortcut',key==='s'?'save':'import');}
    else if(['+','=','-','0'].includes(key)){event.preventDefault();const current=window.webContents.getZoomFactor();window.webContents.setZoomFactor(key==='0'?1:Math.max(.5,Math.min(2,current*(key==='-'?1/1.1:1.1))));}
  });
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.webContents.on('will-navigate',(e)=>e.preventDefault());
  window.on('close',event=>{
    if(window.webContents.isCrashed()||window.webContents.isDestroyed())return;
    if(!closing){event.preventDefault();if(!closeRequested){closeRequested=true;window.webContents.send('prepare-close');}}
  });
  if(dev) await window.loadURL(dev); else await window.loadFile(path.join(__dirname,'../dist/index.html'));
  if(smokeTest) await require('./smoke.cjs')(window,app,async()=>{
    await watcher?.close();
    await dsh.dispose();
  });
});
app.on('window-all-closed',()=>app.quit());
app.on('before-quit',()=>{watcher?.close()?.catch?.(()=>{});documentWindows?.dispose();});
