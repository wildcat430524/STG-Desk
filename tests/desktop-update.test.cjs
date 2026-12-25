const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { execFile } = require('node:child_process');
const run = require('node:util').promisify(execFile);
const { desktopTarget, blockReason } = require('../electron/desktop-update.cjs');

test('only packaged x64 Windows uses a persistent executable as update target', () => {
  const input = { packaged:true, platform:'win32', arch:'x64', exe:path.resolve('unpacked.exe'), env:{} };
  assert.equal(desktopTarget(input).file, input.exe);
  const env = { PORTABLE_EXECUTABLE_DIR:path.resolve('.'), PORTABLE_EXECUTABLE_FILE:path.resolve('portable.exe') };
  assert.deepEqual(desktopTarget({...input,env}), {mode:'portable', file:env.PORTABLE_EXECUTABLE_FILE});
  assert.equal(desktopTarget({...input, packaged:false}), null);
  assert.equal(desktopTarget({...input, arch:'arm64'}), null);
  assert.equal(desktopTarget({...input, env:{...env, PORTABLE_EXECUTABLE_FILE:'bad.exe'}}), null);
  assert.equal(blockReason({dirty:true}), 'dirty');
  assert.equal(blockReason({documents:1}), 'documents');
  assert.equal(blockReason({tutor:true}), 'busy');
  assert.equal(blockReason({opening:true}), 'busy');
  assert.equal(blockReason({}), undefined);
});

const compiler = path.join(process.env.SystemRoot || '', 'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
test('Windows replaces a temporary entry only after exit and rolls back an unlaunchable file',
  {skip:process.platform !== 'win32' || !require('node:fs').existsSync(compiler)}, async t => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "STG 升级 ' "));
    t.after(async () => {
      if (path.dirname(dir) === os.tmpdir() && path.basename(dir).startsWith('STG 升级 ')) {
        await fs.rm(dir, {recursive:true, force:true, maxRetries:5, retryDelay:200});
      }
    });
    const cwd = { cwd:dir, windowsHide:true, timeout:30000 };
    require('../build/compile-updater.cjs').compile(path.join(dir,'worker.exe'));
    await fs.writeFile(path.join(dir,'Hello.cs'), 'using System.IO; class Hello {static void Main(){File.WriteAllText("launch.txt","ok");}}');
    await run(compiler, ['/nologo','/target:winexe','/out:release.exe','Hello.cs'], cwd);
    await fs.writeFile(path.join(dir, 'Desk.exe'), 'previous');
    const helper = require.resolve('../electron/desktop-update.cjs');
    const start = async (action) => run(process.execPath,['-e',String.raw`
      const {prepareReplacement}=require(process.argv[1]);
      const path=require('node:path'),fs=require('node:fs');
      const file=path.resolve('release.exe'), target=path.resolve('Desk.exe');
      const digest=require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
      prepareReplacement({file,digest},{file:target,mode:'unpacked'},path.resolve('pending'),path.resolve('worker.exe'))
        .then(async job=>{
          await job[process.argv[2]]();
          if (fs.existsSync('launch.txt')) throw Error('started before exit');
        }).catch(e=>{console.error(e);process.exitCode=1;});
    `, helper, action], cwd);
    const awaitLaunch = async () => {
      for (let i=0;i<100;i++) {
        if (await fs.readFile(path.join(dir,'launch.txt'),'utf8').catch(()=>null)==='ok') return;
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      assert.fail('The test app did not start. Files: '+(await fs.readdir(dir)).join(', '));
    };
    await start('cancel');
    assert.equal(await fs.readFile(path.join(dir,'Desk.exe'),'utf8'),'previous');
    await start('commit');
    await awaitLaunch();
    assert.equal(await fs.readFile(path.join(dir,'Desk.exe.stg-previous'),'utf8'),'previous');
    assert.deepEqual(await fs.readFile(path.join(dir,'Desk.exe')),await fs.readFile(path.join(dir,'release.exe')));
    await fs.unlink(path.join(dir,'launch.txt'));
    await fs.writeFile(path.join(dir,'release.exe'),'not an executable');
    await start('commit');
    await awaitLaunch();
    assert.equal(await fs.readFile(path.join(dir,'pending'),'utf8'),'failed');
  });
