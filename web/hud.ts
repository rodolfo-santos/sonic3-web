// Game HUD, toolbar buttons and keyboard shortcuts (pause, restart, mute, game keys).
import type { CoreState } from '../src/core/state/core-state.ts';
import {
  CHARACTER_GHOST,
  CHARACTER_KNUCKLES,
  CHARACTER_SONIC,
  CHARACTER_TAILS,
  STATUS2_BUBBLE_SHIELD,
  STATUS2_FIRE_SHIELD,
  STATUS2_INVINCIBLE,
  STATUS2_LIGHTNING_SHIELD,
  STATUS_UNDERWATER,
} from '../src/core/state/types.ts';
import type { Aiz1BgmPlayer } from './audio/bgm-player.ts';
import { KEY_MAP, computeKeyboardPadMask } from './controls.ts';
import { dom, focusCanvas } from './dom.ts';
import type { GameLoop } from './game-loop.ts';

const hudScore = document.querySelector<HTMLElement>('#hud-score');
const hudTime = document.querySelector<HTMLElement>('#hud-time');
const hudRings = document.querySelector<HTMLElement>('#hud-rings');
const hudLives = document.querySelector<HTMLElement>('#hud-lives');
const hudLivesItem = document.querySelector<HTMLElement>('#hud-lives-item');
const hudCharacterName = document.querySelector<HTMLElement>('#hud-character-name');
const hudShield = document.querySelector<HTMLElement>('#hud-shield');
const hudShieldItem = document.querySelector<HTMLElement>('#hud-shield-item');
const hudAir = document.querySelector<HTMLElement>('#hud-air');
const hudAirItem = document.querySelector<HTMLElement>('#hud-air-item');
const hudAirFill = document.querySelector<HTMLElement>('#hud-air-fill');
const hudPos = document.querySelector<HTMLElement>('#hud-pos');
const hudGVel = document.querySelector<HTMLElement>('#hud-gvel');
const hudCam = document.querySelector<HTMLElement>('#hud-cam');

const characterNames: Readonly<Record<number, string>> = {
  [CHARACTER_SONIC]: 'Sonic',
  [CHARACTER_TAILS]: 'Tails',
  [CHARACTER_GHOST]: 'Ghost',
  [CHARACTER_KNUCKLES]: 'Knuckles',
};

const PAUSE_LABEL = '⏸ Pausar';
const RESUME_LABEL = '▶ Continuar';
const MUTED_LABEL = '🔇 Mudo';
const SOUND_LABEL = '🔊 Som';

/** Refreshes the classic score/time/rings/lives row, shield and air meters, and the telemetry line. */
export function updateHud(
  coreState: CoreState,
  playerPixelX: number,
  playerPixelY: number,
  camX: number,
  camY: number,
): void {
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
  const characterId = coreState.playerCharacterId(0);
  const characterLabel = characterNames[characterId] ?? 'Sonic';
  hudLivesItem?.setAttribute('data-character', characterLabel.toLowerCase());
  if (hudCharacterName !== null) {
    hudCharacterName.textContent = characterLabel;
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

/** Shows the in-game toolbar and the full-window game layout. */
export function enterGameLayout(): void {
  document.body.classList.add('game-active');
  dom.mainContainer?.classList.add('game-active');
  if (dom.gameToolbar !== null) dom.gameToolbar.hidden = false;
  setPauseLabel(false);
}

/** Back to the ROM loader layout; the pause and mute labels return to their defaults. */
export function leaveGameLayout(): void {
  setActCard(undefined);
  document.body.classList.remove('game-active');
  dom.mainContainer?.classList.remove('game-active');
  if (dom.gameToolbar !== null) dom.gameToolbar.hidden = true;
  setPauseLabel(false);
  if (dom.muteButton !== null) dom.muteButton.textContent = SOUND_LABEL;
}

export function setActCard(card: 'results' | 'title' | undefined, advance?: () => void, resultsAct: 1 | 2 = 1): void {
  const panel = document.querySelector<HTMLElement>('#act-card');
  const title = document.querySelector<HTMLElement>('#act-card-title');
  const button = document.querySelector<HTMLButtonElement>('#act-continue');
  if (!panel || !title || !button) return;
  panel.hidden = !card;
  button.onclick = card && advance ? advance : null;
  if (card) {
    title.textContent = card === 'results' ? `Angel Island · Ato ${resultsAct} concluído` : 'Angel Island · Ato 2';
  }
}

export function setPauseLabel(paused: boolean): void {
  if (dom.pauseButton !== null) dom.pauseButton.textContent = paused ? RESUME_LABEL : PAUSE_LABEL;
}

/**
 * Wires the toolbar buttons and the window keyboard shortcuts. `getBgm` is read on every click because
 * the player is replaced whenever a new ROM is loaded.
 */
export function bindShortcuts(loop: GameLoop, getBgm: () => Aiz1BgmPlayer | undefined): void {
  dom.restartButton?.addEventListener('click', () => {
    loop.actions.restart?.();
  });
  dom.pauseButton?.addEventListener('click', () => {
    loop.actions.togglePause?.();
  });
  const muteButton = dom.muteButton;
  muteButton?.addEventListener('click', () => {
    const bgm = getBgm();
    if (bgm === undefined) return;
    const muted = bgm.toggleMute();
    muteButton.textContent = muted ? MUTED_LABEL : SOUND_LABEL;
    focusCanvas();
  });

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    const bit = KEY_MAP[event.code];
    if (bit !== undefined) {
      if (event.code === 'Enter' && !event.repeat && loop.running) {
        loop.actions.togglePause?.();
      }
      loop.pressedKeys.add(event.code);
      loop.padMask = computeKeyboardPadMask(loop.pressedKeys);
      if (loop.running) event.preventDefault();
    } else if (loop.running && (event.code === 'Space' || event.key === ' ' || event.key.startsWith('Arrow'))) {
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    if (KEY_MAP[event.code] !== undefined) {
      loop.pressedKeys.delete(event.code);
      loop.padMask = computeKeyboardPadMask(loop.pressedKeys);
      if (loop.running) event.preventDefault();
    }
  });
}
