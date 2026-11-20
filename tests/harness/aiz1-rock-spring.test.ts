// Pedra (id 5, subtype 0x21) sobre a mola amarela (id 7, subtype 3) em X=6528 e X=9792 da AIZ1.
// Dono: Engenheiro de Verificacao. Pedido do Desenvolvedor de Engine: Sonic chega pelo lado direito,
// ANDANDO (sem rolar), e toca a mola. Só roda com a ROM em /rom; só inteiros nas mensagens.
// A expectativa (a mola dispara com Sonic andando e sem rolar) vem do pedido do Engine, não de uma
// spec do original: se o original difere, o teste muda, não o código.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { loadAngelIslandAct1 } from '../../src/original/level.ts';
import { PAD_LEFT, STATUS_IN_AIR, STATUS_ROLLING } from '../../src/core/state/types.ts';
import { createFrameSim } from './aiz1-sim.ts';

function findRom(): Uint8Array | undefined {
  for (const c of [process.env.SONIC3_ROM_PATH, '/rom/Sonic & Knuckles + Sonic The Hedgehog 3 (USA).md']) {
    if (c === undefined || c === '') continue;
    try { if (statSync(c).size === 4 * 1024 * 1024) return new Uint8Array(readFileSync(c)); } catch { /* próximo */ }
  }
  return undefined;
}
const rom = findRom();
const romSkip = rom === undefined ? 'ROM not mounted: AIZ1 real tests run only with /rom (ADR-0018)' : false;

test('AIZ1 layout: rock id 5 (0x21) covers spring id 7 (3) at X=6528,Y=1060/1081 and X=9792,Y=864/888', { skip: romSkip }, () => {
  const level = loadAngelIslandAct1(rom as Uint8Array);
  const at = (id: number, x: number, y: number) => level.objects.filter((o) => o.id === id && o.x === x && o.y === y && o.subtype === (id === 5 ? 0x21 : 3));
  assert.equal(at(5, 6528, 1060).length, 1);
  assert.equal(at(7, 6528, 1081).length, 1);
  assert.equal(at(5, 9792, 864).length, 1);
  assert.equal(at(7, 9792, 888).length, 1);
});

// Spec docs/specs/objects/aiz-breakable-rock.md: subtype 0x21 tem nibble 1 (quebra por pouso rolando, não
// por corrida lateral) e a pedra é sólida em todas as faces; a mola para cima só dispara com os pés no topo
// (confirmado pelo Desenvolvedor de Engine, 2026-11-20). Logo, andando contra a pedra inteira pela direita
// a mola NÃO dispara, a pedra NÃO quebra e Sonic fica parado encostado nela. (Antes esta expectativa era a
// contrária, pedida pelo Engine por engano de leitura; invertida com a spec na mão, sem mudar hash nenhum.)
test('AIZ1 rock over spring at X=6528: walking in from the right does not fire the spring nor break the rock', { skip: romSkip }, () => {
  const level = loadAngelIslandAct1(rom as Uint8Array);
  const sim = createFrameSim(level, level.objects, 6700, 1000, level.cameraLimits);
  sim.core.setPlayerStatus(0, sim.core.playerStatus(0) | STATUS_IN_AIR);
  const before = sim.objects.springSfxCount;
  let rolled = -1;
  for (let f = 0; f < 400; f++) {
    sim.step(f < 60 ? 0 : PAD_LEFT);
    if ((sim.core.playerStatus(0) & STATUS_ROLLING) !== 0 && rolled < 0) rolled = f;
  }
  const rock = sim.objects.entries.find((e) => e.id === 5 && e.spawnX === 6528);
  const msg = `x=${sim.px()} y=${sim.py()} st=0x${sim.core.playerStatus(0).toString(16)} yv=${sim.core.playerYVel(0)}`;
  assert.equal(rolled, -1, `Sonic rolled at frame ${rolled} (${msg})`);
  assert.equal(sim.objects.springSfxCount, before, `the spring fired from the side (${msg})`);
  assert.equal(rock?.broken, false, `the rock broke from a walking approach (${msg})`);
  assert.ok(sim.px() >= 6528 + 35, `Sonic got inside the rock's solid box (${msg})`);
  assert.ok(sim.px() <= 6528 + 35 + 14, `Sonic did not reach the rock (${msg})`);
});
