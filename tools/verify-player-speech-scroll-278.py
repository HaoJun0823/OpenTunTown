"""Real opening regression plus clearly isolated original-CHNA UI fixture.
Usage: python tools/verify-player-speech-scroll-278.py player.html CHS.zip anchor-natural-276.json report.json 278
After the two unchanged naturally reached map dialogues, replace ONLY the
observed event getter and acknowledge counter for a UI-level test. The
fixture is a real original player dialogue, not a naturally reached event.
No save/flag/script injection is used to reach the opening regression.
"""
import hashlib,json,os,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,natural,result=map(Path,sys.argv[1:5]);build=int(sys.argv[5]);assert build==278
witnesses=json.loads(natural.read_text())['witnesses'][:2]
assert witnesses[0]['slot']>=0 and witnesses[1]['slot']==-1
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
        expect(page.locator('#build-version')).to_contain_text(f'BUILD {build}')
        # Test-only capture of the live session through its read-only getter.
        page.evaluate("""()=>{const C=System.import('core/scene/OriginalGame').OriginalGameSession;
          const d=Object.getOwnPropertyDescriptor(C.prototype,'event');
          Object.defineProperty(C.prototype,'event',{...d,get(){globalThis.__scrollTestSession=this;return d.get.call(this)}})}""")
        page.locator('#zip').set_input_files(str(archive.resolve()))
        expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
        title=hash_bytes(bytes(page.locator('#screen').evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")))
        assert title=='164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362'
        page.locator('#speed').evaluate('e=>e.click()')
        page.get_by_role('button',name='开始游戏',exact=True).click()
        def issue():
            with page.expect_download(timeout=30000) as dl:page.locator('#report').evaluate('e=>e.click()')
            return json.loads(Path(dl.value.path()).read_text(encoding='utf-8'))
        def canvas(sel):return page.locator(sel).evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")
        targets=[];confirmations=0;start=time.monotonic()
        while len(targets)<len(witnesses) and time.monotonic()-start<180:
            assert page.locator('#notice').is_hidden(),page.locator('#status').text_content()
            cont=page.get_by_role('button',name='继续',exact=True)
            if not cont.count() or not cont.is_visible():
                page.wait_for_timeout(80);continue
            expected=witnesses[len(targets)]
            text=page.locator('#dialogue').text_content() or ''
            if hash_bytes(text.encode())==expected['textHash']:
                q=issue();e=q['event'];assert e['kind']=='dialogue' and e['instruction']['opcode']==29 and e['instruction']['offset']==expected['offset'];assert e['instruction']['entitySelector']==expected['selector'];assert not q.get('failure')
                assert page.locator('#player').get_attribute('data-render-mode')=='map'
                speech=q['nativeUi'].get('speech');kind=page.locator('#in-game-panel').get_attribute('data-kind');pixels=sum(v>0 for v in canvas('#native-ui')[3::4])
                if build>=276:
                    assert kind=='bitmap-dialogue' and speech=={k:expected[k] for k in ('rectangle','glyphs','borderTiles')} and pixels>0,(kind,speech,pixels)
                else:assert kind=='dialogue' and not speech and pixels==0,(kind,speech,pixels)
                targets.append({'offset':expected['offset'],'selector':expected['selector'],'scene':q['world']['scene'],'textHash':expected['textHash'],'baseFrameHash':hash_bytes(bytes(canvas('#screen'))),'eventHash':stable(e),'worldHash':stable(q['world']),'scriptHash':stable(q['script']),'panelKind':kind,'speech':speech,'opaquePixels':pixels})
                print('target',build,targets[-1],flush=True)
            if len(targets)<len(witnesses):cont.click();confirmations+=1
        assert len(targets)==2,(len(targets),page.locator('#status').text_content())
        # Isolate a genuine CHNA2 panel from its original bytes, attached to
        # the current real map/lead to exercise the actual host input wiring.
        fixture=page.evaluate("""()=>{
          const s=globalThis.__scrollTestSession;
          const {inspectScript}=System.import('core/script/ChapterScripts');
          const i=inspectScript(s.resources.chapters.get(2),35687,1)[0].value;
          let event={kind:'dialogue',instruction:i,text:i.dialogue.text};
          globalThis.__scrollFixture={event,acks:0,reset(){event={...event};this.event=event}};
          Object.defineProperty(s,'event',{configurable:true,get:()=>event});
          s.advance=()=>{globalThis.__scrollFixture.acks++};
          document.querySelector('#game-ui').dispatchEvent(new Event('change'));
          return {offset:i.offset,opcode:i.opcode,text:i.dialogue.text};
        }""")
        assert fixture['offset']==35687 and fixture['opcode']==27
        assert hash_bytes(fixture['text'].encode())=='8a894751c6d23d8e1769ed25cb4252aad5105dce47be43230ccedcac4952e7cc'
        stages=[]
        def stage(n):
            q=issue();sp=q['nativeUi']['speech'];assert sp['stage']==n and sp['stages']==2,sp
            assert page.locator('#in-game-panel').get_attribute('data-speech-stage')==f'{n}/2'
            assert sp['glyphs']==[8,5][n-1]
            stages.append({'stage':n,'glyphs':sp['glyphs'],'eventHash':stable(q['event']),'worldHash':stable(q['world']),'scriptHash':stable(q['script']),'canvasHash':hash_bytes(bytes(canvas('#native-ui'))),'acks':page.evaluate('globalThis.__scrollFixture.acks')})
        stage(1);page.get_by_role('button',name='继续',exact=True).click();stage(2)
        assert stages[0]['acks']==stages[1]['acks']==0
        for key in ('eventHash','worldHash','scriptHash'):assert stages[0][key]==stages[1][key],key
        assert stages[0]['canvasHash']!=stages[1]['canvasHash']
        page.locator('#screen').focus();page.keyboard.press('Enter');assert page.evaluate('globalThis.__scrollFixture.acks')==1
        # New event identity resets the host cursor, even with identical text.
        page.evaluate("""()=>{globalThis.__scrollFixture.reset();document.querySelector('#game-ui').dispatchEvent(new Event('change'))}""")
        assert page.locator('#in-game-panel').get_attribute('data-speech-stage')=='1/2'
        # Mouse canvas acknowledgement shares the same intermediate gate.
        page.locator('#screen').click(position={'x':10,'y':10})
        assert page.locator('#in-game-panel').get_attribute('data-speech-stage')=='2/2'
        assert page.evaluate('globalThis.__scrollFixture.acks')==1
        # Turning native art off must restore the full readable fallback and
        # one ordinary acknowledgement; turning it back on restarts the view.
        page.locator('#game-ui').evaluate("e=>{e.value='legacy';e.dispatchEvent(new Event('change'))}")
        assert page.locator('#in-game-panel').get_attribute('data-speech-stage') is None
        assert page.locator('#dialogue').text_content()==fixture['text']
        page.get_by_role('button',name='继续',exact=True).click()
        assert page.evaluate('globalThis.__scrollFixture.acks')==2
        page.locator('#game-ui').evaluate("e=>{e.value='game';e.dispatchEvent(new Event('change'))}")
        assert page.locator('#in-game-panel').get_attribute('data-speech-stage')=='1/2'
        fixtureReport={'scope':'Injected real CHNA2 player panel in current natural map, acknowledgement stub, NOT natural trigger or DOS replay.', 'offset':fixture['offset'],'textHash':hash_bytes(fixture['text'].encode()),'stages':stages,'intermediateAcknowledgements':0,'finalAcknowledgement':1,'newEventResets':True,'canvasClickGate':True,'legacyFallback':True}
        page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors and not requests,(errors,requests)
        report={'scope':'Real original ZIP and title; normal opening buttons through two selected-entity map dialogue events; not DOS or full natural chain.', 'build':build,'titleHash':title,'confirmations':confirmations,'targets':targets,'pageErrors':errors,'networkRequests':requests,'mobileViewportNoOverflow':True,'isolatedScrollFixture':fixtureReport}
        result.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    finally:b.close()
