"""Actual settings, exact checkpoint bytes and live vitals display."""
import os,sys,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,early,core_report,battle_seed,route_file,out=map(Path,sys.argv[1:8]);build=int(sys.argv[8])
core=json.loads(core_report.read_text(encoding="utf-8"))
route_plan=json.loads(route_file.read_text(encoding="utf-8"))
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
            if len(sys.argv)>9:page.locator(".screen-wrap").screenshot(path=sys.argv[9]+"-"+name+".png")

        original=load(early);open_pda();click("系统");click("系统设置")
        expect(page.get_by_role("button",name="切换主角跑步",exact=True)).to_have_text("步行")
        expect(page.get_by_role("button",name="切换生命值显示",exact=True)).to_have_text("数字")
        click("切换主角跑步");click("切换生命值显示")
        q,d=view("system");assert d["fieldSystemSettings"]=={"running":True,"vitalNumbers":False}
        expect(page.get_by_role("button",name="切换主角跑步",exact=True)).to_have_text("跑步")
        expect(page.get_by_role("button",name="切换生命值显示",exact=True)).to_have_text("血条")
        if page.get_by_role("button",name="切换昼夜变化",exact=True).count():
            expect(page.get_by_role("button",name="切换昼夜变化",exact=True)).to_have_text("关闭")
        else:
            expect(page.get_by_text("昼夜插值待迁移",exact=True)).to_be_visible()
        shot("settings")
        page.set_viewport_size({"width":390,"height":844})
        box=page.locator("#screen").bounding_box()
        for node in page.locator("#actions button").all():
            r=node.bounding_box();assert r and r["x"]>=box["x"]-1 and r["y"]>=box["y"]-1 and r["x"]+r["width"]<=box["x"]+box["width"]+1 and r["y"]+r["height"]<=box["y"]+box["height"]+1
        click("返回系统");close_pda()
        changed=json.loads(Path(str(core_report)+".checkpoint").read_text(encoding="utf-8"))["payload"]
        assert save()==changed
        load(Path(str(core_report)+".checkpoint"));assert save()==changed
        open_pda();click("系统");click("系统设置")
        expect(page.get_by_role("button",name="切换主角跑步",exact=True)).to_have_text("跑步")
        click("切换主角跑步");click("切换生命值显示")
        click("返回系统");close_pda();assert save()==original
        # Actual natural single-target recovery chooser under bars.
        load(Path(str(core_report)+".checkpoint"));open_pda();click("背包")
        index=next(i for i,x in enumerate(changed["script"]["inventory"]) if x["id"]==331)
        for _ in range(index//14):click("背包下一页")
        page.locator('[data-bag-id="331"]').click();click("使用 繃帶")
        if 44 not in changed["script"]["flags"]:
            expect(page.get_by_role("button",name="确认面板",exact=True)).to_be_visible(timeout=30000)
            click("确认面板")
        expect(page.locator('[data-recovery-slot="4"]')).to_be_visible(timeout=30000)
        recovery=issue()["nativeUi"]["pdaPage"]["recovery"]
        for t in recovery["targets"]:
            node=page.locator('[data-recovery-slot="'+str(t["slot"])+'"]')
            expect(node).to_have_attribute("data-vitals-mode","bars")
            width=float(node.locator(".recovery-vital-track i").evaluate("(e)=>parseFloat(e.style.width)"))
            expected=100*(min(30,t["before"]*30//t["max"]) if t["max"] else 0)/30
            assert abs(width-expected)<0.01,(width,expected)
        shot("recovery")
        click("取消使用道具");close_pda()
        assert save()["script"]["inventory"]==changed["script"]["inventory"]
        # A separate real battle input, apply only the bar setting and
        # follow the previously independently validated natural route.
        page.set_viewport_size({"width":1100,"height":900})
        battle_original=load(battle_seed);open_pda();click("系统");click("系统设置")
        if issue()["fieldSystemSettings"]["vitalNumbers"]:click("切换生命值显示")
        click("返回系统");close_pda()
        page.evaluate("""dirs=>{
          const m=document.querySelector('#manual');m.checked=true;m.dispatchEvent(new Event('change',{bubbles:true}));
          for(const d of dirs)document.querySelector('[data-dir="'+d+'"]').click();
        }""",route_plan["steps"])
        assert issue()["position"]["phase"]=="script"
        page.evaluate("""events=>{
          for(const kind of events){
            const a=[...document.querySelectorAll('#actions button')].find(b=>['继续','确认面板'].includes(b.textContent));
            if(!a||a.disabled)throw Error('Missing actual script confirmation '+kind);
            a.click();
            if(!document.querySelector('#notice').hidden)throw Error(document.querySelector('#notice').textContent);
          }
        }""",route_plan["events"])
        assert issue()["event"]["encounterId"]==55
        click("进入原动作战斗（连续GF）")
        page.evaluate("""()=>{const m=document.querySelector('#manual');m.checked=false;m.dispatchEvent(new Event('change',{bubbles:true}));}""")
        expect(page.locator("#battle-status-strip")).to_be_visible(timeout=60000)
        expect(page.locator("#battle-status-strip")).to_have_attribute("data-vitals-mode","bars")
        d=issue();assert d["battle"]["encounter"]==55 and d["battle"]["actions"]==0
        rows=d["battleStatus"];assert len(rows)==4
        for row in rows:
            node=page.locator('[data-battle-status-key="'+row["key"]+'"]')
            assert "HP "+str(row["hp"])+"/" not in node.inner_text()
            for key,maxkey in [("hp","maxHp"),("mp","maxMp")]:
                width=float(node.locator(".battle-status-meter."+key+" i").evaluate("(e)=>parseFloat(e.style.width)"))
                expected=100*(min(30,row[key]*30//row[maxkey]) if row[maxkey] else 0)/30
                assert abs(width-expected)<0.01,(row,width,expected)
        shot("battle")
        assert not errors and not requests,(errors,requests)
        report={"scope":"Actual original control-bit save/reload/reversal, read-only bars in recovery and actual naturally reached ORC55 first command. Browser input cadence is independently unit-tested, not a DOS clock differential.","build":build,"settingsExact":True,"restoredExact":True,"reversedExact":True,"recoveryTargets":len(recovery["targets"]),"recoveryBars":True,"battleEncounter":55,"battleRows":rows,"battleBars":True,"battleActions":0,"narrowViewport":True,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(report,ensure_ascii=False),flush=True)
    finally:browser.close()
