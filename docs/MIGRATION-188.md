# Batch 188 — Normal restock and Hunter's rescue advice

## Natural continuation
Verified Batch187 archive and checkpoint SHA-256; recovered user-provided
CHS files. No direct script dispatch, injected stats, position or
inventory. Accepted stages, chaining each .continued.checkpoint:

- `--stage=make:2:60,inspect --route-budget=150` -> scene578/frame31195, records [112], 0 completed root scripts.
- `--stage=move:4:30,p:524,inspect --route-budget=300` -> scene524/frame31235, records [112], 7 completed root scripts.
- `--stage=p:522,inspect --route-budget=400` -> scene522/frame31250, records [112], 2 completed root scripts.
- `--stage=p:367,inspect --route-budget=800` -> scene367/frame31533, records [112], 277 completed root scripts.
- `--stage=p:365,p:363,inspect --route-budget=800` -> scene363/frame32024, records [112], 42 completed root scripts.
- `--stage=p:301,p:223,inspect --route-budget=800` -> scene223/frame32363, records [112], 146 completed root scripts.
- `--stage=p:201,inspect --route-budget=600` -> scene201/frame32593, records [112], 35 completed root scripts.
- `--stage=t:551,inspect --route-budget=200` -> scene201/frame32594, records [113, 114], 1 completed root scripts.

Actual PDA manufacture row2 quantity60 raises bandage count4 to64.
Money2991 and CP160 remain unchanged according to the original repeat
production rules. The player moves west along bridge578 into scene524,
then through 522,367,365,363,301,223,201. Original actor551 conversation
reference704 introduces Moses in Barrel Square. Task112 is replaced by
113 and114. No battle on this accepted segment. Ordinary field recovery
brings all three party members back to full HP.

## Verification and scope
1399 additional field frames, 1904 actual input calls, 510
completed root scripts, {'wait': 19, 'dialogue': 20} presentation events.
Final scene201 (1,26), frame32594, records113/114, money2991, CP160,
bandages64, first aid kits10, music box1, notebook1. Party Lele93/93,
A-Kang80/80, Ninja Cat85/85.
Two external execution deadlines affected longer diagnostic routes
(55 and26 seconds); they are excluded from accepted progression,
not diagnosed engine failures. The complete route is verified in
eight shorter accepted segments. Independent manufacture and Hunter
conversation replays produce byte-identical stable checkpoints.
All 316 source/test files remain byte-identical to Batch187.
Core TypeScript build,1010 offline tests,1207 architecture imports
without violations. Player unchanged and not rebuilt. Standard
typecheck lacks vite/client, Vitest cannot execute. Browser E2E,
DOS differential, complete fixed battle/map suite and natural ending
remain pending. The previous dialogue765 observation remains open.
Reproduce via tools/verify-natural-middle-188.mjs with original resource
directory, previous checkpoint, report path and the listed stage/budget.
No proprietary game resources or reverse-engineering export packaged.
