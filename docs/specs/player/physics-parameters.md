# Jogador: parâmetros da física e de onde vem cada um

| Campo | Valor |
|-------|-------|
| Responde | Q4 de `docs/platform/CONTENT_SCHEMAS.md` (Engenheiro de Plataforma Web, ADR-0024) |
| Status | em especificação: lista de parâmetros e origem; os valores entram nas especificações do D3 (e) |
| Autor e data | Analista de Disassembly, 2026-10-17 |
| Jogo | S3&K (`sonic3k.asm`, configuração da ROM original; `docs/specs/SOURCES.md`, seção 2) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Dizer quais grandezas a física do jogador usa como parâmetros distintos e, para cada uma, se ela mora
numa variável de RAM que muda durante o jogo ou numa constante fixa dentro da rotina, e se varia por
personagem e por estado. Serve para fechar os campos do esquema `character@1`. Nenhum valor aparece
aqui: os valores entram com a especificação de cada rotina.

## Como o jogo organiza os parâmetros

- Cada personagem tem uma cópia própria das rotinas de física: rotinas de Sonic, de Tails e de
  Knuckles, chamadas pela tabela de modos de cada um (`sonic3k.asm:22064@73de97c`,
  `:26311@73de97c` e `:30509@73de97c`). Por isso uma constante "fixa na rotina" pode diferir de um
  personagem para outro; a tabela abaixo diz quando difere.
- Só três parâmetros moram em RAM: `max_speed`, `acceleration` e `deceleration`, um trio por jogador
  (o trio `_p2` é do jogador 2). O objeto do personagem aponta para o trio do seu jogador, e as
  rotinas leem o trio por esse ponteiro (`sonic3k.asm:21892@73de97c` e `:22464-22466@73de97c`).
- Os demais são constantes dentro das rotinas, às vezes com uma variante escolhida pelo estado
  (debaixo d'água, super), ou valores derivados do trio (o dobro, a metade).

## Parâmetros

| Parâmetro | Origem | Por personagem | Por estado | Quem grava ou onde está | Quem lê |
|-----------|--------|----------------|------------|-------------------------|---------|
| velocidade máxima (`max_speed`) | variável em RAM | valor inicial igual nos três | muda com tênis, água e super | criação do personagem (`sonic3k.asm:21950@73de97c`; Tails `:26153@73de97c`; Knuckles `:30401@73de97c`); tênis (`:22115-22122@73de97c`, `:40855@73de97c`); água (`:22261-22268@73de97c` e `:22289-22296@73de97c`; rotinas próprias de Tails e Knuckles); super (`:23542-23544@73de97c`, volta em `:23663-23665@73de97c`); modo competição por tabela (`:21508-21510@73de97c`, `:22140-22142@73de97c`) | andar no chão (`:22464@73de97c`), rolar (`:22960@73de97c`), controle no ar (`:23124@73de97c`) |
| aceleração (`acceleration`) | variável em RAM | idem | idem | os mesmos pontos da linha acima | andar (`:22465@73de97c`), rolar (`:22962@73de97c`), controle no ar (`:23125@73de97c`) |
| desaceleração (`deceleration`) | variável em RAM | idem | idem | os mesmos pontos | andar, ao apertar o lado oposto ao movimento (`:22466@73de97c`) |
| atrito no chão (sem direção apertada) | derivado: igual à aceleração atual | segue o trio | no super, troca por uma constante fixa | `:22708-22720@73de97c` | andar |
| velocidade máxima rolando | derivado: o dobro de `max_speed` | segue o trio | segue o trio | `:22960-22961@73de97c` | rolar |
| atrito rolando | derivado: metade da aceleração | segue o trio | no super, troca por uma constante fixa | `:22962-22966@73de97c` | rolar |
| desaceleração rolando (lado oposto) | constante na rotina | a conferir nas cópias de Tails e Knuckles | não | `:22969@73de97c` | rolar |
| velocidade mínima para continuar rolando | constante na rotina | idem | não | `:23012-23016@73de97c` | rolar |
| velocidade dada ao rolar forçado parado | constante na rotina | idem | não | `:23033@73de97c` | rolar |
| aceleração no ar | derivado: o dobro da aceleração | segue o trio | sem controle no ar depois de pular rolando | `:23125-23127@73de97c` | controle no ar |
| arrasto do ar | constante: fração fixa da velocidade X, aplicada só numa faixa fixa de velocidade Y de subida | a conferir | não | `:23170-23174@73de97c` | controle no ar |
| gravidade | constante na rotina de movimento comum a todos os objetos | não | debaixo d'água, uma segunda constante é descontada depois do movimento; gravidade invertida muda o sentido | `:36078@73de97c`; água em `:22390-22392@73de97c` e `:22447-22449@73de97c`; inversão por `reverse_gravity_flag` em `:36108-36110@73de97c` | modos no ar |
| impulso do pulo | constante na rotina de pulo | sim: Knuckles tem impulso menor; Sonic e Tails iguais | debaixo d'água, variante menor; super, variante maior só no Sonic | Sonic `:23342-23350@73de97c`; Tails `:28578-28581@73de97c`; Knuckles `:32494-32497@73de97c` | pulo |
| limite da subida ao soltar o pulo | constante na rotina | igual nos três | debaixo d'água, variante menor | Sonic `:23404-23407@73de97c`; Tails `:28635-28638@73de97c`; Knuckles `:32551-32554@73de97c` | altura do pulo |
| teto de velocidade de subida fora do pulo | constante na rotina | igual nos três | não vale durante o spin dash | Sonic `:23421-23425@73de97c`; Tails `:28655-28657@73de97c`; Knuckles `:32571-32573@73de97c` | altura do pulo |
| fator de rampa andando | constante na rotina | rotina comum, prefixo `Player_` [dedução pelo nome] | não | `:23861-23869@73de97c` | resistência da rampa |
| fator de rampa rolando | constante na rotina, reduzido a um quarto na subida | idem | não | `:23907-23930@73de97c` | resistência da rampa rolando |
| velocidade por carga do spin dash | a ler | a ler | a ler | `SonicKnux_Spindash` (`sonic3k.asm:23681@73de97c`) | spin dash |
| queda da parede e do teto por velocidade baixa | a ler | a ler | a ler | `Player_SlopeRepel` (`sonic3k.asm:23947@73de97c`) | todos os modos no chão |

Os números de linha sem arquivo são do `sonic3k.asm@73de97c`.

## Leitura para o esquema `character@1` [dedução]

- Variáveis por personagem com valor por estado: o trio velocidade máxima, aceleração e
  desaceleração, com um conjunto para o normal, um para o tênis, um para a água e um para o super.
- Constantes por personagem: impulso do pulo (normal, água e super), limite ao soltar o pulo (normal e
  água), teto de subida, desaceleração rolando, velocidade mínima rolando.
- Constantes do mundo, iguais para todos: gravidade, gravidade debaixo d'água, arrasto do ar,
  fatores de rampa.
- Derivados que o esquema não precisa guardar: atrito no chão, velocidade máxima rolando, atrito
  rolando e aceleração no ar saem do trio por regra fixa, salvo as constantes do super.

## Perguntas em aberto

1. As rotinas de água de Tails e de Knuckles (`Tails_Water`, `Knuckles_Water`) gravam os mesmos
   valores que as do Sonic? Leio no D3 (e).
2. As cópias de Tails e de Knuckles das rotinas de rolar e de controle no ar usam as mesmas
   constantes que as do Sonic? Leio no D3 (e).

## Fontes

- Clone `skdisasm@73de97c` (`docs/specs/SOURCES.md`), lido em 2026-10-17: `sonic3k.asm:21888-21990`,
  `:22064`, `:22100-22300`, `:22328-23460`, `:23540-23670`, `:23861-23947`, `:26141-26160`,
  `:28559-28660`, `:30389-30405`, `:32475-32575`, `:36072-36110`, `:40855-41000`;
  `sonic3k.constants.asm:669-671` e `:890-892`.
