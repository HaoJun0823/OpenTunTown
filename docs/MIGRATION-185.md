# Batch 185 — Music box, hidden resident follower and dog rescue

## Accepted natural continuation
Verified Batch184 archive and checkpoint SHA-256. Original movement,
pointer interaction, region dispatch, story combinations and actual
battle inputs; no injected position, flag, inventory, stats or outcome.

- `--stage=p:274,p:420,p:515,p:522 --route-budget=800` -> scene522/frame24061, records [102], 55 completed root scripts.
- `--stage=p:367,p:365,p:363,p:301,p:223,p:201,p:476,p:478,p:480 --route-budget=800` -> scene480/frame25627, records [102], 522 completed root scripts.
- `--stage=t:26,inspect --route-budget=250` -> scene480/frame25628, records [102], 1 completed root scripts.
- `--stage=t:10,inspect --route-budget=250` -> scene480/frame25629, records [102], 1 completed root scripts.
- `--stage=s:721,inspect --route-budget=250` -> scene480/frame25630, records [103], 1 completed root scripts.
- `--stage=p:481,s:110,p:477,p:202 --route-budget=250` -> scene202/frame25852, records [103], 30 completed root scripts.
- `--stage=p:222,p:300,p:344,inspect --route-budget=800` -> scene344/frame26425, records [103], 93 completed root scripts.
- `--stage=s:741,inspect --route-budget=400` `--use-music-box` -> scene344/frame26532, records [103], 14 completed root scripts.
- `--stage=p:364,p:366,p:521,p:516,p:421,inspect --route-budget=800` -> scene421/frame27511, records [103], 90 completed root scripts.
- `--stage=p:273,inspect --route-budget=300` -> scene273/frame27620, records [103], 19 completed root scripts.
- `--stage=s:716,inspect --route-budget=300` -> scene158/frame27660, records [104], 8 completed root scripts.

CHNA721 branches on original flag627 to the support scene. Music gear523
is used by the original combination; music box305 is obtained, and the
three-member team is restored at full HP. Record102 -> 103.
On Cake South Road, region741 temporarily hides resident A-Ji,
then invokes ORC45. The initial engine guard rejects this legal roster.

## Hidden resident follower semantics
Original CHNA7@44585, opcode15 operands 8000h,8008h,10,3;
@44595 changes the behavior; @44631 enters ORC45. The native
2F4D6 initializes every numeric slot before the two swaps.
2F5AC checks type3 and skips active GF preparation; the ID/profile
remains resident. 348DF..348EF writes type17 to the follower count
on restoration. The original retreat excludes hidden type3 actors.

The shared session admits existing type3 residents in the same bounded
identity-checked five-slot roster. Preserve identity, numeric profile
and inactive eligibility; skip active GF/entry movement and reward
growth. Verify unchanged HP/MP for inactive residents. Keep existing
ordinary restoration and native type17 return, rather than dismissing
or duplicating the follower. Defeat retreat counts eligible geometry,
not the entire resident roster. No special actor/story/encounter branch
added to the engine. Two new tests exercise native victory and ordinary
defeat, hidden identity, HP/MP preservation, no reward, no active GF or
retreat and restored type17. 1010 offline core tests pass.

## ORC45 original music box
The first attempt was rejected at battle entry. After correction,
ordinary-attack attempts ran without settlement within the diagnostic
budgets. Initial item use on the caster did not weaken the opponent.
Read-only item/action inspection reveals item305 action95 phase11 impact
1359. Existing source-evidenced 3312C/3317C handler resets target364 to
5/5 only when selected as the direct target. This is an original rule
already present in core, not a newly added hardcoded victory.
The driver uses --use-music-box to make the actual enemy-targeted
selection. One completed action, 67 main scans, actual victory,
100 money/20 experience split between two surviving combat actors;
music box count1 -> 1. An independent replay on the final core
produces byte-identical stable postbattle checkpoint and battle report.

## Rescue
School region716 calls original rescue sequence. The full sequence
includes captivity, Angel's intervention, town residents, Cat King's
rescue and hospital wake-up; 102 dialogue, 333 wait, 766 movie events.
The original story removes record103 and adds104. Final scene158,
(68,18), frame27660, money2824, CP136, one music box, 21 bandages,
10 first aid kits; lead only, HP93/93, level15. No forced story outcome.
Total +4026 field frames, 4848 input calls, 834 completed
root scripts; {'wait': 413, 'dialogue': 133, 'battle': 1, 'movie': 766} presentation events.

## Verification and remaining scope
Core TypeScript, 1010 offline tests, architecture 1207 imports zero
violations, standalone player build, accepted checkpoint roundtrip
and independent ORC45 replay pass. Earlier accepted stages ran on
the baseline, not all on the final implementation. Standard typecheck
lacks vite/client; standard Vitest executable unavailable. Full fixed
battle/map suite, browser E2E, DOS differential and natural campaign
remain unverified. No proprietary resource/EXE or database packaged.
Reproduce using tools/verify-natural-middle-185.mjs, original game
directory, previous checkpoint, output path, listed stage and budget;
chain .continued.checkpoint. --use-music-box applies the actual
retained item once per battle in that explicitly selected stage.
