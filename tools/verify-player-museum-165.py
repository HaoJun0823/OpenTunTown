"""Browser reward smoke using an actual local checkpoint, never an injected quest state.
Usage: player.html CHS.zip pre-reward.checkpoint report.json
"""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import sys,os,json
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
    page.locator('#checkpoint-file').set_input_files({'name':'local-museum.json','mimeType':'application/json','buffer':checkpoint.read_bytes()})
    expect(page.locator('#checkpoint-status')).to_contain_text('已读取进度',timeout=30000)
    page.locator('#developer-toggle').click()
    page.locator('#manual').check()
    canvas=page.locator('#screen');box=canvas.bounding_box()
    canvas.click(position={'x':178*box['width']/320,'y':130*box['height']/200})
    for i in range(3):
        btn=page.get_by_role('button',name='继续',exact=True)
        expect(btn).to_be_visible(timeout=10000);btn.click()
    # A returned interaction still has the suspended ordinary field
    # sweep to commit. In manual mode acknowledge that real frame.
    if page.locator('#save-progress').is_disabled():
        page.get_by_role('button',name='更新一帧',exact=True).click(timeout=10000)
    expect(page.locator('#save-progress')).to_be_enabled(timeout=10000)
    with page.expect_download() as dl:page.locator('#save-progress').click()
    data=json.loads(Path(dl.value.path()).read_text())['payload']
    assert data['script']['inventory']==[{'id':123,'count':1}],data['script']['inventory']
    assert data['script']['recordIds']==[]
    assert data['script']['audio']['current']==data['script']['audio']['saved']
    assert data['state']['chnaAudio']==data['script']['audio']
    assert not errors and not requests,(errors,requests)
    result.write_text(json.dumps({'scope':'Original resource browser replay from actual pre-reward diagnostic checkpoint',
        'dialogues':3,'reward':123,'recordRemoved':126,'savedAudio':data['script']['audio'],
        'checkpoint':True,'pageErrors':errors,'networkRequests':requests},indent=2))
    browser.close()
