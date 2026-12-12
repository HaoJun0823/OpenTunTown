"""Explicit diagnostic stock on genuine natural saves. Actual browser
area recovery, no injected HP/RNG/flag/result or direct session calls."""
import os,sys,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,core_report,out=map(Path,sys.argv[1:5]);build=int(sys.argv[5])
report=json.loads(core_report.read_text(encoding="utf-8"))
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
        def click(label):
            page.locator("#actions").get_by_role("button",name=label,exact=True).click()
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
            click("背包")
        def close_pda():
            page.evaluate("""()=>{
              [...document.querySelectorAll('#actions button')].find(b=>b.getAttribute('aria-label')==='返回地图').click();
              if(document.querySelector('#pause').textContent!=='继续游戏')document.querySelector('#pause').click();
            }""")
        def quote(id):
            q=issue()["nativeUi"]["pdaPage"]["recovery"]
            assert q["id"]==id and q["area"] is True,q
            return q
        def select(id,inventory):
            index=next(i for i,x in enumerate(inventory) if x["id"]==id)
            q=issue()["nativeUi"]["pdaPage"]
            assert q["view"]=="bag"
            for _ in range(q["page"]-index//14):click("背包上一页")
            for _ in range(index//14-q["page"]):click("背包下一页")
            page.locator(f'[data-bag-row="{index}"]').click()
        def start(id):
            click("使用 "+{244:"紅藥水",262:"紫藥水"}[id])
        def shot(name):
            if len(sys.argv)>6:page.locator(".screen-wrap").screenshot(path=sys.argv[6]+"-"+name+".png")
        witnesses=[]
        for ci,c in enumerate(report["cases"]):
            label=c["label"]
            seed=Path(str(core_report)+"."+label+".input.checkpoint")
            expected=Path(str(core_report)+"."+label+".output.checkpoint")
            assert hashlib.sha256(seed.read_bytes()).hexdigest()==c["inputSha256"]
            assert hashlib.sha256(expected.read_bytes()).hexdigest()==c["outputSha256"]
            initial=json.loads(seed.read_text(encoding="utf-8"))["payload"]
            final=json.loads(expected.read_text(encoding="utf-8"))["payload"]
            inv=json.loads(json.dumps(initial["script"]["inventory"]))
            load(seed);open_pda()
            first=c["transactions"][0]
            select(first["id"],inv);start(first["id"])
            expect(page.get_by_role("button",name="确认面板",exact=True)).to_be_visible(timeout=30000)
            click("确认面板")
            expect(page.locator('[data-recovery-slot="4"]')).to_be_visible(timeout=30000)
            q=quote(first["id"]);assert len(q["targets"])==initial["state"]["chnaParty"]["count"]+1
            click("取消使用道具");close_pda();cancel=save()
            assert cancel["state"]["chnaParty"]==initial["state"]["chnaParty"]
            assert cancel["state"]["randomCursor"]==initial["state"]["randomCursor"]
            assert cancel["script"]["inventory"]==inv
            assert 44 in cancel["script"]["flags"] and cancel["completed"][-1]["reference"]==508
            open_pda()
            transactions=[]
            for ti,tx in enumerate(c["transactions"]):
                id,slot=tx["id"],tx["slot"]
                select(id,inv);start(id)
                q=quote(id);r=next(x for x in q["targets"] if x["slot"]==slot)
                assert r["kind"]=="ready" and r["area"]==tx["area"] and r["draw"]==tx["draw"],r
                if ci==0 and ti==0:
                    shot("leader-full")
                    page.set_viewport_size({"width":390,"height":844})
                    box=page.locator("#screen").bounding_box()
                    for node in page.locator("#actions button").all():
                        b=node.bounding_box();assert b and b["x"]>=box["x"]-1 and b["y"]>=box["y"]-1 and b["x"]+b["width"]<=box["x"]+box["width"]+1 and b["y"]+b["height"]<=box["y"]+box["height"]+1
                    page.locator("#player-settings summary").click()
                    page.select_option("#game-ui","legacy")
                    expect(page.get_by_role("button",name="取消使用道具",exact=True)).to_be_visible()
                    page.select_option("#game-ui","game")
                    assert quote(id)==q
                page.locator(f'[data-recovery-slot="{slot}"]').click()
                if tx["area"]["stockConsumed"]:
                    row=next(x for x in inv if x["id"]==id);row["count"]-=1
                    if row["count"]==0:inv.remove(row)
                transactions.append({"id":id,"slot":slot,"amount":r["amount"],"area":r["area"]})
                if ci==1 and ti==0:shot("injured-after-red")
            # Full roster: modern no-benefit guard blocks all anchors.
            select(244,inv);start(244);q=quote(244)
            assert all(t["kind"]=="full" for t in q["targets"])
            for node in page.locator("[data-recovery-slot]").all():expect(node).to_be_disabled()
            click("取消使用道具");close_pda()
            assert save()==final,label
            load(expected);assert save()==final
            witnesses.append({"label":label,"scene":c["scene"],"inputSha256":c["inputSha256"],"outputSha256":c["outputSha256"],"transactions":transactions,"cancelNoChangeExceptTutorial":True,"fullTargetsDisabled":True,"checkpointExact":True,"reloadExact":True})
            print("PASS",label,flush=True)
        assert not errors and not requests,(errors,requests)
        result={"scope":"Actual browser area-recovery transactions on explicit diagnostic stock added to three genuine natural saves; exact independent core outputs; no natural acquisition or DOS runtime parity.","build":build,"witnesses":witnesses,"narrowViewport":True,"legacyDuringTargetSelection":True,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(result,ensure_ascii=False),flush=True)
    finally:browser.close()
