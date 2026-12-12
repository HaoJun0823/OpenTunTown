"""Actual UI replay of the sealed 765 conversation; no session injection."""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,seed,tape_file,expected_save,out=map(Path,sys.argv[1:7])
build=int(sys.argv[7])
tape=json.loads(tape_file.read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    try:
        page=browser.new_page(viewport={"width":1100,"height":950},accept_downloads=True)
        page.on("dialog",lambda d:d.accept())
        errors=[];requests=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def abort(r):requests.append(r.request.url);r.abort()
        page.route("http://**/*",abort);page.route("https://**/*",abort)
        page.set_content(html.read_text(encoding="utf-8"),wait_until="load")
        expect(page.locator("#build-version")).to_contain_text(f"BUILD {build}")
        page.set_input_files("#zip",str(archive.resolve()))
        expect(page.get_by_role("button",name="继续旅程（读取本地进度）")).to_be_enabled(timeout=120000)
        page.locator("#checkpoint-file").set_input_files(str(seed.resolve()))
        expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=60000)
        def manual(value):
            page.evaluate("""v=>{const m=document.querySelector('#manual');m.checked=v;m.dispatchEvent(new Event('change',{bubbles:true}));}""",value)
        def issue():
            with page.expect_download(timeout=30000) as dl:page.locator("#report").evaluate("(e)=>e.click()")
            return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
        def click(x,y):
            page.locator("#screen").scroll_into_view_if_needed()
            r=page.locator("#screen").bounding_box();assert r
            page.mouse.click(r["x"]+(x+.5)*r["width"]/320,r["y"]+(y+.5)*r["height"]/200)
        def button(label):
            page.locator("#actions").get_by_role("button",name=label,exact=True).evaluate("(e)=>{if(e.disabled)throw Error('Disabled input');e.click();}")
        manual(True)
        witness=None
        for n,op in enumerate(tape["tape"]):
            if op["kind"]=="click":click(op["x"],op["y"])
            elif op["kind"]=="tick":
                assert op["direction"] is None
                button("更新一帧")
            else:
                assert op["kind"]=="ack" and op["event"]=="dialogue"
                if op.get("offset")==51180:
                    before=issue()
                    assert before["event"]["instruction"]["offset"]==51180
                    assert before["position"]["request"]["reference"]==765
                    assert sha(before["event"]["text"].encode())==tape["speechWitnesses"][0]["textSha256"]
                    manual(False)
                    shown=issue()
                    assert shown["event"]==before["event"] and shown["script"]==before["script"]
                    assert shown["world"]==before["world"]
                    speech=shown["nativeUi"].get("speech")
                    kind=page.locator("#in-game-panel").get_attribute("data-kind")
                    expected=tape["speechWitnesses"][0]
                    if build==274:
                        assert kind=="bitmap-dialogue" and speech=={k:expected[k] for k in ("rectangle","glyphs","borderTiles")},(kind,speech)
                    else:assert build==253 and speech is None and kind=="dialogue",(kind,speech)
                    rgba=page.locator("#native-ui").evaluate("(c)=>Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data)")
                    pixels=sum(rgba[i]>0 for i in range(3,len(rgba),4))
                    witness={"offset":51180,"reference":765,"kind":kind,"speech":speech,
                             "nativeUiPixels":pixels,"nativeUiRasterSha256":sha(bytes(rgba)),
                             "eventAndWorldUnchanged":True,"textSha256":expected["textSha256"]}
                    manual(True)
                    print("Actual target",witness,flush=True)
                button("继续")
            if n%10==0:print("Actual UI input",n+1,flush=True)
        assert witness is not None
        # The actual UI exports the ordinary completed field frame.
        final=issue()
        assert not final.get("failure") and final["position"]["phase"]=="field",final.get("failure")
        with page.expect_download(timeout=30000) as dl:page.locator("#save-progress").evaluate("(e)=>{if(e.disabled)throw Error('Not saveable');e.click();}")
        saved=Path(dl.value.path()).read_bytes()
        Path(str(out)+".checkpoint").write_bytes(saved)
        exact=saved==expected_save.read_bytes()
        assert not errors and not requests,(errors,requests)
        out.write_text(json.dumps({"scope":"Actual archived natural predecessor, browser pointer clicks, confirmation buttons and ordinary manual idle ticks; native UI mode at the target. Not DOS screenshot or timing parity.","build":build,"inputs":len(tape["tape"]),"target":witness,"checkpointByteExact":exact,"checkpointSha256":sha(saved),"pageErrors":errors,"networkRequests":requests},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("Completed actual UI replay; headless byte match:",exact,flush=True)
    finally:browser.close()
