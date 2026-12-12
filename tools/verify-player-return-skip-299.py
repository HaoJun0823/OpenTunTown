"""Actual browser acceptance for 299 intentional post-victory skip.
Use original numeric ORC16 with controlled GF1057 requests, and the same
optional camera/palette diagnostic base as 296. No natural audio claim.
--baseline-298 reproduces the former missing-visual audio leak.
Args: html CHS.zip fixture host.json host.checkpoint report.json [--baseline-298]
"""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,fixture,core_report,core_success,out=map(Path,sys.argv[1:7])
q=json.loads(fixture.read_text());base=json.loads(core_report.read_text());wanted=base['rows'][0]
legacy='--baseline-298' in sys.argv;build=int(next((v.split('=',1)[1] for v in sys.argv[7:] if v.startswith('--build=')), '298' if legacy else '299'))
sha=lambda b:hashlib.sha256(b).hexdigest()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 try:
  page=b.new_page(viewport={'width':1100,'height':900},accept_downloads=True);errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
  def route(r):requests.append(r.request.url);r.abort()
  page.route('http://**/*',route);page.route('https://**/*',route)
  page.set_content(html.read_text(),wait_until='load');expect(page.locator('#build-version')).to_have_attribute('data-build',str(build))
  page.evaluate('''()=>{const C=System.import('core/scene/OriginalGame').OriginalGameSession,d=Object.getOwnPropertyDescriptor(C.prototype,'event');Object.defineProperty(C.prototype,'event',{...d,get(){globalThis.__host299=this;return d.get.call(this)}})}''')
  page.locator('#zip').set_input_files(str(archive.resolve()));expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
  canvas=lambda:sha(bytes(page.locator('#screen').evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")))
  title=canvas();assert title=='164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362',title
  page.evaluate("""()=>{const A=System.import('player/OriginalAudioPlayer').OriginalAudioPlayer,send=A.prototype.dispatch;
    A.prototype.dispatch=function(cues){const p=document.querySelector('#player'),t=globalThis.__returnTest;globalThis.__testDevice=this;
      const frame=p.dataset.restorePlayback==='committed'?Number(p.dataset.returnFrame):null;
      const phase=frame===null?null:p.dataset.returnPhase;
      const selected=cues.filter(c=>['sample-play','sample-release'].includes(c.kind)&&[140,138].includes(c.id));
      if(t&&frame!==null)t.frames.push({frame,phase});
      send.call(this,cues);
      if(t&&selected.length){const snap=this.snapshot();t.cues.push({frame,phase,cues:selected,trace:snap.sampleTrace.filter(e=>[140,138].includes(e.id)),audioState:snap.state});}
    };}""")
  page.evaluate("()=>{for(const [id,value] of [['field-depth','enhanced'],['material-markers','subtle']]){const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('change'))}}")
  def setup(mode,visual):
   page.emulate_media(reduced_motion='reduce' if mode=='reduced' else 'no-preference')
   if page.locator('#speed').text_content().endswith('开')!=(mode=='fast'):page.locator('#speed').click()
   page.evaluate('()=>{globalThis.__returnTest=undefined}')
   page.evaluate("()=>{document.querySelector('#rooms').value='300';document.querySelector('#diagnostic').click()}")
   evidence=page.evaluate('''({q,gf,visual})=>{
    const s=globalThis.__host299,r=s.resources,W=System.import('core/scene/SceneWorld').SceneWorld,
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
    if(visual)Object.defineProperty(battle,'battleVisualFrame',{value:{actors:[],camera:{...q.camera},palette:s.displayWorld.chnaPalette,fills:[],sounds:[]},configurable:true});
    const rt=r.runtime,original=rt.projectBattleReturnCallbacks.bind(rt);
    rt.projectBattleReturnCallbacks=(...args)=>{rt.projectBattleReturnCallbacks=original;const f=original(...args);if(f.effects.audioRequests.length)throw Error('Unexpected natural return audio');f.effects.audioRequests=structuredClone(gf);return f;};
    document.querySelector('#game-ui').dispatchEvent(new Event('change'));
    return {actions:battle.snapshot.actions,rng:battle.snapshot.rngCursor};}''',{'q':q,'gf':base['gfEvents'],'visual':visual})
   assert evidence=={'actions':27,'rng':5624},evidence
   page.get_by_role('button',name='执行原战果续演',exact=True).click()
   full=page.get_by_role('button',name='确认并播放完整战后演出',exact=True)
   confirm=full if visual else page.get_by_role('button',name='确认并播放战后更新',exact=True)
   expect(confirm).to_be_visible(timeout=30000)
   if not visual:expect(full).to_have_count(0)
   before=page.evaluate('''()=>{const s=globalThis.__host299;return {wait:s.event.resultMapRestored,money:s.committedScript.money,draft:s.displayScript.money,events:s.chna.events.length,completed:s.completedScripts.length}}''')
   assert before['wait'] and before['money']==1000 and before['draft']==1010 and before['completed']==0,before
   # Diagnostic device setup: real infinite-loop sample 140 was already
   # playing before this transaction. The GF stop must still release it.
   pre=page.evaluate('''()=>{const a=globalThis.__testDevice;a.dispatch([{kind:'sample-play',id:140,loops:0}]);const snap=a.snapshot();return {state:snap.state,trace:snap.sampleTrace.filter(e=>e.id===140).at(-1)}}''')
   assert pre['trace']['kind']=='play' and pre['trace']['loops']==0,pre
   page.evaluate('''()=>{const s=globalThis.__host299,c=s.chna,old=c.captureReturnPlayback.bind(c);globalThis.__returnTest={frames:[],cues:[],captures:0};c.captureReturnPlayback=()=>{globalThis.__returnTest.captures++;return old()}}''')
   confirm.click()
   expect(page.locator('#player')).to_have_attribute('data-phase','field',timeout=45000)
   trace=page.evaluate('globalThis.__returnTest');observed=[(e['frame'],e['phase'],c['kind'],c['id']) for e in trace['cues'] for c in e['cues']]
   if legacy:
    # 298 prepared/then skipped the 20-frame compatibility animation,
    # but its return prefix was already queued for immediate dispatch.
    assert observed==[(None,None,'sample-play',140),(None,None,'sample-play',138),(None,None,'sample-release',140)],observed
   else:
    assert observed==[(None,None,'sample-release',140)],observed
    assert trace['captures']==0,trace
   assert trace['frames']==[],trace
   assert any(t['kind']=='stop' and t['id']==140 and t['reason']=='explicit-id' for e in trace['cues'] for t in e['trace']),trace
   data=page.evaluate('''()=>{const s=globalThis.__host299;return {status:s.postRestoreUpdateResult,camera:s.committedWorld.chnaCamera.frame,money:s.committedScript.money,rng:s.committedWorld.randomCursor,sweeps:s.events.filter(e=>e.kind==='post-restore-map-sweep').length,completed:s.completedScripts.length,checkpoint:s.exportCheckpoint()}}''')
   assert data['status']['returnCandidate']=='applied' and data['rng']==5640 and data['money']==1010 and data['camera']==20 and data['sweeps']==20 and data['completed']==1,data
   text=data.pop('checkpoint');expected=json.loads(core_success.read_text());actual=json.loads(text)
   # Host beginBattle may set the original screen text style omitted by the
   # numeric core seed; only this known field and checksum may differ.
   style=actual['payload']['state']['chnaPresentation'].get('screenTextStyle')
   if 'screenTextStyle' not in expected['payload']['state']['chnaPresentation'] and style is not None:
    assert style==page.evaluate('globalThis.__host299.resources.initialScreenTextStyle');actual['payload']['state']['chnaPresentation'].pop('screenTextStyle')
   expected.pop('checksum');actual.pop('checksum');assert actual==expected
   with page.expect_download(timeout=30000) as d:page.locator('#save-progress').evaluate('e=>e.click()')
   assert Path(d.value.path()).read_text().rstrip('\n')==text
   page.locator('#checkpoint-file').set_input_files(d.value.path());expect(page.locator('#checkpoint-status')).to_contain_text('已读取进度',timeout=30000)
   assert page.evaluate('globalThis.__host299.exportCheckpoint()')==text
   data.update(mode=mode,visual=visual,checkpoint=sha(text.encode()),allOtherCheckpointFieldsEqual=True,downloadEqual=True,reloadEqual=True,trace=trace,preexistingSample=pre,observed=observed)
   return data
  rows=[]
  for mode,visual in ([('fast',False)] if legacy else [('fast',True),('fast',False),('reduced',True),('reduced',False)]):
   row=setup(mode,visual);rows.append(row);print('PASS',mode,visual,row['observed'],flush=True)
  assert len(set(r['checkpoint'] for r in rows))==1 and not errors and not requests,(errors,requests)
  out.write_text(json.dumps({'scope':'Actual standalone UI, original ORC16 numeric diagnostic, optional camera/palette-only combat base, real GF1057 requests injected at return boundary. Diagnostic preexisting real sample140 loop. Intentional fast/reduced skip, not natural combat audio or DOS timing.','build':build,'titleHash':title,'rows':rows,'pageErrors':errors,'networkRequests':requests,'playerSha256':sha(html.read_bytes())},ensure_ascii=False,indent=2)+'\n')
 finally:b.close()
