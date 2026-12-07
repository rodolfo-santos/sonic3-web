// Contrato entre a rotina do chefe de AIZ2 no núcleo (frente 9A, ainda por ligar) e a camada web
// (frente 9B). O núcleo é dono de toda posição, contador e quadro; a web só lê esta visão por
// quadro e desenha (docs/specs/objects/aiz2-boss.md). Todos os números são pixels inteiros.
import type { CoreState } from '../src/core/state/core-state.ts';

/** Paleta que ocupa a linha 1 (cores 16..31) enquanto a cena do chefe está ativa. */
export type Aiz2BossPaletteLine = 'ship' | 'small-ship' | 'boss' | 'knuckles';

/** Folha de mapeamento (com a arte e a base de VRAM correspondentes) de uma peça avulsa. */
export type Aiz2BossSheet =
  | 'end-boss' | 'robotnik-ship' | 'boss-explosion' | 'bomb-explode' | 'propeller' | 'small-ship' | 'bg-tree';

/** Peça avulsa do Flame Boss e dos filhos dele (braços, lançadores, bocais, bolas, respingos, detritos). */
export interface Aiz2BossPart {
  readonly sheet: Aiz2BossSheet;
  readonly frame: number;
  /** Posição no mundo. */
  readonly x: number;
  readonly y: number;
  readonly hflip?: boolean;
  readonly vflip?: boolean;
  /** Prioridade de desenho (0..0x380); sem ela vale a do descritor da folha. */
  readonly order?: number;
}

export interface Aiz2BossView {
  /** Tiles e blocos da nave ocupam o banco secundário (desde a aproximação do navio). */
  readonly shipBankLoaded: boolean;
  readonly paletteLine1?: Aiz2BossPaletteLine;
  /** Piscada de dano: conjunto de sete cores aplicado sobre a linha 1. */
  readonly flash?: 'normal' | 'light';
  /** Segunda câmera da nave bombardeira; `age` conta as atualizações desde a criação da nave. */
  readonly ship?: { readonly cameraX: number; readonly cameraY: number; readonly age: number };
  /** Hélices, em coordenadas da segunda câmera. */
  readonly propellers: readonly { readonly x: number; readonly y: number }[];
  /** Bombas, no mundo (o núcleo já converteu da segunda câmera). */
  readonly bombs: readonly { readonly x: number; readonly y: number }[];
  /** Fragmentos de explosão, no mundo; `age` < 0 ainda espera o atraso e não aparece. */
  readonly fragments: readonly {
    readonly x: number; readonly y: number; readonly animation: number; readonly age: number;
  }[];
  /** Árvores de fundo, em coordenadas de sprite do VDP (Y fixo 233), com a prioridade do roteiro. */
  readonly trees: readonly { readonly x: number; readonly priority: number }[];
  /** Nave pequena de fuga, em coordenadas de sprite do VDP. */
  readonly smallShip?: { readonly x: number; readonly y: number };
  /** Corpo do Flame Boss no mundo; o quadro 0x2B é a máscara de oculto e não é desenhado. */
  readonly boss?: {
    readonly x: number; readonly y: number; readonly frame: number; readonly facingLeft: boolean;
    /** Quadro da nave do Eggman, desenhada 20 px acima do corpo; ausente quando escondida. */
    readonly eggmanFrame?: number;
    /** Bit de prioridade alta; o corpo o perde ao sumir. Sem ele vale o do descritor. */
    readonly highPriority?: boolean;
  };
  readonly parts: readonly Aiz2BossPart[];
}

/** Ganchos que a rotina core oferece à web; tudo opcional enquanto a 9A não chega. */
export interface Aiz2BossHooks {
  view(core: CoreState): Aiz2BossView | undefined;
  /** Move para `out` os sons e músicas pedidos pelo chefe desde a última chamada. */
  drainCues(core: CoreState, out: number[]): void;
  /** O chefe espera o cartão de resultados do Ato 2. */
  resultsRequested?(core: CoreState): boolean;
  /** Fecha o cartão de resultados: baixa o sinal de espera no núcleo. */
  finishResults?(core: CoreState): void;
}

/** Visão vazia, útil para testes e para o primeiro quadro. */
export function emptyAiz2BossView(): Aiz2BossView {
  return { shipBankLoaded: false, propellers: [], bombs: [], fragments: [], trees: [], parts: [] };
}
