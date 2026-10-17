# Plano de testes do W2 (carregador da ROM) e do W3 (descompressores e renderizador)

| Campo | Valor |
|-------|-------|
| Dono | Engenheiro de Plataforma Web (`docs/KICKOFF.md:89`) |
| Tarefas | W2 / B-16 e W3 / B-17 (`docs/KICKOFF.md:219-225`; `docs/BACKLOG.md:86-87`) |
| Versão | 0.3, W1 e W2 implementados e verificados na metade Node, 2026-10-17 |
| Portão | Aberto, KICKOFF A9 e ADR-0021 (`33d9b97`); W1 revisado em `207562c` |
| Entradas | `docs/specs/rom/identification.md` e `docs/specs/rom/combined-map.md` (D3 a); D3 (b), compressão, em especificação; `docs/platform/ARCHITECTURE.md` (seções 6.2, 6.3, 7, 8 e 11) |
| Aceite que este plano cobre | M1.2 e M1.3 provisórios, sem ROM (`docs/ROADMAP.md:103-104`): JOG-01, JOG-02, REG-04 e JOG-08 (`docs/PRODUCT.md:75-76`, `:82`, `:146`) |

Convenções (ADR-0002): fato com arquivo e linha ou link e data; `[dedução]` marca inferência minha.

## 1. Regras que valem para todos os testes

1. **Nenhuma ROM, nunca.** Todo arquivo de teste é sintético, gerado pelo próprio teste em memória, a
   partir das especificações; nada é extraído de ROM nem copiado da disassembly (ADR-0018, regra 2,
   `docs/DECISIONS.md:521-522`). O aceite final com a cópia do Rodolfo é manual, no Chrome do Mac
   (`docs/platform/ARCHITECTURE.md`, seção 11.3).
2. **Nenhum binário versionado.** Os buffers são montados no teste, o que evita as regras de cabeçalho
   de ROM, mídia e binário grande da checagem de propriedade intelectual
   (`tools/ip-check/rules.ts:73-180`, arquivo ainda fora do git) [dedução].
3. **Vetores escritos curtos.** A checagem também lê os testes: barra 64 números seguidos, hex dump,
   16 linhas só de hexadecimal e cadeia codificada longa (`tools/ip-check/rules.ts:40-48`, `:182-282`).
   Vetor longo vira regra de geração no teste (por exemplo, "4 KiB do byte $00 seguidos do texto da
   série"), nunca uma tabela de bytes [dedução].
4. **O esperado vem da especificação, não do nosso código.** Valor esperado é o do vetor da
   especificação ou uma conta feita à mão a partir da definição do caso. Hash de quadro inteiro só
   entra como gabarito em `tests/golden/`, que é do Engenheiro de Verificacao e só tem hashes
   (`docs/DECISIONS.md:686`, `:713-715`).
5. **Onde rodam:** `*.test.ts` com `node --test` no container do Node e `*.spec.ts` com o Playwright no
   container do navegador, os dois dentro do comando único `sh tools/check/check.sh` (ADR-0019 versão 2,
   A5, `docs/DECISIONS.md:741-742`; ADR-0024, `docs/DECISIONS.md:762-765`).
6. **Sementes fixas.** Bytes "aleatórios" vêm de um gerador com semente fixa escrita no teste, para que
   uma falha se repita [dedução].
7. **Mensagens em inglês** e sem bytes do arquivo; podem citar tamanho e forma (REG-05,
   `docs/PRODUCT.md:147`; `docs/platform/ARCHITECTURE.md`, seção 7).

### 1.1 W1: servidor e página mínima

O teste Node `web/server/server.test.ts` usa HTTP real e arquivos sintéticos em pasta temporária:
GET e HEAD, tipos HTML/CSS/JavaScript/JSON, recusa de escrita com 405, arquivos privados, caminhos
malformados e de subida, links simbólicos e nome Host externo. As respostas não expõem caminhos do disco.
O teste independente `tests/browser/platform.spec.ts`, do Engenheiro de Verificacao, verifica o boot
do módulo compilado, título e estado visível, ausência de erros ou requisições externas, isolamento
e cabeçalhos da ADR-0024, MIME, HEAD, 405 e recusa de arquivos privados. Não há ROM nesses testes.

O comando único gera `dist/` antes do Chromium; o `webServer` usa `node web/server/main.ts` no mesmo
container sem rede (`tools/check/run.ts`, `playwright.config.ts`). Uso local em `docs/platform/W1.md`.

## 2. W2: carregador da ROM

### 2.1 O que o carregador faz (resumo para os testes)

Passos da pesquisa (`docs/research/rom-acquisition.md:324-339`), com a montagem e a tradução de
endereço da D3 (a) (`docs/specs/rom/combined-map.md`, seções 1 e 2):

1. **Forma:** um arquivo de exatamente 4.194.304 bytes ou dois de exatamente 2.097.152; qualquer outro
   tamanho, inclusive com cabeçalho extra de copiadora, é recusado.
2. **Montagem:** com dois arquivos, a série de 14 bytes em $180 diz qual é o S&K e qual é o Sonic 3
   (`docs/specs/rom/combined-map.md:24-27`). Com um arquivo de 4 MiB que tenha o Sonic 3 primeiro, a
   especificação deixa a escolha ao carregador (`combined-map.md:128-129`); **decisão minha:** trocar as
   metades pela série, como a pesquisa recomenda (`docs/research/rom-acquisition.md:332-333`).
3. **Cabeçalhos:** sistema, série e checksum de cada metade, só como diagnóstico; o próprio jogo não
   confere o checksum (`docs/specs/rom/identification.md:109-119`).
4. **Hash por metade:** SHA-1 da metade S&K igual ao do cartucho S&K; SHA-1 da metade Sonic 3, numa
   cópia com 'J' em $1F0, igual ao do Sonic 3 japonês (`docs/research/rom-acquisition.md:272`, `:274`,
   `:335-337`). A imagem guardada mantém o byte de região original [dedução: a especificação diz "só
   para a comparação", `combined-map.md:28-30`].
5. Só depois do hash qualquer leitor lê dado por endereço (`combined-map.md:28-34`).

Para testar o caminho de aceite sem ROM, a função de identificação recebe a tabela de hashes como
parâmetro: o teste passa uma tabela com os hashes dos próprios arquivos sintéticos, e o produto passa a
tabela real. Assim não existe atalho de teste dentro do produto [dedução].

### 2.2 Testes de unidade (`src/original/` e `web/rom/`, `node --test`)

| Id | Caso | Entrada sintética | Esperado | Fonte |
|----|------|-------------------|----------|-------|
| L1 | Arquivo vazio | 0 bytes | recusa, "empty file" | `docs/PRODUCT.md:76` |
| L2 | Tamanhos vizinhos | 2.097.151, 4.194.303 e 4.194.305 bytes | recusa por tamanho | `rom-acquisition.md:331-332`; `combined-map.md:162` (J4) |
| L3 | Um só cartucho | um arquivo de 2.097.152 bytes com a série do S&K ou do Sonic 3 | recusa, pedindo o outro cartucho | D-P2, `docs/BRIEF.md:62`; pergunta aberta do `combined-map.md:185-187` |
| L4 | Três arquivos | três de 2 MiB | recusa | [dedução] |
| L5 | Montagem J1 a J4 | os quatro casos da especificação | como na tabela | `combined-map.md:154-162` |
| L6 | Série desconhecida | dois de 2 MiB, um com série inventada | recusa | vetor J5 da D3 (a), acrescentado a pedido (seção 4) |
| L7 | 4 MiB invertido | Sonic 3 em $000000 e S&K em $200000 | imagem com as metades trocadas | decisão do item 2 da seção 2.1 |
| L8 | Tradução de endereço M1 a M6 | endereços da especificação | como na tabela; M6 recusa | `combined-map.md:143-152` |
| L9 | Dado atravessando $200000 | pedido de leitura que começa antes e termina depois | recusa | `combined-map.md:126-127` |
| L10 | Checksum C1 a C4 | buffers da especificação | valores da tabela; o C4 cobre fim par | vetores de checksum de `identification.md` |
| L11 | Aceite com tabela de teste | par sintético com os hashes registrados na tabela do teste | aceito, imagem canônica certa | seção 2.1 |
| L12 | Região normalizada | o mesmo par com 'U' e depois 'E' em $1F0 da metade Sonic 3 | aceito; a imagem guarda o byte original | `rom-acquisition.md:290-297`, `:335-337` |
| L13 | Outro byte alterado | o par de L11 com um byte trocado fora de $1F0 | recusa, "unknown ROM" | [dedução] |
| L14 | Bytes aleatórios | 4 MiB de gerador com semente fixa | recusa, "unknown ROM" | `docs/PRODUCT.md:76` |
| L15 | Cabeçalho alterado | par de L11 com a série do S&K mudada em um caractere | recusa | `docs/PRODUCT.md:76`; `identification.md:222-223` (comparação exata) |
| L16 | Tabela do produto | a tabela real | contém só as duas referências SHA-1 da pesquisa | `rom-acquisition.md:272`, `:274` |
| L17 | Mensagens | todos os casos de recusa | texto em inglês, sem bytes do arquivo | REG-05 |

### 2.3 Testes no navegador (`web/rom/*.spec.ts`, Playwright)

O caminho de aceite não roda no navegador sem ROM, porque a página usa a tabela real; ele fica coberto
pelo L11 e, no fim, pelo aceite manual. No navegador, o que se prova é a entrada do arquivo, a recusa e a
privacidade.

| Id | Caso | Como | Esperado |
|----|------|------|----------|
| B1 | Botão | `setInputFiles` com objetos `{ name, mimeType, buffer }` ([Playwright, Locator](https://playwright.dev/docs/api/class-locator), acesso 2026-10-12): vazio, tamanho errado, 4 MiB aleatório | mensagem de recusa certa para cada um |
| B2 | Arrastar e soltar | `locator.drop` com os mesmos arquivos em memória (mesma página do Playwright) | mesmas mensagens do B1 |
| B3 | Dois arquivos | par sintético com as duas séries, pelo botão e pelo arrastar | a página chega ao passo do hash (mensagem "unknown ROM", não "missing cartridge") |
| B4 | Página não trava | depois do B1 com 4 MiB, a página responde a um `evaluate` simples em menos de 1 s (limiar proposto) | responde [dedução, critério "sem travar a página" de `docs/PRODUCT.md:76`] |
| B5 | Privacidade | registro de toda requisição com `page.on('request')` e `context.route`, service workers bloqueados (`playwright.config.ts:16`), durante a carga e 60 s depois | só `GET` para `127.0.0.1:<porta>`, sem corpo; nenhuma URL ou cabeçalho com o hash ou bytes do arquivo (JOG-01, REG-04) |
| B6 | Isolamento e CSP | cabeçalhos da página | CSP, COOP e COEP da ADR-0024 (D-S1 e D-S2, `docs/DECISIONS.md:757-760`) |
| B7 | Cancelamento, substituição e `pagehide` | em `tests/browser/rom.spec.ts` (Engenheiro de Verificacao): cancelar leitura em curso, substituir seleção pendente e disparar `pagehide`/`pageshow` | cancelamento e substituição ignoram leitura antiga; `pagehide` libera sessão, oculta botões e redefine o estado para `Choose your own ROM to continue.` (`web/main.ts:83-87`) |

O container do navegador não tem rede (`compose.yaml:45-46`), o que é a segunda camada do B5.
Em 2026-10-17, os 8 testes unitários de `src/original/rom.test.ts` (L1-L17) e todas as etapas Node de
`docker compose run --rm check` (65 de 65 testes, tipos, build, linter, dependências e `ip-check`)
passaram no container, após o registro do vermelho de `pagehide`/`pageshow` e a correção em
`web/main.ts:83-87`.

### 2.4 Manual no Chrome do Mac (aceite final, com ROM)

Aba Rede do DevTools durante a carga da cópia do Rodolfo (JOG-01, `docs/PRODUCT.md:75`), hash
confirmado no computador dele e só o hash registrado (B-00, `docs/BACKLOG.md:27`).

## 3. W3: descompressores e renderizador

### 3.1 Descompressores (`src/original/`, `node --test`)

A D3 (b) ainda não existe; a forma dos testes fica fixada aqui e os casos entram quando ela sair.

| Id | Tipo de teste | O que prova |
|----|---------------|-------------|
| K1 | Vetores da especificação | Para cada vetor, a saída é byte a byte a da especificação; o teste cita a linha do vetor |
| K2 | Casos de borda da especificação | Entrada vazia, fim de fluxo, tamanho máximo de saída, como a especificação descrever |
| K3 | Entrada truncada | Corte em cada posição de um vetor válido: erro claro, nunca laço infinito nem leitura fora do buffer [dedução] |
| K4 | Robustez | Entradas aleatórias com semente fixa e teto de tamanho de saída: termina, e com erro ou saída dentro do teto [dedução] |
| K5 | Sem estado entre chamadas | O mesmo vetor duas vezes, intercalado com outro, dá a mesma saída [dedução] |

Não escrevo compressor para gerar casos: o esperado sempre vem da especificação (regra 4 da seção 1).

### 3.2 Renderizador (`src/render/`, `node --test`)

As cenas são montadas com os contratos de `src/core/frame/` (ADR-0019 versão 2, A2,
`docs/DECISIONS.md:731-734`). Cada caso confere pixels escolhidos, calculados à mão a partir da cena.

| Id | Cena sintética | Esperado | Fonte da regra |
|----|----------------|----------|----------------|
| R1 | Só cor de fundo | todos os pixels com a cor de fundo | `hardware.md:212` |
| R2 | Um tile no plano B, linha de paleta 1 | pixels do tile com as cores da linha 1; índice 0 mostra o fundo | `hardware.md:200-201` |
| R3 | Tile assimétrico com espelho horizontal, vertical e os dois | pixels espelhados | `hardware.md:203` |
| R4 | Ordem das camadas: um pixel opaco de cada camada sobreposto, um par de camadas vizinhas por caso | a camada da frente ganha, na ordem sprite alta, A alta, B alta, sprite baixa, A baixa, B baixa, fundo | `hardware.md:212` |
| R5 | Dois sprites sobrepostos | o que vem antes na lista fica na frente | `hardware.md:212` |
| R6 | Rolagem horizontal por linha (deslocamento da linha i igual a i) sobre listras verticais | listras em diagonal; volta no fim do plano | `hardware.md:210` |
| R7 | Rolagem vertical por coluna de 16 px | cada coluna deslocada pelo próprio valor | `hardware.md:210` |
| R8 | Troca de paleta a partir da linha 100 | linhas 0 a 99 com a paleta normal; 100 em diante com a outra | `hardware.md:412` |
| R9 | 21 sprites numa linha e 81 no quadro, modo de limites ligado e desligado | ligado: o excedente some; desligado: todos aparecem | `hardware.md:218`; ADR-0024, Q7 |
| R10 | Sprite saindo pelas quatro bordas e com coordenada negativa | recorte certo, sem escrever fora do framebuffer | [dedução] |
| R11 | Conversão de cor: níveis 0, 7 e um do meio | valores da rampa medida, tirados da fonte da pesquisa | `hardware.md:202` |
| R12 | Mesma cena duas vezes | framebuffers idênticos | ADR-0016 (determinismo) |
| R13 | Window | depois do R1 a R12; regras da window | `hardware.md:208` |
| R14 | Sombra e realce | depois; regras da fonte | `hardware.md:413` |

Os valores da rampa de cor (R11) são medição de hardware publicada, não dado do jogo; entram como
tabela pequena no renderizador, com a fonte citada no código [dedução; a Gerente de Engenharia confere
na revisão].

Cena composta, com várias regras ao mesmo tempo, vira gabarito em `tests/golden/` só depois de conferida
a olho no Chrome do Mac, e quem grava o hash é o Engenheiro de Verificacao (regra 4 da seção 1).

### 3.3 Testes no navegador (`web/video/*.spec.ts`, Playwright)

| Id | Caso | Esperado |
|----|------|----------|
| V1 | Cena composta renderizada no Node e na página | o hash dos pixels lidos do canvas é igual ao do framebuffer do Node: prova a apresentação (ordem dos bytes e `alpha: false`) [dedução] |
| V2 | Janela de 640 x 448, 1000 x 700 e 1920 x 1080, com `deviceScaleFactor` 1 e 2 | fator inteiro esperado em pixels do dispositivo (seção 8 do `ARCHITECTURE.md`), tamanho CSS = 320 x fator / razão de pixels |
| V3 | Estilo do canvas | `image-rendering: pixelated` aplicado (`web-platform.md:204-207`) |

### 3.4 Manual no Chrome do Mac

Nitidez em escala inteira, com zoom de 100% e 110% do navegador, e tela cheia (JOG-08,
`docs/PRODUCT.md:82`). O aceite final, uma tela da Angel Island a partir da ROM, espera a cópia
(`docs/ROADMAP.md:104`).

## 4. Pedidos ao Analista de Disassembly

Enviados por `maestri` em 2026-10-17, como pedido de texto da especificação, sem pedir código. O
Analista respondeu no mesmo dia que os pedidos 1 a 3 já estão aplicados na D3 (a), com o vetor C4 e o J5, e
que o 4 fica anotado para a D3 (b); a releitura dos dois arquivos fica para a revisão do W2:

1. **D3 (a), checksum com fim par.** O C1 usa $1A4 ímpar. Com $1A4 par, a última palavra fica pela
   metade: a soma inclui a palavra que contém o último byte ou para antes? Um vetor C4 com $1A4 par
   fecharia a dúvida (`identification.md:225-227`).
2. **D3 (a), referência de hash dentro da especificação.** Trazer para a tabela de constantes o
   algoritmo (SHA-1), as duas referências e o valor de normalização ('J', $4A, em $1F0 da metade Sonic 3),
   hoje só na pesquisa (`rom-acquisition.md:272`, `:274`, `:335-337`).
3. **D3 (a), comparação da série na montagem.** Dizer que a montagem compara os 14 bytes exatos da série,
   como a detecção (`identification.md:222-223`), e acrescentar um vetor J5 com série desconhecida.
4. **D3 (b), forma dos vetores.** Um vetor por tipo de comando do formato, cada um com a entrada e a
   saída esperada; saída longa descrita por regra (repetição ou sequência), sem tabela de bytes; menos de
   64 números seguidos e nada de linhas só de hexadecimal, porque a checagem de propriedade intelectual
   também lê `docs/specs/` (regra 3 da seção 1); casos de borda de entrada truncada e de fim de fluxo.

## 5. Pendências e perguntas

1. **L3 resolvido no KICKOFF A9:** só combinado ou dupla; cartucho sozinho é recusado.
2. **B4 resolvido no A9:** 1 s aceito provisoriamente, a rever com o W5.
3. **R11 resolvido no A9:** a rampa de hardware pode entrar no código, com a fonte citada.
4. **Gabaritos W3, A9:** só hashes de cenas, combinados e escritos pelo Engenheiro de Verificacao em
   `tests/golden/`.

## Histórico

| Data | Versão | Mudança |
|------|--------|---------|
| 2026-10-17 | 0.1 | Primeiro rascunho, antes do portão (Engenheiro de Plataforma Web) |
| 2026-10-17 | 0.2 | Portão aberto; cobertura W1 registrada, W2 implementado com vetores sintéticos e decisões do A9 refletidas |
| 2026-10-17 | 0.3 | Correção `pagehide` em `web/main.ts` após vermelho em `tests/browser/rom.spec.ts`; unitários W2 (8/8) e checagens Node (65/65) verdes no container |
