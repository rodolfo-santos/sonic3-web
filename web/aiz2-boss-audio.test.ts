import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CoreState } from '../src/core/state/core-state.ts';
import {
  AIZ2_BOSS_CUE_RESTORE_MUSIC, AIZ2_BOSS_EFFECT_IDS, AIZ2_BOSS_MUSIC_IDS, SFX_BOMBER_SHIP_ID, SFX_SIREN_ID,
  SFX_SPLASH_ID, routeAiz2BossCues,
} from './aiz2-boss-audio.ts';
import { MUS_FINAL_BOSS_ID, MUS_KNUCKLES_ID } from './audio/gameplay-songs.ts';

test('the boss cue lists cover the documented sounds and songs without overlap', () => {
  assert.deepEqual([SFX_SPLASH_ID, SFX_BOMBER_SHIP_ID, SFX_SIREN_ID], [0x4b, 0xbd, 0xbe]);
  for (const id of [0x4b, 0x4d, 0x4e, 0x51, 0x6e, 0xbd, 0xbe]) assert.ok(AIZ2_BOSS_EFFECT_IDS.includes(id), `0x${id.toString(16)}`);
  assert.deepEqual([...AIZ2_BOSS_MUSIC_IDS].sort((a, b) => a - b), [MUS_FINAL_BOSS_ID, MUS_KNUCKLES_ID, 0x29, 0xe1]);
  assert.equal(new Set([...AIZ2_BOSS_EFFECT_IDS, ...AIZ2_BOSS_MUSIC_IDS]).size,
    AIZ2_BOSS_EFFECT_IDS.length + AIZ2_BOSS_MUSIC_IDS.length);
  assert.ok(AIZ2_BOSS_CUE_RESTORE_MUSIC > 0xff, 'restore never collides with a driver id');
});

test('drained cues reach the player in order and the restore request resumes the stage music', () => {
  const core = new CoreState();
  const pending = [0xe1, MUS_FINAL_BOSS_ID, 0x6e, 0x4e, AIZ2_BOSS_CUE_RESTORE_MUSIC, MUS_KNUCKLES_ID];
  const hooks = { drainCues(state: CoreState, out: number[]) {
    assert.equal(state, core);
    out.push(...pending.splice(0));
  } };
  const calls: (number | 'restore')[] = [];
  const sink = { playMinibossCue(id: number) { calls.push(id); }, restoreEncounterMusic() { calls.push('restore'); } };
  const scratch = [0x99];
  assert.equal(routeAiz2BossCues(hooks, core, sink, scratch), 6);
  assert.deepEqual(calls, [0xe1, MUS_FINAL_BOSS_ID, 0x6e, 0x4e, 'restore', MUS_KNUCKLES_ID]);
  assert.equal(routeAiz2BossCues(hooks, core, sink, scratch), 0);
  pending.push(0x51);
  assert.equal(routeAiz2BossCues(hooks, core, undefined, scratch), 1, 'a missing player still drains the queue');
  assert.equal(pending.length, 0);
});
