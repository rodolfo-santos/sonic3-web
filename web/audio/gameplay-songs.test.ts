import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SmpsSequencer } from '../../src/audio/index.ts';
import { assembleRom, CARTRIDGE_SIZE, COMBINED_SIZE } from '../../src/original/rom.ts';
import { Aiz1BgmPlayer } from './bgm-player.ts';
import { findSoundDriverData } from './collapse.ts';
import { readGameplaySongs } from './gameplay-songs.ts';

test('resolves both music IDs through the same anchored ROM directory, including streams before the header', () => {
  const image = new Uint8Array(0x300000);
  const driver = new Uint8Array(512);
  driver.set([0x20, 0x13], 4);
  function entry(id: number, address: number, tempo: number, note: number) {
    const bank = Math.floor(address / 0x8000);
    const pointer = 0x8000 | (address & 0x7fff);
    new DataView(driver.buffer).setUint16(32 + 2 * (id - 1), pointer, true);
    image.set([0xd8, 0x17, 6, 3, 1, tempo], address);
    const stream = 0x8040;
    let descriptor = address + 6;
    for (let track = 0; track < 9; track++) {
      image.set([stream & 255, stream >>> 8], descriptor);
      descriptor += track < 6 ? 4 : 6;
    }
    image.set([note, 2, 0xf2], bank * 0x8000 + 0x40);
  }
  entry(1, 0x2c8000, 0x1f, 0x82);
  entry(2, 0x24080, 0x23, 0x99);
  entry(0x2c, 0x12080, 0x70, 0x8d);
  entry(0x31, 0x32800, 0, 0x99);
  const songs = readGameplaySongs(image, driver);
  assert.ok(songs);
  for (const [data, hz] of [[songs.aiz2, 65], [songs.drowning, 65], [songs.invincibility, 33]] as const) {
    assert.ok(data);
    const seq = new SmpsSequencer(data.bytes, data.base);
    seq.stepFrame();
    assert.equal(Math.round(seq.tracks[1]?.frequencyHz ?? 0), hz);
  }
  // A 16-bit address alone cannot distinguish two banks with valid song headers.
  image.copyWithin(0x42800, 0x32800, 0x32830);
  assert.equal(readGameplaySongs(image, driver)?.drowning, undefined);
  image.fill(0, 0x42800, 0x42830);
  image[0x12085] = 0x6f;
  assert.equal(readGameplaySongs(image, driver)?.invincibility, undefined);
});

test('resolves the Hydrocity theme by its music ID and a missing theme leaves the stage mute', () => {
  const image = new Uint8Array(0x300000);
  const driver = new Uint8Array(512);
  driver.set([0x20, 0x13], 4);
  function entry(id: number, address: number, tempo: number, note: number): void {
    const bank = Math.floor(address / 0x8000);
    new DataView(driver.buffer).setUint16(32 + 2 * (id - 1), 0x8000 | (address & 0x7fff), true);
    image.set([0xd8, 0x17, 6, 3, 1, tempo], address);
    let descriptor = address + 6;
    for (let track = 0; track < 9; track++) {
      image.set([0x40, 0x80], descriptor);
      descriptor += track < 6 ? 4 : 6;
    }
    image.set([note, 2, 0xf2], bank * 0x8000 + 0x40);
  }
  entry(1, 0x2c8000, 0x1f, 0x82);
  entry(3, 0x2cb0bc, 0x25, 0x99);
  const songs = readGameplaySongs(image, driver);
  assert.ok(songs?.hcz1);
  const seq = new SmpsSequencer(songs.hcz1.bytes, songs.hcz1.base);
  seq.stepFrame();
  assert.equal(Math.round(seq.tracks[1]?.frequencyHz ?? 0), 65);
  const player = new Aiz1BgmPlayer(image.subarray(0x2c8000, 0x2d0000), songs);
  assert.equal(player.selectHcz1(), true);
  assert.equal(new Aiz1BgmPlayer(image.subarray(0x2c8000, 0x2d0000), {}).selectHcz1(), false);
  // Sem o ID 3 na tabela o leitor não inventa outro tema.
  new DataView(driver.buffer).setUint16(32 + 2 * 2, 0, true);
  assert.equal(readGameplaySongs(image, driver)?.hcz1, undefined);
});

test('resolves the final boss and Knuckles themes by their music IDs', () => {
  const image = new Uint8Array(0x300000);
  const driver = new Uint8Array(512);
  driver.set([0x20, 0x13], 4);
  function entry(id: number, address: number, tempo: number, note: number): void {
    const bank = Math.floor(address / 0x8000);
    new DataView(driver.buffer).setUint16(32 + 2 * (id - 1), 0x8000 | (address & 0x7fff), true);
    image.set([0xd8, 0x17, 6, 3, 1, tempo], address);
    let descriptor = address + 6;
    for (let track = 0; track < 9; track++) {
      image.set([0x40, 0x80], descriptor);
      descriptor += track < 6 ? 4 : 6;
    }
    image.set([note, 2, 0xf2], bank * 0x8000 + 0x40);
  }
  entry(1, 0x2c8000, 0x1f, 0x82);
  entry(0x19, 0x1a0100, 0x30, 0x99);
  entry(0x1f, 0x1b0200, 0x31, 0x99);
  const songs = readGameplaySongs(image, driver);
  assert.ok(songs?.finalBoss && songs.knuckles);
  for (const data of [songs.finalBoss, songs.knuckles]) {
    const seq = new SmpsSequencer(data.bytes, data.base);
    seq.stepFrame();
    assert.equal(Math.round(seq.tracks[1]?.frequencyHz ?? 0), 65);
  }
  assert.equal(songs.boss, undefined);
  // Sem o ID 0x1F na tabela, só o tema do Knuckles some.
  new DataView(driver.buffer).setUint16(32 + 2 * (0x1f - 1), 0, true);
  const partial = readGameplaySongs(image, driver);
  assert.ok(partial?.finalBoss);
  assert.equal(partial.knuckles, undefined);
});

function mountedRom(): Uint8Array {
  const files = readdirSync('/rom').filter(name => /\.(bin|gen|md)$/i.test(name)).map(name => join('/rom', name));
  const combined = files.find(path => statSync(path).size === COMBINED_SIZE);
  return combined ? new Uint8Array(readFileSync(combined)) : assembleRom(files
    .filter(path => statSync(path).size === CARTRIDGE_SIZE)
    .map(path => new Uint8Array(readFileSync(path))));
}

test('mounted ROM resolves the AIZ2 final boss and Knuckles themes', { skip: !existsSync('/rom') }, () => {
  const image = mountedRom();
  const songs = readGameplaySongs(image, findSoundDriverData(image));
  assert.ok(songs?.finalBoss !== undefined, 'final boss theme (0x19)');
  assert.ok(songs.knuckles !== undefined, 'Knuckles theme (0x1F)');
});
