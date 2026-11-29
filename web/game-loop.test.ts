import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PAD_BUTTON_A, PAD_LEFT, PAD_RIGHT } from '../src/core/state/types.ts';
import {
  FRAME_DURATION_MS,
  GameLoop,
  MAX_CATCHUP_STEPS,
  type AnimationFrameScheduler,
} from './game-loop.ts';

class ManualFrameScheduler implements AnimationFrameScheduler {
  nextId = 1;
  activeId: number | undefined;
  cancelledIds: number[] = [];
  private callback: FrameRequestCallback | undefined;

  requestFrame(callback: FrameRequestCallback): number {
    const id = this.nextId++;
    this.activeId = id;
    this.callback = callback;
    return id;
  }

  cancelFrame(handle: number): void {
    this.cancelledIds.push(handle);
    if (this.activeId === handle) {
      this.activeId = undefined;
      this.callback = undefined;
    }
  }

  fire(timestamp: number): void {
    const cb = this.callback;
    if (cb === undefined) throw new Error('No pending animation frame.');
    this.activeId = undefined;
    this.callback = undefined;
    cb(timestamp);
  }
}

test('GameLoop advances at 59.922743 Hz across 144 Hz sub-steps and clamps stalls to MAX_CATCHUP_STEPS', () => {
  const scheduler = new ManualFrameScheduler();
  const loop = new GameLoop(scheduler);
  let steps = 0;
  let presents = 0;

  loop.begin();
  loop.padMask = PAD_LEFT | PAD_RIGHT | PAD_BUTTON_A;
  loop.run(
    () => { steps++; },
    () => { presents++; },
  );

  // First rAF establishes baseline timestamp: 0 steps, SOCD-cleaned input sampled.
  scheduler.fire(1000);
  assert.equal(steps, 0);
  assert.equal(presents, 0);
  assert.equal(loop.activeInputMask, PAD_BUTTON_A);

  // Two 144 Hz wakeups (~6.94 ms each = 13.88 ms < 16.688 ms): still 0 logic steps.
  scheduler.fire(1006.94);
  scheduler.fire(1013.88);
  assert.equal(steps, 0);
  assert.equal(presents, 0);

  // Third 144 Hz wakeup crosses 16.688 ms: exactly 1 logic step and 1 presentation.
  scheduler.fire(1020.82);
  assert.equal(steps, 1);
  assert.equal(presents, 1);

  // Long stall (500 ms) clamps at MAX_CATCHUP_STEPS (4) and presents only once.
  scheduler.fire(1520.82);
  assert.equal(steps, 1 + MAX_CATCHUP_STEPS);
  assert.equal(presents, 2);
});

test('GameLoop pause, clock reset and mid-step stop clean up state without burst catch-up', () => {
  const scheduler = new ManualFrameScheduler();
  const loop = new GameLoop(scheduler);
  let steps = 0;
  let presents = 0;

  loop.begin();
  loop.pressedKeys.add('ArrowRight');
  loop.padMask = PAD_RIGHT;
  loop.actions.restart = () => {};
  loop.actions.togglePause = () => {};
  loop.run(
    () => {
      steps++;
      if (steps === 2) loop.stop();
    },
    () => { presents++; },
  );

  scheduler.fire(100);
  loop.paused = true;
  scheduler.fire(600);
  assert.equal(steps, 0);
  assert.equal(presents, 0);

  // Unpausing with resetClock avoids catching up the paused interval.
  loop.paused = false;
  loop.resetClock();
  scheduler.fire(650);
  assert.equal(steps, 0);

  // Two frames worth of elapsed time: second step calls stop(), halting further steps/presents/rAFs.
  scheduler.fire(650 + FRAME_DURATION_MS * 3);
  assert.equal(steps, 2);
  assert.equal(presents, 0);
  assert.equal(loop.running, false);
  assert.equal(loop.pressedKeys.size, 0);
  assert.equal(loop.padMask, 0);
  assert.equal(loop.activeInputMask, 0);
  assert.equal(loop.actions.restart, undefined);
  assert.equal(loop.actions.togglePause, undefined);
  assert.equal(scheduler.activeId, undefined);
});
