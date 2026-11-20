import { AIZ1_MUSIC_BANK_SIZE, AIZ1_MUSIC_ROM_OFFSET } from '../src/audio/index.ts';
import { positionToPixel } from '../src/core/fixed/index.ts';
import type { PlaneDefinition, SceneFrame, SpriteDefinition } from '../src/core/frame/scene.ts';
import {
  MAX_ATTRACTED_RINGS,
  MAX_BOUNCING_RINGS,
  MAX_STAGE_BUBBLES,
  MAX_STAGE_PROJECTILES,
  OBJECT_ID_AIZ1_TREE,
  OBJECT_ID_BLOOMINATOR,
  OBJECT_ID_CATERKILLER_JR,
  OBJECT_ID_COLLAPSING_PLATFORM,
  OBJECT_ID_CORK_FLOOR,
  OBJECT_ID_FALLING_LOG,
  OBJECT_ID_FLOATING_PLATFORM,
  OBJECT_ID_FOREGROUND_PLANT,
  OBJECT_ID_GIANT_RIDE_VINE,
  OBJECT_ID_MONITOR,
  OBJECT_ID_MONKEY_DUDE,
  OBJECT_ID_RHINOBOT,
  OBJECT_ID_RIDE_VINE,
  OBJECT_ID_ROCK,
  OBJECT_ID_SPIKES,
  OBJECT_ID_SPRING,
  OBJECT_ID_STARPOST,
  OBJECT_ID_ZIPLINE_PEG,
  PATH_SWAP_OBJECT_ID,
  RING_STATUS_UNCOLLECTED,
  createPathSwap,
  createRingManagerState,
  createStageObjectsState,
  loadRings,
  resetRingManagerState,
  resetStageObjectsState,
  stepAttractedRings,
  stepBouncingRings,
  stepPathSwap,
  stepStageObjects,
  testRingCollisions,
  type PathSwapState,
  type RingManagerState,
  type StageObjectEntry,
  type StageObjectsState,
} from '../src/core/objects/index.ts';
import {
  createCameraHistoryState,
  initPlayerState,
  respawnPlayerAtCheckpoint,
  stepPlayerFrame,
} from '../src/core/player/modes.ts';
import { CoreState } from '../src/core/state/core-state.ts';
import {
  PAD_DOWN,
  PAD_LEFT,
  PAD_RIGHT,
  PAD_UP,
  STATUS2_BUBBLE_SHIELD,
  STATUS2_FIRE_SHIELD,
  STATUS2_INVINCIBLE,
  STATUS2_LIGHTNING_SHIELD,
  STATUS2_SPEED_SHOES,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
  STATUS_UNDERWATER,
} from '../src/core/state/types.ts';
import { loadAngelIslandAct1, type AngelIslandAct1Level } from '../src/original/level.ts';
import {
  AIZ1_OBJECT_ART_TILES,
  VRAM_TOTAL_TILES,
  appendMappedSprites,
  extractAiz1ObjectAssets,
  type Aiz1ObjectAssets,
} from '../src/original/level-objects.ts';
import {
  AIZ1_ANIMATED_TILES_LEFT_TILE,
  AIZ1_ANIMATED_TILES_TOTAL_COUNT,
} from '../src/original/animated-tiles.ts';
import {
  MONITOR_BREAK_ANIM_FRAMES,
  monitorIconFrame,
  monitorIconRise,
  springVisual,
} from './video/object-visuals.ts';
import { RomError } from '../src/original/rom.ts';
import {
  buildSonicSprites,
  computeSlopeRenderOrientation,
  extractSonicAnimations,
  type SonicAnimationSet,
  type SonicSpriteFrame,
} from '../src/original/sonic-sprites.ts';
import { createSyntheticScene } from '../src/render/synthetic-scene.ts';
import { Aiz1BgmPlayer } from './audio/bgm-player.ts';
import {
  KEY_MAP,
  computeKeyboardPadMask,
  readGamepadInput,
  sanitizeSocd,
  stepSonicAnimAccumulator,
  type GamepadReadResult,
  type SonicAnimAccumulator,
} from './controls.ts';
import { loadRom, verifyRomBytes } from './rom/load.ts';
import { CanvasPresenter } from './video/canvas.ts';
import type { AirBubbleSprite, BannerKind, ShieldEffectKind } from './video/effects.ts';

const platformStatus = document.querySelector<HTMLElement>('[data-testid="platform-status"]');
if (platformStatus !== null) platformStatus.textContent = 'Local platform ready.';

const mainContainer = document.querySelector<HTMLElement>('main');
const canvas = document.querySelector<HTMLCanvasElement>('#screen');
let presenter: CanvasPresenter | undefined;

if (canvas !== null) {
  presenter = new CanvasPresenter(canvas);
  const initialScene = createSyntheticScene();
  presenter.present(initialScene);
  const resize = () => {
    presenter?.applyScale(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  };
  window.addEventListener('resize', resize);
  resize();

  canvas.addEventListener('click', () => {
    canvas.focus();
  });
  canvas.addEventListener('pointerdown', () => {
    canvas.focus();
  });
}

const input = document.querySelector<HTMLInputElement>('#rom-files');
const dropzone = document.querySelector<HTMLElement>('[data-testid="rom-dropzone"]');
const status = document.querySelector<HTMLElement>('[data-testid="rom-status"]');
const cancel = document.querySelector<HTMLButtonElement>('#cancel-loading');
const clear = document.querySelector<HTMLButtonElement>('#clear-rom');
const startButton = document.querySelector<HTMLButtonElement>('#start-game');
const controlsHint = document.querySelector<HTMLElement>('#controls-hint');
const romSelectInfo = document.querySelector<HTMLElement>('#rom-select-info');
const romTabNote = document.querySelector<HTMLElement>('#rom-tab-note');

const gameToolbar = document.querySelector<HTMLElement>('#game-toolbar');
const restartButton = document.querySelector<HTMLButtonElement>('#restart-game');
const pauseButton = document.querySelector<HTMLButtonElement>('#pause-game');
const muteButton = document.querySelector<HTMLButtonElement>('#mute-game');
const hudScore = document.querySelector<HTMLElement>('#hud-score');
const hudTime = document.querySelector<HTMLElement>('#hud-time');
const hudRings = document.querySelector<HTMLElement>('#hud-rings');
const hudLives = document.querySelector<HTMLElement>('#hud-lives');
const hudShield = document.querySelector<HTMLElement>('#hud-shield');
const hudShieldItem = document.querySelector<HTMLElement>('#hud-shield-item');
const hudAir = document.querySelector<HTMLElement>('#hud-air');
const hudAirItem = document.querySelector<HTMLElement>('#hud-air-item');
const hudAirFill = document.querySelector<HTMLElement>('#hud-air-fill');
const hudPos = document.querySelector<HTMLElement>('#hud-pos');
const hudGVel = document.querySelector<HTMLElement>('#hud-gvel');
const hudCam = document.querySelector<HTMLElement>('#hud-cam');

if (input === null || dropzone === null || status === null || cancel === null || clear === null) {
  throw new Error('Unable to initialize the ROM loader.');
}

let controller: AbortController | undefined;
// ROM bytes remain private to this module, in memory only. No URL, storage, log or global exposure.
let verifiedRom: Uint8Array | undefined;
let aiz1Level: AngelIslandAct1Level | undefined;
let objectAssets: Aiz1ObjectAssets | undefined;

// Cached Sonic animation set extracted from ROM
let sonicAnims: SonicAnimationSet | undefined;
let bgmPlayer: Aiz1BgmPlayer | undefined;
let isPaused = false;
let restartGame: (() => void) | undefined;
let togglePause: (() => void) | undefined;

if (restartButton !== null) {
  restartButton.addEventListener('click', () => {
    restartGame?.();
  });
}
if (pauseButton !== null) {
  pauseButton.addEventListener('click', () => {
    togglePause?.();
  });
}
if (muteButton !== null) {
  muteButton.addEventListener('click', () => {
    if (bgmPlayer === undefined) return;
    const muted = bgmPlayer.toggleMute();
    muteButton.textContent = muted ? '🔇 Mudo' : '🔊 Som';
    if (document.activeElement instanceof HTMLElement && document.activeElement !== canvas) {
    document.activeElement.blur();
  }
  canvas?.focus();
  });
}

// Game simulation loop state
let gameRunning = false;
let rafId: number | undefined;
let padMask = 0;
let activeInputMask = 0;
let prevGamepadStartPressed = false;
const pressedKeys = new Set<string>();
const gamepadInput: GamepadReadResult = { padMask: 0, startPressed: false };
let lastTimestamp: DOMHighResTimeStamp | undefined;
let accumulator = 0;

const FRAME_DURATION_MS = 1000 / 59.922743;
const MAX_CATCHUP_STEPS = 4;

function releaseRom(): void {
  if (rafId !== undefined) {
    cancelAnimationFrame(rafId);
    rafId = undefined;
  }
  gameRunning = false;
  isPaused = false;
  pressedKeys.clear();
  padMask = 0;
  activeInputMask = 0;
  prevGamepadStartPressed = false;
  accumulator = 0;
  lastTimestamp = undefined;

  bgmPlayer?.stop();
  bgmPlayer = undefined;

  document.body.classList.remove('game-active');
  mainContainer?.classList.remove('game-active');
  if (gameToolbar !== null) gameToolbar.hidden = true;
  if (pauseButton !== null) pauseButton.textContent = '⏸ Pausar';
  if (muteButton !== null) muteButton.textContent = '🔊 Som';
  presenter?.applyScale(window.innerWidth, window.innerHeight, window.devicePixelRatio);

  verifiedRom?.fill(0);
  verifiedRom = undefined;
  aiz1Level = undefined;
  objectAssets = undefined;
  sonicAnims = undefined;
  restartGame = undefined;
  togglePause = undefined;

  if (presenter !== undefined) {
    presenter.present(createSyntheticScene());
  }

  if (clear !== null) clear.hidden = true;
  if (startButton !== null) startButton.hidden = true;
  if (controlsHint !== null) controlsHint.hidden = true;
  if (dropzone !== null) dropzone.hidden = false;
  if (romSelectInfo !== null) romSelectInfo.hidden = false;
  if (romTabNote !== null) romTabNote.hidden = false;
}

function cancelCurrent(): void {
  controller?.abort();
  controller = undefined;
  if (cancel !== null) cancel.hidden = true;
}

function onRomReady(image: Uint8Array): void {
  verifiedRom = image;
  bgmPlayer?.stop();
  bgmPlayer = undefined;
  try {
    aiz1Level = loadAngelIslandAct1(image);
    objectAssets = extractAiz1ObjectAssets(image, aiz1Level.tiles);
    sonicAnims = extractSonicAnimations(image);
    if (image.byteLength >= AIZ1_MUSIC_ROM_OFFSET + AIZ1_MUSIC_BANK_SIZE) {
      bgmPlayer = new Aiz1BgmPlayer(
        image.subarray(AIZ1_MUSIC_ROM_OFFSET, AIZ1_MUSIC_ROM_OFFSET + AIZ1_MUSIC_BANK_SIZE),
      );
    }
  } catch {
    // Falls back to synthetic level if ROM slice is invalid
  }
  if (dropzone !== null) dropzone.hidden = true;
  if (romSelectInfo !== null) romSelectInfo.hidden = true;
  if (romTabNote !== null) romTabNote.hidden = true;
  if (startButton !== null) startButton.hidden = false;
  if (controlsHint !== null) controlsHint.hidden = false;
  if (clear !== null) clear.hidden = false;
  if (status !== null) {
    status.textContent = 'ROM carregada com sucesso! Clique em COMEÇAR JOGO para jogar.';
  }
}

async function checkServerRom(): Promise<void> {
  try {
    const res = await fetch('/api/rom');
    if (res.status !== 200) return;
    const buffer = await res.arrayBuffer();
    const image = await verifyRomBytes(new Uint8Array(buffer));
    onRomReady(image);
  } catch {
    // Fall back quietly to manual file selection
  }
}

void checkServerRom();

async function selectFiles(files: readonly File[]): Promise<void> {
  if (files.length === 0) return;
  cancelCurrent();
  releaseRom();
  const current = new AbortController();
  controller = current;
  if (status !== null) status.textContent = 'Checking your ROM...';
  if (cancel !== null) cancel.hidden = false;
  try {
    const image = await loadRom(files, current.signal);
    if (controller !== current || current.signal.aborted) {
      image.fill(0);
      return;
    }
    onRomReady(image);
  } catch (error) {
    if (controller !== current) return;
    if (status !== null) status.textContent = error instanceof RomError ? error.message : 'Unable to read or verify the selected files. Try again.';
  } finally {
    if (controller === current) {
      controller = undefined;
      if (cancel !== null) cancel.hidden = true;
    }
  }
}

input.addEventListener('change', () => {
  const files = Array.from(input.files ?? []);
  input.value = '';
  void selectFiles(files);
});
cancel.addEventListener('click', () => {
  cancelCurrent();
  releaseRom();
  status.textContent = 'Loading cancelled.';
});
clear.addEventListener('click', () => {
  cancelCurrent();
  releaseRom();
  status.textContent = 'Choose your own ROM to continue.';
});
dropzone.addEventListener('dragover', (event) => { event.preventDefault(); });
dropzone.addEventListener('drop', (event) => {
  event.preventDefault();
  void selectFiles(Array.from(event.dataTransfer?.files ?? []));
});
// Dropping outside the target must not navigate the tab to a local file.
window.addEventListener('dragover', (event) => { event.preventDefault(); });
window.addEventListener('drop', (event) => { event.preventDefault(); });
window.addEventListener('pagehide', () => {
  cancelCurrent();
  releaseRom();
  status.textContent = 'Choose your own ROM to continue.';
});

// Pause and reset inputs on tab hide or window blur
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pressedKeys.clear();
    padMask = 0;
    activeInputMask = 0;
    lastTimestamp = undefined;
    accumulator = 0;
    bgmPlayer?.setPaused(true);
  } else if (gameRunning && !isPaused) {
    bgmPlayer?.setPaused(false);
  }
});
window.addEventListener('blur', () => {
  pressedKeys.clear();
  padMask = 0;
  activeInputMask = 0;
});

window.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.altKey || event.metaKey) {
    return;
  }
  const bit = KEY_MAP[event.code];
  if (bit !== undefined) {
    if (event.code === 'Enter' && !event.repeat && gameRunning) {
      togglePause?.();
    }
    pressedKeys.add(event.code);
    padMask = computeKeyboardPadMask(pressedKeys);
    if (gameRunning) event.preventDefault();
  } else if (gameRunning && (event.code === 'Space' || event.key === ' ' || event.key.startsWith('Arrow'))) {
    event.preventDefault();
  }
});

window.addEventListener('keyup', (event) => {
  if (KEY_MAP[event.code] !== undefined) {
    pressedKeys.delete(event.code);
    padMask = computeKeyboardPadMask(pressedKeys);
    if (gameRunning) event.preventDefault();
  }
});

function startGame(): void {
  if (gameRunning || presenter === undefined) return;
  gameRunning = true;
  isPaused = false;
  lastTimestamp = undefined;
  accumulator = 0;

  document.body.classList.add('game-active');
  mainContainer?.classList.add('game-active');
  if (gameToolbar !== null) gameToolbar.hidden = false;
  if (pauseButton !== null) pauseButton.textContent = '⏸ Pausar';
  presenter.applyScale(window.innerWidth, window.innerHeight, window.devicePixelRatio);

  if (startButton !== null) {
    startButton.hidden = true;
  }
  if (status !== null) {
    status.textContent = 'Angel Island Zone Ato 1 em execução! Use as setas para mover e espaço/Z/X/C para pular.';
  }
  if (document.activeElement instanceof HTMLElement && document.activeElement !== canvas) {
    document.activeElement.blur();
  }
  canvas?.focus();

  const coreState = new CoreState();
  const startX = aiz1Level !== undefined ? aiz1Level.startPosition.x : 152;
  const startY = aiz1Level !== undefined ? aiz1Level.startPosition.y : 152;

  initPlayerState(
    coreState,
    0,
    startX,
    startY,
    aiz1Level !== undefined ? aiz1Level.cameraLimits : undefined,
  );
  let cameraHistory = createCameraHistoryState(startX, startY);

  let pathSwaps: PathSwapState[] = [];
  const ringManager: RingManagerState = createRingManagerState();
  const stageObjects: StageObjectsState = createStageObjectsState(
    aiz1Level !== undefined ? aiz1Level.objects : [],
  );

  function initObjectsAndRings(): void {
    resetRingManagerState(ringManager);
    // Ring index 0 in AIZ1_Rings ROM table is a (0,0) sentinel header entry
    if (aiz1Level !== undefined && aiz1Level.rings[0]?.x === 0 && aiz1Level.rings[0]?.y === 0) {
      ringManager.ringStatusTable[0] = 255;
    }
    resetStageObjectsState(stageObjects);
    if (aiz1Level === undefined) {
      pathSwaps = [];
      return;
    }
    pathSwaps = aiz1Level.objects
      .filter((obj) => obj.id === PATH_SWAP_OBJECT_ID)
      .map((obj) => {
        const renderFlags = (obj.hflip ? 1 : 0) | (obj.vflip ? 2 : 0) | 4;
        return createPathSwap(obj.x, obj.y, obj.subtype, renderFlags, startX, startY);
      });
  }
  function updateHud(playerPixelX: number, playerPixelY: number, camX: number, camY: number): void {
    if (hudScore !== null) {
      hudScore.textContent = String(coreState.score * 10).padStart(6, '0');
    }
    if (hudTime !== null) {
      hudTime.textContent = `${coreState.timerMinute}:${String(coreState.timerSecond).padStart(2, '0')}`;
    }
    if (hudRings !== null) {
      hudRings.textContent = String(coreState.ringCount);
      hudRings.parentElement?.setAttribute('data-low', coreState.ringCount === 0 ? 'true' : 'false');
    }
    if (hudLives !== null) {
      hudLives.textContent = String(coreState.lifeCount);
    }

    const status2 = coreState.playerStatusSecondary(0);
    let shieldLabel = 'Nenhum';
    let shieldKind = 'none';
    if ((status2 & STATUS2_INVINCIBLE) !== 0) {
      shieldLabel = 'Invencível';
      shieldKind = 'invincible';
    } else if ((status2 & STATUS2_FIRE_SHIELD) !== 0) {
      shieldLabel = 'Fogo';
      shieldKind = 'fire';
    } else if ((status2 & STATUS2_LIGHTNING_SHIELD) !== 0) {
      shieldLabel = 'Raio';
      shieldKind = 'lightning';
    } else if ((status2 & STATUS2_BUBBLE_SHIELD) !== 0) {
      shieldLabel = 'Bolha';
      shieldKind = 'bubble';
    }
    if (hudShield !== null) hudShield.textContent = shieldLabel;
    hudShieldItem?.setAttribute('data-shield', shieldKind);

    const air = coreState.playerAirLeft(0);
    const underwater = (coreState.playerStatus(0) & STATUS_UNDERWATER) !== 0;
    if (hudAir !== null) hudAir.textContent = String(air);
    hudAirItem?.setAttribute('data-underwater', underwater ? 'true' : 'false');
    hudAirItem?.setAttribute('data-air-low', underwater && air <= 12 ? 'true' : 'false');
    if (hudAirFill !== null) {
      const pct = Math.max(0, Math.min(100, Math.round((air * 100) / 30)));
      hudAirFill.style.width = `${pct}%`;
    }

    if (hudPos !== null) hudPos.textContent = `X: ${playerPixelX}, Y: ${playerPixelY}`;
    if (hudGVel !== null) {
      const gVel = coreState.playerGroundVel(0);
      hudGVel.textContent = (gVel / 256).toFixed(1);
    }
    if (hudCam !== null) hudCam.textContent = `X: ${camX}, Y: ${camY}`;
  }

  initObjectsAndRings();
  updateHud(startX, startY, coreState.cameraXPos, coreState.cameraYPos);
  bgmPlayer?.start();

  let animTick = 0;
  let idleFrames = 0;
  let crouchLookFrames = 0;
  const sonicAnimAcc: SonicAnimAccumulator = { mode: '', cursor: 0, timer: 0 };

  restartGame = () => {
    if (!gameRunning) return;
    coreState.reset();
    initPlayerState(
      coreState,
      0,
      startX,
      startY,
      aiz1Level !== undefined ? aiz1Level.cameraLimits : undefined,
    );
    cameraHistory = createCameraHistoryState(startX, startY);
    initObjectsAndRings();
    updateHud(startX, startY, coreState.cameraXPos, coreState.cameraYPos);
    idleFrames = 0;
    crouchLookFrames = 0;
    sonicAnimAcc.mode = '';
    sonicAnimAcc.cursor = 0;
    sonicAnimAcc.timer = 0;
    bgmPlayer?.restart();
    bgmPlayer?.setPaused(false);
    accumulator = 0;
    lastTimestamp = undefined;
    isPaused = false;
    coreState.gamePaused = 0;
    if (pauseButton !== null) pauseButton.textContent = '⏸ Pausar';
    if (document.activeElement instanceof HTMLElement && document.activeElement !== canvas) {
      document.activeElement.blur();
    }
    canvas?.focus();
  };

  togglePause = () => {
    if (!gameRunning) return;
    isPaused = !isPaused;
    coreState.gamePaused = isPaused ? 1 : 0;
    bgmPlayer?.setPaused(isPaused);
    if (isPaused) {
      if (pauseButton !== null) pauseButton.textContent = '▶ Continuar';
    } else {
      lastTimestamp = undefined;
      accumulator = 0;
      if (pauseButton !== null) pauseButton.textContent = '⏸ Pausar';
      if (document.activeElement instanceof HTMLElement && document.activeElement !== canvas) {
        document.activeElement.blur();
      }
      canvas?.focus();
    }
  };

  const planeA: PlaneDefinition = {
    widthTiles: 64,
    heightTiles: 32,
    entries: new Int32Array(64 * 32),
    hscroll: new Int16Array(224),
    vscroll: new Int16Array(20),
  };
  const planeB: PlaneDefinition = {
    widthTiles: 64,
    heightTiles: 32,
    entries: new Int32Array(64 * 32),
    hscroll: new Int16Array(224),
    vscroll: new Int16Array(20),
  };

  // Full 2048-tile Mega Drive VRAM tile buffer: level + object PLC art + active Sonic tiles at $0680
  const levelTiles = aiz1Level !== undefined ? aiz1Level.tiles : new Uint8Array(64 * 64);
  const SONIC_BASE_TILE = AIZ1_OBJECT_ART_TILES.PLAYER_1;
  const combinedTiles = new Uint8Array(VRAM_TOTAL_TILES * 64);
  if (objectAssets !== undefined) {
    combinedTiles.set(objectAssets.vramTiles, 0);
  } else {
    combinedTiles.set(levelTiles.subarray(0, Math.min(levelTiles.length, combinedTiles.length)), 0);
  }

  let scene: SceneFrame;

  interface MutableBubbleSprite {
    x: number;
    y: number;
    radius: number;
    breathable: boolean;
  }
  interface MutableEffectsState {
    waterScreenY: number | undefined;
    shield: ShieldEffectKind;
    invincible: boolean;
    shieldActionActive: boolean;
    facingLeft: boolean;
    playerScreenX: number | undefined;
    playerScreenY: number | undefined;
    bubbles: AirBubbleSprite[];
    countdownDigit: number | undefined;
    banner: BannerKind;
    tick: number;
  }

  const bubblePool: MutableBubbleSprite[] = [];
  for (let i = 0; i < MAX_STAGE_BUBBLES; i++) {
    bubblePool.push({ x: 0, y: 0, radius: 2, breathable: false });
  }
  const activeBubbles: AirBubbleSprite[] = [];
  const effectsState: MutableEffectsState = {
    waterScreenY: undefined,
    shield: 'none',
    invincible: false,
    shieldActionActive: false,
    facingLeft: false,
    playerScreenX: undefined,
    playerScreenY: undefined,
    bubbles: activeBubbles,
    countdownDigit: undefined,
    banner: 'none',
    tick: 0,
  };
  let hasActiveEffects = false;

  function emitStageObjectSprites(
    out: SpriteDefinition[],
    entry: StageObjectEntry,
    camX: number,
    camY: number,
    assets: Aiz1ObjectAssets,
  ): void {
    const sx = entry.x - camX;
    const sy = entry.y - camY;
    if (sx < -96 || sx > 416 || sy < -96 || sy > 320) {
      return;
    }

    if (entry.explosionTimer > 0) {
      const expIdx = Math.min(4, Math.floor((20 - entry.explosionTimer) / 4));
      appendMappedSprites(
        out,
        assets.explosion[expIdx],
        sx,
        sy,
        AIZ1_OBJECT_ART_TILES.EXPLOSION,
        0,
        true,
        false,
        false,
        80,
      );
      if (
        (entry.id === OBJECT_ID_BLOOMINATOR ||
          entry.id === OBJECT_ID_RHINOBOT ||
          entry.id === OBJECT_ID_MONKEY_DUDE ||
          entry.id === OBJECT_ID_CATERKILLER_JR) &&
        out.length < 80
      ) {
        out.push({
          x: sx - 4,
          y: sy - (20 - entry.explosionTimer) * 2 - 8,
          widthTiles: 2,
          heightTiles: 2,
          baseTileId: AIZ1_OBJECT_ART_TILES.ANIMALS_1,
          palette: 0,
          hflip: false,
          vflip: false,
          priority: true,
        });
      }
    }

    switch (entry.id) {
      case OBJECT_ID_MONITOR: {
        let frameIdx = 11;
        if (!entry.broken) {
          const iconIdx = monitorIconFrame(entry.subtype);
          const step = Math.floor(animTick / 2) % 6;
          frameIdx = step === 0 ? 0 : step === 3 ? 1 : iconIdx;
        }
        appendMappedSprites(
          out,
          assets.monitor[frameIdx],
          sx,
          sy,
          AIZ1_OBJECT_ART_TILES.MONITORS,
          0,
          false,
          entry.hflip,
          entry.vflip,
          80,
        );
        if (entry.broken && entry.animTimer > 0) {
          // Icon child: only the first piece of the frame, rising after the break (monitor-icon.md).
          const iconFrame = assets.monitor[monitorIconFrame(entry.subtype)];
          const iconPiece = iconFrame?.pieces[0];
          if (iconFrame !== undefined && iconPiece !== undefined) {
            const rise = monitorIconRise(MONITOR_BREAK_ANIM_FRAMES - entry.animTimer);
            appendMappedSprites(
              out,
              { ...iconFrame, pieces: [iconPiece] },
              sx,
              entry.vflip ? sy + rise : sy - rise,
              AIZ1_OBJECT_ART_TILES.MONITORS,
              0,
              true,
              entry.hflip,
              entry.vflip,
              80,
            );
          }
        }
        break;
      }
      case OBJECT_ID_SPRING: {
        const isYellow = (entry.subtype & 0x02) !== 0;
        const frames = isYellow ? assets.springYellow : assets.springRed;
        const visual = springVisual(entry.subtype, entry.animTimer, entry.vflip);
        const baseTile =
          visual.kind === 'horizontal'
            ? AIZ1_OBJECT_ART_TILES.SPIKES_SPRINGS + 0x20
            : visual.kind === 'diagonal'
              ? AIZ1_OBJECT_ART_TILES.DIAGONAL_SPRING
              : AIZ1_OBJECT_ART_TILES.SPIKES_SPRINGS + 0x10;
        appendMappedSprites(
          out,
          frames[visual.frameIdx],
          sx,
          sy,
          baseTile,
          0,
          false,
          entry.hflip,
          visual.vFlip,
          80,
        );
        break;
      }
      case OBJECT_ID_SPIKES: {
        const frameIdx = (entry.subtype >> 4) & 0x07;
        const baseTile =
          frameIdx < 4
            ? AIZ1_OBJECT_ART_TILES.SPIKES_SPRINGS + 8
            : AIZ1_OBJECT_ART_TILES.SPIKES_SPRINGS;
        appendMappedSprites(
          out,
          assets.spikes[frameIdx],
          sx,
          sy,
          baseTile,
          0,
          false,
          entry.hflip,
          entry.vflip,
          80,
        );
        break;
      }
      case OBJECT_ID_ROCK: {
        if (entry.broken) break;
        const frameIdx = (entry.subtype >> 4) & 0x07;
        appendMappedSprites(
          out,
          assets.rock[frameIdx],
          sx,
          sy,
          AIZ1_OBJECT_ART_TILES.AIZ_MISC_1,
          1,
          false,
          entry.hflip,
          entry.vflip,
          80,
        );
        break;
      }
      case OBJECT_ID_COLLAPSING_PLATFORM: {
        if (entry.broken) break;
        appendMappedSprites(
          out,
          assets.collapsingPlatform[entry.subtype & 0x03] ?? assets.collapsingPlatform[0],
          sx,
          sy,
          0x0001,
          2,
          false,
          entry.hflip,
          entry.vflip,
          80,
        );
        break;
      }
      case OBJECT_ID_FLOATING_PLATFORM: {
        appendMappedSprites(
          out,
          assets.floatingPlatform[0],
          sx,
          sy,
          AIZ1_OBJECT_ART_TILES.AIZ_FLOATING_PLATFORM,
          2,
          false,
          entry.hflip,
          entry.vflip,
          80,
        );
        break;
      }
      case OBJECT_ID_CORK_FLOOR: {
        if (entry.broken) break;
        appendMappedSprites(
          out,
          assets.corkFloor[0],
          sx,
          sy,
          0x0001,
          2,
          false,
          entry.hflip,
          entry.vflip,
          80,
        );
        break;
      }
      case OBJECT_ID_FALLING_LOG: {
        appendMappedSprites(
          out,
          assets.fallingLog[0],
          sx,
          sy,
          AIZ1_OBJECT_ART_TILES.AIZ_FALLING_LOG,
          2,
          false,
          entry.hflip,
          entry.vflip,
          80,
        );
        break;
      }
      case OBJECT_ID_STARPOST: {
        const frameIdx = entry.activated ? (((animTick >> 2) & 1) === 0 ? 1 : 4) : 0;
        appendMappedSprites(
          out,
          assets.starPost[frameIdx],
          sx,
          sy,
          AIZ1_OBJECT_ART_TILES.STARPOST + 8,
          0,
          false,
          entry.hflip,
          entry.vflip,
          80,
        );
        break;
      }
      case OBJECT_ID_AIZ1_TREE: {
        appendMappedSprites(
          out,
          assets.tree[0],
          sx,
          sy,
          0x0001,
          2,
          false,
          entry.hflip,
          entry.vflip,
          80,
        );
        break;
      }
      case OBJECT_ID_ZIPLINE_PEG: {
        appendMappedSprites(
          out,
          assets.ziplinePeg[0],
          sx,
          sy,
          AIZ1_OBJECT_ART_TILES.AIZ_SLIDE_ROPE,
          2,
          true,
          entry.hflip,
          entry.vflip,
          80,
        );
        break;
      }
      case OBJECT_ID_RIDE_VINE:
      case OBJECT_ID_GIANT_RIDE_VINE: {
        appendMappedSprites(
          out,
          assets.rideVine[0x21],
          sx,
          sy,
          AIZ1_OBJECT_ART_TILES.AIZ_SWING_VINE,
          0,
          false,
          false,
          false,
          80,
        );
        for (let seg = 1; seg <= 3; seg++) {
          appendMappedSprites(
            out,
            assets.rideVine[0],
            sx,
            sy + (seg << 4),
            AIZ1_OBJECT_ART_TILES.AIZ_SWING_VINE,
            0,
            false,
            false,
            false,
            80,
          );
        }
        appendMappedSprites(
          out,
          assets.rideVine[0x20],
          sx,
          sy + 64,
          AIZ1_OBJECT_ART_TILES.AIZ_SWING_VINE,
          0,
          false,
          false,
          false,
          80,
        );
        break;
      }
      case OBJECT_ID_BLOOMINATOR: {
        if (!entry.active) break;
        const frameIdx = entry.mappingFrame < assets.bloominator.length ? entry.mappingFrame : 0;
        appendMappedSprites(
          out,
          assets.bloominator[frameIdx],
          sx,
          sy,
          AIZ1_OBJECT_ART_TILES.BLOOMINATOR,
          1,
          false,
          entry.hflip,
          entry.vflip,
          80,
        );
        break;
      }
      case OBJECT_ID_RHINOBOT: {
        if (!entry.active) break;
        let frameIdx = entry.mappingFrame;
        if (frameIdx === 0 && (entry.routine === 2 || Math.abs(entry.xVel) > 0x0040)) {
          const stepDiv = entry.routine === 2 ? 2 : 4;
          frameIdx = Math.floor(animTick / stepDiv) & 1;
        }
        const rhinoFrame = assets.rhinobot[frameIdx] ?? assets.rhinobot[0];
        appendMappedSprites(
          out,
          rhinoFrame,
          sx,
          sy,
          AIZ1_OBJECT_ART_TILES.RHINOBOT,
          1,
          false,
          entry.dir > 0,
          entry.vflip,
          80,
        );
        break;
      }
      case OBJECT_ID_MONKEY_DUDE: {
        if (!entry.active) break;
        const frameIdx = entry.mappingFrame < assets.monkeyDude.length ? entry.mappingFrame : 0;
        appendMappedSprites(
          out,
          assets.monkeyDude[frameIdx],
          sx,
          sy,
          AIZ1_OBJECT_ART_TILES.MONKEY_DUDE,
          1,
          false,
          entry.hflip,
          entry.vflip,
          80,
        );
        break;
      }
      case OBJECT_ID_CATERKILLER_JR: {
        if (entry.active) {
          const headFrame = assets.bloominator[4];
          if (headFrame !== undefined && headFrame.pieces.length > 0) {
            appendMappedSprites(
              out,
              headFrame,
              sx,
              sy,
              AIZ1_OBJECT_ART_TILES.BLOOMINATOR,
              1,
              false,
              entry.dir > 0,
              entry.vflip,
              80,
            );
          } else {
            out.push({
              x: sx - 8,
              y: sy - 8,
              widthTiles: 2,
              heightTiles: 2,
              baseTileId: AIZ1_OBJECT_ART_TILES.AIZ_MISC_1,
              palette: 1,
              hflip: entry.dir > 0,
              vflip: entry.vflip,
              priority: false,
            });
          }
        }
        if (entry.childStart >= 0) {
          const segFrame = assets.bloominator[4];
          for (let s = 0; s < entry.childCount && out.length < 80; s++) {
            const segIdx = entry.childStart + s;
            if ((stageObjects.caterSegmentActive[segIdx] ?? 0) === 0) continue;
            if ((stageObjects.caterSegmentScattered[segIdx] ?? 0) !== 0 && (animTick & 1) === 1) {
              continue;
            }
            const segX = positionToPixel(stageObjects.caterSegmentXPos[segIdx] ?? 0) - camX;
            const segY = positionToPixel(stageObjects.caterSegmentYPos[segIdx] ?? 0) - camY;
            if (segX < -32 || segX > 352 || segY < -32 || segY > 256) continue;
            if (segFrame !== undefined && segFrame.pieces.length > 0) {
              appendMappedSprites(
                out,
                segFrame,
                segX,
                segY,
                AIZ1_OBJECT_ART_TILES.BLOOMINATOR,
                1,
                false,
                false,
                false,
                80,
              );
            } else {
              out.push({
                x: segX - 4,
                y: segY - 4,
                widthTiles: 1,
                heightTiles: 1,
                baseTileId: AIZ1_OBJECT_ART_TILES.AIZ_MISC_1,
                palette: 1,
                hflip: false,
                vflip: false,
                priority: false,
              });
            }
          }
        }
        break;
      }
      default:
        break;
    }
  }

  function selectSonicFrame(facingLeft: boolean): {
    readonly frame: SonicSpriteFrame;
    readonly hFlip: boolean;
    readonly vFlip: boolean;
  } | undefined {
    if (sonicAnims === undefined) return undefined;

    const stand = sonicAnims.stand;
    const statusFlags = coreState.playerStatus(0);
    const inAir = (statusFlags & STATUS_IN_AIR) !== 0;
    const rolling = (statusFlags & STATUS_ROLLING) !== 0;
    const pushing = (statusFlags & STATUS_PUSHING) !== 0;
    const spinDash = coreState.playerSpinDashFlag(0) !== 0;
    const gVel = coreState.playerGroundVel(0);
    const absGVel = Math.abs(gVel);

    const routine = coreState.playerRoutine(0);
    const anim = coreState.playerAnim(0);
    if (routine === 8 || anim === 0x17) {
      idleFrames = 0;
      crouchLookFrames = 0;
      sonicAnimAcc.mode = 'drown';
      return { frame: sonicAnims.drown, hFlip: facingLeft, vFlip: false };
    }
    if (routine === 6 || anim === 0x0b) {
      idleFrames = 0;
      crouchLookFrames = 0;
      sonicAnimAcc.mode = 'death';
      return { frame: sonicAnims.death, hFlip: facingLeft, vFlip: false };
    }
    if ((routine === 4 || anim === 0x1a || anim === 0x1b) && sonicAnims.hurt.length > 0) {
      idleFrames = 0;
      crouchLookFrames = 0;
      const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'hurt', sonicAnims.hurt.length, 9);
      return { frame: sonicAnims.hurt[idx] ?? stand, hFlip: facingLeft, vFlip: false };
    }
    if (anim === 0x15) {
      idleFrames = 0;
      crouchLookFrames = 0;
      sonicAnimAcc.mode = 'breathe';
      return { frame: sonicAnims.breathe, hFlip: facingLeft, vFlip: false };
    }
    if (inAir && !rolling && anim === 0x10 && coreState.playerYVel(0) < 0 && sonicAnims.spring.length > 0) {
      idleFrames = 0;
      crouchLookFrames = 0;
      const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'spring', sonicAnims.spring.length, 4);
      return { frame: sonicAnims.spring[idx] ?? stand, hFlip: facingLeft, vFlip: false };
    }

    // Spin dash charging ($86..$8B)
    if (spinDash && sonicAnims.spindash.length > 0) {
      idleFrames = 0;
      crouchLookFrames = 0;
      const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'spindash', sonicAnims.spindash.length, 0);
      return { frame: sonicAnims.spindash[idx] ?? stand, hFlip: facingLeft, vFlip: false };
    }

    // Airborne or rolling ($96..$9A) with incremental speed-based timer
    if (rolling || (inAir && (statusFlags & STATUS_ROLL_JUMP) !== 0)) {
      idleFrames = 0;
      crouchLookFrames = 0;
      if (sonicAnims.roll.length > 0) {
        const rollTimer = Math.max(0, Math.floor((0x0400 - absGVel) / 0x0100));
        const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'roll', sonicAnims.roll.length, rollTimer);
        return { frame: sonicAnims.roll[idx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
    }
    if (inAir) {
      idleFrames = 0;
      crouchLookFrames = 0;
      if (sonicAnims.walk.length > 0) {
        const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'air', sonicAnims.walk.length, 3);
        return { frame: sonicAnims.walk[idx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
    }

    // Pushing wall ($B6..$B9)
    if (pushing && sonicAnims.push.length > 0) {
      idleFrames = 0;
      crouchLookFrames = 0;
      const pushTimer = Math.max(0, Math.floor((0x0800 - absGVel) / 0x0040));
      const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'push', sonicAnims.push.length, pushTimer);
      return { frame: sonicAnims.push[idx] ?? stand, hFlip: facingLeft, vFlip: false };
    }

    // On ground stationary
    if (absGVel === 0) {
      if ((activeInputMask & PAD_DOWN) !== 0 && sonicAnims.duck.length > 0) {
        idleFrames = 0;
        sonicAnimAcc.mode = 'duck';
        const frameIdx = crouchLookFrames < 6 ? 0 : Math.min(1, sonicAnims.duck.length - 1);
        crouchLookFrames += 1;
        return { frame: sonicAnims.duck[frameIdx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
      if ((activeInputMask & PAD_UP) !== 0 && sonicAnims.lookUp.length > 0) {
        idleFrames = 0;
        sonicAnimAcc.mode = 'lookup';
        const frameIdx = crouchLookFrames < 6 ? 0 : Math.min(1, sonicAnims.lookUp.length - 1);
        crouchLookFrames += 1;
        return { frame: sonicAnims.lookUp[frameIdx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
      crouchLookFrames = 0;
      idleFrames++;
      // After 300 frames (~5s) idle, play WAIT animation ($BB..$BE) matching AniSonic05
      if (idleFrames >= 300 && sonicAnims.wait.length > 0) {
        sonicAnimAcc.mode = 'wait';
        const step = Math.floor((idleFrames - 300) / 6);
        const waitIdx =
          step < 3 ? step : 3 + ((step - 3) % Math.max(1, sonicAnims.wait.length - 3));
        return { frame: sonicAnims.wait[waitIdx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
      sonicAnimAcc.mode = 'stand';
      return { frame: stand, hFlip: facingLeft, vFlip: false };
    }

    idleFrames = 0;
    crouchLookFrames = 0;

    // Skidding: fast opposite direction held ($9D..$A0) matching SKID_THRESHOLD = $0400
    if (
      coreState.playerAnim(0) === 4 ||
      (gVel >= 0x0400 && (activeInputMask & PAD_LEFT) !== 0) ||
      (gVel <= -0x0400 && (activeInputMask & PAD_RIGHT) !== 0)
    ) {
      if (sonicAnims.skid.length > 0) {
        const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'skid', sonicAnims.skid.length, 3);
        return { frame: sonicAnims.skid[idx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
    }

    // Slope orientation (Sonic_Ani_Slope, docs/specs/player/sprites.md:219-231)
    const slope = computeSlopeRenderOrientation(coreState.playerAngle(0), facingLeft);
    const speedTimer = Math.max(0, Math.floor((0x0800 - absGVel) / 0x0100));

    // Running (ground velocity >= 6.0 px/frame, RUN_BANKS[slopeBank])
    if (absGVel >= 0x0600) {
      const runBank = sonicAnims.runBanks[slope.slopeBank] ?? sonicAnims.run;
      if (runBank.length > 0) {
        const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'run', runBank.length, speedTimer);
        return { frame: runBank[idx] ?? stand, hFlip: slope.hFlip, vFlip: slope.vFlip };
      }
    }

    // Walking (WALK_BANKS[slopeBank])
    const walkBank = sonicAnims.walkBanks[slope.slopeBank] ?? sonicAnims.walk;
    if (walkBank.length > 0) {
      const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'walk', walkBank.length, speedTimer);
      return { frame: walkBank[idx] ?? stand, hFlip: slope.hFlip, vFlip: slope.vFlip };
    }

    return { frame: stand, hFlip: facingLeft, vFlip: false };
  }

  function stepSimulation(): void {
    animTick = (animTick + 1) & 0xffff;

    if (aiz1Level !== undefined) {
      const prevSpinDashFlag = coreState.playerSpinDashFlag(0);
      const prevSpinDashCounter = coreState.playerSpinDashCounter(0);
      const prevJumping = coreState.playerJumping(0);
      const prevAnim = coreState.playerAnim(0);
      const prevDoubleJumpFlag = coreState.playerDoubleJumpFlag(0);
      const prevInstaTimer = coreState.instaShieldTimer;
      const prevRoutine = coreState.playerRoutine(0);
      const prevRingCount = coreState.ringCount;
      const prevLifeCount = coreState.lifeCount;
      const prevWaterEntered = coreState.waterEnteredCounter;
      const prevAirLeft = coreState.playerAirLeft(0);
      const prevYVel = coreState.playerYVel(0);
      const prevRingSfx = ringManager.sfxRingCount;
      const prevObjRingSfx = stageObjects.ringSfxCount;
      const prevSpringSfx = stageObjects.springSfxCount;
      const prevPopSfx = stageObjects.popSfxCount;
      const prevBubbleSfx = stageObjects.bubbleSfxCount;

      // Step authentic physics and collision via src/core/player/modes.ts
      stepPlayerFrame(coreState, activeInputMask, aiz1Level, 0, cameraHistory);

      // Step authentic path swap triggers (docs/specs/objects/path-swap.md)
      for (let i = 0; i < pathSwaps.length; i++) {
        const ps = pathSwaps[i];
        if (ps !== undefined) {
          stepPathSwap(ps, coreState, 0, coreState.cameraXPos);
        }
      }

      const camX = coreState.cameraXPos;
      const camY = coreState.cameraYPos;

      // Step rings and stage/scenery objects
      loadRings(ringManager, aiz1Level.rings, camX);
      testRingCollisions(ringManager, aiz1Level.rings, coreState, 0);
      stepAttractedRings(ringManager, coreState, 0);
      stepBouncingRings(ringManager, coreState, aiz1Level, 0);
      stepStageObjects(stageObjects, coreState, camX, camY, animTick, 0, ringManager, aiz1Level);

      if (coreState.restartLevelFlag !== 0 && coreState.lifeCount > 0) {
        respawnPlayerAtCheckpoint(coreState, 0, aiz1Level.cameraLimits);
        cameraHistory = createCameraHistoryState(coreState.savedXPos, coreState.savedYPos);
        initObjectsAndRings();
      }

      // Step authentic animated tiles (palm tree foliage and waterfall, docs/specs/level/animated-tiles.md)
      const animatedUpdated = aiz1Level.updateAnimatedTiles(2, false);
      if (animatedUpdated) {
        const startByte = AIZ1_ANIMATED_TILES_LEFT_TILE * 64;
        const endByte = (AIZ1_ANIMATED_TILES_LEFT_TILE + AIZ1_ANIMATED_TILES_TOTAL_COUNT) * 64;
        combinedTiles.set(aiz1Level.tiles.subarray(startByte, endByte), startByte);
      }

      // Step authentic SMPS background music sequencer and trigger SFX
      bgmPlayer?.stepFrame();
      if ((coreState.playerStatusSecondary(0) & STATUS2_SPEED_SHOES) !== 0 && (animTick & 3) === 0) {
        bgmPlayer?.stepFrame();
      }
      if (ringManager.sfxRingCount > prevRingSfx || stageObjects.ringSfxCount > prevObjRingSfx) {
        bgmPlayer?.playRingSfx((ringManager.sfxRingChannel & 1) === 1);
      }
      const nextSpinDashFlag = coreState.playerSpinDashFlag(0);
      const nextSpinDashCounter = coreState.playerSpinDashCounter(0);
      if (
        nextSpinDashFlag !== 0 &&
        (prevSpinDashFlag === 0 || nextSpinDashCounter > prevSpinDashCounter)
      ) {
        bgmPlayer?.playSpinDashSfx(nextSpinDashCounter);
      } else if (prevSpinDashFlag !== 0 && nextSpinDashFlag === 0 && coreState.playerRoutine(0) < 4) {
        bgmPlayer?.sfx_Release();
      }
      if (prevJumping === 0 && coreState.playerJumping(0) === 1) {
        bgmPlayer?.sfx_Jump();
      }
      if (prevAnim !== 4 && coreState.playerAnim(0) === 4) {
        bgmPlayer?.sfx_Skid();
      }
      if (stageObjects.springSfxCount > prevSpringSfx) {
        bgmPlayer?.playSpringSfx();
      }
      if (stageObjects.popSfxCount > prevPopSfx) {
        bgmPlayer?.playPopSfx();
      }
      if (stageObjects.bubbleSfxCount > prevBubbleSfx) {
        bgmPlayer?.playBreatheSfx();
      }

      const nextStatus2 = coreState.playerStatusSecondary(0);
      const nextDoubleJumpFlag = coreState.playerDoubleJumpFlag(0);
      if (prevDoubleJumpFlag === 0 && nextDoubleJumpFlag === 1) {
        if ((nextStatus2 & STATUS2_FIRE_SHIELD) !== 0) {
          bgmPlayer?.playFireDashSfx();
        } else if ((nextStatus2 & STATUS2_LIGHTNING_SHIELD) !== 0) {
          bgmPlayer?.playLightningJumpSfx();
        } else if ((nextStatus2 & STATUS2_BUBBLE_SHIELD) !== 0) {
          bgmPlayer?.playBubbleBounceSfx();
        }
      }
      if (prevInstaTimer === 0 && coreState.instaShieldTimer > 0) {
        bgmPlayer?.playInstaShieldSfx();
      }
      if (
        (nextStatus2 & STATUS2_BUBBLE_SHIELD) !== 0 &&
        prevDoubleJumpFlag === 1 &&
        nextDoubleJumpFlag === 0 &&
        coreState.playerJumping(0) === 1 &&
        prevYVel > 0 &&
        coreState.playerYVel(0) < 0
      ) {
        bgmPlayer?.playBubbleBounceSfx();
      }

      const nextRoutine = coreState.playerRoutine(0);
      if (prevRoutine < 4 && nextRoutine === 4) {
        if (prevRingCount > 0 && coreState.ringCount === 0) {
          bgmPlayer?.playRingLossSfx();
        } else {
          bgmPlayer?.playHurtSfx();
        }
      } else if (prevRoutine < 6 && nextRoutine === 6) {
        bgmPlayer?.playDeathSfx();
      } else if (prevRoutine < 8 && nextRoutine === 8 && (coreState.deathSfxKind === 3 || coreState.drownSubPhase === 1)) {
        bgmPlayer?.playDrownSfx();
      }

      if (coreState.waterEnteredCounter !== prevWaterEntered) {
        bgmPlayer?.playSplashSfx();
      }
      const nextAirLeft = coreState.playerAirLeft(0);
      if (nextAirLeft < prevAirLeft && (nextAirLeft === 25 || nextAirLeft === 20 || nextAirLeft === 15)) {
        bgmPlayer?.playAirDingSfx();
      }
      if (coreState.lifeCount > prevLifeCount) {
        bgmPlayer?.playExtraLifeJingle();
      }

      const playerPixelX = positionToPixel(coreState.playerXPos(0));
      const playerPixelY = positionToPixel(coreState.playerYPos(0));
      const facingLeft = (coreState.playerStatus(0) & STATUS_FACING_LEFT) !== 0;

      // Update Foreground (Plane A) and Background (Plane B)
      aiz1Level.populatePlaneWindow(planeA, camX, camY, 'fg');

      // AIZ1 Jungle background positioning (docs/specs/level/layout.md:157-185):
      // camY_BG = camY >> 1, and camX_BG relative to jungle start (0x1300) with wrap
      const camY_BG = camY >> 1;
      const camX_BG = camX >= 0x1300 ? (((camX - 0x1300) * 7) >> 4) : 0;
      aiz1Level.populatePlaneWindow(planeB, camX_BG, camY_BG, 'bg');
      for (let y = 0; y < planeB.hscroll.length; y++) {
        const worldY_BG = camY_BG + y;
        if (worldY_BG < 0x0100) {
          planeB.hscroll[y] = (planeB.hscroll[y] ?? 0) - (((animTick >> 2) + (y >> 3)) & 0x1ff);
        } else if (worldY_BG < 0x0180) {
          planeB.hscroll[y] = (planeB.hscroll[y] ?? 0) + ((camX_BG >> 2) & 0x1ff);
        }
      }

      // Update real-time metrics and classic Sonic 3 HUD
      updateHud(playerPixelX, playerPixelY, camX, camY);

      // Assemble scene sprites in strict hardware priority order (max 80 pieces):
      // 1. Foreground plants -> 2. Sonic -> 3. Stage objects -> 4. Rings
      const sprites: SpriteDefinition[] = [];

      if (objectAssets !== undefined) {
        for (let i = 0; i < stageObjects.entries.length; i++) {
          const entry = stageObjects.entries[i];
          if (entry === undefined || entry.id !== OBJECT_ID_FOREGROUND_PLANT) continue;
          const sx = entry.x - camX;
          const sy = entry.y - camY;
          if (sx < -64 || sx > 384 || sy < -80 || sy > 304) continue;
          appendMappedSprites(
            sprites,
            objectAssets.foregroundPlant[entry.subtype & 1],
            sx,
            sy,
            AIZ1_OBJECT_ART_TILES.AIZ_MISC_1,
            2,
            true,
            entry.hflip,
            entry.vflip,
            48,
          );
          if (sprites.length >= 48) break;
        }
      }

      const invulnBlinkHidden =
        coreState.playerInvulnerabilityTimer(0) > 0 &&
        ((coreState.playerInvulnerabilityTimer(0) >> 2) & 1) === 1;
      const active = selectSonicFrame(facingLeft);
      if (active !== undefined && !invulnBlinkHidden) {
        combinedTiles.set(active.frame.tiles, SONIC_BASE_TILE * 64);
        const sonicSprites = buildSonicSprites(
          active.frame,
          playerPixelX - camX,
          playerPixelY - camY,
          active.hFlip,
          SONIC_BASE_TILE,
          active.vFlip,
          (coreState.playerArtTile(0) & 0x8000) !== 0,
        );
        for (let i = 0; i < sonicSprites.length && sprites.length < 80; i++) {
          const sp = sonicSprites[i];
          if (sp !== undefined) sprites.push(sp);
        }
      }

      if (objectAssets !== undefined) {
        for (let i = 0; i < stageObjects.entries.length && sprites.length < 80; i++) {
          const entry = stageObjects.entries[i];
          if (entry === undefined || entry.id === OBJECT_ID_FOREGROUND_PLANT) continue;
          emitStageObjectSprites(sprites, entry, camX, camY, objectAssets);
        }

        const ringSpinFrame = (animTick >> 3) & 3;
        for (
          let r = ringManager.ringStartIndex;
          r < ringManager.ringEndIndex && sprites.length < 80;
          r++
        ) {
          if ((ringManager.ringStatusTable[r] ?? 0) !== RING_STATUS_UNCOLLECTED) continue;
          const ring = aiz1Level.rings[r];
          if (ring === undefined || (ring.x === 0 && ring.y === 0)) continue;
          appendMappedSprites(
            sprites,
            objectAssets.ring[ringSpinFrame],
            ring.x - camX,
            ring.y - camY,
            AIZ1_OBJECT_ART_TILES.RING,
            1,
            false,
            false,
            false,
            80,
          );
        }

        for (let c = 0; c < ringManager.consumptionCount && sprites.length < 80; c++) {
          const ringIdx = ringManager.consumptionRingIndex[c] ?? -1;
          if (ringIdx < 0) continue;
          const ring = aiz1Level.rings[ringIdx];
          if (ring === undefined) continue;
          const step = ringManager.consumptionStep[c] ?? 0;
          appendMappedSprites(
            sprites,
            objectAssets.ring[4 + (step & 3)],
            ring.x - camX,
            ring.y - camY,
            AIZ1_OBJECT_ART_TILES.RING,
            1,
            false,
            false,
            false,
            80,
          );
        }

        if (ringManager.attractedCount > 0) {
          for (let a = 0; a < MAX_ATTRACTED_RINGS && sprites.length < 80; a++) {
            if ((ringManager.attractedActive[a] ?? 0) === 0) continue;
            const ax = positionToPixel(ringManager.attractedXPos[a] ?? 0);
            const ay = positionToPixel(ringManager.attractedYPos[a] ?? 0);
            appendMappedSprites(
              sprites,
              objectAssets.ring[ringSpinFrame],
              ax - camX,
              ay - camY,
              AIZ1_OBJECT_ART_TILES.RING,
              1,
              false,
              false,
              false,
              80,
            );
          }
        }

        if (ringManager.bouncingCount > 0) {
          const bounceBlinkHidden =
            ringManager.ringSpillAnimCounter < 64 && ((ringManager.ringSpillAnimCounter >> 2) & 1) === 1;
          if (!bounceBlinkHidden) {
            const bounceFrame = ringManager.ringSpillAnimFrame & 3;
            for (let b = 0; b < MAX_BOUNCING_RINGS && sprites.length < 80; b++) {
              if ((ringManager.bouncingActive[b] ?? 0) === 0) continue;
              const bx = positionToPixel(ringManager.bouncingXPos[b] ?? 0);
              const by = positionToPixel(ringManager.bouncingYPos[b] ?? 0);
              appendMappedSprites(
                sprites,
                objectAssets.ring[bounceFrame],
                bx - camX,
                by - camY,
                AIZ1_OBJECT_ART_TILES.RING,
                1,
                false,
                false,
                false,
                80,
              );
            }
          }
        }

        if (stageObjects.projectileCount > 0) {
          for (let p = 0; p < MAX_STAGE_PROJECTILES && sprites.length < 80; p++) {
            if ((stageObjects.projectileActive[p] ?? 0) === 0) continue;
            const px = positionToPixel(stageObjects.projectileXPos[p] ?? 0) - camX;
            const py = positionToPixel(stageObjects.projectileYPos[p] ?? 0) - camY;
            if (px < -16 || px > 336 || py < -16 || py > 240) continue;
            const kind = stageObjects.projectileKind[p] ?? 0;
            if (kind === 1) {
              const sporeFrame = objectAssets.bloominator[4];
              if (sporeFrame !== undefined && sporeFrame.pieces.length > 0) {
                appendMappedSprites(
                  sprites,
                  sporeFrame,
                  px,
                  py,
                  AIZ1_OBJECT_ART_TILES.BLOOMINATOR,
                  1,
                  false,
                  false,
                  false,
                  80,
                );
                continue;
              }
            } else if (kind === 2) {
              const coconutFrame = objectAssets.monkeyDude[5] ?? objectAssets.monkeyDude[4];
              if (coconutFrame !== undefined && coconutFrame.pieces.length > 0) {
                appendMappedSprites(
                  sprites,
                  coconutFrame,
                  px,
                  py,
                  AIZ1_OBJECT_ART_TILES.MONKEY_DUDE,
                  1,
                  false,
                  false,
                  false,
                  80,
                );
                continue;
              }
            }
            sprites.push({
              x: px - 4,
              y: py - 4,
              widthTiles: 1,
              heightTiles: 1,
              baseTileId: AIZ1_OBJECT_ART_TILES.AIZ_MISC_1,
              palette: 1,
              hflip: false,
              vflip: false,
              priority: false,
            });
          }
        }
      }

      // Populate pre-allocated overlay state for water, shields, bubbles, drowning countdown, and banners
      activeBubbles.length = 0;
      if (stageObjects.bubbleCount > 0) {
        for (let b = 0; b < MAX_STAGE_BUBBLES; b++) {
          if ((stageObjects.bubbleActive[b] ?? 0) === 0) continue;
          const slotBubble = bubblePool[b];
          if (slotBubble === undefined) continue;
          const subtype = stageObjects.bubbleSubtype[b] ?? 0;
          const breathable = (stageObjects.bubbleBreathable[b] ?? 0) !== 0;
          slotBubble.x = positionToPixel(stageObjects.bubbleXPos[b] ?? 0) - camX;
          slotBubble.y = positionToPixel(stageObjects.bubbleYPos[b] ?? 0) - camY;
          slotBubble.breathable = breathable;
          slotBubble.radius = breathable ? 6 : subtype === 1 ? 4 : 2;
          activeBubbles.push(slotBubble);
        }
      }

      let activeShield: ShieldEffectKind = 'none';
      if ((nextStatus2 & STATUS2_FIRE_SHIELD) !== 0) {
        activeShield = 'fire';
      } else if ((nextStatus2 & STATUS2_LIGHTNING_SHIELD) !== 0) {
        activeShield = 'lightning';
      } else if ((nextStatus2 & STATUS2_BUBBLE_SHIELD) !== 0) {
        activeShield = 'bubble';
      } else if (coreState.instaShieldTimer > 0) {
        activeShield = 'insta';
      }

      const drownDigit = coreState.drownCountdownNumber;
      effectsState.waterScreenY = coreState.waterLevel > 0 ? coreState.waterLevel - camY : undefined;
      effectsState.shield = activeShield;
      effectsState.invincible = (nextStatus2 & STATUS2_INVINCIBLE) !== 0;
      effectsState.shieldActionActive =
        activeShield === 'insta'
          ? coreState.instaShieldTimer > 0
          : activeShield !== 'none' && nextDoubleJumpFlag === 1;
      effectsState.facingLeft = facingLeft;
      effectsState.playerScreenX = playerPixelX - camX;
      effectsState.playerScreenY = playerPixelY - camY;
      effectsState.countdownDigit = drownDigit >= 0 && drownDigit <= 5 ? drownDigit : undefined;
      effectsState.banner =
        nextRoutine === 8 && coreState.lifeCount === 0
          ? 'game-over'
          : nextRoutine === 8 && coreState.lifeCount > 0 && coreState.routineTimer <= 60
            ? 'respawn'
            : 'none';
      effectsState.tick = animTick;
      hasActiveEffects = true;

      scene = {
        tiles: combinedTiles,
        palette: aiz1Level.palette,
        planeA,
        planeB,
        sprites,
        backgroundColorIndex: 32, // VDP Reg $8720: Line 2 Color 0 backdrop
        spriteLimits: true,
      };
    } else {
      // Fallback synthetic scene loop
      stepPlayerFrame(coreState, activeInputMask, undefined, 0);
      const playerPixelX = positionToPixel(coreState.playerXPos(0));
      const playerPixelY = positionToPixel(coreState.playerYPos(0));
      const camX = playerPixelX - 152;
      const facingLeft = (coreState.playerStatus(0) & STATUS_FACING_LEFT) !== 0;

      for (let y = 0; y < 224; y++) {
        planeA.hscroll[y] = -camX;
        planeB.hscroll[y] = (-(camX >> 2) + ((y >> 2) & 0x7f));
      }

      updateHud(playerPixelX, playerPixelY, camX, 0);
      hasActiveEffects = false;

      const syntheticSprites: SpriteDefinition[] = [
        {
          x: 152,
          y: playerPixelY,
          widthTiles: 1,
          heightTiles: 1,
          baseTileId: 4,
          palette: 1,
          hflip: facingLeft,
          vflip: false,
          priority: true,
        },
      ];

      scene = {
        tiles: levelTiles,
        palette: new Uint16Array(64),
        planeA,
        planeB,
        sprites: syntheticSprites,
        backgroundColorIndex: 0,
        spriteLimits: true,
      };
    }
  }

  // Fixed 59.922743 Hz accumulator loop (ADR-0024 D-L1)
  function tick(timestamp: DOMHighResTimeStamp): void {
    if (!gameRunning || presenter === undefined) return;

    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      readGamepadInput(navigator.getGamepads(), gamepadInput);
      if (gamepadInput.startPressed && !prevGamepadStartPressed) {
        togglePause?.();
      }
      prevGamepadStartPressed = gamepadInput.startPressed;
    } else {
      gamepadInput.padMask = 0;
      gamepadInput.startPressed = false;
      prevGamepadStartPressed = false;
    }
    activeInputMask = sanitizeSocd(padMask | gamepadInput.padMask);

    if (isPaused) {
      lastTimestamp = timestamp;
      accumulator = 0;
      rafId = requestAnimationFrame(tick);
      return;
    }

    if (lastTimestamp === undefined) {
      lastTimestamp = timestamp;
    }
    let delta = timestamp - lastTimestamp;
    lastTimestamp = timestamp;

    if (delta > FRAME_DURATION_MS * MAX_CATCHUP_STEPS) {
      delta = FRAME_DURATION_MS * MAX_CATCHUP_STEPS;
    }

    accumulator += delta;
    let stepped = false;

    while (accumulator >= FRAME_DURATION_MS) {
      stepSimulation();
      accumulator -= FRAME_DURATION_MS;
      stepped = true;
    }

    if (stepped) {
      presenter.present(scene, hasActiveEffects ? effectsState : undefined);
    }

    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);
}

if (startButton !== null) {
  startButton.addEventListener('click', startGame);
}
