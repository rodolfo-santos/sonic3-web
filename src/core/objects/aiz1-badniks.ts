// AIZ1 Badniks (Bloominator, Rhinobot, MonkeyDude + arm, CaterKillerJr) and Obj_Bubbler bubbles.
// Clean-room specs: docs/specs/objects/aiz1-badniks-damage.md, monkey-dude.md, water-drowning.md.
import type { CollisionResult } from '../collision/index.ts';
import {
  abs16,
  add16,
  add32,
  getCosine,
  getSine,
  neg16,
  pixelToPosition,
  positionToPixel,
  shiftLeft16,
  shiftRightArithmetic,
  shiftRightArithmetic16,
  shiftRightLogical16,
  speedToPositionDelta,
  sub16,
  sub32,
} from '../fixed/index.ts';
import { nextCoreRandom } from './core-random.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  STATUS2_BUBBLE_SHIELD,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
} from '../state/types.ts';
import {
  checkTouchHarmfulBox,
  checkTouchVulnerableEnemy,
  spawnStageBubble,
  spawnStageProjectile,
} from './combat-touch.ts';
import type { RingManagerState } from './rings.ts';
import { solidHalfExtents, type SolidHalfExtents } from './solid-support.ts';
import {
  MAX_STAGE_BUBBLES,
  type MonkeyArmState,
  type StageObjectEntry,
  type StageObjectsState,
  type StageTerrainCollision,
} from './stage-types.ts';

// Bloominator animation pairs (frame, duration) matching docs/specs/objects/aiz1-badniks-damage.md:133-141
const BLOOM_ANIM_FRAMES = [0, 1, 2, 3, 0, 1, 2, 3, 0] as const;
const BLOOM_ANIM_DURATIONS = [8, 10, 5, 5, 10, 10, 5, 5, 1] as const;

// AirCountdown_WobbleData approximation in integer pixels (±4 px cycle of 128)
const BUBBLE_WOBBLE_OFFSET = [0, 1, 2, 3, 4, 3, 2, 1, 0, -1, -2, -3, -4, -3, -2, -1] as const;

const RHINOBOT_HALF_W = 8;

const _badnikFloorScratch: CollisionResult = { dist: 0, angle: 0 };
const _rhinobotSolidScratch: SolidHalfExtents = { halfW: 0, halfH: 0 };

export function stepBloominator(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  camX: number,
  slot: number,
  ringManager?: RingManagerState,
): void {
  if (entry.explosionTimer > 0) {
    entry.explosionTimer = sub16(entry.explosionTimer, 1);
  }
  if (!entry.active) {
    return;
  }

  const onScreen = entry.x >= sub16(camX, 64) && entry.x <= add16(camX, 384);
  if (entry.routine === 0) {
    entry.mappingFrame = 0;
    if (onScreen) {
      if (entry.animTimer > 0) {
        entry.animTimer = sub16(entry.animTimer, 1);
      } else {
        entry.routine = 1;
        entry.animStep = 0;
        entry.animTimer = BLOOM_ANIM_DURATIONS[0] ?? 8;
        entry.mappingFrame = BLOOM_ANIM_FRAMES[0] ?? 0;
      }
    }
  } else {
    if (entry.animTimer > 0) {
      entry.animTimer = sub16(entry.animTimer, 1);
    }
    if (entry.animTimer <= 0) {
      const nextStep = add16(entry.animStep, 1);
      if (nextStep >= BLOOM_ANIM_FRAMES.length) {
        entry.routine = 0;
        entry.animStep = 0;
        entry.animTimer = 120;
        entry.mappingFrame = 0;
      } else {
        entry.animStep = nextStep;
        entry.mappingFrame = BLOOM_ANIM_FRAMES[nextStep] ?? 0;
        entry.animTimer = BLOOM_ANIM_DURATIONS[nextStep] ?? 5;
        if (nextStep === 3 || nextStep === 7) {
          entry.shotCount = add16(entry.shotCount, 1);
          const xVel = (entry.shotCount & 1) !== 0 ? -0x0100 : 0x0100;
          spawnStageProjectile(state, 1, entry.x, sub16(entry.y, 16), xVel, -0x0500, 0x0038);
        }
      }
    }
  }

  checkTouchVulnerableEnemy(entry, 12, 24, state, coreState, slot, ringManager);
}

function rhinobotBlockedAhead(entry: StageObjectEntry, state: StageObjectsState): boolean {
  // Look one frame ahead: front edge plus this frame's travel (and the 0x0010 acceleration step).
  const reach = add16(RHINOBOT_HALF_W, add16(abs16(shiftRightArithmetic16(entry.xVel, 8)), 1));
  const aheadX = add16(entry.x, entry.dir < 0 ? -reach : reach);
  for (let i = 0; i < state.entries.length; i = add16(i, 1)) {
    const other = state.entries[i];
    if (other === undefined || other === entry || !solidHalfExtents(other, _rhinobotSolidScratch)) {
      continue;
    }
    if (
      abs16(sub16(aheadX, other.x)) < _rhinobotSolidScratch.halfW &&
      abs16(sub16(entry.y, other.y)) < add16(_rhinobotSolidScratch.halfH, RHINOBOT_HALF_W)
    ) {
      return true;
    }
  }
  return false;
}

export function stepRhinobot(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
  terrain?: StageTerrainCollision,
): void {
  if (entry.explosionTimer > 0) {
    entry.explosionTimer = sub16(entry.explosionTimer, 1);
  }
  if (!entry.active) {
    return;
  }

  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));

  if (entry.routine === 0) {
    const dx = sub16(px, entry.x);
    const dy = sub16(py, entry.y);
    const inFront = entry.dir < 0 ? dx < 0 : dx > 0;
    if (inFront && abs16(dx) <= 96 && abs16(dy) <= 32) {
      entry.routine = 1;
      entry.animTimer = 32;
      entry.xVel = 0;
      entry.mappingFrame = 0;
    } else {
      if (terrain !== undefined) {
        const probeX = add16(entry.x, entry.dir < 0 ? -4 : 4);
        terrain.findFloor(probeX, add16(entry.y, 16), 0x0c, _badnikFloorScratch);
        if (_badnikFloorScratch.dist >= -1 && _badnikFloorScratch.dist < 12) {
          entry.y = add16(entry.y, _badnikFloorScratch.dist);
          entry.yPos = pixelToPosition(entry.y);
        } else {
          entry.xVel = 0;
          entry.dir = -entry.dir;
          entry.subPhase = 0;
        }
      }

      if (rhinobotBlockedAhead(entry, state)) {
        entry.xVel = 0;
        entry.dir = -entry.dir;
        entry.subPhase = 0;
      }

      const targetVel = entry.dir < 0 ? -0x0300 : 0x0300;
      if (entry.subPhase === 0) {
        const accel = entry.dir < 0 ? -0x0010 : 0x0010;
        entry.xVel = add16(entry.xVel, accel);
        if (entry.xVel === targetVel) {
          entry.subPhase = 1;
        }
      } else {
        const decel = entry.dir < 0 ? 0x0010 : -0x0010;
        entry.xVel = add16(entry.xVel, decel);
        entry.mappingFrame = abs16(entry.xVel) <= 0x0280 ? 2 : 0;
        if (entry.xVel === 0) {
          entry.dir = -entry.dir;
          entry.subPhase = 0;
          entry.mappingFrame = 0;
        }
      }

      entry.xPos = add32(entry.xPos, speedToPositionDelta(entry.xVel));
      entry.x = positionToPixel(entry.xPos);
      if (terrain === undefined) {
        const offset = sub16(entry.x, entry.spawnX);
        if (offset <= -64) {
          entry.x = sub16(entry.spawnX, 64);
          entry.xPos = pixelToPosition(entry.x);
          entry.xVel = 0;
          entry.dir = 1;
          entry.subPhase = 0;
        } else if (offset >= 64) {
          entry.x = add16(entry.spawnX, 64);
          entry.xPos = pixelToPosition(entry.x);
          entry.xVel = 0;
          entry.dir = -1;
          entry.subPhase = 0;
        }
      }
    }
  } else if (entry.routine === 1) {
    if (entry.animTimer > 0) {
      entry.animTimer = sub16(entry.animTimer, 1);
    }
    if (entry.animTimer <= 0) {
      entry.routine = 2;
      entry.xVel = entry.dir < 0 ? -0x0400 : 0x0400;
    }
  } else if (rhinobotBlockedAhead(entry, state)) {
    entry.xVel = 0;
    entry.dir = -entry.dir;
    entry.routine = 0;
    entry.subPhase = 0;
  } else {
    entry.xPos = add32(entry.xPos, speedToPositionDelta(entry.xVel));
    entry.x = positionToPixel(entry.xPos);
    if (terrain !== undefined) {
      const probeX = add16(entry.x, entry.dir < 0 ? -4 : 4);
      terrain.findFloor(probeX, add16(entry.y, 16), 0x0c, _badnikFloorScratch);
      if (_badnikFloorScratch.dist >= -1 && _badnikFloorScratch.dist < 12) {
        entry.y = add16(entry.y, _badnikFloorScratch.dist);
        entry.yPos = pixelToPosition(entry.y);
      } else {
        entry.xVel = 0;
        entry.dir = -entry.dir;
        entry.routine = 0;
        entry.subPhase = 0;
      }
    } else if (abs16(sub16(entry.x, entry.spawnX)) >= 128) {
      entry.xVel = 0;
      entry.dir = -entry.dir;
      entry.routine = 0;
      entry.subPhase = 0;
    }
  }

  checkTouchVulnerableEnemy(entry, 8, 8, state, coreState, slot, ringManager);
}

export function placeMonkeyArm(entry: StageObjectEntry, arm: MonkeyArmState): void {
  arm.x[0] = add16(entry.x, entry.hflip ? -14 : 14);
  arm.y[0] = sub16(entry.y, entry.mappingFrame === 0 ? 2 : 4);
  for (let link = 1; link < 5; link = add16(link, 1)) {
    const delay = shiftLeft16(link, arm.raised ? 1 : 2);
    const angle = arm.history[sub16(arm.cursor, delay) & 31]!;
    const facing = entry.hflip ? neg16(angle) & 0xff : angle;
    // GetSineCosine returns 8.8. Multiplying by radius 8 then shifting by 8 is a shift by 5.
    arm.x[link] = add16(arm.x[sub16(link, 1)]!, shiftRightArithmetic(getSine(facing), 5));
    arm.y[link] = add16(arm.y[sub16(link, 1)]!, shiftRightArithmetic(getCosine(facing), 5));
  }
}

function monkeySeesPlayer(entry: StageObjectEntry, core: CoreState): boolean {
  let nearest = 128;
  let ahead = false;
  for (let player = 0; player < 2; player = add16(player, 1)) {
    if (core.playerRoutine(player) !== 2) continue;
    const dx = sub16(positionToPixel(core.playerXPos(player)), entry.x);
    const distance = Math.abs(dx);
    if (distance < nearest) {
      nearest = distance;
      ahead = entry.hflip ? dx > 0 : dx < 0;
    }
  }
  return ahead;
}

function beginMonkeySwing(arm: MonkeyArmState, core: CoreState): void {
  // Deterministic draw for direction and a 0..60-frame wait in steps of four.
  const seed = nextCoreRandom(core);
  arm.direction = (seed & 1) === 0 ? -1 : 1;
  arm.wait = seed & 0x3c;
  arm.routine = 2;
}

function stepMonkeyArm(entry: StageObjectEntry, state: StageObjectsState, core: CoreState): void {
  const arm = entry.monkeyArm!;
  let release = false;
  switch (arm.routine) {
    case 0:
      arm.angle = add16(arm.angle, 4);
      if (arm.angle === 0x80) beginMonkeySwing(arm, core);
      break;
    case 2:
      if (arm.wait > 0) {
        arm.wait = sub16(arm.wait, 1);
      } else {
        const next = add16(arm.angle, arm.direction);
        arm.angle = Math.max(0x20, Math.min(next, 0x80));
        if (next >= 0x80) arm.direction = -1;
        if (next <= 0x20) arm.direction = 1;
      }
      if (monkeySeesPlayer(entry, core)) {
        arm.raised = true;
        arm.handFrame = 6;
        arm.routine = 4;
      }
      break;
    case 4:
      arm.angle = Math.min(0xc0, add16(arm.angle, 4));
      if (arm.angle === 0xc0) arm.routine = 6;
      break;
    case 6:
      arm.angle = add16(arm.angle, 8) & 0xff;
      if (arm.angle === 0x60) arm.routine = 8;
      break;
    case 8:
      arm.angle = add16(arm.angle, 2);
      if (arm.angle > 0x7c && arm.handFrame === 6) {
        arm.handFrame = 4;
        release = true;
      }
      if (arm.angle === 0x80) arm.routine = 10;
      break;
    case 10:
      arm.raised = false;
      beginMonkeySwing(arm, core);
      break;
  }
  arm.cursor = add16(arm.cursor, 1) & 31;
  arm.history[arm.cursor] = arm.angle;
  placeMonkeyArm(entry, arm);
  if (release) {
    spawnStageProjectile(state, 2, arm.x[4]!, arm.y[4]!, entry.hflip ? 0x200 : -0x200, -0x400, 0x20);
    state.missileThrowSfxCount = add16(state.missileThrowSfxCount, 1);
  }
}

export function stepMonkeyDude(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
): void {
  if (entry.explosionTimer > 0) {
    entry.explosionTimer = sub16(entry.explosionTimer, 1);
  }
  if (!entry.active) {
    return;
  }

  const climbSteps = shiftRightLogical16(entry.subtype, 2);

  if (entry.routine === 0) {
    entry.mappingFrame = entry.phase < 8 ? 0 : 1;
    entry.phase = add16(entry.phase, 1) & 0x0f;
    if (entry.animTimer > 0) {
      entry.animTimer = sub16(entry.animTimer, 1);
    } else if (climbSteps > 0) {
      entry.routine = 1;
      entry.phase = 0;
      entry.mappingFrame = 0;
      if (entry.shotCount <= 0) {
        entry.shotCount = climbSteps;
      }
    }
  } else {
    entry.phase = add16(entry.phase, 1);
    if (entry.phase >= 8) {
      entry.phase = 0;
      const nextFrame = entry.mappingFrame === 0 ? 2 : 0;
      entry.mappingFrame = nextFrame;

      if (entry.subPhase === 0 && nextFrame === 0) {
        entry.y = add16(entry.y, 8);
        entry.yPos = pixelToPosition(entry.y);
        entry.shotCount = sub16(entry.shotCount, 1);
        if (entry.shotCount <= 1) {
          entry.subPhase = 1;
          entry.shotCount = climbSteps;
          entry.animTimer = 59;
          entry.routine = 0;
        }
      } else if (entry.subPhase === 1 && nextFrame === 2) {
        entry.shotCount = sub16(entry.shotCount, 1);
        if (entry.shotCount > 0) {
          entry.y = sub16(entry.y, 8);
          entry.yPos = pixelToPosition(entry.y);
        } else {
          entry.subPhase = 0;
          entry.shotCount = climbSteps;
          entry.animTimer = 59;
          entry.routine = 0;
        }
      }
    }
  }

  checkTouchVulnerableEnemy(entry, 8, 8, state, coreState, slot, ringManager);
  const partner = slot ^ 1;
  if (entry.active && coreState.playerRoutine(partner) === 2) {
    checkTouchVulnerableEnemy(entry, 8, 8, state, coreState, partner, ringManager);
  }
  if (entry.active) stepMonkeyArm(entry, state, coreState);
}

export function stepCaterKillerJr(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
): void {
  if (entry.explosionTimer > 0) {
    entry.explosionTimer = sub16(entry.explosionTimer, 1);
  }

  // Step body segments even after head is destroyed (for scatter fall)
  if (entry.childStart >= 0) {
    for (let s = 0; s < entry.childCount; s = add16(s, 1)) {
      const idx = add16(entry.childStart, s);
      if ((state.caterSegmentActive[idx] ?? 0) === 0) {
        continue;
      }

      if ((state.caterSegmentScattered[idx] ?? 0) !== 0) {
        let sxPos = state.caterSegmentXPos[idx] ?? 0;
        let syPos = state.caterSegmentYPos[idx] ?? 0;
        const sxVel = state.caterSegmentXVel[idx] ?? 0;
        let syVel = state.caterSegmentYVel[idx] ?? 0;
        sxPos = add32(sxPos, speedToPositionDelta(sxVel));
        syPos = add32(syPos, speedToPositionDelta(syVel));
        syVel = add16(syVel, 0x0038);
        state.caterSegmentXPos[idx] = sxPos;
        state.caterSegmentYPos[idx] = syPos;
        state.caterSegmentYVel[idx] = syVel;
        if (coreState.cameraMaxYPos > 0 && positionToPixel(syPos) > add16(coreState.cameraMaxYPos, 256)) {
          state.caterSegmentActive[idx] = 0;
        }
        continue;
      }

      const delay = state.caterSegmentDelay[idx] ?? 0;
      if (delay > 0) {
        state.caterSegmentDelay[idx] = sub16(delay, 1);
      } else {
        let sxPos = state.caterSegmentXPos[idx] ?? 0;
        let syPos = state.caterSegmentYPos[idx] ?? 0;
        let sxVel = state.caterSegmentXVel[idx] ?? 0;
        let syVel = state.caterSegmentYVel[idx] ?? 0;
        let segRoutine = state.caterSegmentRoutine[idx] ?? 4;
        let swingCount = state.caterSegmentSwingCount[idx] ?? 0;

        sxPos = add32(sxPos, speedToPositionDelta(sxVel));
        syPos = add32(syPos, speedToPositionDelta(syVel));

        if (segRoutine === 4) {
          const goingDown = (swingCount & 1) !== 0;
          syVel = add16(syVel, goingDown ? 0x0008 : -0x0008);
          if ((!goingDown && syVel <= -0x0080) || (goingDown && syVel >= 0x0080)) {
            swingCount = sub16(swingCount, 1);
            if (swingCount < 0) {
              segRoutine = 6;
              syVel = 0x0100;
            }
          }
        } else if (segRoutine === 6) {
          syVel = sub16(syVel, 0x0008);
          if (syVel <= -0x0100) {
            segRoutine = 8;
            sxVel = neg16(sxVel);
          }
        } else {
          syVel = add16(syVel, 0x0008);
          if (syVel >= 0x0100) {
            segRoutine = 4;
            syVel = 0x0080;
            swingCount = 3;
          }
        }

        state.caterSegmentXPos[idx] = sxPos;
        state.caterSegmentYPos[idx] = syPos;
        state.caterSegmentXVel[idx] = sxVel;
        state.caterSegmentYVel[idx] = syVel;
        state.caterSegmentRoutine[idx] = segRoutine;
        state.caterSegmentSwingCount[idx] = swingCount;
      }

      if ((state.caterSegmentHarmful[idx] ?? 0) !== 0) {
        const segX = positionToPixel(state.caterSegmentXPos[idx] ?? 0);
        const segY = positionToPixel(state.caterSegmentYPos[idx] ?? 0);
        const half = state.caterSegmentHalfSize[idx] ?? 8;
        checkTouchHarmfulBox(segX, segY, half, half, coreState, slot, ringManager);
      }
    }
  }

  if (!entry.active) {
    return;
  }

  entry.xPos = add32(entry.xPos, speedToPositionDelta(entry.xVel));
  entry.yPos = add32(entry.yPos, speedToPositionDelta(entry.yVel));
  entry.x = positionToPixel(entry.xPos);
  entry.y = positionToPixel(entry.yPos);

  if (entry.routine === 4) {
    const goingDown = (entry.shotCount & 1) !== 0;
    entry.yVel = add16(entry.yVel, goingDown ? 0x0008 : -0x0008);
    if ((!goingDown && entry.yVel <= -0x0080) || (goingDown && entry.yVel >= 0x0080)) {
      entry.shotCount = sub16(entry.shotCount, 1);
      if (entry.shotCount < 0) {
        entry.routine = 6;
        entry.yVel = 0x0100;
      }
    }
  } else if (entry.routine === 6) {
    entry.yVel = sub16(entry.yVel, 0x0008);
    if (entry.yVel <= -0x0100) {
      entry.routine = 8;
      entry.xVel = neg16(entry.xVel);
      entry.dir = -entry.dir;
    }
  } else {
    entry.yVel = add16(entry.yVel, 0x0008);
    if (entry.yVel >= 0x0100) {
      entry.routine = 4;
      entry.yVel = 0x0080;
      entry.shotCount = 3;
    }
  }

  checkTouchVulnerableEnemy(entry, 8, 8, state, coreState, slot, ringManager);
}

export function stepBubbler(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
): void {
  const waterLevel = coreState.waterLevel;
  if (!coreState.waterActive || entry.y <= waterLevel) {
    return;
  }

  if (entry.animTimer > 0) {
    entry.animTimer = sub16(entry.animTimer, 1);
    return;
  }

  const period = entry.subtype & 0x7f;
  const cyclePeriod = add16(period, 1);
  const curCount = add16(entry.shotCount, 1);
  const spawnLarge = curCount >= cyclePeriod;
  entry.shotCount = spawnLarge ? 0 : curCount;

  const subtype = spawnLarge ? 2 : (entry.phase & 1);
  entry.phase = add16(entry.phase, 1) & 0x0f;
  const offsetX = sub16((entry.phase & 0x0f), 8);
  spawnStageBubble(state, subtype, add16(entry.x, offsetX), entry.y);

  // Deterministic burst spacing in [60..128] frames using levelFrameCounter
  entry.animTimer = spawnLarge ? 128 : 60;
}

export function stepStageBubbles(
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  if (state.bubbleCount === 0) {
    return;
  }

  const waterLevel = coreState.waterLevel;
  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const canBreathe =
    coreState.playerRoutine(slot) < 6 &&
    coreState.playerObjectControl(slot) < 0x80 &&
    (coreState.playerStatusSecondary(slot) & STATUS2_BUBBLE_SHIELD) === 0;

  for (let i = 0; i < MAX_STAGE_BUBBLES; i = add16(i, 1)) {
    if ((state.bubbleActive[i] ?? 0) === 0) {
      continue;
    }

    const nextYPos = add32(state.bubbleYPos[i] ?? 0, speedToPositionDelta(-0x0088));
    const curY = positionToPixel(nextYPos);
    if ((!coreState.waterActive && coreState.aiz2.waterTarget !== 0) || (waterLevel > 0 && curY <= waterLevel)) {
      state.bubbleActive[i] = 0;
      state.bubbleCount = sub16(state.bubbleCount, 1);
      continue;
    }

    state.bubbleYPos[i] = nextYPos;
    const wobble = add16(state.bubbleWobble[i] ?? 0, 1) & 0x7f;
    state.bubbleWobble[i] = wobble;
    const wobbleIdx = shiftRightLogical16(wobble, 3) & 0x0f;
    const curX = add16(state.bubbleBaseX[i] ?? 0, BUBBLE_WOBBLE_OFFSET[wobbleIdx] ?? 0);
    state.bubbleXPos[i] = pixelToPosition(curX);

    if ((state.bubbleSubtype[i] ?? 0) === 2 && (state.bubbleBreathable[i] ?? 0) === 0) {
      const timer = sub16(state.bubbleTimer[i] ?? 0, 1);
      if (timer <= 0) {
        const nextFrame = add16(state.bubbleFrame[i] ?? 2, 1);
        state.bubbleFrame[i] = nextFrame;
        if (nextFrame >= 6) {
          state.bubbleBreathable[i] = 1;
        } else {
          state.bubbleTimer[i] = 15;
        }
      } else {
        state.bubbleTimer[i] = timer;
      }
    }

    if (canBreathe && (state.bubbleBreathable[i] ?? 0) !== 0) {
      if (
        px >= sub16(curX, 16) &&
        px < add16(curX, 16) &&
        py > curY &&
        py < add16(curY, 16)
      ) {
        coreState.setPlayerAirLeft(slot, 30);
        coreState.waterAirSubTimer = 59;
        coreState.drownCountdownNumber = -1;
        coreState.setPlayerXVel(slot, 0);
        coreState.setPlayerYVel(slot, 0);
        coreState.setPlayerGroundVel(slot, 0);
        coreState.setPlayerAnim(slot, 0x15);
        coreState.setPlayerMoveLock(slot, 35);
        coreState.setPlayerJumping(slot, 0);
        const status = coreState.playerStatus(slot);
        let nextStatus = status & ~(STATUS_PUSHING | STATUS_ROLL_JUMP);
        if ((status & STATUS_ROLLING) !== 0) {
          nextStatus = nextStatus & ~STATUS_ROLLING;
          const defY = coreState.playerDefaultYRadius(slot) || 19;
          const defX = coreState.playerDefaultXRadius(slot) || 9;
          coreState.setPlayerYRadius(slot, defY);
          coreState.setPlayerXRadius(slot, defX);
          coreState.setPlayerYPos(slot, sub32(coreState.playerYPos(slot), pixelToPosition(5)));
        }
        coreState.setPlayerStatus(slot, nextStatus);
        state.bubbleSfxCount = add16(state.bubbleSfxCount, 1);
        state.bubbleActive[i] = 0;
        state.bubbleCount = sub16(state.bubbleCount, 1);
      }
    }
  }
}
