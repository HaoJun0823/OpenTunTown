"""Actual standalone file UI for frozen natural continuation checkpoints.
Usage: python tools/verify-player-natural-continuation-305.py PLAYER CHS.zip DIR REPORT [INDEX]
Uses isolated worker processes, bounded to five checkpoints each. Does not
play the route in the browser or inject game state into a session.
"""
import base64, hashlib, json, os, subprocess, sys, tempfile
from pathlib import Path
html,archive,prefix,out=map(Path,sys.argv[1:5])
index=Path(sys.argv[5]) if len(sys.argv)>5 else Path(__file__).resolve().parent.parent/'docs/validation/natural-current-continuation-305.json'
ledger=json.loads(index.read_text());expected=ledger['checkpoints']
assert expected and len(set(e['stage'] for e in expected))==len(expected)
sha=lambda b:hashlib.sha256(b).hexdigest()
titleHash='164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362'
if len(sys.argv)==8 and sys.argv[6]=='--worker':
 from playwright.sync_api import sync_playwright,expect
 start=int(sys.argv[7]);assert start>=0 and start%5==0 and start<len(expected)
 group=expected[start:start+5];rows=[]
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  try:
   page=b.new_page(viewport={'width':1100,'height':900},accept_downloads=True);errors=[];requests=[]
   page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
   def route(r):requests.append(r.request.url);r.abort()
   page.route('http://**/*',route);page.route('https://**/*',route)
   page.set_content(html.read_text(encoding='utf-8'),wait_until='load')
   expect(page.locator('#build-version')).to_have_attribute('data-build',str(ledger['playerBuild']))
   page.locator('#zip').set_input_files(str(archive.resolve()));expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=120000)
   status=page.locator('#checkpoint-status');inp=page.locator('#checkpoint-file');save=page.locator('#save-progress')
   # Avoid transmitting 256000 individual JS numbers in each capture.
   def canvas():
    encoded=page.locator('#screen').evaluate("c=>{const d=c.getContext('2d').getImageData(0,0,320,200).data;let s='';for(let i=0;i<d.length;i+=8192)s+=String.fromCharCode(...d.subarray(i,i+8192));return btoa(s)}")
    rgba=base64.b64decode(encoded,validate=True);assert len(rgba)==320*200*4;return sha(rgba)
   def load(file):
    inp.set_input_files(str(file.resolve()));expect(status).to_contain_text('已读取进度',timeout=30000);expect(inp).to_have_value('')
   def export():
    expect(save).to_be_enabled()
    with page.expect_download(timeout=30000) as d:save.evaluate('e=>e.click()')
    result=Path(d.value.path()).read_bytes().rstrip(b'\n');d.value.delete();return result
   title=canvas();assert title==titleHash,title
   for e in group:
    name=e['stage'];assert Path(e['filename']).name==e['filename']
    file=prefix/e['filename'];text=file.read_bytes().rstrip(b'\n');q=json.loads(text)['payload']
    assert sha(text)==e['checkpointSha256'] and q['state']['entryId']==e['scene'] and q['frames']==e['frame'] and q['script']['money']==e['money'] and q['state']['randomCursor']==e['rng']
    load(file);pixels=canvas();assert export()==text
    page.wait_for_timeout(160);assert canvas()==pixels
    load(file);assert canvas()==pixels and export()==text
    rows.append(dict(stage=name,scene=q['state']['entryId'],frame=q['frames'],checkpoint=sha(text),rgba=pixels,roundtrip=True,pausedStable=True));print(rows[-1],flush=True)
   assert not errors and not requests,(errors,requests)
   out.write_text(json.dumps(dict(start=start,count=len(group),build=ledger['playerBuild'],titleHash=title,rows=rows,pageErrors=errors,networkRequests=requests,playerSha256=sha(html.read_bytes())),indent=2)+'\n')
  finally:b.close()
else:
 assert len(sys.argv) in (5,6),'Unexpected worker arguments'
 groups=[];rows=[];playerHash=sha(html.read_bytes())
 with tempfile.TemporaryDirectory(prefix='natural305-browser-',dir=out.parent) as temp:
  for start in range(0,len(expected),5):
   result=Path(temp)/f'{start}.json'
   subprocess.run([sys.executable,str(Path(__file__).resolve()),str(html.resolve()),str(archive.resolve()),str(prefix.resolve()),str(result),str(index.resolve()),'--worker',str(start)],check=True)
   g=json.loads(result.read_text());assert g['start']==start and g['count']==len(expected[start:start+5])
   assert g['titleHash']==titleHash and g['build']==ledger['playerBuild'] and g['playerSha256']==playerHash
   assert not g['pageErrors'] and not g['networkRequests']
   assert [r['stage'] for r in g['rows']]==[r['stage'] for r in expected[start:start+5]]
   rows.extend(g.pop('rows'));groups.append(g);print('Completed isolated group:',start,g['count'],flush=True)
 assert [r['stage'] for r in rows]==[r['stage'] for r in expected]
 out.write_text(json.dumps({'scope':'Real standalone file import/export for actual natural continuation checkpoints in isolated Python/Chromium worker groups; no browser cold-start or battle claim.','build':ledger['playerBuild'],'titleHash':titleHash,'rows':rows,'groups':groups,'pageErrors':[],'networkRequests':[],'playerSha256':playerHash},ensure_ascii=False,indent=2)+'\n')
