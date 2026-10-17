# Esquemas do conteúdo novo (fase, personagem e mecânica)

| Campo | Valor |
|-------|-------|
| Dono | Engenheiro de Plataforma Web (`docs/BACKLOG.md:97`) |
| Tarefa | B-51: documento dos esquemas, sem código (`docs/BACKLOG.md:97`) |
| Versão | 0.3, **decidido**, 2026-10-17. Aprovado pela Gerente de Engenharia no commit `84788a1`; as perguntas Q1 a Q3, Q5 a Q8 e Q10 foram decididas na ADR-0024 (`docs/DECISIONS.md:766-781`); a Q9 foi decidida pelo Rodolfo como D-P7 (`docs/PRODUCT.md:212`); a Q4 foi respondida em `docs/specs/player/physics-parameters.md` |
| Portão | Documentação não é barrada (ADR-0021, decisão 4, `docs/DECISIONS.md:621`). Esquemas em código, validador e estrutura de pastas são o B-24, depois do portão (`docs/BACKLOG.md:98`) |
| Regem | D-P6, texto com guia (`docs/BRIEF.md:66`); ADR-0019: `content/` importa só `src/core/api/` e conteúdo original entra por identificador (`docs/DECISIONS.md:683`, `:691-693`, `:718-719`); ADR-0019 versão 2, ajuste A1 (`docs/DECISIONS.md:728-730`); ADR-0024 (`docs/DECISIONS.md:766-781`); EXT-03 a EXT-11 (`docs/PRODUCT.md:121-129`) |
| Documento irmão | `docs/platform/ARCHITECTURE.md`, seção 6.6 (como a casca carrega o conteúdo) |

Convenções (ADR-0002): fato com arquivo e linha ou link e data de acesso; `[dedução]` marca inferência
minha. Nomes de campo, identificadores e mensagens em inglês; texto em pt-BR (`docs/BRIEF.md:107-108`).

## 1. O que este documento fixa e o que não fixa

- **Fixa:** a forma dos arquivos, os campos, as unidades, como um item se registra, como um item
  referencia outro ou um recurso da ROM, o que o validador confere e o formato das mensagens de erro.
- **Não fixa:** o modelo interno do núcleo (Desenvolvedor de Engine, com a Gerente de Engenharia); a
  lista final das constantes de física, que sai das especificações de física do jogador (D3 e,
  `docs/KICKOFF.md:171-172`); os nomes finais dos tipos e funções da `src/core/api/` (B-24).
- **Nenhum valor do jogo original aparece aqui.** Todos os números dos exemplos são inventados. Os
  valores do Sonic original entram no núcleo a partir das especificações (`docs/specs/`), não deste
  documento.

## 2. Por que este desenho

- O objetivo 2 pede fase, personagem e mecânica novos sem editar o núcleo, provados por um exemplo cujo
  diff toca só a pasta de conteúdo e, no máximo, uma linha de um arquivo de registro
  (`docs/PRODUCT.md:100-111`).
- No jogo original, uma zona nova pede entrada em mais de 10 tabelas paralelas e rotinas de evento em
  assembly (`extensibility.md:42`, `:98`, `:101-119`); o personagem é decidido por ramificações
  espalhadas pelo código (`extensibility.md:43`, `:150`); um objeto novo precisa de um identificador de 1
  byte num conjunto de 256 que já está cheio (`extensibility.md:44`, `:218`). Numa reimplementação quase
  todas essas convenções podem ser relaxadas (`extensibility.md:46`, `:294-296`, `:305-315`).
- Referências estudadas pelo time: registro de objetos por nome com parâmetros (RSDK), conteúdo por
  pasta (Open Surge), fase em arquivo de texto ou Tiled (Hatch) (`docs/reuse/CANDIDATES.md:180-183`). O
  sistema de mods do Sonic 3 A.I.R. troca atos e sprites que já existem, mas não acrescenta sprites nem
  animações novas (`extensibility.md:278-279`), o que este formato precisa permitir.
- `extensibility.md` é `docs/research/extensibility.md`; `hardware.md` é `docs/research/hardware.md`.

## 3. Regras gerais

### 3.1 Pastas

```
content/
  registry.json                       lista do que está ativo (seção 8)
  levels/<id>/
    level.json                        manifesto da fase (seção 4.1)
    layout.json                       grade do primeiro plano e do fundo (4.2)
    blocks.json                       blocos 16x16 (4.3)
    tiles.json                        arte 8x8 (4.4)
    collision.json                    formas de colisão (4.5)
    palettes.json                     4 linhas de 16 cores (4.6)
    placements.json                   objetos e anéis (4.7)
    events.ts                         opcional: eventos da fase em código (4.8)
  characters/<id>/
    character.json                    manifesto do personagem (seção 5)
    sprites.json                      arte e animações (seção 7)
    abilities.ts                      opcional: habilidades em código
  objects/<id>/
    object.json                       manifesto da mecânica (seção 6)
    object.ts                         comportamento em código
    sprites.json                      opcional: arte e animações (seção 7)
```

Cada item é uma pasta cujo nome é o identificador do item; o manifesto tem nome fixo. Caminhos de
arquivo citados dentro de um item são relativos à pasta dele, sem `..` [dedução: assim o diff de um item
novo fica só na pasta dele, como pede `docs/PRODUCT.md:107-110`].

### 3.2 Dependência e código

- Módulos `.ts` do conteúdo importam só `src/core/api/` (`docs/DECISIONS.md:691-692`) e não usam API do
  navegador (`docs/DECISIONS.md:696-697`).
- Código de conteúdo roda dentro do passo do quadro, então segue as mesmas regras de determinismo e de
  nenhuma alocação por quadro do núcleo (`docs/DECISIONS.md:698-704`), estendidas a `content/` pela
  ADR-0019 versão 2, ajuste A1 (`docs/DECISIONS.md:728-730`). O conteúdo usa o ponto fixo pela
  `src/core/api/`.
- Estado próprio de uma instância de objeto é declarado no manifesto (seção 6) e guardado pelo núcleo em
  typed arrays alocados na carga da fase; o módulo recebe um índice, não um objeto novo [dedução, para
  cumprir `docs/DECISIONS.md:702-704`].

### 3.3 Formato de arquivo: JSON

- **JSON em UTF-8.** `JSON.parse` é nativo no navegador e no Node e lança `SyntaxError` quando o texto não
  segue a gramática ([MDN, JSON.parse](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/parse),
  acesso 2026-10-12). Nenhum pacote entra no produto (`docs/DECISIONS.md:694-695`), então YAML, TOML ou
  JSON5 exigiriam escrever um parser nosso [dedução].
- JSON não aceita vírgula final (mesma página do MDN) nem comentário [dedução: a gramática não tem
  comentário]. Por isso todo objeto aceita um campo opcional `notes` (texto livre), que o validador
  ignora.
- **Onde ficam os esquemas:** como objetos TypeScript em `src/core/api/schemas/`, com validador
  próprio e sem pacote de JSON Schema (ADR-0024, Q6, `docs/DECISIONS.md:776-777`). Sem arquivo JSON
  Schema, o editor não oferece autocompletar para esses arquivos na versão 1; quem guia o autor é o
  validador e o guia do EXT-06 [dedução].

### 3.4 Versões

- Todo arquivo começa com `"schema": "<tipo>@<versão>"`, por exemplo `"level@1"`. Mudança incompatível
  sobe a versão e vem com nota de migração (EXT-08, `docs/PRODUCT.md:126`). Campo novo opcional não muda
  a versão [dedução].
- Todo manifesto declara `"api": "<versão>"`, a versão maior da `src/core/api/` que ele espera (EXT-11,
  `docs/PRODUCT.md:129`). Versão diferente da do núcleo é erro de validação.

### 3.5 Identificadores e referências

- Identificador: letras minúsculas, dígitos e hífen, começando por letra, até 40 caracteres, único por
  tipo e igual ao nome da pasta. Ex.: `test-level`, `bouncy-spring`.
- Referência a outro item do conteúdo novo: `content:<tipo>/<id>`, por exemplo
  `content:objects/bouncy-spring`. Algo definido dentro do módulo de um item ganha o sufixo
  `#<nome>`, por exemplo `content:characters/test-hero#double-jump`.
- Referência a algo que o núcleo oferece sem arte da ROM (objetos genéricos como troca de caminho de
  colisão, habilidades prontas): `core:<nome>`. No original, a troca de caminho é um objeto
  (`extensibility.md:72`).
- Referência a recurso original: `original:<tipo>/<nome>`, resolvida em tempo de execução pelo registro,
  nunca por import nem por cópia (`docs/DECISIONS.md:691-693`; EXT-09, `docs/PRODUCT.md:127`). Exige a ROM
  do usuário carregada. O catálogo de nomes vem dos adaptadores de `src/original/` (Desenvolvedor de
  Engine, `docs/DECISIONS.md:680`); nenhum byte da ROM entra no repositório.

### 3.6 Unidades

| Grandeza | Unidade e forma no arquivo | Fonte |
|----------|----------------------------|-------|
| Posição, tamanho, distância | pixel, número inteiro; origem no canto superior esquerdo da fase; y cresce para baixo | convenção proposta [dedução] |
| Velocidade, aceleração, gravidade, forças | pixel por quadro (ou por quadro ao quadrado), **texto decimal múltiplo exato de 1/256**, até 8 casas, ex. `"2.5"`, `"0.0625"` | 1 pixel = 256 subpixels (`docs/research/sonic3-internals.md:200`, `:773-774`); velocidade em 8.8 (`:777`) |
| Fator de rolagem e outros fatores | texto decimal múltiplo de 1/256, ex. `"0.25"` | mesma base [dedução] |
| Ângulo | inteiro de 0 a 255, 256 unidades por volta | `docs/research/sonic3-internals.md:777-778` |
| Tempo | quadros, a 59,9227 por segundo | `hardware.md:336` |
| Cor | `"#RRGGBB"` em que cada canal é um dos 8 níveis `00`, `24`, `49`, `6d`, `92`, `b6`, `db`, `ff` (nível 0 a 7 do canal de 3 bits) | espaço de 512 cores do Mega Drive na versão 1 (ADR-0024, Q3, `docs/DECISIONS.md:772-773`); 3 bits por canal (`hardware.md:201`); a notação é detalhe deste esquema [dedução] |

Por que texto decimal: a conversão para ponto fixo fica exata com aritmética inteira dentro de
`src/core/fixed/`, o único lugar com `*` e `/` (`docs/DECISIONS.md:678`), sem passar por ponto flutuante
[dedução]. Valor que não é múltiplo de 1/256 é erro, e a mensagem mostra os dois valores válidos mais
próximos (seção 9).

Por que a notação de cor: o nível k vira `round(255 * k / 7)` em hexadecimal (conta feita por
ferramenta), uma cor que qualquer editor de imagem escreve e que o validador confere sem ambiguidade. A
cor mostrada na tela não é essa: o renderizador converte o nível pela rampa medida, não linear
(`hardware.md:202`), igual para o conteúdo original e o novo [dedução].

### 3.7 Grades em texto: layouts e arte

Layouts e pixels são escritos como linhas de texto, um caractere por célula, com uma **legenda** que diz
o que cada caractere significa.

- Espaços dentro de uma linha são ignorados; servem para agrupar as células de 16 em 16.
- Todas as linhas de uma grade têm o mesmo número de células.
- Símbolo da legenda: um caractere visível que não seja espaço, dígito nem letra de `a` a `f` (em
  minúscula ou maiúscula). O ponto `.` é reservado para vazio (layout) ou transparente (arte).
- Motivos: o arquivo fica legível e o diff mostra a linha que mudou (D-P6). E a forma não dispara as
  regras de tabela numérica (64 números seguidos), hex dump, linhas só de hexadecimal (16 linhas ou mais
  com 16 caracteres ou mais) e cadeia codificada (256 caracteres seguidos sem espaço com duas classes
  entre dígito, minúscula e maiúscula) da checagem de propriedade intelectual
  (`tools/ip-check/rules.ts:40-48`, `:182-282`, arquivo ainda fora do git, em construção pelo
  Engenheiro de Verificacao; a regra de hexadecimal vem do item 4 do A7, `docs/KICKOFF.md:439`)
  [dedução pela leitura das regras]. Sem dígitos nem `a`-`f` na legenda, nenhuma linha de grade é só de
  hexadecimal ou só de número.

### 3.8 Registro

Um item só entra no jogo se estiver em `content/registry.json` (seção 8), uma linha por item. Isso
cumpre o "no máximo uma linha de um arquivo de registro" de `docs/PRODUCT.md:107-110`. A descoberta por
pasta, sem registro (Open Surge, `docs/reuse/CANDIDATES.md:180`), não funciona direto no navegador, que
não lista pastas por HTTP [dedução].

### 3.9 Validação (código no B-24)

- Roda no Node, como etapa do comando único (V8), e no navegador, quando a casca carrega o conteúdo
  (`docs/platform/ARCHITECTURE.md`, seção 6.6).
- Confere: sintaxe JSON; `schema` e `api`; campos obrigatórios, tipos e faixas; identificador igual ao
  nome da pasta e único; referências `content:` e `core:` existentes; referências `original:` só pela
  forma quando não há ROM e pela existência quando há; grades retangulares e símbolos presentes na
  legenda; valores múltiplos de 1/256; cores dentro dos 8 níveis por canal; pixels de PNG presentes na
  paleta; `limits` até o máximo do núcleo; arquivos citados existentes. Se o PNG está na lista de
  exceções da checagem de propriedade intelectual é assunto daquela checagem, não do validador.
- Mensagem: `<arquivo>: <caminho do campo>: <motivo>`, em inglês, com o caminho no formato de ponteiro
  JSON (`/objects/3/params/force`). Atende ao critério "aponta arquivo, campo e motivo" do EXT-08
  (`docs/PRODUCT.md:126`) e à REG-05 (`docs/PRODUCT.md:147`). Exemplos na seção 9.

## 4. Fase (`level@1`)

A fase segue a hierarquia do original, de tiles 8x8 e blocos 16x16 (`extensibility.md:56-57`), mas o
layout aponta direto para blocos, sem chunks de 128x128 (ADR-0024, Q1, `docs/DECISIONS.md:767-768`;
referência a chunks originais fica para uma versão 2 do esquema). Colisão por bloco, com dois
caminhos, como no original (`extensibility.md:58`, `:70`).

| Arquivo | Conteúdo | O que muda em relação ao original |
|---------|----------|-----------------------------------|
| `level.json` | manifesto | Zona nova sem mexer em tabelas paralelas (`extensibility.md:101-119`) |
| `layout.json` | grades do primeiro plano e do fundo | Sem limite de 32 linhas nem identificador de 1 byte (`extensibility.md:65`, `:136`) |
| `blocks.json` | blocos 16x16 | Sem teto de 768 blocos (`extensibility.md:135`); o teto passa a ser do núcleo [dedução] |
| `tiles.json` | arte 8x8 | Sem índice de tile de 11 bits (`extensibility.md:130`) |
| `collision.json` | formas de colisão | Formas próprias da fase, em vez de só as 256 globais (`extensibility.md:71`, `:137`) |
| `palettes.json` | 4 linhas de 16 cores | Mesmo espaço de 512 cores e 16 por linha (Q3); a fase tem as próprias paletas |
| `placements.json` | objetos e anéis | Tipo por nome e parâmetros nomeados, em vez de identificador e subtipo de 1 byte (`extensibility.md:77`, `:227`) |
| `events.ts` | eventos em código, opcional | Equivale às rotinas de evento por ato do original (`extensibility.md:97`), só quando os dados não bastam |

### 4.1 `level.json`

| Campo | Obrigatório | Tipo | Significado |
|-------|:-----------:|------|-------------|
| `schema` | sim | `"level@1"` | versão do esquema |
| `api` | sim | texto | versão da API do núcleo |
| `id`, `name` | sim | texto | identificador (seção 3.5) e nome exibido; `name` aceita qualquer texto UTF-8, na língua que o autor escolher, sem conferir a língua (D-P7, decidida pelo Rodolfo em 2026-10-17, `docs/PRODUCT.md:212`); os exemplos do kit usam inglês |
| `cellSize` | sim | `16` | tamanho da célula do layout em pixels; só 16 na versão 1 (Q1, decidido) |
| `files` | sim | objeto | caminhos de `layout`, `blocks`, `tiles`, `collision`, `palettes`, `placements` |
| `camera` | sim | objeto | limites `minX`, `maxX`, `minY`, `maxY` em pixels; no original ficam numa tabela por ato (`extensibility.md:96`) |
| `start` | sim | objeto | posição inicial `default` e, opcional, uma por personagem (`content:characters/<id>` ou `original:characters/<nome>`), como o original faz por personagem (`extensibility.md:80`) |
| `music` | não | referência | só `original:music/<nome>` até o sintetizador (B-40) ter dono (ADR-0024, Q8, `docs/DECISIONS.md:780`) |
| `background` | não | objeto | faixas de parallax: `fromY`, `toY` (linhas da tela), `scrollX`, `scrollY` (fatores) e `autoScrollX` (pixel por quadro); no original isso é código do evento de fundo (`extensibility.md:97`) |
| `water` | não | objeto | reservado: altura e paletas de água; depende da troca de paleta por linha no renderizador (`hardware.md:412`) |
| `limits` | não | objeto | capacidades que o núcleo pré-aloca, como objetos dinâmicos simultâneos; sem o campo, vale o padrão fixo do núcleo; com o campo, cada valor vai até o máximo do núcleo, conferido pelo validador (ADR-0024, Q5, `docs/DECISIONS.md:774-775`; números a confirmar pelo Desenvolvedor de Engine) |
| `events` | não | caminho | módulo `events.ts` (4.8) |

O fim da fase é um objeto colocado em `placements.json` (por exemplo `core:level-end`), o que cumpre o
"início e fim" do EXT-03 (`docs/PRODUCT.md:121`) sem campo especial [dedução].

```json
{
  "schema": "level@1",
  "api": "1",
  "id": "test-level",
  "name": "Test Level",
  "cellSize": 16,
  "files": {
    "layout": "layout.json", "blocks": "blocks.json", "tiles": "tiles.json",
    "collision": "collision.json", "palettes": "palettes.json", "placements": "placements.json"
  },
  "camera": { "minX": 0, "maxX": 4000, "minY": 0, "maxY": 700 },
  "start": { "default": { "x": 64, "y": 400 } },
  "music": "original:music/angel-island-1",
  "background": { "bands": [ { "fromY": 0, "toY": 112, "scrollX": "0.25", "scrollY": "0.125" } ] }
}
```

### 4.2 `layout.json`

| Campo | Significado |
|-------|-------------|
| `legend` | símbolo para bloco: `"g": "grass-top"`, ou com espelhamento: `"&": { "block": "slope", "flipX": true }`; `"."` é vazio |
| `foreground` | linhas do primeiro plano, de cima para baixo |
| `background` | linhas do fundo; pode ter tamanho diferente |

```json
{
  "schema": "layout@1",
  "legend": {
    ".": null, "g": "grass-top", "s": "soil",
    "/": "slope", "&": { "block": "slope", "flipX": true }
  },
  "foreground": [
    "................ ................",
    "......./gg&..... ........gggg....",
    "gggggggssssggggg gggggggggggggggg"
  ],
  "background": [
    "................"
  ]
}
```

### 4.3 `blocks.json`

Cada bloco tem 2 x 2 tiles e a colisão de cada caminho. A entrada de tile repete os campos da entrada de
tilemap do hardware: tile, linha de paleta, espelhamentos e prioridade (`hardware.md:203`). A solidez por
caminho tem quatro valores, como os 2 bits por caminho do original (`extensibility.md:58`): `none`, `top`,
`sides-bottom`, `all`.

```json
{
  "schema": "blocks@1",
  "blocks": [
    {
      "id": "grass-top",
      "tiles": [
        [ { "tile": "grass-a", "palette": 1 }, { "tile": "grass-a", "palette": 1, "flipX": true } ],
        [ { "tile": "dirt-a", "palette": 1 }, { "tile": "dirt-a", "palette": 1, "priority": true } ]
      ],
      "collision": {
        "path1": { "shape": "full", "solid": "all" },
        "path2": { "shape": "full", "solid": "top" }
      }
    }
  ]
}
```

### 4.4 `tiles.json`

Tile de 8 x 8 pixels; cada pixel é um índice de 0 a 15 na linha de paleta escolhida pelo bloco, com 0
transparente, como no hardware (`hardware.md:200-201`). Cada tile vem de uma de duas fontes:

- **Texto** (`rows`), bom para exemplos e tiles simples. Legenda padrão: `.` = 0 e as letras `g` a `u` =
  1 a 15; o arquivo pode trocar a legenda, com as restrições de símbolo da seção 3.7.
- **Imagem PNG própria** (`image`, `x`, `y`, `paletteLine`): o recorte de 8 x 8 a partir de `x`, `y`.
  Pixel com alfa 0 vira o índice 0; os demais têm de ter exatamente uma das cores da linha `paletteLine`
  de `palettes.json` e viram o índice dela; outra cor é erro com a posição do pixel. O PNG só entra no
  repositório arquivo a arquivo, pela lista de exceções da checagem de propriedade intelectual com
  sha256, depois de revisão (ADR-0024, Q2, `docs/DECISIONS.md:769-771`; `docs/KICKOFF.md:435-436`).
  O navegador decodifica o PNG na casca e entrega os pixels ao validador; no Node, quem decodifica é a
  etapa do comando único que roda o validador (B-24) [dedução].

```json
{
  "schema": "tiles@1",
  "tiles": [
    { "id": "grass-a", "rows": [ "gggggggg", "ghghghgh", "hhhhhhhh", "hihihihi",
                                 "iiiiiiii", "ijijijij", "jjjjjjjj", "jjjjjjjj" ] },
    { "id": "rock-a", "image": "tiles.png", "x": 8, "y": 0, "paletteLine": 1 }
  ]
}
```

### 4.5 `collision.json`

Forma de colisão de 16 x 16: 16 alturas de 0 a 16, uma por coluna, mais o ângulo, como os tiles de
colisão do original (`extensibility.md:71`). A versão girada para paredes é gerada pelo núcleo a partir
da mesma forma, como o original guarda as formas giradas à parte (`extensibility.md:71`) [dedução].
`"angle": "auto"` pede ao validador que calcule o ângulo pelas alturas; aceito no conteúdo novo porque não
afeta a paridade (ADR-0024, Q10, `docs/DECISIONS.md:781`). A
convenção de sentido do ângulo é a do núcleo, que sai da especificação de colisão.

```json
{
  "schema": "collision@1",
  "shapes": [
    { "id": "full", "heights": [16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16], "angle": 0 },
    { "id": "ramp", "heights": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16], "angle": "auto" }
  ]
}
```

### 4.6 `palettes.json`

Quatro linhas de 16 cores; a cor 0 de cada linha é transparente, exceto como cor de fundo
(`hardware.md:201`). Campo `background` escolhe a cor de fundo (linha e índice).

```json
{
  "schema": "palettes@1",
  "background": { "line": 0, "index": 0 },
  "lines": [
    [ "#000000", "#244992", "#496db6", "#92b6ff", "#dbdbdb", "#929292", "#494949", "#242424",
      "#249249", "#49b649", "#92db6d", "#6d4924", "#926d24", "#b69249", "#dbb66d", "#ffffff" ]
  ],
  "notes": "Lines 1 to 3 omitted in this example; the file always has four."
}
```

### 4.7 `placements.json`

| Campo | Significado |
|-------|-------------|
| `objects[]` | `type` (referência `content:`, `core:` ou `original:`), `x`, `y`, `flipX`, `flipY`, `params` (conferidos contra o manifesto do objeto, seção 6), `tag` (nome para o módulo de eventos achar a instância) e `loadAnywhere` (carregar fora da faixa da câmera, como a flag do original, `extensibility.md:77`) |
| `rings[]` | anel solto `{ "x", "y" }` ou fileira `{ "line": { "x", "y", "dx", "dy", "count" } }`; no original anel não ocupa slot de objeto (`extensibility.md:78`) |

```json
{
  "schema": "placements@1",
  "objects": [
    { "type": "content:objects/bouncy-spring", "x": 320, "y": 400, "params": { "force": "10", "direction": "up" } },
    { "type": "core:path-swap", "x": 512, "y": 360, "params": { "height": 64 } },
    { "type": "core:level-end", "x": 3900, "y": 400 }
  ],
  "rings": [
    { "x": 200, "y": 360 },
    { "line": { "x": 400, "y": 360, "dx": 24, "dy": 0, "count": 5 } }
  ]
}
```

### 4.8 Eventos da fase em código (`events.ts`, opcional)

O original resolve câmera, fundo e chefes com rotinas de código por ato (`extensibility.md:97-98`). Aqui
o caso comum é dado (`camera`, `background`, objetos de gatilho em `placements.json`) e o código entra só
quando o dado não basta. Contrato em texto: o módulo oferece uma função de início da fase e uma função
chamada uma vez por quadro, recebe da API acesso à câmera, aos limites, às instâncias por `tag` e ao
fundo, e segue a seção 3.2. Nomes finais no B-24.

## 5. Personagem (`character@1`)

No original, parte da física está em variáveis e parte em constantes dentro do código, e o
comportamento de cada personagem vem de ramificações espalhadas (`extensibility.md:150`, `:155-156`).
Aqui tudo é dado do personagem, e habilidade nova é módulo (`extensibility.md:185-186`).

| Campo | Obrigatório | Significado |
|-------|:-----------:|-------------|
| `schema`, `api`, `id`, `name` | sim | como na fase |
| `sprites` | sim | caminho de `sprites.json` (seção 7) |
| `physics` | sim | grupos abaixo, todos em texto decimal múltiplo de 1/256 (3.6), na forma da resposta da Q4 (`docs/specs/player/physics-parameters.md:56-65`, aguardando a revisão da Gerente de Engenharia); os valores do Sonic original vêm da D3 (e), não deste documento |
| `hitbox` | sim | raios horizontal e vertical em pixels, em pé e rolando; o original guarda esses raios no slot do objeto (`extensibility.md:157`) |
| `animations` | sim | estado do núcleo para animação de `sprites.json`, por exemplo `"stand": "idle"`; a lista de estados é do núcleo |
| `abilities` | não | lista de referências: `core:<nome>` (habilidade pronta do núcleo) ou `content:characters/<id>#<nome>` (definida no módulo do próprio personagem) |
| `sounds` | não | efeitos por evento (`jump`, `hurt`...), referências `original:sfx/<nome>` |
| `module` | não | `abilities.ts`, habilidades em código, com as regras da seção 3.2 |

Campos de `physics`, a partir da Q4:

- **Trio por estado:** `normal` (obrigatório) e, opcionais, `speedShoes`, `water` e `super`, cada um com
  `topSpeed`, `acceleration` e `deceleration`. No original, esse trio é o único que mora em variáveis e é
  regravado ao pegar e perder o tênis, ao entrar e sair da água e ao virar e desvirar super
  (`docs/specs/player/physics-parameters.md:34-36`, `:58-59`).
- **Pulo** (`jump`): `velocity`, `waterVelocity` e, opcional, `superVelocity`; `releaseCap` e
  `waterReleaseCap` (limite da subida ao soltar o botão); `riseCap` (teto de subida fora do pulo). No
  original são constantes por personagem (`physics-parameters.md:46-48`, `:60-61`).
- **Rolar** (`roll`): `deceleration` e `minSpeed` (`physics-parameters.md:40-41`).
- **Fora do arquivo:** atrito no chão, velocidade máxima rolando, atrito rolando e aceleração no ar saem
  do trio por regra fixa (`physics-parameters.md:37-39`, `:43`, `:64-65`); gravidade, gravidade na água,
  arrasto do ar e fatores de rampa são do mundo, iguais para todos, e ficam no núcleo
  (`physics-parameters.md:44-45`, `:49-50`, `:62-63`). Deixar um personagem novo mudar essas regras é
  versão nova do esquema [dedução].
- Spin dash e queda da parede ainda estão sendo lidos na D3 (e) (`physics-parameters.md:51-52`).

```json
{
  "schema": "character@1",
  "api": "1",
  "id": "test-hero",
  "name": "Test Hero",
  "sprites": "sprites.json",
  "physics": {
    "normal": { "topSpeed": "5", "acceleration": "0.0625", "deceleration": "0.5" },
    "speedShoes": { "topSpeed": "10", "acceleration": "0.125", "deceleration": "0.5" },
    "water": { "topSpeed": "2.5", "acceleration": "0.03125", "deceleration": "0.25" },
    "jump": { "velocity": "7.5", "waterVelocity": "4", "releaseCap": "3", "waterReleaseCap": "1.5", "riseCap": "15" },
    "roll": { "deceleration": "0.125", "minSpeed": "0.5" }
  },
  "hitbox": { "standing": { "x": 8, "y": 18 }, "rolling": { "x": 6, "y": 13 } },
  "animations": { "stand": "idle", "walk": "walk", "roll": "spin" },
  "abilities": [ "core:spin-dash", "content:characters/test-hero#double-jump" ],
  "module": "abilities.ts"
}
```

O critério do EXT-04 pede um teste que meça a física diferente, como a altura do pulo
(`docs/PRODUCT.md:122`): por isso o impulso do pulo (`jump.velocity`) é dado lido pelo núcleo, nunca
constante no código; com a gravidade igual para todos, a altura do pulo muda só por esse campo [dedução].

## 6. Mecânica ou objeto (`object@1`)

No original, todo objeto ocupa um slot de 74 bytes com campos convencionados, a colisão de toque é um
tipo mais um de 64 tamanhos, há rotinas compartilhadas de sólido total ou só por cima e 8 níveis de
prioridade de desenho (`extensibility.md:196`, `:209`, `:214`, `:229`). Aqui o objeto declara o que
precisa.

| Campo | Obrigatório | Significado |
|-------|:-----------:|-------------|
| `schema`, `api`, `id`, `name` | sim | como na fase |
| `module` | sim | `object.ts`: início da instância e passo por quadro, com as regras da seção 3.2 |
| `sprites` | não | caminho de `sprites.json`; objeto invisível não precisa |
| `params` | não | parâmetros editáveis na fase: nome para definição com `type` (`int`, `fixed`, `bool`, `enum`, `ref`), `default`, e `min` e `max` ou `values`; é a "lista de parâmetros" do EXT-05 (`docs/PRODUCT.md:123`) |
| `state` | não | campos próprios de cada instância, nome para tipo (`u8`, `i8`, `u16`, `i16`, `i32` ou `fixed`); o núcleo aloca na carga (3.2) |
| `collision` | não | `touch`: `kind` (`none`, `enemy`, `hurt`, `item`, `special`), `width`, `height`; `solid`: `kind` (`none`, `all`, `top`), `width`, `height` |
| `render` | não | `priority` de 0 a 7 e `front` (sprite à frente dos planos de prioridade alta) |
| `lifecycle` | não | `respawn` (`always` ou `once`, como a tabela de respawn do original, `extensibility.md:205`) e `load` (`near-camera` ou `always`, `extensibility.md:201`) |

```json
{
  "schema": "object@1",
  "api": "1",
  "id": "bouncy-spring",
  "name": "Bouncy Spring",
  "module": "object.ts",
  "sprites": "sprites.json",
  "params": {
    "force": { "type": "fixed", "default": "10", "min": "1", "max": "16" },
    "direction": { "type": "enum", "values": ["up", "down", "left", "right"], "default": "up" }
  },
  "state": { "cooldown": "u8" },
  "collision": { "solid": { "kind": "all", "width": 32, "height": 16 } },
  "render": { "priority": 4 },
  "lifecycle": { "respawn": "always", "load": "near-camera" }
}
```

## 7. Arte e animação (`sprites@1`)

Usado por personagem e objeto. No original, cada quadro é uma lista de peças de até 4 x 4 tiles e o DPLC
copia para a VRAM só os tiles do quadro atual (`extensibility.md:163-164`); numa reimplementação a peça
pode ser a imagem inteira e o DPLC é desnecessário (`extensibility.md:180`, `:184`).

| Campo | Significado |
|-------|-------------|
| `palette` | 16 cores no espaço de 512 (3.6), a 0 transparente; uma linha de 16 cores por personagem, como no original (`extensibility.md:169`); mais cores, como as 32 do A.I.R. (`extensibility.md:183`), só numa versão nova do esquema (ADR-0024, Q3) |
| `legend` | opcional; padrão `.` = 0 e `g` a `u` = 1 a 15 (restrições da seção 3.7) |
| `frames[]` | `id`, `origin` (ponto de referência `x`, `y` dentro do quadro) e a arte: `rows` (grade da seção 3.7) ou `image` com `x`, `y`, `width`, `height` (PNG próprio, mesmas regras da seção 4.4, contra `palette`) |
| `animations[]` | `id`, `frames` (lista de `frame` e `duration` em quadros), `end` (`loop`, `stop` ou `{ "goto": "<id>" }`) e `speed` (`fixed` ou `ground-speed`, quando a duração acompanha a velocidade no chão) [dedução: o original interpreta scripts de animação por personagem, `extensibility.md:165`] |

```json
{
  "schema": "sprites@1",
  "palette": [ "#000000", "#242424", "#db4949", "#ffffff", "#ffb692", "#2449db", "#000000", "#000000",
               "#000000", "#000000", "#000000", "#000000", "#000000", "#000000", "#000000", "#000000" ],
  "frames": [
    { "id": "idle-1", "origin": { "x": 4, "y": 7 },
      "rows": [ "..hhhh..", ".hiiiih.", ".hijijh.", ".hkkkkh.", "..hllh..", ".hllllh.", "..h..h..", ".hh..hh." ] },
    { "id": "idle-2", "origin": { "x": 12, "y": 20 }, "image": "hero.png", "x": 0, "y": 0, "width": 24, "height": 32 }
  ],
  "animations": [
    { "id": "idle", "frames": [ { "frame": "idle-1", "duration": 30 } ], "end": "loop", "speed": "fixed" }
  ]
}
```

A arte em texto serve a sprites pequenos e a exemplos; arte maior vem em PNG próprio, pela lista de
exceções (ADR-0024, Q2). Arte gerada por IA continua dependendo da decisão do Rodolfo (item 9,
`docs/BRIEF.md:67`).

## 8. Registro (`registry@1`)

```json
{
  "schema": "registry@1",
  "levels": [ "test-level" ],
  "characters": [ "test-hero" ],
  "objects": [ "bouncy-spring" ]
}
```

Acrescentar um item é acrescentar o identificador na lista do tipo dele. O validador recusa item listado
sem pasta, pasta sem manifesto e identificador repetido.

## 9. Mensagens do validador (exemplos)

```
content/levels/test-level/level.json: /camera/maxX: expected an integer >= 0, got "wide"
content/levels/test-level/layout.json: /foreground/2: row has 31 cells, expected 32
content/levels/test-level/layout.json: /foreground/1: symbol "x" is not in the legend
content/levels/test-level/placements.json: /objects/0/type: unknown type "content:objects/bouncy-sprng"
content/levels/test-level/placements.json: /objects/0/params/force: "20" is above the maximum "16"
content/characters/test-hero/character.json: /physics/ground/acceleration: "0.1" is not a multiple of 1/256; nearest valid values are "0.09765625" and "0.1015625"
content/objects/bouncy-spring/object.json: /api: expects API 2, the engine provides API 1
content/registry.json: /objects/1: folder content/objects/lift/ has no object.json
content/levels/test-level/level.json: /music: "original:music/angel-island-1" needs the user's ROM
content/levels/test-level/palettes.json: /lines/0/1: "#203060" is not a Mega Drive color; each channel must be a level from the color table
content/characters/test-hero/sprites.json: /frames/1: hero.png pixel (12, 3) has color #ff0000, which is not in the palette
content/levels/test-level/level.json: /limits/dynamicObjects: 900 is above the engine maximum
```

## 10. Rastreabilidade

| Requisito | Onde este documento atende |
|-----------|----------------------------|
| EXT-03, fase nova como dados (`docs/PRODUCT.md:121`) | Seção 4 e registro da seção 8; início em `start`, fim por objeto |
| EXT-04, personagem como módulo isolado (`docs/PRODUCT.md:122`) | Seções 5 e 7 |
| EXT-05, mecânica registrada e documentada (`docs/PRODUCT.md:123`) | Seção 6 e `params` em `placements.json` |
| EXT-08, formatos versionados e validados (`docs/PRODUCT.md:126`) | Seções 3.4, 3.9 e 9 |
| EXT-09, reaproveitar o original por referência (`docs/PRODUCT.md:127`) | Referências `original:` (3.5) |
| EXT-11, pontos de extensão versionados (`docs/PRODUCT.md:129`) | Campo `api` (3.4) |
| EXT-13, conteúdo novo sem ROM (futuro, `docs/PRODUCT.md:131`) | Item sem referência `original:` não depende da ROM [dedução] |

## 11. Decisões e perguntas

| Id | Pergunta | Situação |
|----|----------|----------|
| Q1 | Layout em células de 16 px ou também chunks de 128 px? | Decidido: só 16 px na versão 1; chunks originais por referência numa versão 2 (ADR-0024, `docs/DECISIONS.md:767-768`) |
| Q2 | Arte maior que exemplo | Decidido: texto para exemplos; PNG próprio arquivo a arquivo pela lista de exceções com sha256, depois de revisão; arte por IA depende do Rodolfo (`docs/DECISIONS.md:769-771`) |
| Q3 | 24 bits ou 512 cores; mais de 16 por personagem? | Decidido: 512 cores e 16 por linha (`docs/DECISIONS.md:772-773`). Notação dos 8 níveis por canal (seção 3.6) é detalhe deste esquema, a confirmar pela Gerente de Engenharia |
| Q4 | Constantes de física do jogador por personagem e por estado | Respondida pelo Analista de Disassembly em `docs/specs/player/physics-parameters.md` (aguardando a revisão da Gerente de Engenharia); campos de `physics` da seção 5 ajustados a ela. Spin dash e queda da parede ainda na D3 (e) |
| Q5 | Pré-alocação para conteúdo novo | Decidido: padrão fixo do núcleo; `limits` até o máximo do núcleo (`docs/DECISIONS.md:774-775`) |
| Q6 | Forma dos esquemas | Decidido: objetos TypeScript em `src/core/api/schemas/`, validador próprio (`docs/DECISIONS.md:776-777`) |
| Q7 | Limites de sprite no conteúdo novo | Decidido: desligados no novo, ligados no original (`docs/DECISIONS.md:778-779`) |
| Q8 | Música nova | Decidido: só `original:` até o B-40 ter dono (`docs/DECISIONS.md:780`) |
| Q9 | Língua do nome exibido | Decidida pelo Rodolfo em 2026-10-17 (D-P7, `docs/PRODUCT.md:212`): `name` livre em UTF-8, na língua do autor; id, nomes de arquivo e mensagens em inglês; exemplos do kit em inglês. Continua aberta só a fonte (Q11) |
| Q10 | Ângulo calculado (`"auto"`) | Decidido: aceito no conteúdo novo (`docs/DECISIONS.md:781`) |
| Q11 | Acentos no nome exibido | Nova (pedido da Gerente de Projeto): a seleção de fase e de personagem é HTML com a fonte do sistema, que cobre acentos [dedução]. Se um nome for desenhado no canvas com fonte de pixel própria (como um cartão de título), o caractere que a fonte não tiver vira um símbolo de substituição e o validador avisa (aviso, não erro). Para a Gerente de Engenharia confirmar quando houver essa fonte |

## Histórico

| Data | Versão | Mudança |
|------|--------|---------|
| 2026-10-12 | 0.1 | Primeiro rascunho do B-51, antes do portão (Engenheiro de Plataforma Web) |
| 2026-10-17 | 0.2 | Decidido pela ADR-0024: células de 16 px, PNG pela lista de exceções, 512 cores com notação de 8 níveis, `limits`, esquemas em TypeScript, limites de sprite, música, ângulo `auto`; legenda padrão `g` a `u` e símbolos sem `a`-`f` por causa da regra de linhas só de hexadecimal; Q9 provisória (D-P7) e Q11 nova |
| 2026-10-17 | 0.3 | Q4 respondida: `physics` do personagem com trio por estado, pulo e rolar, sem derivados nem constantes do mundo; Q9 fechada pela D-P7 (nome livre) |
