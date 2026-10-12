# Consolidado da Rodada 1 (discovery)

Dono: Gerente de Engenharia. Data: 2026-10-12. Para: Rodolfo.
Régua: `docs/PRODUCT.md` v0.2 (seção 7). Decisões: `docs/DECISIONS.md`.
Convenção (ADR-0002): fato com link ou arquivo do repositório que o sustenta; `[dedução]`
marca inferência minha. Todas as fontes externas citadas aqui foram acessadas em 2026-10-12.

## 1. Recomendação

**Caminho C (reimplementação própria), escrito do zero, sem fork, com cinco projetos da
comunidade como inspiração. Um emulador entra só como ferramenta de teste.**

- É o único caminho sem nota 0 em requisito obrigatório e tem a maior nota na régua
  (90,8 de 100; B 69,8 e D 77,2, ambos cortados). Detalhe na seção 3.
- É o que melhor atende o objetivo 2 (repositório extensível): 94,4 contra 61,1 (B) e 63,0 (D).
- O objetivo 1 (rodar no Chrome com fidelidade) fica em 87,1. O risco está em três pontos:
  física e colisão idênticas ao original (JOG-09), o volume de objetos e eventos de fase
  (JOG-10) e o áudio FM próprio (JOG-05). A mitigação é verificar tudo contra o jogo original,
  quadro a quadro, desde a fase 1.
- Não existe reimplementação do Sonic 3 em TypeScript, JavaScript, Rust ou WebAssembly, nem
  decompilação matching em C (`docs/benchmark/BENCHMARK.md`, Resumo item 3;
  `docs/reuse/CANDIDATES.md`, seção 6). Seremos os primeiros; o risco de execução é real e
  está precificado na seção 4.

## 2. Fork de quê, inspiração em quê, ou do zero (Adendo 3)

**Fork: nenhum. Do zero, com inspiração.** Nenhum projeto passa ao mesmo tempo pelas três
regras eliminatórias (licença que permite fork, nada da Sega no repositório, não ser emulador)
e cobre o Sonic 3 (`docs/reuse/CANDIDATES.md`, seção 1). Proposta registrada na ADR-0015.

| Projeto | Veredito | Para que serve | Por que não é fork |
|---------|----------|----------------|--------------------|
| [Sonic 3 A.I.R.](reuse/Eukaryot-sonic3air.md) | Inspiração | Carregar a ROM do usuário no navegador, build web, sistema de mods | O repositório traz música, layouts de fase, arte derivada e 420 scripts presos a endereços da ROM (REG-01); som com código do Genesis Plus GX (REG-06); só aceita a ROM combinada S3&K da Steam, fora de venda |
| [Sonic3AndKnucklesRecomp](reuse/mstan-Sonic3AndKnucklesRecomp.md) | Inspiração | Verificação contra o original: replays, hashes de RAM e VRAM, demo de atração como teste | Tradução da ROM sobre hardware emulado (REG-06); código traduzido nos binários (REG-01); sem web; licença não comercial |
| [Decompilações RSDK](reuse/RSDKModding-RSDKv5-Decompilation.md) | Inspiração | Arquitetura extensível: núcleo separado, objetos registrados por nome, carregador de mods | Não tem Sonic 3; código decompilado de software proprietário; licença não comercial |
| [Open Surge](reuse/alemart-opensurge.md) | Inspiração | Fase, personagem e objeto como arquivos, editor embutido, guias para criadores | Física diferente da do Mega Drive; sem build web; motor GPL-3.0 sem contribuições externas |
| [Hatch Engine](reuse/HatchGameEngine-HatchGameEngine.md) | Inspiração | Fases no editor Tiled, cada objeto do mapa como uma classe de script | Sem build web; física no estilo Mania; indícios de colisão derivada do RSDKv5 |

O atalho mais curto para o objetivo 1 seria o fork do A.I.R. Ele exigiria abrir uma exceção à
regra 1, reescrever o som e aceitar uma ROM que não se compra mais, e o objetivo 2 continuaria
fraco (`docs/reuse/CANDIDATES.md`, seção 5). Não recomendo.

## 3. Comparação de B, C e D pela régua do PRODUCT

O que cada caminho significa, concretamente, depois da Rodada 1:

- **B:** fork do Sonic 3 A.I.R. com o build web existente. É o único candidato real a port de
  engine do Sonic 3 (`docs/benchmark/BENCHMARK.md`, Top 5 item 1).
- **C:** engine nova em código próprio, guiada por especificações escritas a partir da
  disassembly (ADR-0010), com a ROM do usuário como fonte do conteúdo original.
- **D:** tradução automática do 68000 para C, refatoração até C legível e camada de vídeo e som
  reescrita como código próprio. Não existe decompilação matching porque o Sonic 3 foi escrito
  à mão em assembly (evidência indireta em `docs/ai/AI_PLAYBOOK.md`, seção 3.3).

Notas 0 a 2 por requisito, peso 3 para obrigatório e 1 para desejável, nota de 0 a 100 por
objetivo e média simples (régua do `docs/PRODUCT.md`, seção 7). Tabela completa no anexo A.

| | B: fork do A.I.R. | C: reimplementação | D: tradução para C |
|---|---|---|---|
| Objetivo 1 (rodar no Chrome) | 78,6 | 87,1 | 91,4 |
| Objetivo 2 (extensível) | 61,1 | **94,4** | 63,0 |
| **Nota final** | 69,8 | **90,8** | 77,2 |
| Corte (nota 0 em obrigatório) | **Sim:** REG-01 e EXT-08 | Não | **Sim:** REG-01, enquanto a regra 1 proibir código derivado no repositório |
| Custo de IA até o M2.3 [dedução] | não estimado (cortado) | 131 a 580 agente-dias; US$ 1,4 mil a 6,2 mil | 149 a 475 agente-dias; US$ 1,6 mil a 5,0 mil |
| Prazo até o M2.3 [dedução] | não estimado (cortado) | cerca de 1 a 5 meses | cerca de 1 a 4 meses |
| Custo do projeto inteiro (playbook 8.2) | US$ 340 a 1.170 | US$ 3,1 mil a 14,3 mil | US$ 1,9 mil a 6,6 mil |
| Maior risco | Regra 1 e licença; extensão presa ao formato da ROM | Fidelidade (física, colisão, timing) e volume de rotinas | Código derivado da Sega; extensibilidade só depois de muita refatoração |

Como ler:

- **D tem a melhor fidelidade, mas cai na regra 1.** O C legível é derivado do código da Sega.
  Se ele não for para o repositório (ADR-0012, opções 1 e 2), o objetivo 2 desaparece; se for
  (opção 3), viola a regra 1 como está hoje. D só volta à mesa se o Rodolfo abrir essa
  exceção, e mesmo assim fica abaixo do C (77,2 contra 90,8).
- **B é o mais barato porque a engine existe, mas não pode ser usado.** O repositório do A.I.R.
  contém material da Sega e a extensão de fases fica presa ao formato binário da ROM.
- **C custa mais e leva mais tempo até o objetivo 1, mas é o único que entrega os dois objetivos
  sem exceção às regras.** O custo de C é o mais incerto porque depende do número de rotinas do
  jogo, que só será contado na fase 1.

Premissas do custo e do prazo até o M2.3 [dedução, a calibrar com o piloto da fase 1 conforme
`docs/ai/AI_PLAYBOOK.md`, seção 8.3]:

- Componentes que precisam existir no M2.3, com as faixas da tabela 8.2 do playbook: casca web,
  verificação, renderizador, áudio, ferramentas de conteúdo, documentação e um terço da revisão de
  propriedade intelectual. C: 93 a 260 agente-dias. D: 142 a 415 (inclui o tradutor e o analista).
- Parte proporcional às rotinas: a Angel Island e o núcleo compartilhado (física do jogador,
  objetos comuns) usam de 20% a 30% das rotinas [premissa minha]. C: 38 a 320 agente-dias
  (especificação mais implementação). D: 7 a 60 (refatoração).
- Custo por agente-dia de US$ 10,63, na mistura de modelos do playbook (premissa P3, preços de
  lista da [página oficial](https://platform.claude.com/docs/en/about-claude/pricing)).
- Prazo com 4 a 6 agentes em paralelo. Não inclui o tempo do Rodolfo para decidir e testar.

## 4. Por que C atende os dois objetivos

**Objetivo 1 (rodar no Chrome):**

- O Chrome dá o que o C precisa sem exigência especial de servidor: TypeScript puro com Canvas 2D
  ou WebGL2, AudioWorklet, Gamepad API e IndexedDB ou OPFS; threads só se o áudio pedir
  (`docs/research/web-platform.md`, "Implicações por caminho", C).
- O formato dos dados do jogo está documentado: layout, chunks, blocos, colisão, objetos, anéis,
  paletas e arte (`docs/research/sonic3-internals.md`, seções 4 e 5;
  `docs/research/extensibility.md`, seção 1). A ROM do usuário é lida no navegador, como o A.I.R.
  já prova ser possível (`docs/reuse/Eukaryot-sonic3air.md`, seção 4).
- As partes mais difíceis estão mapeadas: timing e ordem de execução, física e colisão com os
  bugs que viraram mecânica, áudio (driver SMPS e síntese FM) e efeitos de vídeo por linha
  (`docs/research/sonic3-internals.md`, linha 65). Cada uma vira item de verificação com replay e
  comparação de RAM contra o emulador de referência (`docs/ai/AI_PLAYBOOK.md`, seções 5.1 a 5.4).

**Objetivo 2 (extensível):**

- Desenhamos o núcleo, os formatos e os registros de fase, personagem e objeto desde o começo; quase
  todas as convenções do original (slots fixos, IDs de 1 byte, tabelas por zona) e boa parte dos
  limites de hardware podem ser relaxados (`docs/research/extensibility.md`, seção 7, tabela
  consolidada).
- As referências de arquitetura existem e foram estudadas: registro de objetos por nome do RSDK,
  conteúdo descoberto por pasta do Open Surge, fases no Tiled do Hatch e mods do A.I.R.
  (`docs/reuse/CANDIDATES.md`, seção 5, tabela requisito por referência).

**Linguagem da engine (ADR-0016, entra no pacote de decisão).** A comunidade costuma recriar
jogos antigos em C ou C++ compilado para WebAssembly, com JavaScript só como cola; reescritas
diretas em JavaScript ou TypeScript são minoria (`docs/benchmark/BENCHMARK.md`, Resumo item 4).
Esses projetos já existiam como programas nativos; a nossa engine nasce só para o navegador
[dedução]. Recomendo **TypeScript puro** para engine, ferramentas, testes e conteúdo:

- Objetivo 1: menores requisitos de plataforma dos três (`docs/research/web-platform.md`,
  "Implicações por caminho", C); a lógica do jogo cabe com folga no quadro, e os pontos caros
  (síntese FM e efeitos por linha) podem ir para um módulo WebAssembly se a medição pedir.
- Objetivo 2: quem cria conteúdo depois usa a mesma linguagem da engine, sem toolchain nativa; os
  motores nativos estudados precisaram de uma linguagem de script própria (lemonscript no A.I.R.,
  SurgeScript no Open Surge) ou de mods compilados como biblioteca nativa (RSDKv5).
- Determinismo: física em ponto fixo de 32 bits (subpixel de 1/256, como no original) através de
  um tipo auxiliar, com regra de linter e teste de hash de estado por replay; em JavaScript isso
  depende de disciplina, porque um `*` ou `/` comum volta para ponto flutuante. Rust é o mais
  seguro nesse critério e fica como opção para módulos medidos.
- Comparação completa (TypeScript, C ou C++ e Rust nos dois objetivos, determinismo e
  produtividade dos agentes) na ADR-0016.

## 5. Riscos principais

| Risco | Efeito | Mitigação | Onde está a evidência |
|-------|--------|-----------|-----------------------|
| Fidelidade não bate (física, colisão, ordem de execução) | Falha em JOG-09 | Harness de replay com comparação de RAM quadro a quadro desde o M1.6; especificação por rotina com arquivo e linha | `docs/ai/AI_PLAYBOOK.md`, seções 5.1 a 5.3 e 5.6 |
| Volume maior que o previsto (rotinas, objetos, eventos) e disassembly pouco rotulada | Custo e prazo acima da faixa | Contar as rotinas no início da fase 1; piloto de 10 a 20 unidades; reavaliar o caminho no M2.2 | `docs/ai/AI_PLAYBOOK.md`, seção 8.3; `docs/ROADMAP.md`, saída da fase 2; 77,4% dos 23.779 rótulos globais de `sonic3k.asm` ainda são genéricos (`docs/research/sonic3-internals.md`, tabela "Rotulagem") |
| IA reproduz código ou dados da Sega de memória, ou translitera a disassembly | Viola REG-01 | Sala limpa (ADR-0010); checagem automática de propriedade intelectual antes de cada commit (REG-01, M1.1) | `docs/ai/AI_PLAYBOOK.md`, seção 6, R1 e R2 |
| Agente trapaceia no teste (edita gabarito, troca hash) | Falso "passou" | Oráculo e gabaritos fora do alcance de escrita; verificação separada de quem implementa | `docs/ai/AI_PLAYBOOK.md`, seção 6, R5 e R6 |
| Áudio FM caro ou imperfeito | Falha em JOG-05 | Decidir a ADR-0014; medir o sintetizador no AudioWorklet na fase 1 | `docs/research/web-platform.md`, seção 5 |
| Takedown | Projeto fora do ar | Nada da Sega no repositório; ROM do usuário; não comercial; uso de IA declarado; só local até a fase 4 (D-P5) | `docs/benchmark/BENCHMARK.md`, Categoria 5; `docs/BRIEF.md:52-60` |

## 6. Decisões para o Rodolfo

Pacote único, junto com as decisões de produto da Gerente de Projeto. Ordem por urgência.

| # | Decisão | Recomendação | Onde |
|---|---------|--------------|------|
| 1 | Caminho técnico: B, C ou D | **C**, do zero, sem fork | ADR-0009, ADR-0015 |
| 1b | Linguagem da engine: TypeScript, C ou C++ para WebAssembly, ou Rust para WebAssembly | **TypeScript puro**, com física em ponto fixo de 32 bits e módulo WebAssembly só se a medição pedir | ADR-0016 |
| 2 | Confirmar que o fork do Sonic 3 A.I.R. fica fora pela regra 1, mesmo sendo o atalho mais curto | Sim, fica fora | ADR-0015 |
| 3 | Como o time lê material derivado da Sega (disassembly, scripts do A.I.R., decompilações) | Só pela web ou API, nunca clonar; sala limpa; endereços e formatos podem ser usados para ler a ROM do usuário | ADR-0010 |
| 4 | O que conta como "emulação": sintetizador de som, renderizador e driver original | Sintetizador e renderizador próprios do motor sim; driver original em Z80 emulado não | ADR-0014 |
| 5 | Aprovar em princípio instalar um emulador só para testes na fase 1 | Sim; lista exata (versão, origem, hash) aprovada no M1.1 | ADR-0011 |
| 6 | Qual ROM você tem: Sonic 3 sozinho (cartucho) ou Sonic 3 & Knuckles combinada (Steam ou coletânea) | Informar região, origem e hash calculado localmente | `docs/PRODUCT.md`, D-P1 e D-P2 |
| 7 | Decisões de produto D-P1 a D-P6 | Ver recomendações da Gerente de Projeto | `docs/PRODUCT.md`, seção 9 |
| 8 | Teto de gasto mensal com API de modelos | Definir antes dos loops autônomos da fase 1 | `docs/ai/AI_PLAYBOOK.md`, seções 8.2 e 10 |
| 9 | Arte e música geradas por IA no conteúdo novo | Pode esperar até o M2.3 | `docs/ai/AI_PLAYBOOK.md`, seção 10 |

## 7. O que acontece depois da decisão

- **Contratações:** nenhuma na fase 0 (ADR-0008). Com C decidido: Engenheiro de Verificacao e
  Engenheiro de Plataforma Web primeiro; Analista de Disassembly depois da ADR-0010;
  Desenvolvedor de Engine quando o harness comparar RAM e houver as primeiras especificações;
  Revisor de Propriedade Intelectual sob demanda (`docs/team/ROSTER.md`, Papéis propostos).
- **Dispensas:** pela regra de dispensar agente ocioso (ADR-0005), Pesquisador de Benchmark e
  Analista de Repositorios Open Source saem quando o Rodolfo decidir, e voltam sob demanda. O
  Pesquisador Tecnico Mega Drive fica até responder as perguntas que destravam a fase 1 (contagem
  de rotinas, hashes de ROM, linhas do quadro PAL) e então sai. A Especialista em IA sai entre
  rodadas.
- **Fase 1:** marcos M1.1 a M1.7 do `docs/ROADMAP.md`, com o esqueleto de extensibilidade (M1.7)
  junto da prova técnica.

## 8. Auditoria de evidência da rodada

Amostragem feita pela Gerente de Engenharia, conferindo se o link sustenta o que foi escrito.

| Entrega | Afirmações conferidas | Resultado |
|---------|-----------------------|-----------|
| Propostas de papéis | EmulatorJS "A web-based frontend for RetroArch", GPL-3.0; core padrão `genesis_plus_gx`; Zelda64Recomp "do not contain game assets" | 3 de 3 sustentadas |
| Pesquisa técnica | Relógio mestre no GPGX `system.h:62-63`; limites de sprites no BlastEm `vdp.h:31-34` (linhas conferidas no arquivo cru); Document-Isolation-Policy no Chrome 137, só desktop; alvos de build do README da skdisasm | 4 de 4 sustentadas |
| Benchmark | Beta web do A.I.R. "all content must fit into memory"; S3K Recomp v0.5.2 de 2026-10-03, licença e status; S2CX "distributed as an emulator + patch"; uso de IA no S3K Recomp | 3 sustentadas; 1 afirmada como fato sem prova direta, corrigida pelo autor para "indício" |
| Playbook de IA | Tabela de preços da Anthropic; "around $13 per developer per active day" na página de custos do Claude Code | 2 de 2 sustentadas |
| Candidatos a fork | README do A.I.R. sobre relicenciar a engine e emular "aspects of Sega Genesis hardware"; cláusula não comercial do Genesis Plus GX; ROMs e executáveis na árvore da skdisasm (conferido pela API) | 3 de 3 sustentadas |

Correções factuais pedidas ao Pesquisador de Benchmark depois da revisão: o db4a versiona a ROM
do Dune (conferido pela API da árvore: `roms/.../Dune - The Battle for Arrakis (E).bin`,
1.048.576 bytes) e o S3K Recomp tirou a dependência AGPL dos binários publicados.

## 9. Entregas da rodada

| Entrega | Autor | Situação |
|---------|-------|----------|
| [benchmark/BENCHMARK.md](benchmark/BENCHMARK.md), [SOURCES.md](benchmark/SOURCES.md) e [anexo de acréscimos](benchmark/projects/tecnico-round1-additions.md) | Pesquisador de Benchmark | Aprovado: 38 projetos, quadro com extensibilidade, top 5, leitura por caminho, lacunas |
| [research/hardware.md](research/hardware.md), [sonic3-internals.md](research/sonic3-internals.md), [web-platform.md](research/web-platform.md), [extensibility.md](research/extensibility.md), [glossary.md](research/glossary.md) | Pesquisador Tecnico Mega Drive | Aprovado: fontes primárias por seção e perguntas em aberto em todos |
| [ai/AI_PLAYBOOK.md](ai/AI_PLAYBOOK.md), [team/ROSTER.md](team/ROSTER.md) e 11 papéis em [team/roles/](team/roles/) | Especialista em IA | Aprovado: playbook cobre B, C e D; cada papel tem gatilho e justifica agente em vez de script |
| [reuse/CANDIDATES.md](reuse/CANDIDATES.md) e 5 dossiês | Analista de Repositorios Open Source | Aprovado: 46 itens, veredito por candidato, recomendação |
| [PRODUCT.md](PRODUCT.md), [ROADMAP.md](ROADMAP.md), [BACKLOG.md](BACKLOG.md), [STATUS.md](STATUS.md) | Gerente de Projeto | Régua usada neste documento; dependências técnicas revisadas pela Gerente de Engenharia |
| [DECISIONS.md](DECISIONS.md) (ADR-0001 a ADR-0016) e este documento | Gerente de Engenharia | Pronto para decisão |

## 10. Perguntas em aberto que não bloqueiam a decisão

- Número de rotinas do Sonic 3 (premissa de custo do C): contar na fase 1 a partir dos rótulos já
  medidos (`docs/research/sonic3-internals.md`, tabela "Rotulagem").
- Benchmark: duas menções antigas ao alvo "oracle" do Sonic3AndKnucklesRecomp (seção do caminho D e
  nota de emuladores) ficaram desatualizadas depois da remoção desses alvos em 2026-07-27; corrigir
  na próxima rodada.
- Hashes das versões da ROM (No-Intro) e qual combinação de ROMs o produto aceita.
- Latência real de áudio do Chrome e custo do sintetizador FM no AudioWorklet: medir na fase 1.
- Conflito entre GPL-3.0 e a licença do Genesis Plus GX no A.I.R. e origem da colisão do Hatch:
  para o Revisor de Propriedade Intelectual, só se algum dia formos ler esse código.
- Páginas da Sonic Retro e da Sega Retro bloquearam leitura automática; algumas citações usam
  cópias do Wayback Machine, marcadas como fonte antiga.

---

## Anexo A: notas por requisito

O = obrigatório (peso 3); D = desejável (peso 1); F = futuro (não pontua). Notas do B seguem a
avaliação do fork "como está" do Analista (`docs/reuse/Eukaryot-sonic3air.md`, seção 6); onde
ele não deu nota, a nota é minha e marcada com asterisco. Notas de C e D são minhas, com a
evidência indicada. Toda nota é [dedução] a partir das fontes citadas.

### Objetivo 1 (JOG)

| Req. | Prio. | B | C | D | Base da nota |
|------|:-----:|:-:|:-:|:-:|--------------|
| JOG-01 ROM local, sem envio | O | 2 | 2 | 2 | B: `FileReader` e IndexedDB no build web (dossiê A.I.R., seção 4). C e D: File API e armazenamento por origem (`web-platform.md`, seção 7) |
| JOG-02 validar versão | O | 1 | 2 | 2 | B só aceita a ROM combinada da Steam (dossiê, seção 5) |
| JOG-04 60 fps | O | 1 | 2 | 2 | B: sem medição publicada. C e D: lógica com folga; pontos caros são FM e efeitos por linha (`web-platform.md`, tabela comparativa) |
| JOG-05 áudio sem estalo | O | 1 | 1 | 1 | C e D: driver de som e síntese FM próprios (`web-platform.md`, C e D) |
| JOG-06 teclado e controle | O | 2* | 2 | 2 | Gamepad API e teclado (`web-platform.md`, seção 6) |
| JOG-07 save | O | 2 | 2 | 2 | Formato do save documentado (`sonic3-internals.md`, seção 8) |
| JOG-08 320 x 224 nítido | O | 2* | 2 | 2 | Canvas ou WebGL com escala inteira (`web-platform.md`, seção 3) |
| JOG-09 paridade quadro a quadro | O | 1 | 1 | 2 | B muda o jogo de propósito. C: fidelidade não vem de graça (`extensibility.md`, seção 7). D: o código é o original traduzido |
| JOG-10 escopo do jogo | O | 2* | 1 | 1 | B: jogo completo. C: cerca de 440 entradas de objetos e quatro rotinas de evento por ato (`extensibility.md`, seção 7). D: efeitos de vídeo por zona na camada reescrita; o precedente só chegou à Angel Island (`BENCHMARK.md`, Resumo item 2) |
| JOG-11 Chrome estável | O | 2* | 2 | 2 | B: beta web exige só WebAssembly (página da beta do Sappharad) |
| JOG-03 lembrar ROM | D | 2* | 2 | 2 | IndexedDB ou OPFS |
| JOG-12 poucos passos, 5 s | D | 1* | 2 | 2 | B: "all content must fit into memory", tempo de carga não medido |
| JOG-13 reconfigurar controles | D | 2* | 2 | 2 | Trabalho previsível |
| JOG-14 exportar save | D | 1* | 2 | 2 | B: não verificado |
| JOG-15 offline | D | 1* | 2 | 2 | B: não verificado. C e D: Cache API ou Service Worker (`web-platform.md`, seção 8) |
| **Nota O1** | | **78,6** | **87,1** | **91,4** | soma ponderada / 70 |

### Objetivo 2 (EXT)

| Req. | Prio. | B | C | D | Base da nota |
|------|:-----:|:-:|:-:|:-:|--------------|
| EXT-01 núcleo separado do conteúdo | O | 1 | 2 | 1 | D exige trocar tabelas por zona por registro (`extensibility.md`, seção 7, D) |
| EXT-02 código legível por módulos | O | 1* | 2 | 1 | B: lemonscript presa a endereços. D: C traduzido precisa de refatoração extensa |
| EXT-03 fase nova como dados | O | 1 | 2 | 1 | B troca só atos existentes (dossiê, seção 6). D: zona nova mexe em mais de 10 lugares sem registro |
| EXT-04 personagem como módulo | O | 1 | 2 | 1 | D: `character_id` e `Player_mode` em 322 linhas (`extensibility.md`, seção 7) |
| EXT-05 mecânica como objeto registrado | O | 1 | 2 | 1 | D: listas fixas de 256 ponteiros |
| EXT-06 guias | O | 2* | 2 | 2 | Trabalho previsível em todos |
| EXT-07 testes protegem o original | O | 2* | 1 | 2 | B e D mantêm a RAM original (comparação direta). C precisa mapear o próprio estado para a RAM original |
| EXT-08 formatos abertos e validados | O | 0 | 2 | 1 | B: fases no formato binário da ROM (dossiê, seção 6) |
| EXT-09 reaproveitar original por referência | D | 2* | 2 | 2 | Catálogo único com o extraído da ROM (`web-platform.md`, C) |
| EXT-10 ciclo rápido de criação | D | 2* | 2 | 1 | B: modo de desenvolvimento e recarga de mods (dossiê, seção 7) |
| EXT-11 pontos de extensão versionados | D | 2* | 2 | 1 | B: `mod.json` com versão mínima (`extensibility.md`, seção 6.2) |
| **Nota O2** | | **61,1** | **94,4** | **63,0** | soma ponderada / 54 |

### Regras transversais (REG, só corte)

| Req. | B | C | D | Base da nota |
|------|:-:|:-:|:-:|--------------|
| REG-01 nada da Sega no repositório | **0** | 2 | **0** | B: música, layouts, arte e scripts derivados no repositório. D: C refatorado é derivado; vira 1 só com exceção do Rodolfo (ADR-0012) |
| REG-02 licença compatível | 1 | 2 | 1 | B: GPL-3.0 com código de licença não comercial. D: licença de código derivado |
| REG-03 nada instalado sem aprovação | 2 | 2 | 2 | Processo |
| REG-04 privacidade | 2 | 2 | 2 | Nada sai do navegador (`web-platform.md`, "Cuidado comum") |
| REG-05 idioma | 2 | 2 | 2 | Processo |
| REG-06 não é emulador | 1 | 2 | 1 | B: som com código de emulador. D: camada de vídeo e som tem de ser reescrita. C: depende da ADR-0014 só para o sintetizador |

Conta: O1 = soma de (peso x nota) dividida por 70 (10 obrigatórios e 5 desejáveis); O2 = dividida
por 54 (8 obrigatórios e 3 desejáveis). B: O1 = (48 + 7) / 70; O2 = (27 + 6) / 54.
C: O1 = (51 + 10) / 70; O2 = (45 + 6) / 54. D: O1 = (54 + 10) / 70; O2 = (30 + 4) / 54.
