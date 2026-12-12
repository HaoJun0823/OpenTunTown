#!/usr/bin/env python3
"""Re-run original-resource inventory and validate ledger/contract integrity.

Run npm run build:core first. Full scanner output stays in temporary local
files. No original bytecode, IDA graph, checkpoint or fabricated PASS rows
are exported. This report is not a release acceptance report.
"""
from __future__ import annotations
import argparse
import collections
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent


def module(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / "tools" / filename)
    result = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result


def histogram(items):
    return dict(sorted(collections.Counter(items).items()))


def scan(tool, game, output):
    proc = subprocess.run(["node", str(ROOT / "tools" / tool), str(game), str(output)],
                          cwd=ROOT, capture_output=True, text=True)
    if proc.returncode:
        raise RuntimeError(f"{tool} exited {proc.returncode}: {proc.stderr[-4000:]}")
    return json.loads(output.read_text(encoding="utf-8"))


def report(game):
    native = module("native_integrity_300", "audit-native-registry.py")
    release = module("release_integrity_300", "release-check.py")
    matrix = native.load(ROOT / "docs/engine/opcode-matrix.json")
    registry = native.load(ROOT / "docs/engine/function-registry.json")
    exe = (game / "TunTown.EXE").read_bytes()
    audited = native.validate(exe, matrix, registry)
    release.v.check_manifest()
    plan, by, chain = release.generated_plan()
    manifest = release.v.M
    cases = manifest["cases"]
    with tempfile.TemporaryDirectory(prefix="ott-integrity-") as local:
        local = Path(local)
        chna = scan("audit-chna.mjs", game, local / "chna.json")
        mapw = scan("audit-mapw.mjs", game, local / "mapw.json")
    native.require(chna["dispatchTableMatches"] and chna["dispatchCount"] == 119,
                   "CHNA dispatch mismatch")
    # The @ @ script terminator is not an entry in the 119-slot native table.
    observed = {int(k) for k in chna["decodedOpcodes"]}
    executed = {k for row in chna["dynamic"]["rows"] for k in row["executedOpcodes"]}
    chna_ops = set(range(chna["dispatchCount"]))
    mapw_ops = {o["id"] for b in mapw["banks"] for o in b["decodedOpcodes"]}
    pending = [x for x in matrix["entries"] if x["full_native_contract_review"] == "pending"]
    # Track actual archived evidence paths and fingerprints without making
    # their historical success an assertion about the current build.
    historical = {}
    for key, batch, rel in (
        ("naturalOpening",297,"cross-scene-restore-natural-297.json"),
        ("crossScene",297,"cross-scene-restore-regression-297.json"),
        ("nativeMixedFinale",298,"native-mixed-finale-regression-298.json"),
        ("returnSkip",299,"return-skip-regression-299.json"),
    ):
        p = ROOT / "docs/validation" / rel
        historical[key] = {"batch":batch,"path":p.relative_to(ROOT).as_posix(),
                           "sha256":hashlib.sha256(p.read_bytes()).hexdigest(),"status":"archived-evidence"}
    # These are documented addresses absent from the compact ledger, not
    # new IDA function starts or proof of a missing implementation.
    followup = []
    for addr, rel in (("0x2FCB3","docs/MIGRATION-291.md"),
                      ("0x341C5","docs/MIGRATION-283.md"),
                      ("0x34734","docs/MIGRATION-293.md")):
        path = ROOT / rel
        native.require(addr[2:] in path.read_text(encoding="utf-8").upper(),"Missing documented address " + addr)
        if not any(x["entry_address"] == addr for x in registry["entries"]):
            followup.append({"address":addr,"evidence":rel,"status":"not-in-compact-registry; resolve owner with fresh IDA export"})
    return {
        "scope":"Fresh native table, metadata consistency and original-resource inventory; bounded isolated CHNA probes; historical release dependency inventory. Not a semantic completion percentage or full release pass.",
        "baselineBatch":manifest["baselineBatch"],"playerBuild":manifest["playerBuild"],
        "originalExeSha256":native.sha256(exe),"nativeRegistry":audited,
        "historicalIdaFunctionCount":registry["native"].get("current_ida_function_count"),
        "functionClosures":histogram(x["status"] for x in registry["entries"]),
        "pendingByOwner":histogram(x["owner"] for x in pending),
        "documentedGapRows":sum(bool(x["known_gaps"]) for x in matrix["entries"]),
        "matrixRowsWithVerificationLinks":sum(bool(x["verification"]) for x in matrix["entries"]),
        "unregisteredDocumentedAddresses":followup,
        "chna":{"scope":chna["scope"],"chapters":chna["chapterCount"],
            "chapterNumbers":[x["chapter"] for x in chna["directory"]],
            "directorySlots":chna["directorySlots"],"distinctRoots":chna["distinctRoots"],
            "completeRoots":chna["completeRoots"],"decodedAddresses":chna["uniqueDecodedInstructionAddresses"],
            "observedDispatcherOpcodes":len(observed & chna_ops),"nonDispatcherValues":sorted(observed - chna_ops),
            "unobservedDispatcherOpcodes":sorted(chna_ops - observed),
            "referenceContexts":{k:chna["references"][k] for k in ("distinctContexts","scannable","complete")},
            "isolatedProbeResults":chna["dynamic"]["counts"],
            "isolatedTraceDispatcherOpcodes":len(executed & chna_ops),
            "isolatedTraceNonDispatcherValues":sorted(executed - chna_ops),
            "isolatedStopReasons":histogram(row.get("reason", "unspecified") for row in chna["dynamic"]["rows"] if row["kind"] in ("stopped","error"))},
        "mapw":{"scope":mapw["scope"],"headers":mapw["headers"],"referenced":mapw["referenced"],
            "banks":[{"bank":b["bank"],"entries":b["directory"]["entries"],"complete":b["scans"]["complete"],
                      "incomplete":[{"id":e["id"],"referencedRecords":e["referencedRecords"],"issues":e["issues"]}
                                    for e in b["entries"] if not e["complete"]]} for b in mapw["banks"]],
            "observedDispatcherOpcodes":len(mapw_ops & set(range(33))),
            "unobservedDispatcherOpcodes":sorted(set(range(33))-mapw_ops)},
        "releaseInventory":{"manifestCases":len(cases),"quickCases":sum(c["quick"] for c in cases),
            "browserRuleCases":len(release.BROWSERS),"excludedHistoricalTools":len(manifest["excluded"]),
            "generatedPlanCases":len(plan),"coldStartDependencyCases":len(chain),
            "coldStartNaturalStages":sum(k.startswith("natural-") and k!=release.GAP for k in chain),
            "coldStartOtherCases":sorted(k for k in chain if not (k.startswith("natural-") and k!=release.GAP)),
            "coldStartRemainingExternalSeedReferences":sum("{seed:" in token for k in chain for token in by[k]["cmd"]),
            "historicalSeedCount":len(manifest["seeds"]),"fullManifestExecuted":False,"coldStartExecuted":False},
        "archivedEvidence":historical,
        "limitations":["No fresh IDA owner export, full function closure or native differential.",
            "A missing static observation, isolated stop, or archived evidence link is not a runtime defect or proof of correctness.",
            "The Batch301 manifest includes selected recent restore/browser verifiers, not every Batch274–299 historical specialty; this audit does not rewrite historical expected hashes."]
    }


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("game_dir",type=Path)
    p.add_argument("output",type=Path)
    a=p.parse_args()
    result=report(a.game_dir.resolve())
    with a.output.open("x",encoding="utf-8") as f:
        json.dump(result,f,ensure_ascii=False,indent=2)
        f.write("\n")
    print(json.dumps({"baselineBatch":result["baselineBatch"],"nativeRegistry":result["nativeRegistry"],
                      "releaseInventory":result["releaseInventory"],"output":str(a.output)},ensure_ascii=False,indent=2))


if __name__ == "__main__":
    main()
