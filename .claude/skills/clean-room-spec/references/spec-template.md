# Modelos de especificação (sala limpa)

Modelos para `docs/specs/`. Os campos seguem o critério de aceite do Analista de Disassembly
(`docs/team/roles/disassembly-analyst.md:66-74`) e da rodada (`docs/KICKOFF.md:174-178`). Apague as
instruções entre `<>` ao preencher. Texto em pt-BR; nomes de variáveis do `RAM_MAP.md` em inglês.

## 1. Especificação de rotina: `docs/specs/<subsistema>/<rotina>.md`

```markdown
# <Subsistema>: <nome descritivo da rotina>

| Campo | Valor |
|-------|-------|
| Rotina | `<NomeDaRotina>` em `sonic3k.asm:<linha>@73de97c` (e `s3.asm:<linha>@73de97c` se o Sonic 3 sozinho for diferente) |
| Endereço de entrada | <endereço da rotina em cada versão de ROM suportada; metadado de identificação, sem bytes. O teste diferencial por rotina da ADR-0023 conhece só este endereço e o `RAM_MAP.md`> |
| Status | especificada (espelhar em `docs/specs/INDEX.md`) |
| Autor e data | Analista de Disassembly, AAAA-MM-DD |
| Chamada por | <rotina e momento no quadro, ex.: passo N do laço da fase (`docs/research/sonic3-internals.md:727-733`)> |
| Chama | <rotinas, com link para a especificação de cada uma> |

## Propósito

<Uma ou duas frases em linguagem de jogo: o que o jogador vê acontecer.>

## Entradas

| Variável (`RAM_MAP.md`) | Tamanho e sinal | Formato | Observação | Fonte |
|-------------------------|-----------------|---------|------------|-------|
| <player_y_vel> | 16 bits, com sinal | 8.8 (1/256 px por quadro) | | `sonic3k.constants.asm:<linha>@73de97c` |

## Saídas e efeitos na RAM

| Variável | O que muda | Em que condição | Fonte |
|----------|------------|-----------------|-------|

## Constantes

| Nome descritivo | Valor (hex) | Valor convertido | Unidade | Fonte |
|-----------------|-------------|------------------|---------|-------|
| <gravidade> | <$38> | <56/256 px por quadro> | subpixel por quadro | `sonic3k.asm:<linha>@73de97c` |

Conversões feitas com: `<comando usado, ex.: printf '%d\n' 0x38>`.

## Comportamento

<Passos numerados em prosa, na ordem observável. Descreva decisões e efeitos ("se o jogador está
no ar e o botão de pulo foi solto, a velocidade vertical é limitada a ..."), não instruções. Sem
registradores do 68000, sem mnemônicos, sem a mesma sequência de desvios do assembly.>

## Aritmética e precisão

<Largura de cada operação (8, 16 ou 32 bits), sinal, onde há estouro, truncamento ou deslocamento
aritmético, e em que ordem as somas acontecem. É o que o implementador precisa para bater bit a bit
(skill `fixed-point-physics-ts`).>

## Casos de borda

- <limites, valores negativos, estouro, quadro em que a entrada é lida, interação com outras rotinas>

## Bugs do original

| Bug | Onde (inclui bloco `FixBugs`, se houver) | Efeito visível | Reproduzir? |
|-----|------------------------------------------|----------------|-------------|
| | | | pendente: decisão da Gerente de Engenharia |

## Situação de jogo que exercita a rotina

<Fase, ato, personagem e o que fazer com o controle para passar por todos os ramos. Vira replay
quando houver ROM.>

## Vetores de teste sintéticos

| Caso | Entradas | Saídas esperadas | Como foi calculado |
|------|----------|------------------|--------------------|

<Valores inventados pelo time e calculados a partir desta especificação. Nunca dados do jogo.>

## Dependências de hardware

<Só o que importa para o comportamento, citando `docs/research/hardware.md:<linha>`.>

## Perguntas em aberto

## Fontes

<Lista de `arquivo:linha@73de97c` lidos e de documentos de `docs/research/` citados, com data de
acesso.>
```

## 2. Entrada do mapa de RAM: `docs/specs/RAM_MAP.md`

O mapa serve ao harness de verificação (comparar estado quadro a quadro) e ao desenho do estado da
engine (`docs/team/roles/disassembly-analyst.md:33-35`; `docs/team/roles/engine-developer.md:32-33`).

```markdown
| Nome (inglês) | Endereço | Tamanho | Sinal | Formato | Significado | Comparar no lockstep? | Fonte |
|---------------|----------|---------|-------|---------|-------------|-----------------------|-------|
| player_x_pos | <$FFxxxx ou campo $10 da SST do jogador> | 32 bits | sem | 16.16 <confirmar> | posição X do jogador | sim | `sonic3k.constants.asm:<linha>@73de97c` |
```

Regras: o nome é o que a engine e o harness vão usar; "Formato" diz onde fica a parte fracionária;
"Comparar no lockstep?" é "não" para áreas sem significado estável (buffers, filas de DMA), com o
motivo.

## 3. Linha do índice: `docs/specs/INDEX.md`

```markdown
| Rotina | Arquivo:linha@73de97c | Subsistema | Status | Especificação | Observação |
|--------|-----------------------|------------|--------|---------------|------------|
```

Status possíveis (`docs/team/roles/disassembly-analyst.md:64`): especificada, implementada,
verificada.
