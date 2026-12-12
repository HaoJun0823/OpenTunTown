"""Read-only release preflight and completed-run evidence review.
This tool never edits the game, reports, expected values or test status.
Run from the project directory. Python 3.10+.
"""
import argparse, collections, hashlib, importlib.util, json, re, sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("release_validator",ROOT/"tools/validate-local.py")
v=importlib.util.module_from_spec(spec)
spec.loader.exec_module(v)

FORMAL=("typecheck","vitest","vite-build")
BROWSERS=tuple(c["id"] for c in v.CASES if c["rule"]=="browser")
END="natural-217-14"
GAP="natural-gap-164-181"
ORIGINAL_SHA="1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d"

def source_sha():
    files=[]
    for name in ("src","tests","tools","docs/engine","docs/validation"):
        files.extend(f for f in (ROOT/name).rglob("*") if f.is_file() and not f.is_symlink() and "__pycache__" not in f.parts and f.suffix!=".pyc")
    files.extend(ROOT/n for n in ("package.json","package-lock.json","tsconfig.json","vite.config.ts","engine-player.html"))
    h=hashlib.sha256()
    for f in sorted(set(files)):
        h.update((f.relative_to(ROOT).as_posix()+"\0"+v.sha(f)+"\n").encode())
    return h.hexdigest()

def preflight(game_dir,chromium=None):
    game,error=v.resolve_game(v.local_path(game_dir))
    _,_,_,ready,reasons,versions=v.toolchain({},v.local_path(chromium))
    required=("node","typescript","ts-local","vite","vite-types","vitest","browser")
    missing=[reasons[k] for k in required if not ready.get(k)]
    lock=v.read_json(ROOT/"package-lock.json")["packages"]
    package=v.read_json(ROOT/"package.json")
    installed={}
    for name in sorted(set(package.get("dependencies",{}))|set(package.get("devDependencies",{}))):
        expected=lock["node_modules/"+name]["version"]
        p=ROOT/"node_modules"/name/"package.json"
        found=v.read_json(p).get("version") if p.is_file() else None
        installed[name]={"locked":expected,"installed":found}
        if found!=expected:missing.append(f"{name}: expected {expected}, installed {found}")
    m=re.fullmatch(r"v(\d+)\.(\d+)\.(\d+)",versions.get("node",""))
    if not m or tuple(map(int,m.groups()))<(22,12,0):missing.append("Node.js 22.12+ required for this release preflight")
    if sys.version_info<(3,10):missing.append("Python 3.10+ required")
    original=v.sha(game/"TunTown.EXE") if game else None
    if not game:missing.append(error)
    elif original!=ORIGINAL_SHA:missing.append("CHS original EXE SHA-256 differs from validated build")
    if game and not (game/"SAVE/SM0.SAV").is_file():missing.append("Missing original SAVE/SM0.SAV diagnostic input")
    return {"scope":"Preflight only; file presence/version checks are not actual compilation or browser tests.",
            "baselineBatch":v.M["baselineBatch"],"ready":not missing,"missing":missing,
            "versions":versions,"directDependencies":installed,"originalExeSha256":original}

def generated_plan():
    plan=v.generated_seed_plan(v.CASES,v.M["seeds"])
    by={c["id"]:c for c in plan}
    chain=set()
    def visit(k):
        if k in chain:return
        chain.add(k)
        for d in by[k]["deps"]:visit(d)
    visit(END);visit(GAP)
    return plan,by,chain

def verified_file(run,rel,sha):
    # Never read outside the explicitly selected run directory.
    p=(run/rel).resolve()
    if run not in p.parents or not p.is_file() or not p.stat().st_size:return False
    return isinstance(sha,str) and v.sha(p)==sha

def review(run):
    run=Path(run).resolve()
    data=v.read_json(run/"results.json")
    identity=data["identity"]
    rows=data["results"]
    ids=[r["id"] for r in rows]
    results={r["id"]:r for r in rows}
    counts=dict(collections.Counter(r["status"] for r in rows))
    plan,by,chain=generated_plan()
    generated=identity.get("generatedSeeds") is True
    expected=[c["id"] for c in (plan if generated else v.CASES)]
    known=set(expected)
    fp=identity["fingerprints"]
    errors=[]
    if len(ids)!=len(results) or set(ids)-known or ids!=identity.get("selected") or counts!=data.get("counts"):
        errors.append("Invalid result inventory or count")
    if identity.get("baselineBatch")!=v.M["baselineBatch"]:errors.append("Wrong baseline batch")
    if fp.get("manifestSha256")!=v.sha(v.MANIFEST):errors.append("Manifest SHA-256 differs")
    if fp.get("sourceSha256")!=source_sha():errors.append("Source SHA-256 differs")
    if fp.get("packageLockSha256")!=v.sha(ROOT/"package-lock.json"):errors.append("Lockfile SHA-256 differs")
    if fp.get("resourceFiles",{}).get("TunTown.EXE")!=ORIGINAL_SHA:errors.append("Original EXE SHA-256 differs")
    complete=data.get("complete") is True and not counts.get("PENDING")
    full=complete and ids==expected and identity.get("profile")=="full"
    def passed(k):return results.get(k,{}).get("status")=="PASS"
    natural_missing=sorted(k for k in chain if not passed(k))
    natural_errors=[]
    final_sha=None
    # Do not accept the generated flag alone: all the actual dependent
    # report/output bytes and case input arguments must be present.
    if generated and complete and not errors and not natural_missing:
        if fp.get("seeds")!={}:natural_errors.append("Generated run unexpectedly contains external seed identities")
        for c in plan:
            k=c["id"]
            if k not in chain:continue
            r=results[k]
            artifacts=r.get("artifactHashes",{})
            expected_rel=([f"reports/{k}.json"] if c["report"] else [])+[x.replace("{report}",f"reports/{k}.json") for x in c.get("outputs",[])]
            normalized={x.replace("\\","/"):h for x,h in artifacts.items()}
            if len(normalized)!=len(artifacts) or set(normalized)!=set(expected_rel):
                natural_errors.append(k+": artifact inventory differs");continue
            bad_artifacts=[rel for rel,h in normalized.items() if not verified_file(run,rel,h)]
            if bad_artifacts:
                natural_errors.extend(k+": artifact SHA-256 mismatch "+rel for rel in bad_artifacts)
                continue
            if c["report"]:
                report=run/"reports"/(k+".json")
                extras=[Path(x.replace("{report}",str(report))) for x in c.get("outputs",[])]
                status,_,_,_=v.evaluate(c,report,run/"logs"/(k+".log"),extras)
                if status!="PASS":natural_errors.append(k+": report contract no longer passes")
            # The concrete case arguments must use this run's actual
            # predecessor files, not an external historical checkpoint.
            args=r.get("command",[])
            for token in c["cmd"]:
                if "{case:" not in token:continue
                target=re.sub(r"\{case:([^}]+)\}",lambda m:str(run/"reports"/(m[1]+".json")),token)
                if target not in args:natural_errors.append(k+": predecessor argument differs")
        if not natural_errors:
            c=by[END]
            report=run/"reports"/(END+".json")
            checkpoint=Path(str(report)+".continued.checkpoint")
            status,_,metrics,_=v.evaluate(c,report,run/"logs"/(END+".log"),[checkpoint])
            final_sha=v.sha(checkpoint)
            if status!="PASS" or metrics.get("terminalMainLoopExit") is not True or final_sha!=c["expected"]["sha256"]:
                natural_errors.append("Terminal checkpoint/0x6E witness differs")
    natural_verified=bool(generated and complete and not errors and not natural_missing and not natural_errors and final_sha)
    browser_errors=[]
    for k in BROWSERS:
        if not passed(k):continue
        r=results[k]
        artifacts={x.replace("\\","/"):h for x,h in r.get("artifactHashes",{}).items()}
        c=v.BY_ID[k]
        rel=f"reports/{k}.json"
        extras=[x.replace("{report}",rel).replace("\\\\","/") for x in c.get("outputs",[])]
        expected=({rel} if c["report"] else set())|set(extras)
        if len(artifacts)!=len(r.get("artifactHashes",{})) or set(artifacts)!=expected or any(
                not verified_file(run,f,artifacts.get(f)) for f in expected):
            browser_errors.append(k+": declared report/checkpoint bytes missing or changed");continue
        status,_,_,_=v.evaluate(c,run/rel,run/"logs"/(k+".log"),[run/f for f in extras])
        if status!="PASS":browser_errors.append(k+": report contract no longer passes")
    # New standalone restore contracts are not part of the historical
    # cold-start proof. Verify their own generated evidence and dependency
    # paths independently, including INFO inventory reports.
    specialty=[c for c in plan if c.get("contractRevision")==301]
    specialty_errors=[]
    for c in specialty:
        k=c["id"];r=results.get(k,{})
        if r.get("status") not in ("PASS","INFO"):continue
        rel=f"reports/{k}.json"
        extras=[x.replace("{report}",rel) for x in c.get("outputs",[])]
        artifacts={x.replace("\\","/"):h for x,h in r.get("artifactHashes",{}).items()}
        expected={rel,*extras}
        if set(artifacts)!=expected or len(artifacts)!=len(r.get("artifactHashes",{})) or any(not verified_file(run,x,artifacts.get(x)) for x in expected):
            specialty_errors.append(k+": generated artifact inventory/hash differs");continue
        status,_,_,_=v.evaluate(c,run/rel,run/"logs"/(k+".log"),[run/f for f in extras])
        if status!=r["status"]:specialty_errors.append(k+": report contract no longer matches")
        for dep in c["deps"]:
            if not passed(dep):specialty_errors.append(k+": required dependency not PASS: "+dep)
        for token in c["cmd"]:
            match=re.fullmatch(r"\{case:([^}]+)\}(.*)",token)
            if not match:continue
            dep,suffix=match.groups()
            target=run/"reports"/(dep+".json"+suffix)
            if str(target) not in r.get("command",[]):specialty_errors.append(k+": predecessor argument differs: "+token)
        if c["rule"]=="browser":
            player="local/OpenTunTown-engine-player.html"
            h=results.get("player-build",{}).get("artifactHashes",{}).get(player)
            # Windows writes backslashes in relative paths.
            if h is None:h=results.get("player-build",{}).get("artifactHashes",{}).get(player.replace("/","\\"))
            if not verified_file(run,player,h) or v.read_json(run/rel).get("playerSha256")!=h or str(run/player) not in r.get("command",[]):
                specialty_errors.append(k+": actual player build input/hash differs")
    unresolved=[{"id":k,"status":results[k]["status"],"message":results[k].get("message","")} for k in ids if results[k]["status"] not in ("PASS","INFO")]
    return {"scope":"Evidence review only. Does not rewrite coordinator results or certify DOS parity.",
            "baselineBatch":v.M["baselineBatch"],"identityErrors":errors,"completeRun":complete,
            "fullManifestRecorded":full,"generatedSeeds":generated,"counts":counts,
            "formalToolchainPassed":complete and not errors and all(passed(k) for k in FORMAL),
            "browserSuitePassed":complete and not errors and not browser_errors and all(passed(k) for k in BROWSERS),
            "browserEvidenceErrors":browser_errors,
            "restoreSpecialty":{"requiredCases":len(specialty),"recordedCases":sum(c["id"] in results for c in specialty),
                "passedOrInventory":sum(results.get(c["id"],{}).get("status") in ("PASS","INFO") for c in specialty),
                "errors":specialty_errors,"verified":bool(specialty and complete and not errors and not specialty_errors and all(results.get(c["id"],{}).get("status")==("INFO" if c["rule"]=="inventory" else "PASS") for c in specialty))},
            "generatedNaturalChain":{"verified":natural_verified,"requiredCases":len(chain),
                "naturalStages":sum(k.startswith("natural-") and k!=GAP for k in chain),
                "missingOrNotPass":natural_missing,"errors":natural_errors,"finalCheckpointSha256":final_sha},
            "unresolved":unresolved,
            "strictFullAcceptance":bool(full and not errors and not browser_errors and not specialty_errors and natural_verified and
                all(passed(k) for k in FORMAL+BROWSERS) and not unresolved)}

def main():
    a=argparse.ArgumentParser(description=__doc__)
    sub=a.add_subparsers(dest="mode",required=True)
    p=sub.add_parser("preflight");p.add_argument("--game-dir",required=True);p.add_argument("--chromium")
    q=sub.add_parser("review");q.add_argument("run");q.add_argument("--out")
    args=a.parse_args()
    result=preflight(args.game_dir,args.chromium) if args.mode=="preflight" else review(args.run)
    text=json.dumps(result,ensure_ascii=False,indent=2)+"\n"
    if args.mode=="review" and args.out:
        path=Path(args.out)
        if path.exists():raise ValueError("Review output must be a new file; never overwrite coordinator evidence")
        with path.open("x",encoding="utf-8") as f:f.write(text)
    print(text,end="")
    if args.mode=="preflight":return 0 if result["ready"] else 2
    return 0 if result["strictFullAcceptance"] else 2

if __name__=="__main__":
    try:sys.exit(main())
    except Exception as e:
        print("RELEASE REVIEW ERROR:",e,file=sys.stderr);sys.exit(3)
