import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  makeTileEntry,
  type PlaneDefinition,
  type SceneFrame,
  type SpriteDefinition,
} from '../core/frame/scene.ts';
import { VDP_COLOR_RAMP, cramToRgba } from './color.ts';
import { SoftwareRenderer } from './renderer.ts';

function createBlankPlane(widthTiles = 64, heightTiles = 32): PlaneDefinition {
  return {
    widthTiles,
    heightTiles,
    entries: new Int32Array(widthTiles * heightTiles),
    hscroll: new Int16Array(SCREEN_HEIGHT),
    vscroll: new Int16Array(20),
  };
}

function createBlankScene(overrides?: Partial<SceneFrame>): SceneFrame {
  return {
    tiles: new Uint8Array(64 * 64),
    palette: new Uint16Array(64),
    backgroundColorIndex: 0,
    spriteLimits: true,
    ...overrides,
  };
}

test('R1: background color fills entire framebuffer', () => {
  const renderer = new SoftwareRenderer();
  const palette = new Uint16Array(64);
  palette[5] = 0x00e0; // Green level 7
  const scene = createBlankScene({ palette, backgroundColorIndex: 5 });

  const fb = renderer.render(scene);
  const expectedColor = cramToRgba(0x00e0);

  assert.equal(fb.length, SCREEN_WIDTH * SCREEN_HEIGHT);
  for (let i = 0; i < fb.length; i++) {
    assert.equal(fb[i], expectedColor);
  }
});

test('R2: tile on Plane B with palette 1 and transparent pixel 0', () => {
  const renderer = new SoftwareRenderer();
  const palette = new Uint16Array(64);
  palette[0] = 0x0002; // BG color: Red level 1
  palette[16 + 1] = 0x0e00; // Palette line 1, color 1: Blue level 7

  const tiles = new Uint8Array(64 * 64);
  // Tile 1 has pixel (2, 2) = 1, other pixels = 0
  tiles[(1 << 6) | (2 << 3) | 2] = 1;

  const planeB = createBlankPlane();
  planeB.entries[0] = makeTileEntry(1, 1, false, false, false);
  const scene = createBlankScene({ tiles, palette, planeB });

  const fb = renderer.render(scene);

  const bgRgba = cramToRgba(0x0002);
  const tileRgba = cramToRgba(0x0e00);

  // Pixel (2, 2) is tile color
  assert.equal(fb[2 * SCREEN_WIDTH + 2], tileRgba);
  // Pixel (0, 0) is transparent, showing background color
  assert.equal(fb[0], bgRgba);
});

test('R3: asymmetric tile with horizontal, vertical and both flips', () => {
  const renderer = new SoftwareRenderer();
  const palette = new Uint16Array(64);
  palette[1] = 0x000e; // Red level 7

  const tiles = new Uint8Array(64 * 64);
  // Tile 1: pixel (1, 2) is 1, all others 0
  tiles[(1 << 6) | (2 << 3) | 1] = 1;

  const planeA = createBlankPlane();
  planeA.entries[0] = makeTileEntry(1, 0, false, false, false); // Normal at (0, 0)
  planeA.entries[1] = makeTileEntry(1, 0, true, false, false); // H-flip at (8, 0)
  planeA.entries[2] = makeTileEntry(1, 0, false, true, false); // V-flip at (16, 0)
  planeA.entries[3] = makeTileEntry(1, 0, true, true, false); // HV-flip at (24, 0)
  const scene = createBlankScene({ tiles, palette, planeA });

  const fb = renderer.render(scene);
  const red = cramToRgba(0x000e);
  const bg = cramToRgba(0);

  // Normal: pixel at (1, 2)
  assert.equal(fb[2 * SCREEN_WIDTH + 1], red);
  assert.equal(fb[2 * SCREEN_WIDTH + 0], bg);

  // H-flip: pixel at (8 + 7 - 1, 2) = (14, 2)
  assert.equal(fb[2 * SCREEN_WIDTH + 14], red);
  assert.equal(fb[2 * SCREEN_WIDTH + 9], bg);

  // V-flip: pixel at (16 + 1, 7 - 2) = (17, 5)
  assert.equal(fb[5 * SCREEN_WIDTH + 17], red);
  assert.equal(fb[2 * SCREEN_WIDTH + 17], bg);

  // HV-flip: pixel at (24 + 7 - 1, 7 - 2) = (30, 5)
  assert.equal(fb[5 * SCREEN_WIDTH + 30], red);
  assert.equal(fb[2 * SCREEN_WIDTH + 30], bg);
});

test('R4: layer priority pairwise order', () => {
  const renderer = new SoftwareRenderer();
  const bgCram = 0x0222;
  const pbLowCram = 0x0444;
  const paLowCram = 0x0666;
  const spLowCram = 0x0888;
  const pbHighCram = 0x0aaa;
  const paHighCram = 0x0ccc;
  const spHighCram = 0x0eee;

  const basePalette = new Uint16Array(64);
  basePalette[0] = bgCram;
  basePalette[1] = pbLowCram;
  basePalette[2] = paLowCram;
  basePalette[3] = spLowCram;
  basePalette[4] = pbHighCram;
  basePalette[5] = paHighCram;
  basePalette[6] = spHighCram;

  const baseTiles = new Uint8Array(64 * 64);
  for (let t = 1; t <= 6; t++) {
    for (let p = 0; p < 64; p++) {
      baseTiles[(t << 6) | p] = t;
    }
  }

  // 1. High sprite vs High Plane A
  {
    const pa = createBlankPlane();
    pa.entries[0] = makeTileEntry(5, 0, false, false, true); // High A
    const sp: SpriteDefinition = {
      x: 0,
      y: 0,
      widthTiles: 1,
      heightTiles: 1,
      baseTileId: 6,
      palette: 0,
      hflip: false,
      vflip: false,
      priority: true, // High Sprite
    };
    const s = createBlankScene({ tiles: baseTiles, palette: basePalette, planeA: pa, sprites: [sp] });
    const fb = renderer.render(s);
    assert.equal(fb[0], cramToRgba(spHighCram));
  }

  // 2. High Plane A vs High Plane B
  {
    const pa = createBlankPlane();
    pa.entries[0] = makeTileEntry(5, 0, false, false, true); // High A
    const pb = createBlankPlane();
    pb.entries[0] = makeTileEntry(4, 0, false, false, true); // High B
    const s = createBlankScene({ tiles: baseTiles, palette: basePalette, planeA: pa, planeB: pb });
    const fb = renderer.render(s);
    assert.equal(fb[0], cramToRgba(paHighCram));
  }

  // 3. High Plane B vs Low Sprite
  {
    const pb = createBlankPlane();
    pb.entries[0] = makeTileEntry(4, 0, false, false, true); // High B
    const sp: SpriteDefinition = {
      x: 0,
      y: 0,
      widthTiles: 1,
      heightTiles: 1,
      baseTileId: 3,
      palette: 0,
      hflip: false,
      vflip: false,
      priority: false, // Low Sprite
    };
    const s = createBlankScene({ tiles: baseTiles, palette: basePalette, planeB: pb, sprites: [sp] });
    const fb = renderer.render(s);
    assert.equal(fb[0], cramToRgba(pbHighCram));
  }

  // 4. Low Sprite vs Low Plane A
  {
    const pa = createBlankPlane();
    pa.entries[0] = makeTileEntry(2, 0, false, false, false); // Low A
    const sp: SpriteDefinition = {
      x: 0,
      y: 0,
      widthTiles: 1,
      heightTiles: 1,
      baseTileId: 3,
      palette: 0,
      hflip: false,
      vflip: false,
      priority: false, // Low Sprite
    };
    const s = createBlankScene({ tiles: baseTiles, palette: basePalette, planeA: pa, sprites: [sp] });
    const fb = renderer.render(s);
    assert.equal(fb[0], cramToRgba(spLowCram));
  }

  // 5. Low Plane A vs Low Plane B
  {
    const pa = createBlankPlane();
    pa.entries[0] = makeTileEntry(2, 0, false, false, false); // Low A
    const pb = createBlankPlane();
    pb.entries[0] = makeTileEntry(1, 0, false, false, false); // Low B
    const s = createBlankScene({ tiles: baseTiles, palette: basePalette, planeA: pa, planeB: pb });
    const fb = renderer.render(s);
    assert.equal(fb[0], cramToRgba(paLowCram));
  }

  // 6. Low Plane B vs Background
  {
    const pb = createBlankPlane();
    pb.entries[0] = makeTileEntry(1, 0, false, false, false); // Low B
    const s = createBlankScene({ tiles: baseTiles, palette: basePalette, planeB: pb });
    const fb = renderer.render(s);
    assert.equal(fb[0], cramToRgba(pbLowCram));
  }
});

test('R5: earlier sprite in list takes precedence over overlapping later sprite', () => {
  const renderer = new SoftwareRenderer();
  const palette = new Uint16Array(64);
  palette[1] = 0x000e; // Red
  palette[2] = 0x0e00; // Blue

  const tiles = new Uint8Array(64 * 64);
  for (let p = 0; p < 64; p++) {
    tiles[(1 << 6) | p] = 1;
    tiles[(2 << 6) | p] = 2;
  }

  const sp0: SpriteDefinition = {
    x: 10,
    y: 10,
    widthTiles: 1,
    heightTiles: 1,
    baseTileId: 1,
    palette: 0,
    hflip: false,
    vflip: false,
    priority: false,
  };

  const sp1: SpriteDefinition = {
    x: 10,
    y: 10,
    widthTiles: 1,
    heightTiles: 1,
    baseTileId: 2,
    palette: 0,
    hflip: false,
    vflip: false,
    priority: false,
  };

  const scene = createBlankScene({ tiles, palette, sprites: [sp0, sp1] });
  const fb = renderer.render(scene);
  const red = cramToRgba(0x000e);
  assert.equal(fb[10 * SCREEN_WIDTH + 10], red);
});

test('the first opaque sprite wins before the trunk plane priority is applied', () => {
  const tiles = new Uint8Array(4 * 64);
  tiles.fill(1, 64, 128);
  tiles.fill(2, 128, 192);
  tiles.fill(3, 192);
  tiles[64 + 1] = 0;
  const palette = Uint16Array.of(0, 0x000e, 0x00e0, 0x0e00);
  const sonic: SpriteDefinition = { x: 0, y: 0, widthTiles: 1, heightTiles: 1,
    baseTileId: 1, palette: 0, priority: false, hflip: false, vflip: false };
  const sprites = [sonic, { ...sonic, priority: true, baseTileId: 2 }];
  const planeA = createBlankPlane();
  for (const priority of [false, true]) {
    planeA.entries[0] = makeTileEntry(3, 0, false, false, priority);
    const fb = new SoftwareRenderer().render(createBlankScene({ tiles, palette, sprites, planeA }));
    assert.equal(fb[0], cramToRgba(priority ? 0x0e00 : 0x000e));
    assert.equal(fb[1], cramToRgba(0x00e0));
  }
});

test('R6: horizontal scroll per scanline creates diagonal lines from vertical stripes', () => {
  const renderer = new SoftwareRenderer();
  const palette = new Uint16Array(64);
  palette[1] = 0x000e; // Red
  palette[2] = 0x00e0; // Green

  const tiles = new Uint8Array(64 * 64);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      tiles[(1 << 6) | (y << 3) | x] = x === 0 ? 1 : 2;
    }
  }

  const planeA = createBlankPlane();
  for (let i = 0; i < planeA.entries.length; i++) {
    planeA.entries[i] = makeTileEntry(1, 0, false, false, false);
  }

  for (let i = 0; i < SCREEN_HEIGHT; i++) {
    planeA.hscroll[i] = i;
  }
  const scene = createBlankScene({ tiles, palette, planeA });

  const fb = renderer.render(scene);
  const red = cramToRgba(0x000e);

  for (let y = 0; y < SCREEN_HEIGHT; y++) {
    assert.equal(fb[y * SCREEN_WIDTH + y], red);
  }
});

test('R7: vertical scroll per 16-pixel column', () => {
  const renderer = new SoftwareRenderer();
  const palette = new Uint16Array(64);
  palette[1] = 0x000e; // Red
  palette[2] = 0x00e0; // Green

  const tiles = new Uint8Array(64 * 64);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      tiles[(1 << 6) | (y << 3) | x] = y === 0 ? 1 : 2;
    }
  }

  const planeA = createBlankPlane();
  for (let i = 0; i < planeA.entries.length; i++) {
    planeA.entries[i] = makeTileEntry(1, 0, false, false, false);
  }

  for (let col = 0; col < 20; col++) {
    planeA.vscroll[col] = col;
  }
  const scene = createBlankScene({ tiles, palette, planeA });

  const fb = renderer.render(scene);
  const red = cramToRgba(0x000e);

  for (let col = 0; col < 20; col++) {
    const x = col * 16 + 2;
    const y = (8 - (col % 8)) % 8;
    assert.equal(fb[y * SCREEN_WIDTH + x], red);
  }
});

test('R8: palette swap at scanline 100', () => {
  const renderer = new SoftwareRenderer();
  const palette = new Uint16Array(64);
  palette[1] = 0x000e; // Red level 7

  const swapPalette = new Uint16Array(64);
  swapPalette[1] = 0x0e00; // Blue level 7

  const tiles = new Uint8Array(64 * 64);
  for (let p = 0; p < 64; p++) {
    tiles[(1 << 6) | p] = 1;
  }

  const planeB = createBlankPlane();
  for (let i = 0; i < planeB.entries.length; i++) {
    planeB.entries[i] = makeTileEntry(1, 0, false, false, false);
  }

  const scene = createBlankScene({
    tiles,
    palette,
    planeB,
    paletteSwaps: [{ line: 100, palette: swapPalette }],
  });

  const fb = renderer.render(scene);
  const red = cramToRgba(0x000e);
  const blue = cramToRgba(0x0e00);

  assert.equal(fb[50 * SCREEN_WIDTH + 10], red);
  assert.equal(fb[99 * SCREEN_WIDTH + 10], red);
  assert.equal(fb[100 * SCREEN_WIDTH + 10], blue);
  assert.equal(fb[150 * SCREEN_WIDTH + 10], blue);
});

test('R9: sprite limits (20/line and 80/frame) toggle', () => {
  const renderer = new SoftwareRenderer();
  const red = cramToRgba(0x000e);
  const bg = cramToRgba(0);

  const tiles = new Uint8Array(64 * 85);
  for (let p = 0; p < 64; p++) {
    tiles[(1 << 6) | p] = 1;
  }

  const palette = new Uint16Array(64);
  palette[1] = 0x000e;

  // 1. 21 sprites on scanline 50
  const sprites21: SpriteDefinition[] = [];
  for (let i = 0; i < 21; i++) {
    sprites21.push({
      x: i * 8,
      y: 50,
      widthTiles: 1,
      heightTiles: 1,
      baseTileId: 1,
      palette: 0,
      hflip: false,
      vflip: false,
      priority: false,
    });
  }

  // Limits ON: 21st sprite on line 50 (x = 160) is dropped
  {
    const scene = createBlankScene({ tiles, palette, spriteLimits: true, sprites: sprites21 });
    const fb = renderer.render(scene);

    assert.equal(fb[50 * SCREEN_WIDTH + 0], red); // Sprite 0 visible
    assert.equal(fb[50 * SCREEN_WIDTH + 19 * 8], red); // Sprite 19 visible (20th)
    assert.equal(fb[50 * SCREEN_WIDTH + 20 * 8], bg); // Sprite 20 dropped (21st)
  }

  // Limits OFF: all 21 sprites visible
  {
    const scene = createBlankScene({ tiles, palette, spriteLimits: false, sprites: sprites21 });
    const fb = renderer.render(scene);

    assert.equal(fb[50 * SCREEN_WIDTH + 0], red);
    assert.equal(fb[50 * SCREEN_WIDTH + 19 * 8], red);
    assert.equal(fb[50 * SCREEN_WIDTH + 20 * 8], red); // 21st sprite visible!
  }

  // 2. 81 sprites in frame (sprite 80 at unique position x = 250, y = 100)
  const sprites81: SpriteDefinition[] = [];
  for (let i = 0; i < 81; i++) {
    sprites81.push({
      x: i === 80 ? 250 : 100,
      y: i === 80 ? 100 : (i * 2) % 200,
      widthTiles: 1,
      heightTiles: 1,
      baseTileId: 1,
      palette: 0,
      hflip: false,
      vflip: false,
      priority: false,
    });
  }

  // Limits ON: 81st sprite (index 80 at x = 250, y = 100) is dropped by 80/frame limit
  {
    const scene = createBlankScene({ tiles, palette, spriteLimits: true, sprites: sprites81 });
    const fb = renderer.render(scene);

    assert.equal(fb[0 * SCREEN_WIDTH + 100], red); // Sprite 0 visible
    assert.equal(fb[100 * SCREEN_WIDTH + 250], bg); // Sprite 80 dropped (81st)
  }

  // Limits OFF: all 81 sprites visible
  {
    const scene = createBlankScene({ tiles, palette, spriteLimits: false, sprites: sprites81 });
    const fb = renderer.render(scene);

    assert.equal(fb[100 * SCREEN_WIDTH + 250], red); // 81st sprite visible!
  }
});

test('R10: sprites clipped at all four screen edges and negative coordinates', () => {
  const renderer = new SoftwareRenderer();
  const palette = new Uint16Array(64);
  palette[1] = 0x000e; // Red

  const tiles = new Uint8Array(64 * 64);
  for (let p = 0; p < 64; p++) {
    tiles[(1 << 6) | p] = 1;
  }

  const spTopLeft: SpriteDefinition = {
    x: -4,
    y: -4,
    widthTiles: 1,
    heightTiles: 1,
    baseTileId: 1,
    palette: 0,
    hflip: false,
    vflip: false,
    priority: false,
  };

  const spBottomRight: SpriteDefinition = {
    x: 316,
    y: 220,
    widthTiles: 1,
    heightTiles: 1,
    baseTileId: 1,
    palette: 0,
    hflip: false,
    vflip: false,
    priority: false,
  };

  const scene = createBlankScene({ tiles, palette, sprites: [spTopLeft, spBottomRight] });
  const fb = renderer.render(scene);
  const red = cramToRgba(0x000e);

  // Top-left visible portion at (0..3, 0..3)
  assert.equal(fb[0], red);
  assert.equal(fb[3 * SCREEN_WIDTH + 3], red);

  // Bottom-right visible portion at (316..319, 220..223)
  assert.equal(fb[223 * SCREEN_WIDTH + 319], red);
  assert.equal(fb[220 * SCREEN_WIDTH + 316], red);
});

test('R11: Mega Drive VDP color ramp conversions (levels 0, 7 and middle)', () => {
  assert.equal(VDP_COLOR_RAMP[0], 0);
  assert.equal(VDP_COLOR_RAMP[1], 52);
  assert.equal(VDP_COLOR_RAMP[2], 87);
  assert.equal(VDP_COLOR_RAMP[3], 116);
  assert.equal(VDP_COLOR_RAMP[4], 144);
  assert.equal(VDP_COLOR_RAMP[5], 172);
  assert.equal(VDP_COLOR_RAMP[6], 206);
  assert.equal(VDP_COLOR_RAMP[7], 255);

  assert.equal(cramToRgba(0x0000), (0xff000000 >>> 0));
  assert.equal(cramToRgba(0x000e), ((0xff000000 | 255) >>> 0));
  assert.equal(cramToRgba(0x0008), ((0xff000000 | 144) >>> 0));
  assert.equal(cramToRgba(0x00a0), ((0xff000000 | (172 << 8)) >>> 0));
  assert.equal(cramToRgba(0x0c00), ((0xff000000 | (206 << 16)) >>> 0));
});

test('R12: deterministic rendering produces identical framebuffers', () => {
  const renderer = new SoftwareRenderer();
  const palette = new Uint16Array(64);
  palette[1] = 0x000e;
  palette[2] = 0x00e0;
  palette[3] = 0x0e00;

  const tiles = new Uint8Array(64 * 64);
  for (let p = 0; p < 64; p++) {
    tiles[(1 << 6) | p] = (p & 3) + 1;
  }

  const planeA = createBlankPlane();
  planeA.entries[0] = makeTileEntry(1, 0, false, false, false);
  planeA.entries[1] = makeTileEntry(1, 0, true, false, false);
  planeA.hscroll[10] = 5;
  planeA.vscroll[2] = 3;

  const sp: SpriteDefinition = {
    x: 40,
    y: 40,
    widthTiles: 2,
    heightTiles: 2,
    baseTileId: 1,
    palette: 0,
    hflip: false,
    vflip: false,
    priority: true,
  };
  const scene = createBlankScene({ tiles, palette, planeA, sprites: [sp] });

  const target1 = new Uint32Array(SCREEN_WIDTH * SCREEN_HEIGHT);
  const target2 = new Uint32Array(SCREEN_WIDTH * SCREEN_HEIGHT);

  renderer.render(scene, target1);
  renderer.render(scene, target2);

  assert.deepEqual(target1, target2);
});

test('custom character colours follow the water split without recolouring stage sprites', () => {
  const colors = new Uint16Array(80);
  colors[1] = 0x000e;
  colors[65] = 0x0eee;
  const submerged = colors.slice();
  submerged[65] = 0x0c20;
  const tiles = new Uint8Array(64).fill(1);
  const player = { x: 0, y: 0, widthTiles: 1, heightTiles: 1, baseTileId: 0,
    palette: 4, hflip: false, vflip: false, priority: false };
  const fb = new SoftwareRenderer().render(createBlankScene({ tiles, palette: colors,
    paletteSwaps: [{ line: 1, palette: submerged }], sprites: [player, { ...player, x: 8, palette: 0 }] }));
  assert.equal(fb[0], cramToRgba(0x0eee));
  assert.equal(fb[SCREEN_WIDTH], cramToRgba(0x0c20));
  assert.equal(fb[8], cramToRgba(0x000e));
  assert.equal(fb[SCREEN_WIDTH + 8], cramToRgba(0x000e));
});
