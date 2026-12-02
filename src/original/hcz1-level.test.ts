import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  HCZ1_MUSIC_ID,
  HCZ1_NORMAL_PALETTE_COLORS,
  HCZ1_WATER_PALETTE_COLORS,
  hcz1LayoutSize,
  loadHydrocityAct1,
} from './hcz1-level.ts';
import { assembleRom, CARTRIDGE_SIZE, COMBINED_SIZE } from './rom.ts';

// As posições dos recursos são inventadas para verificar que o leitor segue os ponteiros.
function syntheticRom(): Uint8Array {
  const rom = new Uint8Array(COMBINED_SIZE);
  const data = new DataView(rom.buffer);
  const block = 0x091f3c;
  const tileStream = 128;
  // Módulo vazio e quatro fluxos Kosinski com dois bytes literais e terminador.
  for (const field of [0, 4]) data.setUint32(block + field, 0xab000000 + tileStream);
  data.setUint32(block + 8, 0xcd000000 + 192);
  data.setUint32(block + 12, 0xcd000000 + 208);
  data.setUint32(block + 16, 224);
  data.setUint32(block + 20, 240);
  rom.set([11, 0, 1, 2, 0, 0, 0], 192);
  rom.set([11, 0, 3, 4, 0, 0, 0], 208);
  rom.set([11, 0, 5, 6, 0, 0, 0], 224);
  rom.set([11, 0, 7, 8, 0, 0, 0], 240);
  // Layout: FG com 2 colunas, BG com 1 coluna, uma linha em cada plano.
  data.setUint32(0x09d5c8, 256);
  data.setUint16(256, 2);
  data.setUint16(258, 1);
  data.setUint16(260, 1);
  data.setUint16(262, 1);
  data.setUint16(264, 0x800c);
  data.setUint16(266, 0x800e);
  rom.set([7, 8, 9], 268);
  data.setUint32(0x098108, 513);
  rom[515] = 9;
  rom[515 + 0x600] = 10;
  data.setUint32(0x1e3da0, 4096);
  rom.set([0, 33, 0x20, 44, 5, 6, 255, 255], 4096);
  data.setUint32(0x1e3e60, 4128);
  rom.set([0, 77, 0, 88, 255, 255], 4128);
  data.setUint32(0x0a878c, 0x0c000000 + 8192);
  data.setUint16(8192, 12);
  data.setUint32(0x0a88b4, 0x31000000 + 8448);
  data.setUint16(8448, 14);
  data.setUint16(0x1e3c20, 100);
  data.setUint16(0x1e3c22, 200);
  data.setUint16(0x006d30, 300);
  return rom;
}

test('HCZ1 follows tagged pointers, both chunk banks, row pointers and both collision paths', () => {
  const rom = syntheticRom();
  const level = loadHydrocityAct1(rom);
  assert.deepEqual([...level.blockWords], [258, 772]);
  assert.deepEqual([...level.chunkWords], [1286, 1800]);
  assert.deepEqual([level.fgCols, level.fgRows, level.bgCols, level.bgRows], [2, 1, 1, 1]);
  assert.deepEqual([...level.fgChunks, ...level.bgChunks], [7, 8, 9]);
  assert.equal(level.collision.solidIndexPrimary[1], 9);
  assert.equal(level.collision.solidIndexSecondary[1], 10);
  assert.deepEqual(level.objects, [{ x: 33, y: 44, hflip: true, vflip: false, id: 5, subtype: 6 }]);
  assert.deepEqual(level.rings, [{ x: 77, y: 88 }]);
  assert.equal(level.palette[16], 12);
  assert.equal(level.waterPalette.length, HCZ1_WATER_PALETTE_COLORS);
  assert.equal(level.waterPalette[0], 14);
  assert.equal(level.initialWaterLevel, 300);
  assert.deepEqual(level.startPosition, { x: 100, y: 200 });
  assert.deepEqual(level.cameraLimits, { minX: 0, maxX: 24576, minY: 0, maxY: 4096 });
  assert.throws(() => loadHydrocityAct1(rom.subarray(0, 128)));
});

test('HCZ1 layout size comes from the header and the row pointers', () => {
  const rom = syntheticRom();
  assert.equal(hcz1LayoutSize(rom, 256), 15);
  // A linha de FG que termina mais longe define o tamanho.
  new DataView(rom.buffer).setUint16(264, 0x8020);
  assert.equal(hcz1LayoutSize(rom, 256), 0x20 + 2);
  assert.throws(() => hcz1LayoutSize(rom, COMBINED_SIZE - 4));
  // Linhas que passam do fim da imagem são recusadas.
  const end = COMBINED_SIZE - 16;
  const data = new DataView(rom.buffer);
  data.setUint16(end, 100);
  data.setUint16(end + 2, 1);
  data.setUint16(end + 4, 1);
  data.setUint16(end + 6, 1);
  data.setUint16(end + 8, 0x800c);
  data.setUint16(end + 10, 0x800c);
  assert.throws(() => hcz1LayoutSize(rom, end), /past the ROM/);
});

test('HCZ1 rejects a null resource pointer', () => {
  const rom = syntheticRom();
  new DataView(rom.buffer).setUint32(0x09d5c8, 0);
  assert.throws(() => loadHydrocityAct1(rom), /pointer/);
});

test('HCZ1 constants match the spec', () => {
  assert.equal(HCZ1_MUSIC_ID, 0x03);
  assert.equal(HCZ1_NORMAL_PALETTE_COLORS, 48);
});

test('mounted ROM loads HCZ1 from the spec addresses', { skip: !existsSync('/rom') }, () => {
  const files = readdirSync('/rom').filter(name => /\.(bin|gen|md)$/i.test(name)).map(name => join('/rom', name));
  const combined = files.find(path => statSync(path).size === COMBINED_SIZE);
  const rom = combined ? readFileSync(combined) : assembleRom(files
    .filter(path => statSync(path).size === CARTRIDGE_SIZE)
    .map(path => readFileSync(path)));
  const data = new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
  const at = (field: number): number => data.getUint32(field) & 0xffffff;
  // Campo -> destino, docs/specs/level/hcz1.md.
  const expected: ReadonlyArray<readonly [number, number]> = [
    [0x091f3c, 0x3b9668], [0x091f40, 0x3bae7a], [0x091f44, 0x3b91f8], [0x091f48, 0x3ba5ea],
    [0x091f4c, 0x3ba2aa], [0x091f50, 0x3bd0cc], [0x09d5c8, 0x2829d2], [0x098108, 0x275f61],
    [0x1e3da0, 0x1e6090], [0x1e3e60, 0x1e758a],
    [0x0a878c, 0x0a8d9c], [0x0a88b4, 0x0a8e5c],
  ];
  for (const [field, target] of expected) assert.equal(at(field), target, `field ${field.toString(16)}`);

  const level = loadHydrocityAct1(rom);
  assert.deepEqual(level.startPosition, { x: 640, y: 32 });
  assert.equal(level.initialWaterLevel, 1280);
  assert.ok(level.fgChunks.some(Boolean) && level.bgChunks.some(Boolean));
  assert.ok(level.tiles.some(Boolean) && level.blockWords.some(Boolean) && level.chunkWords.some(Boolean));
  assert.ok(level.rings.length > 0 && level.objects.length > 0);
  assert.equal(level.waterPalette.length, 64);
  assert.equal(level.palette.length, 64);
});
