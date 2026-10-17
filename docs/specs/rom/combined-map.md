# ROM: mapa da imagem combinada Sonic 3 & Knuckles

| Campo | Valor |
|-------|-------|
| Dados | posições da ROM do Sonic 3 usadas pelo S&K (`Lockon S3/LockOn Pointers.asm`, 690 linhas, incluído em `sonic3k.asm:203823-203830@73de97c`); listas de trechos separados da ROM (`Split/s3.txt`, `Split/sk.txt`) |
| Rotina citada | `LoadSolids` (`sonic3k.asm:9575-9600@73de97c`), só como exemplo da seção 4; a especificação dela é o D3 (c) |
| Status | especificada (espelhado em `docs/specs/INDEX.md`, seção 6.1) |
| Autor e data | Analista de Disassembly, 2026-10-12 |
| Serve a | carregador da ROM (B-16, W2) e leitores de formato da Angel Island (D3 c, M1.3) |
| Companheira | `docs/specs/rom/identification.md` (cabeçalho e detecção do cartucho encaixado) |

## Propósito

Dizer onde fica cada byte do jogo combinado, para que o carregador monte a imagem a partir da cópia do
Rodolfo e os leitores de formato saibam de qual metade ler cada dado. Nenhum dado do jogo aparece
aqui: só endereços, tamanhos e regras.

## 1. Formas da cópia e imagem canônica

A pesquisa já fixou as formas aceitas e a validação (`docs/research/rom-acquisition.md:154-166` e
`:324-339`); o resumo que esta especificação usa:

- Imagem única de 4 MiB (4.194.304 bytes): S&K nos primeiros 2 MiB e Sonic 3 nos 2 MiB seguintes.
- Dois arquivos de 2 MiB (2.097.152 bytes cada), em qualquer ordem: a série em $180 de cada um
  diz qual é qual ("GM MK-1563 -00" é o S&K, "GM MK-1079 -00" é o Sonic 3;
  `docs/specs/rom/identification.md`, seção 1). A comparação usa os 14 bytes exatos da
  série, como a detecção do cartucho encaixado (`docs/specs/rom/identification.md`, seção 3); série
  desconhecida é recusada. Juntar S&K e depois Sonic 3 dá a mesma imagem
  canônica.
- Validação por hash de cada metade antes de ler qualquer dado por endereço, com o byte de região da
  metade Sonic 3 ($1F0, ou $2001F0 na imagem) normalizado só para a comparação
  (`docs/research/rom-acquisition.md:291-297` e `:333-337`).

Motivo para validar por hash [dedução]: o próprio jogo não confere o checksum
(`docs/specs/rom/identification.md`, seção 4), então nada no original recusa uma cópia errada; e os
endereços desta especificação só valem para a dupla validada.

## 2. Mapa de endereços

| Faixa | Conteúdo | Regra para achar o byte na cópia | Fonte |
|-------|----------|----------------------------------|-------|
| $000000-$1FFFFF | ROM do S&K | deslocamento no arquivo do S&K = endereço | `docs/research/sonic3-internals.md:406-414` |
| $200000-$3FFFFF | ROM do Sonic 3 (cartucho encaixado) | deslocamento no arquivo do Sonic 3 = endereço - $200000 | `sonic3k.asm:203825@73de97c`; `docs/research/sonic3-internals.md:412-414` |
| $200001-$2003FF, só endereços ímpares | memória de save do cartucho do Sonic 3 (512 bytes úteis), visível no lugar da ROM quando $A130F1 vale 1 | não vem da ROM: é o save do jogador, guardado à parte pelo produto [dedução] | cabeçalho do Sonic 3, $1B0-$1BB (`s3.asm:66-69@73de97c`); `sonic3k.constants.asm:259-275@73de97c`; `docs/research/hardware.md:382` |
| $300000-$3FFFFF com $A130F1 em 1 e o Sonic 2 encaixado | ROM de remendo de 256 KiB do Knuckles in Sonic 2 | fora do escopo | `docs/research/hardware.md:388`; `docs/specs/rom/identification.md`, seção 3 |

Conversões: `printf '%d\n' 0x200000` dá 2.097.152; a memória de save tem `(0x2003FF-0x200001)/2+1`,
que dá 512 bytes de endereço ímpar.

## 3. Como o código do S&K enxerga a metade Sonic 3

1. Na configuração que reproduz o cartucho original (`Sonic3_Complete` igual a 0), a fonte do S&K não
   contém os dados do Sonic 3: ela reserva a ROM do Sonic 3 inteira, a partir de $200000, como uma
   sequência de trechos com tamanho, dando nome aos que o S&K usa (`sonic3k.asm:203823-203826@73de97c`;
   `Lockon S3/LockOn Pointers.asm:1-690@73de97c`).
2. Contas feitas com `docs/specs/tools/ram_symbols.pl` no serviço `specs` (2026-10-12):
   - 675 trechos com nome, somando 1.924.388 bytes (91,8% da metade); 172.764 bytes ficam em trechos
     sem nome (dados que o S&K não usa um a um).
   - A soma de todos os trechos termina exatamente em $400000: a lista cobre os 2 MiB da ROM do Sonic 3.
3. Conferência independente com a lista de trechos separados da ROM do Sonic 3 (`Split/s3.txt`, 500
   trechos, cada um com início e fim no arquivo do Sonic 3):
   - 398 dos 500 começam exatamente numa posição com nome da lista do S&K (somando $200000).
   - Na Angel Island, 46 de 51. Os 5 que não batem são as posições de objetos e anéis próprias do
     Sonic 3 sozinho (arquivos com sufixo "-S3") e uma demo de protótipo, que o S3&K não usa
     (`docs/research/rom-acquisition.md:185-204`).
   - Exemplo: o layout do ato 1 começa em $281420 na imagem (deslocamento $081420 no arquivo do
     Sonic 3) e tem 2.124 bytes, o mesmo tamanho que a pesquisa achou na árvore do commit
     (`Lockon S3/LockOn Pointers.asm:221@73de97c`; `Split/s3.txt`; `docs/research/rom-acquisition.md:191`).
4. O que o S3&K lê da metade Sonic 3 na Angel Island, por tipo (lista com endereço e tamanho de cada
   item no D3 c): layout dos dois atos, colisão, tiles em Kosinski Moduled, blocos e chunks em
   Kosinski, tiles animados sem compressão, arte em Nemesis, paletas, a demo e a música
   (`docs/research/rom-acquisition.md:185-204`).
5. **Código que roda da metade Sonic 3.** O S&K chama diretamente 18 sub-rotinas que ficam no
   cartucho do Sonic 3 (`docs/specs/INDEX.md`, seção 1). Sete são da Angel Island: `AIZ1_Deform`,
   `AIZ2_Deform`, `AIZ1_FireRise`, `AIZTrans_WavyFlame`, `AIZ2_ApplyDeform`, `AIZ1_IntroDeform` e
   `AIZ_TreeReveal` (fundo, abertura e fogo; posições em `Lockon S3/LockOn Pointers.asm:134-145@73de97c`).
   No S3&K, esse comportamento é o do código do Sonic 3, então as especificações dessas rotinas citam
   o `s3.asm`.
6. **Dados de zona do Sonic 3 que ficam na metade S&K.** As posições de objetos e anéis das zonas do
   Sonic 3, na versão do S3&K, estão na ROM do S&K. Exemplo: posições de objetos do ato 1 da Angel
   Island em $1E44DA-$1E4875 (924 bytes) (`Split/sk.txt:656@73de97c`), diferentes das do Sonic 3
   sozinho (`docs/research/rom-acquisition.md:193`).

## 4. O formato pode depender da metade

O código do S&K às vezes decide o formato de um dado pelo endereço onde ele está. Exemplo: ao carregar
a colisão da fase, o jogo compara o endereço dos dados com $260000. Abaixo disso, usa o formato do
S&K; de $260000 para cima, o formato do Sonic 3, com o segundo conjunto de colisão 1.536 bytes ($600)
depois do primeiro (`sonic3k.asm:9584-9598@73de97c`; limite em `Lockon S3/LockOn Pointers.asm:2@73de97c`).
Detalhes no D3 (c).

Regra para o leitor [dedução]: o formato vem da especificação de cada item, nunca da suposição de que
um tipo de dado tem um formato só.

## Entradas

| Entrada | Tamanho | Observação | Fonte |
|---------|---------|------------|-------|
| cópia do Rodolfo | 4 MiB, ou 2 arquivos de 2 MiB | forma e validação na seção 1 | `docs/research/rom-acquisition.md:324-339` |

## Saídas

| Saída | Formato | Observação |
|-------|---------|------------|
| imagem canônica | 4.194.304 bytes: S&K de $000000 a $1FFFFF e Sonic 3 de $200000 a $3FFFFF | lida pelos leitores de formato por endereço |
| tradução de endereço | (metade, deslocamento) | seção 2 |

Esta especificação não descreve rotina do jogo com efeito na RAM; não há campos do `RAM_MAP.md`
lidos ou escritos.

## Constantes

| Nome descritivo | Valor (hex) | Valor convertido | Unidade | Fonte |
|-----------------|-------------|------------------|---------|-------|
| início da metade Sonic 3 | $200000 | 2.097.152 | endereço | `sonic3k.asm:203825@73de97c` |
| fim exclusivo da imagem | $400000 | 4.194.304 | endereço | soma dos trechos de `Lockon S3/LockOn Pointers.asm@73de97c` (calculada) |
| limite do formato de colisão do Sonic 3 | $260000 | 2.490.368 | endereço | `Lockon S3/LockOn Pointers.asm:2@73de97c` |
| distância entre os dois conjuntos de colisão do Sonic 3 | $600 | 1.536 | bytes | `sonic3k.asm:9590@73de97c` |
| início da memória de save | $200001 | | endereço | `sonic3k.constants.asm:259-260@73de97c` |
| fim da memória de save | $2003FF | | endereço | `sonic3k.constants.asm:274@73de97c` (calculado) |
| registrador de save e de troca de banco | $A130F1 | | endereço de E/S | `sonic3k.constants.asm:218@73de97c` |
| algoritmo de hash da validação | SHA-1 | | algoritmo | `docs/research/rom-acquisition.md:335-337` |
| SHA-1 de referência da metade S&K | `88d6499d874dcb5721ff58d76fe1b9af811192e3` | | hash | `docs/research/rom-acquisition.md:272` |
| SHA-1 de referência da metade Sonic 3, depois da normalização | `7b98b21b7274233e962132bc22a7ccdf548c0ddb` (dump japonês) | | hash | `docs/research/rom-acquisition.md:274` |
| posição do byte de região normalizado | $1F0 no arquivo do Sonic 3 ($2001F0 na imagem) | | endereço | `docs/research/rom-acquisition.md:335-336` |
| valor gravado na normalização | $4A | "J" | caractere ASCII | `docs/research/rom-acquisition.md:336` |

A normalização é feita numa cópia em memória, só para calcular o hash; a imagem que o jogo lê fica como
veio (`docs/research/rom-acquisition.md:335-337`). O código do S3&K não lê esse byte, porque a trava
de região é só do Sonic 3 sozinho (`docs/specs/rom/identification.md`, seção 6) [dedução].

Conversões com `printf '%d\n' 0x...` em 2026-10-12.

## Casos de borda

- Endereço fora de $000000-$3FFFFF: não existe na imagem; o leitor deve recusar.
- Dado que atravessa $200000 (começa no S&K e termina no Sonic 3): não há caso conhecido; o leitor
  deve recusar em vez de juntar as metades [dedução].
- Cópia com 4 MiB mas com o Sonic 3 primeiro: a série em $180 é a do Sonic 3. O carregador troca as
  metades pela série (decisão do Engenheiro de Plataforma Web, `docs/platform/TEST_PLAN.md:49`; a
  pesquisa recomenda montar pela série, `docs/research/rom-acquisition.md:332-333`).
- A memória de save ocupa os mesmos endereços do começo da metade Sonic 3; um leitor de dados nunca
  deve ler o save por esses endereços [dedução].

## Situação de jogo que exercita o mapa

Jogar o ato 1 da Angel Island no S3&K: o jogo lê layout, colisão e arte da metade Sonic 3, posições
de objetos e anéis da metade S&K, e roda código do Sonic 3 no fundo e na abertura. Vira replay quando
houver ROM.

## Vetores de teste sintéticos

Valores inventados pelo time, calculados a partir desta especificação.

**Tradução de endereço** (seção 2).

| Caso | Endereço na imagem | Metade | Deslocamento no arquivo |
|------|--------------------|--------|-------------------------|
| M1 | $000000 | S&K | $000000 |
| M2 | $1FFFFF | S&K | $1FFFFF |
| M3 | $200000 | Sonic 3 | $000000 |
| M4 | $281420 | Sonic 3 | $081420 |
| M5 | $3FFFFF | Sonic 3 | $1FFFFF |
| M6 | $400000 | nenhuma | recusar |

**Montagem a partir de dois arquivos** (seção 1). Arquivos sintéticos de 2.097.152 bytes, zerados,
com só a série em $180.

| Caso | Arquivo A | Arquivo B | Resultado |
|------|-----------|-----------|-----------|
| J1 | "GM MK-1563 -00" | "GM MK-1079 -00" | imagem = A seguido de B |
| J2 | "GM MK-1079 -00" | "GM MK-1563 -00" | imagem = B seguido de A |
| J3 | "GM MK-1079 -00" | "GM MK-1079 -00" | recusar (falta o S&K) |
| J4 | "GM MK-1563 -00" com 2.097.151 bytes | "GM MK-1079 -00" | recusar (tamanho) |
| J5 | "GM MK-1563 -00" | "GM T-99999 -00" (inventada) | recusar (série desconhecida) |

Depois de montar, os vetores ainda falham na validação por hash da seção 1, porque são sintéticos;
servem só para testar a montagem.

**Formato da colisão pelo endereço** (seção 4).

| Caso | Endereço dos dados | Formato |
|------|--------------------|---------|
| F1 | $1E0000 | S&K |
| F2 | $25FFFF | S&K |
| F3 | $260000 | Sonic 3 (segundo conjunto em +$600) |
| F4 | $300000 | Sonic 3 (segundo conjunto em +$600) |

## Dependências de hardware

- Mapa do lock-on e memória de save do cartucho: `docs/research/hardware.md:382` e `:388`;
  `docs/research/sonic3-internals.md:397-447`. A engine própria não emula o mapeador: monta a imagem
  em memória (`docs/research/sonic3-internals.md:471-472`, [dedução] da pesquisa) e guarda o save à
  parte [dedução minha; o formato do save fica para uma especificação própria].

## Perguntas em aberto

1. **Gerente de Projeto, via Gerente de Engenharia:** o produto aceita só a dupla S&K e Sonic 3 (modo
   S3&K), ou também o Sonic 3 sozinho e o S&K sozinho? A decisão D-P2 fala da combinada; os outros
   modos mudariam a identificação (`docs/specs/rom/identification.md`, seções 3 e 6).

## Verificação

Comandos no serviço `specs` (`docs/specs/INDEX.md`, seção 3.4), em 2026-10-12:

```text
perl docs/specs/tools/ram_symbols.pl .scratch/clones/skdisasm \
  "sonic3k.constants.asm,Lockon S3/LockOn Pointers.asm@$200000" .scratch/specs-work/lockon_ptrs.tsv
  phase_base=$200000 symbols=676
  end_of_last_block=$400000
cruzamento com Split/s3.txt:
  split_entries=500 start_matches_pointer_label=398
  aiz_split_entries=51 matched=46
```

Os 676 símbolos são 675 trechos com tamanho e 1 constante (o limite $260000). O cruzamento usou um
comando `perl -e` de uma vez, dentro do serviço `specs`, que compara o início de cada trecho do
`Split/s3.txt` mais $200000 com as posições calculadas.

## Fontes

- Clone `skdisasm@73de97c` (`docs/specs/SOURCES.md`), lido em 2026-10-12: `sonic3k.asm:203823-203830`,
  `sonic3k.asm:9575-9600`, `Lockon S3/LockOn Pointers.asm`, `Lockon S3/LockOn Data.asm:1-9`,
  `Split/s3.txt`, `Split/sk.txt:656-698`, `sonic3k.constants.asm:218` e `:259-275`, `s3.asm:66-69`.
- `docs/research/rom-acquisition.md`, seções 1.5, 2.2, 3.2 e 3.4.
- `docs/research/sonic3-internals.md`, seção 3 (lock-on).
- `docs/research/hardware.md:382` e `:388`.
