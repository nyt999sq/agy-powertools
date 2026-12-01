import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  closeSync,
  constants as fsConstants,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { join } from 'node:path';

export const DEFAULT_STALL_WARNING_MS = 180_000;
export const DEFAULT_KILL_GRACE_MS = 1500;
const LOCK_STALE_CORRUPT_GRACE_MS = 2000;
const SAFE_LOCK_ID_RE = /^[a-zA-Z0-9_-]{3,96}$/;

export function isProcessAlive(pid) {
  const num = Number(pid);
  if (!Number.isInteger(num) || num <= 0) return false;
  try {
    process.kill(num, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

export function buildManagedSpawnOptions(baseOptions = {}, { platform = process.platform } = {}) {
  const opts = { ...baseOptions };
  opts.shell = false;
  opts.windowsHide = true;
  if (platform === 'win32') {
    opts.detached = false;
  } else if (opts.detached === undefined) {
    opts.detached = true;
  }
  return opts;
}

function runWindowsTaskkill(pid, spawnFn) {
  try {
    const killer = spawnFn('taskkill', ['/T', '/F', '/PID', String(pid)], {
      stdio: 'ignore',
      windowsHide: true,
      shell: false
    });
    if (killer && typeof killer.on === 'function') {
      killer.on('error', () => {});
    }
    if (killer && typeof killer.unref === 'function') {
      killer.unref();
    }
    return killer;
  } catch {
    return null;
  }
}

export function terminateProcessTree(
  child,
  {
    platform = process.platform,
    graceMs = DEFAULT_KILL_GRACE_MS,
    spawnFn = spawn,
    killFn = process.kill
  } = {}
) {
  if (!child || child.exitCode !== null) {
    return { cancelEscalation() {} };
  }

  const pid = Number.isInteger(child.pid) && child.pid > 0 ? child.pid : 0;
  let escalationTimer = null;

  const sendForceKill = () => {
    escalationTimer = null;
    if (!child || child.exitCode !== null) return;
    if (platform === 'win32') {
      if (pid > 0) runWindowsTaskkill(pid, spawnFn);
      try { child.kill('SIGKILL'); } catch {}
      return;
    }
    if (pid > 0) {
      let groupSent = false;
      try {
        killFn(-pid, 'SIGKILL');
        groupSent = true;
      } catch (err) {
        if (err?.code === 'ESRCH') {
          // Process group already gone; fall through to direct child kill just in case.
        }
      }
      if (!groupSent) {
        try { child.kill('SIGKILL'); } catch {}
      }
      return;
    }
    try { child.kill('SIGKILL'); } catch {}
  };

  if (platform === 'win32') {
    try { child.kill(); } catch {}
    if (graceMs <= 0) {
      sendForceKill();
    } else {
      escalationTimer = setTimeout(sendForceKill, graceMs);
      if (typeof escalationTimer.unref === 'function') escalationTimer.unref();
    }
  } else {
    if (pid > 0) {
      let groupSent = false;
      try {
        killFn(-pid, 'SIGTERM');
        groupSent = true;
      } catch {}
      if (!groupSent) {
        try { child.kill('SIGTERM'); } catch {}
      }
    } else {
      try { child.kill('SIGTERM'); } catch {}
    }
    if (graceMs <= 0) {
      sendForceKill();
    } else {
      escalationTimer = setTimeout(sendForceKill, graceMs);
      if (typeof escalationTimer.unref === 'function') escalationTimer.unref();
    }
  }

  const cancelEscalation = () => {
    if (escalationTimer) {
      clearTimeout(escalationTimer);
      escalationTimer = null;
    }
  };

  if (typeof child.once === 'function') {
    child.once('exit', cancelEscalation);
    child.once('close', cancelEscalation);
  }

  return { cancelEscalation };
}

export function sessionLocksDir(dataDir) {
  return join(dataDir, 'external-workers', 'locks');
}

export function sessionLockPath(dataDir, sessionId) {
  const clean = typeof sessionId === 'string' ? sessionId.trim() : '';
  if (!SAFE_LOCK_ID_RE.test(clean)) return '';
  return join(sessionLocksDir(dataDir), `${clean}.lock`);
}

function readLockFile(lockPath) {
  try {
    const raw = readFileSync(lockPath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function acquireSessionLock(
  dataDir,
  sessionId,
  {
    pid = process.pid,
    runId = '',
    isPidAlive = isProcessAlive,
    now = () => Date.now()
  } = {}
) {
  const lockPath = sessionLockPath(dataDir, sessionId);
  if (!lockPath) {
    return { acquired: false, code: 'invalid-session-id', lockPath: '', holder: null };
  }
  const dir = sessionLocksDir(dataDir);
  mkdirSync(dir, { recursive: true, mode: 0o700 });

  const token = randomBytes(8).toString('hex');
  const payload = {
    pid: Number(pid) || process.pid,
    sessionId: String(sessionId).trim(),
    runId: String(runId || ''),
    token,
    acquiredAt: now()
  };

  const tryCreate = () => {
    const flags = fsConstants.O_CREAT | fsConstants.O_EXCL | fsConstants.O_WRONLY;
    const fd = openSync(lockPath, flags, 0o600);
    try {
      writeFileSync(fd, JSON.stringify(payload), 'utf8');
    } finally {
      closeSync(fd);
    }
    return {
      acquired: true,
      lockPath,
      token,
      pid: payload.pid,
      sessionId: payload.sessionId,
      acquiredAt: payload.acquiredAt
    };
  };

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return tryCreate();
    } catch (err) {
      if (err?.code !== 'EEXIST') {
        return { acquired: false, code: err?.code || 'lock-error', error: err?.message || String(err), lockPath, holder: null };
      }
      const holder = readLockFile(lockPath);
      if (holder && Number.isInteger(holder.pid) && holder.pid > 0) {
        const alive = holder.pid === process.pid ? true : Boolean(isPidAlive(holder.pid));
        if (alive) {
          return { acquired: false, code: 'session-busy', lockPath, holder };
        }
        // Dead PID holder: reclaim stale lock once and retry.
        try { unlinkSync(lockPath); } catch {}
        continue;
      }
      // Lock file exists without valid JSON yet: check age so we don't clobber an in-flight writer.
      let ageMs = 0;
      try {
        ageMs = Math.max(0, now() - statSync(lockPath).mtimeMs);
      } catch {
        // Vanished concurrently; retry create.
        continue;
      }
      if (ageMs >= LOCK_STALE_CORRUPT_GRACE_MS) {
        try { unlinkSync(lockPath); } catch {}
        continue;
      }
      return { acquired: false, code: 'session-busy', lockPath, holder: holder || { pid: 0 } };
    }
  }

  return { acquired: false, code: 'session-busy', lockPath, holder: readLockFile(lockPath) };
}

export function releaseSessionLock(handle) {
  if (!handle || !handle.acquired || !handle.lockPath) return false;
  try {
    if (!existsSync(handle.lockPath)) return false;
    const current = readLockFile(handle.lockPath);
    if (current && handle.token && current.token && current.token !== handle.token) {
      return false;
    }
    unlinkSync(handle.lockPath);
    return true;
  } catch {
    return false;
  }
}

export function computeStallState(record, { nowMs = Date.now(), stallThresholdMs = DEFAULT_STALL_WARNING_MS } = {}) {
  if (!record || record.status !== 'running') {
    return { stalled: false, silentMs: 0, stallWarning: '' };
  }
  const refTs = Number(record.lastEventAt) || Number(record.updatedAt) || Number(record.startedAt) || 0;
  if (!refTs || !Number.isFinite(refTs)) {
    return { stalled: false, silentMs: 0, stallWarning: '' };
  }
  const silentMs = Math.max(0, nowMs - refTs);
  const threshold = Number.isFinite(stallThresholdMs) && stallThresholdMs > 0
    ? stallThresholdMs
    : DEFAULT_STALL_WARNING_MS;
  if (silentMs < threshold) {
    return { stalled: false, silentMs, stallWarning: '' };
  }
  const silentSec = Math.round(silentMs / 1000);
  const phaseText = record.phase || 'running';
  const lastEv = record.lastEventMethod ? `, last event: ${record.lastEventMethod}` : '';
  const actionText = record.activeAction ? `, action: ${record.activeAction}` : '';
  return {
    stalled: true,
    silentMs,
    stallWarning: `No new events for ${silentSec}s (phase: ${phaseText}${lastEv}${actionText})`
  };
}

export function reconcileStaleLiveWorkers({
  dataDir,
  readLiveStatusSnapshot,
  writeLiveStatusSnapshot,
  readSessionRecord,
  writeSessionRecord,
  isPidAlive = isProcessAlive,
  now = () => Date.now(),
  maxRecent = 24
} = {}) {
  if (!dataDir || typeof readLiveStatusSnapshot !== 'function' || typeof writeLiveStatusSnapshot !== 'function') {
    return { reconciledCount: 0, reconciledIds: [], snapshot: { active: [], recent: [] } };
  }

  const initial = readLiveStatusSnapshot(dataDir);
  const activeList = Array.isArray(initial?.active) ? initial.active : [];
  const candidateIds = [];
  for (const entry of activeList) {
    if (!entry || !entry.sessionId) continue;
    const pid = Number(entry.pid);
    if (Number.isInteger(pid) && pid > 0 && pid !== process.pid && !isPidAlive(pid)) {
      candidateIds.push(entry.sessionId);
    }
  }
  if (candidateIds.length === 0) {
    return { reconciledCount: 0, reconciledIds: [], snapshot: initial };
  }

  // Re-read before mutating to avoid racing a worker finishing cleanly.
  const fresh = readLiveStatusSnapshot(dataDir);
  const freshActive = Array.isArray(fresh?.active) ? fresh.active : [];
  const freshRecent = Array.isArray(fresh?.recent) ? fresh.recent : [];
  const candidateSet = new Set(candidateIds);
  const remainingActive = [];
  const crashedEntries = [];
  const reconciledIds = [];
  const ts = now();

  for (const entry of freshActive) {
    if (!entry || !entry.sessionId) continue;
    const pid = Number(entry.pid);
    const stillDead = candidateSet.has(entry.sessionId)
      && Number.isInteger(pid)
      && pid > 0
      && pid !== process.pid
      && !isPidAlive(pid);
    if (!stillDead) {
      remainingActive.push(entry);
      continue;
    }

    const crashedRecord = {
      ...entry,
      status: 'failed',
      phase: 'failed',
      activeAction: '',
      code: 'worker-crashed',
      error: `Worker process (PID ${pid}) exited unexpectedly`,
      finishedAt: ts,
      updatedAt: ts,
      durationMs: Number(entry.startedAt) > 0 ? Math.max(0, ts - Number(entry.startedAt)) : (Number(entry.durationMs) || 0)
    };
    crashedEntries.push(crashedRecord);
    reconciledIds.push(entry.sessionId);

    // Reconcile persisted session record if present and still running.
    if (typeof readSessionRecord === 'function' && typeof writeSessionRecord === 'function') {
      try {
        const persisted = readSessionRecord(dataDir, entry.sessionId);
        if (persisted && persisted.status === 'running') {
          writeSessionRecord(dataDir, entry.sessionId, {
            ...persisted,
            status: 'failed',
            phase: 'failed',
            activeAction: '',
            code: 'worker-crashed',
            error: crashedRecord.error,
            finishedAt: ts,
            updatedAt: ts
          });
        }
      } catch {}
    }

    // Reclaim any stale session lock held by that dead PID.
    const lockPath = sessionLockPath(dataDir, entry.sessionId);
    if (lockPath && existsSync(lockPath)) {
      const holder = readLockFile(lockPath);
      if (!holder || !holder.pid || holder.pid === pid || !isPidAlive(holder.pid)) {
        try { unlinkSync(lockPath); } catch {}
      }
    }
  }

  if (reconciledIds.length === 0) {
    return { reconciledCount: 0, reconciledIds: [], snapshot: fresh };
  }

  const crashedIds = new Set(reconciledIds);
  const dedupedRecent = [
    ...crashedEntries,
    ...freshRecent.filter(r => r && !crashedIds.has(r.sessionId))
  ].slice(0, maxRecent);

  const nextSnapshot = {
    version: Number(fresh?.version) || 1,
    updatedAt: ts,
    active: remainingActive,
    recent: dedupedRecent
  };
  writeLiveStatusSnapshot(dataDir, nextSnapshot);
  return {
    reconciledCount: reconciledIds.length,
    reconciledIds,
    snapshot: nextSnapshot
  };
}
