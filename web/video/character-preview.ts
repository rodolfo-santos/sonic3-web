import { buildSonicSprites, type SonicSpriteFrame } from '../../src/original/sonic-sprites.ts';
import { cramToRgba } from '../../src/render/color.ts';

function blitPreviewFrame(
  pixels: Uint32Array,
  size: number,
  frame: SonicSpriteFrame,
  palette: Uint16Array,
): void {
  const sprites = buildSonicSprites(frame, size / 2, size / 2, false, 0);
  for (const piece of sprites.reverse()) {
    const width = piece.widthTiles * 8;
    const height = piece.heightTiles * 8;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const dx = piece.x + x;
        const dy = piece.y + y;
        if (dx < 0 || dy < 0 || dx >= size || dy >= size) continue;
        const px = piece.hflip ? width - 1 - x : x;
        const py = piece.vflip ? height - 1 - y : y;
        const tile = piece.baseTileId + (px >> 3) * piece.heightTiles + (py >> 3);
        const index = frame.tiles[tile * 64 + (py & 7) * 8 + (px & 7)] ?? 0;
        if (index) pixels[dy * size + dx] = cramToRgba(palette[(piece.palette & 3) * 16 + index] ?? 0);
      }
    }
  }
}

// Draw into transparent canvas memory. ROM-derived previews (Sonic, Tails) come only from the verified ROM.
export function drawCharacterPreview(
  canvas: HTMLCanvasElement | null,
  frame: SonicSpriteFrame,
  palette: Uint16Array,
  behindFrame?: SonicSpriteFrame,
): void {
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  const size = 64;
  const data = ctx.createImageData(size, size);
  const pixels = new Uint32Array(data.data.buffer);
  if (behindFrame !== undefined && behindFrame.pieces.length > 0) {
    blitPreviewFrame(pixels, size, behindFrame, palette);
  }
  blitPreviewFrame(pixels, size, frame, palette);
  ctx.putImageData(data, 0, 0);
  canvas.dataset.ready = 'true';
}
