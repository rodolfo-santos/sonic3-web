import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AIZ1_ROM_OFFSETS,
  loadAngelIslandAct1,
  parseLevelObjects,
  parseLevelRings,
  unpackTiles,
} from './level.ts';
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
  rom[AIZ1_ROM_OFFSETS.PALETTE_AIZ_MAIN + 2] = 0x0e;
  rom[AIZ1_ROM_OFFSETS.PALETTE_AIZ_MAIN + 3] = 0xee;

  // Synthetic AIZ1_Rings ($1E5A16): 2 rings + $FFFF terminator (OBJ-5, docs/specs/level/objects.md:152)
  rom.set(hex('02 00 01 40 02 18 01 40 FF FF'), AIZ1_ROM_OFFSETS.RINGS_AIZ1);

  // Synthetic AIZ1_Sprites ($1E44DA): 1 object + $FFFF terminator (OBJ-1, docs/specs/level/objects.md:148)
  rom.set(hex('14 80 B3 E8 0D 02 FF FF 00 00 00 00'), AIZ1_ROM_OFFSETS.SPRITES_AIZ1);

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

test('loadAngelIslandAct1 extracts stage data from synthetic ROM', () => {
  const synLevel = loadAngelIslandAct1(createSynthetic4MibRom());
  assert.equal(synLevel.fgCols, 2);
  assert.equal(synLevel.bgCols, 2);
  assert.equal(synLevel.fgRows, 2);
  assert.equal(synLevel.bgRows, 2);
  assert.equal(synLevel.palette.length, 64);
  assert.equal(synLevel.palette[2], 0x0e66);
  assert.equal(synLevel.palette[17], 0x0eee);
  assert.equal(synLevel.palette[47], 0x020e);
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

  assert(synLevel.animatedTiles !== undefined);
  assert.equal(typeof synLevel.updateAnimatedTiles, 'function');
  const stepped = synLevel.updateAnimatedTiles(2, false);
  assert.equal(typeof stepped, 'boolean');

  // Rings and Objects extracted onto AngelIslandAct1Level
  assert.equal(synLevel.rings.length, 2);
  assert.deepEqual(synLevel.rings[0], { x: 0x0200, y: 0x0140 });
  assert.deepEqual(synLevel.rings[1], { x: 0x0218, y: 0x0140 });

  assert.equal(synLevel.objects.length, 1);
  assert.deepEqual(synLevel.objects[0], {
    x: 0x1480,
    y: 0x03e8,
    id: 0x0d,
    subtype: 0x02,
    hflip: true,
    vflip: false,
  });
});

test('parseLevelObjects decodes 6-byte object entries, flip bits 13/14 (discarding bit 12), and stops at $FFFF (OBJ-1)', () => {
  // OBJ-1 (docs/specs/level/objects.md:148): 14 80 B3 E8 0D 02 ($B3E8 has bit 13 set, bit 12 set, bit 14 clear)
  // Plus entries testing bit 12 only ($1100 -> neither flip), bit 14 only ($4100 -> vflip), and bits 13+14 ($6100 -> both)
  const bytes = hex(
    '14 80 B3 E8 0D 02 ' +
      '15 00 11 00 07 10 ' +
      '16 00 41 00 07 00 ' +
      '17 00 61 00 07 10 ' +
      'FF FF 12 34 56 78 01 02',
  );
  const objects = parseLevelObjects(bytes);
  assert.equal(objects.length, 4);
  assert.deepEqual(objects[0], {
    x: 0x1480,
    y: 0x03e8,
    id: 0x0d,
    subtype: 0x02,
    hflip: true,
    vflip: false,
  });
  assert.deepEqual(objects[1], {
    x: 0x1500,
    y: 0x0100,
    id: 0x07,
    subtype: 0x10,
    hflip: false,
    vflip: false,
  });
  assert.deepEqual(objects[2], {
    x: 0x1600,
    y: 0x0100,
    id: 0x07,
    subtype: 0x00,
    hflip: false,
    vflip: true,
  });
  assert.deepEqual(objects[3], {
    x: 0x1700,
    y: 0x0100,
    id: 0x07,
    subtype: 0x10,
    hflip: true,
    vflip: true,
  });
});

test('parseLevelRings decodes 4-byte big-endian X, Y ring words and stops at $FFFF (OBJ-5)', () => {
  // OBJ-5 (docs/specs/level/objects.md:152): 02 00 01 40 02 18 01 40 FF FF
  const bytes = hex('02 00 01 40 02 18 01 40 FF FF 03 00 01 40');
  const rings = parseLevelRings(bytes);
  assert.equal(rings.length, 2);
  assert.deepEqual(rings[0], { x: 0x0200, y: 0x0140 });
  assert.deepEqual(rings[1], { x: 0x0218, y: 0x0140 });
});

test('foreground tile overrides replace getTileEntryAt until cleared (hollow tree reveal)', () => {
  const level = loadAngelIslandAct1(createSynthetic4MibRom());
  const before = level.getTileEntryAt(16, 16, 'fg');
  level.setFgTileOverride(2, 2, 0x12345);
  assert.equal(level.getTileEntryAt(16, 16, 'fg'), 0x12345);
  assert.equal(level.getTileEntryAt(16, 16, 'bg') === 0x12345, false);
  level.clearFgTileOverrides();
  assert.equal(level.getTileEntryAt(16, 16, 'fg'), before);
  assert.equal(level.tileEntryInChunk(level.getChunkId(0, 0), 16, 16), before);
});
