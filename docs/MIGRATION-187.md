# Batch 187 — Jail companions, sewer discovery and Ninja Cat

## Natural continuation
Verified Batch186 archive and checkpoint SHA-256 and restored the
user-provided original CHS resource directory. No direct script request,
position/stat/item/flag injection, or assigned battle outcome.
Accepted stages (chain each stable .continued.checkpoint):

- `--stage=t:358,t:11,t:397,t:26,inspect --route-budget=200` -> scene552/frame30160, records [86], 4 completed root scripts.
- `--stage=b:337,inspect --route-budget=200` -> scene552/frame30171, records [86], 1 completed root scripts.
- `--stage=t:358,inspect --route-budget=200` -> scene531/frame30172, records [109], 1 completed root scripts.
- `--stage=p:553,inspect --route-budget=200` -> scene553/frame30217, records [109], 0 completed root scripts.
- `--stage=move:4:1,s:770,inspect --route-budget=200` -> scene553/frame30219, records [109], 2 completed root scripts.
- `--stage=p:555,inspect --route-budget=250` -> scene555/frame30295, records [109], 2 completed root scripts.
- `--stage=p:557,inspect --route-budget=250` -> scene557/frame30360, records [109], 0 completed root scripts.
- `--stage=p:564,p:568,p:573,inspect --route-budget=300` -> scene573/frame30521, records [109], 1 completed root scripts.
- `--stage=s:771,inspect --route-budget=200` -> scene573/frame30534, records [110], 1 completed root scripts.
- `--stage=p:574,p:567,p:563,p:558,p:556,p:554,p:532,inspect --route-budget=350` -> scene532/frame30899, records [110], 7 completed root scripts.
- `--stage=move:4:1,s:773,inspect --route-budget=150` -> scene532/frame30920, records [111], 2 completed root scripts.
- `--stage=p:590,inspect --route-budget=200` -> scene590/frame30948, records [111], 0 completed root scripts.
- `--stage=p:588,inspect --route-budget=200` -> scene588/frame30982, records [111], 0 completed root scripts.
- `--stage=move:4:1,s:774,inspect --route-budget=180` -> scene588/frame30984, records [111], 2 completed root scripts.
- `--stage=p:578,inspect --route-budget=400` -> scene578/frame31159, records [111], 6 completed root scripts.
- `--stage=move:4:38,inspect --route-budget=300` -> scene578/frame31193, records [111], 4 completed root scripts.
- `--stage=s:776,inspect --route-budget=180` -> scene578/frame31195, records [112], 1 completed root scripts.

Complete the three original jail conversations and revisit Zhang San,
whose dog Lightning identifies the secret passage. CHNA768 transitions
record86 ->109. Ordinary movement through sewer555,557,564,568,573
includes actual ORC78 victory. CHNA771 discovers the archaeologist's
notebook (original item91), adds task110; follow the original return
route through 574,567,563,558,556,554,532, including actual ORC76.
CHNA773 executes Shan Zha's release and Lion King's arrival, task111.
Street region774 resolves the misunderstanding and Zhenmeng offers
tutoring. Actual ORC106 on the route to the bridge is won. CHNA776
introduces the missing Cat King and Golden Battleship's opposition.
Ninja Cat joins and original task112 asks for Hunter's assistance.

## Battle evidence
ORC78: 92 actions/2486 scans, outcome2, 81 money/78 XP/10 CP,
five survivors. ORC76: 56 actions/1483 scans, outcome2,
36 money/44 XP/10 CP, five survivors. ORC106: 33 actions/1846
scans, outcome2, 50 money/22 XP/4 CP, two survivors.
No new battle semantics or story-specific branches. All genuine
actions and original rewards, ordinary carried bandages consumed.

## Driver and open observations
At sewer553 the initial position lies on region770. A naive zero-path
fallback steps east and exits instead. Step west once, approach region
again with original field input; event succeeds. Bridge578 ->524's
naive shortest route can enter east portal577 due to linear footprint
row behavior and adjacent regions. Explicit westward input avoids
the wrong portal, then original region776 completes. Add bounded
`move:direction:count` to the verification driver, with cardinal
direction and positive integer count checks. Existing runtime untouched.
Two rejected attempts retained in report, excluded from the accepted
chain. One decoded jail conversation (reference765) contains raw
bracketed byte tokens inside the dialogue. Exact original text/control
behavior and rendered fidelity are not closed; no speculative parser
patch made.

## Verification
1039 additional field frames, 1068 actual input calls,
34 completed root scripts, {'dialogue': 190, 'wait': 460, 'battle': 3} presentation events.
Final scene578 (40,9), frame31195, task112, money2991, CP160,
bandages4, first aid kits10, music box1, item91 notebook1. Three
resident members: Lele HP72/93, A-Kang63/80, Ninja Cat85/85.
17 accepted segments, two rejected navigation attempts. Three
independent scene-event replays produce identical stable checkpoints.
All 316 source/test files byte-identical to Batch186.
Core build and 1010 core tests pass, architecture 1207 imports zero
violations. Standard Vite typecheck lacks vite/client; Vitest cannot
execute. Player unchanged and not republished. Full natural completion,
browser E2E, complete fixed battle/map suite, DOS differential and
dialogue fidelity remain pending. No original EXE, assets or database
included in source release.
