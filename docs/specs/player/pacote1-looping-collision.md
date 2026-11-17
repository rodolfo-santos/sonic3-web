# Especificação de Sala Limpa: CalcRoomInFront, Colisão Aérea Omnidirecional e Molas (Pacote 1)

Fontes: `sonic3k.asm:19715-19779`, `sonic3k.asm:22748-22815`, `sonic3k.asm:24075-24200`, `sonic3k.asm:48030-48186` @ `73de97c`.
Autor: Analista de Disassembly (consolidado pelo CTO Antigravity #2).

---

## 1. `CalcRoomInFront` / `Sonic_Move` (Colisão de Parede no Solo e Looping)

### Condição de Ativação
- Ignora o teste de parede frontal se:
  1. `(player_object_control & 0x40) !== 0` (controle especial ativo); OU
  2. `player_ground_vel === 0`; OU
  3. `(angle & 0x3F) !== 0 && ((angle + 0x40) & 0x80) !== 0` (ignora superfícies íngremes/curvas não cardeais `$41..$7F` e `$81..$BF` para não colidir contra a curvatura do próprio looping; executa em `$00..$40`, `$80` e `$C0..$FF`).

### Projeção e Orientação do Sensor
- Ângulo de deslocamento do sensor:
  - Se `ground_vel > 0`: `D = (angle - 0x40) & 0xFF`
  - Se `ground_vel < 0`: `D = (angle + 0x40) & 0xFF`
- Classificação do quadrante da sonda:
  - `Q_probe = (D + 0x20) & 0xC0`
- Ponto de sondagem `(nextX, nextY)`:
  - `nextX = x_pos + (x_vel >> 8)`
  - `nextY = y_pos + (y_vel >> 8)`
  - Se `Q_probe === 0x00`:
    - Se `ground_vel > 0`: sonda parede direita em `(nextX + 10, nextY + (isFlat ? 8 : 0))`
    - Se `ground_vel < 0`: sonda parede esquerda em `(nextX - 10, nextY + (isFlat ? 8 : 0))`
- Efeito quando `dist < 0`:
  - `pen = dist << 8`
  - `ground_vel = 0`
  - `x_vel += pen` (não zerar x_vel/y_vel cegamente)
  - `x_pos += (dist << 16)`
  - Ativa `Status_Push` (`STATUS_PUSHING`) se a direção pressionada for a mesma da parede.

---

## 2. `SonicKnux_DoLevelCollision` (Colisão Aérea Omnidirecional)

- Vetor de trajetória no ar:
  - `move_angle = getArcTan(x_vel, y_vel)`
  - `Q_air = (move_angle - 0x20) & 0xC0`

### Despacho por Quadrante Aéreo:
1. **`Q_air === 0x00` (Queda Vertical para Baixo)**:
   - Testa parede esquerda (`x - 10, y`). Se `dist < 0`: ejeta `x`, `x_vel = 0`.
   - Testa parede direita (`x + 10, y`). Se `dist < 0`: ejeta `x`, `x_vel = 0`.
   - Em seguida testa piso inferior com `Sonic_CheckFloor`.
2. **`Q_air === 0x40` (Movendo-se para a Esquerda)**:
   - Testa parede esquerda (`x - 10, y`). Se `dist < 0`:
     - Ejeta `x -= dist << 16`
     - `x_vel = 0`
     - **`player_ground_vel = player_y_vel`**
   - Se `y_vel < 0`: testa teto (`Player_HitCeiling`).
   - Se `y_vel >= 0`: testa piso (`Sonic_CheckFloor`).
3. **`Q_air === 0x80` (Subindo)**:
   - Testa paredes laterais esquerda e direita.
   - Em seguida testa teto (`Sonic_CheckCeiling`, faixa de teto `0x60..0x9F`). Se bater, `y_vel = 0`.
4. **`Q_air === 0xC0` (Movendo-se para a Direita)**:
   - Testa parede direita (`x + 10, y`). Se `dist < 0`:
     - Ejeta `x += dist << 16`
     - `x_vel = 0`
     - **`player_ground_vel = player_y_vel`**
   - Se `y_vel < 0`: testa teto (`Player_HitCeiling`).
   - Se `y_vel >= 0`: testa piso (`Sonic_CheckFloor`).

---

## 3. Molas (`Obj_Spring`) e Controle

- **Mola Horizontal (`dir === 1`)**:
  - Aplica `player_move_lock = 15`.
  - Em `jump.ts:sonicChgJumpDir`, quando `player_move_lock > 0`, **não aceita** alteração de direção no ar (ignora comandos direcionais até o timer zerar).
- **Mola Vertical para Cima (`dir === 0`)**:
  - `y_vel = isRed ? -0x1000 : -0x0A00`
  - Liga `Status_InAir`, limpa `Status_OnObj`.
  - Zera `player_jumping = 0` e `double_jump_flag = 0`.
  - Define `player_routine = 2` e animação de mola `0x10`.
- **Monitores (`Obj_Monitor`)**:
  - `halfW = 25`, altura 16.
  - Se atingido por baixo (`y_vel < 0`), inverte velocidade do jogador `y_vel = -y_vel` e quebra o monitor.
