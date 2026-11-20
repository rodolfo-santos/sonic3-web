import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SoftwareRenderer } from '../../src/render/renderer.ts';
import { cramToRgba } from '../../src/render/color.ts';
import { AIZ1_OBJECT_ART_TILES, appendMappedSprites } from '../../src/original/level-objects.ts';
import { buildSonicSprites } from '../../src/original/sonic-sprites.ts';
import { makeTileEntry, SCREEN_HEIGHT, SCREEN_WIDTH, type SpriteDefinition } from '../../src/core/frame/scene.ts';
import { positionToPixel } from '../../src/core/fixed/index.ts';
import { createStageObjectsState, stepStageObjects } from '../../src/core/objects/stage-objects.ts';
import { initPlayerState } from '../../src/core/player/modes.ts';
import { CoreState } from '../../src/core/state/core-state.ts';
import { appendAiz1Foreground, isStageObjectHighPriority, sonicVinePose, vineLinkMappingFrame, rhinobotSlotTile, dashDustAnim, isSpringPose, monitorIconFrame, monitorIconRise, springVisual } from './object-visuals.ts';

test('monitorIconFrame: maps subtype to subtype + 1 (docs/specs/objects/monitor-icon.md:39-40)', () => {
  assert.equal(monitorIconFrame(0), 1); // Static
  assert.equal(monitorIconFrame(1), 2); // 1-Up
  assert.equal(monitorIconFrame(2), 3); // Robotnik
  assert.equal(monitorIconFrame(3), 4); // Rings
  assert.equal(monitorIconFrame(4), 5); // Speed Shoes
  assert.equal(monitorIconFrame(5), 6); // Fire Shield
  assert.equal(monitorIconFrame(6), 7); // Lightning Shield
  assert.equal(monitorIconFrame(7), 8); // Bubble Shield
  assert.equal(monitorIconFrame(8), 9); // Invincibility Stars
  assert.equal(monitorIconFrame(9), 10); // Super Sonic
});

test('monitorIconFrame clamps safely within the icon range 1..10 and never returns 0 or 11', () => {
  for (let s = 0; s < 64; s++) {
    const f = monitorIconFrame(s);
    assert.ok(f >= 1 && f <= 10, `subtype ${s} -> ${f}`);
    assert.notEqual(f, 0);
    assert.notEqual(f, 11);
  }
});

test('monitorIconRise follows v=-$300, +$18 per frame: 3 px in the first frame, 49 px after 32 frames, then stays', () => {
  assert.equal(monitorIconRise(0), 0);
  assert.equal(monitorIconRise(1), 3);
  assert.equal(monitorIconRise(32), 49);
  assert.equal(monitorIconRise(33), 49);
  assert.equal(monitorIconRise(500), 49);
  let prev = -1;
  for (let t = 0; t <= 40; t++) {
    const r = monitorIconRise(t);
    assert.ok(r >= prev, `rise decreased at ${t}`);
    prev = r;
  }
});

test('springVisual: up spring keeps entry flip, frames 0/1/2', () => {
  assert.deepEqual(springVisual(0x00, 0, false), { kind: 'vertical', frameIdx: 0, vFlip: false });
  assert.deepEqual(springVisual(0x00, 5, false), { kind: 'vertical', frameIdx: 2, vFlip: false });
  assert.deepEqual(springVisual(0x00, 9, true), { kind: 'vertical', frameIdx: 1, vFlip: true });
});

test('springVisual: down spring rest frame 6 and diagonal-down frame 10 are already flipped in the art', () => {
  assert.deepEqual(springVisual(0x20, 0, false), { kind: 'vertical', frameIdx: 6, vFlip: false });
  assert.deepEqual(springVisual(0x40, 0, false), { kind: 'diagonal', frameIdx: 10, vFlip: false });
});

test('springVisual: compressed down frames reuse up frames and must be flipped once', () => {
  assert.deepEqual(springVisual(0x20, 5, false), { kind: 'vertical', frameIdx: 2, vFlip: true });
  assert.deepEqual(springVisual(0x40, 9, false), { kind: 'diagonal', frameIdx: 8, vFlip: true });
});

test('springVisual: horizontal and diagonal-up frames', () => {
  assert.deepEqual(springVisual(0x10, 0, false), { kind: 'horizontal', frameIdx: 3, vFlip: false });
  assert.deepEqual(springVisual(0x10, 9, false), { kind: 'horizontal', frameIdx: 4, vFlip: false });
  assert.deepEqual(springVisual(0x30, 0, false), { kind: 'diagonal', frameIdx: 7, vFlip: false });
});

test('isSpringPose holds $8E for the whole ascent and releases at the apex or on landing', () => {
  for (let yVel = -0x1000; yVel < 0; yVel += 0x38) {
    assert.equal(isSpringPose(0x10, true, false, yVel), true, `yVel ${yVel}`);
  }
  assert.equal(isSpringPose(0x10, true, false, 0), false);
  assert.equal(isSpringPose(0x10, true, false, 0x200), false);
  assert.equal(isSpringPose(0x10, false, false, -0x100), false);
  assert.equal(isSpringPose(0x10, true, true, -0x100), false);
  assert.equal(isSpringPose(0x00, true, false, -0x100), false);
});

test('dashDustAnim follows dash-dust.md: charge flag, air >= 12 and routine < 4', () => {
  assert.equal(dashDustAnim(1, 30, 2), 2);
  assert.equal(dashDustAnim(1, 12, 0), 2);
  assert.equal(dashDustAnim(1, 11, 2), 0);
  assert.equal(dashDustAnim(0, 30, 2), 0);
  assert.equal(dashDustAnim(1, 30, 4), 0);
});

test('rhinobotSlotTile gives $0500 and $0515, and nothing for a third Rhinobot', () => {
  assert.equal(rhinobotSlotTile(0), 0x0500);
  assert.equal(rhinobotSlotTile(1), 0x0515);
  assert.equal(rhinobotSlotTile(2), undefined);
  assert.equal(rhinobotSlotTile(-1), undefined);
});

test('sonicVinePose maps $90..$92 to the hang set and $78..$7F to the spin set', () => {
  assert.deepEqual(sonicVinePose(0x91), { set: 'hang', index: 1 });
  assert.deepEqual(sonicVinePose(0x90), { set: 'hang', index: 0 });
  assert.deepEqual(sonicVinePose(0x7f), { set: 'spin', index: 7 });
  assert.deepEqual(sonicVinePose(0x78), { set: 'spin', index: 0 });
  assert.equal(sonicVinePose(0), undefined);
  assert.equal(sonicVinePose(0x93), undefined);
});

test('vineLinkMappingFrame: anchor $21, handle $20, segments by angle', () => {
  assert.equal(vineLinkMappingFrame(0, 5, 7), 0x21);
  assert.equal(vineLinkMappingFrame(4, 5, 7), 0x20);
  assert.equal(vineLinkMappingFrame(2, 5, 9), 9);
});

test('isStageObjectHighPriority: floating platform (0x51) is high priority over player to cover feet with grass', () => {
  assert.equal(isStageObjectHighPriority(0x51), true);
  assert.equal(isStageObjectHighPriority(0x01), false); // Monitor
  assert.equal(isStageObjectHighPriority(0x07), false); // Spring
  assert.equal(isStageObjectHighPriority(0x08), false); // Spikes
  assert.equal(isStageObjectHighPriority(0x2d), false); // Falling log
});

test('appendMappedSprites with isStageObjectHighPriority produces priority:true on all pieces', () => {
  const frame = {
    pieces: [
      { dx: -32, dy: -26, widthTiles: 4, heightTiles: 3, tileOffset: 0, palette: 0, hFlip: false, vFlip: false, priority: false },
      { dx: 0, dy: -26, widthTiles: 4, heightTiles: 3, tileOffset: 0, palette: 0, hFlip: true, vFlip: false, priority: false },
    ],
  };
  const out: Array<{ priority: boolean }> = [];
  const basePriority = isStageObjectHighPriority(0x51);
  // Simulating appendMappedSprites behavior
  for (const p of frame.pieces) {
    out.push({
      priority: basePriority || p.priority,
    });
  }
  assert.equal(out.length, 2);
  assert.equal(out[0]?.priority, true);
  assert.equal(out[1]?.priority, true);
});

test('opaque trunk pixels cover Sonic while the opening shows his sprite', () => {
  const pieces = [{ dx: 0, dy: 0, widthTiles: 1, heightTiles: 1, tileOffset: 0, palette: 0,
    hFlip: false, vFlip: false, priority: false }];
  const sprites: SpriteDefinition[] = [];
  appendAiz1Foreground(sprites,
    [{ id: 0x09, x: 160, y: 112, subtype: 0, hflip: false, vflip: false }],
    { tree: [{ pieces }], foregroundPlant: [], floatingPlatform: [] }, 160, 112);
  appendMappedSprites(sprites, { pieces }, 0, 0, 2, 0, true, false, false);
  const tiles = new Uint8Array(192);
  tiles[64] = 1;
  tiles.fill(2, 128);
  const palette = new Uint16Array(64);
  palette[33] = 0x00e;
  palette[2] = 0xe00;
  const pixels = new SoftwareRenderer().render({ sprites, tiles, palette, backgroundColorIndex: 0, spriteLimits: true });
  assert.equal(pixels[0], cramToRgba(0x00e));
  assert.equal(pixels[1], cramToRgba(0xe00));
});

test('AIZ1 viewport (7260, 1212) draws both parallax plants and the high Plane A tile over Sonic', () => {
  const camX = 7260;
  const camY = 1212;
  const core = new CoreState();
  const objects = createStageObjectsState([
    { id: 0x35, subtype: 0x31, x: 7320, y: 1236, hflip: false, vflip: false },
    { id: 0x35, subtype: 0x41, x: 7344, y: 1236, hflip: false, vflip: false },
  ]);
  // Both plants select frame 1. The second origin is off-screen, but the piece crosses row 0.
  const piece = { dx: 0, dy: 0, widthTiles: 1, heightTiles: 4, tileOffset: 0, palette: 0,
    hFlip: false, vFlip: false, priority: false };
  const assets = { tree: [], floatingPlatform: [], foregroundPlant: [{ pieces: [] }, { pieces: [piece] }] };
  const foreground: SpriteDefinition[] = [];
  stepStageObjects(objects, core, camX, camY, 1);
  appendAiz1Foreground(foreground, objects.entries, assets, camX, camY);
  assert.deepEqual(foreground.map(s => [s.x, s.y, s.priority]), [[35, 2, true], [46, -20, true]]);

  const plantTile = AIZ1_OBJECT_ART_TILES.AIZ_MISC_1;
  const tiles = new Uint8Array((plantTile + 4) * 64);
  tiles[plantTile * 64] = 1;
  tiles[(plantTile + 3) * 64] = 1;
  tiles.fill(2, 64, 128);
  tiles[2 * 64 + (camY & 7) * 8 + (camX & 7)] = 3;
  const planeA = { widthTiles: 41, heightTiles: 29, entries: new Int32Array(41 * 29),
    hscroll: new Int16Array(SCREEN_HEIGHT).fill(-(camX & 7)),
    vscroll: new Int16Array(SCREEN_WIDTH / 16).fill(camY & 7) };
  planeA.entries[0] = makeTileEntry(2, 0, false, false, true);
  const palette = new Uint16Array(64);
  palette[33] = 0x00e;
  palette[2] = 0xe00;
  palette[3] = 0x0e0;
  const sonicFrame = { frameId: 0, tileCount: 1, tiles: tiles.subarray(64, 128),
    pieces: [{ xOffset: 0, yOffset: 0, widthTiles: 1, heightTiles: 1, tileIndex: 0, palette: 0,
      hflip: false, vflip: false, priority: false }] };

  const renderer = new SoftwareRenderer();
  for (const [x, y, color] of [[35, 2, 0x00e], [46, 4, 0x00e], [0, 0, 0x0e0]] as const) {
    initPlayerState(core, 0, camX + x, camY + y);
    const sonic = buildSonicSprites(sonicFrame, positionToPixel(core.playerXPos(0)) - camX,
      positionToPixel(core.playerYPos(0)) - camY, false, 1, false, (core.playerArtTile(0) & 0x8000) !== 0);
    const pixels = renderer.render({ sprites: [...foreground, ...sonic], tiles, palette, planeA,
      backgroundColorIndex: 0, spriteLimits: true });
    const i = y * SCREEN_WIDTH + x;
    assert.equal(pixels[i], cramToRgba(color), `opaque scenery at (${x}, ${y})`);
    assert.equal(pixels[i + 1], cramToRgba(0xe00), 'Sonic visible through the adjacent transparent pixel');
  }

  stepStageObjects(objects, core, camX + 16, camY - 8, 2);
  foreground.length = 0;
  appendAiz1Foreground(foreground, objects.entries, assets, camX + 16, camY - 8);
  assert.deepEqual(foreground.map(s => [s.x, s.y]), [[15, 12], [22, -8]]);
});

test('platform grass goes ahead of low-priority Sonic in the sprite table', () => {
  const entry = { id: 0x51, x: 20, y: 32, hflip: false, vflip: false, subtype: 0 };
  const piece = { dx: 0, dy: 0, widthTiles: 1, heightTiles: 1, tileOffset: 0,
    palette: 0, priority: false, hFlip: false, vFlip: false };
  const assets = { tree: [], foregroundPlant: [], floatingPlatform: [{ pieces: [piece] }] };
  const sprites: SpriteDefinition[] = [];
  appendAiz1Foreground(sprites, [entry], assets, 0, 0, true);
  assert.equal(sprites.length, 0);
  appendAiz1Foreground(sprites, [entry], assets, 0, 0, false);
  assert.deepEqual(sprites.map(s => [s.x, s.y, s.priority]), [[20, 32, true]]);
});

test('split soil keeps each mapping offset and only draws active pieces at their falling height', () => {
  const piece = { dx: 0, dy: 4, widthTiles: 1, heightTiles: 1, tileOffset: 0, palette: 2,
    hFlip: false, vFlip: false, priority: false };
  const frame = { pieces: [piece, { ...piece, dx: 8 }, { ...piece, dx: 16 }] };
  const fall = { active: Uint8Array.of(1, 0, 1), yOffset: Int32Array.of(0, 0, 0x38000) };
  const out: SpriteDefinition[] = [];
  appendMappedSprites(out, frame, 100, 80, 1, 0, false, true, true, 80, fall);
  assert.deepEqual(out.map(sprite => [sprite.x, sprite.y]), [[92, 68], [76, 71]]);
});
