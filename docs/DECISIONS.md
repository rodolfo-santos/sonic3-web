# Registro de decisões (ADR)

Dono: Gerente de Engenharia. Criado em 2026-10-12. Formato: contexto, opções, decisão, consequências, evidências.

Status possíveis: **aceita** (vale para o projeto), **em aberto** (aguarda alguém decidir),
**proposta** (Gerente de Engenharia recomenda, falta aprovação), **substituída** (aponta a decisão nova).

## Índice

| Id | Título | Status | Quem decide |
|----|--------|--------|-------------|
| ADR-0001 | Produto carrega a ROM do próprio usuário; nada da Sega no repositório | aceita | Rodolfo (BRIEF) |
| ADR-0002 | Padrão de evidência dos documentos | aceita | Rodolfo (BRIEF) + Gerente de Engenharia (convenção) |
| ADR-0003 | Nada é instalado nem executado sem aprovação | aceita | Rodolfo (BRIEF) |
| ADR-0004 | Crescimento do time: limite de 8 agentes e contratação por gatilho | substituída pela ADR-0005 | Rodolfo (ROSTER) |
| ADR-0005 | Gerente de Engenharia contrata sem limite de agentes e sem pedir aprovação | aceita | Rodolfo (ROSTER) |
| ADR-0006 | Objetivo duplo: rodar no Chrome e ter repositório extensível | aceita | Rodolfo (BRIEF) |
| ADR-0007 | Divisão de documentos entre Gerente de Projeto e Gerente de Engenharia | aceita | Rodolfo (BRIEF, KICKOFF) |
| ADR-0008 | Nenhuma contratação na fase 0 | aceita | Gerente de Engenharia |
| ADR-0009 | Caminho técnico (B, C ou D) | em aberto | Rodolfo |
| ADR-0010 | Como o time lê material derivado do código da Sega: disassembly, scripts e decompilações (só se C ou D) | em aberto, com recomendação | Rodolfo |
| ADR-0011 | Emulador como ferramenta de referência para testes (nunca como solução) | em aberto, com recomendação | Rodolfo (aprova a instalação) |
| ADR-0012 | Caminho D: onde o código decompilado é gerado e o que vai para o repositório (só se D) | em aberto | Rodolfo, com recomendação da Gerente de Engenharia |
| ADR-0013 | Caminho A descartado: o projeto não é um emulador | aceita | Rodolfo |
| ADR-0014 | O que conta como "emulação" na REG-06: síntese de som, modelo de vídeo e driver original | em aberto, com recomendação | Rodolfo |
| ADR-0015 | Nenhum fork: código próprio do zero, com cinco referências de inspiração e regras de estudo | proposta | Rodolfo (junto com a ADR-0009) |
| ADR-0016 | Linguagem da engine: TypeScript, C ou C++ para WebAssembly, ou Rust para WebAssembly | proposta | Rodolfo (junto com a ADR-0009) |

---

## ADR-0001: produto carrega a ROM do próprio usuário; nada da Sega no repositório

- **Status:** aceita (2026-10-12).
- **Contexto:** o objetivo é rodar o Sonic 3 no Chrome. ROM, sprites, músicas, mapas de fase
  e código do jogo são propriedade da Sega. Em 2026 houve takedowns de reconstruções de jogos
  feitas com IA (links no BRIEF).
- **Opções:** (1) distribuir o jogo completo; (2) distribuir só código e exigir que o usuário
  forneça a própria ROM, carregada localmente no navegador.
- **Decisão:** opção 2. Nunca baixar, commitar, hospedar ou distribuir ROM, assets ou código
  proprietário. Projeto não comercial, com uso de IA declarado no README.
- **Consequências:** qualquer caminho (A a D) precisa de um passo de "carregar arquivo local"
  e de extrair o que precisa da ROM em tempo de execução, no navegador do usuário. Testes
  automatizados não podem depender de uma ROM versionada no repositório. Documentos citam
  a disassembly por arquivo e linha, sem colar trechos de código.
- **Evidências:** `docs/BRIEF.md:52-60` (regra 1, com links para Kotaku, TheGamer e AI Signal).

## ADR-0002: padrão de evidência dos documentos

- **Status:** aceita (2026-10-12).
- **Contexto:** a escolha do caminho técnico tem que se apoiar em evidência verificável, e o
  BRIEF exige link e data de acesso para todo fato.
- **Decisão:** todo fato vem com `[fonte](url) (acesso AAAA-MM-DD)` ou arquivo e linha.
  Inferência do autor vem marcada `[dedução]`. Fonte com mais de 12 meses vem marcada
  `[fonte antiga: AAAA-MM]` e fonte de terceiros (blog, fórum, agregador, vídeo) vem marcada
  `[terceiros]`. A Gerente de Engenharia audita por amostragem a cada rodada e devolve ao autor o que o link
  não sustenta.
- **Consequências:** documentos ficam mais longos, mas cada afirmação pode ser conferida.
  Resultado das auditorias fica registrado no `docs/CONSOLIDATED.md` da rodada.
- **Evidências:** `docs/BRIEF.md:61-63` (regra 2). Convenção definida pela Gerente de Engenharia no pedido
  da Rodada 1 a Pesquisador de Benchmark, Pesquisador Tecnico Mega Drive e Especialista em IA (2026-10-12).

## ADR-0003: nada é instalado nem executado sem aprovação

- **Status:** aceita (2026-10-12).
- **Contexto:** a pesquisa passa por repositórios de terceiros, alguns com binários de
  procedência duvidosa.
- **Decisão:** não instalar pacotes nem rodar binário baixado sem aprovação do Rodolfo.
  Arquivo baixado vai num diretório novo e vazio, fora do repositório, tratado como não
  confiável. Na fase 0 a pesquisa é feita lendo páginas e repositórios na web.
- **Consequências:** nenhuma medição de desempenho própria nesta fase; números de desempenho
  vêm de fontes publicadas. Provas de conceito (fase 1) vão precisar de aprovação explícita
  da lista de ferramentas.
- **Evidências:** `docs/BRIEF.md:64-67` (regra 3, com o exemplo do iw4L).

## ADR-0004: crescimento do time

- **Status:** substituída pela ADR-0005 (2026-10-12). Mantida aqui como histórico.
- **Contexto:** o projeto vai precisar de competências que o time atual não tem (engine,
  áudio, gráficos, QA, propriedade intelectual).
- **Decisão:** a Gerente de Engenharia identifica a lacuna, a Especialista em IA especifica o papel em
  `docs/team/roles/<slug>.md` (incluindo por que um agente é melhor que um script), a Gerente de Engenharia
  aprova e o maestro recruta. Limite de 8 agentes no total sem aprovação explícita do Rodolfo.
  Na Rodada 1 só há propostas, nenhuma contratação.
- **Consequências:** cada papel proposto tem um gatilho objetivo ("contratar quando...").
- **Evidências:** `docs/team/ROSTER.md:15-21`; `docs/KICKOFF.md` (seção Especialista em IA, critério de aceite).

## ADR-0005: Gerente de Engenharia contrata sem limite de agentes

- **Status:** aceita (2026-10-12). Substitui a ADR-0004.
- **Contexto:** o limite de 8 agentes (ADR-0004) obrigaria a pedir aprovação ao Rodolfo para
  os caminhos C e D, que precisam de 9 a 10 agentes pela conta do ROSTER. O Rodolfo decidiu
  dar autonomia de contratação à Gerente de Engenharia.
- **Opções:** (1) manter o limite de 8 e pedir aprovação caso a caso; (2) remover o limite e
  deixar a Gerente de Engenharia contratar quando julgar necessário.
- **Decisão:** opção 2. A Gerente de Engenharia também é maestro e contrata devs e outros
  cargos sem pedir aprovação e sem limite de quantidade. Continuam valendo: justificativa
  registrada em `docs/team/roles/<slug>.md` (com a avaliação "agente ou ferramenta/script"),
  nome do agente igual ao cargo, aviso ao Rodolfo via maestro a cada contratação, e
  dispensa de agente ocioso.
- **Consequências:** a conta de vagas do ROSTER deixa de ser restrição; o critério passa a ser
  necessidade e ociosidade. O custo em tokens cresce com o tamanho do time, então cada
  contratação continua presa a um gatilho objetivo [dedução].
- **Evidências:** `docs/team/ROSTER.md:20-24` (autonomia de contratação, decisão do Rodolfo);
  `docs/BRIEF.md:98` (só a Gerente de Engenharia e o maestro contratam); `docs/KICKOFF.md:70-90`
  (Adendo). Modo maestro ativo no terminal da Gerente de Engenharia conferido com
  `maestri list` (campo `maestro: true`) em 2026-10-12.

## ADR-0006: objetivo duplo, rodar no Chrome e ter repositório extensível

- **Status:** aceita (2026-10-12).
- **Contexto:** o objetivo original era só rodar o Sonic 3 no Chrome. O Rodolfo acrescentou um
  segundo objetivo de mesmo peso: um repositório que sirva de base para ele criar novas
  fases, personagens e mecânicas.
- **Decisão:** toda recomendação de caminho técnico é avaliada nos dois objetivos. Conteúdo
  novo criado pelo Rodolfo pode ficar no repositório; o conteúdo original continua vindo da
  ROM do usuário, em tempo de execução (ADR-0001 continua valendo).
- **Consequências:** a comparação dos caminhos no `docs/CONSOLIDATED.md` usa como régua os
  critérios de aceite do `docs/PRODUCT.md` para os dois objetivos. A Rodada 1 foi ampliada
  para cobrir extensibilidade (coluna nova no benchmark, `docs/research/extensibility.md`,
  papéis de ferramentas de conteúdo). A dúvida sobre se a emulação atenderia o objetivo 2 foi
  encerrada pela ADR-0013 (caminho A descartado).
- **Evidências:** `docs/BRIEF.md:6-23` (objetivo e requisitos); `docs/KICKOFF.md:70-90` (Adendo).

## ADR-0007: divisão de documentos entre Gerente de Projeto e Gerente de Engenharia

- **Status:** aceita (2026-10-12).
- **Contexto:** o maestro contratou a Gerente de Projeto. Sem uma divisão clara, as duas
  gerentes editariam os mesmos arquivos.
- **Decisão:** a Gerente de Projeto é dona de `PRODUCT.md`, `ROADMAP.md`, `BACKLOG.md` e
  `STATUS.md` (o quê e quando). A Gerente de Engenharia é dona de `DECISIONS.md`,
  `CONSOLIDATED.md`, da arquitetura e do time técnico (o como), e continua sendo a única que
  faz commit. Cada uma lê os documentos da outra e pede mudança por `maestri ask`; decisões
  técnicas aparecem no ROADMAP como dependência apontando para a ADR correspondente.
- **Consequências:** o ROADMAP, que estava com a Gerente de Engenharia na Rodada 1, passa para a
  Gerente de Projeto; a Gerente de Engenharia revisa a parte de dependências técnicas.
- **Evidências:** `docs/BRIEF.md` (seção "Estrutura do repositório", donos de cada arquivo);
  `docs/KICKOFF.md:86-90`; `docs/team/ROSTER.md` (linhas da Gerente de Engenharia e da Gerente
  de Projeto); alinhamento entre as duas gerentes por `maestri ask` em 2026-10-12.

## ADR-0008: nenhuma contratação na fase 0

- **Status:** aceita (2026-10-12). Revisar assim que a ADR-0009 for decidida.
- **Contexto:** com a ADR-0005, a Gerente de Engenharia pode contratar a qualquer momento. O
  Rodolfo pediu que ela decida se já vale contratar alguém nesta fase.
- **Opções:** (1) contratar já os papéis que servem para qualquer caminho (verificação,
  plataforma web); (2) esperar a escolha do caminho.
- **Decisão:** opção 2. Nenhuma contratação na fase 0.
- **Motivos:** na fase 0 ninguém escreve código do jogo, então os papéis de implementação
  ficariam ociosos, e a regra é dispensar agente ocioso. Os gatilhos das 8 propostas dependem
  da escolha do caminho ou de decisões ainda em aberto (ADR-0009 a ADR-0012). Mesmo os papéis
  que servem para qualquer caminho dependem de algo que ainda não existe: o de verificação
  precisa da ferramenta de referência aprovada (ADR-0011) e o de plataforma web precisa saber
  o que vai hospedar (engine portada, engine nova ou código decompilado). O que falta na fase 0
  é pesquisa, e o time atual cobre isso.
- **Consequências:** a primeira contratação provável, logo depois da ADR-0009, é o Engenheiro de
  Verificacao, que serve para qualquer caminho [dedução]. Se a revisão das entregas da Rodada 1
  mostrar uma lacuna de pesquisa que o time atual não cobre, esta decisão é revista.
- **Evidências:** `docs/BRIEF.md:30-32` (fase 0: ninguém escreve código do jogo);
  `docs/team/ROSTER.md:24` (agente ocioso deve ser dispensado); gatilhos em
  `docs/team/roles/verification-engineer.md:12`, `docs/team/roles/web-platform-engineer.md:12`
  e na tabela "Papéis propostos" do ROSTER.

## ADR-0009: caminho técnico (A, B, C ou D)

- **Status:** em aberto. Quem decide: Rodolfo.
- **Contexto:** os caminhos candidatos estão no BRIEF. A escolha precisa dizer como cada
  caminho atende aos dois objetivos (ADR-0006) e respeitar a ADR-0001. O caminho A (emulação)
  foi descartado pelo Rodolfo (ADR-0013).
- **Opções:** B (port de engine existente feita pela comunidade), C (reimplementação própria
  guiada pela disassembly), D (decompilação do 68000 para C legível, compilado para
  WebAssembly). No D, recompilação estática que mantém o hardware do Mega Drive emulado por
  baixo só é aceitável se a camada de hardware também for reescrita como código próprio.
- **Decisão:** pendente. Recomendação da Gerente de Engenharia: **caminho C**, escrito do zero
  (ADR-0015). Comparação com a régua do `docs/PRODUCT.md` (seção 7) em `docs/CONSOLIDATED.md`:
  C é o único caminho sem nota 0 em requisito obrigatório; B (fork do Sonic 3 A.I.R., o único
  candidato real) tem nota 0 em REG-01 e EXT-08; D tem nota 0 em REG-01 enquanto a regra 1
  proibir código derivado no repositório, e sem esse código no repositório perde o objetivo 2.
- **Consequências:** destrava a ADR-0008 (contratações), a ADR-0010 e a ADR-0012 (que só valem
  para C e D) e os critérios de saída da fase 1 no ROADMAP.
- **Evidências:** `docs/BRIEF.md:34-47` (tabela "Caminhos candidatos" e a ressalva do caminho D);
  `docs/KICKOFF.md` (Rodada 1 e Adendo 2).

## ADR-0010: como o time lê material derivado do código da Sega (só se C ou D)

- **Status:** em aberto, com recomendação. Quem decide: Rodolfo (ponto juridicamente cinzento).
- **Contexto:** a regra 1 proíbe baixar código proprietário da Sega. Os caminhos C e D precisam
  entender o comportamento do jogo original, e as fontes para isso são derivadas desse código:
  a disassembly da comunidade (skdisasm), os scripts do Sonic 3 A.I.R. (420 arquivos presos a
  endereços da ROM), as decompilações RSDK e o código e as anotações do Sonic3AndKnucklesRecomp.
  A árvore da skdisasm versiona `Split/s3.bin` e `Split/sk.bin` com 2.097.152 bytes cada
  [dedução: pelo tamanho e pelo nome, as ROMs], cerca de 1.300 arquivos de dados do jogo e
  6 executáveis Windows (`split.exe`, `asw.exe` e `p2bin.exe` em duas versões, `lua.exe`)
  (conferido com `gh api repos/sonicretro/skdisasm/git/trees/73de97c?recursive=1`, só
  metadados, 2026-10-12). O README não mostra licença de software e diz "Commercial usage is
  expressly prohibited" ([skdisasm](https://github.com/sonicretro/skdisasm), acesso 2026-10-12).
- **Opções:** (1) ler só pela web ou pela API (`.asm` e `.md`), citando arquivo e linha, sem
  cópia local; (2) clonar num diretório fora do repositório, tratado como não confiável, sem
  nunca versionar; (3) analisar a ROM do próprio usuário localmente numa ferramenta de
  engenharia reversa (ex.: Ghidra), o que também depende da ADR-0003 (instalação aprovada).
- **Recomendação da Gerente de Engenharia:** opção 1, com quatro regras:
  1. Nunca clonar a skdisasm nem repositório que a inclua como submódulo (ex.: clone recursivo
     do Sonic3AndKnucklesRecomp): o clone traria as ROMs e executáveis não confiáveis.
  2. Sala limpa: só o Analista de Disassembly lê material derivado da Sega; ele escreve
     especificação de comportamento em pt-BR com arquivo e linha, sem colar código nem tabelas;
     quem implementa escreve a partir da especificação e não lê o original.
  3. A mesma regra vale para os scripts do A.I.R., as decompilações RSDK e o código e as
     anotações do S3K Recomp.
  4. Endereços e formatos de dados documentados na disassembly podem ser usados para ler a ROM
     do próprio usuário em tempo de execução (fato técnico, citado por arquivo e linha), sem
     copiar tabelas para o repositório; o Revisor de Propriedade Intelectual confere.
  A opção 3 fica como complemento possível na fase 1, se o Rodolfo aprovar a instalação.
- **Decisão:** pendente; só precisa ser tomada se a ADR-0009 escolher C ou D.
- **Consequências:** é gatilho de contratação do Analista de Disassembly. Nos caminhos C e D,
  bloqueia o marco M1.3 (primeira imagem a partir dos dados da ROM).
- **Evidências:** `docs/team/roles/disassembly-analyst.md:12` e `:88-94`; `docs/BRIEF.md:52-60`;
  `docs/benchmark/projects/tecnico-round1-additions.md` (seção 1); `docs/reuse/CANDIDATES.md`
  (seção 5, regras para estudar sem contaminar o código); `docs/ai/AI_PLAYBOOK.md` (seção 6, R1 e R2).

## ADR-0011: emulador como ferramenta de referência para testes

- **Status:** em aberto, com recomendação. Quem decide: Rodolfo (aprova a instalação, pela ADR-0003).
- **Contexto:** em B, C ou D, a verificação compara o que o nosso código faz (quadros, posições,
  estado) com o jogo original rodando num emulador, a partir da ROM do usuário e de replays de
  entradas. O emulador é só ferramenta de teste na máquina de quem desenvolve: nunca é o
  produto nem a camada que roda o jogo no Chrome (ADR-0013). Isso exige instalar e rodar um
  emulador localmente.
- **Opções:** candidatos avaliados no playbook (seção 5.2): BizHawk com core Genesis Plus GX
  (frontend MIT, Lua com hash de RAM, captura de tela e avanço quadro a quadro), BlastEm
  (GPL-3.0+, depurador com script e modo sem interface), Genesis Plus GX via libretro (licença
  não comercial, só como ferramenta externa), clownmdemu (AGPL, oráculo dos recompiladores do
  mstan) e ares (ISC). Critérios: determinismo medido, acesso a RAM e quadro por script,
  execução sem interface, log de áudio e licença compatível com uso como ferramenta externa.
- **Recomendação da Gerente de Engenharia:** aprovar em princípio a instalação de um emulador
  de referência na fase 1, só na máquina de desenvolvimento e numa pasta de ferramentas fora do
  build (REG-06). Ponto de partida do playbook: BizHawk para gravar e reproduzir replays com
  script e BlastEm como segundo oráculo em disputas [dedução do playbook]. A escolha final é do
  Engenheiro de Verificacao no marco M1.1, com a lista exata (versão, origem e hash do download)
  aprovada pelo Rodolfo antes da instalação. Não usar o Sonic 3 A.I.R. como referência de
  comportamento: ele muda o jogo de propósito (tela larga, correções) e só aceita a ROM combinada
  da Steam (`docs/reuse/Eukaryot-sonic3air.md`, seções 5 e 6).
- **Decisão:** pendente.
- **Consequências:** é gatilho de contratação do Engenheiro de Verificacao.
- **Evidências:** `docs/team/roles/verification-engineer.md:12`; `docs/BRIEF.md:20-25`
  (emulador só como ferramenta de referência para testes); ADR-0003; `docs/ai/AI_PLAYBOOK.md`
  (seção 5.2, com os links de cada candidato).

## ADR-0012: caminho D, onde o código decompilado é gerado e o que vai para o repositório

- **Status:** em aberto. Quem decide: Rodolfo (ponto juridicamente cinzento), com recomendação
  da Gerente de Engenharia.
- **Contexto:** no caminho D, o código C obtido do 68000 é derivado do código da Sega
  [dedução], e a regra 1 proíbe commitar código proprietário. No precedente Zelda64Recomp
  (recompilação, não decompilação), o repositório e as releases não contêm assets do jogo e o
  jogo original é exigido para compilar ou rodar
  ([README do Zelda64Recomp](https://github.com/Zelda64Recomp/Zelda64Recomp), acesso 2026-10-12).
  O benchmark da Rodada 1 mostra que os projetos sérios de recompilação não versionam o C
  gerado (Sonic 1 Recomp e snatcher-port dizem isso explicitamente) e que o Sonic 3 não tem
  decompilação matching em C (`docs/benchmark/BENCHMARK.md`, seção "D: decompilação para C").
  Consequência [dedução]: com as opções 1 e 2, o C refatorado e legível não fica no repositório,
  e o objetivo 2 (código legível e extensível no repositório) deixa de ser atendido; com a
  opção 3, o caminho conflita com a regra 1.
- **Opções:** (1) gerar o código no navegador do usuário, a partir da ROM dele (só funciona
  para tradução automática, que o BRIEF considera perto demais de um emulador se o hardware
  continuar emulado); (2) gerar num build local de quem tem a ROM, sem publicar o resultado;
  (3) versionar o C decompilado no repositório, como fazem decompilações da comunidade, o que
  hoje conflita com a ADR-0001 e exigiria decisão explícita do Rodolfo.
- **Decisão:** pendente; só precisa ser tomada se a ADR-0009 escolher D. Com a recomendação de
  caminho C (ADR-0009), esta decisão não se aplica. A proposta do papel de recompilação considera
  a geração a partir da ROM do usuário a opção mais segura para a ADR-0001 [dedução do autor da
  proposta].
- **Consequências:** é gatilho de contratação do Engenheiro de Recompilacao.
- **Evidências:** `docs/team/roles/recompilation-engineer.md:12` e `:69-78`.

## ADR-0013: caminho A descartado, o projeto não é um emulador

- **Status:** aceita (decisão do Rodolfo, 2026-10-12).
- **Contexto:** o BRIEF listava a emulação (core de Mega Drive em WebAssembly carregando a ROM
  do usuário) como caminho A. O Rodolfo quer recriar o jogo como a comunidade tem feito, com
  código-fonte próprio e extensível rodando no Chrome.
- **Decisão:** o caminho A está descartado e não é avaliado como solução. Um emulador existente
  só pode aparecer como ferramenta de referência para testes (comparar quadros, posições e
  estado com o jogo original, ADR-0011), nunca como produto nem como camada que roda o jogo no
  Chrome. No caminho D, recompilação estática que mantém o hardware emulado por baixo só é
  aceitável se a camada de hardware também for reescrita como código próprio do jogo.
- **Consequências:** `PRODUCT.md`, `ROADMAP.md` e `CONSOLIDATED.md` comparam só B, C e D. O
  benchmark tira emuladores do escopo de solução (no máximo uma nota sobre ferramenta de
  teste). O hardware do Mega Drive continua sendo pesquisado, como especificação para reescrever
  o comportamento em código próprio. Propostas de papéis e o ROSTER perdem o que dependia do
  caminho A (ex.: avaliação do EmulatorJS como produto no papel de plataforma web).
- **Evidências:** `docs/BRIEF.md:20-25` (o projeto não é um emulador) e `:34-47` (caminhos, com A
  riscado e a ressalva do D); `docs/KICKOFF.md` (Adendo 2, 2026-10-12).

## ADR-0014: o que conta como "emulação" na REG-06

- **Status:** em aberto, com recomendação. Quem decide: Rodolfo.
- **Contexto:** a ADR-0013 proíbe emulador como produto. Três peças de baixo nível ficaram na
  fronteira e foram levantadas pelo time na Rodada 1: (a) um sintetizador do chip de som FM
  (YM2612) e do PSG, escrito por nós ou vindo de uma biblioteca (ex.: ymfm, citada no playbook);
  (b) um renderizador que trabalha com planos, sprites, paletas e rolagem por linha, como o vídeo
  do Mega Drive; (c) o driver de som original do jogo rodando num Z80 emulado. O Sonic 3 A.I.R.
  usa código de chip de som do Genesis Plus GX e uma camada que "emulates aspects of Sega Genesis
  hardware" ([README](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md),
  acesso 2026-10-12). Os caminhos C e D precisam de alguma forma de (a) e (b) para tocar a música
  e desenhar a tela com fidelidade.
- **Opções:** (1) interpretação estrita: nenhuma das três, tudo escrito como código próprio do
  jogo sem modelar o chip; (2) interpretação por função: (a) e (b) permitidos como peças do nosso
  motor, (c) proibido; (3) interpretação ampla: as três permitidas.
- **Recomendação da Gerente de Engenharia:** opção 2, com limites:
  - (a) Sintetizador de som permitido como instrumento, tocado por um tocador de música escrito
    por nós a partir da especificação do formato de música do jogo; biblioteca de terceiros só com
    licença compatível (REG-02), nunca código de emulador com cláusula não comercial (como o do
    Genesis Plus GX).
  - (b) Renderizador permitido quando trabalha com estruturas do nosso motor (camadas, sprites,
    paletas, rolagem); proibido emular registradores, VRAM ou DMA do VDP.
  - (c) Proibido: driver original em Z80 emulado é emulação de hardware rodando código da Sega.
- **Consequências:** com a opção 1, o caminho C precisa de síntese FM própria do zero e o custo de
  áudio sobe [dedução]; com a opção 3, a fronteira com um emulador fica difícil de defender, e o
  Adendo 2 perde efeito. A decisão vira critério da revisão de arquitetura de cada marco (REG-06).
- **Evidências:** `docs/research/hardware.md` (seção 9, o que só importa para emulador e o que uma
  reimplementação precisa imitar); `docs/ai/AI_PLAYBOOK.md` (seção 6, R13, e seção 10, pergunta 4);
  `docs/reuse/Eukaryot-sonic3air.md` (seção 5); `docs/PRODUCT.md` (REG-06).

## ADR-0015: nenhum fork; código próprio do zero, com referências de inspiração

- **Status:** proposta (Gerente de Engenharia, 2026-10-12). Confirmação do Rodolfo junto com a
  ADR-0009.
- **Contexto:** o Adendo 3 pede que o projeto faça fork ou se inspire em projetos da comunidade
  quando eles resolverem parte do objetivo. O Analista de Repositorios Open Source avaliou 46
  itens pela API, sem clonar nada, e fez dossiês dos cinco melhores.
- **Opções:** (1) fork do Sonic 3 A.I.R. (único recriado completo que já roda no Chrome);
  (2) fork parcial só da engine do A.I.R. (Oxygen, lemonscript e librmx, GPL-3.0); (3) fork de
  um motor de fãs (Open Surge, Hatch); (4) código próprio do zero, com inspiração.
- **Decisão proposta:** opção 4. Referências: Sonic 3 A.I.R. (porte web, ROM do usuário, mods),
  Sonic3AndKnucklesRecomp (verificação contra o original), decompilações RSDK (arquitetura de
  extensão), Open Surge (conteúdo como arquivos) e Hatch (fases no Tiled, objeto como script).
  Regras de estudo: código de licença permissiva e original do autor pode ser lido, e qualquer
  trecho reaproveitado cumpre a licença e entra no inventário (REG-02); código derivado da Sega
  segue a ADR-0010 (sala limpa); projeto sem licença rende só ideias, nunca código.
- **Motivos:** (1) o fork do A.I.R. falha na REG-01 (o repositório traz música, layouts de fase,
  arte derivada e 420 scripts presos a endereços da ROM) e na REG-06 (som com código do Genesis
  Plus GX), e só aceita a ROM combinada S3&K da Steam, fora de venda; (2) o fork parcial da engine
  puxa o código para o modelo de memória do Mega Drive, contra EXT-03 e EXT-08, obriga GPL-3.0 e
  depende de um autor que não aceita contribuições e avisa que pode relicenciar a engine;
  (3) Open Surge e Hatch não têm build web nem física do Sonic 3, e o Hatch tem indícios de ter
  seguido a decompilação do RSDKv5 na colisão.
- **Consequências:** o caminho B fica sem base que cumpra as regras, o que reforça o C (ADR-0009).
  Licença do nosso repositório fica livre para escolha na fase 4 (REG-02).
- **Evidências:** `docs/reuse/CANDIDATES.md` (seções 1, 4 e 5); dossiês em `docs/reuse/`;
  [README do A.I.R., política de contribuição](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md)
  (acesso 2026-10-12).

## ADR-0016: linguagem da engine

- **Status:** proposta (Gerente de Engenharia, 2026-10-12). Entra no pacote de decisão do Rodolfo
  junto com o caminho (ADR-0009). Vale para o caminho C; no D a linguagem já seria C.
- **Contexto:** o Rodolfo perguntou se a comunidade recria jogos antigos em JavaScript. O padrão
  dominante é outro: código recriado em C ou C++ (decompilação ou reimplementação) compilado com
  Emscripten para WebAssembly, com JavaScript só como cola, mais o arquivo de dados do próprio
  usuário carregado no navegador (diabloweb, OpenRCT2, OpenTTD, GTA III e Vice City da DOS.Zone).
  Reescritas diretas em JavaScript ou TypeScript são minoria (sm64js, Open Sonic JS, Motobug)
  (`docs/benchmark/BENCHMARK.md`, Resumo item 4 e Categoria 2). Esses projetos em C ou C++ já
  existiam como programas nativos e foram levados à web depois; a nossa engine nasce só para o
  navegador, então esse motivo não se aplica a ela [dedução].
- **Opções:** (1) TypeScript puro; (2) C ou C++ compilado para WebAssembly com Emscripten;
  (3) Rust compilado para WebAssembly.

| Critério | TypeScript puro | C ou C++ para WASM | Rust para WASM |
|----------|-----------------|--------------------|----------------|
| O1: requisitos no Chrome | Os menores dos três: Canvas 2D ou WebGL2, AudioWorklet, Gamepad, IndexedDB ou OPFS, sem compilação para WASM (`web-platform.md`, "Implicações por caminho", C) | Laço principal tem de virar um callback por quadro; Asyncify custa "algo como 50%" de velocidade, JSPI evita isso só no Chrome desktop (`web-platform.md`, seção 1) | Carregar o módulo e CSP com `'wasm-unsafe-eval'`; ganha SIMD na composição de camadas (`web-platform.md`, seção 1 e "Implicações por caminho", C) |
| O1: desempenho | Lógica barata; risco de pausa de coleta de lixo se alocar objetos por quadro, evitável com pools e arrays tipados (`web-platform.md`, seção 9) | Memória linear sem coleta de lixo; WASM medido 45% a 55% mais lento que nativo num estudo de 2019, ainda assim folgado para a lógica (`web-platform.md`, seção 9) [fonte antiga] | Igual ao C ou C++ |
| O1: pontos caros (síntese FM e efeitos por linha) | Podem pedir um módulo WASM localizado [dedução] | Bem atendidos | Bem atendidos |
| O2: quem cria conteúdo depois | Engine, ferramentas, testes e mecânicas novas na mesma linguagem; módulo novo carregado em tempo de execução, sem toolchain nativa [dedução] | Mecânica nova exige recompilar a engine ou uma linguagem de script embutida | Igual ao C ou C++ |
| O2: precedentes de extensão | Formatos de dados independem da linguagem | Os motores nativos estudados criaram uma linguagem de script para o conteúdo: lemonscript no A.I.R., SurgeScript no Open Surge; o RSDKv5 compila mods como biblioteca nativa (`docs/reuse/`, dossiês) | Sem precedente nos dossiês |
| Determinismo da física (ponto fixo) | Inteiros de 32 bits só por disciplina: operadores bit a bit convertem para 32 bits ([MDN, Bitwise OR](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Bitwise_OR)) e `Math.imul` faz "C-like 32-bit multiplication" ([MDN, Math.imul](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/imul)); um `*` ou `/` comum volta para ponto flutuante. Exige tipo auxiliar, regra de linter e teste | Inteiros nativos, mas estouro com sinal é comportamento indefinido em C ([cppreference](https://en.cppreference.com/w/c/language/operator_arithmetic)); exige tipos sem sinal ou opção de compilador | Inteiros nativos; estouro dá pânico em debug e volta em release, com `wrapping_*` explícito ([The Rust Book, 3.2](https://doc.rust-lang.org/book/ch03-02-data-types.html)); o mais seguro dos três |
| Determinismo no WASM | Não se aplica | Não determinismo só em casos listados: NaN, relaxed SIMD, memória compartilhada, esgotamento de recursos ([WebAssembly design, Nondeterminism](https://github.com/WebAssembly/design/blob/main/Nondeterminism.md)) | Igual |
| Produtividade dos agentes | Ciclo editar e rodar no próprio navegador; uma linguagem em todo o projeto [dedução]. Precedente com agentes: Snatcher em TypeScript (relato de terceiros não verificado) | Precedentes de recriação com agentes em C (decompilações N64 e GBA), mas para casar com compilador, não para engine nova (`docs/ai/AI_PLAYBOOK.md`, seção 3) | Precedente com agentes: Chromatron em Rust para WASM (relato do autor) (`docs/ai/AI_PLAYBOOK.md`, seção 3.2) |
| Ferramentas a aprovar (ADR-0003) | Node.js e compilador TypeScript | SDK do Emscripten | Toolchain do Rust e empacotador para WASM |

- **Recomendação da Gerente de Engenharia:** **TypeScript puro** para engine, ferramentas,
  testes e conteúdo, com três salvaguardas:
  1. Física em ponto fixo com inteiros de 32 bits através de um tipo auxiliar único (posição em
     subpixels de 1/256, como no original, `docs/research/sonic3-internals.md:200` e `:773-777`),
     regra de linter que proíbe aritmética comum nesses valores e teste de determinismo (o mesmo
     replay gera o mesmo hash de estado).
  2. Sem alocação de objetos no laço do quadro (pools e arrays tipados).
  3. Saída de emergência medida: se o sintetizador FM ou o renderizador não couberem no orçamento
     de 16,7 ms por quadro na máquina de referência, só esse módulo vai para WebAssembly (Rust, pela
     segurança de inteiros), decidido por medição na fase 1.
  Motivo principal: o objetivo 2 pede que quem cria conteúdo depois use a mesma linguagem e as
  mesmas ferramentas da engine, sem toolchain nativa nem linguagem de script extra; os motores
  nativos estudados precisaram inventar uma [dedução a partir dos dossiês].
- **Decisão:** pendente, junto com a ADR-0009.
- **Consequências:** a ADR de arquitetura do repositório (marco M1.7) parte desta escolha; a lista de
  ferramentas do M1.1 inclui Node.js e o compilador TypeScript; o teste de determinismo entra no
  harness do M1.6.
- **Evidências:** as citadas na tabela; `docs/research/web-platform.md` (seções 1, 9 e "Implicações
  por caminho"); `docs/benchmark/BENCHMARK.md` (Resumo item 4, Categoria 2); dossiês em `docs/reuse/`.
