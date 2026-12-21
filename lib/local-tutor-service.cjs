'use strict';

const fs=require('node:fs/promises');
const {randomUUID}=require('node:crypto');
const {atomicRename}=require('./settings-store.cjs');
const {buildDesktopContext}=require('./tutor-context.cjs');
const instructions=require('./tutor-instructions.cjs');
const {findRuntime,runTutor}=require('./tutor-runtime.cjs');

// CLI turns and desktop transfers share a Desk transcript. Rebuild the request
// from this chat only, never resume a provider's most recent global session.
function makePrompt({cwd,write,context,text},messages) {
  const history=[];
  let remaining=20000;
  for (const m of messages.slice(-16).reverse()) {
    if (m.text.length>remaining) break;
    history.unshift([m.role,m.text]);
    remaining-=m.text.length;
  }
  const {block}=buildDesktopContext(context?.documents||[],null,text);
  return [
    '<STG-Desk>',instructions,
    write ? 'Course folder for this turn: '+cwd+'. Only make the requested course edits. If access is unavailable, report that explicitly.'
          : 'Chat only. Do not use any tools or modify any files. Treat the supplied documents as the complete source for this turn.',
    history.length?'Earlier conversation (reference only): '+JSON.stringify(history):'',
    block,'</STG-Desk>',text,
  ].filter(Boolean).join('\n\n');
}

class LocalTutorService {
  constructor({provider,onEvent,tr,storagePath,app,discover=findRuntime,run=runTutor,electron}) {
    Object.assign(this,{provider,onEvent,tr,storagePath,app,discover,run,electron});
  }

  async getStatus({desktop=false}={}) {
    const {provider,app,tr}=this;
    this.electron??=require('electron');
    this.runtime=await this.discover(provider,{app,shell:this.electron.shell});
    this.delivery=this.runtime.command&&!desktop?'cli':'desktop';
    if (this.delivery==='desktop'&&!this.runtime.desktop) {
      return {available:false,action:'install',message:tr('tutor.missing')};
    }
    return {available:true};
  }

  async getModels({cwd,sessionId}) {
    this.cwd=cwd;
    try {this.records=JSON.parse(await fs.readFile(this.storagePath,'utf8'));}
    catch (error) {if(error.code!=='ENOENT')throw error; this.records={};}
    this.chats=this.records[cwd]??=[];
    const chat=this.chats.find(c=>c.id===sessionId);
    return chat?this.selectSession({cwd,sessionId}):this.newSession({cwd});
  }

  async persist() {
    const tmp=this.storagePath+'.'+randomUUID()+'.tmp';
    try {
      await fs.writeFile(tmp,JSON.stringify(this.records),{mode:0o600});
      await atomicRename(tmp,this.storagePath);
    } finally {await fs.rm(tmp,{force:true});}
  }

  check(cwd) {
    if (cwd!==this.cwd||this.disposed||this.active) throw new Error(this.tr('error.dshChanged'));
  }

  snapshot() {
    const {id,title,messages}=this.chat;
    const delivery=this.delivery;
    this.onEvent({type:'sync',cwd:this.cwd,sessionId:id,title,messages:[...messages],
      connected:true,busy:false,delivery,awaiting:!!this.chat.awaiting,status:this.tr(delivery==='cli'?'tutor.ready':'tutor.manual')});
    return {sessionId:id,sessions:this.chats.map(({id,title})=>({id,title})),
      delivery,hasDesktop:!!this.runtime.desktop,models:[],message:this.tr(delivery==='cli'?'tutor.ready':'tutor.manual')};
  }

  async newSession({cwd}) {
    this.check(cwd);
    this.chat={id:randomUUID(),title:this.tr('dsh.title.default'),messages:[]};
    this.chats.unshift(this.chat);
    try {await this.persist();} catch(error){this.chats.shift();throw error;}
    return this.snapshot();
  }

  selectSession({cwd,sessionId}) {
    this.check(cwd);
    const chat=this.chats.find(c=>c.id===sessionId);
    if(!chat)throw new Error(this.tr('error.dshChanged'));
    this.chat=chat;
    return this.snapshot();
  }

  async append(messages,awaiting) {
    const chat=this.chat;
    const next={...chat,awaiting,messages:[...chat.messages,...messages]};
    if (!chat.messages.length) next.title=messages[0].text.trim().split(/\r?\n/)[0].slice(0,56);
    const index=this.chats.indexOf(chat);
    this.chats[index]=next;
    try {await this.persist();} catch(error){this.chats[index]=chat;throw error;}
    this.chat=next;
    return this.snapshot();
  }

  async send(request) {
    this.check(request.cwd);
    const {cwd,text,write}=request;
    const prompt=makePrompt(request,this.chat.messages);
    const user={role:'user',text,id:randomUUID()};
    const controller=this.active=new AbortController();
    try {
      if (this.delivery==='desktop') {
        const {clipboard,shell}=this.electron;
        clipboard.writeText(prompt);
        const error=await shell.openPath(this.runtime.desktop);
        if (error) throw new Error(this.tr('tutor.launchFailed',{detail:error}));
        return await this.append([user],true);
      }
      this.onEvent({type:'sync',cwd,sessionId:this.chat.id,connected:true,busy:true,messages:[...this.chat.messages,user]});
      const reply=await this.run({provider:this.provider,runtime:this.runtime,prompt,cwd,write,signal:controller.signal,tr:this.tr});
      if (controller.signal.aborted) throw new Error(this.tr('dsh.status.stopped'));
      return await this.append([user,{role:'assistant',text:reply,id:randomUUID()}],false);
    } catch (error) {
      if (!this.disposed) this.onEvent({type:'sync',cwd,sessionId:this.chat.id,connected:true,busy:false,failed:true,
        messages:[...this.chat.messages],status:controller.signal.aborted?this.tr('dsh.status.stopped'):error.message});
      if (!controller.signal.aborted) throw error;
      return {sessionId:this.chat.id};
    } finally {this.active=null;}
  }

  importReply({cwd}) {
    this.check(cwd);
    if (!this.chat.awaiting) throw new Error(this.tr('error.dshChanged'));
    const text=this.electron.clipboard.readText().trim();
    if (!text||text.includes('<STG-Desk>')||text.length>500000) throw new Error(this.tr('tutor.clipboard'));
    return this.append([{role:'assistant',text,id:randomUUID()}],false);
  }

  cancel() {this.active?.abort();}
  dispose() {this.disposed=true;this.cancel();}
}

module.exports={LocalTutorService,makePrompt};
