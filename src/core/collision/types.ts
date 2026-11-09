// Types and constants for level terrain collision.
// Conforms to docs/specs/level/collision.md (sonic3k.asm:9575-9601, 19151-19401@73de97c).

export interface CollisionResult {
  dist: number;
  angle: number;
}

export type SolidPath = 'primary' | 'secondary';
export type WallDirection = 'left' | 'right';

// Block descriptor bitmasks in 128x128 chunk word (docs/specs/level/layout.md:69-80)
export const BLOCK_ID_MASK = 0x03ff; // bits 0..9: block index (0..1023)
export const BLOCK_H_FLIP = 1 << 10; // bit 10: horizontal flip ($0400)
export const BLOCK_V_FLIP = 1 << 11; // bit 11: vertical flip ($0800)

// Solidity bits in chunk word (docs/specs/level/collision.md:40-41, layout.md:77-80)
export const BLOCK_SOLID_TOP_PRIMARY = 1 << 12; // bit 12: Path 1 Top-Solid ($1000)
export const BLOCK_SOLID_LRB_PRIMARY = 1 << 13; // bit 13: Path 1 LRB-Solid ($2000)
export const BLOCK_SOLID_TOP_SECONDARY = 1 << 14; // bit 14: Path 2 Top-Solid ($4000)
export const BLOCK_SOLID_LRB_SECONDARY = 1 << 15; // bit 15: Path 2 LRB-Solid ($8000)

// Exact bit numbers tested in block descriptor (docs/specs/level/collision.md:40-41, 214-216)
export const SOLID_BIT_PATH1_TOP = 12; // $0C
export const SOLID_BIT_PATH1_LRB = 13; // $0D
export const SOLID_BIT_PATH2_TOP = 14; // $0E
export const SOLID_BIT_PATH2_LRB = 15; // $0F

// Backward-compatible aliases for existing tests
export const BLOCK_SOLID_PRIMARY = BLOCK_SOLID_TOP_PRIMARY; // bit 12 ($1000)
export const BLOCK_SOLID_SECONDARY = BLOCK_SOLID_LRB_PRIMARY; // bit 13 ($2000)

export interface LevelCollisionData {
  readonly angleArray: Uint8Array; // 256 bytes
  readonly heightMaps: Uint8Array; // 4096 bytes (256 * 16)
  readonly heightMapsRot?: Uint8Array; // 4096 bytes
  readonly solidIndexPrimary: Uint8Array; // 1536 entries: block_id -> shape_id
  readonly solidIndexSecondary: Uint8Array; // 1536 entries: block_id -> shape_id
}

export interface ChunkTable {
  getBlockDesc(chunkId: number, blockRow: number, blockCol: number): number;
}

export interface LevelLayout {
  getChunkId(chunkRow: number, chunkCol: number): number;
}
