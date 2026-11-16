import { AIZ1_MUSIC_BANK_SIZE, AIZ1_MUSIC_ROM_OFFSET } from '../src/audio/index.ts';
import { positionToPixel } from '../src/core/fixed/index.ts';
import type { PlaneDefinition, SceneFrame, SpriteDefinition } from '../src/core/frame/scene.ts';
import {
  PATH_SWAP_OBJECT_ID,
  createPathSwap,
  stepPathSwap,
  type PathSwapState,
} from '../src/core/objects/index.ts';
import { initPlayerState, stepPlayerFrame } from '../src/core/player/modes.ts';
import { CoreState } from '../src/core/state/core-state.ts';
import {
  PAD_BUTTON_A,
  PAD_BUTTON_B,
  PAD_BUTTON_C,
  PAD_DOWN,
  PAD_LEFT,
  PAD_RIGHT,
  PAD_START,
  PAD_UP,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
} from '../src/core/state/types.ts';
import { loadAngelIslandAct1, type AngelIslandAct1Level } from '../src/original/level.ts';
import {
  AIZ1_ANIMATED_TILES_LEFT_TILE,
  AIZ1_ANIMATED_TILES_TOTAL_COUNT,
} from '../src/original/animated-tiles.ts';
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
import { loadRom, verifyRomBytes } from './rom/load.ts';
import { CanvasPresenter } from './video/canvas.ts';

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
    canvas?.focus();
  });
}

// Game simulation loop state
let gameRunning = false;
let rafId: number | undefined;
let padMask = 0;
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
  padMask = 0;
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
    padMask = 0;
    lastTimestamp = undefined;
    accumulator = 0;
    bgmPlayer?.setPaused(true);
  } else if (gameRunning && !isPaused) {
    bgmPlayer?.setPaused(false);
  }
});
window.addEventListener('blur', () => {
  padMask = 0;
});

const KEY_MAP: Readonly<Record<string, number>> = {
  ArrowUp: PAD_UP,
  KeyW: PAD_UP,
  ArrowDown: PAD_DOWN,
  KeyS: PAD_DOWN,
  ArrowLeft: PAD_LEFT,
  KeyA: PAD_LEFT,
  ArrowRight: PAD_RIGHT,
  KeyD: PAD_RIGHT,
  Space: PAD_BUTTON_A,
  KeyZ: PAD_BUTTON_A,
  KeyX: PAD_BUTTON_B,
  KeyC: PAD_BUTTON_C,
  Enter: PAD_START,
};

window.addEventListener('keydown', (event) => {
  const bit = KEY_MAP[event.code];
  if (bit !== undefined) {
    padMask |= bit;
    if (gameRunning) event.preventDefault();
  } else if (gameRunning && (event.code === 'Space' || event.key === ' ' || event.key.startsWith('Arrow'))) {
    event.preventDefault();
  }
});

window.addEventListener('keyup', (event) => {
  const bit = KEY_MAP[event.code];
  if (bit !== undefined) {
    padMask &= ~bit;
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

  let pathSwaps: PathSwapState[] = [];
  function initPathSwaps(): void {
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
  initPathSwaps();
  bgmPlayer?.start();

  let animTick = 0;
  let idleFrames = 0;
  let crouchLookFrames = 0;

  restartGame = () => {
    if (!gameRunning) return;
    initPlayerState(
      coreState,
      0,
      startX,
      startY,
      aiz1Level !== undefined ? aiz1Level.cameraLimits : undefined,
    );
    initPathSwaps();
    idleFrames = 0;
    crouchLookFrames = 0;
    bgmPlayer?.restart();
    bgmPlayer?.setPaused(false);
    accumulator = 0;
    lastTimestamp = undefined;
    isPaused = false;
    if (pauseButton !== null) pauseButton.textContent = '⏸ Pausar';
    canvas?.focus();
  };

  togglePause = () => {
    if (!gameRunning) return;
    isPaused = !isPaused;
    bgmPlayer?.setPaused(isPaused);
    if (isPaused) {
      if (pauseButton !== null) pauseButton.textContent = '▶ Continuar';
    } else {
      lastTimestamp = undefined;
      accumulator = 0;
      if (pauseButton !== null) pauseButton.textContent = '⏸ Pausar';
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

  // Combined tile buffer: level tiles + space for active Sonic sprite tiles (up to 32 tiles)
  const levelTiles = aiz1Level !== undefined ? aiz1Level.tiles : new Uint8Array(64 * 64);
  const SONIC_BASE_TILE = levelTiles.length >> 6;
  const combinedTiles = new Uint8Array(levelTiles.length + (32 * 64));
  combinedTiles.set(levelTiles, 0);

  let scene: SceneFrame;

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

    // Spin dash charging ($86..$8B)
    if (spinDash && sonicAnims.spindash.length > 0) {
      idleFrames = 0;
      crouchLookFrames = 0;
      const idx = animTick % sonicAnims.spindash.length;
      return { frame: sonicAnims.spindash[idx] ?? stand, hFlip: facingLeft, vFlip: false };
    }

    // Airborne or rolling ($96..$9A)
    if (rolling || (inAir && (statusFlags & STATUS_ROLL_JUMP) !== 0)) {
      idleFrames = 0;
      crouchLookFrames = 0;
      if (sonicAnims.roll.length > 0) {
        const idx = Math.floor(animTick / 2) % sonicAnims.roll.length;
        return { frame: sonicAnims.roll[idx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
    }
    if (inAir) {
      idleFrames = 0;
      crouchLookFrames = 0;
      if (sonicAnims.walk.length > 0) {
        const idx = Math.floor(animTick / 4) % sonicAnims.walk.length;
        return { frame: sonicAnims.walk[idx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
    }

    // Pushing wall ($B6..$B9)
    if (pushing && sonicAnims.push.length > 0) {
      idleFrames = 0;
      crouchLookFrames = 0;
      const idx = Math.floor(animTick / 8) % sonicAnims.push.length;
      return { frame: sonicAnims.push[idx] ?? stand, hFlip: facingLeft, vFlip: false };
    }

    // On ground stationary
    if (absGVel === 0) {
      if ((padMask & PAD_DOWN) !== 0 && sonicAnims.duck.length > 0) {
        idleFrames = 0;
        const frameIdx = crouchLookFrames < 6 ? 0 : Math.min(1, sonicAnims.duck.length - 1);
        crouchLookFrames += 1;
        return { frame: sonicAnims.duck[frameIdx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
      if ((padMask & PAD_UP) !== 0 && sonicAnims.lookUp.length > 0) {
        idleFrames = 0;
        const frameIdx = crouchLookFrames < 6 ? 0 : Math.min(1, sonicAnims.lookUp.length - 1);
        crouchLookFrames += 1;
        return { frame: sonicAnims.lookUp[frameIdx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
      crouchLookFrames = 0;
      idleFrames++;
      // After 300 frames (~5s) idle, play WAIT animation ($BB..$BE) matching AniSonic05
      if (idleFrames >= 300 && sonicAnims.wait.length > 0) {
        const step = Math.floor((idleFrames - 300) / 6);
        const waitIdx =
          step < 3 ? step : 3 + ((step - 3) % Math.max(1, sonicAnims.wait.length - 3));
        return { frame: sonicAnims.wait[waitIdx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
      return { frame: stand, hFlip: facingLeft, vFlip: false };
    }

    idleFrames = 0;
    crouchLookFrames = 0;

    // Skidding: fast opposite direction held ($9D..$A0)
    if (
      (gVel > 0x0180 && (padMask & PAD_LEFT) !== 0) ||
      (gVel < -0x0180 && (padMask & PAD_RIGHT) !== 0)
    ) {
      if (sonicAnims.skid.length > 0) {
        const idx = Math.floor(animTick / 3) % sonicAnims.skid.length;
        return { frame: sonicAnims.skid[idx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
    }

    // Slope orientation (Sonic_Ani_Slope, docs/specs/player/sprites.md:219-231)
    const slope = computeSlopeRenderOrientation(coreState.playerAngle(0), facingLeft);

    // Running (ground velocity >= 6.0 px/frame, RUN_BANKS[slopeBank])
    if (absGVel >= 0x0600) {
      const runBank = sonicAnims.runBanks[slope.slopeBank] ?? sonicAnims.run;
      if (runBank.length > 0) {
        const rate = Math.max(1, Math.floor((0x0800 - absGVel) / 0x0100));
        const idx = Math.floor(animTick / rate) % runBank.length;
        return { frame: runBank[idx] ?? stand, hFlip: slope.hFlip, vFlip: slope.vFlip };
      }
    }

    // Walking (WALK_BANKS[slopeBank])
    const walkBank = sonicAnims.walkBanks[slope.slopeBank] ?? sonicAnims.walk;
    if (walkBank.length > 0) {
      const rate = Math.max(1, Math.floor((0x0800 - absGVel) / 0x0100));
      const idx = Math.floor(animTick / rate) % walkBank.length;
      return { frame: walkBank[idx] ?? stand, hFlip: slope.hFlip, vFlip: slope.vFlip };
    }

    return { frame: stand, hFlip: facingLeft, vFlip: false };
  }

  function stepSimulation(): void {
    animTick = (animTick + 1) & 0xffff;

    if (aiz1Level !== undefined) {
      // Step authentic physics and collision via src/core/player/modes.ts
      stepPlayerFrame(coreState, padMask, aiz1Level, 0);

      // Step authentic path swap triggers (docs/specs/objects/path-swap.md)
      for (let i = 0; i < pathSwaps.length; i++) {
        const ps = pathSwaps[i];
        if (ps !== undefined) {
          stepPathSwap(ps, coreState, 0);
        }
      }

      // Step authentic animated tiles (palm tree foliage and waterfall, docs/specs/level/animated-tiles.md)
      const animatedUpdated = aiz1Level.updateAnimatedTiles(2, false);
      if (animatedUpdated) {
        const startByte = AIZ1_ANIMATED_TILES_LEFT_TILE * 64;
        const endByte = (AIZ1_ANIMATED_TILES_LEFT_TILE + AIZ1_ANIMATED_TILES_TOTAL_COUNT) * 64;
        combinedTiles.set(aiz1Level.tiles.subarray(startByte, endByte), startByte);
      }

      // Step authentic SMPS background music sequencer (docs/specs/audio/smps-aiz1.md)
      bgmPlayer?.stepFrame();

      const playerPixelX = positionToPixel(coreState.playerXPos(0));
      const playerPixelY = positionToPixel(coreState.playerYPos(0));
      const camX = coreState.cameraXPos;
      const camY = coreState.cameraYPos;
      const facingLeft = (coreState.playerStatus(0) & STATUS_FACING_LEFT) !== 0;

      // Update Foreground (Plane A) and Background (Plane B)
      aiz1Level.populatePlaneWindow(planeA, camX, camY, 'fg');

      // AIZ1 Jungle background positioning (docs/specs/level/layout.md:157-185):
      // camY_BG = camY >> 1, and camX_BG relative to jungle start (0x1300) with wrap
      const camY_BG = camY >> 1;
      const camX_BG = camX >= 0x1300 ? (((camX - 0x1300) * 7) >> 4) : 0;
      aiz1Level.populatePlaneWindow(planeB, camX_BG, camY_BG, 'bg');

      // Update real-time metrics in HUD
      if (hudPos !== null) hudPos.textContent = `X: ${playerPixelX}, Y: ${playerPixelY}`;
      if (hudGVel !== null) {
        const gVel = coreState.playerGroundVel(0);
        hudGVel.textContent = (gVel / 256).toFixed(1);
      }
      if (hudCam !== null) hudCam.textContent = `X: ${camX}, Y: ${camY}`;

      // Extract and position real Sonic sprite pieces
      const active = selectSonicFrame(facingLeft);
      let sprites: SpriteDefinition[] = [];

      if (active !== undefined) {
        combinedTiles.set(active.frame.tiles, SONIC_BASE_TILE * 64);
        sprites = buildSonicSprites(
          active.frame,
          playerPixelX - camX,
          playerPixelY - camY,
          active.hFlip,
          SONIC_BASE_TILE,
          active.vFlip,
        );
      }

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
      stepPlayerFrame(coreState, padMask, undefined, 0);
      const playerPixelX = positionToPixel(coreState.playerXPos(0));
      const playerPixelY = positionToPixel(coreState.playerYPos(0));
      const camX = playerPixelX - 152;
      const facingLeft = (coreState.playerStatus(0) & STATUS_FACING_LEFT) !== 0;

      for (let y = 0; y < 224; y++) {
        planeA.hscroll[y] = -camX;
        planeB.hscroll[y] = (-(camX >> 2) + ((y >> 2) & 0x7f));
      }

      if (hudPos !== null) hudPos.textContent = `X: ${playerPixelX}, Y: ${playerPixelY}`;
      if (hudGVel !== null) {
        const gVel = coreState.playerGroundVel(0);
        hudGVel.textContent = (gVel / 256).toFixed(1);
      }
      if (hudCam !== null) hudCam.textContent = `X: ${camX}, Y: 0`;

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
      presenter.present(scene);
    }

    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);
}

if (startButton !== null) {
  startButton.addEventListener('click', startGame);
}
