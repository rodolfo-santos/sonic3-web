# Kosinski: fluxo de bytes e cópias anteriores

| Campo | Valor |
|-------|-------|
| Rotinas | `Kos_Decomp`, `sonic3k.asm:2587-2675@73de97c`; fila equivalente em `sonic3k.asm:2877-2978@73de97c` |
| Status | aprovada pela Gerente de Engenharia em 2026-10-17 |
| Autor e acesso | Analista de Disassembly, 2026-10-17 |
| Chama | nenhuma outra rotina para interpretar o formato |
| Entrada e saída | intervalo de bytes comprimidos; bytes descomprimidos e consumo, pelo contrato comum |
| RAM original | destino escolhido pelo chamador; a fila também guarda o ponto de retomada, fora deste contrato puro |

O formato comprime bytes arbitrários. Não sabe o que é tile, bloco ou chunk. Não tem cabeçalho de
comprimento e só termina no comando de fim. O significado da saída pertence ao leitor seguinte.
Fonte: `sonic3k.asm:2587-2675@73de97c`.

## Constantes do formato

| Nome | Valor | Unidade | Fonte |
|------|-------|---------|-------|
| largura do descritor | 16 | bits | `sonic3k.asm:2589-2606@73de97c` |
| alcance curto | 256 | bytes para trás | `sonic3k.asm:2640-2642@73de97c` |
| alcance completo | 8192 | bytes para trás | `sonic3k.asm:2647-2653@73de97c` |
| comprimento curto mínimo | 2 | bytes | `sonic3k.asm:2625-2641@73de97c` |
| comprimento curto máximo | 5 | bytes | `sonic3k.asm:2625-2641@73de97c` |
| comprimento compacto mínimo | 3 | bytes | `sonic3k.asm:2653-2663@73de97c` |
| comprimento compacto máximo | 9 | bytes | `sonic3k.asm:2653-2663@73de97c` |
| comprimento estendido mínimo | 3 | bytes | `sonic3k.asm:2667-2673@73de97c` |
| comprimento estendido máximo | 256 | bytes | `sonic3k.asm:2667-2673@73de97c` |
| extensão de fim | 0 | valor do byte | `sonic3k.asm:2667-2668@73de97c` |
| extensão sem emissão | 1 | valor do byte | `sonic3k.asm:2669-2670@73de97c` |

## Descritores e ordem de leitura

O primeiro par de bytes é um descritor little-endian: o primeiro byte fornece os bits 0 a 7.
Seus bits são consumidos do menos significativo ao mais significativo. Os bits de controle e os
bytes de carga compartilham um único cursor físico; a carga de um comando fica na posição atual
quando os bits necessários já foram lidos. Fonte: `sonic3k.asm:2589-2641@73de97c`.

Há uma particularidade obrigatória: imediatamente depois de consumir o décimo sexto bit, o
próximo par de bytes da entrada passa a ser o descritor seguinte, antes de ler qualquer carga
restante do comando atual. Isso vale no meio de um comando e mesmo se o bit acabou de identificar
um fim de fluxo. Guardar o valor do bit consumido; os bits seguintes vêm do novo descritor. Um
leitor que só recarrega quando precisa do décimo sétimo bit interpreta cargas incorretamente.
Fontes: `sonic3k.asm:2596-2606@73de97c`, `sonic3k.asm:2616-2638@73de97c`.

## Tipos de comando

As sequências abaixo são bits na ordem em que são consumidos, não a escrita numérica do descritor.

| Bits de controle | Carga na entrada | Efeito |
|------------------|------------------|--------|
| `1` | um byte | emitir literalmente esse byte |
| `0 0 a b` | um byte `u` | copiar `2 + 2*a + b` bytes a partir do deslocamento `u - 256` |
| `0 1` | bytes `u v`, com `q = v AND 7` diferente de zero | copiar `q + 2` bytes pelo deslocamento completo abaixo |
| `0 1` | bytes `u v e`, com `v AND 7 = 0` e `e >= 2` | copiar `e + 1` bytes pelo deslocamento completo |
| `0 1` | bytes `u v 00`, com `v AND 7 = 0` | terminar, sem emitir nem validar deslocamento |
| `0 1` | bytes `u v 01`, com `v AND 7 = 0` | não emitir nada, continuar no mesmo descritor e cursor |

Fontes: literal em `sonic3k.asm:2608-2610@73de97c`; curta em
`sonic3k.asm:2615-2642@73de97c`; completa em `sonic3k.asm:2647-2673@73de97c`.

Para a forma completa, o deslocamento é `((v AND 248) * 32 + u) - 8192`.
Seu intervalo é de -8192 a -1, nunca zero. Os três bits baixos de `v` não fazem parte do
endereço. A forma curta sempre desloca de -256 a -1: `00` significa -256 e `FF`, -1.
Fontes: `sonic3k.asm:2640-2653@73de97c`.

A cópia observa a saída que está sendo ampliada, byte a byte. Portanto um deslocamento -1 pode
repetir o último byte muitas vezes e uma cópia pode usar bytes que ela própria acabou de emitir.
Não copiar de uma fotografia imutável do intervalo anterior. Fonte: `sonic3k.asm:2658-2663@73de97c`.
O contrato próprio rejeita qualquer cópia cujo primeiro byte preceda o início da saída atual.
Comandos de fim e sem emissão não são cópias e não passam por essa validação. [dedução]

O valor estendido 1 não força uma troca de descritor. O comentário resumido da pesquisa menciona
"ler nova descrição", mas o comportamento é somente prosseguir; a troca automática continua
ocorrendo a cada 16 bits. Fonte: `sonic3k.asm:2669-2670@73de97c`.

## Término, precisão e limites

`bytesConsumed` inclui a carga completa do marcador de fim e qualquer descritor que tenha sido
recarregado durante esse marcador. Bits ainda não usados do descritor e bytes posteriores são
ignorados. Zero bytes de saída são válidos, desde que exista marcador de fim. O buffer vazio e
um fluxo só com literais, sem fim, são truncados. Fonte de término:
`sonic3k.asm:2667-2675@73de97c`; tratamento de erro pelo contrato comum [dedução].

Todas as fórmulas trabalham com inteiros exatos. Não aplicar wrap ao comprimento de saída,
encurtar uma cópia para caber no teto ou aceitar fim implícito quando o teto foi alcançado.
A maior cópia isolada emite 256 bytes; a saída total não tem comprimento máximo no formato e
precisa do teto do chamador. [dedução a partir dos campos acima]

## Vetores sintéticos completos

Notação em [README.md](README.md). Em todos, bytes posteriores à entrada descrita podem existir
sem alterar o resultado. O consumo abaixo não inclui esses bytes.

| Id | Entrada hexadecimal ou expressão exata | Saída esperada | Consumo |
|----|---------------------------------------|----------------|---------|
| K0, fim vazio | `02 00 00 00 00` | vazia | 5 bytes |
| K1, literal | `05 00 41 00 00 00` | um byte `41` | 6 bytes |
| K2a, curta de 2 | `41 00 41 FF 00 00 00` | `repeat(41,3)` | 7 bytes |
| K2b, curta de 3 | `51 00 41 FF 00 00 00` | `repeat(41,4)` | 7 bytes |
| K2c, curta de 4 | `49 00 41 FF 00 00 00` | `repeat(41,5)` | 7 bytes |
| K2d, curta de 5 | `59 00 41 FF 00 00 00` | `repeat(41,6)` | 7 bytes |
| K3a, compacta mínima | `15 00 41 FF F9 00 00 00` | `repeat(41,4)` | 8 bytes |
| K3b, compacta máxima | `15 00 41 FF FF 00 00 00` | `repeat(41,10)` | 8 bytes |
| K4a, estendida mínima | `15 00 41 FF F8 02 00 00 00` | `repeat(41,4)` | 9 bytes |
| K4b, estendida máxima | `15 00 41 FF F8 FF 00 00 00` | `repeat(41,257)` | 9 bytes |
| K5, sem emissão | `16 00 00 00 01 42 00 00 00` | um byte `42` | 9 bytes |
| K6a, recarga entre bits do fim | `FF 7F + repeat(41,15) + 01 00 + 00 00 00` | `repeat(41,15)` | 22 bytes |
| K6b, recarga após último bit do fim | `FF BF + repeat(41,14) + 00 00 + 00 00 00` | `repeat(41,14)` | 21 bytes |
| K6c, recarga antes da carga literal | `FF FF + repeat(41,15) + 02 00 + 41 + 00 00 00` | `repeat(41,16)` | 23 bytes |
| K7, curta a -256 | `FF FF + repeat(A5,15) + repeat(FF FF + repeat(A5,16),15) + 20 00 + A5 + 00 + 00 00 00` | `repeat(A5,258)` | 294 bytes |
| K8, completa a -8192 | `FF FF + repeat(A5,15) + repeat(FF FF + repeat(A5,16),511) + 0A 00 + A5 + 00 01 + 00 00 00` | `repeat(A5,8195)` | 9223 bytes |

Cálculo manual: K2 usa uma semente literal e as quatro combinações de `a b`; K3/K4 somam a
semente ao comprimento; K5 consome o comando sem emissão e usa os bits seguintes ainda no mesmo
descritor. K6b exige dois bytes de descritor que não chegam a fornecer um próximo comando.
Em K7/K8, depois dos primeiros 15 literais, cada grupo escrito contém o próximo descritor e
16 bytes literais. A recarga seguinte precede a última semente. Os endereços de cópia são válidos
exatamente nos limites da janela. Dados uniformes são inventados para evitar tabela longa.

## Erros e casos de borda sintéticos

| Id | Entrada ou condição | Resultado esperado |
|----|---------------------|--------------------|
| KE0 | entrada vazia; ou somente `02` | `truncated-input`, descritor incompleto |
| KE1 | cada prefixo próprio de K0-K8 | `truncated-input`, sem fim ou carga/recarga incompleta |
| KE2 | `20 00 FF 00 00 00` | `invalid-back-reference`, cópia curta antes de qualquer saída |
| KE3 | `0A 00 00 01 00 00 00` | `invalid-back-reference`, cópia completa a -8192 sem histórico |
| KE4 | K4b, teto 256 | `output-limit`; com teto 257, saída de 257 bytes |
| KE5 | K0, teto zero | sucesso vazio; K1 com teto zero produz `output-limit` |
| KE6 | K1 + `DE AD`, tamanho esperado 1 | sucesso, consumo 6; sufixo ignorado |
| KE7 | K1, tamanho esperado 2 | erro de tamanho esperado; nunca completar com bytes do sufixo |
| KE8 | K5 duas vezes, intercalado com K4b | as duas chamadas de K5 retornam exatamente `42` |

O deslocamento de KE2/KE3 é inválido, não truncamento: a referência é detectada antes de ler o
marcador posterior. Nenhum teste requer memória anterior ao início do vetor.

## Bugs, hardware e pendências

Não foi observado bloco `FixBugs` no intérprete de comandos consultado. A recarga antecipada e o
comando sem emissão são comportamentos a preservar. Não há dependência de hardware no fluxo.
A fila pode interromper o trabalho entre quadros, mas tem a mesma saída do leitor puro
(`sonic3k.asm:2877-2978@73de97c`). Endereços de entrada e comparação real esperam a ROM.
