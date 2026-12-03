# Batch 186 — Angel's family, detective investigation and the jail

## Natural continuation
Verified Batch185 archive and checkpoint SHA-256. No gameplay state
injection or direct execution of a script reference. Only ordinary field
movement, pointer interaction, hard contact and original dispatch.
The following stages are accepted, in order:

- `--stage=t:10,inspect --route-budget=200` -> scene158/frame27661, records [104], 1 completed root scripts.
- `--stage=p:151,inspect --route-budget=250` -> scene151/frame27711, records [104], 0 completed root scripts.
- `--stage=s:746,inspect --route-budget=200` -> scene151/frame27712, records [104], 1 completed root scripts.
- `--stage=t:1593,inspect --route-budget=250` -> scene151/frame27713, records [104], 1 completed root scripts.
- `--stage=b:339,inspect --route-budget=200` -> scene151/frame27741, records [105], 5 completed root scripts.
- `--stage=t:372,inspect --route-budget=250` -> scene528/frame27742, records [106], 1 completed root scripts.
- `--stage=p:487,inspect --route-budget=250` -> scene487/frame27748, records [106], 1 completed root scripts.
- `--stage=p:485,p:481,s:110,p:477,p:202,inspect --route-budget=350` -> scene202/frame28029, records [106], 32 completed root scripts.
- `--stage=s:239,inspect --route-budget=500` -> scene202/frame28174, records [107], 25 completed root scripts.
- `--stage=p:222,p:300,p:344,p:364,p:366,p:521 --route-budget=800` -> scene521/frame29384, records [107], 118 completed root scripts.
- `--stage=p:516,p:421,p:454,inspect --route-budget=400` -> scene454/frame29709, records [107], 66 completed root scripts.
- `--stage=p:456,inspect --route-budget=200` -> scene456/frame29729, records [107], 0 completed root scripts.
- `--stage=p:460,inspect --route-budget=200` -> scene460/frame29751, records [107], 0 completed root scripts.
- `--stage=s:762,inspect --route-budget=180` -> scene460/frame29752, records [108], 1 completed root scripts.
- `--stage=p:529,inspect --route-budget=180` -> scene529/frame29754, records [108], 0 completed root scripts.
- `--stage=p:534,inspect --route-budget=250` -> scene534/frame29792, records [108], 0 completed root scripts.
- `--stage=p:536,p:540,p:546,inspect --route-budget=300` -> scene546/frame29877, records [108], 0 completed root scripts.
- `--stage=b:1733,inspect --route-budget=300` -> scene546/frame29926, records [106], 1 completed root scripts.
- `--stage=p:547,p:541,p:537,p:535,p:530,inspect --route-budget=400` -> scene530/frame30101, records [106], 0 completed root scripts.
- `--stage=p:461,p:457,p:455,inspect --route-budget=300` -> scene455/frame30155, records [106], 2 completed root scripts.
- `--stage=s:761,inspect --route-budget=250` -> scene552/frame30156, records [86], 1 completed root scripts.

Hospital: region746 introduces the argument. The ward is not entered by
walking through its blocked portal; actor339's original contact selects
754 and its original Angel scene. Record104 becomes105. Pointer interaction
with parent372 invokes747, including the family reconciliation, waking of
Zhenmeng, priest's conversation, dismissal of the teacher and return home.
Record105 becomes106. A-Kang rejoins naturally.

On Not-John's Road, region239 -> 503 -> 759 -> 663 introduces detective
Tommy via the original flag642. He joins, record106 becomes107.
Ordinary travel to Zhenmeng's house and study region762 opens the
secret stair, record107 becomes108. Follow the original sewer links
through 536, 540, 546. Actor1733's hard contact invokes763: the safe
cannot yet be opened, the investigation is deferred and record108
returns to106. This is an original narrative result, not a failure of
the engine's safe mechanism. Return to Good Morning First Road and
trigger761 with original flag647. The policeman detains the team,
Tommy escapes, and the original jail introductions complete.
Current record86 (陪大家聊聊天), scene552, (19,23), frame30156.

## Verification driver correction
At scene546 the non-visual mechanism has type16, GF0, field14=33531
(0x8000|763), field18=0. A pointer-only navigation attempt cannot select
a nonexistent frame. The original hard-contact owner is already
supported by the engine. The natural driver now checks the same
automatic/manual reference selection as scanFieldContact: field18
only when bit15 is set; otherwise field14. It sends real movement and
checks actual script completion. No source/runtime change. The
original failed church portal, unreachable sewer branch538, and
pointer navigation attempt are retained as rejected observations only;
none contributes to accepted frames. No collision or gate modifications.

## Results and scope
2496 additional field frames, 2746 input calls, 256 completed
root scripts, {'dialogue': 239, 'wait': 1111, 'movie': 1324} presentation events.
No battles in this segment. Final money2824, CP136, music box1,
bandage21, first-aid kit10; Lele HP93/93, level15. One active resident
party member after the original jail scene. Independent replays of
hard contact763 and jail transition761 produce byte-identical stable
checkpoints. 21 accepted segments, 3 rejected attempts.
All 316 source/test files byte-identical to Batch185.
Core TypeScript build and 1010 offline core tests pass; architecture
1207 imports, no violations. The standalone player is unchanged,
not rebuilt. Standard typecheck still lacks vite/client; standard
Vitest executable unavailable. Browser E2E, complete fixed battle/map
suite, DOS differential and full natural completion remain pending.
Reproduce with tools/verify-natural-middle-186.mjs, original game
directory, previous stable checkpoint, report output and the stages
above, chaining .continued.checkpoint. No original commercial
resources, EXE, reverse-engineering data or database in the release.
