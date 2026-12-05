# Batch 198 — real CHNA path-loop witness / native ordinary glyph write order

Baseline Batch197. All 14 supplied original resource files/fragments match their SHA-256 manifest. No original game data is included in the release.

## Whole path-loop geometry witness (not full finale)

`tools/verify-repair-inputs-198.mjs` uses actual CHNAF.EXE bytes from offset50877, original scene893 MAPA records and decoded grid, original MAPZ GF23/405 geometry, and initialized EXE scratch/script/clock/lead registers. Initial independent lead anchor is the real scene spawn 13460, not the unknown position after the two final battles. The fixture explicitly has an empty follower roster. It runs the existing shared ChnaWorldSession/ScriptVM/world runtime, not a rewritten script or manual repeated calls.

The VM executes 38, four 52s, then the actual 39/53/0F loop and five 21 conditions. 154 draw waits are acknowledged with the existing world-frame service; 154 lead-step calls, 616 scratch-step calls, 153 false lead checks and backward jumps, and all five final true conditions follow the original script control flow. 3B and 3A restore the independent lead at 14076 with GF23 and a hidden slot4 shadow. The first scratch search uses the Batch196 bounded result projection. The lead occupies path slot0 initially, so the scratch descriptor is 512 rather than the isolated Batch196 fixture's 256. Source world remains unchanged. No whole-script commit is claimed.

The harness deliberately logs (rather than validates) nine required WSK1 pixel frames not present in the private bundle. No rendered game frame or full postbattle context is claimed. At 50989 (58) the explicit VGA palette seed is absent and the diagnostic stops, as asserted; this is a fixture boundary, not a newly discovered real-game defect. Complete original installation resources, real postbattle state, full ending/movies and native heap trace remain unavailable. The proof of the result branch still does not reconstruct native scratch residual writes.

## Ordinary glyph raster

2DED6 tests DS:8122 bit1 after 2DE72 excludes bit0. For flags0, 2DEF9 writes WORD BX (ink followed by shadow), then 2DEFC/2DF02 write the two shadow bytes on the next row; writes occur per set bit in row-major order. For flags2, 2DF22 writes ink only. 23938 and 23A26 set flags2 and flags0 in a separate original UI path. `originalScreenTextStyle` correctly decodes bit1 and rejects unimplemented bit0 outline mode; initialized EXE flags are zero. Ordinary actor-caption and screen-layer paths previously drew only diagonal shadow and then all ink. `paintOriginalGlyphMask` now shares the exact supported write order with the Batch197 diagnostic painter, preserving overwrites when glyph bits overlap. Actual CHAIN masks for both error strings match an independent indexed reference and RGBA conversion with a deterministic diagnostic palette. The standard host still safely clips outside the framebuffer; raw native memory effects, general glyph edge clipping, outline mode, panel textures, debug mid-draw pause/resume and actual SETUP.SAV integration remain open.

## Verification

Core compile; fallback core test suite 1048/1048 (+3); historical private verifiers 194..197 rerun unchanged; 198 whole path-loop geometry and independent raster verification. Original 262-case acceptance definitions unchanged. No formal Vite/Vitest, browser run, complete game installation, natural replay or DOS differential executed. Prior private graph audit still distinguishes missing chapters from supported parsing.
