import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { startNativeIntegration } from '../lib/native-host.mjs';
import { createSettingsStore } from '../lib/settings.mjs';
import { renderAuxPaneHtml } from '../lib/sidecar-ui.mjs';
import { checkForUpdates, compareVersions, createUpdateCheckStore } from '../lib/updates.mjs';

const project = { githubUrl: 'https://github.com/example/project' };
const api = 'https://api.github.com/repos/example/project/releases';
const currentVersion = '2.20.0-beta.1';
function check(channel, payload) {
  return checkForUpdates({
    project, currentVersion, channel,
    fetcher: async (url, init) => {
      assert.equal(url, api + (channel === 'beta' ? '?per_page=10' : '/latest'));
      assert.equal(init.redirect, 'error');
      return Response.json(payload);
    }
  });
}

test('SemVer precedence and malformed identifiers', () => {
  const ordered = ['2.19.1', ...['alpha', 'alpha.1', 'alpha.beta', 'beta', 'beta.1', 'beta.2',
    'beta.11', 'beta.99999999999999999999', 'beta.A', 'beta.a', 'rc.1'].map(pre => '2.20.0-' + pre), '2.20.0'];
  for (let i = 1; i < ordered.length; i++) {
    assert.equal(compareVersions(ordered[i - 1], ordered[i]), -1);
    assert.equal(compareVersions(ordered[i], ordered[i - 1]), 1);
  }
  assert.equal(compareVersions('v2.20.0-0a+build.001', '2.20.0-0a+other'), 0);
  for (const invalid of ['01.2.3', '1.02.3', '1.2.03', '1.0.0-01', '1.0.0-beta.00',
    '1.0.0-alpha..2', '1.0.0-.1', '1.0.0-alpha.', '1.0.0+build..2', '1.0.0+', '1.0.0-β', null]) {
    assert.equal(compareVersions(invalid, '1.0.0'), null);
    assert.equal(compareVersions('1.0.0', invalid), null);
  }
});

test('stable skips previews and only upgrades a beta installation once stable catches up', async () => {
  for (const channel of [undefined, 'stable', 'invalid']) {
    const older = await check(channel, { tag_name: 'v2.19.1' });
    assert.equal(older.status, 'current');
    assert.equal(older.channel, 'stable');
    assert.equal(older.canInstall, false);
    assert.equal((await check(channel, { tag_name: 'v2.20.0' })).status, 'available');
    for (const release of [{ draft: true, tag_name: 'v2.20.0' }, { prerelease: true, tag_name: 'v2.20.0' }, { tag_name: 'v2.20.0-beta.2' }]) {
      assert.equal((await check(channel, release)).status, 'unsupported-release');
    }
  }
});

test('beta chooses the highest valid published version with its own notes and verified asset', async () => {
  const name = 'agy-powertools-v2.20.0-beta.10.bundle.gz';
  const list = [
    { tag_name: 'v9.0.0', draft: true }, { tag_name: 'v8.0.0-01' }, null,
    { tag_name: 'v2.20.0-beta.10', prerelease: true, body: 'preview notes',
      assets: [{ name, state: 'uploaded', digest: 'sha256:' + 'a'.repeat(64) }] },
    { tag_name: '2.19.1' }, { tag_name: 'v2.20.0-beta.9', prerelease: true }
  ];
  const preview = await check('beta', list);
  assert.equal(preview.status, 'available');
  assert.equal(preview.prerelease, true);
  assert.equal(preview.channel, 'beta');
  assert.equal(preview.notes, 'preview notes');
  assert.equal(preview.canInstall, true);
  assert.equal(preview.asset.url, project.githubUrl + '/releases/download/v2.20.0-beta.10/' + name);
  const final = await check('beta', [...list, { tag_name: 'v2.20.0' }]);
  assert.equal(final.version, '2.20.0');
  assert.equal(final.prerelease, false);
  assert.equal((await check('beta', list.slice(0, 3))).status, 'no-release');
});

test('beta enforces response status, redirect policy and byte limit', async () => {
  const request = response => checkForUpdates({ channel: 'beta', project, currentVersion, fetcher: async url => {
    assert.equal(url, api + '?per_page=10');
    return response;
  } });
  for (const status of [403, 429]) assert.equal((await request(new Response(null, { status }))).status, 'rate-limited');
  const redirected = Response.json([]);
  Object.defineProperty(redirected, 'url', { value: 'https://other.example/releases' });
  for (const response of [new Response(null, { status: 302 }), new Response(null, { status: 503 }),
    Response.json({}), new Response('[]', { headers: { 'content-length': '1048577' } }),
    new Response(' '.repeat(1048576) + '[]'), redirected]) {
    await assert.rejects(request(response));
  }
});

test('legacy cache, throttling, dismissals and late completions are channel scoped', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-update-channel-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'update-check.json');
  const stable = { status: 'available', version: '2.20.0', canInstall: true };
  writeFileSync(path, JSON.stringify({ checkedAtMs: Date.now(), latest: stable, dismissedVersion: stable.version }));
  let calls = 0;
  const pending = Promise.withResolvers();
  const store = createUpdateCheckStore(dir, { check: async ({ channel }) => {
    calls++;
    if (calls === 3) return pending.promise;
    if (calls === 2) return { status: 'rate-limited', channel };
    return channel === 'stable' ? stable : { ...stable, channel, version: '2.21.0-beta.1', prerelease: true };
  } });
  const auto = (channel, extra) => store.autoCheck({ currentVersion, channel, ...extra });
  assert.equal((await auto('stable')).dismissedVersion, stable.version);
  assert.equal(calls, 0);
  const beta = await auto('beta');
  assert.equal(beta.dismissedVersion, '');
  assert.equal(beta.cached, false);
  assert.equal(beta.prerelease, true);
  assert.equal(JSON.parse(readFileSync(path)).latest.channel, 'beta');
  assert.equal(JSON.parse(readFileSync(path)).latest.prerelease, true);
  store.dismiss(beta.version, currentVersion, 'beta');
  const limited = await auto('beta', { force: true });
  assert.equal(limited.checkStatus, 'rate-limited');
  assert.equal(limited.version, beta.version);
  assert.equal(store.snapshot(currentVersion, 'stable').version, '');
  const oldRequest = auto('beta', { force: true });
  store.setChannel('stable');
  const disabled = await auto('stable', { autoEnabled: false });
  assert.equal(disabled.status, 'idle');
  assert.equal(disabled.dismissedVersion, '');
  assert.equal(calls, 3);
  assert.equal((await auto('stable')).version, stable.version);
  pending.resolve(beta);
  assert.equal((await oldRequest).version, stable.version);
  assert.equal(store.snapshot(currentVersion, 'stable').channel, 'stable');
  assert.equal(JSON.parse(readFileSync(path)).latest.version, stable.version);
});

test('native host uses the saved channel for startup, manual checks, localization, dismissal and install', async t => {
  const home = mkdtempSync(join(tmpdir(), 'agy-native-channel-'));
  const dataDir = join(home, '.gemini', 'antigravity', 'plugin_data', 'agy-powertools');
  mkdirSync(dataDir, { recursive: true });
  const file = join(dataDir, 'update-check.json'), portFile = join(home, 'port');
  writeFileSync(portFile, '12367\n');
  const stored = createSettingsStore(dataDir);
  stored.set({ language: 'en', proxyEnabled: true, proxyUrl: 'http://127.0.0.1:1', proxyBypass: '*' });
  // Model the settings contract independently of the settings schema rollout.
  let channel = 'beta';
  const settings = {
    get: () => ({ ...stored.get(), updateChannel: channel }),
    set(patch) { channel = patch.updateChannel; return this.get(); }
  };
  const origin = 'https://127.0.0.1:5131', beta = '99.1.0-beta.1', stable = '99.0.0';
  const urls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.startsWith('http://127.0.0.1:12367/')) return Response.json([{
      id: 'w', type: 'page', title: 'Antigravity', url: origin + '/c/a',
      webSocketDebuggerUrl: 'ws://127.0.0.1:12367/devtools/page/a'
    }]);
    urls.push(url);
    if (url.endsWith('/releases?per_page=10')) return Response.json([{ tag_name: 'v' + beta, prerelease: true }]);
    if (url.endsWith('/releases/latest')) return Response.json({ tag_name: 'v' + stable });
    if (url.endsWith('/v' + beta + '/docs/README_FR.md')) return new Response('### v' + beta + '\nNotes FR');
    assert.fail(url);
  });
  let receive, reply, installChannel;
  const host = startNativeIntegration({
    portFile, home, dataDir, settings, onStatus() {}, parseSessionData: () => ({}), discover: async () => [],
    installUpdate: async opts => { installChannel = opts.channel; return { status: 'preparing' }; },
    connect: async () => ({
      socket: { addEventListener() {}, close() {} }, onEvent(cb) { receive = cb; },
      async send(method, params) {
        if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
        if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
        if (method === 'Runtime.evaluate' && params?.expression?.includes('navigator.userAgent')) return { result: { value: { isHub: true } } };
        if (params?.expression?.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
          vm.runInNewContext(params.expression, { __agyPowertoolsReceive: (_id, value) => { reply = value; } });
        }
        return { result: { value: false } };
      }
    })
  });
  try {
    await host.ready;
    await receive({ method: 'Runtime.executionContextCreated', params: { context: { id: 1, origin, auxData: { isDefault: true, frameId: 'frame' } } } });
    const request = async (method, fields = {}) => {
      reply = null;
      await receive({ method: 'Runtime.bindingCalled', params: {
        name: '__agyPowertoolsHost', executionContextId: 1, payload: JSON.stringify({ id: 1, method, ...fields })
      } });
      assert.ok(reply && !reply.error, reply?.error);
      return reply;
    };
    assert.equal((await request('update.autoCheck')).version, beta);
    assert.equal((await request('update.check')).channel, 'beta');
    assert.equal((await request('update.localizeNotes', { version: beta, language: 'fr' })).notes, 'Notes FR');
    assert.equal(JSON.parse(readFileSync(file)).latest.localizedNotes.fr, 'Notes FR');
    assert.equal((await request('update.dismiss', { version: beta })).dismissedVersion, beta);
    await request('update.install', { version: beta, channel: 'stable' });
    assert.equal(installChannel, 'beta');
    await request('settings.set', { settings: { updateChannel: 'stable' } });
    assert.equal(JSON.parse(readFileSync(file)).latest, null);
    const switched = await request('update.autoCheck');
    assert.equal(switched.version, stable);
    assert.equal(switched.dismissedVersion, '');
    assert.equal(switched.prerelease, false);
    assert.equal(urls.filter(url => url.endsWith('?per_page=10')).length, 2);
    assert.equal(urls.at(-1).endsWith('/releases/latest'), true);
  } finally {
    await host();
    rmSync(home, { recursive: true, force: true });
  }
});

test('beta marks SemVer prerelease tags as prerelease even if release.prerelease is false, and sidecar main/UI stay prerelease-safe', async () => {
  const untickedBeta = await check('beta', [{ tag_name: 'v2.20.0-beta.2', prerelease: false }]);
  assert.equal(untickedBeta.status, 'available');
  assert.equal(untickedBeta.prerelease, true);

  const mainSrc = readFileSync(new URL('../sidecars/inspector/main.mjs', import.meta.url), 'utf8');
  assert.match(mainSrc, /checkForUpdates\(\{[^}]*channel:\s*current\.updateChannel/);
  assert.match(mainSrc, /startUpdate\(\{[^}]*channel:\s*settings\.get\(\)\.updateChannel/);

  const sidecarHtml = renderAuxPaneHtml({ version: '2.20.0-beta.1', language: 'en' });
  const fnMatch = sidecarHtml.match(/function isVersionAtLeast\(cur, target\)\s*\{[\s\S]*?\n      \}/);
  assert.ok(fnMatch, 'expected isVersionAtLeast in rendered sidecar HTML');
  const isVersionAtLeast = vm.runInNewContext(`(${fnMatch[0]})`);
  assert.equal(isVersionAtLeast('2.20.0-beta.1', '2.20.0-beta.2'), false);
  assert.equal(isVersionAtLeast('2.20.0-beta.1', '2.20.0'), false);
  assert.equal(isVersionAtLeast('2.20.0-beta.10', '2.20.0-beta.2'), true);
  assert.equal(isVersionAtLeast('2.20.0', '2.20.0-beta.1'), true);
  assert.equal(isVersionAtLeast('2.20.0-beta.1', '2.20.0-beta.1'), true);
});

test('real createSettingsStore persists updateChannel end-to-end across settings.set, settings.reset, and settings.import', async t => {
  const prevNoProxy = process.env.NO_PROXY;
  process.env.NO_PROXY = '*';
  t.after(() => {
    if (prevNoProxy === undefined) delete process.env.NO_PROXY;
    else process.env.NO_PROXY = prevNoProxy;
  });
  const home = mkdtempSync(join(tmpdir(), 'agy-native-channel-real-'));
  const dataDir = join(home, '.gemini', 'antigravity', 'plugin_data', 'agy-powertools');
  mkdirSync(dataDir, { recursive: true });
  const file = join(dataDir, 'update-check.json'), portFile = join(home, 'port');
  writeFileSync(portFile, '12368\n');
  const stored = createSettingsStore(dataDir);
  stored.set({ language: 'en' });
  const origin = 'https://127.0.0.1:5132';
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.startsWith('http://127.0.0.1:12368/')) return Response.json([{
      id: 'w', type: 'page', title: 'Antigravity', url: origin + '/c/a',
      webSocketDebuggerUrl: 'ws://127.0.0.1:12368/devtools/page/a'
    }]);
    if (url.endsWith('/releases?per_page=10')) return Response.json([{ tag_name: 'v99.2.0-beta.1', prerelease: true }]);
    if (url.endsWith('/releases/latest')) return Response.json({ tag_name: 'v99.1.0' });
    assert.fail(url);
  });
  let receive, reply;
  const host = startNativeIntegration({
    portFile, home, dataDir, onStatus() {}, parseSessionData: () => ({}), discover: async () => [],
    connect: async () => ({
      socket: { addEventListener() {}, close() {} }, onEvent(cb) { receive = cb; },
      async send(method, params) {
        if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
        if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
        if (method === 'Runtime.evaluate' && params?.expression?.includes('navigator.userAgent')) return { result: { value: { isHub: true } } };
        if (params?.expression?.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
          vm.runInNewContext(params.expression, { __agyPowertoolsReceive: (_id, value) => { reply = value; } });
        }
        return { result: { value: false } };
      }
    })
  });
  try {
    await host.ready;
    await receive({ method: 'Runtime.executionContextCreated', params: { context: { id: 1, origin, auxData: { isDefault: true, frameId: 'frame' } } } });
    const request = async (method, fields = {}) => {
      reply = null;
      await receive({ method: 'Runtime.bindingCalled', params: {
        name: '__agyPowertoolsHost', executionContextId: 1, payload: JSON.stringify({ id: 1, method, ...fields })
      } });
      assert.ok(reply && !reply.error, reply?.error);
      return reply;
    };
    const setBeta = await request('settings.set', { settings: { updateChannel: 'beta' } });
    assert.equal(setBeta.updateChannel, 'beta');
    assert.equal((await request('update.autoCheck')).version, '99.2.0-beta.1');
    const resetRes = await request('settings.reset');
    assert.equal(resetRes.updateChannel, 'stable');
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).latest, null);
    assert.equal((await request('update.autoCheck')).version, '99.1.0');
    const importRes = await request('settings.import', {
      payload: { format: 'agy-powertools-settings', schemaVersion: 1, settings: { updateChannel: 'beta' } }
    });
    assert.equal(importRes.settings.updateChannel, 'beta');
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).latest, null);
  } finally {
    await host();
    rmSync(home, { recursive: true, force: true });
  }
});
