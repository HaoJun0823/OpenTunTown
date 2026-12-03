# Batch 184 — Music gear, dog-catching incident and result palette fade

## Accepted natural continuation
Verified Batch183 checkpoint SHA-256 and original resources.
Task98 / school corridor275 / frame18015 -> task102 / school273 /
frame23634. All accepted movement is actual game input, pointer
interaction and original region dispatch. No injected position, flag,
inventory, stats or battle outcome.

- `--stage=p:276,p:274,p:420,p:515,p:522 --route-budget=800` -> scene522/frame18492, records [98], 58 invocations.
- `--stage=p:367,p:365,p:363,p:301,p:223,p:201,p:476,p:478,p:480 --route-budget=800` -> scene480/frame20059, records [98], 512 invocations.
- `--stage=s:721,inspect --route-budget=200` -> scene481/frame20060, records [99], 1 invocations.
- `--stage=s:110,p:477,p:202 --route-budget=250` -> scene202/frame20279, records [99], 27 invocations.
- `--stage=p:222,p:300,p:344,p:364,p:366,p:521 --route-budget=800` -> scene521/frame21643, records [99, 101], 203 invocations.
- `--stage=p:516,p:421 --route-budget=350` -> scene421/frame21945, records [99, 101], 53 invocations.
- `--stage=p:430,inspect --route-budget=350` -> scene430/frame22110, records [99, 101], 26 invocations.
- `--stage=p:432,inspect --route-budget=200` -> scene432/frame22128, records [99, 101], 0 invocations.
- `--stage=p:433,p:438,inspect --route-budget=200` -> scene438/frame22156, records [99, 101], 0 invocations.
- `--stage=p:439,p:431,s:718,inspect --route-budget=500` -> scene431/frame22212, records [99, 101], 5 invocations.
- `--stage=p:273,inspect --route-budget=300` -> scene273/frame22214, records [99, 101], 2 invocations.
- `--stage=s:735,inspect --route-budget=200` -> scene273/frame22228, records [99, 101], 5 invocations.
- `--stage=p:274,p:420,p:515,p:522 --route-budget=800` -> scene522/frame22656, records [99, 101], 55 invocations.
- `--stage=t:8001,inspect --route-budget=500` -> scene522/frame22921, records [101], 267 invocations.
- `--stage=p:521,p:516,p:421,p:273 --route-budget=800` -> scene273/frame23620, records [101], 80 invocations.
- `--stage=s:735,inspect --route-budget=200` -> scene273/frame23634, records [102], 5 invocations.

The original journalist and radio story, haunted-house CHNA721,
dog-catching incident and actual ORC44 victory lead to records99/101.
The genuine house visit does not trigger the gear handover; the first
school visit reaches gated region735 without advancing the rescue.
Read-only original chapter7 and MAPA inspection identifies CHNA733
on Fishing Road as the missing event. Ordinary interaction with
actor8001 completes the original Mrs. To-Fu/Shan Zha scene; obtains
music gear item523 and removes record99. Original CHNA733 sets flag625.
Return to school and execute region735, actual ORC43 defeat followed
by ordinary original defeat cleanup and script continuation.
Record101 becomes102. No forced victory or loss.

ORC44: 33 actions, 1078 main scans, outcome2, money40, XP16,
four survivors, CP10. ORC43: 17 actions, 752 scans, outcome1.
Failed ORC43 replay and successful replays have identical battle reports.
The final independent replay exports the accepted checkpoint byte-for-byte.

Final scene273 (14,23), frame23634, record102, money2724, CP136,
21 bandages, 10 first aid kits, one music gear. Lead only, HP0/93,
as a result of the original defeat and follower dismissal; no revival
injected. Normal recovery and task102 remain for the next segment.
5619 additional field frames; 6901 input calls; 1299 completed
root scripts; 152 dialogue and 286 wait events.

## Native identity write
Initial blocked instruction: CHNA12 offset35535,
opcode 0x15, selector0x8000, field0, actor8000 (decimal), value6010 (decimal).
The original handler @1F75D zero-extends the operand; @1F7BC masks
the field selector; @1F7CB writes EAX directly to [EBX+AC99].
No animation reset, resource replacement or path cancellation follows.
Reuse the resident record identity column. Limit the new operation to
an existing nonparty nonzero entity and nonzero packed-representable ID.
Preserve GF, pose, path pool, and all other record fields.
The actual ORC44 entry succeeds through the renamed entity binding.
No actor/encounter-specific engine branch.

## Result palette subtraction
Initial ORC43 loss continuation stops at CHNA7 offset41388,
02 0 768 5. Original @1F244..1F269 subtracts AL from the current
palette bytes, clamps borrow to zero, then applies the DAC through
@1F2CC. It is independent of actor/geometry operations.
Reuse applyChnaPalette on the completed native battle's palette;
establish its result view, not a field-world update. Keep the field
reload palette separate. The existing result draw projection presents
14 wait-boundary samples, 13 subtraction steps from max58 to max0,
then one final black sample. The original 47/25 restoration, party
dismissal and later dialogue continue normally. Exact DAC timing and
full native framebuffer/map palette reload behavior are not claimed.

## Regression and reproduction
Two additional synthetic tests: identity-only edit with an owned path
and subsequent new-ID lookup, with invalid assignment guards; native
result palette subtraction including saturation, invalid-range atomicity,
unchanged settlement and field palette restoration. 1008 offline core
tests pass; core TypeScript build and 1207-import architecture audit
pass. Standalone player rebuilt. Final independent ORC43 replay with
palette samples is byte-identical at stable checkpoint. Run
tools/verify-natural-middle-184.mjs with original directory, previous
checkpoint, output and listed stage/budget, chaining .continued.checkpoint.
--dialogue-log and --result-bank supply extra evidence.

Earlier accepted segments ran under the baseline or first correction;
only the final ORC43 segment was independently repeated under the final
engine. Two rejected attempts are retained in the external report but
excluded from accepted totals. Standard typecheck missing vite/client,
standard Vitest executable unavailable; browser E2E, fixed battle/map
suite, DOS differential and full natural campaign not completed.
No original EXE/resource bytes or reverse-engineering database included.
