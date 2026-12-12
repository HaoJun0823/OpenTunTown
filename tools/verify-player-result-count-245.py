from result_boundary_249 import check_prepared_boundary,check_frozen_boundary,check_restored_map,arm_first_field_save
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
        before=check_native()
        assert before["encounter"]==55 and before["ready"]["party"]=="P0" and before["actions"]==0
        initial=issue()
        rows=initial["battleStatus"]
        assert [q["key"] for q in rows]==["P2","P0","P1","P3"],rows
        assert page.locator("#battle-status-strip canvas").count()==4
        for row in rows:
            actor=next(a for a in before["party"] if a["key"]==row["key"])
            for k in ("hp","maxHp","mp","maxMp"):assert row[k]==actor[k],(row,actor)
            assert row["ready"]==(row["key"]==before["ready"]["party"])
        assert page.locator("#battle-status-strip").is_visible()
        shot("status")
        def native_mouse(x,y,click=False):
            box=page.locator("#screen").bounding_box();assert box
            xx=box["x"]+(x+.5)*box["width"]/320;yy=box["y"]+(y+.5)*box["height"]/200
            if click:page.mouse.click(xx,yy)
            else:page.mouse.move(xx,yy)
        def ring(kind):
            click("原版战斗菜单")
            expect(page.locator('[data-battle-command="'+kind+'"]')).to_be_enabled(timeout=20000)
            expect(page.locator("#battle-status-strip")).to_be_hidden()
            page.locator('[data-battle-command="'+kind+'"]').click()
        def select_skill(id):
            ring("skill")
            for tab in range(3):
                page.locator(f'[data-battle-tab="{tab}"]').click()
                q=check_native()["stockMenu"]
                match=next((i for i,e in enumerate(q["rows"]) if e and e["id"]==id and not e.get("reason") and e["targets"]),None)
                if match is not None:
                    if match!=q["cursor"]["row"]:page.locator(f'[data-battle-stock-row="{match}"]').click()
                    click("确认条目");return True
            click("返回行动选择");return False
        def pointer_target(preferred=None,check_hover=False):
            q=issue();points=q["battleTargetPoints"]
            enemies=[p for p in points if p["target"].startswith("E") or p["target"]=="FALL"]
            point=next((p for p in enemies if p["target"]==preferred),enemies[0] if enemies else None)
            if point is None:return None
            native_mouse(point["x"],point["y"])
            if check_hover:
                h=issue()
                assert h["battle"]["targetPreview"]["target"]==point["target"],h["battle"].get("targetPreview")
                assert h["battle"]["targetPreview"]["slots"]
                shot("target")
                # Move onto the actual footer, not another legal target.
                page.get_by_role("button",name="返回列表",exact=True).hover()
                assert not issue()["battle"].get("targetPreview"),"Stale target marker over auxiliary UI"
                native_mouse(point["x"],point["y"])
                assert issue()["battle"]["targetPreview"]["target"]==point["target"]
            native_mouse(point["x"],point["y"],True)
            return point
        def wait_turn():
            page.wait_for_function("""()=>!document.getElementById('notice').hidden ||
               (document.getElementById('player').dataset.playback==='idle' &&
               [...document.querySelectorAll('#actions button')].some(b=>b.getAttribute('aria-label')==='原版战斗菜单'||b.textContent==='继续冒险'))""",timeout=90000)
            q=issue();assert not q.get("failure"),q.get("failure")
            return q
        assert select_skill(185),"Actual learned skill missing"
        selected=issue()
        assert selected["battle"]["stockMenu"]["chosenId"]==185
        assert selected["battle"]["rngCursor"]==before["rngCursor"]
        assert selected["battle"]["inventory"]==before["inventory"]
        shot("skill")
        # Actual 390px canvas pointer hit, not the auxiliary select.
        page.set_viewport_size({"width":390,"height":844})
        point=pointer_target("E0",True);assert point
        page.locator("#speed").click()
        q=wait_turn()
        a=next(a for a in q["battle"]["party"] if a["key"]=="P0")
        assert a["mp"]==26,(a,q["battle"])
        assert q["battle"]["inventory"]==before["inventory"]
        assert q["battle"]["actions"]>=1
        assert any(x["intent"]=="原列表目标 "+point["target"] for x in q["inputJournal"]),q["inputJournal"][-8:]
        first={"skill":185,"source":"P0","mpBefore":36,"mpAfter":a["mp"],"point":point,"actions":q["battle"]["actions"]}
        print("Actual learned skill and pointer",json.dumps(first),flush=True)
        attacks=[]
        # Finish the actual encounter by legal visible choices. Use
        # learned skill17 when the real hero can afford it, otherwise
        # ordinary attacks. No forced victory or altered registers.
        for i in range(60):
            if q["battle"]["outcome"]:break
            v=q["battle"];owner=v["ready"].get("party")
            assert owner, v["ready"]
            actor=next(a for a in v["party"] if a["key"]==owner)
            kind="attack"
            if actor["entityId"]==1 and actor.get("mp",0)>=20 and select_skill(17):kind="skill"
            else:ring("attack")
            picked=pointer_target()
            if picked is None:
                # The native box may not intersect the visible viewport
                # in some legal formations. Use existing accessible
                # fallback and record it explicitly rather than fabricate.
                sel=page.get_by_role("combobox",name="选择有效战斗目标")
                values=sel.locator("option").evaluate_all("(xs)=>xs.map(x=>x.value)")
                valid=next((x for x in values if x.startswith("E") or x=="FALL"),None)
                assert valid,values
                sel.select_option(value=valid);click("确认战斗目标")
                picked={"target":valid,"auxiliary":True}
            attacks.append({"kind":kind,"owner":owner,"point":picked})
            q=wait_turn()
        else:raise AssertionError("Natural battle action budget exceeded")
        assert q["battle"]["outcome"]==2,q["battle"]
        assert all(not a["point"].get("auxiliary") for a in attacks),attacks
        r=q["battleResultPreview"];assert r["outcome"]==2
        reward=r["reward"];assert reward["money"]==55 and reward["creativePoints"]==10
        assert reward["totalExperience"]==32
        assert reward["experiencePerSurvivor"]==32//reward["survivors"]
        assert page.locator(".battle-reward-preview").is_visible()
        shot("reward")
        print("Actual victory",json.dumps(r),flush=True)
        # The preview is read-only; money/CP are still the pre-battle
        # committed script/world values. Continue runs actual original
        # post-battle script, not a second award path.
        money_before=q["script"]["money"];cp_before=q["world"]["party"]["creativePoints"]
        assert issue()["battleResultPreview"]==r
        skip="--skip-count" in sys.argv
        if page.locator("#speed").text_content().endswith("开"):page.locator("#speed").click()
        pre=issue()
        assert pre["battleResultArt"]["kind"]=="reward"
        assert not pre.get("resultPlayback")
        # Observe the real progress label. The skip witness activates
        # the visible skip button as soon as two points were displayed.
        page.evaluate("""arg=>{
          window.resultCountWitness=[];
          let last='',skipped=false;
          const observer=new MutationObserver(()=>{
            const e=document.querySelector('#result-playback-progress'),text=e?.textContent??'';
            if(!text||text===last)return;
            last=text;window.resultCountWitness.push(text);
            if(arg.skip&&!skipped&&text.startsWith('创意点 '+(arg.base+2)+' /')){
              skipped=true;
              const b=[...document.querySelectorAll('#actions button')].find(x=>x.textContent==='跳过战果演出');
              if(!b||b.disabled)throw Error('Missing visible skip action');
              b.click();
            }
          });
          observer.observe(document.querySelector('#actions'),{childList:true,subtree:true,characterData:true});
        }""",{"skip":skip,"base":cp_before})
        click("播放原版战果演出")
        prepared=check_prepared_boundary(page,issue,pre,int(build)) if int(build)>=249 else None
        if not skip:
            # Pause the initial reward hold through the ordinary player
            # control, verify the read-only counter cannot advance.
            page.locator("#pause").click()
            frozen=issue()["resultPlayback"]
            page.wait_for_timeout(350)
            assert issue()["resultPlayback"]==frozen
            page.locator("#pause").click()
        expect(page.get_by_text("战果演出已结束 · 奖励尚未提交",exact=True)).to_be_visible(timeout=30000)
        labels=page.evaluate("window.resultCountWitness")
        points=[]
        for text in labels:
            if text.startswith("创意点 "):
                n=int(text.split()[1])
                if not points or points[-1]!=n:points.append(n)
        expected=list(range(cp_before,cp_before+(3 if skip else reward["creativePoints"]+1)))
        assert points==expected,(points,expected,labels)
        after=issue();play=after["resultPlayback"]
        assert play["phase"]=="done" and play["counted"]==play["award"]==10 and play["base"]==cp_before
        assert play["sound"]=={"id":247,"loops":2}
        assert after["battleResultPreview"]==r
        if prepared:check_frozen_boundary(after,prepared)
        else:
            assert after["battle"]==pre["battle"] and after["script"]==pre["script"] and after["world"]["party"]==pre["world"]["party"]
            assert after["position"]==pre["position"]
        trace=[x for x in after["audio"]["sampleTrace"] if x.get("id")==247]
        assert sum(x["kind"]=="play" and x["loops"]==2 for x in trace)==1,trace
        assert sum(x["kind"]=="release-request" for x in trace)==1,trace
        assert not any(x.get("id")==247 for x in after["audio"]["channels"]),after["audio"]
        assert page.get_by_role("button",name="播放原版战果演出",exact=True).count()==0
        assert page.get_by_role("button",name="跳过战果演出",exact=True).count()==0
        shot("count-final")
        playback={"mode":"skip" if skip else "complete","points":points,"labels":labels,"final":play,"trace":trace,"unchanged":not prepared or prepared["resultBoundary"]["opcode"]==0x46,"committedStateUnchanged":True,"pauseVerified":not skip}
        if prepared:playback["draftPartyBefore"]=prepared["world"]["party"];playback["draftPartyAfter"]=after["world"]["party"];playback["finalBoundary"]=after["resultBoundary"];playback["preparedBoundary"]=prepared["resultBoundary"];playback["preparedTrace"]=prepared["trace"][-4:];playback["preparedVictorySound"]=[x for x in prepared["audio"]["sampleTrace"] if x.get("id")==221 and x["kind"]=="play"]
        print("Actual CP playback",json.dumps(playback,ensure_ascii=False),flush=True)
        if "--first-field-save" in sys.argv:arm_first_field_save(page)
        click("继续冒险")
        if build>=253:
            playback["restoredMap"]=check_restored_map(page,issue,after)
            shot("restored-map")
        for i in range(900):
            if page.locator("#notice").is_visible():raise AssertionError(page.locator("#notice").text_content())
            if page.locator("#field-controls").is_visible() and page.locator("#save-progress").is_enabled():break
            cont=page.get_by_role("button",name="继续",exact=True);conf=page.get_by_role("button",name="确认面板",exact=True)
            if cont.count() and cont.is_visible():cont.click()
            elif conf.count() and conf.is_visible():conf.click()
            else:page.wait_for_timeout(100)
        else:raise AssertionError("Original victory continuation budget exceeded")
        # Pause via normal player control, export the actual map save.
        if page.locator("#pause").text_content()!="继续游戏":page.locator("#pause").click()
        final=issue()
        if "--first-field-save" in sys.argv:
            witness=page.evaluate("window.firstFieldSaveWitness")
            assert witness["captured"] and witness["paused"] and final["paused"],witness
            playback["firstFieldSave"]={**witness,"position":final["position"]}
            page.wait_for_timeout(250)
            again=issue()
            for key in ("position","world","script","trace"):assert again[key]==final[key],key
        assert final["script"]["money"]==money_before+reward["money"],(money_before,reward,final["script"]["money"])
        assert final["world"]["party"]["creativePoints"]==cp_before+reward["creativePoints"]
        original=json.loads(seed.read_text(encoding="utf-8"))["payload"]["state"]["chnaParty"]
        # CHNA 320 recruits the three companions only during this
        # encounter and removes them in the actual postbattle script.
        # Compare the battle roster to its own registers, and the
        # surviving map roster to the original map save. Do not treat
        # a dormant prebattle slot as the later recruited actor.
        post=final["world"]["party"]
        assert original["count"]==0 and post["count"]==0
        assert {a["id"] for a in rows}=={1,566,394,397}
        old=original["slots"][4];new=post["slots"][4]
        assert old["id"]==new["id"]==1
        assert new["experience"]==old["experience"]+reward["experiencePerSurvivor"]
        xp=[{"slot":4,"id":1,"before":old["experience"],"after":new["experience"]}]
        roster_transition={"initialMapFollowers":original["count"],"battleParticipants":[a["id"] for a in rows],
          "finalMapFollowers":post["count"],"temporaryCompanions":[a["id"] for a in rows if a["sourceSlot"]!=4]}
        expect(page.locator("#battle-status-strip")).to_be_hidden()
        assert not final.get("battleResultPreview") and not final.get("resultPlayback")
        expect(page.locator("#save-progress")).to_be_enabled()
        with page.expect_download(timeout=30000) as dl:page.locator("#save-progress").evaluate("(e)=>e.click()")
        saved=Path(dl.value.path()).read_text(encoding="utf-8")
        page.locator("#checkpoint-file").set_input_files({"name":"battle-result.checkpoint","mimeType":"application/json","buffer":saved.encode()})
        expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=60000)
        with page.expect_download(timeout=30000) as dl:page.locator("#save-progress").evaluate("(e)=>e.click()")
        assert Path(dl.value.path()).read_text(encoding="utf-8")==saved
        assert not errors and not requests,(errors,requests)
        result={"scope":"Actual natural ORC55; read-only original creative-point playback and one original continuation. Host cadence, not DOS timer parity.","resultPlayback":playback,"build":build,"routeSteps":len(route["steps"]),"scriptAcknowledgements":len(route["events"]),"statusRows":rows,"firstSkill":first,"remainingActions":attacks,"battleOutcome":2,"settlement":r,"moneyBefore":money_before,"moneyAfter":final["script"]["money"],"creativeBefore":cp_before,"creativeAfter":final["world"]["party"]["creativePoints"],"experienceChanges":xp,"rosterTransition":roster_transition,"actualPointerOnly":True,"targetHoverCleared":True,"narrowViewport":True,"sameExportAfterReload":True,"checkpointSha256":hashlib.sha256(saved.encode()).hexdigest(),"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        if "--export-local-checkpoint" in sys.argv:Path(str(out)+".checkpoint").write_text(saved,encoding="utf-8")
        print("PASS",json.dumps(result,ensure_ascii=False))
    finally:browser.close()
