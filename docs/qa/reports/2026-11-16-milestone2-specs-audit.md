# Auditoria das Especificações e Plano de Verificação do Milestone 2

Data: 2026-11-16  
Autor: Engenheiro de Verificacao  
Escopo: `docs/specs/objects/aiz1-badniks-damage.md`, `docs/specs/player/shields-powerups.md`, `docs/specs/player/water-drowning.md`, `docs/specs/INDEX.md`, `docs/specs/RAM_MAP.md`, `src/core/state/schema.ts`, `tests/harness/` e `tools/check/run.ts`.

---

## 1. Auditoria de Sala Limpa e Integridade (Container `dev`)

Comandos executados dentro de `docker compose run --rm dev`:

1. `sh .agents/skills/clean-room-spec/scripts/check-spec.sh docs/specs/objects/aiz1-badniks-damage.md docs/specs/player/shields-powerups.md docs/specs/player/water-drowning.md docs/specs/INDEX.md`
   - Resultado: código de saída `0`, saída vazia (0 achados de mnemônicos 68000, registradores, imediatos `#$`, rótulos genéricos ou blocos assembly).
2. `node tools/ip-check/cli.ts`
   - Resultado: `ip-check: 308 file(s) scanned, 0 blocked, 0 allowed` (código `0`).
3. `node tools/harness/ram-map.ts`
   - Resultado: `ram-map: 7 group(s), 92 field(s), 88 compared in lockstep, 0 error(s)` (código `0`).

---

## 2. Auditoria de `src/core/state/schema.ts`, `RAM_MAP.md`, `tests/harness/` e `tools/check/run.ts`

1. **`tools/check/run.ts`:**
   - `TEST_ROOTS = ['src', 'content', 'web', 'tools', 'tests']` descobre automaticamente qualquer arquivo `*.test.ts` em `src/core/` e `tests/harness/`. Nenhum ajuste estrutural necessário.
2. **`tests/harness/player-determinism.test.ts` e `tools/harness/determinism.ts`:**
   - Consomem `STATE_FIELDS` de `src/core/state/schema.ts` dinamicamente e exigem `TOTAL_STATE_SIZE === 256` bytes com serialização little-endian (`ADR-0019`, regra 4).
   - Os novos offsets adicionados em `src/core/state/schema.ts` ocupam os bytes `220..248` (dentro do limite de `256` bytes, sem colisão com os bytes globais `0..71` nem com os slots dos jogadores `72..145` e `146..219`).
3. **Divergências de contrato encontradas entre `schema.ts`, `RAM_MAP.md` e as 3 novas specs (para alinhamento antes do lockstep com ROM):**
   - `docs/specs/RAM_MAP.md` permanece na versão inicial com `92` campos (`88` em lockstep) e ainda não inclui as novas variáveis de RAM descritas nas 3 specs (`Score`, `Next_extra_life_score`, `Chain_bonus_counter`, `Water_level`, `Mean_water_level`, `Target_water_level`, `Water_speed`, `Water_entered_counter`, `Water_full_screen_flag`, `Water_flag`, `Saved_X_pos`, `Saved_Y_pos`, `Extra_life_flags`, `Time_over_flag`, `Restart_level_flag`, `Deform_lock`).
   - Em `src/core/state/schema.ts`, `restart_level_flag` está declarado com `size: 1` (8 bits), enquanto `docs/specs/objects/aiz1-badniks-damage.md:44` documenta `Restart_level_flag` (`$FFFE02`) como `16 bits, sem sinal`.
   - Em `src/core/state/schema.ts`, `water_level` está declarado com `signed: true`, enquanto `docs/specs/player/water-drowning.md:37` documenta `Water_level` (`$FFF646`) como `16 bits, sem sinal` (sem impacto para valores positivos como `1120` ou `1284`, mas relevante para paridade bit a bit de lockstep).
   - Campos auxiliares de motor/HUD em `schema.ts` (`drown_countdown_number`, `insta_shield_timer`, `water_air_sub_timer`, `routine_timer`, `drown_sub_phase`, `death_sfx_kind`) representam estado interno do motor/HUD sem correspondência direta 1:1 com um endereço único no `RAM_MAP.md` (deverão ser marcados como `lockstep: não` ou mantidos fora da comparação direta de RAM 68000 quando houver ROM).
   - `getArcTan` em `src/core/fixed/fixed.ts` usa `Math.atan2` e `Math.round` dentro da área permitida `src/core/fixed/` (`ADR-0019`, regra 4); para paridade bit a bit com o 68000 no lockstep futuro com ROM, recomenda-se substituir por tabela/aritmética inteira equivalente à rotina `GetArcTan` da spec.

---

## 3. Matriz de Cobertura dos 15 Vetores de Teste (Milestone 2)

| Vetor | Spec de origem | Comportamento crítico verificado |
|---|---|---|
| `VT-BD1` | `aiz1-badniks-damage.md` | Destruição de badnik rolando/atacando, rebote vertical (`-y_vel`, `+100` se subindo, `-100` se `y_pos >= obj_y_pos`), `Chain_bonus_counter` (`100 -> 200 -> 500 -> 1000` e `10000` no 16º), reset ao tocar o chão |
| `VT-BD2` | `aiz1-badniks-damage.md` | `HurtCharacter`: com escudo remove apenas escudo (`&= $8E`) e preserva anéis; sem escudo e `ring_count > 0` chama `spillRings` e zera `ring_count` e `extra_life_flags`; recuo `±$0200 / -$0400` (ar) ou `±$0100 / -$0200` (água), gravidade `+$0030` / `+$0010`, invulnerabilidade `120` quadros no golpe e ao pousar |
| `VT-BD3` | `aiz1-badniks-damage.md` | `Obj_Bouncing_Ring`: até `32` anéis em pares simétricos (`$0400` e `$0200`), gravidade `+$0018`, quique de `75%` a cada 8 quadros (`-(y_vel - (y_vel >> 2))`), duração `255` quadros, bloqueio de recoleta com `invulnerability_timer >= 90` |
| `VT-BD4` | `aiz1-badniks-damage.md` | `Kill_Character` (sem escudo e `ring_count == 0` ou por `Obj_Spikes`): `player_routine = 6`, `player_anim = $18`, `y_vel = -$0700`, `x_vel = 0`, `art_tile |= $8000`, queda sob `+$0038`, decremento de `life_count` ao cruzar `cameraY + 256`, `routine = 8`, espera `60` quadros e `restart_level_flag = 1` (ou Game Over com `life_count == 0`) |
| `VT-BD5` | `aiz1-badniks-damage.md` | `GiveRing` + `HUD_AddToScore`: 1-UP em `100` e `200` anéis (`Extra_life_flags` `$02`/`$04`), reset de `Extra_life_flags` ao perder anéis, 1-UP a cada `5000` (`50.000` pts) e saturação em `999` anéis / `999999` dezenas de pontos |
| `VT-SP1` | `shields-powerups.md` | `Obj_Monitor` subtipos `1..8`: sólido andando, quebra rolando com rebote, `1` (+1 vida), `2` (Eggman = `HurtCharacter`), `3` (+10 anéis com `giveRing`), `4` (Speed Shoes 1200q + `$0C00/$0018/$0080`), `5/6/7` (escudos exclusivos `&= $8E`; Bubble restaura `air_left = 30`), `8` (Invencibilidade 1200q) |
| `VT-SP2` | `shields-powerups.md` | Fire Shield Dash: `player_jumping == 1`, `y_vel >= -$0400`, `double_jump_flag == 0`, A/B/C -> `x_vel = ground_vel = ±$0800`, `y_vel = 0`, `hScrollFrameOffset = $2000`, limpa `STATUS_ROLL_JUMP`; dissipação ao entrar na água |
| `VT-SP3` | `shields-powerups.md` | Lightning Double Jump (`y_vel = -$0580`, `player_jumping = 0`) + atração magnética na janela `±64` px com aceleração `$0030` (a favor) e `$00C0` (4× contra a velocidade); dissipação ao entrar na água |
| `VT-SP4` | `shields-powerups.md` | Bubble Shield Bounce: descida `x_vel = ground_vel = 0`, `y_vel = +$0800`; ao tocar solo plano, quique `-$0780` (ar) / `-$0400` (água), `STATUS_IN_AIR \| STATUS_ROLLING`, `player_jumping = 1`, `double_jump_flag = 0` (permite quiques consecutivos) e imunidade ao afogamento |
| `VT-SP5` | `shields-powerups.md` | Insta-Shield (`status_secondary` sem escudo/invencibilidade): `double_jump_flag = 1` por `6` quadros -> `2`, caixa expandida `48×48` px (`±24` px) destrói badnik fora da caixa normal sem ferir o jogador e rebate projéteis; temporizadores de Invencibilidade e Speed Shoes caem a cada 8 quadros |
| `VT-WD1` | `water-drowning.md` | `Sonic_Water` entrada (`player_y_pos > water_level`): `STATUS_UNDERWATER`, `air_left = 30`, `max_speed = $0300`, `accel = $0006`, `decel = $0040`, `x_vel >>= 1`, `y_vel >>= 2` (aritmético com sinal) |
| `VT-WD2` | `water-drowning.md` | Pulo e gravidade subaquáticos: impulso `-$0380`, corte de soltar botão `-$0200`, gravidade aérea líquida `+$0010` (`$38 - $28`) |
| `VT-WD3` | `water-drowning.md` | `Sonic_Water` saída (`player_y_pos <= water_level`): limpa `STATUS_UNDERWATER`, `air_left = 30`, restaura `$0600/$000C/$0080`, dobra `y_vel <<= 1` limitado a `-$0400` |
| `VT-WD4` | `water-drowning.md` | `Obj_Bubbler`: bolha grande madura na caixa `[-16, +16) × (0, +16)` restaura `air_left = 30`, `drownCountdownNumber = -1`, zera velocidades, `player_anim = $15`, `player_move_lock = 35`, desenrola (`19×9`, `y_pos - 5`); Bubble Shield ignora a bolha |
| `VT-WD5` | `water-drowning.md` | Contagem regressiva de `air_left` de `30` a `0` a cada `60` quadros (`25, 20, 15`, `12` e números `5..0`), underflow em `0` após `1860` quadros aciona `Sonic_Drowned` (`player_anim = $17`, `object_control = $81`, afunda com `+$0010` por `120` quadros, `-1` vida e reinício / Game Over) |
