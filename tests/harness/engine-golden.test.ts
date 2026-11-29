// Verificação de gabaritos determinísticos do motor (Onda D; ADR-0019, ADR-0021, VERIFICATION.md §8).
// Garante que todo replay em tests/replays/ possui gabarito correspondente em tests/golden/ e que
// a execução real quadro a quadro do motor reproduz exatamente os hashes SHA-256 serializados em
// little-endian sem alterar tests/golden/synthetic-walk.hashes.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import {
  OBJECT_ID_RIDE_VINE,
  OBJECT_ID_ROCK,
  type StageObjectPlacement,
} from '../../src/core/objects/stage-objects.ts';
import { STATE_FIELDS } from '../../src/core/state/schema.ts';
import { STATUS_IN_AIR } from '../../src/core/state/types.ts';
import { loadAngelIslandAct1 } from '../../src/original/level.ts';
import { compareRuns, firstDivergence, runReplay, type Simulation } from '../../tools/harness/determinism.ts';
import { parseGolden } from '../../tools/harness/golden.ts';
import { parseReplay } from '../../tools/harness/replay.ts';
import { createFrameSim, type FrameSim, type Terrain } from './aiz1-sim.ts';

const ROCK_FLOOR_Y = 500;
const ROCK_X = 1000;
const ROCK: StageObjectPlacement = {
  id: OBJECT_ID_ROCK,
  subtype: 0x20,
  x: ROCK_X,
  y: ROCK_FLOOR_Y - 15,
  hflip: false,
  vflip: false,
};

const flatRockTerrain: Terrain = {
  findFloor(_x, y, _solid, out) {
    out.dist = ROCK_FLOOR_Y - y;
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

const VINE_X = 1000;
const VINE_Y = 300;
const VINE_SUBTYPE = 5;
const VINE_HANDLE_Y = VINE_Y + 64;
const VINE_FLOOR_Y = 2000;
const VINE: StageObjectPlacement = {
  id: OBJECT_ID_RIDE_VINE,
  subtype: VINE_SUBTYPE,
  x: VINE_X,
  y: VINE_Y,
  hflip: false,
  vflip: false,
};

const vineTerrain: Terrain = {
  findFloor(_x, y, _solid, out) {
    out.dist = VINE_FLOOR_Y - y;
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

function wrapFrameSim(factory: () => FrameSim): Simulation {
  let sim = factory();
  return {
    fields: STATE_FIELDS,
    reset() {
      sim = factory();
    },
    step(buttons: number) {
      sim.step(buttons);
    },
    snapshot() {
      return sim.core.snapshot();
    },
  };
}

const SYNTHETIC_ENGINE_SCENES: Readonly<Record<string, () => FrameSim>> = {
  'synthetic:aiz1-rock-top': () => createFrameSim(flatRockTerrain, [ROCK], ROCK_X, 430),
  'synthetic:aiz1-rock-floor': () => createFrameSim(flatRockTerrain, [ROCK], 900, ROCK_FLOOR_Y - 19),
  'synthetic:aiz1-ride-vine': () => {
    const sim = createFrameSim(vineTerrain, [VINE], VINE_X - 6, VINE_HANDLE_Y + 10);
    sim.core.setPlayerStatus(0, sim.core.playerStatus(0) | STATUS_IN_AIR);
    return sim;
  },
};

const SYNTHETIC_ENGINE_REPLAYS = [
  'e1-object-jump-land',
  'e1-walk-off-object',
  'e2-rock-push-release',
  'e5-vine-grab-slide-release',
] as const;

function findRom(): Uint8Array | undefined {
  for (const candidate of [process.env.SONIC3_ROM_PATH, '/rom/Sonic & Knuckles + Sonic The Hedgehog 3 (USA).md']) {
    if (candidate === undefined || candidate === '') continue;
    try {
      if (statSync(candidate).size === 4 * 1024 * 1024) return new Uint8Array(readFileSync(candidate));
    } catch {
      // candidate absent
    }
  }
  return undefined;
}

const rom = findRom();
const romSkip = rom === undefined ? 'ROM not mounted: AIZ1 real golden runs only with /rom (ADR-0018)' : false;

test('every replay in tests/replays/ has a matching well-formed golden file in tests/golden/', () => {
  const replayFiles = readdirSync('tests/replays')
    .filter((entry) => entry.endsWith('.replay'))
    .sort();
  assert.ok(replayFiles.length >= 6, `expected at least 6 replays, found ${replayFiles.length}`);

  for (const fileName of replayFiles) {
    const baseName = fileName.slice(0, -'.replay'.length);
    const replayPath = `tests/replays/${fileName}`;
    const goldenPath = `tests/golden/${baseName}.hashes`;
    assert.equal(existsSync(goldenPath), true, `missing golden oracle ${goldenPath} for ${replayPath}`);

    const parsedReplay = parseReplay(readFileSync(replayPath, 'utf8'));
    const parsedGolden = parseGolden(readFileSync(goldenPath, 'utf8'));
    assert.equal(parsedGolden.replay, replayPath);
    assert.equal(parsedGolden.hashes.length, parsedReplay.inputs.length);
  }
});

for (const baseName of SYNTHETIC_ENGINE_REPLAYS) {
  test(`engine golden ${baseName}: matches per-frame SHA-256 hashes and resets deterministically`, () => {
    const replayPath = `tests/replays/${baseName}.replay`;
    const goldenPath = `tests/golden/${baseName}.hashes`;
    const parsedReplay = parseReplay(readFileSync(replayPath, 'utf8'));
    const parsedGolden = parseGolden(readFileSync(goldenPath, 'utf8'));

    assert.equal(parsedGolden.simulation, parsedReplay.start);
    const sceneFactory = SYNTHETIC_ENGINE_SCENES[parsedGolden.simulation];
    assert.ok(sceneFactory !== undefined, `unknown synthetic engine scene: ${parsedGolden.simulation}`);

    const sim = wrapFrameSim(sceneFactory);
    const firstPass = runReplay(sim, parsedReplay.inputs);
    const secondPass = runReplay(sim, parsedReplay.inputs);

    assert.equal(firstDivergence(parsedGolden.hashes, firstPass), -1);
    assert.deepEqual(secondPass, firstPass, 'reset() must reproduce the exact per-frame hash sequence');
    assert.ok(new Set(firstPass).size > parsedReplay.inputs.length / 2, 'engine state must evolve over the replay');
  });
}

test('engine golden harness localizes an injected single-step perturbation to the exact frame and field', () => {
  const parsedReplay = parseReplay(readFileSync('tests/replays/e1-object-jump-land.replay', 'utf8'));
  const baseFactory = SYNTHETIC_ENGINE_SCENES['synthetic:aiz1-rock-top'];
  assert.ok(baseFactory !== undefined);

  for (const [targetStep, fieldName] of [
    [25, 'player_x_pos'],
    [50, 'player_y_vel'],
  ] as const) {
    let sim = baseFactory();
    let stepCursor = -1;
    const perturbed: Simulation = {
      fields: STATE_FIELDS,
      reset() {
        sim = baseFactory();
        stepCursor = -1;
      },
      step(buttons: number) {
        sim.step(buttons);
        stepCursor += 1;
        if (stepCursor === targetStep) {
          if (fieldName === 'player_x_pos') {
            sim.core.setPlayerXPos(0, sim.core.playerXPos(0) + 1);
          } else {
            sim.core.setPlayerYVel(0, sim.core.playerYVel(0) + 1);
          }
        }
      },
      snapshot() {
        return sim.core.snapshot();
      },
    };

    const divergence = compareRuns(wrapFrameSim(baseFactory), perturbed, parsedReplay.inputs);
    assert.ok(divergence !== null);
    assert.equal(divergence.frame, targetStep);
    assert.ok(divergence.fields.some((entry) => entry.name === fieldName));
  }
});

test('engine golden aiz1-roll-slope: matches 300-frame real AIZ1 SHA-256 hashes when /rom is mounted', { skip: romSkip }, () => {
  const level = loadAngelIslandAct1(rom as Uint8Array);
  const parsedReplay = parseReplay(readFileSync('tests/replays/aiz1-roll-slope.replay', 'utf8'));
  const parsedGolden = parseGolden(readFileSync('tests/golden/aiz1-roll-slope.hashes', 'utf8'));
  assert.equal(parsedGolden.simulation, 'aiz1:x=5500,y=1049');

  const sim = wrapFrameSim(() => createFrameSim(level, level.objects, 5500, 1049, level.cameraLimits));
  const actual = runReplay(sim, parsedReplay.inputs);
  assert.equal(firstDivergence(parsedGolden.hashes, actual), -1);
});
