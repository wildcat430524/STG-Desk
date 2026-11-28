const {contextBridge,ipcRenderer,webUtils}=require('electron');
const call=name=>(...args)=>ipcRenderer.invoke(name,...args);
contextBridge.exposeInMainWorld('stg',{
  applyTheme:call('app-theme'),
  onAppTheme:fn=>ipcRenderer.on('app-theme-changed',(_e,theme)=>fn(theme)),
  openDialog:call('open-dialog'),openRoot:call('open-root'),openDemo:call('open-demo'),tree:call('tree'),read:call('read'),save:call('save'),
  companion:call('companion'),submit:call('submit'),saveCurrent:call('save-current'),composeAnswers:call('compose-answers'),lastRoot:call('last-root'),dirty:call('dirty'),confirmLeave:call('confirm-leave'),
  external:call('external'),reveal:call('reveal'),exportDraft:call('export-draft'),
  learning:call('learning'),describe:call('describe'),search:call('search'),
  documents:call('documents'),documentContext:call('document-context'),
  answerRecords:call('answer-records'),documentWindowOpen:call('document-window-open'),documentWindowInfo:call('document-window-info'),
  documentWindowList:call('document-window-list'),
  onDocumentWindowsChange:fn=>ipcRenderer.on('document-windows-changed',(_e,state)=>fn(state)),
  dshPrepareReview:call('dsh-review-prompt'),
  dshSession:call('dsh-session'),dshOpenDesktop:call('dsh-open-desktop'),
  dshMinimize:call('dsh-minimize'),
  dshState:call('dsh-state'),dshVisible:call('dsh-visible'),dshMode:call('dsh-mode'),dshPin:call('dsh-pin'),dshDraft:call('dsh-draft'),dshModel:call('dsh-model'),dshConnect:call('dsh-connect'),dshQuote:call('dsh-quote'),dshCancel:call('dsh-cancel'),dshNew:call('dsh-new'),dshSend:call('dsh-send'),
  onDshState:fn=>ipcRenderer.on('dsh-state',(_e,state)=>fn(state)),
  draftGet:call('draft-get'),draftPut:call('draft-put'),draftRemove:call('draft-remove'),draftList:call('draft-list'),
  backups:call('backups'),backupRead:call('backup-read'),backupRestore:call('backup-restore'),preferences:call('preferences'),closeReady:call('close-ready'),
  uiLanguage:call('ui-language'),
  onUiLanguage:fn=>ipcRenderer.on('ui-language-changed',(_e,locale)=>fn(locale)),
  droppedPath:file=>webUtils.getPathForFile(file),
  onChange:fn=>ipcRenderer.on('workspace-changed',()=>fn()),
  onWarning:fn=>ipcRenderer.on('workspace-warning',(_e,message)=>fn(message)),
  onShortcut:fn=>ipcRenderer.on('shortcut',(_e,name)=>fn(name)),
  onPrepareClose:fn=>ipcRenderer.on('prepare-close',()=>fn())
});
