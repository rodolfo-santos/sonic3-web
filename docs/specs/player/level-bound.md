# Limites de fase e tela do jogador (`Player_LevelBound`)

| Campo | Valor |
|-------|-------|
| Dono | Analista de Disassembly (`docs/KICKOFF.md:87`) |
| Tarefa | D3 (e) — limites e colisões do jogador (`docs/KICKOFF.md:169-172`, `docs/specs/INDEX.md`, seção 6.1) |
| Status | aprovada pela Gerente de Engenharia em 2026-11-07 |
| Atualizado em | 2026-11-07 |
| Fontes | `sonic3k.asm:23204-23253@73de97c`, `s3.asm:20918-20967@73de97c`; `sonic3k.constants.asm:372-375@73de97c`, `sonic3k.constants.asm:703@73de97c`, `sonic3k.constants.asm:707@73de97c`; `sonic3k.asm:28447-28492@73de97c` (equivalente de Tails) |
| Escopo | Bloqueio horizontal preditivo do personagem contra os limites laterais da fase (`Camera_min_X_pos` e `Camera_max_X_pos`), anulação de velocidade horizontal e no solo, e detecção do plano de morte inferior por queda no abismo (`Camera_max_Y_pos`) |

---

## 1. Visão geral e ordem no quadro de física

A sub-rotina `Player_LevelBound` (`sonic3k.asm:23204-23253@73de97c`) é o sensor de contenção perimétrica do jogador. Ela é executada a cada quadro em todos os modos normais de movimentação (em pé no chão, rolando no chão, pulando e caindo no ar) para Sonic, Knuckles e Tails:

- **Momento da chamada (`docs/specs/player/modes.md`):** ocorre logo após o cálculo das acelerações, atrito e projeções direcionais (`Sonic_Move`, `Sonic_RollSpeed`, `Sonic_ChgJumpDir`), e **imediatamente antes** da integração de posição vetorial (`MoveSprite_TestGravity` ou `MoveSprite_TestGravity2`).
- **Natureza preditiva:** antes de permitir que as velocidades sejam integradas na posição, a rotina calcula onde o jogador estaria no próximo quadro. Se a posição projetada violar os limites, a posição inteira é cravada na borda permitida e as velocidades são anuladas no mesmo quadro.

---

## 2. Entradas, saídas e variáveis de RAM

Variáveis padronizadas em `docs/specs/RAM_MAP.md`:

| Símbolo | Endereço | Largura | Formato | Sinal | Significado | Fonte |
|---------|----------|---------|---------|-------|-------------|-------|
| `player_x_pos` | `+$10` | 32 bits | `16.16` | não | Posição horizontal do jogador na fase (palavra alta = pixel inteiro, palavra baixa = fração) | `sonic3k.constants.asm:15@73de97c` |
| `player_y_pos` | `+$14` | 32 bits | `16.16` | não | Posição vertical do jogador na fase (palavra alta = pixel inteiro) | `sonic3k.constants.asm:16@73de97c` |
| `player_x_vel` | `+$18` | 16 bits | `8.8` | sim | Velocidade horizontal em pixels por quadro | `sonic3k.constants.asm:21@73de97c` |
| `player_ground_vel` | `+$1C` | 16 bits | `8.8` | sim | Velocidade tangencial ao solo em pixels por quadro | `sonic3k.constants.asm:51@73de97c` |
| `Camera_min_X_pos` | `$FFEE14` | 16 bits | int | não | Limite horizontal esquerdo da fase (em pixels) | `sonic3k.constants.asm:372@73de97c` |
| `Camera_max_X_pos` | `$FFEE16` | 16 bits | int | não | Limite horizontal direito da câmera na fase (em pixels) | `sonic3k.constants.asm:373@73de97c` |
| `Camera_min_Y_pos` | `$FFEE18` | 16 bits | int | não | Limite superior da câmera (em pixels) | `sonic3k.constants.asm:374@73de97c` |
| `Camera_max_Y_pos` | `$FFEE1A` | 16 bits | int | não | Limite inferior da câmera (em pixels) | `sonic3k.constants.asm:375@73de97c` |
| `Reverse_gravity_flag` | `$FFF7C6` | 8 bits | int | não | Se diferente de zero, a gravidade está invertida | `sonic3k.constants.asm:703@73de97c` |
| `Disable_death_plane` | `$FFF7C9` | 8 bits | int | não | Se diferente de zero, desativa o plano de morte inferior | `sonic3k.asm:23224@73de97c` |

---

## 3. Algoritmo passo a passo

### 3.1. Projeção horizontal preditiva (`sonic3k.asm:23208-23213@73de97c`)

1. Carrega a posição horizontal de 32 bits `player_x_pos` em formato `16.16`.
2. Converte a velocidade horizontal de 16 bits `player_x_vel` em formato `8.8` para 32 bits em formato `16.16` estendendo o sinal e deslocando 8 bits à esquerda:
   `x_vel_1616 = sign_extend_32(player_x_vel) << 8`.
3. Soma para obter a posição projetada:
   `predicted_x = player_x_pos + x_vel_1616`.
4. Extrai a palavra inteira em pixels descartando a parte fracionária:
   `predicted_pixel_x = predicted_x >> 16`.

### 3.2. Teste da borda esquerda (`sonic3k.asm:23214-23217@73de97c`)

1. Carrega o limite mínimo da fase `Camera_min_X_pos` e soma `16` pixels (`$10`):
   `limite_esquerdo = Camera_min_X_pos + 16`.
2. Compara `predicted_pixel_x` contra `limite_esquerdo`:
   - Se `predicted_pixel_x < limite_esquerdo`: o personagem encostou ou tentou ultrapassar a borda esquerda da fase.
   - Desvia imediatamente para a contenção lateral (seção 3.4), definindo a posição de travamento como `limite_esquerdo`.

> [!IMPORTANT]
> **Limite de fase vs. limite de tela visível:**
> A rotina original compara com `Camera_min_X_pos + 16` e **não** com `Camera_X_pos + 16`.
> Durante a corrida normal para a esquerda no meio da fase, a câmera acompanha o jogador suavemente (`MoveCameraX`). O jogador é livre para retroceder enquanto a fase permitir; ele só é fisicamente bloqueado ao atingir o início absoluto da fase (`Camera_min_X_pos + 16`), momento no qual a própria câmera já parou de rolar em `Camera_min_X_pos`.
> A única situação onde a borda esquerda coincide com a tela no meio de uma fase ocorre quando uma rotina de evento/chefe fecha a arena reconfigurando ativamente `Camera_min_X_pos = Camera_X_pos`.

### 3.3. Teste da borda direita (`sonic3k.asm:23218-23221@73de97c`)

1. Carrega o limite máximo de câmera `Camera_max_X_pos` e soma `296` pixels (`$128`):
   `limite_direito = Camera_max_X_pos + 296`.
2. Compara `predicted_pixel_x` contra `limite_direito`:
   - Se `predicted_pixel_x > limite_direito`: o personagem encostou ou tentou ultrapassar o final da fase.
   - Desvia imediatamente para a contenção lateral (seção 3.4), definindo a posição de travamento como `limite_direito`.

> [!NOTE]
> **Origem do valor 296 (`$128`):**
> A tela padrão do Mega Drive em modo H40 tem `320` pixels de largura. Quando a câmera alcança o extremo direito da fase em `Camera_max_X_pos`, o canto direito visível da tela fica em `Camera_max_X_pos + 320`.
> O ponto central do Sonic é travado a `Camera_max_X_pos + 296`, o que posiciona o centro do jogador a exatamente `320 - 296 = 24` pixels da margem direita da tela visível.

### 3.4. Resposta de contenção lateral (`sonic3k.asm:23246-23251@73de97c`)

Quando o jogador atinge qualquer uma das duas bordas laterais (`limite_alvo` sendo `limite_esquerdo` ou `limite_direito`):

1. Trava a coordenada X inteira do jogador no limite:
   `player_x_pos (palavra alta) = limite_alvo`.
2. Zera a parte fracionária (subpixel):
   `player_x_pos (palavra baixa) = 0`.
3. Zera a velocidade horizontal:
   `player_x_vel = 0`.
4. Zera a velocidade no solo:
   `player_ground_vel = 0`.
5. Prossegue em seguida para o teste do limite inferior (seção 3.5).

### 3.5. Teste do limite inferior e plano de morte (`sonic3k.asm:23223-23243@73de97c`)

1. Se `Disable_death_plane != 0` (`sonic3k.asm:23224-23225@73de97c`):
   O teste de morte por abismo é ignorado e a rotina encerra sem aplicar penalidades.
2. **Gravidade normal (`Reverse_gravity_flag == 0`, `sonic3k.asm:23226-23231@73de97c`):**
   - Carrega o limite inferior da câmera `Camera_max_Y_pos` e soma `224` pixels (`$E0`, altura total da tela em NTSC):
     `limite_morte = Camera_max_Y_pos + 224`.
   - Lê a coordenada Y inteira do jogador (`player_y_pos >> 16`).
   - Se `player_y_pos > limite_morte`:
     O jogador caiu abaixo do fundo da fase.
     Executa `Kill_Character` (`sonic3k.asm:23243@73de97c`), causando morte instantânea por queda no abismo.
3. **Gravidade invertida (`Reverse_gravity_flag != 0`, `sonic3k.asm:23237-23240@73de97c`):**
   - Se `player_y_pos < Camera_min_Y_pos`:
     O jogador subiu além do teto da fase.
     Executa `Kill_Character`, causando morte instantânea no abismo invertido.

---

## 4. Vetores de teste sintéticos (`LB-1` a `LB-4`)

Vetores construídos manualmente para validação bit a bit na engine.

### Vetor `LB-1` — Bloqueio na borda esquerda da fase

- **Cenário:** `Camera_min_X_pos = 0`, `Camera_max_X_pos = 10000`, `Camera_max_Y_pos = 1024`, `Disable_death_plane = 0`, `Reverse_gravity_flag = 0`.
- **Estado inicial:** `player_x_pos = 18` pixels (`$0012.0000`), `player_x_vel = -$0400` (-4 px/quadro), `player_ground_vel = -$0400`.
- **Cálculo:**
  1. `predicted_x = 18 - 4 = 14` pixels.
  2. `limite_esquerdo = 0 + 16 = 16` pixels.
  3. Como `14 < 16`, atinge a borda esquerda.
- **Saída esperada:**
  - `player_x_pos = $0010.0000` (16 pixels cravados, subpixel zerado).
  - `player_x_vel = 0`.
  - `player_ground_vel = 0`.

### Vetor `LB-2` — Movimento livre à esquerda no meio da fase

- **Cenário:** Câmera no meio da fase: `Camera_min_X_pos = 0`, `Camera_X_pos = 500`.
- **Estado inicial:** Jogador em `player_x_pos = 505` pixels (`$01F9.0000`), movendo-se para a esquerda a `player_x_vel = -$0600` (-6 px/quadro).
- **Cálculo:**
  1. `predicted_x = 505 - 6 = 499` pixels.
  2. Posição relativa à tela atual: `499 - 500 = -1` pixel (jogador momentaneamente à esquerda da tela visível).
  3. Limite testado: `limite_esquerdo = Camera_min_X_pos + 16 = 16` pixels.
  4. Como `499 >= 16` e `499 <= 10000 + 296`, a rotina **não** bloqueia o jogador!
- **Saída esperada:**
  - `player_x_vel` permanece `-$0600`.
  - `player_ground_vel` permanece inalterado.
  - A movimentação não é interrompida (a câmera acompanhará no mesmo quadro via `MoveCameraX`).

### Vetor `LB-3` — Bloqueio na borda direita da fase

- **Cenário:** `Camera_max_X_pos = 4000` (`$0FA0`).
- **Estado inicial:** `player_x_pos = 4290` pixels (`$10C2.0000`), `player_x_vel = +$0800` (+8 px/quadro), `player_ground_vel = +$0800`.
- **Cálculo:**
  1. `predicted_x = 4290 + 8 = 4298` pixels.
  2. `limite_direito = 4000 + 296 = 4296` pixels.
  3. Como `4298 > 4296`, ultrapassa o limite direito.
- **Saída esperada:**
  - `player_x_pos = $10C8.0000` (4296 pixels cravados, subpixel zerado).
  - `player_x_vel = 0`.
  - `player_ground_vel = 0`.

### Vetor `LB-4` — Morte no abismo (plano de morte inferior)

- **Cenário:** `Camera_max_Y_pos = 800` (`$0320`), `Reverse_gravity_flag = 0`, `Disable_death_plane = 0`.
- **Passo 1 (Antes do abismo):**
  - Jogador cai em `player_y_pos = 1020` pixels.
  - `limite_morte = 800 + 224 = 1024` pixels.
  - Como `1020 <= 1024`, personagem continua vivo.
- **Passo 2 (Morte no abismo):**
  - Jogador cai para `player_y_pos = 1025` pixels.
  - Como `1025 > 1024`, atinge o plano inferior.
  - Aciona imediatamente `Kill_Character`.

---

## 5. Fontes

| Arquivo | Linhas (@73de97c) | Conteúdo |
|---------|-------------------|----------|
| `sonic3k.asm` | `23204-23253` | `Player_LevelBound`: verificação preditiva de X, anulação de velocidades e morte no abismo |
| `sonic3k.asm` | `28447-28492` | `Tails_Check_Screen_Boundaries`: implementação espelhada idêntica para Tails |
| `sonic3k.asm` | `30670, 30703` | Chamadas diretas a `Player_LevelBound` por Knuckles nos modos normal, aéreo e planar |
| `s3.asm` | `20918-20967` | Equivalente idêntico no Sonic 3 sozinho |
| `sonic3k.constants.asm` | `372-375` | Endereços de RAM dos limites de câmera (`Camera_min_X_pos`, `Camera_max_X_pos`, etc.) |
| `sonic3k.constants.asm` | `703, 707` | Flags de gravidade invertida e controle travado |
