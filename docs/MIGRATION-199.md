# Batch 199 — direct glyph limits, full-glyph outline, indexed 6C panel

Baseline Batch198. No original assets included in the release. All 14 existing private source files/fragments match their manifest.

## Direct text bounds

2DD4B checks the unsigned X/Y against 5BFF/5C07 before C/M. At the verified initialized limits 320/200, 2DDE2..2DE70 draws min(16,320-X-1) columns and min(15,200-Y-1) rows, skipping the glyph when either count is zero. The outer 2DF85 still advances 16 pixels for an ordinary word. 6C sets text origin to rectangle+8 without setting these limit registers. The direct-screen projector uses these default bounds, rather than blocking at the panel's interior rectangle or a partially visible glyph. Explicit nondefault runtime clip registers and signed actor-caption clipping remain separate limitations.

## Full-size outline

DS:8122 bit0 selects 2DE9B..2DED5, independently of bit1. The first pass draws seven shadow neighbors per set bit. With a full 16-column/15-row glyph, the second pass rewinds ESI by 32 after reading 30 bytes, and EDI by 16*320 after advancing 15*320. It therefore starts one WORD before the glyph, one screen row above the origin, and reads sixteen rows. ChainFont.nativeWords retains this exact source read (including the last code-table WORD for index zero); no padded glyph is invented. Each set bit then writes ink and a right-shadow byte. The renderer clips writes to host framebuffer, and deliberately rejects clipped outline glyphs whose native stride/rewind would differ. The supplied original startup flags are zero; bit0 outline tests are explicit alternate flag inputs, not a claim that a specific natural scene enables bit0.

## Indexed 6C help panel

211A0..2121B sets 81E0=127, invokes 2EC34 and 35812, then calls 2DF85 at +8,+8. 2EC34 maps an existing palette index to the upper shade minus floor((R+2G+B)/32), with byte subtraction/upper clamp. Shared helper also serves the existing stock menu. 35812 skips the border below width or height 24; otherwise the eight MENU.WSK frames 296..303 are tiled with floor-divided counts in the native order (top, right, bottom-right, left, bottom-left, bottom). Normal game and battle rendering now apply the indexed panel/text pass before RGBA conversion; original movie, scroll and map-image buffers are copied rather than mutated. No reverse lookup of ambiguous RGB colors. The old fixed-color panel preview is removed. Actual MENU.WSK is absent; a missing bank or lookup is reported instead of fabricated border pixels. Border placement and composition have synthetic archive coverage; original bank pixels are not verified. The browser still projects accumulated screen layers, not exact VGA direct-display persistence.

## Resource-backed verification

The new private verifier checks actual initialized EXE limits, raw CHAIN font data (2714 glyphs), two native diagnostic strings under explicit alternate styles/coordinates (6 cases) against an independent raw-word/linear-write raster. Six distinct real CHNA6C instructions found in the five supplied chapters pass rectangle/layout and fill comparison against an independent indexed reference using a synthetic palette/framebuffer. No actual original MENU.WSK pixels, DOS trace or full ending claim. Prior 194..198 private verifiers rerun unchanged.

## Minimal supplement

tools/collect-repair-inputs-199.py reads the same original EXE identity, extracts WSK block1, scene893's four SMMAP blocks, MENU.WSK, and records only optional SETUP.SAV byte13. It does not run the game/tests, copy player saves, modify files, or include full archives. The collector has been tested using actual EXE/MAPA and explicitly synthetic archive data. The supplement will permit real WSK1/scene893/panel border verification, but is not a complete installation or raw DOS heap trace.

## Remaining limits

Diagnostic debug mid-draw pause/resume and real keyboard latch ownership remain unimplemented; actual SETUP integration has not been enabled. No full finale, actual postbattle anchor, original WSK1 frames/palette, full natural replay, browser run, native heap residual semantics or DOS differential validated this batch. Core fallback tests 1054/1054 (+6); 262 acceptance cases unchanged and not executed in full.
