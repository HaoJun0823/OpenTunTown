"""Natural original title -> live field NPC dialogues. Uses browser virtual
clock only to control the existing 60ms host interval deterministically.
No event replacement or script mutation for natural targets.
Then test a separately labeled real CHNA2 scroll fixture in the actual UI.
Usage: python tools/verify-player-speech-scroll-306.py player.html CHS.zip natural-280.json report.json
"""
import hashlib,json,os,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,prior,result=map(Path,sys.argv[1:5]);natural=json.loads(prior.read_text());witnesses=[w for w in natural['witnesses'] if w['gate']=='animate'][:5];intro=natural['witnesses'][0]
assert [w['offset'] for w in witnesses]==[10410,10310,10354,10024,10070] and intro['offset']==10286
hash_bytes=lambda b:hashlib.sha256(b).hexdigest()
stable=lambda v:hash_bytes(json.dumps(v,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 try:
  page=b.new_page(viewport={'width':1100,'height':900},reduced_motion='no-preference')
  errors=[];requests=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):requests.append(r.request.url);r.abort()
  page.route('http://**/*',route);page.route('https://**/*',route)
  page.clock.install()
  page.set_content(html.read_text(encoding='utf-8'),wait_until='load')
  expect(page.locator('#build-version')).to_contain_text('BUILD 306')
  page.evaluate('''()=>{
   const C=System.import('core/scene/OriginalGame').OriginalGameSession,d=Object.getOwnPropertyDescriptor(C.prototype,'event');
   Object.defineProperty(C.prototype,'event',{...d,get(){globalThis.__revealSession=this;return d.get.call(this)}});
   const advance=C.prototype.advance;globalThis.__dialogueAcks=0;
   C.prototype.advance=function(...a){if(this.event?.kind==='dialogue')globalThis.__dialogueAcks++;return advance.apply(this,a)};
   const U=System.import('player/NativeGameUi').NativeGameUi,r=U.prototype.render;
   U.prototype.render=function(...a){globalThis.__revealUi=this;return r.apply(this,a)};
  }''')
  page.locator('#zip').set_input_files(str(archive.resolve()))
  expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
  page.clock.pause_at(page.evaluate('Date.now()')+100)
  page.locator('#speed').evaluate('e=>e.click()');page.get_by_role('button',name='开始游戏',exact=True).evaluate('e=>e.click()')
  def read():
   q=page.evaluate('''()=>{
    const s=globalThis.__revealSession,u=globalThis.__revealUi,e=s.event,w=s.displayWorld;
    const sp=u.snapshot().speech,ctx=document.querySelector('#native-ui').getContext('2d');
    return {speech:sp,steps:u.speechReveal?.steps,visible:u.speech?.text.glyphs,tail:u.speech?.glyphs.filter(g=>[9,21,62,63].includes(g.frameIndex)),
     state:{event:e,frame:s.frameCount,completed:s.completedScripts,script:s.displayScript,scene:w.entryId,leader:w.leader,camera:w.chnaCamera,rng:w.randomCursor,globals:w.globals,party:w.chnaParty,pending:w.pendingScript},
     acks:globalThis.__dialogueAcks,base:document.querySelector('#screen').toDataURL(),
     pixels:document.querySelector('#native-ui').toDataURL(),hint:document.querySelector('#in-game-panel').dataset.speechTyping||null,
     text:document.querySelector('#dialogue').textContent};
   }''')
   q['stateHash']=stable(q['state']);q['presentation']=(q.pop('state').get('event') or {}).get('presentation');q['baseHash']=hash_bytes(q.pop('base').encode());q['pixelHash']=hash_bytes(q.pop('pixels').encode());q['textHash']=hash_bytes(q.pop('text').encode());return q
  confirmations=0;timerBypass=False;panels=0;waits=0;last=None;timerProof=None;skipProof=None;normalIntro=False;timedWitness=next(w for w in natural['witnesses'] if w['offset']==10332);skipWitness=next(w for w in natural['witnesses'] if w['offset']==10562)
  for n in range(3000):
   state=page.evaluate("""()=>{const s=globalThis.__revealSession,e=s.event;return {phase:s.phase,kind:e?.kind,offset:e?.instruction?.offset,ticks:e?.ticks,presentation:e?.presentation,buttons:[...document.querySelectorAll('#actions button')].map(b=>b.textContent),notice:document.querySelector('#notice').hidden,typing:globalThis.__revealUi?.snapshot().speech?.typing===true,frame:s.frameCount}}""")
   assert state['notice'],state
   if n%100==0 or state['buttons']!=last:print(n,state,flush=True);last=state['buttons']
   if state['phase']=='field':break
   if state.get('offset')==10286 and not timerBypass:
    q=read();assert q['presentation']=={'timer':60} and q['speech']['glyphs']==intro['glyphs'] and not q['hint'];timerBypass=True
    page.locator('#speed').evaluate('e=>e.click()');normalIntro=True
   if state.get('offset')==10332 and timerProof is None:
    q=read();assert q['presentation']=={'timer':60} and q['speech']['timed'] and q['speech']['glyphs']==timedWitness['steps'][0],q
    page.locator('#actions').get_by_role('button',name='继续',exact=True).evaluate('e=>e.click()');z=read()
    assert (z['stateHash'],z['acks'],z['speech'],z['pixelHash'])==(q['stateHash'],q['acks'],q['speech'],q['pixelHash'])
    seen=[q['speech']['glyphs']];start=q
    for _ in timedWitness['steps'][1:]:
     page.clock.run_for(60);z=read();assert z['stateHash']==start['stateHash'] and z['acks']==start['acks'];seen.append(z['speech']['glyphs'])
    assert seen==timedWitness['steps'] and not z['hint'],(seen,z)
    timerProof={'offset':10332,'counts':seen,'prematureConfirmIgnored':True,'stateStable':True};print('timed proof',timerProof,flush=True)
   if state.get('offset')==10562 and skipProof is None:
    q=read();assert q['speech']['typing'] and q['presentation']=={'timer':60,'skipPause':True},q
    seen=[q['speech']['glyphs']];start=q
    for _ in skipWitness['steps'][1:]:
     page.clock.run_for(60);z=read();assert z['stateHash']==start['stateHash'] and z['acks']==start['acks'];seen.append(z['speech']['glyphs'])
    assert seen==skipWitness['steps'] and not z['hint']
    page.clock.run_for(60);assert page.evaluate('globalThis.__dialogueAcks')==start['acks']+1
    skipProof={'offset':10562,'counts':seen,'oneAutomaticAck':True};print('skip proof',skipProof,flush=True)
    page.locator('#speed').evaluate('e=>e.click()');normalIntro=False
    continue
   if normalIntro and state.get('typing') and state.get('presentation',{}).get('timer') and state.get('offset')!=10332:
    page.clock.run_for(60);waits+=1
   elif '继续' in state['buttons']:
    page.locator('#actions').get_by_role('button',name='继续',exact=True).evaluate('e=>e.click()');confirmations+=1
   elif '确认面板' in state['buttons']:
    page.locator('#actions').get_by_role('button',name='确认面板',exact=True).evaluate('e=>e.click()');panels+=1
   elif state['kind']=='choice':raise AssertionError(('unexpected choice',state))
   else:page.clock.run_for(60);waits+=1
  else:raise AssertionError(('natural field not reached',state))
  print('opening finished',confirmations,panels,waits,state,flush=True)
  assert timerBypass and timerProof and skipProof and not normalIntro
  page.locator('#speed').evaluate('e=>e.click()')
  def click():page.get_by_role('button',name='继续',exact=True).evaluate('e=>e.click()')
  def verify(q,w):
   assert q['textHash']==w['textHash'],(q['textHash'],w['textHash']);assert q['speech']['borderTiles']==w['borderTiles'];assert not q['presentation']
   assert q['speech']['glyphs']<=w['glyphs']
  def same(a,z):
   for k in ('stateHash','baseHash','textHash','acks','tail'):assert a[k]==z[k],(k,a[k],z[k])
  def full(q,w):
   verify(q,w);assert q['speech']['glyphs']==w['glyphs'] and not q['hint'] and not q['speech'].get('typing'),q['speech']
  def at_field():return page.evaluate('()=>globalThis.__revealSession.fieldInputReady')
  def finish_to_field():
   for _ in range(120):
    if at_field():return
    btn=page.get_by_role('button',name='继续',exact=True)
    if btn.count() and btn.is_visible():click()
    page.clock.run_for(60)
   raise AssertionError('field not ready: '+page.locator('#status').text_content())
  def talk(x,y,slot,ref):
   finish_to_field()
   hit=page.evaluate('''([x,y,slot,ref])=>{
    const s=globalThis.__revealSession;let t=s.pointerTarget(x,y);
    if(t?.slot===slot&&t.reference===ref)return [x,y];
    for(let yy=0;yy<200;yy+=2)for(let xx=0;xx<320;xx+=2){t=s.pointerTarget(xx,yy);if(t?.slot===slot&&t.reference===ref)return [xx,yy];}
    return null;
   }''',[x,y,slot,ref]);assert hit,('NPC not reachable',slot,ref)
   box=page.locator('#screen').bounding_box();assert box
   page.mouse.click(box['x']+(hit[0]+.5)*box['width']/320,box['y']+(hit[1]+.5)*box['height']/200)
   return hit
  # Normal natural field input, then real timer ticks on dialogue 10410.
  print('ordinary NPC targets',flush=True)
  hit1=talk(200,80,35,618);w=witnesses[0];q=read();verify(q,w);assert q['hint'] and q['speech']['typing'] and q['speech']['glyphs']==q['steps'][0];assert q['speech']['totalGlyphs']==w['glyphs'] and q['steps']==w['steps']
  start=q;seen=[q['speech']['glyphs']];raster=[q['pixelHash']]
  page.locator('#pause').evaluate('e=>e.click()');page.clock.run_for(300);z=read();same(q,z);assert z['speech']==q['speech'] and z['pixelHash']==q['pixelHash']
  page.locator('#pause').evaluate('e=>e.click()')
  for _ in q['steps'][1:]:
   page.clock.run_for(60);z=read();same(start,z);seen.append(z['speech']['glyphs']);raster.append(z['pixelHash']);assert z['visible'][:len(q['visible'])]==q['visible'];q=z
  assert seen==start['steps'],(seen,start['steps']);full(q,w);assert len(set(raster))==len(raster)
  page.clock.run_for(360);z=read();same(q,z);assert z['pixelHash']==q['pixelHash'];click();assert page.evaluate('globalThis.__dialogueAcks')==z['acks']+1
  print('ordinary clock passed',seen,flush=True)
  # Second live NPC, normal keyboard skip and final script acknowledgement.
  hit2=talk(270,90,37,617);w=witnesses[1];q=read();verify(q,w);assert q['hint']
  page.locator('#screen').evaluate('e=>e.focus()');page.keyboard.press('Enter');z=read();same(q,z);full(z,w)
  page.get_by_role('button',name='继续',exact=True).evaluate('e=>e.focus()');assert page.evaluate("()=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',repeat:true,bubbles:true,cancelable:true}))===false")
  q2=read();same(z,q2);click()
  print('ordinary keyboard passed',flush=True)
  # Consecutive natural target 10354: accelerate without advancing script.
  w=witnesses[2];q=read();verify(q,w);assert q['hint'] and q['acks']==q2['acks']+1
  page.locator('#speed').evaluate('e=>e.click()');z=read();same(q,z);full(z,w)
  page.locator('#speed').evaluate('e=>e.click()');q2=read();same(z,q2);full(q2,w);click()
  print('ordinary fast passed',flush=True)
  # Reduced motion on a new natural interaction bypasses typing.
  page.emulate_media(reduced_motion='reduce');hit3=talk(310,60,32,614);q=read();full(q,witnesses[3])
  page.locator('#game-ui').evaluate("e=>{e.value='legacy';e.dispatchEvent(new Event('change'))}");z=read();assert all(q[k]==z[k] for k in ('stateHash','baseHash','textHash','acks'));assert z.get('speech') is None and not z['hint']
  page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not errors and not requests,(errors,requests)
  report={'scope':'Actual CHS.zip and natural opening then three live field NPC clicks, no injected events. Browser virtual clock controls existing 60ms host interval; not DOS timing.','build':306,'panelConfirmations':panels,'automaticTicks':waits,'confirmationsBeforeField':confirmations,'naturalOffsets':[10410,10310,10354,10024],'pointerHits':[hit1,hit2,hit3],'originalTimerBypass':timerBypass,'timedOverride':timerProof,'skipPause':skipProof,'rasterHashFormat':'PNG data URL','timerTarget':{'offset':10410,'visibleCounts':seen,'rasterHashes':raster,'stateHash':start['stateHash'],'acknowledgementsDuringTyping':0,'pauseStable':True,'stableAfterCompletion':True},'confirmTarget':{'offset':10310,'firstConfirmNoAcknowledgement':True,'nextConfirmAcknowledges':True,'focusedButtonRepeatGuard':True},'fastTarget':{'offset':10354,'instantAndNoRewind':True},'reducedMotionTarget':{'offset':10024,'immediate':True},'legacyFallback':True,'mobileViewportNoOverflow':True,'pageErrors':errors,'networkRequests':requests}
  # A controlled presentation fixture using the genuine CHNA2 scroll
  # instruction, attached to the already reached real NPC dialogue owner.
  # No claim that this offset was naturally triggered. Stub only the
  # acknowledgement and event getter; the real UI and host clock run.
  page.emulate_media(reduced_motion='no-preference')
  page.evaluate('''()=>{
   const s=globalThis.__revealSession,original=s.event,advance=s.advance;
   if(original?.kind!=='dialogue'||s.phase==='field')throw Error('Fixture requires a live script dialogue');
   const i=System.import('core/script/ChapterScripts').inspectScript(s.resources.chapters.get(2),35687,1)[0].value;
   if(i.opcode!==27||i.lines!==2||i.width!==4)throw Error('Unexpected CHNA2 fixture');
   let event=original;
   const f={acks:0,reset(presentation){event={kind:'dialogue',instruction:i,text:i.dialogue.text,...(presentation?{presentation}:{})};this.acks=0},state(){const w=s.displayWorld;return {phase:s.phase,frame:s.frameCount,script:s.displayScript,scene:w.entryId,leader:w.leader,camera:w.chnaCamera,rng:w.randomCursor,globals:w.globals,party:w.chnaParty,pending:w.pendingScript,completed:s.completedScripts}},done(){return event===original},restore(){delete s.event;s.advance=advance}};
   globalThis.__scroll306=f;
   Object.defineProperty(s,'event',{configurable:true,get:()=>event});
   s.advance=function(){if(event===original)throw Error('Unexpected duplicate fixture acknowledgement');f.acks++;event=original;};
   f.reset();
   const selector=document.querySelector('#game-ui');selector.value='game';selector.dispatchEvent(new Event('change'));
  }''')
  def scroll_read():
   q=page.evaluate('''()=>{const u=globalThis.__revealUi,f=globalThis.__scroll306,c=document.querySelector('#native-ui'),r=u.snapshot().speech;
    return {speech:r,phase:u.speechScroll?.frame.kind,stage:u.speechScroll?.stage,done:f.done(),acks:f.acks,core:f.state(),pixel:c.toDataURL(),clip:u.speechClip,stageHint:document.querySelector('#in-game-panel').dataset.speechStage,typingHint:document.querySelector('#in-game-panel').dataset.speechTyping};}''')
   q['coreHash']=stable(q.pop('core'));q['pixelHash']=hash_bytes(q.pop('pixel').encode());return q
  def scroll_tick(t=60):page.clock.run_for(t);return scroll_read()
  def scroll_click():click();return scroll_read()
  def reset_scroll(presentation=None):
   page.evaluate('''p=>{globalThis.__scroll306.reset(p);document.querySelector('#game-ui').dispatchEvent(new Event('change'))}''',presentation)
   return scroll_read()
  def still(q,base):assert q['coreHash']==base['coreHash'] and q['acks']==0 and not q['done'],q
  initial=scroll_read();assert initial['stageHint']=='1/2' and initial['speech']['glyphs']==1 and initial['speech']['typing'],initial
  first=[initial['speech']['glyphs']];ordinary_hashes=[initial['pixelHash']]
  page.locator('#pause').evaluate('e=>e.click()');q=scroll_tick(300);assert q==initial,(initial,q)
  page.locator('#pause').evaluate('e=>e.click()')
  for _ in range(6):
   q=scroll_tick();still(q,initial);first.append(q['speech']['glyphs']);ordinary_hashes.append(q['pixelHash'])
  assert first==[1,2,3,5,6,7,8] and not q.get('typingHint'),q
  assert len(set(ordinary_hashes))==7
  # Preserve the complete border/UI bytes from the first stable gate.
  page.evaluate('''()=>{const c=document.querySelector('#native-ui');globalThis.__scrollBefore=c.getContext('2d').getImageData(0,0,320,200).data}''')
  q=scroll_click();still(q,initial);assert q['stageHint']=='2/2' and q['speech']['scrollPixels']==4,q
  shifts=[];raster=[];counts=[]
  for j in range(4):
   still(q,initial);shifts.append(q['speech']['scrollPixels']);raster.append(q['pixelHash']);counts.append(q['speech']['glyphs'])
   assert page.evaluate('''()=>{const u=globalThis.__revealUi,k=u.speechClip,c=document.querySelector('#native-ui').getContext('2d').getImageData(0,0,320,200).data,b=globalThis.__scrollBefore;
     if(!k)return false;for(let y=0;y<200;y++)for(let x=0;x<320;x++){if(x>=k.x&&x<k.x+k.width&&y>=k.y&&y<k.y+k.height)continue;const p=(y*320+x)*4;for(let j=0;j<4;j++)if(c[p+j]!==b[p+j])return false;}return true}'''),'Scroll escaped text interior'
   if j==1:
    page.locator('#pause').evaluate('e=>e.click()');z=scroll_tick(300);assert z==q
    page.locator('#pause').evaluate('e=>e.click()')
   q=scroll_tick()
  assert shifts==[4,8,12,16] and counts==[8,8,8,4] and len(set(raster))==4,(shifts,counts,raster)
  still(q,initial);assert q['speech']['glyphs']==5 and not q.get('typingHint'),q
  end=q;assert scroll_tick(360)==end
  q=scroll_click();assert q['done'] and q['acks']==1 and q['coreHash']==initial['coreHash']
  # Explicit timer with final skipPause: intermediate native wait remains
  # a real gate. Early confirms do not skip either draw or scroll phases.
  start=reset_scroll({'timer':120,'skipPause':True});assert start['speech']['timed'],start
  assert scroll_click()==start;assert scroll_tick()==start
  timed=[1];q=scroll_tick();still(q,start);timed.append(q['speech']['glyphs'])
  for _ in range(5):
   assert scroll_click()==q;assert scroll_tick()==q;q=scroll_tick();still(q,start);timed.append(q['speech']['glyphs'])
  assert timed==first and not q.get('typingHint')
  assert scroll_tick(360)==q # 3C does not bypass intermediate scroll wait
  q=scroll_click();assert q['speech']['scrollPixels']==4 and q['acks']==0
  for shift in (8,12,16):
   assert scroll_click()==q;q=scroll_tick();still(q,start);assert q['speech']['scrollPixels']==shift
  q=scroll_tick();still(q,start);assert q['speech']['glyphs']==5 and not q.get('typingHint')
  q=scroll_tick();assert q['done'] and q['acks']==1 and q['coreHash']==start['coreHash']
  # Fast and reduced-motion complete the current window only, retain
  # intermediate confirmation and do not replay after disabling fast.
  mode_rows=[]
  for mode in ('fast','reduced'):
   q=reset_scroll();assert q['speech']['typing']
   if mode=='fast':page.locator('#speed').evaluate('e=>e.click()')
   else:page.emulate_media(reduced_motion='reduce');page.clock.run_for(60)
   z=scroll_read();still(z,q);assert z['stageHint']=='1/2' and z['speech']['glyphs']==8 and not z.get('typingHint'),z
   w=scroll_click();still(w,q);assert w['stageHint']=='2/2' and w['speech']['glyphs']==5 and not w.get('typingHint'),w
   if mode=='fast':page.locator('#speed').evaluate('e=>e.click()')
   else:page.emulate_media(reduced_motion='no-preference')
   assert scroll_tick(300)==w
   end=scroll_click();assert end['done'] and end['acks']==1 and end['coreHash']==q['coreHash']
   mode_rows.append({'mode':mode,'retainedGate':True,'noRewind':True,'oneFinalAck':True})
  # Restore the actual event getter and its advance, leaving the original
  # natural NPC dialogue unconsumed by the fixture.
  page.evaluate('''()=>{globalThis.__scroll306.restore();document.querySelector('#game-ui').dispatchEvent(new Event('change'))}''')
  assert page.evaluate('globalThis.__revealSession.event.instruction.offset')==10024
  assert not errors and not requests,(errors,requests)
  report['scrollFixture']={'scope':'Real CHNA2 offset35687 injected into an already reached live map dialogue; event getter and acknowledgement stub only. Not a natural trigger or DOS timing capture.','offset':35687,'ordinaryDrawCounts':first,'ordinaryDrawHashes':ordinary_hashes,'scrollPixels':shifts,'scrollGlyphCounts':counts,'scrollRasterHashes':raster,'finalGlyphCount':5,'pauseStable':True,'outsideInteriorUnchanged':True,'coreStable':True,'ordinaryFinalAck':1,'timedDrawCounts':timed,'timedPrematureConfirmIgnored':True,'timedIntermediateGateRetained':True,'timedFinalAutoAck':1,'instantModes':mode_rows,'naturalEventRestored':True}
  result.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(json.dumps(report,ensure_ascii=False),flush=True)
 finally:b.close()
