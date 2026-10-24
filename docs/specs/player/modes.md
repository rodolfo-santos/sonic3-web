# Despacho de modos do jogador: `Sonic_MdNormal`, `Sonic_MdAir`, `Sonic_MdRoll`, `Sonic_MdJump`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (e) (`docs/KICKOFF.md:172`, `docs/specs/INDEX.md:301`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 |
| Autor e data | Analista de Disassembly, 2026-10-17 |
| Subsistema | física do jogador (orquestração por quadro) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Selecionar e executar a sequência exata de sub-rotinas de física, movimento e colisão do jogador em
cada quadro do estado normal de controle (`player_routine == 2`, `Sonic_Control`), de acordo com os
bits `in_air` (bit 1) e `rolling` (bit 2) de `player_status`.

## Fontes da disassembly

- `sonic3k.asm:22018-22021@73de97c` e `:22064-22068@73de97c` — despacho e tabela `Sonic_Modes`.
- `sonic3k.asm:22328-22359@73de97c` — `Sonic_MdNormal` (no chão, em pé).
- `sonic3k.asm:22385-22397@73de97c` — `Sonic_MdAir` (no ar, sem rolar).
- `sonic3k.asm:22404-22435@73de97c` — `Sonic_MdRoll` (no chão, rolando).
- `sonic3k.asm:22442-22454@73de97c` — `Sonic_MdJump` (no ar, rolando).
- `sonic3k.asm:26273-26315@73de97c` e `:27554-27651@73de97c` — despacho e modos de Tails (`Tails_Modes`, `Tails_MdNormal`, `Tails_MdAir`, `Tails_MdRoll`, `Tails_MdJump`).
- `sonic3k.asm:30464-30513@73de97c` e `:30667-30756@73de97c` — despacho e modos de Knuckles (`Knuckles_Modes`, `Knux_MdNormal`, `Knux_MdAir`, `Knux_MdRoll`, `Knux_MdJump`).
- `s3.asm:19949-19999@73de97c` e `:20122-20211@73de97c` — equivalentes no Sonic 3 sozinho.
- Data de acesso: 2026-10-17.

## Entradas

- `player_status` (`$FFB02A`, 8 bits): bits `in_air` (bit 1, máscara `$02`), `rolling` (bit 2, máscara `$04`) e `underwater` (bit 6, máscara `$40`).
- `player_y_vel` (`$FFB01A`, 16 bits com sinal): ajustado pelos modos no ar quando `underwater` está ativo.
- `player_spin_dash_flag` (`$FFB03D`, 8 bits): consultado por `Sonic_MdRoll` para decidir se chama `Sonic_Jump`.
- Flag de colisão com o plano de fundo (`$FFF7CA`, 8 bits, `Background_collision_flag`): consultada no fim de `Sonic_MdNormal` e `Sonic_MdRoll` no S3&K.

## Saídas e efeitos

- Despacha para uma das quatro rotinas de modo e executa suas sub-rotinas na ordem especificada abaixo.
- Em `Sonic_MdAir` e `Sonic_MdJump`, se o bit `underwater` (bit 6 de `player_status`) estiver ativo, subtrai `$28` (40 subpixels/quadro²) de `player_y_vel` logo após `MoveSprite_TestGravity`.

## Constantes

- Máscara de seleção de modo sobre `player_status`: `$06` (bits 1 e 2; `sonic3k.asm:22019@73de97c`).
- Índice 0 (`in_air = 0`, `rolling = 0`): `Sonic_MdNormal` (`sonic3k.asm:22065@73de97c`).
- Índice 2 (`in_air = 1`, `rolling = 0`): `Sonic_MdAir` (`sonic3k.asm:22066@73de97c`).
- Índice 4 (`in_air = 0`, `rolling = 1`): `Sonic_MdRoll` (`sonic3k.asm:22067@73de97c`).
- Índice 6 (`in_air = 1`, `rolling = 1`): `Sonic_MdJump` (`sonic3k.asm:22068@73de97c`).
- Compensação de gravidade debaixo d'água nos modos aéreos: `$28` (40 subpixels/quadro² subtraídos de `player_y_vel`; `sonic3k.asm:22392@73de97c`, `:22449@73de97c`).

## Algoritmo

### 1. Despacho em `Sonic_Control` (`sonic3k.asm:22018-22021@73de97c`)

1. Ler `player_status` e isolar os bits 1 e 2 (`player_status & $06`), obtendo um deslocamento par em `{0, 2, 4, 6}`.
2. Chamar a rotina de modo correspondente na tabela de modos antes de prosseguir com o resto de `Sonic_Control` (`Sonic_Display`, gravação no histórico `pos_table` / `stat_table`, `Sonic_Water`, animação e colisão com objetos).

### 2. `Sonic_MdNormal` — no chão e em pé (`sonic3k.asm:22328-22359@73de97c`)

Executa em ordem:

1. `SonicKnux_Spindash` (`sonic3k.asm:23681@73de97c`): verifica início ou manutenção de spin dash. **Saída antecipada do modo:** se o jogador iniciar o spin dash neste quadro ou já estiver carregando/disparando o spin dash, `SonicKnux_Spindash` descarta o endereço de retorno de `Sonic_MdNormal` (`:23692@73de97c` e `:23817@73de97c`) e retorna diretamente para `Sonic_Control`, **pulando todos os passos 2 a 9 abaixo**.
2. `Sonic_Jump` (`sonic3k.asm:23323@73de97c`, especificado em `docs/specs/player/jump.md`): verifica aperto de botão de pulo. **Saída antecipada do modo:** se o pulo for iniciado neste quadro, `Sonic_Jump` descarta o endereço de retorno de `Sonic_MdNormal` (`:23365@73de97c`) e retorna diretamente para `Sonic_Control`, **pulando os passos 3 a 9 abaixo** (por isso o primeiro movimento aéreo com `MoveSprite_TestGravity` só ocorre no quadro seguinte).
3. `Player_SlopeResist` (`sonic3k.asm:23861@73de97c`, especificado em `docs/specs/player/slope-resist.md`): aplica o efeito da inclinação da rampa sobre `player_ground_vel`.
4. `Sonic_Move` (`sonic3k.asm:22463@73de97c`, especificado em `docs/specs/player/move.md`): aplica aceleração/desaceleração/atrito dos botões direcionais, projeta `player_ground_vel` em `player_x_vel` e `player_y_vel` pelo cosseno e seno de `player_angle` e bloqueia contra paredes laterais.
5. `SonicKnux_Roll` (`sonic3k.asm:23073@73de97c`, especificado em `docs/specs/player/move.md`): verifica se o jogador colocou para baixo em movimento para entrar em rolagem.
6. `Player_LevelBound` (`sonic3k.asm:23204@73de97c`): restringe a posição às bordas horizontais e inferior da câmera/fase.
7. `MoveSprite_TestGravity2` (`sonic3k.asm:36128@73de97c`; `MoveSprite2` em `s3.asm:20141@73de97c`, especificado em `docs/specs/player/move-sprite.md`): integra `player_x_vel` e `player_y_vel` em `player_x_pos` e `player_y_pos` sem somar gravidade.
8. Adesão ao solo (`Call_Player_AnglePos` em `sonic3k.asm:22360@73de97c` -> `Player_AnglePos` em `:18764@73de97c`; chamada direta a `Player_AnglePos` em `s3.asm:20142@73de97c`): consulta os sensores de piso nos pés do jogador, ajusta `player_y_pos` (ou `player_x_pos` em paredes) e `player_angle`, ou ativa `in_air` se o chão terminou.
9. `Player_SlopeRepel` (`sonic3k.asm:23947@73de97c`, especificado em `docs/specs/player/slope-resist.md`): verifica se o jogador perdeu velocidade suficiente em parede ou teto para cair e travar o controle por 30 quadros.
10. No S3&K (`sonic3k.asm:22338-22357@73de97c`, ausente em `s3.asm:20144@73de97c`): se a flag de colisão com o plano de fundo (`$FFF7CA`) for diferente de zero, verifica esmagamento contra o plano de fundo e retorna.

### 3. `Sonic_MdRoll` — no chão e rolando (`sonic3k.asm:22404-22435@73de97c`)

Executa em ordem:

1. Se `player_spin_dash_flag` for positivo ou zero (isto é, bit 7 = 0, não está em túnel de rolagem forçada), chama `Sonic_Jump` (`sonic3k.asm:22405-22407@73de97c`). Se `Sonic_Jump` iniciar um pulo, sai antecipadamente de `Sonic_MdRoll` da mesma forma que em `Sonic_MdNormal`. Se `player_spin_dash_flag` tiver o bit 7 ativo (`$80`..`$FF`), o pulo é proibido e `Sonic_Jump` não é chamado.
2. `Player_RollRepel` (`sonic3k.asm:23907@73de97c`, especificado em `docs/specs/player/slope-resist.md`): aplica o fator de rampa rolando sobre `player_ground_vel`.
3. `Sonic_RollSpeed` (`sonic3k.asm:22959@73de97c`, especificado em `docs/specs/player/move.md`): aplica desaceleração voluntária e atrito de rolagem, desenrola se a velocidade cair abaixo do limiar e projeta `player_ground_vel` em `player_x_vel` (limitado a `[-$1000, +$1000]`) e `player_y_vel`.
4. `Player_LevelBound` (`sonic3k.asm:23204@73de97c`).
5. `MoveSprite_TestGravity2` (`sonic3k.asm:36128@73de97c`; `MoveSprite2` em `s3.asm:20190@73de97c`).
6. Adesão ao solo (`Call_Player_AnglePos` / `Player_AnglePos`).
7. `Player_SlopeRepel` (`sonic3k.asm:23947@73de97c`).
8. No S3&K (`sonic3k.asm:22415-22434@73de97c`): verificação opcional de colisão com o plano de fundo se `$FFF7CA != 0`.

### 4. `Sonic_MdAir` e `Sonic_MdJump` — no ar (`sonic3k.asm:22385-22397@73de97c` e `:22442-22454@73de97c`)

No Sonic e no Knuckles (`Knux_MdAir` `:30743@73de97c` e `Knux_MdJump` `:30756@73de97c`), o corpo de
`MdAir` e o de `MdJump` são idênticos instrução por instrução:

1. `Sonic_JumpHeight` (`sonic3k.asm:23400@73de97c`, especificado em `docs/specs/player/jump.md`): limita a velocidade de subida ao soltar o botão de pulo e verifica acionamento de habilidade aérea (escudo / transformação / double jump).
2. `Sonic_ChgJumpDir` (`sonic3k.asm:23123@73de97c`, especificado em `docs/specs/player/air-control.md`): aplica aceleração horizontal no ar (exceto se `roll_jump` estiver ativo), recentraliza `Distance_from_top` e aplica arrasto do ar.
3. `Player_LevelBound` (`sonic3k.asm:23204@73de97c`).
4. `MoveSprite_TestGravity` (`sonic3k.asm:36108@73de97c`; `MoveSprite` em `s3.asm:20153@73de97c`, especificado em `docs/specs/player/move-sprite.md`): integra `player_x_vel` e `player_y_vel` (pré-gravidade) na posição e soma `+$38` (56) a `player_y_vel`.
5. **Ajuste de gravidade subaquática:** se o bit `underwater` (bit 6 de `player_status`) estiver ativo, subtrai `$28` (40) de `player_y_vel` em 16 bits (`sonic3k.asm:22390-22392@73de97c`, `:22447-22449@73de97c`). Combinado com o `+$38` de `MoveSprite_TestGravity`, o incremento líquido de `player_y_vel` debaixo d'água é `$38 - $28 = $10` (+16 subpixels/quadro²).
6. `Player_JumpAngle` (`sonic3k.asm:24000@73de97c`, especificado em `docs/specs/player/air-control.md`): aproxima `player_angle` de `0` em passos de `2` por quadro.
7. `SonicKnux_DoLevelCollision` (`sonic3k.asm:24027@73de97c`): executa a colisão aérea com piso, teto e paredes e aterrissa (limpando `in_air`, `rolling`, `roll_jump` e `player_jumping`) se tocar o chão.

*(Nota sobre Tails: `Tails_MdAir` em `sonic3k.asm:28135-28166@73de97c` difere de `Tails_MdJump` em `:28196-28206@73de97c` apenas quando `player_double_jump_flag != 0`, caso em que `Tails_MdAir` desvia para a rotina de voo/nado `Tails_Test_Scream` em `:28169@73de97c` em vez de `Tails_JumpHeight`.)*

## Casos de borda

- **Pulo não move o jogador no quadro em que é acionado:** como `Sonic_Jump` remove o endereço de retorno da pilha (`sonic3k.asm:23365@73de97c`), no quadro exato em que o botão de pulo é pressionado no chão, nem `Sonic_Move`, nem `MoveSprite_TestGravity2`, nem `MoveSprite_TestGravity` rodam. O jogador entra no estado aéreo (`in_air = 1`, `rolling = 1`, `player_jumping = 1`), recebe o impulso em `player_x_vel` / `player_y_vel` e o deslocamento de raio em `player_y_pos`, e só no quadro seguinte entra em `Sonic_MdJump`.
- **Mudança para rolagem no chão (`SonicKnux_Roll`) acontece antes de `MoveSprite_TestGravity2` no mesmo quadro:** quando o jogador coloca para baixo em velocidade no chão durante `Sonic_MdNormal`, `SonicKnux_Roll` ativa o bit `rolling` no passo 5, mas o restante do quadro ainda termina dentro de `Sonic_MdNormal` (passos 6 a 9); só no quadro seguinte o despacho seleciona `Sonic_MdRoll`.
- **Gravidade debaixo d'água usa a velocidade antes do desconto para mover no quadro corrente:** como `MoveSprite_TestGravity` roda no passo 4 e a subtração de `$28` roda no passo 5, o deslocamento de `player_y_pos` no quadro $t$ usa o `player_y_vel` final do quadro $t-1$ (que já teve `+$38 - $28 = +$10` acumulado nos quadros anteriores).

## Vetores de teste

| ID | Entrada inicial | Quadro executado | Saída esperada | O que verifica |
|----|-----------------|------------------|----------------|----------------|
| MD-1 | `player_status = $00` (`in_air = 0`, `rolling = 0`), chão plano (`player_angle = 0`), sem botões pressionados, `ground_vel = 0` | Despacho de `Sonic_Modes` | Índice `0` (`Sonic_MdNormal`); `player_x_pos` e `player_y_pos` inalterados, `in_air = 0` | Seleção de `Sonic_MdNormal` quando `player_status & $06 == 0`. |
| MD-2 | `player_status = $00`, chão plano (`player_angle = 0`), `x_pos = $01000000`, `y_pos = $02000000` (Sonic, `default_y_radius = 19`), `ground_vel = $0200`, `ctrl_1_pressed_logical = $70` (pulo) | Execução de `Sonic_MdNormal` | `Sonic_Jump` dispara e encerra `Sonic_MdNormal` no passo 2: `player_status = $06` (`in_air = 1`, `rolling = 1`), `player_jumping = 1`, `player_x_vel = $0200`, `player_y_vel = $F980` (-1664), `player_x_pos = $01000000` (não somou `x_vel` neste quadro!), `player_y_pos = $02050000` (`+5` pixels pelo raio) | Saída antecipada de `Sonic_MdNormal` ao pular: `MoveSprite_TestGravity2` não roda no quadro do pulo. |
| MD-3 | Estado resultante de MD-2 (`player_status = $06`, `player_jumping = 1`, `x_vel = $0200`, `y_vel = $F980`), `ctrl_1_held_logical = $70`, fora d'água | Quadro seguinte (`Sonic_MdJump`) | `Sonic_JumpHeight` mantém `y_vel = $F980`; `Sonic_ChgJumpDir` aplica arrasto ou aceleração; `MoveSprite_TestGravity` avança `x_pos` em `+$020000` e `y_pos` em `-$068000` e atualiza `y_vel` para `$F9B8` (-1608) | Primeiro quadro após o pulo entra em `Sonic_MdJump` (índice `6`) e integra a velocidade com gravidade `+$38`. |
| MD-4 | `player_status = $46` (`underwater = 1`, `in_air = 1`, `rolling = 1`), `player_jumping = 1`, `x_pos = $01000000`, `y_pos = $02000000`, `x_vel = 0`, `y_vel = $FC80` (-896), `ctrl_1_held_logical = $70` | Execução de `Sonic_MdJump` (passos 1 a 5) | `MoveSprite_TestGravity` move `y_pos` para `$01FC8000` e soma `+$38` a `y_vel` (`$FCB8`); o passo 5 subtrai `$28`, deixando `player_y_vel = $FC90` (-880) | Gravidade líquida subaquática de `+$10` (+16 subpixels/quadro²) em `Sonic_MdAir` / `Sonic_MdJump`. |

## Replay de verificação

Pendente da ROM do usuário (W4). Situação de jogo: Ato 1 da Angel Island — correr no chão (`Sonic_MdNormal`),
colocar para baixo na descida (`Sonic_MdRoll`), pular (`Sonic_MdJump`) e cair de uma borda sem pular
(`Sonic_MdAir`), além de pular na piscina do Ato 1 para exercitar o desconto subaquático de `$28`.
