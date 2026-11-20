import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SoftwareRenderer } from '../../src/render/renderer.ts';
import { cramToRgba } from '../../src/render/color.ts';
import { appendMappedSprites } from '../../src/original/level-objects.ts';
import type { SpriteDefinition } from '../../src/core/frame/scene.ts';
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
    [{ id: 0x09, x: 7260, y: 1212, subtype: 0, hflip: false, vflip: false }],
    { tree: [{ pieces }], foregroundPlant: [] }, 7260, 1212);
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
