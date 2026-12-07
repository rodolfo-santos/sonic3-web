import type { CoreState } from '../src/core/state/core-state.ts';
import type { Aiz2BossHooks } from './aiz2-boss-view.ts';
import type { StageId } from './stage-loader.ts';

// O núcleo é dono das coordenadas, da água e do ato aparente (docs/specs/level/aiz2.md).
export interface Aiz2Events {
  activateAiz2(core: CoreState, entry: 'direct' | 'fire'): void;
  finishAiz2Results(core: CoreState): void;
}

/** O que cada fase faz quando o chefe cai: avança o ato interno, mostra o cartão de resultados ou nada. */
type StageEnd = 'fire' | 'results' | 'none';

const STAGE_END: Readonly<Record<StageId, StageEnd>> = {
  aiz1: 'fire',
  aiz2: 'results',
  // A Hydrocity só ganha cartão e troca de ato com os eventos do núcleo (próximo lote).
  hcz1: 'none',
};

/**
 * Zona seguinte pedida pelo núcleo: ao cair do fim da AIZ2 ele grava zona 1, ato 0 e liga o reinício
 * de fase (docs/specs/objects/aiz2-boss.md, "Transição AIZ2 para HCZ1").
 */
const NEXT_ZONE: Readonly<Partial<Record<StageId, { readonly zone: number; readonly act: number; readonly stage: StageId }>>> = {
  aiz2: { zone: 1, act: 0, stage: 'hcz1' },
};

export class ActTransition {
  card: 'results' | 'title' | undefined;
  /** Ato que o cartão de resultados encerra: 1 (Fire Breath) ou 2 (chefe final). */
  resultsAct: 1 | 2 = 1;
  private commitAssets: (() => void) | undefined;
  private readonly core: CoreState;
  private readonly events: Aiz2Events | undefined;
  private readonly boss: Pick<Aiz2BossHooks, 'resultsRequested' | 'finishResults'> | undefined;

  constructor(core: CoreState, events?: Aiz2Events, boss?: Pick<Aiz2BossHooks, 'resultsRequested' | 'finishResults'>) {
    this.core = core;
    this.events = events;
    this.boss = boss;
  }

  reset(): void {
    this.card = undefined;
    this.resultsAct = 1;
    this.commitAssets = undefined;
  }

  step(stage: StageId, prepare: () => () => void): void {
    const core = this.core;
    const end = STAGE_END[stage];
    if (end === 'fire') {
      // A leitura pode falhar. Prepare antes da mudança de coordenadas e só publique
      // os recursos quando o núcleo confirmar o ato interno, mesmo em outro quadro.
      if (!this.commitAssets && core.currentAct === 0 && core.miniboss.eventsFg5 && this.events) {
        this.commitAssets = prepare();
        this.events.activateAiz2(core, 'fire');
      }
      if (core.currentAct === 1) {
        const commit = this.commitAssets ?? prepare();
        commit();
        this.commitAssets = undefined;
      }
    } else if (end === 'results' && this.card === undefined) {
      if (core.apparentAct === 0 && core.miniboss.resultsRequested) {
        this.card = 'results';
        this.resultsAct = 1;
      } else if (core.apparentAct === 1 && this.boss?.resultsRequested?.(core)) {
        this.card = 'results';
        this.resultsAct = 2;
      }
    }
  }

  /** Fase que o núcleo pediu ao trocar de zona, ou `undefined` se ele continua na fase atual. */
  zoneRequest(stage: StageId): StageId | undefined {
    const next = NEXT_ZONE[stage];
    if (next === undefined) return undefined;
    return this.core.currentZone === next.zone && this.core.currentAct === next.act ? next.stage : undefined;
  }

  advance(): void {
    if (this.card === 'results' && this.resultsAct === 2) {
      // Fim do Ato 2: o núcleo baixa o sinal de espera e o jogo segue sem cartão de título.
      this.boss?.finishResults?.(this.core);
      this.card = undefined;
      this.resultsAct = 1;
    } else if (this.card === 'results') {
      this.events?.finishAiz2Results(this.core);
      if (this.core.apparentAct === 1) this.card = 'title';
    } else {
      this.card = undefined;
    }
  }
}
