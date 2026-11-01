// Frame contract: scene representation for the renderer.
// Clean-room specification: docs/platform/ARCHITECTURE.md:153-174 and docs/research/hardware.md:195-230.
// ADR-0019 v2 (item A2) and ADR-0024 (item Q7).

export const SCREEN_WIDTH = 320;
export const SCREEN_HEIGHT = 224;
export const TILE_SIZE = 8;
export const TILE_PIXELS = 64;
export const PALETTE_LINES = 4;
export const COLORS_PER_LINE = 16;
export const TOTAL_PALETTE_COLORS = 64;

// Tile entry bit layout (32-bit integer for extensibility beyond 2048 tiles):
// bits 0..15: tile index (0..65535)
// bits 16..17: palette index (0..3)
// bit 18: horizontal flip
// bit 19: vertical flip
// bit 20: priority (0 = low, 1 = high)
export const TILE_ID_MASK = 0xffff;
export const TILE_PALETTE_SHIFT = 16;
export const TILE_PALETTE_MASK = 0x30000;
export const TILE_HFLIP_BIT = 0x40000;
export const TILE_VFLIP_BIT = 0x80000;
export const TILE_PRIORITY_BIT = 0x100000;

export function makeTileEntry(
  tileId: number,
  palette: number = 0,
  hflip: boolean = false,
  vflip: boolean = false,
  priority: boolean = false,
): number {
  let val = tileId & TILE_ID_MASK;
  val |= (palette & 3) << TILE_PALETTE_SHIFT;
  if (hflip) val |= TILE_HFLIP_BIT;
  if (vflip) val |= TILE_VFLIP_BIT;
  if (priority) val |= TILE_PRIORITY_BIT;
  return val;
}

export function entryTileId(entry: number): number {
  return entry & TILE_ID_MASK;
}

export function entryPalette(entry: number): number {
  return (entry >> TILE_PALETTE_SHIFT) & 3;
}

export function entryHFlip(entry: number): boolean {
  return (entry & TILE_HFLIP_BIT) !== 0;
}

export function entryVFlip(entry: number): boolean {
  return (entry & TILE_VFLIP_BIT) !== 0;
}

export function entryPriority(entry: number): boolean {
  return (entry & TILE_PRIORITY_BIT) !== 0;
}

export interface PlaneDefinition {
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly entries: Int32Array;
  readonly hscroll: Int16Array;
  readonly vscroll: Int16Array;
}

export interface SpriteDefinition {
  readonly x: number;
  readonly y: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly baseTileId: number;
  readonly palette: number;
  readonly hflip: boolean;
  readonly vflip: boolean;
  readonly priority: boolean;
}

export interface PaletteSwap {
  readonly line: number;
  readonly palette: Uint16Array;
}

export interface SceneFrame {
  readonly tiles: Uint8Array;
  readonly planeA?: PlaneDefinition;
  readonly planeB?: PlaneDefinition;
  readonly sprites?: readonly SpriteDefinition[];
  readonly palette: Uint16Array;
  readonly paletteSwaps?: readonly PaletteSwap[];
  readonly backgroundColorIndex: number;
  readonly spriteLimits: boolean;
}
