// Invincibility stars (docs/specs/objects/invincibility-stars.md): four objects with two sub-sprites each.
// Object 0 orbits Sonic; objects 1..3 orbit his position 3, 6 and 9 frames ago.

export const STAR_ORBIT_RADIUS = 16;
const ORBIT_POSITIONS = 32;

// Per-object frame cycles (one step per game frame). The second sub-sprite of objects 1..3 is half a cycle later;
// object 0 draws both sub-sprites with the same frame.
export const STAR_FRAME_CYCLES: readonly (readonly number[])[] = [
  [8, 5, 7, 6, 6, 7, 5, 8, 6, 7, 7, 6],
  [8, 7, 6, 5, 4, 3, 4, 5, 6, 7],
  [8, 7, 6, 5, 4, 3, 2, 3, 4, 5, 6, 7],
  [7, 6, 5, 4, 3, 2, 1, 2, 3, 4, 5, 6],
];

const INITIAL_PHASES = [0, 0, 11, 22] as const;
const POSITION_STEP = [9, 1, 1, 1] as const;
/** Frames behind Sonic's current position used as the orbit centre of each object. */
const TRAIL_FRAMES = [0, 3, 6, 9] as const;

/** Size and first tile of the single piece of mapping frames 1..8 (the frame number is, in practice, the star size). */
export const STAR_PIECES: ReadonlyArray<{ readonly w: number; readonly h: number; readonly tile: number }> = [
  { w: 0, h: 0, tile: 0 },
  { w: 1, h: 1, tile: 0 },
  { w: 1, h: 1, tile: 1 },
  { w: 1, h: 2, tile: 2 },
  { w: 1, h: 2, tile: 4 },
  { w: 1, h: 2, tile: 6 },
  { w: 2, h: 2, tile: 8 },
  { w: 2, h: 2, tile: 12 },
  { w: 4, h: 4, tile: 16 },
];

/**
 * Offset of an orbit position (0..31). The original reads a 32-pair table of the game; the spec allows the
 * circle approximation (error at most 1 px), which is what is used until that table is read from the ROM.
 */
export function orbitOffset(position: number): { dx: number; dy: number } {
  const p = ((position % ORBIT_POSITIONS) + ORBIT_POSITIONS) % ORBIT_POSITIONS;
  const angle = (p * 2 * Math.PI) / ORBIT_POSITIONS;
  return {
    dx: Math.round(STAR_ORBIT_RADIUS * Math.cos(angle)) + 0,
    dy: Math.round(STAR_ORBIT_RADIUS * Math.sin(angle)) + 0,
  };
}

export interface StarSprite {
  /** Centre of the star in world pixels. */
  readonly cx: number;
  readonly cy: number;
  /** Mapping frame 1..8. */
  readonly frame: number;
}

export class InvincibilityStars {
  private readonly pos = [0, 0, 0, 0];
  private tick = 0;

  reset(): void {
    for (let i = 0; i < 4; i++) this.pos[i] = INITIAL_PHASES[i] as number;
    this.tick = 0;
  }

  phases(): number[] {
    return [...this.pos];
  }

  /** Advances one game frame; facing left reverses the sense of rotation. */
  step(facingLeft: boolean): void {
    for (let i = 0; i < 4; i++) {
      const delta = facingLeft ? -(POSITION_STEP[i] as number) : (POSITION_STEP[i] as number);
      this.pos[i] = (((this.pos[i] as number) + delta) % ORBIT_POSITIONS + ORBIT_POSITIONS) % ORBIT_POSITIONS;
    }
    this.tick++;
  }

  /**
   * Appends the 8 star sprites. `positionAt(framesAgo)` returns Sonic's world position that many frames ago
   * (0 = now).
   */
  collect(
    out: StarSprite[],
    positionAt: (framesAgo: number) => { x: number; y: number },
  ): void {
    for (let obj = 0; obj < 4; obj++) {
      const centre = positionAt(TRAIL_FRAMES[obj] as number);
      const cycle = STAR_FRAME_CYCLES[obj] as readonly number[];
      const first = cycle[this.tick % cycle.length] as number;
      const second =
        obj === 0 ? first : (cycle[(this.tick + (cycle.length >> 1)) % cycle.length] as number);
      const phase = this.pos[obj] as number;
      const a = orbitOffset(phase);
      const b = orbitOffset(phase + ORBIT_POSITIONS / 2);
      out.push({ cx: centre.x + a.dx, cy: centre.y + a.dy, frame: first });
      out.push({ cx: centre.x + b.dx, cy: centre.y + b.dy, frame: second });
    }
  }
}
