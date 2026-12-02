# Batch 170 — Enemy zero-power native action

## Scope
Continue the original natural route to ORC5 from Batch 169. Preserve the original action script, AI stock decision and transaction. Do not force a victory or manufacture quest items.

## Implemented
- Native phase 15 enemy direct stock action with zero base power, only inside the continuous native owner and effect bank. Positive-power, area, scripted physical and carry routes retain their existing guards.
- Native 0x3201D clears the FA marker; 0x32064–0x3206B returns at 0x3222E when effective power is zero, before the numeric hit callback.
- Run the actual CHNA body, frame callbacks and cleanup. Accept an empty numeric hit journal only for the supported zero-power route; reject unexpected numeric hits. The neutral action summary has zero amount and kind noop, not a synthetic hit.
- Add regression for HP preservation, no fabricated hit RNG, phase/lock cleanup and unsupported contexts.
- Add tools/verify-natural-grass-170.mjs with --witness-zero-power for an explicit, bounded natural witness. This mode stops after successful action cleanup and does not claim battle settlement.

## Observations
The reconstructed route completed 17 stages. Earlier stages used the baseline build; later stages used the patched build. This is not a single-build end-to-end final regression.
Natural stable road checkpoint: scene 307, frame 6656; two level-8 members, 581 money, 61 CP, 47 bandages.
ORC5: E1 (549), stock item 127, action 50, target P0; fourth action, 70 ticks. Stock 2 -> 1. 43 script callbacks and 43 global updates. Zero numeric hits, zero amount. RNG cursor 6352 -> 6368 reflects actual decision and frames. Pending action and locks cleared. The battle was intentionally not settled.

## Next native mechanism
Original item 124: combination of 122 and 123, level 5, flags 0x4060; action 48 phase 11, base power 1, impact GF 1455.
Native 0x3312C–0x331B1 checks the selected impact and target. For GF1455/560, set HP/maxHP to 5, clear resistance bit31 and enemy stock dword index3 (0x164F9). GF1359/364 sets HP/maxHP to 5 without those extra writes. The native rules are evidence-backed, not plot workarounds.
Original pending/display HP columns 0x12039 and 0x12359 are not reset by this branch; 0x32239 can commit pending HP to the current register. Do not collapse these states by clamping. Experimental implementation was withdrawn; it is not shipped in this batch.
The separate natural material route reached museum scene 329 at frame 6701, but the test expected actor 370 to be active and it was not. The cause could be route/context or a runtime defect; investigate the original activation conditions before modifying the engine. No quest materials awarded.

## Validation
986/986 offline core tests, core TS compile, 1205 architecture dependencies and zero violations, standalone player build. Standard typecheck blocked by missing vite/client, standard Vitest by permission error. Fixed-battle suite, map checkpoint suite, browser E2E and DOS differential not rerun. Natural full campaign and ORC5 victory remain open.
See docs/validation/natural-grass-170.json for actual results.
