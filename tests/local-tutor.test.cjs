'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {LocalTutorService}=require('../lib/local-tutor-service.cjs');
const {parseReply,findRuntime}=require('../lib/tutor-runtime.cjs');
const {translate}=require('../electron/localization.cjs');

async function fixture(t,provider='zcode') {
  const cwd=await fs.mkdtemp(path.join(os.tmpdir(),'stg-local-test-'));
  t.after(()=>fs.rm(cwd,{recursive:true,force:true}));
  const events=[],requests=[],opened=[];
  let clip='';
  const tr=(key,p)=>translate('zh-CN',key,p,provider);
  const storagePath=path.join(cwd,provider+'-sessions.json');
  const runtime={command:provider==='doubao'?null:'cli',desktop:'installed.lnk'};
  const electron={shell:{openPath:async file=>{opened.push(file);return '';}},
    clipboard:{writeText:value=>{clip=value;},readText:()=>clip}};
  const setup=()=>new LocalTutorService({provider,storagePath,electron,onEvent:e=>events.push(e),tr,
    discover:async()=>runtime,run:async request=>{requests.push(request);return '示例反馈';}});
  const service=setup();
  const request={cwd,text:'给提示',context:{documents:[{path:'guide.md',content:'只在附件中的测试讲义',role:'teaching-guide'}]}};
  await service.getStatus();
  const {sessionId}=await service.getModels({cwd});
  return {cwd,service,events,requests,opened,request,storagePath,setup,sessionId,electron};
}

test('local chats restore by folder, include only this thread and never persist the attached lesson in Desk',async t=>{
  const {cwd,service,events,requests,request,storagePath,setup,sessionId}=await fixture(t);
  assert.equal(requests.length,0);
  await service.send(request);
  assert.match(requests[0].prompt,/只在附件中的测试讲义/);
  assert.match(requests[0].prompt,/independent attempt/);
  assert.match(requests[0].prompt,/Chat only/);
  assert.ok(!requests[0].prompt.includes(cwd));
  assert.doesNotMatch(await fs.readFile(storagePath,'utf8'),/只在附件中的测试讲义/);
  await service.newSession({cwd});
  await service.send({cwd,text:'另一节课',write:true});
  assert.ok(requests[1].prompt.includes(cwd));
  assert.doesNotMatch(requests[1].prompt,/给提示/);
  const restored=setup();
  await restored.getStatus();
  await restored.getModels({cwd,sessionId});
  assert.deepEqual(events.at(-1).messages.map(m=>m.text),['给提示','示例反馈']);
  await restored.send({cwd,text:'继续'});
  assert.match(requests[2].prompt,/给提示/);
  assert.doesNotMatch(requests[2].prompt,/另一节课/);
  await restored.getModels({cwd:cwd+'2',sessionId});
  assert.deepEqual(events.at(-1).messages,[]);
  assert.throws(()=>restored.selectSession({cwd:cwd+'2',sessionId}),/切换/);
});

test('Doubao transfers only after a request and imports a copied reply into its originating thread',async t=>{
  const {service,events,request,opened,requests,cwd,electron,sessionId}=await fixture(t,'doubao');
  assert.equal(electron.clipboard.readText(),'');
  assert.deepEqual(opened,[]);
  await service.send(request);
  assert.equal(requests.length,0);
  assert.equal(events.at(-1).delivery,'desktop');
  assert.equal(events.at(-1).awaiting,true);
  assert.match(electron.clipboard.readText(),/只在附件中的测试讲义/);
  assert.match(electron.clipboard.readText(),/missing evidence as unverified/);
  assert.deepEqual(opened,['installed.lnk']);
  assert.throws(()=>service.importReply({cwd}),/复制导师/);
  await service.newSession({cwd});
  electron.clipboard.writeText('这是回复');
  assert.throws(()=>service.importReply({cwd}),/切换/);
  service.selectSession({cwd,sessionId});
  await service.importReply({cwd});
  assert.deepEqual(events.at(-1).messages.map(m=>m.text),[request.text,'这是回复']);
  assert.equal(events.at(-1).awaiting,false);
  assert.throws(()=>service.importReply({cwd}),/切换/);
});

test('a declined CLI turn or a cancelled request does not enter the transcript or launch an app',async t=>{
  const {service,events,request,opened}=await fixture(t,'antigravity');
  service.run=async()=>{throw Error('quota');};
  await assert.rejects(service.send(request),/quota/);
  assert.equal(events.at(-1).failed,true);
  service.run=({signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('cancelled'))));
  const running=service.send(request);
  service.cancel();
  await running;
  assert.equal(events.at(-1).busy,false);
  assert.deepEqual(events.at(-1).messages,[]);
  assert.deepEqual(opened,[]);
});

test('parse real CLI envelopes and reject quota, authentication, malformed and empty responses',()=>{
  const tr=(key,p)=>translate('zh-CN',key,p,'claude');
  assert.equal(parseReply('claude','{"result":"yes","is_error":false}','',0,tr),'yes');
  assert.equal(parseReply('zcode','{"response":"ok"}','warning',0,tr),'ok');
  assert.equal(parseReply('antigravity','{"event":"init"}\n{"event":"result","result":{"response":"valid","status":"SUCCESS"}}','',0,tr),'valid');
  assert.throws(()=>parseReply('antigravity','{"status":"ERROR","error":"quota"}','',3,tr),/quota/);
  assert.throws(()=>parseReply('claude','{"result":"403 auth","is_error":true}','',1,tr),/403 auth/);
  assert.throws(()=>parseReply('claude','broken','',0,tr),/有效/);
  assert.throws(()=>parseReply('zcode','{"response":""}','',0,tr),/有效/);
  assert.throws(()=>parseReply('zcode','','Error Bearer secret',1,tr),e=>!e.message.includes('secret'));
});

test('reject relative program overrides and locate the distributed ZCode CLI beside its installed desktop',async t=>{
  const {cwd}=await fixture(t);
  const env={STG_CLAUDE_BIN:'relative.exe',STG_ZCODE_DESKTOP:path.join(cwd,'ZCode.exe')};
  assert.equal((await findRuntime('claude',{env})).command,undefined);
  if(process.platform!=='win32')return;
  await fs.writeFile(env.STG_ZCODE_DESKTOP,'');
  const script=path.join(cwd,'resources','glm','zcode.cjs');
  await fs.mkdir(path.dirname(script),{recursive:true});
  await fs.writeFile(script,'');
  const runtime=await findRuntime('zcode',{env});
  assert.equal(runtime.command,process.execPath);
  assert.deepEqual(runtime.args,[script]);
});
