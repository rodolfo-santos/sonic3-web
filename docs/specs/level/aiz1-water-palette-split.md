# Fase: paleta da água da AIZ1 e troca por linha de tela

| Campo | Valor |
|-------|-------|
| Rotinas | Carga da paleta `LoadWaterPalette` (`sonic3k.asm:9853-9900@73de97c`), preparo da água `CheckLevelForWater` (`:9787-9852`), cálculo da linha `Handle_Onscreen_Water_Height` (`:8506-8545`), envio por quadro `VInt_0_Level` (`:605-632`), troca na linha `HInt3` (`:1031-1070`) e `HInt4` (`:1143-1190`), tabela `WaterTransition_AIZ1` (`:9351-9368`) |
| Dados | `Levels/AIZ/Palettes/Water.bin` (ato 1) e `Act 2 Water.bin` (`Split/sk.txt:167-168@73de97c`) |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-20 |
| Complementa | `docs/specs/level/palettes-plc.md` (cargas de paleta) e `docs/specs/level/aiz1-water-level.md` (altura da água) |
| Pedido de origem | Rodolfo, item D |

## Dados na ROM

- Paleta da água do ato 1: imagem de 4 MiB, de `$A8C9C` até `$A8D1B` (128 bytes, fim exclusivo `$A8D1C`) (`Split/sk.txt:167@73de97c`). Ato 2: `$A8D1C` a `$A8D9B` (`:168`).
- Formato: 64 cores de 16 bits do VDP (palavra com 3 bits por componente, na ordem azul, verde, vermelho; bit 0 sempre 0), 4 linhas de 16 cores, linha 0 primeiro. Carregada em `Water_palette` (RAM, 128 bytes), cópia ativa; existe um buffer-alvo para fades (`Target_water_palette`) (`docs/specs/level/palettes-plc.md`).
- A tabela de troca por linha (`WaterTransition_AIZ1`) fica no código do S&K, perto de `sonic3k.asm:9351`; o endereço na imagem não consta em `Split/sk.txt` (pendência). Formato: uma palavra com o número de entradas menos 1 (aqui 15, ou seja, 16 entradas) e depois uma palavra por entrada, cada uma um deslocamento em bytes dentro da paleta da água. Cada entrada copia **3 cores** (6 bytes) a partir desse deslocamento.

## O que vem de cada linha de paleta

Com as 16 entradas da AIZ1 (3 cores cada, 48 no total), o que muda na água, por índice de cor de 0 a 63 (linha = índice / 16):

| Linha | Cores que passam a vir de `Water_palette` | Cores que ficam iguais às de fora d'água |
|-------|--------------------------------------------|------------------------------------------|
| 0 | 1 a 15 | 0 (cor de fundo) |
| 1 | 17 a 31 | 16 |
| 2 | 33 a 44 | 32 e 45 a 47 |
| 3 | 49 a 54 | 48 e 55 a 63 |

(Conferido calculando a união dos intervalos das 16 entradas; 48 cores trocadas, 16 mantidas.) Em consequência, **a cor de fundo (0) e as cores 16, 32 e 48 de cada linha nunca mudam na linha de água**, e a linha 3 quase toda fica igual.

## Quando e como a troca acontece

1. A cada quadro, no V-Int, a paleta normal inteira (64 cores) vai para a CRAM, a não ser que a tela inteira esteja submersa; nesse caso vai a `Water_palette` inteira, as 64 cores, inclusive as 16 que a troca por linha não toca (`sonic3k.asm:617-632@73de97c`). Em seguida o V-Int reajusta o contador de interrupção horizontal para a linha calculada.
2. Linha de água: `Water_level - Camera_Y_pos`. Se for maior que zero, vira o valor do contador de linha, limitado: de `$DF` (223) para cima vale `$FF` (nenhuma troca nesse quadro). Se for zero ou negativo (superfície acima do topo da tela), liga o sinalizador de tela cheia submersa e o contador fica `$FF` (`sonic3k.asm:8517-8545@73de97c`).
3. Quando o contador é menor que `$DF`, o H-Int dispara nessa linha. Ele copia as entradas da tabela uma a uma para a CRAM, da primeira para a última, 3 cores por entrada. O H-Int escolhido para a AIZ1 é o `HInt3`; em consoles mais rápidos (medida de ciclos de V-Int maior ou igual a `$1000`) é o `HInt4`. Os dois fazem a mesma troca e só diferem em esperas de tempo (`sonic3k.asm:9823-9831@73de97c`).
4. Corte perto do fim da tela: se o contador é 200 ou mais, o número de entradas copiadas cai em `contador - 200`. Com 200 copia as 16; com 201, as 15 primeiras; ... com 215, 1; com 216 ou mais, nenhuma (`sonic3k.asm:1044-1050@73de97c`). Como se copia na ordem da tabela, o corte tira as últimas entradas.
5. A troca é feita aos poucos, de propósito, para jogar os pontos de cor para fora da área visível. No original, as cores mudam dentro da própria linha do contador, em sequência.
6. Na imagem, o ponto de partida da água no ato 1 é fixo (`docs/specs/level/aiz1-water-level.md`); a linha só varia com a câmera.

Para a web: aplicar a troca por scanline na primeira linha submersa. A primeira linha submersa é a do contador mais uma [dedução: a interrupção ocorre depois de `contador + 1` linhas; confirmar com o Pesquisador Técnico em `docs/research/hardware.md`].

## Constantes

| Nome | Hex | Decimal | Unidade | Fonte |
|------|-----|---------|---------|-------|
| Início da paleta da água do ato 1 | `$A8C9C` | 691356 | byte na imagem | `Split/sk.txt:167@73de97c` |
| Tamanho | `$80` | 128 | bytes (64 cores) | `Split/sk.txt:167@73de97c` |
| Entradas da tabela da AIZ1 | `16` | 16 | entradas de 3 cores | `sonic3k.asm:9351-9368@73de97c` |
| Valor "sem troca" do contador | `$FF` | 255 | linha | `sonic3k.asm:8538@73de97c` |
| Limite de linha para valer | `$DF` | 223 | linha | `sonic3k.asm:8541@73de97c` |
| Início do corte | `200` | 200 | linha | `sonic3k.asm:1045@73de97c` |
| Velocidade que escolhe `HInt4` | `$1000` | 4096 | ciclos de V-Int | `sonic3k.asm:9826@73de97c` |

Conversões: `printf '%d\n' 0xA8C9C 0xDF 0x1000`.

## Vetores de teste sintéticos

| Caso | Entrada | Esperado |
|------|---------|----------|
| Linha normal | água em Y 700, câmera em Y 500 | contador 200, 16 entradas copiadas |
| Corte | contador 210 | 6 entradas copiadas (as 6 primeiras da tabela) |
| Fora da tela | água em Y 900, câmera em Y 500 | diferença 400, contador `$FF`, sem troca |
| Tela cheia | água em Y 400, câmera em Y 500 | sinalizador ligado; o V-Int envia as 64 cores da paleta da água |
| Cor de fundo | qualquer linha | a cor 0 da CRAM não muda na troca |

## Situação de jogo que exercita a rotina

AIZ1, aproximando-se da água pela rampa: a linha de água sobe e desce na tela com a câmera, e quando a câmera passa totalmente abaixo da superfície a tela inteira usa a paleta da água.

## Pendências

1. Endereço da tabela de troca na imagem e conteúdo da paleta da água: ler da ROM do usuário.
2. Conferir na ROM se as 16 cores que a troca não toca (0, 16, 32, 45 a 48, 55 a 63) são iguais nas duas paletas. Se forem, não há salto visual ao passar do modo dividido para o modo de tela cheia; se não forem, há [dedução: o desenho do jogo sugere que são iguais].
3. Mesma lógica para o ato 2 usa outra tabela (`WaterTransition_AIZ2`, `sonic3k.asm:9370@73de97c`).
