---
name: automated-gameplay-testing
description: Automação de testes de gameplay no navegador (Playwright E2E), verificando simulação contínua, resposta a controles por teclado, ausência de clipping de cenário, fluidez de 60 fps e telemetria in-game no projeto Sonic 3 no navegador. Use para criar, rodar ou depurar testes de aceitação visual e de jogabilidade na casca web.
---

# Automated Gameplay Testing (Playwright E2E)

Este documento especifica a estratégia de testes automatizados ponta-a-ponta (E2E) onde o Playwright atua como um jogador sintético no Chromium real, interagindo diretamente com o canvas web e os controles de jogo para assegurar estabilidade visual e física.

---

## 1. Princípios de Testes de Jogabilidade Automatizados

Diferente de testes estáticos que apenas verificam se a página subiu, os testes de gameplay simulam **sessões reais de jogo**:
- O Playwright abre a página `http://127.0.0.1:8080`.
- O jogo é iniciado (via botão `#start-game`).
- Sequências de teclas (`ArrowRight`, `Space`, `ArrowDown`, etc.) são injetadas no canvas.
- A cada ciclo de quadros, a telemetria do jogo (`#game-hud` ou `window.coreState`) é consultada para auditar as invariantes físicas.

---

## 2. Padrões de Cenários de Teste

### Cenário 1: Impacto Frontal com Parede e Bloqueio de Velocidade
- **Ação:** Manter `ArrowRight` pressionado por 180 quadros (~3 segundos) em direção a uma parede sólida de AIZ1.
- **Validações:**
  1. A posição horizontal $X$ de Sonic avança até encostar na parede e para firmemente.
  2. Nos quadros subsequentes, $X$ permanece inalterado ($X_{f+1} == X_f$), provando que Sonic não atravessa nem escorrega para dentro da parede.
  3. `ground_vel` cai para $0$ e a animação muda para *pushing* (`STATUS_PUSHING`).

### Cenário 2: Salto Contra Quinas e Tetos
- **Ação:** Sonic corre para a direita e executa um pulo (`Space`) colidindo diagonalmente com a quina de uma plataforma ou parede alta.
- **Validações:**
  1. A velocidade horizontal aérea $X_{vel}$ é zerada no momento do impacto com a lateral.
  2. A queda vertical continua suavemente até o solo.
  3. Ao atingir o solo, Sonic aterrissa na borda da parede sem penetração.

### Cenário 3: Câmera Suave e Estabilidade de FPS
- **Ação:** Sonic executa um salto vertical e cai de volta.
- **Validações:**
  1. O HUD registra a posição da câmera $Cam_Y$.
  2. A taxa de variação $|\Delta Cam_Y|$ por quadro nunca salta de 0 para 24 instantaneamente (invariante de amortecimento suave).
  3. Zero mensagens de erro no `console` do navegador.

---

## 3. Comandos de Execução

Todos os testes de navegador devem rodar rigorosamente dentro do container Docker oficial:

```bash
# Executa a suíte completa de testes no navegador (Playwright no Chromium)
docker compose run --rm browser-check

# Executa com relatório detalhado de telemetria
docker compose run --rm browser-check npx playwright test --reporter=list
```
