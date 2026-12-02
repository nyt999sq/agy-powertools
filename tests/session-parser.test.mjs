import test from 'node:test';
import assert from 'node:assert/strict';
import fs, { appendFileSync, copyFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, utimesSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { listRecentConversations, parseSessionData } from '../lib/session-parser.mjs';
import { readDatabase } from '../lib/database.mjs';
import { pricedSession } from '../lib/native-host.mjs';

// These fixtures only use protobuf integers and length-delimited fields.
const varint = value => {
  const bytes = [];
  do {
    bytes.push((value & 127) | (value > 127 ? 128 : 0));
    value >>>= 7;
  } while (value);
  return Buffer.from(bytes);
};
const pack = (...parts) => Buffer.concat(parts);
const uint = (field, value) => pack(varint(field * 8), varint(value));
const field = (tag, value) => {
  const data = Buffer.from(value);
  return pack(varint(tag * 8 + 2), varint(data.length), data);
};
const epoch = 1767225600;
const time = seconds => field(1, uint(1, epoch + seconds));
const end = seconds => field(8, uint(1, epoch + seconds));
const neon = 'Gemini 4 Neon (High)';
const hydrogen = 'Gemini 4 Hydrogen (High)';
const rates = [
  { model: 'gemini-4-hydrogen', input: 1, cache: 0.1, output: 2, until: '2099-01-01', next: { input: 2, cache: 0.2, output: 4 } },
  { model: 'gemini-4-neon', input: 3, cache: 0.3, output: 6 }
];
const closeTo = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} != ${expected}`);

test('incremental transcript reads recover split UTF-8, short reads and truncation', t => {
  const root = mkdtempSync(join(tmpdir(), 'agy-jsonl-delta-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const logs = join(root, 'brain', 'delta', '.system_generated', 'logs');
  mkdirSync(logs, { recursive: true });
  const transcript = join(logs, 'transcript.jsonl');
  const parse = () => parseSessionData('delta', { appDataDir: root, includeSessions: false });
  const line = (step_index, content) => Buffer.from(JSON.stringify({ step_index, type: 'USER_INPUT', content }));
  const first = Buffer.concat([line(0, '首轮提问'), Buffer.from('\n')]);
  const second = line(1, '第二轮提问');
  const boundary = second.indexOf('第') + 1;
  writeFileSync(transcript, Buffer.concat([first, second.subarray(0, boundary)]));
  assert.deepEqual(parse().turns.map(t => t.promptTitle), ['首轮提问']);

  appendFileSync(transcript, second.subarray(boundary));
  assert.deepEqual(parse().turns.map(t => t.promptTitle), ['首轮提问', '第二轮提问']);

  appendFileSync(transcript, Buffer.concat([Buffer.from('\n'), line(2, '第三轮提问')]));
  const actualRead = fs.readSync;
  let shortReads = 0;
  const mock = t.mock.method(fs, 'readSync', (fd, buffer, offset, length, position) => {
    if (position === first.length && shortReads++ === 0) return 0;
    return actualRead(fd, buffer, offset, length, position);
  });
  syncBuiltinESMExports();
  try {
    assert.deepEqual(parse().turns.map(t => t.promptTitle), ['首轮提问', '第二轮提问', '第三轮提问']);
    assert.equal(shortReads, 1);
  } finally {
    mock.mock.restore();
    syncBuiltinESMExports();
  }

  writeFileSync(transcript, line(0, '改写后的会话'));
  assert.deepEqual(parse().turns.map(t => t.promptTitle), ['改写后的会话']);
});

test('conversation titles scan the 64 KiB head and fall back when the first user line crosses it', t => {
  const root = mkdtempSync(join(tmpdir(), 'agy-jsonl-title-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (id, records) => {
    const logs = join(root, 'brain', id, '.system_generated', 'logs');
    mkdirSync(logs, { recursive: true });
    writeFileSync(join(logs, 'transcript.jsonl'), records.map(record => JSON.stringify(record)).join('\n'));
  };
  const filler = { type: 'GENERIC', content: 'x'.repeat(64 * 1024) };
  write('head', [{ type: 'USER_INPUT', content: '<USER_REQUEST>首行标题\n正文</USER_REQUEST>' }, filler]);
  write('crossing', [filler, { type: 'USER_INPUT', content: '后面的标题' }]);
  const actualRead = fs.readFileSync;
  let fullReads = 0;
  const mock = t.mock.method(fs, 'readFileSync', (path, ...args) => {
    if (typeof path === 'number') fullReads++;
    return actualRead(path, ...args);
  });
  syncBuiltinESMExports();
  try {
    const titles = Object.fromEntries(listRecentConversations({ appDataDir: root }).map(s => [s.conversationId, s.title]));
    assert.deepEqual(titles, { head: '首行标题', crossing: '后面的标题' });
    assert.equal(fullReads, 1);
  } finally {
    mock.mock.restore();
    syncBuiltinESMExports();
  }
});

test('incremental transcript cache evicts by both entry count and total file bytes', t => {
  const root = mkdtempSync(join(tmpdir(), 'agy-jsonl-budget-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const seed = (id, padding = 0) => {
    const logs = join(root, 'brain', id, '.system_generated', 'logs');
    mkdirSync(logs, { recursive: true });
    writeFileSync(join(logs, 'transcript.jsonl'), `${' '.repeat(padding)}{"step_index":0,"type":"USER_INPUT","content":"Check cache"}\n`);
  };
  const actualRead = fs.readFileSync;
  let fullReads = 0;
  const mock = t.mock.method(fs, 'readFileSync', (path, ...args) => {
    if (typeof path === 'number') fullReads++;
    return actualRead(path, ...args);
  });
  const parse = id => assert.equal(parseSessionData(id, { appDataDir: root, includeSessions: false }).telemetry.stepCount, 1);
  syncBuiltinESMExports();
  try {
    for (let i = 0; i <= 16; i++) {
      seed(String(i));
      parse(String(i));
    }
    assert.equal(fullReads, 17);
    parse('16');
    assert.equal(fullReads, 17);
    parse('0');
    assert.equal(fullReads, 18);

    seed('large-first', 9 * 1024 * 1024);
    seed('large-second', 9 * 1024 * 1024);
    parse('large-first');
    parse('large-first');
    parse('large-second');
    assert.equal(fullReads, 20);
    parse('large-first');
    assert.equal(fullReads, 21);

    seed('oversized', 16 * 1024 * 1024);
    parse('oversized');
    parse('oversized');
    assert.equal(fullReads, 23);
  } finally {
    mock.mock.restore();
    syncBuiltinESMExports();
  }
});

test('session TTFT counts buffered samples and excludes them from genuine percentiles', t => {
  const root = mkdtempSync(join(tmpdir(), 'agy-session-ttft-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const logs = join(root, 'brain', 'ttft', '.system_generated', 'logs');
  mkdirSync(logs, { recursive: true });
  mkdirSync(join(root, 'conversations'));
  writeFileSync(join(logs, 'transcript.jsonl'), '{"step_index":0,"type":"USER_INPUT","content":"Measure latency"}\n');
  const db = new DatabaseSync(join(root, 'conversations', 'ttft.db'));
  try {
    db.exec('CREATE TABLE gen_metadata(idx INTEGER PRIMARY KEY, data BLOB); CREATE TABLE steps(idx INTEGER PRIMARY KEY, metadata BLOB);');
    const insert = db.prepare('INSERT INTO gen_metadata VALUES (?, ?)');
    const duration = (secs, nanos = 0) => pack(uint(1, secs), uint(2, nanos));
    const add = (idx, output, ttft, stream) => insert.run(idx, pack(field(1, pack(
      field(4, uint(3, output)), field(11, ttft), field(12, stream), field(21, neon)
    )), uint(2, idx)));
    add(1, 200, duration(1), duration(2));
    add(2, 300, duration(3), duration(4));
    add(3, 1707, duration(18), duration(0, 800_000_000));
    add(4, 200, duration(0), duration(3));
  } finally {
    db.close();
  }
  const { telemetry } = parseSessionData('ttft', { appDataDir: root, includeSessions: false });
  assert.deepEqual([
    telemetry.avgTtftMs, telemetry.p50TtftMs, telemetry.p90TtftMs, telemetry.lastTtftMs, telemetry.bufferedTtftCount
  ], [2000, 2000, 2800, 3000, 1]);
});

test('database parse cache keeps 128 entries and evicts the least recently used DB', t => {
  const appDataDir = mkdtempSync(join(tmpdir(), 'agy-db-lru-'));
  t.after(() => rmSync(appDataDir, { recursive: true, force: true }));
  const conversations = join(appDataDir, 'conversations');
  mkdirSync(conversations);
  const firstFile = join(conversations, '0.db');
  const db = new DatabaseSync(firstFile);
  try {
    db.exec('CREATE TABLE gen_metadata(idx INTEGER PRIMARY KEY, data BLOB); CREATE TABLE steps(idx INTEGER PRIMARY KEY, step_type INTEGER, status INTEGER, metadata BLOB);');
  } finally {
    db.close();
  }
  const first = readDatabase(appDataDir, '0');
  assert.ok(first);
  let second;
  for (let i = 1; i < 128; i++) {
    copyFileSync(firstFile, join(conversations, `${i}.db`));
    const parsed = readDatabase(appDataDir, String(i));
    assert.ok(parsed);
    if (i === 1) second = parsed;
  }
  assert.equal(readDatabase(appDataDir, '0'), first);
  copyFileSync(firstFile, join(conversations, '128.db'));
  assert.ok(readDatabase(appDataDir, '128'));
  assert.equal(readDatabase(appDataDir, '0'), first);
  assert.notEqual(readDatabase(appDataDir, '1'), second);
  const modified = new Date(Date.now() + 10000);
  utimesSync(firstFile, modified, modified);
  assert.notEqual(readDatabase(appDataDir, '0'), first);
});

function fixture(t, steps, seed, { withPayload = false } = {}) {
  const root = mkdtempSync(join(process.cwd(), '.agy-test-compact-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const logs = join(root, 'brain', 'compact', '.system_generated', 'logs');
  mkdirSync(logs, { recursive: true });
  mkdirSync(join(root, 'conversations'));
  const transcript = join(logs, 'transcript.jsonl');
  const parse = (count = steps.length, execution) => {
    writeFileSync(transcript, steps.slice(0, count).map(([step_index, type, content, model, usage]) => JSON.stringify({
      step_index, type, content, model, created_at: new Date((epoch + step_index) * 1000).toISOString(), ...usage
    })).join('\n'));
    return parseSessionData('compact', { appDataDir: root, includeSessions: false, execution });
  };
  const write = (seed, init = false) => {
    const db = new DatabaseSync(join(root, 'conversations', 'compact.db'));
    try {
      if (init) {
        db.exec('CREATE TABLE gen_metadata(idx INTEGER PRIMARY KEY, data BLOB); CREATE TABLE steps(idx INTEGER PRIMARY KEY, step_type INTEGER, status INTEGER, metadata BLOB);');
        if (withPayload) db.exec('ALTER TABLE steps ADD COLUMN step_payload BLOB');
      }
      const step = db.prepare('INSERT INTO steps (idx, step_type, status, metadata) VALUES (?, ?, 3, ?)');
      const gen = db.prepare('INSERT INTO gen_metadata VALUES (?, ?)');
      const contextGen = (idx, { used = 0, refs = [], usage = [], error = '', model = neon, ttft, stream, executionId = '' }) => {
        const context = pack(uint(1, used), uint(4, 512000));
        const chat = pack(field(21, model), field(9, field(10, context)),
          ...(usage.length ? [field(4, pack(...usage))] : []),
          ...(ttft == null ? [] : [field(11, uint(1, ttft))]),
          ...(stream == null ? [] : [field(12, uint(1, stream))]));
        gen.run(idx, pack(field(1, chat), ...refs.map(ref => uint(2, ref)), field(4, executionId), ...(error ? [field(5, error)] : [])));
      };
      const chat = (idx, model = neon, refs = [idx], modelEnum = 1532) => {
        step.run(idx, 15, pack(time(idx), end(idx + 5)));
        gen.run(idx, pack(field(1, pack(uint(3, modelEnum), field(4, pack(uint(2, 100), uint(3, 300), uint(5, 900))),
          field(11, uint(1, 2)), field(12, uint(1, 3)), field(21, model))), ...refs.map(ref => uint(2, ref))));
      };
      const checkpoint = (idx, { model = 1530, input = 200, cache = 800, output = 20, elapsed = 10, id = '' } = {}) => {
        const usage = pack(uint(1, model), uint(2, input), uint(3, output), uint(5, cache), uint(9, 5), field(7, id));
        step.run(idx, 23, pack(time(idx), end(idx + elapsed), field(9, usage)));
      };
      const checkpointSummary = (idx, summary) => {
        checkpoint(idx);
        db.prepare('UPDATE steps SET step_payload = ? WHERE idx = ?').run(field(30, field(5, summary)), idx);
      };
      seed({ chat, checkpoint, contextGen, checkpointSummary });
    } finally {
      db.close();
    }
  };
  write(seed, true);
  return Object.assign(parse, { write });
}

test('session token totals use SQLite requests, including unnamed input-only and cache-only generations', t => {
  const steps = [
    [0, 'USER_INPUT', 'prompt'],
    [1, 'PLANNER_RESPONSE', 'reply', neon, { input_tokens: 2, cache_read_tokens: 1, output_tokens: 3 }]
  ];
  const parsed = fixture(t, steps, ({ chat, contextGen, checkpoint }) => {
    chat(1);
    contextGen(2, { model: '', usage: [uint(2, 50)] });
    contextGen(3, { model: '', usage: [uint(5, 100)] });
    checkpoint(4, { input: 50, cache: 200, output: 100 });
  })();
  const { totalTokens, inputTokens, cacheReadTokens, outputTokens, cacheHitPercent } = parsed.telemetry;
  assert.equal(parsed.turns[0].inputTokens, 100);
  assert.equal(parsed.requests.length, 4);
  assert.equal(parsed.requests.filter(r => r.status === 'recorded' && !r.model).length, 2);
  assert.deepEqual({ totalTokens, inputTokens, cacheReadTokens, outputTokens, cacheHitPercent }, {
    totalTokens: 1800, inputTokens: 200, cacheReadTokens: 1200, outputTokens: 400, cacheHitPercent: 85.7
  });

  const fallback = fixture(t, steps, ({ contextGen }) => contextGen(1, { refs: [1] }))();
  assert.equal(fallback.requests.length, 1);
  assert.equal(fallback.telemetry.totalTokens, 6);
  assert.equal(fallback.telemetry.inputTokens, 2);
  assert.equal(fallback.telemetry.cacheReadTokens, 1);
  assert.equal(fallback.telemetry.outputTokens, 3);
  assert.equal(fallback.telemetry.cacheHitPercent, 33.3);
});

test('session error count matches all linked steps and uses conservative text matching for step-less failures', t => {
  const parsed = fixture(t, [
    [0, 'USER_INPUT', 'first prompt'],
    [1, 'PLANNER_RESPONSE', 'reply'],
    [2, 'ERROR_MESSAGE', 'first wrapped message'],
    [3, 'ERROR_MESSAGE', 'second wrapped message'],
    [4, 'ERROR_MESSAGE', 'Error:   QUOTA exceeded'],
    [5, 'ERROR_MESSAGE', 'quota exceeded'],
    [6, 'ERROR_MESSAGE', 'connection reset'],
    [7, 'ERROR_MESSAGE', 'ambiguous'],
    [8, 'ERROR_MESSAGE', 'transcript only'],
    [10, 'USER_INPUT', 'second prompt'],
    [11, 'ERROR_MESSAGE', 'connection reset'],
    [12, 'ERROR_MESSAGE', 'ambiguous']
  ], ({ contextGen }) => {
    contextGen(1, { refs: [1, 2, 3], error: 'provider error', executionId: 'first' });
    contextGen(2, { error: 'quota exceeded' });
    contextGen(3, { error: 'connection reset', executionId: 'first' });
    contextGen(4, { error: 'ambiguous' });
    contextGen(5, { error: 'database only' });
  })();
  assert.equal(parsed.requests.find(r => r.error === 'provider error').stepIndex, 1);
  assert.equal(parsed.requests.filter(r => r.error).length, 5);
  assert.equal(parsed.errors.length, 9);
  assert.equal(parsed.telemetry.errorCount, 10);
});

test('session model time includes non-streamed generations and checkpoints, with separate stream performance', t => {
  const parsed = fixture(t, [
    [0, 'USER_INPUT', 'prompt'],
    [1, 'PLANNER_RESPONSE', 'reply']
  ], ({ contextGen, checkpoint }) => {
    contextGen(1, { refs: [1], usage: [uint(3, 200)], ttft: 2, stream: 4 });
    contextGen(2, { usage: [uint(3, 500)], ttft: 9, stream: 0 });
    contextGen(3, { usage: [uint(3, 100)], stream: 2 });
    contextGen(4, { error: 'failed after timing was recorded', ttft: 3, stream: 1 });
    checkpoint(5, { elapsed: 7 });
    checkpoint(6, { elapsed: -1 });
    checkpoint(7, { elapsed: 0 });
  })();
  const { modelTimeMs, generationTimeMs, timedOutputTokens, tps, avgTtftMs } = parsed.telemetry;
  assert.deepEqual({ modelTimeMs, generationTimeMs, timedOutputTokens, tps, avgTtftMs }, {
    modelTimeMs: 28000, generationTimeMs: 6000, timedOutputTokens: 300, tps: 50, avgTtftMs: 2000
  });
});

test('pure /compact owns multiple checkpoint requests at inclusive bounds and keeps its fee after the next turn', t => {
  const parse = fixture(t, [
    [0, 'USER_INPUT', 'normal'], [2, 'PLANNER_RESPONSE', 'done'],
    [4, 'USER_INPUT', '/compact'], [7, 'CHECKPOINT', ''],
    [10, 'USER_INPUT', 'next'], [12, 'PLANNER_RESPONSE', 'answer']
  ], ({ chat, checkpoint }) => {
    chat(2); chat(12);
    for (const idx of [1, 3, 4, 7, 8, 10]) checkpoint(idx);
    checkpoint(6, { model: 0, input: 100, cache: 400, output: 40, elapsed: 5 });
  });
  const parsed = parse();
  const compact = parsed.turns[1];
  assert.deepEqual({
    range: [compact.stepIndexStart, compact.stepIndexEnd], count: compact.compactionCount,
    model: compact.modelName, models: compact.models, short: compact.shortModel, requestCount: compact.requestCount,
    input: compact.inputTokens, newInput: compact.newInputTokens, cache: compact.cacheReadTokens, totalInput: compact.totalInputTokens,
    output: compact.outputTokens, thinking: compact.thinkingTokens, hit: compact.cacheHitPercent,
    status: compact.status, duration: compact.durationMs, tps: compact.tps
  }, {
    range: [4, 7], count: 3, model: hydrogen, models: [hydrogen, neon], short: 'Hydrogen → Neon', requestCount: 0,
    input: 500, newInput: 500, cache: 2000, totalInput: 2500, output: 80, thinking: 15, hit: 80,
    status: 'complete', duration: 25000, tps: null
  });
  assert.equal(compact.isCompactionTurn, true);
  assert.equal(compact.completedAtIso, new Date((epoch + 17) * 1000).toISOString());
  assert.equal(parsed.telemetry.tps, 100);
  assert.equal(parsed.requests.find(r => r.stepIndex === 6).model, neon);
  const standard = pricedSession(parsed, rates, { pricingMode: 'standard' });
  const cp = (200 * 2 + 800 * 0.2 + 20 * 4) / 1e6;
  const fallbackCp = (100 * 3 + 400 * 0.3 + 40 * 6) / 1e6;
  const chat = (100 * 3 + 900 * 0.3 + 300 * 6) / 1e6;
  for (const ordinary of [standard.turns[0], standard.turns[2]]) {
    assert.equal(ordinary.isCompactionTurn, undefined);
    assert.deepEqual([ordinary.newInputTokens, ordinary.cacheReadTokens, ordinary.outputTokens, ordinary.tps], [100, 900, 300, 100]);
    closeTo(ordinary.costUsd, chat);
  }
  closeTo(standard.turns[1].costUsd, 2 * cp + fallbackCp);
  closeTo(standard.costUsd, 2 * chat + 6 * cp + fallbackCp);
  const promo = pricedSession(parsed, rates, { pricingMode: 'promo' });
  closeTo(promo.turns[1].costUsd, cp + fallbackCp);
  closeTo(promo.costUsd, 2 * chat + 3 * cp + fallbackCp);
  const beforeNext = parse(4);
  closeTo(pricedSession(beforeNext, rates, {}).turns[1].costUsd, standard.turns[1].costUsd);
  assert.equal(beforeNext.turns[1].status, 'complete');
});

test('checkpoint-only turns can be detected without a slash title, but empty /compact and transcript responses stay ordinary', t => {
  const parsed = fixture(t, [
    [0, 'USER_INPUT', '/compact'],
    [2, 'USER_INPUT', 'localized command'], [3, 'CHECKPOINT', ''],
    [4, 'USER_INPUT', 'User changed setting `Model Selection` from Automatic to Gemini 4 Neon (High).'],
    [5, 'PLANNER_RESPONSE', 'transcript fallback'], [6, 'CHECKPOINT', '']
  ], ({ checkpoint }) => {
    checkpoint(1); // No transcript step: outside the first turn's range.
    checkpoint(3, { model: 0 });
    checkpoint(6);
  })();
  assert.deepEqual(parsed.turns.map(turn => turn.isCompactionTurn), [undefined, true, undefined]);
  assert.equal(parsed.turns[1].shortModel, '');
  assert.deepEqual(pricedSession(parsed, rates, {}).turns.map(turn => turn.costUsd), [null, null, null]);
});

for (const model of [0, 9999]) {
  test(`first /compact with model enum ${model} stays unknown after a later generation`, t => {
    const parse = fixture(t, [
      [0, 'USER_INPUT', '/compact'], [1, 'CHECKPOINT', ''],
      [2, 'PLANNER_RESPONSE', '', neon], [4, 'USER_INPUT', 'next'], [5, 'PLANNER_RESPONSE', 'reply']
    ], ({ checkpoint }) => checkpoint(1, { model }));
    const before = pricedSession(parse(3), rates, {});
    // A generation after the checkpoint must not supply either a generic fallback or an enum mapping.
    parse.write(({ chat }) => chat(5, neon, [5], model || 1532));
    const after = pricedSession(parse(), rates, {});
    assert.equal(before.turns[0].isCompactionTurn, true);
    assert.deepEqual(after.turns[0], before.turns[0]);
    assert.equal(after.turns[0].modelName, '');
    assert.equal(after.turns[0].costUsd, null);
    assert.equal(after.requests.find(r => r.stepIndex === 1).model, '');
    closeTo(after.costUsd, after.turns[1].costUsd);
  });
}

test('checkpoint mirrors with the same request ID are billed once; checkpoints without IDs stay independent', t => {
  const parsed = fixture(t, [[0, 'USER_INPUT', '/compact'], [4, 'CHECKPOINT', '']], ({ checkpoint }) => {
    checkpoint(1, { id: 'mirrored' });
    checkpoint(2, { id: 'mirrored' });
    checkpoint(3);
    checkpoint(4);
  })();
  assert.deepEqual(parsed.requests.map(r => r.stepIndex), [1, 3, 4]);
  const priced = pricedSession(parsed, rates, {});
  assert.equal(priced.turns[0].compactionCount, 3);
  assert.equal(priced.turns[0].inputTokens, 600);
  assert.equal(priced.telemetry.inputTokens, 600);
  closeTo(priced.turns[0].costUsd, 3 * (200 * 2 + 800 * 0.2 + 20 * 4) / 1e6);
  closeTo(priced.costUsd, priced.turns[0].costUsd);
});

const neonRequestCost = (100 * 3 + 900 * 0.3 + 300 * 6) / 1e6;
function assertGenerationTurn(turn) {
  assert.deepEqual([turn.requestCount, turn.inputTokens, turn.newInputTokens, turn.cacheReadTokens, turn.outputTokens, turn.tps], [1, 100, 100, 900, 300, 100]);
  closeTo(turn.costUsd, neonRequestCost);
}

test('generation with references [3, 5] contributes usage, speed and fee to the first turn starting at step 4', t => {
  const parsed = fixture(t, [[4, 'USER_INPUT', 'first'], [5, 'PLANNER_RESPONSE', 'reply']],
    ({ chat }) => chat(5, neon, [3, 5]))();
  const priced = pricedSession(parsed, rates, {});
  assert.equal(parsed.requests[0].stepIndex, 3);
  assert.equal(parsed.requests[0].turnStepIndexStart, 4);
  assertGenerationTurn(priced.turns[0]);
  closeTo(priced.costUsd, neonRequestCost);
});

test('a generation reference in a transcript gap does not hide a later in-range reference or claim an owner by itself', t => {
  const parsed = fixture(t, [
    [4, 'USER_INPUT', 'first'], [5, 'PLANNER_RESPONSE', 'reply'],
    [9, 'USER_INPUT', 'next'], [10, 'PLANNER_RESPONSE', 'reply']
  ], ({ chat }) => {
    chat(5);
    chat(10, neon, [7, 10]);
    chat(8);
  })();
  const priced = pricedSession(parsed, rates, {});
  assert.deepEqual(parsed.requests.map(r => [r.stepIndex, r.turnStepIndexStart]), [[5, 4], [8, null], [7, 9]]);
  priced.turns.forEach(assertGenerationTurn);
  closeTo(priced.costUsd, 3 * neonRequestCost);
});

for (const [kind, used, error] of [
  ['cancellation', 441594, 'request failed: context canceled by user'],
  ['429', 183953, 'transport error (ResourceExhausted: HTTP 429)']
]) {
  test(`manual /compact preserves context after a step-less ${kind}`, t => {
    const usage = [uint(2, 73560), uint(5, 400000), uint(3, 500)];
    const parse = fixture(t, [
      [547, 'USER_INPUT', 'long task'], [548, 'PLANNER_RESPONSE', 'working'],
      [549, 'GENERIC', 'tool result'], [550, 'ERROR_MESSAGE', error],
      [551, 'USER_INPUT', '/compact'], [552, 'CHECKPOINT', ''],
      [553, 'USER_INPUT', 'continue'], [554, 'ERROR_MESSAGE', error],
      [555, 'USER_INPUT', 'retry'], [556, 'PLANNER_RESPONSE', 'done']
    ], ({ contextGen }) => {
      contextGen(194, { used: 440674, refs: [548, 549], usage });
      contextGen(195, { used, error });
    }, { withPayload: true });

    const before = parse(4);
    assert.ok(before.requests.some(r => r.error === error));
    const tokens = ({ inputTokens, cacheReadTokens, outputTokens }) => [inputTokens, cacheReadTokens, outputTokens];
    assert.equal(before.contextWindow.source, 'provider-usage');
    assert.equal(before.contextWindow.usedTokens, 473560);
    assert.equal(before.contextWindow.compactions, 0);
    assert.deepEqual(tokens(before.contextWindow), [73560, 400000, 500]);

    // 21,777 ASCII characters decode to an estimated 5,731 summary tokens.
    parse.write(({ checkpointSummary }) => checkpointSummary(552, 's'.repeat(21777)));
    const pending = parse(6).contextWindow;
    assert.equal(pending.compactedPending, true);
    assert.equal(pending.source, 'post-compact-estimate');
    assert.equal(pending.preCompactUsedTokens, 473560);
    assert.equal(pending.usedTokens, 23731);
    assert.equal(pending.compactions, 1);
    assert.deepEqual(tokens(pending), [73560, 400000, 500]);
    assert.deepEqual(pending.models.map(m => [m.fullName, m.isCurrent, m.usedTokens, m.usedPercent]),
      [[neon, true, pending.usedTokens, pending.usedPercent]]);

    parse.write(({ contextGen }) => contextGen(196, { used, error }));
    const afterFailure = parse(8).contextWindow;
    assert.equal(afterFailure.compactedPending, true);
    assert.deepEqual(afterFailure, pending);

    parse.write(({ contextGen }) => contextGen(197, {
      used: 30000, refs: [556], usage: [uint(2, 8000), uint(5, 20000), uint(3, 250)]
    }));
    const after = parse().contextWindow;
    assert.equal(after.compactedPending, false);
    assert.equal(after.source, 'provider-usage');
    assert.equal(after.usedTokens, 28000);
    assert.equal(after.compactions, 1);
    assert.equal(after.models.find(m => m.isCurrent)?.usedTokens, 28000);
    assert.deepEqual(tokens(after), [8000, 20000, 250]);
  });
}

test('the first canceled request still supplies a client context estimate', t => {
  const parse = fixture(t, [[0, 'USER_INPUT', 'first request']], ({ contextGen }) => {
    contextGen(0, { used: 12000, error: 'request failed: context canceled by user' });
  });
  const { contextWindow: context } = parse();
  assert.equal(context.compactedPending, false);
  assert.equal(context.source, 'client-estimate');
  assert.equal(context.usedTokens, 12000);
  assert.equal(context.maxTokens, 512000);
  assert.deepEqual(context.models.map(m => [m.fullName, m.isCurrent, m.usedTokens]), [[neon, true, 12000]]);
});

test('parseSessionData exposes database workspace metadata when trajectory_metadata_blob is present', t => {
  const root = mkdtempSync(join(process.cwd(), '.agy-test-workspace-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const logs = join(root, 'brain', 'ws-conv', '.system_generated', 'logs');
  mkdirSync(logs, { recursive: true });
  mkdirSync(join(root, 'conversations'));
  writeFileSync(join(logs, 'transcript.jsonl'), JSON.stringify({ step_index: 0, type: 'USER_INPUT', content: 'hi' }) + '\n');
  const db = new DatabaseSync(join(root, 'conversations', 'ws-conv.db'));
  try {
    db.exec('CREATE TABLE gen_metadata(idx INTEGER PRIMARY KEY, data BLOB); CREATE TABLE steps(idx INTEGER PRIMARY KEY, step_type INTEGER, status INTEGER, metadata BLOB); CREATE TABLE trajectory_metadata_blob(id TEXT PRIMARY KEY, data BLOB);');
    const wsUri = 'file:///D:/projects/demo-repo';
    const wsBlob = field(1, field(1, wsUri));
    db.prepare("INSERT INTO trajectory_metadata_blob(id, data) VALUES ('main', ?)").run(wsBlob);
  } finally {
    db.close();
  }
  const parsed = parseSessionData('ws-conv', { appDataDir: root, includeSessions: false });
  assert.deepEqual(parsed.workspace, { name: 'demo-repo', path: 'D:/projects/demo-repo' });
});

test('parseSessionData latestTps ignores trailing zero-output aborted requests', t => {
  const root = mkdtempSync(join(process.cwd(), '.agy-test-zero-tps-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const logs = join(root, 'brain', 'zero-tps-conv', '.system_generated', 'logs');
  mkdirSync(logs, { recursive: true });
  mkdirSync(join(root, 'conversations'));
  writeFileSync(
    join(logs, 'transcript.jsonl'),
    [
      JSON.stringify({ step_index: 0, type: 'USER_INPUT', content: 'hi' }),
      JSON.stringify({ step_index: 1, type: 'PLANNER_RESPONSE', content: 'ok', input_tokens: 100, output_tokens: 200 })
    ].join('\n') + '\n'
  );
  const db = new DatabaseSync(join(root, 'conversations', 'zero-tps-conv.db'));
  try {
    db.exec('CREATE TABLE gen_metadata(idx INTEGER PRIMARY KEY, data BLOB); CREATE TABLE steps(idx INTEGER PRIMARY KEY, step_type INTEGER, status INTEGER, metadata BLOB);');
    const insertGen = db.prepare('INSERT INTO gen_metadata(idx, data) VALUES (?, ?)');
    const insertStep = db.prepare('INSERT INTO steps(idx, step_type, status, metadata) VALUES (?, ?, ?, ?)');
    insertStep.run(0, 1, 3, pack(time(0), end(1)));
    insertStep.run(1, 2, 3, pack(time(1), end(5)));
    // First generation: 200 output tokens in 2s streaming -> 100 tok/s
    const g1 = pack(
      field(1, pack(
        field(4, pack(uint(2, 100), uint(3, 200))),
        field(11, uint(1, 1)),
        field(12, uint(1, 2)),
        field(21, neon)
      )),
      uint(2, 1)
    );
    // Trailing failed/zero-output generation: 0 output tokens in 3s -> must not overwrite latestTps with 0
    const g2 = pack(
      field(1, pack(
        field(4, pack(uint(2, 100), uint(3, 0))),
        field(11, uint(1, 2)),
        field(12, uint(1, 1)),
        field(21, neon)
      )),
      field(5, 'stream canceled'),
      uint(2, 1)
    );
    insertGen.run(0, g1);
    insertGen.run(1, g2);
  } finally {
    db.close();
  }
  const parsed = parseSessionData('zero-tps-conv', { appDataDir: root, includeSessions: false });
  assert.equal(parsed.telemetry.latestTps, 100);
  assert.equal(parsed.telemetry.tps, 100);
});
