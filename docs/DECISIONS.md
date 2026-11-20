# Registro de decisões (ADR)

Dono: Gerente de Engenharia. Criado em 2026-10-12. Formato: contexto, opções, decisão, consequências, evidências.

Status possíveis: **aceita** (vale para o projeto), **em aberto** (aguarda alguém decidir),
**proposta** (Gerente de Engenharia recomenda, falta aprovação), **substituída** (aponta a decisão nova),
**encerrada** (cumpriu o papel e não rege mais nada), **não se aplica** (dependia de uma opção que não foi escolhida).

Pacote de decisões do Rodolfo de 2026-10-12: `docs/BRIEF.md:50-67`. Ele fechou o marco M0.2.

## Índice

| Id | Título | Status | Quem decide |
|----|--------|--------|-------------|
| ADR-0001 | Produto carrega a ROM do próprio usuário; nada da Sega no repositório | aceita | Rodolfo (BRIEF) |
| ADR-0002 | Padrão de evidência dos documentos | aceita | Rodolfo (BRIEF) + Gerente de Engenharia (convenção) |
| ADR-0003 | Nada é instalado nem executado sem aprovação | aceita | Rodolfo (BRIEF) |
| ADR-0004 | Crescimento do time: limite de 8 agentes e contratação por gatilho | substituída pela ADR-0005 | Rodolfo (ROSTER) |
| ADR-0005 | Gerente de Engenharia contrata sem pedir aprovação | aceita; o "sem limite de agentes" foi substituído pela ADR-0017 | Rodolfo (ROSTER) |
| ADR-0006 | Objetivo duplo: rodar no Chrome e ter repositório extensível | aceita | Rodolfo (BRIEF) |
| ADR-0007 | Divisão de documentos entre Gerente de Projeto e Gerente de Engenharia | aceita | Rodolfo (BRIEF, KICKOFF) |
| ADR-0008 | Nenhuma contratação na fase 0 | encerrada (a fase 0 terminou com a ADR-0009) | Gerente de Engenharia |
| ADR-0009 | Caminho técnico (B, C ou D) | **aceita: C** (2026-10-12) | Rodolfo |
| ADR-0010 | Como o time lê material derivado do código da Sega: disassembly, scripts e decompilações | **aceita: clonar localmente**, com clone parcial e sala limpa (2026-10-12) | Rodolfo |
| ADR-0011 | Emulador como ferramenta de referência para testes (nunca como solução) | **aceita** (2026-10-12) | Rodolfo (aprova a instalação) |
| ADR-0012 | Caminho D: onde o código decompilado é gerado e o que vai para o repositório (só se D) | não se aplica (caminho C, ADR-0009) | Rodolfo |
| ADR-0013 | Caminho A descartado: o projeto não é um emulador | aceita | Rodolfo |
| ADR-0014 | O que conta como "emulação" na REG-06: síntese de som, modelo de vídeo e driver original | **aceita: opção 2** (2026-10-12) | Rodolfo |
| ADR-0015 | Nenhum fork: código próprio do zero, com cinco referências de inspiração e regras de estudo | **aceita** (2026-10-12) | Rodolfo |
| ADR-0016 | Linguagem da engine | **aceita: TypeScript puro** (2026-10-12) | Rodolfo |
| ADR-0017 | Teto de 6 agentes rodando em paralelo | aceita (2026-10-12) | Rodolfo |
| ADR-0018 | Fase 1 sem ROM: o que anda, o que espera e gatilhos ajustados | aceita (2026-10-12) | Gerente de Engenharia, com a Gerente de Projeto |
| ADR-0019 | Arquitetura do repositório: áreas, regras de dependência e módulos | aceita (2026-10-12); versão 2 com os ajustes A1 a A5 | Gerente de Engenharia |
| ADR-0020 | Tudo roda em container, com imagens oficiais fixadas por digest | aceita (2026-10-12) | Rodolfo (R2-4); imagens: Gerente de Engenharia |
| ADR-0021 | Harness primeiro: comando único de checagem, bloqueios e CI | aceita (2026-10-12); **portão aberto em 2026-10-17** | Rodolfo (R2-5); CI: Gerente de Engenharia |
| ADR-0022 | Repositório privado no GitHub; push depois de cada commit | aceita (2026-10-12) | Rodolfo (R2-6) |
| ADR-0023 | REA não instalado; teste diferencial por rotina como ideia a avaliar | aceita (2026-10-12) | Rodolfo (R2-8) |
| ADR-0024 | Decisões da casca web e do formato do conteúdo novo (versão 1) | aceita (2026-10-12) | Gerente de Engenharia |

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
- **Evidências:** `docs/BRIEF.md:84-92` (regra 1, com links para Kotaku, TheGamer e AI Signal).
  A exceção de leitura da disassembly (`docs/BRIEF.md:93-99`) não muda esta decisão: nada
  derivado da Sega entra no repositório (ver ADR-0010).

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
- **Evidências:** `docs/BRIEF.md:100-102` (regra 2). Convenção definida pela Gerente de Engenharia no pedido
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
- **Evidências:** `docs/BRIEF.md:103-106` (regra 3, com o exemplo do iw4L).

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

- **Status:** aceita (2026-10-12). Substitui a ADR-0004. A autonomia de contratação continua;
  o "sem limite de quantidade" foi substituído pelo teto de 6 agentes da ADR-0017 (2026-10-12).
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
  `docs/BRIEF.md:137` (só a Gerente de Engenharia e o maestro contratam); `docs/KICKOFF.md:70-90`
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
- **Evidências:** `docs/BRIEF.md:6-18` (objetivo e requisitos); Adendo da Rodada 1 (KICKOFF da
  Rodada 1, no commit `e223d1b`, `docs/KICKOFF.md:70-90`).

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

- **Status:** encerrada (2026-10-12). Valeu durante a fase 0, que terminou com a decisão da
  ADR-0009. As contratações da fase 1 seguem a ADR-0017 (teto) e a ADR-0018 (gatilhos sem ROM),
  com o plano no `docs/KICKOFF.md` da Rodada 2.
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
  `docs/team/roles/verification-engineer.md:13`, `docs/team/roles/web-platform-engineer.md:13`
  e na tabela "Papéis propostos" do ROSTER.

## ADR-0009: caminho técnico (A, B, C ou D)

- **Status:** aceita (decisão do Rodolfo, 2026-10-12): **caminho C, reimplementação própria, do
  zero, sem fork** (`docs/BRIEF.md:54`).
- **Contexto:** os caminhos candidatos estão no BRIEF. A escolha precisa dizer como cada
  caminho atende aos dois objetivos (ADR-0006) e respeitar a ADR-0001. O caminho A (emulação)
  foi descartado pelo Rodolfo (ADR-0013).
- **Opções:** B (port de engine existente feita pela comunidade), C (reimplementação própria
  guiada pela disassembly), D (decompilação do 68000 para C legível, compilado para
  WebAssembly). No D, recompilação estática que mantém o hardware do Mega Drive emulado por
  baixo só é aceitável se a camada de hardware também for reescrita como código próprio.
- **Decisão:** caminho C, como recomendado pela Gerente de Engenharia, escrito do zero
  (ADR-0015). Base da recomendação, pela régua do `docs/PRODUCT.md` (seção 7) em
  `docs/CONSOLIDATED.md`: C é o único caminho sem nota 0 em requisito obrigatório; B (fork do
  Sonic 3 A.I.R., o único candidato real) tem nota 0 em REG-01 e EXT-08; D tem nota 0 em REG-01
  enquanto a regra 1 proibir código derivado no repositório, e sem esse código no repositório
  perde o objetivo 2.
- **Consequências:** encerra a ADR-0008 (contratações liberadas, dentro do teto da ADR-0017);
  a ADR-0010 passa a valer; a ADR-0012 deixa de se aplicar. Papéis do caminho C entram na fase 1:
  Analista de Disassembly e Desenvolvedor de Engine (`docs/team/ROSTER.md`, Papéis propostos).
  O Engenheiro de Recompilacao (só D) sai da lista de contratações.
- **Evidências:** `docs/BRIEF.md:34-47` (tabela "Caminhos candidatos" e a ressalva do caminho D)
  e `:54` (decisão); KICKOFF da Rodada 1 (commit `e223d1b`, Rodada 1 e Adendo 2).

## ADR-0010: como o time lê material derivado do código da Sega (só se C ou D)

- **Status:** aceita (decisão do Rodolfo, 2026-10-12): **opção 2, clonar localmente**, dentro de
  `/Users/rodolfo/sonic3-web/.scratch/`, com sala limpa (`docs/BRIEF.md:57` e `:93-99`). As regras
  de aplicação (clone parcial e quem lê) são da Gerente de Engenharia e estão em "Regras de aplicação" abaixo.
- **Contexto:** a regra 1 proíbe baixar código proprietário da Sega. Os caminhos C e D precisam
  entender o comportamento do jogo original, e as fontes para isso são derivadas desse código:
  a disassembly da comunidade (skdisasm), os scripts do Sonic 3 A.I.R. (420 arquivos presos a
  endereços da ROM), as decompilações RSDK e o código e as anotações do Sonic3AndKnucklesRecomp.
  A árvore da skdisasm versiona `Split/s3.bin` e `Split/sk.bin` com 2.097.152 bytes cada
  [dedução: pelo tamanho e pelo nome, as ROMs], cerca de 1.360 arquivos de dados do jogo e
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
- **Decisão (Rodolfo):** opção 2, mas dentro do repositório, em `.scratch/` (ignorado pelo git,
  `.gitignore:2`), em vez de fora dele: material derivado pode ser clonado para leitura, nunca
  commitado, nunca executado, sempre com sala limpa; baixar ROM continua proibido
  (`docs/BRIEF.md:93-99`). A recomendação da Gerente de Engenharia (opção 1) não foi seguida.
- **Regras de aplicação (Gerente de Engenharia, 2026-10-12):**
  1. **Clone parcial, nunca completo.** A árvore da skdisasm no commit `73de97c` (o HEAD em
     2026-10-12, o mesmo citado em `docs/research/`) tem 2.687 arquivos, entre eles
     `Split/s3.bin` e `Split/sk.bin` com 2.097.152 bytes cada [dedução: pelo nome e pelo tamanho,
     que é o dos dumps de 2 MB listados em `docs/research/sonic3-internals.md`, seção 1, as ROMs],
     6 executáveis de Windows, binários `asl` para Mac, Linux, BSD e Android, e cerca de 1.360
     arquivos de dados do jogo (`.bin`, `.kosm`, `.nem`, `.unc`, `.kos`, `.sep`, `.eni`, `.wav`,
     `.pcx`), ao lado de 909 arquivos `.asm` (conferido com
     `gh api "repos/sonicretro/skdisasm/git/trees/HEAD?recursive=1"`, só metadados, 2026-10-12).
     Um clone completo baixaria as ROMs, o que a regra 1 proíbe. Por isso o clone é feito sem
     blobs e com checkout esparso só de texto:
     `git clone --filter=blob:none --no-checkout https://github.com/sonicretro/skdisasm.git .scratch/clones/skdisasm`,
     depois `git sparse-checkout set --no-cone '*.asm' '*.md' '*.txt'` e `git checkout 73de97c`
     (o commit fica fixo; outro commit só com motivo registrado em `docs/specs/SOURCES.md`).
     Aceite do clone: nenhum arquivo fora de `.asm`, `.md` e `.txt` fora de `.git/`, e nenhum blob
     local de 2.097.152 bytes (`git cat-file --batch-all-objects --batch-check='%(objecttype) %(objectsize)'`).
     Não rodar comando que baixe blobs sob demanda (ex.: `git log -p`, checkout de outra pasta).
  2. **Mesma técnica para outros materiais derivados:** dos scripts do Sonic 3 A.I.R., só a pasta
     de scripts; das decompilações RSDK e do S3K Recomp, só o necessário, e só se uma pergunta
     concreta pedir.
  3. **Quem lê:** só o Analista de Disassembly (e, para pergunta de pesquisa, o Pesquisador
     Tecnico Mega Drive). Quem implementa (Plataforma Web, Engine, Verificacao) não lê o clone nem
     a disassembly na web; trabalha a partir de `docs/specs/`. Cada papel recebe essa regra no
     prompt, e o Engenheiro de Verificacao propõe no M1.1 um bloqueio automático (hook) contra
     leitura de `.scratch/clones/` pelos implementadores.
  4. **O que sai da leitura:** especificação em pt-BR em `docs/specs/`, citando
     `arquivo:linha@73de97c`, sem colar código nem tabelas. Endereços e formatos documentados
     podem ser usados para ler a ROM do usuário em tempo de execução, sem copiar tabelas de dados
     para o repositório; a checagem de propriedade intelectual (M1.1) confere.
- **Consequências:** gatilho de contratação do Analista de Disassembly atendido (caminho C e
  acesso decidido). As especificações andam sem a ROM do usuário (ADR-0018). O marco M1.3 continua
  dependendo da ROM para o aceite final.
- **Evidências:** `docs/team/roles/disassembly-analyst.md:13` e `:111-118`; `docs/BRIEF.md:84-99`;
  `docs/benchmark/projects/tecnico-round1-additions.md` (seção 1); `docs/reuse/CANDIDATES.md`
  (seção 5, regras para estudar sem contaminar o código); `docs/ai/AI_PLAYBOOK.md` (seção 6, R1 e R2).

## ADR-0011: emulador como ferramenta de referência para testes

- **Status:** aceita (decisão do Rodolfo, 2026-10-12): emulador sim, só como ferramenta de teste,
  com versão, origem e hash aprovados pelo Rodolfo antes de instalar (`docs/BRIEF.md:59`).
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
- **Decisão:** como recomendado, com uma correção: o BizHawk sai do ponto de partida, porque o README dele diz que o EmuHawk depende de bibliotecas gráficas que "don't work on macOS" e que no Apple silicon não está disponível ([README](https://github.com/TASEmulators/BizHawk), linhas 171 e 177, acesso 2026-10-12), e o Mac de referência é Apple M4 (`docs/BRIEF.md:63`; correção registrada em `docs/ai/AI_PLAYBOOK.md`, seção 5.2).
  A lista (V5 do `docs/KICKOFF.md`) parte dos candidatos que rodam no macOS ARM. A instalação acontece só depois que o Rodolfo aprovar a lista exata.
  Sem ROM o emulador não tem o que rodar, então a lista é preparada na Rodada 2 e a instalação espera a ROM (ADR-0018).
- **Consequências:** gatilho de contratação do Engenheiro de Verificacao atendido (caminho
  decidido e emulador aprovado em princípio). O emulador nunca entra no build nem em `web/`
  (REG-06), e o Sonic 3 A.I.R. não serve como referência de comportamento.
- **Evidências:** `docs/team/roles/verification-engineer.md:13`; `docs/BRIEF.md:20-25` e `:59`
  (emulador só como ferramenta de referência para testes); ADR-0003; `docs/ai/AI_PLAYBOOK.md`
  (seção 5.2, com os links de cada candidato).

## ADR-0012: caminho D, onde o código decompilado é gerado e o que vai para o repositório

- **Status:** não se aplica (2026-10-12): o Rodolfo escolheu o caminho C (ADR-0009). Mantida como
  histórico; volta à mesa só se o caminho for reavaliado (saída da fase 2, `docs/ROADMAP.md`).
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
- **Decisão:** nenhuma; não se aplica, porque a ADR-0009 escolheu C. A proposta do papel de recompilação considera
  a geração a partir da ROM do usuário a opção mais segura para a ADR-0001 [dedução do autor da
  proposta].
- **Consequências:** é gatilho de contratação do Engenheiro de Recompilacao.
- **Evidências:** `docs/team/roles/recompilation-engineer.md:14` e `:80-94`.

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

- **Status:** aceita (decisão do Rodolfo, 2026-10-12): **opção 2**. Proibido só rodar o driver
  de som original (Z80) emulado; sintetizador e renderizador próprios são permitidos
  (`docs/BRIEF.md:58`).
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
- **Decisão:** opção 2. Os limites de (a) e (b) acima vieram no pacote junto com a recomendação e
  passam a valer como regra técnica de revisão de arquitetura. Se o Rodolfo quiser afrouxar algum
  deles, abre-se uma ADR nova.
- **Consequências:** com a opção 1, o caminho C precisa de síntese FM própria do zero e o custo de
  áudio sobe [dedução]; com a opção 3, a fronteira com um emulador fica difícil de defender, e o
  Adendo 2 perde efeito. A decisão vira critério da revisão de arquitetura de cada marco (REG-06).
- **Evidências:** `docs/research/hardware.md` (seção 9, o que só importa para emulador e o que uma
  reimplementação precisa imitar); `docs/ai/AI_PLAYBOOK.md` (seção 6, R13, e seção 10, pergunta 4);
  `docs/reuse/Eukaryot-sonic3air.md` (seção 5); `docs/PRODUCT.md` (REG-06).

## ADR-0015: nenhum fork; código próprio do zero, com referências de inspiração

- **Status:** aceita (decisão do Rodolfo, 2026-10-12): do zero, sem fork; o fork do Sonic 3 A.I.R.
  fica fora (`docs/BRIEF.md:54` e `:56`).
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

- **Status:** aceita (decisão do Rodolfo, 2026-10-12): **TypeScript puro**, física em ponto fixo,
  WebAssembly só se a medição pedir (`docs/BRIEF.md:55`). As três salvaguardas da recomendação
  abaixo valem como regra.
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
     ponto fixo 16.16 com resolução efetiva de 1/256 de pixel, e velocidade em 8.8, como no original [dedução da pesquisa], `docs/research/sonic3-internals.md:200` e `:773-777`),
     regra de linter que proíbe aritmética comum nesses valores e teste de determinismo (o mesmo
     replay gera o mesmo hash de estado).
  2. Sem alocação de objetos no laço do quadro (pools e arrays tipados).
  3. Saída de emergência medida: se o sintetizador FM ou o renderizador não couberem no orçamento
     de 16,7 ms por quadro na máquina de referência, só esse módulo vai para WebAssembly (Rust, pela
     segurança de inteiros), decidido por medição na fase 1.
  Motivo principal: o objetivo 2 pede que quem cria conteúdo depois use a mesma linguagem e as
  mesmas ferramentas da engine, sem toolchain nativa nem linguagem de script extra; os motores
  nativos estudados precisaram inventar uma [dedução a partir dos dossiês].
- **Decisão:** TypeScript puro, com as três salvaguardas acima.
- **Consequências:** a ADR de arquitetura do repositório (marco M1.7) parte desta escolha; a lista de
  ferramentas do M1.1 inclui Node.js e o compilador TypeScript; o teste de determinismo entra no
  harness do M1.6. Node.js 24.14.1, npm 11.11.0 e pnpm 10.33.0 já estão instalados nesta máquina
  (conferido com `--version` em 2026-10-12); os pacotes do projeto (compilador TypeScript, testes,
  linter, servidor de desenvolvimento) entram na lista do M1.1 para aprovação.
- **Evidências:** as citadas na tabela; `docs/research/web-platform.md` (seções 1, 9 e "Implicações
  por caminho"); `docs/benchmark/BENCHMARK.md` (Resumo item 4, Categoria 2); dossiês em `docs/reuse/`.

## ADR-0017: teto de 6 agentes rodando em paralelo

- **Status:** aceita (decisão do Rodolfo, 2026-10-12). Substitui o "sem limite de quantidade" da
  ADR-0005; a autonomia de contratação continua.
- **Contexto:** a ADR-0005 tirou o limite de agentes. O ROSTER estimava, para o caminho C, pico de
  11 a 13 agentes dispensando o pessoal de discovery e 14 a 16 sem dispensar
  (`docs/team/ROSTER.md:85-89` na versão do commit `ae135f1`). O Rodolfo decidiu: "Até 6 agentes rodando em paralelo, sem contar
  o maestro (agentes usam a assinatura Claude Team)" (`docs/BRIEF.md:60`).
- **Opções:** não houve opções no pacote; o teto veio como decisão direta do Rodolfo.
- **Decisão:** no máximo 6 agentes do projeto com terminal ativo ao mesmo tempo, sem contar o
  maestro, que é o terminal "Engenharia reversa" (`docs/BRIEF.md:3`).
- **Como contar (proposta da Gerente de Engenharia, confirmada pelo Rodolfo em R2-2, `docs/BRIEF.md:74`; sem teto em dólar, R2-3, `:75`):**
  1. Conta todo terminal de agente do projeto Sonic 3 que aparece em `maestri list`, inclusive a
     Gerente de Engenharia e a Gerente de Projeto. O BRIEF só exclui o maestro, então esta é a
     leitura conservadora [dedução].
  2. Terminais de outros projetos que dividem o mesmo workspace do Maestri não contam
     [dedução: a decisão está no brief deste projeto].
  3. Subagente curto chamado de dentro de um agente (ex.: a revisão de propriedade intelectual
     sob demanda de `docs/team/roles/ip-compliance-reviewer.md`) não conta como agente, mas cada
     agente roda no máximo um por vez (confirmado em R2-2).
- **Consequências:**
  - Em 2026-10-12 o time tem exatamente 6 agentes (`maestri list`: Gerente de Engenharia, Gerente
    de Projeto, Analista de Repositorios Open Source, Especialista em IA, Pesquisador de Benchmark
    e Pesquisador Tecnico Mega Drive). Toda contratação exige antes uma dispensa.
  - O time trabalha em ondas: papéis de discovery saem para os de implementação entrarem e voltam
    sob demanda. O plano de cada onda fica no `docs/KICKOFF.md` da rodada.
  - Contratar acima de 6 é decisão do Rodolfo, pedida via maestro.
  - O prazo estimado até o M2.3 (cerca de 1 a 5 meses no caminho C) já supunha 4 a 6 agentes em
    paralelo (`docs/CONSOLIDATED.md:92`), então a estimativa continua de pé. O pico de 11 a 16 do
    ROSTER deixa de ser plano, e mais de uma instância de Desenvolvedor de Engine só entra se
    couber no teto.
- **Evidências:** `docs/BRIEF.md:3` e `:60`; `docs/team/ROSTER.md:78-89` na versão do commit `ae135f1`; `docs/CONSOLIDATED.md:92`;
  `maestri list` executado pela Gerente de Engenharia em 2026-10-12.

## ADR-0018: fase 1 sem ROM, o que anda, o que espera e gatilhos ajustados

- **Status:** aceita (Gerente de Engenharia, com a Gerente de Projeto, 2026-10-12).
- **Contexto:** o Rodolfo indicou a ROM combinada Sonic 3 & Knuckles, mas ainda não tem uma cópia,
  e o time não baixa ROM (`docs/BRIEF.md:62`). Vários marcos da fase 1 dependem da ROM no aceite
  final: validar a cópia real (M1.2), desenhar a fase original (M1.3), tocar a música original
  (M1.4) e comparar com o jogo no emulador (M1.6) (`docs/ROADMAP.md`, fase 1). O gatilho original
  do Desenvolvedor de Engine exige "lockstep de RAM funcionando", o que só existe com ROM
  (`docs/team/roles/engine-developer.md:12`, versão do commit `ae135f1`).
- **Opções:** (1) esperar a ROM para começar a fase 1; (2) começar pelas trilhas que não dependem
  da ROM, com dados sintéticos, e deixar os aceites finais para quando houver ROM; (3) usar uma ROM
  caseira (homebrew) de licença aberta para exercitar o emulador e o harness antes da ROM do jogo.
- **Decisão:** opção 2. A opção 1 deixa o time parado com o prazo correndo. A opção 3 traria mais
  uma decisão para o Rodolfo e um binário baixado para rodar (regra 3, `docs/BRIEF.md:103-106`) para
  ganhar poucos dias de integração [dedução]; pode ser reaberta se a ROM demorar.
- **Regras:**
  1. Classificação por marco (sim, parcial, não) e o que anda sem ROM: tabela da fase 1 do
     `docs/ROADMAP.md` (v0.3), proposta pela Gerente de Projeto e ajustada pela Gerente de
     Engenharia. Resumo: M1.1 e M1.7 fecham sem ROM; M1.2 a M1.6 fecham a parte sintética e
     esperam a cópia para o aceite final.
  2. Dados sintéticos são feitos pelo time, à mão ou por gerador nosso a partir da
     especificação; nunca extraídos de ROM nem copiados da disassembly.
  3. Antes da ROM, a engine implementa no máximo o piloto de 10 a 20 unidades
     (`docs/ai/AI_PLAYBOOK.md`, seção 8.3), com testes unitários escritos a partir dos casos da
     especificação (B-38).
  4. **Gatilho do Desenvolvedor de Engine ajustado:** contratar quando (a) o esqueleto do
     repositório (M1.7) estiver aceito, (b) houver pelo menos 5 especificações aprovadas pela
     Gerente de Engenharia, (c) houver vaga no teto (ADR-0017) e (d) o harness estiver verde (ADR-0021). A paridade com o original é cobrada
     quando a ROM chegar, antes de qualquer unidade nova além do piloto.
  5. Emulador de referência: lista com versão, origem e hash preparada na Rodada 2; instalação só
     quando houver ROM (ADR-0011).
  6. Do M2.3, adianta-se só o que não depende da engine: esquemas de conteúdo versionados,
     validador e estrutura de pastas (B-24).
  7. O carregador aceita a forma em que a cópia do Rodolfo vier (imagem combinada única de 4 MB,
     como a que o A.I.R. confere com `size=0x400000`, `docs/reuse/CANDIDATES.md:228`, ou dois
     arquivos de cartucho); a pesquisa da Rodada 2 confirma as formas (B-34).
- **Consequências:** a fase 1 avança, mas não termina sem a ROM. Obter uma cópia legal é a ação do
  Rodolfo que desbloqueia (B-00). O risco de retrabalho na física fica limitado pelo teto do piloto.
  A Rodada 2 prioriza infraestrutura, verificação, especificações e o objetivo 2. O sintetizador FM
  anda sem ROM, mas fica sem dono na Rodada 2 pelo teto de agentes (B-40).
- **Evidências:** `docs/BRIEF.md:62`; `docs/ROADMAP.md` (fase 1, coluna "Sem ROM", v0.3);
  `docs/BACKLOG.md` (B-00, B-24, B-34, B-38 e B-40, v0.3); `docs/team/roles/engine-developer.md:12` na versão do commit `ae135f1`;
  `docs/ai/AI_PLAYBOOK.md`, seção 8.3; proposta da Gerente de Projeto e ajustes da Gerente de
  Engenharia trocados por `maestri ask` em 2026-10-12.

## ADR-0020: tudo roda em container, com imagens oficiais fixadas por digest

- **Status:** aceita (decisão do Rodolfo, R2-4, `docs/BRIEF.md:76`, 2026-10-12). Escolha das imagens:
  Gerente de Engenharia, dentro das imagens oficiais que o Rodolfo aprovou em princípio.
- **Contexto:** o Anexo A do `docs/KICKOFF.md` previa usar o Node, o npm e o pnpm instalados no Mac.
  O Rodolfo decidiu que instalação de pacotes, build, testes, linter e Playwright rodam em container,
  e que no Mac ficam só Docker, git e o Chrome. O maestro conferiu Docker 29.4.0 e Compose 5.1.2
  instalados; a Gerente de Engenharia conferiu as mesmas versões com `docker --version` e
  `docker compose version` em 2026-10-12.
- **Opções:** imagens oficiais do Node (Docker Hub) e do Playwright (Microsoft), por tag móvel ou
  fixadas por versão e digest.
- **Decisão:** sempre `imagem:tag@sha256:digest` no Dockerfile e no Compose. Imagens desta versão
  (digest do índice multiplataforma; os dois índices têm `linux/arm64`, o do Mac Apple M4):

| Uso | Imagem | Digest | Criada (linux/arm64) |
|-----|--------|--------|----------------------|
| Instalar pacotes, `tsc`, ESLint, dependency-cruiser, checagem de propriedade intelectual, `node --test`, servidor local | `node:24.20.0-trixie-slim` | `sha256:50c3b2f6988dfc307b86e5301d69611af31f4789bdf232863b07d3b02fe55ae0` | 2026-08-27 |
| Testes no navegador com `@playwright/test` 1.63.0 | `mcr.microsoft.com/playwright:v1.63.0-noble` | `sha256:eff16c30e6f3f4af0a03fa4b706120d5e9b0891c344a27d64559aff5900a4a27` | 2026-09-04 |

  Fonte: `docker buildx imagetools inspect <imagem>` em 2026-10-12, só metadados do registro, sem
  baixar imagem. Por que o Node 24.20.0 e não o 24.21.0: a tag `node:24-bookworm-slim` aponta para o
  24.21.0, mas com imagem criada em 2026-10-06, menos de 14 dias antes; vale a mesma regra de idade
  mínima do Anexo A. A imagem do Playwright é a da mesma versão do pacote aprovado (1.63.0).
- **Regras:**
  1. Node, npm e pnpm do Mac não são usados no projeto. O pnpm 10.33.0 roda dentro do container
     do Node, com versão e hash fixados, e com as regras do Anexo A (sem scripts de instalação de
     dependências, idade mínima de 14 dias, lockfile com integridade).
  2. O Playwright roda no container com o navegador que vem na própria imagem, sem baixar outro.
     O Chrome do Mac fica para o aceite manual e para a medição de quadros por segundo (D-P3).
  3. Trocar digest ou versão é nova versão desta ADR, registrada pela Gerente de Engenharia e
     avisada ao Rodolfo; imagem de outra origem precisa de aprovação do Rodolfo (R2-4).
  4. Quando houver ROM, ela entra no container só como arquivo montado em modo somente leitura a
     partir de um caminho fora do repositório; nunca vai para imagem, camada ou volume versionado
     [dedução a partir da ADR-0001].
- **Consequências:** o Anexo A continua valendo para os pacotes; muda onde eles rodam. O ambiente
  Docker vira parte do portão "harness verde" (ADR-0021). O primeiro uso baixa as duas imagens. O CI
  usa as mesmas imagens.
- **Evidências:** `docs/BRIEF.md:73` e `:76`; `docs/KICKOFF.md` (Anexo A); saída de
  `docker buildx imagetools inspect` para as tags `node:24-bookworm-slim`, `node:24.20.0-trixie-slim`
  e `mcr.microsoft.com/playwright:v1.63.0-noble` (2026-10-12).

## ADR-0021: harness primeiro; comando único de checagem, bloqueios e CI

- **Status:** aceita (decisão do Rodolfo, R2-5, `docs/BRIEF.md:77`, 2026-10-12). O CI é decisão da
  Gerente de Engenharia, depois da avaliação que o Rodolfo pediu. **Portão: aberto em 2026-10-17** pela Gerente de Engenharia, com as provas de V0, V8, V2 e V4
  em `docs/qa/proofs/` (commits 675f08e, cf979f6, 455427a e b588105).
- **Contexto:** agentes de código já foram flagrados alterando testes ou o ambiente para "passar"
  (`docs/ai/AI_PLAYBOOK.md`, seção 6, R5 e R6). O Rodolfo quer o harness pronto e provado antes de
  qualquer código de engine ou de funcionalidade.
- **Decisão:**
  1. **Portão "harness verde".** Nenhum código de engine ou de funcionalidade (casca web, núcleo,
     leitores de formato, renderizador, áudio) entra no repositório antes de existirem, cada um
     provado com um erro injetado de propósito e a saída registrada em `docs/qa/`:
     (a) ambiente Docker da ADR-0020, que sobe com um comando;
     (b) **um comando único de checagem** que roda tipos (`tsc`), linter (ESLint), dependências
     (dependency-cruiser), propriedade intelectual (`tools/ip-check/`) e testes (`node --test`), e
     termina com erro se qualquer etapa falhar;
     (c) bloqueios antes do commit: hook `pre-commit` do git que roda o comando único, e hooks do
     Claude Code que impedem quem implementa de editar gabaritos, harness e configuração das
     checagens, e de ler `.scratch/clones/`;
     (d) esqueleto de replay determinístico (mesmo replay, mesmos hashes por quadro; divergência
     injetada no quadro N aparece no quadro N).
     A Gerente de Engenharia abre o portão nesta ADR depois de conferir as provas.
  2. **Dono do harness:** o Engenheiro de Verificacao é dono do ambiente Docker, do comando único,
     da configuração das checagens (TypeScript, ESLint, dependency-cruiser, checagem de propriedade
     intelectual), dos hooks e do CI. Quem implementa pede mudança, nunca edita [mitigação de R5].
  3. **CI no GitHub Actions: adotado.** Roda o mesmo comando único, nas mesmas imagens, em push na
     `main` e sob demanda; só a parte que não precisa de ROM (EXT-07); permissão só de leitura do
     conteúdo; sem segredos; ação de terceiros fixada por SHA de commit; tempo máximo por job.
     Avaliação: no plano GitHub Free, repositório privado tem 2.000 minutos por mês e o runner Linux
     de 2 núcleos custa US$ 0,006 por minuto além disso
     ([GitHub Docs, Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions),
     acesso 2026-10-12); com execuções de cerca de 5 minutos, cabem cerca de 400 por mês [dedução].
     Ganho: segunda checagem fora do Mac, que pega commit feito com o hook pulado. Risco: cadeia de
     suprimentos das ações, mitigada com SHA fixo. O plano da conta do Rodolfo não foi conferido.
  4. Não são barrados pelo portão: especificações (`docs/specs/`), ADRs, pesquisa e documentação.
- **Consequências:** o gatilho do Desenvolvedor de Engine ganha a condição (d) "harness verde"
  (ADR-0018, regra 4). O Engenheiro de Plataforma Web começa pela documentação da casca e pela
  ADR-0019 até o portão abrir. Os marcos M1.1, M1.7 e a parte sintética do M1.6 viram a primeira
  entrega da rodada.
- **Evidências:** `docs/BRIEF.md:77`; `docs/ai/AI_PLAYBOOK.md`, seção 6; página de cobrança do
  GitHub Actions citada acima.

## ADR-0022: repositório privado no GitHub; push depois de cada commit

- **Status:** aceita (decisão do Rodolfo, R2-6, `docs/BRIEF.md:78`, 2026-10-12).
- **Contexto:** até aqui não havia remoto. O Rodolfo criou o repositório privado
  [rodolfo-santos/sonic3-web](https://github.com/rodolfo-santos/sonic3-web), com push feito pelo
  maestro até o commit `ae135f1` (conferido com `git ls-remote origin` em 2026-10-12).
- **Decisão:** a Gerente de Engenharia faz `git push origin main` depois de cada commit. Nunca force
  push, nunca reescrever histórico publicado, nunca mudar a visibilidade do repositório (D-P5). Se o
  push for recusado, parar e avisar o maestro.
- **Consequências:** o repositório passa a ter cópia fora do Mac, então a checagem de propriedade
  intelectual antes do commit fica ainda mais crítica (REG-01). `.scratch/` e `.maestri/` continuam
  fora do git (`.gitignore`). Nenhum segredo no repositório.
- **Evidências:** `docs/BRIEF.md:78`; `git remote -v` e `git ls-remote origin` em 2026-10-12.

## ADR-0023: REA não instalado; teste diferencial por rotina como ideia a avaliar

- **Status:** aceita (decisão do Rodolfo, R2-8, `docs/BRIEF.md:80`, 2026-10-12).
- **Contexto:** o maestro leu o REA ([morluto/rea](https://github.com/morluto/rea)) e não o instalou:
  sem menção a 68000, setup que muda a configuração global do Claude Code e análise nativa que exige
  Hopper, Ghidra ou IDA (`docs/BRIEF.md:80`). O método do showcase DX-Ball vale: teste diferencial
  por função, executando a rotina original e comparando a saída com a nossa (mesma linha).
- **Decisão:** a ideia vai ao Engenheiro de Verificacao como avaliação (tarefa V6 do
  `docs/KICKOFF.md`): executar a rotina original num núcleo 68000 usado só em teste e comparar o
  efeito na RAM com o da nossa rotina, para muitas entradas geradas. Nada se instala agora.
- **Consequências:** depende da ROM (a rotina original vem da cópia do usuário) e da aprovação do
  núcleo 68000 pelo Rodolfo (ADR-0003). O núcleo é ferramenta de teste, como o emulador da ADR-0011:
  nunca entra no build (REG-06). Sala limpa: o teste conhece só o endereço de entrada da rotina e o
  mapa de RAM, ambos vindos da especificação. Candidatos de núcleo já listados no playbook (seção
  5.1, nível 1).
- **Evidências:** `docs/BRIEF.md:80`; `docs/ai/AI_PLAYBOOK.md`, seção 5.1.

## ADR-0019: arquitetura do repositório

- **Status:** aceita (Gerente de Engenharia, 2026-10-12). O Engenheiro de Plataforma Web pode
  propor ajuste antes do portão do harness (ADR-0021); ajuste aceito vira nova versão desta ADR.
- **Contexto:** o M1.7 pede o repositório separado em núcleo, plataforma web, leitura do conteúdo
  original e conteúdo novo, com teste de dependências e linter (`docs/ROADMAP.md:100`; EXT-01 e
  EXT-02 em `docs/PRODUCT.md:119-120`). O comando único de checagem (V8, ADR-0021) precisa destas
  regras. Valem a ADR-0014 (renderizador e sintetizador próprios, sem emular registradores), a
  ADR-0016 (TypeScript, ponto fixo, sem alocação no laço) e a ADR-0020 (tudo em container, sem
  empacotador). Referências de arquitetura extensível estudadas: registro de objetos por nome
  (RSDK) e conteúdo descoberto por pasta (Open Surge) (`docs/reuse/CANDIDATES.md`, seção 5).
- **Opções:** (1) um pacote por área (workspaces do pnpm), com mais isolamento e mais configuração;
  (2) um pacote só, com áreas em pastas e regras de dependência testadas no comando único.
- **Decisão:** opção 2; dá para migrar para pacotes depois sem mudar as fronteiras [dedução].

| Pasta | O que é | Pode importar | Dono |
|-------|---------|---------------|------|
| `src/core/` | Núcleo: laço lógico de um quadro por passo, estado em typed arrays, sistemas (física, colisão, objetos, câmera, gerador aleatório) e registros de fase, personagem e objeto | só `src/core/` | Desenvolvedor de Engine |
| `src/core/fixed/` | Módulo único de ponto fixo, o único lugar com `*`, `/` e conversões | nada | Desenvolvedor de Engine |
| `src/core/api/` | Pontos de extensão públicos e versionados (EXT-05, EXT-11) | `src/core/` | Desenvolvedor de Engine, com a Gerente de Engenharia |
| `src/original/` | Leitura do conteúdo original da ROM do usuário: identificação, descompressores, leitores de formato e adaptadores que registram no núcleo as zonas e os objetos originais | `src/core/` | Engenheiro de Plataforma Web (leitores); Desenvolvedor de Engine (adaptadores) |
| `src/render/` | Renderizador próprio: camadas, sprites, paletas e rolagem do nosso motor para um framebuffer em typed array | `src/core/` | Engenheiro de Plataforma Web |
| `src/audio/` | Sintetizador e tocador próprios, que rodam dentro do AudioWorklet | `src/core/` | sem dono na Rodada 2 (B-40) |
| `content/` | Conteúdo novo do Rodolfo: dados em texto e módulos de mecânica nova | só `src/core/api/` | Rodolfo; exemplos do kit, quem implementa |
| `web/` | Casca no Chrome: página, laço de apresentação, canvas, ponte com o AudioWorklet, entrada, arquivo da ROM, armazenamento; raiz de composição que liga tudo; `web/server/` é o servidor local em Node | `src/`, `content/` | Engenheiro de Plataforma Web |
| `tools/` | Harness, checagem de propriedade intelectual, comando único | `src/`, `content/` (só para testar) | Engenheiro de Verificacao |
| `tests/` | Testes de aceite, replays e gabaritos (só hashes), protegidos por hook | `src/`, `content/`, `tools/` | Engenheiro de Verificacao |

- **Regras** (cada uma provada com um erro injetado no comando único, V8):
  1. **Dependências** (dependency-cruiser): nada em `src/` ou `content/` importa `web/`, `tools/`
     ou `tests/`; `src/core/` não importa nenhuma outra área; `src/original/`, `src/render/` e
     `src/audio/` importam só `src/core/`; `content/` importa só `src/core/api/`. Reaproveitar arte
     ou música original no conteúdo novo é por identificador resolvido em tempo de execução pelo
     registro, nunca por import (EXT-09).
  2. **Sem pacote no produto:** `src/`, `content/` e `web/` (fora de `web/server/`) importam só
     caminho relativo. Todas as dependências do projeto são de desenvolvimento.
  3. **API do navegador só em `web/`:** em `src/` e `content/`, o linter proíbe `window`,
     `document`, `navigator`, `fetch`, `performance` e timers.
  4. **Ponto fixo e determinismo** (ADR-0016): em `src/core/`, fora de `src/core/fixed/`, o linter
     proíbe `*`, `/`, `%`, `**`, literal com casa decimal, `Math.floor`, `Math.round`, `Math.ceil`,
     `Math.random` e `Date`. Estado em typed arrays; o hash de estado serializa em little-endian
     (skill `fixed-point-physics-ts`).
  5. **Sem alocação no laço do quadro:** sistemas alocam na inicialização; função chamada por
     quadro não cria objeto, array, closure nem string. O linter não cobre tudo; a revisão cobra
     e o harness pode medir o crescimento da memória em N quadros [dedução].
  6. **Módulos:** TypeScript estrito; import relativo com a extensão `.ts`; só sintaxe que o Node
     consegue apagar, com `erasableSyntaxOnly` ("will cause TypeScript to error on most
     TypeScript-specific constructs that have runtime behavior") e `verbatimModuleSyntax`, porque
     os testes rodam com `node --test` direto no TypeScript; para o navegador, `tsc` gera
     JavaScript em `dist/` com `rewriteRelativeImportExtensions` (5.7: "Rewrite `.ts` ... file
     extensions in relative import paths to their JavaScript equivalent")
     ([TSConfig Reference](https://www.typescriptlang.org/tsconfig/), acesso 2026-10-12). Sem
     empacotador (Anexo A do KICKOFF).
  7. **Testes:** teste unitário de quem implementa fica ao lado do código (`*.test.ts` em `src/` e
     `web/`); aceite, replays e gabaritos ficam em `tests/` e só o Engenheiro de Verificacao os
     altera; testes de navegador rodam no container do Playwright (ADR-0020).
  8. **Fora do git:** `dist/`, `node_modules/` (volume do container), `.scratch/`, `.maestri/` e
     qualquer caminho de ROM.
  9. **Formato do conteúdo novo:** arquivos de texto (D-P6); o formato e o validador saem do B-24,
     depois do portão.
- **Consequências:** o V8 implementa as regras 1 a 4 e 6 a 8 e cria as pastas vazias; o M1.7 fecha
  quando o comando único prova cada regra. A tabela de donos do `docs/KICKOFF.md` passa a valer
  com os nomes de pasta acima.
- **Evidências:** `docs/ROADMAP.md:100`; `docs/PRODUCT.md:119-123`, `:127` e `:129`; ADR-0014,
  ADR-0016, ADR-0020 e ADR-0021; `docs/reuse/CANDIDATES.md`, seção 5; TSConfig Reference citada.
- **Versão 2 (2026-10-12): ajustes aceitos**, propostos pelo Engenheiro de Plataforma Web
  (`docs/platform/ARCHITECTURE.md`, seção 14) antes do portão. O Engenheiro de Verificacao os
  implementa no V8, porque mexem na configuração das checagens (ADR-0021, decisão 2).
  - **A1.** As regras 4 (ponto fixo e determinismo) e 5 (sem alocação no laço) valem também em
    `content/`: mecânica nova roda dentro do passo do quadro, e um `*` comum quebraria o replay da
    fase nova. O conteúdo usa o ponto fixo pela `src/core/api/`.
  - **A2.** Contratos do quadro (cena para o renderizador, comandos de som, estado dos botões) em
    `src/core/frame/`. Dono: Desenvolvedor de Engine, com o Engenheiro de Plataforma Web; até a
    onda 3, o Engenheiro de Plataforma Web escreve esses contratos no W3 e no W4, com revisão da
    Gerente de Engenharia.
  - **A3.** A regra 3 usa `no-restricted-globals` com lista explícita (a da regra mais `self`,
    `globalThis`, `crypto`, `indexedDB`, `localStorage`, `XMLHttpRequest`, `WebSocket`, `Worker`,
    `requestAnimationFrame`, `AudioContext`, `ImageData` e `console`) e, como reforço, um projeto
    do `tsc` para `src/` e `content/` sem as definições de navegador no `lib`.
  - **A4.** Exceção da regra 2 para testes: `*.test.ts` podem importar `node:*`, e `*.spec.ts`
    podem importar `@playwright/test`.
  - **A5.** Sufixos: `*.test.ts` rodam com `node --test` no container do Node; `*.spec.ts` rodam
    com o Playwright no container do navegador.

## ADR-0024: decisões da casca web e do formato do conteúdo novo (versão 1)

- **Status:** aceita (Gerente de Engenharia, 2026-10-12), a partir das propostas do Engenheiro de
  Plataforma Web em `docs/platform/ARCHITECTURE.md` (seção 15) e `docs/platform/CONTENT_SCHEMAS.md`
  (seção 11). A Q9 (língua do nome exibido) é da Gerente de Projeto e a Q4 (constantes de física
  por personagem) é pergunta de comportamento para o Analista de Disassembly.
- **Contexto:** antes do portão do harness (ADR-0021), a casca e o formato do conteúdo novo (B-51)
  foram desenhados só em documento. Faltavam decisões para o código começar sem retrabalho.
- **Decisão, casca:**
  - **D-L1:** passo fixo de lógica a 59,9227 Hz, sem interpolação; a escolha por interpolar, se
    vier, é decisão registrada depois da medição do W5.
  - **D-L2:** o relógio fica só na casca; o harness chama o passo do núcleo direto, sem relógio.
  - **D-L3:** sem controle dinâmico de taxa do áudio na fase 1; medir antes.
  - **D-S1:** CSP restritiva da seção 10 do documento de arquitetura.
  - **D-S2:** `Cross-Origin-Opener-Policy` e `Cross-Origin-Embedder-Policy` desde o W1. Tudo é da
    mesma origem, e o isolamento melhora a resolução do `performance.now()` usada na medição do W5
    (100 µs sem isolamento e 5 µs com, segundo o documento de arquitetura, seção 11.4).
  - **D-T1:** tudo na thread principal na fase 1; worker só se a medição do W5 pedir.
  - **Comando único e testes de navegador:** o comando único da ADR-0021 inclui os testes de
    navegador. Ele é um script do host que roda as checagens no container do Node e os testes
    `*.spec.ts` no container do Playwright, e só passa se os dois passarem; o hook de commit e o CI
    chamam o mesmo script. Nenhum container recebe o socket do Docker [decisão de segurança].
- **Decisão, conteúdo novo, versão 1:**
  - **Q1:** layout em células de 16 px; referência a chunks originais de 128 px fica para uma
    versão 2 do esquema, junto com o reaproveitamento por referência (EXT-09).
  - **Q2:** arte pequena de exemplo pode ser em texto; imagem própria (PNG) entra em `content/`
    arquivo a arquivo, pela lista de exceções da checagem de propriedade intelectual com sha256,
    depois de revisão (KICKOFF, A7). Arte gerada por IA continua dependendo do Rodolfo (até o M2.3).
  - **Q3:** espaço de 512 cores do Mega Drive e 16 cores por linha de paleta na versão 1; relaxar é
    nova versão do esquema.
  - **Q5:** o núcleo tem limites padrão fixos; a fase pode declarar `limits` até o máximo do núcleo,
    conferido pelo validador. O Desenvolvedor de Engine confirma os números.
  - **Q6:** esquemas como objetos TypeScript em `src/core/api/schemas/`, com validador próprio; sem
    pacote novo de JSON Schema.
  - **Q7:** limites de sprite do hardware desligados por padrão no conteúdo novo e ligados no
    conteúdo original, por causa da paridade.
  - **Q8:** música nova só por referência `original:` até o sintetizador (B-40) ter dono.
  - **Q10:** ângulo de colisão calculado (`"auto"`) aceito no conteúdo novo; não afeta a paridade.
- **Consequências:** o V8 implementa A1 a A5 e o comando único com os dois containers. O B-24
  (validador, depois do portão) parte destas escolhas. Q4 e Q9 seguem com os donos citados.
- **Evidências:** `docs/platform/ARCHITECTURE.md` (seções 10, 11, 14 e 15);
  `docs/platform/CONTENT_SCHEMAS.md` (seção 11); ADR-0019; ADR-0021; `docs/KICKOFF.md`, A7.

## ADR-0025: Super Sonic com 5 anéis e personagem Ghost (desvios de produto)

- **Status:** aceita em 2026-11-20, por decisão do Rodolfo (relayada pelo Antigravity #2).
- **Contexto:** o original exige 7 Esmeraldas do Caos e 50 anéis para o Super Sonic
  (`docs/specs/player/jump.md` e `shields-powerups.md`). O Rodolfo quer testar o Super Sonic na AIZ1 sem
  depender do ciclo das esmeraldas. Ele também pediu um personagem novo, o Ghost (husky), com tela de
  seleção Sonic ou Ghost, a partir de fichas visuais que ele forneceu; a arte foi gerada pelo Artista Codex.
- **Opções:** (a) manter 50 anéis mais esmeraldas e desligar o Super Sonic até existirem esmeraldas;
  (b) exigir 5 anéis como variante de teste; (c) não ter Ghost.
- **Decisão:** (b) para o Super Sonic: o duplo salto no ar com 5 ou mais anéis vira Super Sonic, gasta 1
  anel a cada 60 quadros e destransforma ao zerar. Isto é um **desvio declarado do original**, não paridade.
  Ghost entra como personagem jogável com atlas de 63 quadros e 21 animações. A arte entra em
  `content/characters/ghost/ghost-normal.png` pela lista de exceções do `ip-check` (sha256), aprovada pelo
  Rodolfo. O Q2 da ADR-0024 já previa que arte gerada por IA depende do Rodolfo.
- **Consequências:** os testes de paridade com o emulador de referência (V5) não podem cobrir o Super Sonic
  com 5 anéis; ele deve ficar atrás de uma marca de variante para voltar a 50 anéis e 7 esmeraldas sem
  reescrever a física. A origem da arte do Ghost é afirmação do Rodolfo; a Gerente de Engenharia não a
  verificou de forma independente. O README do Ghost cita uma folha de Sonic e Super Sonic apenas como
  referência de leitura da ação.
- **Evidências:** `src/core/player/super-sonic.ts` (limiar 5, 60 quadros por anel);
  `tools/ip-check/allowlist.json`; `docs/specs/characters/ghost/README.md`.

### Adendo à ADR-0025 (2026-11-20): gatilho do Super Sonic por pulo segurado

- O Rodolfo pediu que a transformação exija segurar o botão de pulo por 5 segundos (300 quadros) no ar com 5
  anéis ou mais, em vez do duplo salto. Segue como **desvio declarado do original** (que usa 50 anéis, 7
  esmeraldas e um novo toque no pulo). Os 300 quadros e os 5 anéis são do pedido, não da disassembly.
- A paleta amarela pulsante e a sequência de transformação seguem a ROM (`docs/specs/player/super-sonic-transformation.md`);
  as cores são lidas da ROM do usuário em tempo de execução, sem cópia no repositório.
