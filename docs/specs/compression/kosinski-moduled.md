# Kosinski Moduled: contêiner e perfil S3&K

| Campo | Valor |
|-------|-------|
| Rotinas | `Process_Kos_Module_Queue_Init`, `sonic3k.asm:2716-2745@73de97c`; `Process_Kos_Module_Queue`, `sonic3k.asm:2758-2827@73de97c` |
| Status | aprovada pela Gerente de Engenharia em 2026-10-17 |
| Autor e acesso | Analista de Disassembly, 2026-10-17 |
| Chama | intérprete [Kosinski](kosinski.md), pela fila |
| Entrada e saída | intervalo de bytes; arte descomprimida no perfil S3&K e consumo lógico |
| RAM original | buffer de módulo e estado das filas; transferências de arte fora do leitor puro |

## Estrutura do contêiner

O início contém uma palavra big-endian de tamanho descomprimido em bytes. Seguem fluxos Kosinski,
cada qual com seus próprios descritores, histórico vazio e marcador de fim. A capacidade de um
módulo é 4096 bytes; os módulos seguintes começam num múltiplo de 16 bytes relativo ao início do
módulo anterior, incluindo carga e descritores, mas excluindo o cabeçalho global de 2 bytes.
Fontes: `sonic3k.asm:2727-2745@73de97c`, `sonic3k.asm:2770-2805@73de97c`.

A contagem não é "nibble alto mais um" em todos os casos: ela deriva do total de bytes a reter.
Por exemplo, tamanho 4096 pede um único módulo completo, não dois módulos com último vazio.
A descrição desta página prevalece sobre o resumo anterior em
`docs/research/sonic3-internals.md:511-524` para este projeto.

## Constantes e convenções originais

| Nome | Valor | Unidade | Fonte |
|------|-------|---------|-------|
| cabeçalho | 2 | bytes, big-endian | `sonic3k.asm:2727@73de97c` |
| capacidade do módulo | 4096 | bytes descomprimidos | `sonic3k.asm:2739-2740@73de97c`, `sonic3k.asm:2786@73de97c` |
| alinhamento | 16 | bytes comprimidos relativos ao módulo | `sonic3k.asm:2797-2802@73de97c` |
| alias de cabeçalho | `$A000` = 40960 | valor inteiro do cabeçalho | `sonic3k.asm:2728@73de97c` |
| tamanho retido para o alias | `$8000` = 32768 | bytes | `sonic3k.asm:2730@73de97c` |
| unidade de transferência | 2 | bytes por palavra | `sonic3k.asm:2733-2745@73de97c`, `sonic3k.asm:2790-2795@73de97c` |

## Perfil de carregamento S3&K escolhido para o produto

Estas regras são convenções da fila original, além da estrutura de fluxos Kosinski. O leitor
usado na ROM S3&K deve aplicar este perfil explicitamente; não tratar tais convenções como
propriedades de qualquer compressor KosM de terceiros.

1. Interpretar a palavra sem sinal. Se for exatamente `$A000`, substituir por `$8000`; o alias
   não é uma máscara para outros valores. Fonte: `sonic3k.asm:2727-2730@73de97c`.
2. O tamanho efetivo é o resultado convertido para palavras inteiras e de volta a bytes, ou seja,
   o maior inteiro par menor ou igual ao valor. Cabeçalho ímpar perde um byte de tamanho retido.
   Fonte: `sonic3k.asm:2733-2745@73de97c`.
3. Se o tamanho efetivo for zero, não há módulo a processar. O resultado é vazio, com consumo de
   2 bytes, sem procurar descritor ou marcador. Isso inclui os cabeçalhos `00 00` e `00 01`.
   Fonte: `sonic3k.asm:2735-2745@73de97c`, `sonic3k.asm:2759-2763@73de97c`.
4. Para tamanho positivo, a contagem é o teto da divisão do tamanho efetivo por 4096. Cada módulo
   intermediário retém 4096 bytes. O último retém o restante, que vale 4096 quando a divisão for
   exata, nunca zero. Fonte: `sonic3k.asm:2734-2745@73de97c`, `sonic3k.asm:2786-2790@73de97c`.
5. Decodificar o módulo inteiro até seu marcador Kosinski de fim. Tamanho retido não é marcador e
   não permite parar antes do fim. Expor somente o prefixo retido. É permitido o último módulo
   produzir mais que seu prefixo, até 4096 bytes internos: descartar o excedente da saída pública,
   mas incluí-lo integralmente no consumo do fluxo. Essa compatibilidade é genérica, sem exceção
   por nome, endereço ou hash. Fontes: `sonic3k.asm:2770-2795@73de97c`;
   bug documentado em `sonic3k.asm:202035-202041@73de97c`.
6. Menos bytes decodificados que o prefixo exigido é `invalid-data`. Mais de 4096 bytes por módulo
   é `output-limit`, mesmo se o prefixo público for pequeno. O original não protege o buffer;
   estes dois erros são proteção do leitor próprio, não reprodução de memória residual. [dedução]
7. Se outro módulo for necessário, pular o mínimo de bytes entre zero e quinze para que o novo
   início esteja a distância múltipla de 16 do início do módulo atual. Não alinhar pelo endereço
   absoluto na ROM nem pela posição zero do cabeçalho. Padding pode ter qualquer valor; não é
   Kosinski. Fontes: `sonic3k.asm:2797-2802@73de97c`.
8. Depois do último marcador, terminar imediatamente: `bytesConsumed` não inclui um alinhamento
   final hipotético. O original calcula o próximo endereço mesmo ao encerrar, mas não o lê;
   esse arredondamento não faz parte do consumo lógico do leitor puro. [dedução a partir de
   `sonic3k.asm:2797-2809@73de97c`]

Sem alterar o perfil, o maior tamanho efetivo representável é 65534 bytes, em até 16 módulos.
As contas de cursor e de tamanho no leitor próprio não sofrem wrap. Verificar o teto público
antes da reserva; o tamanho efetivo maior que o teto gera erro antes de decodificar módulos.
[dedução a partir do cabeçalho de 16 bits e contrato comum]

## Sequências auxiliares sintéticas

`F` é um módulo completo inventado, com saída `repeat(A5,4096)` e consumo 58 bytes:

`55 55 + A5 + repeat(FF F8 FF,7) + 55 55 + repeat(FF F8 FF,8) + 05 00 + FF F8 FE + 00 00 00`.

Cálculo: uma semente literal, quinze cópias de 256 bytes, uma cópia de 255 bytes e fim.
Os dois descritores seguintes já estão posicionados na recarga antecipada Kosinski.
`P = repeat(7E,6)` é padding sintético: `F + P` ocupa 64 bytes comprimidos.
`L = 0B 00 42 43 00 00 00` emite `42 43`, consumindo 7 bytes.
`E = 83 00 41 42 FF 00 00 00` emite `41 42 42 42`, consumindo 8 bytes.
Em E, dois literais, uma cópia curta de dois bytes a -1 e fim produzem quatro bytes internos.

## Vetores sintéticos completos

| Id | Entrada exata | Saída pública esperada | Consumo |
|----|---------------|------------------------|---------|
| M0a, zero | `00 00` | vazia, nenhum módulo | 2 bytes |
| M0b, ímpar que zera | `00 01` | vazia, nenhum módulo | 2 bytes |
| M1, último parcial | `00 02 + L` | `42 43` | 9 bytes |
| M2, múltiplo exato | `10 00 + F` | `repeat(A5,4096)` | 60 bytes |
| M3, dois módulos e padding | `10 02 + F + P + L` | `repeat(A5,4096) + 42 43` | 73 bytes |
| M4, excedente do último | `00 02 + E` | `41 42`, quatro bytes decodificados internamente | 10 bytes |
| M5, ímpar positivo | `00 03 + E` | `41 42`, tamanho efetivo 2 | 10 bytes |
| M6, alias | `A0 00 + repeat(F + P,7) + F` | `repeat(A5,32768)`, oito módulos | 508 bytes |
| M7, tamanho sem alias | `80 00 + repeat(F + P,7) + F` | igual a M6 | 508 bytes |
| M8, sem alinhamento final | M1 + `DE AD` | `42 43`, sufixo ignorado | 9 bytes |

M4 comprova que o consumo não para quando o prefixo público acaba. M3 comprova que o segundo
módulo começa no deslocamento 66 do contêiner, não em 64 ou 80. O padding `7E` é deliberadamente
não zero. M2/M6 não precisam de padding após o último módulo.

## Truncamento, erros e repetição

| Id | Entrada ou condição | Resultado esperado |
|----|---------------------|--------------------|
| ME0 | vazia ou só `00` | `truncated-input`, cabeçalho incompleto |
| ME1 | cada prefixo próprio de M1-M7 | `truncated-input`, incluindo cortes no padding necessário e no próximo descritor |
| ME2 | `00 04 + L` | `invalid-data`, módulo só produz 2 dos 4 bytes exigidos |
| ME3 | `10 02 + L + repeat(00,9) + L` | `invalid-data`, primeiro módulo exige 4096 bytes |
| ME5 | `10 02 + F + P + 20 00 FF 00 00 00` | `invalid-back-reference`, histórico não atravessa módulos |
| ME6 | `00 02 + F` sem o fim final e com mais um comando de cópia em seu lugar | falhar quando a saída interna tentar ultrapassar 4096, mesmo com teto público 2; construção exata abaixo |
| ME7 | M1, teto público 1 | `output-limit` pelo cabeçalho; M1 com teto 2 passa |
| ME8 | M0a, teto zero; depois M4; depois M0a | duas saídas vazias idênticas de M0a |

Entrada exata de ME6: `00 02 + 55 55 + A5 + repeat(FF F8 FF,7) + 55 55 + repeat(FF F8 FF,8) + 15 00 + FF F8 FE + FF F9 + 00 00 00`.
Ela troca o terceiro descritor de F para inserir outra cópia compacta de 3 bytes depois de alcançar
4096. A proteção interna falha antes de emitir esses três bytes. O teto público é pelo menos 2.

## Bug observado e decisão de compatibilidade

A fonte registra cabeçalhos de módulos que declaram menos bytes que o fluxo produz, causando arte
parcial na animação de checkpoint (`sonic3k.asm:202035-202041@73de97c`). Não há dados desses arquivos
nesta especificação. A Gerente de Engenharia decidiu nesta retomada (2026-10-17) preservar o
prefixo efetivamente mostrado, mediante a regra genérica do último módulo acima, sem reproduzir
escrita fora do buffer. O vetor M4 é a prova sintética do comportamento pedido.

Não há dependência de hardware no leitor próprio. A fila original entrega palavras ao destino de
arte; reproduzir DMA, VRAM ou seus registradores não faz parte do produto (ADR-0014).
Endereços dos arquivos e teste visual do checkpoint continuam pendentes da ROM do usuário.
