"""Exercise the normal local player, not VM hooks or scene injection.

Usage: python tools/verify-player-launch-129.py player.html CHS.zip result.json
Screenshots are local verification artifacts only.
"""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import sys, os, hashlib, json, time

html,archive,result=map(Path,sys.argv[1:4])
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
    page.set_content(html.read_text(encoding="utf-8"),wait_until="load")
    expect(page.locator("#loader")).to_be_visible()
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
    expect(page.get_by_role("button",name="继续旅程（尚未支持读档）")).to_be_disabled()
    assert "已提交脚本 2" in visible_status(page)
    title_hash=digest(page)
    assert title_hash=="164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362",title_hash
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
    assert panel_hash=="084916bd2831a5962c595ac0abfbce96314544648db961d1011bacf323cf13d4",panel_hash
    report["newGame"]={"originalPanel":panel_hash,"dialogueConfirmations":dialogues,"autoMoviesAndWaits":True}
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
    assert issue["format"]=="OpenTunTown-player-issue" and issue["build"]==129
    assert issue["mode"]=="boot" and issue["position"]["scene"]==8 and issue["paused"]
    assert issue["position"]["frames"]==at_pause
    assert any("移动" in x["intent"] for x in issue["inputJournal"])
    assert issue["world"]["leader"] and issue["script"] and issue["inputJournal"]
    report["field"]={"scene":8,"automaticUpdates":at_pause>initial,"pauseStable":True,"frames":at_pause,"issueReport":True}
    print("normal field and downloadable issue",report["field"],flush=True)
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
