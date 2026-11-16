# Objetos de cenário e interativos da Angel Island Act 1 (PLCs, mapeamentos e comportamento)

| Campo | Valor |
|-------|-------|
| Dono | Gerente de Engenharia |
| Tarefa | Especificação limpa dos objetos de cenário e interativos da AIZ1 (`Obj_AIZForegroundPlant`, `Obj_Spring`, `Obj_Monitor`, `Obj_Spikes`, `Obj_AIZLRZEMZRock`, plataformas, cipós, `Obj_StarPost`, badniks) |
| Status | em implementação |
| Atualizado em | 2026-11-16 |
| Fontes | `sonic3k.asm:40482-40750@73de97c`, `sonic3k.asm:41034@73de97c`, `sonic3k.asm:42307-42333@73de97c`, `sonic3k.asm:43878-44000@73de97c`, `sonic3k.asm:44824-44920@73de97c`, `sonic3k.asm:46138-46850@73de97c`, `sonic3k.asm:47540-47800@73de97c`, `sonic3k.asm:48444@73de97c`, `sonic3k.asm:48965-49040@73de97c`, `sonic3k.asm:50798-50880@73de97c`, `sonic3k.asm:58460-58550@73de97c`, `sonic3k.asm:59927-60000@73de97c`, `sonic3k.asm:60470-60605@73de97c`, `sonic3k.asm:61594-61680@73de97c`, `sonic3k.asm:64383-64387@73de97c`, `sonic3k.asm:182360-182850@73de97c`, `sonic3k.asm:199729-199789@73de97c`, `sonic3k.asm:200012-200014@73de97c`; `Levels/AIZ/Debug/Act 1.asm:1-30@73de97c`; `Levels/Misc/Object pointers - SK Set 1.asm:1-145@73de97c`; `sonic3k.constants.asm:1187-1210@73de97c`, `sonic3k.constants.asm:1415-1440@73de97c` |
| Escopo | Cargas de arte PLC (Nemesis, Kosinski Moduled e não comprimida), tabelas de mapeamento na ROM combinada de 4 MiB e comportamento dos objetos ativos em Angel Island Act 1 |

---

## 1. Blocos de arte PLC na ROM combinada S3&K (4 MiB)

Ao carregar Angel Island Act 1, a fase utiliza os blocos padrão (`PLC_00`/`PLC_01`, `PLC_02`, `PLC_4E`), a lista específica de AIZ1 (`PLC_0B`), e a lista Kosinski Moduled de inimigos (`PLCKosM_AIZ`, complementada pela arte não comprimida `ArtUnc_AIZRhinobot`):

| Símbolo na disassembly | Endereço inicial na ROM | Formato | Tile base em VRAM | Fonte |
|------------------------|------------------------:|---------|------------------:|-------|
| `ArtNem_PlayerLifeIcon` | `$190D34` | Nemesis | `$07D4` | `sonic3k.asm:199729@73de97c`, `sonic3k.constants.asm:1438@73de97c` |
| `ArtNem_RingHUDText` | `$192AEE` | Nemesis | `$06BC` | `sonic3k.asm:199732@73de97c`, `sonic3k.constants.asm:1435@73de97c` |
| `ArtNem_EnemyPtsStarPost` | `$192D2A` | Nemesis | `$05E4` | `sonic3k.asm:199733@73de97c`, `sonic3k.constants.asm:1430@73de97c` |
| `ArtNem_Explosion` | `$19200A` | Nemesis | `$05A0` | `sonic3k.asm:199737@73de97c`, `sonic3k.constants.asm:1429@73de97c` |
| `ArtNem_Animals2` | `$1931D6` | Nemesis | `$0592` | `sonic3k.asm:199739@73de97c`, `sonic3k.constants.asm:1428@73de97c` |
| `ArtNem_Animals1` | `$1935A8` | Nemesis | `$0580` | `sonic3k.asm:199738@73de97c`, `sonic3k.constants.asm:1427@73de97c` |
| `ArtNem_Monitors` | `$190F4A` | Nemesis | `$04C4` | `sonic3k.asm:199731@73de97c`, `sonic3k.constants.asm:1422@73de97c` |
| `ArtNem_SpikesSprings` | `$1927FE` | Nemesis | `$0494` | `sonic3k.asm:200013@73de97c`, `sonic3k.constants.asm:1420@73de97c` |
| `ArtNem_Bubbles` | `$191B46` | Nemesis | `$045C` | `sonic3k.asm:199787@73de97c`, `sonic3k.constants.asm:1418@73de97c` |
| `ArtNem_AIZSwingVine` | `$38D8BC` | Nemesis | `$041B` | `sonic3k.asm:199783@73de97c`, `sonic3k.constants.asm:1196@73de97c` |
| `ArtNem_AIZFloatingPlatform` | `$38D586` | Nemesis | `$03F7` | `sonic3k.asm:199788@73de97c`, `sonic3k.constants.asm:1194@73de97c` |
| `ArtNem_AIZFallingLog` | `$38E4D8` | Nemesis | `$03CF` | `sonic3k.asm:199786@73de97c`, `sonic3k.constants.asm:1192@73de97c` |
| `ArtNem_AIZMisc1` | `$38DC90` | Nemesis | `$0333` | `sonic3k.asm:199785@73de97c`, `sonic3k.constants.asm:1191@73de97c` |
| `ArtNem_AIZSlideRope` | `$38DA22` | Nemesis | `$0324` | `sonic3k.asm:199784@73de97c`, `sonic3k.constants.asm:1190@73de97c` |
| `ArtKosM_AIZ_Bloominator` | `$367DCA` | Kosinski Moduled | `$052A` | `sonic3k.asm:64385@73de97c`, `sonic3k.constants.asm:1205@73de97c` |
| `ArtKosM_AIZ_MonkeyDude` | `$36800C` | Kosinski Moduled | `$0548` | `sonic3k.asm:64384@73de97c`, `sonic3k.constants.asm:1206@73de97c` |
| `ArtUnc_AIZRhinobot` | `$36732A` | 4bpp não comprimida (`21` tiles) | `$0500` | `sonic3k.asm:182772-182774@73de97c`, `sonic3k.constants.asm:1203@73de97c` |

Os blocos que referenciam tile base `$0001` (como `Obj_CollapsingPlatform`, `Obj_CorkFloor` e `Obj_AIZ1Tree`) leem diretamente os tiles do cenário principal já carregados em VRAM a partir do tile `$0001`.

---

## 2. Tabelas de mapeamento (`Map_*`) na ROM combinada

Todas as tabelas de mapeamento de sprite da AIZ1 seguem o formato padrão S3&K (tabela de offsets de 16 bits por quadro seguida de contador de peças de 16 bits e registros de 6 bytes por peça: `dy` em 8 bits com sinal, código de tamanho VDP em 8 bits, palavra de atributo relativa de 16 bits e `dx` em 16 bits com sinal):

| Símbolo na disassembly | Offset na ROM | ID do objeto | Fonte |
|------------------------|--------------:|-------------:|-------|
| `Map_Monitor` | `$01DBA2` | `$01` | `sonic3k.asm:41034@73de97c` |
| `Map_Explosion` | `$01E758` | (efeito) | `sonic3k.asm:42307@73de97c` |
| `Map_AIZMHZRideVine` | `$022B9E` | `$06`, `$0C` | `sonic3k.asm:47535@73de97c` |
| `Map_Spring` (vermelha) | `$02375C` | `$07` | `sonic3k.asm:48444@73de97c` |
| `Map_Spring2` (amarela) | `$023772` | `$07` | `sonic3k.asm:48444@73de97c` |
| `Map_Spikes` | `$024456` | `$08` | `sonic3k.asm:49458@73de97c` |
| `Map_AIZFloatingPlatform` | `$0256A2` | `$51` | `Levels/AIZ/Debug/Act 1.asm:30@73de97c` |
| `Map_StarPost` | `$02D348` | `$34` | `Levels/AIZ/Debug/Act 1.asm:20@73de97c` |
| `Map_AIZ1Tree` | `$21C3E8` | `$09` | `sonic3k.asm:42312@73de97c` |
| `Map_AIZ1ZiplinePeg` | `$21C42A` | `$0A` | `sonic3k.asm:42324@73de97c` |
| `Map_AIZRock` | `$21DCDC` | `$05` | `Levels/AIZ/Debug/Act 1.asm:10@73de97c` |
| `Map_AIZCollapsingPlatform` | `$21E6C8` | `$04` | `Levels/AIZ/Debug/Act 1.asm:13@73de97c` |
| `Map_AIZCorkFloor` | `$229B60` | `$2A` | `Levels/AIZ/Debug/Act 1.asm:22@73de97c` |
| `Map_AIZFallingLog` | `$22AE30` | `$2D` | `Levels/AIZ/Debug/Act 1.asm:16@73de97c` |
| `Map_AIZForegroundPlant` | `$22B8EC` | `$35` | `Levels/AIZ/Debug/Act 1.asm:23@73de97c` |
| `Map_Rhinobot` | `$3615A8` | `$8D` | `Levels/AIZ/Debug/Act 1.asm:17@73de97c` |
| `Map_Bloominator` | `$3616C0` | `$8C` | `Levels/AIZ/Debug/Act 1.asm:18@73de97c` |
| `Map_MonkeyDude` | `$361776` | `$8E` | `Levels/AIZ/Debug/Act 1.asm:19@73de97c` |

---

## 3. Comportamento dos objetos da Angel Island Act 1

### 3.1. Plantas de primeiro plano (`Obj_AIZForegroundPlant`, ID `$35`, `sonic3k.asm:60470-60605@73de97c`)

1. **Quadro e atributo de renderização:** `mapping_frame = subtype & $0F` (`0` ou `1`). Usa `ArtTile_AIZMisc1 = $0333`, linha de paleta `2`, prioridade alta (`1`).
2. **Fator de paralaxe por `mode = (subtype >> 4) & $07`:**
   - Modo `0`: posição fixa `(baseX, baseY)` sem paralaxe.
   - Modo `1`: deslocamento com divisão aritmética por `16` (`shift = 4`).
   - Modo `2`: deslocamento com divisão aritmética por `8` (`shift = 3`).
   - Modo `3`: deslocamento com divisão aritmética por `4` (`shift = 2`).
   - Modo `4`: deslocamento com divisão aritmética por `2` (`shift = 1`).
   - Modo `5` ou maior: deslocamento unitário (`shift = 0`).
3. **Fórmula da posição em tela (`sonic3k.asm:60514-60605@73de97c`):**
   - `dx = (baseX - 160 - camX) >> shift` e `drawX = baseX + dx`.
   - `dy = (baseY - 112 - camY) >> shift` e `drawY = baseY + dy`.

### 3.2. Molas (`Obj_Spring`, ID `$07`, `sonic3k.asm:47540-47800@73de97c`)

1. **Cor e força:** bit `1` do `subtype` define a força e o conjunto de mapeamentos:
   - Bit `1` = `0`: mola vermelha (`Map_Spring`), força `-$1000` (`16` pixels/quadro).
   - Bit `1` = `1`: mola amarela (`Map_Spring2`), força `-$0A00` (`10` pixels/quadro).
2. **Orientação (`(subtype >> 4) & $07`):**
   - `0`: para cima (`ArtTile_SpikesSprings + $10`, quadro em repouso `0`, estendida `2`). Ao contato superior, aplica `y_vel = -strength`, ativa `STATUS_IN_AIR`, limpa `spin_dash_flag` e dispara som de mola.
   - `1`: horizontal (`ArtTile_SpikesSprings + $20`, quadro em repouso `3`, estendida `5`). Em `hFlip = false` aponta para a direita (`+strength`); em `hFlip = true` aponta para a esquerda (`-strength`). Aplica `ground_vel = x_vel = ±strength`.
   - `2`: para baixo (`ArtTile_SpikesSprings + $10`, quadro `6`, espelhamento vertical). Ao contato inferior, aplica `y_vel = +strength`.

### 3.3. Monitores (`Obj_Monitor`, ID `$01`, `sonic3k.asm:40482-40750@73de97c`)

1. **Arte e animação:** `ArtTile_Monitors = $04C4`, linha de paleta `0`. Quando inteiro, alterna rapidamente entre o quadro `0` (estática) e `subtype + 2` (ícone: anéis `subtype = 3`, tênis `subtype = 4`, escudo de fogo `subtype = 5`, escudo elétrico `subtype = 6`, escudo bolha `subtype = 7`, invencibilidade `subtype = 8`, vida extra `subtype = 2`).
2. **Interação física:**
   - Atua como sólido lateral e superior quando o jogador não está rolando nem atacando no ar.
   - Quando o jogador colide em estado de rolamento/pulo giratório (`STATUS_ROLLING` ou `STATUS_ROLL_JUMP`), o monitor quebra: passa ao quadro `$0B` (carcaça quebrada), instancia explosão de fumaça (`Map_Explosion`, `ArtTile_Explosion = $05A0`), rebate `y_vel` se estiver descendo no ar e aplica a recompensa ao jogador (`+10` anéis para `subtype = 3`, vidas ou bits de escudo em `player_status_secondary`).

### 3.4. Espinhos (`Obj_Spikes`, ID `$08`) e Pedras (`Obj_AIZLRZEMZRock`, ID `$05`)

1. **`Obj_Spikes` (`sonic3k.asm:48965-49040@73de97c`):** usa `ArtTile_SpikesSprings + $08` (vertical) ou `ArtTile_SpikesSprings` (horizontal), `Map_Spikes`, linha `0`, quadro `(subtype >> 4) & $07`. Bloqueia como objeto sólido ao jogador.
2. **`Obj_AIZLRZEMZRock` (`sonic3k.asm:43878-44000@73de97c`):** usa `ArtTile_AIZMisc1 = $0333`, `Map_AIZRock`, linha `1`, quadro `(subtype >> 4) & $07` (`0..2`). Sólido em todas as faces; pode ser quebrado quando quebrável (`subtype` com bits inferiores ativos) ao ser atingido em rolamento rápido.

### 3.5. Plataformas, Checkpoint (`Obj_StarPost`), Cipós e Inimigos

1. **Plataformas:**
   - `Obj_CollapsingPlatform` (`$04`, tile base `$0001`, linha `2`, `Map_AIZCollapsingPlatform`) e `Obj_FloatingPlatform` (`$51`, `ArtTile_AIZFloatingPlatform = $03F7`, linha `2`, `Map_AIZFloatingPlatform`), `Obj_CorkFloor` (`$2A`, tile base `$0001`, linha `2`, `Map_AIZCorkFloor`), `Obj_AIZFallingLog` (`$2D`, `ArtTile_AIZFallingLog = $03CF`, linha `2`, `Map_AIZFallingLog`): oferecem superfície sólida superior para pouso e corrida.
2. **Cenário e Checkpoint:**
   - `Obj_StarPost` (`$34`, `ArtTile_StarPost + 8 = $05EC`, `Map_StarPost`, linha `0`): gira a cabeça ao contato do jogador.
   - `Obj_AIZ1Tree` (`$09`, tile base `$0001`, `Map_AIZ1Tree`, linha `2`), `Obj_AIZ1ZiplinePeg` (`$0A`, `ArtTile_AIZSlideRope = $0324`, `Map_AIZ1ZiplinePeg`, linha `2`), `Obj_AIZRideVine` (`$06`) e `Obj_AIZGiantRideVine` (`$0C`, `ArtTile_AIZSwingVine = $041B`, `Map_AIZMHZRideVine`, quadro `$21` na âncora e `$1C..$20` no cipó/alça).
3. **Inimigos (Badniks):**
   - `Obj_Bloominator` (`$8C`, `ArtTile_Bloominator = $052A`, linha `1`, `Map_Bloominator`): planta fixa animada.
   - `Obj_Rhinobot` (`$8D`, `ArtTile_Rhinobot = $0500`, linha `1`, `Map_Rhinobot`): patrulha horizontalmente e avança.
   - `Obj_MonkeyDude` (`$8E`, `ArtTile_MonkeyDude = $0548`, linha `1`, `Map_MonkeyDude`): oscila verticalmente na árvore.
   - Contato com o jogador em rolamento (`STATUS_ROLLING` ou `STATUS_ROLL_JUMP`) destrói o badnik com explosão (`ArtTile_Explosion`) e rebate o jogador no ar.
