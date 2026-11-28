"""Run INSIDE the existing TunTown.EXE.i64 database using IDA Pro.

File > Script file... > this script. Optional environment variables:
OPENTUNTOWN_NATIVE_EXE = actual local original EXE if IDB path was moved
OPENTUNTOWN_IDA_EXPORT = local output JSON path (default .analysis/tuntown-functions.json)

Metadata only; no decompiled text, assembly listing or game resources exported.
This tool requires IDAPython and is not executed by the Web engine.
"""
import hashlib
import json
import os
from pathlib import Path
import ida_auto
import ida_funcs
import ida_nalt
import ida_segment
import ida_xref
import idaapi
import idautils
import idc


def main():
    ida_auto.auto_wait()
    exe=Path(os.environ.get("OPENTUNTOWN_NATIVE_EXE",ida_nalt.get_input_file_path()))
    data=exe.read_bytes()
    stored=ida_nalt.retrieve_input_file_md5()
    if not stored or bytes(stored).hex()!=hashlib.md5(data).hexdigest():
        raise RuntimeError("The provided EXE does not match the IDB input MD5")
    calltypes={ida_xref.fl_CF,ida_xref.fl_CN}
    jumptypes={ida_xref.fl_JF,ida_xref.fl_JN}
    rows=[]
    for start in sorted(set(idautils.Functions())):
        f=ida_funcs.get_func(start)
        if f is None or f.start_ea!=start:
            raise RuntimeError("Invalid IDA function entry")
        calls=[]
        jumps=[]
        refs=[]
        for ea in sorted(set(idautils.FuncItems(start))):
            direct=[]
            for x in idautils.XrefsFrom(ea,0):
                if x.type in calltypes:
                    direct.append(x.to)
                elif x.type in jumptypes:
                    owner=ida_funcs.get_func(x.to)
                    if owner is None or owner.start_ea!=start:
                        jumps.append({"site":ea,"target":x.to})
                elif not x.iscode:
                    kind="read" if x.type==ida_xref.dr_R else "write" if x.type==ida_xref.dr_W else "other"
                    refs.append({"site":ea,"target":x.to,"kind":kind})
            if direct:
                calls.extend({"site":ea,"target":to,"kind":"xref"} for to in sorted(set(direct)))
            elif idc.print_insn_mnem(ea).lower().startswith("call"):
                calls.append({"site":ea,"target":None,"kind":"unresolved-call"})
        rows.append({"start":start,"end":f.end_ea,
                     "chunks":[list(x) for x in idautils.Chunks(start)],
                     "name":ida_funcs.get_func_name(start),
                     "calls":calls,"external_jumps":jumps,"data_refs":refs})
    segments=[]
    for ea in idautils.Segments():
        s=ida_segment.getseg(ea)
        segments.append({"start":s.start_ea,"end":s.end_ea,"name":ida_segment.get_segm_name(s)})
    report={"schema_version":1,"ida_version":idaapi.get_kernel_version(),
            "native_md5":hashlib.md5(data).hexdigest(),"native_sha256":hashlib.sha256(data).hexdigest(),
            "idb_fingerprint_verified":True,"native_size":len(data),"segments":segments,"functions":rows}
    path=Path(os.environ.get("OPENTUNTOWN_IDA_EXPORT",".analysis/tuntown-functions.json"))
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Exported",len(rows),"function metadata entries to",path.resolve())


if __name__=="__main__":
    main()
