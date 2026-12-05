# Batch 211 — Pigu, Sirius, and preserved map result ownership

Baseline Batch210. Actual continuation of its stable record153/154 checkpoint:
SHA-256 9caf4e4e6d1a482bf70b32489bd2a0f9672efb50bb1dd5771b0f8dd6aeb34200.

## Natural progression

Walk through the original ghost-house exit to scene202, through the
farmland road to Linde's house. The first visit to two rooms was an
ordinary exploration detour; return to the exterior and talk to actor396.
Actual ORC54 victory: 129 actions, 4208 scans, four survivors. The
original script installs record155. Continue via the original roads
to mayor office597. Talk to actor1662 (1432); record156 commits.
Manufacture 69 bandages through the ordinary PDA menu; walk to scene307.
The initial pointer route to535 triggers original region320 before reaching
the actor. ORC55 actually wins (13 actions/462 scans) but the result script
stops on an unowned result map path. The failed run is retained, not
counted as completed. A later repaired pointer attempt commits the plot
but its obsolete pointer target is removed; excluded as a route error.
The accepted run uses ordinary approach to original region320 from the
same genuine checkpoint, with no injected position, flag or battle outcome.

## Original evidence and generalized correction

CHNAG chapter16, payload offsets 31269 / 31275 / 31283 / 31289 / 31299:
1C(600,634), 52(600,12908,0), 53(600), 21 arrival branch, and
15(8000h,8008h,600,0303h) before the original result restore.
Runtime diagnostic: actor600 is physical slot43 in the existing mask2
battle map draft, record type16, field09=3, behavior46, GF634, not a
detached overlay or combatant. The old interlude path guard rejected
this already-owned preserved actor. The result owner now explicitly
binds a single existing mask2 slot to the shared map command transaction.
52/53 and arrival checking use the same live draft and path pool; 52
clears the old behavior and releases its path through the existing
20C7F/20470 contract. Nested interlude and reserved/combat slot guards
remain. Wide CHNA type writes on the bound preserved result owner retain
the full native word (1F81C), then project AL when the mask2 overlay is
packed for restoration (15212/15218 and 345D9/34693).
Other result type writes retain their previous 0/3 constraints.
No identity, scene or encounter whitelist. One additional synthetic
test exercises path ownership, arrival, full live word vs packed byte,
and atomic rejection. Actual repaired region320 reaches record157;
packed actor600 type3 is observed after commit. This is not full
native array or DOS differential equivalence.

## Actual verification

Eight natural stages evaluated PASS against their actual reports;
seven exact adjacent links. Two actual victories, 142 actions,
4670 main scans, 519 waits, 138 dialogues. Two independent final-code
battle-stage replays (ORC54 and ORC55) reproduce both reports and
checkpoints byte-for-byte. The other six accepted stages were executed
before the production fix; they have not independently been re-run
under the final code. Offline core tests 1062/1062, coordinator 26/26,
architecture 1221 imports / zero violations, core and standalone player
build passed. Standard Vite/Vitest unavailable (vite/client missing,
vitest permission denied). Browser: {"status": "failed", "returnCode": 1, "logTail": "fact_tool/generated/interface/models.py\", line 32861, in bring_to_front\n  File \"/tmp/tmp.QlpUkOUI9D/artifact_tool_v2-2.8.66/artifact_tool/rpc/remote.py\", line 764, in __call__\n  File \"/tmp/tmp.QlpUkOUI9D/artifact_tool_v2-2.8.66/artifact_tool/rpc/client.py\", line 175, in call\nartifact_tool.rpc.client.RemoteError: Element ordering requires an owning element collection.\nTraceback (most recent call last):\n  File \u001b[35m\"/mnt/data/batch210-work/tools/verify-local-browser.py\"\u001b[0m, line \u001b[35m19\u001b[0m, in \u001b[35m<module>\u001b[0m\n    \u001b[31mexpect(page.get_by_role(\"button\",name=\"开始游戏\",exact=True)).to_be_visible(tim\u001b[0m\u001b[1;31meout=120000)\n    \u001b[0m\u001b[31m~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~\u001b[0m\u001b[1;31m^^^^^^^^^^^^^^^^\u001b[0m\n  File \u001b[35m\"/opt/pyvenv/lib/python3.13/site-packages/playwright/sync_api/_generated.py\"\u001b[0m, line \u001b[35m20529\u001b[0m, in \u001b[35mto_be_visible\u001b[0m\n    \u001b[31mself._sync\u001b[0m\u001b[1;31m(self._impl_obj.to_be_visible(visible=visible, timeout=timeout))\u001b[0m\n    \u001b[31m~~~~~~~~~~\u001b[0m\u001b[1;31m^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^\u001b[0m\n  File \u001b[35m\"/opt/pyvenv/lib/python3.13/site-packages/playwright/_impl/_sync_base.py\"\u001b[0m, line \u001b[35m115\u001b[0m, in \u001b[35m_sync\u001b[0m\n    return \u001b[31mtask.result\u001b[0m\u001b[1;31m()\u001b[0m\n           \u001b[31m~~~~~~~~~~~\u001b[0m\u001b[1;31m^^\u001b[0m\n  File \u001b[35m\"/opt/pyvenv/lib/python3.13/site-packages/playwright/_impl/_assertions.py\"\u001b[0m, line \u001b[35m765\u001b[0m, in \u001b[35mto_be_visible\u001b[0m\n    await self._expect_impl(\n    ...<5 lines>...\n    )\n  File \u001b[35m\"/opt/pyvenv/lib/python3.13/site-packages/playwright/_impl/_assertions.py\"\u001b[0m, line \u001b[35m85\u001b[0m, in \u001b[35m_expect_impl\u001b[0m\n    raise AssertionError(\n        f\"{out_message}\\nActual value: {actual}{error_message} {format_call_log(result.get('log'))}\"\n    )\n\u001b[1;35mAssertionError\u001b[0m: \u001b[35mLocator expected to be visible\nActual value: None\nError: element(s) not found \nCall log:\n  - Expect \"to_be_visible\" with timeout 120000ms\n  - waiting for get_by_role(\"button\", name=\"开始游戏\", exact=True)\n\u001b[0m\n"}.
Manifest451 retains all previous443 cases; full451 run and DOS
differential not performed. Natural ending not yet established.

## Continuation

Record157, scene307 (104,22), frame62725, money5996, creative points567,
99 bandages, 48 first aid kits. Original story has dismissed the three
followers. Lead Lele level25 HP126/126 MP10/70.
SHA-256 7cf0cb9ec450c2e7c000f6aeab846b6a30f34fd8e879740de2dae162d58f91f0.
Next genuine story objective: veterinarian on Cake North Road.
