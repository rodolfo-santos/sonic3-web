// Estado do Fire Breath compartilhado pela simulação e pelos replays.
import { add16 } from '../fixed/index.ts';
import { AIZ1_MINIBOSS_MODE_IDLE } from './types.ts';

export const MINIBOSS_ROUTE_SONIC_TAILS = 0;
export const FLAME_SEGMENTS = 4;
const FLAME_SEGMENT_OFFSET_DEFAULT = [32, 48, 64, 80] as const; // [dedução]
export const LAUNCHER_COUNT = 3;
export const MAX_IMPACT_EXPLOSIONS = 24;
const MISSILE_COLUMN_COUNT = 12; // groups x launchers
const MISSILE_COLUMN_DEFAULT = [48, 128, 208, 80, 160, 240, 32, 112, 192, 64, 144, 224] as const;
export const DEFEAT_EXPLOSION_COUNT = 31;
export const DEFEAT_DEBRIS = 4;
export const CUE_RING_SIZE = 64;

export interface Aiz1MinibossState {
  mode: number;
  routine: number;
  route: number;
  /** 1 once the combat object was created; the arena event never creates a second one. */
  combatSpawned: number;
  /** 1 once the cutscene object finished its exit. */
  cutsceneDone: number;
  /** Position longwords (16.16) and signed 8.8 velocities. */
  xPos: number;
  yPos: number;
  xVel: number;
  yVel: number;
  wait: number;
  facingLeft: number;
  /** 0: acceleration pulls up (negative Y), 1: pulls down. */
  swingDir: number;
  swingCount: number;
  swingInverted: number;
  crossingSign: number;
  hp: number;
  hitTimer: number;
  bodyActive: number;
  defeated: number;
  escapeActive: number;
  accessoriesActive: number;
  dorsalEnabled: number;
  /** Limites temporários do encontro. O valor -1 delega o eixo à fase. */
  cameraMinXPos: number;
  cameraMaxXPos: number;
  lockCameraX: number;
  savedCameraMaxX: number;
  // Shared engine-facing signals
  bossFlag: number;
  eventsFg5: number;
  currentMusic: number;
  hudTimerStopped: number;
  musicRestoreRequests: number;
  artRequests: number;
  paletteRestoreRequests: number;
  formationShips: number;
  forestResourcesRestored: number;
  signpostCreated: number;
  signpostTimer: number;
  resultsRequested: number;
  // Defeat sequence
  defeatEmitted: number;
  defeatEmitTimer: number;
  defeatControllerActive: number;
  explosionCenterX: number;
  explosionCenterY: number;
  // Audio request ring (drained by the shell)
  cueWrite: number;
  cueRead: number;
  readonly cueBuffer: Uint8Array;
  // Flame breath: segment j=0 is the one nearest the mouth.
  readonly flameTimer: Uint8Array;
  readonly flameOffsetX: Int16Array;
  flameDir: number;
  flameTipActive: number;
  flameTipTimer: number;
  flameTipX: number;
  flameTipY: number;
  // Dorsal launchers
  readonly launcherState: Uint8Array;
  readonly launcherTimer: Uint8Array;
  readonly launcherSequence: Uint8Array;
  // One missile per launcher
  readonly missileState: Uint8Array;
  readonly missileHarmful: Uint8Array;
  readonly missileTimer: Uint16Array;
  readonly missileDelay: Uint8Array;
  readonly missileXPos: Int32Array;
  readonly missileYPos: Int32Array;
  readonly missileColumnX: Int16Array;
  // Impact explosions at the floor (7 per missile)
  readonly impactActive: Uint8Array;
  readonly impactHarmful: Uint8Array;
  readonly impactTimer: Uint8Array;
  readonly impactX: Int16Array;
  readonly impactY: Int16Array;
  // Defeat visual explosions and debris
  readonly defeatExplosionTimer: Uint8Array;
  readonly defeatExplosionX: Int16Array;
  readonly defeatExplosionY: Int16Array;
  readonly debrisActive: Uint8Array;
  readonly debrisXPos: Int32Array;
  readonly debrisYPos: Int32Array;
  readonly debrisXVel: Int16Array;
  readonly debrisYVel: Int16Array;
}

export function createAiz1MinibossState(): Aiz1MinibossState {
  const state: Aiz1MinibossState = {
    mode: AIZ1_MINIBOSS_MODE_IDLE,
    routine: 0,
    route: MINIBOSS_ROUTE_SONIC_TAILS,
    combatSpawned: 0,
    cutsceneDone: 0,
    xPos: 0,
    yPos: 0,
    xVel: 0,
    yVel: 0,
    wait: 0,
    facingLeft: 1,
    swingDir: 0,
    swingCount: 0,
    swingInverted: 0,
    crossingSign: -1,
    hp: 0,
    hitTimer: 0,
    bodyActive: 0,
    defeated: 0,
    escapeActive: 0,
    accessoriesActive: 0,
    dorsalEnabled: 0,
    cameraMinXPos: -1,
    cameraMaxXPos: -1,
    lockCameraX: 0,
    savedCameraMaxX: 0,
    bossFlag: 0,
    eventsFg5: 0,
    currentMusic: 0,
    hudTimerStopped: 0,
    musicRestoreRequests: 0,
    artRequests: 0,
    paletteRestoreRequests: 0,
    formationShips: 0,
    forestResourcesRestored: 0,
    signpostCreated: 0,
    signpostTimer: 0,
    resultsRequested: 0,
    defeatEmitted: 0,
    defeatEmitTimer: 0,
    defeatControllerActive: 0,
    explosionCenterX: 0,
    explosionCenterY: 0,
    cueWrite: 0,
    cueRead: 0,
    cueBuffer: new Uint8Array(CUE_RING_SIZE),
    flameTimer: new Uint8Array(FLAME_SEGMENTS),
    flameOffsetX: new Int16Array(FLAME_SEGMENTS),
    flameDir: -1,
    flameTipActive: 0,
    flameTipTimer: 0,
    flameTipX: 0,
    flameTipY: 0,
    launcherState: new Uint8Array(LAUNCHER_COUNT),
    launcherTimer: new Uint8Array(LAUNCHER_COUNT),
    launcherSequence: new Uint8Array(LAUNCHER_COUNT),
    missileState: new Uint8Array(LAUNCHER_COUNT),
    missileHarmful: new Uint8Array(LAUNCHER_COUNT),
    missileTimer: new Uint16Array(LAUNCHER_COUNT),
    missileDelay: new Uint8Array(LAUNCHER_COUNT),
    missileXPos: new Int32Array(LAUNCHER_COUNT),
    missileYPos: new Int32Array(LAUNCHER_COUNT),
    missileColumnX: new Int16Array(MISSILE_COLUMN_COUNT),
    impactActive: new Uint8Array(MAX_IMPACT_EXPLOSIONS),
    impactHarmful: new Uint8Array(MAX_IMPACT_EXPLOSIONS),
    impactTimer: new Uint8Array(MAX_IMPACT_EXPLOSIONS),
    impactX: new Int16Array(MAX_IMPACT_EXPLOSIONS),
    impactY: new Int16Array(MAX_IMPACT_EXPLOSIONS),
    defeatExplosionTimer: new Uint8Array(DEFEAT_EXPLOSION_COUNT),
    defeatExplosionX: new Int16Array(DEFEAT_EXPLOSION_COUNT),
    defeatExplosionY: new Int16Array(DEFEAT_EXPLOSION_COUNT),
    debrisActive: new Uint8Array(DEFEAT_DEBRIS),
    debrisXPos: new Int32Array(DEFEAT_DEBRIS),
    debrisYPos: new Int32Array(DEFEAT_DEBRIS),
    debrisXVel: new Int16Array(DEFEAT_DEBRIS),
    debrisYVel: new Int16Array(DEFEAT_DEBRIS),
  };
  loadDefaultGeometry(state);
  return state;
}

function loadDefaultGeometry(state: Aiz1MinibossState): void {
  for (let j = 0; j < FLAME_SEGMENTS; j = add16(j, 1)) {
    state.flameOffsetX[j] = FLAME_SEGMENT_OFFSET_DEFAULT[j] ?? 0;
  }
  for (let k = 0; k < MISSILE_COLUMN_DEFAULT.length; k = add16(k, 1)) {
    state.missileColumnX[k] = MISSILE_COLUMN_DEFAULT[k] ?? 0;
  }
}

// O formato do replay usa uma palavra de 32 bits little-endian por valor, inclusive
// para posições negativas e para os índices da fila de áudio. As chaves são fixadas
// na inicialização, também para incluir os ajustes de geometria carregados da ROM.
const initial = createAiz1MinibossState();
type Field = keyof Aiz1MinibossState;
type Scalar = { [K in Field]: Aiz1MinibossState[K] extends number ? K : never }[Field];
const fields = (Object.keys(initial) as Field[]).sort();
const scalars = fields.filter((key): key is Scalar => typeof initial[key] === 'number');
const arrays = fields.filter((key): key is Exclude<Field, Scalar> => typeof initial[key] !== 'number');
export const MINIBOSS_SNAPSHOT_SIZE = (scalars.length +
  arrays.reduce((count, key) => count + initial[key].length, 0)) << 2;

export function resetAiz1MinibossState(state: Aiz1MinibossState): void {
  for (const key of scalars) state[key] = initial[key];
  for (const key of arrays) state[key].set(initial[key]);
}

/** O hash e o snapshot percorrem exatamente as mesmas palavras, na mesma ordem. */
export function hashAiz1MinibossState(state: Aiz1MinibossState, output?: DataView): number {
  let hash = 0x811c9dc5 | 0;
  let offset = 0;
  for (let i = 0; i < scalars.length; i++) {
    const value = state[scalars[i]!];
    hash = Math.imul(hash ^ value, 0x01000193);
    output?.setInt32(offset, value, true);
    offset += 4;
  }
  for (let i = 0; i < arrays.length; i++) {
    const pool = state[arrays[i]!];
    for (let j = 0; j < pool.length; j++) {
      const value = pool[j]!;
      hash = Math.imul(hash ^ value, 0x01000193);
      output?.setInt32(offset, value, true);
      offset += 4;
    }
  }
  return hash;
}

export function restoreAiz1MinibossState(state: Aiz1MinibossState, input: DataView): void {
  let offset = 0;
  for (const key of scalars) {
    state[key] = input.getInt32(offset, true);
    offset += 4;
  }
  for (const key of arrays) {
    const pool = state[key];
    for (let j = 0; j < pool.length; j++) {
      pool[j] = input.getInt32(offset, true);
      offset += 4;
    }
  }
}
