"""Native system artwork, actual local save/load, independent audio
controls and original map position, using two historical natural saves."""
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
        def close_pda():
            page.evaluate("""()=>{
              [...document.querySelectorAll('#actions button')].find(b=>b.getAttribute('aria-label')==='返回地图').click();
              if(document.querySelector('#pause').textContent!=='继续游戏')document.querySelector('#pause').click();
            }""")
        def view(kind):
            d=issue();q=d["nativeUi"]["pdaPage"];assert q["view"]==kind,q
            return q,d
        def shot(name):
            if len(sys.argv)>7:page.locator(".screen-wrap").screenshot(path=sys.argv[7]+"-"+name+".png")
        original=load(early);open_pda();click("系统")
        q,d=view("system")
        assert [c["command"] for c in q["system"]["controls"]]==["load","effects","music","save","settings","exit"]
        assert d["audio"]["mix"]=={"musicEnabled":True,"effectsEnabled":True,"musicVolume":100,"effectsVolume":100}
        shot("system")
        click("音效：开");click("音乐：开")
        q,d=view("system");assert not q["system"]["effectsEnabled"] and not q["system"]["musicEnabled"]
        assert not d["audio"]["mix"]["musicEnabled"] and not d["audio"]["mix"]["effectsEnabled"]
        click("音乐：关");click("系统设置")
        expect(page.get_by_role("button",name="切换小时钟",exact=True)).to_have_text("跟随原版")
        click("切换小时钟");expect(page.get_by_role("button",name="切换小时钟",exact=True)).to_have_text("显示")
        click("切换小时钟");expect(page.locator("#clock-hud")).to_have_value("hide")
        old_hit=page.get_by_role("button",name="切换受击显示",exact=True).text_content()
        click("切换受击显示");new_hit=page.get_by_role("button",name="切换受击显示",exact=True).text_content()
        assert old_hit!=new_hit
        expect(page.locator("#hit-display")).to_contain_text(new_hit)
        click("音乐音量减小");click("音乐音量减小");click("音效音量减小")
        q,d=view("system");assert q["system"]["settings"]
        mix=d["audio"]["mix"]
        assert mix=={"musicEnabled":True,"effectsEnabled":False,"musicVolume":80,"effectsVolume":90},mix
        shot("settings")
        page.set_viewport_size({"width":390,"height":844})
        box=page.locator("#screen").bounding_box()
        for node in page.locator("#actions button").all():
            r=node.bounding_box();assert r and r["x"]>=box["x"]-1 and r["y"]>=box["y"]-1 and r["x"]+r["width"]<=box["x"]+box["width"]+1 and r["y"]+r["height"]<=box["y"]+box["height"]+1
        click("返回系统")
        # Actual browser download, while the PDA is open. No extra
        # ordinary field step and no separate fabricated save format.
        with page.expect_download(timeout=30000) as dl:click("保存进度")
        saved=Path(dl.value.path()).read_bytes()
        assert json.loads(saved)["payload"]==original
        view("system")
        click("地图");click("当前位置")
        m,_=view("map")
        assert m["map"]["x"]==115 and m["map"]["y"]==135,m
        assert m["map"]["marker"]=={"selector":0,"anchor":{"x":275,"y":232},"x":143,"y":82},m
        shot("map")
        click("任务记录");view("records");click("系统");view("system")
        close_pda();assert save()==original
        # Real file chooser launched from the original system icon.
        open_pda();click("系统")
        with page.expect_file_chooser(timeout=30000) as chooser:click("读取进度")
        chooser.value.set_files(str(late.resolve()))
        expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=60000)
        later=json.loads(late.read_text(encoding="utf-8"))["payload"]
        assert save()==later
        open_pda();click("地图");click("当前位置")
        m2,d=view("map")
        assert m2["map"]["x"]==338 and m2["map"]["y"]==13,m2
        assert m2["map"]["marker"]=={"selector":18,"anchor":{"x":498,"y":110},"x":143,"y":82},m2
        assert d["audio"]["mix"]==mix
        click("系统");click("系统设置")
        click("切换受击显示");expect(page.get_by_role("button",name="切换受击显示",exact=True)).to_have_text(old_hit)
        click("返回系统");close_pda();assert save()==later
        open_pda();click("系统");click("返回标题")
        expect(page.get_by_role("button",name="开始游戏",exact=True)).to_be_visible(timeout=60000)
        assert not errors and not requests,(errors,requests)
        report={"scope":"Actual original system artwork and player adapters. Real local save download, file chooser load, title return; independent audio mixer and host settings; two native area selectors. No original DOS slot IO or tutorial parity.","build":build,"mix":mix,"clockHud":"hide","hitDisplayToggle":[old_hit,new_hit,old_hit],"nativeCommands":[c["command"] for c in q["system"]["controls"]],"saveSha256":hashlib.sha256(saved).hexdigest(),"savedPayloadExact":True,"bothCheckpointsExact":True,"realLoad":True,"titleReturn":True,"markerExamples":[m["map"],m2["map"]],"narrowViewport":True,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(report,ensure_ascii=False),flush=True)
    finally:browser.close()
