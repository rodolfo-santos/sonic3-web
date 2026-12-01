import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SpriteDefinition } from '../../src/core/frame/scene.ts';
import { AIZ1_MINIBOSS_MODE_COMBAT } from '../../src/core/state/types.ts';
import {
  createAiz1MinibossState, hashAiz1MinibossState, FLAME_ACTIVE_UPDATES, IMPACT_LIFETIME,
} from '../../src/core/objects/aiz1-miniboss.ts';
import type { MinibossVisuals } from '../../src/original/aiz1-miniboss-visuals.ts';
import { MinibossSprites, minibossTileCount } from './miniboss-sprites.ts';

function fixture() {
  const frames = Array.from({ length: 10 }, (_, id) => ({ frameId: id, pieces: [{
    xOffset: 2, yOffset: -1, widthTiles: 1, heightTiles: 1, tileIndex: id,
    hFlip: false, vFlip: false, priority: false, palette: 0,
  }] }));
  const bank = { tiles: new Uint8Array(frames.length * 64).fill(3), compressedSize: 1, tileCount: frames.length };
  const part = { frame: 0, order: 0, palette: 1, priority: true, mapping: 0 };
  const visuals: MinibossVisuals = {
    art: { shipArt: bank, smallArt: bank, fireArt: bank, explosionArt: bank, shipFrames: frames,
      flameFrames: frames, smallFrames: frames, palette: new Uint16Array(16).fill(0x222) },
    hull: part, engine: part, side: { ...part, frame: 3 }, launcher: { ...part, frame: 4 }, muzzle: part,
    missile: part, explosion: part, flame: part, explosionFrames: frames,
    accessories: [{ x: 0, y: 24 }, { x: -11, y: 0 }],
    launchers: [], combatLaunchers: [{ x: -9, y: -16 }, { x: 0, y: -16 }, { x: 9, y: -16 }],
    engineCycle: [1, 1, 2, 2], opening: [4, 5], openingCombat: [4, 5], closing: [5, 4],
    flash: [6], missileCycle: [6, 7], impact: [0, 1], ignition: [0, 1], burnout: [2, 3], tongue: [3, 2],
    hitColors: [1, 3, 8, 10].map(index => ({ index, normal: 0x222, light: 0xeee })),
  };
  const atlas = new Uint8Array((minibossTileCount(visuals) + 8) * 64);
  const renderer = new MinibossSprites(visuals, atlas, 8);
  assert.ok(atlas.subarray(0, 8 * 64).every(px => px === 0));
  const s = createAiz1MinibossState();
  s.mode = AIZ1_MINIBOSS_MODE_COMBAT;
  s.bossFlag = s.bodyActive = s.accessoriesActive = s.dorsalEnabled = 1;
  s.xPos = 220 << 16;
  s.yPos = 120 << 16;
  const frame = { camX: 100, camY: 40, animTick: 0 };
  function draw() {
    const out: SpriteDefinition[] = [];
    renderer.append(out, frame, s);
    return out;
  }
  return { renderer, s, frame, draw };
}

test('Fire Breath maps the hull, moving engine, side and launchers to visible screen pieces', () => {
  const { renderer, s, frame, draw } = fixture();
  const none: SpriteDefinition[] = [];
  renderer.append(none, frame);
  assert.deepEqual(none, []);
  const hash = hashAiz1MinibossState(s);
  const first = draw();
  assert.equal(hashAiz1MinibossState(s), hash);
  assert.deepEqual(first.map(p => p.baseTileId).sort((a, b) => a - b), [8, 9, 11, 12, 12, 12]);
  assert.equal(first.find(p => p.baseTileId === 9)?.y, 103);
  frame.animTick = 2;
  assert.ok(draw().some(p => p.baseTileId === 10));
  s.facingLeft = 0;
  const side = draw().find(p => p.baseTileId === 11);
  assert.equal(side?.x, 121);
  assert.equal(side.hflip, true);
  const almostFull = Array<SpriteDefinition>(79).fill(first[0]!);
  renderer.append(almostFull, frame, s);
  assert.equal(almostFull.length, 80);
  frame.camX += 400;
  assert.equal(draw().length, 0);
});

test('flame segments respect their delays, the free tip keeps its own position, and debris blinks', () => {
  const { s, frame, draw } = fixture();
  s.accessoriesActive = s.bossFlag = 0;
  s.flameDir = -1;
  s.flameTimer.fill(FLAME_ACTIVE_UPDATES);
  s.flameOffsetX.set([12, 24, 36, 48]);
  s.flameTipActive = 1;
  s.flameTipTimer = FLAME_ACTIVE_UPDATES;
  s.flameTipX = 130;
  s.flameTipY = 136;
  assert.deepEqual(draw().map(p => p.x), [110, 98, 86, 74, 32]);
  s.flameTimer[3] = FLAME_ACTIVE_UPDATES + 1;
  s.xPos += 4 << 16;
  assert.deepEqual(draw().map(p => p.x), [114, 102, 90, 32]);
  s.flameTipActive = 0;
  s.flameTimer.fill(0);
  s.flameTimer[0] = 1;
  s.impactActive[0] = 1;
  s.impactTimer[0] = IMPACT_LIFETIME + 1;
  s.impactX[0] = s.defeatExplosionX[0] = 200;
  s.impactY[0] = s.defeatExplosionY[0] = 100;
  s.defeatExplosionTimer[0] = 1;
  assert.ok(draw().every(p => p.baseTileId >= 28));
  assert.equal(draw().length, 2);
  s.impactTimer[0]--;
  assert.equal(draw().length, 3);
  s.debrisActive.fill(1);
  s.debrisXPos.fill(210 << 16);
  s.debrisYPos.fill(110 << 16);
  assert.equal(draw().length, 7);
  frame.animTick++;
  assert.equal(draw().length, 3);
});

test('damage alternates exactly four colors for 32 updates, starting with light', () => {
  const { renderer, s } = fixture();
  const normal = new Uint16Array(64).fill(0x444);
  renderer.applyPalette(normal, s);
  for (let age = 0; age <= 32; age++) {
    s.hitTimer = 32 - age;
    const palette = normal.slice();
    renderer.applyPalette(palette, s);
    const changed = [...palette.keys()].filter(i => palette[i] !== normal[i]);
    assert.deepEqual(changed, age < 32 && age % 2 === 0 ? [17, 19, 24, 26] : []);
  }
});
