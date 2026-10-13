# Roadmap

Dono: Gerente de Projeto. Versão 0.4, 2026-10-12. Revisão das dependências técnicas:
Gerente de Engenharia.

Base: fases propostas pela Gerente de Engenharia em 2026-10-12, ajustadas ao `docs/PRODUCT.md`
e às decisões do Rodolfo de 2026-10-12 (`docs/BRIEF.md:50-67`): **caminho C**, reimplementação
própria, do zero, sem fork, em **TypeScript**; o produto não é um emulador (`docs/BRIEF.md:20-25`).
Os ids `JOG`, `EXT` e `REG` são requisitos do `docs/PRODUCT.md`; os ids `ADR` estão em
`docs/DECISIONS.md`.

> **Bloqueio principal: o Rodolfo ainda não tem cópia da ROM** (`docs/BRIEF.md:62`), e o time
> não baixa ROM (`docs/BRIEF.md:84`, `:98`). A fase 1 anda em duas trilhas: o que não precisa
> da ROM segue agora; o aceite final do que precisa dela espera a cópia. A coluna "Sem ROM"
> de cada marco diz o que dá para fazer.
>
> **Ação de desbloqueio (do Rodolfo):** obter uma cópia legal da ROM combinada. A Rodada 2
> entrega a ele a pesquisa de como fazer isso no Brasil, só com fontes oficiais e sem nenhum
> site de download de ROM (Gerente de Engenharia, 2026-10-12, via `maestri ask`).

## Princípios do roadmap

1. **Os dois objetivos andam juntos.** Toda fase a partir da 1 tem um marco do objetivo 2
   (extensibilidade), para ele não virar "depois" (`docs/BRIEF.md:12-13`).
2. **Primeira entrega jogável pequena:** Angel Island ato 1 (M2.1), antes da zona completa
   (D-P4, `docs/BRIEF.md:64`).
3. **Nada se instala sem aprovação** (ADR-0003); por isso o primeiro marco da fase 1 é a
   aprovação das ferramentas.
4. **Sem ROM, priorizar o que não depende dela:** infraestrutura, esqueleto de extensibilidade,
   esquemas de conteúdo, especificações a partir da disassembly e um piloto pequeno de física.
   Do M2.3 só se adianta o que não depende da engine (esquemas, validador e estrutura de
   pastas); os três exemplos do kit esperam a engine. Ajuste da Gerente de Engenharia,
   2026-10-12.
5. **Prazo:** a estimativa da Gerente de Engenharia para o caminho C é de cerca de 1 a 5 meses
   até o M2.3, com 4 a 6 agentes em paralelo, sem contar o tempo do Rodolfo
   (`docs/CONSOLIDATED.md:65`, `:81-92`) [dedução da Gerente de Engenharia, a calibrar com o
   piloto da fase 1]. O Rodolfo liberou até 6 agentes em paralelo (`docs/BRIEF.md:60`). Os marcos
   que dependem da ROM ficam sem data até a cópia existir.

## Visão geral

| Fase | Nome | Sai quando | Objetivo | Situação |
|------|------|-----------|----------|----------|
| 0 | Discovery | Rodolfo escolhe o caminho e responde as decisões de produto | Decidir com evidência | concluída em 2026-10-12 |
| 1 | Prova de conceito do caminho C | Casca no Chrome com ROM, imagem, entrada, áudio, 60 fps, harness mínimo e esqueleto de extensibilidade | Provar que o caminho funciona no Chrome e que o repositório nasce separado em núcleo e conteúdo | pode começar; aceite final de parte dos marcos espera a ROM |
| 2 | Fatia vertical | Angel Island completa com paridade verificada e kit de extensão com os três tipos | Primeira prova dos dois objetivos juntos | M2.1 e M2.2 bloqueados sem ROM; M2.3 pode adiantar com conteúdo próprio |
| 3 | Jogo completo | Sonic 3 inteiro com paridade, kit de extensão mantido verde | O1 completo; O2 mantido | depende da ROM |
| 4 | Publicação (D-P5: só local até aqui) | Revisão de propriedade intelectual, licença, README e hospedagem | Compartilhar sem risco | futura |

## Fase 0: Discovery (concluída)

| Marco | Critério de saída | Situação |
|-------|-------------------|----------|
| M0.1 Rodada 1 consolidada | `docs/CONSOLIDATED.md` compara B, C e D com a régua da seção 7 do `docs/PRODUCT.md` | feito |
| M0.2 Caminho e produto decididos | Caminho, sem fork, linguagem, leitura da disassembly, o que conta como emulação, emulador para testes e D-P1 a D-P6 decididos | feito: decisões em `docs/BRIEF.md:50-67`; registro nas ADRs a cargo da Gerente de Engenharia |

## Fase 1: Prova de conceito do caminho C

Coluna "Sem ROM": **sim** = o marco fecha sem ROM; **parcial** = constrói e testa com dados
sintéticos feitos pelo time, e o aceite final espera a ROM; **não** = bloqueado. Classificação
proposta pela Gerente de Projeto e confirmada pela Gerente de Engenharia em 2026-10-12, com os
acréscimos dela incorporados na coluna "O que anda sem ROM".

| Marco | Critério de saída | Requisitos | Sem ROM | O que anda sem ROM | Depende de |
|-------|-------------------|-----------|---------|--------------------|------------|
| M1.1 Ferramentas aprovadas | Lista de ferramentas da fase (toolchain TypeScript, emulador de referência só para testes, bibliotecas) aprovada pelo Rodolfo e registrada; checagem de propriedade intelectual antes de cada commit funcionando | REG-01, REG-03 | sim | Lista de ferramentas, inclusive a do emulador de referência (versão, origem, hash); checagem com arquivos sintéticos. Já instalados neste Mac: Node 24.14.1, npm 11.11.0 e pnpm 10.33.0 (`--version`, 2026-10-12); os pacotes npm do projeto (TypeScript, testes, linter) ainda precisam de aprovação. **Instalar o emulador só faz sentido com ROM** | ADR-0003; ADR-0011 (versão, origem e hash do emulador aprovados antes de instalar, `docs/BRIEF.md:59`); ADR-0016 (TypeScript) |
| M1.2 ROM carregada e validada | ROM do usuário carregada de arquivo local, validada por hash, sem sair do navegador | JOG-01, JOG-02, REG-04 | parcial | Seletor, recusa de arquivos sintéticos, prova de que nada vai para a rede, armazenamento local. O carregador aceita a forma que o Rodolfo tiver: imagem combinada única de 4 MB (o A.I.R. confere `size=0x400000`, `docs/reuse/CANDIDATES.md:228`) ou dois arquivos de cartucho (S&K e Sonic 3, 2 MB cada, no esquema lock-on); qual forma é pergunta da Rodada 2. Hash pré-cadastrado de fonte pública e confirmado com a cópia dele | M1.1; contratação do Engenheiro de Plataforma Web; **aceite com a ROM real e hash fixado: cópia do Rodolfo** |
| M1.3 Primeira imagem | Uma tela de fase desenhada a partir dos dados da ROM, na resolução original | JOG-08 | parcial | Renderizador próprio testado com tiles e paletas sintéticos; leitura dos formatos da ROM (descompressores e endereços na ROM combinada) implementada a partir da especificação e testada com vetores sintéticos escritos à mão na própria especificação | M1.2; ADR-0010 (clone parcial, `docs/BRIEF.md:57`); **desenhar a fase original: cópia do Rodolfo** |
| M1.4 Entrada e áudio | Teclado move o personagem; música e efeitos tocam | JOG-05, JOG-06 | parcial | Teclado com cena sintética; cadeia de áudio (AudioWorklet, latência, sem estalo com sinal sintético). O sintetizador FM próprio também anda sem ROM, mas **fica sem dono na Rodada 2** pelo teto de 6 agentes e entra quando abrir vaga | M1.3; D-P3 (teclado, `docs/BRIEF.md:63`); ADR-0014 (sintetizador próprio permitido, driver original emulado não, `docs/BRIEF.md:58`); **música e efeitos originais: cópia do Rodolfo** |
| M1.5 60 fps medidos | Taxa de quadros medida no Mac de referência (`docs/PRODUCT.md`, seção 9.2), no Chrome estável | JOG-04, JOG-11 | parcial | Medição provisória com cena sintética | M1.4; **revalidação com conteúdo original: cópia do Rodolfo** |
| M1.6 Harness mínimo | Replay de entradas e comparação de quadros contra o emulador de referência, em um trecho curto; mudança injetada de propósito é detectada | JOG-09 (base), EXT-07 (base) | parcial | Formato de replay, determinismo da nossa engine, detecção de divergência injetada, mapa de RAM e mapa entre o estado da engine e a RAM original (especificação do Analista de Disassembly) | M1.1; contratação do Engenheiro de Verificacao; ADR-0010 e o mapa feito pelo Analista de Disassembly; **comparação com o original (emulador rodando a ROM): cópia do Rodolfo** |
| M1.7 Esqueleto de extensibilidade | Repositório separado em núcleo, plataforma web, leitura do conteúdo original e conteúdo novo; teste de dependências bloqueia o núcleo de importar conteúdo; linter ativo; ADR-0019 (arquitetura) aceita; nenhum emulador no build | EXT-01, EXT-02 (linter), REG-06 | sim | Tudo, com conteúdo próprio do time | M1.1; ADR-0019 (arquitetura, Gerente de Engenharia); ADR-0014; ADR-0016 |

Também anda sem ROM na fase 1:

- **Especificações de comportamento** do Analista de Disassembly, lendo a disassembly por um
  **clone parcial**: sem blobs, com sparse-checkout só de `*.asm` e documentação, num commit
  fixo, em `.scratch/clones/` (ADR-0010; exceção da regra 1, `docs/BRIEF.md:93-98`). Clone
  completo é proibido: a árvore da skdisasm traz `Split/s3.bin` e `Split/sk.bin` com 2.097.152
  bytes cada (metadados por `gh api repos/sonicretro/skdisasm/git/trees/HEAD?recursive=1`,
  acesso 2026-10-12) [dedução da Gerente de Engenharia: pelo nome e tamanho, as ROMs], 6
  executáveis `.exe` (mesma consulta) e arquivos de dados do jogo; clonar tudo equivaleria a
  baixar a ROM.
- **Física do jogador a partir da especificação**, com testes unitários, limitada ao piloto de
  10 a 20 unidades (`docs/ai/AI_PLAYBOOK.md`, seção 8.3) para calibrar custo sem acumular código
  que a paridade pode mandar refazer. A paridade com o original espera a ROM.

**Saída da fase 1:** M1.1 a M1.7 cumpridos e demonstrados ao Rodolfo no Chrome. Sem ROM, a fase
pode chegar a "M1.1 e M1.7 cumpridos; M1.2 a M1.6 cumpridos na parte sintética", e o aceite final
de M1.2 a M1.6 acontece quando a cópia existir.


## Fase 2: Fatia vertical (Angel Island Zone)

Angel Island é a primeira das seis zonas (`docs/research/sonic3-internals.md:1039-1042`).

| Marco | Critério de saída | Requisitos | Sem ROM | Depende de |
|-------|-------------------|-----------|---------|------------|
| M2.1 Primeira entrega jogável | Angel Island ato 1 jogável com Sonic do início ao fim do ato, no Chrome, com a ROM do usuário; som desejável (D-P4) | JOG-10 (escopo M2.1), JOG-03 | não | Fase 1; Analista de Disassembly e Desenvolvedor de Engine contratados; **cópia do Rodolfo** |
| M2.2 Zona completa com paridade | Atos 1 e 2 com chefe; replays por ato com paridade verificada pelo harness; áudio sem estalos | JOG-05, JOG-09, JOG-10 (escopo M2.2), JOG-12, EXT-07 | não | M2.1 |
| M2.3 Kit de extensão v1 | Três exemplos no repositório, cada um com diff só na pasta de conteúdo: uma fase nova, um personagem novo e uma mecânica nova; três guias seguidos por alguém que não os escreveu; esquemas de conteúdo em arquivos de texto (D-P6), versionados, com validador; teste de descoberta com agente novo; replays originais seguem passando | EXT-02 a EXT-09 | parcial: só se adianta o que não depende da engine (esquemas de conteúdo versionados, validador e estrutura de pastas); os três exemplos e os guias vêm depois da engine; "jogável com Sonic", replays originais e EXT-09 esperam a ROM | M1.7; decisão sobre arte e música por IA até aqui (`docs/BRIEF.md:67`) |

**Saída da fase 2:** M2.2 e M2.3 cumpridos. É a primeira prova dos dois objetivos juntos e
o ponto de reavaliar o caminho se algum critério ficar inviável.

## Fase 3: Jogo completo

| Marco | Critério de saída | Requisitos | Depende de |
|-------|-------------------|-----------|------------|
| M3.1 Sonic 3 completo | Seis zonas do Sonic 3 com dois atos cada, chefes, special stages e bonus stages; Sonic, Tails e Sonic e Tails; saves persistentes; paridade por replay em todos os atos; kit de extensão (M2.3) continua verde | JOG-07, JOG-09, JOG-10 (escopo M3.1), JOG-13, JOG-14, JOG-18, EXT-07 | Fase 2 |
| M3.2 Ferramentas de criação v1 | Seleção direta de fase, modo de depuração, recarga rápida de conteúdo, pontos de extensão documentados e versionados | EXT-10, EXT-11 | M2.3; papel de ferramentas de conteúdo a especificar pela Especialista em IA (Adendo do `docs/KICKOFF.md`) |
| M3.3 Zonas do Sonic & Knuckles (opcional) | Marco opcional decidido pelo Rodolfo (D-P1, `docs/BRIEF.md:61`); escopo e critério definidos quando for ativado | JOG-17 | M3.1 |

## Fase 4: Publicação (só local até aqui, D-P5)

| Marco | Critério de saída | Requisitos | Depende de |
|-------|-------------------|-----------|------------|
| M4.1 Pronto para publicar | Revisão de propriedade intelectual registrada; inventário de licenças completo; licença do projeto escolhida; README declara uso de IA e exige a ROM do próprio usuário; funciona sem internet após o primeiro acesso | REG-01, REG-02, JOG-15 | M3.1; Revisor de Propriedade Intelectual como agente permanente, conforme gatilho em `docs/team/roles/ip-compliance-reviewer.md` |
| M4.2 No ar | Hospedagem escolhida pelo Rodolfo; página publicada sem nenhum conteúdo da Sega | REG-01 | M4.1; decisão do Rodolfo sobre hospedagem |

## Dependências de decisão (quem destrava o quê)

| Decisão | Destrava | Situação em 2026-10-12 |
|---------|----------|------------------------|
| **Cópia legal da ROM combinada (Rodolfo)** | Aceite final de M1.2 a M1.6; instalação do emulador de testes; M2.1, M2.2 e fase 3 | **pendente: principal bloqueio**; a Rodada 2 entrega a pesquisa de como obter |
| ADR-0009, ADR-0015 caminho C, do zero, sem fork | Fase 1 | aceita (`docs/DECISIONS.md:23`, `:29`; `docs/BRIEF.md:54-56`) |
| ADR-0016 TypeScript puro | M1.1, M1.7 | aceita (`docs/DECISIONS.md:30`) |
| ADR-0010 clone parcial da disassembly (sem blobs, só `*.asm` e documentação), com sala limpa | M1.3, M1.6, M2.1 | aceita, com a regra do clone parcial (`docs/DECISIONS.md:24`; `docs/BRIEF.md:57`, `:93-98`) |
| ADR-0014 só o driver de som original emulado é proibido | M1.4, M1.7 | aceita (`docs/DECISIONS.md:28`) |
| ADR-0011 emulador só para testes, com versão, origem e hash aprovados antes de instalar | M1.1, M1.6 | aceita (`docs/DECISIONS.md:25`); lista exata no M1.1; instalação só com ROM |
| D-P1 a D-P6 | M1.2, M1.4, M1.5, M2.1, M3.3, fase 4 | decididas (`docs/BRIEF.md:61-66`) |
| Arte e música por IA no conteúdo novo | M2.3 | decidir até o M2.3 (`docs/BRIEF.md:67`) |
| ADR-0017 teto de 6 agentes rodando em paralelo | Tamanho do time por onda (`docs/KICKOFF.md`, seção 3) | aceita (`docs/DECISIONS.md:31`); interpretação da contagem a confirmar pelo Rodolfo |
| ADR-0018 fase 1 sem ROM | Trilhas sem ROM (coluna "Sem ROM" da fase 1) e gatilho do Desenvolvedor de Engine | aceita (`docs/DECISIONS.md:32`) |
| ADR-0019 arquitetura do repositório | M1.7 | a abrir na fase 1 (Gerente de Engenharia) |
| ADR-0012 (só caminho D) | nada | não se aplica: caminho C escolhido |

## Histórico

| Data | Versão | Mudança |
|------|--------|---------|
| 2026-10-12 | 0.1 | Primeira versão (Gerente de Projeto), a partir das fases da Gerente de Engenharia, sem o caminho A |
| 2026-10-12 | 0.2 | Revisão técnica da Gerente de Engenharia: ADR-0010 destrava M1.3 (C e D) e M1.6 (C); ADR-0014 destrava M1.4 e M1.7; ADR-0016 destrava M1.1 e M1.7; ADR-0015 entra nas dependências |
| 2026-10-12 | 0.3 | Decisões do Rodolfo: fase 0 concluída, caminho C em TypeScript; falta de ROM como bloqueio principal, com a ação de desbloqueio; coluna "Sem ROM" nas fases 1 e 2, confirmada pela Gerente de Engenharia com 9 ajustes (clone parcial, emulador só com ROM, duas formas de cópia, leitores de formato com vetores sintéticos, sintetizador FM sem dono na Rodada 2, mapa de RAM, piloto de física, só esquemas adiantados do M2.3); prazo estimado do consolidado; M3.3 passa a ser as zonas do Sonic & Knuckles |
| 2026-10-12 | 0.4 | Dependências de decisão: ADRs do pacote marcadas como aceitas; ADR-0017 (teto de 6 agentes) e ADR-0018 (fase 1 sem ROM) incluídas; ADR de arquitetura vira ADR-0019 (pedido da Gerente de Engenharia) |
