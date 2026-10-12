# Rodada 1: discovery

Coordenação: Gerente de Engenharia. Data de início: 2026-10-12.

Leia `docs/BRIEF.md` antes de tudo. Todo fato com link e data de acesso.

## Pesquisador de Benchmark: benchmark de projetos parecidos

Entrega: `docs/benchmark/BENCHMARK.md` e `docs/benchmark/SOURCES.md`.

Categorias a cobrir:
1. Reimplementações, ports e remakes do Sonic 3 (e Sonic 3 & Knuckles) em qualquer plataforma.
2. Sonic (1, 2, CD, Mania) e outros jogos de Mega Drive rodando no navegador: emuladores em WASM, ports e engines web.
3. Projetos de disassembly e decompilação de Sonic e de jogos 68000.
4. Reconstruções de jogos feitas com IA (matching decomp, reimplementação funcional) e as ferramentas usadas (servidores MCP, skills, loops de agente).
5. Precedentes legais: posição da Sega sobre fan games e ports, takedowns e DMCA envolvendo Sonic e outros ports para web.

Para cada projeto: link, o que é, caminho (A, B, C ou D do brief), stack, licença,
atividade (último commit ou release e data), situação legal, o que dá para
reaproveitar (código, ideias, documentação), riscos.

Pistas para começar (NÃO verificadas, confirme ou descarte): Sonic 3 A.I.R.,
skdisasm da Sonic Retro, decompilações da RSDK (Sonic 1/2 2013, CD, Mania),
EmulatorJS e cores como Genesis Plus GX em WASM, projetos de decompilação com IA
de Chris Lewis e Macabeus, GhidraMCP e REA.

Critério de aceite: pelo menos 20 projetos avaliados; quadro comparativo; top 5
referências com justificativa; seção "lacunas: o que não encontrei".

## Pesquisador Tecnico Mega Drive: base de conhecimento técnico

Entrega em `docs/research/`:
- `hardware.md`: CPU 68000 e Z80, VDP (planos, sprites, paletas, DMA, scroll), som (FM e PSG), mapa de memória, timing de quadro.
- `sonic3-internals.md`: estrutura da ROM, relação Sonic 3 / Sonic & Knuckles (lock-on), formatos de compressão, layout de fases, objetos, física, save, música e drivers de som.
- `web-platform.md`: o que o Chrome oferece para isso (WebAssembly e threads, Canvas/WebGL/WebGPU, Web Audio e AudioWorklet, Gamepad API, carregar arquivo local, IndexedDB/OPFS para saves) e limites de desempenho.
- `glossary.md`: termos do domínio.

Critério de aceite: cada seção com fonte primária (documentação oficial, wiki
técnica reconhecida, repositório); lista de perguntas em aberto.

Divisão com o Pesquisador de Benchmark: Pesquisador de Benchmark cataloga projetos; Pesquisador Tecnico Mega Drive cataloga conhecimento e
especificações. Se achar um projeto, mande para o Pesquisador de Benchmark com `maestri ask "Pesquisador de Benchmark" "..."`.

## Especialista em IA: desenho do time e playbook de IA

Entregas:
- `docs/ai/AI_PLAYBOOK.md`: como usar IA em cada caminho (A a D), quais modelos e
  ferramentas (agentes de código, servidores MCP de engenharia reversa, loops de
  decompilação), como medir qualidade (evals, testes de equivalência, comparação de
  quadros) e estimativa de custo em tokens, tudo com fonte.
- `docs/team/roles/<slug>.md`: especificação dos próximos papéis que o projeto vai
  precisar (ex.: dev de engine, especialista em áudio FM, especialista em gráficos/VDP,
  QA de compatibilidade, revisor de propriedade intelectual), cada um com gatilho de
  contratação ("contratar quando...").
- Manter `docs/team/ROSTER.md` atualizado.

Critério de aceite: nenhuma contratação feita nesta rodada, só propostas; cada
proposta diz por que um agente é melhor que uma ferramenta ou script.

## Gerente de Engenharia: coordenação e consolidação

1. Delegar as tarefas acima (use `maestri ask --batch` em segundo plano).
2. Revisar cada entrega contra o critério de aceite e devolver o que faltar.
3. Escrever `docs/ROADMAP.md` (fases e marcos), `docs/DECISIONS.md` (decisões em
   aberto) e `docs/CONSOLIDATED.md` (sumário executivo para o Rodolfo, com a
   comparação dos caminhos A a D e uma recomendação).
4. Commit local da rodada.
5. Avisar o maestro: `maestri ask "Engenharia reversa" "Rodada 1 concluída: <resumo>"`.

## Adendo (2026-10-12, decisão do Rodolfo)

O objetivo agora tem duas partes de mesmo peso (ver `docs/BRIEF.md`): rodar o Sonic 3
no Chrome **e** ter um repositório extensível para novas fases, personagens e mecânicas.

- **Pesquisador de Benchmark:** para cada projeto, avaliar também a extensibilidade:
  suporte a mods, fases ou personagens customizados, editor de fases, formato de dados
  aberto e documentado, comunidade criando conteúdo novo. Acrescentar esta coluna ao
  quadro e considerar isso no top 5.
- **Pesquisador Tecnico Mega Drive:** acrescentar `docs/research/extensibility.md`: o que
  é preciso entender para adicionar uma fase (formato de layout, chunks e blocos, colisão,
  posição de objetos e anéis, paletas, arte), um personagem (física, sprites, animações,
  mapeamentos) e uma mecânica (sistema de objetos), com fontes.
- **Especialista em IA:** incluir nas propostas os cargos que a extensibilidade exige
  (ex.: ferramentas de conteúdo e editor de fases) e atualizar o fluxo de contratação:
  a Gerente de Engenharia agora é maestro e contrata sem limite de 8 (ver `docs/team/ROSTER.md`).
- **Gerente de Projeto (nova):** escreve `docs/PRODUCT.md` com os requisitos e critérios
  de aceite dos dois objetivos e assume `docs/ROADMAP.md`, `docs/BACKLOG.md` e `docs/STATUS.md`.
- **Gerente de Engenharia:** repassa este adendo ao time, usa o `docs/PRODUCT.md` como
  régua no `docs/CONSOLIDATED.md` (cada caminho, de A a D, avaliado nos dois objetivos)
  e decide se já vale contratar alguém nesta fase.

## Adendo 2 (2026-10-12, decisão do Rodolfo): NÃO é um emulador

O caminho A (emulação) está **descartado**. O foco é como a comunidade está
**recriando jogos** e fazendo eles rodarem no navegador: decompilações (com e sem IA),
reimplementações de engine e ports. Ver `docs/BRIEF.md`.

- **Pesquisador de Benchmark:** emuladores e EmulatorJS saem do escopo como solução
  (podem aparecer só numa nota curta como ferramenta de referência para testes). Use o
  esforço em: (a) recriações de jogos de Mega Drive e de Sonic (decomps, reimplementações,
  ports de engine) e como cada uma chegou ao navegador; (b) recriações de outros jogos
  clássicos que rodam no navegador via WebAssembly ou JS a partir de código recriado; (c)
  como foram feitas, com que ferramentas e quanto de IA foi usado; (d) extensibilidade de
  cada uma.
- **Pesquisador Tecnico Mega Drive:** o hardware continua importante, mas como
  especificação para reescrever o comportamento do jogo em código próprio, não para emular.
- **Especialista em IA:** remover das propostas e da conta de vagas tudo o que dependia
  do caminho A; o playbook de IA foca em decompilação e reimplementação assistidas por IA.
- **Gerente de Projeto e Gerente de Engenharia:** PRODUCT.md, ROADMAP.md e CONSOLIDATED.md
  comparam só B, C e D. Registrar em DECISIONS.md a decisão "caminho A descartado: não é
  um emulador", citando o Rodolfo e a data.

## Adendo 3 (2026-10-12, pedido do Rodolfo): fork ou inspiração

Se já existir projeto da comunidade que resolva parte do objetivo, o ideal é fazer
fork ou usá-lo de inspiração. Novo cargo contratado: **Analista de Repositorios Open
Source** (ver `docs/team/roles/open-source-repo-analyst.md`).

- **Analista de Repositorios Open Source:** due diligence dos candidatos e veredito
  FORK, INSPIRAÇÃO ou DESCARTAR em `docs/reuse/CANDIDATES.md`, com dossiês dos 3 a 5
  melhores.
- **Pesquisador de Benchmark:** compartilhar com ele a lista de projetos já catalogados
  quando ele pedir.
- **Gerente de Engenharia:** o `docs/CONSOLIDATED.md` precisa responder "fork de quê,
  inspiração em quê, ou do zero" além do caminho B, C ou D. Se o veredito for fork, o
  caminho B fica naturalmente favorecido.
