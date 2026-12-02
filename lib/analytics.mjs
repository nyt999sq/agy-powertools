import { randomUUID } from 'node:crypto';
import { existsSync, promises as fsp, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { atomicRenameAsync, atomicWriteFile } from './atomic-fs.mjs';
import { readDatabase } from './database.mjs';
import { distributionProjects, isBufferedTailFlush, projectIdentity, requestRetryErrors, resolveRequestSpeed, summarizeProjects } from './dashboard.mjs';

export { distributionProjects, projectIdentity, summarizeProjects };

const DASHBOARD_CACHE_TTL_MS = 30000;
const ACTIVE_DB_AGE_MS = 24 * 60 * 60 * 1000;
const CLI_APP_DIR_NAME = 'antigravity-cli';
const DESKTOP_APP_DIR_NAME = 'antigravity';

export function requestEvents(database, conversationId, generationOwners) {
  const projectName = database?.workspace?.name || '';
  const projectPath = database?.workspace?.path || '';
  const generations = (database?.generations || []).filter(g =>
    g.modelName || g.error || g.outputTokens > 0 || g.inputTokens > 0 || g.cacheReadTokens > 0);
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
      id: g.requestId || `${conversationId}:${g.executionId}:${g.index}:${timestampMs}:${g.modelName}`, conversationId, projectName, projectPath, timestampMs,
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
const DB_CACHE_VERSION = 4;
const DB_CACHE_FLUSH_INTERVAL_MS = 300000;
const ARCHIVE_MEM_TTL_MS = 300000;
const ARCHIVE_FLUSH_INTERVAL_MS = 300000;
const DB_WRITE_CHUNK_FILES = 40;
const ARCHIVE_WRITE_CHUNK_RECORDS = 1000;

let cache;
const fileEventsCache = new Map();
let fileCacheKey = '';
const loadedDiskDirs = new Set();
const staleDiskCacheDirs = new Set();
const diskDirtyDirs = new Set();
const dbDirtySeq = new Map();
const diskFlushAt = new Map();
const archiveMemCache = new Map();
const dbWriteGen = new Map();
const dbWriteInFlight = new Map();
const dbWritePending = new Map();
const dbPostSyncReconcile = new Map();
const archiveWriteGen = new Map();
const archiveWriteInFlight = new Map();
const archiveWritePending = new Map();
const archivePostSyncReconcile = new Map();

function bumpGen(map, key) {
  const next = (map.get(key) || 0) + 1;
  map.set(key, next);
  return next;
}

function invalidateAllAsyncWrites() {
  for (const dir of dbWriteGen.keys()) {
    if (dbWriteInFlight.has(dir)) bumpGen(dbWriteGen, dir);
    else dbWriteGen.delete(dir);
  }
  dbWritePending.clear();

  for (const dir of archiveWriteGen.keys()) {
    if (archiveWriteInFlight.has(dir)) bumpGen(archiveWriteGen, dir);
    else archiveWriteGen.delete(dir);
  }
  archiveWritePending.clear();
}

function markDbCacheDirty(dataDir) {
  diskDirtyDirs.add(dataDir);
  bumpGen(dbDirtySeq, dataDir);
}

function snapshotDbFiles(convDir, activeFileNames) {
  const snapshot = [];
  for (const name of activeFileNames) {
    const entry = fileEventsCache.get(join(convDir, name));
    if (entry) snapshot.push([name, entry]);
  }
  return snapshot;
}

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
  if (!existsSync(cachePath)) return;
  try {
    const parsed = JSON.parse(readFileSync(cachePath, 'utf8'));
    if (parsed?.version !== DB_CACHE_VERSION || !parsed.files || typeof parsed.files !== 'object') {
      staleDiskCacheDirs.add(dataDir);
      return;
    }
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
      if (entry.events.some(event => event.source !== source)) {
        markDbCacheDirty(dataDir);
        staleDiskCacheDirs.add(dataDir);
      }
      fileEventsCache.set(join(convDir, name), { stamp: entry.stamp, events });
    }
  } catch {
    staleDiskCacheDirs.add(dataDir);
    /* Missing or invalid disk cache falls back to cold scan. */
  }
}

function saveDbEventsCache(dataDir, convDir, activeFileNames) {
  const gen = bumpGen(dbWriteGen, dataDir);
  dbWritePending.delete(dataDir);
  const directory = join(dataDir, 'plugin_data', 'agy-powertools');
  const cachePath = join(directory, 'db-events-cache.json');
  const files = {};
  for (const name of activeFileNames) {
    const entry = fileEventsCache.get(join(convDir, name));
    if (entry) files[name] = entry;
  }
  const serialized = JSON.stringify({ version: DB_CACHE_VERSION, files });
  try {
    atomicWriteFile(cachePath, serialized, { mode: 0o600, dirMode: 0o700 });
    diskDirtyDirs.delete(dataDir);
    staleDiskCacheDirs.delete(dataDir);
    diskFlushAt.set(dataDir, Date.now());
    if (dbWriteInFlight.has(dataDir)) {
      dbPostSyncReconcile.set(dataDir, { cachePath, serialized, gen });
    } else {
      dbPostSyncReconcile.delete(dataDir);
    }
  } catch { /* Read-only profiles keep using in-memory cache. */ }
}

function scheduleDbEventsCacheWriteAsync(dataDir, snapshot, capturedDirtySeq = dbDirtySeq.get(dataDir)) {
  if (dbWriteInFlight.has(dataDir)) {
    dbWritePending.set(dataDir, { snapshot, capturedDirtySeq, expectedGen: dbWriteGen.get(dataDir) || 0 });
    return;
  }
  const gen = bumpGen(dbWriteGen, dataDir);
  const task = (async () => {
    let fh = null;
    let temp = '';
    let renamed = false;
    try {
      await new Promise(resolveImmediate => setImmediate(resolveImmediate));
      if (dbWriteGen.get(dataDir) !== gen) return;
      const directory = join(dataDir, 'plugin_data', 'agy-powertools');
      const cachePath = join(directory, 'db-events-cache.json');
      temp = join(directory, `db-events-cache.${process.pid}.${randomUUID()}.tmp`);
      await fsp.mkdir(directory, { recursive: true, mode: 0o700 });
      if (dbWriteGen.get(dataDir) !== gen) return;
      fh = await fsp.open(temp, 'wx', 0o600);
      await fh.writeFile(`{"version":${DB_CACHE_VERSION},"files":{`);
      for (let i = 0; i < snapshot.length; i += DB_WRITE_CHUNK_FILES) {
        if (dbWriteGen.get(dataDir) !== gen) return;
        const end = Math.min(snapshot.length, i + DB_WRITE_CHUNK_FILES);
        let chunk = '';
        for (let j = i; j < end; j++) {
          const [name, entry] = snapshot[j];
          chunk += `${j > 0 ? ',' : ''}${JSON.stringify(name)}:${JSON.stringify(entry)}`;
        }
        if (chunk) await fh.writeFile(chunk);
        if (end < snapshot.length) {
          await new Promise(resolveImmediate => setImmediate(resolveImmediate));
        }
      }
      if (dbWriteGen.get(dataDir) !== gen) return;
      await fh.writeFile('}}');
      await fh.close();
      fh = null;
      if (dbWriteGen.get(dataDir) !== gen) return;
      const res = await atomicRenameAsync(temp, cachePath, {
        mode: 0o600,
        shouldAbort: () => dbWriteGen.get(dataDir) !== gen
      });
      renamed = res.renamed;
      if (renamed && dbWriteGen.get(dataDir) === gen) {
        if (dbDirtySeq.get(dataDir) === capturedDirtySeq) diskDirtyDirs.delete(dataDir);
        staleDiskCacheDirs.delete(dataDir);
        diskFlushAt.set(dataDir, Date.now());
      }
    } catch { /* Read-only profiles or deleted temp dirs keep using in-memory cache. */ }
    finally {
      if (fh) { try { await fh.close(); } catch {} }
      if (temp && !renamed) { try { await fsp.rm(temp, { force: true }); } catch {} }
      if (dbWriteInFlight.get(dataDir) === task) {
        dbWriteInFlight.delete(dataDir);
      }
      const reconcile = dbPostSyncReconcile.get(dataDir);
      if (reconcile) {
        dbPostSyncReconcile.delete(dataDir);
        if (renamed && reconcile.gen > gen) {
          try { atomicWriteFile(reconcile.cachePath, reconcile.serialized, { mode: 0o600, dirMode: 0o700 }); } catch {}
        }
      }
      const pending = dbWritePending.get(dataDir);
      if (pending) {
        dbWritePending.delete(dataDir);
        if (dbWriteGen.get(dataDir) === pending.expectedGen) {
          scheduleDbEventsCacheWriteAsync(dataDir, pending.snapshot, pending.capturedDirtySeq);
        }
      }
    }
  })();
  dbWriteInFlight.set(dataDir, task);
}

function scheduleUsageArchiveWriteAsync(dataDir, memKey, archivePath, records) {
  if (archiveWriteInFlight.has(dataDir)) {
    archiveWritePending.set(dataDir, { memKey, archivePath, records, expectedGen: archiveWriteGen.get(dataDir) || 0 });
    return;
  }
  const gen = bumpGen(archiveWriteGen, dataDir);
  const directory = dirname(archivePath);
  const task = (async () => {
    let fh = null;
    let temp = '';
    let renamed = false;
    try {
      await new Promise(resolveImmediate => setImmediate(resolveImmediate));
      if (archiveWriteGen.get(dataDir) !== gen) return;
      temp = join(directory, `usage-history.${process.pid}.${randomUUID()}.tmp`);
      await fsp.mkdir(directory, { recursive: true, mode: 0o700 });
      if (archiveWriteGen.get(dataDir) !== gen) return;
      fh = await fsp.open(temp, 'wx', 0o600);
      await fh.writeFile('[');
      for (let i = 0; i < records.length; i += ARCHIVE_WRITE_CHUNK_RECORDS) {
        if (archiveWriteGen.get(dataDir) !== gen) return;
        const end = Math.min(records.length, i + ARCHIVE_WRITE_CHUNK_RECORDS);
        let chunk = '';
        for (let j = i; j < end; j++) {
          chunk += `${j > 0 ? ',' : ''}${JSON.stringify(records[j])}`;
        }
        if (chunk) await fh.writeFile(chunk);
        if (end < records.length) {
          await new Promise(resolveImmediate => setImmediate(resolveImmediate));
        }
      }
      if (archiveWriteGen.get(dataDir) !== gen) return;
      await fh.writeFile(']');
      await fh.close();
      fh = null;
      if (archiveWriteGen.get(dataDir) !== gen) return;
      const res = await atomicRenameAsync(temp, archivePath, {
        mode: 0o600,
        shouldAbort: () => archiveWriteGen.get(dataDir) !== gen
      });
      renamed = res.renamed;
      const mem = archiveMemCache.get(memKey);
      if (renamed && mem && archiveWriteGen.get(dataDir) === gen) {
        mem.stamp = fileStamp(archivePath);
      }
    } catch { /* Live statistics remain available on read-only profiles. */ }
    finally {
      if (fh) { try { await fh.close(); } catch {} }
      if (temp && !renamed) { try { await fsp.rm(temp, { force: true }); } catch {} }
      if (archiveWriteInFlight.get(dataDir) === task) {
        archiveWriteInFlight.delete(dataDir);
      }
      const reconcile = archivePostSyncReconcile.get(dataDir);
      if (reconcile) {
        archivePostSyncReconcile.delete(dataDir);
        if (renamed && reconcile.gen > gen) {
          try {
            atomicWriteFile(reconcile.archivePath, reconcile.serialized, { mode: 0o600, dirMode: 0o700 });
            const mem = archiveMemCache.get(reconcile.memKey);
            if (mem && archiveWriteGen.get(dataDir) === reconcile.gen) {
              mem.stamp = fileStamp(reconcile.archivePath);
            }
          } catch {}
        }
      }
      const pending = archiveWritePending.get(dataDir);
      if (pending) {
        archiveWritePending.delete(dataDir);
        if (archiveWriteGen.get(dataDir) === pending.expectedGen) {
          scheduleUsageArchiveWriteAsync(dataDir, pending.memKey, pending.archivePath, pending.records);
        }
      }
    }
  })();
  archiveWriteInFlight.set(dataDir, task);
}

export async function flushPendingAnalyticsWrites({ timeoutMs = 2000 } = {}) {
  const drain = async () => {
    while (dbWriteInFlight.size > 0 || archiveWriteInFlight.size > 0) {
      await Promise.allSettled([...dbWriteInFlight.values(), ...archiveWriteInFlight.values()]);
    }
  };
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    await drain();
    return;
  }
  let timer = null;
  try {
    await Promise.race([
      drain(),
      new Promise(resolve => {
        timer = setTimeout(resolve, timeoutMs);
        timer.unref?.();
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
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

function mergeUsageArchive(dataDir, source, parsedIds, liveEvents, now, {
  force = false,
  dirDeleted = false,
  removedEvents = [],
  archivePath,
  archiveStamp,
  memArchive,
  memKey
} = {}) {
  const directory = join(dataDir, 'plugin_data', 'agy-powertools');
  const path = archivePath || join(directory, 'usage-history-cache.json');
  const resolvedMemKey = memKey || `${dataDir}\0${source}`;
  const currentStamp = archiveStamp !== undefined ? archiveStamp : fileStamp(path);
  const canReuseMem = !force && memArchive && memArchive.stamp === currentStamp;
  let previous = '', archived = [], loadedFromDisk = false;
  if (canReuseMem) {
    archived = memArchive.allArchived;
  } else {
    loadedFromDisk = true;
    try {
      previous = readFileSync(path, 'utf8');
      const records = JSON.parse(previous);
      if (Array.isArray(records)) archived = records.filter(r => r && typeof r.id === 'string' &&
        typeof r.conversationId === 'string' && Array.isArray(r.retryErrors)).map(r => normalizeArchivedEvent(r, source));
    } catch { /* A missing or invalid archive can be rebuilt from live files. */ }
  }
  const cutoff = now - ARCHIVE_RETENTION_MS;
  const retained = archived.filter(r => r.timestampMs >= cutoff && !parsedIds.has(r.conversationId));
  const mergedArchived = removedEvents.length
    ? (() => {
        const seen = new Set();
        const combined = [];
        for (const r of removedEvents) {
          if (r && r.timestampMs >= cutoff && !parsedIds.has(r.conversationId) && !seen.has(r.id)) {
            seen.add(r.id);
            combined.push(r);
          }
        }
        for (const r of retained) {
          if (!seen.has(r.id)) {
            seen.add(r.id);
            combined.push(r);
          }
        }
        return combined;
      })()
    : retained;
  const records = liveEvents.filter(r => r.timestampMs >= cutoff).concat(mergedArchived)
    .sort((a, b) => b.timestampMs - a.timestampMs).slice(0, ARCHIVE_MAX_REQUESTS);
  const retainedOut = records.filter(r => !parsedIds.has(r.conversationId));

  const mustSyncWrite = force || !currentStamp || dirDeleted || loadedFromDisk;
  let nextStamp = currentStamp;
  let nextFlushAt = memArchive?.lastFlushAt || 0;
  if (mustSyncWrite) {
    const gen = bumpGen(archiveWriteGen, dataDir);
    archiveWritePending.delete(dataDir);
    const serialized = JSON.stringify(records);
    if ((previous || records.length) && previous !== serialized) {
      try {
        atomicWriteFile(path, serialized, { mode: 0o600, dirMode: 0o700 });
        nextStamp = fileStamp(path);
        nextFlushAt = now;
        if (archiveWriteInFlight.has(dataDir)) {
          archivePostSyncReconcile.set(dataDir, { archivePath: path, serialized, gen, memKey: resolvedMemKey });
        } else {
          archivePostSyncReconcile.delete(dataDir);
        }
      } catch { /* Live statistics remain available on read-only profiles. */ }
    } else if (previous && archiveWriteInFlight.has(dataDir)) {
      // An older rename may already be running even if the disk matches this snapshot now.
      archivePostSyncReconcile.set(dataDir, { archivePath: path, serialized, gen, memKey: resolvedMemKey });
    }
  } else if (records.length > 0 && now - nextFlushAt >= ARCHIVE_FLUSH_INTERVAL_MS) {
    nextFlushAt = now;
    scheduleUsageArchiveWriteAsync(dataDir, resolvedMemKey, path, records);
  }

  archiveMemCache.set(resolvedMemKey, {
    at: now,
    stamp: nextStamp,
    events: retainedOut,
    allArchived: records,
    lastFlushAt: nextFlushAt
  });
  return retainedOut;
}

export function usageDashboard(appDataDir, options = {}) {
  const force = options?.force === true;
  const refreshActive = options?.refreshActive === true;
  const ttlMs = Number.isFinite(options?.maxAgeMs) && options.maxAgeMs >= 0 ? options.maxAgeMs : DASHBOARD_CACHE_TTL_MS;
  const dataSources = resolveUsageDataSources(appDataDir, options);
  const cacheKey = JSON.stringify(dataSources);
  if (!force && !refreshActive && ttlMs > 0 && cache?.dir === cacheKey && Date.now() - cache.at < ttlMs) return cache.value;
  const activeCutoff = Date.now() - ACTIVE_DB_AGE_MS;
  if (fileCacheKey !== cacheKey) {
    invalidateAllAsyncWrites();
    fileEventsCache.clear();
    loadedDiskDirs.clear();
    staleDiskCacheDirs.clear();
    diskDirtyDirs.clear();
    dbDirtySeq.clear();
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
    let entries = [];
    try { entries = readdirSync(convDir); } catch {}
    const files = entries.filter(name => DB_FILE_NAME_RE.test(name));
    const walFiles = refreshActive ? new Set(entries.filter(name => name.endsWith('.db-wal'))) : null;
    let dirChanged = false, dirParsedCount = 0;
    const dirActiveFiles = new Set();
    for (const file of files) {
      const databasePath = join(convDir, file);
      activeFiles.add(databasePath);
      dirActiveFiles.add(databasePath);
      const id = file.slice(0, -3);
      const walPath = `${databasePath}-wal`;
      const mainStamp = fileStamp(databasePath);
      const walStamp = fileStamp(walPath);
      const stamp = `${mainStamp}|${walStamp}`;
      // WAL stamps can lag behind live writes on Windows. Keep stamp checks for cold DBs.
      const refreshDb = refreshActive && (walStamp !== '' || Number.parseFloat(mainStamp) >= activeCutoff || (walFiles.has(`${file}-wal`) && existsSync(walPath)));
      let cached = fileEventsCache.get(databasePath);
      const cacheMiss = !cached || cached.stamp !== stamp;
      if (force || cacheMiss || refreshDb) {
        const db = readDatabase(dataDir, id, { force: force || refreshDb });
        if (db) {
          cached = { stamp, events: requestEvents(db, id).map(event => ({ ...event, source })) };
          fileEventsCache.set(databasePath, cached);
          dirChanged = true;
          dirParsedCount++;
        } else if (force || cacheMiss) continue;
      }
      parsedIds.add(id);
      parsedConversations[source].add(id);
      for (const event of cached.events) {
        liveEvents.push(event);
        if (!unique.has(event.id)) unique.set(event.id, event);
      }
    }
    const dirPrefix = convDir.endsWith(sep) ? convDir : convDir + sep;
    let dirDeleted = false;
    const removedEvents = [];
    for (const cachedPath of fileEventsCache.keys()) {
      if (cachedPath.startsWith(dirPrefix) && !dirActiveFiles.has(cachedPath)) {
        const dropped = fileEventsCache.get(cachedPath);
        if (dropped?.events?.length) removedEvents.push(...dropped.events);
        fileEventsCache.delete(cachedPath);
        dirChanged = true;
        dirDeleted = true;
      }
    }
    if (dirChanged) markDbCacheDirty(dataDir);
    const nowMs = Date.now();
    const archivePath = join(dataDir, 'plugin_data', 'agy-powertools', 'usage-history-cache.json');
    const archiveStamp = fileStamp(archivePath);
    const archiveMemKey = `${dataDir}\0${source}`;
    const memArchive = archiveMemCache.get(archiveMemKey);
    let dirArchived;
    if (!force && !dirChanged && memArchive && memArchive.stamp === archiveStamp && nowMs - memArchive.at < ARCHIVE_MEM_TTL_MS) {
      dirArchived = memArchive.events;
    } else {
      dirArchived = mergeUsageArchive(dataDir, source, parsedIds, liveEvents, nowMs, {
        force,
        dirDeleted,
        removedEvents,
        archivePath,
        archiveStamp,
        memArchive,
        memKey: archiveMemKey
      });
    }
    archivedEvents.push(...dirArchived);
    const dbCachePath = join(dataDir, 'plugin_data', 'agy-powertools', 'db-events-cache.json');
    const dbCacheExists = existsSync(dbCachePath);
    const mustSyncDbCache = force || files.length === 0 || !dbCacheExists || staleDiskCacheDirs.has(dataDir);
    const flushDue = dirParsedCount >= 10 || nowMs - (diskFlushAt.get(dataDir) || 0) >= DB_CACHE_FLUSH_INTERVAL_MS;
    if (diskDirtyDirs.has(dataDir) && (files.length > 0 || dbCacheExists) && (mustSyncDbCache || flushDue)) {
      if (mustSyncDbCache) {
        saveDbEventsCache(dataDir, convDir, files);
      } else {
        scheduleDbEventsCacheWriteAsync(dataDir, snapshotDbFiles(convDir, files));
      }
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
  const errors=requests.flatMap(r=>[...(r.error?[r]:[]),...requestRetryErrors(r).map((error,index)=>({...r,id:`${r.id}:retry:${index}`,status:'error',error}))]);
  const value = { requests, totalRequests: requests.length, errors, totalErrors:errors.length, days:[...days.values()], updatedAtMs:Date.now() };
  cache = { dir: cacheKey, at: Date.now(), value }; return value;
}
