# Pulo e controle aéreo: `Sonic_Jump`, `Sonic_JumpHeight`, `Sonic_ChgJumpDir`, `Player_JumpAngle`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (e) (`docs/KICKOFF.md:172`, `docs/specs/INDEX.md:297-298`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 |
| Autor e data | Analista de Disassembly, 2026-10-19 |
| Subsistema | física do jogador (pulo, altura variável e controle aéreo) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Especificar o comportamento do salto do jogador:
1. `Sonic_Jump`: acionamento do pulo a partir do chão em pé (`Sonic_MdNormal`) ou rolando (`Sonic_MdRoll`), aplicando o impulso de salto perpendicular à inclinação do terreno e ajustando a postura.
2. `Sonic_JumpHeight`: controle da altura do salto pelo tempo em que o botão permanece pressionado (salto variável) e verificação do teto de velocidade vertical.
3. `Sonic_ChgJumpDir`: aceleração horizontal no ar pelos direcionais esquerdo e direito, recentralização da câmera e arrasto aerodinâmico durante a subida.
4. `Player_JumpAngle`: rotação suave do ângulo do corpo de volta à horizontal (`angle = 0`) durante o voo.

## Fontes da disassembly

- `sonic3k.asm:23323-23395@73de97c` — `Sonic_Jump`.
- `sonic3k.asm:23400-23590@73de97c` — `Sonic_JumpHeight`.
- `sonic3k.asm:23123-23197@73de97c` — `Sonic_ChgJumpDir`.
- `sonic3k.asm:24000-24020@73de97c` — `Player_JumpAngle`.
- `sonic3k.asm:28559-28660@73de97c` e `:28370-28441@73de97c` — equivalentes em Tails (`Tails_Jump`, `Tails_JumpHeight`, `Tails_InputAcceleration_Freespace`).
- `sonic3k.asm:32475-32575@73de97c` e `:32398-32469@73de97c` — equivalentes em Knuckles (`Knux_Jump`, `Knux_JumpHeight`, `Knux_ChgJumpDir`).
- `s3.asm:21012-21209@73de97c` e `:20834-20908@73de97c` — equivalentes no Sonic 3 sozinho.
- Data de acesso: 2026-10-19.

## Entradas

- `ctrl_1_pressed_logical` (`$FFF603`, 8 bits): botões recém-pressionados no quadro (máscara `$70` para os botões de ação A, B e C).
- `ctrl_1_held_logical` (`$FFF602`, 8 bits): botões mantidos pressionados (máscara `$70` para manter pulo; bits 2 e 3 para esquerda e direita).
- `player_status` (`$FFB02A`, 8 bits): bit 0 (`facing_left`), bit 1 (`in_air`), bit 2 (`rolling`), bit 4 (`roll_jump`), bit 5 (`pushing`), bit 6 (`underwater`).
- `player_ground_vel` (`$FFB01C`, 16 bits com sinal em ponto fixo 8.8): velocidade escalar tangencial no solo no momento do pulo.
- `player_angle` (`$FFB026`, 8 bits sem sinal): ângulo do chão no momento do pulo.
- `player_x_vel` (`$FFB018`, 16 bits com sinal em ponto fixo 8.8): velocidade horizontal no ar.
- `player_y_vel` (`$FFB01A`, 16 bits com sinal em ponto fixo 8.8): velocidade vertical no ar.
- `player_jumping` (`$FFB040`, 8 bits): flag indicando pulo ativo do jogador (1 = pulo em andamento; 0 = queda sem pulo ou molas).
- `player_spin_dash_flag` (`$FFB03D`, 8 bits): flag de spin dash ativo.
- `super_sonic_knux_flag` (`$FFB02E`, 8 bits): flag indicando Super/Hyper Sonic ou Knuckles.
- `reverse_gravity_flag` (`$FFF7C6`, 8 bits): gravidade invertida (0 = normal, diferente de 0 = invertida).
- Parâmetros em RAM: `max_speed` (`$FFF760`), `acceleration` (`$FFF762`).
- `Distance_from_top` (`$FFEE2C`, 16 bits): centro vertical da câmera na tela.

## Saídas e efeitos

- `player_status` (`$FFB02A`, 8 bits):
  - Bit 1 (`in_air`): ativado (1) em `Sonic_Jump`.
  - Bit 2 (`rolling`): ativado (1) se já não estava rolando.
  - Bit 4 (`roll_jump`): ativado (1) se o pulo partiu de uma rolagem no solo (`Sonic_MdRoll`), mantido 0 se partiu em pé (`Sonic_MdNormal`).
  - Bit 5 (`pushing`): limpo para 0.
- `player_jumping` (`$FFB040`, 8 bits): definido como 1 ao saltar.
- `player_stick_to_convex` (`$FFB038`, 8 bits): limpo para 0.
- `player_x_vel` e `player_y_vel`: recebem o impulso vetorial do pulo em `Sonic_Jump`, sofrem corte de altura em `Sonic_JumpHeight` e aceleração/arrasto aéreo em `Sonic_ChgJumpDir`.
- Dimensões do jogador (`player_y_radius`, `player_x_radius`, `player_y_pos`): ajustadas para a postura de rolamento esférico ao saltar em pé.
- `player_angle` (`$FFB026`): rotacionado gradualmente em direção a 0 a cada quadro no ar por `Player_JumpAngle`.
- `Distance_from_top` (`$FFEE2C`): aproximado de `$60` (96) em passos de 2 por quadro em `Sonic_ChgJumpDir`.

## Constantes

- Máscara de botões de pulo em `ctrl_1_pressed_logical` / `ctrl_1_held_logical`: `$70` (botões A, B, C; `sonic3k.asm:23324@73de97c`, `:23412@73de97c`).
- Altura livre mínima do teto para permitir salto (`CalcRoomOverHead`): `6` pixels (`sonic3k.asm:23340@73de97c`, `:28576@73de97c`, `:32492@73de97c`).
- Impulso de salto ($J$):
  - Sonic e Tails fora d'água (normal): `$680` (1664 subpixels/quadro, ou 6,5 pixels/quadro; `sonic3k.asm:23342@73de97c`, `:28578@73de97c`).
  - Super / Hyper Sonic fora d'água: `$800` (2048 subpixels/quadro, ou 8,0 pixels/quadro; `sonic3k.asm:23346@73de97c`).
  - Sonic e Tails debaixo d'água (inclusive Super): `$380` (896 subpixels/quadro, ou 3,5 pixels/quadro; `sonic3k.asm:23350@73de97c`, `:28581@73de97c`).
  - Knuckles fora d'água (normal e Super): `$600` (1536 subpixels/quadro, ou 6,0 pixels/quadro; `sonic3k.asm:32494@73de97c`).
  - Knuckles debaixo d'água (normal e Super): `$300` (768 subpixels/quadro, ou 3,0 pixels/quadro; `sonic3k.asm:32497@73de97c`).
- Offset angular de projeção normal do pulo: `-$40` (-64 unidades em círculo de 256 graus, equivalente a $-90^\circ$; `sonic3k.asm:23354@73de97c`).
- Corte de velocidade vertical ao soltar o botão de salto ($V_{rel}$):
  - Fora d'água (todos os personagens): `-$400` (-1024 subpixels/quadro, ou -4,0 pixels/quadro; `sonic3k.asm:23404@73de97c`, `:28635@73de97c`, `:32551@73de97c`).
  - Debaixo d'água (todos os personagens): `-$200` (-512 subpixels/quadro, ou -2,0 pixels/quadro; `sonic3k.asm:23407@73de97c`, `:28638@73de97c`, `:32554@73de97c`).
- Teto de velocidade vertical de subida sem pulo ativo: `-$FC0` (-4032 subpixels/quadro, ou -15,75 pixels/quadro; `sonic3k.asm:23424@73de97c`, `:28656@73de97c`, `:32572@73de97c`).
- Multiplicador de aceleração aérea: dobro de `acceleration` (`acceleration << 1`; `sonic3k.asm:23125-23127@73de97c`).
- Faixa de velocidade vertical para aplicação de arrasto aéreo: de `-$400` (-1024) inclusive até `-1` inclusive (`sonic3k.asm:23170-23171@73de97c`).
- Fração do arrasto aéreo horizontal: deslocamento aritmético à direita de 5 bits (`player_x_vel >> 5`, equivalente a `1/32`; `sonic3k.asm:23173@73de97c`).
- Passo de retorno do ângulo ao horizontal: `2` unidades por quadro (`sonic3k.asm:24005@73de97c`, `:24014@73de97c`).

## Algoritmo

### 1. `Sonic_Jump` (`sonic3k.asm:23323-23395@73de97c`)

1. Verificar se algum botão de pulo foi recém-pressionado neste quadro (`ctrl_1_pressed_logical & $70 != 0`). Se nenhum botão foi pressionado, retornar.
2. Calcular o espaço vertical livre até o teto via `CalcRoomOverHead` (`sonic3k.asm:23338@73de97c`). Se o espaço livre for menor que 6 pixels, retornar sem saltar (evita prender o jogador no teto).
3. Determinar o impulso de salto $J$:
   - Se o bit `underwater` de `player_status` for 1: $J = \$380$ (896).
   - Se fora d'água e `super_sonic_knux_flag != 0`: $J = \$800$ (2048).
   - Caso contrário fora d'água: $J = \$680$ (1664).
   *(Para Knuckles, $J$ é fixado em `$600` fora d'água e `$300` debaixo d'água, sem bônus no Super Knuckles; `sonic3k.asm:32494-32497@73de97c`).*
4. **Projeção vetorial perpendicular ao solo:**
   - Obter seno e cosseno do ângulo normal à superfície: `ang = (player_angle - $40) & $FF`.
   - `delta_x = (J * cos(ang)) >> 8` (16 bits com sinal).
   - `delta_y = (J * sin(ang)) >> 8` (16 bits com sinal).
   - Somar `delta_x` a `player_x_vel` (`sonic3k.asm:23356@73de97c`).
   - Somar `delta_y` a `player_y_vel` (`sonic3k.asm:23362@73de97c`).
5. **Configuração de estado de salto:**
   - Ativar bit 1 (`in_air`) em `player_status`.
   - Limpar bit 5 (`pushing`) em `player_status`.
   - Definir `player_jumping = 1` (`$FFB040`).
   - Definir `player_stick_to_convex = 0`.
   - Se o jogador já estava rolando (bit 2 de `player_status` era 1):
     - Ativar o bit 4 (`roll_jump`) de `player_status` (bloqueia o controle aéreo horizontal durante o salto).
   - Se o jogador estava em pé (bit 2 de `player_status` era 0):
     - Definir `player_y_radius = $E` (14 pixels).
     - Definir `player_x_radius = 7` pixels.
     - Definir `player_anim = 2` (animação de rolamento esférico).
     - Ativar bit 2 (`rolling`) de `player_status`.
     - Ajustar `player_y_pos`: somar `+(default_y_radius - 14)` (5 pixels para Sonic/Knuckles, 1 para Tails). Se `reverse_gravity_flag != 0`, subtrair em vez de somar.
6. Tocar som de salto `sfx_Jump`.
7. **Saída antecipada da rotina de modo:** descartar o endereço de retorno do chamador (`Sonic_MdNormal` ou `Sonic_MdRoll`) da pilha de execução e retornar diretamente ao ciclo principal `Sonic_Control` (`sonic3k.asm:23365@73de97c`). Isso impede que `Sonic_Move` ou `MoveSprite` rodem neste mesmo quadro.

### 2. `Sonic_JumpHeight` (`sonic3k.asm:23400-23590@73de97c`)

1. Se `player_jumping != 0`:
   - Determinar o corte de subida $V_{rel}$:
     - Se `underwater` (bit 6 de `player_status`) for 1: $V_{rel} = -\$200$ (-512 subpixels/quadro).
     - Caso contrário: $V_{rel} = -\$400$ (-1024 subpixels/quadro).
   - Se `player_y_vel < V_{rel}` (subindo a uma velocidade mais rápida que o corte) E nenhum botão de pulo estiver sendo mantido pressionado (`ctrl_1_held_logical & $70 == 0`):
     - Cortar a velocidade de subida: `player_y_vel = V_{rel}` (`sonic3k.asm:23415@73de97c`).
   - Se `player_y_vel >= V_{rel}` (atingiu o ápice da subida ou já cortou a velocidade):
     - Se `ctrl_1_pressed_logical & $70 != 0` e `player_double_jump_flag == 0`:
       - Verificar disparo de habilidade aérea secundária (escudo bolha, elétrico, fogo, insta-shield ou transformação Super se tiver as 7 esmeraldas e 50 anéis).
2. Se `player_jumping == 0` (jogador em queda livre, arremessado por mola ou plataforma):
   - Se `player_spin_dash_flag == 0`:
     - Se `player_y_vel < -$FC0` (-4032 subpixels/quadro, subindo a mais de 15,75 pixels/quadro):
       - Limitar velocidade vertical: `player_y_vel = -$FC0` (`sonic3k.asm:23424@73de97c`).

### 3. `Sonic_ChgJumpDir` (`sonic3k.asm:23123-23197@73de97c`)

1. Calcular aceleração aérea: `air_accel = acceleration << 1` (dobro da aceleração em RAM; `sonic3k.asm:23125-23127@73de97c`).
2. Se o bit 4 (`roll_jump`) de `player_status` for 0 (o pulo partiu de uma caminhada em pé, permitindo controle horizontal):
   - Se direcional esquerdo estiver mantido em `ctrl_1_held_logical` (bit 2 = 1):
     - Ativar bit 0 (`facing_left`) de `player_status`.
     - Subtrair `air_accel` de `player_x_vel`.
     - Clamping: se a velocidade antes da aceleração já era `<= -max_speed`, **não limitar**; caso contrário, limitar para que `player_x_vel` não seja menor que `-max_speed` (`sonic3k.asm:23136-23143@73de97c`).
   - Se direcional direito estiver mantido em `ctrl_1_held_logical` (bit 3 = 1):
     - Limpar bit 0 (`facing_left`) de `player_status`.
     - Somar `air_accel` a `player_x_vel`.
     - Clamping: se a velocidade antes da aceleração já era `>= +max_speed`, **não limitar**; caso contrário, limitar para que `player_x_vel` não exceda `+max_speed` (`sonic3k.asm:23150-23156@73de97c`).
3. **Recentralização vertical da câmera:**
   - Se `Distance_from_top < $60` (96), somar 2.
   - Se `Distance_from_top > $60`, subtrair 2 (`sonic3k.asm:23160-23167@73de97c`).
4. **Arrasto aerodinâmico (air drag):**
   - Comparar `player_y_vel` (16 bits sem sinal) com `$FC00` (`-$400` = -1024):
     - Se `(player_y_vel & $FFFF) < $FC00`, pular arrasto. Note que isso descarta qualquer velocidade vertical não-negativa (`$0000..$7FFF`, descendo) e qualquer subida muito rápida (`$8000..$FBFF`, subindo mais rápido que -1024 subpixels/quadro).
     - O arrasto é aplicado **estritamente na faixa de subida lenta:** de `-$400` (-1024) até `-1` subpixel/quadro inclusive (`sonic3k.asm:23169-23171@73de97c`).
   - Se estiver nessa faixa:
     - Calcular `drag = player_x_vel >> 5` (deslocamento aritmético com sinal à direita de 5 bits, isto é, `player_x_vel / 32`).
     - Se `drag > 0`: subtrair `drag` de `player_x_vel`; se cruzar zero (< 0), definir `player_x_vel = 0`.
     - Se `drag < 0`: subtrair `drag` de `player_x_vel` (soma o valor absoluto); se cruzar zero (>= 0), definir `player_x_vel = 0`.

### 4. `Player_JumpAngle` (`sonic3k.asm:24000-24020@73de97c`)

1. Se `player_angle == 0`, retornar.
2. Se `player_angle` for positivo (intervalo `1..127` / `$01..$7F`):
   - Subtrair `2` de `player_angle`.
   - Se o resultado for negativo (< 0), fixar `player_angle = 0`.
3. Se `player_angle` for negativo (intervalo `128..255` / `$80..$FF` em representação de 8 bits com sinal):
   - Somar `2` a `player_angle`.
   - Se o resultado for positivo (> 0), fixar `player_angle = 0`.

## Casos de borda

- **Pulo em rampas íngremes e paredes:** o vetor de impulso é aplicado a $90^\circ$ no sentido anti-horário em relação ao chão (`player_angle - $40`). Em uma parede vertical esquerda (`player_angle = $40`), `ang = $00` (horizontal puro para a direita), lançando o jogador para longe da parede com impulso `delta_x = +J` e `delta_y = 0` (`sonic3k.asm:23353-23362@73de97c`).
- **Pulo a partir de rolamento (`roll_jump = 1`):** quando o jogador pula enquanto já estava rolando no chão (`Sonic_MdRoll`), o bit 4 de `player_status` é ativado e `Sonic_ChgJumpDir` pula completamente a verificação de direcionais (`sonic3k.asm:23130@73de97c`). O jogador conserva a inércia horizontal do chão sem poder acelerar ou frear no ar.
- **Faixa exata de arrasto aéreo:** por ser uma comparação sem sinal contra `$FC00` (`sonic3k.asm:23170@73de97c`), nenhum arrasto ocorre durante a fase inicial rápida do pulo (onde `player_y_vel` está tipicamente em `-$680`), nem durante a queda (`player_y_vel >= 0`). O arrasto horizontal atua exclusivamente na janela de subida desacelerada imediatamente antes do ápice (`-$400 <= player_y_vel < 0`).
- **Corte de altura instantâneo ao soltar o botão:** se o botão for solto enquanto `y_vel < -$400`, `Sonic_JumpHeight` substitui instantaneamente a velocidade por `-$400` no exato quadro da soltura, gerando a física clássica de altura responsiva do Mega Drive (`sonic3k.asm:23415@73de97c`).

## Vetores de teste

| ID | Rotina | Cenário e Entradas | Saídas esperadas | O que verifica |
|----|--------|---------------------|------------------|----------------|
| JP-1 | `Sonic_Jump` | Chão plano (`angle = 0`), em pé (`rolling = 0`), fora d'água, `x_vel = $0200` (512), `ctrl_1_pressed = $70` (botão A) | `J = $0680` (1664); `ang = -$40 = $C0` (`cos = 0`, `sin = -256`); `x_vel = $0200`, `y_vel = -$0680` (-1664); `in_air = 1`, `rolling = 1`, `roll_jump = 0`, `jumping = 1`, `y_radius = 14`, `y_pos += $00050000`, saída antecipada do modo | Salto perpendicular no chão plano com impulso de 6,5 pixels/quadro. |
| JP-2 | `Sonic_Jump` | Pulo rolando (`rolling = 1`), chão plano, `x_vel = $0400` (1024), `ctrl_1_pressed = $70` | `y_vel = -$0680` (-1664); `roll_jump = 1` (bit 4 de status ativado); raios inalterados | Salto a partir de rolagem ativa `roll_jump`. |
| JP-3 | `Sonic_Jump` | Pulo em parede vertical esquerda (`angle = $40 = 64`), `ctrl_1_pressed = $70` | `ang = $00` (`cos = 256`, `sin = 0`); `x_vel += $0680` (+1664), `y_vel += 0` | Salto perpendicular a parede arremessa horizontalmente para a direita. |
| JP-4 | `Sonic_Jump` | Debaixo d'água (`underwater = 1`), chão plano, `ctrl_1_pressed = $70` | `J = $0380` (896); `y_vel = -$0380` (-896) | Impulso reduzido de pulo subaquático (3,5 pixels/quadro). |
| JP-5 | `Sonic_JumpHeight` | Subindo rápido (`y_vel = -$0600` = -1536), botão solto (`ctrl_1_held = 0`), fora d'água, `jumping = 1` | `V_rel = -$0400`; `y_vel = -$0400` (-1024) | Corte de subida para o teto de soltura `-$400`. |
| JP-6 | `Sonic_JumpHeight` | Subindo lento perto do ápice (`y_vel = -$0300` = -768), botão solto (`ctrl_1_held = 0`), fora d'água, `jumping = 1` | `y_vel = -$0300` (inalterado, pois já está acima de `-$400`) | Sem corte quando a velocidade já é mais lenta que `-$400`. |
| JP-7 | `Sonic_ChgJumpDir` | Controle no ar (`roll_jump = 0`), `x_vel = 0`, `acceleration = $000C` (12), `ctrl_1_held = direita` | `air_accel = 24` (`$18`); `x_vel = $0018` (+24), `facing_left = 0` | Aceleração aérea com o dobro da aceleração do solo. |
| JP-8 | `Sonic_ChgJumpDir` | Salto rolando bloqueado (`roll_jump = 1`), `x_vel = $0300`, `ctrl_1_held = esquerda` | `x_vel = $0300` (inalterado, controle ignorado) | Bloqueio de controle aéreo quando `roll_jump = 1`. |
| JP-9 | `Sonic_ChgJumpDir` | Arrasto aéreo na subida lenta: `y_vel = -$0200` (-512), `x_vel = $0400` (1024) | Faixa `$FC00 <= y_vel < 0` satisfeita; `drag = 1024 >> 5 = 32` (`$20`); `x_vel = 1024 - 32 = $03E0` (992) | Redução horizontal de 1/32 por arrasto aéreo. |
| JP-10 | `Sonic_ChgJumpDir` | Sem arrasto na queda: `y_vel = +$0100` (+256), `x_vel = $0400` (1024) | `y_vel >= 0` (unsigned < `$FC00`); arrasto ignorado; `x_vel = $0400` (inalterado) | Isenção de arrasto na descida. |
| JP-11 | `Player_JumpAngle` | Rotação aérea: `player_angle = $20` (32) | `player_angle = $1E` (30) | Passo de 2 unidades em direção a 0 por quadro. |

## Replay de verificação

Pendente da ROM do usuário (W4). Exercitado ao iniciar o Ato 1 de Angel Island: pular segurando o botão
(pulo alto), pular e soltar imediatamente (pulo baixo), saltar no ar acelerando para a esquerda/direita
e verificar o comportamento de arrasto e rotação angular durante a subida.
