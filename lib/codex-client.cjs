'use strict';

const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');

async function executable(file) {
  try {
    return (await fs.stat(file)).isFile();
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'EACCES'].includes(error.code)) return false;
    throw error;
  }
}

// Resolve the native binary before starting it. Never let a lesson folder
// supply a program through the shell, the process cwd or a relative PATH entry.
async function findCodex(env = process.env) {
  if (env.STG_CODEX_BIN) {
    const file = env.STG_CODEX_BIN.trim().replace(/^"|"$/g, '');
    return path.isAbsolute(file) && await executable(file) ? file : null;
  }
  const windows = process.platform === 'win32';
  const dirs = (env.PATH || env.Path || '').split(path.delimiter)
    .map(d => d.trim().replace(/^"|"$/g, '')).filter(d => path.isAbsolute(d));
  if (windows && env.APPDATA) dirs.push(path.join(env.APPDATA, 'npm'));
  for (const dir of new Set(dirs)) {
    const file = path.join(dir, windows ? 'codex.exe' : 'codex');
    if (await executable(file)) return file;
    // npm installs a .cmd shim. Use its native optional dependency directly.
    if (windows && await executable(path.join(dir, 'codex.cmd'))) {
      const pkg = path.join(dir, 'node_modules', '@openai', 'codex');
      const triplet = (process.arch === 'arm64' ? 'aarch64' : 'x86_64') + '-pc-windows-msvc';
      const native = 'codex-win32-' + process.arch;
      for (const base of [pkg, path.join(pkg, 'node_modules', '@openai', native), path.join(pkg, '..', native)]) {
        const bin = path.join(base, 'vendor', triplet, 'codex', 'codex.exe');
        if (await executable(bin)) return bin;
      }
    }
  }
  if (windows) {
    // Desktop updates move codex.exe between versioned directories. Explorer
    // may still be running with the old PATH when a shortcut launches Desk.
    for (const local of new Set([env.LOCALAPPDATA, path.join(os.homedir(), 'AppData', 'Local')])) {
      if (!local || !path.isAbsolute(local)) continue;
      const bin = path.join(local, 'OpenAI', 'Codex', 'bin');
      let entries;
      try { entries = await fs.readdir(bin, { withFileTypes: true }); }
      catch (error) { if (['ENOENT', 'EACCES'].includes(error.code)) continue; throw error; }
      const candidates = [];
      for (const dir of entries.filter(d => d.isDirectory())) {
        const file = path.join(bin, dir.name, 'codex.exe');
        if (await executable(file)) candidates.push({ file, time: (await fs.stat(file)).mtimeMs });
      }
      if (candidates.length) return candidates.sort((a, b) => b.time - a.time)[0].file;
    }
  }
  return null;
}

function cleanError(value) {
  return String(value?.message || value || 'Codex')
    .replace(/(Bearer\s+|sk-)[^\s"']+/gi, '[redacted]')
    .replace(/([?&](?:code|token|state|key)=)[^\s&]+/gi, '$1[redacted]').slice(0, 1000);
}

function approvalReply(method) {
  // There is no privileged approval UI. A request must always receive a
  // response, including when a newer app-server asks for an unknown capability.
  switch (method) {
    case 'item/fileChange/requestApproval':
    case 'item/commandExecution/requestApproval': return { decision: 'decline' };
    case 'item/permissions/requestApproval': return { permissions: {}, scope: 'turn' };
    case 'applyPatchApproval':
    case 'execCommandApproval': return { decision: 'denied' };
    case 'mcpServer/elicitation/request': return { action: 'decline', content: null, _meta: null };
    case 'item/tool/requestUserInput': return { answers: {} };
    default: return undefined;
  }
}

class CodexClient {
  constructor({ onNotification, onClose, tr, launch = spawn, resolve = findCodex }) {
    this.notify = onNotification;
    this.onClose = onClose;
    this.tr = tr;
    this.launch = launch;
    this.resolve = resolve;
    this.pending = new Map();
    this.sequence = 0;
  }

  async start() {
    const file = await this.resolve();
    if (!file) throw Object.assign(new Error(this.tr('codex.missing')), { code: 'CODEX_MISSING' });
    if (this.closed) throw new Error(this.tr('codex.closed'));
    const env = { ...process.env };
    for (const key of ['ELECTRON_RUN_AS_NODE', 'CODEX_THREAD_ID', 'CODEX_SESSION_ID', 'CODEX_TOOL_CALL_ID']) delete env[key];
    const child = this.child = this.launch(file, ['app-server', '--listen', 'stdio://'], {
      cwd: os.homedir(), env, windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'],
    });
    // stderr can include local configuration and account details.
    child.stderr.resume();
    const fail = error => this.close(error);
    child.once('error', fail);
    child.stdin.on('error', fail);
    child.stdout.on('error', fail);
    child.once('close', () => this.close());
    this.lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
    this.lines.on('error', fail);
    this.lines.on('line', line => {
      if (!line.trim() || this.closed) return;
      let message;
      try { message = JSON.parse(line); }
      catch { this.close(new Error(this.tr('codex.protocol'))); return; }
      if (message?.method) {
        if (message.id == null) this.notify(message.method, message.params || {});
        else {
          const result = approvalReply(message.method);
          this.write(result === undefined
            ? { id: message.id, error: { code: -32601, message: 'Unsupported request' } }
            : { id: message.id, result });
        }
        return;
      }
      const call = this.pending.get(message?.id);
      if (!call) return;
      this.pending.delete(message.id);
      clearTimeout(call.timer);
      if (message.error) call.reject(Object.assign(new Error(cleanError(message.error)), { code: message.error.code }));
      else call.resolve(message.result);
    });
    await this.request('initialize', {
      clientInfo: { name: 'stg_desk', title: 'STG Desk', version: require('../package.json').version },
      capabilities: { experimentalApi: false },
    });
    this.write({ method: 'initialized' });
  }

  write(value) {
    if (!this.closed) this.child.stdin.write(JSON.stringify(value) + '\n');
  }

  request(method, params, timeout = 30000) {
    if (this.closed || !this.child) return Promise.reject(new Error(this.tr('codex.closed')));
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        // A late turn/start reply must never be mistaken for a new request.
        this.close(new Error(this.tr('codex.timeout', { method })));
      }, timeout);
      this.pending.set(id, { resolve, reject, timer });
      this.write({ id, method, params });
    });
  }

  close(error) {
    if (this.closed) return;
    this.closed = true;
    const reason = error || new Error(this.tr('codex.closed'));
    for (const { timer, reject } of this.pending.values()) {
      clearTimeout(timer);
      reject(reason);
    }
    this.pending.clear();
    this.lines?.close();
    const child = this.child;
    if (child && child.exitCode == null) {
      child.stdin.end();
      // Allow the server to flush session history on EOF before forcing exit.
      setTimeout(() => { if (child.exitCode == null && !child.killed) child.kill(); }, 2000).unref();
    }
    this.onClose(reason);
  }
}

module.exports = { CodexClient, findCodex, cleanError };
