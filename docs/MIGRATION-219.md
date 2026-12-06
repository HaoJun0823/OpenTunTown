# Batch 219 — regenerated early campaign dependency chain

Baseline Batch218. The source and standalone player remain byte-identical.
The user full03 feedback had 68 downstream natural cases blocked by the
opening visual assertion. Batch218 repaired opening and replayed base/items
from a freshly generated opening checkpoint. Batch219 starts from exactly
that items checkpoint, SHA-256 a56c1f5604176304d2762cca362e6bb40f4898075dd766ff101967a4bc6e06ac, scene511/frame1637,
record63, not from a historical late-game seed.

## Actual early-chain replay

Run the original 66 remaining predecessor commands from natural-supply
through natural-gap-164-181, using each actual predecessor's exported
checkpoint. All 66 return zero and pass the existing manifest evaluator.
Together with Batch218, the complete 69-case early prefix (including the
checkpoint contract) is executed. All 68 formerly blocked downstream
natural cases now have successful execution evidence across the two batches.
No outcome, task flag, inventory, location, or stats were assigned by the
regression coordinator. No assertions weakened in this batch.
Ten of the 66 cases include pinned historical checkpoint SHA-256 checks;
all match. The other cases are evaluated under their actual preexisting
assertions, not retroactively claimed byte-identical historical checkpoints.
31 actual victories, 1391 actions. Main-scan count available
for 30 battles: 49052; the early supply report has no separate tick
count. Do not confuse field frames with combat main scans.

## Generated seed bridge

Actual natural-181-finale-prefix output: scene156(9,20), frame11990,
records127/128, SHA-256 f1373ec03b65d2deee73e0e14ac736181d55ab13e33a90cf5d43e5a14f21ae99.
The new bytes equal the stored Batch181 historical checkpoint exactly.
Run the official generated-seed plan's checkpoint-181 and natural-182-01
with this generated file, not the stored seed. Both PASS. The latter's
report SHA-256 1077111aaf405050c23ac137694d6774bcb6b8cea605bd5d3a78009b02f8cf96
and checkpoint SHA-256 b3b45f0a4acd3eb6522c9592a22640b84179e62cd4be8c532028c1884697c357
both match the independent user full03 artifact hashes.
All 68 executed input links verified against actual predecessor bytes.

This bridges the regenerated early prefix to the user's previously
successful 314-stage late natural replay. That is exact compositional
evidence across runs, not a claim of one uninterrupted fresh-start run of
the entire current suite. The original natural ending is preserved unchanged.
The manual natural-ending case remains unverified for that stricter scope.
The 516-case manifest has the same cases, commands and expected values,
except the updated manual explanation and baselineBatch.

## Verification and remaining work

Offline core1070/1070, coordinator27/27, registry metadata7/7,
architecture1226 imports zero violations. Standalone player rebuilt
and byte-identical to Batch218. No production source modifications.
Full formal TypeScript/Vite/Vitest and browser/DOS differential not rerun.
Eight historical PARTIAL probes remain to be investigated. No new aggregate
PASS count is inferred from these selected tests plus the user's earlier
report. Earlier natural ending, early checkpoints, exact regenerated181
and first downstream generated checkpoint are retained in the private
package. No original installation files redistributed.
