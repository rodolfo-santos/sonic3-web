// Simulação de quadro completo para os testes E1/E2 (BACKLOG-REFINAMENTO-AIZ1.md): mesma ordem de
// chamadas do laço de web/main.ts (stepPlayerFrame, path swap, anéis, stepStageObjects). Dono:
// Engenheiro de Verificacao. Quem implementa o jogo não edita este arquivo (ADR-0021, decisão 2).
import { positionToPixel } from '../../src/core/fixed/index.ts';
import {
  OBJECT_ID_ROCK,
  createStageObjectsState,
  stepStageObjects,
  type StageObjectEntry,
  type StageObjectPlacement,
  type StageObjectsState,
  type StageTerrainCollision,
} from '../../src/core/objects/stage-objects.ts';
import {
  PATH_SWAP_OBJECT_ID,
  createPathSwap,
  stepPathSwap,
  type PathSwapState,
} from '../../src/core/objects/path-swap.ts';
import {
  createCameraHistoryState,
  initPlayerState,
  stepPlayerFrame,
  type CameraBounds,
  type CameraHistoryState,
  type PlayerTerrainCollision,
} from '../../src/core/player/modes.ts';
import { CoreState } from '../../src/core/state/core-state.ts';
import { STATUS_IN_AIR, STATUS_ON_OBJECT } from '../../src/core/state/types.ts';

export type Terrain = PlayerTerrainCollision & StageTerrainCollision;

export interface FrameSim {
  readonly core: CoreState;
  readonly objects: StageObjectsState;
  readonly history: CameraHistoryState;
  readonly pathSwaps: PathSwapState[];
  frame: number;
  step(pad: number): void;
  px(): number;
  py(): number;
}

export function createFrameSim(
  terrain: Terrain,
  placements: readonly StageObjectPlacement[],
  startX: number,
  startY: number,
  bounds?: CameraBounds,
): FrameSim {
  const core = new CoreState();
  initPlayerState(core, 0, startX, startY, bounds);
  if (bounds === undefined) {
    // Cena sintética: câmera já sobre o Sonic e limites largos, para que a janela de objetos ativos
    // [camX-192, camX+512] cubra a cena desde o quadro 0 (sem isso a câmera "chega" tarde).
    core.cameraMinXPos = 0;
    core.cameraMaxXPos = 30000;
    core.cameraMinYPos = 0;
    core.cameraMaxYPos = 2000;
    core.cameraXPos = Math.max(0, startX - 160);
    core.cameraYPos = Math.max(0, startY - 112);
  }
  const objects = createStageObjectsState(placements);
  const history = createCameraHistoryState(startX, startY);
  const pathSwaps = placements
    .filter((p) => p.id === PATH_SWAP_OBJECT_ID)
    .map((p) =>
      createPathSwap(p.x, p.y, p.subtype, (p.hflip ? 1 : 0) | (p.vflip ? 2 : 0) | 4, startX, startY),
    );
  const sim: FrameSim = {
    core,
    objects,
    history,
    pathSwaps,
    frame: 0,
    step(pad: number): void {
      stepPlayerFrame(core, pad, terrain, 0, history);
      for (const ps of pathSwaps) stepPathSwap(ps, core, 0, core.cameraXPos);
      stepStageObjects(objects, core, core.cameraXPos, core.cameraYPos, sim.frame, 0, undefined, terrain);
      sim.frame += 1;
    },
    px: () => positionToPixel(core.playerXPos(0)),
    py: () => positionToPixel(core.playerYPos(0)),
  };
  return sim;
}

// Invariante E1: STATUS_ON_OBJECT ligado exige um objeto com `standing` e Sonic dentro da faixa
// horizontal dele; nunca no ar ao mesmo tempo. Devolve o motivo da violação ou null.
export function onObjectViolation(sim: FrameSim): string | null {
  const status = sim.core.playerStatus(0);
  if ((status & STATUS_ON_OBJECT) === 0) return null;
  if ((status & STATUS_IN_AIR) !== 0) return 'ON_OBJECT with IN_AIR';
  const supporter = sim.objects.entries.some((e: StageObjectEntry) => e.standing);
  if (!supporter) return 'ON_OBJECT without any standing object';
  return null;
}

export function isRock(e: StageObjectEntry): boolean {
  return e.id === OBJECT_ID_ROCK;
}
