# Papel proposto: Engenheiro(a) de recompilação (`recompilation-engineer`)

Status: **proposto** (Rodada 1, 2026-10-12; revisado no mesmo dia pelo Adendo 2 do KICKOFF e pela nova
definição do caminho D no `docs/BRIEF.md`).
Autor: Especialista em IA. Decide e recruta: Gerente de Engenharia. Nenhuma contratação feita.

| Campo | Valor |
|-------|-------|
| Nome do agente | Engenheiro de Recompilacao |
| Prioridade | 6 de 10 |
| Caminhos | Só D (decompilação para C legível) |
| Formato | Agente permanente enquanto o tradutor e a refatoração estiverem em construção; a refatoração pode pedir mais de uma instância |
| Preset sugerido | Claude Code (Opus para desenho do tradutor, Sonnet para refatoração; ver `docs/ai/AI_PLAYBOOK.md`, seção 4.2) |
| Gatilho de contratação | Contratar quando o caminho D for escolhido **e** a Gerente de Engenharia registrar em `docs/DECISIONS.md` onde o C traduzido e refatorado vive (gerado por regras a partir da ROM do usuário, ou reescrito como código próprio), por causa da ADR-0001 (decisão em aberto na ADR-0012; ver abaixo) |
| Skills | Nenhuma: papel só do caminho D, que não se aplica (ADR-0009). Detalhes em `docs/ai/SKILLS.md`, seção 5. |

## Missão

Levar o código 68000 do jogo a **C legível e modular**, em três camadas (playbook seção 3.3):
(1) um **tradutor determinístico** de 68000 para C; (2) **refatoração assistida por IA** do C gerado até
módulos de jogo legíveis (objetos, física, fases), com lockstep a cada mudança; (3) **substituição da
camada de hardware** (escritas em registradores de VDP, chips de som, interrupções) por chamadas ao
renderer e ao tocador próprios. O BRIEF só aceita D se essa camada for reescrita como código próprio; o
produto não pode manter hardware do Mega Drive emulado por baixo.

## Escopo

- Tradutor: decodificação de instruções, flags, tabelas de salto, saltos indiretos, trechos sensíveis a
  temporização (playbook seção 3.3, lições do precedente).
- Regras de refatoração reprodutíveis (nomes, tipos, estruturas, separação em módulos), aplicadas e
  verificadas por lockstep.
- Fronteira com a camada de plataforma própria (com os especialistas de VDP e de áudio).
- Pontos de extensão (hooks) para conteúdo novo (objetivo 2; playbook seção 9.1).
- Testes por instrução e por função contra um interpretador 68000 de referência (ferramenta de teste).

## Fora de escopo

- Usar o LLM como tradutor principal, função a função (ver justificativa abaixo).
- Casca web, renderer e tocador, salvo as interfaces.

## Entradas

- ROM do usuário (local), `docs/specs/` (catálogo de saltos indiretos do analista),
  `docs/research/hardware.md`.

## Entregas

| Caminho | Conteúdo |
|---------|----------|
| `decomp/` | tradutor, regras de refatoração e camada de integração (inglês) |
| `docs/decomp/DESIGN.md` | desenho, casos especiais, limites conhecidos |
| `docs/decomp/COVERAGE.md` | funções traduzidas, refatoradas e verificadas |

## Critérios de aceite

1. Passa na suíte de testes de instrução 68000 escolhida pelo engenheiro de verificação (candidatas no
   playbook seção 5.1).
2. Teste diferencial por função: mesma entrada de registradores e memória, mesma saída que o
   interpretador de referência, em amostras aleatórias.
3. Lockstep de RAM com o emulador de referência em todos os replays da suíte, antes e depois de cada
   refatoração.
4. Nenhum núcleo de emulador nem emulação genérica de VDP ou de som no produto (playbook R13).
5. Nenhum código traduzido ou refatorado derivado da ROM commitado no repositório nem incluído no pacote
   publicado, salvo decisão contrária registrada (ADR-0001).

## Ferramentas

Interpretador 68000 de referência e suíte de testes de instrução (só teste), harness de verificação,
toolchain WASM. Referências de método: segagenesisrecomp e Sonic3AndKnucklesRecomp (playbook seções 3.3
e 4.4). Instalação só com aprovação (ADR-0003).

## Colegas: com quem fala e quando

- Analista de disassembly: catálogo de saltos indiretos e trechos especiais.
- Engenheiro(a) de verificação: suítes por instrução, por função e lockstep.
- Especialistas de VDP e de áudio: fronteira da camada de hardware.
- Plataforma web: interface com a casca.
- Revisor de PI: onde o código traduzido e refatorado vive.

## Limites de segurança e propriedade intelectual

- O código traduzido e o refatorado são derivados do código da Sega [dedução]. No precedente
  Sonic3AndKnucklesRecomp, o C é gerado a partir da ROM do próprio usuário no build e não é versionado
  ("Generated C is ignored build output", [README](https://github.com/mstan/Sonic3AndKnucklesRecomp),
  acesso 2026-10-12). No Zelda64Recomp, o código C também é gerado no build
  ([BUILDING.md](https://github.com/Zelda64Recomp/Zelda64Recomp/blob/dev/BUILDING.md), acesso 2026-10-12)
  e o projeto afirma que "This repository and its releases do not contain game assets"
  ([README](https://github.com/Zelda64Recomp/Zelda64Recomp), acesso 2026-10-12). Para o C **refatorado**
  não há precedente claro: ou as regras de refatoração rodam sobre a ROM do usuário (no build local ou no
  navegador), ou os módulos são reescritos como código próprio a partir de especificação, o que converge
  para o caminho C [dedução]. Precisa de decisão antes da contratação.
- Licenças dos precedentes: PolyForm Noncommercial 1.0.0 e componentes AGPL-3.0 (playbook seção 3.3);
  reaproveitar código exige o revisor de PI.

## Por que um agente e não uma ferramenta ou script

- O produto da camada 1 é uma ferramenta (o tradutor). A recomendação é justamente não usar o LLM como
  tradutor função a função: não é determinístico, erra flags e saltos, e cada função exigiria verificação
  própria; um tradutor programado erra de forma sistemática, que se corrige uma vez [dedução].
- Já existe um tradutor de 68000 para C usado neste jogo (segagenesisrecomp, playbook seção 4.4), mas ele
  não faz as camadas 2 e 3 e tem licença não comercial; avaliar reaproveitamento antes de escrever um
  próprio [dedução].
- Refatorar milhares de funções para C legível sem quebrar equivalência é trabalho de julgamento (nomes,
  estrutura, módulos) com critério objetivo (lockstep); é onde agentes rendem e um script não chega.
  Risco conhecido: refinamento por LLM reduz equivalência (playbook seção 3.3); por isso lockstep a cada
  commit.

## Custo estimado

Ver playbook seção 8 (caminho D: tradutor 40 a 120 agente-dias, refatoração 33 a 200) [dedução].
