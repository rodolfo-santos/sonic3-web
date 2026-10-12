# Dossiê: mstan/Sonic3AndKnucklesRecomp

Autor: Analista de Repositorios Open Source. Data: 2026-10-12.
Commit analisado: [`6bf6fd0`](https://github.com/mstan/Sonic3AndKnucklesRecomp/commit/6bf6fd047ccccd72142bd71841d57792a5e267ff) (2026-10-03, release v0.5.2), com o submódulo do recompilador `mstan/segagenesisrecomp` fixado em [`6e1f74d`](https://github.com/mstan/segagenesisrecomp/commit/6e1f74d66252ae529752115022bb55da3bcc1689) (2026-10-03).
Método: leitura só pela API do GitHub (README, licenças, documentos, código do autor, árvore de arquivos, releases por nome e tamanho). Sem clone e sem baixar binários, porque o repositório traz a disassembly da Sega (`sonicretro/skdisasm`) como submódulo ([.gitmodules L7-9](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/.gitmodules#L7-L9), acesso 2026-10-12) e a decisão sobre acesso à disassembly está pendente (ADR-0010). Não li arquivos de disassembly, de rótulos derivados dela nem C gerado a partir da ROM.

**Veredito: INSPIRAÇÃO** (não FORK).
Para o O1 (rodar no Chrome), o projeto só gera executáveis nativos x64 e o código que roda o jogo é uma tradução automática da ROM rodando sobre uma camada genérica de hardware do Mega Drive (VDP, barramento, YM2612, SN76489, Z80 interpretado), que é exatamente o caso que a REG-06 e o BRIEF proíbem; além disso, qualquer build web publicada carregaria código traduzido da ROM, o que esbarra na REG-01. Para o O2 (repositório extensível), fases, personagens e objetos não existem como dados ou módulos: só dá para estender com ganchos em C presos a endereços da ROM ou editando a disassembly. Vale muito como referência de verificação (paridade quadro a quadro, replays, hashes de RAM/VRAM) e de como decodificar assets da ROM do usuário em tempo de execução, sem copiar código (licença PolyForm Noncommercial).

---

## 1. Ficha

| Campo | Valor | Evidência |
|-------|-------|-----------|
| O que é | Recompilação estática (68000 para C) de Sonic 3, Sonic & Knuckles e Sonic 3 & Knuckles, com executável nativo | [README L3-6](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L3-L6) (acesso 2026-10-12) |
| Caminho do BRIEF | D (decompilação/recompilação) com hardware emulado por baixo | seção 2 deste dossiê |
| Linguagem e stack | C11, CMake, SDL2; Python para ferramentas e testes | [README L57-63](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L57-L63); [README do motor L84](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/README.md#L84) (acesso 2026-10-12) |
| Licença do repositório | PolyForm Noncommercial 1.0.0 (o GitHub mostra `NOASSERTION`) | [LICENSE.md L1](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/LICENSE.md#L1), [L31-33](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/LICENSE.md#L31-L33); `gh api repos/mstan/Sonic3AndKnucklesRecomp` (acesso 2026-10-12) |
| Licença do recompilador e do núcleo 68k | PolyForm Noncommercial 1.0.0, "Copyright (c) 2026 Matthew Stan" | [LICENSE-recompiler L1-5](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/LICENSE-recompiler#L1-L5); `m68k-recomp-core` LICENSE e PROVENANCE.md no commit `6765297` (acesso 2026-10-12) |
| Dependências de terceiros | ymfm (BSD-3-Clause), superzazu/z80 (MIT), clowncommon (ISC), minicoro (Unlicense ou MIT-0), SDL2 (zlib), tomlc99 (MIT), recomp-net (MIT); launcher recomp-ui (MIT, com Dear ImGui, stb, tinyfiledialogs, fonte Lato OFL) | [THIRD-PARTY-LICENSES.md L10-19 e L42-47](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/THIRD-PARTY-LICENSES.md#L10-L19) (acesso 2026-10-12) |
| AGPL (clownmdemu) | Removido do motor em 2026-07-27; "Current source, recompiler, and native release paths contain no clownmdemu, clown68000, or clownz80 dependency". O README do jogo ainda cita o clownmdemu como dependência de desenvolvimento (texto desatualizado) | [CLAUDE.md do motor L12-17](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/CLAUDE.md#L12-L17); [THIRD-PARTY-LICENSES.md L3-6](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/THIRD-PARTY-LICENSES.md#L3-L6); contra [README do jogo L50-55 e L74-76](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L50-L55) (acesso 2026-10-12) |
| ROM no repositório | Não: ROMs ignoradas pelo git, fornecidas pelo usuário; C gerado é saída de build ignorada | [README L63 e L87-89](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L63); [CLAUDE.md L33-35](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/CLAUDE.md#L33-L35) (acesso 2026-10-12) |
| Conteúdo derivado da Sega no repositório | Submódulo `game/skdisasm` (disassembly); arquivos de rótulos, tabelas de salto e endereços extraídos da disassembly (`*.disasm_labels*.toml`, `*.code_addrs.txt`, `annotations_from_disasm.csv`, `ghidra/annotations/*.json`, cerca de 6 MB no total) | árvore em `6bf6fd0` via `gh api .../git/trees/6bf6fd0...?recursive=1`; [provenance.json](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/ghidra/annotations/provenance.json) (acesso 2026-10-12) |
| Roda no navegador | Não. Plataformas: Windows (MSVC), macOS, Linux. Nenhum alvo Emscripten; a única menção a Emscripten é a documentação do SDL2 vendorizado | [README do motor L72-80](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/README.md#L72-L80); árvore do motor em `6e1f74d` (acesso 2026-10-12) |
| Estado de jogo | Sonic 3 sozinho: "Playable bring-up (Angel Island, saves)"; S&K sozinho: "Bring-up"; S3&K combinado: "Scaffold / early bring-up" (tabela de 2026-09-28, possivelmente desatualizada: as notas da v0.5.2 citam rotas de Angel Island, Mushroom Hill e IceCap) | [README L44-48](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L44-L48); [README L17-18](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L17-L18); [release/v0.5.2.md L35-37](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/release/v0.5.2.md#L35-L37) (acesso 2026-10-12) |
| Atividade | Criado 2026-05-29; último push 2026-10-03; 79 commits, 1 contribuidor (mstan); 11 estrelas, 1 fork; 8 PRs (6 fechados, 2 abertos). Motor: último push 2026-10-08, contribuidores mstan (309), TechnicallyComputers (13), nickclyde (7), 43 estrelas | `gh api repos/mstan/Sonic3AndKnucklesRecomp`, `/contributors`, `/issues?state=all`; `gh api repos/mstan/segagenesisrecomp/contributors` (acesso 2026-10-12) |
| Releases | 9 releases de 2026-05-31 a 2026-10-03; v0.5.2 traz 3 ZIPs Windows (8,4 MB a 16,6 MB), 3 AppImages Linux (14,8 MB a 22,7 MB) e `SHA256SUMS.txt` | [Releases](https://github.com/mstan/Sonic3AndKnucklesRecomp/releases) via `gh api .../releases` (acesso 2026-10-12) |
| Uso de IA | Declarado: comunidade "R.A.I.D. Retro AI Development"; CLAUDE.md como ponto de entrada de sessões do Claude Code; 36 dos 79 commits com `Co-Authored-By: Claude` | [README L218-221](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L218-L221); [CLAUDE.md do motor L3-5](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/CLAUDE.md#L3-L5); commit [`bf4819f`](https://github.com/mstan/Sonic3AndKnucklesRecomp/commit/bf4819fbc51d53d336f323cd0d38adf7c4158da6) (acesso 2026-10-12) |

## 2. Arquitetura

**O que é traduzido e o que é emulado.**

- O código 68000 do cartucho é traduzido para C pelo recompilador; o resultado (38 arquivos por modo) é gerado na hora do build a partir da ROM do usuário e não é versionado ([README L87-89](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L87-L89); [docs/REPOSITORY_OWNERSHIP.md L40-42](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/docs/REPOSITORY_OWNERSHIP.md#L40-L42), acesso 2026-10-12).
- Quando o despacho estático não acha a função, um interpretador 68000 próprio ("Clean-room Tier-3 interpreter") executa o trecho ([README do motor L18](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/README.md#L18), acesso 2026-10-12).
- Todo o hardware em volta é emulado por código do próprio autor ou de terceiros: "Own VDP, bus, scheduler, YM2612, SN76489, and Z80 integration" ([README do motor L19](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/README.md#L19)); o pacote de release descreve "clean-room VDP/bus/scheduler, ymfm FM synthesis, clean-room SN76489 PSG" ([release/README.txt L4-6](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/release/README.txt#L4-L6)). Arquivos: `runner/video/genesis_vdp.c`, `genesis_bus.c`, `genesis_machine.c`, `runner/audio/ym2612_ymfm.cpp`, `runner/audio/sn76489.c`, `runner/external/superzazu` (acesso 2026-10-12).
- O Z80 de som roda interpretado (superzazu/z80) e executa o driver de som original copiado da ROM; há um backend experimental de recompilação estática do Z80, cuja captura e C gerado "contain ROM-derived data and remain uncommitted" ([README L115-136](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L115-L136), acesso 2026-10-12).
- Conclusão [dedução]: é tradução do 68000 com o hardware do Mega Drive emulado por baixo, o caso descrito no BRIEF como "perto demais de um emulador" (`docs/BRIEF.md:43-46`). A diferença em relação a um emulador comum é que a CPU principal não é interpretada.

**Separação motor e jogo.** O motor (`segagenesisrecomp`) só pode expor contratos genéricos; tudo que é do jogo fica no repositório do jogo, e o código compartilhado não pode conter endereços literais de RAM nem nomes de função de um jogo ([PRINCIPLES.md #21, L318-340](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/PRINCIPLES.md#L318-L340), acesso 2026-10-12). O repositório do jogo fornece:

- `game/<modo>/game.toml`: configuração do recompilador por modo, com seções `[game]`, `[ram_layout]`, `[functions]` e dezenas de `[[widescreen_site]]` ([game/sonic3k/game.toml L33, L93, L112, L119](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/game/sonic3k/game.toml#L33), acesso 2026-10-12).
- `game/<modo>/<modo>_spec.c`: adaptador com pontos de entrada, rotinas de interrupção e leitura de RAM, todos por endereço da ROM ([game/sonic3/sonic3_spec.c L1-14 e L39-47](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/game/sonic3/sonic3_spec.c#L1-L14), acesso 2026-10-12).
- `game/common/`: renderizador próprio da família Sonic 3 para tela larga (`sonic3_video.c`), mods e decodificadores de arte que leem a ROM do usuário ([CLAUDE.md L13-27](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/CLAUDE.md#L13-L27), acesso 2026-10-12).

**Onde ficam fases, personagens, objetos e física.** Dentro do código traduzido da ROM, nos mesmos lugares do jogo original: não há pasta de fases, de personagens nem registro de objetos. A física do Sonic e do Knuckles é a rotina original traduzida (por exemplo, o mod Knuckles & Knuckles chama a rotina original `Obj_Knuckles` para cada cópia, [docs/KNUCKLES_ARMY.md L24-29](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/docs/KNUCKLES_ARMY.md#L24-L29), acesso 2026-10-12). Grau de orientação a dados: baixo para conteúdo de jogo [dedução]; alto só para a configuração do recompilador (TOML).

## 3. Como adicionar uma fase, um personagem e uma mecânica nesse código

Nenhum dos três tem um caminho de "adicionar conteúdo" documentado. O que o código mostra:

- **Fase.** Duas formas, ambas fora do critério EXT-03: (a) editar a disassembly, montar uma ROM nova e recompilar, o que é ROM hacking (fora do escopo pelo `docs/PRODUCT.md`, seção 8); (b) escrever código C no motor que lê a fase de outra ROM. O PR aberto #2 faz isso: uma "trilogy campaign" com Green Hill (Sonic 1) e Emerald Hill (Sonic 2) usando "Original donor stage art/animation/palettes and music" lidos das ROMs doadoras, num branch do motor ([PR #2](https://github.com/mstan/Sonic3AndKnucklesRecomp/pull/2), acesso 2026-10-12). Não existe formato de fase próprio.
- **Personagem.** O único exemplo é o mod Knuckles & Knuckles: código C do host que cria objetos extras na RAM do jogo, chama a rotina original do Knuckles e intercepta rotinas de colisão em "sites" gerados a partir da listagem da disassembly (`tools/gen_knuckles_army_sites.py --listing <sonic3k.lst>`) ([docs/KNUCKLES_ARMY.md L22-45](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/docs/KNUCKLES_ARMY.md#L22-L45), acesso 2026-10-12). Um personagem com física e sprites próprios exigiria reescrever em C, no host, o que o jogo faz em 68000, presos a endereços de RAM e da ROM [dedução].
- **Mecânica.** Mesmo padrão: gancho em C num endereço da ROM declarado no `game.toml` ou no `spec.c`, registrado no launcher como "feature" de mod ([game/common/sonic3_mods.c L1-3 e L97-120](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/game/common/sonic3_mods.c#L1-L3), acesso 2026-10-12). Não há registro de objetos posicionáveis pelos dados de uma fase.

O sistema de mods (pacote, feature, opções, exclusão mútua entre mods de personagem, persistência em `<modo>-mods.ini`) é bem desenhado como interface de usuário, mas não como ponto de extensão de conteúdo [dedução].

## 4. Esforço para levar ao Chrome

- **Técnico** [dedução]: faltaria um alvo Emscripten; trocar o escalonador de fibras (Win32 Fibers ou `ucontext`, [README do motor L74-77](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/README.md#L74-L77)) por fibras do Emscripten ou Asyncify; desligar o servidor TCP de depuração (`runner/cmd_server.c`); trocar arquivos de ROM, SRAM e configurações por IndexedDB ou OPFS; usar o SDL2 do Emscripten. Ordem de grandeza: semanas para um dev experiente, sem medição.
- **Bloqueio de propriedade intelectual** [dedução]: o C gerado "is a machine translation of ROM code. The project's own license cannot grant rights to third-party game code" ([THIRD-PARTY-LICENSES.md L55-56](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/THIRD-PARTY-LICENSES.md#L55-L56), acesso 2026-10-12). Um `.wasm` publicado conteria esse código; gerar no navegador do usuário exigiria rodar o recompilador e um compilador C no navegador. Só a opção "build local de quem tem a ROM, sem publicar" (ADR-0012 opção 2) evitaria o problema.
- **Bloqueio de produto**: mesmo rodando no Chrome, continuaria sendo tradução do 68000 sobre hardware emulado (REG-06).

## 5. Riscos de licença e de propriedade intelectual

| Risco | Gravidade | Evidência |
|-------|-----------|-----------|
| Binários das releases contêm código traduzido da ROM da Sega (o próprio motor reconhece que o C gerado é tradução da ROM) | alta para quem redistribui | [THIRD-PARTY-LICENSES.md L53-56](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/THIRD-PARTY-LICENSES.md#L53-L56); [Releases](https://github.com/mstan/Sonic3AndKnucklesRecomp/releases) (acesso 2026-10-12). O pacote afirma "contains NO game data" ([release/README.txt L10](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/release/README.txt#L10)), mas isso se refere a ROM e arte, não ao código traduzido [dedução] |
| Fork herda o submódulo `skdisasm` e cerca de 6 MB de rótulos, endereços e anotações extraídos da disassembly | alta para REG-01 | [.gitmodules L7-9](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/.gitmodules#L7-L9); árvore em `6bf6fd0` (acesso 2026-10-12) |
| Arte de capa na raiz (`boxart-sonic3.png`, `boxart-sonic3k.png`, `boxart-sonick.png` e `.tga`), origem não declarada; pode ser arte da Sega | a verificar | commit [`b01bccb`](https://github.com/mstan/Sonic3AndKnucklesRecomp/commit/b01bccb56dfa20726107436b387c9c4af81fe115) só diz "per-variant box art" (acesso 2026-10-12); não abri as imagens |
| PolyForm Noncommercial: compatível com projeto não comercial, mas não é licença de código aberto da OSI, proíbe sublicenciar e exige repassar os termos | média (REG-02) | [LICENSE.md L17-19 e L47-49](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/LICENSE.md#L17-L19) (acesso 2026-10-12) |
| O autor oferece licença comercial à parte ("For commercial licensing inquiries, contact: https://1379.tech"), sinal de que pode haver mudança de licença em versões futuras [dedução] | baixa | [LICENSE-recompiler L96-100](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/LICENSE-recompiler#L96-L100) (acesso 2026-10-12) |
| Ponto positivo: assets extras (arte do Knuckles no título, fundos para tela larga) são decodificados da ROM do usuário em tempo de execução, sem arte embutida no repositório | n/a | [game/common/sonic3_knuckles_art.c L1-4 e L10](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/game/common/sonic3_knuckles_art.c#L1-L10); [game/common/CUSTOM-VIDEO.md L39-43](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/game/common/CUSTOM-VIDEO.md#L39-L43) (acesso 2026-10-12) |

Observação: a lista do Pesquisador de Benchmark (2026-10-12) cita "deps dev AGPL (clownmdemu)". No commit do motor fixado aqui isso já não vale: o clownmdemu foi removido em 2026-07-27 ([CLAUDE.md do motor L12-17](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/CLAUDE.md#L12-L17)); o README do jogo é que ficou desatualizado.

## 6. Avaliação contra a régua do `docs/PRODUCT.md`

Nota 2 = atende com o que existe ou trabalho previsível; 1 = trabalho grande ou risco alto; 0 = não atende ou só atende contrariando regra. A pergunta é: "se o nosso repositório fosse um fork deste".

| Id | Nota | Justificativa |
|----|------|---------------|
| JOG-09 (comportamento igual) | 2 | O código do jogo é o original traduzido, então a paridade vem por construção; o projeto já mede hashes de estado e de áudio em 6000 quadros e RAM/VRAM byte a byte ([release/v0.5.2.md L29-31](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/release/v0.5.2.md#L29-L31); [CUSTOM-VIDEO.md L77-81](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/game/common/CUSTOM-VIDEO.md#L77-L81), acesso 2026-10-12). Ressalva: só no nativo, não no Chrome |
| EXT-01 (núcleo separado de conteúdo) | 0 | Existe separação motor e jogo (PRINCIPLES #21), mas fases, personagens e objetos estão misturados no código traduzido da ROM; não há como testar "o núcleo não importa fase concreta" |
| EXT-03 (fase como dados) | 0 | Só via ROM hacking ou código C no motor lendo ROM doadora (PR #2) |
| EXT-04 (personagem como módulo) | 0 | Único exemplo reutiliza a rotina original do Knuckles com ganchos por endereço (KNUCKLES_ARMY.md L22-45) |
| EXT-05 (mecânica como objeto registrado) | 0 | Ganchos em endereços da ROM; não há registro de objetos posicionáveis por dados |
| REG-01 (nada da Sega) | 0 | Fork traria o submódulo `skdisasm` e rótulos derivados; build web publicada distribuiria código traduzido da ROM; arte de capa a verificar |
| REG-02 (não comercial, licença compatível) | 1 | PolyForm Noncommercial e dependências permissivas são compatíveis com uso não comercial, mas a licença não é aberta, proíbe sublicenciar e amarra todo o nosso código derivado a ela |
| REG-06 (não é emulador) | 0 | VDP, barramento, escalonador, YM2612, SN76489 e Z80 são emulação genérica do hardware sob o 68000 traduzido (README do motor L19); é o caso proibido pelo BRIEF (`docs/BRIEF.md:43-46`) |

Pelo item 5 da régua (corte), nota 0 em requisito obrigatório impede recomendar como produto sozinho.

## 7. O que estudar (INSPIRAÇÃO, sem copiar código)

Regra: nada deste repositório entra no nosso (licença PolyForm Noncommercial e derivação da disassembly). Estudar, descrever com nossas palavras em `docs/`, citar arquivo e linha.

1. **Harness de verificação para o JOG-09 e para o papel de Engenheiro de Verificacao** (`docs/team/roles/verification-engineer.md`):
   - demo de atração (attract demo) usada como teste de paridade sem entrada humana ([ISSUES.md L16-23](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/ISSUES.md#L16-L23));
   - replays de entrada versionados (`tests/regression/*.input`, poucos KB cada, sem dado da Sega) e harnesses Python que comparam RAM, VRAM e PNG por checkpoint ([CUSTOM-VIDEO.md L72-81](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/game/common/CUSTOM-VIDEO.md#L72-L81));
   - procura do primeiro quadro divergente entre duas execuções e anel de estado sempre ligado com comandos TCP ([COSIM.md L1-34](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/COSIM.md#L1-L34); [PRINCIPLES.md #17 e #22](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/PRINCIPLES.md#L230));
   - checagem de release que compara hashes de estado e áudio entre plataformas ([RELEASING.md L45-52](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/RELEASING.md#L45-L52)).
   Todos acesso 2026-10-12.
2. **Assets lidos da ROM do usuário em tempo de execução**, com decodificador com checagem de limites e hash opcional dos assets: modelo para REG-01 e EXT-09 ([CUSTOM-VIDEO.md L39-43](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/game/common/CUSTOM-VIDEO.md#L39-L43), acesso 2026-10-12).
3. **Identificação da ROM** por CRC32, MD5, tamanho e código de produto do cabeçalho (`GM MK-1079 -00` para Sonic 3): insumo para JOG-02 e D-P2 ([README L81-85](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L81-L85); [tools/release/modes.json](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/tools/release/modes.json), acesso 2026-10-12).
4. **Regra de fronteira motor e jogo** (nada de endereço literal no código compartilhado) como inspiração para o teste de dependências do EXT-01 ([PRINCIPLES.md L335-340](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/PRINCIPLES.md#L335-L340), acesso 2026-10-12).
5. **Fluxo de trabalho com IA**: CLAUDE.md por repositório, PRINCIPLES.md como fonte única de regras e a regra "o usuário verifica de ponta a ponta antes de declarar pronto" ([PRINCIPLES.md #25, L403-412](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/PRINCIPLES.md#L403-L412), acesso 2026-10-12). Útil para o `docs/ai/AI_PLAYBOOK.md`.
6. **Possível ferramenta de referência nos testes** (ADR-0011): como recompilação fiel ao 68000, o executável poderia servir de segunda referência ao lado do emulador escolhido, mas a fidelidade de vídeo e som depende do VDP e dos chips próprios do autor, que não são referência de hardware [dedução]. Rodar o binário exige aprovação do Rodolfo (ADR-0003).

Acompanhamento: sem fork, então sem sincronização. Sugestão: reler releases e o `CLAUDE.md` do motor a cada rodada de pesquisa, citando sempre o SHA lido.

## 8. Evidências

Todas com acesso em 2026-10-12, lidas pela API do GitHub. Nenhuma tem mais de 12 meses.

- Repositório: https://github.com/mstan/Sonic3AndKnucklesRecomp (metadados, contributors, issues e PRs via `gh api`)
- README: https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md
- LICENSE.md: https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/LICENSE.md
- CLAUDE.md: https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/CLAUDE.md
- .gitmodules: https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/.gitmodules
- FEATURES.md (de 2026-05-31; descreve a arquitetura antiga com clownmdemu): https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/FEATURES.md
- ISSUES.md: https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/ISSUES.md
- RELEASING.md: https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/RELEASING.md
- release/README.txt e release/v0.5.2.md: https://github.com/mstan/Sonic3AndKnucklesRecomp/tree/6bf6fd047ccccd72142bd71841d57792a5e267ff/release
- docs/KNUCKLES_ARMY.md e docs/REPOSITORY_OWNERSHIP.md: https://github.com/mstan/Sonic3AndKnucklesRecomp/tree/6bf6fd047ccccd72142bd71841d57792a5e267ff/docs
- game/common/CUSTOM-VIDEO.md, sonic3_mods.c, sonic3_knuckles_art.c: https://github.com/mstan/Sonic3AndKnucklesRecomp/tree/6bf6fd047ccccd72142bd71841d57792a5e267ff/game/common
- game/sonic3/sonic3_spec.c e game/sonic3k/game.toml: https://github.com/mstan/Sonic3AndKnucklesRecomp/tree/6bf6fd047ccccd72142bd71841d57792a5e267ff/game
- ghidra/annotations/provenance.json: https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/ghidra/annotations/provenance.json
- Releases (nomes e tamanhos, sem download): https://github.com/mstan/Sonic3AndKnucklesRecomp/releases
- PR #2 (trilogy campaign): https://github.com/mstan/Sonic3AndKnucklesRecomp/pull/2
- Commit com coautoria do Claude: https://github.com/mstan/Sonic3AndKnucklesRecomp/commit/bf4819fbc51d53d336f323cd0d38adf7c4158da6
- Motor, README: https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/README.md
- Motor, CLAUDE.md: https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/CLAUDE.md
- Motor, PRINCIPLES.md: https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/PRINCIPLES.md
- Motor, COSIM.md: https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/COSIM.md
- Motor, THIRD-PARTY-LICENSES.md: https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/THIRD-PARTY-LICENSES.md
- Motor, LICENSE-recompiler: https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/LICENSE-recompiler
- Núcleo 68k, LICENSE e PROVENANCE.md: https://github.com/mstan/m68k-recomp-core/tree/67652972e7f2d26538b509c6db8b754fbb4dcc85
- Licenças de recomp-ui, rbengine e recomp-net (MIT): `gh api repos/RetroPortingToolKit/<repo>`

## 9. Pendências e perguntas

1. **Arte de capa** (`boxart-*.png` e `.tga` na raiz): origem não declarada. Não abri as imagens. Se forem arte da Sega, é mais um motivo contra fork. Só importa se alguém propuser fork; para INSPIRAÇÃO, não precisa resolver.
2. **Estado real do Sonic 3 sozinho**: a tabela do README (2026-09-28) diz "Playable bring-up (Angel Island, saves)", mas as notas da v0.5.2 citam IceCap. Saber até onde o jogo vai exigiria rodar o binário, o que depende de aprovação do Rodolfo (ADR-0003). Não muda o veredito.
3. **Uso como ferramenta de referência nos testes** (ADR-0011): vale a Gerente de Engenharia considerar este executável como segunda referência só para lógica de jogo (posições, velocidades, anéis), nunca para vídeo e som. Decisão de instalação é do Rodolfo.
4. **Correção para o benchmark**: o clownmdemu (AGPL) saiu do motor em 2026-07-27. Avisar o Pesquisador de Benchmark (`docs/benchmark/BENCHMARK.md`, linha do Sonic3AndKnucklesRecomp).
