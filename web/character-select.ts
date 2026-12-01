// Character selection screen: radio cards, ROM-derived Sonic/Tails previews and lazy Ghost art loading.
import { CHARACTER_GHOST, CHARACTER_KNUCKLES, CHARACTER_SONIC, CHARACTER_TAILS } from '../src/core/state/types.ts';
import type { SonicSpriteFrame } from '../src/original/sonic-sprites.ts';
import { dom } from './dom.ts';
import { drawCharacterPreview } from './video/character-preview.ts';
import { loadGhostArt, type GhostArt } from './video/ghost.ts';

export class CharacterSelect {
  /** Ghost art once loaded; undefined while unavailable. */
  ghostArt: GhostArt | undefined;
  private loadingGhost = false;
  private readonly ghostChoice = document.querySelector<HTMLInputElement>('#character-ghost');
  private readonly knucklesChoice = document.querySelector<HTMLInputElement>('#character-knuckles');
  private readonly knucklesPreview = document.querySelector<HTMLCanvasElement>('#preview-knuckles');
  private readonly knucklesIcon = document.querySelector<HTMLCanvasElement>('#hud-knuckles-preview');
  private readonly tailsChoice = document.querySelector<HTMLInputElement>('#character-tails');
  private readonly sonicChoice = document.querySelector<HTMLInputElement>('#character-sonic');
  private readonly sonicPreview = document.querySelector<HTMLCanvasElement>('#preview-sonic');
  private readonly tailsPreview = document.querySelector<HTMLCanvasElement>('#preview-tails');
  private readonly ghostPreview = document.querySelector<HTMLCanvasElement>('#preview-ghost');
  private readonly ghostStatus = document.querySelector<HTMLElement>('#ghost-art-status');

  /** Wires the radio cards and starts loading the Ghost art in the background. */
  bind(): void {
    this.ghostChoice?.addEventListener('click', () => { void this.prepareGhost(); });
    this.ghostChoice?.addEventListener('change', () => { this.syncStartButton(); });
    this.knucklesChoice?.addEventListener('change', () => { this.syncStartButton(); });
    this.tailsChoice?.addEventListener('change', () => { this.syncStartButton(); });
    this.sonicChoice?.addEventListener('change', () => { this.syncStartButton(); });
    void this.prepareGhost();
  }

  /** Character id of the card currently checked (Sonic is the default). */
  selectedCharacterId(): number {
    if (this.knucklesChoice?.checked) return CHARACTER_KNUCKLES;
    if (this.tailsChoice?.checked) return CHARACTER_TAILS;
    if (this.ghostChoice?.checked) return CHARACTER_GHOST;
    return CHARACTER_SONIC;
  }

  drawKnucklesPreview(frame: SonicSpriteFrame, palette: Uint16Array): void {
    drawCharacterPreview(this.knucklesPreview, frame, palette);
    const ctx = this.knucklesIcon?.getContext('2d');
    if (ctx && this.knucklesPreview && this.knucklesIcon) {
      ctx.clearRect(0, 0, this.knucklesIcon.width, this.knucklesIcon.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.knucklesPreview, 0, 0, this.knucklesIcon.width, this.knucklesIcon.height);
    }
  }

  clearKnucklesPreview(): void {
    for (const canvas of [this.knucklesPreview, this.knucklesIcon]) {
      if (!canvas) continue;
      canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
      delete canvas.dataset.ready;
    }
  }

  /** Draws the Sonic card preview from the verified ROM. */
  drawSonicPreview(frame: SonicSpriteFrame, palette: Uint16Array): void {
    drawCharacterPreview(this.sonicPreview, frame, palette);
  }

  /** Erases the ROM-derived Sonic preview. */
  clearSonicPreview(): void {
    const preview = this.sonicPreview;
    if (preview) {
      preview.getContext('2d')?.clearRect(0, 0, preview.width, preview.height);
      delete preview.dataset.ready;
    }
  }

  /** Draws the Tails card and HUD icon previews from the verified ROM (tail behind body). */
  drawTailsPreview(
    bodyFrame: SonicSpriteFrame,
    tailFrame: SonicSpriteFrame | undefined,
    palette: Uint16Array,
  ): void {
    drawCharacterPreview(this.tailsPreview, bodyFrame, palette, tailFrame);
    const icon = document.querySelector<HTMLCanvasElement>('#hud-tails-preview');
    if (icon && this.tailsPreview) {
      const ctx = icon.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, icon.width, icon.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.tailsPreview, 0, 0, icon.width, icon.height);
      }
    }
  }

  /** Erases the ROM-derived Tails card and HUD previews. */
  clearTailsPreview(): void {
    const preview = this.tailsPreview;
    if (preview) {
      preview.getContext('2d')?.clearRect(0, 0, preview.width, preview.height);
      delete preview.dataset.ready;
    }
    const icon = document.querySelector<HTMLCanvasElement>('#hud-tails-preview');
    if (icon) {
      icon.getContext('2d')?.clearRect(0, 0, icon.width, icon.height);
    }
  }

  /** Loads the Ghost art once; a failed attempt can be retried by selecting Ghost again. */
  async prepareGhost(): Promise<void> {
    if (this.loadingGhost || this.ghostArt) return;
    this.loadingGhost = true;
    this.syncStartButton();
    if (this.ghostStatus) this.ghostStatus.textContent = '';
    try {
      const art = await loadGhostArt();
      this.ghostArt = art;
      drawCharacterPreview(this.ghostPreview, art.frame('idle-01'), art.normalPalette);
      const icon = document.querySelector<HTMLCanvasElement>('#hud-ghost-preview');
      if (icon && this.ghostPreview) {
        const ctx = icon.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(this.ghostPreview, 0, 0, icon.width, icon.height);
        }
      }
    } catch {
      this.ghostArt = undefined;
      if (this.ghostStatus) {
        this.ghostStatus.textContent = 'Arte indisponível. Selecione Ghost novamente para tentar carregar.';
      }
    } finally {
      this.loadingGhost = false;
      this.syncStartButton();
    }
  }

  private syncStartButton(): void {
    if (dom.startButton) dom.startButton.disabled = !!this.ghostChoice?.checked && this.loadingGhost;
  }
}
