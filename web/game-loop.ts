// Frame clock and input state of the running game (chrome-web-platform skill, "Laço de quadro").
// The logic runs at 59.922743 Hz from an accumulator; requestAnimationFrame only wakes the loop up,
// so 60, 120 and 144 Hz monitors all get the same simulation speed. The loop pauses on pause, on a
// hidden tab and on window blur, and nothing here reads real time inside the game logic.
import { readGamepadInput, sanitizeSocd, type GamepadReadResult } from './controls.ts';

export const FRAME_DURATION_MS = 1000 / 59.922743;
export const MAX_CATCHUP_STEPS = 4;

/** Entry points a running game registers so toolbar buttons and shortcuts can reach it. */
export interface GameActions {
  restart: (() => void) | undefined;
  togglePause: (() => void) | undefined;
}

/** Browser frame scheduler seam so tests can drive the accumulator deterministically without fake timers. */
export interface AnimationFrameScheduler {
  requestFrame(callback: FrameRequestCallback): number;
  cancelFrame(handle: number): void;
}

const defaultScheduler: AnimationFrameScheduler = {
  requestFrame: (callback) => requestAnimationFrame(callback),
  cancelFrame: (handle) => cancelAnimationFrame(handle),
};

export class GameLoop {
  running = false;
  paused = false;
  /** Keyboard mask built from `pressedKeys`. */
  padMask = 0;
  /** Keyboard and gamepad mask after SOCD cleaning, sampled once per animation frame. */
  activeInputMask = 0;
  readonly pressedKeys = new Set<string>();
  readonly actions: GameActions = { restart: undefined, togglePause: undefined };
  /** Called with `true` when the tab hides and `false` when it comes back while the game is running. */
  setAudioPaused: ((paused: boolean) => void) | undefined;

  private readonly scheduler: AnimationFrameScheduler;
  private rafId: number | undefined;
  private prevGamepadStartPressed = false;
  private readonly gamepadInput: GamepadReadResult = { padMask: 0, startPressed: false };
  private lastTimestamp: DOMHighResTimeStamp | undefined;
  private accumulator = 0;
  private stepFrame: (() => void) | undefined;
  private presentFrame: (() => void) | undefined;

  constructor(scheduler: AnimationFrameScheduler = defaultScheduler) {
    this.scheduler = scheduler;
  }

  /** Marks the game as running with a fresh clock. */
  begin(): void {
    this.running = true;
    this.paused = false;
    this.resetClock();
  }

  /** Starts the animation-frame loop: `step` advances one logic frame, `present` draws after stepping. */
  run(step: () => void, present: () => void): void {
    this.stepFrame = step;
    this.presentFrame = present;
    this.rafId = this.scheduler.requestFrame(this.tick);
  }

  /** Stops the loop and clears the clock and every held input. */
  stop(): void {
    if (this.rafId !== undefined) {
      this.scheduler.cancelFrame(this.rafId);
      this.rafId = undefined;
    }
    this.running = false;
    this.paused = false;
    this.clearInput();
    this.prevGamepadStartPressed = false;
    this.accumulator = 0;
    this.lastTimestamp = undefined;
    this.stepFrame = undefined;
    this.presentFrame = undefined;
    this.actions.restart = undefined;
    this.actions.togglePause = undefined;
  }

  /** Forgets the elapsed time so the next frame does not try to catch up. */
  resetClock(): void {
    this.lastTimestamp = undefined;
    this.accumulator = 0;
  }

  clearInput(): void {
    this.pressedKeys.clear();
    this.padMask = 0;
    this.activeInputMask = 0;
  }

  /** Hidden tab: drop inputs and the clock, mute the music. Visible again: resume unless paused. */
  bindLifecycleEvents(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.clearInput();
        this.resetClock();
        this.setAudioPaused?.(true);
      } else if (this.running && !this.paused) {
        this.setAudioPaused?.(false);
      }
    });
    window.addEventListener('blur', () => {
      this.clearInput();
    });
  }

  // Fixed 59.922743 Hz accumulator loop (ADR-0024 D-L1)
  private readonly tick = (timestamp: DOMHighResTimeStamp): void => {
    const stepFrame = this.stepFrame;
    const presentFrame = this.presentFrame;
    if (!this.running || stepFrame === undefined || presentFrame === undefined) return;

    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      readGamepadInput(navigator.getGamepads(), this.gamepadInput);
      if (this.gamepadInput.startPressed && !this.prevGamepadStartPressed) {
        this.actions.togglePause?.();
      }
      this.prevGamepadStartPressed = this.gamepadInput.startPressed;
    } else {
      this.gamepadInput.padMask = 0;
      this.gamepadInput.startPressed = false;
      this.prevGamepadStartPressed = false;
    }
    this.activeInputMask = sanitizeSocd(this.padMask | this.gamepadInput.padMask);

    if (this.paused) {
      this.lastTimestamp = timestamp;
      this.accumulator = 0;
      if (this.running) {
        this.rafId = this.scheduler.requestFrame(this.tick);
      }
      return;
    }

    if (this.lastTimestamp === undefined) {
      this.lastTimestamp = timestamp;
    }
    let delta = timestamp - this.lastTimestamp;
    this.lastTimestamp = timestamp;

    if (delta < 0) {
      delta = 0;
    } else if (delta > FRAME_DURATION_MS * MAX_CATCHUP_STEPS) {
      delta = FRAME_DURATION_MS * MAX_CATCHUP_STEPS;
    }

    this.accumulator += delta;
    let stepped = false;

    while (this.running && this.accumulator >= FRAME_DURATION_MS) {
      stepFrame();
      this.accumulator -= FRAME_DURATION_MS;
      stepped = true;
    }

    if (stepped && this.running) {
      presentFrame();
    }

    if (this.running) {
      this.rafId = this.scheduler.requestFrame(this.tick);
    }
  };
}
