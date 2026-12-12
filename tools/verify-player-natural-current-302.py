"""Real standalone file UI for the natural prefix's six checkpoints.
Usage: python tools/verify-player-natural-current-302.py PLAYER CHS.zip PREFIX_DIR REPORT
Does not play the natural route in the browser or inject any state into a session.
"""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,prefix,out=map(Path,sys.argv[1:5])
sha=lambda b:hashlib.sha256(b).hexdigest()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 try:
  page=b.new_page(viewport={'width':1100,'height':900},accept_downloads=True);errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
  def route(r):requests.append(r.request.url);r.abort()
  page.route('http://**/*',route);page.route('https://**/*',route)
  page.set_content(html.read_text(encoding='utf-8'),wait_until='load')
  expect(page.locator('#build-version')).to_have_attribute('data-build','299')
  page.locator('#zip').set_input_files(str(archive.resolve()));expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
  status=page.locator('#checkpoint-status');inp=page.locator('#checkpoint-file');save=page.locator('#save-progress')
  def canvas():return sha(bytes(page.locator('#screen').evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")))
  def load(file):
   inp.set_input_files(str(file.resolve()));expect(status).to_contain_text('已读取进度',timeout=30000);expect(inp).to_have_value('')
  def export():
   expect(save).to_be_enabled()
   with page.expect_download(timeout=30000) as d:save.evaluate('e=>e.click()')
   return Path(d.value.path()).read_bytes().rstrip(b'\n')
  title=canvas();assert title=='164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362',title
  rows=[]
  for name in ('opening','base','items','supply','street','plot'):
   file=prefix/f'{name}.json.checkpoint';text=file.read_bytes().rstrip(b'\n');q=json.loads(text)['payload']
   load(file);pixels=canvas();assert export()==text
   page.wait_for_timeout(160);assert canvas()==pixels
   load(file);assert canvas()==pixels and export()==text
   rows.append(dict(stage=name,scene=q['state']['entryId'],frame=q['frames'],checkpoint=sha(text),rgba=pixels,roundtrip=True,pausedStable=True));print(rows[-1],flush=True)
  assert not errors and not requests,(errors,requests)
  out.write_text(json.dumps({'scope':'Real standalone file import/export for six actual natural prefix checkpoints; no browser cold-start or battle claim.','build':299,'titleHash':title,'rows':rows,'pageErrors':errors,'networkRequests':requests,'playerSha256':sha(html.read_bytes())},ensure_ascii=False,indent=2)+'\n')
 finally:b.close()
