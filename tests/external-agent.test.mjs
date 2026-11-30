import test from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import {
  computeLineDiffStats,
  computeTelemetrySnapshot,
  createExternalAgentService,
  DEFAULT_WORKER_TIMEOUT_MS,
  estimateModelContextWindow,
  executeWorkspaceTool,
  getWorkspaceToolDefinitions,
  globToRegExp,
  MAX_WORKER_TIMEOUT_MS,
  parseExternalTarget,
  readExternalSubagentSettings,
  resolveEffectivePermission,
  resolveSafeWorkspacePath
} from '../lib/external-agent.mjs';
import { runCodexExec } from '../lib/codex-bridge.mjs';
import {
  createExternalAgentMcpServer,
  TOOLS as EXTERNAL_MCP_TOOLS
} from '../scripts/external-agent-mcp.mjs';

function makeTempDir(prefix = 'agy-ext-test-') {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  return {
    dir,
    clean: () => rmSync(dir, { recursive: true, force: true })
  };
}

test('computeLineDiffStats and globToRegExp handle edge cases accurately', () => {
  assert.deepEqual(computeLineDiffStats('', ''), { addedLines: 0, removedLines: 0 });
  assert.deepEqual(computeLineDiffStats('', 'a\nb\n'), { addedLines: 2, removedLines: 0 });
  assert.deepEqual(computeLineDiffStats('a\nb\n', ''), { addedLines: 0, removedLines: 2 });
  assert.deepEqual(computeLineDiffStats('a\nb\n', 'a\nb\nc\n'), { addedLines: 1, removedLines: 0 });
  assert.deepEqual(computeLineDiffStats('a\nb\nc\n', 'a\nc\n'), { addedLines: 0, removedLines: 1 });
  assert.deepEqual(computeLineDiffStats('line1\nold\nline3\n', 'line1\nnew1\nnew2\nline3\n'), { addedLines: 2, removedLines: 1 });

  const r1 = globToRegExp('**/*.mjs');
  assert.equal(r1.test('root.mjs'), true);
  assert.equal(r1.test('lib/a.mjs'), true);
  assert.equal(r1.test('lib/sub/b.mjs'), true);
  assert.equal(r1.test('lib/a.js'), false);

  const r2 = globToRegExp('src/*.{js,ts}');
  assert.equal(r2.test('src/app.js'), true);
  assert.equal(r2.test('src/app.ts'), true);
  assert.equal(r2.test('src/nested/app.ts'), false);

  const r3 = globToRegExp('file?.txt');
  assert.equal(r3.test('file1.txt'), true);
  assert.equal(r3.test('file10.txt'), false);
});

test('workspace sandbox enforces containment, glob_files, bounded read_file, accurate edit/write diffs, and scrubbed run_command', async () => {
  const root = makeTempDir('agy-sandbox-');
  try {
    const ws = join(root.dir, 'workspace');
    const outside = join(root.dir, 'outside');
    mkdirSync(join(ws, 'src', 'nested'), { recursive: true });
    mkdirSync(join(ws, '.git'), { recursive: true });
    mkdirSync(join(ws, 'node_modules', 'pkg'), { recursive: true });
    mkdirSync(outside, { recursive: true });
    writeFileSync(join(ws, 'hello.txt'), 'line1\nprice is $100\nline3\n', 'utf8');
    writeFileSync(join(ws, 'src', 'index.mjs'), 'export const a = 1;\n', 'utf8');
    writeFileSync(join(ws, 'src', 'nested', 'helper.ts'), 'export const b = 2;\n', 'utf8');
    writeFileSync(join(ws, '.git', 'HEAD'), 'ref: refs/heads/main\n', 'utf8');
    writeFileSync(join(ws, 'node_modules', 'pkg', 'index.mjs'), 'needle\n', 'utf8');
    writeFileSync(join(outside, 'secret.txt'), 'top-secret', 'utf8');

    const escapeLink = join(ws, 'escape-dir');
    symlinkSync(outside, escapeLink, process.platform === 'win32' ? 'junction' : 'dir');

    // Path escape checks
    assert.throws(() => resolveSafeWorkspacePath(ws, '../outside/secret.txt'), err => err.code === 'PATH_ESCAPE');
    assert.throws(() => resolveSafeWorkspacePath(ws, join(outside, 'secret.txt')), err => err.code === 'PATH_ESCAPE');
    assert.throws(() => resolveSafeWorkspacePath(ws, 'escape-dir/secret.txt'), err => err.code === 'PATH_ESCAPE');
    assert.throws(() => resolveSafeWorkspacePath(ws, 'escape-dir/new-file.txt'), err => err.code === 'PATH_ESCAPE');
    assert.throws(() => resolveSafeWorkspacePath(ws, '\\\\.\\PhysicalDrive0'), err => err.code === 'PATH_ESCAPE');
    assert.throws(() => resolveSafeWorkspacePath(ws, '\\\\?\\C:\\Windows\\System32'), err => err.code === 'PATH_ESCAPE');

    // Tool definitions by permission tier
    assert.deepEqual(
      getWorkspaceToolDefinitions('read-only').map(t => t.name),
      ['list_dir', 'glob_files', 'search_files', 'read_file']
    );
    assert.deepEqual(
      getWorkspaceToolDefinitions('workspace-write').map(t => t.name),
      ['list_dir', 'glob_files', 'search_files', 'read_file', 'edit_file', 'write_file']
    );
    assert.deepEqual(
      getWorkspaceToolDefinitions('workspace-exec').map(t => t.name),
      ['list_dir', 'glob_files', 'search_files', 'read_file', 'edit_file', 'write_file', 'run_command']
    );

    // list_dir skips .git and node_modules
    const listed = await executeWorkspaceTool({ name: 'list_dir', args: {}, workspaceRoot: ws, permission: 'read-only' });
    assert.equal(listed.ok, true);
    assert.equal(listed.entries.some(e => e.name === '.git' || e.name === 'node_modules'), false);

    // glob_files finds matching files, skips .git / node_modules / external symlinks
    const globAll = await executeWorkspaceTool({
      name: 'glob_files',
      args: { pattern: '**/*.{mjs,ts}' },
      workspaceRoot: ws,
      permission: 'read-only'
    });
    assert.equal(globAll.ok, true);
    assert.deepEqual(globAll.files, ['src/index.mjs', 'src/nested/helper.ts']);

    const globScoped = await executeWorkspaceTool({
      name: 'glob_files',
      args: { pattern: '*.mjs', path: 'src' },
      workspaceRoot: ws,
      permission: 'read-only'
    });
    assert.equal(globScoped.ok, true);
    assert.deepEqual(globScoped.files, ['src/index.mjs']);

    // search_files skips node_modules and returns relPath:line: content
    const searchMiss = await executeWorkspaceTool({ name: 'search_files', args: { query: 'needle' }, workspaceRoot: ws, permission: 'read-only' });
    assert.equal(searchMiss.ok, true);
    assert.equal(searchMiss.count, 0);

    const searchHit = await executeWorkspaceTool({ name: 'search_files', args: { query: 'export const' }, workspaceRoot: ws, permission: 'read-only' });
    assert.equal(searchHit.ok, true);
    assert.equal(searchHit.count, 2);
    assert.ok(searchHit.matches[0].startsWith('src/index.mjs:1: '));

    // read_file returns 1-indexed lines and caps at 400 lines / 48KB
    const longLines = Array.from({ length: 450 }, (_, i) => `row-${i + 1}`).join('\n');
    writeFileSync(join(ws, 'long.txt'), longLines, 'utf8');
    const readCapped = await executeWorkspaceTool({
      name: 'read_file',
      args: { path: 'long.txt', startLine: 1 },
      workspaceRoot: ws,
      permission: 'read-only'
    });
    assert.equal(readCapped.ok, true);
    assert.equal(readCapped.totalLines, 450);
    assert.equal(readCapped.startLine, 1);
    assert.equal(readCapped.endLine, 400);
    assert.equal(readCapped.truncated, true);
    assert.ok(readCapped.content.startsWith('1: row-1\n'));
    assert.ok(readCapped.content.includes('400: row-400\n'));
    assert.equal(readCapped.content.includes('401: row-401'), false);

    // read-only blocks writes
    const blockedWrite = await executeWorkspaceTool({
      name: 'write_file',
      args: { path: 'x.txt', content: 'nope' },
      workspaceRoot: ws,
      permission: 'read-only'
    });
    assert.equal(blockedWrite.ok, false);
    assert.equal(blockedWrite.code, 'permission-denied');

    // workspace-write returns accurate addedLines/removedLines, preserves literal $, blocks .git
    const touchedMap = new Map();
    const wRes = await executeWorkspaceTool({
      name: 'write_file',
      args: { path: 'sub/created.txt', content: 'alpha\nbeta\ngamma\n' },
      workspaceRoot: ws,
      permission: 'workspace-write',
      touchedFiles: touchedMap
    });
    assert.equal(wRes.ok, true);
    assert.equal(wRes.addedLines, 3);
    assert.equal(wRes.removedLines, 0);

    const eRes = await executeWorkspaceTool({
      name: 'edit_file',
      args: { path: 'hello.txt', target: 'price is $100', replacement: 'price is $& $200\nbonus line' },
      workspaceRoot: ws,
      permission: 'workspace-write',
      touchedFiles: touchedMap
    });
    assert.equal(eRes.ok, true);
    assert.equal(eRes.addedLines, 2);
    assert.equal(eRes.removedLines, 1);
    assert.ok(readFileSync(join(ws, 'hello.txt'), 'utf8').includes('price is $& $200'));
    assert.deepEqual(touchedMap.get('sub/created.txt'), { path: 'sub/created.txt', added: 3, removed: 0 });
    assert.deepEqual(touchedMap.get('hello.txt'), { path: 'hello.txt', added: 2, removed: 1 });

    const gitBlocked = await executeWorkspaceTool({
      name: 'write_file',
      args: { path: '.git/config', content: 'evil' },
      workspaceRoot: ws,
      permission: 'workspace-write'
    });
    assert.equal(gitBlocked.ok, false);
    assert.equal(gitBlocked.code, 'blocked-path');

    // workspace-exec scrubs sensitive env vars, runs shell commands safely without shell:true, and blocks destructive commands
    const prevOpenAi = process.env.OPENAI_API_KEY;
    const prevAws = process.env.AWS_SECRET_ACCESS_KEY;
    process.env.OPENAI_API_KEY = 'sk-should-not-leak';
    process.env.AWS_SECRET_ACCESS_KEY = 'aws-should-not-leak';
    try {
      const cmdDirect = await executeWorkspaceTool({
        name: 'run_command',
        args: {
          command: process.execPath,
          args: ['-e', 'console.log(JSON.stringify({ openai: !!process.env.OPENAI_API_KEY, aws: !!process.env.AWS_SECRET_ACCESS_KEY }))']
        },
        workspaceRoot: ws,
        permission: 'workspace-exec'
      });
      assert.equal(cmdDirect.ok, true);
      const parsed = JSON.parse(cmdDirect.output.trim());
      assert.equal(parsed.openai, false);
      assert.equal(parsed.aws, false);

      // Command string executed cleanly via pwsh/powershell on Windows or /bin/sh on POSIX
      const cmdString = await executeWorkspaceTool({
        name: 'run_command',
        args: { command: 'node -e "console.log(1+1)"' },
        workspaceRoot: ws,
        permission: 'workspace-exec'
      });
      assert.equal(cmdString.ok, true);
      assert.equal(cmdString.output.trim(), '2');

      const destructive = await executeWorkspaceTool({
        name: 'run_command',
        args: { command: 'rm -rf /' },
        workspaceRoot: ws,
        permission: 'workspace-exec'
      });
      assert.equal(destructive.ok, false);
      assert.equal(destructive.code, 'command-blocked');
    } finally {
      if (prevOpenAi === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = prevOpenAi;
      if (prevAws === undefined) delete process.env.AWS_SECRET_ACCESS_KEY;
      else process.env.AWS_SECRET_ACCESS_KEY = prevAws;
    }
  } finally {
    root.clean();
  }
});

test('Direct-API worker gates disabled setting, executes parallel read-only tools, persists v2 timeline with thinking & diffs, supports continueWorker/sendMessage/deleteSession/clearRecentWorkers/abort', async () => {
  const tmp = makeTempDir('agy-direct-worker-');
  try {
    const dataDir = join(tmp.dir, 'data');
    const ws = join(tmp.dir, 'ws');
    mkdirSync(dataDir, { recursive: true });
    mkdirSync(ws, { recursive: true });
    writeFileSync(join(ws, 'a.txt'), 'alpha\n', 'utf8');
    writeFileSync(join(ws, 'b.txt'), 'beta\n', 'utf8');

    const providerStore = {
      list: () => [{ id: 'prov_cpa', name: 'CPA', protocol: 'openai', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-cpa', models: ['gpt-6.2-astra'] }],
      get: id => (id === 'prov_cpa' ? { id: 'prov_cpa', name: 'CPA', protocol: 'openai', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-cpa', models: ['gpt-6.2-astra'] } : null),
      resolveModel: ref => {
        const [pid, model] = ref.split('::');
        if (pid !== 'prov_cpa') return { ok: false, code: 'provider-not-found', error: 'Not found' };
        return {
          ok: true,
          provider: { id: 'prov_cpa', name: 'CPA', protocol: 'openai' },
          protocol: 'openai',
          baseUrl: 'https://api.example.com/v1',
          apiKey: 'sk-cpa',
          model
        };
      },
      resolveModelAsync: async ref => providerStore.resolveModel(ref)
    };

    // 1. Disabled by default when settings.json missing or externalSubagents !== true
    assert.deepEqual(readExternalSubagentSettings(dataDir), {
      enabled: true,
      externalSubagents: false,
      externalWorkerTarget: '',
      externalPermission: 'read-only',
      externalCodexEffort: ''
    });

    let clock = 2_000_000;
    let turnCallCount = 0;
    const seenToolNames = [];
    let midRunDetailSnapshot = null;

    const service = createExternalAgentService({
      dataDir,
      providerStore,
      now: () => clock,
      listCodexModelsFn: async () => ({
        available: false,
        path: '',
        version: '',
        source: '',
        fromPath: false,
        hasCodexHome: false,
        defaultModel: '',
        defaultEffort: '',
        defaultContextWindow: null,
        models: []
      }),
      completeAgentTurnFn: async callOpts => {
        turnCallCount += 1;
        seenToolNames.push(callOpts.tools.map(t => t.name));

        if (turnCallCount === 1) {
          clock += 2000;
          // Turn 1 Step 1: issue 2 read-only tools + 1 write tool in a single step
          return {
            ok: true,
            thinking: 'Read both files in parallel, then update a.txt.',
            text: 'Checking a.txt and b.txt first.',
            toolCalls: [
              { id: 'tc_r1', name: 'read_file', arguments: { path: 'a.txt' } },
              { id: 'tc_r2', name: 'read_file', arguments: { path: 'b.txt' } },
              { id: 'tc_e1', name: 'edit_file', arguments: { path: 'a.txt', target: 'alpha', replacement: 'alpha-updated\nsecond-line' } }
            ],
            usage: { inputTokens: 40000, outputTokens: 200, cachedInputTokens: 10000 }
          };
        }
        if (turnCallCount === 2) {
          // Verify session file was ALREADY updated after Step 1!
          const live = service.getWorkerStatus();
          assert.equal(live.active.length, 1);
          assert.equal(live.active[0].contextWindow.usedTokens, 40000);
          midRunDetailSnapshot = service.getSessionDetail({ sessionId: live.active[0].sessionId });
          clock += 1000;
          return {
            ok: true,
            thinking: 'All edits verified.',
            text: 'Updated a.txt successfully.',
            toolCalls: [],
            usage: { inputTokens: 60200, outputTokens: 218, cachedInputTokens: 30100 }
          };
        }
        // Turn 2 (continueWorker / sendMessage): verify full prior message history was passed
        assert.ok(callOpts.messages.length >= 6, `expected prior history in messages, got ${callOpts.messages.length}`);
        clock += 500;
        return {
          ok: true,
          thinking: 'Writing follow-up file.',
          text: 'Follow-up complete.',
          toolCalls: callOpts.messages.some(m => m.role === 'tool' && m.name === 'write_file')
            ? []
            : [{ id: 'tc_w2', name: 'write_file', arguments: { path: 'c.txt', content: 'created\n' } }],
          usage: { inputTokens: 70000, outputTokens: 50, cachedInputTokens: 35000 }
        };
      }
    });

    const disabledList = await service.listWorkers();
    assert.equal(disabledList.ok, true);
    assert.equal(disabledList.enabled, false);
    const disabledAsk = await service.ask({ target: 'prov_cpa::gpt-6.2-astra', prompt: 'Hi' });
    assert.equal(disabledAsk.ok, false);
    assert.equal(disabledAsk.code, 'disabled');
    const disabledRun = await service.runWorker({ target: 'prov_cpa::gpt-6.2-astra', prompt: 'Inspect', cwd: ws });
    assert.equal(disabledRun.ok, false);
    assert.equal(disabledRun.code, 'disabled');

    // 2. Enable externalSubagents with workspace-write ceiling; request workspace-exec -> clamped to workspace-write
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({
      enabled: true,
      externalSubagents: true,
      externalWorkerTarget: 'prov_cpa::gpt-6.2-astra',
      externalPermission: 'workspace-write'
    }), 'utf8');

    const enabledList = await service.listWorkers();
    assert.equal(enabledList.ok, true);
    assert.equal(enabledList.enabled, true);
    assert.equal(enabledList.providers.length, 1);
    assert.equal(enabledList.providers[0].hasApiKey, true);
    assert.equal(Object.hasOwn(enabledList.providers[0], 'apiKey'), false);

    const runRes = await service.runWorker({
      prompt: 'Inspect a.txt and b.txt and update a.txt',
      role: 'Code Editor',
      cwd: ws,
      permission: 'workspace-exec'
    });
    assert.equal(runRes.ok, true);
    assert.equal(runRes.permission, 'workspace-write');
    assert.equal(runRes.effectivePermission, 'workspace-write');
    assert.equal(runRes.permissionClamped, true);
    assert.equal(runRes.providerName, 'CPA');
    assert.equal(runRes.model, 'gpt-6.2-astra');
    assert.equal(runRes.totalAdded, 2);
    assert.equal(runRes.totalRemoved, 1);
    assert.deepEqual(runRes.touchedFiles, [{ path: 'a.txt', added: 2, removed: 1 }]);
    assert.equal(runRes.usage.inputTokens, 100200);
    assert.equal(runRes.usage.outputTokens, 418);
    assert.equal(runRes.usage.cachedInputTokens, 40100);
    assert.equal(runRes.usage.totalTokens, 100618);
    // Real contextWindow uses MOST RECENT LLM call input tokens (60200, NOT cumulative 100200)
    assert.deepEqual(runRes.contextWindow, {
      usedTokens: 60200,
      maxTokens: 258400,
      usedPercent: 23.3,
      cachedTokens: 30100,
      newInputTokens: 30100,
      cacheHitPercent: 50
    });
    assert.equal(runRes.speedTps, 139.3);
    assert.deepEqual(seenToolNames[0], ['list_dir', 'glob_files', 'search_files', 'read_file', 'edit_file', 'write_file']);

    // Verify live-status.json persisted contextWindow & speedTps
    const liveAfterRun = service.getWorkerStatus({ sessionId: runRes.sessionId });
    assert.equal(liveAfterRun.worker.contextWindow.usedPercent, 23.3);
    assert.equal(liveAfterRun.worker.speedTps, 139.3);

    // Verify live mid-run session snapshot already captured Step 1 thinking & toolCalls
    assert.equal(midRunDetailSnapshot.ok, true);
    assert.equal(midRunDetailSnapshot.session.version, 2);
    assert.equal(midRunDetailSnapshot.session.status, 'running');
    assert.equal(midRunDetailSnapshot.session.turns[0].steps.length, 1);
    assert.equal(midRunDetailSnapshot.session.turns[0].steps[0].thinking, 'Read both files in parallel, then update a.txt.');
    assert.equal(midRunDetailSnapshot.session.turns[0].steps[0].toolCalls.length, 3);
    assert.equal(Object.hasOwn(midRunDetailSnapshot.session, 'messages'), false);

    // Verify completed session detail strips raw messages array and preserves full timeline & telemetry
    const detailAfterRun = service.getSessionDetail({ sessionId: runRes.sessionId });
    assert.equal(detailAfterRun.ok, true);
    assert.equal(Object.hasOwn(detailAfterRun.session, 'messages'), false);
    assert.equal(detailAfterRun.session.version, 2);
    assert.equal(detailAfterRun.session.backend, 'api');
    assert.equal(detailAfterRun.session.providerName, 'CPA');
    assert.equal(detailAfterRun.session.model, 'gpt-6.2-astra');
    assert.equal(detailAfterRun.session.contextWindow.usedPercent, 23.3);
    assert.equal(detailAfterRun.session.speedTps, 139.3);
    assert.equal(detailAfterRun.session.turns.length, 1);
    assert.equal(detailAfterRun.session.turns[0].steps.length, 2);
    assert.equal(detailAfterRun.session.turns[0].steps[0].toolCalls[2].added, 2);
    assert.equal(detailAfterRun.session.turns[0].steps[0].toolCalls[2].removed, 1);
    assert.equal(detailAfterRun.session.turns[0].finalText, 'Updated a.txt successfully.');

    // Verify raw persisted session JSON on disk keeps messages[] for continuation
    const diskSession = JSON.parse(readFileSync(join(dataDir, 'external-workers', 'sessions', `${runRes.sessionId}.json`), 'utf8'));
    assert.ok(Array.isArray(diskSession.messages) && diskSession.messages.length >= 5);

    // 3. Multi-turn continuation via sendMessage (UI composer alias) preserves cumulative diffs & usage
    const contRes = await service.sendMessage({
      sessionId: runRes.sessionId,
      prompt: 'Now create c.txt'
    });
    assert.equal(contRes.ok, true);
    assert.equal(contRes.sessionId, runRes.sessionId);
    assert.equal(contRes.totalAdded, 3);
    assert.equal(contRes.totalRemoved, 1);
    assert.deepEqual(contRes.touchedFiles, [
      { path: 'a.txt', added: 2, removed: 1 },
      { path: 'c.txt', added: 1, removed: 0 }
    ]);
    assert.equal(contRes.contextWindow.usedTokens, 70000);
    assert.equal(contRes.speedTps, 100);
    const detailAfterTurn2 = service.getSessionDetail({ sessionId: runRes.sessionId });
    assert.equal(detailAfterTurn2.session.turns.length, 2);
    assert.equal(detailAfterTurn2.session.usage.inputTokens, 100200 + 140000);
    const wsReal = realpathSync(ws);
    assert.equal(service.getSessionDetail({ sessionId: runRes.sessionId }).session.cwd, wsReal);

    const resumedViaRunWorker = await service.runWorker({
      sessionId: runRes.sessionId,
      prompt: 'Resume through runWorker'
    });
    assert.equal(resumedViaRunWorker.ok, true);
    assert.equal(service.getSessionDetail({ sessionId: runRes.sessionId }).session.cwd, wsReal);

    const overrideWs = join(tmp.dir, 'override-ws');
    mkdirSync(overrideWs, { recursive: true });
    const resumedWithOverride = await service.runWorker({
      sessionId: runRes.sessionId,
      prompt: 'Resume with an explicit workspace',
      cwd: overrideWs
    });
    assert.equal(resumedWithOverride.ok, true);
    assert.equal(service.getSessionDetail({ sessionId: runRes.sessionId }).session.cwd, realpathSync(overrideWs));

    // 4. Slow running worker: deleteSession rejects active, clearRecentWorkers preserves active & deletes finished files, cross-process abort works
    let releaseTurn;
    const slowService = createExternalAgentService({
      dataDir,
      providerStore,
      listCodexModelsFn: async () => ({
        available: false,
        path: '',
        version: '',
        source: '',
        fromPath: false,
        hasCodexHome: false,
        defaultModel: '',
        defaultEffort: '',
        defaultContextWindow: null,
        models: []
      }),
      completeAgentTurnFn: async ({ signal }) => new Promise((resolvePromise, rejectPromise) => {
        // Keep a ref'd handle while this simulated network turn is in flight so Node 22's
        // test runner does not trigger beforeExit while waiting for the unref'd abort poller.
        const keepAlive = setTimeout(() => {
          resolvePromise({ ok: true, text: 'timeout-fallback', thinking: '', toolCalls: [] });
        }, 15_000);
        const onAbort = () => {
          clearTimeout(keepAlive);
          const err = new Error('Aborted');
          err.name = 'AbortError';
          err.code = 'ABORT_ERR';
          rejectPromise(err);
        };
        if (signal.aborted) {
          onAbort();
          return;
        }
        signal.addEventListener('abort', onAbort, { once: true });
        releaseTurn = () => {
          clearTimeout(keepAlive);
          resolvePromise({ ok: true, text: 'done', thinking: '', toolCalls: [] });
        };
      })
    });

    const slowPromise = slowService.runWorker({ prompt: 'Long task', cwd: ws });
    await new Promise(r => setTimeout(r, 80));
    const statusWhileRunning = service.getWorkerStatus();
    assert.equal(statusWhileRunning.active.length, 1);
    const activeSid = statusWhileRunning.active[0].sessionId;

    const delActive = service.deleteSession({ sessionId: activeSid });
    assert.equal(delActive.ok, false);
    assert.equal(delActive.code, 'session-active');

    // clearRecentWorkers clears recent[] and deletes finished session files while preserving active session
    const cleared = service.clearRecentWorkers();
    assert.equal(cleared.ok, true);
    assert.equal(cleared.active.length, 1);
    assert.deepEqual(cleared.recent, []);
    assert.equal(existsSync(join(dataDir, 'external-workers', 'sessions', `${runRes.sessionId}.json`)), false);
    assert.equal(existsSync(join(dataDir, 'external-workers', 'sessions', `${activeSid}.json`)), true);

    // Cross-process abort marker cancels running worker
    const abortRes = service.abortWorker({ sessionId: activeSid });
    assert.equal(abortRes.ok, true);
    const slowResult = await slowPromise;
    assert.equal(slowResult.ok, false);
    assert.equal(slowResult.status, 'aborted');
    if (releaseTurn) releaseTurn();

    // deleteSession removes the finished aborted session cleanly from recent & disk
    const delFinished = service.deleteSession({ sessionId: activeSid });
    assert.equal(delFinished.ok, true);
    assert.equal(delFinished.deleted, true);
    assert.equal(existsSync(join(dataDir, 'external-workers', 'sessions', `${activeSid}.json`)), false);
    assert.equal(service.getWorkerStatus().recent.some(r => r.sessionId === activeSid), false);
  } finally {
    tmp.clean();
  }
});

test('ask supports ignoreDisabled for tests, rejects CLI targets, and enforces 60s cooldown on 429', async () => {
  const tmp = makeTempDir('agy-ask-');
  try {
    let clock = 1_000_000;
    const callCounts = { m1: 0, rateLimited: 0 };

    const providerStore = {
      list: () => [{ id: 'p', name: 'OpenAI API', protocol: 'openai', baseUrl: 'https://api.example.com/v1', apiKey: 'k', models: ['m1', 'rateLimited'] }],
      get: id => (id === 'p' ? { id: 'p', name: 'OpenAI API', protocol: 'openai', baseUrl: 'https://api.example.com/v1', apiKey: 'k', models: ['m1', 'rateLimited'] } : null),
      resolveModelAsync: async ref => {
        const [, model] = ref.split('::');
        return { ok: true, provider: { id: 'p', name: 'OpenAI API' }, protocol: 'openai', baseUrl: 'https://api.example.com/v1', apiKey: 'k', model };
      }
    };

    const service = createExternalAgentService({
      dataDir: tmp.dir,
      providerStore,
      now: () => clock,
      cooldownMs: 60_000,
      completeTextFn: async ({ model }) => {
        callCounts[model] = (callCounts[model] || 0) + 1;
        if (model === 'rateLimited') {
          const err = new Error('HTTP 429: Too Many Requests');
          err.code = 'http-error';
          err.status = 429;
          throw err;
        }
        return `Answer from ${model}`;
      }
    });

    // Disabled by default, bypassable with ignoreDisabled: true
    assert.equal((await service.ask({ target: 'p::m1', prompt: 'Hi' })).code, 'disabled');

    const apiAsk = await service.ask({ target: 'p::m1', prompt: 'Hello', ignoreDisabled: true });
    assert.equal(apiAsk.ok, true);
    assert.equal(apiAsk.providerName, 'OpenAI API');
    assert.equal(apiAsk.model, 'm1');
    assert.equal(apiAsk.text, 'Answer from m1');

    // Legacy cli:: targets are rejected cleanly
    const cliRejected = await service.ask({ target: 'cli::codex', prompt: 'Hi', ignoreDisabled: true });
    assert.equal(cliRejected.ok, false);
    assert.equal(cliRejected.code, 'invalid-target');

    // Trigger 429 cooldown on p::rateLimited
    const rl1 = await service.ask({ target: 'p::rateLimited', prompt: 'Ping 1', ignoreDisabled: true });
    assert.equal(rl1.ok, false);
    assert.equal(callCounts.rateLimited, 1);

    clock += 10_000;
    const rl2 = await service.ask({ target: 'p::rateLimited', prompt: 'Ping 2', ignoreDisabled: true });
    assert.equal(rl2.ok, false);
    assert.equal(rl2.code, 'cooldown');
    assert.equal(callCounts.rateLimited, 1);

    clock += 55_000;
    const rl3 = await service.ask({ target: 'p::rateLimited', prompt: 'Ping 3', ignoreDisabled: true });
    assert.equal(rl3.ok, false);
    assert.equal(callCounts.rateLimited, 2);
  } finally {
    tmp.clean();
  }
});

test('scripts/external-agent-mcp.mjs exposes exact 3 clean Direct-API tools and enforces disabled state over stdio JSON-RPC', async () => {
  const tmp = makeTempDir('agy-mcp-');
  try {
    writeFileSync(join(tmp.dir, 'settings.json'), JSON.stringify({
      enabled: true,
      externalSubagents: false,
      externalWorkerTarget: 'prov_1::gpt-5.4',
      externalPermission: 'read-only'
    }), 'utf8');

    const child = spawn(process.execPath, [resolve('scripts/external-agent-mcp.mjs')], {
      env: { ...process.env, PLUGIN_DATA: tmp.dir },
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true
    });

    let buf = '';
    const waiters = new Map();
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      buf += chunk;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.trim()) continue;
        const msg = JSON.parse(line);
        if (Object.hasOwn(msg, 'id') && waiters.has(msg.id)) {
          const resFn = waiters.get(msg.id);
          waiters.delete(msg.id);
          resFn(msg);
        }
      }
    });

    const sendRpc = msg => new Promise((resolvePromise, rejectPromise) => {
      const timer = setTimeout(() => rejectPromise(new Error(`RPC timeout for ${msg.method}`)), 8000);
      if (Object.hasOwn(msg, 'id')) {
        waiters.set(msg.id, reply => {
          clearTimeout(timer);
          resolvePromise(reply);
        });
      } else {
        clearTimeout(timer);
        resolvePromise(null);
      }
      child.stdin.write(JSON.stringify(msg) + '\n');
    });

    try {
      const initRes = await sendRpc({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } }
      });
      assert.equal(initRes.result.serverInfo.name, 'agy-powertools_external');

      await sendRpc({ jsonrpc: '2.0', method: 'notifications/initialized' });
      assert.deepEqual((await sendRpc({ jsonrpc: '2.0', id: 2, method: 'ping' })).result, {});

      const listToolsRes = await sendRpc({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
      const toolNames = listToolsRes.result.tools.map(t => t.name);
      assert.deepEqual(toolNames, ['external_list_workers', 'external_ask', 'external_worker_run']);
      const listTool = listToolsRes.result.tools.find(t => t.name === 'external_list_workers');
      const askTool = listToolsRes.result.tools.find(t => t.name === 'external_ask');
      const runTool = listToolsRes.result.tools.find(t => t.name === 'external_worker_run');
      assert.equal(Object.hasOwn(listTool.inputSchema.properties, 'forceCliDetect'), false);
      assert.ok(listTool.inputSchema.properties.forceCodexCatalog);
      assert.ok(askTool.inputSchema.properties.reasoningEffort);
      assert.ok(runTool.inputSchema.properties.reasoningEffort);
      assert.ok(runTool.inputSchema.properties.sessionId);
      assert.ok(runTool.inputSchema.properties.waitMs);
      assert.ok(runTool.inputSchema.properties.waitOnly);
      assert.equal(Array.isArray(runTool.inputSchema.required) && runTool.inputSchema.required.includes('prompt'), false);

      // When disabled in Settings: list reports enabled=false, ask & worker_run return clean disabled notice
      const listCallDisabled = await sendRpc({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: { name: 'external_list_workers', arguments: {} }
      });
      assert.equal(listCallDisabled.result.isError, false);
      const disabledPayload = JSON.parse(listCallDisabled.result.content[0].text);
      assert.equal(disabledPayload.ok, true);
      assert.equal(disabledPayload.enabled, false);

      const askDisabled = await sendRpc({
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: { name: 'external_ask', arguments: { prompt: 'hello' } }
      });
      assert.equal(askDisabled.result.isError, true);
      assert.equal(JSON.parse(askDisabled.result.content[0].text).code, 'disabled');

      // Enable in Settings -> list reports enabled=true dynamically
      writeFileSync(join(tmp.dir, 'settings.json'), JSON.stringify({
        enabled: true,
        externalSubagents: true,
        externalWorkerTarget: 'prov_1::gpt-5.4',
        externalPermission: 'workspace-write'
      }), 'utf8');

      const listCallEnabled = await sendRpc({
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: { name: 'external_list_workers', arguments: {} }
      });
      const enabledPayload = JSON.parse(listCallEnabled.result.content[0].text);
      assert.equal(enabledPayload.ok, true);
      assert.equal(enabledPayload.enabled, true);
      assert.equal(enabledPayload.settings.externalSubagents, true);
      assert.equal(enabledPayload.settings.externalWorkerTarget, 'prov_1::gpt-5.4');
      assert.equal(enabledPayload.settings.externalPermission, 'workspace-write');
      assert.ok(Array.isArray(enabledPayload.providers));
      assert.ok(enabledPayload.codex && typeof enabledPayload.codex === 'object');
      assert.ok(Array.isArray(enabledPayload.activeWorkers));
      assert.ok(Array.isArray(enabledPayload.recentWorkers));
      assert.ok(typeof enabledPayload.backgroundWaitHint === 'string' && enabledPayload.backgroundWaitHint.includes('waitOnly: true'));
    } finally {
      child.stdin.end();
      child.kill();
    }
  } finally {
    tmp.clean();
  }
});

test('Native Codex target routing, case-sensitive slugs, continueWorker auto-routing, and contextWindow/speedTps telemetry', async () => {
  assert.equal(estimateModelContextWindow('gemini-2.5-pro'), 1_000_000);
  assert.equal(estimateModelContextWindow('gpt-4.1'), 1_000_000);
  assert.equal(estimateModelContextWindow('cpa/gpt-6.2-astra'), 258_400);
  assert.equal(estimateModelContextWindow('cpa/GPT-6.2-Astra'), 258_400);
  assert.equal(estimateModelContextWindow('CPA/GPT-6.2-ASTRA'), 258_400);
  assert.equal(estimateModelContextWindow('openai/GPT-5.4'), 258_400);
  assert.equal(estimateModelContextWindow('codex::cpa/GPT-6.2-Astra'), 258_400);
  assert.equal(estimateModelContextWindow('gemini-proxy::cpa/GPT-6.2-Astra'), 258_400);
  assert.equal(estimateModelContextWindow('gpt-4o'), 128_000);
  assert.equal(estimateModelContextWindow('claude-sonnet-4'), 200_000);
  assert.equal(estimateModelContextWindow('glm-5-plus'), 200_000);
  assert.equal(estimateModelContextWindow('deepseek-chat'), 128_000);
  assert.equal(estimateModelContextWindow('custom-unknown'), 200_000);

  const snap = computeTelemetrySnapshot({
    lastInputTokens: 60_200,
    lastCachedTokens: 30_100,
    model: 'cpa/gpt-6.2-astra',
    outputTokens: 279,
    generationDurationMs: 2000
  });
  assert.deepEqual(snap, {
    contextWindow: {
      usedTokens: 60200,
      maxTokens: 258400,
      usedPercent: 23.3,
      cachedTokens: 30100,
      newInputTokens: 30100,
      cacheHitPercent: 50
    },
    speedTps: 139.5
  });

  // Exact case-sensitive Codex target parsing
  assert.deepEqual(parseExternalTarget('codex::default'), {
    kind: 'codex',
    providerId: 'codex',
    model: '',
    isDefault: true,
    raw: 'codex::default',
    canonical: 'codex::default'
  });
  const slugParsed = parseExternalTarget('codex::cpa/GPT-6.2-Astra');
  assert.equal(slugParsed.kind, 'codex');
  assert.equal(slugParsed.model, 'cpa/GPT-6.2-Astra');
  assert.equal(slugParsed.canonical, 'codex::cpa/GPT-6.2-Astra');

  const tmp = makeTempDir('agy-codex-service-');
  try {
    const dataDir = join(tmp.dir, 'data');
    const ws = join(tmp.dir, 'ws');
    mkdirSync(dataDir, { recursive: true });
    mkdirSync(ws, { recursive: true });
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({
      enabled: true,
      externalSubagents: true,
      externalWorkerTarget: 'codex::default',
      externalPermission: 'workspace-write',
      externalCodexEffort: 'xhigh'
    }), 'utf8');

    const codexCalls = [];
    let listForceSeen = null;
    const service = createExternalAgentService({
      dataDir,
      providerStore: { list: () => [], get: () => null },
      listCodexModelsFn: async ({ force }) => {
        listForceSeen = force;
        return {
          available: true,
          path: 'C:\\Codex\\codex.exe',
          version: '0.171.0',
          source: 'codex-desktop',
          fromPath: false,
          hasCodexHome: true,
          defaultModel: 'cpa/GPT-6.2-Astra',
          defaultEffort: 'xhigh',
          defaultContextWindow: 500000,
          models: [
            {
              model: 'cpa/gpt-6.2-astra',
              displayName: 'Astra',
              description: 'Exact case slug',
              isDefault: false,
              defaultReasoningEffort: 'high',
              supportedReasoningEfforts: [
                { reasoningEffort: 'low', description: 'Fast' },
                { reasoningEffort: 'ultra', description: 'Ultra' }
              ],
              contextWindow: 500000
            }
          ]
        };
      },
      runCodexExecFn: async callOpts => {
        codexCalls.push(callOpts);
        const isResume = Boolean(callOpts.sessionId);
        const tid = callOpts.sessionId || 'thr_codex_9876';
        callOpts.onStepUpdate?.({
          eventType: 'item.completed',
          threadId: tid,
          resumeCommand: `"C:\\Codex\\codex.exe" resume ${tid}`,
          phase: 'tool',
          steps: [{
            index: 1,
            thinking: 'Checking files',
            text: '',
            toolCalls: [{ id: 'p1', name: 'apply_patch', path: 'index.mjs', added: 4, removed: 1, ok: true, summary: 'index.mjs (+4 -1)', output: '' }]
          }],
          finalText: '',
          usage: { inputTokens: isResume ? 150000 : 116500, cachedInputTokens: 50000, outputTokens: 279, totalTokens: isResume ? 150279 : 116779 },
          lastInputTokens: isResume ? 150000 : 116500,
          lastCachedTokens: 50000,
          contextWindow: 500000,
          speedTps: 139.5,
          touchedFiles: [{ path: isResume ? 'extra.mjs' : 'index.mjs', added: isResume ? 2 : 4, removed: isResume ? 0 : 1 }],
          totalAdded: isResume ? 2 : 4,
          totalRemoved: isResume ? 0 : 1,
          durationMs: 2000
        });
        return {
          ok: true,
          threadId: tid,
          resumeCommand: `"C:\\Codex\\codex.exe" resume ${tid}`,
          text: isResume ? 'Codex resumed ok.' : 'Codex run ok.',
          steps: [{
            index: 1,
            thinking: 'Checking files',
            text: isResume ? 'Codex resumed ok.' : 'Codex run ok.',
            toolCalls: [{ id: 'p1', name: 'apply_patch', path: isResume ? 'extra.mjs' : 'index.mjs', added: isResume ? 2 : 4, removed: isResume ? 0 : 1, ok: true, summary: 'patched', output: '' }]
          }],
          usage: { inputTokens: isResume ? 150000 : 116500, cachedInputTokens: 50000, outputTokens: 279, totalTokens: isResume ? 150279 : 116779 },
          lastInputTokens: isResume ? 150000 : 116500,
          lastCachedTokens: 50000,
          contextWindow: 500000,
          speedTps: 139.5,
          touchedFiles: [{ path: isResume ? 'extra.mjs' : 'index.mjs', added: isResume ? 2 : 4, removed: isResume ? 0 : 1 }],
          totalAdded: isResume ? 2 : 4,
          totalRemoved: isResume ? 0 : 1,
          durationMs: 2000
        };
      }
    });

    const listed = await service.listWorkers({ forceCodexCatalog: true });
    assert.equal(listed.ok, true);
    assert.equal(listForceSeen, true);
    assert.equal(listed.codex.available, true);
    assert.equal(listed.codex.defaultModel, 'cpa/GPT-6.2-Astra');
    assert.equal(listed.configured.backend, 'codex');
    assert.equal(listed.configured.model, 'cpa/GPT-6.2-Astra');

    // 1. codex::default omits -m (model === '') and resolves displayModel from defaultModel
    const defRun = await service.runWorker({
      prompt: 'Audit workspace',
      cwd: ws,
      permission: 'workspace-exec'
    });
    assert.equal(defRun.ok, true);
    assert.equal(defRun.backend, 'codex');
    assert.equal(defRun.codexSource, 'codex-desktop');
    assert.equal(defRun.model, 'cpa/GPT-6.2-Astra');
    assert.equal(defRun.reasoningEffort, 'xhigh');
    assert.equal(defRun.permission, 'workspace-write');
    assert.equal(defRun.permissionClamped, true);
    assert.equal(defRun.resumeCommand, '"C:\\Codex\\codex.exe" resume thr_codex_9876');
    assert.equal(defRun.contextWindow.usedPercent, 23.3);
    assert.equal(defRun.contextWindow.maxTokens, 500000);
    assert.equal(defRun.speedTps, 139.5);
    assert.equal(codexCalls[0].model, '');
    assert.equal(codexCalls[0].reasoningEffort, 'xhigh');
    assert.equal(codexCalls[0].sessionId, '');

    // Verify live-status.json and persisted session both contain Codex metadata + telemetry
    const liveStatus = service.getWorkerStatus({ sessionId: defRun.sessionId });
    assert.equal(liveStatus.worker.backend, 'codex');
    assert.equal(liveStatus.worker.codexSource, 'codex-desktop');
    assert.equal(liveStatus.worker.contextWindow.usedPercent, 23.3);
    assert.equal(liveStatus.worker.speedTps, 139.5);
    assert.equal(liveStatus.worker.resumeCommand, '"C:\\Codex\\codex.exe" resume thr_codex_9876');

    const detail1 = service.getSessionDetail({ sessionId: defRun.sessionId });
    assert.equal(detail1.session.backend, 'codex');
    assert.equal(detail1.session.codexThreadId, 'thr_codex_9876');
    assert.equal(detail1.session.contextWindow.usedPercent, 23.3);
    assert.equal(detail1.session.speedTps, 139.5);

    // 2. continueWorker auto-routes to runCodexExec with persisted codexThreadId
    const cont = await service.continueWorker({
      sessionId: defRun.sessionId,
      prompt: 'Now add extra.mjs'
    });
    assert.equal(cont.ok, true);
    assert.equal(cont.backend, 'codex');
    assert.equal(cont.text, 'Codex resumed ok.');
    assert.equal(codexCalls[1].sessionId, 'thr_codex_9876');
    assert.equal(cont.contextWindow.usedTokens, 150000);
    assert.equal(cont.contextWindow.usedPercent, 30);
    assert.deepEqual(cont.touchedFiles, [
      { path: 'index.mjs', added: 4, removed: 1 },
      { path: 'extra.mjs', added: 2, removed: 0 }
    ]);
    const wsReal = realpathSync(ws);
    assert.equal(codexCalls[1].cwd, wsReal);

    const resumedViaRunWorker = await service.runWorker({
      sessionId: defRun.sessionId,
      prompt: 'Resume through runWorker'
    });
    assert.equal(resumedViaRunWorker.ok, true);
    assert.equal(codexCalls[2].cwd, wsReal);

    const codexOverrideWs = join(tmp.dir, 'codex-override-ws');
    mkdirSync(codexOverrideWs, { recursive: true });
    const resumedWithOverride = await service.runWorker({
      sessionId: defRun.sessionId,
      prompt: 'Resume with an explicit workspace',
      cwd: codexOverrideWs
    });
    assert.equal(resumedWithOverride.ok, true);
    assert.equal(codexCalls[3].cwd, realpathSync(codexOverrideWs));

    // 3. Explicit exact-case Codex model slug + explicit reasoningEffort override
    const slugRun = await service.runWorker({
      target: 'codex::cpa/gpt-6.2-astra',
      prompt: 'Check slug casing',
      cwd: ws,
      reasoningEffort: 'ultra'
    });
    assert.equal(slugRun.ok, true);
    assert.equal(slugRun.model, 'cpa/gpt-6.2-astra');
    assert.equal(codexCalls[4].model, 'cpa/gpt-6.2-astra');
    assert.equal(codexCalls[4].reasoningEffort, 'ultra');

    // 4. ask() also supports Native Codex targets in read-only mode
    const askCodex = await service.ask({
      target: 'codex::cpa/gpt-6.2-astra',
      prompt: 'Explain this architecture',
      reasoningEffort: 'max'
    });
    assert.equal(askCodex.ok, true);
    assert.equal(askCodex.backend, 'codex');
    assert.equal(askCodex.model, 'cpa/gpt-6.2-astra');
    assert.equal(askCodex.reasoningEffort, 'max');
    assert.equal(codexCalls[5].permission, 'read-only');
    assert.equal(codexCalls[5].model, 'cpa/gpt-6.2-astra');
    assert.equal(codexCalls[5].reasoningEffort, 'max');
  } finally {
    tmp.clean();
  }
});

test('Direct-API ask, runWorker, and continueWorker enable provider web search by default, support overrides, and persist serverToolCalls into v2 session steps', async () => {
  const tmp = makeTempDir('agy-websearch-worker-');
  try {
    const dataDir = join(tmp.dir, 'data');
    const ws = join(tmp.dir, 'ws');
    mkdirSync(dataDir, { recursive: true });
    mkdirSync(ws, { recursive: true });
    writeFileSync(join(ws, 'notes.txt'), 'local workspace note\n', 'utf8');
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({
      enabled: true,
      externalSubagents: true,
      externalWorkerTarget: 'prov_ws::gpt-4.1',
      externalPermission: 'read-only'
    }), 'utf8');

    const providerStore = {
      list: () => [{ id: 'prov_ws', name: 'Responses API', protocol: 'openai-responses', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-ws', models: ['gpt-4.1'] }],
      get: id => (id === 'prov_ws' ? { id: 'prov_ws', name: 'Responses API', protocol: 'openai-responses', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-ws', models: ['gpt-4.1'] } : null),
      resolveModel: ref => {
        const [pid, model] = ref.split('::');
        if (pid !== 'prov_ws') return { ok: false, code: 'provider-not-found', error: 'Not found' };
        return {
          ok: true,
          provider: { id: 'prov_ws', name: 'Responses API', protocol: 'openai-responses' },
          protocol: 'openai-responses',
          baseUrl: 'https://api.example.com/v1',
          apiKey: 'sk-ws',
          model
        };
      },
      resolveModelAsync: async ref => providerStore.resolveModel(ref)
    };

    const recordedCalls = [];
    let callSeq = 0;

    const service = createExternalAgentService({
      dataDir,
      providerStore,
      completeAgentTurnFn: async callOpts => {
        callSeq += 1;
        recordedCalls.push({
          enableProviderWebSearch: callOpts.enableProviderWebSearch,
          systemPrompt: callOpts.systemPrompt,
          toolCount: callOpts.tools.length,
          messages: structuredClone(callOpts.messages)
        });

        // 1. ask() with default web search
        if (callSeq === 1) {
          return {
            ok: true,
            text: 'Latest release is v2.0.',
            thinking: '',
            toolCalls: [],
            serverToolCalls: [{
              id: 'ws_ask_1',
              name: 'web_search',
              args: { query: 'latest release version' },
              ok: true,
              summary: 'latest release version',
              output: 'Release Notes - https://example.com/releases'
            }],
            usage: { inputTokens: 120, outputTokens: 25, cachedInputTokens: 0 }
          };
        }

        // 2. ask() with explicit enableProviderWebSearch: false
        if (callSeq === 2) {
          return {
            ok: true,
            text: 'Offline reply.',
            thinking: '',
            toolCalls: [],
            serverToolCalls: [],
            usage: { inputTokens: 50, outputTokens: 10, cachedInputTokens: 0 }
          };
        }

        // 3. runWorker() Step 1: BOTH serverToolCalls (web_search) AND client workspace toolCall (read_file)
        if (callSeq === 3) {
          return {
            ok: true,
            thinking: 'Search external docs and inspect local notes.txt.',
            text: 'Checking docs and notes.',
            toolCalls: [{ id: 'tc_local_1', name: 'read_file', arguments: { path: 'notes.txt' } }],
            serverToolCalls: [{
              id: 'ws_step_1',
              name: 'web_search',
              args: { query: 'example spec' },
              ok: true,
              summary: 'example spec',
              output: 'Spec - https://docs.example.com/spec'
            }],
            usage: { inputTokens: 300, outputTokens: 40, cachedInputTokens: 0 }
          };
        }

        // 4. runWorker() Step 2: ONLY serverToolCalls (web_search) and final text (no client toolCalls)
        if (callSeq === 4) {
          return {
            ok: true,
            thinking: 'Verify one more detail online before answering.',
            text: 'Combined local notes with online spec.',
            toolCalls: [],
            serverToolCalls: [{
              id: 'ws_step_2',
              name: 'web_search',
              args: { query: 'example spec changelog' },
              ok: true,
              summary: 'example spec changelog',
              output: 'Changelog - https://docs.example.com/changelog'
            }],
            usage: { inputTokens: 420, outputTokens: 60, cachedInputTokens: 100 }
          };
        }

        // 5. continueWorker() with explicit enableProviderWebSearch: false
        return {
          ok: true,
          thinking: '',
          text: 'Continued without web search.',
          toolCalls: [],
          serverToolCalls: [],
          usage: { inputTokens: 500, outputTokens: 20, cachedInputTokens: 200 }
        };
      }
    });

    // 1. ask() enables provider web search by default and returns normalized serverToolCalls
    const askRes = await service.ask({ prompt: 'What is the latest release?' });
    assert.equal(askRes.ok, true);
    assert.equal(askRes.text, 'Latest release is v2.0.');
    assert.equal(recordedCalls[0].enableProviderWebSearch, true);
    assert.equal(recordedCalls[0].toolCount, 0);
    assert.deepEqual(askRes.serverToolCalls, [{
      id: 'ws_ask_1',
      name: 'web_search',
      args: { query: 'latest release version' },
      ok: true,
      summary: 'latest release version',
      output: 'Release Notes - https://example.com/releases',
      path: '',
      added: 0,
      removed: 0,
      durationMs: 0
    }]);

    // 2. ask() allows overriding enableProviderWebSearch: false
    const askOff = await service.ask({ prompt: 'No search', enableProviderWebSearch: false });
    assert.equal(askOff.ok, true);
    assert.equal(recordedCalls[1].enableProviderWebSearch, false);

    // 3. runWorker() passes enableProviderWebSearch: true, updates system prompt, persists serverToolCalls in both mixed and final steps
    const runRes = await service.runWorker({
      prompt: 'Compare notes.txt against online spec',
      cwd: ws
    });
    assert.equal(runRes.ok, true);
    assert.equal(recordedCalls[2].enableProviderWebSearch, true);
    assert.match(recordedCalls[2].systemPrompt, /web search/i);
    assert.match(recordedCalls[2].systemPrompt, /fabricat/i);

    // Verify step 2 did NOT send ws_step_1 as a client tool_call in messages[]
    const assistantHistoryMsg = recordedCalls[3].messages.find(m => m.role === 'assistant');
    assert.deepEqual(assistantHistoryMsg.toolCalls.map(c => c.name), ['read_file']);

    // Verify persisted v2 session timeline includes normalized serverToolCalls alongside local toolCalls
    const detail = service.getSessionDetail({ sessionId: runRes.sessionId });
    assert.equal(detail.ok, true);
    assert.equal(detail.session.turns.length, 1);
    assert.equal(detail.session.turns[0].steps.length, 2);

    const step1Calls = detail.session.turns[0].steps[0].toolCalls;
    assert.equal(step1Calls.length, 2);
    assert.deepEqual(step1Calls[0], {
      id: 'ws_step_1',
      name: 'web_search',
      args: { query: 'example spec' },
      ok: true,
      summary: 'example spec',
      output: 'Spec - https://docs.example.com/spec',
      path: '',
      added: 0,
      removed: 0,
      durationMs: 0
    });
    assert.equal(step1Calls[1].name, 'read_file');
    assert.equal(step1Calls[1].ok, true);

    const step2Calls = detail.session.turns[0].steps[1].toolCalls;
    assert.deepEqual(step2Calls, [{
      id: 'ws_step_2',
      name: 'web_search',
      args: { query: 'example spec changelog' },
      ok: true,
      summary: 'example spec changelog',
      output: 'Changelog - https://docs.example.com/changelog',
      path: '',
      added: 0,
      removed: 0,
      durationMs: 0
    }]);

    // 4. continueWorker() forwards enableProviderWebSearch override cleanly
    const contRes = await service.continueWorker({
      sessionId: runRes.sessionId,
      prompt: 'Follow up offline',
      enableProviderWebSearch: false
    });
    assert.equal(contRes.ok, true);
    assert.equal(recordedCalls[4].enableProviderWebSearch, false);

    // 5. Real end-to-end ask() via default aiProvider.completeAgentTurn + custom fetcher sends web_search_preview
    let wirePayload = null;
    const wiredService = createExternalAgentService({
      dataDir,
      providerStore,
      fetcher: async (_url, init) => {
        wirePayload = JSON.parse(init.body);
        const body = JSON.stringify({
          id: 'resp_live_1',
          output: [
            { id: 'ws_live_1', type: 'web_search_call', status: 'completed', action: { type: 'search', query: 'live query' } },
            {
              type: 'message',
              content: [{
                type: 'output_text',
                text: 'Live web answer.',
                annotations: [{ type: 'url_citation', url: 'https://example.com/live', title: 'Live Source' }]
              }]
            }
          ],
          usage: { input_tokens: 80, output_tokens: 15 }
        });
        return {
          ok: true,
          status: 200,
          headers: { 'content-type': 'application/json' },
          async json() { return JSON.parse(body); },
          async text() { return body; }
        };
      }
    });
    const wiredAsk = await wiredService.ask({ prompt: 'Search live' });
    assert.equal(wiredAsk.ok, true);
    assert.equal(wiredAsk.text, 'Live web answer.');
    assert.deepEqual(wirePayload.tools, [{ type: 'web_search_preview' }]);
    assert.equal(wiredAsk.serverToolCalls.length, 1);
    assert.equal(wiredAsk.serverToolCalls[0].name, 'web_search');
    assert.equal(wiredAsk.serverToolCalls[0].summary, 'live query');
    assert.equal(wiredAsk.serverToolCalls[0].output, 'Live Source - https://example.com/live');
  } finally {
    tmp.clean();
  }
});

test('Codex worker and ask use live rollout contextWindow (overriding 500k defaultContextWindow) while preserving cumulative usage', async () => {
  const tmp = makeTempDir('agy-codex-rollout-worker-');
  try {
    const dataDir = join(tmp.dir, 'data');
    const ws = join(tmp.dir, 'ws');
    const codexHome = join(tmp.dir, '.codex');
    const sessionDayDir = join(codexHome, 'sessions', '2026', '11', '29');
    mkdirSync(dataDir, { recursive: true });
    mkdirSync(ws, { recursive: true });
    mkdirSync(sessionDayDir, { recursive: true });

    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({
      enabled: true,
      externalSubagents: true,
      externalWorkerTarget: 'codex::default',
      externalPermission: 'read-only',
      externalCodexEffort: 'high'
    }), 'utf8');

    const threadId = 'thr_live_astra_001';
    const rolloutFile = join(sessionDayDir, `rollout-2026-11-29T17-20-00-${threadId}.jsonl`);
    const mockCodex = join(tmp.dir, 'mock-codex-service.mjs');
    writeFileSync(mockCodex, `
      import { appendFileSync, writeFileSync } from 'node:fs';
      const rolloutFile = ${JSON.stringify(rolloutFile)};
      const threadId = ${JSON.stringify(threadId)};
      const emit = obj => process.stdout.write(JSON.stringify(obj) + '\\n');
      process.stdin.resume();
      process.stdin.on('end', () => {
        emit({ type: 'thread.started', thread_id: threadId });
        writeFileSync(rolloutFile, JSON.stringify({
          type: 'event_msg',
          payload: {
            type: 'token_count',
            info: {
              total_token_usage: { input_tokens: 80000, cached_input_tokens: 60000, output_tokens: 250, total_tokens: 80250 },
              last_token_usage: { input_tokens: 80000, cached_input_tokens: 60000, output_tokens: 250, total_tokens: 80250 },
              model_context_window: 258400
            }
          }
        }) + '\\n', 'utf8');
        emit({ type: 'item.completed', item: { id: 'c1', type: 'command_execution', command: 'echo ok', exit_code: 0, aggregated_output: 'ok\\n', duration_ms: 10 } });
        setTimeout(() => {
          appendFileSync(rolloutFile, JSON.stringify({
            type: 'event_msg',
            payload: {
              type: 'token_count',
              info: {
                total_token_usage: { input_tokens: 1103465, cached_input_tokens: 799744, output_tokens: 1679, total_tokens: 1105144 },
                last_token_usage: { input_tokens: 149663, cached_input_tokens: 141056, output_tokens: 527, reasoning_output_tokens: 28, total_tokens: 150190 },
                model_context_window: 258400
              }
            }
          }) + '\\n', 'utf8');
          emit({ type: 'item.completed', item: { id: 'a1', type: 'agent_message', text: 'Audit complete.' } });
          emit({ type: 'turn.completed', usage: { input_tokens: 1103465, cached_input_tokens: 799744, output_tokens: 1679 } });
          process.exit(0);
        }, 40);
      });
    `, 'utf8');

    const fakeBin = join(tmp.dir, 'codex-fake');
    const observedLiveContexts = [];
    let serviceRef;

    const service = createExternalAgentService({
      dataDir,
      home: tmp.dir,
      env: { ...process.env, CODEX_HOME: codexHome },
      providerStore: { list: () => [], get: () => null },
      listCodexModelsFn: async () => ({
        available: true,
        path: fakeBin,
        version: '0.171.0',
        source: 'codex-cli',
        fromPath: true,
        hasCodexHome: true,
        defaultModel: 'cpa/GPT-6.2-Astra',
        defaultEffort: 'high',
        defaultContextWindow: 500000,
        models: [
          {
            model: 'cpa/GPT-6.2-Astra',
            displayName: 'GPT-6.2-Astra',
            description: 'Codex default',
            isDefault: true,
            defaultReasoningEffort: 'high',
            supportedReasoningEfforts: [{ reasoningEffort: 'high', description: 'High' }],
            contextWindow: null
          }
        ]
      }),
      runCodexExecFn: opts => runCodexExec({
        ...opts,
        spawnFn: (_cmd, args, spawnOpts) => spawn(process.execPath, [mockCodex, ...args], {
          ...spawnOpts,
          shell: false,
          windowsHide: true
        })
      })
    });
    serviceRef = service;

    const res = await service.runWorker({
      prompt: 'Inspect repository',
      cwd: ws,
      onProgress: evt => {
        const live = serviceRef.getWorkerStatus({ sessionId: evt.sessionId });
        if (live.found && live.worker?.contextWindow?.usedTokens > 0) {
          observedLiveContexts.push(structuredClone(live.worker.contextWindow));
        }
      }
    });

    assert.equal(res.ok, true);
    assert.equal(res.model, 'cpa/GPT-6.2-Astra');
    // Cumulative usage stays 1,103,465
    assert.equal(res.usage.inputTokens, 1103465);
    assert.equal(res.usage.cachedInputTokens, 799744);
    assert.equal(res.usage.outputTokens, 1679);
    // Real single-step contextWindow wins over 500,000 defaultContextWindow
    assert.deepEqual(res.contextWindow, {
      usedTokens: 149663,
      maxTokens: 258400,
      usedPercent: 57.9,
      cachedTokens: 141056,
      newInputTokens: 8607,
      cacheHitPercent: 94.2
    });

    // Live progress observed step 1 (80,000 / 258,400) before step 2 (149,663 / 258,400)
    assert.ok(observedLiveContexts.some(cw => cw.usedTokens === 80000 && cw.maxTokens === 258400 && cw.usedPercent === 31));
    assert.ok(observedLiveContexts.some(cw => cw.usedTokens === 149663 && cw.maxTokens === 258400 && cw.usedPercent === 57.9));

    // Persisted session detail & live-status.json match exact rollout context window
    const detail = service.getSessionDetail({ sessionId: res.sessionId });
    assert.deepEqual(detail.session.contextWindow, res.contextWindow);
    const status = service.getWorkerStatus({ sessionId: res.sessionId });
    assert.deepEqual(status.worker.contextWindow, res.contextWindow);

    // Explicit non-default Codex slug without rollout uses 258,400 estimate, never unrelated 500,000 defaultContextWindow,
    // and ask() with lastCachedTokens === 0 must not fall back to cumulative cachedInputTokens
    const noRolloutService = createExternalAgentService({
      dataDir,
      home: tmp.dir,
      providerStore: { list: () => [], get: () => null },
      listCodexModelsFn: async () => ({
        available: true,
        path: fakeBin,
        version: '0.171.0',
        source: 'codex-cli',
        fromPath: true,
        hasCodexHome: true,
        defaultModel: 'other-500k-model',
        defaultEffort: 'high',
        defaultContextWindow: 500000,
        models: []
      }),
      runCodexExecFn: async () => ({
        ok: true,
        threadId: 'thr_norollout_1',
        resumeCommand: 'codex resume thr_norollout_1',
        text: 'Done',
        steps: [],
        usage: { inputTokens: 300000, cachedInputTokens: 200000, outputTokens: 100, totalTokens: 300100 },
        lastInputTokens: 50000,
        lastCachedTokens: 0,
        contextWindow: null,
        codexContextWindow: null,
        speedTps: 50,
        touchedFiles: [],
        totalAdded: 0,
        totalRemoved: 0,
        durationMs: 2000
      })
    });

    const askNoRollout = await noRolloutService.ask({
      target: 'codex::cpa/GPT-6.2-Astra',
      prompt: 'Quick check'
    });
    assert.equal(askNoRollout.ok, true);
    assert.deepEqual(askNoRollout.contextWindow, {
      usedTokens: 50000,
      maxTokens: 258400,
      usedPercent: 19.3,
      cachedTokens: 0,
      newInputTokens: 50000,
      cacheHitPercent: 0
    });
  } finally {
    tmp.clean();
  }
});

test('Direct-API Anthropic worker sums separated cache_read_input_tokens into single-step contextWindow and updates live per step', async () => {
  const tmp = makeTempDir('agy-anthropic-cw-');
  try {
    const dataDir = join(tmp.dir, 'data');
    const ws = join(tmp.dir, 'ws');
    mkdirSync(dataDir, { recursive: true });
    mkdirSync(ws, { recursive: true });
    writeFileSync(join(ws, 'sample.txt'), 'hello anthropic\n', 'utf8');
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({
      enabled: true,
      externalSubagents: true,
      externalWorkerTarget: 'prov_anth::claude-sonnet-4',
      externalPermission: 'read-only'
    }), 'utf8');

    const providerStore = {
      list: () => [{ id: 'prov_anth', name: 'Anthropic', protocol: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', apiKey: 'sk-ant', models: ['claude-sonnet-4'] }],
      get: id => (id === 'prov_anth' ? { id: 'prov_anth', name: 'Anthropic', protocol: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', apiKey: 'sk-ant', models: ['claude-sonnet-4'] } : null),
      resolveModel: ref => {
        const [, model] = ref.split('::');
        return {
          ok: true,
          provider: { id: 'prov_anth', name: 'Anthropic', protocol: 'anthropic' },
          protocol: 'anthropic',
          baseUrl: 'https://api.anthropic.com/v1',
          apiKey: 'sk-ant',
          model
        };
      },
      resolveModelAsync: async ref => providerStore.resolveModel(ref)
    };

    let fetchStep = 0;
    const midStepSnapshots = [];
    let serviceRef;

    const service = createExternalAgentService({
      dataDir,
      providerStore,
      fetcher: async () => {
        fetchStep += 1;
        if (fetchStep === 1) {
          const body = JSON.stringify({
            id: 'msg_1',
            content: [
              { type: 'tool_use', id: 'toolu_1', name: 'read_file', input: { path: 'sample.txt' } }
            ],
            // Anthropic separates non-cached input_tokens (2000) from cache_read_input_tokens (48000)
            usage: { input_tokens: 2000, cache_read_input_tokens: 48000, output_tokens: 150 }
          });
          return {
            ok: true,
            status: 200,
            headers: { 'content-type': 'application/json' },
            async json() { return JSON.parse(body); },
            async text() { return body; }
          };
        }
        // Before Step 2 completes, verify live status already shows Step 1's full prompt size (50,000, not 2,000!)
        const live = serviceRef.getWorkerStatus();
        if (live.active[0]?.contextWindow) {
          midStepSnapshots.push(structuredClone(live.active[0].contextWindow));
        }
        const body = JSON.stringify({
          id: 'msg_2',
          content: [{ type: 'text', text: 'Read sample.txt cleanly.' }],
          usage: { input_tokens: 1500, cache_read_input_tokens: 60000, output_tokens: 200 }
        });
        return {
          ok: true,
          status: 200,
          headers: { 'content-type': 'application/json' },
          async json() { return JSON.parse(body); },
          async text() { return body; }
        };
      }
    });
    serviceRef = service;

    const res = await service.runWorker({
      prompt: 'Read sample.txt',
      cwd: ws,
      enableProviderWebSearch: false
    });
    assert.equal(res.ok, true);
    // Live Step 1 snapshot: 2,000 + 48,000 = 50,000 total prompt tokens, cached 48,000, new 2,000
    assert.equal(midStepSnapshots.length, 1);
    assert.deepEqual(midStepSnapshots[0], {
      usedTokens: 50000,
      maxTokens: 200000,
      usedPercent: 25,
      cachedTokens: 48000,
      newInputTokens: 2000,
      cacheHitPercent: 96
    });
    // Final contextWindow is Step 2 ONLY (61,500), NEVER cumulative (111,500)
    assert.deepEqual(res.contextWindow, {
      usedTokens: 61500,
      maxTokens: 200000,
      usedPercent: 30.8,
      cachedTokens: 60000,
      newInputTokens: 1500,
      cacheHitPercent: 97.6
    });
    assert.equal(res.usage.inputTokens, 111500);
    assert.equal(res.usage.cachedInputTokens, 108000);
    assert.equal(res.usage.outputTokens, 350);
  } finally {
    tmp.clean();
  }
});

test('scripts/external-agent-mcp.mjs real stdio JSON-RPC supports fast 1-call completion, non-aborting background yield, waitOnly attachment, post-completion waitOnly, and follow-up turns', async () => {
  const tmp = makeTempDir('agy-mcp-bg-stdio-');
  const dataDir = join(tmp.dir, 'data');
  const ws = join(tmp.dir, 'ws');
  mkdirSync(dataDir, { recursive: true });
  mkdirSync(ws, { recursive: true });

  let slowGateReachedResolve;
  const slowGateReached = new Promise(r => { slowGateReachedResolve = r; });
  let releaseSlowStep;
  const slowStepReleased = new Promise(r => { releaseSlowStep = r; });

  let slowRequestCount = 0;
  let followUpSeen = false;

  const httpServer = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const lastUser = [...messages].reverse().find(m => m.role === 'user')?.content || '';
    const hasToolReply = messages.some(m => m.role === 'tool');

    const sendChatJson = (messageObj, usage = { prompt_tokens: 1200, completion_tokens: 40, total_tokens: 1240 }) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({
        id: 'chatcmpl_test',
        object: 'chat.completion',
        choices: [{ index: 0, message: messageObj, finish_reason: messageObj.tool_calls ? 'tool_calls' : 'stop' }],
        usage
      }));
    };

    if (String(lastUser).includes('FAST_TASK')) {
      sendChatJson({ role: 'assistant', content: 'Fast task done.' });
      return;
    }

    if (String(lastUser).includes('FOLLOW_UP_TASK')) {
      followUpSeen = true;
      sendChatJson({ role: 'assistant', content: 'Follow-up turn completed.' });
      return;
    }

    if (String(lastUser).includes('SLOW_TASK')) {
      if (!hasToolReply) {
        slowRequestCount += 1;
        slowGateReachedResolve();
        await slowStepReleased;
        sendChatJson({
          role: 'assistant',
          content: 'Writing output file now.',
          tool_calls: [{
            id: 'call_write_1',
            type: 'function',
            function: {
              name: 'write_file',
              arguments: JSON.stringify({ path: 'result.txt', content: 'line-a\nline-b\n' })
            }
          }]
        });
        return;
      }
      sendChatJson({ role: 'assistant', content: 'Slow task finished cleanly.' });
      return;
    }

    sendChatJson({ role: 'assistant', content: 'Default reply.' });
  });

  await new Promise(r => httpServer.listen(0, '127.0.0.1', r));
  const { port } = httpServer.address();

  try {
    writeFileSync(join(dataDir, 'ai-providers.json'), JSON.stringify({
      providers: [{
        id: 'prov_local',
        name: 'Local Mock',
        protocol: 'openai',
        baseUrl: `http://127.0.0.1:${port}/v1`,
        apiKey: 'sk-local-test',
        models: ['gpt-6.2-astra']
      }]
    }), 'utf8');

    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({
      enabled: true,
      externalSubagents: true,
      externalWorkerTarget: 'prov_local::gpt-6.2-astra',
      externalPermission: 'workspace-write'
    }), 'utf8');

    const child = spawn(process.execPath, [resolve('scripts/external-agent-mcp.mjs')], {
      env: { ...process.env, PLUGIN_DATA: dataDir },
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true
    });

    let stderrText = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', chunk => { stderrText += chunk; });

    let buf = '';
    const waiters = new Map();
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      buf += chunk;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.trim()) continue;
        const msg = JSON.parse(line);
        if (Object.hasOwn(msg, 'id') && waiters.has(msg.id)) {
          const resolveFn = waiters.get(msg.id);
          waiters.delete(msg.id);
          resolveFn(msg);
        }
      }
    });

    const sendRpc = msg => new Promise((resolvePromise, rejectPromise) => {
      const timer = setTimeout(() => rejectPromise(new Error(`RPC timeout for ${msg.method}`)), 8000);
      if (Object.hasOwn(msg, 'id')) {
        waiters.set(msg.id, reply => {
          clearTimeout(timer);
          resolvePromise(reply);
        });
      } else {
        clearTimeout(timer);
        resolvePromise(null);
      }
      child.stdin.write(JSON.stringify(msg) + '\n');
    });

    try {
      await sendRpc({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } }
      });

      // 1. Verify exact 3 tools
      const listTools = await sendRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
      assert.deepEqual(listTools.result.tools.map(t => t.name), [
        'external_list_workers',
        'external_ask',
        'external_worker_run'
      ]);

      // 2. Fast worker completes in 1 call before waitMs
      const fastCall = await sendRpc({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'external_worker_run',
          arguments: { prompt: 'FAST_TASK', cwd: ws, role: 'Fast Worker', waitMs: 5000 }
        }
      });
      assert.equal(fastCall.result.isError, false);
      const fastPayload = JSON.parse(fastCall.result.content[0].text);
      assert.equal(fastPayload.ok, true);
      assert.equal(fastPayload.status, 'completed');
      assert.equal(fastPayload.stillRunning, undefined);
      assert.equal(fastPayload.text, 'Fast task done.');

      // 3. Slow worker exceeds waitMs -> yields stillRunning: true WITHOUT aborting
      const slowCall = await sendRpc({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'external_worker_run',
          arguments: {
            prompt: 'SLOW_TASK',
            cwd: ws,
            role: 'Deep Coder',
            permission: 'workspace-write',
            waitMs: 60
          }
        }
      });
      assert.equal(slowCall.result.isError, false);
      const yieldPayload = JSON.parse(slowCall.result.content[0].text);
      assert.equal(yieldPayload.ok, true);
      assert.equal(yieldPayload.status, 'running');
      assert.equal(yieldPayload.stillRunning, true);
      assert.ok(typeof yieldPayload.sessionId === 'string' && yieldPayload.sessionId.startsWith('ext_'));
      assert.equal(yieldPayload.role, 'Deep Coder');
      assert.equal(yieldPayload.backend, 'api');
      assert.equal(yieldPayload.model, 'gpt-6.2-astra');
      assert.ok(Array.isArray(yieldPayload.touchedFiles));
      assert.ok(yieldPayload.message.includes('external_worker_run({ sessionId, waitOnly: true })'));

      await slowGateReached;

      // 4. external_list_workers reports active worker with stillRunning: true
      const listWhileRunning = await sendRpc({
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: { name: 'external_list_workers', arguments: {} }
      });
      const listPayload = JSON.parse(listWhileRunning.result.content[0].text);
      const activeEntry = listPayload.activeWorkers.find(w => w.sessionId === yieldPayload.sessionId);
      assert.ok(activeEntry, 'Expected running session in activeWorkers');
      assert.equal(activeEntry.stillRunning, true);
      assert.ok(listPayload.backgroundWaitHint.includes('waitOnly: true'));

      // 5. Attach with waitOnly: true (no prompt!) and release worker -> full completed result
      const waitCallPromise = sendRpc({
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: {
          name: 'external_worker_run',
          arguments: { sessionId: yieldPayload.sessionId, waitOnly: true, waitMs: 5000 }
        }
      });
      await new Promise(r => setTimeout(r, 30));
      releaseSlowStep();

      const waitCall = await waitCallPromise;
      assert.equal(waitCall.result.isError, false);
      const finalPayload = JSON.parse(waitCall.result.content[0].text);
      assert.equal(finalPayload.ok, true);
      assert.equal(finalPayload.status, 'completed');
      assert.equal(finalPayload.sessionId, yieldPayload.sessionId);
      assert.equal(finalPayload.text, 'Slow task finished cleanly.');
      assert.deepEqual(finalPayload.touchedFiles, [{ path: 'result.txt', added: 2, removed: 0 }]);
      assert.equal(readFileSync(join(ws, 'result.txt'), 'utf8'), 'line-a\nline-b\n');
      assert.equal(slowRequestCount, 1, 'Slow worker must NOT be restarted');

      // 6. waitOnly: true called AFTER background worker already finished returns result immediately
      const postDoneCall = await sendRpc({
        jsonrpc: '2.0',
        id: 7,
        method: 'tools/call',
        params: {
          name: 'external_worker_run',
          arguments: { sessionId: yieldPayload.sessionId, waitOnly: true, waitMs: 1000 }
        }
      });
      assert.equal(postDoneCall.result.isError, false);
      const postDonePayload = JSON.parse(postDoneCall.result.content[0].text);
      assert.equal(postDonePayload.ok, true);
      assert.equal(postDonePayload.status, 'completed');
      assert.equal(postDonePayload.text, 'Slow task finished cleanly.');

      // 7. Multi-turn follow-up on the same finished sessionId starts a new turn cleanly
      const followUpCall = await sendRpc({
        jsonrpc: '2.0',
        id: 8,
        method: 'tools/call',
        params: {
          name: 'external_worker_run',
          arguments: { sessionId: yieldPayload.sessionId, prompt: 'FOLLOW_UP_TASK', waitMs: 5000 }
        }
      });
      assert.equal(followUpCall.result.isError, false);
      const followUpPayload = JSON.parse(followUpCall.result.content[0].text);
      assert.equal(followUpPayload.ok, true);
      assert.equal(followUpPayload.status, 'completed');
      assert.equal(followUpPayload.text, 'Follow-up turn completed.');
      assert.equal(followUpSeen, true);

      // 8. Clean stdin EOF shutdown
      const exitPromise = new Promise(resolveExit => child.once('close', code => resolveExit(code)));
      child.stdin.end();
      const exitCode = await exitPromise;
      assert.equal(exitCode, 0);
      assert.equal(stderrText.trim(), '');
    } finally {
      try { releaseSlowStep(); } catch {}
      try { child.stdin.end(); } catch {}
      try { child.kill(); } catch {}
    }
  } finally {
    await new Promise(r => httpServer.close(r));
    tmp.clean();
  }
});

test('createExternalAgentMcpServer handles timeout decoupling, request cancellation safety, duplicate-call coalescing, cross-process disk polling, UI abort, progress scoping, and job pruning', async () => {
  const tmp = makeTempDir('agy-mcp-unit-');
  const dataDir = join(tmp.dir, 'data');
  const ws = join(tmp.dir, 'ws');
  mkdirSync(dataDir, { recursive: true });
  mkdirSync(ws, { recursive: true });

  const providerStore = {
    list: () => [{ id: 'prov_u', name: 'Unit API', protocol: 'openai', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-u', models: ['gpt-6.2-astra'] }],
    get: id => (id === 'prov_u' ? { id: 'prov_u', name: 'Unit API', protocol: 'openai', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-u', models: ['gpt-6.2-astra'] } : null),
    resolveModel: ref => {
      const [, model] = ref.split('::');
      return { ok: true, provider: { id: 'prov_u', name: 'Unit API', protocol: 'openai' }, protocol: 'openai', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-u', model };
    },
    resolveModelAsync: async ref => providerStore.resolveModel(ref)
  };

  writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({
    enabled: true,
    externalSubagents: true,
    externalWorkerTarget: 'prov_u::gpt-6.2-astra',
    externalPermission: 'workspace-write'
  }), 'utf8');

  try {
    // Verify exported TOOLS has exact 3 entries
    assert.deepEqual(EXTERNAL_MCP_TOOLS.map(t => t.name), [
      'external_list_workers',
      'external_ask',
      'external_worker_run'
    ]);

    // 1. Mock service tests: timeout defaults/clamping, detached signal, duplicate call coalescing, progress scoping, pruning
    const seenRunCalls = [];
    const notifications = [];
    let releaseSlowJob;
    let emitSlowProgress;

    const mockService = {
      allocateSessionId: () => `ext_mock_${String(seenRunCalls.length + 1).padStart(4, '0')}`,
      listWorkers: async () => ({
        ok: true,
        enabled: true,
        settings: { enabled: true, externalSubagents: true },
        providers: [],
        codex: { available: false, models: [] },
        activeWorkers: [],
        recentWorkers: []
      }),
      getWorkerStatus: ({ sessionId }) => ({
        ok: true,
        found: true,
        worker: {
          sessionId,
          backend: 'api',
          role: 'Mock Role',
          target: 'prov_u::gpt-6.2-astra',
          model: 'gpt-6.2-astra',
          status: 'running',
          phase: 'thinking',
          step: 2,
          startedAt: Date.now() - 100,
          durationMs: 100,
          contextWindow: { usedTokens: 1000, maxTokens: 258400, usedPercent: 0.4, cachedTokens: 0, newInputTokens: 1000, cacheHitPercent: 0 },
          usage: { inputTokens: 1000, outputTokens: 50, cachedInputTokens: 0, totalTokens: 1050 },
          touchedFiles: [{ path: 'draft.mjs', added: 5, removed: 1 }],
          resumeCommand: ''
        }
      }),
      getSessionDetail: () => ({ ok: false, code: 'session-not-found', error: 'Not found' }),
      runWorker: async opts => {
        seenRunCalls.push(opts);
        const sid = opts.sessionId || opts.initialSessionId;
        if (opts.prompt === 'SLOW_MOCK') {
          emitSlowProgress = evt => opts.onProgress?.(evt);
          await new Promise(resolveJob => { releaseSlowJob = resolveJob; });
          return {
            ok: true,
            status: 'completed',
            backend: 'api',
            sessionId: sid,
            text: 'Slow mock completed',
            touchedFiles: [{ path: 'draft.mjs', added: 5, removed: 1 }]
          };
        }
        return {
          ok: true,
          status: 'completed',
          backend: 'api',
          sessionId: sid,
          text: `Done:${opts.prompt}`,
          touchedFiles: []
        };
      }
    };

    const mcp = createExternalAgentMcpServer({
      service: mockService,
      maxFinishedJobs: 3,
      writeMessage: msg => notifications.push(msg)
    });

    const callTool = async (name, args, { signal, progressToken } = {}) => {
      const res = await mcp.handleToolCall({
        name,
        arguments: args,
        ...(progressToken !== undefined ? { _meta: { progressToken } } : {})
      }, signal);
      return { isError: res.isError, payload: JSON.parse(res.content[0].text) };
    };

    // Validation checks
    const missingSid = await callTool('external_worker_run', { waitOnly: true });
    assert.equal(missingSid.isError, true);
    assert.equal(missingSid.payload.code, 'session-id-required');

    const missingPrompt = await callTool('external_worker_run', {});
    assert.equal(missingPrompt.isError, true);
    assert.equal(missingPrompt.payload.code, 'prompt-required');

    // Default worker timeoutMs is 600_000 and huge timeoutMs clamps to 1_800_000; no per-request signal passed
    await callTool('external_worker_run', { prompt: 'QUICK_1', waitMs: 500 });
    assert.equal(seenRunCalls[0].timeoutMs, DEFAULT_WORKER_TIMEOUT_MS);
    assert.equal(seenRunCalls[0].signal, undefined);

    await callTool('external_worker_run', { prompt: 'QUICK_2', timeoutMs: 9_999_999, waitMs: 500 });
    assert.equal(seenRunCalls[1].timeoutMs, MAX_WORKER_TIMEOUT_MS);

    // Start slow job with progressToken 'tok-1' and cancel the MCP request wait early -> worker MUST NOT be aborted
    const req1Controller = new AbortController();
    const slowStartPromise = callTool('external_worker_run', {
      prompt: 'SLOW_MOCK',
      waitMs: 5000
    }, { signal: req1Controller.signal, progressToken: 'tok-1' });
    await new Promise(r => setTimeout(r, 20));
    emitSlowProgress({ phase: 'thinking', step: 1, maxSteps: 4, detail: 'Step 1' });
    req1Controller.abort(new Error('Client cancelled wait'));

    const cancelledYield = await slowStartPromise;
    assert.equal(cancelledYield.isError, false);
    assert.equal(cancelledYield.payload.ok, true);
    assert.equal(cancelledYield.payload.status, 'running');
    assert.equal(cancelledYield.payload.stillRunning, true);
    const slowSid = cancelledYield.payload.sessionId;

    // Progress emitted after Call #1 yielded MUST NOT leak to tok-1
    const tok1CountBefore = notifications.filter(n => n.params?.progressToken === 'tok-1').length;
    assert.equal(tok1CountBefore, 1);
    emitSlowProgress({ phase: 'tool', step: 2, maxSteps: 4, detail: 'Between polls' });
    assert.equal(notifications.filter(n => n.params?.progressToken === 'tok-1').length, 1);

    // Duplicate call with same running sessionId + prompt MUST NOT spawn a second worker
    const callCountBeforeDup = seenRunCalls.length;
    const dupRes = await callTool('external_worker_run', {
      sessionId: slowSid,
      prompt: 'DUPLICATE_PROMPT',
      waitMs: 60
    });
    assert.equal(seenRunCalls.length, callCountBeforeDup);
    assert.equal(dupRes.payload.stillRunning, true);
    assert.equal(dupRes.payload.sessionId, slowSid);

    // Pruning keeps active slow job while capping finished entries to maxFinishedJobs (3)
    await callTool('external_worker_run', { prompt: 'QUICK_3', waitMs: 500 });
    await callTool('external_worker_run', { prompt: 'QUICK_4', waitMs: 500 });
    await callTool('external_worker_run', { prompt: 'QUICK_5', waitMs: 500 });
    const finishedInMap = [...mcp.backgroundJobs.values()].filter(j => j.done).length;
    assert.equal(finishedInMap, 3);
    assert.equal(mcp.backgroundJobs.has(slowSid), true, 'Active job must never be pruned');

    // Re-attach with waitOnly: true and progressToken 'tok-2' -> receives new progress + completion
    const wait2Promise = callTool('external_worker_run', {
      sessionId: slowSid,
      waitOnly: true,
      waitMs: 5000
    }, { progressToken: 'tok-2' });
    await new Promise(r => setTimeout(r, 20));
    emitSlowProgress({ phase: 'tool', step: 3, maxSteps: 4, detail: 'Step 3' });
    releaseSlowJob();

    const wait2Res = await wait2Promise;
    assert.equal(wait2Res.isError, false);
    assert.equal(wait2Res.payload.ok, true);
    assert.equal(wait2Res.payload.status, 'completed');
    assert.equal(wait2Res.payload.text, 'Slow mock completed');
    assert.equal(notifications.filter(n => n.params?.progressToken === 'tok-2').length, 1);
    assert.equal(notifications.filter(n => n.params?.progressToken === 'tok-1').length, 1);

    // 2. Real service cross-process disk polling + disk completed/aborted fallback + explicit UI abort
    let releaseCrossProc;
    const otherProcessService = createExternalAgentService({
      dataDir,
      providerStore,
      listCodexModelsFn: async () => ({ available: false, models: [] }),
      completeAgentTurnFn: async ({ messages, signal }) => {
        const promptText = String(messages?.[0]?.content || '');
        if (promptText === 'CROSS_PROC_DONE') {
          return { ok: true, text: 'Cross-process disk result.', thinking: '', toolCalls: [], usage: { inputTokens: 2000, outputTokens: 80 } };
        }
        return await new Promise((resolveTurn, rejectTurn) => {
          const keepAlive = setTimeout(() => resolveTurn({ ok: true, text: 'Fallback', thinking: '', toolCalls: [] }), 15_000);
          const onAbort = () => {
            clearTimeout(keepAlive);
            const err = new Error('Aborted by user');
            err.name = 'AbortError';
            err.code = 'ABORT_ERR';
            rejectTurn(err);
          };
          if (signal.aborted) { onAbort(); return; }
          signal.addEventListener('abort', onAbort, { once: true });
          releaseCrossProc = () => {
            clearTimeout(keepAlive);
            resolveTurn({ ok: true, text: 'Cross-process finished after poll.', thinking: '', toolCalls: [], usage: { inputTokens: 3000, outputTokens: 90 } });
          };
        });
      }
    });

    // Separate MCP server instance with empty backgroundJobs (simulates another process / restarted server)
    const mcpReaderService = createExternalAgentService({
      dataDir,
      providerStore,
      listCodexModelsFn: async () => ({ available: false, models: [] }),
      completeAgentTurnFn: async ({ signal }) => new Promise((resolveTurn, rejectTurn) => {
        const keepAlive = setTimeout(() => resolveTurn({ ok: true, text: 'Fallback', thinking: '', toolCalls: [] }), 15_000);
        const onAbort = () => {
          clearTimeout(keepAlive);
          const err = new Error('Aborted by user');
          err.name = 'AbortError';
          err.code = 'ABORT_ERR';
          rejectTurn(err);
        };
        if (signal.aborted) { onAbort(); return; }
        signal.addEventListener('abort', onAbort, { once: true });
      })
    });
    const mcpDisk = createExternalAgentMcpServer({ service: mcpReaderService, writeMessage: () => {} });
    const callDiskTool = async (name, args) => {
      const res = await mcpDisk.handleToolCall({ name, arguments: args });
      return { isError: res.isError, payload: JSON.parse(res.content[0].text) };
    };

    // Unknown sessionId on waitOnly: true -> session-not-found
    const unknownRes = await callDiskTool('external_worker_run', { sessionId: 'ext_does_not_exist', waitOnly: true });
    assert.equal(unknownRes.isError, true);
    assert.equal(unknownRes.payload.code, 'session-not-found');

    // Completed session on disk (never in mcpDisk.backgroundJobs) -> normalized completed result
    const diskCompletedRun = await otherProcessService.runWorker({ prompt: 'CROSS_PROC_DONE', cwd: ws });
    assert.equal(diskCompletedRun.ok, true);
    const diskReadRes = await callDiskTool('external_worker_run', { sessionId: diskCompletedRun.sessionId, waitOnly: true });
    assert.equal(diskReadRes.isError, false);
    assert.equal(diskReadRes.payload.ok, true);
    assert.equal(diskReadRes.payload.status, 'completed');
    assert.equal(diskReadRes.payload.text, 'Cross-process disk result.');
    assert.equal(diskReadRes.payload.finalText, 'Cross-process disk result.');
    assert.equal(diskReadRes.payload.usage.inputTokens, 2000);

    // Active session in otherProcessService -> mcpDisk polls cleanly and observes completion
    const otherActivePromise = otherProcessService.runWorker({ prompt: 'CROSS_PROC_SLOW', cwd: ws });
    await new Promise(r => setTimeout(r, 40));
    const otherSid = mcpReaderService.getWorkerStatus().active[0].sessionId;

    const shortPollRes = await callDiskTool('external_worker_run', { sessionId: otherSid, waitOnly: true, waitMs: 60 });
    assert.equal(shortPollRes.isError, false);
    assert.equal(shortPollRes.payload.stillRunning, true);
    assert.equal(shortPollRes.payload.status, 'running');

    const longPollPromise = callDiskTool('external_worker_run', { sessionId: otherSid, waitOnly: true, waitMs: 3000 });
    await new Promise(r => setTimeout(r, 40));
    releaseCrossProc();
    await otherActivePromise;
    const longPollRes = await longPollPromise;
    assert.equal(longPollRes.isError, false);
    assert.equal(longPollRes.payload.ok, true);
    assert.equal(longPollRes.payload.status, 'completed');
    assert.equal(longPollRes.payload.text, 'Cross-process finished after poll.');

    // Explicit Powertools UI abortWorker still terminates an in-process background worker cleanly
    const abortStart = await callDiskTool('external_worker_run', { prompt: 'ABORT_ME', cwd: ws, waitMs: 60 });
    assert.equal(abortStart.payload.stillRunning, true);
    const abortSid = abortStart.payload.sessionId;
    const stopRes = mcpReaderService.abortWorker({ sessionId: abortSid });
    assert.equal(stopRes.ok, true);
    const afterAbort = await callDiskTool('external_worker_run', { sessionId: abortSid, waitOnly: true, waitMs: 3000 });
    assert.equal(afterAbort.isError, true);
    assert.equal(afterAbort.payload.ok, false);
    assert.equal(afterAbort.payload.status, 'aborted');
    assert.equal(afterAbort.payload.code, 'ABORT_ERR');

    // Fresh MCP instance (empty backgroundJobs) reading aborted session from disk returns normalized aborted result
    const mcpFresh = createExternalAgentMcpServer({ service: mcpReaderService, writeMessage: () => {} });
    const diskAbortRes = await mcpFresh.handleToolCall({
      name: 'external_worker_run',
      arguments: { sessionId: abortSid, waitOnly: true }
    });
    assert.equal(diskAbortRes.isError, true);
    const diskAbortPayload = JSON.parse(diskAbortRes.content[0].text);
    assert.equal(diskAbortPayload.ok, false);
    assert.equal(diskAbortPayload.status, 'aborted');
    assert.equal(diskAbortPayload.code, 'ABORT_ERR');
    assert.ok(typeof diskAbortPayload.error === 'string' && diskAbortPayload.error.length > 0);
    await mcpFresh.shutdown();

    await mcpDisk.shutdown();
    await mcp.shutdown();
  } finally {
    tmp.clean();
  }
});

test('cleanup invariants: deleted files gone, zero-hook hooks.json, clean mcp_config key, zero middle dots, zero shell-true, zero local paths', () => {
  for (const deleted of [
    'lib/chatgpt-siwc.mjs',
    'tests/chatgpt-siwc.test.mjs',
    'lib/external-cli.mjs',
    'scripts/collab-hook.mjs'
  ]) {
    assert.equal(existsSync(resolve(deleted)), false, `Expected ${deleted} to be deleted`);
  }

  assert.equal(parseExternalTarget('prov_1::gpt-5.4').kind, 'api');
  assert.equal(parseExternalTarget('cli::codex').kind, 'invalid');
  assert.equal(resolveEffectivePermission('workspace-exec', 'read-only'), 'read-only');
  assert.equal(resolveEffectivePermission('read-only', 'workspace-exec'), 'read-only');

  const hooksCfg = JSON.parse(readFileSync(resolve('hooks.json'), 'utf8'));
  assert.equal(Object.hasOwn(hooksCfg, 'agy-powertools-external-collab'), false);
  assert.equal(hooksCfg['agy-powertools-telemetry']?.enabled, false);

  const mcpCfg = JSON.parse(readFileSync(resolve('mcp_config.json'), 'utf8'));
  assert.ok(mcpCfg.mcpServers.external, 'mcp_config.json server key must be "external"');

  const files = [
    'lib/ai-provider.mjs',
    'lib/ai-providers-store.mjs',
    'lib/codex-bridge.mjs',
    'lib/translator.mjs',
    'lib/intent-predictor.mjs',
    'lib/settings.mjs',
    'lib/external-agent.mjs',
    'scripts/external-agent-mcp.mjs',
    'mcp_config.json',
    'hooks.json',
    'skills/external-subagent/SKILL.md',
    'lib/package.mjs',
    'tests/codex-bridge.test.mjs',
    'tests/external-agent.test.mjs'
  ];
  const forbiddenMiddleDotRe = /[\u00b7\u2022\u2027\u30fb]/;
  const forbiddenLocalPathRe = new RegExp(['1', 'Sync|Users[/\\\\]Y', 'OU'].join(''), 'i');
  for (const rel of files) {
    const content = readFileSync(resolve(rel), 'utf8');
    assert.equal(forbiddenMiddleDotRe.test(content), false, `Forbidden middle dot found in ${rel}`);
    assert.equal(forbiddenLocalPathRe.test(content), false, `Forbidden local path found in ${rel}`);
    if (rel === 'lib/external-agent.mjs' || rel === 'lib/codex-bridge.mjs') {
      assert.equal(new RegExp('shell\\s*:\\s*tr' + 'ue').test(content), false, `shell-true found in ${rel}`);
    }
  }
});
