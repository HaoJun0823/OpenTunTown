from result_boundary_249 import check_prepared_boundary,check_frozen_boundary,check_restored_map
"""Natural battle entry, real victory/defeat and read-only growth preview.
All actions use player controls, with no diagnostic state injection."""
import os,sys,json,time,hashlib,base64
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
            try:
                with page.expect_download(timeout=30000) as dl:page.locator("#report").evaluate("(e)=>e.click()")
                return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
            except Exception as exc:
                raise AssertionError("Diagnostic download failed: "+str(exc)+"; status="+str(page.locator("#status").text_content())+"; notice="+str(page.locator("#notice").text_content())+"; errors="+str(errors)) from exc
        def click(label):page.get_by_role("button",name=label,exact=True).click()
        def shot(name):
            if len(sys.argv)>7 and not sys.argv[7].startswith("--"):page.locator(".screen-wrap").screenshot(path=sys.argv[7]+"-"+name+".png")
        def check_native():
            expect(page.locator("#in-game-panel")).to_have_attribute("data-kind","battle-native",timeout=60000)
            q=issue();assert not q.get("failure"),q.get("failure")
            assert q["battlePresentation"]=={"controls":"native","partial":[]},q["battlePresentation"]
            return q["battle"]
        mode=route["stage"]
        page.evaluate("""journal=>{
          const m=document.querySelector('#manual');m.checked=true;m.dispatchEvent(new Event('change',{bubbles:true}));
          for(const entry of journal){
            const buttons=[...document.querySelectorAll('#actions button')];
            const b=entry.kind==='tick'?(entry.direction===null?buttons.find(b=>b.textContent==='更新一帧'):
              document.querySelector('[data-dir="'+entry.direction+'"]')):buttons.find(b=>['继续','确认面板'].includes(b.textContent));
            if(!b||b.disabled)throw Error('Missing actual input '+JSON.stringify(entry));
            b.click();
            if(!document.querySelector('#notice').hidden)throw Error(document.querySelector('#notice').textContent);
          }
        }""",route["journal"])
        assert issue()["event"]["encounterId"]==route["encounter"]
        page.get_by_role("button",name="进入原动作战斗（连续GF）",exact=True).click()
        page.locator("#speed").click()
        page.evaluate("""()=>{const m=document.querySelector('#manual');m.checked=false;m.dispatchEvent(new Event('change',{bubbles:true}));}""")
        def wait_turn():
            page.wait_for_function("""()=>!document.getElementById('notice').hidden ||
               (document.getElementById('player').dataset.playback==='idle' &&
               [...document.querySelectorAll('#actions button')].some(b=>b.getAttribute('aria-label')==='原版战斗菜单'||b.textContent==='继续冒险'||b.textContent==='确认面板'))""",timeout=90000)
            q=issue();assert not q.get("failure"),q.get("failure")
            return q
        q=wait_turn();before=q
        assert q["battle"]["encounter"]==route["encounter"]
        expected_roster={a["key"]:a for a in route["initialRoster"]}
        actual={a["key"]:a for a in q["battle"]["party"] if a["active"]}
        assert actual.keys()==expected_roster.keys()
        for key,a in expected_roster.items():
            assert actual[key]["entityId"]==a["id"] and actual[key]["sourceSlot"]==a["sourceSlot"]
        print("Actual battle ready",mode,route["encounter"],flush=True)
        def ring(kind):
            click("原版战斗菜单")
            button=page.locator('[data-battle-command="'+kind+'"]')
            expect(button).to_be_enabled(timeout=20000);button.click()
        def select_stock(ids,kind="skill"):
            ring(kind)
            for tab in range(3):
                page.locator(f'[data-battle-tab="{tab}"]').click()
                for _ in range(40):
                    stock=check_native()["stockMenu"]
                    match=next((i for i,e in enumerate(stock["rows"]) if e and e["id"] in ids and not e.get("reason") and any(t.startswith("E") or t=="FALL" for t in e["targets"])),None)
                    if match is not None:
                        e=stock["rows"][match]
                        if match!=stock["cursor"]["row"]:page.locator(f'[data-battle-stock-row="{match}"]').click()
                        click("确认条目");return e["id"]
                    if not stock["canDown"]:break
                    click("列表向下")
            click("返回行动选择");return None
        def target():
            points=issue()["battleTargetPoints"]
            point=next((p for p in points if p["target"].startswith("E") or p["target"]=="FALL"),None)
            if point:
                box=page.locator("#screen").bounding_box()
                page.mouse.click(box["x"]+(point["x"]+.5)*box["width"]/320,box["y"]+(point["y"]+.5)*box["height"]/200)
                return point
            sel=page.get_by_role("combobox",name="选择有效战斗目标")
            values=sel.locator("option").evaluate_all("(xs)=>xs.map(x=>x.value)")
            valid=next((x for x in values if x.startswith("E") or x=="FALL"),None)
            assert valid,values;sel.select_option(value=valid);click("确认战斗目标")
            return {"target":valid,"auxiliary":True}
        turns=[]
        # Rest is a legitimate original stance. It permits natural
        # defeat without writing HP or modifying enemy definitions.
        for i in range(110):
            v=q["battle"]
            if v["outcome"]:break
            owner=v["ready"].get("party")
            assert owner,v["ready"]
            a=next(x for x in v["party"] if x["key"]==owner)
            if mode=="defeat":
                ring("stance");click("休息");turns.append({"owner":owner,"kind":"rest"})
            else:
                item=select_stock([277],"item")
                assert item==277,"Actual developed stock missing"
                picked=target();turns.append({"owner":owner,"kind":"item","id":item,"point":picked})
            q=wait_turn()
            if i%5==0:print("Actual turn",mode,i+1,q["battle"]["actions"],[(a["entityId"],a["hp"]) for a in q["battle"]["party"] if a["active"]],flush=True)
        else:raise AssertionError("Battle action budget exceeded")
        expected=2 if mode=="growth" else 1
        assert q["battle"]["outcome"]==expected,q["battle"]
        summary=q["battleResultPreview"];assert summary["outcome"]==expected
        assert len(summary["participants"])==3
        assert {x["id"] for x in summary["participants"]}=={x["id"] for x in expected_roster.values()}
        assert not q.get("failure")
        # Responsive result panel remains within the game viewport, and
        # its full contents and continuation remain accessible.
        page.set_viewport_size({"width":390,"height":844})
        expect(page.get_by_role("button",name="继续冒险",exact=True)).to_be_visible()
        old_money=q["script"]["money"];old_cp=q["world"]["party"]["creativePoints"]
        assert old_money==route["money"] and old_cp==route["creative"]
        if mode=="growth":
            reward=summary["reward"];assert reward["money"]==70 and reward["creativePoints"]==0
            assert reward["totalExperience"]==44 and reward["experiencePerSurvivor"]==44//reward["survivors"]
            assert reward["survivors"]==3
            detail=next(x for x in summary["growthDetails"] if x["id"]==1)
            assert detail["from"]==25 and detail["to"]==26
            assert detail["experienceBefore"]==1097 and detail["experienceAfter"]==1111
            assert detail["hpAfter"]==detail["maxHpAfter"]==130
            assert detail["mpAfter"]==detail["maxMpAfter"]==72
            expect(page.locator('[data-growth-slot="4"]')).to_contain_text("Lv 25 → 26")
            expect(page.locator(".battle-reward-preview")).to_be_visible()
        else:
            assert not summary.get("reward") and not summary["growthDetails"]
            assert all(not p["eligible"] and p["hp"]==0 for p in summary["participants"])
            expect(page.locator(".battle-defeat-preview")).to_be_visible()
            expect(page.locator(".battle-reward-preview")).to_have_count(0)
            expect(page.locator("[data-defeat-slot]")).to_have_count(3)
        def raster_hash():
            raw=page.locator("#screen").evaluate("""e=>{
              const a=e.getContext('2d').getImageData(0,0,320,200).data;
              let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.slice(i,i+8192));return btoa(s);
            }""")
            return hashlib.sha256(base64.b64decode(raw)).hexdigest()
        arts=[]
        if mode=="growth":
            art=q["battleResultArt"]
            assert art["kind"]=="reward" and art["page"]==1 and art["pages"]==2,art
            assert art["borderTiles"]==art["expectedBorderTiles"]==52 and art["textGlyphs"]==18 and art["digitSprites"]==5 and not art["partial"]
            expect(page.locator("#in-game-panel")).to_be_hidden()
            expect(page.locator("#save-progress")).to_be_disabled()
            screen=page.locator("#screen").bounding_box()
            button=page.get_by_role("button",name="继续冒险",exact=True).bounding_box()
            assert button["y"]>=screen["y"]+screen["height"]-1,(screen,button)
            h=raster_hash();art["rgbaSha256"]=h;arts.append(art);shot("reward")
            click("战果下一页")
            d=issue();art=d["battleResultArt"]
            assert art["kind"]=="growth" and art["page"]==2 and art["slot"]==4 and art["id"]==1 and art["from"]==25 and art["to"]==26,art
            assert art["borderTiles"]==art["expectedBorderTiles"]==68 and art["textGlyphs"]==33 and art["digitSprites"]==32 and not art["partial"],art
            assert art["stats"]==[{"before":126,"after":130},{"before":70,"after":72},{"before":58,"after":60},{"before":39,"after":41},{"before":27,"after":27}]
            assert d["battleResultPreview"]==summary and d["script"]["money"]==old_money and d["world"]["party"]["creativePoints"]==old_cp
            art["rgbaSha256"]=raster_hash();assert art["rgbaSha256"]!=h;arts.append(art);shot("growth-art")
            click("战果上一页");assert raster_hash()==h
            assert issue()["battleResultPreview"]==summary
        else:
            assert not q.get("battleResultArt")
        shot(mode)
        # Reloading preview / changing presentation cannot publish rewards.
        assert issue()["battleResultPreview"]==summary
        page.locator("#player-settings summary").click()
        page.select_option("#game-ui","legacy")
        assert not issue().get("battleResultPreview")
        page.select_option("#game-ui","game")
        assert issue()["battleResultPreview"]==summary
        assert issue()["script"]["money"]==old_money
        print("Actual result",mode,json.dumps(summary,ensure_ascii=False),flush=True)
        playback=None
        if mode=="growth":
            pre=issue();assert pre["battleResultArt"]["kind"]=="reward"
            page.evaluate("""()=>{
              window.growthPlaybackLabels=[];
              let last='';
              new MutationObserver(()=>{
                const text=document.querySelector('#result-playback-progress')?.textContent??'';
                if(text&&text!==last){window.growthPlaybackLabels.push(text);last=text;}
              }).observe(document.querySelector('#actions'),{childList:true,subtree:true,characterData:true});
            }""")
            skip_growth="--skip-growth" in sys.argv
            if skip_growth and page.locator("#speed").text_content().endswith("开"):page.locator("#speed").click()
            click("播放原版战果演出")
            prepared=check_prepared_boundary(page,issue,pre,int(build)) if int(build)>=249 else None
            expect(page.get_by_text("升级演出 · 2 / 2",exact=True)).to_be_visible(timeout=30000)
            if skip_growth:
                active=issue()
                assert active["resultPlayback"]["phase"]=="growth-hold",active["resultPlayback"]
                assert active["audio"]["playlist"]==[{"id":48,"repeats":1}]
                page.locator("#pause").click()
                frozen=issue()["resultPlayback"]
                page.wait_for_timeout(350)
                assert issue()["resultPlayback"]==frozen
                assert issue()["audio"]["playlist"]==[{"id":48,"repeats":1}]
                page.locator("#pause").click()
                click("跳过战果演出")
            # In fast mode the four-second nominal hold is shorter;
            # inspect the last page after the presentation completes.
            expect(page.get_by_text("战果演出已结束 · 奖励尚未提交",exact=True)).to_be_visible(timeout=30000)
            after=issue();play=after["resultPlayback"]
            assert play["phase"]=="done" and play["award"]==play["counted"]==0 and play["page"]==1 and play["pages"]==2
            assert not play.get("sound")
            assert play["growthMusic"]==[48,0,0,0,0,1,0,0,0,0] and play["growthMusicPages"]==[1],play
            trace=after["audio"]["musicTrace"]
            pretrace=pre["audio"]["musicTrace"]
            assert len(trace)>=len(pretrace)+2,trace
            newtrace=trace[len(pretrace):]
            assert sum(x["kind"]=="configure" and x.get("id")==48 for x in newtrace)==1,newtrace
            assert sum(x["kind"]=="start" and x.get("id")==48 for x in newtrace)==1,newtrace
            assert after["audio"]["playlist"]==pre["audio"]["playlist"],(pre["audio"],after["audio"])
            assert after["audio"]["counters"]["notes"]>pre["audio"]["counters"]["notes"]
            assert sum(x.get("id")==221 and x["kind"]=="play" for x in after["audio"]["sampleTrace"])==(1 if prepared else 0)

            assert after["battleResultArt"]["kind"]=="growth" and after["battleResultArt"]["from"]==25 and after["battleResultArt"]["to"]==26
            if prepared:check_frozen_boundary(after,prepared)
            else:
                assert after["battle"]==pre["battle"] and after["script"]==pre["script"] and after["world"]["party"]==pre["world"]["party"]
                assert after["position"]==pre["position"]
            assert not any(x.get("id")==247 for x in after["audio"]["sampleTrace"])
            labels=page.evaluate("window.growthPlaybackLabels")
            assert labels==["战果等待 · 1 / 2","升级演出 · 2 / 2"],labels
            playback={"mode":"skip-growth" if skip_growth else "complete","final":play,"labels":labels,"noCreativeSample":True,"unchanged":not prepared or prepared["resultBoundary"]["opcode"]==0x46,"committedStateUnchanged":True,"musicTrace":newtrace,"restoredPlaylist":after["audio"]["playlist"],"notesScheduled":after["audio"]["counters"]["notes"]-pre["audio"]["counters"]["notes"]}
            if prepared:playback["draftPartyBefore"]=prepared["world"]["party"];playback["draftPartyAfter"]=after["world"]["party"];playback["finalBoundary"]=after["resultBoundary"];playback["preparedBoundary"]=prepared["resultBoundary"];playback["preparedTrace"]=prepared["trace"][-4:];playback["preparedVictorySound"]=[x for x in prepared["audio"]["sampleTrace"] if x.get("id")==221 and x["kind"]=="play"]
            shot("growth-playback")
        else:
            assert not page.get_by_role("button",name="播放原版战果演出",exact=True).count()
        defeat_playback=None
        if mode=="defeat":
            pre=issue()
            # Observe each published presentation frame and verify the
            # black framebuffer. Pause via the real host control at
            # the initial frame so diagnostics see the entire plan.
            page.evaluate("""()=>{
              const p=document.querySelector('#player'),c=document.querySelector('#screen').getContext('2d');
              const record={frames:[],finished:false,paused:false,fadePaused:false};window.defeatWitness=record;
              let last='';
              const observer=new MutationObserver(()=>{
                const phase=p.dataset.defeatPhase,index=Number(p.dataset.defeatIndex),amount=Number(p.dataset.defeatAmount);
                if(!phase){
                  if(record.frames.length&&(!document.querySelector('#player').dataset.defeatOpcode)&&
                    (record.frames.some(f=>f.phase==='fade')||record.skipRequested||Number(document.querySelector('#build-version').textContent.match(/BUILD (\\d+)/)?.[1])<250)){
                    record.finished=true;observer.disconnect();
                  }return;
                }
                const key=[phase,index,amount].join(':');if(key===last)return;last=key;
                const px=c.getImageData(0,0,320,200).data;
                let sum=0,hash=2166136261;for(let i=0;i<px.length;i+=4){sum+=px[i]+px[i+1]+px[i+2];for(let j=0;j<3;j++)hash=Math.imul(hash^px[i+j],16777619);}
                record.frames.push({phase,index,amount,opcode:Number(p.dataset.defeatOpcode||0),sum,hash:hash>>>0,saveDisabled:document.querySelector('#save-progress').disabled,loadDisabled:document.querySelector('#load-progress-file').disabled});
                if(!record.paused){record.paused=true;document.querySelector('#pause').click();}
                else if(phase==='fade'&&!record.fadePaused&&p.dataset.defeatOpcode==='37'){
                  record.fadePaused=true;document.querySelector('#pause').click();
                }
              });
              observer.observe(p,{attributes:true,attributeFilter:['data-defeat-phase','data-defeat-index','data-defeat-amount']});
            }""")
            click("继续冒险")
            expect(page.locator("#pause")).to_have_text("继续游戏",timeout=30000)
            active=issue()
            plan=active.get("defeatPlayback")
            print("Actual defeat projection",json.dumps(plan,ensure_ascii=False),flush=True)
            assert plan and plan["phase"]=="retreat",plan
            assert plan["plan"]["sweeps"]>0 and len(plan["samples"])==plan["plan"]["sweeps"]+2,plan
            poses=plan["poses"]
            assert len(poses)==len(plan["samples"])
            for sample,pose in zip(plan["samples"],poses):
                assert pose["sweep"]==sample["sweep"] and pose["phase"]==sample["phase"]
                assert len(pose["actors"])==len(sample["actors"])
                if sample["phase"]!="final":
                    for n,a in zip(sample["actors"],pose["actors"]):
                        assert n["entityId"]==a["id"] and n["position"]==a["position"],(n,a)
                else:assert all(a["type"]==3 for a in pose["actors"])
            assert sum(p["draws"] for p in poses)>0
            assert any(len({p["actors"][i]["frameIndex"] for p in poses[:-1]})>1 for i in range(len(poses[0]["actors"])))

            boundaries=[];interstage_confirmations=0
            if build>=250:
                boundary=active["defeatBoundary"]
                assert active["event"]["resultPresentation"]==0x47
                assert active["trace"][-1]["opcode"]==0x47
                assert boundary["opcode"]==0x47 and boundary["plan"]==plan["plan"]
                assert boundary["committedMoney"]==boundary["draftMoney"]==old_money
                assert boundary["committedCreative"]==boundary["draftCreative"]==old_cp
                assert active["world"]["party"]==pre["world"]["party"]
                boundaries.append({"event":active["event"],"boundary":boundary,"trace":active["trace"][-4:]})
            else:
                assert active["battle"]==pre["battle"] and active["script"]==pre["script"] and active["world"]["party"]==pre["world"]["party"] and active["position"]==pre["position"]
            expect(page.locator("#save-progress")).to_be_disabled()
            expect(page.locator("#load-progress-file")).to_be_disabled()
            shot("retreat")
            for key in ["Enter","Escape","j","ArrowLeft"," "]:page.keyboard.press(key)
            page.locator("#manual").evaluate("(e)=>{e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}));}")
            expect(page.locator("#manual")).not_to_be_checked()
            page.wait_for_timeout(250)
            frozen=issue()
            assert frozen["defeatPlayback"]==plan and frozen["position"]==active["position"] and frozen.get("battle")==active.get("battle")
            if build>=250:
                for key in ("event","defeatBoundary","trace","script","position"):assert frozen[key]==active[key],key
                assert frozen["world"]["party"]==active["world"]["party"]
                assert frozen["world"]["randomCursor"]==active["world"]["randomCursor"]
            page.locator("#pause").click()
            if "--skip-defeat" in sys.argv:
                expect(page.locator("#player")).to_have_attribute("data-defeat-phase","retreat")
                page.evaluate("window.defeatWitness.skipRequested=true")
                click("跳过败北演出")
            elif build>=250:
                for _ in range(600):
                    if page.locator("#notice").is_visible():raise AssertionError(page.locator("#notice").text_content())
                    if page.locator("#player").get_attribute("data-defeat-phase")=="fade":break
                    if not page.locator("#player").get_attribute("data-defeat-phase"):
                        cont=page.get_by_role("button",name="继续",exact=True);conf=page.get_by_role("button",name="确认面板",exact=True)
                        if cont.count() and cont.is_visible():cont.click();interstage_confirmations+=1
                        elif conf.count() and conf.is_visible():conf.click();interstage_confirmations+=1
                        else:page.wait_for_timeout(100)
                    else:page.wait_for_timeout(100)
                else:raise AssertionError("Original pre-25 boundary not reached")
                expect(page.locator("#pause")).to_have_text("继续游戏",timeout=30000)
                fading=issue()
                boundary=fading["defeatBoundary"]
                assert fading["event"]["resultPresentation"]==0x25 and boundary["opcode"]==0x25
                assert boundary["plan"]==plan["plan"]
                last47=max(i for i,x in enumerate(fading["trace"]) if x["opcode"]==0x47)
                assert not any(x["opcode"]==0x25 for x in fading["trace"][last47+1:]),fading["trace"][-8:]
                assert fading["script"]==active["script"] and fading["world"]["party"]==active["world"]["party"]
                assert boundary["committedMoney"]==boundary["draftMoney"]==old_money
                assert boundary["committedCreative"]==boundary["draftCreative"]==old_cp
                boundaries.append({"event":fading["event"],"boundary":boundary,"trace":fading["trace"][-4:]})
                page.wait_for_timeout(250)
                frozen_fade=issue()
                for key in ("event","defeatBoundary","trace","script","position","defeatPlayback"):assert frozen_fade[key]==fading[key],key
                assert frozen_fade["world"]["randomCursor"]==fading["world"]["randomCursor"]
                page.locator("#pause").click()
            page.wait_for_function("window.defeatWitness?.finished",timeout=30000)
            witness=page.evaluate("window.defeatWitness")
            frames=witness["frames"]
            assert frames and all(f["saveDisabled"] and f["loadDisabled"] for f in frames),witness
            if "--skip-defeat" not in sys.argv:
                retreat=[f for f in frames if f["phase"]=="retreat"]
                fade=[f for f in frames if f["phase"]=="fade"]
                assert [f["index"] for f in retreat]==list(range(len(plan["samples"]))),witness
                assert [f["amount"] for f in fade]==[5,10,15,20,25,30,35,40,45,50,55,60,63],witness
                assert fade[-1]["sum"]==0 and all(b["sum"]<=a["sum"] for a,b in zip(fade,fade[1:])),witness
                assert len({f["hash"] for f in retreat})>1,witness
            defeat_playback={"mode":"skip" if "--skip-defeat" in sys.argv else "complete","projection":plan,"witness":witness,"frozen":True}
            if build>=250:
                defeat_playback["boundaries"]=boundaries
                defeat_playback["interstageConfirmations"]=interstage_confirmations
            print("Actual defeat playback",json.dumps(defeat_playback,ensure_ascii=False),flush=True)
        else:
            click("继续冒险")
            if build>=253 and mode=="growth":playback["restoredMap"]=check_restored_map(page,issue,after)
        acknowledged=interstage_confirmations if mode=="defeat" and build>=250 else 0
        # Avoid a burst of automatic Blob downloads while the original
        # result script is still presenting frames. Observe real host
        # UI, and fail on a visible engine error; export once stable.
        for i in range(900):
            if page.locator("#notice").is_visible():
                raise AssertionError(page.locator("#notice").text_content())
            if page.locator("#field-controls").is_visible() and page.locator("#save-progress").is_enabled():break
            cont=page.get_by_role("button",name="继续",exact=True)
            conf=page.get_by_role("button",name="确认面板",exact=True)
            if cont.count() and cont.is_visible():cont.click();acknowledged+=1
            elif conf.count() and conf.is_visible():conf.click();acknowledged+=1
            else:page.wait_for_timeout(100)
        else:raise AssertionError("Original result continuation budget exceeded: "+page.locator("#status").text_content())
        if page.locator("#pause").text_content()!="继续游戏":page.locator("#pause").click()
        final=issue()
        party=final["world"]["party"]
        assert final["script"]["money"]==old_money+(summary.get("reward") or {}).get("money",0)
        assert party["creativePoints"]==old_cp+(summary.get("reward") or {}).get("creativePoints",0)
        # Compare committed postbattle registers for the retained real
        # participants. Both selected original scripts retain their roster.
        for row in summary["participants"]:
            slot=row["slot"];a=party["slots"][slot];old=route["mapParty"][slot]
            assert a["id"]==old["id"]==row["id"]
            gain=(summary.get("reward") or {}).get("experiencePerSurvivor",0) if row["eligible"] else 0
            assert a["experience"]==old["experience"]+gain,(a,old,gain)
            if mode=="defeat":assert a["level"]==old["level"] and a["hp"]==0
        for d in summary["growthDetails"]:
            a=party["slots"][d["slot"]]
            assert a["level"]==d["to"] and a["experience"]==d["experienceAfter"]
            assert a["maxHp"]==d["maxHpAfter"] and a["maxMp"]==d["maxMpAfter"]
        if mode=="defeat" and build>=250:
            assert not final.get("defeatBoundary")
            intents=[x for x in final["inputJournal"] if x["intent"] in ("原47撤退演出完成","原25地图恢复提交")]
            assert [x["intent"] for x in intents]==["原47撤退演出完成","原25地图恢复提交"],intents
            defeat_playback["acknowledgementJournal"]=intents
        assert not final.get("battleResultPreview") and not final.get("battleResultArt") and not final.get("resultPlayback") and not final.get("defeatPlayback")
        victory=[x for x in final["audio"]["sampleTrace"] if x.get("id")==221 and x["kind"]=="play"]
        if mode=="growth":
            assert len(victory)==1 and victory[0]["channel"]==3 and victory[0]["loops"]==1,victory
        else:
            assert not victory and not any(x.get("id")==48 for x in final["audio"]["musicTrace"])

        expect(page.locator("#save-progress")).to_be_enabled()
        with page.expect_download(timeout=30000) as dl:page.locator("#save-progress").evaluate("(e)=>e.click()")
        saved=Path(dl.value.path()).read_text(encoding="utf-8")
        page.locator("#checkpoint-file").set_input_files({"name":"battle-outcome.checkpoint","mimeType":"application/json","buffer":saved.encode()})
        expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=60000)
        with page.expect_download(timeout=30000) as dl:page.locator("#save-progress").evaluate("(e)=>e.click()")
        assert Path(dl.value.path()).read_text(encoding="utf-8")==saved
        assert not errors and not requests,(errors,requests)
        result={"scope":"Actual natural browser battle, original bitmap result preview, and original result continuation; no injected outcome. Host preview timing, not DOS pixel parity.","nativeArt":arts,"resultPlayback":playback,"defeatPlayback":defeat_playback,"victorySampleTrace":victory,"musicTrace":final["audio"]["musicTrace"],"build":build,"stage":mode,"encounter":route["encounter"],"routeInputs":len(route["journal"]),"turns":turns,"summary":summary,"continuationConfirmations":acknowledged,"finalScene":final["position"]["scene"],"moneyBefore":old_money,"moneyAfter":final["script"]["money"],"creativeBefore":old_cp,"creativeAfter":party["creativePoints"],"retainedParty":[{"slot":r["slot"],"id":r["id"],"level":party["slots"][r["slot"]]["level"],"experience":party["slots"][r["slot"]]["experience"],"hp":party["slots"][r["slot"]]["hp"]} for r in summary["participants"]],"legacyPreviewToggle":True,"narrowViewport":True,"checkpointExact":True,"checkpointSha256":hashlib.sha256(saved.encode()).hexdigest(),"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        if "--export-local-checkpoint" in sys.argv:Path(str(out)+".checkpoint").write_text(saved,encoding="utf-8")
        print("PASS",json.dumps(result,ensure_ascii=False),flush=True)
    finally:browser.close()
