# Objetos: poeira do spin dash e da derrapagem (`Obj_DashDust`)

| Campo | Valor |
|-------|-------|
| Rotinas | `Obj_DashDust` (`sonic3k.asm:33994-34185@73de97c`), carga de tiles `DashDust_Load_DPLC` (`:34177-34211`); gatilhos em `sonic3k.asm:23697`, `:23768` (spin dash do Sonic) e `:22882`, `:22948` (derrapagem) |
| Dados | `General/Sprites/Dash Dust/Anim - Dash Dust.asm`, `Map - Dash Dust.asm`, `DPLC - Dash Dust.asm` (`@73de97c`), arte `Dash Dust.unc` (`sonic3k.asm:202082@73de97c`) |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-20 |
| Complementa | `docs/specs/player/spindash.md` (quando `Dust_anim` muda) |
| Pedido de origem | Plataforma Web #2 e Rodolfo, itens 2 e A |

## Propósito

Descrever o objeto de poeira que o jogador carrega consigo: a arte na ROM, os quadros, o tempo, a posição relativa ao Sonic e o espelhamento, para o spin dash e para a derrapagem.

## Arte e formato

- Arte **descomprimida** (4 bits por pixel, 32 bytes por tile). Início `$18A604`, fim exclusivo `$18BD44` na imagem de 4 MiB (metade S&K) (`Split/sk.txt:301@73de97c`). Tamanho 5952 bytes, 186 tiles.
- Destino na VRAM: tile `$07E0` (byte `$FC00`) para o jogador 1 e `$07F0` (byte `$FE00`) para o jogador 2 (`sonic3k.constants.asm:1439-1440@73de97c`).
- Mapeamento, lista de carga (DPLC) e scripts de animação têm o mesmo formato descrito em `docs/specs/objects/bubble-shield-art.md` (peça de 6 bytes; entrada de DPLC com "tiles menos 1" nos 4 bits altos e índice de tile nos 12 baixos). Estão em memória nesta ordem, logo depois do código do objeto: scripts, mapeamento (30 quadros, 0 a 29), lista de carga (30 listas) (`sonic3k.asm:34217-34223@73de97c`).
- A carga do quadro só acontece quando o quadro muda (o objeto guarda o último carregado).
- Esta é a variante de 1 jogador. A de 2 jogadores (`Obj_DashDust2P`) tem tabelas próprias e está fora de escopo.

## Ciclo de vida

- O objeto é criado no carregamento da fase, um por jogador: slot `Dust` para o jogador 1 e `Dust_P2` para o 2 (`sonic3k.asm:8392-8427@73de97c`). Fica sempre vivo; só muda de animação.
- Nasce com prioridade `$80`, largura 16, paleta 0 e pai igual ao jogador 1 (`:34008-34014`). O objeto do jogador 2 recebe um marcador interno que o deixa 4 pixels mais alto na poeira do spin dash (`:34018-34026`, `:34044-34046` do passo de posição).
- O campo `anim` do objeto é a animação do script (0 a 4); o jogador a escolhe escrevendo nele.

## Animações

Cada quadro dura atraso + 1 ticks. `$FF` recomeça, `$FD n` vai para a animação n, `$FC` apaga o objeto no tick seguinte (`sonic3k.asm:36226-36257@73de97c`).

| Anim | Uso | Quadros | Atraso | Fim |
|------|-----|---------|--------|-----|
| 0 | vazio | quadro 0 (sem peças) | 31 | repete |
| 1 | respingo na entrada da água | quadros 1 a 9 | 3 (4 ticks) | vai para a 0 |
| 2 | **poeira do spin dash** | quadros 10 a 16 (7 quadros) | 1 (2 ticks) | repete: volta de 14 ticks |
| 3 | **fumaça de derrapagem** (um filhote) | quadros 17 a 20 (4 quadros) | 3 (4 ticks) | apaga: 16 ticks de vida |
| 4 | respingo de água (arte do respingo, não da poeira) | quadros 22 a 29 | 5 | vai para a 0 |

### Poeira do spin dash (anim 2)

- Liga quando o jogador começa a carregar o spin dash com ar restante de 12 ou mais (`Dust_anim = 2`, `sonic3k.asm:23694-23698@73de97c`). Desliga ao soltar (`Dust_anim = 0`, `:23768`).
- Enquanto está ligada, a cada quadro exige: ar do jogador >= 12, rotina do jogador menor que 4 (não ferido nem morto) e `spin_dash_flag` ligada. Se qualquer uma falhar, volta à animação 0 na hora (`:34082-34095`).
- Posição: igual ao `x_pos` e `y_pos` do jogador (jogador 1 sem deslocamento; o marcador do jogador 2 sobe 4 pixels; com gravidade invertida o deslocamento do jogador 2 inverte) (`:34096-34115`). O Y do quadro é relativo a esse ponto.
- Espelhamento: o bit de direção do jogador (`status & 1`) vira espelho horizontal. Gravidade invertida liga o espelho vertical.
- Forma das peças [leitura dos dados]: uma peça de 32 pixels de largura por quadro, encostada atrás do jogador (parte esquerda, X de -32 a 0, se ele olha para a direita). Os quadros 10 a 12 têm 16 de altura (Y de +4 a +20); os quadros 13 a 16 têm 24 de altura (Y de -4 a +20). A borda de baixo fica em +20 nos sete.
- Prioridade de tile: no primeiro quadro da animação (quando o script anterior era o 0), copia o bit de prioridade alta do jogador (`:34116-34123`).

### Fumaça de derrapagem (anim 3 e rotina 6)

- Gatilho: ao começar a derrapar (animação do jogador `$0D`, som `sfx_Skid`) com ar >= 12, o jogador põe a rotina do objeto de poeira em 6 e o quadro em `$15` (vazio) (`sonic3k.asm:22877-22884@73de97c`). O mesmo para a variante a 180 graus em `:22948`.
- Enquanto a animação do jogador continua sendo `$0D` (ou, para o Knuckles, enquanto `double_jump_flag == 3`, o deslize), o objeto de poeira a cada 4 ticks cria um filhote, salvo se o jogador está debaixo d'água ou não há objeto livre (`sonic3k.asm:34139-34173@73de97c`). O primeiro nasce no tick em que a rotina 6 roda.
- Filhote: animação 3, sem espelho (não segue a direção), prioridade `$80`, largura 4, mesma paleta e bit de prioridade do jogador. Posição: X do jogador, Y do jogador + 16 (+6 se o jogador é o Knuckles em deslize), menos 4 no objeto do jogador 2, sinal invertido com gravidade invertida.
- Cada filhote vive 16 ticks. Cada quadro é uma peça de 16 x 16 centrada em torno de (X, Y do filhote), com arte própria por quadro.
- Quando o jogador sai da derrapagem, a rotina do objeto volta a 2 e o contador interno zera (`:34128-34135`); os filhotes já criados terminam sozinhos.

## Constantes

| Nome | Hex | Decimal | Unidade | Fonte |
|------|-----|---------|---------|-------|
| Início da arte na imagem | `$18A604` | 1615364 | byte | `Split/sk.txt:301@73de97c` |
| Fim exclusivo da arte | `$18BD44` | 1621316 | byte | `Split/sk.txt:301@73de97c` |
| Tile base da VRAM, jogador 1 | `$07E0` | 2016 (byte 64512) | tile | `sonic3k.constants.asm:1439@73de97c` |
| Tile base da VRAM, jogador 2 | `$07F0` | 2032 (byte 65024) | tile | `sonic3k.constants.asm:1440@73de97c` |
| Ar mínimo para existir poeira | `12` | 12 | segundos de ar | `sonic3k.asm:34082@73de97c`, `:22881` |
| Intervalo entre fumaças | `3` | tick a cada 4 | ticks | `sonic3k.asm:34143-34144@73de97c` |
| Deslocamento Y da fumaça | `$10` | 16 | pixels | `sonic3k.asm:34131@73de97c` |
| Deslocamento Y da fumaça do Knuckles em deslize | `6` | 6 | pixels | `sonic3k.asm:34136@73de97c` |
| Prioridade | `$80` | 128 | índice | `sonic3k.asm:34012@73de97c` |

Conversões: `printf '%d\n' 0x18A604 0x18BD44 0x07E0 0x07F0`.

## Vetores de teste sintéticos

| Caso | Entrada | Esperado |
|------|---------|----------|
| Volta da anim 2 | `Dust_anim = 2` no tick 0, jogador olhando para a direita em (500, 300) | quadro 10 nos ticks 0 e 1, 11 nos 2 e 3, ..., 16 nos 12 e 13, quadro 10 de novo no 14; peça com a esquerda em X = 468 |
| Espelho | mesmo caso, jogador olhando para a esquerda | peça espelhada, direita do jogador (X de 500 a 532) |
| Ar baixo | ar do jogador = 11 | anim volta a 0, nada é desenhado |
| Fumaça | derrapagem por 9 ticks, jogador em (500, 300) | filhotes nos ticks 0, 4 e 8, todos em (500, 316) |
| Filhote | idade 16 | apagado |

## Situação de jogo que exercita a rotina

Segurar baixo e apertar um botão de pulo para carregar o spin dash em chão plano (poeira), soltar, correr em velocidade e frear para virar (derrapagem).

## Pendências

1. Endereço na imagem do mapeamento, da DPLC e dos scripts: não está em `Split/sk.txt`; medir na ROM do usuário.
2. Variante de 2 jogadores e respingos (anims 1 e 4) só mencionados, sem detalhe.
3. Os filhotes de derrapagem só param pelo script. Se o ar cai abaixo de 12 com um filhote vivo, o original o deixa na animação 0 sem apagar (`sonic3k.asm:34190-34192@73de97c`). Reproduzir ou não é decisão da Gerente de Engenharia.
