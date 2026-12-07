// Eventos de Hydrocity Ato 1, conforme docs/specs/level/hcz1.md.
// O minichefe (objeto $99) fica fora desta fatia: aqui só existem os sinais da arena.
import {
  add32,
  pixelToPosition,
  positionToPixel,
  speedToPositionDelta,
  sub16,
  sub32,
} from '../fixed/index.ts';
import { resetAiz2BossState } from './aiz2-boss-state.ts';
import { HCZ1_STATE_VERSION, HCZ1_TUNNEL_AXIS_X } from './hcz1-state.ts';
import type { CoreState } from './core-state.ts';
import { CHARACTER_TAILS, CTRL_DOWN, CTRL_LEFT, CTRL_RIGHT, CTRL_UP, STATUS_IN_AIR } from './types.ts';

export const HCZ1_CAMERA_BOUNDS = Object.freeze({ minX: 0, maxX: 0x6000, minY: 0, maxY: 0x1000 });
export const HCZ1_SPAWN_X = 640;
export const HCZ1_SPAWN_Y = 32;
export const HCZ1_INITIAL_WATER = 1280;
export const HCZ2_ENTRY_WATER = 1696;
export const HCZ2_SHIFT_X = 0x3600;

export const HCZ1_PHASE_ARENA = 1;
export const HCZ1_PHASE_X_LOCKED = 2;
export const HCZ1_PHASE_Y_LOCKED = 4;

export const HCZ1_RESIZE_INITIAL = 0;
export const HCZ1_RESIZE_ALTERED = 1;
export const HCZ1_RESIZE_DONE = 2;

export const HCZ1_TRANSITION_IDLE = 0;
export const HCZ1_TRANSITION_QUEUED = 1;
export const HCZ1_TRANSITION_DONE = 2;

export const HCZ1_WATER_LINE_NORMAL = 255;
/** [dedução] Animação de caminhada; o valor bruto da saída do túnel depende da verificação na ROM. */
export const HCZ1_TUNNEL_EXIT_ANIM = 0;

// Faixas por X da câmera: limite direito inclusivo e altura da superfície em px.
const BAND_LIMIT_0 = 0x900;
const BAND_LIMIT_1 = 0x2a00;
const BAND_LIMIT_2 = 0x3500;
const BAND_HEIGHT_0 = 1280;
const BAND_HEIGHT_1 = 1664;
const BAND_HEIGHT_2 = 1664;
const BAND_HEIGHT_3 = 1696;
const WATER_PALETTE_FROM_X = 0x900;
const FAN_HALF_WIDTH = 24;

/** Altura da superfície para o X inteiro da câmera: primeira faixa cujo limite direito o inclui. */
export function hcz1WaterHeightAt(cameraX: number): number {
  if (cameraX <= BAND_LIMIT_0) return BAND_HEIGHT_0;
  if (cameraX <= BAND_LIMIT_1) return BAND_HEIGHT_1;
  if (cameraX <= BAND_LIMIT_2) return BAND_HEIGHT_2;
  return BAND_HEIGHT_3;
}

function resetHcz1Scalars(core: CoreState): void {
  const events = core.hcz1;
  events.resetScalars();
  events.version = HCZ1_STATE_VERSION;
  events.waterAverage = events.waterTarget = core.waterLevel;
  events.waterStep = 1;
  events.waterLineCounter = HCZ1_WATER_LINE_NORMAL;
  events.checkpointCameraMaxY = HCZ1_CAMERA_BOUNDS.maxY;
}

/** Entrada direta em Hydrocity 1. Os jogadores já estão na posição de entrada ou de checkpoint. */
export function activateHcz1(core: CoreState): void {
  if (core.hcz1.version !== 0) return;
  core.aiz2.waterTarget = 0;
  core.aiz2.waterStep = 0;
  core.currentZone = 1;
  core.apparentZone = 1;
  core.currentAct = 0;
  core.apparentAct = 0;
  core.miniboss.bossFlag = 0;
  resetAiz2BossState(core.aiz2Boss);
  core.waterLevel = HCZ1_INITIAL_WATER;
  resetHcz1Scalars(core);
  resetHcz1CameraBounds(core);
  core.cameraXPos = Math.max(0, Math.min(core.cameraMaxXPos, sub16(positionToPixel(core.playerXPos(0)), 160)));
  const distance = core.distanceFromTop || 0x60;
  core.cameraYPos = Math.max(0, Math.min(core.cameraMaxYPos, sub16(positionToPixel(core.playerYPos(0)), distance)));
}

/** Limites-base da fase e fases da arena rearmadas (objetos reiniciam junto com o checkpoint). */
export function resetHcz1CameraBounds(core: CoreState): void {
  core.hcz1.cameraPhase = 0;
  core.hcz1.bossMusicRequested = 0;
  core.cameraMinXPos = HCZ1_CAMERA_BOUNDS.minX;
  core.cameraMaxXPos = HCZ1_CAMERA_BOUNDS.maxX;
  core.cameraMinYPos = HCZ1_CAMERA_BOUNDS.minY;
  core.cameraMaxYPos = HCZ1_CAMERA_BOUNDS.maxY;
}

function updateScreenWater(core: CoreState): void {
  const events = core.hcz1;
  if (core.cameraXPos < WATER_PALETTE_FROM_X) {
    events.waterLineCounter = HCZ1_WATER_LINE_NORMAL;
    events.screenSubmerged = 0;
    return;
  }
  const diff = sub16(core.waterLevel, core.cameraYPos);
  events.screenSubmerged = diff <= 0 ? 1 : 0;
  events.waterLineCounter = diff <= 0 ? 0 : diff < 223 ? diff : HCZ1_WATER_LINE_NORMAL;
}

/** Um quadro ativo: altura da faixa na média, no alvo e no nível; depois a linha da troca de paleta. */
export function stepHcz1Water(core: CoreState): void {
  const events = core.hcz1;
  if (events.version === 0) return;
  if (!events.deformationLocked && core.playerRoutine(0) < 6) {
    const height = hcz1WaterHeightAt(core.cameraXPos);
    events.waterAverage = events.waterTarget = height;
    core.waterLevel = height;
  }
  updateScreenWater(core);
}

/** Passagem inicial: três cores da quarta linha da paleta normal. */
export function updateHcz1Resize(core: CoreState): void {
  const events = core.hcz1;
  if (events.version === 0) return;
  const x = core.cameraXPos;
  const y = core.cameraYPos;
  if (events.resizeState === HCZ1_RESIZE_INITIAL) {
    if (x < 0x360 && y >= 0x3e0) events.resizeState = HCZ1_RESIZE_ALTERED;
  } else if (events.resizeState === HCZ1_RESIZE_ALTERED) {
    if (x < 0x360 && y < 0x3e0) events.resizeState = HCZ1_RESIZE_INITIAL;
    else if (x >= 0x900 && y >= 0x500) events.resizeState = HCZ1_RESIZE_DONE;
  }
}

/** Arena do minichefe: só limites e sinais. A ativação ocupa um quadro e os limites começam no seguinte. */
export function updateHcz1CameraBounds(core: CoreState): void {
  const events = core.hcz1;
  if (events.version === 0) return;
  const x = core.cameraXPos;
  const y = core.cameraYPos;
  if ((events.cameraPhase & HCZ1_PHASE_ARENA) === 0) {
    if (x >= 0x3500 && x <= 0x3700 && y >= 0x300 && y <= 0x400) {
      events.cameraPhase |= HCZ1_PHASE_ARENA;
      core.cameraMinYPos = 0x300;
    }
    return;
  }
  if ((events.cameraPhase & HCZ1_PHASE_X_LOCKED) === 0) {
    if (x >= 0x3680) {
      core.cameraMinXPos = core.cameraMaxXPos = 0x3680;
      events.cameraPhase |= HCZ1_PHASE_X_LOCKED;
    } else {
      core.cameraMinXPos = x;
    }
  }
  if ((events.cameraPhase & HCZ1_PHASE_Y_LOCKED) === 0 && y >= 0x638) {
    core.cameraMinYPos = core.cameraMaxYPos = 0x638;
    events.cameraPhase |= HCZ1_PHASE_Y_LOCKED;
  }
  const locked = HCZ1_PHASE_X_LOCKED | HCZ1_PHASE_Y_LOCKED;
  if ((events.cameraPhase & locked) === locked) events.bossMusicRequested = 1;
}

export function saveHcz1Checkpoint(core: CoreState): void {
  const events = core.hcz1;
  if (events.version === 0) return;
  events.checkpointResizeState = events.resizeState;
  events.checkpointCameraMaxY = core.cameraMaxYPos;
  events.checkpointWaterAverage = events.waterAverage;
  events.checkpointScreenSubmerged = events.screenSubmerged;
  events.checkpointValid = 1;
}

export function restoreHcz1Checkpoint(core: CoreState): void {
  const events = core.hcz1;
  if (events.version === 0 || events.checkpointValid === 0) return;
  resetHcz1CameraBounds(core);
  events.resizeState = events.checkpointResizeState;
  core.cameraMaxYPos = events.checkpointCameraMaxY;
  events.waterAverage = events.checkpointWaterAverage;
  events.screenSubmerged = events.checkpointScreenSubmerged;
  events.deformationLocked = false;
}

function tunnelIndex(core: CoreState, slot: number): number {
  return slot === 0 && core.playerCharacterId(0) === CHARACTER_TAILS ? 1 : slot;
}

/** Transporte pelas correntezas. Só o jogador principal usa os direcionais do primeiro controle. */
export function stepHcz1Tunnels(core: CoreState): void {
  const events = core.hcz1;
  if (events.version === 0 || events.deformationLocked || core.playerRoutine(0) >= 6) return;
  const tailsSolo = core.playerCharacterId(0) === CHARACTER_TAILS;
  for (let slot = 0; slot < 2; slot++) {
    // Tails solo ocupa o segundo indicador, então não há parceiro disputando o mesmo índice.
    if (slot === 1 && tailsSolo) continue;
    const index = tunnelIndex(core, slot);
    if (core.playerRoutine(slot) >= 4) {
      events.setTunnelFlag(index, 0);
      continue;
    }
    const region = events.findTunnelRegion(positionToPixel(core.playerXPos(slot)),
      positionToPixel(core.playerYPos(slot)));
    if (region < 0) {
      if (events.tunnelFlag(index) !== 0) {
        events.setTunnelFlag(index, 0);
        core.setPlayerAnim(slot, HCZ1_TUNNEL_EXIT_ANIM);
      }
      continue;
    }
    if ((events.tunnelBlockMask & (1 << index)) !== 0) continue;
    if (core.playerObjectControl(slot) !== 0) {
      events.setTunnelFlag(index, 0);
      continue;
    }
    events.setTunnelFlag(index, 1);
    const xVel = events.tunnelRegionXVel(region);
    const yVel = events.tunnelRegionYVel(region);
    core.setPlayerXVel(slot, xVel);
    core.setPlayerYVel(slot, yVel);
    core.setPlayerXPos(slot, add32(core.playerXPos(slot), speedToPositionDelta(xVel)));
    core.setPlayerYPos(slot, add32(core.playerYPos(slot), speedToPositionDelta(yVel)));
    core.setPlayerStatus(slot, core.playerStatus(slot) | STATUS_IN_AIR);
    core.setPlayerDoubleJumpFlag(slot, 0);
    if (slot !== 0) continue;
    const held = core.ctrl1Held;
    const step = pixelToPosition(1);
    if (events.tunnelRegionAxis(region) === HCZ1_TUNNEL_AXIS_X) {
      if ((held & CTRL_LEFT) !== 0) core.setPlayerXPos(slot, sub32(core.playerXPos(slot), step));
      else if ((held & CTRL_RIGHT) !== 0) core.setPlayerXPos(slot, add32(core.playerXPos(slot), step));
    } else if ((held & CTRL_UP) !== 0) {
      core.setPlayerYPos(slot, sub32(core.playerYPos(slot), step));
    } else if ((held & CTRL_DOWN) !== 0) {
      core.setPlayerYPos(slot, add32(core.playerYPos(slot), step));
    }
  }
}

/**
 * Sopro de um ventilador ativo. Faixa lateral: 24 px à esquerda inclusive, 24 px à direita exclusive.
 * O alcance vertical [topY, bottomY) e o deslocamento vêm do subtipo do objeto.
 */
export function blowHcz1Fan(core: CoreState, slot: number, fanX: number, topY: number, bottomY: number,
  shiftY: number): boolean {
  if (core.playerObjectControl(slot) !== 0) return false;
  const relX = sub16(positionToPixel(core.playerXPos(slot)), fanX);
  const y = positionToPixel(core.playerYPos(slot));
  if (relX < -FAN_HALF_WIDTH || relX >= FAN_HALF_WIDTH || y < topY || y >= bottomY) return false;
  core.setPlayerYPos(slot, add32(core.playerYPos(slot), pixelToPosition(shiftY)));
  core.setPlayerYVel(slot, 0);
  core.setPlayerStatus(slot, core.playerStatus(slot) | STATUS_IN_AIR);
  return true;
}

/** Troca de terreno para o Ato 2: desloca jogadores, câmera e limites X, e fixa a água em 1.696 px. */
export function activateHcz2Transition(core: CoreState): boolean {
  const events = core.hcz1;
  if (events.version === 0 || core.currentZone !== 1 || core.currentAct !== 0) return false;
  core.currentAct = 1;
  for (let slot = 0; slot < 2; slot++) {
    core.setPlayerXPos(slot, sub32(core.playerXPos(slot), pixelToPosition(HCZ2_SHIFT_X)));
  }
  core.cameraXPos = sub16(core.cameraXPos, HCZ2_SHIFT_X);
  // Saturar em zero evita que um limite já em 0 vire 0xCA00 ao recuar.
  core.cameraMinXPos = Math.max(0, sub16(core.cameraMinXPos, HCZ2_SHIFT_X));
  core.cameraMaxXPos = Math.max(0, sub16(core.cameraMaxXPos, HCZ2_SHIFT_X));
  core.miniboss.bossFlag = 0;
  events.cameraPhase = 0;
  events.bossMusicRequested = 0;
  events.resizeState = HCZ1_RESIZE_INITIAL;
  events.eventsFg5 = 0;
  events.transitionState = HCZ1_TRANSITION_DONE;
  core.waterLevel = events.waterAverage = events.waterTarget = HCZ2_ENTRY_WATER;
  return true;
}

/**
 * Um quadro dos resultados. O sinal eventsFg5 é consumido uma vez e pede a arte do Ato 2.
 * Com a fila livre no quadro seguinte, o terreno troca. Devolve true no quadro da troca.
 */
export function stepHcz1Transition(core: CoreState, pendingModules: number): boolean {
  const events = core.hcz1;
  if (events.version === 0) return false;
  if (events.eventsFg5 !== 0) {
    events.eventsFg5 = 0;
    events.transitionState = HCZ1_TRANSITION_QUEUED;
    events.artRequests = events.artRequests + 1;
    return false;
  }
  if (events.transitionState !== HCZ1_TRANSITION_QUEUED || pendingModules > 0) return false;
  return activateHcz2Transition(core);
}

/** Fim dos resultados do Ato 1: o ato aparente passa a 2 e o checkpoint da HCZ1 é limpo. */
export function finishHcz1Results(core: CoreState): void {
  const events = core.hcz1;
  if (events.version === 0 || core.currentAct !== 1 || core.apparentAct !== 0) return;
  core.apparentAct = 1;
  events.checkpointValid = 0;
  events.checkpointResizeState = 0;
  events.checkpointCameraMaxY = HCZ1_CAMERA_BOUNDS.maxY;
  events.checkpointWaterAverage = 0;
  events.checkpointScreenSubmerged = 0;
}
