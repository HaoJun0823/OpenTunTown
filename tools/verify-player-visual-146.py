"""Exercise the normal local player, not VM hooks or scene injection.

Usage: python tools/verify-player-visual-146.py player.html CHS.zip result.json
Screenshots are local verification artifacts only.
"""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import sys, os, hashlib, json, time

html,archive,result=map(Path,sys.argv[1:4])
expected_build=int(sys.argv[4]) if len(sys.argv)>4 else 146
report={"scope":"Browser-visible local file import, original boot title, new game, normal input/auto clock, diagnostics separation and issue report. Original assets external."}
def digest(page):
    pixels=page.locator("#screen").evaluate("(c)=>Array.from(c.getContext('2d').getImageData(0,0,320,200).data)")
    return hashlib.sha256(bytes(pixels)).hexdigest()
def visible_status(page):
    return page.locator("#status").text_content() or ""
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    page=browser.new_page(viewport={"width":1100,"height":900},accept_downloads=True)
    errors=[];requests=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("request",lambda r:requests.append(r.url) if r.url.startswith(("http:","https:")) else None)
    page.on("dialog",lambda d:d.accept())
    # Test-only observer on the real output connection. No player
    # state injection, no fabricated tone or sample.
    page.evaluate("""() => {
      const observed={oscillators:0,buffers:0,pcmNonzero:0,analysers:[]};
      window.__audioEvidence=observed;
      const connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(dest,...args){
        if(dest instanceof AudioDestinationNode){
          const a=this.context.createAnalyser();a.fftSize=1024;
          connect.call(this,a);observed.analysers.push(a);
        }
        return connect.call(this,dest,...args);
      };
      const os=OscillatorNode.prototype.start;
      OscillatorNode.prototype.start=function(...args){observed.oscillators++;return os.apply(this,args);};
      const bs=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        observed.buffers++;
        if(this.buffer&&this.buffer.getChannelData(0).some(v=>v!==0))observed.pcmNonzero++;
        return bs.apply(this,args);
      };
    }""")
    page.set_content(html.read_text(encoding="utf-8"),wait_until="load")
    expect(page.locator("#loader")).to_be_visible()
    expect(page.locator("#project-link")).to_have_attribute("href","https://github.com/HaoJun0823/OpenTunTown")
    expect(page.locator("#project-link")).to_have_text("https://github.com/HaoJun0823/OpenTunTown")
    expect(page.locator("#player")).to_be_hidden()
    page.set_input_files("#zip",{"name":"invalid.zip","mimeType":"application/zip","buffer":b"bad"})
    expect(page.locator("#load-status")).to_contain_text("载入失败",timeout=15000)
    expect(page.locator("#zip")).to_be_enabled()
    t=time.monotonic()
    page.set_input_files("#zip",str(archive.resolve()))
    page.wait_for_function("""()=>document.querySelector('#screen-dialogue button[aria-label="开始游戏"]') || document.getElementById('load-status').textContent.startsWith('载入失败') || !document.getElementById('notice').hidden""",timeout=90000)
    assert page.locator("#notice").is_hidden(),page.locator("#notice").text_content()
    assert not page.locator("#load-status").text_content().startswith("载入失败"),page.locator("#load-status").text_content()
    expect(page.get_by_role("button",name="开始游戏",exact=True)).to_be_visible(timeout=10000)
    expect(page.locator("#loader")).to_be_hidden()
    expect(page.locator("#developer-panel")).to_be_hidden()
    expect(page.locator("#manual")).not_to_be_checked()
    expect(page.get_by_role("button",name="继续旅程（读取本地进度）")).to_be_enabled()
    assert "已提交脚本 2" in visible_status(page)
    title_hash=digest(page)
    assert title_hash=="164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362",title_hash
    # Title is placed inside the original 114x40 hit rectangle;
    # all three font sizes remain within their row bounds.
    def font_metrics():
        return page.locator("#screen-dialogue").evaluate("""el=>{
          const box=el.getBoundingClientRect(),screen=document.getElementById('screen').getBoundingClientRect();
          return {width:box.width/screen.width*320,height:box.height/screen.height*200,
            font:parseFloat(getComputedStyle(el.querySelector('button')).fontSize)/screen.width*320,
            fits:[...el.querySelectorAll('button')].every(b=>b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1)};
        }""")
    metrics=[]
    for _ in range(3):
        metrics.append(font_metrics());page.locator("#text-size").click()
    assert all(m["fits"] and abs(m["width"]-114)<1 and abs(m["height"]-40)<1 for m in metrics),metrics
    assert sorted(round(m["font"]) for m in metrics)==[11,13,15],metrics
    # Some browsers need a fresh gesture after asynchronous import.
    if page.locator("#audio-strip").get_attribute("data-state")=="locked":
        page.locator("#sound").click()
    expect(page.locator("#audio-status")).to_contain_text("原曲 #8",timeout=15000)
    page.wait_for_function("""()=>window.__audioEvidence.oscillators>0 && window.__audioEvidence.analysers.some(a=>{
      const v=new Float32Array(a.fftSize);a.getFloatTimeDomainData(v);return v.some(x=>Math.abs(x)>.0001);
    })""",timeout=15000)
    title_audio=page.evaluate("()=>({oscillators:window.__audioEvidence.oscillators,analysers:window.__audioEvidence.analysers.length})")
    report["audioTitle"]={**title_audio,"nonzeroOutput":True,"originalTrack":8}
    report["text"]={"nativePixelFontSizes":metrics,"repoLink":True}
    report["title"]={"auto":True,"hash":title_hash,"seconds":round(time.monotonic()-t,2),"debugHidden":True}
    page.screenshot(path=str(result.with_suffix(".title.png")))
    print("automatic original title",report["title"],flush=True)
    # No debug room, no manual boot, no VM calls. Click the real title.
    page.locator("#speed").click()
    page.get_by_role("button",name="开始游戏",exact=True).click()
    assert "已提交脚本 3" in visible_status(page)
    expect(page.locator("#screen-dialogue")).to_be_hidden()
    # Auto-waits and movie updates must reach the first real dialogue.
    page.wait_for_function("""() => Array.from(document.querySelectorAll('#actions button')).some(b=>b.textContent==='继续') || !document.getElementById('notice').hidden""",timeout=30000)
    assert page.locator("#notice").is_hidden(),visible_status(page)
    before=visible_status(page)
    page.wait_for_timeout(250)
    assert visible_status(page)==before,"Dialogue was automatically skipped"
    # Drive only the visible dialogue confirmation, leaving animation
    # and timed waits to the default player clock.
    dialogues=0;start=time.monotonic()
    while time.monotonic()-start<180:
        if page.get_by_role("button",name="确认面板",exact=True).is_visible():break
        if page.locator("#notice").is_visible():raise AssertionError(visible_status(page))
        cont=page.get_by_role("button",name="继续",exact=True)
        if cont.count() and cont.is_visible():
            cont.click();dialogues+=1
        else:page.wait_for_timeout(80)
    else:raise AssertionError("New game did not reach native confirmation: "+visible_status(page))
    assert "场景 8" in visible_status(page)
    panel_hash=digest(page)
    # Batch199 indexed panel and Batch198 glyph write order. The new
    # hash is independently reproduced by verifyNativePanelFrame in the
    # pristine natural opening replay (raw CHAIN, original MENU.WSK,
    # actual map indices and palette). Keep the old preview hash visible.
    legacy_panel="084916bd2831a5962c595ac0abfbce96314544648db961d1011bacf323cf13d4"
    assert panel_hash=="275d13f9c137a6689dc5e2d4b63576518d2cc881a01e743652c2b7501a89eac4",panel_hash
    report["newGame"]={"originalPanel":panel_hash,"legacyPreviewPanel":legacy_panel,
        "dialogueConfirmations":dialogues,"autoMoviesAndWaits":True}
    page.screenshot(path=str(result.with_suffix(".panel.png")))
    print("normal new-game opening",report["newGame"],flush=True)
    # Confirmation enters the actual game, now advancing ordinary frames.
    page.get_by_role("button",name="确认面板",exact=True).click()
    expect(page.locator("#field-controls")).to_be_visible(timeout=10000)
    expect(page.locator("#status")).to_contain_text("已提交脚本 4")
    import re
    get_frame=lambda:int(re.search(r"普通帧 (\d+)",visible_status(page))[1])
    initial=get_frame()
    page.wait_for_function("(n)=>Number(document.getElementById('status').textContent.match(/普通帧 (\\d+)/)?.[1])>n",arg=initial,timeout=10000)
    assert page.locator("#notice").is_hidden(),visible_status(page)
    page.locator("#screen").focus()
    page.keyboard.down("ArrowRight");page.wait_for_timeout(180);page.keyboard.up("ArrowRight")
    page.locator("#pause").click()
    at_pause=get_frame();page.wait_for_timeout(220);assert get_frame()==at_pause
    page.screenshot(path=str(result.with_suffix(".field.png")))
    with page.expect_download(timeout=10000) as d:page.locator("#report").click()
    issue=json.loads(Path(d.value.path()).read_text())
    assert issue["format"]=="OpenTunTown-player-issue" and issue["build"]==expected_build
    a=issue["audio"]
    assert a["archive"]=={"wav":580,"xmi":99},a
    assert a["counters"]["samples"]>0 and a["counters"]["notes"]>0,a
    assert a["counters"]["musicTracks"]>=9,a
    assert a["track"]==2,a
    assert not a["warnings"],a["warnings"]
    evidence=page.evaluate("()=>({oscillators:window.__audioEvidence.oscillators,buffers:window.__audioEvidence.buffers,pcmNonzero:window.__audioEvidence.pcmNonzero})")
    assert evidence["pcmNonzero"]>0,evidence
    report["audioOpening"]={"snapshot":a,"webAudioEvidence":evidence}
    print("audio opening",report["audioOpening"],flush=True)
    assert issue["mode"]=="boot" and issue["position"]["scene"]==8 and issue["paused"]
    assert issue["position"]["frames"]==at_pause
    assert any("移动" in x["intent"] for x in issue["inputJournal"])
    assert issue["world"]["leader"] and issue["script"] and issue["inputJournal"]
    report["field"]={"scene":8,"automaticUpdates":at_pause>initial,"pauseStable":True,"frames":at_pause,"issueReport":True}
    print("normal field and downloadable issue",report["field"],flush=True)
    # Export the actual campaign state, not an issue report.
    expect(page.locator("#save-progress")).to_be_enabled()
    with page.expect_download(timeout=30000) as d:
        page.locator("#save-progress").click()
    saved=Path(d.value.path()).read_text()
    save=json.loads(saved)
    assert save["format"]=="OpenTunTown-engine-checkpoint" and save["version"]==1
    assert save["payload"]["frames"]==at_pause and save["payload"]["mode"]=="boot"
    saved_hash=digest(page)
    # Invalid file leaves current paused game and original frame intact.
    page.locator("#checkpoint-file").set_input_files({"name":"bad.json","mimeType":"application/json","buffer":b"{}"})
    expect(page.locator("#checkpoint-status")).to_contain_text("读取失败")
    assert get_frame()==at_pause and digest(page)==saved_hash
    # Return to the true original title, then import through Continue.
    page.locator("#return-title").click()
    expect(page.get_by_role("button",name="开始游戏",exact=True)).to_be_visible(timeout=30000)
    with page.expect_file_chooser() as chooser:
        page.get_by_role("button",name="继续旅程（读取本地进度）").click()
    chooser.value.set_files({"name":"progress.json","mimeType":"application/json","buffer":saved.encode()})
    expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=30000)
    assert get_frame()==at_pause and digest(page)==saved_hash
    expect(page.locator("#pause")).to_have_text("继续游戏")
    with page.expect_download(timeout=30000) as d:
        page.locator("#save-progress").click()
    assert Path(d.value.path()).read_text()==saved
    page.wait_for_timeout(200);assert get_frame()==at_pause
    report["checkpoint"]={"savedBytes":len(saved.encode()),"frame":at_pause,"scene":8,"pixelHash":saved_hash,
      "invalidImportPreserved":True,"titleContinue":True,"sameExport":True,"pausedAfterLoad":True}
    print("browser checkpoint",report["checkpoint"],flush=True)
    # User-selected original hit display branch applies only to
    # the next battle; changing this option does not tick the world.
    expect(page.locator("#hit-display")).to_have_text("命中：数字")
    page.locator("#hit-display").click()
    expect(page.locator("#hit-display")).to_have_text("命中：血条")
    page.locator("#hit-display").click()
    expect(page.locator("#hit-display")).to_have_text("命中：数字")
    report["hitDisplaySetting"]={"default":"numbers","toggle":"bars","restored":"numbers"}
    expect(page.locator("#battle-clock")).to_have_text("战斗：等待")
    page.locator("#battle-clock").click()
    expect(page.locator("#battle-clock")).to_have_text("战斗：持续")
    page.locator("#battle-clock").click()
    expect(page.locator("#battle-clock")).to_have_text("战斗：等待")
    report["battleClock"]={"default":"wait","toggle":"active","restored":"wait"}
    # Developer switch does not load a test room or alter the live session.
    page.locator("#developer-toggle").click()
    expect(page.locator("#developer-panel")).to_be_visible()
    expect(page.locator("#status")).to_contain_text("场景 8")
    page.locator("#manual").check()
    expect(page.get_by_role("button",name="更新一帧",exact=True)).to_be_visible()
    f0=get_frame();page.wait_for_timeout(200);assert get_frame()==f0
    page.get_by_role("button",name="更新一帧",exact=True).click()
    assert get_frame()==f0+1
    # Scene diagnostics are still deliberately selectable.
    page.select_option("#rooms","202");page.locator("#diagnostic").click()
    expect(page.locator("#status")).to_contain_text("独立地图诊断")
    page.get_by_role("button",name="→",exact=True).click()
    expect(page.locator("#status")).to_contain_text("场景 201")
    report["diagnostics"]={"separate":True,"manualMode":True,"originalRegionRoute":"202 -> 264 -> 201"}
    page.locator("#return-title").click()
    expect(page.get_by_role("button",name="开始游戏",exact=True)).to_be_visible(timeout=30000)
    expect(page.locator("#manual")).not_to_be_checked()
    assert digest(page)==title_hash
    expect(page.locator("#audio-status")).to_contain_text("原曲 #8",timeout=15000)
    page.locator("#sound").click()
    expect(page.locator("#audio-strip")).to_have_attribute("data-state","muted")
    page.locator("#sound").click()
    expect(page.locator("#audio-strip")).to_have_attribute("data-state","playing")
    # Portrait mobile layout: no horizontal overflow, and title is clickable.
    page.set_viewport_size({"width":390,"height":844})
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.screenshot(path=str(result.with_suffix(".mobile.png")))
    report["returnTitle"]={"hash":digest(page),"mobileNoHorizontalOverflow":True}
    assert not errors and not requests,(errors,requests)
    report["pageErrors"]=errors;report["networkRequests"]=requests
    result.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
    print("PASS",json.dumps(report,ensure_ascii=False),flush=True)
    browser.close()
