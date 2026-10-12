# Backlog

Dono: Gerente de Projeto. Versão 0.4, 2026-10-12.

Cada item tem cargo responsável, critério de aceite e dependências. Requisitos (`JOG`, `EXT`,
`REG`) estão no `docs/PRODUCT.md`; marcos (`M`) no `docs/ROADMAP.md`; decisões (`ADR`) no
`docs/DECISIONS.md`; decisões do Rodolfo em `docs/BRIEF.md:50-67`.

**Prioridade:** P0 = bloqueia o próximo marco; P1 = necessário na fase; P2 = pode esperar.
**Status:** feito, em andamento, não iniciado, bloqueado (com o motivo).
**Sem ROM:** sim = fecha sem ROM; parcial = parte sintética agora, aceite final com a ROM;
não = bloqueado até a cópia existir (classificação do `docs/PRODUCT.md`, seção 9.1, e do
`docs/ROADMAP.md`, fase 1).
Cargos marcados "(proposto)" ainda não foram contratados (`docs/team/ROSTER.md`, seção
"Papéis propostos"); a contratação é da Gerente de Engenharia (ADR-0005), com até 6 agentes
em paralelo (`docs/BRIEF.md:60`).
**Referências para quem implementar:** o que estudar por requisito (sem copiar código) está
na tabela da seção 5 do `docs/reuse/CANDIDATES.md`.

## Bloqueio principal: ROM

| Id | Prio | Item | Responsável | Critério de aceite | Depende de | Status em 2026-10-12 |
|----|------|------|-------------|--------------------|-----------|----------------------|
| B-00 | P0 | **Ação de desbloqueio:** ter uma cópia legal da ROM combinada Sonic 3 & Knuckles no Mac de referência | Rodolfo | A cópia está fora do repositório, numa das duas formas (imagem única de 4 MB ou dois arquivos de cartucho); o hash foi calculado localmente e só o hash foi registrado (ADR-0001) | B-34 (pesquisa da Rodada 2 entregue ao Rodolfo) | **bloqueado: o Rodolfo ainda não tem cópia** (`docs/BRIEF.md:62`); o time não baixa ROM (`docs/BRIEF.md:71`, `:85`) |
| B-34 | P0 | Rodada 2: pesquisar como obter no Brasil uma cópia legal da ROM combinada e em que forma ela vem (imagem única de 4 MB ou dois arquivos de cartucho) | Pesquisa da Rodada 2 (a Gerente de Engenharia distribui) | Opções só de fontes oficiais, com link e data de acesso; nenhum site de download de ROM; perguntas da seção 10 do `docs/PRODUCT.md` respondidas; resultado entregue ao Rodolfo | nenhuma | não iniciado |
| B-35 | P1 | Confirmar a referência de paridade: como as zonas do Sonic 3 se comportam no jogo combinado | Pesquisador Tecnico Mega Drive | Pergunta da seção 10 do `docs/PRODUCT.md` respondida com fonte; impacto no JOG-10 registrado | nenhuma | não iniciado |

## Fase 0 (concluída)

| Id | Item | Responsável | Status |
|----|------|-------------|--------|
| B-01 | Benchmark de recriações com extensibilidade | Pesquisador de Benchmark | feito |
| B-02 | Base técnica (`docs/research/`) | Pesquisador Tecnico Mega Drive | feito |
| B-03 | Playbook de IA | Especialista em IA | feito |
| B-04 | ROSTER e papéis sem caminho A e sem limite de 8 | Especialista em IA | feito |
| B-05 | `docs/PRODUCT.md` | Gerente de Projeto | feito (v0.5, com as decisões do Rodolfo) |
| B-06 | `docs/CONSOLIDATED.md` | Gerente de Engenharia | feito |
| B-07 | Pacote de decisão para o Rodolfo | Gerente de Projeto e Gerente de Engenharia | feito: decidido em `docs/BRIEF.md:50-67` |
| B-08 | Revisão técnica do roadmap | Gerente de Engenharia | feito |
| B-09 | Commit local da Rodada 1 | Gerente de Engenharia | feito (commits `e223d1b` e `1d81c84`, `git log`) |

## Agora: fase 1 (caminho C)

| Id | Prio | Item | Responsável | Critério de aceite | Sem ROM | Depende de | Marco |
|----|------|------|-------------|--------------------|---------|-----------|-------|
| B-36 | P0 | Registrar as decisões do Rodolfo nas ADRs (0009, 0010, 0011, 0014, 0015, 0016) | Gerente de Engenharia | **Feito:** índice com 0009, 0010 (com clone parcial), 0011, 0014, 0015 e 0016 aceitas, 0012 "não se aplica", 0008 encerrada, novas 0017 e 0018 (`docs/DECISIONS.md:15-32`) | sim | nenhuma | M0.2 |
| B-10 | P0 | Lista de ferramentas da fase 1 para aprovação (toolchain TypeScript, emulador de testes com versão, origem e hash) | Gerente de Engenharia | Lista com nome, versão, licença, origem, hash e motivo; aprovada pelo Rodolfo e registrada (REG-03; `docs/BRIEF.md:59`). Já instalados: Node 24.14.1, npm 11.11.0, pnpm 10.33.0 (`--version`, 2026-10-12); pacotes npm do projeto precisam de aprovação. A lista do emulador sai agora; **instalar o emulador só com ROM** | sim | B-36 | M1.1 |
| B-11 | P0 | Checagem de propriedade intelectual antes de cada commit | Revisor de Propriedade Intelectual (proposto; script mais subagente) | Critério do REG-01 (teste com arquivos sintéticos) | sim | B-10 | M1.1 |
| B-12 | P0 | Contratar Engenheiro de Verificacao | Gerente de Engenharia | Gatilho de `docs/team/roles/verification-engineer.md` atendido; Rodolfo avisado | sim | B-10 | M1.6 |
| B-13 | P0 | Contratar Engenheiro de Plataforma Web | Gerente de Engenharia | Gatilho de `docs/team/roles/web-platform-engineer.md` atendido; Rodolfo avisado | sim | B-36 | M1.2 |
| B-14 | P0 | Contratar Analista de Disassembly (onda 1a) e, depois, Desenvolvedor de Engine (onda 3) | Gerente de Engenharia | Analista: gatilho em `docs/team/roles/disassembly-analyst.md`. Desenvolvedor de Engine, gatilho ajustado pela ADR-0018: (a) esqueleto M1.7 aceito, (b) pelo menos 5 especificações aprovadas pela Gerente de Engenharia e (c) vaga no teto de 6 agentes (ADR-0017) (`docs/DECISIONS.md:520-523`) | sim | B-36; Desenvolvedor de Engine: B-21 e B-37 | M1.3, M1.6 |
| B-15 | P0 | ADR-0019: arquitetura do repositório (núcleo, plataforma, leitura do conteúdo original, conteúdo novo) | Gerente de Engenharia | ADR aceita com a estrutura de pastas e a regra de dependências | sim | B-36 | M1.7 |
| B-21 | P0 | Esqueleto de extensibilidade | Gerente de Engenharia define; implementador executa | EXT-01, EXT-02 (linter), REG-06 | sim | B-15 | M1.7 |
| B-37 | P0 | Especificações de comportamento a partir da disassembly (sala limpa, em pt-BR), começando por formatos de fase, física do jogador e mapa de RAM | Analista de Disassembly (proposto) | Especificação sem trechos de código colados; citação por arquivo e linha; vetores de teste sintéticos escritos à mão; revisão da Gerente de Engenharia | sim | B-14; **clone parcial** sem blobs, sparse-checkout só de `*.asm` e documentação, commit fixo, em `.scratch/clones/` (ADR-0010; `docs/BRIEF.md:80-85`); clone completo proibido porque traria arquivos com o tamanho das ROMs | M1.3, M1.6 |
| B-16 | P0 | Carregar e validar a ROM localmente | Engenheiro de Plataforma Web (proposto) | JOG-01, JOG-02, REG-04; aceita as duas formas de cópia; hash pré-cadastrado de fonte pública | parcial | B-13; aceite final: B-00 | M1.2 |
| B-17 | P1 | Renderizador próprio, leitores de formato da ROM (descompressores, endereços na ROM combinada) e primeira imagem | Engenheiro de Plataforma Web (proposto) com o Desenvolvedor de Engine | JOG-08; leitores testados com vetores sintéticos escritos à mão na especificação | parcial | B-16, B-37; aceite final: B-00 | M1.3 |
| B-18 | P1 | Teclado e cadeia de áudio (AudioWorklet, latência, sem estalo com sinal sintético) | Engenheiro de Plataforma Web (proposto) | JOG-06; JOG-05 com sinal sintético | parcial | B-17; música original: B-00 | M1.4 |
| B-40 | P2 | Sintetizador FM próprio | **sem dono na Rodada 2** (teto de 6 agentes); entra quando abrir vaga | JOG-05 com sequências sintéticas; sem driver original emulado (ADR-0014, `docs/BRIEF.md:58`) | parcial | B-18; música original: B-00 | M1.4 |
| B-19 | P1 | Medir 60 fps no Mac de referência | Engenheiro de Plataforma Web (proposto) | JOG-04, JOG-11 | parcial | B-18; revalidação: B-00 | M1.5 |
| B-20 | P0 | Harness mínimo de verificação | Engenheiro de Verificacao (proposto) | Critérios 1 e 2 de `docs/team/roles/verification-engineer.md` (determinismo; divergência injetada é apontada) | parcial | B-12, B-37; comparação com o original: B-00 | M1.6 |
| B-38 | P1 | Piloto de física do jogador a partir da especificação, com testes unitários | Desenvolvedor de Engine (proposto) | No máximo 10 a 20 unidades antes da ROM (`docs/ai/AI_PLAYBOOK.md`, seção 8.3), para calibrar custo; testes unitários batem com a especificação; paridade com o original fica para quando houver ROM | parcial | B-37 | M2.1 |

## Adiantável sem ROM: esquemas do kit de extensão (M2.3)

Do M2.3, só se adianta o que não depende da engine (ajuste da Gerente de Engenharia,
2026-10-12; `docs/ROADMAP.md`, princípio 4).

| Id | Prio | Item | Responsável | Critério de aceite | Sem ROM | Depende de | Marco |
|----|------|------|-------------|--------------------|---------|-----------|-------|
| B-24 | P1 | Esquemas de conteúdo em arquivos de texto, versionados, com validador e estrutura de pastas | Gerente de Engenharia define; implementador executa | EXT-08; formato texto (D-P6, `docs/BRIEF.md:66`) | sim | B-21 | M2.3 |

## Kit de extensão: exemplos e guias (depois da engine)

| Id | Prio | Item | Responsável | Critério de aceite | Sem ROM | Depende de | Marco |
|----|------|------|-------------|--------------------|---------|-----------|-------|
| B-25 | P1 | Exemplo de fase nova e guia | Implementador | EXT-03, EXT-06 (guia de fase) | parcial | B-24 e engine; "jogável com Sonic": B-00 | M2.3 |
| B-26 | P1 | Exemplo de personagem novo e guia | Implementador | EXT-04, EXT-06 (guia de personagem) | parcial | B-24, B-38 e engine; replays originais: B-00 | M2.3 |
| B-27 | P1 | Exemplo de mecânica nova e guia | Implementador | EXT-05, EXT-06 (guia de mecânica) | parcial | B-24 e engine | M2.3 |
| B-28 | P2 | Teste de descoberta com agente novo | Gerente de Projeto escreve as 5 perguntas; Gerente de Engenharia confere | EXT-02 (4 de 5 acertos) | sim | B-25 a B-27 | M2.3 |
| B-39 | P2 | Decidir uso de arte e música geradas por IA no conteúdo novo | Rodolfo, com pacote da Gerente de Projeto | Decisão registrada antes do fim do M2.3 (`docs/BRIEF.md:67`) | sim | B-25 | M2.3 |

## Depois: fases 2 a 4 (dependem da ROM)

| Id | Prio | Item | Responsável | Critério de aceite | Depende de | Marco |
|----|------|------|-------------|--------------------|-----------|-------|
| B-22 | P1 | Angel Island ato 1 jogável | Desenvolvedor de Engine e Engenheiro de Plataforma Web (propostos) | JOG-10 (escopo M2.1), JOG-03 | Fase 1; B-00 | M2.1 |
| B-23 | P1 | Angel Island completa com paridade | Os mesmos; verificação pelo Engenheiro de Verificacao | JOG-05, JOG-09, JOG-10 (escopo M2.2), JOG-12, EXT-07 | B-22 | M2.2 |
| B-29 | P2 | Especificar o papel de ferramentas de conteúdo e editor de fases | Especialista em IA | Arquivo em `docs/team/roles/` com gatilho de contratação | M2.3 | M3.2 |
| B-30 | P2 | Jogo completo com paridade | Papéis do caminho C | M3.1 (`docs/ROADMAP.md`) | M2.2, M2.3 | M3.1 |
| B-31 | P2 | Ferramentas de criação v1 | Papel de ferramentas de conteúdo (a especificar) | EXT-10, EXT-11 | B-29 | M3.2 |
| B-32 | P2 | Zonas do Sonic & Knuckles (opcional) | Papéis do caminho C | JOG-17 | M3.1 | M3.3 |
| B-33 | P2 | Preparar a publicação | Revisor de Propriedade Intelectual (proposto) e Gerente de Engenharia | REG-01, REG-02, JOG-15 | M3.1 | M4.1 |

## Histórico

| Data | Versão | Mudança |
|------|--------|---------|
| 2026-10-12 | 0.1 | Primeira versão (Gerente de Projeto) |
| 2026-10-12 | 0.2 | Status da fase 0 atualizado (entregas aprovadas, consolidado pronto); referência ao `docs/reuse/CANDIDATES.md` |
| 2026-10-12 | 0.3 | Decisões do Rodolfo: fase 0 concluída; bloqueio da ROM com ação de desbloqueio (B-00, B-34, B-35); fase 1 do caminho C com coluna "Sem ROM", confirmada pela Gerente de Engenharia; novos itens B-36 a B-40 (sintetizador FM sem dono na Rodada 2); clone parcial da disassembly; piloto de física limitado; do kit de extensão só os esquemas são adiantados |
| 2026-10-12 | 0.4 | B-36 feito; B-14 com o gatilho do Desenvolvedor de Engine da ADR-0018; B-15 vira ADR-0019 (pedido da Gerente de Engenharia) |
