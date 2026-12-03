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

    def test_context_requires_exact_commits_and_battle(self):
        rows=[{"scene":1,"slot":6,"reference":10,"shared":{"result":"end","commit":True}},
              {"scene":1,"slot":7,"reference":11,"shared":{"result":"battle","encounter":7}}]
        expected=[[1,6,10,"end",None],[1,7,11,"battle",7]]
        data={"details":rows,"rows":2,"committed":1,"shared":{"end":1,"battle":1}}
        self.assertEqual(self.result("context-chna",data,expectedRows=expected),"INFO")
        self.assertEqual(self.result("context-chna",{**data,"details":rows[:1]},expectedRows=expected),"FAIL")
        self.assertEqual(self.result("context-chna",{**data,"committed":0},expectedRows=expected),"FAIL")
        rows[1]["shared"]["encounter"]=8
        self.assertEqual(self.result("context-chna",data,expectedRows=expected),"FAIL")

    def test_action119_requires_both_real_bindings_and_recovery(self):
        row={"action":119,"actor":394,"item":183,"decisionCheck":True,"hits":1,
             "typeEdits":[{"id":397,"from":0,"to":7},{"id":397,"from":7,"to":0}]}
        data={"results":[{**row,"encounter":46},{**row,"encounter":47}],"summary":[],"blocks":[],"totals":{}}
        self.assertEqual(self.result("action119-live",data),"PASS")
        self.assertEqual(self.result("action119-live",{**data,"results":data["results"][:1]}),"FAIL")

    def test_special_battle_contract(self):
        row={"encounter":54,"result":"end","actions":7,"ticks":184,"reward":{"money":155},
             "predefeated":[{"hp":20,"maxHp":20,"flags":0x80000004}],"hidden":[]}
        data={"mode":"special","rows":[row]}
        args={"expectedMode":"special","expectedEncounters":[54]}
        self.assertEqual(self.result("special-battle-192",data,**args),"PASS")
        self.assertEqual(self.result("special-battle-192",data,**{**args,"expectedEncounters":[54,55]}),"FAIL")
        row["predefeated"][0]["hp"]=0
        self.assertEqual(self.result("special-battle-192",data,**args),"FAIL")

    def test_scripted_normal_contract(self):
        row={"encounter":62,"result":"end","actions":9,"ticks":298,
             "hits":[{"action":62,"frames":17,"callbacks":11} for _ in range(3)]}
        data={"mode":"scripted-normal","rows":[row]}
        args={"expectedMode":"scripted-normal","expectedEncounters":[62]}
        self.assertEqual(self.result("special-battle-192",data,**args),"PASS")
        row["hits"].pop()
        self.assertEqual(self.result("special-battle-192",data,**args),"FAIL")

if __name__=="__main__":unittest.main()
