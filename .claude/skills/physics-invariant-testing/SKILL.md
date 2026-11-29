---
name: physics-invariant-testing
description: Metodologia e implementação de testes baseados em invariantes físicos, anti-tunneling, conservação de velocidade e simulações com a geometria real da fase no projeto Sonic 3 no navegador. Use sempre que for implementar, testar ou depurar física de movimento, colisão com paredes, aterrissagem, rampas, tetos e loopings.
---

# Physics Invariant Testing & Anti-Tunneling

Inspirado em *Property-Based Testing* e *Characterization Testing (Golden Master)*, este guia estabelece como testar e garantir matematicamente que o motor de física não apresente bugs de transposição ("atravessar paredes"), oscilações espúrias ou quedas no vazio.

---

## 1. Por que testes tradicionais falham em jogos?

Testes de unidade convencionais costumam testar apenas casos isolados:
```typescript
// Teste frágil: testa apenas uma coordenada arbitrária
assert.equal(findWall(100, 200), 0);
```
Esse teste passa mesmo que a física falhe catastroficamente quando:
- Sonic corre em velocidade máxima ($V = 12$ px/quadro no Spin Dash).
- A parede tem apenas 1 bloco de altura ($16$ px).
- Sonic corre no chão plano com ângulo $0$ e a sonda está posicionada na altura errada.
- Sonic salta em diagonal contra a quina da parede.

---

## 2. Os Invariantes Fundamentais da Física 2D

Um **invariante físico** é uma asserção que deve se manter verdadeira **para todo quadro $t$, toda posição $(x, y)$ e toda velocidade $v$**:

### Invariante 1: Anti-Tunneling de Parede (Solid Wall Invariant)
> *"Para qualquer posição inicial fora de uma parede sólida, e para qualquer velocidade tangencial ou horizontal legítima ($|v| \le 16.0$ px/quadro), a posição do personagem após a resolução da física jamais pode estar situada dentro do volume sólido da parede."*

**Como testar:**
1. Posicione o personagem a distâncias variáveis da parede: $d \in \{1, 2, 5, 10, 16\}$ pixels.
2. Aplique velocidades progressivas: $v \in \{1.0, 4.0, 6.0, 8.0, 12.0\}$ px/quadro (incluindo Spin Dash).
3. Execute `stepPlayerMode`.
4. Assevere que:
   - A distância final até a parede é exatamente $0$ (apoiado na borda) ou positiva (fora da parede).
   - A velocidade na direção da parede foi zerada (`ground_vel = 0` ou `x_vel = 0`).
   - A bandeira `STATUS_PUSHING` foi ativada se o direcional correspondente estiver pressionado.

### Invariante 2: Ejeção Exata de Penetração (Ejection Invariant)
> *"Se por qualquer integração espacial a caixa de colisão do personagem penetrar $P$ pixels no sólido ($d = -P$), a correção espacial aplicada pelo motor deve ejetar exatamente $P$ pixels na direção normal, resultando em distância pós-correção $d_{final} = 0$."*

### Invariante 3: Simetria Direcional (Directional Symmetry Invariant)
> *"O comportamento físico ao colidir com uma parede à esquerda deve ser estritamente idêntico (com sinal invertido) ao colidir com uma parede à direita."*
- Proibido que a parede direita pare o Sonic e a esquerda permita atravessar devido a diferenças na fórmula de sonda (`FindWallProbe` com `x ^ 0x0f`).

### Invariante 4: Continuidade Vertical da Câmera (Camera Continuity Invariant)
> *"A taxa de deslocamento vertical da câmera ao cruzar qualquer borda de janela morta deve ser de $C^0$ contínua: $step_Y$ deve iniciar em $1$ px/quadro e variar suavemente até o teto de 24 px/quadro, sem saltos discretos instantâneos."*

---

## 3. Padrão de Teste com Geometria Real da ROM

Todo subsistema de física deve conter um teste que execute simulação contínua com os dados reais de fase (`loadAngelIslandAct1`):

```typescript
test('Sonic running continuously into real AIZ1 obstacle stops without wall-clipping', () => {
  const level = loadAngelIslandAct1(romBytes);
  const state = new CoreState();
  initPlayerState(state, 0, startX, startY);

  // Simula 60 quadros correndo para a direita segurando botão
  for (let f = 0; f < 60; f++) {
    stepPlayerFrame(state, PAD_RIGHT, level, 0);
    const x = positionToPixel(state.playerXPos(0));
    const y = positionToPixel(state.playerYPos(0));

    // Invariante: a sonda de parede na posição resultante NUNCA pode acusar penetração sólida não resolvida
    level.findWall(x + 10, y, 'primary', probe, 'right');
    assert.ok(probe.dist >= 0, `Frame ${f}: Sonic penetrou a parede (dist = ${probe.dist}) em X=${x}, Y=${y}`);
  }
});
```
