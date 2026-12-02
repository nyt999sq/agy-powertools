import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createQuotaTracker } from '../lib/quota.mjs';

const BASE = 1_796_300_000_000;
const MINUTE = 60_000;
const EMAIL = 'user@example.com';
const RATES = [{ model: 'gemini-4-neon', input: 2, output: 12, cache: 0.2 }];

function request(timestampMs, isRemotePeer = false) {
  return {
    model: 'Gemini 4 Neon',
    timestampMs,
    durationMs: 1_000,
    inputTokens: 1_000_000,
    outputTokens: 50_000,
    accountEmail: EMAIL,
    isRemotePeer
  };
}

function fixture(t, { bucketId = 'gemini-weekly', resetTimeMs = BASE + 6 * 86_400_000 } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'agy-quota-sync-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const observe = (remainingFraction, requests, now = BASE, reset = resetTimeMs) => createQuotaTracker(dir).observe(
    [{ buckets: [{ bucketId, remainingFraction, resetTimeMs: reset }] }],
    requests,
    RATES,
    now,
    EMAIL
  ).estimates[0];
  const sample = () => JSON.parse(readFileSync(join(dir, 'quota-samples.json'), 'utf8'))[0];
  return { observe, sample };
}

test('quota calibration uses the net fraction and cost of the reported 5h bounce trace (#253)', t => {
  const firstAt = Date.parse('2026-12-01T20:58:31+08:00');
  const { observe } = fixture(t, { bucketId: 'gemini-5h', resetTimeMs: firstAt + 4 * 3_600_000 });
  // The report provides cumulative costs at the first, second, and last points.
  // Distribute the remaining spend across the intervening samples, including both rises.
  const trace = [
    [0, 0.97424, 4_168_900],
    [13 * MINUTE + 12_000, 0.95739, 1_558_900],
    [14 * MINUTE + 57_000, 0.96335, 101_250],
    [15 * MINUTE + 58_000, 0.95634, 500_000],
    [22 * MINUTE + 8_000, 0.96335, 107_500],
    [32 * MINUTE + 18_000, 0.95913, 669_350]
  ];
  const requests = [];
  let estimate;
  for (const [offset, fraction, inputTokens] of trace) {
    const now = firstAt + offset;
    requests.push({ ...request(now - 2_000), inputTokens, outputTokens: 0 });
    estimate = observe(fraction, requests, now);
  }

  assert.equal(estimate.observedRequests, 5);
  assert.ok(Math.abs(estimate.observedCostUsd - 5.874) < 1e-9);
  const netFraction = 0.01511;
  assert.ok(Math.abs(estimate.estimateUsd - 5.874 / netFraction) < 1e-9);
  assert.ok(Math.abs(estimate.estimateTokens - 2_937_000 / netFraction) < 1e-5);
});

for (const [label, drop, beforeDrop] of [['remote gap', 2 / 64, 0.90625], ['small unexplained drop', 1 / 64, 0.8984375]]) {
  test(`quota bounce calibration excludes a mid-cycle ${label}`, t => {
    const { observe, sample } = fixture(t);
    const requests = [request(BASE - 10_000)];
    const addRequest = minute => requests.push(request(BASE + minute * MINUTE - 10_000));

    observe(0.9375, requests);
    addRequest(1);
    observe(0.90625, requests, BASE + MINUTE);
    addRequest(2);
    observe(0.921875, requests, BASE + 2 * MINUTE);
    addRequest(3);
    observe(beforeDrop, requests, BASE + 3 * MINUTE);
    const afterDrop = beforeDrop - drop;
    observe(afterDrop, requests, BASE + 4 * MINUTE);

    addRequest(5);
    const estimate = observe(afterDrop - 1 / 64, requests, BASE + 5 * MINUTE);
    assert.equal(sample().hasRemoteGap, drop === 2 / 64 ? true : undefined);
    assert.equal(estimate.observedRequests, 4);
    assert.ok(Math.abs(estimate.observedCostUsd - 10.4) < 1e-9);
    const measuredDelta = 0.9375 - beforeDrop + 1 / 64;
    assert.ok(Math.abs(estimate.estimateUsd - 10.4 / measuredDelta) < 1e-9);
    assert.equal(estimate.estimateTokens, 4_200_000 / measuredDelta);
  });
}

test('upward jitter preserves all checkpoint slots and contributes to the live estimate', t => {
  const { observe, sample } = fixture(t);
  const requests = [request(BASE - 10_000)];
  observe(0.9375, requests);
  for (let i = 1; i <= 15; i++) {
    const now = BASE + i * MINUTE;
    requests.push(request(now - 10_000));
    observe(0.9375 - i / 64, requests, now);
  }
  const checkpoints = sample().checkpoints;
  assert.equal(checkpoints.length, 16);

  let estimate;
  for (let i = 16; i <= 32; i++) {
    const now = BASE + i * MINUTE;
    requests.push(request(now - 10_000));
    estimate = observe(i % 2 ? 0.71875 : 0.7109375, requests, now);
  }
  assert.deepEqual(sample().checkpoints, checkpoints);
  assert.equal(estimate.observedRequests, 32);
  assert.ok(Math.abs(estimate.estimateUsd - (32 * 2.6) / (0.9375 - 0.7109375)) < 1e-9);
});

test('a gap after an uncheckpointed rise can still recover delayed peer usage', t => {
  const { observe, sample } = fixture(t);
  const requests = [request(BASE - 10_000)];
  observe(0.875, requests);
  requests.push(request(BASE + 10_000));
  observe(0.8125, requests, BASE + MINUTE);
  requests.push(request(BASE + MINUTE + 10_000));
  observe(0.828125, requests, BASE + 2 * MINUTE);
  observe(0.828125, requests, BASE + 3 * MINUTE - 5_000);
  assert.equal(sample().checkpoints.length, 2);

  const afterDrop = 0.8046875;
  observe(afterDrop, requests, BASE + 3 * MINUTE);
  assert.equal(sample().hasRemoteGap, true);
  assert.deepEqual(sample().checkpoints.map(cp => cp.fraction), [0.875, 0.8125, 0.828125, afterDrop]);

  requests.push(request(BASE + 2 * MINUTE + 10_000, true));
  const estimate = observe(afterDrop, requests, BASE + 4 * MINUTE);
  assert.equal(sample().hasRemoteGap, undefined);
  assert.equal(estimate.observedRequests, 3);
  assert.ok(Math.abs(estimate.estimateUsd - 7.8 / (0.875 - afterDrop)) < 1e-9);
});

test('quota cycle start keeps new requests when the old reset overlaps the nominal start', t => {
  const { observe } = fixture(t, { bucketId: 'gemini-5h' });
  const reset = BASE + 5 * 3_600_000;
  const requests = [request(BASE - 10_000), ...[1, 2, 3].map(i => request(BASE + i * MINUTE))];
  observe(0.4, requests, BASE + 10 * MINUTE, BASE + 12 * MINUTE);

  const estimate = observe(0.95, requests, BASE + 13 * MINUTE, reset);
  assert.equal(estimate.cycleStartMs, BASE);
  assert.equal(estimate.observedRequests, 3);
  assert.ok(Math.abs(estimate.observedCostUsd - 7.8) < 1e-9);
});

test('quota cycle start ignores same-cycle reset timestamp drift', t => {
  const { observe } = fixture(t, { bucketId: 'gemini-5h' });
  const reset = BASE + 5 * 3_600_000;
  const requests = [1, 2, 3].map(i => request(BASE + i * MINUTE));
  observe(0.95, requests, BASE + MINUTE * 60, reset - 30_000);

  const estimate = observe(0.949, requests, BASE + MINUTE * 61, reset);
  assert.equal(estimate.cycleStartMs, BASE);
  assert.equal(estimate.observedRequests, 3);
  assert.ok(Math.abs(estimate.estimateUsd - 7.8 / 0.051) < 1e-9);
});

test('quota cycle start ignores an old receipt sampled after its own reset', t => {
  const { observe } = fixture(t, { bucketId: 'gemini-5h' });
  const reset = BASE + 5 * 3_600_000;
  const requests = [1, 2, 3].map(i => request(BASE + i * MINUTE));
  observe(0.4, requests, BASE + 41 * MINUTE, BASE + 40 * MINUTE);

  const estimate = observe(0.95, requests, BASE + 42 * MINUTE, reset);
  assert.equal(estimate.cycleStartMs, BASE);
  assert.equal(estimate.observedRequests, 3);
});

test('quota cycle start keeps clipping at the last valid observation on an early reset', t => {
  const { observe } = fixture(t, { bucketId: 'gemini-5h' });
  const oldReset = 100_000;
  const newReset = 200_000;
  const oldRequests = [2_000, 3_000, 4_000].map(billedAt => request(billedAt - 1_000));
  observe(0.98, oldRequests, 5_000, oldReset);

  const estimate = observe(0.97, oldRequests, 6_000, newReset);
  assert.equal(estimate.cycleStartMs, 5_000);
  assert.equal(estimate.observedRequests, 0);
  assert.equal(estimate.estimateUsd, null);
});

test('delayed peer requests fill an unexplained mid-cycle drop after tracker reload', t => {
  const { observe, sample } = fixture(t);
  const local = [10_000, 20_000, 30_000].map(offset => request(BASE - offset));
  const peers = [10_000, 20_000, 30_000].map(offset => request(BASE + offset, true));

  observe(0.875, local);
  const delayed = observe(0.8125, local, BASE + MINUTE);
  assert.equal(delayed.estimateUsd, null);
  assert.equal(sample().hasRemoteGap, true);
  assert.equal(sample().remoteGapLocked, undefined);
  assert.deepEqual(sample().checkpoints.map(cp => cp.observedRequests), [3, 3]);

  const recovered = observe(0.8125, [...local, ...peers], BASE + 2 * MINUTE);
  assert.equal(sample().hasRemoteGap, undefined);
  assert.equal(sample().remoteGapLocked, undefined);
  assert.deepEqual(sample().checkpoints.map(cp => cp.observedRequests), [3, 6]);
  assert.equal(recovered.observedRequests, 3);
  assert.ok(Math.abs(recovered.estimateUsd - 124.8) < 1e-9);
  assert.equal(recovered.estimateTokens, 50_400_000);
});

test('successive zero-request checkpoints can recover once both receive delayed peer usage', t => {
  const { observe, sample } = fixture(t);
  observe(0.96875, []);
  observe(0.953125, [], BASE + MINUTE);
  assert.equal(sample().hasRemoteGap, true);
  assert.equal(sample().remoteGapLocked, undefined);

  const prefix = request(BASE - 30_000, true);
  const peers = [10_000, 20_000, 30_000].map(offset => request(BASE + offset, true));
  observe(0.953125, [prefix], BASE + 2 * MINUTE);
  assert.equal(sample().hasRemoteGap, true);
  const recovered = observe(0.953125, [prefix, ...peers], BASE + 3 * MINUTE);
  assert.equal(sample().hasRemoteGap, undefined);
  assert.deepEqual(sample().checkpoints.map(cp => cp.observedRequests), [1, 4]);
  assert.equal(recovered.observedRequests, 3);
  assert.ok(Math.abs(recovered.estimateUsd - 499.2) < 1e-9);
});

test('requests billed after an unexplained drop cannot clear it or calibrate the full cycle', t => {
  const { observe, sample } = fixture(t);
  const local = [10_000, 20_000, 30_000].map(offset => request(BASE - offset));
  observe(0.875, local);
  observe(0.8125, local, BASE + MINUTE);

  const later = [...local, request(BASE + MINUTE + 10_000)];
  const estimate = observe(0.8125, later, BASE + 2 * MINUTE);
  assert.equal(sample().hasRemoteGap, true);
  assert.equal(sample().remoteGapLocked, undefined);
  assert.equal(estimate.estimateUsd, null);
  assert.equal(estimate.estimateTokens, null);
});

test('the gap locks only when the checkpoint needed to explain it is evicted', t => {
  const { observe, sample } = fixture(t);
  const local = [10_000, 20_000, 30_000].map(offset => request(BASE - offset));
  observe(0.9375, local);
  local.push(request(BASE + 10_000));
  observe(0.90625, local, BASE + MINUTE);
  observe(0.875, local, BASE + 2 * MINUTE);

  for (let i = 1; i <= 14; i++) {
    const now = BASE + (2 + i) * MINUTE;
    local.push(request(now - 10_000));
    observe(0.875 - i / 32, local, now);
  }
  assert.equal(sample().checkpoints.length, 16);
  assert.equal(sample().checkpoints[0].atMs, BASE + MINUTE);
  assert.equal(sample().hasRemoteGap, true);
  assert.equal(sample().remoteGapLocked, undefined);

  local.push(request(BASE + 17 * MINUTE - 10_000));
  observe(0.875 - 15 / 32, local, BASE + 17 * MINUTE);
  assert.equal(sample().checkpoints[0].atMs, BASE + 2 * MINUTE);
  assert.equal(sample().remoteGapLocked, true);

  const delayedPeer = request(BASE + MINUTE + 10_000, true);
  const estimate = observe(0.875 - 15 / 32, [...local, delayedPeer], BASE + 18 * MINUTE);
  assert.equal(sample().hasRemoteGap, true);
  assert.equal(sample().remoteGapLocked, true);
  assert.equal(estimate.observedRequests, 15);
  assert.ok(Math.abs(estimate.estimateUsd - 83.2) < 1e-9);
});

test('sharedQuotaPool pools multi-email and unattributed SSH peer requests while default false isolates by email (#237)', t => {
  const familyPeer = (timestampMs, extra = {}) => ({
    ...request(timestampMs, true),
    accountEmail: 'family-member@example.com',
    ...extra
  });

  // 1. Default sharedQuotaPool: false continues isolating other-email and unattributed isSshPeer requests
  const isolatedDir = mkdtempSync(join(tmpdir(), 'agy-quota-isolated-'));
  t.after(() => rmSync(isolatedDir, { recursive: true, force: true }));
  const isolatedGroups = remainingFraction => [{
    buckets: [
      { bucketId: 'gemini-5h', window: '5h', remainingFraction, resetTimeMs: BASE + 4 * 3_600_000 },
      { bucketId: 'gemini-weekly', window: 'weekly', remainingFraction, resetTimeMs: BASE + 6 * 86_400_000 }
    ]
  }];
  const local = [10_000, 20_000, 30_000].map(offset => request(BASE - offset));
  const familyPeers = [
    familyPeer(BASE + 10_000),
    familyPeer(BASE + 20_000),
    familyPeer(BASE + 30_000, { accountEmail: '', isSshPeer: true })
  ];
  const isolatedTracker = createQuotaTracker(isolatedDir);
  isolatedTracker.observe(isolatedGroups(0.875), local, RATES, BASE, EMAIL);
  const isolatedSecond = isolatedTracker.observe(isolatedGroups(0.8125), [...local, ...familyPeers], RATES, BASE + MINUTE, EMAIL);
  for (const est of isolatedSecond.estimates) {
    assert.equal(est.estimateUsd, null, 'default isolation must drop other-email and unattributed SSH peer requests');
    assert.equal(est.observedRequests, 0);
  }
  const isolatedSamples = JSON.parse(readFileSync(join(isolatedDir, 'quota-samples.json'), 'utf8'));
  assert.equal(isolatedSamples.every(s => s.hasRemoteGap === true), true);

  // Turning sharedQuotaPool on later backfills checkpoints and clears the family-group remote gap
  const recovered = createQuotaTracker(isolatedDir).observe(
    isolatedGroups(0.8125),
    [...local, ...familyPeers],
    RATES,
    BASE + 2 * MINUTE,
    EMAIL,
    { sharedQuotaPool: true }
  );
  for (const est of recovered.estimates) {
    assert.equal(est.observedRequests, 3);
    assert.ok(Math.abs(est.estimateUsd - 124.8) < 1e-9);
    assert.equal(est.estimateTokens, 50_400_000);
  }
  const recoveredSamples = JSON.parse(readFileSync(join(isolatedDir, 'quota-samples.json'), 'utf8'));
  assert.equal(recoveredSamples.every(s => s.hasRemoteGap === undefined), true);

  // 2. Opt-in sharedQuotaPool: true pools multi-email and unattributed SSH peer requests from the start without remote gap
  const pooledDir = mkdtempSync(join(tmpdir(), 'agy-quota-pooled-'));
  t.after(() => rmSync(pooledDir, { recursive: true, force: true }));
  const pooledTracker = createQuotaTracker(pooledDir);
  const firstPooled = pooledTracker.observe(
    isolatedGroups(0.875),
    local,
    RATES,
    BASE,
    EMAIL,
    { sharedQuotaPool: true }
  );
  assert.equal(firstPooled.estimates[0].observedRequests, 3);
  const secondPooled = pooledTracker.observe(
    isolatedGroups(0.8125),
    [...local, ...familyPeers],
    RATES,
    BASE + MINUTE,
    EMAIL,
    { sharedQuotaPool: true, resolveAccountEmail: req => req.accountEmail || '' }
  );
  for (const est of secondPooled.estimates) {
    assert.equal(est.observedRequests, 3);
    assert.ok(Math.abs(est.observedCostUsd - 7.8) < 1e-9);
    assert.ok(Math.abs(est.estimateUsd - 124.8) < 1e-9);
    assert.equal(est.estimateTokens, 50_400_000);
  }
  const pooledSamples = JSON.parse(readFileSync(join(pooledDir, 'quota-samples.json'), 'utf8'));
  assert.equal(pooledSamples.every(s => s.hasRemoteGap === undefined), true);

  // Turning sharedQuotaPool back off drops pooled checkpoints and isolates cleanly to EMAIL
  const backToIsolated = createQuotaTracker(pooledDir).observe(
    isolatedGroups(0.8125),
    [...local, ...familyPeers],
    RATES,
    BASE + 2 * MINUTE,
    EMAIL,
    { sharedQuotaPool: false }
  );
  for (const est of backToIsolated.estimates) {
    assert.equal(est.observedRequests, 3);
    assert.ok(Math.abs(est.observedCostUsd - 7.8) < 1e-9);
    assert.ok(Math.abs(est.estimateUsd - (7.8 / 0.1875)) < 1e-9);
  }
});
