# Batch 180 — Natural Cat King pursuit / result direction

## Natural continuation
Batch179 checkpoint hash verified, scene519, task94, frame11747.
Normal region1226 at scene519 runs ORC27: victory, 49 actions, 1046
scans, five survivors, money108, CP10. The scene518 portal and ordinary
pointer interaction with actor652 (CHNA437) run ORC28: victory, 48 actions,
1746 scans, four survivors, money105, CP3. The first steel run stopped
before ordinary restoration at CHNA4 offset10208 (15,8000,800A,652,4).
The corrected replay has an identical battle report and commits @@
with no forced result, injected flags/stats/items, or teleport.

## Native evidence and fix
Read actual LE code pages at 1F7BC, 1F866, 1F86F, 1F876 and 1C756:
mask field high bit, store full direction B5F9, call GF refresh; compare
B919 and clear EE39 when the direction changes. Add a transactional
direction/GF owner to the existing native result bank. Validate single
current-map selector and explicitly bound idle resident enemy; reuse
the existing GF runtime and retain result restoration protection.
No campaign-specific ID exception. Other result selectors remain
guarded. Two unit tests exercise direction refresh, same-direction
progression, direction-change restart, atomic rejection and numeric
source preservation.

## Reproduction
Build core. Use tools/verify-natural-middle-180.mjs with original-dir,
the genuine previous checkpoint, output report and these stages,
chaining each accepted .continued.checkpoint:
- s:1226
- p:518,inspect
- t:652,inspect
The first two stages ran on baseline, the final accepted steel replay
on the corrected build. The failure report is not a playable save.

## Validation
Final scene518 (166,28), frame11931, record94, money2046, CP103,
41 bandages, 10 first aid kits. 1002 offline core tests passed,
core compilation passed, 1205 architecture imports / zero violations,
standalone player built. Each accepted stable checkpoint roundtrips.
Standard Vite/Vitest, full fixed battle/map regressions, browser E2E
and DOS differential not rerun. First aid kits not used on this route.
Full natural campaign and complete native result-field coverage remain
unverified. Original resources and IDA export are excluded.
