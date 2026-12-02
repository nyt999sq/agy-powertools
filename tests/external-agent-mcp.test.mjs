import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createExternalAgentService } from '../lib/external-agent.mjs';
import { createExternalAgentMcpServer } from '../scripts/external-agent-mcp.mjs';

test('MCP stdio shutdown cancels an in-flight call and its worker without clobbering another process', { timeout: 10_000 }, async t => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-mcp-shutdown-'));
  const cwd = join(dataDir, 'workspace');
  mkdirSync(cwd);
  const children = [];
  const requests = [];
  const upstream = createServer((req, res) => {
    req.resume();
    requests.push(res);
    upstream.emit('worker-request');
  });
  t.after(async () => {
    for (const child of children) {
      child.stdin.destroy();
      if (child.exitCode === null && child.signalCode === null) {
        const closed = once(child, 'close');
        child.kill('SIGKILL');
        await closed;
      }
    }
    upstream.closeAllConnections();
    await new Promise(resolve => upstream.close(resolve));
    rmSync(dataDir, { recursive: true, force: true });
  });
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');

  writeFileSync(join(dataDir, 'ai-providers.json'), JSON.stringify({
    providers: [{
      id: 'prov_local',
      name: 'Local fixture',
      protocol: 'openai',
      baseUrl: 'http://127.0.0.1:' + upstream.address().port + '/v1',
      apiKey: 'fixture',
      models: ['gpt-test']
    }]
  }));
  writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({
    enabled: true,
    externalSubagents: true,
    externalWorkerTarget: 'prov_local::gpt-test'
  }));

  const startWorker = waitMs => {
    const entry = fileURLToPath(new URL('../scripts/external-agent-mcp.mjs', import.meta.url));
    const child = spawn(process.execPath, [entry], {
      env: { ...process.env, PLUGIN_DATA: dataDir },
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true
    });
    children.push(child);
    child.stdout.resume();
    child.stderr.resume();
    child.stdin.write(JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'external_worker_run', arguments: { prompt: 'Wait for provider', cwd, waitMs } }
    }) + '\n');
    return child;
  };
  const reader = createExternalAgentService({ dataDir });
  const waiting = startWorker(150_000);
  await once(upstream, 'worker-request');
  const background = startWorker(0);
  await once(upstream, 'worker-request');

  const active = reader.getWorkerStatus().active;
  assert.equal(active.length, 2);
  assert.deepEqual(new Set(active.map(worker => worker.pid)), new Set([waiting.pid, background.pid]));
  const waitingClosed = once(waiting, 'close');
  waiting.stdin.end();
  assert.deepEqual(await waitingClosed, [0, null]);
  const statusFiles = readdirSync(join(dataDir, 'external-workers', 'live-status'));
  assert.deepEqual(statusFiles.sort(), active.map(worker => worker.sessionId + '.json').sort());
  const afterClose = reader.getWorkerStatus();
  assert.deepEqual(afterClose.active.map(worker => worker.pid), [background.pid]);
  assert.deepEqual(afterClose.recent.map(worker => [worker.pid, worker.status]), [[waiting.pid, 'aborted']]);
  assert.equal(reader.getSessionDetail({ sessionId: afterClose.recent[0].sessionId }).session.status, 'aborted');

  const backgroundClosed = once(background, 'close');
  if (process.platform === 'win32') background.stdin.end();
  else background.kill('SIGTERM');
  assert.deepEqual(await backgroundClosed, [0, null]);
  const finished = reader.getWorkerStatus();
  assert.deepEqual(finished.active, []);
  assert.deepEqual(finished.recent.map(worker => worker.status), ['aborted', 'aborted']);
  assert.ok(requests.every(res => res.destroyed));
});

test('external_worker_run exposes and forwards Codex idleTimeoutMs for launches and follow-ups', async t => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-mcp-idle-'));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));
  writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ enabled: true, externalSubagents: true }));
  const calls = [];
  const service = createExternalAgentService({
    dataDir,
    listCodexModelsFn: async () => ({ available: true, path: 'fake-codex', defaultModel: 'gpt-test', models: [] }),
    runCodexExecFn: async options => {
      calls.push(options);
      return { ok: true, text: 'Done', threadId: 'thread_idle_mcp', durationMs: 1 };
    }
  });
  const mcp = createExternalAgentMcpServer({ service, dataDir });
  const tool = mcp.tools.find(tool => tool.name === 'external_worker_run');
  assert.equal(tool.inputSchema.properties.idleTimeoutMs.type, 'integer');
  assert.match(tool.description, /15-minute.*idleTimeoutMs/);
  const run = async args => {
    const result = await mcp.handleToolCall({
      name: 'external_worker_run',
      arguments: { target: 'codex::default', prompt: 'Do work', cwd: dataDir, ...args }
    });
    const payload = JSON.parse(result.content[0].text);
    assert.equal(payload.ok, true, payload.error);
    return payload.sessionId;
  };

  const sessionId = await run({ idleTimeoutMs: 60_000 });
  await run({ sessionId, idleTimeoutMs: 1 });
  await run({ sessionId, idleTimeoutMs: 2_000_000, timeoutMs: 90_000 });
  await run({ idleTimeoutMs: 10_000, timeoutMs: 1000 });
  await run({});
  assert.deepEqual(calls.map(options => options.idleTimeoutMs), [60_000, 30_000, 90_000, 1000, undefined]);
  assert.deepEqual(calls.map(options => options.sessionId), ['', 'thread_idle_mcp', 'thread_idle_mcp', '', '']);
});
