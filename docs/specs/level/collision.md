# Sistema de colisão de terreno: `LoadSolids`, `SolidIndexes`, `AngleArray`, `HeightMaps`, `FindFloor`, `FindWall`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (c) (`docs/KICKOFF.md:170`, `docs/specs/INDEX.md:291`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 |
| Autor e data | Analista de Disassembly, 2026-10-19 |
| Subsistema | fase (colisão de terreno, superfícies e paredes) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Especificar o modelo de colisão de terreno do Sonic 3 & Knuckles:
1. `LoadSolids`: configura os ponteiros de colisão primária (`Primary_collision_addr`) e secundária
   (`Secondary_collision_addr`) para a fase atual a partir da tabela `SolidIndexes`.
2. Estrutura dos mapas de altura verticais (`HeightMaps`) e horizontais (`HeightMapsRot`) e da tabela
   de ângulos (`AngleArray`).
3. Algoritmo de consulta e cálculo de distância até a superfície e ângulo em `FindFloor` e `FindWall`.

## Fontes da disassembly

- `sonic3k.asm:9575-9601@73de97c` — `LoadSolids` no S3&K.
- `sonic3k.asm:200439-200540@73de97c` — `AngleArray`, `HeightMaps`, `HeightMapsRot`, `SolidIndexes` no S3&K.
- `sonic3k.asm:19151-19218@73de97c` — `Find_Tile_FG`, `Find_Tile_BG`, `ChunkAddrArray`.
- `sonic3k.asm:19223-19401@73de97c` — `FindFloor` (e sub-rotinas internas de colisão de piso).
- `sonic3k.asm:19509-19709@73de97c` — `FindWall` (e sub-rotinas internas de colisão de parede).
- `s3.asm:7347-7360@73de97c` — `LoadSolids` no Sonic 3 sozinho.
- `s3.asm:117403-117440@73de97c` — tabelas de colisão no Sonic 3 sozinho.
- Data de acesso: 2026-10-19.

## Entradas

- `Current_zone_and_act` (`$FFFE10`, 16 bits): zona e ato da fase.
- Coordenadas do sensor em pixels inteiros: coordenada horizontal X e vertical Y.
- Sensor ativo no objeto do jogador:
  - `top_solid_bit` (`$FFB042`, 8 bits): bit testado para colisão de topo (`$0C` para primária, `$0D` para secundária).
  - `lrb_solid_bit` (`$FFB043`, 8 bits): bit testado para colisão lateral/inferior.
- Tabela `SolidIndexes` na ROM (`sonic3k.asm:200455@73de97c`).

## Saídas e efeitos

- `Primary_collision_addr` (`$FFF7B4`, 32 bits): ponteiro para o mapa de colisão do caminho 1 da fase.
- `Secondary_collision_addr` (`$FFF7B8`, 32 bits): ponteiro para o mapa de colisão do caminho 2 da fase.
- `Collision_addr` (`$FFF796`, 32 bits): aponta para o mapa ativo selecionado pelo jogador (`Primary_collision_addr` ou `Secondary_collision_addr`).
- Em `FindFloor` e `FindWall`:
  - Distância com sinal até a superfície mais próxima: valor positivo se estiver no ar (espaço livre até o chão), zero se estiver exatamente sobre a superfície, ou valor negativo se estiver penetrando no terreno sólido.
  - Ângulo da superfície (`Primary_Angle` em `$FFF768` ou `Secondary_Angle` em `$FFF769`): atualizado com a inclinação exata da rampa (0 a 255).

## Estrutura das tabelas de colisão

### 1. Tabela de índices de solidez (`SolidIndexes`, `sonic3k.asm:200455@73de97c`)

Cada entrada na tabela possui 4 bytes (um ponteiro de 32 bits para a tabela de blocos de colisão da fase).
- Na Angel Island Ato 1 e Ato 2: aponta para a tabela binária `Solid_AIZ1 + 1` e `Solid_AIZ2 + 1`.
- A tabela de cada fase associa o índice do bloco de 16x16 pixels ao índice do formato de colisão (0 a 255):
  - A primeira metade (`$600` bytes = 1536 entradas) contém os índices de formato para o caminho primário (`Primary_collision_addr`).
  - A segunda metade (deslocamento `+$600` bytes) contém os índices de formato para o caminho secundário (`Secondary_collision_addr`).
  - O valor `0` indica que o bloco é completamente oco/passável sem colisão.

### 2. Tabela de ângulos (`AngleArray`, `sonic3k.asm:200439@73de97c`)

Tabela de 256 bytes na ROM:
- Indexada diretamente pelo índice do formato de colisão (0 a 255).
- Cada byte representa a inclinação da superfície em convenção de 256 graus:
  - `$00`: piso plano horizontal.
  - `$01`..`$3F`: rampa inclinada subindo para a esquerda / descendo para a direita.
  - `$40`: parede vertical esquerda ($90^\circ$).
  - `$80`: teto plano horizontal ($180^\circ$).
  - `$C0`: parede vertical direita ($270^\circ$).
  - `$E0`..`$FF`: rampa inclinada descendo para a esquerda / subindo para a direita.

### 3. Tabela de mapas de altura vertical (`HeightMaps`, `sonic3k.asm:200442@73de97c`)

- Matriz de 256 formatos de colisão x 16 colunas de pixel por bloco de 16x16 (total de 4096 bytes).
- Para cada formato, os 16 bytes consecutivos representam a altura sólida da coluna $x$ (de 0 a 15) medida a partir da base do bloco de 16x16:
  - `0`: coluna vazia (sem terreno).
  - `1` a `15`: terreno sólido cobrindo de 1 a 15 pixels a partir da base do bloco.
  - `16` (`$10`): coluna 100% sólida (16 pixels de altura preenchida).
  - Valores negativos (`$F0`..`$FF`): indicam blocos suspensos ou invertidos onde a solidez começa no teto do bloco e desce.

### 4. Tabela de mapas de altura horizontal para paredes (`HeightMapsRot`, `sonic3k.asm:200445@73de97c`)

- Equivalente rotacionado em $90^\circ$ de `HeightMaps` (4096 bytes).
- Usado por `FindWall`: para cada linha $y$ (de 0 a 15) dentro do bloco de 16x16, indica a profundidade horizontal sólida da parede a partir da borda lateral do bloco.

## Algoritmo

### 1. `LoadSolids` (`sonic3k.asm:9575-9601@73de97c`)

1. Ler `Current_zone_and_act` e calcular o deslocamento na tabela `SolidIndexes`:
   - calcular o índice rotacionando o byte inferior de `Current_zone_and_act` 1 bit à direita, deslocando a palavra 5 bits à direita e multiplicando por 4.
2. Ler o ponteiro de 32 bits em `SolidIndexes[offset]`.
3. Gravar esse ponteiro em `Primary_collision_addr` (`$FFF7B4`).
4. Somar `$0600` (1536 bytes) ao ponteiro e gravar em `Secondary_collision_addr` (`$FFF7B8`).
5. Definir `Collision_addr` apontando inicialmente para `Primary_collision_addr`.

### 2. Localização do bloco na malha (`Find_Tile_FG`, `sonic3k.asm:19177-19200@73de97c`)

Dadas as coordenadas globais de um sensor de colisão `(X, Y)`:
1. Calcular a linha de chunks do layout: `row = (Y >> 5) & Layout_row_index_mask`.
2. Ler o endereço da linha do layout em `Level_layout_main[row]`.
3. Calcular a coluna de chunks: `chunk_col = X >> 7` (divisão por 128).
4. Ler o byte do identificador de chunk `chunk_id = Layout[row][chunk_col]`.
5. Obter o endereço base do chunk em `RAM_start`: `chunk_addr = RAM_start + (chunk_id * 128)`.
6. Determinar as coordenadas do bloco 16x16 dentro do chunk:
   - `block_col = (X & $70) >> 4` (coluna 0 a 7).
   - `block_row = (Y & $70) >> 4` (linha 0 a 7).
   - `block_offset = (block_row * 16) + (block_col * 2)` (índice da palavra dentro dos 128 bytes do chunk).
7. Ler a palavra de 16 bits do descritor de bloco no chunk (`block_desc = chunk_addr[block_offset]`).

### 3. Avaliação de solidez e cálculo de altura (`FindFloor`, `sonic3k.asm:19223-19326@73de97c`)

1. Extrair o índice do bloco de 16x16: `block_id = block_desc & $03FF`.
2. Se `block_id == 0`: o bloco é passável (altura livre = 16 pixels).
3. Testar o bit de solidez do sensor (`top_solid_bit`):
   - Se o bit testado (bit 12 para primário ou bit 13 para secundário) for zero: bloco não sólido para este caminho.
4. Ler o identificador de formato de colisão na tabela ativa:
   - `shape_id = Collision_addr[block_id]`.
   - Se `shape_id == 0`: não há colisão.
5. Obter o ângulo do formato: `angle = AngleArray[shape_id]`.
   - Se o bloco tiver espelhamento horizontal (bit 10 de `block_desc` = 1): inverter o ângulo (`angle = -angle`).
   - Se o bloco tiver espelhamento vertical (bit 11 de `block_desc` = 1): espelhar verticalmente (`angle = -angle - $40`).
   - Gravar o ângulo resultante em `Primary_Angle` ou `Secondary_Angle`.
6. Obter a coluna de pixel $x$ dentro do bloco 16x16:
   - `col = X & $0F`. Se espelhado horizontalmente, inverter `col = 15 - col`.
7. Ler a altura sólida da coluna em `HeightMaps`: `height = HeightMaps[(shape_id * 16) + col]`.
   - Se espelhado verticalmente, inverter o sinal de `height`.
8. Calcular a distância do sensor até o piso sólido:
   - Obter o pixel vertical $y$ dentro do bloco: `row_px = Y & $0F`.
   - `dist = 15 - (height + row_px)`.
   - Se `dist > 0`: o sensor está no ar a `dist` pixels do solo.
   - Se `dist == 0`: o sensor está alinhado com a superfície.
   - Se `dist < 0`: o sensor penetrou no terreno por `|dist|` pixels.

### 4. Avaliação de paredes (`FindWall`, `sonic3k.asm:19509-19634@73de97c`)

Segue a mesma decodificação do bloco, porém utiliza a linha $y$ dentro do bloco (`row_px = Y & $0F`) para indexar `HeightMapsRot`, calculando a distância horizontal `dist = 15 - (wall_width + (X & $0F))`.

## Casos de borda

- **Espelhamento vertical e horizontal de blocos:** o reuso de blocos 16x16 na memória é viabilizado pelos bits 10 (H-flip) e 11 (V-flip) na palavra do chunk. A inversão afeta simultaneamente o índice da coluna consultada no mapa de alturas e a orientação do ângulo de colisão.
- **Alternância de caminhos (loopings e pontes):** sensores nos pés do jogador (`top_solid_bit`) alternam dinamicamente entre `$0C` (caminho primário) e `$0D` (caminho secundário) ao passar por gatilhos invisíveis antes e depois de loopings verticais.

## Vetores de teste

| ID | Cenário | Entradas | Saídas esperadas | O que verifica |
|----|---------|----------|------------------|----------------|
| CL-1 | Piso horizontal sólido | `shape_id` com altura plana 16 pixels em toda a largura, `X & $0F = 4`, `Y & $0F = 15` (base do bloco) | `dist = 0` (apoiado no piso), `angle = 0` | Apoio perfeito sobre piso plano sem penetração. |
| CL-2 | Sensor acima do piso | Mesmo bloco plano, `Y & $0F = 10` (5 pixels acima da base) | `dist = +5` (no ar a 5 pixels do solo) | Distância positiva de espaço livre no ar. |
| CL-3 | Penetração no terreno | Mesmo bloco plano, `Y & $0F = 18` (penetração de 3 pixels abaixo da superfície) | `dist = -3` (penetração de 3 pixels) | Sinal negativo para correção de penetração no solo. |
| CL-4 | Rampa de 45° | Formato triangular onde a coluna 0 tem altura 1 e a coluna 15 tem altura 16 | Coluna 8 (`X & $0F = 8`) tem altura 9; `angle = $20` (45 graus) | Consulta de rampa inclinada com ângulo correspondente. |
| CL-5 | Bloco espelhado horizontalmente | Mesmo bloco de 45°, com bit 10 ativo no chunk | Coluna 8 consulta `15 - 8 = 7` (altura 8); `angle = -$20 = $E0` | Inversão correta de coluna e ângulo com espelhamento horizontal. |

## Replay de verificação

Pendente da ROM do usuário (W4). Exercitado ao caminhar e correr pelas colinas onduladas do Ato 1
de Angel Island e passar pelos loopings verticais de caminho duplo.
