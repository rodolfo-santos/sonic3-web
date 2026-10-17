# Nemesis: prefixos, repetições de pixels e XOR

| Campo | Valor |
|-------|-------|
| Rotinas | `Nem_Decomp_Main`, `sonic3k.asm:1828-1850@73de97c`; dados em `sonic3k.asm:1857-1956@73de97c`; tabela em `sonic3k.asm:1964-2016@73de97c` |
| Status | aprovada pela Gerente de Engenharia em 2026-10-17 |
| Autor e acesso | Analista de Disassembly, 2026-10-17 |
| Chama | construção da tabela e interpretação de sequências descritas abaixo |
| Entrada e saída | intervalo de bytes comprimidos; bytes de tiles, modo XOR e consumo lógico |
| RAM original | tabela de códigos, acumulador de linha e destino escolhidos pelo chamador; não expostos pela API pura |

## Estrutura e constantes

A entrada contém cabeçalho big-endian de 2 bytes, descrição da tabela terminada por `FF`, e fluxo
contínuo de bits. O bit 15 do cabeçalho habilita XOR; os outros 15 bits informam a quantidade de
tiles. Cada tile ocupa 32 bytes de saída, sem outra informação de paleta ou posição.
Fontes: `sonic3k.asm:1830-1848@73de97c`, `sonic3k.asm:2152-2173@73de97c`;
formato de tile em `docs/research/hardware.md:200` (acesso 2026-10-17).

| Nome | Valor | Unidade | Fonte |
|------|-------|---------|-------|
| campo de contagem | 15 | bits | `sonic3k.asm:2153-2158@73de97c` |
| pixels por linha | 8 | nibbles | `sonic3k.asm:1839@73de97c` |
| linhas por tile | 8 | linhas | `sonic3k.asm:2233-2237@73de97c` |
| repetição mínima | 1 | nibble | `sonic3k.asm:1881-1898@73de97c` |
| repetição máxima | 8 | nibbles | `sonic3k.asm:1909-1917@73de97c` |
| código mínimo da tabela | 1 | bit, validade do contrato próprio | `sonic3k.asm:1984-2009@73de97c`, proteção [dedução] |
| código máximo da tabela | 8 | bits | `sonic3k.asm:1984-2009@73de97c` |
| capacidade de busca | 256 | prefixos de 8 bits | `sonic3k.asm:1858-1867@73de97c`, `sonic3k.asm:1990-2015@73de97c` |
| fim da tabela | `$FF` | valor do byte de metadados | `sonic3k.asm:1967-1970@73de97c` |
| escape inline | `111111` | seis bits de fluxo, nessa ordem | `sonic3k.asm:1862-1864@73de97c`, `sonic3k.asm:1901-1917@73de97c` |

A quantidade máxima codificável é 32767 tiles, ou 1048544 bytes. O teto do chamador pode ser menor
e é conferido antes de alocar. [dedução do campo de 15 bits e do tile de 32 bytes]

Contagem zero não é um fluxo de tiles válido neste contrato: retornar `invalid-data` depois do
cabeçalho, sem construir tabela. A fila original trata zero como ausência de trabalho, enquanto a
entrada imediata não é um decodificador vazio seguro. Esta recusa evita escolher uma dessas
semânticas implicitamente. [dedução a partir de `sonic3k.asm:1830-1838@73de97c`,
`sonic3k.asm:2158-2173@73de97c`, `sonic3k.asm:2183-2184@73de97c`]

## Tabela de códigos

Depois do cabeçalho, cada byte de metadados tem uma das formas abaixo. A distinção vale só na
posição de metadados: o byte de código que segue um descritor não é marcador, mesmo se for `FF`.
Fonte: `sonic3k.asm:1964-2016@73de97c`.

1. `FF` termina a tabela e o byte seguinte inicia o fluxo de bits.
2. Um byte entre `80` e `FE` seleciona o pixel atual pelo nibble baixo. Os outros três bits abaixo
   do bit alto são ignorados no original. Não há comprimento nem código depois desse marcador,
   a menos que o próximo byte seja um descritor. Um marcador posterior troca o pixel para as
   entradas seguintes. Fonte: `sonic3k.asm:1973-1982@73de97c`.
3. Um byte menor que `80` é um descritor. Bits 6 a 4 guardam a repetição menos um; bits 3 a 0
   guardam o comprimento L. O byte imediatamente seguinte é o código, alinhado à direita, com
   exatamente L bits significativos; depois dele volta a posição de metadados. Assim uma mesma
   seleção de pixel pode ter vários pares descritor/código. Fontes:
   `sonic3k.asm:1976-2000@73de97c`, `sonic3k.asm:2003-2016@73de97c`.

Regras de validade do leitor próprio [dedução, protege a tabela original sem verificação]:

- Exigir um marcador de pixel antes de qualquer descritor. Não existe pixel inicial implícito.
- Exigir L entre 1 e 8 e código menor que 2 elevado a L; os bits excedentes não são mascarados.
- Os códigos são livres de prefixo: nenhum código pode ser igual a outro, prefixo de outro ou
  ter outro como prefixo. Duplicação também é erro, mesmo com a mesma saída.
- Reservar `111111`: nenhum código pode ser prefixo desse escape ou começar por esses seis bits.
  Por exemplo `11111` e `11111100` são ambos inválidos; `111110` é permitido.
- A tabela pode ser incompleta. Um prefixo que não corresponda a entrada nem a escape no fluxo
  real é erro, nunca uma entrada residual da chamada anterior.
- Tabela vazia (`FF` imediato) é válida se o fluxo usar somente inline. Marcadores de pixel sem
  entradas são permitidos. O intervalo de entrada limita quantos podem existir.
- Há no máximo 252 posições distintas cobertas na tabela de prefixos de 8 bits; quatro pertencem
  ao escape. Não é preciso exigir cobertura completa nem escolher uma árvore canônica. O número
  máximo de entradas não sobrepostas é também 252, com códigos de 8 bits. [dedução]

## Fluxo de pixels, término e XOR

Os bits vêm do bit mais significativo para o menos significativo de cada byte. Não há alinhamento
entre comandos. Um código da tabela emite sua repetição de nibbles iguais. O escape `111111` é
seguido por 3 bits de repetição menos um e 4 bits de pixel, nessa ordem: são 13 bits no total,
sem consultar a tabela. Fonte: `sonic3k.asm:1858-1885@73de97c`,
`sonic3k.asm:1901-1919@73de97c`.

Agrupar os nibbles na ordem emitida em linhas de 8 pixels, começando pelo nibble alto do primeiro
byte. Uma repetição atravessa bytes e linhas, sem reiniciar o comando. A saída é ordenada por
linha dentro de tile e depois por tile. Fonte: `sonic3k.asm:1884-1898@73de97c`,
`sonic3k.asm:1941-1956@73de97c`.

No modo normal, cada linha aparece diretamente. No modo XOR, a primeira linha usa uma linha
anterior de quatro bytes zero; cada linha pública é o XOR byte a byte entre a linha codificada
atual e a linha pública anterior. O histórico não reinicia na fronteira entre tiles. O fluxo de
prefixos continua representando os nibbles da linha codificada, antes do XOR. Fontes:
`sonic3k.asm:1840-1841@73de97c`, `sonic3k.asm:1949-1956@73de97c`,
`sonic3k.asm:2165-2173@73de97c`, `sonic3k.asm:2225-2251@73de97c`.

O término é a emissão da última linha exigida pelo cabeçalho. Não há código de fim. Se a última
repetição tem mais nibbles que faltam para essa linha, usar o prefixo necessário e descartar no
máximo sete nibbles excedentes. Ainda consumir todos os bits desse último comando. Não interpretar
os bits que vêm depois dele. Fonte: `sonic3k.asm:1884-1898@73de97c`,
`sonic3k.asm:1941-1956@73de97c`.

`bytesConsumed` é 2 mais o tamanho da tabela incluindo `FF`, mais o teto de bits de comandos
consumidos dividido por 8. Se o último byte tiver bits não usados, ignorar seus valores.
Reportar também `dataBitsConsumed` para distinguir esses bits. O leitor original busca bytes
adiantados, inclusive depois do último símbolo; o consumo lógico próprio não exige bytes de
prefetch nem os soma. Isso permite testar buffers exatos sem ler o próximo asset. [dedução a
partir de `sonic3k.asm:1843-1848@73de97c`, `sonic3k.asm:1868-1874@73de97c`,
`sonic3k.asm:1901-1919@73de97c`]

## Vetores sintéticos completos

Notação em [README.md](README.md). `bits(...)` descreve diretamente o conteúdo de entrada,
sem gerar códigos por um compressor. Todas as contagens e saídas foram inventadas.

| Id | Entrada exata | Saída esperada | Consumo total; bits de dados |
|----|---------------|----------------|-----------------------------|
| N0, inline sem tabela | `00 01 FF + bits(repeat(1111111111010,8))` | `repeat(AA,32)` | 16 bytes; 104 bits |
| N1, código de 1 bit | `00 01 8A 71 00 FF 00` | `repeat(AA,32)` | 7 bytes; 8 bits |
| N2, código de 8 bits | `00 01 8B 08 12 FF + repeat(12,64)` | `repeat(BB,32)` | 70 bytes; 512 bits |
| N3, pixel e comprimento variáveis | `00 01 8A 21 00 8B 42 02 8C 73 06 FF 2D B6 DA` | 6 nibbles A, 5 nibbles B, 48 nibbles C, 5 nibbles B, nessa ordem | 15 bytes; 24 bits |
| N4, XOR de linhas | `80 01 8A 71 00 FF 00` | `repeat(repeat(AA,4) + repeat(00,4),4)` | 7 bytes; 8 bits |
| N5, XOR atravessa tiles | `80 02 8A 71 00 80 72 02 FF 55 55 55 54` | `repeat(AA,64)` | 13 bytes; 31 bits |
| N6, inline de 1 e 7 e 8 pixels | `00 01 FF + bits(1111110000001 + 1111111100010 + repeat(1111111110011,7))` | `12 22 22 22 + repeat(33,28)` | 18 bytes; 117 bits |
| N7, repetição final excedente | `00 01 8A 21 00 FF + bits(repeat(0,22))` | `repeat(AA,32)`, dois nibbles excedentes descartados | 9 bytes; 22 bits |
| N8, marcador com bits ignorados | `00 01 9A 71 00 FF 00` | igual a N1, pixel A | 7 bytes; 8 bits |

Cálculo manual: N0 tem oito comandos inline de 8 pixels. N1 tem oito códigos `0` de 8 pixels.
N2 tem 64 códigos de um pixel. N3 usa códigos `0`, `10` e `110`: sua sequência é `0 0 10`,
seis vezes `110`, depois `10`; a repetição B atravessa uma linha e também termina a última.
N5 codifica a primeira linha com A e as quinze seguintes com zero, por isso o acumulador XOR
conserva A nos dois tiles. N7 emite 22 comandos de três pixels, mas só retém os 64 pedidos.

## Erros, truncamento e teto

| Id | Entrada ou condição | Resultado esperado |
|----|---------------------|--------------------|
| NE0 | vazia ou só `00` | `truncated-input`, cabeçalho |
| NE1 | `00 00`; ou `80 00` | `invalid-data`, contagem zero neste contrato |
| NE2 | cada prefixo próprio de N0-N8 | `truncated-input`, na tabela ou nos bits necessários |
| NE3 | `00 01 8A 01` | `truncated-input`, falta byte de código |
| NE4 | `00 01 8A 71 00` | `truncated-input`, falta terminador de tabela |
| NE5 | `00 01 71 00 FF 00` | `invalid-data`, descritor sem marcador de pixel |
| NE6a | `00 01 8A 70 00 FF` | `invalid-data`, código de comprimento zero |
| NE6b | `00 01 8A 79 00 FF` | `invalid-data`, comprimento nove |
| NE6c | `00 01 8A 71 02 FF` | `invalid-data`, código não cabe em um bit |
| NE7a | `00 01 8A 71 00 72 00 FF` | `invalid-data`, código `0` é prefixo de `00` |
| NE7b | `00 01 8A 71 00 71 00 FF` | `invalid-data`, código duplicado |
| NE8a | `00 01 8A 75 1F FF` | `invalid-data`, `11111` conflita com escape |
| NE8b | `00 01 8A 78 FC FF` | `invalid-data`, `11111100` conflita com escape |
| NE9 | `00 01 8A 71 00 FF 80` | `invalid-data`, prefixo inicial `1` sem código e sem escape |
| NE10 | `00 01 FF FC` | `truncated-input`, inline incompleto |
| NE11 | N1 com teto 31; depois teto 32 | `output-limit`; depois sucesso com 32 bytes |
| NE12 | `7F FF`, teto 1048543 | `output-limit` pelo tamanho anunciado, sem alocar nem procurar tabela |
| NE13 | N1 + `DE AD` | sucesso, consumo 7, sufixo ignorado |
| NE14 | N5 mudando o último byte de `54` para `55` | mesma saída e consumo: último bit é ignorado |
| NE15 | N4, N1, N4 em chamadas sucessivas | as duas saídas XOR são iguais, sem tabela ou linha anterior residual |

Na decodificação de prefixos, se uma sequência já não puder ser prefixo de código nem de escape,
ela é inválida imediatamente. Se ainda puder completar um código/escape, mas faltarem bits no
intervalo, o erro é truncamento. Portanto NE9 é inválido e NE10 é truncado. [dedução]

## Limites do original e paridade

A entrada imediata calcula linhas em 16 bits, enquanto a fila conserva a contagem de tiles e
trabalha um tile por vez. Para contagens acima de 8191, não é correto usar a multiplicação truncada
da entrada imediata como limite do formato: o contrato puro usa os 15 bits completos e o teto
explícito. Não reproduzir sobreleitura ou corrupção do original em dados malformados.
Fontes: `sonic3k.asm:1830-1838@73de97c`, `sonic3k.asm:2158-2173@73de97c`,
`sonic3k.asm:2233-2243@73de97c`; escolha de segurança e contrato [dedução].

A cadência das filas (três ou seis tiles por chamada) não altera o formato e não integra o leitor
puro (`sonic3k.asm:2182-2210@73de97c`). Não há bloco `FixBugs` no intérprete/tabela lidos. Endereços,
replay e comparação visual da arte real esperam a ROM do usuário. Nenhum byte de arte original
foi necessário para elaborar os vetores.
