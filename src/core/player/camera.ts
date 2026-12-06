// Camera scrolling, position history delay table, AIZ1 dynamic bounds, and Sonic slope sprite rotation.
// Matches docs/specs/level/camera.md and docs/specs/player/sprites.md.
import {
  add16,
  positionToPixel,
  shiftLeft16,
  shiftRightArithmetic,
  sub16,
  wrap8,
} from '../fixed/index.ts';
import { updateAiz2CameraBounds } from '../state/aiz2-events.ts';
import { updateHcz1CameraBounds, updateHcz1Resize } from '../state/hcz1-events.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_ROLLING,
} from '../state/types.ts';

export const DEFAULT_DISTANCE_FROM_TOP = 0x0060;

export interface CameraBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export interface CameraHistoryState {
  hScrollFrameOffset: number;
  posTableIndex: number;
  posTable: Uint16Array;
}

export function createCameraHistoryState(
  initialX = 0,
  initialY = 0,
): CameraHistoryState {
  const posTable = new Uint16Array(256);
  const clampedX = initialX & 0x7fff;
  const clampedY = initialY & 0xffff;
  for (let i = 0; i < 256; i = add16(i, 4)) {
    posTable[i] = clampedX;
    posTable[add16(i, 1)] = clampedY;
    posTable[add16(i, 2)] = clampedY;
    posTable[add16(i, 3)] = clampedY;
  }
  return {
    hScrollFrameOffset: 0,
    posTableIndex: 0,
    posTable,
  };
}

export function recordCameraPosition(
  history: CameraHistoryState,
  x: number,
  y: number,
): void {
  const idx = history.posTableIndex & 0xfc;
  history.posTable[idx] = x & 0x7fff;
  history.posTable[add16(idx, 1)] = y & 0xffff;
  history.posTable[add16(idx, 2)] = y & 0xffff;
  history.posTableIndex = add16(idx, 4) & 0xff;
}

// Horizontal camera motion with 16px deadzone (144 <= player_screen_x < 160)
// and max 24 px/frame step (MoveCameraX, docs/specs/level/camera.md:53-114).
export function moveCameraX(
  state: CoreState,
  slot = 0,
  history?: CameraHistoryState,
): number {
  let playerX = positionToPixel(state.playerXPos(slot));

  if (history !== undefined) {
    let rawOffset = 0;
    if (history.hScrollFrameOffset !== 0) {
      rawOffset = history.hScrollFrameOffset;
      history.hScrollFrameOffset = sub16(rawOffset, 0x0100);
    } else if (state.hScrollFrameOffset !== 0) {
      rawOffset = state.hScrollFrameOffset;
      state.hScrollFrameOffset = sub16(rawOffset, 0x0100);
    }
    if (rawOffset !== 0) {
      const offsetFrames = (rawOffset >> 8) & 0xff;
      const bytesBack = add16(shiftLeft16(offsetFrames, 2), 4);
      const histIndex = (history.posTableIndex - bytesBack) & 0xff;
      playerX = (history.posTable[histIndex] ?? playerX) & 0x7fff;
    }
  } else if (state.hScrollFrameOffset !== 0) {
    state.hScrollFrameOffset = sub16(state.hScrollFrameOffset, 0x0100);
    return 0;
  }

  const playerScreenX = sub16(playerX, state.cameraXPos);
  let stepX = 0;

  if (playerScreenX < 144) {
    stepX = Math.max(-24, sub16(playerScreenX, 144));
  } else if (playerScreenX >= 160) {
    stepX = Math.min(24, sub16(playerScreenX, 160));
  }

  let newCamX = add16(state.cameraXPos, stepX);

  const minX = state.effectiveCameraMinXPos;
  const maxX = state.effectiveCameraMaxXPos;
  if (maxX > 0 || minX > 0) {
    if (newCamX < minX) newCamX = minX;
    if (newCamX > maxX) newCamX = maxX;
  }

  state.cameraXPos = newCamX;
  return stepX;
}

// Vertical camera motion with 64px air deadzone, 6 px/frame smooth ground damping,
// and 24 px/frame high-speed damping (MoveCameraY, docs/specs/level/camera.md:118-189).
export function moveCameraY(state: CoreState, slot = 0): number {
  const playerY = positionToPixel(state.playerYPos(slot));
  const distTop = state.distanceFromTop > 0 ? state.distanceFromTop : DEFAULT_DISTANCE_FROM_TOP;

  const isRolling = (state.playerStatus(slot) & STATUS_ROLLING) !== 0;
  const effectivePlayerY = isRolling ? sub16(playerY, 5) : playerY;
  const targetCamY = sub16(effectivePlayerY, distTop);
  const diffY = sub16(targetCamY, state.cameraYPos);

  let stepY: number;
  const inAir = (state.playerStatus(slot) & STATUS_IN_AIR) !== 0;

  if (inAir) {
    const diffAir = add16(diffY, 32);
    if (diffAir >= 0 && diffAir < 64) {
      stepY = 0;
    } else if (diffAir < 0) {
      stepY = Math.max(-24, diffAir);
    } else {
      stepY = Math.min(24, sub16(diffAir, 64));
    }
  } else {
    let maxStep = 6;
    if (Math.abs(state.playerGroundVel(slot)) >= 0x0800) {
      maxStep = 24;
    } else if (distTop !== DEFAULT_DISTANCE_FROM_TOP) {
      maxStep = 2;
    }
    stepY = Math.max(-maxStep, Math.min(maxStep, diffY));
  }

  let newCamY = add16(state.cameraYPos, stepY);

  if (state.cameraMaxYPos > 0 || state.cameraMinYPos > 0) {
    if (newCamY < state.cameraMinYPos) newCamY = state.cameraMinYPos;
    if (newCamY > state.cameraMaxYPos) newCamY = state.cameraMaxYPos;
  }

  state.cameraYPos = newCamY;
  return stepY;
}

// Angel Island Act 1 dynamic vertical boundary table (AIZ1_Resize / Resize_MaxYFromX,
// docs/specs/level/camera.md:192-221, sonic3k.asm:39043-39050@73de97c).
export function updateAIZ1CameraBounds(state: CoreState): void {
  const camX = state.cameraXPos;
  let targetMaxY: number;
  if (camX <= 5712) {
    targetMaxY = 912;
  } else if (camX <= 6912) {
    targetMaxY = 944;
  } else if (camX <= 8192) {
    targetMaxY = 1072;
  } else if (camX <= 11008) {
    targetMaxY = 1216;
  } else if (camX <= 11648) {
    targetMaxY = 944;
  } else {
    targetMaxY = 736;
  }
  state.cameraMaxYPos = targetMaxY;
  state.cameraMinYPos = camX >= 11264 ? 736 : 0;
}

export function updateCamera(
  state: CoreState,
  slot = 0,
  history?: CameraHistoryState,
): void {
  moveCameraX(state, slot, history);
  if (state.currentZone === 0 && state.currentAct === 1) {
    updateAiz2CameraBounds(state);
  } else if (state.currentZone === 1 && state.currentAct === 0 && state.hcz1.version !== 0) {
    updateHcz1Resize(state);
    updateHcz1CameraBounds(state);
  } else if (state.cameraMaxXPos > 0) {
    updateAIZ1CameraBounds(state);
  }
  moveCameraY(state, slot);
}

export interface SonicSlopeAnimationResult {
  slopeBank: number;
  objHFlip: boolean;
  objVFlip: boolean;
}

const _slopeAnimScratch: SonicSlopeAnimationResult = {
  slopeBank: 0,
  objHFlip: false,
  objVFlip: false,
};

// Pure slope animation bank (0..3 for 0°, 45°, 90°, 135°) and sprite flip calculation
// (Sonic_Ani_Slope, docs/specs/player/sprites.md:219-232, sonic3k.asm:24943-24982@73de97c).
export function computeSonicSlopeAnimation(
  playerAngle: number,
  playerStatus: number,
  out: SonicSlopeAnimationResult = _slopeAnimScratch,
): SonicSlopeAnimationResult {
  let angle = playerAngle & 0xff;
  if (wrap8(angle) <= 0) {
    angle = sub16(angle, 1) & 0xff;
  }

  const facingLeft = (playerStatus & STATUS_FACING_LEFT) !== 0;
  if (!facingLeft) {
    angle = ~angle & 0xff;
  }

  angle = add16(angle, 0x10) & 0xff;

  let renderFlags = facingLeft ? 1 : 0;
  if ((angle & 0x80) !== 0) {
    renderFlags = renderFlags ^ 0x03;
  }

  out.slopeBank = shiftRightArithmetic(angle, 5) & 0x03;
  out.objHFlip = (renderFlags & 0x01) !== 0;
  out.objVFlip = (renderFlags & 0x02) !== 0;
  return out;
}
