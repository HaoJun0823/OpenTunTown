"""Local browser combination smoke using explicit diagnostic fixture.
Usage: player.html CHS.zip combo157.json.fixture report.json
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
    page.locator('#checkpoint-file').set_input_files({'name':'local-combination.json','mimeType':'application/json','buffer':checkpoint.read_bytes()})
    expect(page.locator('#checkpoint-status')).to_contain_text('已读取进度',timeout=30000)
    build=int(page.locator('#build-version').get_attribute('data-build'))
    page.locator('#pause').click()
    page.get_by_role('button',name='装备 / PDA',exact=True).click(timeout=15000)
    def menu_ready(label):
        # A timer wait precedes the input confirmation; acknowledge the
        # actual original panel only when its host exposes the button.
        target=page.get_by_role('button',name=label,exact=True)
        confirm=page.get_by_role('button',name='确认面板',exact=True)
        advance=page.get_by_role('button',name='继续',exact=True)
        expect(advance).to_be_visible(timeout=10000)
        advance.click()
        expect(confirm).to_be_visible(timeout=10000)
        confirm.click()
        expect(target).to_be_visible(timeout=10000)
    menu_ready('返回地图')
    # Complete the original tutorial under its historical manual
    # contract, then test the actual native UI while the owner is
    # open (world idle updates are suspended).
    if build>=230:
        page.locator('#manual').evaluate("(e)=>{e.checked=false;e.dispatchEvent(new Event('change',{bubbles:true}));}")
        expect(page.locator('#in-game-panel')).to_have_attribute('data-kind','pda-native')
    expect(page.locator('#save-progress')).to_be_disabled()

    expect(page.get_by_role('button',name='开发',exact=True)).to_be_disabled()
    expect(page.get_by_role('button',name='组合',exact=True)).to_be_disabled()
    native=page.locator('#in-game-panel').get_attribute('data-kind')=='pda-native'
    if build>=230:assert native,'New build must exercise the native combination view'
    if native:
        def click(label):page.get_by_role('button',name=label,exact=True).click()
        def choose(id):page.locator('[data-material-id="'+str(id)+'"]').click()
        def issue():
            with page.expect_download(timeout=30000) as dl:page.locator('#report').evaluate("(e)=>e.click()")
            return json.loads(Path(dl.value.path()).read_text(encoding='utf-8'))
        q=issue()['nativeUi']['pdaPage']
        assert q['view']=='combination' and q['rows']==3 and q['bitmapRows']==3,q
        choose(452)
        expect(page.locator('[data-material-id="452"]')).to_be_disabled()
        click('清除材料选择')
        choose(450);choose(452)
        expect(page.get_by_role('button',name='竹子 + 木材 → 拳套 · 需要等级 2',exact=True)).to_be_disabled()
        expect(page.locator('.pda-description')).to_contain_text('等级不足')
        if len(sys.argv)>5:page.locator('.screen-wrap').screenshot(path=sys.argv[5]+'-locked.png')
        click('清除材料选择')
        choose(451);choose(450)
        recipe=page.get_by_role('button',name='竹子 + 橡皮筋 → 竹子槍',exact=True)
        expect(recipe).to_be_enabled()
        if len(sys.argv)>5:page.locator('.screen-wrap').screenshot(path=sys.argv[5]+'-ready.png')
        # Preview and clear are not transactions; one confirmation per
        # real combination. Reverse order in first transaction.
        click('清除材料选择');choose(451);choose(450);recipe.click()
        choose(450);choose(451);recipe.click()
        expect(page.locator('[data-material-id="451"]')).to_have_count(0)
        expect(page.locator('[data-material-id="150"]')).to_be_disabled()
        expect(recipe).not_to_be_visible()
    else:
        expect(page.get_by_role('button',name='竹子 + 木材 → 拳套 · 需要等级 2',exact=True)).to_be_disabled()
        recipe=page.get_by_role('button',name='竹子 + 橡皮筋 → 竹子槍',exact=True)
        recipe.click()
        recipe.click()
        expect(recipe).not_to_be_visible()
    page.get_by_role('button',name='返回地图',exact=True).click()
    expect(page.locator('#save-progress')).to_be_enabled(timeout=10000)
    with page.expect_download() as dl:page.locator('#save-progress').click()
    data=json.loads(Path(dl.value.path()).read_text())
    assert data['payload']['script']['inventory']==[{'id':450,'count':1},{'id':452,'count':1},{'id':150,'count':2}]
    assert data['payload']['script']['flags']==[49,50]
    assert data['payload']['script']['money']==500
    assert data['payload']['state']['chnaParty']['creativePoints']==0
    assert not errors and not requests,(errors,requests)
    result.write_text(json.dumps({'scope':'Real original resources, explicit local diagnostic checkpoint, original help panel and modern combination controls',
      'tutorial':True,'combination':True,'nativeTwoMaterialSelection':native,'sameStackQuantityGate':native,'reverseOrder':native,'explicitConfirm':native,'levelGate':True,'checkpoint':True,'pageErrors':errors,'networkRequests':requests},indent=2))
    browser.close()
