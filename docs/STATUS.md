# Status

Dono: Gerente de Projeto. Atualizado a cada onda (tarefa P1, `docs/KICKOFF.md`, seção 5).

## Situação em 2026-10-17 (Rodada 2, fase 1, depois da onda 2)

**Resumo:** caminho C em TypeScript (`docs/BRIEF.md:50-67`), com as decisões da Rodada 2
(`docs/BRIEF.md:69-80`): tudo em container (ADR-0020), harness primeiro com portão (ADR-0021),
GitHub privado com push (ADR-0022), REA fora (ADR-0023).

- **Time:** ondas 1a, 1b e 2 executadas (commits `93feb0f`, `09b11f2`, `29222c1`). Ativos:
  Gerente de Engenharia, Gerente de Projeto, Analista de Disassembly, Engenheiro de Plataforma Web
  e Engenheiro de Verificacao (`docs/team/ROSTER.md:7-12`).
- **Entregue e commitado até 2026-10-12** (último commit `84788a1`, `git log`):
  - ADR-0019, arquitetura (`5cb6054`);
  - V0, ambiente Docker, e V1, checagem de propriedade intelectual, provados e revisados
    (`675f08e`; `docs/qa/proofs/`; `docs/KICKOFF.md`, A7);
  - D1, clone parcial, e D2, inventário de rotinas (`25636f8`);
  - pesquisa da ROM T1 a T3 (`84f55f7`, `docs/research/rom-acquisition.md`);
  - desenho da casca e rascunho dos esquemas de conteúdo, com a ADR-0024 (`84788a1`).
- **Em andamento, ainda não commitado em 2026-10-17** (`git status`): V8, comando único (por
  exemplo, `.dependency-cruiser.mjs`), e D3 (a), especificações de identificação e mapa da ROM
  combinada (`docs/specs/rom/`).
- **Portão H: fechado** (`docs/DECISIONS.md:590`). A estimativa era abrir entre 2026-10-16 e
  2026-10-22 (`docs/ROADMAP.md`, "Datas estimadas da fase 1"); ainda está dentro da faixa, mas
  faltam V8, V2, V4 e V7.
- **O principal bloqueio continua a falta de ROM** (`docs/BRIEF.md:62`).

### Bloqueio principal: falta de ROM

- **O quê:** o Rodolfo indicou a ROM combinada Sonic 3 & Knuckles, mas ainda não tem cópia. O
  time não baixa ROM (`docs/BRIEF.md:84`, `:97-98`).
- **Ação de desbloqueio (do Rodolfo), conforme a pesquisa** (`docs/research/rom-acquisition.md:139-152`):
  1. conferir se a biblioteca da Steam dele tem "Sonic 3 & Knuckles" ou "SEGA Mega Drive &
     Genesis Classics". Saíram de venda, mas quem comprou antes continua baixando;
  2. se não tiver, comprar os dois cartuchos usados e um leitor. A compra é decisão dele, e
     instalar programa ou firmware no Mac segue a regra 3;
  3. nunca site de download de ROM.
- **Acompanhamento (P3):** a Gerente de Projeto leva a pergunta da Steam ao Rodolfo, pelo maestro.

### Marcos da fase 1: aceite provisório e final

| Marco | Portão | Aceite provisório (sem ROM) | Situação em 2026-10-17 | Aceite final (com ROM) | Situação |
|-------|--------|-----------------------------|------------------------|------------------------|----------|
| M1.1 Ferramentas e ambiente | antes (faz parte do portão) | Docker com um comando, checagem de propriedade intelectual, hooks, cada um com erro injetado; lista do emulador | em andamento: V0 e V1 feitos; V2 e V5 não iniciados | Emulador de testes instalado | bloqueado: ROM |
| M1.7 Esqueleto de extensibilidade | estrutura antes; página depois | ADR-0019, estrutura e regras no comando único; página mínima no Chrome | em andamento: ADR-0019 feita; V8 em andamento; W1 depois do portão | Igual ao provisório | em andamento |
| M1.6 Harness mínimo | esqueleto antes (faz parte do portão) | Replay determinístico com divergência injetada detectada; mapa de RAM inicial | em andamento: V3 (`docs/qa/VERIFICATION.md`) entregue; V4 e D3 (d) não iniciados | Comparação com o original no emulador | bloqueado: ROM |
| **Portão H** | é o portão | Provas de (a) a (d) e CI conferidas pela Gerente de Engenharia | **fechado**: (a) feito; (b) em andamento; (c), (d) e CI pendentes | Não se aplica | |
| M1.2 ROM carregada e validada | depois | Carregador com arquivos sintéticos, duas formas de cópia (imagem de 4 MiB primeiro), nada na rede | não iniciado (W2); insumos prontos: T3 e D3 (a) em andamento | Cópia real aceita e hash confirmado | bloqueado: ROM |
| M1.3 Primeira imagem | depois | Renderizador e descompressores com dados e vetores sintéticos | não iniciado (W3; depende de D3 b e c) | Tela da Angel Island a partir da ROM | bloqueado: ROM |
| M1.4 Entrada e áudio | depois | Teclado e cadeia de áudio com sinal sintético; sintetizador FM sem dono | não iniciado (W4; B-40 sem dono) | Música e efeitos originais | bloqueado: ROM |
| M1.5 60 fps | depois | Medição com cena sintética no Chrome do Mac | não iniciado (W5) | Revalidação com conteúdo original | bloqueado: ROM |

Fonte da tabela: `docs/ROADMAP.md` v0.6, fase 1; `git log` e `git status` em 2026-10-17.

### Ambiente e entrega

- **Container:** instalação, build, testes, linter e Playwright rodam em Docker, com
  `node:24.20.0-trixie-slim` e `mcr.microsoft.com/playwright:v1.63.0-noble` fixadas por digest
  (`docs/DECISIONS.md:560-563`). No Mac ficam só Docker, git e o Chrome (`docs/BRIEF.md:76`). O
  Chrome do Mac é usado no aceite manual e na medição de quadros por segundo (`docs/KICKOFF.md`,
  Adendo 1, A2).
- **CI:** GitHub Actions com o mesmo comando único, só na parte que não precisa de ROM (ADR-0021,
  decisão 3). Ainda não configurado (V7, B-46).
- **Push:** a Gerente de Engenharia faz push para o repositório privado
  `rodolfo-santos/sonic3-web` depois de cada commit; nunca force push, nunca público
  (`docs/BRIEF.md:78`; ADR-0022). Remoto `origin` conferido com `git remote -v` em 2026-10-12.

### Próximos passos (Rodada 2)

1. **Portão:** terminar V8 e então V2, V4 e V7 (Engenheiro de Verificacao), nessa ordem
   (`docs/KICKOFF.md`, A7, item 5). Depois a Gerente de Engenharia abre o portão (G8).
2. **Sem esperar o portão:** D3 (b) a (e) (Analista de Disassembly); V5, lista do emulador.
3. **Depois do portão:** W1 a W5. Com vaga e gatilho, o Desenvolvedor de Engine (onda 3) e E1.
4. **Rodolfo:** pergunta da Steam (B-00) e D-P7, levadas pela Gerente de Projeto.
5. **Datas estimadas** (`docs/ROADMAP.md`, "Datas estimadas da fase 1"), a recalibrar no piloto:
   portão entre 2026-10-16 e 2026-10-22; casca sintética entre 2026-10-26 e 2026-11-16; aceite
   final sem data.

## Decisões do Rodolfo (2026-10-12)

| Tema | Decisão | Fonte |
|------|---------|-------|
| Caminho e fork | C, do zero, sem fork | `docs/BRIEF.md:54`, `:56` |
| Linguagem | TypeScript puro; física em ponto fixo; WebAssembly só se a medição pedir | `docs/BRIEF.md:55` |
| Disassembly | Clone local para leitura, com sala limpa; clone parcial (ADR-0010) | `docs/BRIEF.md:57`, `:93-99` |
| Emulação proibida | Só rodar o driver de som original emulado | `docs/BRIEF.md:58` |
| Emulador para testes | Sim, com versão, origem e hash aprovados antes de instalar | `docs/BRIEF.md:59` |
| Paralelismo e gasto | Até 6 agentes em paralelo, sem contar o maestro; assinatura Claude Team, sem teto em dólar | `docs/BRIEF.md:60`, `:74-75` |
| D-P1 a D-P6 | Sonic 3 primeiro; ROM combinada (sem cópia ainda); Mac com Chrome e teclado; Angel Island ato 1 no M2.1; só local até a fase 4; arquivos de texto com guia | `docs/BRIEF.md:61-66` |
| Toolchain (R2-1) | Anexo A do `docs/KICKOFF.md` aprovado como está | `docs/BRIEF.md:73` |
| Docker (R2-4) | Tudo em container; imagens oficiais | `docs/BRIEF.md:76` |
| Harness primeiro (R2-5) | Nenhum código de engine ou funcionalidade antes do harness verde | `docs/BRIEF.md:77` |
| GitHub (R2-6) | Repositório privado; push depois de cada commit; nunca force push; nunca público | `docs/BRIEF.md:78` |
| Onda 1a (R2-7) | Liberada (executada) | `docs/BRIEF.md:79` |
| REA (R2-8) | Não instalado | `docs/BRIEF.md:80` |

## Pendências do Rodolfo

| Pendência | Quando | Onde |
|-----------|--------|------|
| **Obter uma cópia legal da ROM combinada**: primeiro conferir a biblioteca da Steam (`docs/research/rom-acquisition.md:139-152`) | assim que possível; destrava o aceite final de M1.1, M1.2 a M1.6, e M2.1 e M2.2 | B-00 |
| Aprovar a lista do emulador de testes (versão, origem, hash, se roda em container) | quando o Engenheiro de Verificacao entregar V5 (G5) | B-10, parte 2 |
| Arte e música geradas por IA no conteúdo novo | até o M2.3 (`docs/BRIEF.md:67`) | B-39 |
| D-P7: nome exibido de fase e personagem do conteúdo novo, livre ou só em inglês (Q9) | antes do validador (B-24); não trava: padrão provisório é texto livre | `docs/PRODUCT.md:212` |
| D-P8 (informar): chefes do M3.1 seguem o jogo combinado; decidido pela Gerente de Projeto, reversível | M3.1 | `docs/PRODUCT.md:213` |

Resolvidas nesta atualização: aprovação da toolchain (`docs/BRIEF.md:73`) e teto de gasto com API,
substituído pelo teto de 6 agentes (`docs/BRIEF.md:60`, `:75`).

## Riscos

Escala: probabilidade e impacto em baixo, médio ou alto. Classificação da Gerente de Projeto
[dedução], com a evidência que a sustenta.

| Id | Risco | Prob. | Impacto | Mitigação | Dono | Evidência |
|----|-------|-------|---------|-----------|------|-----------|
| R-12 | **Sem ROM, a fase 1 não fecha e as fases 2 e 3 não começam** | alto (já acontece) | alto | Aceite provisório de cada marco com dados sintéticos; pesquisa de como obter a cópia legalmente (T1, B-34) | Rodolfo (ação); Gerente de Projeto (acompanhamento, P3) | `docs/BRIEF.md:62` |
| R-16 | Portão fechado segura todo o código da casca: se o harness atrasar, M1.2 a M1.5 atrasam juntos | médio | médio | Itens do portão como P0 (B-42 a B-46); especificações, pesquisa e desenho da casca andam em paralelo | Gerente de Engenharia | `docs/BRIEF.md:77`; ADR-0021 |
| R-17 | Conteúdo da Sega chegar ao GitHub, agora que o repositório tem cópia fora do Mac | baixo | alto | Checagem de propriedade intelectual no comando único, hook `pre-commit`, CI como segunda checagem; repositório nunca público | Gerente de Engenharia (commit e push); Engenheiro de Verificacao (checagens) | ADR-0022, consequências; ADR-0021, decisão 3 |
| R-18 | Aceite automático roda no navegador do container do Playwright, não no Chrome do Mac exigido pelo JOG-11 | médio | baixo | Aceite manual e medição de fps no Chrome do Mac; JOG-11 ajustado no `docs/PRODUCT.md` | Gerente de Projeto | `docs/KICKOFF.md`, Adendo 1, A2 |
| R-19 | Minutos de CI do plano da conta acabarem | baixo | baixo | Execuções curtas; CI em push na `main` e sob demanda. O plano da conta do Rodolfo não foi conferido | Gerente de Engenharia | ADR-0021, decisão 3 (2.000 minutos por mês no GitHub Free para repositório privado, [GitHub Docs](https://docs.github.com/en/billing/concepts/product-billing/github-actions), acesso 2026-10-12, citado pela Gerente de Engenharia) |
| R-13 | Clone completo da disassembly traria arquivos com o tamanho das ROMs e executáveis | médio | alto | Clone parcial sem blobs, só `*.asm` e documentação, num commit fixo (ADR-0010) | Gerente de Engenharia | `Split/s3.bin` e `Split/sk.bin` com 2.097.152 bytes cada e 6 `.exe` na árvore da skdisasm (`gh api repos/sonicretro/skdisasm/git/trees/HEAD?recursive=1`, acesso 2026-10-12) |
| R-14 | Código feito antes da paridade precisa ser refeito quando a ROM chegar | médio | médio | Piloto de física limitado a 10 a 20 unidades; exemplos do kit só depois da engine | Gerente de Engenharia | `docs/ai/AI_PLAYBOOK.md`, seção 8.3; `docs/ROADMAP.md`, princípio 6 |
| R-15 | Sintetizador FM sem dono na Rodada 2 atrasa o áudio original | médio | médio | Entra quando abrir vaga no teto de 6 agentes; cadeia de áudio tem dono (W4) | Gerente de Engenharia | Teto em `docs/BRIEF.md:60`; `docs/KICKOFF.md`, seção 3 |
| R-01 | Pedido de remoção (takedown) ou problema jurídico, maior por depender da disassembly | médio | alto | REG-01, ROM sempre do usuário, sala limpa e clone parcial (ADR-0010), repositório privado e só local até a fase 4 (D-P5) | Gerente de Engenharia | Takedowns de 2026 em `docs/BRIEF.md:88-92` |
| R-02 | Licença de código de terceiros contamina o projeto | baixo | médio | Código próprio do zero (ADR-0015); regras de estudo sem copiar código; inventário de licenças | Gerente de Engenharia | `docs/reuse/CANDIDATES.md`, seção 5 |
| R-04 | Extensibilidade fica para depois sob pressão de "fazer rodar" | médio | alto | Estrutura e regras do M1.7 dentro do portão; esquemas (B-24) logo depois; M2.3 com critério de saída | Gerente de Projeto | Objetivos de mesmo peso (`docs/BRIEF.md:12-13`) |
| R-05 | Escopo grande no caminho C: ninguém recriou o Sonic 3 em TypeScript; física idêntica, volume de objetos e áudio FM são os pontos difíceis | alto | alto | Primeira entrega pequena (M2.1); verificação quadro a quadro; reavaliação ao fim da fase 2 | Gerente de Engenharia (execução), Gerente de Projeto (escopo) | `docs/CONSOLIDATED.md:16-24` |
| R-06 | Agentes de IA "passam" nos testes alterando os testes ou o ambiente | médio | alto | Engenheiro de Verificacao dono do harness e da configuração das checagens; hooks impedem quem implementa de editar (ADR-0021, decisão 2) | Gerente de Engenharia | `docs/team/roles/verification-engineer.md:168`; `docs/ai/AI_PLAYBOOK.md`, seção 6 |
| R-07 | Testes de paridade precisam da ROM local, então não rodam no CI | alto | médio | CI só com a parte sem ROM (EXT-07); paridade roda no Mac quando houver ROM | Gerente de Engenharia | ADR-0001; ADR-0021, decisão 3 |
| R-09 | Documentos desalinhados depois de mudanças (o BRIEF foi renumerado três vezes em 2026-10-12) | médio | baixo | Cada dono reconfere citações de linha ao mudar um documento citado | Gerente de Projeto | Citações do BRIEF deslocadas pela Gerente de Engenharia e conferidas pela Gerente de Projeto em 2026-10-12 |
| R-11 | A forma da cópia que o Rodolfo conseguir (imagem única ou dois arquivos) não bater com a que o carregador espera | baixo | médio | Pesquisa feita: as duas formas viram a mesma imagem; carregador aceita as duas, imagem de 4 MiB primeiro (`docs/research/rom-acquisition.md:154-166`) | Gerente de Projeto | [oxygenproject.json:8-9](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/oxygenproject.json#L8-L9) e [sonic3air.org](https://sonic3air.org/) (acesso 2026-10-12) |
| R-20 | O Rodolfo não ter a compra na Steam, e o caminho por cartuchos usados e leitor levar semanas (compra, entrega, possível instalação de programa no Mac) | médio | alto | Perguntar primeiro sobre a Steam; aceites provisórios seguem sem ROM; leitor que exija instalação passa pela regra 3 | Rodolfo (ação); Gerente de Projeto (P3) | Steam fora de venda e alternativa por cartucho (`docs/research/rom-acquisition.md:26-41`, `:139-152`) |
| R-21 | Troca automática de modelo (Claude para Codex e Gemini) apaga o histórico de conversa dos agentes no meio da rodada | alto | médio | Cada agente mantém o arquivo de passagem de trabalho em `.maestri/handoff/` ao fim de cada passo; documentos do repositório são a fonte de verdade | Cada agente; maestro | Mensagem do maestro em 2026-10-17: Claude com 97% do limite semanal, reinício em 2026-10-18 às 17h59; vigia `tools/team/agent-failover.py` |

Riscos encerrados: R-03 (caminho D virar emulador: D não foi escolhido), R-08 (custo com API:
substituído pelo teto de 6 agentes, `docs/BRIEF.md:75`) e R-10 (gargalo de decisão).

## Histórico de rodadas

| Data | Rodada | Resumo |
|------|--------|--------|
| 2026-10-12 | 1 | Discovery concluído e commitado; caminho A descartado; Rodolfo escolheu C, do zero, em TypeScript; falta de ROM é o bloqueio principal |
| 2026-10-12 | 2 (início) | Decisões R2: container, harness primeiro com portão, GitHub privado com push, REA fora; onda 1a executada; portão fechado; ROM ainda ausente |
| 2026-10-17 | 2 (meio) | Ondas 1b e 2 executadas; V0, V1, ADR-0019, D1, D2, pesquisa da ROM, desenho da casca e esquemas entregues; portão ainda fechado; ROM ausente; D-P7 pendente do Rodolfo |
