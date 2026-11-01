// Minimal software renderer in 320x224 for Mega Drive / Genesis frame contracts.
// Clean-room specification: docs/platform/ARCHITECTURE.md:153-174 and docs/research/hardware.md:195-230.
// ADR-0014, ADR-0016, ADR-0019 (v2 A2), ADR-0024 (Q7).

import {
  COLORS_PER_LINE,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  TILE_HFLIP_BIT,
  TILE_ID_MASK,
  TILE_PALETTE_SHIFT,
  TILE_PRIORITY_BIT,
  TILE_VFLIP_BIT,
  TOTAL_PALETTE_COLORS,
  type PlaneDefinition,
  type SceneFrame,
  type SpriteDefinition,
} from '../core/frame/scene.ts';
import { CRAM_TO_RGBA_LUT } from './color.ts';

const MAX_SPRITES_PER_FRAME_HARDWARE = 80;
const MAX_SPRITES_PER_LINE_HARDWARE = 20;

export class SoftwareRenderer {
  readonly framebuffer: Uint32Array;
  private readonly activePaletteRgba = new Uint32Array(TOTAL_PALETTE_COLORS);
  private readonly lineSprites: SpriteDefinition[] = [];

  constructor() {
    this.framebuffer = new Uint32Array(SCREEN_WIDTH * SCREEN_HEIGHT);
  }

  /**
   * Renders the given scene frame into a 320x224 Uint32Array framebuffer.
   * If target is provided, writes to target; otherwise writes to this.framebuffer.
   * Performs zero object allocations during the render loop.
   */
  render(scene: SceneFrame, target?: Uint32Array): Uint32Array {
    const out = target ?? this.framebuffer;
    const tiles = scene.tiles;
    const planeA = scene.planeA;
    const planeB = scene.planeB;
    const sprites = scene.sprites;
    const basePalette = scene.palette;
    const swaps = scene.paletteSwaps;
    const bgColorIndex = scene.backgroundColorIndex & (TOTAL_PALETTE_COLORS - 1);
    const spriteLimits = scene.spriteLimits;

    // Cache active palette conversion
    let currentSwapIdx = -1;
    this.updatePaletteRgba(basePalette);

    const maxFrameSprites = sprites
      ? spriteLimits
        ? Math.min(sprites.length, MAX_SPRITES_PER_FRAME_HARDWARE)
        : sprites.length
      : 0;

    for (let y = 0; y < SCREEN_HEIGHT; y++) {
      // Check scanline palette swap
      if (swaps !== undefined && swaps.length > 0) {
        let activeSwapIdx = -1;
        for (let s = 0; s < swaps.length; s++) {
          const swap = swaps[s];
          if (swap !== undefined && swap.line <= y) {
            activeSwapIdx = s;
          }
        }
        if (activeSwapIdx !== currentSwapIdx) {
          currentSwapIdx = activeSwapIdx;
          const pal = activeSwapIdx >= 0 && swaps[activeSwapIdx] !== undefined
            ? swaps[activeSwapIdx]!.palette
            : basePalette;
          this.updatePaletteRgba(pal);
        }
      }

      const bgPixelRgba = this.activePaletteRgba[bgColorIndex] ?? 0;

      // Collect active sprites for this scanline
      this.lineSprites.length = 0;
      if (sprites !== undefined && maxFrameSprites > 0) {
        for (let i = 0; i < maxFrameSprites; i++) {
          const sp = sprites[i];
          if (sp === undefined) continue;
          const spHeight = sp.heightTiles << 3;
          if (y >= sp.y && y < sp.y + spHeight) {
            this.lineSprites.push(sp);
            if (spriteLimits && this.lineSprites.length === MAX_SPRITES_PER_LINE_HARDWARE) {
              break;
            }
          }
        }
      }

      const lineOffset = y * SCREEN_WIDTH;

      // Scanline pixel rendering
      for (let x = 0; x < SCREEN_WIDTH; x++) {
        let pixelColor = 0;
        let found = false;

        // 1. High-priority Sprites (earliest sprite in list has highest sprite priority)
        if (this.lineSprites.length > 0) {
          for (let s = 0; s < this.lineSprites.length; s++) {
            const sp = this.lineSprites[s];
            if (sp === undefined || !sp.priority) continue;
            const spColor = this.sampleSpritePixel(sp, tiles, x, y);
            if (spColor !== 0) {
              pixelColor = spColor;
              found = true;
              break;
            }
          }
        }

        // 2. High-priority Plane A
        if (!found && planeA !== undefined) {
          const paColor = this.samplePlanePixel(planeA, tiles, x, y, true);
          if (paColor !== 0) {
            pixelColor = paColor;
            found = true;
          }
        }

        // 3. High-priority Plane B
        if (!found && planeB !== undefined) {
          const pbColor = this.samplePlanePixel(planeB, tiles, x, y, true);
          if (pbColor !== 0) {
            pixelColor = pbColor;
            found = true;
          }
        }

        // 4. Low-priority Sprites
        if (!found && this.lineSprites.length > 0) {
          for (let s = 0; s < this.lineSprites.length; s++) {
            const sp = this.lineSprites[s];
            if (sp === undefined || sp.priority) continue;
            const spColor = this.sampleSpritePixel(sp, tiles, x, y);
            if (spColor !== 0) {
              pixelColor = spColor;
              found = true;
              break;
            }
          }
        }

        // 5. Low-priority Plane A
        if (!found && planeA !== undefined) {
          const paColor = this.samplePlanePixel(planeA, tiles, x, y, false);
          if (paColor !== 0) {
            pixelColor = paColor;
            found = true;
          }
        }

        // 6. Low-priority Plane B
        if (!found && planeB !== undefined) {
          const pbColor = this.samplePlanePixel(planeB, tiles, x, y, false);
          if (pbColor !== 0) {
            pixelColor = pbColor;
            found = true;
          }
        }

        // 7. Background Color
        if (!found) {
          pixelColor = bgPixelRgba;
        }

        out[lineOffset + x] = pixelColor;
      }
    }

    return out;
  }

  private updatePaletteRgba(palette: Uint16Array): void {
    const len = Math.min(palette.length, TOTAL_PALETTE_COLORS);
    for (let i = 0; i < len; i++) {
      const entry = palette[i] ?? 0;
      this.activePaletteRgba[i] = CRAM_TO_RGBA_LUT[entry & 0x0fff] ?? 0;
    }
  }

  private sampleSpritePixel(
    sp: SpriteDefinition,
    tiles: Uint8Array,
    screenX: number,
    screenY: number,
  ): number {
    const spWidth = sp.widthTiles << 3;
    const spHeight = sp.heightTiles << 3;

    if (screenX < sp.x || screenX >= sp.x + spWidth) {
      return 0;
    }

    let lx = screenX - sp.x;
    let ly = screenY - sp.y;

    if (sp.hflip) {
      lx = spWidth - 1 - lx;
    }
    if (sp.vflip) {
      ly = spHeight - 1 - ly;
    }

    // Mega Drive sprites are stored in column-major tile order
    const tileCol = lx >> 3;
    const tileRow = ly >> 3;
    const tileOffset = tileCol * sp.heightTiles + tileRow;
    const tileId = sp.baseTileId + tileOffset;

    const px = lx & 7;
    const py = ly & 7;

    const tileByteOffset = (tileId << 6) | (py << 3) | px;
    if (tileByteOffset >= tiles.length) {
      return 0;
    }

    const rawColor = tiles[tileByteOffset];
    if (rawColor === undefined) {
      return 0;
    }
    const colorIdx = rawColor & 0x0f;
    if (colorIdx === 0) {
      return 0; // Transparent pixel
    }

    const cramIdx = ((sp.palette & 3) << 4) | colorIdx;
    return this.activePaletteRgba[cramIdx] ?? 0;
  }

  private samplePlanePixel(
    plane: PlaneDefinition,
    tiles: Uint8Array,
    screenX: number,
    screenY: number,
    requirePriority: boolean,
  ): number {
    const planePixelWidth = plane.widthTiles << 3;
    const planePixelHeight = plane.heightTiles << 3;

    if (planePixelWidth === 0 || planePixelHeight === 0) {
      return 0;
    }

    const hscroll = screenY < plane.hscroll.length ? (plane.hscroll[screenY] ?? 0) : 0;
    const col16 = screenX >> 4;
    const vscroll = col16 < plane.vscroll.length ? (plane.vscroll[col16] ?? 0) : 0;

    let planeX = (screenX - hscroll) % planePixelWidth;
    if (planeX < 0) planeX += planePixelWidth;

    let planeY = (screenY + vscroll) % planePixelHeight;
    if (planeY < 0) planeY += planePixelHeight;

    const tileX = planeX >> 3;
    const tileY = planeY >> 3;
    const entryIdx = tileY * plane.widthTiles + tileX;

    if (entryIdx >= plane.entries.length) {
      return 0;
    }

    const entry = plane.entries[entryIdx];
    if (entry === undefined) {
      return 0;
    }

    const isPriority = (entry & TILE_PRIORITY_BIT) !== 0;
    if (isPriority !== requirePriority) {
      return 0;
    }

    const tileId = entry & TILE_ID_MASK;
    const palette = (entry >> TILE_PALETTE_SHIFT) & 3;
    const hflip = (entry & TILE_HFLIP_BIT) !== 0;
    const vflip = (entry & TILE_VFLIP_BIT) !== 0;

    let px = planeX & 7;
    let py = planeY & 7;

    if (hflip) px = 7 - px;
    if (vflip) py = 7 - py;

    const tileByteOffset = (tileId << 6) | (py << 3) | px;
    if (tileByteOffset >= tiles.length) {
      return 0;
    }

    const rawColor = tiles[tileByteOffset];
    if (rawColor === undefined) {
      return 0;
    }
    const colorIdx = rawColor & 0x0f;
    if (colorIdx === 0) {
      return 0; // Transparent pixel
    }

    const cramIdx = (palette * COLORS_PER_LINE) + colorIdx;
    return this.activePaletteRgba[cramIdx] ?? 0;
  }
}
