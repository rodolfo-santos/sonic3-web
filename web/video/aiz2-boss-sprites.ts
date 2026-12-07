// Compositor 320x224 do chefe de AIZ2: plano da nave bombardeira pela segunda câmera, hélices,
// bombas, fragmentos, árvores de fundo, nave pequena de fuga, Flame Boss, nave do Eggman, explosões
// e detritos. Lê só a visão por quadro (aiz2-boss-view.ts) e a arte lida da ROM em runtime.
import type { SpriteDefinition } from '../../src/core/frame/scene.ts';
import type { Aiz1MinibossMappingFrame } from '../../src/original/aiz1-miniboss-art.ts';
import { Aiz2ShipBankSwap, type Aiz2PixelArt } from '../../src/original/aiz2-boss-art.ts';
import {
  AIZ2_BOSS_EGGMAN_OFFSET, AIZ2_BOSS_FLASH_COLOR_INDICES, AIZ2_BOSS_HIDDEN_FRAME, type Aiz2BossSpriteData,
} from '../../src/original/aiz2-boss-sprites.ts';
import type { Aiz2BossTables } from '../../src/original/aiz2-boss-tables.ts';
import { appendMappedSprites, type ObjectSpriteFrame } from '../../src/original/level-objects.ts';
import type { Aiz2BossSheet, Aiz2BossView } from '../aiz2-boss-view.ts';

export interface Aiz2BossVisuals {
  readonly sprites: Aiz2BossSpriteData;
  readonly tables: Aiz2BossTables;
}

/**
 * Linha de CRAM (base 0) das paletas da nave, da nave pequena, do chefe, da piscada e do Knuckles.
 * A spec chama de "linha 2" (contagem a partir de 1) a da nave e a da piscada e de "linha 1" a do
 * chefe; na ROM, 15 das 16 cores da nave e as 7 cores normais da piscada batem com a linha 1 (base 0)
 * da arena e da paleta do chefe, e o descritor do corpo usa a linha 1 (conferido em 2026-12-06).
 */
export const AIZ2_BOSS_PALETTE_LINE = 1;

/** Prioridade das hélices (docs/specs/objects/aiz2-boss.md, "Hélices"). */
const PROPELLER_ORDER = 0x080;
// [dedução] A spec não fixa a prioridade da bomba, dos fragmentos e da nave pequena; ficam à frente
// das árvores (0x280 e 0x380) e atrás das hélices, com os fragmentos à frente da bomba.
const BOMB_ORDER = 0x200;
const FRAGMENT_ORDER = 0x100;
const SMALL_SHIP_ORDER = 0x200;
/** Árvores e nave pequena usam coordenadas de sprite do VDP: a tela começa em 128. */
const VDP_ORIGIN = 128;
const TREE_Y = 233;
const TREE_VISIBLE_BELOW_X = 448;
const MAX_SPRITES = 80;

interface Sheet {
  readonly frames: readonly ObjectSpriteFrame[];
  readonly base: number;
  readonly palette: number;
  readonly priority: boolean;
  readonly order: number;
}

function mapFrames(frames: readonly Aiz1MinibossMappingFrame[]): ObjectSpriteFrame[] {
  return frames.map(frame => ({
    pieces: frame.pieces.map(p => ({ ...p, dx: p.xOffset, dy: p.yOffset, tileOffset: p.tileIndex })),
  }));
}

function arts({ sprites }: Aiz2BossVisuals): Aiz2PixelArt[] {
  return [sprites.art.bomber, sprites.art.boss, sprites.treeArt, sprites.robotnikArt, sprites.explosionArt];
}

export function aiz2BossTileCount(visuals: Aiz2BossVisuals): number {
  return arts(visuals).reduce((sum, art) => sum + art.tileCount, 0);
}

export class Aiz2BossSprites {
  private readonly visuals: Aiz2BossVisuals;
  private readonly sheets: Readonly<Record<Aiz2BossSheet, Sheet>>;
  private readonly layers = Array.from({ length: 8 }, (): SpriteDefinition[] => []);
  private readonly swap: Aiz2ShipBankSwap;

  constructor(visuals: Aiz2BossVisuals, tiles: Uint8Array, firstTile: number) {
    this.visuals = visuals;
    const bases: number[] = [];
    let next = firstTile;
    for (const art of arts(visuals)) {
      tiles.set(art.tiles, next * 64);
      bases.push(next);
      next += art.tileCount;
    }
    const [bomber, boss, tree, robotnik, explosion] = bases as [number, number, number, number, number];
    const s = visuals.sprites;
    // A arte do bombardeio tem linha 0 no descritor; a linha de cada peça vem do mapeamento.
    const plain = (frames: readonly Aiz1MinibossMappingFrame[], base: number, order: number): Sheet =>
      ({ frames: mapFrames(frames), base, palette: 0, priority: false, order });
    this.sheets = {
      propeller: plain(s.propellerFrames, bomber, PROPELLER_ORDER),
      'bomb-explode': plain(s.bombExplodeFrames, bomber, BOMB_ORDER),
      'small-ship': plain(s.smallShipFrames, bomber, SMALL_SHIP_ORDER),
      'bg-tree': plain(s.treeFrames, tree, 0x280),
      'end-boss': { frames: mapFrames(s.endBossFrames), base: boss, ...s.endBossBase },
      'robotnik-ship': { frames: mapFrames(s.robotnikFrames), base: robotnik, ...s.robotnikBase },
      'boss-explosion': { frames: mapFrames(s.explosionFrames), base: explosion, ...s.explosionBase },
    };
    this.swap = new Aiz2ShipBankSwap(s.art.shipBank);
  }

  /**
   * Desenha os planos com o banco da nave no lugar do secundário enquanto a visão disser que ele
   * está carregado: os tiles ficam no buffer da cena e os blocos voltam ao fim de `draw`.
   */
  withShipBank(blockWords: Uint16Array, tiles: Uint8Array, view: Aiz2BossView | undefined, draw: () => void): void {
    if (!view?.shipBankLoaded) {
      this.swap.restoreTiles();
      draw();
      return;
    }
    this.swap.applyTiles(tiles);
    this.swap.withShipBlocks(blockWords, draw);
  }

  applyPalette(palette: Uint16Array, view: Aiz2BossView | undefined): void {
    if (view === undefined) return;
    const { tables, sprites } = this.visuals;
    const base = AIZ2_BOSS_PALETTE_LINE * 16;
    switch (view.paletteLine1) {
      case 'ship': palette.set(tables.shipPalette, base); break;
      case 'small-ship':
        palette.set(tables.shipPalette, base);
        palette.set(tables.smallShipPalette, base + 1);
        break;
      case 'boss': palette.set(tables.bossPalette, base); break;
      case 'knuckles': palette.set(tables.knucklesCutscenePalette, base); break;
      default: break;
    }
    if (view.flash === undefined) return;
    const colors = view.flash === 'light' ? sprites.flashLight : sprites.flashNormal;
    AIZ2_BOSS_FLASH_COLOR_INDICES.forEach((index, i) => { palette[base + index] = colors[i] ?? 0; });
  }

  append(out: SpriteDefinition[], view: Aiz2BossView | undefined, camX: number, camY: number): void {
    if (view === undefined) return;
    for (const layer of this.layers) layer.length = 0;
    const { sheets } = this;
    const s = this.visuals.sprites;
    const put = (sheet: Sheet, frame: number | undefined, x: number, y: number, hflip = false, vflip = false,
      order = sheet.order, priority = sheet.priority) => {
      if (frame === undefined) return;
      appendMappedSprites(this.layers[(order >> 7) & 7]!, sheet.frames[frame], x, y, sheet.base, sheet.palette,
        priority, hflip, vflip);
    };

    if (view.ship !== undefined) {
      const { cameraX, cameraY, age } = view.ship;
      const frame = s.propellerCycle[age % s.propellerCycle.length];
      for (const p of view.propellers) put(sheets.propeller, frame, p.x - cameraX, p.y - cameraY);
    }
    for (const bomb of view.bombs) put(sheets['bomb-explode'], 0, bomb.x - camX, bomb.y - camY);
    for (const fragment of view.fragments) {
      if (fragment.age < 0) continue;
      const frame = s.fragmentTimelines[fragment.animation]?.[fragment.age];
      put(sheets['bomb-explode'], frame, fragment.x - camX, fragment.y - camY, false, false, FRAGMENT_ORDER);
    }
    for (const tree of view.trees) {
      if (tree.x >= TREE_VISIBLE_BELOW_X) continue;
      put(sheets['bg-tree'], 0, tree.x - VDP_ORIGIN, TREE_Y - VDP_ORIGIN, false, false, tree.priority);
    }
    if (view.smallShip !== undefined) {
      put(sheets['small-ship'], 0, view.smallShip.x - VDP_ORIGIN, view.smallShip.y - VDP_ORIGIN);
    }
    const boss = view.boss;
    if (boss !== undefined) {
      const x = boss.x - camX;
      const y = boss.y - camY;
      const flip = !boss.facingLeft;
      if (boss.frame !== AIZ2_BOSS_HIDDEN_FRAME) {
        put(sheets['end-boss'], boss.frame, x, y, flip, false, sheets['end-boss'].order,
          boss.highPriority ?? sheets['end-boss'].priority);
      }
      put(sheets['robotnik-ship'], boss.eggmanFrame, x + AIZ2_BOSS_EGGMAN_OFFSET.x, y + AIZ2_BOSS_EGGMAN_OFFSET.y, flip);
    }
    for (const part of view.parts) {
      const sheet = sheets[part.sheet];
      put(sheet, part.frame, part.x - camX, part.y - camY, part.hflip, part.vflip, part.order ?? sheet.order);
    }
    for (const layer of this.layers) {
      for (const sprite of layer) {
        if (out.length >= MAX_SPRITES) return;
        out.push(sprite);
      }
    }
  }
}
