# Batch 175 — Natural ORC19/34 and path-pool copy optimization

## Symptom and scope
Batch174 timed out during natural ORC19 at scene105. The unchanged baseline
now completed the fight; no missing opcode was identified in this route.
CPU profiling indicated generic structured serialization of the path pool
in repeated world and battle-map transactions as an avoidable cost.

## Implementation
OriginalPathPool.copyOriginalPathPool explicitly copies the sparse native
buffer records and their numeric arrays. It preserves allocation/busy state,
relative cursors, absent slots, failed allocations and all 500 residual bytes
of released buffers. No sharing of mutable byte arrays is introduced.
Use this operation in map-world draft copying, battle path-pool staging
and pool reset. This is a modern representation optimization, not a new
native semantic claim. Two new unit tests cover copy equality, isolation,
cursor advancement, release and reallocation. Existing game rules unchanged.

## Natural campaign
Restore Batch174's scene105/frame9544 checkpoint, normal pointer interaction
actor542/ref129, ORC19 actual victory: 83 actions, 2543 main scans, 4 survivors,
83 money/66 experience/7 CP; stable scene105/frame9581.
Use portals473 and81, naturally encounter ORC34: 49 actions, 1564 scans,
4 survivors, 101 money/48 experience/7 CP. Stable scene81/frame9668.
Normal actor551 interaction, ref131, 17 original dialogues; flag1017 committed.
Final stable scene81 (196,35), frame9669, record90, 950 money, 109 CP,
37 bandages, permanent party levels 10/8/9/10 (source roster order).
125 additional ordinary field frames, 32 completed script invocations.
No injected actors, attributes, inventory, flags or outcomes.
All three complete segments rerun on the optimized engine from the same
initial checkpoint. Reports and serialized checkpoints are byte-identical
(or JSON-value-identical for reports) across implementations.
The distributed handoff is the optimized final checkpoint.

## Performance measurement
Single CPU-profiled Node process run per implementation, same input and
route t:542,inspect: 38.159s vs 29.053s, elapsed reduction
23.9%. Includes startup/resource parsing, battle and
save verification. Not a repeated controlled benchmark, browser FPS, or DOS
timing evidence.

## Reproduction
Build core. Run:
```
node tools/verify-natural-middle-175.mjs "$T" "$S174" "$R/orc19.json" --stage=t:542,inspect --dialogue-log --progress
node tools/verify-natural-middle-175.mjs "$T" "$R/orc19.json.continued.checkpoint" "$R/haha.json" --stage=p:473,p:81,inspect --dialogue-log
node tools/verify-natural-middle-175.mjs "$T" "$R/haha.json.continued.checkpoint" "$R/hunter.json" --stage=t:551,inspect --dialogue-log --progress
```
To compare with Batch174, use the same driver on its compiled core and compare
reports/checkpoints. Node --cpu-prof records process time and hotspots.

## Acceptance and limitations
996 offline core tests passed, core TypeScript build, 47 fixed original
battle requests committed, 11 checkpoint roundtrips, 23 invalid checkpoint
rejections, 1205 architecture imports / zero violations, 185 dispatch entries
and 1313 IDA metadata functions audited. Standalone Build175 built.
Full standard TypeScript/Vite build and Vitest unavailable (missing
vite/client and vitest); browser E2E and DOS differential not rerun.
No complete natural campaign yet. Exact DOS concurrent scheduling still
unverified. No original binary assets or full IDA export in source archive.
