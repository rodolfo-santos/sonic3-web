import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { add16, add32, speedToPositionDelta } from './fixed.ts';

// Toy simulation with synthetic constants (synthetic data, ADR-0018, rule 2; nothing from the game).
const TOY_GRAVITY = 0x30;
const TOY_JUMP = -0x500;
const BUTTON_JUMP = 1;

const STATE_Y = 0; // 32 bits, 16.16
const STATE_Y_VEL = 1; // stored in 32 bits, treated as 16-bit 8.8

function stepFrame(state: Int32Array, buttons: number): void {
  if ((buttons & BUTTON_JUMP) !== 0) {
    state[STATE_Y_VEL] = TOY_JUMP;
  }
  state[STATE_Y] = add32(state[STATE_Y] ?? 0, speedToPositionDelta(state[STATE_Y_VEL] ?? 0));
  state[STATE_Y_VEL] = add16(state[STATE_Y_VEL] ?? 0, TOY_GRAVITY);
}

// Explicit little-endian serialization so the state hash is machine-independent.
function hashState(state: Int32Array, scratch: DataView): string {
  for (let i = 0; i < state.length; i += 1) {
    scratch.setInt32(i * 4, state[i] ?? 0, true);
  }
  return createHash('sha256').update(new Uint8Array(scratch.buffer)).digest('hex');
}

function runReplay(replay: Uint8Array, injectAtFrame = -1): string[] {
  const state = new Int32Array(2);
  const scratch = new DataView(new ArrayBuffer(state.length * 4));
  const hashes: string[] = [];
  for (let frame = 0; frame < replay.length; frame += 1) {
    stepFrame(state, replay[frame] ?? 0);
    if (frame === injectAtFrame) {
      state[STATE_Y] = (state[STATE_Y] ?? 0) ^ 1;
    }
    hashes.push(hashState(state, scratch));
  }
  return hashes;
}

function makeReplay(frames: number): Uint8Array {
  const replay = new Uint8Array(frames);
  for (let frame = 0; frame < frames; frame += 1) {
    replay[frame] = frame % 90 === 10 ? BUTTON_JUMP : 0;
  }
  return replay;
}

test('same replay produces the same per-frame hashes', () => {
  const replay = makeReplay(600);
  assert.deepEqual(runReplay(replay), runReplay(replay));
});

test('a divergence injected at frame N is first seen at frame N', () => {
  const replay = makeReplay(600);
  const expected = runReplay(replay);
  const actual = runReplay(replay, 412);
  const firstDivergent = actual.findIndex((hash, frame) => hash !== expected[frame]);
  assert.equal(firstDivergent, 412);
});
