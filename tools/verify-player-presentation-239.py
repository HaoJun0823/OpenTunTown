"""Actual original first-use CHNA panels, field healing audio requests,
normal/fast finite WAV playback and unchanged numeric transactions."""
import os,sys,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,early,late,area_report,single_report,core_report,out=map(Path,sys.argv[1:9]);build=int(sys.argv[9])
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
        expect(page.locator("#pda-introductions")).to_have_value("show")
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
        def shot(name):
            if len(sys.argv)>10:page.locator(".screen-wrap").screenshot(path=sys.argv[10]+"-"+name+".png")
        labels={"bag":"背包","status":"角色状态与技能","records":"任务记录","map":"地图","system":"系统"}
        original=load(early);open_pda();help_rows=[]
        for row in core["help"]:
            kind,flag,reference=row["page"],row["flag"],row["reference"]
            if kind=="map":page.set_viewport_size({"width":390,"height":844})
            click(labels[kind])
            expect(page.get_by_role("button",name="确认面板",exact=True)).to_be_visible(timeout=30000)
            expect(page.locator("#save-progress")).to_be_disabled()
            # Do not let the host confirmation hide original text.
            screen=page.locator("#screen").bounding_box()
            confirmation=page.get_by_role("button",name="确认面板",exact=True).bounding_box()
            assert screen and confirmation and confirmation["y"]>=screen["y"]+screen["height"]-1,(screen,confirmation)
            expect(page.locator("#in-game-panel")).to_be_hidden()
            d=issue()
            assert flag not in d["script"]["flags"]
            shot(kind)
            click("确认面板")
            expect(page.locator("#in-game-panel")).to_have_attribute("data-kind","pda-native")
            d=issue();assert flag in d["script"]["flags"] and d["nativeUi"]["pdaPage"]["view"]==kind
            help_rows.append({"page":kind,"flag":flag,"reference":reference,"commitAfterConfirm":True})
        close_pda()
        expected=json.loads(Path(str(core_report)+".checkpoint").read_text(encoding="utf-8"))["payload"]
        assert save()==expected
        # Reload the completed first-use save and verify all five pages
        # now open without another tutorial.
        load(Path(str(core_report)+".checkpoint"));open_pda()
        for kind,label in labels.items():
            click(label);expect(page.locator("#in-game-panel")).to_have_attribute("data-kind","pda-native")
            assert issue()["nativeUi"]["pdaPage"]["view"]==kind
        click("系统设置");click("切换栏目首次说明")
        expect(page.locator("#pda-introductions")).to_have_value("skip")
        click("返回系统");close_pda();assert save()==expected
        # Check the new device-side skip policy on the old save; this
        # does not forge a tutorial completion flag or append history.
        load(early);open_pda();click("背包")
        assert issue()["nativeUi"]["pdaPage"]["view"]=="bag"
        close_pda();assert save()==original
        # Actual natural single-target recovery with both audio rates.
        natural=load(late);open_pda();click("背包")
        def select(id,inventory):
            index=next(i for i,x in enumerate(inventory) if x["id"]==id)
            q=issue()["nativeUi"]["pdaPage"]
            for _ in range(q["page"]-index//14):click("背包上一页")
            for _ in range(index//14-q["page"]):click("背包下一页")
            page.locator(f'[data-bag-row="{index}"]').click()
        def start(id,inventory,first=False):
            select(id,inventory);click("使用 "+{331:"繃帶",21:"提神丸",244:"紅藥水",262:"紫藥水"}[id])
            if first:
                expect(page.get_by_role("button",name="确认面板",exact=True)).to_be_visible(timeout=30000)
                click("确认面板")
            expect(page.locator('[data-recovery-slot="4"]')).to_be_visible(timeout=30000)
        def plays():
            return [x for x in issue()["audio"]["sampleTrace"] if x["kind"]=="play" and x.get("id")==106]
        inv=natural["script"]["inventory"]
        start(331,inv,True);assert plays()==[]
        click("取消使用道具");assert plays()==[]
        start(331,inv);page.locator('[data-recovery-slot="1"]').click()
        normal=plays();assert len(normal)==1 and normal[-1]["rate"]==1 and normal[-1]["loops"]==1,normal
        # Change speed using the existing player control; the first
        # finite voice must be retimed or already ended, not loop.
        page.locator("#speed").click()
        start(21,inv);page.locator('[data-recovery-slot="4"]').click()
        fast=plays();assert len(fast)==2 and fast[-1]["rate"]==8 and fast[-1]["loops"]==1,fast
        page.wait_for_timeout(900)
        a=issue()["audio"]
        assert not any(v["id"]==106 for v in a["channels"]),a["channels"]
        close_pda();assert save()==json.loads(Path(str(single_report)+".checkpoint").read_text(encoding="utf-8"))["payload"]
        # The leader-full branch still restores companions without
        # consuming stock or requesting the native sound.
        case="leader-full"
        seed=Path(str(area_report)+"."+case+".input.checkpoint")
        area=load(seed);open_pda();click("背包")
        start(244,area["script"]["inventory"],True);assert plays()==[]
        page.locator('[data-recovery-slot="4"]').click();assert plays()==[]
        close_pda();assert save()==json.loads(Path(str(area_report)+"."+case+".output.checkpoint").read_text(encoding="utf-8"))["payload"]
        assert not errors and not requests,(errors,requests)
        result={"scope":"Actual browser default first-open panels, commit/reload and optional skip; actual original PCM sample play and finite rate behavior (not sound hardware differential). Natural single recovery and explicitly diagnostic area early-return.","build":build,"help":help_rows,"helpCheckpointExact":True,"unobstructedTutorialPanels":True,"noRepeatAfterReload":True,"skipPreservesCheckpoint":True,"normalRate":normal[-1],"fastRate":fast[-1],"finiteVoiceEnded":True,"cancelSilent":True,"areaFullLeaderSilent":True,"numericCheckpointExact":True,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(result,ensure_ascii=False),flush=True)
    finally:browser.close()
