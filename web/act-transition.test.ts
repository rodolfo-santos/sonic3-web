import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CoreState } from '../src/core/state/core-state.ts';
import { ActTransition } from './act-transition.ts';

test('fire loads once, preserves the apparent act and results precede the next title', () => {
  const core = new CoreState();
  const calls: string[] = [];
  const transition = new ActTransition(core, {
    activateAiz2(state, entry) {
      calls.push(entry);
      state.currentAct = 1;
    },
    finishAiz2Results(state) {
      calls.push('finished');
      state.apparentAct = 1;
    },
  });
  const load = () => { calls.push('prepare'); return () => { calls.push('commit'); }; };
  transition.step('aiz1', load);
  assert.deepEqual(calls, []);
  core.miniboss.eventsFg5 = 1;
  transition.step('aiz1', load);
  transition.step('aiz2', load);
  assert.deepEqual(calls, ['prepare', 'fire', 'commit']);
  assert.equal(core.apparentAct, 0);
  core.miniboss.resultsRequested = 1;
  transition.step('aiz2', load);
  assert.equal(transition.card, 'results');
  transition.advance();
  assert.equal(transition.card, 'title');
  assert.equal(core.apparentAct, 1);
  transition.advance();
  transition.step('aiz2', load);
  assert.equal(transition.card, undefined);
  assert.deepEqual(calls, ['prepare', 'fire', 'commit', 'finished']);
});

test('failed extraction leaves core in AIZ1 and allows another activation', () => {
  const core = new CoreState();
  core.miniboss.eventsFg5 = 1;
  const transition = new ActTransition(core, {
    activateAiz2(state) { state.currentAct = 1; },
    finishAiz2Results(state) { state.apparentAct = 1; },
  });
  assert.throws(() => transition.step('aiz1', () => { throw new Error('invalid terrain'); }));
  assert.equal(core.currentAct, 0);
  transition.step('aiz1', () => () => {});
  assert.equal(core.currentAct, 1);
});

test('a core that already switched acts only needs stage assets', () => {
  const core = new CoreState();
  core.currentAct = 1;
  const transition = new ActTransition(core);
  let loads = 0;
  transition.step('aiz1', () => () => { loads++; });
  assert.equal(loads, 1);
});

test('pending graphics wait for the core act change and a sticky fire signal prepares only once', () => {
  const core = new CoreState();
  core.miniboss.eventsFg5 = 1;
  let requests = 0;
  let prepares = 0;
  let swaps = 0;
  const transition = new ActTransition(core, {
    activateAiz2() { requests++; },
    finishAiz2Results() {},
  });
  const prepare = () => {
    prepares++;
    return () => { swaps++; };
  };
  transition.step('aiz1', prepare);
  transition.step('aiz1', prepare);
  assert.deepEqual([requests, prepares, swaps], [1, 1, 0]);
  core.currentAct = 1;
  transition.step('aiz1', prepare);
  assert.deepEqual([requests, prepares, swaps], [1, 1, 1]);
});

test('Hydrocity has no act transition until the core owns its events', () => {
  const core = new CoreState();
  core.miniboss.eventsFg5 = 1;
  core.miniboss.resultsRequested = 1;
  let calls = 0;
  const transition = new ActTransition(core, {
    activateAiz2() { calls++; },
    finishAiz2Results() { calls++; },
  });
  transition.step('hcz1', () => { calls++; return () => { calls++; }; });
  assert.equal(transition.card, undefined);
  assert.equal(core.currentAct, 0);
  assert.equal(calls, 0);
});

test('the act 2 boss results card waits for the boss hook and closes without a title card', () => {
  const core = new CoreState();
  core.apparentAct = 1;
  let waiting = 0;
  const calls: string[] = [];
  const transition = new ActTransition(core, {
    activateAiz2() { calls.push('activate'); },
    finishAiz2Results() { calls.push('act 1 results'); },
  }, {
    resultsRequested: () => waiting !== 0,
    finishResults() { calls.push('act 2 results'); waiting = 0; },
  });
  const load = () => () => {};
  transition.step('aiz2', load);
  assert.equal(transition.card, undefined);
  waiting = 1;
  transition.step('hcz1', load);
  assert.equal(transition.card, undefined, 'only AIZ2 shows this card');
  transition.step('aiz2', load);
  assert.deepEqual([transition.card, transition.resultsAct], ['results', 2]);
  transition.advance();
  assert.deepEqual([transition.card, transition.resultsAct], [undefined, 1]);
  assert.deepEqual(calls, ['act 2 results']);
  // Sem ganchos do chefe, o Ato 2 nunca abre cartão de resultados.
  const plain = new ActTransition(core);
  plain.step('aiz2', load);
  assert.equal(plain.card, undefined);
});

test('falling out of AIZ2 asks for HCZ1 only while the core holds zone 1, act 0', () => {
  const core = new CoreState();
  const transition = new ActTransition(core);
  core.currentZone = 0;
  core.currentAct = 1;
  assert.equal(transition.zoneRequest('aiz2'), undefined);
  core.currentZone = 1;
  core.currentAct = 0;
  assert.equal(transition.zoneRequest('aiz2'), 'hcz1');
  assert.equal(transition.zoneRequest('hcz1'), undefined, 'HCZ1 already is the requested zone');
  assert.equal(transition.zoneRequest('aiz1'), undefined);
  core.currentAct = 1;
  assert.equal(transition.zoneRequest('aiz2'), undefined);
});
