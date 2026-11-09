# Objeto de Alternância de Caminhos de Colisão: `Obj_PathSwap`

| Campo | Valor |
|-------|-------|
| Rotina | `Obj_PathSwap` em `sonic3k.asm:39739-40058@73de97c` (referência no despacho de objetos ID 2 em `sonic3k.asm:24754@73de97c` e `:39739@73de97c`) |
| Endereço de entrada | Imagem S3&K 4MB: objeto ID `$02` |
| Status | aprovada pela Gerente de Engenharia em 2026-11-09 |
| Autor e data | Analista de Disassembly, 2026-11-09 |
| Chamada por | Laço de atualização e execução de objetos de fase (`Run_Objects`) |
| Chama | `Delete_Sprite_If_Not_In_Range`, `Sprite_OnScreen_Test`, `Draw_Sprite` |

## Propósito

Gatilho invisível posicionado nas fases (como loopings de 360°, pontes suspensas, caminhos sobrepostos e espirais da Angel Island Ato 1) que monitora a travessia dos personagens jogáveis (Jogador 1 e Jogador 2). Ao detectar que o personagem cruzou a linha limítrofe do gatilho, a rotina comuta dinamicamente o plano de colisão ativo do personagem entre **Caminho 1** (`top_solid_bit = 12`, `lrb_solid_bit = 13`) e **Caminho 2** (`top_solid_bit = 14`, `lrb_solid_bit = 15`), além de opcionalmente alternar a prioridade visual de exibição do sprite do jogador (desenhado na frente ou atrás de planos do cenário).

## Entradas

| Variável (`RAM_MAP.md`) | Tamanho e sinal | Formato | Observação | Fonte |
|-------------------------|-----------------|---------|------------|-------|
| `player_x_pos` | 32 bits, sem sinal | 16.16 (px.sub) | Coordenada horizontal de Sonic/Tails | `sonic3k.constants.asm:33@73de97c` |
| `player_y_pos` | 32 bits, sem sinal | 16.16 (px.sub) | Coordenada vertical de Sonic/Tails | `sonic3k.constants.asm:34@73de97c` |
| `player_status` | 8 bits, campo de bits | bits | Bit 1 (`Status_InAir`) indica se o jogador está no ar | `sonic3k.constants.asm:49@73de97c` |
| `player_art_tile` | 16 bits, campo de bits | VDP art tile | Bit 15 (`high_priority`) determina a prioridade da camada de sprites | `sonic3k.constants.asm:29@73de97c` |
| `obj_x_pos` | 16 bits, sem sinal | inteira (px) | Posição horizontal do centro do gatilho | `sonic3k.asm:39783@73de97c` |
| `obj_y_pos` | 16 bits, sem sinal | inteira (px) | Posição vertical do centro do gatilho | `sonic3k.asm:39754@73de97c` |
| `obj_subtype` | 8 bits, campo de bits | bits | Configuração de orientação, raio, caminhos e prioridade | `sonic3k.asm:39746@73de97c` |
| `obj_render_flags` | 8 bits, campo de bits | bits | Bit 0 (`render_flags_x_flip`) desativa a troca de colisão | `sonic3k.asm:39866@73de97c` |

## Saídas e efeitos na RAM

| Variável | O que muda | Em que condição | Fonte |
|----------|------------|-----------------|-------|
| `player_top_solid_bit` | Recebe 12 (`$0C`) ou 14 (`$0E`) | Quando o jogador cruza o gatilho transversal dentro do raio de alcance | `sonic3k.asm:39868@73de97c`, `:39872@73de97c` |
| `player_lrb_solid_bit` | Recebe 13 (`$0D`) ou 15 (`$0F`) | Atualizado em conjunto com `player_top_solid_bit` | `sonic3k.asm:39869@73de97c`, `:39873@73de97c` |
| `player_art_tile` | Bit 15 ligado (`$8000`) ou desligado (`$0000`) | Conforme bits 5 ou 6 de `obj_subtype` ao cruzar o gatilho | `sonic3k.asm:39876@73de97c`, `:39879@73de97c` |
| `obj_side_flags` | Registra o lado relativo de P1 e P2 (0 ou 1) | Atualizado a cada cruzamento da linha divisória | `sonic3k.asm:39758@73de97c`, `:39841@73de97c` |

## Constantes

| Nome descritivo | Valor (hex) | Valor convertido | Unidade | Fonte |
|-----------------|-------------|------------------|---------|-------|
| Raio índice 0 | `$0020` | 32 | pixels | `sonic3k.asm:39775@73de97c` |
| Raio índice 1 | `$0040` | 64 | pixels | `sonic3k.asm:39775@73de97c` |
| Raio índice 2 | `$0080` | 128 | pixels | `sonic3k.asm:39775@73de97c` |
| Raio índice 3 | `$0100` | 256 | pixels | `sonic3k.asm:39775@73de97c` |
| Limite de travessia válida | `$0040` | 64 | pixels | `sonic3k.asm:39864@73de97c`, `:39909@73de97c` |
| Bit colisão Caminho 1 Topo | `$0C` | 12 | índice de bit | `sonic3k.asm:39868@73de97c` |
| Bit colisão Caminho 1 Lados/Teto | `$0D` | 13 | índice de bit | `sonic3k.asm:39869@73de97c` |
| Bit colisão Caminho 2 Topo | `$0E` | 14 | índice de bit | `sonic3k.asm:39872@73de97c` |
| Bit colisão Caminho 2 Lados/Teto | `$0F` | 15 | índice de bit | `sonic3k.asm:39873@73de97c` |
| Máscara de desenho | `$7FFF` | 32767 | máscara | `sonic3k.asm:39876@73de97c` |
| Bit alta prioridade | `$8000` | 32768 | máscara | `sonic3k.asm:39879@73de97c` |

Conversões feitas com comandos shell `printf '%d\n' 0x20`, `0x40`, `0x80`, `0x100`, `0x0C`, `0x0D`, `0x0E`, `0x0F`, `0x7FFF`, `0x8000`.

## Estrutura do Subtipo (`obj_subtype`)

O byte de configuração `obj_subtype` do objeto codifica:

- **Bits 1..0 (`subtype & $03`):** Índice do raio de alcance perpendicular à linha do gatilho:
  - `0`: 32 pixels (`$0020`), abrangência total de 64 pixels (`[-32, +32)`).
  - `1`: 64 pixels (`$0040`), abrangência total de 128 pixels (`[-64, +64)`).
  - `2`: 128 pixels (`$0080`), abrangência total de 256 pixels (`[-128, +128)`).
  - `3`: 256 pixels (`$0100`), abrangência total de 512 pixels (`[-256, +256)`).
- **Bit 2 (`subtype & $04`):** Orientação do gatilho:
  - `0`: **Orientação Horizontal** (linha divisória vertical na coordenada X do objeto; o personagem cruza no eixo horizontal, movendo-se para a esquerda ou direita). O alcance perpendicular opera no eixo Y.
  - `1`: **Orientação Vertical** (linha divisória horizontal na coordenada Y do objeto; o personagem cruza no eixo vertical, movendo-se para cima ou para baixo). O alcance perpendicular opera no eixo X.
- **Bit 3 (`subtype & $08`):** Seleção de colisão ao cruzar na Direção Positiva (da esquerda para a direita, ou de cima para baixo):
  - `0`: Atribui **Caminho 1** (`top_solid_bit = 12`, `lrb_solid_bit = 13`).
  - `1`: Atribui **Caminho 2** (`top_solid_bit = 14`, `lrb_solid_bit = 15`).
- **Bit 4 (`subtype & $10`):** Seleção de colisão ao cruzar na Direção Negativa (da direita para a esquerda, ou de baixo para cima):
  - `0`: Atribui **Caminho 1** (`top_solid_bit = 12`, `lrb_solid_bit = 13`).
  - `1`: Atribui **Caminho 2** (`top_solid_bit = 14`, `lrb_solid_bit = 15`).
- **Bit 5 (`subtype & $20`):** Prioridade visual ao cruzar na Direção Positiva:
  - `0`: Mantém prioridade normal do sprite (bit 15 de `player_art_tile` desligado).
  - `1`: Define alta prioridade do sprite (bit 15 de `player_art_tile` ligado).
- **Bit 6 (`subtype & $40`):** Prioridade visual ao cruzar na Direção Negativa:
  - `0`: Mantém prioridade normal do sprite.
  - `1`: Define alta prioridade do sprite.
- **Bit 7 (`subtype & $80`):** Restrição de ativação ao solo:
  - `0`: Funciona independentemente do jogador estar no solo ou no ar.
  - `1`: Ativa **apenas se o jogador estiver no chão** (`Status_InAir == 0`). Se o jogador cruzar a linha estando no ar, nenhuma propriedade é alterada.

## Memória Interna do Objeto (Tabela de Estado do Objeto)

O objeto reserva campos específicos na sua tabela de estado:
- `offset $32`: Valor do raio de alcance perpendicular em pixels (16 bits: 32, 64, 128 ou 256).
- `offset $34`: Indicador do lado do Jogador 1 no quadro anterior (8 bits: 0 = lado esquerdo/superior, 1 = lado direito/inferior).
- `offset $35`: Indicador do lado do Jogador 2 no quadro anterior (8 bits: 0 = lado esquerdo/superior, 1 = lado direito/inferior).

## Comportamento

### 1. Inicialização

1. O objeto define suas dimensões lógicas como 64×64 pixels (`width_pixels = 64`, `height_pixels = 64`), prioridade visual `$0280` e ativa a flag de coordenadas de tela (`render_flags |= 4`).
2. Lê os bits 1..0 de `obj_subtype` e obtém o raio perpendicular da tabela de constantes (32, 64, 128 ou 256 pixels), armazenando em `offset $32`.
3. Determina a orientação pelo bit 2 de `obj_subtype`:
   - **Se orientação horizontal (bit 2 = 0):**
     - Compara `obj_x_pos` com a coordenada X de cada jogador (`player_x_pos`):
       - Se `obj_x_pos >= player_x_pos`: o jogador está à esquerda da linha (ou exatamente sobre ela). O indicador de lado correspondente (`$34` para P1, `$35` para P2) é inicializado em 0.
       - Se `obj_x_pos < player_x_pos`: o jogador está à direita da linha. O indicador de lado é inicializado em 1.
   - **Se orientação vertical (bit 2 = 1):**
     - Compara `obj_y_pos` com a coordenada Y de cada jogador (`player_y_pos`):
       - Se `obj_y_pos >= player_y_pos`: o jogador está acima da linha (ou sobre ela). O indicador de lado é inicializado em 0.
       - Se `obj_y_pos < player_y_pos`: o jogador está abaixo da linha. O indicador de lado é inicializado em 1.
4. Salva o endereço de execução do laço principal do objeto.

### 2. Execução a Cada Quadro

A cada quadro, o objeto avalia a condição de travessia individualmente para o Jogador 1 e para o Jogador 2:

#### Caso A: Orientação Horizontal (bit 2 = 0)

1. **Se o indicador de lado prévio for 0 (jogador estava à esquerda):**
   - Se a coordenada X atual do jogador for menor que `obj_x_pos`, o jogador permanece à esquerda: nenhum efeito é aplicado e a verificação encerra.
   - Se a coordenada X atual do jogador for maior ou igual a `obj_x_pos`, ocorreu uma travessia da esquerda para a direita (Direção Positiva):
     - Atualiza o indicador de lado do jogador para 1.
     - **Teste de raio vertical:** verifica se a coordenada Y do jogador está no intervalo `[obj_y_pos - raio, obj_y_pos + raio)`. Se estiver fora dos limites verticais, a travessia não produz efeito.
     - **Teste de estado aéreo:** se o bit 7 de `obj_subtype` for 1 e o jogador estiver no ar (`Status_InAir == 1`), a travessia é ignorada.
     - **Teste de proximidade horizontal:** calcula a distância absoluta horizontal `dist_x = abs(player_x_pos - obj_x_pos)`. Se `dist_x >= 64` pixels, o movimento é considerado deslocamento anômalo ou teletransporte e não produz efeito.
     - **Aplicação dos efeitos:**
       - Se o bit 0 de `obj_render_flags` for zero (sem inversão/espelhamento horizontal):
         - Se o bit 3 de `obj_subtype` for zero: atribui Caminho 1 (`player_top_solid_bit = 12`, `player_lrb_solid_bit = 13`).
         - Se o bit 3 de `obj_subtype` for um: atribui Caminho 2 (`player_top_solid_bit = 14`, `player_lrb_solid_bit = 15`).
       - Limpa o bit 15 de alta prioridade de `player_art_tile` (`player_art_tile &= $7FFF`).
       - Se o bit 5 de `obj_subtype` for um: liga o bit 15 de alta prioridade (`player_art_tile |= $8000`).

2. **Se o indicador de lado prévio for 1 (jogador estava à direita):**
   - Se a coordenada X atual do jogador for maior ou igual a `obj_x_pos`, o jogador permanece à direita: nenhum efeito é aplicado.
   - Se a coordenada X atual do jogador for menor que `obj_x_pos`, ocorreu uma travessia da direita para a esquerda (Direção Negativa):
     - Atualiza o indicador de lado do jogador para 0.
     - **Teste de raio vertical:** verifica se a coordenada Y do jogador está no intervalo `[obj_y_pos - raio, obj_y_pos + raio)`. Se fora, ignora.
     - **Teste de estado aéreo:** se o bit 7 de `obj_subtype` for 1 e o jogador estiver no ar, ignora.
     - **Teste de proximidade horizontal:** se `abs(player_x_pos - obj_x_pos) >= 64` pixels, ignora.
     - **Aplicação dos efeitos:**
       - Se o bit 0 de `obj_render_flags` for zero:
         - Se o bit 4 de `obj_subtype` for zero: atribui Caminho 1 (`player_top_solid_bit = 12`, `player_lrb_solid_bit = 13`).
         - Se o bit 4 de `obj_subtype` for um: atribui Caminho 2 (`player_top_solid_bit = 14`, `player_lrb_solid_bit = 15`).
       - Limpa o bit 15 de alta prioridade de `player_art_tile` (`player_art_tile &= $7FFF`).
       - Se o bit 6 de `obj_subtype` for um: liga o bit 15 de alta prioridade (`player_art_tile |= $8000`).

#### Caso B: Orientação Vertical (bit 2 = 1)

O processamento é idêntico e simétrico ao horizontal, invertendo os papéis dos eixos X e Y:
1. A travessia de cima para baixo (Direção Positiva, mudando de lado 0 para 1 quando `player_y_pos >= obj_y_pos`) testa o raio horizontal `[obj_x_pos - raio, obj_x_pos + raio)`, proximidade vertical `< 64` px, aplica o caminho definido pelo bit 3 e prioridade pelo bit 5.
2. A travessia de baixo para cima (Direção Negativa, mudando de lado 1 para 0 quando `player_y_pos < obj_y_pos`) testa o raio horizontal, proximidade vertical `< 64` px, aplica o caminho definido pelo bit 4 e prioridade pelo bit 6.

### 3. Descarte por Distância

Ao término do teste para ambos os jogadores, a rotina invoca `Delete_Sprite_If_Not_In_Range`. Se o gatilho estiver a mais de uma tela de distância da câmera ativa nos eixos horizontal ou vertical, ele é descarregado da memória de objetos.

## Aritmética e Precisão

- Comparações de posição utilizam inteiros de 16 bits baseados na parte inteira das coordenadas (`player_x_pos` e `player_y_pos`). A parte fracionária de subpixel (8 bits inferiores) é ignorada.
- O teste de abrangência transversal avalia o intervalo semiaberto `[centro - raio, centro + raio)`.
- O teste de proximidade longitudinal avalia se o deslocamento absoluto em relação ao centro é estritamente menor que 64 pixels (`abs(pos - centro) < 64`).
- Modificação dos bits de colisão ocorre exclusivamente por atribuição direta dos valores inteiros de índice de bit: 12, 13, 14 ou 15.

## Casos de Borda

1. **Personagem gerado exatamente sobre o gatilho (`player_x_pos == obj_x_pos`):** a comparação inicial considera o lado como 0. No quadro seguinte, se o jogador permanecer na mesma posição ou avançar para a direita, uma travessia é detectada e o lado torna-se 1.
2. **Atravessamento por pulo alto com bit 7 ativo:** personagens que saltam por cima de um gatilho configurado com `subtype & $80` não sofrem alteração de caminho nem de prioridade, impedindo que atalhos aéreos troquem a colisão incorretamente.
3. **Teletransporte por mola ou dano (`distancia >= 64 px`):** movimentos com velocidade horizontal ou vertical excessiva que façam o jogador atravessar a linha com salto maior ou igual a 64 pixels em um único quadro têm a atualização de caminho bloqueada pela trava de proximidade.
4. **Objeto com espelhamento horizontal no layout (`obj_render_flags & 1 != 0`):** a colisão física é preservada intacta (não altera `top_solid_bit` nem `lrb_solid_bit`), mas a alternância de prioridade visual de `player_art_tile` continua em pleno funcionamento.

## Bugs do Original

Nenhum bug reportado nesta rotina na skdisasm sob flags `FixBugs`. A rotina comporta-se de maneira idêntica entre o Sonic 3 isolado e o Sonic 3 & Knuckles.

## Situação de Jogo que Exercita a Rotina

1. **Looping 360° em Angel Island Ato 1:** Sonic corre no piso principal da floresta (Caminho 1), entra na curvatura do looping e cruza o `Obj_PathSwap` horizontal. Ao passar, seu plano de colisão é comutado para o Caminho 2 (permitindo andar pelo teto e pista invertida sem colidir com as paredes de trás). Ao sair do looping, outro gatilho o reconduz ao Caminho 1.
2. **Ponte de cipós suspensa em Angel Island Ato 1:** Sonic caminha pela ponte inferior (Caminho 1). Ao saltar na ponte superior suspensa, um gatilho vertical comuta seus sensores para o Caminho 2, permitindo apoiar-se no piso da ponte superior sem atravessá-la.

## Vetores de Teste Sintéticos

| Caso | Entradas | Saídas esperadas | Como foi calculado |
|------|----------|------------------|--------------------|
| VT-PS1 (Horizontal esq -> dir para Caminho 2) | `obj_x_pos = 1000`, `obj_y_pos = 500`, `obj_subtype = $08` (raio = 32, horizontal, dir pos = Caminho 2), `obj_side = 0`. Jogador avança de `x = 995` para `x = 1005`, com `y = 500`, no chão (`Status_InAir = 0`), `top_solid = 12`, `lrb_solid = 13`, `art_tile = $0100`. | `obj_side = 1`, `player_top_solid_bit = 14`, `player_lrb_solid_bit = 15`, `player_art_tile = $0100`. | Travessia válida da esquerda para a direita dentro do raio vertical (distância vertical 0 <= 32). Bit 3 ativo seleciona Caminho 2. Bit 5 inativo preserva prioridade normal. |
| VT-PS2 (Horizontal dir -> esq para Caminho 1) | `obj_x_pos = 1000`, `obj_y_pos = 500`, `obj_subtype = $08` (dir neg = Caminho 1), `obj_side = 1`. Jogador recua de `x = 1005` para `x = 995`, com `y = 500`, `top_solid = 14`, `lrb_solid = 15`. | `obj_side = 0`, `player_top_solid_bit = 12`, `player_lrb_solid_bit = 13`, `player_art_tile = $0100`. | Travessia válida da direita para a esquerda. Bit 4 desligado seleciona Caminho 1. |
| VT-PS3 (Fora do raio vertical) | Mesmas condições de VT-PS1, porém jogador cruza em `y = 540` (`abs(540 - 500) = 40 > 32`). | `obj_side = 1`, `player_top_solid_bit = 12` (inalterado), `player_lrb_solid_bit = 13` (inalterado). | O lado é atualizado para 1, mas como a coordenada Y excede o raio de 32 pixels, nenhuma modificação de colisão é efetuada. |
| VT-PS4 (Filtro de apenas solo com jogador no ar) | `obj_x_pos = 1000`, `obj_y_pos = 500`, `obj_subtype = $88` (bit 7 ativo = apenas solo), `obj_side = 0`. Jogador cruza em `x = 1005`, `y = 500`, mas com `Status_InAir = 1`. | `obj_side = 1`, `player_top_solid_bit = 12` (inalterado), `player_lrb_solid_bit = 13` (inalterado). | Com bit 7 ativo, o estado aéreo bloqueia a aplicação da colisão. |
| VT-PS5 (Deslocamento anômalo >= 64 pixels) | `obj_x_pos = 1000`, `obj_y_pos = 500`, `obj_side = 0`. Jogador salta instantaneamente de `x = 930` para `x = 1070` (`abs(1070 - 1000) = 70 >= 64`). | `obj_side = 1`, `player_top_solid_bit = 12` (inalterado), `player_lrb_solid_bit = 13` (inalterado). | O teste de proximidade longitudinal falha (`dist >= 64`), impedindo a troca de colisão. |
| VT-PS6 (Orientação vertical com alta prioridade visual) | `obj_x_pos = 600`, `obj_y_pos = 800`, `obj_subtype = $24` (vertical, raio = 32, bit 5 ativo = alta prioridade), `obj_side = 0`. Jogador desce de `y = 795` para `y = 805`, com `x = 600`, `art_tile = $0050`. | `obj_side = 1`, `player_top_solid_bit = 12`, `player_lrb_solid_bit = 13`, `player_art_tile = $8050`. | Travessia de cima para baixo em gatilho vertical. Bit 5 ativo liga o bit 15 de prioridade de sprite (`$8000`). |
| VT-PS7 (Espelhamento horizontal inibe colisão) | Mesmas condições de VT-PS1, porém `obj_render_flags = $05` (bit 0 ativo). `obj_subtype = $28` (Caminho 2 + alta prioridade). | `obj_side = 1`, `player_top_solid_bit = 12` (inalterado), `player_lrb_solid_bit = 13` (inalterado), `player_art_tile = $8100`. | Com `render_flags` com bit 0 ativo, a colisão não é alterada, mas o bit 15 de alta prioridade é aplicado com sucesso. |

## Dependências de Hardware

- **VDP Sprite Priority (bit 15 de art_tile):** no Mega Drive, o bit 15 da palavra de definição do sprite indica se o sprite é desenhado com alta prioridade (na frente dos planos de fundo A e B, a menos que estes também tenham o bit de alta prioridade setado no tilemap) (`docs/research/hardware.md:120-135`). O `Obj_PathSwap` manipula esse bit diretamente na variável `art_tile` do jogador para efeitos de sobreposição de planos.

## Perguntas em Aberto

Nenhuma pendência técnica. O comportamento de colisão e alternância de prioridade é determinístico e totalmente especificado.

## Fontes

- `sonic3k.asm:39739-40058@73de97c` — implementação completa de `Obj_PathSwap`, `Map_PathSwap`, tabelas de raios e rotinas de checagem.
- `sonic3k.constants.asm:77-78@73de97c` — definições de `top_solid_bit` e `lrb_solid_bit`.
- `s3.asm:37376-37695@73de97c` — implementação em Sonic 3 isolado (idêntica).
- Data de acesso: 2026-11-09.
