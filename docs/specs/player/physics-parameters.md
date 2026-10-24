# Jogador: parâmetros da física, origem e valores exatos

| Campo | Valor |
|-------|-------|
| Responde | Q4 de `docs/platform/CONTENT_SCHEMAS.md` (Engenheiro de Plataforma Web, ADR-0024) e D3 (e) (`docs/KICKOFF.md:172`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 |
| Autor e data | Analista de Disassembly, 2026-10-17 |
| Jogo | S3&K (`sonic3k.asm`, configuração da ROM original) e Sonic 3 (`s3.asm`); `docs/specs/SOURCES.md`, seção 2 |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Mapear todas as grandezas da física do jogador (em RAM, constantes fixas nas rotinas e valores
derivados), com a origem e os valores exatos em ponto fixo 8.8 (subpixels por quadro ou por quadro ao
quadrado), por personagem e por estado, servindo de referência consolidada para o esquema
`character@1` e para as especificações comportamentais de `docs/specs/player/`.

## Como o jogo organiza os parâmetros

- Cada personagem tem uma cópia própria das rotinas de física: rotinas de Sonic, de Tails e de
  Knuckles, chamadas pela tabela de modos de cada um (`sonic3k.asm:22064@73de97c`,
  `:26311@73de97c` e `:30509@73de97c`; `s3.asm:19995@73de97c` e `:24554@73de97c`).
- Três parâmetros de velocidade horizontal moram em RAM: `max_speed` (`$FFF760`, 16 bits com sinal),
  `acceleration` (`$FFF762`, 16 bits com sinal) e `deceleration` (`$FFF764`, 16 bits com sinal), com
  um segundo trio (`max_speed_p2` em `$KVFEC0`, `acceleration_p2` em `$FFFEC2`, `deceleration_p2` em
  `$FFFEC4`) para o jogador 2 (`docs/specs/RAM_MAP.md`, seções 1 e 2). Nota: os endereços do jogador 2
  são `$FFFEC0`, `$FFFEC2` e `$FFFEC4` (`sonic3k.constants.asm:890-892@73de97c`). O objeto do
  personagem carrega o ponteiro para o trio do seu jogador (`sonic3k.asm:21892@73de97c` e
  `:22464-22466@73de97c`).
- Os demais parâmetros são constantes embutidas nas rotinas (às vezes selecionadas por flags de estado
  como `underwater` no bit 6 de `player_status`, `super_sonic_knux_flag`, `super_tails_flag` ou
  `reverse_gravity_flag`) ou derivados diretamente do trio em RAM por deslocamento aritmético.

## Origem e relação dos parâmetros

| Parâmetro | Origem | Por personagem | Por estado | Onde é gravado ou lido | Especificação da rotina |
|-----------|--------|----------------|------------|------------------------|-------------------------|
| velocidade máxima (`max_speed`) | variável em RAM (`$FFF760`) | igual fora do super; no super Sonic difere de Tails e Knuckles | muda com tênis, água e super/hyper | criação (`sonic3k.asm:21950@73de97c`, `:26153@73de97c`, `:30401@73de97c`); tênis (`:22115-22122@73de97c`, `:26360-26367@73de97c`, `:30558-30565@73de97c`, `:40855-40876@73de97c`); água (`:22261-22296@73de97c`, `:27482-27518@73de97c`, `:30603-30635@73de97c`); super (`:23542-23544@73de97c`, `:23663-23665@73de97c`) | `docs/specs/player/move.md`, `docs/specs/player/air-control.md` |
| aceleração (`acceleration`) | variável em RAM (`$FFF762`) | idem | idem | mesmos pontos de `max_speed` | `docs/specs/player/move.md`, `docs/specs/player/air-control.md` |
| desaceleração (`deceleration`) | variável em RAM (`$FFF764`) | idem | idem | mesmos pontos de `max_speed` | `docs/specs/player/move.md` |
| atrito no chão (sem direção apertada) | derivado: igual a `acceleration` | segue o trio | no super de Sonic/Knuckles, usa constante fixa | `sonic3k.asm:22708-22720@73de97c`, `:27955-27962@73de97c`, `:31978-31990@73de97c` | `docs/specs/player/move.md` |
| velocidade máxima rolando | derivado: dobro de `max_speed` | segue o trio | segue o trio | `sonic3k.asm:22960-22961@73de97c`, `:28210-28211@73de97c`, `:32238-32239@73de97c` | `docs/specs/player/move.md` |
| atrito rolando | derivado: metade de `acceleration` | segue o trio | no super de Sonic/Knuckles, usa constante fixa | `sonic3k.asm:22962-22966@73de97c`, `:28212-28213@73de97c`, `:32240-32244@73de97c` | `docs/specs/player/move.md` |
| desaceleração rolando (lado oposto) | constante na rotina | igual nos três | não muda | `sonic3k.asm:22969@73de97c`, `:28216@73de97c`, `:32247@73de97c` | `docs/specs/player/move.md` |
| limiar para iniciar ou manter rolagem | constante na rotina | igual nos três | difere entre `sonic3k.asm` e `s3.asm` ao desenrolar | `sonic3k.asm:23012@73de97c`, `:23092@73de97c`, `:28259@73de97c`, `:28336@73de97c`, `:32290@73de97c`, `:32369@73de97c`; `s3.asm:20728@73de97c` | `docs/specs/player/move.md` |
| velocidade mínima em túnel de rolagem forçada | constante na rotina | igual nos três | não muda | `sonic3k.asm:23033@73de97c`, `:28283@73de97c`, `:32311@73de97c` | `docs/specs/player/move.md` |
| teto de projeção horizontal na rolagem | constante na rotina | igual nos três | não muda | `sonic3k.asm:23045-23053@73de97c`, `:28295-28303@73de97c`, `:32323-32331@73de97c` | `docs/specs/player/move.md` |
| aceleração no ar | derivado: dobro de `acceleration` | segue o trio | desativada se o bit `roll_jump` estiver ativo | `sonic3k.asm:23125-23127@73de97c`, `:28372-28374@73de97c`, `:32400-32402@73de97c` | `docs/specs/player/air-control.md` |
| arrasto do ar | constante na rotina | igual nos três | aplicado só na faixa de subida rápida | `sonic3k.asm:23170-23196@73de97c`, `:28414-28440@73de97c`, `:32442-32468@73de97c` | `docs/specs/player/air-control.md` |
| gravidade | constante na rotina de movimento | igual nos três | debaixo d'água desconta constante após mover; `reverse_gravity_flag` inverte deslocamento Y | `sonic3k.asm:36078@73de97c`, `:36115@73de97c`, `:22390-22392@73de97c`, `:22447-22449@73de97c` | `docs/specs/player/move-sprite.md`, `docs/specs/player/modes.md` |
| impulso do pulo | constante na rotina | Knuckles menor que Sonic e Tails | variante menor na água; variante maior no Super Sonic | `sonic3k.asm:23342-23350@73de97c`, `:28578-28581@73de97c`, `:32494-32497@73de97c` | `docs/specs/player/jump.md` |
| limite de subida ao soltar o pulo | constante na rotina | igual nos três | variante menor na água | `sonic3k.asm:23404-23407@73de97c`, `:28635-28638@73de97c`, `:32551-32554@73de97c` | `docs/specs/player/jump.md` |
| teto de velocidade de subida fora do pulo | constante na rotina | igual nos três | ignorado se `player_spin_dash_flag` for diferente de zero | `sonic3k.asm:23421-23425@73de97c`, `:28655-28657@73de97c`, `:32571-32573@73de97c` | `docs/specs/player/jump.md` |
| fator de rampa andando | constante na rotina | rotina compartilhada | não muda | `sonic3k.asm:23861-23898@73de97c` | `docs/specs/player/slope-resist.md` |
| fator de rampa rolando | constante na rotina | rotina compartilhada | reduzido a um quarto quando contra o movimento | `sonic3k.asm:23907-23937@73de97c` | `docs/specs/player/slope-resist.md` |
| descolamento de parede e teto | constante na rotina | rotina compartilhada | depende de `player_stick_to_convex` e faixa de ângulo | `sonic3k.asm:23947-23990@73de97c` | `docs/specs/player/slope-resist.md` |
| velocidades de disparo do spin dash | tabela de 9 níveis na rotina | igual nos três em estado normal; tabela maior no super/hyper | indexada pelo byte alto de `player_spin_dash_counter` | `sonic3k.asm:23773-23792@73de97c`, `:28890-28909@73de97c`, `:32699-32718@73de97c` | seção "Valores exatos" abaixo |

## Valores exatos e citações (`@73de97c`)

Todas as velocidades estão em subpixels por quadro (1 pixel por quadro equivale a 256 subpixels por
quadro, ou `$100`) e todas as acelerações em subpixels por quadro ao quadrado.

### 1. Trio em RAM (`max_speed`, `acceleration`, `deceleration`)

- **Estado normal fora d'água (Sonic, Tails e Knuckles):**
  - `max_speed`: `$600` (1536 subpixels/quadro, ou 6,0 pixels/quadro; `sonic3k.asm:21950@73de97c`, `:26153@73de97c`, `:30401@73de97c`; `s3.asm:19893@73de97c`, `:24405@73de97c`).
  - `acceleration`: `$C` (12 subpixels/quadro², ou 0,046875 pixel/quadro²; `sonic3k.asm:21951@73de97c`, `:26154@73de97c`, `:30402@73de97c`).
  - `deceleration`: `$80` (128 subpixels/quadro², ou 0,5 pixel/quadro²; `sonic3k.asm:21952@73de97c`, `:26155@73de97c`, `:30403@73de97c`).
- **Estado normal debaixo d'água (Sonic, Tails e Knuckles):**
  - `max_speed`: `$300` (768 subpixels/quadro, ou 3,0 pixels/quadro; `sonic3k.asm:22261@73de97c`, `:27482@73de97c`, `:30603@73de97c`).
  - `acceleration`: `6` (6 subpixels/quadro², ou 0,0234375 pixel/quadro²; `sonic3k.asm:22262@73de97c`, `:27483@73de97c`, `:30604@73de97c`).
  - `deceleration`: `$40` (64 subpixels/quadro², ou 0,25 pixel/quadro²; `sonic3k.asm:22263@73de97c`, `:27484@73de97c`, `:30605@73de97c`).
- **Com tênis de velocidade (`speed_shoes` ativo no bit 2 de `player_status_secondary`):**
  - `max_speed`: `$C00` (3072 subpixels/quadro, ou 12,0 pixels/quadro; `sonic3k.asm:40864@73de97c`).
  - `acceleration`: `$18` (24 subpixels/quadro², ou 0,09375 pixel/quadro²; `sonic3k.asm:40865@73de97c`).
  - `deceleration`: `$80` (128 subpixels/quadro², ou 0,5 pixel/quadro²; `sonic3k.asm:40866@73de97c`).
  - Contador inicial em `player_speed_shoes_timer`: `150` unidades de 8 quadros (1200 quadros a 60 Hz; `sonic3k.asm:40858@73de97c` e decremento a cada 8 quadros em `:22106-22111@73de97c`).
- **Super Sonic / Hyper Sonic fora d'água (`super_sonic_knux_flag` diferente de zero no objeto do Sonic):**
  - `max_speed`: `$A00` (2560 subpixels/quadro, ou 10,0 pixels/quadro; `sonic3k.asm:22120@73de97c`, `:22294@73de97c`, `:23542@73de97c`).
  - `acceleration`: `$30` (48 subpixels/quadro², ou 0,1875 pixel/quadro²; `sonic3k.asm:22121@73de97c`, `:22295@73de97c`, `:23543@73de97c`).
  - `deceleration`: `$100` (256 subpixels/quadro², ou 1,0 pixel/quadro²; `sonic3k.asm:22122@73de97c`, `:22296@73de97c`, `:23544@73de97c`).
- **Super Sonic / Hyper Sonic debaixo d'água:**
  - `max_speed`: `$500` (1280 subpixels/quadro, ou 5,0 pixels/quadro; `sonic3k.asm:22266@73de97c`).
  - `acceleration`: `$18` (24 subpixels/quadro², ou 0,09375 pixel/quadro²; `sonic3k.asm:22267@73de97c`).
  - `deceleration`: `$80` (128 subpixels/quadro², ou 0,5 pixel/quadro²; `sonic3k.asm:22268@73de97c`).
- **Super Tails (`super_tails_flag` diferente de zero) e Super/Hyper Knuckles (`super_sonic_knux_flag` diferente de zero no objeto do Knuckles) fora d'água:**
  - `max_speed`: `$800` (2048 subpixels/quadro, ou 8,0 pixels/quadro; `sonic3k.asm:26365@73de97c`, `:27516@73de97c`, `:30563@73de97c`, `:30633@73de97c`).
  - `acceleration`: `$18` (24 subpixels/quadro², ou 0,09375 pixel/quadro²; `sonic3k.asm:26366@73de97c`, `:27517@73de97c`, `:30564@73de97c`, `:30634@73de97c`).
  - `deceleration`: `$C0` (192 subpixels/quadro², ou 0,75 pixel/quadro²; `sonic3k.asm:26367@73de97c`, `:27518@73de97c`, `:30565@73de97c`, `:30635@73de97c`).
- **Super Tails e Super/Hyper Knuckles debaixo d'água:**
  - `max_speed`: `$400` (1024 subpixels/quadro, ou 4,0 pixels/quadro; `sonic3k.asm:27485@73de97c`, `:30606@73de97c`).
  - `acceleration`: `$C` (12 subpixels/quadro², ou 0,046875 pixel/quadro²; `sonic3k.asm:27486@73de97c`, `:30607@73de97c`).
  - `deceleration`: `$60` (96 subpixels/quadro², ou 0,375 pixel/quadro²; `sonic3k.asm:27487@73de97c`, `:30608@73de97c`).

### 2. Raios de colisão e ajuste de postura

- **Sonic e Knuckles em pé (`player_default_y_radius` e `player_default_x_radius`):**
  - Raio vertical padrão: `$13` (19 pixels; `sonic3k.asm:21912@73de97c`, `:30370@73de97c`).
  - Raio horizontal padrão: `9` (9 pixels; `sonic3k.asm:21913@73de97c`, `:30371@73de97c`).
- **Tails em pé (`player_default_y_radius` e `player_default_x_radius`):**
  - Raio vertical padrão: `$F` (15 pixels; `sonic3k.asm:26115@73de97c`).
  - Raio horizontal padrão: `9` (9 pixels; `sonic3k.asm:26116@73de97c`).
- **Qualquer personagem rolando ou pulando (`player_y_radius` e `player_x_radius`):**
  - Raio vertical rolando: `$E` (14 pixels; `sonic3k.asm:23104@73de97c`, `:23377@73de97c`, `:28348@73de97c`, `:32381@73de97c`).
  - Raio horizontal rolando: `7` (7 pixels; `sonic3k.asm:23105@73de97c`, `:23378@73de97c`, `:28349@73de97c`, `:32382@73de97c`).
  - Deslocamento vertical de posição ao entrar em rolagem ou pulo: `+5` pixels para Sonic e Knuckles (`19 - 14`), ou `+1` pixel para Tails (`15 - 14`), com sinal invertido quando `reverse_gravity_flag` é diferente de zero (`sonic3k.asm:23107-23117@73de97c`, `:23383-23394@73de97c`, `:28351-28361@73de97c`).

### 3. Constantes de movimento no chão, rolagem, rampa, pulo e ar

- **Atrito no chão no estado super (`super_sonic_knux_flag` diferente de zero):** `$C` (12 subpixels/quadro²; `sonic3k.asm:22711@73de97c`, `:31981@73de97c`; nota: `Tails_Move` em `:27955@73de97c` não faz essa troca e mantém `acceleration`).
- **Velocidade residual ao cruzar zero na desaceleração andando:** `$80` (128 subpixels/quadro para a direita, ou `-$80` = -128 subpixels/quadro para a esquerda; `sonic3k.asm:22853@73de97c`, `:22910@73de97c`).
- **Limiar de velocidade para animação e som de derrapagem (`skid`):** `$400` (1024 subpixels/quadro, ou `-$400` = -1024 subpixels/quadro; `sonic3k.asm:22872@73de97c`, `:22938@73de97c`).
- **Atrito rolando no estado super (`super_sonic_knux_flag` diferente de zero):** `6` (6 subpixels/quadro²; `sonic3k.asm:22966@73de97c`, `:32244@73de97c`; nota: `Tails_RollSpeed` em `:28212@73de97c` usa `acceleration >> 1`).
- **Desaceleração rolando ao segurar o lado oposto:** `$20` (32 subpixels/quadro², nos três personagens; `sonic3k.asm:22969@73de97c`, `:28216@73de97c`, `:32247@73de97c`).
- **Limiar de velocidade para iniciar rolagem manual (`SonicKnux_Roll` / `Tails_Roll`):** `$100` (256 subpixels/quadro em módulo; no S3&K e no S3, `sonic3k.asm:23092@73de97c`, `:28336@73de97c`, `:32369@73de97c`).
- **Limiar de velocidade para continuar rolando (`Sonic_RollSpeed` / `Tails_RollSpeed` / `Knux_RollSpeed`):** `$80` (128 subpixels/quadro em módulo no S3&K, `sonic3k.asm:23012@73de97c`, `:28259@73de97c`, `:32290@73de97c`; no Sonic 3 sozinho desenrola apenas quando `player_ground_vel` chega a `0`, `s3.asm:20728@73de97c` e `:25095@73de97c`).
- **Velocidade mínima em rolagem forçada (`player_spin_dash_flag` negativo):** `$400` (1024 subpixels/quadro; `sonic3k.asm:23033@73de97c`, `:28283@73de97c`, `:32311@73de97c`).
- **Teto de velocidade horizontal projetada na rolagem (`player_x_vel`):** `-$1000` a `+$1000` (-4096 a +4096 subpixels/quadro, ou -16,0 a +16,0 pixels/quadro; `sonic3k.asm:23045-23053@73de97c`).
- **Fator de rampa andando (`Player_SlopeResist`):** multiplicador `$20` (32, equivalente a `sin(player_angle) * 32 >> 8` subpixels/quadro²; `sonic3k.asm:23867@73de97c`).
- **Limiar mínimo de rampa andando quando parado (`player_ground_vel == 0`):** `$D` (13 subpixels/quadro em módulo; `sonic3k.asm:23892@73de97c`).
- **Fator de rampa rolando (`Player_RollRepel`):** multiplicador `$50` (80, equivalente a `sin(player_angle) * 80 >> 8` subpixels/quadro² a favor da descida, e dividido aritmético por 4 quando contra o movimento; `sonic3k.asm:23913@73de97c`, `:23920@73de97c`, `:23929@73de97c`).
- **Limiar de velocidade para não descolar de parede/teto (`Player_SlopeRepel`):** `$280` (640 subpixels/quadro, ou 2,5 pixels/quadro em módulo; `sonic3k.asm:23969@73de97c`).
- **Trava de controle ao descolar de parede/teto (`player_move_lock`):** `$1E` (30 quadros; `sonic3k.asm:23978@73de97c`).
- **Gravidade padrão (`MoveSprite` / `MoveSprite_TestGravity`):** `$38` (56 subpixels/quadro², ou 0,21875 pixel/quadro²; `sonic3k.asm:36078@73de97c`, `:36115@73de97c`).
- **Redução de gravidade debaixo d'água (`Sonic_MdAir` / `Sonic_MdJump`):** `-$28` (-40 subpixels/quadro², resultando em gravidade líquida de `$10` = 16 subpixels/quadro²; `sonic3k.asm:22392@73de97c`, `:22449@73de97c`, `:28162@73de97c`, `:30750@73de97c`).
- **Impulso do pulo (`Sonic_Jump` / `Tails_Jump` / `Knux_Jump`):**
  - Sonic e Tails fora d'água (estado normal): `$680` (1664 subpixels/quadro, ou 6,5 pixels/quadro; `sonic3k.asm:23342@73de97c`, `:28578@73de97c`).
  - Super/Hyper Sonic fora d'água: `$800` (2048 subpixels/quadro, ou 8,0 pixels/quadro; `sonic3k.asm:23346@73de97c`).
  - Sonic e Tails debaixo d'água (inclusive Super Sonic): `$380` (896 subpixels/quadro, ou 3,5 pixels/quadro; `sonic3k.asm:23350@73de97c`, `:28581@73de97c`).
  - Knuckles fora d'água (normal e Super/Hyper): `$600` (1536 subpixels/quadro, ou 6,0 pixels/quadro; `sonic3k.asm:32494@73de97c`).
  - Knuckles debaixo d'água (normal e Super/Hyper): `$300` (768 subpixels/quadro, ou 3,0 pixels/quadro; `sonic3k.asm:32497@73de97c`).
- **Espaço livre mínimo acima da cabeça para pular:** `6` pixels (`sonic3k.asm:23340@73de97c`, `:28576@73de97c`, `:32492@73de97c`).
- **Limite de subida ao soltar o botão de pulo (`Sonic_JumpHeight` / `Tails_JumpHeight` / `Knux_JumpHeight`):**
  - Fora d'água (todos os personagens): `-$400` (-1024 subpixels/quadro, ou -4,0 pixels/quadro; `sonic3k.asm:23404@73de97c`, `:28635@73de97c`, `:32551@73de97c`).
  - Debaixo d'água (todos os personagens): `-$200` (-512 subpixels/quadro, ou -2,0 pixels/quadro; `sonic3k.asm:23407@73de97c`, `:28638@73de97c`, `:32554@73de97c`).
- **Teto de velocidade vertical de subida quando `player_jumping == 0` e `player_spin_dash_flag == 0`:** `-$FC0` (-4032 subpixels/quadro, ou -15,75 pixels/quadro; `sonic3k.asm:23424@73de97c`, `:28656@73de97c`, `:32572@73de97c`).
- **Faixa de `player_y_vel` para arrasto do ar (`Sonic_ChgJumpDir`):** de `-$400` (-1024 subpixels/quadro) inclusive até `-1` subpixel/quadro inclusive (`sonic3k.asm:23170-23171@73de97c`, `:28414-28415@73de97c`, `:32442-32443@73de97c`).
- **Fração do arrasto do ar:** deslocamento aritmético à direita de `5` bits (`player_x_vel >> 5`, equivalente a `1/32` de `player_x_vel`; `sonic3k.asm:23173@73de97c`).
- **Passo de retorno de `player_angle` para zero no ar (`Player_JumpAngle`):** `2` unidades angulares por quadro (`sonic3k.asm:24005@73de97c`, `:24014@73de97c`).

### 4. Velocidades de disparo do Spin Dash (`SonicKnux_Spindash` / `Tails_Spindash` / `Knux_Spindash`)

Ao soltar o direcional para baixo durante o spin dash, o byte alto de `player_spin_dash_counter`
(inteiro de 0 a 8, incrementado em `+2` por aperto de botão até o teto de `8` e decaído a cada quadro
subtraindo `player_spin_dash_counter >> 5`, `sonic3k.asm:23743-23764@73de97c`) seleciona uma das 9
velocidades de disparo para `player_ground_vel` (negada se `facing_left` estiver ativo):

- **Tabela normal (Sonic, Tails e Knuckles fora do super; `sonic3k.asm:23773-23781@73de97c`, `:28890-28898@73de97c`, `:32699-32707@73de97c`):**
  - Nível 0: `$800` (2048 subpixels/quadro, ou 8,0 pixels/quadro; `:23773@73de97c`).
  - Nível 1: `$880` (2176 subpixels/quadro, ou 8,5 pixels/quadro; `:23774@73de97c`).
  - Nível 2: `$900` (2304 subpixels/quadro, ou 9,0 pixels/quadro; `:23775@73de97c`).
  - Nível 3: `$980` (2432 subpixels/quadro, ou 9,5 pixels/quadro; `:23776@73de97c`).
  - Nível 4: `$A00` (2560 subpixels/quadro, ou 10,0 pixels/quadro; `:23777@73de97c`).
  - Nível 5: `$A80` (2688 subpixels/quadro, ou 10,5 pixels/quadro; `:23778@73de97c`).
  - Nível 6: `$B00` (2816 subpixels/quadro, ou 11,0 pixels/quadro; `:23779@73de97c`).
  - Nível 7: `$B80` (2944 subpixels/quadro, ou 11,5 pixels/quadro; `:23780@73de97c`).
  - Nível 8: `$C00` (3072 subpixels/quadro, ou 12,0 pixels/quadro; `:23781@73de97c`).
- **Tabela Super/Hyper (Sonic, Tails e Knuckles em estado super/hyper; `sonic3k.asm:23783-23791@73de97c`, `:28900-28908@73de97c`, `:32709-32717@73de97c`):**
  - Nível 0: `$B00` (2816 subpixels/quadro, ou 11,0 pixels/quadro; `:23783@73de97c`).
  - Nível 1: `$B80` (2944 subpixels/quadro, ou 11,5 pixels/quadro; `:23784@73de97c`).
  - Nível 2: `$C00` (3072 subpixels/quadro, ou 12,0 pixels/quadro; `:23785@73de97c`).
  - Nível 3: `$C80` (3200 subpixels/quadro, ou 12,5 pixels/quadro; `:23786@73de97c`).
  - Nível 4: `$D00` (3328 subpixels/quadro, ou 13,0 pixels/quadro; `:23787@73de97c`).
  - Nível 5: `$D80` (3456 subpixels/quadro, ou 13,5 pixels/quadro; `:23788@73de97c`).
  - Nível 6: `$E00` (3584 subpixels/quadro, ou 14,0 pixels/quadro; `:23789@73de97c`).
  - Nível 7: `$E80` (3712 subpixels/quadro, ou 14,5 pixels/quadro; `:23790@73de97c`).
  - Nível 8: `$F00` (3840 subpixels/quadro, ou 15,0 pixels/quadro; `:23791@73de97c`).

## Respostas às perguntas anteriores (resolvidas na leitura do D3 e)

1. **Rotinas de água de Tails e Knuckles (`Tails_Water`, `Knuckles_Water`):** No estado normal,
   gravam exatamente os mesmos valores do Sonic (`$300`, `6`, `$40` ao entrar na água; `$600`, `$C`,
   `$80` ao sair da água; `sonic3k.asm:27482-27514@73de97c` e `:30603-30631@73de97c`). No estado
   Super/Hyper, Tails e Knuckles usam um trio menor que o de Super Sonic: `$400`, `$C`, `$60` debaixo
   d'água (`:27485-27487@73de97c`, `:30606-30608@73de97c`) e `$800`, `$18`, `$C0` fora d'água
   (`:27516-27518@73de97c`, `:30633-30635@73de97c`), contra `$500`, `$18`, `$80` e `$A00`, `$30`,
   `$100` do Super Sonic.
2. **Cópias de Tails e Knuckles das rotinas de rolar e de controle no ar:** Usam exatamente as mesmas
   constantes numéricas de desaceleração rolando (`$20`), limiar de rolagem (`$100` para entrar, `$80`
   para manter no S3&K), velocidade mínima de túnel (`$400`), teto de projeção (`$1000`), aceleração
   no ar (`2 * acceleration`) e arrasto do ar (`player_x_vel >> 5` quando `-$400 <= player_y_vel < 0`),
   com a única diferença de que `Tails_Move` (`:27955@73de97c`) e `Tails_RollSpeed` (`:28212@73de97c`)
   não substituem o atrito por `$C` / `6` no estado super.

## Fontes

- Clone `skdisasm@73de97c` (`docs/specs/SOURCES.md`), lido em 2026-10-17:
  - `sonic3k.asm:21888-24020@73de97c` (Sonic e sub-rotinas `Player_`), `:26110-28915@73de97c` (Tails),
    `:30365-32725@73de97c` (Knuckles), `:36072-36142@73de97c` (`MoveSprite` e variantes),
    `:40855-40876@73de97c` (`Monitor_Give_SpeedShoes`).
  - `s3.asm:19850-21580@73de97c`, `:24400-25200@73de97c`, `:29564-29595@73de97c`.
  - `sonic3k.constants.asm:669-671@73de97c` e `:890-892@73de97c`.
