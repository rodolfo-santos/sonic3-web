# Mapa de RAM inicial

| Campo | Valor |
|-------|-------|
| Dono | Analista de Disassembly (`docs/KICKOFF.md:87`) |
| Tarefa | D3 (d) (`docs/KICKOFF.md:166-172`) |
| Status | especificada (espelhado em `docs/specs/INDEX.md`, seção 6.1) |
| Autor e data | Analista de Disassembly, 2026-10-17 |
| Jogo | S3&K: código do S&K com o Sonic 3 encaixado (`docs/specs/SOURCES.md`, seção 2) |
| Serve a | harness (V4, lockstep com ROM), teste diferencial (V6, ADR-0023) e estado da engine (E1) |
| Formato | combinado com o Engenheiro de Verificacao em 2026-10-12; validado por `tools/harness/` |

Como ler este arquivo:

- Endereços absolutos de 24 bits. A RAM de trabalho do 68000 ocupa $FF0000-$FFFFFF
  (`docs/research/hardware.md:179`); valores de 16 e 32 bits ficam em ordem big-endian.
- Endereços calculados por `docs/specs/tools/ram_symbols.pl` no serviço `specs`
  (`docs/specs/SOURCES.md`, seção 3); a coluna "fonte" aponta a linha da declaração.
- Formato 16.16: a palavra alta é o pixel e a baixa é a fração. Formato 8.8: o byte alto é o pixel e
  o baixo é a fração, em pixels por quadro. Uma velocidade 8.8 é somada à posição 16.16 depois de
  deslocada 8 bits para a esquerda, ou seja, alinhada com os 16 bits do meio
  (`sonic3k.asm:36072-36103@73de97c`).
- Grupo de objeto: as linhas `slot_base`, `slot_size` e `slot_count`, logo abaixo do título, dão o
  endereço do primeiro slot, o tamanho de cada slot em bytes e quantos slots o grupo descreve; o
  endereço de cada campo é `+$xx` dentro do slot.
- Campo com formato `flags`: a subtabela de bits fica logo depois da tabela do grupo, sob o título
  `#### Bits de <nome>`. Bit que não aparece na subtabela não tem nome na fonte.
- Esta é a versão inicial (jogador, câmera, contador de quadros, gerador aleatório e estado do
  jogo). Campos de outros objetos, água, anéis e fase entram com as especificações que os usam.

### Contador de quadros

| nome | endereço | bits | sinal | formato | faixa | significado | lockstep | fonte |
|------|----------|------|-------|---------|-------|-------------|----------|-------|
| level_frame_counter | $FFFE04 | 16 | não | int | - | quadros desde o início da fase | sim | `sonic3k.constants.asm:804@73de97c` |
| v_int_run_count | $FFFE0C | 32 | não | int | - | quantas vezes a interrupção de vídeo rodou, inclusive em quadro atrasado | não: conta quadros de vídeo do console, que podem não ter quadro de lógica correspondente na engine | `sonic3k.constants.asm:812@73de97c` |
| lag_frame_count | $FFF628 | 16 | não | int | - | quadros de vídeo em que a lógica do jogo não terminou a tempo; zerado ao fim de um quadro normal | não: depende do tempo de processamento do original | `sonic3k.constants.asm:574@73de97c` |

### Gerador aleatório

| nome | endereço | bits | sinal | formato | faixa | significado | lockstep | fonte |
|------|----------|------|-------|---------|-------|-------------|----------|-------|
| rng_seed | $FFF636 | 32 | não | int | - | semente do gerador de números aleatórios; o algoritmo fica numa especificação própria | sim | `sonic3k.constants.asm:582@73de97c` |

### Estado do jogo

| nome | endereço | bits | sinal | formato | faixa | significado | lockstep | fonte |
|------|----------|------|-------|---------|-------|-------------|----------|-------|
| game_mode | $FFF600 | 8 | não | int | 0..80 | modo de jogo atual, em múltiplos de 4 (0 é a tela da Sega, 12 é a fase; `docs/specs/rom/identification.md`, seção 5) | sim | `sonic3k.constants.asm:544@73de97c`; `sonic3k.asm:447-467@73de97c` |
| game_paused | $FFF63A | 16 | não | int | - | jogo pausado quando diferente de zero [dedução pelo nome] | sim | `sonic3k.constants.asm:583@73de97c` |
| current_zone | $FFFE10 | 8 | não | int | - | zona atual | sim | `sonic3k.constants.asm:814@73de97c` |
| current_act | $FFFE11 | 8 | não | int | - | ato atual da zona | sim | `sonic3k.constants.asm:815@73de97c` |
| apparent_zone | $FFEE4E | 8 | não | int | - | zona mostrada ao jogador; sempre igual à zona atual | sim | `sonic3k.constants.asm:400@73de97c` |
| apparent_act | $FFEE4F | 8 | não | int | - | ato mostrado ao jogador; pode diferir do ato atual (ex.: a Angel Island depois do incêndio mostra ato 1 já estando no ato 2) | sim | `sonic3k.constants.asm:401@73de97c` |
| player_mode | $FFFF08 | 16 | não | int | 0..3 | 0 Sonic e Tails, 1 só Sonic, 2 só Tails, 3 só Knuckles | sim | `sonic3k.constants.asm:914@73de97c` |
| level_started_flag | $FFF711 | 8 | não | int | - | sinaliza que a fase começou [dedução pelo nome] | sim | `sonic3k.constants.asm:647@73de97c` |
| reverse_gravity_flag | $FFF7C6 | 8 | não | int | - | gravidade invertida quando diferente de zero; muda o movimento dos objetos (`sonic3k.asm:36108-36110@73de97c`) | sim | `sonic3k.constants.asm:703@73de97c` |
| disable_death_plane | $FFF7C9 | 8 | não | int | - | desativa o plano de morte inferior por queda no abismo quando diferente de zero | sim | `sonic3k.asm:23224@73de97c` |
| ring_count | $FFFE20 | 16 | não | int | - | anéis do jogador 1 | sim | `sonic3k.constants.asm:828@73de97c` |
| rings_frame_timer | $FFFEB2 | 8 | sim | int | - | contador regressivo da animação global dos anéis | sim | `sonic3k.constants.asm:879@73de97c` |
| rings_frame | $FFFEB3 | 8 | não | int | 0..3 | quadro global atual dos anéis estáticos | sim | `sonic3k.constants.asm:880@73de97c` |
| life_count | $FFFE12 | 8 | não | int | - | vidas | sim | `sonic3k.constants.asm:816@73de97c` |
| timer_minute | $FFFE23 | 8 | não | int | - | minutos do cronômetro da fase | sim | `sonic3k.constants.asm:830@73de97c` |
| timer_second | $FFFE24 | 8 | não | int | - | segundos do cronômetro da fase | sim | `sonic3k.constants.asm:831@73de97c` |
| timer_frame | $FFFE25 | 8 | não | int | - | quadros do cronômetro da fase | sim | `sonic3k.constants.asm:832@73de97c` |
| sk_alone_flag | $FFFFAE | 16 | não | int | - | $0000 com o Sonic 3 encaixado (S3&K), $FFFF com o S&K sozinho (`docs/specs/rom/identification.md`, seção 3) | sim | `sonic3k.constants.asm:967@73de97c` |
| blue_spheres_header_flag | $FFFF9F | 8 | não | int | - | texto de sistema achado no cartucho encaixado, só no modo Blue Sphere | sim | `sonic3k.constants.asm:958@73de97c` |
| graphics_flags | $FFFFD8 | 8 | não | flags | - | região do console copiada na partida | sim | `sonic3k.constants.asm:994@73de97c`; `sonic3k.asm:412-414@73de97c` |
| init_marker | $FFFFFC | 32 | não | int | - | marca de "já iniciado" ("SM&K"), sobrevive ao reset | sim | `sonic3k.constants.asm:1026-1028@73de97c` |

#### Bits de graphics_flags

| bit | nome | significado |
|-----|------|-------------|
| 6 | pal_console | 1 quando o console é PAL (bit 6 do registrador de versão, `docs/research/hardware.md:364`) |
| 7 | export_console | 1 quando o console é de exportação (bit 7 do registrador de versão, idem) |

### Controle do jogador 1

| nome | endereço | bits | sinal | formato | faixa | significado | lockstep | fonte |
|------|----------|------|-------|---------|-------|-------------|----------|-------|
| ctrl_1_held_logical | $FFF602 | 8 | não | flags | - | botões que o jogo considera segurados; é o que a física do jogador lê (`sonic3k.asm:22471@73de97c`) | sim | `sonic3k.constants.asm:547@73de97c` |
| ctrl_1_pressed_logical | $FFF603 | 8 | não | flags | - | botões que o jogo considera apertados neste quadro | sim | `sonic3k.constants.asm:548@73de97c` |
| ctrl_1_held | $FFF604 | 8 | não | flags | - | botões segurados lidos do controle | sim | `sonic3k.constants.asm:550@73de97c` |
| ctrl_1_pressed | $FFF605 | 8 | não | flags | - | botões apertados pela primeira vez neste quadro, lidos do controle | sim | `sonic3k.constants.asm:551@73de97c` |
| ctrl_1_locked | $FFF7CA | 8 | não | int | - | quando diferente de zero, o jogo não copia o controle lido para os campos lógicos | sim | `sonic3k.constants.asm:707@73de97c` |

O significado de `ctrl_1_locked` é [dedução] pelo nome; a cópia entre os campos lidos e os lógicos
fica para a especificação da leitura do controle.

#### Bits de ctrl_1_held_logical

| bit | nome | significado |
|-----|------|-------------|
| 0 | up | cima |
| 1 | down | baixo |
| 2 | left | esquerda |
| 3 | right | direita |
| 4 | button_b | botão B |
| 5 | button_c | botão C |
| 6 | button_a | botão A |
| 7 | start | Start |

#### Bits de ctrl_1_pressed_logical

| bit | nome | significado |
|-----|------|-------------|
| 0 | up | cima |
| 1 | down | baixo |
| 2 | left | esquerda |
| 3 | right | direita |
| 4 | button_b | botão B |
| 5 | button_c | botão C |
| 6 | button_a | botão A |
| 7 | start | Start |

#### Bits de ctrl_1_held

| bit | nome | significado |
|-----|------|-------------|
| 0 | up | cima |
| 1 | down | baixo |
| 2 | left | esquerda |
| 3 | right | direita |
| 4 | button_b | botão B |
| 5 | button_c | botão C |
| 6 | button_a | botão A |
| 7 | start | Start |

#### Bits de ctrl_1_pressed

| bit | nome | significado |
|-----|------|-------------|
| 0 | up | cima |
| 1 | down | baixo |
| 2 | left | esquerda |
| 3 | right | direita |
| 4 | button_b | botão B |
| 5 | button_c | botão C |
| 6 | button_a | botão A |
| 7 | start | Start |

Fonte dos bits de botão: `sonic3k.constants.asm:153-160@73de97c`.

### Câmera

| nome | endereço | bits | sinal | formato | faixa | significado | lockstep | fonte |
|------|----------|------|-------|---------|-------|-------------|----------|-------|
| h_scroll_amount | $FFEE00 | 16 | sim | 8.8 | - | deslocamento horizontal sofrido pela câmera no último quadro (`pixels * 256`) | sim | `sonic3k.constants.asm:360@73de97c` |
| v_scroll_amount | $FFEE02 | 16 | sim | 8.8 | - | deslocamento vertical sofrido pela câmera no último quadro (`pixels * 256`) | sim | `sonic3k.constants.asm:361@73de97c` |
| scroll_lock | $FFEE0A | 8 | não | int | - | trava de rolagem; congela movimentação de câmera quando diferente de zero | sim | `sonic3k.constants.asm:366@73de97c` |
| camera_target_max_y_pos | $FFEE12 | 16 | não | int | - | limite inferior alvo de Y da câmera em pixels | sim | `sonic3k.constants.asm:371@73de97c` |
| camera_min_x_pos | $FFEE14 | 16 | não | int | - | limite esquerdo da câmera, em pixels | sim | `sonic3k.constants.asm:372@73de97c` |
| camera_max_x_pos | $FFEE16 | 16 | não | int | - | limite direito da câmera, em pixels | sim | `sonic3k.constants.asm:373@73de97c` |
| camera_min_y_pos | $FFEE18 | 16 | não | int | - | limite de cima da câmera, em pixels | sim | `sonic3k.constants.asm:374@73de97c` |
| camera_max_y_pos | $FFEE1A | 16 | não | int | - | limite de baixo da câmera, em pixels; o único que pode diferir do valor-alvo | sim | `sonic3k.constants.asm:375@73de97c` |
| h_scroll_frame_offset | $FFEE24 | 16 | não | int | - | atraso horizontal da câmera em múltiplos de 256 no histórico de posição | sim | `sonic3k.constants.asm:380@73de97c` |
| pos_table_index | $FFEE26 | 16 | não | int | - | índice circular atual no buffer de histórico de posições (`Pos_table`) | sim | `sonic3k.constants.asm:381@73de97c` |
| distance_from_top | $FFEE2C | 16 | não | int | - | distância vertical alvo do jogador ao topo da tela, em pixels (padrão 96) | sim | `sonic3k.constants.asm:384@73de97c` |
| deform_lock | $FFEE30 | 8 | não | int | - | trava do gerenciador de deformação/câmera | sim | `sonic3k.constants.asm:386@73de97c` |
| camera_max_y_pos_changing | $FFEE32 | 8 | não | int | - | flag que sinaliza ajuste gradual em andamento do limite inferior de Y | sim | `sonic3k.constants.asm:388@73de97c` |
| dynamic_resize_routine | $FFEE33 | 8 | não | int | - | rotina de redimensionamento dinâmico da fase atual | sim | `sonic3k.constants.asm:389@73de97c` |
| fast_v_scroll_flag | $FFEE39 | 8 | não | int | - | se diferente de zero permite velocidade vertical máxima de 24 px/quadro no solo | sim | `sonic3k.constants.asm:391@73de97c` |
| camera_x_pos | $FFEE78 | 32 | não | 16.16 | - | posição X da câmera; o jogo quase sempre lê só a palavra alta (pixel) | sim | `sonic3k.constants.asm:427@73de97c` |
| camera_y_pos | $FFEE7C | 32 | não | 16.16 | - | posição Y da câmera; idem | sim | `sonic3k.constants.asm:428@73de97c` |

O formato 16.16 da câmera é [dedução] pelo uso: a palavra alta é lida como pixel em centenas de
pontos, e a posição inteira é somada como 32 bits em `sonic3k.asm:119843@73de97c` e
`:132699@73de97c`. O sinal "não" das posições também é [dedução]: pixel de fase não é negativo.

### Jogador

- slot_base: $FFB000
- slot_size: $4A
- slot_count: 2

O slot 0 é o jogador 1 e o slot 1 é o jogador 2 (Tails no jogo Sonic e Tails); os 110 slots de
objeto começam no mesmo endereço (`sonic3k.constants.asm:310-314@73de97c`). Os campos abaixo são os
da convenção dos personagens (`sonic3k.constants.asm:8-78@73de97c`); `$4A` são 74 bytes.

| nome | endereço | bits | sinal | formato | faixa | significado | lockstep | fonte |
|------|----------|------|-------|---------|-------|-------------|----------|-------|
| player_code | +$00 | 32 | não | int | - | endereço da rotina que o objeto executa | não: endereço de código do original | `sonic3k.constants.asm:8@73de97c` |
| player_routine | +$05 | 8 | não | int | - | índice da rotina atual do personagem | sim | `sonic3k.constants.asm:20@73de97c` |
| player_x_pos | +$10 | 32 | não | 16.16 | - | posição X na fase | sim | `sonic3k.constants.asm:15@73de97c` |
| player_y_pos | +$14 | 32 | não | 16.16 | - | posição Y na fase | sim | `sonic3k.constants.asm:16@73de97c` |
| player_x_vel | +$18 | 16 | sim | 8.8 | - | velocidade X | sim | `sonic3k.constants.asm:21@73de97c` |
| player_y_vel | +$1A | 16 | sim | 8.8 | - | velocidade Y | sim | `sonic3k.constants.asm:22@73de97c` |
| player_ground_vel | +$1C | 16 | sim | 8.8 | - | velocidade ao longo do chão; não muda no ar | sim | `sonic3k.constants.asm:51@73de97c` |
| player_y_radius | +$1E | 8 | não | int | - | metade da altura de colisão, em pixels | sim | `sonic3k.constants.asm:23@73de97c` |
| player_x_radius | +$1F | 8 | não | int | - | metade da largura de colisão, em pixels | sim | `sonic3k.constants.asm:24@73de97c` |
| player_anim | +$20 | 8 | não | int | - | animação atual | sim | `sonic3k.constants.asm:25@73de97c` |
| player_mapping_frame | +$22 | 8 | não | int | - | quadro de desenho atual | sim | `sonic3k.constants.asm:17@73de97c` |
| player_double_jump_property | +$25 | 8 | não | int | - | Tails: metade dos quadros de voo restantes; Knuckles: uso ligado ao planar | sim | `sonic3k.constants.asm:52@73de97c` |
| player_angle | +$26 | 8 | não | int | 0..255 | ângulo no plano da tela; 0 é o chão plano e 256 seria uma volta inteira | sim | `sonic3k.constants.asm:29@73de97c` |
| player_flip_angle | +$27 | 8 | não | int | 0..255 | ângulo em torno do eixo horizontal (giros), 256 seria uma volta | sim | `sonic3k.constants.asm:53@73de97c` |
| player_status | +$2A | 8 | não | flags | - | estado do personagem | sim | `sonic3k.constants.asm:30@73de97c` |
| player_status_secondary | +$2B | 8 | não | flags | - | escudos e poderes | sim | `sonic3k.constants.asm:54@73de97c` |
| player_air_left | +$2C | 8 | não | int | - | ar restante debaixo d'água | sim | `sonic3k.constants.asm:55@73de97c` |
| player_flip_type | +$2D | 8 | não | int | - | tipo de giro; o bit 7 inverte o giro | sim | `sonic3k.constants.asm:56@73de97c` |
| player_object_control | +$2E | 8 | não | flags | - | controle tomado por um objeto | sim | `sonic3k.constants.asm:57@73de97c` |
| player_double_jump_flag | +$2F | 8 | não | int | - | estado do segundo pulo; o sentido depende do personagem | sim | `sonic3k.constants.asm:58@73de97c` |
| player_flips_remaining | +$30 | 8 | não | int | - | giros restantes | sim | `sonic3k.constants.asm:59@73de97c` |
| player_flip_speed | +$31 | 8 | não | int | - | velocidade do giro | sim | `sonic3k.constants.asm:60@73de97c` |
| player_move_lock | +$32 | 16 | não | int | - | trava do controle horizontal; conta para baixo até 0 | sim | `sonic3k.constants.asm:61@73de97c` |
| player_invulnerability_timer | +$34 | 8 | não | int | - | invulnerabilidade depois de dano; cai 1 por quadro | sim | `sonic3k.constants.asm:62@73de97c` |
| player_invincibility_timer | +$35 | 8 | não | int | - | invencibilidade; cai 1 a cada 8 quadros | sim | `sonic3k.constants.asm:63@73de97c` |
| player_speed_shoes_timer | +$36 | 8 | não | int | - | tênis de velocidade; cai 1 a cada 8 quadros | sim | `sonic3k.constants.asm:64@73de97c` |
| player_character_id | +$38 | 8 | não | int | 0..2 | 0 Sonic, 1 Tails, 2 Knuckles | sim | `sonic3k.constants.asm:66@73de97c` |
| player_scroll_delay_counter | +$39 | 8 | não | int | - | quadros olhando para cima ou para baixo; a câmera começa a andar ao chegar a 120 | sim | `sonic3k.constants.asm:67@73de97c` |
| player_next_tilt | +$3A | 8 | não | int | 0..255 | ângulo do chão à frente do personagem | sim | `sonic3k.constants.asm:68@73de97c` |
| player_tilt | +$3B | 8 | não | int | 0..255 | ângulo do chão | sim | `sonic3k.constants.asm:69@73de97c` |
| player_stick_to_convex | +$3C | 8 | não | int | - | prende o personagem a superfícies convexas (ex.: discos giratórios) | sim | `sonic3k.constants.asm:70@73de97c` |
| player_spin_dash_flag | +$3D | 8 | não | flags | - | spin dash e rolar forçado | sim | `sonic3k.constants.asm:71@73de97c` |
| player_spin_dash_counter | +$3E | 16 | não | int | - | carga do spin dash | sim | `sonic3k.constants.asm:72@73de97c` |
| player_jumping | +$40 | 8 | não | int | - | sinaliza que o personagem está num pulo [dedução pelo nome] | sim | `sonic3k.constants.asm:73@73de97c` |
| player_interact | +$42 | 16 | não | int | - | endereço de RAM do último objeto em que o personagem pisou | não: guarda endereço de RAM do original; a engine pode guardar o número do slot | `sonic3k.constants.asm:74@73de97c` |
| player_default_y_radius | +$44 | 8 | não | int | - | valor normal de `player_y_radius` | sim | `sonic3k.constants.asm:75@73de97c` |
| player_default_x_radius | +$45 | 8 | não | int | - | valor normal de `player_x_radius` | sim | `sonic3k.constants.asm:76@73de97c` |
| player_top_solid_bit | +$46 | 8 | não | int | 12..14 | bit da colisão que vale como chão por cima (12 ou 14) | sim | `sonic3k.constants.asm:77@73de97c` |
| player_lrb_solid_bit | +$47 | 8 | não | int | 13..15 | bit da colisão que vale para lados e teto (13 ou 15) | sim | `sonic3k.constants.asm:78@73de97c` |

#### Bits de player_status

| bit | nome | significado |
|-----|------|-------------|
| 0 | facing_left | 1 quando virado para a esquerda: andar para a esquerda liga o bit e para a direita desliga (`sonic3k.asm:22828@73de97c` e `:22896@73de97c`) |
| 1 | in_air | no ar |
| 2 | rolling | rolando |
| 3 | on_object | em pé sobre um objeto |
| 4 | roll_jump | pulou enquanto rolava |
| 5 | pushing | empurrando |
| 6 | underwater | debaixo d'água |

Fonte dos nomes: `sonic3k.constants.asm:174-180@73de97c`.

#### Bits de player_status_secondary

| bit | nome | significado |
|-----|------|-------------|
| 0 | shield | tem escudo |
| 1 | invincible | invencível |
| 2 | speed_shoes | com tênis de velocidade |
| 4 | fire_shield | escudo de fogo |
| 5 | lightning_shield | escudo elétrico |
| 6 | bubble_shield | escudo de bolha |

Fonte dos nomes: `sonic3k.constants.asm:184-190@73de97c`.

#### Bits de player_object_control

| bit | nome | significado |
|-----|------|-------------|
| 0 | can_jump_out | o personagem pode sair pulando |
| 7 | cannot_jump_out | o personagem não pode sair |

Fonte: comentário de `sonic3k.constants.asm:57@73de97c`, em palavras próprias.

#### Bits de player_spin_dash_flag

| bit | nome | significado |
|-----|------|-------------|
| 1 | spin_dash | carregando spin dash |
| 7 | forced_roll | rolar forçado |

Fonte: comentário de `sonic3k.constants.asm:71@73de97c`, em palavras próprias.

### Parâmetros de velocidade do jogador

| nome | endereço | bits | sinal | formato | faixa | significado | lockstep | fonte |
|------|----------|------|-------|---------|-------|-------------|----------|-------|
| max_speed | $FFF760 | 16 | sim | 8.8 | - | velocidade máxima atual do jogador 1 | sim | `sonic3k.constants.asm:669@73de97c` |
| acceleration | $FFF762 | 16 | sim | 8.8 | - | aceleração atual do jogador 1 | sim | `sonic3k.constants.asm:670@73de97c` |
| deceleration | $FFF764 | 16 | sim | 8.8 | - | desaceleração atual do jogador 1 | sim | `sonic3k.constants.asm:671@73de97c` |
| max_speed_p2 | $FFFEC0 | 16 | sim | 8.8 | - | velocidade máxima atual do jogador 2 | sim | `sonic3k.constants.asm:890@73de97c` |
| acceleration_p2 | $FFFEC2 | 16 | sim | 8.8 | - | aceleração atual do jogador 2 | sim | `sonic3k.constants.asm:891@73de97c` |
| deceleration_p2 | $FFFEC4 | 16 | sim | 8.8 | - | desaceleração atual do jogador 2 | sim | `sonic3k.constants.asm:892@73de97c` |

Quem grava esses valores e quando (personagem, tênis, água, super) está em
`docs/specs/player/physics-parameters.md`.

## Fontes

- Clone `skdisasm@73de97c` (`docs/specs/SOURCES.md`), lido em 2026-10-12 e 2026-10-17:
  `sonic3k.constants.asm:8-78`, `:153-190`, `:310-314`, `:370-430`, `:540-590`, `:640-710`,
  `:796-832`, `:885-1028`; `sonic3k.asm:22463-22960`, `:36072-36110`.
- Endereços: `.scratch/specs-work/ram_sk.tsv`, gerado por `docs/specs/tools/ram_symbols.pl`.
- `docs/research/hardware.md:179` e `:364`.
