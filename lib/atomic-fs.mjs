import { chmodSync, mkdirSync, promises as fsp, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';

const RETRYABLE_RENAME_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);
const SLEEP_BUFFER = new Int32Array(new SharedArrayBuffer(4));

function renameBackoffMs(attempt, remaining) {
  return Math.min(remaining, 10 * (attempt + 1) + Math.random() * 15, 120);
}

function syncWaitMs(ms) {
  if (!(ms > 0)) return;
  try {
    Atomics.wait(SLEEP_BUFFER, 0, 0, ms);
  } catch {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) {
      // Fallback wait when Atomics.wait is unavailable.
    }
  }
}

export function atomicWriteFile(filePath, content, { encoding = 'utf8', mode, dirMode } = {}) {
  const dir = dirname(filePath);
  mkdirSync(dir, dirMode != null ? { recursive: true, mode: dirMode } : { recursive: true });
  const temp = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  let renamed = false;
  try {
    const isBinary = Buffer.isBuffer(content) || ArrayBuffer.isView(content);
    const writeOpts = {
      flag: 'wx',
      ...(isBinary ? {} : { encoding }),
      ...(mode != null ? { mode } : {})
    };
    writeFileSync(temp, content, writeOpts);
    if (process.platform !== 'win32' && mode != null) {
      try { chmodSync(temp, mode); } catch {}
    }
    const retryUntil = performance.now() + 1500;
    for (let attempt = 0; ; attempt++) {
      try {
        renameSync(temp, filePath);
        renamed = true;
        break;
      } catch (err) {
        const remaining = retryUntil - performance.now();
        if (process.platform !== 'win32' || !RETRYABLE_RENAME_CODES.has(err?.code) || remaining <= 0) throw err;
        // Stagger competing writers while another Windows handle holds the destination.
        syncWaitMs(renameBackoffMs(attempt, remaining));
      }
    }
    if (process.platform !== 'win32' && mode != null) {
      try { chmodSync(filePath, mode); } catch {}
    }
  } finally {
    if (!renamed) {
      try { unlinkSync(temp); } catch {}
    }
  }
}

export async function atomicRenameAsync(tempPath, targetPath, {
  platform = process.platform,
  maxWaitMs = 1500,
  shouldAbort = null,
  renameFn = fsp.rename,
  chmodFn = fsp.chmod,
  mode
} = {}) {
  if (platform !== 'win32' && mode != null) {
    if (shouldAbort?.()) return { renamed: false, aborted: true };
    try { await chmodFn(tempPath, mode); } catch {}
  }
  const retryUntil = performance.now() + maxWaitMs;
  for (let attempt = 0; ; attempt++) {
    if (shouldAbort?.()) return { renamed: false, aborted: true };
    try {
      await renameFn(tempPath, targetPath);
      return { renamed: true, aborted: false };
    } catch (err) {
      const remaining = retryUntil - performance.now();
      if (platform !== 'win32' || !RETRYABLE_RENAME_CODES.has(err?.code) || remaining <= 0) throw err;
      await new Promise(resolve => {
        const timer = setTimeout(resolve, renameBackoffMs(attempt, remaining));
        timer.unref?.();
      });
    }
  }
}

export function atomicWriteJson(filePath, data, opts = {}) {
  const { pretty = true, ...writeOpts } = opts || {};
  const serialized = (pretty === false ? JSON.stringify(data) : JSON.stringify(data, null, 2)) + '\n';
  return atomicWriteFile(filePath, serialized, { encoding: 'utf8', ...writeOpts });
}
