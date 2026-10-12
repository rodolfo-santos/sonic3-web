# Hardware do Mega Drive / Genesis

Dono: Pesquisador Tecnico Mega Drive. Rodada 1 (discovery). Atualizado em 2026-10-12.

Objetivo: especificação do hardware que o jogo usa, para **reescrever o comportamento do
jogo em código próprio**. O projeto não é um emulador: o caminho A (emulação) foi descartado
pelo Rodolfo em 2026-10-12 ([BRIEF, seção Caminhos](../BRIEF.md); [KICKOFF, Adendo 2](../KICKOFF.md)).
Os caminhos avaliados aqui são B (port de engine existente), C (reimplementação própria) e
D (decompilação para C legível e compilação para WASM; no D, uma recompilação que mantém VDP
e som emulados por baixo só é aceitável se essa camada de hardware também for reescrita
como código próprio do jogo).
Detalhes específicos do Sonic 3 ficam em `docs/research/sonic3-internals.md`; plataforma
web em `docs/research/web-platform.md`; termos em `docs/research/glossary.md`.

## Convenções deste documento

- Fato seguido de [fonte](url) (acesso 2026-10-12). Todas as fontes foram abertas em 2026-10-12.
- `[dedução]`: conta ou inferência minha a partir das fontes citadas, não dita pela fonte.
- `[fonte antiga: AAAA-MM]`: fonte anterior a 2025-10. `[terceiros]`: blog, fórum, agregador ou vídeo.
- `[data da fonte desconhecida]`: a página não informa data. Vale para **todas** as páginas de
  plutiedev.com (wiki técnica de desenvolvimento para Mega Drive mantida pela comunidade), que
  não mostram data de edição; não repito a marca em cada citação desse site.
- Código de emulador é citado por permalink com SHA fixo (o arquivo e as linhas não mudam):
  Genesis Plus GX `49c5847` (commit de 2026-10-06), BlastEm (espelho libretro) `ab74365`
  (2026-10-10), Nuked-OPN2 `335747d` (2023-08-10, `[fonte antiga: 2023-08]`). Licenças e
  atividade conferidas via `gh api` em 2026-10-12: Genesis Plus GX com licença própria não
  comercial ("Redistributions may not be sold"), BlastEm GPL-3.0, Nuked-OPN2 LGPL-2.1,
  clownmdemu-core AGPL-3.0.
- Limitação: segaretro.org e consolemods.org bloquearam a leitura automática (HTTP 403 e
  desafio anti-robô) nesta sessão; fatos que dependeriam deles foram buscados em outras
  fontes ou levados para "Perguntas em aberto".
- Não há código proprietário da Sega neste documento. Trechos citados de emuladores são
  descritos com minhas palavras e apontados por arquivo e linha.

## Sumário

- Papel dos emuladores neste documento: o código-fonte de emuladores abertos (Genesis Plus GX, BlastEm, Nuked-OPN2) é usado como **fonte de especificação** do hardware e, mais adiante, como **ferramenta de referência para testes** (comparar quadros e RAM com a versão reescrita). Nunca como solução nem como parte do produto.
- Um único relógio mestre (53.693.175 Hz no NTSC, 53.203.424 Hz no PAL) alimenta tudo: 68000 = mestre/7, Z80 = mestre/15, YM2612 = mestre/7 com divisões internas, PSG = mestre/15/16.
- Quadro NTSC: 262 linhas de 3420 ciclos mestre, cerca de 59,92 quadros/s; PAL: 313 linhas, cerca de 49,70 quadros/s. Isso não é 60 Hz exato, o que importa para a plataforma web.
- O 68000 roda o jogo; o Z80 (8 KB de RAM própria) roda o driver de som e enxerga o YM2612, o PSG e uma janela de 32 KB do espaço do 68000.
- O VDP tem 64 KB de VRAM, 64 cores de CRAM (9 bits cada, 512 possíveis) e 40 palavras de VSRAM; dois planos rolantes (A e B), plano window, até 80 sprites por quadro e 20 por linha (H40).
- Rolagem horizontal por tela, por célula de 8 linhas ou por linha; vertical por tela ou por coluna de 16 pixels. É isso que viabiliza o parallax do Sonic.
- DMA do VDP congela o 68000 quando a origem é o barramento dele; a banda é de 18 bytes por linha na tela ativa (H40) e 204 bytes por linha no blank. Isso define quanto gráfico o jogo consegue trocar por quadro.
- Som: YM2612 (6 canais FM de 4 operadores, canal 6 pode virar DAC de PCM, amostragem efetiva perto de 53,3 kHz no NTSC) mais PSG compatível com SN76489 (3 tons e 1 ruído). O som muda entre revisões do console (YM2612 discreto com "ladder effect" vs núcleo YM3438 integrado), então é preciso escolher uma referência.
- O que mais pesa para reproduzir com fidelidade em código próprio: um renderizador próprio de planos e sprites com efeitos por linha (parallax, troca de paleta via H-INT na água), limites de sprite se o jogo depender deles, a síntese FM do YM2612 e o ritmo de quadro. Detalhes de baixo nível (FIFO, contenção de barramento, CRAM dots) quase não importam fora de um emulador (seção 9).
- Para os caminhos C e D, o jogo depende de interrupções (V-INT nível 6, H-INT nível 4) e do ritmo de quadro; reproduzir essa ordem de execução é requisito, não detalhe.

## 1. Visão geral do sistema

### 1.1 Modelos e regiões

- Lançamentos: Mega Drive japonês em 29/10/1988, Genesis americano em 14/08/1989, Mega Drive europeu em 09/1990 [Copetti, Mega Drive Architecture](https://www.copetti.org/writings/consoles/mega-drive-genesis/) (acesso 2026-10-12) `[terceiros]`.
- O Model 1 usa a mesma saída de vídeo do Master System; Model 2 e Model 3 passaram a usar mini-DIN [Copetti](https://www.copetti.org/writings/consoles/mega-drive-genesis/) (acesso 2026-10-12) `[terceiros]`.
- O BlastEm modela as revisões como perfis distintos (md1va0, md1va3, md1va6, md2va1, md2va2, md3va1, md3va2, teradrive), variando FM (YM2612 discreto ou núcleo integrado), TMSS ligado ou não, comportamento da instrução TAS e tamanho de VSRAM [BlastEm systems.cfg L1-L88](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/systems.cfg#L1-L88) (acesso 2026-10-12). Tabela consolidada na seção 6.4.
- Região: o console informa ao software se é doméstico (Japão) ou exportação e se é NTSC ou PAL pelo registrador de versão (seção 8.1).

### 1.2 Relógio mestre e divisões

| Sinal | NTSC | PAL | Como é gerado | Fonte |
|---|---|---|---|---|
| Relógio mestre (MCLK) | 53.693.175 Hz | 53.203.424 Hz | cristal | [GPGX system.h L61-L63](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/system.h#L61-L63) (acesso 2026-10-12) |
| 68000 | 7,670454 MHz | 7,600489 MHz | MCLK/7 | divisor 7 em [GPGX m68kcpu.c L8](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/m68k/m68kcpu.c#L8) (acesso 2026-10-12); valores em MHz `[dedução]` |
| Z80 | 3,579545 MHz | 3,546895 MHz | MCLK/15 | ciclos do Z80 mantidos em múltiplos de 15 MCLK em [GPGX genesis.c L486-L488](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/genesis.c#L486-L488) (acesso 2026-10-12); MHz `[dedução]` |
| YM2612 (relógio interno) | MCLK/42 | MCLK/42 | (MCLK/7)/6 | [GPGX sound.c L43-L44](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/sound/sound.c#L43-L44) (acesso 2026-10-12) |
| YM2612 (uma amostra) | cerca de 53.267 Hz | cerca de 52.781 Hz | 24 ciclos internos por amostra = MCLK/1008 | razão "x 24" em [GPGX sound.c L320](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/sound/sound.c#L320) (acesso 2026-10-12); Hz `[dedução]` |
| PSG (relógio interno) | cerca de 223.722 Hz | cerca de 221.681 Hz | (MCLK/15)/16 | [GPGX psg.c L46-L47](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/sound/psg.c#L46-L47) (acesso 2026-10-12); Hz `[dedução]` |

- A frequência do Z80 calculada (3.579.545 Hz NTSC, 3.546.893 Hz PAL arredondado) coincide com os relógios típicos de PSG listados pela SMS Power [SN76489](https://www.smspower.org/Development/SN76489) (acesso 2026-10-12) `[data da fonte desconhecida]`. A pequena diferença no PAL (3.546.895 vs 3.546.893) vem do arredondamento do MCLK `[dedução]`.
- Copetti resume os relógios como cerca de 7,6 MHz (68000), 3,5 MHz (Z80) e cerca de 13 MHz (VDP), e a amostragem do YM2612 em cerca de 53 kHz [Copetti](https://www.copetti.org/writings/consoles/mega-drive-genesis/) (acesso 2026-10-12) `[terceiros]`.

### Fontes primárias (seção 1)

Código do Genesis Plus GX (arquivos acima), [BlastEm systems.cfg](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/systems.cfg#L1-L88), [SMS Power SN76489](https://www.smspower.org/Development/SN76489) (acesso 2026-10-12).

### Impacto por caminho (seção 1)

- **B (port de engine):** a engine portada não roda em ciclos; só herda a taxa de quadro e a de amostragem. Fácil.
- **C (reimplementação):** precisa escolher taxa de lógica (59,92 Hz vs 60 Hz da tela) e taxa de áudio; o relógio mestre vira só referência de ritmo. Médio.
- **D (decompilação):** o C decompilado continua contando ciclos implicitamente em alguns pontos (laços de espera, timers do YM2612); cada ponto desses precisa ser reescrito para depender de eventos (fim de quadro, interrupção) em vez de ciclos `[dedução]`. Difícil.

## 2. CPU 68000

### 2.1 Modelo de programação

- Oito registradores de dados (D0 a D7) e oito de endereço (A0 a A7); A7 é o ponteiro de pilha de hardware, que no modo usuário é o USP [Motorola, M68000 Family Programmer's Reference Manual, seção 1.1, p. 1-2](https://www.nxp.com/docs/en/reference-manual/M68000PRM.pdf) (acesso 2026-10-12) `[fonte antiga: 1992]`.
- Contador de programa (PC) e registrador de status (SR); o byte baixo do SR é o CCR, único acessível no modo usuário; no SR completo os bits I2, I1 e I0 definem a máscara de interrupção [M68000PRM, seções 1.1.4 e 1.3.2](https://www.nxp.com/docs/en/reference-manual/M68000PRM.pdf) (acesso 2026-10-12) `[fonte antiga: 1992]`.
- Barramento: o manual menciona o "MC68000 bus" como barramento de dados de 16 bits [M68000PRM](https://www.nxp.com/docs/en/reference-manual/M68000PRM.pdf) (acesso 2026-10-12) `[fonte antiga: 1992]`; o espaço de endereçamento é de 24 bits (16 MB) [Copetti](https://www.copetti.org/writings/consoles/mega-drive-genesis/) (acesso 2026-10-12) `[terceiros]`. O cartucho pode ter até 4 MB sem mapeador [Copetti](https://www.copetti.org/writings/consoles/mega-drive-genesis/) (acesso 2026-10-12) `[terceiros]`.

### 2.2 Exceções e interrupções usadas no Mega Drive

- Tabela de vetores do 68000: vetor 3 (offset $00C) é erro de endereço; vetores 25 a 31 (offsets $064 a $07C) são os autovetores dos níveis 1 a 7 [M68000PRM, Tabela B-1, p. B-2](https://www.nxp.com/docs/en/reference-manual/M68000PRM.pdf) (acesso 2026-10-12) `[fonte antiga: 1992]`.
- No Mega Drive, o V-INT (interrupção vertical, início do VBlank) entra no nível 6 [GPGX system.c L505](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/system.c#L505) (acesso 2026-10-12); o H-INT (interrupção de linha) no nível 4 [GPGX system.c L477](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/system.c#L477) (acesso 2026-10-12); a interrupção externa (pino TH da porta de controle, usada por pistolas de luz) no nível 2 quando habilitada no registrador 11 do VDP [GPGX lightgun.c L132-L135](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/input_hw/lightgun.c#L132-L135) (acesso 2026-10-12).
- Combinando as duas fontes: V-INT usa o vetor 30 ($078), H-INT o vetor 28 ($070), externa o vetor 26 ($068) `[dedução]`.

### 2.3 Peculiaridades conhecidas no Mega Drive

- **Erro de endereço:** acesso de word ou longword em endereço ímpar gera exceção de erro de endereço; muitos emuladores antigos não implementam isso [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12). O Genesis Plus GX emula parcialmente (não empilha o quadro de exceção completo) [GPGX m68kcpu.h L25-L26](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/m68k/m68kcpu.h#L25-L26) (acesso 2026-10-12).
- **TAS:** pelo manual, testa o byte e liga o bit 7 usando um ciclo indivisível de leitura-modificação-escrita [M68000PRM, instrução TAS, p. 4-186](https://www.nxp.com/docs/en/reference-manual/M68000PRM.pdf) (acesso 2026-10-12) `[fonte antiga: 1992]`. No Mega Drive, na maioria dos consoles a escrita de volta não acontece; no Model 3 VA2 acontece [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12). O BlastEm marca "tas broken" em todas as revisões exceto md3va2 [BlastEm systems.cfg L6-L72](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/systems.cfg#L6-L72) (acesso 2026-10-12).
- **Refresh:** algo no barramento rouba 2 de cada 128 ciclos do 68000, então uma linha tem na prática cerca de 480 ciclos do 68000 em vez dos 488 e 4/7 teóricos [Kabuto, Hardware notes v1.5](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12) `[fonte antiga: 2018-05]`. O Genesis Plus GX declara emular esses atrasos de refresh de forma "básica" [GPGX m68k.h L33](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/m68k/m68k.h#L33) (acesso 2026-10-12).
- **Prefetch e tempo de instrução:** o core 68000 do Genesis Plus GX registra correções de tempo de MULU/MULS/DIVU/DIVS e diz que o prefetch "ainda não é totalmente preciso" [GPGX m68k.h L35-L44](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/m68k/m68k.h#L35-L44) (acesso 2026-10-12).
- **RAM não inicializada:** no hardware real a RAM liga com conteúdo imprevisível; flashcarts e muitos emuladores zeram a RAM, o que esconde bugs [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12).
- **Atrasos obrigatórios:** depois de resetar Z80 e YM2612 é preciso esperar pelo menos 192 ciclos do 68000 [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12).

### Fontes primárias (seção 2)

[Motorola M68000 Family Programmer's Reference Manual (NXP)](https://www.nxp.com/docs/en/reference-manual/M68000PRM.pdf), Genesis Plus GX (arquivos acima), [plutiedev Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12).

### Impacto por caminho (seção 2)

- **B:** irrelevante; a engine não executa 68000. Fácil.
- **C:** só importa o comportamento observável (ordem V-INT/H-INT, o que roda por quadro); o 68000 é a linguagem em que a especificação (a disassembly) está escrita. Médio.
- **D:** é o caminho mais exposto: o C decompilado precisa preservar a semântica de flags (CCR), aritmética de 8/16/32 bits com estouro, modos de endereçamento, pilha e o efeito de instruções como TAS; erro de endereço e prefetch não importam para código que já roda certo no console `[dedução]`. Difícil.

## 3. CPU Z80

### 3.1 O chip

- Registradores: conjunto principal e conjunto alternativo, dois registradores de índice (IX e IY), PC e SP de 16 bits; barramento de endereço de 16 bits (A15 a A0) [Zilog, Z80 CPU User Manual UM008011-0816](https://www.zilog.com/docs/z80/um0080.pdf) (acesso 2026-10-12) `[fonte antiga: 2016-08]`.
- Interrupções: a NMI reinicia em 0066h; no modo de interrupção 1 a CPU executa um restart em 0038h [Zilog UM008011-0816, "Interrupt Response", Mode 1](https://www.zilog.com/docs/z80/um0080.pdf) (acesso 2026-10-12) `[fonte antiga: 2016-08]`.
- BUSREQ tem prioridade maior que a NMI e é reconhecido ao fim do ciclo de máquina corrente, liberando os barramentos (alta impedância) para outro dispositivo; WAIT estende ciclos [Zilog UM008011-0816, descrição dos pinos](https://www.zilog.com/docs/z80/um0080.pdf) (acesso 2026-10-12) `[fonte antiga: 2016-08]`.

### 3.2 Papel no Mega Drive

- É dedicado principalmente ao controle de som; tem 8 KB de RAM e enxerga os dois chips de som e uma janela de 32 KB do espaço do 68000; na prática só a ROM do cartucho é acessada com confiabilidade por essa janela [Copetti](https://www.copetti.org/writings/consoles/mega-drive-genesis/) (acesso 2026-10-12) `[terceiros]`.
- O V-INT também dispara a interrupção do Z80 [GPGX system.c L509](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/system.c#L509) (acesso 2026-10-12).
- Controle pelo 68000: escrever $100 em $A11100 pede o barramento do Z80 e $000 devolve; $A11200 controla o reset ($000 segura em reset, $100 solta). A RAM do Z80 só aceita acessos de byte. Depois de pedir o barramento, o 68000 deve esperar a leitura de $A11100 confirmar que o Z80 soltou [plutiedev, Using the Z80](https://plutiedev.com/using-the-z80) (acesso 2026-10-12).
- O YM2612 fica no barramento do Z80; para o 68000 escrever nele, o Z80 precisa estar pausado [plutiedev, Using the Z80](https://plutiedev.com/using-the-z80) (acesso 2026-10-12).

### 3.3 Mapa de memória do Z80

| Faixa (Z80) | Conteúdo | Fonte |
|---|---|---|
| $0000-$1FFF | RAM de 8 KB (espelhada até $3FFF) | [GPGX memz80.c L119](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/memz80.c#L119) (acesso 2026-10-12) |
| $4000-$5FFF | YM2612 | [GPGX memz80.c L125](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/memz80.c#L125) (acesso 2026-10-12) |
| $6000-$60FF | registrador de banco (escrita) | [GPGX memz80.c L181](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/memz80.c#L181) (acesso 2026-10-12) |
| $7F00-$7FFF | VDP (inclui PSG em $7F11) | [GPGX memz80.c L187](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/memz80.c#L187) (acesso 2026-10-12); PSG em [plutiedev, PSG](https://plutiedev.com/psg) (acesso 2026-10-12) |
| $8000-$FFFF | janela de 32 KB para o espaço do 68000 (banco) | [GPGX memz80.c L143](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/memz80.c#L143) (acesso 2026-10-12) |

- Registrador de banco: cada escrita empurra 1 bit para formar os bits altos do endereço do 68000 (A15 a A23), ou seja, 9 escritas seriais escolhem a janela de 32 KB [GPGX genesis.c L561-L564](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/genesis.c#L561-L564) (acesso 2026-10-12); a contagem de 9 bits é `[dedução]` a partir da máscara do código.

### 3.4 Contenção de barramento

- Atraso médio quando o Z80 acessa o barramento do 68000: cerca de 3,3 ciclos do Z80; o 68000 sofre cerca de 11 ciclos de atraso em média; leituras de ROM pelo Z80 atrasam de 2 a 5 ciclos [Kabuto](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12) `[fonte antiga: 2018-05]`. O Genesis Plus GX aproxima com 3 x 15 ciclos mestre por acesso [GPGX memz80.c L111-L112](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/memz80.c#L111-L112) (acesso 2026-10-12) e faz o Z80 esperar o fim de um DMA do VDP que esteja usando o barramento do 68000 [GPGX memz80.c L97-L100](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/memz80.c#L97-L100) (acesso 2026-10-12).
- Escrever no PSG segura o WAIT do Z80 por 32 ciclos [GPGX memz80.c L747-L748](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/memz80.c#L747-L748) (acesso 2026-10-12).
- Se um DMA começa enquanto o Z80 acessa o barramento do 68000, o DMA pode copiar lixo; parar o Z80 durante o DMA evita isso, mas pode deixar ruidosa a reprodução de PCM [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12). O mesmo cuidado aparece em [plutiedev, DMA transfers](https://plutiedev.com/dma-transfer) (acesso 2026-10-12).
- Acesso do Z80 ao barramento enquanto o 68000 lê portas de I/O pode encurtar o ciclo do Z80 e gerar leitura inválida [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12).

### Fontes primárias (seção 3)

[Zilog Z80 CPU User Manual](https://www.zilog.com/docs/z80/um0080.pdf), Genesis Plus GX `memz80.c` e `genesis.c`, [plutiedev Using the Z80](https://plutiedev.com/using-the-z80) (acesso 2026-10-12).

### Impacto por caminho (seção 3)

- **B:** a engine provavelmente substitui o driver de som do Z80 por outro mecanismo; o que importa é a fidelidade da música, não o Z80. Médio (depende da engine).
- **C:** decisão grande: reimplementar o driver de som como código próprio (lendo os dados de música da ROM do usuário e alimentando uma síntese FM/PSG) ou rodar o programa do Z80 original. A segunda opção é emular uma CPU e fica perto do que o Adendo 2 descarta; precisa de decisão explícita do Rodolfo `[dedução]`. Médio a difícil.
- **D:** o driver de som roda em outra CPU (Z80); decompilar também o Z80 para C ou reescrever o driver como código próprio. Manter um Z80 emulado ao lado do C decompilado cairia na restrição do BRIEF sobre camada de hardware emulada `[dedução]`. Difícil.

## 4. Mapa de memória do 68000

| Faixa | Conteúdo | Fonte |
|---|---|---|
| $000000-$3FFFFF | Cartucho (ROM, e SRAM quando mapeada) | [plutiedev, Memory map](https://plutiedev.com/memory-map); [Wikibooks, 68K Memory map](https://en.wikibooks.org/wiki/Genesis_Programming/68K_Memory_map/) (acesso 2026-10-12) `[fonte antiga: 2021-11]` |
| $400000-$7FFFFF | Slot de expansão (Mega CD) | [plutiedev, Memory map](https://plutiedev.com/memory-map) (acesso 2026-10-12) |
| $800000-$9FFFFF | Reservado (32X) | [Wikibooks](https://en.wikibooks.org/wiki/Genesis_Programming/68K_Memory_map/) (acesso 2026-10-12) `[fonte antiga: 2021-11]` |
| $A00000-$A0FFFF | Espaço do Z80 (RAM do Z80 em $A00000, YM2612 em $A04000-$A04003) | [plutiedev, Memory map](https://plutiedev.com/memory-map); [plutiedev, YM2612 registers](https://plutiedev.com/ym2612-registers) (acesso 2026-10-12) |
| $A10000-$A10001 | Registrador de versão (somente leitura) | [Wikibooks](https://en.wikibooks.org/wiki/Genesis_Programming/68K_Memory_map/) (acesso 2026-10-12) `[fonte antiga: 2021-11]` |
| $A10002-$A1001F | Portas de controle (dados, controle, serial) | [plutiedev, I/O ports](https://plutiedev.com/io-ports) (acesso 2026-10-12) |
| $A11000 | Registrador de modo de memória | [Wikibooks](https://en.wikibooks.org/wiki/Genesis_Programming/68K_Memory_map/) (acesso 2026-10-12) `[fonte antiga: 2021-11]` |
| $A11100 | Pedido de barramento do Z80 | [plutiedev, Using the Z80](https://plutiedev.com/using-the-z80) (acesso 2026-10-12) |
| $A11200 | Reset do Z80 | [plutiedev, Using the Z80](https://plutiedev.com/using-the-z80) (acesso 2026-10-12) |
| $A12000-$A120FF | Extra do slot de expansão (Mega CD) | [plutiedev, Memory map](https://plutiedev.com/memory-map) (acesso 2026-10-12) |
| $A13000-$A130FF | Extra do cartucho (sinal /TIME); $A130F0-$A130FF é o "Sega mapper" | [plutiedev, $A130xx usage](https://plutiedev.com/a130xx-usage) (acesso 2026-10-12) |
| $A14000-$A14003 | Registrador do TMSS | [Wikibooks](https://en.wikibooks.org/wiki/Genesis_Programming/68K_Memory_map/) (acesso 2026-10-12) `[fonte antiga: 2021-11]` |
| $C00000-$C00003 | Porta de dados do VDP (com espelho) | [plutiedev, Memory map](https://plutiedev.com/memory-map) (acesso 2026-10-12) |
| $C00004-$C00007 | Porta de controle do VDP (com espelho) | idem |
| $C00008-$C0000F | Contador HV | idem |
| $C00011 | PSG (acesso por byte) | idem |
| $C00018 / $C0001C | Portas de depuração do VDP | idem |
| $E00000-$FFFFFF | RAM de trabalho de 64 KB; o uso convencional é $FF0000-$FFFFFF | [plutiedev, Memory map](https://plutiedev.com/memory-map); [Wikibooks](https://en.wikibooks.org/wiki/Genesis_Programming/68K_Memory_map/) (acesso 2026-10-12); espelhamento `[dedução]` |

- As portas do VDP se espelham a cada $40 até $DFFFFF; acessar $C00020-$C0003F trava o sistema [plutiedev, Memory map](https://plutiedev.com/memory-map) (acesso 2026-10-12).
- Os 64 KB de RAM do 68000 e a ROM de boot do TMSS (2 KB espelhados em 64 KB) aparecem como blocos separados no Genesis Plus GX [GPGX genesis.c L49-L50](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/genesis.c#L49-L50) (acesso 2026-10-12).
- Com Mega CD conectado, a parte baixa do mapa muda (BIOS do Mega CD em $000000, Word RAM em $200000) [Wikibooks](https://en.wikibooks.org/wiki/Genesis_Programming/68K_Memory_map/) (acesso 2026-10-12) `[fonte antiga: 2021-11]`. Não se aplica ao Sonic 3 em cartucho `[dedução]`.

### Fontes primárias (seção 4)

[plutiedev Memory map](https://plutiedev.com/memory-map), [Wikibooks 68K Memory map](https://en.wikibooks.org/wiki/Genesis_Programming/68K_Memory_map/), Genesis Plus GX `memz80.c`, `mem68k.c` e `genesis.c` (acesso 2026-10-12).

### Impacto por caminho (seção 4)

- **B:** a engine tem seu próprio modelo de memória; o mapa só importa para extrair dados da ROM do usuário. Fácil.
- **C:** a disassembly do jogo usa estes endereços (RAM em $FF0000, portas do VDP); entender o mapa é pré-requisito para ler a disassembly e para o "lockstep de RAM" (comparar a RAM de trabalho da engine nova com a de um emulador de referência, quadro a quadro, só como teste) `[dedução]`. Médio.
- **D:** o C decompilado escreve nestes endereços; cada acesso às portas do VDP, do Z80 e de I/O precisa virar chamada a uma API própria do jogo (renderizador, som, entrada), e não a um VDP emulado `[dedução]`. Difícil.

## 5. VDP (315-5313 / YM7101)

### 5.1 Memórias e formatos

- VRAM de 64 KB, CRAM de 64 entradas de 9 bits, VSRAM de 40 entradas de 11 bits [GPGX vdp_ctrl.c L68-L70](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L68-L70) (acesso 2026-10-12). O BlastEm usa VSRAM mínima de 40 e máxima de 64 [BlastEm vdp.h L21-L23](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/vdp.h#L21-L23) (acesso 2026-10-12): a VSRAM tem 40 palavras na maioria das revisões e 64 a partir do Model 2 VA4 [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12).
- Tile: imagem 8x8 com até 15 cores mais transparente, 4 bits por pixel, 32 bytes por tile [plutiedev, Tiles and palettes](https://plutiedev.com/tiles-and-palettes) (acesso 2026-10-12).
- Paletas: até 4 na tela, 16 cores cada; a cor 0 é transparente (exceto como cor de fundo); formato BGR com valores pares por canal [plutiedev, Tiles and palettes](https://plutiedev.com/tiles-and-palettes) (acesso 2026-10-12). Isso dá 3 bits por canal, 9 bits por cor e 512 cores possíveis [Copetti](https://www.copetti.org/writings/consoles/mega-drive-genesis/) (acesso 2026-10-12) `[terceiros]`; a máscara de bits de CRAM do BlastEm (0xEEE) é coerente com isso [BlastEm vdp.h L37](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/vdp.h#L37) (acesso 2026-10-12) `[dedução]`.
- Rampa de cor não linear: medições mostram que os 8 níveis normais por canal são "mais achatados no meio que nos extremos" (nem linear nem logarítmica), com tabela de valores normal, sombra e realce [plutiedev, VDP color ramp](https://plutiedev.com/vdp-color-ramp) (acesso 2026-10-12). Isso importa para reproduzir as cores certas no navegador `[dedução]`.
- Entrada de tilemap (16 bits): prioridade (bit 15), paleta (bits 14-13), espelhamento vertical (12) e horizontal (11), número do tile (bits 10-0, até 2048 tiles) [plutiedev, Tile ID](https://plutiedev.com/tile-id) (acesso 2026-10-12).

### 5.2 Planos, resolução e rolagem

- Dois planos rolantes, A e B, do mesmo tamanho; tamanhos permitidos em tiles: 32x32, 64x32, 128x32, 32x64, 64x64, 32x128; outros tamanhos não funcionam como esperado [plutiedev, VDP registers](https://plutiedev.com/vdp-registers) (acesso 2026-10-12).
- Plano window: parte do plano A que não rola, com tilemap próprio, posicionada pelos registradores $91 (corte em X, passos de 16 px) e $92 (corte em Y, passos de 8 px); para fins de prioridade é a mesma camada do plano A [plutiedev, VDP registers](https://plutiedev.com/vdp-registers); [plutiedev, Layer priority](https://plutiedev.com/layer-priority) (acesso 2026-10-12).
- Resoluções: H32 (256 px) ou H40 (320 px) de largura; V28 (224 linhas) ou V30 (240 linhas), sendo que V30 só funciona direito no PAL e no NTSC o bit deve ficar em 0 [plutiedev, Changing screen resolution](https://plutiedev.com/screen-resolution) (acesso 2026-10-12).
- Rolagem horizontal (registrador $8B): tela inteira, a cada 8 linhas (modo que repete), por tile (8 linhas) ou por linha; rolagem vertical: tela inteira ou a cada 2 tiles (coluna de 16 px) [plutiedev, VDP registers](https://plutiedev.com/vdp-registers) (acesso 2026-10-12). A tabela de rolagem horizontal fica na VRAM (registrador $8D) e a vertical na VSRAM [plutiedev, VDP registers](https://plutiedev.com/vdp-registers) (acesso 2026-10-12).
- Na rolagem vertical por coluna, a coluna "-1" (parcialmente visível) mostra lixo em hardware antigo e cópia da coluna 0 em hardware mais novo [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12).
- Ordem das camadas (frente para trás): sprites de alta prioridade, plano A alta, plano B alta, sprites de baixa prioridade, plano A baixa, plano B baixa, cor de fundo; entre sprites, quem vem antes na tabela fica na frente [plutiedev, Layer priority](https://plutiedev.com/layer-priority) (acesso 2026-10-12).

### 5.3 Sprites

- Tabela de atributos de sprites (SAT) com 80 entradas em H40 e 64 em H32, 8 bytes por entrada (Y, tamanho, link, tile e flags, X) [plutiedev, Sprite table](https://plutiedev.com/sprite-table) (acesso 2026-10-12).
- Tamanho de 1 a 4 tiles em cada eixo, qualquer combinação; coordenadas com origem em -128, então soma-se 128 à posição na tela; a lista é ligada a partir do sprite 0 e link 0 encerra a lista [plutiedev, Sprite table](https://plutiedev.com/sprite-table) (acesso 2026-10-12).
- Limites por linha e por quadro: 20 sprites por linha em H40 e 16 em H32; 80 por quadro em H40 e 64 em H32 [BlastEm vdp.h L31-L34](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/vdp.h#L31-L34) (acesso 2026-10-12). Limite de pixels de sprite por linha: 320 em H40 e 256 em H32 [GPGX vdp_ctrl.c L1701](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L1701) (acesso 2026-10-12) (o valor é 256 mais 64 quando o bit de H40 está ligado `[dedução]`).
- Mecanismo por trás dos limites, segundo Kabuto: fase 1 varre até 80 (64) sprites e guarda os primeiros 20 visíveis na linha; fase 2 busca os dados desses 20 uma linha antes; fase 3 desenha até 40 tiles de sprite num buffer de linha de 320 pixels durante o intervalo horizontal; fase 4 compõe o buffer com os planos [Kabuto](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12) `[fonte antiga: 2018-05]`.
- Mascaramento: um sprite com X = 0 (posição de tela -128) esconde os sprites seguintes naquela linha, mas só se já houver na linha algum sprite com X diferente de 0; se o limite de pixels foi atingido, o mascaramento vale na linha seguinte [GPGX vdp_render.c L3826-L3920](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_render.c#L3826-L3920) (acesso 2026-10-12).
- O registrador de status sinaliza colisão de sprites (bit 5) e excesso de sprites por linha (bit 6) [GPGX vdp_ctrl.c L1219-L1232](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L1219-L1232) (acesso 2026-10-12).

### 5.4 Shadow/highlight e interlace

- Shadow/highlight (bit S/TE do registrador $8C): sprites com a cor 14 da paleta 3 clareiam o pixel de baixo e a cor 15 da paleta 3 escurece, e o próprio sprite fica transparente; fora isso, um pixel é escurecido se nenhuma camada tiver prioridade alta; escurecer não acumula (50% no máximo) e clarear mais escurecer volta ao normal [plutiedev, Shadow/highlight](https://plutiedev.com/shadow-highlight) (acesso 2026-10-12).
- Interlace (bits LSM do $8C): modo 1 entrelaça sem ganhar resolução; modo 2 dobra a resolução vertical (448 ou 480 linhas) com tiles 8x16; um quadro completo leva dois V-INTs e o H-INT continua em baixa resolução [plutiedev, VDP registers](https://plutiedev.com/vdp-registers); [plutiedev, Changing screen resolution](https://plutiedev.com/screen-resolution) (acesso 2026-10-12).

### 5.5 Registradores principais

Resumo de [plutiedev, VDP registers](https://plutiedev.com/vdp-registers) (acesso 2026-10-12):

| Registrador | Função |
|---|---|
| $80 | Modo 1: habilita H-INT (IE1), apaga a coluna de 8 px da esquerda, congela o contador HV |
| $81 | Modo 2: liga a tela, habilita V-INT (IE0), habilita DMA, escolhe V28/V30 |
| $82, $83, $84 | Endereços dos tilemaps do plano A, window e plano B |
| $85 | Endereço da tabela de sprites |
| $87 | Cor de fundo (paleta e índice) |
| $8A | Intervalo de linhas entre H-INTs |
| $8B | Interrupção externa e modos de rolagem |
| $8C | H32/H40, shadow/highlight, interlace |
| $8D | Endereço da tabela de rolagem horizontal |
| $8F | Auto-incremento do endereço |
| $90 | Tamanho dos planos |
| $91, $92 | Posição do window |
| $93 a $97 | Comprimento e origem do DMA, e tipo de DMA |

- Bits do registrador de status: 0 = PAL, 1 = DMA em andamento, 2 = em HBlank, 3 = em VBlank, 4 = campo par/ímpar (interlace), 5 = colisão de sprites, 6 = sprites demais na linha, 7 = V-INT ocorreu, 8 = FIFO cheia, 9 = FIFO vazia [GPGX vdp_ctrl.c L1219-L1232](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L1219-L1232) (acesso 2026-10-12).

### 5.6 Contador HV e H-INT

- O contador horizontal interno tem 9 bits e o externo 8 bits (bits 8 a 1 do interno); tabelas por modo com saltos (em H40 o externo vai de $00 a $B6 e salta para $E4-$FF; em H32 de $00 a $93 e salta para $E9-$FF) [SpritesMind, "hv counter details" (Nemesis, 2019-06)](https://gendev.spritesmind.net/forum/viewtopic.php?p=35660) (acesso 2026-10-12) `[terceiros]` `[fonte antiga: 2019-06]`; os mesmos intervalos de H aparecem em [Kabuto](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12) `[fonte antiga: 2018-05]`. A conversão dos valores internos para os saltos externos foi feita pela ferramenta de leitura `[dedução]`.
- Leituras "rasgadas" do contador (bits do valor antigo e do novo) acontecem raramente, cerca de 1 em 100 segundo Nemesis [SpritesMind p=35660](https://gendev.spritesmind.net/forum/viewtopic.php?p=35660) (acesso 2026-10-12) `[terceiros]` `[fonte antiga: 2019-06]`.
- H-INT: um contador recarregado com o valor do registrador $8A é decrementado a cada linha; quando chega a zero, dispara o H-INT (se habilitado) e recarrega [GPGX system.c L645-L658](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/system.c#L645-L658) (acesso 2026-10-12); ou seja, um H-INT a cada N+1 linhas `[dedução]`. O contador é recarregado em toda linha de VBlank [GPGX system.c L581](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/system.c#L581) (acesso 2026-10-12). H-INT começa desabilitado no power-on [GPGX vdp_ctrl.c L419](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L419) (acesso 2026-10-12).

### 5.7 DMA, FIFO e banda de acesso

- Tipos de DMA (bits DMD do $97): transferência do barramento do 68000 para VRAM, CRAM ou VSRAM; preenchimento de VRAM (fill); cópia VRAM para VRAM (copy). Origem em palavras, endereço de 23 bits [plutiedev, VDP registers](https://plutiedev.com/vdp-registers); [plutiedev, DMA transfers](https://plutiedev.com/dma-transfer) (acesso 2026-10-12).
- O 68000 fica congelado durante DMA que usa o barramento dele [GPGX vdp_ctrl.c L785](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L785) (acesso 2026-10-12).
- Banda por linha (bytes; para CRAM e VSRAM a unidade é palavra): 68000 para VDP = 16 (H32) e 18 (H40) na tela ativa, 166 e 204 no blank; fill = 15/17 e 165/203; copy = 8/9 e 83/102. "Blank" é o VBlank ou a tela desligada pelo registrador 1 [GPGX vdp_ctrl.c L637-L658](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L637-L658) (acesso 2026-10-12).
- Na prática, cerca de 7 KB podem ir para a VRAM por VBlank via DMA, ou metade disso pelo 68000 [Raster Scroll, VDP inner workings](https://rasterscroll.com/mdgraphics/vdp-inner-workings/) (acesso 2026-10-12) `[terceiros]`. Conta coerente: 38 linhas de VBlank no NTSC V28 x 204 bytes = 7.752 bytes em H40 `[dedução]`; no PAL V28 (89 linhas) passa de 18 KB `[dedução]`.
- Slots: o VDP faz 210 acessos por linha em H40 (171 em H32), um a cada 2 ciclos; na tela ativa em H40 sobram 18 slots externos por linha [Kabuto](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12) `[fonte antiga: 2018-05]`. Cada slot dura 16 ciclos mestre em H40 e 20 em H32 no BlastEm [BlastEm vdp.c L29-L30](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/vdp.c#L29-L30) (acesso 2026-10-12). O Genesis Plus GX tem tabelas com o instante de cada slot na linha [GPGX vdp_ctrl.c L171-L193](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L171-L193) (acesso 2026-10-12).
- FIFO de escrita com 4 entradas [GPGX vdp_ctrl.c L149](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L149); [BlastEm vdp.h L164](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/vdp.h#L164) (acesso 2026-10-12). O 68000 trava ao escrever com a FIFO cheia [Kabuto](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12) `[fonte antiga: 2018-05]`.
- Custo de DMA em ciclos do 68000 (além da instrução): rápido (VRAM em modo 128K, CRAM, VSRAM) cerca de palavras x 2,4 + 5,6; lento (VRAM 64K) o maior entre isso e palavras x 4,7 - 6 [Kabuto](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12) `[fonte antiga: 2018-05]`.
- Armadilhas: a origem do DMA não pode cruzar fronteira de 128 KB (volta ao início do bloco); comprimento 0 vale 65.536 [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12), o que o Genesis Plus GX reproduz [GPGX vdp_ctrl.c L860](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L860) (acesso 2026-10-12).
- Escrever na CRAM durante a tela ativa produz pontos espúrios ("CRAM dots"); o BlastEm emula isso desde 2017 com uma estimativa "aproximada" do slot em que a tela ativa começa [BlastEm, commit "CRAM contention artifact emulation"](https://www.retrodev.com/repos/blastem/raw-rev/8d8c71ebbbce) (acesso 2026-10-12) `[fonte antiga: 2017-01]`.

### Fontes primárias (seção 5)

[plutiedev VDP registers](https://plutiedev.com/vdp-registers), [Sprite table](https://plutiedev.com/sprite-table), [Tiles and palettes](https://plutiedev.com/tiles-and-palettes), Genesis Plus GX `vdp_ctrl.c` e `vdp_render.c`, BlastEm `vdp.h` e `vdp.c`, [Kabuto Hardware notes](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12).

### Impacto por caminho (seção 5)

- **B:** a engine renderiza do seu jeito; o risco é divergir em prioridade, shadow/highlight e efeitos por linha. Médio.
- **C:** o caminho natural é um renderizador próprio de planos e sprites: ou desenhar por linha a partir de tiles, tilemaps e paletas no formato original (o que permite usar os dados da ROM do usuário sem conversão), ou converter tudo para texturas na carga e desenhar com WebGL. Efeitos por linha (rolagem por linha, troca de paleta no H-INT) e regras de prioridade e shadow/highlight são a especificação a imitar; limites de sprite e mascaramento só se o jogo depende deles (ver perguntas). Médio a difícil.
- **D:** o C decompilado monta tabelas de sprites e tilemaps e dispara DMAs; essas escritas viram chamadas a um renderizador próprio (o mesmo do C), sem FIFO nem slots. A temporização do H-INT vira "efeito na linha N" `[dedução]`. Difícil.

## 6. Som

### 6.1 YM2612 (OPN2)

- Seis canais FM, quatro operadores por canal [Wikipedia, Yamaha YM2612](https://en.wikipedia.org/wiki/Yamaha_YM2612) (acesso 2026-10-12) `[terceiros]`; oito algoritmos (0 a 7) escolhidos no registrador $B0+ [plutiedev, YM2612 registers](https://plutiedev.com/ym2612-registers) (acesso 2026-10-12).
- Duas bancas de registradores: banco 0 em $A04000/1 (canais 1 a 3 e registradores globais) e banco 1 em $A04002/3 (canais 4 a 6) [plutiedev, YM2612 registers](https://plutiedev.com/ym2612-registers) (acesso 2026-10-12).
- Registradores globais: $22 LFO; $24/$25 Timer A (10 bits, período cerca de ($400 - TMRA) x 18,77 µs); $26 Timer B (cerca de ($100 - TMRB) x 300,34 µs); $27 modo do canal 3 (normal, especial, CSM) e controle dos timers; $28 key on/off; $2A dado do DAC e $2B liga o DAC no canal 6 [plutiedev, YM2612 registers](https://plutiedev.com/ym2612-registers) (acesso 2026-10-12).
- SSG-EG (registradores $90+): só funciona direito com attack rate 31 [plutiedev, YM2612 registers](https://plutiedev.com/ym2612-registers) (acesso 2026-10-12). Clones AtGames não implementam SSG-EG corretamente [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12).
- DAC: o canal 6 pode tocar PCM de 8 bits no lugar do FM; o chip tem DAC interno de 9 bits [Wikipedia, Yamaha YM2612](https://en.wikipedia.org/wiki/Yamaha_YM2612) (acesso 2026-10-12) `[terceiros]`.
- Taxa de amostragem nativa: cerca de 53.267 Hz no NTSC (MCLK/1008) `[dedução]` a partir de [GPGX sound.c L43-L44 e L320](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/sound/sound.c#L43-L44) (acesso 2026-10-12); Copetti cita "cerca de 53 kHz" [Copetti](https://www.copetti.org/writings/consoles/mega-drive-genesis/) (acesso 2026-10-12) `[terceiros]`.
- Flag de ocupado: depois de cada escrita o chip fica ocupado por 32 ciclos internos (no Genesis Plus GX, para YM2612 discreto ou integrado) [GPGX sound.c L120-L123](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/sound/sound.c#L120-L123) (acesso 2026-10-12). O status só pode ser lido em $A04000 (ou $4000 pelo Z80) no YM2612 discreto e o comportamento muda entre chips discretos e integrados (Hellfire toca mais devagar em revisões novas, Earthworm Jim tem tempo errado nas antigas) [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12).

### 6.2 YM2612 vs YM3438 e o "ladder effect"

- O YM2612 tem um erro de projeto na tensão de saída que introduz distorção de cruzamento em volumes baixos ("low volume distortion", conhecida como "ladder effect"), exagerando a quantização em trechos baixos e fades; o YM3438 (versão CMOS) tem DAC melhorado que reduz muito essa distorção [Wikipedia, Yamaha YM2612](https://en.wikipedia.org/wiki/Yamaha_YM2612) (acesso 2026-10-12) `[terceiros]`.
- ASICs com núcleo YM3438 aparecem na revisão final do Model 1 e na maioria das revisões do Model 2 [Wikipedia](https://en.wikipedia.org/wiki/Yamaha_YM2612) (acesso 2026-10-12) `[terceiros]`. O Nuked-OPN2 tem um modo YM2612 indicado para "MD1, MD2 VA2" e um modo de leitura de status em qualquer porta para "TeraDrive, MD1 VA7, MD2" [Nuked-OPN2 ym3438.h L36-L40](https://github.com/nukeykt/Nuked-OPN2/blob/335747d78cb0abbc3b55b004e62dad9763140115/ym3438.h#L36-L40) (acesso 2026-10-12) `[fonte antiga: 2023-08]`.
- O Genesis Plus GX emula o "ladder effect" do YM2612 discreto e oferece três tipos de chip (discreto, integrado, "enhanced"); várias correções vieram de testes do Nemesis em hardware [GPGX ym2612.c L14-L29](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/sound/ym2612.c#L14-L29) (acesso 2026-10-12).
- O Nuked-OPN2 é um emulador do YM3438 feito a partir de fotos do die, descrito como "cycle-accurate", com SSG-EG e CSM [Nuked-OPN2 README](https://github.com/nukeykt/Nuked-OPN2) (acesso 2026-10-12); o próprio código marca a emulação do DAC do YM2612 como "not verified" [Nuked-OPN2 ym3438.c L985-L988](https://github.com/nukeykt/Nuked-OPN2/blob/335747d78cb0abbc3b55b004e62dad9763140115/ym3438.c#L985-L988) (acesso 2026-10-12) `[fonte antiga: 2023-08]`.

### 6.3 PSG (compatível com SN76489, dentro do VDP)

- Três canais de tom e um de ruído; registradores de tom de 10 bits; frequência = relógio / (32 x N); atenuação em passos de 2 dB (15 = mudo); nas variantes da Sega o ruído usa LFSR de 16 bits com taps nos bits 0 e 3 [SMS Power, SN76489](https://www.smspower.org/Development/SN76489) (acesso 2026-10-12) `[data da fonte desconhecida]`.
- Porta: $C00011 pelo 68000 e $7F11 pelo Z80; ruído periódico ou branco com três taxas fixas ou a frequência do canal de tom 2 [plutiedev, PSG](https://plutiedev.com/psg) (acesso 2026-10-12).
- O PSG faz parte do VDP, então é afetado pelos cuidados com DMA [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12).

### 6.4 Mixagem, filtros e diferenças por modelo

- Saída estéreo: Model 1 é estéreo pelo fone de ouvido e mono pelo AV; Model 2 estéreo pelo AV; Model 3 mono pelo AV [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12).
- O BlastEm aplica por padrão um filtro passa-baixa com corte em 3390 Hz [BlastEm default.cfg L370](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/default.cfg#L370) (acesso 2026-10-12). O valor real do filtro de cada revisão não foi confirmado em fonte primária nesta sessão (ver perguntas).
- Perfis de revisão no BlastEm [systems.cfg L1-L88](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/systems.cfg#L1-L88) (acesso 2026-10-12):

| Perfil | FM | TMSS | TAS | VSRAM |
|---|---|---|---|---|
| md1va0, md1va3 | YM2612 discreto | não | quebrado | 40 |
| md1va6 | YM2612 discreto | sim | quebrado | 40 |
| md2va1 | integrado (3834) | sim | quebrado | 40 |
| md2va2 | YM2612 discreto | sim | quebrado | 40 |
| md3va1 | integrado (3834) | sim | quebrado | 64 |
| md3va2 | integrado (3834) | sim | funciona | 64 |

Observação: o BlastEm escreve "3834" para o chip integrado; presumo que se refira ao YM3438 `[dedução]`.

### Fontes primárias (seção 6)

[plutiedev YM2612 registers](https://plutiedev.com/ym2612-registers), [plutiedev PSG](https://plutiedev.com/psg), [SMS Power SN76489](https://www.smspower.org/Development/SN76489), [Nuked-OPN2](https://github.com/nukeykt/Nuked-OPN2), Genesis Plus GX `sound.c`, `ym2612.c` e `psg.c`, BlastEm `systems.cfg` e `default.cfg` (acesso 2026-10-12).

### Impacto por caminho (seção 6)

- **B:** depende de como a engine toca música (alguns projetos trocam a trilha por arquivos de áudio); fidelidade ao YM2612 pode cair. Médio.
- **C:** precisa de uma síntese FM de 4 operadores e de um gerador PSG. Uma biblioteca de síntese (ex.: Nuked-OPN2, LGPL-2.1, ou o OPN2 do MAME usado pelo Genesis Plus GX) é um sintetizador, não um emulador do console, mas usá-la é decisão a registrar; escrever a síntese do zero é viável com a especificação acima e exige comparação de áudio com uma referência `[dedução]`. O driver de música (que lê os dados da ROM e programa o chip) precisa ser reescrito (ver seção 3). A saída de cerca de 53 kHz precisa ser reamostrada para 48 kHz ou 44,1 kHz no navegador. Médio a difícil.
- **D:** igual ao C para a síntese; o driver de som do Z80 precisa ser decompilado ou reescrito, porque manter um Z80 emulado contraria o BRIEF `[dedução]`. Difícil.

## 7. Timing de quadro

| Grandeza | NTSC | PAL | Fonte |
|---|---|---|---|
| Ciclos mestre por linha | 3420 | 3420 | [GPGX system.h L65-L66](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/system.h#L65-L66); [BlastEm vdp.h L55](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/vdp.h#L55) (acesso 2026-10-12) |
| Linhas por quadro | 262 | 313 | [GPGX system.c L108-L110](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/system.c#L108-L110) (acesso 2026-10-12) |
| Quadros por segundo | 59,92 (59,9227) | 49,70 (49,7015) | [GPGX system.c L108-L110](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/system.c#L108-L110) (acesso 2026-10-12); quatro casas `[dedução]` |
| Duração de uma linha | 63,695 µs | 64,282 µs | `[dedução]` |
| Duração de um quadro | 16,688 ms | 20,120 ms | `[dedução]` |
| Ciclos do 68000 por linha / quadro | 488,57 / cerca de 128.006 | 488,57 / cerca de 152.923 | `[dedução]`; efetivo perto de 480 por linha por causa do refresh [Kabuto](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12) `[fonte antiga: 2018-05]` |
| Ciclos do Z80 por linha / quadro | 228 / 59.736 | 228 / 71.364 | `[dedução]` |
| Linhas visíveis (V28) | 224 | 224 | [plutiedev, Changing screen resolution](https://plutiedev.com/screen-resolution) (acesso 2026-10-12) |
| Linhas de VBlank (V28) | 38 | 89 | `[dedução]` (262-224 e 313-224) |

- Composição do quadro segundo Kabuto: NTSC = 11 de borda + 224 de imagem + 8 de borda + 9 de sincronismo + 10 de blank = 262; PAL = 38 + 224 + 32 + 9 + 10 = 313; o modo de 30 linhas acrescenta 8 linhas a cada borda [Kabuto](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12) `[fonte antiga: 2018-05]`.
- Linha: 3420 ciclos mestre nos dois modos horizontais; em H32 o relógio de pixel é MCLK/10, em H40 vem do sinal EDCLK que fica mais lento durante o sincronismo horizontal; sem esse alongamento a linha H40 teria 3360 ciclos [SpritesMind, "Megadrive video timings"](https://gendev.spritesmind.net/forum/viewtopic.php?p=19177) (acesso 2026-10-12) `[terceiros]` `[fonte antiga: 2013-03]`; a mesma tabela de 3420/3360/2736 ciclos por linha conforme o modo aparece em [Kabuto](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12) `[fonte antiga: 2018-05]`. Isso dá 342 pixels por linha em H32 e 420 em H40 contando bordas e blank `[dedução]`.
- V-INT: dispara no início do VBlank, depois de um pequeno atraso em relação à flag de VBlank (770 ciclos mestre em H32 e 788 em H40 no Genesis Plus GX) [GPGX vdp_ctrl.c L56-L58](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L56-L58); [GPGX system.c L491-L509](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/system.c#L491-L509) (acesso 2026-10-12). O VBlank começa na transição do contador V de $DF para $E0 (V28) ou de $EF para $F0 (V30) [Kabuto](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12) `[fonte antiga: 2018-05]`.
- H-INT: ver seção 5.6.
- Os valores de início e fim do HBlank ainda divergem entre pesquisadores: o BlastEm usa valores próprios de teste e anota que Nemesis indicou outros (por exemplo, início do HBlank em H32 "muito diferente" do resultado do teste) [BlastEm vdp.c L36-L39](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/vdp.c#L36-L39) (acesso 2026-10-12).

### Fontes primárias (seção 7)

Genesis Plus GX `system.h`, `system.c` e `vdp_ctrl.c`, BlastEm `vdp.h` e `vdp.c`, [Kabuto Hardware notes](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12).

### Impacto por caminho (seção 7)

- **B:** a engine provavelmente roda a 60 Hz fixos; pequenas diferenças de velocidade em relação ao original são aceitáveis ou não, decisão de produto. Fácil.
- **C:** a lógica do jogo é por quadro (a física do Sonic é definida por quadro), então basta rodar a lógica a 59,92 Hz ou 60 Hz; a taxa de 59,92 Hz não casa com monitores de 60, 120 ou 144 Hz, o que exige escolher entre dirigir pelo áudio ou pelo vídeo (ver `web-platform.md`). Efeitos por linha exigem renderização por linha ou equivalente em shader `[dedução]`. Médio.
- **D:** o C decompilado espera que o V-INT aconteça uma vez por quadro e que o H-INT aconteça em linhas definidas; isso vira um laço de quadro próprio que chama o tratador de V-INT e um renderizador que aplica o efeito do H-INT na linha certa, sem contar ciclos `[dedução]`. Difícil.

## 8. I/O e cartucho

### 8.1 Registrador de versão (região)

- O Genesis Plus GX monta o valor de $A10001 a partir de um código de região: $00 Japão NTSC, $40 Japão PAL, $80 EUA, $C0 Europa [GPGX io_ctrl.h L48-L51](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/io_ctrl.h#L48-L51) (acesso 2026-10-12), e liga o bit $20 quando não há unidade de CD [GPGX io_ctrl.c L296-L316](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/io_ctrl.c#L296-L316) (acesso 2026-10-12). Daí: bit 7 = exportação, bit 6 = PAL, bit 5 = sem expansão `[dedução]`. O nibble de versão só tem os valores 0 e 1 no hardware existente, segundo um usuário de fórum [SpritesMind p=37120](https://gendev.spritesmind.net/forum/viewtopic.php?p=37120) (acesso 2026-10-12) `[terceiros]` `[não verificado: lido só no resumo da busca]`.

### 8.2 Controles de 3 e 6 botões

- Leitura de 3 botões: escrever $40 na porta de dados e ler (C, B, direita, esquerda, baixo, cima); escrever $00 e ler (Start, A, baixo, cima, com bits 3-2 em 0 indicando controle conectado); 1 = solto, 0 = apertado [plutiedev, Controllers](https://plutiedev.com/controllers) (acesso 2026-10-12).
- 6 botões: alternar $40 e $00 sete vezes; se no passo 6 os bits 3-0 vierem 0000, o passo 7 traz Mode, X, Y, Z; não ler controles mais de uma vez por quadro; segurar Mode ao ligar força o modo de 3 botões [plutiedev, Controllers](https://plutiedev.com/controllers) (acesso 2026-10-12).
- O Genesis Plus GX descreve a sequência de pulsos do pino TH (citando "gen_hw.txt" e a especificação oficial MK-1653-50) e zera o contador de pulsos depois de cerca de 26 linhas sem atividade [GPGX gamepad.c L79 e L125-L141](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/input_hw/gamepad.c#L125-L141) (acesso 2026-10-12); 26 linhas são cerca de 1,66 ms no NTSC `[dedução]`. A transição de TH de 0 para 1 não é instantânea (172 ciclos no emulador, verificado no modelo MK-1650) [GPGX gamepad.c L213-L216](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/input_hw/gamepad.c#L213-L216) (acesso 2026-10-12).
- Endereços das portas: dados em $A10003 (P1), $A10005 (P2), $A10007 (modem); controle em $A10009, $A1000B, $A1000D [plutiedev, I/O ports](https://plutiedev.com/io-ports) (acesso 2026-10-12).

### 8.3 TMSS

- O TMSS exige que a ROM tenha "SEGA" no início do cabeçalho em $100; consoles com TMSS recusam iniciar o jogo sem isso [plutiedev, ROM header](https://plutiedev.com/rom-header) (acesso 2026-10-12).
- O VDP só aceita acesso depois que o software escreve "SEGA" no registrador $A14000 [GPGX genesis.c L394-L404](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/genesis.c#L394-L404); [GPGX mem68k.c L479](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/mem68k.c#L479) (acesso 2026-10-12).
- Revisões com TMSS no BlastEm: a partir de md1va6 [BlastEm systems.cfg L9-L75](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/systems.cfg#L9-L75) (acesso 2026-10-12).

### 8.4 Cabeçalho da ROM, SRAM e mapeador

- Cabeçalho em $100-$1FF: tipo de sistema ($100), copyright ($110), títulos doméstico ($120) e internacional ($150), número de série ($180), checksum em $18E (soma das palavras de $200 até o fim), suporte a dispositivos ($190), faixa de ROM ($1A0), faixa de RAM ($1A8), memória extra/SRAM ($1B0), modem ($1BC), região ($1F0) [plutiedev, ROM header](https://plutiedev.com/rom-header) (acesso 2026-10-12).
- SRAM em cartucho: ocupa $200001-$20FFFF usando só bytes ímpares (32 KB), declarada no cabeçalho com "RA"; o registrador $A130F1 liga e desliga a SRAM (que aparece nos 2 MB de cima do cartucho); FeRAM e MRAM também servem [plutiedev, Saving with SRAM](https://plutiedev.com/saving-sram) (acesso 2026-10-12).
- A faixa $A130F0-$A130FF é do "Sega mapper"; o sinal /TIME é ativado em qualquer acesso a $A13000-$A130FF [plutiedev, $A130xx usage](https://plutiedev.com/a130xx-usage) (acesso 2026-10-12).

### 8.5 Lock-on do ponto de vista do hardware

- Com um cartucho encaixado no Sonic & Knuckles, a ROM do S&K ocupa $000000-$1FFFFF e os 2 MB **de cima** do cartucho encaixado aparecem em $200000-$3FFFFF [plutiedev, Sonic & Knuckles lock-on](https://plutiedev.com/lockon) (acesso 2026-10-12).
- O bit 0 de $A130F1 troca $300000-$3FFFFF entre a área equivalente do cartucho encaixado e uma ROM de patch de 256 KB (usada com o Sonic 2); acessos a esse registrador passam direto para o cartucho encaixado; o Sonic 3 implementa a troca entre ROM e memória de save por esse registrador [plutiedev, lock-on](https://plutiedev.com/lockon) (acesso 2026-10-12).
- Detecção: o S&K procura um cabeçalho válido nos 2 MB de cima; cartuchos de até 2 MB espelham o cabeçalho ali e são detectados, maiores não [plutiedev, lock-on](https://plutiedev.com/lockon) (acesso 2026-10-12).
- Detalhes do conteúdo (S3&K, Blue Sphere) ficam em `sonic3-internals.md`.

### Fontes primárias (seção 8)

[plutiedev ROM header](https://plutiedev.com/rom-header), [Controllers](https://plutiedev.com/controllers), [Saving with SRAM](https://plutiedev.com/saving-sram), [lock-on](https://plutiedev.com/lockon), Genesis Plus GX `io_ctrl.c`, `gamepad.c`, `genesis.c` e `mem68k.c` (acesso 2026-10-12).

### Impacto por caminho (seção 8)

- **B, C e D:** o produto precisa identificar se a ROM do usuário é Sonic 3, S&K ou S3&K (dois arquivos encaixados ou uma imagem combinada) e montar o conteúdo a partir dela; região e lock-on viram parâmetros de configuração; o save precisa de um formato próprio ou compatível com a SRAM original (compatibilidade facilita testar contra um emulador de referência) `[dedução]`. Os controles do navegador (Gamepad API, teclado) mapeiam direto para o estado de 6 botões, sem reproduzir o protocolo TH; o TMSS não precisa existir. Fácil.

## 9. O que é difícil de reproduzir com fidelidade em código próprio

Enquadramento: num port ou reimplementação o objetivo é reproduzir o que o jogo **faz** com
o hardware, não o hardware. A tabela separa o que uma reimplementação precisa imitar do que
só importa para um emulador. O que o Sonic 3 usa de fato está descrito em
`sonic3-internals.md`; aqui fica a especificação do hardware por trás de cada ponto.

### 9.1 O que uma reimplementação precisa imitar

| Tema | O que precisa ser reproduzido | Por que é difícil | Fonte |
|---|---|---|---|
| Renderizador de planos e sprites | Dois planos com tilemaps, window, prioridade alta/baixa por tile e por sprite, ordem das camadas, espelhamento, 4 paletas de 16 cores | Muitas regras combinadas; erro de prioridade aparece na hora | seções 5.1 a 5.3; [plutiedev, Layer priority](https://plutiedev.com/layer-priority) (acesso 2026-10-12) |
| Efeitos por linha | Rolagem horizontal por linha e por célula, rolagem vertical por coluna de 16 px, troca de paleta ou de registrador no H-INT (é assim que a água muda de cor no meio da tela) | Exige desenhar linha a linha ou simular o efeito em shader; o momento do H-INT define a linha exata | seções 5.2 e 5.6; [GPGX system.c L645-L658](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/system.c#L645-L658) (acesso 2026-10-12) |
| Shadow/highlight | Escurecer e clarear conforme prioridade e cores 14/15 da paleta 3 | Regras de combinação pouco intuitivas | [plutiedev, Shadow/highlight](https://plutiedev.com/shadow-highlight) (acesso 2026-10-12) |
| Cores | Converter 9 bits de CRAM para RGB pela rampa medida, não linear | Conversão linear dá cores levemente erradas | [plutiedev, VDP color ramp](https://plutiedev.com/vdp-color-ramp) (acesso 2026-10-12) |
| Limites de sprite | 20 sprites e 320 pixels por linha (H40), 80 por quadro, mascaramento com X = 0 | Só precisa ser imitado se o jogo depende do efeito (cintilação, máscara intencional); se não depender, remover o limite é uma melhoria aceitável | [BlastEm vdp.h L31-L34](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/vdp.h#L31-L34); [GPGX vdp_render.c](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_render.c#L3826-L3920) (acesso 2026-10-12) |
| Ritmo de quadro e interrupções | Lógica uma vez por quadro (V-INT), 59,92 Hz no NTSC; efeitos de H-INT nas linhas certas | O navegador apresenta em 60/120/144 Hz; a ordem "lógica, depois atualização de vídeo no VBlank" precisa ser mantida | seção 7; [GPGX system.c L108-L110](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/system.c#L108-L110) (acesso 2026-10-12) |
| Orçamento de DMA por quadro | O jogo troca arte (por exemplo, quadros do personagem) dentro do limite de banda do VBlank; uma reimplementação não tem esse limite, mas se o jogo adia cargas por falta de banda, o resultado visível pode depender disso | Diferença sutil: arte que no original aparece um quadro depois | seção 5.7; [GPGX vdp_ctrl.c L637-L658](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L637-L658) (acesso 2026-10-12) `[dedução]` |
| Síntese FM e PSG | 6 canais FM de 4 operadores com 8 algoritmos, LFO, SSG-EG, modo especial do canal 3, DAC no canal 6; PSG com 3 tons e ruído | Envelope, quantização e distorção do DAC ("ladder effect") mudam o timbre; só o YM3438 foi modelado a partir do die | seção 6; [Nuked-OPN2](https://github.com/nukeykt/Nuked-OPN2); [GPGX ym2612.c L14-L29](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/sound/ym2612.c#L14-L29) (acesso 2026-10-12) |
| Driver de som | Ler os dados de música e efeitos da ROM do usuário e programar a síntese no tempo certo | No original é um programa do Z80; reescrevê-lo é trabalho próprio (ver `sonic3-internals.md`) | seção 3 |
| Escolha de revisão de referência | Qual console o produto imita (som e detalhes como TAS e VSRAM) | Revisões diferem de forma audível | [BlastEm systems.cfg](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/systems.cfg#L1-L88) (acesso 2026-10-12) |

### 9.2 O que só importa para emulador (fora do escopo como solução)

Registrado para quem ler código de emulador como especificação e para quem montar testes
de comparação; uma reimplementação pode ignorar, a menos que o jogo dependa do efeito
visível `[dedução]`.

| Tema | Por que é difícil de emular | Fonte |
|---|---|---|
| FIFO e slots do VDP | Escritas só acontecem em slots específicos da linha; alguns jogos (Chaos Engine, Double Clutch, Sol Deace) dependem disso | [GPGX vdp_ctrl.c L908-L913](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L908-L913); [Kabuto](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12) `[fonte antiga: 2018-05]` |
| Mudanças no meio da linha | Trocar H32/H40 rápido gera instabilidade; registradores de depuração corrompem o buffer de linha | [Kabuto](https://plutiedev.com/mirror/kabuto-hardware-notes) (acesso 2026-10-12) `[fonte antiga: 2018-05]` |
| CRAM dots | Pontos espúrios ao escrever na CRAM durante a tela ativa; depende do slot exato | [BlastEm commit](https://www.retrodev.com/repos/blastem/raw-rev/8d8c71ebbbce) (acesso 2026-10-12) `[fonte antiga: 2017-01]` |
| Timing de HBlank e contador HV | Pesquisadores e emuladores ainda divergem nos valores | [BlastEm vdp.c L36-L39](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/vdp.c#L36-L39) (acesso 2026-10-12) |
| Contenção 68000/Z80 e conflitos com DMA | Atrasos médios, não fixos; DMA e Z80 podem corromper dados | [Kabuto](https://plutiedev.com/mirror/kabuto-hardware-notes) `[fonte antiga: 2018-05]`; [plutiedev, Hardware issues](https://plutiedev.com/hardware-issues) (acesso 2026-10-12) |
| Tempo de instrução, prefetch, erro de endereço do 68000 | Só importa quando se executa o código original | [GPGX m68k.h L33-L44](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/m68k/m68k.h#L33-L44) (acesso 2026-10-12) |
| Demos de teste de precisão | Overdrive 2 (TiTAN) é usada como teste extremo; o BlastEm diz ter sido o primeiro a rodá-la direito | [BlastEm](https://www.retrodev.com/blastem/) (acesso 2026-10-12) `[data da fonte desconhecida]` |

### 9.3 Emuladores como ferramenta de referência para testes

- Uso permitido: rodar o jogo do próprio usuário num emulador aberto, fora do produto, para capturar quadros e a RAM de trabalho ($FF0000-$FFFFFF) a cada quadro e comparar com a versão reescrita (o "lockstep de RAM" citado na seção 4) `[dedução]`.
- O Genesis Plus GX salva e carrega o estado completo do VDP (VRAM, CRAM, VSRAM, registradores) e da FIFO [GPGX vdp_ctrl.c L476-L489](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L476-L489) (acesso 2026-10-12), o que torna possível exportar esses dados para comparação `[dedução]`. O clownmdemu-core guarda todo o estado numa struct, sem estado global, o que facilita rodar como biblioteca de teste [clownmdemu-core README](https://github.com/Clownacy/clownmdemu-core) (acesso 2026-10-12).
- Licenças importam mesmo para ferramenta de teste fora do produto: Genesis Plus GX não comercial, BlastEm GPL-3.0, clownmdemu-core AGPL-3.0, Nuked-OPN2 LGPL-2.1 (conferido via `gh api` em 2026-10-12).

### Fontes primárias (seção 9)

As citadas nas tabelas.

### Impacto por caminho (seção 9)

- **B:** a engine existente já fez escolhas para os itens de 9.1; a avaliação é verificar quais ela acerta (efeitos por linha, shadow/highlight, som) comparando com o emulador de referência. Médio.
- **C:** precisa implementar todos os itens de 9.1 e pode ignorar 9.2; o maior risco está no som (síntese e driver) e nos efeitos por linha. Médio a difícil.
- **D:** o C decompilado já reproduz a lógica; o trabalho é reescrever a camada de hardware (renderizador, som, entrada, ritmo de quadro) como código próprio que atenda 9.1. Difícil.

## Perguntas em aberto

1. Bits do registrador de versão ($A10001): confirmar em fonte primária (documentação Sega ou wiki técnica) o significado de cada bit; aqui está deduzido do código do Genesis Plus GX.
2. Valor real do filtro passa-baixa de áudio por revisão (Model 1 VA3, VA6, Model 2): o BlastEm usa 3390 Hz por padrão, mas não achei medição primária acessível (consolemods.org e segaretro.org bloqueados nesta sessão).
3. O Sonic 3 depende de mascaramento de sprite (X = 0) ou do limite de sprites por linha para algum efeito? Pergunta para `sonic3-internals.md` e para o Pesquisador de Benchmark (relatos de reimplementações).
4. O Sonic 3 lê o contador HV, depende da flag de ocupado do YM2612 ou de timing exato de DMA? Isso decide quanto de precisão de ciclo os caminhos C e D precisam.
5. Tempos de instrução do 68000 (ciclos de barramento, tabela de tempos): o manual do usuário MC68000 (M68000UM) tem as tabelas, mas a cópia encontrada tem 11 MB e não foi lida; confirmar em fonte oficial se o caminho D precisar contar ciclos.
6. Documento clássico de VDP do Charles MacDonald (genvdp.txt v1.5f, 2000) e os documentos oficiais da Sega (manual de software, "sega2f") listados em [gendev page-doc](https://gendev.spritesmind.net/page-doc.html) (acesso 2026-10-12) `[data da fonte desconhecida]` não foram lidos; vale confirmar os números de DMA e sprites contra eles.
7. Divergência sobre o relógio de pixel em H40 (EDCLK variável vs MCLK/8) e sobre o início do HBlank: importa só para precisão no nível de ciclo, que uma reimplementação não precisa; registrar qual valor o emulador de referência de testes usa, para interpretar diferenças de quadro.
8. Limites de sprite por linha (16/20), por quadro (64/80) e de pixels (256/320) estão confirmados em dois emuladores e no Kabuto; a página do teste de mascaramento e excesso do Nemesis na Sega Retro (resultado de busca, não lida por bloqueio) deve ser conferida.
9. Qual revisão de console o projeto vai usar como referência de som (YM2612 discreto com ladder effect ou YM3438)? Decisão de produto para o Rodolfo, com impacto na síntese FM dos caminhos C e D e na avaliação de engines no B.
10. Limites do Adendo 2 para o som: usar uma biblioteca de síntese FM pronta (ex.: Nuked-OPN2) conta como código próprio aceitável? E rodar o programa original do Z80 (driver de som) numa CPU emulada, mantendo o resto reescrito, é aceitável ou também fica "perto demais de um emulador"? Pergunta para a Gerente de Engenharia levar ao Rodolfo.

## Referências

Documentação oficial

- Motorola/NXP, M68000 Family Programmer's Reference Manual, 1992: https://www.nxp.com/docs/en/reference-manual/M68000PRM.pdf (acesso 2026-10-12) `[fonte antiga: 1992]`
- Zilog, Z80 CPU User Manual UM008011-0816: https://www.zilog.com/docs/z80/um0080.pdf (acesso 2026-10-12) `[fonte antiga: 2016-08]`

Wikis e documentos técnicos

- plutiedev.com (todas `[data da fonte desconhecida]`), acesso 2026-10-12: [memory-map](https://plutiedev.com/memory-map), [vdp-registers](https://plutiedev.com/vdp-registers), [sprite-table](https://plutiedev.com/sprite-table), [tiles-and-palettes](https://plutiedev.com/tiles-and-palettes), [tile-id](https://plutiedev.com/tile-id), [layer-priority](https://plutiedev.com/layer-priority), [screen-resolution](https://plutiedev.com/screen-resolution), [shadow-highlight](https://plutiedev.com/shadow-highlight), [vdp-color-ramp](https://plutiedev.com/vdp-color-ramp), [dma-transfer](https://plutiedev.com/dma-transfer), [using-the-z80](https://plutiedev.com/using-the-z80), [ym2612-registers](https://plutiedev.com/ym2612-registers), [psg](https://plutiedev.com/psg), [io-ports](https://plutiedev.com/io-ports), [controllers](https://plutiedev.com/controllers), [rom-header](https://plutiedev.com/rom-header), [saving-sram](https://plutiedev.com/saving-sram), [a130xx-usage](https://plutiedev.com/a130xx-usage), [lockon](https://plutiedev.com/lockon), [hardware-issues](https://plutiedev.com/hardware-issues)
- Kabuto (TiTAN), SEGA Mega Drive / Genesis Hardware Notes v1.5 (espelho no plutiedev): https://plutiedev.com/mirror/kabuto-hardware-notes (acesso 2026-10-12) `[fonte antiga: 2018-05]`
- SMS Power, SN76489: https://www.smspower.org/Development/SN76489 (acesso 2026-10-12) `[data da fonte desconhecida]`
- Wikibooks, Genesis Programming/68K Memory map: https://en.wikibooks.org/wiki/Genesis_Programming/68K_Memory_map/ (acesso 2026-10-12) `[fonte antiga: 2021-11]`
- gendev, lista de documentos: https://gendev.spritesmind.net/page-doc.html (acesso 2026-10-12) `[data da fonte desconhecida]`

Código-fonte de emuladores (permalinks com SHA)

- Genesis Plus GX `49c5847`: https://github.com/ekeeke/Genesis-Plus-GX/tree/49c584764893b0505ac7f768a754f97330fa4392 (acesso 2026-10-12)
- BlastEm (espelho libretro) `ab74365`: https://github.com/libretro/blastem/tree/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec (acesso 2026-10-12); página oficial https://www.retrodev.com/blastem/ (acesso 2026-10-12); commit de CRAM dots https://www.retrodev.com/repos/blastem/raw-rev/8d8c71ebbbce (acesso 2026-10-12) `[fonte antiga: 2017-01]`
- Nuked-OPN2 `335747d`: https://github.com/nukeykt/Nuked-OPN2/tree/335747d78cb0abbc3b55b004e62dad9763140115 (acesso 2026-10-12) `[fonte antiga: 2023-08]`
- clownmdemu-core `88ef45a` (AGPL-3.0, C89, núcleo portátil sem estado global): https://github.com/Clownacy/clownmdemu-core (acesso 2026-10-12)

Terceiros

- Rodrigo Copetti, Mega Drive / Genesis Architecture: https://www.copetti.org/writings/consoles/mega-drive-genesis/ (acesso 2026-10-12) `[terceiros]`
- Raster Scroll, VDP overview e VDP inner workings: https://rasterscroll.com/mdgraphics/vdp-overview/ e https://rasterscroll.com/mdgraphics/vdp-inner-workings/ (acesso 2026-10-12) `[terceiros]` `[data da fonte desconhecida]`
- Wikipedia, Yamaha YM2612: https://en.wikipedia.org/wiki/Yamaha_YM2612 (acesso 2026-10-12) `[terceiros]`
- SpritesMind, "Megadrive video timings": https://gendev.spritesmind.net/forum/viewtopic.php?p=19177 (acesso 2026-10-12) `[terceiros]` `[fonte antiga: 2013-03]`
- SpritesMind, "hv counter details": https://gendev.spritesmind.net/forum/viewtopic.php?p=35660 (acesso 2026-10-12) `[terceiros]` `[fonte antiga: 2019-06]`
- SpritesMind, thread sobre TMSS e registrador de versão: https://gendev.spritesmind.net/forum/viewtopic.php?p=37120 (acesso 2026-10-12) `[terceiros]`
