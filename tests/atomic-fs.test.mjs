import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { atomicRenameAsync, atomicWriteFile, atomicWriteJson } from '../lib/atomic-fs.mjs';
import { createSettingsStore } from '../lib/settings.mjs';
import { createAiProvidersStore } from '../lib/ai-providers-store.mjs';
import { createUpdateCheckStore } from '../lib/updates.mjs';
import { createQuotaTracker } from '../lib/quota.mjs';

test('atomicRenameAsync retries transient Windows errors and fails fast on other errors', async t => {
  const keepAlive = setInterval(() => {}, 1000);
  t.after(() => clearInterval(keepAlive));
  const transientCodes = ['EPERM', 'EBUSY', 'EACCES'];
  const renameFn = t.mock.fn(async (temp, target) => {
    assert.equal(temp, 'temp');
    assert.equal(target, 'target');
    const code = transientCodes.shift();
    if (code) throw Object.assign(new Error(code), { code });
  });
  const chmodFn = t.mock.fn();
  assert.deepEqual(
    await atomicRenameAsync('temp', 'target', { platform: 'win32', renameFn, chmodFn, mode: 0o600 }),
    { renamed: true, aborted: false }
  );
  assert.equal(renameFn.mock.callCount(), 4);
  assert.equal(chmodFn.mock.callCount(), 0);

  for (const [platform, code, maxWaitMs] of [
    ['linux', 'EBUSY', 1500],
    ['win32', 'EXDEV', 1500],
    ['win32', 'EPERM', 0]
  ]) {
    const error = Object.assign(new Error(code), { code });
    const failRename = t.mock.fn(async () => { throw error; });
    await assert.rejects(atomicRenameAsync('temp', 'target', {
      platform, maxWaitMs, renameFn: failRename
    }), err => err === error);
    assert.equal(failRename.mock.callCount(), 1);
  }
});

test('atomicRenameAsync checks cancellation before chmod, after chmod, and between retries', async t => {
  const keepAlive = setInterval(() => {}, 1000);
  t.after(() => clearInterval(keepAlive));
  const aborted = { renamed: false, aborted: true };
  let stale = true;
  const shouldAbort = () => stale;
  const chmodFn = t.mock.fn(async () => { stale = true; });
  const renameFn = t.mock.fn(async () => {
    stale = true;
    throw Object.assign(new Error('File is busy'), { code: 'EBUSY' });
  });
  const options = { shouldAbort, renameFn, chmodFn, mode: 0o600 };

  assert.deepEqual(await atomicRenameAsync('temp', 'target', { ...options, platform: 'linux' }), aborted);
  assert.equal(chmodFn.mock.callCount(), 0);
  stale = false;
  assert.deepEqual(await atomicRenameAsync('temp', 'target', { ...options, platform: 'linux' }), aborted);
  assert.deepEqual(chmodFn.mock.calls[0].arguments, ['temp', 0o600]);
  assert.equal(renameFn.mock.callCount(), 0);
  stale = false;
  assert.deepEqual(await atomicRenameAsync('temp', 'target', { ...options, platform: 'win32' }), aborted);
  assert.equal(renameFn.mock.callCount(), 1);
});

test('atomicWriteJson handles concurrent overlapping writes across workers with valid JSON and zero leftover tmp files', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-atomic-fs-conc-'));
  const target = join(dir, 'nested', 'state.json');
  const modUrl = pathToFileURL(join(process.cwd(), 'lib', 'atomic-fs.mjs')).href;
  try {
    // Interleaved concurrent child processes writing the exact same target file simultaneously
    const workerCode = `
      import { atomicWriteJson } from ${JSON.stringify(modUrl)};
      const [target, workerId] = process.argv.slice(1);
      for (let i = 0; i < 15; i++) {
        atomicWriteJson(target, { worker: Number(workerId), iter: i, payload: 'x'.repeat(256) });
      }
    `;
    const workers = Array.from({ length: 4 }, (_, idx) => new Promise((resolve, reject) => {
      const child = spawn(process.execPath, ['--input-type=module', '-e', workerCode, target, String(idx)], {
        windowsHide: true,
        stdio: ['ignore', 'ignore', 'pipe']
      });
      let stderr = '';
      child.stderr.on('data', chunk => { stderr += chunk; });
      child.once('error', reject);
      child.once('exit', code => {
        if (code === 0) resolve();
        else reject(new Error(`worker ${idx} exited ${code}: ${stderr}`));
      });
    }));

    // Also run in-process overlapping writes and reads while child workers execute
    for (let i = 0; i < 20; i++) {
      atomicWriteJson(target, { worker: 99, iter: i, payload: 'main'.repeat(64) });
      const parsed = JSON.parse(readFileSync(target, 'utf8'));
      assert.equal(typeof parsed.worker, 'number');
      assert.equal(typeof parsed.iter, 'number');
    }

    await Promise.all(workers);

    const finalParsed = JSON.parse(readFileSync(target, 'utf8'));
    assert.equal(typeof finalParsed.worker, 'number');
    assert.equal(typeof finalParsed.iter, 'number');

    const entries = readdirSync(join(dir, 'nested'));
    assert.deepEqual(entries, ['state.json'], `Expected zero leftover .tmp files, found: ${entries.join(', ')}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('atomicWriteFile cleans up orphan tmp file when rename fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-atomic-fs-fail-'));
  try {
    // Creating a directory at target path forces renameSync(tempFile, targetDir) to fail on every OS
    const targetDir = join(dir, 'occupied-dir');
    mkdirSync(targetDir, { recursive: true });

    assert.throws(() => {
      atomicWriteFile(targetDir, 'should-not-stick');
    });

    const entries = readdirSync(dir);
    assert.deepEqual(entries, ['occupied-dir'], `Orphan temp files must be cleaned up on failure, found: ${entries.join(', ')}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('atomicWriteFile enforces mode 0o600, supports Buffer and compact JSON, and leaves migrated stores tmp-free', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-atomic-fs-mode-'));
  try {
    const secretFile = join(dir, 'secure', 'secret.bin');
    const buf = Buffer.from('top-secret-bytes', 'utf8');
    atomicWriteFile(secretFile, buf, { mode: 0o600, dirMode: 0o700 });
    assert.deepEqual(readFileSync(secretFile), buf);
    if (process.platform !== 'win32') {
      assert.equal(statSync(secretFile).mode & 0o777, 0o600);
    }

    const compactJson = join(dir, 'compact.json');
    atomicWriteJson(compactJson, { a: 1, b: 'two' }, { pretty: false, mode: 0o600 });
    assert.equal(readFileSync(compactJson, 'utf8'), '{"a":1,"b":"two"}\n');

    // Smoke-check migrated stores leave zero .tmp files
    const storeDir = join(dir, 'plugin_data');
    const settings = createSettingsStore(storeDir);
    settings.set({ compact: false });
    const providers = createAiProvidersStore(storeDir);
    const saved = providers.upsert({
      name: 'Local Test',
      protocol: 'openai',
      baseUrl: 'http://127.0.0.1:11434/v1',
      apiKey: '',
      models: ['llama3']
    });
    assert.equal(saved.ok, true);
    const updates = createUpdateCheckStore(storeDir);
    updates.dismiss('2.99.0', '2.17.0');
    const quota = createQuotaTracker(storeDir);
    quota.recordAccount('user@example.com', 1000);
    quota.observe([], [], [], 1000, 'user@example.com');

    const leftovers = readdirSync(storeDir).filter(name => name.endsWith('.tmp'));
    assert.deepEqual(leftovers, [], `Migrated stores must leave zero .tmp files, found: ${leftovers.join(', ')}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
