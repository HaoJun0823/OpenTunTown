"""Browser interaction with a real ORC40 restore fixture, not natural browser combat.
Create the fixture locally with OTT_SEQUENCE_FIXTURE and verify-victory-sequence-284.mjs.
"""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,fixture,out=map(Path,sys.argv[1:5]);q=json.loads(fixture.read_text())
return_count=len(q['preview']['frames']);assert q['scene']==157 and return_count==85 and len(q['hashes'])==return_count+20
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 try:
  page=b.new_page(viewport={'width':1100,'height':900});errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
  def route(r):requests.append(r.request.url);r.abort()
  page.route('http://**/*',route);page.route('https://**/*',route)
  page.set_content(html.read_text(),wait_until='load');expect(page.locator('#build-version')).to_contain_text('BUILD 284')
  page.evaluate('''()=>{const C=System.import('core/scene/OriginalGame').OriginalGameSession,d=Object.getOwnPropertyDescriptor(C.prototype,'event');Object.defineProperty(C.prototype,'event',{...d,get(){globalThis.__returnSession=this;return d.get.call(this)}})}''')
  page.locator('#zip').set_input_files(str(archive.resolve()));expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
  page.evaluate("()=>{document.querySelector('#rooms').value='157';document.querySelector('#diagnostic').click()}")
  page.evaluate('''q=>{const s=globalThis.__returnSession;if(s.displayWorld.entryId!==q.scene)throw Error('diagnostic scene');
    const W=System.import('core/scene/SceneWorld').SceneWorld,world=W.fromEdits(s.resources.catalog,q.edits);for(const m of q.music)world.setFirstMusicWord(m.header,m.value);
    const source={...q.state,world},event={kind:'wait',ticks:0,inputInterruptible:true,resultMapRestored:true};let acks=0;
    Object.defineProperties(s,{event:{get:()=>event},phase:{get:()=> 'script'},displayWorld:{get:()=>source},restoredVictory:{get:()=>({encounter:q.encounter,scene:q.scene})},victoryReturnPreview:{get:()=>({preview:q.preview})},postRestoreUpdatesAvailable:{get:()=>true},resultPresentationPending:{get:()=>true},checkpointAvailable:{get:()=>false},fieldInputReady:{get:()=>false}});
    const project=()=>s.resources.runtime.projectPostRestoreUpdates(source);s.projectPostRestoreUpdates=project;s.advance=()=>acks++;
    globalThis.__breakSequence=()=>{s.projectPostRestoreUpdates=()=>project().slice(0,19);};globalThis.__fixSequence=()=>{s.projectPostRestoreUpdates=project;};
    globalThis.__returnCheck=()=>JSON.stringify({acks,event,world:source.world.exportEdits(),globals:source.globals,random:source.randomCursor,actors:source.actors,camera:source.chnaCamera,lead:source.leader,pending:source.pendingScript,script:s.displayScript,frames:s.frameCount,completed:s.completedScripts});
    document.querySelector('#game-ui').dispatchEvent(new Event('change'));}''',q)
  play=page.get_by_role('button',name='播放连续战后预览',exact=True);skip=page.get_by_role('button',name='结束连续战后预览',exact=True);cont=page.get_by_role('button',name='继续',exact=True)
  player=page.locator('#player');expect(play).to_be_visible();before=page.evaluate('globalThis.__returnCheck()')
  canvas=lambda:hashlib.sha256(bytes(page.locator('#screen').evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)"))).hexdigest()
  base=canvas();assert q['hashes'][-1]==base
  # A late-stage preflight failure must never publish an earlier return frame.
  page.evaluate('globalThis.__breakSequence()');play.click();expect(play).to_be_visible();assert player.get_attribute('data-return-frame') is None and canvas()==base
  assert page.evaluate('globalThis.__returnCheck()')==before;page.evaluate('globalThis.__fixSequence()')
  play.click();expect(skip).to_be_visible();expect(player).to_have_attribute('data-return-phase','return')
  page.locator('#pause').click();i=int(player.get_attribute('data-return-frame'));page.wait_for_timeout(180)
  assert int(player.get_attribute('data-return-frame'))==i and canvas()==q['hashes'][i]
  assert i<return_count and page.evaluate('globalThis.__returnCheck()')==before
  page.locator('#pause').click();expect(player).to_have_attribute('data-return-phase','restore',timeout=30000)
  page.locator('#pause').click();j=int(player.get_attribute('data-return-frame'));page.wait_for_timeout(180)
  assert j>=return_count and int(player.get_attribute('data-return-frame'))==j and canvas()==q['hashes'][j]
  assert page.evaluate('globalThis.__returnCheck()')==before;page.locator('#screen').click();assert page.evaluate('globalThis.__returnCheck()')==before
  skip.click();expect(play).to_be_visible();assert player.get_attribute('data-return-phase') is None and player.get_attribute('data-return-frame') is None and canvas()==base
  assert page.evaluate('globalThis.__returnCheck()')==before
  # Resume from pause before asking actionButton to start another playback.
  page.locator('#pause').click();play.click();expect(skip).to_be_visible();expect(play).to_be_visible(timeout=30000)
  assert canvas()==base and page.evaluate('globalThis.__returnCheck()')==before
  page.locator('#speed').click();play.click();expect(play).to_be_visible(timeout=3000)
  assert canvas()==base and page.evaluate('globalThis.__returnCheck()')==before
  cont.click();after=json.loads(page.evaluate('globalThis.__returnCheck()'));old=json.loads(before);assert after=={**old,'acks':1}
  assert not errors and not requests,(errors,requests)
  out.write_text(json.dumps({'scope':'Original CHS.zip, actual restored ORC40 state and GF view, injected browser restoration gate; not natural browser battle or DOS timing.','build':284,'returnFrames':return_count,'restoreFrames':20,'preflightReject':True,'phaseTransition':True,'returnPixelMatch':True,'restorePixelMatch':True,'pause':True,'canvasInputNoMutation':True,'skipRestoresMap':True,'naturalEndRestoresMap':True,'fastRestoresMap':True,'ackOnlyContinue':True,'pageErrors':errors,'networkRequests':requests,'playerSha256':hashlib.sha256(html.read_bytes()).hexdigest()},indent=2)+'\n')
 finally:b.close()
