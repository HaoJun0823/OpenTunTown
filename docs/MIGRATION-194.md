# Batch194 — private repair-input verification

## Evidence and corrections

- All 13 supplied resource files match the private bundle manifest; native EXE matches the established SHA-256 fingerprint.
- The formatted dialogue reader at 2E2C0 / 2E362–2E43D discards one unknown low lead byte (`DEC ESI`). The direct reader at 2DF85 does not use this branch. This corrects Batch193's overgeneralization. The original dialogue opcodes 00/1B/1D/35/4F explicitly select panel mode. Other call sites retain word mode. Unverified 30h operands stay bounded. CHNA7 entry65 (reference765) has a dialogue instruction at 51180, data at 51186, a 16-byte low-lead sequence at 51218, and terminator at 51262. The next instruction remains 51264 (1Ch). The embedded bytes are not executed as CHNA commands; no terminator is inserted. This is text decoding evidence, not a full native page-layout replay.
- Scene7 header55828, entity slot7, ID10, GF9: WSK10 really contains one frame. Four directional sequences request indices 6,7,8,6,9,10. All 24 reference DWORD reads are within the decoded block and exceed 30000h, meeting the native JA 21541 guard at 2B33C. The world retains its original GF pose; the field renderer reports the rejected sprite rather than synthesizing a replacement frame. Strict archive access, pointer extents and battle validation remain strict. The actual DOS diagnostic overlay and any raw extent read at 2D43A–2D477 are not reproduced. Isolated real-resource actor preparation and 11 CHNA56 animation advances complete two cycles; no MAPW bytecode or full scene playthrough was invoked.
- Slot190: initialized executable supplies 16 zero dwords. At 1577A–15786 the map block base is assigned; the 1DCF6 search calculates unsigned delta from grid dataOffset. Position zero is outside the decoded cells. The negative-Y probe at 1DECD can read before the raw map allocation (160 bytes in scenes702/738, 640 in893). The bundle supplies neither those runtime bytes nor their prior writes. Keep the guard: no assumed failure, forced teleport, fabricated path, or memory fill. Full closure needs original runtime memory/branch evidence or legitimate complete replay context.

## Reproduction

From the source tree after `npm run build:core`:

```
node tools/verify-repair-inputs-194.mjs "<extracted private bundle>" "<report.json>"
```

The tool validates hashes, real CHNA data, real WSK/GF and map fragments, and the isolated animation service. Its VM trap prevents accidentally treating missing MAPW code as executed. Reports contain hashes, numeric offsets, counts and limitations, not original text or game assets. Existing full validation manifest retains its 262 cases; no failure rule is weakened. The private verification is a separate focused test, not a substitute for the full plan.

## Remaining

Original diagnostic overlay, unsafe native mouse extent access, slot190 raw memory, full installation replay, DOS differential and natural ending remain open. The provided fragment pack cannot run the full game.
