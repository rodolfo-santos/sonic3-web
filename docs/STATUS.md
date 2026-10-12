# Status

Dono: Gerente de Projeto. Atualizado a cada rodada.

## Rodada 1 (discovery), situação em 2026-10-12

**Resumo:** fase 0 com todas as entregas prontas; falta a decisão do Rodolfo (marco M0.2).
O caminho A (emulação) foi descartado pelo Rodolfo: o projeto não é um emulador (ADR-0013,
`docs/BRIEF.md:20-25`). A Gerente de Engenharia recomenda o **caminho C** (reimplementação
própria), **do zero e sem fork**, em **TypeScript**, com cinco projetos da comunidade como
inspiração. Pela régua do `docs/PRODUCT.md`, C tem 90,8 de 100; B e D foram cortados por nota 0
em requisito obrigatório (`docs/CONSOLIDATED.md:8-24`).

### Entregas da rodada

Situação lida no disco e na seção 9 do `docs/CONSOLIDATED.md` (`docs/CONSOLIDATED.md:197-206`)
em 2026-10-12.

| Entrega | Dono | Situação |
|---------|------|----------|
| `docs/PRODUCT.md` (v0.4), `docs/ROADMAP.md` (v0.2), `docs/BACKLOG.md`, `docs/STATUS.md` | Gerente de Projeto | prontos; régua usada no consolidado; roadmap com dependências revisadas pela Gerente de Engenharia |
| `docs/benchmark/` | Pesquisador de Benchmark | aprovado (38 projetos) |
| `docs/research/` (5 documentos) | Pesquisador Tecnico Mega Drive | aprovado |
| `docs/ai/AI_PLAYBOOK.md`, `docs/team/ROSTER.md`, papéis | Especialista em IA | aprovado |
| `docs/reuse/CANDIDATES.md` e 5 dossiês | Analista de Repositorios Open Source | aprovado: nenhum fork, começar do zero (`docs/reuse/CANDIDATES.md:22-36`) |
| `docs/DECISIONS.md` (ADR-0001 a ADR-0016) e `docs/CONSOLIDATED.md` | Gerente de Engenharia | pronto para decisão |
| Commit local da rodada | Gerente de Engenharia | pendente (B-09) |

### Próximos passos

1. O Rodolfo responde o pacote único de decisão (seção 6 do `docs/CONSOLIDATED.md`, com as
   decisões de produto da seção 9 do `docs/PRODUCT.md` como item 7). Isso fecha o M0.2.
2. Com a decisão, a Gerente de Projeto põe datas no `docs/ROADMAP.md` a partir das estimativas
   da Gerente de Engenharia e detalha os itens da fase 1 no `docs/BACKLOG.md`.
3. A Gerente de Engenharia faz as primeiras contratações: Engenheiro de Verificacao e Engenheiro
   de Plataforma Web; Analista de Disassembly depois da ADR-0010 (`docs/CONSOLIDATED.md`, seção 7).

## Decisões pendentes do Rodolfo

Pacote único na seção 6 do `docs/CONSOLIDATED.md`, em ordem de urgência. Recomendações
da Gerente de Engenharia (decisões técnicas) e da Gerente de Projeto (decisões de produto).

| Id | Pergunta | Recomendação |
|----|----------|--------------|
| ADR-0009 e ADR-0015 | Caminho técnico (B, C ou D) e fork ou código próprio | C, do zero, sem fork; o Sonic 3 A.I.R. fica fora pela regra 1 |
| ADR-0016 | Linguagem da engine | TypeScript; WebAssembly só se a medição pedir |
| ADR-0010 | Como o time lê material derivado da Sega (disassembly e afins) | só pela web ou API, sem clonar; sala limpa |
| ADR-0014 | O que conta como emulação | sintetizador e renderizador próprios sim; driver de som original emulado não |
| ADR-0011 | Instalar um emulador só para testes na fase 1 | sim, em princípio; lista exata aprovada no M1.1 |
| D-P2 (antes da D-P1) | Qual ROM o Rodolfo tem: Sonic 3 sozinho ou a combinada Sonic 3 & Knuckles (a da Steam não se compra mais) | suportar só a cópia que ele tem; informar tipo, região, origem e hash calculado localmente |
| D-P1 | Jogo-alvo | Sonic 3 sozinho; lock-on como marco opcional; depende da D-P2 |
| D-P3 | Máquina e controle de referência | o equipamento que o Rodolfo usa |
| D-P4 | Primeira entrega jogável | Angel Island ato 1 (som desejável), depois a zona completa |
| D-P5 | Publicar ou só usar localmente | só local até a fase 4 |
| D-P6 | Como criar conteúdo no começo | arquivos de dados em texto, com guia; editor visual depois |
| Item 8 do consolidado | Teto de gasto mensal com API de modelos | definir antes dos loops autônomos da fase 1 |
| Item 9 do consolidado | Arte e música geradas por IA no conteúdo novo | pode esperar até o M2.3 |

Fontes: `docs/CONSOLIDATED.md:150-165`; `docs/PRODUCT.md`, seção 9.

## Riscos

Escala: probabilidade e impacto em baixo, médio ou alto. Classificação da Gerente de Projeto
[dedução], com a evidência que a sustenta.

| Id | Risco | Prob. | Impacto | Mitigação | Dono | Evidência |
|----|-------|-------|---------|-----------|------|-----------|
| R-01 | Pedido de remoção (takedown) ou problema jurídico, maior em C e D por depender da disassembly | médio | alto | REG-01, ROM sempre do usuário, sala limpa (ADR-0010), não publicar antes da fase 4 (D-P5) | Gerente de Engenharia | Takedowns de 2026 em `docs/BRIEF.md:56-60`; ADR-0010 e ADR-0012 marcadas como juridicamente cinzentas em `docs/DECISIONS.md` |
| R-02 | Licença de código de terceiros contamina o projeto (GPL, uso só não comercial, sem licença) | médio | médio | ADR-0015 (código próprio do zero) e regras de estudo sem copiar código; inventário de licenças desde a fase 1 | Gerente de Engenharia | Licenças dos candidatos em `docs/benchmark/BENCHMARK.md` e regras de estudo em `docs/reuse/CANDIDATES.md`, seção 5 |
| R-03 | Caminho D virar emulador disfarçado (tradução do 68000 com o hardware emulado por baixo) | baixo (D não recomendado) | alto | REG-06 critério 2; ADR-0014 | Gerente de Engenharia | `docs/BRIEF.md:43-46` |
| R-04 | Extensibilidade fica para depois sob pressão de "fazer rodar" | médio | alto | Marcos M1.7 e M2.3 com critério de saída; corte na régua | Gerente de Projeto | Objetivos de mesmo peso (`docs/BRIEF.md:12-13`) |
| R-05 | Escopo grande no caminho C: ninguém recriou o Sonic 3 em TypeScript, JavaScript, Rust ou WebAssembly; física idêntica, volume de objetos e áudio FM próprio são os pontos difíceis | alto | alto | Primeira entrega pequena (M2.1); verificação quadro a quadro desde a fase 1; reavaliação ao fim da fase 2 | Gerente de Engenharia (execução), Gerente de Projeto (escopo) | `docs/CONSOLIDATED.md:16-24` |
| R-06 | Agentes de IA "passam" nos testes alterando os testes ou o ambiente | médio | alto | Papel de verificação separado, testes protegidos contra edição | Gerente de Engenharia | `docs/team/roles/verification-engineer.md:105` e `docs/ai/AI_PLAYBOOK.md`, seção 6 |
| R-07 | Testes de paridade precisam da ROM local, então não rodam em integração contínua pública | alto | médio | EXT-07 separa a parte que roda sem ROM | Gerente de Engenharia | ADR-0001 (testes não podem depender de ROM versionada) |
| R-08 | Custo com API de modelos sem teto definido | médio | médio | Teto mensal decidido antes dos loops autônomos (item 8 do pacote) | Gerente de Engenharia | `docs/CONSOLIDATED.md:150-165` (item 8) |
| R-09 | Documentos desalinhados depois das mudanças de objetivo | médio | baixo | Cada dono reconfere citações de linha ao mudar um documento citado | Gerente de Projeto | Já aconteceu na Rodada 1 (BRIEF renumerado depois das ADR-0001 a 0003) |
| R-10 | Gargalo de decisão: o Rodolfo tem 13 perguntas no pacote | médio | médio | Pacote único, em ordem de urgência, com recomendação em cada pergunta | Gerente de Projeto | Tabela "Decisões pendentes" acima |
| R-11 | A ROM que o Rodolfo tem não bate com a que as referências usam (a única recriação completa no Chrome espera a combinada da Steam, que não se compra mais) | médio | médio | D-P2 perguntada primeiro; suportar a cópia que o Rodolfo tem | Gerente de Projeto | [oxygenproject.json:8-9](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/oxygenproject.json#L8-L9) e [sonic3air.org](https://sonic3air.org/) (acesso 2026-10-12) |

## Histórico de rodadas

| Data | Rodada | Resumo |
|------|--------|--------|
| 2026-10-12 | 1 | Discovery concluído; caminho A descartado; recomendação C, do zero, TypeScript; aguardando decisão do Rodolfo |
