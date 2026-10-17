# Arquitetura da casca web e das interfaces

| Campo | Valor |
|-------|-------|
| Dono | Engenheiro de Plataforma Web (`docs/KICKOFF.md:89`) |
| Tarefa | Adendo 1, A4 (`docs/KICKOFF.md:381-385`); B-47 (`docs/BACKLOG.md:78`) |
| Versão | 0.3, **decidido**, 2026-10-17. Aprovado pela Gerente de Engenharia no commit `84788a1`; as propostas D-L1 a D-T1 viraram a ADR-0024 (`docs/DECISIONS.md:744-785`) e os ajustes A1 a A5 viraram a versão 2 da ADR-0019 (`docs/DECISIONS.md:725-742`) |
| Portão "harness verde" | Aberto em 2026-10-17 (ADR-0021; `docs/KICKOFF.md:460-478`, A9; commit `33d9b97`). W1 e W2 implementados; W3 a W5 continuam como plano |
| Decisões que regem | ADR-0001, ADR-0010, ADR-0013, ADR-0014, ADR-0016, ADR-0019 (versão 2), ADR-0020, ADR-0021, ADR-0024 (`docs/DECISIONS.md`) |
| Documento irmão | `docs/platform/CONTENT_SCHEMAS.md` (B-51): formatos do conteúdo novo em `content/` |

Convenções (ADR-0002, `docs/DECISIONS.md:65-69`): fato com arquivo e linha ou com
`[fonte](url) (acesso AAAA-MM-DD)`; inferência minha marcada `[dedução]`; o que não consegui
confirmar marcado `[não verificado]`. "Decidido" aponta a ADR que fixou a escolha; "proposta" marca o
que ainda depende da Gerente de Engenharia. Citações curtas: `web-platform.md` é `docs/research/web-platform.md`, `hardware.md` é
`docs/research/hardware.md`, `extensibility.md` é `docs/research/extensibility.md`.

## 1. Resumo

- A casca (`web/`) é a raiz de composição: lê a ROM do usuário no navegador, liga o núcleo
  (`src/core/`), o renderizador (`src/render/`), os leitores do conteúdo original (`src/original/`), o
  áudio (`src/audio/`) e o conteúdo novo (`content/`), e é a única área com API do navegador
  (`docs/DECISIONS.md:684`, `:696-697`).
- O jogo avança por passo fixo de um quadro a 59,9227 Hz, com relógio próprio na casca e
  apresentação pelo `requestAnimationFrame`, sem interpolação (seção 5; ADR-0024, D-L1 e D-L2). O
  núcleo nunca lê tempo.
- Tudo roda na thread principal, menos o áudio, que roda num AudioWorklet sem `SharedArrayBuffer`
  (seção 4; ADR-0024, D-T1). Mover núcleo e renderizador para um worker fica como saída medida.
- Os contratos entre áreas são buffers preparados na inicialização (typed arrays), para cumprir a
  regra de nenhuma alocação no laço do quadro (`docs/DECISIONS.md:702-704`) (seção 6).
- Testes de navegador rodam no container do Playwright, sem rede, com o nosso servidor subindo dentro
  do mesmo container, e fazem parte do comando único, que é um script do host que roda os dois
  containers (ADR-0024, `docs/DECISIONS.md:762-765`); o Chrome do Mac fica para o aceite manual e a
  medição de quadros por segundo (seção 11).
- Os cinco ajustes da ADR-0019 propostos na seção 14 foram aceitos como versão 2 da ADR.

## 2. Restrições que moldam a casca

| Restrição | Efeito na casca | Fonte |
|-----------|-----------------|-------|
| O produto não é emulador | Renderizador trabalha com camadas, sprites, paletas e rolagem do nosso motor; nada de registradores, VRAM ou DMA do VDP; nenhum núcleo de emulador em `web/` | ADR-0013; ADR-0014, `docs/DECISIONS.md:375-377`; REG-06, `docs/PRODUCT.md:148` |
| ROM do próprio usuário, só local | A ROM é lida por File API e fica em memória; nenhum endpoint de envio; CSP restritiva | ADR-0001; `web-platform.md:615-617`, `:700-709` |
| TypeScript puro, sem empacotador | `tsc` gera módulos JavaScript em `dist/`; servidor local nosso com `node:http` | `docs/DECISIONS.md:705-712`; `docs/KICKOFF.md:286-290` |
| Nenhum pacote no produto | `src/`, `content/` e `web/` (fora de `web/server/`) importam só caminho relativo | `docs/DECISIONS.md:694-695` |
| API do navegador só em `web/` | Relógio, canvas, áudio, entrada, arquivos e armazenamento ficam na casca; `src/` recebe dados prontos | `docs/DECISIONS.md:696-697` |
| Ponto fixo e nenhuma alocação no quadro | Saídas do quadro em buffers alocados uma vez; a casca não cria objeto por quadro no caminho quente | `docs/DECISIONS.md:698-704`; ADR-0016, `docs/DECISIONS.md:447-454` |
| Tudo em container | Servidor e testes no container do Node; testes de navegador no container do Playwright; Chrome do Mac só para aceite manual e quadros por segundo | ADR-0020, `docs/DECISIONS.md:569-574` |
| Máquina de referência | Mac16,12 (Apple M4), macOS 26.6.2, Chrome estável, teclado | `docs/PRODUCT.md:242-252`; D-P3, `docs/BRIEF.md:63` |
| Só local até a fase 4 | Sem hospedagem; o servidor escuta só no próprio Mac | D-P5, `docs/BRIEF.md:65` |

## 3. Visão geral: áreas e fluxo de dados

```
Chrome (uma aba, origem http://localhost:<porta>)
+-- web/ (casca e raiz de composição) ---------------------------------------------+
|  rom/      arquivo do usuário -> bytes em memória -> src/original/ (identifica,  |
|            descomprime, lê formatos) -> estruturas do motor -> registros         |
|  content/  content/registry.json + arquivos JSON + módulos -> validador          |
|            (src/core/api/) -> registros do núcleo                                 |
|  loop/     relógio de 59,9227 Hz -> input/ (estado dos botões) -> src/core/      |
|            passo de 1 quadro -> saída do quadro (cena + comandos de som)          |
|  video/    cena -> src/render/ -> framebuffer 320x224 -> canvas (escala inteira) |
|  audio/    comandos de som -> MessagePort -> AudioWorklet (código de src/audio/) |
|  storage/  IndexedDB e OPFS (configuração, lembrança da ROM, saves)              |
+----------------------------------------------------------------------------------+
web/server/ (Node, container): serve web/public/, dist/ e content/ só por GET
```

O que a casca espera de cada área (pastas e regras de importação da ADR-0019,
`docs/DECISIONS.md:675-693`):

| Área | Importa | O que a casca usa dela |
|------|---------|------------------------|
| `src/core/` | só `src/core/` | Criar o jogo com os registros, avançar um quadro com o estado dos botões, ler a saída do quadro, calcular o hash do estado |
| `src/core/api/` | `src/core/` | Pontos de extensão, versão da API e validador do conteúdo novo (`CONTENT_SCHEMAS.md`) |
| `src/original/` | `src/core/` | Identificar a ROM a partir do tamanho, do hash e do cabeçalho; descompressores; leitores de formato |
| `src/render/` | `src/core/` | Desenhar a cena do quadro num framebuffer em typed array |
| `src/audio/` | `src/core/` | Sintetizador e tocador, carregados dentro do AudioWorklet (sem dono na Rodada 2, B-40) |
| `content/` | só `src/core/api/` | Dados em JSON e módulos de mecânica nova, carregados pela casca |

## 4. Contextos de execução

- **Thread principal:** relógio, entrada, passo do núcleo, renderizador e apresentação. Motivo: a
  lógica é barata e os pontos caros são síntese FM e efeitos por linha (`web-platform.md:549-556`);
  o orçamento é de 16,69 ms por quadro, dividido com layout, eventos e coleta de lixo
  (`web-platform.md:590-592`). Começar simples e medir no W5 [dedução].
- **Thread de áudio:** AudioWorklet, que roda na thread de renderização de áudio em blocos de 128
  amostras (`web-platform.md:315-318`). Sintetizador e tocador ficam dentro dele e recebem comandos
  por `MessagePort`, o que dispensa `SharedArrayBuffer` e, com ele, a exigência de isolamento
  (`web-platform.md:366-368`, `:191-192`).
- **Saída medida:** se o W5 mostrar que a thread principal não cabe no orçamento, núcleo e
  renderizador vão para um worker com `OffscreenCanvas` (`web-platform.md:224-229`, `:590-592`). Isso
  não muda `src/`, porque `src/` não usa API do navegador (`docs/DECISIONS.md:696-697`) [dedução]. A
  ponte de áudio fica na thread principal: não existe `AudioContext` em Web Worker
  (`web-platform.md:335-337`).
- **Carga da ROM:** a descompressão roda na carga, fora do laço; vai para um worker só se a medição
  mostrar espera longa (`web-platform.md:478-480`; pergunta aberta 11, `web-platform.md:751-753`).

## 5. Laço de quadro e apresentação (`web/loop/`)

Fatos de partida:

- Taxa do jogo no NTSC: 59,9227 Hz, 16,688 ms por quadro (`hardware.md:336-338`;
  `web-platform.md:259`).
- O `requestAnimationFrame` segue a taxa do monitor; travar o jogo nele repete um quadro a cada
  cerca de 13 s em 60 Hz e dá cadência irregular em 144 Hz (`web-platform.md:267-275`).
- Aba oculta pausa o rAF e estrangula timers (`web-platform.md:286-294`).

Desenho (decidido na ADR-0024, `docs/DECISIONS.md:753-756`; código depois do portão):

1. A cada callback do rAF, a casca mede o tempo desde o callback anterior e soma num acumulador.
2. Enquanto o acumulador tiver pelo menos um quadro (16,688 ms), a casca lê o estado dos botões e
   chama o passo do núcleo uma vez, e desconta um quadro. A entrada é lida o mais tarde possível,
   antes de cada passo (`web-platform.md:438-441`).
3. Limite de recuperação: no máximo 4 passos por callback; o tempo além disso é descartado e contado
   como "tempo perdido" nas estatísticas do W5. Evita uma rajada de quadros depois de uma pausa do
   navegador [dedução].
4. Se houve pelo menos um passo, a casca desenha a cena do último passo e apresenta; se não houve,
   não redesenha. Sem interpolação.
5. `visibilitychange` para `hidden` pausa o laço e suspende o `AudioContext`; na volta, o acumulador
   recomeça do zero (`web-platform.md:294`).

Decisões (ADR-0024, `docs/DECISIONS.md:753-756`; o texto abaixo é o da proposta aceita):

- **D-L1, passo fixo sem interpolação.** Responde à pergunta aberta 5 (`web-platform.md:738-740`) a
  favor da fidelidade quadro a quadro, a alternativa (1) de `web-platform.md:280-282`. O custo é a
  cadência irregular em 144 Hz; o W5 registra a taxa do monitor e mede.
- **D-L2, o relógio mora só na casca.** O núcleo nunca lê tempo (`docs/DECISIONS.md:696-700`). O estado
  do jogo depende só da sequência de estados dos botões por passo, então o ponto flutuante do relógio
  decide quando o passo roda, mas não muda o resultado de um replay [dedução]. O harness de replay
  (V4, `docs/KICKOFF.md:370-371`) chama o passo direto, sem relógio.
- **D-L3, áudio e vídeo sem controle dinâmico de taxa na fase 1.** O ajuste fino da reamostragem para
  sincronizar com o vsync (`web-platform.md:276-279`) fica para quando houver música (B-40).

## 6. Interfaces entre a casca e as outras áreas

Os contratos abaixo são descritos em texto. Os nomes de tipo e de função saem no código, depois do
portão, e o dono de cada lado revisa. Regra comum: todo buffer de troca é criado uma vez, na
inicialização ou na carga de fase, e reaproveitado a cada quadro (`docs/DECISIONS.md:702-704`).

### 6.1 Casca e núcleo (`src/core/`)

| Operação | Quem chama | Contrato |
|----------|------------|----------|
| Criar o jogo | casca | Recebe os registros (zonas e objetos originais registrados pelos adaptadores, conteúdo novo validado) e a configuração; aloca todo o estado em typed arrays |
| Carregar fase | casca ou o próprio núcleo | Prepara a fase escolhida; pode alocar (fora do laço do quadro) |
| Passo | laço da casca | Recebe o estado dos botões do quadro e avança exatamente um quadro; não lê tempo; não aloca |
| Saída do quadro | casca lê | Cena do quadro (6.2) e comandos de som (6.4), em buffers do núcleo, válidos até o próximo passo |
| Hash do estado | harness e testes | Hash do estado serializado em little-endian (`docs/DECISIONS.md:700-701`) |

O núcleo não conhece a casca: não importa `web/` (`docs/DECISIONS.md:689-690`).

### 6.2 Núcleo e renderizador (`src/render/`): a cena do quadro

A cena é a descrição do que desenhar, nos termos do nosso motor, sem registradores do VDP
(`docs/DECISIONS.md:375-376`). O que ela precisa carregar para reproduzir o original, segundo a
pesquisa de hardware (`hardware.md:411-415`):

| Parte da cena | Conteúdo | Por que | Fonte |
|---------------|----------|---------|-------|
| Tiles | Armazém de tiles 8x8 já decodificados em índices de cor (0 = transparente), sem limite de 2.048 | O original usa 4 bits por pixel e índice de 11 bits; sem VRAM emulada, o limite pode cair | `hardware.md:200`, `:203`; `extensibility.md:129-130` |
| Planos A e B, e window | Grade de entradas (tile, linha de paleta, espelhamentos, prioridade) e a origem de cada plano | Dois planos mais window, prioridade por tile | `hardware.md:207-208`, `:411` |
| Rolagem | Deslocamento horizontal por linha (224 valores por plano) e vertical por coluna de 16 px (20 colunas em 320 px) | Efeitos por linha do jogo | `hardware.md:210`, `:412` |
| Sprites | Lista ordenada com posição, quadro de arte, linha de paleta, espelhamentos e prioridade | Ordem das camadas e prioridade entre sprites | `hardware.md:212`, `:216` |
| Paletas | 4 linhas de 16 cores e uma lista de trocas por linha | A água troca a paleta no meio da tela | `hardware.md:201`, `:412` |
| Cor de fundo e sombra/realce | Índice da cor de fundo; modo de sombra e realce (depois) | Regras de combinação | `hardware.md:212`, `:413` |
| Modo de limites | Liga ou desliga os limites de sprite por linha e por quadro: ligado no conteúdo original, desligado por padrão no conteúdo novo (ADR-0024, Q7, `docs/DECISIONS.md:778-779`) | O original perde sprites com excesso; a paridade pede o mesmo comportamento | `hardware.md:218`, `:415`; `extensibility.md:181` |

Saída do renderizador: framebuffer 320 x 224 em `Uint32Array` (`docs/DECISIONS.md:681`). Cores: o
original e o conteúdo novo usam o mesmo espaço de 512 cores (ADR-0024, Q3, `docs/DECISIONS.md:772-773`),
convertido para RGB pela rampa medida, não linear (`hardware.md:202`, `:414`); a conversão roda quando a
paleta muda, não por pixel [dedução]. Onde a cena é declarada: em `src/core/frame/`, porque o
renderizador só pode importar `src/core/` (`docs/DECISIONS.md:689-691`); dono e permissão no W3 e no W4
na ADR-0019 versão 2, ajuste A2 (`docs/DECISIONS.md:731-734`).

### 6.3 Leitores do conteúdo original (`src/original/`)

- **Identificação:** a casca calcula o hash com `SubtleCrypto.digest` (SHA-1 e SHA-256, sem MD5 nem
  CRC32, `web-platform.md:460-464`) e entrega a `src/original/` os bytes, o tamanho e o hash. O leitor
  devolve a forma da cópia (imagem combinada única ou par de cartuchos), a revisão reconhecida, ou o
  motivo da recusa. A pesquisa registra SHA-1 públicos dos dumps (`docs/research/sonic3-internals.md:290`,
  `:302`); a lista final vem da T3 e da especificação D3 (a) (`docs/KICKOFF.md:140-141`, `:166-168`).
  Hash na casca porque `crypto.subtle` é API da plataforma e `src/` deve receber dados prontos
  [dedução].
- **Descompressores:** funções puras de bytes para bytes, escritas a partir da especificação D3 (b) e
  testadas com os vetores escritos à mão nela (`docs/KICKOFF.md:223-225`).
- **Leitores de formato:** tiles, blocos, chunks, layout, colisão e paletas a partir da especificação
  D3 (c), produzindo as estruturas do núcleo. Endereços e formatos documentados servem para ler a ROM
  em tempo de execução, sem copiar tabelas para o repositório (`docs/DECISIONS.md:264-267`).
- **Adaptadores** que registram zonas e objetos originais no núcleo são do Desenvolvedor de Engine
  (`docs/DECISIONS.md:680`).
- Os dados lidos ficam em memória; cache em OPFS só se a medição pedir (`web-platform.md:751-753`).

### 6.4 Áudio (`web/audio/` e `src/audio/`)

- O núcleo escreve, a cada passo, os comandos de som do quadro (tocar música, parar, tocar efeito) num
  buffer próprio. A casca envia os comandos ao AudioWorklet por `MessagePort`, marcados com o número do
  quadro.
- O arquivo do processador do worklet fica em `web/audio/` (é ele que chama `registerProcessor`) e
  importa `src/audio/` de forma estática. Worklets aceitam `import` estático e recusam `import()`
  dinâmico ([MDN, Worklet](https://developer.mozilla.org/en-US/docs/Web/API/Worklet), acesso
  2026-10-12). O módulo é carregado com `audioWorklet.addModule` a partir de uma URL da mesma origem,
  só em contexto seguro ([MDN, Worklet.addModule](https://developer.mozilla.org/en-US/docs/Web/API/Worklet/addModule),
  acesso 2026-10-12).
- Os dados de música da ROM vão ao worklet uma vez, na carga, como `ArrayBuffer` transferido
  [dedução].
- Taxa de amostragem: sintetizar a cerca de 53.267 Hz e reamostrar, criar o contexto nessa taxa ou
  sintetizar a 48 kHz (`web-platform.md:348-356`). Decisão de quem assumir o B-40; o W4 deixa a cadeia
  pronta para as três.
- No W4, o sinal de teste (seno e onda quadrada) fica em `web/audio/`, não em `src/audio/`, que não tem
  dono na Rodada 2 (`docs/DECISIONS.md:682`) [dedução].

### 6.5 Entrada (`web/input/`)

- Teclado por `KeyboardEvent.code`, que representa a tecla física e não muda com o layout do teclado,
  o uso indicado para jogos que simulam um controle no teclado
  ([MDN, KeyboardEvent.code](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code),
  acesso 2026-10-12). A casca acompanha `keydown` e `keyup` e guarda um estado de botões.
- Estado entregue ao núcleo: os 12 botões do controle de 6 botões (cima, baixo, esquerda, direita, A,
  B, C, Start, X, Y, Z, Mode) (`hardware.md:368-369`), um quadro por vez. Controle de 3 botões é o
  mesmo estado com X, Y, Z e Mode soltos [dedução].
- Ao perder o foco ou ocultar a aba, todos os botões voltam a "solto" [dedução]. Teclas mapeadas não
  rolam a página (`preventDefault`) [dedução].
- Mapeamento padrão proposto para o roteiro manual do JOG-06 (`docs/PRODUCT.md:80`): setas para as
  direções; `KeyZ` = A, `KeyX` = B, `KeyC` = C; `Enter` = Start; `KeyA` = X, `KeyS` = Y, `KeyD` = Z;
  `Backspace` = Mode. O Rodolfo confirma no aceite.
- Controle (JOG-18, desejável, `docs/PRODUCT.md:92`) depois, por polling a cada quadro
  (`web-platform.md:409-411`).
- Ordem dos bits do estado, a mesma do formato de replay (`docs/KICKOFF.md:192-194`): 12 bits, do bit
  0 ao 11, Up, Down, Left, Right, A, B, C, Start, X, Y, Z, Mode, com 1 = apertado. Proposta minha,
  adotada pelo Engenheiro de Verificacao em 2026-10-12 por `maestri`, que a registra em
  `docs/qa/VERIFICATION.md` e no formato de replay do V4. No hardware o bit vale 0 quando o botão está
  apertado (`hardware.md:368`); a inversão fica na leitura da entrada, não no núcleo [dedução].

### 6.6 Conteúdo novo (`web/content/`)

A casca busca `content/registry.json` por `fetch` na mesma origem, busca os arquivos de cada item,
passa tudo pelo validador de `src/core/api/` e importa os módulos compilados de cada item. A casca pode
importar `content/` (`docs/DECISIONS.md:684`); o conteúdo só importa `src/core/api/`
(`docs/DECISIONS.md:691-693`). Recursos originais entram por identificador resolvido em tempo de
execução, nunca por cópia (`web-platform.md:673-677`; EXT-09, `docs/PRODUCT.md:127`). Formatos e regras
em `docs/platform/CONTENT_SCHEMAS.md`.

### 6.7 Armazenamento (`web/storage/`)

- Configuração (mapa de teclas) e, depois, saves (JOG-07, M3.1, `docs/PRODUCT.md:81`) em IndexedDB;
  save com exportar e importar arquivo (`web-platform.md:512-514`; JOG-14, `docs/PRODUCT.md:88`).
- Lembrar a ROM (JOG-03, M2.1, `docs/PRODUCT.md:77`): guardar o handle do File System Access no
  IndexedDB, que pede permissão de novo na volta (`web-platform.md:451-459`); se não houver handle, os
  bytes vão para o OPFS, privado da origem (`web-platform.md:497-499`). "Esquecer ROM" apaga os dois.
- Cota de até 60% do disco por origem e despejo de tudo de uma vez sob pressão
  (`web-platform.md:500-504`): a interface avisa que a ROM lembrada pode sumir [dedução].

## 7. Carregamento da ROM (W2)

1. **Entrada:** botão com `<input type="file" multiple>` e arrastar e soltar, que dão o mesmo `File`;
   nada vai a servidor se o código não enviar (`web-platform.md:447-450`). File System Access
   (`showOpenFilePicker`) é opcional, para reabrir sem novo upload (`web-platform.md:451-459`).
2. **Leitura no W2:** FileReader direto para memória, com abort da leitura ao cancelar ou substituir
   a seleção (`web/rom/load.ts`). O hash nativo pode terminar depois do cancelamento; seu resultado
   é descartado antes de atualizar a sessão.
3. **Forma da cópia:** imagem combinada única de 4 MB ou dois arquivos de cartucho de 2 MB cada
   (JOG-02, `docs/PRODUCT.md:76`; ADR-0018, regra 7, `docs/DECISIONS.md:534-536`). No W2 o par é selecionado junto, em qualquer ordem; a série ordena as metades
   e o hash valida cada uma (`src/original/rom.ts`). Acumular cartuchos de seleções separadas fica fora
   desta entrega. Como juntar o par segue a especificação D3 (a) (`docs/KICKOFF.md:166-168`).
4. **Validação:** tamanho, hash contra a lista pré-cadastrada e cabeçalho; arquivo vazio, aleatório ou
   com cabeçalho alterado é recusado com mensagem clara em inglês, sem travar a página
   (`docs/PRODUCT.md:76`).
5. **Privacidade no W2:** os bytes ficam só em memória; lembrar a ROM em OPFS é plano futuro. Nenhuma
   URL é montada com dado da ROM e nenhum `fetch` envia dado extraído (`web-platform.md:703-705`);
   nenhum log imprime bytes do arquivo.
6. **Repositório:** só a lista de hashes entra no repositório (B-00, `docs/BACKLOG.md:27`).

## 8. Vídeo (W3)

- O renderizador escreve num `Uint32Array` que é uma vista sobre o buffer de um `ImageData` criado uma
  vez; a casca apresenta com `putImageData`, sem cópia nem alocação por quadro [dedução]. `ImageData`
  guarda bytes em ordem RGBA, então numa máquina little-endian cada `Uint32` fica empacotado ao
  contrário; a tabela de cores já guarda o valor empacotado [dedução].
- Canvas de 320 x 224 com contexto 2D `{ alpha: false }`, ampliado por CSS com
  `image-rendering: pixelated` (`web-platform.md:200-207`).
- Escala inteira calculada em pixels do dispositivo: o maior inteiro que cabe na janela, considerando
  `devicePixelRatio`, para não borrar com zoom fracionário [dedução]. Atende ao JOG-08
  (`docs/PRODUCT.md:82`).
- Tela cheia por botão ou tecla com `requestFullscreen` (`web-platform.md:425-427`); Keyboard Lock não é
  necessário (`web-platform.md:428-430`).
- WebGL2 só se o W5 medir a apresentação como gargalo (`web-platform.md:240-241`).

## 9. Áudio (W4)

- O `AudioContext` é criado ou retomado no clique do botão "Play", porque contexto criado sem gesto
  nasce suspenso (`web-platform.md:341-344`). `latencyHint: "interactive"` (`web-platform.md:322-324`).
- Bloco de 128 amostras dá 2,67 ms a 48 kHz (`web-platform.md:369`); `renderSizeHint` existe desde o
  Chrome 153 e o W4 mede blocos menores (`web-platform.md:329-334`).
- Latência: o W4 registra `baseLatency` e `outputLatency` (`web-platform.md:319-321`), sabendo que o
  `outputLatency` já subestimou a latência real em medição de terceiros (`web-platform.md:380-382`).
- Contador de falhas de áudio (JOG-05, `docs/PRODUCT.md:79`): o worklet compara o avanço de
  `currentFrame` com o esperado a cada bloco [dedução; método a validar no W4].

## 10. Servidor local (`web/server/`, W1)

- `node:http` embutido, sem pacote (`docs/KICKOFF.md:288-290`). Só `GET` e `HEAD`; qualquer outro
  método responde 405. Não existe rota de envio (`web-platform.md:615-617`).
- Raízes servidas no W1: `web/public/` (HTML e CSS), `dist/` (JavaScript gerado pelo `tsc`,
  `docs/DECISIONS.md:708-712`) e `content/` (JSON). Caminho fora dessas raízes é recusado [dedução].
- Tipo de conteúdo: `.js` com `text/javascript`; sem isso o navegador recusa o módulo
  ([MDN, JavaScript modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules),
  acesso 2026-10-12).
- Cabeçalhos (D-S1, decidido na ADR-0024, `docs/DECISIONS.md:757`):
  `Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self';
  connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  mais `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` e `Cache-Control: no-store`.
  `connect-src` controla `fetch()`, `fetchLater()`, `XMLHttpRequest`, `WebSocket`, `EventSource`,
  `sendBeacon()` e o atributo `ping`
  ([MDN, connect-src](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src),
  acesso 2026-10-12). Sem `'wasm-unsafe-eval'`, porque não há WebAssembly (`web-platform.md:611-614`).
  Qual diretiva a CSP aplica ao módulo do AudioWorklet [não verificado]; o W4 confere no DevTools.
- Isolamento (D-S2, decidido na ADR-0024, `docs/DECISIONS.md:758-760`): enviar `Cross-Origin-Opener-Policy: same-origin` e
  `Cross-Origin-Embedder-Policy: require-corp` desde o W1. Com tudo na mesma origem, não deve quebrar
  nada [dedução]; protege contra ataques do tipo Spectre e deixa aberta a opção de `SharedArrayBuffer`
  para o áudio (`web-platform.md:134-138`, `:618-619`). Também melhora a resolução do `performance.now()`
  de 100 µs para 5 µs ([MDN, performance.now](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now),
  acesso 2026-10-12), o que não é necessário para medir quadros de 16,7 ms [dedução].
- Endereço: dentro do container do Playwright, `127.0.0.1` (seção 11.2); no container do Node, para o
  Chrome do Mac, a porta publicada só no loopback do Mac (seção 11.3). `http://localhost` e
  `127.0.0.0/8` são contexto seguro, então AudioWorklet, SubtleCrypto e OPFS funcionam
  ([MDN, Secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts),
  acesso 2026-10-12).

## 11. Testes e aceite

### 11.1 Mapa

| Tipo | Onde roda | Arquivos | Dono | O que prova |
|------|-----------|----------|------|-------------|
| Unitário | container do Node, `node --test` | `*.test.ts` ao lado do código (`docs/DECISIONS.md:713-715`) | quem implementa | Renderizador (cena sintética para hash do framebuffer), descompressores (vetores da D3 b), identificação (cabeçalhos sintéticos), mapa de teclas, relógio (sequência de tempos para número de passos), servidor (405, caminho fora da raiz, cabeçalhos) |
| Navegador | container do Playwright (`compose.yaml:39-61`) | `web/**/*.spec.ts` (ADR-0019 versão 2, A5, `docs/DECISIONS.md:741-742`) | Engenheiro de Plataforma Web | Página abre (W1), carregador e privacidade (W2), pixels do canvas (W3), teclado e áudio offline (W4) |
| Aceite | container do Node ou do Playwright | `tests/` (`docs/DECISIONS.md:686`) | Engenheiro de Verificacao | Critérios dos marcos e replays |
| Manual e quadros por segundo | Chrome do Mac | roteiro e relatório em `docs/platform/` | Engenheiro de Plataforma Web, com o Rodolfo | JOG-01 (parte manual), JOG-04, JOG-06, JOG-08, JOG-11 |

Os testes unitários e os de navegador fazem parte do comando único: um script do host que roda as
checagens no container do Node e os `*.spec.ts` no container do Playwright, e só passa se os dois
passarem; o hook de commit e o CI chamam o mesmo script (ADR-0024, `docs/DECISIONS.md:762-765`). Plano
detalhado dos testes do W1, W2 e W3 em `docs/platform/TEST_PLAN.md`.

### 11.2 Como roda o teste de navegador no container do Playwright

1. No container do Node, o `tsc` gera `dist/` (`docs/DECISIONS.md:708-712`).
2. O serviço `browser` do Compose usa a imagem oficial do Playwright 1.63.0 e roda sem rede
   (`compose.yaml:41`, `:45-46`). `network_mode: none` desliga toda a rede do container
   ([Docker, services](https://docs.docker.com/reference/compose-file/services/#ports), acesso
   2026-10-12) e deixa só o loopback, sem endereço IPv6
   ([Docker, none driver](https://docs.docker.com/engine/network/drivers/none/), acesso 2026-10-12).
   Por isso o navegador não alcança um servidor em outro container, e o nosso servidor sobe dentro do
   próprio container do Playwright, em `127.0.0.1` [dedução].
3. O Playwright sobe o servidor antes dos testes com a opção `webServer` (`command`, `url`, `port`) e
   espera a URL responder ([Playwright, webServer](https://playwright.dev/docs/test-webserver);
   [Playwright, TestConfig](https://playwright.dev/docs/api/class-testconfig), acesso 2026-10-12).
4. Os testes abrem `http://127.0.0.1:<porta>/`, que é contexto seguro (seção 10), com o Chromium da
   própria imagem (`docs/DECISIONS.md:573`).
5. **Arquivos sintéticos, nunca ROM.** O teste gera os bytes em memória (vazio, aleatório com semente
   fixa, cabeçalho sintético válido, cabeçalho alterado, par de cartuchos sintético) e entrega ao
   `<input>` com `setInputFiles` usando objetos `{ name, mimeType, buffer }`, disponível desde a 1.14, e
   ao arrastar e soltar com `locator.drop`, que aceita arquivos em memória
   ([Playwright, Locator](https://playwright.dev/docs/api/class-locator), acesso 2026-10-12). Nenhum
   binário de teste é versionado, o que evita as regras de cabeçalho de ROM, mídia e binário grande da
   checagem de propriedade intelectual (`tools/ip-check/rules.ts:68-125`, `:163-175`, arquivo ainda
   fora do git, em construção pelo Engenheiro de Verificacao) [dedução].
6. **Privacidade (JOG-01, REG-04, `docs/PRODUCT.md:75`, `:146`):** o teste registra cada requisição com
   `page.on('request')` e roteia o contexto inteiro com `context.route`, com service workers bloqueados
   para que nada escape do registro
   ([Playwright, Network](https://playwright.dev/docs/network), acesso 2026-10-12). Aceite: toda
   requisição é `GET` para `127.0.0.1:<porta>`, sem corpo, e nenhuma URL ou cabeçalho contém o hash ou
   bytes do arquivo. A falta de rede do container é a segunda camada.
7. **Vídeo:** o teste lê os pixels do canvas e compara o hash com o do mesmo quadro sintético
   renderizado no teste de Node [dedução].
8. **Áudio:** `OfflineAudioContext` herda de `BaseAudioContext` e gera o áudio o mais rápido que puder
   num `AudioBuffer`, sem o hardware ([MDN, OfflineAudioContext](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext),
   acesso 2026-10-12); `audioWorklet` é propriedade de `BaseAudioContext`
   ([MDN, BaseAudioContext.audioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/audioWorklet),
   acesso 2026-10-12). O teste renderiza o worklet com o sinal sintético offline e compara o hash das
   amostras; a latência real só se mede no Mac [dedução].
9. **Relógio:** a lógica do passo fixo é testada como função pura no Node. No navegador, o relógio do
   Playwright controla `requestAnimationFrame` e `performance` e avança o tempo com `runFor`
   ([Playwright, Clock](https://playwright.dev/docs/clock), acesso 2026-10-12), o que serve para provar
   a pausa em aba oculta e a ausência de rajada na volta [dedução].
10. O Playwright procura por padrão `**/*.@(spec|test).?(c|m)[jt]s?(x)`
    ([Playwright, TestConfig](https://playwright.dev/docs/api/class-testconfig), acesso 2026-10-12),
    então a configuração limita a `*.spec.ts` para não pegar os testes do `node --test` (A5). Já está
    assim em `playwright.config.ts`, com service workers bloqueados e `webServer` configurado no W1
    para `node web/server/main.ts` em `127.0.0.1:8080`, pelo Engenheiro de Verificacao.

### 11.3 Aceite manual no Chrome do Mac

1. O servidor roda no container do Node com a porta publicada só no loopback do Mac. No Compose, a
   forma `"127.0.0.1:<porta>:<porta>"` liga a porta só ao loopback; sem o IP, o Docker liga a todas as
   interfaces ([Docker, services](https://docs.docker.com/reference/compose-file/services/#ports),
   acesso 2026-10-12). `docker compose run` não cria as portas do serviço sem `--service-ports` ou
   `--publish` ([Docker, compose run](https://docs.docker.com/reference/cli/docker/compose/run/),
   acesso 2026-10-12). O serviço `web` publica `127.0.0.1:8080:8080` no W1 (`compose.yaml`, serviço `web`). Dentro do container, o servidor escuta em todas as interfaces do container, porque a
   porta publicada chega pela interface de rede dele e não pelo loopback [dedução].
2. O Rodolfo abre `http://127.0.0.1:8080/` no Chrome do Mac.
3. A ROM, quando existir, é escolhida no próprio Chrome e lida por File API: não entra no container nem
   passa pelo servidor (`web-platform.md:447-449`). A regra 4 da ADR-0020 (ROM montada só para leitura
   no container, `docs/DECISIONS.md:577-579`) vale para o harness e o emulador, não para o produto
   [dedução].
4. Roteiro: aba Rede do DevTools durante a carga (JOG-01, `docs/PRODUCT.md:75`), teclas do mapa padrão
   (JOG-06, `docs/PRODUCT.md:80`), nitidez em escala inteira e tela cheia (JOG-08, `docs/PRODUCT.md:82`) e
   versão do Chrome no relatório (JOG-11, `docs/PRODUCT.md:85`).

### 11.4 Medição de quadros por segundo (W5) no Chrome do Mac

- Onde: no Chrome do Mac, como manda a ADR-0020 (`docs/DECISIONS.md:573-574`); o navegador do container
  não tem tela nem vsync de verdade [dedução].
- Cena: sintética, em `web/dev/`, exercitando os pontos caros (`web-platform.md:549-556`): dois planos com
  rolagem por linha, muitos sprites e troca de paleta por linha.
- Instrumentação: um modo de medição da página registra, a cada callback do rAF, o intervalo desde o
  anterior, os passos rodados, o tempo do passo, do renderizador e da apresentação, e o tempo perdido
  pelo limite de recuperação (seção 5). Resolução de `performance.now()`: 100 µs sem isolamento e 5 µs
  com ([MDN, performance.now](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now), acesso
  2026-10-12).
- Critério do JOG-04 (`docs/PRODUCT.md:78`): replay de 5 minutos, pelo menos 99% dos quadros no prazo e
  nenhuma sequência de mais de 2 quadros perdidos (limiar proposto pelo produto). Definição que proponho
  para "quadro perdido": passo descartado pelo limite de recuperação, ou callback do rAF que chegou mais
  de 1,5 intervalo do monitor depois do anterior [dedução; decisão da Gerente de Engenharia].
- Confirmação no painel Performance do DevTools (`docs/PRODUCT.md:78`).
- Saída: o resultado bruto é baixado como arquivo pelo próprio navegador (sem rede) e o resumo vai para
  `docs/platform/PERFORMANCE.md` com versão do Chrome, do macOS, taxa do monitor e estado de energia.

## 12. Segurança e privacidade

- Nenhuma rota de envio no servidor; CSP com `connect-src 'self'` (seção 10).
- Nada derivado da ROM vira URL, corpo de requisição, log ou relatório de erro; relatório de erro não
  anexa memória do jogo, tela ou save (`web-platform.md:700-709`).
- Nenhuma dependência buscada em CDN externo; tudo servido pela mesma origem (`web-platform.md:620-621`).
- Sem service worker na fase 1; offline (JOG-15) é da fase 4 [dedução].
- Testes de navegador sem rede (`compose.yaml:45-46`) e com registro de toda requisição (seção 11.2).

## 13. Estrutura de pastas proposta

Nomes em inglês (`docs/BRIEF.md:107-108`); só pastas desta área. Os testes `*.test.ts` e `*.spec.ts`
ficam ao lado do código.

| Pasta | Conteúdo |
|-------|----------|
| `web/public/` | `index.html` e CSS |
| `web/main.ts` | raiz de composição: liga carregador, registros, laço, vídeo, áudio e entrada |
| `web/loop/` | relógio de passo fixo e controle de pausa |
| `web/rom/` | seleção, arrastar e soltar, leitura, hash, montagem do par |
| `web/video/` | canvas, `ImageData`, escala inteira, tela cheia |
| `web/audio/` | `AudioContext`, ponte por `MessagePort`, arquivo do processador do worklet, sinal de teste |
| `web/input/` | teclado para estado de botões, mapa de teclas |
| `web/content/` | carga de `content/registry.json`, validação e import dos módulos |
| `web/storage/` | IndexedDB e OPFS |
| `web/dev/` | cena sintética e modo de medição (W5) |
| `web/server/` | servidor local com `node:http` |
| `src/render/` | renderizador da cena para o framebuffer |
| `src/original/` | identificação, descompressores e leitores de formato (sem os adaptadores) |

## 14. Ajustes à ADR-0019 (aceitos na versão 2)

A ADR admite ajuste proposto pelo Engenheiro de Plataforma Web antes do portão
(`docs/DECISIONS.md:662-663`). Os cinco abaixo foram aceitos como versão 2 da ADR-0019
(`docs/DECISIONS.md:725-742`) e o Engenheiro de Verificacao os implementa no V8, porque mexem na
configuração das checagens (ADR-0021, decisão 2, `docs/DECISIONS.md:609-611`). O texto abaixo é o da
proposta; a redação que vale é a da ADR.

- **A1. Regras 4 e 5 também em `content/`.** Mecânicas, eventos de fase e habilidades do conteúdo novo
  rodam dentro do passo do quadro. Hoje a regra do ponto fixo vale só em `src/core/`
  (`docs/DECISIONS.md:698-701`), então um `*` comum num módulo de conteúdo quebraria o determinismo, e
  com ele o replay da fase nova (EXT-03, `docs/PRODUCT.md:121`) e a suíte do EXT-07 (`docs/PRODUCT.md:125`)
  [dedução]. Proposta: aplicar as regras 4 e 5 a `content/**/*.ts`; o conteúdo usa o ponto fixo pela
  `src/core/api/`.
- **A2. Lugar e dono dos contratos do quadro.** A cena do quadro (6.2), os comandos de som (6.4) e o
  estado dos botões (6.5) precisam estar em `src/core/`, porque renderizador e áudio só importam
  `src/core/` (`docs/DECISIONS.md:689-691`). Proposta: subpasta `src/core/frame/`, com dono "Desenvolvedor
  de Engine, com o Engenheiro de Plataforma Web", e permissão para o Engenheiro de Plataforma Web
  escrever esses contratos no W3 e no W4, antes da onda 3, com revisão da Gerente de Engenharia.
- **A3. Regra 3 com lista explícita de globais.** Proibir `window` não pega chamadas sem prefixo, como
  `requestAnimationFrame()` ou `indexedDB` [dedução]. Proposta: a regra `no-restricted-globals` do ESLint,
  que proíbe globais listados com mensagem própria
  ([ESLint, no-restricted-globals](https://eslint.org/docs/latest/rules/no-restricted-globals), acesso
  2026-10-12), com a lista da ADR mais `self`, `globalThis`, `crypto`, `indexedDB`, `localStorage`,
  `XMLHttpRequest`, `WebSocket`, `Worker`, `requestAnimationFrame`, `AudioContext`, `ImageData` e
  `console`. Reforço possível: um projeto do `tsc` para `src/` e `content/` sem as definições de
  navegador; o `lib` padrão do TypeScript inclui tipos de ambiente de navegador, como `document`, e pode
  ser trocado quando o programa não roda no navegador
  ([TSConfig, lib](https://www.typescriptlang.org/tsconfig/#lib), acesso 2026-10-12).
- **A4. Exceção da regra 2 para testes.** "Importam só caminho relativo" (`docs/DECISIONS.md:694-695`)
  barraria `node:test` e `node:assert` nos `*.test.ts` e `@playwright/test` nos `*.spec.ts`. Proposta:
  testes podem importar `node:*` e, só nos `*.spec.ts`, `@playwright/test`.
- **A5. Sufixos dos testes.** `*.test.ts` para `node --test` no container do Node e `*.spec.ts` para o
  Playwright no container do navegador, com a configuração do Playwright limitada a `*.spec.ts`
  (seção 11.2, item 10). Completa a regra 7 (`docs/DECISIONS.md:713-715`).

## 15. Decisões, pendências e perguntas

| Id | Escolha | Situação |
|----|---------|----------|
| D-L1 | Passo fixo de 59,9227 Hz sem interpolação | decidido, ADR-0024 (`docs/DECISIONS.md:753-754`) |
| D-L2 | Relógio só na casca; harness chama o passo direto | decidido, ADR-0024 (`docs/DECISIONS.md:755`) |
| D-L3 | Sem controle dinâmico de taxa do áudio na fase 1 | decidido, ADR-0024 (`docs/DECISIONS.md:756`) |
| D-S1 | CSP da seção 10 | decidido, ADR-0024 (`docs/DECISIONS.md:757`) |
| D-S2 | COOP e COEP desde o W1 | decidido, ADR-0024 (`docs/DECISIONS.md:758-760`) |
| D-T1 | Thread principal na fase 1; worker só se o W5 medir | decidido, ADR-0024 (`docs/DECISIONS.md:761`) |
| Comando único | Script do host que roda as checagens no container do Node e os `*.spec.ts` no do Playwright; hook e CI chamam o mesmo script; nenhum container recebe o socket do Docker | decidido, ADR-0024 (`docs/DECISIONS.md:762-765`) |

Pendências com colegas (nada editado por mim):

1. **Engenheiro de Verificacao** (pedidos e respostas por `maestri`, 2026-10-12): (a) porta só em
   `127.0.0.1:8080` aceita, criada no W1; (b) `*.spec.ts` e service workers bloqueados já no
   `playwright.config.ts`, e o `webServer` entra quando eu passar o comando do W1; (d) ordem dos bits
   adotada (seção 6.5). Os ajustes A1 a A5 ele recebe da Gerente de Engenharia.
2. **Analista de Disassembly:** D3 (a) pronta para a revisão de quem implementa
   (`docs/specs/rom/identification.md` e `combined-map.md`); D3 (b) ainda não começou. Plano dos testes
   em `docs/platform/TEST_PLAN.md`.

Perguntas em aberto:

1. Qual diretiva da CSP o Chrome aplica ao módulo do AudioWorklet? Conferir no W4.
2. Como contar falha de áudio de forma confiável (seção 9)? Conferir no W4.
3. A definição de "quadro perdido" da seção 11.4 serve para o JOG-04?
4. O monitor do Mac de referência roda a quantos Hz? Registrar no W5 (afeta D-L1).
5. Nome do conteúdo novo com acentos (D-P7, pendente do Rodolfo, `docs/PRODUCT.md:212`): a seleção de
   fase e de personagem é HTML, desenhada com a fonte do sistema, que cobre acentos [dedução]. Texto
   desenhado dentro do canvas com fonte de pixel própria (por exemplo, cartão de título) só cobre os
   caracteres que a fonte tiver; até haver essa fonte, o caractere que faltar vira um símbolo de
   substituição e o validador avisa. Detalhe em `docs/platform/CONTENT_SCHEMAS.md`, seção 11.

## Histórico

| Data | Versão | Mudança |
|------|--------|---------|
| 2026-10-12 | 0.1 | Primeiro rascunho, antes do portão (Engenheiro de Plataforma Web) |
| 2026-10-17 | 0.2 | Decidido: tudo aponta a ADR-0024 e a ADR-0019 versão 2; comando único com os dois containers; limites de sprite por tipo de conteúdo (Q7); 512 cores (Q3); ordem dos bits adotada pelo Engenheiro de Verificacao; porta 8080 no loopback aceita |
| 2026-10-17 | 0.3 | Portão H aberto; servidor e página W1, comandos locais e limites documentados em W1.md |

## 17. W1 implementado (2026-10-17)

Servidor em `web/server/main.ts` e `web/server/server.ts`, página em `web/public/`, módulo de
inicialização em `web/main.ts`. O passo a passo Docker, URL `http://127.0.0.1:8080/`, rotas permitidas,
limitações e comandos de verificação estão em [W1.md](W1.md). No W1 a página não carregava ROM nem rodava
jogo. W2 foi acrescentado depois, conforme a seção 18; W3 a W5 permanecem como plano.

A seção 11.3 descreve o plano geral do produto; no W1 o serviço `web` já publica a porta apenas no
loopback do Mac (`compose.yaml`, serviço `web`) e não oferece entrada de arquivo.
O `webServer` do Playwright já inicia `node web/server/main.ts`, com `reuseExistingServer: false`,
e o comando único gera o JavaScript antes do navegador (`playwright.config.ts`, `tools/check/run.ts`).

## 18. W2: leitura e identificação local (2026-10-17)

A página agora oferece escolha e arrastar de arquivos, valida tamanho antes da leitura e compara os
hashes documentados de cada metade. Contratos puros em `src/original/rom.ts`; FileReader e SubtleCrypto
em `web/rom/load.ts`; sessão privada e cancelamento em `web/main.ts`. A imagem aceita permanece só na
memória da aba. Não existe endpoint de envio ou persistência da ROM. O guia [W2.md](W2.md) registra
formas aceitas, normalização, concorrência, testes sintéticos e limite do aceite manual.
