'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const { findCodex, CodexClient, cleanError } = require('../lib/codex-client.cjs');

const tr = (key, values) => key + (values?.method || '');

function transport(t) {
  const writes = [], notices = [], closed = [];
  const child = Object.assign(new EventEmitter(), {
    stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(),
    exitCode: null, kill() { this.killed = true; },
  });
  const send = value => child.stdout.write(JSON.stringify(value) + '\r\n');
  child.stdin.on('data', buffer => {
    const message = JSON.parse(buffer);
    writes.push(message);
    if (message.method === 'initialize') send({ id: message.id, result: {} });
  });
  const client = new CodexClient({
    tr, onNotification: (...args) => notices.push(args), onClose: e => closed.push(e),
    resolve: async () => process.execPath,
    launch(file, args, options) {
      assert.equal(file, process.execPath);
      assert.deepEqual(args, ['app-server', '--listen', 'stdio://']);
      assert.equal(options.shell, false);
      assert.equal(options.windowsHide, true);
      assert.equal(options.env.ELECTRON_RUN_AS_NODE, undefined);
      assert.equal(options.env.CODEX_THREAD_ID, undefined);
      return child;
    },
  });
  t.after(() => { child.exitCode = 0; client.close(); });
  return { client, child, send, writes, notices, closed };
}

test('Codex discovery honors an explicit absolute executable and never searches a lesson-relative directory', async () => {
  assert.equal(await findCodex({ STG_CODEX_BIN: process.execPath }), process.execPath);
  assert.equal(await findCodex({ STG_CODEX_BIN: 'codex.exe' }), null);
  assert.equal(await findCodex({ STG_CODEX_BIN: process.execPath + '.missing' }), null);
});

test('Codex RPC initializes once, demultiplexes responses, decodes chunked UTF-8 and denies escalation', async t => {
  const { client, send, child, writes, notices } = transport(t);
  await client.start();
  assert.equal(writes[0].params.clientInfo.name, 'stg_desk');
  assert.equal(writes[1].method, 'initialized');
  const first = client.request('model/list', {}), second = client.request('account/read', {});
  send({ id: writes[3].id, result: 'account' });
  const line = Buffer.from('{"method":"item/agentMessage/delta","params":{"delta":"变量"}}\n');
  child.stdout.write(line.subarray(0, line.indexOf('变') + 1));
  child.stdout.write(line.subarray(line.indexOf('变') + 1));
  send({ id: writes[2].id, result: 'models' });
  assert.deepEqual(await Promise.all([first, second]), ['models', 'account']);
  assert.deepEqual(notices, [['item/agentMessage/delta', { delta: '变量' }]]);
  send({ id: 2, method: 'item/commandExecution/requestApproval', params: {} });
  assert.deepEqual(writes.at(-1), { id: 2, result: { decision: 'decline' } });
  send({ id: '4', method: 'item/permissions/requestApproval' });
  assert.deepEqual(writes.at(-1).result.permissions, {});
  send({ id: 5, method: 'unsupported/request' });
  assert.equal(writes.at(-1).error.code, -32601);
});

test('Codex rejects pending calls on timeout or invalid protocol without exposing tokens', async t => {
  assert.doesNotMatch(cleanError('Bearer secret sk-private ?token=abc'), /secret|private|abc/);
  const { client, closed } = transport(t);
  await client.start();
  const results = await Promise.allSettled([client.request('turn/start', {}, 12), client.request('thread/read', {})]);
  assert.ok(results.every(r => r.status === 'rejected' && /timeoutturn\/start/.test(r.reason.message)));
  assert.equal(closed.length, 1);
  client.close();
  assert.equal(closed.length, 1);
  const other = transport(t);
  await other.client.start();
  const failed = other.client.request('account/read', {});
  other.child.stdout.write('not JSON\n');
  await assert.rejects(failed, /protocol/);
});
