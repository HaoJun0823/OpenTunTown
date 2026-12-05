# Batch 200 — full original CHS resource verification

Baseline Batch199. The uploaded original CHS installation has matching SHA-256 for all 9 original private source files and all 5 compressed fragments. It supplies 15 CHNA chapters, actual WSK/MENU.WSK, SMMAP, ORC, MAPW/MAPWA, WAV/XMI and movie banks. No original files or user saves are included in the release.

## Core change: native clipped outline

2DE9B..2DED5 uses the clipped column count in 2DF2B/2DF62, then advances destination by fixed 0x130 after each row. With C columns and R rows, stride=C+304; the second pass starts at font glyph+(R-16)*2, destination+(R*stride)-5120, and executes sixteen rows. The bounded renderer now projects these actual linear addresses for clipped direct outline glyphs and uses the existing raw CHAIN reader. It rejects unavailable preceding words and discards out-of-frame writes; unbounded DOS memory side effects are not simulated. Full-size outline and normal captions retain previous safe host projection.

## Original-resource acceptance

Both sustained scene893/ref50205 finale diagnostics complete the actual ORC62/63 battles, restoration, CHNA movie ranges and 6E main-loop exit; checkpoint export/import is byte-identical. Single member 4140 events, 554 waits, 49 dialogues, 3535 movie events, 63 battle actions. Five member 4147 events, 561 waits, 49 dialogues, 3535 movie events, 91 battle actions. Both 12 pictures and one portrait. Strict assertions added to the previously missing single-member final commit oracle; both rerun with revised script. Diagnostic HP/attack fixture retained, not natural campaign reachability. Single-member raw search branch projection still omits residual native heap writes.

Formal world: 621 unique headers, 619 field, one battle paused, one event-limit (scene738); no stopped. Context-specific scene738 ends after 61 draw confirmations with verified original roster. All 16 earlier missing-party/menu witnesses reproduced with real resources: 12 end, 4 battle. The original empty-party 415-row witness remains 351 end, 48 battle, 14 stopped, 2 event-limit. Do not reinterpret as complete arbitrary scratch memory emulation.

MAPW contact 40 probes, 0 blocked. Stock phase11 68 referenced actions end, 4 unreferenced definitions retained. Enemy phase11 358 actions, 121 encounters executed; old simplified path still 3 blocked ORC62 samples. Enemy phase15 113 actions, 38 encounters, 3 same simplified path blocks. Correct scripted-normal ORC62 executes 3 action62 calls in 9 actions. Action119 real binding 24 actions, no block. All 22 special-state encounter diagnostics end.

New `tools/verify-rendering-200.mjs` checks actual font clipping (8 raw-word/linear-address comparisons), 12 scene7 field renders (11 rejected invalid frame draws handled without stopping), 29 original CHNA6C instructions on actual scene893 indexed map and palette, all 3016 real MENU.WSK border draws, and 1469 unique chapter-directory roots with no graph issue. The independent reference composes decoded original bank pixels and raw glyph masks; no DOS runtime pixel trace. Actual SETUP.SAV debug byte is 0, read for evidence only; mid-draw diagnostic wait remains unimplemented.

## Natural route recheck

Pristine new game progressed to scene8, guide recruitment, road, lab, recruitment and first real victory. Two older pixel hashes changed due to the now-native help panel and caption rendering. Before updating each oracle, an independent pixel comparison on the naturally reached screen was required and passed. The original values are preserved in the report. The natural route reached first victory in 10 actions, 828 GF frames, 259 callbacks, money520, RNG164. The historical idle-only post-victory counterfactual SHA-256 still differs (302884... vs 227089...). The old comparison remains strict and fails; root cause not determined, not an accepted natural-opening PASS. No later full natural replay/ending completed.

## Limits

All previous 262 manifest case definitions retained; one new original-resource raster case added (263 total). Core fallback tests and targeted full-resource probes, not full 263-case local acceptance. Formal Vite/Vitest, browser/Playwright, DOS differential, debug wait continuation, arbitrary native heap side effects and later natural checkpoint chain not completed. Prior original resource bundle remains private. Some old attached historical web checkpoint files may need re-upload before exact late-stage replay.
