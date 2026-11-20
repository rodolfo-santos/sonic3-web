# Time

Atualizado em 2026-10-17 pela Gerente de Engenharia. Tabela inicial: histórico dos terminais Maestri; equipes das retomadas Codex e Antigravity/Gemini 4 ao fim do arquivo.

| Nome | Papel (role no Maestri) | Responsável por | Conectado a | Status |
|----------|-------------------------|-----------------|-------------|--------|
| Engenharia reversa | Maestro | Recruta agentes, cria papéis, fala com o Rodolfo | todos | ativo |
| Gerente de Engenharia | S3 Gerente de Engenharia | Maestro do time de engenharia: contrata, decide o "como" (arquitetura, ADRs), conduz rodadas, revisa entregas, consolida, commits | todos os agentes do time e o maestro | ativo |
| Gerente de Projeto | S3 Gerente de Projeto | O "o quê" e o "quando": requisitos (PRODUCT.md), roadmap, backlog, status, riscos, pacotes de decisão para o Rodolfo | Gerente de Engenharia, Engenheiro de Plataforma Web, maestro | ativo |
| Analista de Disassembly | S3 Analista de Disassembly | Lê a disassembly pelo clone parcial (ADR-0010) e escreve especificações em `docs/specs/` (sala limpa) | Gerente de Engenharia, Engenheiro de Verificacao, Engenheiro de Plataforma Web | ativo desde 2026-10-12 (onda 1a); nesta linha estava o Analista de Repositorios Open Source, dispensado em 2026-10-12 |
| Engenheiro de Plataforma Web | S3 Engenheiro de Plataforma Web | Casca no Chrome: carregador da ROM, renderizador mínimo, áudio, entrada, saves; até o portão do harness, só documentação (ADR-0021) | Gerente de Engenharia, Gerente de Projeto, Engenheiro de Verificacao, Analista de Disassembly | ativo desde 2026-10-12 (onda 1b); nesta linha estava o Especialista em IA, dispensado em 2026-10-12 (volta sob demanda) |
| Engenheiro de Verificacao | S3 Engenheiro de Verificacao | Dono do harness: ambiente Docker, comando único de checagem, hooks, CI, replays e gabaritos (ADR-0021) | Gerente de Engenharia, Analista de Disassembly, Engenheiro de Plataforma Web | ativo desde 2026-10-12 (onda 1a); nesta linha estava o Pesquisador de Benchmark, dispensado em 2026-10-12 |
| Pesquisador Tecnico Mega Drive | S3 Pesquisador Tecnico Mega Drive | Hardware do Mega Drive, internals do Sonic 3, plataforma web | nenhum (dispensado) | dispensado pela Gerente de Engenharia em 2026-10-12 (onda 2), depois de entregar T1 a T3; volta sob demanda |
| Desenvolvedor de Engine | S3 Desenvolvedor de Engine | Núcleo do jogo em TypeScript puro (ponto fixo, física, colisão, objetos, câmera, pontos de extensão), sem ler disassembly (ADR-0010, ADR-0016, ADR-0019) | Gerente de Engenharia, Analista de Disassembly, Engenheiro de Verificacao, Engenheiro de Plataforma Web | ativo desde 2026-10-17 (onda 3, após gatilho 5/5 atendido em `2e4ab08`) |

## Como o time cresce

Regra de nome (decisão do Rodolfo, 2026-10-12): o nome de cada agente no Maestri é o
próprio cargo (ex.: "Gerente de Engenharia"), nunca um codinome. Sem acentos no nome,
para não quebrar o `maestri ask`.

Autonomia de contratação (decisão do Rodolfo, 2026-10-12): a **Gerente de Engenharia
também é maestro** e pode contratar devs e outros cargos quando julgar necessário, sem
pedir aprovação, dentro do teto de 6 agentes em paralelo (ADR-0017). Cada contratação precisa de
justificativa registrada em `docs/team/roles/<slug>.md` e de aviso ao Rodolfo (via
maestro), e agente ocioso deve ser dispensado.

1. A Gerente de Engenharia (ou a Gerente de Projeto) identifica uma lacuna e pede ao Especialista em IA.
2. O Especialista em IA escreve a especificação em `docs/team/roles/<slug>.md` (e avalia se uma
   ferramenta ou script resolveria sem precisar de um novo agente).
3. A Gerente de Engenharia decide e recruta: `maestri role create`, `maestri recruit "<Cargo>" --role "S3 <Cargo>" --dir /Users/rodolfo/sonic3-web`
   e `maestri connect` com os colegas com quem o novo agente vai trabalhar. Enquanto ela
   não tiver o modo maestro ativo no app, pede ao maestro: `maestri ask "Engenharia reversa" "recrutar: docs/team/roles/<slug>.md"`, e ele executa sem pedir aprovação.
4. Agente novo abre pedindo confiança na pasta. Quem recrutou confere que a pasta
   `.maestri/roles/<id>/` só tem os arquivos do papel e confirma com
   `maestri ask "<Cargo>" --raw '\e[B'` e depois `maestri ask "<Cargo>" --raw '\n'`.
5. Atualizar esta tabela.

## Papéis com especificação

Especificação completa em `docs/team/roles/<slug>.md`; método, custos e fontes em
`docs/ai/AI_PLAYBOOK.md`. O caminho A (emulação) foi descartado pelo Rodolfo (ADR-0013):
nenhum papel depende dele, e emulador só aparece como ferramenta de teste (ADR-0011).

### Contratados (justificativa registrada)

| Slug | Nome do agente | Status |
|------|----------------|--------|
| `project-manager` | Gerente de Projeto | contratado pelo maestro em 2026-10-12, ativo |
| `open-source-repo-analyst` | Analista de Repositorios Open Source | contratado pelo maestro em 2026-10-12; dispensado pela Gerente de Engenharia em 2026-10-12 (onda 1a), volta sob demanda |

### Propostos (Rodada 1, revisados pelos Adendos 1 e 2 e pelas decisões das Rodadas 1 e 2)

Status na última coluna. As contratações seguem as ondas da seção "Teto de 6 agentes e ondas"; quem decide e
recruta é a Gerente de Engenharia (ADR-0005), dentro do teto de 6 (ADR-0017). Ordem por prioridade.

| Prioridade | Slug | Nome do agente | Caminhos | Permanente ou sob demanda | Gatilho resumido ("contratar quando...") | Status |
|-----------:|------|----------------|----------|---------------------------|------------------------------------------|--------|
| 1 | `verification-engineer` | Engenheiro de Verificacao | Qualquer (B, C, D) | Permanente na fase 1; vira script quando o harness estabilizar | caminho decidido e emulador de referência aprovado como ferramenta de teste (ADR-0011), antes do primeiro código | contratado pela Gerente de Engenharia em 2026-10-12 (onda 1a) |
| 2 | `web-platform-engineer` | Engenheiro de Plataforma Web | Qualquer (B, C, D) | Permanente | caminho decidido (ADR-0009): atendido | contratado pela Gerente de Engenharia em 2026-10-12 (onda 1b) |
| 3 | `ip-compliance-reviewer` | Revisor de Propriedade Intelectual | Qualquer (risco maior em C e D) | Sob demanda (script + subagente) | vira permanente com C ou D e mais de 5 entregas de código por semana, ou antes de publicar | proposto |
| 4 | `disassembly-analyst` | Analista de Disassembly | C (essencial), D (apoio) | Permanente enquanto houver rotinas a especificar | C ou D decidido e acesso à disassembly decidido (ADR-0010) | contratado pela Gerente de Engenharia em 2026-10-12 (onda 1a) |
| 5 | `engine-developer` | Desenvolvedor de Engine | C (essencial); B (se mudar a engine) | Permanente; mais de uma instância só dentro do teto | esqueleto (M1.7) aceito, 5 especificações aprovadas, vaga no teto e harness verde (ADR-0018, regra 4; ADR-0021) | contratado na onda 3 em 2026-10-17 (`2e4ab08`) |
| 6 | `recompilation-engineer` | Engenheiro de Recompilacao | Só D | Permanente durante tradutor e refatoração | D decidido e decidido onde o C traduzido e refatorado vive (ADR-0012) | não se aplica (caminho C, ADR-0009) |
| 7 | `vdp-graphics-specialist` | Especialista em Graficos VDP | C, D (renderer próprio obrigatório); B só se exigirem reescrever o vídeo | Temporário | C ou D decidido e estado de vídeo da primeira fase disponível | proposto |
| 8 | `fm-audio-specialist` | Especialista em Audio FM | C, D (áudio próprio); B só se exigirem trocar a emulação de som da engine | Temporário | C ou D decidido, primeira fase em lockstep sem som e resposta sobre biblioteca de síntese | proposto |
| 9 | `content-tools-engineer` | Engenheiro de Ferramentas de Conteudo | C, D (objetivo 2); B só se os mods da engine não cobrirem | Permanente na construção; depois sob demanda | caminho decidido, critérios de extensibilidade no PRODUCT.md e primeiro ponto de extensão funcionando | proposto |
| 10 | `creator-docs-writer` | Redator Tecnico para Criadores | B, C, D | Sob demanda (subagente) | vira permanente com fase, personagem e mecânica extensíveis e teste de documentação falhando 2 rodadas seguidas | proposto |

### Quais servem para qualquer caminho e quais dependem do caminho

- **Qualquer caminho (B, C ou D):** 1 (verificação), 2 (plataforma web) e 3 (propriedade intelectual).
- **Dependem do caminho:** 4 e 5 (C), 6 (D), 7 e 8 (C e D; B só por exigência de reescrita),
  9 e 10 (objetivo 2; em B, só se o sistema de mods da engine não bastar).
- **Por objetivo:** 1 a 8 servem ao objetivo 1 (rodar no Chrome); 9 e 10 ao objetivo 2
  (extensível). Os papéis 1, 3, 5 e 6 também têm escopo de extensibilidade (suíte com e sem
  conteúdo novo, procedência do conteúdo, pontos de extensão).

### Teto de 6 agentes e ondas

O tamanho do time não é mais estimado por caminho: vale o teto de 6 agentes do projeto rodando em
paralelo, sem contar o maestro (ADR-0017; `docs/BRIEF.md:60`). Pela contagem que o Rodolfo confirmou, a
Gerente de Engenharia conta, e subagente curto e terminal de outro projeto não contam (R2-2,
`docs/BRIEF.md:74`). Quem entra precisa de vaga, então o time trabalha em ondas, planejadas no
`docs/KICKOFF.md`, seção 3. As estimativas de pico por caminho da Rodada 1 (11 a 13 agentes no
caminho C dispensando o pessoal de discovery) estão no histórico do git, neste arquivo, no commit
`ae135f1`, seção "Tamanho do time por caminho".

| Onda da Rodada 2 | Sai | Entra | Total |
|------------------|-----|-------|:-----:|
| Início | | | 6 |
| 1a (feita em 2026-10-12) | Analista de Repositorios Open Source; Pesquisador de Benchmark | Analista de Disassembly; Engenheiro de Verificacao | 6 |
| 1b (feita em 2026-10-17) | Especialista em IA | Engenheiro de Plataforma Web | 6 |
| 2 (feita em 2026-10-17) | Pesquisador Tecnico Mega Drive | (vaga reservada ao Desenvolvedor de Engine) | 5 |
| 3 (feita em 2026-10-17, `2e4ab08`) | | Desenvolvedor de Engine | 6 |

Fonte das ondas: `docs/KICKOFF.md`, seção 3, e Adendo 1 (A4: I3 entra antes da dispensa do
Especialista em IA). O sintetizador FM (B-40) fica sem dono nesta rodada: para ele entrar, alguém sai ou o
Rodolfo sobe o teto. Contratar acima de 6 é decisão do Rodolfo (ADR-0017).

Dispensar quando ocioso (ADR-0005): quem sai volta sob demanda (sessão pontual ou subagente), quando
houver pergunta e vaga. Fora do time, o Especialista em IA é chamado pela Gerente de Engenharia, que
mantém as skills do projeto enquanto isso (`docs/KICKOFF.md`, seção 4).

### Considerados e descartados como agente (ferramenta, script ou outro papel resolve)

| Necessidade | Por que não é agente | O que usar |
|-------------|----------------------|------------|
| QA de compatibilidade de navegador e dispositivo | Matriz de testes automatizados mais teste manual de controle; o julgamento fica com o papel 1 | Script de testes no Chrome (a escolher, com aprovação) |
| Extração de assets da ROM | Rotina determinística que roda no navegador do usuário; parte do código do produto | Código do produto (conversores do papel 9) |
| Perfil de desempenho | Ferramentas prontas do navegador medem melhor que um agente | Chrome DevTools |
| Gravação de replays de jogo | Precisa de alguém jogando | Humano (Rodolfo) com o emulador de referência, só como ferramenta de teste |
| Integração de emulador no produto | Proibido pelo Adendo 2 (ADR-0013); emulador só como ferramenta de teste do papel 1 (ADR-0011) | Nenhum |
| Escolha e ordenação de funções ou rotinas para os agentes | Precedentes mostram que um script (pontuação por dificuldade e similaridade) faz isso melhor e mais barato que o modelo (playbook seção 3.4) | Script do harness |
| Arquiteto de extensibilidade | Decisão de arquitetura é da Gerente de Engenharia (ADR); pontos de extensão são implementados pelos papéis 5 ou 6, e formatos pelo 9 | Gerente de Engenharia e papéis 5, 6 e 9 |
| Criador de conteúdo novo (fases, personagens, músicas) | É do Rodolfo; arte e música geradas por IA dependem de decisão dele (playbook seção 10) | Rodolfo, com IA só como assistente |
| Referência de API para criadores | Gerada do código por ferramenta; escrita por modelo arrisca API inventada (playbook R3 e R4) | Gerador de documentação da linguagem escolhida |
| Editor de fases no caminho B com mods suficientes | A ferramenta de mods da engine portada resolve | Sistema de mods da engine (playbook seção 9.1) |

## Equipe da retomada no Codex (2026-10-17)

O Rodolfo autorizou continuar o projeto e criar agentes adicionais para engenharia reversa e
implementação, diante do esgotamento da cota dos agentes Claude. Esta sessão usa agentes Codex
coordenados por mensagens da equipe; não está conectada aos terminais do Maestri. A tabela seguinte
registra os papéis desta sessão, separadamente do histórico dos terminais abaixo.

| Papel | Trabalho atual | Separação de responsabilidades |
|-------|----------------|--------------------------------|
| Orquestrador / Gerente de Engenharia | Revisar, decidir contratos, integrar entregas, commit e push | Confere evidências e preserva as decisões do Rodolfo |
| Analista de Disassembly | D3 (b), especificações de compressão; depois formatos de fase | Único agente desta equipe que lê o clone; entrega somente especificações |
| Engenheiro de Plataforma Web | W2, carregador local da ROM; W1 publicado em `207562c` | Implementa a partir das especificações; não lê disassembly |
| Engenheiro de Verificacao | Testes independentes de W2, CI e provas | Dono do harness, configurações e gabaritos; não lê disassembly |

A Gerente de Projeto reconciliou STATUS, BACKLOG e ROADMAP na entrega W1 e volta sob demanda.
A contratação de Engine continua esperando a quinta especificação aprovada (KICKOFF, A9).
O teto aprovado de seis agentes além do maestro permanece; a equipe desta sessão trabalha com
três agentes especializados ativos e o orquestrador. Passagens de trabalho ficam em
`.maestri/handoff/`, para permitir continuidade entre sessões.

## Equipe ativa no Antigravity (Gemini 4) no canvas do Maestri — Onda 3 (2026-10-17)

Após a etapa no Codex e com os commits `a28279a` (run `39039594711`) e `2e4ab08` (W2 e D3 b, run
`39047595712`) verdes no GitHub Actions, a operação no canvas do Maestri em Gemini 4 Argon
(Antigravity) entrou na **Onda 3**. Os terminais antigos sem sufixo `#2` (`Analista de Disassembly`,
`Engenheiro de Verificacao` e `Engenheiro de Plataforma Web`) ficaram sem cota do Claude Code e são
ignorados. Com o gatilho da ADR-0018 (regra 4) integralmente cumprido em `2e4ab08`, o
`Desenvolvedor de Engine` foi recrutado e ativado, completando **6 de 6 agentes ativos** no teto da
ADR-0017 (sem contar o maestro `Antigravity #2`):

| Nome no Maestri | Papel (role no Maestri) | Trabalho atual | Status |
|-----------------|-------------------------|----------------|--------|
| `Antigravity #2` | Maestro | Orquestração no canvas, ponte com o Rodolfo | ativo (fora do teto de 6, ADR-0017) |
| `Gerente de Engenharia` | S3 Gerente de Engenharia | Revisão técnica de V5/V6, D3 (e)/D3 (c), E1/E2 e W3; aceite, ADRs, commit e push | ativo (1/6) |
| `Gerente de Projeto` | S3 Gerente de Projeto | Manutenção de `STATUS.md`, `BACKLOG.md` e `ROADMAP.md` na Onda 3 | ativo (2/6) |
| `Analista de Disassembly #2` | S3 Analista de Disassembly | Especificações D3 (e) (5 primeiras rotinas de física do jogador) e D3 (c) (formatos de fase da Angel Island) | ativo (3/6) |
| `Engenheiro de Verificacao #2` | S3 Engenheiro de Verificacao | Lista do emulador de testes (V5) e avaliação do teste diferencial por rotina (V6) | ativo (4/6) |
| `Engenheiro de Plataforma Web #2` | S3 Engenheiro de Plataforma Web | W3: descompressores (a partir de D3 b aprovada) e renderizador mínimo em 320x224 | ativo (5/6) |
| `Desenvolvedor de Engine` | S3 Desenvolvedor de Engine | E1 e E2: piloto de física do jogador em ponto fixo ligado ao harness de determinismo (V4) | ativo (6/6, contratado na Onda 3) |
| `Especialista em Audio FM` | S3 Especialista em Audio FM | Audio fiel dos SFX a partir dos bancos SMPS da ROM do usuario em tempo de execucao (aneis, spin dash, rocha, pulo, mola) | ativo, contratado em 2026-11-20 pelo Rodolfo/maestro; contagem de agentes a reconferir (teto 6) |

