"""Pure metadata importer tests; run outside IDA with python."""
import copy
import importlib.util
import pathlib
import unittest
import tempfile
import struct

p=pathlib.Path(__file__).with_name("audit-native-registry.py")
spec=importlib.util.spec_from_file_location("audit_native_registry",p)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class RegistryTests(unittest.TestCase):
    def setUp(self):
        self.registry={"native":{"sha256":"fixture","historical_ida_function_count":1312},
                       "entries":[{"entry_address":"0x1005"},{"entry_address":"0x1010"},{"entry_address":"0x2001"},{"entry_address":"0x4000"}]}
        self.export={"schema_version":1,"native_sha256":"fixture","idb_fingerprint_verified":True,
                     "functions":[{"start":0x1000,"end":0x1020,"chunks":[[0x1000,0x1020],[0x2000,0x2010]],
                                   "calls":[{"target":0x3001},{"target":None},{"target":0x2001}]},
                                  {"start":0x3000,"end":0x3010,"chunks":[[0x3000,0x3010],[0x2000,0x2010]],"calls":[]}]}

    def test_interior_and_shared_tails(self):
        q=m.attach_ida(self.export,self.registry)
        self.assertEqual(q["ida_function_count"],2)
        self.assertEqual(q["historical_ida_function_count"],1312)
        self.assertEqual(q["owner_resolutions"],{"unique":2,"ambiguous":1,"unresolved":1})
        self.assertEqual(q["unique_resolved_call_edges"],1)
        self.assertEqual(q["functions"][0]["callees"],["0x03000"])
        self.assertEqual(q["functions"][1]["callers"],["0x01000"])
        self.assertTrue(all(x["audit_status"]=="unreviewed" for x in q["functions"]))
        self.assertEqual(q["unresolved_call_sites"],2)

    def test_explicit_direct_call_bytes_and_target(self):
        data=bytearray(0x19E05)
        data[0x19E00]=0xE8
        struct.pack_into("<i",data,0x19E01,0x100)
        edge={"native_call_site":"0x10000","to_entry":"0x10105"}
        m.validate_direct_call(data,edge)
        with self.assertRaisesRegex(ValueError,"target mismatch"):
            m.validate_direct_call(data,{**edge,"to_entry":"0x10106"})
        data[0x19E00]=0x90
        with self.assertRaisesRegex(ValueError,"opcode mismatch"):
            m.validate_direct_call(data,edge)
        with self.assertRaisesRegex(ValueError,"outside executable"):
            m.validate_direct_call(data,{**edge,"native_call_site":"0x10001"})

    def test_other_executable_rejected(self):
        self.export["native_sha256"]="different"
        with self.assertRaisesRegex(ValueError,"different executable"):
            m.attach_ida(self.export,self.registry)

    def test_unverified_idb_rejected(self):
        self.export["idb_fingerprint_verified"]=False
        with self.assertRaisesRegex(ValueError,"fingerprint"):
            m.attach_ida(self.export,self.registry)

    def test_duplicate_function_rejected(self):
        self.export["functions"].append(copy.deepcopy(self.export["functions"][0]))
        with self.assertRaisesRegex(ValueError,"Duplicate"):
            m.attach_ida(self.export,self.registry)

    def test_invalid_chunk_rejected(self):
        self.export["functions"][0]["chunks"][1]=[0x2000,0x1FFF]
        with self.assertRaisesRegex(ValueError,"Invalid function chunk"):
            m.attach_ida(self.export,self.registry)


    def test_exact_source_ref_and_stale_line(self):
        with tempfile.TemporaryDirectory() as d:
            root=pathlib.Path(d)
            (root/"owner.ts").write_text("first\ncase 1:\nlast\n",encoding="utf-8")
            ref={"path":"owner.ts","line":2,"anchor":"case 1:"}
            m.validate_source_ref(ref,root,"test")
            with self.assertRaisesRegex(ValueError,"Stale source anchor"):
                m.validate_source_ref({**ref,"line":1},root,"test")
            with self.assertRaisesRegex(ValueError,"Stale source line"):
                m.validate_source_ref({**ref,"line":0},root,"test")

    def test_descriptive_refs_without_line(self):
        with tempfile.TemporaryDirectory() as d:
            root=pathlib.Path(d)
            (root/"owner.ts").write_text("function owner() {}\n",encoding="utf-8")
            m.validate_source_ref({"path":"owner.ts","mapping":"projection"},root,"test")
            m.validate_source_ref({"path":"owner.ts","anchor":"owner()","mapping":"projection"},root,"test")
            with self.assertRaisesRegex(ValueError,"Stale source anchor"):
                m.validate_source_ref({"path":"owner.ts","anchor":"missing()"},root,"test")
            with self.assertRaisesRegex(ValueError,"Missing source reference"):
                m.validate_source_ref({"path":"absent.ts"},root,"test")


class LedgerMetadataTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root=pathlib.Path(self.temp.name)
        (self.root/"evidence.md").write_text("synthetic evidence",encoding="utf-8")
        self.matrix={"entries":[
            {"key":"CHNA:0x00","dispatcher":"CHNA","handler_entry":"0x1000","function_start":"0x1000",
             "audit_status":"partial","source":{"document":"evidence.md"},"verification":[{"evidence":"evidence.md"}],
             "full_native_contract_review":"pending","native_diff":"not_available"},
            {"key":"CHNA:0x01","dispatcher":"CHNA","handler_entry":"0x1005","function_start":"0x1000",
             "audit_status":"partial","source":{"document":"evidence.md"},"verification":[],
             "full_native_contract_review":"pending","native_diff":"not_available"}],
            "counts":{"CHNA":2,"MAPW_LIVE":0,"MAPW_PACKED":0,"dispatch_entries":2,
                      "distinct_handler_entry_addresses":2,"audit_status":{"CHNA":{"partial":2},"MAPW_LIVE":{},"MAPW_PACKED":{}}}}
        edge={"from_entry":"0x1000","to_entry":"0x1005","evidence":"evidence.md"}
        self.registry={"native":{"ida_owner_resolutions":{"unique":2,"unresolved":1}},
                       "entries":[{"entry_address":a,"ida_function_start":o,"evidence":["evidence.md"],"implementation_refs":[]}
                                  for a,o in [("0x1000","0x1000"),("0x1005","0x1000"),("0x3000",None)]],
                       "documented_dependencies":[edge,dict(edge)]}
    def audit(self):
        return m.validate_ledger_metadata(self.matrix,self.registry,self.root)
    def test_entry_owner_and_relation_counts_distinct(self):
        q=self.audit()
        self.assertEqual(q["archived_ida_owner_entries"],2)
        self.assertEqual(q["archived_ida_distinct_owners"],1)
        self.assertEqual(q["archived_ida_unresolved_entries"],1)
        self.assertEqual(q["distinct_documented_relations"],1)
        self.assertEqual(q["pending_native_closure_entries"],2)
        self.assertEqual(q["native_differential_available_entries"],0)
    def test_stale_summary_rejected(self):
        self.matrix["counts"]["audit_status"]["CHNA"]={"partial":1,"decoded":1}
        with self.assertRaisesRegex(ValueError,"Stale audit status summary"):
            self.audit()
    def test_stale_battle_eligibility_summary_rejected(self):
        row=self.matrix["entries"][1]
        row["dispatcher"]="MAPW_LIVE"
        row["battle_context"]="bounded-entry"
        self.matrix["counts"].update(CHNA=1,MAPW_LIVE=1,
             audit_status={"CHNA":{"partial":1},"MAPW_LIVE":{"partial":1},"MAPW_PACKED":{}},
             battle_mapw_bounded_entries=1,battle_mapw_rejected_entries=0)
        self.audit()
        self.matrix["counts"]["battle_mapw_bounded_entries"]=0
        with self.assertRaisesRegex(ValueError,"Stale battle MAPW eligibility"):
            self.audit()

    def test_wrong_dispatch_owner_rejected(self):
        self.matrix["entries"][0]["function_start"]="0x1005"
        with self.assertRaisesRegex(ValueError,"owner mismatch"):
            self.audit()
    def test_wrong_archive_resolution_summary_rejected(self):
        self.registry["native"]["ida_owner_resolutions"]={"unique":3,"unresolved":0}
        with self.assertRaisesRegex(ValueError,"Stale archived IDA"):
            self.audit()
    def test_free_text_not_evidence(self):
        self.matrix["entries"][0]["verification"].append("a prose claim")
        with self.assertRaisesRegex(ValueError,"Invalid evidence path"):
            self.audit()
    def test_absolute_or_missing_evidence_rejected(self):
        for value in (str(self.root/"evidence.md"),"missing.md"):
            self.matrix["entries"][0]["source"]["document"]=value
            with self.subTest(value=value),self.assertRaisesRegex(ValueError,"Invalid evidence path"):
                self.audit()

if __name__=="__main__":
    unittest.main()
