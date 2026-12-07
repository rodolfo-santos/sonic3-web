import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  AIZ2_BOSS_ART_COMPRESSED_BYTES, AIZ2_BOSS_ART_OFFSETS as O, AIZ2_SECONDARY_BLOCK_START, AIZ2_SECONDARY_TILE_START,
  Aiz2ShipBankSwap, extractAiz2BossArt, readAiz2KosmArt, readAiz2ShipBank,
} from './aiz2-boss-art.ts';
import { loadAngelIslandAct2 } from './aiz2-level.ts';
import { assembleRom, CARTRIDGE_SIZE, COMBINED_SIZE } from './rom.ts';

// Codificador Kosinski só de literais, feito para o teste (docs/specs/compression/kosinski.md):
// um bit 1 por byte literal, a palavra de descrição seguinte entra logo após o 16º bit, e o fim
// é o par de bits 0 1 seguido de três bytes zero.
function kosinski(data: readonly number[]): number[] {
  const out: number[] = [0, 0];
  let descriptorAt = 0;
  let bits = 0;
  const pushBit = (bit: number) => {
    const word = (out[descriptorAt]! | (out[descriptorAt + 1]! << 8)) | (bit << bits);
    out[descriptorAt] = word & 0xff;
    out[descriptorAt + 1] = (word >> 8) & 0xff;
    bits++;
    if (bits === 16) {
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

function kosm(data: readonly number[]): number[] {
  return [(data.length >> 8) & 0xff, data.length & 0xff, ...kosinski(data)];
}

function tilesOf(count: number, seed: number): number[] {
  return Array.from({ length: count * 32 }, (_, i) => (seed + i) & 0xff);
}

function syntheticRom(): Uint8Array {
  const rom = new Uint8Array(COMBINED_SIZE);
  rom.set(kosm(tilesOf(3, 0x10)), O.BOSS_ART_KOSM);
  rom.set(kosm(tilesOf(2, 0x40)), O.BOMBER_ART_KOSM);
  rom.set(kosm(tilesOf(1, 0x77)), O.SHIP_TILES_KOSM);
  // Dois blocos (8 palavras) com índices de tile do banco secundário.
  const blocks = [0x01, 0xfc, 0x01, 0xfd, 0x21, 0xfc, 0x09, 0xfd, 0x01, 0xfc, 0x01, 0xfc, 0x01, 0xfc, 0x01, 0xfc];
  rom.set(kosinski(blocks), O.SHIP_BLOCKS_KOS);
  return rom;
}

test('the literal-only Kosinski helper round-trips through the project decoder', () => {
  const rom = new Uint8Array(COMBINED_SIZE);
  const data = tilesOf(5, 3); // 160 bytes cruzam dez palavras de descrição
  rom.set(kosm(data), 0x1000);
  const art = readAiz2KosmArt(rom, 0x1000);
  assert.equal(art.tileCount, 5);
  assert.equal(art.tiles[0], (3 >> 4) & 15);
  assert.equal(art.tiles[1], 3 & 15);
});

test('AIZ2 boss art expands Kosinski modular tiles to one byte per pixel', () => {
  const art = extractAiz2BossArt(syntheticRom());
  assert.equal(art.boss.tileCount, 3);
  assert.equal(art.boss.tiles.length, 3 * 64);
  assert.deepEqual([...art.boss.tiles.subarray(0, 4)], [1, 0, 1, 1]);
  assert.equal(art.bomber.tileCount, 2);
  assert.equal(art.shipBank.art.tileCount, 1);
  assert.equal(art.shipBank.blockCount, 2);
  assert.deepEqual([...art.shipBank.blockWords.subarray(0, 4)], [0x01fc, 0x01fd, 0x21fc, 0x09fd]);
  assert.ok(art.boss.compressedSize <= AIZ2_BOSS_ART_COMPRESSED_BYTES);
});

test('AIZ2 boss art rejects partial tiles, partial blocks and short images', () => {
  const rom = syntheticRom();
  rom.set(kosm([1, 2, 3]), O.BOMBER_ART_KOSM);
  assert.throws(() => extractAiz2BossArt(rom), /whole number of tiles/);
  const blocks = syntheticRom();
  blocks.set(kosinski([1, 2, 3, 4, 5, 6]), O.SHIP_BLOCKS_KOS);
  assert.throws(() => readAiz2ShipBank(blocks), /whole number of blocks/);
  assert.throws(() => readAiz2KosmArt(new Uint8Array(64), 0), RangeError);
});

test('the ship bank swap overwrites the secondary bank and restores it exactly', () => {
  const bank = readAiz2ShipBank(syntheticRom());
  const vram = new Uint8Array(2048 * 64).fill(9);
  const blockWords = new Uint16Array(800 * 4).fill(0x1234);
  const swap = new Aiz2ShipBankSwap(bank);
  swap.applyTiles(vram);
  assert.equal(swap.tilesApplied, true);
  const tileStart = AIZ2_SECONDARY_TILE_START * 64;
  assert.deepEqual([...vram.subarray(tileStart, tileStart + 64)], [...bank.art.tiles]);
  assert.equal(vram[tileStart - 1], 9);
  assert.equal(vram[tileStart + 64], 9);
  swap.applyTiles(vram); // idempotente
  swap.restoreTiles();
  assert.equal(swap.tilesApplied, false);
  assert.ok(vram.every(value => value === 9));
  swap.restoreTiles();

  const blockStart = AIZ2_SECONDARY_BLOCK_START * 4;
  let seen: number[] = [];
  swap.withShipBlocks(blockWords, () => { seen = [...blockWords.subarray(blockStart - 1, blockStart + 9)]; });
  assert.deepEqual(seen, [0x1234, ...bank.blockWords, 0x1234]);
  assert.ok(blockWords.every(value => value === 0x1234));
  assert.throws(() => swap.withShipBlocks(blockWords, () => { throw new Error('draw failed'); }), /draw failed/);
  assert.ok(blockWords.every(value => value === 0x1234), 'blocks come back even when drawing throws');
  assert.throws(() => swap.applyTiles(new Uint8Array(64)), /do not fit/);
  assert.throws(() => swap.withShipBlocks(new Uint16Array(8), () => {}), /do not fit/);
  assert.equal(swap.tilesApplied, false);
});

function mountedRom(): Uint8Array {
  const files = readdirSync('/rom').filter(name => /\.(bin|gen|md)$/i.test(name)).map(name => join('/rom', name));
  const combined = files.find(path => statSync(path).size === COMBINED_SIZE);
  return combined ? new Uint8Array(readFileSync(combined)) : assembleRom(files
    .filter(path => statSync(path).size === CARTRIDGE_SIZE)
    .map(path => new Uint8Array(readFileSync(path))));
}

test('mounted ROM: the ship bank fits the AIZ2 secondary bank and the plane reaches its tiles', {
  skip: !existsSync('/rom'),
}, () => {
  const rom = mountedRom();
  const art = extractAiz2BossArt(rom);
  assert.ok(art.boss.tileCount > 0 && art.bomber.tileCount > 0);
  assert.ok(art.boss.compressedSize <= AIZ2_BOSS_ART_COMPRESSED_BYTES);
  const level = loadAngelIslandAct2(rom);
  const primaryTiles = AIZ2_SECONDARY_TILE_START;
  assert.ok(primaryTiles + art.shipBank.art.tileCount <= level.tiles.length / 64);
  assert.ok(AIZ2_SECONDARY_BLOCK_START + art.shipBank.blockCount <= level.blockWords.length / 4);
  // Cada palavra de bloco da nave aponta para tiles que já estão na fase ou no banco da nave.
  const limit = primaryTiles + art.shipBank.art.tileCount;
  assert.ok(art.shipBank.blockWords.every(word => (word & 0x07ff) < limit));

  // A nave é o layout do primeiro plano visto pela segunda câmera (X 16416 a 15580, Y perto de 2560):
  // com os blocos trocados, a janela de 64x32 tiles usa majoritariamente os tiles do banco da nave.
  const plane = {
    widthTiles: 64, heightTiles: 32, entries: new Int32Array(64 * 32),
    hscroll: new Int16Array(224), vscroll: new Int16Array(20),
  };
  const before = level.blockWords.slice();
  const shipTiles = (entries: Int32Array) => entries.filter(entry => {
    const tile = entry & 0xffff;
    return entry !== 0 && tile >= primaryTiles && tile < limit;
  }).length;
  new Aiz2ShipBankSwap(art.shipBank).withShipBlocks(level.blockWords, () => {
    level.populatePlaneWindow(plane, 16000, 2560, 'fg');
  });
  const nonZero = plane.entries.filter(entry => entry !== 0).length;
  assert.ok(nonZero > 0 && shipTiles(plane.entries) * 2 > nonZero, 'most of the window is ship art');
  // Comparação booleana: uma falha não pode despejar palavras da ROM na saída.
  assert.ok(level.blockWords.every((word, i) => word === before[i]), 'the loaded level keeps its own blocks');
});
