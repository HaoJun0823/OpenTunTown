"""Synthetic contract tests for the read-only release reviewer."""
import importlib.util, json, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
spec=importlib.util.spec_from_file_location("reviewer",Path(__file__).with_name("release-check.py"))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class ReleaseTests(unittest.TestCase):
    def test_generated_plan(self):
        plan,by,chain=m.generated_plan()
        self.assertEqual(len(plan),604)
        self.assertEqual(len(chain),393)
        self.assertEqual(sum(k.startswith("natural-") and k!=m.GAP for k in chain),382)
        self.assertTrue({f"checkpoint-{i}" for i in range(181,190)}<=chain)
        self.assertFalse(any("{seed:" in token for k in chain for token in by[k]["cmd"]))
    def test_verified_file(self):
        with tempfile.TemporaryDirectory() as d:
            run=Path(d)/"run";run.mkdir()
            f=run/"witness";f.write_bytes(b"synthetic")
            self.assertTrue(m.verified_file(run,"witness",m.v.sha(f)))
            self.assertFalse(m.verified_file(run,"witness","0"*64))
            outside=run.parent/"outside";outside.write_bytes(b"synthetic")
            self.assertFalse(m.verified_file(run,"../outside",m.v.sha(outside)))
    def test_generated_flag_alone_is_not_a_proof(self):
        with tempfile.TemporaryDirectory() as d:
            run=Path(d)
            k="core-build"
            result={"complete":True,"counts":{"PASS":1},"results":[{"id":k,"status":"PASS","artifactHashes":{}}],
                    "identity":{"baselineBatch":m.v.M["baselineBatch"],"generatedSeeds":True,"selected":[k],"profile":"full",
                    "fingerprints":{"sourceSha256":"synthetic-source","manifestSha256":m.v.sha(m.v.MANIFEST),
                    "packageLockSha256":m.v.sha(m.ROOT/"package-lock.json"),
                    "resourceFiles":{"TunTown.EXE":m.ORIGINAL_SHA},"seeds":{}}}}
            m.v.write_json(run/"results.json",result)
            with patch.object(m,"source_sha",return_value="synthetic-source"):
                q=m.review(run)
                self.assertEqual(q["identityErrors"],[])
                self.assertFalse(q["generatedNaturalChain"]["verified"])
                self.assertFalse(q["fullManifestRecorded"])
                self.assertFalse(q["strictFullAcceptance"])
                result["identity"]["baselineBatch"]=0
                m.v.write_json(run/"results.json",result)
                self.assertIn("Wrong baseline batch",m.review(run)["identityErrors"])
    def test_complete_miniature_chain_and_wrong_predecessor(self):
        with tempfile.TemporaryDirectory() as d:
            run=Path(d);(run/"reports").mkdir();(run/"logs").mkdir()
            first="natural-opening";end=m.END
            a=run/"reports"/(first+".json")
            b=run/"reports"/(end+".json")
            ac=Path(str(a)+".checkpoint");bc=Path(str(b)+".continued.checkpoint")
            m.v.write_json(a,{"synthetic":True});ac.write_bytes(b"synthetic start");bc.write_bytes(b"synthetic end")
            point={"scene":893,"p":{"x":113,"y":21},"frame":2,"phase":"field"}
            witness={"exits":[{"kind":"control","opcode":110,"words":[]}],"point":point}
            m.v.write_json(b,{"phase":"continued","initial":1,"final":{"point":point,"records":[167]},"battles":[]})
            (run/"logs"/(end+".log")).write_text("terminal-witness "+json.dumps(witness)+"\n")
            plan=[{"id":first,"rule":"assertions","report":True,"outputs":["{report}.checkpoint"],"cmd":[]},
                  {"id":end,"rule":"natural","report":True,"outputs":["{report}.continued.checkpoint"],
                   "cmd":["{case:"+first+"}.checkpoint"],"expected":{"point":point,"records":[167],"initial":1,"battles":[],
                     "sha256":m.v.sha(bc),"terminalWitness":witness}}]
            result={"complete":True,"counts":{"PASS":2},
                "results":[{"id":first,"status":"PASS","artifactHashes":{p.relative_to(run).as_posix():m.v.sha(p) for p in (a,ac)}},
                           {"id":end,"status":"PASS","artifactHashes":{p.relative_to(run).as_posix():m.v.sha(p) for p in (b,bc)},
                            "command":[str(ac)]}],
                "identity":{"baselineBatch":m.v.M["baselineBatch"],"generatedSeeds":True,"selected":[first,end],"profile":"full",
                 "fingerprints":{"sourceSha256":"synthetic-source","manifestSha256":m.v.sha(m.v.MANIFEST),
                  "packageLockSha256":m.v.sha(m.ROOT/"package-lock.json"),"resourceFiles":{"TunTown.EXE":m.ORIGINAL_SHA},"seeds":{}}}}
            m.v.write_json(run/"results.json",result)
            with patch.object(m,"source_sha",return_value="synthetic-source"),patch.object(m,"generated_plan",return_value=(plan,{c["id"]:c for c in plan},{first,end})):
                self.assertTrue(m.review(run)["generatedNaturalChain"]["verified"])
                self.assertFalse(m.review(run)["strictFullAcceptance"])
                result["results"][-1]["command"]=["external.checkpoint"]
                m.v.write_json(run/"results.json",result)
                self.assertFalse(m.review(run)["generatedNaturalChain"]["verified"])
                result["results"][-1]["command"]=[str(ac)]
                m.v.write_json(run/"results.json",result)
                bc.write_bytes(b"tampered")
                self.assertFalse(m.review(run)["generatedNaturalChain"]["verified"])
    def test_browser_artifact_tamper(self):
        with tempfile.TemporaryDirectory() as d:
            run=Path(d);(run/"reports").mkdir()
            k="browser-main";rel=f"reports/{k}.json";f=run/rel
            m.v.write_json(f,{"pageErrors":[],"networkRequests":[]})
            row={"id":k,"status":"PASS","artifactHashes":{rel.replace("/","\\"):m.v.sha(f)}}
            result={"complete":True,"counts":{"PASS":1},"results":[row],
                    "identity":{"baselineBatch":m.v.M["baselineBatch"],"generatedSeeds":False,"selected":[k],"profile":"full",
                    "fingerprints":{"sourceSha256":"synthetic-source","manifestSha256":m.v.sha(m.v.MANIFEST),
                    "packageLockSha256":m.v.sha(m.ROOT/"package-lock.json"),
                    "resourceFiles":{"TunTown.EXE":m.ORIGINAL_SHA},"seeds":{}}}}
            m.v.write_json(run/"results.json",result)
            with patch.object(m,"source_sha",return_value="synthetic-source"):
                self.assertEqual(m.review(run)["browserEvidenceErrors"],[])
                m.v.write_json(f,{"pageErrors":["modified"],"networkRequests":[]})
                self.assertTrue(m.review(run)["browserEvidenceErrors"])
                self.assertFalse(m.review(run)["browserSuitePassed"])

    def test_browser_declared_checkpoint_inventory(self):
        with tempfile.TemporaryDirectory() as d:
            run=Path(d);(run/"reports").mkdir()
            k="browser-result-count-complete-245";rel=f"reports/{k}.json";f=run/rel
            cp=Path(str(f)+".checkpoint")
            m.v.write_json(f,{"pageErrors":[],"networkRequests":[]})
            cp.write_bytes(b"synthetic declared checkpoint")
            hashes={p.relative_to(run).as_posix():m.v.sha(p) for p in (f,cp)}
            row={"id":k,"status":"PASS","artifactHashes":hashes.copy()}
            data={"complete":True,"counts":{"PASS":1},"results":[row],
                  "identity":{"baselineBatch":m.v.M["baselineBatch"],"generatedSeeds":False,"selected":[k],"profile":"full",
                    "fingerprints":{"sourceSha256":"synthetic-source","manifestSha256":m.v.sha(m.v.MANIFEST),
                    "packageLockSha256":m.v.sha(m.ROOT/"package-lock.json"),
                    "resourceFiles":{"TunTown.EXE":m.ORIGINAL_SHA},"seeds":{}}}}
            m.v.write_json(run/"results.json",data)
            with patch.object(m,"source_sha",return_value="synthetic-source"):
                self.assertEqual(m.review(run)["browserEvidenceErrors"],[])
                row["artifactHashes"].pop(cp.relative_to(run).as_posix())
                m.v.write_json(run/"results.json",data)
                self.assertTrue(m.review(run)["browserEvidenceErrors"])
                row["artifactHashes"]=hashes.copy()
                m.v.write_json(run/"results.json",data)
                cp.write_bytes(b"changed")
                self.assertTrue(m.review(run)["browserEvidenceErrors"])

    def test_301_specialty_report_tamper(self):
        with tempfile.TemporaryDirectory() as d:
            run=Path(d);(run/"reports").mkdir()
            k="restore-skip-301";c=m.v.BY_ID[k];rel=f"reports/{k}.json"
            f=run/rel;f.write_bytes((m.ROOT/c["referenceReport"]).read_bytes())
            rows=[{"id":"core-build","status":"PASS","artifactHashes":{}},{"id":k,"status":"PASS","artifactHashes":{rel:m.v.sha(f)}}]
            data={"complete":True,"counts":{"PASS":2},"results":rows,"identity":{"baselineBatch":m.v.M["baselineBatch"],"generatedSeeds":False,"selected":[r["id"] for r in rows],"profile":"full","fingerprints":{"sourceSha256":"synthetic-source","manifestSha256":m.v.sha(m.v.MANIFEST),"packageLockSha256":m.v.sha(m.ROOT/"package-lock.json"),"resourceFiles":{"TunTown.EXE":m.ORIGINAL_SHA},"seeds":{}}}}
            m.v.write_json(run/"results.json",data)
            with patch.object(m,"source_sha",return_value="synthetic-source"):
                self.assertEqual(m.review(run)["restoreSpecialty"]["errors"],[])
                self.assertFalse(m.review(run)["restoreSpecialty"]["verified"])
                f.write_text('{}')
                self.assertTrue(m.review(run)["restoreSpecialty"]["errors"])

if __name__=="__main__":unittest.main()
