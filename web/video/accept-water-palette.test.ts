// Aceite escrito pelo Engenheiro de Verificacao (2026-11-20): água da AIZ1 como troca de paleta por linha
// de tela, conforme docs/specs/level/aiz1-water-palette-split.md. Substitui o aceite de "prioridade de
// plano", que partia da hipótese (c) de aiz1-water-level.md e foi refutada por essa spec (a troca de CRAM
// vale para todos os planos e sprites). Fica em web/ por causa da regra tests-not-to-web (ADR-0019).
// Quem implementa o jogo não edita este arquivo. Nenhum hash é gravado.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WATER_NO_SPLIT, mergeWaterPalette, waterSplit } from './water-palette.ts';

// Tabela da spec, "O que vem de cada linha de paleta": cores que PASSAM a vir da paleta da água.
const SPEC_SWAPPED = new Set<number>();
for (const [lo, hi] of [[1, 15], [17, 31], [33, 44], [49, 54]] as const) for (let i = lo; i <= hi; i++) SPEC_SWAPPED.add(i);
// Cores que ficam iguais: 0, 16, 32, 45 a 48, 55 a 63 (16 cores).
const SPEC_KEPT = [0, 16, 32, 45, 46, 47, 48, ...Array.from({ length: 9 }, (_, i) => 55 + i)];

test('water: exactly 48 colours are swapped and the 16 listed by the spec are kept', () => {
  assert.equal(SPEC_SWAPPED.size, 48);
  assert.equal(SPEC_KEPT.length, 16);
  const normal = Uint16Array.from({ length: 64 }, (_, i) => 0x0100 + i * 2);
  const water = Uint16Array.from({ length: 64 }, (_, i) => 0x0e00 + i * 2);
  const out = new Uint16Array(64);
  mergeWaterPalette(normal, water, out, false);
  const swapped = [];
  for (let i = 0; i < 64; i++) if (out[i] === water[i]) swapped.push(i);
  assert.equal(swapped.length, 48, `swapped ${swapped.length} colours`);
  assert.deepEqual(swapped, [...SPEC_SWAPPED].sort((a, b) => a - b));
  for (const k of SPEC_KEPT) assert.equal(out[k], normal[k], `colour ${k} must stay the normal one`);
});

test('water: swap line is (water level - camera Y) + 1; none from counter 223 up (0xDF)', () => {
  // [dedução da spec, "primeira linha submersa = contador + 1", pendente de confirmação no hardware.md]
  const cases: ReadonlyArray<readonly [number, number, number]> = [
    [700, 500, 201],
    [600, 500, 101],
    [1000, 999, 2],
    [722, 500, 223], // contador 222 = 0xDE: ainda troca
  ];
  for (const [level, cam, line] of cases) {
    const s = waterSplit(level, cam);
    assert.equal(s.fullScreen, false);
    assert.equal(s.line, line, `level ${level} camY ${cam}`);
  }
  for (const [level, cam] of [[723, 500], [900, 500], [1284, 1000]] as const) {
    const s = waterSplit(level, cam);
    assert.equal(s.line, WATER_NO_SPLIT, `level ${level} camY ${cam}: counter ${level - cam} must give no split`);
    assert.equal(s.fullScreen, false);
  }
});

test('water: full screen when water level - camera Y <= 0, and then all 64 colours come from the water palette', () => {
  for (const [level, cam] of [[400, 500], [500, 500], [1284, 1300]] as const) {
    const s = waterSplit(level, cam);
    assert.equal(s.fullScreen, true, `level ${level} camY ${cam}`);
    assert.equal(s.line, WATER_NO_SPLIT);
  }
  assert.equal(waterSplit(501, 500).fullScreen, false);
  const normal = Uint16Array.from({ length: 64 }, (_, i) => 0x0100 + i * 2);
  const water = Uint16Array.from({ length: 64 }, (_, i) => 0x0e00 + i * 2);
  const out = new Uint16Array(64);
  mergeWaterPalette(normal, water, out, true);
  assert.deepEqual([...out], [...water]);
});
