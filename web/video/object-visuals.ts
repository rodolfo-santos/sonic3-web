import {
  OBJECT_ID_AIZ1_TREE,
  OBJECT_ID_FLOATING_PLATFORM,
  OBJECT_ID_FOREGROUND_PLANT,
  type StageObjectEntry,
  type StageObjectPlacement,
} from '../../src/core/objects/stage-objects.ts';
import type { SpriteDefinition } from '../../src/core/frame/scene.ts';
import { AIZ1_OBJECT_ART_TILES, appendMappedSprites, type Aiz1ObjectAssets } from '../../src/original/level-objects.ts';
import { RHINOBOT_MAX_SLOTS, RHINOBOT_SLOT_TILES, RHINOBOT_VRAM_TILE } from '../../src/original/dplc-sprites.ts';

// Pure visual-state helpers for stage objects drawn by web/main.ts (monitors and springs).
// Frame numbers refer to the Map_Monitor / Map_Spring tables read from the user's ROM.

/**
 * Frame index of the monitor icon for a subtype (docs/specs/objects/monitor-icon.md:39-40:
 * subtype + 1 for all subtypes 0..9, frame 8 = bubble shield, frame 9 = invincibility).
 */
export function monitorIconFrame(subtype: number): number {
  return Math.min(10, Math.max(1, subtype + 1));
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

export const ANIM_SPRING = 0x10;

/**
 * True while Sonic shows the spring pose (frame $8E, AniSonic[$10]): the core keeps `anim = $10`
 * after a spring launch until landing, and the pose holds for the whole ascent (y velocity still upward).
 */
export function isSpringPose(anim: number, inAir: boolean, rolling: boolean, yVel: number): boolean {
  return anim === ANIM_SPRING && inAir && !rolling && yVel < 0;
}

export const DUST_MIN_AIR = 12;
export const DUST_ANIM_NONE = 0;
export const DUST_ANIM_SPINDASH = 2;

/** Dash dust animation for the spin dash (dash-dust.md): needs air >= 12, routine < 4 and the charge flag. */
export function dashDustAnim(spinDashFlag: number, airLeft: number, routine: number): number {
  return spinDashFlag !== 0 && airLeft >= DUST_MIN_AIR && routine < 4 ? DUST_ANIM_SPINDASH : DUST_ANIM_NONE;
}

/** VRAM tile base of a Rhinobot body slot (rhinobot-art.md): $0500 and $0515; at most two at once. */
export function rhinobotSlotTile(slot: number): number | undefined {
  return slot >= 0 && slot < RHINOBOT_MAX_SLOTS ? RHINOBOT_VRAM_TILE + slot * RHINOBOT_SLOT_TILES : undefined;
}

/** Which Sonic frame set a ride vine pose frame belongs to: hanging $90..$92 or spinning $78..$7F. */
export function sonicVinePose(poseFrame: number): { set: 'hang' | 'spin'; index: number } | undefined {
  if (poseFrame >= 0x90 && poseFrame <= 0x92) return { set: 'hang', index: poseFrame - 0x90 };
  if (poseFrame >= 0x78 && poseFrame <= 0x7f) return { set: 'spin', index: poseFrame - 0x78 };
  return undefined;
}

export const VINE_ANCHOR_FRAME = 0x21;
export const VINE_HANDLE_FRAME = 0x20;

/** Mapping frame for link k of n: link 0 is the anchor ring, the last one the handle, the rest follow the angle. */
export function vineLinkMappingFrame(k: number, n: number, linkFrame: number): number {
  if (k === 0) return VINE_ANCHOR_FRAME;
  if (k === n - 1) return VINE_HANDLE_FRAME;
  return linkFrame;
}

/**
 * Whether the stage object sprites should be assigned VDP high priority (priority bit set)
 * so they render in front of player low-priority sprites.
 * For the AIZ1 floating platform (0x51), its tall grass blades protrude ~10 px above the solid
 * surface so Sonic's feet are nestled behind the blades instead of rendered on top.
 */
export function isStageObjectHighPriority(id: number): boolean {
  return id === OBJECT_ID_FLOATING_PLATFORM || id === OBJECT_ID_FOREGROUND_PLANT || id === OBJECT_ID_AIZ1_TREE;
}

/** Emit scenery before Sonic so equal-priority sprite pixels resolve in foreground order. */
export function appendAiz1Foreground(
  sprites: SpriteDefinition[],
  entries: readonly StageObjectPlacement[],
  assets: Pick<Aiz1ObjectAssets, 'tree' | 'foregroundPlant' | 'floatingPlatform'>,
  camX: number,
  camY: number,
  sonicHighPriority = false,
): void {
  for (const entry of entries) {
    const tree = entry.id === OBJECT_ID_AIZ1_TREE;
    if (!tree && entry.id !== OBJECT_ID_FOREGROUND_PLANT) continue;
    appendMappedSprites(
      sprites,
      tree ? assets.tree[0] : assets.foregroundPlant[entry.subtype & 1],
      entry.x - camX,
      entry.y - camY,
      tree ? 0x0001 : AIZ1_OBJECT_ART_TILES.AIZ_MISC_1,
      2,
      isStageObjectHighPriority(entry.id),
      entry.hflip,
      entry.vflip,
      48,
    );
    if (sprites.length >= 48) return;
  }
  // Grass covers low-priority Sonic's feet. Tree bark and foreground plants stay in front.
  if (sonicHighPriority) return;
  for (const entry of entries) {
    if (entry.id !== OBJECT_ID_FLOATING_PLATFORM) continue;
    appendMappedSprites(sprites, assets.floatingPlatform[0], entry.x - camX, entry.y - camY,
      AIZ1_OBJECT_ART_TILES.AIZ_FLOATING_PLATFORM, 2, true, entry.hflip, entry.vflip, 48);
    if (sprites.length >= 48) return;
  }
}

export function appendMonkeyCoconut(
  out: SpriteDefinition[], frames: Aiz1ObjectAssets['monkeyDude'], x: number, y: number,
): void {
  appendMappedSprites(out, frames[6], x, y, AIZ1_OBJECT_ART_TILES.MONKEY_DUDE, 0, false, false, false);
}

export function appendMonkeyArm(
  out: SpriteDefinition[], frames: Aiz1ObjectAssets['monkeyDude'],
  arm: Pick<NonNullable<StageObjectEntry['monkeyArm']>, 'x' | 'y' | 'handFrame'>,
  camX: number, camY: number, hflip: boolean, vflip: boolean,
): void {
  for (let part = 0; part < 5; part++) {
    const x = arm.x[part];
    const y = arm.y[part];
    if (x === undefined || y === undefined) continue;
    const frame = part === 4 ? arm.handFrame : 3;
    appendMappedSprites(out, frames[frame], x - camX, y - camY, AIZ1_OBJECT_ART_TILES.MONKEY_DUDE,
      1, false, hflip, vflip);
  }
}
