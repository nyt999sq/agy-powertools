import { fileURLToPath } from 'node:url';
import { isSameModulePath, runRelaunchJob } from '../lib/relaunch-worker.mjs';

export * from '../lib/relaunch-worker.mjs';

if (isSameModulePath(process.argv[1], fileURLToPath(import.meta.url))) {
  runRelaunchJob(process.argv[2]).then(
    res => { process.exitCode = res?.ok ? 0 : 1; },
    () => { process.exitCode = 1; }
  );
}
