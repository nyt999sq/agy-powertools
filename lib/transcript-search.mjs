import { closeSync, openSync, readdirSync, readSync, statSync } from 'node:fs';
import { open, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { setImmediate as yieldToLoop } from 'node:timers/promises';
import { getAppDataDir } from './session-parser.mjs';

const VALID_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/;
const UNICODE_ESCAPE_RE = /\\u[0-9a-f]{4}/i;
const INTERRUPTED_RE = /^Error: The stream was interrupted/i;
const HEAD_BYTES = 64 * 1024;
const PREFIX_CHUNK_BYTES = 256 * 1024;

export function isValidConversationId(id) {
  return typeof id === 'string' && VALID_ID_RE.test(id);
}

function extractUserPrompt(raw) {
  const text = typeof raw === 'string' ? raw : '';
  const opening = '<USER_REQUEST>';
  const start = text.indexOf(opening);
  const body = start + opening.length;
  const end = start < 0 ? -1 : text.indexOf('</USER_REQUEST>', body);
  return (end < 0 ? text : text.slice(body, end)).trim();
}

function jsonEscape(value) {
  return JSON.stringify(value).slice(1, -1);
}

function makePrefilter(needleLower) {
  const escaped = jsonEscape(needleLower);
  // CommandLine can itself contain a JSON string inside the transcript JSON.
  const forms = [...new Set([needleLower, escaped, jsonEscape(escaped)])];
  return raw => {
    const lower = raw.toLowerCase();
    return forms.some(form => lower.includes(form)) || UNICODE_ESCAPE_RE.test(raw);
  };
}

function parseToolArgString(val) {
  if (typeof val !== 'string') return '';
  if (val.startsWith('"')) {
    try { return String(JSON.parse(val)); } catch { return val; }
  }
  return val;
}

function buildSnippet(source, needleLower, maxChars = 200) {
  const clean = source.trim();
  const lower = clean.toLowerCase();
  let idx = lower.indexOf(needleLower);
  if (idx < 0) return null;
  let matchLength = needleLower.length;
  if (lower.length !== clean.length) {
    // Translate lowercased offsets back to source offsets when case mapping expands.
    const lowerEnd = idx + matchLength;
    let lowerOffset = 0, sourceOffset = 0, sourceStart = 0;
    for (const char of clean) {
      if (lowerOffset <= idx) sourceStart = sourceOffset;
      lowerOffset += char.toLowerCase().length;
      sourceOffset += char.length;
      if (lowerOffset >= lowerEnd) {
        idx = sourceStart;
        matchLength = sourceOffset - idx;
        break;
      }
    }
  }
  const half = Math.max(24, Math.floor((maxChars - matchLength) / 2));
  let start = Math.max(0, idx - half);
  let end = Math.min(clean.length, start + maxChars);
  if (end - start < maxChars && start > 0) start = Math.max(0, end - maxChars);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  const snippet = prefix + clean.slice(start, end) + suffix;
  const matchIndex = prefix.length + (idx - start);
  return { snippet, matchIndex, matchLength };
}

function findCodeBlock(source, needleLower) {
  for (let start = source.indexOf('```'); start !== -1;) {
    const body = source.indexOf('\n', start + 3);
    if (body === -1) break;
    const end = source.indexOf('```', body + 1);
    if (end === -1) break;
    const text = source.slice(body + 1, end).trim();
    if (text.toLowerCase().includes(needleLower)) return { kind: 'code', text, copyText: text.slice(0, 600) };
    start = source.indexOf('```', end + 3);
  }
  return null;
}

function extractCandidate(step, needleLower, scope) {
  if (!step || typeof step !== 'object') return null;
  const wantText = scope !== 'code';
  const wantCode = scope !== 'text';

  if (step.type === 'USER_INPUT') {
    const prompt = extractUserPrompt(step.content);
    if (!prompt || INTERRUPTED_RE.test(prompt)) return null;
    const code = wantCode && findCodeBlock(prompt, needleLower);
    if (code) return code;
    if (wantText && prompt.toLowerCase().includes(needleLower)) return { kind: 'prompt', text: prompt };
  }

  if (step.type === 'PLANNER_RESPONSE') {
    if (wantCode && Array.isArray(step.tool_calls)) {
      for (const call of step.tool_calls) {
        if (!call || typeof call !== 'object') continue;
        if (String(call.name || '').includes('run_command')) {
          const text = parseToolArgString(call.args?.CommandLine).trim();
          if (text.toLowerCase().includes(needleLower)) return { kind: 'command', text, copyText: text.slice(0, 600) };
        }
      }
    }
    const content = typeof step.content === 'string' ? step.content : '';
    const code = wantCode && findCodeBlock(content, needleLower);
    if (code) return code;
    if (wantText && content.toLowerCase().includes(needleLower)) return { kind: 'response', text: content };
  }

  if (step.type === 'GENERIC' && wantCode && typeof step.content === 'string') {
    const markerIdx = step.content.indexOf('Command output:');
    const text = step.content.slice(markerIdx >= 0 ? markerIdx + 15 : 0).trim();
    if (text.toLowerCase().includes(needleLower)) return { kind: 'output', text, copyText: text.slice(0, 600) };
  }
  return null;
}

function readSearchOptions(query, options) {
  const rawQuery = typeof query === 'string' ? query.trim() : '';
  const scope = options.scope === 'text' || options.scope === 'code' ? options.scope : 'all';
  const validQuery = rawQuery.length >= 2 || /[^\x00-\x7f]/.test(rawQuery);
  const positiveInt = (value, fallback) => Number.isInteger(value) && value > 0 ? value : fallback;
  const needleLower = rawQuery.toLowerCase();
  return {
    validQuery,
    brainDir: join(options.appDataDir || getAppDataDir(), 'brain'),
    needleLower,
    prefilter: makePrefilter(needleLower),
    maxConversations: positiveInt(options.maxConversations, 250),
    maxResults: Math.min(100, positiveInt(options.maxResults, 40)),
    maxPerConversation: positiveInt(options.maxPerConversation, 3),
    maxFileBytes: positiveInt(options.maxFileBytes, 8 * 1024 * 1024),
    tailBytes: positiveInt(options.tailBytes, 4 * 1024 * 1024),
    reply: { query: rawQuery, scope, results: [], scannedConversations: 0, truncated: false }
  };
}

function transcriptCandidates(brainDir, options, dirents = []) {
  const excluded = new Set(Array.isArray(options.excludeIds) ? options.excludeIds.filter(isValidConversationId) : []);
  const ids = Array.isArray(options.conversationIds)
    ? [...new Set(options.conversationIds.filter(isValidConversationId))].slice(0, 500)
    : dirents.filter(entry => entry.isDirectory() && isValidConversationId(entry.name)).map(entry => entry.name);
  return ids.filter(id => !excluded.has(id)).map(id => ({
    id,
    filePath: join(brainDir, id, '.system_generated', 'logs', 'transcript.jsonl')
  }));
}

function transcriptEntry(candidate, stats) {
  if (stats.isFile() && stats.size > 0) return { ...candidate, size: stats.size, mtimeMs: stats.mtimeMs };
  return null;
}

function orderedEntries(entries, search) {
  if (entries.length > search.maxConversations) search.reply.truncated = true;
  return entries.sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, search.maxConversations);
}

function parseLine(line) {
  try { return JSON.parse(line); } catch { return null; }
}

function updateTurn(step, turn) {
  if (step?.type !== 'USER_INPUT' || INTERRUPTED_RE.test(step.content || '')) return;
  turn.number++;
  turn.stepIndex = Number.isInteger(step.step_index) ? step.step_index : 0;
  if (!turn.title) {
    const prompt = extractUserPrompt(step.content);
    if (prompt && !INTERRUPTED_RE.test(prompt)) turn.title = prompt.split('\n')[0].slice(0, 80);
  }
}

const mightBeUserInput = line => line.includes('"USER_INPUT"') || UNICODE_ESCAPE_RE.test(line);

// Count preceding turns with small positional reads. A line spanning chunks only
// needs to be read in full if it could contain a USER_INPUT record.
function* scanTranscriptPrefix(end, turn) {
  let lineStart = 0;
  let hint = false;
  let overlap = '';
  for (let position = 0; position < end;) {
    const length = Math.min(end - position, position === 0 ? HEAD_BYTES : PREFIX_CHUNK_BYTES);
    const chunk = yield { position, length };
    if (chunk.length !== length) return false;
    for (let start = 0; start < chunk.length;) {
      const newline = chunk.indexOf(10, start);
      const part = chunk.subarray(start, newline < 0 ? chunk.length : newline);
      const raw = overlap + part.toString('utf8');
      hint ||= mightBeUserInput(raw);
      if (newline < 0) {
        overlap = raw.slice(-11);
        break;
      }
      if (hint) {
        const line = lineStart < position
          ? (yield { position: lineStart, length: position + newline - lineStart }).toString('utf8')
          : raw;
        updateTurn(parseLine(line), turn);
      }
      start = newline + 1;
      lineStart = position + start;
      hint = false;
      overlap = '';
    }
    position += length;
  }
  return true;
}

function* scanTranscript(entry, search, matches) {
  const { needleLower, prefilter, maxFileBytes, tailBytes, maxPerConversation } = search;
  const offset = entry.size > maxFileBytes ? Math.max(0, entry.size - tailBytes) : 0;
  const position = Math.max(0, offset - 1);
  const window = yield { position, length: entry.size - position };
  // The extra byte tells us whether the tail already starts on a line boundary.
  const newline = offset ? window.indexOf(10) : -1;
  if (offset && newline === -1) return;
  const content = window.subarray(newline + 1).toString('utf8');
  if (!prefilter(content)) return;

  const turn = { number: 0, stepIndex: 0, title: '' };
  if (offset && !(yield* scanTranscriptPrefix(position + newline + 1, turn))) return;

  for (let start = 0, i = 0; start < content.length; i++) {
    if (i > 0 && i % 128 === 0) yield;
    const newline = content.indexOf('\n', start);
    const end = newline < 0 ? content.length : newline;
    const line = content.slice(start, end);
    start = end + 1;
    if (!line) continue;
    const hasMatchHint = prefilter(line);
    if (!hasMatchHint && !mightBeUserInput(line)) continue;
    const step = parseLine(line);
    updateTurn(step, turn);
    if (!hasMatchHint) continue;

    const chosen = extractCandidate(step, needleLower, search.reply.scope);
    if (!chosen) continue;
    const built = buildSnippet(chosen.text, needleLower);
    if (!built) continue;
    const createdAtMs = step.created_at ? Date.parse(step.created_at) : null;
    if (matches.length === maxPerConversation) matches.shift();
    matches.push({
      conversationId: entry.id,
      fallbackTitle: turn.title || '会话',
      turnNumber: turn.number || 1,
      stepIndexStart: turn.stepIndex,
      stepIndex: Number.isInteger(step.step_index) ? step.step_index : turn.stepIndex,
      kind: chosen.kind,
      ...built,
      copyText: chosen.copyText || '',
      timestampMs: Number.isFinite(createdAtMs) ? createdAtMs : Math.round(entry.mtimeMs)
    });
  }
}

function addMatches(reply, matches, maxResults) {
  const remaining = maxResults - reply.results.length;
  if (matches.length > remaining) reply.truncated = true;
  reply.results.push(...matches.reverse().slice(0, remaining));
}

export function searchTranscripts(query, options = {}) {
  const search = readSearchOptions(query, options);
  const { reply, brainDir, maxResults } = search;
  if (!search.validQuery) return reply;

  let dirents;
  try {
    if (!Array.isArray(options.conversationIds)) dirents = readdirSync(brainDir, { withFileTypes: true });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return reply;
  }
  const entries = transcriptCandidates(brainDir, options, dirents).flatMap(candidate => {
    try { return transcriptEntry(candidate, statSync(candidate.filePath)) || []; }
    catch { return []; }
  });
  for (const entry of orderedEntries(entries, search)) {
    if (reply.results.length >= maxResults) {
      reply.truncated = true;
      break;
    }
    reply.scannedConversations++;
    const matches = [];
    let fd;
    try {
      fd = openSync(entry.filePath, 'r');
      const scan = scanTranscript(entry, search, matches);
      for (let next = scan.next(); !next.done;) {
        if (!next.value) {
          next = scan.next();
          continue;
        }
        const { position, length } = next.value;
        const buffer = Buffer.allocUnsafe(length);
        const bytesRead = readSync(fd, buffer, 0, length, position);
        next = scan.next(buffer.subarray(0, bytesRead));
      }
    } catch { /* Skip an unreadable transcript. */ }
    finally { if (fd !== undefined) closeSync(fd); }
    addMatches(reply, matches, maxResults);
  }
  return reply;
}

export async function searchTranscriptsAsync(query, options = {}) {
  const search = readSearchOptions(query, options);
  const { reply, brainDir, maxResults } = search;
  if (!search.validQuery) return reply;
  const budgetMs = Number.isFinite(options.budgetMs) && options.budgetMs >= 0 ? options.budgetMs : 2500;
  const deadline = performance.now() + budgetMs;
  const expired = () => {
    if (performance.now() < deadline) return false;
    reply.truncated = true;
    return true;
  };
  if (expired()) return reply;

  let dirents;
  try {
    if (!Array.isArray(options.conversationIds)) dirents = await readdir(brainDir, { withFileTypes: true });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return reply;
  }
  const candidates = transcriptCandidates(brainDir, options, dirents);
  const entries = [];
  for (let i = 0; i < candidates.length; i += 16) {
    if (expired()) return reply;
    const batch = await Promise.all(candidates.slice(i, i + 16).map(async candidate => {
      try { return transcriptEntry(candidate, await stat(candidate.filePath)); }
      catch { return null; }
    }));
    entries.push(...batch.filter(Boolean));
  }

  for (const entry of orderedEntries(entries, search)) {
    if (expired() || reply.results.length >= maxResults) {
      reply.truncated = true;
      break;
    }
    reply.scannedConversations++;
    const matches = [];
    let file;
    try {
      file = await open(entry.filePath, 'r');
      const scan = scanTranscript(entry, search, matches);
      for (let next = scan.next(); !next.done && !expired();) {
        if (!next.value) {
          await yieldToLoop();
          if (expired()) break;
          next = scan.next();
          continue;
        }
        const { position, length } = next.value;
        const buffer = Buffer.allocUnsafe(length);
        const { bytesRead } = await file.read(buffer, 0, length, position);
        if (expired()) break;
        next = scan.next(buffer.subarray(0, bytesRead));
      }
    } catch { /* Skip an unreadable transcript. */ }
    finally { await file?.close(); }
    addMatches(reply, matches, maxResults);
    if (expired()) break;
  }
  return reply;
}
