// Pure 320x224 pixelated canvas framebuffer overlay effects using Mega Drive CRAM colors.
// Clean-room implementation in web/ per ADR-0019 (rule 3) with zero per-frame allocations.

import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../../src/core/frame/scene.ts';
import { cramToRgba } from '../../src/render/color.ts';

export type ShieldEffectKind = 'none' | 'fire' | 'lightning' | 'bubble' | 'insta';
export type BannerKind = 'none' | 'game-over' | 'respawn';

export interface AirBubbleSprite {
  readonly mappingFrame?: number;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly breathable: boolean;
}

export interface ShieldAuraOptions {
  readonly screenX: number;
  readonly screenY: number;
  readonly shield: ShieldEffectKind;
  readonly invincible: boolean;
  readonly actionActive: boolean;
  readonly facingLeft?: boolean | undefined;
  readonly tick: number;
}

export interface CountdownOverlayOptions {
  readonly screenX: number;
  readonly screenY: number;
  readonly digit: number;
  readonly tick: number;
}

export interface FrameEffectsState {
  readonly waterScreenY?: number | undefined;
  readonly shield?: ShieldEffectKind | undefined;
  readonly invincible?: boolean | undefined;
  readonly shieldActionActive?: boolean | undefined;
  readonly facingLeft?: boolean | undefined;
  readonly playerScreenX?: number | undefined;
  readonly playerScreenY?: number | undefined;
  readonly bubbles?: readonly AirBubbleSprite[] | undefined;
  readonly countdownDigit?: number | undefined;
  readonly banner?: BannerKind | undefined;
  readonly tick: number;
}

// Authentic 9-bit Mega Drive CRAM palette swatches converted via VDP non-linear DAC ramp.
const COLOR_BLACK = cramToRgba(0x0000);
const COLOR_WHITE = cramToRgba(0x0eee);
const COLOR_CRIMSON = cramToRgba(0x000c);
const COLOR_FIRE_RED = cramToRgba(0x000e);
const COLOR_FIRE_ORANGE = cramToRgba(0x006e);
const COLOR_FIRE_YELLOW = cramToRgba(0x00ee);
const COLOR_GOLD = cramToRgba(0x00ce);
const COLOR_CYAN_BRIGHT = cramToRgba(0x0ec0);
const COLOR_CYAN_MID = cramToRgba(0x0ea0);
const COLOR_BLUE_DEEP = cramToRgba(0x0a20);
const COLOR_BLUE_MID = cramToRgba(0x0e60);
const COLOR_NAVY_DARK = cramToRgba(0x0400);
const COLOR_WATER_FOAM = cramToRgba(0x0ec4);
const COLOR_SPARK_YELLOW = cramToRgba(0x0ee0);

const SURFACE_WAVE_OFFSETS = [0, 1, 1, 1, 0, -1, -1, -1, 0, 1, 1, 0, 0, -1, -1, 0] as const;

// 8-step integer circle / orbit direction table (scaled to ~1/128) for zero-float star orbits.
const ORBIT_DX = [128, 90, 0, -90, -128, -90, 0, 90] as const;
const ORBIT_DY = [0, 90, 128, 90, 0, -90, -128, -90] as const;

// 5x7 crisp bitmap font masks (strings avoid numeric runs and DOM text anti-aliasing).
const GLYPHS_5X7: Readonly<Record<string, readonly string[]>> = {
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['.###.', '#...#', '....#', '..##.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  'G': ['.###.', '#...#', '#....', '#..##', '#...#', '#...#', '.###.'],
  'M': ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  'N': ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  'V': ['#...#', '#...#', '#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
  'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};

function setPixel(framebuffer: Uint32Array, x: number, y: number, rgba: number): void {
  const ix = x | 0;
  const iy = y | 0;
  if (ix < 0 || ix >= SCREEN_WIDTH || iy < 0 || iy >= SCREEN_HEIGHT) {
    return;
  }
  const idx = iy * SCREEN_WIDTH + ix;
  if (idx >= 0 && idx < framebuffer.length) {
    framebuffer[idx] = rgba;
  }
}

function blendPixel(framebuffer: Uint32Array, x: number, y: number, rgba: number, weightNum: number): void {
  const ix = x | 0;
  const iy = y | 0;
  if (ix < 0 || ix >= SCREEN_WIDTH || iy < 0 || iy >= SCREEN_HEIGHT) {
    return;
  }
  const idx = iy * SCREEN_WIDTH + ix;
  const base = framebuffer[idx];
  if (base === undefined) return;
  const inv = 8 - weightNum;
  const r = (((base & 0xff) * inv + (rgba & 0xff) * weightNum) >> 3) & 0xff;
  const g = ((((base >>> 8) & 0xff) * inv + ((rgba >>> 8) & 0xff) * weightNum) >> 3) & 0xff;
  const b = ((((base >>> 16) & 0xff) * inv + ((rgba >>> 16) & 0xff) * weightNum) >> 3) & 0xff;
  framebuffer[idx] = (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
}

function fillRect(framebuffer: Uint32Array, x: number, y: number, w: number, h: number, rgba: number): void {
  const x0 = Math.max(0, x | 0);
  const y0 = Math.max(0, y | 0);
  const x1 = Math.min(SCREEN_WIDTH, (x + w) | 0);
  const y1 = Math.min(SCREEN_HEIGHT, (y + h) | 0);
  for (let py = y0; py < y1; py++) {
    const rowOffset = py * SCREEN_WIDTH;
    for (let px = x0; px < x1; px++) {
      if (rowOffset + px < framebuffer.length) {
        framebuffer[rowOffset + px] = rgba;
      }
    }
  }
}

function drawCircleOutline(
  framebuffer: Uint32Array,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  colorA: number,
  colorB: number,
  ditherStep: number,
  tick: number,
): void {
  const minX = Math.max(0, Math.floor(cx - rx - 1));
  const maxX = Math.min(SCREEN_WIDTH - 1, Math.ceil(cx + rx + 1));
  const minY = Math.max(0, Math.floor(cy - ry - 1));
  const maxY = Math.min(SCREEN_HEIGHT - 1, Math.ceil(cy + ry + 1));
  const rxSq = rx * rx;
  const rySq = ry * ry;
  const threshold = rxSq * rySq;

  for (let py = minY; py <= maxY; py++) {
    const dy = py - cy;
    const dyTerm = dy * dy * rxSq;
    for (let px = minX; px <= maxX; px++) {
      const dx = px - cx;
      const dist = dx * dx * rySq + dyTerm;
      if (dist <= threshold && dist >= (rx - 2) * (rx - 2) * rySq * 0.72) {
        if (ditherStep > 1 && (((px + py + tick) & (ditherStep - 1)) !== 0)) {
          continue;
        }
        const useAlt = ((px ^ py ^ (tick >> 2)) & 3) === 0;
        setPixel(framebuffer, px, py, useAlt ? colorB : colorA);
      }
    }
  }
}

function drawGlyph5x7(
  framebuffer: Uint32Array,
  char: string,
  x: number,
  y: number,
  scale: number,
  fgColor: number,
  shadowColor: number,
): void {
  const rows = GLYPHS_5X7[char];
  if (rows === undefined) return;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    if (row === undefined) continue;
    for (let c = 0; c < row.length; c++) {
      if (row[c] === '#') {
        fillRect(framebuffer, x + c * scale + 1, y + r * scale + 1, scale, scale, shadowColor);
        fillRect(framebuffer, x + c * scale, y + r * scale, scale, scale, fgColor);
      }
    }
  }
}

function drawText5x7(
  framebuffer: Uint32Array,
  text: string,
  centerX: number,
  y: number,
  scale: number,
  fgColor: number,
  shadowColor: number,
): void {
  const charAdvance = 6 * scale;
  const totalWidth = text.length * charAdvance - scale;
  let cursorX = Math.floor(centerX - totalWidth / 2);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? ' ';
    drawGlyph5x7(framebuffer, ch, cursorX, y, scale, fgColor, shadowColor);
    cursorX += charAdvance;
  }
}

function drawSparkStar(framebuffer: Uint32Array, cx: number, cy: number, colorA: number, colorB: number, large: boolean): void {
  setPixel(framebuffer, cx, cy, colorA);
  setPixel(framebuffer, cx - 1, cy, colorB);
  setPixel(framebuffer, cx + 1, cy, colorB);
  setPixel(framebuffer, cx, cy - 1, colorB);
  setPixel(framebuffer, cx, cy + 1, colorB);
  if (large) {
    setPixel(framebuffer, cx - 2, cy, colorA);
    setPixel(framebuffer, cx + 2, cy, colorA);
    setPixel(framebuffer, cx, cy - 2, colorA);
    setPixel(framebuffer, cx, cy + 2, colorA);
  }
}

/**
 * Renders an authentic Mega Drive underwater palette tint below `waterScreenY`
 * and an animated pixel wave line at the surface. No-op when surface is below viewport.
 */
export function renderWaterOverlay(
  framebuffer: Uint32Array,
  waterScreenY: number,
  tick: number,
): void {
  if (waterScreenY >= SCREEN_HEIGHT) {
    return;
  }

  const baseSurfaceY = Math.floor(waterScreenY);
  const startY = Math.max(0, baseSurfaceY);

  // 1. Tint pixels strictly under the wavy water surface in cool Genesis azure/teal
  for (let y = startY; y < SCREEN_HEIGHT; y++) {
    const rowOffset = y * SCREEN_WIDTH;
    for (let x = 0; x < SCREEN_WIDTH; x++) {
      const wave = SURFACE_WAVE_OFFSETS[((x >> 2) + (tick >> 2)) & 15] ?? 0;
      if (y < baseSurfaceY + wave) continue;
      const idx = rowOffset + x;
      const pixel = framebuffer[idx];
      if (pixel === undefined) continue;
      const r = ((pixel & 0xff) * 3) >> 3;
      const g = Math.min(255, (((pixel >>> 8) & 0xff) * 5) >> 3) + 18;
      const b = Math.min(255, ((((pixel >>> 16) & 0xff) * 5) >> 3) + 74);
      framebuffer[idx] = (0xff000000 | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | r) >>> 0;
    }
  }

  // 2. Crisp animated surface crest line when surface sits inside [0, SCREEN_HEIGHT)
  if (baseSurfaceY >= -2 && baseSurfaceY < SCREEN_HEIGHT + 2) {
    for (let x = 0; x < SCREEN_WIDTH; x++) {
      const wave = SURFACE_WAVE_OFFSETS[((x >> 2) + (tick >> 2)) & 15] ?? 0;
      const sy = baseSurfaceY + wave;
      const crestColor = ((x + (tick >> 1)) & 7) < 3 ? COLOR_WHITE : COLOR_WATER_FOAM;
      setPixel(framebuffer, x, sy, crestColor);
      setPixel(framebuffer, x, sy + 1, COLOR_BLUE_MID);
    }
  }
}

/**
 * Renders pixelated Mega Drive shield auras (Fire, Lightning, Bubble, Insta-Shield)
 * and orbiting invincibility stars centered on the player's screen position.
 */
export function renderShieldAura(framebuffer: Uint32Array, options: ShieldAuraOptions): void {
  const { screenX, screenY, shield, invincible, actionActive, tick } = options;
  if (shield === 'none' && !invincible) {
    return;
  }

  if (shield === 'fire') {
    const phase = (tick >> 1) & 1;
    const rx = actionActive ? 22 : 17 + phase;
    const ry = actionActive ? 15 : 18 - phase;
    drawCircleOutline(framebuffer, screenX, screenY, rx, ry, COLOR_FIRE_ORANGE, COLOR_FIRE_YELLOW, 2, tick);
    if (actionActive) {
      const dir = options.facingLeft ? 1 : -1;
      for (let i = 0; i < 6; i++) {
        const fx = screenX + dir * (10 + ((i * 5 + tick * 2) % 24));
        const fy = screenY + (((i * 7 + tick) % 15) - 7);
        fillRect(framebuffer, fx, fy, 3, 2, (i & 1) === 0 ? COLOR_FIRE_RED : COLOR_FIRE_YELLOW);
      }
    }
  } else if (shield === 'lightning') {
    const pulse = (tick >> 2) & 1;
    drawCircleOutline(
      framebuffer,
      screenX,
      screenY,
      18 + pulse,
      18 + pulse,
      COLOR_CYAN_BRIGHT,
      COLOR_SPARK_YELLOW,
      2,
      tick,
    );
    // Electric crackle arcs around perimeter
    const arcIdx = (tick >> 1) & 7;
    const dx = ((ORBIT_DX[arcIdx] ?? 0) * 18) >> 7;
    const dy = ((ORBIT_DY[arcIdx] ?? 0) * 18) >> 7;
    drawSparkStar(framebuffer, screenX + dx, screenY + dy, COLOR_WHITE, COLOR_SPARK_YELLOW, true);
    if (actionActive) {
      const spread = 12 + ((tick & 7) << 1);
      drawSparkStar(framebuffer, screenX - spread, screenY - spread, COLOR_WHITE, COLOR_SPARK_YELLOW, true);
      drawSparkStar(framebuffer, screenX + spread, screenY - spread, COLOR_WHITE, COLOR_SPARK_YELLOW, true);
      drawSparkStar(framebuffer, screenX - spread, screenY + spread, COLOR_WHITE, COLOR_CYAN_BRIGHT, true);
      drawSparkStar(framebuffer, screenX + spread, screenY + spread, COLOR_WHITE, COLOR_CYAN_BRIGHT, true);
    }
  } else if (shield === 'bubble') {
    const rx = actionActive ? 22 : 18;
    const ry = actionActive ? 14 : 18;
    drawCircleOutline(framebuffer, screenX, screenY, rx, ry, COLOR_CYAN_MID, COLOR_BLUE_MID, 1, tick);
    // Specular bubble highlight in upper-left quadrant
    fillRect(framebuffer, screenX - Math.floor(rx * 0.55), screenY - Math.floor(ry * 0.55), 3, 2, COLOR_WHITE);
    setPixel(framebuffer, screenX - Math.floor(rx * 0.35), screenY - Math.floor(ry * 0.65), COLOR_CYAN_BRIGHT);
  } else if (shield === 'insta') {
    if (actionActive) {
      // 48x48 attack blade arc (radius 24px)
      drawCircleOutline(framebuffer, screenX, screenY, 24, 24, COLOR_WHITE, COLOR_CYAN_BRIGHT, 2, tick * 3);
      drawCircleOutline(framebuffer, screenX, screenY, 21, 21, COLOR_CYAN_BRIGHT, COLOR_WHITE, 4, tick * 3 + 1);
    }
  }

  if (invincible) {
    for (let s = 0; s < 4; s++) {
      const idx = ((tick >> 1) + s * 2) & 7;
      const sx = screenX + (((ORBIT_DX[idx] ?? 0) * 21) >> 7);
      const sy = screenY + (((ORBIT_DY[idx] ?? 0) * 21) >> 7);
      const color = ((tick + s) & 1) === 0 ? COLOR_WHITE : COLOR_SPARK_YELLOW;
      drawSparkStar(framebuffer, sx, sy, color, COLOR_GOLD, (s & 1) === 0);
    }
  }
}

/**
 * Renders rising pixelated air bubbles (small, medium, and breathable large bubbles).
 */
export function renderAirBubbles(
  framebuffer: Uint32Array,
  bubbles: readonly AirBubbleSprite[],
  tick: number,
): void {
  if (bubbles.length === 0) {
    return;
  }

  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    if (b === undefined) continue;
    if (b.mappingFrame === 0x0d) {
      setPixel(framebuffer, b.x - 3, b.y, COLOR_CYAN_BRIGHT);
      setPixel(framebuffer, b.x + 3, b.y, COLOR_CYAN_BRIGHT);
      setPixel(framebuffer, b.x - 1, b.y - 2, COLOR_WHITE);
      setPixel(framebuffer, b.x + 1, b.y - 2, COLOR_WHITE);
      continue;
    }
    const wobble = b.breathable && ((tick >> 3) & 1) === 1 ? 1 : 0;
    const r = Math.max(1, Math.floor(b.radius) + wobble);
    if (r <= 1) {
      setPixel(framebuffer, b.x, b.y, COLOR_CYAN_BRIGHT);
      continue;
    }
    drawCircleOutline(
      framebuffer,
      b.x,
      b.y,
      r,
      r,
      b.breathable ? COLOR_WHITE : COLOR_CYAN_BRIGHT,
      COLOR_CYAN_MID,
      1,
      tick,
    );
    // Specular highlight dot
    setPixel(framebuffer, b.x - Math.max(1, r >> 1), b.y - Math.max(1, r >> 1), COLOR_WHITE);
    if (b.breathable) {
      blendPixel(framebuffer, b.x, b.y, COLOR_BLUE_DEEP, 2);
    }
  }
}

/**
 * Renders the iconic underwater drowning countdown digit (5..0) above Sonic's head.
 */
export function renderDrowningCountdown(
  framebuffer: Uint32Array,
  options: CountdownOverlayOptions,
): void {
  const { screenX, screenY, digit, tick } = options;
  if (digit < 0 || digit > 5) {
    return;
  }

  const label = String(Math.floor(digit));
  const anchorX = Math.floor(screenX);
  const anchorY = Math.floor(screenY - 26 + (((tick >> 3) & 1) === 0 ? 0 : -1));

  // Small bubble backdrop behind the countdown number
  drawCircleOutline(framebuffer, anchorX, anchorY + 7, 10, 10, COLOR_CYAN_MID, COLOR_BLUE_MID, 1, tick);
  const fgColor = digit <= 2 && ((tick >> 2) & 1) === 0 ? COLOR_FIRE_RED : COLOR_WHITE;
  drawText5x7(framebuffer, label, anchorX, anchorY, 2, fgColor, COLOR_BLACK);
}

/**
 * Renders a centered retro Genesis status banner for Game Over or Respawn transitions.
 */
export function renderStatusBanner(
  framebuffer: Uint32Array,
  banner: BannerKind,
  tick: number,
): void {
  if (banner === 'none') {
    return;
  }

  const label = banner === 'game-over' ? 'GAME OVER' : 'RESPAWN';
  const boxW = 160;
  const boxH = 34;
  const boxX = (SCREEN_WIDTH - boxW) >> 1;
  const boxY = (SCREEN_HEIGHT - boxH) >> 1;

  fillRect(framebuffer, boxX, boxY, boxW, boxH, COLOR_NAVY_DARK);
  const borderOuter = banner === 'game-over' ? COLOR_CRIMSON : COLOR_CYAN_MID;
  const borderInner = ((tick >> 3) & 1) === 0 ? COLOR_GOLD : COLOR_WHITE;

  // Crisp 2px double retro border
  fillRect(framebuffer, boxX, boxY, boxW, 1, borderOuter);
  fillRect(framebuffer, boxX, boxY + boxH - 1, boxW, 1, borderOuter);
  fillRect(framebuffer, boxX, boxY, 1, boxH, borderOuter);
  fillRect(framebuffer, boxX + boxW - 1, boxY, 1, boxH, borderOuter);

  fillRect(framebuffer, boxX + 2, boxY + 2, boxW - 4, 1, borderInner);
  fillRect(framebuffer, boxX + 2, boxY + boxH - 3, boxW - 4, 1, borderInner);
  fillRect(framebuffer, boxX + 2, boxY + 2, 1, boxH - 4, borderInner);
  fillRect(framebuffer, boxX + boxW - 3, boxY + 2, 1, boxH - 4, borderInner);

  const textColor = banner === 'game-over' ? COLOR_FIRE_RED : COLOR_GOLD;
  drawText5x7(framebuffer, label, SCREEN_WIDTH >> 1, boxY + 10, 2, textColor, COLOR_BLACK);
}

/**
 * Applies all active pixelated 320x224 overlays onto `framebuffer` in hardware-like layer order.
 * Performs zero writes when idle so V1..V3 baseline output remains bit-exact.
 */
export function applyFrameEffects(framebuffer: Uint32Array, state: FrameEffectsState): void {
  if (state.bubbles !== undefined && state.bubbles.length > 0) {
    renderAirBubbles(framebuffer, state.bubbles, state.tick);
  }

  if (state.playerScreenX !== undefined && state.playerScreenY !== undefined) {
    renderShieldAura(framebuffer, {
      screenX: state.playerScreenX,
      screenY: state.playerScreenY,
      shield: state.shield ?? 'none',
      invincible: state.invincible ?? false,
      actionActive: state.shieldActionActive ?? false,
      facingLeft: state.facingLeft ?? false,
      tick: state.tick,
    });
  }

  if (state.waterScreenY !== undefined && state.waterScreenY < SCREEN_HEIGHT) {
    renderWaterOverlay(framebuffer, state.waterScreenY, state.tick);
  }

  if (
    state.countdownDigit !== undefined &&
    state.playerScreenX !== undefined &&
    state.playerScreenY !== undefined
  ) {
    renderDrowningCountdown(framebuffer, {
      screenX: state.playerScreenX,
      screenY: state.playerScreenY,
      digit: state.countdownDigit,
      tick: state.tick,
    });
  }

  if (state.banner !== undefined && state.banner !== 'none') {
    renderStatusBanner(framebuffer, state.banner, state.tick);
  }
}
