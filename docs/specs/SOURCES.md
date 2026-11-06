# Fontes das especificações

| Campo | Valor |
|-------|-------|
| Dono | Analista de Disassembly (`docs/KICKOFF.md:87`) |
| Tarefa | D1 (`docs/KICKOFF.md:161-162`) |
| Atualizado em | 2026-10-19 |
| Regra | ADR-0010, regras de aplicação 1 a 4 (`docs/DECISIONS.md:240-267`) |

Este arquivo registra de onde vem tudo o que as especificações de `docs/specs/` citam. Não contém
conteúdo do clone: só comandos, identificadores de commit, contagens, tamanhos e nomes de arquivo.

## 1. Clone parcial da skdisasm

| Campo | Valor |
|-------|-------|
| Repositório | [sonicretro/skdisasm](https://github.com/sonicretro/skdisasm) (acesso 2026-10-12) |
| Licença | nenhuma declarada; o README proíbe uso comercial e diz que o conteúdo é só informativo (`docs/research/sonic3-internals.md:72`) |
| Commit fixo | `73de97c6b55055bcb8089c1d55d006b02136f163` (curto `73de97c`), "Updated AS version with newer, faster builds" |
| HEAD remoto no momento do clone | o mesmo commit (saída 1.2, item 0) |
| Caminho local | `/Users/rodolfo/sonic3-web/.scratch/clones/skdisasm` |
| Fora do git do projeto | sim: `.gitignore:2` ignora `.scratch/` (saída 1.2, item 13) |
| Data e hora | 2026-10-12, entre 21:46 e 21:47, horário local do Mac (-03), pelo horário dos pacotes em `.git/objects/pack/` |
| Ferramenta | `git version 2.39.5 (Apple Git-154)`, já instalado no Mac (`/usr/bin/git`); nada foi instalado |

### 1.1 Comandos executados

Exatamente os da ADR-0010, regra de aplicação 1 (`docs/DECISIONS.md:240-255`), com o caminho
absoluto:

```sh
git clone --filter=blob:none --no-checkout https://github.com/sonicretro/skdisasm.git \
  /Users/rodolfo/sonic3-web/.scratch/clones/skdisasm
git -C /Users/rodolfo/sonic3-web/.scratch/clones/skdisasm sparse-checkout set --no-cone '*.asm' '*.md' '*.txt'
git -C /Users/rodolfo/sonic3-web/.scratch/clones/skdisasm checkout 73de97c
```

Os três terminaram com código 0. O `checkout` deixou o clone em "HEAD destacado" no commit fixo.

### 1.2 Verificações de aceite e saída

Critérios da ADR-0010 (`docs/DECISIONS.md:253-254`): nenhum arquivo fora de `.asm`, `.md` e `.txt`
fora de `.git/`, e nenhum blob local de 2.097.152 bytes. As verificações extras (itens 6, 9, 11 e
13) são minhas. `C` abaixo é `/Users/rodolfo/sonic3-web/.scratch/clones/skdisasm`.

**0. Estado logo depois do clone, antes do checkout** (`git rev-parse HEAD origin/HEAD`,
`git config --get remote.origin.promisor`, `git config --get remote.origin.partialclonefilter`,
contagem de objetos locais por tipo):

```text
73de97c6b55055bcb8089c1d55d006b02136f163
73de97c6b55055bcb8089c1d55d006b02136f163
true
blob:none
commit 758
tree 3107
```

Nenhum blob local antes do checkout.

**1 a 13. Depois do checkout:**

```text
## 1. commit   (git -C $C rev-parse --short HEAD; git -C $C rev-parse HEAD)
73de97c
73de97c6b55055bcb8089c1d55d006b02136f163
## 2. sparse-checkout list
*.asm
*.md
*.txt
## 3. config parcial   (promisor, partialclonefilter, core.sparseCheckout, core.sparseCheckoutCone)
true
blob:none
true
false
## 4. arquivos fora de .asm/.md/.txt (fora de .git/), esperado vazio
count=0
## 5. arquivos por extensao (fora de .git/)
 909 asm
   1 md
   4 txt
## 6. links simbolicos e executaveis (fora de .git/)
0
0
## 7. objetos locais por tipo
commit 758
tree 3107
blob 912
blob_total_bytes 10729391
blob_max_bytes 4767286
## 8. blobs locais de 2097152 bytes, esperado 0
0
## 9. blobs locais >= 1 MiB
2
## 11. tamanho em disco
 16M	/Users/rodolfo/sonic3-web/.scratch/clones/skdisasm
2.7M	/Users/rodolfo/sonic3-web/.scratch/clones/skdisasm/.git
## 12. arquivos >= 1 MiB na arvore de trabalho
2867714 ./s3.asm
4767286 ./sonic3k.asm
## 13. clone ignorado pelo repositorio do projeto
.gitignore:2:.scratch/	.scratch/clones/skdisasm/sonic3k.asm
```

Comandos dos itens 4 a 9 e 12: `find . -path ./.git -prune -o -type f -print` filtrado por extensão,
por tipo (`-type l`, `-perm -u+x`) e por tamanho (`-size +1024k`, com `stat -f %z`); e
`git -C $C cat-file --batch-all-objects --batch-check='%(objecttype) %(objectsize)'` agrupado com
`awk`. O item 13 é `git -C /Users/rodolfo/sonic3-web check-ignore -v .scratch/clones/skdisasm/sonic3k.asm`.

**Conteúdo binário disfarçado** (verificação extra):

```text
## arquivos com byte nulo, esperado 0      (perl -0777 -ne 'print "$ARGV\n" if /\x00/')
0
## tipo segundo file(1)                   (file -b --mime-type)
   7 application/octet-stream
 907 text/plain
```

Os 7 arquivos marcados como `application/octet-stream` são `.asm` de texto (7 a 118 linhas) com 1 a
39 ocorrências do caractere de controle 0x18 e nenhum byte acima de 0x7F nem byte nulo; o `file(1)`
os classifica assim por causa desse caractere [dedução]. São:
`Levels/LRZ/Misc Object Data/Map - Shooting Trigger.asm`, `Levels/LRZ/Misc Object Data/Map - Button.asm`,
`Levels/LRZ/Misc Object Data/Map - Chained Platforms.asm`, `General/Sprites/Buttons/Map - Button.asm`,
`Levels/SOZ/Misc Object Data/Map - Collapsing Bridge.asm`, `Levels/SOZ/Misc Object Data/Map - Rapel Wire.asm`
e `Levels/DEZ/Misc Object Data/Map - Gravity Puzzle.asm`.

**Índice e linhas dos arquivos principais** (só leitura do índice local, `git ls-files`, e `wc -l`):

```text
index_entries=2687
skip_worktree=1773
present=914
  203832 sonic3k.asm
  119732 s3.asm
    1696 sonic3k.constants.asm
     467 sonic3k.macros.asm
    5315 Sound/Z80 Sound Driver.asm
```

As 2.687 entradas batem com a árvore descrita na ADR-0010 (`docs/DECISIONS.md:241-248`); 914
arquivos estão no disco e 1.773 ficaram fora do checkout esparso.

**Resultado:** os dois critérios de aceite da ADR-0010 foram atendidos (itens 4 e 8).

### 1.3 Ocorrência: dois arquivos de configuração baixados sob demanda

Depois das verificações, a contagem de blobs locais passou de 912 para 913. Investigação só com
leitura local (`git show-index` sobre cada `.idx` de `.git/objects/pack/`, cruzado com
`git ls-files -s`):

```text
21:46:58 pack-12fc8d7c... objetos=3865   (clone: 758 commits e 3107 árvores)
21:47:07 pack-4d386ccc... objetos=911    (checkout: blobs dos .asm, .md e .txt)
21:47:07 pack-970f73c7... objetos=1  ->  .gitattributes (85 bytes)
21:47:18 pack-4cbf3274... objetos=1  ->  .gitignore (422 bytes)
```

- O `.gitattributes` chegou no mesmo segundo do checkout prescrito pela ADR: o git consulta os
  atributos durante o checkout e, como o arquivo estava fora do checkout esparso, buscou-o no
  remoto [dedução pelo horário].
- O `.gitignore` chegou 11 segundos depois, durante a bateria de aceite, cujo único comando que lê
  regras de ignore é o `git status` do item 10 (a contagem de 912 blobs, item 7, foi feita antes
  dele) [dedução pelo horário e pela ordem dos comandos].
- Os dois são arquivos de configuração do repositório, não dados do jogo nem ROM. Não abri o
  conteúdo deles. Os critérios de aceite continuam atendidos, e a contagem ficou estável em 913
  blobs nas conferências seguintes.
- Lição registrada na seção 1.4: `git status` também busca objeto ausente neste clone.

### 1.4 Como usar o clone sem baixar nada

Num clone parcial, o git busca no remoto o objeto que falta quando um comando precisa dele
(`.claude/skills/sonic3-data-formats/SKILL.md:133-136`; [git partial
clone](https://git-scm.com/docs/partial-clone), acesso registrado na skill em 2026-10-12).

| Pode (leitura local) | Não pode (pode buscar no remoto) |
|----------------------|----------------------------------|
| `grep`, `rg`, `sed -n`, `wc`, `find` e leitura de arquivo na árvore de trabalho | `git status` (buscou o `.gitignore`, seção 1.3) |
| `git -C <clone> rev-parse HEAD` | `git log -p`, `git show`, `git diff`, `git blame` |
| `git -C <clone> ls-files` e `ls-files -s` (só o índice) | `git ls-tree -l`, `git grep <commit>`, `git archive` [dedução: leem conteúdo ou tamanho de blob] |
| `git -C <clone> sparse-checkout list`, `git config --get` | `git checkout` de outro commit ou pasta, `git sparse-checkout add` |
| `git -C <clone> cat-file --batch-all-objects --batch-check` (só objetos presentes) | `git fetch`, `git pull`, `git gc` |

Nunca executar nada do clone (a skdisasm traz executáveis) e nunca copiar arquivo dele para fora de
`.scratch/` (`docs/BRIEF.md:93-99`). Trocar de commit só com motivo registrado aqui
(`docs/DECISIONS.md:252-253`).

**Trava da URL remota** (aprovada pela Gerente de Engenharia em 2026-10-12, depois da ocorrência da
seção 1.3). A URL do remoto `origin` aponta para um caminho que não existe, então qualquer busca sob
demanda falha em vez de baixar. Aplicada em 2026-10-12:

```sh
git -C /Users/rodolfo/sonic3-web/.scratch/clones/skdisasm remote set-url origin file:///nonexistent/skdisasm-fetch-disabled
```

Saída de `git -C <clone> remote -v` antes e depois, e a prova de que o remoto ficou inalcançável:

```text
## antes
origin	https://github.com/sonicretro/skdisasm.git (fetch) [blob:none]
origin	https://github.com/sonicretro/skdisasm.git (push)
## depois
origin	file:///nonexistent/skdisasm-fetch-disabled (fetch) [blob:none]
origin	file:///nonexistent/skdisasm-fetch-disabled (push)
## prova: git -C <clone> ls-remote origin
fatal: '/nonexistent/skdisasm-fetch-disabled' does not appear to be a git repository
fatal: Could not read from remote repository.
git ls-remote origin exit=128
blobs=913
```

O clone continua parcial (`remote.origin.promisor` true, filtro `blob:none`) e os comandos da coluna
"Pode" seguem funcionando. Para trocar de commit um dia: registrar o motivo aqui, restaurar a URL
original com `git -C <clone> remote set-url origin https://github.com/sonicretro/skdisasm.git`, fazer
a troca só com comandos da ADR-0010, repetir as verificações da seção 1.2 e reaplicar a trava.

## 2. Arquivos-fonte e configuração de build citados

| Arquivo | Linhas | O que é | Fonte |
|---------|-------:|---------|-------|
| `sonic3k.asm` | 203.832 | código e dados do S&K e do S3&K | saída 1.2 |
| `s3.asm` | 119.732 | código e dados do Sonic 3 sozinho | saída 1.2 |
| `sonic3k.constants.asm` | 1.696 | endereços de RAM, campos de objeto, SRAM | saída 1.2; `docs/research/sonic3-internals.md:117` |
| `s3.constants.asm` | 103 | constantes próprias do Sonic 3 sozinho | `wc -l` em 2026-10-12 |
| `sonic3k.macros.asm` | 468 | definições de macros de dados e blocos de fase | `wc -l` em 2026-10-19 |
| `Levels/Misc/Palette pointers.asm` | 74 | tabela de ponteiros de paleta PalPoint e macro palptr | `wc -l` em 2026-10-19 |
| `General/Sprites/Sonic/Anim - Sonic.asm` | 120 | scripts de animação AniSonic e velocidades | `wc -l` em 2026-11-02 |
| `General/Sprites/Sonic/Map - Sonic.asm` | 505 | mapeamentos de peças de sprite Map_Sonic | `wc -l` em 2026-11-02 |
| `General/Sprites/Sonic/DPLC - Sonic.asm` | 505 | requisições dinâmicas de azulejos PLC_Sonic | `wc -l` em 2026-11-02 |
| `Lockon S3/LockOn Pointers.asm` | 690 | posições dentro da ROM do Sonic 3 encaixada, usadas pelo S&K | `wc -l` em 2026-10-12 |
| `Split/s3.txt`, `Split/sk.txt` | 541, 851 | lista de trechos da ROM separados em arquivos de dados (posição inicial e final de cada um) | `wc -l` em 2026-10-12 |

Configurações de build relevantes, no commit fixo:

- `FixBugs` vale 0 nos dois builds: correções de bug ficam desligadas
  (`sonic3k.asm:38@73de97c`; `s3.asm:25@73de97c`).
- `Sonic3_Complete` não é definido no código: vem do script de build, 0 ou 1
  (`sonic3k.asm:32-33@73de97c`). Com 0, o build é o S&K idêntico ao original, que depende de uma ROM
  do Sonic 3 anexada para os dados do Sonic 3; com 1, os dados do Sonic 3 entram no binário e há
  pequenas mudanças de código (`README.md:29-36@73de97c`).
- Com 0, o fim do `sonic3k.asm` posiciona a lista de posições da ROM encaixada a partir de $200000
  (`sonic3k.asm:203823-203830@73de97c`).
- [dedução] A ROM combinada que o Rodolfo indicou (S3&K, `docs/BRIEF.md:62`) corresponde ao S&K com
  `Sonic3_Complete` igual a 0 mais a ROM do Sonic 3 encaixada a partir de $200000
  (`docs/research/sonic3-internals.md:406-414` e `:443-447`). Por isso as especificações citam o
  `sonic3k.asm` nessa configuração e, quando o Sonic 3 sozinho difere, o `s3.asm`.

## 3. Ferramentas de análise

| Ferramenta | Versão | Uso | Instalação |
|------------|--------|-----|------------|
| git | 2.39.5 (Apple Git-154) | clone e verificações | já no Mac |
| perl | 5.34.1 (`/usr/bin/perl`) | primeira rodada do inventário e checagem de byte nulo, em 2026-10-12 | já no macOS; nada instalado |
| perl no serviço `specs` | 5.40.1 (imagem `sonic3-web-dev:local`) | scripts de `docs/specs/tools/` a partir de 2026-10-12 | container da ADR-0020, sem rede, clone só para leitura |
| grep, awk, sed, find, file, stat, wc | as do macOS | busca, contagem e conferência | já no macOS |

Os scripts de `docs/specs/tools/` só leem arquivos de texto do clone e gravam a lista por rotina em
`/Users/rodolfo/sonic3-web/.scratch/specs-work/` (ignorada pelo git). A primeira rodada foi no Mac em
2026-10-12, antes de existir o ambiente da ADR-0020; a segunda, no serviço `specs`, deu as mesmas saídas
e o mesmo arquivo de alvos do S3&K, linha a linha (comandos em `docs/specs/INDEX.md`, seção 3.4).

| Script | O que faz | Usado em |
|--------|-----------|----------|
| `count_call_targets.pl`, `classify_entry_points.pl`, `zone_share.pl` | inventário de sub-rotinas | `docs/specs/INDEX.md`, seção 3 |
| `ram_symbols.pl` | endereço de 24 bits e tamanho de cada símbolo declarado em sequência (RAM, memória de save, trechos da metade Sonic 3) | `docs/specs/rom/`, `RAM_MAP.md` |

Uso do `ram_symbols.pl`, na raiz do repositório (as saídas têm rótulos e ficam em `.scratch/specs-work/`):

```sh
docker compose run --rm specs sh -c '
perl docs/specs/tools/ram_symbols.pl .scratch/clones/skdisasm sonic3k.constants.asm .scratch/specs-work/ram_sk.tsv
perl docs/specs/tools/ram_symbols.pl .scratch/clones/skdisasm sonic3k.constants.asm,s3.constants.asm .scratch/specs-work/ram_s3.tsv
perl docs/specs/tools/ram_symbols.pl .scratch/clones/skdisasm "sonic3k.constants.asm,Lockon S3/LockOn Pointers.asm@\$200000" .scratch/specs-work/lockon_ptrs.tsv
'
```

Conferências do `ram_symbols.pl` (2026-10-12): o bloco de RAM do S&K fecha exatamente no fim da RAM;
a área preservada começa em $FFFE00 e termina antes de $FFFFF0, como diz o comentário de
`sonic3k.asm:411@73de97c`; `Player_1` cai em $FFB000 com 74 bytes; a memória de save termina em
$2003FF, como na pesquisa; os trechos da metade Sonic 3 terminam exatamente em $400000.

Conferência dos vetores sintéticos de compressão (2026-10-17): o verificador descartável
`.scratch/specs-work/check_compression_vectors.pl` (fora do git, sem leitura de ROM ou do clone) foi
executado no serviço `specs` (`docker compose run --rm specs perl .scratch/specs-work/check_compression_vectors.pl`)
e validou os 67 casos de `docs/specs/compression/` (vetores completos K0–K8, F, M0a–M8 e N0–N8, todos
os prefixos próprios em bytes e os casos de erro KE, ME e NE).

Decisão da Gerente de Engenharia (2026-10-12): os scripts ficam versionados em `docs/specs/tools/`,
mas a ADR-0020 vale para eles: só rodam no serviço `specs` do `compose.yaml`, criado pelo Engenheiro de
Verificacao (clone montado só para leitura, sem rede, `docs/specs` com escrita, saídas em
`.scratch/specs-work`). No Mac, só leitura pontual com `grep`, `sed`, `awk` ou `wc`.

## 4. Documentos do projeto usados

- `docs/research/sonic3-internals.md` (Pesquisador Tecnico Mega Drive): seções "Rotulagem"
  (`:90-118`), "Lock-on" (`:397-479`) e "Formatos de compressão" (`:480-538`).
- `docs/research/hardware.md` (Pesquisador Tecnico Mega Drive): formato de tile 8x8 de 4 bpp (`:200`).
- `docs/platform/TEST_PLAN.md` (Engenheiro de Plataforma Web): seção 4, item 4 (matriz W3 de compressão).
- `docs/DECISIONS.md`: ADR-0010 (`:204-274`), ADR-0014, ADR-0018, ADR-0020, ADR-0021 e ADR-0024.
- `docs/KICKOFF.md`: seção 5, Analista de Disassembly (`:157-178`), e Adendo 1.
