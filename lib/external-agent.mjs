import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import {
  closeSync,
  constants as fsConstants,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  readSync,
  realpathSync,
  rmSync,
  statSync,
  unlinkSync
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atomicWriteFile, atomicWriteJson } from './atomic-fs.mjs';
import * as aiProvider from './ai-provider.mjs';
import { createAiProvidersStore, parseModelRef } from './ai-providers-store.mjs';
import {
  buildCodexResumeCommand,
  isValidCodexModel,
  isValidCodexSessionId,
  isValidReasoningEffort,
  listCodexModels,
  runCodexExec,
  runCodexTurn
} from './codex-bridge.mjs';
import {
  acquireSessionLock,
  buildManagedSpawnOptions,
  computeStallState,
  reconcileStaleLiveWorkers,
  releaseSessionLock,
  terminateProcessTree
} from './external-process-guard.mjs';
import {
  createContextProjection,
  estimateContextTokens,
  getMessageToolCallList,
  isContextOverflow
} from './external-compaction.mjs';
import {
  estimateModelContextWindow,
  parseContextWindowInput,
  resolveEffectiveContextWindow
} from './model-context.mjs';

export const EXTERNAL_PERMISSIONS = Object.freeze(['read-only', 'workspace-write', 'workspace-exec']);

const PLUGIN_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

const PERMISSION_RANK = Object.freeze({
  'read-only': 0,
  'workspace-write': 1,
  'workspace-exec': 2
});

const CONTROL_CHARS_RE = /[\x00-\x1f\x7f]/;
const EXEC_CONTROL_CHARS_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const SAFE_SESSION_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{3,127}$/;
const SAFE_CONVERSATION_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/;
const WINDOWS_DEVICE_RE = /^(?:\\\\|\/\/)[.?](?:\\|\/)/;

const ACTIVE_CONTEXT_MAX_AGE_MS = 30 * 60_000;
const TRANSCRIPT_SCAN_MAX_AGE_MS = 10 * 60_000;
const TRANSCRIPT_FALLBACK_MAX_AGE_MS = 15_000;
const TRANSCRIPT_TAIL_BYTES = 64 * 1024;
const MAX_TRANSCRIPT_SCAN_CANDIDATES = 12;

const MAX_READ_LINES = 400;
const MAX_READ_BYTES = 48 * 1024;
const MAX_WRITE_BYTES = 512 * 1024;
const MAX_SEARCH_FILE_BYTES = 512 * 1024;
const MAX_AUDIT_FILE_BYTES = 4 * 1024 * 1024;
const MAX_SEARCH_OUTPUT_BYTES = 32 * 1024;
const MAX_EXEC_OUTPUT_BYTES = 32 * 1024;
const MAX_RECENT_WORKERS = 40;
const MAX_THINKING_CHARS = 24 * 1024;
const MAX_STEP_TEXT_CHARS = 64 * 1024;
const MAX_TOOL_OUTPUT_PREVIEW_CHARS = 12 * 1024;
const MAX_TOOL_ARG_PREVIEW_CHARS = 4096;
const DEFAULT_MAX_STEPS = 12;
const HARD_MAX_STEPS = 32;
const DEFAULT_EXEC_TIMEOUT_MS = 60_000;
const MAX_EXEC_TIMEOUT_MS = 120_000;
export const DEFAULT_WORKER_TIMEOUT_MS = 1_800_000;
export const MAX_WORKER_TIMEOUT_MS = 3_600_000;
const DEFAULT_COOLDOWN_MS = 60_000;
const DEFAULT_FIRST_BYTE_TIMEOUT_MS = 300_000;
const DEFAULT_TURN_IDLE_TIMEOUT_MS = 180_000;
const MAX_LLM_TURN_RETRIES = 2;
const STREAM_PERSIST_INTERVAL_MS = 600;
const RETRYABLE_HTTP_STATUSES = new Set([408, 429, 500, 502, 503, 504, 520, 522, 524, 529]);
const RETRYABLE_PROVIDER_CODES = new Set([
  'server_error', 'overloaded_error', 'rate_limit_exceeded', 'internal_error', 'service_unavailable'
]);
const TRANSIENT_TRANSPORT_RE = /\b(?:ECONNRESET|ETIMEDOUT|EPIPE|UND_ERR_[A-Z0-9_]+|fetch failed|socket hang up|premature close|network error|timed out)\b/i;
const INTERRUPTED_TOOL_ERROR = 'Tool execution interrupted before completion';
const EWMA_ALPHA = 0.3;
const ABORT_POLL_MS = 250;
const KILL_ESCALATION_MS = 2000;

const DEFAULT_SKIP_DIRS = new Set(['.git', 'node_modules']);
const READ_ONLY_TOOL_NAMES = new Set(['list_dir', 'glob_files', 'search_files', 'read_file']);

const DISABLED_ERROR_MESSAGE = 'Powertools external subagents are disabled in Settings.';

const EXEC_SECRET_KEY_RE = /(?:^|_)(?:API_KEY|SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY|CREDENTIAL|AUTH)(?:$|_)|^(?:OPENAI|ANTHROPIC|GEMINI|GOOGLE_API|AWS|AZURE|GITHUB|GH|NPM|PYPI|STRIPE|SLACK|DISCORD|TELEGRAM|DATABASE_URL|REDIS_URL|MONGO)/i;

const DESTRUCTIVE_CMD_PATTERNS = [
  /\brm\s+-[a-z]*r[a-z]*f[a-z]*\s+(?:\/|~|\$HOME|[A-Za-z]:[\\/])(?:\s|$|[;&|])/i,
  /\brm\s+-[a-z]*f[a-z]*r[a-z]*\s+(?:\/|~|\$HOME|[A-Za-z]:[\\/])(?:\s|$|[;&|])/i,
  /\b(?:mkfs(?:\.[a-z0-9]+)?|fdisk|parted|diskpart|bcdedit|shutdown|reboot|poweroff|halt)\b/i,
  /\bformat\s+[a-z]:/i,
  /\breg\s+delete\b/i,
  /\b(?:del|erase)\s+\/[a-z\s]*[sq][a-z\s]*\s+[a-z]:[\\/]/i,
  /\b(?:rd|rmdir)\s+\/[a-z\s]*[sq][a-z\s]*\s+[a-z]:[\\/]/i,
  /\bdd\s+if=/i,
  /\bchmod\s+-R\s+777\s+\/(?:\s|$|[;&|])/i
];

let cachedWindowsShellExe = '';

function makeCodedError(code, message, extra = {}) {
  const err = new Error(message);
  err.code = code;
  Object.assign(err, extra);
  return err;
}

function isAbortError(err) {
  return err?.code === 'ABORT_ERR' || err?.name === 'AbortError';
}

function isTimeoutError(err) {
  return err?.code === 'TIMEOUT' || err?.name === 'TimeoutError';
}

function createAbortError(reason) {
  if (reason instanceof Error && reason.code === 'ABORT_ERR') return reason;
  const message = reason instanceof Error ? reason.message : reason;
  return makeCodedError('ABORT_ERR', typeof message === 'string' && message ? message : 'Operation aborted', { name: 'AbortError' });
}

function getSignalInterruption(signal) {
  const reason = signal?.reason;
  if (isTimeoutError(reason)) {
    return reason.code === 'TIMEOUT'
      ? reason
      : makeCodedError('TIMEOUT', reason.message || 'Operation timed out', { name: 'TimeoutError' });
  }
  return createAbortError(reason);
}

function awaitWithAbort(start, signal) {
  if (signal?.aborted) return Promise.reject(getSignalInterruption(signal));
  let started;
  try {
    started = start();
  } catch (err) {
    return Promise.reject(err);
  }
  if (!started || typeof started.then !== 'function') {
    return started;
  }
  if (!signal) return started;
  return new Promise((resolveSetup, rejectSetup) => {
    const onAbort = () => rejectSetup(getSignalInterruption(signal));
    signal.addEventListener('abort', onAbort, { once: true });
    if (signal.aborted) {
      signal.removeEventListener('abort', onAbort);
      onAbort();
      return;
    }
    started.then(
      val => { signal.removeEventListener('abort', onAbort); resolveSetup(val); },
      err => { signal.removeEventListener('abort', onAbort); rejectSetup(err); }
    );
  });
}

function defaultDataDir(home = homedir()) {
  return join(home, '.gemini', 'antigravity', 'plugin_data', 'agy-powertools');
}

function isValidSessionId(id) {
  return typeof id === 'string' && SAFE_SESSION_ID_RE.test(id.trim());
}

function generateSessionId(prefix = 'ext') {
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}

function normalizeWorkerTimeoutMs(raw) {
  if (raw === undefined || raw === null || raw === '') return DEFAULT_WORKER_TIMEOUT_MS;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return DEFAULT_WORKER_TIMEOUT_MS;
  return Math.min(MAX_WORKER_TIMEOUT_MS, Math.max(50, Math.floor(num)));
}

function truncateText(value, maxChars) {
  const str = typeof value === 'string' ? value : String(value ?? '');
  if (str.length <= maxChars) return str;
  return str.slice(0, maxChars);
}

export function resolveEffectivePermission(requested, configured = 'read-only') {
  const safeConfigured = Object.hasOwn(PERMISSION_RANK, configured) ? configured : 'read-only';
  if (requested === undefined || requested === null || requested === '') {
    return safeConfigured;
  }
  const safeRequested = Object.hasOwn(PERMISSION_RANK, requested) ? requested : 'read-only';
  return PERMISSION_RANK[safeRequested] <= PERMISSION_RANK[safeConfigured]
    ? safeRequested
    : safeConfigured;
}

export function readExternalSubagentSettings(dataDir = defaultDataDir()) {
  const fallback = {
    enabled: true,
    externalSubagents: false,
    externalWorkerTarget: '',
    externalPermission: 'read-only',
    externalWorkerEffort: '',
    externalCodexEffort: ''
  };
  const filePath = join(dataDir, 'settings.json');
  if (!existsSync(filePath)) return fallback;
  try {
    const raw = JSON.parse(readFileSync(filePath, 'utf8'));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fallback;
    const enabled = raw.enabled !== false;
    const externalSubagents = raw.externalSubagents === true;
    const rawWorker = typeof raw.externalWorkerTarget === 'string' ? raw.externalWorkerTarget.trim() : '';
    const externalWorkerTarget = (rawWorker.length <= 200 && !CONTROL_CHARS_RE.test(rawWorker)) ? rawWorker : '';
    const externalPermission = EXTERNAL_PERMISSIONS.includes(raw.externalPermission)
      ? raw.externalPermission
      : 'read-only';
    const rawCodexEffort = typeof raw.externalCodexEffort === 'string' ? raw.externalCodexEffort.trim() : '';
    const externalCodexEffort = isValidReasoningEffort(rawCodexEffort) ? rawCodexEffort : '';
    const hasWorkerEffort = Object.hasOwn(raw, 'externalWorkerEffort');
    const rawWorkerEffort = typeof raw.externalWorkerEffort === 'string' ? raw.externalWorkerEffort.trim() : '';
    const externalWorkerEffort = hasWorkerEffort
      ? (isValidReasoningEffort(rawWorkerEffort) ? rawWorkerEffort : '')
      : ((!externalWorkerTarget || externalWorkerTarget.startsWith('codex::')) ? externalCodexEffort : '');

    return {
      enabled,
      externalSubagents,
      externalWorkerTarget,
      externalPermission,
      externalWorkerEffort,
      externalCodexEffort
    };
  } catch {
    return fallback;
  }
}

export function parseExternalTarget(rawTarget) {
  const trimmed = typeof rawTarget === 'string' ? rawTarget.trim() : '';
  if (!trimmed) return { kind: 'empty', raw: '', canonical: '' };
  if (CONTROL_CHARS_RE.test(trimmed) || trimmed.length > 200) {
    return { kind: 'invalid', raw: trimmed, canonical: '', error: 'Target contains invalid characters or exceeds 200 characters' };
  }
  if (trimmed === 'cli::codex' || trimmed.startsWith('cli::')) {
    return {
      kind: 'invalid',
      raw: trimmed,
      canonical: '',
      error: 'Legacy cli:: targets are not supported; use codex::default, codex::<model>, or <providerId>::<model>'
    };
  }

  if (trimmed.startsWith('codex::')) {
    // Preserve EXACT case-sensitive model slug
    const slug = trimmed.slice('codex::'.length).trim();
    if (!slug) {
      return {
        kind: 'invalid',
        raw: trimmed,
        canonical: '',
        error: 'Codex target must be codex::default or codex::<model>'
      };
    }
    if (slug === 'default') {
      return {
        kind: 'codex',
        providerId: 'codex',
        model: '',
        isDefault: true,
        raw: trimmed,
        canonical: 'codex::default'
      };
    }
    if (!isValidCodexModel(slug)) {
      return {
        kind: 'invalid',
        raw: trimmed,
        canonical: '',
        error: `Invalid Codex model slug: ${slug}`
      };
    }
    return {
      kind: 'codex',
      providerId: 'codex',
      model: slug,
      isDefault: false,
      raw: trimmed,
      canonical: `codex::${slug}`
    };
  }

  const { providerId, model } = parseModelRef(trimmed);
  if (!providerId || !model) {
    return {
      kind: 'invalid',
      raw: trimmed,
      canonical: '',
      error: 'Target must be <providerId>::<model> or codex::<model>'
    };
  }
  return {
    kind: 'api',
    providerId,
    model,
    raw: trimmed,
    canonical: `${providerId}::${model}`
  };
}

function isPathInsideRoot(realRoot, targetPath) {
  const rootCmp = process.platform === 'win32' ? realRoot.toLowerCase() : realRoot;
  const targetCmp = process.platform === 'win32' ? targetPath.toLowerCase() : targetPath;
  if (rootCmp === targetCmp) return true;
  const rel = relative(rootCmp, targetCmp);
  return Boolean(rel) && !rel.startsWith('..') && !isAbsolute(rel);
}

export function resolveSafeWorkspacePath(workspaceRoot, relOrAbsPath = '.') {
  if (typeof workspaceRoot !== 'string' || !workspaceRoot.trim()) {
    throw makeCodedError('invalid-workspace', 'Workspace root is required');
  }
  let realRoot;
  try {
    realRoot = realpathSync(workspaceRoot);
  } catch {
    throw makeCodedError('invalid-workspace', 'Workspace root does not exist');
  }
  if (!statSync(realRoot).isDirectory()) {
    throw makeCodedError('invalid-workspace', 'Workspace root must be a directory');
  }

  if (relOrAbsPath === undefined || relOrAbsPath === null || relOrAbsPath === '' || relOrAbsPath === '.') {
    return realRoot;
  }
  if (typeof relOrAbsPath !== 'string') {
    throw makeCodedError('invalid-path', 'Path must be a string');
  }
  if (relOrAbsPath.includes('\0')) {
    throw makeCodedError('invalid-path', 'Path contains null byte');
  }
  if (WINDOWS_DEVICE_RE.test(relOrAbsPath)) {
    throw makeCodedError('PATH_ESCAPE', 'Windows device paths are forbidden');
  }
  if (relOrAbsPath.startsWith('\\\\') || relOrAbsPath.startsWith('//')) {
    throw makeCodedError('PATH_ESCAPE', 'UNC network paths are forbidden');
  }

  const candidate = isAbsolute(relOrAbsPath)
    ? resolve(relOrAbsPath)
    : resolve(realRoot, relOrAbsPath);

  if (!isPathInsideRoot(realRoot, candidate)) {
    throw makeCodedError('PATH_ESCAPE', `Path escapes workspace root: ${relOrAbsPath}`);
  }

  let candidateLstat = null;
  try {
    candidateLstat = lstatSync(candidate);
  } catch (err) {
    if (err?.code !== 'ENOENT') throw err;
  }

  if (candidateLstat) {
    let realTarget;
    try {
      realTarget = realpathSync(candidate);
    } catch {
      throw makeCodedError('PATH_ESCAPE', `Dangling or unresolvable symlink rejected: ${relOrAbsPath}`);
    }
    if (!isPathInsideRoot(realRoot, realTarget)) {
      throw makeCodedError('PATH_ESCAPE', `Symlink escapes workspace root: ${relOrAbsPath}`);
    }
    return realTarget;
  }

  // Target does not exist yet: walk up to nearest existing ancestor and verify realpath
  let cursor = dirname(candidate);
  while (true) {
    let st = null;
    try {
      st = lstatSync(cursor);
    } catch (err) {
      if (err?.code !== 'ENOENT') throw err;
    }
    if (st) {
      let realAncestor;
      try {
        realAncestor = realpathSync(cursor);
      } catch {
        throw makeCodedError('PATH_ESCAPE', `Dangling symlink ancestor rejected: ${relOrAbsPath}`);
      }
      if (!isPathInsideRoot(realRoot, realAncestor)) {
        throw makeCodedError('PATH_ESCAPE', `Parent symlink escapes workspace root: ${relOrAbsPath}`);
      }
      const tail = relative(cursor, candidate);
      const finalPath = resolve(realAncestor, tail);
      if (!isPathInsideRoot(realRoot, finalPath)) {
        throw makeCodedError('PATH_ESCAPE', `Resolved path escapes workspace root: ${relOrAbsPath}`);
      }
      return finalPath;
    }
    const parent = dirname(cursor);
    if (parent === cursor) {
      throw makeCodedError('PATH_ESCAPE', `Cannot resolve workspace path: ${relOrAbsPath}`);
    }
    cursor = parent;
  }
}

function isBlockedWritePath(realRoot, targetPath) {
  const rel = relative(realRoot, targetPath).replaceAll('\\', '/');
  const lower = process.platform === 'win32' ? rel.toLowerCase() : rel;
  return lower === '.git' || lower.startsWith('.git/') || lower.split('/').includes('.git');
}

export function buildScrubbedExecEnv(baseEnv = process.env) {
  const out = {};
  for (const [key, value] of Object.entries(baseEnv || {})) {
    if (value === undefined || value === null) continue;
    if (EXEC_SECRET_KEY_RE.test(key)) continue;
    out[key] = String(value);
  }
  out.NO_COLOR = '1';
  return out;
}

function splitLinesForDiff(text) {
  if (!text) return [];
  const normalized = String(text).replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  if (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

export function computeLineDiffStats(beforeText = '', afterText = '') {
  if (beforeText === afterText) return { addedLines: 0, removedLines: 0 };
  const a = splitLinesForDiff(beforeText);
  const b = splitLinesForDiff(afterText);
  if (a.length === 0) return { addedLines: b.length, removedLines: 0 };
  if (b.length === 0) return { addedLines: 0, removedLines: a.length };

  // Trim identical prefix & suffix so LCS operates only on the changed middle window.
  let start = 0;
  const minLen = Math.min(a.length, b.length);
  while (start < minLen && a[start] === b[start]) start += 1;

  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA -= 1;
    endB -= 1;
  }

  const midA = a.slice(start, endA + 1);
  const midB = b.slice(start, endB + 1);
  const m = midA.length;
  const n = midB.length;
  if (m === 0) return { addedLines: n, removedLines: 0 };
  if (n === 0) return { addedLines: 0, removedLines: m };

  let common = 0;
  if (m * n <= 400_000) {
    let prev = new Int32Array(n + 1);
    let curr = new Int32Array(n + 1);
    for (let i = 1; i <= m; i++) {
      const lineA = midA[i - 1];
      for (let j = 1; j <= n; j++) {
        if (lineA === midB[j - 1]) {
          curr[j] = prev[j - 1] + 1;
        } else {
          curr[j] = prev[j] >= curr[j - 1] ? prev[j] : curr[j - 1];
        }
      }
      const swap = prev;
      prev = curr;
      curr = swap;
      curr.fill(0);
    }
    common = prev[n];
  } else {
    const counts = new Map();
    for (const line of midA) {
      counts.set(line, (counts.get(line) || 0) + 1);
    }
    for (const line of midB) {
      const c = counts.get(line) || 0;
      if (c > 0) {
        common += 1;
        counts.set(line, c - 1);
      }
    }
  }

  return {
    addedLines: Math.max(0, n - common),
    removedLines: Math.max(0, m - common)
  };
}

function escapeRegexChar(ch) {
  return ch.replace(/[.+^$()|[\]\\]/g, '\\$&');
}

function compileGlobSegment(seg) {
  let out = '';
  for (let i = 0; i < seg.length; i++) {
    const ch = seg[i];
    if (ch === '*') {
      if (seg[i + 1] === '*') {
        if (seg[i + 2] === '/') {
          out += '(?:.+/)?';
          i += 2;
        } else {
          out += '.*';
          i += 1;
        }
      } else {
        out += '[^/]*';
      }
    } else if (ch === '?') {
      out += '[^/]';
    } else if (ch === '{') {
      const closeIdx = seg.indexOf('}', i + 1);
      if (closeIdx !== -1 && !seg.slice(i + 1, closeIdx).includes('{')) {
        const inner = seg.slice(i + 1, closeIdx);
        const parts = inner.split(',').map(p => compileGlobSegment(p));
        out += `(?:${parts.join('|')})`;
        i = closeIdx;
      } else {
        out += '\\{';
      }
    } else {
      out += escapeRegexChar(ch);
    }
  }
  return out;
}

export function globToRegExp(pattern) {
  const normalized = String(pattern || '').trim().replaceAll('\\', '/').replace(/^\.\//, '');
  if (!normalized || normalized.includes('\0') || CONTROL_CHARS_RE.test(normalized)) {
    throw makeCodedError('invalid-pattern', 'Glob pattern is empty or contains invalid characters');
  }
  const source = `^${compileGlobSegment(normalized)}$`;
  return new RegExp(source, process.platform === 'win32' ? 'i' : '');
}

function assertNotDestructiveCommand(fullCommand) {
  const full = String(fullCommand || '').trim();
  for (const re of DESTRUCTIVE_CMD_PATTERNS) {
    if (re.test(full)) {
      throw makeCodedError('command-blocked', 'Destructive host-wide command is blocked');
    }
  }
}

function resolveWindowsShellExe() {
  if (cachedWindowsShellExe) return cachedWindowsShellExe;
  const rawPath = process.env.PATH || process.env.Path || '';
  for (const dir of String(rawPath).split(';')) {
    const clean = dir.trim().replace(/^"|"$/g, '');
    if (!clean) continue;
    const candidate = join(clean, 'pwsh.exe');
    try {
      if (existsSync(candidate)) {
        cachedWindowsShellExe = candidate;
        return cachedWindowsShellExe;
      }
    } catch {}
  }
  cachedWindowsShellExe = 'powershell.exe';
  return cachedWindowsShellExe;
}

function spawnSandboxedProcess({ execCmd, execArgs, safeCwd, env, clampedTimeout, signal }) {
  return new Promise((resolvePromise, rejectPromise) => {
    if (signal?.aborted) {
      rejectPromise(createAbortError(signal.reason));
      return;
    }
    const startedAt = Date.now();
    let settled = false;
    let timedOut = false;
    let aborted = false;
    let output = '';
    let truncated = false;
    let timer = null;
    let terminationHandle = null;

    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (terminationHandle) { terminationHandle.cancelEscalation(); terminationHandle = null; }
      if (signal && onAbort) signal.removeEventListener('abort', onAbort);
      if (err) rejectPromise(err);
      else resolvePromise(val);
    };

    let child;
    try {
      child = spawn(execCmd, execArgs, buildManagedSpawnOptions({
        cwd: safeCwd,
        env,
        stdio: ['ignore', 'pipe', 'pipe']
      }));
    } catch (err) {
      finish(null, {
        ok: false,
        exitCode: -1,
        spawnErrorCode: err?.code || '',
        durationMs: Math.max(0, Date.now() - startedAt),
        output: `Failed to spawn: ${err?.message || err}`
      });
      return;
    }

    const terminate = () => {
      if (!child || child.exitCode !== null) return;
      if (!terminationHandle) {
        terminationHandle = terminateProcessTree(child, { graceMs: KILL_ESCALATION_MS });
      }
    };

    const onAbort = () => {
      aborted = true;
      terminate();
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });

    timer = setTimeout(() => {
      timedOut = true;
      terminate();
    }, clampedTimeout);
    if (typeof timer.unref === 'function') timer.unref();

    const appendOutput = chunk => {
      if (output.length >= MAX_EXEC_OUTPUT_BYTES) {
        truncated = true;
        return;
      }
      const room = MAX_EXEC_OUTPUT_BYTES - output.length;
      if (chunk.length > room) {
        output += chunk.slice(0, room);
        truncated = true;
      } else {
        output += chunk;
      }
    };

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', appendOutput);
    child.stderr.on('data', appendOutput);

    child.once('error', err => {
      finish(null, {
        ok: false,
        exitCode: -1,
        spawnErrorCode: err?.code || '',
        durationMs: Math.max(0, Date.now() - startedAt),
        output: `Command failed: ${err?.message || err}`
      });
    });

    child.once('close', code => {
      const durationMs = Math.max(0, Date.now() - startedAt);
      if (aborted) {
        finish(createAbortError(signal?.reason));
        return;
      }
      finish(null, {
        ok: !timedOut && code === 0,
        exitCode: typeof code === 'number' ? code : 1,
        timedOut,
        truncated,
        durationMs,
        output: timedOut ? `${output}\n[Timed out after ${clampedTimeout}ms]`.trim() : output
      });
    });
  });
}

async function runSandboxedCommand({ workspaceRoot, command, args, cwd = '.', timeoutMs = DEFAULT_EXEC_TIMEOUT_MS, signal }) {
  const safeCwd = resolveSafeWorkspacePath(workspaceRoot, cwd);
  if (!statSync(safeCwd).isDirectory()) {
    throw makeCodedError('invalid-path', 'Command cwd must be a directory');
  }

  if (typeof command !== 'string' || !command.trim() || EXEC_CONTROL_CHARS_RE.test(command)) {
    throw makeCodedError('invalid-command', 'Command must be a valid non-empty string');
  }

  const trimmedCmd = command.trim();
  const clampedTimeout = Math.min(MAX_EXEC_TIMEOUT_MS, Math.max(1000, Number(timeoutMs) || DEFAULT_EXEC_TIMEOUT_MS));
  const env = buildScrubbedExecEnv(process.env);

  if (Array.isArray(args)) {
    const cleanArgs = args.map(a => String(a ?? ''));
    assertNotDestructiveCommand([trimmedCmd, ...cleanArgs].join(' '));
    const res = await spawnSandboxedProcess({
      execCmd: trimmedCmd,
      execArgs: cleanArgs,
      safeCwd,
      env,
      clampedTimeout,
      signal
    });
    const { spawnErrorCode: _ignored, ...cleanRes } = res;
    return cleanRes;
  }

  assertNotDestructiveCommand(trimmedCmd);

  if (process.platform === 'win32') {
    const winShell = resolveWindowsShellExe();
    const shellArgs = ['-NoProfile', '-NonInteractive', '-Command', trimmedCmd];
    let res = await spawnSandboxedProcess({
      execCmd: winShell,
      execArgs: shellArgs,
      safeCwd,
      env,
      clampedTimeout,
      signal
    });
    if (!res.ok && res.spawnErrorCode === 'ENOENT' && winShell !== 'powershell.exe') {
      cachedWindowsShellExe = 'powershell.exe';
      res = await spawnSandboxedProcess({
        execCmd: 'powershell.exe',
        execArgs: shellArgs,
        safeCwd,
        env,
        clampedTimeout,
        signal
      });
    }
    const { spawnErrorCode: _ignored, ...cleanRes } = res;
    return cleanRes;
  }

  const res = await spawnSandboxedProcess({
    execCmd: '/bin/sh',
    execArgs: ['-c', trimmedCmd],
    safeCwd,
    env,
    clampedTimeout,
    signal
  });
  const { spawnErrorCode: _ignored, ...cleanRes } = res;
  return cleanRes;
}

const READ_ONLY_TOOL_DEFS = Object.freeze([
  {
    name: 'list_dir',
    description: 'List files and directories inside the workspace (skips .git and node_modules, max 200 entries).',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Relative path inside workspace (default ".")' },
        maxEntries: { type: 'integer', description: 'Maximum entries to return (default 200)' }
      }
    }
  },
  {
    name: 'glob_files',
    description: 'Find workspace files matching a glob pattern supporting *, **, ?, and {a,b} (skips .git and node_modules, max 200 matches).',
    parameters: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'Glob pattern such as "**/*.mjs" or "src/*.ts"' },
        path: { type: 'string', description: 'Relative directory inside workspace (default ".")' },
        maxResults: { type: 'integer', description: 'Maximum matching files (default 200)' }
      },
      required: ['pattern']
    }
  },
  {
    name: 'search_files',
    description: 'Search text or regex across workspace files returning relPath:line: content (skips binaries, .git, and node_modules).',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Text or regex pattern to search for' },
        path: { type: 'string', description: 'Relative directory or file path (default ".")' },
        isRegex: { type: 'boolean', description: 'Treat query as regular expression (default false)' },
        maxResults: { type: 'integer', description: 'Maximum matches (default 50)' }
      },
      required: ['query']
    }
  },
  {
    name: 'read_file',
    description: 'Read a text file inside the workspace with 1-indexed line numbers (capped at 400 lines / 48KB per read).',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Relative file path inside workspace' },
        startLine: { type: 'integer', description: '1-based start line (default 1)' },
        endLine: { type: 'integer', description: '1-based inclusive end line' }
      },
      required: ['path']
    }
  }
]);

const WRITE_TOOL_DEFS = Object.freeze([
  {
    name: 'edit_file',
    description: 'Replace an exact text segment in an existing workspace file and return addedLines/removedLines.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Relative file path inside workspace' },
        target: { type: 'string', description: 'Exact existing text to replace' },
        replacement: { type: 'string', description: 'Replacement text' },
        replaceAll: { type: 'boolean', description: 'Replace all occurrences (default false)' }
      },
      required: ['path', 'target', 'replacement']
    }
  },
  {
    name: 'write_file',
    description: 'Create or overwrite a file inside the workspace and return addedLines/removedLines.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Relative file path inside workspace' },
        content: { type: 'string', description: 'Full file contents' }
      },
      required: ['path', 'content']
    }
  }
]);

const EXEC_TOOL_DEFS = Object.freeze([
  {
    name: 'run_command',
    description: 'Execute a command inside the workspace with a scrubbed environment (32KB output limit, 60s default timeout).',
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Command string to run inside workspace' },
        args: { type: 'array', items: { type: 'string' }, description: 'Optional argument array to invoke command directly' },
        cwd: { type: 'string', description: 'Relative working directory inside workspace (default ".")' },
        timeoutMs: { type: 'integer', description: 'Timeout in ms (default 60000, max 120000)' }
      },
      required: ['command']
    }
  }
]);

export function getWorkspaceToolDefinitions(permission = 'read-only') {
  const perm = resolveEffectivePermission(permission, permission);
  if (perm === 'workspace-exec') {
    return [...READ_ONLY_TOOL_DEFS, ...WRITE_TOOL_DEFS, ...EXEC_TOOL_DEFS];
  }
  if (perm === 'workspace-write') {
    return [...READ_ONLY_TOOL_DEFS, ...WRITE_TOOL_DEFS];
  }
  return [...READ_ONLY_TOOL_DEFS];
}

function isBinaryBuffer(buf) {
  const limit = Math.min(buf.length, 4096);
  for (let i = 0; i < limit; i++) {
    if (buf[i] === 0) return true;
  }
  return false;
}

function recordTouchedFile(touchedFiles, relPath, addedLines = 0, removedLines = 0) {
  if (!touchedFiles || !relPath) return;
  if (touchedFiles instanceof Map) {
    const prev = touchedFiles.get(relPath) || { path: relPath, added: 0, removed: 0 };
    touchedFiles.set(relPath, {
      path: relPath,
      added: prev.added + (Number(addedLines) || 0),
      removed: prev.removed + (Number(removedLines) || 0)
    });
  } else if (touchedFiles instanceof Set) {
    touchedFiles.add(relPath);
  }
}

export async function executeWorkspaceTool({
  name,
  args = {},
  workspaceRoot,
  permission = 'read-only',
  touchedFiles,
  signal
}) {
  const allowedTools = new Set(getWorkspaceToolDefinitions(permission).map(t => t.name));
  if (!allowedTools.has(name)) {
    return {
      ok: false,
      code: 'permission-denied',
      error: `Tool "${name}" is not permitted under "${permission}" permission`
    };
  }

  const realRoot = realpathSync(workspaceRoot);
  const input = (args && typeof args === 'object' && !Array.isArray(args)) ? args : {};

  try {
    if (name === 'list_dir') {
      const targetDir = resolveSafeWorkspacePath(realRoot, input.path || '.');
      if (!statSync(targetDir).isDirectory()) {
        return { ok: false, error: 'Target path is not a directory' };
      }
      const maxEntries = Math.min(500, Math.max(1, Number(input.maxEntries) || 200));
      const dirents = readdirSync(targetDir, { withFileTypes: true });
      const entries = [];
      let truncated = false;
      for (const entry of dirents) {
        if (DEFAULT_SKIP_DIRS.has(entry.name)) continue;
        if (entries.length >= maxEntries) {
          truncated = true;
          break;
        }
        entries.push({
          name: entry.name,
          type: entry.isDirectory() ? 'dir' : (entry.isSymbolicLink() ? 'symlink' : 'file')
        });
      }
      entries.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : (a.type === 'dir' ? -1 : 1)));
      return {
        ok: true,
        path: relative(realRoot, targetDir).replaceAll('\\', '/') || '.',
        entries,
        truncated
      };
    }

    if (name === 'glob_files') {
      const rawPattern = typeof input.pattern === 'string' ? input.pattern.trim() : '';
      if (!rawPattern) return { ok: false, error: 'pattern is required' };
      const regex = globToRegExp(rawPattern);
      const baseDir = resolveSafeWorkspacePath(realRoot, input.path || '.');
      if (!statSync(baseDir).isDirectory()) {
        return { ok: false, error: 'Target path is not a directory' };
      }
      const maxResults = Math.min(500, Math.max(1, Number(input.maxResults) || 200));
      const matches = [];
      const visitedDirs = new Set();
      let truncated = false;

      const walk = dirPath => {
        if (truncated) return;
        let realDir;
        try { realDir = realpathSync(dirPath); } catch { return; }
        if (visitedDirs.has(realDir)) return;
        visitedDirs.add(realDir);

        let entries;
        try { entries = readdirSync(dirPath, { withFileTypes: true }); } catch { return; }
        entries.sort((a, b) => a.name.localeCompare(b.name));
        for (const entry of entries) {
          if (truncated) return;
          if (DEFAULT_SKIP_DIRS.has(entry.name)) continue;
          const childPath = join(dirPath, entry.name);
          if (entry.isSymbolicLink()) {
            try {
              const resolvedChild = resolveSafeWorkspacePath(realRoot, childPath);
              const st = statSync(resolvedChild);
              if (st.isDirectory()) {
                walk(resolvedChild);
              } else if (st.isFile()) {
                const relFromBase = relative(baseDir, childPath).replaceAll('\\', '/');
                if (regex.test(relFromBase)) {
                  if (matches.length >= maxResults) {
                    truncated = true;
                    return;
                  }
                  matches.push(relative(realRoot, childPath).replaceAll('\\', '/'));
                }
              }
            } catch {
              // Skip symlinks outside workspace.
            }
            continue;
          }
          if (entry.isDirectory()) {
            walk(childPath);
          } else if (entry.isFile()) {
            const relFromBase = relative(baseDir, childPath).replaceAll('\\', '/');
            if (regex.test(relFromBase)) {
              if (matches.length >= maxResults) {
                truncated = true;
                return;
              }
              matches.push(relative(realRoot, childPath).replaceAll('\\', '/'));
            }
          }
        }
      };

      walk(baseDir);
      matches.sort((a, b) => a.localeCompare(b));
      return {
        ok: true,
        pattern: rawPattern,
        path: relative(realRoot, baseDir).replaceAll('\\', '/') || '.',
        count: matches.length,
        truncated,
        files: matches
      };
    }

    if (name === 'read_file') {
      if (typeof input.path !== 'string' || !input.path.trim()) {
        return { ok: false, error: 'path is required' };
      }
      const targetFile = resolveSafeWorkspacePath(realRoot, input.path);
      const st = statSync(targetFile);
      if (!st.isFile()) return { ok: false, error: 'Target path is not a file' };
      const rawBuf = readFileSync(targetFile);
      if (isBinaryBuffer(rawBuf)) {
        return { ok: false, error: 'Binary file cannot be read as text' };
      }
      const text = rawBuf.toString('utf8');
      const relPath = relative(realRoot, targetFile).replaceAll('\\', '/');
      if (text.length === 0) {
        return {
          ok: true,
          path: relPath,
          totalLines: 0,
          startLine: 1,
          endLine: 0,
          truncated: false,
          content: ''
        };
      }
      const lines = text.split(/\r?\n/);
      const startLine = Math.max(1, Math.floor(Number(input.startLine) || 1));
      if (startLine > lines.length) {
        return {
          ok: true,
          path: relPath,
          totalLines: lines.length,
          startLine,
          endLine: lines.length,
          truncated: false,
          content: ''
        };
      }
      const requestedEnd = (
        input.endLine !== undefined
        && input.endLine !== null
        && Number.isFinite(Number(input.endLine))
        && Number(input.endLine) >= startLine
      )
        ? Math.min(lines.length, Math.floor(Number(input.endLine)))
        : lines.length;
      const cappedEnd = Math.min(requestedEnd, startLine + MAX_READ_LINES - 1);
      let truncated = cappedEnd < requestedEnd;
      let out = '';
      let outBytes = 0;
      let actualEndLine = startLine - 1;
      for (let lineNo = startLine; lineNo <= cappedEnd; lineNo++) {
        const numbered = `${lineNo}: ${lines[lineNo - 1]}\n`;
        const lineBytes = Buffer.byteLength(numbered, 'utf8');
        if (outBytes + lineBytes > MAX_READ_BYTES) {
          truncated = true;
          break;
        }
        out += numbered;
        outBytes += lineBytes;
        actualEndLine = lineNo;
      }
      return {
        ok: true,
        path: relPath,
        totalLines: lines.length,
        startLine,
        endLine: actualEndLine,
        truncated,
        content: out
      };
    }

    if (name === 'search_files') {
      const query = typeof input.query === 'string' ? input.query : '';
      if (!query) return { ok: false, error: 'query is required' };
      const basePath = resolveSafeWorkspacePath(realRoot, input.path || '.');
      const maxResults = Math.min(200, Math.max(1, Number(input.maxResults) || 50));
      let regex = null;
      if (input.isRegex) {
        try {
          regex = new RegExp(query, 'i');
        } catch (err) {
          return { ok: false, error: `Invalid regex: ${err.message}` };
        }
      }
      const queryLower = query.toLowerCase();
      const matches = [];
      const visitedDirs = new Set();
      let outputBytes = 0;
      let truncated = false;

      const scanFile = filePath => {
        if (truncated) return;
        let st;
        try { st = statSync(filePath); } catch { return; }
        if (!st.isFile() || st.size > MAX_SEARCH_FILE_BYTES) return;
        let buf;
        try { buf = readFileSync(filePath); } catch { return; }
        if (isBinaryBuffer(buf)) return;
        const relPath = relative(realRoot, filePath).replaceAll('\\', '/');
        const lines = buf.toString('utf8').split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const hit = regex ? regex.test(line) : line.toLowerCase().includes(queryLower);
          if (!hit) continue;
          const entry = `${relPath}:${i + 1}: ${line.slice(0, 300)}`;
          if (matches.length >= maxResults || outputBytes + entry.length > MAX_SEARCH_OUTPUT_BYTES) {
            truncated = true;
            return;
          }
          matches.push(entry);
          outputBytes += entry.length;
        }
      };

      const walk = dirPath => {
        if (truncated) return;
        let realDir;
        try { realDir = realpathSync(dirPath); } catch { return; }
        if (visitedDirs.has(realDir)) return;
        visitedDirs.add(realDir);

        let entries;
        try { entries = readdirSync(dirPath, { withFileTypes: true }); } catch { return; }
        entries.sort((a, b) => a.name.localeCompare(b.name));
        for (const entry of entries) {
          if (truncated) return;
          if (DEFAULT_SKIP_DIRS.has(entry.name)) continue;
          const childPath = join(dirPath, entry.name);
          if (entry.isSymbolicLink()) {
            try {
              const resolvedChild = resolveSafeWorkspacePath(realRoot, childPath);
              const st = statSync(resolvedChild);
              if (st.isDirectory()) walk(resolvedChild);
              else if (st.isFile()) scanFile(resolvedChild);
            } catch {
              // Skip symlinks pointing outside workspace.
            }
            continue;
          }
          if (entry.isDirectory()) walk(childPath);
          else if (entry.isFile()) scanFile(childPath);
        }
      };

      const baseStat = statSync(basePath);
      if (baseStat.isDirectory()) walk(basePath);
      else if (baseStat.isFile()) scanFile(basePath);

      return {
        ok: true,
        path: relative(realRoot, basePath).replaceAll('\\', '/') || '.',
        count: matches.length,
        truncated,
        matches
      };
    }

    if (name === 'write_file') {
      if (typeof input.path !== 'string' || !input.path.trim()) {
        return { ok: false, error: 'path is required' };
      }
      if (typeof input.content !== 'string') {
        return { ok: false, error: 'content must be a string' };
      }
      if (Buffer.byteLength(input.content, 'utf8') > MAX_WRITE_BYTES) {
        return { ok: false, error: `content exceeds ${MAX_WRITE_BYTES} byte limit` };
      }
      const targetFile = resolveSafeWorkspacePath(realRoot, input.path);
      if (isBlockedWritePath(realRoot, targetFile)) {
        return { ok: false, code: 'blocked-path', error: 'Writing inside .git is forbidden' };
      }
      let beforeText = '';
      try {
        if (existsSync(targetFile) && statSync(targetFile).isFile()) {
          beforeText = readFileSync(targetFile, 'utf8');
        }
      } catch {}
      const { addedLines, removedLines } = computeLineDiffStats(beforeText, input.content);
      atomicWriteFile(targetFile, input.content, { encoding: 'utf8' });
      const relPath = relative(realRoot, targetFile).replaceAll('\\', '/');
      recordTouchedFile(touchedFiles, relPath, addedLines, removedLines);
      return {
        ok: true,
        path: relPath,
        bytes: Buffer.byteLength(input.content, 'utf8'),
        addedLines,
        removedLines
      };
    }

    if (name === 'edit_file') {
      if (typeof input.path !== 'string' || !input.path.trim()) {
        return { ok: false, error: 'path is required' };
      }
      if (typeof input.target !== 'string' || !input.target) {
        return { ok: false, error: 'target must be a non-empty string' };
      }
      if (typeof input.replacement !== 'string') {
        return { ok: false, error: 'replacement must be a string' };
      }
      const targetFile = resolveSafeWorkspacePath(realRoot, input.path);
      if (isBlockedWritePath(realRoot, targetFile)) {
        return { ok: false, code: 'blocked-path', error: 'Editing inside .git is forbidden' };
      }
      if (!existsSync(targetFile) || !statSync(targetFile).isFile()) {
        return { ok: false, error: 'Target file does not exist' };
      }
      const existing = readFileSync(targetFile, 'utf8');
      const parts = existing.split(input.target);
      const occurrences = parts.length - 1;
      if (occurrences === 0) {
        return { ok: false, error: 'Target text was not found in file' };
      }
      if (occurrences > 1 && !input.replaceAll) {
        return { ok: false, error: `Target text matched ${occurrences} locations; provide more context or set replaceAll=true` };
      }
      const updated = input.replaceAll
        ? parts.join(input.replacement)
        : existing.replace(input.target, () => input.replacement);
      if (Buffer.byteLength(updated, 'utf8') > MAX_WRITE_BYTES) {
        return { ok: false, error: `Resulting file exceeds ${MAX_WRITE_BYTES} byte limit` };
      }
      const { addedLines, removedLines } = computeLineDiffStats(existing, updated);
      atomicWriteFile(targetFile, updated, { encoding: 'utf8' });
      const relPath = relative(realRoot, targetFile).replaceAll('\\', '/');
      recordTouchedFile(touchedFiles, relPath, addedLines, removedLines);
      return {
        ok: true,
        path: relPath,
        replacements: input.replaceAll ? occurrences : 1,
        addedLines,
        removedLines
      };
    }

    if (name === 'run_command') {
      return await runSandboxedCommand({
        workspaceRoot: realRoot,
        command: input.command,
        args: input.args,
        cwd: input.cwd || '.',
        timeoutMs: input.timeoutMs,
        signal
      });
    }

    return { ok: false, error: `Unknown tool: ${name}` };
  } catch (err) {
    if (signal?.aborted) throw getSignalInterruption(signal);
    if (isAbortError(err) || isTimeoutError(err)) throw err;
    return {
      ok: false,
      code: err?.code || 'tool-error',
      error: err?.message || String(err)
    };
  }
}

function normalizeUsage(raw) {
  if (!raw || typeof raw !== 'object') {
    return { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0, totalTokens: 0 };
  }
  const rawInput = Math.max(0, Number(raw.inputTokens ?? raw.input_tokens ?? raw.prompt_tokens ?? 0) || 0);
  const outputTokens = Math.max(0, Number(raw.outputTokens ?? raw.output_tokens ?? raw.completion_tokens ?? 0) || 0);
  const cachedInputTokens = Math.max(0, Number(
    raw.cachedInputTokens
    ?? raw.cached_input_tokens
    ?? raw.cache_read_input_tokens
    ?? 0
  ) || 0);
  const cacheCreationTokens = Math.max(0, Number(
    raw.cacheCreationInputTokens
    ?? raw.cache_creation_input_tokens
    ?? 0
  ) || 0);
  const hasRawAnthropicCacheFields = (
    raw.cache_read_input_tokens !== undefined || raw.cache_creation_input_tokens !== undefined
  ) && raw.prompt_tokens === undefined && raw.inputTokens === undefined;
  const inputExcludesCache = hasRawAnthropicCacheFields || cachedInputTokens > rawInput;
  const inputTokens = inputExcludesCache
    ? (rawInput + cachedInputTokens + cacheCreationTokens)
    : (rawInput + cacheCreationTokens);
  const rawTotal = Math.max(0, Number(raw.totalTokens ?? raw.total_tokens ?? 0) || 0);
  const computedTotal = inputTokens + outputTokens;
  const totalTokens = rawTotal >= computedTotal ? rawTotal : computedTotal;
  return { inputTokens, outputTokens, cachedInputTokens, totalTokens };
}

function addUsage(acc, delta) {
  const a = normalizeUsage(acc);
  const d = normalizeUsage(delta);
  const inputTokens = a.inputTokens + d.inputTokens;
  const outputTokens = a.outputTokens + d.outputTokens;
  const cachedInputTokens = a.cachedInputTokens + d.cachedInputTokens;
  return {
    inputTokens,
    outputTokens,
    cachedInputTokens,
    totalTokens: inputTokens + outputTokens
  };
}

export { estimateModelContextWindow };

function requestedWindow(raw, session) {
  const parsed = parseContextWindowInput(raw);
  if (parsed.ok === false) throw makeCodedError(parsed.code, parsed.error);
  if (parsed.mode !== 'inherit') return parsed.tokens;
  return parseContextWindowInput(session?.requestedContextWindow ?? undefined).tokens ?? null;
}

function checkedWindow(options) {
  const effective = resolveEffectiveContextWindow(options);
  if (effective.ok === false) {
    throw makeCodedError(
      effective.code,
      effective.error || `Requested context window ${effective.requested} exceeds model limit ${effective.hardLimit}`,
      effective
    );
  }
  return effective;
}

function endpointIdentity(...fields) {
  return createHash('sha256').update(JSON.stringify(fields)).digest('hex');
}

function directWindowInfo(resolved, model) {
  return {
    model,
    catalogMeta: resolved?.modelMeta,
    endpoint: endpointIdentity(resolved?.protocol, resolved?.baseUrl, resolved?.provider?.id, resolved?.apiKey)
  };
}

function windowState(info, contextWindow, resumeSession) {
  const requestedContextWindow = requestedWindow(contextWindow, resumeSession);
  const saved = resumeSession?.observedWindow;
  let observedWindow = saved?.model === info.model && saved?.endpoint === info.endpoint ? saved : null;
  let fallback = false;
  const options = () => ({
    ...info,
    requestedContextWindow: fallback ? undefined : requestedContextWindow ?? undefined,
    runtimeObservedWindow: observedWindow?.maxTokens
  });
  const effective = () => checkedWindow(options());
  effective();
  return {
    effective,
    snapshot() {
      const resolved = resolveEffectiveContextWindow(options());
      return resolved.ok ? resolved : checkedWindow({ ...options(), requestedContextWindow: undefined });
    },
    fields: () => ({ requestedContextWindow, observedWindow }),
    observe(raw) {
      if (Number.isSafeInteger(raw) && raw > 0) {
        observedWindow = { model: info.model, endpoint: info.endpoint, maxTokens: raw };
      }
    },
    useNative() { fallback = true; }
  };
}

function findCodexCatalogModel(models, targetModel) {
  if (!Array.isArray(models) || !targetModel) return null;
  const exact = models.find(m => m?.model === targetModel);
  if (exact) return exact;
  const lower = String(targetModel).toLowerCase();
  return models.find(m => typeof m?.model === 'string' && m.model.toLowerCase() === lower) || null;
}

export function computeTelemetrySnapshot({
  lastInputTokens = 0,
  lastCachedTokens = 0,
  maxTokens = 0,
  explicitContextWindow = null,
  effectiveWindow,
  usageSource = lastInputTokens > 0 ? 'measured' : 'unavailable',
  compactionRevision,
  model = '',
  outputTokens = 0,
  generationDurationMs = 0,
  explicitSpeedTps = null
} = {}) {
  const resolvedMax = effectiveWindow?.maxTokens ?? ((typeof explicitContextWindow === 'number' && Number.isFinite(explicitContextWindow) && explicitContextWindow > 0)
    ? Math.floor(explicitContextWindow)
    : ((typeof maxTokens === 'number' && Number.isFinite(maxTokens) && maxTokens > 0)
      ? Math.floor(maxTokens)
      : estimateModelContextWindow(model)));

  const usedTokens = Math.max(0, Math.round(Number(lastInputTokens) || 0));
  const rawCached = Math.max(0, Math.round(Number(lastCachedTokens) || 0));
  const cachedTokens = usedTokens > 0 ? Math.min(usedTokens, rawCached) : 0;
  const newInputTokens = Math.max(0, usedTokens - cachedTokens);
  const usedPercent = resolvedMax > 0 && usedTokens > 0
    ? Math.min(100, Math.round((usedTokens / resolvedMax) * 1000) / 10)
    : 0;
  const cacheHitPercent = usedTokens > 0 && cachedTokens > 0
    ? Math.min(100, Math.round((cachedTokens / usedTokens) * 1000) / 10)
    : 0;

  let speedTps = null;
  if (typeof explicitSpeedTps === 'number' && Number.isFinite(explicitSpeedTps) && explicitSpeedTps > 0) {
    speedTps = Math.round(explicitSpeedTps * 10) / 10;
  } else if (generationDurationMs > 0 && outputTokens > 0) {
    speedTps = Math.round((outputTokens / (generationDurationMs / 1000)) * 10) / 10;
  }

  return {
    contextWindow: {
      usedTokens,
      maxTokens: resolvedMax,
      usedPercent,
      cachedTokens,
      newInputTokens,
      cacheHitPercent: usageSource === 'estimated-after-compaction' ? null : cacheHitPercent,
      maxSource: effectiveWindow?.maxSource ?? (explicitContextWindow || maxTokens ? 'runtime' : 'estimate'),
      limitKind: effectiveWindow?.limitKind ?? 'total',
      usageSource,
      ...(compactionRevision ? { compactionRevision } : {})
    },
    speedTps
  };
}

function normalizeContextWindow(raw, model = '') {
  if (!raw || typeof raw !== 'object') {
    return computeTelemetrySnapshot({ model }).contextWindow;
  }
  const explicitMax = (typeof raw.maxTokens === 'number' && Number.isFinite(raw.maxTokens) && raw.maxTokens > 0)
    ? Math.floor(raw.maxTokens)
    : null;
  return computeTelemetrySnapshot({
    lastInputTokens: Number(raw.usedTokens) || 0,
    lastCachedTokens: Number(raw.cachedTokens) || 0,
    effectiveWindow: explicitMax ? { maxTokens: explicitMax, maxSource: raw.maxSource ?? 'legacy', limitKind: raw.limitKind } : undefined,
    usageSource: raw.usageSource,
    compactionRevision: raw.compactionRevision,
    model
  }).contextWindow;
}

function normalizeSpeedTps(raw) {
  return (typeof raw === 'number' && Number.isFinite(raw) && raw > 0)
    ? Math.round(raw * 10) / 10
    : null;
}

function normalizeTouchedFilesList(rawList) {
  if (!Array.isArray(rawList)) return [];
  const map = new Map();
  for (const item of rawList) {
    if (typeof item === 'string') {
      const p = item.trim();
      if (!p) continue;
      if (!map.has(p)) map.set(p, { path: p, added: 0, removed: 0 });
    } else if (item && typeof item === 'object' && typeof item.path === 'string') {
      const p = item.path.trim();
      if (!p) continue;
      const prev = map.get(p) || { path: p, added: 0, removed: 0 };
      map.set(p, {
        path: p,
        added: prev.added + (Number(item.added ?? item.addedLines ?? 0) || 0),
        removed: prev.removed + (Number(item.removed ?? item.removedLines ?? 0) || 0)
      });
    }
  }
  return [...map.values()];
}

function touchedMapToSummary(touchedMap) {
  const touchedFiles = [];
  let totalAdded = 0;
  let totalRemoved = 0;
  for (const entry of touchedMap.values()) {
    const added = Number(entry.added) || 0;
    const removed = Number(entry.removed) || 0;
    touchedFiles.push({ path: entry.path, added, removed });
    totalAdded += added;
    totalRemoved += removed;
  }
  return { touchedFiles, totalAdded, totalRemoved };
}

function resolveAgentTurnImpl(completeAgentTurnFn, completeTextFn) {
  if (typeof completeAgentTurnFn === 'function') return completeAgentTurnFn;
  if (typeof completeTextFn === 'function') return null;
  return typeof aiProvider.completeAgentTurn === 'function' ? aiProvider.completeAgentTurn : null;
}

function getTurnText(result) {
  if (typeof result === 'string') return result;
  if (typeof result?.text === 'string') return result.text;
  return typeof result?.content === 'string' ? result.content : '';
}

function getTurnFinishReason(result) {
  for (const value of [result?.finishReason, result?.stopReason]) {
    if (typeof value !== 'string') continue;
    const reason = value.trim();
    if (reason) return truncateText(reason, 120);
  }
  return '';
}

function makeEmptyResponseError(finishReason, thinking, outputTokens) {
  let detail = '';
  if (finishReason) {
    detail = ` (stop reason: ${finishReason})`;
  } else if ((typeof thinking === 'string' && thinking.trim()) || outputTokens > 0) {
    detail = ' after generating output or reasoning tokens';
  }
  return makeCodedError('EMPTY_RESPONSE', `Model returned no visible text response${detail}`);
}

function normalizeToolCalls(rawResult) {
  const list = getMessageToolCallList(rawResult);
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (!item || typeof item !== 'object') continue;
    const name = item.name || item.function?.name || '';
    if (!name) continue;
    const providedId = String(item.id || item.call_id || '').trim();
    const id = providedId || `call_${i + 1}`;
    let args = item.arguments ?? item.args ?? item.input ?? item.function?.arguments ?? {};
    if (typeof args === 'string') {
      try { args = JSON.parse(args); } catch { args = {}; }
    }
    if (!args || typeof args !== 'object' || Array.isArray(args)) args = {};
    const thoughtSignature = item.thoughtSignature || item.thought_signature;
    out.push({
      id,
      name: String(name),
      arguments: args,
      ...(!providedId || item.syntheticId === true ? { syntheticId: true } : {}),
      ...(typeof thoughtSignature === 'string' && thoughtSignature ? { thoughtSignature } : {})
    });
  }
  return out;
}

function extractFallbackToolCall(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;
  const fenced = /```json\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fenced ? fenced[1].trim() : (trimmed.startsWith('{') && trimmed.endsWith('}') ? trimmed : '');
  if (!candidate) return null;
  try {
    const parsed = JSON.parse(candidate);
    if (parsed?.tool_call?.name) {
      return [{
        id: `call_${randomBytes(4).toString('hex')}`,
        name: String(parsed.tool_call.name),
        arguments: parsed.tool_call.arguments && typeof parsed.tool_call.arguments === 'object'
          ? parsed.tool_call.arguments
          : {}
      }];
    }
    if (Array.isArray(parsed?.tool_calls) && parsed.tool_calls.length) {
      return normalizeToolCalls({ tool_calls: parsed.tool_calls });
    }
  } catch {
    return null;
  }
  return null;
}

function serializeMessagesForTextFallback(messages) {
  const lines = [];
  for (const msg of messages) {
    if (msg.role === 'user') {
      lines.push(`[USER]\n${msg.content}`);
    } else if (msg.role === 'assistant') {
      const tc = Array.isArray(msg.toolCalls) && msg.toolCalls.length
        ? `\nTool calls: ${JSON.stringify(msg.toolCalls)}`
        : '';
      lines.push(`[ASSISTANT]\n${msg.content || ''}${tc}`);
    } else if (msg.role === 'tool') {
      lines.push(`[TOOL ${msg.name || msg.toolCallId}]\n${msg.content}`);
    }
  }
  return lines.join('\n\n');
}

function sanitizeToolArgsForLog(args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return {};
  const out = {};
  for (const [key, val] of Object.entries(args)) {
    if (typeof val === 'string') {
      out[key] = truncateText(val, MAX_TOOL_ARG_PREVIEW_CHARS);
    } else if (Array.isArray(val)) {
      out[key] = val.slice(0, 50).map(item => (typeof item === 'string' ? truncateText(item, 512) : item));
    } else if (val !== undefined) {
      out[key] = val;
    }
  }
  return out;
}

function formatToolCallRecord(tc, toolResult, durationMs) {
  const ok = Boolean(toolResult?.ok);
  const path = typeof toolResult?.path === 'string'
    ? toolResult.path
    : (typeof tc.arguments?.path === 'string' ? tc.arguments.path : '');
  const added = Number(toolResult?.addedLines) || 0;
  const removed = Number(toolResult?.removedLines) || 0;

  let summary = '';
  let output = '';
  if (!ok) {
    summary = truncateText(toolResult?.error || 'Tool call failed', 200);
    output = truncateText(toolResult?.output || toolResult?.error || '', MAX_TOOL_OUTPUT_PREVIEW_CHARS);
  } else if (tc.name === 'list_dir') {
    const entries = Array.isArray(toolResult.entries) ? toolResult.entries : [];
    summary = `${entries.length} entries in ${path || '.'}`;
    output = truncateText(
      entries.map(e => (e.type === 'dir' ? `${e.name}/` : e.name)).join('\n'),
      MAX_TOOL_OUTPUT_PREVIEW_CHARS
    );
  } else if (tc.name === 'glob_files') {
    const files = Array.isArray(toolResult.files) ? toolResult.files : [];
    summary = `${files.length} files matching ${toolResult.pattern || tc.arguments?.pattern || ''}`;
    output = truncateText(files.join('\n'), MAX_TOOL_OUTPUT_PREVIEW_CHARS);
  } else if (tc.name === 'search_files') {
    const matches = Array.isArray(toolResult.matches) ? toolResult.matches : [];
    summary = `${matches.length} matches for ${truncateText(tc.arguments?.query || '', 80)}`;
    output = truncateText(matches.join('\n'), MAX_TOOL_OUTPUT_PREVIEW_CHARS);
  } else if (tc.name === 'read_file') {
    const range = toolResult.totalLines > 0
      ? `L${toolResult.startLine}-${toolResult.endLine}/${toolResult.totalLines}`
      : 'empty';
    summary = `${path} (${range})`;
    output = truncateText(toolResult.content || '', MAX_TOOL_OUTPUT_PREVIEW_CHARS);
  } else if (tc.name === 'edit_file' || tc.name === 'write_file') {
    summary = `${path} (+${added} -${removed})`;
    output = summary;
  } else if (tc.name === 'run_command') {
    summary = `exit ${toolResult.exitCode ?? 0} (${toolResult.durationMs ?? durationMs}ms)`;
    output = truncateText(toolResult.output || '', MAX_TOOL_OUTPUT_PREVIEW_CHARS);
  } else {
    summary = tc.name;
    output = truncateText(JSON.stringify(toolResult), MAX_TOOL_OUTPUT_PREVIEW_CHARS);
  }

  return {
    id: tc.id,
    name: tc.name,
    args: sanitizeToolArgsForLog(tc.arguments),
    status: ok ? 'completed' : 'failed',
    ok,
    summary,
    output,
    path,
    added,
    removed,
    durationMs: Math.max(0, Number(durationMs) || 0)
  };
}

function normalizeServerToolCallRecords(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return [];
  const out = [];
  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (!item || typeof item !== 'object') continue;
    const name = typeof item.name === 'string' && item.name.trim() ? item.name.trim() : 'web_search';
    const id = String(item.id || `server_tool_${i + 1}`);
    const rawArgs = (item.args && typeof item.args === 'object' && !Array.isArray(item.args))
      ? item.args
      : ((item.arguments && typeof item.arguments === 'object' && !Array.isArray(item.arguments))
        ? item.arguments
        : {});
    const args = sanitizeToolArgsForLog(rawArgs);
    const ok = item.ok !== false;
    const fallbackSummary = typeof args.query === 'string' && args.query.trim() ? args.query.trim() : name;
    const summary = truncateText(
      typeof item.summary === 'string' && item.summary.trim() ? item.summary.trim() : fallbackSummary,
      200
    );
    const output = truncateText(
      typeof item.output === 'string' ? item.output : '',
      MAX_TOOL_OUTPUT_PREVIEW_CHARS
    );
    out.push({
      id,
      name,
      args,
      ok,
      summary,
      output,
      path: '',
      added: 0,
      removed: 0,
      durationMs: Math.max(0, Number(item.durationMs) || 0)
    });
  }
  return out;
}

function isRateLimitOrOverloadError(err, status) {
  const code = Number(status || err?.status || 0);
  if (code === 429 || code === 503) return true;
  const msg = String(err?.message || err || '');
  return /\b(?:429|503)\b|rate[\s-]?limit|too many requests|service unavailable|overloaded/i.test(msg);
}

function isRetryableTurnError(err, { remainingMs = Infinity, deadlineExpired = false } = {}) {
  if (!err || isAbortError(err) || deadlineExpired || remainingMs <= 0) {
    return false;
  }
  if (isTimeoutError(err)) return remainingMs > 15_000;
  const status = Number(err.status) || 0;
  if (status >= 400) return RETRYABLE_HTTP_STATUSES.has(status);
  if (err.code === 'stream-truncated' || err.code === 'stream-incomplete') return true;
  if (RETRYABLE_PROVIDER_CODES.has(String(err.providerCode || '').toLowerCase())) return true;
  return TRANSIENT_TRANSPORT_RE.test(err.code || '')
    || TRANSIENT_TRANSPORT_RE.test(err.transportCode || '')
    || TRANSIENT_TRANSPORT_RE.test(err.cause?.code || '')
    || ((err.code === 'request-failed' || !err.code)
      && TRANSIENT_TRANSPORT_RE.test(String(err.error || err.message || '')));
}

function repairDanglingToolCalls(messages, currentUser) {
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (msg?.role === 'tool') {
      // Results consumed by a paired assistant group are skipped over below.
      messages.splice(i--, 1);
      continue;
    }
    if (msg?.role !== 'assistant') continue;
    const calls = getMessageToolCallList(msg);
    if (!calls.length) continue;
    if (i === messages.length - 1 || (currentUser && messages[i + 1] === currentUser)) {
      messages.splice(i, 1);
      i--;
      continue;
    }
    const results = new Map();
    let end = i + 1;
    while (messages[end]?.role === 'tool') end++;
    // Push in reverse order so pop() consumes repeated IDs in original call order, once per result.
    for (let j = end - 1; j > i; j--) {
      const result = messages[j];
      const id = result.toolCallId ?? result.tool_call_id;
      const stack = results.get(id);
      if (stack) stack.push(result);
      else results.set(id, [result]);
    }
    const ordered = calls.map(tc => results.get(tc.id)?.pop() ?? {
      role: 'tool',
      toolCallId: tc.id,
      name: tc.name || tc.function?.name,
      content: JSON.stringify({ ok: false, error: INTERRUPTED_TOOL_ERROR })
    });
    messages.splice(i + 1, end - i - 1, ...ordered);
    i += ordered.length;
  }
}

function abortableDelay(ms, signal) {
  if (!ms || ms <= 0) return Promise.resolve();
  return new Promise((resolvePromise, rejectPromise) => {
    if (signal?.aborted) {
      rejectPromise(getSignalInterruption(signal));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      rejectPromise(getSignalInterruption(signal));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolvePromise();
    }, ms);
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

function sessionsDirPath(dataDir) {
  return join(dataDir, 'external-workers', 'sessions');
}

function sessionFilePath(dataDir, sessionId) {
  return join(sessionsDirPath(dataDir), `${sessionId}.json`);
}

function liveStatusFilePath(dataDir) {
  return join(dataDir, 'external-workers', 'live-status.json');
}

export function activeContextFilePath(dataDir = defaultDataDir()) {
  return join(dataDir, 'external-workers', 'active-context.json');
}

export function normalizeConversationId(raw) {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim();
  return SAFE_CONVERSATION_ID_RE.test(clean) ? clean : '';
}

function normalizeWorkspacePathForMatch(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/\\/g, '/').replace(/\/+$/, '');
  if (!cleaned) return '';
  return process.platform === 'win32' ? cleaned.toLowerCase() : cleaned;
}

function workspacePathsMatch(a, b) {
  const normA = normalizeWorkspacePathForMatch(a);
  const normB = normalizeWorkspacePathForMatch(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  return normA.startsWith(`${normB}/`) || normB.startsWith(`${normA}/`);
}

function resolveEffectiveAppDataDir({ dataDir = defaultDataDir(), home = homedir(), env = process.env, appDataDir = '' } = {}) {
  const explicit = typeof appDataDir === 'string' ? appDataDir.trim() : '';
  if (explicit) return resolve(explicit);
  const fromEnv = typeof env?.ANTIGRAVITY_APP_DATA_DIR === 'string' ? env.ANTIGRAVITY_APP_DATA_DIR.trim() : '';
  if (fromEnv) return resolve(fromEnv);
  if (typeof dataDir === 'string' && dataDir.trim()) {
    const absData = resolve(dataDir);
    const parent = dirname(absData);
    if (basename(parent).toLowerCase() === 'plugin_data') {
      return dirname(parent);
    }
    const stdData = resolve(defaultDataDir(home));
    const same = process.platform === 'win32'
      ? absData.toLowerCase() === stdData.toLowerCase()
      : absData === stdData;
    if (same) return join(home, '.gemini', 'antigravity');
  }
  return '';
}

export function readActiveConversationContext(dataDir = defaultDataDir()) {
  const filePath = activeContextFilePath(dataDir);
  if (!existsSync(filePath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const windows = Array.isArray(parsed.windows)
      ? parsed.windows
          .filter(w => w && typeof w === 'object')
          .map(w => ({
            targetId: typeof w.targetId === 'string' ? w.targetId : '',
            conversationId: normalizeConversationId(w.conversationId),
            focused: Boolean(w.focused),
            cwd: typeof w.cwd === 'string' ? w.cwd.trim() : '',
            updatedAt: Number(w.updatedAt) || 0
          }))
      : [];
    const runningConversationIds = Array.isArray(parsed.runningConversationIds)
      ? [...new Set(parsed.runningConversationIds.map(normalizeConversationId).filter(Boolean))]
      : [];
    const subagentParents = {};
    if (parsed.subagentParents && typeof parsed.subagentParents === 'object' && !Array.isArray(parsed.subagentParents)) {
      for (const [k, v] of Object.entries(parsed.subagentParents)) {
        const ck = normalizeConversationId(k);
        const cv = normalizeConversationId(v);
        if (ck && cv && ck !== cv) subagentParents[ck] = cv;
      }
    }
    return {
      version: 1,
      updatedAt: Number(parsed.updatedAt) || 0,
      pid: Number.isInteger(parsed.pid) ? parsed.pid : 0,
      activeConversationId: normalizeConversationId(parsed.activeConversationId),
      runningConversationIds,
      subagentParents,
      windows
    };
  } catch {
    return null;
  }
}

export function writeActiveConversationContext(dataDir = defaultDataDir(), context = {}) {
  const rawWindows = Array.isArray(context?.windows) ? context.windows : [];
  const windows = rawWindows
    .filter(w => w && typeof w === 'object')
    .map(w => ({
      targetId: typeof w.targetId === 'string' ? w.targetId : '',
      conversationId: normalizeConversationId(w.conversationId),
      focused: Boolean(w.focused),
      cwd: typeof w.cwd === 'string' ? w.cwd.trim() : '',
      updatedAt: Number(w.updatedAt) || Date.now()
    }))
    .slice(0, 32);
  const runningConversationIds = Array.isArray(context?.runningConversationIds)
    ? [...new Set(context.runningConversationIds.map(normalizeConversationId).filter(Boolean))].slice(0, 64)
    : [];
  const subagentParents = {};
  if (context?.subagentParents && typeof context.subagentParents === 'object' && !Array.isArray(context.subagentParents)) {
    let count = 0;
    for (const [k, v] of Object.entries(context.subagentParents)) {
      if (count >= 128) break;
      const ck = normalizeConversationId(k);
      const cv = normalizeConversationId(v);
      if (ck && cv && ck !== cv) {
        subagentParents[ck] = cv;
        count += 1;
      }
    }
  }
  const activeConversationId = normalizeConversationId(context?.activeConversationId)
    || windows.find(w => w.focused && w.conversationId)?.conversationId
    || windows.find(w => w.conversationId)?.conversationId
    || '';
  atomicWriteJson(activeContextFilePath(dataDir), {
    version: 1,
    updatedAt: Number(context?.updatedAt) || Date.now(),
    pid: Number.isInteger(context?.pid) ? context.pid : process.pid,
    activeConversationId,
    runningConversationIds,
    subagentParents,
    windows
  }, { mode: 0o600, dirMode: 0o700 });
}

function resolveRootConversationId(cid, subagentParents = null) {
  let current = normalizeConversationId(cid);
  if (!current || !subagentParents || typeof subagentParents !== 'object') return current;
  const visited = new Set([current]);
  for (let i = 0; i < 4; i++) {
    const parent = normalizeConversationId(subagentParents[current]);
    if (!parent || visited.has(parent)) break;
    visited.add(parent);
    current = parent;
  }
  return current;
}

function readFreshActiveConversationContext(dataDir, nowMs) {
  const ctx = readActiveConversationContext(dataDir);
  if (!ctx || ctx.updatedAt <= 0 || nowMs - ctx.updatedAt > ACTIVE_CONTEXT_MAX_AGE_MS) return null;
  if (ctx.pid && ctx.pid !== process.pid && !isPidAlive(ctx.pid)) return null;
  return ctx;
}

function resolveImplicitWorkspacePath(cwd, home) {
  if (!isAbsolute(cwd)) return '';
  try {
    const workspace = resolveSafeWorkspacePath(cwd);
    const installedPlugin = join(home, '.gemini', 'config', 'plugins', 'agy-powertools');
    if (isPathInsideRoot(PLUGIN_ROOT, workspace) || isPathInsideRoot(installedPlugin, workspace)) return '';
    return workspace;
  } catch {
    return '';
  }
}

function resolveConversationWorkspaceCwd({ conversationId, dataDir, home, now }) {
  if (!conversationId) return '';
  const ctx = readFreshActiveConversationContext(dataDir, now());
  if (!ctx) return '';

  const rootId = resolveRootConversationId(conversationId, ctx.subagentParents);
  let cwd = '';
  for (const window of ctx.windows) {
    if (resolveRootConversationId(window.conversationId, ctx.subagentParents) !== rootId) continue;
    const workspace = resolveImplicitWorkspacePath(window.cwd, home);
    if (!workspace || (cwd && relative(cwd, workspace) !== '')) return '';
    cwd = workspace;
  }
  return cwd;
}

function makeCwdRequiredResponse() {
  return { ok: false, code: 'cwd-required', error: 'Workspace directory could not be determined safely. Pass an explicit cwd with the absolute path to your project directory.' };
}

function readTailText(filePath, maxBytes = TRANSCRIPT_TAIL_BYTES) {
  let fd = null;
  try {
    const st = statSync(filePath);
    if (!st.isFile() || st.size <= 0) return { text: '', partialStart: false };
    const start = Math.max(0, st.size - maxBytes);
    const len = st.size - start;
    const buf = Buffer.allocUnsafe(len);
    fd = openSync(filePath, 'r');
    const bytesRead = readSync(fd, buf, 0, len, start);
    return {
      text: buf.subarray(0, bytesRead).toString('utf8'),
      partialStart: start > 0
    };
  } catch {
    return { text: '', partialStart: false };
  } finally {
    if (fd !== null) {
      try { closeSync(fd); } catch {}
    }
  }
}

function decodeTranscriptArgValue(value) {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
    || (trimmed.startsWith('{') && trimmed.endsWith('}'))
    || (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      return JSON.parse(trimmed);
    } catch {}
  }
  return value;
}

function extractMatchingExternalToolCall(tc, toolName) {
  if (!tc || typeof tc !== 'object') return null;
  const rawName = String(tc.name || '').trim();
  if (!rawName) return null;
  const targetLower = String(toolName || 'external_worker_run').toLowerCase();
  const rawLower = rawName.toLowerCase();
  const rawArgs = (tc.args && typeof tc.args === 'object' && !Array.isArray(tc.args))
    ? tc.args
    : (typeof tc.args === 'string' ? decodeTranscriptArgValue(tc.args) : null);
  const argsObj = (rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)) ? rawArgs : {};

  if (rawLower === targetLower || rawLower.endsWith(`_${targetLower}`) || rawLower.endsWith(`:${targetLower}`) || rawLower.endsWith(`/${targetLower}`)) {
    const decoded = {};
    for (const [k, v] of Object.entries(argsObj)) decoded[k] = decodeTranscriptArgValue(v);
    return decoded;
  }

  if (rawLower === 'call_mcp_tool' || rawLower.endsWith(':call_mcp_tool') || rawLower.endsWith('_call_mcp_tool')) {
    const nestedTool = String(decodeTranscriptArgValue(argsObj.ToolName ?? argsObj.toolName ?? argsObj.tool_name ?? '') || '').trim().toLowerCase();
    if (nestedTool !== targetLower) return null;
    const nestedRaw = decodeTranscriptArgValue(argsObj.Arguments ?? argsObj.arguments ?? {});
    if (nestedRaw && typeof nestedRaw === 'object' && !Array.isArray(nestedRaw)) {
      const decoded = {};
      for (const [k, v] of Object.entries(nestedRaw)) decoded[k] = decodeTranscriptArgValue(v);
      return decoded;
    }
    return {};
  }

  return null;
}

function matchPromptScore(callPrompt, targetPrompt) {
  const a = typeof callPrompt === 'string' ? callPrompt.trim() : '';
  const b = typeof targetPrompt === 'string' ? targetPrompt.trim() : '';
  if (!a || !b) return 0;
  if (a === b) return 100;
  const prefixLen = Math.min(120, Math.min(a.length, b.length));
  if (prefixLen >= 16 && a.slice(0, prefixLen) === b.slice(0, prefixLen)) return 80;
  return 0;
}

function findParentConversationFromTranscripts({
  appDataDir,
  toolName = 'external_worker_run',
  prompt = '',
  role = '',
  cwd = '',
  sessionId = '',
  subagentParents = null,
  nowMs = Date.now()
}) {
  const empty = { allMatches: [], sidMatches: [], topStrong: [], topAny: [], recentFallbackId: '' };
  if (!appDataDir) return empty;
  const brainDir = join(appDataDir, 'brain');
  if (!existsSync(brainDir)) return empty;

  let entries;
  try {
    entries = readdirSync(brainDir, { withFileTypes: true });
  } catch {
    return empty;
  }

  const candidates = [];
  for (const dirent of entries) {
    if (!dirent.isDirectory()) continue;
    const convId = normalizeConversationId(dirent.name);
    if (!convId) continue;
    const tPath = join(brainDir, convId, '.system_generated', 'logs', 'transcript.jsonl');
    try {
      const st = statSync(tPath);
      if (!st.isFile() || st.size <= 0) continue;
      if (nowMs - st.mtimeMs > TRANSCRIPT_SCAN_MAX_AGE_MS) continue;
      candidates.push({ convId, tPath, mtimeMs: st.mtimeMs });
    } catch {}
  }

  if (!candidates.length) return empty;
  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const topCandidates = candidates.slice(0, MAX_TRANSCRIPT_SCAN_CANDIDATES);

  const cleanRole = typeof role === 'string' ? role.trim() : '';
  const cleanSid = typeof sessionId === 'string' ? sessionId.trim() : '';
  const targetPrompt = typeof prompt === 'string' ? prompt.trim() : '';
  const bestByRoot = new Map();

  for (let ci = 0; ci < topCandidates.length; ci++) {
    const cand = topCandidates[ci];
    const ageMs = Math.max(0, nowMs - cand.mtimeMs);
    const { text, partialStart } = readTailText(cand.tPath, TRANSCRIPT_TAIL_BYTES);
    if (!text) continue;
    const rawLines = text.split('\n');
    if (partialStart && rawLines.length > 1) rawLines.shift();
    const steps = [];
    for (const line of rawLines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const obj = JSON.parse(trimmed);
        if (obj && typeof obj === 'object') steps.push(obj);
      } catch {}
    }
    if (!steps.length) continue;

    const rootId = resolveRootConversationId(cand.convId, subagentParents);
    if (!rootId) continue;

    const minIdx = Math.max(0, steps.length - 16);
    let genericAfterCount = 0;
    for (let i = steps.length - 1; i >= minIdx; i--) {
      const step = steps[i];
      if (step.type === 'GENERIC') {
        genericAfterCount += 1;
        continue;
      }
      if (step.type !== 'PLANNER_RESPONSE') {
        genericAfterCount = 999;
        continue;
      }
      const calls = Array.isArray(step.tool_calls) ? step.tool_calls : [];
      if (!calls.length) {
        genericAfterCount = 999;
        continue;
      }
      const isInFlight = genericAfterCount < calls.length;
      if (!isInFlight && ageMs > TRANSCRIPT_FALLBACK_MAX_AGE_MS) {
        genericAfterCount = 999;
        continue;
      }
      for (const tc of calls) {
        const callArgs = extractMatchingExternalToolCall(tc, toolName);
        if (!callArgs) continue;
        const callPrompt = typeof callArgs.prompt === 'string' ? callArgs.prompt.trim() : '';
        const pScore = matchPromptScore(callPrompt, targetPrompt);
        if (callPrompt && targetPrompt && pScore === 0) continue;
        const callSid = typeof callArgs.sessionId === 'string' ? callArgs.sessionId.trim() : '';
        if (cleanSid && callSid && callSid !== cleanSid) continue;
        const callRole = typeof callArgs.role === 'string' ? callArgs.role.trim() : '';
        if (cleanRole && callRole && callRole !== cleanRole) continue;
        const callCwd = typeof callArgs.cwd === 'string' ? callArgs.cwd.trim() : '';
        if (cwd && callCwd && !workspacePathsMatch(callCwd, cwd)) continue;

        const exactSessionIdMatch = Boolean(cleanSid && callSid === cleanSid);
        const roleMatch = Boolean(cleanRole && callRole === cleanRole);
        const cwdMatch = Boolean(cwd && callCwd && workspacePathsMatch(callCwd, cwd));

        // Score strictly by content signals without file-mtime tie-breaking so
        // concurrent identical requests across conversations are detected as ties.
        let score = 10;
        if (isInFlight) score += 200;
        score += pScore;
        if (exactSessionIdMatch) score += 90;
        if (roleMatch) score += 20;
        if (cwdMatch) score += 25;
        if (score < 50) continue;

        const prev = bestByRoot.get(rootId);
        if (!prev || score > prev.score || (score === prev.score && ageMs < prev.ageMs)) {
          bestByRoot.set(rootId, {
            rootId,
            convId: cand.convId,
            score,
            isInFlight,
            exactSessionIdMatch,
            pScore,
            roleMatch,
            cwdMatch,
            ageMs
          });
        }
      }
      genericAfterCount = 999;
    }
  }

  const allMatches = [...bestByRoot.values()];
  const sidMatches = allMatches.filter(m => m.exactSessionIdMatch);
  const strongInFlight = allMatches.filter(m => m.isInFlight && (m.exactSessionIdMatch || m.pScore >= 80));
  const topStrongScore = strongInFlight.reduce((max, m) => Math.max(max, m.score), 0);
  const topStrong = topStrongScore > 0 ? strongInFlight.filter(m => m.score === topStrongScore) : [];
  const topAnyScore = allMatches.reduce((max, m) => Math.max(max, m.score), 0);
  const topAny = topAnyScore > 0 ? allMatches.filter(m => m.score === topAnyScore) : [];

  let recentFallbackId = '';
  const newest = topCandidates[0];
  if (topStrong.length <= 1 && topAny.length <= 1 && newest && (nowMs - newest.mtimeMs) <= TRANSCRIPT_FALLBACK_MAX_AGE_MS) {
    const second = topCandidates[1];
    const clearlyNewest = !second
      || (nowMs - second.mtimeMs) > TRANSCRIPT_FALLBACK_MAX_AGE_MS
      || (newest.mtimeMs - second.mtimeMs) >= 2000;
    if (clearlyNewest) {
      recentFallbackId = resolveRootConversationId(newest.convId, subagentParents);
    }
  }

  return { allMatches, sidMatches, topStrong, topAny, recentFallbackId };
}

function resolveActiveContextCandidate({ ctx, runningRoots, validWins, cwd, subagentParents, allowActiveIdFallback }) {
  if (!ctx) return { id: '', source: '', ambiguous: false };
  const runningSet = new Set(runningRoots);

  if (runningRoots.length === 1) {
    return { id: runningRoots[0], source: 'single-running', ambiguous: false };
  }
  if (runningRoots.length > 1) {
    if (cwd) {
      const matchingRunningWins = validWins.filter(w => runningSet.has(w.rootId));
      const knownRunningRoots = new Set(matchingRunningWins.filter(w => Boolean(w.cwd)).map(w => w.rootId));
      const cwdMatchedRoots = [...new Set(
        matchingRunningWins.filter(w => workspacePathsMatch(w.cwd, cwd)).map(w => w.rootId)
      )];
      if (knownRunningRoots.size === runningRoots.length && cwdMatchedRoots.length === 1) {
        return { id: cwdMatchedRoots[0], source: 'cwd-running', ambiguous: false };
      }
    }
    return { id: '', source: 'multi-running-ambiguous', ambiguous: true };
  }

  if (cwd) {
    const cwdWins = validWins.filter(w => workspacePathsMatch(w.cwd, cwd));
    const cwdRoots = [...new Set(cwdWins.map(w => w.rootId))];
    if (cwdRoots.length === 1) {
      return { id: cwdRoots[0], source: 'cwd-window', ambiguous: false };
    }
    if (cwdRoots.length > 1) {
      const focusedCwdRoots = [...new Set(cwdWins.filter(w => w.focused).map(w => w.rootId))];
      if (focusedCwdRoots.length === 1) {
        return { id: focusedCwdRoots[0], source: 'focused-cwd-window', ambiguous: false };
      }
      return { id: '', source: 'multi-cwd-window-ambiguous', ambiguous: true };
    }
  }

  const focusedRoots = [...new Set(validWins.filter(w => w.focused).map(w => w.rootId))];
  if (focusedRoots.length === 1) {
    return { id: focusedRoots[0], source: 'focused-window', ambiguous: false };
  }
  const allWinRoots = [...new Set(validWins.map(w => w.rootId))];
  if (allWinRoots.length === 1) {
    return { id: allWinRoots[0], source: 'single-window', ambiguous: false };
  }
  // The host can set activeConversationId from window order when none is focused.
  if (allowActiveIdFallback && ctx.activeConversationId) {
    return { id: resolveRootConversationId(ctx.activeConversationId, subagentParents), source: 'active-id', ambiguous: false };
  }
  return { id: '', source: '', ambiguous: false };
}

export function resolveParentConversationId({
  explicitId = '',
  meta = null,
  toolName = 'external_worker_run',
  prompt = '',
  role = '',
  cwd = '',
  allowActiveIdFallback = true,
  sessionId = '',
  dataDir = defaultDataDir(),
  home = homedir(),
  env = process.env,
  appDataDir = '',
  now = () => Date.now()
} = {}) {
  // Layer 1: Explicit argument or MCP _meta
  const direct = normalizeConversationId(explicitId)
    || normalizeConversationId(meta?.parentConversationId)
    || normalizeConversationId(meta?.conversationId)
    || normalizeConversationId(meta?.cascadeId);
  if (direct) return direct;

  const nowMs = now();
  const ctx = readFreshActiveConversationContext(dataDir, nowMs);
  const subagentParents = ctx?.subagentParents || null;
  const runningRoots = ctx
    ? [...new Set(
        (ctx.runningConversationIds || [])
          .map(id => resolveRootConversationId(id, subagentParents))
          .filter(Boolean)
      )]
    : [];
  const runningSet = new Set(runningRoots);
  const validWins = ctx
    ? (ctx.windows || [])
        .filter(w => Boolean(w.conversationId))
        .map(w => ({ ...w, rootId: resolveRootConversationId(w.conversationId, subagentParents) }))
        .filter(w => Boolean(w.rootId))
        .sort((a, b) => (Number(b.focused) - Number(a.focused)) || (b.updatedAt - a.updatedAt))
    : [];
  const activeCtx = resolveActiveContextCandidate({ ctx, runningRoots, validWins, cwd, subagentParents, allowActiveIdFallback });

  const effectiveAppDataDir = resolveEffectiveAppDataDir({ dataDir, home, env, appDataDir });
  const transcriptMatch = findParentConversationFromTranscripts({
    appDataDir: effectiveAppDataDir,
    toolName,
    prompt,
    role,
    cwd,
    sessionId,
    subagentParents,
    nowMs
  });

  // Layer 2a: Exact unique match corroborated by explicit sessionId
  if (transcriptMatch.sidMatches.length === 1) {
    return transcriptMatch.sidMatches[0].rootId;
  }
  if (transcriptMatch.sidMatches.length > 1) {
    return '';
  }

  // Layer 2b: Concurrent identical in-flight requests across multiple conversations -> return unscoped on tie
  if (transcriptMatch.topStrong.length > 1) {
    const liveTied = ctx ? transcriptMatch.topStrong.filter(m => runningSet.has(m.rootId)) : [];
    if (liveTied.length === 1 && runningRoots.length === 1) {
      return liveTied[0].rootId;
    }
    return '';
  }

  // Layer 2c: Unique in-flight exact tool-call match corroborated by live context or fresh in-flight window
  if (transcriptMatch.topStrong.length === 1) {
    const tm = transcriptMatch.topStrong[0];
    if (!ctx) return tm.rootId;
    if (runningSet.has(tm.rootId)) return tm.rootId;
    if (activeCtx.id && activeCtx.id === tm.rootId) return tm.rootId;
    if (tm.ageMs <= TRANSCRIPT_FALLBACK_MAX_AGE_MS) return tm.rootId;
  }

  // Layer 3: Live Antigravity host active-context snapshot (takes precedence over non-in-flight / fuzzy transcript guessing)
  if (ctx) {
    if (activeCtx.ambiguous) return '';
    if (activeCtx.id) return activeCtx.id;
  }

  // Layer 4: Environment variable fallback
  const fromEnv = normalizeConversationId(env?.ANTIGRAVITY_CONVERSATION_ID)
    || normalizeConversationId(env?.AGY_CONVERSATION_ID);
  if (fromEnv) return resolveRootConversationId(fromEnv, subagentParents);

  // Layer 5: Transcript fallback only when live host context is unavailable and match is unambiguous
  if (!ctx) {
    if (transcriptMatch.topAny.length === 1) {
      return transcriptMatch.topAny[0].rootId;
    }
    if (transcriptMatch.topAny.length > 1) {
      return '';
    }
    if (transcriptMatch.recentFallbackId) {
      return transcriptMatch.recentFallbackId;
    }
  }

  return '';
}

function abortMarkerPath(dataDir, sessionId) {
  return join(dataDir, 'external-workers', 'abort', `${sessionId}.abort`);
}

function readLiveStatusSnapshot(dataDir) {
  const filePath = liveStatusFilePath(dataDir);
  if (!existsSync(filePath)) {
    return { version: 2, updatedAt: 0, active: [], recent: [] };
  }
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
    return {
      version: 2,
      updatedAt: Number(parsed?.updatedAt) || 0,
      active: Array.isArray(parsed?.active) ? parsed.active : [],
      recent: Array.isArray(parsed?.recent) ? parsed.recent : []
    };
  } catch {
    return { version: 2, updatedAt: 0, active: [], recent: [] };
  }
}

function writeLiveStatusSnapshot(dataDir, snapshot) {
  atomicWriteJson(liveStatusFilePath(dataDir), {
    version: 2,
    updatedAt: Date.now(),
    active: snapshot.active,
    recent: snapshot.recent.slice(0, MAX_RECENT_WORKERS)
  }, { mode: 0o600, dirMode: 0o700 });
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

function readSessionRecord(dataDir, sessionId) {
  if (!isValidSessionId(sessionId)) return null;
  const fp = sessionFilePath(dataDir, sessionId);
  if (!existsSync(fp)) return null;
  try {
    const parsed = JSON.parse(readFileSync(fp, 'utf8'));
    return (parsed && typeof parsed === 'object') ? parsed : null;
  } catch {
    return null;
  }
}

function writeSessionRecord(dataDir, sessionId, record) {
  atomicWriteJson(sessionFilePath(dataDir, sessionId), record, { mode: 0o600, dirMode: 0o700 });
}

async function resolveProviderModel(store, ref) {
  if (typeof store?.resolveModelAsync === 'function') {
    return await store.resolveModelAsync(ref);
  }
  return store.resolveModel(ref);
}

function buildNormalizedSessionDetail(raw) {
  const touchedFiles = normalizeTouchedFilesList(raw.touchedFiles);
  let totalAdded = 0;
  let totalRemoved = 0;
  for (const tf of touchedFiles) {
    totalAdded += tf.added;
    totalRemoved += tf.removed;
  }
  const { messages: _ignoredMessages, ...rest } = raw;
  const model = raw.model || raw.resolvedModel || '';
  const backend = raw.backend === 'codex' || String(raw.target || '').startsWith('codex::') ? 'codex' : 'api';
  const turns = Array.isArray(raw.turns) ? raw.turns : [];
  const lastTurn = turns.length > 0 ? turns[turns.length - 1] : null;
  const resolvedError = (typeof rest.error === 'string' && rest.error)
    ? rest.error
    : ((typeof lastTurn?.error === 'string' && lastTurn.error) ? lastTurn.error : '');
  const parentConversationId = normalizeConversationId(raw.parentConversationId);
  return {
    version: 2,
    backend,
    sessionId: raw.sessionId || '',
    ...(parentConversationId ? { parentConversationId } : {}),
    role: raw.role || 'External Worker',
    target: raw.target || '',
    providerName: raw.providerName || (backend === 'codex' ? 'OpenAI Codex' : ''),
    model,
    ...(raw.codexSource ? { codexSource: raw.codexSource } : {}),
    ...(raw.codexThreadId ? { codexThreadId: raw.codexThreadId } : {}),
    ...(raw.transport ? { transport: raw.transport } : {}),
    ...(raw.ephemeral === true ? { ephemeral: true } : {}),
    ...(raw.actualModel ? { actualModel: raw.actualModel } : {}),
    ...(raw.actualReasoningEffort ? { actualReasoningEffort: raw.actualReasoningEffort } : {}),
    ...(raw.rerouted === true ? { rerouted: true } : {}),
    ...(raw.reroutedFrom ? { reroutedFrom: raw.reroutedFrom } : {}),
    ...(raw.compacted === true ? { compacted: true, compactionCount: Number(raw.compactionCount) || 1 } : {}),
    ...(Array.isArray(raw.warnings) && raw.warnings.length > 0 ? { warnings: raw.warnings } : {}),
    ...(raw.activeAction ? { activeAction: raw.activeAction } : {}),
    ...(Number.isFinite(raw.lastEventAt) && raw.lastEventAt > 0 ? { lastEventAt: raw.lastEventAt } : {}),
    ...(raw.lastEventMethod ? { lastEventMethod: raw.lastEventMethod } : {}),
    ...(raw.forkedFromSessionId ? { forkedFromSessionId: raw.forkedFromSessionId } : {}),
    ...(raw.forkedFromThreadId ? { forkedFromThreadId: raw.forkedFromThreadId } : {}),
    ...(raw.isolation ? { isolation: raw.isolation } : {}),
    ...(raw.worktreePath ? { worktreePath: raw.worktreePath } : {}),
    ...(raw.changeAudit ? { changeAudit: raw.changeAudit } : {}),
    ...(raw.reasoningEffort ? { reasoningEffort: raw.reasoningEffort } : {}),
    ...(raw.resumeCommand ? { resumeCommand: raw.resumeCommand } : {}),
    cwd: raw.cwd || '',
    permission: raw.permission || raw.effectivePermission || 'read-only',
    status: raw.status || 'completed',
    phase: raw.phase || raw.status || 'completed',
    step: Number(raw.step) || 0,
    maxSteps: Number(raw.maxSteps) || DEFAULT_MAX_STEPS,
    startedAt: Number(raw.startedAt) || Number(raw.updatedAt) || 0,
    updatedAt: Number(raw.updatedAt) || 0,
    finishedAt: raw.finishedAt ?? null,
    durationMs: Number(raw.durationMs) || 0,
    usage: normalizeUsage(raw.usage),
    contextWindow: normalizeContextWindow(raw.contextWindow, model),
    requestedContextWindow: raw.requestedContextWindow ?? null,
    observedWindow: raw.observedWindow ?? null,
    ...(raw.compactionUsage ? { compactionUsage: raw.compactionUsage, compactions: raw.compactions || [] } : {}),
    speedTps: normalizeSpeedTps(raw.speedTps),
    touchedFiles,
    totalAdded: Number.isFinite(raw.totalAdded) ? raw.totalAdded : totalAdded,
    totalRemoved: Number.isFinite(raw.totalRemoved) ? raw.totalRemoved : totalRemoved,
    turns: turns.map(turn => ({
      ...turn,
      ...(turn?.contextWindow ? { contextWindow: normalizeContextWindow(turn.contextWindow, model) } : {})
    })),
    ...(resolvedError ? { error: resolvedError } : ('error' in rest ? { error: rest.error } : {}))
  };
}

export async function runDirectWorker({
  target,
  prompt,
  role = 'External Worker',
  cwd = process.cwd(),
  permission = 'read-only',
  reasoningEffort = '',
  maxSteps = DEFAULT_MAX_STEPS,
  timeoutMs = DEFAULT_WORKER_TIMEOUT_MS,
  enableProviderWebSearch = true,
  contextWindow,
  maxTokens,
  resolvedProvider,
  summarizeFn,
  sessionId = '',
  forkedFromSessionId = '',
  parentConversationId = '',
  runId = generateSessionId('run'),
  resumeSession = null,
  dataDir = defaultDataDir(),
  providerStore,
  completeAgentTurnFn,
  completeTextFn,
  fetcher,
  home,
  env,
  now = () => Date.now(),
  signal,
  onProgress,
  onSessionUpdate
} = {}) {
  const turnStartedAt = now();
  const deadline = Number.isFinite(timeoutMs) && timeoutMs > 0 ? turnStartedAt + timeoutMs : 0;
  const getRemainingMs = () => {
    if (signal?.aborted) throw getSignalInterruption(signal);
    if (!deadline) return Infinity;
    const remainingMs = deadline - now();
    if (remainingMs <= 0) {
      throw makeCodedError('TIMEOUT', `Direct worker timed out after ${timeoutMs}ms`, { name: 'TimeoutError' });
    }
    return remainingMs;
  };

  const store = providerStore || createAiProvidersStore(dataDir);
  const resolved = resolvedProvider ?? await awaitWithAbort(() => resolveProviderModel(store, target), signal);
  getRemainingMs();
  if (!resolved?.ok) {
    throw makeCodedError(resolved?.code || 'provider-error', resolved?.error || `Failed to resolve model: ${target}`);
  }

  const effectivePermission = resolveEffectivePermission(permission, permission);
  const cleanRequestedEffort = typeof reasoningEffort === 'string' ? reasoningEffort.trim() : '';
  if (cleanRequestedEffort && !isValidReasoningEffort(cleanRequestedEffort)) {
    throw makeCodedError('invalid-reasoning-effort', `Invalid reasoning effort: ${cleanRequestedEffort}`);
  }
  const effectiveEffort = cleanRequestedEffort
    || (typeof resumeSession?.reasoningEffort === 'string' ? resumeSession.reasoningEffort.trim() : '');
  const parsedRef = parseExternalTarget(target);
  const resolvedModel = typeof resolved.model === 'string' && resolved.model.trim()
    ? resolved.model.trim()
    : (parsedRef.model || '');
  const providerName = typeof resolved.provider?.name === 'string' && resolved.provider.name.trim()
    ? resolved.provider.name.trim()
    : (parsedRef.providerId || '');

  const tools = getWorkspaceToolDefinitions(effectivePermission);
  const clampedSteps = Math.min(HARD_MAX_STEPS, Math.max(1, Number(maxSteps) || DEFAULT_MAX_STEPS));
  const resolvedCwd = isAbsolute(cwd) ? cwd : resolve(cwd);
  const realRoot = resolveSafeWorkspacePath(resolvedCwd, '.');
  const activeSessionId = resumeSession?.sessionId
    || ((sessionId && isValidSessionId(sessionId)) ? sessionId : generateSessionId('ext'));
  const effectiveParentConversationId = normalizeConversationId(resumeSession?.parentConversationId)
    || normalizeConversationId(parentConversationId);

  const sessionTouchedMap = new Map();
  for (const tf of normalizeTouchedFilesList(resumeSession?.touchedFiles)) {
    sessionTouchedMap.set(tf.path, { ...tf });
  }
  const turnTouchedMap = new Map();

  const messages = Array.isArray(resumeSession?.messages) ? structuredClone(resumeSession.messages) : [];
  const currentUserMessage = { role: 'user', content: String(prompt ?? '') };
  messages.push(currentUserMessage);

  const priorTurns = Array.isArray(resumeSession?.turns) ? structuredClone(resumeSession.turns) : [];
  const priorDurationMs = priorTurns.reduce((sum, t) => sum + (Number(t?.durationMs) || 0), 0);
  const sessionStartedAt = Number(resumeSession?.startedAt) || turnStartedAt;
  let sessionUsage = normalizeUsage(resumeSession?.usage);
  let turnUsage = normalizeUsage(null);

  let lastContextTokens = Number(resumeSession?.contextWindow?.usedTokens) || 0;
  let lastCachedTokens = Number(resumeSession?.contextWindow?.cachedTokens) || 0;
  const context = windowState(directWindowInfo(resolved, resolvedModel), contextWindow, resumeSession);
  let usageSource = resumeSession?.contextWindow?.usageSource;
  const compactions = Array.isArray(resumeSession?.compactions) ? structuredClone(resumeSession.compactions) : [];
  let compactionUsage = normalizeUsage(resumeSession?.compactionUsage);
  let turnCompactionUsage = normalizeUsage(null);
  let modelGenDurationMs = 0;
  let turnOutputTokens = 0;
  const priorSpeedTps = normalizeSpeedTps(resumeSession?.speedTps);

  const currentTelemetry = () => computeTelemetrySnapshot({
    lastInputTokens: lastContextTokens,
    lastCachedTokens,
    effectiveWindow: context.snapshot(),
    usageSource,
    compactionRevision: compactions.at(-1)?.revision,
    model: resolvedModel,
    outputTokens: turnOutputTokens,
    generationDurationMs: modelGenDurationMs,
    explicitSpeedTps: (turnOutputTokens > 0 && modelGenDurationMs > 0) ? null : priorSpeedTps
  });

  const initialTelemetry = currentTelemetry();
  const currentTurn = {
    id: generateSessionId('turn'),
    runId,
    prompt: String(prompt ?? ''),
    startedAt: turnStartedAt,
    finishedAt: null,
    durationMs: 0,
    status: 'running',
    error: '',
    steps: [],
    finalText: '',
    touchedFiles: [],
    usage: turnUsage,
    compactionUsage: turnCompactionUsage,
    ...context.fields(),
    contextWindow: initialTelemetry.contextWindow,
    speedTps: initialTelemetry.speedTps
  };
  const turns = [...priorTurns, currentTurn];

  const agentTurnImpl = resolveAgentTurnImpl(completeAgentTurnFn, completeTextFn);
  const textImpl = typeof completeTextFn === 'function'
    ? completeTextFn
    : aiProvider.completeText;

  const toolListSummary = tools.map(t => t.name).join(', ');
  const useProviderWebSearch = enableProviderWebSearch !== false;
  const systemPrompt = [
    `You are acting as an external subagent (${role}) working inside workspace: ${realRoot}.`,
    `Effective permission tier: ${effectivePermission}. Available workspace tools: ${toolListSummary}.`,
    'If your model provider exposes a built-in web search tool alongside these local workspace tools, you may use it for up-to-date external information; if web search is unavailable or unsupported, state that clearly rather than fabricating search results.',
    'Never attempt to access paths outside the workspace root.',
    'Prefer targeted file reads (startLine/endLine) and search/glob before editing.',
    'When finished, respond clearly and concisely with findings, changes made, and verification notes.'
  ].join('\n');
  const fallbackSys = [
    systemPrompt,
    'To call a workspace tool, respond ONLY with a JSON block: {"tool_call":{"name":"<tool>","arguments":{...}}}.',
    `Tool schemas: ${JSON.stringify(tools)}`
  ].join('\n');

  let finalText = '';
  let stepsExecuted = 0;
  let truncatedByMaxSteps = false;

  const emit = evt => {
    if (typeof onProgress === 'function') {
      try { onProgress(evt); } catch {}
    }
  };

  let projection;
  const persistSession = (status, phase, errorMsg = '') => {
    const ts = now();
    const turnDur = Math.max(0, ts - turnStartedAt);
    const isTerminal = status !== 'running';
    const telemetry = currentTelemetry();
    currentTurn.status = status;
    currentTurn.error = errorMsg;
    currentTurn.durationMs = turnDur;
    currentTurn.finishedAt = isTerminal ? ts : null;
    currentTurn.usage = turnUsage;
    currentTurn.compactionUsage = turnCompactionUsage;
    Object.assign(currentTurn, context.fields());
    currentTurn.contextWindow = telemetry.contextWindow;
    currentTurn.speedTps = telemetry.speedTps;
    currentTurn.touchedFiles = touchedMapToSummary(turnTouchedMap).touchedFiles;

    const sessionTouch = touchedMapToSummary(sessionTouchedMap);
    const sessionRecord = {
      version: 2,
      backend: 'api',
      sessionId: activeSessionId,
      ...(forkedFromSessionId || resumeSession?.forkedFromSessionId
        ? { forkedFromSessionId: forkedFromSessionId || resumeSession?.forkedFromSessionId }
        : {}),
      ...(effectiveParentConversationId ? { parentConversationId: effectiveParentConversationId } : {}),
      runId,
      role,
      target,
      providerName,
      model: resolvedModel,
      ...(effectiveEffort ? { reasoningEffort: effectiveEffort } : {}),
      cwd: realRoot,
      permission: effectivePermission,
      status,
      phase,
      step: stepsExecuted,
      maxSteps: clampedSteps,
      startedAt: sessionStartedAt,
      updatedAt: ts,
      finishedAt: isTerminal ? ts : null,
      durationMs: priorDurationMs + turnDur,
      usage: sessionUsage,
      ...context.fields(),
      contextWindow: telemetry.contextWindow,
      speedTps: telemetry.speedTps,
      touchedFiles: sessionTouch.touchedFiles,
      totalAdded: sessionTouch.totalAdded,
      totalRemoved: sessionTouch.totalRemoved,
      turns,
      workingContext: projection?.workingContext ?? null,
      compactions,
      compactionUsage,
      messages,
      ...(errorMsg ? { error: errorMsg } : {})
    };
    writeSessionRecord(dataDir, activeSessionId, sessionRecord);
    if (typeof onSessionUpdate === 'function') {
      try { onSessionUpdate(sessionRecord); } catch {}
    }
    return sessionRecord;
  };

  const anthropicDefaultOutputLimit = resolved.protocol === 'anthropic'
    ? aiProvider.resolveAnthropicMaxTokens(undefined, resolvedModel)
    : undefined;
  projection = createContextProjection({
    messages,
    resumeSession,
    repair: view => repairDanglingToolCalls(view, currentUserMessage),
    estimate: view => estimateContextTokens(
      agentTurnImpl && aiProvider.AI_PROTOCOLS.includes(resolved.protocol) && resolved.baseUrl
        ? aiProvider.buildAgentTurnRequest({
            endpoint: resolved,
            model: resolvedModel,
            systemPrompt,
            tools,
            messages: view,
            enableProviderWebSearch: useProviderWebSearch,
            stream: true
          }).init.body
        : { system: fallbackSys, prompt: serializeMessagesForTextFallback(view) }
    ),
    getWindow: context.effective,
    outputTokenLimit: resolved.modelMeta?.outputTokenLimit ?? anthropicDefaultOutputLimit,
    requestedOutputTokens: maxTokens,
    runId,
    now,
    async summarize({ system, prompt: source, maxTokens: summaryMaxTokens }) {
      const remainingMs = getRemainingMs();
      const request = {
        system,
        systemPrompt: system,
        prompt: source,
        messages: [{ role: 'user', content: source }],
        provider: resolved.protocol,
        protocol: resolved.protocol,
        baseUrl: resolved.baseUrl,
        model: resolvedModel,
        apiKey: resolved.apiKey || '',
        signal,
        timeoutMs: Number.isFinite(remainingMs) ? Math.max(1, remainingMs) : 0,
        fetcher,
        home,
        env,
        tools: [],
        enableProviderWebSearch: false,
        stream: false,
        maxTokens: summaryMaxTokens
      };
      const summarizeImpl = summarizeFn || agentTurnImpl || textImpl;
      if (resolved.protocol === 'openai') request.chatOutputTokenField = 'max_completion_tokens';
      let result;
      try {
        result = await awaitWithAbort(() => summarizeImpl(request), signal);
      } catch (err) {
        getRemainingMs();
        throw makeCodedError('CONTEXT_COMPACTION_FAILED', err?.message || 'Context summarization failed');
      }
      getRemainingMs();
      const summary = typeof result === 'string' ? result : result?.text;
      if (result?.ok === false || !summary?.trim()) {
        throw makeCodedError('CONTEXT_COMPACTION_FAILED', result?.error || 'Context summarization returned no text');
      }
      const sumUsage = normalizeUsage(result?.usage, { protocol: resolved.protocol });
      turnCompactionUsage = addUsage(turnCompactionUsage, sumUsage);
      compactionUsage = addUsage(compactionUsage, sumUsage);
      return summary.trim();
    },
    onStart(step) {
      persistSession('running', 'compacting');
      emit({ phase: 'compacting', step, maxSteps: clampedSteps, detail: 'Compacting context' });
    },
    onCommit(_working, record) {
      compactions.push(record);
      lastContextTokens = record.afterEstimate;
      lastCachedTokens = 0;
      usageSource = 'estimated-after-compaction';
      persistSession('running', 'compacting');
      persistSession('running', 'thinking');
      emit({ phase: 'thinking', step: record.step, maxSteps: clampedSteps, detail: 'Context compacted' });
    }
  });

  const runStep = async step => {
    getRemainingMs();
    stepsExecuted = step;
    const stepStartedAt = now();
    const stepRecord = {
      index: step,
      startedAt: stepStartedAt,
      thinkingDurationMs: 0,
      thinking: '',
      text: '',
      toolCalls: []
    };
    let stepPushed = false;
    const ensureStepPushed = () => {
      if (!stepPushed) {
        stepPushed = true;
        currentTurn.steps.push(stepRecord);
      }
    };

    persistSession('running', 'thinking');
    emit({ phase: 'thinking', step, maxSteps: clampedSteps, detail: `Step ${step}/${clampedSteps}: waiting for model` });

    let turnText = '';
    let turnThinking = '';
    let finishReason = '';
    let stepOutputTokens = 0;
    let toolCalls = [];
    let serverToolCalls = [];
    let lastStreamPersistAt = stepStartedAt;
    let firstThinkingAt = 0;
    let lastThinkingAt = 0;
    let trailingPersistTimer;

    const clearStreamPersistTimer = () => {
      clearTimeout(trailingPersistTimer);
      trailingPersistTimer = undefined;
    };
    const flushStreamSnapshot = () => {
      clearStreamPersistTimer();
      if (signal?.aborted) return;
      lastStreamPersistAt = now();
      if (firstThinkingAt > 0 && lastThinkingAt >= firstThinkingAt) {
        stepRecord.thinkingDurationMs = Math.max(1000, lastThinkingAt - firstThinkingAt);
      }
      try {
        persistSession('running', 'thinking');
      } catch {}
    };
    const persistStreamSnapshot = () => {
      ensureStepPushed();
      const delayMs = STREAM_PERSIST_INTERVAL_MS - (now() - lastStreamPersistAt);
      if (delayMs <= 0) flushStreamSnapshot();
      else trailingPersistTimer ??= setTimeout(flushStreamSnapshot, delayMs);
    };

    try {
      let requestView = await projection.prepare(step);
      let overflowRetried = false;
      const maxAttempts = MAX_LLM_TURN_RETRIES + 1;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const remainingMs = getRemainingMs();
        const commonRequest = {
          provider: resolved.protocol,
          protocol: resolved.protocol,
          baseUrl: resolved.baseUrl,
          model: resolvedModel,
          apiKey: resolved.apiKey || '',
          fetcher,
          home,
          env,
          signal,
          timeoutMs: Number.isFinite(remainingMs) ? Math.max(1, remainingMs) : 0,
          firstByteTimeoutMs: Math.min(remainingMs, DEFAULT_FIRST_BYTE_TIMEOUT_MS),
          idleTimeoutMs: Math.min(remainingMs, DEFAULT_TURN_IDLE_TIMEOUT_MS),
          stream: true,
          ...(effectiveEffort ? { reasoningEffort: effectiveEffort } : {}),
          ...(resolved.protocol === 'anthropic'
            ? { maxTokens: requestView.outputReserve }
            : (maxTokens === undefined ? {} : { maxTokens }))
        };

        const llmStartedAt = now();
        let attemptStreaming = true;
        try {
          let turnResult;
          if (agentTurnImpl) {
            turnResult = await agentTurnImpl({
              ...commonRequest,
              system: systemPrompt,
              systemPrompt,
              messages: requestView.messages,
              tools,
              enableProviderWebSearch: useProviderWebSearch,
              onThinkingDelta: (_chunk, fullThinking) => {
                if (!attemptStreaming || signal?.aborted) return;
                const ts = now();
                if (!firstThinkingAt) firstThinkingAt = ts;
                lastThinkingAt = ts;
                stepRecord.thinking = truncateText(String(fullThinking || '').trim(), MAX_THINKING_CHARS);
                persistStreamSnapshot();
              },
              onDelta: (_chunk, fullText) => {
                if (!attemptStreaming || signal?.aborted) return;
                stepRecord.text = truncateText(String(fullText || ''), MAX_STEP_TEXT_CHARS);
                persistStreamSnapshot();
              }
            });
          } else {
            turnResult = await textImpl({
              ...commonRequest,
              system: fallbackSys,
              prompt: serializeMessagesForTextFallback(requestView.messages),
              includeResponseMetadata: true
            });
          }
          getRemainingMs();
          const llmDurationMs = Math.max(0, now() - llmStartedAt);
          if (turnResult?.ok === false) {
            const errCode = turnResult.code || 'provider-error';
            const errMsg = turnResult.error || 'Agent turn failed';
            if (errCode === 'ABORT_ERR') throw createAbortError(errMsg);
            throw makeCodedError(errCode, errMsg, {
              ...(turnResult.name ? { name: turnResult.name } : {}),
              ...(turnResult.status !== undefined ? { status: turnResult.status } : {}),
              ...(turnResult.providerCode !== undefined ? { providerCode: turnResult.providerCode } : {}),
              ...(turnResult.providerParam !== undefined ? { providerParam: turnResult.providerParam } : {}),
              ...(turnResult.transportCode !== undefined ? { transportCode: turnResult.transportCode } : {}),
              ...(turnResult.retryAfterMs !== undefined ? { retryAfterMs: turnResult.retryAfterMs } : {}),
              ...(turnResult.cause !== undefined ? { cause: turnResult.cause } : {})
            });
          }
          turnText = getTurnText(turnResult);
          turnThinking = typeof turnResult?.thinking === 'string' ? turnResult.thinking : '';
          finishReason = getTurnFinishReason(turnResult);
          if (agentTurnImpl) {
            toolCalls = normalizeToolCalls(turnResult);
            serverToolCalls = normalizeServerToolCallRecords(turnResult?.serverToolCalls);
          } else {
            toolCalls = extractFallbackToolCall(turnText) || [];
            if (toolCalls.length) turnText = '';
          }
          context.observe(turnResult?.contextWindow);
          if (turnResult?.usage) {
            const stepUsage = normalizeUsage(turnResult.usage, { protocol: resolved.protocol });
            stepOutputTokens = stepUsage.outputTokens;
            turnUsage = addUsage(turnUsage, stepUsage);
            sessionUsage = addUsage(sessionUsage, stepUsage);
            // Track most recent LLM call's input tokens for real context window occupancy
            if (stepUsage.inputTokens > 0) {
              lastContextTokens = stepUsage.inputTokens;
              lastCachedTokens = Math.min(stepUsage.inputTokens, stepUsage.cachedInputTokens);
              usageSource = 'measured';
              projection.measure(requestView.raw, lastContextTokens);
            }
            if (stepOutputTokens > 0) {
              turnOutputTokens += stepOutputTokens;
              modelGenDurationMs += llmDurationMs;
            }
          }
          context.effective();
          if (turnThinking.trim()) {
            stepRecord.thinkingDurationMs = firstThinkingAt > 0 && lastThinkingAt >= firstThinkingAt
              ? Math.max(1000, lastThinkingAt - firstThinkingAt)
              : Math.max(1000, llmDurationMs);
          }
          break;
        } catch (attemptErr) {
          attemptStreaming = false;
          clearStreamPersistTimer();
          const retryRemainingMs = getRemainingMs();
          if (isContextOverflow(attemptErr)) {
            if (overflowRetried) {
              throw makeCodedError('CONTEXT_UNCOMPACTABLE', 'Model rejected the context after one compression retry');
            }
            overflowRetried = true;
            stepRecord.text = '';
            stepRecord.thinking = '';
            firstThinkingAt = 0;
            lastThinkingAt = 0;
            requestView = await projection.prepare(step, true);
            attempt -= 1;
            continue;
          }
          if (attempt >= maxAttempts || !isRetryableTurnError(attemptErr, { remainingMs: retryRemainingMs })) {
            throw attemptErr;
          }

          stepRecord.text = '';
          stepRecord.thinking = '';
          stepRecord.thinkingDurationMs = 0;
          firstThinkingAt = 0;
          lastThinkingAt = 0;
          lastStreamPersistAt = now();
          if (stepPushed) persistSession('running', 'thinking');

          const retryAfterMs = attemptErr.retryAfterMs;
          const backoffMs = Number.isFinite(retryAfterMs) && retryAfterMs >= 0
            ? retryAfterMs
            : 1500 * 2 ** (attempt - 1);
          emit({
            phase: 'thinking',
            step,
            maxSteps: clampedSteps,
            detail: `Step ${step}/${clampedSteps}: transient error, retrying (${attempt + 1}/${maxAttempts})`
          });
          await abortableDelay(Math.min(backoffMs, getRemainingMs()), signal);
        } finally {
          attemptStreaming = false;
          clearStreamPersistTimer();
        }
      }
    } catch (err) {
      if (stepPushed && !stepRecord.thinking && !stepRecord.text && !stepRecord.toolCalls.length) {
        currentTurn.steps.pop();
      }
      throw err;
    }

    ensureStepPushed();
    stepRecord.thinking = truncateText(turnThinking.trim(), MAX_THINKING_CHARS);
    stepRecord.text = truncateText(turnText, MAX_STEP_TEXT_CHARS);
    if (finishReason) stepRecord.finishReason = finishReason;
    else delete stepRecord.finishReason;
    stepRecord.toolCalls = [...serverToolCalls];

    getRemainingMs();
    if (!toolCalls.length) {
      finalText = turnText.trim();
      if (!finalText) {
        throw makeEmptyResponseError(finishReason, turnThinking, stepOutputTokens);
      }
      currentTurn.finalText = finalText;
      messages.push({ role: 'assistant', content: finalText });
      return true;
    }

    const toolTarget = tc => truncateText(
      tc.arguments?.path || tc.arguments?.pattern || tc.arguments?.command || tc.arguments?.query || '',
      100
    );
    const pendingRecords = toolCalls.map(tc => {
      const record = {
        id: tc.id,
        name: tc.name,
        args: sanitizeToolArgsForLog(tc.arguments),
        status: 'running',
        ok: null,
        summary: toolTarget(tc) || tc.name,
        output: ''
      };
      stepRecord.toolCalls.push(record);
      return record;
    });
    messages.push({
      role: 'assistant',
      content: turnText,
      toolCalls
    });
    // Persist immediately so live UI sees thinking + intermediate assistant text before tools finish.
    persistSession('running', 'tool');

    // Partition consecutive read-only tool calls for parallel Promise.allSettled execution;
    // keep write/exec calls sequential in order for workspace safety.
    const batches = [];
    for (let i = 0; i < toolCalls.length; i++) {
      const tc = toolCalls[i];
      const isReadOnly = READ_ONLY_TOOL_NAMES.has(tc.name);
      const prev = batches[batches.length - 1];
      if (isReadOnly && prev && prev.parallel) {
        prev.items.push({ index: i, tc });
      } else {
        batches.push({ parallel: isReadOnly, items: [{ index: i, tc }] });
      }
    }

    const toolMessages = new Array(toolCalls.length);
    let nextToolMessage = 0;
    const recordToolResult = (index, tc, result, durationMs) => {
      Object.assign(pendingRecords[index], formatToolCallRecord(tc, result, durationMs));
      toolMessages[index] = {
        role: 'tool',
        toolCallId: tc.id,
        tool_call_id: tc.id,
        name: tc.name,
        content: JSON.stringify(result)
      };
      while (toolMessages[nextToolMessage]) {
        messages.push(toolMessages[nextToolMessage++]);
      }
    };

    const runSingleTool = async ({ index, tc }) => {
      getRemainingMs();
      const detailTarget = toolTarget(tc);
      emit({
        phase: 'tool',
        step,
        maxSteps: clampedSteps,
        detail: detailTarget ? `${tc.name}: ${detailTarget}` : tc.name
      });

      const toolStartedAt = now();
      const toolResult = await executeWorkspaceTool({
        name: tc.name,
        args: tc.arguments,
        workspaceRoot: realRoot,
        permission: effectivePermission,
        touchedFiles: turnTouchedMap,
        signal
      });
      const toolDurationMs = Math.max(0, now() - toolStartedAt);

      if (toolResult?.ok && (tc.name === 'write_file' || tc.name === 'edit_file') && toolResult.path) {
        recordTouchedFile(sessionTouchedMap, toolResult.path, toolResult.addedLines, toolResult.removedLines);
      }

      recordToolResult(index, tc, toolResult, toolDurationMs);
      getRemainingMs();
      persistSession('running', 'tool');
    };

    try {
      for (const batch of batches) {
        getRemainingMs();
        if (batch.parallel && batch.items.length > 1) {
          const settled = await Promise.allSettled(batch.items.map(item => runSingleTool(item)));
          const rejected = settled.find(res => res.status === 'rejected');
          if (rejected) throw rejected.reason;
        } else {
          for (const item of batch.items) {
            await runSingleTool(item);
          }
        }
      }
      getRemainingMs();
    } catch (err) {
      for (let i = 0; i < toolCalls.length; i++) {
        if (!toolMessages[i]) {
          recordToolResult(i, toolCalls[i], { ok: false, error: INTERRUPTED_TOOL_ERROR }, 0);
        }
      }
      throw err;
    }

    if (step === clampedSteps) {
      getRemainingMs();
      truncatedByMaxSteps = true;
      finalText = turnText.trim() || `Reached maximum step limit (${clampedSteps}) before final completion.`;
      currentTurn.finalText = finalText;
      return true;
    }
    return false;
  };

  try {
    persistSession('running', 'starting');
    for (let step = 1; step <= clampedSteps; step++) {
      if (await runStep(step)) break;
    }
    getRemainingMs();
    persistSession('completed', 'completed');
    emit({
      phase: 'completed',
      step: stepsExecuted,
      maxSteps: clampedSteps,
      detail: truncatedByMaxSteps ? 'Reached step limit' : 'Completed'
    });
  } catch (err) {
    const failure = signal?.aborted ? getSignalInterruption(signal) : err;
    const status = isAbortError(failure) ? 'aborted' : (isTimeoutError(failure) ? 'timeout' : 'failed');
    persistSession(status, status === 'aborted' ? 'aborted' : 'failed', failure?.message || String(failure));
    throw failure;
  }

  const finalTouch = touchedMapToSummary(sessionTouchedMap);
  const finalTelemetry = currentTelemetry();
  return {
    ok: true,
    backend: 'api',
    sessionId: activeSessionId,
    ...(forkedFromSessionId || resumeSession?.forkedFromSessionId
      ? { forkedFromSessionId: forkedFromSessionId || resumeSession?.forkedFromSessionId }
      : {}),
    ...(effectiveParentConversationId ? { parentConversationId: effectiveParentConversationId } : {}),
    target,
    providerName,
    model: resolvedModel,
    ...(effectiveEffort ? { reasoningEffort: effectiveEffort } : {}),
    role,
    cwd: realRoot,
    permission: effectivePermission,
    text: finalText,
    touchedFiles: finalTouch.touchedFiles,
    totalAdded: finalTouch.totalAdded,
    totalRemoved: finalTouch.totalRemoved,
    usage: sessionUsage,
    turnUsage,
    ...context.fields(),
    compactionUsage,
    contextWindow: finalTelemetry.contextWindow,
    speedTps: finalTelemetry.speedTps,
    steps: stepsExecuted,
    truncatedByMaxSteps,
    durationMs: Math.max(0, now() - turnStartedAt)
  };
}

function runGitSync(args, { cwd, timeoutMs = 4000 } = {}) {
  try {
    const res = spawnSync('git', args, {
      ...(cwd ? { cwd } : {}),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      shell: false,
      timeout: timeoutMs
    });
    if (res.error) return { ok: false, status: -1, stdout: '', stderr: res.error.message || '' };
    return {
      ok: res.status === 0,
      status: typeof res.status === 'number' ? res.status : -1,
      stdout: typeof res.stdout === 'string' ? res.stdout : '',
      stderr: typeof res.stderr === 'string' ? res.stderr : ''
    };
  } catch (err) {
    return { ok: false, status: -1, stdout: '', stderr: err?.message || String(err) };
  }
}

function normalizeAuditRelPath(rawPath, statusPaths) {
  const path = String(rawPath || '');
  const literal = path.replace(/^\.\//, '');
  if (statusPaths?.has(literal)) return literal;
  return path.trim().replaceAll('\\', '/').replace(/^\.\//, '');
}

function parsePorcelainStatusEntries(rawOutput) {
  const map = new Map();
  if (!rawOutput) return map;
  const parts = rawOutput.split('\0');
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i];
    if (!entry || entry.length < 4) continue;
    const statusCode = entry.slice(0, 2);
    // With -z Git supplies the literal repo-relative path, including spaces.
    const filePath = entry.slice(3);
    if (statusCode.includes('R') || statusCode.includes('C')) {
      // Rename/copy emits a second NUL-terminated path token.
      i += 1;
    }
    if (filePath) map.set(filePath, statusCode);
  }
  return map;
}

function readWorkspaceGitState(cwd) {
  const topRes = runGitSync(['-C', cwd, 'rev-parse', '--show-toplevel']);
  if (!topRes.ok || !topRes.stdout.trim()) {
    return { isGitRepo: false, repoRoot: '', head: '', indexHash: '', statusEntries: new Map() };
  }
  const repoRoot = topRes.stdout.trim();
  const headRes = runGitSync(['-C', repoRoot, 'rev-parse', 'HEAD']);
  const head = headRes.ok ? headRes.stdout.trim() : '';
  const cachedRes = runGitSync(['-C', repoRoot, 'diff', '--cached', '--raw']);
  const indexHash = cachedRes.ok
    ? createHash('sha256').update(cachedRes.stdout).digest('hex')
    : '';
  const statusRes = runGitSync(['-C', repoRoot, 'status', '--porcelain', '-z', '--untracked-files=all']);
  const statusEntries = statusRes.ok ? parsePorcelainStatusEntries(statusRes.stdout) : new Map();
  return { isGitRepo: true, repoRoot, head, indexHash, statusEntries };
}

function fingerprintWorkspaceFile(repoRoot, gitPath) {
  let fd;
  try {
    const parent = resolveSafeWorkspacePath(repoRoot, dirname(gitPath));
    const path = join(parent, basename(gitPath));
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) {
      return 'link:' + createHash('sha256').update(readlinkSync(path, { encoding: 'buffer' })).digest('hex');
    }
    if (!stat.isFile()) return null;
    if (stat.size > MAX_AUDIT_FILE_BYTES) return `size:${stat.size}`;

    // Bound the read even if the file grows or is replaced during the snapshot.
    fd = openSync(path, fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW | fsConstants.O_NONBLOCK);
    const buffer = Buffer.allocUnsafe(stat.size);
    let offset = 0;
    while (offset < buffer.length) {
      const count = readSync(fd, buffer, offset, buffer.length - offset, offset);
      if (!count) break;
      offset += count;
    }
    return createHash('sha256').update(buffer.subarray(0, offset)).digest('hex');
  } catch (err) {
    return err?.code === 'ENOENT' || err?.code === 'ENOTDIR' ? 'missing' : null;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

function captureWorkspaceAuditBaseline(cwd) {
  const state = readWorkspaceGitState(cwd);
  const dirtyFileHashes = new Map();
  for (const filePath of state.statusEntries.keys()) {
    dirtyFileHashes.set(filePath, fingerprintWorkspaceFile(state.repoRoot, filePath));
  }
  return { ...state, dirtyFileHashes };
}

function finalizeWorkspaceChangeAudit({ baseline, cwd, isolation = 'none', allowedFiles = null, touchedFiles = [] }) {
  let statusPaths;
  let headChanged = false;
  let indexChanged = false;
  let changedFiles = [];
  let diffStat = '';

  if (baseline?.isGitRepo && baseline.repoRoot) {
    const after = readWorkspaceGitState(cwd);
    headChanged = Boolean(baseline.head && after.head && after.head !== baseline.head);
    indexChanged = Boolean(after.indexHash !== baseline.indexHash);
    const changedSet = new Set();
    statusPaths = new Set([...baseline.statusEntries.keys(), ...after.statusEntries.keys()]);
    for (const filePath of statusPaths) {
      if (baseline.statusEntries.get(filePath) !== after.statusEntries.get(filePath)) {
        changedSet.add(filePath);
        continue;
      }
      const beforeHash = baseline.dirtyFileHashes.get(filePath);
      if (beforeHash == null) continue;
      const afterHash = fingerprintWorkspaceFile(baseline.repoRoot, filePath);
      if (afterHash !== null && beforeHash !== afterHash) changedSet.add(filePath);
    }
    for (const tf of normalizeTouchedFilesList(touchedFiles)) {
      if (tf.path) changedSet.add(normalizeAuditRelPath(tf.path, statusPaths));
    }
    changedFiles = [...changedSet].sort((a, b) => a.localeCompare(b));
    if (changedFiles.length > 0) {
      const statRes = runGitSync(['-C', baseline.repoRoot, 'diff', '--stat']);
      if (statRes.ok && statRes.stdout.trim()) {
        diffStat = truncateText(statRes.stdout.trim(), 2000);
      }
    }
  } else {
    changedFiles = normalizeTouchedFilesList(touchedFiles)
      .map(tf => normalizeAuditRelPath(tf.path))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }

  const allowedSet = new Set((Array.isArray(allowedFiles) ? allowedFiles : [])
    .map(filePath => normalizeAuditRelPath(filePath, statusPaths))
    .filter(Boolean));
  const outOfScopeFiles = allowedSet.size > 0
    ? changedFiles.filter(f => !allowedSet.has(f))
    : [];
  const reasons = [];
  if (headChanged) reasons.push('Git HEAD changed during worker execution');
  if (indexChanged) reasons.push('Git staging area changed during worker execution');
  if (outOfScopeFiles.length > 0) {
    reasons.push(`Files modified outside allowedFiles: ${outOfScopeFiles.join(', ')}`);
  }

  return {
    isGitRepo: Boolean(baseline?.isGitRepo),
    isolation,
    headChanged,
    indexChanged,
    changedFiles,
    outOfScopeFiles,
    ...(diffStat ? { diffStat } : {}),
    passed: reasons.length === 0,
    reasons
  };
}

function worktreesRootPath(dataDir) {
  return join(dataDir, 'external-workers', 'worktrees');
}

function pruneStaleDetachedWorktrees(dataDir, activeSessionIds = new Set(), maxAgeMs = 24 * 60 * 60 * 1000, nowMs = Date.now()) {
  const root = worktreesRootPath(dataDir);
  if (!existsSync(root)) return;
  let entries;
  try {
    entries = readdirSync(root, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (activeSessionIds.has(entry.name)) continue;
    const wtDir = join(root, entry.name);
    let mtimeMs = 0;
    try {
      mtimeMs = statSync(wtDir).mtimeMs;
    } catch {
      continue;
    }
    if (nowMs - mtimeMs < maxAgeMs) continue;
    const commonDirRes = runGitSync(['-C', wtDir, 'rev-parse', '--git-common-dir']);
    if (commonDirRes.ok && commonDirRes.stdout.trim()) {
      const repoGitDir = resolve(wtDir, commonDirRes.stdout.trim());
      runGitSync(['--git-dir', repoGitDir, 'worktree', 'remove', '--force', wtDir]);
    }
    try { rmSync(wtDir, { recursive: true, force: true }); } catch {}
  }
}

function createDetachedWorktree({ dataDir, cwd, sessionId }) {
  const topRes = runGitSync(['-C', cwd, 'rev-parse', '--show-toplevel']);
  if (!topRes.ok || !topRes.stdout.trim()) {
    throw makeCodedError('git-repo-required', 'isolation="worktree" requires a Git repository');
  }
  let realRepoRoot;
  let realCwd;
  try {
    realRepoRoot = realpathSync(topRes.stdout.trim());
    realCwd = realpathSync(cwd);
  } catch {
    realRepoRoot = resolve(topRes.stdout.trim());
    realCwd = resolve(cwd);
  }
  const relSubdir = relative(realRepoRoot, realCwd);
  const wtRoot = worktreesRootPath(dataDir);
  mkdirSync(wtRoot, { recursive: true, mode: 0o700 });
  const wtDir = join(wtRoot, sessionId);
  if (existsSync(wtDir)) {
    try { rmSync(wtDir, { recursive: true, force: true }); } catch {}
  }
  const addRes = runGitSync(['-C', realRepoRoot, 'worktree', 'add', '--detach', wtDir, 'HEAD'], { timeoutMs: 30_000 });
  if (!addRes.ok) {
    throw makeCodedError('worktree-create-failed', `Failed to create detached worktree: ${addRes.stderr.trim() || 'git worktree add failed'}`);
  }
  const mappedCwd = (relSubdir && !relSubdir.startsWith('..') && !isAbsolute(relSubdir))
    ? join(wtDir, relSubdir)
    : wtDir;
  return {
    repoRoot: realRepoRoot,
    worktreeDir: wtDir,
    mappedCwd
  };
}

function removeDetachedWorktree(repoRoot, worktreeDir) {
  // Let Git verify that the worktree is still clean at removal time.
  return runGitSync(['-C', repoRoot, 'worktree', 'remove', worktreeDir], { timeoutMs: 10_000 }).ok;
}

function validateCodexCatalogSelection({ codexInfo, parsedTarget, effort = '', enforce = false }) {
  if (!enforce || !codexInfo || !Array.isArray(codexInfo.models) || codexInfo.models.length === 0) {
    return;
  }
  const availableSlugs = codexInfo.models
    .map(m => (typeof m?.model === 'string' ? m.model.trim() : ''))
    .filter(Boolean);
  if (availableSlugs.length === 0) return;

  let matchedModel = null;
  if (parsedTarget && !parsedTarget.isDefault && parsedTarget.model) {
    matchedModel = codexInfo.models.find(m => String(m?.model || '').trim() === parsedTarget.model) || null;
    if (!matchedModel) {
      throw makeCodedError(
        'codex-model-not-configured',
        `Codex model "${parsedTarget.model}" is not in local configured Codex models (${availableSlugs.join(', ')})`,
        { availableModels: availableSlugs }
      );
    }
  } else {
    const defSlug = typeof codexInfo.defaultModel === 'string' ? codexInfo.defaultModel.trim() : '';
    matchedModel = (defSlug ? codexInfo.models.find(m => String(m?.model || '').trim() === defSlug) : null)
      || codexInfo.models.find(m => m?.isDefault)
      || codexInfo.models[0]
      || null;
  }

  const cleanEffort = typeof effort === 'string' ? effort.trim() : '';
  if (cleanEffort && matchedModel && Array.isArray(matchedModel.supportedReasoningEfforts) && matchedModel.supportedReasoningEfforts.length > 0) {
    const supported = matchedModel.supportedReasoningEfforts
      .map(item => (typeof item === 'string' ? item.trim() : String(item?.reasoningEffort || '').trim()))
      .filter(Boolean);
    if (supported.length > 0 && !supported.includes(cleanEffort)) {
      throw makeCodedError(
        'codex-effort-not-supported',
        `Reasoning effort "${cleanEffort}" is not supported by Codex model "${matchedModel.model}" (supported: ${supported.join(', ')})`,
        { model: matchedModel.model, supportedEfforts: supported }
      );
    }
  }
}

export async function runCodexWorker({
  target,
  parsedTarget,
  prompt,
  role = 'External Worker',
  cwd = process.cwd(),
  permission = 'read-only',
  reasoningEffort = '',
  timeoutMs = DEFAULT_WORKER_TIMEOUT_MS,
  idleTimeoutMs,
  sessionId = '',
  forkFromThreadId = '',
  forkedFromSessionId = '',
  ephemeral = false,
  disableExtras = false,
  strictModel = false,
  outputSchema = null,
  enforceConfiguredCatalog = false,
  parentConversationId = '',
  resumeSession = null,
  dataDir = defaultDataDir(),
  listCodexModelsFn = listCodexModels,
  runCodexExecFn,
  runCodexTurnFn,
  home = homedir(),
  env = process.env,
  now = () => Date.now(),
  signal,
  onProgress,
  onSessionUpdate
} = {}) {
  const turnStartedAt = now();
  const parsed = parsedTarget || parseExternalTarget(target);
  if (parsed.kind !== 'codex') {
    throw makeCodedError('invalid-target', `Not a Codex target: ${target}`);
  }

  const codexInfo = await listCodexModelsFn({ home, env });
  if (!codexInfo?.available || !codexInfo?.path) {
    throw makeCodedError('codex-unavailable', 'OpenAI Codex CLI or Desktop app is not installed or unavailable.');
  }

  const effectivePermission = resolveEffectivePermission(permission, permission);
  const resolvedCwd = isAbsolute(cwd) ? cwd : resolve(cwd);
  const realRoot = resolveSafeWorkspacePath(resolvedCwd, '.');
  const activeSessionId = resumeSession?.sessionId
    || ((sessionId && isValidSessionId(sessionId)) ? sessionId : generateSessionId('codex'));
  const effectiveParentConversationId = normalizeConversationId(resumeSession?.parentConversationId)
    || normalizeConversationId(parentConversationId);

  // For codex::default, omit -m so Codex follows its own config.toml; for codex::<slug>, pass EXACT case-sensitive slug
  const cliModel = parsed.isDefault ? '' : parsed.model;
  let displayModel = parsed.isDefault
    ? (codexInfo.defaultModel || resumeSession?.model || 'Codex')
    : parsed.model;
  const providerName = 'OpenAI Codex';
  const codexSource = codexInfo.source || resumeSession?.codexSource || '';

  const cleanRequestedEffort = typeof reasoningEffort === 'string' ? reasoningEffort.trim() : '';
  if (cleanRequestedEffort && !isValidReasoningEffort(cleanRequestedEffort)) {
    throw makeCodedError('invalid-reasoning-effort', `Invalid reasoning effort: ${cleanRequestedEffort}`);
  }
  const effectiveEffort = cleanRequestedEffort || (typeof resumeSession?.reasoningEffort === 'string' ? resumeSession.reasoningEffort.trim() : '');

  validateCodexCatalogSelection({
    codexInfo,
    parsedTarget: parsed,
    effort: effectiveEffort,
    enforce: Boolean(enforceConfiguredCatalog)
  });

  const effectiveCatalogModel = cliModel || codexInfo.defaultModel;
  const catalogMatch = findCodexCatalogModel(codexInfo.models, effectiveCatalogModel);
  const usesDefaultModel = parsed.isDefault
    || !codexInfo.defaultModel
    || effectiveCatalogModel.toLowerCase() === codexInfo.defaultModel.toLowerCase();
  let explicitContextWindow = (typeof catalogMatch?.contextWindow === 'number' && catalogMatch.contextWindow > 0)
    ? catalogMatch.contextWindow
    : ((typeof resumeSession?.contextWindow?.maxTokens === 'number' && resumeSession.contextWindow.maxTokens > 0)
      ? resumeSession.contextWindow.maxTokens
      : ((usesDefaultModel && typeof codexInfo.defaultContextWindow === 'number' && codexInfo.defaultContextWindow > 0)
        ? codexInfo.defaultContextWindow
        : null));

  const cleanForkThreadId = typeof forkFromThreadId === 'string' ? forkFromThreadId.trim() : '';
  let codexThreadId = cleanForkThreadId
    ? ''
    : (typeof resumeSession?.codexThreadId === 'string' ? resumeSession.codexThreadId.trim() : '');
  let resumeCommand = (!ephemeral && !cleanForkThreadId && typeof resumeSession?.resumeCommand === 'string')
    ? resumeSession.resumeCommand
    : '';
  if (!ephemeral && codexThreadId && !resumeCommand) {
    resumeCommand = buildCodexResumeCommand({
      binPath: codexInfo.path,
      fromPath: Boolean(codexInfo.fromPath),
      sessionId: codexThreadId
    });
  }

  let transport = 'app-server';
  let actualModel = '';
  let actualReasoningEffort = effectiveEffort;
  let rerouted = false;
  let reroutedFrom = '';
  let compacted = Boolean(resumeSession?.compacted);
  let compactionCount = Number(resumeSession?.compactionCount) || 0;
  let activeAction = '';
  let lastEventAt = turnStartedAt;
  let lastEventMethod = 'starting';
  let warnings = [];
  let firstRequestCacheHitRate = null;
  const effectiveForkedFromSessionId = forkedFromSessionId || resumeSession?.forkedFromSessionId || '';
  const effectiveForkedFromThreadId = cleanForkThreadId || resumeSession?.forkedFromThreadId || '';

  const baseSessionTouched = normalizeTouchedFilesList(resumeSession?.touchedFiles);
  let turnTouchedFiles = [];
  const mergeTouchedSummary = () => {
    const map = new Map();
    for (const tf of baseSessionTouched) {
      map.set(tf.path, { ...tf });
    }
    for (const tf of turnTouchedFiles) {
      const prev = map.get(tf.path) || { path: tf.path, added: 0, removed: 0 };
      map.set(tf.path, {
        path: tf.path,
        added: prev.added + (Number(tf.added) || 0),
        removed: prev.removed + (Number(tf.removed) || 0)
      });
    }
    return touchedMapToSummary(map);
  };

  const priorTurns = Array.isArray(resumeSession?.turns) ? structuredClone(resumeSession.turns) : [];
  const priorDurationMs = priorTurns.reduce((sum, t) => sum + (Number(t?.durationMs) || 0), 0);
  const sessionStartedAt = Number(resumeSession?.startedAt) || turnStartedAt;
  const priorUsage = normalizeUsage(resumeSession?.usage);
  let turnUsage = normalizeUsage(null);
  let sessionUsage = priorUsage;

  let lastContextTokens = Number(resumeSession?.contextWindow?.usedTokens) || 0;
  let lastCachedTokens = Number(resumeSession?.contextWindow?.cachedTokens) || 0;
  let codexContextWindow = null;
  let currentSpeedTps = normalizeSpeedTps(resumeSession?.speedTps);

  const applyCodexContextTelemetry = payload => {
    if (!payload || typeof payload !== 'object') return;
    const cwObj = (payload.codexContextWindow && typeof payload.codexContextWindow === 'object')
      ? payload.codexContextWindow
      : ((payload.contextWindow && typeof payload.contextWindow === 'object')
        ? payload.contextWindow
        : null);
    if (cwObj) {
      if (typeof cwObj.maxTokens === 'number' && Number.isFinite(cwObj.maxTokens) && cwObj.maxTokens > 0) {
        explicitContextWindow = Math.floor(cwObj.maxTokens);
      }
      const used = Math.max(0, Math.round(Number(cwObj.usedTokens) || 0));
      const cached = Math.max(0, Math.round(Number(cwObj.cachedTokens) || 0));
      if (used > 0) {
        lastContextTokens = used;
        lastCachedTokens = Math.min(used, cached);
      }
      const hasCwMax = typeof cwObj.maxTokens === 'number' && Number.isFinite(cwObj.maxTokens) && cwObj.maxTokens > 0;
      codexContextWindow = normalizeContextWindow({
        ...cwObj,
        ...(hasCwMax
          ? { maxSource: cwObj.maxSource ?? 'runtime' }
          : (explicitContextWindow ? { maxTokens: explicitContextWindow, maxSource: cwObj.maxSource ?? 'runtime' } : {}))
      }, displayModel);
      return;
    }

    if (typeof payload.contextWindow === 'number' && Number.isFinite(payload.contextWindow) && payload.contextWindow > 0) {
      explicitContextWindow = Math.floor(payload.contextWindow);
    }
    if (typeof payload.lastInputTokens === 'number' && payload.lastInputTokens > 0) {
      lastContextTokens = Math.round(payload.lastInputTokens);
      lastCachedTokens = Math.max(0, Math.round(Number(payload.lastCachedTokens) || 0));
      codexContextWindow = null;
    }
  };

  const computeCurrentTelemetry = () => {
    const base = computeTelemetrySnapshot({
      lastInputTokens: lastContextTokens,
      lastCachedTokens,
      explicitContextWindow,
      model: displayModel,
      outputTokens: turnUsage.outputTokens,
      generationDurationMs: Math.max(0, now() - turnStartedAt),
      explicitSpeedTps: currentSpeedTps
    });
    if (codexContextWindow) {
      return {
        contextWindow: { ...codexContextWindow },
        speedTps: base.speedTps
      };
    }
    return base;
  };

  const initTelemetry = computeCurrentTelemetry();
  const currentTurn = {
    id: generateSessionId('turn'),
    prompt: String(prompt ?? ''),
    startedAt: turnStartedAt,
    finishedAt: null,
    durationMs: 0,
    status: 'running',
    error: '',
    steps: [],
    finalText: '',
    touchedFiles: [],
    usage: turnUsage,
    contextWindow: initTelemetry.contextWindow,
    speedTps: initTelemetry.speedTps
  };
  const turns = [...priorTurns, currentTurn];

  const emit = evt => {
    if (typeof onProgress === 'function') {
      try { onProgress(evt); } catch {}
    }
  };

  const persistSession = (status, phase, errorMsg = '') => {
    const ts = now();
    const turnDur = Math.max(0, ts - turnStartedAt);
    const isTerminal = status !== 'running';
    const telemetry = computeCurrentTelemetry();
    const sessionTouch = mergeTouchedSummary();

    currentTurn.status = status;
    currentTurn.error = errorMsg;
    currentTurn.durationMs = turnDur;
    currentTurn.finishedAt = isTerminal ? ts : null;
    currentTurn.usage = turnUsage;
    currentTurn.contextWindow = telemetry.contextWindow;
    currentTurn.speedTps = telemetry.speedTps;
    currentTurn.touchedFiles = turnTouchedFiles;

    const sessionRecord = {
      version: 2,
      backend: 'codex',
      transport,
      sessionId: activeSessionId,
      ...(ephemeral ? { ephemeral: true } : {}),
      ...(effectiveForkedFromSessionId ? { forkedFromSessionId: effectiveForkedFromSessionId } : {}),
      ...(effectiveForkedFromThreadId ? { forkedFromThreadId: effectiveForkedFromThreadId } : {}),
      ...(effectiveParentConversationId ? { parentConversationId: effectiveParentConversationId } : {}),
      role,
      target: parsed.canonical,
      providerName,
      model: actualModel || displayModel,
      ...(actualModel ? { actualModel } : {}),
      ...(actualReasoningEffort ? { actualReasoningEffort } : {}),
      ...(rerouted ? { rerouted: true, ...(reroutedFrom ? { reroutedFrom } : {}) } : {}),
      ...(compacted ? { compacted: true, compactionCount: Math.max(1, compactionCount) } : {}),
      ...(warnings.length > 0 ? { warnings: [...warnings] } : {}),
      ...(firstRequestCacheHitRate !== null ? { firstRequestCacheHitRate } : {}),
      codexSource,
      codexThreadId,
      reasoningEffort: actualReasoningEffort || effectiveEffort,
      resumeCommand: ephemeral ? '' : resumeCommand,
      cwd: realRoot,
      permission: effectivePermission,
      status,
      phase,
      ...(activeAction ? { activeAction } : {}),
      lastEventAt,
      lastEventMethod,
      step: currentTurn.steps.length,
      maxSteps: 0,
      startedAt: sessionStartedAt,
      updatedAt: ts,
      finishedAt: isTerminal ? ts : null,
      durationMs: priorDurationMs + turnDur,
      usage: sessionUsage,
      contextWindow: telemetry.contextWindow,
      speedTps: telemetry.speedTps,
      touchedFiles: sessionTouch.touchedFiles,
      totalAdded: sessionTouch.totalAdded,
      totalRemoved: sessionTouch.totalRemoved,
      turns,
      ...(errorMsg ? { error: errorMsg } : {})
    };
    writeSessionRecord(dataDir, activeSessionId, sessionRecord);
    if (typeof onSessionUpdate === 'function') {
      try { onSessionUpdate(sessionRecord); } catch {}
    }
    return sessionRecord;
  };

  persistSession('running', 'starting');
  emit({ phase: 'starting', step: 0, detail: `Starting OpenAI Codex (${displayModel})` });

  const codexRunner = typeof runCodexTurnFn === 'function'
    ? runCodexTurnFn
    : (typeof runCodexExecFn === 'function' ? runCodexExecFn : runCodexTurn);

  try {
    const result = await codexRunner({
      binPath: codexInfo.path,
      fromPath: Boolean(codexInfo.fromPath),
      prompt,
      cwd: realRoot,
      permission: effectivePermission,
      model: cliModel,
      reasoningEffort: effectiveEffort,
      sessionId: codexThreadId,
      ...(cleanForkThreadId ? { forkFromThreadId: cleanForkThreadId } : {}),
      ephemeral: Boolean(ephemeral),
      disableExtras: Boolean(disableExtras),
      strictModel: Boolean(strictModel),
      ...(outputSchema !== null && outputSchema !== undefined ? { outputSchema } : {}),
      timeoutMs,
      ...(idleTimeoutMs !== undefined ? { idleTimeoutMs } : {}),
      signal,
      home,
      env,
      now,
      onStepUpdate: snap => {
        if (snap.transport) transport = snap.transport;
        if (snap.threadId) codexThreadId = snap.threadId;
        if (!ephemeral && snap.resumeCommand) resumeCommand = snap.resumeCommand;
        if (snap.actualModel) {
          actualModel = snap.actualModel;
          if (parsed.isDefault) displayModel = snap.actualModel;
        }
        if (snap.actualReasoningEffort) actualReasoningEffort = snap.actualReasoningEffort;
        if (snap.rerouted) rerouted = true;
        if (snap.reroutedFrom) reroutedFrom = snap.reroutedFrom;
        if (snap.compacted) compacted = true;
        if (Number.isFinite(snap.compactionCount) && snap.compactionCount > compactionCount) {
          compactionCount = snap.compactionCount;
        }
        if (Array.isArray(snap.warnings)) warnings = [...snap.warnings];
        if (typeof snap.activeAction === 'string') activeAction = snap.activeAction;
        if (Number.isFinite(snap.lastEventAt) && snap.lastEventAt > 0) lastEventAt = snap.lastEventAt;
        if (typeof snap.lastEventMethod === 'string' && snap.lastEventMethod) lastEventMethod = snap.lastEventMethod;
        if (snap.firstRequestCacheHitRate !== undefined && snap.firstRequestCacheHitRate !== null) {
          firstRequestCacheHitRate = snap.firstRequestCacheHitRate;
        }
        if (Array.isArray(snap.steps)) currentTurn.steps = snap.steps;
        if (typeof snap.finalText === 'string' && snap.finalText) currentTurn.finalText = snap.finalText;
        if (Array.isArray(snap.touchedFiles)) turnTouchedFiles = normalizeTouchedFilesList(snap.touchedFiles);
        if (snap.usage) {
          turnUsage = normalizeUsage(snap.usage);
          sessionUsage = addUsage(priorUsage, turnUsage);
        }
        applyCodexContextTelemetry(snap);
        if (typeof snap.speedTps === 'number' && Number.isFinite(snap.speedTps) && snap.speedTps > 0) {
          currentSpeedTps = snap.speedTps;
        }
        const livePhase = snap.phase === 'completed' ? 'thinking' : (snap.phase || 'thinking');
        persistSession('running', livePhase);
        emit({
          phase: livePhase,
          step: currentTurn.steps.length,
          detail: activeAction || snap.eventType || livePhase,
          activeAction,
          lastEventAt,
          lastEventMethod,
          ...(snap.stalled === true ? {
            stalled: true,
            silentMs: Number(snap.silentMs) || 0,
            stallWarning: typeof snap.stallWarning === 'string' ? snap.stallWarning : ''
          } : { stalled: false })
        });
      }
    });

    if (result.transport) transport = result.transport;
    if (result.threadId) codexThreadId = result.threadId;
    if (result.actualModel) {
      actualModel = result.actualModel;
      if (parsed.isDefault) displayModel = result.actualModel;
    }
    if (result.actualReasoningEffort) actualReasoningEffort = result.actualReasoningEffort;
    if (result.rerouted) rerouted = true;
    if (result.reroutedFrom) reroutedFrom = result.reroutedFrom;
    if (result.compacted) compacted = true;
    if (Number.isFinite(result.compactionCount) && result.compactionCount > compactionCount) {
      compactionCount = result.compactionCount;
    }
    if (Array.isArray(result.warnings)) warnings = [...result.warnings];
    if (Number.isFinite(result.lastEventAt) && result.lastEventAt > 0) lastEventAt = result.lastEventAt;
    if (typeof result.lastEventMethod === 'string' && result.lastEventMethod) lastEventMethod = result.lastEventMethod;
    if (result.firstRequestCacheHitRate !== undefined && result.firstRequestCacheHitRate !== null) {
      firstRequestCacheHitRate = result.firstRequestCacheHitRate;
    }
    activeAction = '';
    if (ephemeral) {
      resumeCommand = '';
    } else if (result.resumeCommand) {
      resumeCommand = result.resumeCommand;
    } else if (codexThreadId) {
      resumeCommand = buildCodexResumeCommand({
        binPath: codexInfo.path,
        fromPath: Boolean(codexInfo.fromPath),
        sessionId: codexThreadId
      });
    }
    if (Array.isArray(result.steps)) currentTurn.steps = result.steps;
    currentTurn.finalText = String(result.text || '').trim();
    if (Array.isArray(result.touchedFiles)) turnTouchedFiles = normalizeTouchedFilesList(result.touchedFiles);
    if (result.usage) {
      turnUsage = normalizeUsage(result.usage);
      sessionUsage = addUsage(priorUsage, turnUsage);
    }
    applyCodexContextTelemetry(result);
    if (typeof result.speedTps === 'number' && Number.isFinite(result.speedTps) && result.speedTps > 0) {
      currentSpeedTps = result.speedTps;
    }

    const finalRecord = persistSession('completed', 'completed');
    emit({ phase: 'completed', step: currentTurn.steps.length, detail: 'Completed' });

    return {
      ok: true,
      backend: 'codex',
      transport,
      sessionId: activeSessionId,
      ...(ephemeral ? { ephemeral: true } : {}),
      ...(effectiveForkedFromSessionId ? { forkedFromSessionId: effectiveForkedFromSessionId } : {}),
      ...(effectiveForkedFromThreadId ? { forkedFromThreadId: effectiveForkedFromThreadId } : {}),
      ...(effectiveParentConversationId ? { parentConversationId: effectiveParentConversationId } : {}),
      codexThreadId,
      codexSource,
      reasoningEffort: actualReasoningEffort || effectiveEffort,
      resumeCommand: ephemeral ? '' : resumeCommand,
      target: parsed.canonical,
      providerName,
      model: actualModel || displayModel,
      ...(actualModel ? { actualModel } : {}),
      ...(actualReasoningEffort ? { actualReasoningEffort } : {}),
      ...(rerouted ? { rerouted: true, ...(reroutedFrom ? { reroutedFrom } : {}) } : {}),
      ...(compacted ? { compacted: true, compactionCount: Math.max(1, compactionCount) } : {}),
      ...(warnings.length > 0 ? { warnings: [...warnings] } : {}),
      ...(firstRequestCacheHitRate !== null ? { firstRequestCacheHitRate } : {}),
      role,
      cwd: realRoot,
      permission: effectivePermission,
      text: currentTurn.finalText,
      touchedFiles: finalRecord.touchedFiles,
      totalAdded: finalRecord.totalAdded,
      totalRemoved: finalRecord.totalRemoved,
      usage: sessionUsage,
      turnUsage,
      contextWindow: finalRecord.contextWindow,
      speedTps: finalRecord.speedTps,
      steps: currentTurn.steps.length,
      truncatedByMaxSteps: false,
      durationMs: Math.max(0, now() - turnStartedAt)
    };
  } catch (err) {
    if (err?.code === 'ABORT_ERR' || err?.name === 'AbortError') {
      persistSession('aborted', 'aborted', err?.message || 'Aborted');
    } else if (err?.code === 'TIMEOUT' || err?.name === 'TimeoutError') {
      persistSession('timeout', 'failed', err?.message || 'Timed out');
    } else {
      persistSession('failed', 'failed', err?.message || String(err));
    }
    throw err;
  }
}

export function createExternalAgentService({
  dataDir = defaultDataDir(),
  home = homedir(),
  appDataDir = '',
  providerStore,
  completeAgentTurnFn,
  completeTextFn,
  summarizeFn,
  listCodexModelsFn = listCodexModels,
  runCodexExecFn,
  runCodexTurnFn,
  fetcher,
  env = process.env,
  now = () => Date.now(),
  cooldownMs = DEFAULT_COOLDOWN_MS
} = {}) {
  const store = providerStore || createAiProvidersStore(dataDir);
  const activeControllers = new Map();
  const healthMap = new Map();

  function getHealthEntry(key) {
    let entry = healthMap.get(key);
    if (!entry) {
      entry = {
        ewmaLatencyMs: 0,
        successCount: 0,
        failureCount: 0,
        lastStatus: 'idle',
        lastError: '',
        lastUsedAt: 0,
        cooldownUntil: 0
      };
      healthMap.set(key, entry);
    }
    return entry;
  }

  function recordSuccess(key, latencyMs) {
    const entry = getHealthEntry(key);
    const ms = Math.max(0, Number(latencyMs) || 0);
    entry.ewmaLatencyMs = entry.successCount === 0
      ? ms
      : Math.round(EWMA_ALPHA * ms + (1 - EWMA_ALPHA) * entry.ewmaLatencyMs);
    entry.successCount += 1;
    entry.lastStatus = 'ok';
    entry.lastError = '';
    entry.lastUsedAt = now();
    entry.cooldownUntil = 0;
  }

  function recordFailure(key, err, status) {
    const entry = getHealthEntry(key);
    entry.failureCount += 1;
    entry.lastStatus = 'error';
    entry.lastError = String(err?.message || err || 'Failed').slice(0, 240);
    entry.lastUsedAt = now();
    if (isRateLimitOrOverloadError(err, status)) {
      entry.cooldownUntil = now() + cooldownMs;
    }
  }

  function isInCooldown(key) {
    const entry = healthMap.get(key);
    return Boolean(entry && entry.cooldownUntil > now());
  }

  function isFeatureEnabled(settings) {
    return settings.enabled !== false && settings.externalSubagents === true;
  }

  function makeDisabledResponse() {
    return {
      ok: false,
      code: 'disabled',
      error: DISABLED_ERROR_MESSAGE
    };
  }

  function resolveProviderName(providerId) {
    const cleanId = typeof providerId === 'string' ? providerId.trim() : '';
    if (!cleanId) return '';
    try {
      if (typeof store.get === 'function') {
        const found = store.get(cleanId);
        if (found?.name) return found.name;
      } else if (typeof store.list === 'function') {
        const found = store.list().find(p => p.id === cleanId);
        if (found?.name) return found.name;
      }
    } catch {}
    return cleanId;
  }

  function upsertLiveActive(record) {
    const snap = readLiveStatusSnapshot(dataDir);
    const idx = snap.active.findIndex(r => r.runId === record.runId || r.sessionId === record.sessionId);
    if (idx >= 0) snap.active[idx] = record;
    else snap.active.unshift(record);
    // Remove from recent while actively running so a continued session is not duplicated.
    snap.recent = snap.recent.filter(r => r.sessionId !== record.sessionId);
    writeLiveStatusSnapshot(dataDir, snap);
  }

  function finalizeLiveRecord(record) {
    const snap = readLiveStatusSnapshot(dataDir);
    snap.active = snap.active.filter(r => r.runId !== record.runId && r.sessionId !== record.sessionId);
    snap.recent = [
      record,
      ...snap.recent.filter(r => r.sessionId !== record.sessionId && r.runId !== record.runId)
    ].slice(0, MAX_RECENT_WORKERS);
    writeLiveStatusSnapshot(dataDir, snap);
  }

  function cleanupAbortMarkers(ids) {
    for (const id of ids) {
      if (!id || !isValidSessionId(id)) continue;
      for (const candidate of [abortMarkerPath(dataDir, id), join(dataDir, 'external-workers', 'abort', id)]) {
        try {
          if (existsSync(candidate)) unlinkSync(candidate);
        } catch {}
      }
    }
  }

  function hasAbortMarker(ids) {
    for (const id of ids) {
      if (!id || !isValidSessionId(id)) continue;
      if (existsSync(abortMarkerPath(dataDir, id)) || existsSync(join(dataDir, 'external-workers', 'abort', id))) {
        return true;
      }
    }
    return false;
  }

  function resolveTargetOrDefault(rawTarget, settings) {
    const candidate = (typeof rawTarget === 'string' && rawTarget.trim())
      ? rawTarget.trim()
      : settings.externalWorkerTarget;
    const parsed = parseExternalTarget(candidate);
    if (parsed.kind === 'empty') {
      throw makeCodedError('target-required', 'No external worker target specified or configured in settings');
    }
    if (parsed.kind === 'invalid') {
      throw makeCodedError('invalid-target', parsed.error || 'Invalid external target');
    }
    return parsed;
  }

  async function listWorkers({ forceCodexCatalog = false, conversationId = '', includeUnscoped = false } = {}) {
    const settings = readExternalSubagentSettings(dataDir);
    const enabled = isFeatureEnabled(settings);
    const rawProviders = typeof store.list === 'function' ? store.list() : [];
    const providers = rawProviders.map(p => ({
      id: p.id,
      name: p.name,
      protocol: p.protocol,
      baseUrl: p.baseUrl,
      hasApiKey: Boolean(p.apiKey),
      models: Array.isArray(p.models) ? [...p.models] : [],
      ...(p.modelMeta && typeof p.modelMeta === 'object' ? { modelMeta: p.modelMeta } : {})
    }));

    let codex;
    try {
      codex = await listCodexModelsFn({ force: Boolean(forceCodexCatalog), home, env });
    } catch {
      codex = {
        available: false,
        path: '',
        version: '',
        source: '',
        fromPath: false,
        hasCodexHome: false,
        defaultModel: '',
        defaultEffort: '',
        defaultContextWindow: null,
        models: []
      };
    }

    const parsedConfigured = parseExternalTarget(settings.externalWorkerTarget);
    const configured = parsedConfigured.kind === 'codex'
      ? {
          backend: 'codex',
          target: settings.externalWorkerTarget,
          providerName: 'OpenAI Codex',
          model: parsedConfigured.isDefault ? (codex.defaultModel || 'Codex') : parsedConfigured.model,
          reasoningEffort: settings.externalWorkerEffort || settings.externalCodexEffort || codex.defaultEffort || '',
          permissionCeiling: settings.externalPermission
        }
      : {
          backend: parsedConfigured.kind === 'api' ? 'api' : '',
          target: settings.externalWorkerTarget,
          providerName: parsedConfigured.kind === 'api' ? resolveProviderName(parsedConfigured.providerId) : '',
          model: parsedConfigured.kind === 'api' ? parsedConfigured.model : '',
          reasoningEffort: parsedConfigured.kind === 'api' ? (settings.externalWorkerEffort || '') : '',
          permissionCeiling: settings.externalPermission
        };

    const live = getWorkerStatus({ conversationId, includeUnscoped });
    return {
      ok: true,
      enabled,
      settings,
      configured,
      codex,
      providers,
      ...(live.conversationId ? { conversationId: live.conversationId } : {}),
      activeWorkers: live.active,
      recentWorkers: live.recent,
      totalActiveCount: live.totalActiveCount,
      totalRecentCount: live.totalRecentCount
    };
  }

  async function ask({
    target = '',
    prompt,
    systemPrompt = '',
    cwd = '',
    reasoningEffort = '',
    ephemeral,
    disableExtras = false,
    strictModel = false,
    outputSchema = null,
    idleTimeoutMs,
    enforceConfiguredCatalog = false,
    contextWindow,
    maxTokens,
    timeoutMs = 120_000,
    enableProviderWebSearch = true,
    signal,
    ignoreDisabled = false,
    ignoreCooldown = false
  } = {}) {
    const settings = readExternalSubagentSettings(dataDir);
    if (!ignoreDisabled && !isFeatureEnabled(settings)) {
      return makeDisabledResponse();
    }
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return { ok: false, code: 'prompt-required', error: 'Prompt must be a non-empty string' };
    }

    let parsed;
    try {
      parsed = resolveTargetOrDefault(target, settings);
    } catch (err) {
      return { ok: false, code: err.code || 'invalid-target', error: err.message };
    }

    const key = parsed.canonical;
    if (!ignoreCooldown && isInCooldown(key)) {
      const entry = healthMap.get(key);
      return {
        ok: false,
        code: 'cooldown',
        target: key,
        error: `Target ${key} is in cooldown for ${Math.max(1, Math.ceil((entry.cooldownUntil - now()) / 1000))}s`
      };
    }

    const startedAt = now();
    try {
      requestedWindow(contextWindow);
      if (parsed.kind === 'codex') {
        const codexInfo = await listCodexModelsFn({ home, env });
        if (!codexInfo?.available || !codexInfo?.path) {
          return {
            ok: false,
            code: 'codex-unavailable',
            target: key,
            error: 'OpenAI Codex CLI or Desktop app is not installed or unavailable.'
          };
        }
        const rawEffort = (typeof reasoningEffort === 'string' && reasoningEffort.trim())
          ? reasoningEffort.trim()
          : (settings.externalWorkerEffort || settings.externalCodexEffort);
        if (rawEffort && !isValidReasoningEffort(rawEffort)) {
          return {
            ok: false,
            code: 'invalid-reasoning-effort',
            target: key,
            error: `Invalid reasoning effort: ${rawEffort}`
          };
        }
        const cliModel = parsed.isDefault ? '' : parsed.model;
        const displayModel = parsed.isDefault ? (codexInfo.defaultModel || 'Codex') : parsed.model;
        validateCodexCatalogSelection({
          codexInfo,
          parsedTarget: parsed,
          effort: rawEffort || '',
          enforce: Boolean(enforceConfiguredCatalog)
        });
        const effectiveEphemeral = ephemeral !== undefined ? Boolean(ephemeral) : true;
        const combinedPrompt = (typeof systemPrompt === 'string' && systemPrompt.trim())
          ? `${systemPrompt.trim()}\n\n${prompt}`
          : prompt;
        const askCwd = (typeof cwd === 'string' && cwd.trim()) ? cwd.trim() : process.cwd();
        const codexAskRunner = typeof runCodexTurnFn === 'function'
          ? runCodexTurnFn
          : (typeof runCodexExecFn === 'function' ? runCodexExecFn : runCodexTurn);
        const res = await codexAskRunner({
          binPath: codexInfo.path,
          fromPath: Boolean(codexInfo.fromPath),
          prompt: combinedPrompt,
          cwd: askCwd,
          permission: 'read-only',
          model: cliModel,
          reasoningEffort: rawEffort || '',
          ephemeral: effectiveEphemeral,
          disableExtras: Boolean(disableExtras),
          strictModel: Boolean(strictModel),
          ...(outputSchema !== null && outputSchema !== undefined ? { outputSchema } : {}),
          timeoutMs,
          ...(idleTimeoutMs !== undefined ? { idleTimeoutMs } : {}),
          signal,
          home,
          env,
          now
        });
        const durationMs = Math.max(0, now() - startedAt);
        const effectiveCatalogModel = cliModel || codexInfo.defaultModel;
        const catalogMatch = findCodexCatalogModel(codexInfo.models, effectiveCatalogModel);
        const usesDefaultModel = parsed.isDefault
          || !codexInfo.defaultModel
          || effectiveCatalogModel.toLowerCase() === codexInfo.defaultModel.toLowerCase();
        const cwObj = (res.codexContextWindow && typeof res.codexContextWindow === 'object')
          ? res.codexContextWindow
          : ((res.contextWindow && typeof res.contextWindow === 'object') ? res.contextWindow : null);
        const numericResCtx = (typeof res.contextWindow === 'number' && Number.isFinite(res.contextWindow) && res.contextWindow > 0)
          ? Math.floor(res.contextWindow)
          : null;
        const fallbackMaxCtx = catalogMatch?.contextWindow
          || (usesDefaultModel ? codexInfo.defaultContextWindow : null)
          || null;
        const explicitCtx = (cwObj && typeof cwObj.maxTokens === 'number' && Number.isFinite(cwObj.maxTokens) && cwObj.maxTokens > 0)
          ? Math.floor(cwObj.maxTokens)
          : (numericResCtx || fallbackMaxCtx);
        const hasLastInput = typeof res.lastInputTokens === 'number' && res.lastInputTokens > 0;
        const telemetry = cwObj
          ? {
              contextWindow: normalizeContextWindow({
                ...cwObj,
                ...(typeof cwObj.maxTokens === 'number' && Number.isFinite(cwObj.maxTokens) && cwObj.maxTokens > 0
                  ? { maxSource: cwObj.maxSource ?? 'runtime' }
                  : (explicitCtx ? { maxTokens: explicitCtx, maxSource: cwObj.maxSource ?? 'runtime' } : {}))
              }, res.actualModel || displayModel),
              speedTps: computeTelemetrySnapshot({
                outputTokens: res.usage?.outputTokens || 0,
                generationDurationMs: durationMs,
                explicitSpeedTps: res.speedTps
              }).speedTps
            }
          : computeTelemetrySnapshot({
              lastInputTokens: hasLastInput ? res.lastInputTokens : (res.usage?.inputTokens || 0),
              lastCachedTokens: hasLastInput ? (Number(res.lastCachedTokens) || 0) : (res.usage?.cachedInputTokens || 0),
              explicitContextWindow: explicitCtx,
              model: res.actualModel || displayModel,
              outputTokens: res.usage?.outputTokens || 0,
              generationDurationMs: durationMs,
              explicitSpeedTps: res.speedTps
            });
        recordSuccess(key, durationMs);
        return {
          ok: true,
          backend: 'codex',
          transport: res.transport || 'app-server',
          ...(effectiveEphemeral ? { ephemeral: true } : {}),
          target: key,
          providerName: 'OpenAI Codex',
          model: res.actualModel || displayModel,
          ...(res.actualModel ? { actualModel: res.actualModel } : {}),
          ...(res.actualReasoningEffort ? { actualReasoningEffort: res.actualReasoningEffort } : {}),
          ...(res.rerouted ? { rerouted: true, ...(res.reroutedFrom ? { reroutedFrom: res.reroutedFrom } : {}) } : {}),
          ...(res.compacted ? { compacted: true, compactionCount: Number(res.compactionCount) || 1 } : {}),
          ...(Array.isArray(res.warnings) && res.warnings.length > 0 ? { warnings: res.warnings } : {}),
          codexSource: codexInfo.source || '',
          reasoningEffort: res.actualReasoningEffort || rawEffort || '',
          threadId: res.threadId || '',
          resumeCommand: effectiveEphemeral ? '' : (res.resumeCommand || ''),
          text: String(res.text || '').trim(),
          usage: normalizeUsage(res.usage),
          contextWindow: telemetry.contextWindow,
          speedTps: telemetry.speedTps,
          durationMs
        };
      }

      const resolved = await resolveProviderModel(store, key);
      if (!resolved?.ok) {
        return {
          ok: false,
          code: resolved?.code || 'provider-error',
          target: key,
          error: resolved?.error || `Failed to resolve model ${key}`
        };
      }

      const providerName = resolved.provider?.name || resolveProviderName(parsed.providerId);
      const model = resolved.model || parsed.model;
      const apiEffort = (typeof reasoningEffort === 'string' && reasoningEffort.trim())
        ? reasoningEffort.trim()
        : settings.externalWorkerEffort;
      if (apiEffort && !isValidReasoningEffort(apiEffort)) {
        return {
          ok: false,
          code: 'invalid-reasoning-effort',
          target: key,
          error: `Invalid reasoning effort: ${apiEffort}`
        };
      }
      const context = windowState(directWindowInfo(resolved, model), contextWindow);
      const useProviderWebSearch = enableProviderWebSearch !== false;
      const askAgentTurnImpl = resolveAgentTurnImpl(completeAgentTurnFn, completeTextFn);

      if (askAgentTurnImpl) {
        const turn = await askAgentTurnImpl({
          provider: resolved.protocol,
          protocol: resolved.protocol,
          baseUrl: resolved.baseUrl,
          model,
          system: systemPrompt || '',
          systemPrompt: systemPrompt || '',
          messages: [{ role: 'user', content: prompt }],
          tools: [],
          ...(maxTokens === undefined ? {} : { maxTokens }),
          ...(apiEffort ? { reasoningEffort: apiEffort } : {}),
          apiKey: resolved.apiKey || '',
          enableProviderWebSearch: useProviderWebSearch,
          fetcher,
          home,
          env,
          signal,
          timeoutMs
        });
        if (turn && turn.ok === false) {
          throw makeCodedError(turn.code || 'ask-failed', turn.error || 'External ask failed', {
            ...(turn.status !== undefined ? { status: turn.status } : {})
          });
        }
        const text = getTurnText(turn).trim();
        const usage = normalizeUsage(turn?.usage, { protocol: resolved.protocol });
        if (!text) throw makeEmptyResponseError(getTurnFinishReason(turn), turn?.thinking, usage.outputTokens);
        const durationMs = Math.max(0, now() - startedAt);
        context.observe(turn?.contextWindow);
        const telemetry = computeTelemetrySnapshot({
          lastInputTokens: usage.inputTokens,
          lastCachedTokens: usage.cachedInputTokens,
          effectiveWindow: context.effective(),
          model,
          outputTokens: usage.outputTokens,
          generationDurationMs: durationMs
        });
        const serverToolCalls = normalizeServerToolCallRecords(turn?.serverToolCalls);
        recordSuccess(key, durationMs);
        return {
          ok: true,
          backend: 'api',
          target: key,
          providerName,
          model,
          ...(apiEffort ? { reasoningEffort: apiEffort } : {}),
          text,
          ...(serverToolCalls.length ? { serverToolCalls } : {}),
          usage,
          contextWindow: telemetry.contextWindow,
          speedTps: telemetry.speedTps,
          durationMs
        };
      }

      const textImpl = typeof completeTextFn === 'function' ? completeTextFn : aiProvider.completeText;
      const answer = await textImpl({
        provider: resolved.protocol,
        protocol: resolved.protocol,
        baseUrl: resolved.baseUrl,
        model,
        system: systemPrompt || '',
        prompt,
        ...(maxTokens === undefined ? {} : { maxTokens }),
        ...(apiEffort ? { reasoningEffort: apiEffort } : {}),
        apiKey: resolved.apiKey || '',
        fetcher,
        home,
        env,
        signal,
        timeoutMs,
        includeResponseMetadata: true
      });
      if (answer?.ok === false) {
        throw makeCodedError(answer.code || 'ask-failed', answer.error || 'External ask failed', {
          ...(answer.status !== undefined ? { status: answer.status } : {})
        });
      }
      const text = getTurnText(answer).trim();
      if (!text) {
        throw makeEmptyResponseError(
          getTurnFinishReason(answer),
          answer?.thinking,
          normalizeUsage(answer?.usage, { protocol: resolved.protocol }).outputTokens
        );
      }
      const durationMs = Math.max(0, now() - startedAt);
      recordSuccess(key, durationMs);
      return {
        ok: true,
        backend: 'api',
        target: key,
        providerName,
        model,
        ...(apiEffort ? { reasoningEffort: apiEffort } : {}),
        text,
        usage: normalizeUsage(null),
        contextWindow: computeTelemetrySnapshot({ model, effectiveWindow: context.effective() }).contextWindow,
        speedTps: null,
        durationMs
      };
    } catch (err) {
      const durationMs = Math.max(0, now() - startedAt);
      if (err?.name !== 'AbortError' && err?.code !== 'ABORT_ERR') {
        recordFailure(key, err, err?.status);
      }
      return {
        ok: false,
        code: err?.code || (err?.name === 'AbortError' ? 'ABORT_ERR' : 'ask-failed'),
        target: key,
        durationMs,
        ...(err?.requested !== undefined ? { requested: err.requested } : {}),
        ...(err?.hardLimit !== undefined ? { hardLimit: err.hardLimit } : {}),
        error: err?.message || String(err)
      };
    }
  }

  async function executeTrackedWorker({
    parsedTarget,
    prompt,
    role,
    cwd,
    effectivePermission,
    permissionClamped,
    reasoningEffort = '',
    ephemeral = false,
    disableExtras = false,
    strictModel = false,
    outputSchema = null,
    idleTimeoutMs,
    enforceConfiguredCatalog = false,
    isolation = 'none',
    keepWorktree = false,
    allowedFiles = null,
    forkFromThreadId = '',
    forkedFromSessionId = '',
    contextWindow,
    maxTokens,
    maxSteps,
    timeoutMs,
    enableProviderWebSearch = true,
    signal,
    onProgress,
    resumeSession = null,
    initialSessionId = '',
    parentConversationId = ''
  }) {
    const startedAt = now();
    const isCodex = parsedTarget.kind === 'codex';
    const backend = isCodex ? 'codex' : 'api';
    const runId = generateSessionId('run');
    const cleanInitialId = (typeof initialSessionId === 'string' && isValidSessionId(initialSessionId))
      ? initialSessionId.trim()
      : '';
    const currentSessionId = resumeSession?.sessionId
      || cleanInitialId
      || generateSessionId(isCodex ? 'codex' : 'ext');
    const effectiveParentConversationId = normalizeConversationId(resumeSession?.parentConversationId)
      || normalizeConversationId(parentConversationId);
    const resolvedTimeoutMs = normalizeWorkerTimeoutMs(timeoutMs);
    const effectiveIsolation = isolation === 'worktree' ? 'worktree' : 'none';
    const lockHandle = acquireSessionLock(dataDir, currentSessionId, { runId, isPidAlive, now });
    if (!lockHandle.acquired) {
      return {
        ok: false,
        backend,
        runId,
        sessionId: currentSessionId,
        target: parsedTarget.canonical,
        status: 'failed',
        code: lockHandle.code || 'session-busy',
        error: lockHandle.holder?.pid
          ? `Session ${currentSessionId} is locked by active process PID ${lockHandle.holder.pid}`
          : `Session ${currentSessionId} is currently locked`
      };
    }

    const abortCheckIds = new Set([runId, currentSessionId]);
    cleanupAbortMarkers(abortCheckIds);

    const controller = new AbortController();
    activeControllers.set(runId, controller);
    activeControllers.set(currentSessionId, controller);

    const onParentAbort = () => controller.abort(createAbortError(signal?.reason));
    if (signal) {
      if (signal.aborted) onParentAbort();
      else signal.addEventListener('abort', onParentAbort, { once: true });
    }

    const providerName = resumeSession?.providerName || (isCodex ? 'OpenAI Codex' : resolveProviderName(parsedTarget.providerId));
    const model = parsedTarget.model || resumeSession?.model || (isCodex ? 'Codex' : '');
    const originalCwd = isAbsolute(cwd) ? cwd : resolve(cwd);
    let resolvedCwd = originalCwd;
    let worktreeHandle = null;
    if (effectiveIsolation === 'worktree') {
      try {
        const snapNow = readLiveStatusSnapshot(dataDir);
        const activeIds = new Set(snapNow.active.map(r => r?.sessionId).filter(Boolean));
        pruneStaleDetachedWorktrees(dataDir, activeIds, 24 * 60 * 60 * 1000, now());
        worktreeHandle = createDetachedWorktree({ dataDir, cwd: originalCwd, sessionId: currentSessionId });
        resolvedCwd = worktreeHandle.mappedCwd;
      } catch (wtErr) {
        releaseSessionLock(lockHandle);
        if (signal) signal.removeEventListener('abort', onParentAbort);
        for (const id of abortCheckIds) {
          if (activeControllers.get(id) === controller) activeControllers.delete(id);
        }
        cleanupAbortMarkers(abortCheckIds);
        return {
          ok: false,
          backend,
          runId,
          sessionId: currentSessionId,
          target: parsedTarget.canonical,
          status: 'failed',
          code: wtErr?.code || 'worktree-create-failed',
          error: wtErr?.message || String(wtErr)
        };
      }
    }
    const auditBaseline = captureWorkspaceAuditBaseline(resolvedCwd);
    const clampedSteps = isCodex ? 0 : Math.min(HARD_MAX_STEPS, Math.max(1, Number(maxSteps) || DEFAULT_MAX_STEPS));
    const initialTouch = normalizeTouchedFilesList(resumeSession?.touchedFiles);
    let initAdded = 0;
    let initRemoved = 0;
    for (const tf of initialTouch) {
      initAdded += tf.added;
      initRemoved += tf.removed;
    }

    const liveRecord = {
      sessionId: currentSessionId,
      ...(effectiveParentConversationId ? { parentConversationId: effectiveParentConversationId } : {}),
      runId,
      pid: process.pid,
      backend,
      role,
      target: parsedTarget.canonical,
      providerName,
      model,
      ...(isCodex ? {
        codexSource: resumeSession?.codexSource || '',
        codexThreadId: forkFromThreadId ? '' : (resumeSession?.codexThreadId || ''),
        reasoningEffort: reasoningEffort || resumeSession?.reasoningEffort || '',
        resumeCommand: (ephemeral || forkFromThreadId) ? '' : (resumeSession?.resumeCommand || ''),
        transport: 'app-server',
        ...(ephemeral ? { ephemeral: true } : {}),
        ...(forkedFromSessionId ? { forkedFromSessionId } : {}),
        ...(forkFromThreadId ? { forkedFromThreadId: forkFromThreadId } : {})
      } : {
        ...((reasoningEffort || resumeSession?.reasoningEffort) ? {
          reasoningEffort: reasoningEffort || resumeSession?.reasoningEffort || ''
        } : {}),
        ...(forkedFromSessionId ? { forkedFromSessionId } : {})
      }),
      cwd: resolvedCwd,
      isolation: effectiveIsolation,
      ...(worktreeHandle?.worktreeDir ? { worktreePath: worktreeHandle.worktreeDir } : {}),
      permission: effectivePermission,
      status: 'running',
      phase: 'starting',
      activeAction: '',
      lastEventAt: startedAt,
      lastEventMethod: 'starting',
      step: 0,
      maxSteps: clampedSteps,
      startedAt: Number(resumeSession?.startedAt) || startedAt,
      updatedAt: startedAt,
      finishedAt: null,
      durationMs: Number(resumeSession?.durationMs) || 0,
      usage: normalizeUsage(resumeSession?.usage),
      requestedContextWindow: resumeSession?.requestedContextWindow ?? null,
      observedWindow: resumeSession?.observedWindow ?? null,
      ...(resumeSession?.compactionUsage ? { compactionUsage: resumeSession.compactionUsage } : {}),
      contextWindow: normalizeContextWindow(resumeSession?.contextWindow, model),
      speedTps: normalizeSpeedTps(resumeSession?.speedTps),
      touchedFiles: initialTouch,
      totalAdded: initAdded,
      totalRemoved: initRemoved,
      summary: '',
      error: ''
    };
    upsertLiveActive(liveRecord);

    const pollTimer = setInterval(() => {
      if (hasAbortMarker(abortCheckIds)) {
        controller.abort(createAbortError('Aborted by user'));
      }
    }, ABORT_POLL_MS);
    if (typeof pollTimer.unref === 'function') pollTimer.unref();

    const syncFromSession = sess => {
      liveRecord.backend = sess.backend || liveRecord.backend;
      if (sess.parentConversationId && !liveRecord.parentConversationId) {
        const cleanParent = normalizeConversationId(sess.parentConversationId);
        if (cleanParent) liveRecord.parentConversationId = cleanParent;
      }
      liveRecord.providerName = sess.providerName || liveRecord.providerName;
      liveRecord.model = sess.model || liveRecord.model;
      if (sess.codexSource) liveRecord.codexSource = sess.codexSource;
      if (sess.codexThreadId) liveRecord.codexThreadId = sess.codexThreadId;
      if (sess.transport) liveRecord.transport = sess.transport;
      if (sess.ephemeral === true) liveRecord.ephemeral = true;
      if (sess.actualModel) liveRecord.actualModel = sess.actualModel;
      if (sess.actualReasoningEffort) liveRecord.actualReasoningEffort = sess.actualReasoningEffort;
      if (sess.rerouted === true) {
        liveRecord.rerouted = true;
        if (sess.reroutedFrom) liveRecord.reroutedFrom = sess.reroutedFrom;
      }
      if (sess.compacted === true) {
        liveRecord.compacted = true;
        liveRecord.compactionCount = Number(sess.compactionCount) || 1;
      }
      if (Array.isArray(sess.warnings) && sess.warnings.length > 0) liveRecord.warnings = sess.warnings;
      if (typeof sess.activeAction === 'string') liveRecord.activeAction = sess.activeAction;
      if (Number.isFinite(sess.lastEventAt) && sess.lastEventAt > 0) liveRecord.lastEventAt = sess.lastEventAt;
      if (typeof sess.lastEventMethod === 'string' && sess.lastEventMethod) liveRecord.lastEventMethod = sess.lastEventMethod;
      if (sess.forkedFromSessionId) liveRecord.forkedFromSessionId = sess.forkedFromSessionId;
      if (sess.forkedFromThreadId) liveRecord.forkedFromThreadId = sess.forkedFromThreadId;
      if (sess.reasoningEffort !== undefined) {
        liveRecord.reasoningEffort = sess.reasoningEffort;
      }
      if (sess.resumeCommand !== undefined) liveRecord.resumeCommand = sess.resumeCommand;
      liveRecord.cwd = sess.cwd || liveRecord.cwd;
      liveRecord.phase = sess.phase || liveRecord.phase;
      liveRecord.step = sess.step ?? liveRecord.step;
      liveRecord.updatedAt = sess.updatedAt || now();
      liveRecord.durationMs = sess.durationMs ?? Math.max(0, liveRecord.updatedAt - startedAt);
      liveRecord.usage = normalizeUsage(sess.usage);
      if (sess.requestedContextWindow !== undefined) liveRecord.requestedContextWindow = sess.requestedContextWindow;
      if (sess.observedWindow !== undefined) liveRecord.observedWindow = sess.observedWindow;
      if (sess.compactionUsage) liveRecord.compactionUsage = sess.compactionUsage;
      if (sess.contextWindow) {
        liveRecord.contextWindow = normalizeContextWindow(sess.contextWindow, liveRecord.model);
      }
      liveRecord.speedTps = normalizeSpeedTps(sess.speedTps);
      liveRecord.touchedFiles = Array.isArray(sess.touchedFiles) ? sess.touchedFiles : liveRecord.touchedFiles;
      liveRecord.totalAdded = Number(sess.totalAdded) || 0;
      liveRecord.totalRemoved = Number(sess.totalRemoved) || 0;
      if (sess.status === 'running') {
        upsertLiveActive(liveRecord);
      }
    };

    const handleProgress = evt => {
      const ts = now();
      liveRecord.phase = evt?.phase || liveRecord.phase;
      if (Number.isInteger(evt?.step)) liveRecord.step = evt.step;
      if (typeof evt?.activeAction === 'string') liveRecord.activeAction = evt.activeAction;
      if (Number.isFinite(evt?.lastEventAt) && evt.lastEventAt > 0) liveRecord.lastEventAt = evt.lastEventAt;
      else liveRecord.lastEventAt = ts;
      if (typeof evt?.lastEventMethod === 'string' && evt.lastEventMethod) liveRecord.lastEventMethod = evt.lastEventMethod;
      if (evt?.stalled === true) {
        liveRecord.stalled = true;
        liveRecord.silentMs = Number(evt.silentMs) || Math.max(0, ts - liveRecord.lastEventAt);
        liveRecord.stallWarning = typeof evt.stallWarning === 'string' ? evt.stallWarning : '';
      } else {
        delete liveRecord.stalled;
        delete liveRecord.silentMs;
        delete liveRecord.stallWarning;
      }
      liveRecord.updatedAt = ts;
      upsertLiveActive(liveRecord);
      if (typeof onProgress === 'function') {
        try { onProgress({ ...evt, runId, sessionId: currentSessionId }); } catch {}
      }
    };

    const finalizeTrackedWorkspace = (sessionId, touchedFiles) => {
      const changeAudit = finalizeWorkspaceChangeAudit({
        baseline: auditBaseline, cwd: resolvedCwd, isolation: effectiveIsolation, allowedFiles, touchedFiles
      });
      const fields = { isolation: effectiveIsolation, changeAudit };
      if (worktreeHandle) {
        const { repoRoot, worktreeDir } = worktreeHandle;
        const changed = changeAudit.changedFiles.length > 0 || changeAudit.headChanged || changeAudit.indexChanged;
        if (keepWorktree || changed || !removeDetachedWorktree(repoRoot, worktreeDir)) {
          fields.worktreePath = worktreeDir;
        }
      }
      if (changeAudit.reasons.length > 0) {
        liveRecord.warnings = [...new Set([...(liveRecord.warnings || []), ...changeAudit.reasons])];
      }

      const persisted = readSessionRecord(dataDir, sessionId);
      for (const record of [liveRecord, persisted]) {
        if (!record) continue;
        Object.assign(record, fields);
        if (!fields.worktreePath) delete record.worktreePath;
      }
      if (persisted) {
        if (liveRecord.warnings?.length) persisted.warnings = liveRecord.warnings;
        writeSessionRecord(dataDir, sessionId, persisted);
      }
      return fields;
    };

    try {
      const result = isCodex
        ? await runCodexWorker({
            target: parsedTarget.canonical,
            parsedTarget,
            prompt,
            role,
            cwd: resolvedCwd,
            permission: effectivePermission,
            reasoningEffort,
            ephemeral,
            disableExtras,
            strictModel,
            outputSchema,
            idleTimeoutMs,
            enforceConfiguredCatalog,
            forkFromThreadId,
            forkedFromSessionId,
            timeoutMs: resolvedTimeoutMs,
            sessionId: currentSessionId,
            parentConversationId: effectiveParentConversationId,
            resumeSession,
            dataDir,
            listCodexModelsFn,
            runCodexExecFn,
            runCodexTurnFn,
            home,
            env,
            now,
            signal: controller.signal,
            onProgress: handleProgress,
            onSessionUpdate: syncFromSession
          })
        : await runDirectWorker({
            target: parsedTarget.canonical,
            prompt,
            role,
            cwd: resolvedCwd,
            permission: effectivePermission,
            reasoningEffort,
            maxSteps: clampedSteps,
            timeoutMs: resolvedTimeoutMs,
            enableProviderWebSearch,
            contextWindow,
            maxTokens,
            summarizeFn,
            sessionId: currentSessionId,
            forkedFromSessionId,
            parentConversationId: effectiveParentConversationId,
            runId,
            resumeSession,
            dataDir,
            providerStore: store,
            completeAgentTurnFn,
            completeTextFn,
            fetcher,
            home,
            env,
            now,
            signal: controller.signal,
            onProgress: handleProgress,
            onSessionUpdate: syncFromSession
          });

      const finishedAt = now();
      liveRecord.backend = result.backend || liveRecord.backend;
      liveRecord.providerName = result.providerName || liveRecord.providerName;
      liveRecord.model = result.model || liveRecord.model;
      if (result.codexSource) liveRecord.codexSource = result.codexSource;
      if (result.codexThreadId) liveRecord.codexThreadId = result.codexThreadId;
      if (result.transport) liveRecord.transport = result.transport;
      if (result.ephemeral === true) liveRecord.ephemeral = true;
      if (result.actualModel) liveRecord.actualModel = result.actualModel;
      if (result.actualReasoningEffort) liveRecord.actualReasoningEffort = result.actualReasoningEffort;
      if (result.rerouted === true) {
        liveRecord.rerouted = true;
        if (result.reroutedFrom) liveRecord.reroutedFrom = result.reroutedFrom;
      }
      if (result.compacted === true) {
        liveRecord.compacted = true;
        liveRecord.compactionCount = Number(result.compactionCount) || 1;
      }
      if (Array.isArray(result.warnings) && result.warnings.length > 0) liveRecord.warnings = result.warnings;
      if (result.forkedFromSessionId) liveRecord.forkedFromSessionId = result.forkedFromSessionId;
      if (result.forkedFromThreadId) liveRecord.forkedFromThreadId = result.forkedFromThreadId;
      if (result.reasoningEffort !== undefined) {
        liveRecord.reasoningEffort = result.reasoningEffort;
      }
      if (result.resumeCommand !== undefined) liveRecord.resumeCommand = result.resumeCommand;
      const auditFields = finalizeTrackedWorkspace(result.sessionId, result.touchedFiles);

      liveRecord.cwd = result.cwd || liveRecord.cwd;
      liveRecord.status = 'completed';
      liveRecord.phase = 'completed';
      liveRecord.activeAction = '';
      delete liveRecord.stalled;
      delete liveRecord.silentMs;
      delete liveRecord.stallWarning;
      liveRecord.step = result.steps;
      liveRecord.finishedAt = finishedAt;
      liveRecord.updatedAt = finishedAt;
      liveRecord.durationMs = result.durationMs;
      liveRecord.usage = normalizeUsage(result.usage);
      if (result.requestedContextWindow !== undefined) liveRecord.requestedContextWindow = result.requestedContextWindow;
      if (result.observedWindow !== undefined) liveRecord.observedWindow = result.observedWindow;
      if (result.compactionUsage) liveRecord.compactionUsage = result.compactionUsage;
      liveRecord.contextWindow = normalizeContextWindow(result.contextWindow, liveRecord.model);
      liveRecord.speedTps = normalizeSpeedTps(result.speedTps);
      liveRecord.touchedFiles = result.touchedFiles;
      liveRecord.totalAdded = result.totalAdded;
      liveRecord.totalRemoved = result.totalRemoved;
      liveRecord.summary = truncateText(result.text || '', 400);
      liveRecord.error = '';
      finalizeLiveRecord(liveRecord);
      recordSuccess(parsedTarget.canonical, result.durationMs);

      return {
        ok: true,
        backend: liveRecord.backend,
        ...(liveRecord.transport ? { transport: liveRecord.transport } : {}),
        ...(liveRecord.ephemeral ? { ephemeral: true } : {}),
        runId,
        sessionId: result.sessionId,
        ...auditFields,
        ...(liveRecord.forkedFromSessionId ? { forkedFromSessionId: liveRecord.forkedFromSessionId } : {}),
        ...(liveRecord.forkedFromThreadId ? { forkedFromThreadId: liveRecord.forkedFromThreadId } : {}),
        ...(liveRecord.parentConversationId ? { parentConversationId: liveRecord.parentConversationId } : {}),
        ...(isCodex ? {
          codexSource: liveRecord.codexSource || '',
          codexThreadId: liveRecord.codexThreadId || '',
          reasoningEffort: liveRecord.reasoningEffort || '',
          resumeCommand: liveRecord.resumeCommand || '',
          ...(liveRecord.actualModel ? { actualModel: liveRecord.actualModel } : {}),
          ...(liveRecord.actualReasoningEffort ? { actualReasoningEffort: liveRecord.actualReasoningEffort } : {}),
          ...(liveRecord.rerouted ? { rerouted: true, ...(liveRecord.reroutedFrom ? { reroutedFrom: liveRecord.reroutedFrom } : {}) } : {}),
          ...(liveRecord.compacted ? { compacted: true, compactionCount: Number(liveRecord.compactionCount) || 1 } : {}),
          ...(Array.isArray(liveRecord.warnings) && liveRecord.warnings.length > 0 ? { warnings: liveRecord.warnings } : {})
        } : (liveRecord.reasoningEffort ? { reasoningEffort: liveRecord.reasoningEffort } : {})),
        target: parsedTarget.canonical,
        providerName: liveRecord.providerName,
        model: liveRecord.model,
        permission: effectivePermission,
        effectivePermission,
        permissionClamped,
        role,
        cwd: result.cwd,
        text: result.text,
        touchedFiles: result.touchedFiles,
        totalAdded: result.totalAdded,
        totalRemoved: result.totalRemoved,
        usage: normalizeUsage(result.usage),
        contextWindow: liveRecord.contextWindow,
        requestedContextWindow: liveRecord.requestedContextWindow ?? null,
        observedWindow: liveRecord.observedWindow ?? null,
        ...(liveRecord.compactionUsage ? { compactionUsage: liveRecord.compactionUsage } : {}),
        speedTps: liveRecord.speedTps,
        steps: result.steps,
        truncatedByMaxSteps: Boolean(result.truncatedByMaxSteps),
        durationMs: result.durationMs,
        status: 'completed'
      };
    } catch (err) {
      const finishedAt = now();
      const isAbort = isAbortError(err);
      const isTimeout = isTimeoutError(err);
      const status = isAbort ? 'aborted' : (isTimeout ? 'timeout' : 'failed');
      const auditFields = finalizeTrackedWorkspace(currentSessionId, liveRecord.touchedFiles);
      liveRecord.status = status;
      liveRecord.phase = isAbort ? 'aborted' : 'failed';
      delete liveRecord.stalled;
      delete liveRecord.silentMs;
      delete liveRecord.stallWarning;
      liveRecord.finishedAt = finishedAt;
      liveRecord.updatedAt = finishedAt;
      liveRecord.durationMs = Math.max(0, finishedAt - startedAt);
      liveRecord.error = err?.message || String(err);
      finalizeLiveRecord(liveRecord);
      if (!isAbort) recordFailure(parsedTarget.canonical, err, err?.status);

      return {
        ok: false,
        backend: liveRecord.backend,
        runId,
        sessionId: currentSessionId,
        ...auditFields,
        ...(liveRecord.parentConversationId ? { parentConversationId: liveRecord.parentConversationId } : {}),
        ...(isCodex ? {
          codexSource: liveRecord.codexSource || '',
          codexThreadId: liveRecord.codexThreadId || '',
          reasoningEffort: liveRecord.reasoningEffort || '',
          resumeCommand: liveRecord.resumeCommand || ''
        } : (liveRecord.reasoningEffort ? { reasoningEffort: liveRecord.reasoningEffort } : {})),
        target: parsedTarget.canonical,
        providerName: liveRecord.providerName,
        model: liveRecord.model,
        permission: effectivePermission,
        effectivePermission,
        permissionClamped,
        role,
        cwd: liveRecord.cwd,
        text: '',
        touchedFiles: liveRecord.touchedFiles,
        totalAdded: liveRecord.totalAdded,
        totalRemoved: liveRecord.totalRemoved,
        usage: liveRecord.usage,
        contextWindow: liveRecord.contextWindow,
        requestedContextWindow: liveRecord.requestedContextWindow ?? null,
        observedWindow: liveRecord.observedWindow ?? null,
        ...(liveRecord.compactionUsage ? { compactionUsage: liveRecord.compactionUsage } : {}),
        speedTps: liveRecord.speedTps,
        steps: liveRecord.step,
        durationMs: liveRecord.durationMs,
        status,
        code: err?.code || (isAbort ? 'ABORT_ERR' : (isTimeout ? 'TIMEOUT' : 'worker-failed')),
        ...(err?.requested !== undefined ? { requested: err.requested } : {}),
        ...(err?.hardLimit !== undefined ? { hardLimit: err.hardLimit } : {}),
        error: liveRecord.error
      };
    } finally {
      clearInterval(pollTimer);
      releaseSessionLock(lockHandle);
      if (signal) signal.removeEventListener('abort', onParentAbort);
      for (const id of abortCheckIds) {
        if (activeControllers.get(id) === controller) {
          activeControllers.delete(id);
        }
      }
      cleanupAbortMarkers(abortCheckIds);
    }
  }

  function allocateSessionId(target = '') {
    const settings = readExternalSubagentSettings(dataDir);
    const candidate = (typeof target === 'string' && target.trim())
      ? target.trim()
      : settings.externalWorkerTarget;
    const parsed = parseExternalTarget(candidate);
    return generateSessionId(parsed.kind === 'codex' ? 'codex' : 'ext');
  }

  async function runWorker({
    target = '',
    prompt,
    role = 'External Worker',
    cwd,
    permission,
    reasoningEffort = '',
    ephemeral = false,
    disableExtras = false,
    strictModel = false,
    outputSchema = null,
    idleTimeoutMs,
    enforceConfiguredCatalog = false,
    isolation = 'none',
    keepWorktree = false,
    allowedFiles = null,
    contextWindow,
    maxTokens,
    sessionId = '',
    forkFromSessionId = '',
    initialSessionId = '',
    parentConversationId = '',
    conversationId = '',
    meta = null,
    maxSteps = DEFAULT_MAX_STEPS,
    timeoutMs = DEFAULT_WORKER_TIMEOUT_MS,
    enableProviderWebSearch = true,
    signal,
    onProgress,
    ignoreDisabled = false
  } = {}) {
    const parsedWindow = parseContextWindowInput(contextWindow);
    if (parsedWindow.ok === false) return parsedWindow;

    const cleanSessionId = typeof sessionId === 'string' ? sessionId.trim() : '';
    const cleanForkFromId = typeof forkFromSessionId === 'string' ? forkFromSessionId.trim() : '';
    if (cleanSessionId && cleanForkFromId) {
      return {
        ok: false,
        code: 'invalid-argument',
        error: 'sessionId and forkFromSessionId are mutually exclusive'
      };
    }
    if (cleanForkFromId) {
      return await forkWorker({
        forkFromSessionId: cleanForkFromId,
        prompt,
        role,
        cwd,
        permission,
        reasoningEffort,
        ephemeral,
        disableExtras,
        strictModel,
        outputSchema,
        idleTimeoutMs,
        enforceConfiguredCatalog,
        isolation,
        keepWorktree,
        allowedFiles,
        parentConversationId: parentConversationId || conversationId,
        contextWindow,
        maxTokens,
        maxSteps,
        timeoutMs,
        enableProviderWebSearch,
        initialSessionId,
        signal,
        onProgress,
        ignoreDisabled
      });
    }
    if (cleanSessionId) {
      return await continueWorker({
        sessionId: cleanSessionId,
        prompt,
        cwd,
        permission,
        reasoningEffort,
        disableExtras,
        strictModel,
        outputSchema,
        idleTimeoutMs,
        enforceConfiguredCatalog,
        isolation,
        keepWorktree,
        allowedFiles,
        parentConversationId: parentConversationId || conversationId,
        contextWindow,
        maxTokens,
        maxSteps,
        timeoutMs,
        enableProviderWebSearch,
        signal,
        onProgress,
        ignoreDisabled
      });
    }

    const settings = readExternalSubagentSettings(dataDir);
    if (!ignoreDisabled && !isFeatureEnabled(settings)) {
      return makeDisabledResponse();
    }

    if (typeof prompt !== 'string' || !prompt.trim()) {
      return { ok: false, code: 'prompt-required', error: 'Prompt must be a non-empty string' };
    }

    const cleanInitialId = (typeof initialSessionId === 'string' && isValidSessionId(initialSessionId))
      ? initialSessionId.trim()
      : '';
    if (cleanInitialId && activeControllers.has(cleanInitialId)) {
      return { ok: false, code: 'session-busy', error: `Session ${cleanInitialId} is currently running` };
    }

    const explicitCwd = typeof cwd === 'string' ? cwd.trim() : '';
    const effectiveRole = typeof role === 'string' && role.trim() ? role.trim().slice(0, 80) : 'External Worker';
    const resolvedParentConversationId = resolveParentConversationId({
      explicitId: parentConversationId || conversationId,
      meta,
      toolName: 'external_worker_run',
      prompt,
      role: effectiveRole,
      cwd: explicitCwd,
      allowActiveIdFallback: Boolean(explicitCwd),
      dataDir,
      home,
      env,
      appDataDir,
      now
    });
    const effectiveCwd = explicitCwd || resolveConversationWorkspaceCwd({
      conversationId: resolvedParentConversationId, dataDir, home, now
    });
    if (!effectiveCwd) return makeCwdRequiredResponse();

    let parsedTarget;
    try {
      parsedTarget = resolveTargetOrDefault(target, settings);
    } catch (err) {
      return { ok: false, code: err.code || 'invalid-target', error: err.message };
    }

    // CRITICAL: never allow escalating above the user's configured externalPermission
    const effectivePermission = resolveEffectivePermission(permission, settings.externalPermission);
    const requestedNormalized = Object.hasOwn(PERMISSION_RANK, permission) ? permission : null;
    const permissionClamped = Boolean(
      requestedNormalized && PERMISSION_RANK[requestedNormalized] > PERMISSION_RANK[effectivePermission]
    );

    const configuredEffort = parsedTarget.kind === 'codex'
      ? (settings.externalWorkerEffort || settings.externalCodexEffort)
      : settings.externalWorkerEffort;
    const effectiveReasoningEffort = (typeof reasoningEffort === 'string' && reasoningEffort.trim())
      ? reasoningEffort.trim()
      : configuredEffort;
    if (effectiveReasoningEffort && !isValidReasoningEffort(effectiveReasoningEffort)) {
      return { ok: false, code: 'invalid-reasoning-effort', error: `Invalid reasoning effort: ${effectiveReasoningEffort}` };
    }

    return await executeTrackedWorker({
      parsedTarget,
      prompt,
      role: effectiveRole,
      cwd: effectiveCwd,
      effectivePermission,
      permissionClamped,
      reasoningEffort: effectiveReasoningEffort,
      ephemeral: Boolean(ephemeral),
      disableExtras: Boolean(disableExtras),
      strictModel: Boolean(strictModel),
      outputSchema,
      idleTimeoutMs,
      enforceConfiguredCatalog: Boolean(enforceConfiguredCatalog),
      isolation,
      keepWorktree: Boolean(keepWorktree),
      allowedFiles,
      contextWindow,
      maxTokens,
      maxSteps,
      timeoutMs,
      enableProviderWebSearch,
      signal,
      onProgress,
      initialSessionId: cleanInitialId,
      parentConversationId: resolvedParentConversationId
    });
  }

  async function continueWorker({
    sessionId,
    prompt,
    cwd,
    permission,
    reasoningEffort = '',
    disableExtras = false,
    strictModel = false,
    outputSchema = null,
    idleTimeoutMs,
    enforceConfiguredCatalog = false,
    isolation = 'none',
    keepWorktree = false,
    allowedFiles = null,
    parentConversationId = '',
    conversationId = '',
    contextWindow,
    maxTokens,
    maxSteps = DEFAULT_MAX_STEPS,
    timeoutMs = DEFAULT_WORKER_TIMEOUT_MS,
    enableProviderWebSearch = true,
    signal,
    onProgress,
    ignoreDisabled = false
  } = {}) {
    const settings = readExternalSubagentSettings(dataDir);
    if (!ignoreDisabled && !isFeatureEnabled(settings)) {
      return makeDisabledResponse();
    }

    const parsedWindow = parseContextWindowInput(contextWindow);
    if (parsedWindow.ok === false) return parsedWindow;

    if (!isValidSessionId(sessionId)) {
      return { ok: false, code: 'invalid-session-id', error: 'Invalid sessionId format' };
    }
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return { ok: false, code: 'prompt-required', error: 'Prompt must be a non-empty string' };
    }

    const cleanId = sessionId.trim();
    if (activeControllers.has(cleanId)) {
      return { ok: false, code: 'session-busy', error: `Session ${cleanId} is currently running` };
    }
    const { snapshot: liveSnap } = reconcileStaleLiveWorkers({
      dataDir,
      readLiveStatusSnapshot,
      writeLiveStatusSnapshot,
      readSessionRecord,
      writeSessionRecord,
      isPidAlive,
      now,
      maxRecent: MAX_RECENT_WORKERS
    });
    const existingActive = liveSnap.active.find(r => r.sessionId === cleanId);
    if (existingActive && (!existingActive.pid || existingActive.pid === process.pid || isPidAlive(existingActive.pid))) {
      return { ok: false, code: 'session-busy', error: `Session ${cleanId} is currently running` };
    }

    const session = readSessionRecord(dataDir, cleanId);
    if (!session) {
      return { ok: false, code: 'session-not-found', error: `External worker session not found: ${cleanId}` };
    }
    if (session.ephemeral === true) {
      return { ok: false, code: 'session-ephemeral', error: `Cannot continue ephemeral session: ${cleanId}` };
    }

    const parsedTarget = parseExternalTarget(session.target);
    if (parsedTarget.kind !== 'api' && parsedTarget.kind !== 'codex') {
      return { ok: false, code: 'invalid-target', error: `Persisted session has invalid target: ${session.target}` };
    }

    // Re-clamp against current user settings in case user tightened permission
    const requestedPerm = (permission !== undefined && permission !== null && permission !== '')
      ? permission
      : (session.permission || session.effectivePermission);
    const effectivePermission = resolveEffectivePermission(requestedPerm, settings.externalPermission);
    const requestedNormalized = Object.hasOwn(PERMISSION_RANK, requestedPerm) ? requestedPerm : null;
    const permissionClamped = Boolean(
      requestedNormalized && PERMISSION_RANK[requestedNormalized] > PERMISSION_RANK[effectivePermission]
    );

    const inheritedParent = normalizeConversationId(session.parentConversationId)
      || normalizeConversationId(parentConversationId)
      || normalizeConversationId(conversationId);
    const explicitCwd = typeof cwd === 'string' ? cwd.trim() : '';
    const savedCwd = typeof session.cwd === 'string' ? session.cwd.trim() : '';
    const effectiveCwd = explicitCwd || (savedCwd
      ? resolveImplicitWorkspacePath(savedCwd, home)
      : resolveConversationWorkspaceCwd({ conversationId: inheritedParent, dataDir, home, now }));
    if (!effectiveCwd) return makeCwdRequiredResponse();

    const isCodexTarget = session.backend === 'codex' || parsedTarget.kind === 'codex';
    const configuredEffort = isCodexTarget
      ? (settings.externalWorkerEffort || settings.externalCodexEffort || '')
      : (settings.externalWorkerEffort || '');
    const effectiveReasoningEffort = (typeof reasoningEffort === 'string' && reasoningEffort.trim())
      ? reasoningEffort.trim()
      : (session.reasoningEffort || configuredEffort);
    if (effectiveReasoningEffort && !isValidReasoningEffort(effectiveReasoningEffort)) {
      return { ok: false, code: 'invalid-reasoning-effort', error: `Invalid reasoning effort: ${effectiveReasoningEffort}` };
    }

    return await executeTrackedWorker({
      parsedTarget,
      prompt,
      role: session.role || 'External Worker',
      cwd: effectiveCwd,
      effectivePermission,
      permissionClamped,
      reasoningEffort: effectiveReasoningEffort,
      ephemeral: false,
      disableExtras: Boolean(disableExtras),
      strictModel: Boolean(strictModel),
      outputSchema,
      idleTimeoutMs,
      enforceConfiguredCatalog: Boolean(enforceConfiguredCatalog),
      isolation,
      keepWorktree: Boolean(keepWorktree),
      allowedFiles,
      contextWindow,
      maxTokens,
      maxSteps,
      timeoutMs,
      enableProviderWebSearch,
      signal,
      onProgress,
      resumeSession: session,
      parentConversationId: inheritedParent
    });
  }

  async function forkWorker({
    forkFromSessionId,
    prompt,
    role = '',
    cwd,
    permission,
    reasoningEffort = '',
    ephemeral = false,
    disableExtras = false,
    strictModel = false,
    outputSchema = null,
    idleTimeoutMs,
    enforceConfiguredCatalog = false,
    isolation = 'none',
    keepWorktree = false,
    allowedFiles = null,
    parentConversationId = '',
    conversationId = '',
    contextWindow,
    maxTokens,
    maxSteps = DEFAULT_MAX_STEPS,
    timeoutMs = DEFAULT_WORKER_TIMEOUT_MS,
    enableProviderWebSearch = true,
    initialSessionId = '',
    signal,
    onProgress,
    ignoreDisabled = false
  } = {}) {
    const settings = readExternalSubagentSettings(dataDir);
    if (!ignoreDisabled && !isFeatureEnabled(settings)) {
      return makeDisabledResponse();
    }

    const parsedWindow = parseContextWindowInput(contextWindow);
    if (parsedWindow.ok === false) return parsedWindow;

    if (!isValidSessionId(forkFromSessionId)) {
      return { ok: false, code: 'invalid-session-id', error: 'Invalid forkFromSessionId format' };
    }
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return { ok: false, code: 'prompt-required', error: 'Prompt must be a non-empty string' };
    }

    const cleanSourceId = forkFromSessionId.trim();
    if (activeControllers.has(cleanSourceId)) {
      return { ok: false, code: 'session-busy', error: `Cannot fork while source session ${cleanSourceId} is running` };
    }
    const { snapshot: liveSnap } = reconcileStaleLiveWorkers({
      dataDir,
      readLiveStatusSnapshot,
      writeLiveStatusSnapshot,
      readSessionRecord,
      writeSessionRecord,
      isPidAlive,
      now,
      maxRecent: MAX_RECENT_WORKERS
    });
    const activeSource = liveSnap.active.find(r => r.sessionId === cleanSourceId);
    if (activeSource && (!activeSource.pid || activeSource.pid === process.pid || isPidAlive(activeSource.pid))) {
      return { ok: false, code: 'session-busy', error: `Cannot fork while source session ${cleanSourceId} is running` };
    }

    const source = readSessionRecord(dataDir, cleanSourceId);
    if (!source) {
      return { ok: false, code: 'session-not-found', error: `External worker session not found: ${cleanSourceId}` };
    }
    if (source.ephemeral === true) {
      return { ok: false, code: 'session-ephemeral', error: `Cannot fork ephemeral session: ${cleanSourceId}` };
    }

    const parsedTarget = parseExternalTarget(source.target);
    if (parsedTarget.kind !== 'api' && parsedTarget.kind !== 'codex') {
      return { ok: false, code: 'invalid-target', error: `Source session has invalid target: ${source.target}` };
    }
    const isCodex = parsedTarget.kind === 'codex' || source.backend === 'codex';
    const sourceCodexThreadId = typeof source.codexThreadId === 'string' ? source.codexThreadId.trim() : '';
    if (isCodex && !sourceCodexThreadId) {
      return { ok: false, code: 'missing-codex-thread', error: `Source Codex session ${cleanSourceId} has no persisted codexThreadId to fork` };
    }

    const requestedPerm = (permission !== undefined && permission !== null && permission !== '')
      ? permission
      : (source.permission || source.effectivePermission);
    const effectivePermission = resolveEffectivePermission(requestedPerm, settings.externalPermission);
    const requestedNormalized = Object.hasOwn(PERMISSION_RANK, requestedPerm) ? requestedPerm : null;
    const permissionClamped = Boolean(
      requestedNormalized && PERMISSION_RANK[requestedNormalized] > PERMISSION_RANK[effectivePermission]
    );

    const inheritedParent = normalizeConversationId(parentConversationId)
      || normalizeConversationId(conversationId)
      || normalizeConversationId(source.parentConversationId);
    const explicitCwd = typeof cwd === 'string' ? cwd.trim() : '';
    const savedCwd = typeof source.cwd === 'string' ? source.cwd.trim() : '';
    const effectiveCwd = explicitCwd || (savedCwd
      ? resolveImplicitWorkspacePath(savedCwd, home)
      : resolveConversationWorkspaceCwd({ conversationId: inheritedParent, dataDir, home, now }));
    if (!effectiveCwd) return makeCwdRequiredResponse();

    const fallbackForkEffort = isCodex
      ? (source.reasoningEffort || settings.externalWorkerEffort || settings.externalCodexEffort || '')
      : (source.reasoningEffort || settings.externalWorkerEffort || '');
    const effectiveReasoningEffort = (typeof reasoningEffort === 'string' && reasoningEffort.trim())
      ? reasoningEffort.trim()
      : fallbackForkEffort;
    if (effectiveReasoningEffort && !isValidReasoningEffort(effectiveReasoningEffort)) {
      return { ok: false, code: 'invalid-reasoning-effort', error: `Invalid reasoning effort: ${effectiveReasoningEffort}` };
    }

    const cleanInitialId = (typeof initialSessionId === 'string' && isValidSessionId(initialSessionId))
      ? initialSessionId.trim()
      : '';
    const forkedSessionId = cleanInitialId || generateSessionId(isCodex ? 'codex' : 'ext');
    const clonedSeed = structuredClone(source);
    clonedSeed.sessionId = forkedSessionId;
    clonedSeed.forkedFromSessionId = cleanSourceId;
    if (isCodex) {
      clonedSeed.codexThreadId = '';
      clonedSeed.resumeCommand = '';
      clonedSeed.forkedFromThreadId = sourceCodexThreadId;
    }

    const effectiveRole = (typeof role === 'string' && role.trim())
      ? role.trim().slice(0, 80)
      : (source.role || 'External Worker');

    return await executeTrackedWorker({
      parsedTarget,
      prompt,
      role: effectiveRole,
      cwd: effectiveCwd,
      effectivePermission,
      permissionClamped,
      reasoningEffort: effectiveReasoningEffort,
      ephemeral: Boolean(ephemeral),
      disableExtras: Boolean(disableExtras),
      strictModel: Boolean(strictModel),
      outputSchema,
      idleTimeoutMs,
      enforceConfiguredCatalog: Boolean(enforceConfiguredCatalog),
      isolation,
      keepWorktree: Boolean(keepWorktree),
      allowedFiles,
      forkFromThreadId: isCodex ? sourceCodexThreadId : '',
      forkedFromSessionId: cleanSourceId,
      contextWindow,
      maxTokens,
      maxSteps,
      timeoutMs,
      enableProviderWebSearch,
      signal,
      onProgress,
      resumeSession: clonedSeed,
      initialSessionId: forkedSessionId,
      parentConversationId: inheritedParent
    });
  }

  async function sendMessage(opts = {}) {
    const cleanId = typeof opts?.sessionId === 'string' ? opts.sessionId.trim() : '';
    if (cleanId) {
      return await continueWorker(opts);
    }
    return await runWorker(opts);
  }

  function getWorkerStatus({ sessionId, conversationId = '', includeUnscoped = false } = {}) {
    const { snapshot: snap } = reconcileStaleLiveWorkers({
      dataDir,
      readLiveStatusSnapshot,
      writeLiveStatusSnapshot,
      readSessionRecord,
      writeSessionRecord,
      isPidAlive,
      now,
      maxRecent: MAX_RECENT_WORKERS
    });
    const nowMs = now();
    const active = snap.active.map(entry => {
      if (entry.pid && entry.pid !== process.pid && !isPidAlive(entry.pid)) {
        return { ...entry, status: 'stale' };
      }
      const stall = computeStallState(entry, { nowMs });
      if (stall.stalled) {
        return {
          ...entry,
          stalled: true,
          silentMs: stall.silentMs,
          stallWarning: stall.stallWarning
        };
      }
      return entry;
    });
    const recent = snap.recent;

    if (sessionId) {
      const cleanId = String(sessionId).trim();
      const foundActive = active.find(r => r.sessionId === cleanId || r.runId === cleanId);
      if (foundActive) {
        return { ok: true, found: true, worker: foundActive, active, recent };
      }
      const foundRecent = recent.find(r => r.sessionId === cleanId || r.runId === cleanId);
      if (foundRecent) {
        return { ok: true, found: true, worker: foundRecent, active, recent };
      }
      const persisted = readSessionRecord(dataDir, cleanId);
      if (persisted) {
        const detail = buildNormalizedSessionDetail(persisted);
        return {
          ok: true,
          found: true,
          worker: {
            backend: detail.backend,
            sessionId: detail.sessionId,
            ...(detail.parentConversationId ? { parentConversationId: detail.parentConversationId } : {}),
            role: detail.role,
            target: detail.target,
            providerName: detail.providerName,
            model: detail.model,
            ...(detail.codexSource ? { codexSource: detail.codexSource } : {}),
            ...(detail.codexThreadId ? { codexThreadId: detail.codexThreadId } : {}),
            ...(detail.reasoningEffort ? { reasoningEffort: detail.reasoningEffort } : {}),
            ...(detail.resumeCommand ? { resumeCommand: detail.resumeCommand } : {}),
            cwd: detail.cwd,
            permission: detail.permission,
            status: detail.status,
            phase: detail.phase,
            step: detail.step,
            maxSteps: detail.maxSteps,
            startedAt: detail.startedAt,
            updatedAt: detail.updatedAt,
            finishedAt: detail.finishedAt,
            durationMs: detail.durationMs,
            usage: detail.usage,
            contextWindow: detail.contextWindow,
            requestedContextWindow: detail.requestedContextWindow ?? null,
            observedWindow: detail.observedWindow ?? null,
            ...(detail.compactionUsage ? { compactionUsage: detail.compactionUsage } : {}),
            speedTps: detail.speedTps,
            touchedFiles: detail.touchedFiles,
            totalAdded: detail.totalAdded,
            totalRemoved: detail.totalRemoved
          },
          active,
          recent
        };
      }
      return { ok: false, found: false, code: 'session-not-found', error: `Worker session not found: ${cleanId}` };
    }

    const filterConvId = normalizeConversationId(conversationId);
    if (filterConvId) {
      const matchesConv = entry => {
        const pid = normalizeConversationId(entry?.parentConversationId);
        if (pid) return pid === filterConvId;
        return includeUnscoped === true;
      };
      return {
        ok: true,
        updatedAt: snap.updatedAt,
        conversationId: filterConvId,
        active: active.filter(matchesConv),
        recent: recent.filter(matchesConv),
        totalActiveCount: active.length,
        totalRecentCount: recent.length
      };
    }

    return {
      ok: true,
      updatedAt: snap.updatedAt,
      active,
      recent,
      totalActiveCount: active.length,
      totalRecentCount: recent.length
    };
  }

  function getSessionDetail({ sessionId } = {}) {
    const cleanId = typeof sessionId === 'string' ? sessionId.trim() : '';
    if (!isValidSessionId(cleanId)) {
      return { ok: false, code: 'invalid-session-id', error: 'Invalid sessionId format' };
    }
    const raw = readSessionRecord(dataDir, cleanId);
    if (!raw) {
      return { ok: false, code: 'session-not-found', error: `Worker session not found: ${cleanId}` };
    }
    const detail = buildNormalizedSessionDetail(raw);
    if (detail.status === 'running') {
      const stall = computeStallState(detail, { nowMs: now() });
      if (stall.stalled) Object.assign(detail, stall);
    }
    return { ok: true, session: detail };
  }

  function clearRecentWorkers({ conversationId = '' } = {}) {
    const snap = readLiveStatusSnapshot(dataDir);
    const filterConvId = normalizeConversationId(conversationId);
    const activeIds = new Set(snap.active.map(r => r.sessionId).filter(Boolean));

    if (filterConvId) {
      const removedIds = new Set();
      const keptRecent = [];
      for (const r of snap.recent) {
        if (normalizeConversationId(r?.parentConversationId) === filterConvId) {
          if (r?.sessionId) removedIds.add(r.sessionId);
        } else {
          keptRecent.push(r);
        }
      }
      const clearedCount = snap.recent.length - keptRecent.length;
      if (clearedCount > 0) {
        writeLiveStatusSnapshot(dataDir, {
          ...snap,
          recent: keptRecent
        });
      }
      let deletedFiles = 0;
      const dir = sessionsDirPath(dataDir);
      if (existsSync(dir)) {
        try {
          for (const name of readdirSync(dir)) {
            if (!name.endsWith('.json')) continue;
            const sid = name.slice(0, -5);
            if (activeIds.has(sid)) continue;
            let shouldDelete = removedIds.has(sid);
            if (!shouldDelete) {
              const rec = readSessionRecord(dataDir, sid);
              if (rec && normalizeConversationId(rec.parentConversationId) === filterConvId) {
                shouldDelete = true;
              }
            }
            if (!shouldDelete) continue;
            try {
              unlinkSync(join(dir, name));
              deletedFiles += 1;
            } catch {}
          }
        } catch {}
      }
      return {
        ok: true,
        conversationId: filterConvId,
        clearedCount,
        deletedFiles,
        active: snap.active.filter(r => normalizeConversationId(r?.parentConversationId) === filterConvId),
        recent: []
      };
    }

    const clearedCount = snap.recent.length;
    writeLiveStatusSnapshot(dataDir, {
      ...snap,
      recent: []
    });

    let deletedFiles = 0;
    const dir = sessionsDirPath(dataDir);
    if (existsSync(dir)) {
      try {
        for (const name of readdirSync(dir)) {
          if (!name.endsWith('.json')) continue;
          const sid = name.slice(0, -5);
          if (activeIds.has(sid)) continue;
          try {
            unlinkSync(join(dir, name));
            deletedFiles += 1;
          } catch {}
        }
      } catch {}
    }

    return {
      ok: true,
      clearedCount,
      deletedFiles,
      active: snap.active,
      recent: []
    };
  }

  function deleteSession({ sessionId } = {}) {
    const cleanId = typeof sessionId === 'string' ? sessionId.trim() : '';
    if (!isValidSessionId(cleanId)) {
      return { ok: false, code: 'invalid-session-id', error: 'Invalid sessionId format' };
    }

    const snap = readLiveStatusSnapshot(dataDir);
    const activeEntry = snap.active.find(r => r.sessionId === cleanId);
    const isAliveActive = activeControllers.has(cleanId)
      || Boolean(activeEntry && (!activeEntry.pid || activeEntry.pid === process.pid || isPidAlive(activeEntry.pid)));
    if (isAliveActive) {
      return { ok: false, code: 'session-active', error: `Cannot delete running session: ${cleanId}` };
    }

    const nextActive = snap.active.filter(r => r.sessionId !== cleanId);
    const nextRecent = snap.recent.filter(r => r.sessionId !== cleanId);
    const removedFromLive = nextActive.length !== snap.active.length || nextRecent.length !== snap.recent.length;
    if (removedFromLive) {
      writeLiveStatusSnapshot(dataDir, {
        ...snap,
        active: nextActive,
        recent: nextRecent
      });
    }

    let removedFile = false;
    const fp = sessionFilePath(dataDir, cleanId);
    if (existsSync(fp)) {
      try {
        unlinkSync(fp);
        removedFile = true;
      } catch {}
    }

    return {
      ok: true,
      sessionId: cleanId,
      deleted: removedFromLive || removedFile,
      active: nextActive,
      recent: nextRecent
    };
  }

  function abortWorker({ sessionId } = {}) {
    const cleanId = typeof sessionId === 'string' ? sessionId.trim() : '';
    if (!isValidSessionId(cleanId)) {
      return { ok: false, code: 'invalid-session-id', error: 'Invalid sessionId format' };
    }

    let inProcess = false;
    const controller = activeControllers.get(cleanId);
    if (controller) {
      inProcess = true;
      controller.abort(createAbortError('Aborted by user'));
    }

    const markerDir = join(dataDir, 'external-workers', 'abort');
    mkdirSync(markerDir, { recursive: true, mode: 0o700 });
    atomicWriteJson(abortMarkerPath(dataDir, cleanId), {
      sessionId: cleanId,
      abortedAt: now(),
      byPid: process.pid
    }, { mode: 0o600, dirMode: 0o700 });

    return { ok: true, sessionId: cleanId, signaled: true, inProcess };
  }

  function markSessionError({ sessionId, error = 'Subagent execution failed' } = {}) {
    const cleanId = typeof sessionId === 'string' ? sessionId.trim() : '';
    if (!isValidSessionId(cleanId)) return { ok: false, code: 'invalid-session-id' };
    const ts = now();
    const errText = truncateText(error || 'Subagent execution failed', 500);
    const snap = readLiveStatusSnapshot(dataDir);
    const existing = snap.active.find(r => r.sessionId === cleanId);
    if (existing) {
      finalizeLiveRecord({
        ...existing,
        status: 'failed',
        phase: 'failed',
        finishedAt: ts,
        updatedAt: ts,
        error: errText
      });
    }
    const raw = readSessionRecord(dataDir, cleanId);
    if (raw && raw.status === 'running') {
      raw.status = 'failed';
      raw.phase = 'failed';
      raw.finishedAt = ts;
      raw.updatedAt = ts;
      raw.error = errText;
      writeSessionRecord(dataDir, cleanId, raw);
    }
    return { ok: true, sessionId: cleanId };
  }

  return {
    allocateSessionId,
    listWorkers,
    ask,
    runWorker,
    continueWorker,
    forkWorker,
    sendMessage,
    getWorkerStatus,
    getSessionDetail,
    clearRecentWorkers,
    deleteSession,
    abortWorker,
    markSessionError
  };
}
