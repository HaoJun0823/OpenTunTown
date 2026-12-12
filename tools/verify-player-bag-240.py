"""Actual natural inventory sort/discard and scoped keyboard input."""
import os,sys,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,seed,core_report,out=map(Path,sys.argv[1:6]);build=int(sys.argv[6])
core=json.loads(core_report.read_text(encoding="utf-8"))
original=json.loads(seed.read_text(encoding="utf-8"))["payload"]
expected=json.loads(Path(str(core_report)+".checkpoint").read_text(encoding="utf-8"))["payload"]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    try:
        page=browser.new_page(viewport={"width":1100,"height":900},accept_downloads=True)
        errors=[];requests=[];dialogs=[];answer=[False]
        def ondialog(d):
            dialogs.append(d.message)
            if answer[0]:d.accept()
            else:d.dismiss()
        page.on("dialog",ondialog)
        page.on("pageerror",lambda e:errors.append(str(e)))
        def route(r):requests.append(r.request.url);r.abort()
        page.route("http://**/*",route);page.route("https://**/*",route)
        page.set_content(html.read_text(encoding="utf-8"),wait_until="load")
        expect(page.locator("#build-version")).to_contain_text(f"BUILD {build}")
        page.set_input_files("#zip",str(archive.resolve()))
        expect(page.get_by_role("button",name="开始游戏",exact=True)).to_be_visible(timeout=120000)
        page.locator("#pda-introductions").evaluate("(e)=>{e.value='skip';e.dispatchEvent(new Event('change',{bubbles:true}));}")
        def load(f):
            page.locator("#checkpoint-file").set_input_files(str(f.resolve()))
            expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=60000)
        def click(label):page.locator("#actions").get_by_role("button",name=label,exact=True).click()
        def issue():
            with page.expect_download(timeout=30000) as dl:page.locator("#report").evaluate("(e)=>e.click()")
            q=json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
            assert not q.get("failure"),q.get("failure")
            return q
        def save():
            with page.expect_download(timeout=30000) as dl:page.locator("#save-progress").evaluate("(e)=>e.click()")
            return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))["payload"]
        def open_pda():
            page.evaluate("""()=>{
              if(document.querySelector('#pause').textContent==='继续游戏')document.querySelector('#pause').click();
              document.querySelector('#native-pda').click();
            }""")
            expect(page.locator("#in-game-panel")).to_have_attribute("data-kind","pda-native")
            click("背包")
        def close_pda():
            page.evaluate("""()=>{
              [...document.querySelectorAll('#actions button')].find(b=>b.getAttribute('aria-label')==='返回地图').click();
              if(document.querySelector('#pause').textContent!=='继续游戏')document.querySelector('#pause').click();
            }""")
        def inventory():return issue()["script"]["inventory"]
        def select(id):
            inv=inventory();index=next(i for i,x in enumerate(inv) if x["id"]==id)
            q=issue()["nativeUi"]["pdaPage"]
            for _ in range(q["page"]-index//14):click("背包上一页")
            for _ in range(index//14-q["page"]):click("背包下一页")
            page.locator(f'[data-bag-id="{id}"]').click()
        def focus():page.locator("#screen").focus()
        load(seed);open_pda();assert inventory()==core["original"]
        select(155);focus();page.keyboard.press("i")
        assert inventory()==core["organized"]
        expect(page.locator('[data-bag-id="155"]')).to_have_attribute("aria-pressed","true")
        click("整理背包");assert inventory()==core["organized"]
        # Protected definition cannot open a destructive confirmation.
        select(124);expect(page.get_by_role("button",name="不可丢弃",exact=True)).to_be_disabled()
        page.locator('[data-bag-id="124"]').click(button="right");assert not dialogs
        select(155);focus()
        page.keyboard.press("Control+c");assert not dialogs
        page.keyboard.press("Control");assert len(dialogs)==1
        assert inventory()==core["organized"]
        # Right-click cancellation, then explicit touch-friendly button.
        page.locator('[data-bag-id="155"]').click(button="right")
        assert len(dialogs)==2 and inventory()==core["organized"]
        if len(sys.argv)>7:page.locator(".screen-wrap").screenshot(path=sys.argv[7]+"-organized.png")
        answer[0]=True
        click("丢弃 強化傘")
        bag=inventory();assert next(x["count"] for x in bag if x["id"]==155)==1
        select(155);focus();page.keyboard.press("Control")
        assert not any(x["id"]==155 for x in inventory())
        # Native directional layout and space recovery open, then cancel
        # without item use. Shift/Tab are scoped to focused game canvas.
        select(351);focus();page.keyboard.press("ArrowRight")
        expect(page.locator('[data-bag-id="305"]')).to_have_attribute("aria-pressed","true")
        focus();page.keyboard.press("ArrowLeft")
        expect(page.locator('[data-bag-id="351"]')).to_have_attribute("aria-pressed","true")
        # This old save has no recovery introduction; avoid creating a
        # new flag during the sort/discard witness. Space is verified on
        # a separate reloaded save by the legacy recovery regression.
        focus();page.keyboard.press("Tab")
        assert issue()["nativeUi"]["pdaPage"]["view"]=="status"
        focus();page.keyboard.press("Shift+Tab")
        assert issue()["nativeUi"]["pdaPage"]["view"]=="bag"
        # Touch/narrow layout and legacy fallback share discard owner.
        page.set_viewport_size({"width":390,"height":844})
        select(329)
        box=page.locator("#screen").bounding_box()
        for node in page.locator("#actions button").all():
            b=node.bounding_box();assert b and b["x"]>=box["x"]-1 and b["y"]>=box["y"]-1 and b["x"]+b["width"]<=box["x"]+box["width"]+1 and b["y"]+b["height"]<=box["y"]+box["height"]+1
        page.locator("#player-settings summary").click()
        page.select_option("#game-ui","legacy")
        click("丢弃 餅乾")
        assert inventory()==core["finalInventory"]
        page.select_option("#game-ui","game")
        close_pda();assert save()==expected
        load(Path(str(core_report)+".checkpoint"));assert save()==expected
        # Verify actual space and Escape routing independently; no
        # recovery confirmation or mutation of the inventory witness.
        open_pda();select(331);focus();page.keyboard.press("Space")
        if 44 not in expected["script"]["flags"]:
            expect(page.get_by_role("button",name="确认面板",exact=True)).to_be_visible(timeout=30000)
            click("确认面板")
        expect(page.locator('[data-recovery-slot="4"]')).to_be_visible(timeout=30000)
        focus();page.keyboard.press("Escape")
        assert issue()["nativeUi"]["pdaPage"]["view"]=="bag"
        assert inventory()==core["finalInventory"]
        assert not errors and not requests,(errors,requests)
        result={"scope":"Actual natural inventory, protected rejection, cancellation, three one-unit discards, keyboard scoping and original mask-pass order; no DOS runtime equivalence.","build":build,"originalCount":len(core["original"]),"organized":core["organized"],"transactions":core["transactions"],"dialogs":len(dialogs),"protectedRejected":True,"cancelUnchanged":True,"ctrlCombinationIgnored":True,"keyboardCycle":True,"spaceRecoveryEscapeCancel":True,"narrowViewport":True,"legacyDiscard":True,"checkpointExact":True,"reloadExact":True,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(result,ensure_ascii=False),flush=True)
    finally:browser.close()
