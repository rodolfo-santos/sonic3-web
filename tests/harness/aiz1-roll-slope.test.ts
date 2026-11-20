// Sonic ROLANDO em encosta (Player_RollRepel + Sonic_RollSpeed) sobre o terreno real da AIZ1.
// Dono: Engenheiro de Verificacao. Quem implementa o jogo não edita este arquivo nem o replay
// tests/replays/aiz1-roll-slope.replay (ADR-0021, decisão 2).
//
// Oráculo por quadro, escrito a partir de docs/specs/player/slope-resist.md (RollRepel, vetores SR-5 e
// SR-6) e docs/specs/player/sonic-move.md (RollSpeed, atrito = aceleração >> 1 = 6, MV-10):
//   gv' = RollRepel(angle_antes, gv_antes) - sinal(gv) * 6, parando em 0
// Vale em quadros em que Sonic estava e continua no chão, rolando, sem input de direção, sem
// move_lock, em quadrante de piso, sem parar contra parede. Os outros quadros não são comparados.
// Só roda com a ROM em /rom (somente leitura); sem ROM aparece como "skipped". Só inteiros nas mensagens.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { getCosine, getSine, pixelToPosition } from '../../src/core/fixed/index.ts';
import {
  PAD_DOWN,
  STATUS_IN_AIR,
  STATUS_ROLLING,
} from '../../src/core/state/types.ts';
import { loadAngelIslandAct1 } from '../../src/original/level.ts';
import { parseReplay } from '../../tools/harness/replay.ts';
import { createFrameSim, type FrameSim } from './aiz1-sim.ts';

const ROLL_FRICTION = 6;

// Tabela de seno do original nos pontos que a spec fixa (SR-1, SR-2, SR-3, SR-5): independe da engine.
test('roll oracle: sine table matches the values pinned by slope-resist.md', () => {
  assert.equal(getSine(0x10), 98);
  assert.equal(getSine(0x11), 104);
  assert.equal(getSine(0x20), 181);
  assert.equal(getSine(0xe0), -181);
});

// RollRepel + atrito, escritos aqui a partir da spec (nada importado de src/core/player).
export function expectedRollGroundVel(angle: number, gv: number): number {
  let v = gv;
  if (((angle + 0x60) & 0xff) < 0xc0) {
    const full = (getSine(angle) * 0x50) >> 8;
    const delta = v >= 0 ? (full >= 0 ? full : full >> 2) : full < 0 ? full : full >> 2;
    v += delta;
  }
  if (v > 0) v = Math.max(0, v - ROLL_FRICTION);
  else if (v < 0) v = Math.min(0, v + ROLL_FRICTION);
  return v;
}

test('roll oracle: spec vectors SR-5 and SR-6 plus friction', () => {
  assert.equal(expectedRollGroundVel(0xe0, 0x200), 0x200 - 15 - ROLL_FRICTION); // SR-5: sobe, 1/4
  assert.equal(expectedRollGroundVel(0x20, 0x200), 0x200 + 56 - ROLL_FRICTION); // SR-6: desce, cheio
  assert.equal(expectedRollGroundVel(0x80, 0x400), 0x400 - ROLL_FRICTION); // teto: sem RollRepel
});

function findRom(): Uint8Array | undefined {
  for (const c of [process.env.SONIC3_ROM_PATH, '/rom/Sonic & Knuckles + Sonic The Hedgehog 3 (USA).md']) {
    if (c === undefined || c === '') continue;
    try {
      if (statSync(c).size === 4 * 1024 * 1024) return new Uint8Array(readFileSync(c));
    } catch {
      // próximo
    }
  }
  return undefined;
}
const rom = findRom();
const romSkip = rom === undefined ? 'ROM not mounted: AIZ1 real tests run only with /rom (ADR-0018)' : false;

interface Row {
  readonly f: number;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly gv: number;
  readonly xv: number;
  readonly yv: number;
  readonly status: number;
  readonly lock: number;
}

function snap(sim: FrameSim): Row {
  const c = sim.core;
  return {
    f: sim.frame,
    x: sim.px(),
    y: sim.py(),
    angle: c.playerAngle(0),
    gv: c.playerGroundVel(0),
    xv: c.playerXVel(0),
    yv: c.playerYVel(0),
    status: c.playerStatus(0),
    lock: c.playerMoveLock(0),
  };
}

const fmt = (r: Row, exp?: number): string =>
  `f=${r.f} x=${r.x} y=${r.y} ang=0x${r.angle.toString(16)} gv=${r.gv} xv=${r.xv} yv=${r.yv} st=0x${r.status.toString(16)}` +
  (exp === undefined ? '' : ` expected_gv=${exp} diff=${r.gv - exp}`);

interface Bad {
  readonly before: Row;
  readonly after: Row;
  readonly expected: number;
  readonly note?: string;
}

// Roda `pads` quadro a quadro e devolve o traço completo mais os quadros que violam o oráculo.
function traceRoll(sim: FrameSim, pad: (i: number) => number, frames: number): { rows: Row[]; bad: Bad[]; checked: number } {
  const rows: Row[] = [snap(sim)];
  const bad: Bad[] = [];
  let checked = 0;
  for (let i = 0; i < frames; i++) {
    const before = snap(sim);
    const p = pad(i);
    sim.step(p);
    const after = snap(sim);
    rows.push(after);
    const grounded = (s: number): boolean => (s & STATUS_IN_AIR) === 0;
    const rolling = (s: number): boolean => (s & STATUS_ROLLING) !== 0;
    const floorQuadrant = (a: number): boolean => ((a + 0x20) & 0xc0) === 0;
    const eligible =
      grounded(before.status) && grounded(after.status) &&
      rolling(before.status) && rolling(after.status) &&
      (p & ~PAD_DOWN) === 0 && before.lock === 0 &&
      floorQuadrant(before.angle) && floorQuadrant(after.angle) &&
      after.x !== before.x && Math.abs(after.gv) >= 0x80;
    if (!eligible) continue;
    checked += 1;
    const expected = expectedRollGroundVel(before.angle, before.gv);
    if (expected !== after.gv) bad.push({ before, after, expected });
    // Projeção (sonic-move.md, passo 6): xVel = (gv*cos)>>8 limitado a ±0x1000; yVel = (gv*sin)>>8,
    // com o ângulo de ANTES do quadro (a projeção roda antes de PlayerAnglePos).
    const gvNow = after.gv;
    const wantX = Math.max(-0x1000, Math.min(0x1000, (gvNow * getCosine(before.angle)) >> 8));
    const wantY = (gvNow * getSine(before.angle)) >> 8;
    if (after.xv !== wantX || after.yv !== wantY) {
      bad.push({ before, after: { ...after, gv: gvNow }, expected: gvNow, note: `projection: xv=${after.xv} want ${wantX}, yv=${after.yv} want ${wantY}` });
    }
    // Deslocamento em X do quadro = xVel/256 px (tolerância de 1 px por arredondamento de subpixel).
    if (Math.abs(after.x - before.x - wantX / 256) > 1.01) {
      bad.push({ before, after, expected: gvNow, note: `x step ${after.x - before.x} px vs xv/256=${(wantX / 256).toFixed(2)}` });
    }
  }
  if (process.env.S3_ROLL_TRACE === '1') {
    // Traço por quadro (só inteiros): f x y ang gv xv yv status lock. Uso: S3_ROLL_TRACE=1 node --test ...
    console.log(rows.map((r) => fmt(r) + ` lock=${r.lock}`).join('\n'));
  }
  return { rows, bad, checked };
}

function report(label: string, t: { rows: Row[]; bad: Bad[]; checked: number }): string {
  const lines = t.bad.slice(0, 12).map((b) => `  ${fmt(b.after, b.expected)}  (before: ang=0x${b.before.angle.toString(16)} gv=${b.before.gv}) ${b.note ?? ''}`);
  return `${label}: ${t.bad.length}/${t.checked} frames violating the roll oracle\n${lines.join('\n')}`;
}

function realSim(x: number, y: number): FrameSim {
  const level = loadAngelIslandAct1(rom as Uint8Array);
  return createFrameSim(level, level.objects, x, y, level.cameraLimits);
}

// Larga Sonic de cima de (x, y), espera pousar, liga o estado de rolamento e dá velocidade inicial.
function rollingAt(x: number, y: number, gv: number): FrameSim {
  const sim = realSim(x, y);
  sim.core.setPlayerStatus(0, sim.core.playerStatus(0) | STATUS_IN_AIR);
  for (let i = 0; i < 120 && (sim.core.playerStatus(0) & STATUS_IN_AIR) !== 0; i++) sim.step(0);
  assert.equal(sim.core.playerStatus(0) & STATUS_IN_AIR, 0, `did not land near x=${x} y=${y}`);
  sim.core.setPlayerStatus(0, sim.core.playerStatus(0) | STATUS_ROLLING);
  // Como em SonicKnux_Roll (sonic-move.md, MV-9): raio Y 19 -> 14 e y_pos += 5 px.
  sim.core.setPlayerYPos(0, pixelToPosition(sim.py() + 5));
  sim.core.setPlayerYRadius(0, 14);
  sim.core.setPlayerXRadius(0, 7);
  sim.core.setPlayerAnim(0, 2);
  sim.core.setPlayerGroundVel(0, gv);
  return sim;
}

test('roll AIZ1 slope X=5934..6152, DOWNHILL to the right: groundVel follows RollRepel every frame', { skip: romSkip }, () => {
  const sim = rollingAt(5940, 960, 0x0200);
  const t = traceRoll(sim, () => 0, 150);
  assert.ok(t.checked >= 30, `only ${t.checked} comparable frames (x=${sim.px()}); the scenario did not roll on the slope`);
  assert.equal(t.bad.length, 0, report('downhill', t));
});

test('roll AIZ1 slope X=5934..6152, UPHILL to the left: groundVel follows RollRepel every frame', { skip: romSkip }, () => {
  const sim = rollingAt(6140, 960, -0x0600);
  const t = traceRoll(sim, () => 0, 150);
  assert.ok(t.checked >= 20, `only ${t.checked} comparable frames (x=${sim.px()}); the scenario did not roll on the slope`);
  assert.equal(t.bad.length, 0, report('uphill', t));
});

test('roll AIZ1 slope X=5627..5809 (angle 0xF8), both directions', { skip: romSkip }, () => {
  for (const [x, gv] of [[5640, 0x0400], [5800, -0x0400]] as const) {
    const sim = rollingAt(x, 960, gv);
    const t = traceRoll(sim, () => 0, 80);
    assert.ok(t.checked >= 10, `only ${t.checked} comparable frames from x=${x}`);
    assert.equal(t.bad.length, 0, report(`x=${x} gv=${gv}`, t));
  }
});

test('roll AIZ1 curved ramp X=6286..6344: groundVel follows RollRepel on every comparable frame', { skip: romSkip }, () => {
  const sim = rollingAt(6270, 1000, 0x0600);
  const t = traceRoll(sim, () => 0, 80);
  assert.ok(t.checked >= 5, `only ${t.checked} comparable frames (x=${sim.px()})`);
  assert.equal(t.bad.length, 0, report('curved ramp', t));
});

test('roll AIZ1 replay aiz1-roll-slope: run, roll, and the whole roll obeys RollRepel', { skip: romSkip }, () => {
  const replay = parseReplay(readFileSync(new URL('../replays/aiz1-roll-slope.replay', import.meta.url), 'utf8'));
  const sim = realSim(5500, 1049);
  const t = traceRoll(sim, (i) => replay.inputs[i] ?? 0, replay.inputs.length);
  assert.ok(
    t.rows.some((r) => (r.status & STATUS_ROLLING) !== 0 && (r.status & STATUS_IN_AIR) === 0),
    'the replay never reached a grounded roll (last row: ' + fmt(t.rows[t.rows.length - 1] as Row) + ')',
  );
  assert.ok(t.checked >= 20, `only ${t.checked} comparable rolling frames`);
  assert.equal(t.bad.length, 0, report('replay', t));
});

