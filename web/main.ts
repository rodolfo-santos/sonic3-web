import { positionToPixel } from '../src/core/fixed/index.ts';
import type { PlaneDefinition, SceneFrame, SpriteDefinition } from '../src/core/frame/scene.ts';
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
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
} from '../src/core/state/types.ts';
import { loadAngelIslandAct1, type AngelIslandAct1Level } from '../src/original/level.ts';
import { RomError } from '../src/original/rom.ts';
import {
  SONIC_FRAME_IDS,
  buildSonicSprites,
  extractSonicFrame,
  type SonicSpriteFrame,
} from '../src/original/sonic-sprites.ts';
import { createSyntheticScene } from '../src/render/synthetic-scene.ts';
import { loadRom, verifyRomBytes } from './rom/load.ts';
import { CanvasPresenter } from './video/canvas.ts';

const platformStatus = document.querySelector<HTMLElement>('[data-testid="platform-status"]');
if (platformStatus !== null) platformStatus.textContent = 'Local platform ready.';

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

if (input === null || dropzone === null || status === null || cancel === null || clear === null) {
  throw new Error('Unable to initialize the ROM loader.');
}

let controller: AbortController | undefined;
// ROM bytes remain private to this module, in memory only. No URL, storage, log or global exposure.
let verifiedRom: Uint8Array | undefined;
let aiz1Level: AngelIslandAct1Level | undefined;

// Cached Sonic sprite frames extracted from ROM
let sonicStand: SonicSpriteFrame | undefined;
let sonicWalk: SonicSpriteFrame[] = [];
let sonicRun: SonicSpriteFrame[] = [];
let sonicRoll: SonicSpriteFrame[] = [];
let sonicSkid: SonicSpriteFrame[] = [];
let sonicDuck: SonicSpriteFrame[] = [];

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
  padMask = 0;
  accumulator = 0;
  lastTimestamp = undefined;

  verifiedRom?.fill(0);
  verifiedRom = undefined;
  aiz1Level = undefined;
  sonicStand = undefined;
  sonicWalk = [];
  sonicRun = [];
  sonicRoll = [];
  sonicSkid = [];
  sonicDuck = [];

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
  try {
    aiz1Level = loadAngelIslandAct1(image);
    sonicStand = extractSonicFrame(image, SONIC_FRAME_IDS.STAND);
    sonicWalk = SONIC_FRAME_IDS.WALK.map((f) => extractSonicFrame(image, f));
    sonicRun = SONIC_FRAME_IDS.RUN.map((f) => extractSonicFrame(image, f));
    sonicRoll = SONIC_FRAME_IDS.ROLL.map((f) => extractSonicFrame(image, f));
    sonicSkid = SONIC_FRAME_IDS.SKID.map((f) => extractSonicFrame(image, f));
    sonicDuck = SONIC_FRAME_IDS.DUCK.map((f) => extractSonicFrame(image, f));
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
  lastTimestamp = undefined;
  accumulator = 0;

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
  let animTick = 0;

  function selectSonicFrame(): SonicSpriteFrame | undefined {
    if (sonicStand === undefined) return undefined;

    const statusFlags = coreState.playerStatus(0);
    const inAir = (statusFlags & STATUS_IN_AIR) !== 0;
    const rolling = (statusFlags & STATUS_ROLLING) !== 0;
    const gVel = coreState.playerGroundVel(0);
    const absGVel = Math.abs(gVel);

    // Airborne or rolling
    if (rolling || (inAir && (statusFlags & STATUS_ROLL_JUMP) !== 0)) {
      if (sonicRoll.length > 0) {
        const idx = Math.floor(animTick / 2) % sonicRoll.length;
        return sonicRoll[idx] ?? sonicStand;
      }
    }
    if (inAir) {
      if (sonicWalk.length > 0) {
        const idx = Math.floor(animTick / 4) % sonicWalk.length;
        return sonicWalk[idx] ?? sonicStand;
      }
    }

    // On ground
    if (absGVel === 0) {
      if ((padMask & PAD_DOWN) !== 0 && sonicDuck.length > 1) {
        return sonicDuck[1] ?? sonicStand;
      }
      return sonicStand;
    }

    // Skidding: fast opposite direction held
    if (
      (gVel > 0x0180 && (padMask & PAD_LEFT) !== 0) ||
      (gVel < -0x0180 && (padMask & PAD_RIGHT) !== 0)
    ) {
      if (sonicSkid.length > 0) {
        const idx = Math.floor(animTick / 3) % sonicSkid.length;
        return sonicSkid[idx] ?? sonicStand;
      }
    }

    // Running (ground velocity >= 6.0 px/frame)
    if (absGVel >= 0x0600 && sonicRun.length > 0) {
      const rate = Math.max(1, Math.floor((0x0800 - absGVel) / 0x0100));
      const idx = Math.floor(animTick / rate) % sonicRun.length;
      return sonicRun[idx] ?? sonicStand;
    }

    // Walking
    if (sonicWalk.length > 0) {
      const rate = Math.max(1, Math.floor((0x0800 - absGVel) / 0x0100));
      const idx = Math.floor(animTick / rate) % sonicWalk.length;
      return sonicWalk[idx] ?? sonicStand;
    }

    return sonicStand;
  }

  function stepSimulation(): void {
    animTick = (animTick + 1) & 0xffff;

    if (aiz1Level !== undefined) {
      // Step authentic physics and collision via src/core/player/modes.ts
      stepPlayerFrame(coreState, padMask, aiz1Level, 0);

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

      // Extract and position real Sonic sprite pieces
      const activeFrame = selectSonicFrame();
      let sprites: SpriteDefinition[] = [];

      if (activeFrame !== undefined) {
        combinedTiles.set(activeFrame.tiles, SONIC_BASE_TILE * 64);
        sprites = buildSonicSprites(
          activeFrame,
          playerPixelX - camX,
          playerPixelY - camY,
          facingLeft,
          SONIC_BASE_TILE,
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
