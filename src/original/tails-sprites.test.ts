import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { assembleRom, CARTRIDGE_SIZE, COMBINED_SIZE } from './rom.ts';
import {
  TAILS_ANIM_IDS,
  TAILS_FRAME_COUNTS,
  TAILS_KEY_FRAMES,
  TAILS_SPRITE_ROM_OFFSETS,
  TAILS_VRAM_TILES,
  applySuperTailsPaletteStep,
  createTailsBodyAnimState,
  createTailsTailAnimState,
  extractTailsFrame,
  extractTailsSpriteAssets,
  extractTailsTailFrame,
  parseTailsAnimScripts,
  readSuperTailsPaletteCycle,
  readTailsNormalPalette,
  readTailsTailAniSelection,
  readTailsWaterPaletteLine0,
  resolveTailsBodyArtBase,
  resolveTailsDplcSlice,
  stepTailsBodyAnimation,
  stepTailsTailAnimation,
} from './tails-sprites.ts';

function writeU16BE(rom: Uint8Array, offset: number, value: number): void {
  rom[offset] = (value >> 8) & 0xff;
  rom[offset + 1] = value & 0xff;
}

function createSyntheticTailsRom(): Uint8Array {
  const rom = new Uint8Array(COMBINED_SIZE);

  // TS-1 (A): body frame $AD (173 < $D1) -> ArtUnc_Tails ($3200E0), req = $7010 (8 tiles from $010)
  const plcBody = TAILS_SPRITE_ROM_OFFSETS.PLC_TAILS;
  const mapBody = TAILS_SPRITE_ROM_OFFSETS.MAP_TAILS;
  const frameA = 0xad;
  const plcOffA = 0x0300;
  writeU16BE(rom, plcBody + frameA * 2, plcOffA);
  writeU16BE(rom, plcBody + plcOffA, 1); // 1 DPLC entry
  writeU16BE(rom, plcBody + plcOffA + 2, 0x7010); // 8 tiles, startTile = $010
  // Mark first tile at $3200E0 + 16 * 32 = $3202E0
  rom[0x3202e0] = 0x89;
  rom[0x3202e1] = 0xbc;

  const mapOffA = 0x0300;
  writeU16BE(rom, mapBody + frameA * 2, mapOffA);
  writeU16BE(rom, mapBody + mapOffA, 1); // 1 piece
  rom[mapBody + mapOffA + 2] = 0xec; // yOffset = -20
  rom[mapBody + mapOffA + 3] = 0x0d; // 4x2 tiles
  writeU16BE(rom, mapBody + mapOffA + 4, 0x0000);
  writeU16BE(rom, mapBody + mapOffA + 6, 0xfff0); // xOffset = -16

  // TS-1 (B): body frame $EB (235 >= $D1) -> ArtUnc_Tails_Extra ($143D00), req = $3004 (4 tiles from 4)
  const frameB = 0xeb;
  const plcOffB = 0x0310;
  writeU16BE(rom, plcBody + frameB * 2, plcOffB);
  writeU16BE(rom, plcBody + plcOffB, 1);
  writeU16BE(rom, plcBody + plcOffB + 2, 0x3004); // 4 tiles, startTile = 4
  // Mark first tile at $143D00 + 4 * 32 = $143D80
  rom[0x143d80] = 0xde;
  rom[0x143d81] = 0xf1;

  const mapOffB = 0x0310;
  writeU16BE(rom, mapBody + frameB * 2, mapOffB);
  writeU16BE(rom, mapBody + mapOffB, 1);
  rom[mapBody + mapOffB + 2] = 0xf0; // yOffset = -16
  rom[mapBody + mapOffB + 3] = 0x05; // 2x2 tiles
  writeU16BE(rom, mapBody + mapOffB + 4, 0x0000);
  writeU16BE(rom, mapBody + mapOffB + 6, 0xfff8); // xOffset = -8

  // TS-2: tail frame $27 (propeller) -> ArtUnc_Tails_Tail ($336620), req = $3087 (4 tiles from $087)
  const plcTail = TAILS_SPRITE_ROM_OFFSETS.PLC_TAILS_TAIL;
  const mapTail = TAILS_SPRITE_ROM_OFFSETS.MAP_TAILS_TAIL;
  const tailFrame = 0x27;
  const plcOffTail = 0x0080;
  writeU16BE(rom, plcTail + tailFrame * 2, plcOffTail);
  writeU16BE(rom, plcTail + plcOffTail, 1);
  writeU16BE(rom, plcTail + plcOffTail + 2, 0x3087); // 4 tiles, startTile = $087 (135)
  // Mark first tile at $336620 + 135 * 32 = $337700
  rom[0x337700] = 0x56;
  rom[0x337701] = 0x78;

  const mapOffTail = 0x0080;
  writeU16BE(rom, mapTail + tailFrame * 2, mapOffTail);
  writeU16BE(rom, mapTail + mapOffTail, 1);
  rom[mapTail + mapOffTail + 2] = 0xec; // yOffset = -20
  rom[mapTail + mapOffTail + 3] = 0x0c; // 4x1 tiles (32x8 px)
  writeU16BE(rom, mapTail + mapOffTail + 4, 0x0000);
  writeU16BE(rom, mapTail + mapOffTail + 6, 0xffe7); // xOffset = -25

  // Synthetic AniTails scripts ($015AB0)
  const aniTails = TAILS_SPRITE_ROM_OFFSETS.ANI_TAILS;
  let cursor = TAILS_FRAME_COUNTS.BODY_ANIMS * 2;
  const writeBodyScript = (id: number, bytes: readonly number[]): void => {
    writeU16BE(rom, aniTails + id * 2, cursor);
    rom.set(bytes, aniTails + cursor);
    cursor += bytes.length;
  };
  writeBodyScript(TAILS_ANIM_IDS.WALK, [0xff, 0x07, 0x08, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0xff]);
  writeBodyScript(TAILS_ANIM_IDS.RUN, [0xff, 0x21, 0x22, 0x23, 0x24, 0xff]);
  writeBodyScript(TAILS_ANIM_IDS.ROLL, [0x01, 0x96, 0x97, 0x98, 0xff]);
  writeBodyScript(TAILS_ANIM_IDS.PUSH, [0xfd, 0xa9, 0xaa, 0xab, 0xac, 0xff]);
  writeBodyScript(TAILS_ANIM_IDS.WAIT, [0x07, 0xad, 0xaf, 0xae, 0xb1, 0xfe, 0x02]);
  writeBodyScript(TAILS_ANIM_IDS.DASH, [0xff, 0xc3, 0xc4, 0xff]);
  writeBodyScript(TAILS_ANIM_IDS.FLY, [0x1f, 0xa0, 0xff]);
  writeBodyScript(TAILS_ANIM_IDS.FLY2, [0x1f, 0xa0, 0xff]);
  writeBodyScript(TAILS_ANIM_IDS.FLY_TIRED, [0x0b, 0xa3, 0xa4, 0xff]);
  writeBodyScript(TAILS_ANIM_IDS.SWIM, [0x07, 0xbd, 0xbe, 0xbf, 0xc0, 0xc1, 0xff]);
  writeBodyScript(TAILS_ANIM_IDS.SWIM2, [0x03, 0xbd, 0xbe, 0xbf, 0xc0, 0xc1, 0xff]);
  writeBodyScript(TAILS_ANIM_IDS.SWIM_TIRED, [0x0b, 0xc2, 0xcd, 0xce, 0xff]);

  // Synthetic Obj_Tails_Tail_AniSelection ($016164)
  const sel = TAILS_SPRITE_ROM_OFFSETS.TAIL_ANI_SELECTION;
  rom[sel + TAILS_ANIM_IDS.ROLL] = 0x03;
  rom[sel + TAILS_ANIM_IDS.ROLL2] = 0x03;
  rom[sel + TAILS_ANIM_IDS.PUSH] = 0x09;
  rom[sel + TAILS_ANIM_IDS.WAIT] = 0x01;
  rom[sel + TAILS_ANIM_IDS.DUCK] = 0x01;
  rom[sel + TAILS_ANIM_IDS.LOOK_UP] = 0x02;
  rom[sel + TAILS_ANIM_IDS.FLY] = 0x0b;
  rom[sel + TAILS_ANIM_IDS.FLY2] = 0x0c;
  rom[sel + TAILS_ANIM_IDS.CARRY] = 0x0b;
  rom[sel + TAILS_ANIM_IDS.ASCEND] = 0x0c;
  rom[sel + TAILS_ANIM_IDS.FLY_TIRED] = 0x0b;
  rom[sel + TAILS_ANIM_IDS.SWIM] = 0x00;
  rom[sel + TAILS_ANIM_IDS.SWIM2] = 0x00;
  rom[sel + TAILS_ANIM_IDS.SWIM_TIRED] = 0x00;

  // Synthetic AniTails_Tail ($016196)
  const aniTail = TAILS_SPRITE_ROM_OFFSETS.ANI_TAILS_TAIL;
  let tailCursor = TAILS_FRAME_COUNTS.TAIL_ANIMS * 2;
  const writeTailScript = (id: number, bytes: readonly number[]): void => {
    writeU16BE(rom, aniTail + id * 2, tailCursor);
    rom.set(bytes, aniTail + tailCursor);
    tailCursor += bytes.length;
  };
  writeTailScript(0x00, [0x20, 0x00, 0xff]);
  writeTailScript(0x01, [0x07, 0x22, 0x23, 0x24, 0x25, 0x26, 0xff]);
  writeTailScript(0x02, [0x03, 0x22, 0x23, 0x24, 0x25, 0x26, 0xfd, 0x01]);
  writeTailScript(0x03, [0xfc, 0x05, 0x06, 0x07, 0x08, 0xff]);
  writeTailScript(0x09, [0x09, 0x1e, 0x1f, 0x20, 0x21, 0xff]);
  writeTailScript(0x0b, [0x01, 0x27, 0x28, 0xff]);
  writeTailScript(0x0c, [0x00, 0x27, 0x28, 0xff]);

  // Synthetic palettes: Pal_SonicTails ($0A8A3C), Pal_AIZ_Water ($0A8C9C), PalCycle_SuperTails ($003A8A)
  writeU16BE(rom, TAILS_SPRITE_ROM_OFFSETS.PAL_SONIC_TAILS + 8 * 2, 0x028e);
  writeU16BE(rom, TAILS_SPRITE_ROM_OFFSETS.PAL_SONIC_TAILS + 9 * 2, 0x006c);
  writeU16BE(rom, TAILS_SPRITE_ROM_OFFSETS.PAL_SONIC_TAILS + 10 * 2, 0x0444);
  writeU16BE(rom, TAILS_SPRITE_ROM_OFFSETS.PAL_SONIC_TAILS + 11 * 2, 0x0028);

  writeU16BE(rom, TAILS_SPRITE_ROM_OFFSETS.PAL_AIZ_WATER + 8 * 2, 0x0864);
  writeU16BE(rom, TAILS_SPRITE_ROM_OFFSETS.PAL_AIZ_WATER + 9 * 2, 0x0642);
  writeU16BE(rom, TAILS_SPRITE_ROM_OFFSETS.PAL_AIZ_WATER + 11 * 2, 0x0420);

  // TS-6: step p = 2 at $003A8A + 12 = $003A96 with synthetic words [0x0AAE, 0x068E, 0x024C]
  writeU16BE(rom, 0x003a96, 0x0aae);
  writeU16BE(rom, 0x003a98, 0x068e);
  writeU16BE(rom, 0x003a9a, 0x024c);

  return rom;
}

function tryLoadMountedRom(): Uint8Array | undefined {
  const romDir = '/rom';
  let entries: string[];
  try {
    entries = readdirSync(romDir).sort();
  } catch {
    return undefined;
  }
  const cartridges: Uint8Array[] = [];
  for (const entry of entries) {
    if (!/\.(md|bin|gen)$/i.test(entry)) continue;
    const full = join(romDir, entry);
    try {
      const s = statSync(full);
      if (!s.isFile()) continue;
      if (s.size === COMBINED_SIZE) {
        return new Uint8Array(readFileSync(full));
      }
      if (s.size === CARTRIDGE_SIZE) {
        cartridges.push(new Uint8Array(readFileSync(full)));
      }
    } catch {
      // Ignore unreadable entries
    }
  }
  if (cartridges.length >= 2) {
    try {
      return assembleRom(cartridges.slice(0, 2));
    } catch {
      return undefined;
    }
  }
  return undefined;
}

test('TS-1: body DPLC switches art bank at threshold $D1 (ArtUnc_Tails vs ArtUnc_Tails_Extra)', () => {
  const rom = createSyntheticTailsRom();

  // (A) frame = $AD (173 < $D1)
  const baseA = resolveTailsBodyArtBase(0xad);
  assert.equal(baseA, 0x3200e0);
  const sliceA = resolveTailsDplcSlice(baseA, 0x7010);
  assert.equal(sliceA.numTiles, 8);
  assert.equal(sliceA.startTile, 0x010);
  assert.equal(sliceA.romAddress, 0x3202e0);

  const frameA = extractTailsFrame(rom, 0xad);
  assert.equal(frameA.frameId, 0xad);
  assert.equal(frameA.tileCount, 8);
  assert.equal(frameA.tiles[0], 0x8);
  assert.equal(frameA.tiles[1], 0x9);
  assert.equal(frameA.tiles[2], 0xb);
  assert.equal(frameA.tiles[3], 0xc);
  assert.equal(frameA.pieces.length, 1);
  assert.equal(frameA.pieces[0]?.xOffset, -16);
  assert.equal(frameA.pieces[0]?.yOffset, -20);

  // (B) frame = $EB (235 >= $D1)
  assert.equal(resolveTailsBodyArtBase(0xd0), 0x3200e0);
  assert.equal(resolveTailsBodyArtBase(0xd1), 0x143d00);
  const baseB = resolveTailsBodyArtBase(0xeb);
  assert.equal(baseB, 0x143d00);
  const sliceB = resolveTailsDplcSlice(baseB, 0x3004);
  assert.equal(sliceB.numTiles, 4);
  assert.equal(sliceB.startTile, 4);
  assert.equal(sliceB.romAddress, 0x143d80);

  const frameB = extractTailsFrame(rom, 0xeb);
  assert.equal(frameB.frameId, 0xeb);
  assert.equal(frameB.tileCount, 4);
  assert.equal(frameB.tiles[0], 0xd);
  assert.equal(frameB.tiles[1], 0xe);
  assert.equal(frameB.tiles[2], 0xf);
  assert.equal(frameB.tiles[3], 0x1);
});

test('TS-2: tail DPLC extracts ArtUnc_Tails_Tail from Sonic 3 half for ArtTile_Player_2_Tail ($06B0)', () => {
  const rom = createSyntheticTailsRom();

  const slice = resolveTailsDplcSlice(TAILS_SPRITE_ROM_OFFSETS.ART_UNC_TAILS_TAIL, 0x3087);
  assert.equal(slice.artBase, 0x336620);
  assert.equal(slice.numTiles, 4);
  assert.equal(slice.startTile, 0x087);
  assert.equal(slice.romAddress, 0x337700);
  assert.equal(TAILS_VRAM_TILES.PLAYER_2, 0x06a0);
  assert.equal(TAILS_VRAM_TILES.PLAYER_2_TAIL, 0x06b0);

  const tailFrame = extractTailsTailFrame(rom, 0x27);
  assert.equal(tailFrame.frameId, 0x27);
  assert.equal(tailFrame.tileCount, 4);
  assert.equal(tailFrame.tiles[0], 0x5);
  assert.equal(tailFrame.tiles[1], 0x6);
  assert.equal(tailFrame.tiles[2], 0x7);
  assert.equal(tailFrame.tiles[3], 0x8);
  assert.equal(tailFrame.pieces.length, 1);
  assert.equal(tailFrame.pieces[0]?.widthTiles, 4);
  assert.equal(tailFrame.pieces[0]?.heightTiles, 1);
  assert.equal(tailFrame.pieces[0]?.xOffset, -25);
  assert.equal(tailFrame.pieces[0]?.yOffset, -20);
});

test('TS-3: Animate_Tails selects Walk/Run/Dash across $0600 and $0700 thresholds and handles Status_Push in $FF', () => {
  const rom = createSyntheticTailsRom();
  const scripts = parseTailsAnimScripts(
    rom,
    TAILS_SPRITE_ROM_OFFSETS.ANI_TAILS,
    TAILS_FRAME_COUNTS.BODY_ANIMS,
  );

  // (A) ground_vel = $0400 -> AniTails00 (Walk), frame $07, timer 4
  const stateA = createTailsBodyAnimState();
  stepTailsBodyAnimation(stateA, scripts, {
    anim: TAILS_ANIM_IDS.WALK,
    groundVel: 0x0400,
    angle: 0x00,
    facingLeft: false,
    pushing: false,
  });
  assert.equal(stateA.mappingFrame, 0x07);
  assert.equal(stateA.animTimer, 4);

  // (B) ground_vel = $0640 -> AniTails01 (Run), frame $21, timer 1
  const stateB = createTailsBodyAnimState();
  stepTailsBodyAnimation(stateB, scripts, {
    anim: TAILS_ANIM_IDS.WALK,
    groundVel: 0x0640,
    angle: 0x00,
    facingLeft: false,
    pushing: false,
  });
  assert.equal(stateB.mappingFrame, 0x21);
  assert.equal(stateB.animTimer, 1);

  // (C) ground_vel = $0720 -> AniTails1F (Dash), frame $C3, timer 0
  const stateC = createTailsBodyAnimState();
  stepTailsBodyAnimation(stateC, scripts, {
    anim: TAILS_ANIM_IDS.WALK,
    groundVel: 0x0720,
    angle: 0x00,
    facingLeft: false,
    pushing: false,
  });
  assert.equal(stateC.mappingFrame, 0xc3);
  assert.equal(stateC.animTimer, 0);

  // Status_Push inside $FF branch -> AniTails04 ($A9..$AC), timer = max(0, ($0800 - $0000) >> 6) = 32
  const statePush = createTailsBodyAnimState();
  stepTailsBodyAnimation(statePush, scripts, {
    anim: TAILS_ANIM_IDS.WALK,
    groundVel: 0x0000,
    angle: 0x00,
    facingLeft: false,
    pushing: true,
  });
  assert.equal(statePush.mappingFrame, 0xa9);
  assert.equal(statePush.animTimer, 0x20);
});

test('TS-3b: Status_Push keeps facing ^ flip_invert and applies the reverse-gravity V-flip toggle', () => {
  const rom = createSyntheticTailsRom();
  const scripts = parseTailsAnimScripts(
    rom,
    TAILS_SPRITE_ROM_OFFSETS.ANI_TAILS,
    TAILS_FRAME_COUNTS.BODY_ANIMS,
  );
  const base = { anim: TAILS_ANIM_IDS.WALK, groundVel: 0, pushing: true } as const;

  // Ceiling angle $80 facing right: angle = ~$80 = $7F; + $10 = $8F (bit 7 set) -> flip_invert = 3,
  // render_flags bits 1..0 = 0 ^ 3 = 3 (H and V flip). The push branch must not overwrite them.
  const ceiling = createTailsBodyAnimState();
  stepTailsBodyAnimation(ceiling, scripts, { ...base, angle: 0x80, facingLeft: false });
  assert.equal(ceiling.mappingFrame, 0xa9);
  assert.equal(ceiling.hFlip, true);
  assert.equal(ceiling.vFlip, true);

  // Same ceiling push with reverse gravity: the final toggle of bit 1 clears the V-flip.
  const ceilingReverse = createTailsBodyAnimState();
  stepTailsBodyAnimation(ceilingReverse, scripts, {
    ...base, angle: 0x80, facingLeft: false, reverseGravity: true,
  });
  assert.equal(ceilingReverse.hFlip, true);
  assert.equal(ceilingReverse.vFlip, false);

  // Flat ground facing left with reverse gravity: facing bit 0 plus the toggled V-flip.
  const flatReverse = createTailsBodyAnimState();
  stepTailsBodyAnimation(flatReverse, scripts, {
    ...base, angle: 0x00, facingLeft: true, reverseGravity: true,
  });
  assert.equal(flatReverse.hFlip, true);
  assert.equal(flatReverse.vFlip, true);

  // Flat ground, normal gravity, facing right: no flip at all.
  const flat = createTailsBodyAnimState();
  stepTailsBodyAnimation(flat, scripts, { ...base, angle: 0x00, facingLeft: false });
  assert.equal(flat.hFlip, false);
  assert.equal(flat.vFlip, false);

  // The push timer returns early on the next step; flags must still be recomputed, not accumulated.
  stepTailsBodyAnimation(ceilingReverse, scripts, {
    ...base, angle: 0x80, facingLeft: false, reverseGravity: true,
  });
  assert.equal(ceilingReverse.animTimer >= 0, true);
  assert.equal(ceilingReverse.hFlip, true);
  assert.equal(ceilingReverse.vFlip, false);
});

test('TS-4: Obj_Tails_Tail directional 8-way rotation in mode $FC (tail.anim = $03)', () => {
  const rom = createSyntheticTailsRom();
  const tailScripts = parseTailsAnimScripts(
    rom,
    TAILS_SPRITE_ROM_OFFSETS.ANI_TAILS_TAIL,
    TAILS_FRAME_COUNTS.TAIL_ANIMS,
  );
  const aniSelection = readTailsTailAniSelection(rom);

  const tailState = createTailsTailAnimState();
  stepTailsTailAnimation(tailState, tailScripts, aniSelection, {
    parentAnim: TAILS_ANIM_IDS.ROLL,
    parentMappingFrame: 0x96,
    parentXVel: 0x0200,
    parentYVel: -0x0200,
    facingLeft: false,
    pushing: false,
    reverseGravity: false,
  });

  // GetArcTan(+$0200, -$0200) = $E0 -> ~$E0 = $1F -> +$10 = $2F -> flipInvert = 0, bankOffset = 4
  assert.equal(tailState.anim, 0x03);
  assert.equal(tailState.mappingFrame, 0x09);
  assert.equal(tailState.hFlip, false);
  assert.equal(tailState.vFlip, false);
  assert.equal(tailState.animTimer, 3);

  // Upper quadrant flip invert when moving downward-left facing right:
  // GetArcTan(-$0200, +$0200) = $60 -> ~$60 = $9F -> +$10 = $AF (bit 7 set -> flipInvert = 3)
  const tailFlipped = createTailsTailAnimState();
  stepTailsTailAnimation(tailFlipped, tailScripts, aniSelection, {
    parentAnim: TAILS_ANIM_IDS.ROLL,
    parentMappingFrame: 0x96,
    parentXVel: -0x0200,
    parentYVel: 0x0200,
    facingLeft: false,
    pushing: false,
    reverseGravity: false,
  });
  assert.equal(tailFlipped.hFlip, true);
  assert.equal(tailFlipped.vFlip, true);
  assert.equal(tailFlipped.mappingFrame, 0x09); // ($AF >> 3) & $0C = 4 -> $05 + 4 = $09
});

test('TS-5: Obj_Tails_Tail selection in flight (2 propeller speeds), swimming (invisible), and Status_Push override', () => {
  const rom = createSyntheticTailsRom();
  const tailScripts = parseTailsAnimScripts(
    rom,
    TAILS_SPRITE_ROM_OFFSETS.ANI_TAILS_TAIL,
    TAILS_FRAME_COUNTS.TAIL_ANIMS,
  );
  const aniSelection = readTailsTailAniSelection(rom);

  // (A) parent.anim = $21 (Fly2 ascending) -> tail.anim = $0C ($27/$28, period 0)
  const stateA = createTailsTailAnimState();
  stepTailsTailAnimation(stateA, tailScripts, aniSelection, {
    parentAnim: TAILS_ANIM_IDS.FLY2,
    parentMappingFrame: 0xa0,
    parentXVel: 0,
    parentYVel: -0x0100,
    facingLeft: false,
    pushing: false,
  });
  assert.equal(stateA.anim, 0x0c);
  assert.equal(stateA.mappingFrame, 0x27);
  assert.equal(stateA.animTimer, 0);
  stepTailsTailAnimation(stateA, tailScripts, aniSelection, {
    parentAnim: TAILS_ANIM_IDS.FLY2,
    parentMappingFrame: 0xa0,
    parentXVel: 0,
    parentYVel: -0x0100,
    facingLeft: false,
    pushing: false,
  });
  assert.equal(stateA.mappingFrame, 0x28);

  // (B) parent.anim = $24 (FlyTired) -> tail.anim = $0B ($27/$28, period 1)
  const stateB = createTailsTailAnimState();
  stepTailsTailAnimation(stateB, tailScripts, aniSelection, {
    parentAnim: TAILS_ANIM_IDS.FLY_TIRED,
    parentMappingFrame: 0xa3,
    parentXVel: 0,
    parentYVel: 0x0100,
    facingLeft: false,
    pushing: false,
  });
  assert.equal(stateB.anim, 0x0b);
  assert.equal(stateB.mappingFrame, 0x27);
  assert.equal(stateB.animTimer, 1);

  // (C) parent.anim = $26 (Swim2) -> tail.anim = $00 (frame $00, invisible)
  const stateC = createTailsTailAnimState();
  stepTailsTailAnimation(stateC, tailScripts, aniSelection, {
    parentAnim: TAILS_ANIM_IDS.SWIM2,
    parentMappingFrame: 0xbd,
    parentXVel: 0,
    parentYVel: -0x0100,
    facingLeft: false,
    pushing: false,
  });
  assert.equal(stateC.anim, 0x00);
  assert.equal(stateC.mappingFrame, 0x00);

  // Push override: parentAnim = $00 with pushing=true and parentMappingFrame in $A9..$AC -> key $04 -> tail.anim $09
  const statePush = createTailsTailAnimState();
  stepTailsTailAnimation(statePush, tailScripts, aniSelection, {
    parentAnim: TAILS_ANIM_IDS.WALK,
    parentMappingFrame: 0xa9,
    parentXVel: 0,
    parentYVel: 0,
    facingLeft: false,
    pushing: true,
  });
  assert.equal(statePush.anim, 0x09);
  assert.equal(statePush.mappingFrame, 0x1e);
});

test('TS-6: Super Tails palette cycle writes CRAM indices 8, 9, and 11 while preserving index 10', () => {
  const rom = createSyntheticTailsRom();
  const normal = readTailsNormalPalette(rom);
  const water = readTailsWaterPaletteLine0(rom);
  const cycle = readSuperTailsPaletteCycle(rom);

  assert.equal(normal[8], 0x028e);
  assert.equal(normal[10], 0x0444);
  assert.equal(water[8], 0x0864);

  const line0 = new Uint16Array(normal);
  applySuperTailsPaletteStep(line0, cycle, 2);

  assert.equal(line0[8], 0x0aae);
  assert.equal(line0[9], 0x068e);
  assert.equal(line0[10], 0x0444, 'CRAM index 10 (+$14) must remain untouched');
  assert.equal(line0[11], 0x024c);
});

test('extractTailsSpriteAssets rejects ROM images smaller than 4 MiB', () => {
  assert.throws(() => extractTailsSpriteAssets(new Uint8Array(0x200000)), /Invalid ROM size/);
});

test('extractTailsSpriteAssets validates real /rom when mounted (skips gracefully without /rom)', () => {
  const rom = tryLoadMountedRom();
  if (rom === undefined) return;

  const assets = extractTailsSpriteAssets(rom);
  assert.equal(assets.bodyFrames.length, TAILS_FRAME_COUNTS.BODY);
  assert.equal(assets.tailFrames.length, TAILS_FRAME_COUNTS.TAIL);
  assert.equal(assets.bodyScripts.length, TAILS_FRAME_COUNTS.BODY_ANIMS);
  assert.equal(assets.tailScripts.length, TAILS_FRAME_COUNTS.TAIL_ANIMS);
  assert.equal(assets.tailAniSelection.length, TAILS_FRAME_COUNTS.TAIL_ANI_SELECTION);

  // Frame $00 is blank; stand frame $AD and extra-bank frame $EB (>= $D1) are populated
  assert.equal(assets.bodyFrames[0]?.pieces.length, 0);
  const stand = assets.bodyFrames[TAILS_KEY_FRAMES.STAND];
  assert.ok(stand && stand.pieces.length > 0 && stand.tileCount > 0);
  const superFrame = assets.bodyFrames[0xeb];
  assert.ok(superFrame && superFrame.pieces.length > 0 && superFrame.tileCount > 0);

  // Body frames with visible Obj_Tails_Tail fit in ArtTile_Player_2 ($06A0..$06AF = 16 tiles); the
  // ArtTile_Player_1 bank ($0680) is meant to stay free for Super Flickies (sonic3k.constants.asm:1431-1434@73de97c).
  // Note: web/scene-sprites.ts:94-96 currently places the Tails body at $0680, so the Super Flickies of
  // Phase 3 will need another bank to avoid colliding with it,
  // while locomotion frames (tail invisible) may span up to $06BB (28 tiles before RING at $06BC).
  for (const frame of assets.bodyFrames) {
    assert.ok(
      frame.tileCount <= 28,
      `Tails body frame 0x${frame.frameId.toString(16)} tileCount ${frame.tileCount} exceeds 28-tile window before RING`,
    );
  }
  for (const visibleTailBodyFrame of [0xad, 0x96, 0xa0, 0xa3, 0xa9]) {
    const f = assets.bodyFrames[visibleTailBodyFrame];
    assert.ok(
      f !== undefined && f.tileCount > 0 && f.tileCount <= 16,
      `Tails body frame 0x${visibleTailBodyFrame.toString(16)} must fit within 16 tiles when tail is visible`,
    );
  }
  assert.equal(assets.tailFrames[0]?.pieces.length, 0);
  for (let f = 1; f < assets.tailFrames.length; f++) {
    const tail = assets.tailFrames[f];
    assert.ok(tail !== undefined);
    assert.equal(tail.pieces.length, 1, `Tail frame 0x${f.toString(16)} must have 1 sprite piece`);
    assert.ok(tail.tileCount > 0 && tail.tileCount <= 12);
  }

  // Propeller frames $27 and $28 are 4x1 (32x8 px)
  const propA = assets.tailFrames[0x27]?.pieces[0];
  const propB = assets.tailFrames[0x28]?.pieces[0];
  assert.equal(propA?.widthTiles, 4);
  assert.equal(propA?.heightTiles, 1);
  assert.equal(propB?.widthTiles, 4);
  assert.equal(propB?.heightTiles, 1);
  assert.equal(propB?.hflip, true);

  // Verify ROM-parsed AniTails & Obj_Tails_Tail_AniSelection match TS-3..TS-5 contracts
  assert.equal(assets.bodyScripts[TAILS_ANIM_IDS.WALK]?.header, 0xff);
  assert.equal(assets.bodyScripts[TAILS_ANIM_IDS.WALK]?.frames[0], 0x07);
  assert.equal(assets.bodyScripts[TAILS_ANIM_IDS.RUN]?.frames[0], 0x21);
  assert.equal(assets.bodyScripts[TAILS_ANIM_IDS.DASH]?.frames[0], 0xc3);
  assert.equal(assets.bodyScripts[TAILS_ANIM_IDS.WAIT]?.frames[0], 0xad);
  assert.equal(assets.tailScripts[0x03]?.header, 0xfc);
  assert.equal(assets.tailScripts[0x0b]?.header, 0x01);
  assert.equal(assets.tailScripts[0x0c]?.header, 0x00);
  assert.equal(assets.tailAniSelection[TAILS_ANIM_IDS.WAIT], 0x01);
  assert.equal(assets.tailAniSelection[TAILS_ANIM_IDS.ROLL], 0x03);
  assert.equal(assets.tailAniSelection[TAILS_ANIM_IDS.PUSH], 0x09);
  assert.equal(assets.tailAniSelection[TAILS_ANIM_IDS.FLY2], 0x0c);
  assert.equal(assets.tailAniSelection[TAILS_ANIM_IDS.FLY_TIRED], 0x0b);
  assert.equal(assets.tailAniSelection[TAILS_ANIM_IDS.SWIM2], 0x00);

  // Palettes loaded from ROM: Tails fur indices 8, 9, 11 populated and distinct underwater
  assert.notEqual(assets.normalPalette[8], 0);
  assert.notEqual(assets.normalPalette[9], 0);
  assert.notEqual(assets.normalPalette[11], 0);
  assert.notEqual(assets.waterPaletteLine0[8], assets.normalPalette[8]);
});
