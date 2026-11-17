import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CoreState } from './core-state.ts';
import {
  CHARACTER_SONIC,
  CHARACTER_TAILS,
  STATUS_IN_AIR,
  STATUS_ROLLING,
  STATUS2_SPEED_SHOES,
} from './types.ts';
import { STATE_FIELDS } from './schema.ts';

test('CoreState initializes with zeroed buffer and pre-allocated snapshot', () => {
  const state = new CoreState();
  const snap1 = state.snapshot();
  const snap2 = state.snapshot();
  assert.equal(snap1, snap2, 'snapshot must return the same pre-allocated Uint8Array instance (ADR-0016)');
  assert.equal(snap1.byteLength, 256);
  assert.equal(state.levelFrameCounter, 0);
  assert.equal(state.rngSeed, 0);
  assert.equal(state.playerXPos(0), 0);
  assert.equal(state.playerYPos(0), 0);
  assert.equal(state.playerXVel(0), 0);
  assert.equal(state.playerYVel(0), 0);
  assert.equal(state.playerGroundVel(0), 0);
});

test('CoreState reads and writes global fields in little-endian format', () => {
  const state = new CoreState();
  state.levelFrameCounter = 0x1234;
  assert.equal(state.levelFrameCounter, 0x1234);
  const snap = state.snapshot();
  // Little-endian check: low byte first
  assert.equal(snap[0], 0x34);
  assert.equal(snap[1], 0x12);

  state.rngSeed = 0x89abcdef;
  assert.equal(state.rngSeed, 0x89abcdef);

  state.gameMode = 0x0c;
  assert.equal(state.gameMode, 0x0c);

  state.reverseGravityFlag = 1;
  assert.equal(state.reverseGravityFlag, 1);

  state.maxSpeed = 0x0600;
  state.acceleration = 0x000c;
  state.deceleration = 0x0080;
  assert.equal(state.maxSpeed, 0x0600);
  assert.equal(state.acceleration, 0x000c);
  assert.equal(state.deceleration, 0x0080);
});

test('CoreState reads and writes Player 1 and Player 2 slots matching RAM_MAP offsets', () => {
  const state = new CoreState();
  // Player 1 (slot 0)
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.setPlayerXPos(0, 0x01008000);
  state.setPlayerYPos(0, 0x02000000);
  state.setPlayerXVel(0, 0x0180);
  state.setPlayerYVel(0, -0x0680);
  state.setPlayerGroundVel(0, 0x0200);
  state.setPlayerAngle(0, 0x20);
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  state.setPlayerStatusSecondary(0, STATUS2_SPEED_SHOES);
  state.setPlayerDefaultYRadius(0, 19);
  state.setPlayerDefaultXRadius(0, 9);
  state.setPlayerYRadius(0, 14);
  state.setPlayerXRadius(0, 7);
  state.setPlayerArtTile(0, 0x8100);

  assert.equal(state.playerCharacterId(0), CHARACTER_SONIC);
  assert.equal(state.playerXPos(0), 0x01008000);
  assert.equal(state.playerYPos(0), 0x02000000);
  assert.equal(state.playerXVel(0), 0x0180);
  assert.equal(state.playerYVel(0), -0x0680);
  assert.equal(state.playerGroundVel(0), 0x0200);
  assert.equal(state.playerAngle(0), 0x20);
  assert.equal(state.playerStatus(0), STATUS_IN_AIR | STATUS_ROLLING);
  assert.equal(state.playerStatusSecondary(0), STATUS2_SPEED_SHOES);
  assert.equal(state.playerDefaultYRadius(0), 19);
  assert.equal(state.playerDefaultXRadius(0), 9);
  assert.equal(state.playerYRadius(0), 14);
  assert.equal(state.playerXRadius(0), 7);
  assert.equal(state.playerArtTile(0), 0x8100);

  // Player 2 (slot 1) should remain independent
  assert.equal(state.playerXPos(1), 0);
  state.setPlayerCharacterId(1, CHARACTER_TAILS);
  state.setPlayerXPos(1, 0x00500000);
  assert.equal(state.playerCharacterId(1), CHARACTER_TAILS);
  assert.equal(state.playerXPos(1), 0x00500000);
  assert.equal(state.playerXPos(0), 0x01008000);
});

test('CoreState reset restores initial zeroed state', () => {
  const state = new CoreState();
  state.levelFrameCounter = 50;
  state.setPlayerXPos(0, 1000);
  state.reset();
  assert.equal(state.levelFrameCounter, 0);
  assert.equal(state.playerXPos(0), 0);
  const snap = state.snapshot();
  assert.ok(snap.every((byte) => byte === 0));
});

test('STATE_FIELDS covers all lockstep RAM_MAP fields with valid offsets and sizes', () => {
  assert.ok(STATE_FIELDS.length >= 25, 'should describe all core lockstep fields');
  for (const field of STATE_FIELDS) {
    assert.ok(field.name.length > 0);
    assert.ok(field.offset >= 0 && field.offset + field.size <= 256, `field ${field.name} out of bounds`);
    assert.ok(field.size === 1 || field.size === 2 || field.size === 4);
    assert.equal(typeof field.signed, 'boolean');
  }
});

test('CoreState reads and writes score, extra life, chain bonus, water, respawn, and drown countdown fields (bytes 220..239)', () => {
  const state = new CoreState();
  state.score = 123456;
  state.nextExtraLifeScore = 10000;
  state.chainBonusCounter = 6;
  state.waterLevel = 1284;
  state.savedXPos = 5024;
  state.savedYPos = 1050;
  state.extraLifeFlags = 0x06;
  state.timeOverFlag = 1;
  state.restartLevelFlag = 1;
  state.drownCountdownNumber = -1;

  assert.equal(state.score, 123456);
  assert.equal(state.nextExtraLifeScore, 10000);
  assert.equal(state.chainBonusCounter, 6);
  assert.equal(state.waterLevel, 1284);
  assert.equal(state.savedXPos, 5024);
  assert.equal(state.savedYPos, 1050);
  assert.equal(state.extraLifeFlags, 0x06);
  assert.equal(state.timeOverFlag, 1);
  assert.equal(state.restartLevelFlag, 1);
  assert.equal(state.drownCountdownNumber, -1);

  state.drownCountdownNumber = 5;
  assert.equal(state.drownCountdownNumber, 5);
});
