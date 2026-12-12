"""Actual local original resources, historical field saves and UI controls.
The screenshot option is private local evidence; no source game assets shipped.
"""
import json,sys,os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,base,courtyard,out=map(Path,sys.argv[1:6])
build=int(sys.argv[6])
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    try:
        page=browser.new_page(viewport={"width":1040,"height":900},accept_downloads=True)
        page.on("dialog",lambda d:d.accept())
        errors=[];requests=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def route(r):requests.append(r.request.url);r.abort()
        page.route("http://**/*",route);page.route("https://**/*",route)
        print("loading player",flush=True)
        page.set_content(html.read_text(encoding="utf-8"),wait_until="load")
        expect(page.locator("#build-version")).to_contain_text(f"BUILD {build}")
        print("loading archive",flush=True)
        page.set_input_files("#zip",str(archive.resolve()))
        expect(page.get_by_role("button",name="继续旅程（读取本地进度）")).to_be_enabled(timeout=120000)
        print("title ready",flush=True)
        def load(path):
            page.locator("#checkpoint-file").set_input_files(str(path.resolve()))
            expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=60000)
        def issue():
            with page.expect_download(timeout=30000) as dl:page.locator("#report").evaluate("(e)=>e.click()")
            return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
        def pixels(sel):
            return page.locator(sel).evaluate("(c)=>Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data).filter((v,i)=>i%4===3&&v>0).length")
        def screenshot(name):
            if len(sys.argv)>7:page.locator("#screen").evaluate("(e)=>e.scrollIntoView({block:'center'})");page.locator(".screen-wrap").screenshot(path=sys.argv[7]+"-"+name+".png")
        def point(x,y,click=False):
            box=page.locator("#screen").bounding_box();assert box
            xx=box["x"]+(x+.5)*box["width"]/320;yy=box["y"]+(y+.5)*box["height"]/200
            (page.mouse.click if click else page.mouse.move)(xx,yy)
        print("restore base",flush=True)
        load(base)
        print("base loaded",flush=True)
        print("read report",flush=True)
        before=issue()
        print("report read",flush=True)
        for sel in ("#native-ui","#native-cursor"):
            assert page.locator(sel).evaluate("(c)=>getComputedStyle(c).backgroundColor")=="rgba(0, 0, 0, 0)"
        assert before["world"]["scene"]==511 and not before.get("failure")
        assert before["nativeUi"]["menuBank"] and before["nativeUi"]["menu2Bank"]
        assert before["nativeUi"]["pda"] and any(g["frameIndex"]==327 for g in before["nativeUi"]["hud"])
        expect(page.locator("#native-pda")).to_be_visible()
        page.locator("#player-settings summary").click()
        page.select_option("#clock-hud","show")
        hud=issue()["nativeUi"]["hud"]
        assert any(g["frameIndex"] in (67,68) for g in hud)
        page.locator("#screen").scroll_into_view_if_needed()
        base_pixels=page.locator("#screen").evaluate("(c)=>c.toDataURL()")
        point(170,110)
        cursor=issue()["nativeUi"]["cursorFrame"]
        assert cursor in list(range(22,32))+[107,108],cursor
        assert pixels("#native-cursor")>0
        assert page.locator("#screen").evaluate("(c)=>c.style.cursor")=="none"
        assert page.locator("#screen").evaluate("(c)=>c.toDataURL()")==base_pixels
        print("field cursor",cursor,flush=True)
        screenshot("field")
        page.select_option("#game-ui","legacy")
        assert pixels("#native-ui")==0 and pixels("#native-cursor")==0
        page.select_option("#game-ui","game")
        with page.expect_download(timeout=30000) as dl:page.locator("#save-progress").click()
        saved=json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
        assert saved["payload"]==json.loads(base.read_text(encoding="utf-8"))["payload"]
        page.locator("#quick-pause").click()
        page.locator("#native-pda").click()
        # First visit may show an original tutorial before opening the PDA.
        confirm=page.get_by_role("button",name="确认面板",exact=True)
        expect(confirm.or_(page.get_by_role("button",name="返回地图",exact=True))).to_be_visible(timeout=20000)
        if confirm.is_visible():confirm.click()
        expect(page.locator("#in-game-panel")).to_be_visible(timeout=20000)
        expect(page.locator("#in-game-panel")).to_have_attribute("data-kind","pda-native" if build>=229 else "pda",timeout=20000)
        assert page.locator("#player").get_attribute("data-pda-skin")=="original"
        assert page.locator("#in-game-actions #actions").count()==1
        assert pixels("#native-ui")>1000
        print("PDA ready",flush=True)
        screenshot("pda")
        # Actual action remains callable from the original owner.
        page.get_by_role("button",name="返回地图",exact=True).click()
        expect(page.locator("#native-pda")).to_be_visible(timeout=10000)
        load(base);page.locator("#quick-pause").click()
        page.locator("#screen").scroll_into_view_if_needed()
        point(106,36,True)
        sp=issue()
        assert not sp.get("failure") and sp["position"]["phase"]=="script",sp.get("failure")
        assert sp["nativeUi"].get("speech") and sp["nativeUi"]["speech"]["glyphs"]==6,sp["nativeUi"]
        speech=[sp["nativeUi"]["speech"]]
        expect(page.locator("#in-game-panel")).to_have_attribute("data-kind","bitmap-dialogue")
        screenshot("speech")
        load(courtyard);page.locator("#quick-pause").click()
        page.locator("#screen").scroll_into_view_if_needed()
        point(121,126,True)
        assert issue()["position"]["phase"]=="field"
        point(133,163,True)
        sw=issue();assert sw["position"]["phase"]=="script" and sw["position"]["request"]["reference"]==114
        assert not errors and not requests,(errors,requests)
        result={"scope":"Original-resource canvas HUD and cursor, same-state legacy switch, original MENU2 PDA shell, actual field clicks and naturally emitted speech. Not full DOS UI parity.","build":build,"hudFrames":[g["frameIndex"] for g in hud],"cursorFrame":cursor,"baseCanvasUnchangedByHover":True,"settingsPreserveSave":True,"legacyFallback":True,"pdaInsideGame":True,"pdaOriginalSkin":True,"clickRegression":True,"speechWitnesses":speech,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(result,ensure_ascii=False))
    finally:browser.close()
