# Batch 221 — remaining regional contexts and enemy recovery witnesses

Baseline Batch220. No production source or standalone player changes.
The four unresolved current-owner region probes have a common cause:
the explicit empty-party fixture lacks a real character referenced by
CHNA opcode 52. A diagnostic trace before the rejected command gives:

- scene143/ref248, actor435, target29240
- scene143/ref250, actor435, target31356
- scene979/ref654, actor358, target102612
- scene989/ref1405, actor26, target37788

These raw slot190 origins remain unproved; do not broaden the original
heap projection or silently synthesize entities. Use the existing
native opcode43 recruitment witness mechanism, exact original source
records and instructions: 200/26/5/28802 (435), 552/6/7/54899 (358),
552/10/7/54881 (26). All four explicit region requests commit normally
in these diagnostic contexts. 352+190+256=798 frame acknowledgements.
The new region-context-coverage-221 cross-report contract combines
278 isolated ends,14 current-owner commits,6 battle requests and4
recruit-context commits: 302 distinct keys, 296 ends/6 battle requests.
It is INFO, not natural activation, full branch execution or DOS parity.
The original coverage case remains PARTIAL, preserving four empty-party
stops. Batch220's separate 415-key fixed-reference coverage is unchanged.

## ORC7 recovery

Original ORC7 stock carrier471 has HP55 and one stock134 at index5.
Original MAPZ item134 refers to action57, phase11, flags B208000Ah.
The stock is in the recovery group, not the first/second groups.
EnemyAI 353A5 requires hp<=floor(maxHP/3)=18 before selecting it.
Earlier low-attack/high-rate lead fixtures could not reach that branch
within their budget. The opt-in recovery probe uses an explicit strong
diagnostic lead, attack30, defense10000, HP10000 and rate10 instead of
the old rate80; it selects the actual recovery carrier. The enemy
profiles, stock words, decision logic and RNG algorithm are untouched.
The first attack30/rate80 trial did reach low HP but killed the enemy
before its recovery turn. The rate10 fixture gives it time to act.
A stale oracle expected a mod5 draw for every target except ABCD.
Correct the test using original action bit28 and the existing native
area recovery rule (353D1 overrides the target group to FALL), with
no mod5 draw. Preserve the ordinary single-target draw assertion.
This is a verifier correction, not a production change.

Final actual recovery: four party attacks 55->44->33->22->10.
Enemy471 then independently selects recovery stock134/index5,
count1->0, action57/FALL. Three hit targets, 62 presentation frames,
17 callbacks, hp10->39 and released temporary effect slot.
19 ordinary actions (15 enemy decisions,4 party attacks) before
the recovery; no full battle settlement asserted. The final
report is independently repeated byte-identically. Negative diagnostic
attempts remain described, not passed actions.

## Enemy full inventory and contextual coverage

Both entire legacy scans were rerun. Phase11: 122 eligible encounter
samples,358 stock executions,121 samples executed,3 blocked ORC62
seeds. Phase15: 38 samples,113 executions,38 samples executed,3 blocked
ORC62 seeds. Both report files match the user's independent full03
artifact SHA256 exactly. No change to their original partial scope.
Re-run current native ORC62 phase11 and phase15 contracts: each
three stock actions,11/8 ordinary action62 executions, zero blocks.
New enemy-context-coverage-221 verifies every executed actor/stock
against original ORC bindings and MAPZ action/phase references, accounts
for all original pending encounters using actual separately executed
modern contexts, and rejects missing/duplicate/invalid evidence.
122/122 phase11 and38/38 phase15 samples have a stock action witness;
these are encounter-phase counts, not160 unique encounters. INFO.
471 legacy stock actions plus7 modern stock action witnesses; not
478 unique action definitions or victories. The repeated ORC7 action
is not counted twice.

## Acceptance and limitations

Six new cases: 3 original recruit-context cases, 1 recovery case,
2 aggregate coverage inventories. Manifest524; existing original
PARTIAL cases remain unchanged in scope. Three new coordinator tests
reject missing/duplicate evidence and missing recovery prefixes or
inventory commits. Core1070/1070, coordinator32/32, registry7/7,
architecture1226 imports zero violations, generated-seed manifest
validation and player rebuild pass. All inherited private checkpoints
byte-identical. No production source modifications, no new natural
campaign progress, no full524 run, no fresh-start-to-ending full run,
no formal Vite/Vitest/typecheck, browser or DOS differential in this
batch. The remaining work is formal release acceptance and the
explicitly unverified original semantic/differential scopes; no need
to invent further campaign progress or conflate diagnostics with
complete original behavior.
