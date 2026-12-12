"""Real resource browser test with local state captured at actual core ORC16 restore.
The restore wait itself is injected in the browser; the player recomputes MAPW stages.
Generate fixture via OTT_POST_RESTORE_FIXTURE with verify-post-restore-283.mjs; keep it local.
"""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,fixture,out=map(Path,sys.argv[1:5]);q=json.loads(fixture.read_text());assert q['scene']==300 and len(q['hashes'])==20
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 try:
  page=b.new_page(viewport={'width':1100,'height':900});errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
  def route(r):requests.append(r.request.url);r.abort()
  page.route('http://**/*',route);page.route('https://**/*',route)
  page.set_content(html.read_text(),wait_until='load');expect(page.locator('#build-version')).to_contain_text('BUILD 283')
  page.evaluate('''()=>{const C=System.import('core/scene/OriginalGame').OriginalGameSession,d=Object.getOwnPropertyDescriptor(C.prototype,'event');Object.defineProperty(C.prototype,'event',{...d,get(){globalThis.__returnSession=this;return d.get.call(this)}})}''')
  page.locator('#zip').set_input_files(str(archive.resolve()));expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
  page.evaluate("()=>{document.querySelector('#rooms').value='300';document.querySelector('#diagnostic').click()}")
  page.evaluate('''q=>{const s=globalThis.__returnSession;if(s.displayWorld.entryId!==q.scene)throw Error('diagnostic scene');
    const W=System.import('core/scene/SceneWorld').SceneWorld,world=W.fromEdits(s.resources.catalog,q.edits);for(const m of q.music)world.setFirstMusicWord(m.header,m.value);
    const source={...q.state,world},event={kind:'wait',ticks:0,inputInterruptible:true,resultMapRestored:true};let acks=0;
    Object.defineProperties(s,{event:{get:()=>event},phase:{get:()=> 'script'},displayWorld:{get:()=>source},restoredVictory:{get:()=>({encounter:q.encounter,scene:q.scene})},victoryReturnPreview:{get:()=>undefined},postRestoreUpdatesAvailable:{get:()=>true},resultPresentationPending:{get:()=>true},checkpointAvailable:{get:()=>false},fieldInputReady:{get:()=>false}});
    s.projectPostRestoreUpdates=()=>s.resources.runtime.projectPostRestoreUpdates(source);s.advance=()=>acks++;
    globalThis.__returnCheck=()=>JSON.stringify({acks,event,world:source.world.exportEdits(),random:source.randomCursor,actors:source.actors,camera:source.chnaCamera,lead:source.leader,script:s.displayScript,frames:s.frameCount,completed:s.completedScripts});
    document.querySelector('#game-ui').dispatchEvent(new Event('change'));}''',q)
  play=page.get_by_role('button',name='播放战后地图更新预览',exact=True);skip=page.get_by_role('button',name='结束地图更新预览',exact=True);cont=page.get_by_role('button',name='继续',exact=True)
  expect(play).to_be_visible();before=page.evaluate('globalThis.__returnCheck()');canvas=lambda:hashlib.sha256(bytes(page.locator('#screen').evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)"))).hexdigest()
  base=canvas();play.click();expect(skip).to_be_visible();page.locator('#pause').click();i=page.locator('#player').get_attribute('data-return-frame');page.wait_for_timeout(200);assert page.locator('#player').get_attribute('data-return-frame')==i;assert canvas()==q['hashes'][int(i)],(i,canvas(),q['hashes'][int(i)])
  page.locator('#pause').click();page.wait_for_timeout(180);j=page.locator('#player').get_attribute('data-return-frame');assert int(j)>int(i),(i,j)
  assert page.evaluate('globalThis.__returnCheck()')==before;page.locator('#screen').click();assert page.evaluate('globalThis.__returnCheck()')==before
  skip.click();expect(play).to_be_visible();assert page.locator('#player').get_attribute('data-return-frame') is None and canvas()==base;assert page.evaluate('globalThis.__returnCheck()')==before
  page.locator('#speed').click();play.click();expect(play).to_be_visible(timeout=2000);assert canvas()==base and page.evaluate('globalThis.__returnCheck()')==before
  cont.click();after=json.loads(page.evaluate('globalThis.__returnCheck()'));old=json.loads(before);assert after=={**old,'acks':1}
  assert not errors and not requests,(errors,requests)
  out.write_text(json.dumps({'scope':'Original CHS.zip, original restored ORC16 core state, real mode-2 projection with injected browser restore wait; not natural browser battle or DOS comparison.','build':283,'frames':20,'corePixelMatch':True,'pause':True,'resume':True,'canvasInputNoMutation':True,'skipRestoresMap':True,'fastRestoresMap':True,'ackOnlyContinue':True,'pageErrors':errors,'networkRequests':requests,'playerSha256':hashlib.sha256(html.read_bytes()).hexdigest()},indent=2)+'\n')
 finally:b.close()
