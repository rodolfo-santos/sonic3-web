// Shell entry point: wires the canvas, the ROM session, character selection, the frame loop and the
// HUD together. Every other piece of the shell lives in its own module under web/.
import { activateAiz2, finishAiz2Results } from '../src/core/state/aiz2-events.ts';
import { activateHcz1 } from '../src/core/state/hcz1-events.ts';
import { createSyntheticScene } from '../src/render/synthetic-scene.ts';
import { createAiz2BossHooks } from './aiz2-boss-bridge.ts';
import { CharacterSelect } from './character-select.ts';
import { dom } from './dom.ts';
import { GameLoop } from './game-loop.ts';
import { startGame } from './game-session.ts';
import { bindShortcuts, leaveGameLayout } from './hud.ts';
import { RomSession } from './rom-session.ts';
import { CanvasPresenter } from './video/canvas.ts';

const platformStatus = document.querySelector<HTMLElement>('[data-testid="platform-status"]');
if (platformStatus !== null) platformStatus.textContent = 'Local platform ready.';

const canvas = dom.canvas;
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

const characters = new CharacterSelect();
const loop = new GameLoop();

const romSession = new RomSession(characters, {
  // Leaving the game: stop the clock, restore the loader layout and show the idle scene again.
  stopGame() {
    loop.stop();
    leaveGameLayout();
    if (presenter !== undefined) {
      presenter.applyScale(window.innerWidth, window.innerHeight, window.devicePixelRatio);
      presenter.present(createSyntheticScene());
    }
  },
});

loop.setAudioPaused = (paused) => {
  romSession.bgm?.setPaused(paused);
};
loop.bindLifecycleEvents();
bindShortcuts(loop, () => romSession.bgm);

romSession.bind();
characters.bind();

dom.startButton?.addEventListener('click', () => {
  if (presenter === undefined) return;
  startGame({
    presenter,
    session: romSession,
    characters,
    loop,
    aiz2Events: { activateAiz2, finishAiz2Results },
    hcz1Events: { activateHcz1 },
    aiz2Boss: createAiz2BossHooks(),
  });
});
