import json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path('/mnt/data')
def saved(name):return json.loads((root/f'OpenTunTown-campaign-v4-{name}-72.json').read_text())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(accept_downloads=True)
 errors=[];http=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('request',lambda r:http.append(r.url) if r.url.startswith(('http:','https:')) else None)
 page.set_content((root/'OpenTunTown-scene-demo-72.html').read_text(),wait_until='load',timeout=30000)
 page.locator('#install-zip').set_input_files(str(root/'CHS.zip'),timeout=60000)
 page.wait_for_function("!document.querySelector('#import-checkpoint').disabled",timeout=120000)
 page.locator('#import-checkpoint').set_input_files(str(root/'OpenTunTown-campaign-v4-museum-return-71.json'))
 page.locator('#post72-start').wait_for(timeout=240000)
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
 assert export()==json.loads((root/'OpenTunTown-campaign-v4-museum-return-71.json').read_text())
 click('#post72-start');portal(306)
 assert '4次调度' in page.locator('#post72-chick').inner_text()
 click('#post72-wait28')
 assert '21步' in page.locator('#post72-chick').inner_text()
 before=export();native_click(20,20);assert export()==before
 native_click(60,155)
 assert '记录126' in page.locator('#post71-quest').inner_text(),page.locator('#campaign-note').inner_text()
 assert export()==saved('chick-captured')
 native_click(60,155);assert export()==saved('chick-captured')
 portal(308);portal(305);portal(329)
 assert '归还多多' in page.locator('#post72-deliver').inner_text()
 before=export();native_click(239,135);assert export()==before
 native_click(175,145)
 assert '我送你一瓶阿摩尼亞' in page.locator('#post72-reward').inner_text(),page.locator('#campaign-note').inner_text()
 assert '已交付' in page.locator('#post71-quest').inner_text()
 assert export()==saved('chick-reward')
 native_click(175,145);assert export()==saved('chick-reward')
 portal(331);portal(328)
 final=export();assert final==saved('chick-return')
 page.locator('#import-checkpoint').set_input_files({'name':'chick-return-v4.json','mimeType':'application/json','buffer':json.dumps(final).encode()})
 page.wait_for_function("document.querySelector('#save-status').textContent.includes('V4 已恢复')",timeout=240000)
 assert '328' in page.locator('#post66-residence').inner_text()
 assert 'type17' in page.locator('#post66-residence').inner_text()
 assert '阿摩尼亞' in page.locator('#post72-reward').inner_text()
 assert export()==final
 assert not errors,errors
 assert not http,http
 print('RESULT',json.dumps(dict(operations=len(final['operations']),oldImport=True,portals=6,realCanvasClicks=2,chickMoved=True,captured=True,delivered=True,missUnchanged=True,repeatUnchanged=True,threeCheckpoints=True,roundtrip=True,pageErrors=errors,httpRequests=http),ensure_ascii=False),flush=True)
 b.close()
