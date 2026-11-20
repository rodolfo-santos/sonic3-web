// Testes de aceite escritos ANTES do conserto de E1 e E2 (docs/qa/BACKLOG-REFINAMENTO-AIZ1.md, lote 1).
// Dono: Engenheiro de Verificacao. Quem implementa o jogo não edita este arquivo, os replays em
// tests/replays/e1-* e e2-*, nem tests/harness/aiz1-sim.ts (ADR-0021, decisão 2).
//
// E1: Sonic nunca anda no vazio. STATUS_ON_OBJECT ligado exige objeto `standing` que de fato o
//     sustenta; em solo sem objeto o chão tem de estar sob os pés.
// E2: empurrar uma pedra não prende. PUSHING limpa ao soltar e ao se afastar; contato com sobreposição
//     zero não é penetração e não reescreve a posição (subpixel preservado).
// E1c: velocidades 0x0400..0x0700 completam o primeiro looping da AIZ1.
//
// Parte sintética: sempre roda (sem ROM). Parte AIZ1 real: roda só com a ROM montada em /rom (somente
// leitura, dentro do container); sem ROM é registrada como "skipped" e nunca como aprovada. Nada da
// ROM é impresso: só inteiros de estado (posição, status) nas mensagens de falha.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { pixelToPosition } from '../../src/core/fixed/index.ts';
import {
  OBJECT_ID_ROCK,
  OBJECT_ID_SPRING,
  stepStageObjects,
  type StageObjectPlacement,
} from '../../src/core/objects/stage-objects.ts';
import { stepPlayerFrame } from '../../src/core/player/modes.ts';
import {
  PAD_BUTTON_A,
  PAD_LEFT,
  PAD_RIGHT,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_PUSHING,
} from '../../src/core/state/types.ts';
import { loadAngelIslandAct1 } from '../../src/original/level.ts';
import { runReplay, type Simulation } from '../../tools/harness/determinism.ts';
import { parseReplay } from '../../tools/harness/replay.ts';
import { STATE_FIELDS } from '../../src/core/state/schema.ts';
import {
  createFrameSim,
  onObjectViolation,
  type FrameSim,
  type Terrain,
} from './aiz1-sim.ts';

const FLOOR_Y = 500; // topo do chão plano sintético
const ROCK_X = 1000;
const ROCK: StageObjectPlacement = {
  id: OBJECT_ID_ROCK,
  subtype: 0x20, // quadro 2: 24x15 (spec aiz-breakable-rock.md)
  x: ROCK_X,
  y: FLOOR_Y - 15,
  hflip: false,
  vflip: false,
};
// Geometria da spec aiz-breakable-rock.md: quadro 2 = 24 x 15 (meia largura x meia altura); caixa sólida =
// meia largura + 11 = 35 de cada lado do centro; topo em y - 15. (Antes: 16 x 16, geometria antiga.)
const ROCK_HALF_W = 35;
const ROCK_HALF_H = 15;

const flatTerrain: Terrain = {
  findFloor(_x, y, _solid, out) {
    out.dist = FLOOR_Y - y;
    out.angle = 0;
  },
  findCeiling(_x, _y, _solid, out) {
    out.dist = 100;
    out.angle = 0x80;
  },
  findWall(_x, _y, _solid, out) {
    out.dist = 100;
    out.angle = 0x40;
  },
};

function replayInputs(name: string): Uint16Array {
  return parseReplay(readFileSync(new URL(`../replays/${name}.replay`, import.meta.url), 'utf8')).inputs;
}

function hex(n: number): string {
  return n.toString(16);
}

function describe(sim: FrameSim): string {
  const c = sim.core;
  return `frame ${sim.frame - 1} x=${sim.px()} y=${sim.py()} status=0x${hex(c.playerStatus(0))} gvel=${c.playerGroundVel(0)}`;
}

// E1 no sintético: grounded sem objeto exige chão sob os pés; com ON_OBJECT exige o objeto sob Sonic.
function voidWalkViolation(sim: FrameSim): string | null {
  const objectViolation = onObjectViolation(sim);
  if (objectViolation !== null) return objectViolation;
  const status = sim.core.playerStatus(0);
  if ((status & STATUS_IN_AIR) !== 0) return null;
  const feetY = sim.py() + sim.core.playerYRadius(0);
  if ((status & STATUS_ON_OBJECT) !== 0) {
    const rock = sim.objects.entries.find((e) => e.id === OBJECT_ID_ROCK && e.standing);
    if (rock === undefined) return 'ON_OBJECT without a standing rock';
    if (Math.abs(sim.px() - rock.x) > ROCK_HALF_W + sim.core.playerXRadius(0)) {
      return `ON_OBJECT but x=${sim.px()} is outside rock x=${rock.x}`;
    }
    if (feetY !== rock.y - ROCK_HALF_H) return `ON_OBJECT but feet y=${feetY} is not on the rock top`;
    return null;
  }
  if (feetY !== FLOOR_Y) return `grounded in the void: feet y=${feetY}, floor y=${FLOOR_Y}`;
  return null;
}

function rockSim(startX: number, startY: number, extra: readonly StageObjectPlacement[] = []): FrameSim {
  return createFrameSim(flatTerrain, [ROCK, ...extra], startX, startY);
}

// ---------------------------------------------------------------------------------------------
// E1 sintético
// ---------------------------------------------------------------------------------------------

test('E1 synthetic: jump off an object and land on terrain never leaves ON_OBJECT orphaned', () => {
  const inputs = replayInputs('e1-object-jump-land');
  const sim = rockSim(ROCK_X, 430);
  let sawOnObject = false;
  let sawJump = false;
  let airFramesAfterJump = 0;
  for (const pad of inputs) {
    sim.step(pad);
    const violation = voidWalkViolation(sim);
    assert.equal(violation, null, `${violation} (${describe(sim)})`);
    const status = sim.core.playerStatus(0);
    if ((status & STATUS_ON_OBJECT) !== 0) sawOnObject = true;
    if (sawOnObject && (status & STATUS_IN_AIR) !== 0) {
      sawJump = true;
      assert.equal(status & STATUS_ON_OBJECT, 0, `jump must clear ON_OBJECT (${describe(sim)})`);
      airFramesAfterJump += 1;
    }
  }
  assert.ok(sawOnObject, 'precondition: Sonic must land on the rock first');
  assert.ok(sawJump, 'precondition: Sonic must jump off the rock');
  assert.ok(airFramesAfterJump > 10, 'the jump must keep Sonic in the air for a real arc');
  assert.equal(sim.core.playerStatus(0) & (STATUS_IN_AIR | STATUS_ON_OBJECT), 0, `ends on terrain (${describe(sim)})`);
  assert.equal(sim.py() + sim.core.playerYRadius(0), FLOOR_Y, 'ends with feet on the floor');
  assert.ok(sim.px() > ROCK_X + ROCK_HALF_W, 'ends past the rock');
});

test('E1 synthetic: walking off the edge of an object makes Sonic fall to the floor, never along the void', () => {
  const inputs = replayInputs('e1-walk-off-object');
  const sim = rockSim(ROCK_X, 430);
  let walkedOnRock = false;
  for (const pad of inputs) {
    sim.step(pad);
    const violation = voidWalkViolation(sim);
    assert.equal(violation, null, `${violation} (${describe(sim)})`);
    if ((sim.core.playerStatus(0) & STATUS_ON_OBJECT) !== 0 && sim.px() > ROCK_X) walkedOnRock = true;
  }
  assert.ok(walkedOnRock, 'precondition: Sonic must advance on the rock top while holding right');
  assert.equal(sim.core.playerStatus(0) & (STATUS_IN_AIR | STATUS_ON_OBJECT), 0, `ends on terrain (${describe(sim)})`);
  assert.equal(sim.py() + sim.core.playerYRadius(0), FLOOR_Y);
  assert.ok(sim.px() > ROCK_X + ROCK_HALF_W, 'ends past the rock');
});

test('E1 synthetic: object that leaves the camera window while Sonic stands on it still releases him', () => {
  // A janela de objetos ativos é [camX-192, camX+512]. Sonic anda para fora da pedra enquanto a
  // câmera passada a stepStageObjects deixa a pedra fora da janela: o bit não pode ficar órfão.
  const sim = rockSim(ROCK_X, 430);
  for (let i = 0; i < 40; i += 1) sim.step(0);
  assert.notEqual(sim.core.playerStatus(0) & STATUS_ON_OBJECT, 0, 'precondition: Sonic stands on the rock');
  const farCamX = ROCK_X + 192 + 600;
  for (let i = 0; i < 100; i += 1) {
    stepPlayerFrame(sim.core, PAD_RIGHT, flatTerrain, 0, sim.history);
    stepStageObjects(sim.objects, sim.core, farCamX, 0, sim.frame, 0, undefined, flatTerrain);
    sim.frame += 1;
    const violation = voidWalkViolation(sim);
    assert.equal(violation, null, `${violation} (${describe(sim)})`);
  }
  assert.equal(sim.core.playerStatus(0) & (STATUS_IN_AIR | STATUS_ON_OBJECT), 0, `ends on terrain (${describe(sim)})`);
  assert.equal(sim.py() + sim.core.playerYRadius(0), FLOOR_Y);
});

test('E1 synthetic: horizontal spring fired while standing on an object does not strand Sonic above the floor', () => {
  // Mola horizontal (subtype 0x12, dir 1) sobreposta ao topo da pedra: dispara no quadro do pouso.
  const spring: StageObjectPlacement = {
    id: OBJECT_ID_SPRING,
    subtype: 0x12,
    x: ROCK_X - 10,
    y: FLOOR_Y - 16,
    hflip: false,
    vflip: false,
  };
  const sim = rockSim(ROCK_X + 10, 430, [spring]);
  for (let i = 0; i < 160; i += 1) {
    sim.step(0);
    const violation = voidWalkViolation(sim);
    assert.equal(violation, null, `${violation} (${describe(sim)})`);
  }
  assert.ok(sim.objects.springSfxCount > 0, 'precondition: the horizontal spring must fire');
  assert.equal(sim.core.playerStatus(0) & STATUS_ON_OBJECT, 0, 'ends off the object');
});

test('E1 synthetic: standing on an object and holding right makes progress along the top (no freeze)', () => {
  const sim = rockSim(ROCK_X - 8, 430);
  for (let i = 0; i < 40; i += 1) sim.step(0);
  assert.notEqual(sim.core.playerStatus(0) & STATUS_ON_OBJECT, 0, 'precondition: Sonic stands on the rock');
  const startX = sim.px();
  for (let i = 0; i < 20; i += 1) sim.step(PAD_RIGHT);
  assert.ok(sim.px() > startX + 4, `Sonic must advance on the rock top, x ${startX} -> ${sim.px()}`);
});

// ---------------------------------------------------------------------------------------------
// E2 sintético
// ---------------------------------------------------------------------------------------------

test('E2 synthetic: pushing a rock, releasing and walking away never locks Sonic', () => {
  const inputs = replayInputs('e2-rock-push-release');
  const sim = rockSim(900, FLOOR_Y - 19);
  let firstPushFrame = -1;
  let releaseStart = -1;
  let awayStart = -1;
  let clearedAfterRelease = -1;
  let xAtAwayStart = 0;
  let relockedAway = false;
  inputs.forEach((pad, index) => {
    sim.step(pad);
    const pushing = (sim.core.playerStatus(0) & STATUS_PUSHING) !== 0;
    if (pad === PAD_RIGHT && pushing && firstPushFrame < 0) firstPushFrame = index;
    if (pad === 0 && index >= 100 && releaseStart < 0) releaseStart = index;
    if (releaseStart >= 0 && awayStart < 0 && pad === PAD_LEFT) {
      awayStart = index;
      xAtAwayStart = sim.px();
    }
    if (releaseStart >= 0 && awayStart < 0 && !pushing && clearedAfterRelease < 0) clearedAfterRelease = index;
    if (awayStart >= 0 && index > awayStart && pad === PAD_LEFT && pushing) relockedAway = true;
  });
  assert.ok(firstPushFrame >= 0, 'precondition: Sonic must reach the rock and push it');
  assert.ok(
    clearedAfterRelease >= 0 && clearedAfterRelease - releaseStart <= 1,
    `PUSHING must clear within 2 frames of releasing (released at ${releaseStart}, cleared at ${clearedAfterRelease})`,
  );
  assert.equal(relockedAway, false, 'PUSHING must not come back while walking away from the rock');
  assert.ok(sim.px() < xAtAwayStart - 10, `Sonic must walk away (x ${xAtAwayStart} -> ${sim.px()})`);
  assert.equal(sim.core.playerStatus(0) & STATUS_PUSHING, 0, 'PUSHING is clear at the end');
});

test('E2 synthetic: pressing into a rock for 60 frames neither jitters the position nor needs a release to move away', () => {
  const sim = rockSim(900, FLOOR_Y - 19);
  for (let i = 0; i < 30; i += 1) sim.step(0);
  for (let i = 0; i < 70; i += 1) sim.step(PAD_RIGHT);
  assert.ok(sim.px() >= ROCK_X - ROCK_HALF_W - sim.core.playerXRadius(0) - 1, `precondition: against the rock (${describe(sim)})`);
  const restX = sim.core.playerXPos(0);
  for (let i = 0; i < 20; i += 1) {
    sim.step(PAD_RIGHT);
    assert.equal(sim.core.playerXPos(0), restX, `resting against the rock must not move Sonic (${describe(sim)})`);
  }
  // Pressionar a direção oposta tira Sonic do contato no primeiro quadro e ele continua se afastando.
  const xBefore = sim.px();
  sim.step(PAD_LEFT);
  assert.equal(sim.core.playerStatus(0) & STATUS_PUSHING, 0, 'PUSHING clears on the first frame of walking away');
  for (let i = 0; i < 10; i += 1) {
    sim.step(PAD_LEFT);
    assert.equal(sim.core.playerStatus(0) & STATUS_PUSHING, 0, `no re-lock (${describe(sim)})`);
  }
  assert.ok(sim.px() < xBefore, `Sonic moved left (x ${xBefore} -> ${sim.px()})`);
});

test('E2 synthetic: touching a solid with zero overlap is not penetration and keeps the subpixel', () => {
  // Caixa sólida = meia largura 24 + 11 = 35 (já inclui o raio de Sonic): em X = 1000 - 35 = 965 a sobreposição é zero.
  const sim = rockSim(ROCK_X - ROCK_HALF_W, FLOOR_Y - 19);
  const touching = pixelToPosition(ROCK_X - ROCK_HALF_W) | 0x8000;
  sim.core.setPlayerXPos(0, touching);
  for (let i = 0; i < 6; i += 1) {
    sim.step(0);
    assert.equal(sim.core.playerXPos(0), touching, `zero overlap must not rewrite xPos (${describe(sim)})`);
    assert.equal(sim.core.playerStatus(0) & STATUS_PUSHING, 0, `zero overlap must not set PUSHING (${describe(sim)})`);
  }
  // Uma penetração real de 1 pixel é empurrada para fora e liga PUSHING.
  const deep = rockSim(ROCK_X - ROCK_HALF_W + 1, FLOOR_Y - 19);
  deep.core.setPlayerStatus(0, 0);
  deep.step(PAD_RIGHT);
  assert.ok(deep.px() <= ROCK_X - ROCK_HALF_W, `real penetration is pushed out (x=${deep.px()})`);
});

test('determinism: E1/E2 synthetic replays give identical per-frame hashes across runs', () => {
  for (const name of ['e1-object-jump-land', 'e1-walk-off-object', 'e2-rock-push-release']) {
    const inputs = replayInputs(name);
    const makeSim = (): Simulation => {
      let sim = rockSim(ROCK_X, 430);
      return {
        fields: STATE_FIELDS,
        reset: () => {
          sim = rockSim(name.startsWith('e2') ? 900 : ROCK_X, name.startsWith('e2') ? FLOOR_Y - 19 : 430);
        },
        step: (buttons) => sim.step(buttons),
        snapshot: () => sim.core.snapshot(),
      };
    };
    const first = runReplay(makeSim(), inputs);
    const second = runReplay(makeSim(), inputs);
    assert.equal(first.length, inputs.length);
    assert.deepEqual(first, second, `${name}: same replay, same hashes`);
  }
});

// ---------------------------------------------------------------------------------------------
// AIZ1 real (ROM montada em /rom dentro do container, somente leitura)
// ---------------------------------------------------------------------------------------------

function findRom(): Uint8Array | undefined {
  const candidates = [process.env.SONIC3_ROM_PATH, '/rom/Sonic & Knuckles + Sonic The Hedgehog 3 (USA).md'];
  for (const c of candidates) {
    if (c === undefined || c === '') continue;
    try {
      if (statSync(c).size === 4 * 1024 * 1024) return new Uint8Array(readFileSync(c));
    } catch {
      // caminho ausente: tenta o próximo
    }
  }
  return undefined;
}

const rom = findRom();
const romSkip = rom === undefined ? 'ROM not mounted: AIZ1 real tests run only with /rom (ADR-0018)' : false;

function realSim(startX: number, startY: number): { sim: FrameSim; level: ReturnType<typeof loadAngelIslandAct1> } {
  const level = loadAngelIslandAct1(rom as Uint8Array);
  return { sim: createFrameSim(level, level.objects, startX, startY, level.cameraLimits), level };
}

test('E2 AIZ1 rock X=8320: push does not lock, PUSHING clears on release and on walking away', { skip: romSkip }, () => {
  const { sim } = realSim(8240, 1060);
  for (let i = 0; i < 30; i += 1) sim.step(0);
  for (let i = 0; i < 60; i += 1) sim.step(PAD_RIGHT);
  assert.notEqual(sim.core.playerStatus(0) & STATUS_PUSHING, 0, `precondition: pushing the rock (${describe(sim)})`);
  const restX = sim.core.playerXPos(0);
  for (let i = 0; i < 10; i += 1) {
    sim.step(PAD_RIGHT);
    assert.equal(sim.core.playerXPos(0), restX, `resting against the rock must not rewrite xPos (${describe(sim)})`);
  }
  sim.step(0);
  sim.step(0);
  assert.equal(sim.core.playerStatus(0) & STATUS_PUSHING, 0, `PUSHING clears within 2 frames of release (${describe(sim)})`);
  const xBefore = sim.px();
  for (let i = 0; i < 12; i += 1) {
    sim.step(PAD_LEFT);
    assert.equal(sim.core.playerStatus(0) & STATUS_PUSHING, 0, `no re-lock while walking away (${describe(sim)})`);
  }
  assert.ok(sim.px() < xBefore - 2, `Sonic moves away (x ${xBefore} -> ${sim.px()})`);
});

test('E2 AIZ1 rock X=8320: approaching at speed and releasing never holds PUSHING for 10+ frames', { skip: romSkip }, () => {
  const { sim } = realSim(8240, 1060);
  for (let i = 0; i < 30; i += 1) sim.step(0);
  for (let i = 0; i < 80; i += 1) sim.step(PAD_RIGHT);
  let held = 0;
  let longest = 0;
  for (let i = 0; i < 40; i += 1) {
    sim.step(i < 20 ? 0 : PAD_LEFT);
    held = (sim.core.playerStatus(0) & STATUS_PUSHING) !== 0 ? held + 1 : 0;
    longest = Math.max(longest, held);
  }
  assert.ok(longest < 3, `PUSHING held for ${longest} consecutive frames after the player released (${describe(sim)})`);
});

test('E1 AIZ1 replays through the X=6900..7900 route: ON_OBJECT never orphaned, no jump leaves it set', { skip: romSkip }, () => {
  const starts: ReadonlyArray<readonly [number, number, number]> = [
    [7380, 940, 30],
    [7440, 940, 17],
    [7200, 1100, 40],
    [6900, 1049, 23],
  ];
  for (const [sx, sy, period] of starts) {
    const { sim } = realSim(sx, sy);
    for (let i = 0; i < 700; i += 1) {
      sim.step(PAD_RIGHT | (i % period < 2 ? PAD_BUTTON_A : 0));
      const violation = onObjectViolation(sim);
      assert.equal(violation, null, `${violation} (start ${sx},${sy}; ${describe(sim)})`);
    }
  }
});

test('E1 AIZ1 pseudo-random replays: grounded Sonic always has terrain or a supporting object under the feet', { skip: romSkip }, () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    let s = (seed * 2654435761) >>> 0;
    const rnd = (): number => {
      s ^= s << 13;
      s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5;
      s >>>= 0;
      return s;
    };
    const { sim, level } = realSim(6900, 1049);
    const out = { dist: 0, angle: 0 };
    let hold = 0;
    let pad = 0;
    for (let i = 0; i < 3000; i += 1) {
      if (hold-- <= 0) {
        const r = rnd() % 8;
        pad = r < 4 ? PAD_RIGHT : r < 5 ? PAD_RIGHT | PAD_BUTTON_A : r < 6 ? PAD_LEFT : r < 7 ? PAD_BUTTON_A : 0;
        hold = 5 + (rnd() % 40);
      }
      sim.step(pad);
      const violation = onObjectViolation(sim);
      assert.equal(violation, null, `${violation} (seed ${seed}; ${describe(sim)})`);
      const status = sim.core.playerStatus(0);
      const angle = sim.core.playerAngle(0);
      if ((status & (STATUS_IN_AIR | STATUS_ON_OBJECT)) === 0 && (angle <= 0x08 || angle >= 0xf8)) {
        level.findFloor(sim.px(), sim.py() + sim.core.playerYRadius(0), sim.core.playerTopSolidBit(0), out);
        assert.ok(
          out.dist >= -14 && out.dist <= 14,
          `grounded in the void: floor probe dist=${out.dist} (seed ${seed}; ${describe(sim)})`,
        );
      }
    }
  }
});

// Correção de 2026-11-19: a versão anterior chamava este trecho de "primeiro looping". Não é: no
// terreno da AIZ1 não há looping completo entre X=5000 e 8100 (ver docs/qa/reports/
// 2026-11-19-aiz1-e1c-premissa-do-looping.md). É uma rampa curva que lança Sonic: a superfície de
// parede acaba em Y~1072 (X=6340) e acima disso o terreno não existe. Sair do chão ali é correto.
// O teste agora mede o que o terreno permite: entrar na rampa em solo, subir até o ângulo íngreme,
// só deixar o chão onde a superfície acaba e pousar adiante.
test('E1c AIZ1 curved ramp X=6250..6450: speeds 0x0400..0x0700 climb it on the ground, take off only where the surface ends, land ahead', { skip: romSkip }, () => {
  for (const speed of [0x0400, 0x0500, 0x0600, 0x0700]) {
    const { sim } = realSim(5500, 1049);
    for (let i = 0; i < 5; i += 1) sim.step(0);
    sim.core.setPlayerGroundVel(0, speed);
    let steepest = 0; // menor ângulo (0xC0..0xFF) visto em solo: 0xC0 é parede vertical subindo
    let takeoff = '';
    let landedAt = -1;
    let wasAir = false;
    let stalledOnGround = '';
    for (let i = 0; i < 400 && landedAt < 0; i += 1) {
      sim.step(PAD_RIGHT);
      const x = sim.px();
      const inAir = (sim.core.playerStatus(0) & STATUS_IN_AIR) !== 0;
      const angle = sim.core.playerAngle(0);
      if (!inAir && angle >= 0xc0 && (steepest === 0 || angle < steepest)) steepest = angle;
      if (inAir && !wasAir && takeoff === '' && x >= 6250) takeoff = `x=${x} y=${sim.py()}`;
      if (inAir && !wasAir && takeoff === '' && x >= 6250 && (x < 6330 || sim.py() > 1075)) {
        takeoff = `EARLY ${takeoff}`;
      }
      if (!inAir && x >= 6250 && x < 6700 && takeoff === '' && sim.core.playerGroundVel(0) === 0 && stalledOnGround === '') {
        stalledOnGround = `stalled on the ramp (${describe(sim)})`;
      }
      if (x >= 6600 && !inAir && takeoff !== '') landedAt = i;
      wasAir = inAir;
    }
    assert.equal(stalledOnGround, '', `speed 0x${hex(speed)}: ${stalledOnGround}`);
    assert.ok(steepest !== 0 && steepest <= 0xd8, `speed 0x${hex(speed)}: never reached the steep part of the ramp on the ground (steepest 0x${hex(steepest)})`);
    assert.ok(takeoff !== '' && !takeoff.startsWith('EARLY'), `speed 0x${hex(speed)}: took off ${takeoff === '' ? 'never' : takeoff}; expected only past X=6330 and Y<=1075`);
    assert.ok(landedAt >= 0, `speed 0x${hex(speed)}: did not land on the ground ahead (${describe(sim)})`);
  }
});
