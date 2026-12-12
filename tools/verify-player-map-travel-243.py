"""Original PDA map travel using unmodified historical saves."""
import base64
import os,sys,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,early,late,core_report,out=map(Path,sys.argv[1:7]);build=int(sys.argv[7])
core=json.loads(core_report.read_text(encoding="utf-8"))
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    try:
        page=browser.new_page(viewport={"width":1100,"height":900},accept_downloads=True,has_touch=True)
        dialogs=[];accept=[False]
        def dialog(d):
            if not d.message.startswith("前往「"):
                d.accept();return
            dialogs.append(d.message)
            if accept[0]:d.accept()
            else:d.dismiss()
        page.on("dialog",dialog)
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
            if len(sys.argv)>8:page.locator(".screen-wrap").screenshot(path=sys.argv[8]+"-"+name+".png")
        def raster():
            b=page.locator("#native-ui").evaluate("(c)=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")
            return hashlib.sha256(bytes(b)).hexdigest()
        def xy(x,y):
            b=page.locator("#screen").bounding_box();assert b
            return b["x"]+(x+.5)*b["width"]/320,b["y"]+(y+.5)*b["height"]/200

        def fixture(label):
            f=Path(str(core_report)+"."+label+".checkpoint")
            assert hashlib.sha256(f.read_bytes()).hexdigest()==core["saved"][label]["checkpointSha256"]
            return json.loads(f.read_text(encoding="utf-8"))["payload"]
        def rgba_hash():
            raw=page.locator("#screen").evaluate("""e=>{
              const a=e.getContext('2d').getImageData(0,0,320,200).data;
              let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.slice(i,i+8192));
              return btoa(s);
            }""")
            return hashlib.sha256(base64.b64decode(raw)).hexdigest()
        def select_ghost(touch=False):
            click("地图向右");click("地图向下");click("地图向下")
            (page.touchscreen.tap if touch else page.mouse.click)(*xy(186,134))
            assert view("map")["map"]["region"]==0
        def select_church():
            for _ in range(4):click("地图向右")
            page.touchscreen.tap(*xy(175,72))
            assert view("map")["map"]["region"]==25
        def select_square():
            for _ in range(3):click("地图向右")
            for _ in range(5):click("地图向下")
            page.touchscreen.tap(*xy(164,63))
            assert view("map")["map"]["region"]==40
        playback_witnesses=[]
        def arm_pause_after_travel():
            if build<246:
                page.evaluate("""()=>{
                  const pause=()=>{
                    if(document.querySelector('#in-game-panel').dataset.kind!=='pda-native'&&document.querySelector('#pause').textContent!=='继续游戏')
                      document.querySelector('#pause').click();
                  };
                  window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='j')pause();},{once:true});
                  window.addEventListener('click',e=>{if(e.target instanceof Element&&e.target.closest('[data-travel-region]'))pause();},{once:true});
                }""")
                return
            # Witness actual 320x200 displayed fade samples after the
            # production handler paints each frame. Pause through the
            # ordinary UI after the first decrement of the first trip.
            page.evaluate("""first=>{
              const canvas=document.createElement('canvas');canvas.width=320;canvas.height=200;
              const context=canvas.getContext('2d');context.drawImage(document.querySelector('#screen'),0,0);
              context.drawImage(document.querySelector('#native-ui'),0,0);
              const source=context.getImageData(0,0,320,200).data;
              const screen=document.querySelector('#screen').getContext('2d'),player=document.querySelector('#player');
              const record={frames:[],paused:false,finished:false,errors:[]};window.travelWitness=record;
              let previous=-1;
              const observer=new MutationObserver(()=>{
                const phase=player.dataset.mapTravel;
                if(!phase){
                  if(!record.frames.length)return;
                  observer.disconnect();record.finished=true;
                  if(document.querySelector('#pause').textContent!=='继续游戏')document.querySelector('#pause').click();
                  return;
                }
                const frame=Number(player.dataset.travelFrames),amount=Number(player.dataset.travelAmount);
                if(frame===previous)return;previous=frame;
                const pixels=screen.getImageData(0,0,320,200).data;
                let mismatch=0,nonblack=0;
                for(let i=0;i<pixels.length;i+=4){
                  for(let j=0;j<3;j++){
                    const expected=amount===0?source[i+j]:Math.round(Math.max(0,Math.round(source[i+j]*63/255)-amount)*255/63);
                    if(expected!==pixels[i+j])mismatch++;
                    if(pixels[i+j])nonblack++;
                  }
                  if(pixels[i+3]!==source[i+3])mismatch++;
                }
                record.frames.push({phase,frame,amount,remaining:Number(player.dataset.travelRemaining),mismatch,nonblack,
                  saveDisabled:document.querySelector('#save-progress').disabled,loadDisabled:document.querySelector('#load-progress-file').disabled});
                if(first&&frame===1&&!record.paused){
                  record.paused=true;document.querySelector('#pause').click();
                }
              });
              observer.observe(player,{attributes:true,attributeFilter:['data-map-travel','data-travel-frames']});
            }""",not playback_witnesses)
        def finish_playback(label):
            if build<246:return
            if not playback_witnesses:
                expect(page.locator("#pause")).to_have_text("继续游戏",timeout=30000)
                expect(page.locator("#player")).to_have_attribute("data-travel-frames","1")
                before=issue()
                assert before["mapTravelPlayback"]["phase"]=="fade" and before["mapTravelPlayback"]["subtracted"]==5
                assert before["position"]["scene"]==519
                assert before["mapTravelPlayback"]["sourceScene"]==519 and before["mapTravelPlayback"]["destination"]==476
                expect(page.locator("#save-progress")).to_be_disabled()
                expect(page.locator("#load-progress-file")).to_be_disabled()
                expect(page.locator("#field-controls")).to_be_hidden()
                shot("fade")
                count=len(dialogs)
                page.locator("#screen").focus()
                for key in ["j","Enter","Escape","ArrowRight"," "]:page.keyboard.press(key)
                page.locator("#manual").evaluate("(e)=>{e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}));}")
                expect(page.locator("#manual")).not_to_be_checked()
                page.wait_for_timeout(300)
                after=issue()
                assert after["position"]==before["position"] and after["mapTravelPlayback"]==before["mapTravelPlayback"]
                assert after["script"]==before["script"] and after["world"]["party"]==before["world"]["party"]
                assert len(dialogs)==count
                trace=[x for x in before["audio"]["sampleTrace"] if x.get("id")==510]
                assert sum(x["kind"]=="play" for x in trace)==1,trace
                page.locator("#pause").click()
                expect(page.locator("#player")).to_have_attribute("data-map-travel","black",timeout=30000)
                shot("black")
            page.wait_for_function("window.travelWitness?.finished",timeout=30000)
            witness=page.evaluate("window.travelWitness")
            assert witness["finished"] and not witness["errors"]
            frames=witness["frames"]
            assert frames and frames[0]["frame"]==0 and frames[0]["amount"]==0,frames
            assert all(x["mismatch"]==0 and x["saveDisabled"] and x["loadDisabled"] for x in frames),frames
            assert [x["amount"] for x in frames if x["phase"]=="fade"]==list(range(0,63,5)),frames
            black=[x for x in frames if x["phase"]=="black"]
            assert black and all(x["nonblack"]==0 and x["amount"]==63 for x in black),black
            fast=page.locator("#speed").text_content().endswith("开")
            assert [x["remaining"] for x in black]==list(range(700,0,-(240 if fast else 30))),black
            assert len(frames)==(16 if fast else 37),frames
            witness.update({"label":label,"fast":fast,"pixelExact":True,"inputFreezeVerified":not playback_witnesses})
            playback_witnesses.append(witness)
            print("Travel playback",label,len(frames),fast,flush=True)
        plays=0
        def verify(label):
            global plays
            finish_playback(label)
            q=core["saved"][label];d=issue()
            assert d["position"]["phase"]=="field" and d["position"]["scene"]==q["scene"],d["position"]
            assert save()==fixture(label)
            assert rgba_hash()==q["rgbaSha256"],(label,rgba_hash(),q["rgbaSha256"])
            assert d["audio"]["playlist"][0]["id"]==q["audio"][1]["words"][0],d["audio"]
            trace=[t for t in d["audio"]["sampleTrace"] if t.get("id")==510]
            assert trace, d["audio"]
            count=sum(t["kind"]=="play" for t in trace)
            assert count==plays+1,(count,plays,trace)
            plays=count
            shot(label)
            return {"label":label,"scene":q["scene"],"checkpointExact":True,"rgbaSha256":q["rgbaSha256"],"playlist":d["audio"]["playlist"],"sampleTrace":trace}
        original=load(early);open_pda();click("地图");select_ghost()
        assert not issue()["fieldMapTravelUnlocked"]
        expect(page.get_by_text("旅行未解锁 · 仅浏览",exact=True)).to_be_visible()
        assert not page.locator("[data-travel-region]").count()
        page.keyboard.press("j");assert not dialogs
        close_pda();assert save()==original
        late_state=load(late);open_pda();click("地图");select_ghost()
        assert issue()["fieldMapTravelUnlocked"]
        expect(page.get_by_role("button",name="前往 鬼屋",exact=True)).to_be_enabled()
        shot("selection")
        # Cancel with original J confirmation. The canvas was focused
        # by actual map selection, not a test-only keyboard shortcut.
        page.keyboard.press("j");assert len(dialogs)==1
        close_pda();assert save()==late_state
        open_pda();click("地图");select_ghost()
        accept[0]=True;arm_pause_after_travel();page.keyboard.press("j")
        results=[verify("ghost")]
        page.set_viewport_size({"width":390,"height":844})
        if build>=246 and not page.locator("#speed").text_content().endswith("开"):page.locator("#speed").click()
        open_pda();click("地图");select_church()
        box=page.locator("#screen").bounding_box()
        for b in page.locator("#actions button").all():
            r=b.bounding_box();assert r and r["x"]>=box["x"]-1 and r["y"]>=box["y"]-1 and r["x"]+r["width"]<=box["x"]+box["width"]+1 and r["y"]+r["height"]<=box["y"]+box["height"]+1
        shot("mobile-selection")
        arm_pause_after_travel()
        page.get_by_role("button",name="前往 教堂與醫院",exact=True).tap()
        results.append(verify("chain-church"))
        open_pda();click("地图");select_square();arm_pause_after_travel()
        page.get_by_role("button",name="前往 木桶廣場",exact=True).tap()
        results.append(verify("chain-square"))
        assert len(dialogs)==4,dialogs
        final=Path(str(core_report)+".chain-square.checkpoint")
        load(final);assert save()==fixture("chain-square")
        assert issue()["audio"]["playlist"][0]["id"]==56
        load(late);open_pda();click("地图")
        for _ in range(3):click("地图向右")
        for _ in range(2):click("地图向下")
        page.touchscreen.tap(*xy(199,124))
        assert view("map")["map"]["region"]==23
        arm_pause_after_travel()
        page.get_by_role("button",name="前往 這是橋",exact=True).tap()
        finish_playback("edited-music-bridge")
        d=issue();q=core["results"][23]
        assert d["position"]["scene"]==q["scene"]==523,d["position"]
        with page.expect_download(timeout=30000) as dl:page.locator("#save-progress").evaluate("(e)=>e.click()")
        saved=Path(dl.value.path()).read_bytes().rstrip(b"\n")
        assert hashlib.sha256(saved).hexdigest()==q["checkpointSha256"]
        assert rgba_hash()==q["rgbaSha256"]
        assert d["audio"]["playlist"][0]["id"]==q["audio"][1]["words"][0]==56
        trace=[x for x in d["audio"]["sampleTrace"] if x.get("id")==510]
        assert sum(x["kind"]=="play" for x in trace)==1,trace
        results.append({"label":"edited-music-bridge","scene":523,"checkpointExact":True,"rgbaSha256":q["rgbaSha256"],"playlist":d["audio"]["playlist"],"sampleTrace":trace})
        assert len(dialogs)==5
        assert not errors and not requests,(errors,requests)
        result={"scope":"Actual browser permission refusal, J confirmation cancellation, original J travel and three touchscreen trips; exact sequential checkpoints, framebuffer, sample request and edited destination playlist. Not physical mobile or DOS fade/wait parity.","build":build,"lockedUnchanged":True,"cancelUnchanged":True,"dialogs":len(dialogs),"trips":results,"reloadExact":True,"narrowViewport":True,"playbackWitnesses":playback_witnesses,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(result,ensure_ascii=False),flush=True)
    finally:browser.close()
