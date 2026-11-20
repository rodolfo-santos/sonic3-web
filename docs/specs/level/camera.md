# Subsistema de câmera e limites dinâmicos (`MoveCameraX`, `MoveCameraY`, `Resize_MaxYFromX`, `AIZ1_Resize`)

| Campo | Valor |
|-------|-------|
| Dono | Analista de Disassembly (`docs/KICKOFF.md:87`) |
| Tarefa | D3 (c) — subsistema de câmera e limites dinâmicos de fase (`docs/KICKOFF.md:169-172`, `docs/specs/INDEX.md`, seção 6.1) |
| Status | aprovada pela Gerente de Engenharia em 2026-11-07 |
| Atualizado em | 2026-11-07 |
| Fontes | `sonic3k.asm:38315-38626@73de97c`, `sonic3k.asm:38801-38847@73de97c`, `sonic3k.asm:38899-39050@73de97c`, `sonic3k.asm:39569-39585@73de97c`; `s3.asm:31608-31880@73de97c`, `s3.asm:32056-32095@73de97c`, `s3.asm:32766-32782@73de97c`; `sonic3k.constants.asm:343-344@73de97c`, `sonic3k.constants.asm:359-394@73de97c`, `sonic3k.constants.asm:427-430@73de97c` |
| Escopo | Amortecimento horizontal suave (`MoveCameraX`) com janela morta e atraso de histórico (`H_scroll_frame_offset`), amortecimento vertical suave (`MoveCameraY`) com janela morta aérea e filtragem por velocidade/estado, ajuste de limites dinâmicos de fase (`Do_ResizeEvents`, `Resize_MaxYFromX`) e tabela de limites da Angel Island Ato 1 (`AIZ1_Resize`) |

---

## 1. Visão geral e ordem de execução no quadro

A atualização da câmera ocorre a cada quadro dentro de `DeformBgLayer` (`sonic3k.asm:38315-38398@73de97c`), logo após a integração de física do jogador:

1. Se `Deform_lock != 0` ou `Scroll_lock != 0`, a movimentação da câmera é ignorada (`sonic3k.asm:38316-38329@73de97c`).
2. **Eixo horizontal (`MoveCameraX`, `sonic3k.asm:38404-38469@73de97c`):** avalia a posição horizontal do jogador em relação à câmera atual. Se o jogador estiver dentro da janela morta central (entre `144` e `159` pixels na tela), a câmera X não se move. Fora dessa faixa, desloca a câmera suavemente à esquerda ou à direita em até `24` pixels por quadro (respeitando os limites `Camera_min_X_pos` e `Camera_max_X_pos`) e grava a velocidade resultante em `H_scroll_amount`. Caso `H_scroll_frame_offset != 0`, a câmera utiliza a posição histórica gravada no buffer circular `Pos_table`.
3. **Eixo vertical (`MoveCameraY`, `sonic3k.asm:38475-38626@73de97c`):** avalia a distância vertical do jogador ao topo da tela frente a `Distance_from_top` (padrão de `96` pixels). No solo, a câmera acompanha o jogador a até `6` pixels por quadro (ou até `24` pixels por quadro se a velocidade no solo for alta ou se o rolamento rápido estiver ativo). No ar, aplica uma janela morta vertical de `64` pixels (`±32` pixels em torno do alvo), impedindo oscilações verticais incômodas durante pulos normais.
4. **Limites dinâmicos de fase (`Do_ResizeEvents`, `sonic3k.asm:38801-38847@73de97c`):** chama a rotina específica da zona/ato atual (`AIZ1_Resize`, etc.). Em seguida, se `Camera_max_Y_pos != Camera_target_max_Y_pos`, interpola gradualmente o limite inferior a `2` pixels por quadro (ou `8` pixels por quadro caso o jogador esteja caindo no ar próximo ao fundo da tela).

---

## 2. Entradas, saídas e variáveis de RAM

Variáveis padronizadas em `docs/specs/RAM_MAP.md`:

| Símbolo | Endereço | Largura | Formato | Sinal | Significado | Fonte |
|---------|----------|---------|---------|-------|-------------|-------|
| `H_scroll_amount` | `$FFEE00` | 16 bits | `8.8` | sim | Deslocamento horizontal sofrido pela câmera no último quadro (`pixels * 256`) | `sonic3k.constants.asm:360@73de97c` |
| `V_scroll_amount` | `$FFEE02` | 16 bits | `8.8` | sim | Deslocamento vertical sofrido pela câmera no último quadro (`pixels * 256`) | `sonic3k.constants.asm:361@73de97c` |
| `Scroll_lock` | `$FFEE0A` | 8 bits | int | não | Trava de rolagem; se diferente de zero, desativa o movimento de câmera | `sonic3k.constants.asm:366@73de97c` |
| `Camera_target_max_Y_pos` | `$FFEE12` | 16 bits | int | não | Limite inferior alvo de Y da câmera (em pixels) | `sonic3k.constants.asm:371@73de97c` |
| `Camera_min_X_pos` | `$FFEE14` | 16 bits | int | não | Limite esquerdo de X da câmera (em pixels) | `sonic3k.constants.asm:372@73de97c` |
| `Camera_max_X_pos` | `$FFEE16` | 16 bits | int | não | Limite direito de X da câmera (em pixels) | `sonic3k.constants.asm:373@73de97c` |
| `Camera_min_Y_pos` | `$FFEE18` | 16 bits | int | não | Limite superior de Y da câmera (em pixels) | `sonic3k.constants.asm:374@73de97c` |
| `Camera_max_Y_pos` | `$FFEE1A` | 16 bits | int | não | Limite inferior efetivo atual de Y da câmera (em pixels) | `sonic3k.constants.asm:375@73de97c` |
| `H_scroll_frame_offset` | `$FFEE24` | 16 bits | int | não | Atraso horizontal da câmera em múltiplos de 256 no histórico de posição | `sonic3k.constants.asm:380@73de97c` |
| `Pos_table_index` | `$FFEE26` | 16 bits | int | não | Índice circular atual no buffer de histórico de posições (`Pos_table`) | `sonic3k.constants.asm:381@73de97c` |
| `Distance_from_top` | `$FFEE2C` | 16 bits | int | não | Distância vertical alvo do jogador ao topo da tela (em pixels, padrão 96) | `sonic3k.constants.asm:384@73de97c` |
| `Deform_lock` | `$FFEE30` | 8 bits | int | não | Trava do gerenciador de deformação/câmera | `sonic3k.constants.asm:386@73de97c` |
| `Camera_max_Y_pos_changing` | `$FFEE32` | 8 bits | int | não | Sinaliza que o limite inferior de Y está em processo de alteração gradual | `sonic3k.constants.asm:388@73de97c` |
| `Dynamic_resize_routine` | `$FFEE33` | 8 bits | int | não | Contador de sub-rotina de redimensionamento da fase atual | `sonic3k.constants.asm:389@73de97c` |
| `Fast_V_scroll_flag` | `$FFEE39` | 8 bits | int | não | Se diferente de zero, permite velocidade vertical máxima de 24 px/quadro no solo | `sonic3k.constants.asm:391@73de97c` |
| `Camera_X_pos` | `$FFEE78` | 32 bits | `16.16` | não | Posição horizontal absoluta da câmera (palavra alta = pixel inteiro) | `sonic3k.constants.asm:427@73de97c` |
| `Camera_Y_pos` | `$FFEE7C` | 32 bits | `16.16` | não | Posição vertical absoluta da câmera (palavra alta = pixel inteiro) | `sonic3k.constants.asm:428@73de97c` |
| `Pos_table` | `$FFE500` | 256 bytes | tabela | - | Buffer circular de 64 entradas de 4 bytes (X palavra, Y palavra) gravadas a cada quadro | `sonic3k.constants.asm:343@73de97c` |
| `Teleport_active_flag` | `$FFF638` | 8 bits | int | não | Flag de teletransporte ativo (resquício de Sonic 2; congela a câmera se != 0) | `sonic3k.constants.asm:568@73de97c` |

---

## 3. Movimentação horizontal da câmera (`MoveCameraX`, `sonic3k.asm:38404-38469@73de97c`)

### 3.1. Pré-condições e leitura da posição X do jogador

1. Se `Teleport_active_flag != 0`: retorna imediatamente sem mover a câmera horizontalmente (`sonic3k.asm:38406-38407@73de97c`).
2. **Resolução de `H_scroll_frame_offset` (`sonic3k.asm:38408-38420@73de97c`):**
   - Se `H_scroll_frame_offset == 0`:
     A posição horizontal alvo é a coordenada X atual do jogador (`player_x_pos`, palavra alta inteira em pixels).
   - Se `H_scroll_frame_offset != 0`:
     1. Subtrai `$0100` (256 unidades) de `H_scroll_frame_offset`: `H_scroll_frame_offset = H_scroll_frame_offset - $0100`.
     2. Extrai o byte alto atual: `offset_frames = (H_scroll_frame_offset >> 8) & $FF`.
     3. Calcula o deslocamento em bytes no buffer circular:
        `bytes_back = (offset_frames * 4) + 4`.
     4. Lê o índice de gravação atual `Pos_table_index` e subtrai `bytes_back` em módulo 256:
        `hist_index = (Pos_table_index - bytes_back) & $FF`.
     5. Lê a palavra de 16 bits em `Pos_table[hist_index]` e mascara o bit 15:
        `target_x = Pos_table_read_word(hist_index) & $7FFF`.
     6. Utiliza `target_x` como a coordenada X alvo do jogador neste quadro.

### 3.2. Janela morta (dead zone) e amortecimento horizontal

Com `target_x` e a coordenada atual da câmera `Camera_X_pos` (palavra inteira em pixels):

1. Calcula a posição relativa na tela:
   `player_screen_x = target_x - Camera_X_pos`.
2. Calcula o desvio em relação ao início da janela morta:
   `diff_left = player_screen_x - 144` (`$90`).
3. **Se `diff_left < 0` (isto é, `player_screen_x < 144` pixels, jogador à esquerda da janela morta, `sonic3k.asm:38438-38449@73de97c`):**
   - Limita o passo à esquerda no máximo em `24` pixels por quadro (constante `-24` em `sonic3k.asm:38439@73de97c`):
     `step_x = max(-24, diff_left)`.
   - Calcula a posição candidata da câmera:
     `new_cam_x = Camera_X_pos + step_x`.
   - Limita contra o limite esquerdo da fase:
     `new_cam_x = max(Camera_min_X_pos, new_cam_x)`.
4. **Se `diff_left >= 0`:**
   - Calcula o desvio em relação ao fim da janela morta (`144 + 16 = 160` pixels):
     `diff_right = diff_left - 16 = player_screen_x - 160` (`sonic3k.asm:38430@73de97c`).
   - **Se `diff_right >= 0` (isto é, `player_screen_x >= 160` pixels, jogador à direita da janela morta, `sonic3k.asm:38451-38461@73de97c`):**
     - Limita o passo à direita no máximo em `24` pixels por quadro (constante `+24` em `sonic3k.asm:38452@73de97c`):
       `step_x = min(24, diff_right)`.
     - Calcula a posição candidata da câmera:
       `new_cam_x = Camera_X_pos + step_x`.
     - Limita contra o limite direito da fase:
       `new_cam_x = min(Camera_max_X_pos, new_cam_x)`.
   - **Se `diff_right < 0` (isto é, `144 <= player_screen_x < 160` pixels, jogador dentro da janela morta, `sonic3k.asm:38432-38435@73de97c`):**
     - A câmera não se move:
       `H_scroll_amount = 0`.
     - Retorna sem alterar `Camera_X_pos`.

### 3.3. Atualização de `Camera_X_pos` e `H_scroll_amount` (`sonic3k.asm:38463-38468@73de97c`)

Quando a câmera se move (`new_cam_x != Camera_X_pos`):

1. Calcula a diferença de deslocamento sofrida em pixels:
   `delta_x = new_cam_x - Camera_X_pos`.
2. Converte para o formato em ponto fixo `8.8` deslocando 8 bits à esquerda:
   `H_scroll_amount = (delta_x << 8) & $FFFF`.
3. Grava a nova posição inteira da câmera:
   `Camera_X_pos = new_cam_x`.

> [!NOTE]
> Enquanto jogos anteriores (Sonic 1 e Sonic 2) utilizavam um limite de 16 pixels por quadro na rolagem horizontal, o código do Sonic 3 & Knuckles em `sonic3k.asm:38439@73de97c` e `:38452@73de97c` compara explicitamente com `-$18` e `$18` (`24` pixels decimais por quadro). Esse teto maior permite acompanhar velocidades de corrida mais elevadas sem que o jogador seja empurrado contra a borda da tela.

---

## 4. Movimentação vertical da câmera (`MoveCameraY`, `sonic3k.asm:38475-38626@73de97c`)

### 4.1. Cálculo do alvo e compensação de rolagem

1. Obtém a posição Y inteira do jogador na fase (`player_y_pos`, palavra alta inteira) e subtrai a posição Y inteira atual da câmera (`Camera_Y_pos`, palavra alta inteira):
   `player_screen_y = player_y_pos - Camera_Y_pos` (`sonic3k.asm:38477-38478@73de97c`).
2. Se o modo de embrulho vertical de fase estiver ativo (`Camera_min_Y_pos == -$100`), aplica a máscara `Screen_Y_wrap_value`:
   `player_screen_y = player_screen_y & Screen_Y_wrap_value` (`sonic3k.asm:38479-38481@73de97c`).
3. **Compensação de rolagem (`sonic3k.asm:38484-38486@73de97c`):**
   - Se o jogador estiver rolando (bit 2 `Status_Roll` de `player_status` ligado):
     Subtrai `5` pixels: `player_screen_y = player_screen_y - 5`.
   - *Motivo físico:* ao rolar, a metade da altura vertical do Sonic encolhe de `19` para `14` pixels e seu centro Y é deslocado 5 pixels para baixo. Subtrair 5 pixels compensa essa diferença e impede que a câmera oscile verticalmente ao iniciar ou terminar uma rolagem.
4. Carrega a distância vertical alvo:
   `target_dist = Distance_from_top` (padrão de `96` pixels = `$0060`; em modo competição de tela dividida é dividida por 2: `target_dist = target_dist >> 1`, `sonic3k.asm:38489-38493@73de97c`).
   Sentido: quanto **maior** `Distance_from_top`, mais **abaixo** na tela fica o jogador e mais a câmera mostra o que está **acima**. Olhar para cima leva o valor a `$C8`; agachar leva a `8` (`docs/specs/player/sonic-move.md`, passo de olhar/agachar).

### 4.2. Ramo no ar (`Status_InAir == 1`, `sonic3k.asm:38495-38505@73de97c`)

Se o bit 1 (`Status_InAir`) de `player_status` estiver ligado:

1. Calcula o desvio vertical inicial somando `32` pixels (`$20`) e subtraindo `target_dist`:
   `diff_air = player_screen_y + 32 - target_dist` (`sonic3k.asm:38497-38498@73de97c`).
2. Avalia a janela morta aérea de `64` pixels (`target_dist - 32 <= player_screen_y < target_dist + 32`):
   - **Borda superior (`sonic3k.asm:38499@73de97c`):**
     Se `diff_air < 0` (isto é, `player_screen_y < target_dist - 32`), ocorre borrow (`bcs`). O jogador subiu além da borda superior da janela morta.
     Nenhum ajuste adicional é feito: o valor em `step_candidate = diff_air` é negativo e representa exatamente a distância em pixels acima da borda superior (`player_screen_y - (target_dist - 32)`). Desvia imediatamente para a aplicação de velocidade aérea (passo 4).
   - **Borda inferior (`sonic3k.asm:38500-38501@73de97c`):**
     Se `diff_air >= 0`, o código subtrai `64` pixels (`$40`) de `diff_air`:
     `step_candidate = diff_air - 64 = player_screen_y - (target_dist + 32)`.
     Se não houver borrow (`bcc`, isto é, `diff_air >= 64`, ou seja, `player_screen_y >= target_dist + 32`), o jogador caiu além da borda inferior da janela morta.
     O valor em `step_candidate` já possui os `64` pixels subtraídos e representa a distância positiva em pixels abaixo da borda inferior. Desvia imediatamente para a aplicação de velocidade aérea (passo 4).
3. **Se estiver dentro da janela morta (`target_dist - 32 <= player_screen_y < target_dist + 32`, `sonic3k.asm:38502-38515@73de97c`):**
   - Se `Camera_max_Y_pos_changing != 0`:
     Zera `Camera_max_Y_pos_changing = 0` e prossegue para o ajuste de limites (seção 4.4).
   - Caso contrário:
     Define `V_scroll_amount = 0` e retorna imediatamente sem mover a câmera verticalmente.
4. **Aplicação de velocidade e saturação aérea (`sonic3k.asm:38548-38555@73de97c`):**
   A velocidade máxima vertical no ar é de `24` pixels por quadro (`max_speed = $1800` em formato `8.8`).
   - Se `step_candidate > 24`: desloca a câmera para baixo na velocidade máxima de `+24` pixels por quadro (`sonic3k.asm:38550@73de97c`, `sonic3k.asm:38590-38595@73de97c`).
   - Se `step_candidate < -24`: desloca a câmera para cima na velocidade máxima de `-24` pixels por quadro (`sonic3k.asm:38551@73de97c`, `sonic3k.asm:38569-38575@73de97c`).
   - Se `-24 <= step_candidate <= 24`: desloca a câmera proporcionalmente em exatamente `step_candidate` pixels (`sonic3k.asm:38553@73de97c`, `sonic3k.asm:38560-38565@73de97c`).

### 4.3. Ramo no solo (`Status_InAir == 0`, `sonic3k.asm:38508-38545@73de97c`)

Se o bit 1 (`Status_InAir`) de `player_status` estiver desligado:

1. Calcula a diferença vertical:
   `diff_y = player_screen_y - target_dist` (`sonic3k.asm:38508@73de97c`).
2. Se `diff_y == 0`:
   - Se `Camera_max_Y_pos_changing != 0`: zera o flag e prossegue para os limites.
   - Caso contrário: define `V_scroll_amount = 0` e retorna.
3. Se `diff_y != 0`:
   - **Caso 3A: `Distance_from_top == 96` (`$0060`, altura normal, sem olhar para cima ou agachar, `sonic3k.asm:38519-38536@73de97c`):**
     - Se `Fast_V_scroll_flag != 0` OU `abs(player_ground_vel) >= $0800` (`8,0` pixels/quadro):
       Velocidade vertical máxima rápida: `max_speed = $1800` (`24` pixels/quadro em `8.8`, `sonic3k.asm:38548@73de97c`).
       - Se `diff_y > 24`: move para baixo a 24 px/quadro.
       - Se `diff_y < -24`: move para cima a 24 px/quadro.
       - Se `-24 <= diff_y <= 24`: move exatamente `diff_y` pixels.
     - Caso contrário (`abs(player_ground_vel) < $0800` e rolamento normal):
       Velocidade vertical suave: `max_speed = $0600` (`6` pixels/quadro em `8.8`, `sonic3k.asm:38530@73de97c`).
       - Se `diff_y > 6`: move para baixo a 6 px/quadro.
       - Se `diff_y < -6`: move para cima a 6 px/quadro.
       - Se `-6 <= diff_y <= 6`: move exatamente `diff_y` pixels.
   - **Caso 3B: `Distance_from_top != 96` (olhando para cima ou agachado, `sonic3k.asm:38539-38545@73de97c`):**
     - Velocidade vertical lenta: `max_speed = $0200` (`2` pixels/quadro em `8.8`, `sonic3k.asm:38539@73de97c`).
     - Se `diff_y > 2`: move para baixo a 2 px/quadro.
     - Se `diff_y < -2`: move para cima a 2 px/quadro.
     - Se `-2 <= diff_y <= 2`: move exatamente `diff_y` pixels.

### 4.4. Aplicação do movimento vertical e limites (`sonic3k.asm:38561-38626@73de97c`)

1. Adiciona o deslocamento calculado à posição Y inteira da câmera (palavra alta de `Camera_Y_pos`).
2. Limita contra `Camera_min_Y_pos` no topo e contra `Camera_max_Y_pos` na base:
   - Se `new_cam_y < Camera_min_Y_pos`: trava em `Camera_min_Y_pos` (ou aplica o embrulho vertical se ativo).
   - Se `new_cam_y > Camera_max_Y_pos`: trava em `Camera_max_Y_pos`.
3. Calcula a velocidade resultante `V_scroll_amount`:
   `delta_y = new_cam_y - Camera_Y_pos` (convertido para `8.8`).
4. Atualiza a posição em 32 bits de `Camera_Y_pos` em ponto fixo `16.16`.

---

## 5. Limites dinâmicos de fase (`Do_ResizeEvents`, `Resize_MaxYFromX` e `AIZ1_Resize`)

### 5.1. Mecânica de `Resize_MaxYFromX` (`sonic3k.asm:39569-39585@73de97c`)

A rotina recebe um ponteiro para uma tabela de entradas de 32 bits ordenadas por X crescente e avalia a posição atual `Camera_X_pos`:

- Cada entrada possui:
  - Palavra alta (16 bits): informação de Y alvo e flag de snap instantâneo.
  - Palavra baixa (16 bits): coordenada X limite da seção.
- O algoritmo percorre a tabela até encontrar a primeira entrada onde `Camera_X_pos <= X_limite`.
- **Avaliação do bit 15 da palavra alta:**
  - **Se o bit 15 for 1 (`$8000` setado, `sonic3k.asm:39577-39580@73de97c`):**
    Mascara o bit 15 (`Y_val = Y_info & $7FFF`).
    Grava **imediatamente** em ambos `Camera_max_Y_pos = Y_val` e `Camera_target_max_Y_pos = Y_val`. O limite inferior muda no mesmo quadro sem interpolação lenta.
  - **Se o bit 15 for 0 (`sonic3k.asm:39582-39584@73de97c`):**
    Grava apenas `Camera_target_max_Y_pos = Y_info`. A interpolação gradual fica a cargo de `Do_ResizeEvents`.

### 5.2. Tabela de limites de Y da Angel Island Ato 1 (`sonic3k.asm:39043-39050@73de97c`)

Na Angel Island Ato 1, durante a Selva Principal (`Dynamic_resize_routine >= 4`, `sonic3k.asm:38980-39050@73de97c`), a tabela consultada contém 6 patamares:

| Faixa de `Camera_X_pos` | Palavra de Y (hex) | Bit 15 | Limite Y resultante (dec) | Limite Y resultante (hex) | Comportamento de transição |
|-------------------------|-------------------:|:------:|--------------------------:|--------------------------:|----------------------------|
| `Camera_X_pos <= $1650` (5712 px) | `$8390` | 1 | `912` px | `$0390` | Snap imediato de `Camera_max_Y_pos` e alvo |
| `$1650 < Camera_X_pos <= $1B00` (6912 px) | `$83B0` | 1 | `944` px | `$03B0` | Snap imediato de `Camera_max_Y_pos` e alvo |
| `$1B00 < Camera_X_pos <= $2000` (8192 px) | `$8430` | 1 | `1072` px | `$0430` | Snap imediato de `Camera_max_Y_pos` e alvo |
| `$2000 < Camera_X_pos <= $2B00` (11008 px) | `$84C0` | 1 | `1216` px | `$04C0` | Snap imediato de `Camera_max_Y_pos` e alvo |
| `$2B00 < Camera_X_pos <= $2D80` (11648 px) | `$83B0` | 1 | `944` px | `$03B0` | Snap imediato de `Camera_max_Y_pos` e alvo |
| `Camera_X_pos > $2D80` | `$82E0` | 1 | `736` px | `$02E0` | Snap imediato de `Camera_max_Y_pos` e alvo (arena do miniboss) |

### 5.3. Interpolação gradual por `Do_ResizeEvents` (`sonic3k.asm:38813-38847@73de97c`)

Quando uma rotina de fase altera `Camera_target_max_Y_pos` sem o bit 15, ou quando os limites diferem:

1. Se `Camera_target_max_Y_pos == Camera_max_Y_pos`: não há ajuste pendente.
2. **Se `Camera_target_max_Y_pos > Camera_max_Y_pos` (expansão do limite para baixo, `sonic3k.asm:38833-38846@73de97c`):**
   - Passo padrão: `step = +2` pixels por quadro.
   - **Aceleração para queda no ar:** se `Camera_Y_pos + 8 >= Camera_max_Y_pos` E o jogador 1 estiver no ar (`Status_InAir == 1`):
     O passo é quadruplicado: `step = step * 4 = +8` pixels por quadro.
   - Aplica: `Camera_max_Y_pos = Camera_max_Y_pos + step`.
   - Liga o flag `Camera_max_Y_pos_changing = 1`.
3. **Se `Camera_target_max_Y_pos < Camera_max_Y_pos` (redução do limite para cima, `sonic3k.asm:38818-38828@73de97c`):**
   - Passo padrão: `step = -2` pixels por quadro.
   - Se a posição atual da câmera estiver abaixo do novo alvo (`Camera_Y_pos > Camera_target_max_Y_pos`):
     Ajusta preliminarmente `Camera_max_Y_pos = Camera_Y_pos & $FFFE`.
   - Aplica: `Camera_max_Y_pos = Camera_max_Y_pos - 2`.
   - Liga o flag `Camera_max_Y_pos_changing = 1`.

---

## 6. Vetores de teste sintéticos (`CAM-1` a `CAM-5`)

Vetores construídos manualmente para conferência de determinismo na engine, sem dados proprietários da ROM.

### Vetor `CAM-1` — Janela morta e rolagem horizontal proporcional/saturada (`MoveCameraX`)

- **Cenário:** `Camera_X_pos = 1000`, `Camera_min_X_pos = 100`, `Camera_max_X_pos = 5000`, `H_scroll_frame_offset = 0`, `Teleport_active_flag = 0`.
- **Passo 1 (Dentro da janela morta):**
  - Jogador em `player_x_pos = 1150`.
  - Posição na tela: `player_screen_x = 1150 - 1000 = 150`.
  - Como `144 <= 150 < 160`, a câmera não se move:
    `Camera_X_pos = 1000`, `H_scroll_amount = 0`.
- **Passo 2 (Rolagem proporcional à direita dentro do limite de 24 px):**
  - Jogador em `player_x_pos = 1170`.
  - Posição na tela: `player_screen_x = 1170 - 1000 = 170`.
  - `diff_right = 170 - 160 = 10` pixels.
  - Como `10 < 24`, move exatamente 10 pixels:
    `Camera_X_pos = 1010`, `H_scroll_amount = $0A00` (`+10` px/quadro).
- **Passo 3 (Rolagem saturada no teto de 24 px à direita):**
  - Jogador em `player_x_pos = 1250`.
  - Posição na tela: `player_screen_x = 1250 - 1010 = 240`.
  - `diff_right = 240 - 160 = 80` pixels.
  - Saturado no teto: `step = 24` pixels.
  - Saída: `Camera_X_pos = 1010 + 24 = 1034`, `H_scroll_amount = $1800` (`+24` px/quadro).
- **Passo 4 (Rolagem saturada no teto de 24 px à esquerda):**
  - Jogador em `player_x_pos = 1100`, câmera em `Camera_X_pos = 1034`.
  - Posição na tela: `player_screen_x = 1100 - 1034 = 66`.
  - `diff_left = 66 - 144 = -78` pixels.
  - Saturado no teto: `step = -24` pixels.
  - Saída: `Camera_X_pos = 1034 - 24 = 1010`, `H_scroll_amount = -$1800` (`$E800`, `-24` px/quadro).

### Vetor `CAM-2` — Atraso de histórico `H_scroll_frame_offset` via `Pos_table`

- **Cenário:** `Camera_X_pos = 2000`, `Camera_min_X_pos = 0`, `Camera_max_X_pos = 10000`, `Pos_table_index = 80`.
  O jogador disparou um Spin Dash e configurou `H_scroll_frame_offset = $0200` (atraso de 2 quadros).
  A posição X atual do jogador em `player_x_pos` é `2300`.
  No buffer `Pos_table`:
  - Entrada 2 quadros atrás (`hist_index = (80 - ((2 * 4) + 4)) & $FF = 80 - 12 = 68`): armazena a coordenada X antiga `2150`.
- **Cálculo:**
  1. `H_scroll_frame_offset` é decrementado em `$0100`: novo valor `$0100`.
  2. A rotina lê a posição histórica em `Pos_table[68] = 2150` em vez da posição atual `2300`.
  3. `player_screen_x = 2150 - 2000 = 150`.
  4. Como `144 <= 150 < 160`, a câmera permanece parada:
     `Camera_X_pos = 2000`, `H_scroll_amount = 0`.
- **Saída esperada:** a câmera ignora o avanço brusco do jogador para `2300` e não se move neste quadro.

### Vetor `CAM-3` — Amortecimento vertical no solo com velocidade suave e rápida (`MoveCameraY`)

- **Cenário:** Jogador no solo (`Status_InAir = 0`, `Status_Roll = 0`), `Distance_from_top = 96` (`$0060`), `Camera_min_Y_pos = 0`, `Camera_max_Y_pos = 2000`, `Fast_V_scroll_flag = 0`, `Camera_Y_pos = 500`.
- **Passo 1 (Velocidade suave de solo, `ground_vel = $0400` < `$0800`):**
  - Jogador desce para `player_y_pos = 620`.
  - `player_screen_y = 620 - 500 = 120`.
  - `diff_y = 120 - 96 = +24` pixels.
  - Como `diff_y > 6` e a velocidade no solo é moderada, o passo é limitado a `6` pixels:
    `new_cam_y = 500 + 6 = 506`, `V_scroll_amount = $0600` (`+6` px/quadro).
- **Passo 2 (Velocidade rápida de solo, `ground_vel = $0900` >= `$0800`):**
  - Câmera em `Camera_Y_pos = 506`, jogador em `player_y_pos = 650`.
  - `player_screen_y = 650 - 506 = 144`.
  - `diff_y = 144 - 96 = +48` pixels.
  - Como `abs(ground_vel) >= $0800`, ativa o teto de `24` pixels por quadro:
    `new_cam_y = 506 + 24 = 530`, `V_scroll_amount = $1800` (`+24` px/quadro).

### Vetor `CAM-4` — Janela morta vertical no ar (`MoveCameraY`)

- **Cenário:** Jogador pula (`Status_InAir = 1`, `Status_Roll = 1`), `Distance_from_top = 96`, `Camera_Y_pos = 400`, `Camera_max_Y_pos_changing = 0`.
- **Passo 1 (Dentro da janela morta aérea):**
  - Jogador atinge o ápice do pulo em `player_y_pos = 480`.
  - Compensa rolagem: `screen_y = 480 - 400 - 5 = 75`.
  - `diff_air = 75 + 32 - 96 = 11`.
  - Como `0 <= 11 < 64` (isto é, `64 <= 75 < 128`), o jogador está na janela morta aérea de `64` pixels:
    `Camera_Y_pos = 400`, `V_scroll_amount = 0`. A câmera permanece estável.
- **Passo 2 (Queda suave abaixo da janela morta, dentro de 24 px além da borda inferior):**
  - Jogador cai para `player_y_pos = 550` (ainda no ar).
  - Compensa rolagem: `screen_y = 550 - 400 - 5 = 145`.
  - `diff_air = 145 + 32 - 96 = 81`.
  - Como `diff_air >= 0`, subtrai 64: `step_candidate = 81 - 64 = 17` pixels além da borda inferior.
  - Como `0 <= 17 <= 24`, move proporcionalmente `17` pixels para baixo:
    `new_cam_y = 400 + 17 = 417`, `V_scroll_amount = $1100` (`+17` px/quadro).
- **Passo 3 (Queda rápida saturada abaixo da janela morta, mais de 24 px além da borda):**
  - Jogador cai rápido para `player_y_pos = 600` (ainda no ar).
  - Compensa rolagem: `screen_y = 600 - 417 - 5 = 178`.
  - `diff_air = 178 + 32 - 96 = 114`.
  - Como `diff_air >= 0`, subtrai 64: `step_candidate = 114 - 64 = 50` pixels além da borda inferior.
  - Como `50 > 24`, satura no teto máximo de `24` pixels por quadro:
    `new_cam_y = 417 + 24 = 441`, `V_scroll_amount = $1800` (`+24` px/quadro).

### Vetor `CAM-5` — Tabela de limites de Y da Angel Island 1 (`Resize_MaxYFromX`)

- **Cenário:** Rotina `AIZ1_Resize` em fase principal (`Dynamic_resize_routine = 4`), consultando a tabela da seção 5.2.
- **Teste 1 (`Camera_X_pos = $1500` = 5376 px <= `$1650`):**
  - Primeira entrada `$8390, $1650` satisfaz a condição.
  - Bit 15 ativo: `Camera_max_Y_pos = 912` px (`$0390`), `Camera_target_max_Y_pos = 912` px.
- **Teste 2 (`Camera_X_pos = $1800` = 6144 px, entre `$1650` e `$1B00`):**
  - Segunda entrada `$83B0, $1B00` satisfaz a condição.
  - Bit 15 ativo: `Camera_max_Y_pos = 944` px (`$03B0`), `Camera_target_max_Y_pos = 944` px.
- **Teste 3 (`Camera_X_pos = $2500` = 9472 px, entre `$2000` e `$2B00`):**
  - Quarta entrada `$84C0, $2B00` satisfaz a condição.
  - Bit 15 ativo: `Camera_max_Y_pos = 1216` px (`$04C0`), `Camera_target_max_Y_pos = 1216` px.
- **Teste 4 (`Camera_X_pos = $2E50` = 11856 px > `$2D80`):**
  - Sexta entrada `$82E0, $FFFF` satisfaz a condição.
  - Bit 15 ativo: `Camera_max_Y_pos = 736` px (`$02E0`), `Camera_target_max_Y_pos = 736` px.

---

## 7. Fontes

| Arquivo | Linhas (@73de97c) | Conteúdo |
|---------|-------------------|----------|
| `sonic3k.asm` | `38315-38398` | `DeformBgLayer`: coordenação de rolagem horizontal, vertical e despacho de resize |
| `sonic3k.asm` | `38404-38469` | `MoveCameraX`: amortecimento horizontal, janela morta 144..160, limite de 24 px e atraso por `Pos_table` |
| `sonic3k.asm` | `38475-38626` | `MoveCameraY`: amortecimento vertical, janela morta aérea de 64 px, velocidades de 6, 24 e 2 px |
| `sonic3k.asm` | `38801-38847` | `Do_ResizeEvents`: interpolação suave de `Camera_max_Y_pos` a 2 px/quadro (ou 8 px/quadro na queda aérea) |
| `sonic3k.asm` | `38899-39050` | `AIZ1_Resize` e tabela de limites em `39043-39050` com snap imediato via bit 15 |
| `sonic3k.asm` | `39569-39585` | `Resize_MaxYFromX`: algoritmo de busca em tabela e tratamento do bit 15 |
| `sonic3k.constants.asm` | `343-344`, `359-394`, `427-430` | Endereços de RAM da câmera, buffer `Pos_table`, limites e velocidades em 8.8 |
