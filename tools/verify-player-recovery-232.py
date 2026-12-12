"""Natural post-battle save: actual field recovery tutorial, target menu,
cancel and rejection, HP/MP transactions and restored checkpoint."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,seed,expected,out=map(Path,sys.argv[1:6]);build=int(sys.argv[6])
initial=json.loads(seed.read_text(encoding="utf-8"))["payload"]
final=json.loads(expected.read_text(encoding="utf-8"))["payload"]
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
        def load(f):
            page.locator("#checkpoint-file").set_input_files(str(f.resolve()))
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
            click("背包")
        def close_pda():
            page.evaluate("""()=>{
              [...document.querySelectorAll('#actions button')].find(b=>b.getAttribute('aria-label')==='返回地图').click();
              if(document.querySelector('#pause').textContent!=='继续游戏')document.querySelector('#pause').click();
            }""")
        def quote(id):
            d=issue();assert not d.get("failure"),d.get("failure")
            q=d["nativeUi"]["pdaPage"]["recovery"]
            assert q["id"]==id and len(q["targets"])==5,q
            return q
        def select(id):
            index=next(i for i,x in enumerate(initial["script"]["inventory"]) if x["id"]==id)
            page.locator(f'[data-bag-row="{index}"]').click()
        def screenshot(name):
            if len(sys.argv)>7:page.locator(".screen-wrap").screenshot(path=sys.argv[7]+"-"+name+".png")
        load(seed);open_pda()
        select(161)
        expect(page.get_by_role("button",name="不可在地图使用",exact=True)).to_be_disabled()
        select(331);click("使用 繃帶")
        # Original 508's two waits: the first timer completes normally,
        # then the confirmation panel is explicitly acknowledged.
        expect(page.get_by_role("button",name="确认面板",exact=True)).to_be_visible(timeout=30000)
        click("确认面板")
        expect(page.locator('[data-recovery-slot="1"]')).to_be_visible(timeout=30000)
        hp=quote(331)
        assert hp["resource"]=="hp" and hp["basePower"]==30
        assert hp["targets"][0]["kind"]=="full"
        expect(page.locator('[data-recovery-slot="4"]')).to_be_disabled()
        assert next(q for q in hp["targets"] if q["slot"]==1)["after"]==112
        assert issue()["nativeUi"]["pdaPage"]["bitmapRows"]>=5,"Selected bag column vanished behind target panel"
        expect(page.locator(".recovery-name")).to_have_count(5)
        screenshot("hp")
        click("取消使用道具")
        close_pda()
        after_cancel=save()
        assert after_cancel["state"]["chnaParty"]==initial["state"]["chnaParty"]
        assert after_cancel["script"]["inventory"]==initial["script"]["inventory"]
        assert after_cancel["state"]["randomCursor"]==initial["state"]["randomCursor"]
        assert 44 in after_cancel["script"]["flags"] and 44 not in initial["script"]["flags"]
        assert after_cancel["completed"][-1]["reference"]==508
        # Reopen the same bag without a world update. The completed
        # tutorial is not repeated; only the chosen target is committed.
        open_pda();select(331);click("使用 繃帶")
        expect(page.locator('[data-recovery-slot="1"]')).to_be_visible()
        page.locator('[data-recovery-slot="1"]').click()
        select(21);click("使用 提神丸")
        mp=quote(21);assert mp["resource"]=="mp"
        assert mp["targets"][0]["before"]==45 and mp["targets"][0]["after"]==72
        screenshot("mp")
        # A narrow viewport and switching the UI while a target is open
        # must not lose the current session-owned operation.
        page.set_viewport_size({"width":390,"height":844})
        box=page.locator("#screen").bounding_box();assert box
        for node in page.locator("#actions button").all():
            b=node.bounding_box();assert b and b["x"]>=box["x"]-1 and b["y"]>=box["y"]-1 and b["x"]+b["width"]<=box["x"]+box["width"]+1 and b["y"]+b["height"]<=box["y"]+box["height"]+1
        page.locator("#player-settings summary").click()
        page.select_option("#game-ui","legacy")
        expect(page.get_by_role("button",name="取消使用道具",exact=True)).to_be_visible()
        page.select_option("#game-ui","game")
        quote(21)
        page.locator('[data-recovery-slot="4"]').click()
        close_pda();actual=save()
        assert actual==final,"Browser transaction checkpoint differs from the independent core execution"
        # Actual imported post-recovery save, same complete payload.
        load(expected);assert save()==final
        assert not errors and not requests,(errors,requests)
        result={"scope":"Natural ORC165 victory save, actual 508 tutorial, target choice, cancel, single-target HP/MP recovery; exact checkpoint equality with core verifier; no area or field skill use.","build":build,"hp":hp,"mp":mp,"cancelUnchangedExceptTutorial":True,"fullTargetDisabled":True,"unsupportedItemDisabled":True,"narrowViewport":True,"legacyDuringTargetSelection":True,"selectedBagColumnVisible":True,"checkpointExact":True,"reloadExact":True,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(result,ensure_ascii=False))
    finally:browser.close()
