import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { atomicWriteJson } from './atomic-fs.mjs';
import { estimateCost } from './pricing.mjs';

const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_TIMELINE_ENTRIES = 256;
const MAX_CHECKPOINTS = 16;
const RESET_TIME_JITTER_MS = 60_000;
const CYCLE_START_OVERLAP_MS = 15 * 60_000;

function normalizeEmail(value) {
  return typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : '';
}

function quotaBucketPoolKey(groupName = '', bucketId = '') {
  const combined = `${groupName} ${bucketId}`;
  if (/argon/i.test(combined)) return 'argon';
  if (/claude|gpt|\b3p\b/i.test(combined)) return 'claude';
  if (/gemini/i.test(combined)) return 'gemini';
  return '';
}

function requestQuotaPoolKey(modelLabel = '', hasArgonPool = false) {
  const raw = String(modelLabel || '');
  if (/claude|gpt/i.test(raw)) return 'claude';
  if (hasArgonPool && /argon/i.test(raw)) return 'argon';
  if (/gemini|orchestrator/i.test(raw)) return 'gemini';
  return '';
}

function hasUnmeasuredDrop(prev, cur) {
  if (cur.observedRequests !== prev.observedRequests || cur.observedTokens < prev.observedTokens) return false;
  const drop = prev.fraction - cur.fraction;
  return (drop > 0.005 && (cur.observedRequests === 0 || cur.zeroRequestDrop === true))
    || (drop >= 0.02 && cur.atMs - prev.atMs >= 60_000);
}

export function createQuotaTracker(directory) {
  const path = join(directory, 'quota-samples.json');
  const timelinePath = join(directory, 'account-timeline.json');
  let history = [];
  let timeline = [];
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    if (Array.isArray(parsed)) history = parsed.filter(s => s && typeof s.id === 'string' && Number.isFinite(s.resetTimeMs));
  } catch {}
  try {
    const parsed = JSON.parse(readFileSync(timelinePath, 'utf8'));
    if (Array.isArray(parsed)) {
      const sorted = parsed
        .map(entry => ({ email: normalizeEmail(entry?.email), sinceMs: Number(entry?.sinceMs) }))
        .filter(entry => entry.email && Number.isFinite(entry.sinceMs) && entry.sinceMs >= 0)
        .sort((a, b) => a.sinceMs - b.sinceMs);
      for (const entry of sorted) {
        if (!timeline.length || timeline[timeline.length - 1].email !== entry.email) timeline.push(entry);
      }
      timeline = timeline.slice(-MAX_TIMELINE_ENTRIES);
    }
  } catch {}

  const saveTimeline = () => {
    atomicWriteJson(timelinePath, timeline);
  };

  function collapseTimeline(entries) {
    const out = [];
    for (const entry of entries) {
      if (!entry?.email || !Number.isFinite(entry.sinceMs) || entry.sinceMs < 0) continue;
      if (!out.length || out[out.length - 1].email !== entry.email) {
        out.push({ email: entry.email, sinceMs: entry.sinceMs });
      }
    }
    return out.slice(-MAX_TIMELINE_ENTRIES);
  }

  function backfillHistoricalTimeline() {
    if (timeline.length > 0 && timeline[0].sinceMs === 0) return;
    const obs = [];
    let savedAccountCount = 0;
    for (const entry of history) {
      if (!entry || typeof entry.id !== 'string' || !entry.id.includes('::')) continue;
      const email = normalizeEmail(entry.id.slice(0, entry.id.indexOf('::')));
      const atMs = Number(entry.lastAt);
      if (email && Number.isFinite(atMs) && atMs > 0) obs.push({ email, atMs });
    }
    try {
      const parsed = JSON.parse(readFileSync(join(directory, 'accounts.json'), 'utf8'));
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.accounts)) {
        const real = parsed.accounts.filter(a => a && a.source !== 'preview' && !String(a.id || '').startsWith('preview-') && normalizeEmail(a.email));
        savedAccountCount = real.length;
        for (const acct of real) {
          const email = normalizeEmail(acct.email);
          for (const ts of [acct.lastUsedAtMs, acct.syncedAtMs]) {
            if (Number.isFinite(ts) && ts > 0) obs.push({ email, atMs: ts });
          }
        }
      }
    } catch {}
    if (!obs.length) return;
    const distinctEmails = new Set(obs.map(o => o.email));
    for (const entry of timeline) distinctEmails.add(entry.email);
    if (distinctEmails.size <= 1 && savedAccountCount <= 1) return;
    const cutoff = timeline.length ? timeline[0].sinceMs : Infinity;
    const earlier = obs.filter(o => o.atMs < cutoff).sort((a, b) => a.atMs - b.atMs);
    if (!earlier.length) return;
    const merged = collapseTimeline([
      ...earlier.map(o => ({ email: o.email, sinceMs: o.atMs })),
      ...timeline
    ]);
    if (merged.length && (merged.length !== timeline.length || merged[0].sinceMs !== timeline[0]?.sinceMs || merged[0].email !== timeline[0]?.email)) {
      timeline = merged;
      saveTimeline();
    }
  }
  backfillHistoricalTimeline();

  function recordAccount(email, now = Date.now(), { knownAccountCount = 0 } = {}) {
    const normalized = normalizeEmail(email);
    if (!normalized) return timeline.slice();
    const ts = Number.isFinite(now) ? now : Date.now();
    if (!timeline.length) {
      timeline.push({ email: normalized, sinceMs: knownAccountCount > 1 ? ts : 0 });
      saveTimeline();
      return timeline.slice();
    }
    const last = timeline[timeline.length - 1];
    if (last.email === normalized) return timeline.slice();
    const sinceMs = ts > last.sinceMs ? ts : last.sinceMs + 1;
    timeline.push({ email: normalized, sinceMs });
    if (timeline.length > MAX_TIMELINE_ENTRIES) timeline = timeline.slice(-MAX_TIMELINE_ENTRIES);
    saveTimeline();
    return timeline.slice();
  }

  function emailAt(timestampMs) {
    if (!Number.isFinite(timestampMs) || !timeline.length) return '';
    for (let i = timeline.length - 1; i >= 0; i--) {
      if (timestampMs >= timeline[i].sinceMs) return timeline[i].email;
    }
    return '';
  }

  function accounts() {
    const seen = new Set();
    const out = [];
    for (let i = timeline.length - 1; i >= 0; i--) {
      const email = timeline[i].email;
      if (email && !seen.has(email)) {
        seen.add(email);
        out.push(email);
      }
    }
    return out;
  }

  return {
    recordAccount,
    emailAt,
    accounts,
    timeline() {
      return timeline.map(entry => ({ ...entry }));
    },
    observe(groups, requests, rates, now = Date.now(), accountKey = '', options = {}) {
      if (!Array.isArray(groups) || groups.length > 10) throw Error('额度数据无效');
      const scope = normalizeEmail(accountKey);
      if (scope) recordAccount(scope, now, { knownAccountCount: Number(options?.knownAccountCount) || 0 });
      const distinctEmails = new Set(timeline.map(entry => entry.email));
      const hasExplicitEmails = Array.isArray(requests) && requests.some(req => Boolean(normalizeEmail(req?.accountEmail)));
      const resolveAccountEmail = typeof options?.resolveAccountEmail === 'function' ? options.resolveAccountEmail : null;
      const sharedQuotaPool = Boolean(options?.sharedQuotaPool);
      const isolateByAccount = !sharedQuotaPool && Boolean(scope && (resolveAccountEmail || distinctEmails.size > 1 || hasExplicitEmails || (timeline.length > 0 && timeline[0].sinceMs > 0)));
      const pricingMode = options?.pricingMode === 'standard' ? 'standard' : 'promo';
      const includeCli = options?.includeCli !== false;
      const hasArgonPool = groups.some(g =>
        Array.isArray(g?.buckets) && g.buckets.some(b => b && b.disabled !== true && quotaBucketPoolKey(g?.displayName || '', b?.bucketId || '') === 'argon')
      );
      const result = [];
      for (const group of groups) {
        for (const bucket of group.buckets || []) {
          const fraction = bucket.remainingFraction;
          if (typeof fraction !== 'number' || fraction < 0 || fraction > 1 || typeof bucket.bucketId !== 'string') continue;
          const id = bucket.bucketId, historyId = scope ? `${scope}::${id}` : id, resetTimeMs = bucket.resetTimeMs;
          const poolKey = quotaBucketPoolKey(group?.displayName || '', id);
          const isWeekly = bucket.window === 'weekly' || /weekly/i.test(id);
          const windowMs = isWeekly ? SEVEN_DAYS_MS : FIVE_HOURS_MS;
          let cycleStartMs = Number.isFinite(resetTimeMs) ? resetTimeMs - windowMs : now - windowMs;

          if (Number.isFinite(resetTimeMs) && fraction < 1) {
            // A small overlap with the nominal start can be old-cycle data, and nearby
            // reset times can be readings of the same cycle. Neither is evidence of an early reset.
            const previous = history
              .filter(s => s.id === historyId && s.active &&
                s.resetTimeMs > cycleStartMs + CYCLE_START_OVERLAP_MS &&
                s.resetTimeMs < resetTimeMs - RESET_TIME_JITTER_MS &&
                Number.isFinite(s.lastAt) && s.lastAt > cycleStartMs &&
                s.lastAt < s.resetTimeMs && s.lastAt <= now)
              .sort((a, b) => b.resetTimeMs - a.resetTimeMs)[0];
            if (previous) cycleStartMs = previous.lastAt;
          }

          const delta = 1 - fraction;
          let estimateUsd = null, estimateTokens = null, observedCost = 0, observedTokens = 0, count = 0;
          let unpricedRequests = 0;
          const cycleEntries = [];
          if (delta > 0 && poolKey) {
            for (const request of requests) {
              if (requestQuotaPoolKey(request.model, hasArgonPool) !== poolKey) continue;
              const billedAt = Number.isFinite(request.timestampMs)
                ? request.timestampMs + (Number.isFinite(request.durationMs) && request.durationMs > 0 ? request.durationMs : 0)
                : null;
              if (billedAt == null || billedAt <= cycleStartMs || billedAt > now) continue;
              if (!sharedQuotaPool && scope && request.isSshPeer && !normalizeEmail(request.accountEmail)) continue;
              if (isolateByAccount) {
                const reqEmail = normalizeEmail(request.accountEmail)
                  || (resolveAccountEmail ? normalizeEmail(resolveAccountEmail(request)) : emailAt(billedAt));
                if (reqEmail !== scope) continue;
              }
              const estimatedCost = estimateCost(request, rates, { pricingMode });
              const cost = Number.isFinite(estimatedCost) ? estimatedCost : null;
              const tokens = (request.inputTokens || 0) + (request.cacheReadTokens || 0) + (request.outputTokens || 0);
              cycleEntries.push({ billedAt, cost, tokens });
              observedCost += cost ?? 0;
              observedTokens += tokens;
              count++;
              if (cost == null) unpricedRequests++;
            }
          }
          const measureUntil = limitMs => {
            let cpCost = 0, cpTokens = 0, cpCount = 0, cpUnpriced = 0;
            for (const entry of cycleEntries) {
              if (entry.billedAt <= limitMs) {
                cpCost += entry.cost ?? 0;
                cpTokens += entry.tokens;
                cpCount++;
                if (entry.cost == null) cpUnpriced++;
              }
            }
            return { observedCost: cpCost, observedTokens: cpTokens, observedRequests: cpCount, unpricedRequests: cpUnpriced };
          };

          const currentCp = {
            atMs: now,
            fraction,
            observedCost,
            observedTokens,
            observedRequests: count,
            unpricedRequests,
            pricingMode,
            ...(sharedQuotaPool ? { sharedQuotaPool: true } : {})
          };

          let checkpoints = [];
          let pendingCheckpoint = null;
          let remoteGapLocked = false;
          let currentIdx = -1;
          if (Number.isFinite(resetTimeMs) && fraction < 1) {
            currentIdx = history.findIndex(s => s.id === historyId && s.resetTimeMs === resetTimeMs);
            const previous = currentIdx >= 0 ? history[currentIdx] : null;
            // A change in usage sources invalidates the sampled counts and gap flags.
            const existing = (previous?.includeCli !== false) === includeCli ? previous : null;
            const storedCheckpoints = Array.isArray(existing?.checkpoints) ? existing.checkpoints : [];
            const compatibleCheckpoint = cp => cp && Number.isFinite(cp.atMs) && Number.isFinite(cp.fraction) && Number.isFinite(cp.observedCost) && Number.isFinite(cp.observedTokens) && Number.isFinite(cp.observedRequests) && (cp.pricingMode || 'promo') === pricingMode && (!cp.sharedQuotaPool || sharedQuotaPool);
            const rawPrev = storedCheckpoints.filter(compatibleCheckpoint);
            // A pricing-mode change can also discard the checkpoints that recorded a gap.
            remoteGapLocked = Boolean(existing?.remoteGapLocked ||
              (existing?.hasRemoteGap && (rawPrev.length === 0 || rawPrev.length < storedCheckpoints.length)));
            const recoverCheckpoint = cp => {
              const recomputed = measureUntil(cp.atMs);
              const recovered = recomputed.observedTokens >= cp.observedTokens && (
                recomputed.observedRequests > cp.observedRequests ||
                (recomputed.observedRequests === cp.observedRequests && (
                  Math.abs(recomputed.observedCost - cp.observedCost) > 1e-9 ||
                  recomputed.unpricedRequests !== (cp.unpricedRequests ?? 0)
                ))
              );
              return recovered
                ? { ...cp, ...recomputed, ...(sharedQuotaPool ? { sharedQuotaPool: true } : {}) }
                : cp;
            };
            checkpoints = rawPrev.map(recoverCheckpoint);
            const lastCp = checkpoints[checkpoints.length - 1];
            // Keep the most recent skipped reading outside the history buffer. It can
            // become a boundary if the next reading reveals an actual remote drop.
            const storedPending = existing?.pendingCheckpoint;
            const pending = lastCp && compatibleCheckpoint(storedPending) && storedPending.atMs > lastCp.atMs && storedPending.atMs < now
              ? recoverCheckpoint(storedPending)
              : null;
            const pendingGap = pending && hasUnmeasuredDrop(pending, currentCp);
            if (!lastCp) {
              checkpoints.push(currentCp);
            } else if (pendingGap || hasUnmeasuredDrop(lastCp, currentCp)) {
              // Keep both boundaries so late requests can be attributed to this drop.
              // Preserve the smaller zero-request threshold if only the prefix is backfilled.
              if (pendingGap) checkpoints.push(pending);
              checkpoints.push(count === 0 ? { ...currentCp, zeroRequestDrop: true } : currentCp);
            } else if (
              count > 0 && count >= lastCp.observedRequests && observedTokens >= lastCp.observedTokens &&
              (lastCp.fraction - fraction >= 0.005 ||
                (fraction < lastCp.fraction && count > lastCp.observedRequests))
            ) {
              checkpoints.push(currentCp);
            } else if (count > 0 && count >= lastCp.observedRequests && observedTokens >= lastCp.observedTokens) {
              // Repeated identical readings retain the original timestamp for the gap threshold.
              pendingCheckpoint = pending && pending.fraction === fraction &&
                pending.observedRequests === count && pending.observedTokens === observedTokens
                ? pending
                : currentCp;
            }
          }

          const evictedCount = Math.max(0, checkpoints.length - MAX_CHECKPOINTS);
          const activeCheckpoints = checkpoints.slice(evictedCount);
          let effectiveObservedRequests = count;
          let effectiveObservedCost = observedCost;
          let effectiveDelta = delta;
          let hasRemoteGap = remoteGapLocked;
          if (delta > 0) {
            // Check the backfilled history before trimming, so only lost gap evidence locks the cycle.
            const points = checkpoints.slice();
            const lastPoint = points[points.length - 1];
            if (!lastPoint || lastPoint.atMs < now || lastPoint.fraction !== fraction || lastPoint.observedRequests !== count || lastPoint.observedTokens !== observedTokens) {
              points.push(currentCp);
            }
            if (points[0].fraction < 0.995 && points[0].observedRequests === 0) {
              hasRemoteGap = true;
              if (evictedCount > 0) remoteGapLocked = true;
            }
            let historyRegressed = false;
            for (let i = 1; i < points.length; i++) {
              const prev = points[i - 1], cur = points[i];
              if (i > evictedCount && (cur.observedRequests < prev.observedRequests || cur.observedTokens < prev.observedTokens)) {
                historyRegressed = true;
              }
              if (hasUnmeasuredDrop(prev, cur)) {
                hasRemoteGap = true;
                if (i <= evictedCount) remoteGapLocked = true;
              }
            }
            points.splice(0, evictedCount);

            let segDelta = 0, segCost = 0, segTokens = 0, segReqs = 0;
            let segCostComplete = true;
            // Preserve the measured prefix when a later scan loses local history (without a known remote gap).
            if (historyRegressed && !hasRemoteGap && points[0].observedRequests > 0) {
              segDelta = 1 - points[0].fraction;
              segCost = points[0].observedCost;
              segTokens = points[0].observedTokens;
              segReqs = points[0].observedRequests;
              segCostComplete = (points[0].unpricedRequests ?? 0) === 0;
            }
            let runStart = points[0];
            for (let i = 1; i <= points.length; i++) {
              const runEnd = points[i - 1], next = points[i];
              // Split on history regression and every zero-request drop, including known remote gaps.
              if (next && next.observedRequests >= runEnd.observedRequests && next.observedTokens >= runEnd.observedTokens &&
                (next.observedRequests > runEnd.observedRequests || next.fraction >= runEnd.fraction)) continue;

              // Net the whole run so intermediate bounces cancel and local spend stays included.
              const dFrac = runStart.fraction - runEnd.fraction;
              const dCost = runEnd.observedCost - runStart.observedCost;
              const dTok = runEnd.observedTokens - runStart.observedTokens;
              const dReqs = runEnd.observedRequests - runStart.observedRequests;
              if (dFrac > 0 && dReqs > 0 && dTok > 0) {
                segDelta += dFrac;
                segCost += dCost;
                segTokens += dTok;
                segReqs += dReqs;
                // A change in pricing coverage makes the cost delta unsafe to extrapolate.
                const dUnpriced = (runEnd.unpricedRequests ?? 0) - (runStart.unpricedRequests ?? 0);
                if (dUnpriced !== 0 || dCost < 0) segCostComplete = false;
              }
              runStart = next;
            }
            const hasValidIncremental = segDelta >= 0.01 && segReqs >= 3 && segTokens > 0;
            if (hasValidIncremental) {
              effectiveObservedRequests = segReqs;
              effectiveObservedCost = segCost;
              effectiveDelta = segDelta;
              if (segCostComplete && segCost > 0) estimateUsd = segCost / segDelta;
              estimateTokens = segTokens / segDelta;
            } else if (hasRemoteGap || historyRegressed) {
              effectiveObservedRequests = segReqs;
              effectiveObservedCost = segCost;
              effectiveDelta = segDelta;
            } else if (delta >= 0.01 && count >= 3 && observedTokens > 0) {
              if (unpricedRequests === 0 && observedCost > 0) estimateUsd = observedCost / delta;
              estimateTokens = observedTokens / delta;
            }
          }

          if (Number.isFinite(resetTimeMs) && fraction < 1) {
            const record = {
              id: historyId,
              resetTimeMs,
              active: true,
              lastAt: now,
              checkpoints: activeCheckpoints,
              ...(!includeCli ? { includeCli: false } : {}),
              ...(pendingCheckpoint ? { pendingCheckpoint } : {}),
              ...(hasRemoteGap ? { hasRemoteGap: true } : {}),
              ...(remoteGapLocked ? { remoteGapLocked: true } : {})
            };
            if (currentIdx >= 0) history[currentIdx] = record;
            else history.push(record);
          }

          const confidence = estimateUsd == null ? 'unknown' : (effectiveDelta >= 0.05 && effectiveObservedRequests >= 8 ? 'medium' : 'low');
          result.push({
            bucketId: id,
            cycleStartMs,
            resetTimeMs: Number.isFinite(resetTimeMs) ? resetTimeMs : null,
            estimateUsd,
            estimateTokens,
            remainingTokens: estimateTokens == null ? null : estimateTokens * fraction,
            remainingUsd: estimateUsd == null ? null : estimateUsd * fraction,
            confidence,
            observedRequests: effectiveObservedRequests,
            observedCostUsd: effectiveObservedCost
          });
        }
      }
      history = history.filter(s => s.resetTimeMs > now - SEVEN_DAYS_MS).slice(-96);
      atomicWriteJson(path, history);
      return { estimates: result };
    },
    samples(accountKey = '', now = Date.now()) {
      const scope = normalizeEmail(accountKey);
      const active = history.filter(s => s && s.active && Number.isFinite(s.resetTimeMs) && s.resetTimeMs > now - SEVEN_DAYS_MS);
      const hasScopedEntries = active.some(s => s.id.includes('::'));
      const scoped = scope ? active.filter(s => s.id.startsWith(`${scope}::`)) : [];
      const chosen = scoped.length ? scoped : (!scope || !hasScopedEntries ? active.filter(s => !s.id.includes('::')) : []);
      const latestByBucket = new Map();
      for (const entry of chosen) {
        const bucketId = entry.id.includes('::') ? entry.id.slice(entry.id.indexOf('::') + 2) : entry.id;
        if (!bucketId) continue;
        const prev = latestByBucket.get(bucketId);
        const curLastAt = Number.isFinite(entry.lastAt) ? entry.lastAt : 0;
        const prevLastAt = Number.isFinite(prev?.lastAt) ? prev.lastAt : 0;
        if (!prev || curLastAt > prevLastAt || (curLastAt === prevLastAt && entry.resetTimeMs > prev.resetTimeMs)) {
          latestByBucket.set(bucketId, {
            bucketId,
            resetTimeMs: entry.resetTimeMs,
            lastAt: Number.isFinite(entry.lastAt) ? entry.lastAt : null
          });
        }
      }
      return [...latestByBucket.values()];
    }
  };
}
