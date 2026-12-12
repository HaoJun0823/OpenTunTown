"""Validate the semantic audit ledgers against a real local executable.
Optional IDAPython export is read only; the full function graph stays local.

python tools/audit-native-registry.py /path/to/TunTown.EXE
python tools/audit-native-registry.py /path/to/TunTown.EXE --ida-export .analysis/tuntown-functions.json --output .analysis/native-audit.json
"""
import argparse
import collections
import hashlib
import json
import pathlib
import re
import struct

ROOT = pathlib.Path(__file__).resolve().parent.parent
TABLES = {
    "CHNA": (0x4F3C0, 119, "src/core/script/ChnaOpcodes.ts", "CHNA_HANDLERS"),
    "MAPW_LIVE": (0x4F2B8, 33, "src/core/scene/MapwArchive.ts", "MAPW_HANDLERS"),
    "MAPW_PACKED": (0x4F33C, 33, "src/core/scene/PackedMapw.ts", "PACKED_MAPW_HANDLERS"),
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def integer(x):
    return type(x) is int


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def validate_source_ref(ref, root, key):
    """An exact source anchor must stay on its documented line.
    Mapping-only references remain descriptive, not certified locations.
    """
    path = root / ref["path"]
    require(path.is_file(), "Missing source reference " + key + " " + ref["path"])
    lines = path.read_text(encoding="utf-8").splitlines()
    if "line" in ref:
        require(integer(ref["line"]) and 1 <= ref["line"] <= len(lines), "Stale source line " + key)
        require(isinstance(ref.get("anchor"), str) and bool(ref["anchor"]), "Missing exact anchor " + key)
        require(ref["anchor"] in lines[ref["line"]-1], "Stale source anchor " + key + " " + ref["anchor"])
    elif "anchor" in ref:
        require(isinstance(ref["anchor"], str) and bool(ref["anchor"]) and any(ref["anchor"] in line for line in lines),
                "Stale source anchor " + key + " " + str(ref["anchor"]))



def validate_ledger_metadata(matrix, registry, root=ROOT):
    """Check derived counts and evidence ownership without promoting maturity.

    IDA owners here are archived metadata, not a fresh database export.
    A documented relation may appear under several evidence records.
    """
    entries = matrix["entries"]
    native_entries = registry["entries"]
    modes = tuple(TABLES)
    statuses = {mode: dict(collections.Counter(x["audit_status"] for x in entries
                if x["dispatcher"] == mode)) for mode in modes}
    counts = matrix["counts"]
    for mode in modes:
        require(counts[mode] == sum(statuses[mode].values()), "Stale dispatcher count: " + mode)
    require(counts["dispatch_entries"] == len(entries), "Stale dispatch entry count")
    require(counts["distinct_handler_entry_addresses"] == len({x["handler_entry"] for x in entries}),
            "Stale distinct handler count")
    require(counts["audit_status"] == statuses, "Stale audit status summary")
    # Bounded battle eligibility is separate from full native closure.
    if "battle_mapw_bounded_entries" in counts or "battle_mapw_rejected_entries" in counts:
        live = [x.get("battle_context") for x in entries if x["dispatcher"] == "MAPW_LIVE"]
        require(all(x in ("bounded-entry", "not-migrated") for x in live), "Invalid live battle context")
        require(counts.get("battle_mapw_bounded_entries") == live.count("bounded-entry") and
                counts.get("battle_mapw_rejected_entries") == live.count("not-migrated"),
                "Stale battle MAPW eligibility summary")
    owner_by_entry = {x["entry_address"]: x["ida_function_start"] for x in native_entries}
    owners = [x for x in owner_by_entry.values() if x is not None]
    for x in entries:
        require(x["handler_entry"] in owner_by_entry and x["function_start"] == owner_by_entry[x["handler_entry"]],
                "Matrix/registry owner mismatch: " + x["key"])
    archived = registry["native"].get("ida_owner_resolutions")
    if archived is not None:
        require(archived == {"unique":len(owners),"unresolved":len(owner_by_entry)-len(owners)},
                "Stale archived IDA owner resolution summary")
    evidence = []
    root = root.resolve()
    def check_evidence(value, key):
        require(isinstance(value, str) and bool(value), "Missing evidence path: " + key)
        ref = pathlib.Path(value)
        resolved = (root / ref).resolve()
        require(not ref.is_absolute() and root in resolved.parents and resolved.is_file(),
                "Invalid evidence path: " + key + " " + value)
        evidence.append(value)
    for x in entries:
        check_evidence(x["source"]["document"], x["key"])
        for v in x["verification"]:
            check_evidence(v if isinstance(v,str) else v.get("evidence"), x["key"])
    for x in native_entries:
        for v in x["evidence"]:
            check_evidence(v, x["entry_address"])
    for e in registry["documented_dependencies"]:
        check_evidence(e["evidence"], e["from_entry"] + "->" + e["to_entry"])
    edges = {(e["from_entry"],e["to_entry"]) for e in registry["documented_dependencies"]}
    return {"archived_ida_owner_entries":len(owners),
            "archived_ida_distinct_owners":len(set(owners)),
            "archived_ida_unresolved_entries":len(owner_by_entry)-len(owners),
            "archived_ida_unresolved_addresses":sorted(k for k,v in owner_by_entry.items() if v is None),
            "distinct_documented_relations":len(edges),
            "evidence_path_references":len(evidence),
            "distinct_evidence_paths":len(set(evidence)),
            "pending_native_closure_entries":sum(x["full_native_contract_review"] == "pending" for x in entries),
            "native_differential_available_entries":sum(x["native_diff"] != "not_available" for x in entries),
            "registry_entries_without_implementation_refs":sum(not x["implementation_refs"] for x in native_entries),
            "scope":"Metadata integrity only; archived owners, evidence existence and row counts do not certify native closure."}


def validate_direct_call(exe, edge):
    """An explicitly documented E8 rel32 call in this audited LE code object.
    Verify bytes/target, not ownership of all caller instructions or graph closure.
    Caller invokes this only after verifying the executable fingerprint.
    """
    site = int(edge["native_call_site"], 16)
    target = int(edge["to_entry"], 16)
    offset = 0x19E00 + site - 0x10000
    require(site >= 0x10000 and offset + 5 <= len(exe), "Direct call site outside executable")
    require(exe[offset] == 0xE8, "Direct call opcode mismatch")
    require(site + 5 + struct.unpack_from("<i", exe, offset + 1)[0] == target,
            "Direct call target mismatch")


def validate(exe, matrix, registry, root=ROOT):
    require(sha256(exe) == registry["native"]["sha256"], "Native EXE fingerprint differs from audited build")
    require(sha256(exe) == matrix["baseline"]["native_sha256"], "Matrix fingerprint mismatch")
    require(hashlib.md5(exe).hexdigest() == registry["native"]["md5"], "Native MD5 mismatch")
    entries = matrix["entries"]
    ids = {x["key"]: x for x in entries}
    require(len(ids) == len(entries) == 185, "Missing or duplicate dispatch entries")
    for mode, (off, count, file, symbol) in TABLES.items():
        src = (root / file).read_text(encoding="utf-8")
        match = re.search(r"\b" + symbol + r"(?:\s*:[^=]+)?=Object\.freeze\(\[([^]]+)\]", src, re.S)
        require(match is not None, "Missing TS handler table: " + symbol)
        ts = [int(x, 16) for x in re.findall(r"0x[0-9a-fA-F]+", match.group(1))]
        native = [0x10000 + struct.unpack_from("<I", exe, off + 4 * op)[0] for op in range(count)]
        require(ts == native, "Native/TS handler mismatch: " + mode)
        for op, addr in enumerate(native):
            key = f"{mode}:0x{op:02X}"
            require(key in ids, "Missing " + key)
            row = ids[key]
            require(row["dispatcher"] == mode and row["opcode"] == op, "Wrong opcode key " + key)
            require(int(row["handler_entry"], 16) == addr, "Wrong native address " + key)
            require(int(row["source"]["native_table_file_offset"], 16) == off + 4*op, "Wrong table offset " + key)
            require(row["audit_status"] in ("unreviewed","decoded","partial","implemented","verified","replaced","excluded"), "Invalid status " + key)
            require(bool(row["current_ts_implementation"]), "Missing implementation/decoder reference " + key)
            for ref in row["current_ts_implementation"]:
                validate_source_ref(ref, root, key)
    addresses = {x["entry_address"]: x for x in registry["entries"]}
    require(len(addresses) == len(registry["entries"]), "Duplicate native entry")
    registered = []
    for addr, item in addresses.items():
        for ref in item["implementation_refs"]:
            validate_source_ref(ref, root, addr)
        for key in item["dispatch_entries"]:
            require(key in ids and ids[key]["handler_entry"] == addr, "Wrong registry mapping " + key)
            registered.append(key)
    require(sorted(registered) == sorted(ids), "Incomplete registry dispatch mapping")
    verified_direct_calls = 0
    for edge in registry["documented_dependencies"]:
        require(edge["from_entry"] in addresses and edge["to_entry"] in addresses, "Unknown documented edge target")
        require((root / edge["evidence"]).is_file(), "Missing documented evidence")
        if "native_call_site" in edge:
            validate_direct_call(exe, edge)
            verified_direct_calls += 1
    metadata = validate_ledger_metadata(matrix, registry, root)
    return {
        "metadata_integrity": metadata,
        "dispatch_entries": len(entries),
        "distinct_dispatch_entries": len({x["handler_entry"] for x in entries}),
        "known_native_entries": len(addresses),
        "matrix_source_refs": sum(len(row["current_ts_implementation"]) for row in entries),
        "registry_source_refs": sum(len(row["implementation_refs"]) for row in addresses.values()),
        "documented_dependencies": len(registry["documented_dependencies"]),
        "verified_direct_call_sites": verified_direct_calls,
        "status": {mode: dict(collections.Counter(x["audit_status"] for x in entries if x["dispatcher"] == mode)) for mode in TABLES},
        "ida_function_count": None,
        "ida_export_status": "unavailable",
    }


def attach_ida(export, registry):
    """Resolve actual IDA function owners, including shared tail chunks.
    Do not conflate dispatch labels with function starts or classify functions.
    Reject mismatched fingerprints, invalid ranges and duplicate function starts.
    """
    require(export.get("schema_version") == 1, "Unsupported IDA export version")
    require(export.get("native_sha256") == registry["native"]["sha256"], "IDA export is for a different executable")
    require(export.get("idb_fingerprint_verified") is True, "IDA input fingerprint was not verified")
    functions = export.get("functions")
    require(isinstance(functions, list) and len(functions)>0, "IDA export has no functions")
    starts, chunks = set(), []
    for f in functions:
        start, end = f.get("start"), f.get("end")
        require(integer(start) and integer(end) and 0 <= start < end, "Invalid function range")
        require(start not in starts, "Duplicate function entry")
        starts.add(start)
        require(isinstance(f.get("chunks"), list) and f["chunks"], "Missing function chunks")
        require(any(a == start for a,b in f["chunks"]), "No entry chunk")
        for a,b in f["chunks"]:
            require(integer(a) and integer(b) and 0 <= a < b, "Invalid function chunk")
            chunks.append((a,b,start))
    # Dispatch labels can point into a chunk and a tail may be shared.
    def owners(addr):
        return sorted({start for lo,hi,start in chunks if lo<=addr<hi})
    entry_owners = []
    for entry in registry["entries"]:
        addr = int(entry["entry_address"], 16)
        matches = owners(addr)
        entry_owners.append({"entry_address":entry["entry_address"],"function_starts":[f"0x{x:05X}" for x in matches],
                             "resolution":"unique" if len(matches)==1 else "ambiguous" if matches else "unresolved"})
    calls = set()
    unresolved_calls=0
    function_rows=[]
    for f in functions:
        callees=set()
        unresolved=0
        for x in f.get("calls", []):
            target=x.get("target")
            if target is None:
                unresolved_calls+=1
                unresolved+=1
                continue
            require(integer(target), "Invalid call target")
            matches=owners(target)
            if len(matches)!=1:
                unresolved_calls+=1
                unresolved+=1
            else:
                calls.add((f["start"],matches[0]))
                callees.add(matches[0])
        function_rows.append({"start":f"0x{f['start']:05X}","end":f"0x{f['end']:05X}",
                              "chunks":[[f"0x{a:05X}",f"0x{b:05X}"] for a,b in f["chunks"]],
                              "classification":"unknown","audit_status":"unreviewed",
                              "native_diff":"not_available","callees":[f"0x{x:05X}" for x in sorted(callees)],
                              "unresolved_call_sites":unresolved,"implementation_refs":[]})
    callers=collections.defaultdict(set)
    for a,b in calls:
        callers[b].add(a)
    for f in function_rows:
        f["callers"]=[f"0x{x:05X}" for x in sorted(callers[int(f["start"],16)])]
    # No native function name, raw code, or IDA database is copied.
    return {"ida_export_status":"metadata-imported",
            "ida_function_count":len(functions),"historical_ida_function_count":registry["native"]["historical_ida_function_count"],
            "functions":sorted(function_rows,key=lambda f:int(f["start"],16)),
            "entry_owners":entry_owners,
            "owner_resolutions":dict(collections.Counter(x["resolution"] for x in entry_owners)),
            "unique_resolved_call_edges":len(calls),"unresolved_call_sites":unresolved_calls,
            "note":"Classification and complete indirect-call/branch analysis still pending; do not infer semantic completeness."}


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("exe",type=pathlib.Path)
    p.add_argument("--ida-export",type=pathlib.Path)
    p.add_argument("--output",type=pathlib.Path)
    a=p.parse_args()
    matrix=load(ROOT/"docs/engine/opcode-matrix.json")
    registry=load(ROOT/"docs/engine/function-registry.json")
    report=validate(a.exe.read_bytes(),matrix,registry)
    if a.ida_export:
        report.update(attach_ida(load(a.ida_export),registry))
    data=json.dumps(report,ensure_ascii=False,indent=2)+"\n"
    if a.output:
        a.output.parent.mkdir(parents=True,exist_ok=True)
        a.output.write_text(data,encoding="utf-8")
    print(data,end="")


if __name__ == "__main__":
    main()
