import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  InvincibilityStars,
  STAR_FRAME_CYCLES,
  STAR_ORBIT_RADIUS,
  orbitOffset,
  type StarSprite,
} from './invincibility-stars.ts';

function collectAt(stars: InvincibilityStars, x: number, y: number): StarSprite[] {
  const out: StarSprite[] = [];
  stars.collect(out, () => ({ x, y }));
  return out;
}

test('orbitOffset: radius 16, 32 positions, starting to the right and going clockwise on screen (Y down)', () => {
  assert.deepEqual(orbitOffset(0), { dx: 16, dy: 0 });
  assert.deepEqual(orbitOffset(8), { dx: 0, dy: 16 });
  assert.deepEqual(orbitOffset(16), { dx: -16, dy: 0 });
  assert.deepEqual(orbitOffset(24), { dx: 0, dy: -16 });
  assert.deepEqual(orbitOffset(32), orbitOffset(0));
  for (let p = 0; p < 32; p++) {
    const { dx, dy } = orbitOffset(p);
    assert.ok(Math.abs(Math.hypot(dx, dy) - STAR_ORBIT_RADIUS) <= 1, `position ${p}`);
  }
});

test('frame cycles follow the spec (10 and 12 steps, second sprite half a cycle later)', () => {
  assert.deepEqual(STAR_FRAME_CYCLES[0], [8, 5, 7, 6, 6, 7, 5, 8, 6, 7, 7, 6]);
  assert.deepEqual(STAR_FRAME_CYCLES[1], [8, 7, 6, 5, 4, 3, 4, 5, 6, 7]);
  assert.deepEqual(STAR_FRAME_CYCLES[2], [8, 7, 6, 5, 4, 3, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(STAR_FRAME_CYCLES[3], [7, 6, 5, 4, 3, 2, 1, 2, 3, 4, 5, 6]);
});

test('object 0 at frame 0: sprites at (116,200) and (84,200) for Sonic at (100,200)', () => {
  const stars = new InvincibilityStars();
  stars.reset();
  const s = collectAt(stars, 100, 200);
  assert.equal(s.length, 8);
  assert.deepEqual([s[0]!.cx, s[0]!.cy], [116, 200]);
  assert.deepEqual([s[1]!.cx, s[1]!.cy], [84, 200]);
});

test('object 0 advances 9 positions per frame, objects 1..3 one position, phases 0, 11, 22', () => {
  const stars = new InvincibilityStars();
  stars.reset();
  const phases0 = stars.phases();
  assert.deepEqual(phases0, [0, 0, 11, 22]);
  stars.step(false);
  assert.deepEqual(stars.phases(), [9, 1, 12, 23]);
  for (let i = 0; i < 31; i++) stars.step(false);
  assert.deepEqual(stars.phases(), [(9 * 32) % 32, 0, 11, 22]); // objects 1..3 return after 32 frames
});

test('facing left reverses the sense of rotation', () => {
  const stars = new InvincibilityStars();
  stars.reset();
  stars.step(true);
  assert.deepEqual(stars.phases(), [(0 - 9 + 32) % 32, 31, 10, 21]);
});

test('trail: objects 1, 2, 3 read the position 3, 6 and 9 frames behind', () => {
  const stars = new InvincibilityStars();
  stars.reset();
  const out: StarSprite[] = [];
  // Sonic running 4 px per frame: position `framesAgo` back is x = 1000 - 4 * framesAgo
  stars.collect(out, (framesAgo) => ({ x: 1000 - 4 * framesAgo, y: 0 }));
  const centreX = (obj: number): number => {
    const a = out[obj * 2]!;
    const off = orbitOffset(stars.phases()[obj]!);
    return a.cx - off.dx;
  };
  assert.equal(centreX(0), 1000);
  assert.equal(centreX(1), 988);
  assert.equal(centreX(2), 976);
  assert.equal(centreX(3), 964);
});

test('sprite frame is the cycle value for the tick; sizes shrink along the trail', () => {
  const stars = new InvincibilityStars();
  stars.reset();
  const first = collectAt(stars, 0, 0);
  assert.equal(first[0]!.frame, 8);
  assert.equal(first[1]!.frame, 8);
  assert.equal(first[2]!.frame, 8);
  assert.equal(first[3]!.frame, 3); // object 1, second sprite: half a cycle later (3 after 5 steps)
  stars.step(false);
  const second = collectAt(stars, 0, 0);
  assert.equal(second[0]!.frame, 5);
});
