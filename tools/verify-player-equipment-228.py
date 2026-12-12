"""Actual original menu assets and genuine multi-party inventory.
Read-only browsing, original bitmap presentation and existing equipment owner."""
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
        def load():
            page.locator("#checkpoint-file").set_input_files(str(checkpoint.resolve()))
            expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=60000)
        def issue():
            with page.expect_download(timeout=30000) as dl:page.locator("#report").evaluate("(e)=>e.click()")
            return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
        def save():
            with page.expect_download(timeout=30000) as dl:page.locator("#save-progress").evaluate("(e)=>e.click()")
            return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))["payload"]
        def open_eq():
            # Loaded checkpoints are paused. Keep the unpause/open/select
            # sequence in one browser task, so no idle world tick intervenes.
            page.evaluate("""()=>{
              if(document.querySelector('#pause').textContent==='继续游戏')document.querySelector('#pause').click();
              document.querySelector('#native-pda').click();
              [...document.querySelectorAll('#actions button')].find(b=>b.textContent==='装备').click();
            }""")
            expect(page.locator("#in-game-panel")).to_have_attribute("data-kind","equipment-native")
        def close_eq():
            page.evaluate("""()=>{
              [...document.querySelectorAll('#actions button')].find(b=>b.getAttribute('aria-label')==='返回地图').click();
              if(document.querySelector('#pause').textContent!=='继续游戏')document.querySelector('#pause').click();
            }""")
        load();open_eq()
        r=issue();q=r["nativeUi"]["equipment"]
        assert q["slot"]==4 and q["equipmentSlot"]==0 and q["bitmapRows"]>=7 and q["glyphs"]>=20,q
        assert page.locator("#actions [data-equipment-row]").count()==4
        assert page.locator("#actions [data-candidate-row]").count()==4
        assert page.locator("#actions .equipment-icon").count()==8
        assert page.locator("#actions .equipment-portrait").count()==3
        assert page.locator("#actions .equipment-row.selected.bitmap-item").evaluate("(e)=>getComputedStyle(e).color")=="rgba(0, 0, 0, 0)"
        candidate=page.get_by_role("button",name="乐乐 · 武器 · 玩具瓦斯槍",exact=True)
        candidate.hover()
        assert issue()["nativeUi"]["cursorFrame"]==34
        expect(page.locator(".equipment-preview")).to_contain_text("攻")
        candidate.focus();candidate.press("ArrowDown")
        expect(page.get_by_role("button",name="乐乐 · 武器 · 玩具自動槍",exact=True)).to_be_focused()
        if len(sys.argv)>6:page.locator(".screen-wrap").screenshot(path=sys.argv[6]+"-leader.png")
        # Switch actor and equipment slot without consuming any item.
        page.get_by_role("button",name="选择 队员 1 / ID 435",exact=True).click()
        page.locator('[data-equipment-row="2"]').click()
        q2=issue()["nativeUi"]["equipment"]
        assert q2["slot"]==0 and q2["equipmentSlot"]==2
        ring=page.get_by_role("button",name="队员 1 / ID 435 · 配件1 · 兔子項圈",exact=True)
        expect(ring).to_be_enabled()
        ring.hover();expect(page.locator(".equipment-preview")).to_contain_text("攻")
        if len(sys.argv)>6:page.locator(".screen-wrap").screenshot(path=sys.argv[6]+"-companion.png")
        close_eq();assert save()==original,"Browsing equipment must not change the checkpoint"
        # Real item exchange through the same button; compare exact bag
        # debit, returned old item and selected slot from the real save.
        load();open_eq()
        page.get_by_role("button",name="选择 队员 1 / ID 435",exact=True).click()
        page.locator('[data-equipment-row="2"]').click()
        page.get_by_role("button",name="队员 1 / ID 435 · 配件1 · 兔子項圈",exact=True).click()
        close_eq();changed=save()
        old=original["state"]["chnaParty"]["slots"][0]["equipment"][2]
        assert old==219 and changed["state"]["chnaParty"]["slots"][0]["equipment"][2]==309
        counts=lambda d:{x["id"]:x["count"] for x in d["script"]["inventory"]}
        a,b=counts(original),counts(changed)
        assert b[309]==a[309]-1 and b[219]==a.get(219,0)+1
        assert changed["script"]["money"]==original["script"]["money"]
        for i in [1,4]:assert changed["state"]["chnaParty"]["slots"][i]==original["state"]["chnaParty"]["slots"][i]
        assert changed["state"]["leader"]==original["state"]["leader"]
        assert changed["state"]["globals"]==original["state"]["globals"]
        # Actual narrow viewport; all fixed controls remain in the
        # 320x200 proportional area and the legacy control fallback works.
        load();page.set_viewport_size({"width":390,"height":844});open_eq()
        expect(page.locator("#in-game-panel")).to_be_visible()
        box=page.locator("#screen").bounding_box();assert box
        for node in page.locator("#actions button").all():
            bnd=node.bounding_box();assert bnd and bnd["x"]>=box["x"]-1 and bnd["y"]>=box["y"]-1 and bnd["x"]+bnd["width"]<=box["x"]+box["width"]+1 and bnd["y"]+bnd["height"]<=box["y"]+box["height"]+1
        page.locator("#player-settings summary").click()
        page.select_option("#game-ui","legacy")
        expect(page.get_by_role("button",name="乐乐 · 武器 · 卸下",exact=True)).to_be_visible()
        page.select_option("#game-ui","game")
        expect(page.locator("#in-game-panel")).to_have_attribute("data-kind","equipment-native")
        assert not errors and not requests,(errors,requests)
        result={"scope":"Actual original three-party equipment view and exchange from genuine hardware-purchase save, real CHAIN glyphs and cursor, read-only exact checkpoint, keyboard and narrow viewport. Not full DOS menu parity.",
                "build":build,"leaderView":q,"companionView":q2,"sourceParty":3,"nativeToolbar":8,"bitmapLabels":True,"nativeCursor":True,"keyboardFocus":True,"browseSaveUnchanged":True,"exchange":{"slot":0,"equipmentSlot":2,"from":old,"to":309,"stockBefore":a[309],"stockAfter":counts(changed)[309]},"narrowViewport":True,"legacyFallback":True,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8");print("PASS",json.dumps(result,ensure_ascii=False))
    finally:browser.close()
