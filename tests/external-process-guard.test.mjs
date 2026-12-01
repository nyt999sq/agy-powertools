import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { spawn } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  acquireSessionLock,
  buildManagedSpawnOptions,
  computeStallState,
  isProcessAlive,
  reconcileStaleLiveWorkers,
  releaseSessionLock,
  sessionLockPath,
  terminateProcessTree
} from '../lib/external-process-guard.mjs';
import { runCodexAppServer, runCodexExec } from '../lib/codex-bridge.mjs';
import { executeWorkspaceTool } from '../lib/external-agent.mjs';

function makeTempDir(prefix = 'agy-proc-guard-') {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  return {
    dir,
    clean: () => rmSync(dir, { recursive: true, force: true })
  };
}

async function waitForCondition(predicate, timeoutMs = 3000, intervalMs = 25) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise(r => setTimeout(r, intervalMs));
  }
  return Boolean(predicate());
}

test('buildManagedSpawnOptions and terminateProcessTree clean up parent and grandchild processes without orphan leaks', async () => {
  const tmp = makeTempDir('agy-tree-kill-');
  try {
    const pidFile = join(tmp.dir, 'grandchild.pid');
    const parentScript = join(tmp.dir, 'parent.mjs');
    writeFileSync(parentScript, `
      import { spawn } from 'node:child_process';
      import { writeFileSync } from 'node:fs';
      const gc = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
        stdio: 'ignore',
        shell: false
      });
      writeFileSync(${JSON.stringify(pidFile)}, String(gc.pid), 'utf8');
      setInterval(() => {}, 1000);
    `, 'utf8');

    const opts = buildManagedSpawnOptions({ cwd: tmp.dir, stdio: 'ignore' });
    assert.equal(opts.shell, false);
    assert.equal(opts.windowsHide, true);
    if (process.platform !== 'win32') assert.equal(opts.detached, true);

    const parent = spawn(process.execPath, [parentScript], opts);
    const ready = await waitForCondition(() => existsSync(pidFile) && Number(readFileSync(pidFile, 'utf8').trim()) > 0, 3000);
    assert.equal(ready, true, 'grandchild PID file should appear');
    const grandchildPid = Number(readFileSync(pidFile, 'utf8').trim());
    assert.equal(isProcessAlive(parent.pid), true);
    assert.equal(isProcessAlive(grandchildPid), true);

    terminateProcessTree(parent, { graceMs: 150 });
    const bothDead = await waitForCondition(
      () => !isProcessAlive(parent.pid) && !isProcessAlive(grandchildPid),
      3000
    );
    assert.equal(bothDead, true, 'both parent and grandchild processes must be terminated');
  } finally {
    tmp.clean();
  }
});

test('terminateProcessTree on win32 invokes taskkill /T /F /PID without shell: true', async () => {
  const calls = [];
  const fakeChild = new EventEmitter();
  fakeChild.pid = 43210;
  fakeChild.exitCode = null;
  fakeChild.kill = () => {};

  terminateProcessTree(fakeChild, {
    platform: 'win32',
    graceMs: 0,
    spawnFn: (cmd, args, opts) => {
      calls.push({ cmd, args, opts });
      return new EventEmitter();
    }
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].cmd, 'taskkill');
  assert.deepEqual(calls[0].args, ['/T', '/F', '/PID', '43210']);
  assert.equal(calls[0].opts.shell, false);
  assert.equal(calls[0].opts.windowsHide, true);
});

test('Direct-API run_command tool timeout terminates grandchild processes via process tree guard', async () => {
  const tmp = makeTempDir('agy-direct-tree-');
  try {
    const pidFile = join(tmp.dir, 'direct-gc.pid');
    const script = join(tmp.dir, 'spawn-gc.mjs');
    writeFileSync(script, `
      import { spawn } from 'node:child_process';
      import { writeFileSync } from 'node:fs';
      const gc = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
        stdio: 'ignore',
        shell: false
      });
      writeFileSync(${JSON.stringify(pidFile)}, String(gc.pid), 'utf8');
      setInterval(() => {}, 1000);
    `, 'utf8');

    const res = await executeWorkspaceTool({
      name: 'run_command',
      args: {
        command: `"${process.execPath}" "${script}"`,
        timeoutMs: 1000
      },
      workspaceRoot: tmp.dir,
      permission: 'workspace-exec'
    });
    assert.equal(res.ok, false);
    assert.equal(res.timedOut, true);
    const gcReady = await waitForCondition(() => existsSync(pidFile), 500);
    assert.equal(gcReady, true, 'script should have spawned grandchild before timeout');
    const gcPid = Number(readFileSync(pidFile, 'utf8').trim());
    assert.ok(gcPid > 0);
    const dead = await waitForCondition(() => !isProcessAlive(gcPid), 2500);
    assert.equal(dead, true, 'Direct-API run_command grandchild must not leak after timeout');
  } finally {
    tmp.clean();
  }
});

test('acquireSessionLock enforces atomic O_EXCL contention, reclaims dead PID locks, and guards releaseSessionLock', () => {
  const tmp = makeTempDir('agy-session-lock-');
  try {
    const sid = 'codex_lock_test_01';
    const first = acquireSessionLock(tmp.dir, sid, { pid: process.pid, runId: 'run_1' });
    assert.equal(first.acquired, true);
    assert.equal(existsSync(first.lockPath), true);

    // Concurrent acquisition while live PID holds lock fails with session-busy
    const second = acquireSessionLock(tmp.dir, sid, { pid: process.pid, runId: 'run_2' });
    assert.equal(second.acquired, false);
    assert.equal(second.code, 'session-busy');
    assert.equal(second.holder.pid, process.pid);

    // Release succeeds and removes file
    assert.equal(releaseSessionLock(first), true);
    assert.equal(existsSync(first.lockPath), false);

    // Dead PID lock is automatically reclaimed
    const staleLockPath = sessionLockPath(tmp.dir, sid);
    mkdirSync(join(tmp.dir, 'external-workers', 'locks'), { recursive: true });
    writeFileSync(staleLockPath, JSON.stringify({ pid: 999999, sessionId: sid, token: 'dead', acquiredAt: 1 }), 'utf8');
    const reclaimed = acquireSessionLock(tmp.dir, sid, {
      pid: process.pid,
      runId: 'run_3',
      isPidAlive: () => false
    });
    assert.equal(reclaimed.acquired, true);

    // Wrong token cannot release active lock
    assert.equal(releaseSessionLock({ acquired: true, lockPath: staleLockPath, token: 'wrong-token' }), false);
    assert.equal(existsSync(staleLockPath), true);
    assert.equal(releaseSessionLock(reclaimed), true);
  } finally {
    tmp.clean();
  }
});

test('reconcileStaleLiveWorkers moves dead-PID zombie active workers to recent failed and preserves live workers', () => {
  const tmp = makeTempDir('agy-reconcile-');
  try {
    let liveSnap = {
      version: 1,
      updatedAt: 1000,
      active: [
        { sessionId: 'codex_dead_1', pid: 888881, status: 'running', phase: 'thinking', startedAt: 500 },
        { sessionId: 'codex_live_2', pid: process.pid, status: 'running', phase: 'tool', startedAt: 900 }
      ],
      recent: []
    };
    const sessions = new Map([
      ['codex_dead_1', { sessionId: 'codex_dead_1', status: 'running', phase: 'thinking' }]
    ]);

    const deadLock = sessionLockPath(tmp.dir, 'codex_dead_1');
    mkdirSync(join(tmp.dir, 'external-workers', 'locks'), { recursive: true });
    writeFileSync(deadLock, JSON.stringify({ pid: 888881, sessionId: 'codex_dead_1', token: 'old' }), 'utf8');

    const res = reconcileStaleLiveWorkers({
      dataDir: tmp.dir,
      readLiveStatusSnapshot: () => structuredClone(liveSnap),
      writeLiveStatusSnapshot: (_d, next) => { liveSnap = next; },
      readSessionRecord: (_d, id) => sessions.get(id) || null,
      writeSessionRecord: (_d, id, rec) => { sessions.set(id, rec); },
      isPidAlive: pid => pid === process.pid,
      now: () => 5000
    });

    assert.equal(res.reconciledCount, 1);
    assert.deepEqual(res.reconciledIds, ['codex_dead_1']);
    assert.deepEqual(liveSnap.active.map(r => r.sessionId), ['codex_live_2']);
    assert.equal(liveSnap.recent.length, 1);
    assert.equal(liveSnap.recent[0].sessionId, 'codex_dead_1');
    assert.equal(liveSnap.recent[0].status, 'failed');
    assert.equal(liveSnap.recent[0].code, 'worker-crashed');
    assert.equal(sessions.get('codex_dead_1').status, 'failed');
    assert.equal(existsSync(deadLock), false, 'stale lock for dead PID must be reclaimed');
  } finally {
    tmp.clean();
  }
});

test('computeStallState and runCodexAppServer soft stall diagnostic warn without killing and clear on recovery', async () => {
  const s0 = computeStallState({ status: 'running', phase: 'thinking', lastEventAt: 1000, lastEventMethod: 'turn/started' }, { nowMs: 100_000, stallThresholdMs: 180_000 });
  assert.equal(s0.stalled, false);
  const s1 = computeStallState({ status: 'running', phase: 'tool', lastEventAt: 1000, lastEventMethod: 'item/started', activeAction: 'npm test' }, { nowMs: 200_000, stallThresholdMs: 180_000 });
  assert.equal(s1.stalled, true);
  assert.match(s1.stallWarning, /npm test/);

  const tmp = makeTempDir('agy-soft-stall-');
  try {
    const ws = join(tmp.dir, 'ws');
    mkdirSync(ws, { recursive: true });
    const mockScript = join(tmp.dir, 'mock-slow-app-server.mjs');
    const fakeBin = join(tmp.dir, 'codex');
    writeFileSync(mockScript, `
      import { createInterface } from 'node:readline';
      const send = obj => process.stdout.write(JSON.stringify(obj) + '\\n');
      const rl = createInterface({ input: process.stdin });
      rl.on('line', raw => {
        const msg = JSON.parse(raw);
        if (msg.method === 'initialize') {
          send({ jsonrpc: '2.0', id: msg.id, result: { serverInfo: { name: 'mock', version: '0.172.0' } } });
        } else if (msg.method === 'thread/start') {
          send({ jsonrpc: '2.0', id: msg.id, result: { thread: { id: 'thr_slow_1' }, cwd: msg.params.cwd, approvalPolicy: 'never', sandbox: { type: 'readOnly' }, model: 'gpt-6.2-sol' } });
        } else if (msg.method === 'turn/start') {
          send({ jsonrpc: '2.0', id: msg.id, result: { turn: { id: 'turn_slow_1' } } });
          send({ jsonrpc: '2.0', method: 'turn/started', params: { threadId: 'thr_slow_1', turnId: 'turn_slow_1' } });
          // Pause 220ms so stallWarningMs=90 fires, then recover and finish cleanly well before idleTimeoutMs=2000
          setTimeout(() => {
            send({ jsonrpc: '2.0', method: 'item/completed', params: { threadId: 'thr_slow_1', turnId: 'turn_slow_1', item: { id: 'm1', type: 'agentMessage', phase: 'final_answer', text: 'Recovered after pause' } } });
            send({ jsonrpc: '2.0', method: 'turn/completed', params: { threadId: 'thr_slow_1', turnId: 'turn_slow_1', turn: { id: 'turn_slow_1', status: 'completed' } } });
          }, 220);
        } else if (msg.method === 'thread/unsubscribe') {
          send({ jsonrpc: '2.0', id: msg.id, result: { ok: true } });
        }
      });
    `, 'utf8');

    const updates = [];
    const res = await runCodexAppServer({
      binPath: fakeBin,
      prompt: 'Slow thinking',
      cwd: ws,
      stallWarningMs: 90,
      idleTimeoutMs: 2500,
      streamThrottleMs: 0,
      spawnFn: (_c, args, opts) => spawn(process.execPath, [mockScript, ...args], opts),
      onStepUpdate: snap => updates.push({ eventType: snap.eventType, stalled: snap.stalled, stallWarning: snap.stallWarning })
    });

    assert.equal(res.ok, true);
    assert.equal(res.text, 'Recovered after pause');
    const stallIdx = updates.findIndex(u => u.stalled === true);
    assert.ok(stallIdx >= 0, 'soft stall warning must fire during silence without killing worker');
    assert.ok(updates.slice(stallIdx + 1).some(u => u.stalled === false), 'stalled flag must clear on recovery');
  } finally {
    tmp.clean();
  }
});

test('runCodexExec rollout file heartbeat keeps silent exec alive past idleTimeoutMs while rollout grows', async () => {
  const tmp = makeTempDir('agy-exec-heartbeat-');
  try {
    const codexHome = join(tmp.dir, '.codex');
    const dayDir = join(codexHome, 'sessions', '2026', '12', '01');
    mkdirSync(dayDir, { recursive: true });
    const threadId = 'thr_heartbeat_001';
    const rolloutFile = join(dayDir, `rollout-2026-12-01T12-00-00-${threadId}.jsonl`);
    writeFileSync(rolloutFile, '', 'utf8');

    const result = await runCodexExec({
      binPath: join(tmp.dir, 'codex'),
      prompt: 'Think silently while writing rollout',
      cwd: tmp.dir,
      home: tmp.dir,
      codexHome,
      timeoutMs: 5000,
      idleTimeoutMs: 280,
      spawnFn: () => {
        const child = new EventEmitter();
        child.stdout = new PassThrough();
        child.stderr = new PassThrough();
        child.stdin = new PassThrough();
        child.exitCode = null;
        child.killed = false;
        const timers = [];
        const clearAll = () => { for (const t of timers) clearTimeout(t); timers.length = 0; };
        child.kill = () => { clearAll(); child.killed = true; child.exitCode = 1; child.emit('close', 1); };
        child.stdin.end = (_d, _e, cb) => {
          if (typeof cb === 'function') cb(null);
          child.stdout.write(JSON.stringify({ type: 'thread.started', thread_id: threadId }) + '\n');
          // No stdout events for 420ms (> idleTimeoutMs 280ms), only rollout file growth every 100ms
          timers.push(setTimeout(() => { if (!child.killed && existsSync(rolloutFile)) appendFileSync(rolloutFile, '{"type":"event_msg","payload":{"type":"heartbeat"}}\n'); }, 100));
          timers.push(setTimeout(() => { if (!child.killed && existsSync(rolloutFile)) appendFileSync(rolloutFile, '{"type":"event_msg","payload":{"type":"heartbeat"}}\n'); }, 200));
          timers.push(setTimeout(() => { if (!child.killed && existsSync(rolloutFile)) appendFileSync(rolloutFile, '{"type":"event_msg","payload":{"type":"heartbeat"}}\n'); }, 300));
          timers.push(setTimeout(() => {
            clearAll();
            child.stdout.write(JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'Kept alive by rollout heartbeat' } }) + '\n');
            child.stdout.end(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 50, output_tokens: 10 } }) + '\n');
            child.exitCode = 0;
            child.emit('close', 0);
          }, 420));
        };
        return child;
      }
    });

    assert.equal(result.ok, true);
    assert.equal(result.text, 'Kept alive by rollout heartbeat');
  } finally {
    tmp.clean();
  }
});
