"""Real standalone import/export UI across mixed and finale diagnostic checkpoints.
Args: html CHS.zip mixed-report.json mixed.checkpoint finale-report.json finale.checkpoint output.json.
No session injection. Original resources and checkpoints stay local."""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,mixed_report,mixed_checkpoint,final_report,final_checkpoint,out=map(Path,sys.argv[1:8])
expected_build=next((v.split("=",1)[1] for v in sys.argv[8:] if v.startswith("--build=")),"298")
sha=lambda x:hashlib.sha256(x).hexdigest()
mixed=json.loads(mixed_report.read_text())['rows'][0]
final=json.loads(final_report.read_text())
assert mixed['passed'] and mixed['native'] and final['final']['roundtrip'] and final['phase']=='field'
rows=[(mixed_checkpoint,mixed['checkpoint'],'mixed-ORC16'),(final_checkpoint,final['final']['checkpointSha256'],'finale-ORC62-63')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 try:
  page=b.new_page(viewport={'width':1100,'height':900},accept_downloads=True);errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
  def route(r):requests.append(r.request.url);r.abort()
  page.route('http://**/*',route);page.route('https://**/*',route)
  page.set_content(html.read_text(encoding='utf-8'),wait_until='load');expect(page.locator('#build-version')).to_have_attribute('data-build',expected_build)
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
  result=[]
  for file,expected,label in rows:
   text=file.read_bytes().rstrip(b'\n');assert sha(text)==expected
   load(file);pixels=canvas();assert export()==text
   page.wait_for_timeout(160);assert canvas()==pixels
   load(file);assert canvas()==pixels and export()==text
   result.append(dict(label=label,checkpoint=sha(text),rgba=pixels,roundtrip=True,pausedStable=True));print(result[-1],flush=True)
  assert not errors and not requests,(errors,requests)
  out.write_text(json.dumps({'scope':'Actual standalone file UI, mixed and finale original-resource diagnostic checkpoints, no natural browser battle claim.','build':int(expected_build),'titleHash':title,'rows':result,'pageErrors':errors,'networkRequests':requests,'playerSha256':sha(html.read_bytes())},ensure_ascii=False,indent=2)+'\n')
 finally:b.close()
