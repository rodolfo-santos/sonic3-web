// Clean-room lookup of sound effects through the driver's pointer table.
// Specification: docs/specs/audio/smps-fm-psg-sfx-format.md (section 5). The driver data block is
// decompressed from the user's ROM at run time; its ROM address is measured by Verification.

export const SFX_FIRST_ID = 0x33;
/** Image address of the fixed sound bank (Z80 window $8000). */
export const SFX_BANK_IMAGE_BASE = 0xf8000;
export const SFX_BANK_Z80_BASE = 0x8000;
/** Z80 address where the decompressed data block lives. */
export const DRIVER_DATA_Z80_BASE = 0x1300;
/** Word index of the SFX table pointer inside the data block header. */
const SFX_TABLE_WORD = 3;

export function sfxTableIndex(id: number): number {
  if (id < SFX_FIRST_ID) throw new Error(`Sound id ${id} is below the first effect id`);
  return id - SFX_FIRST_ID;
}

export function sfxImageAddress(z80Entry: number): number {
  if (z80Entry < SFX_BANK_Z80_BASE || z80Entry > 0xffff) throw new Error(`Entry ${z80Entry} is outside the bank window`);
  return SFX_BANK_IMAGE_BASE + (z80Entry - SFX_BANK_Z80_BASE);
}

/** Reads the Z80 bank address of effect `id` from the decompressed driver data block. */
export function readSfxTablePointer(dataBlock: Uint8Array, id: number): number {
  const word = (at: number): number => (dataBlock[at] ?? 0) | ((dataBlock[at + 1] ?? 0) << 8);
  const table = word(SFX_TABLE_WORD * 2) - DRIVER_DATA_Z80_BASE;
  const at = table + sfxTableIndex(id) * 2;
  if (table < 0 || at + 2 > dataBlock.byteLength) throw new Error('SFX table is outside the data block');
  return word(at);
}
