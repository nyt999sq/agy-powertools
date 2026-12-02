import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atomicJson, installPlugin, maintenancePaths } from '../lib/lifecycle.mjs';
import { collectPackage, encodePackage, releaseName, sha256 } from '../lib/package.mjs';
import { waitForRuntime } from '../lib/runtime-control.mjs';
import { runUpdateJob, updateStatus } from '../lib/update-manager.mjs';
import { checkForUpdates, compareVersions, createUpdateCheckStore, extractChangelogSection, extractReleaseNotesForLanguage, fetchLocalizedReleaseNotes, githubRepository, isSameMajorVersion } from '../lib/updates.mjs';

test('release comparison uses version numbers and stable/prerelease ordering',()=>{
  assert.equal(compareVersions('v2.11.0','2.9.9'),1);assert.equal(compareVersions('2.11.0','2.11.0'),0);
  assert.equal(compareVersions('2.10.0','2.11.0'),-1);assert.equal(compareVersions('2.11.0','2.11.0-rc.1'),1);
  assert.equal(compareVersions('2.11.0-rc.10','2.11.0-rc.2'),1);assert.equal(compareVersions('garbage','2.11.0'),null);
});

test('unconfigured or invalid repositories make no network request',async()=>{
  const fetcher=()=>{throw Error('Unexpected request');};
  assert.equal((await checkForUpdates({currentVersion:'2.11.0',project:{githubUrl:''},fetcher})).status,'unconfigured');
  for(const githubUrl of ['https://example.com/owner/repo','http://github.com/owner/repo','https://token@github.com/owner/repo']){
    assert.equal((await checkForUpdates({currentVersion:'2.11.0',project:{githubUrl},fetcher})).status,'invalid-config');
  }
  assert.deepEqual(githubRepository('https://github.com/owner/repo.git'),{owner:'owner',repo:'repo'});
});

test('update check queries only published releases and reports unavailable versions and failures honestly',async()=>{
  const options={currentVersion:'2.11.0',project:{githubUrl:'https://github.com/owner/repo'}};
  const fetcher=async(url,config)=>{assert.equal(url,'https://api.github.com/repos/owner/repo/releases/latest');assert.ok(config.signal);return new Response(JSON.stringify({tag_name:'v2.12.0',body:'Release notes',html_url:'https://untrusted.example/download'}));};
  const result=await checkForUpdates({...options,fetcher});assert.equal(result.status,'available');assert.equal(result.version,'2.12.0');assert.equal(result.notes,'Release notes');assert.equal(result.releaseUrl,'https://github.com/owner/repo/releases/tag/v2.12.0');
  for(const [code,status] of [[404,'no-release'],[429,'rate-limited'],[403,'rate-limited']])assert.equal((await checkForUpdates({...options,fetcher:async()=>new Response('',{status:code})})).status,status);
  assert.equal((await checkForUpdates({...options,fetcher:async()=>new Response(JSON.stringify({tag_name:'v2.11.0'}))})).status,'current');
  assert.equal((await checkForUpdates({...options,fetcher:async()=>new Response(JSON.stringify({tag_name:'v2.12.0',prerelease:true}))})).status,'unsupported-release');
  await assert.rejects(()=>checkForUpdates({...options,fetcher:async()=>{throw Error('offline');}}),/offline/);
  await assert.rejects(()=>checkForUpdates({...options,fetcher:async()=>new Response('{bad json')}));
});

test('createUpdateCheckStore throttles checks by TTL, triggers immediately on Antigravity client version upgrade, and persists dismissed versions (Issue #45)', async () => {
  assert.equal(isSameMajorVersion('2.16.2', '2.17.0'), true);
  assert.equal(isSameMajorVersion('2.16.2', '3.0.0'), false);

  const dir = mkdtempSync(join(tmpdir(), 'agy-update-store-'));
  try {
    let clock = 1_795_000_000_000;
    let fetches = 0;
    let remoteVersion = '2.17.0';
    const store = createUpdateCheckStore(dir, {
      now: () => clock,
      ttlMs: 12 * 3600_000,
      check: async ({ currentVersion }) => {
        fetches++;
        return {
          status: compareVersions(remoteVersion, currentVersion) > 0 ? 'available' : 'current',
          currentVersion,
          version: remoteVersion,
          releaseUrl: `https://github.com/WhiteBr1ck/agy-powertools/releases/tag/v${remoteVersion}`,
          notes: '## 中文说明\n- 新增自动检查更新',
          canInstall: true
        };
      }
    });

    // 1. Cold check hits network once and persists latest
    const first = await store.autoCheck({ currentVersion: '2.16.2', clientVersion: '2.35.1', autoEnabled: true });
    assert.equal(fetches, 1);
    assert.equal(first.status, 'available');
    assert.equal(first.version, '2.17.0');
    assert.equal(first.cached, false);

    // 2. Within 12h TTL and same client version -> serves cached state without network call
    clock += 3 * 3600_000;
    const second = await store.autoCheck({ currentVersion: '2.16.2', clientVersion: '2.35.1', autoEnabled: true });
    assert.equal(fetches, 1);
    assert.equal(second.cached, true);
    assert.equal(second.version, '2.17.0');

    // 3. Antigravity client upgrades (2.35.1 -> 2.36.0) -> bypasses 12h TTL immediately
    clock += 60_000;
    remoteVersion = '2.17.1';
    const upgraded = await store.autoCheck({ currentVersion: '2.16.2', clientVersion: '2.36.0', autoEnabled: true });
    assert.equal(fetches, 2);
    assert.equal(upgraded.clientUpgraded, true);
    assert.equal(upgraded.version, '2.17.1');

    // 4. Dismiss persists across reloads and clears automatically once plugin catches up
    const dismissed = store.dismiss('2.17.1', '2.16.2');
    assert.equal(dismissed.dismissedVersion, '2.17.1');
    const reloaded = createUpdateCheckStore(dir, { now: () => clock });
    assert.equal(reloaded.snapshot('2.16.2').dismissedVersion, '2.17.1');
    const caughtUp = reloaded.snapshot('2.17.1');
    assert.equal(caughtUp.status, 'current');
    assert.equal(caughtUp.dismissedVersion, '');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('checkForUpdates falls back to GitHub web redirect and .sha256 verification on 403/429 without auth', async () => {
  const options = { currentVersion: '2.16.3', project: { githubUrl: 'https://github.com/owner/repo' } };
  const digest = 'b'.repeat(64);
  const pkg = 'agy-powertools-v2.17.1.bundle.gz';
  const calls = [];
  const timeouts = [];
  const res = await checkForUpdates({
    ...options,
    fetcher: async (url, init = {}) => {
      assert.equal(init.headers?.Authorization, undefined);
      calls.push(url);
      timeouts.push(init.timeoutMs);
      if (url.startsWith('https://api.github.com/')) return new Response('', { status: 403 });
      if (url === 'https://github.com/owner/repo/releases/latest') {
        assert.equal(init.method, 'HEAD');
        assert.equal(init.redirect, 'manual');
        return new Response(null, { status: 302, headers: { location: 'https://github.com/owner/repo/releases/tag/v2.17.1' } });
      }
      if (url === `https://github.com/owner/repo/releases/download/v2.17.1/${pkg}.sha256`) {
        return new Response(null, { status: 302, headers: { location: 'https://release-assets.githubusercontent.com/checksum' } });
      }
      if (url === 'https://release-assets.githubusercontent.com/checksum') return new Response(`${digest}  ${pkg}\n`, { status: 200 });
      if (url === `https://github.com/owner/repo/releases/download/v2.17.1/${pkg}`) {
        assert.equal(init.method, 'HEAD');
        return new Response(null, { status: 302, headers: { location: 'https://release-assets.githubusercontent.com/bundle' } });
      }
      throw new Error('Unexpected URL: ' + url);
    }
  });
  assert.equal(res.status, 'available');
  assert.equal(res.version, '2.17.1');
  assert.equal(res.canInstall, true);
  assert.equal(res.asset?.sha256, digest);
  assert.equal(calls.length, 5);
  assert.equal(timeouts[0], 11000);
  assert.ok(timeouts[1] > 11000 && timeouts[1] <= 18000);

  // Already current skips asset probes; /releases redirect reports no-release
  const curCalls = [];
  const cur = await checkForUpdates({
    ...options,
    currentVersion: '2.17.1',
    fetcher: async url => {
      curCalls.push(url);
      return url.startsWith('https://api.github.com/')
        ? new Response('', { status: 429 })
        : new Response(null, { status: 302, headers: { location: '/owner/repo/releases/tag/v2.17.1' } });
    }
  });
  assert.equal(cur.status, 'current');
  assert.equal(curCalls.length, 2);

  const noRel = await checkForUpdates({
    ...options,
    fetcher: async url => url.startsWith('https://api.github.com/')
      ? new Response('', { status: 403 })
      : new Response(null, { status: 302, headers: { location: 'https://github.com/owner/repo/releases' } })
  });
  assert.equal(noRel.status, 'no-release');
});

test('web fallback enforces origin, tag, checksum, and transient-error guards', async () => {
  const options = { currentVersion: '2.16.3', project: { githubUrl: 'https://github.com/owner/repo' } };
  const digest = 'c'.repeat(64);
  const pkg = 'agy-powertools-v2.17.1.bundle.gz';

  for (const badLoc of ['https://evil.example/owner/repo/releases/tag/v2.17.1', 'https://github.com/other/repo/releases/tag/v2.17.1', 'https://github.com/owner/repo/releases/tag/v2.17.1?q=1']) {
    const res = await checkForUpdates({
      ...options,
      fetcher: async url => url.startsWith('https://api.github.com/')
        ? new Response('', { status: 403 })
        : new Response(null, { status: 302, headers: { location: badLoc } })
    });
    assert.equal(res.status, 'rate-limited');
  }

  const pre = await checkForUpdates({
    ...options,
    fetcher: async url => url.startsWith('https://api.github.com/')
      ? new Response('', { status: 403 })
      : new Response(null, { status: 302, headers: { location: 'https://github.com/owner/repo/releases/tag/v2.18.0-rc.1' } })
  });
  assert.equal(pre.status, 'unsupported-release');

  const withTag = fn => checkForUpdates({
    ...options,
    fetcher: async (url, init) => {
      if (url.startsWith('https://api.github.com/')) return new Response('', { status: 403 });
      if (url.endsWith('/releases/latest')) return new Response(null, { status: 302, headers: { location: 'https://github.com/owner/repo/releases/tag/v2.17.1' } });
      return fn(url, init);
    }
  });

  // Invalid checksum / oversized checksum / untrusted redirect -> available with canInstall=false
  const badSha = await withTag(() => new Response(`${digest}  wrong.bundle.gz\n`, { status: 200 }));
  assert.equal(badSha.status, 'available');
  assert.equal(badSha.canInstall, false);

  const badShaHop = await withTag(() => new Response(null, { status: 302, headers: { location: 'https://evil.example/pkg.sha256' } }));
  assert.equal(badShaHop.status, 'available');
  assert.equal(badShaHop.canInstall, false);

  const oversizedHeader = await withTag(() => new Response(`${digest}  ${pkg}\n`, { status: 200, headers: { 'content-length': '8192' } }));
  assert.equal(oversizedHeader.status, 'available');
  assert.equal(oversizedHeader.canInstall, false);

  const oversizedStream = await withTag(() => new Response('x'.repeat(5000), { status: 200 }));
  assert.equal(oversizedStream.status, 'available');
  assert.equal(oversizedStream.canInstall, false);

  const badHop = await withTag(url => url.endsWith('.sha256')
    ? new Response(`${digest}  ${pkg}\n`, { status: 200 })
    : new Response(null, { status: 302, headers: { location: 'https://evil.example/pkg.gz' } }));
  assert.equal(badHop.status, 'available');
  assert.equal(badHop.canInstall, false);

  // Same-origin github.com asset redirect must be followed rather than blindly accepted
  const githubHop404 = await withTag(url => {
    if (url.endsWith('.sha256')) return new Response(`${digest}  ${pkg}\n`, { status: 200 });
    if (url === `https://github.com/owner/repo/releases/download/v2.17.1/${pkg}`) {
      return new Response(null, { status: 301, headers: { location: `https://github.com/Owner/Repo/releases/download/v2.17.1/${pkg}` } });
    }
    if (url === `https://github.com/Owner/Repo/releases/download/v2.17.1/${pkg}`) {
      return new Response('', { status: 404 });
    }
    throw new Error('Unexpected URL: ' + url);
  });
  assert.equal(githubHop404.status, 'available');
  assert.equal(githubHop404.canInstall, false);

  const githubHopOk = await withTag(url => {
    if (url.endsWith('.sha256')) return new Response(`${digest}  ${pkg}\n`, { status: 200 });
    if (url === `https://github.com/owner/repo/releases/download/v2.17.1/${pkg}`) {
      return new Response(null, { status: 301, headers: { location: `https://github.com/Owner/Repo/releases/download/v2.17.1/${pkg}` } });
    }
    if (url === `https://github.com/Owner/Repo/releases/download/v2.17.1/${pkg}`) {
      return new Response(null, { status: 302, headers: { location: 'https://release-assets.githubusercontent.com/bundle' } });
    }
    throw new Error('Unexpected URL: ' + url);
  });
  assert.equal(githubHopOk.status, 'available');
  assert.equal(githubHopOk.canInstall, true);

  // Transient 503 during checksum fetch or bundle HEAD probe -> rate-limited (does not falsely downgrade canInstall)
  const transientSha = await withTag(() => new Response('', { status: 503 }));
  assert.equal(transientSha.status, 'rate-limited');

  const transientAsset = await withTag(url => url.endsWith('.sha256')
    ? new Response(`${digest}  ${pkg}\n`, { status: 200 })
    : new Response('', { status: 503 }));
  assert.equal(transientAsset.status, 'rate-limited');
});

test('createUpdateCheckStore preserves cached release notes when web fallback returns empty notes for the same version', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-update-notes-preserve-'));
  try {
    let clock = 1_796_000_000_000;
    const store = createUpdateCheckStore(dir, {
      now: () => clock,
      check: async ({ currentVersion }) => ({
        status: 'available',
        currentVersion,
        version: '2.17.2',
        releaseUrl: 'https://github.com/owner/repo/releases/tag/v2.17.2',
        notes: '',
        canInstall: true
      })
    });

    // Seed with full API notes
    const seeded = store.recordResult({
      status: 'available',
      version: '2.17.2',
      releaseUrl: 'https://github.com/owner/repo/releases/tag/v2.17.2',
      notes: '## Highlights\n- Fix rate limit fallback',
      canInstall: true
    }, { currentVersion: '2.17.1' });
    assert.equal(seeded.notes, '## Highlights\n- Fix rate limit fallback');

    // Web fallback result with empty notes for SAME version preserves cached notes via recordResult
    const afterRecord = store.recordResult({
      status: 'available',
      version: '2.17.2',
      releaseUrl: 'https://github.com/owner/repo/releases/tag/v2.17.2',
      notes: '',
      canInstall: true
    }, { currentVersion: '2.17.1' });
    assert.equal(afterRecord.notes, '## Highlights\n- Fix rate limit fallback');

    // Also preserved via forced autoCheck returning web fallback with empty notes for SAME version
    clock += 1000;
    const afterAuto = await store.autoCheck({ currentVersion: '2.17.1', force: true });
    assert.equal(afterAuto.notes, '## Highlights\n- Fix rate limit fallback');

    // Newer version with empty notes does NOT inherit stale notes from older version
    const newerEmpty = store.recordResult({
      status: 'available',
      version: '2.17.3',
      releaseUrl: 'https://github.com/owner/repo/releases/tag/v2.17.3',
      notes: '',
      canInstall: true
    }, { currentVersion: '2.17.1' });
    assert.equal(newerEmpty.version, '2.17.3');
    assert.equal(newerEmpty.notes, '');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('extractReleaseNotesForLanguage filters bilingual release bodies and preserves single-language notes', () => {
  const bilingual = [
    '## 中文更新说明',
    '- **新增功能**：支持子智能体',
    '',
    '---',
    '',
    '## English Release Notes',
    '- **Subagents**: Delegates tasks cleanly'
  ].join('\n');

  const zhCn = extractReleaseNotesForLanguage(bilingual, 'zh-CN');
  assert.match(zhCn, /^## 中文更新说明/);
  assert.doesNotMatch(zhCn, /English Release Notes/);

  const zhTw = extractReleaseNotesForLanguage(bilingual, 'zh-TW');
  assert.match(zhTw, /說明/);
  assert.doesNotMatch(zhTw, /English Release Notes/);

  for (const lang of ['en', 'vi', 'fr']) {
    const en = extractReleaseNotesForLanguage(bilingual, lang);
    assert.match(en, /^## English Release Notes/);
    assert.doesNotMatch(en, /中文更新说明/);
  }

  const single = '## 中文说明\n- 新增功能';
  assert.equal(extractReleaseNotesForLanguage(single, 'en'), single);
});

test('extractChangelogSection extracts exact stable and prerelease sections without bleeding or unsafe tag injection', () => {
  const guideVi = readFileSync(new URL('../docs/README_VI.md', import.meta.url), 'utf8');
  const section = extractChangelogSection(guideVi, '2.18.0');
  assert.match(section, /Tác nhân phụ \(Powertools\)/);
  assert.doesNotMatch(section, /###\s*v?2\.17\./);
  assert.equal(extractChangelogSection(guideVi, '2.99.99'), '');
  assert.equal(extractChangelogSection('### v2.18.01\n- Other', '2.18.0'), '');

  // Prerelease semver tags are supported without falsely matching stable versions
  const mixed = [
    '### v2.19.0-beta.1',
    '- Beta preview notes',
    '',
    '### v2.19.0',
    '- Stable release notes',
    '',
    '### v2.19.0-beta.10',
    '- Beta 10 notes'
  ].join('\n');
  assert.equal(extractChangelogSection(mixed, '2.19.0-beta.1'), '- Beta preview notes');
  assert.equal(extractChangelogSection(mixed, '2.19.0'), '- Stable release notes');
  assert.equal(extractChangelogSection(mixed, '2.19.0-beta.10'), '- Beta 10 notes');

  // Traversal/injection versions are strictly rejected
  for (const bad of ['../2.18.0', '2.18.0-a..b', '2.18.0-foo/bar', '2.18.0-foo?x=1', '2.18.0-.beta']) {
    assert.equal(extractChangelogSection(mixed, bad), '', `Expected invalid tag to be rejected: ${bad}`);
  }
});

test('fetchLocalizedReleaseNotes supports prerelease tags, rejects unsafe tags, and drains untrusted finalUrl bodies', async () => {
  const seenUrls = [];
  const preNotes = await fetchLocalizedReleaseNotes({
    version: 'v2.19.0-beta.1',
    language: 'vi',
    project: { githubUrl: 'https://github.com/WhiteBr1ck/agy-powertools' },
    fetcher: async url => {
      seenUrls.push(url);
      return new Response('### v2.19.0-beta.1\n- Bản thử nghiệm\n\n### v2.18.0\n- Cũ', { status: 200 });
    }
  });
  assert.deepEqual(seenUrls, ['https://raw.githubusercontent.com/WhiteBr1ck/agy-powertools/v2.19.0-beta.1/docs/README_VI.md']);
  assert.equal(preNotes, '- Bản thử nghiệm');

  // Path traversal / injection tags must make zero network calls
  for (const bad of ['../main', '2.19.0-a..b', '2.19.0-a/b', '2.19.0-a#frag']) {
    const res = await fetchLocalizedReleaseNotes({
      version: bad,
      language: 'vi',
      project: { githubUrl: 'https://github.com/WhiteBr1ck/agy-powertools' },
      fetcher: async () => { throw new Error('Should not fetch for unsafe tag: ' + bad); }
    });
    assert.equal(res, '');
  }

  // Untrusted finalUrl must drain response body before returning empty
  let cancelled = false;
  const untrusted = await fetchLocalizedReleaseNotes({
    version: '2.19.0',
    language: 'vi',
    project: { githubUrl: 'https://github.com/WhiteBr1ck/agy-powertools' },
    fetcher: async () => ({
      ok: true,
      url: 'https://evil.example/docs/README_VI.md',
      body: { cancel: async () => { cancelled = true; } }
    })
  });
  assert.equal(untrusted, '');
  assert.equal(cancelled, true, 'must drain body when finalUrl host validation fails');
});

test('checkForUpdates and createUpdateCheckStore fetch, cache, negatively cache misses with TTL, and dedupe inflight localized notes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-update-localize-'));
  try {
    const releasePayload = {
      tag_name: 'v2.18.0',
      body: '## 中文更新说明\n- 新增子智能体\n\n---\n\n## English Release Notes\n- Added Subagents',
      assets: []
    };
    const guidePayload = '## Lịch sử phiên bản\n\n### v2.18.0\n- **Tác nhân phụ**: Hỗ trợ đầy đủ Tiếng Việt.\n\n### v2.17.3\n- Bản cũ';

    let guideHits = 0;
    const okResult = await checkForUpdates({
      currentVersion: '2.17.3',
      language: 'vi',
      project: { githubUrl: 'https://github.com/WhiteBr1ck/agy-powertools' },
      fetcher: async url => {
        if (url === 'https://api.github.com/repos/WhiteBr1ck/agy-powertools/releases/latest') {
          return new Response(JSON.stringify(releasePayload), { status: 200 });
        }
        if (url === 'https://raw.githubusercontent.com/WhiteBr1ck/agy-powertools/v2.18.0/docs/README_VI.md') {
          guideHits++;
          return new Response(guidePayload, { status: 200 });
        }
        throw new Error('Unexpected URL: ' + url);
      }
    });
    assert.equal(guideHits, 1);
    assert.equal(okResult.status, 'available');
    assert.match(okResult.localizedNotes?.vi || '', /Tác nhân phụ/);

    // 404 from raw.githubusercontent.com must fail-open and still return available update
    const failOpen = await checkForUpdates({
      currentVersion: '2.17.3',
      language: 'vi',
      project: { githubUrl: 'https://github.com/WhiteBr1ck/agy-powertools' },
      fetcher: async url => {
        if (url.startsWith('https://api.github.com/')) return new Response(JSON.stringify(releasePayload), { status: 200 });
        return new Response('Not found', { status: 404 });
      }
    });
    assert.equal(failOpen.status, 'available');
    assert.equal(failOpen.localizedNotes, undefined);

    // Store caches localizedNotes, negatively caches misses with TTL, and dedupes concurrent requests
    let clock = 1_800_000_000_000;
    let storeFetches = 0;
    const store = createUpdateCheckStore(dir, { now: () => clock, localizedMissTtlMs: 600_000 });
    store.recordResult({
      status: 'available',
      version: '2.18.0',
      releaseUrl: 'https://github.com/WhiteBr1ck/agy-powertools/releases/tag/v2.18.0',
      notes: releasePayload.body,
      canInstall: true
    }, { currentVersion: '2.17.3' });

    // 1. Concurrent localizeNotes calls share one in-flight fetch
    let releaseDeferred;
    const inflightPromise = new Promise(r => { releaseDeferred = r; });
    const reqA = store.localizeNotes({
      version: '2.18.0',
      language: 'vi',
      project: { githubUrl: 'https://github.com/WhiteBr1ck/agy-powertools' },
      fetcher: async () => {
        storeFetches++;
        await inflightPromise;
        return new Response(guidePayload, { status: 200 });
      }
    });
    const reqB = store.localizeNotes({
      version: '2.18.0',
      language: 'vi',
      project: { githubUrl: 'https://github.com/WhiteBr1ck/agy-powertools' },
      fetcher: async () => { throw new Error('Concurrent call must share inflight promise'); }
    });
    releaseDeferred();
    const [fetchedA, fetchedB] = await Promise.all([reqA, reqB]);
    assert.equal(storeFetches, 1);
    assert.match(fetchedA.notes, /Tác nhân phụ/);
    assert.equal(fetchedB.notes, fetchedA.notes);

    // 2. Subsequent call serves persisted cache without hitting network
    const cached = await store.localizeNotes({
      version: '2.18.0',
      language: 'vi',
      project: { githubUrl: 'https://github.com/WhiteBr1ck/agy-powertools' },
      fetcher: async () => { throw new Error('Should use cached localizedNotes'); }
    });
    assert.equal(cached.notes, fetchedA.notes);
    assert.match(store.snapshot('2.17.3').localizedNotes?.vi || '', /Tác nhân phụ/);

    // 3. 404 miss is negatively cached for TTL, then retried once TTL expires
    let frFetches = 0;
    const frMiss1 = await store.localizeNotes({
      version: '2.18.0',
      language: 'fr',
      project: { githubUrl: 'https://github.com/WhiteBr1ck/agy-powertools' },
      fetcher: async () => { frFetches++; return new Response('Not found', { status: 404 }); }
    });
    assert.equal(frMiss1.notes, '');
    assert.equal(frFetches, 1);

    clock += 60_000;
    const frMissCached = await store.localizeNotes({
      version: '2.18.0',
      language: 'fr',
      project: { githubUrl: 'https://github.com/WhiteBr1ck/agy-powertools' },
      fetcher: async () => { frFetches++; return new Response('### v2.18.0\n- Français', { status: 200 }); }
    });
    assert.equal(frMissCached.notes, '');
    assert.equal(frFetches, 1, 'must respect negative cache within TTL');

    clock += 600_000;
    const frAfterTtl = await store.localizeNotes({
      version: '2.18.0',
      language: 'fr',
      project: { githubUrl: 'https://github.com/WhiteBr1ck/agy-powertools' },
      fetcher: async () => { frFetches++; return new Response('### v2.18.0\n- Français', { status: 200 }); }
    });
    assert.equal(frAfterTtl.notes, '- Français');
    assert.equal(frFetches, 2, 'must retry after negative cache TTL expires');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});


test('an update rolls back when the renderer is healthy but the candidate sidecar exits', async t => {
  const home = mkdtempSync(join(tmpdir(), 'agy-update-rollback-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const paths = maintenancePaths(home);
  mkdirSync(dirname(paths.config), { recursive: true });
  atomicJson(paths.config, { plugins: {} });
  const root = fileURLToPath(new URL('../', import.meta.url));
  const previous = collectPackage(root);
  await installPlugin({ home, bundle: previous, stop: async () => {} });

  const candidate = structuredClone(previous);
  candidate.version = '9.9.9';
  for (const file of candidate.files) {
    if (!['package.json', 'package-lock.json', 'plugin.json', 'sidecars/inspector/sidecar.json', 'lib/native-client.js', 'lib/native-ui.js'].includes(file.path)) continue;
    const source = Buffer.from(file.data, 'base64').toString('utf8');
    const bytes = Buffer.from(source.replaceAll(previous.version, candidate.version));
    file.data = bytes.toString('base64');
    file.sha256 = sha256(bytes);
  }
  const bytes = encodePackage(candidate);
  const job = join(paths.data, 'jobs', 'renderer-rollback');
  mkdirSync(job, { recursive: true });
  const runtime = join(paths.data, 'runtime');
  const pid = process.pid + 1;
  let sidecarAlive = true;
  const probe = t.mock.method(process, 'kill', (checkedPid, signal) => {
    assert.equal(checkedPid, pid);
    assert.equal(signal, 0);
    if (!sidecarAlive) throw Object.assign(new Error('Sidecar exited'), { code: 'ESRCH' });
    return true;
  });
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, 'http://127.0.0.1:45679/health');
    throw new DOMException('Test health timeout', 'TimeoutError');
  });
  const verifyRenderer = t.mock.fn(async () => {
    assert.equal(probe.mock.callCount(), 1);
    await Promise.resolve();
    sidecarAlive = false;
    return { id: 'agy-powertools', version: candidate.version, healthy: true, verification: 'renderer' };
  });
  const plan = {
    format: 1, home, job, version: candidate.version,
    asset: {
      name: releaseName(candidate.version), sha256: sha256(bytes),
      url: 'https://github.com/test/project/releases/download/v9.9.9/package.bundle.gz'
    }
  };
  await assert.rejects(runUpdateJob(plan, {
    fetcher: async () => new Response(bytes),
    verify: async ({ paths: activePaths, version }) => {
      assert.equal(JSON.parse(readFileSync(join(activePaths.installed, 'plugin.json'), 'utf8')).version, candidate.version);
      mkdirSync(runtime, { recursive: true });
      writeFileSync(join(runtime, `${pid}-aced.json`), JSON.stringify({ id: 'agy-powertools', version, port: 45679, token: 'a'.repeat(48) }));
      return waitForRuntime(runtime, version, { timeout: 150, verifyRenderer });
    }
  }), error => error.rolledBack === true && /新版本未能正常启动/.test(error.message));
  assert.equal(verifyRenderer.mock.callCount(), 1);
  assert.equal(updateStatus(home).status, 'rolled-back');
  assert.equal(JSON.parse(readFileSync(join(paths.installed, 'plugin.json'), 'utf8')).version, previous.version);
  assert.equal(JSON.parse(readFileSync(paths.config, 'utf8')).plugins['agy-powertools'].enabled, true);
  assert.equal(existsSync(job), false);
});

test('createUpdateCheckStore clears localized release-notes miss cache when recordResult supplies localizedNotes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-update-miss-clear-'));
  try {
    let clock = 1_796_100_000_000;
    let fetchCount = 0;
    const fetcher = async () => {
      fetchCount++;
      return new Response('', { status: 404 });
    };
    const store = createUpdateCheckStore(dir, {
      now: () => clock,
      localizedMissTtlMs: 60_000
    });

    // Seed an available release without Japanese notes
    store.recordResult({
      status: 'available',
      version: '2.19.4',
      channel: 'stable',
      releaseUrl: 'https://github.com/owner/repo/releases/tag/v2.19.4',
      notes: 'English notes',
      canInstall: true
    }, { currentVersion: '2.19.3' });

    // First localizeNotes call misses (404) and populates miss cache
    const miss1 = await store.localizeNotes({ version: '2.19.4', language: 'ja', channel: 'stable', fetcher });
    assert.equal(miss1.notes, '');
    assert.equal(fetchCount, 1);

    // Second call within TTL hits miss cache without re-fetching
    const miss2 = await store.localizeNotes({ version: '2.19.4', language: 'ja', channel: 'stable', fetcher });
    assert.equal(miss2.notes, '');
    assert.equal(fetchCount, 1);

    // recordResult with Japanese notes must clear the miss entry for stable:2.19.4:ja
    store.recordResult({
      status: 'available',
      version: '2.19.4',
      channel: 'stable',
      releaseUrl: 'https://github.com/owner/repo/releases/tag/v2.19.4',
      notes: 'English notes',
      localizedNotes: { ja: '日本語リリースノート' },
      canInstall: true
    }, { currentVersion: '2.19.3' });

    // Remove persisted localizedNotes from disk to verify the in-memory miss cache was actually cleared
    const persisted = JSON.parse(readFileSync(join(dir, 'update-check.json'), 'utf8'));
    delete persisted.latest.localizedNotes;
    writeFileSync(join(dir, 'update-check.json'), JSON.stringify(persisted));

    const retry = await store.localizeNotes({ version: '2.19.4', language: 'ja', channel: 'stable', fetcher });
    assert.equal(retry.notes, '');
    assert.equal(fetchCount, 2, 'miss cache entry must have been cleared by recordResult');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
