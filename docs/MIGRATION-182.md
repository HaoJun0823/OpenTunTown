# Batch 182 — Natural post-unification patrol and school consultation

## Accepted natural route
Verified Batch181 checkpoint SHA-256; scene156/frame11990, records127/128.
No existing runtime or test source changed. Original MAPZ journal records
127/128 direct the player to the Great Persons Memorial Road and officer
Shan Zha. Chained ordinary movement and pointer interaction:

- `p:481,inspect` -> scene481/frame11999, records [127, 128], 4 completed root invocations.
- `s:110,inspect` -> scene479/frame12059, records [127, 128], 5 completed root invocations.
- `p:477,inspect` -> scene477/frame12121, records [127, 128], 1 completed root invocations.
- `p:202` -> scene202/frame12218, records [127, 128], 21 completed root invocations.
- `p:222,p:300,p:344,p:364,p:366,p:521` -> scene521/frame13573, records [127, 128], 143 completed root invocations.
- `t:8013,inspect` -> scene521/frame13663, records [129], 16 completed root invocations.
- `p:516,p:421` -> scene421/frame13876, records [129], 38 completed root invocations.
- `t:7000,inspect` -> scene421/frame13964, records [96], 12 completed root invocations.

Original actor8013 at scene521 triggers CHNA710: 23 dialogue and 12
wait events, records127/128 removed and record129 added. Original
chapter7 offsets17010/17018/17026 are the record transition commands.
At the school approach (scene421), ordinary pointer interaction with
actor7000 triggers CHNA711: 15 dialogue, 44 wait events and record96.
Tom describes the school's teacher and the search for A-Kang and A-Ji;
the radio conversation requests a return to the haunted house.
The player did not enter the school interior.

Final scene421 (116,20), frame13964, record96, money2684, CP126,
23 bandages and 10 first aid kits. Four living party members, all at
maximum HP after normal travel. 1974 additional field frames,
240 completed root script invocations, 2209
field input calls, 38 dialogue and 58 wait events. No battles in the
accepted lineage; no injected flags, items, positions, or results.

## Rejected branches
Route262->584 exhausted 1000 navigation attempts. Restart from the genuine
scene202 checkpoint and follow the alternate original roads through
222,300,344,364,366,521. Direct school portal273 from scene421 exhausted
160 attempts. Restart from genuine scene421 and interact with actor7000.
Neither failure proves a native restriction or a core engine bug.
Both accepted prefixes were independently replayed, producing
byte-identical checkpoints. Rejected branch time is not included in
the accepted frame delta. No collision, portal condition or actor guard
was disabled.

## Reproduction
Build core, run `tools/verify-natural-middle-182.mjs` with the original
directory, previous checkpoint, output report and `--stage=` values
listed above, chaining `.continued.checkpoint`. Use `--route-budget=200`
for the alternate six-portal segment, `--route-budget=160` for the
516/421 segment. All accepted checkpoint exports roundtrip exactly.

## Validation
1004 offline core tests pass, core TypeScript build passes, architecture
audit passes with the locally installed global TypeScript linked for
module resolution. Existing src/ and tests/ files byte-identical to
Batch181 (316 files). Standard typecheck blocked by missing vite/client;
standard Vitest blocked by unavailable executable. No redundant player
release: the Batch181 player is unchanged. Browser E2E, DOS differential,
full fixed battles/map checkpoint suite and complete natural campaign
remain unverified. Original resources and IDA data excluded from archive.
