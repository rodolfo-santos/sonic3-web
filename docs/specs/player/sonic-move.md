# Movimento horizontal no chão: `Sonic_Move`, `Sonic_RollSpeed`, `SonicKnux_Roll`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (e) (`docs/KICKOFF.md:172`, `docs/specs/INDEX.md:296`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 |
| Autor e data | Analista de Disassembly, 2026-10-19 |
| Subsistema | física do jogador (movimento no chão e rolagem) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Especificar o comportamento da física de aceleração, desaceleração, atrito no solo, postura
(em pé, equilíbrio na borda, olhar para cima/baixo), rolagem manual e projetiva de velocidades
para o Sonic e demais personagens no chão. Abrange:
1. `Sonic_Move`: controle direcional horizontal, atrito no solo, projeção trigonométrica de
   `player_ground_vel` em `player_x_vel` e `player_y_vel`, e bloqueio por colisão com parede.
2. `Sonic_RollSpeed`: física do jogador durante o estado de rolagem (`Sonic_MdRoll`), incluindo
   atrito reduzido de rolagem, desaceleração voluntária com lado oposto e limite de velocidade.
3. `SonicKnux_Roll`: transição do estado em pé (`Sonic_MdNormal`) para rolagem quando o direcional
   para baixo é acionado em movimento.

## Fontes da disassembly

- `sonic3k.asm:22463-22953@73de97c` — `Sonic_Move` (com sub-rotinas internas de controle à esquerda e à direita em `:22822` e `:22893`).
- `sonic3k.asm:22959-23067@73de97c` — `Sonic_RollSpeed`.
- `sonic3k.asm:23073-23121@73de97c` — `SonicKnux_Roll`.
- `sonic3k.asm:27708-28317@73de97c` — equivalentes em Tails (`Tails_Move`, `Tails_RollSpeed`, `Tails_Roll`).
- `sonic3k.asm:31730-32345@73de97c` — equivalentes em Knuckles (`Knux_Move`, `Knux_RollSpeed`, `Knux_Roll`).
- `s3.asm:20220-20679@73de97c` — `Sonic_Move` no Sonic 3 sozinho.
- `s3.asm:20685-20778@73de97c` — `Sonic_RollSpeed` no Sonic 3 sozinho.
- `s3.asm:20784-20832@73de97c` — `SonicKnux_Roll` no Sonic 3 sozinho.
- Data de acesso: 2026-10-19.

## Entradas

- `ctrl_1_held_logical` (`$FFF602`, 8 bits): botões direcionais lógicos (bit 2 = esquerda, bit 3 = direita, bit 0 = cima, bit 1 = baixo).
- `player_ground_vel` (`$FFB01C`, 16 bits com sinal em ponto fixo 8.8): velocidade escalar tangencial no terreno.
- `player_angle` (`$FFB026`, 8 bits sem sinal): ângulo da superfície de rolamento (`$00` = chão plano, `$40` = parede vertical esquerda, `$80` = teto, `$C0` = parede vertical direita).
- `player_status` (`$FFB02A`, 8 bits): bit 0 (`facing_left`), bit 2 (`rolling`), bit 3 (`on_object`), bit 5 (`pushing`).
- `player_status_secondary` (`$FFB02B`, 8 bits): bit 7 = bloqueio de controle externo / escorregador.
- `player_move_lock` (`$FFB032`, 16 bits sem sinal): contador de quadros de bloqueio de aceleração manual.
- Trio de aceleração em RAM: `max_speed` (`$FFF760`, 16 bits), `acceleration` (`$FFF762`, 16 bits), `deceleration` (`$FFF764`, 16 bits) (definidos em `docs/specs/player/physics-parameters.md`).
- `super_sonic_knux_flag` (`$FFB02E` ou variável de estado super, 8 bits): indica estado Super/Hyper.
- `player_scroll_delay_counter` (`$FFB03E`, 16 bits): contador de tempo olhando para cima ou para baixo.
- `Distance_from_top` (`$FFEE2C`, 16 bits): centro vertical da câmera na tela (padrão `$60` = 96 pixels).

## Saídas e efeitos

- `player_ground_vel` (`$FFB01C`, 16 bits com sinal): atualizado por aceleração, desaceleração, atrito ou parada em parede.
- `player_x_vel` (`$FFB018`, 16 bits com sinal): calculado pela projeção `(player_ground_vel * cos(player_angle)) >> 8`.
- `player_y_vel` (`$FFB01A`, 16 bits com sinal): calculado pela projeção `(player_ground_vel * sin(player_angle)) >> 8`.
- `player_status` (`$FFB02A`, 8 bits):
  - Bit 0 (`facing_left`): atualizado ao acelerar para a esquerda (1) ou direita (0).
  - Bit 2 (`rolling`): ativado por `SonicKnux_Roll`, desativado ao desenrolar em `Sonic_RollSpeed`.
  - Bit 5 (`pushing`): ativado ao colidir lateralmente contra parede em movimento, limpo ao afastar ou parar.
- `player_anim` (`$FFB020`, 8 bits): seleciona animação (0 = correr/andar, 2 = rolar, 4 = derrapar, 5 = parado, 6/$C = equilíbrio, 7 = olhar para cima, 8 = olhar para baixo).
- `player_scroll_delay_counter` e `Distance_from_top`: deslocamento da câmera ao olhar para cima/baixo por 120 quadros.
- Dimensões do jogador (`player_y_radius`, `player_x_radius` e deslocamento de `player_y_pos`): atualizadas ao entrar ou sair de rolagem.

## Constantes

- Velocidade residual ao inverter sentido na desaceleração: `$80` (128 subpixels/quadro, ou `-$80` = -128; `sonic3k.asm:22853@73de97c`, `:22910@73de97c`).
- Limiar de velocidade para derrapagem (`skid`): `$400` (1024 subpixels/quadro, ou 4,0 pixels/quadro; `sonic3k.asm:22872@73de97c`, `:22938@73de97c`).
- Desaceleração voluntária rolando com lado oposto: `$20` (32 subpixels/quadro²; `sonic3k.asm:22969@73de97c`, `:28216@73de97c`, `:32247@73de97c`).
- Atrito no solo no estado Super (Sonic e Knuckles): `$0C` (12 subpixels/quadro²; `sonic3k.asm:22711@73de97c`, `:31981@73de97c`).
- Atrito de rolagem no estado Super (Sonic e Knuckles): `6` (6 subpixels/quadro²; `sonic3k.asm:22966@73de97c`, `:32244@73de97c`).
- Limiar de velocidade para manter rolagem:
  - No S3&K: `$80` (128 subpixels/quadro em valor absoluto; `sonic3k.asm:23012@73de97c`, `:28259@73de97c`, `:32290@73de97c`).
  - No Sonic 3 sozinho: `0` (desenrola apenas se `player_ground_vel == 0`; `s3.asm:20728@73de97c`).
- Limiar de velocidade para iniciar rolagem manual (`SonicKnux_Roll`): `$100` (256 subpixels/quadro em valor absoluto; `sonic3k.asm:23092@73de97c`, `:28336@73de97c`, `:32369@73de97c`).
- Velocidade mínima em túnel forçado (`player_spin_dash_flag < 0`): `$400` (1024 subpixels/quadro; `sonic3k.asm:23033@73de97c`, `:28283@73de97c`, `:32311@73de97c`).
- Limite máximo de velocidade horizontal projetada na rolagem (`player_x_vel`): `-$1000` a `+$1000` (-4096 a +4096 subpixels/quadro, ou -16,0 a +16,0 pixels/quadro; `sonic3k.asm:23045-23053@73de97c`).
- Tempo de espera para deslocar a câmera olhando para cima/baixo: `120` quadros (2 segundos a 60 Hz; `sonic3k.asm:22606@73de97c`, `:22684@73de97c`).
- Limite superior de câmera olhando para cima: `8` pixels (`sonic3k.asm:22616@73de97c`).
- Limites de `Distance_from_top`: mínimo `8` ao agachar (`sonic3k.asm:22660@73de97c`) e máximo `$C8` (200 pixels) ao olhar para cima (`:22683@73de97c`); padrão `$60`.

## Algoritmo

### 1. `Sonic_Move` (`sonic3k.asm:22463-22953@73de97c`)

1. Carregar os parâmetros do trio da RAM: `max_speed`, `acceleration`, `deceleration` (`sonic3k.asm:22464-22466@73de97c`).
2. Se o bit 7 de `player_status_secondary` for 1 (jogador sob efeito de escorregador ou controle forçado) ou `player_move_lock != 0` (bloqueio temporário de rampa), saltar diretamente para a checagem de atrito e parada (passo 5) (`sonic3k.asm:22472-22478@73de97c`).
3. **Leitura dos controles horizontais:**
   - Se o direcional esquerdo estiver pressionado em `ctrl_1_held_logical` (bit 2 = 1):
     - Chamar manipulador esquerdo (`sonic3k.asm:22822-22886@73de97c`):
       - Se `player_ground_vel > 0` (movendo para a direita):
         - Subtrair `deceleration` de `player_ground_vel`.
         - Se a subtração cruzar zero (subtração com empréstimo / underflow), fixar `player_ground_vel = -$80` (-128 subpixels/quadro).
         - Se o terreno for plano (`(player_angle + $20) & $C0 == 0`) e a velocidade anterior antes do freio era `>= $400` (1024), acionar derrapagem: definir `player_anim = 4`, limpar `facing_left`, tocar som de derrapagem e emitir poeira.
       - Se `player_ground_vel <= 0` (já parado ou acelerando para a esquerda):
         - Definir `facing_left = 1` no bit 0 de `player_status`. Se antes estava olhando para a direita, limpar bit 5 (`pushing`) e definir `prev_anim = 1`.
         - Subtrair `acceleration` de `player_ground_vel`.
         - Clamping: se a velocidade antes da aceleração já era `<= -max_speed`, **não limitar** (preserva velocidades supersônicas obtidas por rampas ou spin dash); caso contrário, limitar para que `player_ground_vel` não seja menor que `-max_speed`.
         - Definir `player_anim = 0` (andar/correr).
   - Se o direcional direito estiver pressionado em `ctrl_1_held_logical` (bit 3 = 1):
     - Chamar manipulador direito (`sonic3k.asm:22893-22952@73de97c`):
       - Se `player_ground_vel < 0` (movendo para a esquerda):
         - Somar `deceleration` a `player_ground_vel`.
         - Se cruzar zero (transporte / overflow), fixar `player_ground_vel = +$80` (+128 subpixels/quadro).
         - Se o terreno for plano e a velocidade anterior era `<= -$400`, acionar derrapagem: `player_anim = 4`, ativar `facing_left`, som de derrapagem e poeira.
       - Se `player_ground_vel >= 0`:
         - Limpar `facing_left = 0` no bit 0 de `player_status`. Se antes estava para a esquerda, limpar `pushing` e `prev_anim = 1`.
         - Somar `acceleration` a `player_ground_vel`.
         - Clamping: se a velocidade antes da aceleração já era `>= max_speed`, **não limitar**; caso contrário, limitar ao teto `+max_speed`.
         - Definir `player_anim = 0`.
4. **Verificação de parada e postura quando nenhuma direção horizontal está pressionada:**
   - Se nem esquerda nem direita estiverem pressionadas:
     - Se `(player_angle + $20) & $C0 == 0` (terreno razoavelmente plano) e `player_ground_vel == 0`:
       - Limpar bit 5 (`pushing`).
       - Verificar equilíbrio em beirada de plataforma (`sonic3k.asm:22485-22592@73de97c`): se os sensores acusarem borda frontal sem chão, selecionar animação de equilíbrio para frente (6); se for borda traseira, selecionar equilíbrio para trás (`$C`).
       - Se não estiver equilibrando:
         - Se direcional para baixo estiver pressionado (`sonic3k.asm:22648-22664@73de97c`): definir animação 8 (agachar) e incrementar o contador `player_scroll_delay_counter` (8 bits, satura em 120). Enquanto o contador é menor que 120, `Distance_from_top` aproxima-se de `$60` (2 por quadro). Com o contador em 120, **decrementa** `Distance_from_top` em 2 por quadro até o mínimo de `8` (jogador sobe na tela; a câmera mostra o que está abaixo). Com gravidade invertida (`Reverse_gravity_flag != 0`) o sentido troca: incrementa até `$D8` (`:22666-22670`).
         - Senão, se direcional para cima estiver pressionado (`:22672-22693`): definir animação 7 (olhar para cima), mesmo contador. Com o contador em 120, **incrementa** `Distance_from_top` em 2 por quadro até o máximo de `$C8` (jogador desce na tela; a câmera mostra o que está acima). Com gravidade invertida, decrementa até `$18`.
         - Se nenhum direcional vertical estiver pressionado, ou se o jogador está em equilíbrio na beirada: zerar `player_scroll_delay_counter`, aproximar `Distance_from_top` de `$60` (passo de 2 por quadro) e definir animação 5 (em pé) (`:22695-22707`).
         - Tails (`sonic3k.asm:27898-27935@73de97c`, lê o controle do jogador 2 como "lógico") e Knuckles (`:31921-31970`) usam as mesmas regras, limites (`8`, `$C8`, `$D8`, `$18`) e atraso (120 quadros).
5. **Atrito no solo (quando nem esquerda nem direita estão pressionadas):**
   - Determinar `friction = acceleration` (ou fixo `$000C` se `super_sonic_knux_flag != 0`).
   - Se `player_ground_vel > 0`: subtrair `friction`; se o resultado for menor ou igual a zero, definir `player_ground_vel = 0`.
   - Se `player_ground_vel < 0`: somar `friction`; se o resultado for maior ou igual a zero, definir `player_ground_vel = 0`.
6. **Projeção trigonométrica de velocidade:**
   - Obter seno e cosseno de `player_angle` via tabela em ponto fixo 8.8 (`GetSineCosine`).
   - `player_x_vel = (player_ground_vel * cos(player_angle)) >> 8` (16 bits com sinal).
   - `player_y_vel = (player_ground_vel * sin(player_angle)) >> 8` (16 bits com sinal).
7. **Colisão lateral com parede (`sonic3k.asm:22747-22815@73de97c`):**
   - Se `player_ground_vel != 0`, calcular sensor de parede na direção do movimento (`player_angle + $40` se `player_ground_vel > 0`, `player_angle - $40` se `player_ground_vel < 0`).
   - Se a distância até a parede `dist < 0` (penetração na parede):
     - Corrigir a posição do jogador para fora da parede pelo valor de `dist`.
     - Zerar `player_ground_vel = 0`.
     - Recalcular `player_x_vel = 0` e `player_y_vel = 0`.
     - Se o jogador estiver olhando em direção à parede, ativar o bit 5 (`pushing`) de `player_status` e definir animação de empurrar.

### 2. `SonicKnux_Roll` (`sonic3k.asm:23073-23121@73de97c`)

1. Se o botão para baixo estiver pressionado em `ctrl_1_held_logical` (bit 1 = 1):
   - Se `|player_ground_vel| >= $100` (256 subpixels/quadro, ou 1,0 pixel/quadro):
     - Ativar bit 2 (`rolling`) em `player_status`.
     - Reduzir raios de colisão: `player_y_radius = $E` (14 pixels), `player_x_radius = 7` pixels.
     - Ajustar `player_y_pos` somando `+(default_y_radius - 14)` (soma 5 pixels no Sonic/Knuckles, 1 pixel no Tails; sinal invertido se `reverse_gravity_flag != 0`).
     - Definir animação de rolagem (`player_anim = 2`).
     - Tocar som de rolagem `sfx_Roll`.

### 3. `Sonic_RollSpeed` (`sonic3k.asm:22959-23067@73de97c`)

1. Determinar o atrito de rolagem:
   - Se `super_sonic_knux_flag != 0`: `roll_friction = 6` subpixels/quadro².
   - Caso contrário: `roll_friction = acceleration >> 1` (metade da aceleração em RAM).
2. Se `ctrl_1_held_logical` estiver pressionando o sentido oposto ao movimento:
   - Se `player_ground_vel > 0` e pressionando esquerda: subtrair desaceleração de rolagem `$20` (32) de `player_ground_vel`.
   - Se `player_ground_vel < 0` e pressionando direita: somar desaceleração de rolagem `$20` (32) a `player_ground_vel`.
3. Aplicar atrito de rolagem:
   - Se `player_ground_vel > 0`: subtrair `roll_friction`; se underflow, zera.
   - Se `player_ground_vel < 0`: somar `roll_friction`; se overflow, zera.
4. **Verificação de desenrolar:**
   - No S3&K: se `|player_ground_vel| < $80` (128 subpixels/quadro) e não estiver em túnel forçado (`player_spin_dash_flag >= 0`):
     - Limpar bit 2 (`rolling`) de `player_status`.
     - Restaurar raios padrão: `player_y_radius = default_y_radius`, `player_x_radius = default_x_radius`.
     - Ajustar `player_y_pos` subtraindo `(default_y_radius - 14)` (subtrai 5 pixels para Sonic/Knuckles, 1 para Tails).
     - Definir `player_anim = 0`.
   - No Sonic 3 sozinho (`s3.asm:20728@73de97c`): desenrola apenas quando `player_ground_vel == 0`.
5. Se estiver em túnel forçado (`player_spin_dash_flag < 0`):
   - Se `player_ground_vel` estiver entre `-$400` e `+$400`, forçar `player_ground_vel = +$400` (se `facing_left == 0`) ou `-$400` (se `facing_left == 1`).
6. **Projeção e teto horizontal:**
   - `player_x_vel = (player_ground_vel * cos(player_angle)) >> 8`.
   - Clamping horizontal: limitar `player_x_vel` estritamente ao intervalo `[-$1000, +$1000]` (-4096 a +4096 subpixels/quadro).
   - `player_y_vel = (player_ground_vel * sin(player_angle)) >> 8`.

## Casos de borda

- **Preservação de velocidade supersônica:** ao acelerar na direção do movimento, o jogo só aplica a trava de `max_speed` se o jogador já estava abaixo da velocidade máxima antes da aceleração (`sonic3k.asm:22834-22843@73de97c`, `:22902-22911@73de97c`). Velocidades de 1000 ou 2000 subpixels/quadro obtidas por rampas ou molas não são truncadas para `max_speed` ao segurar o direcional.
- **Transição de freio para ré:** ao frear pressionando a direção oposta, no momento em que a velocidade cruza o zero, a velocidade inicial no sentido contrário é imediatamente iniciada em `$80` (ou `-$80`), pulando acelerações infinitesimais (`sonic3k.asm:22853@73de97c`, `:22910@73de97c`).
- **Teto estrito de velocidade na rolagem:** enquanto a caminhada permite velocidades X arbitrárias pelo terreno, a rolagem projeta `player_x_vel` e o satura em `[-$1000, +$1000]` (`sonic3k.asm:23045-23053@73de97c`).
- **Ajuste de posição Y na mudança de raio de rolagem:** entrar em rolagem abaixa a posição Y do centro do sprite em 5 pixels (`19 - 14`), evitando que os pés afundem no solo quando o raio vertical diminui. Sair da rolagem sobe o centro do sprite em 5 pixels (`sonic3k.asm:23107-23117@73de97c`).

## Vetores de teste

| ID | Cenário | Entradas | Saídas esperadas | O que verifica |
|----|---------|----------|------------------|----------------|
| MV-1 | Aceleração normal à direita | `ground_vel = $0100` (256), `max_speed = $0600` (1536), `acceleration = $000C` (12), `ctrl_1_held = direita` | `ground_vel = $010C` (268), `facing_left = 0`, `anim = 0` | Incremento simples de aceleração no chão plano. |
| MV-2 | Limite de velocidade máxima atingido | `ground_vel = $05FC` (1532), `max_speed = $0600` (1536), `acceleration = $000C` (12), `ctrl_1_held = direita` | `ground_vel = $0600` (1536), truncado a `max_speed` | Saturação em `max_speed` quando vindo de baixo. |
| MV-3 | Preservação de velocidade supersônica | `ground_vel = $0800` (2048), `max_speed = $0600` (1536), `acceleration = $000C` (12), `ctrl_1_held = direita` | `ground_vel = $080C` (2060, preservado e incrementado) | Preservação de velocidades acima de `max_speed`. |
| MV-4 | Frenagem e reversão à esquerda | `ground_vel = $0040` (64), `deceleration = $0080` (128), `ctrl_1_held = esquerda` | `ground_vel = -$0080` (-128), `facing_left = 1` | Cruzamento de zero na desaceleração fixa `-$80`. |
| MV-5 | Derrapagem (`skid`) no chão | `ground_vel = $0500` (1280 >= 1024), `player_angle = 0`, `ctrl_1_held = esquerda` | `anim = 4` (skid), som `sfx_Skid`, `ground_vel = $0480` | Acionamento de skid ao reverter com velocidade `>= $400`. |
| MV-6 | Atrito natural sem teclas | `ground_vel = $0010` (16), `acceleration = $000C` (12), `ctrl_1_held = 0` | `ground_vel = $0004` (4) | Redução linear por atrito. |
| MV-7 | Parada total por atrito | `ground_vel = $0008` (8), `acceleration = $000C` (12), `ctrl_1_held = 0` | `ground_vel = 0`, `anim = 5` (em pé) | Parada exata em zero sem oscilação negativa. |
| MV-8 | Projeção em rampa de 45° | `ground_vel = $0400` (1024), `player_angle = $20` ($45^\circ$, `cos = 181`, `sin = 181`) | `x_vel = (1024 * 181) >> 8 = $02D4` (724), `y_vel = $02D4` (724) | Projeção trigonométrica em subpixels. |
| MV-9 | Ativação de rolagem manual | `ground_vel = $0200` (512 >= 256), `player_angle = 0`, `ctrl_1_held = baixo`, `y_radius = 19` | `rolling = 1`, `y_radius = 14`, `y_pos += $00050000`, `anim = 2` | Transição para rolagem e ajuste de raio e posição Y. |
| MV-10 | Desaceleração voluntária na rolagem | `ground_vel = $0400` (1024), `rolling = 1`, `ctrl_1_held = esquerda` | `ground_vel = $0400 - $20 - 6 = $03DA` (986) | Aplicação conjunta de freio de rolagem (`$20`) e atrito (`acceleration >> 1`). |
| MV-11 | Desenrolar por baixa velocidade | `ground_vel = $0070` (112 < 128), `rolling = 1`, `spin_dash_flag = 0`, `y_radius = 14` | `rolling = 0`, `y_radius = 19`, `y_pos -= $00050000`, `anim = 0` | Retorno automático a em pé quando velocidade cai abaixo de `$80`. |

## Replay de verificação

Pendente da ROM do usuário (W4). Exercitado ao iniciar o Ato 1 de Angel Island: correr para a direita,
atingir velocidade máxima, frear derrapando, agachar em movimento para rolar e subir uma colina.
