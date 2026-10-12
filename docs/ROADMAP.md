# Roadmap

Dono: Gerente de Projeto. Versão 0.2, 2026-10-12. Revisão das dependências técnicas:
Gerente de Engenharia.

Base: fases propostas pela Gerente de Engenharia em 2026-10-12 (resposta via `maestri ask`
à Gerente de Projeto), ajustadas ao `docs/PRODUCT.md` e ao Adendo 2 do `docs/KICKOFF.md`
(caminho A descartado: o produto não é um emulador, `docs/BRIEF.md:20-25` e
`docs/BRIEF.md:38`). Os ids `JOG`, `EXT` e `REG` são requisitos do `docs/PRODUCT.md`; os ids
`ADR` estão em `docs/DECISIONS.md`.

## Princípios do roadmap

1. **Os dois objetivos andam juntos.** Toda fase a partir da 1 tem um marco do objetivo 2
   (extensibilidade), para ele não virar "depois" (`docs/BRIEF.md:12-13`).
2. **Primeira entrega jogável pequena:** um ato de uma zona (M2.1), antes da zona completa.
3. **Nada se instala sem aprovação** (ADR-0003); por isso o primeiro marco da fase 1 é a
   aprovação das ferramentas.
4. **Datas só depois do caminho escolhido.** Prazo e custo dependem de B, C ou D; a
   Gerente de Engenharia estima no `docs/CONSOLIDATED.md` e a Gerente de Projeto converte em
   datas aqui após o M0.2. O tamanho relativo das fases muda por caminho: no C a fase 1 e a
   fase 2 são as mais longas; no B boa parte do O1 já vem da engine portada e o esforço vai
   para a extensibilidade [dedução, a confirmar no CONSOLIDATED].

## Visão geral

| Fase | Nome | Sai quando | Objetivo |
|------|------|-----------|----------|
| 0 | Discovery (atual) | Rodolfo escolhe o caminho (B, C ou D) e responde as decisões de produto | Decidir com evidência |
| 1 | Prova de conceito do caminho | Casca no Chrome com ROM, imagem, entrada, áudio, 60 fps, harness mínimo e esqueleto de extensibilidade | Provar que o caminho funciona no Chrome e que o repositório nasce separado em núcleo e conteúdo |
| 2 | Fatia vertical | Angel Island completa com paridade verificada e kit de extensão com os três tipos | Primeira prova dos dois objetivos juntos |
| 3 | Jogo completo | Sonic 3 inteiro com paridade, kit de extensão mantido verde | O1 completo; O2 mantido |
| 4 | Publicação | Revisão de propriedade intelectual, licença, README e hospedagem (se o Rodolfo decidir publicar) | Compartilhar sem risco |

## Fase 0: Discovery (atual)

| Marco | Critério de saída | Responsável | Depende de |
|-------|-------------------|-------------|------------|
| M0.1 Rodada 1 consolidada | `docs/CONSOLIDATED.md` compara B, C e D com a régua da seção 7 do `docs/PRODUCT.md`, com recomendação, custo e prazo até M2.3 | Gerente de Engenharia | Benchmark, pesquisa técnica, playbook de IA e PRODUCT (BACKLOG B-01 a B-05) |
| M0.2 Caminho e produto decididos | ADR-0009 (caminho), ADR-0015 (sem fork) e ADR-0016 (linguagem) aceitas pelo Rodolfo; ADR-0014 (o que conta como emulação) e ADR-0011 (emulador só para testes, em princípio) decididas; decisões de produto D-P1 a D-P6 respondidas (`docs/PRODUCT.md`, seção 9); se C ou D, ADR-0010 (acesso à disassembly) decidida | Rodolfo, com o pacote único da seção 6 do `docs/CONSOLIDATED.md` | M0.1 |

## Fase 1: Prova de conceito do caminho escolhido

| Marco | Critério de saída | Requisitos | Depende de |
|-------|-------------------|-----------|------------|
| M1.1 Ferramentas aprovadas | Lista de ferramentas da fase (toolchain, emulador de referência só para testes, bibliotecas) aprovada pelo Rodolfo e registrada; checagem de propriedade intelectual antes de cada commit funcionando | REG-01, REG-03 | M0.2; ADR-0003; ADR-0011 (emulador de referência); ADR-0016 (linguagem da engine define a toolchain) |
| M1.2 ROM carregada e validada | ROM do usuário carregada de arquivo local, validada por hash, sem sair do navegador | JOG-01, JOG-02, REG-04 | M1.1; D-P2 (versão suportada); contratação do Engenheiro de Plataforma Web (`docs/team/roles/web-platform-engineer.md`) |
| M1.3 Primeira imagem | Uma tela de fase desenhada a partir dos dados da ROM, na resolução original | JOG-08 | M1.2; nos caminhos C e D, ADR-0010 (a primeira imagem lê a ROM pelos endereços e formatos documentados na disassembly) |
| M1.4 Entrada e áudio | Teclado e controle movem o personagem; música e efeitos tocam | JOG-05, JOG-06 | M1.3; D-P3 (controle de referência); ADR-0014 (o que conta como emulação no áudio: sintetizador e driver original) |
| M1.5 60 fps medidos | Taxa de quadros medida na máquina de referência, no Chrome estável | JOG-04, JOG-11 | M1.4; D-P3 (máquina de referência) |
| M1.6 Harness mínimo | Replay de entradas e comparação de quadros contra o emulador de referência, rodando em um trecho curto; mudança injetada de propósito é detectada | JOG-09 (base), EXT-07 (base) | M1.1; contratação do Engenheiro de Verificacao (`docs/team/roles/verification-engineer.md`); no caminho C, ADR-0010 e o mapa entre o estado da nossa engine e a RAM original (feito pelo Analista de Disassembly) |
| M1.7 Esqueleto de extensibilidade | Repositório separado em núcleo, plataforma web, leitura do conteúdo original e conteúdo novo; teste de dependências bloqueia o núcleo de importar conteúdo; linter ativo; ADR de arquitetura do repositório aceita; nenhum emulador no build | EXT-01, EXT-02 (linter), REG-06 | M1.1; ADR de arquitetura (Gerente de Engenharia); ADR-0014 (régua da conferência da REG-06); ADR-0016 (linguagem da engine) |

**Saída da fase 1:** M1.1 a M1.7 cumpridos e demonstrados ao Rodolfo no Chrome.

## Fase 2: Fatia vertical (Angel Island Zone)

Angel Island é a primeira das seis zonas (`docs/research/sonic3-internals.md:1039-1042`).

| Marco | Critério de saída | Requisitos | Depende de |
|-------|-------------------|-----------|------------|
| M2.1 Primeira entrega jogável | Angel Island ato 1 jogável com Sonic do início ao fim do ato, no Chrome, com a ROM do usuário; som desejável (D-P4) | JOG-10 (escopo M2.1), JOG-03 | Fase 1; papéis do caminho contratados (ex.: no C, Analista de Disassembly e Desenvolvedor de Engine) |
| M2.2 Zona completa com paridade | Atos 1 e 2 com chefe; replays por ato com paridade verificada pelo harness; áudio sem estalos | JOG-05, JOG-09, JOG-10 (escopo M2.2), JOG-12, EXT-07 | M2.1 |
| M2.3 Kit de extensão v1 | Três exemplos no repositório, cada um com diff só na pasta de conteúdo: uma fase nova, um personagem novo e uma mecânica nova; três guias seguidos por alguém que não os escreveu; esquemas de conteúdo versionados com validador; teste de descoberta com agente novo; replays originais seguem passando | EXT-02 a EXT-09 | M1.7; pode correr em paralelo a M2.2 a partir do M2.1 |

**Saída da fase 2:** M2.2 e M2.3 cumpridos. É a primeira prova dos dois objetivos juntos e
o ponto de reavaliar o caminho se algum critério ficar inviável.

## Fase 3: Jogo completo

| Marco | Critério de saída | Requisitos | Depende de |
|-------|-------------------|-----------|------------|
| M3.1 Sonic 3 completo | Seis zonas com dois atos cada, chefes, special stages e bonus stages; Sonic, Tails e Sonic e Tails; saves persistentes; paridade por replay em todos os atos; kit de extensão (M2.3) continua verde | JOG-07, JOG-09, JOG-10 (escopo M3.1), JOG-13, JOG-14, EXT-07 | Fase 2 |
| M3.2 Ferramentas de criação v1 | Seleção direta de fase, modo de depuração, recarga rápida de conteúdo, pontos de extensão documentados e versionados | EXT-10, EXT-11 | M2.3; papel de ferramentas de conteúdo a especificar pela Especialista em IA (Adendo do `docs/KICKOFF.md`) |
| M3.3 Lock-on com Sonic & Knuckles (opcional) | Só se o Rodolfo escolher em D-P1; escopo e critério definidos quando for decidido | JOG-17 | M3.1; D-P1 |

## Fase 4: Publicação (se o Rodolfo decidir publicar, D-P5)

| Marco | Critério de saída | Requisitos | Depende de |
|-------|-------------------|-----------|------------|
| M4.1 Pronto para publicar | Revisão de propriedade intelectual registrada; inventário de licenças completo; licença do projeto escolhida; README declara uso de IA e exige a ROM do próprio usuário; funciona sem internet após o primeiro acesso | REG-01, REG-02, JOG-15 | M3.1; contratação do Revisor de Propriedade Intelectual como agente permanente, conforme gatilho em `docs/team/roles/ip-compliance-reviewer.md` |
| M4.2 No ar | Hospedagem escolhida pelo Rodolfo; página publicada sem nenhum conteúdo da Sega | REG-01 | M4.1; decisão do Rodolfo sobre hospedagem |

## Dependências de decisão (quem destrava o quê)

| Decisão | Quem decide | Destrava | Situação em 2026-10-12 |
|---------|-------------|----------|------------------------|
| ADR-0009 caminho técnico (B, C ou D) | Rodolfo | Fase 1 inteira | em aberto |
| D-P1 a D-P6 (`docs/PRODUCT.md`, seção 9) | Rodolfo | M1.2, M1.4, M1.5, M2.1, M3.3, fase 4 | em aberto |
| ADR-0010 acesso à disassembly (só C ou D) | Rodolfo | M1.3 nos caminhos C e D; M1.6 no caminho C; M2.1 | em aberto |
| ADR-0011 emulador como ferramenta de referência para testes, nunca como solução | Rodolfo (aprova a instalação) | M1.1, M1.6 | em aberto |
| ADR-0012 caminho D: onde o código decompilado é gerado e o que vai para o repositório (só D) | Rodolfo, com recomendação da Gerente de Engenharia | Fase 1 no caminho D | em aberto |
| ADR de arquitetura do repositório | Gerente de Engenharia | M1.7 | a abrir na fase 1 |
| ADR-0013 caminho A descartado: o projeto não é um emulador | Rodolfo | (restrição permanente, REG-06) | aceita |
| ADR-0014 o que conta como emulação na REG-06 (sintetizador de som, renderizador, driver original) | Rodolfo | M1.4, M1.7 | em aberto, com recomendação |
| ADR-0015 nenhum fork: código próprio do zero, com cinco referências de inspiração | Rodolfo (junto com a ADR-0009) | Fase 1 inteira | proposta |
| ADR-0016 linguagem da engine (recomendação: TypeScript) | Rodolfo (junto com a ADR-0009) | M1.1, M1.7 | proposta |

Fonte da numeração das ADRs: índice de `docs/DECISIONS.md:12-27` (lido em 2026-10-12). Dependências de M1.1, M1.3, M1.4, M1.6 e M1.7 ajustadas pela revisão técnica da Gerente de Engenharia (2026-10-12, via `maestri ask`).

## Histórico

| Data | Versão | Mudança |
|------|--------|---------|
| 2026-10-12 | 0.1 | Primeira versão (Gerente de Projeto), a partir das fases da Gerente de Engenharia, sem o caminho A |
| 2026-10-12 | 0.2 | Revisão técnica da Gerente de Engenharia: ADR-0010 destrava M1.3 (C e D) e M1.6 (C); ADR-0014 destrava M1.4 e M1.7; ADR-0016 destrava M1.1 e M1.7; ADR-0015 entra nas dependências |
