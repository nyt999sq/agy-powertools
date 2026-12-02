import { createRequire } from 'node:module';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fields, first, nested, string, milliseconds } from './protobuf.mjs';

let DatabaseSync;
try {
  ({ DatabaseSync } = process.getBuiltinModule?.('node:sqlite')
    || (typeof import.meta?.url === 'string' && import.meta.url.startsWith('file:')
      ? createRequire(import.meta.url)('node:sqlite')
      : (typeof require === 'function' ? require('node:sqlite') : {})));
} catch { /* Older Node uses transcript fallback. */ }
const cache = new Map();
const DATABASE_CACHE_LIMIT = 128;
// Verified Antigravity model enums, independent of the generations in a conversation.
const KNOWN_MODEL_ENUMS = new Map([
  [342, 'GPT-OSS 120B (Medium)'],
  [1016, 'Gemini 3.1 Pro (High)'],
  [1026, 'Claude Opus 4.6 (Thinking)'],
  [1035, 'Claude Sonnet 4.6 (Thinking)'],
  [1071, 'Gemini 3.6 Flash (High)'],
  [1132, 'Gemini 3.5 Flash (High)'],
  [1298, 'Gemini 3.7 Flash'],
  [1318, 'Gemini 3.8 Flash'],
  [1319, 'Gemini 3.8 Flash (Medium)'],
  [1320, 'Gemini 3.8 Flash'],
  [1401, 'Claude Opus 5.5 (Medium)'],
  [1402, 'Claude Opus 5.5 (High)'],
  [1417, 'Gemini 4 Argon (High)'],
  [1418, 'Gemini 4 Argon (Medium)'],
  [1419, 'Gemini 4 Argon (Low)'],
  [1427, 'Gemini 4 Carbon (High)'],
  [1437, 'Gemini 4 Carbon (Medium)'],
  [1525, 'Gemini 4 Hydrogen (High)'],
  [1526, 'Gemini 4 Hydrogen (Medium)'],
  [1528, 'Gemini 4 Hydrogen (XHigh)'],
  [1530, 'Gemini 4 Hydrogen (High)'],
  [1532, 'Gemini 4 Neon (High)'],
  [1533, 'Gemini 4 Neon (Medium)'],
  [1535, 'Gemini 4 Neon (XHigh)'],
  [1537, 'Orchestrator (Neon)'],
  [1668, 'Orchestrator (Argon)'],
  [1669, 'Gemini 4 Hydrogen (Orchestrator)']
]);

// Field numbers verified against Antigravity 2.31.0's bundled descriptors.
export function decodeGeneration(bytes) {
  const generation = fields(bytes);
  const chat = nested(generation, 1); // CortexStepGeneratorMetadata.chat_model
  const plannerConfig = nested(generation, 3); // CascadePlannerConfig
  const planExecute = nested(plannerConfig, 60); // PlanExecuteConfig
  const usage = nested(chat, 4); // ChatModelMetadata.usage
  const start = nested(chat, 9);
  const context = nested(start, 10); // ChatStartMetadata.context_window_metadata
  const breakdown = nested(context, 3);
  const modelEnum = first(chat, 3, 0) || null;
  const executionModelEnum = first(planExecute, 1, 0) || null;
  return {
    executionId: string(generation, 4), error: string(generation, 5),
    stepIndices: (generation.get(2) || []).flatMap(value => {
      if (typeof value === 'number') return [value];
      const indices = []; let index = 0, shift = 0;
      for (const byte of value) { index |= (byte & 127) << shift; if (byte & 128) shift += 7; else { indices.push(index); index = 0; shift = 0; } }
      return indices;
    }),
    modelName: string(chat, 21) || string(chat, 19) || KNOWN_MODEL_ENUMS.get(modelEnum) || '',
    modelEnum,
    executionModelEnum,
    role: executionModelEnum ? (modelEnum === executionModelEnum ? 'execution' : 'planner') : '',
    providerInputTokens: usage.has(2) || usage.has(5) ? first(usage, 2, 0) + first(usage, 5, 0) : null,
    inputTokens: first(usage, 2, 0), cacheReadTokens: first(usage, 5, 0),
    outputTokens: first(usage, 3, 0),
    thinkingTokens: first(usage, 9, 0), responseTokens: first(usage, 10, 0),
    requestId: (() => { for (const bytes of chat.get(20) || []) { const entry = fields(bytes); if (string(entry, 1) === 'request_id') return string(entry, 2); } return ''; })(),
    retries: first(chat, 14, 0),
    retryErrors: (chat.get(17) || []).map(bytes=>string(fields(bytes),3)).filter(Boolean),
    ttftMs: milliseconds(first(chat, 11)), streamingMs: milliseconds(first(chat, 12)),
    context: first(context, 4, 0) > 0 ? {
      usedTokens: first(context, 1, 0), maxTokens: first(context, 4),
      categories: (breakdown.get(1) || []).map((bytes, index) => {
        const group = fields(bytes);
        const children = (group.get(5) || []).map(bytes => {
          const child = fields(bytes);
          return { label: string(child, 1), tokens: first(child, 3, 0) };
        });
        return { key: `group-${index}`, label: string(group, 1), tokens: first(group, 4, 0), children, tone: 'active' };
      })
    } : null
  };
}

function estimateTextTokens(text = '') {
  if (!text) return 0;
  let cjk = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if ((code >= 0x4E00 && code <= 0x9FFF) || (code >= 0x3400 && code <= 0x4DBF) || (code >= 0x3000 && code <= 0x303F) || (code >= 0xFF00 && code <= 0xFFEF)) cjk++;
  }
  const other = text.length - cjk;
  return Math.ceil(cjk * 1.15 + other / 3.8);
}

export function decodeCheckpointTokens(stepPayload) {
  if (!stepPayload || !stepPayload.length) return 0;
  try {
    const payload = fields(stepPayload);
    const cp = nested(payload, 30);
    if (!cp || !cp.size) return 0;
    const summary = string(cp, 5);
    let tokens = estimateTextTokens(summary);
    for (const reqBuf of cp.get(30) || []) {
      if (typeof reqBuf === 'number') continue;
      const reqText = string(fields(reqBuf), 1);
      tokens += estimateTextTokens(reqText);
    }
    const artifactCount = (cp.get(14) || []).length;
    tokens += Math.min(artifactCount, 200) * 35;
    return tokens > 0 ? Math.max(500, tokens) : 0;
  } catch { return 0; }
}

export function classifyCheckpoint(stepPayload, { status = null, hasStatus = false, hasPayload = true } = {}) {
  if (!hasPayload) {
    return { isCompaction: !hasStatus || status === 3 || status === 5, summaryTokens: 0 };
  }
  if (stepPayload && stepPayload.length) {
    try {
      const payload = fields(stepPayload);
      const cp = nested(payload, 30);
      if (cp && cp.size) {
        if (string(cp, 5)) {
          return { isCompaction: true, summaryTokens: decodeCheckpointTokens(stepPayload) };
        }
        // Payload field 30 without field 5 (summary) is a non-compaction checkpoint
        // (e.g. early-turn title/intent summary with field 4).
        return { isCompaction: false, summaryTokens: 0 };
      }
      // Antigravity strips field 30 and marks status = 5 (CLEARED) when a newer compaction
      // supersedes a historical compaction step.
      if (hasStatus && status === 5) {
        return { isCompaction: true, summaryTokens: 0 };
      }
      return { isCompaction: false, summaryTokens: 0 };
    } catch {
      return { isCompaction: false, summaryTokens: 0 };
    }
  }
  if (hasStatus && status === 5) {
    return { isCompaction: true, summaryTokens: 0 };
  }
  return { isCompaction: false, summaryTokens: 0 };
}

function fieldString(map, number) {
  const val = first(map, number);
  return val && typeof val !== 'number' ? Buffer.from(val).toString('utf8') : '';
}

export function parseWorkspaceUri(uri = '') {
  const raw = String(uri || '').trim();
  if (!raw) return null;
  let path = raw;
  if (/^file:\/\//i.test(path)) {
    path = path.replace(/^file:\/\//i, '');
    if (/^localhost\//i.test(path)) path = path.slice('localhost'.length);
  } else if (/^vscode-remote:\/\//i.test(path)) {
    path = path.replace(/^vscode-remote:\/\/[^/]*/i, '');
  }
  try {
    path = decodeURIComponent(path);
  } catch { /* Keep raw path if percent-encoding is malformed. */ }
  path = path.replace(/\\/g, '/');
  if (/^\/[a-zA-Z]:(?:\/|$)/.test(path)) path = path.slice(1);
  if (path.length > 1) path = path.replace(/\/+$/, '');
  if (!path) return null;
  const segments = path.split('/').filter(Boolean);
  const name = segments.at(-1) || path;
  return { name, path };
}

export function decodeWorkspaceMetadata(bytes) {
  if (!bytes || !bytes.length) return null;
  try {
    const root = fields(bytes);
    for (const buf of root.get(1) || []) {
      if (!buf || typeof buf === 'number' || !buf.length) continue;
      try {
        const w = fields(buf);
        const parsed = parseWorkspaceUri(fieldString(w, 1) || fieldString(w, 2));
        if (parsed) return parsed;
      } catch { /* Ignore malformed workspace entry. */ }
    }
  } catch { /* Ignore malformed trajectory metadata blobs. */ }
  return null;
}

export function readDatabase(appDataDir, conversationId, { force = false } = {}) {
  const path = join(appDataDir, 'conversations', `${conversationId}.db`);
  if (!DatabaseSync || !existsSync(path)) return null;
  // WAL may change without touching the main database.
  const stamp = [path, `${path}-wal`].map(p => { try { const s = statSync(p); return `${s.mtimeMs}:${s.size}`; } catch { return ''; } }).join('|');
  const cached = cache.get(path);
  if (!force && cached?.stamp === stamp) {
    cache.delete(path);
    cache.set(path, cached);
    return cached.value;
  }
  let db;
  try {
    db = new DatabaseSync(path, { readOnly: true });
    db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout=1000;');
    const generations = [];
    const coveredSteps = new Set();
    const coveredRequestIds = new Set();
    for (const row of db.prepare('SELECT idx, data FROM gen_metadata ORDER BY idx').all()) {
      try {
        const g = { index: row.idx, ...decodeGeneration(row.data) };
        generations.push(g);
        for (const si of g.stepIndices || []) coveredSteps.add(si);
        if (g.requestId) coveredRequestIds.add(g.requestId);
      } catch { /* Incomplete record. */ }
    }
    const genModelsByStep = [];
    for (const g of generations) {
      const resolved = g.modelName || KNOWN_MODEL_ENUMS.get(g.modelEnum);
      if (!resolved) continue;
      const maxStep = Array.isArray(g.stepIndices) && g.stepIndices.length ? Math.max(...g.stepIndices) : -1;
      genModelsByStep.push({ step: maxStep, genIndex: g.index, modelEnum: g.modelEnum || null, modelName: resolved });
    }
    const resolvePrecedingModel = (stepIdx, modelEnum) => {
      let best = null, matchingEnum = null;
      const later = (a, b) => !b || a.step > b.step || (a.step === b.step && a.genIndex > b.genIndex);
      for (const item of genModelsByStep) {
        if (item.step < 0 || item.step >= stepIdx) continue;
        if (later(item, best)) best = item;
        if (modelEnum && item.modelEnum === modelEnum && later(item, matchingEnum)) matchingEnum = item;
      }
      return matchingEnum?.modelName || KNOWN_MODEL_ENUMS.get(modelEnum) || best?.modelName || '';
    };
    const times = new Map();
    const checkpointSteps = [];
    const checkpointRequests = [];
    const checkpointRows = [];
    const cols = db.prepare('PRAGMA table_info(steps)').all().map(col => col.name);
    const hasStepType = cols.includes('step_type');
    const hasStatus = cols.includes('status');
    const hasPayload = cols.includes('step_payload');
    const stepQuery = hasStepType
      ? `SELECT idx, step_type${hasStatus ? ', status' : ''}, metadata FROM steps ORDER BY idx`
      : 'SELECT idx, metadata FROM steps ORDER BY idx';
    for (const row of db.prepare(stepQuery).all()) {
      try {
        const f = fields(row.metadata);
        const createdMs = milliseconds(first(f, 1));
        const viewableMs = milliseconds(first(f, 6));
        const finishedMs = milliseconds(first(f, 7));
        const completedMs = milliseconds(first(f, 8));
        const startedMs = milliseconds(first(f, 32));
        times.set(row.idx, { createdMs, viewableMs, finishedMs, completedMs, startedMs });
        if (hasStepType && row.step_type === 23) {
          checkpointRows.push({
            idx: row.idx,
            status: hasStatus ? row.status : null,
            metaFields: f,
            createdMs,
            finishedMs,
            completedMs,
            startedMs
          });
        }
      } catch {
        if (hasStepType && row.step_type === 23) {
          checkpointRows.push({
            idx: row.idx,
            status: hasStatus ? row.status : null,
            metaFields: null,
            createdMs: null,
            finishedMs: null,
            completedMs: null,
            startedMs: null
          });
        }
      }
    }
    let latestCheckpoint = null;
    const payloadStmt = hasPayload && checkpointRows.length
      ? db.prepare('SELECT step_payload FROM steps WHERE idx = ?')
      : null;
    for (const row of checkpointRows) {
      let stepPayload = null;
      if (payloadStmt) {
        try { stepPayload = payloadStmt.get(row.idx)?.step_payload ?? null; } catch {}
      }
      const { isCompaction, summaryTokens } = classifyCheckpoint(stepPayload, {
        status: row.status,
        hasStatus,
        hasPayload
      });
      if (isCompaction) {
        checkpointSteps.push(row.idx);
        if (!hasStatus || row.status === 3) {
          latestCheckpoint = { stepIndex: row.idx, summaryTokens };
        }
      }
      const f = row.metaFields;
      if (f && !coveredSteps.has(row.idx)) {
        // CHECKPOINT LLM calls record token usage in steps.metadata field 9 (mirrored in 28.2)
        // without creating a gen_metadata row. Keep them separate from generations so context
        // window calculations remain unaffected.
        const usage9 = f.has(9) ? nested(f, 9) : null;
        const hasUsage9 = Boolean(
          usage9 && usage9.size &&
          (first(usage9, 2, 0) > 0 || first(usage9, 3, 0) > 0 || first(usage9, 5, 0) > 0)
        );
        const usage = hasUsage9 ? usage9 : nested(nested(f, 28), 2);
        if (usage && usage.size) {
          const modelEnum = first(usage, 1, 0) || null;
          const inputTokens = first(usage, 2, 0);
          const outputTokens = first(usage, 3, 0);
          const cacheReadTokens = first(usage, 5, 0);
          const thinkingTokens = first(usage, 9, 0);
          const responseTokens = first(usage, 10, 0);
          const requestId = string(usage, 7) || string(usage, 11) || string(f, 35) || '';
          if ((inputTokens > 0 || outputTokens > 0 || cacheReadTokens > 0) && (!requestId || !coveredRequestIds.has(requestId))) {
            const endMs = row.completedMs ?? row.finishedMs;
            const startAnchorMs = Number.isFinite(row.createdMs) ? row.createdMs : row.startedMs;
            const durationMs = Number.isFinite(startAnchorMs) && Number.isFinite(endMs) && endMs >= startAnchorMs
              ? endMs - startAnchorMs
              : null;
            const modelName = resolvePrecedingModel(row.idx, modelEnum);
            if (requestId) coveredRequestIds.add(requestId);
            checkpointRequests.push({
              stepIndex: row.idx,
              modelEnum,
              modelName,
              requestId,
              timestampMs: Number.isFinite(startAnchorMs) ? startAnchorMs : (Number.isFinite(endMs) ? endMs : null),
              durationMs,
              inputTokens,
              cacheReadTokens,
              outputTokens,
              thinkingTokens,
              responseTokens,
              isCompaction
            });
          }
        }
      }
    }
    let workspace = null;
    try {
      const metaRow = db.prepare("SELECT data FROM trajectory_metadata_blob WHERE id = 'main'").get();
      if (metaRow?.data) workspace = decodeWorkspaceMetadata(metaRow.data);
    } catch { /* Older or minimal conversation DBs may omit trajectory_metadata_blob. */ }
    const value = { generations, times, checkpointSteps, latestCheckpoint, checkpointRequests, workspace };
    cache.delete(path);
    if (cache.size >= DATABASE_CACHE_LIMIT) cache.delete(cache.keys().next().value);
    cache.set(path, { stamp, value });
    return value;
  } catch { return null; }
  finally { db?.close(); }
}
