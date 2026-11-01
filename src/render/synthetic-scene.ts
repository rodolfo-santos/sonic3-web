// Demonstrable synthetic scene definition for testing and web shell presentation.
// Clean-room synthetic test data (ADR-0010, ADR-0018, ADR-0019).

import {
  SCREEN_HEIGHT,
  makeTileEntry,
  type PlaneDefinition,
  type SceneFrame,
  type SpriteDefinition,
} from '../core/frame/scene.ts';

export function createSyntheticScene(): SceneFrame {
  // 64 tiles total (each 64 bytes)
  const tiles = new Uint8Array(64 * 64);

  // Palette with 4 lines of 16 colors (64 entries)
  const palette = new Uint16Array(64);

  // Line 0 (Terrain & Sky):
  // 0: Sky Blue (0x0C42) -> B:6, G:2, R:1
  // 1: Bright Green (0x02C2) -> B:1, G:6, R:1
  // 2: Dark Green (0x0080) -> B:0, G:4, R:0
  // 3: Brown (0x004A) -> B:0, G:2, R:5
  // 4: Dark Brown (0x0026) -> B:0, G:1, R:3
  // 5: White (0x0EEE) -> B:7, G:7, R:7
  palette[0] = 0x0c42;
  palette[1] = 0x02c2;
  palette[2] = 0x0080;
  palette[3] = 0x004a;
  palette[4] = 0x0026;
  palette[5] = 0x0eee;

  // Line 1 (Character - Blue, Red, Gold, White):
  // 1: Sonic Blue (0x0E20)
  // 2: Light Blue (0x0E62)
  // 3: Red (0x000E)
  // 4: White (0x0EEE)
  // 5: Gold (0x00CE)
  palette[16 + 1] = 0x0e20;
  palette[16 + 2] = 0x0e62;
  palette[16 + 3] = 0x000e;
  palette[16 + 4] = 0x0eee;
  palette[16 + 5] = 0x00ce;

  // Line 2 (Distant Mountains):
  // 1: Pale Blue (0x0864)
  // 2: Mountain Blue (0x0642)
  palette[32 + 1] = 0x0864;
  palette[32 + 2] = 0x0642;

  // Tile 1: Grass Top (Row 0-1 bright green, rows 2-7 checkered green/brown)
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const idx = (1 << 6) | (y << 3) | x;
      if (y < 2) {
        tiles[idx] = 1;
      } else if (y < 4) {
        tiles[idx] = ((x + y) & 1) === 0 ? 1 : 2;
      } else {
        tiles[idx] = ((x + y) & 1) === 0 ? 3 : 4;
      }
    }
  }

  // Tile 2: Solid Dirt
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const idx = (2 << 6) | (y << 3) | x;
      tiles[idx] = ((x ^ y) & 2) === 0 ? 3 : 4;
    }
  }

  // Tile 3: Mountain slope / cloud
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const idx = (3 << 6) | (y << 3) | x;
      tiles[idx] = y >= x ? 1 : 0;
    }
  }

  // Tile 4: Character head/body (circular pattern)
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const idx = (4 << 6) | (y << 3) | x;
      const dx = x - 3;
      const dy = y - 3;
      const distSq = dx * dx + dy * dy;
      if (distSq <= 4) {
        tiles[idx] = 2; // Light blue
      } else if (distSq <= 10) {
        tiles[idx] = 1; // Sonic blue
      } else {
        tiles[idx] = 0; // Transparent
      }
    }
  }

  // Plane B: 64x32 background
  const planeB: PlaneDefinition = {
    widthTiles: 64,
    heightTiles: 32,
    entries: new Int32Array(64 * 32),
    hscroll: new Int16Array(SCREEN_HEIGHT),
    vscroll: new Int16Array(20),
  };
  // Gentle parallax H-scroll on Plane B
  for (let y = 0; y < SCREEN_HEIGHT; y++) {
    planeB.hscroll[y] = (y >> 2) & 0x7f;
  }
  // Fill Plane B row 10..18 with mountains (palette 2)
  for (let ty = 10; ty < 18; ty++) {
    for (let tx = 0; tx < 64; tx++) {
      planeB.entries[ty * 64 + tx] = makeTileEntry(3, 2, (tx & 1) !== 0, false, false);
    }
  }

  // Plane A: 64x32 foreground
  const planeA: PlaneDefinition = {
    widthTiles: 64,
    heightTiles: 32,
    entries: new Int32Array(64 * 32),
    hscroll: new Int16Array(SCREEN_HEIGHT),
    vscroll: new Int16Array(20),
  };
  // Ground at row 20 (y = 160)
  for (let tx = 0; tx < 64; tx++) {
    planeA.entries[20 * 64 + tx] = makeTileEntry(1, 0, false, false, false);
    for (let ty = 21; ty < 28; ty++) {
      planeA.entries[ty * 64 + tx] = makeTileEntry(2, 0, false, false, false);
    }
  }
  // Floating platform at row 12 (columns 10..16)
  for (let tx = 10; tx <= 16; tx++) {
    planeA.entries[12 * 64 + tx] = makeTileEntry(1, 0, false, false, true);
  }

  // Sprites
  const sprites: SpriteDefinition[] = [
    // Main character sprite at center (152, 136)
    {
      x: 152,
      y: 136,
      widthTiles: 1,
      heightTiles: 1,
      baseTileId: 4,
      palette: 1,
      hflip: false,
      vflip: false,
      priority: true,
    },
    // Second sprite (mirrored) at (168, 136)
    {
      x: 168,
      y: 136,
      widthTiles: 1,
      heightTiles: 1,
      baseTileId: 4,
      palette: 1,
      hflip: true,
      vflip: false,
      priority: true,
    },
  ];

  return {
    tiles,
    palette,
    planeA,
    planeB,
    sprites,
    backgroundColorIndex: 0,
    spriteLimits: true,
  };
}
