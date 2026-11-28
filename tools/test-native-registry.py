"""Pure metadata importer tests; run outside IDA with python."""
import copy
import importlib.util
import pathlib
import unittest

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


if __name__=="__main__":
    unittest.main()
