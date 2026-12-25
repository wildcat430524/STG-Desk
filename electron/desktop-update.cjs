'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { createUpdater, failure } = require('./release-update.cjs');

// The portable launcher extracts Electron into a temporary directory and waits
// for it. Only the original launcher (or the unpacked desktop entry) persists.
function desktopTarget({ packaged, platform, arch, env, exe }) {
  if (!packaged || platform !== 'win32' || arch !== 'x64') return null;
  const target = env.PORTABLE_EXECUTABLE_FILE;
  if (!target) return { mode: 'unpacked', file: exe };
  if (!path.isAbsolute(target) || !/\.exe$/i.test(target) ||
      path.relative(path.dirname(target), env.PORTABLE_EXECUTABLE_DIR || '.') !== '') return null;
  return { mode: 'portable', file: target };
}

function blockReason({ dirty, documents, tutor, opening }) {
  if (dirty) return 'dirty';
  if (documents) return 'documents';
  if (tutor || opening) return 'busy';
}

// Stage on the target volume for File.Replace. The worker is detached from
// Electron's Windows job and waits for both a clean-close marker and process exit.
async function prepareReplacement({ file, digest }, target, marker, worker = path.join(process.resourcesPath, 'DeskUpdate.exe')) {
  const stage = target.file + '.' + randomUUID() + '.tmp';
  if (!(await fs.lstat(target.file)).isFile()) throw failure('storage');
  // The portable wrapper removes the extracted resources before it exits.
  // Run the worker outside that directory so the wrapper can finish cleanup.
  if (target.mode === 'portable') {
    const copy = path.join(path.dirname(file), 'DeskUpdate.exe');
    await fs.copyFile(worker, copy);
    worker = copy;
  }
  await fs.copyFile(file, stage, fs.constants.COPYFILE_EXCL);
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith('PORTABLE_EXECUTABLE_')) delete env[key];
  const child = spawn(worker, [target.file, stage, digest, marker, String(process.pid),
    target.mode === 'portable' ? String(process.ppid) : '0'], {
    windowsHide:true, detached:true, cwd:path.dirname(target.file), env, stdio:'ignore',
  });
  let failed = false;
  child.on('error', () => { failed = true; });
  const cancel = async () => {
    await fs.rm(stage + '.ready', { force:true });
    await fs.rm(stage, { force:true });
  };
  try {
    for (let attempt = 0; attempt < 300; attempt++) {
      if (failed || child.exitCode !== null) throw failure('install');
      if (await fs.stat(stage + '.ready').then(() => true, () => false)) {
        child.unref();
        return {
          cancel,
          async commit() {
            if (failed || child.exitCode !== null) throw failure('install');
            await fs.writeFile(marker, 'pending');
            await fs.rename(stage + '.ready', stage + '.install');
          },
        };
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw failure('install');
  } catch (error) {
    await cancel();
    throw error;
  }
}

function createDeskUpdater({ app, shell, disabled, blocked, requestClose }) {
  const target = desktopTarget({ packaged: app.isPackaged, platform: process.platform, arch: process.arch,
    env: process.env, exe: process.execPath });
  const cache = path.join(app.getPath('userData'), 'updates');
  const marker = path.join(cache, 'restart-pending');
  const current = app.getVersion();
  const mode = target?.mode || 'manual';
  const updater = createUpdater({
    repo: 'STG-Desk', current, mode, cache, maxBytes: 300 * 1024 * 1024,
    filename: version => 'STG-Desk-' + version + '-Windows.exe',
    install: async release => {
      if (!target) {
        shell.showItemInFolder(release.file);
        return { phase: 'ready' };
      }
      let reason = blocked();
      if (reason) throw failure(reason);
      const replacement = await prepareReplacement(release, target, marker);
      try {
        reason = blocked();
        if (reason) throw failure(reason);
        await requestClose(replacement);
        return { phase: 'installing' };
      } catch (error) {
        await replacement.cancel();
        throw error;
      }
    },
  });
  return async ({ action, version }) => {
    if (disabled) return { current, phase: 'idle', mode: 'preview' };
    const state = updater.run({ action, version });
    if (state.phase === 'ready' && !state.error && await fs.stat(marker).then(() => true, () => false)) {
      return { ...state, error: 'restart' };
    }
    return state;
  };
}

module.exports = { createDeskUpdater, desktopTarget, blockReason, prepareReplacement };
