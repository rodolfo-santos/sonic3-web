# Colisão do jogador com o terreno: `Player_AnglePos`, `Player_Angle`, `Sonic_CheckFloor`, `SonicKnux_DoLevelCollision`, `CalcRoomInFront`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (e) / Correção da física e sensores de colisão do jogador |
| Status | aprovada pela Gerente de Engenharia em 2026-11-06 |
| Autor e data | Analista de Disassembly, 2026-11-06 |
| Subsistema | jogador (física de solo, sensores duplos, aterrissagem aérea, tetos e paredes) |
| Variáveis | nomes canônicos de `docs/specs/RAM_MAP.md` |

## Propósito

Especificar rigorosamente a física de interação do jogador com o terreno sólido de 16x16 pixels e chunks de 128x128 pixels do Sonic 3 & Knuckles:
1. Rastreamento e aderência contínua à superfície nos 4 quadrantes cardeais de orientação (`Player_AnglePos`, `Player_WalkVertR`, `Player_WalkCeiling`, `Player_WalkVertL`).
2. Avaliação de sensores duplos e filtro de descontinuidade angular de 45 graus (`Player_Angle`), impedindo espasmos visuais e quedas espúrias em quinas de plataformas.
3. Tolerância de aderência ao solo (`snap`) proporcional à velocidade tangencial e descolamento para o ar (`Status_InAir`).
4. Verificação de aterrissagem no ar (`Sonic_CheckFloor`), tolerância de penetração por velocidade de queda e impacto contra tetos (`SonicKnux_DoLevelCollision`, `Player_HitCeiling`).
5. Sensor preditivo de colisão com paredes durante a corrida no solo (`Sonic_Move` com sensor horizontal preditivo), parada imediata da inércia de chão e ativação da bandeira de empurrar (`Status_Push`).

## Fontes da disassembly

- `sonic3k.asm:18764-18885@73de97c` — `Player_AnglePos` (orquestração do rastreamento de solo nos 4 quadrantes cardeais).
- `sonic3k.asm:18886-18919@73de97c` — `Player_Angle` (seleção entre sensores primário e secundário e filtro de quina).
- `sonic3k.asm:18920-19006@73de97c` — `Player_WalkVertR` (sensores duplos na parede vertical direita).
- `sonic3k.asm:19007-19078@73de97c` — `Player_WalkCeiling` (sensores duplos no teto invertido).
- `sonic3k.asm:19079-19150@73de97c` — `Player_WalkVertL` (sensores duplos na parede vertical esquerda).
- `sonic3k.asm:19715-19812@73de97c` — rotina de projeção espacial e teste preditivo de parede horizontal.
- `sonic3k.asm:19875-19927@73de97c` — `Sonic_CheckFloor` (sensores duplos verticais de aterrissagem aérea).
- `sonic3k.asm:20224-20255@73de97c` — `CheckRightWallDist` (sonda horizontal para a parede direita).
- `sonic3k.asm:20278-20320@73de97c` — `Sonic_CheckCeiling` (sensores duplos verticais de impacto contra teto).
- `sonic3k.asm:20541-20570@73de97c` — `CheckLeftWallDist` (sonda horizontal para a parede esquerda).
- `sonic3k.asm:22750-22815@73de97c` — teste de parede em movimento no solo em `Sonic_Move`.
- `sonic3k.asm:22822-22835@73de97c` — liberação de empurrão ao acelerar para a esquerda.
- `sonic3k.asm:22893-22906@73de97c` — liberação de empurrão ao acelerar para a direita.
- `sonic3k.asm:24075-24200@73de97c` — `SonicKnux_DoLevelCollision` (colisão aérea omnidirecional e aterrissagem).
- `sonic3k.asm:24201-24350@73de97c` — desvios de colisão no ar com teto e paredes laterais.
- Data de acesso: 2026-11-06.

## Entradas

- Posição global do jogador: `player_x_pos` (32 bits, 16.16) e `player_y_pos` (32 bits, 16.16).
- Velocidades do jogador: `player_x_vel` (16 bits, 8.8), `player_y_vel` (16 bits, 8.8), `player_ground_vel` (16 bits, 8.8).
- Ângulo de rotação da física: `player_angle` (8 bits sem sinal, 0 a 255).
- Dimensões da caixa de colisão: `player_x_radius` (8 bits) e `player_y_radius` (8 bits).
  - Em pé / correndo: `x_radius = 9`, `y_radius = 19`.
  - Rolando / pulando: `x_radius = 7`, `y_radius = 14`.
- Bandeiras de estado em `player_status` (8 bits):
  - Bit 0 (`Status_Facing`): direção visual (0 = direita, 1 = esquerda).
  - Bit 1 (`Status_InAir`): 0 = no solo, 1 = no ar.
  - Bit 3 (`Status_OnObj`): 1 = apoiado sobre objeto dinâmico (anula colisão de terreno).
  - Bit 5 (`Status_Push`): 1 = empurrando obstáculo sólido intransponível.
- Bit de solidez ativo: `player_top_solid_bit` (8 bits: `$0C` para primário, `$0D` para secundário) e `player_lrb_solid_bit` (8 bits).
- Flag de aderência a loopings convexos: `player_stick_to_convex` (8 bits).

## Saídas e efeitos na RAM

- Posição corrigida: `player_x_pos` e `player_y_pos` ajustados perpendicularmente para eliminar penetração ou manter aderência.
- Ângulo de rotação: `player_angle` atualizado com a inclinação da rampa ou normalizado para eixo cardeal.
- Velocidades: `player_ground_vel` zerada em colisões frontais contra paredes; `player_y_vel` ajustada na aterrissagem ou zerada contra tetos.
- Transição de estado: bit 1 de `player_status` (`Status_InAir`) ligado quando a distância até o chão supera a tolerância de aderência; bit 5 (`Status_Push`) ligado ao correr contra parede sólida.
- Ângulos sentinelas nos sensores: `Primary_Angle` e `Secondary_Angle` em RAM (`$FFF768` e `$FFF769`).

---

## Algoritmo

### 1. Rastreamento de superfície no solo (`Player_AnglePos`, `sonic3k.asm:18764-18885@73de97c`)

Executado a cada quadro para o jogador quando apoiado no solo (bit 1 de `player_status` zerado):

#### 1.1. Verificação inicial e objeto dinâmico
1. Selecionar o mapa de colisão ativo:
   - Se `player_top_solid_bit == $0C`: `Collision_addr = Primary_collision_addr`.
   - Caso contrário: `Collision_addr = Secondary_collision_addr`.
2. Se o bit 3 de `player_status` estiver ativo (`Status_OnObj`, em cima de objeto):
   - Definir `Primary_Angle = 0` e `Secondary_Angle = 0`.
   - Encerrar imediatamente (não avalia o terreno da fase).

#### 1.2. Inicialização e despacho por quadrante cardeal
1. Inicializar os ângulos sentinelas: `Primary_Angle = 3` e `Secondary_Angle = 3`.
2. Classificar o ângulo atual `A = player_angle` em um dos 4 quadrantes cardeais de 90 graus ($Q \in \{ \$00, \$40, \$80, \$C0 \}$):
   - Avaliar a soma angular com deslocamento de meia faixa: $S = (A + \$20) \ \& \ \$FF$.
   - Se o bit 7 de $S$ for 1 (valor negativo em complemento de 2):
     - Se o bit 7 de $A$ for 1, ajustar $T = A - 1$; caso contrário, $T = A$.
     - Calcular $T = (T + \$20) \ \& \ \$FF$.
   - Se o bit 7 de $S$ for 0 (valor positivo em complemento de 2):
     - Se o bit 7 de $A$ for 1, ajustar $T = A + 1$; caso contrário, $T = A$.
     - Calcular $T = (T + \$1F) \ \& \ \$FF$.
   - Isolar os 2 bits superiores: $Q = T \ \& \ \$C0$.
3. Despachar a execução conforme $Q$:
   - Se $Q == \$00$: executar o modo **Piso**.
   - Se $Q == \$40$: executar o modo **Parede Esquerda** (`Player_WalkVertL`).
   - Se $Q == \$80$: executar o modo **Teto** (`Player_WalkCeiling`).
   - Se $Q == \$C0$: executar o modo **Parede Direita** (`Player_WalkVertR`).

---

### 2. Geometria dos sensores nos 4 quadrantes cardeais

Cada quadrante dispara dois sensores simétricos afastados do centro do personagem pelas dimensões do raio (`x_radius` e `y_radius`). As distâncias retornadas indicam espaço livre (valor positivo), apoio exato na borda (zero) ou penetração no sólido (valor negativo):

#### 2.1. Modo Piso ($Q == \$00$, `sonic3k.asm:18812-18885@73de97c`)
- **Sensor Primário (Pé Direito):**
  - Coordenadas: $X_1 = \text{player\_x\_pos} + \text{player\_x\_radius}$, $Y_1 = \text{player\_y\_pos} + \text{player\_y\_radius}$.
  - Chamada: `FindFloor` com passo vertical $+16$, máscara vertical `$0000`, gravando ângulo em `Primary_Angle`.
  - Resultado: distância $d_1$.
- **Sensor Secundário (Pé Esquerdo):**
  - Coordenadas: $X_2 = \text{player\_x\_pos} - \text{player\_x\_radius}$, $Y_2 = \text{player\_y\_pos} + \text{player\_y\_radius}$.
  - Chamada: `FindFloor` com passo vertical $+16$, máscara vertical `$0000`, gravando ângulo em `Secondary_Angle`.
  - Resultado: distância $d_2$.
- Chamada de seleção: `Player_Angle(dist_1, dist_2)` -> retorna a menor distância $d_{\text{min}}$ e o ângulo escolhido.
- Ajuste de posição no eixo perpendicular $Y$:
  - Se $d_{\text{min}} == 0$: jogador alinhado; nada a mover.
  - Se $d_{\text{min}} < 0$ (penetração):
    - Se $d_{\text{min}} \ge -14$: ajustar $\text{player\_y\_pos} += d_{\text{min}}$.
    - Se $d_{\text{min}} < -14$: penetração excessiva (não ajusta, evita transpor blocos).
  - Se $d_{\text{min}} > 0$ (espaço vazio abaixo dos pés):
    - Se `player_stick_to_convex != 0`: ajustar $\text{player\_y\_pos} += d_{\text{min}}$.
    - Caso contrário:
      - Obter a velocidade tangencial $V = | \text{int8}(\text{player\_x\_vel} \gg 8) |$.
      - Calcular limite de aderência: $\text{max\_snap} = \min(14, V + 4)$.
      - Se $d_{\text{min}} \le \text{max\_snap}$: ajustar $\text{player\_y\_pos} += d_{\text{min}}$.
      - Se $d_{\text{min}} > \text{max\_snap}$: **descolar do chão**:
        - Ativar bit 1 de `player_status` (`Status_InAir = 1`).
        - Limpar bit 5 de `player_status` (`Status_Push = 0`).
        - Definir `player_prev_anim = 1`.

#### 2.2. Modo Parede Direita ($Q == \$C0$, `sonic3k.asm:18920-19006@73de97c`)
- **Sensor Primário (Superior):**
  - Coordenadas: $X_1 = \text{player\_x\_pos} + \text{player\_y\_radius}$, $Y_1 = \text{player\_y\_pos} - \text{player\_x\_radius}$.
  - Chamada: `FindWall` com passo horizontal $+16$, máscara horizontal `$0000`, gravando em `Primary_Angle`.
  - Resultado: distância $d_1$.
- **Sensor Secundário (Inferior):**
  - Coordenadas: $X_2 = \text{player\_x\_pos} + \text{player\_y\_radius}$, $Y_2 = \text{player\_y\_pos} + \text{player\_x\_radius}$.
  - Chamada: `FindWall` com passo horizontal $+16$, máscara horizontal `$0000`, gravando em `Secondary_Angle`.
  - Resultado: distância $d_2$.
- Chamada de seleção: `Player_Angle(dist_1, dist_2)` -> retorna $d_{\text{min}}$ e ângulo.
- Ajuste de posição no eixo perpendicular $X$:
  - Se $d_{\text{min}} < 0$: se $d_{\text{min}} \ge -14$, ajustar $\text{player\_x\_pos} += d_{\text{min}}$.
  - Se $d_{\text{min}} > 0$: limite com velocidade tangencial vertical $V = | \text{int8}(\text{player\_y\_vel} \gg 8) |$; $\text{max\_snap} = \min(14, V + 4)$. Se $d_{\text{min}} \le \text{max\_snap}$, $\text{player\_x\_pos} += d_{\text{min}}$; se maior, ativa `Status_InAir`.

#### 2.3. Modo Teto ($Q == \$80$, `sonic3k.asm:19007-19078@73de97c`)
- **Sensor Primário (Direito):**
  - Coordenadas: $X_1 = \text{player\_x\_pos} + \text{player\_x\_radius}$, $Y_1 = (\text{player\_y\_pos} - \text{player\_y\_radius}) \oplus \$0F$.
  - Chamada: `FindFloor` com passo vertical $-16$, máscara vertical `$0800`, gravando em `Primary_Angle`.
  - Resultado: distância $d_1$.
- **Sensor Secundário (Esquerdo):**
  - Coordenadas: $X_2 = \text{player\_x\_pos} - \text{player\_x\_radius}$, $Y_2 = (\text{player\_y\_pos} - \text{player\_y\_radius}) \oplus \$0F$.
  - Chamada: `FindFloor` com passo vertical $-16$, máscara vertical `$0800`, gravando em `Secondary_Angle`.
  - Resultado: distância $d_2$.
- Chamada de seleção: `Player_Angle(dist_1, dist_2)` -> retorna $d_{\text{min}}$ e ângulo.
- Ajuste de posição no eixo perpendicular $Y$:
  - Como a direção é invertida para cima, subtrai $d_{\text{min}}$:
  - Se $d_{\text{min}} < 0$: se $d_{\text{min}} \ge -14$, ajustar $\text{player\_y\_pos} -= d_{\text{min}}$.
  - Se $d_{\text{min}} > 0$: $\text{max\_snap} = \min(14, | \text{int8}(\text{player\_x\_vel} \gg 8) | + 4)$. Se $d_{\text{min}} \le \text{max\_snap}$, $\text{player\_y\_pos} -= d_{\text{min}}$; se maior, ativa `Status_InAir`.

#### 2.4. Modo Parede Esquerda ($Q == \$40$, `sonic3k.asm:19079-19150@73de97c`)
- **Sensor Primário (Superior):**
  - Coordenadas: $X_1 = (\text{player\_x\_pos} - \text{player\_y\_radius}) \oplus \$0F$, $Y_1 = \text{player\_y\_pos} - \text{player\_x\_radius}$.
  - Chamada: `FindWall` com passo horizontal $-16$, máscara horizontal `$0400`, gravando em `Primary_Angle`.
  - Resultado: distância $d_1$.
- **Sensor Secundário (Inferior):**
  - Coordenadas: $X_2 = (\text{player\_x\_pos} - \text{player\_y\_radius}) \oplus \$0F$, $Y_2 = \text{player\_y\_pos} + \text{player\_x\_radius}$.
  - Chamada: `FindWall` com passo horizontal $-16$, máscara horizontal `$0400`, gravando em `Secondary_Angle`.
  - Resultado: distância $d_2$.
- Chamada de seleção: `Player_Angle(dist_1, dist_2)` -> retorna $d_{\text{min}}$ e ângulo.
- Ajuste de posição no eixo perpendicular $X$:
  - Subtrai $d_{\text{min}}$: se $d_{\text{min}} < 0$ e $d_{\text{min}} \ge -14$, $\text{player\_x\_pos} -= d_{\text{min}}$.
  - Se $d_{\text{min}} > 0$: limite $\text{max\_snap} = \min(14, | \text{int8}(\text{player\_y\_vel} \gg 8) | + 4)$. Se $d_{\text{min}} \le \text{max\_snap}$, $\text{player\_x\_pos} -= d_{\text{min}}$; se maior, ativa `Status_InAir`.

---

### 3. Seleção de sensores e filtro angular (`Player_Angle`, `sonic3k.asm:18886-18919@73de97c`)

Recebe a distância do sensor primário $d_1$ e do sensor secundário $d_2$:

1. **Escolha da menor distância:**
   - Se $d_2 \le d_1$:
     - A menor distância é $d_{\text{min}} = d_2$.
     - O ângulo candidato é $\text{chosen\_angle} = \text{Secondary\_Angle}$.
   - Se $d_2 > d_1$:
     - A menor distância é $d_{\text{min}} = d_1$.
     - O ângulo candidato é $\text{chosen\_angle} = \text{Primary\_Angle}$.
2. **Filtro de quina plana e salto angular abrupto:**
   - **Caso 1: Ângulo Ímpar (bit 0 == 1).**
     - Na tabela `AngleArray`, quinas e blocos planos com bordas vazias possuem códigos ímpares (como `$01`, `$FF`, ou o sentinela inicial `$03`).
     - Se $(\text{chosen\_angle} \ \& \ 1) \ne 0$: o terreno é uma quina plana onde o personagem não deve rotacionar seu corpo.
     - Força o ângulo para o múltiplo cardeal mais próximo:
       $$\text{player\_angle} = (\text{player\_angle} + \$20) \ \& \ \$C0$$
   - **Caso 2: Salto Angular Superior a 45 Graus ($\ge \$20$).**
     - Calcular a diferença angular com sinal em 8 bits: $\Delta = \text{int8}(\text{chosen\_angle} - \text{player\_angle})$.
     - Se $|\Delta| \ge \$20$ (diferença maior ou igual a 32 passos, isto é, $45^\circ$): o sensor detectou um degrau abrupto ou transição sem continuidade suave.
     - Força o ângulo para o múltiplo cardeal:
       $$\text{player\_angle} = (\text{player\_angle} + \$20) \ \& \ \$C0$$
   - **Caso 3: Rampa suave (par e $|\Delta| < \$20$).**
     - O ângulo do jogador recebe diretamente a inclinação da rampa:
       $$\text{player\_angle} = \text{chosen\_angle}$$

---

### 4. Sensores aéreos e aterrissagem (`Sonic_CheckFloor`, `SonicKnux_DoLevelCollision`)

Quando o jogador está no ar (bit 1 de `player_status` ativo), a física executa `SonicKnux_DoLevelCollision` (`sonic3k.asm:24075-24200@73de97c`):

#### 4.1. Determinação da direção do vetor de movimento no ar
1. Calcular o ângulo do vetor velocidade usando a função trigonométrica de arco-tangente:
   $$\text{move\_angle} = \text{GetArcTan}(\text{player\_x\_vel}, \text{player\_y\_vel})$$
2. Calcular o quadrante da trajetória aérea:
   $$Q_{\text{air}} = (\text{move\_angle} - \$20) \ \& \ \$C0$$
3. Despacho conforme a trajetória:
   - **Se $Q_{\text{air}} == \$00$ (caindo para baixo, `sonic3k.asm:24094-24106@73de97c`):**
     - Testa parede esquerda (`CheckLeftWallDist` em $X - 10, Y$). Se $d_1 < 0$: $\text{player\_x\_pos} -= d_1$ e $\text{player\_x\_vel} = 0$.
     - Testa parede direita (`CheckRightWallDist` em $X + 10, Y$). Se $d_1 < 0$: $\text{player\_x\_pos} += d_1$ e $\text{player\_x\_vel} = 0$.
     - Em seguida testa piso inferior (`Sonic_CheckFloor`, `sonic3k.asm:24167@73de97c`).
   - **Se $Q_{\text{air}} == \$40$ (movendo-se para a esquerda, `sonic3k.asm:24203-24210@73de97c`):**
     - Testa parede esquerda (`Player_HitLeftWall` com `CheckLeftWallDist` em $X - 10, Y$).
     - Se $d_1 < 0$: $\text{player\_x\_pos} -= d_1$, $\text{player\_x\_vel} = 0$, e $\text{player\_ground\_vel} = \text{player\_y\_vel}$.
     - Em seguida testa teto (`Player_HitCeiling`).
   - **Se $Q_{\text{air}} == \$80$ (movendo-se para cima, `sonic3k.asm:24268-24282@73de97c`):**
     - Testa parede esquerda (`CheckLeftWallDist`). Se $d_1 < 0$: $\text{player\_x\_pos} -= d_1$ e $\text{player\_x\_vel} = 0$.
     - Testa parede direita (`CheckRightWallDist`). Se $d_1 < 0$: $\text{player\_x\_pos} += d_1$ e $\text{player\_x\_vel} = 0$.
     - Em seguida testa teto (`Sonic_CheckCeiling`, `sonic3k.asm:24181@73de97c`).
   - **Se $Q_{\text{air}} == \$C0$ (movendo-se para a direita, `sonic3k.asm:24312-24320@73de97c`):**
     - Testa parede direita (`CheckRightWallDist` em $X + 10, Y$).
     - Se $d_1 < 0$: $\text{player\_x\_pos} += d_1$, $\text{player\_x\_vel} = 0$, e $\text{player\_ground\_vel} = \text{player\_y\_vel}$.
     - Em seguida testa teto (`Sonic_CheckCeiling`, `sonic3k.asm:24181@73de97c`).

#### 4.2. Avaliação de aterrissagem no solo (`Sonic_CheckFloor`, `sonic3k.asm:19875-19927@73de97c`)
1. Dispara os sensores nos pés:
   - Sensor primário: $(X + \text{x\_radius}, Y + \text{y\_radius}) \to d_1$.
   - Sensor secundário: $(X - \text{x\_radius}, Y + \text{y\_radius}) \to d_2$.
2. Seleciona $d_{\text{min}} = \min(d_1, d_2)$ e o ângulo correspondente. Se o ângulo for ímpar, substitui por `$00` (piso plano).
3. **Condição de aterrissagem válida (`sonic3k.asm:24108-24118@73de97c`):**
   - Deve haver penetração: $d_{\text{min}} < 0$.
   - **Rejeição de teto e superfícies invertidas:** se o ângulo candidato pertencer à faixa de teto ($\$60..\$9F$) ou provier de um bloco invertido com $h < 0$, a superfície não constitui piso para pouso em queda livre; a aterrissagem é descartada e o personagem continua em queda livre.
   - A penetração deve estar dentro da tolerância dada pela velocidade vertical:
     $$T = -(\text{int8}(\text{player\_y\_vel} \gg 8) + 8)$$
     - Se $d_{\text{min}} \ge T$: o toque no solo é aceito!
     - Se $d_{\text{min}} < T$ mas o outro sensor tiver $d \ge T$ e $d_{\text{min}} \ge T - 8$: aceita a aterrissagem pelo sensor alinhado.
     - Se a penetração for mais profunda que $T$: descarta a aterrissagem (o jogador estava se movendo rápido demais ou atravessando um teto/parede).
   - **Sondagem horizontal em duas alturas no ar (`sonic3k.asm:24094-24106@73de97c`, :20230, :20541):** para evitar tunelamento sob quinas salientes ou saliências suspensas, as sondagens `CheckRightWallDist` e `CheckLeftWallDist` verificam a parede tanto na altura central $Y$ quanto na altura superior $Y - 8$; qualquer penetração detectada ejeta imediatamente $X$ para a face da parede e anula $x_{\text{vel}}$ antes da sondagem de piso.
   - **Morte por queda no abismo (`sonic3k.asm:24360-24380@73de97c`):** se a coordenada vertical $Y$ do personagem ultrapassar $\text{cameraMaxYPos} + 32$ (abismo inferior da fase, como $1248\text{ px}$ em AIZ1), a rotina de limites do nível detecta a queda no vazio (`Kill_Player`) e reinicia a posição no ponto inicial, impedindo a simulação contínua em espaço negativo.
4. **Alinhamento e conversão de velocidades na aterrissagem (`sonic3k.asm:24125-24158@73de97c`):**
   - Atualizar posição: $\text{player\_y\_pos} += d_{\text{min}}$.
   - Atualizar ângulo: $\text{player\_angle} = \text{chosen\_angle}$.
   - Classificar a inclinação do terreno atingido:
     - **Rampa íngreme** ($(\text{player\_angle} + \$20) \ \& \ \$40 \ne 0$, inclinações de $45^\circ$ a $90^\circ$):
       - $\text{player\_x\_vel} = 0$.
       - Limitar velocidade vertical: $\text{player\_y\_vel} = \min(\text{player\_y\_vel}, \$0FC0)$.
       - Inércia de solo: $\text{player\_ground\_vel} = (\text{player\_angle} \ge \$80) ? -\text{player\_y\_vel} : \text{player\_y\_vel}$.
     - **Rampa moderada** ($(\text{player\_angle} + \$10) \ \& \ \$20 \ne 0$, inclinações de cerca de $22.5^\circ$ a $45^\circ$):
       - Reduzir velocidade de impacto pela metade: $\text{player\_y\_vel} = \text{player\_y\_vel} \gg 1$.
       - $\text{player\_ground\_vel} = (\text{player\_angle} \ge \$80) ? -\text{player\_y\_vel} : \text{player\_y\_vel}$.
     - **Piso plano ou rampa suave**:
       - $\text{player\_y\_vel} = 0$.
       - $\text{player\_ground\_vel} = \text{player\_x\_vel}$.
   - Chamar `Player_TouchFloor_Check_Spindash`: limpa bit 1 de `player_status` (`Status_InAir = 0`), cancela pulo e reseta flags de ar.

#### 4.3. Colisão com o teto no ar (`Player_HitCeiling`, `sonic3k.asm:24213-24250@73de97c`)
1. Disparar os dois sensores superiores de teto (`Sonic_CheckCeiling`).
2. Se $d_{\text{min}} < 0$ (penetração no teto):
   - Se $|d_{\text{min}}| < 20$:
     - Ajustar posição para baixo: $\text{player\_y\_pos} -= d_{\text{min}}$.
     - Se $\text{player\_y\_vel} < 0$ (subindo): zerar $\text{player\_y\_vel} = 0$.

---

### 5. Sensor preditivo de paredes e empurrar no solo (`Sonic_Move`, `sonic3k.asm:22750-22815@73de97c`)

Durante a corrida no chão com $|\text{player\_ground\_vel}| > 0$, o jogo testa paredes à frente antes de transpor a velocidade:

1. **Condição de ativação:**
   - O teste só é ignorado se estiver em rampa com inclinação acentuada onde o vetor de movimento não projeta colisão frontal pura (`sonic3k.asm:22755-22765@73de97c`).
2. **Direção do sensor e projeção espacial (`sonic3k.asm:19715-19779@73de97c`, `:22758-22767@73de97c`):**
   - Determinar a direção de movimento relativa ao solo a partir do sinal de `player_ground_vel`:
     - Se `player_ground_vel < 0` (movendo-se para a esquerda):
       $$D = (\text{player\_angle} + \$40) \ \& \ \$FF$$
       *(Para chão plano com ângulo `$00`, $D = \$40$, que corresponde ao quadrante da **Parede Esquerda**).*
     - Se `player_ground_vel > 0` (movendo-se para a direita):
       $$D = (\text{player\_angle} - \$40) \ \& \ \$FF$$
       *(Para chão plano com ângulo `$00`, $D = \$C0$, que corresponde ao quadrante da **Parede Direita**).*
   - Projetar a posição do sensor para 1 quadro no futuro (palavra alta inteira):
     $$X_{\text{pred}} = (\text{player\_x\_pos} + (\text{player\_x\_vel} \ll 8)) \gg 16$$
     $$Y_{\text{pred}} = (\text{player\_y\_pos} + (\text{player\_y\_vel} \ll 8)) \gg 16$$
   - **Rebaixamento vertical do sensor no solo:**
     Se o terreno for plano ou com inclinação suave ($(\text{player\_angle} \ \& \ \$38) == 0$), somar obrigatoriamente $+8$ pixels a $Y_{\text{pred}}$ (`sonic3k.asm:19773@73de97c`):
     $$Y_{\text{sensor}} = Y_{\text{pred}} + 8$$
     *(Isso posiciona a sonda a meio caminho entre o centro e os pés. Sem esse rebaixamento de 8 pixels, blocos de parede baixos de 16 pixels passam por baixo do centro do Sonic e não são detectados!).*
3. **Disparo da sonda de parede (`FindWall`):**
   - **Para Parede Esquerda ($D == \$40$, `sonic3k.asm:20548-20553@73de97c`):**
     - Coordenada X da sonda: $X_{\text{probe}} = (X_{\text{pred}} - 10) \oplus 15$.
     - Passo de extensão/regressão de 2º bloco: $\text{step\_x} = -16$.
     - Máscara de reflexão: $h_{\text{mask}} = \$400$.
     - Executa `FindWall(X_probe, Y_sensor)`.
   - **Para Parede Direita ($D == \$C0$, `sonic3k.asm:20231-20235@73de97c`):**
     - Coordenada X da sonda: $X_{\text{probe}} = X_{\text{pred}} + 10$.
     - Passo de extensão/regressão de 2º bloco: $\text{step\_x} = +16$.
     - Máscara de reflexão: $h_{\text{mask}} = 0$.
     - Executa `FindWall(X_probe, Y_sensor)`.
4. **Detecção de colisão e empurrão (`sonic3k.asm:22780-22815@73de97c`):**
   - Se a distância retornada for negativa ($d_{\text{wall}} < 0$, colidiu com a parede):
     - Converter a penetração em pixels inteiros para deslocamento de subpixel: $P = d_{\text{wall}} \ll 8$ (valor negativo em formato 8.8).
     - Parar imediatamente a corrida no solo: $\text{player\_ground\_vel} = 0$.
     - **Correção na velocidade (e não na posição direta):**
       - Na parede direita: $\text{player\_x\_vel} += P$ (como $P < 0$, reduz a velocidade horizontal pelo valor exato da penetração, fazendo Sonic parar rente à parede no próximo `MoveSprite`).
       - Na parede esquerda: $\text{player\_x\_vel} -= P$ (como $P < 0$, aproxima a velocidade horizontal de zero).
     - **Bandeira de empurrar (`Status_Push`):**
       - Se o jogador estiver olhando em direção à parede (bit 0 `Status_Facing` coincide com a parede):
         - Ativar o bit 5 de `player_status` (`Status_Push = 1`).
5. **Liberação do empurrão ao mudar de direção (`sonic3k.asm:22830@73de97c`, `:22898@73de97c`):**
   - Quando o jogador pressiona o botão direcional oposto à parede e a rotação/inversão de marcha é disparada, o bit 5 de `player_status` é limpo (`Status_Push = 0`) e `player_prev_anim = 1`, permitindo que Sonic se afaste livremente da parede sem ficar preso.

---

## Casos de borda

- **Equilíbrio com um único pé na borda de um abismo:**
  - O sensor do pé que está sobre a plataforma retorna $d_1 = 0$, enquanto o sensor do pé no ar retorna $d_2 \ge 16$ com ângulo sentinela `$03`.
  - `Player_Angle` seleciona o sensor apoiado ($d_1 = 0$). Como o sensor em terra retorna ângulo com bit 0 ímpar (`$01` ou `$FF` nas bordas dos blocos), o filtro cardeal fixa `player_angle = $00`. O Sonic permanece em pé perfeitamente reto na ponta da pedra, sem cair e sem girar.
- **Rampa íngreme de 45 graus:**
  - Ambos os sensores retornam distâncias coerentes com a inclinação e a diferença entre o ângulo medido e o ângulo do corpo é inferior a $\$20$. `Player_Angle` adota o ângulo suavemente e a tolerância $\text{max\_snap} = \min(14, V + 4)$ cola o Sonic na descida mesmo em alta velocidade.
- **Transição abrupta de rampa para degrau reto (90 graus):**
  - O sensor da frente detecta um bloco vertical ($|\Delta| \ge \$20$). `Player_Angle` rejeita o ângulo inclinado e normaliza o ângulo para o quadrante cardeal, disparando a parada frontal em vez de subir distorcido.
- **Blocos sólidos 100% preenchidos no topo ($h == 16$):**
  - O sensor penetrado no topo do bloco aciona a regressão ao bloco superior ($Y - 16$), gerando distância negativa precisa (ex.: $-1$ ou $-3$) que é corrigida sem causar saltos de 15 pixels.

---

## Vetores de teste sintéticos

| ID | Cenário | Entradas | Saídas esperadas | O que verifica |
|----|---------|----------|------------------|----------------|
| PL-COL-01 | Solo plano, dois sensores apoiados | `x_pos = 100`, `y_pos = 200`, `angle = $00`, `dist_R = 0`, `Primary_Angle = $00`, `dist_L = 0`, `Secondary_Angle = $00` | `player_angle = $00`, `y_pos = 200`, `Status_InAir = 0` | Estabilidade perfeita em solo plano horizontal sem correção de posição. |
| PL-COL-02 | Rampa de 45° subindo à direita | `angle = $20`, `x_vel = $0400`, `dist_R = -2`, `Primary_Angle = $20`, `dist_L = +3`, `Secondary_Angle = $20` | `d_min = -2`, `player_angle = $20`, `y_pos += -2` (sobe 2 px) | Seleção do sensor mais próximo e ajuste de penetração em rampa contínua. |
| PL-COL-03 | Quina de plataforma com pé no vazio | `angle = $04`, `dist_R = +24` (vazio), `dist_L = 0`, `Secondary_Angle = $01` (ímpar) | `d_min = 0`, `player_angle = ($04 + $20) & $C0 = $00`, `y_pos` inalterado | Filtro de ângulo ímpar mantendo Sonic perfeitamente nivelado no abismo. |
| PL-COL-04 | Degrau angular brusco ($\Delta \ge 45^\circ$) | `player_angle = $00`, `dist_R = -1`, `Primary_Angle = $30` (diferença $\$30 \ge \$20$) | `player_angle = ($00 + $20) & $C0 = $00`, `y_pos += -1` | Rejeição de descontinuidade angular de $45^\circ$, preservando quadrante cardeal. |
| PL-COL-05 | Aderência em rampa descendente veloz | `angle = $E0`, `x_vel = $0600` ($V = 6$), `dist_R = +8`, `dist_L = +9` | `max_snap = min(14, 6 + 4) = 10`; como `8 <= 10`, `y_pos += 8`, `Status_InAir = 0` | Aderência dinâmica (`snap`) ao descer rampa em alta velocidade sem descolar. |
| PL-COL-06 | Descolamento do chão (salto de precipício) | `angle = $00`, `x_vel = $0200` ($V = 2$), `dist_R = +15`, `dist_L = +18` | `max_snap = min(14, 2 + 4) = 6`; como `15 > 6`, `Status_InAir = 1`, `prev_anim = 1` | Perda de solo quando a distância supera a tolerância de aderência. |
| PL-COL-07 | Aterrissagem aérea em piso plano | `Status_InAir = 1`, `y_vel = $0400` (4 px/qdr), `dist_R = -3`, `Primary_Angle = $00` | $T = -(4 + 8) = -12$; como $-3 \ge -12$, aterrissa: `y_pos += -3`, `y_vel = 0`, `ground_vel = x_vel`, `Status_InAir = 0` | Janela de tolerância de aterrissagem no ar e conversão de velocidades. |
| PL-COL-08 | Impacto no teto durante o pulo | `Status_InAir = 1`, `y_vel = -$0500`, `dist_ceiling = -4` | `y_pos -= -4` (empurrado 4 px para baixo), `y_vel = 0` | Bloqueio vertical de teto e cancelamento de velocidade ascendente. |
| PL-COL-09 | Corrida contra parede e push | No solo, `ground_vel = $0500`, olhando para a direita (`Status_Facing = 0`), sensor preditivo retorna `dist_wall = -2` | `ground_vel = 0`, `x_vel = 0`, `Status_Push = 1` | Parada imediata ao colidir com parede e ativação da bandeira de empurrão. |
| PL-COL-10 | Liberação de empurrão ao virar | `Status_Push = 1`, jogador pressiona esquerda, acionando aceleração contrária | `Status_Push = 0`, `prev_anim = 1` | Liberação imediata da trava de empurrão ao inverter a marcha. |
