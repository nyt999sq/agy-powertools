import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createExternalAgentService } from '../lib/external-agent.mjs';
import { estimateContextTokens, isContextOverflow } from '../lib/external-compaction.mjs';

const id = 'ext_compactiontest1234';
const target = 'fixture::gpt-6-test';
const user = content => ({ role: 'user', content });
const call = (id, path, name = 'read_file') => ({ id, name, arguments: { path } });
const group = (calls, content) => [
  { role: 'assistant', content: '', toolCalls: calls },
  ...calls.map(tc => ({ role: 'tool', name: tc.name, toolCallId: tc.id, content: JSON.stringify({ ok: true, content }) }))
];

function fixture(t, { protocol = 'openai', fetcher, summarizeFn, messages, modelMeta, permission = 'read-only' }) {
  const root = mkdtempSync(join(tmpdir(), 'agy-compaction-'));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const dataDir = join(root, 'data');
  const cwd = join(root, 'workspace');
  mkdirSync(cwd);
  mkdirSync(join(dataDir, 'external-workers', 'sessions'), { recursive: true });
  writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ externalSubagents: true, externalPermission: permission }));
  const file = join(dataDir, 'external-workers', 'sessions', `${id}.json`);
  const seed = { version: 2, backend: 'api', target, sessionId: id, cwd, status: 'completed', permission, messages, turns: [] };
  writeFileSync(file, JSON.stringify(seed));
  const service = createExternalAgentService({ dataDir, providerStore: {
    resolveModel: () => ({ ok: true, model: 'gpt-6-test', protocol, baseUrl: 'https://fixture.example', apiKey: 'fixture', modelMeta })
  }, fetcher, summarizeFn });
  return { cwd, service, read: () => JSON.parse(readFileSync(file)), save: session => writeFileSync(file, JSON.stringify(session)),
    run: options => service.runWorker({ sessionId: id, prompt: 'Current instruction', enableProviderWebSearch: false, ...options }) };
}

function answer(protocol) {
  const text = 'All done';
  switch (protocol) {
    case 'openai': return { choices: [{ message: { content: text } }], usage: { prompt_tokens: 1200, completion_tokens: 20 } };
    case 'openai-responses': return { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text }] }], usage: { input_tokens: 1200, output_tokens: 20 } };
    case 'anthropic': return { content: [{ type: 'text', text }], usage: { input_tokens: 1200, output_tokens: 20 } };
    case 'gemini': return { candidates: [{ content: { parts: [{ text }] } }], usageMetadata: { promptTokenCount: 1200, candidatesTokenCount: 20 } };
  }
}

function assertWire(protocol, body) {
  const handoff = /Historical handoff/;
  assert.match(JSON.stringify(body), handoff);
  assert.match(JSON.stringify(body), /First task/);
  assert.match(JSON.stringify(body), /Current instruction/);
  assert.doesNotMatch(JSON.stringify(body), /old-large/);
  if (protocol === 'openai') {
    const i = body.messages.findIndex(m => m.tool_calls?.length === 2);
    assert.deepEqual(body.messages[i].tool_calls.map(c => c.id), ['recent-a', 'recent-b']);
    assert.deepEqual(body.messages.slice(i + 1, i + 3).map(m => [m.role, m.tool_call_id]), [['tool', 'recent-a'], ['tool', 'recent-b']]);
    assert.doesNotMatch(body.messages[0].content, handoff);
  } else if (protocol === 'openai-responses') {
    const i = body.input.findIndex(m => m.call_id === 'recent-a');
    assert.deepEqual(body.input.slice(i, i + 4).map(m => [m.type, m.call_id]), [
      ['function_call', 'recent-a'], ['function_call', 'recent-b'], ['function_call_output', 'recent-a'], ['function_call_output', 'recent-b']
    ]);
    assert.doesNotMatch(body.instructions, handoff);
  } else if (protocol === 'anthropic') {
    const i = body.messages.findIndex(m => m.content.filter(b => b.type === 'tool_use').length === 2);
    assert.deepEqual(body.messages[i].content.filter(b => b.type === 'tool_use').map(b => b.id), ['recent-a', 'recent-b']);
    assert.deepEqual(body.messages[i + 1].content.slice(0, 2).map(b => [b.type, b.tool_use_id]), [['tool_result', 'recent-a'], ['tool_result', 'recent-b']]);
    assert.doesNotMatch(JSON.stringify(body.system), handoff);
  } else {
    const i = body.contents.findIndex(m => m.parts.filter(p => p.functionCall).length === 2);
    const calls = body.contents[i].parts.filter(p => p.functionCall);
    assert.equal(calls[0].functionCall.id, 'recent-a');
    assert.equal(calls[0].thoughtSignature, 'opaque-a');
    assert.equal(calls[1].thoughtSignature, 'opaque-b');
    assert.equal('id' in calls[1].functionCall, false);
    const results = body.contents[i + 1].parts.filter(p => p.functionResponse).map(p => p.functionResponse);
    assert.deepEqual(results.map(r => r.id), ['recent-a', undefined]);
    assert.doesNotMatch(JSON.stringify(body.systemInstruction), handoff);
  }
}

for (const [protocol, budget] of [['openai', 1_000_000], ['openai-responses', 512_000], ['anthropic', 128_000], ['gemini', 128_000]]) {
  test(`${protocol}: ${budget} window compacts UTF-8 overflow, with legal tool history and separate usage`, async t => {
    const messages = [user('First task'), ...group([call('old-large', 'old.txt')], '证'.repeat(Math.floor(budget * 0.58))),
      ...group([{ ...call('recent-a', 'a'), thoughtSignature: 'opaque-a' }, { ...call('recent-b', 'b'), thoughtSignature: 'opaque-b', syntheticId: true }], 'Recent evidence'),
      { role: 'assistant', content: 'Most recent conclusion' }];
    const phases = [];
    let summaries = 0;
    let main = 0;
    let f;
    f = fixture(t, { protocol, messages,
      summarizeFn: async req => {
        summaries++;
        assert.equal(req.enableProviderWebSearch, false);
        assert.deepEqual(req.tools, []);
        assert.equal(req.signal.aborted, false);
        assert.ok(estimateContextTokens(req.prompt) < budget * 0.1);
        return { text: 'Goal: Complete the task. Evidence: File reviewed. Next: verify.', usage: { inputTokens: 77, outputTokens: 12 } };
      },
      fetcher: async (_url, init) => {
        main++;
        assertWire(protocol, JSON.parse(init.body));
        const live = f.service.getWorkerStatus({ sessionId: id }).worker.contextWindow;
        assert.equal(live.usageSource, 'estimated-after-compaction');
        assert.equal(live.cacheHitPercent, null);
        assert.ok(live.usedPercent < 65);
        return Response.json(answer(protocol));
      }
    });
    const result = await f.run({ contextWindow: budget, maxSteps: 1, onProgress: p => phases.push(p.phase) });
    assert.equal(result.ok, true, result.error);
    assert.equal(main, 1);
    assert.ok(summaries > 2);
    assert.ok(phases.includes('compacting'));
    assert.equal(result.contextWindow.usageSource, 'measured');
    assert.equal(result.contextWindow.usedTokens, 1200);
    assert.equal(result.usage.inputTokens, 1200);
    assert.equal(result.compactionUsage.inputTokens, 77 * summaries);
    const saved = f.read();
    assert.deepEqual(saved.messages.slice(0, messages.length), messages);
    assert.equal(saved.compactions[0].reason, 'high-watermark');
    assert.ok(saved.compactions[0].beforeTokens >= budget * 0.85);
    assert.match(saved.workingContext.sourceHash, /^[a-f0-9]{64}$/);
  });
}

test('default summaries use the same provider without tools and do not count toward main usage', async t => {
  const messages = [user('First task'), ...group([call('old-result', 'a')], 'x'.repeat(28_000)),
    { role: 'assistant', content: 'Recent 1' }, { role: 'assistant', content: 'Recent 2' }];
  let summaries = 0;
  let requests = 0;
  const f = fixture(t, { messages, fetcher: async (_url, init) => {
    const body = JSON.parse(init.body);
    assert.equal(body.model, 'gpt-6-test');
    if ('max_tokens' in body) return Response.json({ error: { message: 'Unsupported parameter: max_tokens' } }, { status: 400 });
    if (!body.stream) {
      summaries++;
      assert.equal(body.messages.length, 2);
      assert.equal(body.tools, undefined);
      assert.equal(body.web_search_options, undefined);
      assert.ok(body.max_completion_tokens > 0 && body.max_completion_tokens <= 1024);
      return Response.json({ choices: [{ message: { content: 'Concise handoff.' } }], usage: { prompt_tokens: 40, completion_tokens: 5 } });
    }
    requests++;
    assert.match(init.body, /Concise handoff/);
    return Response.json({ ...answer('openai'), context_window: 200_000 });
  } });
  const result = await f.run({ contextWindow: 10_000 });
  assert.equal(result.ok, true, result.error);
  assert.equal(requests, 1);
  assert.ok(summaries > 1);
  assert.equal(result.usage.inputTokens, 1200);
  assert.equal(result.compactionUsage.inputTokens, summaries * 40);
  assert.equal(result.observedWindow.maxTokens, 200_000);
  assert.equal(result.contextWindow.maxSource, 'override');
});

test('Chat main request omits both output caps unless explicitly supplied', async t => {
  let calls = 0;
  const f = fixture(t, { messages: [user('First task')], fetcher: async (_url, init) => {
    const body = JSON.parse(init.body);
    calls++;
    if (calls === 1 && 'max_tokens' in body) return Response.json({ error: { message: 'Unsupported parameter: max_tokens' } }, { status: 400 });
    assert.equal(body.max_tokens, calls === 1 ? undefined : 500);
    assert.equal(body.max_completion_tokens, undefined);
    return Response.json(answer('openai'));
  } });
  assert.equal((await f.run()).ok, true);
  assert.equal((await f.run({ maxTokens: 500 })).ok, true);
});

for (const runtime of [false, true]) {
  test(`128K input ceiling compacts despite a 1M ${runtime ? 'runtime' : 'catalog'} window`, async t => {
    const messages = [user('First task')];
    let summaries = 0;
    const f = fixture(t, { messages, modelMeta: { ...(runtime ? {} : { contextWindow: 1_000_000 }), inputTokenLimit: 128_000 },
      summarizeFn: async () => { summaries++; return 'Old notes summarized.'; },
      fetcher: async (_url, init) => {
        assert.ok(estimateContextTokens(init.body) < 128_000);
        return Response.json({ ...answer('openai'), ...(runtime ? { context_window: 1_000_000 } : {}) });
      }
    });
    if (runtime) assert.equal((await f.run()).ok, true);
    const saved = f.read();
    saved.messages.push(...group([call('oversized', 'old')], 'x'.repeat(400_000)),
      { role: 'assistant', content: 'Recent 1' }, { role: 'assistant', content: 'Recent 2' });
    f.save(saved);
    const result = await f.run();
    assert.equal(result.ok, true, result.error);
    assert.ok(summaries > 0);
    assert.equal(result.contextWindow.maxTokens, 1_000_000);
    assert.equal(result.contextWindow.maxSource, runtime ? 'runtime' : 'catalog');
  });
}

for (const protocol of ['openai', 'anthropic']) {
  test(`${protocol}: orphaned tool results stay on disk but not on the wire`, async t => {
    const messages = [user('First task'), { role: 'tool', toolCallId: 'orphan', name: 'read_file', content: 'orphan-result' }, user('Prior task')];
    const f = fixture(t, { protocol, messages, fetcher: async (_url, init) => {
      assert.doesNotMatch(init.body, /orphan/);
      assert.match(init.body, /First task/);
      return Response.json(answer(protocol));
    } });
    assert.equal((await f.run()).ok, true);
    assert.deepEqual(f.read().messages.slice(0, messages.length), messages);
  });
}

test('resume keeps legacy assistant.tool_calls paired without rewriting history', async t => {
  const legacy = { id: 'a', type: 'function', function: { name: 'read_file', arguments: '{"path":"a.txt"}' } };
  const messages = [user('First task'), { role: 'assistant', content: '', tool_calls: [legacy] },
    { role: 'tool', tool_call_id: 'a', content: 'Saved result' }, user('Prior task')];
  const f = fixture(t, { messages, fetcher: async (_url, init) => {
    const wire = JSON.parse(init.body).messages;
    const i = wire.findIndex(m => m.role === 'assistant');
    assert.deepEqual(wire[i].tool_calls, [legacy]);
    assert.deepEqual(wire[i + 1], { role: 'tool', tool_call_id: 'a', content: 'Saved result' });
    assert.equal(wire[i + 2].role, 'user');
    return Response.json(answer('openai'));
  } });
  const result = await f.run();
  assert.equal(result.ok, true, result.error);
  assert.deepEqual(f.read().messages.slice(0, messages.length), messages);
});

test('Anthropic sends the same catalog-limited cap reserved by compaction', async t => {
  const messages = [user('First task'), ...group([call('old', 'old')], 'x'.repeat(30_000)),
    { role: 'assistant', content: 'Recent 1' }, { role: 'assistant', content: 'Recent 2' }];
  let summaries = 0;
  const f = fixture(t, { protocol: 'anthropic', messages, modelMeta: { outputTokenLimit: 1024 },
    summarizeFn: async () => { summaries++; return 'Old evidence summarized.'; },
    fetcher: async (_url, init) => {
      const wire = JSON.parse(init.body);
      assert.equal(wire.max_tokens, 1024);
      assert.match(init.body, /Historical handoff/);
      return Response.json(answer('anthropic'));
    }
  });
  const result = await f.run({ contextWindow: 12_000 });
  assert.equal(result.ok, true, result.error);
  assert.ok(summaries > 0);
  assert.equal(f.read().compactions[0].reason, 'high-watermark');
});

test('output parameter 400 with search enabled is not retried or compacted', async t => {
  let requests = 0;
  let summaries = 0;
  const message = 'Output cap exceeds the maximum context length';
  const f = fixture(t, { protocol: 'openai-responses', messages: [user('First task')],
    summarizeFn: async () => { summaries++; return 'Unexpected'; },
    fetcher: async (_url, init) => {
      requests++;
      if (requests === 1) assert.ok(JSON.parse(init.body).tools.some(tool => tool.type === 'web_search_preview'));
      return Response.json({ error: { message, param: 'max_output_tokens' } }, { status: 400 });
    }
  });
  const result = await f.run({ enableProviderWebSearch: true });
  assert.equal(result.code, 'http-error');
  assert.equal(result.error, `HTTP 400: ${message}`);
  assert.equal(requests, 1);
  assert.equal(summaries, 0);
});

test('output parameter 400 passes through without calling the summarizer', async t => {
  const messages = [user('First task'), ...group([call('old', 'old')], 'x'.repeat(8000)),
    { role: 'assistant', content: 'Recent 1' }, { role: 'assistant', content: 'Recent 2' }];
  let summaries = 0;
  const message = 'max_tokens must not exceed the maximum context length';
  const errors = [{ message }, { message: 'The input exceeds the maximum context length', param: 'max_output_tokens', code: 'context_length_exceeded' }];
  let requests = 0;
  const f = fixture(t, { messages, summarizeFn: async () => { summaries++; return 'Unexpected'; },
    fetcher: async () => Response.json({ error: errors[requests++] }, { status: 400 }) });
  for (const error of errors) {
    const result = await f.run();
    assert.equal(result.code, 'http-error');
    assert.equal(result.error, `HTTP 400: ${error.message}`);
  }
  assert.equal(requests, errors.length);
  assert.equal(summaries, 0);
  assert.equal(isContextOverflow({ status: 400, message: 'Maximum context length' }), false);
  assert.equal(isContextOverflow({ status: 400, providerParam: 'max_completion_tokens', providerCode: 'context_length_exceeded' }), false);
  assert.equal(isContextOverflow({ status: 400, message: 'The input exceeds the maximum context length' }), true);
});

test('overflow retries one logical step, without replaying a completed write', async t => {
  const messages = [user('First task'), ...group([call('earlier', 'old')], 'x'.repeat(8000)), { role: 'assistant', content: 'Prior update' }];
  let main = 0;
  const requestBodies = [];
  const f = fixture(t, { messages, permission: 'workspace-write', summarizeFn: async () => 'Old records reviewed.',
    fetcher: async (_url, init) => {
      const body = JSON.parse(init.body);
      requestBodies.push(body);
      main++;
      if (main === 1) return Response.json({ choices: [{ message: { tool_calls: [{ id: 'write-1', type: 'function', function: { name: 'write_file', arguments: JSON.stringify({ path: 'once.txt', content: 'written\n' }) } }] } }] });
      if (main === 2 || main === 3) return Response.json({ error: { message: 'Maximum context length exceeded', code: 'context_length_exceeded' } }, { status: 400 });
      assert.fail('Unexpected extra main request');
    }
  });
  const result = await f.run({ contextWindow: '128k' });
  assert.equal(result.code, 'CONTEXT_UNCOMPACTABLE');
  assert.equal(main, 3);
  assert.equal(readFileSync(join(f.cwd, 'once.txt'), 'utf8'), 'written\n');
  const saved = f.read();
  assert.equal(saved.turns.at(-1).steps.flatMap(s => s.toolCalls).filter(c => c.name === 'write_file').length, 1);
  assert.equal(saved.compactions[0].reason, 'overflow');
  assert.equal(saved.compactions[0].step, 2);
  assert.doesNotMatch(JSON.stringify(requestBodies[2]), /earlier/);
  assert.match(JSON.stringify(requestBodies[2]), /write-1/);
});

test('OpenAI compaction retries an unsupported output field once on the wire', async t => {
  const messages = [user('First task'), ...group([call('old-1', 'old')], 'x'.repeat(26000)),
    { role: 'assistant', content: 'Recent 1' }, { role: 'assistant', content: 'Recent 2' }];
  const summaryRequests = [];
  const f = fixture(t, { messages, fetcher: async (_url, init) => {
    const request = JSON.parse(init.body);
    if (request.stream) return Response.json(answer('openai'));
    summaryRequests.push(request);
    if (request.max_completion_tokens) {
      return Response.json({ error: { message: 'Unsupported parameter: max_completion_tokens', param: 'max_completion_tokens' } }, { status: 400 });
    }
    assert.ok(request.max_tokens > 0);
    return Response.json(answer('openai'));
  } });
  const result = await f.run({ contextWindow: 10_000 });
  assert.equal(result.ok, true, result.error);
  assert.ok(summaryRequests.length >= 2);
  assert.equal(summaryRequests.length % 2, 0);
  for (let i = 0; i < summaryRequests.length; i += 2) {
    const { max_completion_tokens: cap, ...original } = summaryRequests[i];
    assert.ok(cap > 0);
    assert.deepEqual(summaryRequests[i + 1], { ...original, max_tokens: cap });
  }
});

test('compaction merge clips at complete UTF-8 code points', async t => {
  const messages = [user('First task'), ...group([call('old-1', 'old')], 'x'.repeat(26000)),
    { role: 'assistant', content: 'Recent 1' }, { role: 'assistant', content: 'Recent 2' }];
  const unicode = '\u8bc1\u{1f642}';
  const sourceNotes = [unicode.repeat(5000), 'x' + unicode.repeat(5000), 'xx' + unicode.repeat(5000)];
  let notes = 0;
  let merges = 0;
  const f = fixture(t, { messages,
    summarizeFn: async ({ prompt }) => {
      if (prompt.startsWith('Messages ')) return sourceNotes[notes++ % sourceNotes.length];
      merges++;
      for (const note of prompt.split('\n---\n')) {
        assert.ok(note.isWellFormed());
        assert.doesNotMatch(note, /\uFFFD/);
        assert.ok(note === 'Compact handoff' || sourceNotes.some(source => source.startsWith(note) && note.includes(unicode)));
      }
      return 'Compact handoff';
    },
    fetcher: async () => Response.json(answer('openai'))
  });
  const result = await f.run({ contextWindow: 10_000 });
  assert.equal(result.ok, true, result.error);
  assert.ok(merges > 0);
});

test('generic 400, quota/auth errors, max_tokens and cancellation are not overflow', async t => {
  for (const err of [{ status: 400, message: 'Invalid parameter' }, { status: 429, providerCode: 'context_length_exceeded' },
    { status: 401, message: 'prompt too long' }, { status: 403, message: 'maximum context length' },
    { code: 'stream-incomplete', message: 'max_tokens' }, { name: 'AbortError', code: 'context_length_exceeded' }]) {
    assert.equal(isContextOverflow(err), false);
  }
  let calls = 0;
  const f = fixture(t, { messages: [user('First task')], summarizeFn: () => assert.fail('Unexpected summary'), fetcher: async () => {
    calls++;
    return Response.json({ error: { message: 'Invalid parameter' } }, { status: 400 });
  } });
  assert.equal((await f.run({ contextWindow: '128k' })).code, 'http-error');
  assert.equal(calls, 1);
  assert.deepEqual(f.read().compactions, []);
});

for (const condition of ['uncompactable', 'failure', 'cancel', 'corrupt source hash']) {
  test(`${condition}: canonical messages remain intact`, async t => {
    const controller = new AbortController();
    const messages = condition === 'uncompactable' ? [user('x'.repeat(26000))] : [user('First task'),
      ...group([call('old-1', 'old')], 'x'.repeat(26000)), { role: 'assistant', content: 'Recent 1' }, { role: 'assistant', content: 'Recent 2' }];
    let summaries = 0;
    const f = fixture(t, { messages,
      summarizeFn: async () => {
        summaries++;
        if (condition === 'cancel') { controller.abort(); return new Promise(() => {}); }
        if (condition === 'failure') throw new Error('Summary service unavailable');
        return 'Fresh handoff.';
      },
      fetcher: async (_url, init) => {
        assert.equal(condition, 'corrupt source hash');
        assert.match(init.body, /Fresh handoff/);
        assert.doesNotMatch(init.body, /Invalid cached summary/);
        return Response.json(answer('openai'));
      }
    });
    if (condition === 'corrupt source hash') {
      const record = f.read();
      record.workingContext = { revision: 1, coveredRanges: [[1, 3]], pinnedIndices: [0, 3, 4], summary: 'Invalid cached summary', sourceHash: 'invalid' };
      f.save(record);
    }
    const result = await f.run({ contextWindow: 10_000, signal: controller.signal });
    assert.equal(result.code, { uncompactable: 'CONTEXT_UNCOMPACTABLE', failure: 'CONTEXT_COMPACTION_FAILED', cancel: 'ABORT_ERR' }[condition], result.error);
    const record = f.read();
    assert.deepEqual(record.messages.slice(0, messages.length), messages);
    if (condition === 'corrupt source hash') assert.equal(result.ok, true, result.error);
    else assert.deepEqual(record.compactions, []);
    assert.equal(summaries > 0, condition !== 'uncompactable');
  });
}
