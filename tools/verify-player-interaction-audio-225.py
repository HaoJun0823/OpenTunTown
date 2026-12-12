"""Original-resource browser regression for the reported courtyard click and audio timing.
No production test hooks or synthetic gameplay state.
"""
import json,sys,os,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
html,archive,checkpoint,game,out=map(Path,sys.argv[1:6])
build=int(sys.argv[6])
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    try:
        page=browser.new_page(viewport={"width":960,"height":860},accept_downloads=True)
        errors=[];requests=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def route(r):requests.append(r.request.url);r.abort()
        page.route("http://**/*",route);page.route("https://**/*",route)
        page.set_content(html.read_text(encoding="utf-8"),wait_until="load")
        expect(page.locator("#build-version")).to_contain_text(f"BUILD {build}")
        page.set_input_files("#zip",str(archive.resolve()))
        expect(page.get_by_role("button",name="继续旅程（读取本地进度）")).to_be_enabled(timeout=120000)
        page.locator("#checkpoint-file").set_input_files(str(checkpoint.resolve()))
        expect(page.locator("#checkpoint-status")).to_contain_text("已读取进度",timeout=60000)
        def issue():
            with page.expect_download(timeout=30000) as dl:page.locator("#report").click()
            return json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
        def click_native(x,y):
            b=page.locator("#screen").bounding_box();assert b
            page.mouse.click(b["x"]+(x+.5)*b["width"]/320,b["y"]+(y+.5)*b["height"]/200)
        before=issue();assert before["world"]["scene"]==481 and before["world"]["leadAnimation"]==14
        page.locator("#quick-pause").click()
        click_native(121,126)
        after=issue()
        assert not after.get("failure"),after.get("failure")
        assert after["position"]["phase"]=="field"
        assert after["position"]["scene"]==481
        assert after["world"]["leadAnimation"]==14
        assert any(r["intent"]=="左键 121,126" for r in after["inputJournal"])
        # Use original live switch coordinates from the alternate boot witness.
        click_native(133,163)
        sw=issue()
        assert not sw.get("failure") and sw["position"]["phase"]=="script"
        assert sw["position"]["request"]["reference"]==114
        page.locator("#quick-pause").click()
        # Explicit UI choice maps to the host audio policy.
        page.locator("#player-settings summary").click()
        expect(page.locator("#sample-speed")).to_have_value("follow")
        page.locator("#speed").click()
        assert issue()["audio"]["sampleRate"]==8
        page.select_option("#sample-speed","native");assert issue()["audio"]["sampleRate"]==1
        page.select_option("#sample-speed","follow");assert issue()["audio"]["sampleRate"]==8
        page.locator("#speed").click();assert issue()["audio"]["sampleRate"]==1
        # Isolated real WebAudio service, using actual original WAV data.
        # The main game remains paused; no audio hooks added to shipping code.
        page.evaluate("""()=>{
          const f=document.createElement('input');f.id='audio-test-file';f.type='file';document.body.append(f);
          const b=document.createElement('button');b.id='audio-test-unlock';b.textContent='Unlock test audio';document.body.append(b);
        }""")
        wav=next(q for q in game.rglob("*") if q.name.upper()=="WAV.LSK")
        page.locator("#audio-test-file").set_input_files(str(wav.resolve()))
        sample=page.evaluate("""async()=>{
          const {WaveArchive}=System.import('core/resource/WaveArchive');
          const {OriginalAudioPlayer}=System.import('player/OriginalAudioPlayer');
          const bytes=new Uint8Array(await document.querySelector('#audio-test-file').files[0].arrayBuffer());
          const waves=new WaveArchive(bytes);
          let sample;
          for(let id=1;id<=waves.count;id++){
            try{const q=waves.sample(id);if(q.info.duration>=1.5&&q.info.duration<=5){sample={id,duration:q.info.duration};break;}}catch{}
          }
          if(!sample)throw Error('No original long PCM witness');
          const audio=new OriginalAudioPlayer(()=>{});
          audio.setResources({waves});audio.setVolume(0);
          document.querySelector('#audio-test-unlock').onclick=()=>audio.unlock();
          window.__audio225={audio,sample};
          return sample;
        }""")
        page.locator("#audio-test-unlock").click()
        page.wait_for_function("window.__audio225.audio.snapshot().state==='running'",timeout=10000)
        audio=page.evaluate("""async()=>{
          const {audio:a,sample:s}=window.__audio225,id=s.id;
          const wait=ms=>new Promise(r=>setTimeout(r,ms)),assert=(v,m)=>{if(!v)throw Error(m);};
          const voice=ch=>a.snapshot().channels.find(v=>v.channel===ch);
          // A finite, repeated original PCM sample changes deadlines while
          // already playing. Switch back before it expires.
          a.dispatch([{kind:'sample-play',id,loops:2,channel:5}]);
          const first=voice(5);assert(first.rate===1,'normal start');
          await wait(70);a.setSampleAcceleration(true);
          const accelerated=voice(5);assert(accelerated.rate===8&&accelerated.until<first.until,'accelerated deadline');
          await wait(60);a.setSampleAcceleration(false);
          const restored=voice(5);assert(restored.rate===1&&restored.until>accelerated.until,'restored deadline');
          a.dispatch([{kind:'sample-release',channel:5}]);assert(!voice(5),'explicit channel release');
          // Real natural end: a finite long sample must now finish in its
          // shortened interval, not occupy the channel for original duration.
          a.setSampleAcceleration(true);
          a.dispatch([{kind:'sample-play',id,loops:1,channel:5}]);
          assert(voice(5)?.rate===8,'finite rate');
          await wait(Math.ceil(s.duration/8*1000)+220);a.pump();
          assert(!voice(5),'finite voice did not end');
          // Original ID release walks 0..5 and stops one match only.
          a.dispatch([{kind:'sample-play',id,loops:0,channel:4},{kind:'sample-play',id,loops:0,channel:1}]);
          assert(voice(1).rate===1&&voice(4).rate===1,'infinite loop rate');
          a.dispatch([{kind:'sample-release',id}]);
          assert(!voice(1)&&voice(4),'first matching ID release');
          a.dispatch([{kind:'sample-release',channel:4}]);
          assert(!voice(4),'second channel release');
          // Reuse after immediate stop must survive a stale onended callback.
          a.dispatch([{kind:'sample-play',id,loops:1,channel:3},{kind:'sample-release',channel:3},{kind:'sample-play',id,loops:0,channel:3}]);
          await wait(80);assert(voice(3)?.loops===0,'replacement voice');
          const snapshot=a.snapshot();assert(!snapshot.warnings.length,'audio warning');
          a.reset();assert(!a.snapshot().channels.length,'reset release');
          return {sample:s,normalDeadline:first.until,acceleratedDeadline:accelerated.until,restoredDeadline:restored.until,
            finiteEnded:true,idReleaseOrder:true,infiniteNormalRate:true,replacementSurvives:true,resetReleased:true,
            traces:snapshot.sampleTrace,warnings:snapshot.warnings};
        }""")
        assert not errors and not requests,(errors,requests)
        data={"scope":"Actual original alternate-route checkpoint, real player pointer and UI preference, original PCM and actual WebAudio lifecycle; not DOS audio timing parity.",
              "build":build,"scene":481,"leadAnimation":14,"emptyClick":[121,126],"switchReference":114,
              "actualPointerPass":True,"speedPreference":True,"audio":audio,"pageErrors":errors,"networkRequests":requests}
        out.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print("PASS",json.dumps(data,ensure_ascii=False))
    finally:browser.close()
