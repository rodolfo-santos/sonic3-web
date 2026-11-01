# Status do Núcleo da Engine

| Campo | Valor |
|-------|-------|
| Dono | Desenvolvedor de Engine (`docs/team/roles/engine-developer.md`) |
| Atualização | 2026-10-25 |
| Repositório | `/Users/rodolfo/sonic3-web` |
| Tarefas Ativas | E1, E2, B-38 (Física do Jogador); D3 (c) (Colisão de Terreno) |

## 1. Unidades Implementadas e Cobertura de Testes

| Subsistema | Módulo / Arquivo | Especificação Base | Testes Unitários | Status |
|------------|------------------|--------------------|------------------|--------|
| **Ponto Fixo 32-bit** | `src/core/fixed/fixed.ts` | ADR-0019 (v2) | `fixed.test.ts` (76 testes) | **Concluído e Verificado** |
| **Determinismo Sintético** | `src/core/fixed/determinism.test.ts` | ADR-0021 (Harness V4) | 2 testes de replay (600 quadros) | **Concluído e Verificado** |
| **Estado em TypedArrays** | `src/core/state/core-state.ts`, `schema.ts` | `docs/specs/RAM_MAP.md` | `core-state.test.ts` (4 testes) | **Concluído e Verificado** |
| **Contratos de Quadro** | `src/core/frame/input.ts`, `scene.ts` | ADR-0024, `docs/platform/ARCHITECTURE.md` | `input.test.ts` (29 testes) | **Concluído e Verificado** |
| **Movimento e Gravidade** | `src/core/player/move-sprite.ts` | `docs/specs/player/move-sprite.md` | `move-sprite.test.ts` (10 testes) | **Concluído e Verificado** |
| **Resistência de Rampas** | `src/core/player/slope-resist.ts` | `docs/specs/player/slope-resist.md` | `slope-resist.test.ts` (9 testes) | **Concluído e Verificado** |
| **Controle Terrestre** | `src/core/player/ground-movement.ts` | `docs/specs/player/sonic-move.md` | `ground-movement.test.ts` (11 testes) | **Concluído e Verificado** |
| **Colisão de Terreno** | `src/core/collision/find-floor.ts`, `find-wall.ts`, `types.ts` | `docs/specs/level/collision.md`, `layout.md` | `collision.test.ts` (10 testes) | **Concluído e Verificado** |

Total acumulado no núcleo (`src/core/`): **149 testes unitários aprovados com 100% de sucesso**.

---

## 2. Níveis de Verificação da ADR-0021

- **Nível 1 (Testes Unitários de Casos de Borda):** Aprovado.
  - Vetores formais CL-1 a CL-5 de `docs/specs/level/collision.md` validados.
  - Casos de borda de espelhamento horizontal (H-flip) e vertical (V-flip) validados.
  - Segregação de caminhos primário e secundário de solidez validada.
  - Aritmética de complemento de dois e saturação/overflow em 16 e 32 bits testada exaustivamente.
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
