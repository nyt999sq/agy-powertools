import test from 'node:test';
import assert from 'node:assert/strict';
import { createMotionController } from '../lib/native-motion.mjs';

function setup({ ssh = true, platform = 'darwin' } = {}) {
  let now = 0;
  const frames = new Map();
  const timers = new Map();
  const effects = [];
  let sequence = 0;
  const document = Object.assign(new EventTarget(), {
    hidden: false,
    querySelector: () => ssh,
    getAnimations: () => effects,
  });
  const window = {
    performance: { now: () => now },
    requestAnimationFrame(callback) {
      frames.set(++sequence, callback);
      return sequence;
    },
    cancelAnimationFrame(id) { frames.delete(id); },
    setTimeout(callback, delay) {
      timers.set(++sequence, { callback, time: now + delay });
      return sequence;
    },
    clearTimeout(id) { timers.delete(id); },
  };
  function animation(animationName, { iterations = Infinity, task = false, rate = 1 } = {}) {
    const item = {
      animationName,
      currentTime: 250,
      playbackRate: rate,
      playState: 'running',
      effect: { target: { isConnected: true, closest: () => task }, getTiming: () => ({ iterations }) },
      pause() { this.playState = 'paused'; },
      play() { this.playState = 'running'; },
    };
    effects.push(item);
    return item;
  }
  return {
    document, animation, frames, timers,
    motion: createMotionController(document, window, platform),
    advance(time) {
      for (const [id, timer] of [...timers]) {
        if (timer.time <= time && timers.delete(id)) {
          now = timer.time;
          timer.callback();
        }
      }
      now = time;
      for (const [id, callback] of [...frames]) {
        if (frames.delete(id)) callback(time);
      }
    },
  };
}

test('Animation scheduler samples native animation and canvas together at up to 30 fps', () => {
  const { motion, animation, advance, frames, timers } = setup();
  const dot = animation('agentStateDot', { rate: 2 });
  const spinner = animation('spin', { task: true });
  const beacon = animation('pt-beacon');
  const ordinarySpinner = animation('spin');
  const entrance = animation('shimmer-text-mask', { iterations: 1 });
  const updates = [];
  motion.sync(true, 30);
  const canvas = now => {
    updates.push([now, dot.currentTime, spinner.currentTime, beacon.currentTime]);
    motion.requestFrame(canvas);
  };
  motion.requestFrame(canvas);
  advance(6.25);
  assert.equal(frames.size, 0);
  assert.equal(timers.size, 1);
  for (let step = 2; step <= 13; step++) advance(step * 6.25); // 160 Hz
  assert.deepEqual(updates, [[6.25, 262.5, 256.25, 256.25], [43.75, 337.5, 293.75, 293.75], [75, 400, 325, 325]]);
  assert.equal(ordinarySpinner.playState, 'running');
  assert.equal(entrance.playState, 'running');
});

test('Animation scheduler tracks newly displayed task-trail pulses and stops scheduling after detach', () => {
  const { motion, document, animation, advance, frames } = setup();
  motion.sync(true, 30);
  const beacon = animation('pt-beacon');
  const event = Object.assign(new Event('animationstart'), { animationName: 'pt-beacon' });
  document.getAnimations = () => [beacon]; // The document acts as the event target in this harness.
  document.dispatchEvent(event);
  assert.equal(beacon.playState, 'paused');
  advance(32);
  assert.equal(beacon.currentTime, 282);
  beacon.effect.target.isConnected = false;
  advance(66);
  assert.equal(frames.size, 0);
});

test('Animation scheduler cancels hidden work and restores native playback on dispose', () => {
  const { motion, document, animation, advance, frames, timers } = setup();
  const caret = animation('agentStateCaret');
  motion.sync(true, 30);
  advance(10);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  advance(100);
  assert.equal(caret.currentTime, 260);
  assert.equal(frames.size, 0);
  assert.equal(timers.size, 0);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  advance(125);
  assert.equal(caret.currentTime, 375);
  motion.dispose();
  assert.equal(caret.playState, 'running');
  assert.equal(frames.size, 0);
});

test('Animation scheduler waits for a CSS pause to settle and recaptures a resumed animation', () => {
  const { motion, animation, advance } = setup();
  const spinner = animation('spin', { task: true });
  spinner.pause = function () { this.pending = true; };
  motion.sync(true, 30);
  advance(10);
  assert.equal(spinner.currentTime, 250);
  spinner.pending = false;
  advance(45);
  assert.equal(spinner.pending, true);
  assert.equal(spinner.currentTime, 250);
  spinner.pending = false;
  spinner.playState = 'paused';
  advance(80);
  assert.equal(spinner.currentTime, 330);
});

test('local and SSH windows apply the same frame rate on macOS', () => {
  for (const ssh of [false, true]) {
    const { motion, animation, advance, timers } = setup({ ssh });
    const dot = animation('agentStateDot');
    motion.sync(true, 15);
    assert.equal(dot.playState, 'paused');
    assert.equal(motion.active, true);
    advance(0);
    assert.equal([...timers.values()][0].time, 63);
  }
  assert.equal(setup({ platform: 'linux' }).motion, null);
});


test('Animation scheduler changes the frame rate live and Match display resumes native clocks', () => {
  const { motion, animation, advance, timers } = setup();
  const dot = animation('agentStateDot');
  motion.sync(true, 30);
  advance(0);
  assert.equal([...timers.values()][0].time, 30);
  motion.sync(true, 60);
  advance(6.25);
  assert.equal([...timers.values()][0].time, 19.25);
  assert.equal(dot.currentTime, 256.25);
  motion.sync(true, 0);
  assert.equal(dot.playState, 'running');
  assert.equal(motion.active, false);
  assert.equal(timers.size, 0);
  motion.sync(true, 24);
  assert.equal(dot.playState, 'paused');
  advance(12.5);
  assert.equal([...timers.values()][0].time, 50.5);
});


test('display timing stays native until a frame cap is selected', () => {
  const { motion, animation, frames, timers } = setup();
  const dot = animation('agentStateDot');
  motion.sync(true);
  assert.equal(dot.playState, 'running');
  assert.equal(frames.size, 0);
  assert.equal(timers.size, 0);
});

test('a 60 fps cap does not skip every other display frame at 60 Hz', () => {
  const { motion, animation, advance } = setup();
  animation('agentStateDot');
  motion.sync(true, 60);
  const rendered = [];
  const canvas = now => {
    rendered.push(now);
    motion.requestFrame(canvas);
  };
  motion.requestFrame(canvas);
  for (let frame = 0; frame <= 60; frame++) advance(frame * 1000 / 60);
  assert.equal(rendered.length, 61);
  assert.equal(rendered.at(-1), 1000);
});
