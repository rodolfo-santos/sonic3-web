// Cipó normal da AIZ (id 6): agarrar, deslizar na diagonal, soltar com A/B/C (backlog E5).
// Dono: Engenheiro de Verificacao. Oráculo escrito de docs/specs/objects/aiz-ride-vine.md (constantes e
// passos citados em cada teste); nada importado de src/core/objects além do estado. Cena sintética: sem ROM.
// Quem implementa o jogo não edita este arquivo nem tests/replays/e5-*.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { OBJECT_ID_RIDE_VINE, type StageObjectPlacement } from '../../src/core/objects/stage-objects.ts';
import {
  PAD_BUTTON_A,
  PAD_LEFT,
  PAD_RIGHT,
  STATUS_IN_AIR,
  STATUS_ROLLING,
} from '../../src/core/state/types.ts';
import { parseReplay } from '../../tools/harness/replay.ts';
import { createFrameSim, type FrameSim, type Terrain } from './aiz1-sim.ts';

const VINE_X = 1000;
const VINE_Y = 300;
const SUBTYPE = 5; // bit 7 = 0 (vira pêndulo); (5 & 0x7F) * 16 = 80 px de deslize = 10 quadros a 8 px
const HANDLE_Y = VINE_Y + 64; // âncora + pivô e 3 segmentos de 16 px + alça (spec "Estrutura do conjunto")
const SLIDE_FRAMES = 10;
const FLOOR_Y = 2000;

const terrain: Terrain = {
  findFloor(_x, y, _s, out) { out.dist = FLOOR_Y - y; out.angle = 0; },
  findCeiling(_x, _y, _s, out) { out.dist = 100; out.angle = 0x80; },
  findWall(_x, _y, _s, out) { out.dist = 100; out.angle = 0x40; },
};
const vine: StageObjectPlacement = { id: OBJECT_ID_RIDE_VINE, subtype: SUBTYPE, x: VINE_X, y: VINE_Y, hflip: false, vflip: false };

const grabbed = (sim: FrameSim): boolean => sim.objects.entries.some((e) => e.id === OBJECT_ID_RIDE_VINE && e.activated);

// Jogador no ar dentro da janela de agarrar: dx = 994 - 1000 + 16 = 10 em [0,32); dy = 374 - 364 = 10 em [0,24).
function start(): FrameSim {
  const sim = createFrameSim(terrain, [vine], VINE_X - 6, HANDLE_Y + 10);
  sim.core.setPlayerStatus(0, sim.core.playerStatus(0) | STATUS_IN_AIR);
  return sim;
}

const row = (sim: FrameSim): string =>
  `f=${sim.frame - 1} x=${sim.px()} y=${sim.py()} xv=${sim.core.playerXVel(0)} yv=${sim.core.playerYVel(0)} gv=${sim.core.playerGroundVel(0)} anim=${sim.core.playerAnim(0)} st=0x${sim.core.playerStatus(0).toString(16)}`;

// Passos até estar agarrado (no máximo 5); devolve o quadro de agarrar.
function untilGrabbed(sim: FrameSim, pad = 0): number {
  for (let i = 0; i < 5; i++) {
    sim.step(pad);
    if (grabbed(sim)) return i;
  }
  assert.fail(`never grabbed the vine (${row(sim)})`);
}

test('E5 grab: dx in [0,32) and dy in [0,24) from the handle grabs; player goes to handle X, handle Y + 20, velocities zero, anim $14', () => {
  const sim = start();
  untilGrabbed(sim);
  assert.equal(sim.px(), VINE_X, `x at grab (${row(sim)})`);
  assert.equal(sim.py(), HANDLE_Y + 20, `y at grab, spec: handle Y + 20 (${row(sim)})`);
  assert.equal(sim.core.playerXVel(0), 0, 'xVel zero at grab');
  assert.equal(sim.core.playerYVel(0), 0, 'yVel zero at grab');
  assert.equal(sim.core.playerAnim(0), 0x14, `grab animation is $14 (${row(sim)})`);
});

test('E5 grab: a player above the handle (dy < 0) does not grab', () => {
  const sim = createFrameSim(terrain, [vine], VINE_X - 6, HANDLE_Y - 10);
  sim.core.setPlayerStatus(0, sim.core.playerStatus(0) | STATUS_IN_AIR);
  for (let i = 0; i < 3; i++) sim.step(0);
  assert.equal(grabbed(sim), false, `grabbed from above (${row(sim)})`);
});

test('E5 slide: while hanging X advances 8 px and Y 2 px per frame for 10 frames, never rolling', () => {
  const sim = start();
  untilGrabbed(sim);
  let prevX = sim.px();
  let prevY = sim.py();
  const bad: string[] = [];
  for (let i = 0; i < SLIDE_FRAMES; i++) {
    sim.step(0);
    const dx = sim.px() - prevX;
    const dy = sim.py() - prevY;
    if (dx !== 8) bad.push(`slide frame ${i}: dx=${dx} want 8 (${row(sim)})`);
    if (dy !== 2) bad.push(`slide frame ${i}: dy=${dy} want 2 (${row(sim)})`);
    prevX = sim.px();
    prevY = sim.py();
    if ((sim.core.playerStatus(0) & STATUS_ROLLING) !== 0 || sim.core.playerAnim(0) === 2) bad.push(`hanging in a rolling pose (${row(sim)})`);
    if (!grabbed(sim)) bad.push(`released by itself during the slide (${row(sim)})`);
  }
  assert.equal(bad.length, 0, `${bad.length} violations:\n  ${bad.slice(0, 6).join('\n  ')}`);
  assert.equal(sim.px(), VINE_X + 8 * SLIDE_FRAMES + 0, `x after the slide (${row(sim)})`);
});

test('E5 slide end: subtype bit 7 = 0 turns the vine into a pendulum and the player stays hanging', () => {
  const sim = start();
  untilGrabbed(sim);
  for (let i = 0; i < SLIDE_FRAMES + 30; i++) {
    sim.step(0);
    assert.equal(grabbed(sim), true, `released at slide frame ${i} (${row(sim)})`);
    assert.equal(sim.core.playerStatus(0) & STATUS_ROLLING, 0, `rolling while hanging (${row(sim)})`);
  }
});

for (const [name, pad, vx] of [['no direction', 0, 1024], ['right', PAD_RIGHT, 512], ['left', PAD_LEFT, -512]] as const) {
  test(`E5 release with A during the slide, ${name}: xVel ${vx}, yVel -640, rolling in the air, jumping flag set`, () => {
    const sim = start();
    untilGrabbed(sim);
    for (let i = 0; i < 3; i++) sim.step(0); // 3 quadros de deslize: último deslocamento da alça = (8, 2)
    sim.step(PAD_BUTTON_A | pad);
    const c = sim.core;
    assert.equal(c.playerXVel(0), vx, `xVel (${row(sim)})`);
    assert.equal(c.playerYVel(0), 2 * 128 - 896, `yVel = 2*128 - 896 (${row(sim)})`);
    assert.notEqual(c.playerStatus(0) & STATUS_IN_AIR, 0, 'in the air');
    assert.notEqual(c.playerStatus(0) & STATUS_ROLLING, 0, 'rolling bit on after release (spec, "Soltar" passo 4)');
    assert.equal(c.playerAnim(0), 2, 'rolling animation after release');
    assert.equal(c.playerYRadius(0), 14);
    assert.equal(c.playerXRadius(0), 7);
    assert.equal(grabbed(sim), false, 'no longer grabbed');
  });
}

test('E5 re-grab lockout: 60 frames after a release the same vine does not grab again', () => {
  const sim = start();
  untilGrabbed(sim);
  for (let i = 0; i < 3; i++) sim.step(0);
  sim.step(PAD_BUTTON_A);
  // Põe o jogador de volta na janela de agarrar do cipó (a alça deslizou 8 px por quadro) e o segura ali.
  for (let i = 0; i < 40; i++) {
    sim.core.setPlayerStatus(0, sim.core.playerStatus(0) | STATUS_IN_AIR);
    sim.core.setPlayerXPos(0, ((sim.px() + 0) << 16) | 0);
    sim.step(0);
    assert.equal(grabbed(sim), false, `re-grabbed within the 60-frame lockout at frame ${i} (${row(sim)})`);
  }
});

test('E5 replay e5-vine-grab-slide-release: grab, slide 4 frames, release with A; same hashes on two runs', () => {
  const inputs = parseReplay(readFileSync(new URL('../replays/e5-vine-grab-slide-release.replay', import.meta.url), 'utf8')).inputs;
  const run = (): string[] => {
    const sim = start();
    const out: string[] = [];
    for (const pad of inputs) { sim.step(pad); out.push(row(sim)); }
    return out;
  };
  const a = run();
  assert.deepEqual(run(), a, 'the replay is not deterministic');
  const sim = start();
  let released = -1;
  let wasGrabbed = false;
  inputs.forEach((pad, i) => {
    sim.step(pad);
    if (grabbed(sim)) wasGrabbed = true;
    if (wasGrabbed && !grabbed(sim) && released < 0) released = i;
  });
  assert.ok(wasGrabbed, 'the replay never grabbed the vine');
  assert.ok(released >= 8 && released <= 10, `released at replay frame ${released}, expected on the A press (frame 8..9)`);
  assert.notEqual(sim.core.playerYVel(0), 0);
});
