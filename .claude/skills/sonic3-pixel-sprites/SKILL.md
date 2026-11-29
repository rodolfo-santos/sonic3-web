---
name: sonic3-pixel-sprites
description: Criação, refinamento e QA de sprites, animações, tilesets e VFX em pixel art 16-bit para o Sonic 3 no navegador (/Users/rodolfo/sonic3-web). Adapta disciplina de pixel art em código (mankidev/codixel, patch-gg/pixelfx, aldegad/sprite-gen) às regras do Mega Drive (tiles 8x8, paleta 16 cores, escala inteira 320x224, ancoragem consistente) e à separação estrita de IP (ADR-0001). Use sempre ao criar ou refinar sprites autorais (Ghost e futuros personagens/objetos do Objetivo 2) ou VFX procedurais em pixel art.
---

# Sprites, Pixel Art e VFX em 16-bit para Sonic 3 Web

Disciplina adaptada de `mankidev/codixel` (`604a9dc`, MIT), `patch-gg/pixelfx` (`5294518`, MIT), `aldegad/sprite-gen` (`Apache-2.0`) e da prática validada em [`docs/specs/characters/ghost/ART-QA.md`](../../../docs/specs/characters/ghost/ART-QA.md).

## 1. Separação estrita de origem (ADR-0001)

| Origem do conteúdo | De onde vem a arte | Regra |
|---|---|---|
| **Objetivo 1 — Original S3&K** (Sonic, Tails, Knuckles, badniks, AIZ..DDZ) | Extraída **100% da ROM local do usuário em runtime** (`src/original/`) | **Nunca** desenhar ou versionar sprites/tiles da Sega no repositório |
| **Objetivo 2 — Conteúdo autoral** (Ghost, Super Ghost, personagens/fases/VFX novos) | Criado pelo time em `content/` + manifesto em `docs/specs/characters/` | PNG indexado com SHA-256 aprovado em `tools/ip-check/allowlist.json` |

Para planejamento geral de manifesto e licença de pacotes externos, combine com `create-game-assets`.

## 2. Contrato técnico do Mega Drive / Sonic 3 Web

- **Tela e escala:** viewport nativa `320x224`, renderização com `image-rendering: pixelated` e escala inteira (ADR-0024). Nenhum sprite pode depender de anti-aliasing ou subpixel borrado.
- **Unidade de tile e paleta:** banco em tiles `8x8` (4 bpp), paleta indexada de até 16 cores por linha (índice `0` = transparente). Proibido gerar transparência falsa (xadrez cinza/branco pintado no PNG).
- **Proporção de referência (AIZ1):** Sonic em repouso mede **39 px** de altura (`29x39`); Ghost e Super Ghost aprovados medem **40 px** (`28x40` / `32x40`, distância olho-sola `29–30 px`). Nunca criar personagem autoral desproporcional ao cenário.
- **Âncora e ponto de apoio:** fixe o ponto de referência (solas no chão / `bottom-center`) na mesma grade de pixels em todo o catálogo. Verifique em cima de plataformas reais (ex.: plataforma `0x51` da AIZ1 onde a grama sobe 9 px).

## 3. Fluxo disciplinado de criação de sprites autorais

1. **Comece por referência real + contexto de fase:** nunca invente anatomia complexa "de cabeça". Monte referência visual ao lado do recorte de fase (folhagem, rocha e cachoeira da AIZ1) antes de desenhar.
2. **Aprove uma semente (`idle-01`) primeiro:** trave proporções, paleta, direção da luz (topo-esquerda mais claro, base mais escura), espessura de contorno e leitura da silhueta a `1x` sobre três fundos distintos.
3. **Produza cada ação como família derivada da semente:** respiração/espera, caminhada, corrida, giro/pulo, dano, transformação e variantes Super devem voltar sempre à semente aprovada — nunca edite em cadeia sobre um derivado que já sofreu *drift* de cabeça, membros ou paleta.
4. **Acabamento de pixel art limpa:**
   - **Bandas e dither:** prefira bandas limpas de cor; aplique *dithering* apenas na faixa estreita de transição entre duas bandas quando necessário, nunca granulado no corpo inteiro.
   - **Hue shifting:** desloque o matiz conforme a luminosidade muda (sombras ligeiramente mais frias/roxas ou profundas; luzes mais quentes), mantendo a paleta enxuta.
   - **Contorno e silhueta:** elimine pixels soltos (*strays*), degraus de L desnecessários, saliências de 1 px (*nubs*) e buracos internos na silhueta. A silhueta de 1 cor precisa identificar o personagem e a direção instantaneamente.
5. **Transformação e poses aéreas/dano:**
   - Transformações exigem silhuetas distintas de entrada, carga e saída (ex.: `Ghost` 6 poses em `transform-01..06`).
   - Separe claramente queda normal (`leap`/`swim`) de cambalhota de dano (`fall` apenas em dano `routine === 4`).

## 4. VFX procedurais e feedback em pixel art

Quando implementar efeitos procedurais em código (faíscas, poeira, brilho, aura, impacto):
- **Rampa limpa + curva com impacto:** use rampas de 3–5 tons do escuro ao claro, `fast in / slow out` e 1–2 quadros de pico claro nos impactos para leitura a `1x`.
- **Determinismo obrigatório:** em `src/core/` (e em efeitos vinculados à simulação), **nunca use `Math.random()`**; use semente determinística derivada de `CoreState` ou quadro fixo.
- **Loops sem costura:** calcule fase periódica (`frame % period`) para que o último quadro emende exatamente com o primeiro.

## 5. Checklist de QA antes de aprovar qualquer atlas

- [ ] **Prancha de contato numerada + último quadro ao lado do primeiro:** conferir em movimento e passo a passo (sem saltos de pé ou volume).
- [ ] **Inspeção a `1x` e `4x` sobre fundos reais da fase:** focinho/olhos/calçados/aura continuam legíveis sobre cachoeira, rocha e folhagem.
- [ ] **Reconstrução por tiles `8x8` e manifesto:** 100% dos quadros reconstroem sem perda e o carregador web reproduz todas as sequências no Chromium.
- [ ] **Higiene de repositório (ADR-0019 / ADR-0020 / ADR-0021):** scripts geradores temporários ficam somente em `.scratch/` (nunca em `docs/specs/` nem `.agents/skills/`); se o PNG final mudou, solicitar atualização de SHA-256 em `tools/ip-check/allowlist.json` à Gerente de Engenharia e fechar com `sh tools/check/check.sh`.
