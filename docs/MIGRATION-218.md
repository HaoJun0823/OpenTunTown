# Batch 218 — local feedback regression closure, first pass

Input: Batch217, user feedback.zip (results.json, issues.json, summary.md).
Local full03 status: 419 PASS,75 BLOCKED,8 PARTIAL,4 FAIL,7 INFO,3 UNVERIFIED.
The user's final natural-217-14 PASS reproduces the original 0x6E
commit and SHA-256 96028189834de5ae77663f149900ce5cd9d489b9f517ed73d120053aac2f0ee8.
This batch changes no production src and no original game resources.

## Four reported failures

1. tests/scripts.test.ts: explicit discriminated-union narrowing before
   reading nextOffset. Core adapter 1070/1070. Targeted strict tsc
   reports only missing vitest types; the former TS2339 is absent.
   Formal typecheck/build/Vitest still blocked in this environment
   (vite/client unavailable, vitest permission denied). Do not label
   the formal case PASS until the real toolchain executes it.
2. Native registry: repair261 exact source references across both
   ledgers. Unique anchors relocated; ambiguous switch labels resolved
   against the CHNA or MAPW owning dispatcher. The prior bounded
   follower type2/3/17 anchor now includes the native type0 case
   proved in Batch216. Shared stock area-recovery anchor stays in
   prepareSharedStock. Preserve native addresses, dispatch table
   entries, audit statuses and strict source-anchor checking.
   Actual original EXE audit passes185 dispatch entries,401 known
   entries,1268 implementation references and225 documented edges.
3. Path-pool: exact real resource probe of621 map headers passes.
   Scene200 raw slot190 origin is still blocked transactionally:
   no proof of safe failure. Scenes552/680 admit the existing
   Batch196 raw-target-unreachable failure projection; assert
   exact proof, search and placement events, register contents,
   released buffer descriptor and unchanged source snapshot.
   Existing full-pool and subsequent valid zero-footprint tests
   still execute. Residual original allocation writes not modeled.
4. Natural-opening: reproduced user's guide panel hash mismatch.
   On the same original scene502 and dialogue layer, render a
   separate fork omitting only the anonymous static material markers.
   Historical SHA-256 51edbb1c88ddc36054614a9e885a5c1443a624292fb4e11381979cbfc1f87b4f
   is reproduced exactly; current SHA-256
   db2f3f8cad6975266f146bd62e850b1864f966b2baa8fe48f5f6ebcf9fdd1995.
   279 changed pixels, zero outside marker rectangles. Both panel
   images pass the independent existing indexed panel rasterizer.
   Pin exact current hashes, historical reconstructed hashes,
   changed pixel counts and bounding boxes for all affected field
   witnesses, including the older idle-only counterfactual.
   The live game, scripts, checkpoints and production renderer
   are not changed by the test fork. Rice/recruitment unchanged.
   Prior independent native caption and historical idle-only
   caption reference assertions remain. The two old live postbattle
   framebuffer comparisons still differ, as in previous native-mode
   policy; they remain explicitly unmatched, not declared DOS matches.

## Restored new-game dependency prefix

Actual original pristine opening completes first victory and stable
field frame1532, scene202, record62. Earlier independent execution
and final regenerated checkpoint have identical SHA256:
44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef.
Actual natural-base and natural-items then run from this fresh output,
scene511/frame1637, record63. Base SHA256 859b8b8e515ac50b6409546b9486582fc50920728e1720311669577c0863eab1.
Items SHA256 a56c1f5604176304d2762cca362e6bb40f4898075dd766ff101967a4bc6e06ac.
All five scoped manifest evaluations (registry/path/opening/base/items)
PASS; three fresh-start sequential stages. No historical seed used
for those stages. The full generated-seed dependency graph validates,
but the remaining chain and full516 suite have not been executed.
The old natural-ending manual description is corrected, retaining
the unverified requirement for a full fresh-start continuous run.
Do not infer an updated aggregate PASS count from five selected cases.

## Tests and remaining scope

Offline core1070/1070, coordinator27/27, registry metadata tests7/7,
architecture1226 imports zero violations. Standalone player rebuild
is byte-identical to Batch217, all217 src files unchanged.
No fresh browser or DOS differential claim in this batch.
The prior natural ending is preserved in the private checkpoint package;
three fresh opening checkpoints added separately. Remaining full chain,
formal toolchain,8 PARTIAL historical contracts, browser, audio and
native memory/raster differentials are next work. The marker delta
is a same-state renderer comparison, not independent DOS capture.
