const test = require('node:test');
const assert = require('node:assert/strict');
const { createUpdater, selectRelease, newer } = require('../electron/release-update.cjs');
const repo = 'STG-Desk', name = 'STG-Desk-1.10.0-Windows.exe';
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const bytes = Buffer.from('test archive');
const digest = createHash('sha256').update(bytes).digest('hex');
const url = 'https://github.com/wildcat430524/' + repo + '/releases/download/v1.10.0/' + name;
const release = { tag_name:'v1.10.0', draft:false, prerelease:false, body:'- Item',
  assets:[{name, size:bytes.length, browser_download_url:url, digest:'sha256:'+digest}] };
const options = { repo, current:'1.9.9', maxBytes:128, filename:()=>name };

test('only newer stable tags with the exact product asset, digest and size qualify', () => {
  assert.equal(newer('1.10.0','1.9.20'),true);
  assert.equal(newer('1.10.0','1.10.0-local.2'),false);
  assert.equal(newer('1.10.0','2.0.0'),false);
  assert.deepEqual(selectRelease(release,options).digest,digest);
  for(const patch of [{prerelease:true},{draft:true},{tag_name:'v1.10.0-beta'},{tag_name:'v2.0.0/../../x'},{assets:[]},{assets:[...release.assets,...release.assets]}]){
    assert.throws(()=>selectRelease({...release,...patch},options),{reason:'release'});
  }
  for(const patch of [{size:-1},{size:129},{name:'other'},{digest:null},{browser_download_url:'https://example.org/file'}]){
    assert.throws(()=>selectRelease({...release,assets:[{...release.assets[0],...patch}]},options),{reason:'release'});
  }
});

async function fixture(t) {
  const cache=await fs.mkdtemp(path.join(os.tmpdir(),'stg-update-case-'));
  t.after(async()=>{
    if(path.dirname(cache)===os.tmpdir()&&path.basename(cache).startsWith('stg-update-case-')) await fs.rm(cache,{recursive:true,force:true});
  });
  const calls=[], installed=[];
  const setup={...options,cache,mode:'test',
    fetch:async (input,init)=>{
      calls.push(input);
      assert.equal(init.redirect,'manual');
      if(input===url)return new Response(bytes);
      assert.equal(input,'https://api.github.com/repos/wildcat430524/'+repo+'/releases/latest');
      return Response.json(release);
    },
    install:async target=>{installed.push(target);return {phase:'installed'};},
  };
  return {calls,installed,setup,file:path.join(cache,digest,name)};
}
async function request(updater, action, version='1.10.0') {
  updater.run({action,version,url:'https://example.org',file:'untrusted'});
  return updater.settled();
}

test('checks coalesce and cached downloads require an explicit, version-bound install', async t=>{
  const {calls,installed,setup,file}=await fixture(t);
  const u=createUpdater(setup);
  assert.equal(u.run({action:'auto'}).phase,'checking');
  assert.equal((await request(u,'check')).phase,'available');
  await request(u,'auto');
  await request(u,'install');
  await request(u,'download','2.0.0');
  assert.equal(calls.length,1);
  assert.equal(installed.length,0);
  u.run({action:'download',version:'1.10.0'});
  assert.equal((await request(u,'download')).phase,'ready');
  assert.equal(calls.length,2);
  assert.deepEqual(await fs.readFile(file),bytes);
  const fresh=createUpdater(setup);
  assert.equal((await request(fresh,'auto')).phase,'ready');
  assert.equal(calls.length,3);
  await request(fresh,'install','9.0.0');
  assert.equal(installed.length,0);
  fresh.run({action:'install',version:'1.10.0'});
  assert.equal((await request(fresh,'install')).phase,'installed');
  assert.deepEqual(installed,[{file,digest,version:'1.10.0'}]);
});

test('rejects changed content on download and on installation, then permits retry', async t=>{
  const {setup,file,installed}=await fixture(t);
  let corrupt=true;
  const u=createUpdater({...setup,fetch:(input,init)=>input===url&&corrupt?new Response(Buffer.alloc(bytes.length)):setup.fetch(input,init)});
  await request(u,'check');
  assert.equal((await request(u,'download')).error,'integrity');
  assert.deepEqual(await fs.readdir(path.dirname(file)),[]);
  corrupt=false;
  assert.equal((await request(u,'download')).phase,'ready');
  await fs.writeFile(file,Buffer.alloc(bytes.length));
  assert.equal((await request(u,'install')).error,'integrity');
  assert.equal(installed.length,0);
  assert.equal((await request(u,'download')).phase,'ready');
});

test('cancel aborts active transfer and leaves no installable package', async t=>{
  const {setup,installed}=await fixture(t);
  const u=createUpdater({...setup,fetch:(input,init)=>input===url
    ?new Promise((_,reject)=>init.signal.addEventListener('abort',()=>reject(init.signal.reason)))
    :setup.fetch(input,init)});
  await request(u,'check');
  u.run({action:'download',version:'1.10.0'});
  assert.equal((await request(u,'cancel')).phase,'available');
  await request(u,'install');
  assert.equal(installed.length,0);
});

test('rate limits block retries and redirects cannot leave GitHub release storage', async t=>{
  const {setup}=await fixture(t);
  let count=0;
  const limited=createUpdater({...setup,fetch:async()=>{count++;return new Response('',{status:429,headers:{'retry-after':'60'}});}});
  assert.equal((await request(limited,'check')).error,'limit');
  assert.ok((await request(limited,'check')).retryAt>Date.now());
  assert.equal(count,1);
  const u=createUpdater({...setup,fetch:(input,init)=>input===url?Response.redirect('https://example.com/file'):setup.fetch(input,init)});
  await request(u,'check');
  assert.equal((await request(u,'download')).error,'release');
});
