"""Witness actual CHNA46 preparation in a browser without engine injection."""
def check_prepared_boundary(page,issue,pre,build=249):
    # Prior original frame/dialogue waits may legally precede 46.
    # Do not acknowledge the tagged 46 wait until the test finishes.
    for _ in range(900):
        if page.locator("#notice").is_visible():raise AssertionError(page.locator("#notice").text_content())
        if page.locator("#result-playback-progress").count() or page.get_by_text("战果演出已结束 · 奖励尚未提交",exact=True).count():
            break
        cont=page.get_by_role("button",name="继续",exact=True)
        conf=page.get_by_role("button",name="确认面板",exact=True)
        if cont.count() and cont.is_visible():cont.click()
        elif conf.count() and conf.is_visible():conf.click()
        else:page.wait_for_timeout(100)
    else:raise AssertionError("Original 46 presentation boundary was not reached: "+page.locator("#status").text_content())
    q=issue()
    event=q.get("event",{}); boundary=q.get("resultBoundary")
    opcode=event.get("resultPresentation")
    assert event.get("kind")=="wait" and opcode in (0x46,0x48),(event,boundary)
    assert opcode==(0x48 if build>=251 else 0x46)
    assert boundary and boundary["opcode"]==opcode
    assert q["trace"][-1]["opcode"]==opcode,q["trace"][-4:]
    gain=boundary["reward"]["money"] if opcode==0x48 else 0
    assert boundary["committedMoney"]==pre["script"]["money"]
    assert boundary["draftMoney"]==pre["script"]["money"]+gain
    if opcode==0x48:
        assert boundary["progress"]=={"money":boundary["draftMoney"],"base":boundary["committedCreative"],"award":boundary["reward"]["creativePoints"],"counted":boundary["draftCreative"]-boundary["committedCreative"]}
        assert any(x["opcode"]==0x46 for x in q["trace"][:-1])
    if build>=252:
        assert boundary["growth"]["experienceApplied"] is False
        assert boundary["growth"]["applied"]==0
    assert boundary["draftCreative"]==pre["world"]["party"]["creativePoints"]+(boundary.get("progress") or {}).get("counted",0)
    assert {**q["world"]["party"],"creativePoints":pre["world"]["party"]["creativePoints"]}==pre["world"]["party"]
    assert boundary["reward"]["money"]==pre["battleResultPreview"]["reward"]["money"]
    assert q["script"]["money"]==pre["script"]["money"]+gain
    assert q["battleResultPreview"]==pre["battleResultPreview"]
    assert page.locator("#save-progress").is_disabled()
    assert page.locator("#load-progress-file").is_disabled()
    victory=[x for x in q["audio"]["sampleTrace"] if x.get("id")==221 and x["kind"]=="play"]
    assert len(victory)==1 and victory[0]["channel"]==3 and victory[0]["loops"]==1,victory
    return q

def check_frozen_boundary(after,before):
    for key in ("position","script","event","trace"):
        assert after[key]==before[key],key
    a,b=after["resultBoundary"],before["resultBoundary"]
    if b["opcode"]==0x48:
        assert a["progress"]["counted"]==a["progress"]["award"]
        assert a["draftCreative"]==b["committedCreative"]+a["progress"]["award"]
        assert a["committedCreative"]==b["committedCreative"]
        if "growth" in b:
            assert a["growth"]["experienceApplied"] and a["growth"]["complete"]
            assert a["growth"]["applied"]==a["growth"]["total"]
            assert a["growth"]["steps"]==b["growth"]["steps"]
            assert {**a,"draftCreative":b["draftCreative"],"progress":b["progress"],"growth":b["growth"]}==b
            prior=before["world"]["party"];post=after["world"]["party"];reward=before["battleResultPreview"]["reward"]
            eligible={r["slot"] for r in before["battleResultPreview"]["participants"] if r["eligible"]}
            details={r["slot"]:r for r in before["battleResultPreview"]["growthDetails"]}
            assert {**post,"creativePoints":prior["creativePoints"],"slots":prior["slots"]}==prior
            for i,(old,new) in enumerate(zip(prior["slots"],post["slots"])):
                assert new["id"]==old["id"]
                assert new["experience"]==old["experience"]+(reward["experiencePerSurvivor"] if i in eligible else 0)
                d=details.get(i)
                if d:
                    assert new["level"]==d["to"] and new["hp"]==d["hpAfter"] and new["mp"]==d["mpAfter"]
                    assert new["maxHp"]==d["maxHpAfter"] and new["maxMp"]==d["maxMpAfter"]
                    assert new["base"]==[old["base"][0]+d["attackIncrease"],old["base"][1]+d["defenseIncrease"],old["base"][2]+d["rateIncrease"]]
                else:assert new["level"]==old["level"]
        else:
            assert {**a,"draftCreative":b["draftCreative"],"progress":b["progress"]}==b
            assert {**after["world"]["party"],"creativePoints":before["world"]["party"]["creativePoints"]}==before["world"]["party"]
    else:
        assert a==b
        assert after["world"]["party"]==before["world"]["party"]
    assert after["world"]["randomCursor"]==before["world"]["randomCursor"]
    assert after["battleResultPreview"]==before["battleResultPreview"]


def check_restored_map(page,issue,pre):
    q=issue()
    assert q["event"]["kind"]=="wait" and q["event"]["resultMapRestored"] is True,q["event"]
    assert not q.get("battle") and not q.get("battleResultArt") and not q.get("resultPlayback")
    assert not q.get("resultBoundary")
    assert q["trace"][-1]["opcode"]==0x48
    r=q["restoredVictory"]
    assert r["scene"]==q["position"]["scene"]
    assert sum(e["kind"]=="battle-result" and e.get("phase")=="restored" for e in r["events"])==1
    assert sum(e["kind"]=="presentation-request" and e.get("service")=="map-restore" for e in r["events"])==1
    returns=[e["geometry"] for e in r["events"] if e["kind"]=="battle-map-return"]
    assert len(returns)<=1
    if returns:
        g=returns[0];samples=r["returnSamples"]
        assert len(samples)==g["sweeps"]+2
        assert samples[0]["phase"]=="prepared" and samples[-1]["phase"]=="final"
        assert [s["sweep"] for s in samples[1:-1]]==list(range(1,g["sweeps"]+1))
        for a in g["actors"]:
            first=next(x for x in samples[0]["actors"] if x["slot"]==a["slot"])
            last=next(x for x in samples[-1]["actors"] if x["slot"]==a["slot"])
            assert first["position"]==a["from"] and last["position"]==a["target"]
            assert last["moves"]==a["moves"] and last["found"]==a["found"] and not last["active"]
    else:assert r["returnSamples"]==[]
    assert q["script"]["money"]==pre["resultBoundary"]["draftMoney"]
    assert q["world"]["party"]["creativePoints"]==pre["resultBoundary"]["draftCreative"]
    assert page.locator("#player").get_attribute("data-render-mode")=="map"
    assert page.locator("#save-progress").is_disabled()
    assert page.locator("#load-progress-file").is_disabled()
    assert page.locator("#battle-status-strip").is_hidden()
    expect_data=lambda:page.locator("#screen").evaluate("(c)=>c.toDataURL()")
    import hashlib
    sha=lambda:hashlib.sha256(expect_data().encode()).hexdigest()
    first=sha()
    page.wait_for_timeout(300)
    frozen=issue()
    for k in ("event","restoredVictory","trace","script","position"):assert frozen[k]==q[k],k
    assert frozen["world"]["party"]==q["world"]["party"]
    assert frozen["world"]["randomCursor"]==q["world"]["randomCursor"]
    assert sha()==first
    return {"restore":r,"trace":q["trace"][-4:],"event":q["event"],"screenSha256":first,"mapMode":True,"frozen":True,
            "money":q["script"]["money"],"party":q["world"]["party"]}


def arm_first_field_save(page):
    # The callback runs after the actual renderer enables saving,
    # before the next timer task. No session access or state injection.
    page.evaluate('''() => {
        const save=document.querySelector('#save-progress');
        const field=document.querySelector('#field-controls');
        const pause=document.querySelector('#pause');
        if(!save.disabled)throw Error('Expected pre-continuation checkpoint guard');
        const witness={captured:false,observations:0};
        window.firstFieldSaveWitness=witness;
        const observer=new MutationObserver(()=>{
          witness.observations++;
          if(save.disabled||field.hidden||!field.getClientRects().length)return;
          observer.disconnect();
          witness.captured=true;
          if(pause.textContent!=='继续游戏')pause.click();
          witness.paused=pause.textContent==='继续游戏';
        });
        observer.observe(save,{attributes:true,attributeFilter:['disabled']});
        observer.observe(field,{attributes:true,attributeFilter:['hidden','style']});
    }''')
