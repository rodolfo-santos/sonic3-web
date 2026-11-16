# Inimigos da Angel Island Ato 1, Colisão de Objetos, Dano, Perda de Anéis, Morte e Pontuação

| Campo | Valor |
|-------|-------|
| Rotinas | `Obj_Bloominator` (`sonic3k.asm:182360-182456@73de97c`), `Obj_Rhinobot` (`sonic3k.asm:182458-182780@73de97c`), `Obj_MonkeyDude` (`sonic3k.asm:182783-183408@73de97c`), `Obj_CaterKillerJr` (`sonic3k.asm:183410-183608@73de97c`), `Obj_Spikes` (`sonic3k.asm:48965-49350@73de97c`), `TouchResponse` / `ShieldTouchResponse` (`sonic3k.asm:20646-21339@73de97c`), `HurtCharacter` (`sonic3k.asm:21101-21170@73de97c`), `Kill_Character` (`sonic3k.asm:21172-21195@73de97c`), `Obj_Bouncing_Ring` (`sonic3k.asm:35560-35748@73de97c`), `GiveRing` (`sonic3k.asm:35490-35556@73de97c`), `HUD_AddToScore` (`sonic3k.asm:17681-17702@73de97c`), `Obj_Explosion` (`sonic3k.asm:42197-42249@73de97c`), `Obj_EnemyScore` (`sonic3k.asm:61415-61430@73de97c`) |
| Endereços de entrada | IDs de objeto no conjunto S3&K (`Levels/Misc/Object pointers - SK Set 1.asm:9,141-144@73de97c`): `Obj_Spikes` = `$08` (8), `Obj_Bloominator` = `$8C` (140), `Obj_Rhinobot` = `$8D` (141), `Obj_MonkeyDude` = `$8E` (142), `Obj_CaterKillerJr` = `$8F` (143). No conjunto Sonic 3 isolado (`Levels/Misc/Object pointers - S3 Set.asm:9,130-132,160@73de97c`): `$08`, `$81` (129), `$82` (130), `$83` (131) e `$9F` (159) |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-16 |
| Chamada por | Laço de execução de objetos (`Run_Objects`) e passo final de `Sonic_Control` (`sonic3k.asm:22058@73de97c`) |
| Chama | `MoveSprite`, `MoveSprite2`, `MoveSprite_LightGravity`, `ObjCheckFloorDist2`, `RingCheckFloorDist`, `SolidObjectFull`, `Player_TouchFloor`, `SonicKnux_DoLevelCollision`, `AllocateObject`, `Play_SFX`, `Play_Music` |

## Propósito

Especificar o comportamento completo dos quatro inimigos (badniks) e dos espinhos da Angel Island Ato 1, o sistema de detecção de colisão entre jogador e objetos (`TouchResponse` e `ShieldTouchResponse`), a resolução de ataque versus dano (`HurtCharacter`), o espalhamento e coleta de anéis perdidos (`Obj_Bouncing_Ring`), a rotina de morte e reinício de fase (`Kill_Character`), e a progressão de pontos em cadeia (`Chain_bonus_counter`), placar (`Score`) e vidas extras (`Life_count`).

---

## Entradas e Estado de RAM

Nomes padronizados conforme `docs/specs/RAM_MAP.md` e `sonic3k.constants.asm`:

| Variável | Endereço / Offset | Largura e Sinal | Formato | Papel nas rotinas | Fonte |
|----------|-------------------|-----------------|---------|-------------------|-------|
| `player_routine` | `+$05` (`$FFB005`) | 8 bits, sem sinal | inteiro | `2` = controle normal, `4` = ferido em recuo aéreo, `6` = morto caindo, `8` = aguardando reinício | `sonic3k.constants.asm:20@73de97c`; `sonic3k.asm:21928-21936@73de97c` |
| `player_x_pos` | `+$10` (`$FFB010`) | 32 bits, sem sinal | 16.16 | Posição horizontal do jogador | `sonic3k.constants.asm:15@73de97c` |
| `player_y_pos` | `+$14` (`$FFB014`) | 32 bits, sem sinal | 16.16 | Posição vertical do jogador | `sonic3k.constants.asm:16@73de97c` |
| `player_x_vel` | `+$18` (`$FFB018`) | 16 bits, com sinal | 8.8 | Velocidade horizontal do jogador | `sonic3k.constants.asm:21@73de97c` |
| `player_y_vel` | `+$1A` (`$FFB01A`) | 16 bits, com sinal | 8.8 | Velocidade vertical do jogador | `sonic3k.constants.asm:22@73de97c` |
| `player_ground_vel` | `+$1C` (`$FFB01C`) | 16 bits, com sinal | 8.8 | Velocidade tangencial no solo | `sonic3k.constants.asm:51@73de97c` |
| `player_y_radius` | `+$1E` (`$FFB01E`) | 8 bits, sem sinal | pixels | Metade da altura de colisão do jogador (`19` em pé, `14` rolando) | `sonic3k.constants.asm:23@73de97c` |
| `player_x_radius` | `+$1F` (`$FFB01F`) | 8 bits, sem sinal | pixels | Metade da largura de colisão do jogador (`9` em pé, `7` rolando) | `sonic3k.constants.asm:24@73de97c` |
| `player_anim` | `+$20` (`$FFB020`) | 8 bits, sem sinal | id | `2` = rolando, `9` = Spin Dash, `24` (`$18`) = morte, `26` (`$1A`) = dano | `sonic3k.constants.asm:25@73de97c` |
| `player_status` | `+$2A` (`$FFB02A`) | 8 bits, sem sinal | flags | Bit 0 `facing_left`, bit 1 `in_air`, bit 2 `rolling`, bit 6 `underwater` | `sonic3k.constants.asm:30@73de97c`, `:174-180@73de97c` |
| `player_status_secondary` | `+$2B` (`$FFB02B`) | 8 bits, sem sinal | flags | Bit 0 `shield`, bit 1 `invincible`, bit 2 `speed_shoes`, bit 4 `fire_shield`, bit 5 `lightning_shield`, bit 6 `bubble_shield` | `sonic3k.constants.asm:54@73de97c`, `:184-190@73de97c` |
| `player_object_control` | `+$2E` (`$FFB02E`) | 8 bits, sem sinal | flags | Se bits 5 ou 7 (`$A0`) estiverem ativos, `TouchResponse` não é executado | `sonic3k.constants.asm:57@73de97c`; `sonic3k.asm:22055-22058@73de97c` |
| `player_double_jump_flag` | `+$2F` (`$FFB02F`) | 8 bits, sem sinal | inteiro | `1` durante o ataque ativo do Insta-Shield (Sonic), voo (Tails) ou planeio (Knuckles) | `sonic3k.constants.asm:58@73de97c` |
| `player_invulnerability_timer` | `+$34` (`$FFB034`) | 8 bits, sem sinal | quadros | Temporizador de invulnerabilidade pós-dano (`120` quadros; cai 1 por quadro) | `sonic3k.constants.asm:62@73de97c` |
| `player_character_id` | `+$38` (`$FFB038`) | 8 bits, sem sinal | inteiro | `0` = Sonic, `1` = Tails, `2` = Knuckles | `sonic3k.constants.asm:66@73de97c` |
| `obj_collision_flags` | `+$28` (SST) | 8 bits, sem sinal | bits | Bits 7..6 = categoria (`$00` inimigo, `$40` especial/item, `$80` danoso, `$C0` gatilho); bits 5..0 = índice de tamanho na tabela `Touch_Sizes` | `sonic3k.constants.asm:35@73de97c` |
| `obj_collision_property` | `+$29` (SST) | 8 bits, sem sinal | inteiro | Contador de acertos de chefe (`boss_hitcount2`) ou flag de toque especial | `sonic3k.constants.asm:36@73de97c`, `:82@73de97c` |
| `obj_shield_reaction` | `+$2B` (SST) | 8 bits, sem sinal | flags | Bit 3 (`$08`) = projétil refletido por escudo; bit 4 (`$10`) = anulado por fogo; bit 5 (`$20`) = anulado por raio; bit 6 (`$40`) = anulado por bolha | `sonic3k.constants.asm:37@73de97c` |
| `Collision_response_list` | `$FFE380` | 128 bytes | lista | Primeiro valor de 16 bits = bytes ocupados (múltiplo de 2, máximo `$007E` = 63 objetos), seguido dos endereços de slot dos objetos | `sonic3k.constants.asm:338@73de97c`; `sonic3k.asm:21236-21245@73de97c` |
| `Chain_bonus_counter` | `$FFF7D0` | 16 bits, sem sinal | inteiro | Contador de cadeia de inimigos destruídos sem tocar o chão (incrementa de 2 em 2) | `sonic3k.constants.asm:710@73de97c` |
| `Restart_level_flag` | `$FFFE02` | 16 bits, sem sinal | flag | Quando recebe `1`, reinicia a fase após a morte | `sonic3k.constants.asm:803@73de97c` |
| `life_count` | `$FFFE12` | 8 bits, sem sinal | inteiro | Quantidade de vidas do Jogador 1 (inicia em `3`) | `sonic3k.constants.asm:816@73de97c` |
| `Time_over_flag` | `$FFFE1A` | 8 bits, sem sinal | flag | Sinaliza morte por tempo esgotado (`9:59:59`) | `sonic3k.constants.asm:822@73de97c` |
| `Extra_life_flags` | `$FFFE1B` | 8 bits, sem sinal | flags | Bit 1 (`$02`) = vida extra de 100 anéis já concedida; bit 2 (`$04`) = vida extra de 200 anéis já concedida | `sonic3k.constants.asm:823@73de97c` |
| `ring_count` | `$FFFE20` | 16 bits, sem sinal | inteiro | Saldo atual de anéis do Jogador 1 (0 a 999) | `sonic3k.constants.asm:828@73de97c` |
| `Score` | `$FFFE26` | 32 bits, sem sinal | inteiro | Pontuação interna em dezenas de pontos (ex.: `10` = 100 pts no HUD; teto `999999` = 9.999.990 pts) | `sonic3k.constants.asm:833@73de97c` |
| `Last_star_post_hit` | `$FFFE2A` | 8 bits, sem sinal | inteiro | Índice do último checkpoint StarPost ativado (`0` = início da fase) | `sonic3k.constants.asm:834@73de97c` |
| `Saved_X_pos` / `Saved_Y_pos` | `$FFFE2E` / `$FFFE30` | 16 bits, sem sinal | pixels | Coordenadas X e Y salvas para renascimento | `sonic3k.constants.asm:839-840@73de97c` |
| `Ring_spill_anim_counter` | `$FFFEB6` | 8 bits, sem sinal | quadros | Tempo de vida restante dos anéis espalhados (`255` até `0`, cai 1 por quadro em `ChangeRingFrame`) | `sonic3k.constants.asm:883@73de97c`; `sonic3k.asm:9717-9727@73de97c` |
| `Ring_spill_anim_frame` | `$FFFEB7` | 8 bits, sem sinal | índice | Quadro de rotação (`0..3`) dos anéis espalhados | `sonic3k.constants.asm:884@73de97c` |
| `Next_extra_life_score` | `$FFFFC0` | 32 bits, sem sinal | inteiro | Próximo limiar de pontuação para vida extra (inicia em `5000` = 50.000 pts e soma `+5000` a cada vida ganha) | `sonic3k.constants.asm:980@73de97c`; `sonic3k.asm:5671@73de97c`, `:17692-17695@73de97c` |

---

## Saídas e Efeitos na RAM

| Variável | O que muda | Em que condição | Fonte |
|----------|------------|-----------------|-------|
| `Chain_bonus_counter` | Soma `+2`; zera (`0`) ao tocar o chão | Destruição de inimigo em `Touch_EnemyNormal`; aterrissagem em `Player_TouchFloor` | `sonic3k.asm:20991-20992@73de97c`, `:24410@73de97c` |
| `Score` | Soma `10`, `20`, `50`, `100` ou `1000` (saturado em `999999`) | Destruição de inimigo via `HUD_AddToScore` | `sonic3k.asm:17684-17689@73de97c`, `:20999-21007@73de97c` |
| `life_count` | Soma `+1` ou subtrai `-1` | `+1` ao atingir 100/200 anéis ou múltiplos de 50.000 pontos; `-1` ao sair da tela na morte | `sonic3k.asm:17695@73de97c`, `:24626@73de97c`, `:35511@73de97c` |
| `player_status_secondary` | Limpa bits de escudo (`status_secondary &= $8E`) ou zera tudo (`0`) | Em `HurtCharacter` (remove escudo) ou `Kill_Character` (zera tudo) | `sonic3k.asm:21124@73de97c`, `:21178@73de97c` |
| `ring_count` e `Extra_life_flags` | Ambos zerados (`0`) | Quando o jogador sofre dano sem escudo tendo `ring_count > 0` | `sonic3k.asm:35658-35660@73de97c` |
| `player_routine` | Muda para `4` (ferido), `6` (morto) ou `8` (reinício/Game Over) | Em `HurtCharacter`, `Kill_Character` e término da queda de morte | `sonic3k.asm:21127@73de97c`, `:21180@73de97c`, `:24622@73de97c` |
| `player_invulnerability_timer` | Recebe `120` (`$78`) no dano e novamente `120` ao pousar do recuo | Em `HurtCharacter` e ao tocar o solo na rotina 4 | `sonic3k.asm:21146@73de97c`, `:24545@73de97c` |

---

## Constantes

| Nome descritivo | Valor (hex) | Valor convertido | Unidade | Fonte |
|-----------------|-------------|------------------|---------|-------|
| Espera inicial do Bloominator | `$001F` | 31 | quadros | `sonic3k.asm:182377@73de97c` |
| Espera entre rajadas do Bloominator | `$0078` | 120 | quadros | `sonic3k.asm:182422@73de97c` |
| Offset Y do esporo do Bloominator | `-$10` | -16 | pixels | `sonic3k.asm:182442@73de97c` |
| Velocidade X do esporo do Bloominator | `±$0100` | ±256 (±1,0) | subpixels/quadro | `sonic3k.asm:182414@73de97c`, `:182443@73de97c` |
| Velocidade Y inicial do esporo | `-$0500` | -1280 (-5,0) | subpixels/quadro | `sonic3k.asm:182443@73de97c` |
| Gravidade padrão de objeto (`MoveSprite`) | `+$0038` | +56 | subpixels/quadro² | `sonic3k.asm:36078@73de97c` |
| Aceleração de patrulha do Rhinobot | `±$0010` | ±16 | subpixels/quadro² | `sonic3k.asm:182480@73de97c` |
| Velocidade máxima de patrulha do Rhinobot | `±$0300` | ±768 (±3,0) | subpixels/quadro | `sonic3k.asm:182481@73de97c` |
| Limiar de derrapagem do Rhinobot | `±$0280` | ±640 (±2,5) | subpixels/quadro | `sonic3k.asm:182650@73de97c`, `:182669@73de97c` |
| Alcance X de detecção do Rhinobot | `$0060` | 96 | pixels | `sonic3k.asm:182699@73de97c` |
| Alcance Y de detecção do Rhinobot | `$0020` | 32 | pixels | `sonic3k.asm:182697@73de97c` |
| Tempo de preparo da investida do Rhinobot | `$0020` | 32 | quadros | `sonic3k.asm:182579@73de97c` |
| Velocidade de investida do Rhinobot | `±$0400` | ±1024 (±4,0) | subpixels/quadro | `sonic3k.asm:182595@73de97c` |
| Passo vertical do MonkeyDude | `$0008` | 8 | pixels | `sonic3k.asm:182840@73de97c`, `:182854@73de97c` |
| Alcance X para arremesso do MonkeyDude | `$0080` | 128 | pixels | `sonic3k.asm:183212@73de97c` |
| Velocidade X do coco do MonkeyDude | `±$0200` | ±512 (±2,0) | subpixels/quadro | `sonic3k.asm:183330@73de97c`, `:183390@73de97c` |
| Velocidade Y inicial do coco | `-$0400` | -1024 (-4,0) | subpixels/quadro | `sonic3k.asm:183390@73de97c` |
| Gravidade leve (`MoveSprite_LightGravity`) | `+$0020` | +32 | subpixels/quadro² | `sonic3k.asm:178444@73de97c` |
| Velocidade X do CaterKillerJr | `±$0100` | ±256 (±1,0) | subpixels/quadro | `sonic3k.asm:183429@73de97c`, `:183535@73de97c` |
| Aceleração vertical do CaterKillerJr | `$0008` | 8 | subpixels/quadro² | `sonic3k.asm:183439@73de97c`, `:183456@73de97c` |
| Amplitude vertical curta do CaterKillerJr | `$0080` | 128 (0,5) | subpixels/quadro | `sonic3k.asm:183436@73de97c` |
| Amplitude vertical longa do CaterKillerJr | `$0100` | 256 (1,0) | subpixels/quadro | `sonic3k.asm:183453@73de97c` |
| Raio da caixa do escudo e Insta-Shield | `$0018` | 24 (caixa 48×48) | pixels | `sonic3k.asm:20663-20666@73de97c`, `:21258-21261@73de97c` |
| Velocidade de deflexão de projétil por escudo | `$0800` | 2048 (8,0) | subpixels/quadro | `sonic3k.asm:21076@73de97c`, `:21331@73de97c` |
| Velocidade X de recuo de dano (fora d'água) | `±$0200` | ±512 (±2,0) | subpixels/quadro | `sonic3k.asm:21131@73de97c` |
| Velocidade Y de recuo de dano (fora d'água) | `-$0400` | -1024 (-4,0) | subpixels/quadro | `sonic3k.asm:21130@73de97c` |
| Velocidade X de recuo de dano (na água) | `±$0100` | ±256 (±1,0) | subpixels/quadro | `sonic3k.asm:21135@73de97c` |
| Velocidade Y de recuo de dano (na água) | `-$0200` | -512 (-2,0) | subpixels/quadro | `sonic3k.asm:21134@73de97c` |
| Gravidade de recuo de dano (fora d'água) | `+$0030` | +48 | subpixels/quadro² | `sonic3k.asm:24491@73de97c` |
| Gravidade de recuo de dano (na água) | `+$0010` | +16 (`$30 - $20`) | subpixels/quadro² | `sonic3k.asm:24491-24494@73de97c` |
| Tempo de invulnerabilidade pós-dano | `$78` | 120 | quadros | `sonic3k.asm:21146@73de97c`, `:24545@73de97c` |
| Limiar de invulnerabilidade para coletar anéis | `$5A` | 90 | quadros | `sonic3k.asm:18481@73de97c`, `:20828@73de97c` |
| Limite máximo de anéis espalhados | `$0020` | 32 | anéis | `sonic3k.asm:35603@73de97c` |
| Duração dos anéis espalhados | `$FF` | 255 | quadros | `sonic3k.asm:35631@73de97c` |
| Gravidade do anel quicando | `+$0018` | +24 | subpixels/quadro² | `sonic3k.asm:35667@73de97c` |
| Velocidade Y inicial de morte (`Kill_Character`) | `-$0700` | -1792 (-7,0) | subpixels/quadro | `sonic3k.asm:21185@73de97c` |
| Limite inferior da tela para fim da morte | `+$0100` | +256 | pixels | `sonic3k.asm:24601@73de97c` |
| Atraso para reiniciar após sair da tela | `$003C` | 60 | quadros | `sonic3k.asm:24623@73de97c` |

Conversões feitas com: `printf '%d\n' 0x8C 0x8D 0x8E 0x8F 0x18 0x20 0x30 0x38 0x40 0x60 0x78 0x80 0x100 0x200 0x280 0x300 0x400 0x500 0x700 0x800`.

---

## Comportamento

### 1. Badniks da Angel Island Ato 1 e Espinhos

#### 1.1. `Obj_Bloominator` — Planta Carnívora Atiradora (`sonic3k.asm:182360-182456@73de97c`)

1. **Inicialização (`routine = 0` → `2`):**
   - Configura `width_pixels = 12` (`$0C`), `height_pixels = 24` (`$18`), prioridade `$0200` e `collision_flags = $23` (categoria `00` inimigo vulnerável; índice de tamanho `$23` na tabela `Touch_Sizes`, correspondente a raio horizontal `12` px e raio vertical `24` px, `sonic3k.asm:20785@73de97c`, `:182430@73de97c`).
   - Inicializa o temporizador de espera `offset $2E = 31` (`$001F` quadros, `sonic3k.asm:182377@73de97c`).
2. **Espera (`routine = 2`, `sonic3k.asm:182384-182387@73de97c`):**
   - Enquanto o objeto não estiver visível na tela (bit 7 de `render_flags` igual a 0), aguarda sem decrementar o temporizador.
   - Quando visível na tela, decrementa `offset $2E` em `1` por quadro (`Obj_Wait`). Quando o contador fica negativo, avança para `routine = 4` e inicia o script de animação de disparo (`sonic3k.asm:182390-182394@73de97c`).
3. **Animação e Disparo de Esporos (`routine = 4`, `sonic3k.asm:182397-182424@73de97c`):**
   - Executa o script de pares `(quadro, duração)` em `sonic3k.asm:182444-182454@73de97c`:
     - Passo 0: quadro `0` por `8` quadros (`7 + 1`).
     - Passo 2: quadro `1` por `10` quadros (`9 + 1`).
     - Passo 4: quadro `2` por `5` quadros (`4 + 1`).
     - Passo 6: entra no quadro `3` por `5` quadros (`4 + 1`) — **no exato quadro de transição para o índice de byte `6`, dispara o 1º esporo**.
     - Passo 8: quadro `0` por `10` quadros (`9 + 1`).
     - Passo 10: quadro `1` por `10` quadros (`9 + 1`).
     - Passo 12: quadro `2` por `5` quadros (`4 + 1`).
     - Passo 14 (`$0E`): entra no quadro `3` por `5` quadros (`4 + 1`) — **no exato quadro de transição para o índice de byte `14`, dispara o 2º esporo**.
     - Passo 16: quadro `0` por `1` quadro, seguido do comando `$F4` que encerra a sequência, retorna para `routine = 2` e define `offset $2E = 120` quadros (`2 * 60`, `sonic3k.asm:182420-182424@73de97c`).
4. **Projétil Esporo (`sonic3k.asm:182348-182358@73de97c`, `:182405-182417@73de97c`, `:182431-182443@73de97c`):**
   - A cada disparo, toca o efeito sonoro `sfx_Projectile` (`$4D`) e cria um objeto filho na posição `(obj_x_pos, obj_y_pos - 16)`.
   - Atributos do esporo: `width_pixels = 8`, `height_pixels = 8`, `mapping_frame = 4`, `collision_flags = $98` (categoria `10` danoso ao jogador; índice de tamanho `$18` = raio `4 × 4` px, `sonic3k.asm:20774@73de97c`), e bit 3 de `shield_reaction` ligado (`$08`, rebote por escudos).
   - O Bloominator incrementa seu contador de disparos `offset $39` em `+1`:
     - No 1º esporo (`offset $39` ímpar, bit 0 = 1): inverte `x_vel` para `-$0100` (`-1,0` px/quadro, para a esquerda) e `y_vel = -$0500` (`-5,0` px/quadro).
     - No 2º esporo (`offset $39` par, bit 0 = 0): mantém `x_vel = +$0100` (`+1,0` px/quadro, para a direita) e `y_vel = -$0500` (`-5,0` px/quadro).
   - A cada quadro, o esporo move-se via `MoveSprite` (gravidade `+$0038` = 56 subpixels/quadro²) e é descartado ao sair dos limites horizontais ou verticais da tela (`Sprite_CheckDeleteTouchXY`).

#### 1.2. `Obj_Rhinobot` — Rinoceronte Sobre Rodas (`sonic3k.asm:182458-182780@73de97c`)

1. **Inicialização (`routine = 0` → `2`):**
   - Configura `width_pixels = 20` (`$14`), `height_pixels = 16` (`$10`), `x_radius = 8`, `y_radius = 16` (`$10`), prioridade `$0280`, e `collision_flags = $0B` (categoria `00` inimigo vulnerável; índice `$0B` = raio `8 × 8` px em `Touch_Sizes`, `sonic3k.asm:20761@73de97c`).
   - Se nascer virado para a esquerda (bit 0 de `render_flags` == 0): define aceleração `offset $40 = -$0010` (`-16` subpixels/quadro²), velocidade-alvo `offset $3E = -$0300` (`-3,0` px/quadro), e bits 2 e 3 de `offset $38` desligados (`0`).
   - Se nascer virado para a direita (bit 0 de `render_flags` == 1): define aceleração `offset $40 = +$0010`, velocidade-alvo `offset $3E = +$0300`, e liga os bits 2 e 3 de `offset $38` (`sonic3k.asm:182480-182493@73de97c`).
2. **Patrulha, Aceleração e Derrapagem (`routine = 2`, `sonic3k.asm:182496-182505@73de97c`, `:182548-182690@73de97c`):**
   - A cada quadro em patrulha:
     1. **Detecção do jogador (`sonic3k.asm:182695-182717@73de97c`):** calcula a distância ao jogador mais próximo (`Find_SonicTails`). Se `abs(dy) <= 32` px (`$0020`), `abs(dx) <= 96` px (`$0060`) e o jogador estiver **na frente** da direção atual do Rhinobot (bit 3 de `offset $38` indica 0 = esquerda, 1 = direita), cancela a patrulha e entra na preparação de investida (`routine = 4`).
     2. **Verificação de piso e borda (`sonic3k.asm:182723-182747@73de97c`):** sonda a distância ao chão 4 pixels à frente do centro (`x_pos - 4` se olhando à esquerda, `x_pos + 4` se olhando à direita) via `ObjCheckFloorDist2`. Se a distância ao piso estiver entre `-1` e `+11` pixels inclusive (`-1 <= d1 < 12`), soma `d1` a `obj_y_pos` (acompanhando rampas). Se estiver fora dessa faixa (degrau íngreme ou beirada de abismo), zera `x_vel = 0` e `y_vel = 0`, inverte imediatamente a direção de olhar (alterna bit 3 de `offset $38` e bit 0 de `render_flags`) e reinicia o ciclo de aceleração para o lado oposto (`sonic3k.asm:182564-182573@73de97c`).
     3. **Integração de velocidade e reversão (`sonic3k.asm:182501-182505@73de97c`, `:182613-182632@73de97c`):**
        - Soma a aceleração `offset $40` (`±$0010`) a `obj_x_vel` e move horizontalmente com `MoveSprite2`.
        - **Fase 1 (Acelerando até `±$0300`):** quando `obj_x_vel` atinge a velocidade-alvo `offset $3E` (`-$0300` indo à esquerda ou `+$0300` indo à direita), alterna o bit 2 de `offset $38` e inverte o sinal de `offset $40` (passando a desacelerar no sentido contrário) e de `offset $3E` (`sonic3k.asm:182548-182553@73de97c`).
        - **Fase 2 (Freando / Derrapando de `±$0300` até `0`):** enquanto a velocidade cai em módulo rumo a zero, quando `abs(x_vel) <= $0280` (`640` subpixels/quadro), muda para o quadro de derrapagem (`mapping_frame = 2`), toca `sfx_Blast` (`$48`) uma vez (controlado pelo bit 1 de `offset $38`) e cria o objeto de poeira traseira (`sonic3k.asm:182648-182690@73de97c`). Quando `obj_x_vel` chega exatamente a `0`, alterna o bit 3 de `offset $38` e o bit 0 de `render_flags` (virando para o outro lado) e passa à Fase 1 na nova direção (`sonic3k.asm:182556-182561@73de97c`).
3. **Preparação e Investida Rápida (`routine = 4` e `6`, `sonic3k.asm:182508-182516@73de97c`, `:182576-182608@73de97c`):**
   - Ao detectar o jogador (`routine = 4`): define `mapping_frame = 0`, toca `sfx_Blast`, cria poeira de arrancada e aguarda `32` quadros (`offset $2E = $0020`) parado.
   - Ao expirar os 32 quadros (`routine = 6`): define velocidade constante de investida `obj_x_vel = -$0400` (se olhando para a esquerda, bit 3 == 0) ou `+$0400` (se olhando para a direita, bit 3 == 1).
   - Em `routine = 6`, move-se a `±4,0` px/quadro verificando o piso 4 pixels à frente a cada quadro. Assim que encontrar uma borda ou parede fora da faixa `[-1, +11]` px, zera a velocidade, inverte a orientação e retorna ao estado normal de patrulha (`routine = 2`, `sonic3k.asm:182605-182608@73de97c`).

#### 1.3. `Obj_MonkeyDude` — Macaco no Coqueiro (`sonic3k.asm:182783-183408@73de97c`)

1. **Inicialização (`routine = 0` → `2`):**
   - Configura `width_pixels = 32` (`$20`), `height_pixels = 32` (`$20`), prioridade `$0280`, e `collision_flags = $0B` (categoria `00` inimigo vulnerável; tamanho `8 × 8` px, `sonic3k.asm:183354-183358@73de97c`).
   - Calcula o número de passos verticais a partir de `obj_subtype`: divide `subtype` por 4 (`subtype = subtype >> 2`) e inicializa o contador de passos `offset $39 = subtype >> 1` (`sonic3k.asm:182800-182805@73de97c`).
   - Inicializa o temporizador de parada `offset $2E = 59` (`60 - 1` quadros) e cria a cadeia de objetos filhos do braço articulado (`5` elos de raio 8 px com `MoveSprite_CircularSimple` e a mão na ponta, `sonic3k.asm:182809-182818@73de97c`, `:183371-183382@73de97c`).
2. **Ciclo de Espera e Escalada no Tronco (`routine = 2` e `4`, `sonic3k.asm:182820-182867@73de97c`):**
   - Em `routine = 2`: anima os quadros `0` e `1` (duração 8 quadros cada) enquanto decrementa `offset $2E` por 60 quadros; ao terminar, avança para `routine = 4`.
   - Em `routine = 4`: alterna entre os quadros `0` e `2` a cada 8 quadros. A cada avanço de quadro da animação (`d2 != 0`):
     - Se estiver descendo (bit 2 de `offset $38` == 0) e `mapping_frame == 0`: soma `+8` pixels a `obj_y_pos`, decrementa `offset $39` em `1` e, quando `offset $39 == 1`, inverte o sentido (bit 2 de `offset $38`), recarrega `offset $39 = subtype`, define `offset $2E = 59` e volta para `routine = 2`.
     - Se estiver subindo (bit 2 de `offset $38` == 1) e `mapping_frame == 2`: decrementa `offset $39` em `1`; se não chegou a zero, subtrai `-8` pixels de `obj_y_pos`; se chegou a zero, inverte o sentido e volta para `routine = 2`.
3. **Movimento do Braço e Arremesso de Coco (`sonic3k.asm:182915-183332@73de97c`):**
   - O braço balança em ângulo e, quando o jogador entra a menos de `128` pixels horizontalmente (`$0080`) do lado para o qual o MonkeyDude está virado (`sonic3k.asm:183210-183226@73de97c`), inicia o movimento de arremesso.
   - No ponto de lançamento (`sonic3k.asm:183293-183332@73de97c`), se ainda não lançou o coco neste ciclo (bit 0 de `offset $38` == 0):
     - Liga o bit 0 de `offset $38`, toca `sfx_MissileThrow` (`$50`) e cria o projétil coco (`sonic3k.asm:183383-183390@73de97c`).
     - Atributos do coco: `collision_flags = $98` (categoria `10` danoso; tamanho `4 × 4` px), bit 3 de `shield_reaction` ligado (`$08`, rebote por escudos), velocidade inicial `x_vel = -$0200` (`-2,0` px/quadro para a esquerda, ou `+$0200` se o macaco estiver virado para a direita) e `y_vel = -$0400` (`-4,0` px/quadro para cima), sofrendo gravidade leve a cada quadro (`MoveSprite_LightGravity`, `+$0020` = 32 subpixels/quadro²).

#### 1.4. `Obj_CaterKillerJr` — Lagarta Segmentada (`sonic3k.asm:183410-183608@73de97c`)

1. **Composição e Atributos (`sonic3k.asm:183426-183441@73de97c`, `:183571-183601@73de97c`):**
   - **Cabeça (objeto pai):** `width_pixels = 8`, `height_pixels = 8`, `collision_flags = $17` (categoria `00` inimigo vulnerável; índice `$17` = raio `8 × 8` px, `sonic3k.asm:20773@73de97c`).
   - **Corpo (6 objetos filhos criados por `CreateChild3_NormalRepeated`):**
     - Segmentos 1 a 3 (`subtype = 0, 2, 4`): `mapping_frame = 1`, `collision_flags = $97` (categoria `10` **danoso ao toque mesmo atacando sem invencibilidade**; índice `$17` = raio `8 × 8` px).
     - Segmento 4 (`subtype = 6`): `mapping_frame = 2`, `collision_flags = $97` (categoria `10` danoso; raio `8 × 8` px).
     - Segmentos 5 e 6 (`subtype = 8, 10`): `mapping_frame = 3`, `collision_flags = $98` (categoria `10` danoso; raio `4 × 4` px).
   - Cada segmento filho aguarda inicialmente `64 - ((subtype + 2) * 4)` quadros antes de iniciar o movimento idêntico ao da cabeça (`sonic3k.asm:183519-183536@73de97c`), criando o efeito de ondulação defasada ao longo do corpo.
2. **Movimento Ondulatório (`routine = 4, 6, 8`, `sonic3k.asm:183433-183480@73de97c`, `:177942-178029@73de97c`):**
   - Velocidade horizontal constante inicial: `x_vel = -$0100` (`-1,0` px/quadro).
   - **Fase A (`routine = 4`, 3 meios-ciclos curtos):** inicia com `y_vel = +$0080`, limite vertical `offset $3E = $0080`, aceleração vertical `offset $40 = $0008` e contador de meios-ciclos `offset $39 = 3`. A cada quadro, `Swing_UpAndDown_Count` soma `-$0008` (subindo) ou `+$0008` (descendo) a `y_vel`; ao atingir `±$0080`, inverte a direção vertical e decrementa `offset $39`. Quando `offset $39` fica negativo (após 4 inversões), avança para `routine = 6`.
   - **Fase B (`routine = 6`, 1 meio-ciclo de arco amplo e inversão horizontal):** define `y_vel = +$0100`, limite `offset $3E = $0100` e aceleração `offset $40 = $0008`. Quando `Swing_UpAndDown` atinge o pico de `-$0100`, avança para `routine = 8`, **inverte `x_vel = -x_vel`** (`+$0100` / `-$0100`) e alterna o bit 0 de `render_flags` (virando a lagarta para o lado oposto).
   - **Fase C (`routine = 8`, retorno ao ciclo curto):** continua `Swing_UpAndDown` até completar a descida do arco amplo (`+$0100`), onde reinicia a Fase A (`routine = 4` com `offset $39 = 3`).
3. **Destruição em Cadeia dos Segmentos (`Child_DrawTouch_Sprite_FlickerMove`, `sonic3k.asm:178207-178227@73de97c`):**
   - Cada segmento filho verifica a cada quadro o bit 7 de `status` do objeto pai (a cabeça). Quando a cabeça é destruída pelo jogador (bit 7 de `status` do pai ligado), cada segmento limpa seu `collision_flags = 0`, muda seu código para `Obj_FlickerMove` (caindo sob gravidade `MoveSprite` e piscando em quadros alternados) e recebe velocidade de dispersão.

#### 1.5. `Obj_Spikes` — Espinhos Sólidos Estáticos e Móveis (`sonic3k.asm:48965-49350@73de97c`)

1. **Dimensões e Orientação (`sonic3k.asm:48953-49010@73de97c`):**
   - O nibble alto de `obj_subtype` (`(subtype >> 4) & $0F`) seleciona a largura e a altura na tabela de 8 entradas (`sonic3k.asm:48953-48961@73de97c`):
     - Índices `0..3` (espinhos verticais apontando para cima ou para baixo): `height_pixels = 16` (`$10`) e `width_pixels` igual a `16`, `32`, `48` ou `64` pixels (`$10, $20, $30, $40`).
     - Índices `4..7` (espinhos horizontais apontando para os lados): `width_pixels = 16` (`$10`) e `height_pixels` igual a `16`, `32`, `48` ou `64` pixels.
2. **Colisão Sólida e Direção de Dano (`sonic3k.asm:49051-49143@73de97c`, `:49240-49260@73de97c`):**
   - A cada quadro, executa `SolidObjectFull` com semilargura `d1 = width_pixels + 11` (`+$0B`), semialtura no ar `d2 = height_pixels` e semialtura no solo `d3 = height_pixels + 1`.
   - Verifica se o jogador tocou a face pontiaguda:
     - **Verticais para cima (`indices 0..3`, sem flip Y efetivo):** fere quando o jogador pisa sobre o objeto (bits `p1_standing` / `p2_standing` de `status`).
     - **Horizontais (`indices 4..7`):** fere quando o jogador empurra lateralmente o objeto (bits laterais em `d6` retornados por `SolidObjectFull`).
     - **Verticais invertidos para baixo (`indices 0..3`, com flip Y efetivo considerando `reverse_gravity_flag`):** fere quando o jogador colide por baixo contra o fundo do objeto.
   - **Aplicação do dano de espinho (`sonic3k.asm:49240-49260@73de97c`):**
     - Se `Status_Invincible == 0`, `player_invulnerability_timer == 0` e `player_routine < 4`:
       - Desfaz um passo de movimento vertical subtraindo `(player_y_vel << 8)` de `player_y_pos` (32 bits).
       - Chama `HurtCharacter` passando o espinho como objeto causador (o que seleciona o efeito sonoro `sfx_SpikeHit` = `$37`, mesmo se o jogador morrer sem anéis).
3. **Movimento Retrátil (`sonic3k.asm:49266-49338@73de97c`):**
   - O nibble baixo de `obj_subtype` (`subtype & $0F`):
     - `0`: estático.
     - `1`: desloca-se verticalmente em `y_pos = base_y + (offset_34 >> 8)`.
     - `2`: desloca-se horizontalmente em `x_pos = base_x + (offset_34 >> 8)`.
   - Nos modos `1` e `2`, aguarda `60` quadros (`offset $38 = 60`), toca `sfx_SpikeMove` (`$52` se na tela) e avança/recua `offset $34` em passos de `$0800` (`8` px/quadro) entre `$0000` (`0` px) e `$2000` (`32` px) em `4` quadros, aguardando novamente `60` quadros em cada extremidade.

---

### 2. Colisão Jogador-Objeto (`TouchResponse` e `ShieldTouchResponse`, `sonic3k.asm:20646-21339@73de97c`)

Executado ao final de `Sonic_Control` quando `(player_object_control & $A0) == 0`:

1. **Coleta de Anéis Estáticos:** chama `Test_Ring_Collisions` (`sonic3k.asm:20648@73de97c`).
2. **Deflexão Preventiva por Escudo (`ShieldTouchResponse`, `sonic3k.asm:20649@73de97c`, `:21252-21339@73de97c`):**
   - Se o jogador possuir qualquer escudo (`(player_status_secondary & $71) != 0`), define uma caixa de proteção de `48 × 48` pixels centrada no jogador: `left = player_x_pos - 24`, `top = player_y_pos - 24`, `width = 48`, `height = 48`.
   - Percorre `Collision_response_list` procurando objetos danosos (`(obj_collision_flags & $C0) == $80`) que tenham o bit 3 de `obj_shield_reaction` ativo (`(obj_shield_reaction & $08) != 0`).
   - Se houver superposição de caixas, calcula o vetor `(dx = player_x_pos - obj_x_pos, dy = player_y_pos - obj_y_pos)`, obtém o ângulo via `GetArcTan` e seno/cosseno via `GetSineCosine`, e rebate o projétil na direção oposta com velocidade de magnitude `$0800` (`8,0` px/quadro):
     - `obj_x_vel = (cos(angle) * -$0800) >> 8`
     - `obj_y_vel = (sin(angle) * -$0800) >> 8`
     - Zera `obj_collision_flags = 0` para que o projétil refletido não cause mais dano.
3. **Determinação da Hitbox do Jogador (`sonic3k.asm:20650-20690@73de97c`):**
   - **Modo Ataque Insta-Shield:** se `player_character_id == 0` (Sonic), sem escudos nem invencibilidade (`(player_status_secondary & $73) == 0`) e `player_double_jump_flag == 1`:
     - Salva `player_status_secondary`, liga temporariamente o bit 1 (`Status_Invincible`) durante a varredura de `Touch_Process`, e usa a hitbox expandida de `48 × 48` pixels: `left = player_x_pos - 24`, `top = player_y_pos - 24`, `width = 48`, `height = 48`. Ao terminar `Touch_Process`, restaura o bit `Status_Invincible` ao estado original.
   - **Modo Normal:**
     - `left = player_x_pos - 8`, `width = 16` (`$0010` pixels).
     - `half_h = player_y_radius - 3` (`16` px em pé quando `y_radius = 19`; `11` px rolando quando `y_radius = 14`).
     - `top = player_y_pos - half_h`, `height = half_h * 2` (`32` px em pé; `22` px rolando).
4. **Teste de Superposição AABB (`Touch_Width` e `Touch_Height`, `sonic3k.asm:20710-20807@73de97c`):**
   - Para cada objeto em `Collision_response_list` com `obj_collision_flags != 0`:
     - Extrai `size_idx = obj_collision_flags & $3F` e lê `(obj_w, obj_h)` da tabela `Touch_Sizes`.
     - Há colisão horizontal e vertical quando os intervalos `[left, left + width]` e `[obj_x_pos - obj_w, obj_x_pos + obj_w]`, bem como `[top, top + height]` e `[obj_y_pos - obj_h, obj_y_pos + obj_h]`, se interceptam.
5. **Resolução por Categoria (`Touch_ChkValue`, `sonic3k.asm:20809-21100@73de97c`):**
   - **Categoria `01` (`$40`, Monitor ou Item Coletável):**
     - Se `size_idx == 6` (`$46`): chama `Touch_Monitor` (detalhado em `docs/specs/player/shields-powerups.md`).
     - Caso contrário (ex.: anel quicando `$47`): se `player_invulnerability_timer < 90`, define `obj_routine = 4` para coletar o item; se `>= 90`, ignora.
   - **Categoria `00` (`$00`, Inimigo — `Touch_Enemy`):**
     - O jogador está **atacando** se pelo menos uma condição for verdadeira:
       1. Bit 1 (`Status_Invincible`) de `player_status_secondary` == 1 (inclui Invencibilidade, Super/Hyper e quadro ativo do Insta-Shield).
       2. `player_anim == 9` (carregando Spin Dash) ou `player_anim == 2` (rolando no solo ou no pulo).
       3. Knuckles (`character_id == 2`) planando ou deslizando (`double_jump_flag == 1` ou `3`).
       4. Tails (`character_id == 1`) voando fora d'água (`double_jump_flag != 0` e `Status_Underwater == 0`) atingindo o inimigo por baixo com as hélices da cauda (`sonic3k.asm:20930-20943@73de97c`).
     - **Se o jogador NÃO estiver atacando:** desvia para `Touch_ChkHurt` (sofre dano).
     - **Se o jogador estiver atacando um badnik normal (`boss_hitcount2 == 0`, `Touch_EnemyNormal`, `sonic3k.asm:20981-21030@73de97c`):**
       1. Liga o bit 7 de `obj_status` (sinalizando destruição para objetos filhos) e limpa o bit na tabela de persistência/respawn.
       2. Lê `bonus_idx = Chain_bonus_counter` e soma `+2` a `Chain_bonus_counter`:
          - Satura o índice de leitura em `6`: `table_idx = min(bonus_idx, 6)`.
          - Consulta `Enemy_Points` (`sonic3k.asm:21028-21029@73de97c`):
            - `bonus_idx == 0` (1º inimigo da cadeia): `10` (`100` pontos exibidos), `objoff_3E = 0`.
            - `bonus_idx == 2` (2º inimigo): `20` (`200` pontos exibidos), `objoff_3E = 2`.
            - `bonus_idx == 4` (3º inimigo): `50` (`500` pontos exibidos), `objoff_3E = 4`.
            - `bonus_idx >= 6` (4º ao 15º inimigo): `100` (`1.000` pontos exibidos), `objoff_3E = 6`.
          - Se o novo `Chain_bonus_counter >= 32` (`16 * 2`, a partir do 16º inimigo consecutivo sem tocar o chão): substitui o bônus por `1000` (`10.000` pontos exibidos) e `objoff_3E = $000A` (`sonic3k.asm:21000-21004@73de97c`).
       3. Chama `HUD_AddToScore` para somar os pontos a `Score`.
       4. Transforma o slot do inimigo em `Obj_Explosion` (`obj_routine = 0`), que toca `sfx_Break` (`$3D`), cria um `Obj_Animal` e este instancia `Obj_EnemyScore` com `mapping_frame = objoff_3E >> 1` (`0` = 100, `1` = 200, `2` = 500, `3` = 1000, `5` = 10000), subindo com `y_vel = -$0300` e gravidade `+$0018` até `y_vel >= 0` (`sonic3k.asm:42210-42248@73de97c`, `:61116-61124@73de97c`, `:61415-61430@73de97c`).
       5. **Rebote vertical do jogador ao destruir o inimigo (`sonic3k.asm:21010-21026@73de97c`):**
          - Se `player_y_vel < 0` (jogador subindo): soma `+$0100` a `player_y_vel` (desacelera a subida).
          - Se `player_y_vel >= 0` e `player_y_pos >= obj_y_pos` (centro do jogador na mesma altura ou abaixo do centro do inimigo): subtrai `-$0100` de `player_y_vel`.
          - Se `player_y_vel >= 0` e `player_y_pos < obj_y_pos` (jogador caindo por cima do inimigo): inverte `player_y_vel = -player_y_vel` (quica para cima com a mesma velocidade vertical com que atingiu o inimigo).
   - **Categoria `10` (`$80`, Objeto ou Projétil Danoso — `Touch_ChkHurt`, `sonic3k.asm:21039-21091@73de97c`):**
     1. Se `(player_status_secondary & $73) != 0`:
        - Se `(player_status_secondary & obj_shield_reaction) != 0`: o escudo elemental atual concede imunidade a este objeto; retorna `-1` sem sofrer dano.
        - Se o bit 0 (`Status_Shield`) estiver ativo e `(obj_shield_reaction & $08) != 0`: rebate o projétil a `$0800` (`Touch_ChkHurt_Bounce_Projectile`) e retorna `-1`.
     2. Se `(player_status_secondary & $73) == 0` e `player_double_jump_flag == 1` (Insta-Shield de Sonic, voo de Tails ou planeio de Knuckles) e `(obj_shield_reaction & $08) != 0`: rebate o projétil a `$0800` e retorna `-1`.
     3. Se o bit 1 (`Status_Invincible`) de `player_status_secondary` estiver ativo ou `player_invulnerability_timer != 0`: ignora o dano e retorna `-1`.
     4. Caso contrário, executa `HurtCharacter`.

---

### 3. Dano (`HurtCharacter`), Espalhamento de Anéis (`Obj_Bouncing_Ring`) e Morte (`Kill_Character`)

#### 3.1. `HurtCharacter` e Física de Recuo Aéreo (`sonic3k.asm:21101-21170@73de97c`, `:24479-24554@73de97c`)

1. **Verificação de Proteção e Saldo de Anéis:**
   - **Caso 1 — Com Escudo (`Status_Shield` bit 0 de `player_status_secondary` == 1):**
     - Remove todos os bits de escudo aplicando `player_status_secondary &= $8E` (preserva apenas `Status_Invincible` e `Status_SpeedShoes`).
     - Preserva `ring_count` intacto e entra no estado de recuo aéreo (passo 2).
   - **Caso 2 — Sem Escudo e com `ring_count > 0`:**
     - Aloca um objeto `Obj_Bouncing_Ring` na posição `(player_x_pos, player_y_pos)` e entra no estado de recuo aéreo (passo 2).
   - **Caso 3 — Sem Escudo e com `ring_count == 0`:**
     - Desvia para `Kill_Character` (mantendo o efeito sonoro `sfx_SpikeHit` = `$37` se o objeto causador for `Obj_Spikes`, ou `sfx_Death` = `$35` caso contrário).
2. **Entrada no Estado de Recuo Aéreo (`player_routine = 4`, `sonic3k.asm:21126-21157@73de97c`):**
   - Define `player_routine = 4`.
   - Chama `Player_TouchFloor` (limpando flags de rolagem/pulo e zerando `Chain_bonus_counter = 0`) e em seguida liga o bit 1 (`Status_InAir`) de `player_status`.
   - Define as velocidades iniciais de recuo:
     - Se fora d'água (`Status_Underwater == 0`): `player_y_vel = -$0400` (`-4,0` px/quadro) e `player_x_vel = -$0200` (`-2,0` px/quadro).
     - Se debaixo d'água (`Status_Underwater == 1`): `player_y_vel = -$0200` (`-2,0` px/quadro) e `player_x_vel = -$0100` (`-1,0` px/quadro).
   - Compara `player_x_pos` com `hazard_x_pos`: se `player_x_pos >= hazard_x_pos`, inverte `player_x_vel = -player_x_vel` (recua para a direita: `+$0200` fora d'água ou `+$0100` na água; caso contrário, recua para a esquerda: `-$0200` ou `-$0100`).
   - Zera `player_ground_vel = 0`, define `player_anim = $1A` (26, animação de dor) e `player_invulnerability_timer = 120` (`$78` quadros).
   - Toca `sfx_SpikeHit` (`$37`) se atingido por `Obj_Spikes` (quando não perdeu anéis, pois a perda de anéis toca `sfx_RingLoss` = `$33` no próprio `Obj_Bouncing_Ring`), ou `sfx_Death` (`$35`) nos demais casos.
3. **Trajetória e Aterrissagem na Rotina 4 (`sonic3k.asm:24489-24554@73de97c`):**
   - A cada quadro enquanto `player_routine == 4`:
     - Integra a posição com `MoveSprite_TestGravity2`.
     - Aplica a gravidade de recuo: soma `+$0030` (`48` subpixels/quadro²) a `player_y_vel` fora d'água; se `Status_Underwater == 1`, subtrai `$0020` logo a seguir, resultando em gravidade líquida de `+$0010` (`16` subpixels/quadro²).
     - Verifica o plano de morte inferior (`Camera_max_Y_pos + $00E0` = `+224` px em gravidade normal): se `player_y_pos` ultrapassar esse limite, chama `Kill_Character`.
     - Executa `SonicKnux_DoLevelCollision`: assim que o personagem tocar o solo (`Status_InAir == 0`), zera `x_vel = 0`, `y_vel = 0`, `ground_vel = 0`, `object_control = 0`, `spin_dash_flag = 0`, define `player_anim = 0`, restaura `player_routine = 2` (controle normal) e recarrega `player_invulnerability_timer = 120` quadros (`2 * 60`).

#### 3.2. `Obj_Bouncing_Ring` — Espalhamento e Quique de Anéis (`sonic3k.asm:35560-35748@73de97c`)

1. **Criação em Círculos Simétricos (`routine = 0` → `2`):**
   - Determina `count = min(ring_count, 32)` (`$0020`).
   - Inicializa `Ring_spill_anim_counter = 255` (`$FF`), toca `sfx_RingLoss` (`$33`), **zera `ring_count = 0`** e **zera `Extra_life_flags = 0`**.
   - Mantém um registrador de ângulo/magnitude `d4` inicializado em `$0288` (byte alto `$02` = deslocamento de magnitude `2`, byte baixo `$88` = ângulo inicial):
     - Os anéis são gerados em pares espelhados no eixo X:
       - Nos anéis de índice par (`0, 2, 4, ...`, onde `d4 >= 0`): calcula `sin` e `cos` do byte baixo de `d4`, desloca ambos à esquerda por `(d4 >> 8)` bits (`<< 2` nos primeiros 16 anéis, resultando em velocidade radial de magnitude `$0400` = `4,0` px/quadro; `<< 1` nos 16 anéis seguintes, resultando em magnitude `$0200` = `2,0` px/quadro), atribui `x_vel = sin << shift` e `y_vel = cos << shift`, soma `+$10` ao byte de ângulo de `d4` (se o byte de ângulo transbordar 256 após 8 pares = 16 anéis, subtrai `$0080` de `d4`, reduzindo o byte alto de `$02` para `$01`), e ao final inverte o sinal de `x_vel` e de `d4` (`d4 = -d4`).
       - Nos anéis de índice ímpar (`1, 3, 5, ...`, onde `d4 < 0`): reutiliza `-x_vel` e o mesmo `y_vel` do anel anterior e restaura `d4 = -d4`.
   - Cada anel recebe `x_radius = 8`, `y_radius = 8`, `collision_flags = $47` (categoria `01` item coletável; índice `7` = raio `6 × 6` px em `Touch_Sizes`).
2. **Física de Quique e Tempo de Vida (`routine = 2`, `sonic3k.asm:35664-35697@73de97c`):**
   - A cada quadro:
     - Atualiza `mapping_frame = Ring_spill_anim_frame`.
     - Move a posição com `MoveSprite2` e soma gravidade `+$0018` (`24` subpixels/quadro²) a `obj_y_vel`.
     - Se estiver descendo (`obj_y_vel >= 0`) e `((v_int_run_count + slot_index) & 7) == 0` (checagem de colisão com o cenário a cada 8 quadros) e na tela: chama `RingCheckFloorDist`. Se `d1 < 0` (penetrou no chão), corrige `obj_y_pos += d1` e rebate com amortecimento de `75%`:
       `obj_y_vel = -(obj_y_vel - (obj_y_vel >> 2))` (`sonic3k.asm:35678-35683@73de97c`).
     - Se `Ring_spill_anim_counter == 0` (após 255 quadros) ou `obj_y_pos > Camera_max_Y_pos + 224` (`$00E0`): deleta o anel.
     - Caso contrário, insere o anel na `Collision_response_list` (sendo coletável pelo jogador assim que `player_invulnerability_timer < 90`, `sonic3k.asm:20828-20830@73de97c`).

#### 3.3. `Kill_Character` — Morte, Contagem de Vidas e Reinício (`sonic3k.asm:21172-21195@73de97c`, `:24558-24717@73de97c`)

1. **Acionamento (`Kill_Character`):**
   - Zera `player_status_secondary = 0` e `player_status_tertiary = 0`.
   - Define `player_routine = 6`.
   - Chama `Player_TouchFloor` e ativa o bit 1 (`Status_InAir`) de `player_status`.
   - Define `player_y_vel = -$0700` (`-7,0` px/quadro), `player_x_vel = 0`, `player_ground_vel = 0`, `player_anim = $18` (24, animação de morte), liga o bit 7 de `player_art_tile` (alta prioridade visual na frente do cenário) e toca `sfx_Death` (`$35`) ou `sfx_SpikeHit` (`$37`).
2. **Arco de Queda Fora da Tela (`player_routine = 6`, `sonic3k.asm:24568-24659@73de97c`):**
   - Trava a rolagem da câmera (`Scroll_lock = 1` para o Jogador 1) e integra o movimento com `MoveSprite_TestGravity` (gravidade padrão `+$0038` = 56 subpixels/quadro²).
   - Quando `player_y_pos > Camera_Y_pos + $0100` (`256` pixels abaixo do topo da câmera em gravidade normal):
     - Se for o Jogador 2 (Tails acompanhante no modo 1P): renasce voando (`player_routine = 2`).
     - Se for o Jogador 1: avança para `player_routine = 8`, define o temporizador `offset $3E = 60` quadros e **decrementa `life_count` em `-1`** (`sonic3k.asm:24622-24627@73de97c`):
       - **Se `life_count > 0` e `Time_over_flag == 0`:** em `player_routine = 8` (`sonic3k.asm:24709-24717@73de97c`), decrementa `offset $3E` a cada quadro e, ao chegar a `0` após 60 quadros, grava `Restart_level_flag = 1` (recarregando a fase no último StarPost salvo em `Saved_X_pos` / `Saved_Y_pos` se `Last_star_post_hit != 0`, ou na posição inicial da fase).
       - **Se `life_count == 0` (ou `Time_over_flag != 0`):** zera `offset $3E = 0`, instancia `Obj_GameOver` (quadros 0 e 1 para "GAME OVER", ou 2 e 3 para "TIME OVER") e toca a música `mus_GameOver` (`$27`).

---

### 4. Pontuação (`HUD_AddToScore`), Saldo de Anéis (`GiveRing`) e Vidas Extras (`1-UP`)

1. **Adição de Pontos e 1-UP a cada 50.000 Pontos (`HUD_AddToScore`, `sonic3k.asm:17681-17702@73de97c`):**
   - O valor em `Score` armazena dezenas de pontos (o HUD multiplica por 10 desenhando um `0` fixo à direita).
   - Soma `d0` a `Score` e satura no teto `999999` (`9.999.990` pontos exibidos).
   - Compara `Score` com `Next_extra_life_score` (inicializado em `5000` = `50.000` pontos exibidos, `sonic3k.asm:5671@73de97c`):
     - Se `Score >= Next_extra_life_score`: soma `+5000` (`50.000` pontos) a `Next_extra_life_score`, incrementa `life_count` em `+1`, sinaliza atualização do HUD (`Update_HUD_life_count += 1`) e toca o jingle `mus_ExtraLife` (`$2A`).
2. **Coleta de Anéis e 1-UP em 100 e 200 Anéis (`GiveRing`, `sonic3k.asm:35490-35518@73de97c`):**
   - Se `ring_count < 999`, incrementa `ring_count = ring_count + 1` e liga o bit 0 de `Update_HUD_ring_count`.
   - Verifica limiares de vida extra:
     - Se `ring_count >= 100` e o bit 1 de `Extra_life_flags` estava desligado (`0`): liga o bit 1 de `Extra_life_flags`, incrementa `life_count` em `+1` e toca `mus_ExtraLife`.
     - Se `ring_count >= 200` e o bit 2 de `Extra_life_flags` estava desligado (`0`): liga o bit 2 de `Extra_life_flags`, incrementa `life_count` em `+1` e toca `mus_ExtraLife`.
     - Caso contrário, toca o efeito sonoro `sfx_RingRight` (`$33` / canal de anel).

---

## Aritmética e Precisão

- Posições de jogador e objetos com movimento subpixel usam ponto fixo `16.16` (32 bits), onde a velocidade `8.8` (16 bits com sinal) é estendida em sinal para 32 bits, deslocada 8 bits à esquerda e somada à posição (`MoveSprite` / `MoveSprite2`, `docs/specs/player/move-sprite.md`).
- O quique de `Obj_Bouncing_Ring` no piso calcula `y_vel - (y_vel >> 2)` com deslocamento aritmético à direita de 2 bits em 16 bits com sinal antes de negar o resultado (`sonic3k.asm:35679-35682@73de97c`).
- O rebote de projéteis por escudos (`ShieldTouchResponse` e `Touch_ChkHurt_Bounce_Projectile`) multiplica o seno e o cosseno (8.8 com sinal) por `-$0800` usando multiplicação de 16×16 para 32 bits com sinal e desloca 8 bits à direita (`asr #8`, `sonic3k.asm:21076-21081@73de97c`).

---

## Casos de Borda

1. **Rebote ao destruir inimigo subindo vs. descendo:** se o jogador atingir um badnik enquanto sobe (`player_y_vel < 0`), ele **não** inverte a velocidade para baixo; apenas soma `+$0100` a `player_y_vel` (reduzindo a velocidade de subida em 1 px/quadro). A inversão completa `player_y_vel = -player_y_vel` só ocorre quando `player_y_vel >= 0` e `player_y_pos < obj_y_pos`.
2. **Reset de `Extra_life_flags` ao perder anéis:** quando o jogador sofre dano sem escudo e espalha anéis em `Obj_Bouncing_Ring`, `Extra_life_flags` é zerado (`0`). Assim, se o jogador coletar 100 anéis novamente na mesma vida, ganhará outro 1-UP.
3. **Janela de 30 quadros sem recoleta de anéis:** como `HurtCharacter` define `invulnerability_timer = 120` e `TouchResponse` / `Test_Ring_Collisions` bloqueiam a coleta enquanto `invulnerability_timer >= 90`, o jogador fica impedido de recolher os anéis espalhados durante os primeiros `30` quadros (`120 - 89 = 31` quadros de bloqueio).
4. **Segmentos do corpo do CaterKillerJr não são vulneráveis a pulo normal:** apenas a cabeça (`collision_flags = $17`, tipo `00`) é vulnerável ao giro normal; os 6 segmentos do corpo têm `collision_flags = $97` ou `$98` (tipo `10` danoso), ferindo o jogador se tocados sem invencibilidade, mas desaparecendo automaticamente quando a cabeça é destruída.

---

## Bugs do Original

| Bug | Onde (inclui bloco `FixBugs`, se houver) | Efeito visível | Reproduzir? |
|-----|------------------------------------------|----------------|-------------|
| Redundância no restauro de `Status_Invincible` do Insta-Shield | `sonic3k.asm:20669-20671@73de97c` (comentado na disassembly, fora de `FixBugs`) | A rotina salva `status_secondary` após já ter garantido que `Status_Invincible` era 0; não causa efeito colateral adverso | sim (comportamento idêntico) |

---

## Situação de Jogo que Exercita a Rotina

No Ato 1 da Angel Island:
1. Avançar pela floresta inicial e saltar sobre o **Rhinobot** (testando patrulha, derrapagem, investida e destruição com +100 pts e rebote vertical).
2. Aguardar o **Bloominator** disparar os dois esporos em arco (`-$0100` e `+$0100`); rebater um esporo com escudo ou sofrer dano para espalhar anéis (`Obj_Bouncing_Ring`).
3. Aproximar-se do **MonkeyDude** no coqueiro (`dx < 128` px) para observar o arremesso do coco e derrotá-lo.
4. Atacar a cabeça do **CaterKillerJr** para observar a dispersão dos 6 segmentos do corpo, ou tocar em um segmento do corpo / **Obj_Spikes** sem anéis para acionar `Kill_Character`.

---

## Vetores de Teste Sintéticos

| Caso | Entradas | Saídas esperadas | Como foi calculado |
|------|----------|------------------|--------------------|
| VT-BD1 (Destruição de badnik caindo por cima e combo em cadeia) | Sonic rolando no ar (`player_anim = 2`, `player_y_pos = 490`, `player_y_vel = +$0300`), colide com `Obj_Rhinobot` (`obj_y_pos = 500`, `collision_flags = $0B`). Estado inicial: `Chain_bonus_counter = 0`, `Score = 0`. | Badnik vira `Obj_Explosion`; `Chain_bonus_counter = 2`; `Score = 10` (`100` pts no HUD); `player_y_vel = -$0300`. Se destruir 2º, 3º e 4º sem tocar o chão: ganha `+20` (200), `+50` (500) e `+100` (1000) pts; no 16º (`Chain_bonus_counter = 32`), ganha `+1000` (10.000 pts). | Em `Touch_EnemyNormal`, `bonus_idx = 0` lê `Enemy_Points[0] = 10` e incrementa `Chain_bonus_counter` em `+2`. Como `player_y_vel >= 0` e `player_y_pos < obj_y_pos` (`490 < 500`), `player_y_vel` é negado para `-$0300`. |
| VT-BD2 (Dano com escudo vs. dano sem escudo com anéis) | **Parte A:** Jogador com `status_secondary = $11` (`shield` + `fire_shield`), `ring_count = 15`, `player_x_pos = 1000`, `underwater = 0`, atingido por inimigo em `obj_x_pos = 1010`. **Parte B:** Jogador sem escudo (`status_secondary = 0`), `ring_count = 15`, nas mesmas coordenadas. | **Parte A:** `status_secondary = $00` (escudo removido), `ring_count = 15` (preservado), `player_routine = 4`, `x_vel = -$0200`, `y_vel = -$0400`, `invulnerability_timer = 120`. **Parte B:** instancia 15 `Obj_Bouncing_Ring`, `ring_count = 0`, `Extra_life_flags = 0`, `Ring_spill_anim_counter = 255`, `player_routine = 4`, `x_vel = -$0200`, `y_vel = -$0400`. | Em `HurtCharacter`, `player_x_pos < obj_x_pos` (`1000 < 1010`) mantém `x_vel = -$0200` (recuo para a esquerda). Com escudo, `status_secondary &= $8E` absorve o golpe sem chamar `Obj_Bouncing_Ring`. |
| VT-BD3 (Quique de `Obj_Bouncing_Ring` no piso) | Anel espalhado em `routine = 2`, `y_pos = 600`, `y_vel = +$0200` (`512`), quadro múltiplo de 8 onde `RingCheckFloorDist` retorna `d1 = -4` (4 px dentro do piso). | `y_pos = 596` (`600 + (-4)`), `y_vel = -$0180` (`-384`). | `y_vel` reduzido em 1/4 e invertido: `512 - (512 >> 2) = 512 - 128 = 384`, negado para `-384` (`-$0180`). |
| VT-BD4 (Dano sem escudo e sem anéis -> `Kill_Character`) | Jogador com `status_secondary = 0`, `ring_count = 0`, `life_count = 3`, atingido por `Obj_Spikes`. | `player_routine = 6`, `player_anim = $18`, `x_vel = 0`, `y_vel = -$0700`, `ground_vel = 0`, `Status_InAir = 1`, som `sfx_SpikeHit`. Ao cruzar `Camera_Y_pos + 256`: `player_routine = 8`, `life_count = 2`, e após 60 quadros `Restart_level_flag = 1`. | `HurtCharacter` com `ring_count == 0` desvia para o corpo de `Kill_Character`, preservando `sfx_SpikeHit` quando o causador é `Obj_Spikes`. |
| VT-BD5 (Vidas extras por 100/200 anéis e 50.000 pontos) | Jogador com `life_count = 3`, `ring_count = 99`, `Extra_life_flags = 0`, `Score = 4990` (49.900 pts), `Next_extra_life_score = 5000`. Coleta 1 anel (`GiveRing`) e em seguida destrói 1 badnik (`+10` = 100 pts via `HUD_AddToScore`). | Após o anel: `ring_count = 100`, `Extra_life_flags = $02`, `life_count = 4`, toca `mus_ExtraLife`. Após o badnik: `Score = 5000` (50.000 pts), `Next_extra_life_score = 10000`, `life_count = 5`, toca `mus_ExtraLife`. | `GiveRing` testa `ring_count >= 100` e liga o bit 1 de `Extra_life_flags`; `HUD_AddToScore` testa `Score >= Next_extra_life_score` (`5000 >= 5000`) e avança o limiar em `+5000`. |

---

## Dependências de Hardware

- **Bit 15 de `art_tile` (Prioridade de Sprite no VDP):** ao morrer em `Kill_Character`, o bit 7 do byte alto de `player_art_tile` (bit 15 da palavra de 16 bits, `$8000`) é ligado (`sonic3k.asm:21190@73de97c`) para garantir que o sprite de Sonic caindo seja desenhado na frente de todas as camadas do cenário (`docs/research/hardware.md:120-135`).

---

## Perguntas em Aberto

Nenhuma pendência técnica. Todos os parâmetros, tamanhos de colisão e estados de máquinas finitas foram verificados diretamente na fonte.

---

## Fontes

- Clone `skdisasm@73de97c` (`docs/specs/SOURCES.md`), consultado em 2026-11-16:
  - `sonic3k.asm:9709-9731@73de97c` (`ChangeRingFrame` e decremento de `Ring_spill_anim_counter`).
  - `sonic3k.asm:17681-17702@73de97c` (`HUD_AddToScore` e vida extra a cada 50.000 pontos).
  - `sonic3k.asm:20646-21339@73de97c` (`TouchResponse`, `Touch_Sizes`, `Touch_Enemy`, `Enemy_Points`, `Touch_ChkHurt`, `HurtCharacter`, `Kill_Character`, `ShieldTouchResponse`).
  - `sonic3k.asm:24405-24717@73de97c` (`Player_TouchFloor`, rotina 4 de recuo de dano, rotina 6 de morte e rotina 8 de reinício/Game Over).
  - `sonic3k.asm:35490-35748@73de97c` (`GiveRing` e `Obj_Bouncing_Ring`).
  - `sonic3k.asm:42197-42249@73de97c` e `:61415-61430@73de97c` (`Obj_Explosion` e `Obj_EnemyScore`).
  - `sonic3k.asm:48953-49350@73de97c` (`Obj_Spikes`).
  - `sonic3k.asm:177942-179186@73de97c` (`Swing_UpAndDown`, `Obj_Wait`, `MoveSprite_LightGravity`, `MoveSprite_CircularSimple`, `Child_DrawTouch_Sprite_FlickerMove`, `Sprite_CheckDeleteTouch`).
  - `sonic3k.asm:182348-183608@73de97c` (`Obj_Bloominator`, `Obj_Rhinobot`, `Obj_MonkeyDude`, `Obj_CaterKillerJr`).
  - `sonic3k.constants.asm:15-82@73de97c`, `:174-190@73de97c`, `:318-338@73de97c`, `:710-980@73de97c`.
  - `Levels/Misc/Object pointers - SK Set 1.asm:9,141-144@73de97c` e `Levels/Misc/Object pointers - S3 Set.asm:9,130-132,160@73de97c`.
- `docs/research/hardware.md:120-135` (acesso em 2026-11-16).
