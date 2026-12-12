"""Normal title click and real opening dialogue, no VM hooks or save injection.
Usage: python tools/verify-player-speech-anchor-276.py player.html CHS.zip natural.json report.json build
Run for both 275 and 276, then compare target text/base frame/state digests.
"""
import hashlib,json,os,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,natural,result=map(Path,sys.argv[1:5]);build=int(sys.argv[5]);assert build in (275,276,277)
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
            cont.click();confirmations+=1
        assert len(targets)==2,(len(targets),page.locator('#status').text_content())
        page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors and not requests,(errors,requests)
        report={'scope':'Real original ZIP and title; normal opening buttons through two selected-entity map dialogue events; not DOS or full natural chain.', 'build':build,'titleHash':title,'confirmations':confirmations,'targets':targets,'pageErrors':errors,'networkRequests':requests,'mobileViewportNoOverflow':True}
        result.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    finally:b.close()
