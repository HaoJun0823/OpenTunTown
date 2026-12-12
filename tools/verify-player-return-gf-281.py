"""Isolated browser presentation check using real core GF frames and original data.
Generate a local fixture with OTT_RETURN_FIXTURE=... tools/verify-victory-return-gf-281.mjs.
The browser diagnostic room supplies original graphics; the wait owner is a test stub,
not a natural browser battle, and the generated fixture must not be distributed.
Usage: python tools/verify-player-return-gf-281.py player.html CHS.zip fixture.json report.json
"""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,fixture,out=map(Path,sys.argv[1:5]);q=json.loads(fixture.read_text());assert q['scene']==157 and len(q['preview']['frames'])==85
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 try:
  page=b.new_page(viewport={'width':1100,'height':900});errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
  def route(r):requests.append(r.request.url);r.abort()
  page.route('http://**/*',route);page.route('https://**/*',route)
  page.set_content(html.read_text(),wait_until='load');expect(page.locator('#build-version')).to_contain_text('BUILD 281')
  page.evaluate('''()=>{const C=System.import('core/scene/OriginalGame').OriginalGameSession,d=Object.getOwnPropertyDescriptor(C.prototype,'event');Object.defineProperty(C.prototype,'event',{...d,get(){globalThis.__returnSession=this;return d.get.call(this)}})}''')
  page.locator('#zip').set_input_files(str(archive.resolve()));expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
  page.evaluate("()=>{document.querySelector('#rooms').value='157';document.querySelector('#diagnostic').click()}")
  page.evaluate('''q=>{const s=globalThis.__returnSession;if(s.displayWorld.entryId!==q.scene)throw Error('diagnostic scene');const event={kind:'wait',ticks:0,inputInterruptible:true,resultMapRestored:true};let acks=0;Object.defineProperties(s,{event:{get:()=>event},phase:{get:()=> 'script'},restoredVictory:{get:()=>({encounter:40,scene:q.scene})},victoryReturnPreview:{get:()=>({preview:structuredClone(q.preview)})},resultPresentationPending:{get:()=>true},checkpointAvailable:{get:()=>false},fieldInputReady:{get:()=>false}});s.advance=()=>acks++;globalThis.__returnCheck=()=>JSON.stringify({acks,event,world:s.displayWorld.entryId,random:s.displayWorld.randomCursor,lead:s.displayWorld.leader,script:s.displayScript,frames:s.frameCount,input:s.displayWorld.chnaInput,completed:s.completedScripts});document.querySelector('#game-ui').dispatchEvent(new Event('change'));}''',q)
  play=page.get_by_role('button',name='播放返位预览',exact=True);skip=page.get_by_role('button',name='结束返位预览',exact=True);cont=page.get_by_role('button',name='继续',exact=True)
  expect(play).to_be_visible();before=page.evaluate('globalThis.__returnCheck()');canvas=lambda:hashlib.sha256(bytes(page.locator('#screen').evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)"))).hexdigest()
  base=canvas();play.click();expect(skip).to_be_visible();page.locator('#pause').click();i=page.locator('#player').get_attribute('data-return-frame');page.wait_for_timeout(200);assert page.locator('#player').get_attribute('data-return-frame')==i
  page.locator('#pause').click();page.wait_for_timeout(300);j=page.locator('#player').get_attribute('data-return-frame');assert int(j)>int(i),(i,j)
  assert page.evaluate('globalThis.__returnCheck()')==before;page.locator('#screen').click();assert page.evaluate('globalThis.__returnCheck()')==before
  skip.click();expect(play).to_be_visible();assert page.locator('#player').get_attribute('data-return-frame') is None and canvas()==base;assert page.evaluate('globalThis.__returnCheck()')==before
  page.locator('#speed').click();play.click();expect(play).to_be_visible(timeout=2000);assert canvas()==base and page.evaluate('globalThis.__returnCheck()')==before
  cont.click();after=json.loads(page.evaluate('globalThis.__returnCheck()'));old=json.loads(before);assert after=={**old,'acks':1}
  assert not errors and not requests,(errors,requests)
  out.write_text(json.dumps({'scope':'Original CHS.zip, original diagnostic scene157, injected actual core return GF frames and stub restore wait/advance. Not natural browser battle or DOS comparison.','build':281,'frames':85,'pause':True,'resume':True,'canvasInputNoMutation':True,'skipRestoresMap':True,'fastRestoresMap':True,'ackOnlyContinue':True,'pageErrors':errors,'networkRequests':requests,'playerSha256':hashlib.sha256(html.read_bytes()).hexdigest()},indent=2)+'\n')
 finally:b.close()
