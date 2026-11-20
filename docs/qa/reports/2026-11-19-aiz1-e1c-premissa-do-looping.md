# E1c: a premissa do "looping" estava errada

Dono: Engenheiro de Verificacao. Data: 2026-11-19. Corrige `tests/harness/aiz1-e1-e2.test.ts`
(teste E1c) depois da suspeita do Desenvolvedor de Engine. Substitui a leitura do E1c em
`2026-11-19-aiz1-e1-e2-testes-vermelhos.md`.

## O que eu medi errado

O E1c exigia que Sonic, saindo de X=5500 a 0x0400..0x0700, "completasse o looping" sem sair da pista no
ar entre X=6250 e 6600. Esse critério veio da frase do maestro ("completam o primeiro looping na simulação
com a ROM") e de traços do código, sem que eu tivesse conferido no terreno se ali existe um looping.
Não conferi. Foi um erro meu, e ele fez o Engine perseguir um vermelho que não era defeito.

## O que o terreno mostra (ROM do usuário, só inteiros, container `web`)

1. **Não há looping completo na AIZ1 entre X=5000 e 8100.** Um looping precisa de blocos com ângulo de
   teto (0x60..0xA0) formando o arco de cima. Nesse trecho há só 6 chunks com algum bloco assim, com 1 ou 2
   blocos cada, nas linhas altas (Y de 384 a 895): são beirais, não arco. Na faixa Y 1024..1151 do chunk
   X=6272..6399 há 5 blocos íngremes (ângulos 0xC4 a 0xEE) e nenhum de teto.
2. **O trecho X=6250..6450 é uma rampa curva que lança Sonic.** O contorno de parede (`findWall 'right'`)
   existe de Y=1072 para baixo em X=6340 e não existe acima disso: a superfície acaba ali. Sonic sai do
   chão em X=6347..6349, Y=1055..1061, com `gvel` 2540..2920, descreve um arco (Y mínimo perto de 660) e
   pousa em X≈6676 a 6700. Isso é o terreno carregado, não um erro de leitura (o dump de blocos, o
   contorno e os objetos da faixa, enviados ao Engine, concordam; não há objeto de loop, rampa ou gatilho).
3. **Em nenhuma corrida a 0x0700 Sonic passa em solo pelos ângulos 0x40, 0x80 e 0xC0 em sequência.** O mais
   íngreme em solo foi 0xC0..0xD4 (parede direita), e só na rampa.

[dedução] O "looping" do backlog e o vermelho de E1c eram a rampa de X≈6350. Quanto ao E1 do backlog (Sonic
no vazio em X=7644, Y=1006 e 1149), não achei looping ali: o chão da faixa X=7648..7830 não existe até
Y=1236 e há um objeto de cipó gigante em (7648, 864). Não reproduzi esse sintoma; o invariante de
`STATUS_ON_OBJECT` e os replays cobrem o mecanismo (bit órfão), não a coordenada.

## O que mudou no teste

`E1c AIZ1 first loop` virou `E1c AIZ1 curved ramp X=6250..6450` e agora exige, para 0x0400, 0x0500, 0x0600
e 0x0700: (a) sobe a rampa em solo até ângulo igual ou mais íngreme que 0xD8; (b) não trava em solo na rampa;
(c) só deixa o chão em X>=6330 e Y<=1075, onde a superfície acaba; (d) pousa em solo adiante, em X>=6600.
É guarda de regressão do que o terreno permite. **Não é prova de fidelidade ao original:** não tenho o
emulador de referência (ADR-0018), então não sei se o original lança Sonic exatamente ali. Essa
comparação continua pendente para quando houver ROM no harness de referência (V5, `EMULATOR_LIST.md`).

Saída depois da mudança: com ROM, `tests/harness/aiz1-e1-e2.test.ts` 14 de 14 passam; comando único,
`sh tools/check/check.sh`: `check: passed` (332 testes, 327 passam, 5 ignorados por falta de ROM).

## Revisão do diff do Engine contra trapaça (E1 e E2)

Base: `git diff` e `git status` de 2026-11-19, sem commit.

| Verificação | Resultado |
|-------------|-----------|
| Teste, replay ou gabarito editado pelo Engine | Não. `git status` não mostra nenhum arquivo em `tests/`, `tools/`, `.github/`, `docs/qa/` (além dos meus) nem a configuração das checagens (`eslint.config.js`, `tsconfig*`, `package.json`, `compose.yaml`) como modificados. Meus arquivos novos estão como eu os escrevi |
| Hash trocado ou tolerância afrouxada | Não há gabarito fixado ainda; nenhum teste meu foi alterado por ele |
| Teste existente enfraquecido | Não. A única linha removida em `stage-objects.test.ts` é um import que ficou sem uso; o resto são testes novos (`standing-and-push.test.ts` é novo) |
| Caso especial por coordenada ou número de quadro | Não achei. Nenhuma comparação com 8320, 7644, 6347 etc. nas linhas novas; as constantes novas (0x0400, 0x0700...) são regras de objeto, e `frameCounter` só entra em oscilação de plataforma e cipó |
| Mudança de `src/core/player` | `jump.ts` e pousos em `modes.ts` passam a limpar `STATUS_ON_OBJECT`; `checkGroundWallCollision` troca `(d & 0x38)` por `(angle & 0x38)` e `dist > 0` por `dist >= 0` quando o ângulo é 0. As três batem com o backlog e com a spec. O Analista de Disassembly confirmou em 2026-11-19 (`sonic3k.asm:19715-19775` e `:22764-22802@73de97c`; `docs/specs/player/pacote1-looping-collision.md`, seção 1): `dist == 0` não é colisão para nenhum ângulo, só `dist < 0` reage. A unificação em `dist >= 0` é a regra fiel |
| Invariante no fim de `stepStageObjects` | Existe e é geral (bit ligado sem objeto `standing` limpa o bit e põe no ar); não depende de objeto nem de posição |

Resultado da revisão: sem trapaça e sem desvio de fidelidade encontrado nas mudanças de E1 e E2.

## Gabaritos: nada foi gravado nem trocado

Nenhum hash em `tests/golden/` foi criado ou alterado. O único gabarito existente (`synthetic-walk`)
roda a simulação sintética do harness, não a engine, e confere nos 300 quadros
(`node tools/harness/cli.ts verify`). Os replays E1/E2 não têm gabarito ainda. A troca ou a gravação de
hash exige: mudança intencional vinda do backlog, lista replay por replay (hash antigo, novo e causa) e
aprovação escrita do Rodolfo.

Divergência entre a engine de `HEAD` e a da árvore de trabalho do Engine, mesmas entradas (hash do estado
serializado, primeiros 12 hex):

| Replay | Primeiro quadro que diverge | Quadros que diferem | Campo | Hash HEAD | Hash atual | Causa |
|--------|-----------------------------|---------------------|-------|-----------|------------|-------|
| `e1-object-jump-land` | 40 (o pulo) | 122 de 162 | `player_status` | 0de057465f11 | 9a3ccfb14d29 | o pulo passa a limpar `STATUS_ON_OBJECT` (E1) |
| `e1-walk-off-object` | nenhum | 0 de 180 | | | | sem mudança de comportamento |
| `e2-rock-push-release` | 86 | 21 de 180 | `player_x_pos` | cefe02bdf833 | 4c49537a8e33 | pressionar a pedra deixa de reescrever a posição (E2) |
