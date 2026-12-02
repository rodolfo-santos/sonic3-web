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
