import { positionToPixel } from '../../src/core/fixed/index.ts';
import type { SpriteDefinition } from '../../src/core/frame/scene.ts';
import {
  DEFEAT_EXPLOSION_LIFETIME, FLAME_ACTIVE_UPDATES, IMPACT_LIFETIME, MISSILE_RISE_UPDATES,
  isAiz1MinibossFlashLight, type Aiz1MinibossState,
} from '../../src/core/objects/aiz1-miniboss.ts';
import { AIZ1_MINIBOSS_MODE_COMBAT, AIZ1_MINIBOSS_MODE_CUTSCENE } from '../../src/core/state/types.ts';
import type { Aiz1MinibossMappingFrame } from '../../src/original/aiz1-miniboss-art.ts';
import type { MinibossVisuals } from '../../src/original/aiz1-miniboss-visuals.ts';
import { appendMappedSprites, type ObjectSpriteFrame } from '../../src/original/level-objects.ts';

function mapFrames(frames: readonly Aiz1MinibossMappingFrame[]): ObjectSpriteFrame[] {
  return frames.map(frame => ({
    pieces: frame.pieces.map(p => ({ ...p, dx: p.xOffset, dy: p.yOffset, tileOffset: p.tileIndex })),
  }));
}

export function minibossTileCount({ art }: MinibossVisuals): number {
  return art.shipArt.tileCount + art.fireArt.tileCount + art.explosionArt.tileCount;
}

interface View {
  readonly camX: number;
  readonly camY: number;
  readonly animTick: number;
}

function active(state?: Readonly<Aiz1MinibossState>): state is Readonly<Aiz1MinibossState> {
  return state !== undefined && (state.mode === AIZ1_MINIBOSS_MODE_COMBAT || state.mode === AIZ1_MINIBOSS_MODE_CUTSCENE);
}

export class MinibossSprites {
  private readonly visuals: MinibossVisuals;
  private readonly layers = Array.from({ length: 8 }, (): SpriteDefinition[] => []);
  private readonly ship: ObjectSpriteFrame[];
  private readonly fire: ObjectSpriteFrame[];
  private readonly explosions: ObjectSpriteFrame[];
  private readonly shipBase: number;
  private readonly fireBase: number;
  private readonly explosionBase: number;

  constructor(visuals: MinibossVisuals, tiles: Uint8Array, firstTile: number) {
    this.visuals = visuals;
    const { art } = visuals;
    this.ship = mapFrames(art.shipFrames);
    this.fire = mapFrames(art.flameFrames);
    this.explosions = mapFrames(visuals.explosionFrames);
    this.shipBase = firstTile;
    this.fireBase = firstTile + art.shipArt.tileCount;
    this.explosionBase = this.fireBase + art.fireArt.tileCount;
    tiles.set(art.shipArt.tiles, this.shipBase * 64);
    tiles.set(art.fireArt.tiles, this.fireBase * 64);
    tiles.set(art.explosionArt.tiles, this.explosionBase * 64);
  }

  applyPalette(palette: Uint16Array, miniboss?: Readonly<Aiz1MinibossState>): void {
    if (!active(miniboss) || !miniboss.bossFlag || miniboss.forestResourcesRestored) return;
    const { art, hull, hitColors } = this.visuals;
    const base = hull.palette * 16;
    palette.set(art.palette, base);
    if (!miniboss.hitTimer) return;
    const light = isAiz1MinibossFlashLight(miniboss);
    for (const color of hitColors) palette[base + color.index] = light ? color.light : color.normal;
  }

  append(out: SpriteDefinition[], view: View, miniboss?: Readonly<Aiz1MinibossState>): void {
    if (!active(miniboss)) return;
    for (const layer of this.layers) layer.length = 0;
    const s = miniboss;
    const v = this.visuals;
    const x = positionToPixel(s.xPos) - view.camX;
    const y = positionToPixel(s.yPos) - view.camY;
    const flip = !s.facingLeft;
    const localX = (dx: number) => x + (flip ? -dx : dx);
    const tick = view.animTick;
    const ship = (part: typeof v.engine, frame: number, px: number, py: number, vflip = false) =>
      appendMappedSprites(this.layers[part.order]!, this.ship[frame], px, py, this.shipBase, part.palette, part.priority, flip, vflip);
    const explosion = (frame: number, px: number, py: number) =>
      appendMappedSprites(this.layers[v.explosion.order]!, this.explosions[frame], px, py, this.explosionBase,
        v.explosion.palette, v.explosion.priority, false, false);

    if (s.accessoriesActive && !s.defeatControllerActive) {
      const [engine, side] = v.accessories;
      if (engine) ship(v.engine, v.engineCycle[tick % v.engineCycle.length] ?? v.engine.frame,
        localX(engine.x), y + engine.y);
      if (side) ship(v.side, v.side.frame, localX(side.x), y + side.y);
    }
    if (s.bossFlag && !s.defeatControllerActive) ship(v.hull, v.hull.frame, x, y);

    const combat = s.mode === AIZ1_MINIBOSS_MODE_COMBAT;
    const launchers = combat ? v.combatLaunchers : v.launchers;
    for (const [i, offset] of launchers.entries()) {
      const px = localX(offset.x);
      const py = y + offset.y;
      const missile = s.missileState[i] ?? 0;
      const sinceLaunch = missile === 1 ? MISSILE_RISE_UPDATES - (s.missileTimer[i] ?? 0) : -1;
      if (s.accessoriesActive && !s.defeated && (!combat || s.dorsalEnabled)) {
        const open = combat ? v.openingCombat : v.opening;
        const untilLaunch = s.launcherTimer[i] ?? 0;
        let frame = v.launcher.frame;
        if (s.launcherState[i] && untilLaunch <= open.length) frame = open[open.length - untilLaunch] ?? frame;
        if (sinceLaunch >= 0) {
          frame = v.closing[sinceLaunch] ?? frame;
          const flash = v.flash[sinceLaunch];
          if (flash !== undefined) ship(v.muzzle, flash, px, py);
        }
        ship(v.launcher, frame, px, py);
      }
      if (missile !== 0 && missile !== 3) {
        ship(v.missile, v.missileCycle[tick % v.missileCycle.length] ?? v.missile.frame,
          positionToPixel(s.missileXPos[i] ?? 0) - view.camX,
          positionToPixel(s.missileYPos[i] ?? 0) - view.camY, missile === 4);
      }
    }

    for (const [i, timer] of s.flameTimer.entries()) {
      if (!timer || timer > FLAME_ACTIVE_UPDATES) continue;
      const px = x + s.flameDir * (s.flameOffsetX[i] ?? 0);
      const age = FLAME_ACTIVE_UPDATES - timer;
      if (timer <= v.burnout.length) explosion(v.burnout[v.burnout.length - timer]!, px, y);
      else appendMappedSprites(this.layers[v.flame.order]!, this.fire[v.ignition[age % v.ignition.length]!], px, y,
        this.fireBase, v.flame.palette, v.flame.priority, s.flameDir > 0, false);
    }
    if (s.flameTipActive) {
      const age = Math.max(0, FLAME_ACTIVE_UPDATES - s.flameTipTimer);
      const frame = v.tongue[Math.min(age, v.tongue.length - 1)]!;
      appendMappedSprites(this.layers[v.flame.order]!, this.fire[frame], s.flameTipX - view.camX, s.flameTipY - view.camY,
        this.fireBase, v.flame.palette, v.flame.priority, s.flameDir > 0, false);
    }
    for (const [i, timer] of s.impactTimer.entries()) {
      if (!s.impactActive[i] || !timer || timer > IMPACT_LIFETIME) continue;
      explosion(v.impact[Math.min(IMPACT_LIFETIME - timer, v.impact.length - 1)]!,
        (s.impactX[i] ?? 0) - view.camX, (s.impactY[i] ?? 0) - view.camY);
    }
    for (const [i, timer] of s.defeatExplosionTimer.entries()) {
      if (timer) explosion(v.impact[Math.min(DEFEAT_EXPLOSION_LIFETIME - timer, v.impact.length - 1)]!,
        (s.defeatExplosionX[i] ?? 0) - view.camX, (s.defeatExplosionY[i] ?? 0) - view.camY);
    }
    if ((tick & 1) === 0) {
      for (const [i, live] of s.debrisActive.entries()) {
        if (live) ship(v.hull, this.ship.length - s.debrisActive.length + i,
          positionToPixel(s.debrisXPos[i] ?? 0) - view.camX, positionToPixel(s.debrisYPos[i] ?? 0) - view.camY);
      }
    }
    for (const layer of this.layers) {
      for (const sprite of layer) {
        if (out.length >= 80) return;
        out.push(sprite);
      }
    }
  }
}
