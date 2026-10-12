# Acréscimos ao benchmark: projetos enviados pelo Pesquisador Tecnico Mega Drive

Dono: Pesquisador de Benchmark. Criado em 2026-10-12, depois da aprovação do
`docs/benchmark/BENCHMARK.md` pela Gerente de Engenharia. Arquivo separado para não mexer no
documento aprovado; a Gerente decide se incorpora. Mesmas convenções do BENCHMARK
(`[dedução]`, `[terceiros]`, `[fonte antiga: AAAA-MM]`). Metadados de GitHub pela API
(`api.github.com/repos/<dono>/<repo>`), todos com acesso em 2026-10-12.

## 1. Alerta de propriedade intelectual e segurança na skdisasm (complementa `BENCHMARK.md#p-skdisasm`)

Conferido só por metadados da árvore do commit `73de97c`, sem clonar e sem baixar arquivos
([API da árvore](https://api.github.com/repos/sonicretro/skdisasm/git/trees/73de97c?recursive=1), acesso 2026-10-12):

- `Split/s3.bin` e `Split/sk.bin`, com 2.097.152 bytes cada, ao lado de `Split/split.exe` e
  `Split/splitS3K.bat` [dedução: pelo tamanho exato de 2 MiB e pelo nome, são as ROMs do
  Sonic 3 e do Sonic & Knuckles].
- 1.357 arquivos com extensões de dados do jogo (`.bin`, `.kosm`, `.nem`, `.unc`, `.kos`,
  `.wav`, `.eni`, `.sep`) fora de `Split/`, somando 2.832.472 bytes (contagem minha por
  extensão; o Pesquisador Tecnico chegou a 1.315 arquivos e cerca de 6,9 MB com outro filtro).
- 6 executáveis Windows versionados: `Split/split.exe`, `asw.exe` e `p2bin.exe` (x86 e x64) e
  `lua.exe` em `build_tools/`.
- Consequência [dedução]: clonar a skdisasm, ou clonar com `--recursive` o
  Sonic3AndKnucklesRecomp (que a fixa como submódulo, ver `BENCHMARK.md#p-s3k-recomp`), traz
  para a máquina conteúdo da Sega e binários não confiáveis. Leitura só por `gh api` de
  arquivos `.asm` e `.md`, citando arquivo e linha.

Também conferido: o A.I.R. versiona layouts de fase em
`Oxygen/sonic3air/_master_image_template/doc/modding/rawdata/` (por exemplo
`zone01_aiz/layout_act1.bin`, 2.123 bytes, e `levellayouts.json`)
([árvore](https://github.com/Eukaryot/sonic3air/tree/main/Oxygen/sonic3air/_master_image_template/doc/modding/rawdata), acesso 2026-10-12)
[dedução: dados derivados dos layouts do jogo; num fork, tratar como conteúdo da Sega até prova em contrário].

## 2. Fichas novas

<a id="p-mspacman-recomp"></a>
### Ms. Pac-Man (Tengen, Mega Drive) Recomp

- **Link:** https://github.com/vibecodekun/mspacmanrecomp
- **O que é:** "Tengen Ms. Pac-Man (Genesis) static recompilation for PC, with a full-maze view.
  Bring your own ROM." (API). O launcher só habilita o jogo para a ROM com o SHA-256 esperado:
  "any other file reads 'ROM not recognized' and does not start"; usa um fork do
  segagenesisrecomp como submódulo ([README:23-35](https://github.com/vibecodekun/mspacmanrecomp/blob/main/README.md?plain=1#L23-L35), acesso 2026-10-12).
- **Caminho:** D com hardware emulado (mesmo runtime do segagenesisrecomp). **Stack:** C (runtime), Shell nos scripts.
- **Licença:** PolyForm Noncommercial 1.0.0 ([LICENSE](https://github.com/vibecodekun/mspacmanrecomp/blob/main/LICENSE)).
- **Atividade:** release v0.2.0 em 2026-10-09; 0 estrelas (API).
- **Situação legal:** "No ROM is included" ([README:23](https://github.com/vibecodekun/mspacmanrecomp/blob/main/README.md?plain=1#L23)). Nenhuma ação encontrada.
- **Reaproveitar:** a verificação da ROM por hash antes de liberar o jogo (padrão útil para a nossa tela de "carregar ROM").
- **Extensibilidade:** não encontrado. **Riscos:** projeto novo, sem tração; CLAUDE.md não encontrado na árvore.

<a id="p-sce"></a>
### Sonic Clean Engine (S.C.E.)

- **Link:** https://github.com/TheBlad768/Sonic-Clean-Engine-S.C.E.-
- **O que é:** "Cleaned up the Sonic 3 & Knuckles Disassembly"; "Heavily modified and improved
  Sonic 3 & Knuckles engine"; troca o formato de layout para chunks de dois bytes, junta as
  configurações de cada fase num `Pointer.asm` e responde "How do I add levels from previous
  Sonic games?" com o LevelConverter do SonLVL ([README](https://github.com/TheBlad768/Sonic-Clean-Engine-S.C.E.-#readme), linhas 1-100, acesso 2026-10-12).
- **Caminho:** base de ROM hack (assembly 68000); para nós, só referência de organização de
  dados de fase para C [dedução]. **Stack:** assembly 68000 (AS).
- **Licença:** própria: "for personal or educational purposes only, provided that proper
  attribution is given. Commercial use is strictly prohibited" ([LICENSE](https://github.com/TheBlad768/Sonic-Clean-Engine-S.C.E.-/blob/flamedriver/LICENSE), acesso 2026-10-12).
- **Atividade:** commit 2026-10-12; release v1.3 em 2026-08-06; 61 estrelas (API).
- **Situação legal:** o README aponta "ROMs" para a aba Actions, e há artefatos "ROMs-flamedriver"
  (cerca de 600 KB) gerados em 2026-10-12 ([API de artefatos](https://api.github.com/repos/TheBlad768/Sonic-Clean-Engine-S.C.E.-/actions/artifacts), acesso 2026-10-12)
  [dedução: ROMs montadas a partir da disassembly, com código e dados da Sega].
- **Reaproveitar:** a ideia de "todas as configurações da fase num lugar só" e de remover limites
  fixos (chunk ID de 1 byte) como requisito do nosso formato de fase.
- **Extensibilidade (Alta, como ROM hack):** feito para receber fases portadas de outros Sonic.
- **Riscos:** distribui ROMs montadas via Actions [dedução]; não clonar.

<a id="p-sk-proto-disasm"></a>
### Disassembly do protótipo do Sonic & Knuckles (Chainspike)

- **Link:** https://github.com/Chainspike/940525_skdisasm (e o protótipo de 1994-06-06 citado pelo Pesquisador Tecnico, não aberto)
- **O que é:** "Sonic & Knuckles (May 25, 1994 prototype) disassembly" (API).
- **Caminho:** base de C e D (comparação entre versões). **Stack:** assembly 68000.
- **Licença:** nenhuma declarada. **Atividade:** último commit 2024-12-06 [fonte antiga: 2024-12].
- **Situação legal:** não encontrada [dedução: tende a conter dados do protótipo, como a skdisasm].
- **Reaproveitar:** pouco; curiosidade histórica. **Extensibilidade:** não se aplica. **Riscos:** os da skdisasm.

<a id="p-spg-mirror"></a>
### Espelho em Markdown do Sonic Physics Guide

- **Link:** https://github.com/trentbrew/sonic-physics-guide
- **O que é:** "a complete, offline-ready Markdown documentation suite for the Sonic Physics Guide
  from Sonic Retro", com capítulos de física e um "Implementation Guide & Agent Prompt"
  ([README:3](https://github.com/trentbrew/sonic-physics-guide/blob/main/README.md?plain=1#L3), [README:64](https://github.com/trentbrew/sonic-physics-guide/blob/main/README.md?plain=1#L64), acesso 2026-10-12).
- **Caminho:** especificação para C. **Stack:** Markdown.
- **Licença:** nenhum arquivo de licença (API); a licença do texto original da Sonic Retro não foi verificada.
- **Atividade:** commit 2026-09-21; 2 estrelas (API).
- **Situação legal:** espelho de terceiros de uma wiki comunitária [terceiros].
- **Reaproveitar:** como especificação de física (o conhecimento fica com o Pesquisador Tecnico em `docs/research/`).
- **Extensibilidade:** não se aplica. **Riscos:** cópia não oficial; preferir a fonte na Sonic Retro.

<a id="p-mdcomp"></a>
### mdcomp e clownnemesis (compressão do Mega Drive)

- **Link:** https://github.com/flamewing/mdcomp ; https://github.com/Clownacy/clownnemesis
- **O que é:** "Assorted compression formats for the Sega Mega Drive" (mdcomp); "Bit-exact
  compressor and decompressor for the Nemesis file format" (clownnemesis) (API, acesso 2026-10-12).
- **Caminho:** ferramenta para C e D: ler arte e dados comprimidos da ROM do usuário em tempo de
  execução [dedução]. **Stack:** C++ (mdcomp), C (clownnemesis).
- **Licença:** mdcomp LGPL (o COPYING diz "This license does not apply to src/asm directory")
  ([COPYING](https://github.com/flamewing/mdcomp/blob/master/COPYING)); clownnemesis 0BSD ([LICENCE.txt](https://github.com/Clownacy/clownnemesis/blob/master/LICENCE.txt)) (acesso 2026-10-12).
- **Atividade:** mdcomp último commit 2025-07-24 [fonte antiga: 2025-07], release snapshot de
  2021-12; clownnemesis v1.1.1 em 2024-03-18 [fonte antiga: 2024-03] (API).
- **Situação legal:** ferramentas, sem dados. **Reaproveitar:** candidatos diretos a dependência
  (clownnemesis 0BSD é o mais livre).
- **Extensibilidade:** não se aplica. **Riscos:** LGPL do mdcomp se ligado estaticamente no WASM [dedução].

<a id="p-flamedriver"></a>
### flamedriver

- **Link:** https://github.com/flamewing/flamedriver
- **O que é:** "Upgraded S3&K sound driver" (API, acesso 2026-10-12).
- **Caminho:** referência para o áudio em C e D. **Stack:** assembly.
- **Licença:** 0BSD ([LICENSE](https://github.com/flamewing/flamedriver/blob/master/LICENSE)).
- **Atividade:** commit 2026-08-23; 22 estrelas (API).
- **Situação legal:** não encontrada. **Reaproveitar:** documentação de comportamento do driver de som.
- **Extensibilidade:** usado pela S.C.E. para ROM hacks. **Riscos:** baixo.

<a id="p-build-tools"></a>
### Ferramentas de montagem: asl-releases e p2bin

- **Link:** https://github.com/flamewing/asl-releases ; https://github.com/Clownacy/p2bin
- **O que é:** "Improved/bugfixed version of Alfred Arnold's The Macro Assembler AS"; "Tool for
  converting Macro Assembler AS code files to binaries. Intended for Sonic disassemblies" (API).
- **Caminho:** só servem para montar a disassembly (que não vamos clonar). **Stack:** C.
- **Licença:** asl-releases GPL-2.0 ([COPYING](https://github.com/flamewing/asl-releases/blob/master/COPYING)); p2bin 0BSD ([licence.txt](https://github.com/Clownacy/p2bin/blob/master/licence.txt)).
- **Atividade:** asl-releases commit 2026-10-12; p2bin commit 2026-02-26 (API, acesso 2026-10-12).
- **Situação legal:** ferramentas. **Reaproveitar:** nada no produto. **Extensibilidade:** não se aplica. **Riscos:** nenhum relevante.

<a id="p-opensoned"></a>
### opensoned

- **Link:** https://github.com/wyatt-radkiewicz/opensoned
- **O que é:** "A cross-platform open-source C implementation of SonLVL" (API, acesso 2026-10-12).
- **Caminho:** ferramenta de conteúdo. **Stack:** C. **Licença:** nenhuma declarada.
- **Atividade:** último commit 2023-09-02 ("README file") [fonte antiga: 2023-09].
- **Situação legal:** ferramenta. **Reaproveitar:** não avaliado (parece só começo de projeto [dedução]).
- **Extensibilidade:** seria ferramenta de extensão. **Riscos:** abandonado.

SonED2 (https://www.headcannon.com/hchc/SonED/): citado no README da skdisasm; não aberto, não catalogado.

<a id="p-chrono-trigger"></a>
### Chrono Trigger Reimplemented (SNES) (achado do Analista de Repositorios Open Source)

- **Link:** https://github.com/zdiemer/chrono-trigger-reimplemented
- **O que é:** "A native PC port of Chrono Trigger (SNES, USA), reimplemented in C and validated
  frame by frame against the original ROM"; "The goal is readable, hand-written C, not an
  emulator"; enquanto nem toda rotina foi portada, o código original roda num modelo de hardware
  de desenvolvimento e num interpretador 65816, "with each ported routine checked against it"
  ([README:3-12](https://github.com/zdiemer/chrono-trigger-reimplemented/blob/main/README.md?plain=1#L3-L12), acesso 2026-10-12).
- **Caminho:** C (com andaime de D: gerador de C mecânico a partir da ROM, usado só como ponto de
  partida para ports à mão). **Stack:** C; ferramentas em Python.
- **Licença:** nenhuma declarada (API, acesso 2026-10-12).
- **Atividade:** commit 2026-10-12 (`d6ab055`); criado em 2026-09-14; 2 estrelas (API).
- **Uso de IA:** CLAUDE.md na árvore do repositório (API, acesso 2026-10-12).
- **Situação legal:** "This repository contains no game data"; exige a ROM do usuário com CRC32
  e SHA-1 conferidos ([README:29-36](https://github.com/zdiemer/chrono-trigger-reimplemented/blob/main/README.md?plain=1#L29-L36), acesso 2026-10-12).
- **Reaproveitar:** o método de port incremental: interpretador como andaime, cada rotina portada
  conferida contra ele, até o interpretador sair [dedução: casa com a regra do BRIEF, porque o
  produto final não depende do emulador].
- **Extensibilidade:** não verificada. **Riscos:** projeto de um mês, sem licença, outra CPU (65816).

## 3. Só referência de teste (emuladores, Adendo 2)

| Projeto | O que é | Licença | Atividade |
|---------|---------|---------|-----------|
| [andrewnakas/mdcore](https://github.com/andrewnakas/mdcore) | "MIT-licensed Sega Mega Drive / Genesis emulator core for the browser (WebAssembly, ~77 KB, no dependencies)"; README mostra 56.776 de 57.178 quadros (99,3%) idênticos pixel a pixel ao emulador de referência ([README:113-115](https://github.com/andrewnakas/mdcore/blob/main/README.md?plain=1#L113-L115)) e expõe a RAM de trabalho do 68000 para comparação ([README:54](https://github.com/andrewnakas/mdcore/blob/main/README.md?plain=1#L54)) | MIT | v0.1.0 em 2026-10-06 |
| [nukeykt/Nuked-OPN2](https://github.com/nukeykt/Nuked-OPN2) | "Cycle-accurate Yamaha YM3438(YM2612) emulator" | LGPL-2.1 | 2023-08-10 [fonte antiga: 2023-08] |
| BlastEm | citado pelo Pesquisador Tecnico (GPL-3.0); não verificado por mim | não verificada | não verificada |

[dedução] O mdcore, por ser MIT e rodar no navegador com a RAM exposta, é bom candidato a
oráculo de testes em lockstep dentro do próprio Chrome. Pergunta para o Rodolfo: sintetizar o
YM2612 (Nuked-OPN2 ou o código de som que o A.I.R. usa) para tocar a música original conta como
"emulador" pela regra do Adendo 2, ou é um componente aceitável do jogo recriado?

## 4. Fontes desta página

Todas acessadas em 2026-10-12: as URLs de repositório, README, LICENSE e API citadas acima, e a
mensagem do Pesquisador Tecnico Mega Drive (2026-10-12), que aponta detalhes em `docs/research/*.md`.
O recurso de Web Audio citado por ele (GoogleChromeLabs/web-audio-samples, AudioWorklet) é
conhecimento técnico e fica no `docs/research/`.
