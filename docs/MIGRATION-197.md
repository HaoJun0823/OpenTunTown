# Batch 197 — raw pointer headers / direct diagnostic text / finale step witnesses

Baseline: Batch196. All 14 supplied original resource files/fragments pass their manifest hash checks. No private original data is included in the release.

## Raw pointer header read

2D463 masks the frame word with 3FFh; 2D472 reads the raw DWORD and 2D477/2D47D read two unsigned dimension WORDs. The pointer rectangle has neither the draw path's offset limit nor its 320x200 dimension limit. `SpriteArchive.nativePointerExtent` reads only these known bytes and the world pointer path uses it instead of decoding the frame pixels. Strict pixel decode and battle services are unchanged. The map scan remains lazy and ordered. Reads extending outside the supplied decoded block remain guarded; the original pointer's access to neighboring DOS allocations is not reproduced. Scene7 WSK10 valid frame0 is 48x64; the five distinct invalid frame numbers 6..10 retain the correct raw draw rejection and pointer guard. This is not full scene7 input parity.

## Native direct text vs panel

2DF85 handles single-byte space, ## and $$; other pairs reach 2DD40. The downstream 2DD70/2DD87 handlers still recognize C/M without consuming glyph width. Page, variable and choice controls from formatted panels do not apply to this direct renderer. The explicit `direct` parser mode is used by CHNA 5E, 6C and 23 (the latter retains its separate byte-scan storage/PC semantics). Direct $$ does not consume **. Unknown glyph pairs retain their raw code for the CHAIN index-zero fallback, rather than being executed as dialogue controls. Existing generic word and panel modes are unchanged. Existing screen-text clipping/style limitations outside this scope remain.

## Diagnostic message projection

Original 143BE..143C3 loads SETUP.SAV byte offset13 minus 30h into DS:210C. The file is not in the private bundle; the initial EXE value is zero. At 215F0, suppression byte DS:235D exactly 1 skips the text/wait. Otherwise bit0 of DS:210C enables 2160D..21645: raw text at (68,100), present, clear DS:63F7, await equality to 1. Read the real message bytes from LE DS:229B and DS:2283. `OriginalDrawDiagnostic` implements this gate as a request description and a separate indexed raster using CHAIN.DSK masks. For startup flags0 the native per-bit store writes ink then three neighboring shadow bytes (2DED6..2DF0E); flags2 select ink-only. Outline bit0 mode is still rejected. The real resource raster is independently checked against raw big-endian CHAIN words and native write order. Normal game frame rejection metadata uses the EXE initial gate; actual SETUP.SAV is not automatically applied, and no mid-draw suspension, keyboard latch or resume is simulated. The standalone explicit raster test uses a synthetic setup byte, not an installed configuration or a native runtime trace. Numeric diagnostics still run before the gate.

## Final-scene continuation witness

With actual scene893 MAPA and grid, original initial lookup scratch and the Batch196 bounded failure projection, four CHNA52 commands (50883..50907) advance. Execute the next four actual CHNA53 operands at 50917,50921,50925,50929 in three explicitly repeated isolated groups, 12/12 advanced, position/occupancy 14076, shared descriptor 256 and busy FF buffer retained. No synthetic walk, no whole ending claim. The preceding temporary-lead 39, following 0F and 21 loop condition, battle restoration and full single-party ending were not executed. This is a more complete diagnostic witness, not the natural sequence or DOS heap parity.

## Verification

Core compile and fallback tests 1045/1045 (+5). Private checks 194,195,196,197 pass; 665 graph roots retain 627 complete / 38 missing-only / 0 other issues. Full 262-case acceptance definitions unchanged. Standard Vite/Vitest/browser, complete original installation, natural replay and DOS differential remain unavailable here. The result-only raw search projection has the same residual-memory limitations as Batch196.
