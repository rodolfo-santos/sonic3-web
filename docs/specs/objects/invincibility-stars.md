# Objetos: estrelas de invencibilidade (`Obj_Invincibility`)

| Campo | Valor |
|-------|-------|
| Rotinas | `Obj_Invincibility` e laços (`sonic3k.asm:33791-33986@73de97c`), cálculo do deslocamento na órbita (`:33970-33978`); concessão em `Monitor_Give_Invincibility` (`:40939-40967`) |
| Dados | `General/Sprites/Shields/Map - Invincibility.asm` (`@73de97c`), arte `Invincibility.unc` (`Split/sk.txt:300@73de97c`) |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-20 |
| Complementa | `docs/specs/player/shields-powerups.md` (temporizador de 20 s) |
| Pedido de origem | Rodolfo, Plataforma Web #2 e Desenvolvedor de Engine |

## Resumo

São **8 estrelas**: quatro objetos, cada um desenhando dois sprites a meia volta um do outro. O primeiro objeto orbita o próprio Sonic. Os outros três orbitam pontos por onde o Sonic passou 3, 6 e 9 quadros antes, o que dá o efeito de rastro.

## Arte e mapeamento

- Arte **descomprimida**: início `$18A204`, fim exclusivo `$18A604`, 1024 bytes, 32 tiles de 4 bits por pixel (`Split/sk.txt:300@73de97c`). Vai de uma vez para a VRAM no tile `$079C` (byte `$F380`), a mesma área dos escudos, quando o objeto é criado (`sonic3k.asm:33796-33799`). Paleta linha 0. Prioridade `$80`. O bit de prioridade de tile **não** copia o do jogador.
- Mapeamento de 9 quadros (0 a 8; o 0 é vazio), uma peça por quadro, centrada na posição do sprite: quadros 1 e 2, 8 x 8 (tiles 0 e 1); 3, 4 e 5, 8 x 16 (tiles 2 a 3, 4 a 5 e 6 a 7); 6 e 7, 16 x 16 (tiles 8 a 11 e 12 a 15); 8, 32 x 32 (tiles 16 a 31). O número do quadro é, na prática, o tamanho da estrela.

## Quantidade e posição

- Quatro objetos, cada um com 2 sub-sprites (`mainspr_childsprites = 2`).
- **Objeto 0 (o primeiro):** centro da órbita = posição atual do Sonic (`sonic3k.asm:33868-33875`).
- **Objetos 1, 2 e 3:** centro da órbita = posição do Sonic **3, 6 e 9 quadros atrás**, lida do histórico de posições do jogador 1 (buffer circular de 64 entradas de 4 bytes, X e Y de 16 bits, uma por quadro, `Pos_table`, `Pos_table_index` sobe de 4 em 4) (`sonic3k.asm:33900-33910@73de97c`, `sonic3k.constants.asm:343`, `:381`). Mesmo para o jogador 2, o histórico usado é o do jogador 1.
- **Órbita:** cada sub-sprite fica a (x, y) = centro + deslocamento de um círculo de **raio 16 pixels** com 32 posições (11,25 graus cada), começando à direita e crescendo no sentido horário na tela. Valores aproximados: (16 cos θ, 16 sen θ), com Y para baixo. Os valores exatos são uma tabela de 32 pares do jogo (`sonic3k.asm:33980-34005`); a aproximação erra no máximo 1 pixel.
- O segundo sub-sprite fica no ângulo oposto (16 posições adiante).
- **Velocidade angular:** o objeto 0 avança 9 posições por quadro (`$12` em unidades de meia posição); os objetos 1 a 3 avançam 1 posição por quadro. Se o Sonic olha para a esquerda, o sentido inverte (`sonic3k.asm:33888-33892`, `:33943-33947`).
- **Fases iniciais** dos objetos 1 a 3: 0, 11 e 22 posições (`$00`, `$16`, `$2C` em unidades de meia posição) (`sonic3k.asm:33783-33790`).

## Animação (tamanho de cada estrela)

Quadro de cada sub-sprite a cada quadro de jogo, em ciclo:

| Objeto | Ciclo do primeiro sub-sprite | Segundo sub-sprite |
|--------|------------------------------|--------------------|
| 0 | 12 passos em seis pares: (8 e 5), (7 e 6), (6 e 7), (5 e 8), (6 e 7), (7 e 6) | usa o mesmo quadro que o primeiro |
| 1 | 10 passos: desce de 8 até 3 e sobe até 7 | o mesmo ciclo deslocado de meio ciclo (sobe de 3 até 8 e desce até 4) |
| 2 | 12 passos: desce de 8 até 2 e sobe até 7 | deslocado de meio ciclo (começa em 2) |
| 3 | 12 passos: desce de 7 até 1 e sobe até 6 | deslocado de meio ciclo (começa em 1) |

(`sonic3k.asm:34000-34020@73de97c`.) Um passo por quadro de jogo; os ciclos de 10 e 12 passos não se sincronizam com a órbita, que dá 32. As estrelas mais atrás no rastro são menores.

## Quando somem

A cada quadro, cada objeto se apaga se: o Sonic ou o Knuckles está em forma Super ou Hyper; o Tails está em forma Super; ou o bit de invencibilidade do jogador foi desligado (`sonic3k.asm:33851-33857`, `:33895-33901`). O bit é desligado quando o temporizador de 150 contagens (1 por 8 quadros, 1200 quadros, 20 s) chega a zero, ver `shields-powerups.md`. O objeto da estrela não conta tempo por si.

## Constantes

| Nome | Hex | Decimal | Unidade | Fonte |
|------|-----|---------|---------|-------|
| Início da arte | `$18A204` | 1614340 | byte | `Split/sk.txt:300@73de97c` |
| Tamanho da arte | `$400` | 1024 | bytes | derivado |
| Tile base | `$079C` | 1948 | tile (byte 62336) | `sonic3k.constants.asm:1436@73de97c` |
| Raio da órbita | `$10` | 16 | pixels | `sonic3k.asm:33980-34005@73de97c` |
| Passo angular, objeto 0 | `$12` | 18 (9 posições) | meia posição por quadro | `sonic3k.asm:33888@73de97c` |
| Passo angular, objetos 1 a 3 | `2` | 2 (1 posição) | meia posição por quadro | `sonic3k.asm:33943@73de97c` |
| Atraso entre objetos | `12` | 12 bytes = 3 quadros | bytes do histórico | `sonic3k.asm:33900-33908@73de97c` |
| Prioridade | `$80` | 128 | índice | `sonic3k.asm:33806@73de97c` |

Conversões: `printf '%d\n' 0x18A204 0x400 0x079C 0x12`.

## Vetores de teste sintéticos

| Caso | Entrada | Esperado |
|------|---------|----------|
| Objeto 0 | Sonic em (100, 200), ângulo inicial 0 | primeiro sub-sprite em (116, 200), segundo em (84, 200) |
| Rastro | Sonic correndo 4 pixels por quadro para a direita | centro do objeto 1 está 12 pixels atrás, o do 2 a 24, o do 3 a 36 |
| Giro | objeto 1, quadro 0 | avança 1 posição por quadro; volta ao início em 32 quadros |
| Fim | bit de invencibilidade desligado | os 4 objetos somem no mesmo quadro |

## Situação de jogo que exercita a rotina

Quebrar um monitor de invencibilidade na AIZ1 e correr: as estrelas giram à frente e formam um rastro de três grupos que encolhe.

## Pendências

1. Tabela exata de 32 posições do círculo: dado do jogo, a ler da ROM do usuário.
2. Comportamento do primeiro objeto, cujos dados de partida são lidos antes da primeira tabela (`sonic3k.asm:33810@73de97c`): não afeta o resultado, porque ele troca de rotina no mesmo quadro.
