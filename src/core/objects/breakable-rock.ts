// Breakable and pushable AIZ/LRZ/EMZ rock (Obj_AIZLRZEMZRock) and its fragment pool.
// Clean-room specification: docs/specs/objects/aiz-breakable-rock.md.
import type { CollisionResult } from '../collision/index.ts';
import {
  abs16,
  add16,
  add32,
  pixelToPosition,
  positionToPixel,
  shiftLeft16,
  shiftRightLogical16,
  speedToPositionDelta,
  sub16,
} from '../fixed/index.ts';
import { isPressingIntoFace } from '../player/terrain-collision.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_KNUCKLES,
  STATUS2_FIRE_SHIELD,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
} from '../state/types.ts';
import { resolveSolidBox } from './solid-support.ts';
import {
  MAX_ROCK_FRAGMENTS,
  type StageObjectEntry,
  type StageObjectsState,
  type StageTerrainCollision,
} from './stage-types.ts';

const _rockFloorScratch: CollisionResult = { dist: 0, angle: 0 };

// Fragment tables from docs/specs/objects/aiz-breakable-rock.md section 2. Offsets in pixels,
// velocities in 8.8. Frame 0 uses 8 pieces, frame 1 uses 5 and frame 2 uses 4.
const ROCK_OFFSETS_X: readonly (readonly number[])[] = [
  [-8, 11, -4, 12, -12, 4, -12, 12],
  [-4, 11, -4, -12, 12],
  [-4, 12, -12, 12],
];
const ROCK_OFFSETS_Y: readonly (readonly number[])[] = [
  [-24, -28, -12, -4, 4, 12, 28, 28],
  [-12, -12, -4, 12, 12],
  [-4, -4, 4, 4],
];
// Lateral break, player on the right (running left): X is negative.
const ROCK_LATERAL_RIGHT_X = [-0x300, -0x2c0, -0x2c0, -0x280, -0x280, -0x240, -0x240, -0x200];
const ROCK_LATERAL_RIGHT_Y = [-0x300, -0x280, -0x280, -0x200, -0x180, -0x180, -0x100, -0x100];
// Lateral break, player on the left (running right).
const ROCK_LATERAL_LEFT_X = [0x2c0, 0x300, 0x280, 0x2c0, 0x240, 0x280, 0x200, 0x240];
const ROCK_LATERAL_LEFT_Y = [-0x280, -0x300, -0x200, -0x280, -0x180, -0x180, -0x100, -0x100];
// Vertical and landing breaks for frames 1 and 2.
const ROCK_VERTICAL_X: readonly (readonly number[])[] = [
  [],
  [-0x200, 0x200, -0x100, -0x1b0, 0x1c0],
  [-0x100, 0x100, -0x1b0, 0x1c0],
];
const ROCK_VERTICAL_Y: readonly (readonly number[])[] = [
  [],
  [-0x200, -0x200, -0x1e0, -0x1c0, -0x1c0],
  [-0x200, -0x1e0, -0x1c0, -0x1c0],
];
const ROCK_FRAGMENT_GRAVITY = 0x18;
const ROCK_BREAK_MIN_SPEED = 0x480;
const ROCK_LANDING_BOUNCE = -0x300;
const ROCK_SOLID_MARGIN = 11;

function rockFrame(subtype: number): number {
  return shiftRightLogical16(subtype, 4) & 0x07;
}

// Spawns the fragments of a rock. mode: 0 lateral (side = -1 player on the right, +1 on the left),
// 1 vertical or landing.
function spawnRockFragments(
  state: StageObjectsState,
  entry: StageObjectEntry,
  lateral: boolean,
  side: number,
): void {
  const frame = Math.min(rockFrame(entry.subtype), 2);
  const offsetsX = ROCK_OFFSETS_X[frame] ?? [];
  const offsetsY = ROCK_OFFSETS_Y[frame] ?? [];
  let velX: readonly number[];
  let velY: readonly number[];
  if (lateral) {
    velX = side < 0 ? ROCK_LATERAL_RIGHT_X : ROCK_LATERAL_LEFT_X;
    velY = side < 0 ? ROCK_LATERAL_RIGHT_Y : ROCK_LATERAL_LEFT_Y;
  } else if (frame === 0) {
    velX = ROCK_LATERAL_LEFT_X;
    velY = ROCK_LATERAL_LEFT_Y;
  } else {
    velX = ROCK_VERTICAL_X[frame] ?? [];
    velY = ROCK_VERTICAL_Y[frame] ?? [];
  }

  let next = 0;
  for (let n = 0; n < offsetsX.length; n = add16(n, 1)) {
    while (next < MAX_ROCK_FRAGMENTS && (state.rockFragmentActive[next] ?? 0) !== 0) {
      next = add16(next, 1);
    }
    if (next >= MAX_ROCK_FRAGMENTS) {
      break;
    }
    state.rockFragmentActive[next] = 1;
    state.rockFragmentFrame[next] = add16(3, n & 3);
    state.rockFragmentTimer[next] = 3;
    state.rockFragmentXPos[next] = pixelToPosition(add16(entry.x, offsetsX[n] ?? 0));
    state.rockFragmentYPos[next] = pixelToPosition(add16(entry.y, offsetsY[n] ?? 0));
    state.rockFragmentXVel[next] = velX[n] ?? 0;
    state.rockFragmentYVel[next] = velY[n] ?? 0;
  }
  state.collapseSfxCount = add16(state.collapseSfxCount, 1);
}

export function stepRockFragments(state: StageObjectsState, camX: number, camY: number): void {
  for (let i = 0; i < MAX_ROCK_FRAGMENTS; i = add16(i, 1)) {
    if ((state.rockFragmentActive[i] ?? 0) === 0) {
      continue;
    }
    const xPos = add32(state.rockFragmentXPos[i] ?? 0, speedToPositionDelta(state.rockFragmentXVel[i] ?? 0));
    const yPos = add32(state.rockFragmentYPos[i] ?? 0, speedToPositionDelta(state.rockFragmentYVel[i] ?? 0));
    state.rockFragmentXPos[i] = xPos;
    state.rockFragmentYPos[i] = yPos;
    state.rockFragmentYVel[i] = add16(state.rockFragmentYVel[i] ?? 0, ROCK_FRAGMENT_GRAVITY);

    const timer = sub16(state.rockFragmentTimer[i] ?? 0, 1);
    if (timer <= 0) {
      const frame = state.rockFragmentFrame[i] ?? 3;
      state.rockFragmentFrame[i] = frame >= 6 ? 3 : add16(frame, 1);
      state.rockFragmentTimer[i] = 3;
    } else {
      state.rockFragmentTimer[i] = timer;
    }

    const curX = positionToPixel(xPos);
    const curY = positionToPixel(yPos);
    if (
      curX < sub16(camX, 12) ||
      curX > add16(camX, 332) ||
      curY < sub16(camY, 12) ||
      curY > add16(camY, 236)
    ) {
      state.rockFragmentActive[i] = 0;
    }
  }
}

function breakRock(entry: StageObjectEntry): void {
  entry.broken = true;
  entry.active = false;
  entry.standing = false;
  entry.explosionTimer = 0;
}

function pushRock(
  entry: StageObjectEntry, core: CoreState, slot: number, halfH: number,
  side: boolean, terrain?: StageTerrainCollision,
): void {
  const bit = shiftLeft16(1, slot);
  const fromRight = core.playerXPos(slot) > entry.xPos;
  const direction = fromRight ? -1 : 1;
  const face = fromRight ? add16(entry.x, 35) : sub16(entry.x, 35);
  const wasTouching = (entry.rockPushContacts & bit) !== 0 && entry.dir === direction;
  const atFace = positionToPixel(core.playerXPos(slot)) === face &&
    (!fromRight || core.playerXPos(slot) === pixelToPosition(face)) &&
    abs16(sub16(positionToPixel(core.playerYPos(slot)), entry.y)) < add16(halfH, core.playerYRadius(slot));
  const movingAway = fromRight ? core.playerXVel(slot) > 0 : core.playerXVel(slot) < 0;
  if (!atFace || movingAway || !isPressingIntoFace(core, slot, fromRight) || (!side && !wasTouching)) {
    entry.rockPushContacts &= ~bit;
    return;
  }
  core.setPlayerStatus(slot, core.playerStatus(slot) | STATUS_PUSHING);
  entry.rockPushContacts |= bit;
  if (!wasTouching) {
    entry.dir = direction;
    entry.animTimer = 16;
  }
  if (entry.animTimer > 0) {
    entry.animTimer = sub16(entry.animTimer, 1);
    return;
  }
  const nextX = add16(entry.x, direction);
  if (abs16(sub16(nextX, entry.spawnX)) > 64) return;
  entry.x = nextX;
  entry.xPos = pixelToPosition(nextX);
  core.setPlayerXPos(slot, add32(core.playerXPos(slot), pixelToPosition(direction)));
  if (terrain) {
    terrain.findFloor(entry.x, add16(entry.y, halfH), 0x0c, _rockFloorScratch);
    entry.y = add16(entry.y, _rockFloorScratch.dist);
    entry.yPos = pixelToPosition(entry.y);
  }
}

export function stepRock(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  terrain?: StageTerrainCollision,
): void {
  if (entry.broken) {
    return;
  }

  // Frames 0..2 are the AIZ1 sizes from the spec. Frames 3..7 belong to other zones and have no
  // spec yet, so they keep the old 16 x 16 box.
  const rawFrame = rockFrame(entry.subtype);
  const frame = Math.min(rawFrame, 2);
  const halfH = rawFrame > 2 ? 16 : frame === 0 ? 39 : frame === 1 ? 23 : 15;
  // The original box is halfWidth + 11, wide enough for the player's own radius; ours adds the
  // radius, so the solid width is trimmed to land on the same 24 + 11 edge.
  const xRad = coreState.playerXRadius(slot);
  const halfW = rawFrame > 2 ? 16 : sub16(add16(24, ROCK_SOLID_MARGIN), xRad);

  const nibble = entry.subtype & 0x0f;
  const lateralRule = nibble !== 0x0f && (nibble & 0x04) !== 0;
  const verticalRule = nibble !== 0x0f && !lateralRule && (nibble & 0x08) !== 0;
  const commonRule = nibble !== 0x0f && !lateralRule && !verticalRule;
  const landingRule = commonRule && (nibble & 1) !== 0;

  const px = positionToPixel(coreState.playerXPos(slot));
  const status = coreState.playerStatus(slot);
  const savedXVel = coreState.playerXVel(slot);
  const savedYVel = coreState.playerYVel(slot);
  const wasStanding = entry.standing;
  const contact = resolveSolidBox(entry, coreState, slot, halfW, halfH);

  const spinning = (status & (STATUS_ROLLING | STATUS_ROLL_JUMP)) !== 0;
  if (commonRule && (nibble & 2) !== 0) {
    pushRock(entry, coreState, slot, halfH, contact === 'side', terrain);
  }
  if (lateralRule && contact === 'side') {
    const dx = sub16(px, entry.x);
    const towards = dx > 0 ? savedXVel < 0 : savedXVel > 0;
    const grounded = (status & STATUS_IN_AIR) === 0;
    const fireShield = (coreState.playerStatusSecondary(slot) & STATUS2_FIRE_SHIELD) !== 0;
    const knuckles = coreState.playerCharacterId(slot) === CHARACTER_KNUCKLES;
    const superForm = coreState.superSonicKnuxFlag(slot) !== 0;
    const fast = abs16(savedXVel) >= ROCK_BREAK_MIN_SPEED;
    const knuxOnly = (entry.subtype & 0x80) !== 0;
    const canBreak = knuxOnly
      ? knuckles
      : knuckles || superForm || (spinning && fast);
    if (towards && (grounded || (fireShield && spinning && fast)) && canBreak) {
      breakRock(entry);
      spawnRockFragments(state, entry, true, dx > 0 ? -1 : 1);
      coreState.setPlayerXVel(slot, savedXVel);
      coreState.setPlayerGroundVel(slot, savedXVel);
      coreState.setPlayerStatus(slot, status & ~STATUS_PUSHING);
      coreState.setPlayerXPos(
        slot,
        add32(coreState.playerXPos(slot), pixelToPosition(dx > 0 ? 4 : -4)),
      );
      return;
    }
  }

  if (landingRule && contact === 'top' && !wasStanding && spinning) {
    breakRock(entry);
    spawnRockFragments(state, entry, false, 0);
    coreState.setPlayerYVel(slot, ROCK_LANDING_BOUNCE);
    coreState.setPlayerStatus(
      slot,
      (coreState.playerStatus(slot) | STATUS_IN_AIR | STATUS_ROLLING) & ~STATUS_ON_OBJECT,
    );
    coreState.setPlayerXRadius(slot, 7);
    coreState.setPlayerYRadius(slot, 14);
    return;
  }

  if (verticalRule) {
    const above = contact === 'top';
    const below = contact === 'bottom';
    if (above || below) {
      breakRock(entry);
      spawnRockFragments(state, entry, false, 0);
      if (above) {
        coreState.setPlayerStatus(slot, (coreState.playerStatus(slot) & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
      }
      coreState.setPlayerYVel(slot, savedYVel);
    }
  }
}
