"""Natural pre-ORC55 checkpoint, actual player controls and original raster.
No direct session method calls or diagnostic state injection."""
import os,sys,json,time,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,seed,route_file,out=map(Path,sys.argv[1:6]);build=int(sys.argv[6])
route=json.loads(route_file.read_text())
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    try:
        page=browser.new_page(viewport={"width":1100,"height":900},accept_downloads=True)
        page.on("dialog",lambda d:d.accept())
        errors=[];requests=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def abort(r):requests.append(r.request.url);r.abort()
        page.route("http://**/*",abort);page.route("https://**/*",abort)
        page.set_content(html.read_text(encoding="utf-8"),wait_until="load")
        expect(page.locator("#build-version")).to_contain_text(f"BUILD {build}")
        page.set_input_files("#zip",str(archive.resolve()))
        expect(page.get_by_role("button",name="开始游戏",exact=True)).to_be_visible(timeout=120000)
        page.locator("#checkpoint-file").set_input_files(str(seed.resolve()))
        expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=60000)
        def issue():
            with page.expect_download(timeout=30000) as dl:page.locator("#report").evaluate("(e)=>e.click()")
            return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
        def click(label):page.get_by_role("button",name=label,exact=True).click()
        def shot(name):
            if len(sys.argv)>7 and not sys.argv[7].startswith("--"):page.locator(".screen-wrap").screenshot(path=sys.argv[7]+"-"+name+".png")
        def check_native():
            expect(page.locator("#in-game-panel")).to_have_attribute("data-kind","battle-native",timeout=60000)
            q=issue();assert not q.get("failure"),q.get("failure")
            assert q["battlePresentation"]=={"controls":"native","partial":[]},q["battlePresentation"]
            return q["battle"]
        # Manual clock is an existing player control. Drive the exact
        # direction/button inputs without idle ticks between them.
        page.evaluate("""dirs=>{
          const m=document.querySelector('#manual');m.checked=true;m.dispatchEvent(new Event('change',{bubbles:true}));
          for(const d of dirs)document.querySelector('[data-dir="'+d+'"]').click();
        }""",route["steps"])
        assert issue()["position"]["phase"]=="script"
        # A synchronous click sequence on the actual confirmation buttons,
        # not a direct call to the VM. Verify every one of 262 acknowledgements.
        page.evaluate("""events=>{
          for(const kind of events){
            const a=[...document.querySelectorAll('#actions button')].find(b=>['继续','确认面板'].includes(b.textContent));
            if(!a||a.disabled)throw Error('Missing actual script confirmation '+kind);
            a.click();
            if(!document.querySelector('#notice').hidden)throw Error(document.querySelector('#notice').textContent);
          }
        }""",route["events"])
        assert issue()["event"]["encounterId"]==55
        page.get_by_role("button",name="进入原动作战斗（连续GF）",exact=True).click()
        page.evaluate("""()=>{const m=document.querySelector('#manual');m.checked=false;m.dispatchEvent(new Event('change',{bubbles:true}));}""")
        before=check_native();assert before["encounter"]==55 and before["ready"]["party"]==route["ready"],before["ready"]
        assert before["actions"]==0
        def unchanged(q):
            for k in ("ticks","actions","rngCursor","party","enemies","inventory"):
                assert q[k]==before[k],k
        click("原版战斗菜单")
        expect(page.locator('[data-battle-command="item"]')).to_be_enabled(timeout=15000)
        ring=check_native();unchanged(ring)
        assert page.locator('[data-battle-command]').count()==4
        shot("ring")
        page.locator('[data-battle-command="skill"]').click()
        skill=check_native();unchanged(skill)
        assert skill["stockMenu"]["skill"] is True and page.locator("[data-battle-stock-row]").count()==6
        click("返回行动选择");unchanged(check_native())
        click("原版战斗菜单")
        expect(page.locator('[data-battle-command="item"]')).to_be_enabled(timeout=15000)
        page.locator('[data-battle-command="item"]').click()
        stock=check_native();unchanged(stock)
        assert stock["stockMenu"]["skill"] is False and page.locator("[data-battle-stock-row]").count()==6
        assert page.locator("[data-battle-tab]").count()==3
        page.locator('[data-battle-tab="0"]').click()
        first=check_native()
        assert first["stockMenu"]["tab"]==0
        shot("stock")
        row0=page.locator('[data-battle-stock-row="0"]')
        expect(row0).to_be_enabled()
        row0.focus();row0.press("ArrowDown")
        moved=check_native();unchanged(moved)
        assert moved["stockMenu"]["cursor"]["row"]==1
        page.locator('[data-battle-stock-row="1"]').press("ArrowUp")
        first=check_native();unchanged(first)
        assert first["stockMenu"]["cursor"]["row"]==0
        # Select a legal displayed entry through actual hit controls.
        # Avoid a second click on an already selected row until confirmation.
        rows=first["stockMenu"]["rows"]
        i=next(i for i,e in enumerate(rows) if e and not e.get("reason") and e["targets"])
        if i!=first["stockMenu"]["cursor"]["row"]:page.locator(f'[data-battle-stock-row="{i}"]').click()
        selected=check_native()
        entry=selected["stockMenu"]["rows"][selected["stockMenu"]["cursor"]["row"]]
        click("确认条目")
        target=check_native();unchanged(target)
        assert target["stockMenu"]["chosenId"]==entry["id"]
        expect(page.get_by_role("button",name="确认战斗目标",exact=True)).to_be_disabled()
        # Cancelling must preserve the battle state; the original cache
        # remembers selected row. The actual canvas remains hit-testable.
        click("返回列表")
        q=check_native();unchanged(q)
        assert q["stockMenu"]["cursor"]==selected["stockMenu"]["cursor"]
        click("返回行动选择")
        unchanged(check_native())
        stock_only="--stock-only" in sys.argv
        click("原版战斗菜单")
        expect(page.locator('[data-battle-command="attack"]')).to_be_enabled(timeout=15000)
        if stock_only:
            page.locator('[data-battle-command="item"]').click()
            stock=check_native();unchanged(stock)
            assert stock["stockMenu"]["rows"][stock["stockMenu"]["cursor"]["row"]]["id"]==entry["id"]
            click("确认条目")
        else:page.locator('[data-battle-command="attack"]').click()
        attack=check_native();unchanged(attack)
        # Test actual pointer path and auxiliary target selection at narrow
        # viewport. The target selector is an explicit modern fallback.
        page.set_viewport_size({"width":390,"height":844})
        box=page.locator("#screen").bounding_box();assert box
        for node in page.locator("#actions button,#actions select").all():
            r=node.bounding_box();assert r and r["x"]>=box["x"]-1 and r["y"]>=box["y"]-1 and r["x"]+r["width"]<=box["x"]+box["width"]+1 and r["y"]+r["height"]<=box["y"]+box["height"]+1
        assert page.locator("#screen").evaluate("""c=>{const r=c.getBoundingClientRect();return document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.4)===c}""")
        shot("target")
        # Switch legacy/native while targeting, without spending a turn.
        page.locator("#player-settings summary").click()
        page.select_option("#game-ui","legacy")
        assert issue()["battlePresentation"]["controls"]=="compatible"
        page.select_option("#game-ui","game")
        unchanged(check_native())
        sel=page.get_by_role("combobox",name="选择有效战斗目标")
        sel.select_option(index=1)
        click("确认战斗目标")
        page.locator("#speed").click()
        page.wait_for_function("""()=>document.getElementById('status').textContent.includes('最近原动作') && document.getElementById('player').dataset.playback==='idle' || !document.getElementById('notice').hidden""",timeout=60000)
        after=issue()
        assert not after.get("failure"),after.get("failure")
        assert after["battle"]["actions"]>0
        stock_delta=None
        if stock_only:
            old=next(x["count"] for x in before["inventory"] if x["id"]==entry["id"])
            new=next((x["count"] for x in after["battle"]["inventory"] if x["id"]==entry["id"]),0)
            assert new==old-(entry.get("itemDebit",1)),(old,new,entry)
            stock_delta={"id":entry["id"],"before":old,"after":new}
        assert not errors and not requests,(errors,requests)
        result={"scope":"Actual natural ORC55 entry and original command/stock UI hit regions, read-only selection/cancel, narrow viewport, legacy fallback, actual stock or physical action. Not full DOS battle UI parity.","build":build,"routeSteps":len(route["steps"]),"scriptAcknowledgements":len(route["events"]),"encounter":55,"source":before["ready"]["party"],"nativeRing":True,"nativeSkillList":True,"keyboardNavigation":True,"actualStockCommit":stock_delta,"nativeStockRows":6,"stockId":entry["id"],"selectionUnchanged":True,"targetCanvasUnblocked":True,"legacyFallback":True,"narrowViewport":True,"actionsAfter":after["battle"]["actions"],"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(result,ensure_ascii=False))
    finally:browser.close()
