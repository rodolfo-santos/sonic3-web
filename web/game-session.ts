// One play session: builds the engine state for the chosen character and stage, wires the
// per-frame simulation (physics, stage actors, audio cues, scene) and the restart/pause actions.
import { positionToPixel } from '../src/core/fixed/index.ts';
import {
  createCameraHistoryState,
  initPlayerState,
  respawnPlayerAtCheckpoint,
  stepPlayerFrame,
} from '../src/core/player/modes.ts';
import { CoreState } from '../src/core/state/core-state.ts';
import { CHARACTER_GHOST, CHARACTER_SONIC, STATUS_FACING_LEFT } from '../src/core/state/types.ts';
import { AudioBridge } from './audio-bridge.ts';
import type { CharacterSelect } from './character-select.ts';
import { dom, focusCanvas } from './dom.ts';
import type { GameLoop } from './game-loop.ts';
import { enterGameLayout, setPauseLabel, updateHud } from './hud.ts';
import { PlayerFrameSelector } from './player-frame.ts';
import type { RomSession } from './rom-session.ts';
import { SceneRenderer } from './scene-renderer.ts';
import type { StageFrameInput } from './scene-sprites.ts';
import {
  applyHollowTreeReveal,
  createStageRuntime,
  resetStageRuntime,
  stepPathSwaps,
  stepRingsAndObjects,
  stepStageAnimation,
} from './stage-loader.ts';
import type { CanvasPresenter } from './video/canvas.ts';
import { SuperSonicPaletteCycle } from './video/super-sonic-palette.ts';

export interface GameSessionDeps {
  readonly presenter: CanvasPresenter;
  readonly session: RomSession;
  readonly characters: CharacterSelect;
  readonly loop: GameLoop;
}

/** Starts the game on the stage of the ROM session; does nothing when a game runs or no ROM is loaded. */
export function startGame(deps: GameSessionDeps): void {
  const { presenter, session, characters, loop } = deps;
  if (loop.running || !session.ready) return;
  const characterId = characters.selectedCharacterId();
  const art = characterId === CHARACTER_GHOST ? characters.ghostArt : undefined;
  if (characterId === CHARACTER_GHOST && !art) {
    void characters.prepareGhost();
    return;
  }
  const definition = session.stageDefinition;
  const level = session.stage.level;
  const sonicPaletteCycle = characterId === CHARACTER_SONIC && session.superPalettes
    ? new SuperSonicPaletteCycle(session.superPalettes) : undefined;
  if (dom.canvas) dom.canvas.tabIndex = 0;
  loop.begin();

  enterGameLayout();
  presenter.applyScale(window.innerWidth, window.innerHeight, window.devicePixelRatio);

  if (dom.startButton !== null) {
    dom.startButton.hidden = true;
  }
  if (dom.status !== null) {
    dom.status.textContent = definition.statusMessage;
  }
  focusCanvas();

  const coreState = new CoreState();
  const startX = level !== undefined ? level.startPosition.x : definition.fallbackStart.x;
  const startY = level !== undefined ? level.startPosition.y : definition.fallbackStart.y;
  const cameraLimits = level !== undefined ? level.cameraLimits : undefined;

  initPlayerState(coreState, 0, startX, startY, cameraLimits, characterId);
  let cameraHistory = createCameraHistoryState(startX, startY);

  const runtime = createStageRuntime(session.stage);
  const selector = new PlayerFrameSelector(coreState, runtime.stageObjects, session, art);
  const renderer = new SceneRenderer({
    coreState,
    session,
    level,
    runtime,
    definition,
    selector,
    art,
    sonicPaletteCycle,
  });
  const audio = new AudioBridge(() => session.bgm, renderer.sprites?.shieldPlayer);

  function initObjectsAndRings(): void {
    sonicPaletteCycle?.reset();
    resetStageRuntime(runtime, session.stage, startX, startY);
  }

  initObjectsAndRings();
  updateHud(coreState, startX, startY, coreState.cameraXPos, coreState.cameraYPos);
  session.bgm?.start();

  let animTick = 0;
  const frame: StageFrameInput = {
    miniboss: coreState.miniboss,
    animTick: 0,
    activeInputMask: 0,
    camX: 0,
    camY: 0,
    playerPixelX: 0,
    playerPixelY: 0,
    facingLeft: false,
  };

  loop.actions.restart = () => {
    if (!loop.running) return;
    renderer.effects.mouthBubbles.reset();
    coreState.reset();
    initPlayerState(coreState, 0, startX, startY, cameraLimits, characterId);
    cameraHistory = createCameraHistoryState(startX, startY);
    initObjectsAndRings();
    updateHud(coreState, startX, startY, coreState.cameraXPos, coreState.cameraYPos);
    selector.resetForRestart();
    session.bgm?.restart();
    session.bgm?.setPaused(false);
    loop.resetClock();
    loop.paused = false;
    coreState.gamePaused = 0;
    setPauseLabel(false);
    focusCanvas();
  };

  loop.actions.togglePause = () => {
    if (!loop.running) return;
    loop.paused = !loop.paused;
    coreState.gamePaused = loop.paused ? 1 : 0;
    session.bgm?.setPaused(loop.paused);
    if (loop.paused) {
      setPauseLabel(true);
    } else {
      loop.resetClock();
      setPauseLabel(false);
      focusCanvas();
    }
  };

  function stepSimulation(): void {
    animTick = (animTick + 1) & 0xffff;

    if (level === undefined) {
      // Fallback synthetic scene loop
      stepPlayerFrame(coreState, loop.activeInputMask, undefined, 0);
      const synthetic = renderer.renderFallback(loop.activeInputMask);
      updateHud(coreState, synthetic.playerPixelX, synthetic.playerPixelY, synthetic.camX, 0);
      return;
    }

    audio.capture(coreState, runtime.ringManager, runtime.stageObjects);

    // Step authentic physics and collision via src/core/player/modes.ts
    stepPlayerFrame(coreState, loop.activeInputMask, level, 0, cameraHistory);
    stepPathSwaps(runtime, coreState);

    const camX = coreState.cameraXPos;
    const camY = coreState.cameraYPos;
    stepRingsAndObjects(runtime, coreState, level, animTick, camX, camY);
    audio.afterObjects(runtime.stageObjects);
    applyHollowTreeReveal(runtime, level, camX, camY);

    if (coreState.restartLevelFlag !== 0 && coreState.lifeCount > 0) {
      renderer.effects.mouthBubbles.reset();
      session.bgm?.restart();
      selector.resetForRespawn();
      respawnPlayerAtCheckpoint(coreState, 0, level.cameraLimits);
      cameraHistory = createCameraHistoryState(coreState.savedXPos, coreState.savedYPos);
      initObjectsAndRings();
    }

    stepStageAnimation(runtime, level, renderer.tiles, camX);
    audio.afterFrame(coreState, runtime.ringManager, runtime.stageObjects, animTick, coreState.miniboss);

    frame.animTick = animTick;
    frame.activeInputMask = loop.activeInputMask;
    frame.camX = camX;
    frame.camY = camY;
    frame.playerPixelX = positionToPixel(coreState.playerXPos(0));
    frame.playerPixelY = positionToPixel(coreState.playerYPos(0));
    frame.facingLeft = (coreState.playerStatus(0) & STATUS_FACING_LEFT) !== 0;

    renderer.renderStage(frame);
    // Update real-time metrics and classic Sonic 3 HUD
    updateHud(coreState, frame.playerPixelX, frame.playerPixelY, camX, camY);
  }

  loop.run(stepSimulation, () => { renderer.present(presenter); });
}
