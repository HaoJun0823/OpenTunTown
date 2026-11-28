from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import sys, os
if len(sys.argv)!=3: raise SystemExit("Usage: python tools/verify-engine-browser-104.py /path/to/player.html /path/to/CHS.zip")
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
 expect(page.get_by_role('button',name='冒險展開',exact=True)).to_be_enabled()
 expect(page.get_by_role('button',name='繼續旅程',exact=True)).to_be_disabled()
 expect(page.locator('#status')).to_contain_text('已提交脚本 2')
 import hashlib
 rgba=page.locator('#screen').evaluate("(c)=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")
 digest=hashlib.sha256(bytes(rgba)).hexdigest()
 assert digest=='164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362',digest
 page.get_by_role('button',name='冒險展開',exact=True).click()
 expect(page.locator('#status')).to_contain_text('已提交脚本 3')
 expect(page.locator('#screen-dialogue')).to_be_hidden()
 # Drive actual buttons in bounded chunks. No VM hooks or direct state injection.
 for chunk in range(80):
  if '原影片 V0007' in page.locator('#status').inner_text():break
  page.evaluate('''() => {
    for(let i=0;i<8;i++){
      const b=[...document.querySelectorAll('#actions button')].find(x=>x.textContent==='继续');
      if(!b)break;b.click();
    }
  }''')
 else: raise AssertionError(page.locator('#status').inner_text())
 expect(page.locator('#status')).to_contain_text('时间 10:31')
 expect(page.locator('#status')).to_contain_text('原影片 V0007')
 # Drive the same public controls through the entire intro, stopping before
 # the native confirmation. Keep every movie/frame render and world sweep.
 for chunk in range(180):
  if page.get_by_role('button',name='确认面板',exact=True).count():break
  result=page.evaluate('''() => {
    let n=0;
    for(;n<32;n++){
      const b=[...document.querySelectorAll('#actions button')].find(x=>
        ['继续','下一影片帧','下一图像帧'].includes(x.textContent));
      if(!b)break;b.click();
    }
    return n;
  }''')
  if not result: raise AssertionError(page.locator('#status').inner_text())
  if chunk%20==0: print('intro batch',chunk,flush=True)
 else:raise AssertionError(page.locator('#status').inner_text())
 expect(page.locator('#status')).to_contain_text('场景 8')
 expect(page.locator('#status')).to_contain_text('已提交脚本 3')
 panel_rgba=page.locator('#screen').evaluate("(c)=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")
 panel_digest=hashlib.sha256(bytes(panel_rgba)).hexdigest()
 assert panel_digest=='084916bd2831a5962c595ac0abfbce96314544648db961d1011bacf323cf13d4',panel_digest
 print('panel canvas sha256:',panel_digest,flush=True)
 expect(page.get_by_role('button',name='连续更新（预览）',exact=True)).to_have_count(0)
 page.get_by_role('button',name='确认面板',exact=True).click()
 expect(page.locator('#status')).to_contain_text('已提交脚本 4')
 expect(page.locator('#status')).to_contain_text('普通帧 0')
 # First ordinary frame, then choose three actual visible NPCs.
 page.get_by_role('button',name='更新一帧',exact=True).click()
 expect(page.locator('#status')).to_contain_text('普通帧 1')
 canvas=page.locator('#screen')
 bounds=canvas.bounding_box()
 def native_click(x,y,button='left'):
  canvas.click(position={'x':(x+0.5)*bounds['width']/320,'y':(y+0.5)*bounds['height']/200},button=button)
 native_click(20,100)
 expect(page.locator('#status')).to_contain_text('已提交脚本 4')
 expect(page.locator('#status')).to_contain_text('普通帧 1')
 for x,y,count,lines in [(200,80,5,1),(270,90,6,2),(310,60,7,2)]:
  native_click(x,y)
  for _ in range(lines):page.get_by_role('button',name='继续',exact=True).click()
  expect(page.locator('#status')).to_contain_text('已提交脚本 '+str(count))
  page.get_by_role('button',name='更新一帧',exact=True).click()
 expect(page.locator('#status')).to_contain_text('普通帧 4')
 before=canvas.evaluate("(c)=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")
 native_click(184,126,'right')
 expect(page.locator('#status')).to_contain_text('普通帧 5')
 after=canvas.evaluate("(c)=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")
 assert before!=after
 page.get_by_role('button',name='←',exact=True).click()
 expect(page.locator('#status')).to_contain_text('普通帧 6')
 print('natural boot -> ref500 -> 3 native pointer conversations -> right-click and keyboard/cardinal movement',flush=True)
 # Native face scan: one miss, then four-tile contact to slot35.
 for label in ['→']*4+['↑']:
  page.get_by_role('button',name=label,exact=True).click()
 expect(page.locator('#status')).to_contain_text('普通帧 11')
 page.locator('#screen').focus()
 page.keyboard.press('Space')
 expect(page.locator('#status')).to_contain_text('已提交脚本 7')
 expect(page.locator('#status')).to_contain_text('普通帧 11')
 page.get_by_role('button',name='更新一帧',exact=True).click()
 for _ in range(2):page.get_by_role('button',name='↑',exact=True).click()
 page.locator('#screen').focus()
 page.keyboard.press('Space')
 page.get_by_role('button',name='继续',exact=True).click()
 expect(page.locator('#status')).to_contain_text('已提交脚本 8')
 expect(page.locator('#status')).to_contain_text('普通帧 14')
 page.get_by_role('button',name='更新一帧',exact=True).click()
 expect(page.locator('#status')).to_contain_text('普通帧 15')
 print('native Space contact completed original ref618',flush=True)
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
 # Switching back to a diagnostic room clears the title overlay.
 page.select_option('#rooms','200')
 page.click('#diagnostic')
 expect(page.locator('#screen-dialogue')).to_be_hidden()
 expect(page.locator('#status')).to_contain_text('场景 200')
 print('pageerrors:',errors,'network:',requests,flush=True)
 assert not errors and not requests
 b.close()
