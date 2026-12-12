#!/usr/bin/env python3
"""OpenTunTown offline validation coordinator. Python 3.10+, stdlib only."""
from __future__ import annotations
import argparse, collections, datetime, hashlib, importlib.util, json, os, platform, re
import shutil, signal, subprocess, sys, time, traceback, zipfile
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
MANIFEST=ROOT/"tools/local-validation/manifest.json"
M=json.loads(MANIFEST.read_text(encoding="utf-8"))
CASES=M["cases"]
BY_ID={c["id"]:c for c in CASES}
OK={"PASS","INFO"}
TERMINAL={"PASS","INFO","FAIL","BLOCKED","TIMEOUT","PARTIAL","DIFFERENCE","UNVERIFIED"}
MAX_ISSUES=1500

def sha(p):
    h=hashlib.sha256()
    with p.open("rb") as f:
        for block in iter(lambda:f.read(1024*1024),b""):h.update(block)
    return h.hexdigest()

def tree_digest(directory):
    if not directory.is_dir() or directory.is_symlink():return None
    h=hashlib.sha256();files=[f for f in directory.rglob("*") if f.is_file() and not f.is_symlink()]
    if not files:return None
    for f in sorted(files):h.update((f.relative_to(directory).as_posix()+"\\0"+sha(f)+"\\n").encode())
    return h.hexdigest()

def read_json(p):
    return json.loads(p.read_text(encoding="utf-8-sig"))

def write_json(p,x):
    p.parent.mkdir(parents=True,exist_ok=True)
    tmp=p.with_name(p.name+".tmp")
    tmp.write_text(json.dumps(x,ensure_ascii=False,indent=2,default=str)+"\n",encoding="utf-8")
    os.replace(tmp,p)

def player_build_number(template,source):
    from html.parser import HTMLParser
    class BuildTag(HTMLParser):
        def __init__(self):
            super().__init__();self.values=[]
        def handle_starttag(self,tag,attrs):
            a=dict(attrs)
            if a.get("id")=="build-version":self.values.append(a.get("data-build"))
    parser=BuildTag();parser.feed(template);parser.close()
    literal=re.search(r"\bconst BUILD\s*=\s*(\d+)\s*;",source)
    if len(parser.values)>1:raise ValueError("Duplicate player build-version tag")
    value=parser.values[0] if parser.values else None
    if value is None and literal:value=literal.group(1)
    if value is None or not re.fullmatch(r"[1-9][0-9]*",value):
        raise ValueError("Missing or invalid player build identity")
    if literal and literal.group(1)!=value:raise ValueError("Player build identity mismatch")
    if int(value)>9007199254740991:raise ValueError("Unsafe player build identity")
    return value

def check_manifest():
    assert len(BY_ID)==len(CASES),"Duplicate case IDs"
    seen=set()
    for c in CASES:
        assert re.fullmatch(r"[a-z0-9][a-z0-9-]*",c["id"]),c["id"]
        assert set(c["deps"])<=seen,("Invalid dependency order",c["id"],c["deps"])
        assert c["timeout"]>0
        for a in c["cmd"]:
            if a.startswith("tools/"):assert (ROOT/a).is_file(),a
            for dep in re.findall(r"\{case:([^}]+)\}",a):
                assert dep in c["deps"],(c["id"],dep)
        if c.get("contractRevision")==301:
            assert c["rule"] in ("reference-report","browser","inventory") and c["report"]
            ref=c.get("referenceReport")
            if c["rule"]!="inventory":
                assert ref and ref.startswith("docs/validation/") and (ROOT/ref).resolve().parent==(ROOT/"docs/validation").resolve() and (ROOT/ref).is_file(),ref
            outputs=c.get("outputs",[])
            assert len(set(outputs))==len(outputs)
            for value in outputs:
                assert value.startswith("{report}.") and ".." not in value and "\\" not in value,value
            for value,digest in c.get("expectedOutputHashes",{}).items():
                assert value in outputs and re.fullmatch(r"[0-9a-f]{64}",digest),value
            for token in c["cmd"]:
                match=re.fullmatch(r"\{case:([^}]+)\}(.*)",token)
                if not match:continue
                dep,suffix=match.groups();producer=BY_ID[dep]
                assert producer["report"],(c["id"],dep)
                if suffix:
                    target="{report}"+suffix
                    assert target in producer.get("outputs",[]) or any(o.startswith(target+"/") for o in producer.get("outputs",[])),(c["id"],token)
        seen.add(c["id"])

def cli():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument("--config",default=str(ROOT/"validation.local.json"))
    a.add_argument("--game-dir",help="Explicit original CHS TunTown directory (not an arbitrary disk search)")
    a.add_argument("--game-zip",help="Original CHS ZIP; optional when game-dir supplied")
    a.add_argument("--checkpoints-dir",help="Directory containing the provided checkpoint bundle")
    a.add_argument("--generated-seeds",action="store_true",help="Rebuild historical seeds through the natural chain; require exact archived hashes, without external checkpoint files")
    a.add_argument("--ida-export",help="Optional original IDA metadata JSON")
    a.add_argument("--chromium",help="Installed Chromium/Chrome/Edge executable")
    a.add_argument("--out",help="Empty new report directory, or previous directory with --resume")
    a.add_argument("--profile",choices=["full","quick"],default=None)
    a.add_argument("--only",action="append",default=[],help="Exact case ID; dependencies automatically included. Repeat for multiple.")
    a.add_argument("--list",action="store_true")
    a.add_argument("--resume",action="store_true")
    a.add_argument("--max-new-cases",type=int,help="Pause after recording this many new case results; resume with the same plan and --out")

    a.add_argument("--timeout-scale",type=float,default=None)
    a.add_argument("--include-failure-logs",action="store_true",help="Add capped raw failed-case logs to feedback ZIP; review before sharing")
    return a.parse_args()

def local_path(value,base=ROOT):
    if not value:return None
    p=Path(os.path.expandvars(os.path.expanduser(str(value))))
    return (p if p.is_absolute() else base/p).resolve()

def resolve_game(value):
    if not value:return None,"未提供 --game-dir"
    needed=["MAPA.EXE","MAPZ.EXE","MAP/SMMAP.LSK","WSK/WSK.LSK","TunTown.EXE","ORC.EXE","MAPW.EXE","MAPWA.EXE","CHAIN.DSK","CHNA1.EXE"]
    candidates=[value,value/"TunTown",value/"CHS/TunTown",value/"CHT/TunTown"]
    found=list(dict.fromkeys(x.resolve() for x in candidates if all((x/n).is_file() for n in needed)))
    if len(found)==1:return found[0],""
    if len(found)>1:return None,"目录包含多个原版根，请明确选择 CHS/TunTown（不要混合 CHS/CHT）"
    return None,"原版目录不完整或路径错误，需 "+", ".join(needed)

def resource_paths(game):
    # Match the actual loader's canonical file set, plus read-only SM/MA
    # fixtures and original files used by other existing resource tools.
    if not game:return []
    return sorted([f for f in game.rglob("*") if f.is_file() and not f.is_symlink()
        and f.suffix.upper() in {".EXE",".LSK",".WSK",".PCX",".DSK",".SAV"}],
        key=lambda f:f.relative_to(game).as_posix().upper())

def zip_input(game,dest):
    # Only original-install paths accepted by selectOriginalInstall.
    patterns=(r"(MAPA|MAPZ|MAPW|MAPWA|ORC|TUNTOWN|CHNA[0-9A-Z])\.EXE",
        r"CHAIN\.DSK",r"MAP/SMMAP\.LSK",r"WSK/(WSK\.LSK|MENU\.WSK)",
        r"WAV/WAV\.LSK",r"XMI/XMI\.LSK",r"MVE/(V\d{4}\.LSK|S\d{4}\.PCX)",
        r"DEMO/[A-Z0-9_]{1,8}\.PCX")
    chosen=[]
    for f in resource_paths(game):
        rel=f.relative_to(game).as_posix()
        if any(re.fullmatch(pattern,rel.upper()) for pattern in patterns):chosen.append((f,rel))
    assert chosen,"No canonical original resources"
    tmp=dest.with_suffix(".tmp.zip")
    dest.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(tmp,"w",compression=zipfile.ZIP_STORED,allowZip64=True) as z:
        for f,rel in chosen:z.write(f,rel)
    os.replace(tmp,dest)
    return dest

def toolchain(config,chromium):
    node=shutil.which("node")
    ts_local=ROOT/"node_modules/typescript/bin/tsc"
    candidates=[ts_local]
    tsc=shutil.which("tsc")
    if tsc:
        real=Path(tsc).resolve()
        if real.name=="tsc":candidates.append(real)
        candidates += [Path(tsc).parent/"node_modules/typescript/bin/tsc",Path(tsc).parent.parent/"lib/node_modules/typescript/bin/tsc"]
    if os.getenv("APPDATA"):candidates.append(Path(os.environ["APPDATA"])/"npm/node_modules/typescript/bin/tsc")
    if node:candidates.append(Path(node).parent/"node_modules/typescript/bin/tsc")
    compiler=next((x for x in candidates if x.is_file() and (x.parent.parent/"package.json").is_file()),None)
    env=os.environ.copy()
    env.pop("FORCE_COLOR",None)
    env.update({"PYTHONUTF8":"1","PYTHONIOENCODING":"utf-8","npm_config_offline":"true","npm_config_audit":"false",
        "npm_config_fund":"false","PIP_NO_INDEX":"1","PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD":"1","CI":"true","NO_COLOR":"1"})
    if compiler:
        env["NODE_PATH"]=os.pathsep.join(filter(None,[str(compiler.parent.parent.parent),env.get("NODE_PATH")]))
        # Standalone builder uses global tsc when local package is absent.
        # On Windows require the normal local npm installation for that
        # fallback rather than invoke a shell script using execFileSync.
        if os.name!="nt" and tsc:env["TSC"]=tsc
    playwright=importlib.util.find_spec("playwright") is not None
    browsers=[chromium] if chromium else [local_path(os.getenv("CHROMIUM_PATH")),Path("/usr/bin/chromium"),
        *[Path(x) for n in ("chromium","chromium-browser","google-chrome","msedge","chrome") if (x:=shutil.which(n))]]
    if not chromium:
        for var in ("ProgramFiles","ProgramFiles(x86)","LOCALAPPDATA"):
            if os.getenv(var):
                base=Path(os.environ[var])
                browsers += [base/"Google/Chrome/Application/chrome.exe",base/"Microsoft/Edge/Application/msedge.exe"]
        browsers += [Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),Path("/Applications/Chromium.app/Contents/MacOS/Chromium")]
        if playwright:
            try:
                q=subprocess.run([sys.executable,"-c","from playwright.sync_api import sync_playwright\nwith sync_playwright() as p: print(p.chromium.executable_path)"],capture_output=True,text=True,timeout=12,env=env)
                if q.returncode==0:browsers.append(Path(q.stdout.strip()))
            except (OSError,subprocess.TimeoutExpired):pass
    browser=next((x.resolve() for x in browsers if x and x.is_file()),None)
    if browser:env["CHROMIUM_PATH"]=str(browser)
    ts_require=bool(compiler and node)
    version=""
    if node:
        try:version=subprocess.check_output([node,"--version"],text=True,timeout=10).strip()
        except (OSError,subprocess.SubprocessError):pass
    ready={"node":bool(node),"typescript":bool(node and compiler),"ts-require":ts_require,
        "ts-local":bool(node and ts_local.is_file()),"vite":(ROOT/"node_modules/vite/bin/vite.js").is_file(),
        "vite-types":(ROOT/"node_modules/vite/client.d.ts").is_file(),"vitest":(ROOT/"node_modules/vitest/vitest.mjs").is_file(),
        "browser":bool(browser and playwright)}
    reasons={"node":"缺少 Node.js（建议22 LTS）","typescript":"缺少 TypeScript 编译器",
        "ts-require":"缺少离线核心测试所需 TypeScript","ts-local":"架构审计需本地 node_modules/typescript",
        "vite":"缺少本地 Vite","vite-types":"缺少本地 vite/client 类型定义","vitest":"缺少本地 Vitest",
        "browser":"缺少 Python Playwright 或 Chromium/Chrome/Edge 浏览器"}
    return node,compiler,env,ready,reasons,{"node":version,"python":platform.python_version(),"platform":platform.platform(),
        "typescript":str(compiler) if compiler else None,"playwright":playwright,"browser":str(browser) if browser else None}

def generated_seed_plan(cases,seeds):
    """Opt-in dependency graph: every archived seed must originate
    from a successful natural stage with the same pinned SHA-256.
    No fallback to a different saved state or unverified partial output."""
    source={}
    for batch,meta in seeds.items():
        matches=[c for c in cases if c["id"].startswith("natural-") and
                 c.get("rule")=="natural" and
                 c.get("expected",{}).get("sha256")==meta["sha256"] and
                 c.get("outputs")==["{report}.continued.checkpoint"]]
        if len(matches)!=1:raise ValueError("Missing or ambiguous generated seed "+batch)
        source[batch]=matches[0]["id"]
    transformed=[]
    for old in cases:
        c=json.loads(json.dumps(old))
        refs=set(re.findall(r"\{seed:([^}]+)\}"," ".join(c["cmd"])))
        for batch in sorted(refs):
            producer=source[batch]
            c["cmd"]=[s.replace("{seed:"+batch+"}","{case:"+producer+"}.continued.checkpoint") for s in c["cmd"]]
            c["needs"]=[n for n in c["needs"] if n!="seed:"+batch]
            if producer not in c["deps"]:c["deps"].append(producer)
            # The original independent checkpoint contract remains a
            # required exact-hash/integrity gate for every consumer.
            gate="checkpoint-"+batch
            if c["id"]!=gate and gate not in c["deps"]:c["deps"].append(gate)
        if refs:
            # Historical seed identity is non-negotiable. A DIFFERENCE
            # at a generating boundary cannot be treated as a seed.
            c.pop("allow_difference_deps",None)
            c.pop("allow_partial_deps",None)
        transformed.append(c)
    by_id={c["id"]:c for c in transformed}
    ordered=[];done=set();active=set()
    def visit(id):
        if id in done:return
        if id in active:raise ValueError("Generated seed dependency cycle: "+id)
        if id not in by_id:raise ValueError("Missing generated seed dependency: "+id)
        active.add(id)
        c=by_id[id]
        for dep in c["deps"]:visit(dep)
        active.remove(id);done.add(id);ordered.append(c)
    for c in transformed:visit(c["id"])
    return ordered

def pick_cases(a,profile):
    if a.only:
        wanted=set()
        def visit(id):
            if id not in BY_ID:raise ValueError("Unknown case "+id)
            if id in wanted:return
            wanted.add(id)
            for dep in BY_ID[id]["deps"]:visit(dep)
        for id in a.only:visit(id)
        return [c for c in CASES if c["id"] in wanted]
    return [c for c in CASES if profile=="full" or c["quick"]]

def terminate(p):
    if p.poll() is not None:return
    try:
        if os.name=="nt":
            subprocess.run(["taskkill","/T","/F","/PID",str(p.pid)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=15)
        else:os.killpg(p.pid,signal.SIGKILL)
    except (OSError,subprocess.SubprocessError):p.kill()
    try:p.wait(timeout=15)
    except subprocess.TimeoutExpired:p.kill();p.wait()

def execute(cmd,log,seconds,env):
    with log.open("wb") as f:
        f.write(("COMMAND "+json.dumps(cmd,ensure_ascii=False)+"\n").encode("utf-8"));f.flush()
        kw={"start_new_session":True} if os.name!="nt" else {"creationflags":subprocess.CREATE_NEW_PROCESS_GROUP}
        try:p=subprocess.Popen(cmd,cwd=ROOT,env=env,stdout=f,stderr=subprocess.STDOUT,stdin=subprocess.DEVNULL,**kw)
        except OSError as e:return None,"BLOCKED",str(e)
        try:return p.wait(timeout=seconds),None,None
        except subprocess.TimeoutExpired:
            terminate(p);return None,"TIMEOUT",f"超出单项执行上限 {seconds} 秒；已结束子进程"
        except KeyboardInterrupt:
            terminate(p);raise

def tail(path,n=24000):
    if not path.is_file():return ""
    with path.open("rb") as f:
        f.seek(max(0,path.stat().st_size-n));return f.read().decode("utf-8",errors="replace")

def compact_row(r):
    if not isinstance(r,dict):return {"value":str(r)[:500]}
    keys=("scene","header","slot","reference","ref","expectedEncounter","encounter","result","phase","outcome","commit","committed","entry","reason","error","waitKind","opcode","chapter","offset","ticks","executed","ordinary","tries","action","item","skill","cursor","kind","blocker","finished","file","import","target")
    out={k:r[k] if isinstance(r[k],(str,int,float,bool,type(None))) else str(r[k])[:1500] for k in keys if k in r}
    if isinstance(r.get("blocked"),dict):out["blocked"]={k:v for k,v in r["blocked"].items() if k in ("reason","opcode","chapter","offset","slot","kind")}
    trace=r.get("trace")
    if isinstance(trace,list):out["traceTail"]=[{k:x[k] for k in ("chapter","offset","opcode","detail") if k in x} for x in trace[-5:] if isinstance(x,dict)]
    elif isinstance(trace,dict):out["trace"]=trace
    if isinstance(r.get("request"),dict):out["request"]={k:v for k,v in r["request"].items() if k in ("encounterId","reference","sceneId","returnScript","kind")}
    return out

def failure_evidence(report):
    if not report.is_file():return {}
    try:data=read_json(report)
    except (OSError,ValueError):return {"reportUnreadable":True}
    if isinstance(data,list):rows=data
    elif isinstance(data,dict):
        rows=[]
        for name in ("cases","results","fixed","details","blocks","summary","battles","invalid","errors"):
            if isinstance(data.get(name),list):rows+=data[name]
    else:return {}
    selected=[]
    for r in rows:
        if not isinstance(r,dict):continue
        q=r.get("shared") or {}
        if (r.get("error") or r.get("reason") or r.get("blocked") or r.get("blocker") or r.get("committed") is False or r.get("commit") is False or r.get("result") in ("stopped","blocked","error","probe-error","seed-error") or q.get("result") in ("stopped","blocked","error")):
            row=compact_row(r)
            if isinstance(q,dict) and q.get("reason"):row["sharedReason"]=str(q["reason"])[:2000]
            selected.append(row)
    result={"partialRows":selected[:MAX_ISSUES],"rowsRead":len(rows)}
    if isinstance(data,dict):
        result["terminal"]=compact_row(data)
        result["counts"]={k:data[k] for k in ("counts","totals") if isinstance(data.get(k),dict)}
        if isinstance(data.get("final"),dict):result["final"]={k:data["final"][k] for k in ("point","records","money","cp") if k in data["final"]}
        result["traceTail"]=[compact_row(x) for x in (data.get("traceTail") or [])[-8:] if isinstance(x,dict)]
    return result

def reference_value(data,path):
    """Explicit stable witness fields, not wall-clock audio timestamps."""
    for key in path.split("."):
        data=data[int(key)] if isinstance(data,list) else data[key]
    return data

def evaluate(c,report,log,expected_outputs):
    """Process exit0 is necessary, not sufficient. Each aggregate has its
    own completeness contract; inventory/paused cases are not gameplay PASS."""
    rule=c["rule"]
    data=read_json(report) if c["report"] else None
    issues=[];metrics={}
    def bad(status,msg,rows=()):
        return status,msg,metrics,[compact_row(r) for r in rows][:MAX_ISSUES]
    if c.get("contractRevision")==301 and c.get("referenceReport"):
        reference=read_json(ROOT/c["referenceReport"])
        metrics["referenceReport"]=c["referenceReport"]
        paths=c.get("referencePaths")
        comparable=data
        if c.get("validateAdditionalPlaybackHashes"):
            # The current 297 verifier emits frame hashes added after the
            # older archived matrix/native reports. Validate this exact
            # additive field, then compare ALL archived fields unchanged.
            comparable=json.loads(json.dumps(data))
            try:
                for row in comparable["rows"]:
                    frames=row.get("playback",0)
                    if frames:
                        hashes=row.pop("playbackHashes")
                        if len(hashes)!=frames or any(not re.fullmatch(r"[0-9a-f]{64}",h) for h in hashes) or len(set(hashes))!=row["playbackDistinct"]:
                            return bad("FAIL","专项逐帧哈希数量、格式或独特帧计数不符")
                    elif "playbackHashes" in row:
                        return bad("FAIL","没有演出却生成了逐帧哈希")
            except (KeyError,TypeError,ValueError):
                return bad("FAIL","缺少新版逐帧哈希证据")
        try:
            mismatches=[p for p in paths if reference_value(data,p)!=reference_value(reference,p)] if paths else ([] if comparable==reference else ["entire report"])
        except (KeyError,IndexError,TypeError,ValueError):
            return bad("FAIL","缺少新版专项报告的必需证据字段")
        if mismatches:
            metrics["differences"]=mismatches
            return bad("DIFFERENCE","专项报告与已归档的同语义基线不一致，须人工复核")
        expected=c.get("expectedOutputHashes",{})
        for spec,p in zip(c.get("outputs",[]),expected_outputs):
            if spec in expected and sha(p)!=expected[spec]:
                return bad("DIFFERENCE","专项生成存档SHA256与基线不一致")
        if len(expected_outputs)!=len(c.get("outputs",[])):
            return bad("FAIL","专项输出清单不完整")
        metrics["stableWitnessFields"]=len(paths) if paths else "all"
        if isinstance(data.get("rows"),list):metrics["rows"]=len(data["rows"])
        if rule=="browser" and (data.get("build")!=M["playerBuild"] or not re.fullmatch(r"[0-9a-f]{64}",data.get("playerSha256",""))):
            return bad("FAIL","专项浏览器构建身份不符")
    if rule=="inventory":
        if c.get("contractRevision")==301:
            inv=data.get("releaseInventory",{}) if isinstance(data,dict) else {}
            if (not isinstance(data,dict) or data.get("baselineBatch")!=M["baselineBatch"] or data.get("playerBuild")!=M["playerBuild"] or
                inv.get("manifestCases")!=len(CASES) or inv.get("generatedPlanCases")!=len(CASES) or
                inv.get("fullManifestExecuted") is not False or inv.get("coldStartExecuted") is not False):
                return bad("FAIL","清点报告身份或清单范围不完整")
        if not isinstance(data,(dict,list)):return bad("FAIL","无有效清点结果")
        return "INFO","清点/有界探针完成，不等于所有分支通过",{"records":len(data)},[]
    if rule=="tap":
        text=tail(log,120000)
        counts={k:int(v) for k,v in re.findall(r"(?m)^# (tests|pass|fail|cancelled|skipped|todo) (\d+)\s*$",text)}
        if not counts.get("tests") or counts.get("pass")!=counts["tests"] or counts.get("fail",0)!=0:return bad("FAIL","核心断言计数不满足全通过")
        metrics.update(counts)
    elif rule in ("architecture","orc-catalog"):
        # These tools emit one JSON object after the COMMAND header.
        with log.open("r",encoding="utf-8",errors="replace") as f: text=f.read().split("\n",1)[1]
        obj,_=json.JSONDecoder().raw_decode(text[text.index("{"):])
        if rule=="architecture":
            metrics["imports"]=obj["imports"];metrics["violations"]=len(obj["violations"])
            if obj["violations"]:return bad("FAIL","存在架构违规",obj["violations"])
        else:
            metrics.update({k:obj[k] for k in ("directoryEntries","supportedEncounters","actionCount","bindings")})
            if obj["supportedEncounters"]!=172 or obj["actionCount"]!=150:return bad("DIFFERENCE","ORC 目录数量与 CHS 基线不一致")
    elif rule=="map-load":
        metrics.update(headers=data["headers"],invalid=len(data["invalid"]),emptyRows=len(data["emptyRows"]))
        if data["invalid"]:return bad("FAIL","存在地图读取/区域异常",data["invalid"])
    elif rule=="formal-world":
        counts=data["counts"];metrics.update(headers=data["headers"],entries=data["entries"],counts=counts)
        rows=data["cases"]
        if len(rows)!=data["headers"] or sum(counts.values())!=len(rows):return bad("FAIL","地图清点不完整")
        stopped=[r for r in rows if r["result"] in ("seed-error","probe-error","stopped")]
        if stopped:return bad("PARTIAL","部分地图探针停止；其余地图仍已执行",stopped)
        pending=[r for r in rows if r["result"] in ("paused","event-limit")]
        if pending:return bad("PARTIAL","合法暂停或事件预算，不是完整地图剧情验证",pending)
    elif rule=="coverage":
        sc=data["scenes"];metrics.update(entries=sc["entries"],headers=sc["headers"],battle=data["battle"],regionCounts=data["region"]["counts"])
        legacy=[r for r in data["region"]["details"] if r.get("result") in ("stopped","error")]
        current=data.get("currentRegionProbe")
        if current is not None:
            key=lambda r:(r["scene"],r["header"],r["reference"])
            samples=current["rows"]
            counts=dict(collections.Counter(r["result"] for r in samples))
            if (len(samples)!=len(legacy) or sorted(map(key,samples))!=sorted(map(key,legacy)) or
                current.get("legacyStops")!=len(legacy) or counts!=current.get("counts") or
                current.get("committed")!=counts.get("end",0) or
                any(r["result"]=="end" and r.get("committed") is not True or
                    r["result"]=="battle" and (type(r.get("encounter")) is not int or r["encounter"]<1) for r in samples)):
                return bad("FAIL","现行区域上下文清点合同不完整",samples)
            metrics.update(currentRegionCounts=counts,legacyStoppedRegions=len(legacy))
            legacy=[r for r in samples if r["result"] not in ("end","battle")]
        rows=sc["errors"]+sc["invalidPortals"]+legacy
        if rows:return bad("PARTIAL","资源清点仍含失败或未完成的隔离脚本上下文",rows)
        return "INFO","静态/隔离清点完成；未覆盖自然所有分支",metrics,[]
    elif rule=="field-overlays":
        metrics.update(data["totals"])
        if data["totals"].get("blocked",0):return bad("PARTIAL","存在尚未执行的覆盖图层绑定",data.get("blocked",[]))
    elif rule=="enemy-context-coverage":
        for name,expected,pending in (("phase11",122,[7,62]),("phase15",38,[62])):
            q=data.get(name,{});recovered=q.get("recovered",[])
            metrics[name]=q
            if (q.get("encounters")!=expected or q.get("covered")!=expected or
                q.get("originalPending")!=pending or sorted(r.get("encounter",0) for r in recovered)!=pending or
                q.get("legacyBlocks")!=3 or any(min(r.get("executed",0),r.get("frames",0),r.get("hits",0),r.get("callbacks",0))<1 for r in recovered) or
                any(r.get("encounter")==62 and r.get("normalScripted",0)<1 for r in recovered)):
                return bad("FAIL","敌方跨上下文库存清点不完整",recovered)
        return "INFO","原库存战斗样本均有实际动作见证；保留历史阻塞，不代表所有AI分支或战斗结算",metrics,[]
    elif rule=="enemy-recovery-current":
        rows=data.get("results",[]);trace=data.get("recoveryTrace",[]);summary=data.get("summary",[])
        recovery=[r for r in trace if r.get("kind")=="recovery"]
        attacks=[r for r in trace if r.get("kind")=="party-attack"]
        metrics.update(data.get("totals",{}),recovery=len(recovery),partyAttacks=len(attacks))
        if (data.get("currentPhysical") is not True or data.get("stockPhase")!=11 or
            data.get("recoveryAttack")!=30 or data.get("blocks")!=[] or len(rows)!=1 or
            len(summary)!=1 or summary[0].get("encounter")!=7 or summary[0].get("error") or
            len(recovery)!=1 or len(attacks)!=4):
            return bad("FAIL","ORC7恢复动作或实际攻击前缀不完整",summary)
        r=rows[0];h=recovery[0];d=h.get("decision",{})
        if (any(r.get(k)!=value for k,value in {"encounter":7,"actor":471,"action":57,"item":134,"target":"FALL","hits":3,"frames":62,"callbacks":17,"decisionCheck":True}.items()) or
            any(h.get(k)!=value for k,value in {"actor":471,"hpBefore":10,"maxHp":55,"hpAfter":39,"target":"FALL","stockBefore":{"itemId":134,"count":1},"stockAfter":{"itemId":134,"count":0}}.items()) or
            d.get("kind")!="stock" or d.get("group")!="recovery" or d.get("index")!=5 or
            d.get("itemId")!=134 or d.get("before")!=1 or d.get("after")!=0 or
            r.get("temporary",{}).get("released") is not True or
            [a.get("hpBefore") for a in attacks]!=[55,44,33,22] or
            [a.get("hpAfter") for a in attacks]!=[44,33,22,10] or
            any(a.get("target")!=471 or a.get("hpBefore",0)-a.get("hpAfter",0)!=a.get("amount") for a in attacks)):
            return bad("FAIL","ORC7低HP恢复、三目标和库存见证不一致",trace)
        metrics.update(hpBefore=h["hpBefore"],hpAfter=h["hpAfter"],stock=134,action=57)
    elif rule=="region-context-coverage":
        rows=data.get("recovered",[]);legacy=data.get("legacyCounts",{});current=data.get("currentCounts",{});counts=data.get("counts",{})
        metrics.update(rows=data.get("rows"),legacyCounts=legacy,currentCounts=current,counts=counts,recovered=len(rows))
        keys=[(r.get("scene"),r.get("header"),r.get("reference")) for r in rows]
        if (data.get("rows")!=302 or sum(legacy.values())!=302 or
            sum(current.values())!=legacy.get("stopped",0)+legacy.get("error",0) or
            len(rows)!=current.get("stopped",0)+current.get("error",0) or
            len(keys)!=len(set(keys)) or any(not all(type(x) is int for x in k) for k in keys) or
            any(r.get("result")!="end" or r.get("committed") is not True or not r.get("recruits") for r in rows) or
            counts!={"end":legacy.get("end",0)+current.get("end",0)+len(rows),"battle":current.get("battle",0)} or sum(counts.values())!=302):
            return bad("FAIL","302区域跨上下文合同不完整",rows)
        return "INFO","302条区域引用均有一个有界诊断执行见证；保留原隔离停止和战斗暂停",metrics,[]
    elif rule=="enemy-current-physical":
        normal=data.get("normalScripted",[]);stock=data.get("results",[]);summary=data.get("summary",[])
        metrics.update(data.get("totals",{}),normalScripted=len(normal),stockPhase=data.get("stockPhase"))
        if (data.get("currentPhysical") is not True or data.get("stockPhase")!=c["expectedPhase"] or
            data.get("blocks")!=[] or data.get("totals",{}).get("blocked")!=0 or
            data.get("totals",{}).get("encounters")!=1 or
            data.get("totals",{}).get("executed")!=c["expectedStockCount"] or
            len(summary)!=1 or summary[0].get("encounter")!=62 or summary[0].get("error") or
            summary[0].get("executed")!=c["expectedStockCount"] or
            len(stock)!=c["expectedStockCount"] or len(normal)!=c["expectedNormalCount"]):
            return bad("FAIL","当前ORC62连续普通攻击/库存动作合同不满足",summary)
        if any(r.get("encounter")!=62 or r.get("action")!=62 or r.get("phase")!=15 or
               r.get("stockUnchanged") is not True or r.get("decisionCheck") is not True or
               min(r.get("frames",0),r.get("callbacks",0),r.get("hits",0))<1 for r in normal):
            return bad("FAIL","原普通动作62未完整执行或错误消耗库存",normal)
        if any(r.get("encounter")!=62 or r.get("action")!=c["expectedStockAction"] or
               r.get("decisionCheck") is not True or min(r.get("frames",0),r.get("callbacks",0),r.get("hits",0))<1 for r in stock):
            return bad("FAIL","原库存动作证据不完整",stock)
    elif rule=="enemy-actions":
        metrics.update(data["totals"])
        rows=data.get("blocks",[])+[r for r in data.get("summary",[]) if r.get("error") or not r.get("executed")]
        if rows or not data["totals"].get("executed"):return bad("PARTIAL","部分敌方行动未触发或阻塞",rows)
    elif rule=="fixed-chna":
        rows=data["details"];metrics.update(rows=data["rows"],committed=data["committed"],shared=data["shared"],stopReasons=data["stopReasons"])
        if data["rows"]!=415 or len(rows)!=415:return bad("FAIL","固定 CHNA 请求数量不是415")
        pending=[]
        for r in rows:
            q=r.get("shared") or {}
            if q.get("result") not in ("end","battle"):
                pending.append({**{k:r.get(k) for k in ("scene","header","slot","reference")},**{k:q.get(k) for k in ("result","reason","trace") if k in q}})
        if pending:return bad("PARTIAL","部分固定引用未结束/未到达合法战斗暂停",pending)
        if any((r.get("shared") or {}).get("result")=="battle" for r in rows):
            return "INFO","415 条引用探针已达结束或战斗暂停；不代表所有剧情分支",metrics,[]
    elif rule=="fixed-context-coverage":
        counts=data.get("counts",{});default=data.get("defaultCounts",{});recovered=data.get("recovered",[])
        metrics.update(rows=data.get("rows"),counts=counts,defaultCounts=default,recovered=len(recovered))
        keys=[(r.get("scene"),r.get("header"),r.get("slot"),r.get("reference")) for r in recovered]
        if (data.get("rows")!=415 or sum(default.values())!=415 or set(counts)!={"end","battle"} or
            sum(counts.values())!=415 or len(recovered)!=len(set(keys)) or
            default.get("end",0)+default.get("battle",0)+len(recovered)!=415 or
            any(not all(type(x) is int for x in k) for k in keys) or
            any(r.get("context") not in ("last-choice","original-recruit-witness") or
                not (r.get("result")=="end" and r.get("committed") is True or
                     r.get("result")=="battle" and type(r.get("encounter")) is int and r["encounter"]>0) for r in recovered) or
            any(counts[k]!=default.get(k,0)+sum(r["result"]==k for r in recovered) for k in counts)):
            return bad("FAIL","415条跨上下文见证合同不完整",recovered)
        return "INFO","每条固定引用至少有一个合法诊断上下文；保留原默认上下文停止，不代表全分支或通关",metrics,[]
    elif rule=="context-chna":
        rows=data["details"]
        metrics.update(rows=len(rows),committed=data["committed"],shared=data["shared"])
        expected=c["expectedRows"]
        actual=[[r["scene"],r["slot"],r["reference"],(r.get("shared") or {}).get("result"),(r.get("shared") or {}).get("encounter")] for r in rows]
        if actual!=expected or len(rows)!=data["rows"]:return bad("FAIL","上下文专项样本、终止状态或战斗编号不一致",rows)
        missing=[r for r in rows if r["shared"]["result"]=="end" and not r["shared"].get("commit")]
        if missing:return bad("FAIL","剧情结束但未提交",missing)
        if data["committed"]!=sum(r[3]=="end" for r in expected):return bad("FAIL","上下文专项提交数量不一致")
        if any(r[3]=="battle" for r in expected):
            return "INFO","原上下文脚本完成或到达指定战斗请求（未声明通关）",metrics,[]
    elif rule=="special-battle-192":
        rows=data["rows"];mode=c["expectedMode"]
        metrics.update(mode=data.get("mode"),rows=len(rows),actions=sum(r.get("actions",0) for r in rows),ticks=sum(r.get("ticks",0) for r in rows))
        if data.get("mode")!=mode or [r.get("encounter") for r in rows]!=sorted(c["expectedEncounters"]):
            return bad("FAIL","原战斗专项样本不完整或模式不一致",rows)
        if any(r.get("result")!="end" or not r.get("actions") or not r.get("ticks") for r in rows):
            return bad("FAIL","实际战斗专项未完成",rows)
        if mode=="special":
            metrics.update(hidden=sum(len(r.get("hidden",[])) for r in rows),predefeated=sum(len(r.get("predefeated",[])) for r in rows))
            for r in rows:
                if not r.get("reward") or not (r.get("hidden") or r.get("predefeated")) or any(a.get("hp")!=a.get("maxHp") or not a.get("flags",0)&4 for a in r.get("predefeated",[])):
                    return bad("FAIL","特殊状态进入或结果见证不完整",[r])
        elif mode=="scripted-normal":
            if any(len(r.get("hits",[]))<3 or any(h.get("action")!=62 or not h.get("frames") or not h.get("callbacks") for h in r["hits"]) for r in rows):
                return bad("FAIL","脚本普通攻击连续动作见证不完整",rows)
        else:return bad("FAIL","未知专项模式",rows)
    elif rule=="action119-live":
        rows=data["results"];selected=[r for r in rows if r.get("action")==119]
        metrics.update(data["totals"],action119Executions=len(selected))
        if data.get("blocks") or any(r.get("error") for r in data["summary"]):
            return bad("FAIL","真实动作上下文运行阻塞",data.get("blocks",[])+[r for r in data["summary"] if r.get("error")])
        if {r.get("encounter") for r in selected}!={46,47}:
            return bad("FAIL","两个原 ORC 绑定均须实际触发动作119",selected)
        for r in selected:
            edits=r.get("typeEdits",[])
            if r.get("actor")!=394 or r.get("item")!=183 or not r.get("decisionCheck") or not r.get("hits") or [(e.get("id"),e.get("from"),e.get("to")) for e in edits]!=[(397,0,7),(397,7,0)]:
                return bad("FAIL","原联动角色类型往返或数值命中合同不满足",[r])
    elif rule=="mapw-contact":
        metrics.update(data["counts"])
        if data["counts"].get("stoppedScripts",0) or data["counts"].get("blockedActors",0):
            rows=[r for r in data.get("contactRows",[]) if r.get("blocker")]+[r for r in data.get("requests",[]) if r.get("event")=="stopped"]
            return bad("PARTIAL","固定 MAPW 角色/碰撞请求中存在阻塞",rows)
    elif rule=="action-results":
        rows=data["results"];metrics.update(rows=len(rows),counts=dict(collections.Counter(r.get("result","missing") for r in rows)))
        pending=[r for r in rows if r.get("result")!="end"]
        if not rows or pending:return bad("PARTIAL","有界动作探针中存在未结束的动作",pending)
    elif rule=="carry-catalog":
        metrics.update(data["totals"])
        pending=[r for r in data["results"] if r.get("kind")!="completed"]
        if pending:return bad("PARTIAL","部分道具动作不适用于该诊断或被阻塞",pending)
    elif rule=="phase16-current":
        metrics.update({k:data[k] for k in ("trials","delay","retreat","delayFrames","delayReturnDraws","retreatReturnDraws")})
        if data["trials"]!=48 or data["delay"]+data["retreat"]!=48 or not data["delay"] or not data["retreat"] or data["delayReturnDraws"] or data["retreatReturnDraws"]:
            return bad("FAIL","当前迟滞/撤退返回合同不满足")
    elif rule=="interlude-prefix":
        metrics.update(prefixVerified=data["prefixVerified"],liveType=data["liveType"],packedType=data["packedType"],commands=len(data["commands"]),event=data["event"],callbackCompleted=data["callbackCompleted"])
        if not data["prefixVerified"] or data["liveType"]!=0x0305 or data["packedType"]!=3 or data["callbackCompleted"] or not data["originalWorldUnchanged"] or not data["incompleteFinishRejected"] or not data["wrongOwnerRejected"]:
            return bad("FAIL","定时回调前缀或暂停所有权合同不满足")
    elif rule=="phase16":
        rows=data["results"];metrics.update(rows=len(rows),finished=sum(bool(r.get("finished")) for r in rows))
        pending=[r for r in rows if not r.get("finished")]
        if pending:return bad("PARTIAL","部分 phase16 试验未获得目标见证",pending)
    elif rule=="fixed-native":
        rows=data["fixed"];metrics.update(data["totals"])
        if len(rows)!=47:return bad("FAIL","固定战斗请求数量不是47")
        pending=[r for r in rows if not r.get("commit")]
        if pending:return bad("PARTIAL","固定战斗请求未全部结算提交",pending)
    elif rule=="fixed-victory":
        rows=data["cases"]
        metrics.update(expected=c["expectedCount"],executed=len(rows),committed=sum(r.get("committed") is True for r in rows))
        pending=[r for r in rows if r.get("committed") is not True or r.get("outcome")!=2 or r.get("phase")!="field"]
        if len(rows)!=c["expectedCount"] or pending:return bad("FAIL","诊断胜利路径未全部获胜并提交",pending)
    elif rule.startswith("finale"):
        rows=data["results"];actual=[[r.get("request",{}).get("encounterId"),r.get("outcome"),r.get("restored")] for r in rows]
        metrics.update(phase=data["phase"],battles=actual,events=data["events"])
        if rule=="finale":
            if data["phase"]!="field" or actual!=[[62,2,True],[63,2,True]] or not (data.get("final") or {}).get("roundtrip"):
                return bad("FAIL","结局诊断双战斗/演出未完整提交",[data,*rows])
        else:
            if not any(r.get("outcome")==1 for r in rows):
                return bad("FAIL","未观察到实际失败结算",[data,*rows])
            # Defeat is not required to play the victory ending. If the
            # original result branch is not stable, keep it unverified.
            if data["phase"]!="field" or not (data.get("final") or {}).get("roundtrip"):
                return bad("PARTIAL","失败战果已观察，战后恢复仍未完成",[data,*rows])
    elif rule=="checkpoint":
        exp=c["expected"];metrics.update(roundtrip=data["roundtrip"],byteIdentical=data["byteIdentical"],after=data["after"]["point"])
        if not all(data.get(k) for k in ("roundtrip","tamperRejected","idleDeterministic")) or data["inputSha256"]!=exp["sha256"]:
            return bad("FAIL","真实存档验证合同不满足")
        if data["initial"]["point"]!=exp["point"] or data["initial"]["records"]!=exp["records"]:
            return bad("FAIL","存档任务或位置与原存档不符",[data["initial"]])
        if not data["byteIdentical"]:return bad("DIFFERENCE","读取成功、规范化往返成功，但重导出字节不同（可能为格式迁移）")
    elif rule=="natural":
        e=c["expected"];f=data["final"];point=f["point"]
        battles=[{k:b.get(k) for k in ("encounter","outcome","actions","ticks","reward")} for b in data.get("battles",[])]
        metrics.update(initial=data.get("initial"),final=point,records=f["records"],battles=battles,completed=data.get("completed"),money=f.get("money"),cp=f.get("cp"))
        if data.get("phase")!=e.get("phase","continued") or data.get("error") or point.get("phase")!="field":
            return bad("FAIL","自然阶段未在稳定场景结束",[data])
        for key in ("inputSha256","stage","scripts","eventCounts","menuOperations"):
            if key in e and data.get(key)!=e[key]:
                metrics["witnessMismatch"]=key
                return bad("FAIL","自然续接输入或原版剧情事件合同不符")
        if "terminalWitness" in e:
            try:
                rows=[json.loads(line.split(" ",1)[1]) for line in log.read_text(encoding="utf-8",errors="strict").splitlines()
                      if line.startswith("terminal-witness ")]
            except (OSError,UnicodeError,ValueError):
                return bad("FAIL","缺少有效的原版主循环退出证据")
            if (len(rows)!=1 or rows[0]!=e["terminalWitness"] or
                rows[0].get("exits")!=[{"kind":"control","opcode":110,"words":[]}]):
                return bad("FAIL","自然结局0x6E实际提交证据不符")
            metrics["terminalMainLoopExit"]=True
        if "battleSkills" in e and [b.get("skills",[]) for b in data.get("battles",[])]!=e["battleSkills"]:
            metrics["witnessMismatch"]="battleSkills"
            return bad("FAIL","自然战斗技能、MP或道具使用证据不符")
        if point["scene"]!=e["point"]["scene"] or f["records"]!=e["records"] or [(b["encounter"],b["outcome"]) for b in battles]!=[(b["encounter"],b["outcome"]) for b in e["battles"]]:
            metrics["expected"]={"point":e["point"],"records":e["records"],"battles":e["battles"]}
            return bad("FAIL","自然任务、目标地图或实际战果偏离",[data])
        diff=[]
        if point!=e["point"]:diff.append("地图帧/坐标")
        if data["initial"]!=e["initial"]:diff.append("起始帧")
        for key in ("money","cp","inventory","party","flags","variables","elapsed","equipment","calculated","action"):
            if e.get(key) is not None and f.get(key)!=e[key]:diff.append(key)
        if battles!=e["battles"]:diff.append("战斗动作/奖励")
        if e.get("sha256"):
            got=sha(expected_outputs[0]);metrics["checkpointSha256"]=got
            if got!=e["sha256"]:diff.append("末尾存档SHA256")
        if diff:
            metrics["differences"]=diff
            metrics["expected"]={k:e[k] for k in ("point","money","cp","battles","sha256") if k in e}
            return bad("DIFFERENCE","自然阶段目标完成，但与历史版本的数值/字节基线有差异")
    elif rule=="browser":
        if data.get("pageErrors") or data.get("networkRequests"):return bad("FAIL","浏览器产生页面错误或外部网络请求",[data])
    return "PASS","本用例的现有断言与验收范围通过",metrics,issues

def main():
    global CASES,BY_ID
    check_manifest()
    a=cli()
    if a.generated_seeds:
        CASES=generated_seed_plan(CASES,M["seeds"])
        BY_ID={c["id"]:c for c in CASES}
        check_manifest()
    if a.list:
        for c in CASES:print(c["id"],"|",c["group"],"|",c["title"])
        print(f"{len(CASES)} entries; {len(M['excluded'])} historical tools not scheduled.")
        return 0
    if a.max_new_cases is not None and a.max_new_cases<1:
        raise ValueError("--max-new-cases must be positive")
    cfgpath=local_path(a.config)
    cfg=read_json(cfgpath) if cfgpath.is_file() else {}
    if not isinstance(cfg,dict):raise ValueError("Config must be a JSON object")
    profile=a.profile or cfg.get("profile","full")
    if profile not in ("quick","full"):raise ValueError("Invalid profile")
    scale=a.timeout_scale if a.timeout_scale is not None else cfg.get("timeout_scale",1)
    if not isinstance(scale,(int,float)) or not 0.1<=scale<=20:raise ValueError("timeout-scale must be between 0.1 and 20")
    selected=pick_cases(a,profile)
    game,game_error=resolve_game(local_path(a.game_dir or cfg.get("game_dir")))
    archive=local_path(a.game_zip or cfg.get("game_zip"))
    seed_dir=local_path(a.checkpoints_dir or cfg.get("checkpoints_dir") or "validation-inputs")
    ida=local_path(a.ida_export or cfg.get("ida_export"))
    chromium=local_path(a.chromium or cfg.get("chromium"))
    out=local_path(a.out) if a.out else ROOT/"validation-runs"/(datetime.datetime.now().strftime("%Y%m%d-%H%M%S")+"-"+str(os.getpid()))
    if a.resume and not a.out:raise ValueError("--resume requires --out")
    if out==ROOT or any(d and (out==d or d in out.parents) for d in [ROOT/"src",ROOT/"tools",ROOT/"tests",ROOT/"docs",ROOT/"node_modules",ROOT/".lsk-check",game,seed_dir]):
        raise ValueError("Unsafe output directory; choose an independent validation-runs directory")
    if out.exists() and any(out.iterdir()) and not a.resume:raise ValueError("Output directory not empty. Use a fresh --out or --resume")
    local=out/"local";logs=out/"logs";reports=out/"reports"
    for d in (out,local,logs,reports):d.mkdir(parents=True,exist_ok=True)
    player=local/"OpenTunTown-engine-player.html"
    node,tsc,env,ready,reasons,versions=toolchain(cfg,chromium)
    ready["game"]=bool(game);reasons["game"]=game_error
    ready["game-save"]=bool(game and (game/"SAVE/SM0.SAV").is_file());reasons["game-save"]="缺少原版 SAVE/SM0.SAV 诊断种子；不生成伪造存档"
    ready["ida"]=bool(ida and ida.is_file());reasons["ida"]="未提供可选 IDA JSON 导出"
    ready["zip"]=bool(archive and archive.is_file());reasons["zip"]="未提供有效原版 ZIP"
    # Prepare only when a selected case actually needs the ZIP.
    if not archive and game and any("zip" in c["needs"] for c in selected):
        try:
            archive=local/"original-install.local.zip"
            if not (a.resume and archive.is_file()):zip_input(game,archive)
            ready["zip"]=True
        except Exception as e:reasons["zip"]=str(e)
    seeds={}
    for batch,meta in (() if a.generated_seeds else M["seeds"].items()):
        f=seed_dir/meta["filename"];seeds[batch]=f
        ready["seed:"+batch]=f.is_file() and sha(f)==meta["sha256"]
        reasons["seed:"+batch]="缺少或SHA256不符："+meta["filename"]
    source_files=[]
    for name in ("src","tests","tools","docs/engine","docs/validation"):
        source_files.extend(f for f in (ROOT/name).rglob("*") if f.is_file() and not f.is_symlink() and "__pycache__" not in f.parts and f.suffix not in (".pyc",))
    source_files.extend(ROOT/n for n in ("package.json","package-lock.json","tsconfig.json","vite.config.ts","engine-player.html"))
    digest=hashlib.sha256()
    for f in sorted(set(source_files)):
        digest.update((f.relative_to(ROOT).as_posix()+"\0"+sha(f)+"\n").encode())
    fingerprints={"sourceSha256":digest.hexdigest(),"manifestSha256":sha(MANIFEST),"resourceFiles":{f.relative_to(game).as_posix():sha(f) for f in resource_paths(game)},
        "zipSha256":sha(archive) if archive and archive.is_file() else None,
        "seeds":{k:sha(f) for k,f in seeds.items() if f.is_file()},"idaSha256":sha(ida) if ida and ida.is_file() else None,
        "packageLockSha256":sha(ROOT/"package-lock.json")}
    selected_ids=[c["id"] for c in selected]
    identity={"baselineBatch":M["baselineBatch"],"fingerprints":fingerprints,"toolchain":versions,
        "ready":ready,"selected":selected_ids,"profile":profile,"timeoutScale":scale,"generatedSeeds":a.generated_seeds}
    results={}
    if a.resume:
        prev=read_json(out/"results.json")
        if prev["identity"]!=identity:raise ValueError("Resume refused: source, inputs, environment or selected plan changed; start a new run")
        for r in prev["results"]:
            if r["status"] in TERMINAL:
                for rel,d in r.get("artifactHashes",{}).items():
                    f=out/rel
                    if not f.is_file() or sha(f)!=d:raise ValueError("Resume refused: output changed "+rel)
                results[r["id"]]=r
        if results.get("core-build",{}).get("status")=="PASS" and results["core-build"].get("compiledTreeSha256")!=tree_digest(ROOT/".lsk-check"):
            print("Generated compile cache missing/changed; rebuilding core before continuing.",flush=True)
            del results["core-build"]
    # Browser arguments must use the same build identity as the
    # actual standalone template, not the source-era literal.
    build_number=player_build_number((ROOT/"engine-player.html").read_text(encoding="utf-8"),
                                     (ROOT/"src/player/main.ts").read_text(encoding="utf-8"))
    expected_build=M.get("playerBuild",M["baselineBatch"])
    if type(expected_build) is not int or build_number!=str(expected_build):
        raise ValueError("Player/manifest build identity mismatch")

    values={"game":str(game or ""), "zip":str(archive or ""), "ida":str(ida or ""), "root":str(ROOT),"local":str(local),
        "out":str(out),"player":str(player),"build-number":build_number}
    values.update({"seed:"+k:str(f) for k,f in seeds.items()})
    values.update({"case:"+id:str(reports/(id+".json")) for id in BY_ID})
    def expand(s,c):
        return re.sub(r"\{([^}]+)\}",lambda m: str(reports/(c["id"]+".json")) if m.group(1)=="report" else values[m.group(1)],s)
    def redact(s):
        for path,label in [(ROOT,"<PROJECT>"),(out,"<RUN>"),(game,"<GAME>"),(archive,"<ZIP>"),(seed_dir,"<SEEDS>"),(Path.home(),"<HOME>")]:
            if path:s=s.replace(str(path),label)
        return s
    def scrub(x):
        if isinstance(x,str):return redact(x)
        if isinstance(x,list):return [scrub(v) for v in x]
        if isinstance(x,dict):return {k:scrub(v) for k,v in x.items()}
        return x
    def flush(ended=False):
        rows=[results.get(c["id"],{"id":c["id"],"title":c["title"],"group":c["group"],"status":"PENDING"}) for c in selected]
        counts=dict(collections.Counter(r["status"] for r in rows))
        data={"schema":1,"identity":identity,"complete":ended and not counts.get("PENDING"),"counts":counts,"results":rows,
              "notSelected":[c["id"] for c in CASES if c["id"] not in selected_ids],"historicalExcluded":M["excluded"]}
        write_json(out/"results.json",data)
        issues=[r for r in rows if r["status"] not in OK|{"PENDING"}]
        write_json(out/"issues.json",issues)
        lines=["# OpenTunTown 本地验收报告","",f"基线 Batch {M['baselineBatch']} · {profile} · 已记录 {len(results)}/{len(selected)}",
               "", " | ".join(f"{k}={v}" for k,v in sorted(counts.items())),"",
               "PASS 仅证明该用例合同；INFO=清点；PARTIAL/DIFFERENCE/BLOCKED/TIMEOUT/UNVERIFIED均不算通过。",
               "自然结局与 DOS 差分必须单独验证。","", "| 用例 | 分类 | 状态 | 说明 |","|---|---|---|---|"]
        for r in rows:
            msg=str(r.get("message","")).replace("|","/").replace("\n"," ")[:260]
            lines.append(f"| {r['id']} | {r['group']} | {r['status']} | {msg} |")
        lines+=["","详细原始日志及报告位于本机 logs/、reports/、local/，不自动发送。"]
        (out/"summary.md").write_text("\n".join(lines)+"\n",encoding="utf-8")
        if ended:
            # Feedback contains metadata and compact failure evidence only.
            # Raw screenshots, checkpoints, original archives and IDA
            # exports are never collected into this ZIP.
            bundle=out/"feedback.zip"
            tmp=out/"feedback.tmp.zip"
            with zipfile.ZipFile(tmp,"w",zipfile.ZIP_DEFLATED,compresslevel=6) as z:
                z.writestr("results.json",json.dumps(scrub(data),ensure_ascii=False,indent=2))
                z.writestr("issues.json",json.dumps(scrub(issues),ensure_ascii=False,indent=2))
                z.writestr("summary.md",redact("\n".join(lines)+"\n"))
                if a.include_failure_logs:
                    for r in issues:
                        f=logs/(r["id"]+".log")
                        if f.is_file():z.writestr("failure-logs/"+f.name,redact(tail(f,65536)))
            os.replace(tmp,bundle)
    print("OpenTunTown offline validation",len(selected),"entries",flush=True)
    print("Report directory:",out,flush=True)
    interrupted=False
    budget_paused=False
    recorded_new=0
    try:
        flush()
        for index,c in enumerate(selected,1):
            id=c["id"]
            if id in results:
                print(f"[{index}/{len(selected)}] {id} {results[id]['status']} (resume)",flush=True);continue
            if a.max_new_cases is not None and recorded_new>=a.max_new_cases:
                budget_paused=True
                print("Case budget reached. Completed entries saved; use --resume with the same plan and --out.",flush=True)
                break
            t=time.monotonic();print(f"[{index}/{len(selected)}] {id} START",flush=True)
            r={"id":id,"title":c["title"],"group":c["group"],"status":"PENDING","message":"","metrics":{},"issues":[]}
            report=reports/(id+".json");log=logs/(id+".log")
            output_files=[Path(expand(s,c)) for s in c.get("outputs",[])]
            if c["report"]:output_files=[report,*output_files]
            deps=[]
            for dep in c["deps"]:
                allowed=OK|({"PARTIAL"} if c.get("allow_partial_deps") else set())|({"DIFFERENCE"} if c.get("allow_difference_deps") else set())
                if results.get(dep,{}).get("status") not in allowed:deps.append(dep+":"+results.get(dep,{}).get("status","missing"))
            missing=[reasons.get(n,n) for n in c["needs"] if not ready.get(n,False)]
            if c["rule"]=="manual":
                r.update(status="UNVERIFIED",message=c["reason"])
            elif missing or deps:
                r.update(status="BLOCKED",message="；".join(missing+["前置："+x for x in deps]))
            else:
                cmd=[]
                for token in c["cmd"]:
                    if token=="$NODE":cmd.append(node)
                    elif token=="$PYTHON":cmd.append(sys.executable)
                    elif token=="$TSC":cmd.extend([node,str(tsc)])
                    else:cmd.append(expand(token,c))
                r["command"]=cmd;r["log"]=str(log.relative_to(out));r["report"]=str(report.relative_to(out)) if c["report"] else None
                try:
                    for f in output_files:
                        if f.exists():
                            if f.is_symlink() or not f.is_file():raise ValueError("Unsafe existing output "+str(f))
                            f.unlink()
                    if id=="core-build":
                        cache=ROOT/".lsk-check"
                        if cache.is_symlink():raise ValueError("Refusing symlinked generated compile folder")
                        if cache.exists():shutil.rmtree(cache)
                    rc,status,msg=execute(cmd,log,int(c["timeout"]*scale),env)
                    r["exitCode"]=rc
                    if status:r.update(status=status,message=msg)
                    elif rc!=0:
                        excerpt=tail(log,18000)
                        environmental=bool(re.search(r"Cannot find (?:module|package|type definition file)|ERR_MODULE_NOT_FOUND|Permission denied|Executable doesn't exist|ModuleNotFoundError: No module named|Cannot find native binding|ERR_DLOPEN_FAILED|lib.*\.so.*not found",excerpt,re.I))
                        r.update(status="BLOCKED" if environmental else "FAIL",message="运行环境/依赖错误" if environmental else f"子测试返回非零退出码 {rc}",errorTail=excerpt[-9000:])
                    elif any(not f.is_file() or not f.stat().st_size for f in output_files):
                        r.update(status="FAIL",message="退出码为0但缺少必需报告/产物")
                    else:
                        # Natural evaluation needs the emitted checkpoint,
                        # not the report, as its first output argument.
                        extras=[Path(expand(s,c)) for s in c.get("outputs",[])]
                        status,msg,metrics,issues=evaluate(c,report,log,extras)
                        r.update(status=status,message=msg,metrics=metrics,issues=issues)
                    if r["status"] in ("FAIL","TIMEOUT","BLOCKED"):
                        try:r["partialEvidence"]=failure_evidence(report)
                        except Exception as e:r["partialEvidence"]={"readError":str(e)}
                    if r["status"] not in OK and "errorTail" not in r and log.is_file() and r["status"] not in ("DIFFERENCE","PARTIAL"):
                        r["errorTail"]=tail(log,9000)
                    r["artifactHashes"]={str(f.relative_to(out)):sha(f) for f in output_files if f.is_file()}
                    if id=="core-build" and r["status"]=="PASS":
                        r["compiledTreeSha256"]=tree_digest(ROOT/".lsk-check")
                        if not r["compiledTreeSha256"]:r.update(status="FAIL",message="核心编译未生成产物")
                except KeyboardInterrupt:raise
                except Exception as e:
                    r.update(status="FAIL",message="验收合同/编排异常："+str(e),errorTail=traceback.format_exc()[-9000:])
            r["durationSeconds"]=round(time.monotonic()-t,3)
            results[id]=r;recorded_new+=1;flush()
            print(f"[{index}/{len(selected)}] {id} {r['status']} ({r['durationSeconds']}s) {r['message']}",flush=True)
    except KeyboardInterrupt:
        interrupted=True
        print("Interrupted. Completed entries saved; resume with the same arguments and --resume --out.",flush=True)
    finally:
        flush(ended=True)
    counts=collections.Counter(r["status"] for r in results.values())
    print("SUMMARY",dict(counts),flush=True)
    print("Feedback ZIP:",out/"feedback.zip",flush=True)
    if interrupted:return 130
    if budget_paused:return 4
    if any(counts[k] for k in ("FAIL","TIMEOUT","DIFFERENCE")):return 1
    if any(counts[k] for k in ("PARTIAL","BLOCKED","UNVERIFIED")):return 2
    return 0

if __name__=="__main__":
    try:sys.exit(main())
    except Exception as e:
        print("VALIDATION SETUP ERROR:",e,file=sys.stderr)
        sys.exit(3)
