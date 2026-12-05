# Batch 215 — Demon King Road, Sirius recruitment, church and volcanic warning

Baseline Batch214. Starting natural checkpoint SHA-256 36dd5bed645c4f5b8431abe4834330892c07c4c3e29d3613097409d63d9856a5.
Reuses the Batch214 route driver and its original menu-eligible developed-item
policy, rather than introducing another battle simulator.

## Genuine natural progress

Eleven accepted stages, ten adjacent exact checkpoint links.
ORC168 (15 actions/649 scans), ORC172 (10/285), original story ORC59
(3/59), ORC166 (18/1032), ORC60 (5/179): all five genuine victories.
Task158 complete after the Toy Master story; Dami and Three Musketeers
stay to help the cats by original script. Return to the ghost-house bridge
via ordinary portals and the actual road encounter. The original collision
with Sirius, reference1442, commits task160: Lion King surrenders and
Sirius600 / police dog547 join. Their native recruitment profiles are
level30 HP154 MP50 and level21 HP107 MP40. Prayer Road region1226
runs ORC60 and commits task161. Lele grows to level26.

## Original automatic audio request correction

Actual church entrance contact34212 runs CHNAE's long sequence, but
the first attempt stops at chapter14 offset25868 (opcode49, operands388,1).
WAV.LSK entry388 (one-based) decodes to 4776 bytes, starts
7e827586787a82787d797d7c7c787c7c, and lacks RIFF/WAVE and Creative
headers. The original code at 20A19..20ACA submits an automatic sample
request through a free channel; 39743 tests Creative and WAVE, and
39780..39798 returns a null handle for an unrecognized type.
38EA0 and 38EB0 explicitly test null and return. The caller does not
branch into a CHNA error on that return.

New bounded automaticRequestInfo distinguishes playable PCM from an
unrecognized native file type. For the latter, only actual decoded
entries within the reviewed channel-buffer size are accepted; no PCM
rate, header, sample bytes or audio duration is manufactured. CHNA49
keeps its native request event and advances. Strict sample() remains
strict, so the independent WebAudio owner can report an unsupported
sample instead of claiming successful playback. Valid PCM behavior
(including decoded files larger than 32768 bytes) stays unchanged.
The first implementation was too strict on long valid PCM and stopped
earlier; it was corrected and that failed attempt is retained.
Malformed WAVE, unreviewed VOC, missing/out-of-range resources and
unsafe unrecognized sizes remain explicit failures. No claim of full
AIL/DOS channel state or actual sound output for sample388.
Two new unit tests cover the resource distinction and real transaction
completion. A first test-only double-finish assertion was corrected.

## Church commit and forest approach

The corrected church run actually executes 1430 waits, 141 dialogues,
1265 movie events, original arrest and angel sequence, and volcanic
warning. Original CHNA dismisses the two temporary companions, returns
Lele to Demon King Road and commits tasks162/163. Same starting save,
no synthetic flags, inventory, position or result.
Replenish 25 Zeus Thunder and four universal bandages through original
PDA manufacture; actual collision with actor337/ref649 enters scene742.
Ordinary portals745/746 complete. New forest blocker: direct portal749
is not reachable using the existing bounded route. Actual contact with
actor337/ref1450 reaches CHNAE offsets30552,30562,30572; the third
opcode15 [488,65535,543,1768,...] stops on "CHNA placement footprint
outside decoded map". No correction or bypass claimed. Stable
pre-contact checkpoint remains scene746(36,10), frame78227.
Next batch should review the exact native placement/occupancy semantics
for that scene and actor, not force a portal or result.

## Verification

11/11 evaluated new natural stages, 10/10 adjacent SHA links.
Five victories, 51 actual battle actions, 2204 main scans,
1830 waits,286 dialogues,1265 movie events.
Four scoped independent repeats (ORC59, Sirius recruitment, church,
forest shortcut) reports and checkpoints byte-identical after functional
audio fix. Two further accepted route prefixes reproduced the exact
intermediate bridge/forest checkpoint bytes. Remaining accepted stages
not independently rerun under the final source.
Offline core1068/1068; coordinator26/26; 1226 architecture imports,
no violations. Core build and rebuilt standalone player passed.
Actual task162/163 checkpoint imported in Chromium, rendered, UI-saved,
mobile no-horizontal-overflow; no page errors or network requests.
This browser probe does not play the church movie or its sound;
the earlier separate anonymous-marker UI pickup test remains open.
Standard Vite/Vitest unavailable: missing vite/client and vitest
permission denial. Full489 acceptance, DOS differential, natural
ending remain unverified. No original resource archive distributed.

## Continuation

Task162/163, scene746(36,10), frame78227. Money3863, CP241.
Lele alone, level26, HP130/130, MP72/72. 99 Zeus Thunder, 99 universal
bandages, 99 first aid, 99 ordinary bandages, 13 MP pills.
Latest SHA-256 916fc2fa32e3ebae20e4d01cfd48970363c36753e5e8f1b8e29c31d8bbc58d0a.
