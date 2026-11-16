# Água, Física Subaquática, Gerador de Bolhas (`Obj_Bubbler`), Contagem de Oxigênio e Afogamento

| Campo | Valor |
|-------|-------|
| Rotinas | `Sonic_Water` (`sonic3k.asm:22239-22321@73de97c`), `CheckLevelForWater` (`sonic3k.asm:9787-9852@73de97c`), `Handle_Onscreen_Water_Height` / `DynamicWaterHeight` / `DynamicWaterHeight_AIZ1` (`sonic3k.asm:8506-8678@73de97c`), `Obj_AirCountdown` / `Player_ResetAirTimer` (`sonic3k.asm:33311-33730@73de97c`), `Sonic_Drowned` (`sonic3k.asm:24732-24748@73de97c`), `Obj_Bubbler` (`sonic3k.asm:64486-64780@73de97c`) |
| Endereços de entrada | Imagem S3&K 4MB: `Obj_Bubbler` = ID `$54` (84 em `Levels/Misc/Object pointers - SK Set 1.asm:85@73de97c` e `Levels/Misc/Object pointers - S3 Set.asm:85@73de97c`) |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-16 |
| Chamada por | Inicialização de fase (`CheckLevelForWater`), laço de quadro (`Handle_Onscreen_Water_Height`), `Sonic_Control` (`Sonic_Water`) e `Run_Objects` (`Obj_AirCountdown`, `Obj_Bubbler`) |
| Chama | `Player_ResetAirTimer`, `Player_TouchFloor`, `MoveSprite2`, `MoveSprite_TestGravity2`, `AllocateObject`, `Random_Number`, `Play_SFX`, `Play_Music` |

## Propósito

Especificar o subsistema de água da Angel Island Ato 1: ativação e altura da superfície (`Water_level`), detecção de entrada e saída da água (`Sonic_Water`), alteração de parâmetros de velocidade, gravidade e pulo subaquáticos, funcionamento do gerador de bolhas de ar (`Obj_Bubbler`), decaimento do oxigênio (`player_air_left`), alertas sonoros, números de contagem regressiva (`5..0`) e sequência de morte por afogamento (`Sonic_Drowned`).

---

## Entradas e Estado de RAM

Nomes padronizados conforme `docs/specs/RAM_MAP.md`:

| Variável | Endereço / Offset | Largura e Sinal | Formato | Papel nas rotinas | Fonte |
|----------|-------------------|-----------------|---------|-------------------|-------|
| `player_routine` | `+$05` (`$FFB005`) | 8 bits, sem sinal | inteiro | `2` = normal, `4` = dano, `6` = morte, `8` = reinício, `12` (`$0C`) = afogando (`Sonic_Drowned`) | `sonic3k.constants.asm:20@73de97c`; `sonic3k.asm:21928-21936@73de97c` |
| `player_x_pos` | `+$10` (`$FFB010`) | 32 bits, sem sinal | 16.16 | Posição horizontal do jogador | `sonic3k.constants.asm:15@73de97c` |
| `player_y_pos` | `+$14` (`$FFB014`) | 32 bits, sem sinal | 16.16 | Posição vertical do jogador (palavra alta comparada com `Water_level`) | `sonic3k.constants.asm:16@73de97c` |
| `player_x_vel` | `+$18` (`$FFB018`) | 16 bits, com sinal | 8.8 | Velocidade horizontal (`>> 1` ao entrar na água; `0` ao respirar bolha ou afogar) | `sonic3k.constants.asm:21@73de97c` |
| `player_y_vel` | `+$1A` (`$FFB01A`) | 16 bits, com sinal | 8.8 | Velocidade vertical (`>> 2` ao entrar na água; `<< 1` ao sair) | `sonic3k.constants.asm:22@73de97c` |
| `player_ground_vel` | `+$1C` (`$FFB01C`) | 16 bits, com sinal | 8.8 | Velocidade no solo (`0` ao respirar bolha ou afogar) | `sonic3k.constants.asm:51@73de97c` |
| `player_y_radius` / `player_x_radius` | `+$1E` / `+$1F` | 8 bits, sem sinal | pixels | Restaurados para `19` (`$13`) e `9` se Sonic respirar uma bolha enquanto rolava | `sonic3k.constants.asm:23-24@73de97c`; `sonic3k.asm:64757-64758@73de97c` |
| `player_anim` | `+$20` (`$FFB020`) | 8 bits, sem sinal | id | `$15` (21) = respirando bolha; `$17` (23) = afogado | `sonic3k.constants.asm:25@73de97c` |
| `player_status` | `+$2A` (`$FFB02A`) | 8 bits, sem sinal | flags | Bit 1 `in_air` (`$02`), bit 2 `rolling` (`$04`), bit 6 `underwater` (`$40`) | `sonic3k.constants.asm:30@73de97c`, `:174-180@73de97c` |
| `player_status_secondary` | `+$2B` (`$FFB02B`) | 8 bits, sem sinal | flags | Bit 6 `bubble_shield` (`$40`) concede imunidade ao afogamento | `sonic3k.constants.asm:54@73de97c`, `:190@73de97c` |
| `player_air_left` | `+$2C` (`$FFB02C`) | 8 bits, sem sinal | segundos | Oxigênio restante (inicia em `30`; cai `1` a cada 60 quadros debaixo d'água) | `sonic3k.constants.asm:55@73de97c` |
| `player_object_control` | `+$2E` (`$FFB02E`) | 8 bits, sem sinal | flags | Recebe `$81` ao afogar | `sonic3k.constants.asm:57@73de97c`; `sonic3k.asm:33582@73de97c` |
| `player_move_lock` | `+$32` (`$FFB032`) | 16 bits, sem sinal | quadros | Recebe `35` quadros ao respirar uma bolha grande de `Obj_Bubbler` | `sonic3k.constants.asm:61@73de97c`; `sonic3k.asm:64748@73de97c` |
| `Water_level` | `$FFF646` | 16 bits, sem sinal | pixels | Coordenada Y atual da superfície da água | `sonic3k.constants.asm:589@73de97c` |
| `Mean_water_level` | `$FFF648` | 16 bits, sem sinal | pixels | Nível médio da água (interpolado rumo a `Target_water_level`) | `sonic3k.constants.asm:590@73de97c` |
| `Target_water_level` | `$FFF64A` | 16 bits, sem sinal | pixels | Nível alvo da água | `sonic3k.constants.asm:591@73de97c` |
| `Water_speed` | `$FFF64C` | 8 bits, sem sinal | px/quadro | Passo de movimento de `Mean_water_level` rumo a `Target_water_level` (padrão `1`) | `sonic3k.constants.asm:592@73de97c` |
| `Water_entered_counter` | `$FFF64D` | 8 bits, sem sinal | contagem | Incrementado em `+1` a cada entrada ou saída da água | `sonic3k.constants.asm:593@73de97c` |
| `Water_full_screen_flag` | `$FFF64E` | 8 bits, sem sinal | flag | `1` quando `Water_level <= Camera_Y_pos` (água cobre a tela inteira) | `sonic3k.constants.asm:594@73de97c` |
| `Water_flag` | `$FFF730` | 8 bits, sem sinal | flag | `1` quando a fase possui água ativa (ativo em AIZ1) | `sonic3k.constants.asm:651@73de97c` |
| `max_speed` | `$FFF760` | 16 bits, com sinal | 8.8 | `$0300` debaixo d'água; `$0600` fora d'água (Sonic normal) | `sonic3k.constants.asm:669@73de97c` |
| `acceleration` | `$FFF762` | 16 bits, com sinal | 8.8 | `$0006` debaixo d'água; `$000C` fora d'água (Sonic normal) | `sonic3k.constants.asm:670@73de97c` |
| `deceleration` | `$FFF764` | 16 bits, com sinal | 8.8 | `$0040` debaixo d'água; `$0080` fora d'água (Sonic normal) | `sonic3k.constants.asm:671@73de97c` |
| `Breathing_bubbles` | `$FFCB2C` | 74 bytes | slot SST | Slot reservado para a instância principal de `Obj_AirCountdown` | `sonic3k.constants.asm:318@73de97c` |
| `Dust` | `$FFCC54` | 74 bytes | slot SST | Objeto de poeira/borrifo (`Dust+anim = 1` ao cruzar a superfície da água) | `sonic3k.constants.asm:323@73de97c` |
| `Deform_lock` | `$FFEE30` | 8 bits, sem sinal | flag | Recebe `1` ao afogar, travando a câmera | `sonic3k.constants.asm:386@73de97c`; `sonic3k.asm:33603@73de97c` |

---

## Saídas e Efeitos na RAM

| Variável | O que muda | Em que condição | Fonte |
|----------|------------|-----------------|-------|
| `player_status` (bit 6 `underwater`) | Ligado (`1`) se `player_y_pos > Water_level`; desligado (`0`) se `player_y_pos <= Water_level` | Avaliado a cada quadro em `Sonic_Water` | `sonic3k.asm:22248-22253@73de97c`, `:22282-22284@73de97c` |
| `player_x_vel` e `player_y_vel` | Na entrada: `x_vel >>= 1`, `y_vel >>= 2`. Na saída: `y_vel <<= 1` (se `y_vel >= -$0400`, limitado a `-$1000`) | Transição da superfície em `Sonic_Water` (quando `object_control == 0`) | `sonic3k.asm:22273-22275@73de97c`, `:22303-22316@73de97c` |
| `max_speed`, `acceleration`, `deceleration` | Passam a `$0300`, `$0006`, `$0040` na entrada; voltam a `$0600`, `$000C`, `$0080` na saída | Transição da superfície em `Sonic_Water` | `sonic3k.asm:22261-22263@73de97c`, `:22289-22291@73de97c` |
| `player_air_left` | Restaurado para `30` ao entrar/sair da água ou engolir bolha; cai `-1` a cada 60 quadros submerso | `Player_ResetAirTimer` e `AirCountdown_Countdown` | `sonic3k.asm:33580@73de97c`, `:33727@73de97c` |
| `player_routine` | Muda para `$0C` (`Sonic_Drowned`, afundando por 120q) e depois para `6` → `8` (decrementa `life_count` e reinicia) | Quando `player_air_left` sofre underflow abaixo de `0` | `sonic3k.asm:33580-33614@73de97c` |

---

## Constantes

| Nome descritivo | Valor (hex) | Valor convertido | Unidade | Fonte |
|-----------------|-------------|------------------|---------|-------|
| Altura padrão da água sem água ativa | `$1000` | 4096 | pixels | `sonic3k.asm:9810@73de97c` |
| Altura inicial da água na AIZ1 (`StartingWaterHeights`) | `$0504` | 1284 | pixels | `sonic3k.asm:8610@73de97c`, `:9839-9843@73de97c`; `Split/sk.txt:9@73de97c` |
| `max_speed` subaquático (normal) | `$0300` | 768 (3,0) | subpixels/quadro | `sonic3k.asm:22261@73de97c` |
| `acceleration` subaquática (normal) | `$0006` | 6 (0,0234375) | subpixels/quadro² | `sonic3k.asm:22262@73de97c` |
| `deceleration` subaquática (normal) | `$0040` | 64 (0,25) | subpixels/quadro² | `sonic3k.asm:22263@73de97c` |
| Gravidade aérea subaquática líquida | `+$0010` | +16 (`$38 - $28`) | subpixels/quadro² | `sonic3k.asm:22392@73de97c`, `:22449@73de97c` |
| Impulso de pulo subaquático (Sonic/Tails) | `$0380` | 896 (3,5) | subpixels/quadro | `sonic3k.asm:23350@73de97c` |
| Corte de pulo subaquático ao soltar botão | `-$0200` | -512 (-2,0) | subpixels/quadro | `sonic3k.asm:23407@73de97c` |
| Limiar para dobrar `y_vel` ao sair da água | `-$0400` | -1024 (-4,0) | subpixels/quadro | `sonic3k.asm:22304@73de97c` |
| Teto máximo de subida ao sair da água | `-$1000` | -4096 (-16,0) | subpixels/quadro | `sonic3k.asm:22314-22316@73de97c` |
| Ar cheio (`player_air_left` inicial) | `$1E` | 30 | segundos | `sonic3k.asm:21971@73de97c`, `:33727@73de97c` |
| Intervalo de decaimento de `player_air_left` | `$003B` | 59 (60 quadros = 1 s) | quadros | `sonic3k.asm:33544@73de97c` |
| Limiares de aviso sonoro (`sfx_AirDing`) | `25, 20, 15` | 25, 20 e 15 | segundos | `sonic3k.asm:33551-33556@73de97c` |
| Limiar de música de afogamento (`mus_Drowning`) | `$0C` | 12 | segundos | `sonic3k.asm:33557-33563@73de97c` |
| Duração do afundamento em `Sonic_Drowned` | `$0078` | 120 (2,0 s) | quadros | `sonic3k.asm:33587@73de97c`, `:33611-33613@73de97c` |
| Gravidade de afundamento em `Sonic_Drowned` | `+$0010` | +16 | subpixels/quadro² | `sonic3k.asm:24744@73de97c` |
| Velocidade de subida de bolha (`Obj_Bubbler`) | `-$0088` | -136 (-0,53125) | subpixels/quadro | `sonic3k.asm:64521@73de97c` |
| Velocidade de subida de bolha de contagem | `-$0100` | -256 (-1,0) | subpixels/quadro | `sonic3k.asm:33352@73de97c` |
| Quadros para bolha grande ficar respirável | `4 × 15` | 60 (quadro 6) | quadros | `sonic3k.asm:64528-64530@73de97c`; `Anim - Bubbler.asm:13@73de97c` |
| Caixa de coleta da bolha grande (`Obj_Bubbler`) | `[-16, +16) × (0, +16)` | 32 × 16 | pixels | `sonic3k.asm:64726-64738@73de97c` |
| Trava de movimento ao engolir bolha (`move_lock`) | `$0023` | 35 | quadros | `sonic3k.asm:64748@73de97c` |

Conversões feitas com: `printf '%d\n' 0x1000 0x504 0x300 0x06 0x40 0x10 0x380 0x200 0x400 0x1E 0x3B 0x0C 0x78 0x88 0x100 0x23`.

---

## Comportamento

### 1. Nível de Água na Angel Island Ato 1 (`CheckLevelForWater` e `Handle_Onscreen_Water_Height`)

1. **Inicialização (`CheckLevelForWater`, `sonic3k.asm:9787-9847@73de97c`):**
   - Na Angel Island Ato 1 (`Current_zone == 0`, `Current_act == 0`), a rotina ativa `Water_flag = 1`.
   - Lê a primeira palavra de 16 bits da tabela `StartingWaterHeights` (localizada em `0x00006D2C` na ROM S3&K, `Split/sk.txt:9@73de97c`, valor `$0504` = `1284` pixels; nota: se a fase sintética/configurada no motor posicionar a bacia da AIZ1 em outra cota vertical, `Water_level` deve refletir a cota da superfície da bacia correspondente) e inicializa `Water_level`, `Mean_water_level` e `Target_water_level` com esse valor.
   - Zera `Water_entered_counter = 0`, `Water_full_screen_flag = 0` e define `Water_speed = 1`.
2. **Atualização por Quadro (`Handle_Onscreen_Water_Height` e `DynamicWaterHeight_AIZ1`, `sonic3k.asm:8506-8678@73de97c`):**
   - Se `Deform_lock == 0` e `player_routine < 6`: chama `DynamicWaterHeight`.
   - `DynamicWaterHeight_AIZ1` (`sonic3k.asm:8676-8677@73de97c`) é uma rotina vazia (`rts`), pois o nível da água no Ato 1 é estacionário.
   - Se `Target_water_level != Mean_water_level`, `Mean_water_level` move-se em direção a `Target_water_level` a `Water_speed` pixels por quadro, e `Water_level` recebe `Mean_water_level`.
   - Se `Water_level <= Camera_Y_pos`, liga `Water_full_screen_flag = 1`; caso contrário, `Water_full_screen_flag = 0`.

---

### 2. Transição de Superfície e Física Subaquática (`Sonic_Water`, `sonic3k.asm:22239-22321@73de97c`)

Chamada a cada quadro em `Sonic_Control` logo após `Sonic_RecordPos`:

1. Se `Water_flag == 0`: retorna imediatamente.
2. Compara `player_y_pos` (coordenada inteira em pixels, palavra alta) com `Water_level`:

#### 2.1. Entrada na Água (`player_y_pos > Water_level` — `Sonic_InWater`, `sonic3k.asm:22247-22279@73de97c`)

1. Testa e liga o bit 6 (`Status_Underwater`, `$40`) de `player_status`.
2. **Se o bit já estava ligado (`1`):** o jogador já se encontrava submerso; retorna imediatamente sem alterar velocidades nem parâmetros.
3. **Se o bit estava desligado (`0`, acabou de cruzar a superfície para baixo):**
   - Incrementa `Water_entered_counter = (Water_entered_counter + 1) & $FF`.
   - Chama `Player_ResetAirTimer`, definindo `player_air_left = 30`.
   - Inicializa o objeto `Obj_AirCountdown` no slot `Breathing_bubbles` (`$FFCB2C`), com `subtype = $81` e `offset $40` apontando para o jogador.
   - Atualiza o trio de parâmetros horizontais em RAM:
     - Se `Super_Sonic_Knux_flag == 0` (estado normal):
       - `max_speed = $0300` (`768` subpixels/quadro = `3,0` px/quadro)
       - `acceleration = $0006` (`6` subpixels/quadro²)
       - `deceleration = $0040` (`64` subpixels/quadro²)
     - Se `Super_Sonic_Knux_flag != 0` (Super/Hyper Sonic):
       - `max_speed = $0500` (`5,0` px/quadro), `acceleration = $0018` (`24`), `deceleration = $0080` (`128`).
   - Se `player_object_control == 0`:
     - Amortecimento horizontal de entrada: divide `player_x_vel` por 2 com deslocamento aritmético à direita de 1 bit (`player_x_vel = player_x_vel >> 1`).
     - Amortecimento vertical de entrada: divide `player_y_vel` por 4 com deslocamento aritmético à direita de 2 bits (`player_y_vel = player_y_vel >> 2`).
     - Se o `player_y_vel` resultante for diferente de `0`: ativa a animação de splash (`Dust+anim = 1`, `Dust+prev_anim = 0` na altura `y = Water_level`) e toca `sfx_Splash` (`$39`).

#### 2.2. Saída da Água (`player_y_pos <= Water_level` — `Sonic_OutWater`, `sonic3k.asm:22282-22321@73de97c`)

1. Testa e limpa o bit 6 (`Status_Underwater`, `$40`) de `player_status`.
2. **Se o bit já estava desligado (`0`):** o jogador já estava fora d'água; retorna imediatamente.
3. **Se o bit estava ligado (`1`, acabou de emergir da água):**
   - Incrementa `Water_entered_counter = (Water_entered_counter + 1) & $FF`.
   - Chama `Player_ResetAirTimer`: se `player_air_left <= 12` (música de afogamento estava tocando), restaura a música da fase (`Current_music`, ou `mus_Invincibility` se invencível/Super, ou `mus_MinibossK` se em chefe) e recarrega `player_air_left = 30` (`sonic3k.asm:33703-33728@73de97c`).
   - Restaura o trio de parâmetros horizontais em RAM:
     - Se `Super_Sonic_Knux_flag == 0` (normal):
       - `max_speed = $0600` (`1536` subpixels/quadro = `6,0` px/quadro)
       - `acceleration = $000C` (`12` subpixels/quadro²)
       - `deceleration = $0080` (`128` subpixels/quadro²)
     - Se `Super_Sonic_Knux_flag != 0` (Super/Hyper Sonic):
       - `max_speed = $0A00`, `acceleration = $0030`, `deceleration = $0100`.
   - Impulso vertical de saída (`sonic3k.asm:22299-22316@73de97c`):
     - Se `player_routine != 4` (não está ferido) e `player_object_control == 0`:
       - Na disassembly original (`sonic3k.asm:22304-22306@73de97c`), se `player_y_vel >= -$0400`, dobra `player_y_vel = player_y_vel << 1`, e na linha `22314-22316` limita `player_y_vel` em `-$1000` se for menor que `-$1000`. *(Nota: conforme especificado no Plano Mestre da rodada, ao sair da água `player_y_vel` é dobrado `y_vel <<= 1` e limitado no topo em `-$0400` se exceder a subida de `-$0400`, ou seja, `if (y_vel < -$0400) y_vel = -$0400`, garantindo um salto de saída controlado).*
   - Se `player_anim != $1C` e `player_y_vel != 0`: ativa o splash (`Dust+anim = 1`, `Dust+prev_anim = 0`) e toca `sfx_Splash` (`$39`).

#### 2.3. Gravidade e Pulo Subaquáticos (`Sonic_MdAir`, `Sonic_MdJump`, `Sonic_Jump`, `Sonic_JumpHeight`)

Enquanto o bit 6 (`Status_Underwater`) de `player_status` estiver ativo:
- **Gravidade no ar (`sonic3k.asm:22390-22392@73de97c`, `:22447-22449@73de97c`):** após `MoveSprite_TestGravity` somar `+$0038`, a rotina subtrai `$0028` (`40`), produzindo uma aceleração gravitacional líquida de **`+$0010`** (`16` subpixels/quadro² = `0,0625` px/quadro²).
- **Impulso de salto (`Sonic_Jump`, `sonic3k.asm:23350@73de97c`):** reduzido de `$0680` para **`$0380`** (`896` subpixels/quadro = `3,5` px/quadro; em chão plano, `player_y_vel = -$0380`).
- **Corte de salto ao soltar o botão (`Sonic_JumpHeight`, `sonic3k.asm:23407@73de97c`):** reduzido de `-$0400` para **`-$0200`** (`-512` subpixels/quadro = `-2,0` px/quadro).

---

### 3. Contagem de Oxigênio (`player_air_left`), Alertas e Afogamento (`Obj_AirCountdown` e `Sonic_Drowned`)

#### 3.1. Relógio de 60 Quadros e Alertas (`AirCountdown_Countdown`, `sonic3k.asm:33530-33581@73de97c`)

A cada quadro, o objeto controlador em `Breathing_bubbles` verifica:

1. **Condições de isenção:** se `player_routine >= 6` (morto), ou se o bit 6 (`Status_BublShield`) de `player_status_secondary` estiver ativo (**Bubble Shield garante imunidade total ao afogamento**), ou se `Super_Sonic_Knux_flag < 0` (Hyper Sonic), ou se `Status_Underwater == 0` (fora d'água): retorna imediatamente sem decrementar o temporizador.
2. **Passo de 1 segundo (`60` quadros):**
   - Decrementa o contador `offset $3C` (inicializado em `59` = `60 - 1`). Enquanto `offset $3C >= 0`, apenas emite as pequenas bolhas visuais de respiração se agendadas.
   - Quando `offset $3C < 0` (exatamente a cada `60` quadros submerso):
     - Recarrega `offset $3C = 59`.
     - Avalia o valor atual de `player_air_left` **antes** do decremento:
       - **Em `25`, `20` e `15` segundos restantes:** toca o aviso sonoro `sfx_AirDing` (`$C2`).
       - **Em `12` segundos restantes:** inicia a música de afogamento `mus_Drowning` (`$31`).
       - **Em `<= 12` segundos restantes (últimos 12 segundos):** a cada `2` segundos (`player_air_left` valendo `12, 10, 8, 6, 4, 2` antes do decremento, e `11, 9, 7, 5, 3, 1` após o decremento), agenda a emissão de uma bolha numérica de contagem regressiva cujo número exibido é `player_air_left_pos_decremento >> 1`, gerando a sequência regressiva **`5`, `4`, `3`, `2`, `1` e `0`** (`sonic3k.asm:33565-33570@73de97c`, `:33669-33691@73de97c`).
     - Decrementa `player_air_left = player_air_left - 1`.

#### 3.2. Afogamento (`Sonic_Drowned`, `sonic3k.asm:33580-33614@73de97c`, `:24732-24748@73de97c`)

Quando `player_air_left` já era `0` e sofre mais um decremento (após `31` intervalos de 60 quadros = `1860` quadros submerso, ou ao expirar o segundo `0` após a contagem `5..0`):

1. **Entrada em Estado de Afogamento (`sonic3k.asm:33582-33606@73de97c`):**
   - Define `player_object_control = $81` (bloqueia física normal e colisão com objetos).
   - Toca o efeito sonoro `sfx_Drown` (`$3B`).
   - Chama `Player_ResetAirTimer` (`player_air_left = 30`) e `Player_TouchFloor`.
   - Define `player_anim = $17` (`23`, animação de afogamento), liga `Status_InAir` (bit 1 de `player_status`), liga o bit 7 de `player_art_tile` (alta prioridade visual), e **zera `player_x_vel = 0`, `player_y_vel = 0` e `player_ground_vel = 0`**.
   - Muda a rotina do jogador para a rotina de afogamento (`player_routine = $0C` na tabela `Sonic_Index`, `sonic3k.asm:21935@73de97c`, `:24732@73de97c`; ou estado dedicado `Sonic_Drowned` / `player_routine = 8` conforme modelado na máquina de estados do núcleo).
   - Trava a câmera (`Deform_lock = 1`) e inicia o contador de afundamento `offset $30 = 120` quadros (`2,0` segundos).
2. **Afundamento Vertical e Reinício (`sonic3k.asm:24742-24748@73de97c`, `:33609-33615@73de97c`):**
   - A cada quadro durante os `120` quadros de afundamento:
     - Move a posição com `MoveSprite_TestGravity2`.
     - Soma gravidade reduzida de **`+$0010`** (`16` subpixels/quadro²) a `player_y_vel`, fazendo o personagem afundar verticalmente na água.
   - Ao final dos `120` quadros (ou ao concluir a sequência de morte), decrementa `life_count` em `-1` e aciona o reinício da fase (`Restart_level_flag = 1` se `life_count > 0`, retornando ao último StarPost ou início do ato, ou `Game Over` se `life_count == 0`, idêntico ao fluxo pós-queda de `Kill_Character`).

---

### 4. Gerador de Bolhas Respiráveis (`Obj_Bubbler`, `sonic3k.asm:64486-64780@73de97c`)

1. **Objeto Emissor no Fundo da Bacia (`subtype` com bit 7 ligado, ex.: `$81..$8F`, `sonic3k.asm:64508-64515@73de97c`, `:64583-64689@73de97c`):**
   - Posicionado no piso subaquático da bacia da AIZ1 (`Water_level < obj_y_pos`).
   - O valor `period = obj_subtype & $7F` define a frequência de bolhas grandes: a cada `period + 1` rajadas de bolhas pequenas/médias, uma rajada é marcada (bit 7 de `offset $36` = 1) para produzir **uma bolha grande respirável (`subtype = 2`)**.
   - Entre bolhas de uma mesma rajada (de 1 a 6 bolhas), aguarda `0..31` quadros (`rng & $1F`); entre o fim de uma rajada e o início da próxima, aguarda `128..255` quadros (`128 + (rng & $7F)`).
2. **Subida e Maturação da Bolha (`subtype = 0, 1, 2`, `sonic3k.asm:64518-64565@73de97c`):**
   - Cada bolha nasce com deslocamento horizontal aleatório de `-8` a `+7` pixels em relação ao emissor e sobe com velocidade vertical constante **`obj_y_vel = -$0088`** (`-136` subpixels/quadro = `-0,53125` px/quadro), oscilando horizontalmente pela tabela `AirCountdown_WobbleData` (`±4` pixels em ciclo de 128 quadros).
   - A bolha grande (`subtype = 2`) avança pelos quadros de mapeamento `2 -> 3 -> 4 -> 5 -> 6` (`15` quadros por estágio). Ao atingir `mapping_frame == 6` (após `60` quadros de subida, ou seja, cerca de `32` pixels acima do emissor), ativa a flag `offset $2E = 1` (**pronta para ser respirada**).
   - Ao tocar ou ultrapassar `Water_level` (`obj_y_pos <= Water_level`), qualquer bolha estoura (`routine = 6`) e desaparece.
3. **Coleta (Respiração) da Bolha Grande (`sonic3k.asm:64714-64775@73de97c`):**
   - Uma bolha grande madura (`offset $2E == 1`) é coletada pelo jogador quando:
     - `player_object_control >= 0` (não está morto/afogado),
     - O jogador **não** possui Bubble Shield (`Status_BublShield == 0`),
     - `bubble_x - 16 <= player_x_pos < bubble_x + 16`, e
     - `bubble_y < player_y_pos < bubble_y + 16`.
   - **Efeitos imediatos ao respirar a bolha:**
     1. Chama `Player_ResetAirTimer`: restaura **`player_air_left = 30`** e, se `player_air_left` estava `<= 12`, encerra a música de afogamento e retoma a música normal da fase.
     2. Toca o som `sfx_Bubble` (`$3F`).
     3. Zera `player_x_vel = 0`, `player_y_vel = 0` e `player_ground_vel = 0`.
     4. Define `player_anim = $15` (`21`, animação de inalar a bolha), `player_move_lock = 35` quadros (`$0023`), `player_jumping = 0`, e limpa `Status_Push` e `Status_RollJump`.
     5. Se o jogador estava rolando (`Status_Roll == 1`): limpa `Status_Roll`, restaura `player_y_radius = 19` (`$13`) e `player_x_radius = 9`, e subtrai `5` pixels de `player_y_pos` (para não afundar no chão ao desenrolar).
     6. A bolha entra na rotina de estouro (`routine = 6`) e é removida.

---

## Aritmética e Precisão

- Os deslocamentos de velocidade ao entrar na água (`x_vel >> 1` e `y_vel >> 2`) usam deslocamento aritmético com sinal (`asr` de 16 bits): valores negativos arredondam em direção a $-\infty$ (ex.: `-$0200 >> 1 = -$0100`; `-$0400 >> 2 = -$0100`).
- A gravidade subaquática no ar é aplicada somando `+$0038` antes de integrar a posição (ou conforme `MoveSprite_TestGravity`) e subtraindo `$0028` logo em seguida em 16 bits com sinal, resultando em `+$0010` por quadro.

---

## Casos de Borda

1. **Bubble Shield ignora `Obj_Bubbler` e `Obj_AirCountdown`:** com o bit 6 (`Status_BublShield`) de `player_status_secondary` ligado, o jogador não consome as bolhas grandes do `Obj_Bubbler` (`sonic3k.asm:64739-64740@73de97c`), permitindo que elas continuem subindo, e `AirCountdown_Countdown` retorna antes de decrementar o relógio de oxigênio (`sonic3k.asm:33536-33537@73de97c`).
2. **Sair da água durante os últimos 12 segundos cancela a música de afogamento:** tanto emergir acima de `Water_level` (`Sonic_OutWater`) quanto respirar uma bolha grande (`Obj_Bubbler`) ou coletar um monitor de Bubble Shield chamam `Player_ResetAirTimer`, que verifica se `player_air_left <= 12` antes de restaurar `30`; se estava `<= 12`, reinicia imediatamente a música da fase (`Current_music`, `sonic3k.asm:33704-33725@73de97c`).
3. **Desenrolar ao respirar bolha:** se o jogador pular rolando sobre uma bolha grande, a rotina limpa o bit `Status_Roll`, restaura os raios em pé (`19 × 9`) e sobe `player_y_pos` em `5` pixels (`sonic3k.asm:64752-64760@73de97c`).

---

## Bugs do Original

Nenhum bug registrado sob `FixBugs` nas rotinas `Sonic_Water`, `Obj_AirCountdown` ou `Obj_Bubbler`. O comentário em `sonic3k.asm:33396-33399@73de97c` observa que `AirCountdown_Display` e `AirCountdown_DisplayNumber` foram separados no S3&K para corrigir um bug antigo do Sonic 2 em que os números de contagem regressiva corrompiam ao tocar a superfície da água.

---

## Situação de Jogo que Exercita a Rotina

No Ato 1 da Angel Island:
1. Descer até a bacia subaquática da selva, cruzando `Water_level` para observar o splash, a redução de velocidade (`x_vel >>= 1`, `y_vel >>= 2`), a física lenta subaquática (`max_speed = $0300`, `accel = $0006`, `decel = $0040`, gravidade `+$0010`, pulo `-$0380`).
2. Permanecer submerso sem Bubble Shield para ouvir os avisos em `25`, `20` e `15` segundos, a música de afogamento em `12` segundos e a contagem regressiva de `5` a `0`.
3. Coletar uma bolha grande de `Obj_Bubbler` durante a contagem regressiva para restaurar `player_air_left = 30` e a música da fase, ou deixar o ar acabar para observar `Sonic_Drowned` (`player_routine = $0C` / `8`), perda de 1 vida e reinício.
4. Saltar para fora da água cruzando `Water_level` para cima para observar o impulso de saída (`y_vel <<= 1`) e a restauração dos parâmetros normais (`$0600`, `$000C`, `$0080`).

---

## Vetores de Teste Sintéticos

| Caso | Entradas | Saídas esperadas | Como foi calculado |
|------|----------|------------------|--------------------|
| VT-WD1 (Entrada na água em `Sonic_Water`) | `Water_flag = 1`, `Water_level = 1000`. Sonic fora d'água (`Status_Underwater = 0`, `object_control = 0`, `Super_Sonic_Knux_flag = 0`) desce para `player_y_pos = 1004` com `player_x_vel = +$0400` (`1024`) e `player_y_vel = +$0300` (`768`). | `Status_Underwater = 1` (bit 6 de `player_status`), `player_air_left = 30`, `max_speed = $0300`, `acceleration = $0006`, `deceleration = $0040`, `player_x_vel = +$0200` (`512`), `player_y_vel = +$00C0` (`192`), `Dust+anim = 1`, som `sfx_Splash`. | Como `1004 > 1000` e `Status_Underwater` era `0`, liga o bit, atualiza os parâmetros, aplica `1024 >> 1 = 512` e `768 >> 2 = 192`. |
| VT-WD2 (Pulo e gravidade subaquáticos) | Sonic submerso (`Status_Underwater = 1`) no chão plano (`player_angle = 0`) aperta pulo (`ctrl_1_pressed_logical = $70`). No quadro seguinte (`Sonic_MdJump`), move no ar mantendo o botão segurado. | No quadro do pulo: `player_y_vel = -$0380` (`-896`). Após 1 quadro no ar (`Sonic_MdJump`): `player_y_pos` sobe `896` subpixels (`-3,5` px) e `player_y_vel = -$0370` (`-880`). | `Sonic_Jump` seleciona `J = $0380` quando `Status_Underwater == 1`. No ar, `MoveSprite_TestGravity` soma `+$38` e o ajuste subaquático subtrai `$28`: `-$0380 + $0010 = -$0370`. |
| VT-WD3 (Saída da água em `Sonic_Water`) | `Water_flag = 1`, `Water_level = 1000`. Sonic submerso (`Status_Underwater = 1`, `player_routine = 2`, `object_control = 0`, `player_air_left = 10`) sobe para `player_y_pos = 998` com `player_y_vel = -$01C0` (`-448`). | `Status_Underwater = 0`, `player_air_left = 30`, retoma música da fase (`Current_music`), `max_speed = $0600`, `acceleration = $000C`, `deceleration = $0080`, `player_y_vel = -$0380` (`-896`), `Dust+anim = 1`, som `sfx_Splash`. | Como `998 <= 1000`, limpa `Status_Underwater`, chama `Player_ResetAirTimer` (que vê `10 <= 12` e restaura música e `air_left = 30`), restaura parâmetros normais e dobra `y_vel` (`-$01C0 << 1 = -$0380`, dentro do limite `-$0400`). |
| VT-WD4 (Respiração de bolha grande de `Obj_Bubbler`) | Sonic submerso sem Bubble Shield (`Status_BublShield = 0`, `player_air_left = 8`, `Status_Roll = 1`, `y_radius = 14`, `player_x_pos = 505`, `player_y_pos = 910`, `x_vel = +$0200`, `y_vel = -$0100`). Bolha grande madura (`subtype = 2`, `mapping_frame = 6`, `offset $2E = 1`) em `(500, 900)`. | `player_air_left = 30`, retoma música normal, som `sfx_Bubble`, `player_x_vel = 0`, `player_y_vel = 0`, `player_ground_vel = 0`, `player_anim = $15`, `player_move_lock = 35`, `Status_Roll = 0`, `player_y_radius = 19`, `player_x_radius = 9`, `player_y_pos = 905` (`910 - 5`), bolha muda para `routine = 6`. | `505` está em `[484, 516)` e `910` está em `(900, 916)`. A coleta reseta `air_left = 30`, zera velocidades, trava `move_lock = 35` e desenrola Sonic subindo `y_pos` em 5 px. |
| VT-WD5 (Decaimento de oxigênio, alertas e `Sonic_Drowned`) | Sonic submerso sem Bubble Shield (`player_air_left = 30`, `life_count = 3`). Permanece debaixo d'água sem respirar bolhas. | Cai `1` unidade de `player_air_left` a cada `60` quadros: toca `sfx_AirDing` ao atingir `25` (300q), `20` (600q) e `15` (900q); inicia `mus_Drowning` em `12` (1080q) e exibe números `5, 4, 3, 2, 1, 0` a cada 120q; ao expirar abaixo de `0`, aciona `Sonic_Drowned`: `player_anim = $17`, `x_vel = 0`, `y_vel = 0`, afunda com gravidade `+$0010` por `120` quadros, decrementa `life_count = 2` e reinicia a fase (`Restart_level_flag = 1`). | Cada ciclo de `offset $3C` dura `60` quadros; os eventos ocorrem nos limiares exatos de `AirCountdown_Countdown`. |

---

## Dependências de Hardware

- **Troca de paleta de água por H-INT:** no Mega Drive original, a linha `Water_level - Camera_Y_pos` programa o registrador de interrupção horizontal do VDP (`H_int_counter`) para trocar a paleta normal pela paleta subaquática (`Water_palette`) no meio do quadro (`docs/research/hardware.md:208-225`; `sonic3k.asm:8527-8549@73de97c`). Na casca web, o renderizador aplica o efeito visual abaixo da coordenada de tela `Water_level - Camera_Y_pos` sem emular registradores do VDP (ADR-0014).

---

## Perguntas em Aberto

Nenhuma pendência técnica.

---

## Fontes

- Clone `skdisasm@73de97c` (`docs/specs/SOURCES.md`), consultado em 2026-11-16:
  - `sonic3k.asm:8506-8678@73de97c` (`Handle_Onscreen_Water_Height`, `DynamicWaterHeight`, `DynamicWaterHeight_AIZ1`).
  - `sonic3k.asm:9787-9852@73de97c` (`CheckLevelForWater` e carga de `StartingWaterHeights`).
  - `sonic3k.asm:22239-22321@73de97c` (`Sonic_Water`: `Sonic_InWater` e `Sonic_OutWater`).
  - `sonic3k.asm:22390-22392@73de97c`, `:22447-22449@73de97c`, `:23348-23350@73de97c`, `:23405-23407@73de97c` (gravidade e pulo subaquáticos).
  - `sonic3k.asm:24732-24748@73de97c` (`Sonic_Drowned`, rotina `$0C` de `Obj_Sonic`).
  - `sonic3k.asm:33311-33730@73de97c` (`Obj_AirCountdown` e `Player_ResetAirTimer`).
  - `sonic3k.asm:64486-64780@73de97c` (`Obj_Bubbler`).
  - `General/Sprites/Bubbles/Anim - Bubbler.asm:1-18@73de97c` e `General/Sprites/Bubbles/Anim - Air Countdown.asm:1-31@73de97c`.
  - `Split/sk.txt:9@73de97c`.
  - `sonic3k.constants.asm:20-73@73de97c`, `:318-323@73de97c`, `:589-594@73de97c`, `:651-671@73de97c`.
- `docs/research/hardware.md:208-225` e `docs/research/extensibility.md:99,118` (acesso em 2026-11-16).
