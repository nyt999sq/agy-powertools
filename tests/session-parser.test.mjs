import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseSessionData } from '../lib/session-parser.mjs';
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

function fixture(t, steps, seed, { withPayload = false } = {}) {
  const root = mkdtempSync(join(process.cwd(), '.agy-test-compact-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const logs = join(root, 'brain', 'compact', '.system_generated', 'logs');
  mkdirSync(logs, { recursive: true });
  mkdirSync(join(root, 'conversations'));
  const transcript = join(logs, 'transcript.jsonl');
  const parse = (count = steps.length, execution) => {
    writeFileSync(transcript, steps.slice(0, count).map(([step_index, type, content, model]) => JSON.stringify({
      step_index, type, content, model, created_at: new Date((epoch + step_index) * 1000).toISOString()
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
      const contextGen = (idx, { used, refs = [], usage = [], error = '' }) => {
        const context = pack(uint(1, used), uint(4, 512000));
        const chat = pack(field(21, neon), field(9, field(10, context)), ...(usage.length ? [field(4, pack(...usage))] : []));
        gen.run(idx, pack(field(1, chat), ...refs.map(ref => uint(2, ref)), ...(error ? [field(5, error)] : [])));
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
