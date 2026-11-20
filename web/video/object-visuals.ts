// Pure visual-state helpers for stage objects drawn by web/main.ts (monitors and springs).
// Frame numbers refer to the Map_Monitor / Map_Spring tables read from the user's ROM.

/** Frame index of the monitor icon for a subtype (frame 6 is the old shield, skipped from subtype 5). */
export function monitorIconFrame(subtype: number): number {
  const frame = subtype < 5 ? subtype + 1 : subtype + 2;
  return Math.min(10, Math.max(1, frame));
}

/** `animTimer` value the engine sets when a monitor breaks (stage-objects.ts). */
export const MONITOR_BREAK_ANIM_FRAMES = 32;

/** Frames the icon keeps rising (v starts at -$300 and gains $18 per frame until it is no longer negative). */
export const MONITOR_ICON_RISE_FRAMES = 32;

/**
 * Whole pixels the monitor icon has risen after `elapsed` frames since the break
 * (docs/specs/objects/monitor-icon.md): position += velocity, then velocity += $18, from -$300.
 * After 32 frames the icon stays put at 49 px (49.5 px exact, the integer part of Y falls 50 in the original).
 */
export function monitorIconRise(elapsed: number): number {
  const n = Math.min(MONITOR_ICON_RISE_FRAMES, Math.max(0, Math.floor(elapsed)));
  return Math.floor((0x300 * n - 0x18 * ((n * (n - 1)) >> 1)) / 256);
}

export type SpringArtKind = 'vertical' | 'horizontal' | 'diagonal';

export interface SpringVisual {
  readonly kind: SpringArtKind;
  readonly frameIdx: number;
  readonly vFlip: boolean;
}

/**
 * Chooses the Map_Spring frame and the vertical flip to apply on top of the mapping pieces.
 * Frames 6 (down) and 10 (diagonal down) already carry vFlip on their pieces, so they take no extra flip;
 * the compressed down frames reuse the up frames and need it once.
 */
export function springVisual(subtype: number, animTimer: number, entryVFlip: boolean): SpringVisual {
  const dir = (subtype >> 4) & 0x07;
  const phase = animTimer > 7 ? 0 : animTimer > 0 ? 1 : 2; // 0 = pressed, 1 = releasing, 2 = rest
  if (dir === 1) {
    return { kind: 'horizontal', frameIdx: [4, 5, 3][phase] ?? 3, vFlip: entryVFlip };
  }
  if (dir === 2) {
    return phase === 2
      ? { kind: 'vertical', frameIdx: 6, vFlip: entryVFlip }
      : { kind: 'vertical', frameIdx: phase === 0 ? 1 : 2, vFlip: !entryVFlip };
  }
  if (dir === 3) {
    return { kind: 'diagonal', frameIdx: [8, 9, 7][phase] ?? 7, vFlip: entryVFlip };
  }
  if (dir === 4) {
    return phase === 2
      ? { kind: 'diagonal', frameIdx: 10, vFlip: entryVFlip }
      : { kind: 'diagonal', frameIdx: phase === 0 ? 8 : 9, vFlip: !entryVFlip };
  }
  return { kind: 'vertical', frameIdx: [1, 2, 0][phase] ?? 0, vFlip: entryVFlip };
}
