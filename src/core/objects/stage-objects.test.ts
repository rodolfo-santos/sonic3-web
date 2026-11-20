import assert from 'node:assert/strict';
import { test } from 'node:test';
import { add16, positionToPixel } from '../fixed/index.ts';
import { initPlayerState } from '../player/modes.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CTRL_BUTTON_A,
  STATUS2_FIRE_SHIELD,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_ROLLING,
} from '../state/types.ts';
import {
  OBJECT_ID_AUTO_SPIN,
  OBJECT_ID_AUTO_TUNNEL,
  OBJECT_ID_BLOOMINATOR,
  OBJECT_ID_FOREGROUND_PLANT,
  OBJECT_ID_GIANT_RIDE_VINE,
  OBJECT_ID_HOLLOW_TREE,
  OBJECT_ID_MONITOR,
  OBJECT_ID_RIDE_VINE,
  OBJECT_ID_SPRING,
  OBJECT_ID_TWISTED_RAMP,
  createStageObjectsState,
  stepStageObjects,
} from './stage-objects.ts';

test('Obj_AIZForegroundPlant applies Mega Drive parallax shift to draw position', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 500, 500);
  const objects = createStageObjectsState([
    { id: OBJECT_ID_FOREGROUND_PLANT, subtype: 0x30, x: 500, y: 400, hflip: false, vflip: false },
  ]);

  // mode = 3 -> shift = 5 - 3 = 2 (divide by 4)
  // camX = 300 -> baseDx = 500 - 160 - 300 = 40 -> 40 >> 2 = 10 -> x = 510
  // camY = 200 -> baseDy = 400 - 112 - 200 = 88 -> 88 >> 2 = 22 -> y = 422
  stepStageObjects(objects, core, 300, 200, 1, 0);
  const plant = objects.entries[0]!;
  assert.equal(plant.x, 510);
  assert.equal(plant.y, 422);
});

test('Obj_Spring launches Sonic vertically (red -$1000 / yellow -$0A00) and horizontally', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 480);
  core.setPlayerYVel(0, 0x0200);

  const redSpring = createStageObjectsState([
    { id: OBJECT_ID_SPRING, subtype: 0x00, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(redSpring, core, 840, 380, 1, 0);
  assert.equal(core.playerYVel(0), -0x1000);
  assert.equal(redSpring.springSfxCount, 1);
  assert.equal(redSpring.entries[0]!.animTimer, 10);

  // Horizontal spring facing left (hflip=true) pushes Sonic left at -$0A00 (yellow subtype 0x12)
  const coreHoriz = new CoreState();
  initPlayerState(coreHoriz, 0, 1990, 500);
  const horizSpring = createStageObjectsState([
    { id: OBJECT_ID_SPRING, subtype: 0x12, x: 2000, y: 500, hflip: true, vflip: false },
  ]);
  stepStageObjects(horizSpring, coreHoriz, 1840, 380, 1, 0);
  assert.equal(coreHoriz.playerGroundVel(0), -0x0a00);
  assert.equal(coreHoriz.playerXVel(0), -0x0a00);
  assert.equal(coreHoriz.playerStatus(0) & STATUS_FACING_LEFT, STATUS_FACING_LEFT);
  assert.equal(horizSpring.springSfxCount, 1);
});

test('Obj_Monitor acts solid when walking, breaks when rolling and awards rings/shield', () => {
  // Walking stands on top
  const walkCore = new CoreState();
  initPlayerState(walkCore, 0, 1000, 470);
  walkCore.setPlayerYVel(0, 0x0100);
  const objects = createStageObjectsState([
    { id: OBJECT_ID_MONITOR, subtype: 3, x: 1000, y: 500, hflip: false, vflip: false },
    { id: OBJECT_ID_MONITOR, subtype: 5, x: 1100, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(objects, walkCore, 840, 380, 1, 0);
  assert.equal(objects.entries[0]!.broken, false);
  assert.equal(walkCore.playerStatus(0) & STATUS_ON_OBJECT, STATUS_ON_OBJECT);
  assert.equal(positionToPixel(walkCore.playerYPos(0)), 500 - 16 - 19);

  // Rolling breaks Rings monitor (+10 rings) and Fire Shield monitor
  const rollCore = new CoreState();
  initPlayerState(rollCore, 0, 1000, 500);
  rollCore.setPlayerStatus(0, STATUS_ROLLING | STATUS_IN_AIR);
  rollCore.setPlayerYVel(0, 0x0200);
  rollCore.setPlayerAnim(0, 2);

  stepStageObjects(objects, rollCore, 840, 380, 2, 0);
  assert.equal(objects.entries[0]!.broken, true);
  assert.equal(rollCore.ringCount, 10);
  assert.equal(objects.ringSfxCount, 1);
  assert.equal(objects.popSfxCount, 1);
  assert.equal(rollCore.playerYVel(0), -0x0200, 'airborne attack bounces upward');

  initPlayerState(rollCore, 0, 1100, 500);
  rollCore.setPlayerStatus(0, STATUS_ROLLING);
  rollCore.setPlayerAnim(0, 2);
  stepStageObjects(objects, rollCore, 940, 380, 3, 0);
  assert.equal(objects.entries[1]!.broken, true);
  assert.equal(rollCore.playerStatusSecondary(0) & STATUS2_FIRE_SHIELD, STATUS2_FIRE_SHIELD);
});

test('Badnik is destroyed with explosion when hit while rolling', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 490);
  core.setPlayerStatus(0, STATUS_ROLLING | STATUS_IN_AIR);
  core.setPlayerYVel(0, 0x0300);
  core.setPlayerAnim(0, 2);

  const objects = createStageObjectsState([
    { id: OBJECT_ID_BLOOMINATOR, subtype: 0, x: 1000, y: 500, hflip: false, vflip: false },
  ]);

  stepStageObjects(objects, core, 840, 380, 1, 0);
  assert.equal(objects.entries[0]!.active, false);
  assert.equal(objects.entries[0]!.broken, true);
  assert.equal(objects.entries[0]!.explosionTimer, 20);
  assert.equal(objects.popSfxCount, 1);
  assert.equal(core.playerYVel(0), -0x0300);
});

test('Obj_Monitor sets animTimer=62 (icon life, monitor-icon.md) on break and decrements even after broken', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 500);
  core.setPlayerStatus(0, STATUS_ROLLING | STATUS_IN_AIR);
  core.setPlayerYVel(0, 0x0200);
  core.setPlayerAnim(0, 2);

  const objects = createStageObjectsState([
    { id: OBJECT_ID_MONITOR, subtype: 3, x: 1000, y: 500, hflip: false, vflip: false },
  ]);

  stepStageObjects(objects, core, 840, 380, 1, 0);
  assert.equal(objects.entries[0]!.broken, true);
  assert.equal(objects.entries[0]!.animTimer, 62);

  stepStageObjects(objects, core, 840, 380, 2, 0);
  assert.equal(objects.entries[0]!.animTimer, 61);
});

test('Obj_RideVine and Obj_GiantRideVine support pendulum swing, zipline travel beyond spawn window, and jump dismount', () => {
  const core = new CoreState();
  // Vine at (1000, 400) has tip at (1000, 464) on frame 0
  initPlayerState(core, 0, 1000, 464);
  core.setPlayerStatus(0, STATUS_IN_AIR);

  const objects = createStageObjectsState([
    { id: OBJECT_ID_RIDE_VINE, subtype: 1, x: 1000, y: 400, hflip: false, vflip: false },
    { id: OBJECT_ID_GIANT_RIDE_VINE, subtype: 0, x: 1600, y: 400, hflip: false, vflip: false },
  ]);

  // Grab zipline on frame 0
  stepStageObjects(objects, core, 840, 380, 0, 0);
  assert.equal(objects.entries[0]!.activated, true);
  assert.equal(objects.entries[0]!.subPhase, 1);
  assert.equal(core.playerAnim(0), 0x22);
  assert.equal(objects.springSfxCount, 1);

  // Ride zipline even when camera moves far past spawnX + 512 (activated keeps it stepping)
  for (let f = 1; f <= 64; f = add16(f, 1)) {
    stepStageObjects(objects, core, 1600, 380, f, 0);
  }
  assert.equal(objects.entries[0]!.activated, false);
  assert.equal(objects.entries[0]!.animTimer, 30);
  assert.equal(core.playerXVel(0), 0x0400);
  assert.equal(core.playerYVel(0), -0x0200);
  assert.equal(core.playerAnim(0), 2);

  // Grab GiantRideVine pendulum at frame 0 (tip at 1600, 464), swing 1 frame, then press jump to dismount
  initPlayerState(core, 0, 1600, 464);
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_FACING_LEFT);
  stepStageObjects(objects, core, 1440, 380, 0, 0);
  assert.equal(objects.entries[1]!.activated, true);

  stepStageObjects(objects, core, 1440, 380, 16, 0);
  assert.equal(positionToPixel(core.playerXPos(0)) > 1600, true);

  core.ctrl1PressedLogical = CTRL_BUTTON_A;
  stepStageObjects(objects, core, 1440, 380, 17, 0);
  assert.equal(objects.entries[1]!.activated, false);
  assert.equal(objects.entries[1]!.animTimer, 24);
  assert.equal(core.playerXVel(0), -0x0400);
  assert.equal(core.playerYVel(0), -0x0580);
  assert.equal(core.playerJumping(0), 1);
});

test('Obj_HollowTree, Obj_TwistedRamp, Obj_AutoTunnel, and Obj_AutoSpin behaviors', () => {
  // 1) HollowTree spirals Sonic upward by 4px/frame and launches at y - 180
  const treeCore = new CoreState();
  initPlayerState(treeCore, 0, 1000, 500);
  treeCore.setPlayerGroundVel(0, 0x0500);
  const objects = createStageObjectsState([
    { id: OBJECT_ID_HOLLOW_TREE, subtype: 0, x: 1000, y: 500, hflip: false, vflip: false },
    { id: OBJECT_ID_TWISTED_RAMP, subtype: 0, x: 1300, y: 500, hflip: false, vflip: false },
    { id: OBJECT_ID_AUTO_TUNNEL, subtype: 0, x: 1600, y: 500, hflip: false, vflip: false },
    { id: OBJECT_ID_AUTO_SPIN, subtype: 0, x: 1900, y: 500, hflip: true, vflip: false },
  ]);

  stepStageObjects(objects, treeCore, 840, 380, 1, 0);
  assert.equal(objects.entries[0]!.activated, true);
  assert.equal(treeCore.playerAnim(0), 0x1f);

  for (let f = 0; f < 45; f = add16(f, 1)) {
    stepStageObjects(objects, treeCore, 840, 380, add16(f, 2), 0);
  }
  assert.equal(objects.entries[0]!.activated, false);
  assert.equal(treeCore.playerYVel(0), -0x0700);
  assert.equal(treeCore.playerXVel(0), 0x0300);
  assert.equal(treeCore.playerAnim(0), 2);

  // 2) TwistedRamp launches grounded fast Sonic with ±0x0700 X, -0x0480 Y, anim 0x1f
  const rampCore = new CoreState();
  initPlayerState(rampCore, 0, 1300, 500);
  rampCore.setPlayerGroundVel(0, 0x0400);
  stepStageObjects(objects, rampCore, 1140, 380, 1, 0);
  assert.equal(objects.entries[1]!.animTimer, 20);
  assert.equal(rampCore.playerXVel(0), 0x0700);
  assert.equal(rampCore.playerYVel(0), -0x0480);
  assert.equal(rampCore.playerAnim(0), 0x1f);
  assert.equal((rampCore.playerStatus(0) & STATUS_IN_AIR) !== 0, true);

  // 3) AutoTunnel forces rolling and boosts speed to 0x0a00; AutoSpin (hflip=true) boosts to -0x0800
  const tunCore = new CoreState();
  initPlayerState(tunCore, 0, 1600, 500);
  tunCore.setPlayerGroundVel(0, 0x0200);
  stepStageObjects(objects, tunCore, 1440, 380, 1, 0);
  assert.equal((tunCore.playerStatus(0) & STATUS_ROLLING) !== 0, true);
  assert.equal(tunCore.playerYRadius(0), 14);
  assert.equal(tunCore.playerXRadius(0), 7);
  assert.equal(tunCore.playerGroundVel(0), 0x0a00);
  assert.equal(tunCore.playerXVel(0), 0x0a00);

  const spinCore = new CoreState();
  initPlayerState(spinCore, 0, 1900, 500);
  spinCore.setPlayerGroundVel(0, -0x0100);
  stepStageObjects(objects, spinCore, 1740, 380, 1, 0);
  assert.equal((spinCore.playerStatus(0) & STATUS_ROLLING) !== 0, true);
  assert.equal(spinCore.playerGroundVel(0), -0x0800);
  assert.equal(spinCore.playerXVel(0), -0x0800);
});
