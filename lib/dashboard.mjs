export function modelIdentity(label='') {
  const raw=String(label||'').trim();
  const effort=raw.match(/\((low|medium|high|xhigh|extra\s+high|max|minimal|thinking)\)|[-_\s](low|medium|high|xhigh|extra\s+high|max|minimal)$/i);
  const depth=(effort?.[1]||effort?.[2]||'').toLowerCase().replace(/^extra\s+high$/,'xhigh');
  const orch=raw.match(/^orchestrator(?:\s*\(([^)]+)\)|\s+(.+))?$/i);
  if(orch){
    const tail=(orch[1]||orch[2]||'').replace(/\([^)]*\)/g,'').replace(/\s+(low|medium|high|xhigh|extra\s+high|max|minimal|thinking)$/i,'').trim().toLowerCase();
    if(/claude/i.test(tail)){
      const norm=tail.replace(/\s+/g,'-').replace(/(claude-(?:opus|sonnet|haiku)-\d+)\.(\d+)/,'$1-$2');
      return {id:`orchestrator-${norm}`,effort:depth};
    }
    const g4=tail.match(/(?:gemini[\s-]*4[\s-]*)?(neon|carbon|argon|hydrogen)$/);
    const variant=g4?g4[1]:tail.replace(/\s+/g,'-');
    const id=!variant||variant==='carbon'?'gemini-pro-orchestrator':`gemini-pro-orchestrator-${variant}`;
    return {id,effort:depth};
  }
  let id=raw.toLowerCase().replace(/\([^)]*\)/g,'').trim().replace(/\s+/g,'-').replace(/-(low|medium|high|xhigh|extra-high|max|minimal)$/,'');
  id=id.replace(/(claude-(?:opus|sonnet|haiku)-\d+)\.(\d+)/,'$1-$2');
  return {id,effort:depth};
}
const DAY_DURATION_MS = 86400000;
const WEEKLY_QUOTA_DURATION_MS = 7 * DAY_DURATION_MS;
const MS_PER_SECOND = 1000;
const NS_PER_MILLISECOND = 1000000;

export function timestampToMs(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (!value || typeof value !== 'object') return null;
  if (value.seconds === undefined || value.seconds === null) return null;
  const seconds = Number(value.seconds);
  if (!Number.isFinite(seconds)) return null;
  const nanos = Number(value.nanos);
  return seconds * MS_PER_SECOND + (Number.isFinite(nanos) ? Math.floor(nanos / NS_PER_MILLISECOND) : 0);
}

function quotaPoolIdentity(groupName = '', bucketId = '') {
  const combined = `${groupName} ${bucketId}`;
  if (/argon/i.test(combined)) return { key: 'argon', label: 'Argon' };
  if (/claude|gpt|\b3p\b/i.test(combined)) return { key: 'claude', label: 'Claude / GPT' };
  if (/gemini/i.test(combined)) return { key: 'gemini', label: 'Gemini' };
  const clean = String(groupName || bucketId || 'quota').trim();
  const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'quota';
  return { key: slug, label: clean };
}

function requestQuotaPoolKey(modelLabel = '', hasArgonPool = false) {
  const raw = String(modelLabel || '');
  if (/claude|gpt/i.test(raw)) return 'claude';
  if (hasArgonPool && /argon/i.test(raw)) return 'argon';
  if (/gemini|orchestrator/i.test(raw)) return 'gemini';
  return '';
}

export function resolveWeeklyQuotaWindow(options = {}) {
  const now = Number.isFinite(options?.now) ? options.now : Date.now();
  const rollingStart = now - WEEKLY_QUOTA_DURATION_MS;
  const windowEmail = typeof options?.email === 'string' ? options.email.trim().toLowerCase() : '';
  const filterEmail = options?.filterByEmail === false ? '' : windowEmail;
  const list = Array.isArray(options?.accounts?.accounts) ? options.accounts.accounts : [];
  const activeAccountRecord = options?.accounts?.activeId
    ? list.find(a => a?.id === options.accounts.activeId) || null
    : null;
  const activeEmail = typeof options?.activeEmail === 'string' && options.activeEmail.trim()
    ? options.activeEmail.trim().toLowerCase()
    : String(activeAccountRecord?.email || '').trim().toLowerCase();
  const targetingInactiveEmail = Boolean(windowEmail && activeEmail && windowEmail !== activeEmail);
  let effectiveFetchedAtMs = !targetingInactiveEmail && Number.isFinite(options?.fetchedAtMs) ? options.fetchedAtMs : null;
  let source = 'fallback';
  let rawGroups = null;

  if (targetingInactiveEmail) {
    const matched = list.find(a => String(a?.email || '').trim().toLowerCase() === windowEmail) || null;
    if (Array.isArray(matched?.groups) && matched.groups.length > 0) {
      rawGroups = matched.groups;
      source = 'cached-account';
      if (Number.isFinite(matched.syncedAtMs)) effectiveFetchedAtMs = matched.syncedAtMs;
    }
  } else if (Array.isArray(options?.account?.groups) && options.account.groups.length > 0) {
    rawGroups = options.account.groups;
    source = 'live';
  } else if (list.length > 0) {
    const matched = (windowEmail && list.find(a => String(a?.email || '').trim().toLowerCase() === windowEmail))
      || activeAccountRecord
      || null;
    if (Array.isArray(matched?.groups) && matched.groups.length > 0) {
      rawGroups = matched.groups;
      source = 'cached-account';
      if (effectiveFetchedAtMs == null && Number.isFinite(matched.syncedAtMs)) effectiveFetchedAtMs = matched.syncedAtMs;
    }
  }

  if (!rawGroups && !targetingInactiveEmail && Array.isArray(options?.quotaSamples) && options.quotaSamples.length > 0) {
    const weeklySamples = options.quotaSamples.filter(
      s => s && typeof s.bucketId === 'string' && /weekly/i.test(s.bucketId) && Number.isFinite(s.resetTimeMs) && s.resetTimeMs > now
    );
    if (weeklySamples.length > 0) {
      rawGroups = weeklySamples.map(s => ({
        displayName: '',
        buckets: [{ bucketId: s.bucketId, window: 'weekly', remainingFraction: null, resetTimeMs: s.resetTimeMs }]
      }));
      source = 'samples';
    }
  }

  const estimateByBucket = new Map();
  if (!targetingInactiveEmail && Array.isArray(options?.estimates)) {
    for (const est of options.estimates) {
      if (est && typeof est.bucketId === 'string') estimateByBucket.set(est.bucketId, est);
    }
  }

  const pools = [];
  const poolMap = new Map();
  for (const group of rawGroups || []) {
    for (const bucket of Array.isArray(group?.buckets) ? group.buckets : []) {
      if (!bucket || bucket.disabled === true) continue;
      const bucketId = String(bucket?.bucketId || '');
      const isWeekly = bucket?.window === 'weekly' || /weekly/i.test(bucketId);
      if (!isWeekly) continue;
      const { key, label } = quotaPoolIdentity(group?.displayName || '', bucketId);
      const rawFraction = bucket?.remaining?.case === 'remainingFraction'
        ? bucket.remaining.value
        : bucket?.remainingFraction;
      const remainingFraction = typeof rawFraction === 'number' && Number.isFinite(rawFraction)
        ? Math.max(0, Math.min(1, rawFraction))
        : null;
      const rawResetMs = timestampToMs(bucket?.resetTime ?? bucket?.resetTimeMs);
      const resetTimeMs = (remainingFraction != null && remainingFraction >= 1 && bucket?.description === '') ? null : rawResetMs;
      let state = 'unknown';
      let startMs = rollingStart;
      if (Number.isFinite(resetTimeMs)) {
        if (resetTimeMs > now) {
          state = 'active';
          startMs = resetTimeMs - WEEKLY_QUOTA_DURATION_MS;
          const est = bucketId ? estimateByBucket.get(bucketId) : null;
          if (
            est &&
            Number.isFinite(est.cycleStartMs) &&
            (est.resetTimeMs == null || est.resetTimeMs === resetTimeMs) &&
            est.cycleStartMs > startMs &&
            est.cycleStartMs <= now
          ) {
            startMs = est.cycleStartMs;
          }
        } else {
          state = 'expired';
          startMs = Math.max(resetTimeMs, rollingStart);
        }
      } else if (remainingFraction != null && remainingFraction >= 1) {
        state = 'unstarted';
        startMs = Number.isFinite(effectiveFetchedAtMs) && effectiveFetchedAtMs <= now ? effectiveFetchedAtMs : now;
      }
      const pool = { key, label, bucketId, remainingFraction, resetTimeMs, startMs, state };
      if (!poolMap.has(key) || (state === 'active' && poolMap.get(key).state !== 'active')) {
        if (poolMap.has(key)) {
          const idx = pools.findIndex(p => p.key === key);
          if (idx >= 0) pools[idx] = pool;
        } else {
          pools.push(pool);
        }
        poolMap.set(key, pool);
      }
    }
  }

  const activePools = pools.filter(p => p.state === 'active');
  const expiredPools = pools.filter(p => p.state === 'expired');
  let status = 'fallback';
  let start = rollingStart;
  let resetTimeMs = null;

  if (activePools.length > 0) {
    status = 'active';
    start = Math.min(...activePools.concat(expiredPools).map(p => p.startMs));
    resetTimeMs = Math.min(...activePools.map(p => p.resetTimeMs));
  } else if (expiredPools.some(p => p.resetTimeMs > rollingStart)) {
    status = 'expired';
    start = Math.min(...expiredPools.map(p => p.startMs));
  } else if (pools.length > 0 && pools.every(p => p.state === 'unstarted')) {
    status = 'unstarted';
    start = Math.min(...pools.map(p => p.startMs));
  }

  const hasArgonPool = poolMap.has('argon');
  function match(request) {
    if (!request || !Number.isFinite(request.timestampMs) || request.timestampMs > now) return false;
    const reqEmail = typeof request.accountEmail === 'string' ? request.accountEmail.trim().toLowerCase() : '';
    if (filterEmail && reqEmail && reqEmail !== filterEmail) return false;
    const billedAt = request.timestampMs + (Number.isFinite(request.durationMs) && request.durationMs > 0 ? request.durationMs : 0);
    if (billedAt < start || billedAt > now) return false;
    const poolKey = requestQuotaPoolKey(request.model, hasArgonPool);
    const pool = poolKey ? poolMap.get(poolKey) : null;
    if (pool) {
      if (pool.state === 'active' || pool.state === 'expired') return billedAt >= pool.startMs;
      if (pool.state === 'unstarted') return Number.isFinite(effectiveFetchedAtMs) && effectiveFetchedAtMs <= now ? billedAt >= effectiveFetchedAtMs : false;
    }
    if (status === 'unstarted') return Number.isFinite(effectiveFetchedAtMs) && effectiveFetchedAtMs <= now ? billedAt >= effectiveFetchedAtMs : false;
    return true;
  }

  return { start, end: now, resetTimeMs, status, source, pools, activePools, match };
}

export function dateRange(preset,now=Date.now(),custom={}) {
  if(preset==='weeklyQuota')return resolveWeeklyQuotaWindow({...custom,now});
  const end=new Date(now),start=new Date(now);start.setHours(0,0,0,0);
  if(preset==='today')return{start:+start,end:now};
  if(preset==='24h')return{start:now-DAY_DURATION_MS,end:now};
  if(preset==='yesterday'){const until=+start;start.setDate(start.getDate()-1);return{start:+start,end:until};}
  if(preset==='week')start.setDate(start.getDate()-(start.getDay()+6)%7);
  else if(preset==='month')start.setDate(1);
  else if(preset==='30d')start.setDate(start.getDate()-29);
  else if(preset==='custom'){const a=Date.parse(custom.start+'T00:00:00'),b=new Date(custom.end+'T00:00:00');b.setDate(b.getDate()+1);if(!Number.isFinite(a)||!Number.isFinite(+b))return{start:now-DAY_DURATION_MS,end:now};if(a<+b)return{start:a,end:+b};const until=new Date(a);until.setDate(until.getDate()+1);return{start:+new Date(custom.end+'T00:00:00'),end:+until};}
  else if(preset==='all')return{start:Number.isFinite(custom.oldestTimestamp)?custom.oldestTimestamp:0,end:now};
  return{start:+start,end:+end};
}
export function isBufferedTailFlush(outputTokens, streamingMs, durationMs) {
  return Boolean(
    durationMs > 0 &&
    streamingMs != null &&
    streamingMs < 1500 &&
    (streamingMs / durationMs) < 0.06 &&
    outputTokens >= 500
  );
}

export function resolveRequestSpeed({ outputTokens, ttftMs, streamingMs, durationMs } = {}) {
  const outTok = Number.isFinite(outputTokens) ? outputTokens : 0;
  const resolvedDurationMs = durationMs != null
    ? durationMs
    : (ttftMs != null && streamingMs != null ? ttftMs + streamingMs : null);
  const bufferedTail = isBufferedTailFlush(outTok, streamingMs, resolvedDurationMs);
  const isStreamed = Boolean(
    streamingMs != null &&
    streamingMs >= 500 &&
    outTok >= 20 &&
    !bufferedTail
  );
  const tpsDurationMs = isStreamed ? streamingMs : resolvedDurationMs;
  const tps = outTok > 0 && tpsDurationMs != null && tpsDurationMs > 0 ? Number((outTok * 1000 / tpsDurationMs).toFixed(1)) : null;
  const wholeTps = outTok > 0 && resolvedDurationMs != null && resolvedDurationMs > 0 ? Number((outTok * 1000 / resolvedDurationMs).toFixed(1)) : null;
  const tpsMode = tps == null ? null : (isStreamed ? 'stream' : 'whole');
  return { durationMs: resolvedDurationMs, tpsDurationMs, tps, wholeTps, tpsMode, isStreamed };
}

function isAuxiliaryRequest(r) {
  return Boolean(r && (r.kind === 'compaction' || r.role === 'compaction' || r.kind === 'checkpoint' || r.role === 'checkpoint'));
}

export function robustPeakTps(rows, { minStreamMs = 3000, minOutputTokens = 100, iqrFactor = 1.5, minSamplesForFence = 5 } = {}) {
  if (!Array.isArray(rows) || !rows.length) return null;
  const valid = [];
  for (const r of rows) {
    if (!r || isAuxiliaryRequest(r)) continue;
    const outTok = Number(r.outputTokens);
    if (!(outTok > 0)) continue;
    const fullDur = Number.isFinite(r.durationMs) && r.durationMs > 0
      ? r.durationMs
      : (r.ttftMs != null && r.streamingMs != null && (r.ttftMs + r.streamingMs) > 0 ? r.ttftMs + r.streamingMs : null);
    const bufferedTail = (r.tpsMode === 'stream' || (r.tpsMode == null && r.tpsDurationMs != null && r.streamingMs != null && r.tpsDurationMs === r.streamingMs))
      && isBufferedTailFlush(outTok, r.streamingMs, fullDur);
    const tpsMode = bufferedTail ? 'whole' : r.tpsMode;
    const speedDur = bufferedTail ? fullDur : (r.tpsDurationMs > 0 ? r.tpsDurationMs : fullDur);
    if (!(speedDur > 0)) continue;
    const wholeTps = Number.isFinite(r.wholeTps) && r.wholeTps > 0
      ? r.wholeTps
      : (fullDur > 0 ? Number((outTok * 1000 / fullDur).toFixed(1)) : null);
    const tps = bufferedTail
      ? wholeTps
      : (Number.isFinite(r.tps) ? r.tps : outTok * 1000 / speedDur);
    if (!(tps > 0) || !Number.isFinite(tps)) continue;
    valid.push({ outputTokens: outTok, streamingMs: r.streamingMs, tpsMode, tps, wholeTps });
  }
  if (!valid.length) return null;
  const sustained = valid.filter(r =>
    r.streamingMs != null &&
    r.streamingMs >= minStreamMs &&
    r.outputTokens >= minOutputTokens &&
    r.tpsMode !== 'whole'
  );
  const pool = sustained.length ? sustained : valid;
  const maxOf = list => {
    let peak = -Infinity;
    for (const item of list) if (item.tps > peak) peak = item.tps;
    return Number.isFinite(peak) ? peak : null;
  };
  if (pool.length < minSamplesForFence) return maxOf(pool);
  const sorted = pool.map(r => r.tps).sort((a, b) => a - b);
  const quantile = p => {
    const pos = (sorted.length - 1) * p;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  };
  const q1 = quantile(0.25);
  const q3 = quantile(0.75);
  const fence = Math.max(q3 + iqrFactor * (q3 - q1), q3 * 1.25);
  const accepted = pool.filter(r => r.tps <= fence || (r.wholeTps != null && r.wholeTps >= r.tps * 0.5));
  return accepted.length ? maxOf(accepted) : sorted.at(-1);
}

export function normalizeUsageSource(source) {
  return source === 'cli' ? 'cli' : 'app';
}

export function summarizeTtftValues(genuineValues = [], fallbackValues = [], lastValue) {
  const pool = genuineValues.length ? genuineValues : fallbackValues;
  const sorted = pool.slice().sort((a, b) => a - b);
  const percentile = p => {
    if (!sorted.length) return null;
    const pos = (sorted.length - 1) * p;
    const lo = Math.floor(pos), hi = Math.ceil(pos);
    return Math.round(sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo));
  };
  return {
    avgTtftMs: pool.length ? Math.round(pool.reduce((sum, v) => sum + v, 0) / pool.length) : null,
    p50TtftMs: percentile(0.5),
    p90TtftMs: percentile(0.9),
    lastTtftMs: pool.length ? Math.round(lastValue ?? pool.at(-1)) : null,
    bufferedTtftCount: fallbackValues.length
  };
}

function addTtftSample(bucket, request, buffered) {
  const type = buffered ? 'buffered' : 'genuine';
  bucket[type].push(request.ttftMs);
  if (!bucket.latest[type] || request.timestampMs >= bucket.latest[type].timestampMs) {
    bucket.latest[type] = request;
  }
}

function summarizeTtftBucket(bucket) {
  return summarizeTtftValues(bucket?.genuine, bucket?.buffered,
    (bucket?.latest.genuine || bucket?.latest.buffered)?.ttftMs);
}

function requestDuration(r) {
  return r.durationMs > 0 ? r.durationMs : (r.ttftMs != null && r.streamingMs != null ? r.ttftMs + r.streamingMs : null);
}

function summarizeAverageSpeed(rows = []) {
  const stream = { output: 0, duration: 0 };
  const whole = { output: 0, duration: 0 };
  for (const r of rows) {
    if (!(r.outputTokens > 0)) continue;
    const fullDuration = requestDuration(r);
    const streamMode = r.tpsMode === 'stream' || (r.tpsMode == null && r.streamingMs > 0 && r.tpsDurationMs === r.streamingMs);
    const bufferedTail = streamMode && isBufferedTailFlush(r.outputTokens, r.streamingMs, fullDuration);
    const isStream = streamMode && !bufferedTail;
    const duration = bufferedTail ? fullDuration : (r.tpsDurationMs > 0 ? r.tpsDurationMs : (isStream && r.streamingMs > 0 ? r.streamingMs : fullDuration));
    if (!(duration > 0)) continue;
    const bucket = isStream ? stream : whole;
    bucket.output += r.outputTokens;
    bucket.duration += duration;
  }
  const { output, duration } = stream.duration ? stream : whole;
  return { output, duration, avgTps: duration ? output * MS_PER_SECOND / duration : null };
}

export function requestRetryErrors(request) {
  return Array.isArray(request.retryErrors)
    ? request.retryErrors.filter(error => error && String(error).trim() && error !== request.error)
    : [];
}

export function summarizeRequests(requests,range,catalog=[],{ source = 'all' } = {}) {
  const filterBySource = source === 'app' || source === 'cli';
  const selected = requests.filter(r => Number.isFinite(r.timestampMs) &&
    (!filterBySource || normalizeUsageSource(r.source) === source) &&
    (typeof range?.match === 'function' ? range.match(r) : r.timestampMs >= range.start && r.timestampMs < range.end));
  const models=new Map();
  const modelRows=new Map();
  const modelTtfts=new Map();
  const newTtftBucket=()=>({genuine:[],buffered:[],latest:{}});
  const overallTtfts=newTtftBucket();
  const emptyModel=id=>({id,requests:0,success:0,errors:0,recorded:0,retryErrorCount:0,healthBuckets:[],tokens:0,inputTokens:0,cacheReadTokens:0,outputTokens:0,cost:0,priced:0});
  for(const model of catalog){const {id}=modelIdentity(model.modelId||model.label);if(!models.has(id))models.set(id,emptyModel(id));}
  let tokens=0,inputTokens=0,cacheReadTokens=0,outputTokens=0,cost=0,priced=0,success=0,errors=0,recorded=0,retryErrorCount=0;
  const points=Array.from({length:32},()=>({tokens:0,requests:0,cost:0}));
  const width=Math.max(1,range.end-range.start);
  for(const r of selected){
    const {id}=modelIdentity(r.model);if(!models.has(id))models.set(id,emptyModel(id));
    const m=models.get(id),inTok=r.inputTokens||0,cacheTok=r.cacheReadTokens||0,outTok=r.outputTokens||0,count=inTok+cacheTok+outTok;
    m.requests++;m.tokens+=count;m.inputTokens+=inTok;m.cacheReadTokens+=cacheTok;m.outputTokens+=outTok;
    tokens+=count;inputTokens+=inTok;cacheReadTokens+=cacheTok;outputTokens+=outTok;
    const index=Math.min(31,Math.max(0,Math.floor((r.timestampMs-range.start)/width*32)));
    const health=m.healthBuckets[index]??={good:0,errors:0,recorded:0,retryErrorCount:0};
    if(r.status==='success'){success++;m.success++;health.good++;}
    else if(r.status==='error'){errors++;m.errors++;health.errors++;}
    else if(r.status==='recorded'){recorded++;m.recorded++;health.recorded++;}
    const retries=requestRetryErrors(r).length||(r.status!=='error'&&Number.isInteger(r.retries)&&r.retries>0?r.retries:0);
    retryErrorCount+=retries;m.retryErrorCount+=retries;health.retryErrorCount+=retries;
    if(r.costUsd!=null){cost+=r.costUsd;priced++;m.cost+=r.costUsd;m.priced++;}
    if(!isAuxiliaryRequest(r)){
      if(Number.isFinite(r.ttftMs)&&r.ttftMs>0){
        const isBufferedSample=isBufferedTailFlush(outTok,r.streamingMs,requestDuration(r));
        if(!modelTtfts.has(id))modelTtfts.set(id,newTtftBucket());
        addTtftSample(modelTtfts.get(id),r,isBufferedSample);
        addTtftSample(overallTtfts,r,isBufferedSample);
      }
      if(!modelRows.has(id))modelRows.set(id,[]);
      modelRows.get(id).push(r);
    }
    const p=points[index];p.tokens+=count;p.requests++;p.cost+=r.costUsd||0;
  }
  const totalIn=inputTokens+cacheReadTokens;
  const cacheHitPercent=totalIn>0?Number((cacheReadTokens/totalIn*100).toFixed(1)):null;
  return{
    requests:selected,tokens,inputTokens,cacheReadTokens,outputTokens,cacheHitPercent,
    ...summarizeTtftBucket(overallTtfts),
    cost:priced?cost:selected.length?null:0,priced,success,errors,recorded,retryErrorCount,points,
    models:[...models.values()].map(m=>{
      const mIn=m.inputTokens+m.cacheReadTokens;
      const rows=modelRows.get(m.id);
      return{...m,...summarizeAverageSpeed(rows),...summarizeTtftBucket(modelTtfts.get(m.id)),peakTps:rows?robustPeakTps(rows):null,cacheHitPercent:mIn>0?Number((m.cacheReadTokens/mIn*100).toFixed(1)):null,cost:m.priced?m.cost:null};
    }).sort((a,b)=>b.tokens-a.tokens||a.id.localeCompare(b.id))
  };
}

export function annotateCacheAnomalies(requests=[],{maxGapMs=180000,minPrevCache=4000,minPrevHit=50,minCurInput=4000,minMissedInput=16000,minKeepRatio=0.6}={}) {
  const anomalies=new Map();
  if(!Array.isArray(requests)||!requests.length)return anomalies;
  const ordered=requests
    .filter(r=>r&&r.conversationId&&Number.isFinite(r.timestampMs)&&r.status!=='error')
    .slice()
    .sort((a,b)=>a.timestampMs-b.timestampMs||String(a.id||'').localeCompare(String(b.id||'')));
  const cachedModels=new Set();
  const modelTier = model => {
    const { id, effort } = modelIdentity(model);
    return `${id}::${effort}`;
  };
  for(const r of ordered){if((r.cacheReadTokens||0)>0)cachedModels.add(modelTier(r.model));}
  const lastByKey=new Map();
  for(const r of ordered){
    const devicePrefix=`${r.deviceId||'local'}::`;
    if(r.kind==='compaction'||r.role==='compaction'){
      const convPrefix=`${devicePrefix}${r.conversationId}::`;
      for(const k of [...lastByKey.keys()]){if(k.startsWith(convPrefix))lastByKey.delete(k);}
      continue;
    }
    if(r.kind==='checkpoint'||r.role==='checkpoint')continue;
    const tier=modelTier(r.model);
    const key=`${devicePrefix}${r.conversationId}::${tier}`;
    const curIn=r.inputTokens||0,curCache=r.cacheReadTokens||0,curTotalIn=curIn+curCache;
    const curHit=curTotalIn>0?Number((curCache/curTotalIn*100).toFixed(1)):null;
    const prev=lastByKey.get(key);
    let anomalous=false;
    if(prev&&curHit!=null&&curTotalIn>=minCurInput&&curTotalIn>=prev.totalIn*minKeepRatio){
      const gapMs=r.timestampMs-prev.timestampMs;
      if(gapMs>=0&&gapMs<=maxGapMs){
        if(prev.cache>=minPrevCache&&prev.hit>=minPrevHit){
          if(curCache===0){
            anomalies.set(r.id,{kind:'cleared',gapMs,prevHit:prev.hit,curHit:0,prevCache:prev.cache,curCache:0,prevTotalIn:prev.totalIn});
            anomalous=true;
          }else if(prev.hit-curHit>=40&&curHit<20&&curCache<prev.cache*0.5){
            anomalies.set(r.id,{kind:'dropped',gapMs,prevHit:prev.hit,curHit,prevCache:prev.cache,curCache,prevTotalIn:prev.totalIn});
            anomalous=true;
          }
        }else if(curCache===0&&cachedModels.has(tier)&&(prev.anomalous||prev.totalIn>=minMissedInput)){
          anomalies.set(r.id,{kind:'missed',gapMs,prevHit:prev.hit,curHit:0,prevCache:prev.cache,curCache:0,prevTotalIn:prev.totalIn});
          anomalous=true;
        }
      }
    }
    if(curTotalIn>=2000&&curHit!=null){
      lastByKey.set(key,{timestampMs:r.timestampMs,cache:curCache,hit:curHit,totalIn:curTotalIn,anomalous});
    }
  }
  return anomalies;
}

export function subscriptionIdentity(tier={}) {
  const name=tier?.name||'',id=tier?.id||'',values=[name,id,tier?.description||''].join(' ');
  const family=/ultra/i.test(values)?'ultra':/\bpro\b/i.test(values)?'pro':/plus/i.test(values)?'plus':/team|business|enterprise/i.test(values)?'team':/free|standard|default/i.test(values)?'free':'unknown';
  const multiplier=family==='ultra'?(values.match(/(?:\bultra[\s_-]*|\b)(20|5)\s*[x×](?=$|[\W_])/i)?.[1]||null):null;
  return {family,multiplier:multiplier?Number(multiplier):null,style:family==='ultra'&&multiplier?`ultra${multiplier}`:family,label:family==='ultra'&&multiplier?`Google AI Ultra ${multiplier}x`:name||'-',id};
}

export function distributionModels(models,limit=5) {
  const active=models.filter(model=>model.tokens>0||model.cost>0);
  const entries=active.slice(0,limit).map(model=>({id:model.id,tokens:model.tokens,cost:model.cost}));
  const rest=active.slice(limit),priced=rest.filter(model=>Number.isFinite(model.cost));
  if(rest.length)entries.push({id:'__other__',tokens:rest.reduce((sum,model)=>sum+model.tokens,0),cost:priced.length?priced.reduce((sum,model)=>sum+model.cost,0):null});
  return entries;
}

export function summarizeDevices(requests = [], devices = []) {
  const metaById = new Map();
  for (const d of Array.isArray(devices) ? devices : []) {
    if (d?.deviceId && !metaById.has(d.deviceId)) {
      metaById.set(d.deviceId, { name: String(d.deviceName || d.deviceId), isLocal: Boolean(d.isLocal) });
    }
  }
  const byDevice = new Map();
  const deviceRows = new Map();
  for (const r of Array.isArray(requests) ? requests : []) {
    if (!r) continue;
    const id = String(r.deviceId || 'local');
    let entry = byDevice.get(id);
    if (!entry) {
      const meta = metaById.get(id);
      entry = {
        id,
        name: meta?.name || String(r.deviceName || id),
        isLocal: meta ? meta.isLocal : !r.isRemotePeer,
        requests: 0,
        tokens: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        cost: 0,
        priced: 0
      };
      byDevice.set(id, entry);
    }
    const inTok = r.inputTokens || 0;
    const cacheTok = r.cacheReadTokens || 0;
    const outTok = r.outputTokens || 0;
    entry.requests += 1;
    entry.inputTokens += inTok;
    entry.cacheReadTokens += cacheTok;
    entry.outputTokens += outTok;
    entry.tokens += inTok + cacheTok + outTok;
    if (r.costUsd != null) {
      entry.cost += r.costUsd;
      entry.priced += 1;
    }
    if (!isAuxiliaryRequest(r)) {
      if (!deviceRows.has(id)) deviceRows.set(id, []);
      deviceRows.get(id).push(r);
    }
  }
  return [...byDevice.values()].map(d => {
    const totalIn = d.inputTokens + d.cacheReadTokens;
    const rows = deviceRows.get(d.id);
    return {
      ...d,
      ...summarizeAverageSpeed(rows),
      peakTps: rows ? robustPeakTps(rows) : null,
      cacheHitPercent: totalIn > 0 ? Number((d.cacheReadTokens / totalIn * 100).toFixed(1)) : null,
      cost: d.priced ? d.cost : null
    };
  }).sort((a, b) => b.tokens - a.tokens || b.requests - a.requests || a.name.localeCompare(b.name));
}

export function distributionDevices(deviceStats = [], limit = 5) {
  const active = (Array.isArray(deviceStats) ? deviceStats : []).filter(d => d.tokens > 0 || d.cost > 0 || d.requests > 0);
  const entries = active.slice(0, limit).map(d => ({
    id: d.id,
    name: d.name,
    isLocal: Boolean(d.isLocal),
    requests: d.requests,
    tokens: d.tokens,
    cost: d.cost,
    cacheHitPercent: d.cacheHitPercent ?? null,
    avgTps: d.avgTps ?? null
  }));
  const rest = active.slice(limit);
  if (rest.length) {
    const priced = rest.filter(d => Number.isFinite(d.cost));
    entries.push({
      id: '__other__',
      name: '',
      isLocal: false,
      requests: rest.reduce((sum, d) => sum + (d.requests || 0), 0),
      tokens: rest.reduce((sum, d) => sum + (d.tokens || 0), 0),
      cost: priced.length ? priced.reduce((sum, d) => sum + d.cost, 0) : null,
      cacheHitPercent: null,
      avgTps: null
    });
  }
  return entries;
}

export function projectIdentity(request) {
  const trimmedPath = String(request?.projectPath || '').trim().replace(/\\/g, '/');
  const rawPath = trimmedPath.length > 1 ? trimmedPath.replace(/\/+$/, '') : trimmedPath;
  const rawName = String(request?.projectName || '').trim();
  if (!rawPath && !rawName) {
    return { id: '__unassigned__', name: '', path: '', unassigned: true };
  }
  const name = rawName || rawPath.split('/').filter(Boolean).pop() || rawPath;
  const id = rawPath ? (/^[a-zA-Z]:(?:\/|$)/.test(rawPath) ? rawPath.toLowerCase() : rawPath) : name;
  return { id, name, path: rawPath, unassigned: false };
}

export function summarizeProjects(requests = []) {
  const byProject = new Map();
  for (const r of Array.isArray(requests) ? requests : []) {
    if (!r) continue;
    const ident = projectIdentity(r);
    let entry = byProject.get(ident.id);
    if (!entry) {
      entry = {
        id: ident.id,
        name: ident.name,
        displayName: ident.name,
        path: ident.path,
        unassigned: ident.unassigned,
        requests: 0,
        conversations: 0,
        _convIds: new Set(),
        _activeDays: new Set(),
        tokens: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        cost: 0,
        priced: 0,
        lastActiveMs: null
      };
      byProject.set(ident.id, entry);
    }
    const inTok = r.inputTokens || 0;
    const cacheTok = r.cacheReadTokens || 0;
    const outTok = r.outputTokens || 0;
    entry.requests += 1;
    entry.inputTokens += inTok;
    entry.cacheReadTokens += cacheTok;
    entry.outputTokens += outTok;
    entry.tokens += inTok + cacheTok + outTok;
    if (Number.isFinite(r.costUsd)) {
      entry.cost += r.costUsd;
      entry.priced += 1;
    }
    const convId = String(r.conversationId || '').trim();
    if (convId) entry._convIds.add(convId);
    if (Number.isFinite(r.timestampMs)) {
      if (entry.lastActiveMs == null || r.timestampMs > entry.lastActiveMs) entry.lastActiveMs = r.timestampMs;
      const d = new Date(r.timestampMs);
      const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      entry._activeDays.add(dayKey);
    }
  }
  const list = [...byProject.values()];
  const nameCounts = new Map();
  for (const entry of list) {
    if (entry.unassigned || !entry.name) continue;
    nameCounts.set(entry.name, (nameCounts.get(entry.name) || 0) + 1);
  }
  return list.map(entry => {
    const totalIn = entry.inputTokens + entry.cacheReadTokens;
    let displayName = entry.name;
    if (!entry.unassigned && (nameCounts.get(entry.name) || 0) > 1 && entry.path) {
      const segs = entry.path.split('/').filter(Boolean);
      if (segs.length >= 2) displayName = `${segs[segs.length - 2]}/${entry.name}`;
    }
    return {
      id: entry.id,
      name: entry.name,
      displayName,
      path: entry.path,
      unassigned: entry.unassigned,
      requests: entry.requests,
      conversations: entry._convIds.size,
      activeDays: entry._activeDays.size,
      tokens: entry.tokens,
      inputTokens: entry.inputTokens,
      cacheReadTokens: entry.cacheReadTokens,
      outputTokens: entry.outputTokens,
      cost: entry.priced ? entry.cost : null,
      priced: entry.priced,
      cacheHitPercent: totalIn > 0 ? Number((entry.cacheReadTokens / totalIn * 100).toFixed(1)) : null,
      lastActiveMs: entry.lastActiveMs
    };
  }).sort((a, b) => b.tokens - a.tokens || b.requests - a.requests || (b.cost || 0) - (a.cost || 0) || a.displayName.localeCompare(b.displayName));
}

export function distributionProjects(projectStats = [], options = 5) {
  const opts = typeof options === 'number' ? { limit: options } : (options || {});
  const metric = opts.metric === 'cost' || opts.metric === 'requests' ? opts.metric : 'tokens';
  const limit = Number.isInteger(opts.limit) && opts.limit > 0 ? opts.limit : 5;
  const metricVal = p => metric === 'cost' ? (Number.isFinite(p?.cost) ? p.cost : 0) : metric === 'requests' ? (p?.requests || 0) : (p?.tokens || 0);
  const active = (Array.isArray(projectStats) ? projectStats : [])
    .filter(p => p && (p.tokens > 0 || (Number.isFinite(p.cost) && p.cost > 0) || p.requests > 0))
    .slice()
    .sort((a, b) => metricVal(b) - metricVal(a) || (b.tokens || 0) - (a.tokens || 0) || (b.requests || 0) - (a.requests || 0) || String(a.displayName || a.name || '').localeCompare(String(b.displayName || b.name || '')));
  const entries = active.slice(0, limit).map(p => ({
    id: p.id,
    name: p.name,
    displayName: p.displayName || p.name,
    path: p.path || '',
    unassigned: Boolean(p.unassigned),
    isOther: false,
    requests: p.requests || 0,
    conversations: p.conversations || 0,
    tokens: p.tokens || 0,
    cost: Number.isFinite(p.cost) ? p.cost : null,
    value: metricVal(p)
  }));
  const rest = active.slice(limit);
  if (rest.length) {
    const priced = rest.filter(p => Number.isFinite(p.cost));
    entries.push({
      id: '__other__',
      name: '',
      displayName: '',
      path: '',
      unassigned: false,
      isOther: true,
      requests: rest.reduce((sum, p) => sum + (p.requests || 0), 0),
      conversations: rest.reduce((sum, p) => sum + (p.conversations || 0), 0),
      tokens: rest.reduce((sum, p) => sum + (p.tokens || 0), 0),
      cost: priced.length ? priced.reduce((sum, p) => sum + p.cost, 0) : null,
      value: rest.reduce((sum, p) => sum + metricVal(p), 0)
    });
  }
  return entries;
}
