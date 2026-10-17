// Linha de comando do harness de replay (V4). Roda no container.
//   node tools/harness/cli.ts verify <arquivo.replay> <arquivo.hashes>
//   node tools/harness/cli.ts record <arquivo.replay> <arquivo.hashes> --simulation <nome>
// verify recalcula os hashes e aponta o primeiro quadro divergente (saída 1). record grava o gabarito;
// só o Engenheiro de Verificacao grava gabarito, com o motivo registrado (VERIFICATION.md, seção 8).
import { readFileSync, writeFileSync } from 'node:fs';
import { argv, exit } from 'node:process';
import { firstDivergence, runReplay } from './determinism.ts';
import type { Simulation } from './determinism.ts';
import { formatGolden, parseGolden } from './golden.ts';
import { parseReplay } from './replay.ts';
import { SyntheticSim } from './synthetic-sim.ts';

// Simulações conhecidas pelo harness. A engine entra aqui no E2.
const SIMULATIONS: Readonly<Record<string, () => Simulation>> = {
  'synthetic-v1': () => new SyntheticSim(),
};

function simulation(name: string): Simulation {
  const factory = SIMULATIONS[name];
  if (factory === undefined) throw new Error(`unknown simulation '${name}'; known: ${Object.keys(SIMULATIONS).join(', ')}`);
  return factory();
}

function main(): number {
  const [command, replayFile, goldenFile, flag, simulationName] = argv.slice(2);
  if (replayFile === undefined || goldenFile === undefined) {
    console.error('usage: cli.ts verify <replay> <golden> | record <replay> <golden> --simulation <name>');
    return 2;
  }
  const replay = parseReplay(readFileSync(replayFile, 'utf8'));
  if (command === 'record') {
    if (flag !== '--simulation' || simulationName === undefined) {
      console.error('record needs --simulation <name>');
      return 2;
    }
    const hashes = runReplay(simulation(simulationName), replay.inputs);
    writeFileSync(goldenFile, formatGolden({ replay: replayFile, simulation: simulationName, hashes }));
    console.log(`harness: recorded ${hashes.length} frame hash(es) to ${goldenFile}`);
    return 0;
  }
  if (command !== 'verify') {
    console.error(`unknown command '${String(command)}'`);
    return 2;
  }
  const golden = parseGolden(readFileSync(goldenFile, 'utf8'));
  const actual = runReplay(simulation(golden.simulation), replay.inputs);
  const frame = firstDivergence(golden.hashes, actual);
  if (frame >= 0) {
    console.log(`harness: FIRST DIVERGENCE at frame ${frame} (replay ${replayFile}, golden ${goldenFile})`);
    return 1;
  }
  console.log(`harness: ${actual.length} frame(s) match ${goldenFile}`);
  return 0;
}

if (import.meta.main) {
  try {
    exit(main());
  } catch (error) {
    console.error(`harness: ${error instanceof Error ? error.message : String(error)}`);
    exit(2);
  }
}
