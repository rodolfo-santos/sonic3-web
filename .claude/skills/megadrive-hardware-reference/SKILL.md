---
name: megadrive-hardware-reference
description: Referência do hardware do Mega Drive (Genesis) para o projeto Sonic 3 no navegador, a partir de docs/research/hardware.md. Cobre VDP (planos A e B, window, tiles, tilemap, paletas, CRAM, rampa de cor, sprites e seus limites, ordem das camadas, prioridade, shadow/highlight, rolagem por linha e por coluna, H-INT e V-INT, DMA), timing de quadro (59,92 Hz NTSC, linhas, ciclos), som (YM2612 FM, DAC, PSG, taxa de amostragem), controles de 3 e 6 botões, mapa de memória, cabeçalho da ROM e lock-on. Use sempre que uma tarefa depender de um número ou de um comportamento do console, ou quando for decidir o que um renderizador ou sintetizador próprio precisa imitar e o que pode ignorar, mesmo que a pergunta não diga "hardware". Para formatos de dados do jogo (fases, objetos, compressão, save) use sonic3-data-formats.
---

# Referência de hardware do Mega Drive

A fonte é `docs/research/hardware.md` (dono: Pesquisador Tecnico Mega Drive, Rodada 1, acessos de
2026-10-12). Esta skill é um mapa do documento, os números mais usados e as regras de uso. Ela não
substitui o documento: leia o trecho indicado antes de usar o número.

## Como usar

1. Ache o tema no mapa e leia o trecho de `/Users/rodolfo/sonic3-web/docs/research/hardware.md`
   (com `offset` e `limit`, o arquivo tem cerca de 500 linhas).
2. Cite a linha do documento e, se o fato for crítico, a fonte primária que ele aponta (permalink
   de emulador com SHA, plutiedev, manual da Motorola).
3. Se o fato não estiver lá, não invente: veja as perguntas em aberto (`hardware.md:454-465`) e
   pergunte ao Pesquisador Tecnico Mega Drive. Alucinar detalhe de hardware é o risco R3
   (`docs/ai/AI_PLAYBOOK.md:474`).
4. Converta bases numéricas por ferramenta (`printf '%d\n' 0xE0`, `node -p 0xE0`), nunca de cabeça
   (mesma linha do playbook).
5. Respeite as marcas do documento: `[dedução]`, `[terceiros]`, `[fonte antiga]` e "data da fonte
   desconhecida" (todas as páginas do plutiedev) continuam valendo quando você repassa o fato
   (`hardware.md:15-22`).

## Mapa do documento

| Seção | Linhas | Leia quando |
|-------|--------|-------------|
| 1. Visão geral e relógios | 48-79 | Precisa de relógio mestre, divisores, frequência do 68000, Z80, YM2612 ou PSG |
| 2. CPU 68000 | 81-112 | Interrupções (níveis e vetores), peculiaridades; só importa como "linguagem da especificação" |
| 3. CPU Z80 | 114-156 | Papel do Z80 no som; lembrar que rodar o driver original emulado é proibido (ADR-0014) |
| 4. Mapa de memória do 68000 | 158-193 | Endereços de RAM, portas do VDP, I/O; base do mapa de RAM do harness |
| 5.1 Memórias e formatos do VDP | 197-203 | VRAM, CRAM, VSRAM, tile, paleta, rampa de cor, entrada de tilemap |
| 5.2 Planos, resolução e rolagem | 205-212 | Tamanho de plano, window, H40 e V28, modos de rolagem, ordem das camadas |
| 5.3 Sprites | 214-221 | Tabela de sprites, tamanhos, limites por linha e por quadro, mascaramento |
| 5.4 Shadow/highlight e interlace | 223-226 | Regras de escurecer e clarear; interlace do modo competição |
| 5.5 Registradores | 228-248 | Função de cada registrador e bits de status |
| 5.6 Contador HV e H-INT | 250-254 | Como o H-INT conta linhas (efeito da água, tela dividida) |
| 5.7 DMA, FIFO e banda | 256-266 | Quanto gráfico cabe por VBlank; armadilhas de DMA |
| 6. Som | 278-328 | YM2612 (registradores, DAC, timers), YM2612 vs YM3438, PSG, mixagem por modelo |
| 7. Timing de quadro | 330-358 | Linhas, ciclos e duração de quadro NTSC e PAL; V-INT |
| 8. I/O e cartucho | 360-398 | Região, controles de 3 e 6 botões, TMSS, cabeçalho, SRAM, lock-on |
| 9. O que imitar e o que ignorar | 400-452 | Antes de desenhar renderizador, sintetizador ou laço de quadro |
| Perguntas em aberto | 454-465 | Antes de afirmar algo que o documento não confirma |

## Números mais usados

Cada linha repete o documento; a fonte primária está na linha citada.

| Grandeza | Valor | Onde |
|----------|-------|------|
| Quadro NTSC | 262 linhas de 3420 ciclos mestre; 59,9227 Hz; 16,688 ms | `hardware.md:334-338` |
| Quadro PAL | 313 linhas; 49,7015 Hz; 20,120 ms (a Sega Retro diz 312, não conferido) | `hardware.md:335-338`; `docs/research/glossary.md:193` |
| Linhas visíveis e de VBlank (V28, NTSC) | 224 e 38 | `hardware.md:341-342` |
| Resolução usada | H40 = 320 px; V28 = 224 linhas; V30 só funciona direito no PAL | `hardware.md:209` |
| Memórias do VDP | VRAM 64 KB; CRAM 64 entradas de 9 bits; VSRAM 40 entradas | `hardware.md:199` |
| Tile | 8x8, 4 bits por pixel, 32 bytes | `hardware.md:200` |
| Paletas | 4 de 16 cores; cor 0 transparente (exceto como fundo); BGR, 3 bits por canal, 512 cores | `hardware.md:201` |
| Rampa de cor | Não linear; existe tabela medida (normal, sombra, realce) | `hardware.md:202` |
| Entrada de tilemap | Bit 15 prioridade, 14-13 paleta, 12 flip vertical, 11 flip horizontal, 10-0 tile | `hardware.md:203` |
| Rolagem | Horizontal por tela, a cada 8 linhas, por tile ou por linha; vertical por tela ou coluna de 16 px | `hardware.md:210` |
| Ordem das camadas | Sprites alta, A alta, B alta, sprites baixa, A baixa, B baixa, cor de fundo | `hardware.md:212` |
| Sprites (H40) | 80 por quadro, 20 por linha, 320 px de sprite por linha; peças de 1 a 4 tiles por eixo; origem em -128 | `hardware.md:216-218` |
| Mascaramento | Sprite com X = 0 esconde os seguintes na linha, com condições | `hardware.md:220` |
| Interrupções | V-INT nível 6, H-INT nível 4 | `hardware.md:92` |
| H-INT | Contador recarregado com o registrador $8A, decrementa por linha; um H-INT a cada N+1 linhas [dedução do documento] | `hardware.md:254` |
| YM2612 | 6 canais FM de 4 operadores, 8 algoritmos; canal 6 pode tocar PCM (DAC) | `hardware.md:282`, `:286` |
| Amostragem do YM2612 | cerca de 53.267 Hz no NTSC (MCLK/1008) [dedução do documento] | `hardware.md:287` |
| PSG | 3 canais de tom e 1 de ruído; atenuação em passos de 2 dB | `hardware.md:299` |
| Controles | 3 e 6 botões; 1 = solto, 0 = apertado; ler no máximo uma vez por quadro | `hardware.md:368-369` |
| RAM de trabalho | 64 KB, uso convencional em $FF0000-$FFFFFF | `hardware.md:179` |
| Cabeçalho da ROM | $100-$1FF; série em $180; checksum em $18E | `hardware.md:381` |
| Lock-on | S&K em $000000-$1FFFFF; 2 MB de cima do cartucho encaixado em $200000-$3FFFFF | `hardware.md:387` |

## O que imitar e o que ignorar

Regra de ouro: reproduzir o que o jogo **faz** com o hardware, não o hardware (`hardware.md:402-405`).

- **Imitar** (`hardware.md:407-420`): renderizador de planos e sprites com prioridade e ordem das
  camadas; efeitos por linha (rolagem por linha, troca de paleta no H-INT, como a água); shadow e
  highlight; cores pela rampa medida; ritmo de quadro com a lógica uma vez por quadro; síntese FM e
  PSG; tocador de música reescrito; escolha de uma revisão de console como referência. Limites de
  sprite só se o jogo depender do efeito.
- **Ignorar, salvo efeito visível** (`hardware.md:422-436`): FIFO e slots do VDP, mudanças no meio
  da linha, CRAM dots, timing exato de HBlank e contador HV, contenção de barramento, tempo de
  instrução e prefetch do 68000.
- **Limites da ADR-0014** (`docs/DECISIONS.md:369-379`): o renderizador trabalha com estruturas do
  nosso motor (camadas, sprites, paletas, rolagem) e não emula registradores, VRAM ou DMA do VDP; o
  sintetizador é instrumento tocado por um tocador nosso; biblioteca de terceiros só com licença
  compatível, nunca código de emulador com cláusula não comercial; rodar o driver Z80 original
  emulado é proibido.
- **Onde fica no código (ADR-0019, `docs/DECISIONS.md:680-681`):** o renderizador próprio em
  `src/render/`, desenhando num framebuffer em typed array; o sintetizador e o tocador em `src/audio/`,
  rodando dentro do AudioWorklet. Os dois só importam `src/core/` e não usam API do navegador, que fica
  em `web/`.

## Código de emulador como fonte

O documento usa Genesis Plus GX, BlastEm e Nuked-OPN2 como **fonte de especificação**, citados por
permalink com SHA fixo (`hardware.md:23-28`, `:37`). Licenças: Genesis Plus GX não comercial,
BlastEm GPL-3.0, clownmdemu-core AGPL-3.0, Nuked-OPN2 LGPL-2.1 (`hardware.md:442`). Prefira o
documento; se abrir o código de um emulador, é para entender, nunca para copiar trecho para o
repositório (licença e ADR-0014) [dedução a partir das licenças e da ADR-0014].

## Perguntas em aberto que costumam aparecer

- Qual revisão de console é a referência de som (YM2612 discreto com "ladder effect" ou YM3438):
  decisão de produto ainda aberta (`hardware.md:464`).
- Se o Sonic 3 depende de mascaramento ou limite de sprites por linha (`hardware.md:458`) e se lê o
  contador HV ou depende de timing de DMA (`hardware.md:459`).
- Filtro passa-baixa real de cada revisão (`hardware.md:457`).

Se a sua tarefa depende de uma delas, diga isso na entrega e pergunte em vez de escolher.
