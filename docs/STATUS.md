# Status

Dono: Gerente de Projeto. Atualizado a cada rodada.

## Rodada 1 (discovery), situação em 2026-10-12

**Resumo:** fase 0 em andamento. Os requisitos do produto estão escritos e servem de régua
para comparar os caminhos B, C e D. O caminho A (emulação) foi descartado pelo Rodolfo:
o projeto não é um emulador (ADR-0013, `docs/BRIEF.md:20-25`). As pesquisas que alimentam a
comparação ainda estão no começo, e a escolha do caminho depende delas.

### Entregas da rodada

Situação lida no disco em 2026-10-12 (listagem de `docs/`).

| Entrega | Dono | Situação | Evidência |
|---------|------|----------|-----------|
| `docs/PRODUCT.md` | Gerente de Projeto | feita (v0.2), aguardando revisão e aprovação | o próprio arquivo |
| `docs/ROADMAP.md`, `docs/BACKLOG.md`, `docs/STATUS.md` | Gerente de Projeto | feitas (v0.1); roadmap aguarda revisão técnica da Gerente de Engenharia | os próprios arquivos |
| `docs/DECISIONS.md` | Gerente de Engenharia | em andamento: 13 ADRs no índice, 4 em aberto (ADR-0009 a ADR-0012) | `docs/DECISIONS.md:12-24` |
| `docs/benchmark/BENCHMARK.md` e `SOURCES.md` | Pesquisador de Benchmark | em andamento: esqueleto com 18 projetos; precisa refletir o Adendo 2 | `docs/benchmark/BENCHMARK.md:5`, `:12-29` |
| `docs/research/*.md` | Pesquisador Tecnico Mega Drive | sem arquivo no disco | `docs/research/` vazio |
| `docs/ai/AI_PLAYBOOK.md` | Especialista em IA | sem arquivo no disco | `docs/ai/` vazio |
| `docs/team/roles/*.md` (8 papéis propostos) | Especialista em IA | feitas; ROSTER já atualizado com o Adendo 2 | `docs/team/ROSTER.md:23`, `:41` |
| `docs/reuse/CANDIDATES.md` e dossiês | Analista de Repositorios Open Source | feita (v0.1): nenhum fork; começar do zero com código próprio e cinco referências de inspiração; caminho B fica sem base que cumpra as regras | `docs/reuse/CANDIDATES.md:22-36` |
| `docs/CONSOLIDATED.md` | Gerente de Engenharia | não iniciado; depende das pesquisas | arquivo ausente |

### Próximos passos

1. Pesquisas (B-01, B-02, B-03) terminam e entram no `docs/CONSOLIDATED.md` (B-06).
2. A Gerente de Engenharia revisa o `docs/PRODUCT.md` e as dependências do `docs/ROADMAP.md`.
3. A Gerente de Projeto monta, com a Gerente de Engenharia, um pacote único de decisão para o
   Rodolfo (B-07): caminho técnico mais as decisões de produto da seção 9 do `docs/PRODUCT.md`.
4. Depois da escolha (M0.2): datas no roadmap e primeiras contratações (B-12 a B-14).

## Decisões pendentes do Rodolfo

| Id | Pergunta | Recomendação atual | Onde está |
|----|----------|--------------------|-----------|
| ADR-0009 | Caminho técnico: B, C ou D | aguarda `docs/CONSOLIDATED.md` | `docs/DECISIONS.md` |
| ADR-0010 | Como o time acessa a disassembly (só C ou D) | aguarda Gerente de Engenharia | `docs/DECISIONS.md` |
| ADR-0011 | Emulador como ferramenta de referência para testes: qual e aprovação da instalação | aguarda Gerente de Engenharia | `docs/DECISIONS.md` |
| ADR-0012 | Caminho D: onde o código decompilado é gerado e o que vai para o repositório | aguarda Gerente de Engenharia | `docs/DECISIONS.md` |
| D-P2 (perguntar primeiro) | Qual ROM o Rodolfo tem: Sonic 3 sozinho ou a combinada Sonic 3 & Knuckles (ex.: a da Steam, que não se compra mais) | suportar só a cópia que ele tem (informar tipo, região e origem; hash calculado localmente) | `docs/PRODUCT.md`, seção 9 |
| D-P1 | Jogo-alvo | Sonic 3 sozinho; lock-on como marco opcional; depende da resposta da D-P2 | idem |
| D-P3 | Máquina e controle de referência | o equipamento que o Rodolfo usa | idem |
| D-P4 | Primeira entrega jogável | Angel Island ato 1 (som desejável), depois a zona completa | idem |
| D-P5 | Publicar ou só usar localmente | só local até a fase 4 | idem |
| D-P6 | Como criar conteúdo no começo | arquivos de dados em texto, com guia; editor visual depois | idem |

## Riscos

Escala: probabilidade e impacto em baixo, médio ou alto. Classificação da Gerente de Projeto
[dedução], com a evidência que a sustenta.

| Id | Risco | Prob. | Impacto | Mitigação | Dono | Evidência |
|----|-------|-------|---------|-----------|------|-----------|
| R-01 | Pedido de remoção (takedown) ou problema jurídico, maior em C e D por depender da disassembly | médio | alto | REG-01, ROM sempre do usuário, revisão de propriedade intelectual, não publicar antes da fase 4 (D-P5) | Gerente de Engenharia | Takedowns de 2026 em `docs/BRIEF.md:56-60`; ADR-0010 e ADR-0012 marcadas como juridicamente cinzentas (`docs/DECISIONS.md:179`, `:207`) |
| R-02 | Licença da base reaproveitada limita o projeto (cópia obrigatória de licença, uso só não comercial ou sem licença) | alto | médio | Pontuar REG-02 na régua; inventário de licenças desde a fase 1 | Gerente de Engenharia | Licenças GPL-3.0, PolyForm Noncommercial, licença própria não comercial e "sem licença" nos candidatos de B, C e D (`docs/benchmark/BENCHMARK.md:12-18`) |
| R-03 | Caminho D virar emulador disfarçado (tradução do 68000 com o hardware emulado por baixo) | médio | alto | REG-06 critério 2; exigir reescrita de vídeo e som na recomendação de D | Gerente de Engenharia | `docs/BRIEF.md:43-46` |
| R-04 | Extensibilidade fica para depois sob pressão de "fazer rodar" | médio | alto | Marcos M1.7 e M2.3 com critério de saída; corte na régua | Gerente de Projeto | Objetivos de mesmo peso (`docs/BRIEF.md:12-13`) |
| R-05 | Escopo grande se o caminho for C (engine inteira recriada) | alto, se C | alto | Primeira entrega pequena (M2.1); reavaliação ao fim da fase 2 | Gerente de Projeto | Papéis exigidos só pelo C (`docs/team/ROSTER.md`, tabela de papéis propostos) |
| R-06 | Agentes de IA "passam" nos testes alterando os testes ou o ambiente | médio | alto | Papel de verificação separado, testes protegidos contra edição | Gerente de Engenharia | `docs/team/roles/verification-engineer.md:105` (cita relatório da METR; fonte primária a conferir quando o playbook existir) |
| R-07 | Testes de paridade precisam da ROM local, então não rodam em integração contínua pública | alto | médio | EXT-07 separa a parte que roda sem ROM | Gerente de Engenharia | ADR-0001 (testes não podem depender de ROM versionada) |
| R-08 | Atraso da Rodada 1: pesquisas e playbook ainda sem arquivo, e o `docs/CONSOLIDATED.md` depende deles | médio | médio | Gerente de Engenharia acompanha; pacote de decisão só depois do consolidado | Gerente de Engenharia | `docs/research/` e `docs/ai/` vazios em 2026-10-12 |
| R-09 | Documentos desalinhados depois das mudanças de objetivo (citações de linha antigas, caminho A ainda listado) | alto (já aconteceu) | baixo | Avisado à Gerente de Engenharia em 2026-10-12; ROSTER já corrigido (B-04) | Gerente de Projeto | ADR-0001 a 0003 citam linhas antigas do BRIEF (a reconferir) |
| R-10 | Gargalo de decisão: o Rodolfo precisa decidir um caminho, até 3 ADRs e 6 decisões de produto | médio | médio | Pacote único com recomendação em cada pergunta (B-07) | Gerente de Projeto | Tabela "Decisões pendentes" acima |
| R-11 | A ROM que o Rodolfo tem não bate com a que as referências usam (a única recriação completa no Chrome espera a combinada da Steam, que não se compra mais) | médio | médio | D-P2 perguntada primeiro; suportar a cópia que o Rodolfo tem; pesquisa sobre a ROM combinada (`docs/PRODUCT.md`, seção 10) | Gerente de Projeto | [oxygenproject.json:8-9](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/oxygenproject.json#L8-L9) e [sonic3air.org](https://sonic3air.org/) (acesso 2026-10-12) |

## Histórico de rodadas

| Data | Rodada | Resumo |
|------|--------|--------|
| 2026-10-12 | 1 | Discovery em andamento; PRODUCT, ROADMAP, BACKLOG e STATUS criados; caminho A descartado |
