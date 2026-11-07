# Física do jogador: Spin Dash, agachar e olhar para cima (`SonicKnux_Spindash`, `Sonic_Duck`, `Sonic_LookUp`)

| Campo | Valor |
|-------|-------|
| Dono | Analista de Disassembly (`docs/KICKOFF.md:87`) |
| Tarefa | D3 (e) — física complementar do jogador (`docs/KICKOFF.md:169-172`, `docs/specs/INDEX.md`, seção 6.1) |
| Status | aprovada pela Gerente de Engenharia em 2026-11-07 |
| Atualizado em | 2026-11-07 |
| Fontes | `sonic3k.asm:22328-22369@73de97c`, `sonic3k.asm:22645-22712@73de97c`, `sonic3k.asm:23681-23850@73de97c`, `sonic3k.asm:38404-38540@73de97c`; `s3.asm:20122-20146@73de97c`, `s3.asm:20406-20445@73de97c`, `s3.asm:21274-21423@73de97c`; `sonic3k.constants.asm:67-72@73de97c`, `sonic3k.constants.asm:380-385@73de97c` |
| Escopo | Comportamento exato de agachar (`Sonic_Duck`), olhar para cima (`Sonic_LookUp`), deslocamento vertical da câmera (`Distance_from_top`), carga, decaimento e disparo do Spin Dash (`SonicKnux_Spindash`) e atraso horizontal da câmera (`H_scroll_frame_offset`) |

---

## 1. Objetivo e ordem de execução no quadro

Quando o jogador está no chão (`Sonic_MdNormal`, `sonic3k.asm:22328-22337@73de97c`, detalhado em `docs/specs/player/modes.md`), a primeira sub-rotina chamada no quadro é `SonicKnux_Spindash` (`sonic3k.asm:22329@73de97c`; `s3.asm:20123@73de97c`):

1. **Se `SonicKnux_Spindash` iniciar um novo Spin Dash, continuar carregando um Spin Dash ativo ou disparar o Spin Dash neste quadro:** a rotina consome o endereço de retorno do topo da pilha (`sonic3k.asm:23697@73de97c` e `:23816@73de97c`), **interrompendo o restante de `Sonic_MdNormal`** (não executa `Sonic_Jump`, `Player_SlopeResist`, `Sonic_Move`, `SonicKnux_Roll` nem `MoveSprite_TestGravity2` naquele quadro) e executa diretamente `Player_LevelBound` e `Call_Player_AnglePos` (`sonic3k.asm:23718-23719@73de97c` e `:23847-23848@73de97c`).
2. **Se `SonicKnux_Spindash` não estiver ativo nem for iniciado neste quadro:** ela retorna normalmente para `Sonic_MdNormal`, que prossegue com `Sonic_Jump`, `Player_SlopeResist` e `Sonic_Move` (`sonic3k.asm:22330-22332@73de97c`).
3. Dentro de `Sonic_Move` (`sonic3k.asm:22463-22712@73de97c`, detalhado em `docs/specs/player/sonic-move.md`), quando o jogador está parado (`player_ground_vel == 0`), sem pressionar Esquerda nem Direita e sobre o quadrante plano, são avaliados o agachamento (`Sonic_Duck`) e o olhar para cima (`Sonic_LookUp`), além da recentralização vertical da câmera (`Distance_from_top`, `sonic3k.asm:22645-22712@73de97c`).

---

## 2. Entradas, saídas e estado de RAM

Nomes padronizados de `docs/specs/RAM_MAP.md`:

| Símbolo / Campo | Endereço / Offset | Largura e formato | Papel nas rotinas | Fonte |
|-----------------|-------------------|-------------------|-------------------|-------|
| `ctrl_1_held_logical` | `$FFF602` | 8 bits (`flags`) | Botões segurados no quadro: bit 0 = Cima (`$01`), bit 1 = Baixo (`$02`), bit 2 = Esquerda (`$04`), bit 3 = Direita (`$08`) | `sonic3k.constants.asm:153-160@73de97c`, `:547@73de97c` |
| `ctrl_1_pressed_logical` | `$FFF603` | 8 bits (`flags`) | Botões recém-apertados no quadro: máscara `$70` = botões B (bit 4, `$10`), C (bit 5, `$20`) ou A (bit 6, `$40`) | `sonic3k.constants.asm:162@73de97c`, `:548@73de97c` |
| `H_scroll_frame_offset` | `$FFEE24` | 16 bits sem sinal | Atraso horizontal da câmera em múltiplos de `$0100` quadros no histórico de posição (`Pos_table`) | `sonic3k.constants.asm:380@73de97c` |
| `Distance_from_top` | `$FFEE2C` | 16 bits sem sinal | Distância vertical alvo do jogador ao topo da tela (em pixels; padrão `$0060` = 96 px; apontado pelo ponteiro de câmera vertical configurado em `sonic3k.asm:21882@73de97c`) | `sonic3k.constants.asm:384@73de97c` |
| `reverse_gravity_flag` | `$FFF7C6` | 8 bits | Quando diferente de zero, inverte o sentido do ajuste vertical de `player_y_pos` e do deslocamento de câmera | `sonic3k.constants.asm:703@73de97c` |
| `Super_Sonic_Knux_flag` | `$FFFE19` | 8 bits | Quando diferente de zero, seleciona a tabela de velocidades de disparo Super/Hyper (`sonic3k.asm:23743-23747@73de97c`) | `sonic3k.constants.asm:821@73de97c` |
| `player_y_pos` | `+$14` (`$FFB014`) | 32 bits (`16.16`) | Palavra alta (`+$14`) ajustada em `+5` pixels (gravidade normal) ou `-5` pixels (gravidade invertida) no disparo do Spin Dash | `sonic3k.constants.asm:16@73de97c` |
| `player_ground_vel` | `+$1C` (`$FFB01C`) | 16 bits com sinal (`8.8`) | Velocidade tangencial no solo; recebe a velocidade de disparo do Spin Dash | `sonic3k.constants.asm:51@73de97c` |
| `player_y_radius` | `+$1E` (`$FFB01E`) | 8 bits com sinal | Metade da altura de colisão; passa para `14` (`$0E`) ao disparar o Spin Dash | `sonic3k.constants.asm:23@73de97c` |
| `player_x_radius` | `+$1F` (`$FFB01F`) | 8 bits com sinal | Metade da largura de colisão; passa para `7` (`$07`) ao disparar o Spin Dash | `sonic3k.constants.asm:24@73de97c` |
| `player_anim` | `+$20` (`$FFB020`) | 8 bits sem sinal | Animação: `$05` parado, `$07` olhando para cima, `$08` agachado, `$09` carregando Spin Dash, `$02` rolando | `sonic3k.constants.asm:25@73de97c` |
| `player_prev_anim` | `+$21` (`$FFB021`) | 8 bits sem sinal | Animação anterior; zerada (`$00`) ao bombar carga adicional para reiniciar a animação `$09` (`sonic3k.asm:23806@73de97c`) | `sonic3k.constants.asm:26@73de97c` |
| `player_angle` | `+$26` (`$FFB026`) | 8 bits sem sinal | Ângulo do terreno; agachar e olhar para cima exigem quadrante plano `((player_angle + $20) & $C0) == 0` | `sonic3k.constants.asm:29@73de97c` |
| `player_status` | `+$2A` (`$FFB02A`) | 8 bits (`flags`) | Bit 0 (`facing_left`): sentido horizontal; bit 2 (`rolling`): ligado no disparo; bit 5 (`pushing`): limpo ao ficar parado | `sonic3k.constants.asm:30@73de97c` |
| `player_air_left` | `+$2C` (`$FFB02C`) | 8 bits sem sinal | Segundos de ar restantes debaixo d'água; a poeira do Spin Dash só é ativada se `player_air_left >= 12` (`$0C`) | `sonic3k.constants.asm:55@73de97c` |
| `player_scroll_delay_counter` | `+$39` (`$FFB039`) | 8 bits sem sinal | Contador de atraso de 120 quadros (`$78`) antes de deslocar `Distance_from_top` ao olhar para cima ou agachar | `sonic3k.constants.asm:67@73de97c` |
| `player_spin_dash_flag` | `+$3D` (`$FFB03D`) | 8 bits (`flags`) | Bit 0 (`$01`) indica Spin Dash em carga; bit 7 (`$80`) indica rolagem forçada (auto-spin) | `sonic3k.constants.asm:71@73de97c` |
| `player_spin_dash_counter` | `+$3E` (`$FFB03E`) | 16 bits sem sinal (`8.8`) | Acumulador de carga do Spin Dash (faixa `$0000` a `$0800`); o byte alto (`0..8`) seleciona a velocidade de disparo | `sonic3k.constants.asm:72@73de97c` |
| `Dust_anim` | `$FFB4E6 + $20` (`$FFB506`) | 8 bits sem sinal | Campo `anim` do objeto de poeira/splash do jogador 1: recebe `2` ao iniciar o Spin Dash e `0` ao disparar | `sonic3k.constants.asm:318@73de97c` |

---

## 3. Constantes e tabelas

| Constante | Valor hexadecimal | Valor decimal / Unidade | Significado | Fonte |
|-----------|-------------------|-------------------------|-------------|-------|
| `SCROLL_DELAY_FRAMES` | `$78` | `120` quadros (2 s a 60 Hz) | Tempo segurando Cima ou Baixo antes de a câmera iniciar a panorâmica vertical | `sonic3k.asm:22650@73de97c`, `:22679@73de97c` |
| `DIST_TOP_DEFAULT` | `$0060` | `96` px | Valor padrão de `Distance_from_top` | `sonic3k.asm:22706@73de97c` |
| `DIST_TOP_DUCK_NORMAL` | `$0008` | `8` px | Limite inferior de `Distance_from_top` ao agachar em gravidade normal (câmera desce 88 px) | `sonic3k.asm:22658@73de97c` |
| `DIST_TOP_DUCK_REVERSE` | `$00D8` | `216` px | Limite superior de `Distance_from_top` ao agachar em gravidade invertida | `sonic3k.asm:22665@73de97c` |
| `DIST_TOP_LOOKUP_NORMAL` | `$00C8` | `200` px | Limite superior de `Distance_from_top` ao olhar para cima em gravidade normal (câmera sobe 104 px) | `sonic3k.asm:22687@73de97c` |
| `DIST_TOP_LOOKUP_REVERSE` | `$0018` | `24` px | Limite inferior de `Distance_from_top` ao olhar para cima em gravidade invertida | `sonic3k.asm:22694@73de97c` |
| `DIST_TOP_STEP` | `$0002` | `2` px/quadro | Passo de deslocamento e de recentralização de `Distance_from_top` por quadro | `sonic3k.asm:22660@73de97c`, `:22709-22711@73de97c` |
| `ANIM_DUCK` | `$08` | id `8` | Animação de agachar (`Sonic_Duck`) | `sonic3k.asm:22648@73de97c` |
| `ANIM_LOOKUP` | `$07` | id `7` | Animação de olhar para cima (`Sonic_LookUp`) | `sonic3k.asm:22677@73de97c` |
| `ANIM_SPINDASH` | `$09` | id `9` | Animação de carga do Spin Dash | `sonic3k.asm:23693@73de97c` |
| `ANIM_ROLL` | `$02` | id `2` | Animação de rolagem ao disparar o Spin Dash | `sonic3k.asm:23730@73de97c` |
| `ROLL_Y_RADIUS` | `$0E` | `14` px | Metade da altura de colisão rolando | `sonic3k.asm:23728@73de97c` |
| `ROLL_X_RADIUS` | `$07` | `7` px | Metade da largura de colisão rolando | `sonic3k.asm:23729@73de97c` |
| `ROLL_Y_SHIFT` | `$0005` | `5` px | Ajuste vertical de `player_y_pos` (de `19` para `14` px de raio vertical) ao entrar em rolagem | `sonic3k.asm:23734@73de97c`, `:23738@73de97c` |
| `SPINDASH_CHARGE_STEP` | `$0200` | `+2,0` níveis (`512` em `8.8`) | Incremento em `player_spin_dash_counter` a cada aperto de A, B ou C durante a carga | `sonic3k.asm:23810@73de97c` |
| `SPINDASH_CHARGE_MAX` | `$0800` | `8,0` níveis (`2048` em `8.8`) | Teto máximo de `player_spin_dash_counter` | `sonic3k.asm:23811-23814@73de97c` |
| `SPINDASH_BASE_VEL` | `$0800` | `8,0` px/quadro | Velocidade base de disparo (nível 0) para Sonic/Knuckles normal | `sonic3k.asm:23773@73de97c` |
| `SPINDASH_SUPER_BASE_VEL` | `$0B00` | `11,0` px/quadro | Velocidade base de disparo (nível 0) para Super/Hyper Sonic/Knuckles | `sonic3k.asm:23784@73de97c` |
| `SPINDASH_VEL_STEP` | `$0080` | `0,5` px/quadro | Incremento de velocidade de disparo por unidade do byte alto de `player_spin_dash_counter` | `sonic3k.asm:23773-23792@73de97c` |
| `H_SCROLL_DELAY_BASE` | `$2000` | `32` quadros (`$20 * $100`) | Valor base do atraso horizontal de câmera no disparo do Spin Dash em velocidade `$0800` | `sonic3k.asm:23755@73de97c` |
| `SFX_SPINDASH` | `$AB` | id de som | Efeito sonoro de início e recarga do Spin Dash (`sfx_Spindash`) | `sonic3k.asm:23694@73de97c`, `:23807@73de97c` |
| `SFX_DASH` | `$B6` | id de som | Efeito sonoro de disparo do Spin Dash (`sfx_Dash`) | `sonic3k.asm:23770@73de97c` |

### 3.1. Tabelas de velocidade de disparo (`sonic3k.asm:23773-23793@73de97c`, `s3.asm:21359-21379@73de97c`)

O índice de tabela é o byte alto de `player_spin_dash_counter`:
`idx = (player_spin_dash_counter >> 8) & $FF` (inteiro de `0` a `8`).
Ambas as tabelas seguem uma progressão aritmética exata de passo `$0080` (`0,5` px/quadro):

| Índice (`idx`) | Faixa de `player_spin_dash_counter` | Velocidade normal (`Super_Sonic_Knux_flag == 0`) | Velocidade Super/Hyper (`Super_Sonic_Knux_flag != 0`) | `H_scroll_frame_offset` resultante (normal) |
|---------------:|-------------------------------------|--------------------------------------------------|-------------------------------------------------------|---------------------------------------------|
| `0` | `$0000..$00FF` | `$0800` (`8,0` px/quadro) | `$0B00` (`11,0` px/quadro) | `$2000` |
| `1` | `$0100..$01FF` | `$0880` (`8,5` px/quadro) | `$0B80` (`11,5` px/quadro) | `$1F00` |
| `2` | `$0200..$02FF` | `$0900` (`9,0` px/quadro) | `$0C00` (`12,0` px/quadro) | `$1E00` |
| `3` | `$0300..$03FF` | `$0980` (`9,5` px/quadro) | `$0C80` (`12,5` px/quadro) | `$1D00` |
| `4` | `$0400..$04FF` | `$0A00` (`10,0` px/quadro) | `$0D00` (`13,0` px/quadro) | `$1C00` |
| `5` | `$0500..$05FF` | `$0A80` (`10,5` px/quadro) | `$0D80` (`13,5` px/quadro) | `$1B00` |
| `6` | `$0600..$06FF` | `$0B00` (`11,0` px/quadro) | `$0E00` (`14,0` px/quadro) | `$1A00` |
| `7` | `$0700..$07FF` | `$0B80` (`11,5` px/quadro) | `$0E80` (`14,5` px/quadro) | `$1900` |
| `8` | `$0800` | `$0C00` (`12,0` px/quadro) | `$0F00` (`15,0` px/quadro) | `$1800` |

Fórmula equivalente sem tabela para Sonic/Knuckles normal:
`ground_vel_abs = $0800 + ((player_spin_dash_counter >> 8) << 7)` (`sonic3k.asm:23740-23742@73de97c`, `:23773-23781@73de97c`).
Para Super/Hyper Sonic/Knuckles:
`ground_vel_abs = $0B00 + ((player_spin_dash_counter >> 8) << 7)` (`sonic3k.asm:23746-23747@73de97c`, `:23784-23792@73de97c`).

---

## 4. Agachar (`Sonic_Duck`), olhar para cima (`Sonic_LookUp`) e câmera vertical

### 4.1. Pré-condições dentro de `Sonic_Move` (`sonic3k.asm:22471-22563@73de97c`)

A verificação de agachar e olhar para cima só ocorre quando **todas** as condições abaixo são verdadeiras no quadro:

1. `player_move_lock == 0` (se `player_move_lock != 0`, o controle direcional é ignorado e salta direto para a recentralização de câmera e projeção de velocidade, `sonic3k.asm:22469-22470@73de97c`).
2. Nem Esquerda (bit 2) nem Direita (bit 3) estão segurados em `ctrl_1_held_logical`: `(ctrl_1_held_logical & $0C) == 0` (`sonic3k.asm:22471-22479@73de97c`).
3. O jogador está no quadrante cardeal de chão plano: `((player_angle + $20) & $C0) == 0` (`sonic3k.asm:22481-22484@73de97c`).
4. A velocidade no solo após aplicar o atrito é zero: `player_ground_vel == 0` (`sonic3k.asm:22485-22496@73de97c`).

Quando essas 4 condições são satisfeitas:
- O bit `pushing` (bit 5 de `player_status`) é limpo (`sonic3k.asm:22497@73de97c`).
- A rotina verifica se o personagem está na beirada para escolher entre a animação parada (`player_anim = $05`) ou de equilíbrio (`$06` / `$0C`, `sonic3k.asm:22502-22643@73de97c`).
- Caso não esteja equilibrando numa beirada, prossegue para o teste de Baixo e Cima (`sonic3k.asm:22645@73de97c`).

> **Diferença de ordem entre S3&K e Sonic 3 sozinho:**
> No S3&K (`sonic3k.asm:22645-22703@73de97c`), o jogo testa **primeiro Baixo** (bit 1) e **depois Cima** (bit 0). No Sonic 3 isolado (`s3.asm:20406-20432@73de97c`), testa primeiro Cima e depois Baixo. Como Cima e Baixo não são acionados simultaneamente num direcional físico padrão, o resultado prático é idêntico, mas a engine S3&K deve seguir a ordem Baixo → Cima de `sonic3k.asm:22645-22703@73de97c`.

### 4.2. Agachar (`Sonic_Duck`, `sonic3k.asm:22645-22671@73de97c`)

Se o bit 1 (`down`, máscara `$02`) de `ctrl_1_held_logical` estiver ativo:

1. Define `player_anim = $08` (`ANIM_DUCK`, `sonic3k.asm:22648@73de97c`).
2. Incrementa `player_scroll_delay_counter = (player_scroll_delay_counter + 1) & $FF` (`sonic3k.asm:22649@73de97c`).
3. Compara `player_scroll_delay_counter` com `120` (`$78`, sem sinal, `sonic3k.asm:22650-22651@73de97c`):
   - **Se `player_scroll_delay_counter < 120`:** desvia para a recentralização de `Distance_from_top` rumo a `$0060` (seção 4.4, passo 2, **sem** zerar `player_scroll_delay_counter`) e segue para a projeção de velocidades de `Sonic_Move` (`sonic3k.asm:22706-22712@73de97c`).
   - **Se `player_scroll_delay_counter >= 120`:**
     - Trava `player_scroll_delay_counter = 120` (`$78`, `sonic3k.asm:22652@73de97c`).
     - **Se `reverse_gravity_flag == 0` (gravidade normal, `sonic3k.asm:22653-22662@73de97c`):**
       - Se `Distance_from_top != $0008`: subtrai `2` (`Distance_from_top = Distance_from_top - 2`).
     - **Se `reverse_gravity_flag != 0` (gravidade invertida, `sonic3k.asm:22665-22671@73de97c`):**
       - Se `Distance_from_top != $00D8`: soma `2` (`Distance_from_top = Distance_from_top + 2`).
     - Segue para a projeção de velocidades de `Sonic_Move` (`sonic3k.asm:22714@73de97c`).

### 4.3. Olhar para cima (`Sonic_LookUp`, `sonic3k.asm:22673-22703@73de97c`)

Se o bit 1 (`down`) estiver inativo e o bit 0 (`up`, máscara `$01`) de `ctrl_1_held_logical` estiver ativo:

1. Define `player_anim = $07` (`ANIM_LOOKUP`, `sonic3k.asm:22677@73de97c`).
2. Incrementa `player_scroll_delay_counter = (player_scroll_delay_counter + 1) & $FF` (`sonic3k.asm:22678@73de97c`).
3. Compara `player_scroll_delay_counter` com `120` (`$78`, sem sinal, `sonic3k.asm:22679-22680@73de97c`):
   - **Se `player_scroll_delay_counter < 120`:** desvia para a recentralização de `Distance_from_top` rumo a `$0060` (seção 4.4, passo 2, **sem** zerar `player_scroll_delay_counter`).
   - **Se `player_scroll_delay_counter >= 120`:**
     - Trava `player_scroll_delay_counter = 120` (`$78`, `sonic3k.asm:22681@73de97c`).
     - **Se `reverse_gravity_flag == 0` (gravidade normal, `sonic3k.asm:22682-22691@73de97c`):**
       - Se `Distance_from_top != $00C8`: soma `2` (`Distance_from_top = Distance_from_top + 2`).
     - **Se `reverse_gravity_flag != 0` (gravidade invertida, `sonic3k.asm:22694-22700@73de97c`):**
       - Se `Distance_from_top != $0018`: subtrai `2` (`Distance_from_top = Distance_from_top - 2`).
     - Segue para a projeção de velocidades de `Sonic_Move` (`sonic3k.asm:22714@73de97c`).

### 4.4. Recentralização de `Distance_from_top` (`sonic3k.asm:22705-22712@73de97c`)

Quando o jogador não está segurando Cima nem Baixo (ou está em movimento / em rampa / equilibrando):

1. Zera `player_scroll_delay_counter = 0` (`sonic3k.asm:22705@73de97c`).
2. Ajusta `Distance_from_top` em direção a `$0060` (`96` px, `sonic3k.asm:22706-22712@73de97c`):
   - Se `Distance_from_top == $0060`: não altera.
   - Se `Distance_from_top < $0060` (comparação sem sinal): soma `4` e em seguida subtrai `2`, resultando em `Distance_from_top = Distance_from_top + 2`.
   - Se `Distance_from_top > $0060` (comparação sem sinal): subtrai `2`, resultando em `Distance_from_top = Distance_from_top - 2`.

---

## 5. Algoritmo passo a passo de `SonicKnux_Spindash` (`sonic3k.asm:23681-23850@73de97c`)

Ao entrar em `SonicKnux_Spindash`, o jogo testa o bit 0 de `player_spin_dash_flag` (`sonic3k.asm:23682-23683@73de97c`):

- **Se o bit 0 de `player_spin_dash_flag` for `0`:** executa o **Ramo A (Início do Spin Dash)** (seção 5.1).
- **Se o bit 0 de `player_spin_dash_flag` for `1`:** executa o **Ramo B (Manutenção/Carga ou Disparo)** (seções 5.2 e 5.3).

### 5.1. Ramo A — Início do Spin Dash (`player_spin_dash_flag` bit 0 == 0, `sonic3k.asm:23681-23723@73de97c`)

1. **Exige estado agachado:** compara `player_anim` com `$08` (`ANIM_DUCK`, `sonic3k.asm:23684-23685@73de97c`). Se `player_anim != $08`, retorna imediatamente sem fazer nada (`sonic3k.asm:23722@73de97c`).
   - *Consequência de ordem de execução:* como `SonicKnux_Spindash` roda **antes** de `Sonic_Move` dentro de `Sonic_MdNormal`, no primeiro quadro em que o jogador aperta Baixo + A/B/C a partir do estado parado (`player_anim == $05`), `SonicKnux_Spindash` vê `player_anim == $05` e retorna, e `Sonic_Move` define `player_anim = $08` naquele quadro. O Spin Dash só pode ser iniciado a partir do quadro em que `player_anim` já é `$08`.
2. **Exige botão de ação recém-pressionado:** lê `ctrl_1_pressed_logical & $70` (botões A, B ou C, `sonic3k.asm:23686-23688@73de97c`). Se o resultado for `0`, retorna imediatamente.
3. **Ativa o Spin Dash (`sonic3k.asm:23693-23719@73de97c`):**
   - Define `player_anim = $09` (`ANIM_SPINDASH`).
   - Toca o efeito sonoro `sfx_Spindash` (`$AB`).
   - Consome 4 bytes do topo da pilha (descartando o endereço de retorno de 32 bits em `sonic3k.asm:23697@73de97c`), cancelando o retorno para o meio de `Sonic_MdNormal`.
   - Liga o bit 0 de `player_spin_dash_flag` (`player_spin_dash_flag |= $01`, `sonic3k.asm:23698@73de97c`).
   - Zera a carga inicial: `player_spin_dash_counter = $0000` (`sonic3k.asm:23699@73de97c`).
   - Se `player_air_left >= 12` (`$0C`, sem sinal, `sonic3k.asm:23700-23704@73de97c`), ativa a poeira do Spin Dash gravando `Dust_anim = 2`.
   - Executa `Player_LevelBound` (`sonic3k.asm:23718@73de97c`) e `Call_Player_AnglePos` (`sonic3k.asm:23719@73de97c`) e encerra `Sonic_MdNormal` neste quadro.

### 5.2. Ramo B1 — Carregando e decaindo (`player_spin_dash_flag` bit 0 == 1 e Baixo segurado, `sonic3k.asm:23726-23727@73de97c`, `:23795-23849@73de97c`)

Se o bit 1 (`down`, máscara `$02`) de `ctrl_1_held_logical` continuar ativo (`(ctrl_1_held_logical & $02) != 0`):

1. **Decaimento por quadro (`sonic3k.asm:23795-23803@73de97c`):**
   - Se `player_spin_dash_counter != $0000`:
     - Calcula `decay = player_spin_dash_counter >> 5` (deslocamento lógico à direita de 5 bits sobre o valor de 16 bits, dividindo por 32).
     - Subtrai `player_spin_dash_counter = player_spin_dash_counter - decay`.
     - Se houver empréstimo sem sinal (underflow abaixo de `0`), trava `player_spin_dash_counter = $0000` (`sonic3k.asm:23801-23802@73de97c`). (Nota: como `counter >> 5 <= counter` para todo inteiro não negativo, o resultado chega no mínimo a `$001F`, onde `decay == 0`, permanecendo em `$001F` se não houver nova carga).
2. **Bomba de carga adicional (`sonic3k.asm:23804-23815@73de97c`):**
   - Testa `ctrl_1_pressed_logical & $70` (botões A, B ou C recém-pressionados neste quadro).
   - Se `(ctrl_1_pressed_logical & $70) != 0`:
     - Reinicia a animação de carga gravando a palavra de 16 bits `player_anim = $09` e `player_prev_anim = $00` (`sonic3k.asm:23806@73de97c`).
     - Toca o efeito sonoro `sfx_Spindash` (`$AB`, `sonic3k.asm:23807@73de97c`).
     - Soma `+$0200` ao contador: `player_spin_dash_counter = player_spin_dash_counter + $0200` (`sonic3k.asm:23810@73de97c`).
     - Satura no teto `$0800`: se `player_spin_dash_counter > $0800` (sem sinal), define `player_spin_dash_counter = $0800` (`sonic3k.asm:23811-23814@73de97c`).
3. **Finalização do quadro (`sonic3k.asm:23816-23849@73de97c`):**
   - Consome o endereço de retorno da pilha (pula o restante de `Sonic_MdNormal`).
   - Recentraliza `Distance_from_top` em `±2` px por quadro rumo a `$0060` (mesma regra da seção 4.4, passo 2, `sonic3k.asm:23840-23846@73de97c`).
   - Executa `Player_LevelBound` e `Call_Player_AnglePos` (`sonic3k.asm:23847-23848@73de97c`).

### 5.3. Ramo B2 — Disparo do Spin Dash (`player_spin_dash_flag` bit 0 == 1 e Baixo solto, `sonic3k.asm:23726-23793@73de97c`, `:23816-23849@73de97c`)

Se o bit 1 (`down`, máscara `$02`) de `ctrl_1_held_logical` estiver solto (`(ctrl_1_held_logical & $02) == 0`):

1. **Transição para hitbox de rolagem (`sonic3k.asm:23728-23738@73de97c`):**
   - Define `player_y_radius = 14` (`$0E`) e `player_x_radius = 7` (`$07`).
   - Define `player_anim = $02` (`ANIM_ROLL`).
   - Ajusta a coordenada Y inteira (palavra alta de `player_y_pos`):
     - Se `reverse_gravity_flag == 0`: `player_y_pos_px = (player_y_pos_px + 5) & $FFFF`.
     - Se `reverse_gravity_flag != 0`: `player_y_pos_px = (player_y_pos_px - 5) & $FFFF`.
2. **Limpa a flag de Spin Dash (`sonic3k.asm:23739@73de97c`):**
   - Define `player_spin_dash_flag = 0`. (Nota: `player_spin_dash_counter` não é zerado no disparo, mas é lido logo a seguir e zerado na próxima vez que um Spin Dash se iniciar).
3. **Cálculo da velocidade escalar de disparo (`sonic3k.asm:23740-23747@73de97c`):**
   - Extrai o índice `idx = (player_spin_dash_counter >> 8) & $FF` (valor entre `0` e `8`).
   - Se `Super_Sonic_Knux_flag == 0`:
     `ground_vel_abs = $0800 + (idx * $0080)`.
   - Se `Super_Sonic_Knux_flag != 0`:
     `ground_vel_abs = $0B00 + (idx * $0080)`.
4. **Cálculo do atraso horizontal da câmera (`H_scroll_frame_offset`, `sonic3k.asm:23749-23761@73de97c`):**
   - A partir de `ground_vel_abs` (antes de aplicar o sinal de direção):
     `H_scroll_frame_offset = $2000 - (((ground_vel_abs - $0800) * 2) & $1F00)`.
   - Como `MoveCameraX` (`sonic3k.asm:38408-38420@73de97c`) subtrai `$0100` de `H_scroll_frame_offset` por quadro enquanto ele for diferente de zero e lê a posição X do jogador gravada `(H_scroll_frame_offset >> 8)` quadros atrás na `Pos_table`, um disparo em `$0800` produz `32` quadros de atraso inicial (`$2000`), e um disparo máximo em `$0C00` produz `24` quadros (`$1800`).
5. **Direção, status e efeitos (`sonic3k.asm:23762-23771@73de97c`):**
   - Testa o bit 0 (`facing_left`) de `player_status`:
     - Se `facing_left == 0` (virado para a direita): `player_ground_vel = ground_vel_abs`.
     - Se `facing_left == 1` (virado para a esquerda): `player_ground_vel = -ground_vel_abs`.
   - Liga o bit 2 (`rolling`) de `player_status` (`player_status |= $04`, `sonic3k.asm:23765@73de97c`).
   - Desliga a poeira gravando `Dust_anim = 0` (`sonic3k.asm:23766@73de97c`).
   - Toca o efeito sonoro `sfx_Dash` (`$B6`, `sonic3k.asm:23770@73de97c`).
6. **Finalização do quadro (`sonic3k.asm:23771@73de97c` → `:23816-23849@73de97c`):**
   - Salta para a cauda compartilhada da seção 5.2 (passo 3): consome o endereço de retorno da pilha (pulando o restante de `Sonic_MdNormal`), recentraliza `Distance_from_top` em `±2` px rumo a `$0060`, e executa `Player_LevelBound` e `Call_Player_AnglePos`.
   - *Nota importante:* no quadro exato do disparo, `MoveSprite_TestGravity2` **não** roda (pois o restante de `Sonic_MdNormal` foi pulado), mas no quadro seguinte `Sonic_MdNormal` despacha para `Sonic_MdRoll` (porque o bit `rolling` de `player_status` está ligado), que projeta `player_ground_vel` em `player_x_vel` e `player_y_vel` e move o personagem.

---

## 6. Vetores de teste sintéticos (`SD-1` a `SD-5`)

Vetores sintéticos construídos manualmente para validar os testes unitários da engine (`E1`), sem dados copiados da ROM.

### Vetor `SD-1` — Agachar (`Sonic_Duck`), atraso de 120 quadros e início do Spin Dash

- **Cenário:** Sonic parado no chão plano (`player_ground_vel = $0000`, `player_angle = $00`, `player_anim = $05`, `Distance_from_top = $0060`, `player_scroll_delay_counter = 0`, `reverse_gravity_flag = 0`, `player_air_left = 30`).
- **Passo 1 (Quadros 1 a 119 segurando apenas Baixo, `ctrl_1_held_logical = $02`, `ctrl_1_pressed_logical = $00`):**
  - `SonicKnux_Spindash`: no quadro 1 vê `player_anim == $05 != $08` e retorna; nos quadros 2..119 vê `player_anim == $08`, mas `(ctrl_1_pressed_logical & $70) == 0` e retorna.
  - `Sonic_Move` (`Sonic_Duck`): define `player_anim = $08`, incrementa `player_scroll_delay_counter` de `1` até `119` (`$77`), e mantém `Distance_from_top = $0060`.
- **Passo 2 (Quadro 120 segurando apenas Baixo, `ctrl_1_held_logical = $02`, `ctrl_1_pressed_logical = $00`):**
  - `Sonic_Duck`: incrementa `player_scroll_delay_counter` para `120` (`$78`), trava em `120` e reduz `Distance_from_top` de `$0060` para `$005E` (`94` px).
- **Passo 3 (Quadro 121 segurando Baixo e apertando C, `ctrl_1_held_logical = $02`, `ctrl_1_pressed_logical = $20`):**
  - `SonicKnux_Spindash` (Ramo A): vê `player_anim == $08` e `(ctrl_1_pressed_logical & $70) == $20 != 0`.
  - **Saída esperada no fim do quadro 121:**
    - `player_anim = $09`
    - `player_spin_dash_flag = $01`
    - `player_spin_dash_counter = $0000`
    - `Dust_anim = 2`
    - Som emitido: `sfx_Spindash` (`$AB`)
    - `Sonic_Move` não é chamado neste quadro (pilha consumida).

### Vetor `SD-2` — Carga (`+$0200`), teto (`$0800`) e decaimento por quadro (`counter -= counter >> 5`)

- **Cenário:** Sonic já em Spin Dash (`player_spin_dash_flag = $01`, `player_anim = $09`, Baixo segurado `ctrl_1_held_logical = $02`, `Distance_from_top = $005E`).
- **Quadro 1 (Aperta A: `ctrl_1_pressed_logical = $40`, `player_spin_dash_counter` inicial = `$0000`):**
  - Decaimento: `counter == $0000` → não decai.
  - Carga: `+$0200` → `player_spin_dash_counter = $0200`.
  - `Distance_from_top`: recentraliza de `$005E` para `$0060` (`+2`).
- **Quadro 2 (Sem apertar botão de ação: `ctrl_1_pressed_logical = $00`, `player_spin_dash_counter` inicial = `$0200`):**
  - Decaimento: `$0200 - ($0200 >> 5) = $0200 - $0010 = $01F0` (`496`).
  - Carga: nenhuma.
  - **Saída no fim do quadro 2:** `player_spin_dash_counter = $01F0`.
- **Quadro 3 (Aperta B: `ctrl_1_pressed_logical = $10`, `player_spin_dash_counter` inicial = `$01F0`):**
  - Decaimento (ocorre **antes** da soma da bomba): `$01F0 - ($01F0 >> 5) = $01F0 - $000F = $01E1` (`481`).
  - Carga: `$01E1 + $0200 = $03E1` (`993`).
  - **Saída no fim do quadro 3:** `player_spin_dash_counter = $03E1`, `player_anim = $09`, `player_prev_anim = $00`, som `sfx_Spindash` (`$AB`).

### Vetor `SD-3` — Saturação no teto `$0800`

- **Cenário:** Sonic carregando Spin Dash (`player_spin_dash_flag = $01`, `ctrl_1_held_logical = $02`) com `player_spin_dash_counter = $0700` e aperta C (`ctrl_1_pressed_logical = $20`).
- **Cálculo:**
  1. Decaimento: `$0700 - ($0700 >> 5) = $0700 - $0038 = $06C8`.
  2. Soma da bomba: `$06C8 + $0200 = $08C8`.
  3. Saturação: como `$08C8 > $0800`, trava em `$0800`.
- **Saída esperada:** `player_spin_dash_counter = $0800`.

### Vetor `SD-4` — Disparo para a direita sem carga adicional (`counter = $0000`)

- **Cenário:** Sonic em Spin Dash (`player_spin_dash_flag = $01`, `player_spin_dash_counter = $0000`, `Super_Sonic_Knux_flag = 0`, `reverse_gravity_flag = 0`), virado para a direita (`player_status = $00`), em `player_y_pos = $03800000` (`Y = 896` px), `player_y_radius = 19`, `player_x_radius = 9`. No quadro atual, solta Baixo (`ctrl_1_held_logical = $00`).
- **Cálculo (Ramo B2):**
  1. `player_y_radius = 14` (`$0E`), `player_x_radius = 7` (`$07`), `player_anim = $02`.
  2. `player_y_pos` (palavra alta): `$0380 + 5 = $0385` (`player_y_pos = $03850000`).
  3. `player_spin_dash_flag = $00`.
  4. `idx = ($0000 >> 8) & $FF = 0` → `ground_vel_abs = $0800`.
  5. `H_scroll_frame_offset = $2000 - ((($0800 - $0800) * 2) & $1F00) = $2000`.
  6. Como `facing_left == 0`: `player_ground_vel = $0800` (`+8,0` px/quadro).
  7. `player_status` liga bit 2 (`rolling`) → `player_status = $04`.
  8. `Dust_anim = 0`, som `sfx_Dash` (`$B6`).
- **Saída esperada:** `player_ground_vel = $0800`, `H_scroll_frame_offset = $2000`, `player_y_pos = $03850000`, `player_y_radius = 14`, `player_x_radius = 7`, `player_status = $04`, `player_anim = $02`, `player_spin_dash_flag = 0`.

### Vetor `SD-5` — Disparo para a esquerda com carga máxima (`counter = $0800`) e variante Super

- **Cenário:** Sonic em Spin Dash (`player_spin_dash_flag = $01`, `player_spin_dash_counter = $0800`, `reverse_gravity_flag = 0`), virado para a esquerda (`player_status = $01`, bit `facing_left = 1`), `player_y_pos = $02000000`. Solta Baixo (`ctrl_1_held_logical = $00`).
- **Caso A — Sonic Normal (`Super_Sonic_Knux_flag = 0`):**
  1. `idx = ($0800 >> 8) & $FF = 8`.
  2. `ground_vel_abs = $0800 + (8 * $0080) = $0C00` (`12,0` px/quadro).
  3. `H_scroll_frame_offset = $2000 - ((($0C00 - $0800) * 2) & $1F00) = $2000 - $0800 = $1800` (`24` quadros).
  4. Como `facing_left == 1`: `player_ground_vel = -$0C00` (`$F400` em complemento de 2 de 16 bits).
  5. `player_status = $01 | $04 = $05` (`facing_left` + `rolling`), `player_y_pos = $02050000`, `player_y_radius = 14`, `player_x_radius = 7`, `player_anim = $02`.
- **Caso B — Super Sonic (`Super_Sonic_Knux_flag = 1`):**
  1. `idx = 8` → `ground_vel_abs = $0B00 + (8 * $0080) = $0F00` (`15,0` px/quadro).
  2. `H_scroll_frame_offset = $2000 - ((($0F00 - $0800) * 2) & $1F00) = $2000 - $0E00 = $1200` (`18` quadros).
  3. `player_ground_vel = -$0F00` (`$F100` em complemento de 2 de 16 bits).

---

## 7. Fontes

| Arquivo | Linhas (@73de97c) | Conteúdo consultado |
|---------|-------------------|---------------------|
| `sonic3k.asm` | `21881-21883` | Configuração dos ponteiros de parâmetros (`Max_speed`), câmera vertical (`Distance_from_top`) e poeira (`Dust`) em `Obj_Sonic` |
| `sonic3k.asm` | `22328-22337` | Ordem de chamada de `SonicKnux_Spindash` e `Sonic_Move` em `Sonic_MdNormal` |
| `sonic3k.asm` | `22463-22712` | Condições de parada, `Sonic_Duck`, `Sonic_LookUp` e recentralização de `Distance_from_top` em `Sonic_Move` |
| `sonic3k.asm` | `23681-23850` | `SonicKnux_Spindash`, tabelas de velocidade normal e Super/Hyper, decaimento, bomba de carga e `H_scroll_frame_offset` |
| `sonic3k.asm` | `38404-38540` | Consumo de `H_scroll_frame_offset` em `MoveCameraX` e de `Distance_from_top` em `MoveCameraY` |
| `s3.asm` | `20238-20445`, `21274-21423` | Equivalentes no Sonic 3 isolado para comparação de ordem Cima/Baixo e paridade de tabelas |
| `sonic3k.constants.asm` | `15-78`, `153-180`, `318`, `380-385`, `547-548`, `703`, `821` | Offsets da SST do jogador, flags de controle, variáveis de câmera e estado |
