"""Read-only original record and map projection, actual historical saves.
No direct world/VM state writes. Screenshots optional/local."""
import os,sys,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,early,late,out=map(Path,sys.argv[1:6]);build=int(sys.argv[6])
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
            return json.loads(f.read_text(encoding="utf-8"))["payload"]
        def click(label):page.get_by_role("button",name=label,exact=True).click()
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
        def close_pda():
            page.evaluate("""()=>{
              [...document.querySelectorAll('#actions button')].find(b=>b.getAttribute('aria-label')==='返回地图').click();
              if(document.querySelector('#pause').textContent!=='继续游戏')document.querySelector('#pause').click();
            }""")
        def view(kind):
            q=issue()["nativeUi"]["pdaPage"];assert q["view"]==kind,q
            return q
        def records(payload):
            q=view("records");ids=payload["script"]["recordIds"]
            assert q["records"]["ids"]==ids and q["records"]["count"]==len(ids)
            assert q["records"]["offset"]==0 and q["bitmapRows"]==len(ids),q
            assert [int(n) for n in page.locator("[data-record-id]").evaluate_all("(xs)=>xs.map(x=>x.dataset.recordId)")]==ids
            text=page.locator("[data-record-id]").all_text_contents()
            assert all(s.strip() for s in text)
            return {"ids":ids,"text":text,"bitmapRows":q["bitmapRows"]}
        def shot(name):
            if len(sys.argv)>7:page.locator(".screen-wrap").screenshot(path=sys.argv[7]+"-"+name+".png")
        def raster():
            b=page.locator("#native-ui").evaluate("(c)=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")
            return hashlib.sha256(bytes(b)).hexdigest()
        def xy(x,y):
            b=page.locator("#screen").bounding_box();assert b
            return b["x"]+(x+.5)*b["width"]/320,b["y"]+(y+.5)*b["height"]/200
        original=load(early);open_pda();click("任务记录")
        first=records(original)
        assert first["ids"]==[127,128] and first["text"][1].startswith("  "),first
        expect(page.get_by_role("button",name="记录下一页",exact=True)).to_be_disabled()
        shot("records")
        click("地图");m=view("map");assert m["map"]["x"]==0 and m["map"]["y"]==0
        h0=raster()
        click("地图向右");click("地图向下");click("地图向下")
        m=view("map");assert m["map"]["x"]==64 and m["map"]["y"]==96
        assert raster()!=h0
        # Region0 native inclusive rectangle x240..300, y215..265.
        page.mouse.move(*xy(186,134))
        hover=page.locator(".map-location-label").text_content()
        assert hover=="鬼屋",repr(hover)
        page.mouse.click(*xy(186,134))
        m=view("map");assert m["map"]["region"]==0 and m["map"]["name"]==hover,m
        shot("map")
        page.mouse.move(*xy(190,100));page.mouse.down();page.mouse.move(*xy(120,70),steps=8);page.mouse.up()
        m=view("map");assert m["map"]["x"]==134 and m["map"]["y"]==126,m
        # Narrow-screen arrow controls and every native edge clamp.
        page.set_viewport_size({"width":390,"height":844})
        for label in ["地图向右","地图向下"]:
            for _ in range(12):
                b=page.get_by_role("button",name=label,exact=True)
                if b.is_disabled():break
                b.click()
        m=view("map");assert m["map"]["x"]==384 and m["map"]["y"]==272,m
        box=page.locator("#screen").bounding_box()
        for node in page.locator("#actions button").all():
            r=node.bounding_box();assert r and r["x"]>=box["x"]-1 and r["y"]>=box["y"]-1 and r["x"]+r["width"]<=box["x"]+box["width"]+1 and r["y"]+r["height"]<=box["y"]+box["height"]+1
        page.locator("#player-settings summary").click()
        page.select_option("#game-ui","legacy");expect(page.get_by_role("button",name="返回地图",exact=True)).to_be_visible()
        page.select_option("#game-ui","game");assert view("map")["map"]["x"]==384
        click("任务记录");assert records(original)==first
        click("角色状态与技能");view("status");click("任务记录");records(original)
        close_pda();assert save()==original,"Early journal changed actual checkpoint"
        later=load(late);open_pda();click("任务记录")
        second=records(later);assert second["ids"]==[139,140,141],second
        click("地图");view("map");click("背包");view("bag");click("任务记录");records(later)
        close_pda();assert save()==later,"Later journal changed actual checkpoint"
        assert not errors and not requests,(errors,requests)
        report={"scope":"Actual natural record IDs and continuation, original map crop/region selection, drag, edge clamp, narrow viewport, menu switch and two exact unchanged payloads. Not DOS full map UI or travel.","build":build,"early":first,"later":second,"map":{"hover":hover,"selectedRegion":0,"dragOffset":[134,126],"edgeOffset":[384,272],"differentRaster":True},"bothCheckpointsExact":True,"narrowViewport":True,"legacyFallback":True,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(report,ensure_ascii=False),flush=True)
    finally:browser.close()
