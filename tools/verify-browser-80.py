import json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path('/mnt/data')
def saved(name):return json.loads((root/f'OpenTunTown-campaign-v4-{name}-73.json').read_text())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(accept_downloads=True)
 errors=[];http=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('request',lambda r:http.append(r.url) if r.url.startswith(('http:','https:')) else None)
 page.set_content((root/'OpenTunTown-scene-demo-80.html').read_text(),wait_until='load',timeout=30000)
 page.locator('#install-zip').set_input_files(str(root/'CHS.zip'),timeout=60000)
 page.wait_for_function("!document.querySelector('#import-checkpoint').disabled",timeout=120000)
 page.locator('#import-checkpoint').set_input_files(str(root/'OpenTunTown-campaign-v4-chick-return-72.json'))
 page.locator('#post73-start').wait_for(timeout=240000)
 def click(sel):
  assert page.locator(sel).is_enabled(),sel
  page.locator(sel).evaluate('(e)=>e.click()',timeout=240000)
 def export():
  with page.expect_download(timeout=15000) as d:page.locator('#export-checkpoint').evaluate('(e)=>e.click()')
  return json.loads(Path(d.value.path()).read_text())
 def portal(dest):
  click('#post67-portal-'+str(dest))
  assert f'场景 {dest} ·' in page.locator('#post66-residence').inner_text(),page.locator('#campaign-note').inner_text()
 def native_click(x,y):
  canvas=page.locator('#screen');canvas.scroll_into_view_if_needed();r=canvas.bounding_box()
  assert r
  page.mouse.click(r['x']+(x+0.5)*r['width']/320,r['y']+(y+0.5)*r['height']/200)
 assert export()==json.loads((root/'OpenTunTown-campaign-v4-chick-return-72.json').read_text())
 click('#post73-start');portal(307);portal(340);portal(353)
 before=export()
 native_click(20,20);assert export()==before
 native_click(192,152)
 assert '伊羅娜' in page.locator('#post73-menu').inner_text(),page.locator('#campaign-note').inner_text()
 click('#post73-choice-0');click('#post73-choice-0');click('#post73-choice-0')
 assert '數字不能一樣' in page.locator('#post73-menu').inner_text()
 assert export()==before
 click('#post73-cancel');assert export()==before
 native_click(192,152)
 choices=[0,0,1,2,0,3,7,0]
 for i,v in enumerate(choices):
  click('#post73-choice-'+str(v))
  if i==3:assert '0Ａ1Ｂ' in page.locator('#post73-menu').inner_text()
  if i<7:assert export()==before
 assert '得到消毒水一瓶' in page.locator('#post73-guess').inner_text(),page.locator('#campaign-note').inner_text()
 assert export()==saved('ilona-prize')
 native_click(192,152);assert export()==saved('ilona-prize')
 click('#post73-combine')
 assert '消毒水炸彈' in page.locator('#post73-combination').inner_text()
 assert export()==saved('disinfectant-combination')
 assert page.locator('#post73-combine').count()==0
 portal(354);portal(341)
 final=export();assert final==saved('grass-road')
 page.locator('#import-checkpoint').set_input_files({'name':'grass-road-v4.json','mimeType':'application/json','buffer':json.dumps(final).encode()})
 page.wait_for_function("document.querySelector('#save-status').textContent.includes('V4 已恢复')",timeout=240000)
 assert '341' in page.locator('#post66-residence').inner_text()
 assert 'type17' in page.locator('#post66-residence').inner_text()
 assert '消毒水炸彈' in page.locator('#post73-combination').inner_text()
 assert export()==final
 assert not errors,errors
 assert not http,http
 print('RESULT',json.dumps(dict(operations=len(final['operations']),oldImport=True,portals=5,actualMenuChoices=8,duplicateDigitRejected=True,cancelUnchanged=True,wrongGuessFeedback=True,originalPrize=True,originalCombination=True,threeCheckpoints=True,roundtrip=True,pageErrors=errors,httpRequests=http),ensure_ascii=False),flush=True)
 b.close()
