"""Native ORC16 victory from an isolated original-data seed, no visual/audio injection.
Args: html CHS.zip seed.json core-report.json core.checkpoint report.json."""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,fixture,core_report,core_checkpoint,out=map(Path,sys.argv[1:7])
q=json.loads(fixture.read_text());wanted=json.loads(core_report.read_text())['rows'][0]
expected_build=next((v.split("=",1)[1] for v in sys.argv[7:] if v.startswith("--build=")),"298")
sha=lambda b:hashlib.sha256(b).hexdigest()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 try:
  page=b.new_page(viewport={'width':1100,'height':900},accept_downloads=True);errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
  def route(r):requests.append(r.request.url);r.abort()
  page.route('http://**/*',route);page.route('https://**/*',route)
  page.set_content(html.read_text(),wait_until='load');expect(page.locator('#build-version')).to_have_attribute('data-build',expected_build)
  page.evaluate('''()=>{const C=System.import('core/scene/OriginalGame').OriginalGameSession,d=Object.getOwnPropertyDescriptor(C.prototype,'event');Object.defineProperty(C.prototype,'event',{...d,get(){globalThis.__host298=this;return d.get.call(this)}})}''')
  page.locator('#zip').set_input_files(str(archive.resolve()));expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
  canvas=lambda:sha(bytes(page.locator('#screen').evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")))
  title=canvas();assert title=='164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362'
  page.evaluate("""()=>{const A=System.import('player/OriginalAudioPlayer').OriginalAudioPlayer,send=A.prototype.dispatch;
    A.prototype.dispatch=function(cues){const p=document.querySelector('#player'),t=globalThis.__returnTest;
      const frame=p.dataset.restorePlayback==='committed'?Number(p.dataset.returnFrame):null;
      const phase=frame===null?null:p.dataset.returnPhase;
      if(t&&frame!==null)t.frames.push({frame,phase,cues:structuredClone(cues)});
      send.call(this,cues);
      if(t&&frame===2&&!t.didPause){t.didPause=true;document.querySelector('#pause').click();}
    };}""")
  page.evaluate("()=>{for(const [id,value] of [['field-depth','enhanced'],['material-markers','subtle']]){const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('change'))}}")
  def setup(skip):
   page.evaluate('()=>{globalThis.__returnTest=undefined}')
   page.evaluate("()=>{document.querySelector('#rooms').value='300';document.querySelector('#diagnostic').click()}")
   evidence=page.evaluate('''q=>{
    const s=globalThis.__host298,r=s.resources,W=System.import('core/scene/SceneWorld').SceneWorld,
    S=System.import('core/script/ScriptVM'),M=System.import('core/scene/ChnaWorldSession').ChnaWorldSession;
    const world=W.fromEdits(r.catalog,q.edits);for(const m of q.music)world.setFirstMusicWord(m.header,m.value);
    const state={...q.state,world};const e=world.entry(q.scene),initial={...S.createScriptState(1000),flags:state.globals.flags.slice(),variables:state.globals.variables.slice(),audio:{current:[...e.musicIds,...e.musicParameters]}};
    s.state=state;s.script=initial;s.done=[];s.frames=0;s.recent=[];s.cursor=undefined;s.phaseValue='script';
    s.chna=new M(r.runtime,state,r.chapters,initial,{player:q.player,camera:q.camera,sweepPhase:0,packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0,paletteEffects:true,party:q.party,presentation:q.presentation});
    s.chnaAudioCursor=0;s.chna.run();for(let i=0;i<128&&['wait','dialogue','choice'].includes(s.event?.kind);i++)s.advance(s.event.kind==='choice'?0:undefined);
    if(s.event?.kind!=='battle'||s.event.encounterId!==q.encounter)throw Error('ORC request '+JSON.stringify(s.event)+' '+s.reason);
    const battle=s.beginBattle();battle.enableNativeFrames(true);let steps=0;
    while(!battle.snapshot.outcome&&steps++<500){const progressed=battle.advance(10000);let k=0;while((battle.battlePresentationEvent||battle.battleCallbackPending)&&k++<3000)s.advance();if(k>=3000)throw Error('native wait limit');const z=battle.snapshot;if(z.blocked)throw Error(z.blocked.reason);if(z.outcome)break;
     if(z.ready.party)battle.scriptedAttack(z.enemies.filter(a=>a.active&&a.hp>0).sort((a,b)=>a.hp-b.hp)[0].key);
     else if(z.ready.enemy){const x=battle.scriptedEnemy(true,true);if(x.kind!=='action')throw Error(JSON.stringify(x));}else if(progressed||k)continue;else throw Error('No ready actor '+JSON.stringify({phase:s.phase,event:s.event,ready:z.ready}));battle.complete();}
    if(battle.snapshot.outcome!==2)throw Error('No diagnostic victory');
    // No Object.defineProperty of visual frames, no injected sound requests.
    document.querySelector('#game-ui').dispatchEvent(new Event('change'));
    return {actions:battle.snapshot.actions,ticks:battle.snapshot.ticks,rng:battle.snapshot.rngCursor,tutorialCompleted:battle.battleTutorialStatus.completed};}''',q)
   assert {k:evidence[k] for k in ('actions','ticks','rng')}=={'actions':wanted['actions'],'ticks':wanted['ticks'],'rng':wanted['battleRng']},evidence
   print('native battle',evidence,flush=True)
   page.get_by_role('button',name='执行原战果续演',exact=True).click()
   full=page.get_by_role('button',name='确认并播放完整战后演出',exact=True);expect(full).to_be_visible(timeout=30000)
   before=page.evaluate('''()=>{const s=globalThis.__host298,p=s.victoryReturnPreview.preview;return {wait:s.event.resultMapRestored,money:s.committedScript.money,draft:s.displayScript.money,frames:p.frames.length,actorCounts:p.frames.map(f=>f.actors.length),effects:p.compound.effects.audioRequests,completed:s.completedScripts.length}}''')
   assert before['wait'] and before['money']==1000 and before['draft']==wanted['money'] and before['completed']==0 and before['frames']==83 and min(before['actorCounts'])==wanted['minReturnVisualActors'] and before['effects']==wanted['returnAudio'],before
   page.evaluate('()=>{globalThis.__returnTest={frames:[],didPause:false}}');full.click()
   expect(page.locator('#player')).to_have_attribute('data-restore-playback','committed');page.wait_for_function('globalThis.__returnTest.didPause===true',timeout=20000)
   expect(page.locator('#player')).to_have_attribute('data-return-frame','2');expect(page.locator('#pause')).to_have_text('继续游戏')
   paused=canvas();assert paused==wanted['playbackHashes'][2],(paused,wanted['playbackHashes'][2])
   assert page.locator('#save-progress').is_disabled() and page.locator('#load-progress-file').is_disabled()
   page.locator('#text-size').click();page.wait_for_timeout(220);assert canvas()==paused and len(page.evaluate('globalThis.__returnTest.frames'))==3
   if skip:page.get_by_role('button',name='跳过完整战后演出',exact=True).click()
   else:page.locator('#pause').click()
   expect(page.locator('#player')).to_have_attribute('data-phase','field',timeout=45000)
   trace=page.evaluate('globalThis.__returnTest.frames');assert [(x['frame'],x['phase']) for x in trace]==[(i,'return' if i<83 else 'restore') for i in range(3 if skip else 103)],trace
   data=page.evaluate('''()=>{const s=globalThis.__host298;return {status:s.postRestoreUpdateResult,money:s.committedScript.money,rng:s.committedWorld.randomCursor,sweeps:s.events.filter(e=>e.kind==='post-restore-map-sweep').length,completed:s.completedScripts.length,checkpoint:s.exportCheckpoint()}}''')
   assert data['status']['returnCandidate']=='applied' and data['rng']==wanted['rng'] and data['money']==wanted['money'] and data['sweeps']==20 and data['completed']==1,data
   text=data.pop('checkpoint');expected=json.loads(core_checkpoint.read_text());actual=json.loads(text)
   style=actual['payload']['state']['chnaPresentation'].get('screenTextStyle')
   if 'screenTextStyle' not in expected['payload']['state']['chnaPresentation'] and style is not None:
    assert style==page.evaluate('globalThis.__host298.resources.initialScreenTextStyle');actual['payload']['state']['chnaPresentation'].pop('screenTextStyle')
   # Actual host owns the original 30153/0205 tutorial, whereas the
   # headless comparison intentionally omitted presentationStyle. Verify
   # completion and the exact expected publication of flag 56 on both banks.
   for bank in (expected['payload']['script'],expected['payload']['state']['globals']):
    if evidence['tutorialCompleted'] and 56 not in bank['flags']:bank['flags']=sorted(bank['flags']+[56])
   expected.pop('checksum');actual.pop('checksum')
   if actual!=expected:
    def diff(a,b,path=''):
     if type(a)==type(b)==dict:
      for k in sorted(a.keys()|b.keys()):
       if k not in a or k not in b:yield (path+'/'+k,a.get(k),b.get(k))
       else:yield from diff(a[k],b[k],path+'/'+k)
     elif type(a)==type(b)==list and len(a)==len(b):
      for i,(x,y) in enumerate(zip(a,b)):yield from diff(x,y,path+'/'+str(i))
     elif a!=b:yield (path,a,b)
    differences=list(diff(actual,expected));print('CHECKPOINT_DIFF',json.dumps(differences,ensure_ascii=False)[:12000],flush=True)
    raise AssertionError('Native host checkpoint mismatch')
   with page.expect_download(timeout=30000) as d:page.locator('#save-progress').evaluate('e=>e.click()')
   assert Path(d.value.path()).read_text().rstrip('\n')==text
   page.locator('#checkpoint-file').set_input_files(d.value.path());expect(page.locator('#checkpoint-status')).to_contain_text('已读取进度',timeout=30000)
   assert page.evaluate('globalThis.__host298.exportCheckpoint()')==text
   data.update(tutorialCompleted=evidence['tutorialCompleted'],expectedTutorialFlag=56 if evidence['tutorialCompleted'] else None,checkpoint=sha(text.encode()),allOtherCheckpointFieldsEqual=True,downloadEqual=True,reloadEqual=True,pausedHash=paused,trace=trace,originalReturnAudio=before['effects'],minVisualActors=min(before['actorCounts']))
   return data
  success=setup(False);print('FULL PASS',flush=True);skipped=setup(True);print('SKIP PASS',flush=True)
  assert success['checkpoint']==skipped['checkpoint'] and not errors and not requests,(errors,requests)
  out.write_text(json.dumps({'scope':'Actual standalone UI with isolated original ORC16 entry, actual MAPW activation seed, real native GF battle and original visual bank, no injected sound or visual frames. Not natural campaign arrival or DOS differential.', 'build':int(expected_build),'titleHash':title,'success':success,'skipped':skipped,'pageErrors':errors,'networkRequests':requests,'playerSha256':sha(html.read_bytes())},ensure_ascii=False,indent=2)+'\n')
 finally:b.close()
