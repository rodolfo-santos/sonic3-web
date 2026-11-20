// Ciclo da cachoeira e das palmeiras (W1). Dono: Engenheiro de Verificacao (ADR-0021, decisão 2).
// Os testes de E6 e W6 estão em web/video/accept-water-priority.test.ts e web/audio/accept-sfx-mix.test.ts
// (a regra tests-not-to-web proíbe tests/ de importar web/). Nenhum hash é gravado.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AIZ1AnimatedTiles,
  AIZ1_ANIMATED_TILES_SIZE,
  AIZ1_ANIMATED_WATER_SIZE,
} from '../../src/original/animated-tiles.ts';

// ---------------------------------------------------------------------------------------------
// W1: ciclo da cachoeira e das palmeiras (docs/specs/level/animated-tiles.md, seção 4)
// ---------------------------------------------------------------------------------------------

// Duração de cada passo em quadros e o quadro visual, copiados da tabela da spec (seção 4.3 para o
// script 3; totais 181 e 74 de 4.1 e 4.2). O timer do original é "duração - 1" e o passo muda quando
// ele passa de 0 para -1, então cada passo dura exatamente a duração da tabela.
const SCRIPT3_DURATIONS = [8, 4, 4, 4, 8, 4, 4, 4];
const SCRIPT3_VISUAL = [0, 1, 2, 3, 4, 3, 2, 1];
// Ciclos reais (spec corrigida pelo Analista, conferida em sonic3k.asm:55539-55590@73de97c): o contador
// carrega o valor cru da tabela e o passo muda ao passar de 0 para -1, então cada passo dura valor + 1.
const SCRIPT1_CYCLE = 190; // 80+6+6+6+80+4+4+2+2
const SCRIPT2_CYCLE = 82; // 6+6+6+40+6+6+6+6
// Quadro em que o passo 1 aparece (passo 0 no quadro 0, RAM zerada): script 1 = 80, script 2 = 6, cascata = 8.
const FIRST_CHANGE = { script1: 80, script2: 6, script3: 8 } as const;

function stepChanges(pick: (s: AIZ1AnimatedTiles['state']) => number, frames: number): number[] {
  const tiles = new Uint8Array(0x1000 * 64);
  const anim = new AIZ1AnimatedTiles(
    new Uint8Array(AIZ1_ANIMATED_TILES_SIZE + AIZ1_ANIMATED_WATER_SIZE).fill(0x11),
  );
  anim.update(tiles); // quadro de ativação: aplica o passo 0 de cada script
  const changes: number[] = [];
  let prev = pick(anim.state);
  for (let f = 1; f <= frames; f++) {
    anim.update(tiles);
    const now = pick(anim.state);
    if (now !== prev) changes.push(f);
    prev = now;
  }
  return changes;
}

test('W1: waterfall steps last 8,4,4,4,8,4,4,4 frames, 40 per cycle (animated-tiles.md 4.3)', () => {
  const changes = stepChanges((s) => s.script3Step, 200);
  // changes[i] = quadro em que começa o passo i+1; o passo 0 começa no quadro 0 (ativação).
  const starts = [0, ...changes];
  const durations = starts.slice(1, 1 + 16).map((f, i) => f - (starts[i] as number));
  const expected = [...SCRIPT3_DURATIONS, ...SCRIPT3_DURATIONS];
  assert.deepEqual(durations, expected, `step durations (frames) observed: ${durations.join(',')}`);
  assert.equal(starts[1], FIRST_CHANGE.script3, `step 1 appears at frame ${starts[1]}, expected ${FIRST_CHANGE.script3}`);
  assert.equal((starts[8] as number) - (starts[0] as number), 40, `cycle length ${(starts[8] as number) - (starts[0] as number)} frames, expected 40`);
});

test('W1: palm script 1 cycle is 190 frames, script 2 cycle is 82, and step 1 appears at frame 80 and 6', () => {
  for (const [name, pick, cycle, steps] of [
    ['script1', (s: AIZ1AnimatedTiles['state']) => s.script1Step, SCRIPT1_CYCLE, 9] as const,
    ['script2', (s: AIZ1AnimatedTiles['state']) => s.script2Step, SCRIPT2_CYCLE, 8] as const,
  ]) {
    const changes = stepChanges(pick, cycle * 3);
    const first = changes.findIndex((_, i) => i >= 0);
    assert.ok(first >= 0, `${name}: step never changed`);
    assert.equal(changes[0], name === 'script1' ? FIRST_CHANGE.script1 : FIRST_CHANGE.script2, `${name}: first step change at frame ${changes[0]}`);
    // Um ciclo completo = volta ao passo 0: o quadro da N-ésima mudança, com N = número de passos.
    const n = steps; // passos pela spec: script 1 tem 9, script 2 tem 8
    const cycleObserved = (changes[2 * n - 1] as number) - (changes[n - 1] as number);
    assert.equal(cycleObserved, cycle, `${name}: cycle ${cycleObserved} frames, expected ${cycle}`);
  }
});

test('W1: waterfall visual frame sequence follows 0,1,2,3,4,3,2,1 (state exposes the step index)', () => {
  const tiles = new Uint8Array(0x1000 * 64);
  const anim = new AIZ1AnimatedTiles(new Uint8Array(AIZ1_ANIMATED_TILES_SIZE + AIZ1_ANIMATED_WATER_SIZE).fill(0x11));
  anim.update(tiles);
  const seen: number[] = [anim.state.script3Step];
  for (let f = 0; f < 120; f++) {
    anim.update(tiles);
    const s = anim.state.script3Step;
    if (s !== seen[seen.length - 1]) seen.push(s);
  }
  assert.deepEqual(seen.slice(0, 9).map((s) => SCRIPT3_VISUAL[s]), [0, 1, 2, 3, 4, 3, 2, 1, 0]);
});

