# AIZ1 E1/E2: testes de aceite escritos antes do conserto

Dono: Engenheiro de Verificacao. Origem: `docs/qa/BACKLOG-REFINAMENTO-AIZ1.md`, itens E1 e E2 (lote 1).
Data: 2026-11-19. Estado do código de jogo: working tree com mudanças ainda não commitadas em
`src/core/objects/` e `src/original/` (não tocadas por mim).

> Correção posterior (2026-11-19): o item E1c abaixo media o trecho errado. Ver
> `2026-11-19-aiz1-e1c-premissa-do-looping.md`.

## Arquivos

| Arquivo | O que é |
|---------|---------|
| `tests/harness/aiz1-e1-e2.test.ts` | 14 testes: 8 sintéticos (sempre rodam) e 6 sobre a AIZ1 real (só com ROM em `/rom`, somente leitura; sem ROM aparecem como `skipped`, nunca como aprovados) |
| `tests/harness/aiz1-sim.ts` | Simulação de quadro completo, na mesma ordem do laço de `web/main.ts` (jogador, path swap, objetos), e o invariante `onObjectViolation` |
| `tests/replays/e1-object-jump-land.replay`, `e1-walk-off-object.replay`, `e2-rock-push-release.replay` | Entradas (só botões por quadro, formato `sonic3-web-replay/1`) das cenas sintéticas |

Gabaritos: nenhum hash fixado ainda, de propósito. Um hash tirado agora gravaria o comportamento com
defeito. O determinismo (mesmo replay, mesmos hashes por quadro) já é testado por comparação entre duas
execuções. Depois do conserto e da minha revisão, fixo os hashes em `tests/golden/`.

## O que cada teste exige

| Item | Teste | Exigência |
|------|-------|-----------|
| E1 | pulo a partir de objeto e pouso no terreno | `STATUS_ON_OBJECT` nunca fica ligado sem objeto `standing` sob Sonic; o pulo limpa o bit; termina com os pés no chão |
| E1 | sair pela borda do objeto | Sonic cai até o chão; nunca anda no vazio |
| E1 | objeto fora da janela de câmera com Sonic em cima | o bit não fica órfão |
| E1 | mola horizontal disparada em cima de objeto | Sonic não fica "em solo" 32 px acima do chão |
| E1 | andar sobre o objeto segurando para a direita | Sonic avança (sem congelar) |
| E1 AIZ1 | 4 replays de pulos periódicos entre X=6900 e 7900, mais 6 replays pseudoaleatórios de 3000 quadros | bit nunca órfão; em solo sem objeto, a sonda de chão acha terreno sob os pés (±14 px) |
| E1c AIZ1 | velocidades 0x0400, 0x0500, 0x0600 e 0x0700 a partir de X=5500 | Sonic não sai da pista no ar entre X=6250 e 6600 e chega ao solo com X>=6700 em até 400 quadros |
| E2 | empurrar a pedra, soltar, afastar | PUSHING limpa em até 2 quadros ao soltar, não volta ao se afastar, Sonic se afasta |
| E2 | pressionar a pedra parada por 20 quadros | `playerXPos` (com subpixel) não muda de um quadro para o outro |
| E2 | contato com sobreposição zero e penetração de 1 px | zero não reescreve posição nem liga PUSHING; 1 px é empurrado para fora |
| E2 AIZ1 | pedra X=8320 (Y=1092) | sem reescrever a posição em repouso; PUSHING limpa em até 2 quadros; nunca 3 quadros seguidos presos após soltar |

## Saída real (antes do conserto)

Comando único, `sh tools/check/check.sh`, metade Node (sem ROM): todas as etapas passam menos os testes.

```
✖ E1 synthetic: horizontal spring fired while standing on an object does not strand Sonic above the floor
✖ E2 synthetic: pressing into a rock for 60 frames neither jitters the position nor needs a release to move away
ℹ tests 332 / pass 325 / fail 2 / skipped 5
FAIL tests (exit 1) ... check: failed
```

Com a ROM montada (`docker compose --profile web run --rm --no-deps --entrypoint node web --test tests/harness/aiz1-e1-e2.test.ts`): 14 testes, 10 passam, 4 falham:

```
grounded in the void: feet y=468, floor y=500 (frame 14 x=1010 y=449 status=0x0 gvel=2560)
resting against the rock must not move Sonic (frame 100 x=975 y=481 status=0x0 gvel=36)
resting against the rock must not rewrite xPos (frame 90 x=8295 y=1084 status=0x0 gvel=12)
speed 0x400: left the loop track in the air (frame 135 x=6347 y=1061 status=0x2 gvel=2540)
```

## Leitura honesta dos resultados

- **Vermelhos reais:** mola horizontal que deixa Sonic em "solo" no vazio (E1); reescrita de `xPos` a cada quadro ao pressionar a pedra, nas cenas sintética e AIZ1 (E2, sintoma do subpixel zerado); looping perdido a 0x0400 (E1c).
- **Já verdes, e por isso só guardas de regressão:** pulo e saída pela borda com objeto, objeto fora da janela de câmera, zero de sobreposição, os replays pseudoaleatórios. O bit órfão do backlog não aparece nesses caminhos com o código de hoje; ele aparece pela mola horizontal. Não afirmo que o diagnóstico de `jump.ts:97` e `modes.ts:635` esteja errado: afirmo que meus replays não o exercitam. Se o Desenvolvedor de Engine souber um caminho concreto, me diga e eu acrescento o replay.
- **Limite da evidência de E1c:** o critério "não sai da pista no ar entre X=6250 e 6600" vem da afirmação do maestro de que 0x0400..0x0700 completam o looping com a ROM e dos meus traços do código atual (Sonic no ar com `gvel=2540` em X=6347 e ângulo 0xC4). Não tenho a referência original por quadro (ADR-0018). Só 0x0400 foi reportado vermelho até aqui porque o teste para no primeiro erro; os outros três (0x0500, 0x0600 e 0x0700) saem do ar no mesmo trecho nos meus traços.
- **Achado extra, fora do pedido:** em X=7434 Sonic fica parado sobre o objeto de X=7432 (id 8, espinhos) segurando direita para sempre (`status 0x08`, X constante). É o mesmo tipo de trava de E2; não escrevi teste porque não sei qual é o comportamento original.
- **ROM:** os testes com ROM imprimem só inteiros de estado (posição, status). Nenhum quadro, tile ou trecho de dado entra em log ou no repositório. O hook `rom-only` bloqueou, com razão, um `ls` na pasta da ROM que tentei; o resto leu a ROM só pelo container com montagem somente leitura.
