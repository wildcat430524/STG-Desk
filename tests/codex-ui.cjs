// Exercise the real main process, renderer, native windows and service. Only
// the app-server wire and the handoff to an external application are faked.
const { app, shell, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const calls = [];
const threadId = '00112233-4455-6677-8899-aabbccddeeff';
const models = [
  { model: 'a', displayName: 'Model A', supportedReasoningEfforts: [{ reasoningEffort: 'high' }] },
  { model: 'b', displayName: 'Model B', supportedReasoningEfforts: [{ reasoningEffort: 'max' }, { reasoningEffort: 'ultra' }] },
];
let wire, signedIn = false;
shell.openExternal = async url => { calls.push({ method: 'open', url }); };
require('../lib/codex-client.cjs').CodexClient = class {
  constructor(options) { wire = options; }
  async start() {}
  async request(method, params) {
    calls.push({ method, params });
    switch (method) {
      case 'account/read': return { requiresOpenaiAuth: true, account: signedIn ? { type: 'chatgpt' } : null };
      case 'account/login/start': return { loginId: 'test', authUrl: 'https://auth.openai.com/test' };
      case 'model/list': return { data: models };
      case 'thread/list': return { data: [] };
      case 'thread/start': return { thread: { id: threadId, cwd: params.cwd }, model: 'a', sandbox: { type: 'readOnly' }, approvalPolicy: 'never' };
      case 'turn/start': return { turn: { id: 'turn' } };
      case 'turn/interrupt':
        wire.onNotification('turn/completed', { threadId, turn: { id: 'turn', status: 'interrupted' } });
        return {};
      case 'thread/unsubscribe': return { status: 'unsubscribed' };
      default: throw Error(method);
    }
  }
  close() { calls.push({ method: 'close' }); }
};
process.argv.push('--smoke-test');
const entry = require.resolve('../electron/smoke.cjs');
require.cache[entry] = { id: entry, filename: entry, loaded: true, exports: async (win, _app, shutdown) => {
  const output = process.env.STG_SMOKE_OUTPUT || path.join(__dirname, 'artifacts/codex-ui');
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'stg-ui-')));
  const js = (code, w = win) => w.webContents.executeJavaScript(code, true);
  const state = () => js('window.stg.dshState()');
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const wait = async predicate => {
    for (let n = 0; n < 150; n++) {
      if (await predicate()) return;
      await pause(60);
    }
    throw Error('Timeout ' + predicate + ' / ' + (await state()).status);
  };
  const click = selector => js('document.querySelector(' + JSON.stringify(selector) + ').click()');
  const set = (selector, value, event = 'change') => js('(()=>{const el=document.querySelector(' + JSON.stringify(selector) +
    ');el.value=' + JSON.stringify(value) + ';el.dispatchEvent(new Event("' + event + '",{bubbles:true}))})()');
  const errors = [];
  win.webContents.on('console-message', event => { if (event.level === 3 || event.level === 'error') errors.push(event.message); });
  let exit = 1;
  try {
    await fs.mkdir(output, { recursive: true });
    await fs.cp(path.join(__dirname, '../demo/StepsToGreat'), root, { recursive: true });
    await wait(() => js("!!document.querySelector('#recent')"));
    await js("document.querySelector('#recent').innerHTML='<button id=\"recent-open\"></button>';document.querySelector('#recent-open').dataset.root=" +
      JSON.stringify(root) + ";document.querySelector('#recent-open').click()");
    await wait(() => js("!!document.querySelector('#answer-0') && document.documentElement.dataset.busy!=='true'"));
    await click('#open-dsh');
    await click('#dsh-connect-now');
    await wait(async () => (await state()).setup === 'login');
    await click('#dsh-launch-desktop');
    await wait(() => calls.at(-1).method === 'open');
    assert.equal(calls.at(-1).url, 'https://auth.openai.com/test');
    signedIn = true;
    wire.onNotification('account/login/completed', { loginId: 'test', success: true });
    await wait(async () => (await state()).connected);
    await click('#app-language [data-locale=en]');
    await wait(() => js("document.querySelector('#codex-access').options[0].textContent==='Read only'"));
    await click('#dsh-model-trigger');
    await click('[data-model-id=b]');
    await wait(() => js("document.querySelector('#codex-effort').value==='max'"));
    await set('#codex-effort', 'ultra');
    await wait(async () => (await state()).effort === 'ultra');
    await set('#dsh-input', 'Teach me', 'input');
    await click('#dsh-send');
    await wait(() => calls.at(-1).method === 'turn/start');
    const turn = calls.at(-1).params;
    assert.equal(turn.model, 'b');
    assert.equal(turn.effort, 'ultra');
    assert.equal(turn.sandboxPolicy.type, 'readOnly');
    assert.match(turn.input[0].text, /教学引导/);
    wire.onNotification('item/agentMessage/delta', { threadId, turnId: 'turn', itemId: 'a', delta: 'Hello from the tutor' });
    await wait(() => js("document.querySelector('.dsh-message.assistant')?.innerText.includes('Hello from the tutor')"));
    await click('#dsh-send');
    await wait(async () => !(await state()).busy);
    assert.deepEqual(calls.at(-1), { method: 'turn/interrupt', params: { threadId, turnId: 'turn' } });
    assert.equal((await state()).status, 'Reply stopped');
    await set('#codex-access', 'write');
    await wait(async () => (await state()).write);
    await click('#dsh-detach');
    await wait(() => BrowserWindow.getAllWindows().length > 1);
    const floating = BrowserWindow.getAllWindows().find(w => w !== win);
    floating.setSize(400, 560);
    await wait(() => js("document.querySelector('#codex-access')?.value==='write'", floating));
    await pause(300);
    assert.equal(await js("document.querySelector('#codex-effort').value", floating), 'ultra');
    assert.equal(await js("document.querySelector('.codex-options').scrollWidth<=document.querySelector('.codex-options').clientWidth", floating), true);
    assert.equal(await js("document.querySelector('#dsh-host').innerText.includes('DSH')", floating), false);
    await fs.writeFile(path.join(output, 'english-floating.png'), (await floating.webContents.capturePage()).toPNG());
    await js("window.stg.dshMode('docked')");
    await click('#dsh-more');
    await click('#dsh-open-desktop');
    await wait(async () => !(await state()).connected);
    assert.deepEqual(calls.slice(-3).map(c => c.method), ['thread/unsubscribe', 'close', 'open']);
    assert.equal(calls.at(-1).url, 'codex://threads/' + threadId);
    assert.deepEqual(errors, []);
    console.log('PASS: sign-in, English, model, effort, saved context, partial reply, stop, narrow floating window, desktop handoff');
    exit = 0;
  } catch (error) {
    console.error(error.stack);
    await fs.writeFile(path.join(output, 'failure.png'), (await win.webContents.capturePage()).toPNG());
  } finally {
    try { await shutdown(); await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }); }
    finally { app.exit(exit); }
  }
}};
require('../electron/main.cjs');
