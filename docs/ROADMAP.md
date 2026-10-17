# Roadmap

Dono: Gerente de Projeto. Versão 0.10, 2026-10-17. Revisão das dependências técnicas:
Gerente de Engenharia.

Base: fases propostas pela Gerente de Engenharia em 2026-10-12, ajustadas ao `docs/PRODUCT.md`
e às decisões do Rodolfo de 2026-10-12: pacote da Rodada 1 (`docs/BRIEF.md:50-67`), com o
**caminho C**, reimplementação própria, do zero, sem fork, em **TypeScript**; e decisões da
Rodada 2 (`docs/BRIEF.md:69-80`). O produto não é um emulador (`docs/BRIEF.md:20-25`). Os ids
`JOG`, `EXT` e `REG` são requisitos do `docs/PRODUCT.md`; os ids `ADR` estão em
`docs/DECISIONS.md`; as tarefas `V`, `W`, `D`, `T`, `E`, `G` e `P` estão no `docs/KICKOFF.md`.

> **ROM disponível desde 2026-10-17.** O Rodolfo forneceu a cópia combinada (imagem única de 4 MiB,
> SHA-1 igual ao público). A procedência é decisão e responsabilidade dele (`docs/PRODUCT.md`,
> seção 9.1). Cada marco da fase 1 mantém um **aceite provisório** (dados sintéticos) e um
> **aceite final** (com a ROM). O portão H já está aberto. O aceite final depende das implementações
> e do emulador de testes, que ainda precisa da aprovação do Rodolfo (ADR-0011). O time continua sem baixar ROM
> (`docs/BRIEF.md:84`).
>
> **Portão do harness (ADR-0021):** nenhum código de engine ou de funcionalidade (casca web,
> núcleo, leitores de formato, renderizador, áudio) entra antes de o harness estar verde
> (`docs/BRIEF.md:77`). Por isso o código de M1.2 a M1.5 só começa depois do portão.
> Situação: **aberto em 2026-10-17** pela Gerente de Engenharia, com as provas de V0, V8, V2 e V4
> (`docs/DECISIONS.md:35`, `:590-591`; commit `33d9b97`; `docs/KICKOFF.md`, A9).

## Princípios do roadmap

1. **Os dois objetivos andam juntos.** Toda fase a partir da 1 tem um marco do objetivo 2
   (extensibilidade), para ele não virar "depois" (`docs/BRIEF.md:12-13`).
2. **Primeira entrega jogável pequena:** Angel Island ato 1 (M2.1), antes da zona completa
   (D-P4, `docs/BRIEF.md:64`).
3. **Harness primeiro.** Na fase 1, a ordem é: ambiente, checagens e esqueleto de replay
   provados com erro injetado; portão aberto pela Gerente de Engenharia; só então o código da
   casca e da engine (`docs/BRIEF.md:77`; ADR-0021; `docs/KICKOFF.md`, Adendo 1, A3).
4. **Tudo em container.** Instalação de pacotes, build, testes, linter e Playwright rodam em
   container Docker com imagens oficiais fixadas por digest; no Mac ficam só Docker, git e o
   Chrome (`docs/BRIEF.md:76`; ADR-0020). O Chrome do Mac fica para o aceite manual e a medição de
   quadros por segundo (`docs/KICKOFF.md`, Adendo 1, A2).
5. **Entrega no GitHub privado.** A Gerente de Engenharia faz push para o repositório privado
   depois de cada commit, nunca com force push e nunca tornando o repositório público
   (`docs/BRIEF.md:78`; ADR-0022). O CI no GitHub Actions roda o mesmo comando único de checagem,
   só na parte que não precisa de ROM (ADR-0021, decisão 3).
6. **Sem ROM, priorizar o que não depende dela:** harness, esqueleto de extensibilidade,
   especificações a partir da disassembly e, depois do portão, a parte sintética da casca e um
   piloto pequeno de física. Do M2.3 só se adianta o que não depende da engine (esquemas,
   validador e estrutura de pastas); os três exemplos do kit esperam a engine.
7. **Prazo:** a estimativa da Gerente de Engenharia para o caminho C é de cerca de 1 a 5 meses
   até o M2.3, com 4 a 6 agentes em paralelo, sem contar o tempo do Rodolfo
   (`docs/CONSOLIDATED.md:65`, `:81-92`) [dedução da Gerente de Engenharia, a calibrar com o
   piloto da fase 1]. Teto de 6 agentes em paralelo (`docs/BRIEF.md:60`, `:74`; ADR-0017). Datas
   da fase 1 em dois cenários na seção "Datas estimadas da fase 1" (tarefa P2).

## Visão geral

| Fase | Nome | Sai quando | Objetivo | Situação em 2026-10-17 |
|------|------|-----------|----------|------------------------|
| 0 | Discovery | Rodolfo escolhe o caminho e responde as decisões de produto | Decidir com evidência | concluída |
| 1 | Prova de conceito do caminho C | Harness verde; casca no Chrome com ROM, imagem, entrada, áudio, 60 fps; harness mínimo; esqueleto de extensibilidade | Provar que o caminho funciona no Chrome e que o repositório nasce separado em núcleo e conteúdo | em andamento: ondas 1a, 1b e 2 executadas; portão H aberto e M1.7 aceito (`33d9b97`); CI V7 verde (`a28279a`); M1.2 com aceite provisório (W2) e gatilho 5/5 de Engine atendido |
| 2 | Fatia vertical | Angel Island completa com paridade verificada e kit de extensão com os três tipos | Primeira prova dos dois objetivos juntos | ROM disponível; M2.1 e M2.2 dependem da fase 1, da engine e da paridade ainda pendentes; do M2.3 pode avançar a parte que não depende da engine |
| 3 | Jogo completo | Sonic 3 inteiro com paridade, kit de extensão mantido verde | O1 completo; O2 mantido | depende da fase 2 e da paridade; ROM já disponível |
| 4 | Publicação (D-P5: só local até aqui) | Revisão de propriedade intelectual, licença, README e hospedagem | Compartilhar sem risco | futura |

## Fase 0: Discovery (concluída)

| Marco | Critério de saída | Situação |
|-------|-------------------|----------|
| M0.1 Rodada 1 consolidada | `docs/CONSOLIDATED.md` compara B, C e D com a régua da seção 7 do `docs/PRODUCT.md` | feito |
| M0.2 Caminho e produto decididos | Caminho, sem fork, linguagem, leitura da disassembly, o que conta como emulação, emulador para testes e D-P1 a D-P6 decididos | feito (`docs/BRIEF.md:50-67`; ADRs aceitas em `docs/DECISIONS.md:23-32`) |

## Fase 1: Prova de conceito do caminho C

### Time da fase (teto de 6, ondas em `docs/KICKOFF.md`, seção 3)

| Onda | Movimento | Situação em 2026-10-12 |
|------|-----------|------------------------|
| 1a | Entram Analista de Disassembly e Engenheiro de Verificacao; saem Analista de Repositorios Open Source e Pesquisador de Benchmark | **executada** (commit `93feb0f`; `docs/team/ROSTER.md:10`, `:12`) |
| 1b | Entra Engenheiro de Plataforma Web; sai Especialista em IA (depois de I1 a I3) | **executada** (commit `09b11f2`) |
| 2 | Sai Pesquisador Tecnico Mega Drive (depois de T1 a T3); vaga reservada ao Desenvolvedor de Engine | **executada** (commit `29222c1`) |
| 3 | Entra Desenvolvedor de Engine, no gatilho da ADR-0018 (regra 4) mais "harness verde" | **gatilho atendido em 2026-10-17**: M1.7 aceito, vaga e portão atendidos; **5 de 5 especificações aprovadas** com a aprovação final de D3 (b) (`docs/specs/INDEX.md:275-287`, `:294-295`); contratação a cargo da Gerente de Engenharia |

### Sequência

1. **Antes do portão:** M1.1, a estrutura e as regras do M1.7 e o esqueleto de replay do M1.6
   (tarefas G2, V0, V8, V1, V2, V4 e V7). Em paralelo, sem esperar o portão: especificações
   (D1 a D3), pesquisa (T1 a T3) e o desenho da casca em `docs/platform/ARCHITECTURE.md`.
2. **Portão H:** a Gerente de Engenharia confere as provas e abre o portão na ADR-0021 (G8).
3. **Depois do portão:** código de M1.2 a M1.5 (W1 a W5) e, com vaga e gatilho, o piloto de
   física (E1).
4. **Quando houver ROM:** aceite final de M1.2 a M1.6.

### Marcos

Coluna "Sem ROM": **sim** = o marco fecha sem ROM; **parcial** = o aceite provisório sai com
dados sintéticos feitos pelo time e o aceite final espera a ROM. Classificação confirmada pela
Gerente de Engenharia em 2026-10-12 (ADR-0018).

| Marco | Critério de saída | Requisitos | Portão | Sem ROM | Aceite provisório (sem ROM) | Aceite final (com ROM) | Depende de |
|-------|-------------------|-----------|--------|---------|-----------------------------|------------------------|------------|
| M1.1 Ferramentas e ambiente | Toolchain do Anexo A (aprovada, `docs/BRIEF.md:73`) instalada só dentro do container, com imagens fixadas por digest (ADR-0020); checagem de propriedade intelectual dentro do comando único; hook `pre-commit`; lista do emulador de testes aprovada | REG-01, REG-03 | antes (faz parte do portão) | sim | **Em 2026-10-17: V0, V1, V2, V8 e V7 provados (CI verde em `a28279a`); falta a lista do emulador (V5).** Ambiente Docker sobe com um comando (V0); checagem de propriedade intelectual com arquivos sintéticos (V1); hooks (V2); cada um provado com erro injetado e saída em `docs/qa/`; lista do emulador com versão, origem e hash (V5) | Instalação do emulador de testes, que só faz sentido com ROM (ADR-0011) | ADR-0020, ADR-0021, ADR-0011; Engenheiro de Verificacao (contratado na onda 1a) |
| M1.7 Esqueleto de extensibilidade | ADR-0019 aceita; estrutura de pastas com núcleo, plataforma web, leitura do conteúdo original e conteúdo novo; teste de dependências bloqueia o núcleo de importar conteúdo; linter com a regra do ponto fixo; nenhum emulador no build; página mínima no Chrome | EXT-01, EXT-02 (linter), REG-06 | estrutura e regras antes (V8); página mínima depois (W1) | sim | **Aceito em 2026-10-17** pela Gerente de Engenharia: pastas da ADR-0019, teste de dependências e linter ativos, cada regra provada (`docs/KICKOFF.md`, A9). O servidor local e a página mínima (W1, `207562c`) passam a contar no M1.2 | Igual ao provisório | ADR-0019 (G2, antes do V8); ADR-0014; ADR-0016 |
| M1.6 Harness mínimo | Replay de entradas e comparação de quadros contra o emulador de referência, em um trecho curto; mudança injetada de propósito é detectada | JOG-09 (base), EXT-07 (base) | esqueleto de replay antes (faz parte do portão) | parcial | Esqueleto de replay determinístico: mesmo replay, mesmos hashes; divergência injetada no quadro N aparece no quadro N (V4); estratégia em `docs/qa/VERIFICATION.md` (V3); mapa de RAM inicial (D3 d) | Comparação com o original, com o emulador rodando a ROM do Rodolfo | V4, D3 (d); emulador instalado (M1.1 final); B-00 |
| **Portão H: harness verde** | (a) ambiente Docker; (b) comando único de checagem (tipos, linter, dependências, propriedade intelectual, testes) que falha se qualquer etapa falhar; (c) hook `pre-commit` e hooks do Claude Code; (d) esqueleto de replay determinístico; cada item provado com erro injetado. O CI (V7) roda o mesmo comando e foi entregue depois do portão | REG-01, EXT-07 (parte sem ROM) | é o portão | sim | **Aberto em 2026-10-17** com as provas de V0, V8, V2 e V4 (`docs/qa/proofs/`; `docs/DECISIONS.md:590-591`) | Não se aplica | M1.1 (parte do V0 a V2); estrutura e regras do M1.7; esqueleto do M1.6 |
| M1.2 ROM carregada e validada | ROM do usuário carregada de arquivo local, validada por hash, sem sair do navegador | JOG-01, JOG-02, REG-04 | depois | parcial | **Aceite provisório em 2026-10-17** (`docs/qa/proofs/2026-10-17-w2-rom.md`: 65/65 Node e 12/12 Chromium sem rede, 60 s de privacidade e regressão `pagehide`). Carregador (W2) com arquivos sintéticos: aceita as duas formas de cópia (imagem única de 4 MB ou dois arquivos de cartucho), recusa arquivo vazio, aleatório ou com cabeçalho alterado; teste no navegador do container do Playwright prova que nenhuma requisição leva bytes do arquivo; hashes pré-cadastrados de fonte pública (T3, D3 a) | Aceitar a cópia real do Rodolfo e confirmar o hash, calculado no computador dele | Portão H; Engenheiro de Plataforma Web (onda 1b); T3; D3 (a); B-00 |
| M1.3 Primeira imagem | Uma tela de fase desenhada a partir dos dados da ROM, na resolução original | JOG-08 | depois | parcial | Renderizador (W3) com planos, sprites e paletas sintéticos em 320 x 224 com escala inteira; descompressores escritos a partir da especificação D3 (b) e testados com os vetores escritos à mão nela | Desenhar uma tela da Angel Island a partir da ROM do Rodolfo | M1.2 (provisório aceito); D3 (b, aprovada) e (c); ADR-0010; B-00 |
| M1.4 Entrada e áudio | Teclado move o personagem; música e efeitos tocam | JOG-05, JOG-06 | depois | parcial | Teclado com cena sintética; cadeia de áudio (AudioWorklet, latência medida, sem estalo com sinal sintético) (W4). Sintetizador FM próprio sem dono na Rodada 2 (B-40) | Música e efeitos originais tocando, sem estalo | M1.3; D-P3 (teclado, `docs/BRIEF.md:63`); ADR-0014 (`docs/BRIEF.md:58`); B-00 |
| M1.5 60 fps medidos | Taxa de quadros medida no Mac de referência (`docs/PRODUCT.md`, seção 9.2), no Chrome estável | JOG-04, JOG-11 | depois | parcial | Medição provisória com cena sintética no Chrome do Mac, registrada em `docs/platform/PERFORMANCE.md` (W5) | Revalidação com conteúdo original | M1.4; B-00 |

Também anda sem ROM na fase 1, sem esperar o portão:

- **Especificações de comportamento** do Analista de Disassembly (D1 a D3), lendo a disassembly
  por um **clone parcial**: sem blobs, com sparse-checkout só de `*.asm` e documentação, num
  commit fixo, em `.scratch/clones/` (ADR-0010; exceção da regra 1, `docs/BRIEF.md:93-99`). Clone
  completo é proibido: a árvore da skdisasm traz `Split/s3.bin` e `Split/sk.bin` com 2.097.152
  bytes cada (metadados por `gh api repos/sonicretro/skdisasm/git/trees/HEAD?recursive=1`,
  acesso 2026-10-12) [dedução da Gerente de Engenharia: pelo nome e tamanho, as ROMs], 6
  executáveis `.exe` (mesma consulta) e arquivos de dados do jogo; clonar tudo equivaleria a
  baixar a ROM.
- **Pesquisa da ROM** (T1 a T3): como obter a cópia, como as zonas do Sonic 3 se comportam no
  jogo combinado e como identificar a imagem por metadado público.
- **Avaliação do teste diferencial por rotina** (V6, ADR-0023): só avaliação, nada instalado.

Depois do portão e com vaga e gatilho: **piloto de física do jogador** (E1), limitado a 10 a 20
unidades (`docs/ai/AI_PLAYBOOK.md`, seção 8.3), para calibrar custo sem acumular código que a
paridade pode mandar refazer.

**Saída da fase 1:** todos os marcos com aceite final e demonstrados ao Rodolfo no Chrome. Sem
ROM, a fase chega a "M1.1, M1.7 e portão cumpridos; M1.2 a M1.6 com aceite provisório", e o aceite
final de M1.2 a M1.6 acontece quando a cópia existir. Critério de saída da Rodada 2 em
`docs/KICKOFF.md`, seção 2.

## Datas estimadas da fase 1 (tarefa P2)

**Tudo aqui é estimativa a recalibrar no piloto** (`docs/ai/AI_PLAYBOOK.md`, seção 8.3).

**Estimativas da Gerente de Engenharia** (2026-10-12, via `maestri ask`, todas [dedução], em
agente-dias de um agente):

| Bloco | Esforço | Base citada por ela |
|-------|---------|---------------------|
| Portão H (V0, V1, V8, V2, V4, V7) | 4 a 10 agente-dias | Cerca de um terço dos 15 a 30 agente-dias do harness inicial completo, que inclui o emulador (`docs/team/roles/verification-engineer.md:178`) |
| Casca sintética (W1 a W5), a partir do portão | 10 a 25 agente-dias | `docs/team/roles/web-platform-engineer.md:131` |
| Instalação do emulador (V5, depois da aprovação do Rodolfo) e aceite final de M1.2 a M1.6 | sem estimativa | Depende da escolha do emulador |

**Premissas da conversão em datas** [dedução da Gerente de Projeto]:
- 1 agente-dia de um agente equivale a 1 dia corrido, porque cada bloco tem um único dono:
  o portão é do Engenheiro de Verificacao e a casca, do Engenheiro de Plataforma Web.
- O trabalho começa em 2026-10-13, o dia seguinte à onda 1a.
- O Engenheiro de Plataforma Web entra na onda 1b, antes do portão. Até o portão ele só faz
  documentação, e a casca começa no dia seguinte ao portão.
- A ADR-0019 (G2), que vem antes do V8, cabe dentro da faixa do portão.
- Não entra o tempo do Rodolfo para aprovar ou testar.

Datas calculadas com `date -j -v+Nd` a partir de 2026-10-12.

| Marco | Cenário 1: ROM chega até 2026-10-26 (2 semanas) | Cenário 2: ROM chega depois de 2026-10-26 |
|-------|-------------------------------------------------|-------------------------------------------|
| Portão H aberto (inclui estrutura do M1.7 e esqueleto do M1.6) | **aberto em 2026-10-17** (estimativa era 2026-10-16 a 2026-10-22) | não se aplica (cenário 1 em vigor) |
| Casca sintética pronta: M1.2 a M1.5 com aceite provisório | 2026-10-27 a 2026-11-11 (estimativa provisória já registrada a partir da abertura do portão; 10 a 25 agente-dias a partir de 2026-10-18, a recalibrar com a implementação) | não se aplica |
| Emulador de testes instalado (depois da aprovação do V5) | Logo depois da chegada da ROM, em paralelo com a casca; sem estimativa | A partir da data em que a ROM chegar; sem estimativa |
| Aceite final de M1.2 a M1.6 | Começa quando houver emulador e a parte sintética de cada marco; ROM já disponível. A faixa provisória da casca é a da linha anterior correspondente; trecho de aceite final sem estimativa | Começa na data em que a ROM chegar; até lá a fase 1 fica em "aceite provisório"; sem estimativa |
| Saída da fase 1 | Depois do aceite final; sem data até haver estimativa do emulador | Depende da data da ROM; sem data |
| M2.1 (Angel Island ato 1) e seguintes | Sem data: depende do Desenvolvedor de Engine (onda 3) e do aceite final da fase 1 | Sem data |

**Cenário em vigor: 1.** A ROM chegou em 2026-10-17, antes de 2026-10-26 (`docs/PRODUCT.md`, seção 9.1). Agora o portão está aberto e a ROM está disponível; o aceite final depende das implementações e do emulador de testes.

**Leitura dos cenários** [dedução da Gerente de Projeto]:
- No cenário 1, o Engenheiro de Verificacao fica livre depois do portão para instalar o emulador
  e preparar a comparação com o original, enquanto a casca é construída. A fase 1 pode fechar
  pouco depois da casca sintética.
- No cenário 2, a casca termina igual, mas o Engenheiro de Verificacao pode ficar sem trabalho
  que dependa da ROM depois do portão. A Gerente de Engenharia decide se ele segue em outra
  frente ou se é dispensado e volta sob demanda (regra de agente ocioso, ADR-0005).

## Fase 2: Fatia vertical (Angel Island Zone)

Angel Island é a primeira das seis zonas (`docs/research/sonic3-internals.md:1039-1042`).

| Marco | Critério de saída | Requisitos | Sem ROM | Depende de |
|-------|-------------------|-----------|---------|------------|
| M2.1 Primeira entrega jogável | Angel Island ato 1 jogável com Sonic do início ao fim do ato, no Chrome, com a ROM do usuário; som desejável (D-P4) | JOG-10 (escopo M2.1), JOG-03 | não | Fase 1; Desenvolvedor de Engine contratado (ADR-0018, regra 4, mais harness verde); **cópia do Rodolfo** |
| M2.2 Zona completa com paridade | Atos 1 e 2 com chefe; replays por ato com paridade verificada pelo harness; áudio sem estalos | JOG-05, JOG-09, JOG-10 (escopo M2.2), JOG-12, EXT-07 | não | M2.1 |
| M2.3 Kit de extensão v1 | Três exemplos no repositório, cada um com diff só na pasta de conteúdo: uma fase nova, um personagem novo e uma mecânica nova; três guias seguidos por alguém que não os escreveu; esquemas de conteúdo em arquivos de texto (D-P6), versionados, com validador; teste de descoberta com agente novo; replays originais seguem passando | EXT-02 a EXT-09 | parcial: só se adianta o que não depende da engine (esquemas de conteúdo versionados, validador e estrutura de pastas); os três exemplos e os guias vêm depois da engine; "jogável com Sonic", replays originais e EXT-09 esperam a ROM | M1.7; portão H; decisão sobre arte e música por IA até aqui (`docs/BRIEF.md:67`) |

**Saída da fase 2:** M2.2 e M2.3 cumpridos. É a primeira prova dos dois objetivos juntos e
o ponto de reavaliar o caminho se algum critério ficar inviável.

## Fase 3: Jogo completo

| Marco | Critério de saída | Requisitos | Depende de |
|-------|-------------------|-----------|------------|
| M3.1 Sonic 3 completo | Seis zonas do Sonic 3 com dois atos cada, chefes, special stages e bonus stages; Sonic, Tails e Sonic e Tails; saves persistentes; paridade por replay em todos os atos; kit de extensão (M2.3) continua verde | JOG-07, JOG-09, JOG-10 (escopo M3.1), JOG-13, JOG-14, JOG-18, EXT-07 | Fase 2 |
| M3.2 Ferramentas de criação v1 | Seleção direta de fase, modo de depuração, recarga rápida de conteúdo, pontos de extensão documentados e versionados | EXT-10, EXT-11 | M2.3; papel de ferramentas de conteúdo a especificar pela Especialista em IA (Adendo do `docs/KICKOFF.md` da Rodada 1) |
| M3.3 Zonas do Sonic & Knuckles (opcional) | Marco opcional decidido pelo Rodolfo (D-P1, `docs/BRIEF.md:61`); escopo e critério definidos quando for ativado | JOG-17 | M3.1 |

## Fase 4: Publicação (só local até aqui, D-P5)

O repositório já fica no GitHub, mas **privado** (ADR-0022); publicar é outra coisa e continua
fora do escopo até esta fase (`docs/BRIEF.md:65`, `:78`).

| Marco | Critério de saída | Requisitos | Depende de |
|-------|-------------------|-----------|------------|
| M4.1 Pronto para publicar | Revisão de propriedade intelectual registrada; inventário de licenças completo; licença do projeto escolhida; README declara uso de IA e exige a ROM do próprio usuário; funciona sem internet após o primeiro acesso | REG-01, REG-02, JOG-15 | M3.1; Revisor de Propriedade Intelectual como agente permanente, conforme gatilho em `docs/team/roles/ip-compliance-reviewer.md` |
| M4.2 No ar | Hospedagem escolhida pelo Rodolfo; página publicada sem nenhum conteúdo da Sega | REG-01 | M4.1; decisão do Rodolfo sobre hospedagem e sobre tornar algo público |

## Dependências de decisão (quem destrava o quê)

| Decisão | Destrava | Situação em 2026-10-12 |
|---------|----------|------------------------|
| Cópia da ROM combinada (Rodolfo) | Aceite final de M1.2 a M1.6; instalação do emulador de testes; M2.1, M2.2 e fase 3 | **resolvida em 2026-10-17** (`docs/PRODUCT.md`, seção 9.1) |
| **Lista do emulador de testes (V5) aprovada pelo Rodolfo** | Instalação do emulador; aceite final de M1.1 e M1.6 e, por consequência, de M1.2 a M1.5 | **pendente: V5 ainda não entregue** |
| Portão H (ADR-0021) | Código de M1.2 a M1.5 (W1 a W5), piloto de física (E1) e, depois, o Desenvolvedor de Engine | **aberto em 2026-10-17** (`docs/DECISIONS.md:35`, `:590-591`) |
| ADR-0020 tudo em container, imagens oficiais fixadas por digest | M1.1 e todo o código da fase | aceita (`docs/DECISIONS.md:34`; `docs/BRIEF.md:76`) |
| ADR-0022 GitHub privado, push depois de cada commit | Cópia do repositório fora do Mac; CI | aceita (`docs/DECISIONS.md:36`; `docs/BRIEF.md:78`) |
| ADR-0023 REA não instalado; teste diferencial por rotina a avaliar | V6 (só avaliação) | aceita (`docs/DECISIONS.md:37`; `docs/BRIEF.md:80`) |
| Toolchain do Anexo A (R2-1) | M1.1 (dentro do container) | aprovada (`docs/BRIEF.md:73`) |
| ADR-0009, ADR-0015 caminho C, do zero, sem fork | Fase 1 | aceita (`docs/DECISIONS.md:23`, `:29`; `docs/BRIEF.md:54-56`) |
| ADR-0016 TypeScript puro | M1.1, M1.7 | aceita (`docs/DECISIONS.md:30`) |
| ADR-0010 clone parcial da disassembly (sem blobs, só `*.asm` e documentação), com sala limpa | M1.3, M1.6, M2.1 | aceita (`docs/DECISIONS.md:24`; `docs/BRIEF.md:57`, `:93-99`) |
| ADR-0014 só o driver de som original emulado é proibido | M1.4, M1.7 | aceita (`docs/DECISIONS.md:28`) |
| ADR-0011 emulador só para testes, com versão, origem e hash aprovados antes de instalar | M1.1 (lista, V5), M1.6 (aceite final) | aceita (`docs/DECISIONS.md:25`); lista a levar ao Rodolfo (G5); instalação só com ROM |
| ADR-0017 teto de 6 agentes rodando em paralelo | Tamanho do time por onda | aceita (`docs/DECISIONS.md:31`); contagem confirmada pelo Rodolfo (`docs/BRIEF.md:74`) |
| ADR-0018 fase 1 sem ROM | Aceites provisórios da fase 1 e gatilho do Desenvolvedor de Engine | aceita (`docs/DECISIONS.md:32`); o gatilho ganhou a condição "harness verde" (`docs/KICKOFF.md`, Adendo 1, A4) |
| ADR-0019 arquitetura do repositório | M1.7 e o comando único (V8) | a escrever (G2), antes do V8 |
| D-P1 a D-P6 | M1.2, M1.4, M1.5, M2.1, M3.3, fase 4 | decididas (`docs/BRIEF.md:61-66`) |
| Arte e música por IA no conteúdo novo | M2.3 | decidir até o M2.3 (`docs/BRIEF.md:67`) |
| ADR-0012 (só caminho D) | nada | não se aplica: caminho C escolhido |

## Histórico

| Data | Versão | Mudança |
|------|--------|---------|
| 2026-10-12 | 0.1 | Primeira versão (Gerente de Projeto), a partir das fases da Gerente de Engenharia, sem o caminho A |
| 2026-10-12 | 0.2 | Revisão técnica da Gerente de Engenharia: ADR-0010 destrava M1.3 (C e D) e M1.6 (C); ADR-0014 destrava M1.4 e M1.7; ADR-0016 destrava M1.1 e M1.7; ADR-0015 entra nas dependências |
| 2026-10-12 | 0.3 | Decisões do Rodolfo: fase 0 concluída, caminho C em TypeScript; falta de ROM como bloqueio principal, com a ação de desbloqueio; coluna "Sem ROM" nas fases 1 e 2, confirmada pela Gerente de Engenharia com 9 ajustes (clone parcial, emulador só com ROM, duas formas de cópia, leitores de formato com vetores sintéticos, sintetizador FM sem dono na Rodada 2, mapa de RAM, piloto de física, só esquemas adiantados do M2.3); prazo estimado do consolidado; M3.3 passa a ser as zonas do Sonic & Knuckles |
| 2026-10-12 | 0.4 | Dependências de decisão: ADRs do pacote marcadas como aceitas; ADR-0017 (teto de 6 agentes) e ADR-0018 (fase 1 sem ROM) incluídas; ADR de arquitetura vira ADR-0019 (pedido da Gerente de Engenharia) |
| 2026-10-12 | 0.5 | Decisões da Rodada 2 (`docs/BRIEF.md:69-80`), tarefas P1 e P4: portão H antes do código de M1.2 a M1.5; tudo em container; CI; push para o GitHub privado; ondas do time (1a executada); aceite provisório e final por marco; citações do BRIEF conferidas depois do deslocamento feito pela Gerente de Engenharia |
| 2026-10-12 | 0.6 | Tarefa P2: datas estimadas da fase 1 em dois cenários (ROM até 2026-10-26 ou depois), a partir das estimativas da Gerente de Engenharia; tudo a recalibrar no piloto |
| 2026-10-17 | 0.7 | ROM disponível: bloqueio encerrado no cabeçalho e nas dependências; lista do emulador (V5) passa a ser o que falta para os aceites finais; cenário 1 de datas em vigor |
| 2026-10-17 | 0.8 | Portão H aberto (`33d9b97`); M1.7 aceito; ondas 1b e 2 executadas; gatilho do Desenvolvedor de Engine em 4 de 5 especificações; CI (V7) depois do portão; datas da casca recalculadas: 2026-10-27 a 2026-11-11 |
| 2026-10-17 | 0.9 | Retomada: visão geral deixa de apontar ROM ausente; fases seguintes aguardam os marcos e a paridade pendentes; faixa da casca mantida como provisória, com referência única para evitar a janela antiga no aceite final; sem nova estimativa |
| 2026-10-17 | 0.10 | Aceite provisório de M1.2 (W2, `docs/qa/proofs/2026-10-17-w2-rom.md`: 65/65 Node e 12/12 Chromium) e aprovação final de D3 (b) (`docs/specs/INDEX.md:283-287`) concedidos pela Gerente de Engenharia; gatilho de 5 de 5 especificações da onda 3 (Desenvolvedor de Engine) atendido; V7 verde no GitHub Actions (`a28279a`) |
