import type { CoreState } from '../../src/core/state/core-state.ts';
import { STATUS_IN_AIR, STATUS_PUSHING, STATUS_ROLLING, STATUS_ROLL_JUMP, STATUS_UNDERWATER } from '../../src/core/state/types.ts';
import type { GhostAction } from './ghost.ts';
import { sonicVinePose } from './object-visuals.ts';

export function ghostAction(core: CoreState, vineFrame: number, idleTicks: number): GhostAction {
  const routine = core.playerRoutine(0);
  const anim = core.playerAnim(0);
  const status = core.playerStatus(0);
  if (routine >= 6 || anim === 0x17) return 'death';
  if (routine === 4) {
    return (status & STATUS_IN_AIR) !== 0 && core.playerYVel(0) > 0 ? 'fall' : 'hurt';
  }
  const vine = sonicVinePose(vineFrame);
  if (vine) return vine.set === 'hang' ? 'hang' : 'rope';
  if (core.playerSpinDashFlag(0)) return 'dash';
  if ((status & (STATUS_ROLLING | STATUS_ROLL_JUMP)) !== 0) return 'spin';
  if (status & STATUS_IN_AIR) return status & STATUS_UNDERWATER ? 'swim' : 'leap';
  if (status & STATUS_PUSHING) return 'push';
  if (anim === 4) return 'skid';
  if (anim === 8) return 'dash';
  if (anim === 6) return 'balance';
  const speed = Math.abs(core.playerGroundVel(0));
  if (speed >= 0x600) return 'run';
  if (speed > 0) return 'walk';
  if (core.superSonicKnuxFlag(0)) return 'super';
  return idleTicks >= 300 ? 'wait' : 'idle';
}
