# Fontes das especificações

| Campo | Valor |
|-------|-------|
| Dono | Analista de Disassembly (`docs/KICKOFF.md:87`) |
| Tarefa | D1 (`docs/KICKOFF.md:161-162`) |
| Atualizado em | 2026-10-12 |
| Regra | ADR-0010, regras de aplicação 1 a 4 (`docs/DECISIONS.md:239-266`) |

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

Exatamente os da ADR-0010, regra de aplicação 1 (`docs/DECISIONS.md:239-254`), com o caminho
absoluto:

```sh
git clone --filter=blob:none --no-checkout https://github.com/sonicretro/skdisasm.git \
  /Users/rodolfo/sonic3-web/.scratch/clones/skdisasm
git -C /Users/rodolfo/sonic3-web/.scratch/clones/skdisasm sparse-checkout set --no-cone '*.asm' '*.md' '*.txt'
git -C /Users/rodolfo/sonic3-web/.scratch/clones/skdisasm checkout 73de97c
```

Os três terminaram com código 0. O `checkout` deixou o clone em "HEAD destacado" no commit fixo.

### 1.2 Verificações de aceite e saída

Critérios da ADR-0010 (`docs/DECISIONS.md:252-253`): nenhum arquivo fora de `.asm`, `.md` e `.txt`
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

As 2.687 entradas batem com a árvore descrita na ADR-0010 (`docs/DECISIONS.md:240-247`); 914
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
(`docs/DECISIONS.md:251-252`).

## 2. Arquivos-fonte e configuração de build citados

| Arquivo | Linhas | O que é | Fonte |
|---------|-------:|---------|-------|
| `sonic3k.asm` | 203.832 | código e dados do S&K e do S3&K | saída 1.2 |
| `s3.asm` | 119.732 | código e dados do Sonic 3 sozinho | saída 1.2 |
| `sonic3k.constants.asm` | 1.696 | endereços de RAM, campos de objeto, SRAM | saída 1.2; `docs/research/sonic3-internals.md:117` |
| `s3.constants.asm` | 103 | constantes próprias do Sonic 3 sozinho | `wc -l` em 2026-10-12 |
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
| perl | 5.34.1 (`/usr/bin/perl`) | contagem do inventário (`docs/specs/tools/`) e checagem de byte nulo | já no macOS; nada instalado |
| grep, awk, sed, find, file, stat, wc | as do macOS | busca, contagem e conferência | já no macOS |

Os scripts de `docs/specs/tools/` só leem arquivos de texto do clone e gravam a lista por rotina em
`/Users/rodolfo/sonic3-web/.scratch/inventory/` (ignorada pelo git). Rodaram no Mac, fora do
container da ADR-0020, como os comandos de busca da pesquisa da Rodada 1; ver pergunta 2 do
`docs/specs/INDEX.md`.

## 4. Documentos do projeto usados

- `docs/research/sonic3-internals.md` (Pesquisador Tecnico Mega Drive): seções "Rotulagem"
  (`:90-118`) e "Lock-on" (`:397-479`).
- `docs/DECISIONS.md`: ADR-0010 (`:203-273`), ADR-0018 e ADR-0021.
- `docs/KICKOFF.md`: seção 5, Analista de Disassembly (`:157-178`), e Adendo 1.
