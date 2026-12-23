'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { CodexService, transcript } = require('../lib/codex-service.cjs');

const cwd = path.resolve('测试 学习目录');
const other = path.resolve('other');
const context = { documents: [{ path: '教学引导.md', role: 'teaching-guide', access: '阅读', content: 'price = 25' }] };
const response = id => ({
  cwd, approvalPolicy: 'never', sandbox: { type: 'readOnly', networkAccess: false },
  model: 'm', reasoningEffort: 'max', thread: { cwd, id, turns: [] },
});

function fixture(t, overrides = {}) {
  const calls = [], events = [];
  let options, created = 0, turn = 0;
  const handlers = {
    'account/read': () => ({ account: { type: 'chatgpt' } }),
    'model/list': ({ cursor }) => cursor
      ? { data: [{ model: 'lite', supportedReasoningEfforts: [{ reasoningEffort: 'low' }] }] }
      : { data: [{ model: 'hidden', hidden: true }, { model: 'm', displayName: 'GPT', isDefault: true,
          supportedReasoningEfforts: [{ reasoningEffort: 'high' }, { reasoningEffort: 'max' }] }], nextCursor: 'more' },
    'thread/list': () => ({ data: [{ id: 'external', cwd: other }, { id: 'old', cwd, preview: 'lesson' }] }),
    'thread/read': ({ threadId }) => ({ thread: { cwd, id: threadId } }),
    'thread/resume': ({ threadId }) => response(threadId),
    'thread/turns/list': () => ({ data: [{ id: 't0', items: [
      { type: 'userMessage', id: 'u', content: [{ type: 'text', text: 'why?\n\n<STG学习上下文>\nprivate\n</STG学习上下文>' }] },
      { type: 'reasoning', id: 'r', text: 'secret' },
      { type: 'commandExecution', id: 'c', aggregatedOutput: 'tools' },
      { type: 'agentMessage', id: 'a', text: 'because' },
    ] }] }),
    'thread/start': () => response('new' + ++created),
    'thread/unsubscribe': () => ({ status: 'unsubscribed' }),
    'turn/start': () => ({ turn: { id: 't' + ++turn } }),
    'turn/interrupt': () => ({}),
    ...overrides,
  };
  const service = new CodexService({
    tr: key => key,
    onEvent: event => events.push(structuredClone(event)),
    createClient: params => {
      options = params;
      return {
        start: async () => {}, close: () => {},
        request: async (method, args) => {
          calls.push({ method, args });
          assert.ok(handlers[method], 'Unexpected method ' + method);
          return handlers[method](args);
        },
      };
    },
  });
  t.after(() => service.dispose());
  const notify = (method, detail) => options.onNotification(method, { threadId: service.id, ...detail });
  const finish = (id = 't1', status = 'completed') => notify('turn/completed', { turn: { id, status } });
  const connect = async sessionId => {
    assert.equal((await service.getStatus()).available, true);
    return service.getModels({ cwd, sessionId });
  };
  return { service, calls, events, notify, finish, connect, handlers };
}

test('Codex resolves account models, filters threads by exact folder and resumes only a selected thread', async t => {
  const { service, connect, events, calls } = fixture(t);
  const selected = await connect();
  assert.equal(selected.sessionId, 'new1');
  assert.equal(selected.effort, 'max');
  assert.deepEqual(selected.models.map(m => m.id), ['m', 'lite']);
  assert.deepEqual(selected.sessions.map(s => s.id), ['new1', 'old']);
  assert.equal(calls.find(c => c.method === 'thread/start').args.sandbox, 'read-only');
  assert.match(calls.find(c => c.method === 'thread/start').args.developerInstructions, /one primary outcome/);
  assert.equal(calls.find(c => c.method === 'thread/list').args.cwd, cwd);
  assert.equal(service.selectModel({ cwd, model: 'lite' }).effort, 'low');
  assert.throws(() => service.selectModel({ cwd, model: 'hidden' }), /modelUnavailable/);
  await assert.rejects(service.selectSession({ cwd, sessionId: 'external' }), /Changed/);
  await service.selectSession({ cwd, sessionId: 'old' });
  assert.match(calls.find(c => c.method === 'thread/resume').args.developerInstructions, /missing evidence as unverified/);
  assert.deepEqual(events.at(-1).messages.map(m => m.text), ['why?', 'because']);
  await service.selectSession({ cwd, sessionId: 'new1' });
  assert.equal(calls.at(-1).method, 'thread/unsubscribe');
  assert.equal(calls.filter(c => c.method === 'thread/start').length, 1);
  assert.deepEqual(events.at(-1).messages, []);
});

test('Codex rejects a thread that changed folder and fails closed if effective sandbox is broader', async t => {
  const f = fixture(t, { 'thread/read': () => ({ thread: { cwd: other, id: 'old' } }) });
  await assert.rejects(f.connect('old'), /Changed/);
  assert.equal(f.calls.some(c => c.method === 'thread/resume'), false);
  const g = fixture(t, { 'thread/start': () => ({ ...response('wide'), sandbox: { type: 'dangerFullAccess' } }) });
  await assert.rejects(g.connect(), /sandbox/);
});

test('Codex streams one reply, handles early deltas, ignores unrelated turns and only permits writes for one explicit send', async t => {
  const f = fixture(t);
  const { service, handlers, connect, notify, finish, calls, events } = f;
  await connect();
  handlers['turn/start'] = () => {
    notify('item/agentMessage/delta', { turnId: 't1', itemId: 'a', delta: '第一' });
    return { turn: { id: 't1' } };
  };
  const send = write => service.send({ cwd, text: '我的问题', model: 'm', effort: 'high', context, write });
  await send(true);
  const first = calls.at(-1).args;
  assert.equal(first.approvalPolicy, 'never');
  assert.equal(first.sandboxPolicy.type, 'workspaceWrite');
  assert.deepEqual(first.sandboxPolicy.writableRoots, []);
  assert.equal(first.sandboxPolicy.networkAccess, false);
  assert.equal(first.effort, 'high');
  assert.match(first.input[0].text, /price = 25/);
  assert.equal(events.at(-1).messages.at(-1).text, '第一');
  notify('item/agentMessage/delta', { threadId: 'external', turnId: 't1', itemId: 'a', delta: '错' });
  notify('item/agentMessage/delta', { turnId: 'old', itemId: 'a', delta: '错' });
  notify('item/reasoning/textDelta', { turnId: 't1', itemId: 'a', delta: '错' });
  notify('item/agentMessage/delta', { turnId: 't1', itemId: 'a', delta: '段' });
  assert.equal(events.at(-1).messages.at(-1).text, '第一段');
  notify('item/completed', { turnId: 't1', item: { id: 'a', type: 'agentMessage', text: '完整回复' } });
  await assert.rejects(service.newSession({ cwd }), /sessionBusy/);
  finish();
  assert.deepEqual(events.at(-1).messages.map(m => m.text), ['我的问题', '完整回复']);
  assert.equal(events.at(-1).busy, false);
  handlers['turn/start'] = () => ({ turn: { id: 't2' } });
  await send();
  const next = calls.at(-1).args;
  assert.equal(next.sandboxPolicy.type, 'readOnly');
  assert.doesNotMatch(next.input[0].text, /price = 25/);
  await service.cancel({ cwd });
  assert.deepEqual(calls.at(-1), { method: 'turn/interrupt', args: { threadId: 'new1', turnId: 't2' } });
  finish('t2', 'interrupted');
  assert.equal(events.at(-1).status, 'dsh.status.stopped');
  await service.newSession({ cwd });
  assert.equal(calls.at(-2).method, 'thread/unsubscribe');
  assert.equal(calls.at(-1).method, 'thread/start');
});

test('A thread already open in Codex allows history and a new session but forbids a second writer', async t => {
  const f = fixture(t, { 'thread/resume': () => { throw new Error('thread old already has an active writer'); } });
  await f.connect('old');
  assert.equal(f.events.at(-1).locked, true);
  assert.equal(f.events.at(-1).messages.at(-1).text, 'because');
  await assert.rejects(f.service.send({ cwd, model: 'm', text: 'test' }), /locked/);
  assert.equal(f.calls.some(c => c.method === 'turn/start'), false);
  await f.service.newSession({ cwd });
  assert.equal(f.events.at(-1).locked, false);
});

test('After a restart, pending drafts can start a new thread without resuming a missing native ID', async t => {
  const { service, events, calls } = fixture(t);
  await service.getStatus();
  const connected = await service.getModels({ cwd, sessionId: 'old', drafts: [{ id: 'no-rollout', title: 'unsent' }] });
  assert.equal(connected.sessions.at(-1).localDraft, true);
  const created = await service.selectSession({ cwd, sessionId: 'no-rollout' });
  assert.equal(events.at(-1).replaces, 'no-rollout');
  assert.equal(created.sessionId, 'new1');
  assert.ok(!created.sessions.some(s => s.id === 'no-rollout'));
  assert.ok(!calls.some(c => c.args.threadId === 'no-rollout'));
});

test('Auth is delegated to Codex and untrusted sign-in URLs never reach the OS', async t => {
  const f = fixture(t, {
    'account/read': () => ({ account: null, requiresOpenaiAuth: true }),
    'account/login/start': () => ({ authUrl: 'https://auth.openai.com.invalid/oauth', loginId: 'l' }),
  });
  assert.equal((await f.service.getStatus()).action, 'login');
  await assert.rejects(f.service.login(() => assert.fail('unsafe URL')), /loginFailed/);
  f.handlers['account/login/start'] = () => ({ authUrl: 'https://auth.openai.com/oauth', loginId: 'l' });
  let opened;
  await f.service.login(url => { opened = url; });
  assert.equal(opened, 'https://auth.openai.com/oauth');
  f.notify('account/login/completed', { success: true, loginId: 'l' });
  assert.equal(f.events.at(-1).success, true);
  assert.equal(transcript([{ id: 't', items: [], status: 'failed', error: { message: 'Bearer secret' } }])[0].text, '[redacted]');
});
