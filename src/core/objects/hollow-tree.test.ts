import assert from 'node:assert/strict';
import { test } from 'node:test';
import { add16, positionToPixel, shiftLeft32 } from '../fixed/index.ts';
import { initPlayerState } from '../player/modes.ts';
import { CoreState } from '../state/core-state.ts';
import { STATUS_IN_AIR, STATUS_ON_OBJECT } from '../state/types.ts';
import {
  HOLLOW_TREE_CAMERA_LOCK_X,
  HOLLOW_TREE_RELEASE_FRAMES,
  createHollowTreeState,
  hollowTreeRevealTarget,
  setHollowTreeFrameTable,
  stepHollowTree,
} from './hollow-tree.ts';

// docs/specs/objects/aiz-hollow-tree.md

const TREE_X = 11500;
const TREE_Y = 1200;

function scene(playerX: number, playerY: number, xVel: number) {
  const core = new CoreState();
  initPlayerState(core, 0, playerX, playerY);
  core.setPlayerXVel(0, xVel);
  core.setPlayerGroundVel(0, xVel);
  const tree = createHollowTreeState();
  return { core, tree };
}

function table(): Uint8Array {
  const t = new Uint8Array(54);
  for (let i = 0; i < 54; i += 1) {
    t[i] = add16(0x69, i & 7);
  }
  return t;
}

test('capture: grounded, inside the window, x_vel >= $600', () => {
  const { core, tree } = scene(11490, 1250, 1600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  assert.equal(tree.mounted[0], 1);
  assert.equal(core.playerObjectControl(0) & 0x42, 0x42);
  assert.equal(core.playerStatus(0) & STATUS_ON_OBJECT, STATUS_ON_OBJECT);
  assert.equal(core.cameraMinXPos, HOLLOW_TREE_CAMERA_LOCK_X);
  assert.equal(core.cameraMaxXPos, HOLLOW_TREE_CAMERA_LOCK_X);
  assert.equal(tree.releaseTimer, HOLLOW_TREE_RELEASE_FRAMES);
});

test('no capture at x_vel $5FF, in the air, outside the window or under other control', () => {
  const slow = scene(11490, 1250, 1535);
  stepHollowTree(slow.tree, TREE_X, TREE_Y, slow.core, 0, 11000);
  assert.equal(slow.tree.mounted[0], 0);

  const air = scene(11490, 1250, 1600);
  air.core.setPlayerStatus(0, STATUS_IN_AIR);
  stepHollowTree(air.tree, TREE_X, TREE_Y, air.core, 0, 11000);
  assert.equal(air.tree.mounted[0], 0);

  const far = scene(11400, 1250, 1600);
  stepHollowTree(far.tree, TREE_X, TREE_Y, far.core, 0, 11000);
  assert.equal(far.tree.mounted[0], 0);

  const high = scene(11490, 1200 - 91, 1600);
  stepHollowTree(high.tree, TREE_X, TREE_Y, high.core, 0, 11000);
  assert.equal(high.tree.mounted[0], 0);

  const busy = scene(11490, 1250, 1600);
  busy.core.setPlayerObjectControl(0, 0x01);
  stepHollowTree(busy.tree, TREE_X, TREE_Y, busy.core, 0, 11000);
  assert.equal(busy.tree.mounted[0], 0);
});

test('player 2 mounts with its own phase but does not lock the camera or start the reveal', () => {
  const { core, tree } = scene(11490, 1250, 1600);
  core.setPlayerObjectControl(0, 0);
  const core2 = core;
  initPlayerState(core2, 1, 11490, 1250);
  core2.setPlayerXVel(1, 1600);
  core2.setPlayerGroundVel(1, 1600);
  stepHollowTree(tree, TREE_X, TREE_Y, core2, 1, 11000);
  assert.equal(tree.mounted[1], 1);
  assert.equal(core2.cameraMinXPos === HOLLOW_TREE_CAMERA_LOCK_X, false);
  assert.equal(tree.revealActive, false);
});

test('spiral: phase adds ground_vel << 8 and drives X, Y and the speeds', () => {
  const { core, tree } = scene(11490, 1250, 0x600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  // The capture frame moves nothing; the next frame adds 0x600 << 8 = 6 phase units.
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  assert.equal(tree.phase[0], 0x60000);
  // sin(6 / 2 = 3) = 19 -> (19 * $7000) >> 16 = 8 px
  assert.equal(positionToPixel(core.playerXPos(0)), TREE_X + 8);
  // Y = 1200 + 144 - (6 >> 2) = 1343
  assert.equal(positionToPixel(core.playerYPos(0)), TREE_Y + 144 - 1);
  assert.equal(core.playerXVel(0), shiftLeft32(add16(TREE_X, 8) - 11490, 8));
});

test('spec vector: phase 0 sits on the axis 144 px below, phase 256 climbs 64 px', () => {
  const { core, tree } = scene(11490, 1250, 0x600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  tree.phase[0] = shiftLeft32(250, 16);
  core.setPlayerGroundVel(0, 0x600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  // 250 + 6 = 256: sin(128) = 0 -> X on the axis, Y = 1200 + 144 - 64
  assert.equal(positionToPixel(core.playerXPos(0)), TREE_X);
  assert.equal(positionToPixel(core.playerYPos(0)), 1280);
});

test('player frame comes from the 54-entry table, indexed by (phase / 2) / 11', () => {
  const { core, tree } = scene(11490, 1250, 0x600);
  setHollowTreeFrameTable(tree, table());
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  tree.phase[0] = shiftLeft32(100, 16);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  // phase 106 -> 53 -> 53 / 11 = 4
  assert.equal(tree.treeFrame[0], table()[4]);
});

test('falling out: speed under $600 before phase $400 updates once more, then leaves him in the air at half speed', () => {
  const { core, tree } = scene(11490, 1250, 0x600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  core.setPlayerGroundVel(0, 0x5ff);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  assert.equal(tree.mounted[0], 0);
  assert.equal(tree.phase[0], 0x60000 + 0x5ff00 );
  assert.equal(core.playerStatus(0) & STATUS_IN_AIR, STATUS_IN_AIR);
  assert.equal(core.playerStatus(0) & STATUS_ON_OBJECT, 0);
  assert.equal(core.playerObjectControl(0) & 0x42, 0);
  assert.equal(core.playerAnim(0), 1);
  assert.equal(core.playerYRadius(0), 19);
  assert.equal(core.playerXRadius(0), 9);
  assert.equal(core.playerFlipSpeed(0), 4);
});

test('falling out at phase $400 or more leaves directly, with the previous frame speeds halved', () => {
  const { core, tree } = scene(11490, 1250, 0x600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  tree.phase[0] = shiftLeft32(0x400, 16);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  const yVel = core.playerYVel(0);
  const xVel = core.playerXVel(0);
  core.setPlayerGroundVel(0, 0x100);
  const phase = tree.phase[0];
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  assert.equal(tree.mounted[0], 0);
  assert.equal(tree.phase[0], phase, 'no new positioning');
  assert.equal(core.playerYVel(0), yVel >> 1);
  assert.equal(core.playerXVel(0), xVel >> 1);
});

test('phase $400 only frees the camera lock; he keeps climbing', () => {
  const { core, tree } = scene(11490, 1250, 0x600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  tree.phase[0] = shiftLeft32(0x3fe, 16);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  assert.equal(tree.mounted[0], 1);
  assert.equal(core.cameraMinXPos, 0x1300);
  assert.equal(core.cameraMaxXPos, 0x4000);
});

test('leaves through the top once more than 144 px above the axis', () => {
  const { core, tree } = scene(11490, 1250, 0x600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  core.setPlayerYPos(0, shiftLeft32(TREE_Y - 145, 16));
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  assert.equal(tree.mounted[0], 0);
});

test('lifted into the air: X is pinned to the trunk edges and he leaves', () => {
  const { core, tree } = scene(11490, 1250, 0x600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ON_OBJECT);
  core.setPlayerXPos(0, shiftLeft32(11400, 16));
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  assert.equal(tree.mounted[0], 0);
  assert.equal(positionToPixel(core.playerXPos(0)), 11417);
});

test('negative phase drops him out', () => {
  const { core, tree } = scene(11490, 1250, 0x600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  core.setPlayerGroundVel(0, -0x700);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  assert.equal(tree.mounted[0], 0);
});

test('reveal target is (1152 - y) / 8 + 3', () => {
  assert.equal(hollowTreeRevealTarget(1000), 22);
});

test('reveal counter: +1 per frame up to the target, then every other frame', () => {
  const { core, tree } = scene(11490, 1250, 0x600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  assert.equal(tree.revealActive, true);
  for (let f = 0; f < 5; f += 1) {
    stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  }
  assert.equal(tree.revealCounter >= 1, true);
  assert.equal(tree.revealStage, 0);
});

test('reveal swaps every chunk at counter 57 or camera X $2D30, bumping the layout version', () => {
  const { core, tree } = scene(11490, 1250, 0x600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  tree.revealCounter = 57;
  const before = tree.layoutVersion;
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  assert.equal(tree.revealStage, 4);
  assert.equal(tree.layoutVersion > before, true);
  assert.equal(tree.revealCounter, 0);
});

test('reveal swaps stage by stage at counters 20, 36 and 52', () => {
  const { core, tree } = scene(11490, 1250, 0x600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  tree.revealCounter = 20;
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  assert.equal(tree.revealStage, 1);
  tree.revealCounter = 36;
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  assert.equal(tree.revealStage, 2);
  tree.revealCounter = 52;
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  assert.equal(tree.revealStage, 3);
});

test('after the camera X passes $2D30 the reveal finishes at once', () => {
  const { core, tree } = scene(11490, 1250, 0x600);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 11000);
  stepHollowTree(tree, TREE_X, TREE_Y, core, 0, 0x2d30);
  assert.equal(tree.revealStage, 4);
});
