const LIMIT_FIELDS = {
  contextWindow: ['context_length', 'context_window', 'contextWindow', 'model_context_window', 'max_context_window', 'max_context_tokens'],
  inputTokenLimit: ['input_token_limit', 'inputTokenLimit', 'max_input_tokens'],
  outputTokenLimit: ['output_token_limit', 'outputTokenLimit', 'max_output_tokens', 'max_completion_tokens']
};
const MIN_CONTEXT_WINDOW = 1024;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function ownValue(record, key) {
  return isRecord(record) && Object.hasOwn(record, key) ? record[key] : undefined;
}

function positiveSafeInteger(raw) {
  const number = typeof raw === 'string' && raw.length && !/\D/.test(raw) ? Number(raw) : raw;
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

function buildModelMeta(values, sourceField, fetchedAt) {
  return {
    ...values,
    ...(values.contextWindow ? { limitKind: 'total' } : (values.inputTokenLimit ? { limitKind: 'input' } : {})),
    sourceField,
    fetchedAt: Number.isSafeInteger(fetchedAt) && fetchedAt >= 0 ? fetchedAt : 0
  };
}

export function extractModelMetaFromEntry(entry, options) {
  return extractModelMetaFromEntries([entry], options);
}

// Across duplicate IDs, alias priority wins; for the same alias the first valid value wins.
export function extractModelMetaFromEntries(entries, { now = 0 } = {}) {
  const values = {};
  let sourceField;
  for (const [key, fields] of Object.entries(LIMIT_FIELDS)) {
    findValue: for (const field of fields) {
      for (const entry of entries) {
        const tokens = positiveSafeInteger(ownValue(entry, field));
        if (tokens === null) continue;
        values[key] = tokens;
        sourceField ??= field;
        break findValue;
      }
    }
  }
  return sourceField ? buildModelMeta(values, sourceField, now) : null;
}

export function sanitizeModelMeta(raw) {
  const values = {};
  let primaryKey;
  for (const key of Object.keys(LIMIT_FIELDS)) {
    const tokens = positiveSafeInteger(ownValue(raw, key));
    if (tokens === null) continue;
    values[key] = tokens;
    primaryKey ??= key;
  }
  if (!primaryKey) return null;
  const sourceField = ownValue(raw, 'sourceField');
  return buildModelMeta(values, LIMIT_FIELDS[primaryKey].includes(sourceField) ? sourceField : primaryKey, ownValue(raw, 'fetchedAt'));
}

export function sanitizeModelMetaMap(raw, models) {
  const result = Object.create(null);
  for (const model of models) {
    if (typeof model !== 'string' || !model) continue;
    const meta = sanitizeModelMeta(ownValue(raw, model));
    if (meta) result[model] = meta;
  }
  // Object spread defines own data properties even for IDs such as __proto__.
  return { ...result };
}

export function parseContextWindowInput(raw) {
  if (raw === undefined) return { mode: 'inherit', tokens: null };
  if (raw === 0 || raw === '0') return { mode: 'reset', tokens: null };
  let tokens = positiveSafeInteger(raw);
  if (typeof raw === 'string' && tokens === null) {
    const unit = /^([0-9]+)([km])(?![\s\S])/i.exec(raw);
    if (unit) tokens = positiveSafeInteger(Number(unit[1]) * (unit[2].toLowerCase() === 'k' ? 1_000 : 1_000_000));
  }
  if (tokens !== null && tokens >= MIN_CONTEXT_WINDOW) return { mode: 'override', tokens };
  return {
    ok: false,
    code: 'INVALID_CONTEXT_WINDOW',
    error: `Context window must be 0 to reset or a safe integer of at least ${MIN_CONTEXT_WINDOW} tokens (optional k/m suffix)`
  };
}

export function estimateModelContextWindow(model = '') {
  const id = typeof model === 'string' ? model.trim().split('::').at(-1).split('/').at(-1) : '';
  if (/^(?:gpt-6|gpt-5\.4|gpt-4\.1|gemini)(?=$|[-_.:])/i.test(id)) return 1_000_000;
  if (/^gpt-5(?=$|[-_.:])/i.test(id)) return 400_000;
  if (/^(?:o3|o4|claude|glm-5|qwen3|kimi)(?=$|[-_.:])/i.test(id)) return 200_000;
  if (/^(?:gpt-4o|deepseek|glm|qwen(?:[0-9]+)?|minimax)(?=$|[-_.:])/i.test(id)) return 128_000;
  return 200_000;
}

export function resolveEffectiveContextWindow({
  requestedContextWindow,
  runtimeObservedWindow,
  runtimeWindowIsBudget = false,
  catalogMeta,
  codexContextWindow,
  codexDefaultContextWindow,
  model
} = {}) {
  const requested = parseContextWindowInput(requestedContextWindow);
  if (requested.ok === false) return requested;

  const known = [];
  function add(raw, maxSource, limitKind = 'total') {
    const maxTokens = positiveSafeInteger(raw);
    if (maxTokens !== null) known.push({ maxTokens, maxSource, limitKind });
  }
  add(runtimeObservedWindow, 'runtime');
  const meta = sanitizeModelMeta(catalogMeta);
  add(meta?.contextWindow, 'catalog');
  add(codexContextWindow, 'catalog');
  const inputTokenLimit = meta?.inputTokenLimit ?? null;
  add(inputTokenLimit, 'catalog', 'input');
  const nativeBudget = positiveSafeInteger(codexDefaultContextWindow);

  // A total-window override and an input-only ceiling constrain different quantities.
  const physical = known.filter(entry => !(runtimeWindowIsBudget && entry.maxSource === 'runtime'));
  const totals = physical.filter(entry => entry.limitKind === 'total');
  const bound = (totals.length ? totals : physical).reduce((min, current) => (!min || current.maxTokens < min.maxTokens ? current : min), null);
  const hardLimit = bound?.maxTokens ?? null;
  if (requested.mode === 'override') {
    if (bound && requested.tokens > hardLimit) {
      return { ok: false, code: 'CONTEXT_WINDOW_EXCEEDS_MODEL_LIMIT', requested: requested.tokens, hardLimit, limitKind: bound.limitKind };
    }
    return { ok: true, maxTokens: requested.tokens, maxSource: 'override', limitKind: bound?.limitKind ?? 'total', hardLimit, inputTokenLimit };
  }

  const effective = known.find(entry => entry.maxSource === 'runtime')
    ?? (nativeBudget === null ? null : { maxTokens: nativeBudget, maxSource: 'config', limitKind: 'total' })
    ?? known[0] ?? { maxTokens: estimateModelContextWindow(model), maxSource: 'estimate', limitKind: 'total' };
  return { ok: true, ...effective, hardLimit, inputTokenLimit };
}
