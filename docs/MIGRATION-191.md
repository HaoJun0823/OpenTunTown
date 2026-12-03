# Batch191 — Local feedback: raw map anchors, phase11 physical stock, real script context

Baseline: Batch190, user's Windows report 246 entries (222 PASS, 1 FAIL,
9 PARTIAL, 5 BLOCKED, 5 INFO, 4 UNVERIFIED). This is a focused repair,
not the closure of every remaining defect.

## Context before opcode changes

Fourteen fixed CHNA references previously stopped on the scratch lookup
because their diagnostic seed lacked the actual recruited party. Two
menu references repeatedly chose a non-exit row. Replayed the eight
documented Batch159 context groups with original recruitment instructions
and real exit choice: 16 cases, 12 committed ends, 4 matching battle
requests (ORC7 and ORC53), 0 stops. No forced outcome and no raw scratch
bounds change. Original 415-reference test stays in the plan.

Single-member sustained finale remains an invalid/incomplete context
witness; full-party 190 diagnostic previously succeeded. Do not infer
generic slot190 off-map correctness or natural ending.

## Native raw map byte addresses

Original map position is a byte anchor (1C6B0); pixel X is the remainder
within a row multiplied by two, pixel Y is row quotient multiplied by
eight. 1D935/1D98A and 1D9C6..1DB42 operate on raw byte addresses,
1DC30 reads little-endian DWORD even at unaligned address.
Added bounded byte-anchor projection and DWORD reading, raw proximity
and direct movement, and renderer pixel projection. Kept aligned
movement and strict tile/path API. No arbitrary reads beyond decoded
cells, no rounding/fixing map source coordinates, no scene-ID exception.
Two actual scene1267/1291 cases (raw position4542, program73) now run
240 ticks and 49 moves each. Fixed MAPW contact suite: 40 actors,
2 battle requests, 0 stopped scripts, 0 blocked actors, 6 hidden
contacts. Three added core tests assert raw displacement, unaligned
collision bit and raw proximity. Exact all-DOS-memory behavior is not
claimed; unaligned occupancy write coverage remains bounded.

## Phase11 physical stock

31162 loads ORC power directly, 3239A chooses physical defense and
evasion when bit26 is set. Existing stock preparation must not use
normal attack addition or party critical draw. Admit the bounded
physical phase11 stock flag family, with optional self-target bit;
mixed elemental/recovery/status combinations remain guarded.
Two new unit tests verify numeric power, defense, evasion, RNG,
and rejected shapes. Actual phase11 action3/MAPZ7 selection, MP debit,
native temporary actor release and hit settlement now succeed.
72 action definitions: 68 executed, 4 unreferenced (4,6,48,95).
Retain PARTIAL on the full aggregate because the four are not executed.

## Action119 real context

The original action body addresses actors394 and397. Old two-slot
isolation lacks397. Actual ORC46/47, original enemy stock selection,
item183: 24 total phase15 stock actions, six action119 executions,
all with the original 397 type transitions 0 -> 7 -> 0 and numeric
hit. No fake actor inserted. Added explicit live-roster contract.
Old isolation diagnostics remain in plan and are not overwritten.

## Remaining work

Special ORC field38: native 2F823..2F833 tests bit2000 and marks
defeat flag on arrival/pose transition. 30EED..30F0D uses bit1000
to hide defeated actors in result processing. Full entry/result
and restore timing needs further verification; do not remove guard
or synthesize HP=0. Scene7 WSK frame index error persists.
621 header audit unchanged (617 field, 3 stopped, 1 battle pause).
Old isolation coverage, enemy-phase11/15, raw slot190 outside the
decoded map, scene738 context, and natural ending remain open.

## Verification and packaging

Core build, 1015 offline core assertions, 1207 architecture imports
with zero violations, native audit 185 dispatch entries / 1267
source references, 17 coordinator contract tests. New focused plan
12 entries: 9 PASS, 1 PARTIAL (four unreferenced), 2 INFO (battle
requests). Same 246 original entries retained; nine additional
contextual tests, total255. Full suite not rerun.
Natural189-01 replay and checkpoints188/189 pass, latest seed is
byte-identical across restore/export; no mainline advancement.
Independent player build passes. Standard vite/client unavailable;
Vitest executable unavailable; Windows full test remains pending.
Raw original assets, IDA exports, runtime caches, and checkpoint
files excluded from this release. Player issue format marker remains
169 for established fixture compatibility; artifact release is191.
