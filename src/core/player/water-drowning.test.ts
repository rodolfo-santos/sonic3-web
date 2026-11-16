// Verification suite for docs/specs/player/water-drowning.md (VT-WD1 to VT-WD5).
// Covers Sonic_Water entry/exit, underwater jump/gravity, Obj_Bubbler spawn/maturation/breathing,
// 30-to-0 oxygen countdown (5..0 digits), and Sonic_Drowned sink/life/restart sequence (ADR-0019).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CollisionResult, SolidPath } from '../collision/index.ts';
import { add16, pixelToPosition, positionToPixel } from '../fixed/index.ts';
import {
  OBJECT_ID_BUBBLER,
  createStageObjectsState,
  stepStageObjects,
} from '../objects/index.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CTRL_BUTTON_A,
  PAD_BUTTON_A,
  STATUS2_BUBBLE_SHIELD,
  STATUS2_SHIELD,
  STATUS_IN_AIR,
  STATUS_ROLLING,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import { sonicJump, sonicJumpHeight } from './jump.ts';
import {
  initPlayerState,
  sonicWater,
  stepAirCountdown,
  stepPlayerFrame,
  type PlayerTerrainCollision,
} from './modes.ts';

function makeFlatFloorTerrain(floorY: number): PlayerTerrainCollision {
  return {
    findFloor(_x: number, y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = floorY - y;
      out.angle = 0x00;
    },
    findCeiling(_x: number, _y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = 32;
      out.angle = 0x00;
    },
    findWall(_x: number, _y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = 32;
      out.angle = 0x00;
    },
  };
}

test('VT-WD1: Sonic_Water entry sets underwater flag, air=30, underwater speed params, and arithmetic shifts velocities', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 500, 1004);
  core.waterLevel = 1000;
  core.setPlayerXVel(0, 0x0400);
  core.setPlayerYVel(0, 0x0300);

  sonicWater(core, 0);

  assert.equal(core.playerStatus(0) & STATUS_UNDERWATER, STATUS_UNDERWATER);
  assert.equal(core.waterEnteredCounter, 1);
  assert.equal(core.playerAirLeft(0), 30);
  assert.equal(core.maxSpeed, 0x0300);
  assert.equal(core.acceleration, 0x0006);
  assert.equal(core.deceleration, 0x0040);
  assert.equal(core.playerXVel(0), 0x0200);
  assert.equal(core.playerYVel(0), 0x00c0);

  // Signed negative arithmetic shift rounds toward -infinity
  const negCore = new CoreState();
  initPlayerState(negCore, 0, 500, 1004);
  negCore.waterLevel = 1000;
  negCore.setPlayerXVel(0, -0x0200);
  negCore.setPlayerYVel(0, -0x0400);
  sonicWater(negCore, 0);
  assert.equal(negCore.playerXVel(0), -0x0100);
  assert.equal(negCore.playerYVel(0), -0x0100);
});

test('VT-WD2: underwater jump impulse (-$0380), release cap (-$0200), and net airborne gravity (+$0010)', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 500, 1100);
  core.waterLevel = 1000;
  core.setPlayerStatus(0, STATUS_UNDERWATER);
  core.setPlayerAngle(0, 0);
  core.ctrl1PressedLogical = CTRL_BUTTON_A;
  core.ctrl1HeldLogical = CTRL_BUTTON_A;

  const jumped = sonicJump(core, 0, 16);
  assert.equal(jumped, true);
  assert.equal(core.playerYVel(0), -0x0380);
  const yBefore = core.playerYPos(0);

  // Next frame in Sonic_MdJump holding A: moves -896 subpixels and net gravity adds +$0010 -> -$0370
  stepPlayerFrame(core, PAD_BUTTON_A, undefined, 0);
  assert.equal(core.playerYPos(0), yBefore - pixelToPosition(3) - 0x8000);
  assert.equal(core.playerYVel(0), -0x0370);

  // Releasing jump underwater caps upward velocity at -$0200
  core.ctrl1HeldLogical = 0;
  sonicJumpHeight(core, 0);
  assert.equal(core.playerYVel(0), -0x0200);
});

test('VT-WD3: Sonic_Water exit restores air=30, normal speed params, and doubles upward y_vel capped at -$0400', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 500, 998);
  core.waterLevel = 1000;
  core.maxSpeed = 0x0300;
  core.acceleration = 0x0006;
  core.deceleration = 0x0040;
  core.setPlayerStatus(0, STATUS_UNDERWATER | STATUS_IN_AIR);
  core.setPlayerAirLeft(0, 10);
  core.drownCountdownNumber = 4;
  core.setPlayerYVel(0, -0x01c0);

  sonicWater(core, 0);

  assert.equal(core.playerStatus(0) & STATUS_UNDERWATER, 0);
  assert.equal(core.playerAirLeft(0), 30);
  assert.equal(core.drownCountdownNumber, -1);
  assert.equal(core.maxSpeed, 0x0600);
  assert.equal(core.acceleration, 0x000c);
  assert.equal(core.deceleration, 0x0080);
  assert.equal(core.playerYVel(0), -0x0380);

  // Exit cap at -$0400 when doubled velocity would exceed -$0400
  const capCore = new CoreState();
  initPlayerState(capCore, 0, 500, 998);
  capCore.waterLevel = 1000;
  capCore.setPlayerStatus(0, STATUS_UNDERWATER | STATUS_IN_AIR);
  capCore.setPlayerYVel(0, -0x0300);
  sonicWater(capCore, 0);
  assert.equal(capCore.playerYVel(0), -0x0400);
});

test('VT-WD4: Obj_Bubbler mature large bubble restores air=30, locks move 35 frames, unrolls Sonic (-5 px), and is ignored with Bubble Shield', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 505, 910);
  core.waterLevel = 800;
  core.setPlayerStatus(0, STATUS_UNDERWATER | STATUS_ROLLING);
  core.setPlayerYRadius(0, 14);
  core.setPlayerXRadius(0, 7);
  core.setPlayerXVel(0, 0x0200);
  core.setPlayerYVel(0, -0x0100);
  core.setPlayerAirLeft(0, 8);
  core.drownCountdownNumber = 3;

  const objects = createStageObjectsState([
    { id: OBJECT_ID_BUBBLER, subtype: 0x80, x: 500, y: 950, hflip: false, vflip: false },
  ]);
  // Place mature breathable large bubble at (500, 900)
  objects.bubbleActive[0] = 1;
  objects.bubbleSubtype[0] = 2;
  objects.bubbleBreathable[0] = 1;
  objects.bubbleFrame[0] = 6;
  objects.bubbleBaseX[0] = 500;
  objects.bubbleXPos[0] = pixelToPosition(500);
  objects.bubbleYPos[0] = pixelToPosition(900);
  objects.bubbleCount = 1;

  stepStageObjects(objects, core, 340, 780, 1, 0);

  assert.equal(core.playerAirLeft(0), 30);
  assert.equal(core.drownCountdownNumber, -1);
  assert.equal(core.playerXVel(0), 0);
  assert.equal(core.playerYVel(0), 0);
  assert.equal(core.playerGroundVel(0), 0);
  assert.equal(core.playerAnim(0), 0x15);
  assert.equal(core.playerMoveLock(0), 35);
  assert.equal(core.playerStatus(0) & STATUS_ROLLING, 0);
  assert.equal(core.playerYRadius(0), 19);
  assert.equal(core.playerXRadius(0), 9);
  assert.equal(positionToPixel(core.playerYPos(0)), 905);
  assert.equal(objects.bubbleActive[0], 0);
  assert.equal(objects.bubbleSfxCount, 1);

  // Bubble Shield ignores large bubble without consuming it
  const shieldCore = new CoreState();
  initPlayerState(shieldCore, 0, 505, 910);
  shieldCore.waterLevel = 800;
  shieldCore.setPlayerStatus(0, STATUS_UNDERWATER);
  shieldCore.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_BUBBLE_SHIELD);
  objects.bubbleActive[0] = 1;
  objects.bubbleBreathable[0] = 1;
  objects.bubbleYPos[0] = pixelToPosition(900);
  objects.bubbleCount = 1;

  stepStageObjects(objects, shieldCore, 340, 780, 2, 0);
  assert.equal(objects.bubbleActive[0], 1);
  assert.equal(shieldCore.playerMoveLock(0), 0);

  // Obj_Bubbler emitter spawns a large bubble that matures after 60 frames
  const emitCore = new CoreState();
  initPlayerState(emitCore, 0, 200, 850);
  emitCore.waterLevel = 700;
  const emitter = createStageObjectsState([
    { id: OBJECT_ID_BUBBLER, subtype: 0x80, x: 500, y: 950, hflip: false, vflip: false },
  ]);
  for (let f = 0; f < 61; f = add16(f, 1)) {
    stepStageObjects(emitter, emitCore, 340, 780, f, 0);
  }
  assert.equal(emitter.bubbleCount, 1);
  assert.equal(emitter.bubbleSubtype[0], 2);
  assert.equal(emitter.bubbleBreathable[0], 0);
  for (let f = 0; f < 60; f = add16(f, 1)) {
    stepStageObjects(emitter, emitCore, 340, 780, f, 0);
  }
  assert.equal(emitter.bubbleBreathable[0], 1);
  assert.equal(emitter.bubbleFrame[0], 6);
});

test('VT-WD5: full oxygen countdown 30..0 over 1860 frames shows 5..0 digits, triggers Sonic_Drowned, sinks 120 frames, decrements life, and sets restart', () => {
  const core = new CoreState();
  const floorTerrain = makeFlatFloorTerrain(1300);
  initPlayerState(core, 0, 500, 1281, { minX: 0, maxX: 4096, minY: 0, maxY: 1400 });
  core.waterLevel = 1000;
  core.lifeCount = 3;
  core.setPlayerStatus(0, STATUS_UNDERWATER);
  core.setPlayerAirLeft(0, 30);
  core.waterAirSubTimer = 59;

  const observedDigits: number[] = [];
  let airAt300 = -1;
  let airAt600 = -1;
  let airAt900 = -1;
  let airAt1080 = -1;

  for (let frame = 1; frame <= 1859; frame = add16(frame, 1)) {
    stepAirCountdown(core, 0);
    if (frame === 300) airAt300 = core.playerAirLeft(0);
    if (frame === 600) airAt600 = core.playerAirLeft(0);
    if (frame === 900) airAt900 = core.playerAirLeft(0);
    if (frame === 1080) airAt1080 = core.playerAirLeft(0);

    const digit = core.drownCountdownNumber;
    if (digit >= 0 && observedDigits[observedDigits.length - 1] !== digit) {
      observedDigits.push(digit);
    }
  }

  assert.equal(airAt300, 25);
  assert.equal(airAt600, 20);
  assert.equal(airAt900, 15);
  assert.equal(airAt1080, 12);
  assert.deepEqual(observedDigits, [5, 4, 3, 2, 1, 0]);
  assert.equal(core.playerAirLeft(0), 0);
  assert.equal(core.playerRoutine(0), 2);

  // Frame 1860: air === 0 underflows -> Sonic_Drowned
  stepAirCountdown(core, 0);
  assert.equal(core.playerRoutine(0), 8);
  assert.equal(core.drownSubPhase, 1);
  assert.equal(core.routineTimer, 120);
  assert.equal(core.playerAnim(0), 0x17);
  assert.equal(core.playerObjectControl(0), 0x81);
  assert.equal(core.playerXVel(0), 0);
  assert.equal(core.playerYVel(0), 0);
  assert.equal(core.playerGroundVel(0), 0);
  assert.equal(core.deathSfxKind, 3);

  // Sink for 120 frames with +$0010 gravity -> life decrements and restartLevelFlag = 1
  const yAtDrown = core.playerYPos(0);
  for (let f = 0; f < 120; f = add16(f, 1)) {
    stepPlayerFrame(core, 0, floorTerrain, 0);
  }
  assert.equal(core.playerYPos(0) > yAtDrown, true);
  assert.equal(core.drownSubPhase, 0);
  assert.equal(core.lifeCount, 2);
  assert.equal(core.restartLevelFlag, 1);
});
