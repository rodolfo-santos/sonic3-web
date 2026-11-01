import { add16, add32, speedToPositionDelta } from '../src/core/fixed/index.ts';
import { updateController } from '../src/core/frame/input.ts';
import { sonicMove } from '../src/core/player/ground-movement.ts';
import { playerSlopeResist } from '../src/core/player/slope-resist.ts';
import { CoreState } from '../src/core/state/core-state.ts';
import {
  CTRL_ACTION_BUTTONS,
  CTRL_LEFT,
  CTRL_RIGHT,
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
} from '../src/core/state/types.ts';
import { RomError } from '../src/original/rom.ts';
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

function releaseRom(): void {
  verifiedRom?.fill(0);
  verifiedRom = undefined;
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

// Interactive Game Simulation Loop
let gameRunning = false;
let padMask = 0;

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

  if (startButton !== null) {
    startButton.hidden = true;
  }
  if (status !== null) {
    status.textContent = 'Jogo em execução! Use as setas e barra de espaço para controlar o Sonic.';
  }
  canvas?.focus();

  const coreState = new CoreState();
  coreState.setPlayerXPos(0, 152 << 16);
  coreState.setPlayerYPos(0, 152 << 16);
  coreState.maxSpeed = 0x0600;
  coreState.acceleration = 0x000c;
  coreState.deceleration = 0x0080;

  const scene = createSyntheticScene();
  let isAirborne = false;

  function tick(): void {
    if (!gameRunning || presenter === undefined) return;

    // 1. Controller updates
    updateController(coreState, padMask);

    // 2. Jump input check
    const jumpPressed = (coreState.ctrl1PressedLogical & CTRL_ACTION_BUTTONS) !== 0;
    if (!isAirborne && jumpPressed) {
      isAirborne = true;
      coreState.setPlayerYVel(0, -0x0680);
      coreState.setPlayerStatus(0, coreState.playerStatus(0) | STATUS_IN_AIR | STATUS_ROLLING);
    }

    // 3. Movement and collision physics
    if (isAirborne) {
      const curYVel = coreState.playerYVel(0);
      coreState.setPlayerYVel(0, add16(curYVel, 0x0038)); // gravity
      coreState.setPlayerYPos(0, add32(coreState.playerYPos(0), speedToPositionDelta(curYVel)));

      // Air horizontal steering
      const ctrl = coreState.ctrl1HeldLogical;
      let xVel = coreState.playerXVel(0);
      if ((ctrl & CTRL_LEFT) !== 0 && xVel > -0x0600) {
        xVel = Math.max(-0x0600, xVel - 0x0018);
        coreState.setPlayerStatus(0, coreState.playerStatus(0) | STATUS_FACING_LEFT);
      } else if ((ctrl & CTRL_RIGHT) !== 0 && xVel < 0x0600) {
        xVel = Math.min(0x0600, xVel + 0x0018);
        coreState.setPlayerStatus(0, coreState.playerStatus(0) & ~STATUS_FACING_LEFT);
      }
      coreState.setPlayerXVel(0, xVel);
      coreState.setPlayerXPos(0, add32(coreState.playerXPos(0), speedToPositionDelta(xVel)));

      // Landing checks (terrain ground at y=152 or floating platform at y=88 for x 76..140)
      const curY = coreState.playerYPos(0) >> 16;
      const curX = coreState.playerXPos(0) >> 16;
      const onPlatform = curYVel >= 0 && curY >= 88 && curY <= 96 && curX >= 76 && curX <= 140;
      const onGround = curY >= 152;

      if (onPlatform) {
        coreState.setPlayerYPos(0, 88 << 16);
        coreState.setPlayerYVel(0, 0);
        coreState.setPlayerGroundVel(0, coreState.playerXVel(0));
        isAirborne = false;
        coreState.setPlayerStatus(0, coreState.playerStatus(0) & ~STATUS_IN_AIR & ~STATUS_ROLLING);
      } else if (onGround) {
        coreState.setPlayerYPos(0, 152 << 16);
        coreState.setPlayerYVel(0, 0);
        coreState.setPlayerGroundVel(0, coreState.playerXVel(0));
        isAirborne = false;
        coreState.setPlayerStatus(0, coreState.playerStatus(0) & ~STATUS_IN_AIR & ~STATUS_ROLLING);
      }
    } else {
      // Ground movement
      playerSlopeResist(coreState, 0);
      sonicMove(coreState, 0);
      const gVel = coreState.playerGroundVel(0);
      coreState.setPlayerXVel(0, gVel);
      coreState.setPlayerXPos(0, add32(coreState.playerXPos(0), speedToPositionDelta(gVel)));

      // Check walking off floating platform
      const curY = coreState.playerYPos(0) >> 16;
      const curX = coreState.playerXPos(0) >> 16;
      if (curY < 152 && (curX < 76 || curX > 140)) {
        isAirborne = true;
        coreState.setPlayerStatus(0, coreState.playerStatus(0) | STATUS_IN_AIR);
      }
    }

    // 4. Parallax camera scroll updates
    const playerPixelX = coreState.playerXPos(0) >> 16;
    const playerPixelY = coreState.playerYPos(0) >> 16;
    const camX = playerPixelX - 152;
    if (scene.planeA !== undefined) {
      for (let y = 0; y < 224; y++) {
        scene.planeA.hscroll[y] = -camX;
      }
    }
    if (scene.planeB !== undefined) {
      for (let y = 0; y < 224; y++) {
        scene.planeB.hscroll[y] = (-(camX >> 2) + ((y >> 2) & 0x7f));
      }
    }

    // 5. Update sprite position and direction
    if (scene.sprites !== undefined && scene.sprites.length > 0) {
      const facingLeft = (coreState.playerStatus(0) & STATUS_FACING_LEFT) !== 0;
      const s0 = scene.sprites[0] as { x: number; y: number; hflip: boolean };
      s0.x = 152;
      s0.y = playerPixelY;
      s0.hflip = facingLeft;
      if (scene.sprites.length > 1) {
        const s1 = scene.sprites[1] as { x: number; y: number };
        s1.x = -64;
        s1.y = -64;
      }
    }

    // 6. Present frame to screen
    presenter.present(scene);

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

if (startButton !== null) {
  startButton.addEventListener('click', startGame);
}
