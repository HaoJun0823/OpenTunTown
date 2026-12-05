# Batch 196 — bounded raw-search result proof / numeric draw diagnostics

Baseline Batch195. All 14 private resource entries still match the supplied SHA-256 manifest. No original game files are packaged.

## Slot190 / CHNA52 result projection

The actual EXE at 11618 allocates 0x400000 bytes, and 15780 places the main map at heap+0x50000. 1DD4D uses unsigned subtraction/division. The active route has at most 499 bytes (1DE40). Negative Y stops at Y=1; positive Y is forbidden at Y>=H-1 (1DEC0/1DF9D). With initial X>=1 the horizontal bounds are [1,W-1] (1E095/1E16F).

For the actual CHNA15 offset50883 operands [600,14076,0], scene893 grid W160/H30/D16, pristine scratch position 0 gives X=60 and Y=6710886. At any active search depth <=499, Y remains above H-1, so no downward leg is possible. The raw offset of every possible active path/candidate read lies in [-319596,396] (a conservative bound); negative offsets wrap to high unsigned values, not the positive target 14076. The candidate reads remain in the original allocated heap. All attempted directional marks are monotonic within a search (active bit20 can be cleared on backtrack); a bounded synchronous search with no possible target terminates at 1E432. This is a sufficient proof of the result branch, independent of the unknown pre-map marks, not a reconstruction of the native search trace.

1E432 releases the path buffer, clears F479, and 20CEB invokes 1F774 at the requested target. The projection retains target/PC and performs that same zero-footprint position update. It is enabled only for the known EXE compatibility fingerprint (not cryptographic authentication), and only if the proof premises hold. Other unknown origins remain guarded. `path-search` reports `attempts:null`, `proof.kind=raw-target-unreachable`, and `residualMemory=unmodeled`. No fabricated successful route, no arbitrary teleport, no guessed attempt count. Failed-buffer residuals and pre-/post-map writes are not represented, nor are their potential effects on other heap resources; this is a control-flow projection, not full DOS memory fidelity.

The private verification executes four actual 0x52 operands using scene893 original MAPA and decoded map plus a pristine scratch seed, in isolation. Selector600 takes the proven failure branch and placement; selectors26,566,543 subsequently allocate a same-address FF route. All four commands advance. Other missing native resources prevent running the entire ending here. The existing finale verifier now records `rawScratchProjections` separately; its requirements are unchanged.

## Field raster diagnostics

2B339/2B341 checks raw offset >30000h; 2B349..2B367 checks height>200 then width>320 and jumps to 215E6. Only read the exact available input words; valid decoding and strict pointer extent guards stay strict. 21541 draws four ten-digit decimal numbers via 2B1C0/2AF84/2AE8C at X100 and Y150,160,180,190, using the original 8x11 digit masks from EXE DS:5C1A. 135FA/13605/13610/1361C store actor ID, GF, EBX, EBX; the last two stores are EBX despite loading EAX. For scene7 slot7 the actual values are [10,9,0,28]. Use the startup ink/background (15/0) and opaque digit masks in the nonparty map actor pass. Clip final row at 200; do not emulate the offscreen write. Conditional diagnostic message and wait (215F0), runtime debug ink changes, independent-party stale diagnostic registers, exact DOS pass order, and unsafe pointer extents remain unresolved. Battle/strict archive accesses do not use the field relaxation.

## Verification

`npm run build:core`, `npm run test:core` (1040/1040), the two previous private checks and new `node tools/verify-repair-inputs-196.mjs "<private-dir>" "<report.json>"`. The new private check compares the original digit-mask renderer against an independent per-pixel decimal-divisor reference and executes the isolated original CHNA52 command sequence. No full DOS execution or complete game installation in this environment. No standard Vite/Vitest/browser or full 262-case acceptance run. Historical full party finale evidence is not rerun. Natural ending and residual memory parity remain open.
