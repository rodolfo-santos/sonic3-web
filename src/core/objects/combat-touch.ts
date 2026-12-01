// Badnik touch/combat resolution, enemy chain scoring, spikes, and stage projectile/bubble pools.
import {
  abs16,
  add16,
  add32,
  getArcTan,
  getCosine,
  getSine,
  mulSigned16,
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
import { isSuperFormActive } from '../player/super-sonic.ts';
import { hurtCharacter } from '../player/water-and-damage.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_KNUCKLES,
  CHARACTER_TAILS,
  STATUS2_INVINCIBLE,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
  STATUS_UNDERWATER,
  usesSonicMoves,
} from '../state/types.ts';
import { addToScore, type RingManagerState } from './rings.ts';
import { resolveSolidBox } from './solid-support.ts';
import {
  MAX_STAGE_BUBBLES,
  MAX_STAGE_PROJECTILES,
  OBJECT_ID_CATERKILLER_JR,
  type StageObjectEntry,
  type StageObjectsState,
} from './stage-types.ts';

export function spawnStageProjectile(
  state: StageObjectsState,
  kind: number,
  x: number,
  y: number,
  xVel: number,
  yVel: number,
  gravity: number,
): void {
  for (let i = 0; i < MAX_STAGE_PROJECTILES; i = add16(i, 1)) {
    if ((state.projectileActive[i] ?? 0) === 0) {
      state.projectileActive[i] = 1;
      state.projectileKind[i] = kind;
      state.projectileHarmful[i] = 1;
      state.projectileXPos[i] = pixelToPosition(x);
      state.projectileYPos[i] = pixelToPosition(y);
      state.projectileXVel[i] = xVel;
      state.projectileYVel[i] = yVel;
      state.projectileGravity[i] = gravity;
      state.projectileCount = add16(state.projectileCount, 1);
      return;
    }
  }
}

export function spawnStageBubble(
  state: StageObjectsState,
  subtype: number,
  x: number,
  y: number,
): void {
  for (let i = 0; i < MAX_STAGE_BUBBLES; i = add16(i, 1)) {
    if ((state.bubbleActive[i] ?? 0) === 0) {
      state.bubbleActive[i] = 1;
      state.bubbleSubtype[i] = subtype;
      state.bubbleBreathable[i] = 0;
      state.bubbleFrame[i] = subtype;
      state.bubbleTimer[i] = subtype === 2 ? 15 : 0;
      state.bubbleWobble[i] = 0;
      state.bubbleBaseX[i] = x;
      state.bubbleXPos[i] = pixelToPosition(x);
      state.bubbleYPos[i] = pixelToPosition(y);
      state.bubbleCount = add16(state.bubbleCount, 1);
      return;
    }
  }
}

export function isPlayerInstaShieldActive(coreState: CoreState, slot: number): boolean {
  return (
    usesSonicMoves(coreState.playerCharacterId(slot)) &&
    (coreState.playerStatusSecondary(slot) & 0x73) === 0 &&
    coreState.playerDoubleJumpFlag(slot) === 1
  );
}

const TAILS_PROPELLER_CONE_START = 0x20;
const TAILS_PROPELLER_CONE_SIZE = 0x40;

export function isPlayerAttackingEnemy(
  coreState: CoreState,
  slot: number,
  enemyX: number,
  enemyY: number,
  isInstaShield: boolean,
): boolean {
  const status2 = coreState.playerStatusSecondary(slot);
  if (isSuperFormActive(coreState, slot) || (status2 & STATUS2_INVINCIBLE) !== 0 || isInstaShield) {
    return true;
  }
  const anim = coreState.playerAnim(slot);
  const status = coreState.playerStatus(slot);
  if (anim === 2 || anim === 9 || (status & (STATUS_ROLLING | STATUS_ROLL_JUMP)) !== 0) {
    return true;
  }
  const charId = coreState.playerCharacterId(slot);
  const dbl = coreState.playerDoubleJumpFlag(slot);
  if (charId === CHARACTER_KNUCKLES && (dbl === 1 || dbl === 3)) {
    return true;
  }
  if (charId === CHARACTER_TAILS && dbl !== 0 && (status & STATUS_UNDERWATER) === 0) {
    // Propeller attack (Touch_Enemy, docs/specs/player/tails.md section 3.4): only enemies inside the
    // upper 90-degree cone count, i.e. GetArcTan(player - enemy) in [$20, $5F].
    const dx = sub16(positionToPixel(coreState.playerXPos(slot)), enemyX);
    const dy = sub16(positionToPixel(coreState.playerYPos(slot)), enemyY);
    const theta = getArcTan(dx, dy);
    return (sub16(theta, TAILS_PROPELLER_CONE_START) & 0xff) < TAILS_PROPELLER_CONE_SIZE;
  }
  return false;
}

function awardEnemyChainScore(state: StageObjectsState, coreState: CoreState): void {
  const bonusIdx = coreState.chainBonusCounter;
  const nextChain = add16(bonusIdx, 2);
  coreState.chainBonusCounter = nextChain;

  let points: number;
  if (nextChain >= 32) {
    points = 1000;
  } else if (bonusIdx === 0) {
    points = 10;
  } else if (bonusIdx === 2) {
    points = 20;
  } else if (bonusIdx === 4) {
    points = 50;
  } else {
    points = 100;
  }

  state.lastEnemyScoreAwarded = points;
  addToScore(coreState, points);
}

function destroyBadnikOnAttack(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  entry.active = false;
  entry.broken = true;
  entry.explosionTimer = 20;
  state.popSfxCount = add16(state.popSfxCount, 1);

  awardEnemyChainScore(state, coreState);

  const py = positionToPixel(coreState.playerYPos(slot));
  const yVel = coreState.playerYVel(slot);
  if (yVel < 0) {
    coreState.setPlayerYVel(slot, add16(yVel, 0x0100));
  } else if (py < entry.y) {
    coreState.setPlayerYVel(slot, neg16(yVel));
  } else {
    coreState.setPlayerYVel(slot, sub16(yVel, 0x0100));
  }

  if (entry.id === OBJECT_ID_CATERKILLER_JR && entry.childStart >= 0) {
    for (let s = 0; s < entry.childCount; s = add16(s, 1)) {
      const idx = add16(entry.childStart, s);
      if ((state.caterSegmentActive[idx] ?? 0) !== 0) {
        state.caterSegmentHarmful[idx] = 0;
        state.caterSegmentScattered[idx] = 1;
        state.caterSegmentXVel[idx] = (s & 1) === 0 ? -0x0100 : 0x0100;
        state.caterSegmentYVel[idx] = -0x0200;
      }
    }
  }
}

export function checkTouchVulnerableEnemy(
  entry: StageObjectEntry,
  halfW: number,
  halfH: number,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
): void {
  if ((coreState.playerObjectControl(slot) & 0xa0) !== 0 || coreState.playerRoutine(slot) >= 4) {
    return;
  }

  const isInstaShield = isPlayerInstaShieldActive(coreState, slot);
  const pHalfW = isInstaShield ? 24 : 8;
  const rawYRad = coreState.playerYRadius(slot);
  const pHalfH = isInstaShield ? 24 : sub16(rawYRad > 0 ? rawYRad : 19, 3);

  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));

  if (
    Math.abs(sub16(px, entry.x)) > add16(pHalfW, halfW) ||
    Math.abs(sub16(py, entry.y)) > add16(pHalfH, halfH)
  ) {
    return;
  }

  if (isPlayerAttackingEnemy(coreState, slot, entry.x, entry.y, isInstaShield)) {
    destroyBadnikOnAttack(entry, state, coreState, slot);
    return;
  }

  const status2 = coreState.playerStatusSecondary(slot);
  if ((status2 & STATUS2_INVINCIBLE) === 0 && coreState.playerInvulnerabilityTimer(slot) === 0) {
    hurtCharacter(coreState, slot, entry.x, ringManager, false);
  }
}

export function checkTouchHarmfulBox(
  hazardX: number,
  hazardY: number,
  halfW: number,
  halfH: number,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
): boolean {
  if ((coreState.playerObjectControl(slot) & 0xa0) !== 0 || coreState.playerRoutine(slot) >= 4) {
    return false;
  }

  const isInstaShield = isPlayerInstaShieldActive(coreState, slot);
  const status2 = coreState.playerStatusSecondary(slot);
  if (isSuperFormActive(coreState, slot) || (status2 & STATUS2_INVINCIBLE) !== 0 || isInstaShield) {
    return false;
  }
  if (coreState.playerInvulnerabilityTimer(slot) !== 0) {
    return false;
  }

  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const pHalfW = 8;
  const rawYRad = coreState.playerYRadius(slot);
  const pHalfH = sub16(rawYRad > 0 ? rawYRad : 19, 3);

  if (
    Math.abs(sub16(px, hazardX)) <= add16(pHalfW, halfW) &&
    Math.abs(sub16(py, hazardY)) <= add16(pHalfH, halfH)
  ) {
    hurtCharacter(coreState, slot, hazardX, ringManager, false);
    return true;
  }
  return false;
}

export function stepSpikes(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
): void {
  const mode = entry.subtype & 0x0f;
  if (mode === 1 || mode === 2) {
    if (entry.retractWait > 0) {
      entry.retractWait = sub16(entry.retractWait, 1);
    } else {
      if (entry.subPhase === 0) {
        entry.retractOffset = add16(entry.retractOffset, 0x0800);
        if (entry.retractOffset >= 0x2000) {
          entry.retractOffset = 0x2000;
          entry.subPhase = 1;
          entry.retractWait = 60;
        }
      } else {
        entry.retractOffset = sub16(entry.retractOffset, 0x0800);
        if (entry.retractOffset <= 0) {
          entry.retractOffset = 0;
          entry.subPhase = 0;
          entry.retractWait = 60;
        }
      }
    }
    const deltaPx = shiftRightArithmetic16(entry.retractOffset, 8);
    if (mode === 1) {
      entry.y = add16(entry.spawnY, deltaPx);
    } else {
      entry.x = add16(entry.spawnX, deltaPx);
    }
  }

  const frame = shiftRightLogical16(entry.subtype, 4) & 0x07;
  const halfW = frame < 4 ? add16(16, shiftLeft16(frame, 4)) : 16;
  const halfH = frame < 4 ? 16 : add16(16, shiftLeft16(sub16(frame, 4), 4));

  const prevYPos = coreState.playerYPos(slot);
  const prevYVel = coreState.playerYVel(slot);
  const px = positionToPixel(prevYPos === 0 ? coreState.playerXPos(slot) : coreState.playerXPos(slot));
  const py = positionToPixel(prevYPos);
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);
  const hitBottom =
    frame < 4 &&
    entry.vflip &&
    prevYVel < 0 &&
    abs16(sub16(px, entry.x)) <= add16(halfW, xRad) &&
    py > entry.y &&
    sub16(py, yRad) <= add16(entry.y, halfH);

  resolveSolidBox(entry, coreState, slot, halfW, halfH);

  const curPx = positionToPixel(coreState.playerXPos(slot));
  const curPy = positionToPixel(coreState.playerYPos(slot));
  const status = coreState.playerStatus(slot);
  const hitTop = frame < 4 && !entry.vflip && entry.standing;
  const hitSide =
    frame >= 4 &&
    (status & STATUS_PUSHING) !== 0 &&
    abs16(sub16(curPy, entry.y)) <= add16(halfH, yRad) &&
    abs16(sub16(curPx, entry.x)) <= add16(halfW, add16(xRad, 2));

  if (hitTop || hitBottom || hitSide) {
    const status2 = coreState.playerStatusSecondary(slot);
    if (
      !isSuperFormActive(coreState, slot) && (status2 & STATUS2_INVINCIBLE) === 0 &&
      coreState.playerInvulnerabilityTimer(slot) === 0 &&
      coreState.playerRoutine(slot) < 4
    ) {
      coreState.setPlayerYPos(slot, sub32(prevYPos, speedToPositionDelta(prevYVel)));
      entry.standing = false;
      hurtCharacter(coreState, slot, entry.x, ringManager, true);
    }
  }
}

function touchStageProjectile(
  state: StageObjectsState, index: number, x: number, y: number,
  core: CoreState, slot: number, ringManager?: RingManagerState,
): void {
  if (state.projectileHarmful[index] === 0 || core.playerRoutine(slot) >= 4 ||
      (core.playerObjectControl(slot) & 0xa0) !== 0) return;
  const dx = sub16(positionToPixel(core.playerXPos(slot)), x);
  const dy = sub16(positionToPixel(core.playerYPos(slot)), y);
  const canDeflect = (core.playerStatusSecondary(slot) & 0x71) !== 0 || isPlayerInstaShieldActive(core, slot);
  if (canDeflect && Math.abs(dx) <= 28 && Math.abs(dy) <= 28) {
    const angle = getArcTan(dx, dy);
    state.projectileXVel[index] = shiftRightArithmetic(mulSigned16(getCosine(angle), -0x0800), 8);
    state.projectileYVel[index] = shiftRightArithmetic(mulSigned16(getSine(angle), -0x0800), 8);
    state.projectileHarmful[index] = 0;
    return;
  }
  checkTouchHarmfulBox(x, y, 4, 4, core, slot, ringManager);
}

export function stepStageProjectiles(
  state: StageObjectsState,
  coreState: CoreState,
  camX: number,
  camY: number,
  slot: number,
  group: 'coconuts' | 'other',
  ringManager?: RingManagerState,
): void {
  if (state.projectileCount === 0) {
    return;
  }

  const coconuts = group === 'coconuts';
  const minX = sub16(camX, coconuts ? 7 : 128);
  const minY = sub16(camY, coconuts ? 7 : 128);
  const maxX = add16(camX, coconuts ? 327 : 448);
  const maxY = add16(camY, coconuts ? 231 : 352);

  for (let i = 0; i < MAX_STAGE_PROJECTILES; i = add16(i, 1)) {
    if ((state.projectileActive[i] ?? 0) === 0 || (state.projectileKind[i] === 2) !== coconuts) {
      continue;
    }

    let xPos = state.projectileXPos[i] ?? 0;
    let yPos = state.projectileYPos[i] ?? 0;
    const xVel = state.projectileXVel[i] ?? 0;
    let yVel = state.projectileYVel[i] ?? 0;
    const gravity = state.projectileGravity[i] ?? 0x0038;

    xPos = add32(xPos, speedToPositionDelta(xVel));
    yPos = add32(yPos, speedToPositionDelta(yVel));
    yVel = add16(yVel, gravity);

    const curX = positionToPixel(xPos);
    const curY = positionToPixel(yPos);

    if (curX < minX || curX > maxX || curY < minY || curY > maxY) {
      state.projectileActive[i] = 0;
      state.projectileCount = sub16(state.projectileCount, 1);
      continue;
    }

    state.projectileXPos[i] = xPos;
    state.projectileYPos[i] = yPos;
    state.projectileYVel[i] = yVel;
    touchStageProjectile(state, i, curX, curY, coreState, slot, ringManager);
    if (coconuts && coreState.playerRoutine(slot ^ 1) === 2) {
      touchStageProjectile(state, i, curX, curY, coreState, slot ^ 1, ringManager);
    }
  }
}
