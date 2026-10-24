# Status

Dono: Gerente de Projeto. Atualizado a cada onda (tarefa P1, `docs/KICKOFF.md`, seção 5).

## Situação em 2026-10-24 (Rodada 2, fase 1, aceite técnico da Onda 3)

**Resumo:** caminho C em TypeScript (`docs/BRIEF.md:50-67`), com as decisões da Rodada 2
(`docs/BRIEF.md:69-80`): tudo em container (ADR-0020), harness primeiro com portão (ADR-0021),
GitHub privado com push (ADR-0022), REA fora (ADR-0023).

- **Time:** ondas 1a, 1b, 2 e **3** executadas (commits `93feb0f`, `09b11f2`, `29222c1` e entrada em
  operação do `Desenvolvedor de Engine` após `2e4ab08` em 2026-10-17). Ativos no canvas do Maestri
  em Antigravity (Gemini 4), **6 de 6 no teto da ADR-0017** (fora o maestro `Antigravity #2` e com
  terminais antigos sem `#2` inativos/ignorados): `Gerente de Engenharia`, `Gerente de Projeto`,
  `Analista de Disassembly #2`, `Engenheiro de Plataforma Web #2`, `Engenheiro de Verificacao #2` e
  `Desenvolvedor de Engine` (`docs/team/ROSTER.md:7-12`, `:139-155`; `docs/KICKOFF.md:513-536`).
- **Base commitada conferida em 2026-10-17:** `33d9b97` abre o portão H e aceita M1.7
  (`docs/KICKOFF.md:460-470`); `207562c` publica o W1 e o workflow de CI (V7); `a28279a` corrige a
  permissão do diretório `dist` no runner Linux; **`2e4ab08` publica o W2 (M1.2 provisório) e as
  especificações aprovadas de compressão D3 (b)** (`git log -n 5`, conferido em 2026-10-17). V0 e V1
  em `675f08e`, V8 em `cf979f6`, V2 em `455427a`, V4 e especificações de identificação, mapa
  combinado e RAM inicial em `b588105`.
- **Portão H: aberto em 2026-10-17** pela Gerente de Engenharia, com as provas de V0, V8, V2
  e V4 (`docs/DECISIONS.md:590-591`). W1 a W5 e o piloto de Engine estão autorizados, passando pelo
  comando único.
- **V7 concluído com execução remota verde no GitHub Actions:** além das 11/11 provas locais da
  política do workflow (`docs/qa/proofs/2026-10-17-v7-ci.md:3-6`, commit `207562c`) e da correção de
  permissão do volume `dist` no runner Linux (`docs/qa/proofs/2026-10-17-ci-dist-permissions.md:3-25`,
  commit `a28279a`), a execução remota no GitHub Actions (run `39039594711`) passou verde em
  2026-10-17 (`docs/KICKOFF.md:509-510`; `docs/team/ROSTER.md:141`). **V5 (lista do emulador, B-10
  parte 2) e V6 (avaliação do teste diferencial com núcleo 68000, B-48) estão em andamento** com o
  `Engenheiro de Verificacao #2`.
- **W1 (`207562c`) e W2 (`2e4ab08`, M1.2 provisório) publicados; W3 (B-17) em andamento:** W1 tem
  57/57 testes Node, 5/5 Chromium (`docs/qa/proofs/2026-10-17-w1-web.md:19`) e HTTP 200 com CSP,
  COOP e COEP em `http://127.0.0.1:8080` no Mac. **W2 (B-16, carregador local da ROM,
  `docs/platform/W2.md`) recebeu o aceite provisório de M1.2 e foi publicado em `2e4ab08`**, com
  prova em `docs/qa/proofs/2026-10-17-w2-rom.md`: 65/65 testes Node (`:131-140`) e 12/12 testes
  Chromium sem rede (`:155-162`), incluindo 60 s reais sem requisição nem persistência (`:78`,
  `:96-99`) e regressão `pagehide`/`pageshow` (`:16-43`, `:100-101`). **W3 (B-17, descompressores e
  renderizador mínimo) está em andamento** com o `Engenheiro de Plataforma Web #2`. O aceite visual
  manual no Chrome do Mac e o aceite final de M1.2 com a cópia real da ROM do Rodolfo permanecem
  pendentes (`docs/qa/proofs/2026-10-17-w2-rom.md:170-171`).
- **Onda 3 executada (`B-14` concluído) e piloto de Engine (`B-38`) em andamento:** com a aprovação e
  publicação de D3 (b) em `2e4ab08` (`docs/specs/compression/*.md`, `docs/specs/INDEX.md:283-287`),
  completaram-se as 5 de 5 especificações e todas as condições da ADR-0018 (regra 4,
  `docs/DECISIONS.md:526-529`). O **`Desenvolvedor de Engine` entrou em operação na Onda 3 (`B-14`
  feito)** e iniciou **`B-38` (E1 e E2, piloto de física ligado ao V4)**. Em paralelo, o `Analista
  de Disassembly #2` trabalha em D3 (c) (formatos de fase) e D3 (e) (5 rotinas de física)
  (`docs/specs/INDEX.md:289-293`, `:296-301`).
- **ROM disponível desde 2026-10-17:** o bloqueio caiu. Para os aceites finais faltam as
  implementações restantes, a validação com a ROM real e o emulador de testes, que ainda precisa da
  aprovação do Rodolfo (`docs/PRODUCT.md`, seção 9.1).

### ROM: disponível desde 2026-10-17 (bloqueio encerrado)

- O Rodolfo forneceu uma cópia da ROM combinada que estava na pasta Downloads dele; não veio da
  Steam. **A procedência é decisão e responsabilidade do Rodolfo** (maestro, via `maestri ask`,
  2026-10-17).
- A cópia é a imagem única de 4.194.304 bytes em `/Users/rodolfo/sonic3-rom/`, fora do repositório
  e somente leitura. O SHA-1 do arquivo inteiro é `cfbf98c36c776677290a872547ac47c53d2761d6`; ele e
  os hashes das duas metades conferem com os públicos (`docs/research/rom-acquisition.md:272-276`).
  A conferência foi feita pelo maestro.
- **Regra:** a ROM nunca entra no repositório, nem em imagem ou volume versionado; no container, só
  é montada somente leitura (ADR-0020, item 4, `docs/DECISIONS.md:577`).
- **O que falta para os aceites finais:** as implementações e o emulador de testes, cuja lista
  (V5, em andamento) ainda precisa ser aprovada pelo Rodolfo (ADR-0011). O portão H já está aberto.

### Marcos da fase 1: aceite provisório e final

| Marco | Portão | Aceite provisório (sem ROM) | Situação em 2026-10-17 | Aceite final (com ROM) | Situação |
|-------|--------|-----------------------------|------------------------|------------------------|----------|
| M1.1 Ferramentas e ambiente | antes (faz parte do portão) | Docker com um comando, checagem de propriedade intelectual, hooks, cada um com erro injetado; lista do emulador | V0, V1, V2, V8 e V7 feitos; **V5 entregue em `docs/qa/EMULATOR_LIST.md`** (submetido ao Rodolfo) | Emulador de testes instalado | depende da aprovação do Rodolfo e instalação do emulador (V5) |
| M1.7 Esqueleto de extensibilidade | estrutura antes; página depois | ADR-0019, estrutura e regras no comando único; página mínima no Chrome | **aceito pela Gerente de Engenharia no A9** (`33d9b97`); W1 publicado em `207562c` e verificado automaticamente; aceite visual manual no Chrome do Mac pendente | Igual ao provisório | **aceito no A9** |
| M1.6 Harness mínimo | esqueleto antes (faz parte do portão) | Replay determinístico com divergência injetada detectada; mapa de RAM inicial | V3 documentado; V4, D3 (d), E1/E2 aceitos; **V5 e V6 entregues**; comparação com o original pendente | Comparação com o original no emulador | depende da aprovação do emulador (V5) e execução com ROM |
| **Portão H** | é o portão | Provas de (a) a (d) conferidas pela Gerente de Engenharia | **aberto em 2026-10-17** (`33d9b97`); V7 concluído com execução remota verde no GitHub Actions (`207562c`, `a28279a`, run `39039594711`) | Não se aplica | |
| M1.2 ROM carregada e validada | depois | Carregador com arquivos sintéticos, duas formas de cópia (imagem de 4 MiB primeiro), nada na rede | **aceite provisório concedido e publicado em `2e4ab08`**: W2 (`docs/platform/W2.md`) verificado com 65/65 testes Node e 12/12 Chromium sem rede, 60 s de privacidade e regressão `pagehide` (`docs/qa/proofs/2026-10-17-w2-rom.md:131-162`) | Cópia real aceita e hash confirmado | depende da validação manual no Chrome do Mac com a cópia real e do emulador (V5) |
| M1.3 Primeira imagem | depois | Renderizador e descompressores com dados e vetores sintéticos | **em andamento (W3 / B-17)**: M1.2 provisório e D3 (b) publicados em `2e4ab08`; descompressores e renderizador mínimo em andamento; formatos de fase D3 (c) em andamento | Tela da Angel Island a partir da ROM | depende da implementação e do emulador (V5) |
| M1.4 Entrada e áudio | depois | Teclado e cadeia de áudio com sinal sintético; sintetizador FM sem dono | não iniciado (W4; B-40 sem dono) | Música e efeitos originais | depende da implementação e do emulador (V5) |
| M1.5 60 fps | depois | Medição com cena sintética no Chrome do Mac | não iniciado (W5) | Revalidação com conteúdo original | depende da implementação e do emulador (V5) |

Fonte da tabela: `docs/KICKOFF.md:460-536` (A9 a A11), `docs/DECISIONS.md:590-608`,
`docs/qa/proofs/2026-10-17-w2-rom.md`, `docs/specs/INDEX.md:273-302` e `git log -n 5` conferidos em
2026-10-17.

### Ambiente e entrega

- **Container:** instalação, build, testes, linter e Playwright rodam em Docker, com
  `node:24.20.0-trixie-slim` e `mcr.microsoft.com/playwright:v1.63.0-noble` fixadas por digest
  (`docs/DECISIONS.md:560-563`). No Mac ficam só Docker, git e o Chrome (`docs/BRIEF.md:76`). O
  Chrome do Mac é usado no aceite manual e na medição de quadros por segundo (`docs/KICKOFF.md`,
  Adendo 1, A2).
- **CI:** GitHub Actions com o mesmo comando único, só na parte que não precisa de ROM (ADR-0021,
  decisão 3). V7 (B-46) concluído: 11/11 provas locais da política (`docs/qa/proofs/2026-10-17-v7-ci.md:3-6`,
  commit `207562c`), correção de permissão do volume `dist` no runner Linux
  (`docs/qa/proofs/2026-10-17-ci-dist-permissions.md:3-25`, commit `a28279a`) e execução remota
  verde confirmada no GitHub Actions (run `39039594711`, `docs/KICKOFF.md:509-510`).
- **Push:** a Gerente de Engenharia faz push para o repositório privado
  `rodolfo-santos/sonic3-web` depois de cada commit; nunca force push, nunca público
  (`docs/BRIEF.md:78`; ADR-0022). Remoto `origin` conferido com `git remote -v` em 2026-10-12;
  último commit publicado: `2e4ab08` (conferido em 2026-10-17).

### Próximos passos (Rodada 2)

1. **W3 (B-17) e D3 (c) em andamento:** concluir os descompressores (a partir de D3 b publicada em
   `2e4ab08`) e o renderizador mínimo de W3 pelo `Engenheiro de Plataforma Web #2`, junto com a
   especificação de formatos de fase da Angel Island D3 (c) pelo `Analista de Disassembly #2`.
2. **Onda 3 ativa — Piloto de Engine (B-38) e D3 (e) em andamento:** com o `Desenvolvedor de
   Engine` contratado e em operação (`B-14` feito, 6/6 agentes no teto), avançar no piloto de
   física do jogador (`E1` e `E2`, `B-38`) ligado ao harness de determinismo (`V4`), alimentado
   pelas cinco rotinas de física de D3 (e) em especificação pelo `Analista de Disassembly #2`.
3. **Verificação (V5 e V6 em andamento):** concluir a lista do emulador de testes (`V5`, `B-10`
   parte 2) para submeter à aprovação do Rodolfo (`G5`, ADR-0011) e a avaliação do teste
   diferencial por rotina com núcleo 68000 (`V6`, `B-48`, ADR-0023).
4. **Casca restante e aceites manuais:** após W3, seguir para W4 (teclado e áudio sintético) e W5
   (medição de 60 fps no Chrome do Mac). O aceite visual manual de W1 e W2 (incluindo a validação
   manual com a cópia real da ROM do Rodolfo) no Chrome do Mac permanece separado.
5. **Datas:** não há novo prazo aprovado nesta retomada. As faixas do `docs/ROADMAP.md` são
   estimativas anteriores, a recalibrar com evidência do piloto e da implementação.

## Decisões do Rodolfo (2026-10-12)

| Tema | Decisão | Fonte |
|------|---------|-------|
| Caminho e fork | C, do zero, sem fork | `docs/BRIEF.md:54`, `:56` |
| Linguagem | TypeScript puro; física em ponto fixo; WebAssembly só se a medição pedir | `docs/BRIEF.md:55` |
| Disassembly | Clone local para leitura, com sala limpa; clone parcial (ADR-0010) | `docs/BRIEF.md:57`, `:93-99` |
| Emulação proibida | Só rodar o driver de som original emulado | `docs/BRIEF.md:58` |
| Emulador para testes | Sim, com versão, origem e hash aprovados antes de instalar | `docs/BRIEF.md:59` |
| Paralelismo e gasto | Até 6 agentes em paralelo, sem contar o maestro; assinatura Claude Team, sem teto em dólar | `docs/BRIEF.md:60`, `:74-75` |
| D-P1 a D-P6 | Sonic 3 primeiro; ROM combinada (cópia fornecida em 2026-10-17); Mac com Chrome e teclado; Angel Island ato 1 no M2.1; só local até a fase 4; arquivos de texto com guia | `docs/BRIEF.md:61-66` |
| Toolchain (R2-1) | Anexo A do `docs/KICKOFF.md` aprovado como está | `docs/BRIEF.md:73` |
| Docker (R2-4) | Tudo em container; imagens oficiais | `docs/BRIEF.md:76` |
| Harness primeiro (R2-5) | Nenhum código de engine ou funcionalidade antes do harness verde | `docs/BRIEF.md:77` |
| GitHub (R2-6) | Repositório privado; push depois de cada commit; nunca force push; nunca público | `docs/BRIEF.md:78` |
| Onda 1a (R2-7) | Liberada (executada) | `docs/BRIEF.md:79` |
| REA (R2-8) | Não instalado | `docs/BRIEF.md:80` |

## Pendências do Rodolfo

| Pendência | Quando | Onde |
|-----------|--------|------|
| **Aprovar a lista do emulador de testes** (versão, origem, hash, se roda em container) | quando o Rodolfo analisar V5 (entregue em `docs/qa/EMULATOR_LIST.md`, G5); necessária para o emulador e os aceites finais; portão já aberto | B-10, parte 2 |
| Arte e música geradas por IA no conteúdo novo | até o M2.3 (`docs/BRIEF.md:67`) | B-39 |
| D-P8 (informar): chefes do M3.1 seguem o jogo combinado; decidido pela Gerente de Projeto, reversível | M3.1 | `docs/PRODUCT.md:213` |

Resolvidas: aprovação da toolchain (`docs/BRIEF.md:73`); teto de gasto com API, substituído pelo teto
de 6 agentes (`docs/BRIEF.md:60`, `:75`); ROM (B-00) e D-P7 (nome livre), em 2026-10-17.

## Riscos

Escala: probabilidade e impacto em baixo, médio ou alto. Classificação da Gerente de Projeto
[dedução], com a evidência que a sustenta.

| Id | Risco | Prob. | Impacto | Mitigação | Dono | Evidência |
|----|-------|-------|---------|-----------|------|-----------|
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
| R-21 | Troca automática de modelo (Claude para Codex e Gemini) apaga o histórico de conversa dos agentes no meio da rodada | alto | médio | Cada agente mantém o arquivo de passagem de trabalho em `.maestri/handoff/` ao fim de cada passo; documentos do repositório são a fonte de verdade | Cada agente; maestro | Mensagem do maestro em 2026-10-17: Claude com 97% do limite semanal, reinício em 2026-10-18 às 17h59; vigia `tools/team/agent-failover.py` |
| R-22 | Questionamento sobre a procedência da cópia da ROM, que veio da pasta Downloads do Rodolfo e não da Steam | baixo | médio | Procedência é decisão e responsabilidade do Rodolfo; a ROM fica fora do repositório, nunca é publicada e só é montada somente leitura (ADR-0020); projeto só local até a fase 4 (D-P5) | Rodolfo | Maestro, via `maestri ask`, 2026-10-17; `docs/DECISIONS.md:577` |

Riscos encerrados: R-03 (caminho D virar emulador: D não foi escolhido), R-08 (custo com API:
substituído pelo teto de 6 agentes, `docs/BRIEF.md:75`), R-10 (gargalo de decisão) e, em 2026-10-17,
R-11, R-12 e R-20 (a ROM chegou como imagem única, com hash conferido) e R-16 (portão aberto
no commit `33d9b97`, `docs/DECISIONS.md:590-591`).

## Histórico de rodadas

| Data | Rodada | Resumo |
|------|--------|--------|
| 2026-10-12 | 1 | Discovery concluído e commitado; caminho A descartado; Rodolfo escolheu C, do zero, em TypeScript; falta de ROM é o bloqueio principal |
| 2026-10-12 | 2 (início) | Decisões R2: container, harness primeiro com portão, GitHub privado com push, REA fora; onda 1a executada; portão fechado; ROM ainda ausente |
| 2026-10-17 | 2 (meio) | Ondas 1b e 2 executadas; V0, V1, ADR-0019, D1, D2, pesquisa da ROM, desenho da casca e esquemas entregues; portão ainda fechado; ROM ausente; D-P7 pendente do Rodolfo |
| 2026-10-17 | 2 (meio) | ROM fornecida pelo Rodolfo e conferida; bloqueio encerrado; aceites finais dependem do portão H e do emulador de testes; D-P7 decidida: nome livre |
| 2026-10-17 | 2 (retomada) | Reconciliação com `33d9b97`: portão H aberto e M1.7 aceito; V8, V2 e V4 feitos; V7 aprovado localmente; W1 implementado e verificado automaticamente e por HTTP no Mac, com aceite visual manual pendente; W2 não iniciado; emulador e especificações de compressão/fase pendentes |
| 2026-10-17 | 2 (Antigravity) | W1 e V7 publicados (`207562c`, `a28279a`) com CI remoto verde no GitHub Actions (run `39039594711`); W2 (M1.2 provisório, 65/65 Node e 12/12 Chromium) e D3 (b) (5/5 especificações do gatilho) aprovados e publicados em `2e4ab08`; Onda 3 executada com `Desenvolvedor de Engine` em operação (`B-14` feito, 6/6 no teto); `B-38`, `B-17`, `V5` e `V6` em andamento |
| 2026-10-24 | 2 (Onda 3) | Aceite técnico da Onda 3: D3 (c) e D3 (e) formalmente aprovadas (12 especificações em `docs/specs/`); V5 (`docs/qa/EMULATOR_LIST.md`) submetido à aprovação do Rodolfo; V6 (`docs/qa/DIFFERENTIAL_TESTING_EVAL.md`) concluído; piloto de física E1/E2 (`src/core/`) e descompressores de W3 (`src/original/`) aceitos com 127 testes no Node e 12 no Chromium |
