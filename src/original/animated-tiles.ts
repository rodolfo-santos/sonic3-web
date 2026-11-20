// Angel Island Zone Act 1 Animated Tiles (AnimateTiles_AIZ1, ArtUnc_AniAIZ1_0, ArtUnc_AniAIZ1_1).
// Clean-room specification: docs/specs/level/animated-tiles.md.
// ADR-0010, ADR-0014, ADR-0019, ADR-0024.

export const AIZ1_ANIMATED_TILES_ROM_OFFSET = 0x002a2940;
export const AIZ1_ANIMATED_TILES_SIZE = 2304; // 72 tiles * 32 bytes (4bpp planar)

export const AIZ1_ANIMATED_WATER_ROM_OFFSET = 0x002a3240;
export const AIZ1_ANIMATED_WATER_SIZE = 1536; // 48 tiles (8 steps of 6 tiles * 32 bytes)
export const AIZ1_ANIMATED_WATER_MIN_SIZE = 960; // 30 tiles * 32 bytes (5 unique visual frames, docs/specs/level/animated-tiles.md:56)

export const AIZ1_ANIMATED_TILES_LEFT_TILE = 0x02e6; // 742 decimal (VRAM $5CC0)
export const AIZ1_ANIMATED_TILES_RIGHT_TILE = 0x02f2; // 754 decimal (VRAM $5E40)
export const AIZ1_ANIMATED_WATER_TILE = 0x02fe; // 766 decimal (VRAM $5FC0)

export const AIZ1_ANIMATED_TILES_COUNT = 24; // 12 tiles left + 12 tiles right (foliage)
export const AIZ1_ANIMATED_WATER_COUNT = 6; // 6 tiles waterfall (766..771)
export const AIZ1_ANIMATED_TILES_TOTAL_COUNT = 30; // 24 foliage + 6 waterfall = 30 contiguous tiles (742..771, VRAM $5CC0..$607F)

export const TILES_PER_STRIP = 12;
export const WATER_TILES_PER_STRIP = 6;
export const BYTES_PER_4BPP_STRIP = TILES_PER_STRIP * 32; // 384 bytes
export const BYTES_PER_UNPACKED_STRIP = TILES_PER_STRIP * 64; // 768 bytes
export const BYTES_PER_4BPP_WATER_STRIP = WATER_TILES_PER_STRIP * 32; // 192 bytes
export const BYTES_PER_UNPACKED_WATER_STRIP = WATER_TILES_PER_STRIP * 64; // 384 bytes

export interface AnimatedTileStep {
  readonly visualFrame: number;
  readonly offsetBytes: number;
  readonly durationFrames: number;
}

// Script 1: Left column (12 tiles starting at tile 742 / $02E6, VRAM $5CC0)
// durationFrames is the timer value; a step lasts timer + 1 frames. Total cycle: 80+6+6+6+80+4+4+2+2 = 190 frames
export const SCRIPT_1_STEPS: readonly AnimatedTileStep[] = [
  { visualFrame: 5, offsetBytes: 0x0780, durationFrames: 79 },
  { visualFrame: 4, offsetBytes: 0x0600, durationFrames: 5 },
  { visualFrame: 2, offsetBytes: 0x0300, durationFrames: 5 },
  { visualFrame: 1, offsetBytes: 0x0180, durationFrames: 5 },
  { visualFrame: 0, offsetBytes: 0x0000, durationFrames: 79 },
  { visualFrame: 1, offsetBytes: 0x0180, durationFrames: 3 },
  { visualFrame: 2, offsetBytes: 0x0300, durationFrames: 3 },
  { visualFrame: 3, offsetBytes: 0x0480, durationFrames: 1 },
  { visualFrame: 4, offsetBytes: 0x0600, durationFrames: 1 },
] as const;

// Script 2: Right column (12 tiles starting at tile 754 / $02F2, VRAM $5E40)
// Total cycle: 6 + 6 + 6 + 40 + 6 + 6 + 6 + 6 = 82 frames
export const SCRIPT_2_STEPS: readonly AnimatedTileStep[] = [
  { visualFrame: 2, offsetBytes: 0x0300, durationFrames: 5 },
  { visualFrame: 3, offsetBytes: 0x0480, durationFrames: 5 },
  { visualFrame: 4, offsetBytes: 0x0600, durationFrames: 5 },
  { visualFrame: 5, offsetBytes: 0x0780, durationFrames: 39 },
  { visualFrame: 0, offsetBytes: 0x0000, durationFrames: 5 },
  { visualFrame: 1, offsetBytes: 0x0180, durationFrames: 5 },
  { visualFrame: 2, offsetBytes: 0x0300, durationFrames: 5 },
  { visualFrame: 3, offsetBytes: 0x0480, durationFrames: 5 },
] as const;

// Script 3: Waterfall (6 tiles starting at tile 766 / $02FE, VRAM $5FC0)
// durationFrames is the timer value; a step lasts timer + 1 frames (animated-tiles.md 4.3, AT-6/AT-7).
// Total cycle: 8 + 4 + 4 + 4 + 8 + 4 + 4 + 4 = 40 frames
export const SCRIPT_3_STEPS: readonly AnimatedTileStep[] = [
  { visualFrame: 0, offsetBytes: 0x0000, durationFrames: 7 },
  { visualFrame: 1, offsetBytes: 0x00c0, durationFrames: 3 },
  { visualFrame: 2, offsetBytes: 0x0180, durationFrames: 3 },
  { visualFrame: 3, offsetBytes: 0x0240, durationFrames: 3 },
  { visualFrame: 4, offsetBytes: 0x0300, durationFrames: 7 },
  { visualFrame: 3, offsetBytes: 0x0240, durationFrames: 3 },
  { visualFrame: 2, offsetBytes: 0x0180, durationFrames: 3 },
  { visualFrame: 1, offsetBytes: 0x00c0, durationFrames: 3 },
] as const;

/**
 * Unpacks a 4bpp tile slice into 1-byte-per-pixel format (64 bytes per tile).
 */
export function unpackTileSlice(
  src4bpp: Uint8Array,
  srcOffset: number,
  dstUnpacked: Uint8Array,
  dstTileIndex: number,
  tileCount: number,
): void {
  for (let t = 0; t < tileCount; t++) {
    const srcBase = srcOffset + (t * 32);
    const dstBase = (dstTileIndex + t) * 64;
    for (let y = 0; y < 8; y++) {
      const lineSrc = srcBase + (y * 4);
      const lineDst = dstBase + (y * 8);
      for (let b = 0; b < 4; b++) {
        const byte = src4bpp[lineSrc + b] ?? 0;
        dstUnpacked[lineDst + (b * 2)] = (byte >> 4) & 0x0f;
        dstUnpacked[lineDst + (b * 2) + 1] = byte & 0x0f;
      }
    }
  }
}

export class AIZ1AnimatedTiles {
  private readonly artUnc: Uint8Array;
  private readonly artUncWater: Uint8Array;
  private script1Step = 0;
  private script1Timer = 0;
  private script2Step = 0;
  private script2Timer = 0;
  private script3Step = 0;
  private script3Timer = 0;
  private activated = false;

  constructor(artUncSlice?: Uint8Array, artUncWaterSlice?: Uint8Array) {
    if (artUncSlice !== undefined && artUncSlice.length >= AIZ1_ANIMATED_TILES_SIZE) {
      this.artUnc = artUncSlice.subarray(0, AIZ1_ANIMATED_TILES_SIZE);
    } else {
      // Synthetic fallback art pattern (clean-room test data)
      this.artUnc = new Uint8Array(AIZ1_ANIMATED_TILES_SIZE);
      for (let i = 0; i < AIZ1_ANIMATED_TILES_SIZE; i++) {
        this.artUnc[i] = (i & 0x0f) | ((i & 0x0f) << 4);
      }
    }

    if (artUncWaterSlice !== undefined && artUncWaterSlice.length >= AIZ1_ANIMATED_WATER_MIN_SIZE) {
      this.artUncWater = artUncWaterSlice.subarray(0, artUncWaterSlice.length);
    } else if (
      artUncSlice !== undefined &&
      artUncSlice.length >= AIZ1_ANIMATED_TILES_SIZE + AIZ1_ANIMATED_WATER_MIN_SIZE
    ) {
      this.artUncWater = artUncSlice.subarray(AIZ1_ANIMATED_TILES_SIZE);
    } else {
      // Synthetic fallback water art pattern (clean-room test data)
      this.artUncWater = new Uint8Array(AIZ1_ANIMATED_WATER_SIZE);
      for (let i = 0; i < AIZ1_ANIMATED_WATER_SIZE; i++) {
        this.artUncWater[i] = ((i + 1) & 0x0f) | (((i + 1) & 0x0f) << 4);
      }
    }

    this.reset();
  }

  reset(): void {
    this.script1Step = 0;
    this.script1Timer = SCRIPT_1_STEPS[0]?.durationFrames ?? 79;
    this.script2Step = 0;
    this.script2Timer = SCRIPT_2_STEPS[0]?.durationFrames ?? 5;
    this.script3Step = 0;
    this.script3Timer = SCRIPT_3_STEPS[0]?.durationFrames ?? 8;
    this.activated = false;
  }

  get state(): {
    readonly script1Step: number;
    readonly script1Timer: number;
    readonly script2Step: number;
    readonly script2Timer: number;
    readonly script3Step: number;
    readonly script3Timer: number;
    readonly activated: boolean;
  } {
    return {
      script1Step: this.script1Step,
      script1Timer: this.script1Timer,
      script2Step: this.script2Step,
      script2Timer: this.script2Timer,
      script3Step: this.script3Step,
      script3Timer: this.script3Timer,
      activated: this.activated,
    };
  }

  /**
   * Applies the initial visual frames immediately to target tiles array (Step 0 for all three scripts).
   * Overwrites static KosM placeholder digits 0..23 with authentic palm foliage graphics and static
   * waterfall tiles 766..771 with authentic waterfall frame 0 graphics.
   */
  applyInitialFrame(targetTiles: Uint8Array): void {
    const step1 = SCRIPT_1_STEPS[0]!;
    unpackTileSlice(
      this.artUnc,
      step1.offsetBytes,
      targetTiles,
      AIZ1_ANIMATED_TILES_LEFT_TILE,
      TILES_PER_STRIP,
    );

    const step2 = SCRIPT_2_STEPS[0]!;
    unpackTileSlice(
      this.artUnc,
      step2.offsetBytes,
      targetTiles,
      AIZ1_ANIMATED_TILES_RIGHT_TILE,
      TILES_PER_STRIP,
    );

    const step3 = SCRIPT_3_STEPS[0]!;
    unpackTileSlice(
      this.artUncWater,
      step3.offsetBytes,
      targetTiles,
      AIZ1_ANIMATED_WATER_TILE,
      WATER_TILES_PER_STRIP,
    );
  }

  /**
   * Advances the animation by 1 frame.
   * Specification: docs/specs/level/animated-tiles.md:121-165.
   * Returns true if any tile slice was updated in targetTiles this frame.
   */
  update(
    targetTiles: Uint8Array,
    dynamicResizeRoutine = 2,
    bossFlag = false,
  ): boolean {
    // 1. Guard conditions (docs/specs/level/animated-tiles.md:123-135)
    if (bossFlag || dynamicResizeRoutine === 0) {
      return false;
    }

    let updated = false;

    // First time activating
    if (!this.activated) {
      this.activated = true;
      // Transfer all three initial frames immediately
      this.applyInitialFrame(targetTiles);
      return true;
    }

    // 2. Script 1 (Left column, tile $02E6)
    this.script1Timer--;
    if (this.script1Timer < 0) {
      this.script1Step = (this.script1Step + 1) % SCRIPT_1_STEPS.length;
      const step = SCRIPT_1_STEPS[this.script1Step]!;
      this.script1Timer = step.durationFrames;
      unpackTileSlice(
        this.artUnc,
        step.offsetBytes,
        targetTiles,
        AIZ1_ANIMATED_TILES_LEFT_TILE,
        TILES_PER_STRIP,
      );
      updated = true;
    }

    // 3. Script 2 (Right column, tile $02F2)
    this.script2Timer--;
    if (this.script2Timer < 0) {
      this.script2Step = (this.script2Step + 1) % SCRIPT_2_STEPS.length;
      const step = SCRIPT_2_STEPS[this.script2Step]!;
      this.script2Timer = step.durationFrames;
      unpackTileSlice(
        this.artUnc,
        step.offsetBytes,
        targetTiles,
        AIZ1_ANIMATED_TILES_RIGHT_TILE,
        TILES_PER_STRIP,
      );
      updated = true;
    }

    // 4. Script 3 (Waterfall, tile $02FE)
    this.script3Timer--;
    if (this.script3Timer < 0) {
      this.script3Step = (this.script3Step + 1) % SCRIPT_3_STEPS.length;
      const step = SCRIPT_3_STEPS[this.script3Step]!;
      this.script3Timer = step.durationFrames;
      unpackTileSlice(
        this.artUncWater,
        step.offsetBytes,
        targetTiles,
        AIZ1_ANIMATED_WATER_TILE,
        WATER_TILES_PER_STRIP,
      );
      updated = true;
    }

    return updated;
  }
}
