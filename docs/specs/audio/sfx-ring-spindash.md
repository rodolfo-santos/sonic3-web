# Áudio: efeitos do anel, da carga e do disparo do spin dash

| Campo | Valor |
|-------|-------|
| Rotinas | Escolha do lado do anel `zPlaySound_CheckRing` (`Sound/Z80 Sound Driver.asm:1919-1925@73de97c`), transposição crescente `cfSpindashRev` (`:3039-3051`) e `cfResetSpindashRev` (`:4046-4050`), tabela de ponteiros `z80_SFXPointers` (`:4614`) |
| Dados | `Sound/SFX/33 - Ring (Right).asm`, `34 - Ring (Left).asm`, `AB - Spin Dash.asm`, `B6 - Dash.asm` (`@73de97c`); IDs em `sonic3k.constants.asm:1521-1522`, `:1641`, `:1652@73de97c` |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-20 |
| Complementa | `docs/specs/audio/smps-aiz1.md` (interpretador SMPS, que serve também para os efeitos) |
| Pedido de origem | Plataforma Web #2 e Rodolfo, itens 3 e B |

## IDs e canais

| Efeito | ID | Quem pede | Canais e estéreo |
|--------|----|-----------|------------------|
| Anel | `$33` (`sfx_RingRight`) | o jogo sempre pede `$33` ao pegar anel (`sonic3k.asm:35496@73de97c`) | o driver troca por `$33` ou `$34`, ver abaixo |
| Anel, lado direito | `$33` | driver | FM4, pan direito (`$40`), volume 5 |
| Anel, lado esquerdo | `$34` (`sfx_RingLeft`) | driver | FM5, pan esquerdo (`$80`), volume 5 |
| Carga do spin dash | `$AB` (`sfx_Spindash`) | `sonic3k.asm:23694`, `:23807@73de97c` | FM5, **sem comando de pan**: fica no centro (os dois lados, `$C0`, padrão de toda faixa nova, `Z80 Sound Driver.asm:2185`), volume 0 |
| Disparo do spin dash | `$B6` (`sfx_Dash`) | `sonic3k.asm:23770@73de97c` | FM5 (volume 6, centro) mais PSG3 de ruído (volume 0; o PSG é mono) |

## Alternância do anel

- Existe um bit de "lado do anel" na RAM do driver, que começa em 0 ao iniciar o driver e só reinicia aí (`Z80 Sound Driver.asm:547`, `:156`). Fase nova ou morte não o reiniciam.
- A cada pedido do ID `$33` o driver inverte o bit e toca o efeito de índice igual ao bit: bit 1 toca `$34` (esquerdo), bit 0 toca `$33` (direito) (`:1919-1925`). O **primeiro anel depois de ligar o driver sai pelo lado esquerdo**, o segundo pelo direito, e assim por diante.
- Os dois efeitos têm a mesma melodia: três notas ascendentes (mi, sol, dó uma oitava acima), de 5, 5 e 27 ticks, 37 no total. Só mudam o canal FM e o pan.

## Carga: como o tom sobe

- O efeito `$AB` começa com o comando de "sobe a cada repetição". Existe um contador de transposição na RAM do driver (começa em 0). A cada vez que o `$AB` toca, a faixa soma o contador à sua transposição, em semitons, e depois o contador sobe 1, até o teto de 16 (`Z80 Sound Driver.asm:3039-3051@73de97c`). Resultado: 1ª batida +0 semitons, 2ª +1, 3ª +2, ..., a 17ª em diante +16.
- O contador volta a 0 quando: (a) qualquer outro efeito "normal" é tocado (não contínuo e que não seja o `$AB`) (`:1971`); (b) o próprio `$AB` chega ao fim, pois ele termina com o comando de zerar (`AB - Spin Dash.asm`, fim da faixa); (c) o driver reinicia. O `$AB` dura uns 74 ticks (nota longa de 24, uma pausa de 2 e 24 passos de 2 ticks) [dedução do corpo da faixa; um tick por quadro porque o divisor de tempo é 1]. Quem aperta de novo antes disso continua subindo; passado esse tempo, volta ao tom base.
- Cada batida reinicia o efeito do começo (a faixa FM5 é reiniciada).
- A faixa tem ainda um vibrato (modulação) ligado durante a nota longa e desligado depois; os parâmetros estão no próprio efeito.

## Formato do cabeçalho de um efeito (ROM)

- 2 bytes: ponteiro para as vozes FM (pequeno-endian, janela Z80 de `$8000`); 1 byte: divisor de tempo do efeito (aqui 1); 1 byte: número de faixas (1 nos anéis e no `$AB`, 2 no `$B6`) (`Sound/_smps2asm_inc.asm:362-380@73de97c`).
- Depois, 6 bytes por faixa: `$80` (controle de reprodução), identificador de canal (FM4 = `$04`, FM5 = `$05`, PSG3 = `$C0`), ponteiro dos dados da faixa (2 bytes), deslocamento de nota em semitons (1 byte) e volume/atenuação (1 byte).
- Vozes FM: usa o mesmo formato de 25 bytes por voz do restante do SMPS (ver `smps-aiz1.md`). O anel (`$33`, `$34`) usa uma voz compartilhada, de algoritmo 4, que também serve ao efeito `$B9` (perda de anéis). O `$AB` usa uma voz própria (algoritmo 4, realimentação 6). O `$B6` usa uma voz própria (algoritmo 5, realimentação 7) na FM e o envelope de PSG número `$1D` (`sTone_1D`) com ruído na PSG3.
- Dados da faixa PSG3 do `$B6`: pausa de 6 ticks, depois nota longa de 79 ticks em modo de ruído.

## Onde estão na ROM

- Os efeitos ficam no banco de som da metade S&K (imagem de 4 MiB, deslocamento do arquivo igual ao endereço). O banco começa no endereço `$F8000` e abre com a amostra do logo da Sega, que acaba em `$FDE2F` (`Split/sk.txt:559@73de97c`); o primeiro efeito (`$33`, anel direito) vem logo depois, no próximo endereço par, `$FDE30` (`sonic3k.asm:201348-201353@73de97c`) [dedução do alinhamento].
- Os endereços dos demais efeitos (`$34`, `$AB`, `$B6`) dependem do tamanho dos efeitos anteriores e não estão no clone. O driver os acha pela tabela `z80_SFXPointers` (ponteiros de 16 bits na janela Z80), que fica no bloco de dados do driver. Esse bloco e o código do driver estão comprimidos em Kosinski na ROM (`sonic3k.asm:1429-1436@73de97c`); depois de descomprimir, a tabela é lida pelo índice `ID - $33`.

## Constantes

| Nome | Hex | Decimal | Unidade | Fonte |
|------|-----|---------|---------|-------|
| ID do anel pedido | `$33` | 51 | id de som | `sonic3k.constants.asm:1521@73de97c` |
| ID do anel esquerdo | `$34` | 52 | id de som | `sonic3k.constants.asm:1522@73de97c` |
| ID da carga | `$AB` | 171 | id de som | `sonic3k.constants.asm:1641@73de97c` |
| ID do disparo | `$B6` | 182 | id de som | `sonic3k.constants.asm:1652@73de97c` |
| Pan direito | `$40` | 64 | bits de pan | `Sound/_smps2asm_inc.asm:392@73de97c` |
| Pan esquerdo | `$80` | 128 | bits de pan | `Sound/_smps2asm_inc.asm:393@73de97c` |
| Pan centro (padrão) | `$C0` | 192 | bits de pan | `Sound/Z80 Sound Driver.asm:2185@73de97c` |
| Teto da transposição da carga | `$10` | 16 | semitons | `Sound/Z80 Sound Driver.asm:3045@73de97c` |
| Endereço do banco de som na imagem | `$F8000` | 1015808 | byte | `Split/sk.txt:559@73de97c` |
| Endereço do efeito `$33` (dedução) | `$FDE30` | 1039920 | byte | derivado |

Conversões: `printf '%d\n' 0x33 0x34 0xAB 0xB6 0x40 0x80 0xC0 0xF8000 0xFDE30`.

## Vetores de teste sintéticos

| Caso | Entrada | Esperado |
|------|---------|----------|
| Anéis seguidos | driver recém-iniciado, três pedidos de `$33` | toca `$34`, `$33`, `$34` |
| Carga | `$AB` cinco vezes, a menos de 74 ticks uma da outra | transposições +0, +1, +2, +3, +4 |
| Teto | `$AB` 20 vezes seguidas | +0 a +16, depois +16 até o fim |
| Interrupção | `$AB`, depois qualquer outro efeito, depois `$AB` | a segunda carga volta a +0 |
| Pausa longa | `$AB`, 80 ticks sem nada, `$AB` | segunda carga em +0 |

## Situação de jogo que exercita a rotina

Pegar anéis em sequência na AIZ1 (alternância esquerda e direita), carregar o spin dash apertando o botão várias vezes e soltar.

## Pendências

1. Endereços de `$34`, `$AB` e `$B6` e a tabela de ponteiros: medir na ROM do usuário (Engenheiro de Verificação) ou ler a tabela do driver descomprimido.
2. Confirmar o alinhamento de `$FDE30` com o arquivo da ROM.
3. O interpretador SMPS precisa tratar o comando de transposição crescente (`$E9`) e o de zerar (`$FF` `$07`), além dos comandos de música já descritos em `smps-aiz1.md`.
