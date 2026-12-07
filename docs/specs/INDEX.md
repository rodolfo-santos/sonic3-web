# Índice de rotinas e inventário de sub-rotinas

| Campo | Valor |
|-------|-------|
| Dono | Analista de Disassembly (`docs/KICKOFF.md:87`) |
| Tarefa | D2 (`docs/KICKOFF.md:163-165`) |
| Atualizado em | 2026-12-06 |
| Fonte | clone parcial da skdisasm no commit `73de97c`, conferido em `docs/specs/SOURCES.md` |
| Responde | pergunta 4 de `docs/research/sonic3-internals.md:242` ("qual a fração real de rotinas sem nome?") |

Este índice tem duas partes: o inventário (quantas sub-rotinas o jogo tem, com e sem nome, e como
foram contadas) e a tabela de status das rotinas que entraram na fila de especificação. Nenhum
rótulo genérico, trecho de código ou dado da disassembly aparece aqui; rotina sem nome é citada só
por `arquivo:linha@73de97c`.

## 1. Resultado em uma tabela

Build principal: `sonic3k.asm` com `Sonic3_Complete` igual a 0 e `FixBugs` igual a 0, que é o código
do S&K que roda o S3&K quando a ROM do Sonic 3 está encaixada (`docs/specs/SOURCES.md`, seção 2).
Para comparação, o `s3.asm` (Sonic 3 sozinho) com `FixBugs` igual a 0.

| Medida | S3&K (`sonic3k.asm`) | Sonic 3 sozinho (`s3.asm`) |
|--------|---------------------:|---------------------------:|
| Arquivos `.asm` lidos (o principal e os incluídos) | 619 | 575 |
| Linhas lidas | 254.842 | 177.182 |
| Pontos de chamada de sub-rotina | 9.317 | 5.117 |
| ... com alvo por nome (diretos) | 9.024 | 4.920 |
| ... por registrador ou tabela (indiretos) | 293 (3,1%) | 197 (3,8%) |
| **Sub-rotinas distintas chamadas diretamente** | **1.642** | **1.083** |
| ... com nome descritivo | 585 (35,6%) | 522 (48,2%) |
| ... sem nome (rótulo genérico de ferramenta) | 1.054 (64,2%) | 561 (51,8%) |
| ... nome descritivo com sufixo de endereço | 1 (0,1%) | 0 |
| ... rótulo local | 2 (0,1%) | 0 |
| Fração das chamadas diretas que vai para sub-rotinas com nome | 78,2% | 79,9% |
| Sub-rotinas chamadas uma única vez | 726 (44,2%) | 491 |
| Rotinas alcançadas só por salto (`jmp`), nunca chamadas | 89 (61 com nome) | 62 (48 com nome) |
| Pontos de entrada de código, estimativa ampla (seção 4.2) | 7.144 (73,2% sem nome) | 4.116 (65,6% sem nome) |

Leitura curta [dedução]: o S3&K tem cerca de **1.640 sub-rotinas** no sentido estrito (alvos de
chamada) e cerca de **7.100 pontos de entrada de código** no sentido amplo (somando estados de objeto
e rotinas despachadas por tabela). Dois terços das sub-rotinas não têm nome, mas as que têm nome
recebem quase 80% das chamadas: o núcleo muito usado está nomeado, e o que falta nomear é a cauda
de rotinas pequenas e específicas.

Das 1.642 sub-rotinas do S3&K, 18 (todas com nome) ficam na ROM do Sonic 3 encaixada: o S&K as
chama por posições declaradas em `Lockon S3/LockOn Pointers.asm` (`sonic3k.asm:203823-203830@73de97c`).

## 2. O que foi contado

| Termo | Definição usada |
|-------|-----------------|
| Ponto de chamada | linha de código com instrução de chamada de sub-rotina do 68000 (as formas longa e curta de "jump to subroutine" e "branch to subroutine") |
| Chamada direta | o operando nomeia o destino (rótulo, com ou sem endereçamento relativo ao contador de programa) |
| Chamada indireta | o destino vem de registrador ou de tabela indexada; o alvo não é contado |
| Sub-rotina | rótulo que é destino de pelo menos uma chamada direta |
| Com nome | rótulo descritivo dado pela comunidade (ex.: `Sonic_Jump`) |
| Sem nome | rótulo gerado por ferramenta: prefixo automático (`loc_`, `locret_`, `sub_`, `byte_`, `word_`, `dword_`, `off_`) seguido só do endereço em hexadecimal; mesmo critério da pesquisa (`docs/research/sonic3-internals.md:92`) |
| Sufixo de endereço | nome descritivo que ainda termina com o endereço (4 a 6 dígitos hexadecimais) |
| Rótulo local | rótulo que começa com ponto, válido só dentro do último rótulo global |

## 3. Método de contagem

Scripts em `docs/specs/tools/`, em Perl. Eles só leem os arquivos de texto do clone e rodam no serviço
`specs` do `compose.yaml` (Perl 5.40.1 da imagem do projeto, sem rede, clone montado só para leitura),
conforme a ADR-0020 e a decisão 2 da seção 7. A lista por rotina que geram contém rótulos da
disassembly e por isso fica em `/Users/rodolfo/sonic3-web/.scratch/specs-work/`, ignorada pelo git.
A primeira rodada (2026-10-12) foi no Perl 5.34.1 do macOS; a rodada no container deu as mesmas
saídas e o mesmo arquivo de alvos do S3&K, linha a linha.

### 3.1 Sub-rotinas por alvo de chamada (`count_call_targets.pl`)

1. Começa no arquivo principal e segue as inclusões de arquivos `.asm` (as de binário são
   ignoradas), cada arquivo uma vez.
2. Remove comentários (ponto e vírgula fora de aspas) e pula o corpo das macros (modelo, não código
   no lugar). Nenhuma macro do projeto contém chamada de sub-rotina (conferido com busca nos corpos de
   macro de `sonic3k.asm`, `s3.asm` e `sonic3k.macros.asm`).
3. Avalia a montagem condicional com as flags do build: `FixBugs` 0, `Sonic3_Complete` 0 ou 1 e
   `strip_padding` igual a `Sonic3_Complete` (`sonic3k.asm:35@73de97c`). Condição que depende de
   outra coisa (driver de som, tamanhos calculados) conta os dois ramos; nenhuma chamada de
   sub-rotina ficou dentro delas (saída 3.3).
4. Registra cada rótulo definido na coluna 0 (global) ou começando com ponto (local) e o arquivo e a
   linha onde aparece.
5. Em cada ponto de chamada, classifica o operando: nome entre parênteses com sufixo de tamanho,
   nome relativo ao contador de programa, rótulo local ou nome simples são diretos; o resto é
   indireto.
6. Classifica cada alvo direto pelo nome (seção 2) e confere que todos os alvos estão definidos
   (0 alvos sem definição nas cinco rodadas).

Conferência por amostragem, contra busca de texto na fonte (2026-10-12): 3 sub-rotinas sem nome
sorteadas e 6 com nome (`Play_SFX` 569 chamadas, `MoveSprite2` 433, `Kos_Decomp` 41, `Nem_Decomp` 29,
`Player_SlopeResist` 6, `Sonic_Jump` 4). As 9 bateram: rótulo na linha registrada, primeira chamada
na linha registrada e mesmo número de chamadas.

### 3.2 Pontos de entrada de código (`classify_entry_points.pl`)

Heurística de um arquivo só, que classifica cada rótulo de código (rótulo cujo primeiro comando é
instrução, não diretiva de dados) pelo mecanismo que leva a execução até ele, sem contar o mesmo
rótulo duas vezes, nesta precedência:

| Categoria | Como a execução chega | S3&K | Sonic 3 sozinho |
|-----------|-----------------------|-----:|----------------:|
| chamada | chamada direta (seção 3.1) | 1.619 | 1.082 |
| só salto | salto por nome, sem chamada | 83 | 61 |
| tabela | nome citado numa tabela de dados (tabela de despacho, lista de ponteiros de objeto) | 2.809 | 1.664 |
| imediato | nome usado como valor imediato ou endereço carregado (ex.: o objeto grava o endereço do próximo estado) | 2.633 | 1.309 |
| interno | nenhum dos anteriores: destino de desvio dentro de uma rotina | 12.167 | 7.023 |
| **pontos de entrada** (soma das quatro primeiras) | | **7.144** | **4.116** |

As listas de ponteiros de objeto ficam em arquivos incluídos (`Levels/Misc/Object pointers - SK Set 1.asm`,
`... - SK Set 2.asm` e `... - S3 Set.asm`, incluídos em `sonic3k.asm:200430-200431@73de97c` e
`s3.asm:116482@73de97c`) e entram como tabela. Com elas, só 20 dos rótulos de objeto do S3&K ficam
na categoria interno.

Conferência por amostragem: `Sonic_Move` cai em chamada; `Sonic_MdNormal` e `Sonic_MdAir` (modos do
jogador, 0 chamadas diretas) caem em tabela; `EntryPoint` (início do programa, citado na tabela de vetores do
início da ROM, `sonic3k.asm:54@73de97c`) cai em tabela.

### 3.3 Saídas completas

S3&K, configuração principal:

```text
root=sonic3k.asm mode=eval Sonic3_Complete=0 FixBugs=0
files_read=619 lines_read=254842
defined_global_labels=31138 defined_generic_sub_labels=1025 defined_Obj_labels=858
call_sites_direct=9024 call_sites_indirect=293 call_sites_in_unknown_conditionals=0
distinct_direct_targets=1642 undefined_targets=0
  targets_by_class: named=585 hexsuffix=1 generic=1054 local=2
  call_sites_by_class: named=7059 hexsuffix=4 generic=1959 local=2
  targets_called_once=726 generic_sub_called=1025 Obj_called=14
jmp_only_targets=89 by_class: named=61 hexsuffix=0 generic=28 local=0
indirect_shapes: ID(ID,ID.ID)=235 (ID)=49 ID-4(ID,ID.ID)=4 (ID,ID.ID)=2 .ID(ID,ID.ID)=2 ID-2(ID,ID.ID)=1
unknown_conditions_with_both_branches_counted=27
```

Variações, para mostrar a sensibilidade da contagem:

| Rodada | Arquivos | Chamadas diretas | Indiretas | Sub-rotinas | Com nome | Sem nome | Locais |
|--------|---------:|-----------------:|----------:|------------:|---------:|---------:|-------:|
| `sonic3k.asm`, `Sonic3_Complete` 0 (principal) | 619 | 9.024 | 293 | 1.642 | 585 | 1.054 | 2 |
| `sonic3k.asm`, `Sonic3_Complete` 1 | 803 | 9.080 | 293 | 1.676 | 602 | 1.070 | 3 |
| `sonic3k.asm`, todos os ramos | 804 | 9.086 | 293 | 1.676 | 602 | 1.070 | 3 |
| `s3.asm`, avaliado | 575 | 4.920 | 197 | 1.083 | 522 | 561 | 0 |
| `s3.asm`, todos os ramos | 575 | 4.921 | 197 | 1.083 | 522 | 561 | 0 |

Todos os rótulos `sub_` definidos no build principal são chamados (1.025 de 1.025); as 29 sub-rotinas
sem nome restantes têm outros prefixos genéricos. Com `Sonic3_Complete` igual a 1, entram 34
sub-rotinas a mais: 30 definidas em `Lockon S3/Screen Events.asm`, que só é incluído por
`Lockon S3/LockOn Data.asm:245@73de97c`, arquivo usado só nessa configuração
(`sonic3k.asm:203827-203828@73de97c`), e 4 em trechos do `sonic3k.asm` condicionados à mesma flag.
No cartucho original, esse código das telas fica do lado do Sonic 3 [dedução pelo nome da pasta].

Pontos de entrada, saída do segundo script:

```text
file=sonic3k.asm code_labels=19311
  called    total=1619 named=567 generic=1052 Obj_=12
  jmp_only  total=83 named=55 generic=28 Obj_=3
  table     total=2809 named=888 generic=1921 Obj_=487
  immediate total=2633 named=404 generic=2229 Obj_=262
  internal  total=12167 named=774 generic=11393 Obj_=20
file=s3.asm code_labels=11139
  called    total=1082 named=522 generic=560 Obj_=6
  jmp_only  total=61 named=47 generic=14 Obj_=1
  table     total=1664 named=568 generic=1096 Obj_=301
  immediate total=1309 named=277 generic=1032 Obj_=162
  internal  total=7023 named=680 generic=6343 Obj_=24
```

### 3.4 Como reproduzir

```sh
# na raiz do repositório (/Users/rodolfo/sonic3-web)
docker compose run --rm specs sh -c '
C=.scratch/clones/skdisasm; O=.scratch/specs-work; T=docs/specs/tools
perl "$T/count_call_targets.pl" "$C" sonic3k.asm eval 0 "$O/sk_eval0.tsv"
perl "$T/count_call_targets.pl" "$C" sonic3k.asm eval 1 "$O/sk_eval1.tsv"
perl "$T/count_call_targets.pl" "$C" sonic3k.asm text 0 "$O/sk_text.tsv"
perl "$T/count_call_targets.pl" "$C" s3.asm eval 0 "$O/s3_eval.tsv"
perl "$T/count_call_targets.pl" "$C" s3.asm text 0 "$O/s3_text.tsv"
perl "$T/classify_entry_points.pl" "$C" sonic3k.asm "$O/sk_eval0.tsv" \
  "refs:Levels/Misc/Object pointers - SK Set 1.asm" "refs:Levels/Misc/Object pointers - SK Set 2.asm"
perl "$T/classify_entry_points.pl" "$C" s3.asm "$O/s3_eval.tsv" "refs:Levels/Misc/Object pointers - S3 Set.asm"
perl "$T/zone_share.pl" "$C" sonic3k.asm "$O/sk_eval0.tsv"
perl "$T/zone_share.pl" "$C" s3.asm "$O/s3_eval.tsv"
'
```

Só quem pode ler o clone roda estes comandos (ADR-0010, `docs/DECISIONS.md:259-263`).

### 3.5 Limitações

- A contagem é sintática: lê o texto da disassembly, não monta o programa. Erro de classificação de
  operando apareceria como alvo sem definição, e houve 0.
- Chamadas indiretas (293) não identificam o alvo; rotinas alcançadas só assim ficam fora das 1.642
  e entram, quando citadas em tabela ou como imediato, nos pontos de entrada da seção 3.2.
- A seção 3.2 lê só o arquivo principal e as três listas de ponteiros de objeto; 5 das 1.624
  sub-rotinas definidas no `sonic3k.asm` não foram reconhecidas como rótulo de código porque o
  primeiro comando delas é uma diretiva (ex.: início de bloco condicional), e por isso aparecem 1.619
  na categoria chamada.
- "Com nome" mede a rotulagem da comunidade, não a compreensão da rotina: um nome pode ser
  provisório ou errado (o README admite nomes inconsistentes, `docs/research/sonic3-internals.md:115`).
- O código do driver de som (Z80) não usa as instruções de chamada do 68000 e fica fora da contagem.

## 4. Distribuição por zona (heurística)

Cada sub-rotina com nome recebe a sigla de zona do próprio nome; cada uma sem nome recebe a do rótulo
descritivo mais próximo acima dela no arquivo (`zone_share.pl`). É indicativo, não fato
[dedução]: rotinas compartilhadas entre zonas e rotinas de zona com nome sem sigla caem em "sem sigla".

| Zona | S3&K (1.624 definidas no `sonic3k.asm`) | Sonic 3 sozinho (1.083) |
|------|----------------------------------------:|------------------------:|
| sem sigla de zona (jogador, objetos comuns, menus, estágios especiais, som, sistema) | 942 (58,0%) | 725 (66,9%) |
| **AIZ (Angel Island)** | **46 (2,8%)** | **41 (3,8%)** |
| DEZ | 85 | 0 |
| LBZ | 69 | 66 |
| HCZ | 66 | 67 |
| SOZ | 60 | 0 |
| CNZ, FBZ, MHZ | 47 cada | 42, 20, 0 |
| LRZ | 42 | 2 |
| ICZ | 40 | 51 |
| SSZ | 31 | 0 |
| MGZ | 30 | 32 |
| DDZ | 24 | 0 |
| estágios de bônus (Slots, Gumball, Pachinko) | 36 | 12 |
| demais siglas (HPZ, BPZ, CGZ, EMZ, DPZ, ALZ) | 12 | 25 |

## 5. O que isso muda na premissa de custo do caminho C

A premissa em vigor diz que a Angel Island e o núcleo compartilhado usam de 20% a 30% das rotinas
(`docs/CONSOLIDATED.md:87-89`), sem número absoluto de rotinas (`docs/CONSOLIDATED.md:210-211`).

- Número de rotinas, para trocar a premissa: **1.642 sub-rotinas** (sentido estrito) ou **7.144
  pontos de entrada de código** (sentido amplo) no S3&K. A unidade de trabalho do piloto
  (`docs/ai/AI_PLAYBOOK.md`, seção 8.3) fica entre as duas [dedução].
- O específico da Angel Island pelo nome é pequeno: cerca de 46 sub-rotinas (2,8%) [dedução
  heurística, seção 4].
- O "núcleo compartilhado" está dentro das 942 sub-rotinas sem sigla de zona, junto com menus,
  estágios especiais, modo competição e som. Separar o que o ato 1 da Angel Island realmente usa
  pede um grafo de chamadas a partir das rotinas da fase e dos objetos que o ato 1 coloca, e a lista
  de objetos de cada ato está em arquivo binário de dados, fora do clone esparso. Isso fica para
  quando houver a ROM do Rodolfo (decisão 3 da seção 7).
- A proporção sem nome (64,2% das sub-rotinas, 73,2% dos pontos de entrada) é menor que os 77,4% de
  rótulos genéricos da pesquisa (`docs/research/sonic3-internals.md:105`), porque aquele número
  inclui rótulos de desvio internos (`docs/research/sonic3-internals.md:114`).

Atualizar o `docs/CONSOLIDATED.md` é tarefa da Gerente de Engenharia (`docs/KICKOFF.md:85`).

## 6. Status das rotinas

Status possíveis, em ordem. Os três últimos são os do papel
(`docs/team/roles/disassembly-analyst.md:64`); os anteriores marcam a fila, e "aprovada" é a que
conta para o gatilho do Desenvolvedor de Engine (ADR-0018, regra 4, `docs/DECISIONS.md:526-529`).

| Status | Significado |
|--------|-------------|
| não iniciada | ninguém leu a rotina para especificar (padrão de toda rotina que não está na tabela abaixo) |
| planejada | está na fila do D3, ainda sem leitura |
| em especificação | em leitura e escrita |
| especificada | especificação entregue, aguardando revisão da Gerente de Engenharia |
| aprovada | aprovada pela Gerente de Engenharia |
| implementada | código próprio escrito a partir da especificação |
| verificada | passou no teste de paridade com o original (lockstep, quando houver ROM) |

Toda sub-rotina do inventário que não aparece abaixo está **não iniciada**. A lista completa por
rotina não é versionada (decisão 1 da seção 7).

### 6.1 Fila do D3 (liberada pela Gerente de Engenharia em 2026-10-12, na ordem a até e; a e d com prioridade)

As rotinas abaixo são candidatas encontradas por nome; o escopo final de cada item sai da leitura
no D3. Linhas no S3&K (`sonic3k.asm`) e no Sonic 3 sozinho (`s3.asm`), commit `73de97c`.

| D3 | Rotina ou documento | `sonic3k.asm` | `s3.asm` | Subsistema | Status | Especificação | Observação |
|----|---------------------|--------------:|---------:|------------|--------|---------------|------------|
| a | Cabeçalho da ROM (bloco de dados `Header`) | 70 | 55 | identificação | aprovada | `docs/specs/rom/identification.md` | metadados de identificação; nenhum byte de código ou dado |
| a | `EntryPoint` | 115 | 89 | identificação | aprovada | idem | partida: ligar ou reset |
| a | `Test_LockOn` | 271 | não há | identificação | aprovada | idem | detecção do cartucho encaixado |
| a | `Test_Checksum` | 378 | 545 | identificação | aprovada | idem | 2 chamadas diretas; conferência desligada no original |
| a | `SonicAndKnucklesStartup`, `BlueSpheresStartup` | 423, 358 | não há | identificação | aprovada | idem | sequência até o primeiro modo |
| a | `Test_CountryCode` | não há | 243 | identificação | aprovada | idem | trava de região, só no Sonic 3 sozinho |
| a | Posições na ROM encaixada | `Lockon S3/LockOn Pointers.asm:1` | não se aplica | mapa da ROM | aprovada | `docs/specs/rom/combined-map.md` | 675 trechos com nome cobrindo 91,8% da metade Sonic 3 |
| a | Lista de trechos separados da ROM | `Split/sk.txt`, `Split/s3.txt` | | mapa da ROM | aprovada | idem | só posições, usadas na conferência |
| b | Contrato comum de compressão e matriz W3 | não se aplica | não se aplica | compressão | aprovada | `docs/specs/compression/README.md` | contrato puro de leitura, limites, erros e vetores sintéticos |
| b | `Kos_Decomp` | 2587 | 2721 | compressão | aprovada | `docs/specs/compression/kosinski.md` | 41 chamadas; vetores K0-K8 e KE0-KE8 |
| b | `Queue_Kos_Module`, `Process_Kos_Module_Queue_Init`, `Process_Kos_Module_Queue` | 2690, 2716, 2758 | 2824, 2850, 2892 | compressão | aprovada | `docs/specs/compression/kosinski-moduled.md` | 123 e 17 chamadas; perfil S3&K, vetores M0-M8 e ME0-ME8 |
| b | `Queue_Kos`, `Process_Kos_Queue` | 2835, 2872 | 2969, 3006 | compressão | aprovada | `docs/specs/compression/kosinski.md` | fila de Kosinski; mesmo formato do leitor puro |
| b | `Nem_Decomp`, `Nem_Decomp_To_RAM`, `Nem_Decomp_Main`, `Nem_Build_Code_Table` | 1805, 1819, 1828, 1964 | 1939, 1953, 1962, 2098 | compressão | aprovada | `docs/specs/compression/nemesis.md` | 29 e 1 chamadas; vetores N0-N8 e NE0-NE15 |
| b | `Eni_Decomp` | 2321 | 2455 | compressão | planejada | `docs/specs/compression/enigma.md` | 29 chamadas; fora de D3 (b) da Angel Island (telas e menus) |
| c | `LoadLevelLoadBlock`, `LoadLevelLoadBlock2` | 9737, 38709 | 7500, 31964 | fase | aprovada | `docs/specs/level/load-block.md` | carga de arte, blocos e chunks |
| c | `Load_Level`, `Get_LevelSizeStart` | 38782, 38103 | 32037, 31402 | fase | aprovada | `docs/specs/level/layout.md` | layout e limites |
| c | `LoadSolids` | 9575 | 7347 | fase | aprovada | `docs/specs/level/collision.md` | colisão |
| c | `Load_Sprites`, `Load_Rings` | 37433, 18254 | 30867, 15776 | fase | aprovada | `docs/specs/level/objects.md` | objetos e anéis |
| c | `ArtNem_RingHUDText`, `CMap_Ring`, `Map_Ring`, `ChangeRingFrame` | 202140, 18712, 35886, 9709 | 118852, 16176, 29390, 7468 | fase | aprovada | `docs/specs/level/rings-art.md` | arte Nemesis, mapeamentos de giro e brilho (paleta 1) e temporização global dos anéis |
| c | `LoadPalette`, `Load_PLC` | 5346, 2026 | 4728, 2160 | fase | aprovada | `docs/specs/level/palettes-plc.md` | paletas e listas de carga de arte |
| c | `MoveCameraX`, `MoveCameraY`, `Resize_MaxYFromX`, `AIZ1_Resize` | 38404, 38475, 39569, 38899 | 31690, 31758, 32766, 32145 | fase | aprovada | `docs/specs/level/camera.md` | amortecimento X/Y, janela morta aérea, atraso Pos_table e limites dinâmicos da AIZ1 |
| c | `AnimateTiles_AIZ1`, `AnimateTiles_DoAniPLC`, `AniPLC_AIZ1`, `ArtUnc_AniAIZ1_0`, `ArtUnc_AniAIZ1_1` | 55632 | 46109, 47208, 47285, 117843, 117846 | fase | implementada | `docs/specs/level/animated-tiles.md` | tiles animados da palmeira e cascata (AIZ1), scripts de 181, 74 e 40 quadros, VRAM $5CC0, $5E40 e $5FC0 |
| c | `Obj_PathSwap` | 39739 | 32905 | objetos | implementada | `docs/specs/objects/path-swap.md` | alternador invisível de caminhos de colisão (top_solid_bit e lrb_solid_bit) e prioridade visual |
| d | Mapa de RAM inicial | `sonic3k.constants.asm` | `s3.constants.asm` | RAM | aprovada | `docs/specs/RAM_MAP.md` | formato estrito combinado com o Engenheiro de Verificacao; 7 grupos |
| e | Parâmetros da física (resposta à Q4) | vários | vários | física do jogador | aprovada | `docs/specs/player/physics-parameters.md` | origem de cada parâmetro e valores exatos com citações |
| e | `Sonic_Move` | 22463 | 20220 | física do jogador | aprovada | `docs/specs/player/sonic-move.md` | aceleração, desaceleração, atrito, projeção e rolagem |
| e | `Sonic_Jump`, `Sonic_JumpHeight` | 23323, 23400 | 21012, 21077 | física do jogador | aprovada | `docs/specs/player/jump.md` | impulso normal ao solo, corte de altura e teto |
| e | `Sonic_ChgJumpDir` | 23123 | 20834 | física do jogador | aprovada | `docs/specs/player/jump.md` | controle no ar, recentralização de câmera e arrasto |
| e | `Player_SlopeResist` | 23861 | 21433 | física do jogador | aprovada | `docs/specs/player/slope-resist.md` | rampas andando, rolando e descolamento |
| e | `MoveSprite`, `MoveSprite2` | 36072, 36093 | 29564, 29585 | movimento de objeto | aprovada | `docs/specs/player/move-sprite.md` | integração 8.8 para 16.16 e gravidade invertida |
| e | `Sonic_MdNormal`, `Sonic_MdAir` | 22328, 22385 | 20122, 20150 | física do jogador | aprovada | `docs/specs/player/modes.md` | despacho de modos de controle por quadro |
| e | `ArtUnc_Sonic`, `Map_Sonic`, `PLC_Sonic`, `Sonic_Load_PLC`, `Animate_Sonic` | 201527, 24773, 25251 | 118393, 22440, 22918 | jogador | implementada | `docs/specs/player/sprites.md` | arte 8x8, mapeamento de peças, DPLC e scripts de animação (`LookUp = $C3..$C4`) |
| e | `Player_AnglePos`, `Player_Angle`, `Sonic_CheckFloor`, `SonicKnux_DoLevelCollision`, `CalcRoomInFront` | 18764, 18886, 19875, 24075, 19715 | 17000, 17122, 17935, 21647, 17775 | colisão do jogador | aprovada | `docs/specs/player/collision.md` | sensores duplos, 4 quadrantes cardeais, filtro de quina de 45°, snap, aterrissagem e push |
| e | `SonicKnux_Spindash`, `Sonic_Duck`, `Sonic_LookUp` | 23681, 22645, 22673 | 21274, 20420, 20406 | física do jogador | aprovada | `docs/specs/player/spindash.md` | agachar, olhar para cima, câmera vertical, carga, decaimento e disparo do Spin Dash |
| e | `Player_LevelBound` | 23204 | 20918 | física do jogador | aprovada | `docs/specs/player/level-bound.md` | limites preditivos da fase (Camera_min_X_pos + 16, Camera_max_X_pos + 296), parada de velocidade e plano de morte |
| c | `Snd_AIZ1`, `TempoWait` | — | 118068 | áudio | implementada | `docs/specs/audio/smps-aiz1.md` | sequenciador SMPS e formato de faixas DAC/FM/PSG da música da Angel Island Ato 1 (`$2C8000`) |
| c | `Obj_Bloominator`, `Obj_Rhinobot`, `Obj_MonkeyDude`, `Obj_CaterKillerJr`, `Obj_Spikes`, `TouchResponse`, `HurtCharacter`, `Kill_Character`, `Obj_Bouncing_Ring`, `GiveRing`, `HUD_AddToScore` | 182360, 182458, 182783, 183410, 20646, 21101 | 155966, 156064, 156389, 157016, 18612, 19001 | objetos / dano | especificada | `docs/specs/objects/aiz1-badniks-damage.md` | badniks e espinhos da AIZ1, colisão AABB, recuo de dano, perda/quique de anéis, morte, score em cadeia e 1-UP |
| e | `Obj_Monitor`, `Sonic_ShieldMoves`, `Sonic_FireShield`, `Sonic_LightningShield`, `Sonic_BubbleShield`, `Sonic_InstaShield`, `BubbleShield_Bounce`, `Obj_Invincibility`, `Obj_Attracted_Ring` | 40482, 23432, 24436, 33791, 35750 | 33648, 21109, 22103, 27367, 29254 | jogador / poderes | especificada | `docs/specs/player/shields-powerups.md` | monitores subtipos 1..8, Fire Dash, Lightning Double Jump + atração magnética, Bubble Bounce, Insta-Shield, Invencibilidade e Speed Shoes |
| e | `Sonic_Water`, `CheckLevelForWater`, `DynamicWaterHeight_AIZ1`, `Obj_AirCountdown`, `Player_ResetAirTimer`, `Sonic_Drowned`, `Obj_Bubbler` | 22239, 9787, 33311, 24732, 64486 | 20033, 7550, 26887, 22399, 55456 | jogador / água | especificada | `docs/specs/player/water-drowning.md` | transição de água, física subaquática, gerador de bolhas respiráveis, contagem regressiva de oxigênio e afogamento |
| c | `Handle_Onscreen_Water_Height`, `DynamicWaterHeight`, `DynamicWaterHeight_AIZ1`, `CheckLevelForWater` | 8506, 8617, 8676, 9787 | — | fase / água | especificada | `docs/specs/level/aiz1-water-level.md` | regra real da água da AIZ1: Y único e fixo, sem evento, sem limite por X, sem transição; pendência: conferir o valor inicial na ROM |
| c | `Obj_AIZRideVine`, `Obj_AIZRideVineHandle`, `Obj_AIZGiantRideVine` | 46138, 46484, 46789 | — | objetos | especificada | `docs/specs/objects/aiz-ride-vine.md` | cipós da AIZ: deslize diagonal e pêndulo, cipó gigante por relógio global, agarrar, pose pendurada e soltura |
| c | `Obj_AIZHollowTree`, `Obj_AIZ1TreeRevealControl`, `AIZ1_ScreenEvent`, `AIZ_TreeReveal` | 43641, 104460, 104343 | 69914 | objetos / fase | especificada | `docs/specs/objects/aiz-hollow-tree.md` | árvore oca da AIZ1: captura, subida em espiral, trava de câmera e revelação do tronco por reescrita de tiles |
| c | `Obj_Monitor`, `Obj_MonitorContents`, `Map_Monitor`, `Ani_Monitor` | 40482, 40713, 41034, 41032 | — | objetos | especificada | `docs/specs/objects/monitor-icon.md` | quadros do monitor (corpo mais ícone) e ícone que sobe após a quebra (49,5 px em 32 quadros, 29 parado) |
| c | `LoadSolids`, leitura de bloco, índice de forma e escolha do mapa primário ou secundário em `FindFloor` e `FindWall` | 9575, 19250, 19509 | — | fase / colisão | especificada | `docs/specs/level/collision-index-lookup.md` | cadeia chunk, bloco, índice de forma, altura e ângulo, com flips e caminhos 1 e 2 |
| c | `Obj_BubbleShield`, `Obj_BubbleShield_Main`, `PLCLoad_Shields`, `Map_BubbleShield`, `DPLC_BubbleShield` | 34915, 34977 | — | objetos | especificada | `docs/specs/objects/bubble-shield-art.md` | arte, mapeamento, DPLC, animações e posição do escudo de bolha |
| c | `Obj_DashDust`, `DashDust_Load_DPLC` | 33994, 34177 | — | objetos | especificada | `docs/specs/objects/dash-dust.md` | poeira do spin dash e da derrapagem |
| c | `zPlaySound_CheckRing`, `cfSpindashRev`, SFX `$33`, `$34`, `$AB`, `$B6` | — | — | áudio | especificada | `docs/specs/audio/sfx-ring-spindash.md` | IDs, canais e estéreo; alternância do anel; subida do tom da carga |
| c | `LoadWaterPalette`, `HInt3`, `HInt4`, `WaterTransition_AIZ1` | 9853, 1031, 1143, 9351 | — | fase / água | especificada | `docs/specs/level/aiz1-water-palette-split.md` | paleta da água e troca por linha de tela |
| c | `Obj_MonkeyDude` | 182783 | — | objetos | especificada | `docs/specs/objects/monkey-dude.md` | macaco da AIZ, braço articulado e coco |
| c | `Obj_AIZLRZEMZRock` | 43878, 44486 | 36276 | objetos | especificada | `docs/specs/objects/aiz-breakable-rock.md` | pedra quebrável, curso do empurrão, cadência, reaparecimento e relação com a mola |
| c | `Obj_CollapsingPlatform`, `ObjPlatformCollapse_CreateFragments`, `ObjPlatformCollapse_SmashObject` | 44824, 45434, 45440 | 36914 | objetos | especificada | [Terra que desmorona na AIZ1](objects/aiz-collapsing-platform.md) | apoio inclinado, queda escalonada de 24 peças, perda de apoio e som de desabamento |
| c | voz FM, volume, envelopes PSG, tabela de SFX, comandos `$E0` a `$FF` | — | — | áudio | especificada | `docs/specs/audio/smps-fm-psg-sfx-format.md` | formato de voz de 25 bytes, TL, envelopes e como achar cada SFX |
| c | `Sonic_Transform`, `SonicKnux_SuperHyper`, `Sonic_ChkInvin`, `Player_ResetAirTimer` | 23521, 23615, 22083, 33703 | — | áudio / jogador | especificada | [Música de Super Sonic](audio/super-sonic-music.md) | transformação, último anel e prioridades de afogamento e chefe |
| c | `SuperHyper_PalCycle`, `Sonic_Transform`, `Animate_Sonic` | 4640, 23521, 24773 | — | jogador / paleta | especificada | [Pulsação e transformação de Super Sonic](player/super-sonic-transformation.md) | tons do pelo, poses, efeito de entrada e carga de cinco segundos do projeto |
| c | SFX de pulo, mola, derrapagem, splash, afogamento, rolamento, quebra e invencibilidade | — | — | áudio | especificada | `docs/specs/audio/sfx-list-aiz1.md` | IDs, canais, pan e comandos de cada efeito |
| c | `Obj_Invincibility` | 33791 | — | objetos | especificada | `docs/specs/objects/invincibility-stars.md` | 8 estrelas em órbita com rastro, arte, animação e fim |
| c | `Obj_Rhinobot`, `Perform_DPLC`, `DPLC_Rhinobot`, `Map_Rhinobot` | 182458, 178988 | — | objetos | especificada | `docs/specs/objects/rhinobot-art.md` | arte por DPLC, quadros e fumaça do Rhinobot |
| c | `AnPal_AIZ1`, `AIZ1_Deform`, `AIZ1SE_ChangeChunk1` a `4` | 3205, 104428 | 70328 | fase | especificada | `docs/specs/level/aiz1-trunk-waterfall-background.md` | ciclo de paleta da água, deformação do fundo e troca de chunks do tronco |
| c | `Obj_AIZMinibossCutscene`, `Obj_AIZMiniboss`, `Obj_AIZMiniboss_Flame`, `AIZ1_AIZ2_Transition`, `Obj_EndSignControl` | 136799, 137287, 137169, 104673, 180463 | 82396, 82883 | objetos / fase | especificada | [Fire Breath de Angel Island](objects/aiz1-miniboss.md) | incêndio da floresta, luta de seis acertos, armas por personagem, arte, áudio, derrota e placa de fim de ato |
| c | `AIZ1_AIZ2_Transition`, `AIZ2_Resize`, `DynamicWaterHeight_AIZ2`, `AIZ2_ScreenEvent` | 104673, 39052, 8680, 104918 |  | fase | especificada | [Angel Island, Ato 2](level/aiz2.md) | troca de cenário no incêndio, passagem pela placa, recursos da ROM, drenagem, bombardeio e arena final |
| c | `Obj_AIZBattleship`, `Obj_AIZShipBomb`, `Obj_AIZBombExplosion`, `Obj_AIZ2BossSmall`, `Obj_AIZEndBoss`, `CutsceneKnux_AIZ2`, `Obj_CutsceneButton`, `StartNewLevel` | `105303`, `105408`, `105512`, `105618`, `138062`, `128831`, `133973`, `180728` |  | objetos / fase | especificada | [Nave, Flame Boss e queda para Hydrocity](objects/aiz2-boss.md) | nave bombardeira e bombas, nave de fuga, chefe de 8 acertos com lança-chamas por personagem, derrota, cutscene e botão do Knuckles e transição AIZ2 para HCZ1 |
| c | `DynamicWaterHeight_HCZ1`, `HCZ1_Resize`, `HCZ1_ScreenEvent`, `HCZ1_BackgroundEvent` | 8742, 39284, 105723, 105748 | 6735, 32453, 71557, 71582 | fase | especificada | [Hydrocity, Ato 1](level/hcz1.md) | recursos da ROM combinada, entradas por personagem, água por trecho, túneis, ventiladores, plataformas, arena e passagem ao Ato 2 |
| c | `Obj_HCZMiniboss`, `Obj_HCZ_MinibossLoop`, `Obj_HCZMiniboss_Rockets`, `Obj_HCZMiniboss_Engine`, `Obj_EndSignControl` | `139289`, `139356`, `139627`, `139802`, `180463` | `84794`, `84865`, `85136`, `85310`, `104390` | objetos / fase | especificada | [Minichefe de Hydrocity, Ato 1](objects/hcz1-miniboss.md) | arena alagada, ciclo de seis acertos com mergulho, varredura, foguetes e redemoinho, arte, áudio, derrota e descida ao Ato 2 |
| c | `DynamicWaterHeight_HCZ2`, `HCZ2_Resize`, `AnimateTiles_HCZ2`, `HCZ1BGE_DoTransition`, `HCZ2_ScreenEvent`, `HCZ2_BackgroundEvent`, `HCZ2_WallMove`, `Obj_HCZ2Wall`, `Obj_HCZEndBoss` | `8753`, `39346`, `54198`, `105793`, `106035`, `106069`, `106175`, `106272`, `140843` | `6746`, `32515`, `46329`, `71627`, `71872`, `71901`, `72001`, `86343` | fase | especificada | [Hydrocity, Ato 2](level/hcz2.md) | recursos da ROM combinada, troca sem carga desde a HCZ1, água por rota, parede móvel com tremor, paralaxe, arena do chefe final e gêiseres para MGZ1 |
| e | `Obj_Tails`, `Tails_Move_FlySwim`, `Tails_Test_For_Flight`, `Tails_Set_Flying_Animation`, `Tails_Spindash`, `Tails_Water`, `Tails_Transform`, `Tails_Super` | `26096`, `27632`, `28663`, `27690`, `28735`, `27460`, `28712`, `23607` | 23456, 24874, 25813, 25849 | física do jogador | especificada | `docs/specs/player/tails.md` | hitbox `15×9`/`14×7` (`±1` px), voo e nado de 480 quadros com fadiga, ataque aéreo, Spin Dash, SFX `$BA`/`$BB` e recorte Super Tails (Fase 2 vs. Fase 3) |
| e | `ArtUnc_Tails`, `ArtUnc_Tails_Extra`, `Map_Tails`, `PLC_Tails`, `Animate_Tails`, `Tails_Load_PLC`, `Obj_Tails_Tail`, `ArtUnc_Tails_Tail`, `Map_Tails_Tail`, `PLC_Tails_Tail` | 201536, 201545, 201547, 29393, 29671, 30057 | 118396, 26550, 26820, 27203 | jogador | especificada | `docs/specs/player/tails-sprites.md` | contratos de extração runtime na ROM de 4 MiB (S&K + S3), paletas normal/água/Super, animações do corpo e acoplamento/rotação em 8 direções de `Obj_Tails_Tail` |
| e | `Obj_Knuckles`, `Knuckles_Glide`, `Knuckles_Wall_Climb`, `Knux_Jump`, `Knuckles_Water` | 30346, 30727, 31074, 32475, 30581 | não há | física do jogador | especificada | [Knuckles normal](player/knuckles.md) | movimento, Spin Dash, salto, planeio, pouso, escalada, água e casos KN-1 a KN-7 |
| e | `Animate_Knuckles`, `Knuckles_Load_PLC`, `LoadWaterPalette` | 33069, 33269, 9853 | não há | jogador | especificada | [Sprites e paletas de Knuckles](player/knuckles-sprites.md) | endereços na ROM combinada, montagem dos quadros, ordem das poses e ajuste subaquático por zona |

Os caminhos de especificação são propostos e podem mudar na entrega de cada item.

## 7. Decisões da Gerente de Engenharia (2026-10-12)

1. **Lista completa por rotina: não versionar.** Este índice fica com as contagens agregadas e com a
   fila das rotinas em especificação (`arquivo:linha@73de97c` e nome descritivo). A lista completa
   fica só em `/Users/rodolfo/sonic3-web/.scratch/specs-work/`, regenerável pela seção 3.4.
2. **Scripts versionados em `docs/specs/tools/`, sob a ADR-0020.** Quando existir o serviço do
   Compose para eles (clone montado só para leitura, sem rede), eles só rodam no container; se o
   Perl não estiver na imagem do Node, são reescritos em `sh` com `awk` ou em TypeScript. Até lá,
   só leitura pontual com `grep`, `sed`, `awk` ou `wc` no Mac (`docs/specs/SOURCES.md`, seção 3).
3. **Grafo de chamadas da Angel Island: espera a ROM**, porque a lista de objetos do ato está em
   dado binário, fora do clone esparso.

## 8. Fontes

- Clone `skdisasm@73de97c`, conferido em `docs/specs/SOURCES.md` (2026-10-12): `sonic3k.asm`, `s3.asm`,
  `Lockon S3/LockOn Pointers.asm`, `Levels/Misc/Object pointers - SK Set 1.asm`, `... - SK Set 2.asm`,
  `... - S3 Set.asm`, `sonic3k.macros.asm`.
- `docs/research/sonic3-internals.md`, seção "Rotulagem" (`:90-118`) e pergunta 4 (`:242`).
- `docs/CONSOLIDATED.md:81-91` e `:210-211` (premissa de custo).
- `docs/KICKOFF.md`, seção 5 (`:157-178`); ADR-0010, ADR-0018 e ADR-0021 (`docs/DECISIONS.md`).
