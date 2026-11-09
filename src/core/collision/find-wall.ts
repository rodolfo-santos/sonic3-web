// Terrain wall collision detection (FindWall).
// Matches docs/specs/level/collision.md (sonic3k.asm:19509-19634@73de97c).
import {
  add16,
  shiftLeft16,
  shiftRightArithmetic,
  sub16,
  wrap8,
  wrapU8,
} from '../fixed/index.ts';
import {
  BLOCK_H_FLIP,
  BLOCK_ID_MASK,
  BLOCK_SOLID_PRIMARY,
  BLOCK_SOLID_SECONDARY,
  BLOCK_V_FLIP,
  type ChunkTable,
  type CollisionResult,
  type LevelCollisionData,
  type LevelLayout,
  type SolidPath,
  type WallDirection,
} from './types.ts';

function evaluateBlockRow(
  blockDesc: number,
  yInBlock: number,
  solid: SolidPath | number,
  hMask: number,
  collision: LevelCollisionData,
  out: CollisionResult,
): number {
  const blockId = blockDesc & BLOCK_ID_MASK;
  if (blockId === 0 || !collision.heightMapsRot) {
    return 0;
  }

  const solidMask =
    typeof solid === 'number'
      ? 1 << solid
      : solid === 'secondary'
        ? BLOCK_SOLID_SECONDARY
        : BLOCK_SOLID_PRIMARY;
  if ((blockDesc & solidMask) === 0) {
    return 0;
  }

  const isPrimary = typeof solid === 'number' ? solid < 14 : solid !== 'secondary';
  const solidTable = isPrimary ? collision.solidIndexPrimary : collision.solidIndexSecondary;
  const shapeId = solidTable[blockId] ?? 0;
  if (shapeId === 0) {
    return 0;
  }

  let angle = collision.angleArray[shapeId] ?? 0;
  const hFlip = (blockDesc & BLOCK_H_FLIP) !== 0;
  const vFlip = (blockDesc & BLOCK_V_FLIP) !== 0;

  if (vFlip) {
    angle = wrapU8(sub16(sub16(0, add16(angle, 0x40)), 0x40));
  }
  if (hFlip) {
    angle = wrapU8(sub16(0, angle));
  }
  out.angle = angle;

  let row = yInBlock & 0x0f;
  if (vFlip) {
    row = sub16(15, row);
  }

  const rotIndex = shiftLeft16(shapeId, 4) | row;
  let wallWidth = wrap8(collision.heightMapsRot[rotIndex] ?? 0);
  if (wallWidth === 0) {
    return 0;
  }

  if (((blockDesc ^ hMask) & BLOCK_H_FLIP) !== 0) {
    wallWidth = wrap8(sub16(0, wallWidth));
  }

  return wallWidth;
}

function readBlockDescAt(
  x: number,
  y: number,
  layout: LevelLayout,
  chunks: ChunkTable,
): number {
  const chunkCol = shiftRightArithmetic(x, 7);
  const chunkRow = shiftRightArithmetic(y, 7);
  const chunkId = layout.getChunkId(chunkRow, chunkCol);

  const blockCol = shiftRightArithmetic(x & 0x70, 4);
  const blockRow = shiftRightArithmetic(y & 0x70, 4);
  return chunks.getBlockDesc(chunkId, blockRow, blockCol);
}

// Dedicated 2nd-block evaluation for horizontal wall probes (docs/specs/level/collision.md section 4, sonic3k.asm:19645-19709@73de97c).
function evaluateWallSecondBlock(
  x2: number,
  y: number,
  solid: SolidPath | number,
  hMask: number,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
): number {
  const blockDesc = readBlockDescAt(x2, y, layout, chunks);
  const xLocal = x2 & 0x0f;
  const w = evaluateBlockRow(blockDesc, y, solid, hMask, collision, out);

  if (w === 0) {
    return sub16(15, xLocal);
  }
  if (w > 0) {
    return sub16(15, add16(w, xLocal));
  }
  const sum = add16(xLocal, w);
  return sum >= 0 ? sub16(15, xLocal) : sub16(-1, xLocal);
}

// Unified 2-block horizontal probe for right wall (stepX = +16, hMask = 0) and left wall (stepX = -16, hMask = $0400).
// Matches docs/specs/level/collision.md section 4 (sonic3k.asm:19509-19634@73de97c).
function findWallProbe(
  xProbe: number,
  y: number,
  solid: SolidPath | number,
  stepX: number,
  hMask: number,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  const blockDesc = readBlockDescAt(xProbe, y, layout, chunks);
  const xLocal = xProbe & 0x0f;
  const w = evaluateBlockRow(blockDesc, y, solid, hMask, collision, out);

  if (w === 0) {
    const dist2 = evaluateWallSecondBlock(
      add16(xProbe, stepX),
      y,
      solid,
      hMask,
      layout,
      chunks,
      collision,
      out,
    );
    out.dist = add16(dist2, 16);
    return;
  }

  if (w > 0) {
    if (w === 16) {
      const dist2 = evaluateWallSecondBlock(
        sub16(xProbe, stepX),
        y,
        solid,
        hMask,
        layout,
        chunks,
        collision,
        out,
      );
      out.dist = sub16(dist2, 16);
      return;
    }
    out.dist = sub16(15, add16(w, xLocal));
    return;
  }

  const sum = add16(xLocal, w);
  if (sum >= 0) {
    const dist2 = evaluateWallSecondBlock(
      add16(xProbe, stepX),
      y,
      solid,
      hMask,
      layout,
      chunks,
      collision,
      out,
    );
    out.dist = add16(dist2, 16);
  } else {
    const dist2 = evaluateWallSecondBlock(
      sub16(xProbe, stepX),
      y,
      solid,
      hMask,
      layout,
      chunks,
      collision,
      out,
    );
    out.dist = sub16(dist2, 16);
  }
}

export function findWallInBlock(
  blockDesc: number,
  xInBlock: number,
  yInBlock: number,
  solid: SolidPath | number,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  const xLocal = xInBlock & 0x0f;
  const w = evaluateBlockRow(blockDesc, yInBlock, solid, 0, collision, out);
  if (w === 0) {
    out.dist = sub16(15, xLocal);
    return;
  }
  if (w > 0) {
    out.dist = sub16(15, add16(w, xLocal));
    return;
  }
  const sum = add16(xLocal, w);
  out.dist = sum >= 0 ? sub16(15, xLocal) : sub16(-1, xLocal);
}

export function findWall(
  x: number,
  y: number,
  solid: SolidPath | number,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
  direction: WallDirection = 'right',
): void {
  if (direction === 'left') {
    findWallProbe(x ^ 0x0f, y, solid, -16, BLOCK_H_FLIP, layout, chunks, collision, out);
    return;
  }
  findWallProbe(x, y, solid, 16, 0, layout, chunks, collision, out);
}

// Two-block horizontal wall probe (supports 'right' and 'left' movement directions). Zero heap allocation (ADR-0016).
export function findWallTwoBlocks(
  x: number,
  y: number,
  solid: SolidPath | number,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
  direction: WallDirection = 'right',
): void {
  findWall(x, y, solid, layout, chunks, collision, out, direction);
}
