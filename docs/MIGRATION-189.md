# Batch 189 — Moses, mayor clues and old-base secret passage

## Natural continuation
Verified Batch188 archive and checkpoint SHA-256 and original CHS
resources. All accepted stages use original field movement, portal,
collision, pointer interaction and battle inputs. No injected stats,
items, flags, position, direct script request or assigned battle result.
Accepted stages, chaining each stable .continued.checkpoint:

- `--stage=p:202,inspect --route-budget=180` -> scene202/frame32595, records [113, 114], 1 completed root scripts.
- `--stage=p:222,p:300,inspect --route-budget=500` -> scene300/frame33141, records [113, 114], 66 completed root scripts.
- `--stage=p:344,inspect --route-budget=400` -> scene344/frame33168, records [113, 114], 27 completed root scripts.
- `--stage=p:513,inspect --route-budget=300` -> scene513/frame33289, records [113, 114], 22 completed root scripts.
- `--stage=p:526,inspect --route-budget=400` -> scene526/frame33584, records [113, 114], 17 completed root scripts.
- `--stage=p:577,inspect --route-budget=250` -> scene577/frame33602, records [113, 114], 5 completed root scripts.
- `--stage=p:579,inspect --route-budget=450` -> scene579/frame33898, records [113, 114], 42 completed root scripts.
- `--stage=t:29,inspect --route-budget=220` -> scene579/frame33913, records [114, 115], 4 completed root scripts.
- `--stage=p:582,inspect --route-budget=300` -> scene582/frame33952, records [114, 115], 8 completed root scripts.
- `--stage=p:595,inspect --route-budget=500` -> scene595/frame34202, records [114, 115], 5 completed root scripts.
- `--stage=p:597,inspect --route-budget=200` -> scene597/frame34235, records [114, 115], 0 completed root scripts.
- `--stage=s:1224,inspect --route-budget=200` -> scene596/frame34236, records [116], 1 completed root scripts.
- `--stage=p:1012,inspect --route-budget=250` -> scene1012/frame34306, records [116], 9 completed root scripts.
- `--stage=move:2:8,p:1007,inspect --route-budget=300` -> scene1007/frame34421, records [116], 23 completed root scripts.
- `--stage=p:368,inspect --route-budget=400` -> scene368/frame34450, records [116], 10 completed root scripts.
- `--stage=move:4:3,s:780,inspect --route-budget=200` -> scene368/frame34453, records [116], 3 completed root scripts.
- `--stage=p:593,inspect --route-budget=450` -> scene593/frame34462, records [116], 9 completed root scripts.
- `--stage=p:594,inspect --route-budget=180` -> scene594/frame34463, records [116], 1 completed root scripts.
- `--stage=b:337,inspect --route-budget=300` -> scene594/frame34565, records [117], 9 completed root scripts.
- `--stage=p:593,inspect --route-budget=250` -> scene593/frame34643, records [117], 8 completed root scripts.
- `--stage=move:6:80,inspect --route-budget=180` -> scene593/frame34719, records [117], 4 completed root scripts.
- `--stage=b:337,inspect --route-budget=250 --progress` -> scene189/frame34781, records [117], 2 completed root scripts.
- `--stage=t:1649,inspect --route-budget=200` -> scene189/frame34782, records [118], 1 completed root scripts.
- `--stage=p:197,inspect --route-budget=220` -> scene197/frame34788, records [118], 0 completed root scripts.

Travel via cake south road344, riverbank513, bridge526 and This Road577
to Barrel Square579. Original reference778 introduces Moses and Peanut;
both join, tasks114/115. On Old Master Road582, actual ORC95 victory:
41 actions/1050 scans, five survivors, 205 money,65 XP,10 CP.
Mayor office region1224 reveals pumpkin mask and red cape. Moses obtains
the scent and the journal becomes116.
Bubble Street1012 -> Circle Road1007 -> Demon Road368. CHNA780 gives
the tracking clue. The original old-base gate is approached by normal
collision, not forced portal traversal. Reference781 ->1239 completes
the discovery of the guarded base and reveals the dry well route.
Task117. Return to Ghost Cry Road593, split the longer journey into
ordinary eastward movement then well collision. Actual ORC102 victory:
90 actions/2208 scans, five survivors,190 money,69 XP,12 CP.
Reference782 executes the descent into scene189. Frog interaction783
updates task117 ->118. Enter the original passage scene197.

## Route diagnostics
The first Bubble Street shortest route entered shop1054 instead of
Circle Road1007. Move south eight input calls before navigating west;
the intended route then succeeds. The guarded base portal164 remains
blocked, as intended for this sequence; original hard contact337 selects
the guard scene. The initial long well approach exceeded an external
38-second subprocess deadline during ORC102; replay from the accepted
prior checkpoint in two shorter stages completed the actual battle
and descent. Two failed route attempts and one interrupted run are
excluded from the accepted progression totals. No source or collision
changes. The earlier dialogue765 presentation observation remains open.

## Results and verification
2194 additional field frames, 2469 actual input calls,
277 completed root scripts, {'wait': 360, 'dialogue': 65, 'battle': 2} presentation events.
24 accepted segments. Both actual battles won, total395 money,
134 experience,22 CP; 12 bandages consumed across the segment.
Final scene197 (54,13), frame34788, task118, money3386, CP182,
bandages52, first aid kits10, music box1, notebook1. Five resident
members, all alive. Lele70/96 (level16), A-Kang84/84 (level15),
Ninja Cat73/85, original IDs29 and1651 at60/80 and79/100 respectively.
The mayor investigation and frog dialogue independently replay to
byte-identical stable checkpoints. All 316 source/test
files remain byte-identical to Batch188. Core TypeScript compilation,
1010 offline core tests and 1207 architecture import checks pass.
No new engine patch or test is claimed. The player is unchanged.
Standard typecheck lacks vite/client; standard Vitest cannot execute.
Full natural ending, browser E2E, complete fixed battle/map suite,
DOS differential and exact dialogue fidelity remain pending.
Reproduce with tools/verify-natural-middle-189.mjs, original resource
directory, previous checkpoint, report path and the listed stage/budget.
No proprietary resources, EXE or reverse-engineering export packaged.
