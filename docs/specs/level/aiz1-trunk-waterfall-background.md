# Fase: tronco da palmeira, cachoeira e fundo da floresta da AIZ1

| Campo | Valor |
|-------|-------|
| Rotinas | Ciclo de paleta `AnPal_AIZ1` (`sonic3k.asm:3205-3250@73de97c`), controle do sinalizador (`:38913-38917`), animação de tiles `AnimateTiles_AIZ1` (`:53978-53984`), deformação do fundo `AIZ1_Deform` e `AIZ1_ApplyDeformWater` (`s3.asm:70328-70405@73de97c`), troca de chunks do tronco `AIZ1SE_ChangeChunk1` a `4` (`sonic3k.asm:104428-104456@73de97c`) |
| Status | especificada (dados de arte e de layout ficam na ROM) |
| Autor e data | Analista de Disassembly, 2026-11-20 |
| Complementa | `docs/specs/level/animated-tiles.md`, `docs/specs/objects/aiz-hollow-tree.md`, `docs/specs/level/camera.md` |
| Pedido de origem | Plataforma Web #2 e Rodolfo (tronco e cachoeira do plano B) |

## Resumo

- **Cachoeira do fundo:** é animada por três coisas ao mesmo tempo: troca de tiles (6 tiles de água, já descrita em `animated-tiles.md`), **ciclo de paleta** (esta spec) e rolagem em faixas do plano B.
- **Tronco:** não há rotina que "monte" o tronco. Ele vem do layout e dos chunks da fase; só as folhas são trocadas por animação de tiles, e a árvore oca muda dois chunks do layout por etapa. Em `animated-tiles.md` o sintoma de tronco errado está descrito: caixas numeradas de 0 a 23 aparecem se a animação das folhas não roda.

## Ciclo de paleta

O ciclo escreve só na paleta de cima (`Normal_palette`), nunca na `Water_palette`. Há dois modos, escolhidos por um sinalizador (`AIZ1_palette_cycle_flag`). O evento de nível liga o sinalizador no começo do ato e o desliga quando a câmera chega a X `$1000`, isto é, 4096 pixels (`sonic3k.asm:38913-38917@73de97c`).

| Modo | Sinalizador | Passo | O que escreve | Fases |
|------|-------------|-------|---------------|-------|
| Principal | 0 (depois de X = 4096) | a cada 8 quadros (contador de 7 a 0) | linha de paleta 2, cores 11 a 14 (4 cores, 8 bytes, deslocamento `$16`); linha 3, cores 12 a 14 (3 cores, 6 bytes, deslocamento `$18`), só enquanto o byte de controle do segundo ciclo é 0 | 4 fases de 8 bytes (`AnPal_PalAIZ1_1`) e 8 fases de 6 bytes (`AnPal_PalAIZ1_2`) |
| Inicial | 1 (antes de X = 4096) | a cada 10 quadros | linha 3, cores 2 a 5 (deslocamento `$04`, 8 bytes) e cores 13 a 15 (deslocamento `$1A`, 6 bytes) | 10 fases de 8 bytes (`AnPal_PalAIZ1_3`) e 10 fases de 6 bytes (`AnPal_PalAIZ1_4`) |

- Linhas contadas de 0 a 3 (linha 0 = cores 0 a 15). Os deslocamentos são em bytes dentro da linha; cada cor tem 2 bytes (`sonic3k.constants.asm:788-790@73de97c`).
- A fase anda sozinha: a de 4 fases usa os 2 bits do contador (`andi $18` sobre múltiplos de 8); as demais somam 6 bytes por passo e voltam ao zero ao passar do tamanho da tabela (`$30` = 48 bytes no modo principal, `$3C` = 60 bytes no segundo do modo inicial; a primeira do modo inicial volta ao passar de `$50` = 80 bytes) (`:3226-3262`).
- Cores [dedução a partir dos valores]: todas as fases são tons de azul e branco, da família da água. Ou seja, é o brilho da cachoeira e da água, não de folhagem.
- Interação com a água (ver `aiz1-water-palette-split.md`): como a troca por linha da água não copia as cores 45 a 47 nem 55 a 63, parte dessas cores continua ciclando debaixo d'água (as cores 45 e 46 do ciclo da linha 2, e as cores 60 a 62 do ciclo da linha 3). As demais, quando a tela está dividida, vêm da paleta da água, fixa.

Tabelas de fases (`AnPal_PalAIZ1_1` a `_4`): dados do jogo, lidos da ROM do usuário. **Estão gravadas em outra ordem e com tamanho maior que o trecho que o ciclo percorre** (`sonic3k.asm:3985-4036@73de97c`), uma colada na outra, sem espaço entre elas e todas em endereço par:

| Ordem na ROM | Tabela | Posição relativa ao início da primeira | Tamanho gravado | Trecho usado pelo ciclo |
|--------------|--------|----------------------------------------|-----------------|-------------------------|
| 1 | `_1` | 0 | 32 bytes (4 fases de 8 bytes) | 32 bytes |
| 2 | `_3` | 32 | 128 bytes (16 fases de 8 bytes) | os 80 primeiros bytes (10 fases) |
| 3 | `_4` | 160 | 96 bytes (16 fases de 6 bytes) | os 60 primeiros bytes (10 fases) |
| 4 | `_2` | 256 | 48 bytes (8 fases de 6 bytes) | 48 bytes |

O bloco inteiro tem 304 bytes e a tabela da AIZ2 (`AnPal_PalAIZ2_1`) vem logo depois, no deslocamento 304. O endereço absoluto na imagem não está em `Split/`; a Verificação o acha procurando `_1` (as mesmas 4 cores em 4 rotações) seguida de `_3`.

## Tiles animados do plano B

`AnimateTiles_AIZ1` só roda com `Boss_flag` desligada e depois que o evento de nível inicial andou (rotina de redimensionamento diferente de 0). Detalhes de arte, destino na VRAM (tiles 766 a 771 para a água) e temporização estão em `docs/specs/level/animated-tiles.md`. A spec não diz quais blocos do plano B usam esses tiles; isso está nos chunks do fundo, na ROM.

## Rolagem do plano B (deformação)

- Rolagem vertical do fundo: metade da posição Y da câmera (`s3.asm:70329-70331@73de97c`).
- Rolagem horizontal: a fase usa uma tabela de faixas de altura variável (13 entradas, de 208, 32, 48, 48, 16, 16, 16, ... linhas, somando 544 linhas de fundo desenhado) (`s3.asm:70516-70518@73de97c`). Cada faixa anda a uma fração da distância percorrida pela câmera depois de X = `$1300` (4864): a base é `(Camera_X - $1300) / 32`, e as faixas seguintes somam múltiplos dessa base (`:70333-70360`). A faixa da cachoeira e as das copas das árvores ganham, além disso, uma ondulação lenta: um contador que sobe `$2000` (1/8 de pixel em 16.16) por quadro e é somado a seis faixas (`:70361-70375`).
- Com a água dentro da tela, as faixas abaixo da superfície ganham o balanço lateral da tabela `AIZ1_WaterFGDeformDelta` (valores de -1, 0, +1 por linha, fase dada pelo contador de quadros do nível e pelo `Water_level`) (`:70393-70405`, `sonic3k.asm:104281-104295`). Isso vale para o plano A (primeiro plano); o fundo recebe a sua própria (`AIZ1_WaterBGDeformDelta`, `sonic3k.asm:104300`).

## Tronco

- A estrutura do tronco (qual chunk 128 x 128, quais blocos 16 x 16 e quais bits de espelho) está nos arquivos de layout, chunk e bloco da fase (ver `docs/specs/level/layout.md`). O leitor pega todo o desenho da ROM; não há regra no código que o monte nem que repita a arte do tronco além do que o layout já repete.
- O que o código muda: (1) os tiles da folhagem (marcadores `$02E6` a `$02FD`, 24 tiles) são substituídos pela animação; (2) a árvore oca, depois que o Sonic entra nela, troca no layout **dois chunks vizinhos em cada uma de quatro linhas**: linhas 5, 6, 7 e 8 do layout (contadas a partir de 0), nas colunas `$59` e `$5A` (89 e 90, X de `$2C80` a `$2D7F`). Os números dos chunks "abertos" vêm das **colunas 0 e 1 das linhas 0, 1, 2 e 3** do próprio layout (linha 5 recebe a linha 0, a 6 recebe a 1, a 7 a 2, a 8 a 3). Os "fechados" são os que estão nas colunas 89 e 90 das linhas 5 a 8 no início da fase. As trocas são cumulativas: com o contador de faixas (`Events_fg_4`) em 20 ou mais troca a linha 8; em 36 ou mais, a 7 e a 8; em 52 ou mais, de 6 a 8; e a linha 5, com as demais, a partir de 57 faixas ou da câmera em X = `$2D30` (11568), quando o contador zera. Os números de chunk em si são dado do arquivo de layout da ROM do usuário (`sonic3k.asm:104418-104456@73de97c`, tabela de ponteiros de linha em `sonic3k.constants.asm:293@73de97c`: um ponteiro de 16 bits por linha, primeiro plano e fundo intercalados, 4 bytes por linha).
- O Knuckles ainda recebe outros ajustes de chunk e de paleta (`Adjust_AIZ1Chunks2`, `sonic3k.asm:104488-104530`); fora de escopo.

Para achar mapeamento errado no tronco da web: com a árvore fechada, comparar o layout carregado na linha do tronco com o da ROM (os dois chunks vizinhos nas colunas `$59` e `$5A` da linha); se aparecem caixas numeradas, a troca de tiles `$02E6` a `$02FD` não está rodando; se o tronco aparece "aberto" cedo, a troca de chunks foi aplicada antes de a contagem passar de 20.

## Constantes

| Nome | Hex | Decimal | Unidade | Fonte |
|------|-----|---------|---------|-------|
| Câmera X que muda o ciclo | `$1000` | 4096 | pixels | `sonic3k.asm:38915@73de97c` |
| Intervalo do ciclo principal | `7` (+1) | 8 | quadros | `sonic3k.asm:3210@73de97c` |
| Intervalo do ciclo inicial | `9` (+1) | 10 | quadros | `sonic3k.asm:3235@73de97c` |
| Deslocamento do ciclo da linha 2 | `$16` | 22 (cor 11) | bytes | `sonic3k.asm:3214@73de97c` |
| Deslocamento do ciclo da linha 3 | `$18` | 24 (cor 12) | bytes | `sonic3k.asm:3226@73de97c` |
| Base da deformação | `$1300` | 4864 | pixels | `s3.asm:70334@73de97c` |
| Incremento da ondulação | `$2000` | 8192 | 16.16 por quadro | `s3.asm:70361@73de97c` |
| Contagem para trocar tudo | `$39` | 57 | faixas | `sonic3k.asm:104348@73de97c` |
| X para trocar tudo | `$2D30` | 11568 | pixels | `sonic3k.asm:104346@73de97c` |

Conversões: `printf '%d\n' 0x1000 0x1300 0x2000 0x39 0x2D30 0x16 0x18`.

## Vetores de teste sintéticos

| Caso | Entrada | Esperado |
|------|---------|----------|
| Fase do ciclo principal | quadros 0 a 31, modo principal | a linha 2 muda de fase nos quadros 0, 8, 16, 24 (e volta à fase 0 no 32) |
| Segundo ciclo | idem, byte de controle 0 | a linha 3 muda de fase nos mesmos quadros; volta à fase 0 depois de 8 passos (64 quadros) |
| Troca de modo | câmera passa de 4095 a 4096 | do modo inicial (10 quadros) para o principal (8 quadros) |
| Fundo vertical | câmera Y 600 | fundo Y 300 |

## Situação de jogo que exercita a rotina

AIZ1, parte inicial da selva e depois da primeira subida: cachoeira ao fundo com brilho da água, parallax em faixas e a árvore oca sendo aberta.

## Pendências

1. Quais tiles e quais cores formam a "cachoeira" visualmente: depende da arte e do layout do fundo, só na ROM. Conferir com um quadro de referência.
2. Fases de paleta, tabela de faixas e números de chunk do tronco: ler da ROM do usuário.
3. Confirmar se o modo inicial do ciclo vale só antes de X = 4096 em todas as passagens (o sinalizador é regravado pelo evento de nível).
