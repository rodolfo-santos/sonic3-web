# Compressão da Angel Island: contrato D3 (b)

| Campo | Valor |
|-------|-------|
| Status | aprovada pela Gerente de Engenharia em 2026-10-17 |
| Autor e acesso às fontes | Analista de Disassembly, 2026-10-17 |
| Original consultado | clone parcial local, commit `73de97c` |
| Escopo | Kosinski, Kosinski Moduled e Nemesis; S3&K combinado |
| Endereços de entrada na ROM | pendentes da ROM do usuário; os formatos independem deles |

A fase usa dados comprimidos para reconstruir blocos, chunks e arte. O produto lê esses dados da
ROM local do usuário e entrega estruturas ao motor próprio, sem executar código original ou
reproduzir o hardware. Os usos estão registrados em `docs/research/sonic3-internals.md:480-538`.

Esta entrega é uma especificação lógica, dividida em três formatos:

- [Kosinski](kosinski.md): comandos, descritores intercalados e referências à saída anterior.
- [Kosinski Moduled](kosinski-moduled.md): contêiner, alinhamento e perfil do carregador S3&K.
- [Nemesis](nemesis.md): tabela de prefixos, repetições de pixels e modo XOR.

## Contrato comum do leitor próprio

As regras de segurança desta seção são decisões de contrato da reimplementação, marcadas
[dedução], e não alegações de que o código de 1994 validava entradas malformadas.

1. A entrada é uma sequência de bytes com início e fim exclusivos explícitos. O chamador fornece
   `maxOutputBytes`, inteiro não negativo seguro, e opcionalmente um tamanho esperado. Nenhum
   formato lê além do fim fornecido, mesmo que a ROM maior tenha outros dados depois. [dedução]
2. O resultado de sucesso contém `output`, `bytesConsumed` e o tamanho efetivo da saída. O consumo
   é relativo ao início fornecido e conta somente o fluxo necessário conforme cada formato.
   Bytes posteriores pertencem ao chamador e são ignorados. Não exigir o fim do buffer. [dedução]
3. Toda leitura verifica disponibilidade antes de avançar. Falta de byte ou de bit necessário é
   `truncated-input`; cabeçalho, código ou estrutura inválidos são `invalid-data`; referência
   anterior ao início da saída atual é `invalid-back-reference`; exceder o teto é `output-limit`.
   O resultado de erro identifica formato, posição na entrada e motivo, sem incluir dados da ROM.
   Não publicar saída parcial em erro. Nomes dos erros são contrato conceitual, não uma API imposta.
   [dedução]
4. Verificar comprimentos e teto antes de reservar memória ou emitir uma repetição. Um tamanho
   esperado do chamador é conferido após o término natural: não substitui o marcador de Kosinski
   nem a contagem de tiles de Nemesis. No perfil KosM, o prefixo retido é o tamanho esperado público.
   [dedução]
5. Descritores, tabela de códigos, histórico e acumulador XOR começam novos a cada chamada.
   Histórico Kosinski também começa novo a cada módulo KosM. Não aceitar memória de uma chamada
   anterior como origem de cópia. [dedução]
6. A execução deve terminar para toda entrada finita e teto finito. Cada novo comando consome bits
   ou bytes; repetições têm limites fixos; a tabela Nemesis tem espaço de prefixos finito. Não
   repetir indefinidamente um código de tamanho zero nem procurar o fim além do buffer. [dedução]
7. O limite comum é em bytes de saída pública. KosM acrescenta um limite interno de 4096 bytes
   por módulo, mesmo quando o último módulo expõe um prefixo menor. Não inserir limites de tempo
   dependentes da máquina no resultado determinístico. [dedução]

Não há dependência de registradores ou portas do console neste contrato. Um tile Nemesis tem
8 por 8 pixels, 4 bits por pixel, 32 bytes (`docs/research/hardware.md:200`, acesso 2026-10-17).
As filas originais e a transferência de arte não são parte do decodificador puro.

## Notação e origem dos vetores

Todos os vetores foram inventados à mão nesta entrega a partir das regras dos formatos. Nenhum
veio da ROM, de arquivo comprimido do jogo, de tabela original ou de compressor externo.

- Dentro de crases, `41` designa um byte hexadecimal. Espaços separam bytes.
- `X + Y` concatena sequências; `repeat(X,n)` concatena exatamente n cópias de X.
- Uma repetição não é uma tabela a copiar: o teste a materializa com a regra explícita.
- `bits(...)` empacota os bits escritos da esquerda para a direita, primeiro no bit alto de cada
  byte, completando o último byte com zeros à direita. Só Nemesis usa essa notação.
- Não converter uma descrição de comandos em entrada por um compressor nos testes. As expressões
  fornecidas já definem cada byte da entrada e a saída esperada de forma independente.

Conversões de base e empacotamento de bits foram conferidos por Perl no serviço Docker `specs`
(ADR-0020), em 2026-10-17. Valores do original têm fontes nos documentos de cada formato; valores
inventados nos vetores não pretendem ser constantes do jogo.

## Matriz de verificação para W3

| Pedido em `docs/platform/TEST_PLAN.md` | Cobertura nesta entrega |
|-------------------------------------|------------------------|
| K1, um vetor por comando | K0-K8; M0-M8; N0-N8 nos três documentos |
| K2, vazia, fim, limites | tabelas de erros, término natural e teto de cada formato |
| K3, truncamento | cortar os vetores completos em cada posição anterior ao consumo lógico |
| K4, robustez | entrada finita, códigos validados, teto de saída e teto interno KosM |
| K5, ausência de estado | alternar dois vetores e repetir o primeiro, inclusive normal/XOR |

Para cada vetor válido, toda remoção de sufixo que deixe menos que `bytesConsumed` deve falhar,
exceto quando o vetor explicitamente contém padding ou dados posteriores que o formato não usa.
Em Nemesis, cortes são por byte; o último byte parcial necessário não pode ser removido. Trocar
bits ignorados depois do término não muda a saída. [dedução]

## Situação de jogo e limites da validação

Carregar Angel Island ato 1 exercita os três leitores; avançar por objetos e mudanças de arte
exercita novos arquivos e o perfil KosM. Sem ROM do usuário, os vetores sintéticos validam os
contratos e o consumo, mas não comprovam os endereços dos assets nem a paridade visual real.
Replay, teste diferencial e leitura dos dados reais continuam pendentes da ROM (ADR-0018).
