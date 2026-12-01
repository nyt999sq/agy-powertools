#!/usr/bin/env node
import { readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createExternalAgentService,
  readExternalSubagentSettings,
  resolveParentConversationId
} from '../lib/external-agent.mjs';

const PROGRESS_THROTTLE_MS = 1000;

export function resolvePowertoolsDataDir({ dataDir = '', env = process.env, home = homedir() } = {}) {
  const explicit = typeof dataDir === 'string' ? dataDir.trim() : '';
  if (explicit) return resolve(explicit);
  const fromEnv = String(env?.PLUGIN_DATA || env?.AGY_POWERTOOLS_DATA_DIR || '').trim();
  if (fromEnv) return resolve(fromEnv);
  return join(home, '.gemini', 'antigravity', 'plugin_data', 'agy-powertools');
}

function parsePositiveMs(raw, flagName) {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error(`${flagName} must be a positive number (milliseconds)`);
  }
  return Math.floor(num);
}

function parseOutputSchemaArg(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) throw new Error('--output-schema requires a JSON string or @file path');
  const source = trimmed.startsWith('@')
    ? readFileSync(resolve(trimmed.slice(1)), 'utf8')
    : trimmed;
  let parsed;
  try {
    parsed = JSON.parse(source);
  } catch (err) {
    throw new Error(`Invalid JSON for --output-schema: ${err?.message || err}`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('--output-schema must be a JSON object');
  }
  return parsed;
}

export function parseDispatchArgs(argv = []) {
  const args = Array.isArray(argv) ? argv.map(String) : [];
  if (args.length === 0) {
    return { command: 'help', flags: {}, positionals: [] };
  }

  let startIdx = 0;
  let command = 'run';
  const first = args[0];
  if (first === 'help' || first === '-h' || first === '--help') {
    return { command: 'help', flags: {}, positionals: [] };
  }
  if (first === 'run' || first === 'ask' || first === 'models' || first === 'status' || first === 'stop') {
    command = first;
    startIdx = 1;
  }

  const flags = {
    target: '',
    model: '',
    effort: '',
    cwd: '',
    role: '',
    permission: '',
    systemPrompt: '',
    prompt: '',
    promptFile: '',
    sessionId: '',
    forkFromSessionId: '',
    conversationId: '',
    isolation: 'none',
    keepWorktree: false,
    allowedFiles: [],
    strictModel: false,
    ephemeral: false,
    disableExtras: false,
    outputSchemaRaw: '',
    timeoutMs: undefined,
    idleTimeoutMs: undefined,
    dataDir: '',
    ignoreDisabled: false,
    allowUnconfiguredModel: false,
    forceCodexCatalog: false,
    includeAll: false,
    json: false,
    quiet: false,
    help: false
  };
  const positionals = [];

  const takeValue = (idx, flagName) => {
    if (idx + 1 >= args.length) {
      throw new Error(`Missing value for ${flagName}`);
    }
    return args[idx + 1];
  };

  for (let i = startIdx; i < args.length; i++) {
    const token = args[i];
    if (token === '--') {
      positionals.push(...args.slice(i + 1));
      break;
    }
    if (token === '-h' || token === '--help') {
      flags.help = true;
      continue;
    }
    if (token === '--json') { flags.json = true; continue; }
    if (token === '--quiet' || token === '-q') { flags.quiet = true; continue; }
    if (token === '--strict-model') { flags.strictModel = true; continue; }
    if (token === '--ephemeral') { flags.ephemeral = true; continue; }
    if (token === '--disable-extras') { flags.disableExtras = true; continue; }
    if (token === '--keep-worktree') { flags.keepWorktree = true; continue; }
    if (token === '--ignore-disabled') { flags.ignoreDisabled = true; continue; }
    if (token === '--allow-unconfigured-model') { flags.allowUnconfiguredModel = true; continue; }
    if (token === '--force' || token === '--refresh') { flags.forceCodexCatalog = true; continue; }
    if (token === '--all') { flags.includeAll = true; continue; }

    let key = token;
    let inlineValue = null;
    if (token.startsWith('--') && token.includes('=')) {
      const eq = token.indexOf('=');
      key = token.slice(0, eq);
      inlineValue = token.slice(eq + 1);
    }

    const readVal = () => (inlineValue !== null ? inlineValue : takeValue(i++, key));

    switch (key) {
      case '--target': flags.target = readVal(); break;
      case '--model':
      case '-m': flags.model = readVal(); break;
      case '--effort':
      case '--reasoning-effort': flags.effort = readVal(); break;
      case '--cwd':
      case '-C': flags.cwd = readVal(); break;
      case '--role': flags.role = readVal(); break;
      case '--permission':
      case '--sandbox': flags.permission = readVal(); break;
      case '--system':
      case '--system-prompt': flags.systemPrompt = readVal(); break;
      case '--prompt':
      case '-p': flags.prompt = readVal(); break;
      case '--prompt-file': flags.promptFile = readVal(); break;
      case '--session':
      case '--session-id': flags.sessionId = readVal(); break;
      case '--fork':
      case '--fork-from': flags.forkFromSessionId = readVal(); break;
      case '--conversation-id': flags.conversationId = readVal(); break;
      case '--isolation': {
        const val = readVal().trim();
        if (val !== 'none' && val !== 'worktree') {
          throw new Error(`Invalid --isolation value: ${val} (expected "none" or "worktree")`);
        }
        flags.isolation = val;
        break;
      }
      case '--allowed-files': {
        const raw = readVal();
        for (const item of raw.split(',')) {
          const clean = item.trim();
          if (clean) flags.allowedFiles.push(clean);
        }
        break;
      }
      case '--output-schema': flags.outputSchemaRaw = readVal(); break;
      case '--timeout':
      case '--timeout-ms': flags.timeoutMs = parsePositiveMs(readVal(), key); break;
      case '--idle-timeout':
      case '--idle-timeout-ms': flags.idleTimeoutMs = parsePositiveMs(readVal(), key); break;
      case '--data-dir': flags.dataDir = readVal(); break;
      default:
        if (token.startsWith('-')) {
          throw new Error(`Unknown option: ${token}`);
        }
        positionals.push(token);
        break;
    }
  }

  if (flags.help) {
    return { command: 'help', flags, positionals };
  }
  return { command, flags, positionals };
}

export function formatUsageText() {
  return [
    'Usage: node scripts/codex-dispatch.mjs <command> [options] [prompt]',
    '',
    'Commands:',
    '  run     Run a tracked subagent visible in Antigravity Powertools UI panels',
    '  ask     Run a single-turn query against Codex or configured Direct-API target',
    '  models  List locally configured OpenAI Codex models and reasoning efforts',
    '  status  Inspect active and recent workers (including live phase and stall state)',
    '  stop    Abort a running worker by session ID',
    '',
    'Common options:',
    '  --model <slug>            Codex model slug (maps to codex::<slug>)',
    '  --target <ref>            Explicit target (<providerId>::<model> or codex::<slug>)',
    '  --effort <level>          Codex reasoning effort (low, medium, high, xhigh, max)',
    '  --cwd <dir>               Working directory (defaults to current directory)',
    '  --role <label>            Display role label in Powertools UI panels',
    '  --permission <mode>       read-only | workspace-write | workspace-exec',
    '  --isolation <mode>        none (default, zero worktree overhead) | worktree (detached)',
    '  --keep-worktree           Keep detached worktree even when no files changed',
    '  --allowed-files <a,b>     Report out-of-scope edits in changeAudit',
    '  --session <id>            Continue an existing worker session',
    '  --fork <id>               Fork a new session from an existing session',
    '  --ephemeral               Run without persisting Codex thread state',
    '  --disable-extras          Disable extra Codex features while preserving hooks',
    '  --strict-model            Fail if Codex reroutes or changes model/effort',
    '  --output-schema <json|@f> Enforce structured JSON output schema',
    '  --conversation-id <id>    Bind worker to a specific Antigravity conversation',
    '  --timeout <ms>            Overall timeout in milliseconds',
    '  --idle-timeout <ms>       Inactivity watchdog timeout in milliseconds',
    '  --data-dir <dir>          Override Powertools plugin_data directory',
    '  --ignore-disabled         Run even when External Subagents toggle is off in Settings',
    '  --json                    Print structured JSON output to stdout',
    '  --quiet                   Suppress progress lines on stderr'
  ].join('\n') + '\n';
}

async function readStdinText(stdinStream) {
  if (!stdinStream || stdinStream.isTTY) return '';
  const chunks = [];
  for await (const chunk of stdinStream) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function resolvePromptInput(flags, positionals, stdinStream) {
  if (flags.prompt) return flags.prompt;
  if (flags.promptFile) return readFileSync(resolve(flags.promptFile), 'utf8');
  if (positionals.length > 0) return positionals.join(' ');
  const fromStdin = await readStdinText(stdinStream);
  return fromStdin.trim();
}

function resolveRequestedTarget(flags, configuredTarget = '') {
  const explicitTarget = String(flags.target || '').trim();
  const explicitModel = String(flags.model || '').trim();
  if (explicitTarget && explicitModel) {
    throw new Error('--target and --model cannot be used together');
  }
  if (explicitTarget) return explicitTarget;
  if (explicitModel) {
    return explicitModel === 'default' ? 'codex::default' : `codex::${explicitModel}`;
  }
  const configured = String(configuredTarget || '').trim();
  return configured || 'codex::default';
}

function formatModelsSummary(listing) {
  const lines = [];
  const codex = listing?.codex || {};
  const statusLabel = codex.available
    ? 'available'
    : (codex.statusCode ? `unavailable (${codex.statusCode})` : 'unavailable');
  lines.push(`Codex status: ${statusLabel}${codex.version ? ` (${codex.version})` : ''}`);
  if (codex.catalogSource) lines.push(`Catalog source: ${codex.catalogSource}`);
  if (listing?.settings?.externalWorkerTarget) {
    lines.push(`Configured default target: ${listing.settings.externalWorkerTarget}`);
  }
  const defaultEffort = listing?.settings?.externalWorkerEffort || listing?.settings?.externalCodexEffort || '';
  if (defaultEffort) {
    lines.push(`Configured default effort: ${defaultEffort}`);
  }
  const models = Array.isArray(codex.models) ? codex.models : [];
  if (models.length === 0) {
    lines.push('Configured Codex models: none discovered');
  } else {
    lines.push(`Configured Codex models (${models.length}):`);
    for (const m of models) {
      const efforts = Array.isArray(m.supportedReasoningEfforts)
        ? m.supportedReasoningEfforts
          .map(e => (typeof e === 'string' ? e : e?.reasoningEffort || ''))
          .filter(Boolean)
        : [];
      const defaultTag = m.isDefault || m.model === codex.defaultModel ? ' [default]' : '';
      const effortText = efforts.length > 0 ? ` (efforts: ${efforts.join(', ')})` : '';
      lines.push(`  - ${m.model}${defaultTag}${effortText}`);
    }
  }
  return lines.join('\n') + '\n';
}

function formatStatusSummary(statusResult) {
  const lines = [];
  if (statusResult?.worker) {
    const w = statusResult.worker;
    const action = w.activeAction ? ` | action: ${w.activeAction}` : '';
    const stall = w.stalled ? ` | STALLED (${Math.round((w.silentMs || 0) / 1000)}s silent)` : '';
    lines.push(`${w.sessionId} [${w.status}] ${w.target || w.model || ''} | phase: ${w.phase || '-'}${action}${stall}`);
    if (w.worktreePath) lines.push(`  worktree: ${w.worktreePath}`);
    if (w.changeAudit) {
      const count = Array.isArray(w.changeAudit.changedFiles) ? w.changeAudit.changedFiles.length : 0;
      lines.push(`  audit: ${w.changeAudit.passed ? 'passed' : 'warnings'} (${count} changed file(s))`);
    }
    return lines.join('\n') + '\n';
  }
  const active = Array.isArray(statusResult?.active) ? statusResult.active : [];
  const recent = Array.isArray(statusResult?.recent) ? statusResult.recent : [];
  lines.push(`Active workers: ${active.length}`);
  for (const w of active) {
    const action = w.activeAction ? ` | ${w.activeAction}` : '';
    const stall = w.stalled ? ` | STALLED (${Math.round((w.silentMs || 0) / 1000)}s)` : '';
    lines.push(`  - ${w.sessionId} [${w.phase || w.status}] ${w.role || ''} (${w.target || w.model || ''})${action}${stall}`);
  }
  lines.push(`Recent workers: ${recent.length}`);
  for (const w of recent.slice(0, 10)) {
    lines.push(`  - ${w.sessionId} [${w.status}] ${w.role || ''} (${w.target || w.model || ''})`);
  }
  return lines.join('\n') + '\n';
}

export async function runDispatchCli(argv = process.argv.slice(2), deps = {}) {
  const stdout = deps.stdout || process.stdout;
  const stderr = deps.stderr || process.stderr;
  const stdin = deps.stdin || process.stdin;
  const env = deps.env || process.env;
  const home = deps.home || homedir();
  const cwdDefault = deps.cwd || process.cwd();
  const now = typeof deps.now === 'function' ? deps.now : () => Date.now();
  const writeOut = text => { try { stdout.write(text); } catch {} };
  const writeErr = text => { try { stderr.write(text); } catch {} };

  let parsed;
  try {
    parsed = parseDispatchArgs(argv);
  } catch (err) {
    writeErr(`Error: ${err?.message || err}\n`);
    return { exitCode: 2, result: { ok: false, code: 'invalid-argument', error: err?.message || String(err) } };
  }

  const { command, flags, positionals } = parsed;
  if (command === 'help') {
    writeOut(formatUsageText());
    return { exitCode: 0, result: { ok: true, command: 'help' } };
  }

  const dataDir = resolvePowertoolsDataDir({ dataDir: flags.dataDir, env, home });
  const service = deps.service || createExternalAgentService({ dataDir, home, env, now });

  if (command === 'models') {
    const listing = await service.listWorkers({ forceCodexCatalog: flags.forceCodexCatalog });
    if (flags.json) {
      writeOut(JSON.stringify(listing, null, 2) + '\n');
    } else {
      writeOut(formatModelsSummary(listing));
    }
    return { exitCode: 0, result: listing };
  }

  if (command === 'status') {
    const sessionId = flags.sessionId || positionals[0] || '';
    const conversationId = flags.includeAll ? '' : flags.conversationId;
    const result = service.getWorkerStatus({
      ...(sessionId ? { sessionId } : {}),
      ...(conversationId ? { conversationId } : {}),
      includeUnscoped: Boolean(flags.includeAll || !conversationId)
    });
    if (flags.json) {
      writeOut(JSON.stringify(result, null, 2) + '\n');
    } else {
      writeOut(formatStatusSummary(result));
    }
    return { exitCode: result?.ok === false ? 1 : 0, result };
  }

  if (command === 'stop') {
    const sessionId = flags.sessionId || positionals[0] || '';
    if (!sessionId) {
      const errRes = { ok: false, code: 'session-id-required', error: 'stop requires a sessionId' };
      if (flags.json) writeOut(JSON.stringify(errRes, null, 2) + '\n');
      else writeErr('Error: stop requires a sessionId\n');
      return { exitCode: 2, result: errRes };
    }
    const result = service.abortWorker({ sessionId });
    if (flags.json) {
      writeOut(JSON.stringify(result, null, 2) + '\n');
    } else if (result?.ok) {
      writeOut(`Abort requested for ${sessionId}\n`);
    } else {
      writeErr(`Failed to stop ${sessionId}: ${result?.error || 'unknown error'}\n`);
    }
    return { exitCode: result?.ok ? 0 : 1, result };
  }

  let outputSchema = null;
  if (flags.outputSchemaRaw) {
    try {
      outputSchema = parseOutputSchemaArg(flags.outputSchemaRaw);
    } catch (err) {
      const errRes = { ok: false, code: 'invalid-output-schema', error: err?.message || String(err) };
      if (flags.json) writeOut(JSON.stringify(errRes, null, 2) + '\n');
      else writeErr(`Error: ${errRes.error}\n`);
      return { exitCode: 2, result: errRes };
    }
  }

  const prompt = await resolvePromptInput(flags, positionals, stdin);
  if (!prompt) {
    const errRes = { ok: false, code: 'prompt-required', error: 'Prompt is required (pass positional text, --prompt, --prompt-file, or stdin)' };
    if (flags.json) writeOut(JSON.stringify(errRes, null, 2) + '\n');
    else writeErr(`Error: ${errRes.error}\n`);
    return { exitCode: 2, result: errRes };
  }

  let target = '';
  if (!flags.sessionId && !flags.forkFromSessionId) {
    const savedSettings = readExternalSubagentSettings(dataDir);
    try {
      target = resolveRequestedTarget(flags, savedSettings?.externalWorkerTarget || '');
    } catch (err) {
      const errRes = { ok: false, code: 'invalid-argument', error: err?.message || String(err) };
      if (flags.json) writeOut(JSON.stringify(errRes, null, 2) + '\n');
      else writeErr(`Error: ${errRes.error}\n`);
      return { exitCode: 2, result: errRes };
    }
  }

  const effectiveCwd = flags.cwd ? resolve(flags.cwd) : cwdDefault;
  const controller = new AbortController();
  let cleanupSignals = () => {};
  if (deps.bindSignals !== false) {
    const onSig = () => controller.abort(new Error('Interrupted by user signal'));
    process.once('SIGINT', onSig);
    process.once('SIGTERM', onSig);
    cleanupSignals = () => {
      process.removeListener('SIGINT', onSig);
      process.removeListener('SIGTERM', onSig);
    };
  }

  try {
    if (command === 'ask') {
      const result = await service.ask({
        target,
        prompt,
        systemPrompt: flags.systemPrompt,
        cwd: effectiveCwd,
        reasoningEffort: flags.effort,
        ...(flags.ephemeral ? { ephemeral: true } : {}),
        disableExtras: flags.disableExtras,
        strictModel: flags.strictModel,
        outputSchema,
        idleTimeoutMs: flags.idleTimeoutMs,
        enforceConfiguredCatalog: !flags.allowUnconfiguredModel,
        timeoutMs: flags.timeoutMs,
        ignoreDisabled: flags.ignoreDisabled,
        signal: controller.signal
      });
      if (flags.json) {
        writeOut(JSON.stringify(result, null, 2) + '\n');
      } else if (result?.ok) {
        writeOut((result.text || '') + '\n');
      } else {
        writeErr(`Error (${result?.code || 'failed'}): ${result?.error || 'Request failed'}\n`);
      }
      return { exitCode: result?.ok ? 0 : 1, result };
    }

    // command === 'run'
    const resolvedParentConversationId = flags.conversationId || resolveParentConversationId({
      explicitId: flags.conversationId,
      cwd: effectiveCwd,
      allowActiveIdFallback: true,
      dataDir,
      home,
      env,
      now
    });

    let lastProgressAt = 0;
    let lastProgressLine = '';
    const startedAt = now();
    const onProgress = rec => {
      if (flags.quiet || !rec) return;
      const t = now();
      const elapsedSec = Math.max(0, Math.round((t - startedAt) / 1000));
      const action = rec.activeAction ? ` | ${rec.activeAction}` : '';
      const stall = rec.stalled ? ' | STALLED' : '';
      const line = `[codex-dispatch] ${rec.sessionId || ''} ${rec.phase || rec.status || 'running'} (${elapsedSec}s)${action}${stall}`;
      if (line === lastProgressLine && t - lastProgressAt < PROGRESS_THROTTLE_MS) return;
      if (t - lastProgressAt < 250 && rec.phase !== 'done' && !rec.activeAction) return;
      lastProgressAt = t;
      lastProgressLine = line;
      writeErr(line + '\n');
    };

    const result = await service.runWorker({
      ...(target ? { target } : {}),
      prompt,
      role: flags.role || 'Codex Worker',
      cwd: effectiveCwd,
      ...(flags.permission ? { permission: flags.permission } : {}),
      reasoningEffort: flags.effort,
      ephemeral: flags.ephemeral,
      disableExtras: flags.disableExtras,
      strictModel: flags.strictModel,
      outputSchema,
      idleTimeoutMs: flags.idleTimeoutMs,
      enforceConfiguredCatalog: !flags.allowUnconfiguredModel,
      isolation: flags.isolation,
      keepWorktree: flags.keepWorktree,
      ...(flags.allowedFiles.length > 0 ? { allowedFiles: flags.allowedFiles } : {}),
      ...(flags.sessionId ? { sessionId: flags.sessionId } : {}),
      ...(flags.forkFromSessionId ? { forkFromSessionId: flags.forkFromSessionId } : {}),
      ...(resolvedParentConversationId ? { parentConversationId: resolvedParentConversationId } : {}),
      timeoutMs: flags.timeoutMs,
      ignoreDisabled: flags.ignoreDisabled,
      signal: controller.signal,
      onProgress
    });

    if (result?.permissionClamped === true && !flags.quiet && !flags.json) {
      writeErr(`[codex-dispatch] Requested permission was reduced to ${result.effectivePermission} by the limit in Settings.\n`);
    }
    if (flags.json) {
      writeOut(JSON.stringify(result, null, 2) + '\n');
    } else if (result?.ok) {
      if (!flags.quiet) {
        const metaParts = [
          `session=${result.sessionId}`,
          result.transport ? `transport=${result.transport}` : '',
          result.actualModel ? `model=${result.actualModel}` : '',
          result.rerouted ? `reroutedFrom=${result.reroutedFrom || 'requested'}` : '',
          result.worktreePath ? `worktree=${result.worktreePath}` : ''
        ].filter(Boolean);
        writeErr(`[codex-dispatch] done (${metaParts.join(' ')})\n`);
        if (Array.isArray(result.warnings) && result.warnings.length > 0) {
          for (const w of result.warnings) writeErr(`[codex-dispatch] warning: ${w}\n`);
        }
      }
      writeOut((result.text || '') + '\n');
    } else {
      writeErr(`Error (${result?.code || 'failed'}): ${result?.error || 'Worker failed'}\n`);
    }
    return { exitCode: result?.ok ? 0 : 1, result };
  } finally {
    cleanupSignals();
  }
}

function normalizeRealPath(p) {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    const selfPath = normalizeRealPath(fileURLToPath(import.meta.url));
    const entryPath = normalizeRealPath(process.argv[1]);
    return process.platform === 'win32'
      ? selfPath.toLowerCase() === entryPath.toLowerCase()
      : selfPath === entryPath;
  } catch {
    return false;
  }
}

if (isMainModule()) {
  runDispatchCli().then(({ exitCode }) => {
    process.exitCode = exitCode;
  }).catch(err => {
    try { process.stderr.write(`Fatal error: ${err?.message || err}\n`); } catch {}
    process.exitCode = 1;
  });
}
