// Sons e músicas do chefe de AIZ2 (docs/specs/objects/aiz2-boss.md). O núcleo só enfileira ids; a
// web decide como tocar cada um. Ids de efeito vêm da ROM do usuário pelo diretório do driver.
import {
  CUE_FADE_OUT, CUE_MUS_GOT_THROUGH_ACT, CUE_SFX_BOSS_HIT, CUE_SFX_EXPLODE, CUE_SFX_MISSILE_EXPLODE,
  CUE_SFX_MISSILE_THROW, CUE_SFX_PROJECTILE,
} from '../src/core/state/types.ts';
import type { CoreState } from '../src/core/state/core-state.ts';
import type { Aiz2BossHooks } from './aiz2-boss-view.ts';
import { MUS_FINAL_BOSS_ID, MUS_KNUCKLES_ID } from './audio/gameplay-songs.ts';

/** Respingo do Flame Boss ao aparecer e ao sumir ("Ciclo de ataque"). */
export const SFX_SPLASH_ID = 0x4b;
/** Som da nave bombardeira a cada 16 atualizações ("Estado e ordem de atualização"). */
export const SFX_BOMBER_SHIP_ID = 0xbd;
/** Sirene da nave pequena de fuga a cada 16 atualizações ("Nave pequena de fuga"). */
export const SFX_SIREN_ID = 0xbe;
/**
 * Pedido de volta à música da fase depois dos resultados ("Derrota"). Fica fora da faixa de um byte
 * dos ids do driver, então nunca colide com som ou música da ROM.
 */
export const AIZ2_BOSS_CUE_RESTORE_MUSIC = 0x100;

/** Efeitos que o chefe pode pedir: bomba (0x51, 0x4E), dano (0x6E), bola de fogo (0x4D), detritos. */
export const AIZ2_BOSS_EFFECT_IDS: readonly number[] = [
  SFX_SPLASH_ID, CUE_SFX_PROJECTILE, CUE_SFX_MISSILE_EXPLODE, CUE_SFX_MISSILE_THROW, CUE_SFX_BOSS_HIT,
  CUE_SFX_EXPLODE, SFX_BOMBER_SHIP_ID, SFX_SIREN_ID,
];

/** Músicas e controles de música: fade, chefe final, resultados e tema do Knuckles. */
export const AIZ2_BOSS_MUSIC_IDS: readonly number[] = [
  CUE_FADE_OUT, MUS_FINAL_BOSS_ID, CUE_MUS_GOT_THROUGH_ACT, MUS_KNUCKLES_ID,
];

export interface Aiz2BossCueSink {
  playMinibossCue(id: number): void;
  restoreEncounterMusic(): void;
}

/** Drena os pedidos do quadro e os entrega ao player na ordem; devolve quantos foram. */
export function routeAiz2BossCues(
  hooks: Pick<Aiz2BossHooks, 'drainCues'>,
  core: CoreState,
  sink: Aiz2BossCueSink | undefined,
  scratch: number[],
): number {
  scratch.length = 0;
  hooks.drainCues(core, scratch);
  for (const id of scratch) {
    if (id === AIZ2_BOSS_CUE_RESTORE_MUSIC) sink?.restoreEncounterMusic();
    else sink?.playMinibossCue(id);
  }
  return scratch.length;
}
