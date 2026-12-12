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
    def test_current_player_build_identity(self):
        template=(m.ROOT/"engine-player.html").read_text(encoding="utf-8")
        source=(m.ROOT/"src/player/main.ts").read_text(encoding="utf-8")
        self.assertRegex(m.player_build_number(template,source),r"^[1-9][0-9]*$")
    def test_legacy_player_build_identity(self):
        self.assertEqual(m.player_build_number("<html></html>","const BUILD=223;"),"223")
        self.assertEqual(m.player_build_number("<div data-build='253' id='build-version'>Beta</div>","const BUILD=Number(tag.dataset.build);"),"253")
    def test_invalid_player_build_identity(self):
        for template,source in [
          ("<div id='build-version' data-build='0'></div>",""),
          ("<div id='build-version' data-build='253'></div>","const BUILD=252;"),
          ("<div id='build-version' data-build='253'></div><div id='build-version' data-build='253'></div>",""),
          ("<html></html>",""),
          ("<div id='build-version' data-build='9007199254740992'></div>","")]:
            with self.assertRaises(ValueError):m.player_build_number(template,source)

    def test_zero_exit_fixed_not_pass(self):
        self.assertEqual(self.result("fixed-victory",{"cases":[{"committed":False,"outcome":1,"phase":"script","reason":"witness"}]},expectedCount=1),"FAIL")
    def test_fixed_pass(self):
        self.assertEqual(self.result("fixed-victory",{"cases":[{"committed":True,"outcome":2,"phase":"field"}]},expectedCount=1),"PASS")
    def test_empty_fixed_not_pass(self):
        self.assertEqual(self.result("fixed-victory",{"cases":[]},expectedCount=1),"FAIL")
    def test_map_pause(self):
        self.assertEqual(self.result("formal-world",{"headers":1,"entries":1,"counts":{"paused":1},"cases":[{"result":"paused"}]}),"PARTIAL")
    def test_fixed_context_coverage_keeps_pause_scope(self):
        data={"rows":415,"counts":{"end":363,"battle":52},"defaultCounts":{"end":358,"battle":50,"stopped":7},
              "recovered":[{"scene":1,"header":100,"slot":i,"reference":2,"result":"end" if i<5 else "battle",
                            "committed":i<5,"encounter":7 if i>=5 else None,"context":"original-recruit-witness"} for i in range(7)]}
        self.assertEqual(self.result("fixed-context-coverage",data),"INFO")
        self.assertEqual(self.result("fixed-context-coverage",{**data,"recovered":data["recovered"][:-1]}),"FAIL")
        self.assertEqual(self.result("fixed-context-coverage",{**data,"recovered":[data["recovered"][0]]*7}),"FAIL")
    def test_current_region_coverage_preserves_residual_stops(self):
        legacy=[{"scene":1,"header":10,"reference":100,"result":"stopped"},{"scene":2,"header":20,"reference":200,"result":"stopped"}]
        rows=[{**legacy[0],"result":"end","committed":True},legacy[1]]
        data={"scenes":{"entries":2,"headers":2,"errors":[],"invalidPortals":[]},"battle":{},
              "region":{"counts":{"stopped":2},"details":legacy},
              "currentRegionProbe":{"rows":rows,"counts":{"end":1,"stopped":1},"committed":1,"legacyStops":2}}
        self.assertEqual(self.result("coverage",data),"PARTIAL")
        self.assertEqual(self.result("coverage",{**data,"currentRegionProbe":{**data["currentRegionProbe"],"rows":[rows[0],rows[0]]}}),"FAIL")
    def test_region_context_coverage_retains_diagnostic_scope(self):
        data={"rows":302,"legacyCounts":{"end":278,"stopped":24},
              "currentCounts":{"end":14,"battle":6,"stopped":4},
              "counts":{"end":296,"battle":6},
              "recovered":[{"scene":i,"header":100,"reference":200+i,"result":"end","committed":True,"recruits":[{"operands":[435,381]}]} for i in range(4)]}
        self.assertEqual(self.result("region-context-coverage",data),"INFO")
        self.assertEqual(self.result("region-context-coverage",{**data,"recovered":data["recovered"][:-1]}),"FAIL")
        self.assertEqual(self.result("region-context-coverage",{**data,"recovered":[data["recovered"][0]]*4}),"FAIL")
    def test_enemy_context_coverage_requires_every_supplement(self):
        row=lambda encounter:{"encounter":encounter,"executed":1,"frames":62,"hits":1,"callbacks":17,"normalScripted":1}
        data={"phase11":{"encounters":122,"covered":122,"originalPending":[7,62],"legacyBlocks":3,"recovered":[row(7),row(62)]},
              "phase15":{"encounters":38,"covered":38,"originalPending":[62],"legacyBlocks":3,"recovered":[row(62)]}}
        self.assertEqual(self.result("enemy-context-coverage",data),"INFO")
        self.assertEqual(self.result("enemy-context-coverage",{**data,"phase11":{**data["phase11"],"recovered":[row(7)]}}),"FAIL")
        self.assertEqual(self.result("enemy-context-coverage",{**data,"phase15":{**data["phase15"],"recovered":[{**row(62),"normalScripted":0}]}}),"FAIL")
    def test_enemy_recovery_requires_physical_prefix_and_stock_commit(self):
        data={"currentPhysical":True,"stockPhase":11,"recoveryAttack":30,"blocks":[],
              "summary":[{"encounter":7,"executed":1}],"totals":{"executed":1},
              "results":[{"encounter":7,"actor":471,"action":57,"item":134,"target":"FALL","hits":3,"frames":62,"callbacks":17,"decisionCheck":True,"temporary":{"released":True}}],
              "recoveryTrace":[{"kind":"party-attack","target":471,"hpBefore":a,"hpAfter":b,"amount":a-b} for a,b in zip([55,44,33,22],[44,33,22,10])]+
              [{"kind":"recovery","actor":471,"hpBefore":10,"maxHp":55,"hpAfter":39,"target":"FALL","stockBefore":{"itemId":134,"count":1},"stockAfter":{"itemId":134,"count":0},"decision":{"kind":"stock","group":"recovery","index":5,"itemId":134,"before":1,"after":0}}]}
        self.assertEqual(self.result("enemy-recovery-current",data),"PASS")
        self.assertEqual(self.result("enemy-recovery-current",{**data,"recoveryTrace":data["recoveryTrace"][1:]}),"FAIL")
        changed=json.loads(json.dumps(data));changed["recoveryTrace"][-1]["stockAfter"]["count"]=1
        self.assertEqual(self.result("enemy-recovery-current",changed),"FAIL")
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
    def test_natural_continuation_exact_witness(self):
        point={"scene":477,"p":{"x":94,"y":22},"frame":35287,"phase":"field"}
        final={"point":point,"records":[119],"money":3651,"cp":232}
        witness={"inputSha256":"a"*64,"stage":"s:784,inspect",
                 "scripts":[{"scene":163,"reference":784,"cause":"region"}],
                 "eventCounts":{"movie":498,"wait":235,"dialogue":132,"battle":1}}
        data={"phase":"continued","initial":35244,"final":final,"battles":[],**witness}
        expected={"point":point,"records":[119],"battles":[],"initial":35244,**witness}
        self.assertEqual(self.result("natural",data,expected=expected),"PASS")
        for key in witness:
            self.assertEqual(self.result("natural",{**data,key:None},expected=expected),"FAIL")

    def test_natural_terminal_requires_actual_main_loop_exit(self):
        point={"scene":893,"p":{"x":113,"y":21},"frame":84817,"phase":"field"}
        battle={"encounter":63,"outcome":2,"actions":27,"ticks":639,"reward":{}}
        data={"phase":"continued","initial":84705,"final":{"point":point,"records":[167]},"battles":[battle]}
        witness={"exits":[{"kind":"control","opcode":110,"words":[]}],"point":point}
        expected={"point":point,"records":[167],"initial":84705,"battles":[battle],"terminalWitness":witness}
        self.assertEqual(self.result("natural",data,expected=expected),"FAIL")
        self.log.write_text("terminal-witness invalid")
        self.assertEqual(self.result("natural",data,expected=expected),"FAIL")
        self.log.write_text("terminal-witness "+json.dumps({**witness,"exits":[]})+"\n")
        self.assertEqual(self.result("natural",data,expected=expected),"FAIL")
        line="terminal-witness "+json.dumps(witness)+"\n"
        self.log.write_text(line+line)
        self.assertEqual(self.result("natural",data,expected=expected),"FAIL")
        self.log.write_text(line)
        self.assertEqual(self.result("natural",data,expected=expected),"PASS")
    def test_natural_stock_witness(self):
        point={"scene":660,"p":{"x":29,"y":22},"frame":38701,"phase":"field"}
        skill={"kind":"learned-skill","id":17,"use":{"mpBefore":53,"mpAfter":33}}
        battle={"encounter":120,"outcome":2,"actions":117,"ticks":3114,"reward":{}}
        data={"phase":"continued","initial":38700,"final":{"point":point,"records":[122]},
              "battles":[{**battle,"skills":[skill]}],"menuOperations":[]}
        expected={"point":point,"records":[122],"initial":38700,"battles":[battle],
                  "battleSkills":[[skill]],"menuOperations":[]}
        self.assertEqual(self.result("natural",data,expected=expected),"PASS")
        self.assertEqual(self.result("natural",{**data,"battles":[{**battle,"skills":[]}]},expected=expected),"FAIL")
        self.assertEqual(self.result("natural",{**data,"menuOperations":[{"kind":"make"}]},expected=expected),"FAIL")

    def test_generated_natural_bridge_dependency_closure(self):
        class A:only=["natural-gap-164-181"]
        ids=[x["id"] for x in m.pick_cases(A,"full")]
        self.assertEqual(ids[-1],"natural-gap-164-181")
        self.assertIn("natural-opening",ids)
        self.assertIn("natural-west",ids)
        self.assertIn("natural-171-materials",ids)
        self.assertIn("natural-181-finale-prefix",ids)
        self.assertNotIn("checkpoint-181",ids)
        self.assertNotIn("natural-182-01",ids)
        self.assertEqual(sum(x in ids for x in [c["id"] for c in m.CASES if c["group"]=="自然中期"]),52)

    def test_generated_seed_plan(self):
        original=json.loads(json.dumps(m.CASES))
        plan=m.generated_seed_plan(m.CASES,m.M["seeds"])
        self.assertEqual(m.CASES,original)
        by={c["id"]:c for c in plan}
        self.assertEqual(set(by),set(m.BY_ID))
        seen=set()
        for c in plan:
            self.assertLessEqual(set(c["deps"]),seen)
            self.assertFalse(any(n.startswith("seed:") for n in c["needs"]))
            self.assertFalse(any("{seed:" in a for a in c["cmd"]))
            seen.add(c["id"])
        self.assertIn("natural-181-finale-prefix",by["checkpoint-181"]["deps"])
        self.assertIn("checkpoint-181",by["natural-182-01"]["deps"])
        self.assertIn("natural-182-08",by["checkpoint-182"]["deps"])
        self.assertIn("checkpoint-189",by["browser-late-save"]["deps"])
        for c in plan:
            if c["id"].startswith("checkpoint-"):
                self.assertEqual(c.get("expected"),m.BY_ID[c["id"]].get("expected"))
        self.assertNotIn("allow_difference_deps",by["natural-182-01"])
        self.assertIn("{case:natural-181-finale-prefix}.continued.checkpoint",by["natural-182-01"]["cmd"])
        bad=json.loads(json.dumps(m.M["seeds"]))
        bad["181"]["sha256"]="0"*64
        with self.assertRaisesRegex(ValueError,"generated seed 181"):
            m.generated_seed_plan(m.CASES,bad)

    def test_generated_seed_dependency_closure(self):
        old_cases,old_by=m.CASES,m.BY_ID
        try:
            m.CASES=m.generated_seed_plan(old_cases,m.M["seeds"])
            m.BY_ID={c["id"]:c for c in m.CASES}
            m.check_manifest()
            class A:only=["browser-late-save"]
            ids=[c["id"] for c in m.pick_cases(A,"full")]
            self.assertIn("natural-opening",ids)
            self.assertIn("natural-181-finale-prefix",ids)
            self.assertIn("natural-189-24",ids)
            self.assertIn("checkpoint-189",ids)
            self.assertEqual(ids[-1],"browser-late-save")
            self.assertEqual(sum(bool(__import__("re").fullmatch(r"natural-18[2-9]-\d+",x)) for x in ids),115)
        finally:m.CASES,m.BY_ID=old_cases,old_by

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

    def test_natural_named_completion_label(self):
        point={"scene":328,"p":{"x":39,"y":17},"frame":6726,"phase":"field"}
        final={"point":point,"records":[63],"money":581,"cp":61}
        data={"phase":"quest-accepted","initial":6638,"final":final,"battles":[]}
        expected={"point":point,"records":[63],"battles":[],"initial":6638,
                  "money":581,"cp":61}
        self.assertEqual(self.result("natural",data,expected=expected),"FAIL")
        expected={**expected,"phase":"quest-accepted"}
        self.assertEqual(self.result("natural",data,expected=expected),"PASS")
        self.assertEqual(self.result("natural",{**data,"phase":"partial"},expected=expected),"FAIL")
        self.assertEqual(self.result("natural",{**data,"error":"test"},expected=expected),"FAIL")
        self.assertEqual(self.result("natural",{**data,"initial":6639},expected=expected),"DIFFERENCE")
        exact={**expected,"flags":[713],"variables":[0,1],"elapsed":{"hours":3,"minutes":10}}
        full={**data,"final":{**final,"flags":[713],"variables":[0,1],"elapsed":{"hours":3,"minutes":10}}}
        self.assertEqual(self.result("natural",full,expected=exact),"PASS")
        self.assertEqual(self.result("natural",{**full,"final":{**full["final"],"flags":[]}},expected=exact),"DIFFERENCE")
        self.assertEqual(self.result("natural",{**full,"final":{**full["final"],"variables":[0,2]}},expected=exact),"DIFFERENCE")
        self.assertEqual(self.result("natural",{**data,"final":{**final,"point":{**point,"scene":329}}},expected=expected),"FAIL")

    def test_enemy_current_physical_contract(self):
        normal={"encounter":62,"action":62,"phase":15,"hits":1,"frames":17,"callbacks":11,
                "stockUnchanged":True,"decisionCheck":True}
        stock={"encounter":62,"action":65,"hits":1,"frames":20,"callbacks":11,"decisionCheck":True}
        data={"currentPhysical":True,"stockPhase":11,"blocks":[],"totals":{"blocked":0,"encounters":1,"executed":3},
              "summary":[{"encounter":62,"executed":3}],
              "normalScripted":[dict(normal) for _ in range(11)],
              "results":[dict(stock) for _ in range(3)]}
        args={"expectedPhase":11,"expectedStockCount":3,"expectedNormalCount":11,"expectedStockAction":65}
        self.assertEqual(self.result("enemy-current-physical",data,**args),"PASS")
        self.assertEqual(self.result("enemy-current-physical",{**data,"blocks":[{"encounter":62}]},**args),"FAIL")
        self.assertEqual(self.result("enemy-current-physical",{**data,"stockPhase":15},**args),"FAIL")
        data["normalScripted"][0]["stockUnchanged"]=False
        self.assertEqual(self.result("enemy-current-physical",data,**args),"FAIL")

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

    def test_301_exact_report_and_output_hash(self):
        c=m.BY_ID["restore-finale-301"].copy()
        data=m.read_json(m.ROOT/c["referenceReport"])
        m.write_json(self.report,data)
        output=self.p/"final.checkpoint";output.write_bytes(b"synthetic")
        self.assertEqual(m.evaluate(c,self.report,self.log,[output])[0],"DIFFERENCE")
        c["expectedOutputHashes"]={c["outputs"][0]:m.sha(output)}
        self.assertEqual(m.evaluate(c,self.report,self.log,[output])[0],"PASS")
        m.write_json(self.report,{**data,"results":[]})
        self.assertEqual(m.evaluate(c,self.report,self.log,[output])[0],"DIFFERENCE")

    def test_301_browser_stable_fields_and_build(self):
        c=m.BY_ID["browser-restore-skip-301"]
        data=m.read_json(m.ROOT/c["referenceReport"])
        data["build"]=m.M["playerBuild"]
        data["rows"][0]["trace"]["cues"][0]["trace"][0]["at"]=9999
        m.write_json(self.report,data)
        self.assertEqual(m.evaluate(c,self.report,self.log,[])[0],"PASS")
        data["rows"][0]["observed"]=[]
        m.write_json(self.report,data)
        self.assertEqual(m.evaluate(c,self.report,self.log,[])[0],"DIFFERENCE")
        data=m.read_json(m.ROOT/c["referenceReport"]);data["build"]=0
        m.write_json(self.report,data)
        self.assertEqual(m.evaluate(c,self.report,self.log,[])[0],"FAIL")

    def test_301_additive_playback_hashes_do_not_hide_state_difference(self):
        c=m.BY_ID["restore-native-301"].copy()
        c["outputs"]=[];c["expectedOutputHashes"]={}
        data=m.read_json(m.ROOT/c["referenceReport"])
        for row in data["rows"]:
            if row.get("playback"):
                n=row["playbackDistinct"]
                row["playbackHashes"]=[f"{i%n:064x}" for i in range(row["playback"])]
        m.write_json(self.report,data)
        self.assertEqual(m.evaluate(c,self.report,self.log,[])[0],"PASS")
        data["rows"][0]["playbackHashes"].pop()
        m.write_json(self.report,data)
        self.assertEqual(m.evaluate(c,self.report,self.log,[])[0],"FAIL")
        data["rows"][0]["playbackHashes"].append("0"*64)
        data["rows"][0]["rng"]+=1
        m.write_json(self.report,data)
        self.assertEqual(m.evaluate(c,self.report,self.log,[])[0],"DIFFERENCE")

    def test_301_missing_generated_input_is_rejected(self):
        c=m.BY_ID["browser-restore-normal-301"]
        original=c["cmd"][:]
        try:
            c["cmd"].append("{case:restore-normal-301}.wrong.checkpoint")
            with self.assertRaises(AssertionError):m.check_manifest()
        finally:c["cmd"]=original

    def test_301_wrapper_ignores_inherited_diagnostic_controls(self):
        spec=importlib.util.spec_from_file_location("restore301",m.ROOT/"tools/run-restore-contract-301.py")
        wrapper=importlib.util.module_from_spec(spec);spec.loader.exec_module(wrapper)
        cmd,env=wrapper.invocation("node","normal","game",str(self.report),{"OTT_SCENE":"157","OTT_RETURN_FIXTURE":"foreign.json","PATH":"test"})
        self.assertNotIn("OTT_SCENE",env)
        self.assertEqual(env["OTT_RETURN_FIXTURE"],str(self.report)+".fixture.json")
        self.assertEqual(env["OTT_RETURN_CHECKPOINT"],str(self.report)+".checkpoint")
        self.assertEqual(env["PATH"],"test")
        self.assertEqual(cmd[0],"node")

if __name__=="__main__":unittest.main()
