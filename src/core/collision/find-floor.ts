// Terrain floor and ceiling collision detection (FindFloor / FindCeiling).
// Matches docs/specs/level/collision.md (sonic3k.asm:19223-19401@73de97c).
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
} from './types.ts';

function evaluateBlockColumn(
  blockDesc: number,
  xInBlock: number,
  solid: SolidPath | number,
  vMask: number,
  collision: LevelCollisionData,
  out: CollisionResult,
): number {
  const blockId = blockDesc & BLOCK_ID_MASK;
  if (blockId === 0) {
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

  if (hFlip) {
    angle = wrapU8(sub16(0, angle));
  }
  if (vFlip) {
    angle = wrapU8(sub16(sub16(0, add16(angle, 0x40)), 0x40));
  }
  out.angle = angle;

  let col = xInBlock & 0x0f;
  if (hFlip) {
    col = sub16(15, col);
  }

  const heightIndex = shiftLeft16(shapeId, 4) | col;
  let height = wrap8(collision.heightMaps[heightIndex] ?? 0);
  if (height === 0) {
    return 0;
  }

  if (((blockDesc ^ vMask) & BLOCK_V_FLIP) !== 0) {
    height = wrap8(sub16(0, height));
  }

  return height;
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

// Dedicated 2nd-block evaluation (docs/specs/level/collision.md section 3.3, sonic3k.asm:19332-19401@73de97c).
// Preserves out.angle when the 2nd block is empty/passable.
function evaluateFloorSecondBlock(
  x: number,
  y2: number,
  solid: SolidPath | number,
  vMask: number,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
): number {
  const blockDesc = readBlockDescAt(x, y2, layout, chunks);
  const yLocal = y2 & 0x0f;
  const h = evaluateBlockColumn(blockDesc, x, solid, vMask, collision, out);

  if (h === 0) {
    return sub16(15, yLocal);
  }
  if (h > 0) {
    return sub16(15, add16(h, yLocal));
  }
  const sum = add16(yLocal, h);
  return sum >= 0 ? sub16(15, yLocal) : sub16(-1, yLocal);
}

// Unified 2-block vertical probe for floor (stepY = +16, vMask = 0) and ceiling (stepY = -16, vMask = $0800).
// Matches docs/specs/level/collision.md section 3.1 (sonic3k.asm:19250-19326@73de97c).
function findFloorProbe(
  x: number,
  yProbe: number,
  solid: SolidPath | number,
  stepY: number,
  vMask: number,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  const blockDesc = readBlockDescAt(x, yProbe, layout, chunks);
  const yLocal = yProbe & 0x0f;
  const h = evaluateBlockColumn(blockDesc, x, solid, vMask, collision, out);

  if (h === 0) {
    const dist2 = evaluateFloorSecondBlock(
      x,
      add16(yProbe, stepY),
      solid,
      vMask,
      layout,
      chunks,
      collision,
      out,
    );
    out.dist = add16(dist2, 16);
    return;
  }

  if (h > 0) {
    if (h === 16) {
      const dist2 = evaluateFloorSecondBlock(
        x,
        sub16(yProbe, stepY),
        solid,
        vMask,
        layout,
        chunks,
        collision,
        out,
      );
      out.dist = sub16(dist2, 16);
      return;
    }
    out.dist = sub16(15, add16(h, yLocal));
    return;
  }

  const sum = add16(yLocal, h);
  if (sum >= 0) {
    const dist2 = evaluateFloorSecondBlock(
      x,
      add16(yProbe, stepY),
      solid,
      vMask,
      layout,
      chunks,
      collision,
      out,
    );
    out.dist = add16(dist2, 16);
  } else {
    const dist2 = evaluateFloorSecondBlock(
      x,
      sub16(yProbe, stepY),
      solid,
      vMask,
      layout,
      chunks,
      collision,
      out,
    );
    out.dist = sub16(dist2, 16);
  }
}

export function findFloorInBlock(
  blockDesc: number,
  xInBlock: number,
  yInBlock: number,
  solid: SolidPath | number,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  const yLocal = yInBlock & 0x0f;
  const h = evaluateBlockColumn(blockDesc, xInBlock, solid, 0, collision, out);
  if (h === 0) {
    out.dist = sub16(15, yLocal);
    return;
  }
  if (h > 0) {
    out.dist = sub16(15, add16(h, yLocal));
    return;
  }
  const sum = add16(yLocal, h);
  out.dist = sum >= 0 ? sub16(15, yLocal) : sub16(-1, yLocal);
}

export function findFloor(
  x: number,
  y: number,
  solid: SolidPath | number,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  findFloorProbe(x, y, solid, 16, 0, layout, chunks, collision, out);
}

// Two-block vertical floor probe (extension to block below when upper is empty,
// regression to block above when lower is full solid). Zero heap allocation (ADR-0016).
export function findFloorTwoBlocks(
  x: number,
  y: number,
  solid: SolidPath | number,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  findFloorProbe(x, y, solid, 16, 0, layout, chunks, collision, out);
}

export function findCeiling(
  x: number,
  y: number,
  solid: SolidPath | number,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  findFloorProbe(x, y ^ 0x0f, solid, -16, BLOCK_V_FLIP, layout, chunks, collision, out);
}
