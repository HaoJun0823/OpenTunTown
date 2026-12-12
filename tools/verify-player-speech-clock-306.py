"""Natural original title -> live field NPC dialogues. Uses browser virtual
clock only to control the existing 60ms host interval deterministically.
No event replacement or script mutation for natural targets.
Usage: python tools/verify-player-speech-clock-303.py player.html CHS.zip natural-280.json report.json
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
  result.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(json.dumps(report,ensure_ascii=False),flush=True)
 finally:b.close()
