import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { readDatabase } from './database.mjs';
import { distributionProjects, isBufferedTailFlush, projectIdentity, resolveRequestSpeed, summarizeProjects } from './dashboard.mjs';

export { distributionProjects, projectIdentity, summarizeProjects };

const DASHBOARD_CACHE_TTL_MS = 30000;
const CLI_APP_DIR_NAME = 'antigravity-cli';
const DESKTOP_APP_DIR_NAME = 'antigravity';

export function requestEvents(database, conversationId, generationOwners) {
  const projectName = database?.workspace?.name || '';
  const projectPath = database?.workspace?.path || '';
  const generations = (database?.generations || []).filter(g => g.modelName || g.error || g.outputTokens);
  const knownExecutionEnum = generations.find(g => g.executionModelEnum)?.executionModelEnum || null;
  const genEvents = generations.map(g => {
    const times = g.stepIndices.map(index => database.times.get(index)).filter(Boolean);
    const created = times.map(t => t.createdMs).filter(Number.isFinite);
    const timestampMs = created.length ? Math.min(...created) : null;
    const role = g.role || (knownExecutionEnum && g.modelEnum ? (g.modelEnum === knownExecutionEnum ? 'execution' : 'planner') : '');
    // Exclude TTFT for genuine streamed responses so slow prefill/queueing doesn't distort decode speed,
    // while keeping whole-request fallback for buffered providers and extreme short-tail buffered flushes.
    const { durationMs, tpsDurationMs, tps, wholeTps, tpsMode } = resolveRequestSpeed({
      outputTokens: g.outputTokens,
      ttftMs: g.ttftMs,
      streamingMs: g.streamingMs
    });
    const stepIndex = g.stepIndices.reduce((first, index) => Number.isInteger(index) && (first == null || index < first) ? index : first, null);
    return { stepIndex, ...(generationOwners && { turnStepIndexStart: generationOwners.get(g) ?? null }),
      id: g.requestId || `${g.executionId}:${g.index}:${timestampMs}:${g.modelName}`, conversationId, projectName, projectPath, timestampMs,
      model: g.modelName, role, inputTokens: g.inputTokens, cacheReadTokens: g.cacheReadTokens, outputTokens: g.outputTokens,
      cacheHitPercent: g.inputTokens + g.cacheReadTokens > 0 ? Number((g.cacheReadTokens / (g.inputTokens + g.cacheReadTokens) * 100).toFixed(1)) : null,
      thinkingTokens: g.thinkingTokens, responseTokens: g.responseTokens, ttftMs: g.ttftMs, streamingMs: g.streamingMs,
      durationMs, tpsDurationMs, tps, wholeTps, tpsMode,
      error: g.error || '', status: g.error ? 'error' : g.outputTokens > 0 ? 'success' : 'recorded', retries: g.retries, retryErrors:g.retryErrors||[] };
  });
  const checkpointEvents = (database?.checkpointRequests || []).map(cp => {
    const isCompaction = cp.isCompaction !== false;
    const { durationMs, tpsDurationMs, tps, wholeTps, tpsMode } = resolveRequestSpeed({
      outputTokens: cp.outputTokens,
      ttftMs: null,
      streamingMs: null,
      durationMs: cp.durationMs
    });
    const inputTokens = cp.inputTokens || 0;
    const cacheReadTokens = cp.cacheReadTokens || 0;
    const outputTokens = cp.outputTokens || 0;
    const totalIn = inputTokens + cacheReadTokens;
    return {
      stepIndex: cp.stepIndex,
      id: cp.requestId || `checkpoint:${conversationId}:${cp.stepIndex}:${cp.timestampMs || 0}`,
      conversationId,
      projectName,
      projectPath,
      timestampMs: cp.timestampMs ?? null,
      model: cp.modelName,
      role: isCompaction ? 'compaction' : 'checkpoint',
      kind: isCompaction ? 'compaction' : 'checkpoint',
      inputTokens,
      cacheReadTokens,
      outputTokens,
      cacheHitPercent: totalIn > 0 ? Number((cacheReadTokens / totalIn * 100).toFixed(1)) : null,
      thinkingTokens: cp.thinkingTokens || 0,
      responseTokens: cp.responseTokens || 0,
      ttftMs: null,
      streamingMs: null,
      durationMs,
      tpsDurationMs,
      tps,
      wholeTps,
      tpsMode,
      error: '',
      status: outputTokens > 0 ? 'success' : 'recorded',
      retries: 0,
      retryErrors: []
    };
  });
  if (!checkpointEvents.length) return genEvents;
  return genEvents.concat(checkpointEvents).sort((a, b) => (a.timestampMs || 0) - (b.timestampMs || 0) || (a.stepIndex ?? 0) - (b.stepIndex ?? 0));
}

const usageDirKey = dataDir => process.platform === 'win32' ? dataDir.toLowerCase() : dataDir;

function resolveUsageDataSources(appDataDir, options) {
  const resolvedPrimaryDir = typeof appDataDir === 'string' && appDataDir.trim() ? resolve(appDataDir.trim()) : '';
  if (!resolvedPrimaryDir) return [];
  const env = options?.env || process.env;
  const configuredCliDir = typeof options?.cliDataDir === 'string' ? options.cliDataDir : env.ANTIGRAVITY_CLI_DATA_DIR;
  const cliDir = typeof configuredCliDir === 'string'
    ? (configuredCliDir.trim() ? resolve(configuredCliDir.trim()) : '')
    : (basename(resolvedPrimaryDir).toLowerCase() === DESKTOP_APP_DIR_NAME
        ? join(dirname(resolvedPrimaryDir), CLI_APP_DIR_NAME)
        : '');
  const cliKey = usageDirKey(cliDir);
  const includeCli = options?.includeCli !== false;
  const candidateDirs = [];
  if (cliDir && includeCli) candidateDirs.push(cliDir);
  if (Array.isArray(options?.extraDirs)) {
    for (const extraDir of options.extraDirs) {
      if (typeof extraDir === 'string' && extraDir.trim()) candidateDirs.push(resolve(extraDir.trim()));
    }
  }
  const seenKeys = new Set([usageDirKey(resolvedPrimaryDir)]);
  const sources = [{ dataDir: resolvedPrimaryDir, source: 'app' }];
  for (const dataDir of candidateDirs) {
    const key = usageDirKey(dataDir);
    if (seenKeys.has(key) || (!includeCli && key === cliKey)) continue;
    seenKeys.add(key);
    sources.push({ dataDir, source: key === cliKey ? 'cli' : 'app' });
  }
  return sources;
}

export function resolveUsageDataDirs(appDataDir, options = {}) {
  return resolveUsageDataSources(appDataDir, options).map(({ dataDir }) => dataDir);
}

const DB_FILE_NAME_RE = /^[\w-]+\.db$/;
const DB_CACHE_VERSION = 3;
const DB_CACHE_FLUSH_INTERVAL_MS = 300000;
const ARCHIVE_MEM_TTL_MS = 300000;

let cache;
const fileEventsCache = new Map();
let fileCacheKey = '';
const loadedDiskDirs = new Set();
const diskDirtyDirs = new Set();
const diskFlushAt = new Map();
const archiveMemCache = new Map();

function fileStamp(filePath) {
  try {
    const s = statSync(filePath);
    return `${s.mtimeMs}:${s.size}`;
  } catch {
    return '';
  }
}

function loadDbEventsCache(dataDir, convDir, source) {
  if (loadedDiskDirs.has(dataDir)) return;
  loadedDiskDirs.add(dataDir);
  const cachePath = join(dataDir, 'plugin_data', 'agy-powertools', 'db-events-cache.json');
  try {
    const parsed = JSON.parse(readFileSync(cachePath, 'utf8'));
    if (parsed?.version !== DB_CACHE_VERSION || !parsed.files || typeof parsed.files !== 'object') return;
    for (const [name, entry] of Object.entries(parsed.files)) {
      if (!DB_FILE_NAME_RE.test(name)) continue;
      if (typeof entry?.stamp !== 'string' || !Array.isArray(entry?.events)) continue;
      let valid = true;
      const events = [];
      for (const r of entry.events) {
        if (!r || typeof r !== 'object' || typeof r.id !== 'string' || typeof r.conversationId !== 'string' || !Array.isArray(r.retryErrors)) {
          valid = false;
          break;
        }
        events.push(normalizeArchivedEvent(r, source));
      }
      if (!valid) continue;
      if (entry.events.some(event => event.source !== source)) diskDirtyDirs.add(dataDir);
      fileEventsCache.set(join(convDir, name), { stamp: entry.stamp, events });
    }
  } catch { /* Missing or invalid disk cache falls back to cold scan. */ }
}

function saveDbEventsCache(dataDir, convDir, activeFileNames) {
  const directory = join(dataDir, 'plugin_data', 'agy-powertools');
  const cachePath = join(directory, 'db-events-cache.json');
  const files = {};
  for (const name of activeFileNames) {
    const entry = fileEventsCache.get(join(convDir, name));
    if (entry) files[name] = entry;
  }
  const temp = join(directory, `db-events-cache-${randomUUID()}.tmp`);
  try {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    writeFileSync(temp, JSON.stringify({ version: DB_CACHE_VERSION, files }), { flag: 'wx', mode: 0o600 });
    renameSync(temp, cachePath);
    diskDirtyDirs.delete(dataDir);
    diskFlushAt.set(dataDir, Date.now());
  } catch { /* Read-only profiles keep using in-memory cache. */ }
  finally { try { rmSync(temp, { force: true }); } catch {} }
}

function dbStamp(dbPath) {
  return [dbPath, `${dbPath}-wal`].map(fileStamp).join('|');
}

const ARCHIVE_RETENTION_MS = 90 * 86400000;
const ARCHIVE_MAX_REQUESTS = 20000;

function normalizeArchivedEvent(record, source) {
  if (record.source !== source) record = { ...record, source };
  const isStreamTimed = record.tpsMode === 'stream' || (
    record.tpsMode == null &&
    record.tpsDurationMs != null &&
    record.streamingMs != null &&
    record.tpsDurationMs === record.streamingMs
  );
  if (!isStreamTimed) return record;
  const durationMs = record.durationMs != null
    ? record.durationMs
    : (record.ttftMs != null && record.streamingMs != null ? record.ttftMs + record.streamingMs : null);
  if (!isBufferedTailFlush(record.outputTokens, record.streamingMs, durationMs)) return record;
  const speed = resolveRequestSpeed({
    outputTokens: record.outputTokens,
    ttftMs: record.ttftMs,
    streamingMs: record.streamingMs,
    durationMs
  });
  return {
    ...record,
    durationMs: speed.durationMs,
    tpsDurationMs: speed.tpsDurationMs,
    tps: speed.tps,
    wholeTps: record.wholeTps ?? speed.wholeTps,
    tpsMode: speed.tpsMode
  };
}

function mergeUsageArchive(dataDir, source, parsedIds, liveEvents, now) {
  const directory = join(dataDir, 'plugin_data', 'agy-powertools');
  const path = join(directory, 'usage-history-cache.json');
  let previous = '', archived = [];
  try {
    previous = readFileSync(path, 'utf8');
    const records = JSON.parse(previous);
    if (Array.isArray(records)) archived = records.filter(r => r && typeof r.id === 'string' &&
      typeof r.conversationId === 'string' && Array.isArray(r.retryErrors)).map(r => normalizeArchivedEvent(r, source));
  } catch { /* A missing or invalid archive can be rebuilt from live files. */ }
  const cutoff = now - ARCHIVE_RETENTION_MS;
  const retained = archived.filter(r => r.timestampMs >= cutoff && !parsedIds.has(r.conversationId));
  const records = liveEvents.filter(r => r.timestampMs >= cutoff).concat(retained)
    .sort((a, b) => b.timestampMs - a.timestampMs).slice(0, ARCHIVE_MAX_REQUESTS);
  const serialized = JSON.stringify(records);
  if ((previous || records.length) && previous !== serialized) {
    const temp = join(directory, 'usage-history-' + randomUUID() + '.tmp');
    try {
      mkdirSync(directory, { recursive: true, mode: 0o700 });
      writeFileSync(temp, serialized, { flag: 'wx', mode: 0o600 });
      renameSync(temp, path);
    } catch { /* Live statistics remain available on read-only profiles. */ }
    finally { try { rmSync(temp, { force: true }); } catch {} }
  }
  return records.filter(r => !parsedIds.has(r.conversationId));
}

export function usageDashboard(appDataDir, options = {}) {
  const force = options?.force === true;
  const ttlMs = Number.isFinite(options?.maxAgeMs) && options.maxAgeMs >= 0 ? options.maxAgeMs : DASHBOARD_CACHE_TTL_MS;
  const dataSources = resolveUsageDataSources(appDataDir, options);
  const cacheKey = JSON.stringify(dataSources);
  if (!force && ttlMs > 0 && cache?.dir === cacheKey && Date.now() - cache.at < ttlMs) return cache.value;
  if (fileCacheKey !== cacheKey) {
    fileEventsCache.clear();
    loadedDiskDirs.clear();
    diskDirtyDirs.clear();
    diskFlushAt.clear();
    archiveMemCache.clear();
    fileCacheKey = cacheKey;
  }
  const activeFiles = new Set();
  const unique = new Map();
  const archivedEvents = [];
  const parsedConversations = { app: new Set(), cli: new Set() };
  for (const { dataDir, source } of dataSources) {
    const parsedIds = new Set();
    const liveEvents = [];
    const convDir = join(dataDir, 'conversations');
    loadDbEventsCache(dataDir, convDir, source);
    let files = [];
    try { files = readdirSync(convDir).filter(name => DB_FILE_NAME_RE.test(name)); } catch {}
    let dirChanged = false, dirParsedCount = 0;
    const dirActiveFiles = new Set();
    for (const file of files) {
      const databasePath = join(convDir, file);
      activeFiles.add(databasePath);
      dirActiveFiles.add(databasePath);
      const id = file.slice(0, -3);
      const stamp = dbStamp(databasePath);
      let cached = fileEventsCache.get(databasePath);
      if (force || !cached || cached.stamp !== stamp) {
        const db = readDatabase(dataDir, id, { force });
        if (!db) continue;
        cached = { stamp, events: requestEvents(db, id).map(event => ({ ...event, source })) };
        fileEventsCache.set(databasePath, cached);
        dirChanged = true;
        dirParsedCount++;
      }
      parsedIds.add(id);
      parsedConversations[source].add(id);
      for (const event of cached.events) {
        liveEvents.push(event);
        if (!unique.has(event.id)) unique.set(event.id, event);
      }
    }
    const dirPrefix = convDir.endsWith(sep) ? convDir : convDir + sep;
    for (const cachedPath of fileEventsCache.keys()) {
      if (cachedPath.startsWith(dirPrefix) && !dirActiveFiles.has(cachedPath)) {
        fileEventsCache.delete(cachedPath);
        dirChanged = true;
      }
    }
    if (dirChanged) diskDirtyDirs.add(dataDir);
    const nowMs = Date.now();
    const archivePath = join(dataDir, 'plugin_data', 'agy-powertools', 'usage-history-cache.json');
    const archiveStamp = fileStamp(archivePath);
    const memArchive = archiveMemCache.get(dataDir);
    let dirArchived;
    if (!force && !dirChanged && memArchive && memArchive.stamp === archiveStamp && nowMs - memArchive.at < ARCHIVE_MEM_TTL_MS) {
      dirArchived = memArchive.events;
    } else {
      dirArchived = mergeUsageArchive(dataDir, source, parsedIds, liveEvents, nowMs);
      archiveMemCache.set(dataDir, { at: nowMs, stamp: fileStamp(archivePath), events: dirArchived });
    }
    archivedEvents.push(...dirArchived);
    const dbCachePath = join(dataDir, 'plugin_data', 'agy-powertools', 'db-events-cache.json');
    if (diskDirtyDirs.has(dataDir) && (files.length > 0 || existsSync(dbCachePath)) && ((dirChanged && force) || dirParsedCount >= 10 || files.length === 0 || nowMs - (diskFlushAt.get(dataDir) || 0) >= DB_CACHE_FLUSH_INTERVAL_MS)) {
      saveDbEventsCache(dataDir, convDir, files);
    }
  }
  for (const event of archivedEvents) {
    if (!parsedConversations[event.source].has(event.conversationId) && !unique.has(event.id)) unique.set(event.id, event);
  }
  for (const cachedPath of fileEventsCache.keys()) {
    if (!activeFiles.has(cachedPath)) fileEventsCache.delete(cachedPath);
  }
  const requests = [...unique.values()].sort((a,b) => (b.timestampMs || 0) - (a.timestampMs || 0));
  const days = new Map();
  for (const r of requests) {
    if (!r.timestampMs) continue;
    const date = new Date(r.timestampMs);
    const key = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    if (!days.has(key)) days.set(key, { date: key, requests: 0, tokens: 0 });
    const day = days.get(key); day.requests++; day.tokens += r.inputTokens + r.cacheReadTokens + r.outputTokens;
  }
  const errors=requests.flatMap(r=>[...(r.error?[r]:[]),...r.retryErrors.filter(error=>error&&String(error).trim()&&error!==r.error).map((error,index)=>({...r,id:`${r.id}:retry:${index}`,status:'error',error}))]);
  const value = { requests, totalRequests: requests.length, errors, totalErrors:errors.length, days:[...days.values()], updatedAtMs:Date.now() };
  cache = { dir: cacheKey, at: Date.now(), value }; return value;
}
