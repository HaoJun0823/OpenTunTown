"""Real title -> naturally reached NPC/lead dialogues, and a test-only
suppression of the single original tail draw command for pixel comparison.
Usage: python tools/verify-player-speech-fast-282.py player.html CHS.zip natural-279.json browser-278.json report.json
The tail is never suppressed in the distributed player. Batch282 fast-mode regression reuses the Batch279 assertions.
"""
import hashlib,json,os,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,natural,prior,result=map(Path,sys.argv[1:6])
base=json.loads(prior.read_text());witnesses=json.loads(natural.read_text())['witnesses'][:2]
assert [w['offset'] for w in witnesses]==[10286,10332]
hash_bytes=lambda b:hashlib.sha256(b).hexdigest()
def stable(v):return hash_bytes(json.dumps(v,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 try:
  page=b.new_page(viewport={'width':1100,'height':900},accept_downloads=True)
  errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):requests.append(r.request.url);r.abort()
  page.route('http://**/*',route);page.route('https://**/*',route)
  page.set_content(html.read_text(encoding='utf-8'),wait_until='load')
  expect(page.locator('#build-version')).to_contain_text('BUILD 282')
  page.evaluate('''()=>{
   const C=System.import('core/scene/OriginalGame').OriginalGameSession;
   const d=Object.getOwnPropertyDescriptor(C.prototype,'event');
   Object.defineProperty(C.prototype,'event',{...d,get(){globalThis.__tailSession=this;return d.get.call(this)}});
   const U=System.import('player/NativeGameUi').NativeGameUi,render=U.prototype.render;
   U.prototype.render=function(...a){globalThis.__tailUi=this;return render.apply(this,a)};
  }''')
  page.locator('#zip').set_input_files(str(archive.resolve()))
  expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
  def canvas(sel):return page.locator(sel).evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")
  title=hash_bytes(bytes(canvas('#screen')));assert title==base['titleHash']
  page.locator('#speed').evaluate('e=>e.click()');page.get_by_role('button',name='开始游戏',exact=True).click()
  def issue():
   with page.expect_download(timeout=30000) as dl:page.locator('#report').evaluate('e=>e.click()')
   return json.loads(Path(dl.value.path()).read_text(encoding='utf-8'))
  targets=[];confirmations=0;start=time.monotonic()
  while len(targets)<2 and time.monotonic()-start<180:
   assert page.locator('#notice').is_hidden(),page.locator('#status').text_content()
   cont=page.get_by_role('button',name='继续',exact=True)
   if not cont.count() or not cont.is_visible():page.wait_for_timeout(80);continue
   expected=witnesses[len(targets)]
   if hash_bytes((page.locator('#dialogue').text_content() or '').encode())==expected['textHash']:
    q=issue();e=q['event'];assert e['kind']=='dialogue' and e['instruction']['opcode']==29 and e['instruction']['offset']==expected['offset'];assert e['instruction']['entitySelector']==expected['selector'];assert not q.get('failure')
    assert page.locator('#player').get_attribute('data-render-mode')=='map'
    speech=q['nativeUi']['speech'];kind=page.locator('#in-game-panel').get_attribute('data-kind');pixels=sum(v>0 for v in canvas('#native-ui')[3::4])
    assert kind=='bitmap-dialogue' and speech=={k:expected[k] for k in ('rectangle','glyphs','borderTiles')},speech
    # Same scene before/after suppressing only the tail glyph draw. Compute
    # expected RGBA directly from real MENU sprite indices and active VGA
    # palette, then compare *all* 320x200 pixels and verify restored raster.
    delta=page.evaluate('''t=>{
      const ui=globalThis.__tailUi,s=globalThis.__tailSession,g=ui.speech.glyphs.at(-1);
      if(JSON.stringify(g)!==JSON.stringify(t))throw Error('tail plan '+JSON.stringify(g));
      const frame=s.resources.menuSprites.frame(t.frameIndex),rgb=ui.rgb;
      const ctx=document.querySelector('#native-ui').getContext('2d'),snap=()=>ctx.getImageData(0,0,320,200).data;
      const original=snap(),draw=ui.glyph;let without,restored;
      const redraw=()=>{ui.lastKey='';document.querySelector('#game-ui').dispatchEvent(new Event('change'));};
      try{ui.glyph=function(ctx,bank,n,x,y,...rest){if(n===t.frameIndex&&x===t.x&&y===t.y)return;return draw.call(this,ctx,bank,n,x,y,...rest)};redraw();without=snap();}
      finally{ui.glyph=draw;redraw();restored=snap();}
      const want=without.slice();let opaque=0,changed=0;
      for(let y=0;y<frame.height;y++)for(let x=0;x<frame.width;x++){
        const k=y*frame.width+x,px=t.x+x,py=t.y+y;
        if(frame.kinds[k]!==1||px<0||px>=320||py<0||py>=200)continue;
        opaque++;const i=(py*320+px)*4,c=frame.indices[k]*3;want.set([rgb[c],rgb[c+1],rgb[c+2],255],i);
      }
      for(let i=0;i<want.length;i++){if(want[i]!==original[i]||restored[i]!==original[i])throw Error('pixel mismatch '+i);if(i%4===0&&original.slice(i,i+4).some((v,k)=>v!==without[i+k]))changed++;}
      return {tail:t,opaqueSpritePixels:opaque,changedPixels:changed,withoutOpaquePixels:without.filter((v,i)=>i%4===3&&v>0).length};
    }''',expected['tail'])
    priorTarget=base['targets'][len(targets)];assert delta['withoutOpaquePixels']==priorTarget['opaquePixels'] and delta['changedPixels']>0,delta
    target={'offset':expected['offset'],'selector':expected['selector'],'scene':q['world']['scene'],'textHash':expected['textHash'],'baseFrameHash':hash_bytes(bytes(canvas('#screen'))),'eventHash':stable(e),'worldHash':stable(q['world']),'scriptHash':stable(q['script']),'panelKind':kind,'speech':speech,'opaquePixels':pixels,'tailPixelDifferential':delta}
    for k in ('offset','selector','scene','textHash','baseFrameHash','eventHash','worldHash','scriptHash','panelKind'):assert target[k]==priorTarget[k],(k,target[k],priorTarget[k])
    targets.append(target);print('target',target,flush=True)
   if len(targets)<2:cont.click();confirmations+=1
  assert len(targets)==2,(len(targets),page.locator('#status').text_content())
  # Re-run 278's real CHNA isolated scrolling case using the live UI,
  # but test-only event and acknowledgement stubs, not natural trigger.
  fixture=page.evaluate('''()=>{
   const s=globalThis.__tailSession,{inspectScript}=System.import('core/script/ChapterScripts');
   const i=inspectScript(s.resources.chapters.get(2),35687,1)[0].value;
   let event={kind:'dialogue',instruction:i,text:i.dialogue.text};
   globalThis.__scrollFixture={acks:0,reset(){event={...event}}};
   Object.defineProperty(s,'event',{configurable:true,get:()=>event});s.advance=()=>globalThis.__scrollFixture.acks++;
   document.querySelector('#game-ui').dispatchEvent(new Event('change'));return i.dialogue.text;
  }''')
  assert hash_bytes(fixture.encode())==base['isolatedScrollFixture']['textHash']
  stages=[]
  for n in [1,2]:
   q=issue();sp=q['nativeUi']['speech'];assert sp['stage']==n and sp['stages']==2 and sp['glyphs']==[8,5][n-1],sp
   assert page.locator('#in-game-panel').get_attribute('data-speech-stage')==f'{n}/2'
   tail=page.evaluate('()=>globalThis.__tailUi.speech.glyphs.filter(g=>[9,21,62,63].includes(g.frameIndex))')
   stages.append({'stage':n,'glyphs':sp['glyphs'],'rectangle':sp['rectangle'],'tail':tail,'acks':page.evaluate('globalThis.__scrollFixture.acks'),'eventHash':stable(q['event']),'worldHash':stable(q['world']),'scriptHash':stable(q['script'])})
   if n==1:page.get_by_role('button',name='继续',exact=True).click()
  assert stages[0]['acks']==stages[1]['acks']==0
  for k in ('rectangle','tail','eventHash','worldHash','scriptHash'):assert stages[0][k]==stages[1][k],k
  page.locator('#screen').focus();page.keyboard.press('Enter');assert page.evaluate('globalThis.__scrollFixture.acks')==1
  page.evaluate('''()=>{globalThis.__scrollFixture.reset();document.querySelector('#game-ui').dispatchEvent(new Event('change'))}''');assert page.locator('#in-game-panel').get_attribute('data-speech-stage')=='1/2'
  page.locator('#screen').click(position={'x':10,'y':10});assert page.locator('#in-game-panel').get_attribute('data-speech-stage')=='2/2';assert page.evaluate('globalThis.__scrollFixture.acks')==1
  page.locator('#game-ui').evaluate("e=>{e.value='legacy';e.dispatchEvent(new Event('change'))}");assert page.locator('#in-game-panel').get_attribute('data-speech-stage') is None and page.locator('#dialogue').text_content()==fixture
  page.get_by_role('button',name='继续',exact=True).click();assert page.evaluate('globalThis.__scrollFixture.acks')==2
  page.locator('#game-ui').evaluate("e=>{e.value='game';e.dispatchEvent(new Event('change'))}");assert page.locator('#in-game-panel').get_attribute('data-speech-stage')=='1/2'
  page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not errors and not requests,(errors,requests)
  report={'scope':'Real CHS.zip and title; normal opening buttons to two selected-entity dialogue events; same-scene original MENU sprite pixel isolation; not DOS/full campaign/file navigation. Scroll fixture is isolated injection.','build':282,'titleHash':title,'confirmations':confirmations,'targets':targets,'pageErrors':errors,'networkRequests':requests,'mobileViewportNoOverflow':True,'isolatedScrollFixture':{'offset':35687,'textHash':hash_bytes(fixture.encode()),'stages':stages,'intermediateAcknowledgements':0,'finalAcknowledgement':1,'newEventResets':True,'canvasClickGate':True,'legacyFallback':True}}
  result.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 finally:b.close()
