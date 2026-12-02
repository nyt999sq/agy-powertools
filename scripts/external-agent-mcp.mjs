import { randomBytes } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createExternalAgentService,
  DEFAULT_WORKER_TIMEOUT_MS,
  MAX_WORKER_TIMEOUT_MS,
  normalizeConversationId,
  resolveParentConversationId
} from '../lib/external-agent.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = join(__dirname, '..');

export const DEFAULT_WAIT_MS = 120_000;
export const MIN_WAIT_MS = 50;
export const MAX_WAIT_MS = 150_000;
export const MAX_FINISHED_BACKGROUND_JOBS = 64;

const STILL_RUNNING_MESSAGE = 'Worker is still running in the background. Call external_worker_run({ sessionId, waitOnly: true }) to continue waiting without restarting.';
const LIST_WORKERS_WAIT_HINT = 'Active workers continue running in the background across MCP calls. Call external_worker_run({ sessionId, waitOnly: true }) to continue waiting for any active worker without restarting it.';

function readPluginVersion() {
  try {
    const pkg = JSON.parse(readFileSync(join(PLUGIN_ROOT, 'package.json'), 'utf8'));
    if (typeof pkg?.version === 'string' && pkg.version.trim()) return pkg.version.trim();
  } catch {}
  return '2.18.0';
}

function resolveDataDir() {
  const fromEnv = (process.env.PLUGIN_DATA || process.env.AGY_POWERTOOLS_DATA_DIR || '').trim();
  if (fromEnv) return fromEnv;
  return join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-powertools');
}

function normalizeWaitMs(raw, asyncRequested) {
  const num = typeof raw === 'string' && raw.trim() ? Number(raw) : raw;
  if (Number.isFinite(num) && num > 0) {
    return Math.min(MAX_WAIT_MS, Math.max(MIN_WAIT_MS, Math.floor(num)));
  }
  return num === 0 || asyncRequested ? 0 : DEFAULT_WAIT_MS;
}

function normalizeWorkerTimeoutMs(raw) {
  if (raw === undefined || raw === null || raw === '') return DEFAULT_WORKER_TIMEOUT_MS;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return DEFAULT_WORKER_TIMEOUT_MS;
  return Math.min(MAX_WORKER_TIMEOUT_MS, Math.max(50, Math.floor(num)));
}

function fallbackAllocateSessionId(target = '') {
  const prefix = typeof target === 'string' && target.trim().startsWith('codex::') ? 'codex' : 'ext';
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}

export const SERVER_INFO = {
  name: 'agy-powertools_external',
  version: readPluginVersion()
};

export const TOOLS = [
  {
    name: 'external_list_workers',
    description: 'Inspect whether Powertools external subagents (子智能体 (Powertools)) are enabled in Settings, view the user configured default target and permission ceiling, inspect local OpenAI Codex binary and dynamic model catalog, list Direct-API providers, and check active/recent subagent sessions. Active workers include stillRunning: true and can be awaited with external_worker_run({ sessionId, waitOnly: true }).',
    inputSchema: {
      type: 'object',
      properties: {
        forceCodexCatalog: {
          type: 'boolean',
          description: 'Optional flag to bypass the 60s cache and force-refresh local OpenAI Codex binary detection and model discovery.'
        },
        conversationId: {
          type: 'string',
          description: 'Optional Antigravity conversation ID to filter activeWorkers and recentWorkers to a single session.'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'external_ask',
    description: 'Send a fast single-turn question, code explanation, or second-opinion request to the user configured Direct-API model or Native OpenAI Codex target (子智能体 (Powertools)). Returns a disabled notice when external subagents are turned off in Settings.',
    inputSchema: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          description: 'Optional target reference in <providerId>::<model>, codex::default, or codex::<exact_slug> format. Defaults to the user configured externalWorkerTarget.'
        },
        prompt: {
          type: 'string',
          description: 'Question or prompt to send.'
        },
        systemPrompt: {
          type: 'string',
          description: 'Optional system instruction.'
        },
        reasoningEffort: {
          type: 'string',
          description: 'Optional thinking/reasoning effort override for Native Codex or Custom Provider targets (e.g. none, low, medium, high, xhigh; Codex models also honor their declared supportedReasoningEfforts).'
        },
        timeoutMs: {
          type: 'integer',
          description: 'Optional request timeout in milliseconds.'
        }
      },
      required: ['prompt'],
      additionalProperties: false
    }
  },
  {
    name: 'external_worker_run',
    description: 'Delegate a local-codebase task to a Direct-API or Native OpenAI Codex external subagent (子智能体 (Powertools)). Always pass the absolute project cwd on launch or follow-up. For parallel workers, launch each with waitMs: 0 (or async: true) so workers start even when Antigravity dispatches MCP calls serially. After launching them all, pass each returned sessionId with waitOnly: true to await its result, or add waitMs: 0 for a status check. Ordinary calls default to a 120s wait (max 150s). Background workers have a 30-minute default execution timeout (max 60 min). Codex checks stdout, stderr, and rollout-file activity with a 15-minute inactivity watchdog by default. Use idleTimeoutMs to override it. Pass sessionId with a new prompt after completion to continue the session with full history. Permissions respect the user configured ceiling.',
    inputSchema: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          description: 'Optional target reference in <providerId>::<model>, codex::default, or codex::<exact_slug> format. Defaults to the user configured externalWorkerTarget.'
        },
        prompt: {
          type: 'string',
          description: 'Clear task prompt or follow-up instructions for the external subagent. Required unless waitOnly is true with an existing sessionId.'
        },
        sessionId: {
          type: 'string',
          description: 'Optional sessionId returned by a previous external_worker_run call. Pass with waitOnly: true to continue waiting for a running background worker, or with prompt after completion to continue that session with full conversation history.'
        },
        role: {
          type: 'string',
          description: 'Short role title displayed in the Powertools subagent header and overview.'
        },
        cwd: {
          type: 'string',
          description: 'Always pass the absolute project workspace directory for launches and follow-ups. Omit for waitOnly status and result checks.'
        },
        permission: {
          type: 'string',
          enum: ['read-only', 'workspace-write', 'workspace-exec'],
          description: 'Requested permission tier (cannot exceed user settings ceiling).'
        },
        reasoningEffort: {
          type: 'string',
          description: 'Optional thinking/reasoning effort override for Native Codex or Custom Provider targets (e.g. none, low, medium, high, xhigh; Codex models also honor their declared supportedReasoningEfforts).'
        },
        maxSteps: {
          type: 'integer',
          description: 'Maximum multi-turn tool steps for Direct-API targets (default 12, max 32).'
        },
        timeoutMs: {
          type: 'integer',
          description: 'Optional total background worker execution timeout in milliseconds (default 1800000 = 30 min, clamped up to 3600000 = 60 min). Decoupled from per-call waitMs.'
        },
        idleTimeoutMs: {
          type: 'integer',
          minimum: 1,
          description: 'Optional Codex inactivity timeout in milliseconds (default 900000 = 15 min). Positive overrides are clamped to 30000 ms and the total timeout.'
        },
        waitMs: {
          type: 'integer',
          description: 'Per-call wait in milliseconds (default 120000, positive values clamped to 50..150000). Set 0 to launch or check status immediately, yielding { status: "running", stillRunning: true, sessionId } if the worker is active.'
        },
        async: {
          type: 'boolean',
          description: 'When true, use waitMs: 0 unless a positive waitMs is explicitly supplied.'
        },
        waitOnly: {
          type: 'boolean',
          description: 'When true with sessionId, attach to an already-running background worker (or retrieve its completed result) without starting a new turn or requiring prompt.'
        },
        parentConversationId: {
          type: 'string',
          description: 'Optional owning Antigravity conversation ID for session-scoped display; auto-detected when omitted.'
        }
      },
      additionalProperties: false
    }
  }
];

function sleepWithAbort(ms, signal) {
  return new Promise(resolvePromise => {
    if (signal?.aborted) {
      resolvePromise('cancelled');
      return;
    }
    let settled = false;
    let timer = null;
    const finish = reason => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (signal && onAbort) signal.removeEventListener('abort', onAbort);
      resolvePromise(reason);
    };
    const onAbort = () => finish('cancelled');
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    timer = setTimeout(() => finish('elapsed'), ms);
  });
}

function buildStillRunningPayload(sessionId, worker = null, job = null) {
  const nowTs = Date.now();
  const startedAt = Number(worker?.startedAt) || Number(job?.startedAt) || nowTs;
  const elapsedMs = Math.max(0, nowTs - startedAt);
  const durationMs = Math.max(Number(worker?.durationMs) || 0, elapsedMs);
  const target = worker?.target || job?.target || '';
  const backend = worker?.backend
    || (String(target).startsWith('codex::') || String(sessionId).startsWith('codex_') ? 'codex' : 'api');

  const parentConversationId = normalizeConversationId(worker?.parentConversationId || job?.parentConversationId || '');

  return {
    ok: true,
    status: 'running',
    stillRunning: true,
    sessionId,
    ...(worker?.runId ? { runId: worker.runId } : {}),
    ...(parentConversationId ? { parentConversationId } : {}),
    role: worker?.role || job?.role || 'External Worker',
    backend,
    ...(target ? { target } : {}),
    ...(worker?.providerName ? { providerName: worker.providerName } : {}),
    model: worker?.model || '',
    phase: worker?.phase || 'running',
    step: Number(worker?.step) || 0,
    ...(Number.isFinite(worker?.maxSteps) && worker.maxSteps > 0 ? { maxSteps: worker.maxSteps } : {}),
    durationMs,
    ...(worker?.contextWindow ? { contextWindow: worker.contextWindow } : {}),
    ...(worker?.usage ? { usage: worker.usage } : {}),
    ...(worker?.speedTps !== undefined && worker?.speedTps !== null ? { speedTps: worker.speedTps } : {}),
    touchedFiles: Array.isArray(worker?.touchedFiles) ? worker.touchedFiles : [],
    ...(Number.isFinite(worker?.totalAdded) ? { totalAdded: worker.totalAdded } : {}),
    ...(Number.isFinite(worker?.totalRemoved) ? { totalRemoved: worker.totalRemoved } : {}),
    ...(worker?.codexThreadId ? { codexThreadId: worker.codexThreadId } : {}),
    ...(worker?.reasoningEffort ? { reasoningEffort: worker.reasoningEffort } : {}),
    resumeCommand: worker?.resumeCommand || '',
    message: STILL_RUNNING_MESSAGE
  };
}

function normalizeDiskSessionResult(sessionId, session = null, worker = null) {
  const turns = Array.isArray(session?.turns) ? session.turns : [];
  const lastTurn = turns.length > 0 ? turns[turns.length - 1] : null;
  const status = session?.status || worker?.status || 'completed';
  const ok = status === 'completed';
  const backend = session?.backend
    || worker?.backend
    || (String(session?.target || worker?.target || '').startsWith('codex::') || String(sessionId).startsWith('codex_') ? 'codex' : 'api');
  const finalText = (typeof lastTurn?.finalText === 'string' && lastTurn.finalText)
    ? lastTurn.finalText
    : (typeof worker?.summary === 'string' ? worker.summary : '');
  const errorMsg = (typeof session?.error === 'string' && session.error)
    || (typeof lastTurn?.error === 'string' && lastTurn.error)
    || (typeof worker?.error === 'string' && worker.error)
    || (!ok ? `Worker ended with status: ${status}` : '');
  const code = !ok
    ? (status === 'aborted'
      ? 'ABORT_ERR'
      : (status === 'timeout'
        ? 'TIMEOUT'
        : (status === 'stale' ? 'worker-stale' : 'worker-failed')))
    : undefined;
  const touchedFiles = Array.isArray(session?.touchedFiles)
    ? session.touchedFiles
    : (Array.isArray(worker?.touchedFiles) ? worker.touchedFiles : []);
  const totalAdded = Number.isFinite(session?.totalAdded)
    ? session.totalAdded
    : (Number.isFinite(worker?.totalAdded) ? worker.totalAdded : 0);
  const totalRemoved = Number.isFinite(session?.totalRemoved)
    ? session.totalRemoved
    : (Number.isFinite(worker?.totalRemoved) ? worker.totalRemoved : 0);
  const usage = session?.usage || worker?.usage || {
    inputTokens: 0,
    outputTokens: 0,
    cachedInputTokens: 0,
    totalTokens: 0
  };
  const contextWindow = session?.contextWindow || worker?.contextWindow || null;
  const speedTps = session?.speedTps ?? worker?.speedTps ?? null;
  const steps = Number(session?.step ?? lastTurn?.steps?.length ?? worker?.step ?? 0) || 0;
  const durationMs = Number(lastTurn?.durationMs ?? session?.durationMs ?? worker?.durationMs ?? 0) || 0;

  const parentConversationId = normalizeConversationId(session?.parentConversationId || worker?.parentConversationId || '');

  const diskEffort = session?.reasoningEffort || worker?.reasoningEffort || '';
  return {
    ok,
    backend,
    sessionId: session?.sessionId || worker?.sessionId || sessionId,
    ...(parentConversationId ? { parentConversationId } : {}),
    ...(backend === 'codex' ? {
      codexSource: session?.codexSource || worker?.codexSource || '',
      codexThreadId: session?.codexThreadId || worker?.codexThreadId || '',
      reasoningEffort: diskEffort,
      resumeCommand: session?.resumeCommand || worker?.resumeCommand || ''
    } : (diskEffort ? { reasoningEffort: diskEffort } : {})),
    target: session?.target || worker?.target || '',
    providerName: session?.providerName || worker?.providerName || '',
    model: session?.model || worker?.model || '',
    permission: session?.permission || worker?.permission || 'read-only',
    role: session?.role || worker?.role || 'External Worker',
    cwd: session?.cwd || worker?.cwd || '',
    text: finalText,
    finalText,
    touchedFiles,
    totalAdded,
    totalRemoved,
    usage,
    ...(contextWindow ? { contextWindow } : {}),
    speedTps,
    steps,
    durationMs,
    status,
    ...(!ok ? { code, error: errorMsg } : {})
  };
}

async function raceJobWithWait(job, { waitMs, signal, onProgress }) {
  if (job.done) {
    return { settled: true, result: job.result };
  }

  if (typeof onProgress === 'function') {
    job.progressListeners.add(onProgress);
  }

  let timer = null;
  let onAbort = null;
  try {
    return await new Promise(resolvePromise => {
      let finished = false;
      const done = val => {
        if (finished) return;
        finished = true;
        resolvePromise(val);
      };

      if (signal?.aborted) {
        done({ settled: false, reason: 'cancelled' });
        return;
      }

      job.promise.then(
        res => done({ settled: true, result: res }),
        err => done({
          settled: true,
          result: {
            ok: false,
            sessionId: job.sessionId,
            status: 'failed',
            code: err?.code || 'worker-exception',
            error: err?.message || String(err)
          }
        })
      );

      onAbort = () => done({ settled: false, reason: 'cancelled' });
      if (signal) signal.addEventListener('abort', onAbort, { once: true });

      timer = setTimeout(() => done({ settled: false, reason: 'wait-elapsed' }), waitMs);
    });
  } finally {
    if (timer) clearTimeout(timer);
    if (signal && onAbort) signal.removeEventListener('abort', onAbort);
    if (typeof onProgress === 'function') {
      job.progressListeners.delete(onProgress);
    }
  }
}

export function createExternalAgentMcpServer({
  service: injectedService,
  dataDir = resolveDataDir(),
  writeMessage: writeMessageFn,
  maxFinishedJobs = MAX_FINISHED_BACKGROUND_JOBS
} = {}) {
  const service = injectedService || createExternalAgentService({ dataDir });
  const backgroundJobs = new Map();
  const inFlightRequests = new Map();

  const writeMessage = typeof writeMessageFn === 'function'
    ? writeMessageFn
    : (msg => {
        try {
          process.stdout.write(JSON.stringify(msg) + '\n');
        } catch {}
      });

  function sendResult(id, result) {
    writeMessage({ jsonrpc: '2.0', id, result });
  }

  function sendError(id, code, message, data) {
    const err = { code, message };
    if (data !== undefined) err.data = data;
    writeMessage({ jsonrpc: '2.0', id, error: err });
  }

  function sendProgressNotification(progressToken, progress, total, message) {
    if (progressToken === undefined || progressToken === null) return;
    const params = {
      progressToken,
      progress,
      ...(Number.isFinite(total) && total > 0 ? { total } : {}),
      ...(message ? { message: String(message).slice(0, 240) } : {})
    };
    writeMessage({
      jsonrpc: '2.0',
      method: 'notifications/progress',
      params
    });
  }

  function pruneBackgroundJobs() {
    const cap = Math.max(1, Number(maxFinishedJobs) || MAX_FINISHED_BACKGROUND_JOBS);
    let finishedCount = 0;
    for (const job of backgroundJobs.values()) {
      if (job.done) finishedCount += 1;
    }
    if (finishedCount <= cap) return;
    for (const [sid, job] of backgroundJobs.entries()) {
      if (finishedCount <= cap) break;
      if (!job.done) continue;
      backgroundJobs.delete(sid);
      finishedCount -= 1;
    }
  }

  function readLiveWorker(sessionId) {
    if (typeof service.getWorkerStatus !== 'function') return null;
    try {
      const res = service.getWorkerStatus({ sessionId });
      return res?.found ? res.worker : null;
    } catch {
      return null;
    }
  }

  function readDiskDetail(sessionId) {
    if (typeof service.getSessionDetail !== 'function') return null;
    try {
      const res = service.getSessionDetail({ sessionId });
      return res?.ok ? res.session : null;
    } catch {
      return null;
    }
  }

  async function waitOnBackgroundJob(job, { waitMs, signal, onProgress }) {
    if (waitMs === 0) {
      // Let an already-settled worker record its result without waiting on a timer.
      await Promise.resolve();
    } else {
      const outcome = await raceJobWithWait(job, { waitMs, signal, onProgress });
      if (outcome.settled) {
        pruneBackgroundJobs();
        return outcome.result;
      }
    }
    if (job.done) {
      pruneBackgroundJobs();
      return job.result;
    }
    job.yielded = true;
    const liveWorker = readLiveWorker(job.sessionId);
    return buildStillRunningPayload(job.sessionId, liveWorker, job);
  }

  async function waitOnExternalDiskWorker(sessionId, initialWorker, { waitMs, signal, onProgress }) {
    const deadline = Date.now() + waitMs;
    const pollIntervalMs = Math.min(250, Math.max(20, Math.floor(waitMs / 4)));
    let latestWorker = initialWorker;
    let lastEmitKey = `${latestWorker?.updatedAt || 0}:${latestWorker?.phase || ''}:${latestWorker?.step || 0}`;

    while (Date.now() < deadline && !signal?.aborted) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      const reason = await sleepWithAbort(Math.min(pollIntervalMs, remaining), signal);
      if (reason === 'cancelled') break;

      const statusRes = typeof service.getWorkerStatus === 'function'
        ? service.getWorkerStatus({ sessionId })
        : null;
      if (!statusRes?.found) {
        const diskDetail = readDiskDetail(sessionId);
        if (diskDetail && diskDetail.status !== 'running') {
          return normalizeDiskSessionResult(sessionId, diskDetail, null);
        }
        break;
      }

      latestWorker = statusRes.worker;
      if (latestWorker?.status !== 'running') {
        const diskDetail = readDiskDetail(sessionId);
        return normalizeDiskSessionResult(sessionId, diskDetail, latestWorker);
      }

      const emitKey = `${latestWorker.updatedAt || 0}:${latestWorker.phase || ''}:${latestWorker.step || 0}`;
      if (emitKey !== lastEmitKey) {
        lastEmitKey = emitKey;
        if (typeof onProgress === 'function') {
          onProgress({
            phase: latestWorker.phase || 'running',
            step: latestWorker.step,
            maxSteps: latestWorker.maxSteps,
            detail: latestWorker.phase || 'running'
          });
        }
      }
    }

    const finalStatus = typeof service.getWorkerStatus === 'function'
      ? service.getWorkerStatus({ sessionId })
      : null;
    if (finalStatus?.found && finalStatus.worker?.status !== 'running') {
      const diskDetail = readDiskDetail(sessionId);
      return normalizeDiskSessionResult(sessionId, diskDetail, finalStatus.worker);
    }

    return buildStillRunningPayload(sessionId, finalStatus?.found ? finalStatus.worker : latestWorker, null);
  }

  async function handleExternalWorkerRun(args, { signal, onProgress, meta = null }) {
    const waitOnly = args.waitOnly === true;
    const waitMs = normalizeWaitMs(args.waitMs, args.async === true);
    const cleanSessionId = typeof args.sessionId === 'string' ? args.sessionId.trim() : '';

    if (waitOnly) {
      if (!cleanSessionId) {
        return {
          ok: false,
          code: 'session-id-required',
          error: 'sessionId is required when waitOnly is true'
        };
      }

      const existingJob = backgroundJobs.get(cleanSessionId);
      if (existingJob) {
        return await waitOnBackgroundJob(existingJob, { waitMs, signal, onProgress });
      }

      const statusRes = typeof service.getWorkerStatus === 'function'
        ? service.getWorkerStatus({ sessionId: cleanSessionId })
        : null;
      const worker = statusRes?.found ? statusRes.worker : null;
      const diskDetail = worker?.status === 'running' ? null : readDiskDetail(cleanSessionId);

      if (!statusRes?.found && !diskDetail) {
        return {
          ok: false,
          code: 'session-not-found',
          error: statusRes?.error || `Worker session not found: ${cleanSessionId}`
        };
      }

      const currentStatus = worker?.status || diskDetail?.status || 'completed';
      if (currentStatus !== 'running') {
        return normalizeDiskSessionResult(cleanSessionId, diskDetail, worker);
      }
      if (waitMs === 0) {
        return buildStillRunningPayload(cleanSessionId, worker || diskDetail);
      }

      return await waitOnExternalDiskWorker(cleanSessionId, worker || diskDetail, { waitMs, signal, onProgress });
    }

    if (typeof args.prompt !== 'string' || !args.prompt.trim()) {
      return {
        ok: false,
        code: 'prompt-required',
        error: 'Prompt must be a non-empty string unless waitOnly is true with sessionId'
      };
    }

    // If this sessionId is already actively running in this MCP server, never spawn a duplicate child.
    if (cleanSessionId) {
      const activeJob = backgroundJobs.get(cleanSessionId);
      if (activeJob && !activeJob.done) {
        return await waitOnBackgroundJob(activeJob, { waitMs, signal, onProgress });
      }
    }

    const isResume = Boolean(cleanSessionId);
    const cwd = typeof args.cwd === 'string' ? args.cwd.trim() : '';
    const jobSessionId = isResume
      ? cleanSessionId
      : (typeof service.allocateSessionId === 'function'
        ? service.allocateSessionId(args.target)
        : fallbackAllocateSessionId(args.target));
    const workerTimeoutMs = normalizeWorkerTimeoutMs(args.timeoutMs);
    const jobRole = typeof args.role === 'string' && args.role.trim()
      ? args.role.trim().slice(0, 80)
      : 'External Worker';
    const jobTarget = typeof args.target === 'string' ? args.target.trim() : '';
    const existingResumeParent = isResume
      ? normalizeConversationId(readLiveWorker(cleanSessionId)?.parentConversationId || readDiskDetail(cleanSessionId)?.parentConversationId || '')
      : '';
    const resolvedParentConversationId = existingResumeParent || resolveParentConversationId({
      explicitId: args.parentConversationId || args.conversationId || '',
      meta,
      toolName: 'external_worker_run',
      prompt: args.prompt,
      role: jobRole,
      cwd,
      allowActiveIdFallback: Boolean(cwd),
      sessionId: isResume ? cleanSessionId : '',
      dataDir
    });

    const job = {
      sessionId: jobSessionId,
      parentConversationId: resolvedParentConversationId,
      startedAt: Date.now(),
      finishedAt: null,
      role: jobRole,
      target: jobTarget,
      done: false,
      yielded: false,
      result: null,
      error: null,
      progressListeners: new Set(),
      promise: null
    };

    // Refresh Map insertion order so pruning removes oldest finished entries first.
    backgroundJobs.delete(jobSessionId);
    backgroundJobs.set(jobSessionId, job);

    const forwardProgress = evt => {
      for (const listener of [...job.progressListeners]) {
        try { listener(evt); } catch {}
      }
    };

    const runOpts = {
      target: args.target,
      prompt: args.prompt,
      sessionId: isResume ? cleanSessionId : '',
      ...(isResume ? {} : { initialSessionId: jobSessionId }),
      ...(resolvedParentConversationId ? { parentConversationId: resolvedParentConversationId } : {}),
      ...(meta ? { meta } : {}),
      role: args.role,
      cwd,
      permission: args.permission,
      reasoningEffort: args.reasoningEffort,
      maxSteps: args.maxSteps,
      timeoutMs: workerTimeoutMs,
      ...(args.idleTimeoutMs === undefined ? {} : { idleTimeoutMs: args.idleTimeoutMs }),
      onProgress: forwardProgress
    };

    let rawPromise;
    try {
      rawPromise = Promise.resolve(service.runWorker(runOpts));
    } catch (err) {
      rawPromise = Promise.reject(err);
    }

    job.promise = rawPromise.then(
      res => {
        job.done = true;
        job.finishedAt = Date.now();
        job.result = res;
        if (res?.ok === false && !res.sessionId && !job.yielded && backgroundJobs.get(jobSessionId) === job) {
          backgroundJobs.delete(jobSessionId);
        }
        pruneBackgroundJobs();
        return res;
      },
      err => {
        const errPayload = {
          ok: false,
          sessionId: jobSessionId,
          status: 'failed',
          code: err?.code || 'worker-exception',
          error: err?.message || String(err)
        };
        job.done = true;
        job.finishedAt = Date.now();
        job.error = err;
        job.result = errPayload;
        pruneBackgroundJobs();
        return errPayload;
      }
    );

    return await waitOnBackgroundJob(job, { waitMs, signal, onProgress });
  }

  async function handleExternalListWorkers(args) {
    const filterConvId = normalizeConversationId(args.conversationId || '');
    const rawList = await service.listWorkers({
      forceCodexCatalog: Boolean(args.forceCodexCatalog),
      ...(filterConvId ? { conversationId: filterConvId } : {})
    });
    const activeWorkers = Array.isArray(rawList?.activeWorkers)
      ? rawList.activeWorkers.map(worker => ({
          ...worker,
          stillRunning: worker?.status !== 'stale'
        }))
      : [];

    const seenActiveIds = new Set(activeWorkers.map(w => w?.sessionId).filter(Boolean));
    for (const [sid, job] of backgroundJobs.entries()) {
      if (job.done || seenActiveIds.has(sid)) continue;
      if (filterConvId && normalizeConversationId(job.parentConversationId || '') !== filterConvId) continue;
      activeWorkers.unshift({
        sessionId: sid,
        ...(job.parentConversationId ? { parentConversationId: job.parentConversationId } : {}),
        role: job.role,
        target: job.target,
        backend: job.target.startsWith('codex::') || sid.startsWith('codex_') ? 'codex' : 'api',
        status: 'running',
        phase: 'running',
        startedAt: job.startedAt,
        durationMs: Math.max(0, Date.now() - job.startedAt),
        stillRunning: true
      });
    }

    return {
      ...rawList,
      activeWorkers,
      backgroundWaitHint: LIST_WORKERS_WAIT_HINT
    };
  }

  async function handleToolCall(params, signal) {
    const name = typeof params?.name === 'string' ? params.name : '';
    const args = (params?.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments))
      ? params.arguments
      : {};
    const progressToken = params?._meta?.progressToken;

    let progressStep = 0;
    const onProgress = evt => {
      progressStep += 1;
      const phase = evt?.phase ? `[${evt.phase}] ` : '';
      const detail = evt?.detail || '';
      const total = Number.isFinite(evt?.maxSteps) && evt.maxSteps > 0 ? evt.maxSteps : undefined;
      const current = Number.isFinite(evt?.step) && evt.step > 0 ? evt.step : progressStep;
      sendProgressNotification(progressToken, current, total, `${phase}${detail}`.trim());
    };

    try {
      let payload;
      if (name === 'external_list_workers') {
        payload = await handleExternalListWorkers(args);
      } else if (name === 'external_ask') {
        payload = await service.ask({
          target: args.target,
          prompt: args.prompt,
          systemPrompt: args.systemPrompt,
          reasoningEffort: args.reasoningEffort,
          timeoutMs: args.timeoutMs,
          signal
        });
      } else if (name === 'external_worker_run') {
        payload = await handleExternalWorkerRun(args, {
          signal,
          meta: (params?._meta && typeof params._meta === 'object') ? params._meta : null,
          onProgress: (progressToken !== undefined && progressToken !== null) ? onProgress : null
        });
      } else {
        return {
          isError: true,
          content: [{ type: 'text', text: JSON.stringify({ ok: false, code: 'unknown-tool', error: `Unknown tool: ${name}` }) }]
        };
      }

      return {
        isError: payload?.ok === false,
        content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }]
      };
    } catch (err) {
      return {
        isError: true,
        content: [{
          type: 'text',
          text: JSON.stringify({
            ok: false,
            code: err?.code || 'tool-exception',
            error: err?.message || String(err)
          }, null, 2)
        }]
      };
    }
  }

  async function dispatchMessage(msg) {
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
      sendError(null, -32600, 'Invalid Request');
      return;
    }

    const hasId = Object.hasOwn(msg, 'id') && msg.id !== undefined;
    const id = hasId ? msg.id : null;
    const method = typeof msg.method === 'string' ? msg.method : '';
    const params = msg.params && typeof msg.params === 'object' ? msg.params : {};

    if (!hasId) {
      if (method === 'notifications/cancelled') {
        const reqId = params.requestId;
        const controller = inFlightRequests.get(reqId);
        if (controller) {
          try { controller.abort(new Error(params.reason || 'Cancelled by client')); } catch {}
        }
      }
      return;
    }

    if (method === 'initialize') {
      const requestedVersion = typeof params.protocolVersion === 'string' && params.protocolVersion.trim()
        ? params.protocolVersion.trim()
        : '2024-11-05';
      sendResult(id, {
        protocolVersion: requestedVersion,
        capabilities: {
          tools: {}
        },
        serverInfo: SERVER_INFO
      });
      return;
    }

    if (method === 'ping') {
      sendResult(id, {});
      return;
    }

    if (method === 'tools/list') {
      sendResult(id, { tools: TOOLS });
      return;
    }

    if (method === 'tools/call') {
      const controller = new AbortController();
      inFlightRequests.set(id, controller);
      try {
        const toolResult = await handleToolCall(params, controller.signal);
        sendResult(id, toolResult);
      } catch (err) {
        sendResult(id, {
          isError: true,
          content: [{ type: 'text', text: JSON.stringify({ ok: false, error: err?.message || String(err) }) }]
        });
      } finally {
        inFlightRequests.delete(id);
      }
      return;
    }

    sendError(id, -32601, `Method not found: ${method}`);
  }

  async function shutdown({ abortActive = true, graceMs = 150, settleTimeoutMs = 500 } = {}) {
    for (const controller of inFlightRequests.values()) {
      try { controller.abort(new Error('Server shutting down')); } catch {}
    }

    const activeJobs = [...backgroundJobs.values()].filter(j => !j.done);
    if (!activeJobs.length) return;

    if (graceMs > 0) {
      await settleWithin(Promise.allSettled(activeJobs.map(j => j.promise)), graceMs);
    }

    const remaining = activeJobs.filter(j => !j.done);
    if (!remaining.length) return;

    if (abortActive && typeof service.abortWorker === 'function') {
      for (const job of remaining) {
        try { service.abortWorker({ sessionId: job.sessionId }); } catch {}
      }
      await settleWithin(Promise.allSettled(remaining.map(j => j.promise)), settleTimeoutMs);
    }
  }

  return {
    serverInfo: SERVER_INFO,
    tools: TOOLS,
    backgroundJobs,
    handleToolCall,
    dispatchMessage,
    shutdown
  };
}

function normalizeRealPath(p) {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    const selfPath = normalizeRealPath(fileURLToPath(import.meta.url));
    const entryPath = normalizeRealPath(process.argv[1]);
    return process.platform === 'win32'
      ? selfPath.toLowerCase() === entryPath.toLowerCase()
      : selfPath === entryPath;
  } catch {
    return false;
  }
}

async function settleWithin(promise, timeoutMs) {
  let timer;
  try {
    await Promise.race([promise, new Promise(resolvePromise => {
      timer = setTimeout(resolvePromise, timeoutMs);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

function startStdioServer() {
  const server = createExternalAgentMcpServer({
    dataDir: resolveDataDir()
  });

  const inFlightDispatches = new Set();
  let shutdownTask;

  const trackDispatch = parsed => {
    if (shutdownTask) return;
    const task = server.dispatchMessage(parsed).catch(err => {
      if (parsed && Object.hasOwn(parsed, 'id')) {
        try {
          process.stdout.write(JSON.stringify({
            jsonrpc: '2.0',
            id: parsed.id,
            error: { code: -32603, message: err?.message || 'Internal error' }
          }) + '\n');
        } catch {}
      }
    });
    inFlightDispatches.add(task);
    task.finally(() => inFlightDispatches.delete(task));
    return task;
  };

  const finishStdioShutdown = () => {
    shutdownTask ??= (async () => {
      try {
        await server.shutdown({ abortActive: true, graceMs: 0, settleTimeoutMs: 3000 });
      } catch {}
      await settleWithin(Promise.allSettled([...inFlightDispatches]), 2000);
      await settleWithin(new Promise(resolvePromise => process.stdout.write('', resolvePromise)), 500);
    })().finally(() => process.exit(0));
    return shutdownTask;
  };

  process.stdout.on('error', () => {});

  let buffer = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      let parsed;
      try {
        parsed = JSON.parse(line);
      } catch {
        try {
          process.stdout.write(JSON.stringify({
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: 'Parse error' }
          }) + '\n');
        } catch {}
        continue;
      }
      trackDispatch(parsed);
    }
  });

  process.stdin.on('end', () => {
    const trailing = buffer.trim();
    if (trailing) {
      try {
        const parsed = JSON.parse(trailing);
        trackDispatch(parsed);
      } catch {
        try {
          process.stdout.write(JSON.stringify({
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: 'Parse error' }
          }) + '\n');
        } catch {}
      }
    }
    finishStdioShutdown().catch(() => {});
  });

  const handleSignal = () => { finishStdioShutdown().catch(() => {}); };
  process.once('SIGTERM', handleSignal);
  process.once('SIGINT', handleSignal);
}

if (isMainModule()) {
  startStdioServer();
}
