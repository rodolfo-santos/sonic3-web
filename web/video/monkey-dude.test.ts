import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SpriteDefinition } from '../../src/core/frame/scene.ts';
import { AIZ1_OBJECT_ROM_OFFSETS, AIZ1_OBJECT_ART_TILES, readMonkeyDudeFrames } from '../../src/original/level-objects.ts';
import { appendMonkeyArm, appendMonkeyCoconut } from './object-visuals.ts';

test('all five arm pieces use engine positions and the released coconut uses the seventh ROM frame', () => {
  const base = AIZ1_OBJECT_ROM_OFFSETS.MAP_MONKEY_DUDE;
  const image = new Uint8Array(base + 80);
  for (let i = 0; i < 7; i++) {
    const large = i === 6;
    const off = 16 + i * 8;
    image[base + 2 * i + 1] = off;
    image.set([0, 1, large ? 248 : 252, large ? 5 : 0, i === 4 ? 16 : 0, i, 255, large ? 248 : 252], base + off);
  }
  const frames = readMonkeyDudeFrames(image);
  assert.equal(frames.length, 7);
  const x = Int16Array.of(200, 202, 209, 214, 219);
  const y = Int16Array.of(110, 114, 111, 109, 105);
  const out: SpriteDefinition[] = [];
  for (const handFrame of [6, 4] as const) {
    out.length = 0;
    appendMonkeyArm(out, frames, { x, y, handFrame }, 100, 80, true, false);
    assert.equal(out.length, 5);
    assert.deepEqual(out.map(s => s.baseTileId - AIZ1_OBJECT_ART_TILES.MONKEY_DUDE), [3, 3, 3, 3, handFrame]);
    assert.deepEqual(out.map(s => [s.x + s.widthTiles * 4, s.y + s.heightTiles * 4]),
      [[100, 30], [102, 34], [109, 31], [114, 29], [119, 25]]);
    assert.ok(out.every(s => s.hflip && s.palette === 1 && !s.priority));
    assert.equal(out[4]?.vflip, handFrame === 4);
  }
  out.length = 0;
  appendMonkeyCoconut(out, frames, 119, 25);
  assert.deepEqual(out.map(s => [s.x, s.y, s.widthTiles, s.heightTiles, s.palette, s.baseTileId]),
    [[111, 17, 2, 2, 0, AIZ1_OBJECT_ART_TILES.MONKEY_DUDE + 6]]);
});
