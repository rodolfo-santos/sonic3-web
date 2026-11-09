# Malha de layout e limites de fase: `Load_Level`, `Get_LevelSizeStart`, `LevelSizes`, `Start_Locations`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (c) (`docs/KICKOFF.md:170`, `docs/specs/INDEX.md:290`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 (atualizada e aprovada em 2026-11-09) |
| Autor e data | Analista de Disassembly, 2026-10-19 (atualizada em 2026-11-09) |
| Subsistema | fase (layout espacial, chunks 128x128, blocos 16x16 e limites) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Especificar a organização espacial do cenário no Sonic 3 & Knuckles:
1. `Load_Level`: copia a malha de chunks 128x128 da ROM para a memória de trabalho do layout (`Level_layout_header` e `Level_layout_main`).
2. `Get_LevelSizeStart`: inicializa os limites de rolagem da câmera horizontal e vertical (`LevelSizes`), as coordenadas de início do jogador (`Start_Locations` ou `Knux_Start_Locations`), e a posição inicial da câmera.
3. Formato estrutural dos super-blocos de 128x128 pixels (chunks) e blocos de 16x16 pixels.

## Fontes da disassembly

- `sonic3k.asm:38782-38797@73de97c` — `Load_Level` no S3&K.
- `sonic3k.asm:38103-38309@73de97c` — `Get_LevelSizeStart` no S3&K.
- `sonic3k.asm:38131-38180@73de97c` — tabela `LevelSizes` no S3&K.
- `sonic3k.asm:38899-39050@73de97c` — `AIZ1_Resize` e tabela de limites verticais dinâmicos (transição da selva principal em `X >= $1308`).
- `sonic3k.asm:103123-103145@73de97c`, `sonic3k.asm:103257-103355@73de97c`, `sonic3k.asm:103705-103780@73de97c` — `Refresh_PlaneTileDeform`, `Draw_BG` e `ApplyDeformation`.
- `sonic3k.asm:104568-104671@73de97c` — `AIZ1_BackgroundInit` e `AIZ1_BackgroundEvent`.
- `s3.asm:70263-70435@73de97c`, `s3.asm:70516-70519@73de97c` — `AIZ1_IntroDeform`, `AIZ1_Deform`, `AIZ1_ApplyDeformWater`, `AIZ1_BGDrawArray` e `AIZ1_DeformArray` (na ROM de 4 MiB via `Lockon S3/LockOn Pointers.asm:402-406@73de97c`).
- `sonic3k.asm:200547-200595@73de97c` — tabela de ponteiros de layout `LevelPtrs`.
- `sonic3k.asm:202450-202504@73de97c` — tabelas `Start_Locations` e `Knux_Start_Locations`.
- `s3.asm:32037-32052@73de97c` — `Load_Level` no Sonic 3 sozinho.
- `s3.asm:31402-31550@73de97c` — `Get_LevelSizeStart` no Sonic 3 sozinho.
- `s3.asm:31430-31478@73de97c` — tabela `LevelSizes` no Sonic 3 sozinho.
- Data de acesso: 2026-11-02.

## Entradas

- `Current_zone_and_act` (`$FFFE10`, 16 bits): zona e ato da fase.
- `Player_mode` (`$FFFF08`, 16 bits): 0/1 para Sonic/Tails, 2 para Tails, 3 para Knuckles.
- `Last_star_post_hit` (`$FFFF28`, 8 bits): indicador de salvamento em checkpoint ativo.
- Tabela `LevelPtrs` (`sonic3k.asm:200547@73de97c`): lista de ponteiros ROM para a malha de chunks de cada zona/ato.

## Saídas e efeitos

- `Level_layout_header` (`$FF8000`, 8 bytes) e `Level_layout_main` (`$FF8008`, até `$FF8` bytes): preenchidos com os dados de malha da fase.
- `Camera_min_X_pos` (`$FFEE14`), `Camera_max_X_pos` (`$FFEE16`), `Camera_min_Y_pos` (`$FFEE18`), `Camera_max_Y_pos` (`$FFEE1A`): limites da câmera definidos a partir de `LevelSizes`.
- `player_x_pos` (`$FFB010`) e `player_y_pos` (`$FFB014`): posição inicial de partida do jogador.
- `Camera_X_pos` (`$FFEE00`) e `Camera_Y_pos` (`$FFEE04`): coordenadas de partida da câmera centralizada no jogador.

## Formato dos dados espaciais

### 1. Formato do bloco de 16x16 pixels (`Block_table`, `$FF9000`)

Cada bloco de 16x16 pixels é composto por 4 azulejos de 8x8 pixels em grade 2x2, ocupando exatamente 8 bytes:

| Byte | Descrição |
|------|-----------|
| 0..1 | Azulejo 8x8 superior-esquerdo (palavra VDP de 16 bits) |
| 2..3 | Azulejo 8x8 superior-direito (palavra VDP de 16 bits) |
| 4..5 | Azulejo 8x8 inferior-esquerdo (palavra VDP de 16 bits) |
| 6..7 | Azulejo 8x8 inferior-direito (palavra VDP de 16 bits) |

Cada palavra VDP de 16 bits codifica:
- Bits 0..10 (`$07FF`): índice do azulejo 8x8 em VRAM.
- Bit 11 (`$0800`): espelhamento horizontal (H-flip).
- Bit 12 (`$1000`): espelhamento vertical (V-flip).
- Bits 13..14 (`$6000`): linha de paleta no CRAM (0, 1, 2 ou 3).
- Bit 15 (`$8000`): bit de prioridade sobre sprites (1 = desenhado à frente de sprites normais).

### 2. Formato do super-bloco de 128x128 pixels (Chunk, em `RAM_start`, `$FF0000`)

Cada chunk 128x128 contém 64 blocos de 16x16 em grade de 8 colunas por 8 linhas, ocupando exatamente 128 bytes (`$80`):

- As 64 palavras de 16 bits são ordenadas por linha da esquerda para a direita (linha 0 blocos 0..7, linha 1 blocos 8..15, ..., linha 7 blocos 56..63).
- Cada palavra de 16 bits de um bloco no chunk codifica:
  - Bits 0..9 (`$03FF`): índice do bloco de 16x16 em `Block_table` (0 a 767).
  - Bit 10 (`$0400`): espelhamento horizontal do bloco de 16x16 dentro do chunk (H-flip).
  - Bit 11 (`$0800`): espelhamento vertical do bloco de 16x16 dentro do chunk (V-flip).
  - Bit 12 (`$1000`): Caminho 1 — solidez de topo (Path 1 Top-Solid, testado por `top_solid_bit = $0C` / bit 12).
  - Bit 13 (`$2000`): Caminho 1 — solidez lateral e fundo (Path 1 LRB-Solid: Left, Right, Bottom, testado por `lrb_solid_bit = $0D` / bit 13).
  - Bit 14 (`$4000`): Caminho 2 — solidez de topo (Path 2 Top-Solid, testado por `top_solid_bit = $0E` / bit 14).
  - Bit 15 (`$8000`): Caminho 2 — solidez lateral e fundo (Path 2 LRB-Solid: Left, Right, Bottom, testado por `lrb_solid_bit = $0F` / bit 15).

### 3. Formato do cabeçalho e corpo de layout (`Level_layout_header` em `$FF8000` e `Level_layout_main` em `$FF8008`)

Os dados de layout na ROM (como `Layout_AIZ1` em `$281420`, com 2.124 bytes, e `Layout_AIZ2` em `$281C6C`, com 3.430 bytes; `Lockon S3/LockOn Pointers.asm:221-222@73de97c`) estão em **formato bruto descomprimido**.

O cabeçalho de 8 bytes no início do bloco (`Level_layout_header`, copiado para `$FF8000`) define a largura e altura da fase em chunks de 128x128 pixels:

| Deslocamento | Tamanho | Descrição |
|--------------|---------|-----------|
| `+$00` | 16 bits (big-endian) | Chunks por linha do Primeiro Plano (`fg_cols`, FG / Scroll A) |
| `+$02` | 16 bits (big-endian) | Chunks por linha do Plano de Fundo (`bg_cols`, BG / Scroll B) |
| `+$04` | 16 bits (big-endian) | Número de linhas de chunks do Primeiro Plano (`fg_rows`, FG) |
| `+$06` | 16 bits (big-endian) | Número de linhas de chunks do Plano de Fundo (`bg_rows`, BG) |

Logo após o cabeçalho, a partir do deslocamento `+$08` (`Level_layout_main`, copiado para `$FF8008`), vem a **tabela intercalada de ponteiros de linha** (`sonic3k.asm:19156@73de97c`, `:19182@73de97c`, `:102253-102260@73de97c`):
- Para cada linha vertical de chunks $r$ ($0 \le r < \max(\text{fg\_rows}, \text{bg\_rows})$), há um par de palavras de 16 bits (4 bytes por linha $r$):
  - Em `+$08 + (r * 4)`: palavra de 16 bits com o endereço de RAM baixo (`$8000 + deslocamento_linha_FG`) onde começa a linha $r$ do Primeiro Plano (FG). Subtrair `$8000` (ou aplicar máscara com `$7FFF`) produz o deslocamento exato em bytes a partir do início do bloco de layout (`Level_layout_header`).
  - Em `+$0A + (r * 4)`: palavra de 16 bits com o endereço de RAM baixo (`$8000 + deslocamento_linha_BG`) onde começa a linha $r$ do Plano de Fundo (BG). Subtrair `$8000` produz o deslocamento exato em bytes a partir do início do bloco de layout.
- Após a tabela de ponteiros de linha seguem os vetores brutos de bytes de cada linha:
  - Cada linha FG $r$ contém `fg_cols` bytes consecutivos (no deslocamento `ponteiro_FG(r) - $8000`), onde cada byte (0 a 255) é o índice do chunk 128x128 da coluna $c$ ($0 \le c < \text{fg\_cols}$).
  - Cada linha BG $r$ contém `bg_cols` bytes consecutivos (no deslocamento `ponteiro_BG(r) - $8000`), onde cada byte (0 a 255) é o índice do chunk 128x128 da coluna $c$ ($0 \le c < \text{bg\_cols}$).

## Endereços na ROM e constantes de limites da Angel Island (`LevelPtrs` e `LevelSizes`)

- **Tabela `LevelPtrs` (`sonic3k.asm:200547@73de97c`, `Split/sk.txt:852,214@73de97c`):**
  - Endereço inicial na ROM de 4 MiB: `$09D5C0` (48 ponteiros de 32 bits = 192 bytes, de `$09D5C0` a `$09D67F`).
  - Entrada 0 (`Current_zone_and_act = $0000`, endereço `$09D5C0`): `Layout_AIZ1 = $281420` (tamanho: 2.124 bytes = `$084C` bytes, em `$281420..$281C6B`; `Lockon S3/LockOn Pointers.asm:221@73de97c`).
  - Entrada 1 (`Current_zone_and_act = $0001`, endereço `$09D5C4`): `Layout_AIZ2 = $281C6C` (tamanho: 3.430 bytes = `$0D66` bytes, em `$281C6C..$2829D1`; `Lockon S3/LockOn Pointers.asm:222@73de97c`).
- **Tabelas `Start_Locations` e `Knux_Start_Locations` (`sonic3k.asm:202407-202504@73de97c`, `Split/sk.txt:737,763,786@73de97c`):**
  - `Start_Locations`: inicia em `$1E3C18` (entrada 0 de AIZ 1 Sonic/Tails em `$1E3C18..$1E3C1B`; entrada 26 de introdução de AIZ 1 em `$1E3C80..$1E3C83`).
  - `Knux_Start_Locations`: inicia em `$1E3CD8` (entrada 0 de AIZ 1 Knuckles em `$1E3CD8..$1E3CDB`).

Cada entrada da tabela `LevelSizes` possui 8 bytes (quatro coordenadas de 16 bits com sinal):

- **Angel Island Ato 1 (`sonic3k.asm:38131@73de97c`, `s3.asm:31431@73de97c`):**
  - `Camera_min_X_pos`: `$1308` (4872 pixels em modo normal de partida).
  - `Camera_max_X_pos`: `$6000` (24576 pixels).
  - `Camera_min_Y_pos`: `0` pixels.
  - `Camera_max_Y_pos`: `$0390` (912 pixels).
  - **Exceção da introdução de Sonic/Tails (`sonic3k.asm:38198-38204@73de97c`):** quando `Current_zone_and_act == 0` e `Player_mode < 2` (Sonic jogável), as coordenadas iniciais são substituídas para a animação da praia onde Sonic chega como Super Sonic na praia:
    - Posição inicial X: `$0040` (64 pixels).
    - Posição inicial Y: `$0420` (1056 pixels).
    - `Camera_min_X_pos` inicial: `0` pixels.
- **Angel Island Ato 2 (`sonic3k.asm:38132@73de97c`, `s3.asm:31432@73de97c`):**
  - `Camera_min_X_pos`: `0` pixels.
  - `Camera_max_X_pos`: `$4640` (17984 pixels).
  - `Camera_min_Y_pos`: `0` pixels.
  - `Camera_max_Y_pos`: `$0590` (1424 pixels).

## Algoritmo

### 1. `Load_Level` (`sonic3k.asm:38782-38797@73de97c`)

1. Ler `Current_zone_and_act` em 16 bits.
2. Calcular o deslocamento da tabela `LevelPtrs`:
   - Rotacionar o byte inferior 1 bit à direita.
   - Deslocar a palavra inteira 5 bits à direita.
   - Aplicar máscara com `$00FC` (deslocamento múltiplo de 4 para tabela de ponteiros de 32 bits).
3. Ler o ponteiro ROM apontado por `LevelPtrs[offset]` (`sonic3k.asm:200547@73de97c`).
4. Copiar exatamente `2048` palavras (`$1000` bytes = 4096 bytes, contador de laço `($1000 >> 1) - 1 = $07FF`) de dados brutos da ROM para a área de layout em RAM, iniciando em `Level_layout_header` (`$FF8000`) e preenchendo toda a janela até `Level_layout_main_end` (`$FF9000`; `sonic3k.asm:38790-38796@73de97c`).

### 2. `Get_LevelSizeStart` (`sonic3k.asm:38103-38309@73de97c`)

1. Limpar flags de bloqueio de rolagem da câmera: `Deform_lock = 0`, `Scroll_lock = 0`, `Scroll_lock_P2 = 0`, `Fast_V_scroll_flag = 0`, `Dynamic_resize_routine = 0`.
2. Calcular deslocamento em `LevelSizes` rotacionando o byte inferior de `Current_zone_and_act` 1 bit à direita e deslocando a palavra 4 bits à direita.
3. Carregar limites de `LevelSizes`:
   - `Camera_min_X_pos` e `Camera_max_X_pos` copiados do primeiro par de palavras.
   - `Camera_min_Y_pos` e `Camera_max_Y_pos` copiados do segundo par de palavras.
   - Definir `Distance_from_top = $60` (96 pixels) e flags de rolagem contínua `Screen_X_wrap_value = -1`, `Screen_Y_wrap_value = -1`.
4. **Verificação de reinício por checkpoint:**
   - Se `Last_star_post_hit != 0`: executar `Load_Starpost_Settings` para carregar as coordenadas salvas e o tempo da fase (`sonic3k.asm:38173-38176@73de97c`).
   - Se `Last_star_post_hit == 0`:
     - Ler coordenadas da tabela `Start_Locations` (ou `Knux_Start_Locations` se `Player_mode == 3`):
       - Carregar coordenadas para `player_x_pos` e `player_y_pos`.
     - Se `Current_zone_and_act == 0` (AIZ 1) e `Player_mode < 2`: aplicar a substituição da introdução da praia (`x = $0040`, `y = $0420`, `Camera_min_X_pos = 0`).
5. Posicionar a câmera: centralizar `Camera_X_pos` em `player_x_pos - 160` (ajustado para que a tela mostre o jogador no terço central) e `Camera_Y_pos` em `player_y_pos - 96`, respeitando os limites mínimo e máximo configurados.

### 3. Posicionamento do Plano B (BG) na Selva Principal: `AIZ1_BackgroundInit`, `AIZ1_Deform` e `AIZ1_Resize`

Em `Layout_AIZ1` (`$281420`), a malha do Plano de Fundo (BG / Plano B) possui `bg_cols = 32` colunas de chunks (`4096` pixels de largura total, `$0000..$0FFF`) por `bg_rows = 5` linhas de chunks (`640` pixels de altura total, `Y_BG = $0000..$027F`):
- **Colunas BG `0..3` (`X_BG = $0000..$01FF`, primeiros 512 pixels):** contêm os chunks do céu, nuvens, montanhas, cachoeira e copa da **Selva Principal** (`Camera_X_pos >= $1300`), desenhados para repetir horizontalmente a cada `512` pixels (`$0200` pixels, largura exata do nametable de 64 células do VDP).
- **Colunas BG `4..31` (`X_BG = $0200..$0FFF`):** contêm os chunks da praia e oceano da introdução (`AIZ1_IntroDeform` soma `+$0200` às coordenadas X de fundo em `s3.asm:70294@73de97c`) e a faixa inferior (`Y_BG >= $0220`).

Para que o Plano B da Selva Principal renderize os chunks de céu e selva sem ficar preto (o que ocorreria se `Y_BG` ultrapassasse `$027F` lendo linhas inexistentes, ou se `X_BG` apontasse para colunas vazias fora de `$0000..$01FF`), o jogo posiciona `Camera_Y_pos_BG_copy` e `Camera_X_pos_BG_copy` / `HScroll_table` da seguinte maneira:

1. **Inicialização e comutação (`AIZ1_BackgroundInit`, `sonic3k.asm:104568-104595@73de97c`, e `AIZ1_BackgroundEvent`, `:104597-104671@73de97c`):**
   - Se `Camera_X_pos < $1300` (introdução da praia): executa `AIZ1_IntroDeform` (`s3.asm:70263-70322@73de97c`, ROM `$23AFD2`), onde `Camera_Y_pos_BG_copy = Camera_Y_pos_copy`.
   - Se `Camera_X_pos >= $1300` (Selva Principal, inclusive na partida padrão do Sonic em `X = $13A0, Y = $041A`, onde `Camera_X_pos = $1308` e `Camera_Y_pos = $0390`):
     - Define `Events_routine_bg = 8` (`AIZ1BGE_Normal`).
     - Chama `AIZ1_Deform` (`s3.asm:70328-70389@73de97c`, ROM `$23B03E`).
     - Zera os 4 primeiros bytes de `HScroll_table` (`HScroll_table + $000 = $0000` e `HScroll_table + $002 = $0000`).
     - Preenche o nametable do Plano B via `Refresh_PlaneTileDeform` (`sonic3k.asm:103123-103145@73de97c`) e atualiza a cada quadro via `Draw_BG` (`sonic3k.asm:103257-103326@73de97c`) usando `AIZ1_BGDrawArray` (`s3.asm:70516-70517@73de97c`, ROM `$23B254`, com as duas faixas verticais `[$0220, $7FFF]`).
2. **Coordenada vertical do Plano B (`Camera_Y_pos_BG_copy` em `AIZ1_Deform`, `s3.asm:70329-70331@73de97c`):**
   - `Camera_Y_pos_BG_copy = asr16(Camera_Y_pos_copy, 1)` (divisão inteira por 2 com sinal).
   - Exemplo na partida da Selva Principal: como `Camera_Y_pos_copy = $0390` (`912` pixels), `Camera_Y_pos_BG_copy = $01C8` (`456` pixels). Assim, a janela vertical de `224` linhas da tela amostra `Y_BG = $01C8..$02A7` (cobrindo as linhas de chunks 3 e 4 da selva, onde estão os troncos e copas das árvores, com wrap vertical pela máscara `Camera_Y_pos_mask = $03F0`). Se `Camera_Y_pos_BG_copy` não for dividido por 2 e receber `$0390` diretamente, `Y_BG` cai nas linhas de chunk 7 e 8 (fora das `bg_rows = 5` linhas de `Layout_AIZ1`), produzindo chunk `0` (totalmente transparente/preto).
3. **Coordenada horizontal e paralaxe do Plano B (`AIZ1_Deform`, `s3.asm:70332-70388@73de97c`, `AIZ1_BGDrawArray`, `s3.asm:70516-70517@73de97c`, e `AIZ1_DeformArray`, `s3.asm:70518-70519@73de97c`):**
   - Em `AIZ1_BGDrawArray` (duas palavras na ROM: corte superior em `$0220` pixels e delimitador `$7FFF`, `s3.asm:70516-70517@73de97c`), a leitura de blocos/chunks para o nametable do Plano B é dividida em duas zonas verticais de `Y_BG`:
     - **Zona superior (`0 <= Y_BG < $0220`, pixels verticais `0..543`, abrangendo céu, nuvens, montanhas, cachoeira e selva principal):** o deslocamento base de coluna no layout de BG em `HScroll_table + $000` é **`$0000`**, de modo que `Refresh_PlaneTileDeform` e `Draw_BG` desenham sempre os `32` blocos 16x16 (`512` pixels = `4` chunks de 128x128, **colunas BG `0..3`**, `X_BG = $0000..$01FF`) no nametable de 64 células do Plano B.
     - **Zona inferior (`Y_BG >= $0220`, pixels verticais `544..639`):** o deslocamento de coluna em `HScroll_table + $004` recebe `(Camera_X_pos_copy - $1300) >> 1`.
   - Em `AIZ1_Deform` (`s3.asm:70332-70388@73de97c`), o deslocamento relativo em ponto fixo 16.16 a partir do início da selva é `base_step = ((Camera_X_pos_copy - $1300) << 16) >> 5` (equivalente a `1/32` do avanço horizontal da câmera FG):
     - A tabela `HScroll_table + $008..$03B` (26 palavras de 16 bits consumidas por `ApplyDeformation` / `AIZ1_ApplyDeformWater` estruturada conforme as 26 faixas de altura de `AIZ1_DeformArray` em `$23B258`) recebe:
       - Nas 6 faixas de nuvens do topo (`HScroll_table + $008..$013`): velocidades progressivas de `1/64` a `11/64` de `(Camera_X_pos_copy - $1300)` somadas ao acumulador autônomo de vento `HScroll_table + $03C` (incrementado em `+$2000` em 16.16 = `1/8` pixel por quadro).
       - Nas 14 faixas de montanhas e horizonte (`HScroll_table + $014..$02F`): velocidades de `8/256` (`1/32`) a `21/256` de `(Camera_X_pos_copy - $1300)`.
       - Nas 6 faixas da floresta e árvores (`HScroll_table + $030..$03B`): velocidades de `14/32` (`7/16`), `16/32` (`1/2`), `18/32` (`9/16`), `20/32` (`5/8`), `18/32` (`9/16`) e `16/32` (`1/2`) de `(Camera_X_pos_copy - $1300)`.
   - **Regra para renderizadores baseados em amostragem direta de chunks ou `Camera_X_pos_BG_copy`:** para `Y_BG < $0220`, a coordenada horizontal amostrada na malha de chunks de BG deve sempre sofrer **wrap em `512` pixels (`X_BG & $01FF`, colunas de chunk `0..3`)**, pois os chunks da Selva Principal residem exclusivamente em `X_BG = $0000..$01FF`. Se o motor usar um único `Camera_X_pos_BG_copy` simplificado para a selva, deve calcular `Camera_Y_pos_BG_copy = Camera_Y_pos_copy >> 1` e amostrar `X_BG = (((Camera_X_pos_copy - $1300) * 7) >> 4) & $01FF` (ou aplicar as 26 faixas de `AIZ1_DeformArray` com máscara `& $01FF` em `Y_BG < $0220`).
4. **Limites verticais dinâmicos e troca de recursos em `AIZ1_Resize` (`sonic3k.asm:38899-39050@73de97c`):**
   - Ao atingir `Camera_X_pos >= $1308`, `AIZ1_Resize` carrega imediatamente `Pal_AIZ` (`Palette_ID = $2A`, `$0A8B7C`, 96 bytes) e trava `Camera_min_X_pos = $1308`.
   - Ao atingir `Camera_X_pos >= $1400` (ou diretamente no carregamento da fase se `LevelLoadBlock` usar a entrada 26 `$0D00` em `$09217C`), descompacta `AIZ1_16x16_MainLevel_Kos` (`$3A458A`) em `Block_table + $0268` (`$FF9268`) e `AIZ1_8x8_MainLevel_KosM` (`$3A944E`) no endereço VRAM `$17C0` (azulejo `$00BE`).
   - No estágio principal (`Dynamic_resize_routine == 4`), `Resize_MaxYFromX` ajusta `Camera_target_max_Y_pos` conforme a tabela de limites de altura por trecho horizontal (`sonic3k.asm:39043-39049@73de97c`):
     - `Camera_X_pos < $1650`: `Camera_target_max_Y_pos = $0390` (`912` px).
     - `$1650 <= Camera_X_pos < $1B00`: `Camera_target_max_Y_pos = $03B0` (`944` px).
     - `$1B00 <= Camera_X_pos < $2000`: `Camera_target_max_Y_pos = $0430` (`1072` px).
     - `$2000 <= Camera_X_pos < $2B00`: `Camera_target_max_Y_pos = $04C0` (`1216` px).
     - `$2B00 <= Camera_X_pos < $2D80`: `Camera_target_max_Y_pos = $03B0` (`944` px; e `Camera_min_Y_pos = $02E0` a partir de `X >= $2C00`).
     - `Camera_X_pos >= $2D80`: `Camera_target_max_Y_pos = $02E0` (`736` px).

## Casos de borda

- **Introdução vs. Jogo normal no Ato 1:** no início do jogo, Sonic inicia na praia no pixel X 64 e caminha até o início oficial da fase no pixel X 4872 (`$1308`), momento em que o evento de roteiro trava o limite mínimo de câmera em `$1308` para impedir o retorno à praia. Ao renascer de checkpoint (`Last_star_post_hit != 0`), a introdução não roda e o jogador renasce diretamente nas coordenadas do poste.
- **Diferença de caminhos em Knuckles:** Knuckles utiliza sua própria tabela de coordenadas de partida (`Knux_Start_Locations`, `sonic3k.asm:202456@73de97c`), iniciando em áreas distintas e cortadas da Angel Island desenhadas exclusivamente para a mecânica de planar e escalar paredes.

## Vetores de teste

| ID | Cenário | Entradas | Saídas esperadas | O que verifica |
|----|---------|----------|------------------|----------------|
| LO-1 | Posição de partida AIZ 1 Sonic | `Current_zone_and_act = $0000`, `Player_mode = 0`, `Last_star_post_hit = 0` | `player_x_pos = $00400000`, `player_y_pos = $04200000`, `Camera_min_X_pos = 0` | Substituição de coordenadas para introdução da praia. |
| LO-2 | Limites de câmera AIZ 1 padrão | `Current_zone_and_act = $0000` (após a introdução) | `Camera_min_X = $1308`, `Camera_max_X = $6000`, `Camera_min_Y = 0`, `Camera_max_Y = $0390` | Limites padrões da tabela `LevelSizes`. |
| LO-3 | Limites de câmera AIZ 2 | `Current_zone_and_act = $0001` | `Camera_min_X = 0`, `Camera_max_X = $4640`, `Camera_min_Y = 0`, `Camera_max_Y = $0590` | Limites padrões do Ato 2. |
| LO-4 | Decodificação de bloco no chunk | Palavra do bloco no chunk = `$3405` | Índice do bloco = `$0005` (bits 0..9), H-flip = 1 (bit 10), V-flip = 0 (bit 11), colisão primária sólida = 1 (bit 12), colisão secundária = 1 (bit 13) | Decodificação correta dos campos de 16 bits de cada bloco dentro do chunk 128x128. |

## Replay de verificação

Pendente da ROM do usuário (W4). Exercitado ao iniciar o jogo no Ato 1 da Angel Island (Sonic na praia)
e no início do Ato 2.
