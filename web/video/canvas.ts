// Canvas display presentation and integer scaling in web shell.
// Clean-room specification: docs/platform/ARCHITECTURE.md:274-288 (W3 Video).

import { SCREEN_HEIGHT, SCREEN_WIDTH, type SceneFrame } from '../../src/core/frame/scene.ts';
import { SoftwareRenderer } from '../../src/render/renderer.ts';
import { applyFrameEffects, type FrameEffectsState } from './effects.ts';

export interface IntegerScale {
  readonly factor: number;
  readonly cssWidth: number;
  readonly cssHeight: number;
}

/**
 * Calculates the maximum integer scaling factor that fits the 320x224 frame into the viewport,
 * preserving square pixels on high-DPI displays without fractional blurring.
 */
export function computeIntegerScale(
  viewportWidth: number,
  viewportHeight: number,
  devicePixelRatio: number,
): IntegerScale {
  const dpr = Math.max(1, devicePixelRatio);
  const deviceWidth = Math.floor(viewportWidth * dpr);
  const deviceHeight = Math.floor(viewportHeight * dpr);

  const factorX = Math.floor(deviceWidth / SCREEN_WIDTH);
  const factorY = Math.floor(deviceHeight / SCREEN_HEIGHT);
  const factor = Math.max(1, Math.min(factorX, factorY));

  const cssWidth = (SCREEN_WIDTH * factor) / dpr;
  const cssHeight = (SCREEN_HEIGHT * factor) / dpr;

  return { factor, cssWidth, cssHeight };
}

export class CanvasPresenter {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly imageData: ImageData;
  readonly framebuffer: Uint32Array;
  readonly renderer: SoftwareRenderer;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    canvas.width = SCREEN_WIDTH;
    canvas.height = SCREEN_HEIGHT;
    canvas.style.imageRendering = 'pixelated';

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Unable to obtain 2D canvas context with alpha: false');
    }
    this.ctx = ctx;

    this.imageData = ctx.createImageData(SCREEN_WIDTH, SCREEN_HEIGHT);
    this.framebuffer = new Uint32Array(this.imageData.data.buffer);
    this.renderer = new SoftwareRenderer();
  }

  /**
   * Renders the scene into the framebuffer and presents it onto the canvas with zero allocations.
   */
  present(scene: SceneFrame, effects?: FrameEffectsState): void {
    this.renderer.render(scene, this.framebuffer);
    if (effects !== undefined) {
      applyFrameEffects(this.framebuffer, effects);
    }
    this.ctx.putImageData(this.imageData, 0, 0);
  }

  /**
   * Updates CSS dimensions based on integer scaling calculation.
   */
  applyScale(viewportWidth: number, viewportHeight: number, devicePixelRatio: number): IntegerScale {
    const scale = computeIntegerScale(viewportWidth, viewportHeight, devicePixelRatio);
    this.canvas.style.width = `${scale.cssWidth}px`;
    this.canvas.style.height = `${scale.cssHeight}px`;
    return scale;
  }
}
