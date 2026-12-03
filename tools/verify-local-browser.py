"""Current standalone player, real archived checkpoint, offline-only browser probe."""
import json,sys,os,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,checkpoint,result=map(Path,sys.argv[1:5])
expected=json.loads(checkpoint.read_text(encoding="utf-8"))["payload"]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ["CHROMIUM_PATH"],headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    try:
        page=browser.new_page(viewport={"width":1100,"height":900},accept_downloads=True)
        errors=[];requests=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def route(r):
            requests.append(r.request.url);r.abort()
        page.route("http://**/*",route);page.route("https://**/*",route)
        page.on("dialog",lambda d:d.accept())
        page.set_content(html.read_text(encoding="utf-8"),wait_until="load")
        page.set_input_files("#zip",str(archive.resolve()))
        expect(page.get_by_role("button",name="开始游戏",exact=True)).to_be_visible(timeout=120000)
        page.locator("#checkpoint-file").set_input_files(str(checkpoint.resolve()))
        expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=60000)
        # Manual mode avoids an uncontrolled timer between load and save.
        page.locator("#developer-toggle").click()
        page.locator("#manual").check()
        expect(page.locator("#save-progress")).to_be_enabled(timeout=15000)
        with page.expect_download(timeout=30000) as dl:
            page.locator("#save-progress").click()
        got=json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))["payload"]
        assert got["script"]["recordIds"]==expected["script"]["recordIds"]
        assert got["state"]["entryId"]==expected["state"]["entryId"]
        assert got["script"]["money"]==expected["script"]["money"]
        assert got["script"]["inventory"]==expected["script"]["inventory"]
        pixels=page.locator("#screen").evaluate("(c)=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")
        assert len(pixels)==320*200*4 and len(set(pixels))>2
        page.set_viewport_size({"width":390,"height":844})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not errors and not requests,(errors,requests)
        report={"scope":"Current player imported real late checkpoint; actual UI save, canvas, mobile and zero external requests. Not DOS differential.",
            "scene":got["state"]["entryId"],"records":got["script"]["recordIds"],
            "canvasSha256":hashlib.sha256(bytes(pixels)).hexdigest(),"checkpoint":True,
            "pageErrors":errors,"networkRequests":requests,"mobileNoHorizontalOverflow":True}
        result.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(report,ensure_ascii=False),flush=True)
    finally:
        browser.close()
