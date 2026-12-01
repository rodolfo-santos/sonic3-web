# Jogador: física completa do Tails, voo, nado, cansaço, Spin Dash e Super Tails

| Campo | Valor |
|-------|-------|
| Rotinas | `Obj_Tails` / `Tails_Init` / `Tails_Control` (`sonic3k.asm:26096-26390@73de97c`), `Tails_Water` (`:27460-27547`), `Tails_Modes` / `Tails_Stand_Path` / `Tails_Stand_Freespace` / `Tails_FlyingSwimming` / `Tails_Move_FlySwim` / `Tails_Set_Flying_Animation` / `Tails_Spin_Path` / `Tails_Spin_Freespace` (`:26311-26315`, `:27551-27825`), `Tails_InputAcceleration_Path` / `Tails_RollSpeed` / `Tails_InputAcceleration_Freespace` / `Tails_Check_Screen_Boundaries` / `Tails_Roll` (`:27830-28553`), `Tails_Jump` / `Tails_JumpHeight` / `Tails_Test_For_Flight` / `Tails_Transform` (`:28559-28729`), `Tails_Spindash` (`:28735-28905`), `Tails_DoLevelCollision` / `Tails_TouchFloor` (`:28911-29210`), `Tails_Super` (`:23607-23675`), ataque aéreo em `Touch_Enemy` (`:20929-20944`) |
| Status | especificada (espelhar em `docs/specs/INDEX.md`) |
| Autor e data | Analista de Disassembly, 2026-11-29 |
| Subsistema | física do jogador (personagem Tails, `player_character_id = 1`) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |
| Companheira | `docs/specs/player/tails-sprites.md` (extração em runtime da ROM, `Obj_Tails_Tail`, paletas e animações) |

## Propósito

Especificar integralmente, em sala limpa (ADR-0010), a física, a caixa de colisão (hitbox), a
mecânica de voo e nado subaquático com fadiga após 480 quadros, o ataque aéreo com a hélice das
caudas, o Spin Dash, os efeitos sonoros SMPS de voo/cansaço e o recorte de Super Tails entre a
Fase 2 e a Fase 3 para o personagem Tails em Sonic 3 & Knuckles.

Todo o comportamento descrito vale para o modo solo (`player_mode == 2`, Tails ocupando o slot
`Player_1`) e documenta as interações relevantes quando Tails opera como parceiro em `Player_2`
(`player_mode == 0`).

---

## Entradas e Estado de RAM

Além dos campos padrão do slot de jogador definidos em `docs/specs/RAM_MAP.md` (`$FFB000` para
`Player_1`, `$FFB04A` para `Player_2`, tamanho `$4A` = 74 bytes), Tails usa as seguintes variáveis:

| Variável (`RAM_MAP.md` / RAM) | Endereço / Offset | Tamanho e sinal | Formato | Papel nas rotinas de Tails | Fonte |
|-------------------------------|-------------------|-----------------|---------|----------------------------|-------|
| `player_character_id` | `+$38` | 8 bits, sem sinal | inteiro | Sempre `1` para Tails (`0` Sonic, `2` Knuckles) | `sonic3k.constants.asm:66@73de97c`; `sonic3k.asm:26152@73de97c` |
| `player_default_y_radius` | `+$44` | 8 bits, sem sinal | pixels | Raio vertical em pé: `$0F` (`15` px), 4 px menor que Sonic (`$13` = `19` px) | `sonic3k.asm:26145@73de97c` |
| `player_default_x_radius` | `+$45` | 8 bits, sem sinal | pixels | Raio horizontal em pé: `9` px (igual ao Sonic) | `sonic3k.asm:26146@73de97c` |
| `player_y_radius` | `+$1E` | 8 bits, sem sinal | pixels | `$0F` (`15` px) em pé/voando/nadando; `$0E` (`14` px) rolando/pulando | `sonic3k.asm:26143@73de97c`, `:28536@73de97c`, `:28605@73de97c` |
| `player_x_radius` | `+$1F` | 8 bits, sem sinal | pixels | `9` px em pé/voando/nadando; `7` px rolando/pulando | `sonic3k.asm:26144@73de97c`, `:28537@73de97c`, `:28606@73de97c` |
| `player_double_jump_flag` | `+$2F` | 8 bits, sem sinal | estado | `0` = não está voando/nadando; `1` = voando/nadando em descida ou planagem; `2..$1F` = voando/nadando em fase de impulso ascendente | `sonic3k.constants.asm:58@73de97c`; `sonic3k.asm:27641-27672@73de97c`, `:28704@73de97c` |
| `player_double_jump_property` | `+$25` | 8 bits, sem sinal | metade de quadros | Energia restante de voo/nado: inicializada em `$F0` (`240`), decrementada em `1` a cada 2 quadros (total de `480` quadros = 8 s em 60 Hz); `0` = cansado/fadigado | `sonic3k.constants.asm:52@73de97c`; `sonic3k.asm:27633-27639@73de97c`, `:28705@73de97c` |
| `player_status` | `+$2A` | 8 bits, sem sinal | flags | `facing_left` (bit 0), `in_air` (bit 1), `rolling` (bit 2), `on_object` (bit 3), `roll_jump` (bit 4), `pushing` (bit 5), `underwater` (bit 6) | `sonic3k.constants.asm:174-180@73de97c` |
| `player_status_secondary` | `+$2B` | 8 bits, sem sinal | flags | Escudos, invencibilidade e `speed_shoes` (bit 2) | `sonic3k.constants.asm:184-190@73de97c` |
| `player_jumping` | `+$40` | 8 bits, sem sinal | flag | `1` durante um salto iniciado por `Tails_Jump`; pré-condição para acionar voo | `sonic3k.asm:28597@73de97c`, `:28633@73de97c` |
| `player_spin_dash_flag` | `+$3D` | 8 bits, sem sinal | flags | Bit 0 = Spin Dash em carga; bit 7 = rolagem forçada | `sonic3k.asm:28736-28748@73de97c` |
| `player_spin_dash_counter` | `+$3E` | 16 bits, sem sinal | 8.8 | Acumulador de carga do Spin Dash (`$0000..$0800`) | `sonic3k.asm:28748@73de97c`, `:28850-28868@73de97c` |
| `max_speed_p2`, `acceleration_p2`, `deceleration_p2` | `$FFFEC0..$FFFEC4` | 16 bits cada, com sinal | 8.8 | Trio de parâmetros horizontais de Tails; **usado inclusive quando Tails é `Player_1` em `player_mode == 2`** | `sonic3k.constants.asm:890-892@73de97c`; `sonic3k.asm:26097@73de97c`, `:26153-26155@73de97c` |
| `Distance_from_top_P2` | `$FFEE2E` | 16 bits, sem sinal | pixels | Distância vertical alvo de câmera de Tails (padrão `$0060` = 96 px); lido por `MoveCameraY` quando `player_mode == 2` | `sonic3k.constants.asm:385@73de97c`; `sonic3k.asm:26098@73de97c`, `:38348-38350@73de97c` |
| `Dust_P2` | `$FFCC9E` | 74 bytes | slot SST | Slot do objeto de poeira/borrifo usado por `Obj_Tails` (inclusive solo) | `sonic3k.constants.asm:324@73de97c`; `sonic3k.asm:8419@73de97c`, `:26099@73de97c` |
| `Breathing_bubbles_P2` | `$FFCB76` | 74 bytes | slot SST | Slot do objeto `Obj_AirCountdown` instanciado por `Tails_Water` | `sonic3k.constants.asm:319@73de97c`; `sonic3k.asm:27477-27479@73de97c` |
| `Tails_tails` | `$FFCC0A` | 74 bytes | slot SST | Slot fixo do objeto separado das caudas (`Obj_Tails_Tail`) | `sonic3k.constants.asm:322@73de97c`; `sonic3k.asm:26193-26194@73de97c` |
| `Ctrl_2_held_logical`, `Ctrl_2_pressed_logical` | `$FFF66A`, `$FFF66B` | 8 bits cada | flags | Entrada lógica lida pelas rotinas de Tails; quando `Obj_Tails` está em `Player_1`, `Tails_Control` espelha `Ctrl_1` / `Ctrl_1_logical` para cá antes do despacho | `sonic3k.constants.asm:608-610@73de97c`; `sonic3k.asm:26223-26230@73de97c` |
| `Flying_carrying_Sonic_flag` | `$FFF73E` | 8 bits, sem sinal | flag | Não-zero quando Tails está carregando Sonic no modo 2 personagens (`player_mode == 0`); sempre `0` em modo solo (`player_mode == 2`) | `sonic3k.constants.asm:653@73de97c`; `sonic3k.asm:27619-27624@73de97c` |
| `Super_Tails_flag` | `$FFF667` | 8 bits, sem sinal | flag | `0` = Tails normal; `1` = Super Tails ativo | `sonic3k.constants.asm:605@73de97c`; `sonic3k.asm:26182@73de97c`, `:28715@73de97c` |
| `Super_emerald_count` | `$FFFFB1` | 8 bits, sem sinal | inteiro | Contagem de Super Esmeraldas coletadas (`7` exigidas para Super Tails no original) | `sonic3k.constants.asm:970@73de97c`; `sonic3k.asm:28673@73de97c` |
| `level_frame_counter` | `$FFFE04` | 16 bits, sem sinal | quadros | Byte baixo (`$FFFE05`) usado para decrementar `player_double_jump_property` a cada 2 quadros e cadenciar os SFX de voo a cada 16 quadros | `sonic3k.asm:27633-27634@73de97c`, `:27712-27714@73de97c`, `:27727-27729@73de97c` |

---

## Saídas e Efeitos na RAM

| Variável | O que muda | Em que condição | Fonte |
|----------|------------|-----------------|-------|
| `player_x_pos`, `player_y_pos`, `player_x_vel`, `player_y_vel`, `player_ground_vel` | Atualizados pela física de solo, ar, voo/nado e Spin Dash | A cada quadro em `Tails_Control` | `sonic3k.asm:27551-28905@73de97c` |
| `player_y_radius`, `player_x_radius` | Alternam entre `15 × 9` (em pé / voando / nadando) e `14 × 7` (rolando / pulando), com ajuste de `±1` px em `player_y_pos` | Ao entrar/sair de rolagem, pulo, Spin Dash, início de voo ou aterrissagem | `sonic3k.asm:28267-28279@73de97c`, `:28535-28543@73de97c`, `:28605-28618@73de97c`, `:28687-28700@73de97c`, `:28784-28790@73de97c`, `:29174-29197@73de97c` |
| `player_double_jump_flag` | `0 -> 1` no gatilho de voo; `1 -> 2` ao apertar pulo durante voo com energia; `2..$1F -> 1` ao atingir teto `-$100` ou 30 quadros; zerado ao pousar ou sofrer dano/controle por objeto | `Tails_Test_For_Flight`, `Tails_Move_FlySwim`, `Tails_TouchFloor`, `Tails_Control` | `sonic3k.asm:26253@73de97c`, `:27641-27672@73de97c`, `:28704@73de97c`, `:29208@73de97c` |
| `player_double_jump_property` | Carregado com `$F0` (`240`) no gatilho de voo; decrementado em `1` em quadros onde `(level_frame_counter & 1) == 1` até saturar em `0` | `Tails_Test_For_Flight`, `Tails_Move_FlySwim` | `sonic3k.asm:27633-27638@73de97c`, `:28705@73de97c` |
| `player_anim` | Seleciona poses de voo (`$20..$24`), nado (`$25..$28`), transformação Super (`$29`) ou locomoção padrão (`$00..$1F`) | `Tails_Set_Flying_Animation`, `Tails_InputAcceleration_Path`, `Tails_Jump`, `Tails_Spindash`, `Tails_Transform` | `sonic3k.asm:27690-27756@73de97c`, `:28718@73de97c` |
| `max_speed_p2`, `acceleration_p2`, `deceleration_p2` | Alterados ao entrar/sair da água, ganhar/perder tênis de velocidade e ativar/reverter Super Tails | `Tails_Init`, `Tails_Water`, `Tails_Display`, `Tails_Transform`, `Tails_Super` | `sonic3k.asm:23663-23671@73de97c`, `:26153-26155@73de97c`, `:26360-26367@73de97c`, `:27480-27487@73de97c`, `:27511-27518@73de97c`, `:28720-28722@73de97c` |

---

## Constantes

Conversões verificadas com `printf '%s = %d\n'` para cada valor hexadecimal listado.

### 1. Hitbox (Tails vs. Sonic)

| Nome descritivo | Valor (hex) | Valor convertido | Unidade | Comparação com Sonic | Fonte |
|-----------------|-------------|------------------|---------|----------------------|-------|
| Raio vertical em pé (`default_y_radius`) | `$0F` | `15` | pixels | Sonic usa `$13` (`19` px) — Tails é 4 px mais baixo | `sonic3k.asm:26143@73de97c`, `:26145@73de97c` |
| Raio horizontal em pé (`default_x_radius`) | `$09` | `9` | pixels | Igual ao Sonic (`9` px) | `sonic3k.asm:26144@73de97c`, `:26146@73de97c` |
| Deslocamento vertical no spawn solo (`Player_mode == 2`) | `+$04` | `+4` | pixels | Compensa `19 - 15 = 4` px para alinhar os pés no mesmo piso que Sonic | `sonic3k.asm:8420@73de97c` |
| Raio vertical rolando/pulando | `$0E` | `14` | pixels | Igual ao Sonic (`14` px) | `sonic3k.asm:28536@73de97c`, `:28605@73de97c`, `:28784@73de97c` |
| Raio horizontal rolando/pulando | `$07` | `7` | pixels | Igual ao Sonic (`7` px) | `sonic3k.asm:28537@73de97c`, `:28606@73de97c`, `:28785@73de97c` |
| Ajuste de `player_y_pos` ao entrar/sair de rolagem ou pulo | `±$01` | `±1` | pixel | Sonic usa `±5` px (`19 - 14`); Tails usa `±1` px (`15 - 14`) | `sonic3k.asm:28271-28278@73de97c`, `:28539-28542@73de97c`, `:28609-28617@73de97c`, `:28787-28790@73de97c` |
| Largura da caixa AABB em `TouchResponse` | `$10` (`2 × 8`) | `16` | pixels | Igual ao Sonic (`x_pos - 8` até `x_pos + 8`) | `sonic3k.asm:20681@73de97c`, `:20688@73de97c` |
| Meia-altura da caixa AABB em `TouchResponse` | `y_radius - 3` | `12` em pé / `11` rolando | pixels | Sonic usa `16` em pé (`19 - 3`) / `11` rolando (`14 - 3`) | `sonic3k.asm:20683-20689@73de97c` |

### 2. Física de Solo, Ar e Água

| Nome descritivo | Valor (hex) | Valor convertido | Unidade | Fonte |
|-----------------|-------------|------------------|---------|-------|
| `max_speed_p2` normal (fora d'água) | `$0600` | `1536` (`6,0` px/q) | subpixels/quadro | `sonic3k.asm:26153@73de97c`, `:27511@73de97c` |
| `acceleration_p2` normal (fora d'água) | `$000C` | `12` (`0,046875` px/q²) | subpixels/quadro² | `sonic3k.asm:26154@73de97c`, `:27512@73de97c` |
| `deceleration_p2` normal (fora d'água) | `$0080` | `128` (`0,5` px/q²) | subpixels/quadro² | `sonic3k.asm:26155@73de97c`, `:27513@73de97c` |
| `max_speed_p2` normal (subaquático) | `$0300` | `768` (`3,0` px/q) | subpixels/quadro | `sonic3k.asm:27480@73de97c` |
| `acceleration_p2` normal (subaquático) | `$0006` | `6` (`0,0234375` px/q²) | subpixels/quadro² | `sonic3k.asm:27481@73de97c` |
| `deceleration_p2` normal (subaquático) | `$0040` | `64` (`0,25` px/q²) | subpixels/quadro² | `sonic3k.asm:27482@73de97c` |
| `max_speed_p2` Super Tails (fora d'água) | `$0800` | `2048` (`8,0` px/q) | subpixels/quadro | `sonic3k.asm:26365@73de97c`, `:27516@73de97c`, `:28720@73de97c` |
| `acceleration_p2` Super Tails (fora d'água) | `$0018` | `24` (`0,09375` px/q²) | subpixels/quadro² | `sonic3k.asm:26366@73de97c`, `:27517@73de97c`, `:28721@73de97c` |
| `deceleration_p2` Super Tails (fora d'água) | `$00C0` | `192` (`0,75` px/q²) | subpixels/quadro² | `sonic3k.asm:26367@73de97c`, `:27518@73de97c`, `:28722@73de97c` |
| `max_speed_p2` Super Tails (subaquático) | `$0400` | `1024` (`4,0` px/q) | subpixels/quadro | `sonic3k.asm:27485@73de97c` |
| `acceleration_p2` Super Tails (subaquático) | `$000C` | `12` (`0,046875` px/q²) | subpixels/quadro² | `sonic3k.asm:27486@73de97c` |
| `deceleration_p2` Super Tails (subaquático) | `$0060` | `96` (`0,375` px/q²) | subpixels/quadro² | `sonic3k.asm:27487@73de97c` |
| Atrito no chão / rolando em Super Tails | `$000C` / `$0006` | `12` / `6` | subpixels/quadro² | `sonic3k.asm:27959-27961@73de97c`, `:28214-28216@73de97c` |
| Desaceleração rolando (lado oposto) | `$0020` | `32` (`0,125` px/q²) | subpixels/quadro² | `sonic3k.asm:28219@73de97c` |
| Limiar para iniciar / manter rolagem (S3&K) | `$0100` / `$0080` | `256` / `128` | subpixels/quadro | `sonic3k.asm:28511@73de97c`, `:28262@73de97c` |
| Teto horizontal projetado rolando | `±$1000` | `±4096` (`±16,0` px/q) | subpixels/quadro | `sonic3k.asm:28305-28312@73de97c` |
| Impulso de pulo (fora d'água — normal e Super Tails) | `$0680` | `1664` (`6,5` px/q) | subpixels/quadro | `sonic3k.asm:28578@73de97c` |
| Impulso de pulo (subaquático — normal e Super Tails) | `$0380` | `896` (`3,5` px/q) | subpixels/quadro | `sonic3k.asm:28581@73de97c` |
| Limite de subida ao soltar o pulo (fora / na água) | `-$0400` / `-$0200` | `-1024` / `-512` | subpixels/quadro | `sonic3k.asm:28635@73de97c`, `:28638@73de97c` |
| Teto de subida fora de pulo (`jumping == 0`) | `-$0FC0` | `-4032` (`-15,75` px/q) | subpixels/quadro | `sonic3k.asm:28655-28657@73de97c` |
| Gravidade aérea sem voo (fora / na água) | `+$0038` / `+$0010` | `+56` / `+16` (`$38 - $28`) | subpixels/quadro² | `sonic3k.asm:27599-27602@73de97c`, `:27817-27820@73de97c`, `:36115@73de97c` |
| Gravidade no estado ferido (fora / na água) | `+$0030` / `+$0010` | `+48` / `+16` (`$30 - $20`) | subpixels/quadro² | `sonic3k.asm:29236-29239@73de97c` |
| Gravidade de afundamento afogado | `+$0010` | `+16` | subpixels/quadro² | `sonic3k.asm:29364@73de97c` |

### 3. Mecânica de Voo, Nado, Cansaço e SFX

| Nome descritivo | Valor (hex) | Valor convertido | Unidade | Fonte |
|-----------------|-------------|------------------|---------|-------|
| Energia inicial de voo/nado (`player_double_jump_property`) | `$F0` | `240` (`480` quadros = `8,0` s em 60 Hz) | unidades de 2 quadros | `sonic3k.asm:28705@73de97c` |
| Gravidade de voo/nado em descida (`double_jump_flag == 1`) | `+$0008` | `+8` (`+0,03125` px/q²) | subpixels/quadro² | `sonic3k.asm:27674@73de97c` |
| Aceleração ascendente por quadro de impulso (`double_jump_flag >= 2`) | `-$0020` | `-32` (`-0,125` px/q²) | subpixels/quadro² | `sonic3k.asm:27645@73de97c` |
| Teto de velocidade vertical ascendente no voo/nado | `-$0100` | `-256` (`-1,0` px/q) | subpixels/quadro | `sonic3k.asm:27643@73de97c`, `:27661@73de97c` |
| Limite do contador da fase de subida (`double_jump_flag`) | `$20` | `32` (máximo de `30` quadros em `2..31`) | passos de quadro | `sonic3k.asm:27647@73de97c` |
| Margem superior de câmera que zera subida no voo | `$0010` | `16` (`Camera_min_Y_pos + 16`) | pixels | `sonic3k.asm:27677-27683@73de97c` |
| Cone superior de ataque com as caudas em voo (`Touch_Enemy`) | `[$20, $5F]` | `32..95` (`90°` acima da cabeça) | ângulo de 256 unidades | `sonic3k.asm:20940-20943@73de97c` |
| `sfx_Flying` (ID SMPS de voo com energia) | `$BA` | `186` | id de SFX | `sonic3k.constants.asm:1656@73de97c`; `sonic3k.asm:27731@73de97c` |
| `sfx_FlyTired` (ID SMPS de voo cansado) | `$BB` | `187` | id de SFX | `sonic3k.constants.asm:1657@73de97c`; `sonic3k.asm:27716@73de97c` |
| Cadência de re-disparo de `sfx_Flying` / `sfx_FlyTired` | `(counter + 8) & $0F == 0` | a cada `16` quadros (fase `8`) | quadros | `sonic3k.asm:27712-27715@73de97c`, `:27727-27730@73de97c` |
| Velocidade base do Spin Dash (normal / Super Tails) | `$0800` / `$0A00` | `2048` (`8,0` px/q) / `2560` (`10,0` px/q) | subpixels/quadro | `sonic3k.asm:28828@73de97c`, `:28838@73de97c` |
| Velocidade máxima do Spin Dash (nível 8, normal / Super Tails) | `$0C00` / `$0E00` | `3072` (`12,0` px/q) / `3584` (`14,0` px/q) | subpixels/quadro | `sonic3k.asm:28836@73de97c`, `:28846@73de97c` |
| `sfx_SuperTransform` (ID SMPS de transformação Super) | `$9F` | `159` | id de SFX | `sonic3k.constants.asm:1629@73de97c`; `sonic3k.asm:28725@73de97c` |

---

## Comportamento

### 1. Inicialização, Despacho de Modos e Diferenças Estruturais frente ao Sonic

1. **Inicialização (`Tails_Init`, `sonic3k.asm:26141-26196@73de97c` e spawn em `:8415-8422@73de97c`):**
   - No modo solo (`player_mode == 2`), o carregador da fase coloca `Obj_Tails` em `Player_1` (`$FFB000`), instancia a poeira em `Dust_P2` (`$FFCC9E`), soma `+4` pixels a `player_y_pos` (para compensar a diferença de raio vertical entre `19` e `15` px) e **não** cria `Obj_InstaShield`.
   - Ao voltar de um starpost, Tails solo no primeiro slot também recebe os 4 px. Ao tocar o poste, o jogo salva as coordenadas do próprio poste. No carregamento após a morte, recupera esse X/Y antes de criar os jogadores. A verificação de checkpoint que dispensa a introdução vem depois da criação de Tails. Com o poste ativo, `Tails_Init` preserva o Y gravado. Para um poste sintético em (480, 700), Tails reaparece em (480, 704) antes da física. Morrer de novo no mesmo poste dá o mesmo resultado. `sonic3k.asm:61679-61684@73de97c`, `sonic3k.asm:61738-61751@73de97c`, `sonic3k.asm:7788-7793@73de97c`, `sonic3k.asm:38182-38188@73de97c`, `sonic3k.asm:61795-61802@73de97c`, `sonic3k.asm:7880-7885@73de97c`, `sonic3k.asm:8143-8148@73de97c`, `sonic3k.asm:8415-8422@73de97c`, `sonic3k.asm:26156-26169@73de97c`.
   - `Tails_Init` configura `player_y_radius = player_default_y_radius = 15`, `player_x_radius = player_default_x_radius = 9`, `player_character_id = 1`, `max_speed_p2 = $0600`, `acceleration_p2 = $000C`, `deceleration_p2 = $0080`, `Super_Tails_flag = 0`, `player_air_left = 30`, e instancia o objeto separado das caudas `Obj_Tails_Tail` no slot `Tails_tails` (`$FFCC0A`) apontando o ponteiro de pai (`offset +$30`) para `Obj_Tails`.
2. **Controle lógico (`Tails_Control`, `sonic3k.asm:26222-26309@73de97c`):**
   - Quando `Obj_Tails` ocupa `Player_1`, copia `Ctrl_1_logical` (ou `Ctrl_1` se `Ctrl_1_locked == 0`) para `Ctrl_2_logical` (`Ctrl_2_held_logical` / `Ctrl_2_pressed_logical`). Toda a física interna de Tails lê `Ctrl_2_held_logical` e `Ctrl_2_pressed_logical`.
   - Se o bit 0 de `player_object_control` estiver ligado (controle tomado por objeto externo), zera `player_double_jump_flag = 0` (cancelando eventual voo/nado) e pula o despacho de modos.
   - Caso contrário, despacha por `player_status & $06` na tabela `Tails_Modes` (`sonic3k.asm:26311-26315@73de97c`):
     - `0` (`in_air = 0`, `rolling = 0`): `Tails_Stand_Path` (chão em pé).
     - `2` (`in_air = 1`, `rolling = 0`): `Tails_Stand_Freespace` (ar em pé **ou** voando/nadando).
     - `4` (`in_air = 0`, `rolling = 1`): `Tails_Spin_Path` (chão rolando).
     - `6` (`in_air = 1`, `rolling = 1`): `Tails_Spin_Freespace` (ar rolando/pulando).
   - Após o modo, executa em ordem: `Tails_Display`, `Tails_Super`, `Sonic_RecordPos`, `Tails_Water`, atualização de `player_next_tilt` / `player_tilt`, `Animate_Tails` + ajuste de V-flip se `reverse_gravity_flag != 0` + `Tails_Load_PLC` (exceto se bit 1 de `player_object_control` estiver ativo), e `TouchResponse` (exceto se `(player_object_control & $A0) != 0`).

### 2. Física no Solo, Rolagem e Pulo (Fora do Voo)

1. **No chão em pé (`Tails_Stand_Path`, `sonic3k.asm:27551-27590@73de97c`):**
   - Segue a mesma ordem de `Sonic_MdNormal` (`docs/specs/player/modes.md`): `Tails_Spindash`, `Tails_Jump`, `Player_SlopeResist`, `Tails_InputAcceleration_Path`, `Tails_Roll`, `Tails_Check_Screen_Boundaries`, `MoveSprite_TestGravity2`, `Call_Player_AnglePos`, `Player_SlopeRepel`, e colisão opcional com plano de fundo.
   - Em `Tails_InputAcceleration_Path` (`sonic3k.asm:27830-28203@73de97c`), a aceleração, desaceleração, derrapagem (`>= $400` com `sfx_Skid` `$36`), agachar (`player_anim = $08`), olhar para cima (`player_anim = $07`), atraso de 120 quadros e deslocamento vertical de `Distance_from_top_P2` (`$0008` agachado, `$00C8` olhando para cima, `$0060` centro, passo `±2` px/q) seguem exatamente as regras de `Sonic_Move`. Quando `Super_Tails_flag != 0`, o atrito sem direcional apertado usa a constante fixa `$000C` (`12`) em vez de `acceleration_p2` (`sonic3k.asm:27959-27961@73de97c`).
   - Em `Tails_Roll` (`sonic3k.asm:28498-28553@73de97c`), ao iniciar rolagem (`|player_ground_vel| >= $0100` com Baixo segurado e sem Esquerda/Direita), define `player_y_radius = 14`, `player_x_radius = 7`, `player_anim = 2`, ajusta `player_y_pos` em **`+1` pixel** (`-1` pixel em gravidade invertida) e toca `sfx_Roll` (`$3C`).
2. **No chão rolando (`Tails_Spin_Path` e `Tails_RollSpeed`, `sonic3k.asm:27761-27802@73de97c`, `:28209-28317@73de97c`):**
   - Chama `Tails_Jump` apenas se `player_spin_dash_flag == 0` (nota: `Tails_Spin_Path` testa `player_spin_dash_flag != 0` inteiro, diferente do teste só de sinal em `Sonic_MdRoll`; como no chão rolando o bit 0 está limpo, o efeito prático para túnel de rolagem forçada com `$80` é idêntico).
   - Em `Tails_RollSpeed`, velocidade máxima rolando é `2 * max_speed_p2`, atrito rolando é `acceleration_p2 >> 1` (ou constante fixa `6` se `Super_Tails_flag != 0`, `sonic3k.asm:28214-28216@73de97c`), e desaceleração contrária é `$0020`.
   - Quando `|player_ground_vel| < $0080` (no S3&K; no Sonic 3 isolado era `== 0`) e `player_spin_dash_flag == 0`, desenrola: limpa `Status_Roll`, restaura `player_y_radius = 15`, `player_x_radius = 9`, `player_anim = 5`, e soma `old_y_radius - 15` (`-1` pixel em gravidade normal, `+1` em invertida) a `player_y_pos`.
3. **Pulo (`Tails_Jump`, `sonic3k.asm:28559-28626@73de97c`):**
   - Exige espaço livre acima da cabeça de pelo menos `6` pixels (`CalcRoomOverHead`).
   - Impulso escalar `J = $0680` (`1664`) fora d'água e `J = $0380` (`896`) debaixo d'água. **Importante:** ao contrário de Super Sonic (`$0800`), `Tails_Jump` **não** aumenta o impulso de pulo quando `Super_Tails_flag != 0`.
   - Projeta o impulso normalmente ao terreno (`angle - $40`), liga `in_air`, limpa `pushing`, descarta o retorno do modo de solo (saída antecipada: não move no quadro do pulo), define `player_jumping = 1`, toca `sfx_Jump` (`$62`).
   - Se não estava rolando, reduz a hitbox para `14 × 7`, define `player_anim = 2`, liga `rolling` e desloca `player_y_pos` em **`+1` pixel** em gravidade normal (`-1` pixel em invertida; calculado como `y_pos -= (14 - 15)`). Se já estava rolando, liga `roll_jump`.
4. **No ar sem voo (`Tails_Stand_Freespace` com `double_jump_flag == 0`, e `Tails_Spin_Freespace`, `sonic3k.asm:27593-27607@73de97c`, `:27805-27825@73de97c`):**
   - Executa: `Tails_JumpHeight`, `Tails_InputAcceleration_Freespace` (aceleração horizontal `2 * acceleration_p2`, bloqueada se `roll_jump = 1`; recentralização de `Distance_from_top_P2` rumo a `$0060`; arrasto do ar `x_vel -= (x_vel >> 5)` quando `-$0400 <= y_vel < 0`), `Tails_Check_Screen_Boundaries`, `MoveSprite_TestGravity` (`+$0038`), desconto subaquático `-$0028` se `underwater = 1` (gravidade líquida `+$0010`), `Player_JumpAngle`, `Tails_DoLevelCollision`.
   - **Nota sobre escudos e Insta-Shield:** Tails **não** possui Insta-Shield nem habilidades ativas de duplo pulo dos escudos elementais (Fire Dash, Lightning Double Jump, Bubble Bounce). Os escudos equipados por monitores ainda conferem suas proteções passivas (imunidade a fogo/projéteis, atração magnética de anéis, respiração infinita debaixo d'água e proteção contra 1 dano), mas o segundo aperto de pulo no ar aciona sempre o **voo/nado do Tails** (ou a transformação em Super Tails quando elegível).

---

### 3. Mecânica de Voo e Nado Subaquático (Gatilho, Física, Fadiga e Saída)

#### 3.1. Gatilho no Ar (`Tails_JumpHeight` -> `Tails_Test_For_Flight`, `sonic3k.asm:28632-28710@73de97c`)

Executado dentro de `Tails_Spin_Freespace` (pulo normal rolando) ou `Tails_Stand_Freespace` (quando `double_jump_flag == 0`):

1. **Pré-condição de pulo (`player_jumping`):**
   - Se `player_jumping == 0` (por exemplo, Tails caiu de uma borda ou foi lançado por mola sem pular), `Tails_JumpHeight` aplica apenas o teto de subida `-$0FC0` (quando `player_spin_dash_flag == 0`) e **retorna sem chamar `Tails_Test_For_Flight`**. Portanto, Tails só pode iniciar o voo a partir de um pulo (`player_jumping != 0`), nunca de uma queda livre ou lançamento de mola.
2. **Corte de altura do pulo vs. gatilho de voo (`sonic3k.asm:28635-28649@73de97c`):**
   - Seleciona o limiar de corte: `limit = -$0400` fora d'água ou `limit = -$0200` debaixo d'água.
   - **Se `player_y_vel < limit` (ainda subindo rápido no início do salto):** verifica se algum botão de pulo continua segurado (`(Ctrl_2_held_logical & $70) != 0`). Se solto, limita `player_y_vel = limit`. Retorna **sem** testar voo neste quadro (o voo só pode ser acionado quando `player_y_vel >= limit`).
   - **Se `player_y_vel >= limit`:** entra em `Tails_Test_For_Flight`.
3. **Verificações em `Tails_Test_For_Flight` (`sonic3k.asm:28663-28709@73de97c`):**
   - Se `player_double_jump_flag != 0`: retorna.
   - Testa botão de pulo recém-pressionado neste quadro: `(Ctrl_2_pressed_logical & $70) != 0` (A, B ou C). Se nenhum foi recém-pressionado, retorna.
   - Se `player_mode == 2` (Tails solo): verifica se `Super_Tails_flag == 0`, `Super_emerald_count >= 7`, `ring_count >= 50` e `Update_HUD_timer != 0`. Se todas forem verdadeiras, desvia para `Tails_Transform` (seção 6) em vez de iniciar voo.
   - Se `player_mode != 2` (Tails parceiro em `Player_2`): exige `Tails_CPU_idle_timer != 0` (controle manual recente no controle 2) para aceitar voo manual.
   - **Transição para voo/nado:**
     1. Se `Status_Roll` (bit 2 de `player_status`) estiver ligado:
        - Limpa `Status_Roll = 0`. (Isso faz com que, no quadro seguinte, o despacho de `Tails_Modes` selecione `Tails_Stand_Freespace` em vez de `Tails_Spin_Freespace`!)
        - Salva `old_y_radius = player_y_radius` (`14`), restaura `player_y_radius = player_default_y_radius` (`15`) e `player_x_radius = player_default_x_radius` (`9`).
        - Ajusta `player_y_pos` em `old_y_radius - 15` (`-1` pixel em gravidade normal; ver seção "Bugs do original" sobre gravidade invertida).
     2. Limpa `Status_RollJump` (bit 4 de `player_status` = `0`), devolvendo o controle horizontal total caso o salto tenha sido um roll-jump.
     3. Define **`player_double_jump_flag = 1`** (modo voo/nado ativo, estado descendente/planagem).
     4. Carrega o temporizador de energia: **`player_double_jump_property = $F0`** (`240` unidades = **`480` quadros** = `8,0` segundos a 60 Hz).
     5. Chama `Tails_Set_Flying_Animation` para definir imediatamente a animação de voo/nado (`$20..$28`) e testar o SFX.
   - *Observação de quadro:* no quadro exato do gatilho, Tails ainda termina a execução corrente de `Tails_Spin_Freespace` (portanto ainda recebe `MoveSprite_TestGravity` + ajuste subaquático naquele quadro). A partir do **quadro seguinte**, como `in_air = 1`, `rolling = 0` e `double_jump_flag != 0`, `Tails_Stand_Freespace` desvia imediatamente para `Tails_FlyingSwimming`.

#### 3.2. Loop de Física por Quadro de Voo e Nado (`Tails_FlyingSwimming` e `Tails_Move_FlySwim`, `sonic3k.asm:27610-27684@73de97c`)

Quando `in_air = 1`, `rolling = 0` e `player_double_jump_flag != 0`, `Tails_Stand_Freespace` executa `Tails_FlyingSwimming` na seguinte ordem exata:

1. **`Tails_Move_FlySwim` (`sonic3k.asm:27632-27684@73de97c`):**
   - **Passo A — Consumo de energia (480 quadros):**
     - Testa o bit 0 do byte baixo de `level_frame_counter` (`(level_frame_counter & 1) != 0`).
     - Se for um quadro ímpar **e** `player_double_jump_property > 0`: decrementa `player_double_jump_property -= 1`.
     - Como `player_double_jump_property` começa em `240` (`$F0`) e cai `1` unidade a cada `2` quadros, a energia dura exatamente **`480` quadros** (ou `479` se o primeiro quadro em `Tails_FlyingSwimming` já for ímpar).
   - **Passo B — Máquina de estados vertical (`player_double_jump_flag`):**
     - **Caso 1 — Fase descendente / planagem (`player_double_jump_flag == 1`, `sonic3k.asm:27657-27675@73de97c`):**
       1. Verifica se um novo impulso ascendente deve ser aceito:
          - Botão A, B ou C recém-pressionado neste quadro: `(Ctrl_2_pressed_logical & $70) != 0`; **E**
          - Velocidade vertical atual não excede o teto de subida: `player_y_vel >= -$0100` (`-256` subpixels/quadro); **E**
          - Ainda há energia restante: `player_double_jump_property != 0`; **E**
          - Não está simultaneamente debaixo d'água carregando Sonic: `underwater == 0` **ou** `Flying_carrying_Sonic_flag == 0`.
       2. Se todas as condições acima forem verdadeiras: define **`player_double_jump_flag = 2`**.
       3. **Independentemente** de ter mudado para `2` ou continuado em `1` neste quadro, aplica a gravidade de voo:
          `player_y_vel = player_y_vel + $0008` (`+8` subpixels/quadro²).
          *(O impulso ascendente de `-$0020` começa efetivamente no quadro seguinte, quando `player_double_jump_flag` entra no Caso 2 valendo `2`.)*
     - **Caso 2 — Fase de impulso ascendente (`player_double_jump_flag >= 2`, `sonic3k.asm:27641-27655@73de97c`):**
       1. Verifica o teto de velocidade vertical ascendente:
          - **Se `player_y_vel < -$0100`** (`-256` subpixels/quadro, comparação de 16 bits com sinal): encerra a subida imediatamente definindo `player_double_jump_flag = 1` (não subtrai `$20` neste quadro; a gravidade `+$08` só volta a atuar no quadro seguinte).
          - **Se `player_y_vel >= -$0100`:**
            - Aplica aceleração ascendente: `player_y_vel = player_y_vel - $0020` (`-32` subpixels/quadro²).
            - Incrementa `player_double_jump_flag += 1`.
            - Se `player_double_jump_flag == $20` (`32`, após `30` quadros consecutivos de subida): encerra a subida redefinindo `player_double_jump_flag = 1`.
   - **Passo C — Teto superior da câmera (`sonic3k.asm:27677-27683@73de97c`):**
     - Calcula `top_limit = camera_min_y_pos + $0010` (`+16` pixels).
     - Se `player_y_pos_px <= top_limit` **e** `player_y_vel < 0`: zera `player_y_vel = 0` (impede Tails de voar acima do topo da fase).
   - **Passo D — Seleção de animação e SFX (`Tails_Set_Flying_Animation`, seção 3.3 e seção 5).**
2. **`Tails_InputAcceleration_Freespace` (`sonic3k.asm:27612@73de97c`):**
   - Aplica aceleração horizontal aérea (`2 * acceleration_p2`, limitado a `±max_speed_p2`), recentraliza `Distance_from_top_P2` em `±2` px/q rumo a `$0060`, e aplica o arrasto do ar (`x_vel -= (x_vel >> 5)`) se `-$0400 <= player_y_vel < 0`.
   - **Efeito importante:** como o arrasto do ar atua sempre que `-$0400 <= player_y_vel < 0`, durante toda a subida de voo (`-$0120 <= y_vel < 0`) Tails sofre leve arrasto horizontal de `1/32` por quadro, exatamente como no original.
3. **`Tails_Check_Screen_Boundaries` (`sonic3k.asm:27613@73de97c`):** limites horizontais (`Camera_min_X_pos + 16`, `Camera_max_X_pos + 296`) e plano de morte inferior.
4. **`MoveSprite_TestGravity2` (`sonic3k.asm:27614@73de97c`):**
   - Integra `player_x_vel` e `player_y_vel` em `player_x_pos` e `player_y_pos` **sem somar a gravidade padrão `+$0038`** (respeitando `reverse_gravity_flag` na inversão do deslocamento Y).
5. **`Player_JumpAngle` (`sonic3k.asm:27615@73de97c`):** aproxima `player_angle` de `0` em passos de `2` por quadro.
6. **`Tails_DoLevelCollision` (`sonic3k.asm:27617@73de97c`):**
   - Colisão aérea com paredes, teto e piso. Ao tocar o chão, chama `Tails_TouchFloor`, que limpa `in_air`, `pushing`, `roll_jump`, `player_jumping` e zera **`player_double_jump_flag = 0`**, encerrando o voo/nado.
7. **`Tails_Carry_Sonic` (apenas se `player_mode == 0`, `sonic3k.asm:27619-27624@73de97c`):** fora de uso no modo solo (`player_mode == 2`).

#### 3.3. Transição para Cansaço/Fadiga, Nado Subaquático e Animações (`Tails_Set_Flying_Animation`, `sonic3k.asm:27690-27756@73de97c`)

1. **Comportamento de fadiga no ar (`underwater == 0`) e na água (`underwater == 1`):**
   - Assim que `player_double_jump_property` chega a `0`, novos apertos de A/B/C no estado `player_double_jump_flag == 1` são ignorados.
   - Tails **permanece** em `Tails_FlyingSwimming` (`player_double_jump_flag == 1`), caindo continuamente sob a gravidade reduzida de **`+$0008` subpixels/quadro²** (e mantendo controle horizontal normal em `Tails_InputAcceleration_Freespace`) até pousar em um piso ou objeto sólido (ou sofrer dano / controle por objeto).
   - Se um impulso ascendente (`player_double_jump_flag >= 2`) já estava em andamento no quadro exato em que `player_double_jump_property` zerou, esse impulso residual completa-se normalmente (até `y_vel < -$0100` ou `double_jump_flag == $20`), mas a animação e o SFX já refletem fadiga imediatamente.
2. **Nado subaquático (`underwater == 1`):**
   - Usa exatamente a mesma física vertical de `Tails_Move_FlySwim` (`+$0008` descendo, `-$0020` por aperto, teto `-$0100`, duração de `480` quadros e fadiga ao zerar).
   - As diferenças reais debaixo d'água são:
     1. Velocidade e aceleração horizontais pela metade (`max_speed_p2 = $0300`, aceleração aérea `2 * $0006 = $000C` em vez de `$0018`), definidas por `Tails_Water`.
     2. **Silêncio dos SFX de voo/cansaço:** quando `underwater == 1`, `Tails_Set_Flying_Animation` retorna sem tocar `sfx_Flying` nem `sfx_FlyTired`.
     3. Conjunto próprio de animações de nado (`$25..$28`), onde `Obj_Tails_Tail` fica invisível (`tail_anim = 0`) porque as caudas já integram os quadros do corpo.
     4. Transição contínua pela superfície: entrar na água voando (`Tails_Water`) divide `x_vel >> 1` e `y_vel >> 2`, liga `underwater` e continua em `Tails_FlyingSwimming` (agora nadando) preservando `player_double_jump_property`; emergir da água nadando limpa `underwater`, dobra `y_vel << 1` (se `y_vel >= -$0400`, limitado em `-$1000`) e continua em `Tails_FlyingSwimming` (agora voando) com a energia restante!
3. **Tabela de seleção de `player_anim` em `Tails_Set_Flying_Animation` (`sonic3k.asm:27690-27756@73de97c`):**

| Condição | `player_anim` (hex) | Estado visual | SFX disparado (se visível e `(frame + 8) & $0F == 0`) |
|----------|--------------------:|---------------|-------------------------------------------------------|
| Ar (`underwater == 0`), energia `> 0`, `y_vel >= 0`, sem carregar Sonic | `$20` | Voando (planando/descendo) | `sfx_Flying` (`$BA`) |
| Ar (`underwater == 0`), energia `> 0`, `y_vel < 0`, sem carregar Sonic | `$21` | Voando (subindo) | `sfx_Flying` (`$BA`) |
| Ar (`underwater == 0`), energia `> 0`, `y_vel >= 0`, carregando Sonic | `$22` | Voando carregando Sonic (descendo) | `sfx_Flying` (`$BA`) |
| Ar (`underwater == 0`), energia `> 0`, `y_vel < 0`, carregando Sonic | `$23` | Voando carregando Sonic (subindo) | `sfx_Flying` (`$BA`) |
| Ar (`underwater == 0`), energia `== 0` (cansado) | `$24` | Voando cansado (fadiga no ar) | `sfx_FlyTired` (`$BB`) |
| Água (`underwater == 1`), energia `> 0`, `y_vel >= 0`, sem carregar Sonic | `$25` | Nadando (descendo/plano) | nenhum |
| Água (`underwater == 1`), energia `> 0`, `y_vel < 0`, sem carregar Sonic | `$26` | Nadando (subindo) | nenhum |
| Água (`underwater == 1`), energia `> 0`, carregando Sonic | `$27` | Nadando carregando Sonic | nenhum |
| Água (`underwater == 1`), energia `== 0` (cansado) | `$28` | Nadando cansado (fadiga na água) | nenhum |

#### 3.4. Ataque Aéreo com as Caudas em Voo (`Touch_Enemy`, `sonic3k.asm:20929-20944@73de97c`)

Quando Tails colide com um inimigo ou chefe sem estar invencível, rolando ou em Spin Dash:
1. Verifica `player_character_id == 1`, `player_double_jump_flag != 0` e `underwater == 0` (não funciona nadando).
2. Calcula `dx = player_x_pos - enemy_x_pos` e `dy = player_y_pos - enemy_y_pos`, e obtém o ângulo de 8 bits `theta = GetArcTan(dx, dy)`.
3. Se `((theta - $20) & $FF) < $40` (isto é, `theta` no intervalo `$20..$5F`, correspondendo ao inimigo posicionado no cone de `90°` acima da cabeça/hélice de Tails): trata o toque como **ataque bem-sucedido** (destrói o badnik ou acerta o chefe, aplicando o quique padrão de `Touch_EnemyNormal` / chefe).
4. Fora desse cone, ou debaixo d'água, encaminha para `Touch_ChkHurt` (dano normal).

---

### 4. Spin Dash do Tails (`Tails_Spindash`, `sonic3k.asm:28735-28905@73de97c`)

Segue o mesmo fluxo geral especificado em `docs/specs/player/spindash.md` (exige `player_anim == $08` agachado, início com botão A/B/C recém-pressionado, decaimento `counter -= (counter >> 5)` antes de somar `+$0200` com teto `$0800`, poeira em `Dust_P2` se `player_air_left >= 12`, sons `sfx_Spindash` `$AB` e `sfx_Dash` `$B6`, saída antecipada de `Tails_Stand_Path` executando `Tails_Check_Screen_Boundaries` e `Call_Player_AnglePos`), com **três diferenças obrigatórias**:

1. **Ajuste vertical de hitbox no disparo (`sonic3k.asm:28784-28791@73de97c`):**
   - Define `player_y_radius = 14`, `player_x_radius = 7`, `player_anim = 2`.
   - Soma **`+1` pixel** à palavra inteira de `player_y_pos` em gravidade normal (ou subtrai `1` pixel em gravidade invertida: soma `+1` e depois subtrai `2`), em vez dos `±5` pixels do Sonic.
2. **Tabela de velocidades de disparo (`sonic3k.asm:28827-28846@73de97c`):**
   - Índice `idx = (player_spin_dash_counter >> 8) & $FF` (`0..8`):
   - **Tails normal (`Super_Tails_flag == 0`):** `$0800 + (idx * $0080)` -> de **`$0800` (`8,0` px/q)** até **`$0C00` (`12,0` px/q)** (idêntico ao Sonic).
   - **Super Tails (`Super_Tails_flag != 0`):** `$0A00 + (idx * $0080)` -> de **`$0A00` (`10,0` px/q)** até **`$0E00` (`14,0` px/q)** — **1,0 px/q mais lento** que a tabela Super/Hyper de Sonic e Knuckles (`$0B00..$0F00`)!
3. **Atraso horizontal da câmera (`sonic3k.asm:28803-28815@73de97c`):**
   - Calcula `delay = $2000 - (((ground_vel_abs - $0800) * 2) & $1F00)`.
   - Grava em `H_scroll_frame_offset` se `Obj_Tails` for `Player_1`, ou em `H_scroll_frame_offset_P2` se for `Player_2`.

---

### 5. Efeitos Sonoros SMPS de Voo e Cansaço (`sfx_Flying` e `sfx_FlyTired`)

1. **Identificadores e especificações SMPS (`sonic3k.constants.asm:1656-1657@73de97c`):**
   - **`sfx_Flying` (`$BA` = `186` decimal; `Sound/SFX/BA - Flying.asm:1-33@73de97c`):**
     - Divisor de tempo: `1` (1 tick = 1 quadro NTSC).
     - Canal único: **FM4**, transposição `+$0A` (`+10` semitons), atenuação inicial `$0B` (`11`).
     - Voz compartilhada (`Sound_BA_BB_Voices`): algoritmo FM `4` com feedback `7`, perfil percussivo/zumbido curto de hélice (lido em runtime da tabela SFX da ROM do usuário conforme `docs/specs/audio/smps-fm-psg-sfx-format.md`).
     - Sequência de notas: `3` notas sucessivas `nE2` com duração de `6` ticks cada (`18` ticks totais = `0,30` s).
   - **`sfx_FlyTired` (`$BB` = `187` decimal; `Sound/SFX/BB - Flying (Tired).asm:1-13@73de97c`):**
     - Divisor de tempo: `1`.
     - Canal único: **FM4**, transposição `$FA` (`-6` semitons em 8 bits com sinal — uma oitava e uma quarta mais grave que `sfx_Flying`), atenuação inicial `$0B` (`11`).
     - Usa exatamente a mesma voz FM (`Sound_BA_BB_Voices`).
     - Sequência de notas: `2` notas sucessivas `nE2` com duração de `8` ticks cada (`16` ticks totais = `0,27` s), produzindo o ritmo mais lento e grave característico da fadiga.
2. **Condição exata de disparo (`Tails_Set_Flying_Animation`, `sonic3k.asm:27710-27735@73de97c`):**
   - Só dispara quando **`underwater == 0`** (fora d'água) **e** o bit 7 de `player_render_flags` (`on_screen`) está ativo.
   - Dispara exclusivamente nos quadros em que `((level_frame_counter + 8) & $0F) == 0` (equivalente a `(level_frame_counter & $0F) == 8`), ou seja, uma requisição a cada **`16` quadros**.
   - Se `player_double_jump_property != 0`, solicita `sfx_Flying` (`$BA`); se `player_double_jump_property == 0`, solicita `sfx_FlyTired` (`$BB`).
   - Como `sfx_Flying` dura `18` ticks e é re-disparado a cada `16` quadros, o novo disparo substitui o canal FM4 exatamente 2 ticks antes do término anterior, gerando o som contínuo de rotor. Em `sfx_FlyTired`, a duração de `16` ticks encaixa exatamente no período de `16` quadros.

---

### 6. Super Tails e Recorte Arquitetural entre Fase 2 e Fase 3

#### 6.1. Comportamento Completo no Original (`Tails_Transform`, `Tails_Super`, `SuperHyper_PalCycle`, `Obj_SuperTailsBirds`)

- **Ativação (`sonic3k.asm:28669-28679@73de97c`, `:28712-28728@73de97c`):** exige modo solo (`player_mode == 2`), `Super_Tails_flag == 0`, `Super_emerald_count >= 7` (no S3&K original, Tails não se transforma com 7 Esmeraldas do Caos comuns — exige as 7 Super Esmeraldas), `ring_count >= 50` e `Update_HUD_timer != 0`.
- **Efeitos imediatos em `Tails_Transform`:**
  - `Super_palette_status = 1`, `Palette_timer = $0F`, `Super_Tails_flag = 1`, `Super_frame_count = 60`.
  - `player_object_control = $81` (suspende controle até a primeira expiração de `Palette_timer` em `SuperHyper_PalCycle`, após 16 chamadas de paleta, quando `Super_palette_status` passa direto para `-1` sem fade-in gradual, `sonic3k.asm:4649-4661@73de97c`).
  - `player_anim = $29` (sequência de poses `$EB, $EC, $ED` em `ArtUnc_Tails_Extra`).
  - Carrega os 4 pássaros dourados `Obj_SuperTailsBirds` no slot `Invincibility_stars` (`sonic3k.asm:35045-35095@73de97c`, arte `ArtKosM_SuperTailsBirds` em `$14C7D4` na VRAM de `ArtTile_Player_1`).
  - Atualiza `max_speed_p2 = $0800`, `acceleration_p2 = $0018`, `deceleration_p2 = $00C0`, zera `player_invincibility_timer`, liga `Status_Invincible`, toca `sfx_SuperTransform` (`$9F`) e `mus_Invincibility` (`$2C`).
- **Manutenção e reversão (`Tails_Super`, `sonic3k.asm:23607-23675@73de97c`):** compartilha a lógica de dreno de 1 anel por segundo (`61` quadros no original sem `FixBugs`) de `SonicKnux_SuperHyper`; ao zerar anéis ou encerrar o ato (`Update_HUD_timer == 0`), zera `Super_Tails_flag = 0`, restaura `max_speed_p2`/`acceleration_p2`/`deceleration_p2` (`$0600/$0C/$80` fora d'água ou `$0300/$06/$40` na água), aciona reversão imediata de paleta (`SuperHyper_PalCycle_RevertNotSonic`, `sonic3k.asm:4725-4736@73de97c`) e libera os Super Flickies (`Obj_SuperTailsBirds_FlyAway`).
- **Paleta:** `SuperHyper_PalCycle_NormalTails` (`sonic3k.asm:4803-4835@73de97c`) cicla `PalCycle_SuperTails` (`$003A8A`) nos índices 8, 9 e 11 da linha 0 (detalhes em `docs/specs/player/tails-sprites.md`).

#### 6.2. Recorte Explícito entre Fase 2 e Fase 3

| Camada / Capacidade | Fase 2 (entrega imediata AIZ1) | Fase 3 (expansão S3&K completo) |
|---------------------|--------------------------------|---------------------------------|
| Tails base (solo, ar, água, hitbox `15×9`/`14×7`, `±1` px, Spin Dash normal) | **Incluído** | Mantido |
| Voo (`480` quadros, `+$08` / `-$20`, teto `-$100`, fadiga) + Nado + fadiga na água | **Incluído** | Mantido |
| Ataque aéreo com hélice (`Touch_Enemy` cone `90°` acima) | **Incluído** | Mantido |
| Extração runtime de `ArtUnc_Tails`, `Map_Tails`, `PLC_Tails` + `Obj_Tails_Tail` (`ArtUnc_Tails_Tail`, `Map_Tails_Tail`, `PLC_Tails_Tail`) | **Incluído** | Mantido (estender `ArtUnc_Tails_Extra` para quadros `$D1..$FA`) |
| SFX SMPS `sfx_Flying` (`$BA`) e `sfx_FlyTired` (`$BB`) com cadência de 16 quadros | **Incluído** | Mantido |
| Contrato de `Super_Tails_flag` e constantes de física Super Tails (`$800/$18/$C0`, `$400/$0C/$60`, Spin Dash `$A00..$E00`) | **Apenas contrato preparado no perfil** (inativo sem Super Esmeraldas; sem bloqueio da Fase 2) | **Ativado** com Special Stages / 7 Super Esmeraldas (ou regra de 5s se Rodolfo solicitar estender a regra de Super Sonic) |
| Ciclo de paleta `PalCycle_SuperTails` + animação `$29` (`ArtUnc_Tails_Extra`) + objeto `Obj_SuperTailsBirds` (4 Super Flickies autônomos) | **Fora da Fase 2** | **Incluído na Fase 3** |

---

## Aritmética e Precisão

- Todas as velocidades (`player_x_vel`, `player_y_vel`, `player_ground_vel`) e acelerações (`+$0008`, `-$0020`, `+$0038`, `-$0028`) operam em complemento de 2 de **16 bits com sinal** em ponto fixo `8.8`.
- Posições (`player_x_pos`, `player_y_pos`) operam em **32 bits** `16.16`; `MoveSprite_TestGravity2` desloca a velocidade 16 bits em 8 bits à esquerda (com extensão de sinal para 32 bits) antes de somar à posição.
- O teste de teto de velocidade no voo (`player_y_vel < -$0100`) e o teste de corte de pulo (`player_y_vel < -$0400` ou `-$0200`) são comparações **com sinal de 16 bits**.
- O contador `player_double_jump_property` é **8 bits sem sinal** (`$F0` = `240` até `0`), e `player_double_jump_flag` é **8 bits sem sinal** (`0`, `1`, `2..$1F`, voltando a `1` ao atingir `$20`).
- Ao entrar na água (`Tails_Water`), `player_x_vel` sofre deslocamento aritmético à direita de 1 bit (`>> 1`) e `player_y_vel` de 2 bits (`>> 2`) em 16 bits com sinal.

---

## Casos de Borda

1. **Aperto de pulo no mesmo quadro em que Tails inicia o voo:** como `Tails_Test_For_Flight` roda dentro de `Tails_Spin_Freespace`, no quadro $t$ do gatilho `double_jump_flag` torna-se `1` e `Status_Roll` é limpo, mas a gravidade do quadro $t$ ainda é a gravidade aérea normal (`+$38` fora d'água / `+$10` na água). `Tails_FlyingSwimming` assume no quadro $t+1$.
2. **Aperto de pulo para subir durante voo só gera aceleração negativa no quadro seguinte:** quando `double_jump_flag == 1` e o jogador aperta A/B/C com `y_vel >= -$0100` e energia `> 0`, `Tails_Move_FlySwim` muda `double_jump_flag` para `2`, mas **ainda executa `y_vel += $0008` nesse mesmo quadro**. Somente no quadro seguinte entra no ramo `double_jump_flag >= 2` e aplica `y_vel -= $0020`.
3. **Impulso residual quando a energia zera no meio de uma subida:** `player_double_jump_property == 0` só é testado no estado `double_jump_flag == 1`. Se a energia zerar enquanto `double_jump_flag` estiver entre `2` e `$1F`, a subida em curso termina normalmente até `y_vel < -$0100` ou `double_jump_flag == $20`, embora `Tails_Set_Flying_Animation` já troque imediatamente para fadiga (`$24`/`$28` e `sfx_FlyTired`).
4. **Respirar bolha grande (`Obj_Bubbler`, `sonic3k.asm:64744-64767@73de97c`) enquanto nada:** a bolha zera `x_vel`, `y_vel` e `ground_vel`, define `player_anim = $15` e `player_move_lock = 35`, mas **não zera `player_double_jump_flag`**. No quadro seguinte, se Tails continuar no ar submerso, `Tails_FlyingSwimming` retoma o nado com a energia restante e `Tails_Set_Flying_Animation` sobrescreve `player_anim` de volta para nado (`$25..$28`).
5. **Desligamento de voo por objeto externo ou dano:** `HurtCharacter` chama `Player_TouchFloor` (`-> Tails_TouchFloor`), que zera `player_double_jump_flag = 0`. Qualquer objeto que ligue o bit 0 de `player_object_control` (como cipós ou a árvore oca da AIZ1) também faz `Tails_Control` zerar `player_double_jump_flag = 0` (`sonic3k.asm:26251-26253@73de97c`).
6. **Impossibilidade de voar ao cair de beirada ou após mola:** se `player_jumping == 0`, `Tails_Test_For_Flight` nunca é alcançado.

---

## Bugs do Original

| Bug | Onde (inclui bloco `FixBugs`, se houver) | Efeito visível | Reproduzir? |
|-----|------------------------------------------|----------------|-------------|
| Ajuste de `player_y_pos` em gravidade invertida ao iniciar voo nega a variável errada (`Ctrl_2_pressed_logical` em vez da diferença de raio) | `sonic3k.asm:28695-28700@73de97c` (sem bloco `FixBugs`) | Em gravidade invertida, ao desenrolar para voar, `y_pos` é ajustado em `-1` px em vez de `+1` px | pendente: decisão da Gerente de Engenharia |
| Teste de derrapagem em `Tails_InputAcceleration_Path` sobrescreve o byte baixo de `ground_vel` antes de comparar com `±$400` | `sonic3k.asm:28107-28120@73de97c`, `:28173-28186@73de97c` (marcado com `FixBugs`) | Limiar de derrapagem ligeiramente assimétrico entre direita e esquerda (idêntico ao bug em `Sonic_Move`) | pendente: decisão da Gerente de Engenharia |
| `Obj_Bubbler` ao desenrolar personagem diferente de Sonic restaura `y_radius = 15`, `x_radius = 9`, `y_pos -= 1`, mas esquece de limpar o bit `Status_Roll` | `sonic3k.asm:64754-64767@73de97c` (sem bloco `FixBugs`) | Se Tails engolir uma bolha rolando na água, permanece com `Status_Roll = 1` apesar de ter raio em pé | pendente: decisão da Gerente de Engenharia |
| `Tails_Super` (via `SonicKnux_SuperHyper`) drena anéis a cada `61` quadros em vez de `60` | `sonic3k.asm:23622-23628@73de97c` (marcado com `FixBugs`) | Dreno ligeiramente mais lento de anéis em Super Tails | pendente: decisão da Gerente de Engenharia |

---

## Situação de Jogo que Exercita a Rotina

No Ato 1 da Angel Island (modo solo Tails, `player_mode == 2`):
1. Confirmar spawn com `y_radius = 15`, `x_radius = 9` e pés alinhados ao terreno (`+4` px em Y no spawn).
2. Executar agachar + Spin Dash e verificar ajuste de `+1` px (sem afundar no solo) e disparo em `$0800..$0C00`.
3. Pular em terreno plano (`y_vel = -$0680`), soltar ou aguardar `y_vel >= -$0400` e apertar pulo novamente para acionar voo (`double_jump_flag = 1`, `double_jump_property = 240`, `Status_Roll = 0`, `y_pos -= 1`, `sfx_Flying` `$BA` a cada 16 quadros).
4. Repetir toques de pulo durante o voo para observar a fase `double_jump_flag = 2..31` (`-$20`/q até o teto `-$100`), manter voando por `480` quadros para validar a transição para cansaço (`anim = $24`, `sfx_FlyTired` `$BB`, recusa de novos impulsos, descida suave a `+$08`/q² até pousar).
5. Voar por baixo de um badnik (ex.: Bloominator/Monkey Dude) para testar o cone superior de ataque das caudas em `Touch_Enemy`.
6. Descer até a piscina da AIZ1 (`Water_level = 1284` px), pular e acionar nado (`anim = $25/$26`, silêncio de `$BA`/`$BB`, velocidade horizontal pela metade), manter até fadiga (`anim = $28`) e emergir nadando pela superfície.

---

## Vetores de Teste Sintéticos

Calculados manualmente a partir das fórmulas desta especificação (sem dados copiados da ROM).

| Caso | Entradas | Saídas esperadas | Como foi calculado |
|------|----------|------------------|--------------------|
| TL-1 (Gatilho de voo no ar) | `player_mode = 2`, `player_status = $06` (`in_air = 1`, `rolling = 1`), `player_jumping = 1`, `player_y_radius = 14`, `player_x_radius = 7`, `player_y_pos = $02000000`, `player_y_vel = -$0380` (`-896`), `player_double_jump_flag = 0`, `Ctrl_2_pressed_logical = $20` (C), `reverse_gravity_flag = 0`, `Super_emerald_count = 0` | `Status_Roll = 0`, `Status_RollJump = 0`, `player_y_radius = 15`, `player_x_radius = 9`, `player_y_pos = $01FF0000` (`-1` px), `player_double_jump_flag = 1`, `player_double_jump_property = $F0` (`240`), `player_anim = $21` (`y_vel < 0`) | `-$0380 >= -$0400`, logo `Tails_JumpHeight` entra em `Tails_Test_For_Flight`; diferença de raio `14 - 15 = -1` somada a `y_pos`; `y_vel < 0` escolhe `anim = $21`. |
| TL-2 (Bloqueio de gatilho na subida rápida) | Mesma entrada de TL-1, porém `player_y_vel = -$0500` (`-1280`) e `Ctrl_2_held_logical = $20` | `player_double_jump_flag` permanece `0`, `Status_Roll` permanece `1`, `player_y_vel` permanece `-$0500` | Como `-$0500 < -$0400`, `Tails_JumpHeight` não desvia para `Tails_Test_For_Flight`. |
| TL-3 (Ciclo de impulso vertical no voo) | Em `Tails_FlyingSwimming`, fora d'água, `camera_min_y_pos = 0`, `player_y_pos = $01800000`, `player_y_vel = +$0040` (`+64`), `player_double_jump_flag = 1`, `player_double_jump_property = 100`, `level_frame_counter = 10` (par). Quadro 1: aperta C (`pressed = $20`). Quadros 2 a 13: sem apertar (`pressed = $00`) | **Q1** (`frame = 10`, par): `property = 100`, `flag` muda `1 -> 2`, aplica `+$08` -> `y_vel = +$0048` (`+72`), move `+$4800`. **Q2** (`frame = 11`, ímpar): `property = 99`, `flag = 2 -> 3`, `y_vel = +$0028` (`+40`). **Q3**: `flag = 3 -> 4`, `y_vel = +$0008`. **Q4**: `flag = 4 -> 5`, `y_vel = -$0018`. **Q5..Q8**: subtrai `$20` por quadro até `y_vel = -$0098` em Q8 (`flag = 9`). **Q9**: `y_vel = -$00B8` (`flag = 10`). **Q10**: `y_vel = -$00D8` (`flag = 11`). **Q11**: `y_vel = -$00F8` (`flag = 12`). **Q12**: `y_vel = -$00F8 - $0020 = -$0118` (`flag = 13`). **Q13**: vê `y_vel = -$0118 < -$0100` e reseta `flag = 1` sem subtrair `$20` | No quadro do aperto `flag` passa a `2` mas ainda soma `+$08`; nos quadros seguintes subtrai `$20` até cruzar abaixo de `-$0100` em Q12, encerrando a subida em Q13. |
| TL-4 (Fadiga após 480 quadros e troca de SFX) | Em `Tails_FlyingSwimming`, fora d'água, `render_flags` bit 7 = `1`, `player_double_jump_flag = 1`, `player_double_jump_property = 1`, `player_y_vel = +$0010`, `level_frame_counter = 7` (ímpar). Quadro atual: `pressed = $20`. Próximo quadro (`level_frame_counter = 8`, par): `pressed = $20` | **Q1 (`frame = 7`, ímpar):** `property` cai `1 -> 0`; aperto rejeitado porque `property == 0`; `y_vel = +$0018`; `player_anim = $24`; `((7 + 8) & $0F) = 15 != 0` (sem SFX). **Q2 (`frame = 8`, par):** `property` segue `0`; aperto rejeitado; `y_vel = +$0020`; `player_anim = $24`; `((8 + 8) & $0F) == 0` -> solicita `sfx_FlyTired` (`$BB`) | Decremento de `property` ocorre antes do teste de aperto; cadência de SFX dispara em `level_frame_counter % 16 == 8`. |
| TL-5 (Nado subaquático e silêncio de SFX) | Em `Tails_FlyingSwimming`, `underwater = 1`, `render_flags` bit 7 = `1`, `player_double_jump_flag = 1`, `player_double_jump_property = 50`, `player_y_vel = -$0020`, `level_frame_counter = 8` | `player_anim = $26` (nadando subindo), **nenhum** SFX de voo disparado, `y_vel = -$0018` (`+$08`), aceleração horizontal máxima limitada por `max_speed_p2 = $0300` | Ramo `underwater == 1` de `Tails_Set_Flying_Animation` escolhe `$26` (`y_vel < 0`) e retorna sem chamar `Play_SFX`. |
| TL-6 (Disparo do Spin Dash do Tails — Normal vs. Super) | Tails agachado em Spin Dash (`player_spin_dash_flag = 1`, `player_spin_dash_counter = $0800`, `facing_left = 0`, `player_y_pos = $02000000`, `reverse_gravity_flag = 0`), solta Baixo | **Normal (`Super_Tails_flag = 0`):** `player_y_radius = 14`, `player_x_radius = 7`, `player_y_pos = $02010000` (`+1` px), `player_ground_vel = $0C00`, `H_scroll_frame_offset = $1800`. **Super (`Super_Tails_flag = 1`):** `player_y_pos = $02010000`, `player_ground_vel = $0E00`, `H_scroll_frame_offset = $1400` | Ajuste de `+1` px em `Tails_Spindash`; tabela Super Tails = `$0A00 + 8 * $0080 = $0E00`; atraso = `$2000 - ((($0E00 - $0800) * 2) & $1F00) = $1400`. |
| TL-7 (Cone de ataque com a hélice em voo) | Tails em voo (`character_id = 1`, `double_jump_flag = 1`, `underwater = 0`) em `(500, 300)` colide com badnik em: (A) `(500, 280)` acima; (B) `(500, 320)` abaixo | (A) `dx = 0`, `dy = +20`, `GetArcTan(0, 20) = $40`, `($40 - $20) & $FF = $20 < $40` -> **destrói badnik**. (B) `dx = 0`, `dy = -20`, `GetArcTan(0, -20) = $C0`, `($C0 - $20) & $FF = $A0 >= $40` -> **sofre dano** (`Touch_ChkHurt`) | Cone superior de `Touch_Enemy` aceita apenas ângulos em `[$20, $5F]`. |

---

## Dependências de Hardware

- **Temporização NTSC (59,92 Hz):** a duração de `480` quadros de voo/nado corresponde a `8,0` segundos nominais (cerca de `8,01` segundos em 59,92 Hz, `docs/research/hardware.md:336`).
- **Síntese FM (YM2612, canal FM4):** `sfx_Flying` (`$BA`) e `sfx_FlyTired` (`$BB`) utilizam exclusivamente o canal FM4 do YM2612 (`docs/research/hardware.md:274-292`), compartilhando a mesma voz FM com transposições opostas (`+$0A` vs. `$FA`). Na casca web, são reproduzidos pelo sintetizador FM em AudioWorklet a partir dos dados lidos da ROM do usuário (ADR-0014).

---

## Perguntas em Aberto

1. **Gerente de Engenharia / Rodolfo (para a Fase 3):** quando Super Tails entrar na Fase 3, ele deve seguir estritamente a regra original das 7 Super Esmeraldas (`Super_emerald_count >= 7`) ou também adotar o gesto alternativo de segurar o botão de pulo por 5 segundos definido para Super Sonic em `docs/specs/player/super-sonic-transformation.md`?
2. **Gerente de Engenharia:** decidir se os 4 bugs catalogados na seção "Bugs do original" serão reproduzidos fielmente no modo lockstep ou corrigidos (equivalente a `FixBugs = 1`).

---

## Fontes

- Clone `skdisasm@73de97c` (`docs/specs/SOURCES.md`), consultado em 2026-11-29:
  - `sonic3k.asm:4640-4931@73de97c` (`SuperHyper_PalCycle`, `SuperHyper_PalCycle_NormalTails`, `PalCycle_SuperTails`).
  - `sonic3k.asm:8389-8428@73de97c` (spawn de `Obj_Tails` em `Player_mode == 0` e `Player_mode == 2`).
  - `sonic3k.asm:20646-21040@73de97c` (`TouchResponse`, `Touch_Enemy` com cone de ataque aéreo de Tails).
  - `sonic3k.asm:21101-21140@73de97c` (`HurtCharacter`) e `:24375-24410@73de97c` (`Player_TouchFloor`).
  - `sonic3k.asm:23607-23675@73de97c` (`Tails_Super` e `SonicKnux_SuperHyper`).
  - `sonic3k.asm:26096-26390@73de97c` (`Obj_Tails`, `Tails_Init`, `Tails_Control`, `Tails_Modes`, `Tails_Display`).
  - `sonic3k.asm:27460-28905@73de97c` (`Tails_Water`, `Tails_Stand_Path`, `Tails_Stand_Freespace`, `Tails_FlyingSwimming`, `Tails_Move_FlySwim`, `Tails_Set_Flying_Animation`, `Tails_Spin_Path`, `Tails_Spin_Freespace`, `Tails_InputAcceleration_Path`, `Tails_RollSpeed`, `Tails_InputAcceleration_Freespace`, `Tails_Check_Screen_Boundaries`, `Tails_Roll`, `Tails_Jump`, `Tails_JumpHeight`, `Tails_Test_For_Flight`, `Tails_Transform`, `Tails_Spindash`).
  - `sonic3k.asm:28911-29368@73de97c` (`Tails_DoLevelCollision`, `Tails_TouchFloor`, estados ferido/morte/afogado).
  - `sonic3k.asm:35045-35095@73de97c` (`Obj_SuperTailsBirds`), `:38340-38400@73de97c` (`MoveCameraY` / `Distance_from_top_P2`), `:40970-41005@73de97c` (`Monitor_Give_SuperSonic`), `:64715-64775@73de97c` (`Obj_Bubbler`).
  - `sonic3k.constants.asm:319-324@73de97c`, `:385@73de97c`, `:597-613@73de97c`, `:653@73de97c`, `:716-717@73de97c`, `:890-892@73de97c`, `:970@73de97c`, `:1629@73de97c`, `:1656-1657@73de97c`.
  - `Sound/SFX/BA - Flying.asm:1-33@73de97c` e `Sound/SFX/BB - Flying (Tired).asm:1-13@73de97c`.
- `docs/research/hardware.md:274-292`, `:336`; `docs/specs/RAM_MAP.md`; `docs/specs/player/modes.md`; `docs/specs/player/spindash.md`; `docs/specs/player/water-drowning.md`.
