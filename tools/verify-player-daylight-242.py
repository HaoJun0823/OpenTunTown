"""Actual day/night setting, natural time witnesses and framebuffer hashes."""
import base64
import os,sys,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,early,core_report,out=map(Path,sys.argv[1:6]);build=int(sys.argv[6])
core=json.loads(core_report.read_text(encoding="utf-8"))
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

        def rgba_hash():
            raw=page.locator("#screen").evaluate("""e=>{
                const a=e.getContext('2d').getImageData(0,0,320,200).data;
                let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.slice(i,i+8192));
                return btoa(s);
            }""")
            return hashlib.sha256(base64.b64decode(raw)).hexdigest()
        def fixture(label):
            f=Path(str(core_report)+"."+label+".checkpoint")
            assert hashlib.sha256(f.read_bytes()).hexdigest()==core["states"][label]["sha256"]
            return f
        original=load(early);open_pda();click("系统");click("系统设置")
        expect(page.get_by_role("button",name="切换昼夜变化",exact=True)).to_have_text("关闭")
        click("切换昼夜变化")
        expect(page.get_by_role("button",name="切换昼夜变化",exact=True)).to_have_text("开启")
        d=issue()["fieldDaylight"];assert d["enabled"] and not d["applied"]
        shot("settings")
        click("返回系统");close_pda()
        assert save()==json.loads(fixture("enabled").read_text(encoding="utf-8"))["payload"]
        # Toggle off without ticking: exact old-format payload.
        open_pda();click("系统");click("系统设置");click("切换昼夜变化")
        click("返回系统");close_pda();assert save()==original
        results=[]
        for label in ["dawn","day","dusk","night","indoor"]:
            q=core["states"][label];expected=load(fixture(label))
            assert save()==expected
            d=issue()["fieldDaylight"]
            assert d==q["daylight"],(label,d,q["daylight"])
            actual=rgba_hash()
            assert actual==q["rgbaSha256"],(label,actual,q["rgbaSha256"])
            shot(label)
            open_pda();assert not issue()["fieldDaylight"]["applied"]
            click("系统");click("系统设置")
            expect(page.get_by_role("button",name="切换昼夜变化",exact=True)).to_have_text("开启")
            # Actual 390px setting and off-state render, same frame and
            # exact underlying original palette from the natural input.
            if label=="night":page.set_viewport_size({"width":390,"height":844})
            click("切换昼夜变化");click("返回系统");close_pda()
            raw=rgba_hash();assert raw==q["rawRgbaSha256"],(label,raw,q["rawRgbaSha256"])
            clean=json.loads(json.dumps(expected));del clean["state"]["chnaPresentation"]["daylight"]
            assert save()==clean
            results.append({"label":label,"scene":q["scene"],"time":q["time"],"enabledHash":actual,"disabledHash":raw,"applied":d["applied"],"checkpointExact":True})
        # Drive the live player frame button from a natural dusk
        # boundary; compare each transition to the independent oracle.
        load(fixture("dusk-start"))
        page.evaluate("""()=>{
          const m=document.querySelector('#manual');m.checked=true;m.dispatchEvent(new Event('change',{bubbles:true}));
        }""")
        d=issue()["fieldDaylight"];cur=d["current"];counter=d["counter"];steps=[]
        for _ in range(8):
            click("更新一帧")
            d=issue()["fieldDaylight"]
            assert d["applied"] and d["target"]==[148,109,21]
            for __ in range(30):
                counter=(counter+1)%256
                if counter>=d["interval"]:
                    counter=0
                    cur=[v+(1 if v<t else -1 if v>t else 0) for v,t in zip(cur,d["target"])]
            assert d["current"]==cur and d["counter"]==counter,(d,cur,counter)
            steps.append({"current":cur[:],"counter":counter,"rgbaSha256":rgba_hash()})
        assert len({x["rgbaSha256"] for x in steps})>1
        assert not errors and not requests,(errors,requests)
        result={"scope":"Actual browser setting toggle, five natural field witnesses, enabled/disabled framebuffer hashes, save/reload and eight real field updates. No DOS hardware timing claim.","build":build,"settingReversible":True,"menuSuppressed":True,"witnesses":results,"liveTransition":steps,"narrowViewport":True,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(result,ensure_ascii=False),flush=True)
    finally:browser.close()
