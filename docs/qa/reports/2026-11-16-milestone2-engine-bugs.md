# Relatório de Divergência — Milestone 2 (Engine `src/core/`)

Data: 2026-11-16  
Autor: Engenheiro de Verificacao  
Especificações de referência: `docs/specs/objects/aiz1-badniks-damage.md`, `docs/specs/player/shields-powerups.md`, `docs/specs/RAM_MAP.md`.

---

## 1. Deflexão de projétil por escudo / Insta-Shield (`src/core/objects/stage-objects.ts:1691-1692`)

- **Sintoma observado em `VT-SP5` (`src/core/player/shields-powerups.test.ts`):**
  Ao colidir com a área de proteção de `48 × 48` px de um jogador com Insta-Shield (ou escudo) em `(500, 400)` com projétil em `(511, 400)`, `projectileHarmful[0]` foi zerado (`0`), mas `projectileXVel[0]` passou a `0` (esperado: `> 0`, magnitude `+$0800` = `2048` subpixels/quadro).
- **Causa raiz [dedução]:**
  `mulSigned16(cos, -0x0800)` retorna um produto assinado de **32 bits** (`(-256) * (-2048) = +524288 = 0x00080000`).  
  Em `src/core/objects/stage-objects.ts:1691-1692`, o cálculo usa `shiftRightArithmetic16(mulSigned16(...), 8)`, que chama `wrap16(0x00080000)` **antes** de deslocar 8 bits à direita (`src/core/fixed/fixed.ts:116-118`), truncando os 16 bits altos e produzindo `0`.
- **Correção esperada na engine:**
  Substituir `shiftRightArithmetic16` por `shiftRightArithmetic` nas linhas `1691-1692` de `src/core/objects/stage-objects.ts` (mesmo padrão usado em `src/core/player/jump.ts:77-78` e `bubbleShieldBounce`).
- **Nota adicional (`src/core/fixed/fixed.ts:239-245`):**
  `getArcTan` usa `Math.atan2` e `Math.round` dentro de `src/core/fixed/`. Embora permitido pela regra 4 da `ADR-0019`, recomenda-se avaliar tabela/aritmética inteira equivalente à rotina `GetArcTan` do original antes do lockstep com ROM.

---

## 2. Rebote vertical ao destruir badnik na mesma altura Y (`src/core/objects/stage-objects.ts:971`)

- **Especificação (`docs/specs/objects/aiz1-badniks-damage.md:276-277`):**
  - Se `player_y_vel >= 0` e `player_y_pos >= obj_y_pos`: subtrai `-$0100` de `player_y_vel`.
  - Se `player_y_vel >= 0` e `player_y_pos < obj_y_pos`: inverte `player_y_vel = -player_y_vel`.
- **Implementação atual (`src/core/objects/stage-objects.ts:971`):**
  Usa `else if (py <= entry.y)` em vez de `py < entry.y`, invertendo `yVel` mesmo quando `py === entry.y`.
- **Correção esperada na engine:**
  Alterar `py <= entry.y` para `py < entry.y`.

---

## 3. Alinhamento `src/core/state/schema.ts` × `docs/specs/RAM_MAP.md`

- `restart_level_flag` em `src/core/state/schema.ts:216` tem `size: 1` (8 bits), enquanto `docs/specs/objects/aiz1-badniks-damage.md:44` documenta `Restart_level_flag` (`$FFFE02`) como `16 bits, sem sinal`.
- `water_level` em `src/core/state/schema.ts:209` tem `signed: true`, enquanto `docs/specs/player/water-drowning.md:37` documenta `Water_level` (`$FFF646`) como `16 bits, sem sinal`.
- `docs/specs/RAM_MAP.md` ainda está com os `92` campos iniciais (`88` em lockstep) e precisa ser atualizado pelo Analista de Disassembly com as novas variáveis globais das 3 specs.
