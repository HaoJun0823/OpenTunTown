"""Actual original resources and late natural checkpoint.
PDA views are presentation-only until an existing owner commits.
Usage: player.html archive.zip checkpoint report.json build [private-screenshot-prefix]
"""
import json,sys,os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,checkpoint,out=map(Path,sys.argv[1:5]);build=int(sys.argv[5])
original=json.loads(checkpoint.read_text(encoding="utf-8"))["payload"]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    try:
        page=browser.new_page(viewport={"width":1100,"height":900},accept_downloads=True)
        page.on("dialog",lambda d:d.accept())
        errors=[];requests=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def route(r):requests.append(r.request.url);r.abort()
        page.route("http://**/*",route);page.route("https://**/*",route)
        page.set_content(html.read_text(encoding="utf-8"),wait_until="load")
        expect(page.locator("#build-version")).to_contain_text(f"BUILD {build}")
        page.set_input_files("#zip",str(archive.resolve()))
        expect(page.get_by_role("button",name="开始游戏",exact=True)).to_be_visible(timeout=120000)
        # Isolate this historical UI/transaction contract from the
        # new default first-open panels. Batch239 tests those separately.
        if page.locator("#pda-introductions").count():
            page.locator("#pda-introductions").evaluate("(e)=>{e.value='skip';e.dispatchEvent(new Event('change',{bubbles:true}));}")
        def load():
            page.locator("#checkpoint-file").set_input_files(str(checkpoint.resolve()))
            expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=60000)
        def click(label):
            page.get_by_role("button",name=label,exact=True).click()
        def issue():
            with page.expect_download(timeout=30000) as dl:page.locator("#report").evaluate("(e)=>e.click()")
            return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
        def save():
            with page.expect_download(timeout=30000) as dl:page.locator("#save-progress").evaluate("(e)=>e.click()")
            return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))["payload"]
        def open_pda():
            page.evaluate("""()=>{
              if(document.querySelector('#pause').textContent==='继续游戏')document.querySelector('#pause').click();
              document.querySelector('#native-pda').click();
            }""")
            expect(page.locator("#in-game-panel")).to_have_attribute("data-kind","pda-native")
        def close_pda():
            page.evaluate("""()=>{
              [...document.querySelectorAll('#actions button')].find(b=>b.getAttribute('aria-label')==='返回地图').click();
              if(document.querySelector('#pause').textContent!=='继续游戏')document.querySelector('#pause').click();
            }""")
        def view(kind,page_index=None,rows=None):
            d=issue();assert not d.get("failure"),d.get("failure")
            q=d["nativeUi"]["pdaPage"];assert q["view"]==kind,q
            if page_index is not None:assert q["page"]==page_index,q
            if rows is not None:assert q["rows"]==rows,q
            return q
        def screenshot(name):
            if len(sys.argv)>6:page.locator(".screen-wrap").screenshot(path=sys.argv[6]+"-"+name+".png")
        load();open_pda()
        research=view("development",0,6)
        assert research["pages"]==2 and research["bitmapRows"]>=6
        click("研究分类下一页")
        research2=view("development",1,6)
        assert page.locator('[data-research-group="11"]').count()==1
        assert "料理" in page.locator('[data-research-group="11"]').get_attribute("title")
        screenshot("research")
        click("背包")
        bag=view("bag",0,14)
        assert bag["pages"]==2 and bag["bitmapRows"]>=10,bag
        screenshot("bag")
        click("背包下一页")
        bag2=view("bag",1,1)
        assert page.locator('[data-bag-row="14"]').count()==1
        page.locator('[data-bag-row="14"]').click()
        expect(page.locator(".pda-description")).to_contain_text("兔子項圈")
        expect(page.get_by_role("button",name="背包下一页",exact=True)).to_be_disabled()
        click("背包上一页")
        # Switch from read-only bag to the real research owner.
        click("开发")
        click("制造")
        products=view("manufacture",0,7)
        assert products["pages"]==3
        click("选择制造 繃帶")
        expect(page.get_by_role("button",name="繃帶 · 0 元",exact=True)).to_be_disabled()
        expect(page.get_by_role("button",name="繃帶 ×5 · 免费补充",exact=True)).to_be_disabled()
        click("制造下一页")
        products2=view("manufacture",1,7)
        click("选择制造 隱身貼紙")
        expect(page.locator(".pda-materials")).to_contain_text("0/1")
        # Missing original materials must prevent any commitment.
        buy=page.get_by_role("button",name="隱身貼紙 · 20 元 · "+page.locator(".pda-materials").inner_text().split(" 0/1")[0]+" ×1",exact=True)
        expect(buy).to_be_disabled()
        screenshot("manufacture")
        click("制造下一页")
        products3=view("manufacture",2,6)
        expect(page.get_by_role("button",name="制造下一页",exact=True)).to_be_disabled()
        naturalCombo=False
        if build>=230:
            click("组合")
            c0=view("combination",0,7)
            assert c0["pages"]==3
            for node in page.locator("[data-material-id]").all():expect(node).to_be_disabled()
            click("组合材料下一页")
            c1=view("combination",1,7)
            for node in page.locator("[data-material-id]").all():expect(node).to_be_disabled()
            click("组合材料下一页")
            c2=view("combination",2,1)
            expect(page.get_by_role("button",name="确认组合",exact=True)).to_be_disabled()
            expect(page.get_by_role("button",name="组合材料下一页",exact=True)).to_be_disabled()
            naturalCombo=True
        close_pda();assert save()==original,"Read-only browsing/rejected quotes changed checkpoint" 
        # Actual successful paid manufacture from the exact same save:
        # first recipe 雨傘 is 100, no materials, not yet produced.
        load();open_pda();click("制造")
        click("选择制造 雨傘")
        expect(page.get_by_role("button",name="雨傘 · 100 元",exact=True)).to_be_enabled()
        click("雨傘 · 100 元");close_pda()
        after=save();stock=lambda d,id:next((x["count"] for x in d["script"]["inventory"] if x["id"]==id),0)
        assert after["script"]["money"]==original["script"]["money"]-100
        assert stock(after,151)==stock(original,151)+1
        assert 0 in after["development"]["produced"] and 0 not in original["development"]["produced"]
        assert after["state"]==original["state"]
        # Narrow viewport controls remain within the actual framebuffer.
        load();page.set_viewport_size({"width":390,"height":844});open_pda();click("背包")
        expect(page.locator("#in-game-panel")).to_be_visible()
        box=page.locator("#screen").bounding_box();assert box
        for node in page.locator("#actions button").all():
            b=node.bounding_box();assert b and b["x"]>=box["x"]-1 and b["y"]>=box["y"]-1 and b["x"]+b["width"]<=box["x"]+box["width"]+1 and b["y"]+b["height"]<=box["y"]+box["height"]+1
        page.locator("#player-settings summary").click()
        page.select_option("#game-ui","legacy")
        expect(page.get_by_role("button",name="返回地图",exact=True)).to_be_visible()
        page.select_option("#game-ui","game")
        expect(page.locator("#in-game-panel")).to_have_attribute("data-kind","pda-native")
        assert not errors and not requests,(errors,requests)
        result={"scope":"Actual late natural save, original PDA resource browsing, research groups and manufacture quotes; bag is read-only, not original field item-use parity.","build":build,
            "researchPages":[research,research2],"bagPages":[bag,bag2],"manufacturePages":[products,products2,products3],"stockCapRejected":True,
            "missingMaterialsRejected":True,"readOnlyCheckpointExact":True,"actualPurchase":{"id":151,"price":100,"stockBefore":stock(original,151),"stockAfter":stock(after,151)},
            "naturalCombinationEmptyEligible":naturalCombo,"narrowViewport":True,"legacyFallback":True,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8");print("PASS",json.dumps(result,ensure_ascii=False))
    finally:browser.close()
