import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { AIZ2_BOSS_ART_OFFSETS } from './aiz2-boss-art.ts';
import {
  AIZ2_BOSS_FLASH_COLOR_INDICES, AIZ2_BOSS_SPRITE_OFFSETS as O, AIZ2_BOSS_VRAM_BASES,
  findAiz2SpriteBase, readAiz2BossSprites, readAiz2FlashColors, readAiz2MultiDelayAnimation,
  readAiz2NemesisArt, readAiz2UniformAnimation,
} from './aiz2-boss-sprites.ts';
import { assembleRom, CARTRIDGE_SIZE, COMBINED_SIZE } from './rom.ts';

// Tudo abaixo é inventado pelo teste; só os endereços vêm da spec e do Maestro.

// Kosinski só de literais (docs/specs/compression/kosinski.md), igual ao de aiz2-boss-art.test.ts.
function kosinski(data: readonly number[]): number[] {
  const out: number[] = [0, 0];
  let descriptorAt = 0;
  let bits = 0;
  const pushBit = (bit: number) => {
    const word = (out[descriptorAt]! | (out[descriptorAt + 1]! << 8)) | (bit << bits);
    out[descriptorAt] = word & 0xff;
    out[descriptorAt + 1] = (word >> 8) & 0xff;
    if (++bits === 16) {
      descriptorAt = out.length;
      out.push(0, 0);
      bits = 0;
    }
  };
  for (const byte of data) {
    pushBit(1);
    out.push(byte);
  }
  pushBit(0);
  pushBit(1);
  out.push(0, 0, 0);
  return out;
}
const kosm = (data: readonly number[]) => [(data.length >> 8) & 0xff, data.length & 0xff, ...kosinski(data)];
const tiles = (count: number) => Array.from({ length: count * 32 }, (_, i) => i & 0xff);

// Vetor N0 de docs/specs/compression/nemesis.md: um tile, sem tabela de códigos.
function nemesisOneTile(): number[] {
  const bitString = '1111111111010'.repeat(8);
  const bytes = new Array<number>(Math.ceil(bitString.length / 8)).fill(0);
  for (let i = 0; i < bitString.length; i++) if (bitString[i] === '1') bytes[i >> 3]! |= 1 << (7 - (i & 7));
  return [0x00, 0x01, 0xff, ...bytes];
}

interface Piece { readonly tile: number; readonly palette?: number }

/** Tabela de mapeamentos: palavras de deslocamento e, por quadro, contagem e peças de 6 bytes. */
function writeMappings(view: DataView, at: number, frames: readonly (readonly Piece[])[]): number {
  let cursor = at + frames.length * 2;
  frames.forEach((pieces, frame) => {
    view.setUint16(at + frame * 2, cursor - at);
    view.setUint16(cursor, pieces.length);
    cursor += 2;
    for (const piece of pieces) {
      view.setInt8(cursor, -8);
      view.setUint8(cursor + 1, 0); // 1x1 tile
      view.setUint16(cursor + 2, ((piece.palette ?? 0) << 13) | piece.tile);
      view.setInt16(cursor + 4, -4);
      cursor += 6;
    }
  });
  return cursor;
}

function syntheticRom(): { rom: Uint8Array; view: DataView } {
  const rom = new Uint8Array(COMBINED_SIZE);
  const view = new DataView(rom.buffer);
  rom.set(kosm(tiles(4)), AIZ2_BOSS_ART_OFFSETS.BOSS_ART_KOSM);
  rom.set(kosm(tiles(4)), AIZ2_BOSS_ART_OFFSETS.BOMBER_ART_KOSM);
  rom.set(kosm(tiles(1)), AIZ2_BOSS_ART_OFFSETS.SHIP_TILES_KOSM);
  rom.set(kosinski([0, 0, 0, 1, 0, 2, 0, 3]), AIZ2_BOSS_ART_OFFSETS.SHIP_BLOCKS_KOS);
  for (const at of [O.ART_NEM_BG_TREE, O.ART_NEM_ROBOTNIK_SHIP, O.ART_NEM_BOSS_EXPLOSION]) rom.set(nemesisOneTile(), at);

  const one = (tile: number, palette = 0): Piece[] => [{ tile, palette }];
  assert.equal(writeMappings(view, O.MAP_PROPELLER, [one(0, 1), one(1, 1), one(2, 1), one(3, 1)]), O.ANI_PROPELLER);
  rom.set([0x00, 0x02, 0x02, 0x00, 0x01, 0x02, 0x03, 0xff], O.ANI_PROPELLER);
  const twelve = Array.from({ length: 12 }, (_, i) => one(i % 4, i & 1));
  assert.equal(writeMappings(view, O.MAP_BOMB_EXPLODE, twelve), O.ANI_BOMB_EXPLODE);
  rom.set([0x00, 0x04, 0x00, 0x0f,
    1, 0, 2, 1, 3, 0, 4, 2, 5, 0, 0xfc,
    6, 1, 7, 0, 8, 0, 9, 0, 10, 0, 11, 1, 0xfc], O.ANI_BOMB_EXPLODE);
  writeMappings(view, O.MAP_BG_TREE, [one(0, 2)]);
  writeMappings(view, O.MAP_SMALL_SHIP, [[{ tile: 0, palette: 1 }, { tile: 3, palette: 1 }]]);
  writeMappings(view, O.MAP_END_BOSS, [one(0), one(3), []]);
  writeMappings(view, O.MAP_ROBOTNIK_SHIP, [one(0)]);
  writeMappings(view, O.MAP_BOSS_EXPLOSION, [one(0), one(0)]);
  for (let i = 0; i < 14; i++) view.setUint16(O.FLASH_COLORS + i * 2, i < 7 ? 0x0222 : 0x0eee);
  // Descritor do corpo dentro da janela do chefe: ponteiro, palavra de tile (linha 1) e prioridade 640.
  view.setUint32(0x069100, O.MAP_END_BOSS);
  view.setUint16(0x069104, 0x2000 | AIZ2_BOSS_VRAM_BASES.END_BOSS);
  view.setUint16(0x069106, 0x280);
  return { rom, view };
}

test('AIZ2 boss sprites: mappings, scripts, Nemesis art, flash colors and the body descriptor', () => {
  const data = readAiz2BossSprites(syntheticRom().rom);
  assert.equal(data.propellerFrames.length, 4);
  assert.deepEqual(data.propellerCycle, [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3]);
  assert.equal(data.bombExplodeFrames.length, 12);
  assert.deepEqual(data.fragmentTimelines[0], [1, 2, 2, 3, 4, 4, 4, 5]);
  assert.deepEqual(data.fragmentTimelines[1], [6, 6, 7, 8, 9, 10, 11, 11]);
  assert.equal(data.treeFrames[0]!.pieces[0]!.palette, 2);
  assert.equal(data.smallShipFrames[0]!.pieces.length, 2);
  assert.equal(data.endBossFrames.length, 3);
  assert.equal(data.treeArt.tileCount, 1);
  assert.equal(data.robotnikArt.tileCount, 1);
  assert.equal(data.explosionArt.tileCount, 1);
  assert.deepEqual([...data.flashNormal], new Array(7).fill(0x0222));
  assert.deepEqual([...data.flashLight], new Array(7).fill(0x0eee));
  assert.deepEqual(data.endBossBase, { palette: 1, priority: false, order: 0x280 });
  // Sem descritor na janela: linha 0 e a prioridade de reserva.
  assert.deepEqual(data.robotnikBase, { palette: 0, priority: false, order: 0x280 });
  assert.deepEqual(data.explosionBase, { palette: 0, priority: false, order: 0x080 });
  assert.deepEqual(AIZ2_BOSS_FLASH_COLOR_INDICES, [4, 7, 9, 10, 11, 13, 14]);
});

test('AIZ2 boss sprite readers reject malformed tables', () => {
  const frames = syntheticRom();
  frames.view.setUint16(O.MAP_PROPELLER, 6); // três quadros em vez de quatro
  assert.throws(() => readAiz2BossSprites(frames.rom), /expected 4 frames/);

  const outside = syntheticRom();
  writeMappings(outside.view, O.MAP_SMALL_SHIP, [[{ tile: 4 }]]);
  assert.throws(() => readAiz2BossSprites(outside.rom), /outside its art/);

  const steps = syntheticRom();
  steps.rom[O.ANI_BOMB_EXPLODE + 4 + 8] = 0xfc; // roteiro 0 com 4 pares
  assert.throws(() => readAiz2BossSprites(steps.rom), /unexpected length/);

  const range = syntheticRom();
  range.rom[O.ANI_PROPELLER + 3] = 0x09;
  assert.throws(() => readAiz2BossSprites(range.rom), /out of range/);

  const flash = syntheticRom();
  flash.view.setUint16(O.FLASH_COLORS, 0xf000);
  assert.throws(() => readAiz2FlashColors(flash.rom), /CRAM/);

  const unterminated = syntheticRom();
  unterminated.rom.fill(0x01, O.ANI_PROPELLER + 2, O.ANI_PROPELLER + 80);
  assert.throws(() => readAiz2UniformAnimation(unterminated.rom, O.ANI_PROPELLER), /unterminated/);
  assert.throws(() => readAiz2MultiDelayAnimation(unterminated.rom, O.ANI_PROPELLER, 3), /invalid table/);
  assert.throws(() => readAiz2NemesisArt(new Uint8Array(16), 0), RangeError);
});

test('descriptor search stays inside its window and keeps the first match', () => {
  const { rom, view } = syntheticRom();
  view.setUint32(0x069200, O.MAP_END_BOSS);
  view.setUint16(0x069204, 0x4000 | 0x8000 | AIZ2_BOSS_VRAM_BASES.END_BOSS);
  view.setUint16(0x069206, 0x100);
  assert.deepEqual(findAiz2SpriteBase(rom, O.MAP_END_BOSS, AIZ2_BOSS_VRAM_BASES.END_BOSS, 0),
    { palette: 1, priority: false, order: 0x280 });
  assert.deepEqual(findAiz2SpriteBase(rom, O.MAP_END_BOSS, AIZ2_BOSS_VRAM_BASES.END_BOSS, 0, { from: 0x069180, to: 0x069300 }),
    { palette: 2, priority: true, order: 0x100 });
  // Base de VRAM diferente não conta, e prioridade fora da faixa cai na reserva.
  assert.equal(findAiz2SpriteBase(rom, O.MAP_END_BOSS, 0x181, 0x80).order, 0x80);
  view.setUint16(0x069206, 0x9999);
  assert.equal(findAiz2SpriteBase(rom, O.MAP_END_BOSS, AIZ2_BOSS_VRAM_BASES.END_BOSS, 0x80,
    { from: 0x069180, to: 0x069300 }).order, 0x80);
});

function mountedRom(): Uint8Array {
  const files = readdirSync('/rom').filter(name => /\.(bin|gen|md)$/i.test(name)).map(name => join('/rom', name));
  const combined = files.find(path => statSync(path).size === COMBINED_SIZE);
  return combined ? new Uint8Array(readFileSync(combined)) : assembleRom(files
    .filter(path => statSync(path).size === CARTRIDGE_SIZE)
    .map(path => new Uint8Array(readFileSync(path))));
}

// Confere só formas publicadas (spec e Maestro); nenhum byte da ROM vai para a saída do teste.
test('mounted ROM yields every AIZ2 boss sprite resource with the documented shapes', { skip: !existsSync('/rom') }, () => {
  const data = readAiz2BossSprites(mountedRom());
  assert.equal(data.propellerFrames.length, 4);
  assert.equal(new Set(data.propellerCycle).size, 4);
  assert.equal(data.propellerCycle.length, 12, 'four frames with delay 2');
  assert.equal(data.bombExplodeFrames.length, 12);
  assert.equal(new Set(data.fragmentTimelines[0]).size, 5);
  assert.equal(new Set(data.fragmentTimelines[1]).size, 6);
  assert.equal(data.endBossFrames.length, 56);
  assert.equal(data.smallShipFrames.length, 1);
  assert.equal(data.explosionFrames.length, 6);
  assert.equal(data.endBossBase.palette, 1, 'the body uses the line that the flash rewrites');
  assert.equal(data.endBossBase.order, 640);
  assert.equal(data.robotnikBase.palette, 0);
  assert.equal(data.explosionBase.palette, 0);
  assert.equal(data.flashNormal.length, 7);
  assert.ok(data.flashNormal.some((color, i) => color !== data.flashLight[i]));
});
