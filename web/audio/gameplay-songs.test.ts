import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SmpsSequencer } from '../../src/audio/index.ts';
import { Aiz1BgmPlayer } from './bgm-player.ts';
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
