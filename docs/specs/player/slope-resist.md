# Resistência e descolamento de rampa: `Player_SlopeResist`, `Player_RollRepel`, `Player_SlopeRepel`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (e) (`docs/KICKOFF.md:172`, `docs/specs/INDEX.md:299`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 |
| Autor e data | Analista de Disassembly, 2026-10-17 |
| Subsistema | física do jogador (rampas, paredes e tetos) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Modelar o efeito da inclinação do terreno (`player_angle`) sobre o jogador no chão:
1. `Player_SlopeResist`: desacelera o jogador ao subir rampas e acelera ao descer rampas quando está andando em pé (`Sonic_MdNormal`).
2. `Player_RollRepel`: aplica a aceleração/desaceleração de rampa quando o jogador está rolando (`Sonic_MdRoll`), com força maior a favor da descida e quatro vezes menor na subida.
3. `Player_SlopeRepel`: faz o jogador perder aderência (ou travar o controle) ao andar devagar demais em paredes íngremes ou tetos, ao final de todos os modos no chão.

As três sub-rotinas são compartilhadas por Sonic, Tails e Knuckles.

## Fontes da disassembly

- `sonic3k.asm:23861-23898@73de97c` — `Player_SlopeResist` (`s3.asm:21433-21470@73de97c`).
- `sonic3k.asm:23907-23937@73de97c` — `Player_RollRepel` (`s3.asm:21479-21509@73de97c`).
- `sonic3k.asm:23947-23990@73de97c` — `Player_SlopeRepel` (`s3.asm:21519-21562@73de97c`).
- `sonic3k.asm:3436-3460@73de97c` — `GetSineCosine` (tabela trigonométrica em ponto fixo 8.8, de `-256` a `+256`).
- Data de acesso: 2026-10-17.

## Entradas

- `player_angle` (`$FFB026`, 8 bits sem sinal): ângulo atual do terreno (`$00` = chão plano, `$01`..`$3F` = rampa subindo à esquerda / descendo à direita na convenção do jogo onde seno positivo empurra `ground_vel` para a direita, `$40` = parede esquerda vertical, `$80` = teto, `$C0` = parede direita vertical).
- `player_ground_vel` (`$FFB01C`, 16 bits com sinal em ponto fixo 8.8): velocidade escalar ao longo da superfície em subpixels por quadro.
- `player_stick_to_convex` (`$FFB038`, 8 bits): lido por `Player_SlopeRepel` (`0` = normal; diferente de `0` = grudado em superfície convexa, nunca descola).
- `player_move_lock` (`$FFB032`, 16 bits sem sinal): contador de quadros de bloqueio de controle horizontal, lido e atualizado por `Player_SlopeRepel`.
- `player_status` (`$FFB02A`, 8 bits): lido e atualizado por `Player_SlopeRepel` (bit 1 `in_air`).

## Saídas e efeitos

- `Player_SlopeResist` e `Player_RollRepel`: atualizam `player_ground_vel` (`$FFB01C`, 16 bits com sinal).
- `Player_SlopeRepel`:
  - Se `player_move_lock` já for diferente de zero na entrada, decrementa `player_move_lock` em `1` e retorna (`sonic3k.asm:23973-23975@73de97c`).
  - Se a velocidade escalar estiver abaixo do limiar numa parede ou teto elegível, grava `player_move_lock = $1E` (30 quadros) e, dependendo do quadrante do ângulo, zera `player_ground_vel` ou ativa `in_air` (bit 1 de `player_status`) (`sonic3k.asm:23977-23988@73de97c`).

## Constantes

- Deslocamento angular para teste de teto em `Player_SlopeResist` e `Player_RollRepel`: `$60` (96 unidades angulares somadas em 8 bits sem sinal; `sonic3k.asm:23863@73de97c`, `:23909@73de97c`).
- Limiar de exclusão de teto após somar `$60`: `$C0` (192 unidades angulares sem sinal; valores `>= $C0` correspondem a `player_angle` no intervalo `[$60, $9F]`, isto é, teto; `sonic3k.asm:23864@73de97c`, `:23910@73de97c`).
- Multiplicador de rampa andando (`Player_SlopeResist`): `$20` (32; `sonic3k.asm:23867@73de97c`).
- Limiar mínimo de `delta` em `Player_SlopeResist` quando `player_ground_vel == 0`: `$D` (13 subpixels/quadro em valor absoluto; `sonic3k.asm:23892@73de97c`).
- Multiplicador de rampa rolando (`Player_RollRepel`): `$50` (80; `sonic3k.asm:23913@73de97c`).
- Deslocamento de redução de rampa rolando na subida (`Player_RollRepel`): `2` bits à direita com sinal (divisão aritmética por 4; `sonic3k.asm:23920@73de97c`, `:23929@73de97c`).
- Deslocamento angular para teste de parede/teto em `Player_SlopeRepel`: `$20` (32 unidades angulares somadas em 8 bits no S3&K, `sonic3k.asm:23956@73de97c`; nota: em `s3.asm:21528@73de97c` o código também soma `$20`).
- Máscara de quadrante em `Player_SlopeRepel`: `$C0` (isola os 2 bits altos de `(player_angle + $20) & $FF`; `sonic3k.asm:23957@73de97c`).
- Limiar de velocidade mínima para manter aderência em parede/teto (`Player_SlopeRepel`): `$280` (640 subpixels/quadro, ou 2,5 pixels/quadro; `sonic3k.asm:23969@73de97c`).
- Tempo de bloqueio de controle ao perder aderência (`player_move_lock`): `$1E` (30 quadros; `sonic3k.asm:23978@73de97c`).
- Limites angulares para continuar no chão (apenas zerando `player_ground_vel`) em vez de cair no ar em `Player_SlopeRepel`: `$30` (48) e `$D0` (208; `sonic3k.asm:23980-23984@73de97c`).

## Algoritmo

### 1. `Player_SlopeResist` (`sonic3k.asm:23861-23898@73de97c`)

1. Calcular `t = (player_angle + $60) & $FF` (soma modular em 8 bits sem sinal).
2. Se `t >= $C0` (ou seja, `player_angle` está entre `$60` e `$9F` inclusive, faixa do teto), retornar imediatamente sem alterar `player_ground_vel` (`sonic3k.asm:23862-23865@73de97c`).
3. Obter `sin = GetSineCosine(player_angle).sin` (inteiro de 16 bits com sinal no intervalo `[-256, +256]`).
4. Calcular `delta = (sin * $20) >> 8` (multiplicação de 16 bits com sinal por `32` seguida de deslocamento aritmético à direita de 8 bits; `sonic3k.asm:23866-23869@73de97c`).
5. Comparar `player_ground_vel` com `0` (`sonic3k.asm:23870-23872@73de97c`):
   - **Caso A (`player_ground_vel > 0`):** se `delta != 0`, somar `delta` a `player_ground_vel` (em 16 bits com sinal) e retornar (`sonic3k.asm:23873-23876@73de97c`).
   - **Caso B (`player_ground_vel < 0`):** somar `delta` a `player_ground_vel` (em 16 bits com sinal) e retornar (`sonic3k.asm:23880-23883@73de97c`).
   - **Caso C (`player_ground_vel == 0`):** calcular `|delta|` (valor absoluto de 16 bits). Se `|delta| >= $D` (13), somar `delta` a `player_ground_vel`; se `|delta| < $D` (rampa rasa, onde `|sin| < 104`), manter `player_ground_vel = 0` para que o jogador não escorregue sozinho parado em inclinações suaves (`sonic3k.asm:23888-23896@73de97c`).

### 2. `Player_RollRepel` (`sonic3k.asm:23907-23937@73de97c`)

1. Calcular `t = (player_angle + $60) & $FF`. Se `t >= $C0` (`player_angle` em `[$60, $9F]`), retornar imediatamente (`sonic3k.asm:23908-23911@73de97c`).
2. Obter `sin = GetSineCosine(player_angle).sin` e calcular `delta_full = (sin * $50) >> 8` (multiplicação com sinal por `80` e deslocamento aritmético à direita de 8 bits; `sonic3k.asm:23912-23915@73de97c`).
3. Verificar o sinal de `player_ground_vel` (`sonic3k.asm:23916-23917@73de97c`):
   - **Se `player_ground_vel >= 0`:**
     - Se `delta_full >= 0` (descendo para a direita), usar `delta = delta_full` (`sonic3k.asm:23918-23919@73de97c`).
     - Se `delta_full < 0` (subindo para a direita), usar `delta = delta_full >> 2` (deslocamento aritmético à direita de 2 bits, arredondando em direção a $-\infty$; `sonic3k.asm:23920@73de97c`).
     - Somar `delta` a `player_ground_vel` (`sonic3k.asm:23923@73de97c`).
   - **Se `player_ground_vel < 0`:**
     - Se `delta_full < 0` (descendo para a esquerda), usar `delta = delta_full` (`sonic3k.asm:23927-23928@73de97c`).
     - Se `delta_full >= 0` (subindo para a esquerda), usar `delta = delta_full >> 2` (deslocamento aritmético à direita de 2 bits; `sonic3k.asm:23929@73de97c`).
     - Somar `delta` a `player_ground_vel` (`sonic3k.asm:23932@73de97c`).

### 3. `Player_SlopeRepel` (`sonic3k.asm:23947-23990@73de97c`)

1. Se `player_stick_to_convex != 0`, retornar imediatamente (`sonic3k.asm:23948-23949@73de97c`).
2. Se `player_move_lock != 0`, subtrair `1` de `player_move_lock` (em 16 bits) e retornar imediatamente (`sonic3k.asm:23950-23951@73de97c` e `:23973-23975@73de97c`).
3. Calcular `q = (player_angle + $20) & $C0` (em 8 bits; `sonic3k.asm:23955-23957@73de97c`).
4. Se `q == 0` (ou seja, `player_angle` está no quadrante de piso normal: `$00`..`$1F` ou `$E0`..`$FF`), retornar imediatamente (`sonic3k.asm:23958@73de97c`).
5. Calcular `|player_ground_vel|` (valor absoluto de 16 bits de `player_ground_vel`). Se `|player_ground_vel| >= $280` (640), retornar imediatamente (`sonic3k.asm:23960-23970@73de97c`).
6. Caso contrário (`|player_ground_vel| < $280` fora do quadrante de chão):
   - Gravar `player_move_lock = $1E` (30) (`sonic3k.asm:23978@73de97c`).
   -Calcular `a_shift = (player_angle + $30) & $FF` (`sonic3k.asm:23979-23980@73de97c`):
     - Se `a_shift < $60` (isto é, `player_angle` está em `[$00, $2F]` ou `[$D0, $FF]` — inclinações entre $45^\circ$ e $67,5^\circ$, como `$20`..`$2F` ou `$D0`..`$DF`), o jogador **não** cai no ar: apenas zera `player_ground_vel = 0` (`sonic3k.asm:23981-23984@73de97c` e `:23990@73de97c`).
     - Se `a_shift >= $60` (isto é, `player_angle` está em `[$30, $CF]`, paredes íngremes e teto), o jogador descola da superfície: ativa o bit `in_air` (bit 1 de `player_status`), preservando `player_ground_vel` (`sonic3k.asm:23981-23987@73de97c`).

## Casos de borda

- **Zona morta em `Player_SlopeResist` quando `player_ground_vel == 0`:** como `delta = (sin * 32) >> 8`, `|delta| >= 13` exige `|sin| >= 104` (ângulos a partir de `$11` = 17 no primeiro quadrante, ou `<= $EF` = 239 no quarto quadrante). Em qualquer rampa com `player_angle` entre `$01` e `$10` (ou `$F0` e `$FE`), o jogador parado (`player_ground_vel == 0`) permanece parado (`delta` é descartado), mas se já tiver `player_ground_vel = 1` ou `-1`, `delta` é aplicado integralmente (`sonic3k.asm:23870-23896@73de97c`).
- **Arredondamento assimétrico do deslocamento `>> 2` em `Player_RollRepel`:** na subida para a direita (`player_ground_vel >= 0` e `delta_full < 0`), `delta_full` é negativo e o deslocamento aritmético à direita `delta_full >> 2` arredonda em direção a $-\infty$ (por exemplo, `-15 >> 2 = -4`), enquanto na subida para a esquerda (`player_ground_vel < 0` e `delta_full > 0`), `delta_full` é positivo e `15 >> 2 = +3`.
- **Diferença entre `$20`..`$2F` (`$D0`..`$DF`) e `$30`..`$CF` em `Player_SlopeRepel`:** para ângulos entre `$20` e `$2F` (ou `$D0` e `$DF`), se `|player_ground_vel| < $280`, o jogador permanece no chão (`in_air = 0`), mas tem `player_ground_vel` zerado e `player_move_lock = 30`, fazendo com que `Player_SlopeResist` o puxe rampa abaixo nos quadros seguintes sem que o jogador possa acelerar contra a rampa durante 30 quadros (`sonic3k.asm:23978-23990@73de97c`).

## Vetores de teste

| ID | Rotina | Entrada | Saída esperada | O que verifica |
|----|--------|---------|----------------|----------------|
| SR-1 | `Player_SlopeResist` | `player_angle = $10` (`sin = $0062` = 98), `player_ground_vel = 0` | `delta = (98 * 32) >> 8 = 12` (`$0C < $0D`); `player_ground_vel = 0` | Rampa rasa com jogador parado (`|delta| = 12 < 13`): não começa a escorregar. |
| SR-2 | `Player_SlopeResist` | `player_angle = $11` (`sin = $0068` = 104), `player_ground_vel = 0` | `delta = (104 * 32) >> 8 = 13` (`$0D >= $0D`); `player_ground_vel = $000D` (+13) | Primeiro ângulo em que o jogador parado começa a escorregar sozinho (`|delta| == 13`). |
| SR-3 | `Player_SlopeResist` | `player_angle = $20` ($45^\circ$, `sin = $00B5` = 181), `player_ground_vel = $0200` (+512) | `delta = (181 * 32) >> 8 = 22` (`$16`); `player_ground_vel = $0216` (+534) | Movimento andando na rampa de $45^\circ$. |
| SR-4 | `Player_SlopeResist` | `player_angle = $80` (teto), `player_ground_vel = $0400` (+1024) | `(player_angle + $60) & $FF = $E0 >= $C0`; `player_ground_vel = $0400` (inalterado) | Exclusão da faixa de teto (`$60`..`$9F`). |
| SR-5 | `Player_RollRepel` | `player_angle = $E0` ($-45^\circ$, `sin = -$00B5` = -181), `player_ground_vel = $0200` (+512, subindo para a direita) | `delta_full = (-181 * 80) >> 8 = -57` (`$FFC7`); como `ground_vel >= 0` e `delta_full < 0`, `delta = -57 >> 2 = -15` (`$FFF1`); `player_ground_vel = $01F1` (+497) | Redução a 1/4 (com deslocamento aritmético) ao subir rampa rolando. |
| SR-6 | `Player_RollRepel` | `player_angle = $20` ($+45^\circ$, `sin = +181`), `player_ground_vel = $0200` (+512, descendo para a direita) | `delta_full = (181 * 80) >> 8 = +56` (`$0038`); `player_ground_vel = $0238` (+568) | Fator cheio de rampa rolando a favor da descida. |
| SR-7 | `Player_SlopeRepel` | `player_angle = $28` (40), `player_ground_vel = $0200` (+512 < 640), `player_move_lock = 0`, `player_stick_to_convex = 0`, `player_status = $00` | `player_move_lock = $001E` (30), `player_ground_vel = $0000`, `player_status = $00` (`in_air` continua 0) | Inclinação entre `$20` e `$2F` com velocidade baixa: trava controle por 30 quadros e zera `ground_vel` sem soltar no ar. |
| SR-8 | `Player_SlopeRepel` | `player_angle = $40` (64, parede vertical), `player_ground_vel = $027F` (+639 < 640), `player_move_lock = 0`, `player_stick_to_convex = 0`, `player_status = $00` | `player_move_lock = $001E` (30), `player_ground_vel = $027F` (preservado), `player_status = $02` (`in_air = 1`) | Parede ou teto (`$30`..`$CF`) com velocidade `< $280`: ativa `in_air` e trava controle por 30 quadros. |

## Replay de verificação

Pendente da ROM do usuário (W4). Situação de jogo: Ato 1 da Angel Island — parar na primeira ladeira de
grama, subir e descer a ladeira andando (`Player_SlopeResist`) e rolando (`Player_RollRepel`), e tentar
subir o loop do Ato 1 devagar para acionar `Player_SlopeRepel`.
