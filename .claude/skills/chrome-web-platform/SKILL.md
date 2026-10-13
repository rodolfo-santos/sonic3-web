---
name: chrome-web-platform
description: Plataforma web do Chrome para o projeto Sonic 3 em TypeScript puro, a partir de docs/research/web-platform.md. Cobre laço de quadro com relógio próprio de 59,92 Hz versus requestAnimationFrame em monitores de 60, 120 e 144 Hz, pausa em aba oculta, Canvas 2D e WebGL2 com escala inteira nítida, AudioWorklet (bloco de 128 amostras, política de autoplay, reamostragem do YM2612, sintetizador dentro do worklet sem SharedArrayBuffer), teclado com KeyboardEvent.code e Gamepad, arquivo local da ROM (input, arrastar e soltar, File System Access, hash com SubtleCrypto), IndexedDB e OPFS para saves, isolamento de origem (COOP e COEP), contexto seguro em localhost, CSP e a garantia de que nada da ROM sai do navegador. Use sempre que for mexer na casca web, laço principal, canvas, áudio, entrada, carregador de ROM, saves, servidor local ou testes no Chrome, inclusive para investigar jogo rápido demais, som que não toca ou tela borrada.
---

# Plataforma web (Chrome) para a engine em TypeScript

Fonte: `docs/research/web-platform.md` (dono: Pesquisador Tecnico Mega Drive; acessos de
2026-10-12; versões do Chrome tiradas do browser-compat-data do MDN, `web-platform.md:11-16`). Esta
skill resume o que vale para o caminho C e aponta o trecho; leia o trecho antes de decidir.

## Contexto fixo

- Ambiente de referência: este Mac com Chrome, jogando por teclado (`docs/BRIEF.md:63`;
  `docs/PRODUCT.md:242-254`).
- TypeScript puro, sem empacotador: o `tsc` gera módulos JavaScript em `dist/` e um servidor local
  nosso, de poucas linhas, usa o `node:http` (`docs/KICKOFF.md:286-297`; `docs/DECISIONS.md:705-712`).
  Nada fora do Anexo A se instala (`docs/KICKOFF.md:261-314`).
- **Tudo em container (ADR-0020):** o servidor local (`web/server/`) e os testes rodam no container do
  Node; os testes no navegador rodam no container do Playwright, com o navegador da própria imagem. O
  Chrome do Mac fica para o aceite manual e para a medição de quadros por segundo
  (`docs/DECISIONS.md:573-574`). A página aberta no Chrome do Mac a partir de `http://localhost`
  continua em contexto seguro (seção "Isolamento, contexto seguro e CSP").
- **Portão "harness verde" (ADR-0021):** antes de a Gerente de Engenharia abrir o portão, este papel
  só escreve `docs/platform/ARCHITECTURE.md` e contribui para a ADR-0019; código da casca, do
  carregador, do renderizador ou do áudio só depois (`docs/KICKOFF.md:381-385`).
- **Áreas da ADR-0019** (`docs/DECISIONS.md:675-686`): `web/` é a casca e a raiz de composição, a única
  área com API do navegador (`window`, `document`, `navigator`, `fetch`, `performance`, timers),
  proibida em `src/` e `content/` pelo linter (`docs/DECISIONS.md:696-697`); o renderizador próprio fica
  em `src/render/` e desenha num framebuffer em typed array; os leitores do conteúdo original ficam em
  `src/original/`. O produto não importa pacote npm, só caminho relativo (`docs/DECISIONS.md:694-695`).
- **Donos:** `web/` e `docs/platform/` são do Engenheiro de Plataforma Web; `package.json`, lockfile,
  Docker e a configuração de TypeScript, ESLint e dependency-cruiser são do Engenheiro de Verificacao,
  a quem se pede mudança (ADR-0021, decisão 2; `docs/KICKOFF.md:88-89`).

## Mapa do documento

| Tema | Linhas de `web-platform.md` |
|------|-----------------------------|
| Threads e isolamento entre origens (SharedArrayBuffer, COOP, COEP) | 126-194 |
| Vídeo (Canvas 2D, escala, WebGL2, WebGPU, OffscreenCanvas) | 198-244 |
| Ritmo de quadro (taxas, requestAnimationFrame, aba em segundo plano) | 248-307 |
| Áudio (AudioWorklet, autoplay, taxa do YM2612, padrões, latência) | 311-399 |
| Entrada (Gamepad, teclado, tela cheia) | 403-441 |
| Arquivo local da ROM | 445-483 |
| Persistência e offline | 487-528 |
| Desempenho e orçamento por quadro | 532-605 |
| Segurança e privacidade | 609-631 |
| Implicações para o caminho C | 663-677 |
| Nada derivado da ROM sai do navegador | 698-709 |
| Perguntas em aberto | 723-753 |

## Decisões práticas por tema

### Laço de quadro

- O `requestAnimationFrame` segue a taxa do monitor; travar o jogo nele repete um quadro a cada
  cerca de 13 s em 60 Hz e dá cadência irregular em 144 Hz (`web-platform.md:267-275`, contas
  `[dedução]` do documento).
- Use relógio próprio de lógica a 59,92 Hz com acumulador de tempo e apresente o último quadro
  pronto; interpolar posições é mais suave e menos fiel quadro a quadro (`web-platform.md:280-282`,
  `:304-305`). A escolha entre os dois é decisão registrada, não do implementador sozinho.
- A lógica avança um quadro por passo e nunca lê tempo real (skill `fixed-point-physics-ts`).
- Pause o jogo quando `visibilitychange` indicar `hidden`: abas ocultas têm o rAF pausado e timers
  estrangulados (`web-platform.md:286-294`).
- Orçamento: 16,69 ms por quadro NTSC, dividido com layout, eventos e coleta de lixo
  (`web-platform.md:590-592`).

### Vídeo

- Canvas 2D com `ImageData` basta para 320 x 224 `[dedução do documento]`; contexto com
  `{ alpha: false }`, escala por CSS e `image-rendering: pixelated` (`web-platform.md:200-207`). A
  entrega W3 pede escala inteira (`docs/KICKOFF.md:223`).
- WebGL2 como base e WebGPU como melhoria opcional (`web-platform.md:240-241`).
- O renderizador trabalha com camadas, sprites, paletas e rolagem do nosso motor; emular
  registradores, VRAM ou DMA do VDP é proibido (ADR-0014, `docs/DECISIONS.md:375-376`). Cores pela
  rampa medida, não linear (`docs/research/hardware.md:202`).

### Áudio

- AudioWorklet roda na thread de áudio em blocos de 128 amostras e exige contexto seguro
  (`web-platform.md:315-318`); o Chrome 153 trouxe `renderSizeHint` (`web-platform.md:329-334`).
- `AudioContext` criado antes de um gesto do usuário nasce suspenso: a tela inicial precisa de um
  botão que crie ou retome o contexto (`web-platform.md:341-344`).
- Não existe `AudioContext` em Web Worker (`web-platform.md:335-337`).
- O YM2612 amostra a cerca de 53.267 Hz no NTSC; opções: sintetizar nessa taxa e reamostrar, criar o
  contexto com essa taxa, ou sintetizar direto a 48 kHz (`web-platform.md:348-356`).
- Para o caminho C, o padrão sem SharedArrayBuffer é o sintetizador dentro do próprio AudioWorklet,
  recebendo comandos por `MessagePort` (`web-platform.md:366-368`, `:395-396`).
- Latência medida: `web-platform.md:371-383`.

### Entrada (teclado primeiro)

- Use `KeyboardEvent.code`: representa a tecla física, não muda com o layout do teclado, e o MDN o
  indica para jogos que simulam um controle no teclado; jogos reais acompanham `keydown` e `keyup`
  em vez de depender da repetição da tecla
  ([MDN, KeyboardEvent.code](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code),
  acesso 2026-10-12).
- Leia a entrada uma vez por quadro de lógica, o mais tarde possível antes de rodar o quadro, e
  traduza para o estado do controle de 3 ou 6 botões (`web-platform.md:438-441`;
  `docs/research/hardware.md:398`).
- Gamepad é por polling a cada quadro (`web-platform.md:409-411`). Keyboard Lock só vale em tela
  cheia iniciada por script e pede permissão desde o Chrome 130 (`web-platform.md:428-430`).

### ROM do usuário

- `<input type="file">` e arrastar e soltar dão o mesmo `File`, e nada vai a servidor a menos que o
  código envie (`web-platform.md:447-450`). File System Access permite reabrir sem novo upload
  (`web-platform.md:451-459`).
- `SubtleCrypto.digest` faz SHA-1 e SHA-256, sem MD5 nem CRC32, só em contexto seguro
  (`web-platform.md:460-464`). Hashes e campos de identificação: skill `sonic3-data-formats`.
- Aceite as duas formas de cópia: dois arquivos de cartucho ou imagem combinada (ADR-0018, regra 7,
  `docs/DECISIONS.md:534-536`).
- Critério do W2: testado com arquivos sintéticos, e um teste no navegador prova que nenhuma
  requisição leva bytes do arquivo nem vai a terceiros (`docs/KICKOFF.md:219-222`); o teste roda no
  container do Playwright (`docs/KICKOFF.md:384-385`). ROM real nunca
  entra em teste versionado.

### Saves e cache

- IndexedDB e OPFS (acesso síncrono só em worker); cota de até 60% do disco por origem;
  `persist()` decidido por heurística, sem prompt; despejo apaga a origem inteira
  (`web-platform.md:489-506`).
- Save como registro em IndexedDB ou OPFS, com exportar e importar arquivo
  (`web-platform.md:512-514`).

### Isolamento, contexto seguro e CSP

- `SharedArrayBuffer` exige página com COOP `same-origin` e COEP (`web-platform.md:130-138`). O
  padrão do caminho C evita threads e, com isso, esses cabeçalhos (`web-platform.md:191-192`).
- `http://localhost` conta como contexto seguro, então AudioWorklet, SubtleCrypto e OPFS funcionam
  no servidor local; confira com `window.isSecureContext`
  ([MDN, Secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts),
  acesso 2026-10-12).
- CSP restritiva (`connect-src 'self'` ou `'none'`), nenhum endpoint de upload, nenhuma dependência
  buscada em CDN externo (`web-platform.md:615-621`).
- Dado derivado da ROM nunca vira URL nem `fetch` de saída; telemetria e relatório de erro não
  anexam memória do jogo, tela ou save (`web-platform.md:700-709`).
