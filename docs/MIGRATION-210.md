# Batch 210 — Pyramid victory and scripted spatial return

Baseline Batch209. All 216 production source files and the prior 208
driver are byte-identical. This batch changes the natural acceptance
driver and contracts, not the engine semantics.

## Actual natural continuation

Input is the stocked task151 checkpoint (scene1272/frame58162,
SHA-256 c608f4e18f74e3a9c22bd4810ecc605fc27a361d40e7967649c75004fab5ebbb). The previous 250-iteration cap was insufficient.
The new independent 210 driver keeps the old default of 250 and accepts
a validated `--battle-budget=N` (1..5000), optional `--battle-status`
witnesses, and explicit budget exhaustion before calling result().
The accepted ORC90 route uses budget1200, existing tactical and mountain
stock policy, and ordinary collision `b:6000`. The actual settlement
is outcome2, 305 actions / 8499 scans; 98 bandages and 15 first aid kits
consumed. Four survivors. No modified HP, flags, stock, position or result.

Manufacture rows2 and9: 99 bandages and 40 first aid kits. After 1600
ordinary idle frames, enter1280 and interact with actor6000.
Original script1407 grants item103 and installs record152 (51 waits,
21 dialogues). Follow original exits via1281/1273/1269/1271/1261/1253/
1247/1245/993; actual victories ORC89 and85. Execute region1405.
The automated long-range boatman pointer search fails due to route
reachability (preserved and excluded); ordinary left input move:4:65
reaches the original ambush, ORC58 (39 actions,1365 scans) wins.
Talk to boatman155; actual script consumes item103, plays first spatial
transfer, unlocks PDA dialogue/flags, rebuilds team, installs records
153/154 and transfers to scene987. 161 waits,65 dialogues. This proves
the original scripted spatial transfer, not free-choice PDA teleport UI.
A rejected manufacture quantity180 is also preserved, not counted.

## Actual verification

7/7 new natural contracts evaluated PASS, 6 exact adjacent checkpoint
links (plus original input hash), 4 actual wins, 462 battle actions,
13160 scans, 247 waits, 90 dialogues. 3 independent replays of the gem,
ambush and scripted return reproduce report and checkpoint bytes exactly.
Core compilation passed; 1061/1061 offline core tests, 26/26 coordinator
tests, 1221 architecture imports / zero violations with global TS linked.
Formal typecheck/build blocked by missing vite/client; npm test blocked
by unavailable Vitest (permission denied). The player is unchanged,
SHA-256 1f23946478e8505def0b3c8eab87dae63dd8aa743d29e52594af16a23a3a282f.
Browser result: {"status": "unverified", "returnCode": -15, "reason": "Browser probe interrupted before producing a result; current player is byte-identical to the previously verified Batch209 build."}.
Current manifest443 (all prior 436 retained), generated-seed plan valid.
No full443 run, no full7 independent replay, no DOS differential.
No independent validation of learned skills16/135 or interactive PDA
teleport selection; natural ending remains unverified.

## Continuation

Task153/154, scene987 (33,23), frame60283,
money5786, creative points542, 63 bandages, 48 first aid kits.
Checkpoint SHA-256 9caf4e4e6d1a482bf70b32489bd2a0f9672efb50bb1dd5771b0f8dd6aeb34200.
Next: actual farmland road / Pigu story, later Sirius and eruption/finale.
