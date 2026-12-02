# Batch 176 — Northern campaign, actual ORC9 timed victory

## Shared correction
Natural ORC20 failed in a phase11 stock action (item331) with Original action numeric profile/actor mismatch. A pending HP display commit during the approach changed the source HP before temporary slot allocation. Phase15Stock now binds the synthetic numeric validation carrier to the current numeric caster projection at allocation, checking its HP/maxHP against the live physical actor. The original 330D1 temporary slot stock inputs, geometry, action flags, release and transaction rollback are unchanged. The carrier HP is a modern consistency requirement rather than an additional native hit effect. The new regression reproduces the failure on the old core and passes on the corrected one. Updated opcode matrix source anchors.

## Natural campaign
Batch175 scene81/frame9669 -> scene417 via portal, actor546/ref121, actor652/ref132.
Actual ORC8 victory: 48 actions, 1100 main scans, 5 survivors, money104.
Temporary actor652 leaves as scripted; flag557 commits.
Portals414 and78 -> genuine frame9893 pre-ORC20 checkpoint.
Initial ORC20 attempt failed on stale phase11 HP carrier. Corrected core restored the real pre-contact checkpoint and actor473/ref130 won:
76 actions, 2635 scans, 4 survivors, money105, experience61, CP6, flags553/551.
Return via80/412. Original MAPW378 tests flags546/550/553/557, activates actor467 and writes162. Stable scene412/frame9998.
Actor467/ref133 reaches timed CHNA1 offset40000, ORC9, original counter600 and callback1013.
Initial driver stopped after callback when no actor was immediately ready. The corrected verification driver continues when the scan or presentation made progress, while retaining the blocked and no-progress guards. This is a driver correction, not a new game rule.
Natural callback at scan599, 123 commands, 68 inner frames, counter0, resumes. ORC9 actual victory: 69 actions, 2196 main scans, 4 survivors, money140, experience91. Task91 committed. Final scene412 (158,28), frame10060, money1299, CP115, 22 bandages, four party members, checkpoint exact roundtrip.
No injected stats/items/flags, direct teleport or forced result. Baseline prefix through scene78, corrected suffix thereafter; not a single complete replay on the final core.

## Reproduction
Build core. Use tools/verify-natural-middle-176.mjs with original-dir, prior checkpoint, output report and stage.
From Batch175 checkpoint, run p:417,inspect; t:546,inspect; t:652,inspect; p:414,p:78,inspect; t:473,inspect; p:80,p:412,inspect; t:467,inspect, using successive .continued.checkpoint files.
The timed continuation logs --progress callback and resume evidence. The distributed checkpoint is the actual final natural field state.

## Validation and limits
997 offline core tests; core TypeScript build; 47 fixed original battle commits; 11 field checkpoint roundtrips; 23 rejection tests; 1205 architecture imports zero violations; 185 original dispatch entries and 1313 IDA functions audited; standalone Build176 generated.
Standard Vite/Vitest, browser end-to-end, DOS differential and complete natural campaign remain unverified. The existing serial-host battle scheduler is not a claim of native concurrent timing parity. Earlier parts of this batch ran before the core fix.
