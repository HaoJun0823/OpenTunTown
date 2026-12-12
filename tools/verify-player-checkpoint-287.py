"""Standalone browser smoke regression using a genuine natural-opening checkpoint.
No session injection, audio-device claim, or natural browser battle claim."""
import hashlib, json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
html, archive, opening, prior, out = map(Path,sys.argv[1:6])
sha=lambda b:hashlib.sha256(b).hexdigest()
base=json.loads(prior.read_text())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 try:
  page=b.new_page(viewport={'width':1100,'height':900},accept_downloads=True)
  errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('dialog',lambda d:d.accept())
  def route(r):requests.append(r.request.url);r.abort()
  page.route('http://**/*',route);page.route('https://**/*',route)
  page.set_content(html.read_text(encoding='utf-8'),wait_until='load')
  expect(page.locator('#build-version')).to_have_attribute('data-build','287')
  page.locator('#zip').set_input_files(str(archive.resolve()))
  expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
  def canvas():return sha(bytes(page.locator('#screen').evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")))
  title=canvas();assert title=='164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362',title
  status=page.locator('#checkpoint-status');inp=page.locator('#checkpoint-file');save=page.locator('#save-progress')
  original=opening.read_bytes().rstrip(b'\n')
  def load():
   inp.set_input_files(str(opening.resolve()));expect(status).to_contain_text('已读取进度',timeout=30000);expect(inp).to_have_value('')
  def export():
   expect(save).to_be_enabled()
   with page.expect_download(timeout=30000) as d:save.evaluate('e=>e.click()')
   return Path(d.value.path()).read_bytes().rstrip(b'\n')
  load();assert export()==original
  pixels=canvas();assert pixels==base['openingRgba'],(pixels,base['openingRgba']);assert sha(original)==base['openingSha256']
  page.wait_for_timeout(200);assert canvas()==pixels
  load();assert export()==original and canvas()==pixels
  assert not errors and not requests,(errors,requests)
  out.write_text(json.dumps({'scope':'Actual 287 standalone HTML title/import/export smoke test using freshly generated natural-opening checkpoint, with 286 pixel and checkpoint comparison. No session injection or audio playback claim.','build':287,'titleHash':title,'openingSha256':sha(original),'openingRgba':pixels,'openingImportExport':True,'repeatImportEqual':True,'pausedStable':True,'pageErrors':errors,'networkRequests':requests,'playerSha256':sha(html.read_bytes())},indent=2)+'\n')
  print(out.read_text())
 finally:b.close()
