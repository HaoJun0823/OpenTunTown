# Batch 179 — Cat King pursuit and lifetime production counter

## Accepted natural continuation
From the genuine Batch178 checkpoint, scene154/frame11320/task94:
- t:545 -> original ref429, ORC23 victory (48 actions, 1258 main scans,
  five survivors, 108 money, 77 XP, 7 CP), frame11329.
- p:521 initially reaches route-budget limit after ORC39 victory (37 actions,
  1095 scans, four survivors, 82 money, 58 XP, 6 CP). Genuine stable
  partial checkpoint scene154/frame11479 roundtrips. Resume with increased
  route budget to scene521/frame11508.
- p:523 -> frame11522; b:337 triggers original collision ref430, eight
  dialogues and twenty waits, frame11570. Failed actor392 approach was
  discarded; no barrier was disabled.
- p:524,t:8000 -> ref433, forty dialogues, 236 waits, ORC24 victory
  (109 actions, 3719 scans, two survivors, 238 money, 98 XP, 10 CP).
  Two party members have HP0. Stable frame11694. No injected outcomes.
- p:519 -> prayer road, frame11702.
- Ordinary PDA menu: allocate group0 3,20,35 CP (58 total);
  manufacture 29 bandages and ten first aid kits, first kit fee256.
  Field frame held; true bag, research, cost and checkpoint commit.
- t:8000 -> original ref435, six dialogues, 51 waits, no battle (daytime);
  next clue points east. Both low-HP party members are at 7 HP after
  actual field movement. No first aid kit used in battle in this batch.
- Additional normal manufacture of twenty bandages on corrected core.

Final scene519 (47,11), frame11747, task94, 1833 money, 90 CP,
49 bandages, ten first aid kits. Four members. 427 additional field
frames, 222 completed script invocations, three natural victories.
All accepted stage checkpoints use real field export/restore. The
road segment is a stable partial result, not a completed route attempt.

## Shared production correction
On the genuine late-campaign checkpoint, repeat history row2 had count99
but only 29 bandages in inventory. The old catalogue rejects another
manufacture with 'Repeat production history cap'. Native 277FB tests
the produced bit at 6E0F5; 27807 tests price bit15, 27817 zeroes repeat
fee, 27821 jumps to 27882 without reading initial materials. Original
production history is a bitset, not a lifetime count. The modern
audit count must not share the inventory stack cap.
PdaDevelopment permits uint32 cumulative metadata counts, with overflow
guard, keeping batch quantity and bag cap99, price/material and
transaction checks unchanged. This is a storage safeguard rather
than a native lifetime restriction. No checkpoint format change.
A new regression verifies production beyond a full historical stack
after consumption, inventory cap and malformed audit-count rejection.
Actual normal manufacture from the genuine checkpoint succeeds:
count99->119, bag29->49, no money/CP/frame change, exact checkpoint roundtrip.
The same menu preparation on the baseline had an identical checkpoint
when rerun with the final verification driver before the core fix.

## Reproduction
Build core; use tools/verify-natural-middle-179.mjs with original-dir,
previous checkpoint, output report and stage. Chain the actual
.continued.checkpoint (and for the first p:521 attempt, .partial.checkpoint).
Stages:
t:545,inspect
p:521,inspect (default route budget150, expected partial)
p:521,inspect --route-budget=1000
p:523,inspect
b:337,inspect
p:524,t:8000,inspect
p:519,inspect
dev:0:3,dev:0:20,dev:0:35,make:2:29,make:9:10,inspect
t:8000,inspect
make:2:20,inspect (corrected core)
Use --dialogue-log / --progress for live evidence. Menu and route budget
operations belong to the verification driver, not campaign logic in core.
The distributed checkpoint is the genuine corrected final field state.

## Validation and limits
1000 offline core tests pass, core TypeScript build, 1205 architecture
imports / zero violations, standalone Build179 generated. Standard
typecheck missing vite/client, standard Vitest absent. Fixed battle
and map checkpoint suites, browser E2E and DOS differential not rerun.
All accepted natural stages before additional production ran on the
baseline; final production and roundtrip ran on the corrected core.
Complete natural campaign and actual first-aid usage on this natural
route remain unverified. Original resources and full IDA export not
added to the source archive.
