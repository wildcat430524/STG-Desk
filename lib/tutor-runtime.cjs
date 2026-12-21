'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {spawn} = require('node:child_process');
const tutors = require('./tutors.json');

async function isFile(file) {
  if (!file || !path.isAbsolute(file)) return false;
  try { return (await fs.stat(file)).isFile(); }
  catch (error) {
    if (['ENOENT','ENOTDIR','EACCES'].includes(error.code)) return false;
    throw error;
  }
}

// Resolve installed programs independently of the course folder. Opening a
// shortcut preserves custom profiles and other user-selected launch options.
async function findRuntime(provider, {app, shell, env=process.env}) {
  const {cli,desktop} = tutors[provider];
  const home = os.homedir();
  const local = env.LOCALAPPDATA || path.join(home,'AppData','Local');
  const roaming = env.APPDATA || path.join(home,'AppData','Roaming');
  const dirs = (env.PATH || env.Path || '').split(path.delimiter)
    .map(d=>d.trim().replace(/^"|"$/g,'')).filter(d=>path.isAbsolute(d));
  const runtime = {};
  let target;
  if (desktop && process.platform==='win32') {
    const exe = provider==='doubao'?'Doubao':desktop;
    const override = env['STG_'+provider.toUpperCase()+'_DESKTOP'];
    if (override) {
      if (/\.exe$/i.test(override) && await isFile(override)) runtime.desktop=target=override;
    } else {
      const programs = path.join('Microsoft','Windows','Start Menu','Programs');
      const locations = [app.getPath('desktop'),path.join(roaming,programs),path.join(env.ProgramData||'C:\\ProgramData',programs)];
      for (const dir of locations) {
        for (const name of [desktop,exe]) {
          const link = path.join(dir,name+'.lnk');
          if (!await isFile(link)) continue;
          const file = shell.readShortcutLink(link).target;
          if (path.basename(file).toLowerCase()===exe.toLowerCase()+'.exe' && await isFile(file)) {
            runtime.desktop=link;
            target=file;
            break;
          }
        }
        if (target) break;
      }
      if (!target) {
        for (const base of [path.join(local,'Programs'),env.ProgramFiles,local].filter(Boolean)) {
          const file=path.join(base,exe,exe+'.exe');
          if (await isFile(file)) {runtime.desktop=target=file;break;}
        }
      }
    }
  }
  if (!cli) return runtime;
  const explicit = env['STG_'+cli.toUpperCase()+'_BIN'];
  const windows = process.platform==='win32';
  dirs.push(path.join(home,'.local','bin'),path.join(local,'agy','bin'),path.join(roaming,'npm'));
  const candidates = [];
  for (const dir of dirs) {
    if (provider==='claude') {
      const pkg=path.join(dir,'node_modules','@anthropic-ai','claude-code');
      candidates.push(path.join(pkg,'bin','claude.exe'),path.join(pkg,'cli.js'));
    }
    // The desktop ZCode.exe is a GUI launcher, not the bundled headless CLI.
    if (provider!=='zcode' || !windows) candidates.push(path.join(dir,windows?cli+'.exe':cli));
  }
  if (provider==='zcode' && target) candidates.push(path.join(path.dirname(target),'resources','glm','zcode.cjs'));
  for (const file of explicit?[explicit]:candidates) {
    if (!await isFile(file)) continue;
    const script=/\.c?js$/i.test(file);
    if (windows && !script && !/\.exe$/i.test(file)) continue;
    runtime.command=script?process.execPath:file;
    runtime.args=script?[file]:[];
    runtime.env={};
    if (script && process.versions.electron) runtime.env.ELECTRON_RUN_AS_NODE='1';
    if (provider==='zcode' && script) {
      const config=path.resolve(path.dirname(file),'../config/provider/zcode-builtin.json');
      if (await isFile(config)) {
        runtime.env.ZCODE_BUILTIN_PROVIDER_CONFIG_FILE=config;
        runtime.env.ZCODE_BUILTIN_PROVIDER_BUNDLED_CONFIG_FILE=config;
      }
    }
    break;
  }
  return runtime;
}

function parseReply(provider,stdout,stderr,code,tr) {
  let data;
  try {
    if (provider==='antigravity') {
      for (const line of stdout.split(/\r?\n/)) {
        if (!line.trim()) continue;
        const event=JSON.parse(line);
        if (event.event==='result') data=event.result;
        else if (event.status) data=event;
      }
    } else data=JSON.parse(stdout);
  } catch {data=null;}
  const answer=provider==='claude'?data?.result:data?.response;
  if (code!==0 || data?.is_error || data?.error || (provider==='antigravity' && data?.status!=='SUCCESS')) {
    const detail=data?.error?.message || data?.error || (data?.is_error && answer) || stderr.trim().split(/\r?\n/).find(line=>/error|failed|login|auth|失败|登录|错误|无法/i.test(line));
    const safe=typeof detail==='string'?detail.replace(/(Bearer\s+|sk-|[?&](?:token|key|code)=)[^\s&"']+/gi,'[redacted]').slice(0,380):'';
    throw new Error(tr('tutor.failed',{detail:safe||String(code)}));
  }
  if (typeof answer!=='string'||!answer.trim()) throw new Error(tr('tutor.invalid'));
  return answer.trim();
}

function execute(runtime,args,cwd,input,signal,tr) {
  return new Promise((resolve,reject)=>{
    const env={...process.env};
    delete env.ELECTRON_RUN_AS_NODE;
    Object.assign(env,runtime.env);
    const child=spawn(runtime.command,[...runtime.args,...args],{cwd,env,windowsHide:true,shell:false});
    let stdout='',stderr='',failure;
    const stop=reason=>{failure=reason;child.kill();};
    const abort=()=>stop(tr('dsh.status.stopped'));
    signal.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(()=>stop(tr('tutor.timeout')),600000);
    child.stdout.setEncoding('utf8').on('data',chunk=>{
      stdout+=chunk;
      if (stdout.length>8000000) stop(tr('tutor.invalid'));
    });
    child.stderr.setEncoding('utf8').on('data',chunk=>{stderr=(stderr+chunk).slice(-8192);});
    child.on('error',error=>{failure=error.message;});
    child.stdin.on('error',error=>{if (error.code!=='EPIPE') stop(error.message);});
    child.on('close',code=>{
      clearTimeout(timer);
      signal.removeEventListener('abort',abort);
      if (failure) reject(new Error(failure));
      else resolve({stdout,stderr,code});
    });
    if (signal.aborted) abort();
    child.stdin.end(input);
  });
}

async function runTutor({provider,runtime,prompt,cwd,write,signal,tr}) {
  const scratch=await fs.mkdtemp(path.join(os.tmpdir(),'stg-tutor-'));
  try {
    let args,input=prompt;
    if (provider==='claude') {
      args=['-p','--output-format','json','--permission-mode',write?'acceptEdits':'dontAsk',
        '--tools',write?'Read,Edit,Write':'','--strict-mcp-config','--setting-sources','user',
        '--disable-slash-commands','--no-session-persistence'];
    } else if (provider==='antigravity') {
      args=['--input-format','stream-json','--output-format','stream-json','--mode',write?'accept-edits':'plan','--print-timeout','9m'];
      input=JSON.stringify({event:'user',message:{content:prompt}})+'\n';
    } else if (provider==='zcode') {
      // --attach keeps the lesson out of argv and avoids Windows' command-line limit.
      const file=path.join(scratch,'request.md');
      await fs.writeFile(file,prompt,{mode:0o600});
      input='';
      args=['--prompt','Follow the STG Desk tutoring request in the attached request.md. Reply in the learner’s language.',
        '--attach',file,'--mode',write?'edit':'plan','--disallowed-tools',write?'Bash Agent':'Bash Agent Edit Write',
        '--no-color','--json'];
    } else throw new Error(tr('error.illegalRequest'));
    const {stdout,stderr,code}=await execute(runtime,args,write?cwd:scratch,input,signal,tr);
    return parseReply(provider,stdout,stderr,code,tr);
  } finally {
    await fs.rm(scratch,{recursive:true,force:true,maxRetries:3});
  }
}

module.exports={findRuntime,runTutor,parseReply};
