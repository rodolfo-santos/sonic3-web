import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AnimScriptPlayer,
  extractDplcFrame,
  parseAnimScripts,
  RHINOBOT_FRAME_COUNT,
  RHINOBOT_TABLES,
  type DplcTables,
} from './dplc-sprites.ts';

const ART = 0x100;
const MAP = 0x400;
const DPLC = 0x500;
const ANIM = 0x600;
const TABLES: DplcTables = { artOffset: ART, mapOffset: MAP, dplcOffset: DPLC };

function w(rom: Uint8Array, at: number, v: number): void {
  rom[at] = (v >> 8) & 0xff;
  rom[at + 1] = v & 0xff;
}

/** 2 frames: frame 0 empty; frame 1 = one piece (4x2 tiles, hflip) loading tiles 3..4 then 7. */
function makeRom(): Uint8Array {
  const rom = new Uint8Array(0x800);
  // art: tile n filled with value n+1 (nibbles)
  for (let t = 0; t < 16; t++) {
    for (let i = 0; i < 32; i++) rom[ART + t * 32 + i] = ((t + 1) << 4) | (t + 1);
  }
  // mapping table
  w(rom, MAP, 4);
  w(rom, MAP + 2, 6);
  w(rom, MAP + 4, 0); // frame 0 at +4: zero pieces (table offsets rel. to MAP)
  w(rom, MAP + 6, 1); // frame 1 at +6: 1 piece
  rom[MAP + 8] = 0xf8; // y = -8
  rom[MAP + 9] = 0x0d; // width 4 (3+1), height 2 (1+1)
  w(rom, MAP + 10, 0x0800 | 0x0002); // hflip, tile index 2
  w(rom, MAP + 12, 0xffe0); // x = -32
  // DPLC table
  w(rom, DPLC, 4);
  w(rom, DPLC + 2, 6);
  w(rom, DPLC + 4, 0);
  w(rom, DPLC + 6, 2); // 2 entries
  w(rom, DPLC + 8, (1 << 12) | 3); // 2 tiles from 3
  w(rom, DPLC + 10, (0 << 12) | 7); // 1 tile from 7
  // animation scripts: anim0 = delay 1, frames [0,1], loop; anim1 = delay 5, [1], goto 0
  w(rom, ANIM, 4);
  w(rom, ANIM + 2, 10);
  rom.set([1, 0, 1, 0xff], ANIM + 4); // pad to 6 bytes of room: delay,0,1,$FF
  rom.set([5, 1, 0xfd, 0], ANIM + 10);
  return rom;
}

test('extractDplcFrame unpacks DPLC tiles and parses the mapping piece', () => {
  const rom = makeRom();
  const empty = extractDplcFrame(rom, TABLES, 0);
  assert.equal(empty.pieces.length, 0);
  assert.equal(empty.tileCount, 0);

  const f = extractDplcFrame(rom, TABLES, 1);
  assert.equal(f.tileCount, 3);
  assert.equal(f.tiles.length, 3 * 64);
  assert.equal(f.tiles[0], 4); // tile 3 (value 4)
  assert.equal(f.tiles[64], 5); // tile 4
  assert.equal(f.tiles[128], 8); // tile 7
  const p = f.pieces[0]!;
  assert.equal(p.yOffset, -8);
  assert.equal(p.xOffset, -32);
  assert.equal(p.widthTiles, 4);
  assert.equal(p.heightTiles, 2);
  assert.equal(p.tileIndex, 2);
  assert.equal(p.hflip, true);
  assert.equal(p.vflip, false);
});

test('parseAnimScripts reads delays, frames and terminators', () => {
  const scripts = parseAnimScripts(makeRom(), ANIM, 2);
  assert.deepEqual(scripts[0], { delay: 1, frames: [0, 1], end: 'loop', target: 0 });
  assert.deepEqual(scripts[1], { delay: 5, frames: [1], end: 'goto', target: 0 });
});

test('AnimScriptPlayer: each frame lasts delay+1 ticks and loops', () => {
  const scripts = parseAnimScripts(makeRom(), ANIM, 2);
  const p = new AnimScriptPlayer(scripts);
  p.anim = 0;
  const seen: number[] = [];
  for (let t = 0; t < 8; t++) seen.push(p.step());
  assert.deepEqual(seen, [0, 0, 1, 1, 0, 0, 1, 1]);
});

test('AnimScriptPlayer: goto switches animation after the last frame (6 ticks, then anim 0)', () => {
  const scripts = parseAnimScripts(makeRom(), ANIM, 2);
  const p = new AnimScriptPlayer(scripts);
  p.anim = 1;
  const seen: number[] = [];
  for (let t = 0; t < 8; t++) seen.push(p.step());
  assert.deepEqual(seen, [1, 1, 1, 1, 1, 1, 0, 0]);
  assert.equal(p.anim, 0);
});

test('AnimScriptPlayer: changing anim restarts and shows the first frame on the same tick', () => {
  const scripts = parseAnimScripts(makeRom(), ANIM, 2);
  const p = new AnimScriptPlayer(scripts);
  p.anim = 0;
  p.step();
  p.step();
  p.step(); // now frame 1
  p.anim = 1;
  assert.equal(p.step(), 1);
  p.anim = 0;
  assert.equal(p.step(), 0);
});

// S3K-style DPLC (Rhinobot): list count minus 1, entry = first tile in the high 12 bits, tiles - 1 in the low 4.
const S3K_TABLES: DplcTables = { artOffset: ART, mapOffset: MAP, dplcOffset: DPLC, format: 's3k' };

function makeS3kRom(): Uint8Array {
  const rom = new Uint8Array(0x800);
  for (let t = 0; t < 16; t++) {
    for (let i = 0; i < 32; i++) rom[ART + t * 32 + i] = ((t + 1) << 4) | (t + 1);
  }
  // mapping: 2 frames, each with zero pieces (only the DPLC is exercised here)
  w(rom, MAP, 4);
  w(rom, MAP + 2, 6);
  w(rom, MAP + 4, 0);
  w(rom, MAP + 6, 0);
  // DPLC table: 2 lists
  w(rom, DPLC, 4);
  w(rom, DPLC + 2, 10);
  w(rom, DPLC + 4, 1); // frame 0: 2 entries (count - 1)
  w(rom, DPLC + 6, (0 << 4) | 1); // tiles 0..1
  w(rom, DPLC + 8, (6 << 4) | 0); // tile 6
  w(rom, DPLC + 10, 0); // frame 1: 1 entry
  w(rom, DPLC + 12, (9 << 4) | 3); // tiles 9..12
  return rom;
}

test('extractDplcFrame (s3k format) loads each frame from its own art range', () => {
  const rom = makeS3kRom();
  const f0 = extractDplcFrame(rom, S3K_TABLES, 0);
  assert.equal(f0.tileCount, 3);
  assert.equal(f0.tiles[0], 1); // art tile 0
  assert.equal(f0.tiles[64], 2); // art tile 1
  assert.equal(f0.tiles[128], 7); // art tile 6
  const f1 = extractDplcFrame(rom, S3K_TABLES, 1);
  assert.equal(f1.tileCount, 4);
  assert.equal(f1.tiles[0], 10); // art tile 9: not what frame 0 left in VRAM
  assert.equal(f1.tiles[3 * 64], 13); // art tile 12
});

test('Rhinobot constants follow rhinobot-art.md (8 frames, DPLC before the mapping)', () => {
  assert.equal(RHINOBOT_FRAME_COUNT, 8);
  assert.equal(RHINOBOT_TABLES.format, 's3k');
  assert.equal(RHINOBOT_TABLES.dplcOffset, 0x36156e);
  assert.equal(RHINOBOT_TABLES.mapOffset, 0x3615a8);
  assert.equal(RHINOBOT_TABLES.artOffset, 0x36732a);
});
