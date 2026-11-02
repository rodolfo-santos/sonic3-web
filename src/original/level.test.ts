import assert from 'node:assert/strict';
import { statSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { AIZ1_ROM_OFFSETS, loadAngelIslandAct1, unpackTiles } from './level.ts';
import type { PlaneDefinition } from '../core/frame/scene.ts';

function hex(str: string): Uint8Array {
  const clean = str.replace(/\s+/g, '');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return bytes;
}

function concat(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((acc, a) => acc + a.length, 0);
  const res = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) {
    res.set(a, off);
    off += a.length;
  }
  return res;
}

function createSynthetic4MibRom(): Uint8Array {
  const rom = new Uint8Array(4 * 1024 * 1024);
  const copy256 = hex('FF F8 FF');
  const repeat7: Uint8Array[] = [];
  for (let i = 0; i < 7; i++) repeat7.push(copy256);
  const repeat8: Uint8Array[] = [];
  for (let i = 0; i < 8; i++) repeat8.push(copy256);

  // Kosinski stream producing 4096 bytes of 0x01
  const kos4096 = concat(
    hex('55 55 01'),
    concat(...repeat7),
    hex('55 55'),
    concat(...repeat8),
    hex('05 00 FF F8 FE 00 00 00'),
  );
  const kosM4096 = concat(hex('10 00'), kos4096);

  rom.set(kosM4096, AIZ1_ROM_OFFSETS.TILES_PRIMARY_KOSM);
  rom.set(kosM4096, AIZ1_ROM_OFFSETS.TILES_SECONDARY_KOSM);
  rom.set(kos4096, AIZ1_ROM_OFFSETS.BLOCKS_PRIMARY_KOS);
  rom.set(kos4096, AIZ1_ROM_OFFSETS.BLOCKS_SECONDARY_KOS);
  rom.set(kos4096, AIZ1_ROM_OFFSETS.CHUNKS_128_KOS);

  // Layout: 2 cols x 2 rows FG and BG
  const lb = AIZ1_ROM_OFFSETS.LAYOUT_AIZ1;
  rom[lb + 0] = 0;
  rom[lb + 1] = 2; // fgCols = 2
  rom[lb + 2] = 0;
  rom[lb + 3] = 2; // bgCols = 2
  rom[lb + 4] = 0;
  rom[lb + 5] = 2; // fgRows = 2
  rom[lb + 6] = 0;
  rom[lb + 7] = 2; // bgRows = 2
  // Pointers for row 0 and row 1 (relative to 0x8000 -> offset 16 and 20)
  for (let r = 0; r < 2; r++) {
    const ptrFg = 0x8000 + 16 + r * 4;
    const ptrBg = 0x8000 + 18 + r * 4;
    rom[lb + 8 + r * 4] = (ptrFg >> 8) & 0xff;
    rom[lb + 8 + r * 4 + 1] = ptrFg & 0xff;
    rom[lb + 8 + r * 4 + 2] = (ptrBg >> 8) & 0xff;
    rom[lb + 8 + r * 4 + 3] = ptrBg & 0xff;
    rom[lb + 16 + r * 4] = 1;
    rom[lb + 16 + r * 4 + 1] = 1;
    rom[lb + 18 + r * 4] = 1;
    rom[lb + 18 + r * 4 + 1] = 1;
  }

  // Palette sample entries
  rom[AIZ1_ROM_OFFSETS.PALETTE_SONIC_TAILS + 4] = 0x0e;
  rom[AIZ1_ROM_OFFSETS.PALETTE_SONIC_TAILS + 5] = 0x66;
  rom[AIZ1_ROM_OFFSETS.PALETTE_AIZ_INTRO + 2] = 0x0e;
  rom[AIZ1_ROM_OFFSETS.PALETTE_AIZ_INTRO + 3] = 0xee;

  return rom;
}

test('unpackTiles converts 4-bit Mega Drive tile nibbles into 1-byte-per-pixel array', () => {
  // 1 tile = 32 bytes (8 lines of 4 bytes each = 64 pixels)
  const tileBytes = new Uint8Array(32);
  // Line 0: bytes 0x12, 0x34, 0x56, 0x78 -> pixels 1, 2, 3, 4, 5, 6, 7, 8
  tileBytes[0] = 0x12;
  tileBytes[1] = 0x34;
  tileBytes[2] = 0x56;
  tileBytes[3] = 0x78;

  const unpacked = unpackTiles(tileBytes, new Uint8Array(0));
  assert.equal(unpacked.length, 64);
  assert.equal(unpacked[0], 1);
  assert.equal(unpacked[1], 2);
  assert.equal(unpacked[2], 3);
  assert.equal(unpacked[3], 4);
  assert.equal(unpacked[4], 5);
  assert.equal(unpacked[5], 6);
  assert.equal(unpacked[6], 7);
  assert.equal(unpacked[7], 8);
});

test('loadAngelIslandAct1 rejects ROM sizes below 4 MiB', () => {
  assert.throws(() => loadAngelIslandAct1(new Uint8Array(4 * 1024 * 1024 - 1)), /Invalid ROM size/);
  assert.throws(() => loadAngelIslandAct1(new Uint8Array(1024)), /Invalid ROM size/);
});

function findRealRom(): Uint8Array | undefined {
  const candidates = [
    process.env.SONIC3_ROM_PATH,
    '/rom/Sonic & Knuckles + Sonic The Hedgehog 3 (USA).md',
    '/Users/rodolfo/sonic3-rom/Sonic & Knuckles + Sonic The Hedgehog 3 (USA).md',
  ];
  for (const c of candidates) {
    if (!c) continue;
    try {
      const s = statSync(c);
      if (s.isFile() && s.size === 4 * 1024 * 1024) {
        return new Uint8Array(readFileSync(c));
      }
    } catch {
      // Candidate path not accessible or missing
    }
  }
  return undefined;
}

test('loadAngelIslandAct1 extracts stage data from synthetic and real ROMs', () => {
  const synLevel = loadAngelIslandAct1(createSynthetic4MibRom());
  assert.equal(synLevel.fgCols, 2);
  assert.equal(synLevel.bgCols, 2);
  assert.equal(synLevel.fgRows, 2);
  assert.equal(synLevel.bgRows, 2);
  assert.equal(synLevel.palette.length, 64);
  assert.equal(synLevel.palette[2], 0x0e66);
  assert.equal(synLevel.palette[17], 0x0eee);
  assert.notEqual(synLevel.getTileEntryAt(16, 16, 'fg'), 0);
  assert.equal(synLevel.getTileEntryAt(-10, 100, 'fg'), 0);
  assert.equal(synLevel.getTileEntryAt(100, -10, 'fg'), 0);
  assert.equal(synLevel.getTileEntryAt(100000, 100, 'fg'), 0);

  const synPlane: PlaneDefinition = {
    widthTiles: 64,
    heightTiles: 32,
    entries: new Int32Array(64 * 32),
    hscroll: new Int16Array(224),
    vscroll: new Int16Array(20),
  };
  synLevel.populatePlaneWindow(synPlane, 0, 0, 'fg');
  assert(synPlane.entries.some((e) => e !== 0), 'Expected non-zero plane entries in synthetic window');

  const rom = findRealRom();
  if (!rom) return;

  const level = loadAngelIslandAct1(rom);

  // 1. Level Dimensions
  assert.equal(level.fgCols, 97);
  assert.equal(level.bgCols, 66);
  assert.equal(level.fgRows, 13);
  assert.equal(level.bgRows, 11);

  // 2. Chunks and Blocks count
  // 600 blocks total * 4 words = 2400 words
  assert.equal(level.blockWords.length, 2400);
  // 256 chunks total * 64 words = 16384 words
  assert.equal(level.chunkWords.length, 16384);

  // 3. Tiles count: 977 tiles * 64 bytes = 62528 bytes
  assert.equal(level.tiles.length, 62528);

  // 4. Palette: 64 entries
  assert.equal(level.palette.length, 64);
  // Sonic blue highlight at line 0 index 2 (0x0e66)
  assert.equal(level.palette[2], 0x0e66);
  // AIZ Intro sky color at line 1 index 1 (0x0eee)
  assert.equal(level.palette[17], 0x0eee);

  // 5. Collision tables
  assert.equal(level.collision.angleArray.length, 256);
  assert.equal(level.collision.heightMaps.length, 4096);
  assert.equal(level.collision.heightMapsRot?.length, 4096);
  assert.equal(level.collision.solidIndexPrimary.length, 1536);
  assert.equal(level.collision.solidIndexSecondary.length, 1536);

  // 6. Terrain floor detection at start position
  const colResult = { dist: 0, angle: 0 };
  level.findFloor(5024, 1087, 'primary', colResult);
  assert.equal(colResult.dist, 0); // Exactly on the terrain surface at Y = 1087
  assert.equal(colResult.angle, 255); // Slight -1 step slope on natural terrain

  // 7. Start positions & Camera limits
  assert.equal(level.startPosition.x, 5024);
  assert.equal(level.startPosition.y, 1050);
  assert.equal(level.cameraLimits.minX, 4872);
  assert.equal(level.cameraLimits.maxX, 24576);

  // 7. Tile Entry at Start Position
  const tileEntry = level.getTileEntryAt(5024, 1050, 'fg');
  // Must return a non-zero tile entry on the ground
  assert.notEqual(tileEntry, 0);

  // Out of bounds queries return 0
  assert.equal(level.getTileEntryAt(-10, 100, 'fg'), 0);
  assert.equal(level.getTileEntryAt(100, -10, 'fg'), 0);
  assert.equal(level.getTileEntryAt(100000, 100, 'fg'), 0);

  // 8. Plane population helper
  const plane: PlaneDefinition = {
    widthTiles: 64,
    heightTiles: 32,
    entries: new Int32Array(64 * 32),
    hscroll: new Int16Array(224),
    vscroll: new Int16Array(20),
  };
  level.populatePlaneWindow(plane, 4872, 912, 'fg');
  // Check that plane entries are populated
  let nonZeroCount = 0;
  for (let i = 0; i < plane.entries.length; i++) {
    if (plane.entries[i] !== 0) nonZeroCount++;
  }
  assert(nonZeroCount > 0, 'Expected non-zero plane entries in visible window');
});
