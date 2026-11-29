---
name: sonic3-port-state
description: Memória operacional entre sessões e mapa completo do jogo para o projeto Sonic 3 no navegador (/Users/rodolfo/sonic3-web). Mantém docs/STATE.md (estado atual, comandos canônicos no Docker, strikes, padrões aprendidos, becos sem saída) e docs/DESIGN_MAP.md (telas, personagens, zonas, chefes e sistemas até concluir o jogo). Use no início e no fechamento de qualquer tarefa de port, retomada após reinício/compactação, ou ao mudar de marco/zona.
---

# Memória de Sessão e Mapa Completo do Sonic 3 Web

Metodologia adaptada de memória persistente de port (`STATE.md` + `design.md` de `Jakeschincariol/console-skill` e checklist de produção de `Donchitos/Claude-Code-Game-Studios`) para as regras e ADRs do `sonic3-web`.

## 1. Sequência obrigatória de abertura (antes de editar ou delegar)

1. **Leia `docs/STATE.md` por inteiro.** Nunca reconstrua comandos de checagem, baseline ou regras de memória.
2. **Leia a seção relevante de `docs/DESIGN_MAP.md`** para situar em qual tela, personagem, zona/ato ou subsistema a tarefa entra.
3. **Confira o estado vivo do repositório:** `git status --short` e `git log -n 5 --oneline`.
4. **Confira o time (se houver delegação):** `maestri list` e `docs/team/ROSTER.md`.
5. **Verifique "Circuit Breaker" e "Becos Sem Saída" em `docs/STATE.md`:** se o bug ou subsistema já tem histórico ali, leia antes de tentar qualquer mudança.

## 2. Regras de manutenção do `docs/STATE.md`

Mantenha `docs/STATE.md` **enxuto, factual e atualizado** (não é diário detalhado; detalhes históricos ficam em `docs/STATUS.md` e `git log`):

- **Comandos canônicos:** mantenha os comandos exatos no container (`sh tools/check/check.sh`, `docker compose run --rm check`, `docker compose run --rm browser-check`, validador de spec).
- **Fila imediata:** liste no máximo 3 a 5 próximos itens priorizados (ex.: Tails, Minichefe Fire Breath da AIZ1, SFX dedicado `0x9F`, AIZ2).
- **Regressões ativas:** liste os cenários/suítes que **já passaram** e precisam continuar passando após cada mudança.
- **Circuit Breaker (Strikes):** 1 linha por problema em aberto, seguindo `sonic3-port-loop`.
- **Padrões Aprendidos:** registre **padrões reutilizáveis**, nunca eventos soltos — sempre no formato `X causa Y -> corrija com Z`.
- **Becos Sem Saída:** registre abordagens já tentadas que falharam e por quê, para nenhuma sessão futura repetir o erro.
- **Registro de Sessões:** adicione 1 linha curta por sessão concluída (`AAAA-MM-DD | commit/estado | o que mudou | verificação`).

## 3. Regras de manutenção do `docs/DESIGN_MAP.md`

`docs/DESIGN_MAP.md` é o mapa vivo do jogo inteiro até a conclusão de todos os objetivos (Sonic 3 & Knuckles completo + extensibilidade). Use sempre rótulos de evidência objetivos:

| Rótulo | Significado |
|--------|-------------|
| `VISTO` | Implementado, testado e observado no repositório (Node e/ou Chromium com saída verificada) |
| `PARCIAL` | Parte implementada; pendências listadas na coluna de observação |
| `SPEC` | Especificação clean-room pronta em `docs/specs/`, implementação ainda pendente |
| `PENDENTE` | Ainda não especificado nem implementado |
| `DITO` | Requisito pedido pelo Rodolfo ou descrito de memória sem spec/evidência ainda |

**Limites de IP e sala limpa (ADR-0001 / ADR-0010):**
- `docs/DESIGN_MAP.md` descreve o jogo e os arquivos do **nosso** projeto com palavras próprias.
- **Nunca** copie código 68000, comentários da Sega, tabelas numéricas da ROM ou trechos da disassembly para `docs/STATE.md` ou `docs/DESIGN_MAP.md`.

## 4. Sequência de fechamento (ao concluir uma etapa ou antes de parar)

1. Atualize **Padrões Aprendidos**, **Becos Sem Saída** e **Circuit Breaker** em `docs/STATE.md` com o que foi provado nesta sessão.
2. Atualize o status em `docs/DESIGN_MAP.md` somente se houver evidência de teste/execução (ou nova spec validada).
3. Adicione a linha de sessão em `docs/STATE.md` com resultado real da verificação (`check.sh` ou status exato).
4. Releia `docs/STATE.md` para conferir coerência com `git status --short`.
5. Lembre que **commit e push seguem a ADR-0022** (Gerente de Engenharia ou autorização explícita do Rodolfo).
