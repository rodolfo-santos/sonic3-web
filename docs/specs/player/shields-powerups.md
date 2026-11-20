# Caixas de Poderes (`Obj_Monitor`), Escudos Elementais, Insta-Shield, Invencibilidade e Speed Shoes

| Campo | Valor |
|-------|-------|
| Rotinas | `Obj_Monitor` / `Obj_MonitorContents` (`sonic3k.asm:40482-41030@73de97c`), `Touch_Monitor` (`sonic3k.asm:20836-20910@73de97c`), `Sonic_ShieldMoves` / `Sonic_FireShield` / `Sonic_LightningShield` / `Sonic_BubbleShield` / `Sonic_InstaShield` (`sonic3k.asm:23432-23518@73de97c`), `BubbleShield_Bounce` (`sonic3k.asm:24415-24475@73de97c`), `Obj_InstaShield` / `Obj_FireShield` / `Obj_LightningShield` / `Obj_BubbleShield` (`sonic3k.asm:34606-34975@73de97c`), `Obj_Invincibility` (`sonic3k.asm:33791-33938@73de97c`), `Sonic_Display` (`sonic3k.asm:22073-22145@73de97c`), `Test_Ring_Collisions` / `Obj_Attracted_Ring` (`sonic3k.asm:18480-18590@73de97c`, `:35750-35881@73de97c`) |
| Endereços de entrada | Imagem S3&K 4MB: `Obj_Monitor` = ID `$01` (`Levels/Misc/Object pointers - SK Set 1.asm:2@73de97c`) |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-16 |
| Chamada por | `Run_Objects`, `Sonic_Control` (`Sonic_Display`, `TouchResponse`) e `Sonic_MdAir` / `Sonic_MdJump` (`Sonic_JumpHeight`) |
| Chama | `SolidObject_cont`, `MoveSprite`, `MoveSprite2`, `AllocateObjectAfterCurrent`, `Play_SFX`, `Play_Music`, `Change_Music_Tempo`, `Reset_Player_Position_Array`, `Player_ResetAirTimer`, `GetSineCosine` |

## Propósito

Especificar o funcionamento físico e lógico das caixas de itens (`Obj_Monitor`, subtipos 1 a 8), a entrega de recompensas por `Obj_MonitorContents`, as habilidades aéreas dos três escudos elementais (Fire Dash, Lightning Double Jump com faíscas e atração magnética de anéis, Bubble Bounce com imunidade ao afogamento), o ataque aéreo Insta-Shield do Sonic sem escudo, e a temporização de Invencibilidade e Speed Shoes.

---

## Entradas e Estado de RAM

Nomes padronizados conforme `docs/specs/RAM_MAP.md`:

| Variável | Endereço / Offset | Largura e Sinal | Formato | Papel nas rotinas | Fonte |
|----------|-------------------|-----------------|---------|-------------------|-------|
| `player_x_pos` | `+$10` (`$FFB010`) | 32 bits, sem sinal | 16.16 | Posição horizontal do jogador | `sonic3k.constants.asm:15@73de97c` |
| `player_y_pos` | `+$14` (`$FFB014`) | 32 bits, sem sinal | 16.16 | Posição vertical do jogador | `sonic3k.constants.asm:16@73de97c` |
| `player_x_vel` | `+$18` (`$FFB018`) | 16 bits, com sinal | 8.8 | Velocidade horizontal do jogador | `sonic3k.constants.asm:21@73de97c` |
| `player_y_vel` | `+$1A` (`$FFB01A`) | 16 bits, com sinal | 8.8 | Velocidade vertical do jogador | `sonic3k.constants.asm:22@73de97c` |
| `player_ground_vel` | `+$1C` (`$FFB01C`) | 16 bits, com sinal | 8.8 | Velocidade no solo | `sonic3k.constants.asm:51@73de97c` |
| `player_anim` | `+$20` (`$FFB020`) | 8 bits, sem sinal | id | `2` = rolando (condição para quebrar monitor) | `sonic3k.constants.asm:25@73de97c` |
| `player_angle` | `+$26` (`$FFB026`) | 8 bits, sem sinal | ângulo | Ângulo do terreno no quique do Bubble Shield | `sonic3k.constants.asm:29@73de97c` |
| `player_status` | `+$2A` (`$FFB02A`) | 8 bits, sem sinal | flags | Bit 0 `facing_left`, bit 1 `in_air`, bit 2 `rolling`, bit 3 `on_object`, bit 4 `roll_jump`, bit 6 `underwater` | `sonic3k.constants.asm:30@73de97c`, `:174-180@73de97c` |
| `player_status_secondary` | `+$2B` (`$FFB02B`) | 8 bits, sem sinal | flags | Bit 0 `shield` (`$01`), bit 1 `invincible` (`$02`), bit 2 `speed_shoes` (`$04`), bit 4 `fire_shield` (`$10`), bit 5 `lightning_shield` (`$20`), bit 6 `bubble_shield` (`$40`) | `sonic3k.constants.asm:54@73de97c`, `:184-190@73de97c` |
| `player_air_left` | `+$2C` (`$FFB02C`) | 8 bits, sem sinal | segundos | Oxigênio restante (restaurado para `30` pelo Bubble Shield) | `sonic3k.constants.asm:55@73de97c` |
| `player_double_jump_flag` | `+$2F` (`$FFB02F`) | 8 bits, sem sinal | estado | `0` = habilidade aérea disponível; `1` = em uso (ou ataque ativo do Insta-Shield); `2` = ataque do Insta-Shield encerrado no ar | `sonic3k.constants.asm:58@73de97c` |
| `player_invincibility_timer` | `+$35` (`$FFB035`) | 8 bits, sem sinal | pacotes de 8q | Temporizador de invencibilidade (`150` unidades = 1200 quadros; decrementa 1 a cada 8 quadros) | `sonic3k.constants.asm:63@73de97c` |
| `player_speed_shoes_timer` | `+$36` (`$FFB036`) | 8 bits, sem sinal | pacotes de 8q | Temporizador do Speed Shoes (`150` unidades = 1200 quadros; decrementa 1 a cada 8 quadros) | `sonic3k.constants.asm:64@73de97c` |
| `player_jumping` | `+$40` (`$FFB040`) | 8 bits, sem sinal | flag | `1` = pulo iniciado pelo jogador (pré-condição para `Sonic_ShieldMoves`) | `sonic3k.constants.asm:73@73de97c` |
| `max_speed` | `$FFF760` | 16 bits, com sinal | 8.8 | Velocidade máxima horizontal do Jogador 1 (`$0600` normal, `$0C00` com Speed Shoes) | `sonic3k.constants.asm:669@73de97c` |
| `acceleration` | `$FFF762` | 16 bits, com sinal | 8.8 | Aceleração horizontal do Jogador 1 (`$000C` normal, `$0018` com Speed Shoes) | `sonic3k.constants.asm:670@73de97c` |
| `deceleration` | `$FFF764` | 16 bits, com sinal | 8.8 | Desaceleração horizontal do Jogador 1 (`$0080` normal e com Speed Shoes) | `sonic3k.constants.asm:671@73de97c` |
| `H_scroll_frame_offset` | `$FFEE24` | 16 bits, sem sinal | 8.8 | Atraso horizontal da câmera (`$2000` = 32 quadros no Fire Dash) | `sonic3k.constants.asm:380@73de97c` |
| `level_frame_counter` | `$FFFE04` | 16 bits, sem sinal | quadros | Usado em `(level_frame_counter & 7) == 0` para decrementar timers de Invencibilidade e Speed Shoes | `sonic3k.constants.asm:804@73de97c` |
| `Shield` | `$FFCCE8` | 74 bytes | slot SST | Slot reservado para o objeto de escudo do Jogador 1 (`Shield+anim` em `+$20`) | `sonic3k.constants.asm:325@73de97c` |
| `Invincibility_stars` | `$FFCD7C` | 296 bytes | 4 slots SST | Slots reservados para as estrelas de invencibilidade | `sonic3k.constants.asm:327@73de97c` |

---

## Saídas e Efeitos na RAM

| Variável | O que muda | Em que condição | Fonte |
|----------|------------|-----------------|-------|
| `player_y_vel` | Invertido (`-player_y_vel`) ao quebrar monitor; `0` no Fire Dash; `-$0580` no Lightning Jump; `+$0800` na descida e `-$0780` (ou `-$0400` na água) no quique do Bubble Shield | Quebra de monitor ou uso de habilidade aérea de escudo | `sonic3k.asm:20905@73de97c`, `:23461@73de97c`, `:23473@73de97c`, `:23486@73de97c`, `:24438-24453@73de97c` |
| `player_x_vel` e `player_ground_vel` | `±$0800` no Fire Dash; `0` na descida do Bubble Shield | Uso aéreo do Fire Shield ou Bubble Shield | `sonic3k.asm:23453-23460@73de97c`, `:23484-23485@73de97c` |
| `H_scroll_frame_offset` | Recebe `$2000` (32 quadros) e reseta `Pos_table` | Disparo do Fire Shield Dash | `sonic3k.asm:23462-23463@73de97c` |
| `player_status_secondary` | Atualiza bits de escudo (`$11` fogo, `$21` raio, `$41` bolha), invencibilidade (`|$02`) ou speed shoes (`|$04`) | Coleta de monitor, entrada na água (fogo/raio) ou fim de temporizador | `sonic3k.asm:22101@73de97c`, `:22125@73de97c`, `:40857-40946@73de97c` |
| `max_speed`, `acceleration`, `deceleration` | Passam a `$0C00`, `$0018`, `$0080` ao pegar Speed Shoes; voltam a `$0600`, `$000C`, `$0080` ao expirar | Coleta e expiração do Speed Shoes | `sonic3k.asm:22115-22117@73de97c`, `:40863-40865@73de97c` |

---

## Constantes

| Nome descritivo | Valor (hex) | Valor convertido | Unidade | Fonte |
|-----------------|-------------|------------------|---------|-------|
| Semilargura sólida do monitor | `$0019` | 25 | pixels | `sonic3k.asm:40522@73de97c` |
| Semialtura sólida do monitor | `$0010` / `$0011` | 16 (ar) / 17 (solo) | pixels | `sonic3k.asm:40523-40525@73de97c` |
| Raio de colisão `Touch_Sizes` do monitor (`$46`) | `$10 × $10` | 16 × 16 | pixels | `sonic3k.asm:20756@73de97c`, `:40517@73de97c` |
| Velocidade inicial do ícone (`Obj_MonitorContents`) | `-$0300` | -768 (-3,0) | subpixels/quadro | `sonic3k.asm:40731@73de97c` |
| Desaceleração de subida do ícone | `+$0018` | +24 | subpixels/quadro² | `sonic3k.asm:40760@73de97c` |
| Espera do ícone no topo antes de sumir | `$001D` | 29 (30 quadros) | quadros | `sonic3k.asm:40774@73de97c` |
| Anéis concedidos pelo monitor Super Ring | `$000A` | 10 | anéis | `sonic3k.asm:40822@73de97c`, `:40828@73de97c` |
| Contador inicial de Invencibilidade / Speed Shoes | `$96` | 150 (1200 quadros = 20 s) | blocos de 8 quadros | `sonic3k.asm:40858@73de97c`, `:40946@73de97c` |
| `max_speed` com Speed Shoes | `$0C00` | 3072 (12,0) | subpixels/quadro | `sonic3k.asm:40863@73de97c` |
| `acceleration` com Speed Shoes | `$0018` | 24 (0,09375) | subpixels/quadro² | `sonic3k.asm:40864@73de97c` |
| Velocidade horizontal do Fire Shield Dash | `±$0800` | ±2048 (±8,0) | subpixels/quadro | `sonic3k.asm:23453@73de97c` |
| Atraso de câmera do Fire Shield Dash | `$2000` | 8192 (32 quadros) | 8.8 quadros | `sonic3k.asm:23462@73de97c` |
| Impulso vertical do Lightning Double Jump | `-$0580` | -1408 (-5,5) | subpixels/quadro | `sonic3k.asm:23473@73de97c` |
| Velocidade inicial das 4 faíscas do Lightning Jump | `±$0200, ±$0200` | ±512 (±2,0) | subpixels/quadro | `sonic3k.asm:34880-34884@73de97c` |
| Gravidade das faíscas do Lightning Jump | `+$0018` | +24 | subpixels/quadro² | `sonic3k.asm:34889@73de97c` |
| Raio de atração magnética de anéis | `$0040` | 64 (janela 128×128) | pixels | `sonic3k.asm:18492-18497@73de97c` |
| Aceleração de anel atraído (a favor) | `$0030` | 48 (0,1875) | subpixels/quadro² | `sonic3k.asm:35837@73de97c`, `:35859@73de97c` |
| Aceleração de anel atraído (contra a velocidade) | `$00C0` | 192 (0,75) | subpixels/quadro² | `sonic3k.asm:35845-35846@73de97c`, `:35853-35854@73de97c` |
| Velocidade de descida do Bubble Shield Bounce | `+$0800` | +2048 (+8,0) | subpixels/quadro | `sonic3k.asm:23486@73de97c` |
| Impulso de quique do Bubble Shield (fora d'água) | `$0780` | 1920 (7,5) | subpixels/quadro | `sonic3k.asm:24438@73de97c` |
| Impulso de quique do Bubble Shield (na água) | `$0400` | 1024 (4,0) | subpixels/quadro | `sonic3k.asm:24441@73de97c` |

Conversões feitas com: `printf '%d\n' 0x19 0x10 0x300 0x18 0x1D 0x0A 0x96 0xC00 0x800 0x2000 0x580 0x200 0x40 0x30 0xC0 0x780 0x400`.

---

## Comportamento

### 1. Caixas de Poderes (`Obj_Monitor` e `Obj_MonitorContents`)

#### 1.1. Comportamento Sólido e Quebra (`sonic3k.asm:20836-20910@73de97c`, `:40496-40710@73de97c`)

1. **Inicialização (`Obj_MonitorInit`):**
   - Configura `x_radius = 15`, `y_radius = 15`, `width_pixels = 14`, `height_pixels = 16`, prioridade `$0180`.
   - Se o bit 0 na entrada da tabela de persistência (`respawn_addr`) já estiver ligado, exibe o quadro de monitor quebrado (`mapping_frame = $0B`) sem colisão.
   - Caso contrário, define `obj_collision_flags = $46` e copia `obj_subtype` para `obj_anim`.
2. **Interação Sólida vs. Ataque (`SolidObject_Monitor_SonicKnux` e `Touch_Monitor`):**
   - Se o jogador **não** estiver na animação de rolagem (`player_anim != 2`) e não for Knuckles planando/deslizando (`double_jump_flag != 1` e `!= 3`), o monitor funciona como uma plataforma sólida de semilargura `25` px e semialtura `16` px (`17` px quando o jogador está em pé no topo).
   - Se o jogador colidir com a caixa `16 × 16` px do monitor (`Touch_Monitor`) estando em rolagem (`player_anim == 2`, pulo ou Spin Dash/rolagem no solo):
     - Se o monitor tiver o bit 1 de `obj_status` ligado e for atingido por baixo subindo (`player_y_vel < 0` e `player_y_pos - 16 >= obj_y_pos`), inverte `player_y_vel = -player_y_vel` e faz o monitor cair com `obj_y_vel = -$0180` e gravidade `+$0038` até atingir o chão (`Obj_MonitorFall`, `sonic3k.asm:20855-20885@73de97c`, `:40556-40593@73de97c`).
     - Nos demais casos (caindo por cima, atingindo pelo lado rolando ou subindo contra monitor padrão com `obj_status` bit 1 == 0):
       - Inverte a velocidade vertical do jogador: `player_y_vel = -player_y_vel`.
       - Avança o monitor para `obj_routine = 4` (`Obj_MonitorBreak`) e registra o jogador em `obj_parent`.
3. **Abertura do Monitor (`Obj_MonitorBreak`, `sonic3k.asm:40664-40710@73de97c`):**
   - Se algum personagem estava apoiado sobre o monitor, limpa `Status_OnObj` e ativa `Status_InAir`.
   - Zera `obj_collision_flags = 0`, grava o bit 0 em `respawn_addr`, muda a animação do monitor para `$0A` (carcaça quebrada, quadro `$0B`), instancia `Obj_Explosion` (`routine = 2`, que toca `sfx_Break` = `$3D`) e instancia `Obj_MonitorContents` herdando `(x_pos, y_pos)`, `anim` (= `subtype` do monitor) e `parent`.

#### 1.2. Subida do Ícone e Tabela de Subtipos (`Obj_MonitorContents`, `sonic3k.asm:40713-41030@73de97c`)

1. **Movimento de Subida (`routine = 0` → `2`):**
   - Define `mapping_frame = anim + 1` e velocidade inicial `obj_y_vel = -$0300` (`-3,0` px/quadro).
   - Enquanto `obj_y_vel < 0`: move com `MoveSprite2` e soma `+$0018` (`24` subpixels/quadro²) a `obj_y_vel` (subindo por `32` quadros até parar em `obj_y_vel == 0`).
   - Quando `obj_y_vel >= 0`: avança para `routine = 4`, inicia o contador de exibição estática `anim_frame_timer = 29` (`30` quadros antes de ser deletado) e despacha imediatamente a recompensa conforme o subtipo (`sonic3k.asm:40782-40801@73de97c`):

| Subtipo (`anim`) | Ícone | Rotina em `sonic3k.asm` | Efeito exato no estado do jogo |
|-----------------:|-------|-------------------------|--------------------------------|
| `0` e `2` | Estática / Eggman | `Monitor_Give_Eggman` (`:40803-40805@73de97c`) | Aplica dano ao jogador que quebrou o monitor (`HurtCharacter`, seção 3.1 de `docs/specs/objects/aiz1-badniks-damage.md`). |
| `1` | Vida Extra (1-UP) | `Monitor_Give_1up` (`:40808-40813@73de97c`) | Soma `+1` a `life_count`, soma `+1` a `Update_HUD_life_count` e toca `mus_ExtraLife` (`$2A`). |
| `3` | Super Ring (10 Anéis) | `Monitor_Give_Rings` (`:40816-40852@73de97c`) | Soma `+10` a `ring_count` e `Total_ring_count` (saturados em `999`). Se atingir `>= 100` anéis pela 1ª vez (bit 1 de `Extra_life_flags`) ou `>= 200` anéis pela 1ª vez (bit 2 de `Extra_life_flags`), concede `+1` vida (`Monitor_Give_1up`); senão, toca `sfx_RingRight` (`$33`). |
| `4` | Speed Shoes | `Monitor_Give_SpeedShoes` (`:40855-40876@73de97c`) | Liga o bit 2 (`Status_SpeedShoes`, `$04`) de `player_status_secondary`, define `player_speed_shoes_timer = 150` (`1200` quadros = 20 s), altera `max_speed = $0C00`, `acceleration = $0018` e `deceleration = $0080`, e acelera a música (`Change_Music_Tempo` = `8`). |
| `5` | Fire Shield | `Monitor_Give_FireShield` (`:40879-40896@73de97c`) | Limpa bits de escudos anteriores (`player_status_secondary &= $8E`), liga bit 0 (`Status_Shield`) e bit 4 (`Status_FireShield`, máscara `$11`), toca `sfx_FireShield` (`$3E`) e carrega `Obj_FireShield` no slot `Shield`. |
| `6` | Lightning Shield | `Monitor_Give_LightningShield` (`:40899-40916@73de97c`) | Limpa escudos anteriores (`&= $8E`), liga bit 0 (`Status_Shield`) e bit 5 (`Status_LtngShield`, máscara `$21`), toca `sfx_LightningShield` (`$41`) e carrega `Obj_LightningShield` no slot `Shield`. |
| `7` | Bubble Shield | `Monitor_Give_BubbleShield` (`:40919-40936@73de97c`) | Limpa escudos anteriores (`&= $8E`), liga bit 0 (`Status_Shield`) e bit 6 (`Status_BublShield`, máscara `$41`), toca `sfx_BubbleShield` (`$3F`) e carrega `Obj_BubbleShield` no slot `Shield` (que restaura `player_air_left = 30`). |
| `8` | Invencibilidade | `Monitor_Give_Invincibility` (`:40939-40967@73de97c`) | Se não estiver em Super/Hyper: liga o bit 1 (`Status_Invincible`, `$02`) de `player_status_secondary`, define `player_invincibility_timer = 150` (`1200` quadros = 20 s), toca `mus_Invincibility` (`$2C`, se `Boss_flag == 0` e `player_air_left > 12`) e carrega `Obj_Invincibility` em `Invincibility_stars`. |

---

### 2. Habilidades Aéreas dos Escudos e Insta-Shield (`Sonic_ShieldMoves`, `sonic3k.asm:23432-23518@73de97c`)

#### 2.1. Condições de Acionamento no Pulo (`Sonic_JumpHeight`, `sonic3k.asm:23400-23449@73de97c`)

Durante `Sonic_MdAir` ou `Sonic_MdJump`, a verificação de habilidades aéreas em `Sonic_ShieldMoves` ocorre quando **todas** as condições abaixo são satisfeitas:

1. `player_jumping != 0` (o personagem saltou ativamente do solo, não apenas caiu de uma borda ou mola).
2. No quadro atual, `player_y_vel >= -$0400` fora d'água (ou `player_y_vel >= -$0200` debaixo d'água), ou seja, a velocidade de subida já atingiu o limiar de corte (seja porque o jogador soltou o botão num quadro anterior, seja porque desacelerou naturalmente pela gravidade).
3. `player_double_jump_flag == 0` (ainda não usou habilidade aérea desde que saiu do chão).
4. Um dos botões A, B ou C foi **recém-pressionado** neste quadro: `(ctrl_1_pressed_logical & $70) != 0`.

Ao passar por essas 4 condições:
- O bit 4 (`Status_RollJump`) de `player_status` é **limpo** (`sonic3k.asm:23438@73de97c`), devolvendo o controle direcional aéreo ao jogador mesmo que o pulo tenha começado a partir de uma rolagem.
- Se `Super_Sonic_Knux_flag == 0` e o bit 1 (`Status_Invincible`) de `player_status_secondary` for **zero** (`sonic3k.asm:23447-23448@73de97c` — nota: enquanto invencível por monitor, Sonic não executa ataques de escudo nem Insta-Shield), avalia os escudos na ordem abaixo:

#### 2.2. Fire Shield — Dash Horizontal (`Sonic_FireShield`, `sonic3k.asm:23449-23465@73de97c`)

Se o bit 4 (`Status_FireShield`) de `player_status_secondary` estiver ativo:

1. Define `Shield+anim = 1` (animação de bola de fogo horizontal) e `player_double_jump_flag = 1`.
2. Define velocidade horizontal de disparo:
   - Se virado para a direita (`facing_left == 0`): `vel = +$0800` (`+8,0` px/quadro).
   - Se virado para a esquerda (`facing_left == 1`): `vel = -$0800` (`-8,0` px/quadro).
3. Grava `vel` tanto em `player_x_vel` quanto em `player_ground_vel`, e **zera `player_y_vel = 0`**.
4. Configura o atraso horizontal da câmera em `H_scroll_frame_offset = $2000` (`32` quadros) e chama `Reset_Player_Position_Array` (preenchendo `Pos_table` com a posição atual para congelar a câmera X momentaneamente).
5. Toca o efeito sonoro `sfx_FireAttack` (`$43`).
6. **Imunidades e Água (`Obj_FireShield_Main`, `sonic3k.asm:34690-34744@73de97c`):**
   - Anula projéteis e obstáculos marcados com o bit 4 (`$10`) em `obj_shield_reaction` e reflete projéteis marcados com o bit 3 (`$08`).
   - Se o jogador entrar na água (`Status_Underwater == 1`), o escudo de fogo é imediatamente destruído (`player_status_secondary &= $8E`), cria o objeto de vapor `Obj_FireShield_Dissipate` e reverte o slot `Shield` para `Obj_InstaShield`.

#### 2.3. Lightning Shield — Segundo Pulo e Atração Magnética (`Sonic_LightningShield`, `sonic3k.asm:23468-23476@73de97c`)

Se o bit 5 (`Status_LtngShield`) de `player_status_secondary` estiver ativo:

1. **Segundo Pulo Aéreo:**
   - Define `Shield+anim = 1` e `player_double_jump_flag = 1`.
   - Define `player_y_vel = -$0580` (`-1408` subpixels/quadro = `-5,5` px/quadro para cima).
   - **Zera `player_jumping = 0`** (`sonic3k.asm:23474@73de97c`), impedindo que `Sonic_JumpHeight` corte a velocidade do segundo pulo ao soltar o botão e impedindo novos acionamentos aéreos.
   - Toca o efeito sonoro `sfx_ElectricAttack` (`$45`).
   - No mesmo quadro, `Obj_LightningShield_Main` (`sonic3k.asm:34798-34801@73de97c`, `:34851-34898@73de97c`) detecta `Shield+anim != 0`, zera `Shield+anim = 0` e cria `4` objetos `Obj_LightningShield_Spark` nas diagonais com velocidades `(-$0200, -$0200)`, `(+$0200, -$0200)`, `(-$0200, +$0200)` e `(+$0200, +$0200)`, que se movem com `MoveSprite2` e gravidade `+$0018` por `22` quadros antes de sumirem.
2. **Atração Magnética de Anéis (`Test_Ring_Collisions` e `Obj_Attracted_Ring`, `sonic3k.asm:18488-18590@73de97c`, `:35750-35881@73de97c`):**
   - Enquanto o jogador possuir o Lightning Shield (`Status_LtngShield == 1`), `Test_Ring_Collisions` expande a janela de busca de anéis estáticos da fase para `±64` pixels em torno do centro do jogador (`[player_x_pos - 64, player_x_pos + 64] × [player_y_pos - 64, player_y_pos + 64]`, janela de `128 × 128` pixels).
   - Qualquer anel estático dentro dessa janela tem seu estado na tabela da fase marcado como coletado/em atração (`$FFFF`) e gera um objeto dinâmico `Obj_Attracted_Ring` nas coordenadas do anel, com `collision_flags = $47`.
   - A cada quadro, `AttractedRing_Move` (`sonic3k.asm:35835-35881@73de97c`) acelera o anel em direção ao Jogador 1 separadamente nos eixos X e Y:
     - Aceleração base: `accel = $0030` (`48` subpixels/quadro²) apontando para a posição do jogador (`+48` se `player_pos >= ring_pos`, `-48` se `player_pos < ring_pos`).
     - Se a velocidade atual do anel naquele eixo estiver no sentido contrário ao jogador (afastando-se), a aceleração é multiplicada por `4`: `accel = ±$00C0` (`±192` subpixels/quadro²).
     - Soma `accel_x` a `ring_x_vel`, soma `accel_y` a `ring_y_vel` e integra a posição via `MoveSprite2`.
   - Se o jogador perder o Lightning Shield antes de coletar o anel atraído, `Obj_Attracted_Ring` transforma-se em `Obj_Bouncing_Ring` (`routine = 2`, `Ring_spill_anim_counter = 255`, passando a cair com gravidade `+$0018` e quicar no chão, `sonic3k.asm:35767-35771@73de97c`).
3. **Imunidades e Água (`Obj_LightningShield_Main`, `sonic3k.asm:34781-34846@73de97c`):**
   - Anula obstáculos elétricos marcados com o bit 5 (`$20`) em `obj_shield_reaction` e reflete projéteis com o bit 3 (`$08`).
   - Ao entrar na água (`Status_Underwater == 1`), é imediatamente destruído (`player_status_secondary &= $8E`), pisca a paleta subaquática em branco (`$0EEE`) por `4` quadros e reverte o slot `Shield` para `Obj_InstaShield`.

#### 2.4. Bubble Shield — Mergulho e Quique Elástico (`Sonic_BubbleShield` e `BubbleShield_Bounce`, `sonic3k.asm:23479-23488@73de97c`, `:24415-24475@73de97c`)

Se o bit 6 (`Status_BublShield`) de `player_status_secondary` estiver ativo:

1. **Fase 1 — Descida Vertical (`Sonic_BubbleShield`):**
   - Define `Shield+anim = 1` e `player_double_jump_flag = 1`.
   - **Zera `player_x_vel = 0` e `player_ground_vel = 0`**.
   - Define velocidade vertical de mergulho `player_y_vel = +$0800` (`+2048` subpixels/quadro = `+8,0` px/quadro para baixo).
   - Toca o efeito sonoro `sfx_BubbleAttack` (`$44`).
2. **Fase 2 — Quique ao Atingir o Solo (`Player_TouchFloor` → `BubbleShield_Bounce`, `sonic3k.asm:24415-24475@73de97c`):**
   - Quando a colisão aérea detecta aterrissagem no chão e chama `Player_TouchFloor`, se `player_double_jump_flag != 0` e o bit 6 (`Status_BublShield`) estiver ativo, executa `BubbleShield_Bounce` e em seguida **zera `player_double_jump_flag = 0`** (permitindo que o jogador acione outro Bubble Bounce no mesmo salto após quicar!).
   - Dentro de `BubbleShield_Bounce`:
     1. Seleciona a magnitude de rebote `J_b`:
        - Se fora d'água (`Status_Underwater == 0`): `J_b = $0780` (`1920` subpixels/quadro = `7,5` px/quadro).
        - Se debaixo d'água (`Status_Underwater == 1`): `J_b = $0400` (`1024` subpixels/quadro = `4,0` px/quadro).
     2. Calcula o ângulo normal à superfície onde tocou: `ang = (player_angle - $40) & $FF`.
     3. Soma o vetor de rebote às velocidades:
        - `player_x_vel = player_x_vel + ((cos(ang) * J_b) >> 8)`
        - `player_y_vel = player_y_vel + ((sin(ang) * J_b) >> 8)`
        *(Em piso plano `player_angle == 0`, como a colisão de aterrissagem zerou `player_y_vel` antes de chamar `Player_TouchFloor`, `player_y_vel` passa a ser `-$0780` fora d'água ou `-$0400` debaixo d'água).*
     4. Liga `Status_InAir` (bit 1) e `Status_Roll` (bit 2) de `player_status`, limpa `Status_Push` (bit 5), define `player_jumping = 1`, `player_stick_to_convex = 0`, `player_y_radius = 14` (`$0E`), `player_x_radius = 7`, `player_anim = 2`, ajusta `player_y_pos` em `+5` pixels (gravidade normal), define `Shield+anim = 2` (animação de achatamento elástico da bolha) e toca `sfx_BubbleAttack` (`$44`).
3. **Imunidade à Água e Projéteis:**
   - Permanece intacto debaixo d'água, restaura `player_air_left = 30` ao ser equipado (`sonic3k.asm:34936@73de97c`) e bloqueia completamente o decremento de ar e o afogamento em `Obj_AirCountdown` (`sonic3k.asm:33536-33537@73de97c`).
   - Detalhes do ar com o escudo ligado (conferidos em 2026-11-20, `sonic3k.asm:33527-33540`, `:33703-33727`, `:34929-34936`, `:40919-40931`, `:22239-22300`, `:64739-64741@73de97c`):
     - **Congela, não repõe.** Enquanto o bit de Bubble Shield está ligado, a rotina de contagem de ar sai antes de mexer em qualquer coisa: o ar não decresce, o contador interno de 60 quadros também fica parado (não reinicia), não toca o alarme de 25/20/15 e não toca a música de afogamento. Nenhuma reposição a cada quadro acontece.
     - **Ao pegar o monitor:** o ar vai a 30 na hora, mas quem faz isso é o objeto do escudo ao nascer, não o monitor. Se o ar estava em 12 ou menos e o jogador é o 1, a música da fase volta junto (ou a de invencibilidade, de Super/Hyper ou de chefe, conforme o caso), o que encerra a música de afogamento. O jogador 2 só ganha o ar. O som tocado pelo monitor é o do escudo (`sfx_BubbleShield`, `$3F`); não há som extra de restauração.
     - **Entrar e sair da água** também repõe o ar a 30 (e a música, pela mesma regra), com ou sem escudo. O Bubble Shield **não** é perdido ao entrar na água: o objeto do escudo não testa a água (o Fire e o Lightning Shield testam e viram Insta-Shield).
     - **Perdendo o escudo (dano):** a contagem retoma do valor em que estava, que é sempre 30 (o ar só pode ter sido reposto a 30 antes do escudo), e o contador interno de 60 quadros continua de onde parou. O alarme dispara pela contagem normal ao chegar a 25, 20 e 15.
     - **Bolha grande do `Obj_Bubbler`:** com o escudo ligado ela é ignorada (sem som, sem reposição, sem travar o movimento) (`sonic3k.asm:64739-64740@73de97c`).
     - **Tails e Knuckles:** mesma regra (cada jogador tem seu objeto de contagem e o mesmo teste do bit de escudo). Só o jogador 1 mexe na música.
   - Anula projéteis marcados com o bit 6 (`$40`) em `obj_shield_reaction` e reflete projéteis marcados com o bit 3 (`$08`).

#### 2.5. Insta-Shield (`Sonic_InstaShield` e `Obj_InstaShield`, `sonic3k.asm:23508-23518@73de97c`, `:34606-34667@73de97c`, `:20650-20675@73de97c`)

Se Sonic não possuir nenhum escudo (`Status_Shield` bit 0 de `player_status_secondary` == 0) e não tiver as 7 Esmeraldas + 50 anéis para transformar-se em Super/Hyper:

1. **Ativação (`Sonic_InstaShield`):**
   - Define `Shield+anim = 1`, `player_double_jump_flag = 1` e toca `sfx_InstaAttack` (`$42`).
   - Não altera `player_x_vel` nem `player_y_vel` (preserva a trajetória aérea normal).
2. **Duração e Expansão de Hitbox (`Obj_InstaShield_Main` e `TouchResponse`):**
   - O script `Ani_InstaShield` (`General/Sprites/Shields/Anim - Insta-Shield.asm:5@73de97c`) avança 1 entrada por quadro: exibe os `6` quadros visuais da lâmina giratória (`mapping_frame` de `0` a `5`, totalizando `6` quadros de exibição da lâmina), seguidos de `7` quadros invisíveis (`mapping_frame = 6`) até atingir `mapping_frame == 7`, momento em que `Obj_InstaShield_Main` (`sonic3k.asm:34647-34651@73de97c`) altera `player_double_jump_flag` de `1` para `2`.
   - Enquanto `player_double_jump_flag == 1`, `TouchResponse` (`sonic3k.asm:20656-20672@73de97c`) concede invencibilidade temporária durante a checagem de colisão do quadro, expande a caixa de ataque do Sonic para `48 × 48` pixels (`[player_x_pos - 24, player_x_pos + 24] × [player_y_pos - 24, player_y_pos + 24]`) e permite rebater projéteis com bit 3 de `obj_shield_reaction` ativo (`sonic3k.asm:21061-21083@73de97c`).
   - *(Nota de implementação para a engine: conforme o Plano Mestre da rodada, a janela ativa de `double_jump_flag == 1` com caixa de ataque expandida de `48 × 48` px pode ser modelada diretamente com duração de `6` quadros sincronizada com os 6 quadros visuais do giro do Insta-Shield, passando `double_jump_flag` para `2` ao fim dos 6 quadros e resetando para `0` ao tocar o chão em `Player_TouchFloor`).*

---

### 3. Temporização de Invencibilidade e Speed Shoes (`Sonic_Display`, `sonic3k.asm:22073-22145@73de97c`)

Executado a cada quadro dentro de `Sonic_Control`:

1. **Invulnerabilidade Pós-Dano (`player_invulnerability_timer`):**
   - Se `player_invulnerability_timer > 0`: decrementa `player_invulnerability_timer` em `-1` a cada quadro e alterna a visibilidade do sprite do jogador a cada `4` quadros (`(timer_antes_do_decremento >> 3)` carry/bit 2, desenhando 4 quadros sim e 4 quadros não).
2. **Invencibilidade (`Sonic_ChkInvin`, `sonic3k.asm:22083-22101@73de97c`):**
   - Se o bit 1 (`Status_Invincible`) de `player_status_secondary` estiver ativo e `player_invincibility_timer > 0`:
     - Somente nos quadros em que `(level_frame_counter & 7) == 0` (1 vez a cada 8 quadros): decrementa `player_invincibility_timer` em `-1`.
     - Como o monitor inicializa `player_invincibility_timer = 150`, a duração total é de `150 × 8 = 1200` quadros (`20` segundos a 60 Hz).
     - Quando `player_invincibility_timer` chega a `0`: limpa o bit 1 (`Status_Invincible`) de `player_status_secondary` e, se `Boss_flag == 0` e `player_air_left >= 12`, restaura a música da fase (`Current_music`).
3. **Speed Shoes (`Sonic_ChkShoes`, `sonic3k.asm:22103-22131@73de97c`):**
   - Se o bit 2 (`Status_SpeedShoes`) de `player_status_secondary` estiver ativo e `player_speed_shoes_timer > 0`:
     - Somente nos quadros em que `(level_frame_counter & 7) == 0` (1 vez a cada 8 quadros): decrementa `player_speed_shoes_timer` em `-1` (`150 × 8 = 1200` quadros = `20` segundos).
     - Quando `player_speed_shoes_timer` chega a `0`:
       - Restaura `max_speed = $0600`, `acceleration = $000C` e `deceleration = $0080` (ou `$0A00`, `$0030`, `$0100` se Super/Hyper Sonic).
       - Limpa o bit 2 (`Status_SpeedShoes`) de `player_status_secondary` e restaura o andamento normal da música (`Change_Music_Tempo` = `0`).

---

## Aritmética e Precisão

- Todos os impulsos e velocidades de escudo (`±$0800`, `-$0580`, `+$0800`, `-$0780`, `-$0400`) são valores de 16 bits com sinal em formato ponto fixo `8.8`.
- Na projeção do quique do Bubble Shield (`BubbleShield_Bounce`), `GetSineCosine` retorna seno e cosseno em formato `8.8` (`-256` a `+256`); a multiplicação de 16 bits com sinal por `$0780` (ou `$0400`) seguida de deslocamento aritmético à direita de 8 bits (`asr #8`) preserva a precisão exata de subpixel.

---

## Casos de Borda

1. **Troca de escudo substitui o anterior:** ao quebrar um monitor de escudo elemental (subtipos 5, 6 ou 7), a máscara `player_status_secondary &= $8E` limpa simultaneamente os bits 0, 4, 5 e 6 antes de ligar o novo escudo, garantindo que o jogador nunca tenha dois escudos elementais ativos ao mesmo tempo.
2. **Bubble Bounce permite quiques múltiplos consecutivos:** diferentemente do Fire Dash e do Lightning Double Jump (que mantêm `player_double_jump_flag = 1` até tocar o solo e encerrar o pulo), o `BubbleShield_Bounce` é chamado **dentro** de `Player_TouchFloor` no exato impacto com o chão, lança o jogador novamente ao ar (`Status_InAir = 1`, `player_jumping = 1`) e logo em seguida a linha `24426` de `Player_TouchFloor` zera `player_double_jump_flag = 0`. Assim, o jogador pode acionar um novo mergulho de Bubble Shield imediatamente durante o voo do quique.
3. **Speed Shoes + Água:** se o jogador pegar Speed Shoes (`max_speed = $0C00`) e depois entrar na água, `Sonic_Water` sobrescreve `max_speed = $0300`, `acceleration = $0006` e `deceleration = $0040`; se o Speed Shoes expirar enquanto ainda estiver debaixo d'água, `Sonic_ChkShoes` grava `$0600 / $000C / $0080` (comportamento real do original em `sonic3k.asm:22115-22117@73de97c`).

---

## Bugs do Original

| Bug | Onde (inclui bloco `FixBugs`, se houver) | Efeito visível | Reproduzir? |
|-----|------------------------------------------|----------------|-------------|
| Limpeza de `Ring_status_table` em `Obj_Attracted_Ring` fora da tela | `sonic3k.asm:35797-35804@73de97c` (bloco `FixBugs`) | No original sem `FixBugs`, lê o endereço absoluto `$0030` em vez de `offset $30` do objeto quando um anel atraído sai da tela sem ser pego; corrigido com `FixBugs` lendo `offset $30` do objeto | usar o acesso correto ao campo do objeto |

---

## Situação de Jogo que Exercita a Rotina

No Ato 1 da Angel Island:
1. Saltar sobre os monitores ao longo do ato para coletar Super Ring (`+10` anéis), Fire Shield (na primeira seção da selva), Lightning Shield e Bubble Shield (próximo às passagens da bacia d'água).
2. Com cada escudo, saltar e pressionar A/B/C no ar para exercitar o Fire Dash (`±$0800` + atraso de câmera), o Lightning Double Jump (`-$0580` + atração de anéis próximos) e o Bubble Bounce (`+$0800` para baixo e quique `-$0780` no solo).
3. Sem escudo, saltar e pressionar A/B/C próximo a um badnik para destruí-lo com a caixa expandida de `48 × 48` px do Insta-Shield.

---

## Vetores de Teste Sintéticos

| Caso | Entradas | Saídas esperadas | Como foi calculado |
|------|----------|------------------|--------------------|
| VT-SP1 (Quebra de monitor e entrega de Super Ring + Speed Shoes) | Sonic rolando (`player_anim = 2`, `player_y_vel = +$0200`) colide com `Obj_Monitor` (`subtype = 3` no Monitor A e `subtype = 4` no Monitor B). `ring_count = 5`. | No impacto: `player_y_vel = -$0200`, `obj_routine = 4`, cria `Obj_MonitorContents` com `y_vel = -$0300`. Após 32 quadros (`y_vel == 0`): Monitor A soma `+10` anéis (`ring_count = 15`); Monitor B liga `Status_SpeedShoes` (`$04`), define `speed_shoes_timer = 150` (1200q), `max_speed = $0C00`, `acceleration = $0018`, `deceleration = $0080`. | `-768 + (32 * 24) = 0` após 32 quadros de subida do ícone. Subtipos 3 e 4 executam `Monitor_Give_Rings` e `Monitor_Give_SpeedShoes`. |
| VT-SP2 (Fire Shield Dash para a direita) | Sonic no ar em pulo (`player_jumping = 1`, `player_y_vel = -$0200`, `double_jump_flag = 0`, `facing_left = 0`), com Fire Shield (`status_secondary = $11`), aperta C (`ctrl_1_pressed_logical = $20`). | `player_double_jump_flag = 1`, `player_x_vel = +$0800`, `player_ground_vel = +$0800`, `player_y_vel = $0000`, `H_scroll_frame_offset = $2000`, `Shield+anim = 1`, som `sfx_FireAttack`. | `Sonic_FireShield` vê `facing_left == 0`, aplica `+$0800` horizontal, zera `y_vel` e arma o atraso de 32 quadros da câmera. |
| VT-SP3 (Lightning Shield Double Jump + Atração de Anel) | Sonic no ar em pulo (`player_jumping = 1`, `player_y_vel = -$0100`, `double_jump_flag = 0`), com Lightning Shield (`status_secondary = $21`), aperta A (`ctrl_1_pressed_logical = $40`). Jogador em `(1000, 500)`; anel estático em `(1050, 520)` com velocidade inicial `(0, 0)`. | No pulo: `player_double_jump_flag = 1`, `player_y_vel = -$0580`, `player_jumping = 0`, cria 4 faíscas `(±$0200, ±$0200)`. No anel (`dx = -50`, `dy = -20`, dentro de `±64` px): vira `Obj_Attracted_Ring`; no 1º quadro acelera `x_vel = -$0030`, `y_vel = -$0030`; se estivesse indo para a direita (`x_vel > 0`), aceleraria `4x` (`-$00C0`). | `Sonic_LightningShield` grava `y_vel = -$0580` e zera `jumping`. `Test_Ring_Collisions` detecta `abs(50) <= 64` e `abs(20) <= 64`, e `AttractedRing_Move` aplica `±$0030` (ou `±$00C0` contra o movimento). |
| VT-SP4 (Bubble Shield Bounce: descida e quique no solo plano) | Sonic no ar em pulo (`player_jumping = 1`, `player_x_vel = +$0300`, `player_y_vel = -$0100`, `double_jump_flag = 0`, `underwater = 0`), com Bubble Shield (`status_secondary = $41`), aperta B (`ctrl_1_pressed_logical = $10`). Depois toca chão plano (`player_angle = 0`). | Na ativação aérea: `player_double_jump_flag = 1`, `player_x_vel = 0`, `player_ground_vel = 0`, `player_y_vel = +$0800`, `Shield+anim = 1`. Ao tocar o chão (`Player_TouchFloor`): `player_y_vel = -$0780` (ou `-$0400` se `underwater == 1`), `Status_InAir = 1`, `Status_Roll = 1`, `player_jumping = 1`, `player_double_jump_flag = 0`, `Shield+anim = 2`. | `Sonic_BubbleShield` força descida a `+$0800`; `BubbleShield_Bounce` projeta `$0780` em `ang = -$40` (`cos = 0, sin = -256`), resultando em `y_vel = -$0780`, e `Player_TouchFloor` limpa `double_jump_flag = 0`. |
| VT-SP5 (Insta-Shield: ataque com caixa expandida de 48×48 px) | Sonic sem escudo (`status_secondary = 0`), no pulo (`player_jumping = 1`, `player_y_vel = -$0200`, `double_jump_flag = 0`), em `(500, 400)`, aperta C (`ctrl_1_pressed_logical = $20`). Badnik em `(520, 415)` (distância `dx = 20`, `dy = 15`, fora do raio normal rolando `8 × 11` px, mas dentro de `24 × 24` px). | `player_double_jump_flag = 1`, `Shield+anim = 1`, som `sfx_InstaAttack`. Em `TouchResponse`, `Status_Invincible` é ligado temporariamente e a caixa `48 × 48` px (`[476, 524] × [376, 424]`) alcança e destrói o badnik sem ferir o Sonic, restaurando `Status_Invincible = 0` ao sair de `TouchResponse`. | Sem Insta-Shield, a borda direita de Sonic rolando seria `500 + 8 = 508` (não tocaria o badnik de raio 8 em `520 - 8 = 512`). Com Insta-Shield (`+24` px = `524 >= 512`), há superposição e `Status_Invincible` temporário garante destruição. |

---

## Dependências de Hardware

- Nenhuma dependência direta de registradores do VDP para a lógica de física e colisão dos escudos e monitores; o efeito visual de flash branco do Lightning Shield ao entrar na água opera sobre o buffer `Water_palette` em RAM (`sonic3k.asm:34835-34845@73de97c`).

---

## Perguntas em Aberto

Nenhuma pendência técnica.

---

## Fontes

- Clone `skdisasm@73de97c` (`docs/specs/SOURCES.md`), consultado em 2026-11-16:
  - `sonic3k.asm:18480-18590@73de97c` (`Test_Ring_Collisions` e janela magnética de `±64` px do Lightning Shield).
  - `sonic3k.asm:20650-20675@73de97c` e `:20836-20910@73de97c` (caixa de 48×48 px do Insta-Shield e `Touch_Monitor`).
  - `sonic3k.asm:22073-22145@73de97c` (`Sonic_Display`, `Sonic_ChkInvin` e `Sonic_ChkShoes`).
  - `sonic3k.asm:23400-23518@73de97c` (`Sonic_JumpHeight`, `Sonic_ShieldMoves`, `Sonic_FireShield`, `Sonic_LightningShield`, `Sonic_BubbleShield`, `Sonic_InstaShield`).
  - `sonic3k.asm:24415-24475@73de97c` (`Player_TouchFloor` e `BubbleShield_Bounce`).
  - `sonic3k.asm:33791-33938@73de97c` e `:34606-34975@73de97c` (`Obj_Invincibility`, `Obj_InstaShield`, `Obj_FireShield`, `Obj_LightningShield`, `Obj_BubbleShield`).
  - `sonic3k.asm:35750-35881@73de97c` (`Obj_Attracted_Ring` e `AttractedRing_Move`).
  - `sonic3k.asm:40482-41030@73de97c` (`Obj_Monitor` e `Obj_MonitorContents`).
  - `General/Sprites/Shields/Anim - Insta-Shield.asm:1-6@73de97c`.
  - `sonic3k.constants.asm:54-73@73de97c`, `:184-190@73de97c`, `:325-327@73de97c`, `:669-671@73de97c`.
