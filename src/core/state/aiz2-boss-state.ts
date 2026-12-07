// Estado do trecho final de Angel Island Ato 2: nave bombardeira, nave pequena, árvores de fundo,
// Flame Boss, sequência pós-derrota, Knuckles da cutscene, botão e sinal de queda para Hydrocity
// (docs/specs/objects/aiz2-boss.md). Só escalares e typed arrays pré-alocados (ADR-0016).
//
// Snapshot: com tudo ocioso o núcleo mantém o layout legado (256 bytes e os blocos já existentes).
// Ativo, este bloco entra depois deles: um cabeçalho de 4 bytes (versão e três bytes zerados) e
// uma palavra de 32 bits little-endian por valor, na ordem alfabética dos campos.
import { add16 } from '../fixed/index.ts';

export const AIZ2_BOSS_STATE_VERSION = 1;
export const AIZ2_BOSS_HEADER_SIZE = 4;
export const AIZ2_BOSS_CUE_RING_SIZE = 64;
export const AIZ2_MAX_BOMBS = 8;
export const AIZ2_MAX_FRAGMENTS = 16;
export const AIZ2_MAX_TREES = 16;
export const AIZ2_LAUNCHER_COUNT = 2;
export const AIZ2_MAX_NOZZLES = 4;
export const AIZ2_MAX_FIREBALLS = 4;
export const AIZ2_MAX_TRAILS = 16;
export const AIZ2_BOSS_DEBRIS_COUNT = 6;

export interface Aiz2BossState {
  // --- Nave bombardeira e nave pequena ---------------------------------------------------------
  shipPhase: number;
  /** X da segunda câmera em 16.16. */
  shipCamX: number;
  shipBaseY: number;
  /** Y da segunda câmera (px), recalculado a cada atualização. */
  shipCamY: number;
  shipBombTimer: number;
  shipBombIndex: number;
  /** 0 nenhuma, 1 paleta da nave, 2 paleta da nave pequena (linha 2). */
  shipPalette: number;
  propellersActive: number;
  propellerFrame: number;
  propellerTimer: number;
  /** Nave pequena: X de desenho em 16.16 e velocidade 16.16. */
  smallShipX: number;
  smallShipVel: number;
  /** 1 quando a nave pequena encerrou a passagem (a casca libera a rolagem e a repetição). */
  passageDone: number;
  /** Tremor de tela: contador de quadros e deslocamento vertical atual. */
  shakeTimer: number;
  shakeOffset: number;
  // --- Árvores de fundo ------------------------------------------------------------------------
  treePhase: number;
  treeOriginCamX: number;
  treeIndex: number;
  // --- Flame Boss ------------------------------------------------------------------------------
  bossRoutine: number;
  route: number;
  lockX: number;
  baseX: number;
  baseY: number;
  /** Posição 16.16 e velocidades 8.8. */
  xPos: number;
  yPos: number;
  xVel: number;
  yVel: number;
  wait: number;
  swingDir: number;
  positionIndex: number;
  vanishCount: number;
  cameraOpened: number;
  facingLeft: number;
  hidden: number;
  highPriority: number;
  mappingFrame: number;
  animStep: number;
  animTimer: number;
  collisionActive: number;
  hp: number;
  flashTimer: number;
  flashing: number;
  defeated: number;
  topChildActive: number;
  splashRequests: number;
  splashX: number;
  splashY: number;
  // Sinais para a fase e para a casca
  attackSignal: number;
  signal1: number;
  signal2: number;
  bossFlag: number;
  bossPaletteLoaded: number;
  currentMusic: number;
  hudTimerStopped: number;
  awaitingResults: number;
  capsuleRequested: number;
  artRequests: number;
  musicRestoreRequests: number;
  // --- Sequência pós-derrota e transição -------------------------------------------------------
  endJumpPressed: number;
  cameraMaxXTarget: number;
  cameraMaxXSpeed: number;
  cameraMaxXFrac: number;
  cameraMaxYTarget: number;
  cameraMaxYSpeed: number;
  cameraMaxYFrac: number;
  tailsAssistTimer: number;
  transitionRequested: number;
  // --- Knuckles da cutscene, bloco sólido e botão ----------------------------------------------
  knuxPhase: number;
  knuxX: number;
  knuxY: number;
  knuxXVel: number;
  knuxYVel: number;
  knuxWait: number;
  knuxFacingLeft: number;
  knuxAnim: number;
  knuxFrame: number;
  knuxTouches: number;
  cutscenePaletteLoaded: number;
  blockActive: number;
  blockStanding: number;
  buttonState: number;
  buttonY: number;
  // --- Fila de áudio (drenada pela casca) ------------------------------------------------------
  cueWrite: number;
  cueRead: number;
  readonly cueBuffer: Uint8Array;
  // --- Bombas ----------------------------------------------------------------------------------
  readonly bombPhase: Uint8Array;
  readonly bombTimer: Int16Array;
  readonly bombX: Int16Array;
  readonly bombBaseY: Int16Array;
  readonly bombWorldX: Int16Array;
  readonly bombYPos: Int32Array;
  readonly bombYVel: Int32Array;
  // --- Fragmentos de explosão ------------------------------------------------------------------
  readonly fragActive: Uint8Array;
  readonly fragDelay: Int16Array;
  readonly fragAnim: Uint8Array;
  readonly fragStep: Uint8Array;
  readonly fragTimer: Int16Array;
  readonly fragFrame: Uint8Array;
  readonly fragX: Int16Array;
  readonly fragY: Int16Array;
  // --- Árvores ---------------------------------------------------------------------------------
  readonly treeActive: Uint8Array;
  readonly treeBirthScroll: Int16Array;
  readonly treeX: Int16Array;
  readonly treePriority: Uint16Array;
  // --- Lançadores, bocais, bolas de fogo e rastro ----------------------------------------------
  readonly launcherPhase: Uint8Array;
  readonly launcherTimer: Int16Array;
  readonly launcherStep: Uint8Array;
  readonly launcherBursts: Uint8Array;
  readonly launcherLatched: Uint8Array;
  readonly nozzleActive: Uint8Array;
  readonly nozzleTimer: Int16Array;
  readonly nozzleSide: Uint8Array;
  readonly nozzleIndex: Uint8Array;
  readonly nozzleX: Int16Array;
  readonly nozzleY: Int16Array;
  readonly fireballActive: Uint8Array;
  readonly fireballLife: Int16Array;
  readonly fireballCrawling: Uint8Array;
  readonly fireballTrailTimer: Int16Array;
  readonly fireballXPos: Int32Array;
  readonly fireballYPos: Int32Array;
  readonly fireballXVel: Int16Array;
  readonly fireballYVel: Int16Array;
  readonly trailActive: Uint8Array;
  readonly trailTimer: Int16Array;
  readonly trailX: Int16Array;
  readonly trailY: Int16Array;
  // --- Detritos da derrota ---------------------------------------------------------------------
  readonly debrisActive: Uint8Array;
  readonly debrisFrame: Uint8Array;
  readonly debrisXPos: Int32Array;
  readonly debrisYPos: Int32Array;
  readonly debrisXVel: Int16Array;
  readonly debrisYVel: Int16Array;
}

export function createAiz2BossState(): Aiz2BossState {
  return {
    shipPhase: 0,
    shipCamX: 0,
    shipBaseY: 0,
    shipCamY: 0,
    shipBombTimer: 0,
    shipBombIndex: 0,
    shipPalette: 0,
    propellersActive: 0,
    propellerFrame: 0,
    propellerTimer: 0,
    smallShipX: 0,
    smallShipVel: 0,
    passageDone: 0,
    shakeTimer: 0,
    shakeOffset: 0,
    treePhase: 0,
    treeOriginCamX: 0,
    treeIndex: 0,
    bossRoutine: 0,
    route: 0,
    lockX: 0,
    baseX: 0,
    baseY: 0,
    xPos: 0,
    yPos: 0,
    xVel: 0,
    yVel: 0,
    wait: 0,
    swingDir: 0,
    positionIndex: 0,
    vanishCount: 0,
    cameraOpened: 0,
    facingLeft: 0,
    hidden: 1,
    highPriority: 0,
    mappingFrame: 0,
    animStep: 0,
    animTimer: 0,
    collisionActive: 0,
    hp: 0,
    flashTimer: 0,
    flashing: 0,
    defeated: 0,
    topChildActive: 0,
    splashRequests: 0,
    splashX: 0,
    splashY: 0,
    attackSignal: 0,
    signal1: 0,
    signal2: 0,
    bossFlag: 0,
    bossPaletteLoaded: 0,
    currentMusic: 0,
    hudTimerStopped: 0,
    awaitingResults: 0,
    capsuleRequested: 0,
    artRequests: 0,
    musicRestoreRequests: 0,
    endJumpPressed: 0,
    cameraMaxXTarget: 0,
    cameraMaxXSpeed: 0,
    cameraMaxXFrac: 0,
    cameraMaxYTarget: 0,
    cameraMaxYSpeed: 0,
    cameraMaxYFrac: 0,
    tailsAssistTimer: 0,
    transitionRequested: 0,
    knuxPhase: 0,
    knuxX: 0,
    knuxY: 0,
    knuxXVel: 0,
    knuxYVel: 0,
    knuxWait: 0,
    knuxFacingLeft: 0,
    knuxAnim: 0,
    knuxFrame: 0,
    knuxTouches: 0,
    cutscenePaletteLoaded: 0,
    blockActive: 0,
    blockStanding: 0,
    buttonState: 0,
    buttonY: 0,
    cueWrite: 0,
    cueRead: 0,
    cueBuffer: new Uint8Array(AIZ2_BOSS_CUE_RING_SIZE),
    bombPhase: new Uint8Array(AIZ2_MAX_BOMBS),
    bombTimer: new Int16Array(AIZ2_MAX_BOMBS),
    bombX: new Int16Array(AIZ2_MAX_BOMBS),
    bombBaseY: new Int16Array(AIZ2_MAX_BOMBS),
    bombWorldX: new Int16Array(AIZ2_MAX_BOMBS),
    bombYPos: new Int32Array(AIZ2_MAX_BOMBS),
    bombYVel: new Int32Array(AIZ2_MAX_BOMBS),
    fragActive: new Uint8Array(AIZ2_MAX_FRAGMENTS),
    fragDelay: new Int16Array(AIZ2_MAX_FRAGMENTS),
    fragAnim: new Uint8Array(AIZ2_MAX_FRAGMENTS),
    fragStep: new Uint8Array(AIZ2_MAX_FRAGMENTS),
    fragTimer: new Int16Array(AIZ2_MAX_FRAGMENTS),
    fragFrame: new Uint8Array(AIZ2_MAX_FRAGMENTS),
    fragX: new Int16Array(AIZ2_MAX_FRAGMENTS),
    fragY: new Int16Array(AIZ2_MAX_FRAGMENTS),
    treeActive: new Uint8Array(AIZ2_MAX_TREES),
    treeBirthScroll: new Int16Array(AIZ2_MAX_TREES),
    treeX: new Int16Array(AIZ2_MAX_TREES),
    treePriority: new Uint16Array(AIZ2_MAX_TREES),
    launcherPhase: new Uint8Array(AIZ2_LAUNCHER_COUNT),
    launcherTimer: new Int16Array(AIZ2_LAUNCHER_COUNT),
    launcherStep: new Uint8Array(AIZ2_LAUNCHER_COUNT),
    launcherBursts: new Uint8Array(AIZ2_LAUNCHER_COUNT),
    launcherLatched: new Uint8Array(AIZ2_LAUNCHER_COUNT),
    nozzleActive: new Uint8Array(AIZ2_MAX_NOZZLES),
    nozzleTimer: new Int16Array(AIZ2_MAX_NOZZLES),
    nozzleSide: new Uint8Array(AIZ2_MAX_NOZZLES),
    nozzleIndex: new Uint8Array(AIZ2_MAX_NOZZLES),
    nozzleX: new Int16Array(AIZ2_MAX_NOZZLES),
    nozzleY: new Int16Array(AIZ2_MAX_NOZZLES),
    fireballActive: new Uint8Array(AIZ2_MAX_FIREBALLS),
    fireballLife: new Int16Array(AIZ2_MAX_FIREBALLS),
    fireballCrawling: new Uint8Array(AIZ2_MAX_FIREBALLS),
    fireballTrailTimer: new Int16Array(AIZ2_MAX_FIREBALLS),
    fireballXPos: new Int32Array(AIZ2_MAX_FIREBALLS),
    fireballYPos: new Int32Array(AIZ2_MAX_FIREBALLS),
    fireballXVel: new Int16Array(AIZ2_MAX_FIREBALLS),
    fireballYVel: new Int16Array(AIZ2_MAX_FIREBALLS),
    trailActive: new Uint8Array(AIZ2_MAX_TRAILS),
    trailTimer: new Int16Array(AIZ2_MAX_TRAILS),
    trailX: new Int16Array(AIZ2_MAX_TRAILS),
    trailY: new Int16Array(AIZ2_MAX_TRAILS),
    debrisActive: new Uint8Array(AIZ2_BOSS_DEBRIS_COUNT),
    debrisFrame: new Uint8Array(AIZ2_BOSS_DEBRIS_COUNT),
    debrisXPos: new Int32Array(AIZ2_BOSS_DEBRIS_COUNT),
    debrisYPos: new Int32Array(AIZ2_BOSS_DEBRIS_COUNT),
    debrisXVel: new Int16Array(AIZ2_BOSS_DEBRIS_COUNT),
    debrisYVel: new Int16Array(AIZ2_BOSS_DEBRIS_COUNT),
  };
}

// As chaves são fixadas na carga do módulo, em ordem alfabética, para o hash e o snapshot
// percorrerem sempre as mesmas palavras.
const initial = createAiz2BossState();
type Field = keyof Aiz2BossState;
type Scalar = { [K in Field]: Aiz2BossState[K] extends number ? K : never }[Field];
const fields = (Object.keys(initial) as Field[]).sort();
const scalars = fields.filter((key): key is Scalar => typeof initial[key] === 'number');
const arrays = fields.filter((key): key is Exclude<Field, Scalar> => typeof initial[key] !== 'number');
export const AIZ2_BOSS_WORD_COUNT = scalars.length +
  arrays.reduce((count, key) => count + initial[key].length, 0);
export const AIZ2_BOSS_SNAPSHOT_SIZE = AIZ2_BOSS_HEADER_SIZE + (AIZ2_BOSS_WORD_COUNT << 2);

export function resetAiz2BossState(state: Aiz2BossState): void {
  for (let i = 0; i < scalars.length; i++) {
    const key = scalars[i]!;
    state[key] = initial[key];
  }
  for (let i = 0; i < arrays.length; i++) {
    const key = arrays[i]!;
    state[key].set(initial[key]);
  }
}

/** Algo do trecho final já começou: o snapshot passa a levar o bloco versionado. */
export function isAiz2BossActive(state: Aiz2BossState): boolean {
  return state.shipPhase !== 0 || state.treePhase !== 0 || state.bossRoutine !== 0;
}

/**
 * Hash FNV-1a das mesmas palavras do snapshot. Com `output`, grava o bloco completo (cabeçalho
 * e palavras) a partir de `offset`.
 */
export function hashAiz2BossState(state: Aiz2BossState, output?: DataView, offset = 0): number {
  let hash = 0x811c9dc5 | 0;
  if (output !== undefined) {
    output.setUint8(offset, AIZ2_BOSS_STATE_VERSION);
    output.setUint8(offset + 1, 0);
    output.setUint16(offset + 2, 0, true);
  }
  let at = offset + AIZ2_BOSS_HEADER_SIZE;
  for (let i = 0; i < scalars.length; i++) {
    const value = state[scalars[i]!];
    hash = Math.imul(hash ^ value, 0x01000193);
    output?.setInt32(at, value, true);
    at += 4;
  }
  for (let i = 0; i < arrays.length; i++) {
    const pool = state[arrays[i]!];
    for (let j = 0; j < pool.length; j++) {
      const value = pool[j]!;
      hash = Math.imul(hash ^ value, 0x01000193);
      output?.setInt32(at, value, true);
      at += 4;
    }
  }
  return hash;
}

/** Lê o bloco gravado por hashAiz2BossState; recusa versões desconhecidas. */
export function restoreAiz2BossState(state: Aiz2BossState, input: DataView, offset = 0): void {
  if (input.getUint8(offset) !== AIZ2_BOSS_STATE_VERSION) {
    throw new RangeError('Unsupported aiz2 boss block version');
  }
  let at = offset + AIZ2_BOSS_HEADER_SIZE;
  for (let i = 0; i < scalars.length; i++) {
    state[scalars[i]!] = input.getInt32(at, true);
    at += 4;
  }
  for (let i = 0; i < arrays.length; i++) {
    const pool = state[arrays[i]!];
    for (let j = 0; j < pool.length; j++) {
      pool[j] = input.getInt32(at, true);
      at += 4;
    }
  }
}

/** Enfileira um pedido de som ou música; com a fila cheia, descarta o mais antigo. */
export function pushAiz2BossCue(state: Aiz2BossState, cue: number): void {
  if (((state.cueWrite - state.cueRead) & 0xffff) === AIZ2_BOSS_CUE_RING_SIZE) {
    state.cueRead = add16(state.cueRead, 1);
  }
  state.cueBuffer[state.cueWrite & (AIZ2_BOSS_CUE_RING_SIZE - 1)] = cue;
  state.cueWrite = add16(state.cueWrite, 1);
}

/** Copia os pedidos de áudio pendentes para `out` e devolve quantos foram copiados. */
export function drainAiz2BossCues(state: Aiz2BossState, out: Uint8Array): number {
  let n = 0;
  while (state.cueRead !== state.cueWrite && n < out.length) {
    out[n] = state.cueBuffer[state.cueRead & (AIZ2_BOSS_CUE_RING_SIZE - 1)] ?? 0;
    state.cueRead = add16(state.cueRead, 1);
    n = add16(n, 1);
  }
  return n;
}
