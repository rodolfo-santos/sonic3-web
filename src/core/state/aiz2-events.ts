// Eventos de Angel Island Ato 2, conforme docs/specs/level/aiz2.md.
import { add16, pixelToPosition, positionToPixel, sub16, sub32 } from '../fixed/index.ts';
import { getCharacterProfile } from '../player/character-profile.ts';
import { resetAiz1MinibossState } from './aiz1-miniboss-state.ts';
import { resetAiz2BossState } from './aiz2-boss-state.ts';
import type { CoreState } from './core-state.ts';
import { CHARACTER_KNUCKLES } from './types.ts';

const INITIAL_WATER = 1320;
const DRAINED_WATER = 1560;
export const AIZ2_CAMERA_BOUNDS = Object.freeze({ minX: 0, maxX: 17984, minY: 0, maxY: 1424 });

function saveActEntry(core: CoreState): void {
  const profile = getCharacterProfile(core.playerCharacterId(0));
  core.savedXPos = positionToPixel(core.playerXPos(0));
  core.savedYPos = sub16(positionToPixel(core.playerYPos(0)), profile.soloSpawnYOffset);
  core.aiz2.checkpointWaterLevel = core.waterLevel;
}

/** A casca confirma a troca depois do redesenho e da carga gráfica, ou entra diretamente. */
export function activateAiz2(core: CoreState, entry: 'direct' | 'fire'): void {
  if (core.aiz2.waterTarget !== 0) return;
  core.currentZone = 0;
  core.currentAct = 1;
  core.apparentAct = entry === 'fire' ? 0 : 1;
  resetAiz1MinibossState(core.miniboss);
  resetAiz2BossState(core.aiz2Boss);
  core.cameraMinXPos = AIZ2_CAMERA_BOUNDS.minX;
  core.cameraMaxXPos = AIZ2_CAMERA_BOUNDS.maxX;
  core.cameraMinYPos = AIZ2_CAMERA_BOUNDS.minY;
  core.cameraMaxYPos = AIZ2_CAMERA_BOUNDS.maxY;

  const dry = entry === 'direct' && core.playerCharacterId(0) === CHARACTER_KNUCKLES;
  core.waterLevel = dry ? 0x1000 : INITIAL_WATER;
  core.aiz2.waterTarget = core.waterLevel;
  core.aiz2.waterStep = dry ? 0 : 1;
  core.aiz2.checkpointWaterLevel = core.waterLevel;

  if (entry === 'fire') {
    for (let slot = 0; slot < 2; slot++) {
      core.setPlayerXPos(slot, sub32(core.playerXPos(slot), pixelToPosition(12032)));
      core.setPlayerYPos(slot, sub32(core.playerYPos(slot), pixelToPosition(128)));
    }
    core.cameraXPos = sub16(core.cameraXPos, 12032);
    core.cameraYPos = sub16(core.cameraYPos, 128);
    core.cameraMaxYPos = 0x260;
    saveActEntry(core);
  } else {
    core.cameraXPos = Math.max(0, Math.min(core.cameraMaxXPos, sub16(positionToPixel(core.playerXPos(0)), 160)));
    const distance = core.distanceFromTop || 0x60;
    core.cameraYPos = Math.max(0, Math.min(core.cameraMaxYPos, sub16(positionToPixel(core.playerYPos(0)), distance)));
  }
}

/** Chamada ao fechar o placar solicitado por miniboss.resultsRequested. */
export function finishAiz2Results(core: CoreState): void {
  if (core.aiz2.waterTarget === 0 || core.apparentAct !== 0) return;
  core.apparentAct = 1;
  resetAiz1MinibossState(core.miniboss);
  core.timerMinute = core.timerSecond = core.timerFrame = 0;
  core.ctrl1Locked = 0;
  resetAiz2CameraBounds(core);
  saveActEntry(core);
}

/** Reavalia os marcos da rota a partir da nova câmera ao restaurar um checkpoint. */
export function resetAiz2CameraBounds(core: CoreState): void {
  core.aiz2.cameraPhase = 0;
  core.cameraMinXPos = 0;
  core.cameraMaxXPos = AIZ2_CAMERA_BOUNDS.maxX;
  core.cameraMinYPos = 0;
  core.cameraMaxYPos = core.apparentAct === 0 && core.cameraXPos < 0x2e0 ? 0x260 : AIZ2_CAMERA_BOUNDS.maxY;
  updateAiz2CameraBounds(core);
}

export function updateAiz2CameraBounds(core: CoreState): void {
  const events = core.aiz2;
  if (events.waterTarget === 0) return;
  const x = core.cameraXPos;
  const knuckles = core.playerCharacterId(0) === CHARACTER_KNUCKLES;
  if (events.cameraPhase < 1 && x >= 0x2e0) {
    core.cameraMaxYPos = AIZ2_CAMERA_BOUNDS.maxY;
    events.cameraPhase = 1;
  }
  if (events.cameraPhase < 2 && x >= (knuckles ? 0xe80 : 0xed0)) {
    if (core.apparentAct === 0) core.cameraMaxYPos = knuckles ? 0x450 : 0x2b8;
    events.cameraPhase = 2;
  }
  const arenaX = knuckles ? 0x1040 : 0xf50;
  if (events.cameraPhase < 3 && x >= arenaX) {
    core.cameraMinXPos = arenaX;
    if (knuckles && core.apparentAct === 0) events.waterTarget = 0xf80;
    events.cameraPhase = 3;
  }
  if (events.cameraPhase < 4 && x >= (knuckles ? 0x11a0 : 0x1500)) {
    core.cameraMaxYPos = knuckles ? 0x820 : 0x630;
    events.cameraPhase = 4;
  }
  if (knuckles) {
    if (events.cameraPhase < 5 && x >= 0x3b80) {
      core.cameraMinXPos = 0x3b80;
      core.cameraMaxYPos = 0x5da;
      events.cameraPhase = 5;
    }
    if (events.cameraPhase < 6 && x >= 0x3f80) {
      core.cameraMinXPos = 0x3f80;
      events.cameraPhase = 6;
    }
  } else {
    if (events.cameraPhase < 5 && x >= 0x3f00) {
      core.cameraMinYPos = 0x15a;
      events.cameraPhase = 5;
    }
    if (events.cameraPhase < 6 && x >= 0x4000) {
      core.cameraMaxYPos = 0x15a;
      events.cameraPhase = 6;
    }
    if (events.cameraPhase < 7 && x >= 0x4160) {
      events.waterStep = 0;
      events.cameraPhase = 7;
    }
  }
}

export function restoreAiz2CheckpointWater(core: CoreState): void {
  const events = core.aiz2;
  const dry = core.playerCharacterId(0) === CHARACTER_KNUCKLES && core.apparentAct === 1;
  core.waterLevel = dry ? 0x1000 : events.checkpointWaterLevel;
  events.waterTarget = dry ? 0x1000 : INITIAL_WATER;
  events.waterStep = dry ? 0 : 1;
  events.drainSwitch = false;
  events.deformationLocked = false;
}

export function stepAiz2Water(core: CoreState): void {
  const events = core.aiz2;
  if (events.waterStep === 0 || events.deformationLocked || core.playerRoutine(0) >= 6) return;
  const x = core.cameraXPos;
  const lowerRoute = core.playerCharacterId(0) === CHARACTER_KNUCKLES &&
    (core.cameraMaxYPos === 0x820 || x >= 0x3b60);
  if (!lowerRoute) {
    if (x >= 0x2850) events.drainSwitch = true;
    if (x >= 0x2440 && events.drainSwitch) events.waterTarget = DRAINED_WATER;
    if (x < 0x2440 && events.waterTarget === DRAINED_WATER) {
      events.waterTarget = INITIAL_WATER;
      events.waterStep = 2;
    }
  }
  // O passo inteiro atravessa um alvo par quando a média é ímpar.
  if (core.waterLevel < events.waterTarget) core.waterLevel = add16(core.waterLevel, events.waterStep);
  else if (core.waterLevel > events.waterTarget) core.waterLevel = sub16(core.waterLevel, events.waterStep);
}
