"""Real standalone HTML, genuine CHS resources, isolated ORC16 battle seed.
No stub advance, no replacement of game event or render getters.
This is a diagnostic battle, not a natural campaign playthrough or audible DOS timing test.
"""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,fixture,core_report,core_success,core_fallback,out=map(Path,sys.argv[1:8])
q=json.loads(fixture.read_text());base=json.loads(core_report.read_text())
sha=lambda b:hashlib.sha256(b).hexdigest()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 try:
  page=b.new_page(viewport={'width':1100,'height':900},accept_downloads=True);errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
  def route(r):requests.append(r.request.url);r.abort()
  page.route('http://**/*',route);page.route('https://**/*',route)
  page.set_content(html.read_text(),wait_until='load');expect(page.locator('#build-version')).to_have_attribute('data-build','289')
  page.evaluate('''()=>{const C=System.import('core/scene/OriginalGame').OriginalGameSession,d=Object.getOwnPropertyDescriptor(C.prototype,'event');Object.defineProperty(C.prototype,'event',{...d,get(){globalThis.__host289=this;return d.get.call(this)}})}''')
  page.locator('#zip').set_input_files(str(archive.resolve()));expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
  canvas=lambda:sha(bytes(page.locator('#screen').evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")))
  title=canvas();assert title=='164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362',title
  page.evaluate("""()=>{const A=System.import('player/OriginalAudioPlayer').OriginalAudioPlayer,send=A.prototype.dispatch;
    A.prototype.dispatch=function(cues){const p=document.querySelector('#player'),t=globalThis.__restoreTest;
      const tick=p.dataset.restorePlayback==='committed'?Number(p.dataset.returnFrame)+1:null;
      const selected=cues.filter(c=>['sample-play','sample-release'].includes(c.kind)&&[140,138].includes(c.id));
      if(t&&tick!==null)t.frames.push(tick);
      send.call(this,cues);
      if(t&&selected.length){const snap=this.snapshot();t.cues.push({tick,cues:selected,trace:snap.sampleTrace.filter(e=>[140,138].includes(e.id)),audioState:snap.state});}
      if(t&&tick===2&&!t.didPause){t.didPause=true;document.querySelector('#pause').click();}
    };}""")
  page.evaluate("()=>{for(const [id,value] of [['field-depth','legacy'],['material-markers','native']]){const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('change'))}}")
  def setup(mode):
   fault=mode=='fault'
   page.evaluate('()=>{globalThis.__restoreTest=undefined}')
   page.evaluate("()=>{document.querySelector('#rooms').value='300';document.querySelector('#diagnostic').click()}")
   # Start from the same original isolated scene/contact seed as the Node oracle.
   # All actual script/restore/ack methods remain those of the shipped HTML.
   evidence=page.evaluate('''q=>{
    const s=globalThis.__host289,r=s.resources,W=System.import('core/scene/SceneWorld').SceneWorld,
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
    document.querySelector('#game-ui').dispatchEvent(new Event('change'));
    return {actions:battle.snapshot.actions,rng:battle.snapshot.rngCursor};}''',q)
   assert evidence=={'actions':27,'rng':5624},evidence
   # Real UI direct route, using the current manual diagnostic mode. The normal
   # player's corresponding button uses exactly the same resumeResultBattle.
   page.get_by_role('button',name='执行原战果续演',exact=True).click()
   expect(page.get_by_role('button',name='继续',exact=True)).to_be_visible(timeout=30000)
   assert page.evaluate('globalThis.__host289.event.resultMapRestored')
   before=page.evaluate('''()=>{const s=globalThis.__host289;return {money:s.committedScript.money,draft:s.displayScript.money,camera:s.displayWorld.chnaCamera.frame,events:s.chna.events.length,completed:s.completedScripts.length}}''')
   assert before['money']==1000 and before['draft']==1010 and before['camera']==0 and before['completed']==0,before
   assert page.locator('#save-progress').is_disabled()
   # The actual preview must remain read-only; the fixture has active actors.
   page.get_by_role('button',name='播放战后地图更新预览',exact=True).click()
   skip=page.get_by_role('button',name='结束地图更新预览',exact=True);expect(skip).to_be_visible();skip.click()
   assert page.evaluate('''()=>{const s=globalThis.__host289;return {money:s.committedScript.money,draft:s.displayScript.money,camera:s.displayWorld.chnaCamera.frame,events:s.chna.events.length,completed:s.completedScripts.length}}''')==before
   # Inject only the three actual GF1057 events at the diagnostic callback boundary.
   page.evaluate("""({gf,fault})=>{const s=globalThis.__host289,r=s.resources.runtime,p=r.projectPostRestoreUpdates.bind(r);
     const slot=s.displayWorld.actors.findIndex((a,i)=>i>=5&&a.prepared);
     if(slot<0)throw Error('No active original actor');
     r.projectPostRestoreUpdates=function(st){r.projectPostRestoreUpdates=p;const f=p(st);
       for(const {tick,sound} of gf)f[tick-1].summary.events.push({kind:'sound',slot,sound});
       if(fault)f[19].summary.events.push({kind:'presentation-request',opcode:0x48,words:[],service:'sample-play'});return f;};
     globalThis.__restoreTest={frames:[],cues:[],didPause:false};}""",{'gf':base['gfEvents'],'fault':fault})
   page.get_by_role('button',name='确认并播放战后更新',exact=True).click()
   if not fault:
    expect(page.locator('#player')).to_have_attribute('data-restore-playback','committed')
    page.wait_for_function('globalThis.__restoreTest.didPause===true',timeout=20000)
    expect(page.locator('#player')).to_have_attribute('data-return-frame','1')
    expect(page.locator('#pause')).to_have_text('继续游戏')
    assert canvas()==base['rows'][0]['playbackEvidence']['hashes'][1]
    state=page.evaluate("()=>{const s=globalThis.__host289;return {wait:s.event.resultMapRestored,completed:s.completedScripts.length,camera:s.displayWorld.chnaCamera.frame,money:s.committedScript.money}}")
    assert state=={'wait':True,'completed':0,'camera':20,'money':1000},state
    assert page.locator('#save-progress').is_disabled() and page.locator('#load-progress-file').is_disabled()
    # Deliberately redraw during pause, and wait beyond several clock ticks.
    page.locator('#text-size').click();page.wait_for_timeout(250)
    expect(page.locator('#player')).to_have_attribute('data-return-frame','1')
    assert page.evaluate('globalThis.__restoreTest.frames')==[1,2]
    if mode=='skip':
     page.get_by_role('button',name='跳过战后更新演出',exact=True).click()
    else:page.locator('#pause').click()
   trace=page.evaluate('globalThis.__restoreTest') if fault or mode=='skip' else None
   expect(page.locator('#player')).to_have_attribute('data-phase','field')
   data=page.evaluate('''()=>{const s=globalThis.__host289;return {status:s.postRestoreUpdateResult,camera:s.committedWorld.chnaCamera.frame,money:s.committedScript.money,rng:s.committedWorld.randomCursor,sweeps:s.events.filter(e=>e.kind==='post-restore-map-sweep').length,completed:s.completedScripts.length,checkpoint:s.exportCheckpoint()}}''')
   trace=page.evaluate('globalThis.__restoreTest')
   observed=[(e['tick'],c['kind'],c['id']) for e in trace['cues'] for c in e['cues']]
   if fault:assert observed==[] and trace['frames']==[],trace
   elif mode=='skip':
    assert observed==[(2,'sample-play',140),(None,'sample-release',140)],observed
    assert trace['frames']==[1,2],trace['frames']
   else:
    assert observed==[(2,'sample-play',140),(7,'sample-play',138),(7,'sample-release',140)],observed
    assert trace['frames']==list(range(1,21)),trace['frames']
   wanted=base['rows'][1 if fault else 0]
   assert data['status']['kind']==wanted['status'],data['status']
   for k in ['camera','money','rng','sweeps']:assert data[k]==wanted[k],(k,data[k],wanted[k])
   assert data['completed']==1
   if fault:expect(page.locator('#status')).to_contain_text('战后20次更新未提交');expect(page.locator('#notice')).to_be_visible();expect(page.locator('#notice')).to_contain_text('战后20次更新未提交')
   else:expect(page.locator('#status')).to_contain_text('战后20次地图更新已提交')
   text=data.pop('checkpoint');digest=sha(text.encode());
   if os.environ.get('OTT_BROWSER_CHECKPOINT_PREFIX'):Path(os.environ['OTT_BROWSER_CHECKPOINT_PREFIX']+('-fallback' if fault else '-success')+'.json').write_text(text)
   # The actual host beginBattle supplies the original screen-text style;
   # the historical diagnostic ChnaBattleSession seed omitted that field.
   # Compare all other serialized data, not a hand-selected actor subset.
   expected=json.loads((core_fallback if fault else core_success).read_text())
   actual=json.loads(text)
   assert sha((core_fallback if fault else core_success).read_bytes())==wanted['checkpoint']
   style=actual['payload']['state']['chnaPresentation'].pop('screenTextStyle')
   assert style==page.evaluate('globalThis.__host289.resources.initialScreenTextStyle')
   expected.pop('checksum');actual.pop('checksum');assert actual==expected
   data['originalScreenTextStyle']=style;data['allOtherCheckpointFieldsEqual']=True
   with page.expect_download(timeout=30000) as d:page.locator('#save-progress').evaluate('e=>e.click()')
   assert Path(d.value.path()).read_text().rstrip('\n')==text
   page.locator('#checkpoint-file').set_input_files(d.value.path());expect(page.locator('#checkpoint-status')).to_contain_text('已读取进度',timeout=30000)
   assert page.evaluate('globalThis.__host289.exportCheckpoint()')==text
   data['checkpoint']=digest;data['previewReadOnly']=True;data['downloadEqual']=True;data['reloadEqual']=True;data['trace']=trace
   return data
  success=setup('full');print('FULL PASS',flush=True);skipped=setup('skip');print('SKIP PASS',flush=True);fallback=setup('fault');print('FALLBACK PASS',flush=True)
  assert not errors and not requests,(errors,requests)
  out.write_text(json.dumps({'scope':'Actual Batch289 committed playback browser UI from isolated original ORC16 seed, three original GF requests injected into diagnostic callbacks; actual audio dispatch trace, not acoustic output or natural campaign.','build':289,'titleHash':title,'success':success,'skipped':skipped,'fallback':fallback,'pageErrors':errors,'networkRequests':requests,'playerSha256':sha(html.read_bytes())},indent=2)+'\n')
  print(out.read_text())
 finally:b.close()
