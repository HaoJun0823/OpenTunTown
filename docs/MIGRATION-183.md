# Batch 183 — School entrance and ordinary defeat result choreography

## Accepted natural continuation
Verified genuine Batch182 checkpoint SHA-256, scene421/frame13964,
record96. Use only ordinary movement and actual pointer interactions.
Accepted chained stages (build the core first):

- `--stage=p:420,p:515 --route-budget=200` -> scene515/frame14139, records [96], 33 invocations.
- `--stage=p:522 --route-budget=220` -> scene522/frame14350, records [96], 9 invocations.
- `--stage=p:367,p:365,p:363 --route-budget=800` -> scene363/frame15127, records [96], 320 invocations.
- `--stage=p:301,p:223,p:201,p:476,p:478,p:480 --route-budget=800` -> scene480/frame15920, records [96], 192 invocations.
- `--stage=t:26,inspect --route-budget=250` -> scene480/frame15921, records [97], 1 invocations.
- `--stage=p:481,s:110,p:477,p:202 --route-budget=250` -> scene202/frame16142, records [97], 29 invocations.
- `--stage=p:222,p:300,p:344,p:364,p:366,p:521 --route-budget=800` -> scene521/frame17497, records [97], 143 invocations.
- `--stage=p:516,p:421 --route-budget=350` -> scene421/frame17799, records [97], 53 invocations.
- `--stage=p:273,inspect --route-budget=350` -> scene273/frame17908, records [97], 19 invocations.
- `--stage=p:275,inspect --route-budget=300` -> scene275/frame18015, records [98], 18 invocations.

Original CHNA712/713 encountered along the return route: first conflict
with the teacher and original party changes. CHNA714 at the haunted
house completes the consultation, record96 -> 97. On the next journey,
the officer directs the player to the school. Entry273 is reached via
the original portal, without modifying the map or opening a guarded
door. Original region716 leads to CHNA5 at offset56187 and ORC42.
Actual eight actions, 465 main scans, defeat outcome1; no forced outcome,
stat boost or item injection. The loss script is a legitimate continuation,
not a reason to reset the battle. CHNA47/25 and the final record change
97 -> 98 complete, and the ordinary corridor entry275 is reached.
Final scene275 (72,19), frame18015, record98, money2684, CP126, 23 bandages,
10 first aid kits. Three party members at 7 HP after natural travel.
4051 additional field frames, 4857 input calls, 817 completed root
script invocations; 116 dialogue, 273 wait, one battle.
52 captured post-result draw frames. No injected flag/position/reward.

## Result owner correction
Actual CHNA5 offset56193: 15,700,8008,8000,0; MAPA selector700 resolves
to current header90140. Previously the result bridge only admitted
literal selector8000h, contrary to the documented native 1F5E3/1F5F2
resolution and live-header comparison. Normalize only aliases of the
active header; remote edits remain guarded. Offset56203: FFFF anchor
8392 -> 1F768/1F774: reuse the existing shared noncombat map placement
owner, preserving the original path pool and refreshing GF.
Offset56665: 55,8000,1; use the established 20E80..20F28 horizontal
facing comparison (screen X + signed GF offset, unsigned clamp). The
result map actor draws from the current battle projection. Numeric
party bank retains physical slot IDs while original result lookup uses
source slots; the lead sourceSlot4 actually resides at physical slot2
in this three-member battle. Reuse nativeCombatSlot on the bound member.
Subsequent map-to-combat facing, absolute paths and hiding type3 at
56879/56905 execute on their existing owned live banks. Type3 uses the
same original typeEdit / GF service as type0. Noncombat type3 only after
explicit result ownership, other types/multi-match/unowned/remote
operations remain guarded. No story/actor/encounter-specific core rule.
The transient result map projection is not persisted as a field actor.
This is a bounded Web projection, not full inverse-swap, native
occupancy, party-result GF or timing equivalence.

The initial failure and three intermediate replays stop before @@.
The corrected replay succeeds. The final independent repeat with
--result-bank is byte-identical to the accepted checkpoint. All six
battle executions (initial, four replays including the accepted one,
and final repeat) report the same eight actions/465 scans/outcome1.
The first attempted cross-bank facing incorrectly assumed physical
slot4 for the lead; explicit guard prevented a commit. Corrected via
sourceSlot mapping, not an identity exception.

## Navigation limits
The bridge523->577 attempt and initial fishing522->367 route budget
exhaustion are excluded. The genuine 522 prefix was independently
replayed, byte-identical. Increased driver budget and the original
alternate roads allow progress. No terrain/portal condition modified.
The earlier school entry is now actually traversed at record97; no
claim that the previous record129 restriction was fully diagnosed.

## Regression and reproduction
Two added synthetic tests: real native GF-bearing synthetic battle
followed by header-alias, map placement, cross-bank facing, hiding and
restoration; remote and unowned result edits reject without world
commit. The initial synthetic GF had no FA hit marker, so a separate
physical GF fixture was added; map GF remains independent. 1006 offline
core tests pass, core TypeScript compilation passes, architecture 1206
imports / zero violations. Standalone player rebuilt. Reproduce with
tools/verify-natural-middle-183.mjs, original directory, previous
checkpoint, output path, stages above, chaining .continued.checkpoint;
--dialogue-log and --result-bank are optional evidence. Full standard
Vite/Vitest, browser E2E, fixed battle/map suite and DOS differential
not rerun/passing; standard typecheck blocked by vite/client, Vitest
executable unavailable. Complete natural campaign remains unverified.
No proprietary resources, reverse-engineering databases or original
EXE payloads included in release.
