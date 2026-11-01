# Arquitetura e Design da Engine (Núcleo)

| Campo | Valor |
|-------|-------|
| Dono | Desenvolvedor de Engine (`docs/team/roles/engine-developer.md`) |
| Tarefa | E1, E2, B-38 (`docs/KICKOFF.md:172`); B-40, B-42 (`docs/BACKLOG.md:69-72`) |
| Status | Em desenvolvimento (Física piloto e Colisão de Terreno implementadas) |
| Decisões que regem | ADR-0010, ADR-0016, ADR-0018, ADR-0019 (v2), ADR-0020, ADR-0021, ADR-0024 (`docs/DECISIONS.md`) |
| Especificações base | `docs/specs/RAM_MAP.md`, `docs/specs/player/*.md`, `docs/specs/level/collision.md`, `docs/specs/level/layout.md` |

## 1. Visão Geral e Princípios Fundamentais

O núcleo da engine (`src/core/`) é a unidade responsável pela simulação lógica determinística do Sonic 3 & Knuckles em TypeScript puro, concebida para rodar na web sem dependência de hardware específico ou emuladores (ADR-0013, ADR-0016).

Os quatro princípios arquiteturais obrigatórios são:

1. **Determinismo Estrito e Isolamento Aritmético (ADR-0019):**
   A física opera com ponto fixo de 32 bits idêntico ao Mega Drive. Todas as operações matemáticas de multiplicação (`*`), divisão (`/`), módulo (`%`), seno, cosseno e conversão de base são concentradas exclusivamente em `src/core/fixed/`. O restante da engine utiliza apenas operações bitwise ou os helpers do módulo fixo, garantindo paridade exata e ausência de divergências de arredondamento IEEE 754 de ponto flutuante.

2. **Alocação Zero no Laço do Quadro (ADR-0016):**
   Nenhum objeto, array ou closure é instanciado no caminho crítico de execução do quadro. Todas as estruturas de estado, vetores temporários e saídas de cálculo (como `CollisionResult`) são alocadas durante a inicialização e reutilizadas por mutação direta.

3. **Compatibilidade com o Mapa de RAM Original (ADR-0018, ADR-0019):**
   O estado mutável da simulação é mantido em typed arrays (`CoreState`) espelhando fielmente os offsets, larguras e sinais definidos em `docs/specs/RAM_MAP.md`. A serialização do estado para verificação por replay e hash SHA-256 é realizada em little-endian.

4. **Desenvolvimento em Sala Limpa (ADR-0010):**
   A implementação é construída integralmente a partir das especificações de comportamento em `docs/specs/`, sem contato com a disassembly original ou código da Sega.

---

## 2. Subsistema de Ponto Fixo (`src/core/fixed/`)

O módulo `src/core/fixed/` fornece as primitivas matemáticas determinísticas de 32 bits:

- **Posição (16.16):** 32 bits com sinal. A parte inteira ocupa os 16 bits superiores (bits 16..31) e a parte fracionária ocupa os 16 bits inferiores (bits 0..15). A resolução efetiva no jogo original é de 1/256 px (8 bits fracionários úteis nos bits 8..15).
- **Velocidade (8.8):** 16 bits com sinal. A parte inteira ocupa os 8 bits superiores e a parte fracionária ocupa os 8 bits inferiores.
- **Integração de Velocidade em Posição:** `speedToPositionDelta(vel)` desloca a velocidade 8.8 para a esquerda em 8 bits (`vel << 8`), alinhando-a diretamente ao formato 16.16 para adição com `add32`.
- **Aritmética com Overflow Controlado:**
  - `add16`, `sub16`, `wrap16`, `wrapU16`: manipulação de palavras de 16 bits com overflow idêntico ao registrador do 68000.
  - `add32`, `sub32`, `wrap32`, `wrapU32`: operações de 32 bits com estouro em complemento de dois.
  - `mulSigned16(a, b)`: multiplicação inteira com sinal via `Math.imul(a, b)`.
  - `shiftRightArithmetic(v, n)`: deslocamento aritmético preservando o sinal (`v >> n`).
- **Trigonometria Discreta:**
  - `getSine(angle)` e `getCosine(angle)`: tabela de lookup estática de 256 entradas (0..255 representando 360 graus), fornecendo valores de seno e cosseno em ponto fixo 8.8.

---

## 3. Estado Central da Simulação (`src/core/state/`)

A classe `CoreState` (`src/core/state/core-state.ts`) encapsula o estado global e os slots de personagens em um `ArrayBuffer` contíguo pré-alocado de 256 bytes:

- **Offsets Globais:**
  - `levelFrameCounter`: contador de quadros decorridos no nível (16 bits).
  - `rngSeed`: semente do gerador de números pseudoaleatórios (32 bits).
  - `gameMode`, `reverseGravityFlag`: controle global da simulação.
  - `maxSpeed`, `acceleration`, `deceleration`: constantes de movimento vigentes (alteradas por tênis de velocidade, estado subaquático, etc.).
  - `cameraXPos`, `cameraYPos`, limites de rolagem `cameraMinX/MaxX`, `cameraMinY/MaxY`.
- **Slots de Jogador (Player 1 e Player 2):**
  - Cada slot ocupa um bloco fixo mapeado da SST (Object Status Table):
    - `xPos`, `yPos`: coordenadas mundiais em ponto fixo 16.16.
    - `xVel`, `yVel`: velocidades inerciais cartesianas em 8.8.
    - `groundVel`: velocidade tangencial ao solo em 8.8.
    - `angle`: orientação angular na superfície (0..255).
    - `status`, `statusSecondary`: flags de estado (no ar, rolando, empurrando, virado à esquerda, invencibilidade, escudos).
    - `routine`, `airLeft`, `jumping`, `spinDashFlag`, etc.
- **Serialização Determinística:**
  - `state.snapshot()`: retorna a visão `Uint8Array` sobre o buffer preexistente (zero alocações) para alimentar o oráculo de hash SHA-256 do replay.

---

## 4. Física do Jogador (`src/core/player/`)

Implementada conforme as especificações em `docs/specs/player/`:

1. **Integração de Posição e Gravidade (`move-sprite.ts`):**
   - `moveSprite(state, slot)`: avança `xPos` e `yPos` com base em `xVel` e `yVel` usando `speedToPositionDelta`.
   - `moveSpriteTestGravity(state, slot)`: integra posição e aplica aceleração da gravidade (`0x38` no ar, `0x10` subaquático) sobre `yVel`, respeitando o limite terminal de `0x0fc0` e a flag de gravidade invertida (`reverseGravityFlag`).

2. **Resistência e Desaceleração de Rampa (`slope-resist.ts`):**
   - `playerSlopeResist(state, slot)`: calcula a força de resistência tangencial em rampas (`slope_resist = (sin(angle) * 0x20) >> 8`) e ajusta `groundVel`.
   - `playerRollRepel(state, slot)`: repulsão acelerada durante rolagem em aclives/declives (`0x50` subindo, `0x14` descendo).
   - `playerSlopeRepel(state, slot)`: descolamento de paredes ou teto caso a velocidade tangencial seja insuficiente para manter a aderência na superfície.

3. **Controle Terrestre e Rolagem (`ground-movement.ts`):**
   - `sonicMove(state, slot)`: processamento dos inputs direcionais (esquerda/direita), aceleração progressiva, desaceleração por atrito, manobra de derrapagem (*skid*) ao inverter a marcha em alta velocidade, e início de rolagem manual (*roll*). Preserva velocidades que ultrapassam `maxSpeed` quando não há aceleração intencional contrária.

---

## 5. Colisão com Terreno (`src/core/collision/`)

Implementada estritamente segundo `docs/specs/level/collision.md` e `docs/specs/level/layout.md`:

### 5.1 Hierarquia de Dados de Terreno
- **Layout (Malha de Chunks):** Matriz 2D de identificadores de chunks de 128x128 pixels (`LevelLayout`).
- **Chunks (128x128 pixels):** Cada chunk é composto por uma matriz de 8x8 blocos de 16x16 pixels (total de 64 blocos). Cada entrada é uma palavra de 16 bits contendo:
  - Bits 0..9: `block_id` (índice na tabela de blocos 16x16).
  - Bit 10: `BLOCK_H_FLIP` (espelhamento horizontal).
  - Bit 11: `BLOCK_V_FLIP` (espelhamento vertical).
  - Bit 12: `BLOCK_SOLID_PRIMARY` (sólido no caminho primário).
  - Bit 13: `BLOCK_SOLID_SECONDARY` (sólido no caminho secundário).
- **Tabela de Índices de Formato (`solidIndexPrimary` e `solidIndexSecondary`):** Associa cada `block_id` a um `shape_id` de colisão (0 a 255).
- **Mapas de Altura (`HeightMaps` e `HeightMapsRot`):** Matrizes de 256 formatos x 16 colunas/linhas (4096 bytes cada).
- **Tabela de Ângulos (`AngleArray`):** 256 bytes indicando a inclinação angular de cada formato.

### 5.2 Consulta e Detecção de Superfícies
- **`findFloor(x, y, path, layout, chunks, collision, out)`:**
  1. Converte a coordenada global `(X, Y)` no chunk correspondente (`X >> 7`, `Y >> 7`).
  2. Extrai o bloco de 16x16 dentro do chunk (`(X & 0x70) >> 4`, `(Y & 0x70) >> 4`).
  3. Avalia os bits de solidez para o caminho selecionado (`primary` ou `secondary`).
  4. Obtém o `shape_id` e consulta o ângulo em `AngleArray`, ajustando por espelhamento H e V:
     - H-Flip: `angle = wrapU8(-angle)`.
     - V-Flip: `angle = wrapU8(-angle - 0x40)`.
  5. Consulta a altura da coluna em `HeightMaps` (`(shape_id << 4) | col`).
  6. Calcula a distância vertical até a superfície dentro da janela de 32 pixels:
     `surfaceY = 31 - height`, `dist = surfaceY - yInBlock`.
  7. Grava o resultado no objeto mutável `out: CollisionResult`, garantindo zero alocação no quadro.
- **`findWall(x, y, path, layout, chunks, collision, out)`:**
  Opera de forma análoga usando `HeightMapsRot` indexado pela linha `yInBlock` para calcular a distância lateral até paredes verticais.

---

## 6. Laço do Quadro e Integração com Determinismo (E2)

O avanço da simulação ocorre através de passos discretos de quadro sem acoplamento a relógios externos (`tools/harness/determinism.ts`):

```
       +------------------------------------+
       |          Controlador / Replay      |
       |         (Botões do Quadro N)       |
       +-----------------+------------------+
                         |
                         v
       +-----------------+------------------+
       |             CoreState              |
       |  Atualiza inputs lógicos e timers  |
       +-----------------+------------------+
                         |
                         v
       +-----------------+------------------+
       |           Física e Colisão         |
       |   - sonicMove (aceleração/atrito)  |
       |   - moveSprite (integração X/Y)    |
       |   - findFloor / findWall           |
       |   - playerSlopeResist (rampas)     |
       +-----------------+------------------+
                         |
                         v
       +-----------------+------------------+
       |        Snapshot & SHA-256          |
       |    Validação no Replay Harness     |
       +------------------------------------+
```

O harness de verificação alimenta um array de entradas (`inputs: Uint16Array`) e extrai o hash SHA-256 de `state.snapshot()` após cada quadro, assegurando equivalência bit a bit rigorosa e reprodutibilidade perfeita.
