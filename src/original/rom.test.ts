import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import {
  assembleRom, cartridgeChecksum, KNOWN_ROM_HASHES, normalizedHashParts, RomError,
  translateRomAddress, validateRomHashes, validateSelectionSizes,
} from './rom.ts';

// Synthetic buffers from combined-map.md J1-J5; no ROM content is used.
function cartridge(kind: 'knuckles' | 'sonic3', region = 'J'): Uint8Array {
  const bytes = new Uint8Array(2097152);
  bytes.fill(kind === 'knuckles' ? 17 : 34);
  const serial = kind === 'knuckles' ? 'GM MK-1563 -00' : 'GM MK-1079 -00';
  for (let i = 0; i < serial.length; i++) bytes[0x180 + i] = serial.charCodeAt(i);
  bytes[0x1f0] = region.charCodeAt(0);
  return bytes;
}
function sha1(bytes: Uint8Array): string {
  return createHash('sha1').update(bytes).digest('hex');
}
function rejects(code: string) {
  return (error: unknown) => error instanceof RomError && error.code === code;
}

test('rejects invalid selection sizes before any allocation or file reading', () => {
  for (const sizes of [[], [2097152, 2097152, 2097152]]) assert.throws(() => validateSelectionSizes(sizes), rejects('count'));
  for (const sizes of [[0], [2097152, 0]]) assert.throws(() => validateSelectionSizes(sizes), rejects('empty'));
  assert.throws(() => validateSelectionSizes([2097152]), rejects('missing-cartridge'));
  for (const sizes of [[2097151], [4194303], [4194305], [4194304, 4194304], [Number.MAX_SAFE_INTEGER]]) {
    assert.throws(() => validateSelectionSizes(sizes), rejects('shape'));
  }
  validateSelectionSizes([4194304]);
  validateSelectionSizes([2097152, 2097152]);
});

test('assembles J1 and J2 cartridge order into the same owned canonical image', () => {
  const sk = cartridge('knuckles');
  const s3 = cartridge('sonic3');
  for (const order of [[sk, s3], [s3, sk]]) {
    const image = assembleRom(order);
    assert.equal(image.length, 4194304);
    assert.deepEqual(image.subarray(0, 2097152), sk);
    assert.deepEqual(image.subarray(2097152), s3);
    image[0] = 99;
    assert.equal(sk[0], 17);
  }
});

test('accepts J3 combined input and reorders an inverted image without mutating the source', () => {
  const sk = cartridge('knuckles');
  const s3 = cartridge('sonic3');
  for (const inverted of [false, true]) {
    const source = new Uint8Array(4194304);
    source.set(inverted ? s3 : sk);
    source.set(inverted ? sk : s3, 2097152);
    const image = assembleRom([source]);
    assert.deepEqual(image.subarray(0, 2097152), sk);
    assert.deepEqual(image.subarray(2097152), s3);
    assert.equal(source[0], inverted ? 34 : 17);
  }
});

test('rejects J4 missing and J5 unknown cartridges including a serial differing by one byte', () => {
  const sk = cartridge('knuckles');
  assert.throws(() => assembleRom([sk]), rejects('missing-cartridge'));
  assert.throws(() => assembleRom([sk, sk]), rejects('unknown'));
  const changed = cartridge('sonic3');
  changed[0x18d] = '1'.charCodeAt(0);
  assert.throws(() => assembleRom([sk, changed]), rejects('unknown'));
  assert.throws(() => assembleRom([new Uint8Array(4194304)]), rejects('unknown'));
});

test('normalizes only a hash copy and accepts a synthetic reference at the unit boundary', () => {
  const sk = cartridge('knuckles');
  const reference = { knuckles: sha1(sk), sonic3: sha1(cartridge('sonic3')) };
  for (const region of ['J', 'U', 'E']) {
    const image = assembleRom([sk, cartridge('sonic3', region)]);
    const parts = normalizedHashParts(image);
    assert.equal(parts.sonic3[0x1f0], 'J'.charCodeAt(0));
    assert.equal(image[0x2001f0], region.charCodeAt(0));
    validateRomHashes({ knuckles: sha1(parts.knuckles), sonic3: sha1(parts.sonic3) }, reference);
    assert.throws(() => validateRomHashes(reference), rejects('unknown'));
    parts.sonic3[1000] = 123;
    assert.throws(() => validateRomHashes({ knuckles: sha1(parts.knuckles), sonic3: sha1(parts.sonic3) }, reference), rejects('unknown'));
    assert.equal(image[2097152 + 1000], 34);
  }
});

test('keeps only the two public SHA-1 references from combined-map.md constants', () => {
  assert.deepEqual(KNOWN_ROM_HASHES, {
    knuckles: '88d6499d874dcb5721ff58d76fe1b9af811192e3',
    sonic3: '7b98b21b7274233e962132bc22a7ccdf548c0ddb',
  });
  validateRomHashes({ ...KNOWN_ROM_HASHES });
  assert.throws(() => validateRomHashes({ knuckles: '', sonic3: '' }), rejects('unknown'));
});

test('translates M1-M6 and refuses cross-cartridge reads and invalid numeric inputs', () => {
  for (const [address, cartridge, offset] of [
    [0x000000, 'knuckles', 0x000000], [0x1fffff, 'knuckles', 0x1fffff],
    [0x200000, 'sonic3', 0x000000], [0x281420, 'sonic3', 0x081420],
    [0x3fffff, 'sonic3', 0x1fffff],
  ] as const) assert.deepEqual(translateRomAddress(address), { cartridge, offset });
  for (const address of [-1, 0x400000, NaN, Infinity, 0.5]) {
    assert.throws(() => translateRomAddress(address), rejects('invalid-address'));
  }
  for (const length of [0, -1, Infinity, NaN, 0.5, 0x400001]) {
    assert.throws(() => translateRomAddress(0, length), rejects('invalid-address'));
  }
  assert.throws(() => translateRomAddress(0x1fffff, 2), rejects('invalid-address'));
});

test('calculates diagnostic checksums C1-C4 including the word starting at an even final address', () => {
  const vectors = [
    { end: 0x207, words: [1, 0xffff, 0x1234, 2], sum: 0x1236 },
    { end: 0x201, words: [0x8000], sum: 0x8000 },
    { end: 0x203, words: [0x8000, 0x8000], sum: 0 },
    { end: 0x206, words: [1, 2, 3, 4], sum: 10 },
  ];
  for (const vector of vectors) {
    const bytes = new Uint8Array(0x210);
    const view = new DataView(bytes.buffer);
    view.setUint32(0x1a4, vector.end);
    view.setUint16(0x18e, vector.sum);
    vector.words.forEach((word, i) => view.setUint16(0x200 + i * 2, word));
    assert.deepEqual(cartridgeChecksum(bytes), { stored: vector.sum, calculated: vector.sum, valid: true });
    view.setUint16(0x18e, vector.sum ^ 1);
    assert.equal(cartridgeChecksum(bytes).valid, false);
  }
  assert.throws(() => cartridgeChecksum(new Uint8Array(0x100)), rejects('unknown'));
  const truncated = new Uint8Array(0x201);
  new DataView(truncated.buffer).setUint32(0x1a4, 0x200);
  assert.throws(() => cartridgeChecksum(truncated), rejects('unknown'));
});
