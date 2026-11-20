# Áudio: efeitos sonoros da AIZ1 (pulo, mola, derrapagem, splash, afogamento, rolamento, quebras e jingle)

| Campo | Valor |
|-------|-------|
| Dados | `Sound/SFX/*.asm`, `Sound/Music/Invincible (Sonic & Knuckles).asm` (`@73de97c`); IDs em `sonic3k.constants.asm:1521-1660`, `:1506@73de97c` |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-20 |
| Complementa | `docs/specs/audio/smps-fm-psg-sfx-format.md` (formatos, comandos e envelopes), `docs/specs/audio/sfx-ring-spindash.md` |
| Pedido de origem | Especialista em Áudio FM e Rodolfo |

Nenhum destes efeitos usa DAC ou amostra: são todos FM e PSG. O pan só aparece quando está indicado; sem comando de pan o canal fica no centro (`$C0`). Tempos em ticks do driver (um por quadro, divisor de tempo 1). Em "canal", o número depois do canal é a transposição do cabeçalho e o volume (atenuação) inicial.

## Efeitos

| ID | Nome | Quem pede e quando | Canais (transposição, volume) | Pan | Comandos usados | Notas |
|----|------|--------------------|-------------------------------|-----|-----------------|-------|
| `$62` | `sfx_Jump` | `Sonic_Jump` ao iniciar o pulo (`sonic3k.asm:23368@73de97c`) | PSG1 (0, 0) | nenhum (PSG é mono) | `$F5` (envelope 13), `$F0` | duas notas: fá e si bemol baixos (5 e 21 ticks), com vibrato na segunda |
| `$B1` | `sfx_Spring` | `Obj_Spring` ao lançar (`sonic3k.asm:47805`) e rotinas de jogador (`:11702`, `:12206`) | FM5 (0, 2) | centro | `$EF` (2 vozes), `$F0`, `$F4`/`$FA`, `$E6`, laço `$F7` | nota longa com vibrato, depois 25 repetições de nota curta caindo de volume 1 por repetição, com a segunda voz |
| `$36` | `sfx_Skid` | derrapagem ao frear a mais de `$400` (`sonic3k.asm:22876`, `:22942`) | PSG2 (0, 0) e PSG1 (-2, 0) | nenhum | `$F5` (envelope 13), `$F7` | série de notas curtas de 1 tick com pausas; o PSG1 é a mesma sequência um tick depois e 2 semitons abaixo |
| `$39` | `sfx_Splash` | entrada na água (`sonic3k.asm:22278`, `:22319`, `:27501`) | PSG3 ruído (+12, 3) e FM5 (0, 6) | centro | `$F3` modo `$E7`, `$F5` (13), `$EC`, `$E7`, `$F7` | o ruído dura cerca de 120 ticks, com queda gradual de volume; a FM5 é uma nota grave de 20 ticks |
| `$3B` | `sfx_Drown` | quando o ar zera (`sonic3k.asm:33583`) | FM4 (+12, 4) e FM5 (+14, 2) | centro | `$EF`, `$F0`, `$E6`, `$F7` | FM5 começa no tick 0, FM4 6 ticks depois; cada uma repete 10 notas com 3 de atenuação a mais por repetição |
| `$3C` | `sfx_Roll` | início do rolamento (`sonic3k.asm:21752`, `:23305`, `:25969`) | FM4 (+12, 5) | centro | `$EF`, `$F0`, `$E7`, `$E6`, `$F7` | nota longa de 37 ticks e depois 42 repetições curtas que perdem 1 de volume a cada uma |
| `$3D` | `sfx_Break` | `Obj_Explosion`: quebra da carcaça do monitor, badniks, chefes (`sonic3k.asm:42220`) | FM5 (0, 0) e PSG3 ruído (+12, 2) | centro | `$EF`, `$F0`, `$F5` (envelope 14), `$F3` modo `$E7` | FM de 22 ticks com vibrato e ruído de 27 ticks com envelope curto (um tick audível) |
| `$59` | `sfx_Collapse` | quebra da pedra da AIZ (`sonic3k.asm:44112`, ver `objects/aiz-breakable-rock.md`) | FM3 (+16), FM4 (0), FM5 (+16), PSG3 ruído (+12), todos com volume 0 | FM3 direita, FM5 esquerda, FM4 e PSG centro | `$E0`, `$EF`, `$F0`, `$EC`, `$F3`, `$F6`, `$F7`, `$E7` | FM4: nota grave de 16 ticks com vibrato; PSG3: nota repetida 6 vezes caindo 3 de volume por vez |
| `$3E` `$3F` `$41` | escudos (fogo, bolha, raio) | coleta do monitor (`sonic3k.asm:40884`, `:40904`, `:40924`) | FM5 compartilhada, transposição -24, -10, +10 | centro | `$EF` | mesma melodia nos três, com vozes e transposições diferentes |
| `$2C` | `mus_Invincibility` | monitor de invencibilidade (`sonic3k.asm:40951`) e retorno (`:22095`) | DAC, FM1 a FM5, PSG1 a PSG3 | ver o cabeçalho da música | todos os de música | é música, não efeito: 6 canais FM/DAC e 3 PSG, tempo `$70` e divisor 1; usa bateria em DAC (`Snd_Invic`, `Sound/Music/Invincible (Sonic & Knuckles).asm:1-16`) |

## Quebra de monitor e de pedra

- **Carcaça do monitor:** `sfx_Break` (`$3D`), tocado uma vez por `Obj_Explosion` quando o monitor é aberto (`docs/specs/player/shields-powerups.md`). Mesmo som dos badniks.
- **Ícone do monitor:** não tem som próprio de quebra; o ícone toca o som da recompensa, cada uma no momento em que o ícone para de subir: anéis `$33` (alternância esquerda e direita ver `sfx-ring-spindash.md`), escudo de fogo `$3E`, de bolha `$3F`, de raio `$41`, vida extra a música de vida (`mus_ExtraLife`), invencibilidade `$2C` (música), e assim por diante (`sonic3k.asm:40812-41020@73de97c`).
- **Pedra:** só o `$59`. Não há som separado para "estilhaçamento": a rotina de fragmentos toca o `$59` uma vez, no fim da criação dos fragmentos. O mesmo som vale para as pedras de EMZ e LRZ, que usam a mesma rotina.

## Constantes

| Nome | Hex | Decimal | Unidade | Fonte |
|------|-----|---------|---------|-------|
| `sfx_Jump` | `$62` | 98 | id | `sonic3k.constants.asm:1568@73de97c` |
| `sfx_Spring` | `$B1` | 177 | id | `sonic3k.constants.asm:1647@73de97c` |
| `sfx_Skid` | `$36` | 54 | id | `sonic3k.constants.asm:1524@73de97c` |
| `sfx_Splash` | `$39` | 57 | id | `sonic3k.constants.asm:1527@73de97c` |
| `sfx_Drown` | `$3B` | 59 | id | `sonic3k.constants.asm:1529@73de97c` |
| `sfx_Roll` | `$3C` | 60 | id | `sonic3k.constants.asm:1530@73de97c` |
| `sfx_Break` | `$3D` | 61 | id | `sonic3k.constants.asm:1531@73de97c` |
| `sfx_Collapse` | `$59` | 89 | id | `sonic3k.constants.asm:1559@73de97c` |
| `mus_Invincibility` | `$2C` | 44 | id de música | `sonic3k.constants.asm:1506@73de97c` |

Conversões: `printf '%d\n' 0x62 0xB1 0x36 0x39 0x3B 0x3C 0x3D 0x59 0x2C`.

## Pendências

1. Transposição exata de cada escudo (`$3E`, `$3F`, `$41`) e o envelope PSG 23 do `$42`: ler da ROM.
2. Mapa de canais do jingle de invencibilidade: os dados são música e seguem `smps-aiz1.md`.
