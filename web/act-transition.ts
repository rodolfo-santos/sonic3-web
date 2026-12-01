import type { CoreState } from '../src/core/state/core-state.ts';
import type { StageId } from './stage-loader.ts';

// O núcleo é dono das coordenadas, da água e do ato aparente (docs/specs/level/aiz2.md).
export interface Aiz2Events {
  activateAiz2(core: CoreState, entry: 'direct' | 'fire'): void;
  finishAiz2Results(core: CoreState): void;
}

export class ActTransition {
  card: 'results' | 'title' | undefined;
  private commitAssets: (() => void) | undefined;
  private readonly core: CoreState;
  private readonly events: Aiz2Events | undefined;

  constructor(core: CoreState, events?: Aiz2Events) {
    this.core = core;
    this.events = events;
  }

  reset(): void {
    this.card = undefined;
    this.commitAssets = undefined;
  }

  step(stage: StageId, prepare: () => () => void): void {
    const core = this.core;
    if (stage === 'aiz1') {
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
    } else if (core.apparentAct === 0 && core.miniboss.resultsRequested && this.card === undefined) {
      this.card = 'results';
    }
  }

  advance(): void {
    if (this.card === 'results') {
      this.events?.finishAiz2Results(this.core);
      if (this.core.apparentAct === 1) this.card = 'title';
    } else {
      this.card = undefined;
    }
  }
}
