// Árvore oca da AIZ1 (objeto id 3 em x=11520, y=972): captura, subida em espiral, câmera e quadros do Sonic.
// Dono: Engenheiro de Verificacao. Oráculo escrito de docs/specs/objects/aiz-hollow-tree.md (nada importado
// de hollow-tree.ts além do estado e do setter). Só roda com a ROM em /rom (somente leitura); a tabela de 54
// quadros vem da ROM ($1F99A) e fica só em memória. Só inteiros nas mensagens.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { getSine } from '../../src/core/fixed/index.ts';
import { setHollowTreeFrameTable } from '../../src/core/objects/hollow-tree.ts';
import { PAD_RIGHT, STATUS_IN_AIR } from '../../src/core/state/types.ts';
import { loadAngelIslandAct1 } from '../../src/original/level.ts';
import { createFrameSim, type FrameSim } from './aiz1-sim.ts';

const TREE_X = 11520;
const TREE_Y = 972;
const TABLE_ROM_OFFSET = 0x1f99a;

function findRom(): Uint8Array | undefined {
  for (const c of [process.env.SONIC3_ROM_PATH, '/rom/Sonic & Knuckles + Sonic The Hedgehog 3 (USA).md']) {
    if (c === undefined || c === '') continue;
    try { if (statSync(c).size === 4 * 1024 * 1024) return new Uint8Array(readFileSync(c)); } catch { /* próximo */ }
  }
  return undefined;
}
const rom = findRom();
const romSkip = rom === undefined ? 'ROM not mounted: AIZ1 real tests run only with /rom (ADR-0018)' : false;

interface Row { f: number; x: number; y: number; gv: number; phase: number; frame: number; camMin: number; camMax: number; stage: number }

function approach(startX: number): { sim: FrameSim; table: Uint8Array } {
  const level = loadAngelIslandAct1(rom as Uint8Array);
  const sim = createFrameSim(level, level.objects, startX, 850, level.cameraLimits);
  const table = (rom as Uint8Array).slice(TABLE_ROM_OFFSET, TABLE_ROM_OFFSET + 54);
  setHollowTreeFrameTable(sim.objects.hollowTree, table);
  sim.core.setPlayerStatus(0, sim.core.playerStatus(0) | STATUS_IN_AIR);
  for (let i = 0; i < 100 && (sim.core.playerStatus(0) & STATUS_IN_AIR) !== 0; i++) sim.step(0);
  sim.core.setPlayerGroundVel(0, 0x600); // entra correndo no limite de captura (x_vel >= $600)
  return { sim, table };
}

function ride(startX: number): { rows: Row[]; table: Uint8Array; captured: number } {
  const { sim, table } = approach(startX);
  const t = sim.objects.hollowTree;
  const rows: Row[] = [];
  let captured = -1;
  for (let f = 0; f < 400; f++) {
    sim.step(PAD_RIGHT);
    const mounted = (t.mounted[0] ?? 0) !== 0;
    if (mounted && captured < 0) captured = f;
    if (captured >= 0 && mounted) {
      rows.push({
        f, x: sim.px(), y: sim.py(), gv: sim.core.playerGroundVel(0), phase: t.phase[0] ?? 0, frame: t.treeFrame[0] ?? 0,
        camMin: sim.core.cameraMinXPos, camMax: sim.core.cameraMaxXPos, stage: t.revealStage,
      });
    }
    if (captured >= 0 && !mounted) break;
  }
  return { rows, table, captured };
}

const fmt = (r: Row): string => `f=${r.f} x=${r.x} y=${r.y} gv=${r.gv} phase=${r.phase} frame=${r.frame} cam=${r.camMin}/${r.camMax} stage=${r.stage}`;

for (const startX of [11300, 11400]) {
  test(`hollow tree from X=${startX} at speed 0x600: captured, camera locked at 11360, spiral position and frame follow the spec`, { skip: romSkip }, () => {
    const { rows, table, captured } = ride(startX);
    assert.ok(captured >= 0, 'Sonic was never captured running right at 0x600');
    const first = rows[0] as Row;
    assert.equal(first.camMin, 0x2c60, `camera min X at capture (${fmt(first)})`);
    assert.equal(first.camMax, 0x2c60, `camera max X at capture (${fmt(first)})`);
    let checked = 0;
    const bad: string[] = [];
    for (const r of rows) {
      const ph = r.phase >> 16; // parte inteira da fase
      if (ph <= 0) continue;
      checked += 1;
      const sin = getSine(((ph >> 1) & 0xff));
      const wantX = TREE_X + ((sin * 0x7000) >> 16);
      const wantY = TREE_Y + 0x90 - (ph >> 2);
      const wantFrame = table[Math.floor((ph >> 1) / 11)] as number;
      if (r.x !== wantX) bad.push(`x ${r.x} want ${wantX}: ${fmt(r)}`);
      if (r.y !== wantY) bad.push(`y ${r.y} want ${wantY}: ${fmt(r)}`);
      if (r.frame !== wantFrame) bad.push(`frame ${r.frame} want ${wantFrame}: ${fmt(r)}`);
      if (r.frame < 0x69 || r.frame > 0x77) bad.push(`frame outside $69..$77: ${fmt(r)}`);
      const locked = ph < 0x400;
      if (locked && (r.camMin !== 0x2c60 || r.camMax !== 0x2c60)) bad.push(`camera not locked while phase < $400: ${fmt(r)}`);
    }
    assert.ok(checked >= 40, `only ${checked} spiral frames checked`);
    assert.equal(bad.length, 0, `${bad.length} frames off the spec:\n  ${bad.slice(0, 8).join('\n  ')}`);
  });

  test(`hollow tree from X=${startX}: phase advances by groundVel << 8 each frame and groundVel stays constant while mounted`, { skip: romSkip }, () => {
    const { rows } = ride(startX);
    const bad: string[] = [];
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1] as Row;
      const b = rows[i] as Row;
      if (a.phase === 0) continue;
      // Fase 32 bits: soma ground_vel << 8 por quadro (spec, "Subida em espiral", passo 1).
      const step = b.phase - a.phase;
      if (step !== (b.gv << 8) && step !== (a.gv << 8)) bad.push(`phase step ${step} is neither ${a.gv << 8} nor ${b.gv << 8}: ${fmt(b)}`);
      // O objeto controla o jogador (bits 6 e 1 do controle por objeto): a física normal de chão não roda e
      // ground_vel só muda se a saída da árvore o mudar. Spec: "o jogador deixa de seguir a física normal".
      if (b.gv !== a.gv) bad.push(`groundVel changed ${a.gv} -> ${b.gv} while mounted: ${fmt(b)}`);
    }
    assert.equal(bad.length, 0, `${bad.length} violations:\n  ${bad.slice(0, 6).join('\n  ')}`);
  });
}

test('hollow tree: the reveal swaps all four chunk blocks (stage 4) before or when Sonic leaves the top, and camera limits return to normal', { skip: romSkip }, () => {
  const { sim } = approach(11400);
  const t = sim.objects.hollowTree;
  for (let f = 0; f < 400; f++) sim.step(PAD_RIGHT);
  assert.equal(t.revealStage, 4, `revealStage ${t.revealStage}`);
  assert.equal(sim.core.cameraMinXPos, 0x1300, `camera min X after the ride (${sim.core.cameraMinXPos})`);
  assert.equal(sim.core.cameraMaxXPos, 0x4000, `camera max X after the ride (${sim.core.cameraMaxXPos})`);
});
