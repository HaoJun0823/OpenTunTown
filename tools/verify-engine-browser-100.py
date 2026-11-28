from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import sys, os
if len(sys.argv)!=3: raise SystemExit("Usage: python tools/verify-engine-browser-100.py /path/to/player.html /path/to/CHS.zip")
html, archive = map(Path,sys.argv[1:])
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page()
 errors=[]; requests=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('request',lambda r:requests.append(r.url) if r.url.startswith(('http:','https:')) else None)
 page.set_content(html.read_text(encoding='utf-8'),wait_until='load')
 page.set_input_files('#zip',{'name':'invalid.zip','mimeType':'application/zip','buffer':b'bad'})
 expect(page.locator('#folder')).to_be_enabled(timeout=10000)
 expect(page.locator('#boot')).to_be_disabled()
 print('invalid zip:',page.locator('#status').inner_text(),flush=True)
 page.set_input_files('#zip',str(archive.resolve()))
 expect(page.locator('#boot')).to_be_enabled(timeout=45000)
 print('loaded:',page.locator('#status').inner_text(),flush=True)
 page.select_option('#rooms','202')
 page.click('#diagnostic')
 page.get_by_role('button',name='→',exact=True).click()
 expect(page.locator('#status')).to_contain_text('场景 201')
 page.get_by_role('button',name='更新一帧',exact=True).click()
 expect(page.locator('#status')).to_contain_text('普通帧 1')
 print('ordered region: 202 -> 264 -> 201, frame 1',flush=True)
 page.select_option('#rooms','1132')
 page.click('#diagnostic')
 page.get_by_role('button',name='←',exact=True).click()
 expect(page.locator('#status')).to_contain_text('场景 1133')
 page.get_by_role('button',name='→',exact=True).click()
 expect(page.locator('#status')).to_contain_text('场景 1132')
 page.click('#boot')
 expect(page.locator('#status')).to_contain_text('原影片 V0056')
 page.get_by_role('button',name='连续播放（预览）',exact=True).click()
 expect(page.locator('#screen-dialogue')).to_be_visible(timeout=30000)
 expect(page.locator('#screen-dialogue')).to_contain_text('冒險展開')
 expect(page.locator('#screen-dialogue')).to_contain_text('繼續旅程')
 expect(page.locator('#status')).to_contain_text('原屏幕文字预览')
 assert page.locator('#actions button').count()==0
 # Hash the actual native canvas (not the browser's approximated text overlay).
 import hashlib
 rgba=page.locator('#screen').evaluate("(c)=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")
 digest=hashlib.sha256(bytes(rgba)).hexdigest()
 assert digest=='164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362',digest
 print('boot: 95 movie frames, original title image and two read-only menu lines; canvas sha256',digest,flush=True)
 # Switching back to a diagnostic room clears the title overlay.
 page.select_option('#rooms','200')
 page.click('#diagnostic')
 expect(page.locator('#screen-dialogue')).to_be_hidden()
 expect(page.locator('#status')).to_contain_text('场景 200')
 print('pageerrors:',errors,'network:',requests,flush=True)
 assert not errors and not requests
 b.close()
