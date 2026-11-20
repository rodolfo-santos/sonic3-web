# Revisão de arte de Ghost e Super Ghost

A revisão de 20/11/2026 aprovou a escala e a legibilidade do primeiro ciclo de refinamento. Ghost e Super Ghost medem 40 px das orelhas às solas nas poses de comparação. Sonic mede 39 px. A imagem anterior de Super Ghost tinha 49 px de tinta e cerca de 47 px de corpo por estimativa visual. A edição atual permite medir corpo e energia separadamente. [Estudo anterior](../../../../.scratch/ghost-art/qa/estudo-proporcoes.png) · [Prancha final em AIZ1](../../../../.scratch/ghost-art/qa/final-proporcoes.png)

## Fluxo da equipe de arte

| Etapa | Responsável | Entrega para a próxima etapa |
| --- | --- | --- |
| Fixar a escala | Direção de arte | Selecionar o repouso nativo de Sonic, uma plataforma de AIZ1 e os quadros do husky. Marcar orelhas, olho próximo e sola no mesmo sistema de pixels. |
| Desenhar Ghost | Artista de locomoção | Desenhar os contatos e as poses intermediárias. Conferir em movimento a direção do olhar, os dois pés, a oposição de braço e perna, a ponta branca da cauda e a transição ao repouso. |
| Desenhar Super Ghost | Artista da transformação | Produzir a anatomia de cada ação e a camada de energia. Entregar a máscara corporal na mesma célula do composto, mantendo o ponto de apoio, de pegada ou de contato da prancha conforme a pose. |
| Revisar na fase | Revisor de arte | Abrir a prancha a 100%. Comparar a silhueta a 1×, as cores sobre três fundos de AIZ1 e as guias a 4×. Devolver o ID do quadro, o desvio observado e a montagem em que aparece. Repetir a inspeção após o ajuste. |
| Fechar o pacote | Direção de arte | Reconstruir os quadros a partir dos tiles e conferir os três atlas, o manifesto e as máscaras. Encaminhar evidências e ressalvas ao responsável pela integração. |

Durante este ciclo, a revisão pediu uma diferença mais visível entre a entrada e a saída da transformação. A primeira pose passou a reunir os punhos e a abrir a base das pernas. A última mantém um braço à frente durante a flutuação. [Transformação e flutuação](../../../../.scratch/ghost-art/qa/transformacao-flutuacao.png)

## Escala, silhueta e contraste

A plataforma de comparação é o objeto flutuante 0x51 de AIZ1. A peça visível mede 64 × 39 px. A grama sobe 9 px acima da superfície sólida e encobre parte dos sapatos no painel superior. A faixa inferior mostra as poses inteiras. Cada intervalo da régua equivale a 8 px, um tile do VDP. [Medidas da comparação](../../../../.scratch/ghost-art/qa/final-medidas.json)

| Marco em pixels nativos | Sonic em repouso | Ghost em repouso (`idle-01`) | Super Ghost flutuando (`super-01`) |
| --- | ---: | ---: | ---: |
| Largura × altura do corpo | 29 × 39 | 28 × 40 | 32 × 40 |
| Olho próximo até a sola | 27 | 29 | 30 |
| Sola até o apoio | 0 | 0 | 2 |
| Largura × altura incluindo efeitos | 29 × 39 | 28 × 40 | 38 × 41 |

- **Proporção e apoio.** Aprovar a flutuação quando as quatro poses mantiverem os 40 px de corpo de Ghost. Os vãos medidos foram 2, 3, 3 e 2 px. A posição da luva e a cauda aberta explicam a largura adicional de Super. Medir a respiração no mesmo momento do ciclo e permitir compressão nas poses de movimento.
- **Silhueta.** Na máscara de uma cor, reconhecer o par de orelhas, o focinho saliente e a cauda curva, além de distinguir a direção da pose. Todas as 71 máscaras Super coincidiram com o retângulo corporal do manifesto e seus pixels correspondem a tinta opaca do atlas. As 71 têm contorno diferente do quadro normal usado como referência, após alinhar as caixas e retirar a aura. [Auditoria por quadro](../../../../.scratch/ghost-art/qa/auditoria-corpos.json)
- **Contraste a 1×.** Na cachoeira, na rocha e na folhagem verde, o focinho branco, o contorno escuro e os tênis vermelhos devem continuar identificáveis. Conferir também a mancha branca do peito e a ponta da cauda no painel ampliado. Alguns pontos claros da aura se misturam à cachoeira. O rosto e os sapatos preservam a leitura nas três amostras. [Prancha na fase](../../../../.scratch/ghost-art/qa/final-proporcoes.png)

## Movimento e exportação

| Família | Critério de aceite | Resultado observado |
| --- | --- | --- |
| Respiração e espera | Pés plantados durante a inspiração e a piscada. A cabeça e o peito explicam a variação de altura. | A respiração ocupa 39–41 px. A primeira pose mede 40 px. A conferência de contatos encontrou o apoio na primeira linha livre abaixo da sola nos 27 quadros normais redesenhados. |
| Caminhada, corrida, frenagem e parada | Distinguir apoio, passagem e extensão a 1×. A ponta do tênis sobe na frenagem e volta a assentar na parada. | A caminhada alterna os pés em oito desenhos de 37–40 px. A corrida alterna extensão e recolhimento em seis desenhos de 36–38 px. Os braços fazem oposição às pernas. |
| Transformação | Reconhecer guarda, carga, compressão, estouro, sustentação e repouso apenas pelo corpo. | Seis silhuetas distintas. A altura percorre 39, 35, 33, 40, 40 e 40 px. No estouro, 124 pixels opacos de energia ficam fora do corpo. |
| Flutuação | Manter o volume do corpo e separar o movimento das faíscas do deslocamento das solas. | As poses 01 e 03 compartilham o contorno corporal normalizado. O deslocamento vertical e as faíscas distinguem as duas exposições. |
| Atlas e tiles | A reconstrução do banco 4 bpp pelas listas de carregamento de padrões e pelas peças deve coincidir com os índices dos três PNGs, inclusive a transparência. | O pacote contém 132 quadros, 42 sequências e 396 combinações de quadro e paleta verificadas. |

Conferir a cadência na prancha animada e a posição das solas no estudo comparativo. A prancha Super reúne também as ações de corda, nado, dano e prancha. [Ghost em movimento](../../../../.scratch/ghost-art/refine-normal/normal-motion.png) · [Comparativo da locomoção](../../../../.scratch/ghost-art/refine-normal/normal-studies.png) · [71 desenhos Super](../../../../.scratch/ghost-art/refine-super/studies.png) · [Reconstrução dos atlas](../../../../.scratch/ghost-art/refinement/output/audit.json)

## Alcance do aceite

As pranchas usam os recortes de Sonic e da plataforma renderizados com a ROM local, as cores CRAM do projeto e ampliação inteira. Usam composições estáticas para a escala e o contraste, além de um ciclo animado para o movimento normal. O disparo da transformação, a seleção de animações durante o jogo e as colisões ficam para a validação da equipe de engine. A apreciação estética final cabe ao Rodolfo. As referências do jogo e as pranchas com essas referências ficam na pasta local `.scratch/ghost-art/`. [Procedimento de reprodução](../../../../.scratch/ghost-art/qa/LEIA-ME.md)

## Regeneração na estação de arte

Os quatro scripts de autoria ficam em `.scratch/ghost-art/refinement/art/`. O diretório local `base/` contém o atlas e o manifesto da revisão `1ea56459a89aa4b44ffc3e469a0a7ab3c9cc99b9`. Para repetir a exportação na estação, execute na raiz do repositório com as dependências do serviço `browser` já instaladas.

```sh
mkdir -p .scratch/ghost-art/refinement/rebuilt
docker compose run --rm -T --no-deps --pull never \
  -v "$PWD/.scratch/ghost-art/refinement:/artwork" browser \
  node /artwork/art/build.cjs /artwork/base /artwork/rebuilt
cmp .scratch/ghost-art/refinement/rebuilt/ghost-normal.png content/characters/ghost/ghost-normal.png
cmp .scratch/ghost-art/refinement/rebuilt/ghost.json docs/specs/characters/ghost/ghost.json
```

A regeneração reproduziu o atlas e o manifesto publicados byte a byte. No Chromium, o carregador do jogo também leu os 132 quadros e reproduziu as 42 sequências com os tempos e finais definidos no manifesto. [Verificação do carregador](../../../../.scratch/ghost-art/refinement/output/browser-proof.json)
