# AIZ1: nível de água inicial conferido na ROM do usuário

Dono: Engenheiro de Verificacao. Pedido da Gerente de Engenharia, 2026-11-19. Confere a pendência 1 de
`docs/specs/level/aiz1-water-level.md`, que afirma `$0504` (1284 px) sem tê-lo lido da ROM.

## Resultado

**O valor lido da ROM do usuário é 1284 (`$0504`).** Bate com a especificação e com a constante da
engine. A hipótese (a) da pendência 1, "o valor da ROM difere de 1284", fica descartada. A causa do corte
no penhasco, se existir, está em (b) ou (c): como a água é desenhada, não em qual é o nível.

## Método

Roda só dentro do container `web` (`/rom` somente leitura); nada sai do container nem entra no
repositório; o script foi passado por `node -e`, sem arquivo. O Engenheiro de Verificacao não lê a
disassembly, então o endereço da tabela foi achado na própria ROM:

1. Procurei a palavra de 16 bits `$0504` em posição par nos primeiros 2 MiB (a parte S&K, onde fica o
   código de `sonic3k.asm`): 14 ocorrências cuja sequência seguinte parece uma tabela de alturas.
2. Procurei, nesse mesmo trecho, instruções `lea` com endereço absoluto longo ou relativo ao PC que
   apontem para cada uma das 14. Só uma é referenciada: a que começa no offset `$6D2C`, por um `lea`
   absoluto em `$7948`. As outras 13 não têm nenhuma referência.
3. Logo depois desse `lea` há um acesso indexado por registrador de endereço mais registrador de dado
   (`(An,Dn)`), coerente com "tabela indexada por (zona * 2 + ato)" da especificação.
4. A palavra em `$6D2C` é `$0504` = 1284, e a tabela continua com 32 palavras plausíveis (entre `$0100` e
   `$1000`).

## O que é fato e o que é dedução

- Fato (lido da ROM): a palavra em `$6D2C` vale 1284; é a única candidata referenciada por um `lea`.
- [dedução] Que o `lea` em `$7948` seja o de `CheckLevelForWater` (`sonic3k.asm:9805-9812@73de97c`): não
  li o código desse trecho, só o formato da instrução e o acesso indexado. A evidência é a unicidade da
  referência e o encaixe com a especificação, não a leitura da rotina.
- [dedução] Que a posição 0 da tabela seja a AIZ1: segue da especificação (primeiro item) e do valor
  1284 coincidir com o que o `water-drowning.md` registra a partir da ROM.
- Não verifiquei as outras entradas da tabela e não as registro aqui.

## Para a decisão da Gerente de Engenharia

O nível 1284 é o do original. Se o corte horizontal no penhasco do print do Rodolfo não existe no jogo
original, procurar em como a engine desenha a água (por cobertura de tiles em vez de linha de tela com
paleta de água sobre tudo abaixo, ou prioridade de plano), como a especificação lista em (b) e (c).
