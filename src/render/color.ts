// Mega Drive / Genesis VDP color conversion.
// Clean-room specification and hardware measurements:
// - docs/research/hardware.md:201-202, 414
// - docs/KICKOFF.md:479-480 (A9 item 3)
// - Plutiedev Mode 5 color ramp: https://plutiedev.com/vdp-color-ramp

/**
 * Measured non-linear 8-level DAC output values (0 to 255) for Mega Drive VDP color channels.
 * Source: Plutiedev (https://plutiedev.com/vdp-color-ramp).
 */
export const VDP_COLOR_RAMP = [0, 52, 87, 116, 144, 172, 206, 255] as const;

/**
 * Converts a 9-bit Mega Drive CRAM word (format: 0x0BGR, where each channel uses bits 1..3)
 * into a packed 32-bit little-endian RGBA value (0xAABBGGRR) suitable for Canvas ImageData.
 */
export function cramToRgba(cram: number): number {
  const r = (cram >> 1) & 7;
  const g = (cram >> 5) & 7;
  const b = (cram >> 9) & 7;

  const red = VDP_COLOR_RAMP[r] ?? 0;
  const green = VDP_COLOR_RAMP[g] ?? 0;
  const blue = VDP_COLOR_RAMP[b] ?? 0;

  // Packed little-endian: byte 0 = R, byte 1 = G, byte 2 = B, byte 3 = A (0xFF).
  return ((0xff000000 | (blue << 16) | (green << 8) | red) >>> 0);
}

/**
 * Precomputed lookup table for all 4096 possible 12-bit CRAM word patterns (0x0000 - 0x0FFF).
 * Enables O(1) instantaneous color conversion without bit extraction during scanline rendering.
 */
export const CRAM_TO_RGBA_LUT = new Uint32Array(4096);
for (let i = 0; i < 4096; i++) {
  CRAM_TO_RGBA_LUT[i] = cramToRgba(i);
}
