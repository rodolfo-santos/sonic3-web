// Critério do V4 (docs/KICKOFF.md, seção 5 e A4): mesmo replay, mesmos hashes por quadro; uma
// divergência injetada no quadro N aparece no quadro N, com o campo que mudou.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compareRuns, firstDivergence, readField, runReplay } from '../../tools/harness/determinism.ts';
import type { Simulation } from '../../tools/harness/determinism.ts';
import { parseGolden } from '../../tools/harness/golden.ts';
import { parseReplay } from '../../tools/harness/replay.ts';
import { SyntheticSim } from '../../tools/harness/synthetic-sim.ts';

const REPLAY = 'tests/replays/synthetic-walk.replay';
const GOLDEN = 'tests/golden/synthetic-walk.hashes';
const inputs = parseReplay(readFileSync(REPLAY, 'utf8')).inputs;

// Simulação que erra de propósito no quadro N: soma delta a um campo depois do passo.
function divergingAt(frame: number, field: 'x_pos' | 'y_vel' | 'rng', delta: number): Simulation {
  const sim = new SyntheticSim();
  let current = -1;
  return {
    fields: sim.fields,
    reset: () => {
      sim.reset();
      current = -1;
    },
    step: (buttons) => {
      sim.step(buttons);
      current += 1;
      if (current === frame) sim.poke(field, delta);
    },
    snapshot: () => sim.snapshot(),
  };
}

test('the same replay gives the same hash on every frame, run after run', () => {
  const first = runReplay(new SyntheticSim(), inputs);
  const second = runReplay(new SyntheticSim(), inputs);
  const reused = new SyntheticSim();
  runReplay(reused, inputs);
  assert.equal(first.length, inputs.length);
  assert.deepEqual(second, first);
  assert.deepEqual(runReplay(reused, inputs), first, 'reset must restore the initial state');
  assert.ok(new Set(first).size > inputs.length / 2, 'the state changes over the replay');
});

test('the replay matches its golden hashes', () => {
  const golden = parseGolden(readFileSync(GOLDEN, 'utf8'));
  assert.equal(golden.replay, REPLAY);
  assert.equal(firstDivergence(golden.hashes, runReplay(new SyntheticSim(), inputs)), -1);
});

test('a divergence injected at frame N first shows up at frame N, naming the field', () => {
  const last = inputs.length - 1;
  for (const [frame, field] of [[0, 'x_pos'], [1, 'rng'], [137, 'y_vel'], [last, 'x_pos']] as const) {
    const divergence = compareRuns(new SyntheticSim(), divergingAt(frame, field, 1), inputs);
    assert.ok(divergence !== null, `frame ${frame}`);
    assert.equal(divergence.frame, frame);
    assert.deepEqual(divergence.fields.map((difference) => difference.name), [field]);
    const [difference] = divergence.fields;
    assert.equal((difference?.actual ?? 0) - (difference?.expected ?? 0), 1);
  }
});

test('identical simulations report no divergence', () => {
  assert.equal(compareRuns(new SyntheticSim(), new SyntheticSim(), inputs), null);
});

test('firstDivergence handles equal, different and shorter lists', () => {
  assert.equal(firstDivergence(['a', 'b'], ['a', 'b']), -1);
  assert.equal(firstDivergence(['a', 'b', 'c'], ['a', 'x', 'c']), 1);
  assert.equal(firstDivergence(['a', 'b'], ['a']), 1);
});

test('the state is serialized little-endian (ADR-0019, rule 4)', () => {
  const sim = new SyntheticSim();
  sim.reset();
  sim.step(0);
  const bytes = sim.snapshot();
  const frameField = sim.fields.find((field) => field.name === 'frame');
  assert.ok(frameField !== undefined);
  assert.deepEqual([...bytes.subarray(0, 4)], [1, 0, 0, 0]);
  assert.equal(readField(bytes, frameField), 1);
});
