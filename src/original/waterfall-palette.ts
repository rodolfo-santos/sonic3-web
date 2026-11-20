// Clean-room specification: docs/specs/level/aiz1-trunk-waterfall-background.md
// Disassembly: sonic3k.asm:3205-3250@73de97c, sonic3k.asm:3985-4036@73de97c

/** ROM offsets in 4 MiB S3&K ROM (sonic3k.asm:3985..4036) */
export const AIZ1_PALETTE_CYCLE_OFFSETS = {
  ANPAL_PAL_AIZ1_1: 0x002af6, // 32 bytes (16 words, 4 steps of 4 words)
  ANPAL_PAL_AIZ1_3: 0x002b16, // 128 bytes (64 words, 16 steps of 4 words)
  ANPAL_PAL_AIZ1_4: 0x002b96, // 96 bytes (48 words, 16 steps of 3 words)
  ANPAL_PAL_AIZ1_2: 0x002bf6, // 48 bytes (24 words, 8 steps of 3 words)
} as const;

/** Fallback synthetic tables matching the clean-room specification */
export const FALLBACK_ANPAL_PAL_AIZ1_1 = new Uint16Array([
  0x0ee8, 0x0ee2, 0x0ea4, 0x0e64,
  0x0ee2, 0x0ea4, 0x0e64, 0x0ee8,
  0x0ea4, 0x0e64, 0x0ee8, 0x0ee2,
  0x0e64, 0x0ee8, 0x0ee2, 0x0ea4,
]);

export const FALLBACK_ANPAL_PAL_AIZ1_2 = new Uint16Array([
  0x0ea4, 0x0e60, 0x0ee2,
  0x0ea4, 0x0ee8, 0x0ea4,
  0x0e60, 0x0ee8, 0x0eee,
  0x0e60, 0x0ee2, 0x0ee2,
  0x0ee8, 0x0ea4, 0x0ea4,
  0x0ee2, 0x0e60, 0x0e60,
  0x0ee2, 0x0e60, 0x0eee,
  0x0ee2, 0x0e60, 0x0ee8,
]);

export interface WaterfallPaletteCycleRom {
  readonly pal1: Uint16Array;
  readonly pal2: Uint16Array;
}

export function parseWaterfallPaletteRom(rom: Uint8Array): WaterfallPaletteCycleRom | undefined {
  if (rom.length < AIZ1_PALETTE_CYCLE_OFFSETS.ANPAL_PAL_AIZ1_2 + 48) {
    return undefined;
  }
  const pal1 = new Uint16Array(16);
  for (let i = 0; i < 16; i++) {
    const o = AIZ1_PALETTE_CYCLE_OFFSETS.ANPAL_PAL_AIZ1_1 + i * 2;
    pal1[i] = ((rom[o] ?? 0) << 8) | (rom[o + 1] ?? 0);
  }
  const pal2 = new Uint16Array(24);
  for (let i = 0; i < 24; i++) {
    const o = AIZ1_PALETTE_CYCLE_OFFSETS.ANPAL_PAL_AIZ1_2 + i * 2;
    pal2[i] = ((rom[o] ?? 0) << 8) | (rom[o + 1] ?? 0);
  }
  return { pal1, pal2 };
}

/**
 * Manages the authentic Mega Drive CRAM palette cycle for Angel Island Zone 1
 * waterfalls (AnPal_AIZ1).
 */
export class Aiz1WaterfallPalette {
  private timer = 0;
  private step1 = 0;
  private step2 = 0;
  private readonly pal1: Uint16Array;
  private readonly pal2: Uint16Array;

  constructor(romTables?: WaterfallPaletteCycleRom) {
    this.pal1 = romTables?.pal1 ?? FALLBACK_ANPAL_PAL_AIZ1_1;
    this.pal2 = romTables?.pal2 ?? FALLBACK_ANPAL_PAL_AIZ1_2;
  }

  /**
   * Advances the palette cycle by 1 frame and modifies the given CRAM palette buffer.
   * Returns true if colors were modified this frame.
   */
  step(palette: Uint16Array, cameraX: number): boolean {
    this.timer--;
    if (this.timer > 0) {
      return false;
    }

    // Main mode: active after introduction (cameraX >= 4096 / $1000)
    // Runs every 8 frames (timer resets to 7)
    const isMainMode = cameraX >= 4096;
    this.timer = isMainMode ? 8 : 10;

    if (isMainMode) {
      // 1. Line 2, colors 11..14 (global palette indices 43..46)
      // 4 steps of 4 colors (AnPal_PalAIZ1_1)
      const offset1 = (this.step1 & 3) * 4;
      for (let i = 0; i < 4; i++) {
        palette[43 + i] = this.pal1[offset1 + i] ?? palette[43 + i] ?? 0;
      }
      this.step1 = (this.step1 + 1) & 3;

      // 2. Line 3, colors 12..14 (global palette indices 60..62)
      // 8 steps of 3 colors (AnPal_PalAIZ1_2)
      const offset2 = (this.step2 & 7) * 3;
      for (let i = 0; i < 3; i++) {
        palette[60 + i] = this.pal2[offset2 + i] ?? palette[60 + i] ?? 0;
      }
      this.step2 = (this.step2 + 1) & 7;
      return true;
    }

    return false;
  }
}
