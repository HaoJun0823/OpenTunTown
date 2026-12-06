"""Actual full original folder import and title, without external requests."""
import json,sys,os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,game,result=map(Path,sys.argv[1:4])
build=int(sys.argv[4])
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    try:
        page=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True)
        errors=[];requests=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def route(r):requests.append(r.request.url);r.abort()
        page.route("http://**/*",route);page.route("https://**/*",route)
        page.set_content(html.read_text(encoding="utf-8"),wait_until="load")
        expect(page.locator("#build-version")).to_contain_text(f"BUILD {build}")
        page.locator("#folder").set_input_files(str(game.resolve()))
        expect(page.get_by_role("button",name="继续旅程（读取本地进度）")).to_be_enabled(timeout=120000)
        assert page.locator("#player").get_attribute("data-phase")=="menu"
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not errors and not requests
        report={"scope":"Actual full original installation directory imported through the directory file input; real title, not game completion.","build":build,"title":True,"directoryImport":True,"pageErrors":errors,"networkRequests":requests}
        result.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(report,ensure_ascii=False))
    finally:browser.close()
