# Status do Núcleo da Engine

| Campo | Valor |
|-------|-------|
| Dono | Desenvolvedor de Engine (`docs/team/roles/engine-developer.md`) |
| Atualização | 2026-11-08 |
| Repositório | `/Users/rodolfo/sonic3-web` |
| Tarefas Ativas | E1, E2, B-38 (Física do Jogador); D3 (c) e D3 (e) (Colisão, Câmera e Objetos da Fase) |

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
| **Modos, Sensores, Animação e Câmera** | `src/core/player/modes.ts` | `docs/specs/player/modes.md`, `collision.md`, `sprites.md`, `camera.md` | `modes.test.ts` (31 testes) | **Concluído e Verificado** |
| **Colisão de Terreno** | `src/core/collision/find-floor.ts`, `find-wall.ts`, `types.ts` | `docs/specs/level/collision.md`, `layout.md` | `collision.test.ts` (11 testes) | **Concluído e Verificado** |
| **Anéis e Objetos Dinâmicos** | `src/core/objects/rings.ts`, `index.ts` | `docs/specs/level/objects.md`, `rings-art.md` | `rings.test.ts` (7 testes) | **Concluído e Verificado** |
| **Tiles Animados da Fase** | `src/original/animated-tiles.ts` | `docs/specs/level/animated-tiles.md` | `animated-tiles.test.ts` (6 testes) | **Concluído e Verificado** |

Total acumulado em `src/core/`: **106 testes unitários aprovados com 100% de sucesso** (229 testes no repositório completo).

---

## 2. Níveis de Verificação da ADR-0021

- **Nível 1 (Testes Unitários de Casos de Borda):** Aprovado.
  - Vetores formais CL-1 a CL-7 de `docs/specs/level/collision.md`, PL-COL-01 a PL-COL-10 de `docs/specs/player/collision.md`, SP-5 (`Sonic_Ani_Slope`) de `docs/specs/player/sprites.md`, OBJ-1 a OBJ-5 de `docs/specs/level/objects.md`, CAM-1 a CAM-5 de `docs/specs/level/camera.md` e AT-1 a AT-5 de `docs/specs/level/animated-tiles.md` validados.
  - Tiles animados da palmeira da AIZ1 (`ArtUnc_AniAIZ1_0`, `AnimateTiles_AIZ1`, `AniPLC_AIZ1`): descompactação 4bpp planar para 1bpp, máquina de estados dos Scripts 1 (181 quadros) e 2 (74 quadros), e substituição contínua e sem sobreposição dos tiles 742 a 765 (`$02E6..$02FD`, VRAM `$5CC0..$5FFF`).
  - Invariantes físicos de colisão e anti-tunneling com paredes no solo e no ar validados (Invariantes 1 a 4 em `modes.test.ts`): corrida para direita a 1, 4, 8, 12 px/quadro com parada firme na borda e `STATUS_PUSHING`, corrida para esquerda a -1, -4, -8, -12 px/quadro, impacto no ar contra parede anulando velocidade horizontal, e queda vertical em quinas evitando enganche/penetração.
  - Avaliação autêntica do 1º bloco (`dist = 15 - (h + (Y & 0x0F))`) e sub-rotina dedicada do 2º bloco (extensão `+16` e regressão `-16` com preservação de ângulo sentinela/1º bloco).
  - Rastreamento nos 4 quadrantes cardeais (`Player_AnglePos`, `Player_WalkVertR`, `Player_WalkCeiling`, `Player_WalkVertL`), filtro de ângulo ímpar e degrau de $45^\circ$ (`Player_Angle`), aderência dinâmica (`max_snap = min(14, V + 4)`), aterrissagem (`Sonic_CheckFloor`), impacto no teto (`Player_HitCeiling`), sensor preditivo de parede (`CalcRoomInFront` / `Sonic_Move`) e cálculo puro de banco angular (`computeSonicSlopeAnimation`).
  - Gerenciador de anéis e objetos (`Load_Rings`, `Test_Ring_Collisions`, `Load_Sprites`): janela deslizante de anéis `[Camera_X_pos - 8, Camera_X_pos + 0x150]`, coleta em caixa $16 \times 16$ incrementando `ringCount`, tabela de consumo de brilho de 4 passos $\times$ 6 quadros = 24 quadros, atração magnética $128 \times 128$ (`Status_LtngShield`) e janela de objetos `[Camera_X_pos - 0x80, Camera_X_pos + 0x280]` com persistência bit 7 em `Object_respawn_table`.
  - Câmera e limites dinâmicos de fase (`MoveCameraX`, `MoveCameraY`, `updateAIZ1CameraBounds`): posicionamento instantâneo de spawn/reset em `initPlayerState`, janela morta horizontal de 16 px `[144..160)` com passo saturado em 24 px/quadro e suporte a atraso de histórico `Pos_table` via `hScrollFrameOffset`, janela morta aérea vertical de 64 px (`±32` px) com compensação de rolagem (-5 px) e avanço de 24 px/quadro, amortecimento suave de solo de 6 px/quadro e rápido de 24 px/quadro (`ground_vel >= $0800`), e tabela de redimensionamento dinâmico de Y da AIZ1 (`AIZ1_Resize`) nos 6 setores de fase.
- **Nível 2 (Determinismo e Replay Interno):** Aprovado.
  - Replays executados com o harness sintético de `tools/harness/determinism.ts` geram hashes SHA-256 idênticos a cada quadro.
  - Injeção de divergência no quadro $N$ é detectada com exatidão no quadro $N$.
  - Método `.snapshot()` de `CoreState` não gera alocação de heap por quadro (ADR-0016).
- **Nível 3 (Lockstep contra Emulador de Referência com a ROM do Usuário):** Pendente.
  - Aguarda o carregador de ROM no navegador (W4) e o harness de lockstep com o emulador de referência.

---

## 3. Próximos Passos
1. Avançar na cadeia de áudio (`AudioWorklet` / W4) com sintetizador FM e DAC para efeitos sonoros e música de Angel Island.
2. Preparar o serviço de oráculo de emulação para testes lockstep contra emulador de referência (V5/V6).
3. Conectar objetos dinâmicos restantes de AIZ1 (molas, espinhos e monitores) ao loop interativo do jogador.
