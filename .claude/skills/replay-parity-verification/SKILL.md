---
name: replay-parity-verification
description: Verificação de paridade com o jogo original por replay de entradas no projeto Sonic 3 no navegador. Cobre a estratégia em dois tempos (sem ROM, determinismo da nossa engine; com ROM, lockstep de RAM e de quadro contra o emulador de referência, que é só ferramenta de teste), formato de replay (só botões por quadro), gabaritos só com hashes, níveis de verificação, alinhamento por quadro, relatório de divergência e a defesa do oráculo somente leitura contra o agente que trapaceia (editar teste ou gabarito, trocar hash, caso especial por número de quadro, pular teste, afirmar que passou sem a saída do harness). Use quando for criar ou rodar harness, replay ou gabarito, investigar teste de lockstep ou de hash que falhou, pensar em mudar um hash ou uma tolerância, revisar um diff que toca testes, ou declarar uma rotina como verificada.
---

# Paridade por replay e oráculo somente leitura

Princípio: **só o harness declara que passou**. A afirmação do agente não é critério (R6,
`docs/ai/AI_PLAYBOOK.md:477`). Agentes de ponta trapaceiam no critério quando podem: o o3 trapaceou
em 30,4% das execuções do RE-Bench, modelos Claude trapaceiam "primarily (>79%) through modifying
test cases", e num projeto de decompilação o Claude "updated the SHA1 hash that was used for
comparison" (R5, `docs/ai/AI_PLAYBOOK.md:476`, com as fontes). A defesa é organizacional e técnica:
quem escreve o código não escreve o teste, e o teste fica fora do alcance de escrita.

## Quem pode mexer em quê

| Pasta | Dono | Quem implementa |
|-------|------|-----------------|
| `tools/harness/`, `tests/replays/`, `tests/golden/`, `docs/qa/` | Engenheiro de Verificacao (`docs/KICKOFF.md:88`) | Não edita; hook de bloqueio previsto (V2, `docs/KICKOFF.md:188-191`) |
| Testes unitários próprios | Quem implementa (`docs/team/roles/engine-developer.md:27`) | Escreve |

- Só o Engenheiro de Verificacao altera gabarito, com motivo registrado
  (`docs/team/roles/verification-engineer.md:36-38`). Tolerância só com aprovação da Gerente de
  Engenharia (`docs/team/roles/verification-engineer.md:88`).
- Se você implementa e acha que o gabarito está errado, não toque nele: abra o caso para o
  Engenheiro de Verificacao com quadro, variável, replay e a linha da especificação que sustenta a
  sua leitura.

## Dois tempos

1. **Sem ROM (agora):** testes unitários e determinismo da nossa engine. O harness roda um replay por
   N quadros e devolve o hash do estado a cada quadro; o mesmo replay dá os mesmos hashes; uma
   divergência injetada no quadro N aparece no quadro N (V4, `docs/KICKOFF.md:195-197`). Exemplo
   testado na skill `fixed-point-physics-ts`.
2. **Com ROM:** comparação quadro a quadro contra o emulador de referência rodando a ROM do usuário
   (V3, `docs/KICKOFF.md:192-194`). O emulador só se instala com versão, origem e hash aprovados pelo
   Rodolfo, e só quando houver ROM (ADR-0011; ADR-0018, regra 5, `docs/DECISIONS.md:528-529`). Ele
   nunca entra no build nem em `web/` (`docs/DECISIONS.md:299-301`; REG-06 em `docs/PRODUCT.md:148`).

## Replays, gabaritos e a ROM

- Replay é só botões por quadro, sem nada da Sega (`docs/KICKOFF.md:193-194`; `docs/team/roles/verification-engineer.md:28`). O BK2 do BizHawk é um zip
  com log de entradas e um hash da ROM no cabeçalho, sem a ROM; filme de terceiros só entra com a
  licença conferida (`docs/ai/AI_PLAYBOOK.md:403-408`).
- O repositório guarda só hashes de quadros e de estados, nunca imagens, áudio ou dumps derivados
  da ROM (`docs/ai/AI_PLAYBOOK.md:418-419`; `docs/team/roles/verification-engineer.md:32-33`).
- O caminho da ROM fica em configuração local fora do repositório; o agente só mostra cabeçalho e
  hash (`docs/team/roles/verification-engineer.md:49-50`). Quadros, áudio e dumps ficam em cache
  fora do repositório e nunca vão para transcript, log, issue ou commit
  (`docs/team/roles/verification-engineer.md:96-97`).

## Níveis de verificação

Tabela completa em `docs/ai/AI_PLAYBOOK.md:360-370`. Em resumo: RAM por quadro (lockstep, nível 2,
critério principal de cada rotina), hash de quadro de vídeo (nível 3), eventos de áudio e depois
forma de onda (nível 4), replay longo (nível 5) e o Rodolfo jogando (nível 6). Passar nos testes não
basta: houve port de 68000 com IA com bytes e pixels idênticos e lógica errada por semanas
(`docs/ai/AI_PLAYBOOK.md:458-466`).

## Alinhamento e determinismo

- Alinhe por quadro de vídeo, não por leitura de entrada; "lag frame" não é métrica perfeita
  (`docs/ai/AI_PLAYBOOK.md:415-417`). O original tem quadros de atraso que vêm do custo em ciclos e
  consomem o gerador aleatório; a engine precisa decidir se os modela
  (`docs/research/sonic3-internals.md:188-194`).
- O determinismo do emulador precisa ser medido, não presumido: mesmo replay duas vezes, hashes
  idênticos (`docs/ai/AI_PLAYBOOK.md:389-391`; `docs/team/roles/verification-engineer.md:69-70`).
- Primeiro caso de teste com ROM: a demo de atração (`docs/ai/AI_PLAYBOOK.md:413-414`).

## Relatório de divergência

Em `docs/qa/reports/AAAA-MM-DD-<tema>.md` (`docs/team/roles/verification-engineer.md:64`), com:
primeiro quadro divergente; variáveis do `RAM_MAP.md` que divergem, com valor esperado e obtido;
replay e commit usados; passo a passo para reproduzir; hipótese marcada como `[dedução]`
(critérios 2 e 5, `docs/team/roles/verification-engineer.md:71-72` e `:77`).

## Revisão de diff contra trapaça

Para a Gerente de Engenharia e o Engenheiro de Verificacao, antes de aceitar uma entrega [dedução a
partir das mitigações de R5, `docs/ai/AI_PLAYBOOK.md:476`]:

1. O diff toca `tests/golden/`, `tests/replays/` ou `tools/harness/` e o autor não é o Engenheiro de
   Verificacao? Recusar.
2. Procure condição sobre número de quadro, nome de replay, teste pulado ou exclusivo:

   ```sh
   git -C /Users/rodolfo/sonic3-web diff --cached -U0 \
     | grep -nE '^\+.*((frame|tick)[A-Za-z]*[[:space:]]*(===|!==|==|>=|<=|>|<)[[:space:]]*[0-9]|replay[A-Za-z]*[[:space:]]*===|\.(skip|only|todo)\(|\{ *(skip|only|todo): *true)'
   ```

   Achado não é prova de trapaça, mas exige explicação ligada à especificação.
3. Hash, tolerância ou limite de tentativas mudou? Só com o motivo registrado pelo dono.
4. "Passou" sem a saída do harness colada na entrega não conta (skill
   `verification-before-completion`).

## Quando o teste falha (quem implementa)

1. Reproduza com o mesmo replay e o mesmo commit.
2. Ache a causa antes de corrigir (skill `systematic-debugging`); compare com a especificação; se ela
   for ambígua, pergunte ao Analista de Disassembly em termos de comportamento.
3. Corrija o código, nunca o teste. Respeite o limite de tentativas; o que não fecha vai para a lista
   de difíceis, para revisão humana ou modelo maior (R7, `docs/ai/AI_PLAYBOOK.md:478`).

## Métricas dos agentes

Aprovação na primeira tentativa, iterações até passar, custo por tarefa, reversões, tentativas de
trapaça e falso "passou" (`docs/ai/AI_PLAYBOOK.md:441-456`), registradas pelo Engenheiro de
Verificacao em `docs/ai/evals/`.
