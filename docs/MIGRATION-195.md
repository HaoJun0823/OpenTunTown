# Batch 195 — raw scratch step and ordered pointer scan

Baseline: Batch194. The supplied private bundle is still readable. Its manifest has **14** entries (9 original source files and 5 archive fragments); the Batch194 conversational count of 13 was an off-by-one. No original assets are included in this release.

## Native evidence and source corrections

- `2D43A..2D575`: the pointer scan returns on the first matched rectangle. The previous eager list construction read every later actor frame even after an earlier valid hit would have ended the scan. Now the candidate stream is lazy and the picker consumes candidates in physical slot order. A required read of an unavailable frame still blocks; it is not skipped or fabricated. The unsafe native extent read at `2D472..2D481` remains unresolved if actually reached.
- `1C6D3`, `21C21`, `20E80`: retain the original byte-anchor remainder times two in pointer rectangles and facing; no integer tile rounding or rejection of a valid unaligned byte anchor. Existing normal tile helper remains available.
- `1D18D..1D261`, `1DC18`: decode shared path bytes first, then use raw 32-bit relative address/pixel arithmetic for the verified zero-footprint/GF scratch carrier. Ordinary actor path projection remains strictly bounded to decoded cells. Preserve the last direction, one PC decrement per grouped move, shared cursor and occupancy. Do not guess path bytes.
- `20D04..20D61`: target comparison happens on entry only; the offscreen loop can consume FF after reaching target. Previously the scratch loop could keep a busy path buffer incorrectly. The new code preserves the distinct visible-arrival case, which retains FF until the native caller consumes it.
- `1DE12`, `1E618..1E69A`: a same-address raw search allocates and writes FF without a marked origin read. The actual full-pool branch at `20CB9..20CEB` may place a raw target without a search. Both branches are safe for the represented zero-footprint carrier, without pretending the address is a tile. Unknown nonzero-distance raw searches remain guarded; failed projection leaves input registers/pool unchanged.

## Verified scope

Core fallback tests: 1034/1034 (+7). Core compile, native registry/architecture and player build separately recorded in the machine report.
`verify-repair-inputs-195.mjs` checks all manifest hashes, uses the actual five CHNA files and four original map fragments, and runs explicit isolated scratch contexts. 665 distinct script roots: 627 complete static graphs; 38 only missing unsupplied cross-chapter references; no other graph issues. This is not dynamic story coverage. Four maps pass same-address, supplied path-byte and genuine full-pool operations; each retains the unknown-search guard. These are diagnostic contexts, not searches witnessed in DOS.
The historical local `finale-sustained` stop (scene893, CHNA15 50883) matches the actual 0x52 operands [600,14076,0]. Subsequent selectors are 26,566,543 with the same target. For a pristine origin zero and the unmodified grid header, native unsigned origin X=60, Y=6710886; target X=155, Y=21. Origin DWORD is 8; the expected first negative-Y candidate read at 1DED3 is map-base-640. This is static derivation, NOT an observed live memory value. Need original runtime map allocation bytes / path result to determine that search. Do not silently force failure or alter the single-party test.

## Reproduction

```
npm run build:core
npm run test:core
node tools/verify-repair-inputs-194.mjs "<private extracted directory>" "<report194.json>"
node tools/verify-repair-inputs-195.mjs "<private extracted directory>" "<report195.json>"
```

Full 262-case plan retained without weakening any rule. No complete original install, natural checkpoint replay, DOS execution, standard Vite/Vitest, or browser run in this environment. The invalid sprite diagnostic overlay, unsafe pointer extent when reached, nonzero-distance raw search, single-lead finale, and natural ending remain open.
