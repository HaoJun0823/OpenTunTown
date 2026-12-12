#!/usr/bin/env python3
"""OpenTunTown practical release coordinator, stdlib Python 3.10+."""
import argparse, collections, hashlib, importlib.util, json, os, pathlib, re, shutil
import signal, subprocess, sys, time, traceback, zipfile
from datetime import datetime, timezone
P=pathlib.Path
HERE=P(__file__).resolve().parent
ROOT=HERE.parent.parent
PLAN=HERE/'campaign-plan.json'
PLAN_DATA=json.loads(PLAN.read_text(encoding='utf-8'))
STAGES=PLAN_DATA['stages']
SEED_DEFAULT=ROOT/'playtest-inputs'/PLAN_DATA['seed']['filename']
TERMINAL=PLAN_DATA['policy']['requiredTerminal']
SAFE_ID=re.compile(r'^natural-\d{3}-\d{2}$')
assert len(STAGES)==269 and len({s['id'] for s in STAGES})==len(STAGES)
assert all(SAFE_ID.fullmatch(s['id']) for s in STAGES)
ENV={k:v for k,v in os.environ.items() if not k.upper().startswith('OTT_')}

def now():return datetime.now(timezone.utc).isoformat()
def sha(p):
    h=hashlib.sha256()
    with P(p).open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return h.hexdigest()
def read(p):return json.loads(P(p).read_text(encoding='utf-8'))
def write(p,obj):
    p=P(p);tmp=p.with_suffix(p.suffix+'.tmp')
    tmp.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    os.replace(tmp,p)
def require(cond,msg):
    if not cond:raise ValueError(msg)
def command_path(name):
    return shutil.which(name+'.cmd' if os.name=='nt' and name=='npm' else name) or shutil.which(name)
def fingerprint():
    paths=[ROOT/'package.json',ROOT/'package-lock.json',ROOT/'engine-player.html']
    for d in ['src','tests','tools']:
        paths.extend(p for p in (ROOT/d).rglob('*') if p.is_file() and '__pycache__' not in p.parts and p.suffix not in ('.pyc','.pyo'))
    rows={p.relative_to(ROOT).as_posix():sha(p) for p in sorted(set(paths)) if p.is_file()}
    return {'sha256':hashlib.sha256(json.dumps(rows,sort_keys=True,separators=(',',':')).encode()).hexdigest(),'files':rows}
def checkpoint_summary(p):
    q=read(p)
    require(q['format']=='OpenTunTown-engine-checkpoint' and q['version']==1,'Unsupported checkpoint format')
    s=q['payload'];return {'scene':s['state']['entryId'],'records':s['script']['recordIds'],'frame':s['frames'],'source':q['source']}
def same_records(a,b):return sorted(a)==sorted(b)
def safe_child(base,rel):
    p=(base/rel).resolve();require(p.is_relative_to(base.resolve()),'Unsafe state path');return p
def run_process(args,log,timeout):
    args=[str(x) for x in args];start=time.monotonic()
    # Windows npm.cmd needs cmd; arguments here are generated locally,
    # never a command parsed from an untrusted report.
    argv=args
    if os.name=='nt' and P(args[0]).suffix.lower() in ('.cmd','.bat'):
        argv=[os.environ.get('COMSPEC','cmd.exe'),'/d','/s','/c','"'+subprocess.list2cmdline(args)+'"']
    log=P(log);log.parent.mkdir(parents=True,exist_ok=True)
    meta=log.with_suffix('.command.json')
    write(meta,{'argv':args,'cwd':str(ROOT),'timeout':timeout,'started':now()})
    p=None;status='EXIT';rc=None
    with log.open('w',encoding='utf-8') as f:
        try:
            kwargs={'cwd':ROOT,'env':ENV,'stdout':f,'stderr':subprocess.STDOUT}
            if os.name=='nt':kwargs['creationflags']=subprocess.CREATE_NEW_PROCESS_GROUP
            else:kwargs['start_new_session']=True
            p=subprocess.Popen(argv,**kwargs)
            last=0
            while p.poll() is None:
                elapsed=time.monotonic()-start
                if elapsed>timeout:status='TIMEOUT';break
                if elapsed-last>=30:
                    print(f'  running {log.parent.name}/{log.name}: {int(elapsed)}s',flush=True);last=elapsed
                time.sleep(.25)
            if status=='TIMEOUT':
                terminate(p)
            rc=p.wait()
        except KeyboardInterrupt:
            status='INTERRUPTED'
            if p:terminate(p);rc=p.wait()
        except OSError as e:
            status='LAUNCH_ERROR';f.write('\n'+str(e)+'\n')
    result={'status':status,'returncode':rc,'seconds':round(time.monotonic()-start,2),'log':str(log),'command':args}
    write(meta.with_suffix('.result.json'),result)
    return result
def terminate(p):
    if p.poll() is not None:return
    if os.name=='nt':
        subprocess.run(['taskkill','/PID',str(p.pid),'/T','/F'],capture_output=True,check=False)
    else:
        try:os.killpg(p.pid,signal.SIGTERM)
        except ProcessLookupError:pass
    try:p.wait(timeout=5)
    except subprocess.TimeoutExpired:
        if os.name=='nt':p.kill()
        else:
            try:os.killpg(p.pid,signal.SIGKILL)
            except ProcessLookupError:pass
def outcome(r):return r['status']=='EXIT' and r['returncode']==0
def tail(p,limit=16000):
    if not P(p).is_file():return ''
    with P(p).open('rb') as f:
        f.seek(max(0,P(p).stat().st_size-limit));return f.read().decode('utf-8','replace')
def validate_stage(stage,report,session,check,input_hash,output_hash):
    require(report.get('phase')=='continued' and not report.get('error'),'Route did not report a completed stage')
    require(session.get('exit')==0 and session.get('inputSha256')==input_hash,'Actual input/exit receipt mismatch')
    state=session.get('state') or {}
    require(state.get('phase')=='field' and state.get('checkpointAvailable') is True,'Session is not a saveable field state')
    require(check.get('checkpointSha256')==output_hash and check.get('roundtrip') is True,'Checkpoint verification mismatch')
    require((session.get('stableCheckpoint') or {}).get('sha256')==output_hash,'Observed stable state differs from route export')
    require(check['scene']==state.get('scene') and check['frame']==state.get('frame') and same_records(check['records'],state.get('records',[])),'Live state and exported checkpoint disagree')
    require(report['final']['point']['scene']==check['scene'] and report['final']['point']['frame']==check['frame'] and same_records(report['final']['records'],check['records']),'Route report and checkpoint disagree')
    if check['scene']!=stage['expectedScene'] or not same_records(check['records'],stage['expectedRecords']):
        return 'ROUTE_DIVERGENCE',f"Expected scene/records {stage['expectedScene']}/{stage['expectedRecords']}, got {check['scene']}/{check['records']}"
    if stage['id']==STAGES[-1]['id']:
        wins=[b['encounter'] for b in report.get('battles',[]) if b.get('outcome')==2]
        hits=[e for e in session.get('terminal',[]) if e['scene']==TERMINAL['scene'] and any(x.get('opcode')==TERMINAL['opcode'] for x in e['exits']) and any(x.get('reference')==TERMINAL['reference'] for x in e['completed'])]
        require(all(x in wins for x in TERMINAL['victories']) and len(hits)==1,'Actual ending receipt or final boss victory missing')
    return 'PASS',None
def classify_failure(r,session,report,log):
    if r['status'] in ('TIMEOUT','INTERRUPTED','LAUNCH_ERROR'):return r['status']
    if (session.get('state') or {}).get('phase')=='stopped':return 'ENGINE_STOPPED'
    txt=str(report.get('error',''))+'\n'+tail(log)
    if any(x in txt.lower() for x in ['battle budget','iteration budget','no advancing battle','battle did not settle','battle not settled','battle has not ended','not settled','battle result requires','expected victory','requires victory','natural battle lost','battle defeat']):return 'BATTLE_POLICY_OR_BUDGET'
    if any(x in txt.lower() for x in ['route budget','no route','not reachable','not found','no visible','no portal','not enough','insufficient','cannot afford','invalid manufacture','development allocation','repeat production','missing material','inventory cap']):return 'ROUTE_OR_SUPPLY'
    if any(b.get('outcome')==1 for b in report.get('battles',[])):return 'BATTLE_POLICY_OR_ROUTE'
    return 'EXECUTION_ERROR'
def load_optional(p):
    try:return read(p)
    except (OSError,ValueError,KeyError):return {}
def validate_prefix(out,state):
    accepted=state['accepted'];require(len(accepted)<=len(STAGES),'Invalid prefix')
    prev=state['startSeedSha256']
    for i,row in enumerate(accepted):
        require(row['id']==STAGES[i]['id'],'Stage order changed')
        require(row['inputSha256']==prev,'Broken checkpoint lineage')
        file=safe_child(out,row['checkpoint'])
        require(file.is_file() and sha(file)==row['sha256'],'Accepted checkpoint changed: '+row['id'])
        # Reports and check receipts are immutable accepted evidence.
        for key,hashkey in [('report','reportSha256'),('session','sessionSha256'),('check','checkSha256')]:
            require(sha(safe_child(out,row[key]))==row[hashkey],'Accepted evidence changed: '+row['id'])
        status,msg=validate_stage(STAGES[i],read(safe_child(out,row['report'])),read(safe_child(out,row['session'])),read(safe_child(out,row['check'])),prev,row['sha256'])
        require(status=='PASS',msg or row['id'])
        prev=row['sha256']
    return safe_child(out,accepted[-1]['checkpoint']) if accepted else out/'start.checkpoint'
def summary(out,state):
    counts=collections.Counter(x['status'] for x in state['gates'].values())
    lines=['# OpenTunTown practical playtest',
           f"Status: **{state['status']}**",f"Accepted route stages: {len(state['accepted'])}/{len(STAGES)}",
           f"Origin: {state.get('origin','Batch323')}",f"Gate counts: {dict(counts)}",
           '', 'Historical numeric / DOS raster parity is not a release requirement in this profile.',
           'This is a continuation from record104, not a fresh-game full playthrough.',
           '']
    if state['accepted']:
        last=state['accepted'][-1];lines.extend([f"Last accepted: {last['id']} / scene {last['scene']} / records {last['records']}",f"Checkpoint: {last['checkpoint']}",''])
    if state.get('failure'):lines.extend(['## Stop / failure',json.dumps(state['failure'],ensure_ascii=False,indent=2),''])
    lines.extend(['## Gates']+[f"- {k}: {v['status']}" for k,v in state['gates'].items()])
    lines.append('\nA route divergence or AI defeat is a triage result, not a confirmed engine defect.')
    (out/'summary.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
def feedback(out,state):
    """Only known, bounded artifacts. Never recursively archive the game or repository."""
    dest=out/'feedback.zip';tmp=out/'feedback.zip.tmp'
    chosen={}
    def add(p,name=None):
        p=P(p)
        if p.is_file() and p.stat().st_size<=35*1024*1024:
            chosen[name or p.relative_to(out).as_posix()]=p
    add(out/'summary.md');add(out/'run-state.json');add(out/'identity.json')
    for p in (out/'gates').glob('*'):
        if p.is_file() and p.suffix in ('.json','.log'):add(p)
    for p in (out/'browser').glob('*/browser.json'):add(p)
    for p in (out/'browser').glob('*/failure.png'):add(p)
    fail=state.get('failure') or {}
    # Exact pre-stage save makes a crash reproducible without original
    # commercial files; this is a generated private game save.
    prior=validate_prefix(out,state)
    add(prior,'repro/input.checkpoint')
    if state['accepted']:
        last=state['accepted'][-1]
        for k in ['report','session','check']:add(safe_child(out,last[k]),'last-accepted/'+k+'.json')
    if fail.get('attempt'):
        d=safe_child(out,fail['attempt'])
        for name in ['stdout.log','stdout.command.json','stdout.command.result.json','report.json','session.json','check.json','check.log','check.command.json','check.command.result.json','observed-stable.checkpoint','report.json.partial.checkpoint','report.json.continued.checkpoint']:
            add(d/name,'repro/'+name)
        p=d/'inputs.ndjson'
        if p.is_file():
            # Preserve whole journal under 12 MiB; otherwise retain the
            # exact tail and label that it has been truncated.
            if p.stat().st_size<=12*1024*1024:add(p,'repro/inputs.ndjson')
            else:
                with p.open('rb') as f:f.seek(-12*1024*1024,2);data=f.read().split(b'\n',1)[-1]
                (out/'input-tail.ndjson').write_bytes(data);add(out/'input-tail.ndjson','repro/inputs-tail.ndjson')
    with zipfile.ZipFile(tmp,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for n,p in chosen.items():z.write(p,n)
        z.writestr('README.txt','Private developer feedback. Includes generated checkpoint(s), local paths/logs and possibly screenshots. Review before sharing. Original game data, EXE, raw ZIP, IDA databases, node_modules and whole source tree are not included.\n')
    os.replace(tmp,dest);print('Feedback:',dest,flush=True)
def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--game-dir',required=True,type=P);ap.add_argument('--seed',type=P,default=SEED_DEFAULT)
    ap.add_argument('--out',required=True,type=P)
    ap.add_argument('--archive',type=P,help='Optional original ZIP for browser file import')
    ap.add_argument('--chromium',type=P)
    ap.add_argument('--mode',choices=['campaign','smoke'],default='campaign')
    ap.add_argument('--limit',type=int,default=0,help='Pause after N newly accepted stages; 0 = all')
    ap.add_argument('--resume',action='store_true',help='Same exact code/input/plan, keep prior immutable attempts')
    ap.add_argument('--retry-failed',action='store_true',help='Explicit same-stage retry, never silently retry a failure')
    ap.add_argument('--fork-from',type=P,help='After developer fix, new output directory; inherit verified prior accepted prefix')
    ap.add_argument('--no-browser',action='store_true',help='Explicit core-only run; cannot claim browser/release completion')
    ap.add_argument('--inline-browser',action='store_true',help='Explicit reduced-scope browser host for file-URL-blocked environments')
    ap.add_argument('--stage-timeout',type=int,default=0,help='Optional override per-stage wall time in seconds')
    a=ap.parse_args()
    require(a.limit>=0 and a.stage_timeout>=0,'Invalid budget')
    require(not (a.resume and a.fork_from),'Resume and fork are mutually exclusive')
    require(not a.retry_failed or a.resume,'--retry-failed requires --resume')
    game=a.game_dir.resolve();out=a.out.resolve();seed=a.seed.resolve()
    require(game.is_dir(),'Game directory missing')
    require(not out.is_relative_to(game) and not game.is_relative_to(out),'Output must be outside original game')
    require(not out.is_relative_to(ROOT/'src') and not out.is_relative_to(ROOT/'tools') and not out.is_relative_to(ROOT/'tests'),'Output cannot be in source/test/tools')
    exes=[p for p in game.iterdir() if p.is_file() and p.name.lower()=='tuntown.exe']
    require(len(exes)==1,'Select the actual TunTown directory containing TunTown.EXE')
    require(sha(exes[0])=='1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d','Original EXE does not match this route plan')
    require(a.archive is None or a.archive.is_file(),'Browser archive missing')
    node=command_path('node');npm=command_path('npm')
    require(node and npm,'Node.js 22+ and npm required')
    node_ver=subprocess.check_output([node,'--version'],text=True).strip()
    require(int(node_ver.lstrip('v').split('.')[0])>=22,'Node.js 22+ required')
    code=fingerprint()
    identity={'schema':1,'codeSha256':code['sha256'],'planSha256':sha(PLAN),'gameExeSha256':sha(exes[0]),
              'gameDir':str(game),'nodeVersion':node_ver,'pythonVersion':sys.version.split()[0],
              'mode':a.mode,'noBrowser':a.no_browser,'inlineBrowser':a.inline_browser,
              'archiveSha256':sha(a.archive) if a.archive else None,'chromium':str(a.chromium.resolve()) if a.chromium else None}
    if a.resume:
        require(out.is_dir() and (out/'run-state.json').is_file(),'No existing run to resume')
    else:
        require(not out.exists() or (out.is_dir() and not any(out.iterdir())),'Output must be empty for new run')
        out.mkdir(parents=True,exist_ok=True)
    lock=out/'RUNNING.lock'
    try:
        fd=os.open(lock,os.O_CREAT|os.O_EXCL|os.O_WRONLY);os.write(fd,str(os.getpid()).encode());os.close(fd)
    except FileExistsError:raise ValueError('Run is locked; check no process is running before removing RUNNING.lock')
    state=None
    try:
        if a.resume:
            state=read(out/'run-state.json')
            require(identity==read(out/'identity.json')['identity'],'Run identity changed. Use --fork-from in a NEW output directory after a developer fix.')
            require(sha(out/'start.checkpoint')==state['startSeedSha256'],'Initial save changed')
            validate_prefix(out,state)
            if state.get('failure') and not a.retry_failed:
                print('Previous failure retained; use --resume --retry-failed for an explicit unchanged retry, or --fork-from after repair.')
                summary(out,state);feedback(out,state);return 1
        else:
            state={'schema':1,'started':now(),'status':'RUNNING','accepted':[],'gates':{},'failure':None,'origin':'Batch323 record104'}
            if a.fork_from:
                old=a.fork_from.resolve();require(old!=out and not (old/'RUNNING.lock').exists(),'Source run must be stopped')
                prior=read(old/'run-state.json');require(read(old/'identity.json')['identity']['planSha256']==identity['planSha256'],'Plan changed; developer must provide a new migration plan')
                validate_prefix(old,prior);require(sha(old/'start.checkpoint')==prior['startSeedSha256'],'Source run seed changed')
                shutil.copy2(old/'start.checkpoint',out/'start.checkpoint')
                for row in prior['accepted']:
                    for key in ['checkpoint','report','session','check']:
                        src=safe_child(old,row[key]);dst=safe_child(out,row[key]);dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dst)
                state['accepted']=prior['accepted'];state['origin']='Cross-build continued prefix from '+str(old)
                state['fork']={'from':str(old),'priorCodeSha256':read(old/'identity.json')['identity']['codeSha256'],'inheritedStages':len(prior['accepted'])}
            else:
                require(seed.is_file() and sha(seed)==PLAN_DATA['seed']['sha256'],'Expected exact supplied Batch323 starting checkpoint')
                shutil.copy2(seed,out/'start.checkpoint')
            state['startSeedSha256']=sha(out/'start.checkpoint')
            write(out/'identity.json',{'identity':identity,'sourceFiles':code['files']})
            write(out/'run-state.json',state)
        def persist():
            state['updated']=now();write(out/'run-state.json',state);summary(out,state)
        def finish(status,rc,fail=None):
            state['status']=status;state['failure']=fail;persist();feedback(out,state);return rc
        state['status']='RUNNING';state['failure']=None;persist()
        gates=out/'gates';gates.mkdir(exist_ok=True)
        def gate(name,cmd,timeout,missing=None,optional=False):
            # Rebuild/test once per coordinator invocation; keep each attempt.
            i=1
            while (gates/f'{name}-{i}.log').exists() or (gates/f'{name}-{i}.blocked.json').exists():i+=1
            log=gates/f'{name}-{i}.log'
            if missing:
                row={'status':'BLOCKED','reason':missing};write(gates/f'{name}-{i}.blocked.json',row)
            else:
                r=run_process(cmd,log,timeout);row={**r,'status':'PASS' if outcome(r) else ('INTERRUPTED' if r['status']=='INTERRUPTED' else 'FAIL')}
            state['gates'][name]=row;persist();print('Gate',name,row['status'],flush=True)
            return row['status']=='PASS'
        for name,cmd,seconds in [('core-build',[npm,'run','build:core'],180),('core-tests',[npm,'run','test:core'],900),('player-build',[npm,'run','build:player','--',str(out/'player.html')],300)]:
            if not gate(name,cmd,seconds):
                return finish('PAUSED' if state['gates'][name]['status']=='INTERRUPTED' else 'BLOCKED_OR_FAILED',4 if state['gates'][name]['status']=='INTERRUPTED' else 2,{'kind':'BUILD_OR_CORE_GATE','gate':name})
        missing=[n for n in ['typescript','vite','vitest','pixi.js'] if not (ROOT/'node_modules'/n/'package.json').exists()]
        for name,cmd in [('typecheck',[npm,'run','typecheck']),('vitest',[npm,'test']),('vite-build',[npm,'run','build'])]:
            gate(name,cmd,900,missing='Missing locked dependencies: '+', '.join(missing) if missing else None)
        current=validate_prefix(out,state)
        def check_seed(label,file):
            i=1
            while (gates/f'{label}-{i}.json').exists() or (gates/f'{label}-{i}.log').exists():i+=1
            report=gates/f'{label}-{i}.json'
            ok=gate(label,[node,HERE/'check-checkpoint.mjs',game,file,report],180)
            return ok,load_optional(report)
        ok,check=check_seed('resume-seed',current)
        if not ok:return finish('BLOCKED_OR_FAILED',2,{'kind':'CHECKPOINT_OR_RESOURCE','gate':'resume-seed'})
        if not state['accepted']:require(check['scene']==PLAN_DATA['seed']['scene'] and same_records(check['records'],PLAN_DATA['seed']['records']),'Wrong initial plot')
        def browser_gate(label,file):
            name='browser-'+label
            if a.no_browser:
                state['gates'][name]={'status':'SKIPPED','reason':'explicit core-only mode'};persist();return
            if importlib.util.find_spec('playwright') is None:
                state['gates'][name]={'status':'BLOCKED','reason':'Python Playwright not installed'};persist();return
            parent=out/'browser';parent.mkdir(exist_ok=True)
            i=1
            while (parent/f'{label}-{i}').exists():i+=1
            dest=parent/f'{label}-{i}'
            cmd=[sys.executable,HERE/'browser-smoke.py',out/'player.html',game,file,dest]
            if a.archive:cmd+=['--archive',a.archive.resolve()]
            if a.chromium:cmd+=['--chromium',a.chromium.resolve()]
            if a.inline_browser:cmd+=['--inline']
            ok=gate(name,cmd,420)
            if not ok:
                info=load_optional(dest/'browser.json')
                state['gates'][name]['browserStatus']=info.get('status')
                persist()
        browser_gate('start',current)
        if a.mode=='smoke':
            bad=any(v['status']!='PASS' for v in state['gates'].values())
            return finish('SMOKE_INCOMPLETE' if bad else 'SMOKE_PASS',2 if bad else 0)
        start_count=len(state['accepted'])
        while len(state['accepted'])<len(STAGES):
            if a.limit and len(state['accepted'])-start_count>=a.limit:return finish('PAUSED',4)
            s=STAGES[len(state['accepted'])]
            stage_dir=out/'stages'/s['id'];stage_dir.mkdir(parents=True,exist_ok=True)
            n=1
            while (stage_dir/f'attempt-{n:03d}').exists():n+=1
            attempt=stage_dir/f'attempt-{n:03d}';attempt.mkdir()
            # run-stage checks empty directory, so its process log lives
            # temporarily alongside the attempt and is moved in afterward.
            print(f"[{len(state['accepted'])+1}/{len(STAGES)}] {s['id']} {' '.join(s['args'])}",flush=True)
            ih=sha(current)
            log=stage_dir/f'attempt-{n:03d}.log'
            r=run_process([node,HERE/'run-stage.mjs',s['id'],game,current,attempt],log,a.stage_timeout or s['timeout'])
            for source,target in [(log,'stdout.log'),(log.with_suffix('.command.json'),'stdout.command.json'),(log.with_suffix('.command.result.json'),'stdout.command.result.json')]:
                if source.exists():shutil.move(str(source),attempt/target)
            report=load_optional(attempt/'report.json');session=load_optional(attempt/'session.json')
            fail={'stage':s['id'],'attempt':attempt.relative_to(out).as_posix(),'inputSha256':ih,'process':r}
            if not outcome(r):
                fail['kind']=classify_failure(r,session,report,attempt/'stdout.log')
                fail['error']=report.get('error') or (session.get('state') or {}).get('reason') or tail(attempt/'stdout.log',6000)
                return finish('PAUSED' if fail['kind']=='INTERRUPTED' else 'STOPPED',4 if fail['kind']=='INTERRUPTED' else 1,fail)
            cp=attempt/'report.json.continued.checkpoint'
            if not cp.is_file():
                fail.update(kind='MISSING_OUTPUT',error='Driver exited without a stable continued checkpoint');return finish('STOPPED',1,fail)
            cr=run_process([node,HERE/'check-checkpoint.mjs',game,cp,attempt/'check.json'],attempt/'check.log',180)
            if not outcome(cr):
                fail.update(kind='CHECKPOINT_OR_RENDER',error=tail(attempt/'check.log',6000));return finish('STOPPED',1,fail)
            check=read(attempt/'check.json');oh=sha(cp)
            try:status,msg=validate_stage(s,report,session,check,ih,oh)
            except (ValueError,KeyError,TypeError) as e:status,msg='INCONSISTENT_OUTPUT',str(e)
            if status!='PASS':
                fail.update(kind=status,error=msg,actual={'scene':check.get('scene'),'records':check.get('records')})
                return finish('STOPPED',1,fail)
            row={'id':s['id'],'inputSha256':ih,'sha256':oh,'checkpoint':cp.relative_to(out).as_posix(),
                 'scene':check['scene'],'records':check['records'],'frame':check['frame'],'codeSha256':code['sha256'],
                 'warnings':session.get('warnings',[]),'battles':[{k:b.get(k) for k in ['encounter','outcome','actions','ticks']} for b in report.get('battles',[])]}
            for key,name in [('report','report.json'),('session','session.json'),('check','check.json')]:
                p=attempt/name;row[key]=p.relative_to(out).as_posix();row[key+'Sha256']=sha(p)
            state['accepted'].append(row);current=cp;persist()
            print('  PASS',row['scene'],row['records'],'frame',row['frame'],'warnings',len(row['warnings']),flush=True)
            # Test the actual standalone host at each historical milestone,
            # not on every tiny movement stage.
            next_i=len(state['accepted'])
            if next_i==len(STAGES) or STAGES[next_i]['milestone']!=s['milestone']:
                browser_gate('milestone-'+s['milestone'],current)
        validate_prefix(out,state)
        final=out/'final.checkpoint';shutil.copy2(current,final)
        state['terminalVerified']=True
        bad=any(v['status']!='PASS' for v in state['gates'].values())
        return finish('CAMPAIGN_COMPLETE_RELEASE_GATES_OPEN' if bad or a.inline_browser else 'CAMPAIGN_COMPLETE',2 if bad or a.inline_browser else 0)
    except KeyboardInterrupt:
        if state:
            state['status']='PAUSED';state['failure']={'kind':'INTERRUPTED'};write(out/'run-state.json',state);summary(out,state);feedback(out,state)
        return 4
    except Exception:
        error=traceback.format_exc();print(error,file=sys.stderr)
        if state:
            state['status']='STOPPED';state['failure']={'kind':'COORDINATOR_ERROR','error':error}
            write(out/'run-state.json',state);summary(out,state)
            try:feedback(out,state)
            except Exception:print('Feedback packaging failed; keep output directory',file=sys.stderr)
        return 2
    finally:lock.unlink(missing_ok=True)
if __name__=='__main__':
    try:sys.exit(main())
    except (ValueError,OSError,KeyError,subprocess.SubprocessError) as e:
        print('Preflight blocked:',e,file=sys.stderr);sys.exit(2)
