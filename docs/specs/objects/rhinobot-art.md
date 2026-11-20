# Objetos: arte, DPLC, mapeamento e animação do Rhinobot (`Obj_Rhinobot`)

| Campo | Valor |
|-------|-------|
| Rotinas | `Obj_Rhinobot` (`sonic3k.asm:182458-182467@73de97c`), escolha do quadro (`:182612-182655`), filhos de fumaça (`:182522-182545`, `:182664-182690`), carga de tiles `Perform_DPLC` (`:178988-179021`), vagas de VRAM `SetUp_ObjAttributesSlotted` (`:178936-178980`), dados `ObjSlot_Rhinobot` (`:182750-182771`) |
| Dados | `General/Sprites/Rhinobot/Map - Rhinobot.asm`, `DPLC - Rhinobot.asm` (`@73de97c`), arte `Rhinobot.unc` (`Split/s3.txt:129@73de97c`) |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-20 |
| Pedido de origem | Plataforma Web #2 e Rodolfo |

## Resposta direta

A arte **usa DPLC**. Cada quadro de mapeamento tem sua própria lista de tiles, e os tiles do quadro são copiados **para o mesmo começo da vaga de VRAM do objeto**, sobrescrevendo o quadro anterior. Os índices de tile do mapeamento valem em relação a essa vaga. Por isso, carregar só os 21 tiles do quadro 0 deixa os quadros 1 e 2 quebrados: o quadro 1 precisa de 16 tiles e o 2 de 12, tirados de outras posições da arte, copiados a cada vez que o quadro muda.

## Arte

- Arte **descomprimida**, 4 bits por pixel, 32 bytes por tile. Na imagem de 4 MiB (metade S3, `$200000` mais o endereço do arquivo): de `$36732A` a `$367DCA` (fim exclusivo), 2720 bytes, **85 tiles** (`Split/s3.txt:129@73de97c`).
- Dois blocos de tiles se misturam nessa arte: o corpo (quadros 0 a 3) e a fumaça de escape (quadros 4 a 7).

## Lista de carga (DPLC)

- Uma lista por quadro do mapeamento, 8 listas (quadros 0 a 7). Cada lista tem a contagem de entradas menos 1 e depois uma palavra de 16 bits por entrada.
- Cada entrada: os 12 bits altos são o **número do primeiro tile** dentro da arte; os 4 bits baixos são **tiles menos 1** (de 1 a 16 tiles por entrada). Os blocos de uma lista vão um depois do outro para a VRAM, a partir do tile base da vaga do objeto (`sonic3k.asm:178988-179017@73de97c`).
- Só recarrega quando o número do quadro muda em relação ao último carregado (`:178991-178993`); o objeto guarda o último quadro e começa em um valor que força a primeira carga.
- Endereço dos dados na imagem: a tabela de listas começa em `$36156E`; a de mapeamento, logo depois, em `$3615A8` (os rótulos de quadro do arquivo são endereços de imagem: o primeiro quadro do DPLC fica em `$36157E`, 16 bytes depois da tabela de 8 palavras; o do mapeamento em `$3615B8`) [dedução a partir dos rótulos; o fim do DPLC cai exatamente no início da tabela de mapeamento, o que confirma].

| Quadro | Entradas | Tiles carregados | De onde (tiles da arte) |
|--------|----------|------------------|-------------------------|
| 0 | 3 | 21 | blocos a partir dos tiles 0, 2 e 18 (2 + 16 + 3) |
| 1 | 3 | 16 | a partir dos tiles 21, 23 e 25 (2 + 2 + 12) |
| 2 | 1 | 12 | a partir do tile 37 |
| 3 | 2 | 18 | a partir dos tiles 49 e 65 (16 + 2) |
| 4 | 1 | 3 | a partir do tile 67 |
| 5 | 1 | 6 | a partir do tile 70 |
| 6 | 1 | 6 | a partir do tile 76 |
| 7 | 1 | 3 | a partir do tile 82 |

Os números acima servem de vetor de verificação; a engine deve ler as listas da ROM (soma dos tiles: 85, a arte inteira).

## Vagas de VRAM

- Corpo: até 2 Rhinobots ao mesmo tempo. Tile base `$0500` (paleta linha 1); o segundo ocupa 21 tiles depois (`$0515`) (`sonic3k.asm:182750-182756@73de97c`, `sonic3k.constants.asm:1203`). Quem nasce depois que há duas vagas ocupadas some na criação.
- Fumaça: até 2 filhos ao mesmo tempo, base `$0500 - $B6` = `$044A`, paleta linha 0, 6 tiles por vaga (`sonic3k.asm:182757-182765`).
- Cada objeto lembra a vaga que pegou e libera ao ser apagado.

## Mapeamento (peças por quadro)

Peça de 6 bytes (formato em `bubble-shield-art.md`). Origem no centro do objeto, X espelhado conforme o sentido (`render_flags` bit 0).

| Quadro | Peças | Descrição |
|--------|-------|-----------|
| 0 | 3 | corpo de repouso: uma peça de 8 x 16 à esquerda (tile 0), o corpo principal 32 x 32 (16 tiles) e uma peça de 8 x 24 à direita (3 tiles) |
| 1 | 3 | corpo em movimento: peça de 8 x 16, peça de 16 x 8 e peça de 32 x 24 |
| 2 | 1 | corpo de arrancada: uma peça de 24 x 32 |
| 3 | 2 | corpo de 32 x 32 mais peça de 8 x 16 [não é usado pelo código lido] |
| 4 | 1 | fumaça pequena, 16 x 8 |
| 5 e 6 | 1 cada | fumaça média, 24 x 16 (mesma peça, arte diferente) |
| 7 | 1 | fumaça pequena, 16 x 8 |

## Animação

- **Quadros do corpo usados:** 0, 1 e 2. O código escolhe o quadro pela velocidade horizontal, não por script (`sonic3k.asm:182612-182655@73de97c`): quadro 0 parado ou devagar; quadro 1 em movimento; quadro 2 quando o módulo da velocidade passa de `$280` (640 = 2,5 px/quadro) na fase de arrancada. No quadro 2, uma vez por arrancada, toca `sfx_Blast` (`$48`) e cria a fumaça (`:182641-182651`). Na investida (velocidade `$400`) o quadro volta a 0 (`:182587`).
- **Fumaça (filhos):** quadros 4 a 7, um script por filho, atraso 2 (3 ticks por quadro). Filho da arrancada: começa com o quadro 4 repetido, depois percorre 5, 6, 7 e volta a 4, três vezes, e apaga o filho (13 quadros). Filho da investida: o mesmo, duas vezes (9 quadros) (`sonic3k.asm:182773-182782@73de97c`). O filho segue a posição do corpo com um deslocamento (12 ou 16 pixels atrás, 8 abaixo).

## Corpo: dados básicos

Colisão `$0B`, prioridade `$280`, largura 20, altura 16, raios de caminho 8 e 16 (`sonic3k.asm:182479-182482`, `:182750-182756`).

## Vetores de teste sintéticos

| Caso | Entrada | Esperado |
|------|---------|----------|
| Total de tiles | somar as contagens dos quadros 0 a 7 | 21 + 16 + 12 + 18 + 3 + 6 + 6 + 3 = 85 |
| Troca de quadro | quadro 0 para 1 | recarrega 16 tiles em `$0500`, 3 entradas |
| Mesmo quadro | quadro 1 repetido | nenhuma carga |
| Duas vagas | dois Rhinobots | bases `$0500` e `$0515` |

## Situação de jogo que exercita a rotina

AIZ1, trecho da selva: aproximar-se de um Rhinobot e vê-lo acelerar com fumaça, bater na parede ou na borda e virar.

## Pendências

1. Conferir na ROM que as listas do DPLC (endereço `$36156E`) batem com a tabela de contagens acima.
2. O quadro 3 do corpo parece não ser usado; confirmar com replay.
