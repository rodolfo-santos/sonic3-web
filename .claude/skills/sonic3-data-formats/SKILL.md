---
name: sonic3-data-formats
description: Formatos de dados e estrutura interna do Sonic 3 e do Sonic 3 & Knuckles para o projeto, a partir de docs/research/sonic3-internals.md e docs/research/extensibility.md. Cobre identificação da ROM do usuário (cabeçalho, série, checksum, hashes, imagem combinada), lock-on, compressão (Kosinski, Kosinski Moduled, Nemesis, Enigma), dados de fase (tiles, blocos 16x16, chunks 128x128, layout, colisão e height maps, objetos, anéis, paletas, PLC e DPLC, eventos), tabela de status dos objetos (SST), física do jogador, save (FRAM), driver de som SMPS, efeitos de H-INT e os limites que um formato próprio pode relaxar. Inclui como consultar o clone local da disassembly em .scratch/clones/ e quem pode fazer isso. Use quando for ler ou extrair dados da ROM do usuário, escrever descompressor, leitor de fase ou carregador, montar mapa de RAM, desenhar formato próprio de conteúdo ou decidir limites de fase, objeto ou personagem. Números do console ficam em megadrive-hardware-reference; escrever especificação a partir da disassembly fica em clean-room-spec.
---

# Formatos de dados do Sonic 3

Fontes: `docs/research/sonic3-internals.md` e `docs/research/extensibility.md` (dono: Pesquisador
Tecnico Mega Drive; disassembly citada no commit `73de97c` da skdisasm; acessos de 2026-10-12).
Esta skill é um mapa e um resumo; leia o trecho indicado antes de implementar. Quando existir
`docs/specs/` para o assunto, a especificação do Analista de Disassembly prevalece para quem
implementa (`docs/KICKOFF.md:20-21`).

## Primeiro: quem pode ler o quê

- **Quem implementa** (Plataforma Web, Engine, Verificacao) lê `docs/specs/` e `docs/research/`, mas
  **não abre** os links da skdisasm que aparecem nesses documentos nem o clone local (ADR-0010,
  `docs/DECISIONS.md:258-262`). As descrições em prosa e os números citados nos documentos podem
  ser usados.
- **Quem pode ler o clone:** o Analista de Disassembly e, para pergunta de pesquisa, o Pesquisador
  Tecnico Mega Drive (mesma linha). Veja a seção "Clone local" no fim.
- Ninguém copia código, comentário ou tabela de dados da disassembly para o repositório
  (`docs/KICKOFF.md:243-244`).

## Mapa: onde está cada formato

| Tema | `sonic3-internals.md` | `extensibility.md` |
|------|-----------------------|--------------------|
| Estado da disassembly (completude, rotulagem, licença) | 57-121 | 47 |
| Partes mais difíceis de reproduzir (timing, RNG, física, áudio, H-INT, lock-on) | 184-227 | |
| Produtos, versões e identificação da ROM | 250-319 | |
| Estrutura da ROM e organização da skdisasm | 321-395 | 59 |
| Lock-on e S3&K | 397-478 | |
| Compressão | 480-559 | 91 |
| Fase: hierarquia, layout, colisão, objetos e anéis, paletas, arte, eventos | 561-665 | 52-143 |
| Objetos (SST, ciclo de vida, mapeamentos, ordem do laço da fase) | 667-746 | 192-233 |
| Física e colisão do jogador; personagens | 748-835 | 145-190 |
| Save | 837-905 | |
| Música e driver de som | 907-968 | |
| Efeitos de VDP e truques | 970-1035 | |
| Modos de jogo e conteúdo | 1037-1075 | |
| Fixo pelo hardware versus convenção do jogo | | 125-143, 176-190, 221-233, 285-315 |
| Perguntas em aberto | 237-247, 1077-1112 | 317-332 |

## Resumo dos formatos

Cada item repete o documento; a fonte primária está na linha citada.

- **Identificação da ROM.** Cabeçalho em $100-$1FF; a série em $180 distingue Sonic 3 de S&K; o
  checksum de 16 bits fica em $18E; o SHA-1 distingue a região; as três versões regionais do
  Sonic 3 têm hashes diferentes, então extração por endereço fixo precisa ser validada por versão
  (`sonic3-internals.md:262-305`). O carregador aceita imagem combinada de 4 MB ou dois arquivos de
  cartucho (ADR-0018, regra 7, `docs/DECISIONS.md:533-535`).
- **Hierarquia da fase.** Tile 8x8 de 4 bits por pixel; bloco 16x16 com 4 entradas de tilemap;
  chunk 128x128 com 64 entradas de 2 bytes (índice de bloco de 10 bits, flips, 2 bits de solidez
  para cada um dos dois caminhos); layout com cabeçalho de 8 bytes, ponteiros de linha e 1 byte por
  chunk (`extensibility.md:56-58`, `:63-65`; `sonic3-internals.md:574-586`).
- **Limites de convenção** (não de hardware): 256 chunks e 768 blocos por fase, 32 linhas de chunks
  (4.096 px de altura), 511 ou 512 anéis por ato (divergência aberta entre
  `sonic3-internals.md:591` e `extensibility.md:78`), 110 slots de objeto de $4A bytes, IDs de objeto de 1 byte
  (`extensibility.md:45`, `:56`, `:65`, `:78`). Numa engine própria podem ser relaxados
  (`extensibility.md:46`).
- **Colisão.** Dois caminhos por bloco; tiles de colisão globais com 16 alturas e um ângulo cada;
  ângulo 255 é flag de encaixe no múltiplo de 90 graus; formatos intercalado (S&K) e não intercalado
  (Sonic 3) (`sonic3-internals.md:598-614`; `extensibility.md:70-72`).
- **Objetos e anéis no layout.** Objeto em 6 bytes (X, Y de 12 bits com 3 flags, ID, subtipo; fim
  em X = $FFFF); anel em 4 bytes (X e Y), lista com registro zerado no início e $FFFF no fim
  (`extensibility.md:77-78`).
- **SST.** $4A bytes por objeto, 110 posições, ponteiro de código no deslocamento $00, posição em
  $10 e $14, velocidades em $18 e $1A, ângulo em $26 (256 unidades por volta), subtipo em $2C
  (`sonic3-internals.md:669-688`).
- **Ordem do laço da fase.** Define em que quadro cada efeito aparece; reproduzir a ordem é condição
  para bater quadro a quadro (`sonic3-internals.md:727-733`).
- **Compressão.** Kosinski (LZSS com descrição de 16 bits) para blocos, chunks e driver; Kosinski
  Moduled (módulos de $1000 bytes) para arte de fase; Nemesis para arte por PLC; Enigma para mapas
  de tela; layout e índices de colisão sem compressão (`sonic3-internals.md:482-541`). A
  implementação aberta mdcomp é LGPL-3.0: reaproveitar código exige cumprir a licença
  (`sonic3-internals.md:543-554`); o padrão do projeto é escrever o descompressor a partir da
  especificação, com vetores de teste escritos à mão (`docs/KICKOFF.md:168-169`, `:219-220`).
- **Física.** Valores básicos conferidos no Sonic Physics Guide e na skdisasm, e a representação
  numérica (1 pixel = 256 subpixels; ângulos de 256 unidades) em `sonic3-internals.md:759-782`.
  Para implementar, use a skill `fixed-point-physics-ts`.
- **Save.** FRAM no cartucho do Sonic 3, 1 KB em bytes ímpares, blocos com checksum e cópia de
  segurança; o S3&K migra o save do Sonic 3 (`sonic3-internals.md:849-878`). Divergência aberta
  sobre o tamanho real (`sonic3-internals.md:1081-1082`).
- **Música.** Driver "Modified SMPS Z80 Type 2 DAC", carregado na RAM do Z80; até 6 FM e 3 PSG, ou
  1 DAC, 5 FM e 3 PSG (`sonic3-internals.md:909-923`). O formato detalhado das músicas ainda não
  foi lido (`sonic3-internals.md:1100-1101`). Rodar esse driver num Z80 emulado é proibido
  (ADR-0014); o tocador é reescrito como código nosso.
- **Efeitos de H-INT.** Água (troca de cores na linha da água), tela dividida da competição; o
  tratador é trocado em tempo de execução (`sonic3-internals.md:970-980`). No produto viram
  parâmetros de renderização por linha (`sonic3-internals.md:215`).

## Como usar os dados no produto

1. Os dados originais vêm da ROM do usuário, lidos no navegador em tempo de execução. Endereços e
   formatos documentados podem ser usados; tabelas de dados não são copiadas para o repositório
   (ADR-0010, `docs/DECISIONS.md:263-266`).
2. Identifique a ROM por hash antes de usar qualquer endereço fixo (`sonic3-internals.md:301-305`).
   No navegador, `SubtleCrypto.digest` faz SHA-1 e SHA-256, mas não MD5 nem CRC32
   (`docs/research/web-platform.md:460-464`).
3. Testes usam dados sintéticos feitos pelo time, nunca extraídos de ROM nem copiados da
   disassembly (ADR-0018, regra 2, `docs/DECISIONS.md:520-522`).
4. Conteúdo novo do Rodolfo usa formato próprio e aberto, sem os formatos comprimidos de 1994, e
   sem herdar os limites de convenção (`sonic3-internals.md:557-559` e `:661-665`, ambos
   `[dedução]` do pesquisador).
5. Se a pergunta está nas listas de perguntas em aberto, diga isso na entrega em vez de escolher um
   valor.
6. No código, a leitura do conteúdo original (identificação, descompressores, leitores de formato e
   adaptadores que registram as zonas e os objetos originais no núcleo) fica em `src/original/`, que só
   importa `src/core/` (ADR-0019, `docs/DECISIONS.md:679` e `:688-692`). Esse código só entra depois de
   aberto o portão "harness verde" (ADR-0021); as especificações não esperam o portão.
7. Em teste com ROM, a ROM entra no container só montada em modo somente leitura, a partir de um
   caminho fora do repositório (ADR-0020, regra 4, `docs/DECISIONS.md:576-578`).

## Clone local da disassembly (só Analista de Disassembly e Pesquisador Tecnico)

- **Situação em 2026-10-12:** `/Users/rodolfo/sonic3-web/.scratch/clones/` existe e está vazio
  (conferido com `ls`). O clone é a tarefa D1 do Analista de Disassembly, registrado em
  `docs/specs/SOURCES.md` (`docs/KICKOFF.md:161-163`).
- **Como é feito** (ADR-0010, `docs/DECISIONS.md:239-254`): clone sem blobs e checkout esparso só
  de texto (`*.asm`, `*.md`, `*.txt`), no commit fixo `73de97c`. Aceite: nenhum arquivo fora dessas
  extensões e nenhum blob local de 2.097.152 bytes (o tamanho das ROMs).
- **Antes de ler:** confira o commit com
  `git -C /Users/rodolfo/sonic3-web/.scratch/clones/skdisasm rev-parse --short HEAD` (tem de ser
  `73de97c`; outro commit só com motivo registrado em `docs/specs/SOURCES.md`).
- **Como procurar:** `grep -n` ou `rg -n` sobre os arquivos do diretório, e leitura com `offset` e
  `limit` (o `sonic3k.asm` tem 203.832 linhas, `sonic3-internals.md:348`). Arquivos principais:
  `sonic3k.asm` (S&K e S3&K), `s3.asm` (Sonic 3 sozinho), `sonic3k.constants.asm` (RAM, campos de
  objeto, SRAM), `sonic3k.macros.asm`, `Sound/Z80 Sound Driver.asm` e os `.asm` de ponteiros em
  `Levels/Misc/` (`sonic3-internals.md:346-358`). As linhas do clone no commit `73de97c` são as
  mesmas dos links do GitHub citados nos documentos [dedução: mesmo commit].
- **Não rode** comando git que leia objetos ausentes (`git log -p`, `git show`, `git diff`,
  checkout de outra pasta): num clone parcial o git busca no remoto o objeto que falta, e isso
  poderia baixar dados do jogo (`docs/DECISIONS.md:254`;
  [git partial clone](https://git-scm.com/docs/partial-clone), acesso 2026-10-12).
- **Nunca execute** nada do clone (a skdisasm traz executáveis) e nunca copie arquivo do clone para
  fora de `.scratch/` (`docs/BRIEF.md:93-99`).
- Cite sempre `arquivo:linha@73de97c`. O que você aprende vira especificação pela skill
  `clean-room-spec`.
