# Malha de layout e limites de fase: `Load_Level`, `Get_LevelSizeStart`, `LevelSizes`, `Start_Locations`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (c) (`docs/KICKOFF.md:170`, `docs/specs/INDEX.md:290`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 |
| Autor e data | Analista de Disassembly, 2026-10-19 |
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
- `sonic3k.asm:200547-200595@73de97c` — tabela de ponteiros de layout `LevelPtrs`.
- `sonic3k.asm:202450-202504@73de97c` — tabelas `Start_Locations` e `Knux_Start_Locations`.
- `s3.asm:32037-32052@73de97c` — `Load_Level` no Sonic 3 sozinho.
- `s3.asm:31402-31550@73de97c` — `Get_LevelSizeStart` no Sonic 3 sozinho.
- `s3.asm:31430-31478@73de97c` — tabela `LevelSizes` no Sonic 3 sozinho.
- Data de acesso: 2026-10-19.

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
  - Bit 10 (`$0400`): espelhamento horizontal do bloco de 16x16 dentro do chunk.
  - Bit 11 (`$0800`): espelhamento vertical do bloco de 16x16 dentro do chunk.
  - Bit 12 (`$1000`): solidez do bloco para o caminho primário (topo e laterais).
  - Bit 13 (`$2000`): solidez do bloco para o caminho secundário (topo e laterais).
  - Bits 14..15: não utilizados na colisão do terreno.

### 3. Formato do cabeçalho de layout (`Level_layout_header`, `$FF8000`)

O cabeçalho de 8 bytes no início da área de layout define a largura e altura da fase em chunks de 128x128 pixels:

| Deslocamento | Tamanho | Descrição |
|--------------|---------|-----------|
| `+$00` | 16 bits | Chunks por linha do Primeiro Plano (FG, Scroll A) |
| `+$02` | 16 bits | Chunks por linha do Plano de Fundo (BG, Scroll B) |
| `+$04` | 16 bits | Número de linhas do Primeiro Plano (FG) |
| `+$06` | 16 bits | Número de linhas do Plano de Fundo (BG) |

Após o cabeçalho, em `Level_layout_main` (`$FF8008`), segue uma tabela de deslocamentos em bytes para cada linha de chunks, seguida das matrizes bidimensionais de bytes (onde cada byte é o ID de um chunk de 0 a 255).

## Constantes de limites da Angel Island (`LevelSizes`)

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
4. Copiar exatamente `$1000` palavras (8192 bytes) da ROM para a área de layout em RAM, iniciando em `Level_layout_header` (`$FF8000`) e preenchendo toda a malha até `Level_layout_main_end` (`sonic3k.asm:38790-38796@73de97c`).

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
