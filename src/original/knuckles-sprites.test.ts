import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { extractKnucklesSpriteAssets, KNUCKLES_TABLES as t, readKnucklesWaterPalette } from './knuckles-sprites.ts';
import { assembleRom, CARTRIDGE_SIZE, COMBINED_SIZE } from './rom.ts';

test('relative directories, DPLC order, signed ledge offsets and animation IDs come from the image', () => {
  const rom = new Uint8Array(COMBINED_SIZE);
  const view = new DataView(rom.buffer);
  const list = 251 * 2;
  for (let i = 0; i < 251; i++) {
    view.setUint16(t.mapOffset + 2 * i, list);
    view.setUint16(t.dplcOffset + 2 * i, list);
  }
  // Um quadro sintético no fim do diretório usa duas faixas, com dois e três tiles.
  const id = 250;
  view.setUint16(t.mapOffset + 2 * id, list + 2);
  view.setUint16(t.dplcOffset + 2 * id, list + 2);
  const plc = t.dplcOffset + list + 2;
  view.setUint16(plc, 2);
  view.setUint16(plc + 2, 0x1001);
  view.setUint16(plc + 4, 0x2009);
  rom[t.artOffset + 9 * 32] = 0xab;
  const map = t.mapOffset + list + 2;
  view.setUint16(map, 1);
  view.setInt8(map + 2, -3);
  view.setUint16(map + 4, 2);
  view.setInt16(map + 6, -5);
  const directory = 37 * 2;
  for (let i = 0; i < 37; i++) view.setUint16(t.animations + i * 2, directory + (36 - i) * 3);
  for (let i = 0; i < 37; i++) rom.set([1, i, 0xff], t.animations + directory + 3 * i);
  rom.set([17, 0xfb, 0xfd, 1], t.climbLedge);
  rom[t.glideTurn + 7] = 12;
  const assets = extractKnucklesSpriteAssets(rom);
  assert.equal(assets.frames.length, 251);
  assert.equal(assets.frames[0]?.tileCount, 0);
  const frame = assets.frames[id]!;
  assert.equal(frame.tileCount, 5);
  assert.deepEqual([...frame.tiles.subarray(2 * 64, 2 * 64 + 2)], [10, 11]);
  const piece = frame.pieces[0]!;
  assert.deepEqual([piece.tileIndex, piece.xOffset, piece.yOffset], [2, -5, -3]);
  assert.equal(assets.scripts.length, 37);
  assert.deepEqual(assets.scripts[0]?.frames, [36]);
  assert.deepEqual(assets.scripts[36]?.frames, [0]);
  assert.equal(assets.glideTurn[7], 12);
  assert.equal(assets.climbLedge.length, 4);
  assert.deepEqual(assets.climbLedge[0], { frame: 17, dx: -5, dy: -3, timer: 1 });
  assert.throws(() => extractKnucklesSpriteAssets(rom.subarray(1)));
});

test('only colors 2 to 4 of the act-specific underwater palette use the selected zone group', () => {
  const rom = new Uint8Array(COMBINED_SIZE);
  const view = new DataView(rom.buffer);
  for (let i = 0; i < 64; i++) {
    view.setUint16(t.waterAiz1 + 2 * i, i);
    view.setUint16(t.waterAiz2 + 2 * i, 64 + i);
  }
  for (let i = 0; i < 16; i++) view.setUint16(t.normalPalette + 2 * i, 128 + i);
  for (let i = 0; i < 6; i++) view.setUint16(t.waterColors + 2 * i, 256 + i);
  const assets = extractKnucklesSpriteAssets(rom);
  assert.deepEqual([...assets.normalPalette], Array.from({ length: 16 }, (_, i) => 128 + i));
  for (const act of ['aiz1', 'aiz2'] as const) {
    const nextZone = readKnucklesWaterPalette(view, act, 1);
    for (let i = 0; i < 64; i++) {
      const base = act === 'aiz1' ? i : 64 + i;
      const patched = i >= 2 && i <= 4;
      assert.equal(assets.waterPalettes[act][i], patched ? 256 + i - 2 : base);
      assert.equal(nextZone[i], patched ? 259 + i - 2 : base);
    }
  }
});

test('all mounted Knuckles poses fit their own tile banks and all script references resolve', {
  skip: !existsSync('/rom'),
}, () => {
  const files = readdirSync('/rom').filter(name => /\.(bin|gen|md)$/i.test(name)).map(name => join('/rom', name));
  const combined = files.find(path => statSync(path).size === COMBINED_SIZE);
  const rom = combined ? readFileSync(combined) : assembleRom(files
    .filter(path => statSync(path).size === CARTRIDGE_SIZE).map(path => readFileSync(path)));
  const assets = extractKnucklesSpriteAssets(rom);
  assert.equal(assets.frames[0]?.pieces.length, 0);
  assert.equal(Math.max(...assets.frames.map(frame => frame.tileCount)), 29);
  assert.equal(Math.max(...assets.frames.map(frame => frame.pieces.length)), 5);
  for (const frame of assets.frames) {
    for (const p of frame.pieces) assert.ok(p.tileIndex + p.widthTiles * p.heightTiles <= frame.tileCount);
  }
  for (const script of assets.scripts) {
    for (const frame of script.frames) assert.ok(assets.frames[frame]);
    if (script.end === 'goto') assert.ok(assets.scripts[script.param]);
  }
  for (const frame of assets.glideTurn) assert.ok(assets.frames[frame]);
  for (const { frame } of assets.climbLedge) assert.ok(assets.frames[frame]);
  const stand = assets.scripts[5]!.frames[0]!;
  assert.ok(assets.frames[stand]!.tiles.some(Boolean));
});
