"""Actual 296 standalone UI with an isolated real ORC16 diagnostic victory.
The test supplies a camera/palette-only battle view (no native combat rows)
and injects real GF1057 requests at the return callback boundary. It does
not claim natural full native combat visuals or physical audio timing.
Args: html CHS.zip fixture host.json host.checkpoint report.json
"""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,fixture,core_report,core_success,out=map(Path,sys.argv[1:7])
q=json.loads(fixture.read_text());base=json.loads(core_report.read_text());wanted=base['rows'][0]
expected_build=next((v.split("=",1)[1] for v in sys.argv[7:] if v.startswith("--build=")),"296")
sha=lambda b:hashlib.sha256(b).hexdigest()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 try:
  page=b.new_page(viewport={'width':1100,'height':900},accept_downloads=True);errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
  def route(r):requests.append(r.request.url);r.abort()
  page.route('http://**/*',route);page.route('https://**/*',route)
  page.set_content(html.read_text(),wait_until='load');expect(page.locator('#build-version')).to_have_attribute('data-build',expected_build)
  page.evaluate('''()=>{const C=System.import('core/scene/OriginalGame').OriginalGameSession,d=Object.getOwnPropertyDescriptor(C.prototype,'event');Object.defineProperty(C.prototype,'event',{...d,get(){globalThis.__host296=this;return d.get.call(this)}})}''')
  page.locator('#zip').set_input_files(str(archive.resolve()));expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
  canvas=lambda:sha(bytes(page.locator('#screen').evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")))
  title=canvas();assert title=='164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362',title
  page.evaluate("""()=>{const A=System.import('player/OriginalAudioPlayer').OriginalAudioPlayer,send=A.prototype.dispatch;
    A.prototype.dispatch=function(cues){const p=document.querySelector('#player'),t=globalThis.__returnTest;
      const frame=p.dataset.restorePlayback==='committed'?Number(p.dataset.returnFrame):null;
      const phase=frame===null?null:p.dataset.returnPhase;
      const selected=cues.filter(c=>['sample-play','sample-release'].includes(c.kind)&&[140,138].includes(c.id));
      if(t&&frame!==null)t.frames.push({frame,phase});
      send.call(this,cues);
      if(t&&selected.length){const snap=this.snapshot();t.cues.push({frame,phase,cues:selected,trace:snap.sampleTrace.filter(e=>[140,138].includes(e.id)),audioState:snap.state});}
      if(t&&frame===2&&!t.didPause){t.didPause=true;document.querySelector('#pause').click();}
    };}""")
  page.evaluate("()=>{for(const [id,value] of [['field-depth','enhanced'],['material-markers','subtle']]){const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('change'))}}")
  def setup(skip):
   page.evaluate('()=>{globalThis.__returnTest=undefined}')
   page.evaluate("()=>{document.querySelector('#rooms').value='300';document.querySelector('#diagnostic').click()}")
   evidence=page.evaluate('''({q,gf})=>{
    const s=globalThis.__host296,r=s.resources,W=System.import('core/scene/SceneWorld').SceneWorld,
    S=System.import('core/script/ScriptVM'),M=System.import('core/scene/ChnaWorldSession').ChnaWorldSession;
    const world=W.fromEdits(r.catalog,q.edits);for(const m of q.music)world.setFirstMusicWord(m.header,m.value);
    const state={...q.state,world};const e=world.entry(q.scene),initial={...S.createScriptState(1000),flags:state.globals.flags.slice(),variables:state.globals.variables.slice(),audio:{current:[...e.musicIds,...e.musicParameters]}};
    s.state=state;s.script=initial;s.done=[];s.frames=0;s.recent=[];s.cursor=undefined;s.phaseValue='script';
    s.chna=new M(r.runtime,state,r.chapters,initial,{player:q.player,camera:q.camera,sweepPhase:0,packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0,paletteEffects:true,party:q.party,presentation:q.presentation});
    s.chnaAudioCursor=0;s.chna.run();for(let i=0;i<128&&['wait','dialogue','choice'].includes(s.event?.kind);i++)s.advance(s.event.kind==='choice'?0:undefined);
    if(s.event?.kind!=='battle'||s.event.encounterId!==16)throw Error('ORC16 request '+JSON.stringify(s.event)+' '+s.reason);
    const battle=s.beginBattle();let steps=0;
    while(!battle.snapshot.outcome&&steps++<500){battle.advance(10000);const z=battle.snapshot;if(z.outcome)break;
     if(z.ready.party)battle.attack(z.enemies.filter(a=>a.active&&a.hp>0).sort((a,b)=>a.hp-b.hp)[0].key);
     else if(z.ready.enemy){const x=battle.enemy();if(x.kind!=='action')throw Error(JSON.stringify(x));}else throw Error('No ready actor');battle.complete();}
    if(battle.snapshot.outcome!==2)throw Error('No diagnostic victory');
    // Same diagnostic visual seed as the Node oracle. Real return rows
    // are generated by the shipped ChnaBattleSession implementation.
    Object.defineProperty(battle,'battleVisualFrame',{value:{actors:[],camera:{...q.camera},palette:s.displayWorld.chnaPalette,fills:[],sounds:[]},configurable:true});
    const rt=r.runtime,original=rt.projectBattleReturnCallbacks.bind(rt);
    rt.projectBattleReturnCallbacks=(...args)=>{rt.projectBattleReturnCallbacks=original;const f=original(...args);if(f.effects.audioRequests.length)throw Error('Unexpected natural return audio');f.effects.audioRequests=structuredClone(gf);return f;};
    document.querySelector('#game-ui').dispatchEvent(new Event('change'));
    return {actions:battle.snapshot.actions,rng:battle.snapshot.rngCursor};}''',{'q':q,'gf':base['gfEvents']})
   assert evidence=={'actions':27,'rng':5624},evidence
   page.get_by_role('button',name='执行原战果续演',exact=True).click()
   full=page.get_by_role('button',name='确认并播放完整战后演出',exact=True)
   expect(full).to_be_visible(timeout=30000)
   before=page.evaluate('''()=>{const s=globalThis.__host296;return {wait:s.event.resultMapRestored,money:s.committedScript.money,draft:s.displayScript.money,events:s.chna.events.length,completed:s.completedScripts.length}}''')
   assert before['wait'] and before['money']==1000 and before['draft']==1010 and before['completed']==0,before
   page.get_by_role('button',name='播放返位预览',exact=True).click()
   page.get_by_role('button',name='结束返位预览',exact=True).click()
   assert page.evaluate('''()=>{const s=globalThis.__host296;return {wait:s.event.resultMapRestored,money:s.committedScript.money,draft:s.displayScript.money,events:s.chna.events.length,completed:s.completedScripts.length}}''')==before
   page.evaluate('()=>{globalThis.__returnTest={frames:[],cues:[],didPause:false}}')
   full.click()
   expect(page.locator('#player')).to_have_attribute('data-restore-playback','committed')
   page.wait_for_function('globalThis.__returnTest.didPause===true',timeout=20000)
   expect(page.locator('#player')).to_have_attribute('data-return-frame','2')
   expect(page.locator('#player')).to_have_attribute('data-return-phase','return')
   expect(page.locator('#pause')).to_have_text('继续游戏')
   paused=canvas();assert paused==wanted['playbackEvidence']['hashes'][2],(paused,wanted['playbackEvidence']['hashes'][2])
   state=page.evaluate("()=>{const s=globalThis.__host296;return {wait:s.event.resultMapRestored,completed:s.completedScripts.length,camera:s.displayWorld.chnaCamera.frame,money:s.committedScript.money,rng:s.displayWorld.randomCursor}}")
   assert state=={'wait':True,'completed':0,'camera':20,'money':1000,'rng':5640},state
   assert page.locator('#save-progress').is_disabled() and page.locator('#load-progress-file').is_disabled()
   page.locator('#text-size').click();page.wait_for_timeout(220)
   assert canvas()==paused and page.evaluate('globalThis.__returnTest.frames')==[{'frame':i,'phase':'return'} for i in range(3)]
   if skip:page.get_by_role('button',name='跳过完整战后演出',exact=True).click()
   else:page.locator('#pause').click()
   expect(page.locator('#player')).to_have_attribute('data-phase','field',timeout=45000)
   trace=page.evaluate('globalThis.__returnTest');observed=[(e['frame'],e['phase'],c['kind'],c['id']) for e in trace['cues'] for c in e['cues']]
   if skip:
    assert observed==[(2,'return','sample-play',140),(None,None,'sample-release',140)],observed
    assert trace['frames']==[{'frame':i,'phase':'return'} for i in range(3)]
   else:
    assert observed==[(2,'return','sample-play',140),(7,'return','sample-play',138),(7,'return','sample-release',140)],observed
    assert trace['frames']==[{'frame':i,'phase':'return' if i<83 else 'restore'} for i in range(103)],trace['frames']
   data=page.evaluate('''()=>{const s=globalThis.__host296;return {status:s.postRestoreUpdateResult,camera:s.committedWorld.chnaCamera.frame,money:s.committedScript.money,rng:s.committedWorld.randomCursor,sweeps:s.events.filter(e=>e.kind==='post-restore-map-sweep').length,completed:s.completedScripts.length,checkpoint:s.exportCheckpoint()}}''')
   assert data['status']['returnCandidate']=='applied' and data['rng']==5640 and data['money']==1010 and data['camera']==20 and data['sweeps']==20 and data['completed']==1,data
   text=data.pop('checkpoint');expected=json.loads(core_success.read_text());actual=json.loads(text)
   # Host beginBattle may set the original screen text style omitted by the
   # numeric core seed; only this known field and checksum may differ.
   style=actual['payload']['state']['chnaPresentation'].get('screenTextStyle')
   if 'screenTextStyle' not in expected['payload']['state']['chnaPresentation'] and style is not None:
    assert style==page.evaluate('globalThis.__host296.resources.initialScreenTextStyle');actual['payload']['state']['chnaPresentation'].pop('screenTextStyle')
   expected.pop('checksum');actual.pop('checksum');assert actual==expected
   with page.expect_download(timeout=30000) as d:page.locator('#save-progress').evaluate('e=>e.click()')
   assert Path(d.value.path()).read_text().rstrip('\n')==text
   page.locator('#checkpoint-file').set_input_files(d.value.path());expect(page.locator('#checkpoint-status')).to_contain_text('已读取进度',timeout=30000)
   assert page.evaluate('globalThis.__host296.exportCheckpoint()')==text
   data.update(checkpoint=sha(text.encode()),allOtherCheckpointFieldsEqual=True,downloadEqual=True,reloadEqual=True,previewReadOnly=True,pausedHash=paused,trace=trace)
   return data
  success=setup(False);print('FULL PASS',flush=True);skipped=setup(True);print('SKIP PASS',flush=True)
  assert success['checkpoint']==skipped['checkpoint'] and not errors and not requests,(errors,requests)
  out.write_text(json.dumps({'scope':'Actual standalone UI, original ORC16 numeric diagnostic with camera/palette-only combat visual base; GF1057 requests injected at return callback boundary. Not natural complete combat visuals or DOS timing.', 'build':int(expected_build),'titleHash':title,'success':success,'skipped':skipped,'pageErrors':errors,'networkRequests':requests,'playerSha256':sha(html.read_bytes())},ensure_ascii=False,indent=2)+'\n')
 finally:b.close()
