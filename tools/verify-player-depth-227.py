"""Real original stair checkpoint, renderer modes, and resident guard.
UI settings do not alter saved game data. No synthetic game state."""
import json,sys,os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,stair,resident,out=map(Path,sys.argv[1:6]);build=int(sys.argv[6])
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    try:
        page=browser.new_page(viewport={"width":1000,"height":850},accept_downloads=True)
        page.on("dialog",lambda d:d.accept())
        errors=[];requests=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def route(r):requests.append(r.request.url);r.abort()
        page.route("http://**/*",route);page.route("https://**/*",route)
        page.set_content(html.read_text(encoding="utf-8"),wait_until="load")
        expect(page.locator("#build-version")).to_contain_text(f"BUILD {build}")
        page.set_input_files("#zip",str(archive.resolve()))
        expect(page.get_by_role("button",name="继续旅程（读取本地进度）")).to_be_enabled(timeout=120000)
        def load(f):
            page.locator("#checkpoint-file").set_input_files(str(f.resolve()))
            expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=60000)
        def issue():
            with page.expect_download(timeout=30000) as dl:page.locator("#report").evaluate("(e)=>e.click()")
            return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
        def image():
            return page.locator("#screen").evaluate("(c)=>c.toDataURL()")
        load(stair)
        before=issue()
        assert before["world"]["scene"]==511 and before["fieldPresentation"]["depth"]=="enhanced"
        assert before["fieldPresentation"]["railRestored"]>0
        if before["nativeUi"].get("pda"):
            assert before["nativeUi"]["pda"]["width"]==41 and before["nativeUi"]["pda"]["height"]==31
        page.locator("#player-settings summary").click()
        rendered={}
        for mode in ["legacy","native","enhanced"]:
            page.select_option("#field-depth",mode)
            r=issue();assert r["fieldPresentation"]["depth"]==mode and not r.get("failure")
            rendered[mode]=image()
        assert rendered["enhanced"]!=rendered["native"]
        with page.expect_download(timeout=30000) as dl:page.locator("#save-progress").click()
        saved=json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
        assert saved["payload"]==json.loads(stair.read_text(encoding="utf-8"))["payload"]
        load(resident)
        r=issue();assert r["world"]["scene"]==202
        old=r["world"]["leader"]["offset"]
        # Same restored checkpoint and same user control, one click each.
        # Run synchronously within one browser event loop turn so the
        # ordinary real-time idle timer cannot advance between controls.
        page.select_option("#resident-collision","avoid")
        page.evaluate("""()=>{document.querySelector('#quick-pause').click();document.querySelector('[data-dir="0"]').click();document.querySelector('#quick-pause').click();}""")
        guarded=issue();assert guarded["world"]["leader"]["offset"]==old and not guarded.get("failure")
        load(resident)
        page.select_option("#resident-collision","native")
        page.evaluate("""()=>{document.querySelector('#quick-pause').click();document.querySelector('[data-dir="0"]').click();document.querySelector('#quick-pause').click();}""")
        entered=issue();assert entered["world"]["leader"]["offset"]!=old and not entered.get("failure")
        assert not errors and not requests,(errors,requests)
        result={"scope":"Actual original resource stair raster modes, save equality, and real player direction control with both resident collision settings.","build":build,"railRestored":before["fieldPresentation"]["railRestored"],"settingsPreserveSave":True,"pdaHotspot":before["nativeUi"].get("pda"),"residentBefore":old,"guarded":guarded["world"]["leader"]["offset"],"nativeEntered":entered["world"]["leader"]["offset"],"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(result,ensure_ascii=False))
    finally:browser.close()
