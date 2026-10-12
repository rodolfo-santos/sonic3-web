# Backlog

Dono: Gerente de Projeto. Versão 0.2, 2026-10-12.

Cada item tem cargo responsável, critério de aceite e dependências. Requisitos (`JOG`, `EXT`,
`REG`) estão no `docs/PRODUCT.md`; marcos (`M`) no `docs/ROADMAP.md`; decisões (`ADR`) no
`docs/DECISIONS.md`; decisões de produto (`D-P`) no `docs/PRODUCT.md`, seção 9.

**Prioridade:** P0 = bloqueia o próximo marco; P1 = necessário na fase; P2 = pode esperar.
**Status:** feito, em andamento, não iniciado, bloqueado (com o motivo).
Cargos marcados "(proposto)" ainda não foram contratados (`docs/team/ROSTER.md`, seção
"Papéis propostos"); a contratação é da Gerente de Engenharia (ADR-0005).
**Referências para quem implementar:** o que estudar por requisito (sem copiar código) está
na tabela da seção 5 do `docs/reuse/CANDIDATES.md` (Analista de Repositorios Open Source).

## Agora: fase 0 (até M0.2)

| Id | Prio | Item | Responsável | Critério de aceite | Depende de | Status em 2026-10-12 |
|----|------|------|-------------|--------------------|-----------|----------------------|
| B-01 | P0 | Benchmark de recriações de jogos (B, C, D) com coluna de extensibilidade | Pesquisador de Benchmark | Critério do `docs/KICKOFF.md` (20 ou mais projetos, quadro comparativo, top 5, lacunas) mais Adendo e Adendo 2: extensibilidade por projeto, emuladores só como nota de ferramenta de teste, como cada recriação chegou ao navegador e quanto de IA usou | nenhuma | feito: aprovado pela Gerente de Engenharia, 38 projetos (`docs/CONSOLIDATED.md:197-206`) |
| B-02 | P0 | Base técnica: hardware, internals do Sonic 3, plataforma web, glossário e extensibilidade | Pesquisador Tecnico Mega Drive | Critério do `docs/KICKOFF.md` (fonte primária por seção, perguntas em aberto) mais `docs/research/extensibility.md` e respostas às perguntas da seção 10 do `docs/PRODUCT.md` | nenhuma | feito: aprovado, cinco documentos em `docs/research/` (`docs/CONSOLIDATED.md:197-206`) |
| B-03 | P0 | Playbook de IA focado em decompilação e reimplementação | Especialista em IA | Critério do `docs/KICKOFF.md` e Adendo 2 (sem caminho A) | nenhuma | feito: aprovado, `docs/ai/AI_PLAYBOOK.md` (`docs/CONSOLIDATED.md:197-206`) |
| B-04 | P1 | Atualizar ROSTER e papéis: tirar caminho A e a conta com limite de 8 | Especialista em IA | Nenhuma menção a caminho A como solução nem ao limite de 8 como regra vigente (ADR-0005, ADR-0013) | nenhuma | feito: `docs/team/ROSTER.md:23` registra o fim do limite de 8 e `:41` o caminho A descartado (ADR-0013) |
| B-05 | P0 | Requisitos e critérios de aceite dos dois objetivos | Gerente de Projeto | `docs/PRODUCT.md` com requisitos O/D/F verificáveis e régua para B, C e D; revisado pela Gerente de Engenharia; aprovado pelo Rodolfo | nenhuma | feito (v0.4); régua usada no `docs/CONSOLIDATED.md`; aguarda aprovação do Rodolfo |
| B-06 | P0 | Sumário executivo comparando B, C e D | Gerente de Engenharia | `docs/CONSOLIDATED.md` pontua B, C e D com a régua da seção 7 do `docs/PRODUCT.md`, com recomendação, custo e prazo até M2.3 | B-01, B-02, B-03, B-05 | feito: recomendação C, do zero, TypeScript (`docs/CONSOLIDATED.md:8-24`) |
| B-07 | P0 | Pacote de decisão para o Rodolfo | Gerente de Projeto, com a Gerente de Engenharia | Uma página por pergunta (ADR-0009 caminho; D-P2 primeiro, depois D-P1 e D-P3 a D-P6; ADR-0010, ADR-0011 e ADR-0012 quando se aplicarem) com opções, prós e contras nos dois objetivos, recomendação e evidências; enviado via `maestri ask "Engenharia reversa"` | B-06 | feito como pacote único na seção 6 do `docs/CONSOLIDATED.md` (decisões de produto entram como item 7); aguarda envio ao Rodolfo e resposta |
| B-08 | P1 | Revisão das dependências técnicas do roadmap | Gerente de Engenharia | Comentários incorporados ao `docs/ROADMAP.md` | B-05 | feito: três ajustes da Gerente de Engenharia incorporados no `docs/ROADMAP.md` v0.2 |
| B-09 | P1 | Commit local da Rodada 1 | Gerente de Engenharia | Commit sem nenhum arquivo da Sega (REG-01) | B-01 a B-08 | não iniciado |

## Próximo: fase 1 (depois do M0.2)

| Id | Prio | Item | Responsável | Critério de aceite | Depende de | Marco |
|----|------|------|-------------|--------------------|-----------|-------|
| B-10 | P0 | Lista de ferramentas da fase 1 para aprovação | Gerente de Engenharia | Lista com nome, versão, licença e motivo; aprovada pelo Rodolfo e registrada (REG-03) | ADR-0009 | M1.1 |
| B-11 | P0 | Checagem de propriedade intelectual antes de cada commit | Revisor de Propriedade Intelectual (proposto; no início como script mais subagente) | Critério do REG-01 (teste com arquivos sintéticos) | B-10 | M1.1 |
| B-12 | P0 | Contratar Engenheiro de Verificacao | Gerente de Engenharia | Gatilho de `docs/team/roles/verification-engineer.md` atendido; Rodolfo avisado | ADR-0009, ADR-0011 | M1.6 |
| B-13 | P0 | Contratar Engenheiro de Plataforma Web | Gerente de Engenharia | Gatilho de `docs/team/roles/web-platform-engineer.md` atendido; Rodolfo avisado | ADR-0009 | M1.2 |
| B-14 | P0 | Contratar os papéis específicos do caminho | Gerente de Engenharia | C: Analista de Disassembly e Desenvolvedor de Engine; D: Analista de Disassembly e Engenheiro de Recompilacao; B: conforme avaliação da engine a portar (gatilhos nos arquivos de `docs/team/roles/`) | ADR-0009, ADR-0010, ADR-0012 | M2.1 |
| B-15 | P0 | ADR de arquitetura do repositório (núcleo, plataforma, conteúdo original, conteúdo novo) | Gerente de Engenharia | ADR aceita com a estrutura de pastas e a regra de dependências | ADR-0009 | M1.7 |
| B-16 | P0 | Carregar e validar a ROM localmente | Engenheiro de Plataforma Web (proposto) | JOG-01, JOG-02, REG-04 | B-13, D-P2 | M1.2 |
| B-17 | P0 | Primeira imagem na tela a partir da ROM | Engenheiro de Plataforma Web (proposto) com o papel do caminho | JOG-08 | B-16 | M1.3 |
| B-18 | P0 | Entrada (teclado e controle) e áudio | Engenheiro de Plataforma Web (proposto) | JOG-05 (áudio ligado), JOG-06 | B-17, D-P3 | M1.4 |
| B-19 | P0 | Medir 60 fps no Chrome | Engenheiro de Plataforma Web (proposto) | JOG-04, JOG-11 | B-18, D-P3 | M1.5 |
| B-20 | P0 | Harness mínimo de verificação | Engenheiro de Verificacao (proposto) | Critérios 1 e 2 de `docs/team/roles/verification-engineer.md` (determinismo; divergência injetada é apontada) | B-12 | M1.6 |
| B-21 | P0 | Esqueleto de extensibilidade | Gerente de Engenharia define; implementador do caminho executa | EXT-01, EXT-02 (linter), REG-06 | B-15 | M1.7 |

## Depois: fases 2 a 4

| Id | Prio | Item | Responsável | Critério de aceite | Depende de | Marco |
|----|------|------|-------------|--------------------|-----------|-------|
| B-22 | P1 | Angel Island ato 1 jogável | Papéis do caminho | JOG-10 (escopo M2.1), JOG-03 | Fase 1, B-14 | M2.1 |
| B-23 | P1 | Angel Island completa com paridade | Papéis do caminho; verificação pelo Engenheiro de Verificacao | JOG-05, JOG-09, JOG-10 (escopo M2.2), JOG-12, EXT-07 | B-22 | M2.2 |
| B-24 | P1 | Esquemas de conteúdo versionados e validador | Gerente de Engenharia define; implementador executa | EXT-08 | B-21 | M2.3 |
| B-25 | P1 | Exemplo de fase nova e guia | Implementador do caminho | EXT-03, EXT-06 (guia de fase), EXT-09 (desejável) | B-24, B-22 | M2.3 |
| B-26 | P1 | Exemplo de personagem novo e guia | Implementador do caminho | EXT-04, EXT-06 (guia de personagem) | B-24, B-22 | M2.3 |
| B-27 | P1 | Exemplo de mecânica nova e guia | Implementador do caminho | EXT-05, EXT-06 (guia de mecânica) | B-24, B-22 | M2.3 |
| B-28 | P1 | Teste de descoberta com agente novo | Gerente de Projeto escreve as 5 perguntas; Gerente de Engenharia confere as respostas | EXT-02 (4 de 5 acertos) | B-25 a B-27 | M2.3 |
| B-29 | P2 | Especificar o papel de ferramentas de conteúdo e editor de fases | Especialista em IA | Arquivo em `docs/team/roles/` com gatilho de contratação (Adendo do `docs/KICKOFF.md`) | M2.3 | M3.2 |
| B-30 | P2 | Jogo completo com paridade | Papéis do caminho | M3.1 (`docs/ROADMAP.md`) | M2.2, M2.3 | M3.1 |
| B-31 | P2 | Ferramentas de criação v1 | Papel de ferramentas de conteúdo (a especificar) | EXT-10, EXT-11 | B-29 | M3.2 |
| B-32 | P2 | Lock-on com Sonic & Knuckles | Papéis do caminho | JOG-17; só se D-P1 pedir | M3.1, D-P1 | M3.3 |
| B-33 | P2 | Preparar a publicação | Revisor de Propriedade Intelectual (proposto) e Gerente de Engenharia | REG-01, REG-02, JOG-15 | M3.1, D-P5 | M4.1 |

## Histórico

| Data | Versão | Mudança |
|------|--------|---------|
| 2026-10-12 | 0.1 | Primeira versão (Gerente de Projeto) |
| 2026-10-12 | 0.2 | Status da fase 0 atualizado (entregas aprovadas, consolidado pronto); referência ao `docs/reuse/CANDIDATES.md` |
