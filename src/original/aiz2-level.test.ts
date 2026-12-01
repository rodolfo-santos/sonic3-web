import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { loadAngelIslandAct2 } from './aiz2-level.ts';
import { assembleRom, CARTRIDGE_SIZE, COMBINED_SIZE } from './rom.ts';

// As posições dos recursos são inventadas para verificar que o leitor segue os ponteiros.
test('AIZ2 follows relocated tagged pointers, layout rows and both collision paths', () => {
  const rom = new Uint8Array(COMBINED_SIZE);
  const data = new DataView(rom.buffer);
  const block = 0x091f24;
  const tileStream = 128;
  const wordStream = 192;
  // Módulo vazio e fluxo Kosinski com dois bytes literais e terminador.
  for (const field of [0, 4]) data.setUint32(block + field, 0xab000000 + tileStream);
  for (const field of [8, 12, 16, 20]) data.setUint32(block + field, 0xcd000000 + wordStream);
  rom.set([11, 0, 1, 2, 0, 0, 0], wordStream);
  data.setUint32(0x09d5c4, 256);
  for (const field of [0, 2, 4, 6]) data.setUint16(256 + field, 1);
  data.setUint16(264, 0x800c);
  data.setUint16(266, 0x800d);
  rom.set([7, 8], 268);
  data.setUint32(0x098104, 513);
  rom[515] = 9;
  rom[515 + 0x600] = 10;
  data.setUint32(0x1e3d9c, 4096);
  rom.set([0, 33, 0x20, 44, 5, 6, 255, 255], 4096);
  data.setUint32(0x1e3e5c, 4128);
  rom.set([0, 77, 0, 88, 255, 255], 4128);
  data.setUint16(0x0a8bdc, 12);
  data.setUint16(0x0a8d1c, 14);
  data.setUint16(0x0a8c3c, 16);
  data.setUint16(0x1e3c1c, 100);
  data.setUint16(0x1e3c1e, 200);
  data.setUint16(0x006d2e, 300);
  const level = loadAngelIslandAct2(rom);
  assert.deepEqual([...level.blockWords], [258]);
  assert.deepEqual([...level.chunkWords], [258]);
  assert.deepEqual([...level.fgChunks, ...level.bgChunks], [7, 8]);
  assert.equal(level.collision.solidIndexPrimary[1], 9);
  assert.equal(level.collision.solidIndexSecondary[1], 10);
  assert.deepEqual(level.objects, [{ x: 33, y: 44, hflip: true, vflip: false, id: 5, subtype: 6 }]);
  assert.deepEqual(level.rings, [{ x: 77, y: 88 }]);
  assert.equal(level.palette[16], 12);
  assert.equal(level.waterPalette[0], 14);
  assert.equal(level.bossPalette[0], 16);
  assert.equal(level.initialWaterLevel, 300);
  assert.deepEqual(level.startPosition, { x: 100, y: 200 });
  assert.throws(() => loadAngelIslandAct2(rom.subarray(0, 128)));
});

test('mounted ROM loads both AIZ2 planes, the direct spawn, water and object lists', {
  skip: !existsSync('/rom'),
}, () => {
  const files = readdirSync('/rom').filter(name => /\.(bin|gen|md)$/i.test(name)).map(name => join('/rom', name));
  const combined = files.find(path => statSync(path).size === COMBINED_SIZE);
  const rom = combined ? readFileSync(combined) : assembleRom(files
    .filter(path => statSync(path).size === CARTRIDGE_SIZE)
    .map(path => readFileSync(path)));
  const level = loadAngelIslandAct2(rom);
  assert.deepEqual(level.startPosition, { x: 6304, y: 1242 });
  assert.equal(level.initialWaterLevel, 1320);
  assert.ok(level.fgChunks.some(Boolean) && level.bgChunks.some(Boolean));
  assert.ok(level.tiles.some(Boolean) && level.blockWords.some(Boolean) && level.chunkWords.some(Boolean));
  assert.ok(level.rings.length > 0 && level.objects.some(obj => obj.id === 0x92));
  assert.equal(level.waterPalette.length, 64);
  assert.equal(level.bossPalette.length, 48);
});
