# Batch 174 — Natural northern campaign continuation

## Scope
Core and existing tests are byte-identical to the Batch173 archive.
The new verification driver extends the horizontal pointer approach radius
from three to ten tiles. The reachable anchor at scene364 is x160 while
actor551 is at x164. The original engine validates the actual pointer target;
no collision rule, position, party state or flag is overridden.
Optional progress logging identifies script and battle boundaries.

## Verified progression
Six genuine checkpoint segments:
- p:364 -> frame9079
- t:542 -> frame9180
- t:551:0 -> ref339, 53 dialogues, 177 waits, record90 and item125, frame9221
- p:366 -> frame9381
- t:544,t:548 -> ORC7 and ORC31 victories; 26/32 actions, 851/1061 ticks,
  5/4 survivors, 40/65 money and 3/5 CP; frame9531
- p:105 -> scene105 (191,35), frame9544, four permanent party members,
  766 money, 95 CP, 46 bandages.

No injected stats, flags, items, teleport or assigned outcomes.
The distributed checkpoint is the actual stable scene105 pre-interaction state.

## Next boundary
Scene105 ref129 reaches the ORC19 request at CHNA1 offset35332.
A full attempt exceeded the execution limit; a bounded retry logged round20,
tick361 before timeout. The outcome remains unverified. This is not evidence
of an unknown opcode or a completed battle.

## Reproduction
Build core; run tools/verify-natural-middle-174.mjs with original-dir,
previous checkpoint, report path and the stage strings listed above.
Use each successful .continued.checkpoint for the next segment.
Resume the distributed checkpoint with:
--stage=t:542,inspect --dialogue-log --progress

## Validation
Core build passed, 994/994 offline core tests, 1205 imports, zero architecture
violations. Prior fixed 47 battle / 11 checkpoint / 23 reject evidence was not
rerun. No core change; no redundant standalone player build.
Full natural completion, ORC19 settlement, standard Vite/Vitest, browser E2E
and DOS differential remain unverified.
