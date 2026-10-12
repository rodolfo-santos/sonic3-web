# Produto: Sonic 3 no navegador

Dono: Gerente de Projeto. Versão 0.4 (rascunho para revisão), 2026-10-12.
Revisores: Gerente de Engenharia (usa este documento como régua no `docs/CONSOLIDATED.md`)
e Rodolfo (aprova).

Convenção de evidência (ADR-0002): fato com `[fonte](url) (acesso AAAA-MM-DD)` ou
arquivo e linha; inferência minha marcada `[dedução]`; fonte de terceiros marcada
`[terceiros]`. Os requisitos em si não são fatos, são decisões de produto; cada um aponta
de onde vem (linha do BRIEF, ADR ou dedução).

---

## 1. Visão

Abrir o Google Chrome, escolher o arquivo da própria cópia do Sonic 3 e jogar, com o
mesmo comportamento do Mega Drive. Sobre essa mesma base, o Rodolfo consegue criar fases,
personagens e mecânicas novas mexendo só em arquivos de conteúdo, guiado por documentação
e protegido por testes que avisam se algo do jogo original quebrou.

**O produto não é um emulador.** O jogo é recriado com código-fonte próprio, como a
comunidade tem feito (port de engine existente, reimplementação ou decompilação), e esse
código roda nativamente no Chrome. Um emulador existente só entra como ferramenta de
referência para testes, nunca como o produto nem como a camada que roda o jogo
(`docs/BRIEF.md:20-25`; caminho A descartado em `docs/BRIEF.md:38` e na ADR-0013; decisão do Rodolfo
em 2026-10-12). Caminhos em avaliação: B, C e D (`docs/BRIEF.md:34-46`).

Os dois objetivos têm o mesmo peso (`docs/BRIEF.md:6-13`; ADR-0006 em `docs/DECISIONS.md`):

| Id | Objetivo | Em uma frase |
|----|----------|--------------|
| O1 | Rodar o Sonic 3 no Chrome | O jogo, recriado em código próprio e alimentado pela ROM do usuário, roda no Chrome com fidelidade ao original |
| O2 | Repositório extensível | Fase, personagem e mecânica novos entram como conteúdo, sem editar o núcleo |

## 2. Para quem

| Persona | Quem é | O que precisa |
|---------|--------|---------------|
| Jogador | Rodolfo (e quem ele indicar), dono de uma cópia do jogo | Abrir, carregar a ROM, jogar com teclado ou controle, salvar |
| Criador | Rodolfo como autor de conteúdo novo | Criar fase, personagem e mecânica sem entender o núcleo inteiro |
| Agente de IA contribuidor | Agentes do time e agentes futuros que o Rodolfo usar | Achar onde mexer, seguir um guia e saber pelo teste se acertou |

A terceira persona é dedução: o projeto é construído com agentes de IA (`docs/BRIEF.md:21`
e `docs/BRIEF.md:40`) e o Rodolfo deve continuar usando agentes para criar conteúdo [dedução].

## 3. Como ler os requisitos

- **Prioridade:** **O** = obrigatório (sem ele o objetivo não é atendido); **D** = desejável
  (melhora o produto, não bloqueia); **F** = futuro (fora do escopo atual, registrado para
  não se perder).
- **Marco:** em que marco do `docs/ROADMAP.md` o requisito precisa estar atendido.
- **Critério de aceite:** teste objetivo, com quem verifica e como. Limiares numéricos
  marcados "proposto" são decisão de produto ajustável pela Gerente de Engenharia com
  evidência técnica; não são fatos.
- Ids estáveis: `JOG-nn` (objetivo 1), `EXT-nn` (objetivo 2), `REG-nn` (regras
  transversais do BRIEF). O `docs/BACKLOG.md` aponta para esses ids.

---

## 4. Objetivo 1: rodar o Sonic 3 no Chrome (JOG)

### 4.1 O que conta como "roda no Chrome"

Para o O1 ser considerado atendido no marco M3.1 (jogo completo), todos os requisitos **O**
abaixo precisam passar. Nos marcos anteriores vale o escopo de conteúdo do JOG-10.

| Id | Prioridade | Requisito | Critério de aceite verificável | Marco | Origem |
|----|-----------|-----------|--------------------------------|-------|--------|
| JOG-01 | O | Carregar a ROM do próprio usuário a partir de um arquivo local, sem enviá-la a lugar nenhum | Seleção por botão e por arrastar e soltar. Teste automatizado no Chrome registra todas as requisições de rede durante a carga e 5 minutos de jogo: nenhuma leva bytes da ROM. Conferência manual na aba Rede do DevTools anexada ao relatório | M1.2 | `docs/BRIEF.md:52-55`; ADR-0001 |
| JOG-02 | O | Validar a versão da ROM e recusar o que não é suportado | Aceita só arquivos cujo hash está na lista de versões suportadas (decisão D-P2: Sonic 3 sozinho, ROM combinada Sonic 3 & Knuckles ou ambas). Teste com arquivos **sintéticos** (vazio, bytes aleatórios do mesmo tamanho, cabeçalho alterado): todos recusados com mensagem clara (em inglês, `docs/BRIEF.md:68-69`), sem travar a página | M1.2 | ADR-0001 [dedução: validar evita bug em ROM desconhecida] |
| JOG-03 | D | Lembrar a ROM entre sessões, guardada só no navegador, com opção de apagar | Depois de recarregar a página, o jogo abre sem novo upload. "Esquecer ROM" remove o arquivo (aba Application do DevTools sem o dado) | M2.1 | [dedução] |
| JOG-04 | O | Rodar na taxa de quadros original, sem engasgos | Máquina de referência (decisão D-P3), Chrome estável, replay de 5 minutos: pelo menos 99% dos quadros no prazo (16,7 ms em 60 Hz) e nenhuma sequência de mais de 2 quadros perdidos (limiar proposto). Medido por contador interno e confirmado no painel Performance do DevTools. A taxa nativa é 60 Hz em console NTSC e 50 Hz em PAL: o Mega Drive dispara a interrupção de V-Blank "50 or 60 times per second (depending on the console's region)" ([Copetti](https://classic.copetti.org/writings/consoles/mega-drive-genesis/), acesso 2026-10-12) [terceiros] | M1.5 | `docs/BRIEF.md:8` |
| JOG-05 | O | Áudio contínuo, sem estalos | Música e efeitos tocam. Replay de 5 minutos com zero falhas de buffer de áudio (contador interno) e sem estalo audível na escuta do Rodolfo | M1.4 (áudio ligado), M2.2 (sem estalos na fase completa) | `docs/BRIEF.md:8` [dedução] |
| JOG-06 | O | Jogar com teclado e com controle | Teclado com mapeamento padrão documentado. Controle de referência (D-P3) funciona sem configuração. Todos os botões que o jogo usa respondem (teste manual com roteiro) | M1.4 | `docs/BRIEF.md:8` [dedução] |
| JOG-07 | O | Salvar o progresso do jogo entre sessões | O jogo original grava o progresso em "one of six save slots" ([Wikipedia](https://en.wikipedia.org/wiki/Sonic_the_Hedgehog_3), acesso 2026-10-12) [terceiros]. Teste: avançar de fase, fechar a aba, reabrir: o espaço de save mostra a fase e o personagem corretos | M3.1 | `docs/BRIEF.md:8` |
| JOG-08 | O | Imagem nítida na resolução original, com tela cheia | Saída de 320 x 224 pixels, a resolução NTSC do Mega Drive ("up to 320 x 224 pixels in NTSC", [Copetti](https://classic.copetti.org/writings/consoles/mega-drive-genesis/), acesso 2026-10-12) [terceiros], ampliada por fator inteiro sem borrão. Tela cheia por botão ou tecla. Captura de tela conferida contra a do emulador de referência | M1.3 | `docs/BRIEF.md:8` |
| JOG-09 | O | Comportamento igual ao do original | Harness de verificação (papel proposto em `docs/team/roles/verification-engineer.md`): replay de entradas gravado no emulador de referência (ADR-0011) roda no produto e o estado de jogo (posição, velocidade, anéis, pontuação, tempo, vidas) fica igual quadro a quadro até o fim do replay. Quadros de vídeo idênticos ou dentro da tolerância registrada pela Gerente de Engenharia. Um replay por ato entregue | M1.6 (harness), M2.2 (paridade da primeira zona), M3.1 (todas) | `docs/BRIEF.md:18` (testes que protegem o comportamento original) |
| JOG-10 | O | Escopo de conteúdo do jogo original, por marco | M2.1: Angel Island Zone ato 1 com Sonic. M2.2: Angel Island Zone completa (atos 1 e 2, com chefe). M3.1: as seis zonas com dois atos cada ("six zones, each divided into two acts", [Wikipedia](https://en.wikipedia.org/wiki/Sonic_the_Hedgehog_3), acesso 2026-10-12) [terceiros], chefes, special stages e bonus stages, com Sonic, Tails e Sonic e Tails juntos (mesma fonte). Angel Island é a primeira das seis zonas, confirmado em `docs/research/sonic3-internals.md:1039-1042` | M2.1, M2.2, M3.1 | `docs/BRIEF.md:8`; decisão D-P1 |
| JOG-11 | O | Navegador alvo: Chrome estável em computador | Suíte de aceite roda na versão estável do Chrome vigente no dia do teste, registrada no relatório, no sistema operacional da máquina de referência (D-P3) | M1.5 | `docs/BRIEF.md:8` |
| JOG-12 | D | Do clique ao jogo em poucos passos | Da página aberta ao jogo: no máximo 3 ações (abrir, escolher ROM, Start) e carga em até 5 s na máquina de referência (limiar proposto) | M2.2 | [dedução] |
| JOG-13 | D | Reconfigurar controles | Tela de configuração de teclado e controle, com a escolha guardada no navegador | M3.1 | [dedução] |
| JOG-14 | D | Exportar e importar o save | Arquivo de save baixado e reimportado reproduz o mesmo progresso | M3.1 | [dedução] |
| JOG-15 | D | Funcionar sem internet depois do primeiro acesso | Com a rede desligada no DevTools, a página abre e o jogo carrega a ROM já lembrada | M4.1 | [dedução] |
| JOG-16 | F | Modo competição (2 jogadores), estados salvos instantâneos (save states), outros navegadores, celular | Fora do escopo atual | n/a | [dedução] |
| JOG-17 | F | Combinação com Sonic & Knuckles (lock-on) | Marco separado e opcional (M3.3), se o Rodolfo decidir (D-P1). O lock-on gera o jogo combinado *Sonic 3 & Knuckles*, com Knuckles jogável nas fases do Sonic 3, entre outras mudanças ([Wikipedia](https://en.wikipedia.org/wiki/Sonic_the_Hedgehog_3), acesso 2026-10-12) [terceiros] | M3.3 | Sugestão da Gerente de Engenharia (2026-10-12, via `maestri ask`) |

---

## 5. Objetivo 2: repositório extensível (EXT)

### 5.1 O que conta como "extensível"

O O2 é atendido quando o Rodolfo consegue adicionar **uma fase, um personagem e uma
mecânica** novos sem editar o núcleo, seguindo um guia, com teste automatizado que prova
que o conteúdo novo funciona e que o jogo original continua igual. Isso detalha os quatro
requisitos do BRIEF (`docs/BRIEF.md:15-18`): código organizado por módulos; fases,
personagens e objetos em dados ou módulos isolados; documentação de como adicionar cada
um; testes que protegem o comportamento original.

**Prova por exemplo.** Cada requisito de "adicionar" é aceito por um **exemplo real
no repositório**: uma mudança (commit) cujo diff toca só a pasta de conteúdo e, no máximo,
uma linha de um arquivo de registro de conteúdo. O exemplo usa arte própria (pode ser
provisória) e nada da Sega (REG-01). Os nomes de pasta abaixo (`content/...`) são
ilustrativos; a estrutura real é decisão da Gerente de Engenharia.

**Por que "sem tocar no núcleo" é o critério central:** se toda fase nova exige mexer na
engine, cada conteúdo novo arrisca quebrar o jogo original, e o custo de criar conteúdo
não cai com o tempo [dedução].

| Id | Prioridade | Requisito | Critério de aceite verificável | Marco | Origem |
|----|-----------|-----------|--------------------------------|-------|--------|
| EXT-01 | O | Núcleo separado de conteúdo | Estrutura de pastas documentada em um documento de arquitetura (núcleo, plataforma web, leitura do conteúdo original da ROM, conteúdo novo). Teste automático de dependências falha se o núcleo importar qualquer fase, personagem ou objeto concreto. Teste: uma importação proibida inserida de propósito faz o teste falhar | M1.7 | `docs/BRIEF.md:16-17` |
| EXT-02 | O | Código legível e organizado por módulos | Formatador e linter passam em todo o código. Cada módulo tem um README curto (propósito, entradas, saídas). **Teste de descoberta:** um agente de IA novo, sem contexto, recebe só o repositório e acerta pelo menos 4 de 5 perguntas do tipo "onde eu mudo X" (perguntas escritas pela Gerente de Projeto antes, respostas conferidas pela Gerente de Engenharia) | M1.7 (linter), M2.3 (teste de descoberta) | `docs/BRIEF.md:16` |
| EXT-03 | O | Fase nova entra como dados, sem editar o núcleo | Exemplo "fase de teste" numa pasta própria (ex.: `content/levels/<id>/`) com layout, blocos, colisão, posição de objetos e anéis, paleta, arte, música, início e fim. Diff do exemplo só na pasta de conteúdo (mais no máximo uma linha de registro). A fase aparece na seleção de fases e é jogável com Sonic do início à placa de fim. Um replay automatizado percorre a fase de ponta a ponta | M2.3 | `docs/BRIEF.md:9-10, 16-17` |
| EXT-04 | O | Personagem novo é um módulo isolado, com física e sprites próprios | Exemplo de personagem numa pasta própria (ex.: `content/characters/<id>/`) com constantes de física, sprites, animações e mapeamentos próprios. Diff só na pasta do personagem (mais no máximo uma linha de registro). Selecionável para jogar. Teste automatizado mostra a física diferente (ex.: altura do pulo medida corresponde à constante nova e difere da do Sonic). Todos os replays do jogo original continuam passando | M2.3 | `docs/BRIEF.md:9-10, 16-17` |
| EXT-05 | O | Mecânica nova entra como objeto registrado e documentado | Exemplo de objeto numa pasta própria (ex.: `content/objects/<id>/`, uma plataforma ou mola com força configurável) com comportamento, colisão, arte e parâmetros. Ele se registra no registro de objetos e pode ser posicionado em qualquer fase pelos dados da fase. A documentação do objeto lista os parâmetros. Teste automatizado do comportamento. Diff só na pasta do objeto e nos dados da fase de teste | M2.3 | `docs/BRIEF.md:9-10, 16-17` |
| EXT-06 | O | Guia de como adicionar cada tipo | Três guias (fase, personagem, mecânica). Aceite: alguém que não escreveu o guia (o Rodolfo ou um agente novo sem contexto) chega ao exemplo funcionando seguindo só o guia; tempo e dúvidas registrados; o guia é corrigido até zero bloqueios | M2.3 | `docs/BRIEF.md:18` |
| EXT-07 | O | Testes protegem o comportamento original | Suíte de regressão com um replay por ato entregue, executada localmente com um único comando e a ROM do usuário. A parte que não precisa de ROM (unitários, arquitetura, conteúdo novo, checagem de propriedade intelectual) roda também sem ROM, para poder rodar em integração contínua (CI). Teste da suíte: mudar de propósito uma constante de física do Sonic faz a suíte falhar e apontar o primeiro quadro divergente | M1.6 (base), M2.2 (zona 1), M3.1 (todas) | `docs/BRIEF.md:18`; ADR-0001 (testes não podem depender de ROM versionada) |
| EXT-08 | O | Formatos de conteúdo abertos, versionados e validados | Cada tipo de conteúdo (fase, personagem, objeto) tem um esquema documentado e com número de versão. Um validador aponta arquivo, campo e motivo do erro (teste: arquivo com campo inválido gera essa mensagem). Mudança incompatível de esquema vem com nota de migração | M2.3 | `docs/BRIEF.md:17` [dedução: dado sem esquema não é editável com segurança] |
| EXT-09 | D | Conteúdo novo pode reaproveitar o original por referência | Exemplo de fase nova que usa arte ou música da Angel Island lida da ROM do usuário em tempo de execução. A checagem de propriedade intelectual confirma zero bytes da ROM no repositório | M2.3 | `docs/BRIEF.md:27-28` |
| EXT-10 | D | Ciclo rápido de criação | Seleção direta de fase, modo de depuração (colisão, caixas de contato, posição) e recarga do conteúdo alterado em até 5 s sem reiniciar o jogo (limiar proposto) | M3.2 | [dedução] |
| EXT-11 | D | Pontos de extensão do núcleo documentados e versionados | Lista dos pontos de extensão (registro de fases, de personagens, de objetos) com versão; mudança incompatível registrada no histórico de mudanças | M3.2 | [dedução] |
| EXT-12 | F | Editor visual de fases no navegador | Fora do escopo atual; papel de "ferramentas de conteúdo e editor de fases" a especificar pela Especialista em IA (Adendo do `docs/KICKOFF.md`) | n/a | `docs/KICKOFF.md` (Adendo) |
| EXT-13 | F | Conteúdo 100% novo jogável sem a ROM (fase e personagem com arte própria) | Fora do escopo atual; depende de revisão de propriedade intelectual | n/a | [dedução] |
| EXT-14 | F | Pacotes de conteúdo (mods) ativados ou desativados sem rebuild | Fora do escopo atual | n/a | [dedução] |

---

## 6. Regras transversais (REG)

Valem para os dois objetivos e são eliminatórias: um caminho que não as cumpre não pode ser
recomendado.

| Id | Prioridade | Requisito | Critério de aceite verificável | Marco | Origem |
|----|-----------|-----------|--------------------------------|-------|--------|
| REG-01 | O | Nada da Sega no repositório, no build ou na página publicada (ROM, BIOS, sprites, músicas, mapas de fase, código) | Checagem automática antes de cada commit bloqueia, em teste com arquivos sintéticos, cabeçalho de ROM de Mega Drive, imagem ou áudio em pasta de testes e tabela numérica longa; deixa passar código comum (critério do papel `docs/team/roles/ip-compliance-reviewer.md`) | M1.1 | `docs/BRIEF.md:52-55`; ADR-0001 |
| REG-02 | O | Projeto não comercial, uso de IA declarado no README, licença compatível com as dependências | README com a declaração; inventário de licenças completo; revisão de propriedade intelectual registrada antes de publicar | M4.1 | `docs/BRIEF.md:55` |
| REG-03 | O | Nada instalado nem executado sem aprovação do Rodolfo | Lista de ferramentas da fase 1 aprovada e registrada antes da primeira instalação | M1.1 | `docs/BRIEF.md:64-67`; ADR-0003 |
| REG-04 | O | Privacidade: ROM e saves ficam só no navegador do usuário; sem rastreamento | Teste automatizado: zero requisições a terceiros durante a carga e 5 minutos de jogo | M1.2 | ADR-0001 [dedução] |
| REG-05 | O | Idioma: código, nomes de arquivo e mensagens em inglês; documentos em pt-BR | Revisão de cada entrega | sempre | `docs/BRIEF.md:68-69` |
| REG-06 | O | O produto não é um emulador: o que roda no Chrome é código-fonte próprio do jogo | (1) O inventário de dependências do build publicado não contém core de emulador nem emulação genérica do hardware do Mega Drive. (2) No caminho D, VDP e som também são reescritos como código próprio do jogo; tradução do 68000 com hardware emulado por baixo não passa. (3) Emulador existe só no harness de testes, numa pasta de ferramentas que não entra no build (teste: o build não referencia essa pasta). A Gerente de Engenharia confere na revisão de arquitetura de cada marco | M1.7 e todos os marcos seguintes | `docs/BRIEF.md:20-25`, `docs/BRIEF.md:38`, `docs/BRIEF.md:43-46`; ADR-0013; Adendo 2 do `docs/KICKOFF.md` |

---

## 7. Régua para avaliar os caminhos B, C e D (para o `docs/CONSOLIDATED.md`)

Proposta da Gerente de Projeto, a confirmar com a Gerente de Engenharia, que pontua.
O caminho A (emulação) foi descartado pelo Rodolfo em 2026-10-12 e não é pontuado
(`docs/BRIEF.md:38`; Adendo 2 do `docs/KICKOFF.md`).

1. **Nota por requisito**, com evidência (link, benchmark ou pesquisa):
   **2** = o caminho atende com o que já existe ou com trabalho previsível;
   **1** = atende com trabalho grande ou risco alto (dizer qual);
   **0** = não atende, ou só atende contrariando uma regra.
2. **Peso:** obrigatório (O) = 3; desejável (D) = 1; futuro (F) = 0 (só comentário).
3. **Nota do objetivo** (0 a 100) = soma de (peso x nota) dividida por soma de (peso x 2),
   calculada separadamente para O1 (JOG) e para O2 (EXT).
4. **Nota final** = média simples de O1 e O2, porque os dois têm o mesmo peso
   (`docs/BRIEF.md:12-13`).
5. **Corte:** nota 0 em qualquer requisito obrigatório (O) de O1, de O2 ou de REG
   (inclusive REG-06, "não é emulador") impede que o caminho seja recomendado **sozinho**
   como produto. Ele ainda pode entrar como parte de uma combinação de B, C e D (ex.:
   portar uma engine existente e reescrever só os módulos que não forem extensíveis).
6. **Junto da nota:** custo e prazo estimados até M2.3 (primeira prova dos dois
   objetivos juntos), riscos principais e dependências de decisão do Rodolfo.

Requisitos que mais separam os caminhos [dedução, a confirmar no benchmark]: JOG-09
(fidelidade), EXT-01, EXT-03, EXT-04 e EXT-05 (adicionar sem tocar no núcleo), REG-02
(licença das dependências) e REG-06 (no caminho D, se o hardware também é reescrito como
código próprio, `docs/BRIEF.md:43-46`).

---

## 8. O que não é objetivo (por enquanto)

- Distribuir, hospedar ou baixar a ROM ou qualquer asset da Sega (REG-01, permanente).
- Uso comercial (REG-02, permanente).
- Um emulador como produto ou como camada que roda o jogo no Chrome (REG-06, permanente;
  `docs/BRIEF.md:20-25`). Emulador só como ferramenta de referência nos testes.
- Multijogador online, modo competição, celular e navegadores que não sejam o Chrome (JOG-16).
- Lock-on com Sonic & Knuckles antes do jogo completo do Sonic 3 (JOG-17, marco opcional).
- Editor visual de fases, pacotes de mods e conteúdo jogável sem ROM (EXT-12 a EXT-14).
- Modificar o jogo editando o arquivo da ROM (ROM hacking) como forma de extensão: não
  atende O2, porque o conteúdo novo precisa ser legível e versionável no repositório
  (`docs/BRIEF.md:15-18`, `docs/BRIEF.md:27-28`) [dedução].
- Melhorias sobre o original (tela larga, mais quadros por segundo, remixes): podem virar
  conteúdo novo depois, não fazem parte do O1 [dedução].

---

## 9. Decisões de produto pendentes do Rodolfo

Recomendação da Gerente de Projeto em cada uma; envio ao Rodolfo como pacote de decisão
junto com o caminho técnico (ADR-0009), para ele decidir tudo de uma vez. **D-P2 vem
primeiro**, porque a ROM que o Rodolfo tem limita a resposta da D-P1.

**Contexto da D-P2 (sugestão do Analista de Repositorios Open Source, conferida pela Gerente
de Projeto).** A única recriação completa que já roda no Chrome, o Sonic 3 A.I.R., espera
uma ROM combinada Sonic 3 & Knuckles de tamanho e checksum fixos: `"RomCheck": "size=0x400000,
checksum=0x344983ffcfeff8cb"`, com uma única variante declarada, `S3K_Steam`
([oxygenproject.json:8-9](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/oxygenproject.json#L8-L9),
acesso 2026-10-12). O site do projeto pede "a compatible Sonic 3 & Knuckles ROM, like the one
from" a Steam, e o FAQ diz que essa ROM "is not available for purchase any more", indicando
"legal alternatives" ([sonic3air.org](https://sonic3air.org/), acesso 2026-10-12). Leitura
completa em `docs/reuse/CANDIDATES.md`, seção 5. Consequência [dedução]: o tipo de ROM que o
Rodolfo tem decide o que dá para suportar e quais referências servem para comparar.

| Id | Pergunta | Opções | Recomendação | Por quê (O1 / O2) |
|----|----------|--------|--------------|-------------------|
| D-P2 | Qual ROM o Rodolfo tem e vamos suportar? Sonic 3 sozinho ou a ROM combinada Sonic 3 & Knuckles (ex.: a da Steam)? De que região e origem? | (a) suportar só a cópia que o Rodolfo tem; (b) suportar Sonic 3 sozinho e a combinada; (c) todas as versões conhecidas | (a): o Rodolfo informa o tipo (sozinho ou combinada), a região e a origem, e calcula o hash localmente (o hash não expõe o conteúdo) | O1: uma versão reduz a matriz de testes e evita exigir uma cópia que não se compra mais. O2: neutro. As versões existentes ficam para a pesquisa (`docs/research/sonic3-internals.md`) |
| D-P1 | Qual jogo é o alvo? | (a) Sonic 3 sozinho; (b) Sonic 3 & Knuckles desde o início; (c) ambos desde o início | (a), com lock-on como marco opcional M3.3. Se a única ROM do Rodolfo for a combinada, o alvo continua sendo as zonas do Sonic 3, lidas da ROM combinada, desde que ela contenha esses dados (a confirmar na seção 10) | O1: (a) é escopo menor e dá a primeira entrega antes. O2: a extensibilidade se prova igual com (a). Mesma proposta da Gerente de Engenharia [dedução] |
| D-P3 | Qual a máquina e o controle de referência? | Computador do Rodolfo (sistema e modelo) e o controle que ele usa | O equipamento que o Rodolfo usa de fato | O1: JOG-04, JOG-06 e JOG-11 precisam de um ambiente fixo para serem testáveis |
| D-P4 | Qual é a primeira entrega jogável e o som entra nela? | (a) Angel Island ato 1, som desejável; (b) Angel Island completa, som obrigatório | (a) como M2.1, e (b) como M2.2 | O1: entrega pequena mais cedo dá retorno rápido. O2: o kit de extensão (M2.3) vem logo depois, sobre a mesma zona |
| D-P5 | Publicar na internet ou só usar localmente? | (a) só local até a fase 4; (b) página pública cedo | (a) | REG-01 e REG-02: publicar exige revisão de propriedade intelectual e licença; os precedentes de takedown estão em `docs/BRIEF.md:56-60` |
| D-P6 | Como o Rodolfo quer criar conteúdo no começo? | (a) editando arquivos de dados em texto, com guia; (b) editor visual desde cedo | (a), editor visual como futuro (EXT-12) | O2: arquivos de texto versionáveis são a base que um editor visual usaria depois [dedução] |

---

## 10. Perguntas abertas para a pesquisa

| Pergunta | Para quem | Afeta | Situação em 2026-10-12 |
|----------|-----------|-------|------------------------|
| Lista e ordem das zonas do Sonic 3; Angel Island é a primeira? | Pesquisador Tecnico Mega Drive | JOG-10 | respondida: Angel Island, Hydrocity, Marble Garden, Carnival Night, Ice Cap e Launch Base, dois atos cada (`docs/research/sonic3-internals.md:1039-1042`, fonte Sonic Retro arquivada) [fonte antiga] |
| Que versões e revisões da ROM existem e como identificá-las por hash | Pesquisador Tecnico Mega Drive | JOG-02, D-P2 | respondida: três dumps comerciais do Sonic 3 (EUA, Japão, Europa), 2 MB cada, com SHA-1 públicos, e um do Sonic & Knuckles (`docs/research/sonic3-internals.md:250-300`) |
| A ROM combinada Sonic 3 & Knuckles contém as zonas do Sonic 3 e dá para jogar só o Sonic 3 a partir dela? Quais são as formas legais de obter cada tipo de ROM hoje? | Pesquisador Tecnico Mega Drive (com o Pesquisador de Benchmark para as formas de obter) | D-P1, D-P2, JOG-02 | em aberto: a pesquisa registra como pergunta se a montagem combinada bate com alguma imagem oficial (`docs/research/sonic3-internals.md:239`) |
| Como o cartucho grava o save (tipo de memória) e como isso vira save no navegador | Pesquisador Tecnico Mega Drive | JOG-07 | respondida: FRAM no cartucho, 6 espaços no Sonic 3 e 8 no combinado, com checksum e cópia de segurança (`docs/research/sonic3-internals.md:27`, seção 8) |
| Que projetos do benchmark já têm fase, personagem ou objeto como dado ou módulo, e em que formato | Pesquisador de Benchmark | EXT-03 a EXT-08, régua da seção 7 | respondida: tabela requisito por referência na seção 5 do `docs/reuse/CANDIDATES.md` |

---

## 11. Glossário rápido

- **ROM:** o arquivo com o conteúdo do cartucho; aqui, sempre a cópia do próprio usuário.
- **Núcleo (engine):** o código que faz o jogo funcionar (física, colisão, câmera, desenho).
- **Conteúdo:** fases, personagens e objetos, descritos em dados ou módulos isolados.
- **Replay:** gravação só das teclas apertadas a cada quadro; não contém nada da Sega.
- **Emulador de referência:** emulador existente usado **só nos testes**, para comparar o
  comportamento do produto com o jogo original (ADR-0011). Não faz parte do produto (REG-06).
- **Port de engine (caminho B):** levar ao navegador uma recriação do jogo já feita pela comunidade.
- **Reimplementação (caminho C):** engine nova escrita pelo time, guiada pelo estudo do original.
- **Decompilação (caminho D):** converter o código original em código C legível e compilá-lo
  para o navegador, com a parte de vídeo e som também reescrita.
- **Paridade:** o produto e o original produzem o mesmo estado de jogo a cada quadro.
- **Fatia vertical:** um pedaço pequeno do jogo feito de ponta a ponta (ex.: uma zona).

## Histórico

| Data | Versão | Mudança |
|------|--------|---------|
| 2026-10-12 | 0.1 | Primeira versão (Gerente de Projeto) |
| 2026-10-12 | 0.2 | Adendo 2: caminho A descartado; produto não é emulador (REG-06); régua compara só B, C e D; citações do BRIEF atualizadas para a numeração nova |
| 2026-10-12 | 0.3 | D-P2 reformulada e colocada antes da D-P1 (qual ROM o Rodolfo tem: Sonic 3 sozinho ou combinada), com evidência do Sonic 3 A.I.R.; nova pergunta aberta sobre a ROM combinada; sugestão do Analista de Repositorios Open Source |
| 2026-10-12 | 0.4 | Perguntas abertas da seção 10 marcadas como respondidas pela pesquisa técnica e pelo levantamento de repositórios (fica em aberto só a ROM combinada); JOG-10 confirma Angel Island como primeira zona. Requisitos e pesos da régua não mudaram desde a v0.2 usada no `docs/CONSOLIDATED.md` |
