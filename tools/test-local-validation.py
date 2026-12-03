"""Test the coordinator's own report contracts, not the game engine."""
import importlib.util,json,tempfile,unittest,sys,os
from pathlib import Path
spec=importlib.util.spec_from_file_location("coordinator",Path(__file__).with_name("validate-local.py"))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class Contracts(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.p=Path(self.tmp.name);self.report=self.p/"report.json";self.log=self.p/"out.log"
    def tearDown(self):self.tmp.cleanup()
    def result(self,rule,data,**kw):
        m.write_json(self.report,data)
        return m.evaluate({"rule":rule,"report":True,**kw},self.report,self.log,[])[0]
    def test_manifest(self):m.check_manifest()
    def test_zero_exit_fixed_not_pass(self):
        self.assertEqual(self.result("fixed-victory",{"cases":[{"committed":False,"outcome":1,"phase":"script","reason":"witness"}]},expectedCount=1),"FAIL")
    def test_fixed_pass(self):
        self.assertEqual(self.result("fixed-victory",{"cases":[{"committed":True,"outcome":2,"phase":"field"}]},expectedCount=1),"PASS")
    def test_empty_fixed_not_pass(self):
        self.assertEqual(self.result("fixed-victory",{"cases":[]},expectedCount=1),"FAIL")
    def test_map_pause(self):
        self.assertEqual(self.result("formal-world",{"headers":1,"entries":1,"counts":{"paused":1},"cases":[{"result":"paused"}]}),"PARTIAL")
    def test_inventory_is_not_pass(self):self.assertEqual(self.result("inventory",[{}]),"INFO")
    def test_expected_report_missing(self):
        with self.assertRaises(FileNotFoundError):m.evaluate({"rule":"assertions","report":True},self.report,self.log,[])
    def test_bad_battle(self):
        self.assertEqual(self.result("action-results",{"results":[{"result":"blocked","action":1}]}),"PARTIAL")
    def test_missing_runtime(self):
        game,reason=m.resolve_game(self.p)
        self.assertIsNone(game);self.assertTrue(reason)
    def test_timeout(self):
        rc,status,_=m.execute([sys.executable,"-S","-c","import time;time.sleep(10)"],self.log,0.1,os.environ.copy())
        self.assertIsNone(rc);self.assertEqual(status,"TIMEOUT")
    def test_json_atomic(self):
        m.write_json(self.report,{"a":1});m.write_json(self.report,{"a":2})
        self.assertEqual(m.read_json(self.report),{"a":2});self.assertFalse(self.report.with_name("report.json.tmp").exists())
    def test_dependency_closure(self):
        class A:only=["natural-189-02"]
        ids=[x["id"] for x in m.pick_cases(A,"full")]
        self.assertIn("core-build",ids);self.assertIn("checkpoint-188",ids);self.assertIn("natural-189-01",ids);self.assertNotIn("natural-189-03",ids)
    def test_partial_report_evidence(self):
        m.write_json(self.report,{"cases":[{"scene":7,"result":"stopped","reason":"unknown","raw":[1,2]}],"traceTail":[{"opcode":21,"offset":42}]})
        q=m.failure_evidence(self.report)
        self.assertEqual(q["partialRows"][0]["scene"],7);self.assertNotIn("raw",q["partialRows"][0])
    def test_current_phase16_contract(self):
        data={"trials":48,"delay":30,"retreat":18,"delayFrames":1500,"delayReturnDraws":0,"retreatReturnDraws":0}
        self.assertEqual(self.result("phase16-current",data),"PASS")
        self.assertEqual(self.result("phase16-current",{**data,"delayReturnDraws":1}),"FAIL")

    def test_interlude_prefix_not_complete_callback(self):
        data={"prefixVerified":True,"liveType":773,"packedType":3,"commands":[1,2,3],
              "event":{"kind":"battle-action","opcode":92,"request":"frame-required"},
              "callbackCompleted":False,"originalWorldUnchanged":True,"incompleteFinishRejected":True,"wrongOwnerRejected":True}
        self.assertEqual(self.result("interlude-prefix",data),"PASS")
        self.assertEqual(self.result("interlude-prefix",{**data,"liveType":5}),"FAIL")
        self.assertEqual(self.result("interlude-prefix",{**data,"callbackCompleted":True}),"FAIL")

if __name__=="__main__":unittest.main()
