"""Local browser field-item smoke; no VM/state injection or distributed save.
Usage: player.html CHS.zip base154.checkpoint report.json
"""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import sys, os, json
html,archive,checkpoint,result=map(Path,sys.argv[1:5])
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),
        headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1100,'height':900},accept_downloads=True)
    errors=[];requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append(r.url) if r.url.startswith(('http:','https:')) else None)
    page.on('dialog',lambda d:d.accept())
    page.set_content(html.read_text(encoding='utf-8'),wait_until='load')
    page.set_input_files('#zip',str(archive.resolve()))
    expect(page.get_by_role('button',name='开始游戏',exact=True)).to_be_visible(timeout=90000)
    page.locator('#checkpoint-file').set_input_files({'name':'local-base.json','mimeType':'application/json','buffer':checkpoint.read_bytes()})
    expect(page.locator('#checkpoint-status')).to_contain_text('已读取进度',timeout=30000)
    page.locator('#pause').click()
    page.get_by_role('button',name='装备 / PDA',exact=True).click(timeout=15000)
    def menu_ready(label):
        # A timer wait precedes the input confirmation; acknowledge the
        # actual original panel only when its host exposes the button.
        target=page.get_by_role('button',name=label,exact=True)
        confirm=page.get_by_role('button',name='确认面板',exact=True)
        expect(confirm).to_be_visible(timeout=20000)
        confirm.click()
        expect(target).to_be_visible(timeout=10000)
    menu_ready('返回地图')
    expect(page.locator('#save-progress')).to_be_disabled()
    page.get_by_role('button',name='研究 1 · 阶段 0 · 尚需 1',exact=True).click()
    page.get_by_role('button',name='制造',exact=True).click()
    menu_ready('返回地图')
    select_product=page.get_by_role('button',name='选择制造 繃帶',exact=True)
    if select_product.is_visible():select_product.click()
    page.get_by_role('button',name='繃帶 · 200 元',exact=True).click()
    page.get_by_role('button',name='繃帶 ×5 · 免费补充',exact=True).click()
    page.get_by_role('button',name='装备',exact=True).click()
    menu_ready('返回地图')
    page.get_by_role('button',name='乐乐 · 武器 · 卸下',exact=True).click()
    page.get_by_role('button',name='乐乐 · 武器 · 雨傘',exact=True).click()
    page.get_by_role('button',name='返回地图',exact=True).click()
    expect(page.locator('#save-progress')).to_be_enabled(timeout=10000)
    with page.expect_download() as dl:page.locator('#save-progress').click()
    data=json.loads(Path(dl.value.path()).read_text())
    assert data['payload']['development']['groups'][0]=={'stage':1,'progress':0}
    assert data['payload']['script']['inventory']==[{'id':331,'count':6}]
    assert data['payload']['script']['money']==320
    assert data['payload']['state']['chnaParty']['creativePoints']==2
    assert {46,53,54}.issubset(set(data['payload']['script']['flags']))
    assert not errors and not requests,(errors,requests)
    result.write_text(json.dumps({'scope':'Actual local original resources and genuine base checkpoint, modern field-item controls and original panels',
      'tutorials':3,'research':True,'manufacture':True,'repeat':True,'equipment':True,'checkpoint':True,'pageErrors':errors,'networkRequests':requests},indent=2))
    browser.close()
