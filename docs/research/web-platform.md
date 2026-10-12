# Plataforma web: o que o Chrome oferece para rodar Sonic 3 no navegador

Dono: Pesquisador Tecnico Mega Drive. Rodada 1 (discovery). Última revisão: 2026-10-12.

Escopo: o que a plataforma web (Chrome) oferece e exige para os caminhos B (port de engine
existente), C (reimplementação própria) e D (decompilação para C legível e compilação para
WASM). O caminho A (emulação) foi descartado pelo Rodolfo em 2026-10-12: o projeto não é um
emulador ([BRIEF.md](../BRIEF.md), seção "Caminhos candidatos"). Emuladores aparecem aqui só
como fonte de dados de hardware ou como referência de custo e de testes.

Convenção de evidência: cada fato vem seguido de [fonte](url) e da data de acesso.
"[dedução]" marca inferência minha. "[fonte antiga: AAAA-MM]" marca fonte com mais de 12
meses (anterior a 2025-10). "[data da fonte desconhecida]" marca página sem data visível.
"[terceiros]" marca blog, fórum, agregador ou vídeo. "[não verificado]" marca o que não
consegui confirmar. Versões de Chrome tiradas do browser-compat-data do MDN (BCD) citam o
arquivo JSON no commit `85c50b0` do repositório `mdn/browser-compat-data`, de 2026-10-12.

## Sumário

- O Chrome atual tem o que uma engine ou um port em WebAssembly precisa: WASM com SIMD
  (Chrome 91), threads (74), tail calls (112), exceções com exnref (137) e JSPI (137)
  [features.json](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json#L278-L313) (acesso 2026-10-12).
  Uma engine em TypeScript puro nem precisa de WASM [dedução].
- Threads em WASM exigem `SharedArrayBuffer`, que só existe em página "cross-origin isolated":
  cabeçalhos COOP `same-origin` + COEP `require-corp` ou `credentialless`, ou o novo
  `Document-Isolation-Policy` (Chrome 137, só desktop). GitHub Pages não permite definir esses
  cabeçalhos; Cloudflare Pages permite (seção 2). Um jogo do porte do Sonic 3 pode rodar sem
  threads; elas entram se o port usar pthreads ou se o áudio usar ring buffer em memória
  compartilhada [dedução].
- Vídeo: Canvas 2D basta para 320x224 [dedução]; WebGL2 (Chrome 56) é universal; WebGPU
  (Chrome 113 em Windows, macOS e ChromeOS; 121 no Android; 144 no Linux com Intel Gen12+)
  ainda não cobre todo hardware Linux e Android.
- O Mega Drive roda a ~59,92 Hz (NTSC) e ~49,70 Hz (PAL); o `requestAnimationFrame` segue a
  taxa do monitor (60, 120, 144 Hz). Atrelar a lógica ao rAF acelera ou engasga o jogo; é
  preciso relógio próprio de lógica a 59,92 Hz [dedução].
- Áudio: AudioWorklet (Chrome 66) processa blocos de 128 amostras; o Chrome 153 (stable em
  2026-09-08) adicionou `renderSizeHint` para mudar esse tamanho. A música original é FM
  (YM2612, ~53,3 kHz) mais PSG; uma engine própria precisa sintetizar isso e reamostrar para
  44,1 ou 48 kHz.
- Desempenho: não há medição publicada de engine reimplementada ou de decomp de Sonic em WASM
  no Chrome que eu tenha achado. Como teto pessimista, um core autodeclarado de Mega Drive em
  WASM (mdcore, 2026-10) diz emular o console inteiro a ~1.500 quadros/s em Node; rodar só a
  lógica do jogo custa menos que emular o hardware [dedução]. Estudo de referência WASM vs
  nativo (USENIX ATC 2019): 45% a 55% mais lento em média.
- ROM do usuário: `<input type=file>` e arrastar e soltar funcionam em qualquer navegador;
  File System Access (Chrome 86 desktop) permite reabrir o arquivo sem novo upload; hash com
  `SubtleCrypto.digest` só oferece SHA-1/256/384/512 (sem MD5 nem CRC32).
- Saves, ROM e recursos extraídos ficam locais: IndexedDB e OPFS (sync access handle no
  Chrome 102, em worker); cota de até 60% do disco por origem no Chromium;
  `navigator.storage.persist()` é decidido por heurística, sem prompt.
- Conteúdo novo do Rodolfo (fases, personagens) pode ser servido junto do app por `fetch` e
  Cache API e combinado em memória com o que for extraído da ROM; nada derivado da ROM
  precisa sair do navegador (seção "Implicações por caminho (B, C e D)").

---

## 1. WebAssembly

### O que existe no Chrome

| Recurso | Chrome (desktop) | O que muda para engine ou port | Fonte |
|---|---|---|---|
| WASM MVP (API `WebAssembly`) | 57 | Base para engine em C, C++ ou Rust | [BCD webassembly/api.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/webassembly/api.json) (acesso 2026-10-12) |
| `compileStreaming` / `instantiateStreaming` | 60 | Compila enquanto baixa; reduz tempo de carga | idem |
| Threads e atomics | 74 | Permite pthreads (Emscripten) e memória compartilhada; exige isolamento (seção 2) | [features.json L313](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json#L313) (acesso 2026-10-12) |
| Bulk memory | 75 | `memory.copy`/`memory.fill` rápidos (copiar tiles, limpar buffers) | [features.json L278](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json#L278) (acesso 2026-10-12) |
| SIMD 128 bits | 91 | Composição de camadas, mixagem de áudio, conversão de paleta | [features.json L307](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json#L307) e [v8.dev/features/simd](https://v8.dev/features/simd) (acesso 2026-10-12) [fonte antiga: 2022-11] |
| Exceções (legado) | 95 | C++ com exceções sem custo de emulação em JS | [features.json L289](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json#L289) (acesso 2026-10-12) |
| Tail calls | 112 | `return_call` ajuda máquinas de estado e laços de despacho | [features.json L312](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json#L312) e [v8.dev/blog/wasm-tail-call](https://v8.dev/blog/wasm-tail-call) (acesso 2026-10-12) [fonte antiga: 2023-04] |
| Relaxed SIMD | 114 | Variantes mais rápidas e menos determinísticas | [features.json L304](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json#L304) (acesso 2026-10-12) |
| GC | 119 | Útil para linguagens gerenciadas (Kotlin, Dart); irrelevante para C/Rust | [features.json L291](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json#L291) (acesso 2026-10-12) |
| Multi-memory | 120 | Separar memórias (ex.: estado do jogo e heap) | [features.json L299](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json#L299) (acesso 2026-10-12) |
| Memory64 | 133 | Mais de 4 GB; desnecessário aqui [dedução] | [features.json L298](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json#L298) (acesso 2026-10-12) |
| Exceções com exnref | 137 | Versão final da proposta | [features.json L288](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json#L288) (acesso 2026-10-12) |
| JSPI (JS Promise Integration) | 137 (desktop); Android não listado no BCD | Código síncrono (C) pode esperar APIs assíncronas sem Asyncify | [features.json L296](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json#L296), [BCD webassembly/api.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/webassembly/api.json) (`promising`: Chrome 137, Chrome Android `false`) e [v8.dev/blog/jspi](https://v8.dev/blog/jspi) (acesso 2026-10-12) [fonte antiga: 2024-07] |

O arquivo `features.json` é a fonte de dados da página oficial de status de recursos do
WebAssembly; o commit citado é de 2026-09-29 [features.json](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json) (acesso 2026-10-12).

### Compilação no V8

- O V8 compila funções WASM primeiro com o Liftoff (compilador de uma passada, rápido e pouco
  otimizado) e recompila em segundo plano com o TurboFan as funções "quentes"; não há troca no
  meio de uma chamada em execução (sem OSR); o código do TurboFan é guardado em cache quando o
  módulo é carregado por `compileStreaming` [v8.dev/docs/wasm-compilation-pipeline](https://v8.dev/docs/wasm-compilation-pipeline) (acesso 2026-10-12) [data da fonte desconhecida].
- Consequência [dedução]: os primeiros segundos de jogo podem ser mais lentos até as funções
  quentes serem promovidas; uma função de "rodar um quadro" chamada a cada quadro é promovida
  normalmente, pois a troca vale a partir da chamada seguinte.

### Sem JIT nativo dentro do WASM

- O WebAssembly não tem instrução para gerar código em tempo de execução; quem precisa de JIT
  gera um módulo inteiro pela API JavaScript. A proposta "JIT Interface" (`func.new`) existe,
  mas não aparece como suportada no Chrome
  [jit-interface Explainer](https://github.com/WebAssembly/jit-interface/blob/main/proposals/jit-interface/Explainer.md) (acesso 2026-10-12) [data da fonte desconhecida];
  `jitInterface` não aparece no bloco do Chrome do [features.json](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json#L268-L330) (acesso 2026-10-12).
- Impacto [dedução]: irrelevante para B, C e D como definidos no brief (todo o código é
  compilado antes de publicar). Só pesaria se alguém tentasse traduzir o 68000 em tempo de
  execução, o que seria emulação.

### Asyncify e o laço principal

- Navegadores usam multitarefa cooperativa: um laço infinito nativo congela a página; o
  Emscripten pede que cada iteração vire um callback (`emscripten_request_animation_frame_loop`,
  `emscripten_set_main_loop`), ou que se use Asyncify, que traz custo de tamanho e velocidade
  [Emscripten runtime environment](https://emscripten.org/docs/porting/emscripten-runtime-environment.html) (acesso 2026-10-12) [data da fonte desconhecida].
- O Asyncify pode deixar o WASM "muito maior" e custa "algo como 50%" de velocidade; o modo
  JSPI (`-sJSPI`) mantém o tamanho [Emscripten Asyncify](https://emscripten.org/docs/porting/asyncify.html) (acesso 2026-10-12) [data da fonte desconhecida].

### Fontes primárias
[features.json do site WebAssembly](https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json),
[BCD webassembly/api.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/webassembly/api.json),
[V8 pipeline](https://v8.dev/docs/wasm-compilation-pipeline),
[Emscripten Asyncify](https://emscripten.org/docs/porting/asyncify.html) (acesso 2026-10-12).

### Impacto por caminho
- B (port de engine): fácil se a engine for C/C++ com laço principal adaptável a um callback
  por quadro; difícil se depender de laço bloqueante (reestruturar, ou Asyncify/JSPI) [dedução].
- C (reimplementação): TypeScript puro dispensa WASM; Rust para WASM usa os mesmos recursos
  e ganha com SIMD na composição de camadas [dedução].
- D (decompilação): C legível compila com Emscripten como qualquer código C; o laço principal
  do jogo original (esperar o V-blank) precisa virar um callback por quadro [dedução].

---

## 2. Threads e isolamento entre origens

### Requisitos

- Memória compartilhada exige contexto seguro e página "cross-origin isolated"; sem isso o
  construtor `SharedArrayBuffer` fica oculto; `Atomics` existe sempre; um
  `WebAssembly.Memory` criado com `shared: true` tem `SharedArrayBuffer` por baixo e herda as
  mesmas exigências [MDN SharedArrayBuffer](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer) (acesso 2026-10-12).
- Cabeçalhos no documento principal: `Cross-Origin-Opener-Policy: same-origin` e
  `Cross-Origin-Embedder-Policy: require-corp`; recursos de outra origem precisam de CORP ou
  CORS; workers precisam vir da mesma origem; o modo COEP `credentialless` (Chrome 96) carrega
  recursos sem CORP removendo credenciais; no Chrome desktop o SAB exige isolamento desde a
  versão 92 [web.dev coop-coep](https://web.dev/articles/coop-coep) (acesso 2026-10-12) [fonte antiga: 2022-06].
- Linha do tempo: SAB desativado em 2018 (Spectre), voltou no desktop no Chrome 68, no
  Android no Chrome 88 só com isolamento, e o desktop passou a exigir isolamento no Chrome 92;
  houve origin trial de exceção prorrogado até o Chrome 124
  [Chrome: enabling SharedArrayBuffer](https://developer.chrome.com/blog/enabling-shared-array-buffer) (acesso 2026-10-12) [fonte antiga: 2024-01].
  Divergência: o BCD registra `SharedArrayBuffer` no Chrome Android a partir da 89
  [BCD SharedArrayBuffer.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/javascript/builtins/SharedArrayBuffer.json) (acesso 2026-10-12).
- Versões no BCD: `crossOriginIsolated` Chrome 87; COOP e COEP Chrome 83; COEP
  `credentialless` Chrome 96; `Atomics.waitAsync` Chrome 90
  [BCD crossOriginIsolated](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/_globals/crossOriginIsolated.json),
  [BCD COEP](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/http/headers/Cross-Origin-Embedder-Policy.json),
  [BCD COOP](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/http/headers/Cross-Origin-Opener-Policy.json),
  [BCD Atomics](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/javascript/builtins/Atomics.json) (acesso 2026-10-12).
- Alternativa nova: o cabeçalho `Document-Isolation-Policy` (modos `isolate-and-require-corp`
  e `isolate-and-credentialless`) dá `crossOriginIsolated` por documento, sem exigir COEP dos
  iframes; saiu no Chrome 137, só desktop, com Android previsto para depois
  [Chrome: Document Isolation Policy](https://developer.chrome.com/blog/document-isolation-policy) (acesso 2026-10-12) [fonte antiga: 2025-05].
  O BCD ainda não tem entrada para esse cabeçalho (consulta ao arquivo
  `http/headers/Document-Isolation-Policy.json` falhou em 2026-10-12).

### Emscripten pthreads

- Emscripten implementa pthreads sobre `SharedArrayBuffer`; código com pthreads não funciona
  em produção sem COOP/COEP [pthreads.rst L7-L9](https://github.com/emscripten-core/emscripten/blob/aad5488173817e815ae1eca4805aa6b9c609d09b/site/source/docs/porting/pthreads.rst#L7-L9) (acesso 2026-10-12).
- `Atomics.wait` não funciona na thread principal; chamadas bloqueantes viram espera ativa e
  podem travar a aba; `-sPROXY_TO_PTHREAD` roda o `main()` numa pthread; é preciso um build
  com threads e outro sem; `-sPTHREAD_POOL_SIZE` pré-cria workers
  [Emscripten pthreads](https://emscripten.org/docs/porting/pthreads.html) (acesso 2026-10-12).
- Divergência dentro da própria documentação: a linha 181 ainda diz que pthreads "só funciona
  no Firefox Nightly", texto desatualizado frente à linha 7 e ao suporte atual
  [pthreads.rst L181](https://github.com/emscripten-core/emscripten/blob/aad5488173817e815ae1eca4805aa6b9c609d09b/site/source/docs/porting/pthreads.rst#L181) (acesso 2026-10-12).

### Hospedagem estática

- GitHub Pages não permite definir COOP/COEP; pedido aberto desde 2022-03, a única resposta
  da equipe (2023-07) diz "sem ETA"; o paliativo `coi-serviceworker` (service worker que injeta
  os cabeçalhos) tem relatos mistos [GitHub community discussion #13309](https://github.com/orgs/community/discussions/13309) (acesso 2026-10-12) [terceiros].
- Cloudflare Pages aceita um arquivo `_headers` com até 100 regras para respostas estáticas
  [Cloudflare Pages headers](https://developers.cloudflare.com/pages/configuration/headers/) (acesso 2026-10-12).
- Exemplo real do requisito: o frontend web do emulador jgenesis exige COOP `same-origin` e
  COEP `require-corp` em toda resposta porque o áudio compartilha memória com o AudioWorklet
  [jgenesis-web README L9, L55-L56](https://github.com/jsgroth/jgenesis/blob/e9a22b0e8de24e4edad5d48530a9f93deaf0e1d8/frontend/jgenesis-web/README.md#L55-L56) (acesso 2026-10-12).
  Citado só como exemplo de plataforma, não como solução.

### Fontes primárias
[MDN SharedArrayBuffer](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer),
[web.dev coop-coep](https://web.dev/articles/coop-coep),
[Emscripten pthreads](https://emscripten.org/docs/porting/pthreads.html),
[Chrome: Document Isolation Policy](https://developer.chrome.com/blog/document-isolation-policy) (acesso 2026-10-12).

### Impacto por caminho
- B: se a engine usar threads (comum em engines C++ com áudio em thread separada), a
  hospedagem precisa enviar COOP/COEP ou DIP, ou a engine precisa de build sem threads [dedução].
- C: dá para evitar threads gerando o áudio dentro do próprio AudioWorklet e rodando a lógica
  na thread principal ou num worker sem memória compartilhada [dedução].
- D: o jogo original é de uma thread só no 68000 (o Z80 cuida do som); o C decompilado pode
  rodar sem pthreads; o áudio decide se precisa de SAB [dedução].

---

## 3. Vídeo

- Canvas 2D com `ImageData`/`putImageData` é suficiente para uma imagem de 320x224 por quadro
  [dedução]. Dicas oficiais: coordenadas inteiras, `{ alpha: false }` no contexto, escalar o
  canvas com CSS em vez de escalar no `drawImage`, camadas em canvases separados
  [MDN Optimizing canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) (acesso 2026-10-12).
- Escala nítida: `image-rendering: pixelated` (Chrome 41) escala por vizinho mais próximo até
  o múltiplo inteiro mais próximo e suaviza o resto, evitando pixels de tamanhos desiguais em
  escala não inteira [MDN image-rendering](https://developer.mozilla.org/en-US/docs/Web/CSS/image-rendering) (acesso 2026-10-12),
  [BCD image-rendering.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/css/properties/image-rendering.json) (acesso 2026-10-12).
- WebGL: WebGL 1 no Chrome 9 (Android 25); WebGL2 no Chrome 56 (Android 58)
  [BCD WebGLRenderingContext](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/WebGLRenderingContext.json),
  [BCD WebGL2RenderingContext](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/WebGL2RenderingContext.json) (acesso 2026-10-12).
  Emscripten traduz o subconjunto de OpenGL ES 2/3 que mapeia direto para WebGL; os modos de
  emulação de ES completo e de GL legado existem, mas são menos eficientes
  [Emscripten OpenGL support](https://emscripten.org/docs/porting/multimedia_and_graphics/OpenGL-support.html) (acesso 2026-10-12) [data da fonte desconhecida].
  Um filtro de CRT ou de escala é um fragment shader sobre a textura do quadro [dedução].
- WebGPU no Chrome: Windows, macOS e ChromeOS desde 113; Android 12+ com GPU ARM, Qualcomm ou
  Intel desde 121 (Imagination com Android 16+ desde 139; Samsung Xclipse "TBD"); Linux com
  Intel Gen12+ desde 144 e NVIDIA (driver 535.183.01+, Wayland) desde 147; demais Linux e
  Windows ARM64 atrás de flag [gpuweb wiki Implementation Status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status) (acesso 2026-10-12; página editada em 2026-10-02).
  O BCD registra `GPU` como parcial de 113 a 143 e completo a partir de 144 (com a nota "Linux
  só Intel Gen12+") [BCD GPU.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/GPU.json) (acesso 2026-10-12);
  a web.dev registra o mesmo para 113 e 121 e diz que o Linux estava "em andamento" em 2025-11
  [web.dev WebGPU nos principais navegadores](https://web.dev/blog/webgpu-supported-major-browsers) (acesso 2026-10-12).
  Exigir WebGPU deixa de fora parte do Linux e do Android [dedução].
- OffscreenCanvas e `transferControlToOffscreen` no Chrome 69 (contextos 2D e WebGL2 no 69;
  WebGPU no 144 desktop e 121 Android, segundo o BCD); permite desenhar num worker e até usar
  `requestAnimationFrame` dentro dele
  [MDN OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas) (acesso 2026-10-12) [fonte antiga: 2024-10],
  [BCD OffscreenCanvas.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/OffscreenCanvas.json),
  [BCD HTMLCanvasElement.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/HTMLCanvasElement.json) (acesso 2026-10-12).

### Fontes primárias
[MDN Optimizing canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas),
[MDN image-rendering](https://developer.mozilla.org/en-US/docs/Web/CSS/image-rendering),
[gpuweb Implementation Status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status),
[BCD GPU.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/GPU.json) (acesso 2026-10-12).

### Impacto por caminho
- B: engines que desenham com OpenGL ES precisam ficar no subconjunto compatível com WebGL;
  engines com SDL ou similar dependem do port dessa biblioteca [dedução].
- C: liberdade total; recomendação de usar WebGL2 como base (ou Canvas 2D num primeiro
  protótipo) e WebGPU como melhoria opcional [dedução].
- D: o código do jogo escreve tabelas de tiles, sprites e scroll para o VDP; pelo brief, o
  renderizador que transforma isso em imagem tem de ser código próprio (em software ou em
  shader), não um VDP emulado reaproveitado [dedução a partir do BRIEF].

---

## 4. Ritmo de quadro

### Taxas do Mega Drive

- O Genesis Plus GX (usado aqui só como fonte de dados de hardware) define relógio mestre de
  53.693.175 Hz (NTSC) e 53.203.424 Hz (PAL), 3.420 ciclos mestres por linha e 262 linhas
  (NTSC) ou 313 (PAL) por quadro
  [system.h L62-L66](https://github.com/libretro/Genesis-Plus-GX/blob/393f70cd64c7334564c19a424c383f53986c13f4/core/system.h#L62-L66),
  [vdp_ctrl.c L244](https://github.com/libretro/Genesis-Plus-GX/blob/393f70cd64c7334564c19a424c383f53986c13f4/core/vdp_ctrl.c#L244) (acesso 2026-10-12);
  e calcula o fps como relógio / linhas / ciclos por linha
  [libretro.c L3167](https://github.com/libretro/Genesis-Plus-GX/blob/393f70cd64c7334564c19a424c383f53986c13f4/libretro/libretro.c#L3167) (acesso 2026-10-12).
- Pela fórmula: NTSC 59,9227 Hz (16,688 ms por quadro) e PAL 49,7015 Hz (20,120 ms) [dedução].
  O mdcore cita os mesmos 59,92 e 49,70 [mdcore README L48](https://github.com/andrewnakas/mdcore/blob/3db92517338179ea7797af1559255ccecaffb237/README.md#L48) (acesso 2026-10-12).
  Divergência: um resumo de busca atribui ao Sega Retro 1.067.040 ciclos mestres por quadro
  PAL (312 linhas, ~49,86 Hz); a página respondeu 403 e não pude conferir [não verificado].
  O detalhe de hardware fica em `hardware.md`.

### requestAnimationFrame e monitores

- O callback do rAF em geral segue a taxa do monitor (60, 75, 120, 144 Hz); o MDN avisa que
  quem não usar o timestamp para calcular o avanço terá animação mais rápida em monitores de
  alta taxa [MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) (acesso 2026-10-12).
- Contas [dedução]: num monitor de 60 Hz, o NTSC (59,92 Hz) atrasa 0,077 quadro por segundo,
  ou seja, um quadro repetido a cada ~13 s se o jogo for travado ao rAF; em 144 Hz, cada
  quadro do jogo dura 2,4 atualizações de tela, o que dá cadência irregular (judder); em
  120 Hz, ~2,003 atualizações por quadro, cadência quase regular. Um relato de framework
  nativo descreve o judder com limitador de 60 fps em monitor de 120 e 144 Hz
  [JUCE forum](https://forum.juce.com/t/fr-animation-frame-rate-limits/62104) (acesso 2026-10-12) [terceiros].
- Técnica conhecida para sincronizar áudio e vídeo: "dynamic rate control", que ajusta
  levemente a taxa de reamostragem do áudio para o buffer nunca esvaziar nem estourar e
  permitir sincronizar com o vsync; só vale quando a taxa do jogo é próxima da do monitor
  [libretro docs, Dynamic Rate Control](https://docs.libretro.com/development/cores/dynamic-rate-control) (acesso 2026-10-12) [fonte antiga: 2020-07].
  Alternativas [dedução]: (1) passo fixo de lógica a 59,92 Hz com acumulador de tempo e
  apresentação do último quadro pronto; (2) passo fixo com interpolação de posições na
  renderização (mais suave, menos fiel quadro a quadro).

### Abas em segundo plano

- A maioria dos navegadores pausa o rAF em abas em segundo plano; timers são estrangulados;
  abas que tocam áudio são tratadas como em primeiro plano
  [MDN Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) (acesso 2026-10-12).
- Chrome 88: em página oculta, timers rodam no máximo 1 vez por segundo; com mais de 5 minutos
  oculta, cadeia de 5+ timers e 30 s sem som, 1 vez por minuto; páginas que tocaram som nos
  últimos 30 s escapam [Chrome: timer throttling in Chrome 88](https://developer.chrome.com/blog/timer-throttling-in-chrome-88) (acesso 2026-10-12) [fonte antiga: 2021-01].
- `visibilityState` Chrome 33; evento `visibilitychange` Chrome 62
  [BCD Document.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/Document.json) (acesso 2026-10-12).
  Recomendação [dedução]: pausar o jogo em `visibilitychange` para `hidden`.

### Fontes primárias
[MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame),
[MDN Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API),
[Genesis Plus GX system.h](https://github.com/libretro/Genesis-Plus-GX/blob/393f70cd64c7334564c19a424c383f53986c13f4/core/system.h#L62-L66) (acesso 2026-10-12).

### Impacto por caminho
- B: depende de como a engine já separa lógica e apresentação; engines feitas para PC
  costumam ter passo fixo, o que facilita [dedução, não verificado por engine].
- C: escolha livre; precisa de decisão entre fidelidade quadro a quadro (passo fixo de
  59,92 Hz, sem interpolação) e suavidade em 120/144 Hz (interpolação) [dedução].
- D: o código decompilado assume um quadro por V-blank; o laço web chama "um quadro" no
  ritmo do relógio próprio de 59,92 Hz [dedução].

---

## 5. Áudio

### APIs e versões

- AudioWorklet ativado por padrão no Chrome 66; o script roda na thread de renderização de
  áudio; `process()` trabalha em blocos ("render quantum") de 128 amostras; exige contexto
  seguro [Chrome: Audio Worklet](https://developer.chrome.com/blog/audio-worklet) (acesso 2026-10-12) [fonte antiga: 2017-12],
  [BCD AudioWorklet.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/AudioWorklet.json) (acesso 2026-10-12).
- `AudioContext` Chrome 35; `latencyHint` Chrome 58; opção `sampleRate` no construtor Chrome
  74; `baseLatency` Chrome 58; `outputLatency` Chrome 102
  [BCD AudioContext.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/AudioContext.json) (acesso 2026-10-12).
- `latencyHint`: `"interactive"` (padrão, menor latência sem falhas), `"balanced"`,
  `"playback"` ou número em segundos, que o navegador pode não cumprir; sem `sampleRate`, vale
  a taxa preferida do dispositivo de saída [MDN AudioContext()](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/AudioContext) (acesso 2026-10-12) [fonte antiga: 2024-07].
  Navegadores precisam aceitar pelo menos de 8.000 a 96.000 Hz
  [MDN createBuffer](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/createBuffer) (acesso 2026-10-12) [fonte antiga: 2025-06];
  se a taxa do contexto difere da do dispositivo, o agente de usuário reamostra a saída
  [Web Audio API 1.1 Editor's Draft, 2026-09-09](https://webaudio.github.io/web-audio-api/) (acesso 2026-10-12).
- Render quantum configurável: `renderSizeHint` em `AudioContext` e `OfflineAudioContext`
  (inteiro, `"default"` = 128 ou `"hardware"`) entrou no Chrome 153, stable em 2026-09-08
  [Chrome 153 release notes](https://developer.chrome.com/release-notes/153) (acesso 2026-10-12);
  o chromestatus registra origin trial desde o 145 e envio no 153 em desktop, Android e
  WebView, e diz que até o 145 `"hardware"` sempre devolvia 128
  [chromestatus 5078190552907776 (API JSON)](https://chromestatus.com/api/v0/features/5078190552907776) (acesso 2026-10-12).
- Não há `AudioContext` em Web Worker: o pedido "Worker support for BaseAudioContext" está
  aberto desde 2016-11 (atualizado em 2026-08)
  [WebAudio issue #2423](https://github.com/WebAudio/web-audio-api/issues/2423) (acesso 2026-10-12).

### Política de autoplay

- `AudioContext` criado antes de um gesto do usuário nasce `suspended` e precisa de `resume()`
  após clique ou tecla; a política vale para Web Audio desde o Chrome 71
  [Chrome: Autoplay policy](https://developer.chrome.com/blog/autoplay) (acesso 2026-10-12) [fonte antiga: 2018].
  Consequência [dedução]: a tela inicial precisa de um botão "Jogar" que crie ou retome o contexto.

### Taxa do YM2612 e reamostragem

- No Genesis Plus GX (fonte de dados de hardware), o núcleo MAME do YM2612 roda a cada
  7 x 6 x 24 = 1.008 ciclos mestres [sound.c L46](https://github.com/libretro/Genesis-Plus-GX/blob/393f70cd64c7334564c19a424c383f53986c13f4/core/sound/sound.c#L46),
  [sound.c L329](https://github.com/libretro/Genesis-Plus-GX/blob/393f70cd64c7334564c19a424c383f53986c13f4/core/sound/sound.c#L329) (acesso 2026-10-12);
  com o relógio mestre NTSC isso dá ~53.267 Hz e no PAL ~52.781 Hz [dedução]. Detalhes do chip
  ficam em `hardware.md`.
- Opções para uma engine própria [dedução]: sintetizar FM a ~53,3 kHz e reamostrar para a taxa
  do dispositivo; ou criar o `AudioContext` com `sampleRate` de 53.267 Hz (dentro da faixa
  obrigatória) e deixar o navegador reamostrar; ou sintetizar direto a 48 kHz, aceitando
  pequenas diferenças de timbre.

### Padrão recomendado: worker + SAB + AudioWorklet

- O Chrome recomenda o AudioWorkletProcessor como "sumidouro" simples e um DedicatedWorker
  rodando o WASM, ligados por ring buffers em `SharedArrayBuffer` e sinalização com `Atomics`;
  o processador nunca bloqueia esperando o worker; ring buffer resolve diferença de tamanho de
  bloco mas não dá mais tempo de processamento; orçamento de cerca de 3 ms a 44,1 kHz
  [Chrome: AudioWorklet design pattern](https://developer.chrome.com/blog/audio-worklet-design-pattern) (acesso 2026-10-12) [fonte antiga: 2018-06];
  código de exemplo [wasm-audio-helper.js](https://github.com/GoogleChromeLabs/web-audio-samples/blob/gh-pages/audio-worklet/design-pattern/lib/wasm-audio-helper.js#L170) (acesso 2026-10-12) [data da fonte desconhecida].
- Alternativa sem SAB [dedução]: rodar o sintetizador (FM + PSG) dentro do próprio
  AudioWorklet e mandar só comandos (notas, registros, efeitos) por `MessagePort`; evita
  COOP/COEP, mas as mensagens têm atraso e o worklet carrega a CPU da síntese.
- Conta [dedução]: 128 amostras a 48 kHz = 2,67 ms; a 44,1 kHz = 2,90 ms.

### Latência medida

- Não achei medição independente e recente de latência de saída do Chrome por sistema
  operacional. O que existe:
  - Na intenção de lançar `outputLatency`, o Chrome lista buffers de plataforma de "MacOS = 128
    frames, Windows = 10ms, Android = 96 frames" [blink-dev, 2021-11-12](https://groups.google.com/a/chromium.org/g/blink-dev/c/dTQniJNVVMY/m/LKo0cx7-CwAJ) (acesso 2026-10-12) [fonte antiga: 2021-11].
  - Ida e volta física (saída cabeada na entrada) em Mac M4, macOS 26.6.2, Chrome 153, interface
    RME, contexto a 48 kHz: 25,69 ms (bloco de 64), 28,58 ms (128), 31,48 ms (256)
    [Classmethod DevelopersIO, 2026-09-10](https://dev.classmethod.jp/en/articles/chrome-153-webaudio-render-size-hint-latency/) (acesso 2026-10-12) [terceiros].
  - MacBook 2016, macOS 11.1: ~67 ms ida e volta no Chrome com padrões e ~19 ms ajustado
    (`latencyHint: 0`, sem processamento do microfone); `outputLatency` subestimava a latência
    real [jefftk.com](https://www.jefftk.com/p/browser-audio-latency) (acesso 2026-10-12) [terceiros] [fonte antiga: 2021-02].
- Ida e volta inclui o caminho de entrada; a latência só de saída é menor [dedução].

### Fontes primárias
[Chrome: Audio Worklet](https://developer.chrome.com/blog/audio-worklet),
[Chrome: AudioWorklet design pattern](https://developer.chrome.com/blog/audio-worklet-design-pattern),
[Web Audio API Editor's Draft](https://webaudio.github.io/web-audio-api/),
[Chrome 153 release notes](https://developer.chrome.com/release-notes/153) (acesso 2026-10-12).

### Impacto por caminho
- B: engines nativas com SDL ou similar precisam de backend de áudio para Web Audio; se a
  engine toca a música por síntese FM própria, o custo cai no worklet ou num worker [dedução,
  não verifiquei backends específicos].
- C: precisa de sintetizador FM (YM2612) e PSG próprios mais um tocador do formato de música
  do jogo; pode viver inteiro no AudioWorklet sem SAB [dedução].
- D: o driver de som roda no Z80 do console; pelo brief, ele precisa ser reescrito como código
  próprio (tocador de música em C ou TS) com sintetizador próprio, e não emulado [dedução a
  partir do BRIEF].

---

## 6. Entrada

- Gamepad API: `navigator.getGamepads()` Chrome 35; `Gamepad.mapping` Chrome 21;
  `vibrationActuator` e `playEffect` Chrome 68 [BCD Navigator.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/Navigator.json),
  [BCD Gamepad.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/Gamepad.json),
  [BCD GamepadHapticActuator.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/GamepadHapticActuator.json) (acesso 2026-10-12).
- Leitura por polling: o MDN recomenda chamar `getGamepads()` a cada quadro e não guardar
  referência antiga; o único layout conhecido é `"standard"`
  [MDN Using the Gamepad API](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API) (acesso 2026-10-12).
- A especificação esconde os controles até um "gesto de gamepad" (apertar botão ou mover eixo),
  define o mapeamento padrão (botões 0 a 16, eixos 0 a 3) e os efeitos `dual-rumble` e
  `trigger-rumble`; efeitos param quando a página fica oculta
  [W3C Gamepad (Editor's Draft)](https://w3c.github.io/gamepad/) (acesso 2026-10-12) [data da fonte desconhecida].
- Latência de polling: segundo a revisão da W3C TAG, sincronizar com o rAF perde entradas e
  soma em média meio intervalo de polling à latência [W3C TAG design review #662](https://github.com/w3ctag/design-reviews/issues/662) (acesso 2026-10-12) [fonte antiga: 2021-08].
  A 60 Hz isso dá ~8,3 ms em média [dedução].
- Entrada por evento: "Gamepad Event-Driven Input API" (evento `rawgamepadinputchange`) está
  "em desenvolvimento" no chromestatus, com origin trial no desktop do 149 até o 157
  [chromestatus 5989275208253440 (API JSON)](https://chromestatus.com/api/v0/features/5989275208253440) (acesso 2026-10-12).
  A página de origin trial do Edge usa outro nome (`gamepadrawinputchanged`) e mostrou datas de
  expiração diferentes em duas leituras (2026-10-20 e 2026-12-08)
  [Edge origin trial](https://developer.microsoft.com/microsoft-edge/origin-trials/trials/4ecdb530-835b-447d-b27e-0b3be8e0412b) (acesso 2026-10-12) [não verificado].
- Teclado e tela cheia: `Element.requestFullscreen` Chrome 71; Keyboard Lock
  (`navigator.keyboard.lock`) Chrome 68 [BCD Element.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/Element.json),
  [BCD Keyboard.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/Keyboard.json) (acesso 2026-10-12).
  O Keyboard Lock só vale em tela cheia iniciada por JavaScript; segurar Esc por ~2 s sai; a
  partir do Chrome 130 pedir o bloqueio requer permissão
  [Chrome: Keyboard Lock](https://developer.chrome.com/docs/capabilities/web-apis/keyboard-lock) (acesso 2026-10-12) [fonte antiga: 2020-07].

### Fontes primárias
[W3C Gamepad](https://w3c.github.io/gamepad/),
[MDN Using the Gamepad API](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API),
[chromestatus 5989275208253440](https://chromestatus.com/api/v0/features/5989275208253440) (acesso 2026-10-12).

### Impacto por caminho
- B, C e D: igual nos três; ler o controle uma vez por quadro de lógica, o mais tarde possível
  antes de rodar o quadro, e traduzir para os botões do controle de 3 ou 6 botões que a
  lógica do jogo espera [dedução]. No D, a rotina original de leitura do controle (portas de
  I/O) precisa ser substituída por uma que lê o estado vindo do navegador [dedução].

---

## 7. Arquivo local da ROM do usuário

- `<input type="file">` e arrastar e soltar (`dataTransfer.files`) dão o mesmo `File`; nada é
  enviado a servidor a menos que o código envie explicitamente
  [MDN Using files from web applications](https://developer.mozilla.org/en-US/docs/Web/API/File_API/Using_files_from_web_applications) (acesso 2026-10-12).
  `Blob.arrayBuffer()` existe desde o Chrome 76 [BCD Blob.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/Blob.json) (acesso 2026-10-12).
- File System Access: `showOpenFilePicker` Chrome 86 (Android 132);
  `DataTransferItem.getAsFileSystemHandle` Chrome 86 (Android 132); sem suporte no Firefox e no
  Safari [BCD Window.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/Window.json),
  [BCD DataTransferItem.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/DataTransferItem.json) (acesso 2026-10-12).
  Handles podem ser guardados no IndexedDB; abrir exige gesto do usuário e contexto seguro; na
  volta, `queryPermission()`/`requestPermission()` pedem acesso de novo
  [Chrome: File System Access API](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access) (acesso 2026-10-12) [fonte antiga: 2024-08].
  Desde o Chrome 122 o usuário pode escolher "permitir em toda visita"; PWAs instalados mantêm
  a permissão sem novo prompt [Chrome: persistent permissions](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api) (acesso 2026-10-12) [fonte antiga: 2024-01].
- Identificar a revisão da ROM: `SubtleCrypto.digest` aceita SHA-1, SHA-256, SHA-384 e
  SHA-512 (sem MD5 nem CRC32), só em contexto seguro, também em workers
  [MDN SubtleCrypto.digest](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest) (acesso 2026-10-12);
  Chrome 41 [BCD SubtleCrypto.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/SubtleCrypto.json) (acesso 2026-10-12).
  CRC32 (comum em bancos de dados de ROM) teria de ser implementado no app; é trivial [dedução].
  Quais hashes identificam cada revisão do Sonic 3 está em `sonic3-internals.md`.
- Lock-on (Sonic 3 & Knuckles): como referência de como o conteúdo se organiza, o Genesis Plus
  GX carrega a ROM do Sonic & Knuckles como arquivo separado, mapeado acima de 4 MB do
  cartucho [md_cart.c L903-L962](https://github.com/libretro/Genesis-Plus-GX/blob/393f70cd64c7334564c19a424c383f53986c13f4/core/cart_hw/md_cart.c#L903-L962) (acesso 2026-10-12).
  Consequência de plataforma [dedução]: a interface precisa aceitar dois arquivos (Sonic 3 e
  S&K) ou uma imagem combinada, validar ambos por hash e guardá-los localmente.

### Fontes primárias
[MDN Using files from web applications](https://developer.mozilla.org/en-US/docs/Web/API/File_API/Using_files_from_web_applications),
[MDN SubtleCrypto.digest](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest),
[Chrome: File System Access API](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access) (acesso 2026-10-12).

### Impacto por caminho
- B, C e D: o app lê a ROM, confere o hash e extrai dados (arte, fases, colisão, música) em
  memória, num worker se a extração for pesada (descompressão) [dedução]. O hash garante que
  os deslocamentos usados pelo extrator batem com a revisão certa [dedução].
- D: além dos dados, o código C decompilado espera ler tabelas que estavam na ROM; essas
  tabelas também vêm da ROM do usuário em tempo de execução, não do repositório [dedução a
  partir da regra 1 do BRIEF].

---

## 8. Persistência (saves, ROM e dados extraídos) e offline

- IndexedDB Chrome 24; `StorageManager` e `persist()` Chrome 55; `estimate()` Chrome 61;
  OPFS (`navigator.storage.getDirectory`) Chrome 86 (Android 109);
  `createSyncAccessHandle` Chrome 102 (Android 109); Cache API Chrome 43; Service Worker
  Chrome 40 [BCD IDBFactory](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/IDBFactory.json),
  [BCD StorageManager](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/StorageManager.json),
  [BCD FileSystemFileHandle](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/FileSystemFileHandle.json),
  [BCD CacheStorage](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/CacheStorage.json),
  [BCD ServiceWorker](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/api/ServiceWorker.json) (acesso 2026-10-12).
- OPFS é privado da origem e invisível ao usuário; `createSyncAccessHandle()` dá leitura e
  escrita síncronas no lugar, em Web Worker; os arquivos somem quando o usuário limpa os dados
  do site [web.dev OPFS](https://web.dev/articles/origin-private-file-system) (acesso 2026-10-12) [fonte antiga: 2023-06].
- Cotas no Chromium: até 60% do disco total por origem; o navegador usa no máximo 80%; dados
  "best-effort" são despejados por LRU sob pressão, e origens com persistência são puladas;
  Chrome aprova ou nega `persist()` sem prompt, pelo histórico de interação; o despejo apaga
  tudo de uma origem de uma vez; IndexedDB, Cache API e OPFS contam na cota
  [MDN Storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) (acesso 2026-10-12).
  Heurísticas citadas pela web.dev: engajamento, site instalado ou favoritado, permissão de
  notificação [web.dev persistent storage](https://web.dev/articles/persistent-storage) (acesso 2026-10-12) [fonte antiga: 2020-05].
- Cache API: por origem, sem expiração automática, exposta em janelas e workers, só em
  contexto seguro [MDN Cache](https://developer.mozilla.org/en-US/docs/Web/API/Cache) (acesso 2026-10-12).
- PWA instalável no Chrome: HTTPS, manifesto com nome, ícones de 192 e 512 px, `start_url`,
  `display` adequado, e engajamento mínimo (um clique e 30 s na página)
  [web.dev install criteria](https://web.dev/articles/install-criteria) (acesso 2026-10-12) [fonte antiga: 2024-09].
- Save do jogo [dedução]: o save original fica na memória de save do cartucho (formato e
  tamanho em `sonic3-internals.md`); numa engine própria o save vira um registro em IndexedDB
  ou OPFS, com opção de exportar e importar arquivo para não depender do despejo.

### Fontes primárias
[MDN Storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria),
[web.dev OPFS](https://web.dev/articles/origin-private-file-system),
[MDN Cache](https://developer.mozilla.org/en-US/docs/Web/API/Cache) (acesso 2026-10-12).

### Impacto por caminho
- B: engines que esperam um sistema de arquivos precisam de uma camada virtual sobre OPFS ou
  IndexedDB (o Emscripten oferece sistemas de arquivos virtuais [não verificado nesta rodada])
  [dedução].
- C: formato de save e de cache de dados extraídos é decisão nossa; OPFS em worker é o mais
  simples para binários [dedução].
- D: a SRAM que o código original lê e escreve vira um buffer persistido em OPFS ou
  IndexedDB [dedução].

---

## 9. Desempenho e limites

### WASM vs nativo

- Estudo USENIX ATC 2019 (SPEC CPU dentro do navegador): WASM 45% (Firefox) a 55% (Chrome) mais
  lento em média, picos de 2,08x e 2,5x [arXiv 1901.09056 v3](https://arxiv.org/abs/1901.09056) (acesso 2026-10-12) [fonte antiga: 2019-05].
  Não achei estudo equivalente mais recente com Chrome; a diferença atual é [não verificado].
- Coleta de lixo do V8 (Orinoco) é majoritariamente paralela e concorrente, mas ainda pausa a
  thread principal brevemente [v8.dev trash talk](https://v8.dev/blog/trash-talk) (acesso 2026-10-12) [fonte antiga: 2019-01].
  Memória linear do WASM não é coletada; numa engine em TypeScript, alocar objetos por quadro
  é o que gera pausas; pools de objetos e arrays tipados evitam isso [dedução].

### O custo que importa: engine própria ou C decompilado

- **Não achei medição publicada** de uma reimplementação ou decompilação de Sonic (ou de outro
  jogo de Mega Drive) rodando em WASM ou JS no Chrome, com tempo por quadro ou uso de CPU.
  Fica como pergunta em aberto e como tarefa de protótipo (ver "Perguntas em aberto").
- Raciocínio de ordem de grandeza [dedução]: uma engine própria ou C decompilado executa a
  lógica do jogo uma vez por quadro (dezenas de objetos, colisão por tiles) e desenha
  320x224 pixels; o console original fazia isso num 68000 de ~7,67 MHz (53.693.175 / 7,
  conta minha; o divisor do relógio está documentado em `hardware.md`); um navegador moderno
  tem ordens de grandeza a mais de CPU. O risco
  real de desempenho fica em dois pontos: síntese FM precisa (YM2612) no áudio e
  renderização em software com efeitos por linha (scroll por linha, troca de paleta no meio
  da tela para a água).

### Referência de custo: emuladores (teto pessimista, não é solução)

Emular o hardware inteiro (68000, Z80, VDP, YM2612, PSG ciclo a ciclo) custa mais do que rodar
só a lógica do jogo com renderizador e áudio próprios [dedução]. Por isso as medições abaixo
servem só como teto: se até um emulador cabe no orçamento, uma engine própria deve caber
com folga. Emulador não é o produto (BRIEF).

- Não achei medição independente de core de Mega Drive (Genesis Plus GX, PicoDrive, BlastEm,
  clownmdemu, jgenesis) em WASM no navegador.
- Única medição encontrada, **autodeclarada**: o mdcore (core MIT escrito do zero, ~77 KB de
  WASM, repositório criado em 2026-10-06, versão 0.1.0, 0 estrelas) diz emular 25 a 30 vezes
  mais rápido que o tempo real, ~1.500 quadros/s em Node e ~1.850 nativo em Sonic 1; no Chrome
  headless 151, Sonic 1 e 2 chegam ao primeiro ato "em velocidade total"
  [mdcore README L3, L15, L130-L131](https://github.com/andrewnakas/mdcore/blob/3db92517338179ea7797af1559255ccecaffb237/README.md#L130-L131) (acesso 2026-10-12).
  Conta [dedução]: 1.500 quadros/s equivale a ~0,67 ms por quadro emulado em Node, ~4% do
  orçamento de 16,7 ms; vale só como ordem de grandeza e não foi verificado por terceiros.
- Custo do YM2612 preciso (relevante também para C e D, que precisam sintetizar FM): o
  Nuked-OPN2 avança um relógio interno (6 ciclos mestres) por chamada; a documentação do
  Furnace diz que cores mais precisos exigem mais CPU e que o ymfm é mais leve e menos preciso
  [Nuked-OPN2](https://github.com/nukeykt/Nuked-OPN2) e resumo de busca da documentação do Furnace (acesso 2026-10-12) [terceiros] [não verificado: sem número de CPU].

### Tamanho de download

- Engine em TypeScript ou Rust sem dependências pesadas tende a ficar em centenas de KB [dedução].
  Como referência de tamanho de WASM para o console inteiro: ~77 KB no mdcore
  [mdcore README L3](https://github.com/andrewnakas/mdcore/blob/3db92517338179ea7797af1559255ccecaffb237/README.md#L3) (acesso 2026-10-12)
  e ~4,9 MB descompactados no pacote npm do core Genesis Plus GX do EmulatorJS 4.2.3
  [npm registry](https://registry.npmjs.org/@emulatorjs/core-genesis_plus_gx/latest) (acesso 2026-10-12) [fonte antiga: 2025-07].
- O conteúdo original não entra no download: vem da ROM do usuário (regra 1 do BRIEF).

### Orçamento por quadro

- 16,69 ms por quadro NTSC (seção 4) [dedução]. Na thread principal esse tempo é dividido com
  layout, eventos e GC; rodar a lógica num worker com OffscreenCanvas (seção 3) libera a
  thread principal [dedução].

### Fontes primárias
[arXiv 1901.09056](https://arxiv.org/abs/1901.09056),
[mdcore README](https://github.com/andrewnakas/mdcore/blob/3db92517338179ea7797af1559255ccecaffb237/README.md),
[v8.dev trash talk](https://v8.dev/blog/trash-talk) (acesso 2026-10-12).

### Impacto por caminho
- B: custo depende da engine portada; engines nativas costumam rodar a lógica com folga, o
  risco fica no tamanho do WASM e nas dependências [dedução].
- C: lógica barata; pontos caros são síntese FM e efeitos por linha; em TypeScript, cuidado
  com alocação por quadro [dedução].
- D: C decompilado compilado com otimização roda a lógica com folga; o custo fica no
  renderizador e no áudio, que precisam ser código próprio [dedução].

---

## 10. Segurança e privacidade

- CSP: `script-src 'wasm-unsafe-eval'` (Chrome 97) libera compilar WASM sem liberar `eval` de
  JavaScript [BCD Content-Security-Policy.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/http/headers/Content-Security-Policy.json) (acesso 2026-10-12);
  o README do mdcore registra que sem isso o Chrome recusa o módulo
  [mdcore README L57](https://github.com/andrewnakas/mdcore/blob/3db92517338179ea7797af1559255ccecaffb237/README.md#L57) (acesso 2026-10-12).
- Garantir que a ROM não sai do navegador [dedução]: ler só por File API, não ter endpoint de
  upload, e usar CSP restritiva (`connect-src 'self'` ou `'none'`) para que nenhum código
  consiga enviar bytes a outra origem.
- Isolamento (COOP/COEP) também protege contra ataques do tipo Spectre e é pré-requisito do
  SAB (seção 2).
- Dependências de terceiros que buscam arquivos em CDN externo geram requisições fora da
  origem; tudo deve ser hospedado junto do app [dedução].

### Fontes primárias
[BCD Content-Security-Policy.json](https://github.com/mdn/browser-compat-data/blob/85c50b0bb92d9c4098a51f126033cdae7c7d7a36/http/headers/Content-Security-Policy.json),
[MDN Using files from web applications](https://developer.mozilla.org/en-US/docs/Web/API/File_API/Using_files_from_web_applications) (acesso 2026-10-12).

### Impacto por caminho
- B, C e D: CSP restritiva e nenhum upload. No B, revisar a engine portada para não ter
  telemetria ou downloads externos [dedução]. No D, o código decompilado não pode embutir
  dados da ROM no binário publicado [dedução a partir da regra 1 do BRIEF].

---

## Implicações por caminho (B, C e D)

Nota: o caminho A (emulação) foi descartado pelo Rodolfo em 2026-10-12 ([BRIEF.md](../BRIEF.md)).

Objetivos do projeto ([BRIEF.md](../BRIEF.md), 2026-10-12): (1) rodar o Sonic 3 no Chrome;
(2) repositório extensível, base para o Rodolfo criar fases, personagens e mecânicas novas.
Conteúdo novo pode ficar no repositório; o conteúdo original vem sempre da ROM do usuário,
em tempo de execução, no navegador.

### B. Port de engine existente para WASM ou JS

- **Requisitos de plataforma:** Emscripten (ou toolchain da linguagem) com laço principal não
  bloqueante (callback por quadro, ou Asyncify com ~50% de custo, ou JSPI no Chrome 137
  desktop); OpenGL ES no subconjunto WebGL; backend de áudio para Web Audio; se a engine usar
  threads, COOP/COEP ou DIP na hospedagem
  [Emscripten runtime environment](https://emscripten.org/docs/porting/emscripten-runtime-environment.html),
  [Emscripten Asyncify](https://emscripten.org/docs/porting/asyncify.html),
  [Emscripten OpenGL support](https://emscripten.org/docs/porting/multimedia_and_graphics/OpenGL-support.html),
  [Emscripten pthreads](https://emscripten.org/docs/porting/pthreads.html) (acesso 2026-10-12).
- **Riscos:** tamanho do WASM; dependências nativas sem port; licença da engine; engine que
  espera ler arquivos de disco (precisa de sistema de arquivos virtual); latência de áudio do
  backend escolhido [dedução].
- **Conteúdo novo:** buscar os arquivos de dados do repositório com `fetch` e guardá-los para
  offline com Cache API ou Service Worker (por origem, sem expiração automática)
  [MDN Cache](https://developer.mozilla.org/en-US/docs/Web/API/Cache) (acesso 2026-10-12);
  extrair da ROM do usuário, em memória ou em OPFS/IndexedDB, os recursos originais; montar os
  dois num sistema de arquivos virtual que a engine lê [dedução]. Funciona bem se a engine já
  aceita mods ou conteúdo externo; caso contrário, o objetivo 2 exige mexer na engine [dedução].

### C. Reimplementação própria (TypeScript ou Rust para WASM)

- **Requisitos de plataforma:** os menores dos três se for TypeScript puro (Canvas 2D ou
  WebGL2, AudioWorklet, Gamepad, IndexedDB/OPFS); com Rust para WASM, mais o carregamento do
  módulo e a CSP com `'wasm-unsafe-eval'`; threads só se escolher o padrão de áudio com SAB
  [dedução, base nas seções 1 a 8].
- **Riscos:** fidelidade (física, colisão, timing quadro a quadro) não vem de graça; música
  exige sintetizador FM e PSG próprios e um tocador do formato de música do jogo; custo de CPU
  do YM2612 preciso dentro do AudioWorklet; ritmo de quadro em 120/144 Hz [dedução]. Detalhes
  de fidelidade em `sonic3-internals.md`.
- **Conteúdo novo:** o caminho mais natural para o objetivo 2: fases, personagens e mecânicas
  novas em formato próprio no repositório, carregados por `fetch` e cacheados com Cache API ou
  Service Worker; recursos originais extraídos da ROM e mantidos em memória ou em
  OPFS/IndexedDB; a engine combina as duas fontes num catálogo único, com o conteúdo novo
  referenciando recursos originais por identificador, nunca por cópia [dedução].

### D. Decompilação para C legível e compilação para WASM

- **Requisitos de plataforma:** como o B (Emscripten, laço com um callback por quadro, sem
  threads na lógica); mais uma camada de "hardware" escrita como código próprio do jogo:
  renderizador que lê as tabelas de tiles, sprites e scroll que o jogo produz, tocador de
  música e efeitos que substitui o driver do Z80, sintetizador FM e PSG, leitura de controle
  e save. Pelo BRIEF, manter VDP e som emulados por baixo fica perto demais de um emulador e só
  é aceitável se essa camada também for reescrita como código próprio
  ([BRIEF.md](../BRIEF.md), seção "Caminhos candidatos") (acesso 2026-10-12).
- **Riscos:** o C decompilado reflete o código da Sega; o que vai para o repositório precisa de
  revisão de propriedade intelectual, e tabelas de dados da ROM têm de ser lidas da cópia do
  usuário em tempo de execução, não embutidas [dedução a partir da regra 1 do BRIEF]. Na
  plataforma, o maior trabalho é a camada de hardware própria (renderizador com efeitos por
  linha e áudio FM), que é o mesmo trabalho do caminho C nessas partes [dedução].
- **Conteúdo novo:** novas mecânicas viram código C (ou TypeScript chamado pelo C) que estende
  ou substitui rotinas decompiladas; dados novos vêm do repositório por `fetch`, ficam em
  Cache API para offline e se combinam em memória com os extraídos da ROM; a extensibilidade
  depende de quanto o código decompilado for reorganizado em módulos legíveis [dedução].

### Cuidado comum: nada derivado da ROM sai do navegador [dedução]

- Recursos extraídos da ROM ficam só em memória, OPFS, IndexedDB ou Cache API da própria
  origem; essas áreas são locais e por origem [MDN Cache](https://developer.mozilla.org/en-US/docs/Web/API/Cache),
  [web.dev OPFS](https://web.dev/articles/origin-private-file-system) (acesso 2026-10-12).
- Nunca montar URL de rede com dado da ROM, nunca usar `fetch` para enviar arquivos extraídos,
  e não deixar o Service Worker repassar requisições com esses dados a outra origem; CSP com
  `connect-src` restrito impede vazamento acidental.
- Arquivos do repositório (conteúdo novo) podem ser cacheados por CDN; dados derivados da ROM
  nunca passam pela rede, então não chegam a cache compartilhável.
- Telemetria e relatórios de erro não podem anexar memória do jogo, capturas de tela ou save
  sem consentimento, pois contêm material da ROM.

### Tabela comparativa

| Caminho | Threads / COOP-COEP | Vídeo | Áudio | Download | Risco de desempenho | Conteúdo novo |
|---|---|---|---|---|---|---|
| B. Port de engine | Depende da engine; build sem threads evita cabeçalhos | WebGL (subconjunto ES) via Emscripten | Backend da engine para Web Audio | Depende da engine | Baixo a médio; sem medição publicada | Bom se a engine aceita mods: dados do repo + extraídos da ROM num sistema de arquivos virtual |
| C. Reimplementação | Opcional (só para áudio com SAB) | Livre: Canvas 2D, WebGL2; WebGPU opcional | Síntese FM e PSG própria no AudioWorklet | Pequeno | Baixo para lógica; síntese FM e efeitos por linha são os pontos caros | Melhor: formato próprio no repo, combinado em memória com o extraído da ROM |
| D. Decompilação | Não necessário para a lógica; áudio decide | Renderizador próprio sobre tabelas que o jogo produz | Driver de som reescrito + síntese própria | Médio | Lógica com folga; renderizador e áudio próprios como no C | Médio: mecânicas como código que estende rotinas decompiladas; dados como no C |

Todas as células com [dedução], baseadas nas seções 1 a 10.

---

## Perguntas em aberto

1. Quanto custa, em ms por quadro, uma engine ou um port de jogo de Mega Drive em WASM ou JS
   no Chrome em máquinas de referência (desktop médio, Chromebook de entrada, Android médio)?
   Não achei medição publicada. Proposta: o Pesquisador de Benchmark procura ports da
   comunidade que já rodam no navegador; e, quando houver protótipo, uma página de teste local
   mede `performance.now()` por quadro e separa lógica, renderização e áudio no profiler do
   DevTools, com a ROM do próprio Rodolfo e nada saindo da máquina.
2. Qual o custo de CPU de um sintetizador YM2612 preciso (estilo Nuked-OPN2) vs aproximado
   (estilo MAME/ymfm) em WASM, dentro do AudioWorklet? A precisão do timbre é requisito?
3. Qual a latência de saída real do Chrome no Windows, macOS, Android e ChromeOS com
   `latencyHint: "interactive"` e com `renderSizeHint` menor que 128? Não há medição
   independente recente.
4. Onde vamos hospedar? Se for GitHub Pages, threads ficam fora (sem COOP/COEP); Cloudflare
   Pages resolve. Decisão do Rodolfo.
5. Qual a política de ritmo de quadro em monitores de 120 e 144 Hz: fidelidade quadro a
   quadro (passo fixo, judder em 144 Hz) ou suavidade (interpolação)? Afeta os testes de
   equivalência com o jogo original.
6. `Document-Isolation-Policy` chega ao Chrome Android? A previsão era "ainda em 2025".
7. O evento de entrada de gamepad (`rawgamepadinputchange`) sai do origin trial? Qual o nome
   final e as datas (as fontes divergem)?
8. Para testes de referência (comparar quadros e estado com o jogo original), qual emulador
   usar fora do produto? O mdcore (MIT, 2026-10, autodeclarado, só Sonic 1 e 2 testados, sem
   lock-on) e o Genesis Plus GX (licença não comercial) são candidatos; decisão fora deste
   documento.
9. Existe estudo recente (2024 a 2026) de WASM vs nativo no Chrome que substitua o de 2019?
10. Para o objetivo 2, qual formato de dados de fase e personagem adotar, e como versionar o
    vínculo entre conteúdo novo e a revisão da ROM do usuário (hash)?
11. A extração de dados da ROM (descompressão Kosinski/Nemesis etc., ver
    `sonic3-internals.md`) deve rodar a cada carga ou ser cacheada em OPFS? Quanto tempo leva
    no navegador?

## Referências

Todas acessadas em 2026-10-12.

Documentos do projeto:
- BRIEF.md (seção "Caminhos candidatos" e regras): ../BRIEF.md

Especificações e documentação oficial:
- WebAssembly features.json: https://github.com/WebAssembly/website/blob/08147a438d024f02bfdea56c20b1af2cf91c6f42/features.json
- WebAssembly JIT Interface explainer: https://github.com/WebAssembly/jit-interface/blob/main/proposals/jit-interface/Explainer.md
- MDN browser-compat-data (commit 85c50b0): https://github.com/mdn/browser-compat-data/tree/85c50b0bb92d9c4098a51f126033cdae7c7d7a36
- MDN SharedArrayBuffer: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer
- MDN requestAnimationFrame: https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame
- MDN Page Visibility API: https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API
- MDN OffscreenCanvas: https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas [fonte antiga: 2024-10]
- MDN Optimizing canvas: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas
- MDN image-rendering: https://developer.mozilla.org/en-US/docs/Web/CSS/image-rendering
- MDN AudioContext(): https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/AudioContext [fonte antiga: 2024-07]
- MDN createBuffer: https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/createBuffer [fonte antiga: 2025-06]
- MDN Using the Gamepad API: https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API
- MDN Using files from web applications: https://developer.mozilla.org/en-US/docs/Web/API/File_API/Using_files_from_web_applications
- MDN SubtleCrypto.digest: https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest
- MDN Storage quotas and eviction criteria: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- MDN Cache: https://developer.mozilla.org/en-US/docs/Web/API/Cache
- Web Audio API 1.1 Editor's Draft: https://webaudio.github.io/web-audio-api/
- WebAudio issue #2423: https://github.com/WebAudio/web-audio-api/issues/2423
- W3C Gamepad: https://w3c.github.io/gamepad/
- W3C TAG design review #662: https://github.com/w3ctag/design-reviews/issues/662 [fonte antiga: 2021-08]
- chromestatus renderSizeHint: https://chromestatus.com/api/v0/features/5078190552907776
- chromestatus Gamepad Event-Driven Input: https://chromestatus.com/api/v0/features/5989275208253440
- Chrome 153 release notes: https://developer.chrome.com/release-notes/153
- Chrome: Document Isolation Policy: https://developer.chrome.com/blog/document-isolation-policy [fonte antiga: 2025-05]
- Chrome: enabling SharedArrayBuffer: https://developer.chrome.com/blog/enabling-shared-array-buffer [fonte antiga: 2024-01]
- Chrome: Audio Worklet: https://developer.chrome.com/blog/audio-worklet [fonte antiga: 2017-12]
- Chrome: AudioWorklet design pattern: https://developer.chrome.com/blog/audio-worklet-design-pattern [fonte antiga: 2018-06]
- Chrome: Autoplay policy: https://developer.chrome.com/blog/autoplay [fonte antiga: 2018]
- Chrome: timer throttling in Chrome 88: https://developer.chrome.com/blog/timer-throttling-in-chrome-88 [fonte antiga: 2021-01]
- Chrome: Keyboard Lock: https://developer.chrome.com/docs/capabilities/web-apis/keyboard-lock [fonte antiga: 2020-07]
- Chrome: File System Access API: https://developer.chrome.com/docs/capabilities/web-apis/file-system-access [fonte antiga: 2024-08]
- Chrome: persistent permissions: https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api [fonte antiga: 2024-01]
- blink-dev Intent to Ship outputLatency: https://groups.google.com/a/chromium.org/g/blink-dev/c/dTQniJNVVMY/m/LKo0cx7-CwAJ [fonte antiga: 2021-11]
- web.dev coop-coep: https://web.dev/articles/coop-coep [fonte antiga: 2022-06]
- web.dev WebGPU supported in major browsers: https://web.dev/blog/webgpu-supported-major-browsers
- web.dev OPFS: https://web.dev/articles/origin-private-file-system [fonte antiga: 2023-06]
- web.dev persistent storage: https://web.dev/articles/persistent-storage [fonte antiga: 2020-05]
- web.dev install criteria: https://web.dev/articles/install-criteria [fonte antiga: 2024-09]
- gpuweb Implementation Status: https://github.com/gpuweb/gpuweb/wiki/Implementation-Status
- v8.dev WASM compilation pipeline: https://v8.dev/docs/wasm-compilation-pipeline
- v8.dev SIMD: https://v8.dev/features/simd [fonte antiga: 2022-11]
- v8.dev tail calls: https://v8.dev/blog/wasm-tail-call [fonte antiga: 2023-04]
- v8.dev JSPI: https://v8.dev/blog/jspi [fonte antiga: 2024-07]
- v8.dev Orinoco: https://v8.dev/blog/trash-talk [fonte antiga: 2019-01]
- Emscripten pthreads: https://emscripten.org/docs/porting/pthreads.html e https://github.com/emscripten-core/emscripten/blob/aad5488173817e815ae1eca4805aa6b9c609d09b/site/source/docs/porting/pthreads.rst
- Emscripten Asyncify: https://emscripten.org/docs/porting/asyncify.html
- Emscripten runtime environment: https://emscripten.org/docs/porting/emscripten-runtime-environment.html
- Emscripten OpenGL support: https://emscripten.org/docs/porting/multimedia_and_graphics/OpenGL-support.html
- Cloudflare Pages headers: https://developers.cloudflare.com/pages/configuration/headers/
- libretro docs, Dynamic Rate Control: https://docs.libretro.com/development/cores/dynamic-rate-control [fonte antiga: 2020-07]
- Google Chrome Labs web-audio-samples (ring buffer): https://github.com/GoogleChromeLabs/web-audio-samples/blob/gh-pages/audio-worklet/design-pattern/lib/wasm-audio-helper.js

Repositórios usados como fonte de dados de hardware ou como referência (permalink com SHA):
- Genesis Plus GX (commit 393f70c, 2026-10-09): https://github.com/libretro/Genesis-Plus-GX/tree/393f70cd64c7334564c19a424c383f53986c13f4
- jgenesis (commit e9a22b0): https://github.com/jsgroth/jgenesis/tree/e9a22b0e8de24e4edad5d48530a9f93deaf0e1d8
- mdcore (commit 3db9251, 2026-10-06): https://github.com/andrewnakas/mdcore/tree/3db92517338179ea7797af1559255ccecaffb237
- Nuked-OPN2: https://github.com/nukeykt/Nuked-OPN2
- npm @emulatorjs/core-genesis_plus_gx: https://registry.npmjs.org/@emulatorjs/core-genesis_plus_gx/latest [fonte antiga: 2025-07]

Estudos e terceiros:
- Jangda et al., USENIX ATC 2019: https://arxiv.org/abs/1901.09056 [fonte antiga: 2019-05]
- Classmethod DevelopersIO (Chrome 153 renderSizeHint): https://dev.classmethod.jp/en/articles/chrome-153-webaudio-render-size-hint-latency/ [terceiros]
- jefftk, Browser Audio Latency: https://www.jefftk.com/p/browser-audio-latency [terceiros] [fonte antiga: 2021-02]
- GitHub community discussion #13309: https://github.com/orgs/community/discussions/13309 [terceiros]
- JUCE forum, frame rate limits: https://forum.juce.com/t/fr-animation-frame-rate-limits/62104 [terceiros]
- Edge origin trial Gamepad Raw Input: https://developer.microsoft.com/microsoft-edge/origin-trials/trials/4ecdb530-835b-447d-b27e-0b3be8e0412b
