"""Actual natural late and pre-ending checkpoints; original status and skill
projection only. No injected actors, item use or battle effect."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,late,final,out=map(Path,sys.argv[1:6]);build=int(sys.argv[6])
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
        def click(label):
            page.get_by_role("button",name=label,exact=True).click()
        def issue():
            with page.expect_download(timeout=30000) as dl:page.locator("#report").evaluate("(e)=>e.click()")
            return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
        def save():
            with page.expect_download(timeout=30000) as dl:page.locator("#save-progress").evaluate("(e)=>e.click()")
            return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))["payload"]
        def open_pda():
            page.evaluate("""()=>{
              if(document.querySelector('#pause').textContent==='继续游戏')document.querySelector('#pause').click();
              document.querySelector('#native-pda').click();
            }""")
            expect(page.locator("#in-game-panel")).to_have_attribute("data-kind","pda-native")
            click("角色状态与技能")
        def close_pda():
            page.evaluate("""()=>{
              [...document.querySelectorAll('#actions button')].find(b=>b.getAttribute('aria-label')==='返回地图').click();
              if(document.querySelector('#pause').textContent!=='继续游戏')document.querySelector('#pause').click();
            }""")
        def view(kind,slot,payload):
            d=issue();assert not d.get("failure"),d.get("failure")
            q=d["nativeUi"]["pdaPage"];assert q["view"]==kind,q
            a=payload["state"]["chnaParty"]["slots"][slot]
            b=q["party"]
            assert b["slot"]==slot
            for k in ("id","hp","maxHp","mp","maxMp","level","experience"):assert b[k]==a[k],(k,b,a)
            skills=[]
            for id in a["skills"]:
                if id==0:break
                if id!=6:skills.append(id)
            assert b["skillIds"]==skills,(b,skills)
            return q
        def screenshot(name):
            if len(sys.argv)>7:page.locator(".screen-wrap").screenshot(path=sys.argv[7]+"-"+name+".png")
        original=load(late);open_pda()
        lead=view("status",4,original)
        assert lead["party"]["remainingExperience"]==89 and lead["bitmapRows"]>=4,lead
        assert page.locator("[data-status-slot]").count()==3
        expect(page.get_by_role("button",name="查看 樂樂",exact=True)).to_be_visible()
        expect(page.locator(".party-summary").first).to_contain_text("HP 130/130")
        screenshot("status")
        click("查看已学技能")
        skills=view("skills",4,original)
        assert skills["rows"]==7 and skills["pages"]==2 and skills["bitmapRows"]==7,skills
        click("技能下一页")
        skills2=view("skills",4,original)
        assert skills2["rows"]==4 and skills2["page"]==1
        click("查看技能 神聖治療術")
        expect(page.locator(".pda-description")).to_contain_text("治療所有的同伴")
        expect(page.locator(".party-compact").first).to_have_text("130/130")
        screenshot("skills")
        expect(page.get_by_role("button",name="技能下一页",exact=True)).to_be_disabled()
        click("返回角色状态")
        click("查看 天狼星")
        sirius=view("status",0,original)
        assert sirius["party"]["remainingExperience"]==136
        click("查看已学技能")
        assert view("skills",0,original)["rows"]==1
        click("查看技能 精神鬥氣")
        expect(page.locator(".pda-description")).to_contain_text("天狼星絕招")
        click("返回角色状态");click("查看 走狗");click("查看已学技能")
        assert view("skills",1,original)["rows"]==0
        expect(page.locator(".pda-description")).to_contain_text("尚未学会技能")
        close_pda();assert save()==original,"Party viewing altered actual checkpoint"
        # Five-person real roster, narrow viewport, return to other
        # menus, and verify every actor against its original register.
        end=load(final);page.set_viewport_size({"width":390,"height":844});open_pda()
        final_names=["樂樂","阿康","黑武士","天狼星","獅子王"]
        assert page.locator("[data-status-slot]").count()==5
        all_rows=[]
        for slot,name in zip([4,0,1,2,3],final_names):
            click("查看 "+name)
            q=view("status",slot,end)
            all_rows.append(q["party"])
        box=page.locator("#screen").bounding_box();assert box
        for node in page.locator("#actions button").all():
            b=node.bounding_box();assert b and b["x"]>=box["x"]-1 and b["y"]>=box["y"]-1 and b["x"]+b["width"]<=box["x"]+box["width"]+1 and b["y"]+b["height"]<=box["y"]+box["height"]+1
        click("背包");expect(page.locator("#in-game-panel")).to_have_attribute("data-kind","pda-native")
        assert issue()["nativeUi"]["pdaPage"]["view"]=="bag"
        click("角色状态与技能")
        page.locator("#player-settings summary").click();page.select_option("#game-ui","legacy")
        expect(page.get_by_role("button",name="返回地图",exact=True)).to_be_visible()
        page.select_option("#game-ui","game")
        view("status",4,end)
        close_pda();assert save()==end
        assert not errors and not requests,(errors,requests)
        result={"scope":"Actual natural status and skill browsing, original names and glyphs, three/five active rosters, actual two-page skills and empty list, no field skill use or native tutorial parity.","build":build,"lead":lead,"skillPages":[skills,skills2],"sirius":sirius,"emptySkillList":True,"finalRoster":all_rows,"bothCheckpointsExact":True,"narrowViewport":True,"legacyFallback":True,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(result,ensure_ascii=False))
    finally:browser.close()
