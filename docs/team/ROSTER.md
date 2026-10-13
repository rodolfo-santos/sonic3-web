# Time

Atualizado em 2026-10-12. Dono deste arquivo: Especialista em IA.

| Nome | Papel (role no Maestri) | Responsável por | Conectado a | Status |
|----------|-------------------------|-----------------|-------------|--------|
| Engenharia reversa | Maestro | Recruta agentes, cria papéis, fala com o Rodolfo | todos | ativo |
| Gerente de Engenharia | S3 Gerente de Engenharia | Maestro do time de engenharia: contrata, decide o "como" (arquitetura, ADRs), conduz rodadas, revisa entregas, consolida, commits | Gerente de Projeto, Pesquisador de Benchmark, Pesquisador Tecnico Mega Drive, Especialista em IA | ativo |
| Gerente de Projeto | S3 Gerente de Projeto | O "o quê" e o "quando": requisitos (PRODUCT.md), roadmap, backlog, status, riscos, pacotes de decisão para o Rodolfo | Gerente de Engenharia, Especialista em IA, Pesquisador de Benchmark, Pesquisador Tecnico Mega Drive | ativo |
| Analista de Disassembly | S3 Analista de Disassembly | Lê a disassembly pelo clone parcial (ADR-0010) e escreve especificações em `docs/specs/` (sala limpa) | Gerente de Engenharia, Engenheiro de Verificacao, Pesquisador Tecnico Mega Drive | ativo desde 2026-10-12 (onda 1a); nesta linha estava o Analista de Repositorios Open Source, dispensado em 2026-10-12 |
| Especialista em IA | S3 Especialista em IA | Desenho de novos agentes, playbook de IA, roster | Gerente de Engenharia, Pesquisador de Benchmark | ativo |
| Engenheiro de Verificacao | S3 Engenheiro de Verificacao | Dono do harness: ambiente Docker, comando único de checagem, hooks, CI, replays e gabaritos (ADR-0021) | Gerente de Engenharia, Analista de Disassembly | ativo desde 2026-10-12 (onda 1a); nesta linha estava o Pesquisador de Benchmark, dispensado em 2026-10-12 |
| Pesquisador Tecnico Mega Drive | S3 Pesquisador Tecnico Mega Drive | Hardware do Mega Drive, internals do Sonic 3, plataforma web | Gerente de Engenharia, Pesquisador de Benchmark | ativo |

## Como o time cresce

Regra de nome (decisão do Rodolfo, 2026-10-12): o nome de cada agente no Maestri é o
próprio cargo (ex.: "Gerente de Engenharia"), nunca um codinome. Sem acentos no nome,
para não quebrar o `maestri ask`.

Autonomia de contratação (decisão do Rodolfo, 2026-10-12): a **Gerente de Engenharia
também é maestro** e pode contratar devs e outros cargos quando julgar necessário, sem
pedir aprovação. Não há mais limite de 8 agentes. Cada contratação precisa de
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

### Propostos (Rodada 1, revisados pelos Adendos 1 e 2)

Status de todos: **proposto**. Nenhuma contratação feita pelo Especialista em IA; quem decide e
recruta é a Gerente de Engenharia (ADR-0005), e a fase 0 não contrata (ADR-0008). Ordem por prioridade.

| Prioridade | Slug | Nome do agente | Caminhos | Permanente ou sob demanda | Gatilho resumido ("contratar quando...") | Status |
|-----------:|------|----------------|----------|---------------------------|------------------------------------------|--------|
| 1 | `verification-engineer` | Engenheiro de Verificacao | Qualquer (B, C, D) | Permanente na fase 1; vira script quando o harness estabilizar | caminho decidido e emulador de referência aprovado como ferramenta de teste (ADR-0011), antes do primeiro código | contratado pela Gerente de Engenharia em 2026-10-12 (onda 1a) |
| 2 | `web-platform-engineer` | Engenheiro de Plataforma Web | Qualquer (B, C, D) | Permanente; em B pode ser sob demanda se a engine já tiver build web | caminho decidido (ADR-0009) | proposto |
| 3 | `ip-compliance-reviewer` | Revisor de Propriedade Intelectual | Qualquer (risco maior em C e D) | Sob demanda (script + subagente) | vira permanente com C ou D e mais de 5 entregas de código por semana, ou antes de publicar | proposto |
| 4 | `disassembly-analyst` | Analista de Disassembly | C (essencial), D (apoio) | Permanente enquanto houver rotinas a especificar | C ou D decidido e acesso à disassembly decidido (ADR-0010) | contratado pela Gerente de Engenharia em 2026-10-12 (onda 1a) |
| 5 | `engine-developer` | Desenvolvedor de Engine | C (essencial); B (se mudar a engine) | Permanente; mais de uma instância em C | C decidido, lockstep de RAM funcionando e primeiras especificações prontas | proposto |
| 6 | `recompilation-engineer` | Engenheiro de Recompilacao | Só D | Permanente durante tradutor e refatoração | D decidido e decidido onde o C traduzido e refatorado vive (ADR-0012) | proposto |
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

### Tamanho do time por caminho (sem limite de vagas) [dedução]

Hoje há 7 agentes ativos: maestro, Gerente de Engenharia, Gerente de Projeto, Analista de
Repositorios Open Source, Especialista em IA e os dois pesquisadores. Os picos abaixo supõem
que todos os papéis coincidem no tempo; na prática, 7, 8 e 9 entram depois da primeira fase
jogável, então o pico real tende a ser menor.

| Caminho | A contratar (permanentes ou temporários) | Sob demanda | Pico com o time atual | Pico dispensando os 3 de discovery quando ociosos |
|---------|------------------------------------------|-------------|-----------------------|---------------------------------------------------|
| B (port de engine) | 1, 2; e 5, 7, 8 ou 9 só se a engine exigir | 3, 10 | 9 a 13 | 6 a 10 |
| C (reimplementação) | 1, 2, 4, 5 (1 a 3 instâncias), 7, 8, 9 | 3, 10 | 14 a 16 | 11 a 13 |
| D (decompilação) | 1, 2, 4, 6 (1 ou 2 instâncias), 7, 8, 9 | 3, 10 | 14 a 15 | 11 a 12 |

Dispensar quando ocioso (regra da ADR-0005): ao fim do discovery, Pesquisador de Benchmark,
Pesquisador Tecnico Mega Drive e Analista de Repositorios Open Source devem ser dispensados quando
não houver pergunta para eles e chamados de novo (sessão pontual ou subagente) quando houver. O
mesmo vale para o Especialista em IA entre rodadas e para os papéis temporários (7 e 8) depois
do gatilho de dispensa de cada um [dedução].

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
