'use strict';
// Native-process localization for window titles and OS dialogs.
//
// The renderer never sends user content here: callers pass a key and plain
// parameters (a file name, a document kind). Unknown keys fall back to the
// Chinese source string so a missing entry can never produce an empty dialog.

const fs=require('node:fs/promises');
const path=require('node:path');

const ZH={
  'app.title':'STG Desk · 学习工作台',
  'app.documentWindowTitle':'{kind} · {name}',
  'app.documentKindGuide':'教学文档',
  'app.documentKindAnswer':'学生文档',
  'app.dshWindowTitle':'DSH · 当前会话',
  'dialog.importTitle':'导入 StepsToGreat 文件夹',
  'dialog.exportDraftTitle':'另存草稿',
  'dialog.exportDocumentDraftTitle':'另存文档草稿',
  'dialog.draftDefaultName':'STG-草稿.md',
  'dialog.keepUnsavedTitle':'保留未保存内容',
  'dialog.keepUnsavedMessage':'当前文档或答案还有未保存的修改。',
  'dialog.keepEditing':'继续编辑',
  'dialog.discard':'放弃本次修改',
  'dialog.closeFailed':'未保存内容尚未成功保留，请点击保存后重试。',
  'warning.draftHandoff':'独立窗口的草稿仍保留在本地，交接失败：{error}',  'error.busyWorkspace':'请先停止 DSH 回复，再切换工作区。',
  'error.illegalRequest':'非法请求。',
  'error.illegalTheme':'非法主题请求。',
  'error.illegalDsh':'非法 DSH 请求。',
  'error.illegalDocumentWindow':'非法文档窗口请求。',
  'error.documentWindowScope':'独立窗口仅用于教学引导或学生回答文档。',
  'error.documentWindowClosed':'独立文档窗口已关闭。',
  'error.documentWindowRoot':'独立文档窗口不能切换学习文件夹。',
  'error.documentWindowUnsupported':'独立文档窗口不支持这个操作。',
  'error.unknownWindowMode':'未知窗口模式。',
  'error.messageText':'消息必须是文字。',
  'error.modelBusy':'请等待当前回复结束后切换模型。',
  'error.modelUnavailable':'这个模型当前不可用。',
  'error.sessionBusy':'请等待当前回复结束后切换会话。',
  'error.tutorBusy':'请等当前连接、回复或会话切换结束后再更换导师。',
  'error.dshChanged':'学习文件夹或导师会话已切换，请重试。',
  'error.dshCurrent':'请先切换到其他会话，再移出当前对话。',
  'error.dshMissing':'未找到 DSH 桌面应用，请先安装或手动打开 DSH。',
  'error.stopFirst':'请先停止当前回复。',
  'error.importFirst':'请先导入学习文件夹。',
  'error.dshBusy':'DSH 正在回复，请稍后再发。',
  'error.messageEmpty':'请先填写消息。',
  'error.connectFirst':'请先打开 DSH 桌面应用并连接。',
  'error.modelStale':'所选模型当前不可用，请重新连接。',
  'dsh.title.default':'DSH 导师',
  'dsh.status.importFirst':'导入学习文件夹后连接',
  'dsh.status.connecting':'正在连接 DSH 桌面端…',
  'dsh.status.connected':'已连接 · DSH 桌面同步',
  'dsh.status.closed':'DSH 已关闭，打开后重新连接',
  'dsh.status.disconnected':'DSH 连接已断开，请重新连接',
  'dsh.status.openDesktop':'打开 DSH 桌面应用后连接',
  'dsh.status.thinking':'DSH 正在思考 · 同步中',
  'dsh.status.replying':'DSH 正在回复 · 同步中',
  'dsh.status.working':'DSH 正在处理',
  'dsh.status.usingTool':'正在使用工具',
  'dsh.status.requestFailed':'本次请求失败，请查看连接提示',
  'dsh.status.stopped':'已停止 · DSH',
  'dsh.status.check':'连接需要检查',
  'dsh.status.notSaved':'对话暂未保存：{error}',
  'dsh.error.interrupted':'DSH 连接中断',
  'dsh.error.credentialsHidden':'[已隐藏凭据]',
  'dsh.status.desktopRequired':'请先打开 DSH 桌面应用',
  'dsh.status.sendFailed':'发送失败，请重试。',
  'dsh.reviewPrompt':'本轮作答已保存。请重新读取回答文档，按任务标准一次评完本轮已提交的题目，逐题追加依据与反馈。说明哪些表现无法核实，证据不足或未全部通过就留在本轮。',
};

const EN={
  'app.title':'STG Desk · Learning Workspace',
  'app.documentWindowTitle':'{kind} · {name}',
  'app.documentKindGuide':'Teaching document',
  'app.documentKindAnswer':'Student document',
  'app.dshWindowTitle':'DSH · Current session',
  'dialog.importTitle':'Import a StepsToGreat folder',
  'dialog.exportDraftTitle':'Save draft as',
  'dialog.exportDocumentDraftTitle':'Save document draft as',
  'dialog.draftDefaultName':'STG-draft.md',
  'dialog.keepUnsavedTitle':'Keep unsaved changes',
  'dialog.keepUnsavedMessage':'The current document or answers have unsaved changes.',
  'dialog.keepEditing':'Keep editing',
  'dialog.discard':'Discard these changes',
  'dialog.closeFailed':'Unsaved content could not be kept. Save first, then try again.',
  'warning.draftHandoff':'A detached window draft is still kept locally; handoff failed: {error}',
  'error.busyWorkspace':'Stop the DSH reply before switching workspaces.',
  'error.illegalRequest':'Invalid request.',
  'error.illegalTheme':'Invalid theme request.',
  'error.illegalDsh':'Invalid DSH request.',
  'error.illegalDocumentWindow':'Invalid document window request.',
  'error.documentWindowScope':'Detached windows only open teaching guides or student answers.',
  'error.documentWindowClosed':'The document window was closed.',
  'error.documentWindowRoot':'A detached document window cannot switch learning folders.',
  'error.documentWindowUnsupported':'A detached document window does not support this action.',
  'error.unknownWindowMode':'Unknown window mode.',
  'error.messageText':'A message must be text.',
  'error.modelBusy':'Wait for the current reply to finish before switching models.',
  'error.modelUnavailable':'That model is not available.',
  'error.sessionBusy':'Wait for the current reply to finish before switching sessions.',
  'error.tutorBusy':'Wait for the connection, reply or chat switch to finish before changing tutors.',
  'error.dshChanged':'The learning folder or tutor session changed. Try again.',
  'error.dshCurrent':'Switch to another conversation before hiding this one.',
  'error.dshMissing':'DSH desktop was not found. Install it or open it manually.',
  'error.stopFirst':'Stop the current reply first.',
  'error.importFirst':'Import a learning folder first.',
  'error.dshBusy':'DSH is replying; send again when it finishes.',
  'error.messageEmpty':'Write a message first.',
  'error.connectFirst':'Open the DSH desktop app and connect first.',
  'error.modelStale':'The selected model is unavailable. Reconnect and choose again.',
  'dsh.title.default':'DSH Tutor',
  'dsh.status.importFirst':'Connect after importing a learning folder',
  'dsh.status.connecting':'Connecting to DSH desktop…',
  'dsh.status.connected':'Connected · DSH desktop sync',
  'dsh.status.closed':'DSH was closed; reopen it to reconnect',
  'dsh.status.disconnected':'DSH disconnected; please reconnect',
  'dsh.status.openDesktop':'Open the DSH desktop app to connect',
  'dsh.status.thinking':'DSH is thinking · syncing',
  'dsh.status.replying':'DSH is replying · syncing',
  'dsh.status.working':'DSH is working',
  'dsh.status.usingTool':'Using a tool',
  'dsh.status.requestFailed':'This request failed; check the connection notice',
  'dsh.status.stopped':'Stopped · DSH',
  'dsh.status.check':'Connection needs attention',
  'dsh.status.notSaved':'Conversation not saved: {error}',
  'dsh.error.interrupted':'DSH connection interrupted',
  'dsh.error.credentialsHidden':'[credentials hidden]',
  'dsh.status.desktopRequired':'Open the DSH desktop app first',
  'dsh.status.sendFailed':'Sending failed; try again.',
  'dsh.reviewPrompt':'My work is saved. Re-read the answer file. Assess all submitted tasks this round against their criteria and append evidence and feedback for each. Identify what you could not verify and stay on this round until all pass.',
};

const TABLES={'zh-CN':ZH,en:EN};

// Provider-specific chrome only. Never substitute inside a document, title,
// server error or any other user-supplied interpolation parameter.
const CODEX={
  'app.dshWindowTitle':['Codex · 当前会话','Codex · Current session'],
  'error.busyWorkspace':['请先停止 Codex 回复，再切换工作区。','Stop the Codex reply before switching workspaces.'],
  'error.illegalDsh':['非法导师请求。','Invalid tutor request.'],
  'error.dshBusy':['Codex 正在回复，请稍后再发。','Wait for Codex to finish replying.'],
  'error.connectFirst':['请先连接 Codex。','Connect to Codex first.'],
  'dsh.title.default':['Codex 导师','Codex Tutor'],
  'dsh.status.connecting':['正在连接 Codex…','Connecting to Codex…'],
  'dsh.status.connected':['Codex 已连接','Codex connected'],
  'dsh.status.closed':['Codex 已关闭，请重新连接','Codex closed. Reconnect to continue.'],
  'dsh.status.disconnected':['Codex 已断开，请重新连接','Codex disconnected. Reconnect to continue.'],
  'dsh.status.openDesktop':['连接本机 Codex 后即可发送','Connect to local Codex to send'],
  'dsh.status.thinking':['Codex 正在思考','Codex is thinking'],
  'dsh.status.replying':['Codex 正在回复','Codex is replying'],
  'dsh.status.working':['Codex 正在处理','Codex is working'],
  'dsh.status.stopped':['已停止回复','Reply stopped'],
  'dsh.error.interrupted':['Codex 连接中断','Codex connection interrupted'],
  'dsh.status.desktopRequired':['请安装并登录 Codex。','Install Codex and sign in.'],
  'codex.lessonChanged':['当前课件已切换，请回到原课或重新点「请导师评估」。','The lesson changed. Return to the original lesson or request feedback again.'],
  'codex.lessonSaved':['第一轮已保存，可以在作答区开始练习。','Round 1 is ready in the answer sheet.'],
  'codex.lessonUnsaved':['第一轮未保存。请检查学习目录是否变动，确认后重试。对话里的练习仍然可看。','Round 1 was not saved. Check the learning folder and retry. The exercise remains in chat.'],
  'codex.draft':['草稿 · {title}','Draft · {title}'],
  'codex.locked':['此会话正由其他窗口使用。关闭那边的会话后再重连，或新开会话。','This chat is in use elsewhere. Close it there and reconnect, or start a new chat.'],
  'codex.handoff':['在 Codex 中继续，返回时请重新连接。','Continue in Codex. Reconnect here when you return.'],
  'codex.missing':['未找到 Codex。请安装 Codex CLI，或用 STG_CODEX_BIN 指定可执行文件。','Install Codex CLI or set STG_CODEX_BIN to its executable.'],
  'codex.loginRequired':['请先登录 Codex。','Sign in to Codex first.'],
  'codex.loginPending':['请在浏览器中完成登录。','Finish signing in through your browser.'],
  'codex.loginFailed':['登录未完成，请重试或运行 codex login。','Sign-in failed. Try again or run codex login.'],
  'codex.closed':['Codex 进程已退出，请重新连接。','Codex exited. Reconnect to continue.'],
  'codex.protocol':['无法读取 Codex 响应，请更新 Codex 后重试。','Invalid response. Update Codex and retry.'],
  'codex.timeout':['Codex 未响应 {method}，请重新连接。','Codex timed out on {method}. Reconnect to continue.'],
  'codex.sandbox':['Codex 未启用所需的文件权限限制，请检查本机设置。','Codex could not enforce the requested file permissions. Check local settings.'],
  'codex.retrying':['Codex 正在重试连接…','Codex is reconnecting…'],
  'codex.effortUnavailable':['此模型不支持所选推理强度。','This model does not support that reasoning effort.'],
};
const STORAGE_KEY='stg-app-language';

function normalize(locale){
  return String(locale||'').toLowerCase().startsWith('en')?'en':'zh-CN';
}

function interpolate(template,params){
  if(params==null)return template;
  return String(template).replace(/\{(\w+)\}/g,(all,name)=>Object.hasOwn(params,name)?String(params[name]):all);
}

const LOCAL={
  'tutor.ready':['{name} 已就绪 · 本机命令行','{name} ready · Local CLI'],
  'tutor.manual':['{name} · 手动转交','{name} · Manual transfer'],
  'tutor.missing':['未找到 {name}。请安装或设置 STG_{bin}。','Install {name} or set STG_{bin}.'],
  'tutor.failed':['{name} 请求失败 · {detail}','{name} request failed · {detail}'],
  'tutor.invalid':['未收到有效的 {name} 回复，请检查本机版本和登录状态。','Invalid {name} reply. Check the local version and sign-in.'],
  'tutor.launchFailed':['已复制，但未能打开 {name} · {detail}','Copied, but could not open {name} · {detail}'],
  'tutor.timeout':['等待 {name} 超时，已停止本次请求。','{name} timed out. The request has stopped.'],
  'tutor.clipboard':['请先复制导师的文字回复。','Copy the tutor’s text reply first.'],
  'dsh.status.openDesktop':['准备 {name} 对话后即可使用','Prepare a {name} chat to get started'],
};
const tutors=require('../lib/tutors.json');
function translate(locale,key,params,provider='codex'){
  if(tutors[provider]?.guide){
    const index=normalize(locale)==='en'?1:0;
    const name=tutors[provider].name;
    const bin=tutors[provider].cli?tutors[provider].cli.toUpperCase()+'_BIN':'DOUBAO_DESKTOP';
    if(Object.hasOwn(LOCAL,key))return interpolate(LOCAL[key][index],{name,bin,...params});
    if(Object.hasOwn(CODEX,key))return interpolate(CODEX[key][index].replaceAll('Codex',name),params);
  }
  if(provider==='codex'&&Object.hasOwn(CODEX,key))return interpolate(CODEX[key][normalize(locale)==='en'?1:0],params);
  const table=TABLES[normalize(locale)];
  const value=table[key]??ZH[key];
  return value==null?key:interpolate(value,params);
}

function readLocale(raw){
  try{const value=JSON.parse(raw||'{}');return normalize(value.language);}catch{return 'zh-CN';}
}

/** Read the persisted UI language from the renderer-compatible storage file. */
async function languageFromSettings(settingsFile){
  try{return readLocale(await fs.readFile(settingsFile,'utf8'));}catch{return 'zh-CN';}
}

module.exports={translate,normalize,readLocale,languageFromSettings,STORAGE_KEY,ZH,EN};
