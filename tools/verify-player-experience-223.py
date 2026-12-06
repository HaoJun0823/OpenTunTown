"""Actual original resources + archived field checkpoint, player UX only."""
import json,sys,os,hashlib,io,zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,checkpoint,result=map(Path,sys.argv[1:5])
expected=json.loads(checkpoint.read_text(encoding="utf-8"))["payload"]
build=int(sys.argv[5]) if len(sys.argv)>5 else 223
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    try:
        page=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
        errors=[];requests=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def route(r):requests.append(r.request.url);r.abort()
        page.route("http://**/*",route);page.route("https://**/*",route)
        page.on("dialog",lambda d:d.accept())
        page.set_content(html.read_text(encoding="utf-8"),wait_until="load")
        expect(page.locator("#build-version")).to_contain_text(f"BUILD {build}")
        expect(page.locator("#load-status")).to_contain_text("CHNA1.EXE")
        expect(page.locator("#load-status")).to_contain_text("CHNA2.EXE")
        assert page.locator('a[href="https://store.steampowered.com/app/1512710/TunTown/"]').count()==1
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        # Synthetic incomplete selection only; never execute fake resources.
        incomplete=io.BytesIO()
        with zipfile.ZipFile(incomplete,"w") as f:
            for n in ["MAPA.EXE","MAPZ.EXE","MAP/SMMAP.LSK","WSK/WSK.LSK","TUNTOWN.EXE","MAPW.EXE","MAPWA.EXE","ORC.EXE","CHNA1.EXE"]:
                f.writestr(n,b"test")
        page.set_input_files("#zip",{"name":"incomplete.zip","mimeType":"application/zip","buffer":incomplete.getvalue()})
        expect(page.locator("#load-status")).to_contain_text("缺少 CHNA2.EXE",timeout=10000)
        expect(page.locator("#zip")).to_be_enabled()
        page.set_input_files("#zip",str(archive.resolve()))
        expect(page.get_by_role("button",name="继续旅程（读取本地进度）")).to_be_enabled(timeout=120000)
        page.locator("#checkpoint-file").set_input_files(str(checkpoint.resolve()))
        expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=60000)
        expect(page.locator("#save-progress")).to_be_enabled()
        page.locator("#player-settings summary").click()
        def pixels():
            return bytes(page.locator("#screen").evaluate("(c)=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)"))
        def pink(a):return sum(a[i]==255 and a[i+1]==73 and a[i+2]==134 for i in range(0,len(a),4))
        subtle=pixels()
        page.select_option("#material-markers","native")
        native=pixels()
        assert native!=subtle and pink(native)>pink(subtle)
        page.select_option("#material-markers","subtle")
        assert pixels()==subtle
        page.select_option("#display-filter","scale2x")
        expect(page.locator("#filtered-screen")).to_be_visible()
        assert page.locator("#filtered-screen").evaluate("(c)=>c.width===640&&c.height===400")
        assert pixels()==subtle
        page.select_option("#display-filter","smooth")
        assert page.locator(".screen-wrap").get_attribute("data-filter")=="smooth"
        page.select_option("#display-filter","crt")
        assert page.locator(".screen-wrap").get_attribute("data-filter")=="crt"
        assert pixels()==subtle
        for key,value in [("experience","3"),("money","2"),("creative","5")]:
            page.select_option("#reward-"+key,value)
        with page.expect_download(timeout=30000) as dl:page.locator("#save-progress").click()
        saved=json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))["payload"]
        assert saved==expected, "Settings changed checkpoint state"
        def issue():
            with page.expect_download(timeout=30000) as dl:page.locator("#report").click()
            return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
        report=issue()
        assert report["build"]==build
        assert report["preferences"]["rewards"]=={"experience":3,"money":2,"creative":5}
        assert report["preferences"]["filter"]=="crt"
        page.locator("#reset-settings").click()
        assert page.locator("#display-filter").input_value()=="pixel"
        assert all(page.locator("#reward-"+key).input_value()=="1" for key in ["experience","money","creative"])
        sizes=[]
        for width,height in [(320,700),(390,844),(844,390)]:
            page.set_viewport_size({"width":width,"height":height})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),(width,height)
            sizes.append([width,height])
        page.set_viewport_size({"width":390,"height":844})
        page.locator("#touch-mode").click();expect(page.locator("#touch-mode")).to_contain_text("移动")
        page.locator("#touch-mode").click();expect(page.locator("#touch-mode")).to_contain_text("交谈")
        page.locator("#quick-pause").click()
        pad=page.locator('.dpad [data-dir="6"]')
        pad.scroll_into_view_if_needed()
        b=pad.bounding_box();assert b
        cdp=page.context.new_cdp_session(page)
        cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":b["x"]+b["width"]/2,"y":b["y"]+b["height"]/2}]})
        page.wait_for_timeout(520)
        cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        page.wait_for_timeout(200)
        a=issue()
        held=sum(x["intent"]=="持续移动 6" for x in a["inputJournal"])
        assert held>=2, f"Touch hold did not repeat: {held}"
        page.wait_for_timeout(320)
        b=issue()
        assert sum(x["intent"]=="持续移动 6" for x in b["inputJournal"])==held,"Movement did not release"
        # A touch cancellation must clear held input just as a release.
        pad.scroll_into_view_if_needed();bb=pad.bounding_box();assert bb
        cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":bb["x"]+bb["width"]/2,"y":bb["y"]+bb["height"]/2}]})
        page.wait_for_timeout(360)
        cdp.send("Input.dispatchTouchEvent",{"type":"touchCancel","touchPoints":[]})
        page.wait_for_timeout(200)
        cancelled=issue();cancel_count=sum(x["intent"]=="持续移动 6" for x in cancelled["inputJournal"])
        page.wait_for_timeout(280)
        assert sum(x["intent"]=="持续移动 6" for x in issue()["inputJournal"])==cancel_count
        assert cancel_count>held,"No sustained input before touch cancellation"
        page.locator("#quick-pause").click()
        # Explicit host-only fallback test, not a claim about iOS hardware.
        page.locator("#player").evaluate("(e)=>Object.defineProperty(e,'requestFullscreen',{value:undefined,configurable:true})")
        for width,height in [(390,844),(844,390)]:
            page.set_viewport_size({"width":width,"height":height})
            page.locator("#quick-fullscreen").click()
            expect(page.locator("#player")).to_have_class("immersive")
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            page.locator("#quick-fullscreen").click()
            expect(page.locator("#player")).not_to_have_class("immersive")
        assert not errors and not requests,(errors,requests)
        data={"scope":"Actual Chromium touch/mobile, filters, marker raster, player preference controls, unchanged loaded save and report build. No full DOS parity.",
              "build":build,"scene":expected["state"]["entryId"],"pinkBefore":pink(native),"pinkAfter":pink(subtle),
              "nativeCanvasSha256":hashlib.sha256(native).hexdigest(),"subtleCanvasSha256":hashlib.sha256(subtle).hexdigest(),
              "filters":["pixel","scale2x","smooth","crt"],"originalCanvasUnchangedByFilter":True,"saveUnchangedBySettings":True,
              "rewardControls":True,"resetSettings":True,"viewports":sizes,"touchRepeat":held,"touchRelease":True,"touchCancel":True,"immersiveFallback":True,"missingChapterRejected":True,
              "pageErrors":errors,"networkRequests":requests}
        result.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(data,ensure_ascii=False))
    finally:browser.close()
