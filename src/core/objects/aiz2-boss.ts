// Fachada do trecho final de Angel Island Ato 2 (docs/specs/objects/aiz2-boss.md): nave
// bombardeira, árvores de fundo, Flame Boss e queda para Hydrocity, numa só chamada por quadro.
// Ponto fixo estrito de 32 bits (ADR-0019) e nenhuma alocação por quadro (ADR-0016).

import type { CoreState } from '../state/core-state.ts';
import { CHARACTER_KNUCKLES } from '../state/types.ts';
import { startAiz2BomberShip, stepAiz2BomberShip, SHIP_IDLE } from './aiz2-bomber-ship.ts';
import { armAiz2FlameBoss, stepAiz2FlameBoss } from './aiz2-end-boss.ts';
import type { RingManagerState } from './rings.ts';
import type { StageTerrainCollision } from './stage-types.ts';

/**
 * [dedução] Marco de câmera em que a nave nasce na rota de Sonic e Tails: o mesmo evento que
 * desliga a água no corredor do navio (docs/specs/level/aiz2.md, linha "Bombardeio";
 * `aiz2-events.ts`, fase 7 em X ≥ $4160). O redesenho do fundo que antecede a nave no original
 * não é modelado.
 */
export const AIZ2_SHIP_CAMERA_PHASE = 7;

function inAiz2(core: CoreState): boolean {
  return core.currentZone === 0 && core.currentAct === 1;
}

/** Instância do objeto $92 vinda da lista de objetos da fase. */
export function armAiz2EndBossEntry(core: CoreState, spawnX: number, spawnY: number): boolean {
  if (!inAiz2(core)) return false;
  return armAiz2FlameBoss(core.aiz2Boss, core, spawnX, spawnY);
}

/**
 * Uma atualização do trecho final. `repeatShiftX` é o recuo da rolagem de repetição neste
 * quadro (0 enquanto a rolagem automática do bombardeio não existir no núcleo).
 */
export function stepAiz2Boss(
  core: CoreState,
  ringManager?: RingManagerState,
  terrain?: StageTerrainCollision,
  repeatShiftX = 0,
): void {
  if (!inAiz2(core)) return;
  const state = core.aiz2Boss;
  if (
    state.shipPhase === SHIP_IDLE &&
    core.aiz2.cameraPhase >= AIZ2_SHIP_CAMERA_PHASE &&
    core.playerCharacterId(0) !== CHARACTER_KNUCKLES
  ) {
    startAiz2BomberShip(state, core);
  }
  const tables = core.aiz2BossTables;
  stepAiz2BomberShip(state, core, tables, ringManager, terrain, repeatShiftX);
  stepAiz2FlameBoss(state, core, tables, ringManager, terrain);
}
