import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { atomicWriteJson } from './atomic-fs.mjs';
import { estimateCost } from './pricing.mjs';

const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_TIMELINE_ENTRIES = 256;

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
      const isolateByAccount = Boolean(scope && (resolveAccountEmail || distinctEmails.size > 1 || hasExplicitEmails || (timeline.length > 0 && timeline[0].sinceMs > 0)));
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
            const previous = history
              .filter(s => s.id === historyId && s.active && s.resetTimeMs !== resetTimeMs && s.resetTimeMs > cycleStartMs && s.resetTimeMs < resetTimeMs)
              .sort((a, b) => b.resetTimeMs - a.resetTimeMs)[0];
            if (previous) {
              const boundary = Number.isFinite(previous.lastAt) ? Math.min(previous.resetTimeMs, previous.lastAt) : previous.resetTimeMs;
              if (boundary > cycleStartMs) cycleStartMs = boundary;
            }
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
              if (scope && request.isSshPeer && !normalizeEmail(request.accountEmail)) continue;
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
            pricingMode
          };

          let activeCheckpoints = [];
          let persistedRemoteGap = false;
          let remoteGapLocked = false;
          let currentIdx = -1;
          if (Number.isFinite(resetTimeMs) && fraction < 1) {
            currentIdx = history.findIndex(s => s.id === historyId && s.resetTimeMs === resetTimeMs);
            const previous = history[currentIdx];
            // A change in usage sources invalidates the sampled counts and gap flags.
            const existing = (previous?.includeCli !== false) === includeCli ? previous : null;
            remoteGapLocked = Boolean(existing?.remoteGapLocked);
            const rawPrev = Array.isArray(existing?.checkpoints)
              ? existing.checkpoints.filter(cp => cp && Number.isFinite(cp.atMs) && Number.isFinite(cp.fraction) && Number.isFinite(cp.observedCost) && Number.isFinite(cp.observedTokens) && Number.isFinite(cp.observedRequests) && (cp.pricingMode || 'promo') === pricingMode)
              : [];
            const prevCheckpoints = rawPrev.map(cp => {
              const recomputed = measureUntil(cp.atMs);
              const recovered = recomputed.observedTokens >= cp.observedTokens && (
                recomputed.observedRequests > cp.observedRequests ||
                (recomputed.observedRequests === cp.observedRequests && (
                  Math.abs(recomputed.observedCost - cp.observedCost) > 1e-9 ||
                  recomputed.unpricedRequests !== (cp.unpricedRequests ?? 0)
                ))
              );
              return recovered
                ? { ...cp, ...recomputed }
                : cp;
            });
            const anchorRecoveredFromZero = !remoteGapLocked
              && rawPrev.length > 0
              && rawPrev[0].observedRequests === 0
              && prevCheckpoints[0].observedRequests > 0;
            persistedRemoteGap = remoteGapLocked || (Boolean(existing?.hasRemoteGap) && !anchorRecoveredFromZero);
            const nextCheckpoints = prevCheckpoints.slice();
            const lastCp = nextCheckpoints[nextCheckpoints.length - 1];
            if (!lastCp) {
              nextCheckpoints.push(currentCp);
            } else if (
              count === 0 && lastCp.observedRequests === 0 && fraction < lastCp.fraction - 0.005
            ) {
              nextCheckpoints[nextCheckpoints.length - 1] = currentCp;
              persistedRemoteGap = true;
              remoteGapLocked = true;
            } else if (
              count > 0 && count >= lastCp.observedRequests && observedTokens >= lastCp.observedTokens &&
              (Math.abs(lastCp.fraction - fraction) >= 0.005 ||
                (fraction < lastCp.fraction && count > lastCp.observedRequests))
            ) {
              nextCheckpoints.push(currentCp);
            }
            if (nextCheckpoints.length && nextCheckpoints[0].fraction < 0.995 && nextCheckpoints[0].observedRequests === 0) {
              persistedRemoteGap = true;
            }
            if (nextCheckpoints.length > 16 && persistedRemoteGap) {
              remoteGapLocked = true;
            }
            activeCheckpoints = nextCheckpoints.slice(-16);
          }

          let effectiveObservedRequests = count;
          let effectiveObservedCost = observedCost;
          let effectiveDelta = delta;
          let hasRemoteGap = persistedRemoteGap;
          if (delta > 0) {
            const points = activeCheckpoints.slice();
            const lastPoint = points[points.length - 1];
            if (!lastPoint || lastPoint.atMs < now || lastPoint.fraction !== fraction || lastPoint.observedRequests !== count || lastPoint.observedTokens !== observedTokens) {
              points.push(currentCp);
            }
            if (!hasRemoteGap && points.length && points[0].fraction < 0.995 && points[0].observedRequests === 0) {
              hasRemoteGap = true;
            }
            let historyRegressed = false;
            for (let i = 1; i < points.length; i++) {
              const dFrac = points[i - 1].fraction - points[i].fraction;
              const dReqs = points[i].observedRequests - points[i - 1].observedRequests;
              const dtMs = points[i].atMs - points[i - 1].atMs;
              if (dReqs < 0 || points[i].observedTokens < points[i - 1].observedTokens) {
                historyRegressed = true;
                break;
              }
              if (dFrac >= 0.02 && dReqs === 0 && dtMs >= 60_000) {
                hasRemoteGap = true;
                remoteGapLocked = true;
              }
            }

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
            for (let i = 1; i < points.length; i++) {
              const prev = points[i - 1], cur = points[i];
              const dFrac = prev.fraction - cur.fraction;
              const dCost = cur.observedCost - prev.observedCost;
              const dTok = cur.observedTokens - prev.observedTokens;
              const dReqs = cur.observedRequests - prev.observedRequests;
              if (dFrac > 0 && dReqs > 0 && dTok > 0) {
                segDelta += dFrac;
                segCost += Math.max(0, dCost);
                segTokens += dTok;
                segReqs += dReqs;
                // A change in pricing coverage makes the cost delta unsafe to extrapolate.
                const dUnpriced = (cur.unpricedRequests ?? 0) - (prev.unpricedRequests ?? 0);
                if (dUnpriced !== 0 || dCost < 0) segCostComplete = false;
              }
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
