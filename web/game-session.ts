// One play session: builds the engine state for the chosen character and stage, wires the
// per-frame simulation (physics, stage actors, audio cues, scene) and the restart/pause actions.
import { positionToPixel } from '../src/core/fixed/index.ts';
import {
  createCameraHistoryState,
  initPlayerState,
  respawnPlayerAtCheckpoint,
  setKnucklesClimbLedgeFrames,
  stepPlayerFrame,
} from '../src/core/player/index.ts';
import { CoreState } from '../src/core/state/core-state.ts';
import {
  CHARACTER_GHOST, CHARACTER_SONIC, PAD_BUTTON_A, PAD_BUTTON_B, PAD_BUTTON_C, STATUS_FACING_LEFT,
} from '../src/core/state/types.ts';
import type { KnucklesLedgeFrame } from '../src/original/knuckles-sprites.ts';
import { ActTransition, type Aiz2Events } from './act-transition.ts';
import { loadAiz2BossTablesFromVisuals } from './aiz2-boss-bridge.ts';
import type { Aiz2BossHooks } from './aiz2-boss-view.ts';
import { AudioBridge } from './audio-bridge.ts';
import type { CharacterSelect } from './character-select.ts';
import { dom, focusCanvas } from './dom.ts';
import type { GameLoop } from './game-loop.ts';
import { enterGameLayout, setActCard, setPauseLabel, updateHud } from './hud.ts';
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
  type StageId,
} from './stage-loader.ts';
import type { CanvasPresenter } from './video/canvas.ts';
import { SuperSonicPaletteCycle } from './video/super-sonic-palette.ts';

export interface Hcz1Events {
  readonly activateHcz1: (core: CoreState) => void;
}

export interface GameSessionDeps {
  readonly presenter: CanvasPresenter;
  readonly session: RomSession;
  readonly characters: CharacterSelect;
  readonly loop: GameLoop;
  readonly aiz2Events?: Aiz2Events;
  readonly hcz1Events?: Hcz1Events;
  /** Ganchos do chefe de AIZ2; sem eles a AIZ2 segue como antes (a rotina core vem na frente 9A). */
  readonly aiz2Boss?: Aiz2BossHooks;
}

/** Packs the four ROM climb-ledge records [frame, dx, dy, timer] for the core setter. */
function packKnucklesClimbLedge(frames: readonly KnucklesLedgeFrame[]): Uint8Array {
  const packed = new Uint8Array(16);
  for (let i = 0; i < 4; i++) {
    const entry = frames[i];
    if (!entry) break;
    const offset = i * 4;
    packed[offset] = entry.frame & 0xff;
    packed[offset + 1] = entry.dx & 0xff;
    packed[offset + 2] = entry.dy & 0xff;
    packed[offset + 3] = entry.timer & 0xff;
  }
  return packed;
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
  let definition = session.stageDefinition;
  let level = session.stage.level;
  const sonicPaletteCycle = characterId === CHARACTER_SONIC && session.superPalettes
    ? new SuperSonicPaletteCycle(session.superPalettes) : undefined;
  if (dom.canvas) dom.canvas.tabIndex = 0;
  loop.begin();

  enterGameLayout();
  presenter.applyScale(window.innerWidth, window.innerHeight, window.devicePixelRatio);

  if (dom.startButton !== null) {
    dom.startButton.hidden = true;
  }
  if (dom.stagePicker !== null) dom.stagePicker.hidden = true;
  if (dom.status !== null) {
    dom.status.textContent = definition.statusMessage;
  }
  focusCanvas();

  const coreState = new CoreState();
  if (session.aiz2BossVisuals !== undefined) {
    loadAiz2BossTablesFromVisuals(coreState.aiz2BossTables, session.aiz2BossVisuals);
  }
  if (session.knucklesAssets?.climbLedge.length === 4) {
    setKnucklesClimbLedgeFrames(coreState, packKnucklesClimbLedge(session.knucklesAssets.climbLedge));
  }
  const transition = new ActTransition(coreState, deps.aiz2Events, deps.aiz2Boss);
  const prepareAiz2 = () => session.prepareStage('aiz2');
  let { x: startX, y: startY } = level?.startPosition ?? definition.fallbackStart;
  function initPlayer(): void {
    initPlayerState(coreState, 0, startX, startY, level?.cameraLimits, characterId);
    if (definition.id === 'aiz2') deps.aiz2Events?.activateAiz2(coreState, 'direct');
    else if (definition.id === 'hcz1') deps.hcz1Events?.activateHcz1(coreState);
  }
  initPlayer();
  let cameraHistory = createCameraHistoryState(startX, startY);

  function buildStageView() {
    const runtime = createStageRuntime(session.stage);
    const selector = new PlayerFrameSelector(coreState, runtime.stageObjects, session, art);
    const renderer = new SceneRenderer({
      coreState, session, level, runtime, definition, selector, art, sonicPaletteCycle,
    });
    const audio = new AudioBridge(() => session.bgm, renderer.sprites?.shieldPlayer);
    return { runtime, selector, renderer, audio };
  }
  let { runtime, selector, renderer, audio } = buildStageView();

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
    transition.reset();
    setActCard(undefined);
    initPlayer();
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

  function syncStage(): void {
    transition.step(definition.id, prepareAiz2);
    if (definition !== session.stageDefinition) {
      definition = session.stageDefinition;
      level = session.stage.level;
      ({ x: startX, y: startY } = level?.startPosition ?? definition.fallbackStart);
      ({ runtime, selector, renderer, audio } = buildStageView());
      const x = positionToPixel(coreState.playerXPos(0));
      const y = positionToPixel(coreState.playerYPos(0));
      resetStageRuntime(runtime, session.stage, x, y);
      cameraHistory = createCameraHistoryState(x, y);
    }
  }

  function advanceCard(): void {
    transition.advance();
    if (transition.card === 'title') {
      session.bgm?.restoreEncounterMusic();
      if (dom.status) dom.status.textContent = definition.statusMessage;
    }
    setActCard(transition.card, advanceCard, transition.resultsAct);
    focusCanvas();
  }

  let zoneLoadFailed = false;
  /**
   * Troca de zona pedida pelo núcleo (AIZ2 para HCZ1): carrega a fase seguinte pelo carregador normal,
   * mantendo anéis, vidas, placar e personagem (docs/specs/objects/aiz2-boss.md, seção 5).
   * Se a leitura falhar, nada muda e o pedido não é repetido.
   */
  function enterNextZone(next: StageId): boolean {
    if (zoneLoadFailed) return false;
    let commit: () => void;
    try {
      commit = session.prepareStage(next);
    } catch {
      zoneLoadFailed = true;
      if (dom.status) dom.status.textContent = 'Não foi possível ler a próxima fase da ROM.';
      return false;
    }
    commit();
    definition = session.stageDefinition;
    level = session.stage.level;
    ({ x: startX, y: startY } = level?.startPosition ?? definition.fallbackStart);
    coreState.restartLevelFlag = 0;
    coreState.ctrl1Locked = 0;
    coreState.ctrl1HeldLogical = 0;
    coreState.ctrl1PressedLogical = 0;
    coreState.setPlayerObjectControl(0, 0);
    coreState.setPlayerStatus(0, 0);
    coreState.setPlayerXVel(0, 0);
    coreState.setPlayerYVel(0, 0);
    coreState.setPlayerGroundVel(0, 0);
    initPlayer();
    cameraHistory = createCameraHistoryState(startX, startY);
    ({ runtime, selector, renderer, audio } = buildStageView());
    initObjectsAndRings();
    session.bgm?.start();
    if (dom.status) dom.status.textContent = definition.statusMessage;
    return true;
  }

  function renderFrame(): void {
    frame.animTick = animTick;
    frame.activeInputMask = loop.activeInputMask;
    frame.camX = coreState.cameraXPos;
    frame.camY = coreState.cameraYPos;
    frame.playerPixelX = positionToPixel(coreState.playerXPos(0));
    frame.playerPixelY = positionToPixel(coreState.playerYPos(0));
    frame.facingLeft = (coreState.playerStatus(0) & STATUS_FACING_LEFT) !== 0;
    frame.aiz2Boss = definition.id === 'aiz2' ? deps.aiz2Boss?.view(coreState) : undefined;

    renderer.renderStage(frame);
    // Update real-time metrics and classic Sonic 3 HUD
    updateHud(coreState, frame.playerPixelX, frame.playerPixelY, frame.camX, frame.camY);
  }

  let advanceHeld = false;
  function stepSimulation(): void {
    const advancePressed = (loop.activeInputMask & (PAD_BUTTON_A | PAD_BUTTON_B | PAD_BUTTON_C)) !== 0;
    const newPress = advancePressed && !advanceHeld;
    advanceHeld = advancePressed;
    if (transition.card) {
      session.bgm?.stepFrame();
      if (newPress) advanceCard();
      return;
    }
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
    // A 6A também pode confirmar o ato dentro do passo físico, antes dos objetos.
    if (definition.id === 'aiz1' && coreState.currentAct === 1) syncStage();
    stepPathSwaps(runtime, coreState);

    const camX = coreState.cameraXPos;
    const camY = coreState.cameraYPos;
    stepRingsAndObjects(runtime, coreState, level, animTick, camX, camY);
    audio.afterObjects(runtime.stageObjects);
    if (definition.id === 'aiz1') applyHollowTreeReveal(runtime, level, camX, camY);

    // A troca de zona também liga o reinício de fase; ela vem antes do renascimento no checkpoint.
    const nextZone = transition.zoneRequest(definition.id);
    if (nextZone !== undefined && enterNextZone(nextZone)) {
      renderFrame();
      return;
    }

    if (coreState.restartLevelFlag !== 0 && coreState.lifeCount > 0) {
      renderer.effects.mouthBubbles.reset();
      session.bgm?.restart();
      selector.resetForRespawn();
      respawnPlayerAtCheckpoint(coreState, 0, level.cameraLimits);
      cameraHistory = createCameraHistoryState(coreState.savedXPos, coreState.savedYPos);
      initObjectsAndRings();
    }

    stepStageAnimation(runtime, level, renderer.tiles, camX);
    audio.afterFrame(coreState, runtime.ringManager, runtime.stageObjects, animTick, coreState.miniboss,
      definition.id === 'aiz2' ? deps.aiz2Boss : undefined);

    syncStage();
    if (transition.card === 'results') setActCard('results', advanceCard, transition.resultsAct);
    renderFrame();
  }

  loop.run(stepSimulation, () => { renderer.present(presenter); });
}
