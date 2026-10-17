# ROM: cabeçalho, partida do console e detecção do cartucho encaixado

| Campo | Valor |
|-------|-------|
| Rotinas | `EntryPoint` (`sonic3k.asm:115@73de97c`; `s3.asm:89@73de97c`), `Test_LockOn` (`sonic3k.asm:271@73de97c`, só no S&K), `Test_Checksum` (`sonic3k.asm:378@73de97c`; `s3.asm:545@73de97c`), `SonicAndKnucklesStartup` (`sonic3k.asm:423@73de97c`), `BlueSpheresStartup` (`sonic3k.asm:358@73de97c`), `Test_CountryCode` (`s3.asm:243@73de97c`, só no Sonic 3 sozinho) |
| Dados | cabeçalho do cartucho em $100-$1FF (`sonic3k.asm:70-105@73de97c`; `s3.asm:55-79@73de97c`) |
| Status | especificada (espelhado em `docs/specs/INDEX.md`, seção 6.1) |
| Autor e data | Analista de Disassembly, 2026-10-12 |
| Chamada por | vetor de reset do 68000: segunda entrada da tabela de vetores no início da ROM (`sonic3k.asm:54@73de97c`) |
| Chama | preparação do VDP, do som e dos controles, carga do save e o laço de modos de jogo (`sonic3k.asm:433@73de97c`), todos fora desta especificação |
| Endereço de entrada | a medir quando houver ROM (pergunta 4) |
| Serve a | carregador da ROM (B-16, W2), `RAM_MAP.md` (D3 d) e harness (V4, V6) |
| Companheira | `docs/specs/rom/combined-map.md` (onde fica cada metade na imagem de 4 MiB) |

## Propósito

Quando o console liga ou o botão de reset é apertado, o jogo prepara o hardware, descobre o que
está encaixado em cima do Sonic & Knuckles e escolhe o modo: Sonic 3 & Knuckles (com o Sonic 3
encaixado), S&K sozinho, a tela do Blue Sphere (com outro jogo encaixado) ou o código do Knuckles
in Sonic 2. Esta especificação dá ao carregador as regras de identificação e ao harness as
variáveis que a partida grava na RAM.

## 1. Cabeçalho do cartucho

Os dois jogos seguem o formato padrão do Mega Drive em $100-$1FF
(`docs/research/sonic3-internals.md:272-280`). Deslocamentos calculados somando o tamanho de cada
declaração da fonte, por `awk`, em 2026-10-12; os dois cabeçalhos fecham exatamente em $200. Na
imagem combinada, os campos do Sonic 3 ficam $200000 bytes adiante (ex.: série em $200180).

| Deslocamento | Bytes | Campo | S&K (configuração principal) | Sonic 3 | Quem lê | Fonte |
|--------------|------:|-------|------------------------------|---------|---------|-------|
| $100 | 16 | sistema | "SEGA GENESIS" e espaços | igual | o TMSS confere os 4 primeiros bytes (`docs/research/hardware.md:375`); a detecção do S&K lê o campo do cartucho encaixado (seção 3) | `sonic3k.asm:70@73de97c`; `s3.asm:55@73de97c` |
| $110 | 16 | copyright e data | "(C)SEGA 1994.JUN" | "(C)SEGA 1993.NOV" | ninguém no jogo | `sonic3k.asm:71@73de97c`; `s3.asm:56@73de97c` |
| $120 | 48 | título doméstico | título do jogo, completado com espaços | idem | ninguém no jogo | `sonic3k.asm:72@73de97c`; `s3.asm:57@73de97c` |
| $150 | 48 | título internacional | idem | idem | ninguém no jogo | `sonic3k.asm:73@73de97c`; `s3.asm:58@73de97c` |
| $180 | 14 | série | "GM MK-1563 -00" | "GM MK-1079 -00" | a detecção do S&K lê a série do encaixado (seção 3) | `sonic3k.asm:74@73de97c`; `s3.asm:59@73de97c` |
| $18E | 2 | checksum | $DFB3 | $A8F2 | lido e ignorado (seção 4) | `sonic3k.asm:75@73de97c`; `s3.asm:60@73de97c` |
| $190 | 16 | dispositivos | "J" (controle) e espaços | igual | ninguém no jogo | `sonic3k.asm:76@73de97c`; `s3.asm:61@73de97c` |
| $1A0 | 4 | início da ROM | 0 | 0 | ninguém no jogo | `sonic3k.asm:77@73de97c`; `s3.asm:62@73de97c` |
| $1A4 | 4 | último byte da ROM | $1FFFFF | $1FFFFF | lido e ignorado (seção 4) | `sonic3k.asm:78@73de97c`; `docs/research/rom-acquisition.md:253` |
| $1A8 | 4 | início da RAM | $FF0000 | igual | ninguém no jogo | `sonic3k.asm:79@73de97c` |
| $1AC | 4 | fim da RAM | $FFFFFF | igual | ninguém no jogo | `sonic3k.asm:80@73de97c` |
| $1B0 | 2 | memória extra | dois espaços (sem save próprio) | "RA" | ninguém no jogo | `sonic3k.asm:87@73de97c`; `s3.asm:66@73de97c` |
| $1B2 | 2 | tipo da memória extra | $2020 | $F820 (save em bytes de endereço ímpar) | ninguém no jogo | `sonic3k.asm:88@73de97c`; `s3.asm:67@73de97c` |
| $1B4 | 4 | início da memória extra | espaços | $200001 | ninguém no jogo | `sonic3k.asm:89@73de97c`; `s3.asm:68@73de97c` |
| $1B8 | 4 | fim da memória extra | espaços | $2003FF | ninguém no jogo | `sonic3k.asm:90@73de97c`; `s3.asm:69@73de97c` |
| $1BC | 12 | modem | espaços | espaços | ninguém no jogo | `sonic3k.asm:92-93@73de97c`; `s3.asm:70-71@73de97c` |
| $1C8 | 24 | campos não padronizados | 0, depois de novo início e fim da ROM | 1, depois $200000, $3FFFFF, $200001 e $2003FF | ninguém no jogo; significado não identificado (pergunta 2) | `sonic3k.asm:94-98@73de97c`; `s3.asm:72-78@73de97c` |
| $1E0 | 16 | ROM extra | "RO", tipo $2020 e duas vezes a faixa $300000-$33FFFF em 3 bytes cada (a ROM de remendo de 256 KiB do Knuckles in Sonic 2) | espaços | ninguém no jogo | `sonic3k.asm:99-104@73de97c` |
| $1F0 | 16 | região | "JUE" | "J", "U" ou "E", conforme a versão | a trava de região do Sonic 3 sozinho (seção 6) | `sonic3k.asm:105@73de97c`; `s3.asm:79@73de97c`; `docs/research/rom-acquisition.md:255` |

Conversões: `printf '0x%X\n' $((2#1111100000100000))` deu $F820 e `$((2#10000000100000))` deu $2020;
`printf '%d\n' 0x33FFFF-0x300000+1` deu 262.144 bytes (256 KiB).

## 2. Partida: ligar o console ou apertar reset (`EntryPoint`)

1. O jogo põe a pilha no topo da área comum da RAM ($FFFE00, calculado por
   `docs/specs/tools/ram_symbols.pl` a partir de `sonic3k.constants.asm:798@73de97c`).
2. Lê os registradores de controle das portas 1 e 2 e da porta de expansão
   (`sonic3k.asm:117-122@73de97c`). Se qualquer um for diferente de zero, entende que é um **reinício a
   quente** (reset) e pula direto para o passo 4.
3. Só ao ligar: se o número de versão do hardware (4 bits baixos de $A10001) não é zero, grava
   "SEGA" no registrador do TMSS; programa os registradores do VDP, deixa o Z80 parado num laço
   mínimo, zera toda a RAM de trabalho, a CRAM e a VSRAM e silencia o PSG
   (`sonic3k.asm:123-184@73de97c`; `docs/research/hardware.md:364` e `:376`). Nada disso é estado do
   jogo: a engine própria não reproduz registradores do VDP (ADR-0014) e só precisa do efeito na RAM,
   que é a RAM toda zerada.
4. No S&K segue para a detecção (seção 3); no Sonic 3 sozinho, para a trava de região (seção 6).

O jogo grava $40 nos três registradores de controle ao preparar os controles
(`sonic3k.asm:1285-1292@73de97c`), então, depois da primeira partida, um reset encontra valores
diferentes de zero [dedução: o hardware mantém esses registradores no reset e os zera ao ligar; a
pesquisa ainda não confirma, pergunta 1].

## 3. Detecção do cartucho encaixado (`Test_LockOn`, só no S&K)

Passos, na ordem observável:

1. Instala os desvios das interrupções de vídeo em $FFFFF0 e $FFFFF6 (6 bytes cada, um salto para a
   rotina de V-INT e outro para a de H-INT) (`sonic3k.asm:272-276@73de97c`).
2. Espera terminar qualquer DMA em andamento.
3. Zera a RAM de $FF0000 a $FFFDFF (65.024 bytes), tudo menos a área preservada da seção 4
   (`sonic3k.asm:282-288@73de97c`).
4. Desliga a memória de save do cartucho encaixado gravando 0 em $A130F1, para que $200000-$3FFFFF
   mostre a ROM encaixada (`sonic3k.asm:294@73de97c`; `docs/research/hardware.md:382` e `:388`).
5. Compara os 16 bytes em $200100 com "SEGA MEGA DRIVE " e, se não bater, com "SEGA GENESIS    "
   (`sonic3k.asm:295-313@73de97c` e `:353-355@73de97c`). Comparação exata, byte a byte, com
   maiúsculas.
6. Se nenhum dos dois bateu: se os 4 primeiros bytes em $200100 forem "SEGA", continua no passo 7;
   senão, o modo é **S&K sozinho** (`sonic3k.asm:314-317@73de97c`).
7. Compara os 14 bytes em $200180 com quatro séries, nesta ordem: "GM 00001051-00", "GM 00001051-01",
   "GM 00001051-02" (três revisões do Sonic 2) e "GM MK-1079 -00" (Sonic 3)
   (`sonic3k.asm:319-352@73de97c`).

| Resultado da comparação | Modo | Efeito |
|-------------------------|------|--------|
| série do Sonic 3 | **S3&K** | `sk_alone_flag` = $0000; segue a sequência da seção 5 |
| série de uma revisão do Sonic 2 | Knuckles in Sonic 2 | grava 1 em $A130F1, o que troca $300000-$3FFFFF pela ROM de remendo de 256 KiB, e salta para $300000 (`sonic3k.asm:342-346@73de97c`; `docs/research/hardware.md:388`); fora do escopo do projeto |
| nenhuma série, mas o passo 5 ou 6 achou "SEGA" | Blue Sphere | grava `blue_spheres_header_flag` e vai ao título do Blue Sphere (`sonic3k.asm:358-366@73de97c`) |
| nem "SEGA" no passo 6 | **S&K sozinho** | `sk_alone_flag` = $FFFF; segue a sequência da seção 5 |

`blue_spheres_header_flag` vale 1 quando bateu "SEGA MEGA DRIVE ", 0 quando bateu "SEGA GENESIS    "
e $FF quando só os 4 primeiros bytes eram "SEGA" (`sonic3k.constants.asm:958@73de97c`, que documenta os
dois primeiros valores; o terceiro é [dedução] pela contagem regressiva do passo 5).

Na montagem com `Sonic3_Complete` igual a 1 (que não é a ROM oficial), a detecção não existe e o modo
é sempre S3&K (`sonic3k.asm:290-292@73de97c`).

## 4. Teste de checksum e área preservada (`Test_Checksum`)

1. **Reinício a quente:** se o bit 6 do controle da porta de expansão ($A1000D) está ligado e os 4
   bytes em $FFFFFC guardam a marca do jogo, a rotina termina sem mudar nada
   (`sonic3k.asm:379-382@73de97c`; `s3.asm:549-552@73de97c`). A área preservada sobrevive ao reset.
2. **Checksum sem efeito:** nos dois jogos, o laço que somaria a ROM e o desvio para a tela vermelha
   de erro foram substituídos por instruções vazias no binário original; a disassembly guarda as
   instruções originais em blocos desligados (`sonic3k.asm:389-404@73de97c`;
   `s3.asm:560-576@73de97c`). O jogo lê o campo de último byte da ROM e o checksum, soma uma única
   palavra e descarta o resultado. A tela de erro (`sonic3k.asm:490@73de97c`; `s3.asm:661@73de97c`)
   nunca é alcançada. **Uma ROM com checksum errado roda normalmente** [dedução pela leitura].
3. Zera a área preservada: de $FFFE00 a $FFFFEF no S&K (496 bytes) e de $FFFE00 a $FFFFFF no Sonic 3
   sozinho (512 bytes) (`sonic3k.asm:405-411@73de97c`; `s3.asm:577-583@73de97c`).
4. Grava em `graphics_flags` os bits 7 e 6 do registrador de versão $A10001 (exportação e PAL,
   `docs/research/hardware.md:364`), com os demais bits zerados (`sonic3k.asm:412-414@73de97c`;
   `s3.asm:584-586@73de97c`).
5. Grava a marca de "já iniciado" em $FFFFFC: os 4 caracteres "SM&K" no S&K e "init" no Sonic 3
   sozinho (`sonic3k.asm:415@73de97c`; `s3.asm:587@73de97c`).

O algoritmo do checksum do cabeçalho, útil só para diagnóstico no carregador, está em
"Aritmética e precisão".

## 5. Sequência até o primeiro modo

- **S3&K e S&K sozinho** (`sonic3k.asm:423-431@73de97c`): teste de checksum (seção 4), grava
  `sk_alone_flag`, mede se o vídeo é PAL ou NTSC, prepara VDP, som e controles, carrega o save e põe
  `game_mode` em 0 (tela da Sega). Daí em diante o laço de modos chama a rotina do modo atual a cada
  volta (`sonic3k.asm:433-438@73de97c`).
- **Blue Sphere** (`sonic3k.asm:358-366@73de97c`): teste de checksum, grava
  `blue_spheres_header_flag`, prepara VDP, som e controles, zera uma flag de menu e põe `game_mode` em
  $2C (título do Blue Sphere). Não mede PAL e não carrega o save.
- **Sonic 3 sozinho** (`s3.asm:545-602@73de97c`): trava de região (seção 6), teste de checksum, mede
  PAL ou NTSC, zera a RAM de $FF0000 a $FFFDFF, prepara VDP, som e controles, carrega o save e põe
  `game_mode` em 0.

`game_mode` 0 é a tela da Sega e $2C é o título do Blue Sphere: posição de cada entrada na tabela de
modos, 4 bytes por entrada (`sonic3k.asm:447@73de97c` e `:458@73de97c`).

## 6. Trava de região do Sonic 3 sozinho (`Test_CountryCode`)

Só roda quando o Sonic 3 está sozinho. No S3&K quem roda é o código do S&K, que não tem essa trava.

1. Lê os bits 7 e 6 do registrador de versão (0 a 3) e os traduz por uma tabela de 4 entradas: 0 vira
   "J", 1 é inválido, 2 vira "U" e 3 vira "E" (`s3.asm:250-255@73de97c` e `:394-395@73de97c`).
2. Valor inválido: o jogo para num laço sem fim, sem mostrar nada (`s3.asm:256-257@73de97c` e
   `:364-365@73de97c`).
3. Procura a letra nos 16 bytes do campo de região ($1F0). Achou: segue para o teste de checksum.
   Não achou: desenha uma tela de aviso, com texto branco, dizendo para quais sistemas o jogo foi
   feito, e para num laço sem fim (`s3.asm:259-365@73de97c`).

Consequência [dedução]: as três versões regionais do Sonic 3, que só diferem no byte $1F0
(`docs/research/rom-acquisition.md:291-297`), mudam de comportamento só aqui, e só no Sonic 3
sozinho.

## Entradas

| Entrada | Tamanho | Formato | Observação | Fonte |
|---------|---------|---------|------------|-------|
| Registradores de controle das portas 1 e 2 ($A10009, $A1000B) e da expansão ($A1000D) | 8 bits cada | bits | diferente de zero indica reset | `sonic3k.constants.asm:227-229@73de97c`; `docs/research/hardware.md:371` |
| Registrador de versão ($A10001) | 8 bits | bits | bit 7 exportação, bit 6 PAL; 4 bits baixos, versão do hardware | `sonic3k.constants.asm:223@73de97c`; `docs/research/hardware.md:364` |
| Sistema do cartucho encaixado ($200100) | 16 bytes | ASCII | | `Lockon S3/LockOn Pointers.asm:5@73de97c` (endereço calculado pelo script) |
| Série do cartucho encaixado ($200180) | 14 bytes | ASCII | | `Lockon S3/LockOn Data.asm:9@73de97c` |
| Marca em $FFFFFC | 32 bits | ASCII | sobrevive ao reset | `sonic3k.constants.asm:1026@73de97c` |
| Campo de região do próprio cabeçalho ($1F0), só Sonic 3 sozinho | 16 bytes | ASCII | | `s3.asm:79@73de97c` |

## Saídas e efeitos na RAM

Nomes propostos para o `RAM_MAP.md` (D3 d); endereços calculados por
`docs/specs/tools/ram_symbols.pl` (seção "Verificação").

| Variável | Endereço | Bits | O que muda | Em que condição | Fonte |
|----------|----------|-----:|------------|-----------------|-------|
| RAM de trabalho | $FF0000-$FFFDFF | | zerada | toda partida (ligar e reset) | `sonic3k.asm:282-288@73de97c` |
| área preservada | $FFFE00-$FFFFEF (S&K); $FFFE00-$FFFFFF (Sonic 3) | | zerada | ao ligar, ou no reset sem a marca | `sonic3k.constants.asm:800@73de97c` e `:1018@73de97c`; `s3.constants.asm:94@73de97c` |
| `init_marker` | $FFFFFC | 32 | "SM&K" (S&K) ou "init" (Sonic 3) | quando a área preservada é zerada | `sonic3k.constants.asm:1026-1028@73de97c`; `s3.constants.asm:91-96@73de97c` |
| `graphics_flags` | $FFFFD8 (S&K); $FFFFF8 (Sonic 3) | 8 | bits 7 e 6 do registrador de versão | idem | `sonic3k.constants.asm:994@73de97c`; `s3.constants.asm:86@73de97c` |
| `sk_alone_flag` | $FFFFAE | 16 | $0000 com o Sonic 3 encaixado; $FFFF sozinho | S3&K e S&K sozinho | `sonic3k.constants.asm:967@73de97c` |
| `blue_spheres_header_flag` | $FFFF9F | 8 | 1, 0 ou $FF (seção 3) | só no modo Blue Sphere | `sonic3k.constants.asm:958@73de97c` |
| `game_mode` | $FFF600 | 8 | 0 (tela da Sega) ou $2C (Blue Sphere) | fim da partida | `sonic3k.constants.asm:544@73de97c` |
| desvios de interrupção | $FFFFF0 e $FFFFF6, 6 bytes cada | | salto para as rotinas de V-INT e H-INT | toda partida do S&K | `sonic3k.asm:272-276@73de97c`; `sonic3k.constants.asm:1020-1023@73de97c` |

Para o harness: os desvios de interrupção guardam endereços de código do original e não têm
equivalente na engine própria; no lockstep, "não: endereço de código" [dedução].

## Constantes

| Nome descritivo | Valor (hex) | Valor convertido | Unidade | Fonte |
|-----------------|-------------|------------------|---------|-------|
| início da ROM encaixada | $200000 | 2.097.152 | endereço | `sonic3k.asm:203825@73de97c` |
| sistema do encaixado | $200100 | | endereço | `Lockon S3/LockOn Pointers.asm:5@73de97c` (calculado) |
| série do encaixado | $200180 | | endereço | `Lockon S3/LockOn Data.asm:9@73de97c` |
| registrador de save e de troca de banco | $A130F1 | | endereço de E/S | `sonic3k.constants.asm:218@73de97c` |
| registrador do TMSS | $A14000 | | endereço de E/S | `sonic3k.constants.asm:219@73de97c` |
| registrador de versão | $A10001 | | endereço de E/S | `sonic3k.constants.asm:223@73de97c` |
| controle da porta 1 | $A10009 | | endereço de E/S | `sonic3k.constants.asm:227@73de97c` |
| controle da porta de expansão | $A1000D | | endereço de E/S | `sonic3k.constants.asm:229@73de97c` |
| valor gravado nos controles | $40 | 64 | bits (só o bit 6) | `sonic3k.asm:1287@73de97c` |
| bit de reset testado na expansão | 6 | | número do bit | `sonic3k.asm:379@73de97c` |
| máscara da região do console | $C0 | 192 | bits 7 e 6 | `sonic3k.asm:413@73de97c`; `s3.asm:585@73de97c` |
| marca do S&K | $534D264B | "SM&K" | 4 caracteres ASCII | `sonic3k.constants.asm:1028@73de97c` |
| marca do Sonic 3 sozinho | $696E6974 | "init" | 4 caracteres ASCII | `s3.constants.asm:96@73de97c` |
| início da área preservada | $FFFE00 | | endereço | `sonic3k.constants.asm:800@73de97c` (calculado) |
| fim (exclusivo) da área preservada, S&K | $FFFFF0 | 496 bytes de área | endereço | `sonic3k.constants.asm:1018@73de97c` (calculado) |
| fim da área preservada, Sonic 3 | fim da RAM | 512 bytes de área | endereço | `s3.constants.asm:94@73de97c` (calculado) |
| bytes zerados em toda partida | $FE00 | 65.024 | bytes | `sonic3k.asm:282-288@73de97c` (calculado) |
| modo inicial (tela da Sega) | $00 | 0 | índice de modo | `sonic3k.asm:447@73de97c` |
| modo título do Blue Sphere | $2C | 44 | índice de modo | `sonic3k.asm:458@73de97c` |
| início do código depois do cabeçalho | $200 | 512 | endereço | `sonic3k.asm:109@73de97c` (cabeçalho fecha em $200, seção 1) |

Conversões feitas com `printf '%d\n' 0x...` e `printf 'SM&K' | xxd -p`, em 2026-10-12.

## Aritmética e precisão

- Comparações de texto: byte a byte, exatas, com maiúsculas; o campo inteiro (16 ou 14 bytes),
  inclusive os espaços do fim.
- `graphics_flags` = byte do registrador de versão com E lógico $C0.
- Checksum do cabeçalho, para o carregador (o jogo não confere): soma das palavras de 16 bits, em
  ordem big-endian, começando em $200 e incluindo toda palavra cujo endereço inicial seja menor ou
  igual ao valor em $1A4, com estouro em 16 bits. Com $1A4 ímpar, como nas duas ROMs, a soma termina
  exatamente no último byte; com $1A4 par, a última palavra inclui também o byte seguinte. Essa é a
  regra do laço original, hoje desligado (`sonic3k.asm:389-391@73de97c`), em que o ponteiro avança
  uma palavra e a soma continua enquanto ele não passa do valor em $1A4;
  o resultado deve ser igual à palavra em $18E (`docs/research/sonic3-internals.md:272-280`). Na
  imagem combinada, cada metade tem o seu, calculado sobre os próprios 2 MiB
  (`docs/research/rom-acquisition.md:265-266`).

## Casos de borda

- Nada encaixado, ou cartucho sem "SEGA" em $200100: S&K sozinho.
- Cartucho com cabeçalho "SEGA" e série desconhecida: Blue Sphere, mesmo que seja um jogo da Sega
  com outra série; uma série vizinha da do Sonic 3 (ex.: terminação "-01") não é aceita.
- Texto do sistema em minúsculas ou com espaços diferentes: falha nos passos 5 e 6; se os 4
  primeiros bytes não forem exatamente "SEGA", vira S&K sozinho.
- Reset com a marca corrompida: a área preservada é zerada como ao ligar.
- Reset quando só os controles das portas 1 e 2 estão ligados, mas não o da expansão: a preparação
  do hardware é pulada (seção 2), mas a área preservada é zerada (seção 4), porque esta olha só a
  expansão [dedução pela leitura; o jogo grava os três juntos, então isso não acontece em jogo normal].
- ROM com checksum errado: roda (seção 4).
- Sonic 3 sozinho em console de região que não está no campo $1F0: tela de aviso e jogo travado
  (seção 6). Console com bits de região 01: jogo travado sem aviso.

## Bugs do original

| Bug | Onde | Efeito visível | Reproduzir? |
|-----|------|----------------|-------------|
| Conferência do checksum desligada no binário (não é bloco `FixBugs`; a disassembly usa blocos condicionais sempre desligados) | `sonic3k.asm:389-404@73de97c`; `s3.asm:560-576@73de97c` | nenhum: a tela vermelha de erro nunca aparece | pendente: decisão da Gerente de Engenharia (a engine não precisa da tela de erro; o carregador valida por hash) |

Não há bloco `FixBugs` nas rotinas desta especificação (busca em `sonic3k.asm:109-505@73de97c` e
`s3.asm:83-700@73de97c`, 2026-10-12).

## Campos do RAM_MAP lidos e escritos

- Lidos: `init_marker`.
- Escritos: `init_marker`, `graphics_flags`, `sk_alone_flag`, `blue_spheres_header_flag`,
  `game_mode`, área preservada e RAM de trabalho (zeradas).

## Situação de jogo que exercita a rotina

1. Ligar o console com o S&K e o Sonic 3 encaixado: aparece a tela da Sega e depois o título do
   S3&K (`sk_alone_flag` $0000, `game_mode` 0 ao fim da partida).
2. Apertar reset durante uma fase: volta à tela da Sega sem zerar $FFFE00-$FFFFEF.
3. Ligar só o S&K: título do S&K sozinho (`sk_alone_flag` $FFFF).
4. Ligar o S&K com outro jogo da Sega: tela do Blue Sphere.

Vira replay quando houver ROM; o caso 2 depende de o harness saber simular o botão de reset
(pergunta 3).

## Vetores de teste sintéticos

Valores inventados pelo time, calculados a partir desta especificação. Os textos são metadados de
identificação (seção 1), não dados do jogo.

**Detecção (seção 3).** Entrada: 16 bytes em $200100 e 14 bytes em $200180 de um buffer sintético.

| Caso | $200100 | $200180 | Modo esperado | `sk_alone_flag` | `blue_spheres_header_flag` |
|------|---------|---------|---------------|-----------------|----------------------------|
| D1 | "SEGA GENESIS    " | "GM MK-1079 -00" | S3&K | $0000 | não gravado |
| D2 | "SEGA MEGA DRIVE " | "GM MK-1079 -00" | S3&K | $0000 | não gravado |
| D3 | "SEGA GENESIS    " | "GM 00001051-01" | Knuckles in Sonic 2 | não gravado | não gravado |
| D4 | "SEGA GENESIS    " | "GM T-99999 -00" (inventada) | Blue Sphere | não gravado | $00 |
| D5 | "SEGA MEGA DRIVE " | "GM T-99999 -00" | Blue Sphere | não gravado | $01 |
| D6 | "SEGA XYZ        " (inventado) | "GM T-99999 -00" | Blue Sphere | não gravado | $FF |
| D7 | 16 bytes $FF | 14 bytes $FF | S&K sozinho | $FFFF | não gravado |
| D8 | "Sega Genesis    " | "GM MK-1079 -00" | S&K sozinho | $FFFF | não gravado |
| D9 | "SEGA GENESIS    " | "GM MK-1079 -01" | Blue Sphere | não gravado | $00 |

**Reset e área preservada (seção 4).** Estado antes da rotina; em todos, a RAM de $FFFE00 a $FFFFEF
começa com o byte $AA em todas as posições, exceto a marca.

| Caso | Controle da expansão | $FFFFFC | Registrador de versão | Área preservada depois | `graphics_flags` depois | $FFFFFC depois |
|------|----------------------|---------|-----------------------|------------------------|-------------------------|----------------|
| R1 | $00 | $00000000 | $A0 | zerada | $80 | $534D264B |
| R2 | $40 | $534D264B | $A0 | intacta ($AA) | $AA (intacto) | $534D264B |
| R3 | $40 | $12345678 | $E1 | zerada | $C0 | $534D264B |
| R4 | $00 | $534D264B | $61 | zerada | $40 | $534D264B |

**Checksum do cabeçalho (diagnóstico do carregador).** Buffers sintéticos com zeros em $000-$1FF,
exceto o campo $1A4.

| Caso | $1A4 | Palavras a partir de $200 | Checksum esperado |
|------|------|---------------------------|-------------------|
| C1 | $00000207 | $0001, $FFFF, $1234, $0002 | $1236 |
| C2 | $00000201 | $8000 | $8000 |
| C3 | $00000203 | $8000, $8000 | $0000 |
| C4 | $00000206 | $0001, $0002, $0003, $0004 | $000A |

C4: com $1A4 par, a palavra que começa em $206 entra na soma; parar antes dela daria $0006
(conferido com `printf '0x%X\n' $(( 1+2+3+4 ))`).

C1: $0001 + $FFFF dá $10000, que em 16 bits é $0000; somando $1234 e $0002, $1236 (conferido com
`printf '0x%X\n' $(( (0x1+0xFFFF+0x1234+0x2) & 0xFFFF ))`).

**Trava de região do Sonic 3 sozinho (seção 6).**

| Caso | Registrador de versão | Campo $1F0 | Resultado |
|------|-----------------------|------------|-----------|
| T1 | $A0 (bits 7-6 = 10, "U") | "U" e espaços | segue |
| T2 | $20 (00, "J") | "U" e espaços | tela de aviso |
| T3 | $E0 (11, "E") | "JUE" e espaços | segue |
| T4 | $60 (01, inválido) | "JUE" e espaços | trava sem aviso |

## Dependências de hardware

- TMSS: exige "SEGA" em $100 e a escrita em $A14000 antes de usar o VDP
  (`docs/research/hardware.md:375-376`). A engine própria não tem TMSS.
- Registrador de versão: região e PAL (`docs/research/hardware.md:364`, ainda `[dedução]` da pesquisa
  a partir do código de um emulador; pergunta em aberto 1 de `docs/research/hardware.md:456`).
- $A130F1: liga e desliga a memória de save do cartucho, que aparece na metade alta, e troca
  $300000-$3FFFFF pela ROM de remendo com o Sonic 2 (`docs/research/hardware.md:382` e `:388`).
- Registradores de controle das portas: endereços em `docs/research/hardware.md:371`; o comportamento
  no reset ainda não está na pesquisa (pergunta 1).

## Perguntas em aberto

1. **Pesquisador Tecnico Mega Drive (dispensado na onda 2; sob demanda, via Gerente de Engenharia):** os registradores de controle das portas ($A10009, $A1000B,
   $A1000D) mantêm o valor quando o botão de reset é apertado e só zeram ao ligar? A partida depende
   disso (seção 2).
2. **Pesquisador Tecnico Mega Drive (idem):** o que significam os campos não padronizados de $1C8-$1DF nos
   dois jogos e o campo "RO" em $1E0 do S&K?
3. **Gerente de Engenharia:** o produto vai oferecer reset a quente (preservando $FFFE00-$FFFFEF)?
   Isso decide se o harness precisa simular o botão de reset.
4. **Endereço de entrada** de cada rotina na ROM: exige a ROM ou montar a disassembly; fica para
   quando houver a cópia do Rodolfo.

## Verificação

- Endereços de RAM e da metade Sonic 3: `docs/specs/tools/ram_symbols.pl`, no serviço `specs`
  (`docs/specs/INDEX.md`, seção 3.4). Conferências: o bloco de RAM fecha exatamente no fim da RAM;
  a área preservada começa em $FFFE00 e termina antes de $FFFFF0, como diz o comentário da rotina
  (`sonic3k.asm:411@73de97c`); `Player_1` cai em $FFB000 com 74 bytes por objeto; a memória de save
  termina em $2003FF, como na pesquisa (`docs/research/rom-acquisition.md:254`).
- Deslocamentos do cabeçalho: soma dos tamanhos das declarações com `awk`; os dois cabeçalhos fecham
  em $200.

## Fontes

- Clone `skdisasm@73de97c` (`docs/specs/SOURCES.md`), lido em 2026-10-12: `sonic3k.asm:54-505`,
  `sonic3k.asm:1285-1292`, `sonic3k.asm:203823-203830`, `s3.asm:55-700`,
  `sonic3k.constants.asm:205-300` e `:790-1035`, `s3.constants.asm`, `Lockon S3/LockOn Pointers.asm`,
  `Lockon S3/LockOn Data.asm:1-9`.
- `docs/research/sonic3-internals.md:272-280` (formato do cabeçalho) e seção 3 (lock-on).
- `docs/research/rom-acquisition.md`, seções 3.1, 3.2 e 3.4.
- `docs/research/hardware.md:364`, `:371`, `:375-376`, `:382`, `:388`.
