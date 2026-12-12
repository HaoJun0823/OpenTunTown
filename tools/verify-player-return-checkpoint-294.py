"""Batch294 actual checkpoint file UI: candidate ORC16, natural ORC1 and invalid active path.
All fixtures remain local; no browser injection. Arguments: html CHS.zip candidate opening bad report."""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,post,opening,bad,out=map(Path,sys.argv[1:7])
def sha(data):return hashlib.sha256(data).hexdigest()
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
  expect(page.locator('#build-version')).to_have_attribute('data-build','294')
  page.locator('#zip').set_input_files(str(archive.resolve()))
  expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
  status=page.locator('#checkpoint-status');inp=page.locator('#checkpoint-file');save=page.locator('#save-progress')
  def canvas():return sha(bytes(page.locator('#screen').evaluate("c=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")))
  def load(file,valid):
   inp.set_input_files(str(file.resolve()))
   expect(status).to_contain_text('已读取进度' if valid else '读取失败',timeout=30000)
   expect(inp).to_have_value('')
  def export():
   expect(save).to_be_enabled()
   with page.expect_download(timeout=30000) as d:save.evaluate('e=>e.click()')
   return Path(d.value.path()).read_bytes().rstrip(b'\n')
  title=canvas();assert title=='164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362',title
  # A real transaction checkpoint, then a deliberately malformed native-path
  # save. The current paused state and canvas must survive import rejection.
  load(post,True);postText=post.read_bytes().rstrip(b'\n');a=export();assert a==postText
  postPixels=canvas();page.wait_for_timeout(160);assert canvas()==postPixels
  load(bad,False);assert 'past terminator' in (status.text_content() or '')
  assert canvas()==postPixels and export()==postText
  # Repeated import of a genuine old checkpoint with active native paths.
  load(opening,True);openText=opening.read_bytes().rstrip(b'\n');assert export()==openText
  openingPixels=canvas();page.wait_for_timeout(160);assert canvas()==openingPixels
  load(post,True);assert export()==postText and canvas()==postPixels
  assert not errors and not requests,(errors,requests)
  out.write_text(json.dumps({'scope':'Actual standalone HTML import/export UI with locally generated isolated ORC16 return-candidate continuation checkpoint and natural opening checkpoint; no injected session and no natural browser battle claim.',
    'build':294,'titleHash':title,'postSha256':sha(postText),'openingSha256':sha(openText),'postRgba':postPixels,'openingRgba':openingPixels,
    'realPostImportExport':True,'oldActivePathImportExport':True,'corruptionRejected':True,'failedLoadPreservedStateAndCanvas':True,'repeatImportEqual':True,'pausedStable':True,
    'pageErrors':errors,'networkRequests':requests,'playerSha256':sha(html.read_bytes())},indent=2)+'\n')
  print(out.read_text())
 finally:b.close()
