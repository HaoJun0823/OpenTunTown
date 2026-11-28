from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import sys, os
if len(sys.argv)!=3: raise SystemExit("Usage: python tools/verify-engine-browser-bump-104.py /path/to/player.html /path/to/CHS.zip")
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
 page.select_option('#rooms','152')
 page.click('#diagnostic')
 page.get_by_role('button',name='↑',exact=True).click()
 for _ in range(100):
  if not page.get_by_role('button',name='继续',exact=True).count():break
  page.get_by_role('button',name='继续',exact=True).click()
 expect(page.locator('#status')).to_contain_text('已提交脚本 1')
 page.get_by_role('button',name='更新一帧',exact=True).click()
 expect(page.locator('#status')).to_contain_text('普通帧 1')
 print('diagnostic automatic field18 contact completed',flush=True)

 print('pageerrors:',errors,'network:',requests,flush=True)
 assert not errors and not requests
 b.close()
