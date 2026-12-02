import { spawn } from 'node:child_process';
import { win32 } from 'node:path';

const KILL_ESCALATION_MS = 2000;
const PIPE_CLOSE_GRACE_MS = 500;

export function manageWorkerTermination(child, onClose) {
  let terminating = false;
  let exitCode;
  let killTimer;
  let pipeTimer;
  const windows = process.platform === 'win32';
  const hasPid = Number.isInteger(child.pid) && child.pid > 0;

  const killChild = signal => {
    if (exitCode !== undefined || child.exitCode != null || child.signalCode != null) return;
    try { child.kill(signal); } catch {}
  };

  const killTree = signal => {
    if (!windows && hasPid) {
      try {
        process.kill(-child.pid, signal);
        return;
      } catch {}
    }
    killChild(signal);
  };

  const waitForPipes = () => {
    if (!terminating || pipeTimer) return;
    pipeTimer = setTimeout(() => {
      child.stdout?.destroy();
      child.stderr?.destroy();
      onClose(exitCode);
    }, PIPE_CLOSE_GRACE_MS);
    pipeTimer.unref?.();
  };

  child.once('exit', code => {
    exitCode = code;
    waitForPipes();
  });

  return {
    terminate() {
      if (terminating) return;
      terminating = true;
      if (exitCode !== undefined) waitForPipes();
      killTimer = setTimeout(() => killTree('SIGKILL'), KILL_ESCALATION_MS);
      killTimer.unref?.();

      if (windows && hasPid && exitCode === undefined) {
        // Let taskkill enumerate descendants before terminating the root directly.
        const fallback = () => killChild('SIGTERM');
        try {
          const systemDir = win32.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
          const killer = spawn(win32.join(systemDir, 'taskkill.exe'), ['/PID', String(child.pid), '/T', '/F'], {
            stdio: 'ignore',
            windowsHide: true
          });
          killer.once('error', fallback);
          killer.once('close', fallback);
          killer.unref();
        } catch {
          fallback();
        }
      } else {
        killTree('SIGTERM');
      }
    },
    dispose() {
      clearTimeout(killTimer);
      clearTimeout(pipeTimer);
      // A descendant can ignore SIGTERM even when the group leader has exited.
      if (terminating && !windows && hasPid && exitCode !== undefined) killTree('SIGKILL');
    }
  };
}
