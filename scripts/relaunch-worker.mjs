import { fileURLToPath } from 'node:url';
import { isSameModulePath, runRelaunchWorkerCli } from '../lib/relaunch-worker.mjs';

export * from '../lib/relaunch-worker.mjs';

const cliPath = fileURLToPath(import.meta.url);
if (isSameModulePath(process.argv[1], cliPath)) {
  runRelaunchWorkerCli(cliPath).then(code => { process.exitCode = code; });
}
