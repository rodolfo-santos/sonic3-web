# Sonic 3: estrutura interna (ROM, dados, motor, save e som)

Dono: Pesquisador Tecnico Mega Drive. Rodada 1 (discovery). Atualizado em 2026-10-12.
Escopo: o que se sabe sobre como o Sonic the Hedgehog 3, o Sonic & Knuckles e a combinação
Sonic 3 & Knuckles (S3&K) funcionam por dentro, para orientar os caminhos B, C e D do brief.
O caminho A (emulação) foi descartado pelo Rodolfo em 2026-10-12
([BRIEF.md](../BRIEF.md), seção "Caminhos candidatos"); aqui
emuladores aparecem só como fonte de especificação ou ferramenta de referência para testes.

## Sumário

- Sonic 3 (cartucho de 2 MB, fevereiro de 1994) e Sonic & Knuckles (2 MB, outubro de 1994) são
  produtos separados; o S3&K é o que roda quando o Sonic 3 é encaixado no S&K: o motor é o do
  S&K e a ROM do Sonic 3 aparece a partir do endereço $200000 (seções 1 e 3).
- A disassembly da comunidade (skdisasm) monta byte a byte as ROMs do Sonic 3 e do S&K e uma ROM
  combinada; é a fonte primária central deste documento, mas não tem licença aberta e o código é
  da Sega, então só pode ser citada, nunca copiada (seção 2).
- Os quatro formatos de compressão usados (Kosinski, Kosinski Moduled, Nemesis, Enigma) estão
  documentados em wiki e têm implementações abertas com licença compatível (seção 4).
- Fases: tiles 8x8, blocos 16x16 e chunks 128x128; layout sem compressão com cabeçalho de 8 bytes;
  colisão por "height arrays" com duas camadas de solidez por bloco; objetos em registros de 6
  bytes e anéis em registros de 4 bytes lidos direto da ROM (seção 5).
- Objetos: tabela de status de $4A bytes por objeto, 110 posições, ponteiro de código no início
  do registro; carregamento por janela de câmera com tabela de respawn (seção 6).
- Física: aceleração 0,046875, velocidade máxima 6, pulo 6,5 (Knuckles 6) e gravidade 0,21875 px
  por quadro, conferidos tanto no Sonic Physics Guide quanto na skdisasm (seção 7).
- Save: FRAM no cartucho do Sonic 3 (bytes ímpares a partir de $200001), blocos com checksum e
  cópia de backup; 6 slots no Sonic 3, 8 no S3&K, mais recordes do modo competição (seção 8).
- Som: driver SMPS Z80 "Type 2 DAC" modificado, rodando no Z80 com troca de banco de 32 KB da ROM
  (seção 9).
- Efeitos de VDP dependem de interrupção de linha (H-INT) trocada em tempo de execução: paleta da
  água, tela dividida do modo competição, rolagem no meio da tela; o jogo mede ciclos entre
  VBlanks para escolher variantes de rotina (seção 10).
- Completude da disassembly, existência de decompilação e partes mais difíceis de reproduzir:
  ver a seção "Estado da documentação disponível", logo abaixo.

## Convenções e acesso às fontes

- Evidência: fato seguido de [fonte](url) (acesso 2026-10-12). "[dedução]" marca inferência
  minha; "[fonte antiga: AAAA-MM]" marca fonte com mais de 12 meses; "[terceiros]" marca blog,
  fórum, agregador ou vídeo; "[não verificado]" marca o que não consegui confirmar.
- skdisasm: todos os links apontam para o commit
  `73de97c6b55055bcb8089c1d55d006b02136f163` (2026-10-11), conferido como HEAD em 2026-10-12 com
  `gh api repos/sonicretro/skdisasm/commits/HEAD`. Os arquivos `sonic3k.asm` (4,7 MB) e `s3.asm`
  (2,8 MB) são grandes demais para o GitHub exibir; a âncora `#L` documenta a linha, e o conteúdo
  pode ser lido pela versão raw do mesmo commit
  (`https://raw.githubusercontent.com/sonicretro/skdisasm/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm`).
- Sonic Retro (info.sonicretro.org) e Sega Retro (segaretro.org) responderam HTTP 403 ou uma página
  anti-robô ("Making sure you're not a bot!") a leitores automáticos em 2026-10-12. As páginas
  dessas wikis foram lidas em cópias do Wayback Machine de 2024 e 2025; cada citação traz o link da
  cópia e a data da última edição quando a página mostrava. Antes de tratar um desses fatos como
  definitivo, vale reabrir a página atual num navegador comum.
- Propriedade intelectual: este arquivo descreve formatos e comportamentos com palavras próprias e
  cita arquivo e linha; não reproduz código, tabelas de dados, paletas ou mapas da Sega. Hashes e
  campos de cabeçalho aparecem só como metadados de identificação.

## Estado da documentação disponível

Esta seção responde quatro perguntas: quão completa está a disassembly, se ela monta uma ROM byte a byte idêntica e como isso é verificado, se existe decompilação, e quais partes do jogo são as mais difíceis de reproduzir fielmente. Todas as leituras de repositório foram feitas por streaming com `gh api` (nada da disassembly foi salvo em disco nem copiado para cá). Snapshot da disassembly usado: commit `73de97c6b55055bcb8089c1d55d006b02136f163` da skdisasm, de 2026-10-11 [fonte](https://github.com/sonicretro/skdisasm/commit/73de97c6b55055bcb8089c1d55d006b02136f163) (acesso 2026-10-12).

Resumo:
- A skdisasm monta Sonic 3 e Sonic & Knuckles byte a byte idênticos às ROMs originais. A verificação é um script local que compara o MD5 da ROM gerada com hashes fixos no código. Não há integração contínua (CI) no repositório.
- A rotulagem ainda é parcial: no arquivo principal (`sonic3k.asm`), 77,4% dos rótulos globais são genéricos (gerados pela ferramenta, como `loc_XXXX`) e 19,7% têm nome descritivo. O próprio README admite nomes inconsistentes e código não identificado.
- Não foi encontrada decompilação para C legível (matching ou não) de Sonic 3, S&K ou S3&K, nem do Sonic 1 ou 2 de Mega Drive. Existem dois tipos de projeto vizinhos. O primeiro é a recompilação estática (2026) que traduz o 68000 para C de máquina e mantém VDP, YM2612, PSG e Z80 emulados por baixo; pela regra do Adendo 2 (2026-10-12), ela não serve como solução sem reescrever a camada de hardware. O segundo é o Sonic 3 A.I.R., que roda uma tradução semiautomática do código 68000 para uma linguagem de script própria (candidato ao caminho B).
- Partes mais difíceis de reproduzir em código próprio, segundo a evidência coletada [dedução sobre a ordem]: (1) timing, ordem de execução, lag frames e RNG; (2) física e colisão, inclusive os bugs que viraram mecânica (zips, underflows); (3) áudio (driver SMPS no Z80 com laço de DAC dependente de ciclo, mais a síntese FM do YM2612); (4) efeitos de VDP por H-INT (água, tela dividida); (5) lock-on e save. Emuladores entram só como referência de teste.

### Disassembly principal: skdisasm (Sonic Retro)

**Repositório, atividade e licença**
- Repositório `sonicretro/skdisasm`, criado em 2013-12-02, com último commit em 2026-10-11 ("Updated AS version with newer, faster builds") [fonte](https://github.com/sonicretro/skdisasm/commit/73de97c6b55055bcb8089c1d55d006b02136f163) (acesso 2026-10-12).
- Atividade: 49 commits entre 2025-10-12 e 2026-10-11 e 758 commits no total. Maiores contribuidores: Clownacy (335), vinegar97 (38) e Filter011 (33) [fonte](https://github.com/sonicretro/skdisasm/commits/master) (acesso 2026-10-12). Os commits recentes são de documentação e nomeação: rótulos de H-INT renomeados em 2026-03-31, objeto Hyudoro documentado em 2025-12-12 e bug de PSG documentado em 2026-02-03 [fonte](https://github.com/sonicretro/skdisasm/commits/master) (acesso 2026-10-12).
- Licença: o repositório não declara licença (a API do GitHub retorna `license: null` e não há arquivo LICENSE na raiz) [fonte](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163) (acesso 2026-10-12). O README abre com um aviso: conteúdo apenas para fins informativos e educacionais, uso comercial proibido, e a Sonic Retro não reivindica a propriedade de nenhum código [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L1-L5) (acesso 2026-10-12).

**O que ela monta**
- `buildS3` monta "uma cópia byte-perfect da ROM do Sonic 3"; `buildSK` monta "uma cópia byte-perfect da ROM do Sonic & Knuckles"; `buildS3Complete` monta uma ROM combinada Sonic 3 & Knuckles usando a flag `Sonic3_Complete` [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L46-L49) (acesso 2026-10-12).
- Com `Sonic3_Complete = 0`, a montagem gera o S&K byte-perfect e depende de uma ROM do Sonic 3 anexada para os dados do Sonic 3. Com `= 1`, ela incorpora os dados do Sonic 3 separados da ROM original e gera um S3&K completo "sem enchimento", com pequenas mudanças de código para facilitar modificações [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L29-L36) (acesso 2026-10-12). Logo, o S3&K combinado da skdisasm não é apresentado como byte-idêntico a nenhuma imagem oficial [dedução].
- Montador: versão modificada pelo Flamewing do Macro Assembler AS (GPL), distribuída via `Clownacy/asl-releases` [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/build_tools/AS.txt#L1-L5) (acesso 2026-10-12). O repositório traz binários do `asl` e do `p2bin` para Windows, Linux, macOS, BSD e Android em `build_tools/` [fonte](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/build_tools) (acesso 2026-10-12). Os scripts de build são `.bat` (só Windows) e `.lua` (multiplataforma, exigem Lua 5.3) [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L39-L52) (acesso 2026-10-12). Em 2026-07-07 foi adicionado um Nix flake para o ambiente de build [fonte](https://github.com/sonicretro/skdisasm/commits/master) (acesso 2026-10-12).
- Depois de montar, os scripts corrigem o checksum e o fim de ROM no cabeçalho [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/buildS3.lua#L9-L13) (acesso 2026-10-12). A opção `improved_sound_driver_compression` fica desligada por padrão porque só o algoritmo "inferior" reproduz a ROM exata [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/buildSK.lua#L7-L10) (acesso 2026-10-12).

**Como a identidade byte a byte é verificada**
- O script `chkbitperfect.lua` monta Sonic 3 e S&K, calcula o MD5 das duas ROMs geradas e compara com dois hashes fixos no próprio script. Para o Sonic 3, a mensagem diz "bit-perfect (with USA version)" [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/build_tools/chkbitperfect.lua#L9-L41) (acesso 2026-10-12). O README descreve o `chkbitperfect` como a verificação de que as duas ROMs são byte-idênticas às originais [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L49) (acesso 2026-10-12).
- Não há pasta `.github` (a API retorna 404), então não existe CI pública que rode essa verificação a cada commit [fonte](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163) (acesso 2026-10-12). A verificação é manual e local [dedução].
- O script só confere a revisão norte-americana do Sonic 3. Não achei verificação para outras regiões ou revisões [dedução a partir do script].
- Correções de bugs ficam atrás de flags desligadas por padrão. `FixBugs = 0` aparece em `sonic3k.asm` e em `s3.asm` [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L38) [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/s3.asm#L25) (acesso 2026-10-12). Contei 69 blocos condicionais `if FixBugs` em `sonic3k.asm` e 49 em `s3.asm` (método: `grep -cE '^[ \t]+if[ \t]+FixBugs'` sobre o arquivo em streaming). Ou seja, há dezenas de bugs do original já identificados e documentados [dedução]. Existe também `FixMusicAndSFXDataBugs` para bugs nos dados de música [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L26) (acesso 2026-10-12).

**Dados do jogo dentro do repositório (ponto de propriedade intelectual)**
- A árvore do commit contém, por extensão: 909 `.asm`, 588 `.bin`, 211 `.kosm`, 152 `.nem`, 150 `.unc`, 129 `.kos`, 35 `.eni` e 50 `.wav`, entre outros [fonte](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163) (acesso 2026-10-12; contagem feita com `gh api .../git/trees/SHA?recursive=1` agrupando pela extensão). O README confirma que os dados (tiles, blocos, chunks, sprites, som) estão separados em pastas por contexto: `General`, `Levels`, `Sound`, `Lockon S3` [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L10-L26) (acesso 2026-10-12).
- Consequência: a skdisasm carrega assets da Sega extraídos da ROM. O projeto não pode vendorizar, submodular nem redistribuir esse repositório, e qualquer uso dele deve ser de leitura e referência [dedução, alinhada à regra 1 do BRIEF].

**Rotulagem: quanto ainda está sem nome**

Método (reproduzível): baixar o arquivo em streaming no SHA fixo e contar, com `awk`, as linhas que começam com um rótulo global seguido de `:`. "Genérico" é um rótulo cujo nome inteiro é um prefixo automático mais endereço em hexadecimal (`loc_`, `locret_`, `sub_`, `byte_`, `word_`, `dword_`, `off_`). "Nome com sufixo hex" é um nome descritivo que ainda carrega o endereço (ex.: `Obj_SStage_8DF8`). Os rótulos locais (iniciados por `.`) ficam de fora. O comando usado foi:

```sh
SHA=73de97c6b55055bcb8089c1d55d006b02136f163
gh api -H "Accept: application/vnd.github.raw" "repos/sonicretro/skdisasm/contents/sonic3k.asm?ref=$SHA" \
 | awk '/^[A-Za-z_][A-Za-z0-9_.@]*:/ { l=$1; sub(/:.*/,"",l); t++;
   if (l ~ /^(loc|sub|word|byte|off|dword|locret)_[0-9A-Fa-f]+$/) g++;
   else if (l ~ /_[0-9A-Fa-f]{4,6}$/) m++; else n++ }
   END { print t, g, m, n }'
```

| Arquivo | Linhas | Rótulos globais | Genéricos | Nome com sufixo hex | Nome descritivo | Rótulos `Obj_` |
|---|---:|---:|---:|---:|---:|---:|
| `sonic3k.asm` (S&K e S3&K) | 203.832 | 23.779 | 18.401 (77,4%) | 701 | 4.677 (19,7%) | 788 |
| `s3.asm` (Sonic 3 sozinho) | não medido | 14.335 | 9.963 (69,5%) | 351 | 4.021 (28,1%) | 497 |
| `Sound/Z80 Sound Driver.asm` | 5.315 | 314 | 3 | não medido | 311 | não se aplica |

Fonte dos arquivos: [sonic3k.asm](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm), [s3.asm](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/s3.asm), [Z80 Sound Driver.asm](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Sound/Z80%20Sound%20Driver.asm) (acesso 2026-10-12; a contagem de `sonic3k.asm` foi refeita nesta sessão e bateu com a sessão anterior).

Detalhe dos genéricos em `sonic3k.asm`: `loc_` 14.140, `locret_` 1.447, `sub_` 1.025, `byte_` 824, `word_` 713, `off_` 243, `dword_` 9.

Leitura dos números:
- `loc_` e `locret_` somam 15.587 dos 18.401 genéricos (84,7%). São, em grande parte, alvos de desvio dentro de rotinas que já podem ter nome; portanto, 77,4% não significa que 77% das rotinas estão sem nome [dedução]. Um indicador melhor das rotinas sem nome são os 1.025 `sub_` (sub-rotinas) e os 1.580 rótulos de dados genéricos (`byte_`, `word_`, `off_`, `dword_`) [dedução].
- O README reconhece que a nomenclatura de rotinas e dados é "inconsistente, na melhor das hipóteses" e que "boa parte do código e dos dados não separados continua não identificada" [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L66-L73) (acesso 2026-10-12).
- O driver de som é a parte mais bem documentada: tem 3 rótulos genéricos em 314 e cabeçalho que credita a disassembly a MarkeyJester, as rotinas e os ponteiros a Linncaki, e os comentários e as correções opcionais a Flamewing. O cabeçalho descreve o driver como "Modified SMPS Z80 Type 2 DAC" [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Sound/Z80%20Sound%20Driver.asm#L1-L11) (acesso 2026-10-12).
- As constantes de RAM têm nomes e comentários: tabela de objetos com $4A bytes por objeto e 110 objetos, tabela de status de anéis, fila de DMA, semente do RNG e layout da SRAM com cópias de segurança [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L255-L355) (acesso 2026-10-12).

**O que o README diz sobre a arquitetura (útil para estimar a dificuldade)**
- O S3&K deriva do código do Sonic 2, mas reformula vários sistemas: descompressão Kosinski Moduled em tempo real para arte, mudanças grandes na tabela de status dos objetos, rotinas para relação pai e filho entre objetos, e um sistema de desenho de fase que tira muito trabalho de dentro do VBlank [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L76-L84) (acesso 2026-10-12).
- "Sonic 3 & Knuckles é fortemente orientado a eventos, e depende de instruções codificadas de forma muito específica em várias fases" [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L84-L89) (acesso 2026-10-12).

### Outras fontes de documentação

| Fonte | O que cobre | Situação | Evidência |
|---|---|---|---|
| Sonic Clean Engine (S.C.E.), de TheBlad768 | "Disassembly limpa e otimizada" do S3&K, sem as coisas fixas no código do original; base para hacks | Ativo (push em 2026-10-12); não é byte-idêntico, porque é modificado por definição [dedução] | [README](https://github.com/TheBlad768/Sonic-Clean-Engine-S.C.E.-/blob/0c4aa14d2e2336cf8c14d0ce6c090d69c0ef8b41/README.md) (acesso 2026-10-12) |
| Variantes da skdisasm com outros drivers (Flamedriver, Clone Driver v2) | Mesma disassembly com o driver de som trocado | Ativo | [busca no GitHub](https://github.com/TheBlad768/skdisasm-flamedriver) (acesso 2026-10-12) |
| Disassemblies de protótipos do S&K (1994-05-25 e 1994-06-06), de Chainspike | Protótipos do Sonic & Knuckles | Último push em 2024-12 e 2024-06 [fonte antiga: 2024-12] | [940525](https://github.com/Chainspike/940525_skdisasm), [940606](https://github.com/Chainspike/940606_skdisasm) (acesso 2026-10-12) |
| Disassembly de protótipo do Sonic 3 | Não encontrada (busca no GitHub por "sonic 3 prototype disassembly", "s3 prototype disasm" e "sonic3 proto" sem resultados) | Lacuna | busca `gh search repos` (2026-10-12) |
| Wiki da Sonic Retro: SCHG Sonic 3 & Knuckles (RAM Editing, Music Editing, Object Editing) | Mapa de RAM, posições de música na RAM do Z80, lista de ponteiros de objetos | As páginas existem segundo a busca, mas o acesso direto retornou HTTP 403 em 2026-10-12; conteúdo [não verificado] | [RAM Editing](https://info.sonicretro.org/SCHG:Sonic_3_%26_Knuckles/RAM_Editing), [Music Editing](https://info.sonicretro.org/SCHG:Sonic_the_Hedgehog_3_%26_Knuckles/Music_Editing) (acesso 2026-10-12, 403) |
| Sonic Physics Guide (SPG) | Física, colisão, sensores, ordem do laço principal, estágios especiais, câmera, para os jogos de Mega Drive e Mega CD | Original bloqueado (403); lido por espelho em Markdown sob GFDL [terceiros] | [espelho, NOTICE](https://github.com/trentbrew/sonic-physics-guide/blob/f44db2640b260a271c0907c7799c40eead411990/NOTICE.md); original: [SPG](https://info.sonicretro.org/Sonic_Physics_Guide) (acesso 2026-10-12) |
| TASVideos | Explicações técnicas em submissões: flag de lock-on na RAM, capacidade da fila de DMA, RNG ligado ao timer desde o power-on, diferenças de lag entre emuladores | Página do jogo com 13 publicações; não achei página "Game Resources" específica do S3&K (a página do jogo só aponta a do Sonic 1) [terceiros] | [jogo 127G](https://tasvideos.org/127G), [submissão 9155](https://tasvideos.org/9155S) (acesso 2026-10-12) |
| Código-fonte do Sonic 3 A.I.R. | 483 scripts `.lemon` com anotações `address-hook` que ligam cada função a um endereço da ROM; driver de som reimplementado em C++ com base na disassembly | GPL-3.0, ativo (push em 2026-09-20) | [README](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L20-L28), [character.lemon L25](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/scripts/maingame/character/character.lemon#L25), [SoundDriver.cpp L14-L17](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/simulation/sound/SoundDriver.cpp#L14-L17) (acesso 2026-10-12) |
| Código de emuladores (Genesis Plus GX, BlastEm) | Casos especiais de hardware do S3&K: mapeamento do lock-on, espelhamento da ROM do Sonic 3, FRAM | GPGX ativo; mudança do BlastEm de 2017 [fonte antiga: 2017-06] | [md_cart.c L326-L327, L412-L413, L928-L940](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/cart_hw/md_cart.c#L326-L327), [sram.c L216-L221](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/cart_hw/sram.c#L216-L221), [BlastEm 3d7f668dce3d](https://www.retrodev.com/repos/blastem/rev/3d7f668dce3d) (acesso 2026-10-12) |

Notas sobre a SPG (lida pelo espelho [terceiros], que se declara cópia do original sob GFDL):
- Ela traz regras específicas do S3K. Exemplo: no S3K, os sensores de empurrão (Push Sensors) só ficam ativos quando o ângulo do chão é múltiplo de 90° [fonte](https://github.com/trentbrew/sonic-physics-guide/blob/f44db2640b260a271c0907c7799c40eead411990/docs/06-slope-collision.md#L33) (acesso 2026-10-12). Outro: no S3&K, o jogador pode se abaixar e dar spindash enquanto se equilibra na borda [fonte](https://github.com/trentbrew/sonic-physics-guide/blob/f44db2640b260a271c0907c7799c40eead411990/docs/06-slope-collision.md#L74) (acesso 2026-10-12).
- Documenta bugs de rampa [fonte](https://github.com/trentbrew/sonic-physics-guide/blob/f44db2640b260a271c0907c7799c40eead411990/docs/06-slope-collision.md#L119-L121) (acesso 2026-10-12) e afirma que a ordem das rotinas no quadro é "tão importante quanto o que elas fazem" [fonte](https://github.com/trentbrew/sonic-physics-guide/blob/f44db2640b260a271c0907c7799c40eead411990/docs/12-main-game-loop.md#L13) (acesso 2026-10-12).

### Decompilação e recompilação: o que existe e o que não existe

O caminho A (emulação) foi descartado pelo Rodolfo em 2026-10-12. O caminho D passou a ser "converter o código 68000 para C legível (matching decomp, como os projetos da comunidade) e compilar para WASM", e a recompilação estática que mantém o hardware emulado por baixo "só é aceitável se a camada de hardware também for reescrita como código próprio do jogo" [fonte](../BRIEF.md) (seção "Caminhos candidatos", acesso 2026-10-12). Por isso esta parte separa três coisas que costumam se misturar: (1) decompilação para C legível, (2) recompilação estática com hardware emulado e (3) tradução para script com simulação parcial de hardware.

#### 1. Decompilação para C legível

| Jogo | Existe? | Evidência |
|---|---|---|
| Sonic 3, S&K, S3&K (Mega Drive) | Não encontrada | Ver abaixo |
| Sonic 1 e Sonic 2 (Mega Drive) | Não encontrada. Só há disassemblies em assembly (`s1disasm`, `s2disasm`) e decompilações dos remakes de 2013 em Retro Engine, em C++ e sem relação com o código 68000 | [s1disasm](https://github.com/sonicretro/s1disasm), [s2disasm](https://github.com/sonicretro/s2disasm), [Sonic 1/2 2013](https://github.com/Rubberduckycooly/Sonic-1-2-2013-Decompilation) (acesso 2026-10-12); a busca `gh search repos "sonic decompilation"` só achou outro derivado de Retro Engine, `vbarbar/sonic_decompilation` (C++, 2023, FAQ sobre Sonic Origins Plus) [fonte](https://github.com/vbarbar/sonic_decompilation) (acesso 2026-10-12) [fonte antiga: 2023-09] |
| Sonic CD (versão PC/Gems, originalmente 68000) | Sim, matching, 99,99% | [fonte](https://benoitren.be/soniccd.html) (acesso 2026-10-12) [data da fonte desconhecida] |

**O que não existe para o Sonic 3 (até onde foi possível verificar):**
- Nenhuma decompilação matching ou funcional de Sonic 3, S&K ou S3&K para C. As buscas `gh search repos` por "sonic 3 decomp", "s3k decompilation" e "sonic3k C port" só retornaram `gilxakriapps-art/Sonic-3-Decomp`, um repositório vazio (README de 16 bytes, criado e atualizado em 2026-03-12) [fonte](https://github.com/gilxakriapps-art/Sonic-3-Decomp) (acesso 2026-10-12). Buscas na web em 2026-10-12 ("Sonic 3 decompilation C github s3k decomp" e "Sonic 3 & Knuckles decompilation OR recompilation 2026") também não acharam projeto [dedução a partir da ausência de resultado]. Busca sem resultado não prova inexistência; o tema fica em Perguntas em aberto.
- Não achei símbolos de depuração (DWARF ou equivalente) do S3&K. O Sonic CD só teve decompilação matching porque as versões de PC e Gems traziam DWARF completo [fonte](https://benoitren.be/soniccd.html) (acesso 2026-10-12) [data da fonte desconhecida]. Uma decompilação matching do S3&K partiria de assembly sem símbolos originais, o que é muito mais caro [dedução].

- Precedente histórico: a versão de PC do Sonic & Knuckles Collection teria sido convertida por programa de 68000 para assembly x86, e um membro da Sonic Retro começou a decompilá-la em 2024. Isso vem só do resumo da busca, porque o fórum retornou 403 [fonte](https://forums.sonicretro.org/goto/post?id=1065140) (acesso 2026-10-12) [terceiros] [fonte antiga: 2024-01] [não verificado].

O que uma decompilação para C legível do Sonic 3 implicaria diante da regra:
- Teria de ser feita do zero, a partir da skdisasm, que tem 77,4% de rótulos genéricos, nenhum símbolo original e nenhuma CI de verificação [dedução].
- Um "matching" exato também reproduziria, em C, as escritas diretas nas portas do VDP, o DMA e o protocolo com o Z80. Para cumprir a regra do Adendo 2, essas chamadas precisariam ser trocadas por um renderizador e um sistema de som próprios do jogo (planos, sprites, paleta e efeitos por linha descritos como dados do jogo, e não como registradores do VDP). Na prática, isso aproxima o caminho D do caminho C [dedução].
- O ganho específico do D é a fidelidade da lógica do jogo: física, objetos, RNG e ordem de execução sairiam traduzidos 1 para 1 do original, verificáveis contra a ROM do usuário [dedução].

#### 2. Recompilação estática com hardware emulado (não é decompilação legível)

- **O que existe.** O `mstan/Sonic3AndKnucklesRecomp` faz uma "recompilação estática nativa x64 de Sonic the Hedgehog 3 e Sonic & Knuckles" sobre o framework `segagenesisrecomp` [fonte](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L3) (acesso 2026-10-12). Situação declarada:
  - Sonic 3 sozinho: "Playable bring-up (Angel Island, saves)";
  - S&K sozinho: "Bring-up";
  - S3&K combinado: "Scaffold / early bring-up" [fonte](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L46-L48) (acesso 2026-10-12).
  
  O projeto foi criado em 2026-05-29 e a última release é a v0.5.2, de 2026-10-03 [fonte](https://github.com/mstan/Sonic3AndKnucklesRecomp/releases) (acesso 2026-10-12). Há projetos irmãos para Sonic 1 (Green Hill Zone, atos 1 a 3, "totalmente completável") [fonte](https://github.com/mstan/SonicTheHedgehogRecomp/blob/0ed454627ce5c5c7c431dfb45346a8bf28a0181d/README.md#L11) e Sonic 2 [fonte](https://github.com/mstan/SonicTheHedgehog2Recomp) (acesso 2026-10-12). O projeto se apresenta como parte da comunidade R.A.I.D. (Retro AI Development), de engenharia reversa assistida por IA [fonte](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L220) (acesso 2026-10-12).
- **Como funciona.** O `segagenesisrecomp` traduz o código 68000 da ROM para C nativo e o executa sobre um runtime "clean-room" [fonte](https://github.com/mstan/segagenesisrecomp/blob/f875aa8eac5e0749ce42c3f1cec601b6317c6b51/README.md#L7-L8) (acesso 2026-10-12). As rotinas 68K descobertas viram funções C que operam sobre um estado de CPU compartilhado (`M68KState`) e sobre o barramento do runtime, com fallback para um interpretador quando um alvo de desvio não foi descoberto estaticamente [fonte](https://github.com/mstan/segagenesisrecomp/blob/f875aa8eac5e0749ce42c3f1cec601b6317c6b51/README.md#L67-L71) (acesso 2026-10-12). O runtime tem VDP, barramento, escalonador, YM2612, SN76489 e Z80 próprios, e a validação é "local", com co-simulação entre a versão recompilada e o interpretador [fonte](https://github.com/mstan/segagenesisrecomp/blob/f875aa8eac5e0749ce42c3f1cec601b6317c6b51/README.md#L19-L25) (acesso 2026-10-12).
- **Restrições de distribuição.** O C gerado "contém dados derivados da ROM e não é commitado" [fonte](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L133) (acesso 2026-10-12). O código próprio usa licença PolyForm Noncommercial e os componentes de terceiros são "na maior parte AGPL-3.0" [fonte](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L210-L213) (acesso 2026-10-12). Não achei alvo web ou WASM no framework; a única menção a Emscripten é o README do SDL2 vendorizado [dedução a partir da árvore do repositório].
- **O que implicaria diante da regra.** Como está, é exatamente o caso vetado: traduz o 68000 e mantém VDP, som e Z80 emulados por baixo. O C gerado é código de máquina transcrito (registradores e barramento), não C legível [dedução a partir do README, L67-L71]. Também não pode ser publicado, por ser derivado da ROM. Só seria aceitável reescrevendo o runtime de hardware como código do jogo, o que, de novo, é o trabalho do caminho C [dedução]. Fora isso, o valor dele para o projeto é de referência: os documentos `ISSUES.md` e `README.md` registram, com endereços, onde a fidelidade quebra (H-INT instalado em RAM, RNG, lock-on), e o alvo "oracle" mostra um método de teste por paridade [dedução].

#### 3. Tradução para script com simulação parcial de hardware (Sonic 3 A.I.R., caminho B)

- O motor Oxygen tem uma linguagem própria (lemonscript, com compilador e runtime) e um ambiente de simulação que "emula aspectos do hardware do Mega Drive, na medida do necessário" para o S3AIR [fonte](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L25-L26) (acesso 2026-10-12). A interface exposta aos scripts inclui uma ROM de até 4 MB carregada em memória e operações de VRAM (ler, escrever, preencher, copiar da memória para a VRAM) [fonte](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/simulation/EmulatorInterface.h#L108-L111) (acesso 2026-10-12).
- O driver de som SMPS foi reescrito em C++ com base na disassembly [fonte](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/simulation/sound/SoundDriver.cpp#L14-L17), mas a síntese dos chips de som usa código de emulação do Genesis Plus GX [fonte](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L54) (acesso 2026-10-12).
- Um post de 2019 na Steam descreve o jogo como "um interpretador de script que roda uma versão portada do código original", fruto de uma "conversão semiautomática do código de máquina 68K". Segundo o post, os scripts são testados "comparando a execução do script com a execução do código 68K original" [fonte](https://steamcommunity.com/app/34270/discussions/0/1849197902647952783) (acesso 2026-10-12) [terceiros] [fonte antiga: 2019-03].
- Há alvo de build web com Emscripten [fonte](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L37), e a última release estável é a v26.03.28.0, de 2026-03-28 [fonte](https://github.com/Eukaryot/sonic3air/releases) (acesso 2026-10-12).
- **O que implicaria diante da regra.** O A.I.R. não emula o 68000 (a lógica é script portado) nem o Z80 (o driver é C++). Mas mantém um modelo de VRAM no estilo do Mega Drive e a síntese FM emulada. Se o espírito do "não é um emulador" se aplicar também ao caminho B, isso precisa de decisão explícita do Rodolfo; a regra escrita fala só do caminho D [dedução; ver Perguntas em aberto].

### Partes mais difíceis de reproduzir fielmente em código próprio

O foco aqui é reescrever o comportamento do jogo em código próprio (caminhos B, C e D, com a regra do Adendo 2), e não emular o hardware. Emuladores e o projeto de recompilação aparecem só como referência de teste e como fonte de evidência de onde a fidelidade quebra. A ordem é por risco estimado [dedução], e cada item traz a evidência e o que o código próprio precisa fazer.

1. **Timing, ordem de execução, lag frames e RNG.**
   - Evidência:
     - O jogo mede ciclos entre VBlanks para detectar PAL ([sonic3k.asm L524](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L524)) e "desperdiça tempo" de propósito em laços de espera quando roda em PAL ([L546-L548](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L546-L548), [L610-L613](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L610-L613)) (acesso 2026-10-12).
     - Segundo um TAS, o Genesis Plus GX "perde 20 a 30 quadros" em relação a outro emulador por tratar lag frames com mais precisão, e o RNG do chefe do Sky Sanctuary é governado pelo timer de quadros desde o power-on [fonte](https://tasvideos.org/9155S) (acesso 2026-10-12) [terceiros] [fonte antiga: 2024-06].
     - O projeto de recompilação registra que, mesmo sem divergência lógica, o código nativo e o interpretador ficam 22 quadros internos defasados por aproximação de timing de ciclos. Objetos que consomem RNG um número diferente de vezes divergem visualmente [fonte](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/ISSUES.md#L67-L84) (acesso 2026-10-12).
     - A semente do RNG e a rotina geradora estão nomeadas na disassembly ([constants L582](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L582), [sonic3k.asm L3024](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L3024)) (acesso 2026-10-12).
   - O que o código próprio precisa fazer: no original, quadros de lag nascem do custo em ciclos do 68000 e do DMA. Num motor próprio esse custo não existe, então o jogo nunca "atrasaria" sozinho. Reproduzir o original exige decidir se o lag é modelado (por exemplo, por tabela ou estimativa de carga) ou abandonado de forma consciente, e garantir que o RNG seja consumido o mesmo número de vezes, na mesma ordem de objetos, a cada quadro [dedução].
2. **Física e colisão, inclusive bugs que viraram mecânica.**
   - Evidência:
     - A SPG documenta regras específicas do S3K e bugs de rampa (ver "Outras fontes").
     - Glitches de movimento fazem parte do jogo como ele é jogado: as runs da TASVideos usam "zips" e o truque de rolar objetos para fora da tela para atravessá-los [fonte](https://tasvideos.org/127G) (acesso 2026-10-12) [terceiros]. Uma busca resumiu que a comunidade aponta zips, underflows e o "slope glitch" como causa da maioria das fases quebradas, mas os dois posts abertos (502223 e 502279) não confirmam a frase [não verificado].
     - Overflows têm efeito observável: a câmera passando por underflow faz o gerenciador de objetos escrever lixo na memória. A fila de DMA comporta 4 transferências simultâneas de 6 bytes cada, e o transbordo não é limpo [fonte](https://tasvideos.org/9155S) (acesso 2026-10-12) [terceiros] [fonte antiga: 2024-06].
   - O que o código próprio precisa fazer: aritmética de ponto fixo idêntica à do original (1 pixel = 256 subpixels, ângulos de 0 a 255, colisão em pixels inteiros, segundo a SPG [fonte](https://github.com/trentbrew/sonic-physics-guide/blob/f44db2640b260a271c0907c7799c40eead411990/README.md) (acesso 2026-10-12) [terceiros]) e a mesma ordem de sensores. Para bugs que dependem de estouro de buffer ou de layout de RAM, é preciso decidir se serão reproduzidos (o que exige imitar o layout e os limites) ou corrigidos de forma documentada, como a skdisasm faz com `FixBugs` [dedução].
3. **Áudio.**
   - Evidência:
     - O driver SMPS roda no Z80 a cada V-INT e volta para um laço apertado de reprodução de DAC. Enquanto toca o PCM "SEGA", ele desabilita interrupções ([driver L463-L466](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Sound/Z80%20Sound%20Driver.asm#L463-L466), [L525-L532](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Sound/Z80%20Sound%20Driver.asm#L525-L532)) (acesso 2026-10-12). Ou seja, a taxa dos samples de DAC depende da contagem de ciclos do Z80 [dedução].
     - Na reimplementação em C++ do driver feita pelo A.I.R., o intervalo em que o Z80 fica bloqueado é um valor medido num caso só, e "o resto é só um palpite" [fonte](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/simulation/sound/SoundDriver.cpp#L145) (acesso 2026-10-12).
     - A referência de precisão para o chip FM (Nuked-OPN2) se baseia em engenharia reversa da foto do die e é "cycle-accurate" [fonte](https://github.com/nukeykt/Nuked-OPN2/blob/335747d78cb0abbc3b55b004e62dad9763140115/README.md) (acesso 2026-10-12) [fonte antiga: 2023-08].
   - O que o código próprio precisa fazer: reescrever o sequenciador SMPS (formato das faixas, comandos de coordenação, prioridade de efeitos sonoros) como código do jogo, a exemplo do que o A.I.R. fez em C++, e sintetizar o FM. A síntese FM fiel ao YM2612 é, na prática, um modelo do chip, e precisa de decisão sobre se isso conta como "hardware emulado" pela regra do Adendo 2 [dedução; ver Perguntas em aberto].
4. **Efeitos de VDP por interrupção horizontal (H-INT).**
   - Evidência: a disassembly tem várias rotinas de H-INT:
     - uma para o modo competição, com tela dividida ([L974](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L974));
     - uma para superfícies de água irregulares ([L1028](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L1028));
     - variantes "para sistemas mais rápidos" ([L1140](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L1140), [L1195](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L1195));
     - uma que copia a paleta inteira de água para a CRAM, só em Hydrocity ([L1250](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L1250)) (acesso 2026-10-12).
     
     No S3&K combinado, os vetores de VBlank e HBlank apontam para RAM, onde o boot copia trampolins [fonte](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L176-L178) (acesso 2026-10-12). O bug de reflexo da água em Angel Island no projeto recompilado vinha justamente de despachar o H-INT para o endereço estático em vez do handler instalado em RAM [fonte](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/ISSUES.md#L60-L61) (acesso 2026-10-12).
   - O que o código próprio precisa fazer: transformar cada truque de H-INT em parâmetros de renderização por linha (linha da superfície da água e troca de paleta abaixo dela, divisão de tela na competição, scroll por linha) dentro de um renderizador próprio de planos e sprites, e não num modelo de VDP [dedução].
5. **Lock-on e save.**
   - Evidência:
     - O S&K ocupa $000000 a $1FFFFF e o Sonic 3 ocupa $200000 a $3FFFFF; o código do S&K chama rotinas no banco do Sonic 3. A SRAM fica em $200001 a $203FFF, só nos bytes ímpares, e o checksum do cabeçalho cobre apenas os 2 MB originais [fonte](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/README.md#L179-L185) (acesso 2026-10-12).
     - Emuladores (aqui só como referência) precisam de casos especiais para isso: o Genesis Plus GX trata o lock-on e o acesso do S&K à FRAM do cartucho do Sonic 3 ([md_cart.c](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/cart_hw/md_cart.c#L928-L940), [sram.c](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/cart_hw/sram.c#L216-L221)) (acesso 2026-10-12). O BlastEm só considerou o lock-on "100% funcional com saves" em 2017 [fonte](https://www.retrodev.com/repos/blastem/rev/3d7f668dce3d) (acesso 2026-10-12) [fonte antiga: 2017-06].
     - A decisão "está encaixado no Sonic 3" vive numa palavra de RAM que um overflow pode sobrescrever [fonte](https://tasvideos.org/9155S) (acesso 2026-10-12) [terceiros] [fonte antiga: 2024-06].
     - O layout da SRAM tem blocos de competição, de jogo do Sonic 3 e de jogo do S&K, cada um com cópia de segurança [fonte](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L255-L274) (acesso 2026-10-12).
   - O que o código próprio precisa fazer: tratar o lock-on como "quais ROMs o usuário forneceu" (uma ou duas, identificadas por hash) e decidir o conteúdo disponível a partir disso. O save pode ser um formato próprio (IndexedDB ou OPFS), com importação e exportação opcional do formato da SRAM original [dedução].
6. **Estágio especial (Blue Spheres) e lógica orientada a eventos.**
   - Evidência: o estágio especial tem página própria na SPG [fonte](https://github.com/trentbrew/sonic-physics-guide/blob/f44db2640b260a271c0907c7799c40eead411990/docs/19-special-stages.md) (acesso 2026-10-12) [terceiros]. No projeto recompilado, os anéis do estágio especial ainda não funcionam (bug aberto) [fonte](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/6bf6fd047ccccd72142bd71841d57792a5e267ff/ISSUES.md#L199) (acesso 2026-10-12). As fases dependem de eventos codificados caso a caso, segundo o README da skdisasm ([L84-L89](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L84-L89)).
   - O que o código próprio precisa fazer: reimplementar a projeção pseudo-3D do Blue Spheres no renderizador próprio, e transformar os eventos por fase em dados ou scripts por fase. Isso também ajuda o objetivo de extensibilidade [dedução].

Método de teste comum aos itens acima: comparação quadro a quadro de estado (posição, velocidade, RNG, tabela de objetos) entre o código próprio e uma execução de referência da ROM do usuário, com entradas gravadas. É o mesmo princípio do teste do A.I.R. (script contra 68K) e da paridade "oracle" do projeto de recompilação. O emulador fica só na bancada de teste e não entra no produto [dedução].

### Impacto por caminho

| Caminho | O que fica fácil | O que fica difícil |
|---|---|---|
| B (port de engine existente) | O Sonic 3 A.I.R. já existe, é GPL-3.0, tem alvo Emscripten, driver de som reescrito em C++ e lógica validada pelo autor contra o 68K original | Herdar uma base grande de terceiros; o motor mantém um modelo de VRAM no estilo do Mega Drive e síntese FM emulada, o que precisa passar pela régua "não é um emulador"; avaliar a GPL-3.0 e os scripts derivados do código da Sega [dedução] |
| C (reimplementação própria) | Driver de som e constantes de RAM bem documentados; a SPG cobre física e colisão; os scripts do A.I.R. e o `ISSUES.md` do recomp servem de mapa função por endereço e de lista de armadilhas | 77,4% de rótulos genéricos e 1.025 sub-rotinas sem nome; os itens 1 a 6 acima exigem bancada de comparação quadro a quadro contra a ROM do usuário [dedução] |
| D (decompilação para C legível) | A skdisasm byte-perfect é a "verdade" de montagem; o precedente do Sonic CD mostra que decompilação matching de jogo Sonic em 68000 é possível | Não há decompilação nem símbolos de depuração do S3&K; seria preciso criá-la do zero. Pela regra do Adendo 2, a camada de VDP e som teria de ser reescrita como código do jogo, o que aproxima o D do C. A recompilação estática existente (`segagenesisrecomp`) não serve como solução: mantém o hardware emulado, gera C de máquina derivado da ROM (não distribuível) e não tem alvo web [dedução] |

### Perguntas em aberto desta seção

1. O S3&K gerado com `Sonic3_Complete = 1` bate com alguma imagem oficial (Steam, coletâneas)? O README não afirma isso; seria preciso comparar hashes com a ROM do próprio usuário.
2. O `chkbitperfect` só confere o Sonic 3 norte-americano. Há suporte às revisões europeia e japonesa? A skdisasm monta essas revisões?
3. A wiki da Sonic Retro (SCHG do S3&K, SPG) e o fórum retornaram HTTP 403 para leitura automatizada em 2026-10-12. Alguém do time consegue abrir no navegador para confirmar o conteúdo das páginas SCHG e a data das revisões?
4. Qual a fração real de rotinas sem nome? Seria preciso contar os alvos de `jsr`/`bsr` com e sem nome, e não só os rótulos.
5. Como exatamente o A.I.R. compara script e 68K (ferramenta, cobertura, critérios)? A única descrição encontrada é o post de 2019 na Steam.
6. Pela regra do Adendo 2, uma biblioteca de síntese FM fiel ao YM2612 (como o Nuked-OPN2, ou o código do Genesis Plus GX usado pelo A.I.R.) conta como "som emulado por baixo"? E um modelo de VRAM como o do A.I.R. no caminho B? Decisão para o Rodolfo via Gerente de Engenharia.
7. Existe alguma fonte de símbolos para o S3&K (versão de PC do S&K Collection, relançamentos) que viabilize uma decompilação matching, como aconteceu no Sonic CD?
8. Num motor próprio sem custo de ciclos, o projeto quer reproduzir os lag frames do original (que afetam RNG e TAS) ou aceitar a divergência?
9. Situação legal de usar como referência os scripts do A.I.R. e os dados separados da skdisasm (decisão para o Rodolfo e para o futuro papel de revisor de propriedade intelectual).


## 1. Produtos, versões e identificação da ROM do usuário

**Datas e códigos.**
- Sonic 3: EUA 1994-02-02 (código 1079), Europa 1994-02-24, Japão 1994-05-27 (código G-5531)
  [Sega Retro: Sonic the Hedgehog 3](https://web.archive.org/web/20250306125345/https://segaretro.org/Sonic_the_Hedgehog_3)
  (acesso 2026-10-12) [fonte antiga: cópia de 2025-03].
- Sonic & Knuckles: EUA e Europa 1994-10-18 (código 1563), Japão 1994-10-28
  [Sega Retro: Sonic & Knuckles](https://web.archive.org/web/20250228140805/https://segaretro.org/Sonic_%26_Knuckles)
  (acesso 2026-10-12) [fonte antiga: cópia de 2025-02].
- As duas infobox da Sega Retro dão o driver de som como "SMPS Z80 (modified) (Sonic & Knuckles)"
  (mesmas fontes).

**Cabeçalho (identificadores que a ROM do usuário carrega).**
- Sonic 3: número de série "GM MK-1079 -00", data "(C)SEGA 1993.NOV", região "U" na versão que a
  skdisasm monta, e declaração de memória de save ("RA") em bytes ímpares
  [s3.asm L55-L79](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/s3.asm#L55-L79)
  (acesso 2026-10-12).
- Sonic & Knuckles: série "GM MK-1563 -00", data "(C)SEGA 1994.JUN", região "JUE", sem memória de
  save quando montado sozinho, e um segundo campo "RO" que declara ROM extra em $300000-$33FFFF
  (o chip do Knuckles in Sonic 2)
  [sonic3k.asm L70-L105](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L70-L105)
  (acesso 2026-10-12).
- O cabeçalho do Mega Drive ocupa $100-$1FF: tipo de sistema, copyright, títulos, série em $180,
  checksum de 16 bits em $18E (soma das palavras de $200 até o fim da ROM), faixa de ROM e RAM,
  memória extra em $1B0 ("RA", tipo, $20, início e fim; o tipo $F8 significa "salva, 8 bits,
  endereços ímpares") e região em $1F0
  [plutiedev: ROM header](https://plutiedev.com/rom-header) (acesso 2026-10-12)
  [data da fonte desconhecida]. O script de build da skdisasm calcula o checksum do mesmo jeito
  (soma a partir de $200, grava em $18E) e grava o fim da ROM em $1A4
  [common.lua L700-L724](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/build_tools/lua/common.lua#L700-L724)
  (acesso 2026-10-12).

**Dumps conhecidos (para identificar a ROM por hash).** A Sega Retro lista três dumps comerciais
do Sonic 3 (EUA, Japão, Europa), todos de 2 MB com data de build 1993-11, cada um com hash
diferente, além de um dump de EPROMs de 1993-10 e dois piratas; e um dump comercial do S&K de 2 MB
(build 1994-06) mais vários protótipos de 1994-05 e 1994-06
[Sega Retro: Sonic 3/Technical information](https://web.archive.org/web/20241219082847/https://segaretro.org/Sonic_the_Hedgehog_3/Technical_information),
[Sega Retro: S&K/Technical information](https://web.archive.org/web/20250415220445/https://segaretro.org/Sonic_%26_Knuckles/Technical_information)
(acesso 2026-10-12) [fonte antiga: cópias de 2024-12 e 2025-04].

| Produto | Origem do dump | Tamanho | SHA-1 (metadado público) |
|---------|----------------|---------|--------------------------|
| Sonic 3 | cartucho EUA | 2 MB | `75e9c4705259d84112b3e697a6c00a0813d47d71` |
| Sonic 3 | cartucho Japão | 2 MB | `7b98b21b7274233e962132bc22a7ccdf548c0ddb` |
| Sonic 3 | cartucho Europa | 2 MB | `2ff45bb056ede0f745e52f8d02c54b4ca724ca4c` |
| Sonic & Knuckles | cartucho | 2 MB | `88d6499d874dcb5721ff58d76fe1b9af811192e3` |

Fonte da tabela: as duas páginas "Technical information" acima. O chip extra do Knuckles in
Sonic 2 tem 256 KB [Sega Retro: Lock-On Technology](https://web.archive.org/web/20250218035418/https://segaretro.org/Lock-On_Technology)
(acesso 2026-10-12) [fonte antiga: cópia de 2025-02].

**Identificação no produto [dedução].** Ler o arquivo localmente, conferir "SEGA" em $100 e a série
em $180, depois comparar o SHA-1 com uma tabela como a acima; a série distingue Sonic 3 de S&K e o
hash distingue a região. Como as três versões regionais do Sonic 3 têm hashes diferentes, qualquer
extração de dados por endereço fixo precisa ser validada por versão. Não consegui consultar a base
No-Intro (Dat-o-Matic recusou a busca automática), então a tabela vem só da Sega Retro.

**Fontes primárias desta seção:** skdisasm (s3.asm, sonic3k.asm, common.lua), plutiedev, Sega Retro
(páginas de produto e "Technical information").

**Impacto por caminho**
- B (port de engine existente): engines da comunidade costumam exigir uma ROM específica; a tabela
  de hashes permite rejeitar cedo uma ROM incompatível [dedução].
- C (reimplementação própria): o produto extrai arte, fases e som da ROM do usuário em tempo de
  execução; isso exige uma tabela de endereços por versão regional, ou a decisão de aceitar só uma
  versão por jogo [dedução].
- D (decompilação): uma decompilação "matching" mira um binário exato; é preciso escolher a dupla
  de ROMs alvo (por exemplo, Sonic 3 EUA e S&K) e tratar as outras como variantes [dedução].
- Extensibilidade (objetivo 2): não se aplica diretamente; conteúdo novo do Rodolfo não depende
  desses identificadores.

## 2. Estrutura da ROM e organização da skdisasm

**O que a skdisasm monta.** O README descreve quatro builds: `buildS3` (cópia byte a byte do
Sonic 3), `buildSK` (cópia byte a byte do S&K), `buildS3Complete` (ROM S3&K combinada, sem
enchimento) e `chkbitperfect` (monta S3 e S&K e confere se são idênticas às originais)
[README.md](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md)
(acesso 2026-10-12). A diferença entre o S&K puro e a ROM combinada é a flag `Sonic3_Complete`,
passada pelo script de build (0 em
[buildSK.lua](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/buildSK.lua),
1 em [buildS3Complete.lua](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/buildS3Complete.lua))
(acesso 2026-10-12). Com 0, o S&K sai idêntico e depende de uma ROM do Sonic 3 anexada; com 1,
os dados do Sonic 3 entram no binário e algumas mudanças pequenas de código são habilitadas (README).

**Ferramentas de build.** Montador AS na versão mantida em
[flamewing/asl-releases](https://github.com/flamewing/asl-releases) e conversor
[Clownacy/p2bin](https://github.com/Clownacy/p2bin), localizados pelo script comum
[common.lua L433-L435 e L741-L750](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/build_tools/lua/common.lua#L433-L435)
(acesso 2026-10-12). O driver de som é comprimido em Kosinski durante o build; a opção de
"compressão melhorada" fica desligada porque só a compressão original gera a ROM exata
[buildSK.lua](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/buildSK.lua)
(acesso 2026-10-12). As amostras de DAC ficam no repositório como WAV e são convertidas para PCM
ou DPCM no build, com uma tabela de deltas
[common.lua L581-L614 e L671-L693](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/build_tools/lua/common.lua#L581-L614)
(acesso 2026-10-12).

**Arquivos principais** (tamanhos e contagem de linhas medidos via `gh api` em 2026-10-12):
- `s3.asm`: 2,87 MB, 119.732 linhas, Sonic 3 sozinho.
- `sonic3k.asm`: 4,77 MB, 203.832 linhas, S&K e S3&K.
- `sonic3k.constants.asm` (endereços de RAM, campos de objeto, mapa de SRAM),
  `sonic3k.macros.asm`, `sonic3k.macrosetup.asm`.
- Pastas `General` (telas, menus, estágio especial, sprites de inimigos e do jogador), `Levels`
  (uma pasta por zona com tiles, blocos, chunks, colisão, layout, objetos, anéis, paletas),
  `Sound` (driver, músicas, efeitos, DAC, PCM), `Lockon S3` (dados do lock-on), `SonLVL INI Files`
  e `SonED Projects` (projetos para editores de fase) [README.md](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md)
  e [árvore do commit](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163)
  (acesso 2026-10-12).
- Zonas com pasta em `Levels`: AIZ, ALZ, BPZ, CGZ, CNZ, DDZ, DEZ, DPZ, EMZ, FBZ, HCZ, HPZ, ICZ,
  LBZ, LRZ, MGZ, MHZ, SOZ, SSZ, mais Gumball, Pachinko, Slots e Misc (mesma árvore).

**O que o README diz sobre o motor.** O S&K (e o Sonic 3) estendem o código do Sonic 2, mas
reformulam vários sistemas: descompressão Kosinski Moduled para arte em tempo real, mudanças na
tabela de status dos objetos, rotinas prontas para relação pai e filho entre objetos, e um sistema
de desenho de fase refeito que tira trabalho do VBlank. O jogo é "fortemente orientado a eventos",
com instruções fixas em código para cada fase. O README também avisa que a nomenclatura é
inconsistente e que muito código e dado ainda não foi identificado
[README.md](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md)
(acesso 2026-10-12).

**Vetores e interrupções.** Na tabela de vetores do 68000, as entradas de H-INT e V-INT apontam
para posições na RAM (`H_int_jump` e `V_int_jump`), onde o jogo grava uma instrução de salto e o
endereço da rotina desejada; assim a rotina de interrupção é trocada em tempo de execução
[sonic3k.asm L54-L61](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L54-L61),
[L275-L276](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L275-L276)
(acesso 2026-10-12).

**Licença.** O README abre com um aviso: conteúdo apenas para fins informativos e educacionais,
uso comercial proibido, e a Sonic Retro "não reivindica propriedade de nenhum código" do
repositório. Não há licença de software livre
[README.md](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md)
(acesso 2026-10-12). Consequência [dedução]: a skdisasm serve como especificação para ler e
citar; nada dela (código ou dados) pode entrar no nosso repositório.

**Fontes primárias desta seção:** skdisasm (README, scripts de build, sonic3k.asm).

**Impacto por caminho**
- B: engines da comunidade normalmente já embutem a lógica de leitura da ROM e de lock-on; o port
  herda essas escolhas [dedução].
- C: a skdisasm é o "manual de referência" da reimplementação; a organização por zona ajuda a
  dividir o trabalho em fatias pequenas [dedução].
- D: o fato de a skdisasm remontar a ROM exata é a base de qualquer decompilação "matching": cada
  função traduzida pode ser verificada byte a byte contra o original [dedução]. O risco legal é
  maior, porque o código decompilado deriva diretamente do código da Sega (ver BRIEF, regra 1).
- Extensibilidade: a separação por zona e por tipo de dado (`Levels/<zona>/Layout`, `Collision`,
  `Object Pos`, `Ring Pos`, `Palettes`) é um bom modelo de organização para conteúdo novo em
  formato próprio [dedução].

## 3. Lock-on: como o S&K combina cartuchos

**Conceito.** O S&K tem uma porta no topo; um circuito combina os chips de ROM num único espaço de
endereçamento, e o console enxerga um cartucho grande. A Sega Retro atribui a ideia ao prazo
estourado do Sonic 3, que foi dividido em dois jogos
[Sega Retro: Lock-On Technology](https://web.archive.org/web/20250218035418/https://segaretro.org/Lock-On_Technology)
(acesso 2026-10-12) [fonte antiga: cópia de 2025-02].

**Mapa de endereços.**
- ROM do S&K em $000000-$1FFFFF e cartucho encaixado a partir de $200000 até $3FFFFF: o banco de
  dados do emulador BlastEm descreve o S&K (MK-1563) como ROM até $1FFFFF mais um dispositivo
  "LOCK-ON" em $200000-$3FFFFF, e o Sonic 3 (MK-1079) como ROM até $1FFFFF mais a variante "só
  save" do mapper da Sega em $200000
  [BlastEm rom.db, linhas 764-797](https://www.retrodev.com/repos/blastem/file/tip/rom.db)
  (acesso 2026-10-12) [data da fonte desconhecida].
- A SCHG resume: no S3&K, tudo abaixo de $200000 está na ROM do S&K e tudo acima está na ROM do
  Sonic 3 encaixada
  [SCHG: Sonic 3 & Knuckles](https://web.archive.org/web/20250319112414/https://info.sonicretro.org/SCHG:Sonic_the_Hedgehog_3_%26_Knuckles)
  (acesso 2026-10-12) [fonte antiga: 2020-03].
- Chip extra do Knuckles in Sonic 2 (256 KB, "UPMEM"): no Genesis Plus GX ele é mapeado em
  $300000-$3FFFFF (espelhado) quando o registrador do mapper recebe 1, e a ROM encaixada volta a
  aparecer ali quando recebe 0
  [md_cart.c L1260-L1290](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/cart_hw/md_cart.c#L1260-L1290);
  o mesmo arquivo carrega a ROM do S&K (2 MB) e o UPMEM (256 KB) como arquivos separados
  [md_cart.c L928-L963](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/cart_hw/md_cart.c#L928-L963)
  (acesso 2026-10-12; commit de 2026-10-06).

**Detecção no código do S&K** (rotina `Test_LockOn`,
[sonic3k.asm L271-L360](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L271-L360),
acesso 2026-10-12). Descrição do fluxo, com minha leitura do código marcada como [dedução]:
1. Desliga o acesso à SRAM e compara o campo de sistema do cabeçalho da ROM encaixada (em
   $200100) com os textos de sistema "Mega Drive" e "Genesis"; se nenhum bate e nem os 4 primeiros
   bytes são "SEGA", segue para o S&K normal.
2. Compara a série da ROM encaixada (em $200180) com uma lista de três séries do Sonic 2 e uma do
   Sonic 3 ([L348-L352](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L348-L352)).
3. Se for o Sonic 3, inicia o S&K normal, que então roda como S3&K; se for o Sonic 2, liga o
   registrador do mapper e salta para $300000, onde está o código do chip extra
   ([L346](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L346));
   se nenhuma série bate, inicia o modo Blue Sphere [dedução sobre os ramos].
- Comportamento visível descrito pela Sega Retro: com o Sonic 1, a tela "No Way?" libera o jogo
  Blue Sphere ao apertar três botões juntos; com outro jogo, aparece um único estágio de Blue
  Sphere gerado a partir do cabeçalho da ROM encaixada; jogos maiores que 2 MB dão boot no S&K
  porque o mapper enxerga os últimos 2 MB; jogos com bateria podem perder o save
  [Sega Retro: Lock-On Technology](https://web.archive.org/web/20250218035418/https://segaretro.org/Lock-On_Technology)
  (acesso 2026-10-12) [fonte antiga: cópia de 2025-02].

**Dados do Sonic 3 usados pelo S&K.** Com `Sonic3_Complete=0`, o fim do `sonic3k.asm` posiciona
uma tabela de ponteiros em $200000, para combinar com a ROM do Sonic 3; com 1, inclui os dados do
Sonic 3 no próprio binário
[sonic3k.asm L203824-L203829](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L203824-L203829)
(acesso 2026-10-12). O arquivo de dados do lock-on define o início da ROM encaixada, o cabeçalho e
a posição da série (+$180)
[LockOn Data.asm L1-L9](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Lockon%20S3/LockOn%20Data.asm#L1-L9)
(acesso 2026-10-12). A página do S&K na Sonic Retro afirma que há indícios no Sonic 3 de que o
lock-on foi planejado desde o início (ponteiros no código do Sonic 3)
[Sonic Retro: Sonic & Knuckles](https://web.archive.org/web/20250304220129/https://info.sonicretro.org/Sonic_%26_Knuckles)
(acesso 2026-10-12) [fonte antiga: 2024-11].

**Sonic 3 sozinho versus S3&K.** No S3&K: Knuckles jogável nas zonas do Sonic 3, 8 slots de save
em vez de 6 (gravados na FRAM do cartucho do Sonic 3), Super Emeralds em Hidden Palace, os três
estágios de bônus escolhidos pela quantidade de anéis, slots de save mostrando vidas e continues,
e pequenas diferenças de posição de objetos nas zonas do Sonic 3 (Launch Base em especial)
[Sonic Retro: Sonic 3 & Knuckles](https://web.archive.org/web/20250304232052/https://info.sonicretro.org/Sonic_the_Hedgehog_3_%26_Knuckles)
(acesso 2026-10-12) [fonte antiga: 2024-11]. A skdisasm guarda 33 arquivos de posição de objetos
e anéis com sufixo "-S3" (por exemplo `Levels/AIZ/Object Pos/1-S3.bin` ao lado de `1.bin`),
contados na árvore do commit em 2026-10-12; leio isso como layouts separados para o Sonic 3
sozinho e para o S3&K [dedução].

**Fontes primárias desta seção:** skdisasm, Genesis Plus GX (código-fonte), BlastEm (banco de
dados de cartuchos), Sega Retro e SCHG.

**Impacto por caminho**
- B: um port precisa decidir se exige as duas ROMs (S3 e S&K) para o conteúdo completo; reproduzir
  só o S3&K simplifica [dedução].
- C: a reimplementação lê duas ROMs do usuário e monta o "cartucho combinado" em memória, sem
  emular o mapper: basta saber que dados acima de $200000 vêm do Sonic 3 [dedução]. Precisa
  decidir quais modos suportar (Sonic 3 sozinho, S&K sozinho, S3&K, Blue Sphere).
- D: a decompilação naturalmente segue o `sonic3k.asm`; a flag `Sonic3_Complete` mostra que um
  binário único S3&K é viável, mas os dados do Sonic 3 só podem vir da ROM do usuário [dedução].
- Extensibilidade: o próprio jogo usa ponteiros e listas paralelas para trocar conteúdo conforme o
  cartucho (dois conjuntos de objetos, layouts "-S3"); isso sugere que "pacotes de conteúdo"
  sobrepostos são um modelo natural para fases novas [dedução].

## 4. Formatos de compressão

| Formato | Ideia | Uso no S3/S&K | Decodificador na skdisasm |
|---------|-------|---------------|---------------------------|
| Kosinski | LZSS com campo de descrição de 16 bits | blocos e chunks de fase, driver de som, layouts do estágio especial do S&K | `Kos_Decomp` [L2587](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L2587); fila `Queue_Kos`/`Process_Kos_Queue` [L2835-L2872](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L2835-L2872) |
| Kosinski Moduled (KosM) | sequência de blocos Kosinski de até $1000 bytes | arte das fases (tiles) e de objetos | `Queue_Kos_Module` [L2690](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L2690), `Process_Kos_Module_Queue` [L2758](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L2758) |
| Nemesis | entropia sobre sequências de nibbles, específico para tiles 8x8 | arte carregada por PLC (inimigos, HUD, objetos comuns) | `Nem_Decomp` [L1805](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L1805), `Process_Nem_Queue` [L2182](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L2182) |
| Enigma | codificação de repetição para palavras de mapa de plano | mapas de telas (menus, Blue Sphere, competição, save) | `Eni_Decomp` [L2321](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L2321) |
| Sem compressão | dados brutos | layouts de fase e índices de colisão | não se aplica |

Os usos vêm das extensões dos arquivos na árvore da skdisasm (`.kos`, `.kosm`, `.nem`, `.eni`,
`.bin`; por exemplo `Levels/AIZ/Blocks/*.kos`, `Levels/AIZ/Tiles/*.kosm`, `Levels/AIZ/Layout/1.bin`)
[árvore do commit](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/Levels/AIZ)
(acesso 2026-10-12), e de [SndDrvInit, sonic3k.asm L1426-L1440](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L1426-L1440)
para o driver de som.

**Kosinski.** Variação de LZSS. Um campo de descrição de 16 bits, lido do bit menos significativo
para o mais significativo, diz para cada item se é byte literal, cópia curta "inline" (2 a 5 bytes,
até 256 bytes para trás) ou cópia completa (deslocamento de 13 bits, até 8192 bytes para trás; 2
a 9 bytes na forma de 2 bytes, ou até 256 bytes na forma de 3 bytes). Dois valores especiais da
forma de 3 bytes marcam fim de dados e "ler nova descrição"
[Sega Retro: Kosinski compression](https://web.archive.org/web/20240917204801/http://segaretro.org/Kosinski_compression)
(acesso 2026-10-12) [fonte antiga: cópia de 2024-09]. O compressor aberto mdcomp usa janela de
busca de 8192 bytes, janela à frente de 256 bytes e descrição com bits em ordem little-endian
[mdcomp kosinski.cc L55-L75](https://github.com/flamewing/mdcomp/blob/72c6df405a75d322c5b3722da46c3abb864d3793/src/lib/kosinski.cc#L55-L75)
(acesso 2026-10-12) [fonte antiga: 2025-07].

**Kosinski Moduled.** Cabeçalho de 2 bytes: nibble alto é o número de módulos menos 1, os 12 bits
restantes são o tamanho do último módulo; os demais módulos têm $1000 bytes descomprimidos e são
alinhados a múltiplos de $10; o valor $A000 é tratado como $8000. O limite de $1000 vem do buffer
intermediário de onde a arte vai por DMA para a VRAM
[Sega Retro: Kosinski compression](https://web.archive.org/web/20240917204801/http://segaretro.org/Kosinski_compression)
(acesso 2026-10-12) [fonte antiga: cópia de 2024-09]. Confirmações independentes: o buffer de
$1000 bytes existe na RAM do jogo
([sonic3k.constants.asm L335](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L335))
e o mdcomp define módulos de 4096 bytes com alinhamento de 16
([kosinski.hh L29](https://github.com/flamewing/mdcomp/blob/72c6df405a75d322c5b3722da46c3abb864d3793/include/mdcomp/kosinski.hh#L29))
(acesso 2026-10-12). O README da skdisasm atribui ao KosM a descompressão de arte "em tempo real"
[README.md](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md).

**Nemesis.** Feito para tiles de 8x8 (blocos de $20 bytes). Divide os dados em sequências de 1 a 8
nibbles iguais e as codifica com códigos de prefixo (o compressor da Sega usava Shannon-Fano);
palavra inicial com o número de tiles e um bit que liga o modo XOR (cada linha codificada como
diferença da anterior); tabela de códigos; fluxo de bits com um código especial de 6 bits para
valores literais. A descompressão é lenta, e a rotina padrão limita o trabalho a cerca de 3 tiles
por quadro. A mesma página afirma que no Sonic 3 e no S&K a maior parte da arte passou para
Kosinski, o que permitiu trocar a aparência da fase entre atos sem pausas
[Sega Retro: Nemesis compression](https://web.archive.org/web/20240917211506/http://segaretro.org/Nemesis_compression)
(acesso 2026-10-12) [fonte antiga: cópia de 2024-09]. Existe compressor aberto que reproduz bit a
bit a saída da Sega ([Clownacy/clownnemesis](https://github.com/Clownacy/clownnemesis), acesso
2026-10-12) [fonte antiga: 2024-03].

**Enigma.** Para mapas de plano (palavras de 16 bits com prioridade, paleta, espelhamento e índice
de tile). Cabeçalho de 6 bytes (tamanho do valor inline, quais bits de flag podem variar, palavra
incremental, palavra literal) seguido de uma lista de comandos de 2 ou 3 bits de tipo com contador
de repetição de 4 bits; o decodificador soma um "tile base" a cada palavra
[Sega Retro: Enigma compression](https://web.archive.org/web/20250717212822/https://segaretro.org/Enigma_compression)
(acesso 2026-10-12) [fonte antiga: cópia de 2025-07].

**Amostras de DAC.** Guardadas como DPCM (diferenças indexadas numa tabela de deltas) e convertidas
de WAV no build [common.lua L589-L614](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/build_tools/lua/common.lua#L589-L614)
(acesso 2026-10-12).

**Implementações abertas.** mdcomp (Flamewing): Kosinski, Nemesis, Enigma, Saxman, Comper, Rocket,
KosPlus e outros; biblioteca em LGPL-3.0 e rotinas em assembly em 0BSD
[mdcomp README](https://github.com/flamewing/mdcomp/blob/72c6df405a75d322c5b3722da46c3abb864d3793/README.md)
(acesso 2026-10-12) [fonte antiga: 2025-07].

**Fontes primárias desta seção:** Sega Retro (páginas de compressão), skdisasm, mdcomp.

**Impacto por caminho**
- B: engines existentes já trazem decodificadores; nada a fazer além de conferir licença.
- C: os quatro decodificadores são pequenos e totalmente especificados; dá para escrever do zero a
  partir da documentação, com testes que comparam a saída contra o mdcomp numa ROM do usuário
  [dedução]. Reaproveitar código do mdcomp exige respeitar a LGPL-3.0.
- D: os decodificadores originais em 68000 entram na decompilação como funções comuns; são bons
  candidatos para as primeiras traduções verificadas, por serem curtos e puros [dedução].
- Extensibilidade: esses formatos existem para economizar ROM de 1994; conteúdo novo não precisa
  deles e pode usar formatos abertos (PNG, JSON); os decodificadores ficam só para ler a ROM do
  usuário [dedução].

## 5. Layout de fases: arte, blocos, chunks, colisão, objetos e anéis

**Hierarquia.** Tile de 8x8 pixels em 4 bits por pixel ($20 bytes); bloco de 16x16 formado por 4
tiles; chunk de 128x128 formado por 8x8 blocos (no Sonic 1 e no Sonic CD o chunk era de 256x256)
[SPG: Solid Tiles](https://web.archive.org/web/20250306113603/https://info.sonicretro.org/SPG:Solid_Tiles)
(acesso 2026-10-12) [fonte antiga: 2024-05]. Na RAM do jogo: tabela de chunks com $80 bytes por
chunk ($8000 no total) e tabela de blocos com 8 bytes por bloco e espaço para $300 blocos
[sonic3k.constants.asm L290 e L298](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L290-L298)
(acesso 2026-10-12).

**Formatos (SCHG)**
[SCHG: Level Editing](https://web.archive.org/web/20250319093529/https://info.sonicretro.org/SCHG:Sonic_the_Hedgehog_3_%26_Knuckles/Level_Editing)
(acesso 2026-10-12) [fonte antiga: 2020-03]:
- Bloco 16x16: quatro palavras de padrão de VDP (prioridade, linha de paleta, espelhamento
  vertical e horizontal, índice do tile).
- Chunk 128x128: 64 palavras, uma por bloco, com dois pares de bits de solidez (camada normal e
  camada alternativa: nada, só por cima, laterais e baixo, sólido total), espelhamentos e índice de
  bloco de 10 bits.
- Layout: guardado sem compressão. Cabeçalho de 8 bytes (largura do primeiro plano, largura do
  fundo, altura do primeiro plano, altura do fundo, em chunks), seguido de 64 ponteiros de linha
  (alternando primeiro plano e fundo), e depois um byte por chunk. Isso limita a altura da fase a
  $1000 pixels, o dobro do Sonic 2. A RAM confirma o cabeçalho de 8 bytes e a área de linhas
  ([sonic3k.constants.asm L292-L293](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L292-L293))
  e a rotina `Load_Level` copia $1000 bytes do layout para a RAM
  ([sonic3k.asm L38782-L38800](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L38782-L38800))
  (acesso 2026-10-12).
- Objetos: 6 bytes por objeto: X (palavra), uma palavra com 3 flags (carregar independentemente da
  posição Y, espelhamento vertical, espelhamento horizontal) mais Y em 12 bits, o número do objeto
  na lista de ponteiros e o subtipo, copiado para o byte $2C da tabela de status.
- Anéis: 4 bytes por anel (X e Y), lidos direto da ROM; a lista começa com uma entrada zerada e
  termina com um marcador; até 511 anéis por fase, contra 255 no Sonic 2. A RAM guarda só uma
  palavra de estado por anel ([sonic3k.constants.asm L355](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L355))
  e uma janela de anéis entre a câmera menos 8 e a câmera mais 328 pixels
  ([L395-L397](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L395-L397))
  (acesso 2026-10-12).
- Lista de IDs de fase (zona e ato em dois bytes) na mesma página da SCHG.

**Colisão de terreno**
- Cada bloco aponta para um "Solid Tile" com um array de 16 alturas (0 a 16), um array de larguras
  para sensores horizontais e um ângulo; ângulo 255 é uma flag que faz o jogador "encaixar" no
  múltiplo de 90 graus mais próximo; blocos podem ser espelhados; há solidez total, só por cima, e
  laterais e baixo
  [SPG: Solid Tiles](https://web.archive.org/web/20250306113603/https://info.sonicretro.org/SPG:Solid_Tiles)
  (acesso 2026-10-12) [fonte antiga: 2024-05].
- Duas camadas (primária e secundária) por ato, usadas para loops e caminhos sobrepostos;
  `LoadSolids` escolhe o índice do ato, e o endereço da camada secundária é calculado de forma
  diferente para dados do Sonic 3 (bloco seguinte, +$600) e do S&K (formato intercalado, +1)
  [sonic3k.asm L9575-L9600](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L9575-L9600)
  (acesso 2026-10-12); um ponteiro na RAM indica a camada em uso
  ([sonic3k.constants.asm L689-L696](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L689-L696)).
- Arrays de altura e de ângulo existem em duas versões, S&K e Sonic 3 (`Levels/Misc/Height
  Maps.bin` e `Height Maps S3.bin`, `angles.bin` e `Angles S3.bin`, mais versões "Rotated")
  [árvore Levels/Misc](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/Levels/Misc)
  (acesso 2026-10-12).

**Paletas, carregamento de arte e animação de tiles**
- Paletas por fase em `Levels/<zona>/Palettes`, com tabelas de ponteiros separadas para Sonic 3 e
  S&K (`Levels/Misc/Palette pointers.asm` e `Palette pointers S3.asm`), e paleta própria para a
  água [árvore Levels/Misc](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/Levels/Misc),
  [sonic3k.constants.asm L534-L540](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L534-L540)
  (acesso 2026-10-12).
- PLC (Pattern Load Request): palavra de cabeçalho com o número de entradas menos 1; cada entrada
  tem o endereço da arte Nemesis na ROM e o destino na VRAM
  [SCHG: Art Editing](https://web.archive.org/web/20250307172306/https://info.sonicretro.org/SCHG:Sonic_the_Hedgehog_3_%26_Knuckles/Art_Editing)
  (acesso 2026-10-12) [fonte antiga: 2022-11]; rotina `Load_PLC`
  [sonic3k.asm L2026](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L2026)
  e fila de até 16 pedidos Nemesis ([sonic3k.constants.asm L622](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L622)).
- DPLC (PLC dinâmica, troca de tiles por quadro de animação): um formato para os personagens
  jogáveis (igual ao Sonic 2) e outro para os demais objetos
  [SCHG: Object Editing](https://web.archive.org/web/20250313022206/https://info.sonicretro.org/SCHG:Sonic_the_Hedgehog_3_%26_Knuckles/Object_Editing)
  (acesso 2026-10-12) [fonte antiga: 2020-03]; rotina `Perform_Player_DPLC`
  [sonic3k.asm L25300](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L25300).
- Tiles animados por zona: uma tabela associa a cada fase uma rotina de animação e uma lista de
  carregamento [sonic3k.asm L53866-L53889](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L53866-L53889)
  (acesso 2026-10-12).
- Em zonas como MHZ, blocos e chunks vêm em conjuntos "Primary", "Secondary" e "Custom"
  ([árvore Levels/MHZ](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/Levels/MHZ),
  acesso 2026-10-12); leio isso como um conjunto comum mais complementos por ato [dedução].

**Eventos de fase.** O laço principal chama rotinas de eventos especiais e de tela a cada quadro
([sonic3k.asm L7924 e L7930](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L7916-L7953)),
e o README descreve o jogo como fortemente orientado a eventos fixos em código por fase
[README.md](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md)
(acesso 2026-10-12).

**Editores existentes.** A skdisasm traz projetos para SonLVL e SonED2
[README.md](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md)
(acesso 2026-10-12).

**Fontes primárias desta seção:** SCHG (Level, Object e Art Editing), Sonic Physics Guide,
skdisasm.

**Impacto por caminho**
- B: o formato de dados vem pronto; o que pesa é o quanto a engine lê da ROM versus o que ela
  embute [dedução].
- C: os formatos são compactos e bem documentados; ler blocos, chunks e layout é trabalho pequeno.
  O difícil são os eventos de fase, que estão em código e não em dados [dedução, com base no
  README].
- D: a decompilação herda os eventos como funções; a dificuldade passa a ser tornar esse código
  legível e modular [dedução].
- Extensibilidade: a hierarquia tile, bloco, chunk e layout, mais listas de objetos e anéis, é um
  bom ponto de partida para fases novas e já tem editores (SonLVL). Os limites do formato original
  (índice de chunk em 1 byte, ou seja, 256 chunks por fase; altura máxima de $1000 pixels; 511
  anéis) devem ser levantados num formato próprio [dedução]. Eventos de fase precisam virar dados
  ou scripts para que fases novas não exijam mexer no núcleo [dedução].

## 6. Objetos

**Tabela de status (SST).** Cada objeto ocupa $4A bytes
([sonic3k.constants.asm L113](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L113)),
e a área de objetos tem 110 posições: jogador 1, jogador 2 (Tails ou segundo jogador), uma posição
reservada, 90 posições dinâmicas e posições fixas para bolhas de respiração, cauda do Tails,
poeira, escudos, estrelas de invencibilidade e respingo de água
[sonic3k.constants.asm L310-L330](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L310-L330)
(acesso 2026-10-12).

Campos principais (deslocamento e significado, conforme os comentários de
[sonic3k.constants.asm L8-L65](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L8-L65),
acesso 2026-10-12):
- $00: endereço da rotina do objeto (32 bits). Diferente do Sonic 2, o registro guarda o ponteiro
  de código e não um número de tipo [dedução a partir do campo e do README].
- $04 flags de desenho; $05 rotina interna; $06 e $07 altura e largura em pixels; $08 prioridade;
  $0A padrão de arte; $0C ponteiro de mapeamentos.
- $10 e $14 posição X e Y (palavra, ou palavra longa quando é preciso precisão extra); $18 e $1A
  velocidade X e Y; $1C velocidade no chão; $1E e $1F raios de colisão.
- $20, $23 e $24 animação, quadro e temporizador; $26 ângulo (256 unidades = 360 graus); $28
  tipo e tamanho de colisão; $2A status; $2C subtipo; $42 a $48 pai, filho e endereço na tabela de
  respawn.

**Ciclo de vida.**
- Carregamento: `Load_Sprites` escolhe a lista de objetos conforme a zona (lista do Sonic 3 ou do
  S&K) e lê a lista de posições pela janela da câmera
  ([sonic3k.asm L37433-L37530](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L37433-L37530));
  uma tabela de respawn com 1 byte por objeto da fase lembra o que já foi destruído
  ([sonic3k.constants.asm L357](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L357))
  (acesso 2026-10-12).
- Listas de objetos: a lista 1 atende as fases do Sonic 3, Flying Battery, o modo para 2 jogadores
  e os bônus; a lista 2 atende as fases do S&K. Muitos objetos nem estão nas listas, porque só os
  que aparecem nas posições de fase precisam de número
  [SCHG: Object Editing](https://web.archive.org/web/20250313022206/https://info.sonicretro.org/SCHG:Sonic_the_Hedgehog_3_%26_Knuckles/Object_Editing)
  (acesso 2026-10-12) [fonte antiga: 2020-03]. Na skdisasm: `Levels/Misc/Object pointers - S3
  Set.asm`, `SK Set 1.asm` e `SK Set 2.asm`
  ([árvore Levels/Misc](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/Levels/Misc)).
- Execução: `Process_Sprites` roda o código de cada objeto
  ([sonic3k.asm L36005](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L36005));
  `MoveSprite` aplica velocidade e gravidade
  ([L36072-L36078](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L36072-L36078));
  `Animate_Sprite` interpreta scripts de animação
  ([L36197](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L36197));
  `Draw_Sprite` coloca o objeto numa fila de desenho com 8 níveis de prioridade de $80 bytes cada
  ([L36171](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L36171),
  [sonic3k.constants.asm L307](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L307));
  `Render_Sprites` monta a tabela de sprites do VDP
  ([L36358](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L36358)).
- Colisão com objetos: `TouchResponse`
  ([L20646](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L20646))
  só considera objetos inscritos numa lista de colisão de $80 bytes
  ([sonic3k.constants.asm L338](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L338))
  (acesso 2026-10-12).

**Mapeamentos de sprite.** Tabela de deslocamentos por quadro; cada quadro tem uma palavra com o
número de peças e 6 bytes por peça (Y relativo, tamanho de 1x1 a 4x4 tiles, padrão de VDP, X
relativo)
[SCHG: Object Editing](https://web.archive.org/web/20250313022206/https://info.sonicretro.org/SCHG:Sonic_the_Hedgehog_3_%26_Knuckles/Object_Editing)
(acesso 2026-10-12) [fonte antiga: 2020-03].

**Ordem do laço principal da fase** (`LevelLoop`,
[sonic3k.asm L7916-L7953](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L7916-L7953),
acesso 2026-10-12): pausa; fila Kosinski; espera do VBlank; contador de quadros; entrada de demo;
animação de paleta; eventos especiais; carregamento de objetos; execução dos objetos; rolagem do
fundo; eventos de tela; altura da água; anéis; tiles animados; filas Nemesis e KosM; osciladores;
quadro dos anéis; montagem da tabela de sprites. Essa ordem define em que quadro cada efeito
aparece, e reproduzi-la é condição para bater quadro a quadro com o original [dedução].

**Fontes primárias desta seção:** skdisasm, SCHG.

**Impacto por caminho**
- B: depende de quão fiel a engine é na ordem de atualização; divergências aparecem em objetos
  que dependem de outros no mesmo quadro [dedução].
- C: cada um dos objetos é uma pequena máquina de estados escrita à mão em 68000; reescrever todos
  é o grosso do trabalho do caminho C. A ordem do laço e o limite de 110 posições precisam ser
  respeitados para bater com o original [dedução].
- D: os objetos viram funções C que manipulam um registro genérico de $4A bytes; ganhar
  legibilidade exige dar tipo a esse registro por objeto [dedução].
- Extensibilidade: o modelo "registro com ponteiro de código e subtipo" mapeia bem para um registro
  de tipos de objeto em que cada tipo é um módulo isolado, que é o que o objetivo 2 pede [dedução].

## 7. Física e colisão do jogador

Valores do Sonic Physics Guide (SPG), que diz valer para os quatro Sonic de Mega Drive e o Sonic
CD, conferidos na skdisasm quando possível
([SPG: Running](https://web.archive.org/web/20250326080759/https://info.sonicretro.org/SPG:Running)
[fonte antiga: 2025-01],
[SPG: Jumping](https://web.archive.org/web/20250215072233/http://info.sonicretro.org/SPG:Jumping)
[fonte antiga: 2023-07],
[SPG: Characters](https://web.archive.org/web/20250306134505/https://info.sonicretro.org/SPG:Characters)
[fonte antiga: 2023-07]; acesso 2026-10-12):

| Grandeza | SPG | skdisasm (S3K) |
|----------|-----|----------------|
| Aceleração | 0,046875 (12 subpixels) | $C em [L21951](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L21951) |
| Desaceleração (inverter direção) | 0,5 (128 subpixels) | $80 em [L21952](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L21952) |
| Fricção | 0,046875 | [não verificado] na skdisasm |
| Velocidade máxima no chão | 6 | $600 em [L21950](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L21950) |
| Pulo (Sonic, Tails) | 6,5 | $680 em [L23342](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L23342) |
| Pulo (Knuckles) | 6 | $600 em [L32494](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L32494) |
| Pulo super / debaixo d'água | não consultado | $800 e $380 em [L23345-L23350](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L23345-L23350) |
| Corte do pulo ao soltar o botão | velocidade Y limitada a -4 | -$400 (-$200 na água) em [L23404-L23407](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L23404-L23407) |
| Limite de subida | não consultado | -$FC0 (-15,75) em [L23424](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L23424) |
| Gravidade | 0,21875 (56 subpixels) | $38 em `MoveSprite` [L36078](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L36078) |
| Raios do Sonic em pé | largura 9, altura 19 | 9 e $13 em [L21940-L21943](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L21940-L21943) |

**Representação numérica.** O SPG divide o pixel em 256 subpixels e converte valores decimais
multiplicando por 256 (SPG Running). Na skdisasm, posições são palavras ou palavras longas "quando
é preciso precisão extra" e velocidades são palavras
([sonic3k.constants.asm L15-L22](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L15-L22));
leio isso como ponto fixo 16.16 para posição e 8.8 para velocidade [dedução]. Ângulos usam 256
unidades por volta ([L29](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L29)).
Os parâmetros de velocidade máxima, aceleração e desaceleração ficam em variáveis de RAM lidas por
`Sonic_Move` ([sonic3k.constants.asm L669-L671](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L669-L671),
[sonic3k.asm L22463](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L22463));
é assim que tênis de velocidade, água e forma super mudam a física [dedução].

**Comportamentos documentados no SPG** (acesso 2026-10-12):
- Movimento: ao inverter a direção, se a soma da desaceleração troca o sinal, a velocidade vira
  0,5 no sentido oposto; fricção só sem entrada horizontal; "control lock" bloqueia a entrada
  horizontal no chão por um tempo (SPG Running).
- Pulo: impulso aplicado na direção perpendicular ao ângulo do chão; o jogo checa o botão de pulo
  antes de mover o jogador, então no quadro do pulo ele não se move; pulo a partir de rolamento usa
  o tamanho errado de colisão e causa um salto de 5 pixels ao aterrissar (SPG Jumping).
- Sensores: A e B no chão, C e D no teto, E e F de empurrar; quatro modos (chão, parede direita,
  teto, parede esquerda) escolhidos pelo ângulo a cada colisão, usando o ângulo do quadro anterior;
  no S3K os sensores de empurrar também ficam ativos em ângulos múltiplos de 90 graus
  [SPG: Slope Collision](https://web.archive.org/web/20250130125226/https://info.sonicretro.org/SPG:Slope_Collision)
  [fonte antiga: 2023-08]. Cada sensor procura a superfície em até dois blocos ("regressão" e
  "extensão", até 32 pixels)
  [SPG: Solid Tiles](https://web.archive.org/web/20250306113603/https://info.sonicretro.org/SPG:Solid_Tiles)
  [fonte antiga: 2024-05].
- Personagens: raio de empurrar 10 para todos; Sonic rolando 7 por 14; Tails em pé 9 por 15;
  Knuckles planando, escalando ou deslizando 10 por 10 (SPG Characters).
- Habilidades
  [SPG: Special Abilities](https://web.archive.org/web/20250130134737/https://info.sonicretro.org/SPG:Special_Abilities)
  [fonte antiga: 2025-01]: spindash do Sonic 2, 3 e K (carga sobe 2 por toque até 8; saída a 8
  mais metade da carga, máximo 12); insta-shield (hitbox com raio 24, 49x49, por 14 quadros, sem
  mudar a velocidade); voo do Tails (aceleração 0,09375, gravidade 0,03125, gravidade -0,125 ao
  apertar até a velocidade Y passar de -1, 480 quadros de voo); planeio do Knuckles (começa a 4,
  acelera 0,015625 por quadro até 24, gravidade 0,125 com regra própria, soltar multiplica X por
  0,25, agarra em paredes).
- Escudos elementais: as rotinas existem na skdisasm (`Sonic_ShieldMoves`
  [L23432](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L23432),
  `Sonic_InstaShield` [L23508](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L23508),
  objetos de escudo em [L34606-L34972](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L34606-L34972)).
  Segundo o SPG: escudo de fogo no ar fixa X em 8 na direção do personagem e Y em 0; escudo de
  bolha desce a 8 e quica a 7,5 na direção perpendicular ao chão; escudo elétrico faz pulo duplo
  com Y em -5,5; anéis num raio de cerca de 64 pixels são atraídos pelo escudo elétrico
  [SPG: Elemental Shields](https://web.archive.org/web/20250305221307/https://info.sonicretro.org/SPG:Elemental_Shields)
  (acesso 2026-10-12) [fonte antiga: 2023-07]. Esses valores não foram conferidos na skdisasm
  [não verificado].
- Debaixo d'água: aceleração, desaceleração, fricção e velocidade máxima caem pela metade (máxima
  3), gravidade 0,0625, pulo 3,5 (3 para o Knuckles), corte do pulo em -2; ao entrar na água X cai
  pela metade e Y para um quarto; ao sair, Y dobra se for maior que -4, limitado a -16
  [SPG: Underwater](https://web.archive.org/web/20250313185607/https://info.sonicretro.org/SPG:Underwater)
  (acesso 2026-10-12) [fonte antiga: 2025-03]. O pulo de 3,5 e o corte em -2 batem com $380 e
  -$200 na skdisasm (tabela acima).

**Fontes primárias desta seção:** Sonic Physics Guide (Sonic Retro) e skdisasm.

**Impacto por caminho**
- B: engines da comunidade já perseguem essa física; o risco é perder casos de borda [dedução].
- C: os números básicos são poucos e confirmados; o difícil é reproduzir a ordem exata das checagens
  e os bugs documentados (atraso do pulo, aterrissagem com 5 pixels) que mudam rotas e speedruns
  [dedução]. A física é a área com melhor documentação de comportamento.
- D: a física vem junto com o código; a verificação é direta [dedução].
- Extensibilidade: como velocidade, aceleração e raios já são parâmetros por personagem, um
  personagem novo pode ser descrito como dados (constantes e habilidades plugáveis) [dedução].

## 8. Save

**Hardware.** O cartucho do Sonic 3 tem memória ferroelétrica (FRAM) e não usa bateria; a placa
lista um chip RAMTRON FM1208S
[lista de chips da placa, espelho na GenDev](https://gendev.spritesmind.net/mirrors/www.nepereny.com/misc2/games/genesis_sonic3.htm)
(acesso 2026-10-12) [terceiros] [data da fonte desconhecida]. O S&K sozinho não tem memória de
save e, no S3&K, grava na FRAM do cartucho do Sonic 3
[Sonic Retro: Sonic 3 & Knuckles](https://web.archive.org/web/20250304232052/https://info.sonicretro.org/Sonic_the_Hedgehog_3_%26_Knuckles)
[fonte antiga: 2024-11];
[Genesis Plus GX sram.c L216-L224](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/cart_hw/sram.c#L216-L224)
(acesso 2026-10-12).

**Endereços.** O cabeçalho do Sonic 3 declara memória que salva, em bytes ímpares, de $200001 a
$2003FF (dump do cabeçalho na
[Sega Retro: Sonic 3/Technical information](https://web.archive.org/web/20241219082847/https://segaretro.org/Sonic_the_Hedgehog_3/Technical_information),
[fonte antiga: cópia de 2024-12]; campo em
[s3.asm L66-L69](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/s3.asm#L66-L69)).
A skdisasm comenta que a SRAM do Sonic 3 e do S3&K tem 1 KB e que só os endereços ímpares são
usados ([sonic3k.constants.asm L249-L259](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L249-L259)).
Divergência registrada: o Genesis Plus GX reserva $200001-$203FFF para a ROM combinada
(sram.c L223-L224 acima). O acesso é ligado escrevendo 1 em $A130F1 e desligado escrevendo 0
([sonic3k.constants.asm L218](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L218),
rotinas `Read_SRAM` e `Write_SRAM` em
[sonic3k.asm L15728-L15845](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L15728-L15845))
(acesso 2026-10-12).

**Organização** ([sonic3k.constants.asm L255-L274](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L255-L274),
acesso 2026-10-12): uma área inicial não usada; dados da competição ($54 bytes) e sua cópia; dados
de jogo do Sonic 3 ($34 bytes) e sua cópia; dados de jogo do S&K ou S3&K ($54 bytes) e sua cópia.

**Integridade e cópia redundante.** Cada bloco é gravado duas vezes (principal e backup); a leitura
confere um checksum calculado por `Create_SRAMChecksum` e um valor fixo de integridade; se falhar,
o jogo restaura dados padrão. Opcionalmente as interrupções ficam mascaradas durante o acesso
([sonic3k.asm L15577-L15845](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L15577-L15845),
[sonic3k.constants.asm L507](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L507))
(acesso 2026-10-12).

**Migração do Sonic 3 para o S3&K.** Ao iniciar, se houver save válido do Sonic 3, o S3&K o
converte para o próprio formato: personagem guardado de outro jeito, IDs de fase ajustados,
memória de anéis do estágio especial e esmeraldas intercaladas
([SRAM_Load, sonic3k.asm L15577-L15727](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L15577-L15727),
comentários do código; acesso 2026-10-12).

**O que é salvo.** Sonic 3: 6 slots mais a opção sem save; salva por zona (não por ato), o
personagem e as esmeraldas; ao terminar o jogo, o slot permite escolher qualquer zona
[Sonic Retro: Sonic the Hedgehog 3](https://web.archive.org/web/20250313020250/https://info.sonicretro.org/Sonic_the_Hedgehog_3)
[fonte antiga: 2024-11]. S3&K: 8 slots, que também mostram vidas, continues e Super Emeralds
([Sonic Retro: S3&K](https://web.archive.org/web/20250304232052/https://info.sonicretro.org/Sonic_the_Hedgehog_3_%26_Knuckles),
[fonte antiga: 2024-11]). A rotina `SaveGame` grava a próxima fase e marca o slot como concluído
por regras diferentes para cada personagem, e o save fica desligado no S&K sozinho
([sonic3k.asm L15890-L15965](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L15890-L15965),
comentários do código; acesso 2026-10-12). Os dados de competição ($54 bytes) ficam numa área
própria ([sonic3k.constants.asm L345](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L345));
que sejam os recordes do Time Attack é [dedução] a partir do menu "RECORDS" em `Lockon S3/LockOn
Data.asm`.

**Fontes primárias desta seção:** skdisasm, Genesis Plus GX, Sega Retro, Sonic Retro.

**Impacto por caminho**
- B: a engine portada define o formato de save; importar um save do cartucho real seria um extra
  [dedução].
- C: o save é pequeno e bem descrito; dá para gravar no navegador (ver `web-platform.md`) e,
  opcionalmente, importar e exportar o bloco de 1 KB em bytes ímpares para compatibilidade com
  cartucho e emuladores [dedução].
- D: as rotinas de save chamam diretamente o registrador $A130F1 e a FRAM; a camada que imita esse
  hardware precisa ser código próprio, conforme a regra do caminho D no BRIEF [dedução].
- Extensibilidade: fases e personagens novos precisam de campos que o formato original não tem
  (o S3&K já teve de migrar do formato do Sonic 3); o melhor é um formato próprio versionado, com o
  formato original só para importação [dedução].

## 9. Música e driver de som

- Driver: cabeçalho "SONIC&K SOUND DRIVER, Modified SMPS Z80 Type 2 DAC", disassemblado por
  MarkeyJester, com rotinas de Linncaki e comentários e correções opcionais de Flamewing
  [Z80 Sound Driver.asm L1-L9](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Sound/Z80%20Sound%20Driver.asm#L1-L9)
  (acesso 2026-10-12). SMPS é uma família de drivers da Sega, com variantes para 68000 e para Z80;
  o código-fonte de uma versão de 1991 (SMPS Z80 Type 1 FM) foi publicado pelo Hidden Palace em
  2020-06-16, e a lista de jogos com SMPS Z80 inclui Sonic 3 e S&K
  [Sega Retro: SMPS](https://web.archive.org/web/20250415222734/https://segaretro.org/SMPS)
  (acesso 2026-10-12) [fonte antiga: cópia de 2025-04].
- Carga: no boot o 68000 descomprime (Kosinski) o driver e os dados do driver (ponteiros, envelopes
  de PSG, banco de vozes FM) para a RAM do Z80, e detecta consoles PAL
  [sonic3k.asm L1426-L1445](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L1426-L1445)
  (acesso 2026-10-12).
- Canais: até 6 FM e 3 PSG, ou 1 DAC, 5 FM e 3 PSG
  ([driver L175](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Sound/Z80%20Sound%20Driver.asm#L175)).
- Troca de banco: o Z80 acessa a ROM por uma janela; o registrador de banco fica em $6000 do
  espaço do Z80 e o número do banco sai dos bits altos do endereço do 68000
  ([driver L105 e L352-L361](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Sound/Z80%20Sound%20Driver.asm#L352-L361));
  a variante do Sonic 3 só aceita números de banco de 4 bits
  ([L309-L310](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Sound/Z80%20Sound%20Driver.asm#L309-L310))
  (acesso 2026-10-12).
- DAC: cada amostra tem banco próprio numa tabela
  ([L620-L637](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Sound/Z80%20Sound%20Driver.asm#L620-L637));
  a rotina de V-Int do driver roda uma vez por quadro e volta ao laço de reprodução de amostras,
  e durante o "SEGA" falado as interrupções ficam desligadas
  ([L463-L471](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Sound/Z80%20Sound%20Driver.asm#L463-L471))
  (acesso 2026-10-12).
- Tempo e tênis de velocidade: há divisor de tempo, acumulador, um "speedup" de tempo com prazo de
  expiração, e cópia do estado da música durante o jingle de vida extra
  ([L127-L172 e L187](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Sound/Z80%20Sound%20Driver.asm#L127-L172))
  (acesso 2026-10-12).
- Versões: `s3.asm` declara o driver do Sonic 3 e `sonic3k.asm` o do S&K, como versões diferentes
  para o conversor SMPS2ASM
  ([s3.asm L22](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/s3.asm#L22),
  [sonic3k.asm L26-L28](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L26-L28));
  a flag `FixMusicAndSFXDataBugs` indica que há bugs conhecidos nos dados de música e efeitos
  (mesmas linhas) (acesso 2026-10-12).
- Conteúdo: 60 arquivos em `Sound/Music` e 171 em `Sound/SFX`, contados na árvore do commit em
  2026-10-12. A SCHG separa ponteiros de música do Sonic 3 e do S&K e documenta formato de
  cabeçalho, amostras de DAC e um "banco universal de vozes"
  [SCHG: Sonic 3 & Knuckles](https://web.archive.org/web/20250319112414/https://info.sonicretro.org/SCHG:Sonic_the_Hedgehog_3_%26_Knuckles)
  [fonte antiga: 2020-03]. O teste de som do Sonic 3 sozinho já lista faixas de Flying Battery e
  Mushroom Hill como não usadas
  [Sonic Retro: Sonic the Hedgehog 3](https://web.archive.org/web/20250313020250/https://info.sonicretro.org/Sonic_the_Hedgehog_3)
  [fonte antiga: 2024-11] (acesso 2026-10-12).
- Ferramenta relacionada: o driver melhorado da comunidade
  [flamewing/flamedriver](https://github.com/flamewing/flamedriver) (acesso 2026-10-12).

**Fontes primárias desta seção:** skdisasm (driver comentado), Sega Retro (SMPS), SCHG.

**Impacto por caminho**
- B: a engine portada já traz uma solução de áudio; é preciso checar se toca os dados da ROM do
  usuário ou exige outro material [dedução].
- C: duas camadas: um interpretador do formato SMPS (sequenciador) e um sintetizador do YM2612 e do
  PSG. Escrever o sequenciador é tarefa de engine; escrever um sintetizador fiel é trabalho de
  especialista (ver `hardware.md`) [dedução]. Usar uma biblioteca aberta de síntese FM é uma
  decisão em aberto diante da regra "não é emulador" (pergunta 7).
- D: o driver roda no Z80 e fala com o chip diretamente; decompilar o 68000 não resolve o som, e a
  regra do caminho D exige reescrever essa camada como código próprio [dedução].
- Extensibilidade: músicas novas podem ser escritas no formato SMPS (há conversores como o
  SMPS2ASM) ou num formato moderno se o motor aceitar áudio gravado [dedução].

## 10. Efeitos de VDP e truques

- Troca de H-INT por modo e zona: o jogo grava o endereço do tratador de interrupção de linha na
  RAM e escolhe entre várias rotinas
  ([sonic3k.asm L275-L276, L8559-L8592, L9823-L9830](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L8559-L8592))
  (acesso 2026-10-12).
- Água: uma rotina copia cores para a CRAM no meio da tela, na linha da água, para superfícies de
  água irregulares (fases com água exceto Hydrocity)
  ([L1028-L1031](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L1028-L1031));
  outra copia a paleta de água inteira e só é usada em Hydrocity
  ([L1250-L1253](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L1250-L1253));
  com a tela toda debaixo d'água, a paleta de água vai por DMA no VBlank
  ([sonic3k.constants.asm L594](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L594))
  (acesso 2026-10-12).
- Detecção de "sistemas mais rápidos": o V-Int conta ciclos entre VBlanks, segundo o comentário
  "provavelmente para detectar PAL e outros temporizadores"
  ([L524](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L524)),
  e o jogo escolhe variantes da rotina de água "para sistemas mais rápidos" quando a contagem passa
  de um limite ([L1140-L1143](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L1140-L1143),
  [L8560 e L8590](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L8559-L8592))
  (acesso 2026-10-12).
- Modo competição em tela dividida: um tratador de H-INT apaga a tela, atualiza a rolagem vertical
  e envia a tabela de sprites da segunda metade; as tabelas de sprites usam dupla página para evitar
  sprites corrompidos em quadros com atraso, ao contrário do Sonic 2
  ([L974-L1027](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L974-L1027),
  [sonic3k.constants.asm L281-L286](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L281-L286))
  (acesso 2026-10-12).
- Mudança de rolagem vertical no meio do quadro na sequência do navio de guerra de Angel Island 2
  ([L104973-L104974](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L104973-L104974))
  (acesso 2026-10-12).
- Parallax: o buffer de rolagem horizontal tem $380 bytes e vai por DMA para a VRAM
  ([sonic3k.constants.asm L336](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L336));
  $380 bytes dão 4 bytes por linha para 224 linhas, ou seja, rolagem por linha nos dois planos
  [dedução]. A rolagem do fundo é calculada em `DeformBgLayer`
  ([sonic3k.asm L38315](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L38315))
  e o desenho de novas linhas de tiles usa um buffer de plano fora do VBlank
  ([sonic3k.constants.asm L541](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L541),
  README) (acesso 2026-10-12).
- Estágio especial (Blue Sphere): a skdisasm tem um arquivo de "mapas de perspectiva" pré-calculados
  (`General/Special Stage/Layout/Perspective Maps.bin` e a versão do Sonic 3) e rotinas que giram a
  paleta, atualizam o mapa e desenham as esferas como sprites
  (`Rotate_SSPal` [L11053](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L11053),
  `Update_SSMap` [L11085](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L11085),
  `Draw_SSSprites` [L12302](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L12302))
  (acesso 2026-10-12). Leio isso como chão desenhado a partir de quadros de perspectiva prontos com
  animação por rotação de paleta [dedução, não verificado].
- Quadros com atraso ("lag frames"): a rotina 0 do V-Int é a que roda quando o jogo não terminou o
  quadro, e há um contador para isso
  ([sonic3k.constants.asm L574](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L574))
  (acesso 2026-10-12).
- Tabela de sprites de $280 bytes ([L721](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L721)),
  compatível com 80 sprites de 8 bytes do modo H40 [dedução; limites do VDP em `hardware.md`].

**Fontes primárias desta seção:** skdisasm.

**Impacto por caminho**
- B: depende de a engine já reproduzir efeitos por linha; vale testar água e competição primeiro
  [dedução].
- C: o renderizador precisa trabalhar por linha (paleta e rolagem que mudam no meio da tela), não
  por quadro inteiro; isso decide entre Canvas 2D, WebGL ou WebGPU (ver `web-platform.md`)
  [dedução]. O estágio especial é um subsistema à parte.
- D: as rotinas de interrupção escrevem direto no VDP; a regra do caminho D exige uma camada
  gráfica própria do jogo que entenda essas escritas, o que na prática é reescrever a parte de
  vídeo [dedução].
- Extensibilidade: efeitos por linha devem ser expostos como recursos da engine (por exemplo,
  "linha da água com paleta alternativa") para fases novas usarem sem código novo [dedução].

## 11. Modos de jogo e conteúdo

- Zonas do Sonic 3 (2 atos cada): Angel Island, Hydrocity, Marble Garden, Carnival Night, Ice Cap e
  Launch Base; o jogo tem "só seis zonas"
  [Sonic Retro: Sonic the Hedgehog 3](https://web.archive.org/web/20250313020250/https://info.sonicretro.org/Sonic_the_Hedgehog_3)
  [fonte antiga: 2024-11]. Zonas do S&K: Mushroom Hill, Flying Battery, Sandopolis, Lava Reef,
  Hidden Palace, Sky Sanctuary, Death Egg e The Doomsday
  [Sonic Retro: Sonic & Knuckles](https://web.archive.org/web/20250304220129/https://info.sonicretro.org/Sonic_%26_Knuckles)
  [fonte antiga: 2024-11]. A ordem e os códigos de fase estão na
  [SCHG: Level Editing](https://web.archive.org/web/20250319093529/https://info.sonicretro.org/SCHG:Sonic_the_Hedgehog_3_%26_Knuckles/Level_Editing)
  [fonte antiga: 2020-03] (acesso 2026-10-12).
- Competição (2 jogadores): cinco zonas próprias (Azure Lake, Balloon Park, Desert Palace, Chrome
  Gadget, Endless Mine) e três modos (Grand Prix, Match Race, Time Attack), com sprites redesenhados
  para a tela dividida (Sonic Retro: Sonic the Hedgehog 3, mesma página; nomes das zonas na lista do
  teste de som da [Sonic Retro: S3&K](https://web.archive.org/web/20250304232052/https://info.sonicretro.org/Sonic_the_Hedgehog_3_%26_Knuckles)
  [fonte antiga: 2024-11]).
- Estágio especial: anéis gigantes escondidos levam ao estágio de esferas; esferas azuis viram
  vermelhas, completar todas dá uma Chaos Emerald (Sonic Retro: Sonic the Hedgehog 3). No S3&K, as
  Super Emeralds são coletadas a partir de Hidden Palace (Sonic Retro: S3&K).
- Bônus: no Sonic 3, a máquina de chiclete; no S&K, caça-níquel e esferas brilhantes; no S3&K, os
  três por faixa de anéis (20-34, 35-49, 50-65) (Sonic Retro: S3&K).
- Personagens: Sonic e Tails, Sonic sozinho, Tails sozinho, Knuckles sozinho
  ([sonic3k.constants.asm L914](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L914),
  acesso 2026-10-12).
- Blue Sphere completo via lock-on com Sonic 1 (seção 3). Seleção de fases e modo debug existem
  no código ([sonic3k.asm L6331](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L6331),
  [sonic3k.constants.asm L805-L811](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L805-L811))
  (acesso 2026-10-12).

**Fontes primárias desta seção:** Sonic Retro (páginas de produto), SCHG, skdisasm.

**Impacto por caminho**
- B: escopo herdado da engine portada.
- C: o escopo mínimo jogável é uma zona do Sonic 3 com um personagem; competição, estágio especial
  e bônus são subsistemas que podem vir depois [dedução].
- D: todos os modos vêm juntos com o código, mas cada modo traz seus efeitos de VDP próprios para
  reescrever [dedução].
- Extensibilidade: o conjunto de modos sugere pontos de extensão naturais: fase (zona e ato),
  personagem (Player_mode) e estágio especial (layout de esferas) [dedução].

## Perguntas em aberto

1. Hashes da base No-Intro e existência de revisões (REV01) do Sonic 3 e do S&K: o Dat-o-Matic não
   respondeu à consulta automática; a tabela da seção 1 vem só da Sega Retro.
2. Tamanho real da FRAM usada: o cabeçalho declara $200001-$2003FF (1 KB em bytes ímpares), o
   Genesis Plus GX reserva até $203FFF e a capacidade do FM1208S não foi conferida em datasheet.
3. Qual dupla de ROMs o projeto suporta (Sonic 3 EUA, Europa ou Japão, mais S&K)? Decisão do
   Rodolfo, com impacto em tabelas de endereços (caminho C) e no alvo da decompilação (caminho D).
4. Valores dos escudos elementais e a maior parte da física debaixo d'água vêm só do SPG; falta
   localizar na skdisasm onde cada um é aplicado (só o pulo e o corte do pulo na água foram
   conferidos).
5. Técnica exata de desenho do estágio especial: a leitura "mapas de perspectiva mais rotação de
   paleta" é dedução a partir de nomes de arquivos e rotinas.
6. Fricção (0,046875) não foi localizada na skdisasm; confirmar onde o jogo aplica.
7. No caminho C, usar uma biblioteca aberta de síntese do YM2612 e do PSG para tocar a música da
   ROM é aceitável diante da regra "não é emulador", ou o sintetizador precisa ser escrito pelo
   projeto? Ponto para a Gerente de Engenharia levar ao Rodolfo.
8. Comportamento PAL versus NTSC: o jogo mede ciclos entre VBlanks e muda rotinas; qual
   temporização o produto deve reproduzir (só NTSC 60 Hz?).
9. Quantos tipos de objeto existem no total (listas 1 e 2 mais os que não estão em lista)? Número
   necessário para estimar o esforço do caminho C.
10. Quantas fases do Sonic 3 têm layouts diferentes entre Sonic 3 sozinho e S3&K (33 arquivos
    "-S3" encontrados) e se o produto precisa suportar o Sonic 3 sozinho.
11. Formato detalhado das músicas SMPS (cabeçalho, ponteiros, comandos): as páginas de música da
    SCHG não foram lidas nesta sessão.
12. Ordem exata de execução e efeitos de quadros com atraso: precisa de medição com um emulador de
    referência (comparar RAM quadro a quadro), que é ferramenta de teste e não produto.
13. As páginas da Sonic Retro e da Sega Retro foram lidas em cópias de 2024 e 2025; conferir se
    houve mudanças relevantes nas versões atuais.
14. Limite de anéis por ato: 511 ou 512? A seção 5 diz 511, a partir da
    [SCHG: Level Editing](https://web.archive.org/web/20250319093529/https://info.sonicretro.org/SCHG:Sonic_the_Hedgehog_3_%26_Knuckles/Level_Editing)
    (acesso 2026-10-12) [fonte antiga: 2020-03]; `extensibility.md` (seções 1.4 e 1.9) diz 512,
    deduzido da tabela de estado de $400 bytes com 1 palavra por anel
    ([sonic3k.constants.asm L355](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L355),
    acesso 2026-10-12). A entrada zerada no início da lista pode explicar 511 [dedução]. Confirmar
    na rotina que carrega os anéis antes de fixar esse limite em especificação.

Atualização da Rodada 2 (2026-10-12). Os itens 15 a 19 resumem o que mudou com
`rom-acquisition.md`. Os itens anteriores e a seção 1 ficam como estavam, para não deslocar
citações; onde houver conflito, valem estes itens.

15. **Respondida em parte (item 1 acima e item 1 da seção "Estado da documentação").**
    - Hash da imagem combinada: a Sonic Retro publica o dump de 4 MiB do S3&K (CRC32 `63522553`,
      SHA-1 `cfbf98c36c776677290a872547ac47c53d2761d6`). Por combinação de CRC32, ele é o S&K
      seguido do Sonic 3 dos EUA (`rom-acquisition.md`, seção 3.2).
    - A imagem combinada oficial é o S&K com a ROM do Sonic 3 anexada. A montagem com
      `Sonic3_Complete = 1` gera outro binário ("without any filler", com "minor changes to the
      code", segundo o README) e não bate com imagem oficial [dedução a partir do README].
    - O No-Intro continua não consultado.
16. **Respondida (item 3 acima, em parte).** Os três dumps regionais do Sonic 3 diferem só no byte
    de região em $1F0, conferido pela linearidade do CRC32 sobre os valores publicados
    (`rom-acquisition.md`, seção 3.2).
    - Os endereços de dados são os mesmos nas três versões, e a escolha de região não muda tabela
      de endereços.
    - Isso refina a frase da seção 1 sobre validar extração "por versão": basta validar a dupla S&K
      e Sonic 3, com o byte de região normalizado.
    - A dupla suportada continua sendo decisão do Rodolfo (D-P2: a combinada).
17. **Nova, para o Analista de Disassembly.** Nas zonas do Sonic 3 dentro do S3&K, o motor do
    jogador vem do `sonic3k.asm` e o layout, a colisão e parte do código de fundo vêm da metade
    Sonic 3 (`Lockon S3/LockOn Pointers.asm`).
    - A física e a colisão do jogador do `sonic3k.asm` diferem das do `s3.asm`? Falta comparar
      rotina a rotina.
    - A referência de paridade é o S3&K (`rom-acquisition.md`, seção 2.3).
18. **Nova.** Qual é o byte em $2001F0 e o SHA-1 do arquivo `Sonic_Knuckles_wSonic3.bin` da Steam?
    O código do Sonic 3 A.I.R. troca esse byte para 'J' antes de conferir. Resolve-se com o hash da
    cópia do Rodolfo (`rom-acquisition.md`, pergunta 1).
19. **Nova, para a Gerente de Projeto (JOG-10, M3.1).** No S3&K, Sonic e Tails pulam o chefe final
    da Launch Base, e a posição da Flying Battery na ordem das zonas não foi confirmada
    (`rom-acquisition.md`, pergunta 5).

## Referências

Repositórios e código (acesso 2026-10-12):
- skdisasm, commit 73de97c (2026-10-11): https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163
  (README, s3.asm, sonic3k.asm, sonic3k.constants.asm, build_tools/lua/common.lua, buildSK.lua,
  buildS3Complete.lua, Sound/Z80 Sound Driver.asm, Lockon S3/LockOn Data.asm)
- Genesis Plus GX, commit 49c5847 (2026-10-06): https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/cart_hw/md_cart.c
  e https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/cart_hw/sram.c
- BlastEm rom.db (tip): https://www.retrodev.com/repos/blastem/file/tip/rom.db [data da fonte desconhecida]
- mdcomp, commit 72c6df4 (2025-07-24): https://github.com/flamewing/mdcomp [fonte antiga: 2025-07]
- clownnemesis: https://github.com/Clownacy/clownnemesis [fonte antiga: 2024-03]
- flamedriver: https://github.com/flamewing/flamedriver
- asl-releases: https://github.com/flamewing/asl-releases ; p2bin: https://github.com/Clownacy/p2bin

Wikis técnicas (lidas em cópias do Wayback Machine; acesso 2026-10-12):
- Sonic Physics Guide: Running, Jumping, Characters, Solid Tiles, Slope Collision, Special Abilities,
  Elemental Shields, Underwater (links nas seções 5 e 7)
- SCHG Sonic 3 & Knuckles: índice, Level Editing, Object Editing, Art Editing (links nas seções 3 a 6)
- Sega Retro: Sonic the Hedgehog 3, Sonic & Knuckles, as duas páginas "Technical information",
  Lock-On Technology, SMPS, Kosinski, Nemesis e Enigma compression (links nas seções 1, 3, 4 e 9)
- Sonic Retro: Sonic the Hedgehog 3, Sonic & Knuckles, Sonic the Hedgehog 3 & Knuckles (links nas
  seções 3, 8 e 11)

Outras:
- plutiedev, ROM header: https://plutiedev.com/rom-header [data da fonte desconhecida]
- Lista de chips da placa do Sonic 3 (espelho na GenDev): https://gendev.spritesmind.net/mirrors/www.nepereny.com/misc2/games/genesis_sonic3.htm [terceiros]
