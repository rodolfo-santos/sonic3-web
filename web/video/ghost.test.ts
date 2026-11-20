import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { GhostAnimation, GhostArt, placeGhostFrame, type GhostManifest } from './ghost.ts';

const manifest: GhostManifest = JSON.parse(readFileSync('docs/specs/characters/ghost/ghost.json', 'utf8'));
const [width, height] = manifest.atlasSize;
const pixels = new Uint8ClampedArray(width * height * 4);
// The first piece in idle-01 starts at atlas (16,8) and is four tiles high.
pixels.set([0, 0, 0, 255], (8 * width + 16) * 4);
pixels.set([255, 73, 73, 255], (8 * width + 24) * 4);
pixels.set([255, 255, 255, 255], (40 * width + 16) * 4);

test('the artist atlas maps opaque black, transparent pixels and column-major pieces to the character palette', () => {
  const art = new GhostArt(manifest, pixels);
  const idle = art.frame('idle-01');
  assert.equal(idle.tileCount, 20);
  assert.deepEqual(idle.pieces.map(p => [p.xOffset, p.yOffset, p.tileIndex, p.palette]),
    [[-19, -21, 0, 4], [-19, 11, 16, 4]]);
  assert.equal(idle.tiles[0], 1);
  assert.equal(idle.tiles[1], 0);
  assert.equal(idle.tiles[4 * 64], 11);
  assert.equal(idle.tiles[16 * 64], 7);
  assert.equal(art.normalPalette[11], 0x44e);
  assert.equal(art.alternatePalette[11], 0x24e);
  assert.equal(art.superPalette[11], 0x44e);
  assert.equal(manifest.frames.length, 132);
  assert.equal(Object.keys(manifest.animations).length, 42);
  for (const frame of manifest.frames) {
    const extracted = art.frame(frame.id);
    assert.ok(extracted.tileCount > 0 && extracted.tileCount <= 49);
    assert.equal(extracted.tiles.length, extracted.tileCount * 64);
  }
});

test('Ghost animation preserves authored tick durations, action transitions and Spin Dash intro loop', () => {
  const art = new GhostArt(manifest, pixels);
  const animation = new GhostAnimation(art);
  for (let i = 0; i < 15; i++) assert.equal(animation.step('idle'), art.frame('idle-01'));
  assert.equal(animation.step('idle'), art.frame('idle-02'));
  const expected = [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 4, 4, 3, 3, 4];
  for (const n of expected) assert.equal(animation.step('dash'), art.frame(`dash-0${n}`));
  for (let i = 0; i < 80; i++) animation.step('hurt');
  assert.equal(animation.step('hurt'), art.frame('hurt-03'));
  assert.equal(animation.step('walk'), art.frame('walk-01'));
  assert.equal(animation.step('hurt'), art.frame('hurt-01'));
  for (let i = 0; i < 24; i++) animation.step('idle');
  animation.reset();
  assert.equal(animation.step('idle'), art.frame('idle-01'));
});

test('mirrored grip anchors meet vine handles and wall pushing keeps the soles at floor height', () => {
  const art = new GhostArt(manifest, pixels);
  const hanging = art.frame('hang-01');
  const pushing = art.frame('push-01');
  assert.deepEqual(hanging.grip, [1, -23]);
  assert.deepEqual(pushing.grip, [29, 4]);
  assert.deepEqual(pushing.feet, [0, 19]);
  const handle = { kind: 'grip', x: 100, y: 80 } as const;
  const wall = { kind: 'push', x: 100, y: 80 } as const;
  assert.deepEqual(placeGhostFrame(hanging, false, handle), { x: 99, y: 103 });
  assert.deepEqual(placeGhostFrame(hanging, true, handle), { x: 101, y: 103 });
  assert.deepEqual(placeGhostFrame(pushing, false, wall), { x: 71, y: 61 });
  assert.deepEqual(placeGhostFrame(pushing, true, wall), { x: 129, y: 61 });
  assert.equal(placeGhostFrame(art.frame('idle-01'), true, handle), undefined);
});

test('Ghost plays six transformation drawings once, then cycles the four hovering drawings at rest', () => {
  const art = new GhostArt(manifest, pixels);
  const animation = new GhostAnimation(art);
  for (const [id, ticks] of [[1, 5], [2, 5], [3, 5], [4, 5], [5, 6], [6, 6]] as const) {
    for (let i = 0; i < ticks; i++) assert.equal(animation.step('transform'), art.frame(`transform-0${id}`));
  }
  assert.equal(animation.step('transform'), art.frame('transform-06'));
  for (const id of [1, 2, 3, 4, 1]) {
    for (let i = 0; i < 8; i++) assert.equal(animation.step('super'), art.frame(`super-0${id}`));
  }
  assert.equal(animation.step('super-run'), art.frame('super-run-01'));
  assert.equal(animation.step('transform'), art.frame('transform-01'));
});
