import { readMinibossVisuals } from './aiz1-miniboss-visuals.ts';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  AIZ1_MINIBOSS_MIN_ROM_SIZE,
  AIZ1_MINIBOSS_PALETTE_COLORS,
  AIZ1_MINIBOSS_ROM_OFFSETS,
  extractAiz1MinibossArt,
  parseAiz1MinibossMappings,
  readAiz1MinibossNemesis,
  readAiz1MinibossPalette,
} from './aiz1-miniboss-art.ts';
import { COMBINED_SIZE } from './rom.ts';

// Synthetic Nemesis streams from docs/specs/compression/nemesis.md (vectors N1, N2, N5 and N6).
const NEM_ONE_TILE_AA = Uint8Array.from([0x00, 0x01, 0x8a, 0x71, 0x00, 0xff, 0x00]);
const NEM_ONE_TILE_BB = Uint8Array.from([
  0x00, 0x01, 0x8b, 0x08, 0x12, 0xff, ...new Array<number>(64).fill(0x12),
]);
const NEM_TWO_TILES_AA_XOR = Uint8Array.from([
  0x80, 0x02, 0x8a, 0x71, 0x00, 0x80, 0x72, 0x02, 0xff, 0x55, 0x55, 0x55, 0x54,
]);
const NEM_ONE_TILE_MIXED = Uint8Array.from([
  0x00, 0x01, 0xff,
  // bits('1111110000001' + '1111111100010' + '1111111110011'.repeat(7))
  ...packBits('1111110000001' + '1111111100010' + '1111111110011'.repeat(7)),
]);

function packBits(text: string): number[] {
  const out = new Array<number>(Math.ceil(text.length / 8)).fill(0);
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '1') out[i >> 3] = (out[i >> 3] ?? 0) | (1 << (7 - (i & 7)));
  }
  return out;
}

function writeU16BE(rom: Uint8Array, offset: number, value: number): void {
  rom[offset] = (value >> 8) & 0xff;
  rom[offset + 1] = value & 0xff;
}

/** Piece bytes: y.b, size.b, tile.w, x.w. */
function piece(y: number, size: number, tile: number, x: number): number[] {
  return [y & 0xff, size, (tile >> 8) & 0xff, tile & 0xff, (x >> 8) & 0xff, x & 0xff];
}

function writeMappings(rom: Uint8Array, base: number, frames: number[][][]): void {
  // Offset table first, then each frame as count.w + pieces.
  let cursor = frames.length * 2;
  frames.forEach((pieces, index) => {
    writeU16BE(rom, base + index * 2, cursor);
    writeU16BE(rom, base + cursor, pieces.length);
    pieces.forEach((bytes, p) => rom.set(bytes, base + cursor + 2 + p * 6));
    cursor += 2 + pieces.length * 6;
  });
}

function createSyntheticRom(): Uint8Array {
  const rom = new Uint8Array(AIZ1_MINIBOSS_MIN_ROM_SIZE);
  const o = AIZ1_MINIBOSS_ROM_OFFSETS;
  rom.set(NEM_ONE_TILE_AA, o.ART_NEM_SHIP);
  rom.set(NEM_ONE_TILE_BB, o.ART_NEM_SMALL);
  rom.set(NEM_TWO_TILES_AA_XOR, o.ART_NEM_FIRE);
  rom.set(NEM_ONE_TILE_MIXED, o.ART_NEM_EXPLOSION);
  writeMappings(rom, o.MAP_SHIP, [
    [piece(0xe0, 0x0f, 0xe805, -32), piece(0x08, 0x05, 0x1007, 16)],
    [],
  ]);
  writeMappings(rom, o.MAP_SMALL, [[piece(0xf4, 0x0a, 0x0000, -12)]]);
  writeMappings(rom, o.MAP_FLAME, [[piece(0xec, 0x0f, 0x0000, -20)], [piece(0xf0, 0x0f, 0x0010, -16)]]);
  for (let i = 0; i < AIZ1_MINIBOSS_PALETTE_COLORS; i++) writeU16BE(rom, o.PALETTE + i * 2, 0x0eee - i * 0x22);
  return rom;
}

test('AIZ1 miniboss offsets follow aiz1-miniboss.md "Arte e animacao"', () => {
  assert.deepEqual(AIZ1_MINIBOSS_ROM_OFFSETS, {
    ART_NEM_SHIP: 0x364bf2,
    ART_NEM_SMALL: 0x3671a2,
    ART_NEM_FIRE: 0x37fb50,
    ART_NEM_EXPLOSION: 0x0d73ce,
    PALETTE: 0x06917c,
    MAP_SHIP: 0x3624d0,
    MAP_SMALL: 0x3625ea,
    MAP_FLAME: 0x36165c,
  });
  assert.equal(AIZ1_MINIBOSS_MIN_ROM_SIZE, 0x400000);
  assert.equal(AIZ1_MINIBOSS_PALETTE_COLORS, 16);
});

test('readAiz1MinibossNemesis decompresses at the offset and unpacks 4bpp tiles to one byte per pixel', () => {
  const rom = createSyntheticRom();
  const ship = readAiz1MinibossNemesis(rom, AIZ1_MINIBOSS_ROM_OFFSETS.ART_NEM_SHIP);
  assert.equal(ship.tileCount, 1);
  assert.equal(ship.compressedSize, 7);
  assert.equal(ship.tiles.length, 64);
  assert.ok(ship.tiles.every((pixel) => pixel === 0xa));

  const small = readAiz1MinibossNemesis(rom, AIZ1_MINIBOSS_ROM_OFFSETS.ART_NEM_SMALL);
  assert.equal(small.tileCount, 1);
  assert.ok(small.tiles.every((pixel) => pixel === 0xb));

  const fire = readAiz1MinibossNemesis(rom, AIZ1_MINIBOSS_ROM_OFFSETS.ART_NEM_FIRE);
  assert.equal(fire.tileCount, 2);
  assert.equal(fire.tiles.length, 128);
  assert.ok(fire.tiles.every((pixel) => pixel === 0xa));

  const explosion = readAiz1MinibossNemesis(rom, AIZ1_MINIBOSS_ROM_OFFSETS.ART_NEM_EXPLOSION);
  assert.equal(explosion.tileCount, 1);
  assert.deepEqual(Array.from(explosion.tiles.subarray(0, 8)), [1, 2, 2, 2, 2, 2, 2, 2]);
  assert.ok(explosion.tiles.subarray(8).every((pixel) => pixel === 3));
});

test('parseAiz1MinibossMappings reads frame count, 6-byte pieces, sizes, signs and tile word flags', () => {
  const rom = createSyntheticRom();
  const ship = parseAiz1MinibossMappings(rom, AIZ1_MINIBOSS_ROM_OFFSETS.MAP_SHIP);
  assert.equal(ship.length, 2);
  assert.equal(ship[0]?.frameId, 0);
  assert.equal(ship[1]?.pieces.length, 0);
  assert.deepEqual(ship[0]?.pieces[0], {
    xOffset: -32,
    yOffset: -32,
    widthTiles: 4,
    heightTiles: 4,
    tileIndex: 5,
    palette: 3,
    priority: true,
    hFlip: true,
    vFlip: false,
  });
  assert.deepEqual(ship[0]?.pieces[1], {
    xOffset: 16,
    yOffset: 8,
    widthTiles: 2,
    heightTiles: 2,
    tileIndex: 7,
    palette: 0,
    priority: false,
    hFlip: false,
    vFlip: true,
  });

  const small = parseAiz1MinibossMappings(rom, AIZ1_MINIBOSS_ROM_OFFSETS.MAP_SMALL);
  assert.equal(small.length, 1);
  assert.equal(small[0]?.pieces[0]?.widthTiles, 3);
  assert.equal(small[0]?.pieces[0]?.heightTiles, 3);
  assert.equal(small[0]?.pieces[0]?.xOffset, -12);

  const flame = parseAiz1MinibossMappings(rom, AIZ1_MINIBOSS_ROM_OFFSETS.MAP_FLAME);
  assert.equal(flame.length, 2);
  assert.equal(flame[1]?.pieces[0]?.tileIndex, 0x10);
});

test('readAiz1MinibossPalette returns 16 big-endian CRAM words', () => {
  const rom = createSyntheticRom();
  const palette = readAiz1MinibossPalette(rom);
  assert.equal(palette.length, 16);
  assert.equal(palette[0], 0x0eee);
  assert.equal(palette[1], 0x0ecc);
  assert.equal(palette[15], 0x0eee - 15 * 0x22);
});

test('extractAiz1MinibossArt gathers every resource from the synthetic image', () => {
  const art = extractAiz1MinibossArt(createSyntheticRom());
  assert.equal(art.shipArt.tileCount, 1);
  assert.equal(art.smallArt.tileCount, 1);
  assert.equal(art.fireArt.tileCount, 2);
  assert.equal(art.explosionArt.tileCount, 1);
  assert.equal(art.shipFrames.length, 2);
  assert.equal(art.smallFrames.length, 1);
  assert.equal(art.flameFrames.length, 2);
  assert.equal(art.palette.length, 16);
});

test('AIZ1 miniboss extraction rejects short images and malformed data', () => {
  assert.throws(() => extractAiz1MinibossArt(new Uint8Array(0x1000)), /expected at least/);
  assert.throws(() => readAiz1MinibossPalette(new Uint8Array(0x1000)), /expected at least/);

  // Offset table whose first word is zero, odd, or too large to be a frame table.
  for (const bad of [0, 3, 0x0202]) {
    const rom = createSyntheticRom();
    writeU16BE(rom, AIZ1_MINIBOSS_ROM_OFFSETS.MAP_SHIP, bad);
    assert.throws(
      () => parseAiz1MinibossMappings(rom, AIZ1_MINIBOSS_ROM_OFFSETS.MAP_SHIP),
      /invalid offset table size/,
    );
  }

  // A frame declaring an absurd piece count is refused instead of read past its data.
  const rom = createSyntheticRom();
  writeU16BE(rom, AIZ1_MINIBOSS_ROM_OFFSETS.MAP_SMALL + 2, 0x7fff);
  assert.throws(() => parseAiz1MinibossMappings(rom, AIZ1_MINIBOSS_ROM_OFFSETS.MAP_SMALL), /declares 32767 pieces/);

  // A frame pointer past the end of the image.
  const tail = new Uint8Array(AIZ1_MINIBOSS_MIN_ROM_SIZE);
  writeU16BE(tail, AIZ1_MINIBOSS_MIN_ROM_SIZE - 2, 2);
  assert.throws(() => parseAiz1MinibossMappings(tail, AIZ1_MINIBOSS_MIN_ROM_SIZE - 2), RangeError);

  // Zeroed data is not a Nemesis stream (tile count zero).
  assert.throws(() => readAiz1MinibossNemesis(new Uint8Array(AIZ1_MINIBOSS_MIN_ROM_SIZE), 0x1000));
});

function tryLoadMountedRom(): Uint8Array | undefined {
  const romDir = '/rom';
  let entries: string[];
  try {
    entries = readdirSync(romDir).sort();
  } catch {
    return undefined;
  }
  for (const entry of entries) {
    if (!/\.(md|bin|gen)$/i.test(entry)) continue;
    const full = join(romDir, entry);
    try {
      if (statSync(full).size === COMBINED_SIZE) return new Uint8Array(readFileSync(full));
    } catch {
      // Ignore unreadable entries.
    }
  }
  return undefined;
}

test('real /rom extracts the AIZ1 miniboss art, mappings and palette at runtime when mounted', () => {
  const rom = tryLoadMountedRom();
  if (rom === undefined) return;

  const art = extractAiz1MinibossArt(rom);

  // The four Nemesis offsets of aiz1-miniboss.md decode to valid streams: whole, non-blank tiles
  // that stay inside the image.
  const arts = [
    ['ship', AIZ1_MINIBOSS_ROM_OFFSETS.ART_NEM_SHIP, art.shipArt],
    ['small', AIZ1_MINIBOSS_ROM_OFFSETS.ART_NEM_SMALL, art.smallArt],
    ['fire', AIZ1_MINIBOSS_ROM_OFFSETS.ART_NEM_FIRE, art.fireArt],
    ['explosion', AIZ1_MINIBOSS_ROM_OFFSETS.ART_NEM_EXPLOSION, art.explosionArt],
  ] as const;
  for (const [name, offset, asset] of arts) {
    assert.ok(asset.tileCount > 0, `${name} art has tiles`);
    assert.equal(asset.tiles.length, asset.tileCount * 64, `${name} art is whole tiles`);
    assert.ok(asset.compressedSize > 0 && offset + asset.compressedSize <= rom.byteLength, `${name} art stays in the ROM`);
    assert.ok(asset.tiles.every((pixel) => pixel < 16), `${name} pixels are 4-bit`);
    assert.ok(asset.tiles.some((pixel) => pixel !== 0), `${name} art is not blank`);
  }

  // Each 6-byte mapping table has a positive frame count, every frame has pieces, and every piece
  // points inside the tiles decoded for its table.
  const checks: Array<[string, typeof art.shipFrames, number]> = [
    ['ship', art.shipFrames, art.shipArt.tileCount],
    ['small', art.smallFrames, art.smallArt.tileCount],
    ['flame', art.flameFrames, art.fireArt.tileCount],
  ];
  for (const [name, frames, tileCount] of checks) {
    assert.ok(frames.length > 0, `${name} mappings have frames`);
    for (const frame of frames) {
      assert.ok(frame.pieces.length > 0, `${name} frame ${frame.frameId} has pieces`);
      for (const p of frame.pieces) {
        assert.ok(
          p.tileIndex + p.widthTiles * p.heightTiles <= tileCount,
          `${name} frame ${frame.frameId} piece stays inside the decoded tiles`,
        );
      }
    }
  }

  const visual = readMinibossVisuals(rom, art);
  assert.equal(visual.accessories.length, 2);
  assert.equal(visual.launchers.length, 3);
  assert.equal(visual.combatLaunchers.length, 3);
  assert.equal(new Set(visual.hitColors.map(({ index }) => index)).size, 4);
  assert.ok(visual.hitColors.every(({ index, light, normal }) => index > 0 && index < 16 && light !== normal));
  for (const cycle of [visual.engineCycle, visual.opening, visual.openingCombat,
    visual.closing, visual.flash, visual.missileCycle]) {
    assert.ok(cycle.length && cycle.every(id => art.shipFrames[id]?.pieces.length));
  }
  assert.ok(visual.tongue.every(id => art.flameFrames[id]?.pieces.length));
  assert.ok(visual.impact.every(id => visual.explosionFrames[id]?.pieces.length));
  assert.ok(visual.explosionFrames.every(frame => frame.pieces.every(p =>
    p.tileIndex + p.widthTiles * p.heightTiles <= art.explosionArt.tileCount)));

  // Palette: 16 valid Mega Drive CRAM words, with a transparent first color.
  assert.equal(art.palette.length, 16);
  assert.equal(art.palette[0], 0);
  assert.ok(art.palette.every((word) => (word & ~0x0eee) === 0));
  assert.ok(art.palette.some((word) => word !== 0));
});
