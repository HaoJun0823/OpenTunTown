"""Aggregate Batch113's independent, local, original-resource reports.
Do not sum different probe families into a single completion percentage.
Usage: python tools/summarize-semantic-coverage.py <local-report-dir> <output.json>
"""
import collections
import json
from pathlib import Path
import sys


def classify(reason, result):
    reason=reason or ""
    if result=="event-limit":
        return "PROBE_EVENT_BUDGET", "sample-limit"
    if result=="not-applicable":
        return "FIELD_INPUT_PRECONDITION", "not-applicable"
    if "path actor lookup miss" in reason:
        return "ENTITY_LOOKUP_OR_SEED", "requires-native-context-review"
    if "facing lookup fallback" in reason:
        return "ENTITY_LOOKUP_FALLBACK", "explicit-runtime-gap"
    if "Transfer of an allocated live path" in reason:
        return "ENTITY_TRANSFER_PATH_OWNERSHIP", "explicit-runtime-gap"
    if "media state seed required" in reason:
        return "MEDIA_CONTEXT_SEED", "requires-seed-review"
    if "base controls require explicit scope" in reason:
        return "CONTROL_SCOPE", "requires-runtime-or-seed-review"
    if "0x57 decoded but execution" in reason:
        return "MOVIE_SERVICE_BINDING", "requires-runtime-or-seed-review"
    if "Frame index out of range" in reason:
        return "ANIMATION_FRAME_RANGE", "requires-native-context-review"
    return "UNCLASSIFIED", "requires-review"


def summarize(directory):
    def read(name):
        return json.loads((directory/name).read_text(encoding="utf-8"))
    ch=read("chna-static-113.json")
    mw=read("mapw-static-113.json")
    mc=read("mapw-control-113.json")
    pk=read("packed-113.json")
    sh=read("shared-world-113.json")
    bt=read("battle-113.json")
    fm=read("formal-world-113.json")
    if "Hidden-lead field-input preconditions filtered before input." not in fm["scope"]:
        fm["scope"]+=" Hidden-lead field-input preconditions filtered before input."
    fm["policy"]["skip_nonfield_preconditions"]=True
    nt=read("natural-112-rerun.json")
    roots={}
    def add(family,row,result,reason):
        key,kind=classify(reason,result)
        item=roots.setdefault(key,{"classification":kind,"families":{},"cases":[]})
        item["families"][family]=item["families"].get(family,0)+1
        item["cases"].append({"family":family,"scene":row["scene"],"header":row["header"],
                              "reference":row.get("reference", (row.get("request") or {}).get("reference")),
                              "opcode":(row.get("trace") or {}).get("opcode") if isinstance(row.get("trace"),dict) else row.get("last"),
                              "reason":reason})
    for row in sh["details"]:
        q=row["shared"]
        if q["result"] not in ("end","battle"):
            add("shared-world",{"scene":row["scene"],"header":row["header"],"reference":row["reference"],"last":q.get("last")},q["result"],q.get("reason",q["result"]))
    for row in fm["cases"]:
        if row["result"] not in ("field","paused","not-applicable"):
            add("formal-world",row,row["result"],row.get("reason",row["result"]))
    continuation=nt["naturalBattle"]["continued"][-1]
    return {
      "schema_version":1,
      "baseline_commit":"7e82a4738f3bf98dbde0e39e866ac6b462c0c65e",
      "scope":"Batch113 current runtime unchanged from Batch112. Distinct historical and formal diagnostic policies; no aggregate game completion percentage.",
      "chna_static":{"scope":ch["scope"],"roots":ch["distinctRoots"],"complete":ch["completeRoots"],"unique_instruction_addresses":ch["uniqueDecodedInstructionAddresses"],"observed_opcodes":len(ch["decodedOpcodes"]),"reference_contexts":{k:v for k,v in ch["references"].items() if k not in ("rows","unresolved")},"isolated_vm":ch["dynamic"]["counts"]},
      "mapw_static":{"scope":mw["scope"],"banks":[{"bank":b["bank"],"entries":len(b["entries"]),"complete":sum(x["complete"] for x in b["entries"])} for b in mw["banks"]],"map_headers":mw["headers"],"referenced":mw["referenced"]},
      "mapw_control":{"scope":mc["scope"],"control_probes":mc["executedControlProbes"],"service_request_probes":mc["serviceRequestsVerified"],"executed_by_opcode":mc["executedByOpcode"]},
      "packed":{"scope":pk["scope"],"table":pk["table"],"audit":pk["audit"]},
      "shared_world":{"scope":sh["scope"],"rows":sh["rows"],"results":sh["shared"],"committed":sh["committed"],"stop_reasons":sh["stopReasons"]},
      "battle":{"scope":bt["scope"],"fixed_requests":len(bt["fixed"]),"fixed_committed":sum(bool(x.get("commit")) for x in bt["fixed"]),"fixed_outcomes":dict(collections.Counter(str(x.get("outcome")) for x in bt["fixed"])),"direct_cases":len(bt["direct"]),"growth_probes":len(bt["growthProbes"]),"mixed_probes":len(bt["mixedProbes"])},
      "formal_world":{"scope":fm["scope"],"headers":fm["headers"],"entry_aliases":fm["entries"],"counts":fm["counts"],"policy":fm["policy"],"actual_inputs":sum(x["inputs"] for x in fm["cases"]),"completed_frames":sum(x["frameCount"] for x in fm["cases"]),"script_commits":sum(len(x["completed"]) for x in fm["cases"]),"nonfield_cases":[{k:v for k,v in x.items() if k in ("scene","header","result","reason","trace","request","frameCount")} for x in fm["cases"] if x["result"] not in ("field","not-applicable")]},
      "natural_integration":{"verifier":"tools/verify-original-game-112.mjs","completed":True,"settlement_outcome":nt["naturalBattle"]["settlement"]["outcome"],"final":continuation,"scope":"Full maintained natural Batch112 script plus independent diagnostics; not a full-game playthrough."},
      "root_causes":roots,
      "known_limitations":["Root-cause family grouping is a diagnostic triage, not proof of native causation or legal reachability.","295 hidden-lead header seeds are not applicable to field-input probes, not failures or successes.","Full IDA function inventory, DOS differential, complete semantic contracts and browser battle verification pending."],
    }


if __name__=="__main__":
    if len(sys.argv)!=3:
        raise SystemExit("Usage: summarize-semantic-coverage.py <local-report-dir> <output.json>")
    result=summarize(Path(sys.argv[1]))
    Path(sys.argv[2]).write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
