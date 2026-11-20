# Monkey Dude na AIZ1

Verificação de QA em 2026-11-20. Imagem combinada de 4 MiB, SHA-1 `cfbf98c36c776677290a872547ac47c53d2761d6`, montada somente para leitura no serviço `web`. Todas as consultas usaram a lista de objetos da AIZ1 apontada pela ROM. O teste de movimento usa posições inventadas e roda também no CI. [Formato da lista](../../specs/level/objects.md#1-formato-de-entrada-de-objeto-spritelocptrs-6-bytes-por-objeto)

## Arte e mapeamento

A tabela começa em `0x361776`. Uma busca em offsets pares da metade S3 encontrou uma única tabela com sete ponteiros relativos contíguos e as contagens de peças especificadas. Os três quadros de corpo têm quatro peças cada. Os quadros 3 a 6 têm uma peça cada. O quadro 6 é o coco de 16 × 16, centrado na mão. Cada peça cabe na arte descomprimida. [Especificação, linhas 17 a 34](../../specs/objects/monkey-dude.md#arte-e-mapeamento)

A arte Kosinski Moduled começa em `0x36800C`. No intervalo até `0x3681FE` (fim exclusivo), o decodificador consumiu 486 bytes e produziu 736 bytes, ou 23 tiles. Os 12 bytes restantes são preenchimento zero. O destino documentado é o tile de VRAM `0x0548`. [Especificação, linha 31](../../specs/objects/monkey-dude.md#arte-e-mapeamento)

**Correção proposta à linha 34 da especificação.** A mão vazia (quadro 4) usa outro tile de 8 × 8 e alterna o espelhamento vertical em relação ao quadro 3. Comparei os pixels descomprimidos em memória nas duas orientações verticais. Em ambas houve diferença. A plataforma deve selecionar o quadro 4 ao soltar o coco. [Checagem do mapeamento](../../../tests/harness/rom-level.test.ts)

## Coqueiro, Sonic e ordem dos planos

A fase contém cinco colocações do objeto `0x8E`. Para cada uma, conferi um tile do plano A na altura do corpo, 16 px em direção ao ombro. Todos os cinco têm prioridade VDP alta. No primeiro macaco, em (6200, 1040), o centro do corpo coincide com tile vazio do plano A. Em (6208, 1040) e (6216, 1040), os pixels do tronco são opacos e têm prioridade alta. A primeira consulta decodificou os descritores de chunk e bloco e o bit 15 da palavra do tile. A aceitação repetiu a comparação pela interface pública do carregador. [Leitura do tile da fase](../../../src/original/level.ts) · [Checagem local](../../../tests/harness/rom-level.test.ts)

Os quadros de Sonic verificados (parado, caminhada horizontal, corrida horizontal e rolamento) têm prioridade baixa em todas as peças do mapeamento. Na região entre o início normal e o primeiro macaco, incluindo margem de 256 px, a lista de objetos não contém um PathSwap capaz de ligar prioridade alta. **[dedução]** Na primeira aproximação normal, com Sonic vivo e prioridade inicial baixa, os pixels opacos do tronco cobrem Sonic. A prioridade efetiva também depende do bit 15 de `player_art_tile` no quadro em questão. Um sprite alto vence o plano A alto onde seu pixel vence a disputa entre sprites. Entre sprites sobrepostos, a ordem na tabela de sprites seleciona o primeiro pixel opaco. [Prioridade por caminho, linhas 125 e 139](../../specs/objects/path-swap.md) · [Prioridade do jogador](../../../web/main.ts) · [Ordem do VDP, seção 5.2](../../research/hardware.md)

Cada quadro de corpo tem uma peça com bit de prioridade alta e três com o bit baixo. As peças dos quadros 3 a 6 têm o bit baixo. Os índices de fila de desenho do objeto e dos filhos não bastam para determinar a composição do pixel. [Partes do objeto, linhas 19 a 25](../../specs/objects/monkey-dude.md#partes)

## Oráculo de movimento

A suíte observa 320 quadros em cada sentido. Em cada oitavo de volta amostrado, reconstrói o vetor de 8 px a partir do ângulo histórico do ombro e compara a posição de cada peça com a de sua antecessora. Exige observações dos quatro segmentos nos dois regimes de atraso. Também confere a âncora do ombro em relação ao quadro e à orientação do corpo. [Suíte sintética](../../../tests/harness/aiz1-monkey-dude.test.ts) · [Atrasos e orientação, linhas 43 a 59](../../specs/objects/monkey-dude.md#comportamento-do-braço)

O instante zero do voo é a troca da mão carregada pela vazia ao cruzar o ângulo de soltura. A suíte exige um coco na posição da mão, um pedido de som e velocidade inicial (±2, −4) px/quadro. Com gravidade de 1/8 px/quadro² aplicada depois do movimento, o deslocamento vertical após `n` passos é `−4n + n(n−1)/16` px. A comparação usa o valor inteiro em 16.16 até o quadro 65, incluindo o ponto mais alto (−66 px nos quadros 32 e 33) e o retorno à altura de soltura (quadro 65). [Trajetória e integração, linhas 61 a 66](../../specs/objects/monkey-dude.md#coco-projétil)

## Provas com falha injetada

Em duas cópias descartáveis do código no container, alterei uma regra de cada vez. A execução original tinha quatro testes sintéticos aprovados. Com o braço sempre usando o atraso normal, a suíte apontou a primeira divergência no quadro 67. Somar um a mais à gravidade 8.8 produziu divergência no primeiro passo do voo. A checagem local com ROM também detectou o carregador anterior expondo seis quadros (`6 !== 7`).

```text
delay
ℹ pass 2
ℹ fail 2
  AssertionError [ERR_ASSERTION]: frame 67, link 2, facing left
  AssertionError [ERR_ASSERTION]: frame 67, link 2, facing right
gravity
ℹ pass 2
ℹ fail 2
  AssertionError [ERR_ASSERTION]: coconut left, flight frame 1
  AssertionError [ERR_ASSERTION]: coconut right, flight frame 1
```

Para reproduzir as cinco verificações locais na raiz do projeto:

```sh
docker compose run --rm --no-deps --entrypoint node web --test --test-name-pattern 'Monkey Dude' tests/harness/aiz1-monkey-dude.test.ts tests/harness/rom-level.test.ts
```

A comparação quadro a quadro com execução do cartucho no emulador continua aberta para a fase inicial do balanço e o instante absoluto da primeira soltura. O teste mede o instante relativo ao estado armado e a trajetória em relação à mão. [Pendências da especificação](../../specs/objects/monkey-dude.md#pendências)

A execução local com a ROM passou nos cinco testes direcionados. Com a composição de sprites e a regressão do Insta-Shield incluídas, passaram sete de sete. O comando completo `sh tools/check/check.sh` terminou com código 0 em 2026-11-20. Trechos da saída:

```text
ℹ tests 523
ℹ pass 505
ℹ fail 0
ℹ skipped 18
```

```text
  15 passed (1.4m)
=== check: overall
PASS node-checks
PASS browser-tests
check: passed
```
