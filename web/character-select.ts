// Character selection screen: radio cards, ROM-derived Sonic preview and lazy Ghost art loading.
import { CHARACTER_GHOST, CHARACTER_SONIC } from '../src/core/state/types.ts';
import type { SonicSpriteFrame } from '../src/original/sonic-sprites.ts';
import { dom } from './dom.ts';
import { drawCharacterPreview } from './video/character-preview.ts';
import { loadGhostArt, type GhostArt } from './video/ghost.ts';

export class CharacterSelect {
  /** Ghost art once loaded; undefined while unavailable. */
  ghostArt: GhostArt | undefined;
  private loadingGhost = false;
  private readonly ghostChoice = document.querySelector<HTMLInputElement>('#character-ghost');
  private readonly sonicChoice = document.querySelector<HTMLInputElement>('#character-sonic');
  private readonly sonicPreview = document.querySelector<HTMLCanvasElement>('#preview-sonic');
  private readonly ghostPreview = document.querySelector<HTMLCanvasElement>('#preview-ghost');
  private readonly ghostStatus = document.querySelector<HTMLElement>('#ghost-art-status');

  /** Wires the radio cards and starts loading the Ghost art in the background. */
  bind(): void {
    this.ghostChoice?.addEventListener('click', () => { void this.prepareGhost(); });
    this.ghostChoice?.addEventListener('change', () => { this.syncStartButton(); });
    this.sonicChoice?.addEventListener('change', () => { this.syncStartButton(); });
    void this.prepareGhost();
  }

  /** Character id of the card currently checked (Sonic is the default). */
  selectedCharacterId(): number {
    return this.ghostChoice?.checked ? CHARACTER_GHOST : CHARACTER_SONIC;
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
