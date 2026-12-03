# Batch193 — Preserve native text word boundaries

Baseline: supplied Batch192 archive. Original CHS resources, EXE and
natural checkpoints not available in this environment. No actual resource
or DOS replay claim.

The existing documented @2DF85 and @2E2C0 token rule is one byte for
space and two bytes otherwise (docs/formats/CHNA.md). The unknown
low-byte fallback in readDialogue consumed one byte and rescanned the
second as a possible control, causing false terminators or lost alignment.
Preserve both bytes as an explicit unknown token. Do not reinterpret
unknown words as executable CHNA or claim the exact original glyph.
This shared parser change also affects consumers of item and ORC text;
real resource compatibility requires replay. Four synthetic tests cover
control-like second bytes, overlapping $$, next opcode boundary and
truncation. Actual ref765 not closed.

WSK range errors now include resource label, requested frame and count;
slot190 raw origin errors now include origin, target, map cell base and
dimensions. Neither change relaxes guards, fabricates a frame, provides
raw DOS memory, or resolves scene7 or missing-actor scratch search.
A new synthetic sprite test confirms strict rejection and correct valid
frame decoding. Existing scratch test checks the diagnostic fields.

Verification: 1022/1022 offline core tests (5 added); core compile and
standalone player build pass. Architecture 1207 imports / zero violations
using global TypeScript; 1267 source refs validated; no native table
revalidation because EXE unavailable. Coordinator tests 19/19, previous
262 cases retained, baseline identity now 193. Standard typecheck and
Vite build blocked by vite/client absent, standard Vitest not installed.
No complete manifest run or actual CHNA/MAPA/ORC checks; no natural
progress change. Full original source validation remains necessary.

Optional tools/collect-repair-inputs-193.py creates a small private ZIP
of original EXEs/font and selected compressed LSK fragments for static
repair evidence only. Synthetic extraction fixture passes. No original
bytes, test snapshots or private ZIP included in this source release.
The limited pack is not a complete game installation; full CHS resources
and existing natural checkpoint are needed for integrated validation.
