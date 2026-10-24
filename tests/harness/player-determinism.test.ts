// Independent verification tests for player physics determinism and harness linkage (E1 / E2).
// Tests CoreState integration with player physics (sonicMove, playerSlopeResist, moveSprite)
// using the deterministic replay harness (tools/harness/determinism.ts; ADR-0019, ADR-0021).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  compareRuns,
  readField,
  runReplay,
  type Simulation,
} from '../../tools/harness/determinism.ts';
import { CoreState } from '../../src/core/state/core-state.ts';
import { STATE_FIELDS } from '../../src/core/state/schema.ts';
import {
  CHARACTER_SONIC,
  CTRL_BUTTON_A,
  CTRL_DOWN,
  CTRL_LEFT,
  CTRL_RIGHT,
} from '../../src/core/state/types.ts';
import { sonicMove } from '../../src/core/player/ground-movement.ts';
import { playerSlopeResist } from '../../src/core/player/slope-resist.ts';
import { moveSprite } from '../../src/core/player/move-sprite.ts';

// Adapter connecting CoreState and player movement routines to the Simulation interface
class PlayerSimulation implements Simulation {
  readonly fields = STATE_FIELDS;
  readonly state = new CoreState();

  constructor() {
    this.reset();
  }

  reset(): void {
    this.state.reset();
    this.state.setPlayerCharacterId(0, CHARACTER_SONIC);
    this.state.maxSpeed = 0x0600;
    this.state.acceleration = 0x000c;
    this.state.deceleration = 0x0080;
  }

  step(buttons: number): void {
    // Map pad buttons into logical held controller
    this.state.ctrl1HeldLogical = buttons & 0xff;
    this.state.ctrl1Held = buttons & 0xff;

    // Execute standard player physics step sequence
    playerSlopeResist(this.state, 0);
    sonicMove(this.state, 0);
    moveSprite(this.state, 0);

    this.state.levelFrameCounter += 1;
  }

  snapshot(): Uint8Array {
    return this.state.snapshot();
  }
}

// Generates synthetic button input sequence
function makeReplayInputs(frameCount: number): Uint16Array {
  const inputs = new Uint16Array(frameCount);
  for (let i = 0; i < frameCount; i++) {
    if (i < 20) {
      inputs[i] = CTRL_RIGHT; // Walk right
    } else if (i < 40) {
      inputs[i] = CTRL_RIGHT | CTRL_BUTTON_A; // Jump while running
    } else if (i < 60) {
      inputs[i] = CTRL_LEFT; // Brake and turn left
    } else if (i < 80) {
      inputs[i] = CTRL_DOWN; // Roll / crouch
    } else {
      inputs[i] = 0; // Friction / coast to stop
    }
  }
  return inputs;
}

test('E1/E2 Determinism: identical inputs produce identical hash trajectories across runs and resets', () => {
  const inputs = makeReplayInputs(90);
  const sim1 = new PlayerSimulation();
  const hashes1 = runReplay(sim1, inputs);

  const sim2 = new PlayerSimulation();
  const hashes2 = runReplay(sim2, inputs);

  assert.equal(hashes1.length, inputs.length);
  assert.deepEqual(hashes1, hashes2, 'Two separate instances must produce identical hashes per frame');

  // Re-run on same instance after reset
  const hashesReused = runReplay(sim1, inputs);
  assert.deepEqual(hashesReused, hashes1, 'Reset must return state to identical deterministic path');

  // Verify state actually changes over frames
  const uniqueHashes = new Set(hashes1);
  assert.ok(uniqueHashes.size > inputs.length / 2, 'State must evolve across frames');
});

test('E1/E2 Determinism: frame N divergence localization for player state fields', () => {
  const inputs = makeReplayInputs(60);

  function makeDivergingSim(divergeFrame: number, fieldName: string, delta: number): Simulation {
    const base = new PlayerSimulation();
    let currentFrame = -1;

    return {
      fields: base.fields,
      reset: () => {
        base.reset();
        currentFrame = -1;
      },
      step: (buttons: number) => {
        base.step(buttons);
        currentFrame += 1;
        if (currentFrame === divergeFrame) {
          if (fieldName === 'player_x_vel') {
            base.state.setPlayerXVel(0, base.state.playerXVel(0) + delta);
          } else if (fieldName === 'player_ground_vel') {
            base.state.setPlayerGroundVel(0, base.state.playerGroundVel(0) + delta);
          } else if (fieldName === 'player_x_pos') {
            base.state.setPlayerXPos(0, base.state.playerXPos(0) + delta);
          }
        }
      },
      snapshot: () => base.snapshot(),
    };
  }

  const testCases = [
    { frame: 0, field: 'player_x_vel', delta: 1 },
    { frame: 15, field: 'player_ground_vel', delta: 2 },
    { frame: 35, field: 'player_x_pos', delta: 0x10000 },
  ] as const;

  for (const { frame, field, delta } of testCases) {
    const reference = new PlayerSimulation();
    const candidate = makeDivergingSim(frame, field, delta);

    const divergence = compareRuns(reference, candidate, inputs);
    assert.ok(divergence !== null, `expected divergence at frame ${frame}`);
    assert.equal(divergence.frame, frame, `divergence detected at frame ${divergence.frame}, expected ${frame}`);

    const fieldNames = divergence.fields.map((f) => f.name);
    assert.ok(fieldNames.includes(field), `expected field ${field} in [${fieldNames.join(', ')}]`);
  }
});

test('E1/E2 ADR-0016 Compliance: zero allocation snapshot in frame loop', () => {
  const sim = new PlayerSimulation();
  const snap1 = sim.snapshot();
  sim.step(CTRL_RIGHT);
  const snap2 = sim.snapshot();

  assert.equal(snap1, snap2, 'Snapshot must reuse pre-allocated Uint8Array instance (ADR-0016)');
  assert.equal(snap1.byteLength, 256, 'Snapshot size matches RAM_MAP state buffer size');
});

test('E1/E2 ADR-0019 Rule 4: little-endian byte ordering in serialized state', () => {
  const sim = new PlayerSimulation();
  sim.state.setPlayerXPos(0, 0x12345678);
  const snap = sim.snapshot();

  // Find player_x_pos in STATE_FIELDS
  const xPosField = STATE_FIELDS.find((f) => f.name === 'player_x_pos');
  assert.ok(xPosField !== undefined);

  // In little-endian: lowest byte first (0x78, 0x56, 0x34, 0x12)
  const offset = xPosField.offset;
  assert.equal(snap[offset], 0x78);
  assert.equal(snap[offset + 1], 0x56);
  assert.equal(snap[offset + 2], 0x34);
  assert.equal(snap[offset + 3], 0x12);

  // readField helper must return the full 32-bit signed integer
  const readBack = readField(snap, xPosField);
  assert.equal(readBack, 0x12345678);
});
