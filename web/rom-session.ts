// ROM session: file selection, drag and drop, validation, the in-memory ROM image and its
// lifecycle. ROM bytes stay private to this module, in memory only: no URL, storage, log or global
// exposure, and the image is zeroed on release (chrome-web-platform skill, "ROM do usuário").
import { extractAiz1MinibossArt, AIZ1_MINIBOSS_MIN_ROM_SIZE } from '../src/original/aiz1-miniboss-art.ts';
import { readMinibossVisuals, type MinibossVisuals } from '../src/original/aiz1-miniboss-visuals.ts';
import { readAiz2BossSprites } from '../src/original/aiz2-boss-sprites.ts';
import { readAiz2BossTables } from '../src/original/aiz2-boss-tables.ts';
import type { Aiz2BossVisuals } from './video/aiz2-boss-sprites.ts';
import { extractKnucklesSpriteAssets, type KnucklesSpriteAssets } from '../src/original/knuckles-sprites.ts';
import { RomError } from '../src/original/rom.ts';
import {
  DASH_DUST_ANIM_COUNT,
  DASH_DUST_ANIM_OFFSET,
  DASH_DUST_TABLES,
  BUBBLE_SHIELD_ANIM_COUNT,
  BUBBLE_SHIELD_ANIM_OFFSET,
  BUBBLE_SHIELD_TABLES,
  extractDplcFrame,
  parseAnimScripts,
  type AnimScript,
} from '../src/original/dplc-sprites.ts';
import { unpackInvincibilityArt } from '../src/original/invincibility-art.ts';
import { extractSonicAnimations, type SonicAnimationSet, type SonicSpriteFrame } from '../src/original/sonic-sprites.ts';
import { readSuperSonicPalettes, type SuperSonicPalettes } from '../src/original/super-sonic-palette.ts';
import {
  TAILS_KEY_FRAMES,
  TAILS_MIN_ROM_SIZE,
  extractTailsSpriteAssets,
  type TailsSpriteAssets,
} from '../src/original/tails-sprites.ts';
import { createBgmPlayer } from './audio-bridge.ts';
import type { Aiz1BgmPlayer } from './audio/bgm-player.ts';
import type { CharacterSelect } from './character-select.ts';
import { dom } from './dom.ts';
import type { PlayerAnimationSource } from './player-frame.ts';
import { loadRom, verifyRomBytes } from './rom/load.ts';
import {
  DEFAULT_STAGE_ID,
  STAGE_DEFINITIONS,
  STAGE_IDS,
  clearStageAssets,
  createStageAssets,
  loadStageAssets,
  type StageAssets,
  type StageDefinition,
  type StageId,
} from './stage-loader.ts';

export interface OverlayArt {
  readonly dust: readonly SonicSpriteFrame[];
  readonly dustScripts: readonly AnimScript[];
  readonly shield: readonly SonicSpriteFrame[];
  readonly shieldScripts: readonly AnimScript[];
}

/** Dash dust and Bubble Shield art read from the user's ROM (docs/specs/objects/dash-dust.md, bubble-shield-art.md). */
function extractOverlayArt(rom: Uint8Array): OverlayArt | undefined {
  if (rom.byteLength < 0x1a0d0) return undefined;
  const dust: SonicSpriteFrame[] = [];
  for (let f = 0; f < 30; f++) dust.push(extractDplcFrame(rom, DASH_DUST_TABLES, f));
  const shield: SonicSpriteFrame[] = [];
  for (let f = 0; f < 13; f++) shield.push(extractDplcFrame(rom, BUBBLE_SHIELD_TABLES, f));
  return {
    dust,
    dustScripts: parseAnimScripts(rom, DASH_DUST_ANIM_OFFSET, DASH_DUST_ANIM_COUNT),
    shield,
    shieldScripts: parseAnimScripts(rom, BUBBLE_SHIELD_ANIM_OFFSET, BUBBLE_SHIELD_ANIM_COUNT),
  };
}

export interface RomSessionHooks {
  /** Stops any running game and puts the shell back in its idle (loader) state. */
  stopGame(): void;
}

export class RomSession implements PlayerAnimationSource {
  /** Fase cujos recursos estão ativos na sessão. */
  stageDefinition: StageDefinition = STAGE_DEFINITIONS[DEFAULT_STAGE_ID];
  readonly stage: StageAssets = createStageAssets();
  // Cached Sonic and Tails animation sets extracted from the ROM.
  normalSonicAnims: SonicAnimationSet | undefined;
  superSonicAnims: SonicAnimationSet | undefined;
  knucklesAssets: KnucklesSpriteAssets | undefined;
  tailsAssets: TailsSpriteAssets | undefined;
  superPalettes: SuperSonicPalettes | undefined;
  overlayArt: OverlayArt | undefined;
  minibossVisuals: MinibossVisuals | undefined;
  /** Arte, mapeamentos, roteiros e paletas do chefe de AIZ2 (frente 9B). */
  aiz2BossVisuals: Aiz2BossVisuals | undefined;
  /** Invincibility star tiles (invincibility-stars.md). */
  invincibilityArt: Uint8Array | undefined;
  bgm: Aiz1BgmPlayer | undefined;

  private rom: Uint8Array | undefined;
  private controller: AbortController | undefined;
  private readonly characters: CharacterSelect;
  private readonly hooks: RomSessionHooks;

  constructor(characters: CharacterSelect, hooks: RomSessionHooks) {
    this.characters = characters;
    this.hooks = hooks;
  }

  /** True once a ROM passed verification and has not been released. */
  get ready(): boolean {
    return this.rom !== undefined;
  }

  /** Wires the file input, drop zone, buttons and page lifecycle, then asks the local server for a ROM. */
  bind(): void {
    const { input, dropzone, status, cancel, clear } = dom;
    if (input === null || dropzone === null || status === null || cancel === null || clear === null) {
      throw new Error('Unable to initialize the ROM loader.');
    }

    input.addEventListener('change', () => {
      const files = Array.from(input.files ?? []);
      input.value = '';
      void this.selectFiles(files);
    });
    cancel.addEventListener('click', () => {
      this.cancelCurrent();
      this.release();
      status.textContent = 'Loading cancelled.';
    });
    clear.addEventListener('click', () => {
      this.cancelCurrent();
      this.release();
      status.textContent = 'Choose your own ROM to continue.';
    });
    dom.stageSelect?.addEventListener('change', () => {
      const id = STAGE_IDS.find((candidate) => candidate === dom.stageSelect?.value);
      if (id !== undefined) this.selectStage(id);
    });
    dropzone.addEventListener('dragover', (event) => { event.preventDefault(); });
    dropzone.addEventListener('drop', (event) => {
      event.preventDefault();
      void this.selectFiles(Array.from(event.dataTransfer?.files ?? []));
    });
    // Dropping outside the target must not navigate the tab to a local file.
    window.addEventListener('dragover', (event) => { event.preventDefault(); });
    window.addEventListener('drop', (event) => { event.preventDefault(); });
    window.addEventListener('pagehide', () => {
      this.cancelCurrent();
      this.release();
      status.textContent = 'Choose your own ROM to continue.';
    });

    void this.checkServerRom();
  }

  /** Stops the game and the music, zeroes the ROM image and drops everything derived from it. */
  release(): void {
    this.hooks.stopGame();

    this.bgm?.stop();
    this.bgm = undefined;

    this.rom?.fill(0);
    this.rom = undefined;
    clearStageAssets(this.stage);
    this.stageDefinition = STAGE_DEFINITIONS[DEFAULT_STAGE_ID];
    this.normalSonicAnims = undefined;
    this.superSonicAnims = undefined;
    this.knucklesAssets = undefined;
    this.characters.clearKnucklesPreview();
    this.tailsAssets = undefined;
    this.characters.clearSonicPreview();
    this.characters.clearTailsPreview();
    if (dom.canvas) dom.canvas.tabIndex = -1;
    this.overlayArt = undefined;
    this.minibossVisuals = undefined;
    this.aiz2BossVisuals = undefined;
    this.superPalettes = undefined;
    this.invincibilityArt = undefined;

    if (dom.clear !== null) dom.clear.hidden = true;
    if (dom.startButton !== null) dom.startButton.hidden = true;
    if (dom.stagePicker !== null) dom.stagePicker.hidden = true;
    if (dom.stageSelect !== null) dom.stageSelect.value = DEFAULT_STAGE_ID;
    if (dom.controlsHint !== null) dom.controlsHint.hidden = true;
    if (dom.dropzone !== null) dom.dropzone.hidden = false;
    if (dom.romSelectInfo !== null) dom.romSelectInfo.hidden = false;
    if (dom.romTabNote !== null) dom.romTabNote.hidden = false;
  }

  /**
   * Reads `id` from the verified ROM without touching the active stage and returns the commit that
   * publishes it. A failed read throws before anything changes.
   */
  prepareStage(id: StageId): () => void {
    if (!this.rom) throw new Error('No verified ROM in this session');
    const rom = this.rom;
    const definition = STAGE_DEFINITIONS[id];
    const assets = createStageAssets();
    loadStageAssets(definition, rom, assets, () => {});
    return () => {
      const running = this.bgm;
      const fromAiz1 = this.stageDefinition.id === 'aiz1';
      Object.assign(this.stage, assets);
      this.stageDefinition = definition;
      // A música de AIZ1 só troca de tema em jogo (AIZ1 para AIZ2). Nos demais casos o
      // player é refeito para a fase, e uma música ausente deixa a fase muda, nunca em AIZ.
      if (running && fromAiz1 && id === 'aiz2') {
        if (!running.selectAiz2()) {
          running.stop();
          this.bgm = undefined;
        }
        return;
      }
      running?.stop();
      this.bgm = createBgmPlayer(rom, definition.music);
    };
  }

  /** Seletor de fase do menu: troca os recursos da fase; em falha mantém a fase atual. */
  selectStage(id: StageId): boolean {
    if (!this.rom) return false;
    if (id === this.stageDefinition.id) return true;
    try {
      this.prepareStage(id)();
      if (dom.status !== null) dom.status.textContent = 'Fase escolhida. Clique em COMEÇAR JOGO.';
      return true;
    } catch {
      if (dom.stageSelect !== null) dom.stageSelect.value = this.stageDefinition.id;
      if (dom.status !== null) dom.status.textContent = 'Não foi possível ler essa fase da ROM.';
      return false;
    }
  }

  private cancelCurrent(): void {
    this.controller?.abort();
    this.controller = undefined;
    if (dom.cancel !== null) dom.cancel.hidden = true;
  }

  /** ROM-derived art shared by every stage; runs between the level and the stage tables. */
  private loadSharedAssets(image: Uint8Array): void {
    this.normalSonicAnims = extractSonicAnimations(image);
    this.superSonicAnims = extractSonicAnimations(image, true);
    this.tailsAssets = image.byteLength >= TAILS_MIN_ROM_SIZE ? extractTailsSpriteAssets(image) : undefined;
    this.knucklesAssets = extractKnucklesSpriteAssets(image);
    const idle = this.knucklesAssets.scripts[5]?.frames[0];
    const knucklesStand = idle === undefined ? undefined : this.knucklesAssets.frames[idle];
    if (knucklesStand) this.characters.drawKnucklesPreview(knucklesStand, this.knucklesAssets.normalPalette);
    this.superPalettes = readSuperSonicPalettes(image);
    const palette = this.stage.level?.palette;
    if (palette !== undefined) this.characters.drawSonicPreview(this.normalSonicAnims.stand, palette);
    if (this.tailsAssets !== undefined) {
      const stand = this.tailsAssets.bodyFrames[TAILS_KEY_FRAMES.STAND];
      const idleTail = this.tailsAssets.tailFrames[TAILS_KEY_FRAMES.TAIL_IDLE_FIRST];
      if (stand !== undefined) {
        this.characters.drawTailsPreview(stand, idleTail, this.tailsAssets.normalPalette);
      }
    }
    this.overlayArt = extractOverlayArt(image);
    this.invincibilityArt = unpackInvincibilityArt(image);
    if (image.length >= AIZ1_MINIBOSS_MIN_ROM_SIZE) {
      try {
        this.minibossVisuals = readMinibossVisuals(image, extractAiz1MinibossArt(image));
      } catch {
        this.minibossVisuals = undefined;
      }
    }
    try {
      this.aiz2BossVisuals = { sprites: readAiz2BossSprites(image), tables: readAiz2BossTables(image) };
    } catch {
      // ROM sem a metade Sonic 3 ou com tabela fora do formato: a AIZ2 segue sem a cena do chefe.
      this.aiz2BossVisuals = undefined;
    }
  }

  private onRomReady(image: Uint8Array, fromServer = false): void {
    this.rom = image;
    this.bgm?.stop();
    this.bgm = undefined;
    try {
      loadStageAssets(this.stageDefinition, image, this.stage, () => { this.loadSharedAssets(image); });
      this.bgm = createBgmPlayer(image, this.stageDefinition.music);
    } catch {
      // Falls back to synthetic level if ROM slice is invalid
    }
    if (dom.dropzone !== null) dom.dropzone.hidden = true;
    if (dom.romSelectInfo !== null) dom.romSelectInfo.hidden = true;
    if (dom.romTabNote !== null) dom.romTabNote.hidden = true;
    if (dom.startButton !== null) dom.startButton.hidden = false;
    if (dom.stageSelect !== null) dom.stageSelect.value = this.stageDefinition.id;
    if (dom.stagePicker !== null) dom.stagePicker.hidden = false;
    if (dom.controlsHint !== null) dom.controlsHint.hidden = false;
    if (dom.clear !== null) dom.clear.hidden = fromServer;
    if (dom.status !== null) {
      dom.status.textContent = fromServer
        ? 'Escolha seu personagem e clique em COMEÇAR JOGO.'
        : 'ROM carregada com sucesso! Clique em COMEÇAR JOGO para jogar.';
    }
  }

  private async checkServerRom(): Promise<void> {
    const current = new AbortController();
    this.controller = current;
    try {
      const res = await fetch('/api/rom', { signal: current.signal });
      if (res.status !== 200) return;
      const buffer = await res.arrayBuffer();
      const image = await verifyRomBytes(new Uint8Array(buffer));
      if (this.controller !== current || current.signal.aborted) {
        image.fill(0);
        return;
      }
      this.onRomReady(image, true);
    } catch {
      // Fall back quietly to manual file selection.
    } finally {
      if (this.controller === current) this.controller = undefined;
    }
  }

  private async selectFiles(files: readonly File[]): Promise<void> {
    if (files.length === 0) return;
    this.cancelCurrent();
    this.release();
    const current = new AbortController();
    this.controller = current;
    if (dom.status !== null) dom.status.textContent = 'Checking your ROM...';
    if (dom.cancel !== null) dom.cancel.hidden = false;
    try {
      const image = await loadRom(files, current.signal);
      if (this.controller !== current || current.signal.aborted) {
        image.fill(0);
        return;
      }
      this.onRomReady(image);
    } catch (error) {
      if (this.controller !== current) return;
      if (dom.status !== null) {
        dom.status.textContent =
          error instanceof RomError ? error.message : 'Unable to read or verify the selected files. Try again.';
      }
    } finally {
      if (this.controller === current) {
        this.controller = undefined;
        if (dom.cancel !== null) dom.cancel.hidden = true;
      }
    }
  }
}
