# Batch 177 — Natural northern campaign conclusion

## Failure and native evidence
Batch176 natural checkpoint (scene412, frame10060, task91) reaches scene420
by ordinary portal input (frame10099). Original region CHNA reference134
requests ORC21 TS. The normal five-actor party wins in 107 actions / 3117 main
scans (money362, total XP74, CP10, five survivors). The initial run stops at
CHNA1 offset41420 on live follower behavior edit: the result owner guards
ordinary world services until 48. Subsequent native operands repeat the
same field12 clear for the other followers before 48 at 41450.

Native 1F824/1F82D writes D219; 1F833 clears E4D9/FAB9, releases the F479
busy byte and retains the descriptor. 34587 copies inverse-swapped party
columns through its restore, clears paths and resets equipment/GF without
replacing D219. The supported result route is deliberately limited to
current-map (8000), single existing follower lookup, field12 (u16).
Other selectors/actors/fields remain protected.

## Implementation
ChnaBattleSession stages result follower behavior edits keyed by original
party source slot, verifies actual active actor identity, and maps native
actor slots through the inverse party swaps. It isolates the native path
pool, releases the selected descriptor's busy byte and clears target/PC
projection. The descriptor is retained until restore. A numeric-only
session retains the same supported result field edit without claiming native
path evidence. ChnaWorldSession hands edits to 48/25 ordinary restoration.
MapwWorldRuntime validates unique follower bindings and preserves the live
field12 word; ordinary path reset and original roster defaults are retained.
No map, actor ID, encounter ID, story flag or campaign-specific bypass in
the core fix. Two new synthetic tests cover successful result mutation and
rejection of unsupported actor, all-match selector and field; actual ORC21
exercises the native action route.

## Natural verification
The corrected revision replays both segments; the portal segment's
checkpoint is byte-identical to the baseline checkpoint consumed by the
successful chase run. Both original ORC21 attempts have identical actual
battle reports. Corrected result script completes, including original party
departures and map transition. Final stable scene399 (167,26), frame10166,
record92, money1661, CP125, 14 bandages, two party members ID435/1 at level12.
Both segments roundtrip through normal field checkpoint export/restore.
No injected flags, stats, items, teleport or forced result. The initial
failure is retained in the validation report, not a playable save.

## Reproduction
Build core and run tools/verify-natural-middle-177.mjs with original-dir,
Batch176 checkpoint, output report and --stage=p:420,inspect. Continue
from its .continued.checkpoint using --stage=s:134,inspect --dialogue-log
--progress. The distributed checkpoint is the genuine stable final field
state. No original resources or full IDA export included in the archive.

## Regression and limits
999 offline core tests passed, core build passed, 47 fixed requests commit,
11 checkpoint roundtrips and 23 rejection cases, 1205 imports / zero
architecture violations, 185 dispatch entries / 1313 IDA metadata functions
audited, standalone Build177 built. Checkpoint regression means equal
replay behavior: diagnostic scenes702/738 still stop identically on the
existing slot190 search origin guard; it is not full map playability.
No standard Vite/Vitest, browser end-to-end or DOS differential rerun.
Complete natural campaign, full concurrent DOS timing and unreviewed
result-phase write selectors remain unverified.
