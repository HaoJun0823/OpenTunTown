# Batch 181 — Second northern campaign conclusion

The genuine Batch180 checkpoint (scene518, frame11931, task94) was
verified against its SHA-256. Ordinary movement and NPC interaction
(`--stage=t:542,inspect`) execute CHNA438, which jumps to CHNA1108.
The original ORC25 battle wins in 40 actions / 1091 scans, and ORC29
wins in 113 actions / 2830 scans. The first run stops at CHNA11
offset18169 before 46/48. A first attempted result type bridge
incorrectly assumed a combat owner; the explicit guard stopped it.
All three attempts have identical battle results.

Native evidence: 1F81C writes live CEF9; 1CBC9 calls 1CD03, 1C756
and 1CD4C. 1F317 zero-extends the operand into independent 575F1.
The actual scene157 actor392 at slot27 is a noncombat map record
(flags0, behavior0), unlike ORC29 combat binding714. The result
owner now reuses the established noncombat map-draft command
service for ordinary type0, GF and explicit path operations,
sharing the existing native path pool. The transient result map
projection is not persisted as a field record or treated as a
numeric combatant. Other type values, preserved/autonomous map
records, owner conflicts and uninitialized paths remain guarded.
Independent frame-delay writes are staged until ordinary restore
and reset at script completion. This is a bounded Web projection,
not full native occupancy/timing equivalence.

Accepted replay: both battles, subsequent result path choreography
(62 captured result frames), northern campaign conclusion, meeting,
party recruitment and normal checkpoint export/restore. 160 dialogue,
644 movie, 709 wait and two battle events. Final scene156 (9,20),
frame11990, records127 and128, money2684, CP126, 23 bandages and
10 first aid kits. Four party members remain. No forced results,
teleport or injection of attributes, flags or inventory.

Core compilation and 1004 offline core tests pass; 1205 architecture
imports, zero violations; standalone player rebuilt. Standard Vite/Vitest,
full fixed-battle/map suite, browser E2E and DOS differential not rerun.
The complete natural campaign and wider result-owner coverage remain
unverified.

Reproduce with `tools/verify-natural-middle-181.mjs` and the original
directory, Batch180 checkpoint, output report, `--stage=t:542,inspect`.
The failed attempts were uncommitted and are not playable saves.
Original proprietary assets and local reverse-engineering data are
excluded from the project archive.
