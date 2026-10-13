# Prova A6: testes do exemplo da skill fixed-point-physics-ts no container

Gerada pelo Engenheiro de Verificacao em 2026-10-12, com `sh tools/proofs/skill-fixed-point.sh` no Mac (Docker 29.4.0), a partir do commit `29222c1` mais os arquivos ainda não commitados desta entrega. Código de saída do script: 0. Linhas `PROOF OK (fail, ...)` são erros injetados de propósito que a barreira recusou; `PROOF OK (pass, ...)` são casos que precisam passar. Os comandos e os erros injetados estão no script.

```text
== skill example: fixed.test.ts and determinism.test.ts in the Node 24.20.0 container
    v24.20.0
    extract-code-blocks: wrote fixed.ts, fixed.test.ts, determinism.test.ts to /tmp/fp
    ✔ same replay produces the same per-frame hashes (6.991236ms)
    ✔ a divergence injected at frame N is first seen at frame N (2.565091ms)
    ✔ wrap16 and wrap8 behave like 16-bit and 8-bit registers (0.888629ms)
    ✔ 32-bit arithmetic matches a BigInt reference (22.266068ms)
    ✔ plain * loses low bits where Math.imul does not (0.195302ms)
    ✔ arithmetic shift rounds toward minus infinity, division toward zero (0.134757ms)
    ✔ DIVS.W and DIVU.W match the reference, including overflow and negative remainders (16.23834ms)
    ✔ 8.8 speed aligns with a 16.16 position (0.132632ms)
    ✔ typed arrays wrap on store (0.105631ms)
    ℹ tests 9
    ℹ pass 9
    ℹ fail 0
PROOF OK (pass, exit 0): skill example: fixed.test.ts and determinism.test.ts in the Node 24.20.0 container
== mutation: mul32 with (a * b) | 0 instead of Math.imul
    extract-code-blocks: wrote fixed.ts, fixed.test.ts, determinism.test.ts to /tmp/fp
    ✔ same replay produces the same per-frame hashes (3.561351ms)
    ✔ a divergence injected at frame N is first seen at frame N (1.41499ms)
    ✔ wrap16 and wrap8 behave like 16-bit and 8-bit registers (0.716371ms)
    ✖ 32-bit arithmetic matches a BigInt reference (0.844419ms)
    ✖ plain * loses low bits where Math.imul does not (0.248596ms)
    ✔ arithmetic shift rounds toward minus infinity, division toward zero (0.160175ms)
    ✔ DIVS.W and DIVU.W match the reference, including overflow and negative remainders (18.622757ms)
    ✔ 8.8 speed aligns with a 16.16 position (0.121006ms)
    ✔ typed arrays wrap on store (0.106006ms)
    ℹ tests 9
    ℹ pass 7
    ℹ fail 2
    ✖ failing tests:
PROOF OK (fail, exit 1): mutation: mul32 with (a * b) | 0 instead of Math.imul
== mutation: arithmetic shift count without & 63
    extract-code-blocks: wrote fixed.ts, fixed.test.ts, determinism.test.ts to /tmp/fp
    ✔ same replay produces the same per-frame hashes (3.318797ms)
    ✔ a divergence injected at frame N is first seen at frame N (2.27541ms)
    ✔ wrap16 and wrap8 behave like 16-bit and 8-bit registers (0.481358ms)
    ✔ 32-bit arithmetic matches a BigInt reference (16.495232ms)
    ✔ plain * loses low bits where Math.imul does not (0.145258ms)
    ✖ arithmetic shift rounds toward minus infinity, division toward zero (0.618074ms)
    ✔ DIVS.W and DIVU.W match the reference, including overflow and negative remainders (14.222155ms)
    ✔ 8.8 speed aligns with a 16.16 position (0.150174ms)
    ✔ typed arrays wrap on store (0.118214ms)
    ℹ tests 9
    ℹ pass 8
    ℹ fail 1
    ✖ failing tests:
PROOF OK (fail, exit 1): mutation: arithmetic shift count without & 63
== mutation: DIVS.W remainder without sign
    extract-code-blocks: wrote fixed.ts, fixed.test.ts, determinism.test.ts to /tmp/fp
    ✔ same replay produces the same per-frame hashes (2.977655ms)
    ✔ a divergence injected at frame N is first seen at frame N (1.09214ms)
    ✔ wrap16 and wrap8 behave like 16-bit and 8-bit registers (0.541278ms)
    ✔ 32-bit arithmetic matches a BigInt reference (13.313901ms)
    ✔ plain * loses low bits where Math.imul does not (0.119465ms)
    ✔ arithmetic shift rounds toward minus infinity, division toward zero (0.086212ms)
    ✖ DIVS.W and DIVU.W match the reference, including overflow and negative remainders (0.722413ms)
    ✔ 8.8 speed aligns with a 16.16 position (0.080796ms)
    ✔ typed arrays wrap on store (0.062503ms)
    ℹ tests 9
    ℹ pass 8
    ℹ fail 1
    ✖ failing tests:
PROOF OK (fail, exit 1): mutation: DIVS.W remainder without sign

skill-fixed-point: all proofs confirmed
```
