const STATUS_ANIMATIONS = new Set([
  'agentStateDot',
  'agentStateCaret',
  'shimmer-text-mask',
  'shimmer-text-content',
  'pt-beacon',
]);
export const DEFAULT_ANIMATION_FPS = 0;
export const ANIMATION_FPS_OPTIONS = Object.freeze([15, 24, 30, 45, 60, 0]);
const FRAME_REQUEST_LEAD_MS = 4;

export function createMotionController(document, window, platform) {
  if (platform !== 'darwin' || typeof document.getAnimations !== 'function' ||
      typeof window.requestAnimationFrame !== 'function') return null;

  const animations = new Map();
  const frameCallbacks = new Set();
  let active = false;
  let frameInterval = 0;
  let frameId = null;
  let wakeTimer = null;
  let nextFrameAt = null;

  function cancelFrame() {
    if (wakeTimer !== null) window.clearTimeout(wakeTimer);
    if (frameId !== null) window.cancelAnimationFrame(frameId);
    wakeTimer = null;
    frameId = null;
    nextFrameAt = null;
  }

  function scheduleFrame() {
    if (frameId !== null || wakeTimer !== null || document.hidden ||
        (!animations.size && !frameCallbacks.size)) return;

    const remaining = active && nextFrameAt !== null
      ? nextFrameAt - window.performance.now()
      : 0;
    if (remaining > FRAME_REQUEST_LEAD_MS) {
      // Queue the animation callback ahead of the deadline. An exact-deadline
      // timer can fire after vsync and drop every other frame at 60 Hz.
      wakeTimer = window.setTimeout(() => {
        wakeTimer = null;
        scheduleFrame();
      }, Math.ceil(remaining - FRAME_REQUEST_LEAD_MS));
    } else {
      frameId = window.requestAnimationFrame(onFrame);
    }
  }

  function onFrame(now) {
    frameId = null;
    if (document.hidden) {
      nextFrameAt = null;
      return;
    }
    if (active && nextFrameAt !== null && now + 0.5 < nextFrameAt) {
      scheduleFrame();
      return;
    }
    nextFrameAt = !active || nextFrameAt === null || now - nextFrameAt >= frameInterval
      ? now + frameInterval
      : nextFrameAt + frameInterval;

    // Read state before changing any clocks, which invalidates styles.
    const ready = [];
    for (const [animation, timing] of animations) {
      const state = animation.playState;
      if (!animation.effect?.target?.isConnected || state === 'idle') {
        animations.delete(animation);
      } else if (!animation.pending) {
        if (state === 'paused') {
          ready.push([animation, timing]);
        } else if (state === 'running') {
          // Chromium can resume a newly started CSS animation while resolving its style.
          // Let the pause settle before setting currentTime, which can cancel a pending pause.
          animation.pause();
        }
      }
    }
    for (const [animation, timing] of ready) {
      animation.currentTime = timing.startTime + (now - timing.startFrame) * timing.rate;
    }

    const callbacks = [...frameCallbacks];
    for (const entry of callbacks) {
      if (frameCallbacks.delete(entry)) entry.callback(now);
    }
    if (!animations.size && !frameCallbacks.size) nextFrameAt = null;
    scheduleFrame();
  }

  function track(animation) {
    if (animations.has(animation) || animation.playState !== 'running') return;
    const { animationName, effect, currentTime, playbackRate } = animation;
    const statusAnimation = STATUS_ANIMATIONS.has(animationName) ||
      (animationName === 'spin' && effect?.target?.closest('.pt-task[data-status="running"]'));
    if (!statusAnimation || effect?.getTiming().iterations !== Infinity ||
        !Number.isFinite(currentTime) || !Number.isFinite(playbackRate) || playbackRate <= 0) return;

    // Keep Chromium's own keyframes, easing and stagger. Advance their clocks
    // only on the shared frame so the compositor can stay idle between updates.
    animation.pause();
    animations.set(animation, {
      startFrame: window.performance.now(),
      startTime: currentTime,
      rate: playbackRate,
    });
    scheduleFrame();
  }

  function onAnimationStart(event) {
    if (STATUS_ANIMATIONS.has(event.animationName) || event.animationName === 'spin') {
      event.target.getAnimations?.().forEach(track);
    }
  }

  function onVisibilityChange() {
    if (document.hidden) cancelFrame();
    else scheduleFrame();
  }

  function sync(enabled, fps = DEFAULT_ANIMATION_FPS) {
    const rate = ANIMATION_FPS_OPTIONS.includes(fps) ? fps : DEFAULT_ANIMATION_FPS;
    const interval = rate ? 1000 / rate : null;
    const shouldRun = enabled && interval !== null;
    if (shouldRun === active) {
      if (active && frameInterval !== interval) {
        frameInterval = interval;
        cancelFrame();
        scheduleFrame();
      }
      return;
    }
    if (shouldRun) frameInterval = interval;
    active = shouldRun;
    if (active) {
      document.addEventListener('animationstart', onAnimationStart, true);
      document.addEventListener('visibilitychange', onVisibilityChange);
      document.getAnimations().forEach(track);
    } else {
      document.removeEventListener('animationstart', onAnimationStart, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      for (const animation of animations.keys()) {
        if (animation.effect?.target?.isConnected && animation.playState === 'paused') animation.play();
      }
      animations.clear();
      cancelFrame();
      scheduleFrame();
    }
  }

  return {
    get active() { return active; },
    fpsOptions: ANIMATION_FPS_OPTIONS,
    sync,
    requestFrame(callback) {
      const entry = { callback };
      frameCallbacks.add(entry);
      scheduleFrame();
      return () => {
        frameCallbacks.delete(entry);
        if (!animations.size && !frameCallbacks.size) cancelFrame();
      };
    },
    dispose() {
      frameCallbacks.clear();
      sync(false);
      cancelFrame();
    },
  };
}
