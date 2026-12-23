'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { prepareLesson, parseLesson, lessonText } = require('../lib/first-lesson.cjs');
const { CodexService, transcript } = require('../lib/codex-service.cjs');
const { tutorPrompt } = require('../lib/tutor-prompt.mjs');
const { Workspace } = require('../lib/workspace.cjs');
const { relevantDocuments } = require('../lib/documents.cjs');

const text = tutorPrompt('start', { goal: '练习按类别汇总，复制公式别漏行' });
const metadata = { subject: '电子表格', title: '按类别汇总', pack: '操作',
  goal: '复制公式后仍能按类别求和', baseline: '自述复制出错，独立操作未测', transfer: '换数据行数独立核对' };
const early = [
  '计算总价时用 $ 固定数据范围。例如 A2:A3 都是书，B2:B3 是 3 和 4，结果应为 7。',
  '### 你来试试', 'A2:A4 是苹果、梨、苹果，B2:B4 是 8、2、1。汇总每种水果的金额。',
  '**交什么**', '把公式和各自的结果贴在这里。',
].join('\n\n');
const final = [
  '① 两行使用同一数据范围。  ', '② 分类引用能随行变化。', '③ 核对金额。', '',
  '<!--stg-lesson ' + JSON.stringify(metadata) + ' -->',
].join('\n');
const full = early + '\n\n' + final;
const profile = '我的学习/00-学习档案.md';
const subjectDir = '我的学习/学科';

function setup(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-lesson-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const write = (name, data) => fs.writeFileSync(path.join(cwd, name), data);
  const read = name => fs.readFileSync(path.join(cwd, name), 'utf8');
  for (const name of [subjectDir, '模板', '学科包', '协议']) fs.mkdirSync(path.join(cwd, name), { recursive: true });
  const row = name => '| **' + name + '** |  |';
  const blank = [
    '## 📋 学生信息', ...'学习开始日期 当前学科 使用的学科包 先前基础 目标 每天可投入'.split(' ').map(row),
    '## 🚦 当前交接状态', ...'当前学科 其他在学学科 当前课次 最近完成 教学文档 回答文档 当前轮次 当前进度 接手后的第一步 推进条件'.split(' ').map(row),
    '## 📊 知识点掌握情况', '| `<知识点>` | ⏳ 待作答 | | |',
    '## 📚 课次 ↔ 文档索引', '| `<Python #1>` | | | | |', '我的附注',
  ].join('\r\n');
  write('模板/学习档案模板.md', blank);
  write(profile, blank);
  write('协议/02_新课模板.md', '**单项练习**\n单课协议\n\n需求已明确');
  const packs = '编程 语言 文科 理科 考试 创作 操作 表现 沟通 探究'.split(' ');
  write('学科包/README.md', packs.map(p => '[' + p + '](./' + p + '.md)').join('\n'));
  write('学科包/操作.md', '按结果核验');
  const documents = [{ path: profile, content: blank, access: '读写' }];
  for (const name of ['我的规则.md', '我的规则.en.md']) {
    write('模板/' + name, '默认规则');
    write('我的学习/' + name, '默认规则');
    documents.push({ path: '我的学习/' + name, content: '默认规则', access: '阅读' });
  }
  const prepare = () => prepareLesson(cwd, text, documents);
  return { cwd, read, write, documents, prepare, blank };
}

function serviceFor(t) {
  const env = setup(t);
  const { cwd, documents } = env;
  const calls = [], events = [];
  const service = new CodexService({ tr: key => key, onEvent: e => events.push(structuredClone(e)) });
  Object.assign(service, { cwd, id: 'thread', messages: [], hashes: new Map(), sessions: [{ id: 'thread' }],
    models: [{ id: 'real', efforts: ['ultra'] }], effort: 'ultra' });
  service.request = async (method, params) => { calls.push({ method, params }); return { turn: { id: 'turn' } }; };
  const send = options => service.send({ cwd, model: 'real', context: { documents }, text, intent: 'start', write: true, ...options });
  const notify = (method, params) => service.onNotification(method, { threadId: 'thread', turnId: 'turn', ...params });
  const message = (content, phase = 'final_answer') => notify('item/completed',
    { item: { id: phase, type: 'agentMessage', phase, text: content } });
  const finish = (status = 'completed') => notify('turn/completed', { turn: { status, id: 'turn' } });
  return { ...env, calls, events, service, send, notify, message, finish };
}

test('streamed lesson is filed once on successful completion and reopens with one empty answer', async t => {
  const f = serviceFor(t);
  await f.send();
  const params = f.calls[0].params;
  assert.equal(params.effort, 'ultra');
  assert.match(params.input[0].text, /单课协议/);
  f.message(early, 'commentary');
  for (const delta of ['① 核对\n<!-', '-stg-lesson {', '"title":"测试"} -->']) {
    f.notify('item/agentMessage/delta', { itemId: 'final_answer', delta });
    assert.equal(f.service.messages.at(-1).text.trim(), '① 核对');
  }
  f.message(final);
  assert.equal(f.read(profile), f.blank);
  f.finish();
  assert.equal(f.service.messages.at(-1).text, 'codex.lessonSaved');
  assert.ok(f.service.messages.every(m => !m.text.includes('stg-lesson')));
  assert.equal(f.events.at(-1).failed, false);
  assert.match(f.read(profile), /当前进度\*\* \| 待作答/);
  assert.ok(f.read(profile).endsWith('我的附注'));
  assert.equal(f.prepare(), null);
  const ws = new Workspace();
  await ws.open(f.cwd);
  const { learning } = await relevantDocuments(ws);
  assert.equal(learning.round, '第一轮');
  const sheet = await ws.read(learning.answerPath);
  const [q] = sheet.questions.current;
  assert.equal(sheet.questions.current.length, 1);
  assert.equal(q.answer.value, '');
  assert.ok(q.prompt.includes('汇总每种水果'));
  const round = f.read(path.join(path.dirname(learning.answerPath), '第1轮_教学引导.md'));
  assert.ok(round.includes(q.prompt) && round.includes('总价'));
  assert.ok(!sheet.content.includes('总价'));
  await ws.submit(learning.answerPath, { [q.id]: '这是我的公式' }, sheet.version);
  assert.match(f.read(learning.answerPath), /这是我的公式/);
  const messages = transcript([{ id: 't', items: [{ id: 'a', type: 'agentMessage', text: final }] }]);
  assert.equal(messages[0].text, lessonText(final));
  assert.match(f.read(learning.answerPath), /这是我的公式/);
});

test('single reply and multiline submissions keep the task and all three criteria intact', t => {
  const f = setup(t);
  const lesson = parseLesson(full.replaceAll('\n', '\r\n'));
  assert.equal(lesson.checks.length, 3);
  assert.ok(f.prepare().finish(undefined, full));
  assert.ok(f.read(subjectDir + '/电子表格/00-课程路线.md').includes(metadata.transfer));
  const answer = f.read(subjectDir + '/电子表格/01-按类别汇总/01_学生回答.md');
  assert.ok(answer.includes(lesson.task));
  assert.ok(answer.includes('## 最终复评结果') && answer.includes('## 正确答案与解析'));
  assert.ok(!answer.includes('已掌握'));
});

test('ordinary discussion, read-only mode and edited start requests never trigger publication', async t => {
  const f = serviceFor(t);
  for (const options of [{ write: false }, { intent: 'assess' }, { intent: null }, { text: text + ' 先别保存' }]) {
    await f.send(options);
    assert.ok(!f.calls.at(-1).params.input[0].text.includes('单课协议'));
    f.message(full);
    f.finish();
    assert.equal(f.read(profile), f.blank);
  }
  await f.send({});
  f.message('这门课想在哪些场合用？');
  f.finish();
  assert.equal(f.events.at(-1).failed, false);
  assert.equal(f.read(profile), f.blank);
  assert.equal(f.prepare().finish(null,'普通回答'),false);
  const intro = early + '\n\n先看看你的起点。';
  assert.equal(f.prepare().finish(early, intro), false);
  assert.equal(f.read(profile), f.blank);
});

test('a cancellation, interruption or model failure leaves the directory empty', async t => {
  for (const status of ['interrupted','failed','completed']) {
    const f = serviceFor(t);
    await f.send();
    f.message(full);
    if (status === 'completed') await f.service.cancel({ cwd: f.cwd });
    f.finish(status);
    assert.equal(f.read(profile), f.blank);
    assert.deepEqual(fs.readdirSync(path.join(f.cwd, subjectDir)), []);
  }
});

test('reject invalid paths, incomplete rubrics, injected answer markers and incomplete fences before any write', t => {
  const f = setup(t);
  const plan = f.prepare();
  for (const raw of [
    ...['../其他', 'A:B', 'NUL', 'lpt1', 'a/b', 'a\\b'].map(name => full.replace('电子表格', name)),
    full.replace('"操作"', '"不存在"'), full.replace('②', '①'), full.replace('③ 核对金额。', ''),
    full.replace('A2:A4', '**我的回答**'), full.replace('A2:A4', '```js\nA2:A4'),
    full.replace('**交什么**',''), full.replace('把公式和各自的结果贴在这里。',''),
    full.replace('### 你来试试', '### 试试'), full.replace('<!--stg-lesson ', '<!--stg-lesson {'),
  ]) assert.throws(() => plan.finish(undefined, raw), undefined, raw.slice(-50));
  assert.deepEqual(fs.readdirSync(path.join(f.cwd, subjectDir)), []);
  assert.equal(f.read(profile), f.blank);
});

test('pre-existing files, modified rules and a concurrent profile edit take priority', async t => {
  const f = serviceFor(t);
  await f.send();
  f.message(full);
  f.write(profile, f.blank + '\n并行笔记');
  f.finish();
  assert.equal(f.events.at(-1).failed, true);
  assert.equal(f.service.messages.at(-1).role, 'error');
  assert.ok(f.read(profile).endsWith('并行笔记'));
  assert.equal(f.prepare(), null);
  f.write(profile, f.blank);
  const plan = f.prepare();
  f.write('我的学习/我的规则.md', '请先看我的材料');
  assert.throws(() => plan.finish(null, full), /学习目录已变化/);
  assert.equal(f.prepare(), null);
  f.write('我的学习/我的规则.md', '默认规则');
  f.write(subjectDir + '/笔记.md', '保留这行');
  assert.equal(f.prepare(), null);
  assert.throws(() => plan.finish(null, full));
  assert.equal(f.read(subjectDir + '/笔记.md'), '保留这行');
});

test('a failed final rename restores the empty subject tree and leaves the profile untouched', t => {
  const f = setup(t);
  const rename = fs.renameSync;
  t.mock.method(fs, 'renameSync', (from, to) => {
    if (to === path.join(f.cwd, profile)) throw Error('profile locked');
    return rename(from, to);
  });
  assert.throws(() => f.prepare().finish(null, full), /profile locked/);
  assert.equal(f.read(profile), f.blank);
  assert.deepEqual(fs.readdirSync(path.join(f.cwd, subjectDir)), []);
  assert.ok(!fs.readdirSync(path.join(f.cwd,'我的学习')).some(name => name.startsWith('.stg-')));
});

test('recompute derived values only during formal assessment, including when files are cached', () => {
  const { buildDesktopContext } = require('../lib/tutor-context.cjs');
  const docs = [{ role: 'submitted-answer', path: '作答.md', content: '已提交' }];
  const start = buildDesktopContext(docs, new Map(), text);
  assert.doesNotMatch(start.block, /命中行/);
  const prompt = tutorPrompt('assess', { answer: '作答.md' });
  const review = buildDesktopContext(docs, start.nextHashes, '帮我看看\n\n' + prompt);
  assert.match(review.block, /区间起止两端/);
  assert.match(review.block, /命中行/);
  assert.doesNotMatch(buildDesktopContext(docs, start.nextHashes, '给个提示').block, /命中行/);
});

test('linked target directories are never used for a new lesson', t => {
  const f = setup(t);
  const external = path.join(f.cwd,'other');
  fs.mkdirSync(external);
  const target = path.join(f.cwd, subjectDir);
  const plan = f.prepare();
  fs.rmdirSync(target);
  fs.symlinkSync(external, target, 'junction');
  assert.equal(f.prepare(), null);
  assert.throws(() => plan.finish(null, full));
  assert.deepEqual(fs.readdirSync(external), []);
});
