---
name: game-quality-gates
description: Critérios rigorosos de qualidade, Definition of Done (DoD) de 4 níveis e políticas de tolerância zero a defeitos e afirmações sem teste para o projeto Sonic 3 no navegador. Use sempre que for planejar, implementar, revisar ou aprovar uma funcionalidade, correção de bug ou melhoria no motor, casca web ou harness de testes.
---

# Game Quality Gates & Definition of Done (DoD)

Este documento define os padrões inegociáveis de engenharia de software para garantir que nenhuma entrega entre no repositório com defeitos sutis, regressões físicas ou validações incompletas ("vibe-coding").

---

## 1. O Princípio de Evidência Antes da Afirmação

Nenhum agente pode afirmar que uma funcionalidade "está funcionando", "foi corrigida" ou "passou" sem fornecer o **log de execução real** gerado pelo container Docker.
- Proibido declarar conclusão baseado em inspeção visual mental.
- Proibido assumir que a física está correta apenas porque um teste com mock sintético passou.
- Toda correção de bug deve vir acompanhada do teste de regressão que antes falhava e agora passa.

---

## 2. A Pirâmide de Testes do Motor de Jogo

Para jogos com física de ponto fixo e determinismo estrito, a pirâmide de testes deve cobrir 4 camadas:

```
                  ┌──────────────────────┐
                  │ 4. Browser E2E (UI)  │  Playwright no Chromium real (60 fps, HUD, input)
               ┌──┴──────────────────────┴──┐
               │ 3. Simulação Real de Fase   │  500+ quadros na geometria descompactada da ROM
            ┌──┴─────────────────────────────┴──┐
            │ 2. Testes de Invariantes Físicos   │  Property-based / Anti-tunneling / Ejeção
         ┌──┴────────────────────────────────────┴──┐
         │ 1. Testes Unitários de Sub-rotinas (Spec) │  Vetores sintéticos isolados (CAM-x, PL-COL-x)
         └──────────────────────────────────────────┘
```

1. **Camada 1 (Unitária):** Testa cada sub-rotina isolada contra a especificação matemática (`CAM-1`, `PL-COL-1`).
2. **Camada 2 (Invariantes Físicos):** Testa leis da física que nunca podem ser violadas sob nenhuma condição (anti-tunneling, conservação de inércia, continuidade de câmera).
3. **Camada 3 (Simulação Real):** Carrega a fase real (`loadAngelIslandAct1`), roda centenas de quadros com entradas do controle e assegura integridade total das coordenadas do jogador.
4. **Camada 4 (E2E Browser):** Playwright executando o canvas real a 59.92 Hz no Chromium com captura de teclado, sem perdas de frame e com prevenção de scroll.

---

## 3. Definition of Done (DoD) de 4 Níveis

Antes de qualquer branch ou entrega ser mesclada no `main`, a Gerente de Engenharia e os implementadores devem validar:

### Nível 1: Portão de Especificação (Spec Gate)
- A sub-rotina possui especificação formal em `docs/specs/` citando arquivo e linha da disassembly skdisasm@73de97c.
- O validador `sh .agents/skills/clean-room-spec/scripts/check-spec.sh` retorna código 0 (zero violações de propriedade intelectual e termos de assembly).
- Todas as variáveis citadas constam em `docs/specs/RAM_MAP.md`.

### Nível 2: Portão de Invariantes e Regressão (Invariant Gate)
- O código em `src/core/` possui testes cobrindo limites extremos (velocidades 0, 1, 4, 8, 12 px/quadro).
- Invariantes anti-tunneling verificados (Sonic nunca atravessa blocos sólidos de 16x16).
- Zero alocação de objetos/arrays dentro das funções do laço de quadro.

### Nível 3: Portão de Integração com Fase Real (Level Gate)
- Teste headless de pelo menos 120 a 500 quadros usando a fase real descompactada.
- O jogador mantém contato contínuo com o solo nas colinas e para nas paredes sólidas sem transpor obstáculos.

### Nível 4: Portão de Plataforma Web (Browser Gate)
- O comando `docker compose run --rm check` aprova as 12 etapas (tipos, linter, dependências, licenças, IP e testes).
- O comando `docker compose run --rm browser-check` aprova todos os testes no Chromium.
- A página responde no navegador sem erros no console, sem warnings de CSP e com controle total por teclado.
