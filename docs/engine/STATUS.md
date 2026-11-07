# Status do Núcleo da Engine

| Campo | Valor |
|-------|-------|
| Dono | Desenvolvedor de Engine (`docs/team/roles/engine-developer.md`) |
| Atualização | 2026-11-07 |
| Repositório | `/Users/rodolfo/sonic3-web` |
| Tarefas Ativas | E1, E2, B-38 (Física do Jogador); D3 (c) e D3 (e) (Colisão de Terreno e Sensores Duplos do Jogador) |

## 1. Unidades Implementadas e Cobertura de Testes

| Subsistema | Módulo / Arquivo | Especificação Base | Testes Unitários | Status |
|------------|------------------|--------------------|------------------|--------|
| **Ponto Fixo 32-bit** | `src/core/fixed/fixed.ts` | ADR-0019 (v2) | `fixed.test.ts` (11 testes) | **Concluído e Verificado** |
| **Determinismo Sintético** | `src/core/fixed/determinism.test.ts` | ADR-0021 (Harness V4) | 2 testes de replay (600 quadros) | **Concluído e Verificado** |
| **Estado em TypedArrays** | `src/core/state/core-state.ts`, `schema.ts` | `docs/specs/RAM_MAP.md` | `core-state.test.ts` (5 testes) | **Concluído e Verificado** |
| **Contratos de Quadro** | `src/core/frame/input.ts`, `scene.ts` | ADR-0024, `docs/platform/ARCHITECTURE.md` | `input.test.ts` (2 testes) | **Concluído e Verificado** |
| **Movimento e Gravidade** | `src/core/player/move-sprite.ts` | `docs/specs/player/move-sprite.md` | `move-sprite.test.ts` (6 testes) | **Concluído e Verificado** |
| **Resistência de Rampas** | `src/core/player/slope-resist.ts` | `docs/specs/player/slope-resist.md` | `slope-resist.test.ts` (9 testes) | **Concluído e Verificado** |
| **Controle Terrestre** | `src/core/player/ground-movement.ts` | `docs/specs/player/sonic-move.md` | `ground-movement.test.ts` (12 testes) | **Concluído e Verificado** |
| **Pulo e Controle Aéreo** | `src/core/player/jump.ts` | `docs/specs/player/jump.md` | `jump.test.ts` (12 testes) | **Concluído e Verificado** |
| **Modos e Sensores do Jogador** | `src/core/player/modes.ts` | `docs/specs/player/modes.md`, `collision.md` | `modes.test.ts` (17 testes) | **Concluído e Verificado** |
| **Colisão de Terreno** | `src/core/collision/find-floor.ts`, `find-wall.ts`, `types.ts` | `docs/specs/level/collision.md`, `layout.md` | `collision.test.ts` (11 testes) | **Concluído e Verificado** |

Total acumulado em `src/core/`: **86 testes unitários aprovados com 100% de sucesso**.

---

## 2. Níveis de Verificação da ADR-0021

- **Nível 1 (Testes Unitários de Casos de Borda):** Aprovado.
  - Vetores formais CL-1 a CL-7 de `docs/specs/level/collision.md` e PL-COL-01 a PL-COL-10 de `docs/specs/player/collision.md` validados.
  - Avaliação autêntica do 1º bloco (`dist = 15 - (h + (Y & 0x0F))`) e sub-rotina dedicada do 2º bloco (extensão `+16` e regressão `-16` com preservação de ângulo sentinela/1º bloco).
  - Rastreamento nos 4 quadrantes cardeais (`Player_AnglePos`, `Player_WalkVertR`, `Player_WalkCeiling`, `Player_WalkVertL`), filtro de ângulo ímpar e degrau de $45^\circ$ (`Player_Angle`), aderência dinâmica (`max_snap = min(14, V + 4)`), aterrissagem (`Sonic_CheckFloor`), impacto no teto (`Player_HitCeiling`) e sensor preditivo de parede (`CalcRoomInFront` / `Sonic_Move`).
- **Nível 2 (Determinismo e Replay Interno):** Aprovado.
  - Replays executados com o harness sintético de `tools/harness/determinism.ts` geram hashes SHA-256 idênticos a cada quadro.
  - Injeção de divergência no quadro $N$ é detectada com exatidão no quadro $N$.
  - Método `.snapshot()` de `CoreState` não gera alocação de heap por quadro (ADR-0016).
- **Nível 3 (Lockstep contra Emulador de Referência com a ROM do Usuário):** Pendente.
  - Aguarda o carregador de ROM no navegador (W4) e o harness de lockstep com o emulador de referência.

---

## 3. Próximos Passos
1. Conectar a detecção de colisão de terreno (`findFloor` e `findWall`) ao ciclo principal do jogador (`sonicMove`, `modes.md`).
2. Integrar suporte a sensores duplos dos pés (sensor esquerdo e sensor direito) para alinhamento angular de superfície.
3. Implementar a rotina de pulo (`docs/specs/player/jump.md`).
