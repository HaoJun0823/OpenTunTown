# Batch 178 — Natural return of White Brow's faction and task94

## Scope
No existing runtime or test source changed. Continue the genuine Batch177
scene399/frame10166 checkpoint using original movement, region triggers and
pointer input. The new verification driver adds a read-only local portal
reachability diagnostic (`--stage=routes`), which uses the existing field
probe and region footprint rules. It is not a global pathfinding oracle.

## Accepted natural progression
Six complete, chained verification segments:
1. p:413,p:78,p:100,p:122,inspect -> scene122/frame10376.
2. p:367,p:365,p:513,inspect -> scene513/frame10784; original scene367 region357
   restores party member562 (土頭), four dialogues.
3. s:420,inspect -> scene513/frame10951. Original region420 reaches
   CHNAD entry1 (offset5237; record operations at 6789/6797), ten dialogues,
   task92 removed and task93 added. White Brow agrees to discuss rejoining.
4. p:514,inspect -> scene514/frame11118.
5. p:364,inspect -> scene364/frame11179.
6. t:551,inspect -> actual visible pointer target actor551, ref428.
   Seventy-two dialogues, thirty waits and 998 movie presentation events.
   Cat King attack, actor553 recruitment (迅猛龍), White Brow faction agrees
   to return to the dog camp. Original script commits task94 and transitions
   to scene154 (130,21), frame11320. Four active party members, money1661,
   CP125, fourteen bandages. White Brow is not inserted into the party.
The six accepted segments have 115 completed root script invocations,
including repeated ordinary region scripts, and 1154 additional field
frames. No battle occurs in this accepted lineage. All six terminal
checkpoints roundtrip byte-identically. The distributed checkpoint is the
genuine final state.

## Rejected routes / limitations
Initial route399->420 had no route found by the driver; route122->521 also
exhausted the route budget. Use the original alternative through scene367.
An attempt to leave scene513 east through526 repeatedly triggered region523
and ORC22 (four logged wins, one loss), then timed out. It is not part of
the accepted natural lineage. We restarted from the saved genuine scene513
post-conversation checkpoint and used the original west portal514. The
direct route from scene364 to366 also exhausted the driver budget. Actual
actor551 is present in scene364 and the correct interaction succeeds
without passing that portal. No conclusion that every unavailable portal
is a native-intended restriction or an engine defect; no collision,
condition or encounter guard was disabled.
The two successful prefixes to scene122 and scene364 were rerun separately
and produce byte-identical checkpoints to the earlier partial attempts.

## Reproduction
Build core; run tools/verify-natural-middle-178.mjs with original-dir,
the previous checkpoint, a report path, and each stage listed above:
--stage=p:413,p:78,p:100,p:122,inspect
--stage=p:367,p:365,p:513,inspect
--stage=s:420,inspect
--stage=p:514,inspect
--stage=p:364,inspect
--stage=t:551,inspect
Each segment consumes the previous .continued.checkpoint; use
--dialogue-log and optionally --progress for traces.

## Acceptance
999 offline core tests pass, core TypeScript build passes, 1205 static
imports / zero architecture violations. Existing src/ and tests/ files
are byte-identical to the released Batch177 archive. No redundant standalone
player: use Build177. The 47 fixed battles and map checkpoint suite were
not rerun; Batch177 results remain historical evidence. Full natural
completion, standard Vite/Vitest, browser end-to-end and DOS differential
remain unverified. No original assets or IDA export added to archive.
