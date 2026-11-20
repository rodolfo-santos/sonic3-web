# Objetos: arte, mapeamento e animação do Bubble Shield (escudo de bolha)

| Campo | Valor |
|-------|-------|
| Rotinas | `Obj_BubbleShield` e `Obj_BubbleShield_Main` (`sonic3k.asm:34915-34975@73de97c`), carregador de tiles `PLCLoad_Shields` (`:34977-35007`), animação `Animate_Sprite` (`:36197-36276`) |
| Dados | `General/Sprites/Shields/Anim - Bubble Shield.asm`, `Map - Bubble Shield.asm`, `DPLC - Bubble Shield.asm` (`@73de97c`), arte `Bubble Shield.unc` (`sonic3k.asm:202101@73de97c`) |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-20 |
| Complementa | `docs/specs/player/shields-powerups.md` (quando o escudo muda de animação) |
| Pedido de origem | Plataforma Web #2 e Rodolfo, item C |

## Propósito

Dar ao renderizador tudo o que ele precisa para desenhar o escudo de bolha lendo a ROM do usuário: onde está a arte, como o mapeamento e a lista de carga de tiles se organizam, qual quadro aparece em cada instante e onde o sprite fica em relação ao Sonic.

## Arte

- A arte é **descomprimida**: tiles de 4 bits por pixel, 32 bytes por tile, em sequência. Não é Nemesis nem Kosinski.
- Endereço na imagem de 4 MiB (metade S&K, deslocamento do arquivo igual ao endereço): início `$18F984`, fim exclusivo `$190AC4` (`Split/sk.txt:307@73de97c`).
- Tamanho: 4416 bytes, ou seja, 138 tiles.
- Destino na VRAM: tile `$079C`, que é o byte `$F380` (`sonic3k.constants.asm:1436@73de97c`). O espaço é compartilhado com os outros escudos, então só o quadro atual fica carregado.

## Formato da lista de carga (DPLC)

- Uma lista por quadro do mapeamento (13 listas). Cada lista começa com uma contagem de entradas.
- Cada entrada é uma palavra de 16 bits: os 4 bits altos valem "tiles menos 1" e os 12 bits baixos são o índice do primeiro tile dentro do arquivo de arte. Os blocos de uma lista vão para a VRAM um depois do outro, a partir do tile `$079C` (`sonic3k.asm:34981-35003@73de97c`).
- A carga só acontece quando o quadro muda em relação ao último carregado (o objeto guarda o último quadro; começa em "nenhum").
- Fato de estrutura que ajuda a verificar a leitura: os quadros 5, 6 e 7 pedem exatamente a mesma arte dos quadros 3, 2 e 1; o quadro 8 pede 2 tiles do começo da arte. Os quadros 0 a 8 têm uma entrada cada; os quadros 9 e 10 têm duas; o 11 tem três; o 12 tem duas.

## Formato do mapeamento

- Tabela de 13 quadros (0 a 12), cada um com contagem de peças e peças de 6 bytes: Y com sinal (1 byte), tamanho (1 byte: bits 2 e 3 = largura em tiles menos 1, bits 0 e 1 = altura em tiles menos 1), palavra de tile (índice relativo ao tile base, bit 11 = espelho horizontal, bit 12 = espelho vertical) e X com sinal (2 bytes). Origem no centro do jogador.
- Peças por quadro: quadro 0 tem 1; quadros 1 a 8 têm 2; quadros 9 a 11 têm 4; quadro 12 tem 3.
- Quadros 1 a 8: duas metades iguais, a da direita espelhada na horizontal. Os quadros 5 a 8 usam espelho vertical na arte dos quadros 3 a 0.
- Leitura do formato [dedução a partir dos números]: os quadros 0 a 8 são uma faixa de brilho que desce pela bolha. O topo da faixa fica em Y = -24, -24, -24, -24, -16, 0, 0, +8, +16 (em pixels, relativo ao centro do Sonic).
- Quadros 9 e 10 têm o mesmo mapeamento (círculo cheio de 48 x 48 pixels, de -24 a +24 nos dois eixos) e diferem só na arte (`DPLC`). É a alternância entre eles e a faixa que faz a bolha "pulsar".
- Quadro 11: elipse achatada de 56 x 40 pixels (X de -28 a +28, Y de -20 a +20).
- Quadro 12: elipse mais achatada, de 72 x 32 pixels (X de -36 a +36, Y de -16 a +16).

O endereço do mapeamento, da lista de carga e da tabela de animação na imagem não consta em `Split/sk.txt` (são dados montados junto do código). O leitor da ROM deve achá-los em `Map_BubbleShield`, `DPLC_BubbleShield` e `Ani_BubbleShield`; ver Pendências.

## Tabela de animação

Formato do script: 1 byte de atraso (cada quadro dura atraso + 1 ticks) seguido dos números de quadro; `$FF` recomeça o script, `$FD` seguido de um número troca de animação (`sonic3k.asm:36226-36257@73de97c`).

| Animação | Quando | Quadros | Atraso | Duração |
|----------|--------|---------|--------|---------|
| 0, normal | padrão enquanto o escudo existe | para cada n de 0 a 8: n, S, n, S, n, S, onde S = 9 se n é par e S = 10 (`$A`) se n é ímpar; depois recomeça | 1 (2 ticks por quadro) | 54 entradas x 2 = 108 ticks por volta |
| 1, mergulho | habilidade aérea do escudo (`Shield+anim = 1`, ver `shields-powerups.md`) | 9, 11, 11, 11, depois vai para a animação 0 | 5 (6 ticks) | 24 ticks |
| 2, achatamento | quique no chão (`Shield+anim = 2`) | 12, 12, 11, depois vai para a animação 0 | 5 (6 ticks) | 18 ticks |

Quando a animação muda, o contador de quadro e o do atraso zeram e o primeiro quadro do novo script aparece no mesmo tick. Na criação do objeto a animação é 0 e a "anterior" é 1, para forçar o início do script (`sonic3k.asm:34932@73de97c`).

## Posição, prioridade e paleta

- Posição: igual à do jogador (`x_pos`, `y_pos`), sem deslocamento, atualizada todo quadro (`sonic3k.asm:34950-34951@73de97c`).
- Espelhamento: o bit de direção do jogador vira espelho horizontal. Com gravidade invertida ligada, liga também o espelho vertical (`:34952-34958`). O espelho é regravado a cada troca de quadro.
- Prioridade de desenho: `$80` (nível 1) [dedução: a prioridade do Sonic não foi conferida aqui; confirmar a ordem de camadas com o renderizador]. A cada quadro o bit de prioridade alta de tile copia o do jogador (`:34960-34963`).
- Paleta: linha 0 (`make_art_tile(ArtTile_Shield,0,0)`, `sonic3k.asm:34926@73de97c`). As cores do escudo estão na linha 0 da paleta do Sonic.
- Largura e altura de corte: 24 x 24 pixels (`:34924-34925`). Bit de renderização "coordenadas do mundo" ligado (`render_flags = 4`).
- Não desenha, e não atualiza nada, enquanto o jogador está invencível ou na animação em branco `$1C` (`:34940-34943`). Sem o bit de escudo no jogador, o objeto vira o Insta-Shield (`:34976-34979`).
- Ao nascer, restaura o ar do jogador (`Player_ResetAirTimer`, `:34935`).

## Constantes

| Nome | Hex | Decimal | Unidade | Fonte |
|------|-----|---------|---------|-------|
| Início da arte na imagem | `$18F984` | 1636740 | byte | `Split/sk.txt:307@73de97c` |
| Fim exclusivo da arte | `$190AC4` | 1641156 | byte | `Split/sk.txt:307@73de97c` |
| Tamanho da arte | `$1140` | 4416 | bytes (138 tiles) | derivado |
| Tile base na VRAM | `$079C` | 1948 | tile (byte `$F380` = 62336) | `sonic3k.constants.asm:1436@73de97c` |
| Prioridade | `$80` | 128 | índice de prioridade | `sonic3k.asm:34922@73de97c` |
| Meia largura e meia altura de corte | `$18` | 24 | pixels | `sonic3k.asm:34924-34925@73de97c` |

Conversões: `printf '%d\n' 0x18F984 0x190AC4 0x079C` e `printf '%d\n' $((0x079C*32))`.

## Vetores de teste sintéticos

| Caso | Entrada | Esperado |
|------|---------|----------|
| Volta da animação 0 | animação 0, tick 0 | quadro 0 nos ticks 0 e 1, 9 nos ticks 2 e 3, 0 nos ticks 4 e 5, 9 nos 6 e 7, 0 nos 8 e 9, 9 nos 10 e 11, depois quadro 1 no tick 12 |
| Fim da volta | tick 106 e 107 | quadro 9 (último n = 8 é par); tick 108 volta ao quadro 0 |
| Mergulho | animação 1 no tick 0 | quadro 9 por 6 ticks, 11 por 18 ticks, depois animação 0 no tick 24 |
| Achatamento | animação 2 no tick 0 | quadro 12 por 12 ticks, 11 por 6, depois animação 0 no tick 18 |

## Situação de jogo que exercita a rotina

Coletar o monitor de Bubble Shield na AIZ1, andar e pular (animação 0, pulsação), usar o mergulho aéreo (animação 1) e quicar no chão (animação 2).

## Pendências

1. Endereços na imagem do mapeamento, da DPLC e dos scripts de animação: não aparecem em `Split/sk.txt`. Medir na ROM do usuário (Engenheiro de Verificação) ou achar pelos ponteiros dentro do código do objeto.
2. Confirmar a ordem de camadas entre o escudo e o Sonic com um replay quando houver ROM.
