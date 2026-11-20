// Invincibility star art read from the user's ROM (docs/specs/objects/invincibility-stars.md):
// uncompressed 4bpp, 32 tiles, loaded at the shield VRAM area when the effect starts.

export const INVINCIBILITY_ART_OFFSET = 0x18a204;
export const INVINCIBILITY_ART_TILES = 32;
export const INVINCIBILITY_VRAM_TILE = 0x079c;

/** Unpacks the 32 star tiles to one byte per pixel (64 bytes per tile). */
export function unpackInvincibilityArt(rom: Uint8Array): Uint8Array {
  const size = INVINCIBILITY_ART_TILES * 32;
  if (rom.byteLength < INVINCIBILITY_ART_OFFSET + size) {
    throw new Error('invincibility art: ROM too short');
  }
  const out = new Uint8Array(INVINCIBILITY_ART_TILES * 64);
  for (let i = 0; i < size; i++) {
    const byte = rom[INVINCIBILITY_ART_OFFSET + i] ?? 0;
    out[i * 2] = (byte >> 4) & 0x0f;
    out[i * 2 + 1] = byte & 0x0f;
  }
  return out;
}
