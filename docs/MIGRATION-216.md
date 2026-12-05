# Batch 216 — forest rescue, volcanic evacuation and task164

Baseline Batch215; exact starting natural checkpoint SHA-256 916fc2fa32e3ebae20e4d01cfd48970363c36753e5e8f1b8e29c31d8bbc58d0a.
No synthetic roster, position, quest, inventory or battle outcome.

## Forest scene746: two production fixes

Original CHNAE reference1450 offset30572, opcode15 operands
[488,65535,543,1768,0]. Selector488 resolves to the current map
header133262 (not catalog entry488). Physical resident slot17, ID543,
type3, GF335, direction4. The new anchor is (38,10) in a 40x25
decoded grid; GF335's actual draw has footprint4x1. Rectangular
bounds previously rejected it. Native 1F774 stores the exact anchor
and projects the screen position using DIV; 1CBC9 calls clear,
draw and occupancy install, and 1CD4C returns immediately for type3.
The new bounded hiddenStaging guard applies only to resident type3
live-edit placements, with originalFieldRowStarts ensuring the
whole linear footprint remains in the decoded allocation. Active
actor placement, pathing, collision and invalid allocations retain
the previous guards. No new general wraparound movement permission.
The following real script shows ID543, walks it inbounds and recruits it.

At the subsequent ORC61 entry, physical follower0 has ID543/type0,
follower1 ID386/type17, independent leader ID1. The original 2F5AC
compares the live type to3 and skips only that type; type0 is not
an inactive follower. Extend the ordinary roster identity/type check
to type0, preserving the actual numeric identity, native slot,
profile and live type. Do not rewrite map records or grant hidden
rows battle participation. Existing guards for other unsupported
types remain. Both corrections have targeted synthetic regression
tests and the actual same-seed ORC61 victory as integration evidence.

## Genuine natural progression

Actual contact with actor337/ref1450 recruits Black Knight543 and
Mamu386. ORC61 wins in14 actions/544 scans; original story returns
to scene747. Actual 33 portal transitions through forest and caves
to scene979, with intervening ORC124 victory16 actions/536 scans.
Native recovery restores all three members, Black Knight reaches
level26. Arrival region654 and guard7131 fire-warning conversation
complete. For outer city actor337, several physical rows share the
same ID. The first row lacks a script contact. Optional explicit
contact reference in the new driver216 selects the intended physical
row (655); actual collision and reached-reference checks remain.
Headquarters script655 runs, scene982. Portal984, actual guard6004
contact1451 refusal without pass, then portal985. The original
script activates resident363 and guard6004 in outer city;
the latter's actual ref656 contact triggers evacuation continuation.
All original movie/dialogue/wait events complete. Tasks162 and163
are removed and164 added by original script. Black Knight leaves
the party by script; the two remaining members return to scene481.
Original fire/disaster story and rescue-team formation complete.

## Verification

13 actual chained stages,12 adjacent exact checkpoint links,
two victories,30 actions,1080 scans,810 waits,154 dialogues,
1182 movie events. Four independent final-code repeats (ORC61
forest story, headquarters, gate warning, evacuation) match both
reports and checkpoints byte-for-byte. Other accepted stages not
separately rerun on final code.
Offline core1070/1070; coordinator26/26; 1226 architecture imports,
zero violations. Rebuilt standalone player and actual Chromium
task164 checkpoint import, render, UI save and mobile layout passed.
No page errors or network requests. Not a movie/audio playback test.
Formal Vite/Vitest blocked by missing vite/client and permissions.
Full502 acceptance, historical raster regression, DOS differential,
natural ending and prior marker-browser pickup test remain open.
Native type0 support and hidden live-edit placement are bounded
corrections, not a complete arbitrary-type/unchecked-memory claim.

## Continuation

Task164, scene481 courtyard (55,16), frame79816.
Money4048, CP258. Lele level26 HP130/130 MP72/72,
Mamu level1 HP40/40 MP20/20. Zeus Thunder85, universal bandage97,
first aid99, ordinary bandage99, MP pills13.
SHA-256 20b8e8843d9f6507d5171971e469d022489db7c32e73e6e56e4b68333b23a9b3.
Next objective: genuine disaster-relief organization and subsequent
original finale. No natural ending claimed.
