# Sistema de colisão de terreno: `LoadSolids`, `SolidIndexes`, `AngleArray`, `HeightMaps`, `FindFloor`, `FindWall`, `Player_AnglePos`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (c) (`docs/KICKOFF.md:170`, `docs/specs/INDEX.md:291`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 (atualizada em 2026-11-06) |
| Autor e data | Analista de Disassembly, 2026-11-06 |
| Subsistema | fase (colisão de terreno, extensão de 2º bloco e sensores duplos do jogador) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Especificar o modelo de colisão de terreno do Sonic 3 & Knuckles:
1. `LoadSolids`: configura os ponteiros de colisão primária (`Primary_collision_addr`) e secundária
   (`Secondary_collision_addr`) para a fase atual a partir da tabela `SolidIndexes`.
2. Estrutura dos mapas de altura verticais (`HeightMaps`) e horizontais (`HeightMapsRot`) e da tabela
   de ângulos (`AngleArray`).
3. Algoritmo completo de `FindFloor` e `FindWall`, detalhando a matemática exata da fórmula de distância no bloco de 16x16 pixels e os ramos de extensão e regressão ao segundo bloco adjacente.
4. Algoritmo dos sensores duplos do jogador no solo e no ar: integração com a especificação dedicada em `docs/specs/player/collision.md` (`Player_AnglePos`, `Player_Angle`, `Player_WalkVertR`, `Player_WalkCeiling`, `Player_WalkVertL`, `Sonic_CheckFloor` e `CalcRoomInFront`).

## Fontes da disassembly

- `sonic3k.asm:9575-9601@73de97c` — `LoadSolids` no S3&K.
- `sonic3k.asm:18764-19148@73de97c` — `Player_AnglePos`, `Player_Angle`, `Player_WalkVertR`, `Player_WalkCeiling`, `Player_WalkVertL`.
- `sonic3k.asm:19151-19218@73de97c` — `Find_Tile_FG`, `Find_Tile_BG`, `ChunkAddrArray`.
- `sonic3k.asm:19223-19401@73de97c` — `FindFloor` (sonda de 1º bloco e extensão/regressão ao 2º bloco).
- `sonic3k.asm:19509-19709@73de97c` — `FindWall` (sonda de 1º bloco e extensão/regressão ao 2º bloco).
- `sonic3k.asm:19715-19779@73de97c` — `CalcRoomInFront` (colisão preditiva com paredes no solo).
- `sonic3k.asm:19875-19927@73de97c` — `Sonic_CheckFloor` (sensores duplos de aterrissagem no ar).
- `sonic3k.asm:200439-200540@73de97c` — `AngleArray`, `HeightMaps`, `HeightMapsRot`, `SolidIndexes` no S3&K.
- `s3.asm:7347-7360@73de97c` — `LoadSolids` no Sonic 3 sozinho.
- `s3.asm:117403-117440@73de97c` — tabelas de colisão no Sonic 3 sozinho.
- Data de acesso: 2026-11-02.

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

## Estrutura e endereços das tabelas de colisão na ROM de 4 MiB

### 1. Tabela de índices de solidez (`SolidIndexes`, `sonic3k.asm:200455@73de97c`) e blocos de fase (`Solid_AIZ1`)

- **Endereço de `SolidIndexes` na ROM:** `$098100` (48 entradas de 4 bytes = 192 bytes, de `$098100` a `$0981BF`, logo após `HeightMapsRot` e imediatamente antes de `Solid_FBZ` em `$0981C0`; `Split/sk.txt:838-839@73de97c`).
- **Entradas da Angel Island em `SolidIndexes` (`sonic3k.asm:200456-200457@73de97c`, `Lockon S3/LockOn Pointers.asm:204-205@73de97c`):**
  - Entrada 0 (`Current_zone_and_act = $0000`, endereço `$098100`): valor `$00274761` (`Solid_AIZ1 + 1`, onde `Solid_AIZ1` inicia em `$274760` e tem 3.072 bytes = `$0C00` bytes, de `$274760` a `$27535F`).
  - Entrada 1 (`Current_zone_and_act = $0001`, endereço `$098104`): valor `$00275361` (`Solid_AIZ2 + 1`, onde `Solid_AIZ2` inicia em `$275360` e tem 3.072 bytes = `$0C00` bytes, de `$275360` a `$275F5F`).
- **Organização binária de `Solid_AIZ1` (formato Sonic 3, endereço $\ge \$260000$, `sonic3k.asm:9585-9591@73de97c`, `:19268-19271@73de97c`, `s3.asm:17330-17333@73de97c`):**
  - No Sonic 3, cada entrada de bloco 16x16 na tabela de colisão ocupa uma **palavra de 16 bits (2 bytes big-endian)**, com `$00` no byte par e o identificador de formato de colisão (`0..255`) no byte ímpar (`+1`).
  - A primeira metade de `Solid_AIZ1` (`$274760..$274D5F`, `$0600` bytes = 1.536 bytes = 768 palavras de 16 bits) contém os 768 descritores do caminho primário.
  - A segunda metade de `Solid_AIZ1` (`$274D60..$27535F`, deslocamento `+$0600`, 1.536 bytes = 768 palavras de 16 bits) contém os 768 descritores do caminho secundário.
  - Para unificar a leitura com o formato intercalado do S&K (em que `FindFloor`/`FindWall` sempre dobram o `block_id` e leem 1 byte em `Collision_addr + (block_id * 2)`), `SolidIndexes` armazena `Solid_AIZ1 + 1` (`$274761`):
    - `Primary_collision_addr = $274761` -> para o bloco `block_id` ($0 \le \text{block\_id} < 768$), o byte lido fica em `$274761 + (block_id * 2)` (isto é, o byte baixo da palavra `block_id` na primeira metade de `Solid_AIZ1`).
    - `Secondary_collision_addr = $274761 + $0600 = $274D61` -> para o bloco `block_id`, o byte lido fica em `$274D61 + (block_id * 2)` (isto é, o byte baixo da palavra `block_id` na segunda metade de `Solid_AIZ1`).
  - O valor `0` indica que o bloco é completamente oco/passável sem colisão.

### 2. Tabela de ângulos (`AngleArray`, `sonic3k.asm:200439@73de97c`)

- **Endereço na ROM:** `$096000` (256 bytes, de `$096000` a `$0960FF`; `Split/sk.txt:836@73de97c`).
- Indexada diretamente pelo índice do formato de colisão (0 a 255).
- Cada byte representa a inclinação da superfície em convenção de 256 passos angulares:
  - `$00`: piso plano horizontal.
  - `$01`..`$3F`: rampa inclinada subindo para a esquerda / descendo para a direita.
  - `$40`: parede vertical esquerda ($90^\circ$).
  - `$80`: teto plano horizontal ($180^\circ$).
  - `$C0`: parede vertical direita ($270^\circ$).
  - `$E0`..`$FF`: rampa inclinada descendo para a esquerda / subindo para a direita.

### 3. Tabela de mapas de altura vertical (`HeightMaps`, `sonic3k.asm:200442@73de97c`)

- **Endereço na ROM:** `$096100` (4.096 bytes = `$1000` bytes, de `$096100` a `$0970FF`; `Split/sk.txt:837@73de97c`).
- Matriz de 256 formatos de colisão x 16 colunas de pixel por bloco de 16x16 (total de 4.096 bytes).
- Para cada formato, os 16 bytes consecutivos com sinal (complemento de 2) representam a altura sólida da coluna $x$ (de 0 a 15) medida a partir da base do bloco de 16x16:
  - `0`: coluna vazia (sem terreno).
  - `1` a `15`: terreno sólido cobrindo de 1 a 15 pixels a partir da base do bloco.
  - `16` (`$10`): coluna 100% sólida (16 pixels de altura preenchida).
  - Valores negativos (`-1` a `-16`, bytes `$FF` a `$F0`): indicam blocos com solidez superior (medida a partir do topo do bloco para baixo).

### 4. Tabela de mapas de altura horizontal para paredes (`HeightMapsRot`, `sonic3k.asm:200445@73de97c`)

- **Endereço na ROM:** `$097100` (4.096 bytes = `$1000` bytes, de `$097100` a `$0980FF`; `Split/sk.txt:838@73de97c`).
- Equivalente rotacionado em $90^\circ$ de `HeightMaps` (4.096 bytes).
- Usado por `FindWall`: para cada linha $y$ (de 0 a 15) dentro do bloco de 16x16, indica a largura horizontal sólida da parede a partir da borda lateral do bloco.

## Algoritmo

### 1. `LoadSolids` (`sonic3k.asm:9575-9601@73de97c`)

1. Ler `Current_zone_and_act` e calcular o deslocamento na tabela `SolidIndexes`:
   - calcular o índice rotacionando o byte inferior de `Current_zone_and_act` 1 bit à direita e deslocando a palavra 5 bits à direita (produzindo `(zone * 8) + (act * 4)`).
2. Ler o ponteiro de 32 bits em `SolidIndexes[offset]`.
3. Gravar esse ponteiro em `Primary_collision_addr` (`$FFF7B4`).
4. Comparar o ponteiro com o limite `S3_Level_Solid_Data` (`$260000`, `Lockon S3/LockOn Pointers.asm:2@73de97c`):
   - Se o ponteiro for maior ou igual a `$260000` (fases da metade Sonic 3, como Angel Island em `$274761`): somar `$0600` (1.536 bytes) ao ponteiro e gravar em `Secondary_collision_addr` (`$FFF7B8`).
   - Se o ponteiro for menor que `$260000` (fases da metade S&K, formato intercalado): somar `1` byte ao ponteiro e gravar em `Secondary_collision_addr` (`$FFF7B8`).
5. Definir `Collision_addr` (`$FFF796`) apontando inicialmente para `Primary_collision_addr`.

### 2. Localização do bloco na malha (`Find_Tile_FG`, `sonic3k.asm:19177-19200@73de97c`)

Dadas as coordenadas globais de um sensor de colisão `(X, Y)`:
1. Calcular o deslocamento na tabela de linhas do layout: `row_offset = (Y >> 5) & Layout_row_index_mask` (onde `Layout_row_index_mask = $007C`, equivalente a `((Y >> 7) & $1F) * 4`).
2. Ler a palavra de 16 bits do ponteiro da linha em `Level_layout_header + 8 + row_offset` (para FG) ou `Level_layout_header + 10 + row_offset` (para BG). Subtrair `$8000` dessa palavra fornece o deslocamento em bytes da linha dentro do bloco de layout.
3. Calcular a coluna de chunks: `chunk_col = X >> 7` (divisão inteira por 128).
4. Ler o byte do identificador de chunk na posição `(ponteiro_linha - $8000) + chunk_col` do bloco de layout.
5. Obter o endereço base do chunk em `RAM_start` (`$FF0000`): `chunk_addr = RAM_start + (chunk_id * 128)`.
6. Determinar as coordenadas do bloco 16x16 dentro do chunk:
   - `block_col = (X & $70) >> 4` (coluna 0 a 7).
   - `block_row = (Y & $70) >> 4` (linha 0 a 7).
   - `block_offset = (block_row * 16) + (block_col * 2)` (deslocamento em bytes da palavra de 16 bits dentro dos 128 bytes do chunk).
7. Ler a palavra de 16 bits do descritor de bloco no chunk (`block_desc`).

### 3. Avaliação de solidez vertical e extensão/regressão ao 2º bloco (`FindFloor`, `sonic3k.asm:19223-19401@73de97c`)

A rotina `FindFloor` recebe a coordenada vertical do sensor `Y` (já com `Y ^= $0F` quando sonda teto para cima), a coordenada horizontal `X`, o bit de solidez a testar (bit 12 para caminho primário ou bit 13 para caminho secundário), o passo vertical para o próximo bloco na direção da sonda (`step_y`: `+16` pixels para piso abaixo, `-16` pixels para teto acima), a máscara de orientação vertical (`v_mask`: `$0000` para baixo, `$0800` para cima) e a variável receptora do ângulo de saída (`Primary_Angle` ou `Secondary_Angle`).

#### 3.1. Avaliação do 1º bloco de 16x16 (sonda primária de piso, `sonic3k.asm:19250-19326@73de97c`)

1. Localizar o descritor de 16 bits do bloco `block_desc` em `(X, Y)` via `Find_Tile_FG`.
2. Extrair `block_id = block_desc & $03FF`.
3. Se `block_id == 0` ou o bit de solidez testado em `block_desc` for `0` (bloco vazio ou não sólido para a camada ativa):
   - Desviar para o **ramo de extensão ao 2º bloco (`sonic3k.asm:19259-19264@73de97c`)**:
     - Avançar `Y_2 = Y + step_y` (`+16` px para baixo ou `-16` px para cima).
     - Executar a avaliação do 2º bloco em `(X, Y_2)` obtendo `dist_2`.
     - Retornar `dist = dist_2 + 16`.
4. Ler `shape_id = ROM[Collision_addr + (block_id * 2)]` (`sonic3k.asm:19268-19272@73de97c`).
   - Se `shape_id == 0`: desviar para o **ramo de extensão ao 2º bloco (`sonic3k.asm:19259-19264@73de97c`)**.
5. Calcular e gravar o ângulo da superfície na variável de ângulo de saída (`sonic3k.asm:19273-19288@73de97c`):
   - `angle = AngleArray[shape_id]` (8 bits).
   - `col = X`.
   - Se o bloco tiver H-flip (`(block_desc & $0400) != 0`, bit 10): inverter `col = ~col` e inverter o ângulo `angle = (-angle) & $FF`.
   - Se o bloco tiver V-flip (`(block_desc & $0800) != 0`, bit 11): transformar o ângulo com reflexão vertical `angle = (-((angle + $40) & $FF) - $40) & $FF`.
   - Gravar o ângulo resultante na variável de saída.
6. Ler a altura com sinal `h = int8(HeightMaps[(shape_id * 16) + (col & $0F)])` (`-16` a `+16`; `sonic3k.asm:19290-19294@73de97c`).
7. Aplicar a inversão vertical efetiva (`((block_desc ^ v_mask) & $0800) != 0`, bit 11): se verdadeiro, inverter `h = -h` (`sonic3k.asm:19295-19299@73de97c`).
8. Decidir entre retorno direto, extensão ou regressão conforme o valor de `h` (`sonic3k.asm:19300-19325@73de97c`):
   - **Caso A (`h == 0`, coluna vazia no 1º bloco):**
     - Desviar para a **extensão ao 2º bloco (`sonic3k.asm:19259-19264@73de97c`)**: `dist = dist_segundo_bloco(X, Y + step_y) + 16`.
   - **Caso B (`0 < h < 16`, coluna parcialmente preenchida a partir da base):**
     - Retornar diretamente `dist = 15 - (h + (Y & $0F))` sem consultar segundo bloco (`sonic3k.asm:19306-19311@73de97c`).
   - **Caso C (`h == 16`, coluna 100% preenchida):**
     - Como o bloco está totalmente sólido até o topo, o sensor pode estar penetrando na superfície. Desviar obrigatoriamente para o **ramo de regressão ao 2º bloco (`sonic3k.asm:19320-19325@73de97c`)**:
       - Recuar `Y_2 = Y - step_y` (`-16` px para cima ao sondar piso, `+16` px para baixo ao sondar teto).
       - Executar a avaliação do 2º bloco em `(X, Y_2)` obtendo `dist_2`.
       - Retornar `dist = dist_2 - 16`.
   - **Caso D (`h < 0`, coluna com solidez invertida/superior no 1º bloco, `sonic3k.asm:19314-19319@73de97c`):**
     - Calcular `sum = (Y & $0F) + h`.
     - Se `sum >= 0` (sensor está na parte vazia abaixo da faixa sólida superior): desviar para a **extensão** (`dist = dist_segundo_bloco(X, Y + step_y) + 16`).
     - Se `sum < 0` (sensor penetrou na faixa sólida superior): desviar para a **regressão** (`dist = dist_segundo_bloco(X, Y - step_y) - 16`).

#### 3.2. Fundamento matemático da fórmula de distância no bloco de 16x16

A malha do Mega Drive endereça pixels dentro do bloco de 16x16 de $0$ (linha superior) a $15$ (linha inferior).
Para uma coluna com altura sólida positiva $h$ ($1 \le h \le 16$), o terreno preenche verticalmente da base (pixel 15) até o topo da rampa:
- A linha superior da superfície sólida está no pixel interno $Y_{\text{topo}} = 16 - h$.
- O sensor vertical do personagem encontra-se na linha interna $Y_{\text{local}} = Y \ \& \ 15$.
- O espaço livre entre o sensor e a superfície sólida é dado por:
  $$\text{dist} = (Y_{\text{topo}} - 1) - Y_{\text{local}} = (16 - h - 1) - Y_{\text{local}} = 15 - h - (Y \ \& \ 15) = 15 - (h + (Y \ \& \ 15))$$
  - Exemplo com rampa de altura $h = 10$ (sólida dos pixels 6 a 15):
    - Se o sensor estiver em $Y_{\text{local}} = 5$ (pixel imediatamente acima da rampa): $\text{dist} = 15 - (10 + 5) = 0$. O personagem está exatamente apoiado na superfície.
    - Se o sensor estiver em $Y_{\text{local}} = 3$ (2 pixels acima do chão): $\text{dist} = 15 - (10 + 3) = +2$. Há 2 pixels de ar até o piso.
    - Se o sensor estiver em $Y_{\text{local}} = 7$ (penetrou 2 pixels no sólido): $\text{dist} = 15 - (10 + 7) = -2$. O motor detecta 2 pixels de penetração e corrige a posição.
- **Por que é proibido calcular `31 - height`:**
  - Em implementações ingênuas, tenta-se criar uma distância absoluta em 32 pixels via `(31 - height) - Y_local`. Isso produz $\text{dist} = 15$ para blocos 100% sólidos no topo ($h = 16, Y_{\text{local}} = 0$), criando uma falsa folga de 15 pixels no ar que ejeta o Sonic do chão ou o faz atravessar o piso.
  - No jogo original, quando $h = 16$, o 1º bloco desvia para a **regressão** ao bloco superior ($Y - 16$). Se o bloco acima for vazio, a avaliação do 2º bloco retorna $15 - Y_{\text{local}}$. Ao subtrair 16, a distância final é:
    $$\text{dist} = (15 - Y_{\text{local}}) - 16 = -1 - Y_{\text{local}}$$
    - Em $Y_{\text{local}} = 0$ (linha 0 do bloco sólido): $\text{dist} = -1$ (penetração precisa de 1 pixel).
    - Em $Y_{\text{local}} = 4$: $\text{dist} = -5$ (penetração de 5 pixels).
- **Como a extensão ao bloco abaixo conecta perfeitamente os limites:**
  - Se o sensor estiver no ar no último pixel de um bloco vazio superior ($Y_{\text{local}} = 15$):
    - O 1º bloco é vazio, disparando a **extensão** para o bloco inferior ($Y + 16$).
    - O bloco inferior possui $h = 16$. A sub-rotina do 2º bloco calcula $15 - (16 + 15) = -16$.
    - A rotina principal adiciona $+16$:
      $$\text{dist} = -16 + 16 = 0$$
    - O sensor em $Y_{\text{local}} = 15$ do bloco superior está a exatamente 0 pixels de distância do topo do bloco sólido inferior.

#### 3.3. Avaliação do 2º bloco de 16x16 (extensão ou regressão, `sonic3k.asm:19332-19401@73de97c`)

Chamada com `Y_2 = Y + step_y` (extensão) ou `Y_2 = Y - step_y` (regressão). Note que `(Y_2 & $0F)` é idêntico a `(Y & $0F)` pois `step_y` é múltiplo de `16`:
1. Localizar `block_desc` em `(X, Y_2)` via `Find_Tile_FG`.
2. Se `block_id == 0`, ou o bit de solidez testado for `0`, ou `shape_id == 0`:
   - O 2º bloco é vazio (`sonic3k.asm:19341-19346@73de97c`): **não** altera o ângulo de saída (preservando o ângulo do 1º bloco caso tenha vindo de uma regressão) e retorna `dist_2 = 15 - (Y_2 & $0F)`.
3. Caso contrário, calcula e grava o ângulo de saída (com a mesma regra de H-flip e V-flip do item 5 acima) e lê `h` com sinal e inversão vertical efetiva (`sonic3k.asm:19349-19381@73de97c`):
   - Se `h == 0`: retornar `dist_2 = 15 - (Y_2 & $0F)` (`sonic3k.asm:19341-19346@73de97c`).
   - Se `h > 0` (`1 <= h <= 16`): retornar `dist_2 = 15 - (h + (Y_2 & $0F))` (`sonic3k.asm:19386-19391@73de97c`).
   - Se `h < 0` (`sonic3k.asm:19394-19400@73de97c`):
     - Calcular `sum = (Y_2 & $0F) + h`.
     - Se `sum >= 0`: retornar `dist_2 = 15 - (Y_2 & $0F)` (`sonic3k.asm:19341-19346@73de97c`).
     - Se `sum < 0`: retornar `dist_2 = -1 - (Y_2 & $0F)`.

### 4. Avaliação de solidez horizontal e extensão/regressão ao 2º bloco (`FindWall`, `sonic3k.asm:19509-19709@73de97c`)

Opera de forma simétrica a `FindFloor`, trocando os papéis de `X` e `Y`:
- O passo ao 2º bloco `step_x` (`+16` para parede à direita, `-16` para parede à esquerda; `X` já vem com `X ^= $0F` quando sonda à esquerda) é somado ou subtraído de `X`.
- O índice dentro do formato (`0..15`) vem da linha vertical `row = Y & $0F` (invertido com `~Y` se o bit 11 V-flip de `block_desc` estiver ativo) e consulta `HeightMapsRot` (`$097100`).
- No cálculo do ângulo na sonda de parede (`sonic3k.asm:19585-19596@73de97c`, `sonic3k.asm:19668-19679@73de97c`), a reflexão vertical (bit 11) é aplicada antes do espelhamento horizontal (bit 10).
- A inversão de sinal da largura `w = int8(HeightMapsRot[...])` testa o bit 10 (`((block_desc ^ h_mask) & $0400) != 0`, onde `h_mask = $0000` para a direita e `$0400` para a esquerda).
- A distância horizontal dentro de um bloco com `0 < w < 16` é `dist = 15 - (w + (X & $0F))`, estendendo a `X + step_x` (`+ 16`) se vazio/`w == 0` e regredindo a `X - step_x` (`- 16`) se `w == 16`.

### 5. Sensores duplos do jogador no solo e no ar (`Player_AnglePos`, `Player_Angle`, `Sonic_CheckFloor`, `CalcRoomInFront`)

#### 5.1. Rastreamento de superfície no solo com sensores duplos (`Player_AnglePos`, `sonic3k.asm:18764-19148@73de97c`)

A cada quadro em que o jogador está no solo (`Move_Sonic_In_Gnd`), `Player_AnglePos` mantém o personagem colado ao terreno usando dois sensores simétricos espaçados por `player_x_radius` (em pé: `x_radius = 9`, `y_radius = 19`; rolando: `x_radius = 7`, `y_radius = 14`):

1. **Seleção do plano de colisão e verificação de objeto (`sonic3k.asm:18765-18778@73de97c`):**
   - Seleciona `Collision_addr = Primary_collision_addr` se `player_top_solid_bit == $0C`, ou `Secondary_collision_addr` caso contrário.
   - Se o bit 3 de `player_status` (`Status_OnObj`, apoiado sobre objeto sólido) estiver ativo: zera `Primary_Angle = 0` e `Secondary_Angle = 0` e retorna imediatamente.
2. **Inicialização de ângulos e despacho por quadrante (`sonic3k.asm:18780-18811@73de97c`):**
   - Inicializa `Primary_Angle = $03` e `Secondary_Angle = $03` (valor ímpar sentinela para borda vazia).
   - Classifica `angle = player_angle` em um dos 4 quadrantes de $90^\circ$ (`quadrant = ((angle + $20) & $C0)`, com ajuste de assimetria de 1 unidade em ângulos negativos conforme `sonic3k.asm:18784-18805@73de97c`):
     - `quadrant == $00` (solo normal, $-45^\circ$ a $+45^\circ$, `$E0..$1F`): executa o modo piso (`sonic3k.asm:18812-18880@73de97c`):
       - **Sensor primário (direito):** chama `FindFloor` em `(X = player_x_pos + player_x_radius, Y = player_y_pos + player_y_radius)` com `step_y = +$10`, `v_mask = $0000`, gravando o ângulo em `Primary_Angle` e obtendo a distância `dist_R`.
       - **Sensor secundário (esquerdo):** chama `FindFloor` em `(X = player_x_pos - player_x_radius, Y = player_y_pos + player_y_radius)` com `step_y = +$10`, `v_mask = $0000`, gravando o ângulo em `Secondary_Angle` e obtendo a distância `dist_L`.
     - `quadrant == $C0` (parede vertical direita, $225^\circ$ a $315^\circ$, `$A0..$DF`): executa `Player_WalkVertR` (`sonic3k.asm:18920-19004@73de97c`):
       - **Sensor primário (superior):** `FindWall` em `(X = player_x_pos + player_y_radius, Y = player_y_pos - player_x_radius)`, `step_x = +$10`, `h_mask = $0000` -> `dist_1`, `Primary_Angle`.
       - **Sensor secundário (inferior):** `FindWall` em `(X = player_x_pos + player_y_radius, Y = player_y_pos + player_x_radius)`, `step_x = +$10`, `h_mask = $0000` -> `dist_2`, `Secondary_Angle`.
     - `quadrant == $80` (teto, $135^\circ$ a $225^\circ$, `$60..$9F`): executa `Player_WalkCeiling` (`sonic3k.asm:19007-19076@73de97c`):
       - **Sensor primário (direito):** `FindFloor` em `(X = player_x_pos + player_x_radius, Y = (player_y_pos - player_y_radius) ^ $0F)`, `step_y = -$10`, `v_mask = $0800` -> `dist_1`, `Primary_Angle`.
       - **Sensor secundário (esquerdo):** `FindFloor` em `(X = player_x_pos - player_x_radius, Y = (player_y_pos - player_y_radius) ^ $0F)`, `step_y = -$10`, `v_mask = $0800` -> `dist_2`, `Secondary_Angle`.
     - `quadrant == $40` (parede vertical esquerda, $45^\circ$ a $135^\circ$, `$20..$5F`): executa `Player_WalkVertL` (`sonic3k.asm:19079-19148@73de97c`):
       - **Sensor primário (superior):** `FindWall` em `(X = (player_x_pos - player_y_radius) ^ $0F, Y = player_y_pos - player_x_radius)`, `step_x = -$10`, `h_mask = $0400` -> `dist_1`, `Primary_Angle`.
       - **Sensor secundário (inferior):** `FindWall` em `(X = (player_x_pos - player_y_radius) ^ $0F, Y = player_y_pos + player_x_radius)`, `step_x = -$10`, `h_mask = $0400` -> `dist_2`, `Secondary_Angle`.
3. **Escolha da menor distância e atualização do ângulo (`Player_Angle`, `sonic3k.asm:18886-18916@73de97c`):**
   - Compara a distância do sensor primário `dist_1` com a do sensor secundário `dist_2`:
     - Se `dist_2 <= dist_1`: escolhe o sensor secundário (`min_dist = dist_2`, `chosen_angle = Secondary_Angle`).
     - Se `dist_2 > dist_1`: escolhe o sensor primário (`min_dist = dist_1`, `chosen_angle = Primary_Angle`).
   - **Filtro de ângulo ímpar / degrau brusco (`sonic3k.asm:18896-18915@73de97c`):**
     - Se o bit 0 de `chosen_angle` for `1` (flag de quina plana / vazio, como o valor inicial `$03`) **ou** se a diferença modular absoluta `abs(int8(chosen_angle - player_angle)) >= $20` ($45^\circ$):
       - Força `player_angle = (player_angle + $20) & $C0` (arredonda para o múltiplo cardeal de $90^\circ$ do quadrante atual: `$00`, `$40`, `$80` ou `$C0`).
     - Caso contrário, atualiza `player_angle = chosen_angle`.
4. **Ajuste de posição perpendicular e teste de descolamento (`sonic3k.asm:18842-18880@73de97c`):**
   - Se `min_dist == 0`: o jogador já está alinhado à superfície; retorna.
   - Se `min_dist < 0` (penetração no terreno):
     - Se `min_dist >= -14` (`-$0E`): corrige a coordenada perpendicular (`player_y_pos += min_dist` no piso, `-= min_dist` no teto, `player_x_pos += min_dist` na parede direita, `-= min_dist` na parede esquerda). (Se `min_dist < -14`, ignora a correção para não teleportar através de paredes grossas).
   - Se `min_dist > 0` (espaço livre abaixo dos pés):
     - Calcula a tolerância máxima de aderência ao solo `max_snap = min(14, abs(int8(vel_tangencial >> 8)) + 4)` (usando o byte inteiro de `player_x_vel` no piso/teto ou `player_y_vel` nas paredes; `sonic3k.asm:18856-18866@73de97c`).
     - Se `player_stick_to_convex != 0` **ou** `min_dist <= max_snap`: cola o jogador na rampa somando/subtraindo `min_dist` na coordenada perpendicular.
     - Se `min_dist > max_snap`: o jogador perdeu o chão (saiu de uma rampa ou borda); ativa `Status_InAir` (bit 1 de `player_status`), limpa `Status_Push` (bit 5) e define `player_prev_anim = 1`.

#### 5.2. Sensores duplos no ar (`Sonic_CheckFloor`, `sonic3k.asm:19875-19927@73de97c`) e sensor de parede (`CalcRoomInFront`, `:19715-19779@73de97c`)

- **`Sonic_CheckFloor`:** dispara os mesmos dois sensores inferiores em `(player_x_pos + player_x_radius, player_y_pos + player_y_radius)` e `(player_x_pos - player_x_radius, player_y_pos + player_y_radius)` e retorna a distância mínima `min_dist = min(dist_R, dist_L)` e o ângulo correspondente (zerando o ângulo se o bit 0 for `1`). No modo aéreo (`Sonic_MdAir`), a aterrissagem ocorre quando `min_dist <= 0` e `player_y_vel >= 0` (com limite de penetração `min_dist >= -(player_y_vel >> 8) - 8`).
- **`CalcRoomInFront` (`sonic3k.asm:19715-19779@73de97c`):** calcula a posição futura do jogador em 16.16 (`next_x = player_x_pos + (player_x_vel << 8)`, `next_y = player_y_pos + (player_y_vel << 8)`) e lança um único sensor `FindWall`/`FindFloor` na direção do movimento a `+10` pixels do centro (adicionando `+8` pixels a `Y` quando no chão plano `(angle & $38) == 0` para não colidir com pequenos degraus nos pés; `sonic3k.asm:19771-19774@73de97c`).

## Casos de borda

- **Espelhamento vertical e horizontal de blocos:** o reuso de blocos 16x16 na memória é viabilizado pelos bits 10 (H-flip) e 11 (V-flip) na palavra do chunk. A inversão afeta simultaneamente o índice da coluna consultada no mapa de alturas e a orientação do ângulo de colisão.
- **Preservação do ângulo do 1º bloco na regressão (`h == 16`):** quando a sonda do 1º bloco encontra uma coluna 100% cheia (`h == 16`), ela já gravou o ângulo do 1º bloco antes de avaliar o bloco superior (`Y - 16`). Se o bloco superior for vazio (bloco passável), retorna `15 - (Y & $0F)` (que subtraído de `16` dá `-(Y & $0F) - 1`, a penetração exata no 1º bloco) **sem sobrescrever o ângulo de saída**.
- **Ângulos ímpares (quinas planas) e sentinela `$03`:** na tabela `AngleArray`, blocos planos de borda ou quina possuem valor ímpar (como `$01`, `$FF` ou o valor inicial `$03` de `Player_AnglePos`). O teste de bit 0 ímpar em `Player_Angle` e `Sonic_CheckFloor` detecta esses blocos e arredonda o ângulo do Sonic para o eixo cardeal mais próximo (`$00`, `$40`, `$80` ou `$C0`), permitindo que Sonic fique em pé com um único pé apoiado na quina de uma plataforma sem inclinar o corpo indevidamente.
- **Alternância de caminhos (loopings e pontes):** sensores nos pés do jogador (`top_solid_bit`) alternam dinamicamente entre `$0C` (caminho primário) e `$0D` (caminho secundário) ao passar por gatilhos invisíveis antes e depois de loopings verticais.

## Vetores de teste

| ID | Cenário | Entradas | Saídas esperadas | O que verifica |
|----|---------|----------|------------------|----------------|
| CL-1 | Piso horizontal sólido | `shape_id` com altura plana 16 pixels em toda a largura (bloco acima vazio), `X & $0F = 4`, `Y & $0F = 15` (base do bloco) | `dist = 0` (apoiado no piso), `angle = 0` | Apoio perfeito sobre piso plano sem penetração via regressão (`dist_2 = 16`, `16 - 16 = 0`). |
| CL-2 | Sensor acima do piso (extensão ao 2º bloco) | 1º bloco vazio em `(X, Y)` com `Y & $0F = 10`; 2º bloco em `(X, Y + 16)` com altura plana `h = 16` | avaliação do 2º bloco retorna `15 - (16 + 10) = -11`; soma `+16` -> `dist = +5` | Extensão ao 2º bloco abaixo quando o 1º bloco está no ar. |
| CL-3 | Penetração no terreno (regressão ao 2º bloco) | 1º bloco com `h = 16` e `angle = $10`, `Y & $0F = 2` (3 pixels abaixo do topo do 1º bloco); bloco acima em `(X, Y - 16)` vazio | avaliação do 2º bloco retorna `15 - 2 = 13`; subtrai `16` -> `dist = -3`, `angle = $10` preservado | Regressão ao bloco superior com preservação do ângulo do 1º bloco. |
| CL-4 | Rampa de 45° no 1º bloco | Formato triangular onde a coluna 0 tem altura 1 e a coluna 15 tem altura 16 | Coluna 8 (`X & $0F = 8`) tem `h = 9` (`0 < h < 16`); em `Y & $0F = 6`, retorna direto `dist = 15 - (9 + 6) = 0`, `angle = $20` | Retorno imediato na sonda do 1º bloco quando `0 < h < 16`. |
| CL-5 | Bloco espelhado horizontalmente | Mesmo bloco de 45°, com bit 10 ativo no chunk | Coluna 8 consulta `15 - 8 = 7` (altura 8); `angle = -$20 = $E0` | Inversão correta de coluna e ângulo com espelhamento horizontal. |
| CL-6 | `Player_AnglePos` com dois sensores em rampa | `player_angle = $00`, `x_vel = $0200`, sensor direito retorna `dist_R = +3`, `Primary_Angle = $F0`; sensor esquerdo retorna `dist_L = +1`, `Secondary_Angle = $F4` | Escolhe `min_dist = +1` (`dist_L <= dist_R`), `player_angle = $F4` (`abs($F4 - $00) = 12 < $20`), `player_y_pos += 1` (`1 <= min(14, 2 + 4)`) | Seleção do sensor mais alto (`dist` menor) e aderência (`snap`) à rampa em `Player_AnglePos`. |
| CL-7 | `Player_AnglePos` em quina com um pé no vazio | `player_angle = $10`, sensor direito no vazio (`dist_R = +20`, `Primary_Angle = $03`), sensor esquerdo na plataforma (`dist_L = 0`, `Secondary_Angle = $01` ímpar) | Escolhe `min_dist = 0`, detecta bit 0 ímpar em `Secondary_Angle = $01` -> arredonda `player_angle = ($10 + $20) & $C0 = $00` | Filtro de ângulo ímpar em `Player_Angle` mantendo Sonic nivelado em bordas de plataforma. |

## Replay de verificação

Pendente da ROM do usuário (W4). Exercitado ao caminhar e correr pelas colinas onduladas do Ato 1
de Angel Island e passar pelos loopings verticais de caminho duplo.
