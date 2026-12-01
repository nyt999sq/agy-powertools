import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { atomicWriteJson } from './atomic-fs.mjs';
import { resolveTranslateTargetLang } from './settings.mjs';
import { mapTargetLang, shouldSkipTranslation } from './translator.mjs';

const PLACEHOLDER_TITLE_RE = /^(?:New Conversation|New chat|Untitled(?: Conversation)?|Loading|Thinking|Generating|新建会话|新建聊天|新对话|未命名(?:会话)?|新建會話|新對話|未命名(?:會話)?)\.{0,3}$/i;
const PATH_OR_URL_RE = /^(?:https?:\/\/\S+|(?:[.~/\\]|[A-Za-z]:[\\/])?[\w./\\-]+\.[A-Za-z0-9]{1,10}|[A-Za-z]:\\[^\r\n:*?"<>|]+|\/[^\s]+)$/i;
const DURATION_RE = /^(?:\d+\s*[dhms]\s*)+$/i;
const SHORT_ACRONYM_RE = /^[A-Z0-9_-]{2,8}$/;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);
const STRICT_LOOPBACK_AUTHORITY_RE = /^(?:127\.0\.0\.1|localhost|\[::1\]):([1-9]\d{0,4})$/i;
const SERVICE_METHOD_RE = /^[A-Za-z][A-Za-z0-9_]*$/;
const CONTROL_CHARS_RE = /[\r\n\x00-\x1f\x7f]/;
const QUOTE_PAIRS = [
  ['"', '"'],
  ["'", "'"],
  ['\u201c', '\u201d'],
  ['\u300c', '\u300d'],
  ['\u300e', '\u300f']
];
const MAX_TITLE_SOURCE_CHARS = 300;
const MAX_TITLE_OUTPUT_CHARS = 200;
const MAX_PROCESSED = 2000;
const MAX_RENAMES_PER_POLL = 4;
const STATE_FILENAME = 'title-translate-state.json';

function toPositiveTimestamp(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

export function isConversationTitlePlaceholder(text) {
  const value = String(text ?? '').trim();
  return !value || PLACEHOLDER_TITLE_RE.test(value);
}

export function shouldSkipConversationTitle(text, targetLang = 'zh-CN') {
  if (typeof text !== 'string') return true;
  const value = text.trim();
  if (!value || value.length < 2 || value.length > MAX_TITLE_SOURCE_CHARS) return true;
  if (isConversationTitlePlaceholder(value) || PATH_OR_URL_RE.test(value) || DURATION_RE.test(value) || SHORT_ACRONYM_RE.test(value)) return true;

  const han = (value.match(/\p{Script=Han}/gu) || []).length;
  const kana = (value.match(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu) || []).length;
  const hangul = (value.match(/\p{Script=Hangul}/gu) || []).length;
  const cyrillic = (value.match(/\p{Script=Cyrillic}/gu) || []).length;
  const latin = (value.match(/\p{Script=Latin}/gu) || []).length;
  const letters = han + kana + hangul + cyrillic + latin;
  if (letters < 2) return true;

  const target = mapTargetLang(targetLang).lang;
  if (target === 'zh-CN' || target === 'zh-TW') {
    if (kana > 0 && kana / (han + kana) >= 0.1) return false;
    if (hangul > 0 && hangul / (han + hangul) >= 0.1) return false;
    if (han >= 2) return true;
  } else if (target === 'ja' && kana >= 2) {
    return true;
  } else if (target === 'ko' && hangul >= 2) {
    return true;
  } else if (target === 'ru' && cyrillic >= 3 && cyrillic / letters >= 0.4) {
    return true;
  }

  return shouldSkipTranslation(value, target);
}

export function sanitizeTranslatedTitle(translated, original = '') {
  const source = String(original ?? '').trim();
  let value = String(translated ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (!value) return '';

  for (const [open, close] of QUOTE_PAIRS) {
    if (!(source.startsWith(open) && source.endsWith(close)) && value.length > open.length + close.length && value.startsWith(open) && value.endsWith(close)) {
      value = value.slice(open.length, value.length - close.length).trim();
      break;
    }
  }

  if (value.length > MAX_TITLE_OUTPUT_CHARS) {
    value = value.slice(0, MAX_TITLE_OUTPUT_CHARS).trim();
  }
  return value && value !== source ? value : '';
}

export function resolveConversationServiceConfig(env = process.env) {
  const rawAddress = String(env?.ANTIGRAVITY_LS_ADDRESS || '').trim();
  const csrfToken = String(env?.ANTIGRAVITY_CSRF_TOKEN || '').trim();
  if (!rawAddress || !csrfToken) return null;
  if (/[\s\x00-\x1f\x7f\\]/.test(rawAddress) || CONTROL_CHARS_RE.test(csrfToken)) return null;

  let authority = rawAddress;
  if (/^http:\/\//i.test(rawAddress)) {
    authority = rawAddress.slice('http://'.length);
    if (authority.endsWith('/')) authority = authority.slice(0, -1);
  } else if (rawAddress.includes('://')) {
    return null;
  }

  const authorityMatch = STRICT_LOOPBACK_AUTHORITY_RE.exec(authority);
  if (!authorityMatch) return null;
  const port = Number(authorityMatch[1]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;

  let parsed;
  try {
    parsed = new URL(`http://${authority}`);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:') return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.pathname !== '/' || parsed.search || parsed.hash) return null;
  if (!LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())) return null;

  return { baseUrl: `http://${parsed.hostname.toLowerCase()}:${port}`, csrfToken };
}

function timedSignal(parent, timeoutMs) {
  const controller = new AbortController();
  let timer = null;
  const abort = () => controller.abort(parent?.reason);
  if (parent) {
    if (parent.aborted) {
      controller.abort(parent.reason);
      return { signal: controller.signal, cleanup() {} };
    }
    parent.addEventListener('abort', abort, { once: true });
  }
  if (timeoutMs > 0) {
    timer = setTimeout(() => controller.abort(new Error('ConversationService request timed out')), timeoutMs);
    timer.unref?.();
  }
  return {
    signal: controller.signal,
    cleanup() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      parent?.removeEventListener('abort', abort);
    }
  };
}

export async function callConversationService({
  baseUrl,
  csrfToken,
  method,
  body = {},
  fetcher = globalThis.fetch,
  signal,
  timeoutMs = 8000
} = {}) {
  if (typeof fetcher !== 'function') throw new Error('fetch is unavailable');
  const validated = resolveConversationServiceConfig({
    ANTIGRAVITY_LS_ADDRESS: baseUrl,
    ANTIGRAVITY_CSRF_TOKEN: csrfToken
  });
  if (!validated) throw new Error('Invalid ConversationService loopback endpoint or CSRF token');
  const safeMethod = typeof method === 'string' ? method.trim() : '';
  if (!SERVICE_METHOD_RE.test(safeMethod)) throw new Error('Invalid ConversationService method');

  const scoped = timedSignal(signal, timeoutMs);
  try {
    const response = await fetcher(`${validated.baseUrl}/product.v1.ConversationService/${safeMethod}`, {
      method: 'POST',
      redirect: 'error',
      signal: scoped.signal,
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'x-antigravity-csrf-token': validated.csrfToken
      },
      body: JSON.stringify(body)
    });
    const status = Number(response?.status) || 0;
    if (response?.redirected || (status >= 300 && status < 400)) {
      throw new Error(`ConversationService.${safeMethod} rejected redirect response`);
    }
    if (!response?.ok) {
      throw new Error(`ConversationService.${safeMethod} failed with HTTP ${status}`);
    }
    return await response.json();
  } finally {
    scoped.cleanup();
  }
}

function readState(statePath, maxProcessed) {
  const processed = new Map();
  if (!statePath || !existsSync(statePath)) {
    return { enabledSince: 0, processed };
  }
  try {
    const parsed = JSON.parse(readFileSync(statePath, 'utf8'));
    const enabledSince = toPositiveTimestamp(parsed?.enabledSince);
    const items = Array.isArray(parsed?.processed) ? parsed.processed : [];
    for (const item of items) {
      const id = typeof item?.id === 'string' ? item.id.trim() : '';
      if (!id) continue;
      processed.delete(id);
      processed.set(id, {
        id,
        title: typeof item.title === 'string' ? item.title : '',
        translatedTitle: typeof item.translatedTitle === 'string' ? item.translatedTitle : '',
        processedAt: toPositiveTimestamp(item.processedAt)
      });
    }
    while (processed.size > maxProcessed) {
      const oldest = processed.keys().next().value;
      if (oldest === undefined) break;
      processed.delete(oldest);
    }
    return { enabledSince, processed };
  } catch {
    return { enabledSince: 0, processed };
  }
}

export function createConversationTitleAutoRenamer({
  getSettings,
  translator,
  resolveModelConfig,
  env = process.env,
  fetcher = globalThis.fetch,
  dataDir,
  pollIntervalMs = 4000,
  maxRetries = 2,
  maxProcessed = MAX_PROCESSED,
  now = () => Date.now()
} = {}) {
  const effectiveMaxProcessed = Number.isInteger(maxProcessed) && maxProcessed > 0 ? Math.min(maxProcessed, MAX_PROCESSED) : MAX_PROCESSED;
  const effectiveMaxRetries = Number.isInteger(maxRetries) && maxRetries > 0 ? maxRetries : 2;
  const statePath = dataDir ? join(dataDir, STATE_FILENAME) : '';
  let state = null;
  const inFlight = new Set();
  const failures = new Map();
  let timer = null;
  let active = null;
  let stopped = false;
  let wasEverEnabled = false;
  let disabledSinceEnabled = false;
  let lastConfigKey = '';

  const isEnabled = settings => Boolean(settings && settings.enabled !== false && settings.betaSidebarTitleTranslate === true);

  const configKeyOf = settings => [
    resolveTranslateTargetLang(settings),
    settings?.betaThinkingEngine === 'ai' ? 'ai' : 'free',
    settings?.betaAiTranslateModel || settings?.betaAiModel || ''
  ].join('|');

  const persistState = () => {
    if (!statePath || !state) return;
    try {
      atomicWriteJson(
        statePath,
        {
          version: 1,
          enabledSince: state.enabledSince,
          processed: [...state.processed.values()]
        },
        { mode: 0o600 }
      );
    } catch {}
  };

  const ensureState = (settings, { forceAdvanceWatermark = false } = {}) => {
    if (!state) state = readState(statePath, effectiveMaxProcessed);
    let dirty = false;
    const settingsSince = toPositiveTimestamp(settings?.betaSidebarTitleTranslateSince);
    if (!state.enabledSince) {
      state.enabledSince = settingsSince || toPositiveTimestamp(now()) || Date.now();
      dirty = true;
    } else if (settingsSince > state.enabledSince) {
      state.enabledSince = settingsSince;
      dirty = true;
    } else if (forceAdvanceWatermark) {
      const nextWatermark = Math.max(state.enabledSince, toPositiveTimestamp(now()));
      if (nextWatermark > state.enabledSince) {
        state.enabledSince = nextWatermark;
        dirty = true;
      }
    }
    if (dirty) persistState();
    return state;
  };

  const markProcessed = (id, title, translatedTitle = '', { persist = true } = {}) => {
    if (!id || !state) return;
    state.processed.delete(id);
    state.processed.set(id, {
      id,
      title: String(title ?? ''),
      translatedTitle: String(translatedTitle ?? ''),
      processedAt: toPositiveTimestamp(now())
    });
    while (state.processed.size > effectiveMaxProcessed) {
      const oldest = state.processed.keys().next().value;
      if (oldest === undefined) break;
      state.processed.delete(oldest);
    }
    if (persist) persistState();
  };

  const recordFailure = (id, title) => {
    const count = (failures.get(id) || 0) + 1;
    if (count >= effectiveMaxRetries) {
      failures.delete(id);
      markProcessed(id, title, '');
    } else {
      failures.set(id, count);
    }
  };

  const stopTimer = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
    if (active) {
      try { active.abort(); } catch {}
      active = null;
    }
    inFlight.clear();
  };

  async function pollOnce() {
    if (stopped) return { ok: true, renamed: 0, skipped: 'stopped' };
    if (active) return active.promise;
    const settings = getSettings?.();
    if (!isEnabled(settings)) return { ok: true, renamed: 0, skipped: 'disabled' };
    const service = resolveConversationServiceConfig(env);
    if (!service) return { ok: false, renamed: 0, skipped: 'no-service' };

    const engine = settings.betaThinkingEngine === 'ai' ? 'ai' : 'free';
    let aiConfig = null;
    if (engine === 'ai') {
      const modelRef = String(settings.betaAiTranslateModel || settings.betaAiModel || '').trim();
      const resolved = typeof resolveModelConfig === 'function' ? resolveModelConfig(modelRef) : { ok: false };
      if (!resolved?.ok) {
        return { ok: false, renamed: 0, skipped: 'ai-unconfigured' };
      }
      aiConfig = {
        provider: resolved.protocol,
        baseUrl: resolved.baseUrl,
        model: resolved.model,
        apiKey: resolved.apiKey
      };
    }

    ensureState(settings);

    const controller = new AbortController();
    const token = { promise: null, abort: () => controller.abort() };
    active = token;

    const run = (async () => {
      let renamed = 0;
      let dirty = false;
      try {
        const listed = await callConversationService({
          ...service,
          method: 'ListConversations',
          body: { pageSize: 20, includeArchived: false },
          fetcher,
          signal: controller.signal
        });
        const currentSettings = getSettings?.();
        if (stopped || controller.signal.aborted || !isEnabled(currentSettings)) {
          return { ok: true, renamed, skipped: 'aborted' };
        }

        const targetLang = resolveTranslateTargetLang(currentSettings);
        const candidates = [];
        const conversations = Array.isArray(listed?.conversations) ? listed.conversations : [];
        for (const conversation of conversations) {
          const id = typeof conversation?.id === 'string' ? conversation.id.trim() : '';
          if (!id || inFlight.has(id) || state.processed.has(id)) continue;
          if (conversation?.metadata?.parentConversationId) continue;
          const created = Date.parse(String(conversation?.metadata?.createTime || ''));
          if (!Number.isFinite(created) || created < state.enabledSince) continue;
          const title = String(conversation?.annotations?.title || '').trim();
          if (!title || isConversationTitlePlaceholder(title)) continue;
          if (shouldSkipConversationTitle(title, targetLang)) {
            markProcessed(id, title, title, { persist: false });
            dirty = true;
            continue;
          }
          candidates.push({ id, title });
          if (candidates.length >= MAX_RENAMES_PER_POLL) break;
        }
        if (dirty) {
          persistState();
          dirty = false;
        }

        for (const candidate of candidates) {
          if (stopped || controller.signal.aborted || !isEnabled(getSettings?.())) break;
          inFlight.add(candidate.id);
          try {
            const translated = await translator.translate({
              text: candidate.title,
              targetLang,
              engine,
              aiConfig,
              stream: false,
              useCache: false,
              kind: 'title',
              signal: controller.signal
            });
            if (stopped || controller.signal.aborted || !isEnabled(getSettings?.())) break;

            if (translated?.skipped) {
              markProcessed(candidate.id, candidate.title, candidate.title);
              failures.delete(candidate.id);
              continue;
            }
            const finalTitle = sanitizeTranslatedTitle(translated?.text, candidate.title);
            if (!translated?.ok || !finalTitle) {
              if (translated?.ok && !finalTitle) {
                markProcessed(candidate.id, candidate.title, candidate.title);
                failures.delete(candidate.id);
              } else {
                recordFailure(candidate.id, candidate.title);
              }
              continue;
            }

            const latest = await callConversationService({
              ...service,
              method: 'GetConversation',
              body: { conversationId: candidate.id },
              fetcher,
              signal: controller.signal
            });
            if (stopped || controller.signal.aborted || !isEnabled(getSettings?.())) break;

            const latestTitle = String(latest?.annotations?.title ?? latest?.conversation?.annotations?.title ?? '').trim();
            if (latestTitle !== candidate.title) {
              markProcessed(candidate.id, candidate.title, '');
              failures.delete(candidate.id);
              continue;
            }

            await callConversationService({
              ...service,
              method: 'UpdateConversation',
              body: {
                conversationId: candidate.id,
                annotations: { title: finalTitle }
              },
              fetcher,
              signal: controller.signal
            });
            markProcessed(candidate.id, candidate.title, finalTitle);
            failures.delete(candidate.id);
            renamed += 1;
          } catch (error) {
            if (stopped || controller.signal.aborted || error?.name === 'AbortError' || error?.code === 'ABORT_ERR') {
              break;
            }
            recordFailure(candidate.id, candidate.title);
          } finally {
            inFlight.delete(candidate.id);
          }
        }
        return { ok: true, renamed };
      } catch (error) {
        if (stopped || controller.signal.aborted || error?.name === 'AbortError' || error?.code === 'ABORT_ERR') {
          return { ok: true, renamed, skipped: 'aborted' };
        }
        return { ok: false, renamed, error: error?.message || 'poll-failed' };
      } finally {
        if (dirty) persistState();
        inFlight.clear();
        if (active === token) active = null;
      }
    })();

    token.promise = run;
    return run;
  }

  function sync() {
    if (stopped) return;
    const settings = getSettings?.();
    const cfgKey = configKeyOf(settings);
    if (cfgKey !== lastConfigKey) {
      failures.clear();
      lastConfigKey = cfgKey;
    }

    if (!isEnabled(settings)) {
      if (wasEverEnabled) disabledSinceEnabled = true;
      stopTimer();
      return;
    }

    if (!resolveConversationServiceConfig(env)) {
      stopTimer();
      return;
    }

    ensureState(settings, { forceAdvanceWatermark: disabledSinceEnabled });
    wasEverEnabled = true;
    disabledSinceEnabled = false;

    const wasIdle = timer === null;
    if (wasIdle && pollIntervalMs > 0) {
      timer = setInterval(() => { void pollOnce(); }, pollIntervalMs);
      timer.unref?.();
    }
    if (wasIdle && !active) {
      void pollOnce();
    }
  }

  function stop() {
    stopped = true;
    stopTimer();
  }

  return {
    sync,
    pollOnce,
    stop,
    isRunning: () => timer !== null && !stopped,
    handledCount: () => state?.processed.size || 0
  };
}
