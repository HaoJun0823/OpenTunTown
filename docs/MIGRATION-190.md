# Batch 190 — Local feedback repair, current verification contracts

User feedback.zip (245 entries): 216 PASS, 5 FAIL, 6 BLOCKED,
9 PARTIAL, 5 INFO, 4 UNVERIFIED. Actual report reviewed.
No core semantics or natural save change.

## 1. Static type errors
Repair the ten reported type errors in three unit-test files without
changing expected values. A required effect register is explicitly
checked before shifting; undefined must not coerce to zero. Narrow
the presentation event inside flatMap, use optional follower access
that fails the existing equality assertion if missing, and capture
the required live slot bank before the expected-throw closure.
Strict typechecking of all test sources against real engine types
passes with a temporary minimal Vitest declaration (not shipped).
Standard vite/client and Vitest runtime unavailable here. Retest on
user's installed Windows environment. All 1010 offline assertions pass.

## 2. Native audit ledger
165 opcode-matrix references + 261 function-registry references
relocated by existing anchor/owner context. Duplicate literals
disambiguated in their original dispatch/method region; the removed
[2,17] roster guard updated to [2,3,17] per Batch185 evidence.
Native addresses, classifications, dependencies and status untouched.
Audit now checks both ledgers (including descriptive projection paths).
Actual original executable: 185 dispatch entries, 176 distinct handlers,
401 registered native entries, 225 documented edges, 491 matrix
references, 776 registry references. Actual IDA export: 1313
functions, 394 unique and 7 unresolved entry owners, 2725 unique call
edges, 34 unresolved call sites. No full native function graph included.
Seven registry unit tests pass (two new stale/descriptive reference tests).

## 3. Current phase16 contract
Historical verify-phase16-126.mjs intentionally remains unchanged.
Batch132's actual 30D6F..30D88 and separate 30D89 boundaries revoke the
extra RNG expectation. Re-executed the real 48 ORC108 trials with
verify-phase10-132.mjs: 30 delays, 18 retreats, 1500 delay frames,
no spurious return draws. New verify-phase16-current-190.mjs validates
that fresh report, exact unique 48 seeds, completed terminal paths,
registers/gauge and return draws. The coordinator depends on phase10,
not a duplicated set of trial runs. Injecting one bogus draw in a
copy of the test report is rejected; no runtime state injection.
Retains historical evidence and actual later branch distribution.

## 4. Current interlude prefix
Batch148 historical expected-stop contract superseded by149. Positive
prefix test now checks exact original CHNA10/4162,4174,4184,4190:
position20632, live type0x0305, packed type3, GF754, original5C request.
Three actual actor commands, owner suspended, no original map edits,
reject incomplete finish and incorrect owner. Full149 callback is
separate, both trials 123 commands,68 frames,4 dialogues, normal end.
No claim this prefix alone completes the native timed battle.

## 5. Single vs full-party sustained finale
Actual original CHNA15/50883 opcode52 operands [600,14076,0].
The following path selectors are26,566,543. Reproduced the single
member diagnostic failure: count0, live slots0..3 ID0/type3, all four
required IDs absent, scratch190 position0, trace stops at50883.
ORC62/63 each actually won (32/31 actions), both restored. Do not
alter raw-origin safety guard or manufacture missing actors.
Separate --party --sustained actual original recruited-party fixture
runs ORC62/63 (48/43 actions,2247/2391 scans), both win+restore.
49 dialogues,561 waits,3535 movie events,12 images,1 portrait,
stable final checkpoint roundtrip, original action62 witnessed.
Keep the single diagnostic FAIL in manifest. Context-specific
evidence, not a proof all native scratch190 searches are handled.

## 6. Verification and release
Core TS build,1010 offline assertions,1207 static imports zero
violations,15 coordinator self-tests, seven registry tests pass.
Actual new coordinator targeted plan:8 PASS,1 INFO (IDA inventory).
246-entry updated full plan (242 automated,4 explicit unverified),
201 historical exclusions; full plan not rerun here. Standard
Vite/Vitest, user-side browser tests, nine PARTIAL groups, generic
scratch190 off-grid behavior, DOS differential and full natural
ending remain open. Current natural checkpoint remains Batch189,
scene197 (54,13),frame34788,task118, identical SHA256. Player unchanged.
No original assets, raw IDA export, save files or node_modules included.
Use RUN-RETEST-190.cmd with a new output directory for focused tests.
