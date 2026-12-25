'use strict';
// The two products ship independently. Keep this small release client identical in both.
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const { createReadStream } = require('node:fs');
const path = require('node:path');
const https = require('node:https');
const { Readable } = require('node:stream');

// Respect the host's proxy configuration without changing its global dispatcher.
const agent = new https.Agent({ proxyEnv: process.env });
function fetchRelease(url, { headers, signal }) {
  return new Promise((resolve, reject) => {
    https.get(url, { agent, headers, signal }, response => {
      resolve({
        status: response.statusCode, body: Readable.toWeb(response),
        headers: { get: name => response.headers[name] ?? null },
      });
    }).on('error', reject);
  });
}

const interval = 6 * 60 * 60_000;
const retryDelay = 5 * 60_000;
const stable = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;
function newer(version, current) {
  // A local build can already include changes made after its base release.
  const base = current.split(/[+-]/)[0];
  if (!stable.test(version) || !stable.test(base)) throw failure('release');
  const old = base.split('.').map(Number);
  const next = version.split('.').map(Number);
  const i = next.findIndex((part, index) => part !== old[index]);
  return i !== -1 && next[i] > old[i];
}

function failure(reason, retryAt) {
  return Object.assign(new Error(reason), { reason, retryAt });
}

function selectRelease(data, { repo, current, filename, maxBytes }) {
  const version = typeof data?.tag_name === 'string' ? data.tag_name.replace(/^v/, '') : '';
  if (data?.draft || data?.prerelease || data?.tag_name !== 'v' + version || !stable.test(version)) throw failure('release');
  const name = filename(version);
  const url = 'https://github.com/wildcat430524/' + repo + '/releases/download/v' + version + '/' + name;
  const fields = { latest: version, notes: typeof data.body === 'string' ? data.body.slice(0, 24000) : '',
    published: Date.parse(data.published_at) || 0 };
  if (!newer(version, current)) return { fields };
  const matches = Array.isArray(data.assets) ? data.assets.filter(asset => asset?.name === name) : [];
  const asset = matches[0];
  if (matches.length !== 1 || asset.browser_download_url !== url || !Number.isSafeInteger(asset.size)
      || asset.size < 1 || asset.size > maxBytes || !/^sha256:[0-9a-f]{64}$/i.test(asset.digest)) {
    throw failure('release');
  }
  return { fields: { ...fields, total: asset.size }, url, name, digest: asset.digest.slice(7).toLowerCase() };
}

async function verified(file, release) {
  const stat = await fs.lstat(file);
  if (!stat.isFile() || stat.size !== release.fields.total) return false;
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex') === release.digest;
}

async function request(fetch, url, signal, asset = false) {
  const headers = { 'User-Agent': 'StepsToGreat-update', Accept: asset ? 'application/octet-stream' : 'application/vnd.github+json' };
  for (let hop = 0; hop < 4; hop++) {
    const response = await fetch(url, { headers, signal, redirect: 'manual', credentials: 'omit' });
    if (response.status === 200 && response.body) return response;
    await response.body?.cancel();
    if ([301, 302, 303, 307, 308].includes(response.status) && asset) {
      const next = new URL(response.headers.get('location'), url);
      if (!['https://release-assets.githubusercontent.com', 'https://objects.githubusercontent.com'].includes(next.origin)
          || next.username || next.password) throw failure('release');
      url = next.href;
      continue;
    }
    if (response.status === 429 || response.status === 403) {
      const now = Date.now();
      const delay = Number(response.headers.get('retry-after')) * 1000;
      const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000 - now;
      throw failure('limit', now + Math.min(interval, delay > 0 ? delay : reset > 0 ? reset : retryDelay));
    }
    throw failure(response.status === 404 ? 'release' : 'network');
  }
  throw failure('release');
}

function createUpdater(options) {
  const { repo, current, cache, install, fetch = fetchRelease, mode } = options;
  const base = { current, mode };
  let state = { ...base, phase: 'idle' };
  let release, pending, cancel, nextCheck = 0;
  const publish = patch => { state = { ...state, ...patch }; };

  async function check() {
    state = { ...base, phase: 'checking' };
    release = undefined;
    const response = await request(fetch, 'https://api.github.com/repos/wildcat430524/' + repo + '/releases/latest', AbortSignal.timeout(15000));
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      if ((size += chunk.length) > 1024 * 1024) throw failure('release');
      chunks.push(chunk);
    }
    let data;
    try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw failure('release'); }
    const selected = selectRelease(data, options);
    publish({ ...selected.fields, checked: Date.now() });
    nextCheck = Date.now() + interval;
    if (!selected.url) return publish({ phase: 'current' });
    release = { ...selected, file: path.join(cache, selected.digest, selected.name) };
    try {
      if (await verified(release.file, release)) return publish({ phase: 'ready' });
    } catch (error) {
      if (error.code !== 'ENOENT') throw failure('storage');
    }
    publish({ phase: 'available' });
  }

  async function download() {
    publish({ phase: 'downloading', received: 0, error: null });
    cancel = new AbortController();
    const signal = AbortSignal.any([cancel.signal, AbortSignal.timeout(20 * 60_000)]);
    const temp = release.file + '.' + randomUUID() + '.part';
    let file;
    try {
      const response = await request(fetch, release.url, signal, true);
      const length = response.headers.get('content-length');
      if (length !== null && Number(length) !== state.total) {
        await response.body.cancel();
        throw failure('integrity');
      }
      await fs.mkdir(path.dirname(temp), { recursive: true, mode: 0o700 });
      file = await fs.open(temp, 'wx', 0o600);
      let received = 0, last = 0;
      for await (const chunk of response.body) {
        signal.throwIfAborted();
        received += chunk.length;
        if (received > state.total) throw failure('integrity');
        await file.writeFile(chunk);
        if (Date.now() - last > 100) { publish({ received }); last = Date.now(); }
      }
      await file.close();
      publish({ phase: 'verifying', received });
      if (received !== state.total || !await verified(temp, release)) throw failure('integrity');
      signal.throwIfAborted();
      await fs.rename(temp, release.file);
      publish({ phase: 'ready' });
    } catch (error) {
      if (file) {
        await file.close();
        await fs.rm(temp, { force: true });
      }
      if (cancel.signal.aborted) return publish({ phase: 'available', received: 0 });
      throw error;
    } finally { cancel = null; }
  }

  async function apply() {
    publish({ phase: 'verifying', error: null });
    if (!await verified(release.file, release).catch(() => false)) throw failure('integrity');
    publish({ phase: 'installing' });
    const result = await install({ file: release.file, digest: release.digest, version: state.latest });
    publish(result);
  }

  // Long transfers outlive a closed panel. Polling status never starts work.
  function run({ action, version } = {}) {
    if (action === 'cancel' && state.phase === 'downloading') cancel?.abort();
    if (pending || state.phase === 'installed' || state.phase === 'installing' || state.retryAt > Date.now()) return state;
    let operation;
    if (action === 'check' || (action === 'auto' && Date.now() >= nextCheck && ['idle','current','available','failed'].includes(state.phase))) operation = check;
    if (release && version === state.latest) {
      if (action === 'download' && state.phase === 'available') operation = download;
      if (action === 'install' && state.phase === 'ready') operation = apply;
    }
    if (operation) {
      pending = operation().catch(error => {
        const storage = ['ENOENT','ENOSPC','EACCES','EPERM','EROFS','EISDIR','EBUSY'].includes(error.code);
        const reason = error.reason || (storage ? 'storage' : operation === apply ? 'install' : 'network');
        const phase = operation === check ? 'failed' : operation === apply && reason !== 'integrity' ? 'ready' : 'available';
        nextCheck = error.retryAt || Date.now() + retryDelay;
        publish({ phase, error: reason, retryAt: error.retryAt || 0, received: 0 });
      }).finally(() => { pending = null; });
    }
    return state;
  }
  return { run, settled: async () => { await pending; return state; } };
}

module.exports = { createUpdater, selectRelease, newer, failure };
