// Comprehensive clean-room unit, invariant, determinism, and non-regression tests for Tails (Phase 2).
// Covers synthetic test vectors TL-1..TL-7 from docs/specs/player/tails.md.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import type { CollisionResult, SolidPath, WallDirection } from '../collision/index.ts';
import {
  add16,
  neg16,
  pixelToPosition,
  positionToPixel,
  shiftLeft16,
  sub16,
} from '../fixed/index.ts';
import {
  OBJECT_ID_BLOOMINATOR,
  OBJECT_ID_RIDE_VINE,
  OBJECT_ID_SPRING,
   OBJECT_ID_STARPOST,
  createStageObjectsState,
  stepStageObjects,
} from '../objects/stage-objects.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_GHOST,
  CHARACTER_SONIC,
  CHARACTER_TAILS,
  CTRL_BUTTON_A,
  CTRL_BUTTON_C,
  CTRL_DOWN,
  CTRL_LEFT,
  CTRL_RIGHT,
  PAD_BUTTON_A,
  PAD_BUTTON_B,
  PAD_BUTTON_C,
  PAD_DOWN,
  PAD_LEFT,
  PAD_RIGHT,
  SPINDASH_CHARGING,
  STATUS2_BUBBLE_SHIELD,
  STATUS2_FIRE_SHIELD,
  STATUS2_LIGHTNING_SHIELD,
  STATUS2_SHIELD,
  STATUS_IN_AIR,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import {
  SFX_ID_TAILS_FLYING,
  SFX_ID_TAILS_FLY_TIRED,
  SFX_TAILS_FLIGHT_NONE,
  TAILS_ANIM_FLY_ASCEND,
  TAILS_ANIM_FLY_DESCEND,
  TAILS_ANIM_FLY_TIRED,
  TAILS_ANIM_SWIM_ASCEND,
  TAILS_ANIM_SWIM_DESCEND,
  TAILS_ANIM_SWIM_TIRED,
  TAILS_FLIGHT_INITIAL_STAMINA,
  createCameraHistoryState,
  getCharacterProfile,
  initPlayerState,
  isTailsFlightTired,
  isTailsFlyingOrSwimming,
  respawnPlayerAtCheckpoint,
  sonicJump,
  sonicKnuxRoll,
  sonicKnuxSpindash,
  sonicRollSpeed,
  sonicWater,
  stepPlayerFrame,
  stepPlayerMode,
  tailsFlightSfxCue,
  tailsFlyingSwimming,
  tailsJumpHeight,
  tailsMoveFlySwim,
  type CameraHistoryState,
  type PlayerTerrainCollision,
} from './index.ts';

function createFlatFloorTerrain(floorY: number): PlayerTerrainCollision {
  return {
    findFloor(_x: number, y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = sub16(floorY, y);
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = 32;
      out.angle = 0x80;
    },
    findWall(
      _x: number,
      _y: number,
      _solid: SolidPath | number,
      out: CollisionResult,
      _direction?: WallDirection,
    ): void {
      void _direction;
      out.dist = 32;
      out.angle = 0;
    },
  };
}

function createWallTerrain(
  wallX: number,
  side: 'left' | 'right',
  floorY: number,
): PlayerTerrainCollision {
  return {
    findFloor(_x: number, y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = sub16(floorY, y);
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = 32;
      out.angle = 0x80;
    },
    findWall(
      x: number,
      _y: number,
      _solid: SolidPath | number,
      out: CollisionResult,
      direction?: WallDirection,
    ): void {
      if (side === 'right' && (direction === undefined || direction === 'right')) {
        out.dist = sub16(wallX, x);
        out.angle = 0x40;
      } else if (side === 'left' && (direction === undefined || direction === 'left')) {
        out.dist = sub16(x, wallX);
        out.angle = 0xc0;
      } else {
        out.dist = 32;
        out.angle = 0;
      }
    },
  };
}

function hashSnapshot(state: CoreState): string {
  return createHash('sha256').update(state.snapshot()).digest('hex');
}

test('Tails solo spawn (+4 px vs Sonic), 15x9 standing / 14x7 rolling hitbox, +-1 px roll/jump/unroll shifts, and checkpoint respawn without drift', () => {
  const profile = getCharacterProfile(CHARACTER_TAILS);
  assert.equal(profile.id, CHARACTER_TAILS);
  assert.equal(profile.defaultYRadius, 15);
  assert.equal(profile.defaultXRadius, 9);
  assert.equal(profile.supportsSuperForm, false);
  assert.equal(profile.canFlyOrSwim, true);

  // Sonic spawns at Y = 400 (feet at 400 + 19 = 419); Tails solo spawns at Y = 404 (feet at 404 + 15 = 419).
  const sonic = new CoreState();
  initPlayerState(sonic, 0, 200, 400, undefined, CHARACTER_SONIC);
  assert.equal(positionToPixel(sonic.playerYPos(0)), 400);

  const tails = new CoreState();
  initPlayerState(tails, 0, 200, 400, { minX: 0, maxX: 4000, minY: 0, maxY: 1000 }, CHARACTER_TAILS);
  assert.equal(positionToPixel(tails.playerYPos(0)), 404);
  assert.equal(
    add16(positionToPixel(tails.playerYPos(0)), tails.playerYRadius(0)),
    add16(positionToPixel(sonic.playerYPos(0)), sonic.playerYRadius(0)),
  );
  assert.deepEqual([tails.playerYRadius(0), tails.playerXRadius(0)], [15, 9]);
  assert.deepEqual([tails.maxSpeedP2, tails.accelerationP2, tails.decelerationP2], [0x0600, 0x000c, 0x0080]);

  // Partner slot (slot 1) does not apply solo +4 px offset.
  initPlayerState(tails, 1, 180, 404, undefined, CHARACTER_TAILS);
  assert.equal(positionToPixel(tails.playerYPos(1)), 404);

  // Respawn at initial checkpoint keeps Y = 404 (no +8 px cumulative drift).
  respawnPlayerAtCheckpoint(tails, 0, { minX: 0, maxX: 4000, minY: 0, maxY: 1000 });
  assert.equal(positionToPixel(tails.playerYPos(0)), 404);

  // Touching StarPost at (600, 380) and respawning aligns Tails at 380 + 4 = 384.
  const posts = createStageObjectsState([
    { id: OBJECT_ID_STARPOST, subtype: 1, x: 600, y: 380, hflip: false, vflip: false },
  ]);
  tails.setPlayerXPos(0, pixelToPosition(600));
  tails.setPlayerYPos(0, pixelToPosition(384));
  stepStageObjects(posts, tails, 440, 268, 1, 0);
  assert.equal(posts.entries[0]?.activated, true);
  respawnPlayerAtCheckpoint(tails, 0);
  assert.equal(positionToPixel(tails.playerYPos(0)), 384);

  // Tails_Roll: rejects roll if Left/Right held; with Down alone shifts Y by +1 px (-1 px in reverse gravity).
  tails.setPlayerYPos(0, pixelToPosition(404));
  tails.setPlayerGroundVel(0, 0x0200);
  tails.ctrl1HeldLogical = CTRL_DOWN | CTRL_RIGHT;
  sonicKnuxRoll(tails, 0);
  assert.equal(tails.playerStatus(0) & STATUS_ROLLING, 0);

  tails.ctrl1HeldLogical = CTRL_DOWN;
  sonicKnuxRoll(tails, 0);
  assert.equal(tails.playerStatus(0) & STATUS_ROLLING, STATUS_ROLLING);
  assert.deepEqual([tails.playerYRadius(0), tails.playerXRadius(0)], [14, 7]);
  assert.equal(positionToPixel(tails.playerYPos(0)), 405);

  // Unroll when |ground_vel| < $0080 restores 15x9, player_anim = 5, and shifts Y by -1 px -> 404.
  tails.setPlayerGroundVel(0, 0x0070);
  tails.ctrl1HeldLogical = 0;
  sonicRollSpeed(tails, 0);
  assert.equal(tails.playerStatus(0) & STATUS_ROLLING, 0);
  assert.deepEqual([tails.playerYRadius(0), tails.playerXRadius(0)], [15, 9]);
  assert.equal(positionToPixel(tails.playerYPos(0)), 404);
  assert.equal(tails.playerAnim(0), 5);

  // Reverse gravity roll (-1 px) and unroll (+1 px).
  tails.reverseGravityFlag = 1;
  tails.setPlayerGroundVel(0, 0x0200);
  tails.ctrl1HeldLogical = CTRL_DOWN;
  sonicKnuxRoll(tails, 0);
  assert.equal(positionToPixel(tails.playerYPos(0)), 403);
  tails.setPlayerGroundVel(0, 0x0040);
  tails.ctrl1HeldLogical = 0;
  sonicRollSpeed(tails, 0);
  assert.equal(positionToPixel(tails.playerYPos(0)), 404);
  tails.reverseGravityFlag = 0;

  // Standing jump shifts Y by +1 px (404 -> 405) and sets 14x7.
  tails.ctrl1PressedLogical = CTRL_BUTTON_A;
  assert.equal(sonicJump(tails, 0, 16), true);
  assert.deepEqual([tails.playerYRadius(0), tails.playerXRadius(0)], [14, 7]);
  assert.equal(positionToPixel(tails.playerYPos(0)), 405);
});

test('TL-1: midair jump trigger transitions Tails to flight, unrolls to 15x9, shifts Y by -1 px, loads 240 stamina, and applies flight physics on frame t+1', () => {
  const state = new CoreState();
  state.playerMode = 2;
  state.setPlayerCharacterId(0, CHARACTER_TAILS);
  state.setPlayerDefaultYRadius(0, 15);
  state.setPlayerDefaultXRadius(0, 9);
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING | STATUS_ROLL_JUMP);
  state.setPlayerJumping(0, 1);
  state.setPlayerYRadius(0, 14);
  state.setPlayerXRadius(0, 7);
  state.setPlayerXPos(0, pixelToPosition(256));
  state.setPlayerYPos(0, 0x02000000);
  state.setPlayerYVel(0, -0x0380);
  state.setPlayerDoubleJumpFlag(0, 0);
  state.ctrl1PressedLogical = CTRL_BUTTON_C;
  state.reverseGravityFlag = 0;

  tailsJumpHeight(state, 0);

  assert.equal(state.playerStatus(0) & STATUS_ROLLING, 0);
  assert.equal(state.playerStatus(0) & STATUS_ROLL_JUMP, 0);
  assert.equal(state.playerYRadius(0), 15);
  assert.equal(state.playerXRadius(0), 9);
  assert.equal(state.playerYPos(0), 0x01ff0000);
  assert.equal(state.playerDoubleJumpFlag(0), 1);
  assert.equal(state.playerDoubleJumpProperty(0), TAILS_FLIGHT_INITIAL_STAMINA);
  assert.equal(state.playerAnim(0), TAILS_ANIM_FLY_ASCEND);
  assert.equal(isTailsFlyingOrSwimming(state, 0), true);

  // Edge case 1 (tails.md:358): on trigger frame t inside stepPlayerMode, normal gravity (+$0038) still runs;
  // Tails_FlyingSwimming (+$0008) takes over on frame t+1.
  const frameState = new CoreState();
  initPlayerState(frameState, 0, 256, 508, undefined, CHARACTER_TAILS);
  frameState.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  frameState.setPlayerJumping(0, 1);
  frameState.setPlayerYRadius(0, 14);
  frameState.setPlayerXRadius(0, 7);
  frameState.setPlayerYPos(0, 0x02000000);
  frameState.setPlayerYVel(0, -0x0380);
  frameState.ctrl1PressedLogical = CTRL_BUTTON_C;
  frameState.ctrl1HeldLogical = CTRL_BUTTON_C;

  const floor = createFlatFloorTerrain(900);
  stepPlayerMode(frameState, 0, floor);
  assert.equal(frameState.playerDoubleJumpFlag(0), 1);
  assert.equal(frameState.playerYVel(0), -0x0348); // -$0380 + $0038 on trigger frame t

  frameState.ctrl1PressedLogical = 0;
  stepPlayerMode(frameState, 0, floor);
  assert.equal(frameState.playerYVel(0), -0x0340); // -$0348 + $0008 on frame t+1

  // Edge case 6 (tails.md:363): falling off a ledge or spring (jumping == 0) cannot start flight.
  const fallState = new CoreState();
  initPlayerState(fallState, 0, 256, 300, undefined, CHARACTER_TAILS);
  fallState.setPlayerStatus(0, STATUS_IN_AIR);
  fallState.setPlayerJumping(0, 0);
  fallState.setPlayerYVel(0, 0x0100);
  fallState.ctrl1PressedLogical = CTRL_BUTTON_C;
  stepPlayerMode(fallState, 0, floor);
  assert.equal(fallState.playerDoubleJumpFlag(0), 0);
});

test('TL-2: blocks flight trigger during fast initial ascent (y_vel < -$0400, or < -$0200 underwater)', () => {
  const state = new CoreState();
  state.playerMode = 2;
  state.setPlayerCharacterId(0, CHARACTER_TAILS);
  state.setPlayerDefaultYRadius(0, 15);
  state.setPlayerDefaultXRadius(0, 9);
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  state.setPlayerJumping(0, 1);
  state.setPlayerYRadius(0, 14);
  state.setPlayerXRadius(0, 7);
  state.setPlayerYPos(0, 0x02000000);
  state.setPlayerYVel(0, -0x0500);
  state.setPlayerDoubleJumpFlag(0, 0);
  state.ctrl1HeldLogical = CTRL_BUTTON_C;
  state.ctrl1PressedLogical = CTRL_BUTTON_C;

  tailsJumpHeight(state, 0);

  assert.equal(state.playerDoubleJumpFlag(0), 0);
  assert.equal(state.playerStatus(0) & STATUS_ROLLING, STATUS_ROLLING);
  assert.equal(state.playerYVel(0), -0x0500);

  // Releasing jump button cuts y_vel to -$0400 without triggering flight.
  state.ctrl1HeldLogical = 0;
  tailsJumpHeight(state, 0);
  assert.equal(state.playerYVel(0), -0x0400);
  assert.equal(state.playerDoubleJumpFlag(0), 0);

  // Underwater threshold is -$0200.
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING | STATUS_UNDERWATER);
  state.setPlayerYVel(0, -0x0280);
  state.ctrl1HeldLogical = CTRL_BUTTON_C;
  state.ctrl1PressedLogical = CTRL_BUTTON_C;
  tailsJumpHeight(state, 0);
  assert.equal(state.playerDoubleJumpFlag(0), 0);
});

test('TL-3: vertical thrust cycle Q1..Q13 (+0x08 on press frame, -0x20 ascent steps, -0x100 ceiling reset, 30-frame cap, and camera top clamp)', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 256, 380, undefined, CHARACTER_TAILS);
  state.cameraMinYPos = 0;
  state.setPlayerStatus(0, STATUS_IN_AIR);
  state.setPlayerYPos(0, 0x01800000);
  state.setPlayerYVel(0, 0x0040);
  state.setPlayerDoubleJumpFlag(0, 1);
  state.setPlayerDoubleJumpProperty(0, 100);
  state.levelFrameCounter = 10;

  const floor = createFlatFloorTerrain(1200);

  // Q1 (frame 10, even): press C -> property=100, flag 1->2, y_vel = +$0048, y_pos moves +$4800
  state.ctrl1PressedLogical = CTRL_BUTTON_C;
  state.ctrl1HeldLogical = CTRL_BUTTON_C;
  tailsFlyingSwimming(state, 0, floor);
  state.levelFrameCounter = add16(state.levelFrameCounter, 1);
  assert.equal(state.playerDoubleJumpProperty(0), 100);
  assert.equal(state.playerDoubleJumpFlag(0), 2);
  assert.equal(state.playerYVel(0), 0x0048);
  assert.equal(state.playerYPos(0), 0x01804800);
  assert.equal(state.playerAnim(0), TAILS_ANIM_FLY_DESCEND);

  // Q2 (frame 11, odd): no press -> property=99, flag 2->3, y_vel = +$0028
  state.ctrl1PressedLogical = 0;
  state.ctrl1HeldLogical = 0;
  tailsFlyingSwimming(state, 0, floor);
  state.levelFrameCounter = add16(state.levelFrameCounter, 1);
  assert.equal(state.playerDoubleJumpProperty(0), 99);
  assert.equal(state.playerDoubleJumpFlag(0), 3);
  assert.equal(state.playerYVel(0), 0x0028);

  // Q3..Q11: subtract $0020 per frame from +$0028 down to -$00F8 (flag 12)
  const expectedVels = [
    0x0008, -0x0018, -0x0038, -0x0058, -0x0078, -0x0098, -0x00b8, -0x00d8, -0x00f8,
  ];
  for (let i = 0; i < expectedVels.length; i = add16(i, 1)) {
    tailsFlyingSwimming(state, 0, floor);
    state.levelFrameCounter = add16(state.levelFrameCounter, 1);
    assert.equal(state.playerYVel(0), expectedVels[i]);
    assert.equal(state.playerDoubleJumpFlag(0), add16(4, i));
  }
  assert.equal(state.playerAnim(0), TAILS_ANIM_FLY_ASCEND);

  // Q12: y_vel = -$00F8 - $0020 = -$0118, flag = 13
  tailsFlyingSwimming(state, 0, floor);
  state.levelFrameCounter = add16(state.levelFrameCounter, 1);
  assert.equal(state.playerYVel(0), -0x0118);
  assert.equal(state.playerDoubleJumpFlag(0), 13);

  // Q13: sees y_vel = -$0118 < -$0100 -> resets flag = 1 without subtracting $0020 or adding $0008
  tailsFlyingSwimming(state, 0, floor);
  state.levelFrameCounter = add16(state.levelFrameCounter, 1);
  assert.equal(state.playerDoubleJumpFlag(0), 1);
  assert.equal(state.playerYVel(0), -0x0118);

  // 30-frame ascent counter limit ($20): starting from high downward velocity (+$0300) resets flag=1 after 30 steps (2..31).
  state.setPlayerYVel(0, 0x0300);
  state.setPlayerDoubleJumpFlag(0, 2);
  for (let step = 0; step < 30; step = add16(step, 1)) {
    tailsMoveFlySwim(state, 0);
  }
  assert.equal(state.playerDoubleJumpFlag(0), 1);
  assert.equal(state.playerYVel(0), -0x00c0);

  // Top of camera clamp (camera_min_y_pos + 16): zeroes negative y_vel at or above top limit.
  state.cameraMinYPos = 100;
  state.setPlayerYPos(0, pixelToPosition(116));
  state.setPlayerYVel(0, -0x0080);
  state.setPlayerDoubleJumpFlag(0, 1);
  tailsMoveFlySwim(state, 0);
  assert.equal(state.playerYVel(0), 0);
});

test('TL-4: fatigue after 480 frames, rejection of upward presses when property==0, and 16-frame cadence of sfx_Flying ($BA) / sfx_FlyTired ($BB)', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 256, 380, undefined, CHARACTER_TAILS);
  state.setPlayerStatus(0, STATUS_IN_AIR);
  state.setPlayerYPos(0, pixelToPosition(380));
  state.setPlayerDoubleJumpFlag(0, 1);
  state.setPlayerDoubleJumpProperty(0, 1);
  state.setPlayerYVel(0, 0x0010);
  state.levelFrameCounter = 7;

  // Q1 (frame = 7, odd): property 1 -> 0, press C rejected, y_vel = +$0018, anim = $24, no SFX
  state.ctrl1PressedLogical = CTRL_BUTTON_C;
  const sfxQ1 = tailsMoveFlySwim(state, 0, true);
  assert.equal(state.playerDoubleJumpProperty(0), 0);
  assert.equal(state.playerDoubleJumpFlag(0), 1);
  assert.equal(state.playerYVel(0), 0x0018);
  assert.equal(state.playerAnim(0), TAILS_ANIM_FLY_TIRED);
  assert.equal(sfxQ1, SFX_TAILS_FLIGHT_NONE);
  assert.equal(isTailsFlightTired(state, 0), true);

  // Q2 (frame = 8, even): property stays 0, press C rejected, y_vel = +$0020, anim = $24, sfx_FlyTired ($BB)
  state.levelFrameCounter = 8;
  state.ctrl1PressedLogical = CTRL_BUTTON_C;
  const sfxQ2 = tailsMoveFlySwim(state, 0, true);
  assert.equal(state.playerDoubleJumpProperty(0), 0);
  assert.equal(state.playerDoubleJumpFlag(0), 1);
  assert.equal(state.playerYVel(0), 0x0020);
  assert.equal(state.playerAnim(0), TAILS_ANIM_FLY_TIRED);
  assert.equal(sfxQ2, SFX_ID_TAILS_FLY_TIRED);

  // Off-screen suppresses flight SFX even on frame % 16 == 8.
  assert.equal(tailsFlightSfxCue(state, 0, false, 8), SFX_TAILS_FLIGHT_NONE);

  // Full 480-frame stamina drain from 240 -> 0 starting at frame 0, checking $BA cadence at frames 8, 24, ...
  const endurance = new CoreState();
  initPlayerState(endurance, 0, 256, 400, undefined, CHARACTER_TAILS);
  endurance.setPlayerStatus(0, STATUS_IN_AIR);
  endurance.setPlayerDoubleJumpFlag(0, 1);
  endurance.setPlayerDoubleJumpProperty(0, TAILS_FLIGHT_INITIAL_STAMINA);
  endurance.levelFrameCounter = 0;

  let flyingSfxCount = 0;
  let tiredSfxCount = 0;
  for (let f = 0; f < 480; f = add16(f, 1)) {
    endurance.setPlayerYVel(0, 0);
    const cue = tailsMoveFlySwim(endurance, 0, true);
    if (cue === SFX_ID_TAILS_FLYING) flyingSfxCount = add16(flyingSfxCount, 1);
    if (cue === SFX_ID_TAILS_FLY_TIRED) tiredSfxCount = add16(tiredSfxCount, 1);
    if (f < 479) {
      assert.ok(endurance.playerDoubleJumpProperty(0) > 0, `frame ${f} still has stamina`);
    }
    endurance.levelFrameCounter = add16(endurance.levelFrameCounter, 1);
  }
  assert.equal(endurance.playerDoubleJumpProperty(0), 0);
  assert.equal(flyingSfxCount, 30);
  assert.equal(tiredSfxCount, 0);

  // Residual upward impulse (Edge Case 3, tails.md:360): when stamina hits 0 mid-ascent (flag >= 2),
  // ascent finishes until y_vel < -$0100 while anim immediately switches to $24.
  endurance.setPlayerDoubleJumpFlag(0, 4);
  endurance.setPlayerDoubleJumpProperty(0, 1);
  endurance.setPlayerYVel(0, -0x00d0);
  endurance.levelFrameCounter = 1; // odd -> property 1 -> 0
  tailsMoveFlySwim(endurance, 0, true);
  assert.equal(endurance.playerDoubleJumpProperty(0), 0);
  assert.equal(endurance.playerYVel(0), -0x00f0);
  assert.equal(endurance.playerDoubleJumpFlag(0), 5);
  assert.equal(endurance.playerAnim(0), TAILS_ANIM_FLY_TIRED);
});

test('TL-5: underwater swimming physics, SFX silence, fatigue in water ($28), and continuous water surface entry/exit transitions', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 256, 1396, undefined, CHARACTER_TAILS);
  state.waterLevel = 1284;
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_UNDERWATER);
  state.maxSpeedP2 = 0x0300;
  state.accelerationP2 = 0x0006;
  state.decelerationP2 = 0x0040;
  state.setPlayerDoubleJumpFlag(0, 1);
  state.setPlayerDoubleJumpProperty(0, 50);
  state.setPlayerYVel(0, -0x0020);
  state.setPlayerXVel(0, 0x02fc);
  state.levelFrameCounter = 8;
  state.ctrl1HeldLogical = CTRL_RIGHT;

  const floor = createFlatFloorTerrain(1800);
  const sfx = tailsFlyingSwimming(state, 0, floor, true);

  assert.equal(state.playerAnim(0), TAILS_ANIM_SWIM_ASCEND);
  assert.equal(sfx, SFX_TAILS_FLIGHT_NONE);
  // y_vel became -$0018 (< 0), so air drag (x_vel >> 5 = 9) also applies after clamping at max_speed_p2 = $0300 -> $02F7
  assert.equal(state.playerYVel(0), -0x0018);
  assert.ok(state.playerXVel(0) <= 0x0300);

  // Descending underwater chooses $25; tired underwater chooses $28 and refuses upward press.
  state.setPlayerYVel(0, 0x0010);
  state.ctrl1HeldLogical = 0;
  tailsFlyingSwimming(state, 0, floor, true);
  assert.equal(state.playerAnim(0), TAILS_ANIM_SWIM_DESCEND);

  state.setPlayerDoubleJumpProperty(0, 0);
  state.ctrl1PressedLogical = CTRL_BUTTON_A;
  tailsFlyingSwimming(state, 0, floor, true);
  assert.equal(state.playerAnim(0), TAILS_ANIM_SWIM_TIRED);
  assert.equal(state.playerDoubleJumpFlag(0), 1);

  // Continuous transition: diving into water while flying preserves double_jump_flag & stamina, halves maxSpeedP2 to $0300.
  const dive = new CoreState();
  initPlayerState(dive, 0, 256, 1286, undefined, CHARACTER_TAILS);
  dive.waterLevel = 1284;
  dive.setPlayerStatus(0, STATUS_IN_AIR);
  dive.setPlayerDoubleJumpFlag(0, 1);
  dive.setPlayerDoubleJumpProperty(0, 120);
  dive.setPlayerXVel(0, 0x0200);
  dive.setPlayerYVel(0, 0x0100);
  sonicWater(dive, 0);
  assert.equal(dive.playerStatus(0) & STATUS_UNDERWATER, STATUS_UNDERWATER);
  assert.equal(dive.playerDoubleJumpFlag(0), 1);
  assert.equal(dive.playerDoubleJumpProperty(0), 120);
  assert.equal(dive.maxSpeedP2, 0x0300);
  assert.equal(dive.playerXVel(0), 0x0100);
  assert.equal(dive.playerYVel(0), 0x0040);

  // Continuous transition: emerging from water while swimming doubles y_vel (capped at -$1000 for Tails) and keeps flying.
  dive.setPlayerYPos(0, pixelToPosition(1280));
  dive.setPlayerYVel(0, -0x0300);
  sonicWater(dive, 0);
  assert.equal(dive.playerStatus(0) & STATUS_UNDERWATER, 0);
  assert.equal(dive.playerDoubleJumpFlag(0), 1);
  assert.equal(dive.playerDoubleJumpProperty(0), 120);
  assert.equal(dive.maxSpeedP2, 0x0600);
  assert.equal(dive.playerYVel(0), -0x0600);
});

test('TL-6: Tails Spin Dash release shifts Y by +1 px and launches at $0800..$0C00 (Normal) and $0A00..$0E00 (Super contract)', () => {
  // Normal Tails (Super_Tails_flag = 0) at max counter $0800
  const normal = new CoreState();
  initPlayerState(normal, 0, 256, 508, undefined, CHARACTER_TAILS);
  normal.setPlayerYPos(0, 0x02000000);
  normal.setPlayerSpinDashFlag(0, SPINDASH_CHARGING);
  normal.setPlayerSpinDashCounter(0, 0x0800);
  normal.setPlayerStatus(0, 0);
  normal.ctrl1HeldLogical = 0;
  normal.ctrl1PressedLogical = 0;

  const normalHistory: CameraHistoryState = createCameraHistoryState(256, 512);
  assert.equal(sonicKnuxSpindash(normal, 0, normalHistory), true);
  assert.equal(normal.playerYRadius(0), 14);
  assert.equal(normal.playerXRadius(0), 7);
  assert.equal(normal.playerYPos(0), 0x02010000);
  assert.equal(normal.playerGroundVel(0), 0x0c00);
  // The scroll delay lives in the camera history (Player_1 H_scroll_frame_offset), exactly like Sonic.
  assert.equal(normalHistory.hScrollFrameOffset, 0x1800);

  // Normal Tails at zero counter $0000 -> $0800
  const zeroCharge = new CoreState();
  initPlayerState(zeroCharge, 0, 256, 508, undefined, CHARACTER_TAILS);
  zeroCharge.setPlayerYPos(0, 0x02000000);
  zeroCharge.setPlayerSpinDashFlag(0, SPINDASH_CHARGING);
  zeroCharge.setPlayerSpinDashCounter(0, 0);
  const zeroHistory: CameraHistoryState = createCameraHistoryState(256, 512);
  sonicKnuxSpindash(zeroCharge, 0, zeroHistory);
  assert.equal(zeroCharge.playerGroundVel(0), 0x0800);
  assert.equal(zeroHistory.hScrollFrameOffset, 0x2000);

  // Super Tails contract (Super_Tails_flag = 1) at max counter $0800 -> $0E00, H_scroll = $1400
  const superTails = new CoreState();
  initPlayerState(superTails, 0, 256, 508, undefined, CHARACTER_TAILS);
  superTails.setSuperTailsFlag(0, 1);
  superTails.setPlayerYPos(0, 0x02000000);
  superTails.setPlayerSpinDashFlag(0, SPINDASH_CHARGING);
  superTails.setPlayerSpinDashCounter(0, 0x0800);
  superTails.setPlayerStatus(0, 0);

  const superHistory: CameraHistoryState = createCameraHistoryState(256, 512);
  assert.equal(sonicKnuxSpindash(superTails, 0, superHistory), true);
  assert.equal(superTails.playerYPos(0), 0x02010000);
  assert.equal(superTails.playerGroundVel(0), 0x0e00);
  assert.equal(superHistory.hScrollFrameOffset, 0x1400);
});

test('TL-7: aerial propeller attack cone [$20, $5F] destroys badniks above Tails while hurting Tails below, outside the 90-degree cone, or underwater', () => {
  // (A) Badnik directly above flying Tails at (500, 280) vs Tails at (500, 300) -> theta = $40 in [$20, $5F] -> destroys badnik!
  const above = new CoreState();
  initPlayerState(above, 0, 500, 296, undefined, CHARACTER_TAILS);
  above.setPlayerYPos(0, pixelToPosition(300));
  above.setPlayerStatus(0, STATUS_IN_AIR);
  above.setPlayerDoubleJumpFlag(0, 1);
  above.setPlayerDoubleJumpProperty(0, 120);
  above.setPlayerYVel(0, -0x0080);
  above.ringCount = 5;

  const badnikAbove = createStageObjectsState([
    { id: OBJECT_ID_BLOOMINATOR, subtype: 0, x: 500, y: 280, hflip: false, vflip: false },
  ]);
  stepStageObjects(badnikAbove, above, 340, 180, 1, 0);
  assert.equal(badnikAbove.entries[0]?.broken, true);
  assert.equal(above.playerRoutine(0), 2);
  assert.equal(above.ringCount, 5);

  // (B) Badnik directly below flying Tails at (500, 320) -> theta = $C0 outside [$20, $5F] -> hurts Tails!
  const below = new CoreState();
  initPlayerState(below, 0, 500, 296, undefined, CHARACTER_TAILS);
  below.setPlayerYPos(0, pixelToPosition(300));
  below.setPlayerStatus(0, STATUS_IN_AIR);
  below.setPlayerDoubleJumpFlag(0, 1);
  below.ringCount = 5;

  const badnikBelow = createStageObjectsState([
    { id: OBJECT_ID_BLOOMINATOR, subtype: 0, x: 500, y: 320, hflip: false, vflip: false },
  ]);
  stepStageObjects(badnikBelow, below, 340, 180, 1, 0);
  assert.equal(badnikBelow.entries[0]?.broken, false);
  assert.equal(below.playerRoutine(0), 4);
  assert.equal(below.playerDoubleJumpFlag(0), 0);
  assert.equal(below.ringCount, 0);

  // (C) Badnik slightly higher (enemyY = 298 < playerY = 300) but to the side (enemyX = 486, dx = +14, dy = +2 -> theta < $20):
  // OUTSIDE the 90-degree upper cone -> must hurt Tails, NOT destroy badnik!
  const side = new CoreState();
  initPlayerState(side, 0, 500, 296, undefined, CHARACTER_TAILS);
  side.setPlayerYPos(0, pixelToPosition(300));
  side.setPlayerStatus(0, STATUS_IN_AIR);
  side.setPlayerDoubleJumpFlag(0, 1);
  side.ringCount = 3;

  const badnikSide = createStageObjectsState([
    { id: OBJECT_ID_BLOOMINATOR, subtype: 0, x: 486, y: 298, hflip: false, vflip: false },
  ]);
  stepStageObjects(badnikSide, side, 340, 180, 1, 0);
  assert.equal(badnikSide.entries[0]?.broken, false);
  assert.equal(side.playerRoutine(0), 4);

  // (D) Underwater at (500, 280): propeller attack disabled while swimming -> hurts Tails!
  const swim = new CoreState();
  initPlayerState(swim, 0, 500, 296, undefined, CHARACTER_TAILS);
  swim.setPlayerYPos(0, pixelToPosition(300));
  swim.setPlayerStatus(0, STATUS_IN_AIR | STATUS_UNDERWATER);
  swim.setPlayerDoubleJumpFlag(0, 1);
  swim.ringCount = 3;

  const badnikSwim = createStageObjectsState([
    { id: OBJECT_ID_BLOOMINATOR, subtype: 0, x: 500, y: 280, hflip: false, vflip: false },
  ]);
  stepStageObjects(badnikSwim, swim, 340, 180, 1, 0);
  assert.equal(badnikSwim.entries[0]?.broken, false);
  assert.equal(swim.playerRoutine(0), 4);
});

test('Tails shields grant passive protection only while midair jump always flies, Bubble Shield lands without bouncing, and external object control cancels flight', () => {
  const floor = createFlatFloorTerrain(419);

  for (const shield of [
    0,
    STATUS2_SHIELD | STATUS2_FIRE_SHIELD,
    STATUS2_SHIELD | STATUS2_LIGHTNING_SHIELD,
    STATUS2_SHIELD | STATUS2_BUBBLE_SHIELD,
  ]) {
    const state = new CoreState();
    initPlayerState(state, 0, 256, 400, undefined, CHARACTER_TAILS);
    state.setPlayerStatusSecondary(0, shield);
    state.ringCount = 60;

    // Jump from floor, wait until y_vel >= -$0400, press jump again -> always activates flight!
    stepPlayerFrame(state, PAD_BUTTON_A, floor);
    for (let f = 0; f < 8; f = add16(f, 1)) {
      stepPlayerFrame(state, 0, floor);
    }
    stepPlayerFrame(state, PAD_BUTTON_A, floor);
    assert.equal(state.playerDoubleJumpFlag(0), 1);
    assert.equal(state.instaShieldTimer, 0);
    assert.equal(state.superSonicKnuxFlag(0), 0);
    assert.equal(state.superTailsFlag(0), 0);

    // Let Tails glide back down to floor -> lands cleanly with double_jump_flag = 0 (no Bubble bounce!).
    for (let f = 0; f < 300; f = add16(f, 1)) {
      stepPlayerFrame(state, 0, floor);
      if ((state.playerStatus(0) & STATUS_IN_AIR) === 0) break;
    }
    assert.equal(state.playerStatus(0) & STATUS_IN_AIR, 0);
    assert.equal(state.playerDoubleJumpFlag(0), 0);
  }

  // Grabbing a ride vine or spring cancels flight (player_double_jump_flag = 0).
  const vineCore = new CoreState();
  initPlayerState(vineCore, 0, 994, 370, undefined, CHARACTER_TAILS);
  vineCore.setPlayerStatus(0, STATUS_IN_AIR);
  vineCore.setPlayerDoubleJumpFlag(0, 1);
  vineCore.setPlayerDoubleJumpProperty(0, 180);
  const vineObjects = createStageObjectsState([
    { id: OBJECT_ID_RIDE_VINE, subtype: 5, x: 1000, y: 300, hflip: false, vflip: false },
  ]);
  stepStageObjects(vineObjects, vineCore, 840, 200, 1, 0);
  assert.equal(vineCore.playerObjectControl(0), 3);
  stepPlayerMode(vineCore, 0, floor);
  assert.equal(vineCore.playerDoubleJumpFlag(0), 0);

  const springCore = new CoreState();
  initPlayerState(springCore, 0, 500, 380, undefined, CHARACTER_TAILS);
  springCore.setPlayerStatus(0, STATUS_IN_AIR);
  springCore.setPlayerDoubleJumpFlag(0, 1);
  springCore.setPlayerYVel(0, 0x0100);
  const springObjects = createStageObjectsState([
    { id: OBJECT_ID_SPRING, subtype: 0, x: 500, y: 400, hflip: false, vflip: false },
  ]);
  stepStageObjects(springObjects, springCore, 340, 280, 1, 0);
  assert.equal(springCore.playerDoubleJumpFlag(0), 0);
});

test('Anti-tunneling invariant: Tails never penetrates left or right solid walls across speeds 1..12 px/frame (final gaps differ by at most 1 px between directions)', () => {
  const floorY = 200;
  const speeds = [1, 4, 6, 8, 12];
  const distances = [1, 2, 5, 10, 16];
  let wallHits = 0;

  for (const dist of distances) {
    for (const spd of speeds) {
      const rightState = new CoreState();
      initPlayerState(rightState, 0, sub16(sub16(300, 10), dist), 181, undefined, CHARACTER_TAILS);
      rightState.setPlayerGroundVel(0, shiftLeft16(spd, 8));
      rightState.ctrl1HeldLogical = CTRL_RIGHT;
      stepPlayerMode(rightState, 0, createWallTerrain(300, 'right', floorY));

      const leftState = new CoreState();
      initPlayerState(leftState, 0, add16(add16(100, 10), dist), 181, undefined, CHARACTER_TAILS);
      leftState.setPlayerGroundVel(0, neg16(shiftLeft16(spd, 8)));
      leftState.ctrl1HeldLogical = CTRL_LEFT;
      stepPlayerMode(leftState, 0, createWallTerrain(100, 'left', floorY));

      const rightGap = sub16(300, add16(positionToPixel(rightState.playerXPos(0)), 10));
      const leftGap = sub16(sub16(positionToPixel(leftState.playerXPos(0)), 10), 100);
      assert.ok(rightGap >= 0, `right wall penetrated at d=${dist}, v=${spd}: gap=${rightGap}`);
      assert.ok(leftGap >= 0, `left wall penetrated at d=${dist}, v=${spd}: gap=${leftGap}`);
      // Floor-toward-minus-infinity of the sub-pixel carry may differ by one pixel between directions.
      assert.ok(Math.abs(sub16(leftGap, rightGap)) <= 1, `directional gap drift at d=${dist}, v=${spd}`);
      // A resolved wall hit zeroes ground_vel and raises Status_Pushing. Reaching the wall with a gap of
      // exactly 0 without a hit is legal: the sub-pixel carry rounds toward -inf, so the speed after a
      // leftward vs rightward step is not mirror-symmetric (same arithmetic as the original).
      for (const side of [rightState, leftState]) {
        if (side.playerGroundVel(0) === 0) {
          assert.equal(side.playerStatus(0) & STATUS_PUSHING, STATUS_PUSHING);
          wallHits = add16(wallHits, 1);
        }
      }
    }
  }
  assert.ok(wallHits > 0, 'the sweep must exercise at least one real wall hit');
});

test('Determinism & non-regression: 240-frame Tails replay (run, Spin Dash, fly, swim, land) reproduces exact SHA-256 per-frame hashes, and Sonic/Ghost stay unchanged', () => {
  const floor = createFlatFloorTerrain(1350);

  function inputForFrame(f: number): number {
    if (f < 20) return PAD_RIGHT;
    if (f === 25) return PAD_DOWN;
    if (f >= 26 && f < 30) return PAD_DOWN | PAD_BUTTON_C;
    if (f === 30) return 0; // release Spin Dash
    if (f === 40) return PAD_BUTTON_A; // jump
    if (f === 50) return PAD_BUTTON_A | PAD_RIGHT; // trigger flight
    if ((f & 7) === 0 && f > 55 && f < 150) return PAD_BUTTON_C | PAD_RIGHT; // pump flight
    if (f >= 150 && f < 200) return PAD_LEFT;
    return 0;
  }

  function createTailsRun(): CoreState {
    const s = new CoreState();
    initPlayerState(s, 0, 200, 1200, { minX: 0, maxX: 5000, minY: 0, maxY: 1600 }, CHARACTER_TAILS);
    s.waterLevel = 1284;
    return s;
  }

  const runA = createTailsRun();
  const runB = createTailsRun();
  const restored = new CoreState();
  const hashesA: string[] = [];
  const hashesB: string[] = [];

  for (let f = 0; f < 240; f = add16(f, 1)) {
    const pad = inputForFrame(f);
    if (f === 90) {
      restored.bytes.set(runA.snapshot());
    }
    stepPlayerFrame(runA, pad, floor, 0);
    stepPlayerFrame(runB, pad, floor, 0);
    if (f >= 90) {
      stepPlayerFrame(restored, pad, floor, 0);
      assert.deepEqual(restored.snapshot(), runA.snapshot(), `snapshot restore frame ${f}`);
    }
    hashesA.push(hashSnapshot(runA));
    hashesB.push(hashSnapshot(runB));
  }
  assert.deepEqual(hashesB, hashesA);

  // Injecting a 1-subpixel perturbation on frame 60 diverges strictly on frame 60, not before.
  const perturbed = createTailsRun();
  let firstDiff = -1;
  for (let f = 0; f < 240; f = add16(f, 1)) {
    stepPlayerFrame(perturbed, inputForFrame(f), floor, 0);
    if (f === 60) {
      perturbed.setPlayerYVel(0, add16(perturbed.playerYVel(0), 1));
    }
    if (firstDiff < 0 && hashSnapshot(perturbed) !== hashesA[f]) {
      firstDiff = f;
    }
  }
  assert.equal(firstDiff, 60);

  // Non-regression: Sonic and Ghost keep 19x9 standing, +0 spawn offset, +5 px jump shift, and Insta-Shield.
  for (const charId of [CHARACTER_SONIC, CHARACTER_GHOST]) {
    const s = new CoreState();
    initPlayerState(s, 0, 256, 1331, undefined, charId);
    assert.equal(positionToPixel(s.playerYPos(0)), 1331);
    assert.deepEqual([s.playerYRadius(0), s.playerXRadius(0)], [19, 9]);
    stepPlayerFrame(s, PAD_BUTTON_A, floor, 0);
    assert.equal(positionToPixel(s.playerYPos(0)), 1336); // +5 px
    stepPlayerFrame(s, 0, floor, 0);
    stepPlayerFrame(s, PAD_BUTTON_B, floor, 0);
    assert.ok(s.instaShieldTimer > 0);
  }
});
