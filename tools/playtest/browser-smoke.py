"""Actual standalone UI smoke, no historical raster oracle."""
import argparse, base64, hashlib, json, os, shutil, sys, traceback
from pathlib import Path

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('player',type=Path);ap.add_argument('game',type=Path)
    ap.add_argument('checkpoint',type=Path);ap.add_argument('out',type=Path)
    ap.add_argument('--archive',type=Path);ap.add_argument('--chromium',type=Path)
    ap.add_argument('--inline',action='store_true',help='Use page.set_content in environments blocking file URLs; record reduced scope')
    a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=False)
    result={'scope':'Actual file UI; same-state visual stability, save/load and normal field clock; no DOS pixel oracle','checks':{},'pageErrors':[],'networkRequests':[]}
    from playwright.sync_api import sync_playwright,expect
    with sync_playwright() as p:
        exe=str(a.chromium) if a.chromium else os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('chromium-browser') or shutil.which('google-chrome')
        kwargs={'headless':True,'args':['--disable-dev-shm-usage']}
        if os.name!='nt':kwargs['args'].append('--no-sandbox')
        if exe:kwargs['executable_path']=exe
        browser=p.chromium.launch(**kwargs)
        page=browser.new_page(viewport={'width':1100,'height':900},accept_downloads=True)
        errors=result['pageErrors'];requests=result['networkRequests']
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('dialog',lambda d:d.accept())
        def block(r):
            requests.append(r.request.url);r.abort()
        page.route('http://**/*',block);page.route('https://**/*',block)
        def canvas():
            rgba=base64.b64decode(page.locator('#screen').evaluate("""c=>{const d=c.getContext('2d').getImageData(0,0,320,200).data;let s='';for(let i=0;i<d.length;i+=8192)s+=String.fromCharCode(...d.subarray(i,i+8192));return btoa(s)}"""),validate=True)
            assert len(rgba)==256000
            return hashlib.sha256(rgba).hexdigest()
        def load(file):
            page.locator('#checkpoint-file').set_input_files(str(file.resolve()))
            expect(page.locator('#checkpoint-status')).to_contain_text('已读取进度',timeout=30000)
            expect(page.locator('#save-progress')).to_be_enabled(timeout=30000)
        def save(name):
            expect(page.locator('#save-progress')).to_be_enabled(timeout=30000)
            with page.expect_download(timeout=30000) as d:
                page.locator('#save-progress').click()
            file=a.out/name;d.value.save_as(str(file));return file.read_bytes().rstrip(b'\r\n')
        try:
            result['documentMode']='inline' if a.inline else 'file-url'
            if a.inline:page.set_content(a.player.read_text(encoding='utf-8'),wait_until='load')
            else:page.goto(a.player.resolve().as_uri(),wait_until='load')
            if a.archive:page.locator('#zip').set_input_files(str(a.archive.resolve()))
            else:page.locator('#folder').set_input_files(str(a.game.resolve()))
            expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=180000)
            result['checks']['original_title']=True
            result['build']=page.locator('#build-version').get_attribute('data-build')
            result['titleRgba']=canvas()
            # Actual file import freezes the field. Capture actual downloads,
            # without comparing to any historical engine's rendering.
            text=a.checkpoint.read_bytes().rstrip(b'\r\n')
            load(a.checkpoint);pixels=canvas()
            assert save('first.json')==text
            page.wait_for_timeout(360);assert canvas()==pixels
            assert save('paused.json')==text
            result['checks']['paused_stable']=True
            load(a.checkpoint);assert canvas()==pixels and save('reloaded.json')==text
            result['checks']['roundtrip']=True
            # Resume normal host clock, rather than calling an internal tick.
            expect(page.locator('#pause')).to_contain_text('继续')
            page.locator('#pause').click()
            page.wait_for_timeout(520)
            page.locator('#pause').click()
            expect(page.locator('#save-progress')).to_be_enabled(timeout=15000)
            resumed=save('resumed.json')
            before=json.loads(text)['payload'];after=json.loads(resumed)['payload']
            assert after['frames']>before['frames'],(before['frames'],after['frames'])
            result['checks']['normal_clock']=True
            result['frames']=[before['frames'],after['frames']]
            load(a.out/'resumed.json')
            assert save('resumed-reloaded.json')==resumed
            result['checks']['resumed_roundtrip']=True
            page.set_viewport_size({'width':390,'height':844})
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            result['checks']['mobile_layout']=True
            assert not errors and not requests,(errors,requests)
            result['status']='PASS'
        except BaseException:
            result['status']='FAIL';result['error']=traceback.format_exc()
            try:page.screenshot(path=str(a.out/'failure.png'),full_page=True)
            except Exception:pass
            try:
                result['ui']={i:page.locator('#'+i).text_content(timeout=1000) for i in ['status','load-status','checkpoint-status','notice','dialogue'] if page.locator('#'+i).count()}
            except Exception:pass
            raise
        finally:
            (a.out/'browser.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
            browser.close()
if __name__=='__main__':main()
