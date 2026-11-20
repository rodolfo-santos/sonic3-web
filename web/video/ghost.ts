// The artist's atlas and catalog are documented in docs/specs/characters/ghost/README.md.
import type { SonicSpriteFrame, SonicSpritePiece } from '../../src/original/sonic-sprites.ts';

export type GhostMovement = 'idle' | 'wait' | 'walk' | 'run' | 'spin' | 'dash' | 'balance' |
  'skid' | 'stop' | 'push' | 'hurt' | 'fall' | 'death' | 'rope' | 'zipline' | 'hang' |
  'swim' | 'leap' | 'cheer' | 'board';
export type GhostAction = GhostMovement | `super-${GhostMovement}` | 'super' | 'transform';

interface Sequence {
  readonly playback: 'loop' | 'introLoop' | 'once' | 'hold';
  readonly loopFrom?: number;
  readonly steps: readonly { frame: string; ticks: number }[];
}

type Point = readonly [number, number];

export interface GhostSpriteFrame extends SonicSpriteFrame {
  readonly feet: Point;
  readonly grip: Point | undefined;
}

interface CatalogFrame {
  readonly id: string;
  readonly atlas: readonly [number, number, number, number];
  readonly center: Point;
  readonly feet: Point;
  readonly grip?: Point;
  readonly pieces: readonly { x: number; y: number; wTiles: number; hTiles: number; tile: number }[];
}

export interface GhostManifest {
  readonly version: number;
  readonly atlasSize: readonly [number, number];
  readonly cram: Readonly<Record<'normal' | 'alternate' | 'super', readonly string[]>>;
  readonly animations: Readonly<Record<GhostAction, Sequence>>;
  readonly frames: readonly CatalogFrame[];
}

function readPalette(words: readonly string[]): Uint16Array {
  if (words.length !== 16 || words.some(word => !/^0x[0-9a-f]{4}$/i.test(word))) {
    throw new Error('Invalid Ghost palette');
  }
  return Uint16Array.from(words, Number);
}

function indexAtlas(pixels: Uint8ClampedArray, palette: Uint16Array): Uint8Array {
  const rgbToIndex = new Map<number, number>();
  // PNG channels use the artist's linear 3-bit ramp. Index zero is identified by alpha.
  const channel = (word: number, shift: number) => Math.round(((word >> shift) & 7) * 255 / 7);
  for (let i = 1; i < palette.length; i++) {
    const word = palette[i]!;
    rgbToIndex.set((channel(word, 1) << 16) | (channel(word, 5) << 8) | channel(word, 9), i);
  }
  const indices = new Uint8Array(pixels.length / 4);
  for (let i = 0; i < indices.length; i++) {
    const at = i * 4;
    if (pixels[at + 3] === 0) continue;
    const rgb = (pixels[at]! << 16) | (pixels[at + 1]! << 8) | pixels[at + 2]!;
    const index = rgbToIndex.get(rgb);
    if (index === undefined || pixels[at + 3] !== 255) throw new Error('Unknown Ghost atlas color');
    indices[i] = index;
  }
  return indices;
}

function extractFrame(data: CatalogFrame, frameId: number, atlas: Uint8Array, stride: number): GhostSpriteFrame {
  const [left, top, width, height] = data.atlas;
  if (left < 0 || top < 0 || left + width > stride || (top + height) * stride > atlas.length) {
    throw new Error(`Ghost frame is outside the atlas: ${data.id}`);
  }
  const tileCount = data.pieces.reduce((total, p) => total + p.wTiles * p.hTiles, 0);
  const tiles = new Uint8Array(tileCount * 64);
  const pieces: SonicSpritePiece[] = [];
  for (const p of data.pieces) {
    const x = data.center[0] + p.x;
    const y = data.center[1] + p.y;
    if (x < 0 || y < 0 || x + p.wTiles * 8 > width || y + p.hTiles * 8 > height ||
        p.tile < 0 || p.tile + p.wTiles * p.hTiles > tileCount) {
      throw new Error(`Invalid Ghost sprite piece in ${data.id}`);
    }
    for (let col = 0; col < p.wTiles; col++) {
      for (let row = 0; row < p.hTiles; row++) {
        const tile = p.tile + col * p.hTiles + row;
        for (let line = 0; line < 8; line++) {
          const source = (top + y + row * 8 + line) * stride + left + x + col * 8;
          tiles.set(atlas.subarray(source, source + 8), tile * 64 + line * 8);
        }
      }
    }
    pieces.push({ xOffset: p.x, yOffset: p.y, widthTiles: p.wTiles, heightTiles: p.hTiles,
      tileIndex: p.tile, palette: 4, hflip: false, vflip: false, priority: false });
  }
  const relative = (point: Point): Point => [point[0] - data.center[0], point[1] - data.center[1]];
  return { frameId, pieces, tiles, tileCount, feet: relative(data.feet), grip: data.grip && relative(data.grip) };
}

/** Align edge anchors to the stage contact. Mirroring a center-relative edge offset negates X. */
export function placeGhostFrame(
  frame: GhostSpriteFrame, facingLeft: boolean, target: { kind: 'grip' | 'push'; x: number; y: number },
): { x: number; y: number } | undefined {
  if (!frame.grip) return undefined;
  const [handX, handY] = frame.grip;
  return { x: target.x - (facingLeft ? -handX : handX), y: target.y - (target.kind === 'push' ? frame.feet[1] : handY) };
}

export class GhostArt {
  readonly normalPalette: Uint16Array;
  readonly alternatePalette: Uint16Array;
  readonly superPalette: Uint16Array;
  readonly animations: GhostManifest['animations'];
  private readonly frames = new Map<string, GhostSpriteFrame>();

  constructor(manifest: GhostManifest, pixels: Uint8ClampedArray) {
    const [width, height] = manifest.atlasSize;
    if (manifest.version !== 1 || pixels.length !== width * height * 4) throw new Error('Invalid Ghost atlas');
    this.normalPalette = readPalette(manifest.cram.normal);
    this.alternatePalette = readPalette(manifest.cram.alternate);
    this.superPalette = readPalette(manifest.cram.super);
    const atlas = indexAtlas(pixels, this.normalPalette);
    for (const [i, frame] of manifest.frames.entries()) this.frames.set(frame.id, extractFrame(frame, i, atlas, width));
    this.animations = manifest.animations;
  }

  frame(id: string): GhostSpriteFrame {
    const found = this.frames.get(id);
    if (!found) throw new Error(`Unknown Ghost frame: ${id}`);
    return found;
  }
}

export class GhostAnimation {
  private readonly art: GhostArt;
  private action: GhostAction | undefined;
  private index = 0;
  private elapsed = 0;

  constructor(art: GhostArt) {
    this.art = art;
  }

  reset(): void {
    this.action = undefined;
    this.index = 0;
    this.elapsed = 0;
  }

  /** Returns the frame to display for one simulation tick. A new action starts at tick zero. */
  step(action: GhostAction): GhostSpriteFrame {
    if (this.action !== action) {
      this.reset();
      this.action = action;
    }
    const sequence = this.art.animations[action];
    const step = sequence.steps[this.index]!;
    const frame = this.art.frame(step.frame);
    if (++this.elapsed >= step.ticks) {
      this.elapsed = 0;
      if (this.index + 1 < sequence.steps.length) this.index++;
      else if (sequence.playback === 'loop') this.index = 0;
      else if (sequence.playback === 'introLoop') this.index = sequence.loopFrom ?? 0;
    }
    return frame;
  }
}

export async function loadGhostArt(): Promise<GhostArt> {
  const base = '/content/characters/ghost/';
  const image = new Image();
  image.src = base + 'ghost-normal.png';
  const [catalog] = await Promise.all([fetch(base + 'ghost.json'), image.decode()]);
  if (!catalog.ok) throw new Error('Ghost catalog is unavailable');
  const manifest: GhostManifest = await catalog.json();
  if (image.naturalWidth !== manifest.atlasSize[0] || image.naturalHeight !== manifest.atlasSize[1]) {
    throw new Error('Ghost atlas dimensions differ from the catalog');
  }
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Cannot read Ghost atlas colors');
  context.drawImage(image, 0, 0);
  return new GhostArt(manifest, context.getImageData(0, 0, canvas.width, canvas.height).data);
}
