import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStageObjectsState, OBJECT_ID_BLOOMINATOR, stepStageObjects } from '../objects/stage-objects.ts';
import { pixelToPosition, positionToPixel } from '../fixed/index.ts';
import { CoreState } from '../state/core-state.ts';
import { OFFSET_PLAYER_SLOT_0, SLOT_OFFSET_CHARACTER_ID } from '../state/schema.ts';
import {
  CHARACTER_GHOST, CHARACTER_SONIC, PAD_BUTTON_A, PAD_BUTTON_B, PAD_DOWN, PAD_RIGHT,
  STATUS_IN_AIR, STATUS_ROLLING,
} from '../state/types.ts';
import { initPlayerState, respawnPlayerAtCheckpoint, stepPlayerFrame, type PlayerTerrainCollision } from './modes.ts';

const floorY = 400;
const terrain: PlayerTerrainCollision = {
  findFloor(_x, y, _path, out) { out.dist = floorY - y; out.angle = 0; },
  findWall(_x, _y, _path, out) { out.dist = 16; out.angle = 0; },
  findCeiling(_x, _y, _path, out) { out.dist = 16; out.angle = 0x80; },
};

function spawnGhost(): CoreState {
  const state = new CoreState();
  initPlayerState(state, 0, 256, floorY - 19, undefined, CHARACTER_GHOST);
  return state;
}

test('Ghost has his own serialized identity on spawn, checkpoint respawn and a new game', () => {
  const state = spawnGhost();
  assert.equal(CHARACTER_GHOST, 3);
  const idOffset = OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_CHARACTER_ID;
  assert.equal(state.snapshot()[idOffset], 3);
  assert.equal(state.playerCharacterId(1), CHARACTER_SONIC);
  assert.equal(state.playerXPos(0), pixelToPosition(256));
  assert.equal(state.playerYPos(0), pixelToPosition(floorY - 19));
  assert.deepEqual([state.playerDefaultXRadius(0), state.playerDefaultYRadius(0)], [9, 19]);
  state.savedXPos = 432;
  state.savedYPos = 381;
  respawnPlayerAtCheckpoint(state);
  assert.equal(state.playerCharacterId(0), CHARACTER_GHOST);
  assert.equal(state.playerXPos(0), pixelToPosition(432));
  state.reset();
  initPlayerState(state, 0, 256, 381, undefined, CHARACTER_GHOST);
  assert.equal(state.playerCharacterId(0), CHARACTER_GHOST);
});

test('Ghost accelerates, rolls, jumps and lands on the same floor with the standing sensors restored', () => {
  const state = spawnGhost();
  for (let tick = 0; tick < 48; tick++) stepPlayerFrame(state, PAD_RIGHT, terrain);
  assert.ok(state.playerXPos(0) > pixelToPosition(256));
  assert.ok(state.playerGroundVel(0) > 0x100);
  stepPlayerFrame(state, PAD_DOWN, terrain);
  assert.ok(state.playerStatus(0) & STATUS_ROLLING);
  assert.deepEqual([state.playerXRadius(0), state.playerYRadius(0)], [7, 14]);
  assert.equal(state.playerYPos(0), pixelToPosition(floorY - 14));
  stepPlayerFrame(state, PAD_BUTTON_A, terrain);
  assert.ok(state.playerStatus(0) & STATUS_IN_AIR);
  assert.ok(state.playerYVel(0) < 0);
  for (let tick = 0; tick < 90; tick++) stepPlayerFrame(state, 0, terrain);
  assert.equal(state.playerStatus(0) & (STATUS_IN_AIR | STATUS_ROLLING), 0);
  assert.deepEqual([state.playerXRadius(0), state.playerYRadius(0)], [9, 19]);
  assert.equal(positionToPixel(state.playerYPos(0)) + state.playerYRadius(0), floorY);
});

test('Ghost retains his airborne shield and Super abilities under his own ID', () => {
  for (const rings of [0, 5]) {
    const state = spawnGhost();
    state.ringCount = rings;
    stepPlayerFrame(state, PAD_BUTTON_A, terrain);
    stepPlayerFrame(state, 0, terrain);
    stepPlayerFrame(state, PAD_BUTTON_B, terrain);
    if (rings === 0) {
      assert.ok(state.instaShieldTimer > 0);
      const x = positionToPixel(state.playerXPos(0));
      const y = positionToPixel(state.playerYPos(0));
      const objects = createStageObjectsState([
        { id: OBJECT_ID_BLOOMINATOR, subtype: 0, x: x + 20, y: y + 15, hflip: false, vflip: false },
      ]);
      stepStageObjects(objects, state, x - 160, y - 112, 3);
      assert.equal(objects.entries[0]?.broken, true);
    } else {
      assert.equal(state.superSonicKnuxFlag(0), 0);
      for (let tick = 1; tick < 300; tick++) stepPlayerFrame(state, PAD_BUTTON_B, terrain);
      assert.equal(state.superTransformFrames(0), 39);
      for (let tick = 0; tick < 26; tick++) stepPlayerFrame(state, 0, terrain);
      assert.equal(state.superSonicKnuxFlag(0), 1);
      for (let tick = 0; tick < 60; tick++) stepPlayerFrame(state, 0, terrain);
      assert.equal(state.ringCount, 4);
    }
    assert.equal(state.playerCharacterId(0), CHARACTER_GHOST);
  }
});

test('a mid-jump Ghost snapshot resumes with identical state bytes on every subsequent tick', () => {
  const live = spawnGhost();
  for (let tick = 0; tick < 20; tick++) stepPlayerFrame(live, PAD_RIGHT, terrain);
  stepPlayerFrame(live, PAD_BUTTON_A | PAD_RIGHT, terrain);
  assert.ok(live.playerStatus(0) & STATUS_IN_AIR);
  const restored = new CoreState();
  restored.bytes.set(live.snapshot());
  assert.equal(restored.playerCharacterId(0), CHARACTER_GHOST);
  for (let tick = 0; tick < 150; tick++) {
    const buttons = tick < 45 ? PAD_RIGHT : tick === 100 ? PAD_BUTTON_A : 0;
    stepPlayerFrame(live, buttons, terrain);
    stepPlayerFrame(restored, buttons, terrain);
    assert.deepEqual(restored.snapshot(), live.snapshot(), 'tick ' + tick);
  }
});
