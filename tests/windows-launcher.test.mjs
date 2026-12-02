import test from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  WINDOWS_DIRECT_LAUNCHER_MARKER,
  WINDOWS_DIRECT_LAUNCHER_NAME,
  configureLaunchers,
  createWindowsDirectLauncher,
  inspectWindowsDirectLauncher,
  inspectWindowsShortcutBytes,
  removeWindowsDirectLauncher,
  restoreLaunchers,
  revealWindowsDirectLauncher,
  windowsDirectLauncherCliCommand,
  windowsDirectLauncherPath
} from '../lib/launcher.mjs';
import { inspectProxyRuntime } from '../lib/proxy.mjs';
import { createSettingsStore } from '../lib/settings.mjs';
import {
  buildWindowsDirectLaunchPlan,
  buildWindowsProxyEnv,
  buildWindowsTargetEnv,
  launchWindowsDirect,
  parseWindowsLaunchCliArgs,
  sanitizeWindowsLaunchPlanForOutput
} from '../scripts/launch-windows.mjs';

test('scripts/launch-windows.mjs builds dynamic proxy plans, scrubs env, clears stale proxy vars, and redacts secrets', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-win-direct-plan-'));
  try {
    const home = join(root, 'home');
    const dataDir = join(root, 'data');
    mkdirSync(dataDir, { recursive: true });
    const store = createSettingsStore(dataDir);
    const exe = join(home, 'AppData', 'Local', 'Programs', 'antigravity', 'Antigravity.exe');

    // 1. Proxy disabled preserves user external proxy and scrubs internal Electron/sidecar vars
    const offPlan = buildWindowsDirectLaunchPlan({
      platform: 'win32',
      home,
      dataDir,
      targetExe: exe,
      env: {
        HTTPS_PROXY: 'http://user-corp-proxy:8080',
        ELECTRON_RUN_AS_NODE: '1',
        NODE_OPTIONS: '--inspect',
        NODE_USE_ENV_PROXY: '1',
        ANTIGRAVITY_SIDECAR_TOKEN: 'secret-tok',
        ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:5000',
        ANTIGRAVITY_CSRF_TOKEN: 'csrf-tok',
        ANTIGRAVITY_AGENTAPI_EXE: 'C:\\stale\\language_server.exe',
        AGY_PROXY_URL: 'http://stale:7890',
        AGY_RELAUNCH_TARGET: 'C:\\stale\\Antigravity.exe',
        AGY_ONBOARDING_EMAIL: 'stale@example.com',
        AGY_POWERTOOLS_VERSION: '2.18.0',
        GITHUB_TOKEN: 'ghp_must_not_leak'
      }
    });
    assert.equal(offPlan.command, exe);
    assert.equal(offPlan.exe, exe);
    assert.equal(offPlan.cwd, dirname(exe));
    assert.deepEqual(offPlan.args, ['--remote-debugging-port=0']);
    assert.deepEqual(offPlan.appArgs, ['--remote-debugging-port=0']);
    assert.deepEqual(offPlan.proxyEnv, {});
    assert.equal(offPlan.env.HTTPS_PROXY, 'http://user-corp-proxy:8080');
    assert.equal(offPlan.env.ELECTRON_RUN_AS_NODE, undefined);
    assert.equal(offPlan.env.NODE_OPTIONS, undefined);
    assert.equal(offPlan.env.NODE_USE_ENV_PROXY, undefined);
    assert.equal(offPlan.env.ANTIGRAVITY_SIDECAR_TOKEN, undefined);
    assert.equal(offPlan.env.ANTIGRAVITY_LS_ADDRESS, undefined);
    assert.equal(offPlan.env.ANTIGRAVITY_CSRF_TOKEN, undefined);
    assert.equal(offPlan.env.ANTIGRAVITY_AGENTAPI_EXE, undefined);
    assert.equal(offPlan.env.AGY_PROXY_URL, undefined);
    assert.equal(offPlan.env.AGY_RELAUNCH_TARGET, undefined);
    assert.equal(offPlan.env.AGY_ONBOARDING_EMAIL, undefined);
    assert.equal(offPlan.env.AGY_POWERTOOLS_VERSION, undefined);
    assert.equal(inspectProxyRuntime(store.get(), offPlan.env).reason, 'disabled');

    // 2. Proxy enabled with credentials + forceHttp1 injects Chromium args, proxy env, GODEBUG, and passes runtime check
    const authUrl = 'socks5h://alice:super-secret-pw@127.0.0.1:7897';
    const enabledSettings = store.set({
      proxyEnabled: true,
      proxyUrl: authUrl,
      proxyBypass: '.internal, 10.0.0.0/8',
      proxyForceHttp1: true
    });
    const onPlan = buildWindowsDirectLaunchPlan({
      platform: 'win32',
      home,
      dataDir,
      targetExe: exe,
      env: {
        Http_Proxy: 'http://mixed-case-stale:8080',
        HTTPS_PROXY: 'http://user-corp-proxy:8080',
        GoDebug: 'http2client=0',
        ELECTRON_RUN_AS_NODE: '1',
        NODE_USE_ENV_PROXY: '1',
        ANTIGRAVITY_SIDECAR_PORT: '9999',
        GITHUB_TOKEN: 'ghp_must_not_leak'
      },
      extraArgs: ['C:\\work\\sample-project']
    });
    assert.deepEqual(onPlan.args, [
      '--remote-debugging-port=0',
      '--proxy-server=socks5://127.0.0.1:7897',
      '--proxy-bypass-list=localhost;127.0.0.1;[::1];.internal;10.0.0.0/8',
      'C:\\work\\sample-project'
    ]);
    assert.equal(onPlan.env.Http_Proxy, undefined);
    assert.equal(onPlan.env.GoDebug, undefined);
    for (const k of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy']) {
      assert.equal(onPlan.env[k], authUrl);
    }
    assert.equal(onPlan.env.NO_PROXY, 'localhost,127.0.0.1,::1,.internal,10.0.0.0/8');
    assert.equal(onPlan.env.no_proxy, onPlan.env.NO_PROXY);
    assert.equal(onPlan.env.GODEBUG, 'http2client=0');
    assert.equal(onPlan.env.NODE_USE_ENV_PROXY, undefined);
    assert.equal(onPlan.env.ANTIGRAVITY_SIDECAR_PORT, undefined);
    const rtOn = inspectProxyRuntime(enabledSettings, onPlan.env);
    assert.equal(rtOn.managedByPowertools, true);
    assert.equal(rtOn.reason, 'active');

    // Sanitized output masks credentials and omits unrelated process env secrets
    const safeOut = sanitizeWindowsLaunchPlanForOutput(onPlan);
    const safeJson = JSON.stringify(safeOut);
    assert.equal(safeJson.includes('super-secret-pw'), false);
    assert.equal(safeJson.includes('ghp_must_not_leak'), false);
    assert.equal(safeOut.proxy.displayUrl, 'socks5h://***@127.0.0.1:7897');
    assert.equal(safeOut.proxyEnv.HTTPS_PROXY, 'socks5h://***@127.0.0.1:7897');
    assert.equal(safeOut.proxyEnv.AGY_POWERTOOLS_PROXY_SPEC.includes('super-secret-pw'), false);
    assert.ok(safeOut.proxyEnv.AGY_POWERTOOLS_PROXY_SPEC.includes('socks5h://***@127.0.0.1:7897'));

    // 3. Disabling proxyForceHttp1 removes GODEBUG=http2client=0 while preserving user custom GODEBUG
    const h2Settings = store.set({ proxyUrl: 'http://127.0.0.1:4567', proxyForceHttp1: false });
    const h2Plan = buildWindowsDirectLaunchPlan({ platform: 'win32', home, dataDir, targetExe: exe, env: onPlan.env });
    assert.equal(h2Plan.env.GODEBUG, undefined);
    assert.ok(h2Plan.args.includes('--proxy-server=http://127.0.0.1:4567'));
    assert.equal(inspectProxyRuntime(h2Settings, h2Plan.env).reason, 'active');

    const customGoDebugEnv = buildWindowsTargetEnv({ GODEBUG: 'x509sha1=1' }, { enabled: true, url: 'http://127.0.0.1:4567', bypass: 'localhost,127.0.0.1,::1', forceHttp1: false, specKey: 'k' });
    assert.equal(customGoDebugEnv.GODEBUG, 'x509sha1=1');
    assert.deepEqual(buildWindowsProxyEnv({ enabled: false }), {});

    // 4. Disabling proxy clears plugin-managed proxy env and GODEBUG dynamically
    const disabledSettings = store.set({ proxyEnabled: false });
    const clearedPlan = buildWindowsDirectLaunchPlan({ platform: 'win32', home, dataDir, targetExe: exe, env: onPlan.env });
    assert.deepEqual(clearedPlan.args, ['--remote-debugging-port=0']);
    assert.equal(clearedPlan.env.HTTPS_PROXY, undefined);
    assert.equal(clearedPlan.env.HTTP_PROXY, undefined);
    assert.equal(clearedPlan.env.ALL_PROXY, undefined);
    assert.equal(clearedPlan.env.NO_PROXY, undefined);
    assert.equal(clearedPlan.env.AGY_POWERTOOLS_PROXY_SPEC, undefined);
    assert.equal(clearedPlan.env.GODEBUG, undefined);
    assert.equal(inspectProxyRuntime(disabledSettings, clearedPlan.env).reason, 'disabled');

    // 5. Platform, missing executable, and recursive wrapper guards
    assert.throws(() => buildWindowsDirectLaunchPlan({ platform: 'darwin', home, dataDir, targetExe: exe }), /requires Windows/);
    assert.throws(() => buildWindowsDirectLaunchPlan({ platform: 'win32', home, dataDir, resolveExecutable: () => '' }), /not found/);
    assert.throws(
      () => buildWindowsDirectLaunchPlan({ platform: 'win32', home, dataDir, resolveExecutable: () => join(home, 'Desktop', WINDOWS_DIRECT_LAUNCHER_NAME) }),
      /not found/
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('launchWindowsDirect spawns detached with windowsHide: false, supports dryRun, and parses CLI args', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-win-direct-spawn-'));
  try {
    const home = join(root, 'home');
    const dataDir = join(root, 'data');
    mkdirSync(dataDir, { recursive: true });
    createSettingsStore(dataDir).set({
      proxyEnabled: true,
      proxyUrl: 'http://127.0.0.1:7897',
      proxyForceHttp1: true
    });
    const exe = join(home, 'AppData', 'Local', 'Programs', 'antigravity', 'Antigravity.exe');

    let spawnCount = 0;
    const dryRes = launchWindowsDirect({
      platform: 'win32',
      home,
      dataDir,
      targetExe: exe,
      env: {},
      dryRun: true,
      spawnProcess: () => { spawnCount++; return { pid: 100, unref() {} }; }
    });
    assert.equal(dryRes.ok, true);
    assert.equal(dryRes.dryRun, true);
    assert.equal(dryRes.launched, false);
    assert.equal(dryRes.pid, null);
    assert.equal(spawnCount, 0);

    const calls = [];
    let unrefCalled = false;
    const res = launchWindowsDirect({
      platform: 'win32',
      home,
      dataDir,
      targetExe: exe,
      env: { ELECTRON_RUN_AS_NODE: '1' },
      spawnProcess(cmd, args, opts) {
        calls.push({ cmd, args, opts });
        return {
          pid: 4242,
          on() {},
          unref() { unrefCalled = true; }
        };
      }
    });
    assert.equal(res.ok, true);
    assert.equal(res.dryRun, false);
    assert.equal(res.launched, true);
    assert.equal(res.pid, 4242);
    assert.equal(unrefCalled, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].cmd, exe);
    assert.deepEqual(calls[0].args, [
      '--remote-debugging-port=0',
      '--proxy-server=http://127.0.0.1:7897',
      '--proxy-bypass-list=localhost;127.0.0.1;[::1]'
    ]);
    assert.equal(calls[0].opts.cwd, dirname(exe));
    assert.equal(calls[0].opts.detached, true);
    assert.equal(calls[0].opts.stdio, 'ignore');
    // Issue #256. A direct shortcut should open the Antigravity window visibly.
    assert.equal(calls[0].opts.windowsHide, false);
    assert.equal(calls[0].opts.env.ELECTRON_RUN_AS_NODE, undefined);
    assert.equal(calls[0].opts.env.HTTPS_PROXY, 'http://127.0.0.1:7897');
    assert.equal(calls[0].opts.env.GODEBUG, 'http2client=0');

    assert.throws(
      () => launchWindowsDirect({
        platform: 'win32',
        home,
        dataDir,
        targetExe: exe,
        env: {},
        spawnProcess() { throw new Error('EACCES'); }
      }),
      /Windows could not launch Antigravity\.exe: EACCES/
    );

    const parsed = parseWindowsLaunchCliArgs(['--dry-run', '--json', '--data-dir', 'C:\\data', 'C:\\proj', '--', '--verbose', '--new-window']);
    assert.deepEqual(parsed, {
      dryRun: true,
      json: true,
      help: false,
      dataDir: 'C:\\data',
      extraArgs: ['C:\\proj', '--verbose', '--new-window']
    });
    assert.equal(parseWindowsLaunchCliArgs(['--data-dir=C:\\d']).dataDir, 'C:\\d');
    assert.throws(() => parseWindowsLaunchCliArgs(['--data-dir']), /Missing value for --data-dir/);
    assert.throws(() => parseWindowsLaunchCliArgs(['--unknown-flag']), /Unknown option/);

    const cliHelp = spawnSync(process.execPath, [join('scripts', 'launch-windows.mjs'), '--help'], { encoding: 'utf8' });
    assert.equal(cliHelp.status, 0, cliHelp.stderr);
    assert.match(cliHelp.stdout, /Usage: node launch-windows\.mjs/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Windows direct launcher helpers inspect, create, reveal, remove, guard unrecognized shortcuts, and clean up via restoreLaunchers (mocked cross-platform)', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-win-launcher-mock-'));
  try {
    const home = join(root, 'home');
    const dataDir = join(root, 'data');
    const pluginDir = join(home, '.gemini', 'config', 'plugins', 'agy-powertools');
    mkdirSync(dataDir, { recursive: true });
    mkdirSync(join(pluginDir, 'scripts'), { recursive: true });

    // Non-win32 checks
    const macInspect = inspectWindowsDirectLauncher({ platform: 'darwin', home, dataDir, pluginDir, sandbox: true, env: {} });
    assert.equal(macInspect.supported, false);
    assert.equal(macInspect.exists, false);
    assert.throws(() => createWindowsDirectLauncher({ platform: 'darwin', home, dataDir, sandbox: true, env: {} }), /only supported on Windows/);
    assert.throws(() => removeWindowsDirectLauncher({ platform: 'darwin', home, dataDir, sandbox: true, env: {} }), /only supported on Windows/);
    assert.equal(revealWindowsDirectLauncher({ platform: 'darwin', home, dataDir, sandbox: true, env: {} }).reason, 'not-win32');

    // Standard and custom CLI commands
    assert.equal(
      windowsDirectLauncherCliCommand({ pluginDir, home }),
      'node "%USERPROFILE%\\.gemini\\config\\plugins\\agy-powertools\\scripts\\launch-windows.mjs"'
    );
    const customPluginDir = join(root, 'custom-plugin');
    assert.equal(
      windowsDirectLauncherCliCommand({ pluginDir: customPluginDir, home }),
      `node "${join(customPluginDir, 'scripts', 'launch-windows.mjs')}"`
    );

    // Missing Antigravity.exe fails clearly
    assert.throws(
      () => createWindowsDirectLauncher({ platform: 'win32', home, dataDir, pluginDir, sandbox: true, env: {}, execPath: '' }),
      /Antigravity\.exe was not found/
    );

    // Seed fake Antigravity.exe inside sandbox home (with an apostrophe in folder path to verify zero shell interpolation)
    const appDir = join(home, "Antigravity's Build");
    mkdirSync(appDir, { recursive: true });
    const fakeExe = join(appDir, 'Antigravity.exe');
    writeFileSync(fakeExe, '');

    // Missing node.exe fails clearly; passing Antigravity.exe as nodePath is rejected
    assert.throws(
      () => createWindowsDirectLauncher({
        platform: 'win32',
        home,
        dataDir,
        pluginDir,
        sandbox: true,
        env: {},
        execPath: fakeExe,
        nodePath: fakeExe
      }),
      /Node\.js executable \(node\.exe\) was not found/
    );

    // Seed fake agy-node.exe inside sandbox home
    const agyNodeDir = join(home, 'AppData', 'Roaming', 'Antigravity', 'bin');
    mkdirSync(agyNodeDir, { recursive: true });
    const fakeNode = join(agyNodeDir, 'agy-node.exe');
    writeFileSync(fakeNode, '');

    // Preserve pre-existing fields in launcher-state.json
    const stateFile = join(dataDir, 'launcher-state.json');
    writeFileSync(stateFile, JSON.stringify({ shortcuts: ['keep-user-lnk'], desktopEntries: [], customFlag: 99 }), 'utf8');

    const expectedShortcut = windowsDirectLauncherPath({ home, env: {}, sandbox: true });
    assert.equal(expectedShortcut, join(home, 'Desktop', WINDOWS_DIRECT_LAUNCHER_NAME));

    const before = inspectWindowsDirectLauncher({
      platform: 'win32',
      home,
      dataDir,
      pluginDir,
      sandbox: true,
      env: {},
      execPath: fakeExe
    });
    assert.equal(before.supported, true);
    assert.equal(before.exists, false);
    assert.equal(before.optIn, false);
    assert.equal(before.shortcutPath, expectedShortcut);
    assert.equal(before.sourceExe, fakeExe);
    assert.equal(before.nodePath, fakeNode);
    assert.equal(before.iconUpToDate, false);

    // Create with mocked runPowerShell (verifying env-var parameter passing and zero shell injection)
    const psCalls = [];
    const mockRunPowerShell = (script, psEnv) => {
      psCalls.push({ script, psEnv });
      mkdirSync(dirname(psEnv.AGY_LNK_PATH), { recursive: true });
      const syntheticLnk = Buffer.from(
        `${psEnv.AGY_LNK_TARGET}\n${psEnv.AGY_LNK_ARGS}\n${psEnv.AGY_LNK_ICON}\n${psEnv.AGY_LNK_DESC}\n`,
        'utf16le'
      );
      writeFileSync(psEnv.AGY_LNK_PATH, syntheticLnk);
      return psEnv.AGY_LNK_PATH;
    };

    const created = createWindowsDirectLauncher({
      platform: 'win32',
      home,
      dataDir,
      pluginDir,
      sandbox: true,
      env: {},
      execPath: fakeExe,
      runPowerShell: mockRunPowerShell
    });
    assert.equal(created.ok, true);
    assert.equal(created.created, true);
    assert.equal(created.exists, true);
    assert.equal(created.optIn, true);
    assert.equal(created.shortcutPath, expectedShortcut);
    assert.equal(created.sourceExe, fakeExe);
    assert.equal(created.nodePath, fakeNode);
    assert.equal(created.windowStyle, 7);
    assert.equal(created.iconConfigured, true);
    assert.equal(created.iconUpToDate, true);

    assert.equal(psCalls.length, 1);
    assert.equal(psCalls[0].script.includes("Antigravity's Build"), false);
    assert.equal(psCalls[0].script.includes('$s.WindowStyle = 7'), true);
    assert.equal(psCalls[0].psEnv.AGY_LNK_PATH, expectedShortcut);
    assert.equal(psCalls[0].psEnv.AGY_LNK_TARGET, fakeNode);
    assert.equal(psCalls[0].psEnv.AGY_LNK_ARGS, `"${join(pluginDir, 'scripts', 'launch-windows.mjs')}"`);
    assert.equal(psCalls[0].psEnv.AGY_LNK_WORKDIR, appDir);
    assert.equal(psCalls[0].psEnv.AGY_LNK_ICON, `${fakeExe},0`);
    assert.ok(psCalls[0].psEnv.AGY_LNK_DESC.includes(WINDOWS_DIRECT_LAUNCHER_MARKER));

    const stateAfterCreate = JSON.parse(readFileSync(stateFile, 'utf8'));
    assert.equal(stateAfterCreate.windowsDirectLauncherOptIn, true);
    assert.equal(stateAfterCreate.windowsDirectLauncherPath, expectedShortcut);
    assert.deepEqual(stateAfterCreate.windowsDirectLaunchers, [expectedShortcut]);
    assert.deepEqual(stateAfterCreate.shortcuts, ['keep-user-lnk']);
    assert.equal(stateAfterCreate.customFlag, 99);

    // Idempotent recreate overwrites owned shortcut cleanly without duplicating tracked state
    const recreated = createWindowsDirectLauncher({
      platform: 'win32',
      home,
      dataDir,
      pluginDir,
      sandbox: true,
      env: {},
      execPath: fakeExe,
      runPowerShell: mockRunPowerShell
    });
    assert.equal(recreated.ok, true);
    assert.equal(recreated.shortcutPath, expectedShortcut);
    assert.deepEqual(JSON.parse(readFileSync(stateFile, 'utf8')).windowsDirectLaunchers, [expectedShortcut]);

    // Non-sandbox OneDrive Desktop fallback when home\Desktop does not exist
    const odHome = join(root, 'od-home');
    const odRoot = join(root, 'od-cloud');
    mkdirSync(join(odRoot, 'Desktop'), { recursive: true });
    assert.equal(
      windowsDirectLauncherPath({ home: odHome, env: { OneDrive: odRoot }, sandbox: false }),
      join(odRoot, 'Desktop', WINDOWS_DIRECT_LAUNCHER_NAME)
    );

    const inspected = inspectWindowsDirectLauncher({
      platform: 'win32',
      home,
      dataDir,
      pluginDir,
      sandbox: true,
      env: {},
      execPath: fakeExe
    });
    assert.equal(inspected.exists, true);
    assert.equal(inspected.optIn, true);
    assert.equal(inspected.iconUpToDate, true);

    // Reveal opens Explorer selecting the shortcut
    const revealCalls = [];
    const revealed = revealWindowsDirectLauncher({
      platform: 'win32',
      home,
      dataDir,
      sandbox: true,
      env: {},
      spawnProcess(cmd, args, opts) {
        revealCalls.push({ cmd, args, opts });
        return { on() {}, unref() {} };
      }
    });
    assert.equal(revealed.ok, true);
    assert.equal(revealed.revealed, true);
    assert.equal(revealCalls.length, 1);
    assert.equal(revealCalls[0].cmd, 'explorer.exe');
    const expectedSelectPath = /^[a-zA-Z]:[\\/]/.test(expectedShortcut)
      ? expectedShortcut.replace(/\//g, '\\')
      : expectedShortcut;
    assert.deepEqual(revealCalls[0].args, [`/select,"${expectedSelectPath}"`]);
    assert.equal(revealCalls[0].opts.windowsVerbatimArguments, true);

    // configureLaunchers ignores owned direct launcher without invoking PowerShell
    let cfgPsCalls = 0;
    const cfgRes = configureLaunchers({
      home,
      dataDir,
      platform: 'win32',
      sandbox: true,
      env: {},
      runPowerShell: () => { cfgPsCalls++; return '[]'; }
    });
    assert.deepEqual(cfgRes.updated, []);
    assert.equal(cfgPsCalls, 0);

    // removeWindowsDirectLauncher deletes owned shortcut and clears opt-in while preserving unrelated state
    const removed = removeWindowsDirectLauncher({ platform: 'win32', home, dataDir, sandbox: true, env: {} });
    assert.equal(removed.ok, true);
    assert.equal(removed.removed, true);
    assert.equal(removed.exists, false);
    assert.equal(removed.optIn, false);
    assert.equal(existsSync(expectedShortcut), false);
    const stateAfterRemove = JSON.parse(readFileSync(stateFile, 'utf8'));
    assert.equal(stateAfterRemove.windowsDirectLauncherOptIn, false);
    assert.equal(stateAfterRemove.customFlag, 99);
    assert.deepEqual(stateAfterRemove.shortcuts, ['keep-user-lnk']);

    // Reveal reports not-found after removal
    assert.equal(
      revealWindowsDirectLauncher({
        platform: 'win32',
        home,
        dataDir,
        sandbox: true,
        env: {},
        spawnProcess: () => assert.fail('must not spawn explorer when shortcut missing')
      }).reason,
      'not-found'
    );

    // Fail-safe: refuse to overwrite or remove an unrecognized shortcut lacking our marker
    mkdirSync(dirname(expectedShortcut), { recursive: true });
    writeFileSync(expectedShortcut, Buffer.from('user-owned-unrelated-shortcut', 'utf16le'));
    assert.throws(
      () => createWindowsDirectLauncher({
        platform: 'win32',
        home,
        dataDir,
        pluginDir,
        sandbox: true,
        env: {},
        execPath: fakeExe,
        runPowerShell: mockRunPowerShell
      }),
      /unrecognized shortcut/
    );
    assert.throws(
      () => removeWindowsDirectLauncher({ platform: 'win32', home, dataDir, sandbox: true, env: {} }),
      /unrecognized shortcut/
    );
    assert.equal(existsSync(expectedShortcut), true);

    // restoreLaunchers must ALSO leave unrecognized shortcuts untouched
    const restoreUnrecognized = restoreLaunchers({
      home,
      dataDir,
      platform: 'win32',
      sandbox: true,
      env: {},
      runPowerShell: () => '[]'
    });
    assert.equal(restoreUnrecognized.restored.includes(expectedShortcut), false);
    assert.equal(existsSync(expectedShortcut), true);
    rmSync(expectedShortcut, { force: true });

    // restoreLaunchers removes owned direct launcher on uninstall without touching user shortcuts
    createWindowsDirectLauncher({
      platform: 'win32',
      home,
      dataDir,
      pluginDir,
      sandbox: true,
      env: {},
      execPath: fakeExe,
      runPowerShell: mockRunPowerShell
    });
    const userLnk = join(home, 'Desktop', 'Antigravity.lnk');
    writeFileSync(userLnk, Buffer.from('Antigravity.exe', 'utf16le'));
    const restored = restoreLaunchers({
      home,
      dataDir,
      platform: 'win32',
      sandbox: true,
      env: {},
      runPowerShell: () => '[]'
    });
    assert.deepEqual(restored.restored, [expectedShortcut]);
    assert.equal(existsSync(expectedShortcut), false);
    assert.equal(existsSync(userLnk), true);
    assert.equal(existsSync(stateFile), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Windows direct launcher falls back to the installed Node shim when no executable is available (Issue #238)', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-win-launcher-shim-'));
  try {
    const home = join(root, 'home');
    const appData = join(root, 'roaming & profile');
    const systemRoot = join(root, 'system');
    const dataDir = join(root, 'data');
    const pluginDir = join(root, "owner's plugin !");
    const nodeDir = join(appData, 'Antigravity', 'bin');
    mkdirSync(nodeDir, { recursive: true });
    const shim = join(nodeDir, 'agy-node.cmd');
    writeFileSync(shim, '@echo off\r\n');
    const options = {
      platform: 'win32', home, dataDir, pluginDir, sandbox: true,
      env: { APPDATA: appData, windir: systemRoot },
      execPath: '', winSourceExe: join(root, 'Antigravity.exe')
    };

    const inspected = inspectWindowsDirectLauncher(options);
    assert.equal(inspected.nodePath, shim);
    assert.ok(inspected.cliCommand.includes('agy-node.cmd'));
    assert.ok(inspected.cliCommand.includes("owner''s plugin !"));
    const script = join(pluginDir, 'scripts', 'launch-windows.mjs');
    const created = createWindowsDirectLauncher({ ...options, runPowerShell(_script, env) {
      assert.equal(env.AGY_LNK_TARGET, join(systemRoot, 'System32', 'cmd.exe'));
      assert.equal(env.AGY_LNK_ARGS, `/d /v:off /s /c ""${shim}" "${script}""`);
      return env.AGY_LNK_PATH;
    } });
    assert.equal(created.nodePath, shim);
    assert.equal(created.cliCommand, inspected.cliCommand);
    assert.throws(() => createWindowsDirectLauncher({
      ...options, pluginDir: join(root, 'plugin %TEMP%'), runPowerShell: () => assert.fail('must not expand a launcher path')
    }), /paths cannot contain %/);

    const nodeExe = join(nodeDir, 'agy-node.exe');
    writeFileSync(nodeExe, '');
    assert.equal(inspectWindowsDirectLauncher(options).nodePath, nodeExe);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the generated Windows shortcut executes a bundled Node shim and preserves argument quoting (Issue #238)', { skip: process.platform !== 'win32' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-win-shim-link-'));
  try {
    const home = join(root, 'home');
    const appData = join(root, 'Roaming & cache !');
    const pluginDir = join(root, "owner's plugin & config !");
    const nodeDir = join(appData, 'Antigravity', 'bin');
    const shim = join(nodeDir, 'agy-node.cmd');
    const launchScript = join(pluginDir, 'scripts', 'launch-windows.mjs');
    const fakeExe = join(root, 'Antigravity.exe');
    const output = join(root, 'argv.json');
    mkdirSync(nodeDir, { recursive: true });
    mkdirSync(dirname(launchScript), { recursive: true });
    writeFileSync(fakeExe, '');
    writeFileSync(shim, '@echo off\r\n"%AGY_SHIM_TEST_NODE%" %*\r\n');
    writeFileSync(launchScript, [
      "import { writeFileSync } from 'node:fs';",
      'writeFileSync(process.env.AGY_SHIM_TEST_OUTPUT, JSON.stringify(process.argv.slice(1)));'
    ].join('\n'));

    const created = createWindowsDirectLauncher({
      platform: 'win32', home, dataDir: join(root, 'data'), pluginDir, sandbox: true,
      env: { APPDATA: appData, SystemRoot: process.env.SystemRoot }, execPath: '', winSourceExe: fakeExe
    });
    const run = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', [
      '$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($env:AGY_SHIM_TEST_LINK)',
      '$shortcut.Arguments = $shortcut.Arguments.Insert($shortcut.Arguments.Length - 1, \' --dry-run "two words"\')',
      '$shortcut.Save()',
      '$child = Start-Process -FilePath $env:AGY_SHIM_TEST_LINK -WindowStyle Hidden -PassThru -Wait -ErrorAction Stop',
      'exit $child.ExitCode'
    ].join('\n')], {
      env: { ...process.env, AGY_SHIM_TEST_LINK: created.shortcutPath, AGY_SHIM_TEST_NODE: process.execPath, AGY_SHIM_TEST_OUTPUT: output },
      encoding: 'utf8', windowsHide: true, timeout: 15000
    });
    assert.equal(run.status, 0, run.stderr || run.error?.message);
    assert.equal(created.nodePath, shim);
    assert.deepEqual(JSON.parse(readFileSync(output, 'utf8')), [launchScript, '--dry-run', 'two words']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Windows real .lnk integration: WScript.Shell properties, configureLaunchers isolation, restoreLaunchers cleanup, and CLI dry-run', { skip: process.platform !== 'win32' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-win-launcher-real-'));
  try {
    const home = join(root, 'home');
    const dataDir = join(root, 'data');
    const pluginDir = join(home, '.gemini', 'config', 'plugins', 'agy-powertools');
    const desktop = join(home, 'Desktop');
    const agyDir = join(home, 'AppData', 'Local', 'Programs', 'antigravity');
    mkdirSync(dataDir, { recursive: true });
    mkdirSync(join(pluginDir, 'scripts'), { recursive: true });
    mkdirSync(desktop, { recursive: true });
    mkdirSync(agyDir, { recursive: true });

    const fakeAgy = join(agyDir, 'Antigravity.exe');
    writeFileSync(fakeAgy, '');

    // Create a user-owned Antigravity.lnk on Desktop
    const userLnk = join(desktop, 'Antigravity.lnk');
    const seedRes = spawnSync('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-Command',
      '$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut($env:L1); $s.TargetPath = $env:T1; $s.Arguments = "--wsl-distro=Ubuntu"; $s.Save()'
    ], { env: { ...process.env, L1: userLnk, T1: fakeAgy }, windowsHide: true });
    assert.equal(seedRes.status, 0);

    // Create real Windows direct launcher shortcut via PowerShell + WScript.Shell
    const created = createWindowsDirectLauncher({
      platform: 'win32',
      home,
      dataDir,
      pluginDir,
      sandbox: true,
      env: { LOCALAPPDATA: join(home, 'AppData', 'Local') },
      execPath: process.execPath
    });
    assert.equal(created.ok, true);
    assert.equal(existsSync(created.shortcutPath), true);

    // Read real .lnk properties back via WScript.Shell
    const readLnk = lnk => {
      const r = spawnSync('powershell.exe', [
        '-NoProfile', '-NonInteractive', '-Command',
        '[Console]::OutputEncoding=[Text.Encoding]::UTF8; $s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:L); @{Target=$s.TargetPath;Args=$s.Arguments;WorkDir=$s.WorkingDirectory;Icon=$s.IconLocation;Style=$s.WindowStyle;Desc=$s.Description} | ConvertTo-Json -Compress'
      ], { env: { ...process.env, L: lnk }, encoding: 'utf8', windowsHide: true });
      assert.equal(r.status, 0, r.stderr);
      return JSON.parse(r.stdout.trim());
    };

    const props = readLnk(created.shortcutPath);
    assert.equal(props.Target.toLowerCase(), process.execPath.toLowerCase());
    assert.equal(props.Args, `"${join(pluginDir, 'scripts', 'launch-windows.mjs')}"`);
    assert.equal(props.WorkDir.toLowerCase(), agyDir.toLowerCase());
    assert.equal(props.Icon.toLowerCase(), `${fakeAgy},0`.toLowerCase());
    assert.equal(props.Style, 7);
    assert.ok(props.Desc.includes(WINDOWS_DIRECT_LAUNCHER_MARKER));

    // inspectWindowsDirectLauncher recognizes the real binary .lnk while inspectWindowsShortcutBytes preserves its 4-key contract
    const realInspected = inspectWindowsDirectLauncher({
      platform: 'win32',
      home,
      dataDir,
      pluginDir,
      sandbox: true,
      env: { LOCALAPPDATA: join(home, 'AppData', 'Local') },
      execPath: process.execPath
    });
    assert.equal(realInspected.exists, true);
    assert.equal(realInspected.optIn, true);
    assert.deepEqual(Object.keys(inspectWindowsShortcutBytes(userLnk)).sort(), [
      'hasDebugFlag',
      'hasDefaultDebugFlag',
      'isAntigravity',
      'readable'
    ]);

    // configureLaunchers patches ONLY user Antigravity.lnk, leaving direct launcher untouched
    const cfg = configureLaunchers({ home, dataDir, platform: 'win32', sandbox: true });
    assert.deepEqual(cfg.updated, [userLnk]);
    assert.equal(readLnk(userLnk).Args, '--wsl-distro=Ubuntu --remote-debugging-port=0');
    assert.equal(readLnk(created.shortcutPath).Args, `"${join(pluginDir, 'scripts', 'launch-windows.mjs')}"`);

    // restoreLaunchers strips debug flag from user Antigravity.lnk (preserving file) and removes owned direct launcher
    const restored = restoreLaunchers({ home, dataDir, platform: 'win32', sandbox: true });
    assert.ok(restored.restored.includes(userLnk));
    assert.ok(restored.restored.includes(created.shortcutPath));
    assert.equal(existsSync(userLnk), true);
    assert.equal(readLnk(userLnk).Args, '--wsl-distro=Ubuntu');
    assert.equal(existsSync(created.shortcutPath), false);

    // End-to-end CLI --dry-run --json against sandbox settings.json and fake Antigravity.exe
    createSettingsStore(dataDir).set({
      proxyEnabled: true,
      proxyUrl: 'http://bob:hidden-pass@127.0.0.1:7897',
      proxyForceHttp1: true
    });
    const cliRes = spawnSync(
      process.execPath,
      [join('scripts', 'launch-windows.mjs'), '--dry-run', '--json', '--data-dir', dataDir],
      {
        encoding: 'utf8',
        windowsHide: true,
        env: {
          ...process.env,
          LOCALAPPDATA: join(home, 'AppData', 'Local'),
          ANTIGRAVITY_AGENTAPI_EXE: ''
        }
      }
    );
    assert.equal(cliRes.status, 0, cliRes.stderr);
    const payload = JSON.parse(cliRes.stdout);
    assert.equal(payload.ok, true);
    assert.equal(payload.dryRun, true);
    assert.equal(payload.launched, false);
    assert.equal(payload.plan.exe.toLowerCase(), fakeAgy.toLowerCase());
    assert.equal(payload.plan.proxy.enabled, true);
    assert.equal(payload.plan.proxy.displayUrl, 'http://***@127.0.0.1:7897');
    assert.equal(cliRes.stdout.includes('hidden-pass'), false);
    assert.equal(payload.plan.proxyEnv.GODEBUG, 'http2client=0');
    assert.deepEqual(payload.plan.args, [
      '--remote-debugging-port=0',
      '--proxy-server=http://127.0.0.1:7897',
      '--proxy-bypass-list=localhost;127.0.0.1;[::1]'
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Windows direct launcher source and tests contain zero middle dots and zero hardcoded local paths', () => {
  const files = [
    join('scripts', 'launch-windows.mjs'),
    join('lib', 'launcher.mjs'),
    join('tests', 'windows-launcher.test.mjs')
  ];
  const localCwd = process.cwd().toLowerCase();
  const localHome = homedir().toLowerCase();
  for (const file of files) {
    const content = readFileSync(file, 'utf8');
    const lower = content.toLowerCase();
    assert.equal(content.includes('\u00b7'), false, `${file} must not contain middle dot U+00B7`);
    assert.equal(lower.includes(localCwd), false, `${file} must not contain local workspace path`);
    assert.equal(lower.includes(localHome), false, `${file} must not contain local home path`);
  }
});
