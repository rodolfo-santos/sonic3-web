// Angel Island Zone Act 1 stage objects manager & declarative handler registry.
// Clean-room specification: docs/specs/objects/aiz1-objects.md.
// Pure integer / 32-bit fixed-point arithmetic (ADR-0019 rule 4) and zero per-frame allocations (ADR-0016).

import {
  add16,
  pixelToPosition,
  positionToPixel,
  shiftLeft16,
  shiftRightLogical16,
  sub16,
} from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  placeMonkeyArm,
  stepBloominator,
  stepBubbler,
  stepCaterKillerJr,
  stepMonkeyDude,
  stepRhinobot,
  stepStageBubbles,
} from './aiz1-badniks.ts';
import { AIZ1_MINIBOSS_MODE_IDLE } from '../state/types.ts';
import { armAiz1MinibossCutscene, stepAiz1Miniboss } from './aiz1-miniboss.ts';
import { armAiz2EndBossEntry, stepAiz2Boss } from './aiz2-boss.ts';
import { stepRock, stepRockFragments } from './breakable-rock.ts';
import { stepSpikes, stepStageProjectiles } from './combat-touch.ts';
import {
  createCollapsePieces,
  stepAutoSpinAndTunnel,
  stepCollapsingPlatform,
  stepCorkFloor,
  stepFallingLog,
  stepFloatingPlatform,
  stepForegroundPlant,
  stepMonitor,
  stepSpring,
  stepStarPost,
  stepTwistedRamp,
} from './gimmicks.ts';
import {
  createHollowTreeState,
  resetHollowTreeState,
  stepHollowTree,
} from './hollow-tree.ts';
import {
  addRideVine,
  createRideVineState,
  resetRideVineState,
  rideVineHeld,
  stepRideVine,
  stepRideVineClock,
} from './ride-vine.ts';
import type { RingManagerState } from './rings.ts';
import { releaseOrphanOnObject } from './solid-support.ts';
import {
  MAX_CATERKILLER_SEGMENTS,
  MAX_ROCK_FRAGMENTS,
  MAX_STAGE_BUBBLES,
  MAX_STAGE_PROJECTILES,
  OBJECT_ID_AIZ1_MINIBOSS_CUTSCENE,
  OBJECT_ID_AIZ2_END_BOSS,
  OBJECT_ID_AUTO_SPIN,
  OBJECT_ID_AUTO_TUNNEL,
  OBJECT_ID_BLOOMINATOR,
  OBJECT_ID_BUBBLER,
  OBJECT_ID_CATERKILLER_JR,
  OBJECT_ID_COLLAPSING_PLATFORM,
  OBJECT_ID_CORK_FLOOR,
  OBJECT_ID_FALLING_LOG,
  OBJECT_ID_FLOATING_PLATFORM,
  OBJECT_ID_FOREGROUND_PLANT,
  OBJECT_ID_GIANT_RIDE_VINE,
  OBJECT_ID_HOLLOW_TREE,
  OBJECT_ID_MONITOR,
  OBJECT_ID_MONKEY_DUDE,
  OBJECT_ID_RHINOBOT,
  OBJECT_ID_RIDE_VINE,
  OBJECT_ID_ROCK,
  OBJECT_ID_SPIKES,
  OBJECT_ID_SPRING,
  OBJECT_ID_STARPOST,
  OBJECT_ID_TWISTED_RAMP,
  type CollapseData,
  type StageObjectEntry,
  type StageObjectPlacement,
  type StageObjectsState,
  type StageObjectStepFn,
  type StageTerrainCollision,
} from './stage-types.ts';

function initEntryRuntimeFields(entry: StageObjectEntry): void {
  entry.rockPushContacts = 0;
  if (entry.collapse) {
    entry.collapse.active.fill(0);
    entry.collapse.delay.fill(0);
    entry.collapse.yOffset.fill(0);
    entry.collapse.yVelocity.fill(0);
    entry.collapse.support = 0;
    entry.collapse.remaining = 0;
    entry.animTimer = 0;
  }
  entry.x = entry.spawnX;
  entry.y = entry.spawnY;
  entry.xPos = pixelToPosition(entry.spawnX);
  entry.yPos = pixelToPosition(entry.spawnY);
  entry.active = true;
  entry.broken = false;
  entry.activated = false;
  entry.explosionTimer = 0;
  entry.dir = entry.hflip ? 1 : -1;
  entry.phase = 0;
  entry.standing = false;
  entry.routine = 0;
  entry.subPhase = 0;
  entry.shotCount = 0;
  entry.animStep = 0;
  entry.mappingFrame = 0;
  entry.retractOffset = 0;
  entry.retractWait = 60;

  if (entry.id === OBJECT_ID_BLOOMINATOR) {
    entry.animTimer = 31;
    entry.xVel = 0;
    entry.yVel = 0;
  } else if (entry.id === OBJECT_ID_RHINOBOT) {
    entry.animTimer = 0;
    entry.xVel = 0;
    entry.yVel = 0;
  } else if (entry.id === OBJECT_ID_MONKEY_DUDE) {
    entry.animTimer = 59;
    entry.xVel = 0;
    entry.yVel = 0;
    entry.shotCount = shiftRightLogical16(entry.subtype, 3);
    const arm = entry.monkeyArm!;
    arm.routine = 0;
    arm.angle = 0;
    arm.raised = false;
    arm.direction = 1;
    arm.wait = 0;
    arm.cursor = 0;
    arm.history.fill(0);
    arm.handFrame = 6;
    placeMonkeyArm(entry, arm);
  } else if (entry.id === OBJECT_ID_CATERKILLER_JR) {
    entry.routine = 4;
    entry.xVel = -0x0100;
    entry.yVel = 0x0080;
    entry.shotCount = 3;
    entry.animTimer = 0;
  } else if (entry.id === OBJECT_ID_BUBBLER) {
    entry.animTimer = 60;
    entry.xVel = 0;
    entry.yVel = 0;
  } else {
    entry.animTimer = 0;
    entry.xVel = 0;
    entry.yVel = 0;
  }
}

function initCaterSegments(state: StageObjectsState, entry: StageObjectEntry): void {
  if (entry.childStart < 0 || entry.childCount <= 0) {
    return;
  }
  const headXPos = pixelToPosition(entry.spawnX);
  const headYPos = pixelToPosition(entry.spawnY);
  for (let s = 0; s < entry.childCount; s = add16(s, 1)) {
    const idx = add16(entry.childStart, s);
    const subtypeVal = shiftLeft16(s, 1); // 0, 2, 4, 6, 8, 10
    const delay = sub16(64, shiftLeft16(add16(subtypeVal, 2), 2)); // 56, 48, 40, 32, 24, 16
    state.caterSegmentActive[idx] = 1;
    state.caterSegmentHarmful[idx] = 1;
    state.caterSegmentScattered[idx] = 0;
    state.caterSegmentDelay[idx] = delay;
    state.caterSegmentRoutine[idx] = 4;
    state.caterSegmentSwingCount[idx] = 3;
    state.caterSegmentHalfSize[idx] = s >= 4 ? 4 : 8;
    state.caterSegmentFrame[idx] = s >= 4 ? 3 : s === 3 ? 2 : 1;
    state.caterSegmentXPos[idx] = headXPos;
    state.caterSegmentYPos[idx] = headYPos;
    state.caterSegmentXVel[idx] = -0x0100;
    state.caterSegmentYVel[idx] = 0x0080;
  }
}

export function createStageObjectsState(
  placements: readonly StageObjectPlacement[],
  collapseData?: CollapseData,
): StageObjectsState {
  const entries: StageObjectEntry[] = new Array<StageObjectEntry>(placements.length);
  let nextCaterSeg = 0;

  for (let i = 0; i < placements.length; i = add16(i, 1)) {
    const p = placements[i]!;
    let childStart = -1;
    let childCount = 0;
    if (p.id === OBJECT_ID_CATERKILLER_JR && add16(nextCaterSeg, 6) <= MAX_CATERKILLER_SEGMENTS) {
      childStart = nextCaterSeg;
      childCount = 6;
      nextCaterSeg = add16(nextCaterSeg, 6);
    }

    const entry: StageObjectEntry = {
      collapse: p.id === OBJECT_ID_COLLAPSING_PLATFORM ? createCollapsePieces(collapseData?.delays.length ?? 24) : undefined,
      rockPushContacts: 0,
      monkeyArm: p.id === OBJECT_ID_MONKEY_DUDE ? {
        routine: 0, angle: 0, raised: false, direction: 1, wait: 0, cursor: 0, handFrame: 6,
        history: new Uint8Array(32), x: new Int16Array(5), y: new Int16Array(5),
      } : undefined,
      id: p.id,
      subtype: p.subtype,
      spawnX: p.x,
      spawnY: p.y,
      hflip: p.hflip,
      vflip: p.vflip,
      x: p.x,
      y: p.y,
      active: true,
      broken: false,
      activated: false,
      animTimer: 0,
      explosionTimer: 0,
      dir: p.hflip ? 1 : -1,
      phase: 0,
      standing: false,
      routine: 0,
      xPos: 0,
      yPos: 0,
      xVel: 0,
      yVel: 0,
      subPhase: 0,
      shotCount: 0,
      animStep: 0,
      mappingFrame: 0,
      childStart,
      childCount,
      retractOffset: 0,
      retractWait: 60,
    };
    initEntryRuntimeFields(entry);
    entries[i] = entry;
  }

  const state: StageObjectsState = {
    collapseData,
    entries,
    missileThrowSfxCount: 0,
    ringSfxCount: 0,
    springSfxCount: 0,
    popSfxCount: 0,
    bubbleSfxCount: 0,
    collapseSfxCount: 0,
    hollowTree: createHollowTreeState(),
    rideVine: createRideVineState(),
    rockFragmentActive: new Uint8Array(MAX_ROCK_FRAGMENTS),
    rockFragmentFrame: new Uint8Array(MAX_ROCK_FRAGMENTS),
    rockFragmentTimer: new Uint8Array(MAX_ROCK_FRAGMENTS),
    rockFragmentXPos: new Int32Array(MAX_ROCK_FRAGMENTS),
    rockFragmentYPos: new Int32Array(MAX_ROCK_FRAGMENTS),
    rockFragmentXVel: new Int16Array(MAX_ROCK_FRAGMENTS),
    rockFragmentYVel: new Int16Array(MAX_ROCK_FRAGMENTS),
    lastEnemyScoreAwarded: 0,

    projectileCount: 0,
    projectileActive: new Uint8Array(MAX_STAGE_PROJECTILES),
    projectileKind: new Uint8Array(MAX_STAGE_PROJECTILES),
    projectileHarmful: new Uint8Array(MAX_STAGE_PROJECTILES),
    projectileXPos: new Int32Array(MAX_STAGE_PROJECTILES),
    projectileYPos: new Int32Array(MAX_STAGE_PROJECTILES),
    projectileXVel: new Int16Array(MAX_STAGE_PROJECTILES),
    projectileYVel: new Int16Array(MAX_STAGE_PROJECTILES),
    projectileGravity: new Int16Array(MAX_STAGE_PROJECTILES),

    bubbleCount: 0,
    bubbleActive: new Uint8Array(MAX_STAGE_BUBBLES),
    bubbleSubtype: new Uint8Array(MAX_STAGE_BUBBLES),
    bubbleBreathable: new Uint8Array(MAX_STAGE_BUBBLES),
    bubbleFrame: new Uint8Array(MAX_STAGE_BUBBLES),
    bubbleTimer: new Uint8Array(MAX_STAGE_BUBBLES),
    bubbleWobble: new Uint8Array(MAX_STAGE_BUBBLES),
    bubbleBaseX: new Int16Array(MAX_STAGE_BUBBLES),
    bubbleXPos: new Int32Array(MAX_STAGE_BUBBLES),
    bubbleYPos: new Int32Array(MAX_STAGE_BUBBLES),

    caterSegmentCount: nextCaterSeg,
    caterSegmentActive: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentHarmful: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentScattered: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentDelay: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentRoutine: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentSwingCount: new Int8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentHalfSize: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentFrame: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentXPos: new Int32Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentYPos: new Int32Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentXVel: new Int16Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentYVel: new Int16Array(MAX_CATERKILLER_SEGMENTS),
  };

  for (let i = 0; i < entries.length; i = add16(i, 1)) {
    const e = entries[i];
    if (e !== undefined && (e.id === OBJECT_ID_RIDE_VINE || e.id === OBJECT_ID_GIANT_RIDE_VINE)) {
      e.phase = addRideVine(
        state.rideVine,
        i,
        e.id === OBJECT_ID_GIANT_RIDE_VINE,
        e.subtype,
        e.x,
        e.y,
      );
    }
    if (e !== undefined && e.id === OBJECT_ID_CATERKILLER_JR) {
      initCaterSegments(state, e);
    }
  }

  return state;
}

export function resetStageObjectsState(state: StageObjectsState): void {
  state.missileThrowSfxCount = 0;
  state.ringSfxCount = 0;
  state.springSfxCount = 0;
  state.popSfxCount = 0;
  state.bubbleSfxCount = 0;
  state.collapseSfxCount = 0;
  resetHollowTreeState(state.hollowTree);
  resetRideVineState(state.rideVine);
  state.rockFragmentActive.fill(0);
  state.rockFragmentFrame.fill(0);
  state.rockFragmentTimer.fill(0);
  state.rockFragmentXPos.fill(0);
  state.rockFragmentYPos.fill(0);
  state.rockFragmentXVel.fill(0);
  state.rockFragmentYVel.fill(0);
  state.lastEnemyScoreAwarded = 0;
  state.projectileCount = 0;
  state.projectileActive.fill(0);
  state.projectileKind.fill(0);
  state.projectileHarmful.fill(0);
  state.projectileXPos.fill(0);
  state.projectileYPos.fill(0);
  state.projectileXVel.fill(0);
  state.projectileYVel.fill(0);
  state.projectileGravity.fill(0);
  state.bubbleCount = 0;
  state.bubbleActive.fill(0);
  state.bubbleSubtype.fill(0);
  state.bubbleBreathable.fill(0);
  state.bubbleFrame.fill(0);
  state.bubbleTimer.fill(0);
  state.bubbleWobble.fill(0);
  state.bubbleBaseX.fill(0);
  state.bubbleXPos.fill(0);
  state.bubbleYPos.fill(0);
  state.caterSegmentActive.fill(0);
  state.caterSegmentHarmful.fill(0);
  state.caterSegmentScattered.fill(0);

  for (let i = 0; i < state.entries.length; i = add16(i, 1)) {
    const entry = state.entries[i];
    if (entry === undefined) continue;
    initEntryRuntimeFields(entry);
    if (entry.id === OBJECT_ID_CATERKILLER_JR) {
      initCaterSegments(state, entry);
    }
  }
}

// Static zero-allocation handler wrappers adapting each object family to StageObjectStepFn.
const handleSpring: StageObjectStepFn = (entry, state, coreState, _camX, _camY, _frameCounter, slot) => {
  stepSpring(entry, state, coreState, slot);
};
const handleMonitor: StageObjectStepFn = (entry, state, coreState, _camX, _camY, _frameCounter, slot, ringManager, terrain) => {
  stepMonitor(entry, state, coreState, slot, ringManager, terrain);
};
const handleRock: StageObjectStepFn = (entry, state, coreState, _camX, _camY, _frameCounter, slot, _ringManager, terrain) => {
  stepRock(entry, state, coreState, slot, terrain);
};
const handleSpikes: StageObjectStepFn = (entry, _state, coreState, _camX, _camY, _frameCounter, slot, ringManager) => {
  stepSpikes(entry, coreState, slot, ringManager);
};
const handleCollapsingPlatform: StageObjectStepFn = (entry, state, coreState, camX, camY, _frameCounter, slot) => {
  stepCollapsingPlatform(entry, state, coreState, slot, camX, camY);
};
const handleFloatingPlatform: StageObjectStepFn = (entry, _state, coreState, _camX, _camY, frameCounter, slot) => {
  stepFloatingPlatform(entry, coreState, slot, frameCounter);
};
const handleCorkFloor: StageObjectStepFn = (entry, state, coreState, _camX, _camY, _frameCounter, slot) => {
  stepCorkFloor(entry, state, coreState, slot);
};
const handleFallingLog: StageObjectStepFn = (entry, _state, coreState, _camX, _camY, _frameCounter, slot) => {
  stepFallingLog(entry, coreState, slot);
};
const handleRideVine: StageObjectStepFn = (entry, state, coreState, _camX, _camY, frameCounter, slot) => {
  if (entry.phase >= 0) {
    stepRideVine(state.rideVine, coreState, entry.phase, frameCounter, slot);
    entry.activated = rideVineHeld(state.rideVine, entry.phase);
    entry.x = positionToPixel(state.rideVine.anchorX[entry.phase] ?? 0);
    entry.y = positionToPixel(state.rideVine.anchorY[entry.phase] ?? 0);
  }
};
const handleHollowTree: StageObjectStepFn = (entry, state, coreState, camX, _camY, _frameCounter, slot) => {
  stepHollowTree(state.hollowTree, entry.x, entry.y, coreState, slot, camX);
  // The trunk carries the player: keep the on-object bit from being treated as orphaned.
  entry.standing =
    (state.hollowTree.mounted[0] ?? 0) !== 0 || (state.hollowTree.mounted[1] ?? 0) !== 0;
};
const handleTwistedRamp: StageObjectStepFn = (entry, _state, coreState, _camX, _camY, _frameCounter, slot) => {
  stepTwistedRamp(entry, coreState, slot);
};
const handleAutoSpinAndTunnel: StageObjectStepFn = (entry, _state, coreState, _camX, _camY, _frameCounter, slot) => {
  stepAutoSpinAndTunnel(entry, coreState, slot);
};
const handleStarPost: StageObjectStepFn = (entry, state, coreState, _camX, _camY, _frameCounter, slot) => {
  stepStarPost(entry, state, coreState, slot);
};
const handleBubbler: StageObjectStepFn = (entry, state, coreState) => {
  stepBubbler(entry, state, coreState);
};
const handleBloominator: StageObjectStepFn = (entry, state, coreState, camX, _camY, _frameCounter, slot, ringManager) => {
  stepBloominator(entry, state, coreState, camX, slot, ringManager);
};
const handleRhinobot: StageObjectStepFn = (entry, state, coreState, _camX, _camY, _frameCounter, slot, ringManager, terrain) => {
  stepRhinobot(entry, state, coreState, slot, ringManager, terrain);
};
const handleMonkeyDude: StageObjectStepFn = (entry, state, coreState, _camX, _camY, _frameCounter, slot, ringManager) => {
  stepMonkeyDude(entry, state, coreState, slot, ringManager);
};
const handleCaterKillerJr: StageObjectStepFn = (entry, state, coreState, _camX, _camY, _frameCounter, slot, ringManager) => {
  stepCaterKillerJr(entry, state, coreState, slot, ringManager);
};

const handleMinibossCutscene: StageObjectStepFn = (entry, _state, core, _camX, _camY, _frame, slot) => {
  if (slot !== 0 || core.currentZone !== 0 || core.currentAct !== 0 || core.miniboss.mode !== AIZ1_MINIBOSS_MODE_IDLE) return;
  armAiz1MinibossCutscene(core.miniboss, core, entry.spawnX, entry.spawnY);
  core.miniboss.facingLeft = entry.hflip ? 0 : 1;
};

// Object $92 only arms the boss; the boss itself lives in core.aiz2Boss and steps after the list.
const handleAiz2EndBoss: StageObjectStepFn = (entry, _state, core, _camX, _camY, _frame, slot) => {
  if (slot !== 0) return;
  armAiz2EndBossEntry(core, entry.spawnX, entry.spawnY);
};

const STAGE_OBJECT_HANDLERS: Readonly<Record<number, StageObjectStepFn>> = Object.freeze({
  [OBJECT_ID_SPRING]: handleSpring,
  [OBJECT_ID_AIZ1_MINIBOSS_CUTSCENE]: handleMinibossCutscene,
  [OBJECT_ID_AIZ2_END_BOSS]: handleAiz2EndBoss,
  [OBJECT_ID_MONITOR]: handleMonitor,
  [OBJECT_ID_ROCK]: handleRock,
  [OBJECT_ID_SPIKES]: handleSpikes,
  [OBJECT_ID_COLLAPSING_PLATFORM]: handleCollapsingPlatform,
  [OBJECT_ID_FLOATING_PLATFORM]: handleFloatingPlatform,
  [OBJECT_ID_CORK_FLOOR]: handleCorkFloor,
  [OBJECT_ID_FALLING_LOG]: handleFallingLog,
  [OBJECT_ID_RIDE_VINE]: handleRideVine,
  [OBJECT_ID_GIANT_RIDE_VINE]: handleRideVine,
  [OBJECT_ID_HOLLOW_TREE]: handleHollowTree,
  [OBJECT_ID_TWISTED_RAMP]: handleTwistedRamp,
  [OBJECT_ID_AUTO_TUNNEL]: handleAutoSpinAndTunnel,
  [OBJECT_ID_AUTO_SPIN]: handleAutoSpinAndTunnel,
  [OBJECT_ID_STARPOST]: handleStarPost,
  [OBJECT_ID_BUBBLER]: handleBubbler,
  [OBJECT_ID_BLOOMINATOR]: handleBloominator,
  [OBJECT_ID_RHINOBOT]: handleRhinobot,
  [OBJECT_ID_MONKEY_DUDE]: handleMonkeyDude,
  [OBJECT_ID_CATERKILLER_JR]: handleCaterKillerJr,
});

/** Looks up the step handler registered for an interactive stage object ID. */
export function getStageObjectHandler(id: number): StageObjectStepFn | undefined {
  return STAGE_OBJECT_HANDLERS[id];
}

/**
 * Steps active AIZ1 stage objects near the camera window, handling foreground parallax,
 * solid collisions, springs, monitors, spikes, rocks, platforms, StarPost, Bubbler, and badniks.
 */
export function stepStageObjects(
  state: StageObjectsState,
  coreState: CoreState,
  camX: number,
  camY: number,
  frameCounter: number,
  slot = 0,
  ringManager?: RingManagerState,
  terrain?: StageTerrainCollision,
): void {
  const minActiveX = sub16(camX, 192);
  const maxActiveX = add16(camX, 512);

  // Fragments spawned this frame start moving on the next one.
  stepRockFragments(state, camX, camY);
  // A newly released coconut is displayed at the hand for the launch frame.
  stepStageProjectiles(state, coreState, camX, camY, slot, 'coconuts', ringManager);
  stepRideVineClock(state.rideVine);

  for (let i = 0; i < state.entries.length; i = add16(i, 1)) {
    const entry = state.entries[i];
    if (entry === undefined) continue;

    if (entry.id === OBJECT_ID_FOREGROUND_PLANT) {
      stepForegroundPlant(entry, camX, camY);
      continue;
    }

    if (
      !entry.activated &&
      !entry.standing &&
      (entry.spawnX < minActiveX || entry.spawnX > maxActiveX)
    ) {
      if (entry.explosionTimer > 0) {
        entry.explosionTimer = sub16(entry.explosionTimer, 1);
      }
      if (entry.id === OBJECT_ID_MONITOR && entry.animTimer > 0) {
        entry.animTimer = sub16(entry.animTimer, 1);
      }
      continue;
    }

    const handler = STAGE_OBJECT_HANDLERS[entry.id];
    if (handler !== undefined) {
      handler(entry, state, coreState, camX, camY, frameCounter, slot, ringManager, terrain);
    }
  }

  stepStageProjectiles(state, coreState, camX, camY, slot, 'other', ringManager);
  stepStageBubbles(state, coreState, slot);
  releaseOrphanOnObject(state, coreState, slot);
  if (slot === 0) {
    const boss = coreState.miniboss;
    stepAiz1Miniboss(boss, coreState, ringManager, terrain, boss);
    stepAiz2Boss(coreState, ringManager, terrain);
  }
}

// Re-export stage types & constants for 100% backward-compatible imports.
export {
  MAX_CATERKILLER_SEGMENTS,
  MAX_ROCK_FRAGMENTS,
  MAX_STAGE_BUBBLES,
  MAX_STAGE_PROJECTILES,
  OBJECT_ID_AIZ1_TREE,
  OBJECT_ID_AIZ1_MINIBOSS_CUTSCENE,
  OBJECT_ID_AIZ2_END_BOSS,
  OBJECT_ID_AUTO_SPIN,
  OBJECT_ID_AUTO_TUNNEL,
  OBJECT_ID_BLOOMINATOR,
  OBJECT_ID_BUBBLER,
  OBJECT_ID_CATERKILLER_JR,
  OBJECT_ID_COLLAPSING_PLATFORM,
  OBJECT_ID_CORK_FLOOR,
  OBJECT_ID_FALLING_LOG,
  OBJECT_ID_FLOATING_PLATFORM,
  OBJECT_ID_FOREGROUND_PLANT,
  OBJECT_ID_GIANT_RIDE_VINE,
  OBJECT_ID_HOLLOW_TREE,
  OBJECT_ID_MONITOR,
  OBJECT_ID_MONKEY_DUDE,
  OBJECT_ID_RHINOBOT,
  OBJECT_ID_RIDE_VINE,
  OBJECT_ID_ROCK,
  OBJECT_ID_SPIKES,
  OBJECT_ID_SPRING,
  OBJECT_ID_STARPOST,
  OBJECT_ID_TWISTED_RAMP,
  OBJECT_ID_ZIPLINE_PEG,
  type CollapseData,
  type StageObjectEntry,
  type StageObjectPlacement,
  type StageObjectsState,
  type StageObjectStepFn,
  type StageTerrainCollision,
} from './stage-types.ts';
