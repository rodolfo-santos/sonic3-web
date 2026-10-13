# Status

Dono: Gerente de Projeto. Atualizado a cada rodada.

## Situação em 2026-10-12 (fim da Rodada 1, início da fase 1)

**Resumo:** a Rodada 1 terminou e foi commitada pela Gerente de Engenharia (commits `e223d1b`
e `1d81c84`, `git log`). O Rodolfo decidiu o pacote (`docs/BRIEF.md:50-67`): **caminho C**,
reimplementação própria, do zero, sem fork, em **TypeScript**. **O principal bloqueio é que
ele ainda não tem cópia da ROM** (`docs/BRIEF.md:62`). A fase 1 começa pelo que anda sem ROM;
o aceite final dos marcos que dependem dela espera a cópia.

### Bloqueio principal: falta de ROM

- **O quê:** o Rodolfo indicou a ROM combinada Sonic 3 & Knuckles, mas ainda não tem cópia.
  O time não baixa ROM (`docs/BRIEF.md:84`, `:98`).
- **Ação de desbloqueio (do Rodolfo):** obter uma cópia legal da ROM combinada. A Rodada 2
  entrega a ele a pesquisa de como fazer isso no Brasil, só com fontes oficiais e sem nenhum
  site de download de ROM, e em que forma a cópia vem (imagem única de 4 MB ou dois arquivos de
  cartucho) (B-00 e B-34 no `docs/BACKLOG.md`).
- **O que anda sem ROM** (classificação alinhada com a Gerente de Engenharia em 2026-10-12,
  detalhe no `docs/ROADMAP.md`, fase 1):

| Marco | Sem ROM | Em uma frase |
|-------|---------|--------------|
| M1.1 Ferramentas aprovadas | sim | Lista sai agora; instalar o emulador de testes só faz sentido com ROM |
| M1.2 ROM carregada e validada | parcial | Fluxo, recusa e "nada na rede" com arquivos sintéticos; aceitar a ROM real espera a cópia |
| M1.3 Primeira imagem | parcial | Renderizador e leitores de formato com dados sintéticos; desenhar a fase original espera a cópia |
| M1.4 Entrada e áudio | parcial | Teclado e cadeia de áudio com sinal sintético; sintetizador FM sem dono na Rodada 2 |
| M1.5 60 fps | parcial | Medição provisória com cena sintética no Mac de referência |
| M1.6 Harness mínimo | parcial | Replay, determinismo e mapa de RAM sem ROM; comparar com o original espera a cópia |
| M1.7 Esqueleto de extensibilidade | sim | Núcleo separado de conteúdo, com conteúdo próprio |
| M2.1, M2.2 | não | Precisam do conteúdo original |
| M2.3 Kit de extensão | parcial | Só esquemas, validador e estrutura de pastas antes da engine |

### Próximos passos (Rodada 2)

1. Feito: decisões do Rodolfo registradas nas ADRs, inclusive o clone parcial na ADR-0010, e
   novas ADR-0017 (teto de 6 agentes) e ADR-0018 (fase 1 sem ROM) (`docs/DECISIONS.md:15-32`).
   O plano da Rodada 2 (`docs/KICKOFF.md`, ondas de contratação na seção 3) aguarda o OK do
   maestro.
2. Gerente de Engenharia monta a lista de ferramentas para aprovação do Rodolfo: pacotes npm do
   projeto e emulador de testes com versão, origem e hash (B-10).
3. Contratações, dentro do teto de 6 agentes em paralelo (`docs/BRIEF.md:60`): Engenheiro de
   Plataforma Web, Analista de Disassembly, Engenheiro de Verificacao e, depois, Desenvolvedor
   de Engine (B-12 a B-14).
4. Pesquisa de como obter a ROM legalmente no Brasil e em que forma ela vem (B-34).
5. Trabalho sem ROM: esqueleto de extensibilidade (B-21), esquemas de conteúdo (B-24),
   especificações a partir da disassembly (B-37) e piloto de física de 10 a 20 unidades (B-38).

## Decisões do Rodolfo (2026-10-12)

| Tema | Decisão | Fonte |
|------|---------|-------|
| Caminho e fork | C, do zero, sem fork | `docs/BRIEF.md:54`, `:56` |
| Linguagem | TypeScript puro; física em ponto fixo; WebAssembly só se a medição pedir | `docs/BRIEF.md:55` |
| Disassembly | Clone local para leitura, com sala limpa; regra de clone parcial na ADR-0010 | `docs/BRIEF.md:57`, `:93-98` |
| Emulação proibida | Só rodar o driver de som original emulado | `docs/BRIEF.md:58` |
| Emulador para testes | Sim, com versão, origem e hash aprovados antes de instalar | `docs/BRIEF.md:59` |
| Paralelismo | Até 6 agentes em paralelo, sem contar o maestro | `docs/BRIEF.md:60` |
| D-P1 a D-P6 | Sonic 3 primeiro; ROM combinada (sem cópia ainda); Mac com Chrome e teclado; Angel Island ato 1 no M2.1; só local até a fase 4; arquivos de texto com guia | `docs/BRIEF.md:61-66` |

## Pendências do Rodolfo

| Pendência | Quando | Onde |
|-----------|--------|------|
| **Obter uma cópia legal da ROM combinada** | assim que possível; destrava M1.2 a M1.6 (aceite final), M2.1 e M2.2 | B-00 |
| Aprovar a lista de ferramentas (pacotes npm, emulador de testes) | início da fase 1 (M1.1) | B-10 |
| Arte e música geradas por IA no conteúdo novo | até o M2.3 (`docs/BRIEF.md:67`) | B-39 |
| Confirmar que o teto de gasto com API (item 8 do pacote, `docs/CONSOLIDATED.md`, seção 6) não se aplica, já que os agentes usam a assinatura Claude Team (`docs/BRIEF.md:60`) [dedução da Gerente de Projeto: o item 8 não aparece nas decisões] | antes dos loops autônomos da fase 1 | este arquivo |

## Riscos

Escala: probabilidade e impacto em baixo, médio ou alto. Classificação da Gerente de Projeto
[dedução], com a evidência que a sustenta.

| Id | Risco | Prob. | Impacto | Mitigação | Dono | Evidência |
|----|-------|-------|---------|-----------|------|-----------|
| R-12 | **Sem ROM, a fase 1 não fecha e as fases 2 e 3 não começam** | alto (já acontece) | alto | Trilha sem ROM (tabela acima); pesquisa de como obter a cópia legalmente (B-34) | Rodolfo (ação); Gerente de Projeto (acompanhamento) | `docs/BRIEF.md:62` |
| R-13 | Clone completo da disassembly traria arquivos com o tamanho das ROMs e executáveis | médio | alto | Clone parcial sem blobs, só `*.asm` e documentação, num commit fixo (ADR-0010) | Gerente de Engenharia | `Split/s3.bin` e `Split/sk.bin` com 2.097.152 bytes cada e 6 `.exe` na árvore da skdisasm (`gh api repos/sonicretro/skdisasm/git/trees/HEAD?recursive=1`, acesso 2026-10-12) |
| R-14 | Código feito antes da paridade precisa ser refeito quando a ROM chegar | médio | médio | Piloto de física limitado a 10 a 20 unidades; exemplos do kit só depois da engine | Gerente de Engenharia | `docs/ai/AI_PLAYBOOK.md`, seção 8.3; `docs/ROADMAP.md`, princípio 4 |
| R-15 | Sintetizador FM sem dono na Rodada 2 atrasa o áudio original | médio | médio | Entra quando abrir vaga no teto de 6 agentes; cadeia de áudio já tem dono | Gerente de Engenharia | Teto em `docs/BRIEF.md:60` |
| R-01 | Pedido de remoção (takedown) ou problema jurídico, maior por depender da disassembly | médio | alto | REG-01, ROM sempre do usuário, sala limpa e clone parcial (ADR-0010), só local até a fase 4 (D-P5) | Gerente de Engenharia | Takedowns de 2026 em `docs/BRIEF.md:88-92` |
| R-02 | Licença de código de terceiros contamina o projeto | baixo | médio | Código próprio do zero (ADR-0015); regras de estudo sem copiar código; inventário de licenças desde a fase 1 | Gerente de Engenharia | `docs/reuse/CANDIDATES.md`, seção 5 |
| R-04 | Extensibilidade fica para depois sob pressão de "fazer rodar" | médio | alto | M1.7 e esquemas (B-24) andam já, sem ROM; M2.3 com critério de saída | Gerente de Projeto | Objetivos de mesmo peso (`docs/BRIEF.md:12-13`) |
| R-05 | Escopo grande no caminho C: ninguém recriou o Sonic 3 em TypeScript; física idêntica, volume de objetos e áudio FM são os pontos difíceis | alto | alto | Primeira entrega pequena (M2.1); verificação quadro a quadro; reavaliação ao fim da fase 2 | Gerente de Engenharia (execução), Gerente de Projeto (escopo) | `docs/CONSOLIDATED.md:16-24` |
| R-06 | Agentes de IA "passam" nos testes alterando os testes ou o ambiente | médio | alto | Papel de verificação separado, testes protegidos contra edição | Gerente de Engenharia | `docs/team/roles/verification-engineer.md:105`; `docs/ai/AI_PLAYBOOK.md`, seção 6 |
| R-07 | Testes de paridade precisam da ROM local, então não rodam em integração contínua pública | alto | médio | EXT-07 separa a parte que roda sem ROM | Gerente de Engenharia | ADR-0001 |
| R-09 | Documentos desalinhados depois de mudanças (o BRIEF já foi renumerado duas vezes nesta rodada) | médio | baixo | Cada dono reconfere citações de linha ao mudar um documento citado | Gerente de Projeto | Citações do BRIEF remapeadas em 2026-10-12 neste arquivo, no PRODUCT, no ROADMAP e no BACKLOG |
| R-11 | A forma da cópia que o Rodolfo conseguir (imagem única ou dois arquivos) não bater com a que o carregador espera | médio | médio | Carregador aceita as duas formas; pesquisa na Rodada 2 (B-34) | Gerente de Projeto | [oxygenproject.json:8-9](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/oxygenproject.json#L8-L9) e [sonic3air.org](https://sonic3air.org/) (acesso 2026-10-12) |

Riscos encerrados nesta atualização: R-03 (caminho D virar emulador: D não foi escolhido),
R-08 (custo com API: os agentes usam a assinatura Claude Team, `docs/BRIEF.md:60`, a confirmar)
e R-10 (gargalo de decisão: o pacote foi decidido).

## Histórico de rodadas

| Data | Rodada | Resumo |
|------|--------|--------|
| 2026-10-12 | 1 | Discovery concluído e commitado; caminho A descartado; Rodolfo escolheu C, do zero, em TypeScript; falta de ROM é o bloqueio principal |
