import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { atomicWriteJson } from './atomic-fs.mjs';
import { createProxyFetcher, httpsRequestThroughProxy, resolveEffectiveProxyConfig, shouldBypassProxy } from './proxy.mjs';
import { toZhTw } from './zh-tw.mjs';

let systemProxyRead;
let systemProxyExpiresAt = 0;
function cachedSystemProxies() {
  if (Date.now() >= systemProxyExpiresAt) {
    systemProxyExpiresAt = Date.now() + 30_000;
    systemProxyRead = import('./proxy-detect.mjs')
      .then(({ readSystemProxyCandidates }) => readSystemProxyCandidates({
        timeoutMs: 750, signal: AbortSignal.timeout(750)
      }))
      .catch(() => []);
  }
  return systemProxyRead;
}

export function createUpdateFetcher({
  home, env = process.env, fallback = fetch, readSystemProxies = cachedSystemProxies, tlsOptions
} = {}) {
  return async (url, options = {}) => {
    const config = resolveEffectiveProxyConfig({ home, env });
    if (config.proxyUrl) return createProxyFetcher({ ...config, fallback, tlsOptions })(url, options);

    const bypass = env.NO_PROXY || env.no_proxy || config.bypass;
    if (!/^https:/i.test(String(url)) || shouldBypassProxy(url, bypass)) return fallback(url, options);
    options.signal?.throwIfAborted();
    // Reserve at least half the request budget for direct access if a system proxy stalls.
    const budget = Math.min(10_000, Math.floor((options.timeoutMs ?? 45_000) / 2));
    const controller = new AbortController();
    const signal = options.signal ? AbortSignal.any([options.signal, controller.signal]) : controller.signal;
    const timer = setTimeout(() => controller.abort(), budget);
    const lookupCancelled = Promise.withResolvers();
    const cancelLookup = () => lookupCancelled.resolve([]);
    signal.addEventListener('abort', cancelLookup, { once: true });
    try {
      const candidates = await Promise.race([readSystemProxies(), lookupCancelled.promise]);
      for (const candidate of candidates) {
        try {
          return await httpsRequestThroughProxy(url, candidate.url, { ...options, signal, tlsOptions });
        } catch (error) {
          if (error.noFallback) throw error;
          if (signal.aborted) break;
        }
      }
    } finally {
      // Once headers arrive, the caller's signal still governs the entire download.
      clearTimeout(timer);
      signal.removeEventListener('abort', cancelLookup);
    }
    options.signal?.throwIfAborted();
    return fallback(url, options);
  };
}

export function projectInfo(){
  let config={};try{config=JSON.parse(readFileSync(new URL('../project.json',import.meta.url),'utf8'))||{};}catch{}
  return {name:typeof config.name==='string'&&config.name.trim()?config.name.trim().slice(0,80):'Agy Powertools',
    githubUrl:typeof config.githubUrl==='string'?config.githubUrl:'',subscriptionUrl:typeof config.subscriptionUrl==='string'?config.subscriptionUrl:''};
}

export function githubRepository(url){
  try{const value=new URL(url),match=value.pathname.match(/^\/([\w.-]+)\/([\w.-]+?)\/?$/),repo=match?.[2].replace(/\.git$/,'');if(value.protocol==='https:'&&value.hostname==='github.com'&&!value.port&&!value.username&&!value.password&&!value.search&&!value.hash&&match&&repo)return {owner:match[1],repo};}catch{}
  return null;
}

function parseVersion(value) {
  if (typeof value !== 'string') return null;
  const match = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.exec(value);
  if (match?.[4]?.split('.').some(id => /^0\d+$/.test(id))) return null;
  return match;
}

function compareNumeric(a, b) {
  if (a.length !== b.length) return a.length > b.length ? 1 : -1;
  return a === b ? 0 : (a > b ? 1 : -1);
}

export function normalizeUpdateChannel(channel) {
  return channel === 'beta' ? 'beta' : 'stable';
}

export function compareVersions(a,b){
  const x=parseVersion(a),y=parseVersion(b);if(!x||!y)return null;
  for(let i=1;i<=3;i++){const order=compareNumeric(x[i],y[i]);if(order)return order;}
  if(!x[4]&&!y[4])return 0;if(!x[4])return 1;if(!y[4])return -1;
  const left=x[4].split('.'),right=y[4].split('.');
  for(let i=0;i<Math.max(left.length,right.length);i++){
    if(left[i]===undefined)return -1;if(right[i]===undefined)return 1;if(left[i]===right[i])continue;
    const ln=/^\d+$/.test(left[i]),rn=/^\d+$/.test(right[i]);
    if(ln&&rn)return compareNumeric(left[i],right[i]);
    if(ln!==rn)return ln?-1:1;return left[i]>right[i]?1:-1;
  }
  return 0;
}

const TOTAL_CHECK_TIMEOUT_MS=18000,API_CHECK_TIMEOUT_MS=11000,MAX_CHECKSUM_BYTES=4096;
const MAX_LOCALIZED_GUIDE_BYTES=256*1024,LOCALIZED_NOTES_TIMEOUT_MS=4500,DEFAULT_LOCALIZED_MISS_TTL_MS=10*60*1000;
const isSafeSemverTag=ver=>typeof ver==='string'&&ver.length<=64&&/^\d/.test(ver)&&Boolean(parseVersion(ver));

// Release bundles use the package manifest version format, which excludes build metadata.
export const isPackageVersion=ver=>typeof ver==='string'&&/^\d/.test(ver)&&!ver.includes('+')&&Boolean(parseVersion(ver));
const RELEASE_GUIDE_BY_LANG=Object.freeze({
  'zh-TW':'docs/README_ZH_TW.md',
  fr:'docs/README_FR.md',
  ja:'docs/README_JA.md',
  ko:'docs/README_KO.md',
  de:'docs/README_DE.md',
  es:'docs/README_ES.md',
  ru:'docs/README_RU.md',
  vi:'docs/README_VI.md',
  'pt-BR':'docs/README_PT_BR.md',
  tr:'docs/README_TR.md'
});
const isTransientStatus=s=>s===403||s===408||s===429||s>=500;
const drainBody=res=>Promise.resolve(res?.body?.cancel?.()).catch(()=>{});

export function extractReleaseNotesForLanguage(rawNotes,language='en'){
  const text=String(rawNotes||'').replace(/\r\n?/g,'\n').trim();
  if(!text)return '';
  const zhMatch=text.match(/^##\s+中文更新说明\s*$/im);
  const enMatch=text.match(/^##\s+English Release Notes\s*$/im);
  if(!zhMatch||!enMatch)return text;
  const splitSections=src=>{
    const lines=src.split('\n');
    const sections={zh:[],en:[]};
    let current='';
    for(const line of lines){
      const trimmed=line.trim();
      if(/^##\s+中文更新说明\s*$/i.test(trimmed)){current='zh';sections.zh.push(trimmed);continue;}
      if(/^##\s+English Release Notes\s*$/i.test(trimmed)){current='en';sections.en.push(trimmed);continue;}
      if(/^##\s+/.test(trimmed)){current='';continue;}
      if(current)sections[current].push(line);
    }
    const clean=arr=>{
      const copy=[...arr];
      while(copy.length&&(!copy[copy.length-1].trim()||/^---+$/.test(copy[copy.length-1].trim())))copy.pop();
      return copy.join('\n').trim();
    };
    return {zh:clean(sections.zh),en:clean(sections.en)};
  };
  const {zh,en}=splitSections(text);
  if(language==='zh-CN'&&zh)return zh;
  if(language==='zh-TW'&&zh)return toZhTw(zh);
  return en||text;
}

export function extractChangelogSection(markdown,version){
  const cleanVer=String(version||'').trim().replace(/^v/i,'');
  if(!isSafeSemverTag(cleanVer)||typeof markdown!=='string'||!markdown)return '';
  const lines=markdown.replace(/\r\n?/g,'\n').split('\n');
  const escaped=cleanVer.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const headingRe=new RegExp(`^###\\s+v?${escaped}(?:$|\\s|[:：(—–]|-(?![0-9A-Za-z]))`,'i');
  let start=-1;
  for(let i=0;i<lines.length;i++){
    if(headingRe.test(lines[i].trim())){start=i+1;break;}
  }
  if(start<0)return '';
  const body=[];
  for(let i=start;i<lines.length;i++){
    const trimmed=lines[i].trim();
    if(/^(?:###?\s|<\/?details\b|---+\s*$)/i.test(trimmed))break;
    body.push(lines[i]);
  }
  return body.join('\n').trim().slice(0,12000);
}

export async function fetchLocalizedReleaseNotes({version,language,project=projectInfo(),home,fetcher,timeoutMs=LOCALIZED_NOTES_TIMEOUT_MS}={}){
  const cleanVer=String(version||'').trim().replace(/^v/i,'');
  const lang=typeof language==='string'?language.trim():'';
  const guidePath=Object.hasOwn(RELEASE_GUIDE_BY_LANG,lang)?RELEASE_GUIDE_BY_LANG[lang]:'';
  const repo=githubRepository(project?.githubUrl);
  if(!guidePath||!isSafeSemverTag(cleanVer)||!repo||!(timeoutMs>0))return '';
  const url=`https://raw.githubusercontent.com/${repo.owner}/${repo.repo}/v${encodeURIComponent(cleanVer)}/${guidePath}`;
  const doFetch=fetcher||createUpdateFetcher({home});
  try{
    const res=await doFetch(url,{headers:{'User-Agent':'agy-powertools'},signal:AbortSignal.timeout(timeoutMs),timeoutMs,redirect:'error'});
    if(!res?.ok){await drainBody(res);return '';}
    if(res.url){
      const finalUrl=new URL(res.url);
      if(finalUrl.protocol!=='https:'||finalUrl.hostname!=='raw.githubusercontent.com'){
        await drainBody(res);
        return '';
      }
    }
    const text=await readTextLimited(res,MAX_LOCALIZED_GUIDE_BYTES);
    return typeof text==='string'?extractChangelogSection(text,cleanVer):'';
  }catch{
    return '';
  }
}

function headerValue(headers,name){
  if(!headers)return '';
  if(typeof headers.get==='function')return headers.get(name)||'';
  const lower=name.toLowerCase();
  for(const [k,v] of Object.entries(headers))if(k.toLowerCase()===lower)return Array.isArray(v)?(v[0]||''):String(v||'');
  return '';
}

function isAssetStorageUrl(rawUrl){
  try{
    const u=new URL(rawUrl);
    return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&u.hostname.endsWith('.githubusercontent.com')&&u.hostname.length>'.githubusercontent.com'.length;
  }catch{return false;}
}

function isAllowedDownloadUrl(rawUrl,repo){
  if(isAssetStorageUrl(rawUrl))return true;
  try{
    const u=new URL(rawUrl);
    return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&u.hostname==='github.com'&&u.pathname.toLowerCase().startsWith(`/${repo.owner}/${repo.repo}/releases/download/`.toLowerCase());
  }catch{return false;}
}

async function readTextLimited(res,maxBytes){
  const rawLen=headerValue(res.headers,'content-length').trim();
  if(rawLen){
    const len=Number(rawLen);
    if(!Number.isFinite(len)||len<0||len>maxBytes){await drainBody(res);return null;}
  }
  if(res?.body&&typeof res.body[Symbol.asyncIterator]==='function'){
    const chunks=[];let size=0;
    for await(const chunk of res.body){
      const buf=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);
      if((size+=buf.length)>maxBytes)return null;
      chunks.push(buf);
    }
    return Buffer.concat(chunks).toString('utf8');
  }
  const text=typeof res?.text==='function'?await res.text():'';
  return Buffer.byteLength(text,'utf8')<=maxBytes?text:null;
}

async function fetchChecksumText({checksumUrl,headers,remainingMs,doFetch,repo}){
  let url=checksumUrl;
  for(let hop=0;hop<=3;hop++){
    const budget=remainingMs();
    if(budget<=0)return {status:'transient'};
    const res=await doFetch(url,{headers,signal:AbortSignal.timeout(budget),timeoutMs:budget,redirect:'manual'});
    if([301,302,303,307,308].includes(res.status)){
      const loc=headerValue(res.headers,'location');
      await drainBody(res);
      let next;try{next=loc?new URL(loc,url).toString():'';}catch{return {status:'invalid'};}
      if(!next||!isAllowedDownloadUrl(next,repo))return {status:'invalid'};
      url=next;continue;
    }
    if(res.ok&&(!res.url||isAllowedDownloadUrl(res.url,repo))){
      const text=await readTextLimited(res,MAX_CHECKSUM_BYTES);
      return typeof text==='string'?{status:'ok',text}:{status:'invalid'};
    }
    const status=res.status;
    await drainBody(res);
    return isTransientStatus(status)?{status:'transient'}:{status:'invalid'};
  }
  return {status:'invalid'};
}

async function probeAssetAvailable({assetUrl,headers,remainingMs,doFetch,repo}){
  let url=assetUrl;
  for(let hop=0;hop<=3;hop++){
    const budget=remainingMs();
    if(budget<=0)return {status:'transient'};
    const res=await doFetch(url,{method:'HEAD',headers,signal:AbortSignal.timeout(budget),timeoutMs:budget,redirect:'manual'});
    await drainBody(res);
    if(isTransientStatus(res.status))return {status:'transient'};
    if([301,302,303,307,308].includes(res.status)){
      const loc=headerValue(res.headers,'location');
      let next;try{next=loc?new URL(loc,url).toString():'';}catch{return {status:'invalid'};}
      if(!next||!isAllowedDownloadUrl(next,repo))return {status:'invalid'};
      if(isAssetStorageUrl(next))return {status:'ok'};
      url=next;continue;
    }
    if(res.status===200){
      return !res.url||isAllowedDownloadUrl(res.url,repo)?{status:'ok'}:{status:'invalid'};
    }
    return {status:'invalid'};
  }
  return {status:'invalid'};
}

async function checkForUpdatesViaWeb({repo,currentVersion,doFetch,remainingMs}){
  const latestUrl=`https://github.com/${repo.owner}/${repo.repo}/releases/latest`;
  const headers={'User-Agent':'agy-powertools/'+currentVersion};
  const headBudget=remainingMs();
  if(headBudget<=0)return null;
  const headRes=await doFetch(latestUrl,{method:'HEAD',headers,signal:AbortSignal.timeout(headBudget),timeoutMs:headBudget,redirect:'manual'});
  await drainBody(headRes);
  if(headRes.status===404)return {status:'no-release',currentVersion};
  if(isTransientStatus(headRes.status))return null;
  const rawTarget=[301,302,303,307,308].includes(headRes.status)
    ? headerValue(headRes.headers,'location')
    : (headRes.status===200&&headRes.url&&headRes.url!==latestUrl?headRes.url:'');
  let target;try{target=rawTarget?new URL(rawTarget,latestUrl):null;}catch{return null;}
  if(!target||target.protocol!=='https:'||target.hostname!=='github.com'||target.port||target.username||target.password||target.search||target.hash)return null;
  const cleanPath=target.pathname.replace(/\/+$/,'');
  if(cleanPath.toLowerCase()===`/${repo.owner}/${repo.repo}/releases`.toLowerCase())return {status:'no-release',currentVersion};
  const tagMatch=cleanPath.match(/^\/([^/]+)\/([^/]+)\/releases\/tag\/([^/]+)$/);
  if(!tagMatch||tagMatch[1].toLowerCase()!==repo.owner.toLowerCase()||tagMatch[2].toLowerCase()!==repo.repo.toLowerCase())return null;
  let tag;try{tag=decodeURIComponent(tagMatch[3]);}catch{return null;}
  if(!tag||/[\\/]|\.\./.test(tag))return null;
  const comparison=compareVersions(tag,currentVersion);
  if(comparison===null||!/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(tag))return {status:'unsupported-release',currentVersion};
  const version=tag.replace(/^v/,'');
  const releaseUrl=`https://github.com/${repo.owner}/${repo.repo}/releases/tag/${encodeURIComponent(tag)}`;
  if(comparison<=0)return {status:'current',currentVersion,version,releaseUrl,notes:'',canInstall:false,asset:undefined};
  const packageName=`agy-powertools-v${version}.bundle.gz`;
  const base=`https://github.com/${repo.owner}/${repo.repo}/releases/download/${encodeURIComponent(tag)}/`;
  const assetUrl=base+encodeURIComponent(packageName),checksumUrl=base+encodeURIComponent(packageName+'.sha256');
  const checksumRes=await fetchChecksumText({checksumUrl,headers,remainingMs,doFetch,repo});
  if(checksumRes.status==='transient')return null;
  const match=checksumRes.status==='ok'?checksumRes.text.trim().match(/^([a-f0-9]{64})\s+\*?([^\r\n]+)$/i):null;
  const digest=match?.[2]===packageName?match[1].toLowerCase():undefined;
  let assetAvailable=false;
  if(digest){
    const assetRes=await probeAssetAvailable({assetUrl,headers,remainingMs,doFetch,repo});
    if(assetRes.status==='transient')return null;
    assetAvailable=assetRes.status==='ok';
  }
  const canInstall=Boolean(digest&&assetAvailable);
  return {status:'available',currentVersion,version,releaseUrl,notes:'',canInstall,asset:canInstall?{name:packageName,url:assetUrl,sha256:digest,checksumUrl}:undefined};
}

export async function checkForUpdates({currentVersion,project=projectInfo(),home,fetcher,language='',channel:requestedChannel}={}){
  const channel=normalizeUpdateChannel(requestedChannel);
  const baseResult={currentVersion,channel,prerelease:false};
  const repo=githubRepository(project.githubUrl);
  if(!project.githubUrl)return {...baseResult,status:'unconfigured'};
  if(!repo)return {...baseResult,status:'invalid-config'};
  const doFetch=fetcher||createUpdateFetcher({home});
  const deadline=Date.now()+TOTAL_CHECK_TIMEOUT_MS,remainingMs=()=>Math.max(0,deadline-Date.now());
  const attachLocalized=async result=>{
    const lang=typeof language==='string'?language.trim():'';
    if(result?.status!=='available'||!Object.hasOwn(RELEASE_GUIDE_BY_LANG,lang))return result;
    const budget=Math.min(LOCALIZED_NOTES_TIMEOUT_MS,remainingMs());
    if(budget<=0)return result;
    const localized=await fetchLocalizedReleaseNotes({version:result.version,language:lang,project,home,fetcher:doFetch,timeoutMs:budget});
    return localized?{...result,localizedNotes:{...(result.localizedNotes||{}),[lang]:localized}}:result;
  };
  const apiUrl=`https://api.github.com/repos/${repo.owner}/${repo.repo}/releases`+(channel==='beta'?'?per_page=10':'/latest');
  const response=await doFetch(apiUrl,{
    headers:{Accept:'application/vnd.github+json','User-Agent':'agy-powertools/'+currentVersion},signal:AbortSignal.timeout(API_CHECK_TIMEOUT_MS),timeoutMs:API_CHECK_TIMEOUT_MS,redirect:'error'
  });
  if(response.redirected||(response.url&&response.url!==apiUrl)){await drainBody(response);throw new Error('更新检查跳转地址无效');}
  if(response.status===404){await drainBody(response);return {...baseResult,status:'no-release'};}
  if(response.status===403||response.status===429){
    await drainBody(response);
    if(channel==='stable'&&remainingMs()>0){
      try{const fallback=await checkForUpdatesViaWeb({repo,currentVersion,doFetch,remainingMs});if(fallback)return await attachLocalized({...baseResult,...fallback});}catch{}
    }
    return {...baseResult,status:'rate-limited'};
  }
  if(response.status!==200){await drainBody(response);throw new Error('更新服务暂时不可用');}
  const content=await readTextLimited(response,1024*1024);
  if(content===null)throw new Error('更新信息过大');
  const payload=JSON.parse(content);
  let release=payload;
  if(channel==='beta'){
    if(!Array.isArray(payload))throw new Error('更新信息格式无效');
    release=null;
    for(const item of payload){
      if(item?.draft||!parseVersion(item?.tag_name))continue;
      if(!release||compareVersions(item.tag_name,release.tag_name)>0)release=item;
    }
    if(!release)return {...baseResult,status:'no-release'};
  }
  const comparison=compareVersions(release?.tag_name,currentVersion);
  if(comparison===null||release.draft||(channel==='stable'&&(release.prerelease||parseVersion(release.tag_name)[4])))return {...baseResult,status:'unsupported-release'};
  const version=release.tag_name.replace(/^v/,'');
  const packageName=`agy-powertools-v${version}.bundle.gz`,assets=Array.isArray(release.assets)?release.assets:[];
  const asset=assets.find(item=>item?.name===packageName&&item.state==='uploaded'),checksum=assets.find(item=>item?.name===packageName+'.sha256'&&item.state==='uploaded');
  const base=`https://github.com/${repo.owner}/${repo.repo}/releases/download/${encodeURIComponent(release.tag_name)}/`;
  const digest=asset?.digest?.match?.(/^sha256:([a-f0-9]{64})$/i)?.[1]?.toLowerCase();
  return await attachLocalized({...baseResult,status:comparison>0?'available':'current',version,prerelease:Boolean(release.prerelease||parseVersion(release.tag_name)[4]),
    releaseUrl:`https://github.com/${repo.owner}/${repo.repo}/releases/tag/${encodeURIComponent(release.tag_name)}`,
    notes:typeof release.body==='string'?release.body.slice(0,12000):'',canInstall:isPackageVersion(version)&&!!asset&&!!(digest||checksum),
    asset:asset?{name:packageName,url:base+encodeURIComponent(packageName),sha256:digest,checksumUrl:checksum?base+encodeURIComponent(checksum.name):undefined}:undefined});
}

export function isSameMajorVersion(current, next) {
  const parseMajor = v => String(v || '').trim().match(/^v?(0|[1-9]\d*)\.\d+\.\d+/)?.[1] ?? null;
  const a = parseMajor(current), b = parseMajor(next);
  return a !== null && b !== null && a === b;
}

const DEFAULT_UPDATE_CHECK_TTL_MS = 12 * 60 * 60 * 1000;

export function createUpdateCheckStore(
  directory,
  { now = () => Date.now(), check = checkForUpdates, ttlMs = DEFAULT_UPDATE_CHECK_TTL_MS, localizedMissTtlMs = DEFAULT_LOCALIZED_MISS_TTL_MS } = {}
) {
  const filePath = join(directory, 'update-check.json');
  const localizedMisses = new Map();
  const localizedInflight = new Map();
  function rememberLocalizedMiss(cacheKey, ts) {
    if (!(localizedMissTtlMs > 0)) return;
    localizedMisses.delete(cacheKey);
    localizedMisses.set(cacheKey, ts);
    if (localizedMisses.size > 64) {
      localizedMisses.delete(localizedMisses.keys().next().value);
    }
  }
  function clearLocalizedMissesFor(channel, version, localizedMap) {
    const cleanVer = String(version || '').trim().replace(/^v/i, '');
    if (!cleanVer || !localizedMap || typeof localizedMap !== 'object') return;
    for (const [k, v] of Object.entries(localizedMap)) {
      if (typeof v === 'string' && v.trim()) localizedMisses.delete(`${channel}:${cleanVer}:${k}`);
    }
  }
  function emptyState(channel) {
    return { channel, checkedAtMs: 0, lastClientVersion: '', dismissedVersion: '', latest: null };
  }
  function load(channel) {
    try {
      const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
      // State written before channels existed belongs to stable.
      if (normalizeUpdateChannel(parsed?.latest?.channel ?? parsed?.channel) !== channel) return emptyState(channel);
      return {
        channel,
        checkedAtMs: Number.isFinite(parsed?.checkedAtMs) ? parsed.checkedAtMs : 0,
        lastClientVersion: typeof parsed?.lastClientVersion === 'string' ? parsed.lastClientVersion : '',
        dismissedVersion: typeof parsed?.dismissedVersion === 'string' ? parsed.dismissedVersion : '',
        latest: parsed?.latest && typeof parsed.latest === 'object' ? parsed.latest : null
      };
    } catch {
      return emptyState(channel);
    }
  }
  function save(state) {
    try {
      atomicWriteJson(filePath, state, { mode: 0o600 });
    } catch {}
  }
  let scope;
  function setChannel(value) {
    const channel = normalizeUpdateChannel(value);
    if (scope?.channel !== channel) {
      if (scope) save(emptyState(channel));
      localizedInflight.clear();
      localizedMisses.clear();
      scope = { channel };
    }
    return scope;
  }
  function formatReply(state, currentVersion, { cached = true, clientUpgraded = false } = {}) {
    let latest = state.latest;
    if (latest?.version && currentVersion && compareVersions(currentVersion, latest.version) >= 0) {
      latest = { ...latest, status: 'current' };
    }
    const status = latest?.status === 'available' ? 'available' : (latest?.status === 'current' ? 'current' : 'idle');
    const dismissedVersion = state.dismissedVersion && currentVersion && compareVersions(currentVersion, state.dismissedVersion) >= 0
      ? ''
      : state.dismissedVersion;
    return {
      status,
      channel: state.channel,
      prerelease: Boolean(latest?.prerelease),
      currentVersion,
      version: latest?.version || '',
      releaseUrl: latest?.releaseUrl || '',
      notes: latest?.notes || '',
      localizedNotes: latest?.localizedNotes && typeof latest.localizedNotes === 'object' ? { ...latest.localizedNotes } : {},
      canInstall: Boolean(latest?.canInstall && status === 'available'),
      dismissedVersion,
      checkedAtMs: state.checkedAtMs || 0,
      lastClientVersion: state.lastClientVersion || '',
      clientUpgraded,
      cached
    };
  }
  function compactLatest(result, state) {
    const prevLatest = state.latest;
    if (!result || !['available', 'current'].includes(result.status)) return null;
    const version = typeof result.version === 'string' ? result.version : '';
    const rawNotes = typeof result.notes === 'string' ? result.notes.slice(0, 12000) : '';
    const notes = rawNotes
      || (prevLatest?.version && prevLatest.version === version && typeof prevLatest.notes === 'string'
        ? prevLatest.notes.slice(0, 12000)
        : '');
    const localizedNotes = {};
    const mergeLocalized = map => {
      if (!map || typeof map !== 'object') return;
      for (const [k, v] of Object.entries(map)) {
        if (typeof v === 'string' && v.trim() && (Object.hasOwn(localizedNotes, k) || Object.keys(localizedNotes).length < 16)) {
          localizedNotes[k] = v.slice(0, 12000);
        }
      }
    };
    if (prevLatest?.version && prevLatest.version === version) mergeLocalized(prevLatest.localizedNotes);
    mergeLocalized(result.localizedNotes);
    clearLocalizedMissesFor(state.channel, version, localizedNotes);
    return {
      status: result.status,
      version,
      releaseUrl: typeof result.releaseUrl === 'string' ? result.releaseUrl : '',
      notes,
      ...(Object.keys(localizedNotes).length ? { localizedNotes } : {}),
      channel: state.channel,
      prerelease: Boolean(result.prerelease),
      canInstall: Boolean(result.canInstall)
    };
  }
  return {
    setChannel,
    snapshot(currentVersion, channel = 'stable') {
      return formatReply(load(normalizeUpdateChannel(channel)), currentVersion);
    },
    recordResult(result, { currentVersion, clientVersion = '', channel = result?.channel } = {}) {
      const state = load(setChannel(channel).channel);
      const nextLatest = compactLatest(result, state);
      if (nextLatest) {
        state.checkedAtMs = now();
        state.latest = nextLatest;
      }
      if (clientVersion) state.lastClientVersion = String(clientVersion).trim().slice(0, 40);
      if (state.dismissedVersion && currentVersion && compareVersions(currentVersion, state.dismissedVersion) >= 0) {
        state.dismissedVersion = '';
      }
      save(state);
      return formatReply(state, currentVersion, { cached: false });
    },
    dismiss(version, currentVersion = '', channel = 'stable') {
      const state = load(setChannel(channel).channel);
      const clean = String(version || '').trim().replace(/^v/i, '');
      state.dismissedVersion = parseVersion(clean) ? clean : '';
      save(state);
      return formatReply(state, currentVersion);
    },
    async autoCheck({ currentVersion, clientVersion = '', force = false, autoEnabled = true, language = '', channel = 'stable' } = {}) {
      const started = setChannel(channel);
      channel = started.channel;
      let state = load(channel);
      const cleanClient = String(clientVersion || '').trim().slice(0, 40);
      const clientUpgraded = Boolean(cleanClient && state.lastClientVersion && cleanClient !== state.lastClientVersion);
      if (state.latest?.version && currentVersion && compareVersions(currentVersion, state.latest.version) >= 0) {
        state.latest = { ...state.latest, status: 'current' };
      }
      if (state.dismissedVersion && currentVersion && compareVersions(currentVersion, state.dismissedVersion) >= 0) {
        state.dismissedVersion = '';
      }
      const ts = now();
      const elapsed = state.checkedAtMs ? (ts - state.checkedAtMs) : Infinity;
      const shouldFetch = Boolean(force || (autoEnabled && (!state.checkedAtMs || elapsed >= ttlMs || clientUpgraded)));
      if (!shouldFetch) {
        if (cleanClient && state.lastClientVersion !== cleanClient) {
          state.lastClientVersion = cleanClient;
          save(state);
        }
        return formatReply(state, currentVersion, { cached: true, clientUpgraded, channel });
      }
      try {
        const result = await check(language ? { currentVersion, language, channel } : { currentVersion, channel });
        if (scope !== started) return formatReply(load(scope.channel), currentVersion);
        state = load(channel);
        const nextLatest = compactLatest(result, state);
        if (nextLatest) {
          state.checkedAtMs = ts;
          state.latest = nextLatest;
          if (cleanClient) state.lastClientVersion = cleanClient;
          save(state);
          return formatReply(state, currentVersion, { cached: false, clientUpgraded, channel });
        }
        // Rate-limited or transient status: back off slightly without wiping a previously known available update.
        if (result?.status === 'rate-limited') {
          state.checkedAtMs = ts - Math.max(0, ttlMs - 3600_000);
          if (cleanClient) state.lastClientVersion = cleanClient;
          save(state);
        }
        return { ...formatReply(state, currentVersion, { cached: false, clientUpgraded, channel }), checkStatus: result?.status || 'error' };
      } catch {
        if (scope !== started) return formatReply(load(scope.channel), currentVersion);
        state = load(channel);
        if (cleanClient && state.lastClientVersion !== cleanClient) {
          state.lastClientVersion = cleanClient;
          save(state);
        }
        return { ...formatReply(state, currentVersion, { cached: true, clientUpgraded, channel }), checkStatus: 'error' };
      }
    },
    async localizeNotes({ version, language, fetcher, project = projectInfo(), home, channel = 'stable' } = {}) {
      const started = setChannel(channel);
      channel = started.channel;
      const cleanVer = String(version || '').trim().replace(/^v/i, '');
      const lang = typeof language === 'string' ? language.trim() : '';
      if (!isSafeSemverTag(cleanVer) || !Object.hasOwn(RELEASE_GUIDE_BY_LANG, lang)) {
        return { version: cleanVer, language: lang, notes: '' };
      }
      const state = load(channel);
      const cached = state.latest?.version === cleanVer ? state.latest.localizedNotes?.[lang] : '';
      if (typeof cached === 'string' && cached.trim()) {
        return { version: cleanVer, language: lang, notes: cached };
      }
      const cacheKey = `${channel}:${cleanVer}:${lang}`;
      const missAt = localizedMisses.get(cacheKey);
      if (Number.isFinite(missAt) && localizedMissTtlMs > 0 && now() - missAt < localizedMissTtlMs) {
        return { version: cleanVer, language: lang, notes: '' };
      }
      const pending = localizedInflight.get(cacheKey);
      if (pending) return pending;
      const task = (async () => {
        const notes = await fetchLocalizedReleaseNotes({ version: cleanVer, language: lang, project, home, fetcher });
        if (scope !== started) return { version: cleanVer, language: lang, notes: '' };
        if (notes) {
          localizedMisses.delete(cacheKey);
          const latestState = load(channel);
          if (latestState.latest?.channel === channel && latestState.latest?.version === cleanVer) {
            latestState.latest = {
              ...latestState.latest,
              localizedNotes: {
                ...(latestState.latest.localizedNotes && typeof latestState.latest.localizedNotes === 'object' ? latestState.latest.localizedNotes : {}),
                [lang]: notes
              }
            };
            save(latestState);
          }
        } else {
          rememberLocalizedMiss(cacheKey, now());
        }
        return { version: cleanVer, language: lang, notes };
      })().finally(() => {
        if (localizedInflight.get(cacheKey) === task) localizedInflight.delete(cacheKey);
      });
      localizedInflight.set(cacheKey, task);
      return task;
    }
  };
}
