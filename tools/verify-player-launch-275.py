"""Browser smoke test: real ZIP import, bad ZIP recovery and original title.
Usage: python tools/verify-player-launch-275.py player.html CHS.zip result.json
No VM injection, external requests, source assets or screenshots exported.
"""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,result=map(Path,sys.argv[1:4])
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    try:
        page=browser.new_page(viewport={'width':1100,'height':900},accept_downloads=True)
        errors=[];requests=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        def route(r):requests.append(r.request.url);r.abort()
        page.route('http://**/*',route);page.route('https://**/*',route)
        page.set_content(html.read_text(encoding='utf-8'),wait_until='load')
        expect(page.locator('#build-version')).to_contain_text('BUILD 275')
        expect(page.locator('#loader')).to_be_visible()
        page.locator('#zip').set_input_files({'name':'invalid.zip','mimeType':'application/zip','buffer':b'bad'})
        expect(page.locator('#load-status')).to_contain_text('载入失败',timeout=15000)
        expect(page.locator('#zip')).to_be_enabled()
        page.locator('#zip').set_input_files(str(archive.resolve()))
        expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
        expect(page.get_by_role('button',name='继续旅程（读取本地进度）')).to_be_enabled()
        assert page.locator('#player').get_attribute('data-phase')=='menu'
        assert page.locator('#notice').is_hidden()
        title=hashlib.sha256(bytes(page.locator('#screen').evaluate("(c)=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)"))).hexdigest()
        assert title=='164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362',title
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors and not requests,(errors,requests)
        report={'scope':'Real local ZIP import, original title and portrait browser viewport smoke only; no mobile device or new dialogue route.', 'build':275,'invalidZipRecovery':True,'zipImport':True,'titleHash':title,'mobileViewportNoOverflow':True,'pageErrors':errors,'networkRequests':requests}
        result.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        print('PASS',json.dumps(report,ensure_ascii=False),flush=True)
    finally:browser.close()
