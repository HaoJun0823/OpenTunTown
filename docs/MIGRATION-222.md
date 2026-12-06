# Batch 222 — release candidate

Production engine and standalone HTML are identical to Batch221.
The 524-case manifest retains all case IDs and expectations; only
baseline/manual ending explanation changed. No new gameplay probe added.

Actual release smoke used the Batch221 manifest and the identical
production engine: official coordinator selected 15 entries, returned
2 (12 PASS, 3 BLOCKED: formal typecheck, Vitest, Vite build). Actual
core compilation, 1070 core tests, architecture, standalone player,
original ZIP equivalence, field combination, natural opening/base,
and four browser cases pass. The opening/base checkpoint hashes
equal Batch218. Browser-main, browser-combination, browser-field-items,
browser-late-save execute actual Chromium with Playwright; all four
have zero page errors or external requests. Separate actual browser
probe imports the original natural-ending checkpoint scene893/record167,
renders it, re-exports save, and verifies mobile layout. This is save
compatibility, not replaying the ending UI. Fifth official browser
natural-173 not run here. Formal local dependencies are absent:
lock pins TypeScript5.9.3, Vite7.3.8, Vitest3.2.7, Pixi.js8.23.0;
only global TypeScript5.8.3 is available (offline fallback).
No lockfile changes, no simulated formal PASS.

Add tools/release-check.py, read-only preflight and evidence review.
The generated terminal dependency closure plus the independent
early gap contract contains 393 cases: 382 natural stages, nine
historical checkpoint gates, the gap checkpoint and core-build.
Review requires an actual complete generated run, matching project
and input identities, every required PASS, all declared artifacts
and hashes, actual predecessor command arguments, re-evaluation of
the report contracts and final exact checkpoint/0x6E witness.
It does not mutate original results or override historical PARTIALs.
Five synthetic reviewer contract tests verify graph, wrong baseline,
missing chain, tampered files, cross-platform artifact path,
terminal and predecessor controls; these are not gameplay evidence.
32 coordinator tests pass. README/current instructions now point
to RELEASE-222.md and one final local generated-seed full run.
DOS parity, dialogue765 display, formal build and complete cold-start
full524 remain open. Private save bytes preserved, no resources redistributed.
