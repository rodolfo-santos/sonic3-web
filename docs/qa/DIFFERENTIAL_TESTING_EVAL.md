# Avaliação técnica: teste diferencial por rotina com núcleo 68000 (V6 / ADR-0023)

| Campo | Valor |
|-------|-------|
| Dono | Engenheiro de Verificacao (`docs/KICKOFF.md:88`, `:376-379`) |
| Tarefa | V6 / ADR-0023 (`docs/DECISIONS.md:643-658`, `docs/KICKOFF.md:376-379`) |
| Data | 2026-10-19 |
| Status | Avaliação técnica concluída; nada instalado (ADR-0003, ADR-0023) |
| Decisões de base | ADR-0010 (sala limpa), ADR-0018 (espera a ROM), ADR-0020 (container Docker), ADR-0023 (avaliação do teste diferencial) |

---

## 1. Contexto e Motivação

O projeto REA ([morluto/rea](https://github.com/morluto/rea)) foi examinado na ADR-0023. O pacote REA em si
não foi instalado porque depende de ferramentas nativas de análise de executáveis x86/ARM (Hopper, Ghidra,
IDA), não modela o 68000 e requer alteração global de configurações de ferramentas de IA (`docs/BRIEF.md:80`).
Contudo, o método demonstrado no showcase do DX-Ball é de alto valor para o projeto: **teste diferencial
de funções isoladas**, executando a rotina original do binário e comparando o efeito na memória com o da
reimplementação moderna (`docs/ai/AI_PLAYBOOK.md:365`, nível 1).

A tarefa V6 avalia a viabilidade, os candidatos de núcleo, a metodologia de sala limpa, a alimentação
de estado via `docs/specs/RAM_MAP.md` e o custo-benefício de usar um núcleo 68000 isolado exclusivamente
como ferramenta de teste. Conforme a ADR-0023, **nenhum software é instalado nesta avaliação**.

---

## 2. Candidatos a núcleo 68000 (ferramenta de teste)

Para isolar uma rotina e executá-la com entradas sintéticas geradas, é necessário um interpretador ou
emulador do processador Motorola 68000 que possa ser instanciado em memória, carregado com a ROM do
usuário e uma RAM limpa, e pausado ao final da rotina (`rts`).

| Candidato | Versão / Commit | Hash SHA-256 (código) | Licença | Avaliação técnica |
|-----------|-----------------|-----------------------|---------|-------------------|
| **Musashi** | commit `313ebf1bd9f4d0d93341eb5ce21fd8a119e9dbdd` (v4.10) | `8bed9e28e7e5377256d41aff80a99c9e917a24e7392d9219e1c45c40ad4000e5` | Permissiva (estilo MIT) | Escrito em ANSI C89 puro por Karl Stenerud. Maduríssimo (núcleo 68k do MAME por décadas). Extremamente leve, determinístico e de compilação instantânea. Usa variáveis globais para o contexto da CPU, o que exige um mutex simples se paralelizado. |
| **Moira** | `v3.0` (commit `ce28239b0507ebfe1bf2ad2b9c9252dc2f2cc031`) | `b80bd129a747fc693430351125acb66ef8f958510803d8a81e75b382e7ecf6f0` | MIT (core) | Escrito em C++ moderno por Dirk W. Hoffmann. Orientado a objetos (múltiplas instâncias simultâneas sem estado global), fidelidade estrita de ciclo e documentação exemplar. Validado contra mais de 1 milhão de vetores da suíte SingleStepTests. Base de testes de 240 MB. |
| **clown68000** | commit `bb198386ae3ee0cd6d246ff917f9941b02b5be6a` | `745d3f239e687a6aefa209f8004814e7bddcc18bf06a09c236129d7f861a74cf` | GNU AGPLv3+ | Interpretador em C usado como oráculo nos recompiladores S3K Recomp e Sonic 2 Recomp do mstan. Preciso, mas a licença AGPL impõe restrições severas de copyleft, sendo desnecessária dado que Musashi e Moira possuem licenças MIT permissivas. |

**Recomendação de núcleo:** **Musashi** para um runner C simples e direto dentro de um container Docker,
ou **Moira** para integração limpa orientada a objetos em C++.

---

## 3. Montagem do estado de entrada via RAM_MAP.md

Para executar uma sub-rotina do Sonic 3 (por exemplo, `Player_SlopeResist` em `sonic3k.asm:23861` ou
`Sonic_Jump` em `:23323`), o harness isolado monta um mapa de memória de 24 bits:

1. **Espaço de endereçamento:**
   - `$000000 - $3FFFFF` (4 MiB): ROM combinada S3&K montada somente leitura a partir do arquivo do
     próprio usuário (ADR-0020, regra 4).
   - `$FF0000 - $FFFFFF` (64 KiB): RAM de trabalho com acesso de leitura e escrita.
2. **Pilha e interceptação de retorno:**
   - O registrador de ponteiro de pilha (`A7` / `SP`) é inicializado no topo da RAM (`$FFFF00`).
   - Um endereço sentinela de retorno (ex.: `$FFFFFE`) é empilhado na posição inicial. Na memória
     em `$FFFFFE`, grava-se a instrução `$4AFC` (`ILLEGAL`), que dispara uma interrupção no núcleo.
   - Quando a rotina atinge o `rts` final, o processador desempilha o endereço sentinela e o harness
     detecta a conclusão da rotina sem necessidade de breakpoints intrusivos [dedução].
3. **Inicialização dos registradores:**
   - Registradores de endereço (`A0-A6`) e de dados (`D0-D7`) são preparados de acordo com a
     especificação da rotina. Em rotinas de física de personagem, o contrato padrão do jogo estabelece
     que `A0` aponta para o endereço base do objeto (`$FFB000` para o jogador 1).
4. **Alimentação dos campos da RAM (`docs/specs/RAM_MAP.md`):**
   - Os campos definidos na especificação da rotina têm seus bytes escritos em big-endian na memória
     de 64 KiB antes do disparo, sorteando valores determinísticos dentro dos intervalos válidos
     (`faixa` do `RAM_MAP.md`):
     - Posições X e Y em 16.16 (`$FFB010`, `$FFB014`);
     - Velocidades em 8.8 (`$FFB018`, `$FFB01A`, `$FFB01C`);
     - Ângulo e status (`$FFB026`, `$FFB02A`);
     - Parâmetros em RAM (`$FFF760`, `$FFF762`, `$FFF764`).
5. **Comparação de resultados:**
   - O núcleo executa a instrução até o sentinela (ou limite de segurança de N ciclos para proteção
     contra laços infinitos).
   - A mesma entrada em memória e registradores é fornecida à função TypeScript em desenvolvimento
     (`src/core/`).
   - O harness confere byte a byte os campos de saída da RAM e registradores alterados, reportando
     qualquer divergência de subpixel ou flag.

---

## 4. Preservação da Sala Limpa (ADR-0010)

O teste diferencial por rotina deve preservar integralmente as regras inegociáveis de sala limpa:

1. **Quem implementa não lê o assembly nem o clone:** O Engenheiro de Verificacao e o Desenvolvedor
   de Engine **não** leem o código da rotina na disassembly nem em `.scratch/clones/`.
2. **Contrato derivado estritamente das especificações:** O teste diferencial utiliza unicamente:
   - O **endereço de entrada da rotina** (fornecido pelo Analista de Disassembly na especificação
     aprovada em `docs/specs/`);
   - Os **campos de entrada e saída da RAM** definidos em `docs/specs/RAM_MAP.md`;
   - O arquivo binário da ROM do usuário montado apenas para execução dentro do container.
3. **Nenhum trecho de código 68000 no repositório:** Os arquivos de teste do repositório nunca
   contêm instruções de assembly 68000, tabelas de opcodes ou hex dumps (o que violaria as regras do
   `tools/ip-check/`). A execução do oráculo 68000 reside em um executável isolado de teste.

---

## 5. Estimativa de Custo e Viabilidade

### 5.1 Complexidade técnica

- **Rotinas puras de cálculo e física:** Rotinas como `Player_SlopeResist` (cálculo trigonométrico de
  rampa), desaceleração e atualização de velocidade rolando são funções aritméticas quase isoladas.
  São ideais para teste diferencial, com implementação direta e alto retorno.
- **Rotinas com dependências externas:** Rotinas que dependem de colisão com o cenário (`LoadSolids`,
  leitores de blocos e chunks em ROM) ou que disparam efeitos sonoros exigem simulação ou mocks de
  estruturas adicionais na RAM e na ROM. O esforço para isolar essas rotinas aumenta exponencialmente.

### 5.2 Comparativo com o Oráculo de Replay (Nível 2)

| Critério | Teste diferencial por rotina (Nível 1) | Replay lockstep contra emulador (Nível 2) |
|----------|-----------------------------------------|------------------------------------------|
| **Escopo testado** | Uma única rotina isolada | Todo o passo do quadro em conjunto |
| **Isolamento de falhas** | Localiza a instrução/variável exata na hora | Localiza o quadro e a variável de RAM divergente |
| **Esforço de preparação** | Alto (requer montar contexto de RAM por rotina) | Baixo (roda o jogo com a gravação de botões) |
| **Fidelidade sistêmica** | Pode divergir se o mock de entrada for incompleto | 100% fiel à execução real do console |
| **Dependência de ROM** | Exige ROM real do usuário | Exige ROM real do usuário |

### 5.3 Conclusão e Recomendação

1. **Viabilidade:** O teste diferencial de nível 1 é viável e muito eficaz com o núcleo **Musashi**
   (ou **Moira**), ambos com licença MIT permissiva.
2. **Prioridade:** O oráculo principal do projeto deve continuar sendo a **verificação por replay
   determinístico em lockstep de RAM contra o emulador completo (BlastEm / Genesis Plus GX)**
   (`docs/ai/AI_PLAYBOOK.md:366`, nível 2). O replay testa o comportamento integrado real com custo de
   manutenção muito menor.
3. **Papel recomendado para o Nível 1:** O teste diferencial por rotina deve ser tratado como uma
   **ferramenta cirúrgica de apoio** para a fase E1 (piloto de física do jogador), ativada apenas se
   uma rotina de física apresentar discrepâncias sutis de ponto fixo 8.8 que sejam difíceis de isolar
   apenas pela observação dos quadros. Não há necessidade de construir essa infraestrutura antes de
   a ROM do usuário estar disponível e os primeiros casos de física serem implementados.
