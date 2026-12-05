# Batch 204 — Natural task 119 and original identity/movie guards

## Actual natural replay and provenance

The 66 remaining Batch186–189 stages were executed on the unchanged Batch203
baseline. With Batch203's prior 49 stages, the late route has 115 PASS results
and 114 matching adjacent checkpoint links. The historical 181–189 seed hashes
are all reproduced; the four seeds 186–189 were independently restored,
round-tripped and checked for deterministic idle behavior this batch.
The earlier 17+51 stages are historical execution evidence from Batch202,
not a claim that every earlier stage was rerun on the final patched engine.

Starting at the real Batch189 seed (scene197, frame34788, record118),
the eight new passage stages reach scene477 at (94,22), frame35287,
record119, money3651, CP232. ORC108/110/114/46 are natural wins, not
diagnostic forced victories. The final old-base script includes 498 movie,
235 wait, 132 dialogue and one battle event. The final coordinator run
compiled the core, restored seed189, and executed all eight new stages:
10/10 PASS, all eight output checkpoints byte-identical to accepted
exploration outputs. The actual browser loaded the new checkpoint using the
final player and original CHS resource archive, saved, rendered and checked
the mobile layout with zero page errors and zero external requests.

## Core migration evidence

- Native CHNA 1F5E3/1F61F selects the same-header live field bank.
  1F6FE–1F748 scans AC99 in physical order (first/all selector semantics);
  1F7CB writes the identity field without changing party statistics.
  At CHNA12/3556–3582 the original recruitment of actor11 is followed by
  11->99, hidden11->337, 99->11. The first-match rule exposes the hidden
  original actor while leaving the canonical follower roster unchanged.
  A second hidden duplicate is genuinely present.
- CHNA12/13981–14115 performs a longer transaction: recruit435, temporary
  alias 435->1, hidden435->563 and GF1021; recruit563, alias563->2,
  hidden563->471 and GF163; recruit471, alias471->3, hidden471->482 and GF962;
  recruit482, then restore 1/2/3 to 435/563/471.
- MapwWorldRuntime permits bounded live follower identity writes for CHNA
  only, preserves geometry/path/statistics, allows the required nonparty GF
  and recruitment operations while aliases are open, and rejects unresolved
  aliases at other operation, drawing and commit boundaries.
  The ScriptVM/ChnaWorldSession instruction boundary prevents a wait,
  dialogue, movie or battle from escaping this bounded transaction.
  No map-, actor- or battle-specific override is added. The old MAPW and
  nonparty identity paths remain separate. This is not a general raw memory
  emulator or proof of every possible native alias sequence.
- 20BF7–20C10 zero extends movie anchor words. 1F106, particularly
  1F125–1F1EC, uses an upward box placement for lower anchors. Actual
  CHNA12/12808 supplies x256, y210, width5, lines2. The previous y<200
  guard blocked this valid dialogue. The new nonportrait anchor check
  permits a bounded zero-offset host box (top168, height32) without
  relaxing image ownership or portrait validation. AAC1 signed sprite
  offset behavior, exact DOS box raster and final frontend placement
  equivalence remain unverified.

## Verification changes and negative evidence

The new natural passage driver checks script completion by original scene,
reference and collision/proximity cause after every approach step, before
looking up an actor that may have disappeared. Early attempts wrongly
re-looked-up defeated actors; the first corrected encounter reproduced its
prior actual checkpoint and the second removed an unnecessary extra step.
The route via scene182->176 was physically blocked; the accepted route
uses scene180->172->173->168. No position or inventory injection was used.
The initial old-base attempts exposed the alias guard, canonical restoration
with hidden duplicate, below-screen anchor, and longer multi-recruitment
transaction. Their partial outcomes were excluded from the accepted route.
The new exact manifest witnesses pin input hash, stage, scripts, event
counts and output hash as well as existing natural state expectations.

Five new core tests cover alias rename/restoration, boundary rejection,
simple/extended transaction completion and bounded movie anchors.
Core tests 1059/1059, coordinator tests 25/25, native reference audit
185 dispatch entries / 491 matrix references / 777 registry references,
architecture 1221 imports / zero violations. Registry line references
were relocated, with no completion status upgrade. The manifest contains
325 entries (+8 natural stages); natural-ending remains manual/unverified.
Full 325-entry acceptance, formal Vite/Vitest, full patched historical
replay, DOS differential and genuine natural ending are not claimed.

## Continuation

Use the private generated checkpoint package separately from source:
historical seeds 181–189 plus the latest scene477/frame35287 checkpoint.
No proprietary original game resources or private saves are in the source
or repair overlay. Continue naturally from record119 rather than restarting
the already-verified passage route.
