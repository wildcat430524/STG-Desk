// Opt-in only. This makes two real Codex requests using a temporary lesson.
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { parseQuestions } = require('../lib/stg.cjs');

process.argv.push('--smoke-test');
const entry = require.resolve('../electron/smoke.cjs');
require.cache[entry] = { id: entry, filename: entry, loaded: true, exports: async (win, _app, shutdown) => {
  const base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'stg-codex-ui-')));
  const root = path.join(base, '变量与赋值');
  const output = process.env.STG_SMOKE_OUTPUT || path.join(__dirname, 'artifacts/codex-live');
  const js = code => win.webContents.executeJavaScript(code, true);
  const state = () => js('window.stg.dshState()');
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const wait = async (predicate, description, timeout = 20000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await predicate()) return;
      await pause(90);
    }
    throw new Error(description + ' — ' + (await state()).status);
  };
  const click = selector => js('document.querySelector(' + JSON.stringify(selector) + ').click()');
  const input = (selector, value) => js('(()=>{const el=document.querySelector(' + JSON.stringify(selector) +
    ');el.focus();el.value=' + JSON.stringify(value) + ';el.dispatchEvent(new Event("input",{bubbles:true}))})()');
  const shot = async (name, window = win) => {
    await pause(300);
    await fs.writeFile(path.join(output, name + '.png'), (await window.webContents.capturePage()).toPNG());
  };
  const errors = [], checks = [];
  win.webContents.on('console-message', e => { if (e.level === 'error' || e.level === 3) errors.push(e.message); });
  let exit = 1;
  try {
    await fs.mkdir(output, { recursive: true });
    await fs.cp(path.join(__dirname, '../demo/StepsToGreat'), root, { recursive: true });
    const folder = path.join(root, '我的学习/学科/Python/01-认识变量');
    const answers = path.join(folder, '01_学生回答.md');
    const guide = path.join(folder, '01_教学引导.md');
    const original = '# 我的作答\n\n## 第一轮\n\n### 问题 1：变量名与变量值\n\n在 price = 25 中，哪个是变量名，哪个是值？\n\n**我的回答**\n';
    await fs.writeFile(answers, original);
    const guideBefore = '# 变量与赋值\n\n今天的顾客是 18 岁。用 age = 18 记录年龄。\n\n## 第一轮\n\n### 问题 1：变量名与变量值\n\n在 price = 25 中，哪个是变量名，哪个是值？\n';
    await fs.writeFile(guide, guideBefore);
    await wait(() => js("!!document.querySelector('#welcome-import')"), 'Welcome');
    await js("document.querySelector('#recent').innerHTML='<button id=\"recent-open\"></button>';document.querySelector('#recent-open').dataset.root=" +
      JSON.stringify(root) + ";document.querySelector('#recent-open').click()");
    await wait(() => js("!!document.querySelector('#answer-0') && document.documentElement.dataset.busy!=='true'"), 'Open lesson');
    assert.equal((await state()).provider, 'codex');
    assert.equal((await state()).connected, false);
    await click('#open-dsh');
    await click('#dsh-connect-now');
    await wait(async () => (await state()).connected, 'Codex connection', 45000);
    const start = await state();
    assert.ok(start.model && start.models.some(m => m.id === start.model));
    assert.equal(await js("document.querySelector('#codex-access').value"), 'read');
    assert.equal(await js("document.querySelector('#codex-effort').value"), start.effort || '');
    assert.equal(await js("document.querySelector('#dsh-host').innerText.includes('DSH')"), false);
    await shot('connected');
    checks.push('Connected to Codex, ' + start.models.length + ' models, selected ' + start.model + ' / ' + start.effort);
    const send = async previous => {
      await wait(() => js("!document.querySelector('#dsh-send').disabled"), 'Send available');
      await click('#dsh-send');
      await wait(async () => {
        const s = await state();
        return !s.busy && (s.messages.length > previous || !s.connected);
      }, 'Turn completion', 300000);
      const result = await state();
      assert.equal(result.connected, true, result.status);
      assert.equal(result.messages.at(-1)?.role, 'assistant', result.messages.at(-1)?.text);
      assert.ok(result.messages.every(m => !m.text.includes('<STG学习上下文>')));
      return result;
    };
    await input('#dsh-input', '只看已附的教学引导，示例里今天顾客的年龄是多少？只回答数字，不使用工具。');
    const reply = await send(0);
    assert.match(reply.messages.at(-1).text, /18/);
    assert.equal(await fs.readFile(answers, 'utf8'), original);
    checks.push('Read-only question used the saved guide and left the worksheet unchanged');
    await shot('reply');
    const attempt = 'price 是变量名，25 是它的值。';
    await input('#answer-0', attempt);
    await click('#assess');
    await wait(async () => (await state()).draft.includes('正式评估'), 'Assessment draft');
    assert.equal(await js("document.querySelector('#codex-access').value"), 'write');
    assert.equal((await state()).messages.length, reply.messages.length);
    const saved = await fs.readFile(answers, 'utf8');
    assert.ok(saved.includes(attempt));
    await shot('assessment-draft');
    const assessed = await send(reply.messages.length);
    await shot('feedback');
    const final = await fs.readFile(answers, 'utf8');
    assert.notEqual(final, saved, assessed.messages.at(-1).text);
    // A tutor can quote an answer as evidence. Count actual saved attempts
    // and compare the entire original record instead of matching prose.
    assert.ok(final.startsWith(saved.trimEnd()));
    assert.equal(final.match(/\*\*学生作答 · /g)?.length, 1);
    assert.equal(parseQuestions(final).current.length, 1);
    const backup = await js('window.stg.backups(' + JSON.stringify(path.relative(root,answers).replaceAll('\\','/')) + ')');
    assert.ok(backup.length >= 2);
    assert.match(final, /导师反馈|导师评估|Tutor feedback/i);
    assert.equal(parseQuestions(final).current[0].answer.value.trim(), attempt);
    assert.equal(await fs.readFile(guide, 'utf8'), guideBefore);
    assert.equal(assessed.write, false);
    checks.push('Saved answer before sending and verified feedback written to the worksheet without changing the answer or guide');
    await click('[data-answer-tab=records]');
    await wait(() => js("document.querySelector('#answer-records')?.textContent.includes('导师反馈')"), 'Refresh after feedback');
    await click('[data-answer-tab=current]');
    assert.equal(await js("document.querySelector('#answer-0')?.value"), attempt);
    const userDraft = '接着复习下一道题';
    await input('#dsh-input', userDraft);
    await js('window.stg.dshNew()');
    const branch = await state();
    assert.notEqual(branch.sessionId, start.sessionId);
    assert.equal(branch.draft, '');
    assert.equal(branch.messages.length, 0);
    await js('window.stg.dshSession(' + JSON.stringify(start.sessionId) + ')');
    const restored = await state();
    assert.equal(restored.locked, false);
    assert.equal(restored.write, false);
    assert.equal(restored.draft, userDraft);
    assert.ok(restored.messages.some(m => m.role === 'assistant' && m.text.includes('18')));
    assert.ok(restored.messages.every(m => !m.text.includes('<STG学习上下文>')));
    await click('#dsh-detach');
    await wait(() => BrowserWindow.getAllWindows().length > 1, 'Native window');
    const floating = BrowserWindow.getAllWindows().find(w => w !== win);
    await wait(() => floating.webContents.executeJavaScript("document.querySelector('#dsh-input')?.value === '接着复习下一道题'"), 'Draft in floating window');
    await shot('floating', floating);
    checks.push('New chat, resume previous chat and retain its draft in the native floating window');
    assert.deepEqual(errors, []);
    exit = 0;
  } catch (error) {
    console.error(error.stack);
    await shot('failure');
  } finally {
    const result = { passed: exit === 0, checks, errors };
    await fs.writeFile(path.join(output, 'codex-live.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result));
    try {
      await shutdown();
      await fs.rm(base, { recursive: true, force: true, maxRetries: 8 });
    } catch (error) { console.error(error.message); exit = 1; }
    app.exit(exit);
  }
}};
require('../electron/main.cjs');
