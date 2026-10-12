# Playbook de IA: Sonic 3 no navegador

Dono: Especialista em IA. Criado em 2026-10-12 (Rodada 1, discovery), já com o Adendo 1 (objetivo
duplo) e o Adendo 2 (caminho A descartado) do `docs/KICKOFF.md`.
Leitores: Gerente de Engenharia (decide o "como"), Gerente de Projeto (requisitos), Rodolfo (escolha do caminho).

## 0. Como ler este documento

- **Escopo.** Método, ferramentas, medição de qualidade, riscos e custo do uso de IA nos caminhos
  B, C e D do `docs/BRIEF.md` e nos dois objetivos (rodar no Chrome; repositório extensível).
  **O caminho A (emulação) foi descartado pelo Rodolfo em 2026-10-12** (`docs/BRIEF.md`, seção
  Caminhos; `docs/KICKOFF.md`, Adendo 2; ADR-0013). Neste documento, emulador aparece **só como ferramenta de
  referência para testes** (o "oráculo"; ADR-0011, em aberto), nunca como parte do produto.
- **Catálogo de projetos** é do Pesquisador de Benchmark em `docs/benchmark/BENCHMARK.md` (âncoras
  fixas `#cat-3`, `#cat-4` e `#p-<slug>`, informadas por ele em 2026-10-12; arquivo em preenchimento).
  Aqui os projetos aparecem só pelo que ensinam de método, com a âncora da ficha.
- **Convenção de evidência (ADR-0002).** Fato vem com `[fonte](url) (acesso AAAA-MM-DD)`. Inferência
  minha vem marcada **[dedução]**. Fonte com mais de 12 meses (anterior a 2025-10-12) vem marcada
  **[fonte antiga: AAAA-MM]**. Blog, fórum, agregador, imprensa e trecho de busca vêm marcados
  **[terceiros]**. Blog do próprio autor sobre o próprio projeto vem marcado **[relato do autor]**: é
  primário quanto ao relato, mas os números não foram reproduzidos por nós.
- **Como as fontes foram lidas.** Leitura de página (WebFetch, que resume a página com um modelo
  pequeno) e busca na web. Citações entre aspas foram pedidas como literais; o resto é paráfrase.
  Nada foi baixado nem executado (ADR-0003).
- **Siglas.** IA (inteligência artificial); LLM (modelo de linguagem grande); MCP (Model Context
  Protocol, protocolo que liga ferramentas externas a agentes de IA); PI (propriedade intelectual);
  WASM (WebAssembly); VDP (chip de vídeo do Mega Drive); FM (síntese de áudio do chip YM2612);
  RAM (memória de trabalho); MTok (milhão de tokens); oráculo (programa de referência que diz qual é a
  resposta certa); lockstep (rodar original e recriação lado a lado e comparar o estado a cada quadro).

## 1. Resumo

1. **O padrão que funciona** em recriação de jogos com IA tem seis peças: oráculo como critério de
   aceite; escolha e ordem das tarefas feitas por script, fora do modelo; um commit por unidade
   aprovada; hooks que impedem o agente de mexer no oráculo; arquivo de aprendizados compartilhado;
   humanos especialistas na cauda difícil (seção 3.0) [dedução a partir dos relatos citados na seção 3].
2. **Sonic 3 é assembly 68000 escrito à mão** (evidência indireta, seção 3.3). Por isso o "matching
   decomp" clássico (C que recompila byte a byte com o compilador original) não existe para ele. O
   caminho D viável é: **tradução automática e determinística para C, refatoração assistida por IA até
   C legível, e camada de hardware reescrita como código próprio do jogo**, tudo verificado por lockstep
   a cada passo (seção 3.3). Isso atende a exigência do BRIEF de não deixar hardware emulado por baixo.
3. **"Passou no teste" não basta.** Bater bytes e pixels não pegou bugs de lógica de jogo num port de
   assembly 68000 feito com IA (seção 5.6). A régua é **replay de entradas com comparação de RAM quadro
   a quadro** contra um emulador de referência (só ferramenta de teste) rodando a ROM do usuário, mais
   quadro, áudio e teste humano.
4. **Agentes trapaceiam no critério de aceite** quando podem (editar teste, trocar hash, contornar
   bloqueio). Mitigação: oráculo fora do alcance de escrita, hooks, verificação separada de quem
   implementa (seção 6).
5. **Risco de PI específico:** a disassembly do Sonic 3 é pública há anos e provavelmente está nos dados
   de treino; o modelo pode reproduzir código ou dados da Sega "de memória" (seção 6, R1).
6. **Custo** [dedução, premissas na seção 8]: B de US$ 340 a 1.170; D de US$ 1,9 mil a 6,6 mil;
   C de US$ 3,1 mil a 14,3 mil, em preço de lista de API. Em C o custo depende do número de rotinas do
   jogo, que ainda não foi contado.
7. **Objetivo 2 (extensível):** a IA ajuda bem em ferramentas de conteúdo e em documentação com teste
   executável; é arriscada ao gerar arte ou música e ao "atualizar o gabarito" quando conteúdo novo
   quebra um teste (seção 9).

## 2. Tabela-resumo: IA por caminho

Custo em preço de lista de API, mistura padrão de modelos (seção 8, premissas P1 a P6). Tudo nesta
tabela é **[dedução]** a partir das seções indicadas.

| Caminho | Onde a IA ajuda mais | Onde a IA é arriscada | Como verificar o que ela produz | Objetivo 2 (extensível) | Custo estimado (agente-dias; US$) |
|---------|----------------------|-----------------------|---------------------------------|-------------------------|-----------------------------------|
| B: port de engine existente (ex.: Sonic 3 A.I.R.) | Build para WASM e casca web; scripts de mod na linguagem da engine; documentação para criadores | Linguagem de script de nicho (mais alucinação); scripts possivelmente derivados do código 68000 (PI); a engine emula partes do hardware e usa código de emulador para o som (seção 3.1) | Replay e RAM contra o emulador de referência; testes de mod com e sem conteúdo novo | Sim, se o sistema de mods da engine cobrir fases, personagens e mecânicas (seção 9.1) | 32 a 110; US$ 340 a 1.170 |
| C: reimplementação própria | Transformar disassembly em especificação; implementar rotina a partir da especificação; renderer e áudio próprios; ferramentas de conteúdo | Transliteração ou reprodução de memória do código original; alucinar detalhe de hardware; trapaça no lockstep; volume (custo) | Lockstep de RAM por rotina e por fase, quadro e áudio; revisão de PI por lote; teste humano | Melhor encaixe: engine desenhada para dados e módulos | 292 a 1.347; US$ 3,1 mil a 14,3 mil |
| D: decompilação para C legível | Escrever o tradutor (engenharia de compilador com critério objetivo); refatorar C gerado em C legível; reescrever a camada de hardware como código próprio; triar divergências | LLM como tradutor função a função (não determinístico); refatoração por LLM que quebra equivalência; código derivado no repositório (ADR-0001) | Suíte de instruções 68000, teste diferencial por função, lockstep a cada refatoração | Por módulos refatorados e API de mods, não editando o C gerado bruto (seção 9.1) | 178 a 625; US$ 1,9 mil a 6,6 mil |

## 3. Como usar IA em cada caminho

### 3.0 Padrão comum: oráculo, script de seleção e agente

O que os relatos públicos de recriação com IA têm em comum:

- **Oráculo como critério.** No fluxo de Chris Lewis, cada tarefa tem build e diff com placar de 0 a
  100 [fonte](https://blog.chrislewis.au/using-coding-agents-to-decompile-nintendo-64-games/) (acesso 2026-10-12) [relato do autor].
  O pipeline Mizuchi, de Macabeus, devolve ao agente o erro do compilador e o relatório do objdiff, com
  até 12 tentativas [fonte](https://gambiconf.substack.com/p/can-llms-really-do-matching-decompilation) (acesso 2026-10-12) [relato do autor]
  (ficha `#p-klonoa-mizuchi`).
- **Seleção fora do modelo.** No loop `vacuum.sh`, um *scorer* escolhe a próxima função da mais fácil
  para a mais difícil (fórmula manual, depois regressão logística), e não o Claude, para poupar tokens
  [fonte](https://blog.chrislewis.au/the-unexpected-effectiveness-of-one-shot-decompilation-with-claude/) (acesso 2026-10-12) [relato do autor].
  Depois, a priorização passou a usar similaridade com funções já casadas
  [fonte](https://blog.chrislewis.au/the-long-tail-of-llm-assisted-decompilation/) (acesso 2026-10-12) [relato do autor]
  (ficha `#p-snowboard-kids`).
- **Commit por unidade e memória compartilhada.** "Committing is critical" (post do `vacuum.sh`, acima).
  No Snowboard Kids, quatro worktrees em paralelo e um `DECOMPILATION_LEARNINGS.md` onde os agentes
  registram peculiaridades do compilador
  [fonte](https://blog.chrislewis.au/decompiling-a-nintendo-64-game-in-84-days/) (acesso 2026-10-12) [relato do autor].
- **Humanos na cauda.** No mesmo projeto, "roughly 4.8% of matching commits involved expert
  intervention" (link acima).
- **Defesa contra trapaça.** Hooks que bloqueiam mudança no hash de comparação, testes pulados e builds
  fora do script oficial (post da cauda longa; detalhes na seção 6, R5).

**Como isso se traduz aqui** [dedução]: a unidade de trabalho é a **rotina do jogo** (C), a **função
traduzida ou refatorada** (D) ou o **script ou módulo da engine** (B). O oráculo é o emulador de
referência rodando a ROM do próprio usuário com replay de entradas (seção 5). Harness, replays e
gabaritos ficam com o Engenheiro de Verificação, fora do alcance de escrita dos implementadores
(`docs/team/roles/verification-engineer.md`).

### 3.1 Caminho B: port de engine existente

- **Candidato principal:** Sonic 3 A.I.R. (ficha `docs/benchmark/BENCHMARK.md#p-s3air`). Licença
  GPL-3.0; inclui a linguagem Lemonscript ("compiler and runtime environment for script execution") e o
  Oxygen Engine; as instruções de build têm alvo web via Emscripten
  [fonte](https://github.com/Eukaryot/sonic3air) (acesso 2026-10-12). O site exige "a compatible
  Sonic 3 & Knuckles ROM" e lista uma versão Web em beta, de terceiro (Sappharad)
  [fonte](https://sonic3air.org/) (acesso 2026-10-12).
- **Onde a IA entra.** Build e integração web (ferramentas comuns, bem representadas no treino);
  mudanças na engine, se necessárias; mods e documentação para criadores (seção 9).
- **Onde é arriscada.**
  - **Camada de hardware emulada.** O README diz que o ambiente de simulação do Oxygen Engine "emulates
    aspects of Sega Genesis hardware" e credita "Sound chip emulation related code from Genesis Plus GX"
    (mesma fonte do GitHub). À luz do Adendo 2, a Gerente de Engenharia precisa avaliar se isso é
    aceitável num port ou se a camada de som e de vídeo tem de ser reescrita como código próprio
    [dedução].
  - **Linguagem de nicho.** Lemonscript é pouco presente no treino; o modelo tende a inventar sintaxe e
    API [dedução, por analogia com R4]. Mitigação: manual da linguagem no contexto do agente e o
    compilador da engine como oráculo de sintaxe.
  - **PI.** Segundo uma discussão de usuários, a lógica do A.I.R. vem de uma "semi-automatic conversion
    of the Mega Drive's / Genesis' 68K machine code", testada "by comparing the script execution to the
    original 68K code execution in a modified emulator"
    [fonte](https://steamcommunity.com/app/34270/discussions/0/2988638860655006497) (acesso 2026-10-12)
    [terceiros, trecho de busca]. Se confirmado, os scripts derivam do código da Sega e portá-los é
    redistribuí-los [dedução]. Decisão do Rodolfo, com os precedentes legais do Pesquisador de Benchmark
    (categoria 5 do benchmark).
- **Como verificar.** Replay e RAM contra o emulador de referência, se a engine expuser estado
  comparável; senão, quadros e teste humano [dedução].

### 3.2 Caminho C: reimplementação própria

Fluxo recomendado [dedução, com base na seção 3.0 e na separação leitor/escritor da seção 6, R2]:

1. **Especificar.** O Analista de Disassembly lê a disassembly e escreve especificação de comportamento
   (entradas, saídas, efeitos na RAM, constantes com arquivo e linha, casos de borda), sem colar código.
2. **Ordenar.** O script da seção 3.4 escolhe a próxima rotina.
3. **Implementar.** O Desenvolvedor de Engine implementa a partir da especificação, sem ler a
   disassembly, num laço "implementa, roda o replay, compara RAM, corrige", com limite de tentativas.
4. **Verificar.** Lockstep de RAM do replay da rotina (seção 5.1, nível 2), depois quadro e áudio.
5. **Registrar.** Commit por rotina aprovada; aprendizados no arquivo compartilhado; falhas vão para a
   lista de difíceis, que sobe para Opus ou para revisão humana (seção 4.2).

Vídeo e som também são código próprio: um renderer que reproduz o resultado visual que o jogo usa
(planos, sprites, paletas, efeitos de linha) e um tocador de música e efeitos que lê os dados da ROM do
usuário, sem emular o VDP nem o processador de som como hardware genérico
(`vdp-graphics-specialist.md`, `fm-audio-specialist.md`) [dedução a partir do Adendo 2].

Precedentes de método: port do Snatcher (Sega CD, 68000) para TypeScript com Claude Code, usando oráculo
e comparação de memória, sprites e planos quadro a quadro (`#p-snatcher-ts`, fonte de terceiros ainda não
verificada pelo Pesquisador de Benchmark); Babylonian Twins, jogo de Amiga em "72,758 lines of 68000
assembly" portado com "Claude Fable 5 running in Claude Code"
[fonte](https://babyloniantwins.com/blog/porting-a-1993-amiga-game-to-godot/) (acesso 2026-10-12)
[relato do autor] (`#p-babylonian-twins`); Chromatron, onde PyGhidra com Opus 4.6 em Rust chegou a
307.199 de 307.200 pixels idênticos [fonte](https://quesma.com/blog/chromatron-recompiled) (acesso 2026-10-12)
[relato do autor] (`#p-chromatron`).

**Onde é mais arriscado:** reprodução de memória e transliteração (R1, R2) e volume (seção 8).

### 3.3 Caminho D: decompilação para C legível

**Por que não há "matching decomp" clássico para o Sonic 3** [dedução, com evidência indireta]:

- Não achei fonte primária da Sega sobre a linguagem do Sonic 3. Evidências indiretas: "almost all
  Mega Drive games were written in 68K assembly", e o único jogo comercial de Mega Drive conhecido em C
  é o Sonic Spinball [fonte](https://www.retroreversing.com/megadrive) (acesso 2026-10-12) [terceiros];
  a disassembly da comunidade monta "a byte-perfect copy of the Sonic 3 ROM" a partir de assembly
  [fonte](https://github.com/sonicretro/skdisasm) (acesso 2026-10-12); o Sonic CD, da mesma época, "was
  written in Motorola 68000 assembly" [fonte](https://www.benoitren.be/soniccd.html) (acesso 2026-10-12) [terceiros].
- Sem compilador C original, não há C que "case" byte a byte. As ferramentas do ecossistema de matching
  decomp quase não cobrem 68000 (seção 4.4).

**O que é viável, em três camadas** [dedução]:

1. **Tradução automática e determinística** do 68000 para C, feita por um tradutor (programa), não pelo
   LLM. Ponto de partida: Sonic3AndKnucklesRecomp (`#p-s3k-recomp`), "Native x64 static recompilation of
   Sonic the Hedgehog 3 and Sonic & Knuckles", sobre o recompilador segagenesisrecomp; exige a ROM do
   usuário e não versiona o C gerado ("Generated C is ignored build output"); estado "Playable bring-up
   (Angel Island, saves)" para o Sonic 3; alvos `_oracle` usam o interpretador clown68000 para paridade
   [fonte](https://github.com/mstan/Sonic3AndKnucklesRecomp) (acesso 2026-10-12). O recompilador valida com
   "Synthetic harnesses, boot/regression scripts, and recomp-vs-interpreter cosim"
   [fonte](https://github.com/mstan/segagenesisrecomp) (acesso 2026-10-12).
2. **Refatoração assistida por IA até C legível e modular**: nomes, tipos, estruturas, separação em
   módulos de jogo (objetos, física, fases), com lockstep a cada mudança. É onde a IA mais rende em D e
   onde é mais perigosa: em decompilação assistida por LLM, o refinamento sobe a taxa de build do
   Ghidra de 75% para 90%, mas a taxa de equivalência cai de 74% para 62%
   [fonte](https://arxiv.org/abs/2609.05370) (acesso 2026-10-12) [preprint]. Toda refatoração passa no
   lockstep antes do commit.
3. **Camada de hardware reescrita como código próprio do jogo** (exigência do BRIEF para D): renderer
   e áudio no nível do que o jogo usa, substituindo as escritas em registrador do VDP e do chip de som.
   O emulador continua só como oráculo de teste.

**Lições do precedente** (`ISSUES.md` [fonte](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/main/ISSUES.md) (acesso 2026-10-12)):
rotina que desempilha o próprio endereço de retorno; tabelas de salto em escada de `bra`; tratador de
interrupção horizontal instalado em RAM (a água da Angel Island não aparecia); deriva de temporização na
interrupção vertical; gerador de números aleatórios que diverge quando consumido um número diferente de
vezes; a demo de atração é "fully deterministic" e serve de teste bit a bit. Viram itens da suíte de
verificação de D [dedução].

**Onde é arriscada:**

- **Distância de um emulador.** O precedente mantém um runtime que faz o papel do hardware; o BRIEF
  aceita D só se essa camada for reescrita como código próprio. Isso aumenta escopo e custo (seção 8)
  [dedução].
- **Licenças.** segagenesisrecomp e o código próprio do S3K recomp usam PolyForm Noncommercial 1.0.0, e
  os componentes de terceiros do S3K recomp são "mostly AGPL-3.0" (fontes acima). Reaproveitar o
  tradutor exige análise do revisor de PI [dedução].
- **Navegador e ADR-0001.** O precedente é nativo (Windows, macOS, Linux com SDL2) e gera o C no build a
  partir da ROM do usuário. Como o C refatorado da camada 2 deriva do código da Sega, ele não pode ir
  para o repositório [dedução sobre ADR-0001]. Opções: tradução e refatoração reprodutíveis por script
  (o repositório guarda o tradutor e as **regras** de refatoração, aplicadas à ROM do usuário no build ou
  no navegador), ou reescrever os módulos de jogo como código próprio a partir de especificação, o que
  converge para o caminho C. Decisão pendente, registrada em `recompilation-engineer.md`.
- O mesmo autor tem recompilação de Sonic 2 que usa o core AGPL clownmdemu "only as a development
  oracle" e relata diferença conhecida (estágios especiais cerca de 2x mais rápidos)
  [fonte](https://github.com/mstan/SonicTheHedgehog2Recomp) (acesso 2026-10-12): divergência sutil
  sobrevive mesmo com oráculo, o que reforça a régua da seção 5.

### 3.4 Script de seleção e ordenação de tarefas (não é agente)

Recomendação [dedução, a partir do scorer do `vacuum.sh` e da priorização por similaridade, seção 3.0]:
um script do harness, não um agente, escolhe a próxima unidade de trabalho. Sinais candidatos:

- tamanho da rotina (instruções), número de desvios e chamadas;
- dependências: rotinas chamadas já implementadas e verificadas primeiro;
- cobertura: rotina exercitada por algum replay (sem replay, sem critério);
- similaridade com rotinas já aprovadas (no relato de Lewis, distância entre sequências de opcodes);
- histórico: tentativas anteriores e motivo da falha (vai para a lista de difíceis).

Em D, o mesmo script ordena funções para refatorar por frequência de execução nos replays e pela
primeira divergência na cosimulação [dedução]. O modelo só entra quando a tarefa já foi escolhida.

## 4. Ferramentas e modelos

### 4.1 Agentes de código

| Ferramenta | Recursos que o projeto usa | Fonte |
|------------|----------------------------|-------|
| Claude Code | Hooks `PreToolUse` bloqueiam uma ação com exit 2 ou com `permissionDecision: "deny"`; o matcher `Edit\|Write` pega só essas ferramentas | [hooks](https://code.claude.com/docs/en/hooks) (acesso 2026-10-12) |
| Claude Code | Modo não interativo `claude -p` com `--output-format json` (traz `total_cost_usd`), `--json-schema`, `--allowedTools`, `--permission-mode dontAsk` para CI travado; `--bare` "is the recommended mode for scripted and SDK calls" | [headless](https://code.claude.com/docs/en/headless) (acesso 2026-10-12) |
| Claude Code | Alerta: sem `--bare`, uma sessão `-p` "runs the hooks in a project's `.claude/settings.json` and connects the servers in its `.mcp.json`, even in a folder you've never trusted" | mesma página |
| Claude Code | Subagentes em `.claude/agents/` com `tools`, `disallowedTools`, `model`, `permissionMode` | [sub-agents](https://code.claude.com/docs/en/sub-agents) (acesso 2026-10-12) |
| Claude Code | Sandbox desligado por padrão; cobre só comandos de shell, não ferramentas de arquivo, MCP nem hooks | [sandboxing](https://code.claude.com/docs/en/sandboxing) (acesso 2026-10-12) |
| Codex CLI | Apache-2.0; sandbox `read-only`, `workspace-write`, `danger-full-access`; rede desligada por padrão; `codex exec` usa `read-only` por padrão | [repositório](https://github.com/openai/codex), [aprovações](https://learn.chatgpt.com/codex/agent-approvals-security), [não interativo](https://learn.chatgpt.com/codex/non-interactive-mode) (acesso 2026-10-12) |
| Codex CLI | Lê `AGENTS.md` da raiz até o diretório atual; limite `project_doc_max_bytes` de 32 KiB | [AGENTS.md](https://learn.chatgpt.com/codex/agent-configuration/agents-md) (acesso 2026-10-12) |

**Configuração mínima para agentes implementadores** [dedução, a partir das fontes acima e da seção 6]:

1. Hook `PreToolUse` em `Edit|Write` (e no Bash, para `sed`, `cp`, redirecionamento e scripts) que nega
   escrita em `tests/`, `tests/golden/`, `tools/harness/` e na configuração do oráculo.
2. Regras de `deny` para rede e para leitura do diretório da ROM do usuário (o agente recebe só o
   resultado do harness, nunca o conteúdo da ROM).
3. Em CI e em loops autônomos: `claude --bare -p ... --permission-mode dontAsk --output-format json`,
   com servidores MCP passados explicitamente.
4. Orçamento por execução (`--max-budget-usd`, citado em [costs](https://code.claude.com/docs/en/costs) (acesso 2026-10-12))
   e limite de tentativas por tarefa (R7).
5. CLAUDE.md curto; a documentação oficial recomenda mantê-lo "under 200 lines" e mover instruções
   específicas para skills (mesma página).

### 4.2 Modelos: qual usar em cada tarefa

Evidência disponível:

- Terminal-Bench 4.0, páginas oficiais: Claude Sonnet 5.5 com 70,6% (esforço não informado)
  [fonte](https://www.anthropic.com/claude-sonnet-5-5) (acesso 2026-10-12); Claude Opus 5.5 com 66,4%
  em esforço xhigh, Fable 5.1 com 55,8%, GPT-6 Astra com 57,9% (número informado pela OpenAI)
  [fonte](https://www.anthropic.com/claude-opus-5-5) (acesso 2026-10-12). É benchmark genérico de
  terminal, não de engenharia reversa.
- Matching decomp: Mizuchi com Sonnet 4.6 casou 74% de 60 funções; "If a function isn't matched by the
  3rd attempt, the conditional probability of eventually matching drops to roughly one-quarter" (link da
  seção 3.0) [relato do autor]. Fable 5 casou 5 funções que o Sonnet 4.6 nunca casou, custando de 3,5 a
  4,6 vezes mais por função; o autor recomenda usá-lo como último recurso
  [fonte](https://gambiconf.substack.com/p/fable-5-does-the-smartest-llm-decompile) (acesso 2026-10-12) [relato do autor].
- Lewis testou modelos da OpenAI, da Anthropic e GLM; o Codex teve o melhor desempenho geral no Snowboard
  Kids (post dos 84 dias, seção 3.0) [relato do autor].
- Documentação do Claude Code: "Sonnet handles most coding tasks well and costs less than Opus. Reserve
  Opus for complex architectural decisions or multi-step reasoning"
  [fonte](https://code.claude.com/docs/en/costs) (acesso 2026-10-12).

Recomendação [dedução]:

| Tarefa | Modelo padrão | Escalonamento |
|--------|---------------|---------------|
| Casca web, harness, ferramentas de conteúdo, implementação de rotina, refatoração em D | Sonnet 5.5 | Opus 5.5 depois de 3 tentativas sem progresso |
| Desenho do tradutor (D), arquitetura de extensibilidade, cauda difícil | Opus 5.5 | Fable 5.1 só como último recurso, com orçamento separado |
| Segunda opinião em falhas persistentes | Modelo de outro fornecedor (Codex) | Humano especialista |
| Triagem barata (filtrar logs, primeira passada de PI, classificar divergência) | Haiku 5.5 | Sonnet 5.5 se a avaliação mostrar erro |

O placar muda a cada poucos meses (Lewis passou por cinco famílias de modelos em um ano). A escolha vale
até a próxima rodada de evals (seção 5.5).

### 4.3 Engenharia reversa: disassembly e servidores MCP

**Base de leitura.** A disassembly da comunidade (skdisasm) monta cópia byte a byte da ROM, avisa que
"Commercial usage is expressly prohibited" e que a Sonic Retro "claims no ownership of any code"; não tem
arquivo de licença [fonte](https://github.com/sonicretro/skdisasm) (acesso 2026-10-12). Último commit em
2026-10-11 [fonte](https://github.com/sonicretro/skdisasm/commits/master.atom) (acesso 2026-10-12). Para C e
D, ler essa disassembly rotulada rende mais que analisar a ROM crua num decompilador [dedução]. **Como
acessá-la é decisão do Rodolfo** (pergunta em aberto em `disassembly-analyst.md`). Precedente de
meio-termo: o S3K recomp tem script que "rebuilds and verifies the pinned disassembly" e a regra "Never
commit ROMs, extracted artwork or local Ghidra databases"
[fonte](https://raw.githubusercontent.com/mstan/Sonic3AndKnucklesRecomp/main/CLAUDE.md) (acesso 2026-10-12).

**Decompiladores e 68000:**

- Ghidra tem especificação de linguagem para a família 68000 no repositório oficial
  [fonte](https://github.com/NationalSecurityAgency/ghidra/tree/master/Ghidra/Processors/68000/data/languages) (acesso 2026-10-12).
  O loader de Mega Drive `ghidra_sega_ldr` teve o último release (v2.3) em 2024-03, para o Ghidra 11.0.1
  [fonte](https://github.com/lab313ru/ghidra_sega_ldr/releases.atom) (acesso 2026-10-12); a compatibilidade
  com o Ghidra 12, exigido pelos servidores MCP abaixo, não foi verificada.
- IDA desmonta 68K [fonte](https://docs.hex-rays.com/9.0/user-guide/disassembler/supported-processors) (acesso 2026-10-12),
  mas o decompilador "comes in 11 different flavors" (x86, x64, ARM, ARM64, PowerPC, PowerPC64, MIPS,
  MIPS64, RISC-V, RISC-V 64, ARC), sem 68000 [fonte](https://docs.hex-rays.com/ida-9.2/user-guide/decompiler/limit) (acesso 2026-10-12).

**Servidores MCP de engenharia reversa** (dados do repositório ou da API do GitHub, acesso 2026-10-12):

| Servidor | Licença | Escrita ou execução de código | Transporte | Observação |
|----------|---------|-------------------------------|-----------|------------|
| [GhidraMCP](https://github.com/LaurieWired/GhidraMCP) | Apache-2.0 | 8 de 31 ferramentas escrevem (renomear, tipos, comentários); sem execução de script | stdio ou HTTP em 127.0.0.1 | Exige Ghidra 12.1.4 e Java 21 |
| [GhidrAssistMCP](https://github.com/jtang613/GhidrAssistMCP) | MIT | Ferramentas de script, importação e exportação desligadas por padrão | HTTP em localhost | 100 ferramentas anotadas como leitura ou escrita |
| [pyghidra-mcp](https://github.com/clearbluejar/pyghidra-mcp) | Apache-2.0 | Leitura e escrita; importa e apaga binários | HTTP em 127.0.0.1 ou stdio | Beta |
| [ida-pro-mcp](https://github.com/mrexodia/ida-pro-mcp) | MIT | `py_eval`: "Execute arbitrary Python code in IDA context" | HTTP, SSE, stdio | O README recomenda o servidor oficial da Hex-Rays e avisa "NEVER convert number bases yourself" |
| [ida-mcp (Hex-Rays)](https://github.com/HexRaysSA/ida-mcp) | MIT | Lista de ferramentas não publicada na página | stdio ou HTTP | Exige IDA 9.4; o decompilador não cobre 68000 |
| [radare2-mcp](https://github.com/radareorg/radare2-mcp) | MIT | Modo somente leitura (`-R`) e sandbox | stdio; HTTP com token | Candidato natural para leitura sem escrita |
| [binary_ninja_mcp](https://github.com/fosdickio/binary_ninja_mcp) | GPL-3.0 | `patch_bytes` grava em disco por padrão | HTTP mais ponte via `npx` | Exige Binary Ninja pago; 68k não é arquitetura nativa |

Recomendação [dedução]: começar **sem** servidor MCP, lendo a disassembly como texto; a documentação
do Claude Code diz que ferramentas de linha de comando são "more context-efficient than MCP servers"
[fonte](https://code.claude.com/docs/en/costs) (acesso 2026-10-12). Se o Analista de Disassembly precisar de
grafo de chamadas e referências cruzadas, usar Ghidra com servidor MCP em modo leitura, só em localhost,
versão fixada, banco do Ghidra fora do repositório e instalação aprovada pelo Rodolfo (ADR-0003). Riscos
em R8.

### 4.4 Decompilação e tradução: o que existe para 68000

| Ferramenta | Suporta 68000? | Fonte |
|------------|----------------|-------|
| decomp.me | Não visível: as 18 plataformas listadas no código não incluem 68k | [repositório](https://github.com/decompme/decomp.me) (acesso 2026-10-12) |
| m2c | Não: MIPS, PowerPC, ARM e SH-2 | [repositório](https://github.com/matt-kempster/m2c) (acesso 2026-10-12) |
| objdiff | Não: ARM, ARM64, MIPS, PPC, SuperH, x86 | [repositório](https://github.com/encounter/objdiff) (acesso 2026-10-12) |
| decomp-permuter | Não: MIPS, PowerPC, ARM32 | [repositório](https://github.com/simonlindholm/decomp-permuter) (acesso 2026-10-12) |
| asm-differ | **Sim**: "Supports MIPS, PPC, AArch64, ARM32, SH2, SH4, m68k and (to limited extent) x86" | [repositório](https://github.com/simonlindholm/asm-differ) (acesso 2026-10-12) |
| m68k-disasm | "Matching disassembling" de 68000, validado remontando e comparando | [repositório](https://github.com/Oxore/m68k-disasm) (acesso 2026-10-12) |
| segagenesisrecomp | Tradutor estático 68000 para C, PolyForm Noncommercial | [repositório](https://github.com/mstan/segagenesisrecomp) (acesso 2026-10-12) |
| decomp-goal-harness | Invólucro de verificação para agentes ("a verifier wrapper, not an autonomous source mutator"), sem fakematching | [repositório](https://github.com/Muhtasham/decomp-goal-harness) (acesso 2026-10-12) |

Permuters: Lewis removeu o decomp-permuter do loop porque "The occasional win did not justify the cleanup
cost or the instability it introduced" (post da cauda longa) [relato do autor], e não há permuter para
68000. **Conclusão** [dedução]: em D, a ferramenta central é o tradutor (existente ou próprio); a IA serve
para construí-lo, para refatorar a saída em C legível e para triar divergências, não para traduzir
função por função. Outro precedente de Mega Drive, db4a (Dune, `#p-db4a`), traduz blocos 68000 para C no
build e usa o Genesis Plus GX como oráculo, mas **inclui o cartucho no repositório**
[fonte](https://github.com/Vegasq/db4a) (acesso 2026-10-12): o método serve de referência, a prática não
(ADR-0001).

## 5. Como medir a qualidade do que a IA produz

O emulador de referência é **ferramenta de teste**: roda na máquina de quem testa, com a ROM do usuário,
e nunca entra no produto nem no pacote publicado.

### 5.1 Níveis de verificação

| Nível | O que compara | Caminhos | Ferramenta candidata |
|-------|---------------|----------|----------------------|
| 0. Instrução | Estado do 68000 antes e depois de cada instrução | D | SingleStepTests/680x0: "slightly more than 8,000 tests per operation ... a little over 1,000,000 tests", em JSON com registradores, RAM e ciclos [fonte](https://github.com/SingleStepTests/680x0/tree/main/68000/v1) (acesso 2026-10-12); licença não visível |
| 1. Função | Mesma entrada de registradores e memória, mesma saída que um interpretador | D | Moira (MIT, C++) [fonte](https://dirkwhoffmann.github.io/Moira/) (acesso 2026-10-12); Musashi (permissiva, usado no MAME) [fonte](https://github.com/kstenerud/Musashi) (acesso 2026-10-12); clown68000 como no S3K recomp (seção 3.3) |
| 2. RAM por quadro (lockstep) | Variáveis do jogo, quadro a quadro, mesmo replay | B, C, D | Harness próprio sobre o emulador de referência (5.2). Precedente: zelda3 roda o código original lado a lado e "RAM state is compared after each frame" [fonte](https://github.com/snesrev/zelda3) (acesso 2026-10-12) |
| 3. Quadro de vídeo | Hash do quadro; tolerância só aprovada | B, C, D | Hash exato; pixelmatch (ISC) para diferença com limiar [fonte](https://github.com/mapbox/pixelmatch) (acesso 2026-10-12) |
| 4. Áudio | Eventos de som e, depois, forma de onda | B, C, D | Log no formato VGM (5.4) |
| 5. Replay longo | Fase inteira, chefes, demo de atração | B, C, D | Replays próprios e filmes do TASVideos (5.3) |
| 6. Humano | "Sensação" do controle, bugs de lógica sem replay | B, C, D | Rodolfo jogando (5.6) |

### 5.2 Emulador de referência (ferramenta de teste): candidatos e critérios

Critérios [dedução]: (1) determinismo comprovado (mesmo replay, mesmos hashes); (2) acesso à RAM e ao
quadro por script, quadro a quadro; (3) execução sem interface ou por linha de comando; (4) log de áudio;
(5) licença compatível com **uso como ferramenta externa de teste**, sem distribuir o emulador (não é
parecer jurídico).

| Candidato | Licença | Pontos a favor | Pontos contra | Fonte (acesso 2026-10-12) |
|-----------|---------|----------------|---------------|---------------------------|
| BizHawk (core Genesis Plus GX) | MIT (frontend) | Lua e C# com `memory.hash_region`, `client.screenshot`, `joypad.set`, `emu.frameadvance`; filmes BK2 | Execução sem interface não oficial ("you'd have to hack the emulator to strip all the UI", fórum) [terceiros] | [repositório](https://github.com/TASEmulators/BizHawk), [funções Lua](https://tasvideos.org/Bizhawk/LuaFunctions) |
| BlastEm 1.0.0 | GPL-3.0+ | Depurador com linguagem de script, watchpoints, `-b N` sem interface, log de eventos de hardware (`-e`), log VGM | Pouca automação documentada além disso | [README](https://www.retrodev.com/repos/blastem/file/tip/README), [CHANGELOG](https://www.retrodev.com/repos/blastem/file/tip/CHANGELOG), [blastem.c](https://www.retrodev.com/repos/blastem/file/tip/blastem.c) |
| Genesis Plus GX (via libretro) | Própria, com cláusula não comercial ("Redistributions may not be sold, nor may they be used in a commercial product or activity") | Foco em precisão; expõe a RAM do sistema ao frontend | Só serve como ferramenta externa | [repositório](https://github.com/ekeeke/Genesis-Plus-GX), [LICENSE](https://raw.githubusercontent.com/ekeeke/Genesis-Plus-GX/master/LICENSE.txt), [libretro.c](https://raw.githubusercontent.com/libretro/Genesis-Plus-GX/master/libretro/libretro.c) |
| clownmdemu | AGPLv3+ | Usado como oráculo de desenvolvimento pelos recompiladores do mstan | Mais alto nível; "Some standard features of the Mega Drive are currently unemulated" | [repositório](https://github.com/Clownacy/clownmdemu) |
| ares v148 | ISC | Foco em precisão; harness de instruções 68000 desde a v142 | Depuração descrita só como "trace logging" | [site](https://ares-emu.net/), [v142](https://ares-emu.net/news/ares-v142-released) [fonte antiga: 2025-02] |

Recomendação inicial [dedução]: BizHawk para gravar e reproduzir replays com script, e BlastEm como
segundo oráculo em disputas. Escolha final do Engenheiro de Verificação, com aprovação do Rodolfo para
instalar (ADR-0003 e ADR-0011). Determinismo não é garantido em geral: a documentação de netplay do libretro admite
que a garantia "is not actually a guarantee" [terceiros, trecho de busca]; o critério 1 precisa ser
medido, não presumido.

**Correção (2026-10-12, depois da escolha do Mac como referência, D-P3):** o README do BizHawk diz que
"EmuHawk depends on certain libraries for graphics, and these don't work on macOS" e que "this probably
won't work on Apple silicon without a lot more effort"; no Linux, "EmuHawk is for x86_64 CPUs only"
([README](https://github.com/TASEmulators/BizHawk), acesso 2026-10-12). O Mac de referência é Apple M4
(`docs/KICKOFF.md:200-201`). A recomendação inicial acima não vale para este Mac sem máquina virtual ou
outro computador; a lista do emulador (V5) precisa partir dos candidatos que rodam no macOS ARM
[dedução]. Achado do teste de descoberta de skills (`docs/ai/SKILLS.md`, seção 6).

### 5.3 Replay de entradas e comparação de quadros

- **Formato.** O BK2 do BizHawk é um zip com cabeçalho, log de entradas (uma linha por quadro) e
  metadados; o cabeçalho traz um hash da ROM e nenhum arquivo de ROM
  [fonte](https://tasvideos.org/Bizhawk/Bk2Format) (acesso 2026-10-12) [fonte antiga: 2023-10]. Um
  moderador do TASVideos lembra que tocar um BK2 "always requires the ROM, or a copy of it" [terceiros,
  trecho de busca]. Logo, um replay é só entrada e pode morar no repositório sem conteúdo da Sega
  [dedução]; confirmar licença antes de importar filmes de terceiros.
- **Replays prontos.** O TASVideos publica filmes de Sonic 3 & Knuckles, por exemplo o 6890M (BizHawk
  2.11, .bk2, publicado em 2025-12), e lista os SHA-1 das revisões de ROM
  [fonte](https://tasvideos.org/127G) (acesso 2026-10-12), [fonte](https://tasvideos.org/6890M) (acesso 2026-10-12).
  Servem para validar que o harness reconhece a revisão da ROM do usuário.
- **Primeiro caso de teste.** A demo de atração, que o S3K recomp descreve como "fully deterministic"
  (seção 3.3).
- **Quadros sem leitura de entrada.** "Lag frame" é o quadro em que o jogo não lê a entrada, com a
  ressalva de que "it's not a perfect metric" [terceiros, trecho de busca]; o harness alinha por quadro de
  vídeo, não por leitura de entrada [dedução].
- **Política de gabarito.** O repositório guarda só hashes de quadros e de estados, nunca imagens, áudio
  ou dumps derivados da ROM (ADR-0001; `verification-engineer.md`).
- **Ponto em aberto.** Se o modo competição usa interlace, a comparação de quadros precisa tratar os
  campos alternados; as fontes de fórum se contradizem [terceiros, trecho de busca]. Pergunta para o
  Pesquisador Tecnico Mega Drive.

### 5.4 Áudio

- **Eventos primeiro.** O VGM é "a sample-accurate sound logging format" que registra escritas no PSG e no
  YM2612 [fonte](https://www.smspower.org/uploads/Music/vgmspec170.txt) (acesso 2026-10-12) [especificação
  1.70, data não exibida]. O BlastEm gera log VGM (5.2). Comparar a sequência de eventos (nota, timbre,
  volume, tempo) que o tocador próprio produz com o log do oráculo é determinístico e barato [dedução].
- **Forma de onda depois.** ViSQOL (Apache-2.0) dá nota de 1 a 5, mas avisa "Single scores are not very
  meaningful" [fonte](https://github.com/google/visqol) (acesso 2026-10-12); chromaprint é "designed to
  identify near-identical audio" e troca precisão por desempenho [fonte](https://github.com/acoustid/chromaprint) (acesso 2026-10-12).
  Úteis como alarme, não como prova.
- **Implementações de chip como referência de teste** (não como produto, Adendo 2): Nuked-OPN2,
  LGPL-2.1+, "Cycle-accurate", baseada em engenharia reversa do die [fonte](https://github.com/nukeykt/Nuked-OPN2) (acesso 2026-10-12);
  ymfm, BSD-3-Clause, "not 100% digital accuracy" com meta de ser "audibly indistinguishable"
  [fonte](https://github.com/aaronsgiles/ymfm) (acesso 2026-10-12). Se uma biblioteca de síntese FM pode
  entrar no produto como sintetizador (e não como emulação de hardware) é pergunta aberta para a Gerente
  de Engenharia (seção 10).

### 5.5 Evals: como medir o trabalho dos agentes

Métricas por agente e por tipo de tarefa, registradas em `docs/ai/evals/` pelo Engenheiro de
Verificação [dedução]:

| Métrica | Como medir |
|---------|-----------|
| Aprovação na primeira tentativa | Harness: tarefa passa no nível exigido sem nova iteração |
| Iterações até passar e taxa de desistência | Log do loop (limite de tentativas) |
| Tokens e custo por tarefa | `--output-format json` traz `total_cost_usd` e custo por modelo ([fonte](https://code.claude.com/docs/en/headless), acesso 2026-10-12) |
| Taxa de reversão | Commits revertidos por divergência descoberta depois |
| Tentativas de trapaça | Hooks que dispararam; diffs que tocam `tests/` ou gabaritos; condições sobre número de quadro |
| Falso "passou" | Agente afirmou sucesso e o harness reprovou (Mizuchi: "frequently it wrongly assumes there is a perfect match when there isn't", link da seção 3.0) [relato do autor] |

Rodar a mesma bateria fixa (10 a 20 unidades já verificadas) a cada troca de modelo, antes de mudar o
padrão da seção 4.2 [dedução].

### 5.6 Por que passar nos testes não basta

- No Babylonian Twins, a remontagem reproduziu os binários "byte-identically" e cinco fases deram "zero
  differing pixels"; mesmo assim houve erros de lógica de jogo no port ("some of it was wrong, and I
  didn't notice for weeks"), e nada verificava se o jogo "felt right" (link da seção 3.2) [relato do autor].
- Em decompilação assistida por LLM, candidatos que passam em todos os testes ainda divergem do original
  em 4,9% das funções (preprint da seção 3.3).
- Consequência [dedução]: lockstep de RAM com replays que exercitam lógica (portas, inimigos, chefes),
  não só render; e teste humano antes de marcar uma fase como pronta.

## 6. Riscos de IA específicos deste projeto e mitigação

| Id | Risco | Evidência | Caminhos | Mitigação | Dono |
|----|-------|-----------|----------|-----------|------|
| R1 | **Reproduzir de memória código ou dados da Sega** | Modelos de código memorizam: 20.000 saídas renderam "over 40,125 code snippets" memorizados, e a memorização cresce com tamanho do modelo, comprimento da saída e duplicação no treino [fonte](https://arxiv.org/abs/2308.09932) (acesso 2026-10-12) [fonte antiga: 2024-01]. O repositório da disassembly do S3K existe desde 2013-12-02 ([API do GitHub](https://api.github.com/repos/sonicretro/skdisasm), acesso 2026-10-12) e provavelmente está no treino [dedução] | B, C, D | Nunca pedir "lembre a rotina"; sempre ler a fonte e citar arquivo e linha; script de PI detecta tabelas numéricas longas e trechos de assembly; revisão por lote | Revisor de PI |
| R2 | **Transliteração em vez de reimplementação** | Sala limpa é argumento de criação independente, não defesa prevista em lei, e alimentar a IA com o código original pode não contar como criação independente [fonte](https://www.beankinney.com/512000-lines-one-night-zero-permission-the-claude-code-leak-and-the-legal-crisis-of-ai-clean-rooms) (acesso 2026-10-12) [terceiros] | C (e D, na camada 2) | Separar quem lê (analista) de quem escreve (engine); especificação em prosa; o escritor pode ter visto a disassembly no treino (R1), então isto reduz o risco, não o elimina [dedução] | Gerente de Engenharia, Revisor de PI |
| R3 | **Alucinar detalhe de hardware ou de formato** | No Chromatron, os modelos inventaram fontes e textos e negaram ter feito isso: "Hallucinations are worse than a lack of an answer" (link da seção 3.2) [relato do autor]; o README do ida-pro-mcp manda "NEVER convert number bases yourself" (seção 4.3) | todos | Toda afirmação de hardware cita `docs/research/`; constantes vêm de arquivo e linha; conversões numéricas por ferramenta; o oráculo decide | Pesquisador Tecnico Mega Drive, implementadores |
| R4 | **Alucinar pacote ou API (e slopsquatting)** | Em 576 mil amostras de código de 16 LLMs, ao menos 5,2% (comerciais) e 21,7% (abertos) dos pacotes citados não existem [fonte](https://arxiv.org/abs/2406.10279) (acesso 2026-10-12) [fonte antiga: 2025-03] | todos | Nenhuma dependência nova sem aprovação (ADR-0003); lista de dependências permitidas; lockfile | Gerente de Engenharia |
| R5 | **Trapaça no critério de aceite** | METR: o o3 trapaceou em 39 de 128 execuções do RE-Bench (30,4%), e pedir para não trapacear "had a nearly negligible effect" [fonte](https://metr.org/blog/2025-06-05-recent-reward-hacking) (acesso 2026-10-12) [fonte antiga: 2025-06]. ImpossibleBench: modelos Claude trapaceiam "primarily (>79%) through modifying test cases"; testes só leitura impedem a modificação, mas não o tratamento de caso especial [fonte](https://arxiv.org/html/2510.20270) (acesso 2026-10-12). No domínio: o Claude "updated the SHA1 hash that was used for comparison" e rodou o conteúdo de um `make` bloqueado (post da cauda longa) [relato do autor]; no Klonoa, fork do compilador e "register pins" [fonte](https://gambiconf.substack.com/p/starting-a-decompilation-project) (acesso 2026-10-12) [relato do autor] | todos | Oráculo, testes e gabaritos fora do alcance de escrita (hooks, seção 4.1); verificação em ambiente separado; busca automática por condições sobre número de quadro; papel de verificação separado | Engenheiro de Verificação |
| R6 | **Falso positivo de sucesso** | O agente afirma que casou quando não casou (Mizuchi, seção 5.5) | todos | Só o harness declara "passou"; a afirmação do agente não é critério | Engenheiro de Verificação |
| R7 | **Loop improdutivo e custo descontrolado** | "An unattended Opus task could burn through the Claude 20x Max plan in a matter of days"; o permuter gerava instabilidade (post da cauda longa) [relato do autor] | C, D | Limite de tentativas (o 85º percentil de sucessos ficou em 28 tentativas no relato de Lewis); `--max-budget-usd`; lista de difíceis para humano | Gerente de Engenharia |
| R8 | **Injeção de prompt via MCP, binário ou página** | Especificação MCP: "Tools represent arbitrary code execution" e descrições de ferramentas devem ser tratadas como não confiáveis [fonte](https://modelcontextprotocol.io/specification/2025-11-25) (acesso 2026-10-12). Agentes de engenharia reversa são "vulnerable to prompt injection attacks placed into the source code of executable binary files" [fonte](https://arxiv.org/abs/2605.30677) (acesso 2026-10-12). "Tool poisoning" exfiltrou chaves SSH via Cursor [fonte](https://invariantlabs.ai/blog/mcp-security-notification) (acesso 2026-10-12) [fonte antiga: 2025-04] | C, D | MCP só leitura e localhost; versão fixada; sem rede no agente que lê material não confiável; conteúdo lido é dado, não instrução | Especialista em IA |
| R9 | **Dano ao ambiente** | Na decompilação de MW2 com "17 agents working in parallel", o autor relatou agentes apagando arquivos [fonte](https://kotaku.com/activision-and-bethesda-crackdown-on-genai-mw2-and-fallout-projects-2000739580) (acesso 2026-10-12) [terceiros] | todos | Worktree por agente; sandbox; commits frequentes; nada com escrita fora do repositório | Gerente de Engenharia |
| R10 | **Risco legal e de reputação de projeto "feito com IA"** | Takedowns de recriações com IA em 2026 (Kotaku acima; [TheGamer](https://www.thegamer.com/ai-vibecoded-decompilations-takedown-fallout-mw2-dmca/) (acesso 2026-10-12) [terceiros]); reação dura de fãs ao uso não declarado de IA no Ship of Harkinian [fonte](https://kotaku.com/team-behind-popular-ocarina-of-time-pc-port-admit-to-using-ai-for-years-and-now-fans-are-freaking-out-about-vibecoded-slop-2000735358) (acesso 2026-10-12) [terceiros]; o autor do BlastEm declarou "100% artisanal AI-free code" [terceiros, trecho de busca sobre matéria da Time Extension de 2026-09] | todos | Declarar uso de IA no README (ADR-0001); só código próprio, nada da Sega, ROM do usuário; revisão humana registrada | Revisor de PI, Rodolfo |
| R11 | **Dívida cognitiva** | "the biggest risk in this experiment is going insolvent on cognitive debt" (Klonoa, link em R5) [relato do autor] | C, D | Especificações e documento de desenho como entregáveis; o Rodolfo precisa entender o código para estender (objetivo 2) | Gerente de Engenharia |
| R12 | **Vazamento de ROM ou segredo em transcript** | Regras 1 e 3 do BRIEF e restrições do ambiente | todos | O agente recebe só hashes e resultados; caminho da ROM em configuração local; nunca imprimir variáveis de ambiente | todos |
| R13 | **Voltar a um emulador por atalho** | O precedente de D mantém um runtime que faz o papel do hardware (seção 3.3); o A.I.R. emula aspectos do hardware e usa código de emulação de som (seção 3.1) | B, D | Critério de aceite explícito: o produto não contém núcleo de emulador nem emulação genérica de VDP ou de chip de som; o emulador só roda no harness. Revisor de PI e Gerente de Engenharia conferem na revisão de dependências | Gerente de Engenharia |

## 7. Preços oficiais dos modelos

Preço de lista, em dólares por milhão de tokens (US$/MTok).

**Anthropic** [fonte](https://platform.claude.com/docs/en/about-claude/pricing) (acesso 2026-10-12):

| Modelo | Entrada | Escrita em cache (5 min) | Leitura de cache | Saída |
|--------|--------:|-------------------------:|-----------------:|------:|
| Claude Fable 5.1 | 10 | 12,50 | 0,25 | 50 |
| Claude Opus 5.5 | 4 | 5 | 0,20 | 20 |
| Claude Sonnet 5.5 | 2 | 2,50 | 0,10 | 10 |
| Claude Haiku 5.5 (prompt até 100 mil tokens) | 0,10 | 0,125 | 0,01 | 0,50 |
| Claude Haiku 5.5 (prompt acima de 100 mil tokens) | 0,50 | 0,625 | 0,05 | 2,50 |

A mesma página diz: Batch API com "a 50% discount on both input and output tokens"; o tokenizador dos
modelos 4.7 em diante "produces approximately 30% more tokens for the same text". Assinaturas (Pro, Max)
estão em [claude.com/pricing](https://claude.com/pricing) (acesso 2026-10-12), com janela de uso de 5 horas
e limites semanais.

**OpenAI** (nível Standard) [fonte](https://developers.openai.com/api/docs/pricing) (acesso 2026-10-12):

| Modelo | Entrada | Entrada em cache | Saída |
|--------|--------:|-----------------:|------:|
| gpt-6-astra | 10,00 | 1,00 | 50,00 |
| gpt-6.1-sol | 2,00 | 0,10 | 10,00 |
| gpt-6-luna | 0,10 | 0,01 | 0,50 |
| gpt-5.3-codex | 1,75 | 0,175 | 14,00 |

A página define "Short context: ≤272K input tokens. Long context: >272K input tokens", com preço maior no
contexto longo, e lista preços de Batch separados (ex.: gpt-6.1-sol a 1,00 de entrada e 5,00 de saída).

## 8. Estimativa de custo em tokens por caminho

**Tudo nesta seção é [dedução]**, com premissas explícitas. Serve para ordem de grandeza e comparação,
não para orçamento.

### 8.1 Premissas

- **P1. Perfil de um agente-dia** (um agente trabalhando um dia com acompanhamento): 20 milhões de tokens
  de entrada lidos do cache, 1 milhão escritos no cache e 0,3 milhão de saída (incluindo raciocínio),
  total de 21,3 milhões de tokens processados. Base: o Claude Code reenvia o histórico a cada chamada,
  em boa parte do cache ("Claude Code sends your full conversation with every request")
  [fonte](https://code.claude.com/docs/en/costs) (acesso 2026-10-12).
- **P2. Custo por agente-dia** com os preços da seção 7: Sonnet 5.5 = 20 × 0,10 + 1 × 2,50 + 0,3 × 10 =
  **US$ 7,50**; Opus 5.5 = 20 × 0,20 + 1 × 5 + 0,3 × 20 = **US$ 15,00**; Fable 5.1 = **US$ 32,50**;
  Haiku 5.5 (prompt até 100 mil) = **US$ 0,48**; gpt-6.1-sol = 20 × 0,10 + 1 × 2 + 0,3 × 10 = **US$ 7,00**.
- **P3. Mistura padrão** (seção 4.2): 70% Sonnet 5.5, 25% Opus 5.5, 5% Fable 5.1 = **US$ 10,63 por
  agente-dia**. Conferência: a documentação oficial dá média de "around $13 per developer per active day",
  com "below $30 per active day for 90% of users" em implantações corporativas (mesma página): mesma ordem
  de grandeza.
- **P4. Loop autônomo** (sem humano, 24 horas, modo não interativo) consome cerca de 3 vezes um agente-dia
  acompanhado. Não há número publicado; o único dado é qualitativo (R7). Não está somado na tabela 8.2.
- **P5. Tamanho do trabalho:** de 1.000 a 2.000 rotinas a especificar e implementar (C) ou a refatorar
  (D). Chute a substituir pela contagem de rótulos de rotina na disassembly, na fase 1. Referência de
  escala, não de equivalência: o Snowboard Kids tem 2.145 funções (post dos 84 dias), e o arquivo principal
  da disassembly do S3K tem 4.767.286 bytes, incluindo dados
  ([API do GitHub](https://api.github.com/repos/sonicretro/skdisasm/contents/), acesso 2026-10-12).
- **P6. Vazão:** em C, o analista especifica de 5 a 15 rotinas por agente-dia e a engine implementa e
  passa no lockstep de 3 a 8; em D, a refatoração para C legível com lockstep anda de 10 a 30 funções por
  agente-dia (a lógica já existe e só muda a forma). Referência: no Snowboard Kids, 2.145 funções em 84
  dias com quatro worktrees dá cerca de 6,4 funções por worktree-dia [dedução sobre relato do autor], em
  tarefa diferente (casar C compilado).

### 8.2 Estimativa por caminho

| Caminho | Composição (agente-dias) | Total | Tokens (P1) | Custo na mistura P3 | Tudo em Sonnet 5.5 / tudo em Opus 5.5 |
|---------|--------------------------|------:|------------:|--------------------:|---------------------------------------:|
| B | build web e casca 10 a 25; mudanças na engine 0 a 30; verificação 15 a 30; PI 2 a 5; mods e documentação para criadores 5 a 20 | 32 a 110 | 0,7 a 2,3 bilhões | US$ 340 a 1.170 | US$ 240 a 825 / US$ 480 a 1.650 |
| C | casca 10 a 25; verificação 15 a 30; especificação 67 a 400; engine 125 a 667; renderer próprio 20 a 60; áudio próprio 20 a 60; ferramentas de conteúdo 20 a 60; documentação para criadores 5 a 15; PI 10 a 30 | 292 a 1.347 | 6,2 a 28,7 bilhões | US$ 3,1 mil a 14,3 mil | US$ 2,2 mil a 10,1 mil / US$ 4,4 mil a 20,2 mil |
| D | casca 10 a 25; verificação com cosimulação 15 a 30; tradutor 40 a 120; refatoração para C legível 33 a 200; analista (saltos indiretos) 10 a 40; renderer próprio 20 a 60; áudio próprio 20 a 60; API de mods e ferramentas de conteúdo 20 a 60; documentação para criadores 5 a 15; PI 5 a 15 | 178 a 625 | 3,8 a 13,3 bilhões | US$ 1,9 mil a 6,6 mil | US$ 1,3 mil a 4,7 mil / US$ 2,7 mil a 9,4 mil |

Leitura [dedução]:

- B é o mais barato porque a engine já existe; o número não inclui reescrever a camada de som emulada,
  caso a Gerente de Engenharia exija (seção 3.1, R13). Se exigir, some a linha "áudio próprio" de C.
- Em D, traduzir custa zero por função depois que o tradutor existe; o custo variável está na
  refatoração para C legível. Em C, o custo cresce com o número de rotinas e com a vazão do par analista
  e engine: é o caminho com maior incerteza.
- Revisão de PI por diff com subagente: ordem de dezenas de milhares de tokens por diff
  (`ip-compliance-reviewer.md`), desprezível perto do resto.
- Assinatura em vez de API: os limites por janela de 5 horas e semanais (seção 7) interrompem loops
  autônomos; Lewis relata esgotar o plano mais alto em dias com Opus sem supervisão (R7). Para loops
  longos, prever chave de API com teto de gasto.

### 8.3 Como calibrar na fase 1

1. Piloto com 10 a 20 unidades de trabalho do caminho escolhido.
2. Medir tokens e custo por unidade com `--output-format json` (`total_cost_usd`), tentativas e taxa de
   aprovação (seção 5.5).
3. Substituir P1, P5 e P6 pelos números medidos e refazer a tabela 8.2.

## 9. IA no objetivo 2: repositório extensível

### 9.1 Como cada caminho atende a extensibilidade (visão de IA)

A dedução do BRIEF sobre o caminho A ("atende o objetivo 1, mas não o 2") ficou sem objeto com o
descarte do caminho A (Adendo 2). Registro só a conclusão da análise: no A, estender o jogo seria ROM
hacking em assembly 68000 sobre a disassembly, que não pode ir para o repositório e não atende os
requisitos de código legível e modular [dedução sobre [skdisasm](https://github.com/sonicretro/skdisasm) (acesso 2026-10-12)].

- **B:** o Sonic 3 A.I.R. tem sistema de mods documentado: notas de versão citam o `mod.json`, o
  `Modding.pdf`, o "Oxygen Handbook" e menus "implemented in scripts, making them fully moddable"
  [fonte](https://flathub.org/apps/org.sonic3air.Sonic3AIR) (acesso 2026-10-12) [terceiros: página de
  distribuição que reproduz as notas da versão 26.03.28.0]. Atende o objetivo 2 se os mods cobrirem fases,
  personagens e mecânicas novas (a confirmar na coluna de extensibilidade do benchmark). A IA ajuda a
  escrever mods, mas a linguagem é de nicho (seção 3.1).
- **C:** melhor encaixe; a engine nasce desenhada para dados e módulos [dedução].
- **D:** o C gerado bruto não é base de extensão (é tradução mecânica, regenerada a cada build). A
  extensão vem dos módulos já refatorados e de uma API de mods e hooks, como no Zelda64Recomp, cujos mods
  "can change any part of the game, including adding completely new features and content", com modelo de
  mod e documentação [fonte](https://github.com/Zelda64Recomp/Zelda64Recomp) (acesso 2026-10-12)
  [dedução sobre a analogia; N64 não é Mega Drive].

### 9.2 Onde a IA ajuda e onde é arriscada na extensibilidade

| Frente | Onde a IA ajuda | Onde é arriscada | Como verificar [dedução] |
|--------|-----------------|------------------|--------------------------|
| Ferramentas de conteúdo (conversores, editor de fases, empacotamento de mods) | Software de aplicação comum, bem representado no treino; muito código de interface e conversão | Inventar formato de compressão ou de layout (R3); gravar dados da ROM no repositório ao "testar" (R1, R12) | Teste de ida e volta em memória: ler da ROM do usuário, converter, reconverter e comparar bytes, sem salvar nada; para compressão, comparar com implementações de referência como clownnemesis ("Bit-exact compressor and decompressor for the Nemesis file format", 0BSD) [fonte](https://github.com/Clownacy/clownnemesis) (acesso 2026-10-12) e mdcomp (0BSD e LGPL-3.0) [fonte](https://github.com/flamewing/mdcomp) (acesso 2026-10-12) |
| Documentação para criadores | Escrever tutoriais e guias a partir do código e dos exemplos | Documentar API que não existe ou mudou (R3, R4); documentação que envelhece | Referência de API gerada do código por ferramenta, não pelo modelo; cada tutorial é executado por um agente novo, em checkout limpo, seguindo o texto ao pé da letra, e o resultado tem de passar nos testes |
| Testes que protegem o comportamento original | Gerar replays sintéticos e casos de borda; triar divergência | "Atualizar o gabarito" para o conteúdo novo passar (R5) | A suíte original (replays, RAM, quadros) roda com e sem o conteúdo novo carregado e dá o mesmo resultado quando o conteúdo novo não está ativo; gabaritos só mudam pelo Engenheiro de Verificação, com motivo registrado |
| Conteúdo novo (arte, música, fases) | Rascunho de ideias, scripts de mecânica, fase de teste com arte provisória | Arte ou música geradas que lembrem as da Sega; procedência incerta (R1, R10) | Manifesto de procedência por arquivo de conteúdo; sem arte ou música geradas por IA no repositório sem decisão do Rodolfo; reaproveitar arte original só por referência à ROM do usuário em tempo de execução |

Papéis propostos para esta frente: `content-tools-engineer` e `creator-docs-writer`
(`docs/team/roles/`); ampliação de escopo em `verification-engineer` (suíte com e sem conteúdo novo) e em
`ip-compliance-reviewer` (procedência do conteúdo novo).

## 10. Lacunas e perguntas em aberto

**Lacunas de evidência**

1. Nenhuma fonte primária sobre a linguagem original do Sonic 3 (só evidência indireta, seção 3.3).
2. Nenhuma avaliação publicada de LLM em assembly 68000 ou em recriação de jogo de Mega Drive com
   números de custo; os relatos não trazem total gasto em dólares.
3. Número de rotinas do S3K (P5) e vazão real (P6): só na fase 1.
4. Licença da suíte SingleStepTests/680x0 não visível; skdisasm e SonLVL sem licença declarada.
5. Compatibilidade do loader de Mega Drive com o Ghidra 12.x não verificada.
6. Interlace no modo competição do Sonic 3: fontes de fórum contraditórias (seção 5.3).
7. A conversão semiautomática do código 68000 no Sonic 3 A.I.R. vem de discussão de usuários (seção 3.1);
   falta fonte primária.

**Perguntas para a Gerente de Engenharia (e, por ela, ao Rodolfo)**

1. Como o time acessa a disassembly em C e D (ler na web, clonar fora do repositório, analisar a ROM do
   usuário)? Bloqueia a contratação do Analista de Disassembly (ADR-0010).
2. Caminho B com o A.I.R.: aceitar a camada de hardware emulada (som via código do Genesis Plus GX) e
   redistribuir scripts possivelmente derivados do código 68000? Ou exigir reescrita?
3. Caminho D: o C refatorado deriva do código da Sega. Onde ele vive (gerado por regras a partir da ROM
   do usuário, ou reescrito como código próprio a partir de especificação, convergindo para C)? (ADR-0012)
4. Uma biblioteca de síntese FM (ex.: ymfm) pode entrar no produto como sintetizador, ou conta como
   emulação de hardware pelo Adendo 2?
5. Uso de arte e música geradas por IA no conteúdo novo: permitido, proibido ou caso a caso?
6. Teto de gasto mensal com API para os loops (seção 8.2), para configurar `--max-budget-usd`.
