# Batch 207 — Return from Shangri-La and CHNA live field 26

Baseline Batch206. Actual task134/135 checkpoint, scene979/frame46016.
Original entry script654, resident363 dialogue656, tower region528 and
ORC52 complete the Shangri-La investigation, committing record136.
Use the actual manufacture menu (60 more bandages) and 1200 ordinary
field updates; the original ORC140 proximity encounter occurs during
this period and wins. Return through the original exit, ORC139/51,
cave/mountain routes and ORC135/127. The original forest exit gate
collision script commits records137/138 and returns to ghost courtyard.
Original region110 exits to bridge479. Talk to actor1794, actual
CHNA661, then exit to scene202. No injected flags, items, HP, locations,
or battle outcomes.

14 accepted natural stages, 13 exact adjacent checkpoint links, six
actual victories: ORC52 28 actions/714 scans, ORC140 48/1099,
ORC139 16/394, ORC51 73/1861, ORC135 35/851, ORC127 32/711.
Total232 actions/5630 scans, 663 wait,176 dialogue,373 movie,6
battle events. Endpoint scene202 (230,26), frame48868, task137/138,
money5656, CP391, party551/1 both full HP, bandages56, first aid4.
SHA-256 24c3b912e24eb068ebb0140ab706176a1e39629c0bc62dddd570de3210678c81.

## Native defect and bounded migration

Real CHNA6/46395, opcode0x15, operands [0x8000,26,0x800b,4].
Before repair the actual bridge script stopped with "Unverified CHNA
live field 26", after 32 wait and14 dialogue events. The EXE SHA-256
is the pinned original 1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d.

1F6FE..1F75C scans live AC99 in physical order and consumes the operand
after first/all selection. 1F7BC masks bit15. The recognized cases are
0,2,4,5,6,8,12,10,11,14,16,18,20. Field0x1A is not a recognized
live case. 1F8D7 tests bit14; it is clear, so the routine returns
at 1F8FB without a write. Therefore this specific live field is a
native ignored operand, not a packed-record offset26 or a new array
column. The production change admits this exact CHNA live field
(masked 0x1A), records `nativeNoop:true`, and preserves selected
actor state and path pool. Remote packed bounds, MAPW path, arbitrary
unverified live offsets, bit14 raw array writes and alias guards remain
unchanged. No generic unknown-opcode suppression.

Two new core tests verify first/all selection event, unchanged packed
records/actor/path state, rejected remote field26, rejected field24 and
bit14 selector, and continued subsequent CHNA flag write and commit.
The real bridge plot, replayed from the byte-identical pre-failure
checkpoint, now commits original interaction661 with 93 wait and18
dialogue events, then permits normal bridge exit. This is not a
general DOS memory emulator. Native registry statuses remain partial;
27 matrix and33 function registry source references relocated.

## Excluded exploration

Three attempts are excluded from the accepted lineage: a physically
blocked forest portal743 (requires original gate contact337), a blocked
bridge portal477 (requires original conversation), and the original
CHNA field26 failure. All actual errors are retained in the report;
no failed checkpoint is used as accepted continuation.

## Verification and handoff

Core compile and fallback tests1061/1061 (two additions), coordinator
26/26, architecture1221 imports zero violations, native registry audit,
generated-seed dependency graph and actual final browser import/save/
render/mobile check pass. Browser uses original CHS archive; no page
errors or external requests. Final source and player changed, unlike
Batch206. Manifest389 entries (+14). Existing acceptance contracts
unchanged except natural-ending manual description. Full389 acceptance,
formal Vite/Vitest, full DOS differential and genuine natural ending
remain open. Private checkpoint archive contains nine exact historical
181–189 seeds, Batch206 starting checkpoint, pre-bridge field26
regression seed and new task137/138 scene202 continuation. Original
commercial assets and generated private checkpoints are not included
in the source or repair overlay.

## Final patched route replay

All fourteen accepted stages were then replayed in sequence from the exact
Batch206 starting checkpoint on the final patched engine. All fourteen
reports satisfy the natural evaluator, and each checkpoint SHA-256,
committed script sequence, event counts, actual battle/skill outcomes,
menu operations and final structured state reproduce the accepted run.
This is an actual direct replay, not a complete 389-case coordinator run
or a rerun of all earlier history. The terminal checkpoint is identical.
