// Clean-room specification: docs/specs/rom/combined-map.md, sections 1-2 and constants.
export const CARTRIDGE_SIZE = 2097152;
export const COMBINED_SIZE = 4194304;
export interface RomHashes {
  readonly knuckles: string;
  readonly sonic3: string;
}
export const KNOWN_ROM_HASHES: Readonly<RomHashes> = Object.freeze({
  knuckles: '88d6499d874dcb5721ff58d76fe1b9af811192e3',
  sonic3: '7b98b21b7274233e962132bc22a7ccdf548c0ddb',
});

export type RomErrorCode = 'empty' | 'count' | 'shape' | 'missing-cartridge' | 'unknown' | 'invalid-address';
const MESSAGES: Readonly<Record<RomErrorCode, string>> = {
  empty: 'The selected file is empty.',
  count: 'Select one combined ROM or two cartridge ROMs.',
  shape: 'Choose one 4 MiB combined ROM or two 2 MiB cartridge ROMs.',
  'missing-cartridge': 'Select both Sonic 3 and Sonic & Knuckles cartridges.',
  unknown: 'Unknown ROM. Choose an unmodified Sonic 3 & Knuckles copy.',
  'invalid-address': 'The requested ROM range is invalid.',
};

export class RomError extends Error {
  readonly code: RomErrorCode;
  constructor(code: RomErrorCode) {
    super(MESSAGES[code]);
    this.name = 'RomError';
    this.code = code;
  }
}

export function validateSelectionSizes(sizes: readonly number[]): void {
  if (sizes.length !== 1 && sizes.length !== 2) throw new RomError('count');
  if (sizes.some((size) => size === 0)) throw new RomError('empty');
  if (sizes.length === 1 && sizes[0] === CARTRIDGE_SIZE) throw new RomError('missing-cartridge');
  const valid = sizes.length === 1 ? sizes[0] === COMBINED_SIZE : sizes.every((size) => size === CARTRIDGE_SIZE);
  if (!valid) throw new RomError('shape');
}

function hasSerial(bytes: Uint8Array, serial: string): boolean {
  for (let i = 0; i < serial.length; i++) {
    if (bytes[0x180 + i] !== serial.charCodeAt(i)) return false;
  }
  return true;
}

export function assembleRom(inputs: readonly Uint8Array[]): Uint8Array {
  validateSelectionSizes(inputs.map((input) => input.byteLength));
  const first = inputs[0];
  if (first === undefined) throw new RomError('count');
  const halves = inputs.length === 1
    ? [first.subarray(0, CARTRIDGE_SIZE), first.subarray(CARTRIDGE_SIZE)]
    : inputs;
  const knuckles = halves.find((bytes) => hasSerial(bytes, 'GM MK-1563 -00'));
  const sonic3 = halves.find((bytes) => hasSerial(bytes, 'GM MK-1079 -00'));
  if (knuckles === undefined || sonic3 === undefined) throw new RomError('unknown');
  const image = new Uint8Array(COMBINED_SIZE);
  image.set(knuckles);
  image.set(sonic3, CARTRIDGE_SIZE);
  return image;
}

// Normalization affects only the hash copy; the canonical image retains its region byte.
export function normalizedHashParts(image: Uint8Array): { knuckles: Uint8Array<ArrayBuffer>; sonic3: Uint8Array<ArrayBuffer> } {
  if (image.byteLength !== COMBINED_SIZE) throw new RomError('shape');
  const knuckles = image.slice(0, CARTRIDGE_SIZE);
  const sonic3 = image.slice(CARTRIDGE_SIZE);
  sonic3[0x1f0] = 0x4a;
  return { knuckles, sonic3 };
}

// Unit tests may provide references for their own synthetic buffers. The UI always uses the default.
export function validateRomHashes(actual: RomHashes, expected: Readonly<RomHashes> = KNOWN_ROM_HASHES): void {
  if (!/^[0-9a-f]{40}$/.test(actual.knuckles) || !/^[0-9a-f]{40}$/.test(actual.sonic3)
      || actual.knuckles !== expected.knuckles || actual.sonic3 !== expected.sonic3) throw new RomError('unknown');
}

export function translateRomAddress(address: number, length = 1): { cartridge: 'knuckles' | 'sonic3'; offset: number } {
  if (!Number.isSafeInteger(address) || !Number.isSafeInteger(length) || address < 0 || length < 1
      || address >= COMBINED_SIZE || length > COMBINED_SIZE - address) throw new RomError('invalid-address');
  const second = address >= CARTRIDGE_SIZE;
  if (!second && length > CARTRIDGE_SIZE - address) throw new RomError('invalid-address');
  return { cartridge: second ? 'sonic3' : 'knuckles', offset: second ? address - CARTRIDGE_SIZE : address };
}

// Diagnostic only, never an acceptance criterion. identification.md, arithmetic and C1-C4.
export function cartridgeChecksum(bytes: Uint8Array): { stored: number; calculated: number; valid: boolean } {
  if (bytes.byteLength < 0x200) throw new RomError('unknown');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const last = view.getUint32(0x1a4);
  if (last >= bytes.byteLength || (last >= 0x200 && (last & ~1) + 1 >= bytes.byteLength)) throw new RomError('unknown');
  let calculated = 0;
  for (let address = 0x200; address <= last; address += 2) calculated = (calculated + view.getUint16(address)) & 0xffff;
  const stored = view.getUint16(0x18e);
  return { stored, calculated, valid: stored === calculated };
}
