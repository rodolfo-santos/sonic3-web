// Dados gráficos da seção "Arte e animação" de docs/specs/objects/aiz1-miniboss.md.
// Os descritores e scripts estão entre os recursos da luta e a paleta documentada.
import {
  AIZ1_MINIBOSS_ROM_OFFSETS as ROM,
  parseAiz1MinibossMappings,
  type Aiz1MinibossArt,
} from './aiz1-miniboss-art.ts';

interface Part {
  readonly palette: number;
  readonly priority: boolean;
  readonly order: number;
  readonly frame: number;
}

interface ChildOffset {
  readonly x: number;
  readonly y: number;
}

export function readMinibossVisuals(rom: Uint8Array, art: Aiz1MinibossArt) {
  const view = new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
  const end = ROM.PALETTE;
  const combatStart = 0x068a24;
  let cursor: number = combatStart;
  while (cursor < end && view.getUint32(cursor) !== ROM.MAP_SHIP) cursor += 2;
  if (cursor >= end) throw new Error('Missing Fire Breath ship descriptor');
  const settings = cursor;

  function part(): Part {
    const tile = view.getUint16(cursor);
    const frame = view.getUint8(cursor + 6);
    const order = view.getUint16(cursor + 2) >> 7;
    if (order > 7) throw new Error('Invalid Fire Breath sprite priority');
    cursor += 8;
    return { order, palette: (tile >> 13) & 3, priority: (tile & 0x8000) !== 0, frame };
  }

  function mappedPart() {
    const mapping = view.getUint32(cursor);
    cursor += 4;
    return { ...part(), mapping };
  }

  const hull = mappedPart();
  const engine = part();
  const side = part();
  const launcher = part();
  const muzzle = part();
  const missile = part();
  const explosion = mappedPart();
  const flame = mappedPart();
  const formation = mappedPart();
  if (flame.mapping !== ROM.MAP_FLAME || formation.mapping !== ROM.MAP_SMALL) {
    throw new Error('Invalid Fire Breath descriptors');
  }
  const explosionFrames = parseAiz1MinibossMappings(rom, explosion.mapping);
  cursor += 6; // Descritor compacto da formação que antecede as listas de filhos.

  function children(): ChildOffset[] {
    const count = view.getUint16(cursor) + 1;
    cursor += 2;
    if (cursor + count * 6 > end) throw new Error('Invalid Fire Breath child list');
    return Array.from({ length: count }, () => {
      const x = view.getInt8(cursor + 4);
      const y = view.getInt8(cursor + 5);
      cursor += 6;
      return { x, y };
    });
  }

  const accessories = children();
  cursor += 8; // Registro de criação da formação distante.
  const launchers = children();
  const combatLaunchers = children();
  children(); // Filhos do disparo na apresentação e no combate.
  children();
  children(); // Segmentos, ponta e impactos têm posição própria no núcleo.
  children();
  children();
  cursor += 8; // Registro de criação do emissor.
  children(); // Os quatro detritos também usam as coordenadas do núcleo.

  function animation(uniform: boolean): number[] {
    const timeline: number[] = [];
    const delay = uniform ? view.getUint8(cursor++) : 0;
    while (cursor < end) {
      const frame = view.getUint8(cursor++);
      if (frame >= 0x80) {
        if (timeline.length === 0) break;
        return timeline;
      }
      const duration = 1 + (uniform ? delay : view.getUint8(cursor++));
      for (let tick = 0; tick < duration; tick++) timeline.push(frame);
    }
    throw new Error('Invalid Fire Breath animation');
  }

  const engineCycle = animation(true);
  const opening = animation(true);
  const openingCombat = animation(false);
  const closing = animation(false);
  const flash = animation(false);
  const missileCycle = animation(true);
  const impact = animation(false);
  const ignition = animation(false);
  const burnout = animation(false);
  const tongue = animation(false);
  if (cursor !== end) throw new Error('Invalid Fire Breath animation boundary');

  // A reação aponta para quatro palavras da linha do casco na paleta normal
  // (docs/specs/level/palettes-plc.md). Uma cor pode ocorrer em vários índices.
  const lineAddress = 0xfc00 + hull.palette * 32;
  const targets: number[] = [];
  for (let at = combatStart; at < settings - 16; at += 2) {
    const offset = view.getUint16(at) - lineAddress;
    if (offset > 0 && offset < 32 && offset % 2 === 0) targets.push(offset / 2);
  }
  if (targets.length !== 4 || new Set(targets).size !== 4) throw new Error('Invalid Fire Breath flash targets');
  const hitColors = targets.map((index, i) => {
    const normal = view.getUint16(settings - 16 + i * 2);
    const light = view.getUint16(settings - 8 + i * 2);
    if (((normal | light) & ~0x0eee) !== 0) throw new Error('Invalid Fire Breath hit palette');
    return { index, normal, light };
  });

  return { art, hull, engine, side, launcher, muzzle, missile, explosion, flame, explosionFrames,
    accessories, launchers, combatLaunchers, engineCycle, opening, openingCombat, closing, flash,
    missileCycle, impact, ignition, burnout, tongue, hitColors };
}

export type MinibossVisuals = ReturnType<typeof readMinibossVisuals>;
