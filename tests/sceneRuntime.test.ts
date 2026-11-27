import type {BattleSettlement} from '../src/core/battle/BattleSettlement.js';
import {describe,expect,it} from 'vitest';
import {SceneCatalog} from '../src/core/scene/SceneCatalog.js';
import {SceneWorld,SceneScriptDraft} from '../src/core/scene/SceneWorld.js';
import {AnimationCatalog,sequenceFrame} from '../src/core/scene/Animation.js';
import {ChapterScripts,inspectScript} from '../src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../src/core/script/ScriptVM.js';
function catalog(){
  // Two aliases for header 132; selector 0 points to it, selector 2 to remote header 240.
  const b=new Uint8Array(512),v=new DataView(b.buffer);
  v.setUint32(0,508,true);v.setUint32(508,65535,true);
  v.setUint32(8,100,true);b.set([68,79,77,79],12);
  [28,54,80].forEach((p,i)=>v.setUint32(16+4*i,p,true));
  [28,54,80].forEach((p,i)=>{v.setUint32(p,20,true);v.setUint32(p+22,i===2?240:132,true);});
  // third entry overlaps table at 100 if stored at 80; move its record before tables safely.
  // The actual table begins at 112.
  v.setUint32(8,112,true);v.setUint32(112,132,true);v.setUint32(116,240,true);
  for(const h of [132,240]){
    b[h+14]=h===132?1:2;
    v.setUint16(h+36,2,true);
    v.setUint32(h+38,20,true);v.setUint32(h+42,24,true);
    for(let i=0;i<2;i++){const p=h+46+22*i;v.setUint16(p,7,true);b[p+8]=16;v.setUint16(p+14,42,true);v.setUint16(p+16,3,true);}
  }
  return new SceneCatalog(b);
}
const words=(...values:number[])=>{
  const b=new Uint8Array(values.length*2),v=new DataView(b.buffer);
  values.forEach((n,i)=>v.setUint16(i*2,n,true));return b;
};
function chapter(body:Uint8Array){
  const b=new Uint8Array(512+3400+body.length+2),v=new DataView(b.buffer);
  b.set([77,90]);for(let i=0;i<1700;i++)v.setUint16(512+2*i,3400,true);
  b.set(body,512+3400);v.setUint16(b.length-2,65535,true);return new ChapterScripts(b);
}
function world(){return new SceneWorld(catalog());}
function draft(w=world()){return new SceneScriptDraft({world:w,entryId:4,currentEntity:1,previewPlayerId:1,playerDirection:2});}
describe('Scene-bound script state',()=>{
  it('shares edits between entry aliases without editing the source world',()=>{
    const w=world(),d=draft(w);
    d.execute(0x1c,[0xffff,9]);
    expect(d.world.entry(4).entities.records[1].field16).toBe(9);
    expect(d.world.entry(5).entities.records[1].field16).toBe(9);
    expect(w.entry(4).entities.records[1].field16).toBe(3);
  });
  it('resolves party before NPC ID and changes only the first matching NPC',()=>{
    const d=draft();d.execute(0x1c,[1,14]);d.execute(0x1c,[7,19]);
    expect(d.playerAnimation).toBe(14);
    expect(d.world.entry(4).entities.records.map(r=>r.field16)).toEqual([19,3]);
  });
  it('patches all matching entities in a remote header using bit15',()=>{
    const d=draft();d.execute(0x15,[2,0x8008,0x8007,3]);
    expect(d.world.entry(6).entities.records.map(r=>r.field08)).toEqual([3,3]);
    expect(d.world.entry(4).entities.records.map(r=>r.field08)).toEqual([16,16]);
  });
  it('sets an explicit index conversation and a 32-bit grid offset',()=>{
    const d=draft();d.execute(0x0a,[0x8000,99]);d.execute(0x15,[0x8000,0xffff,7,0x5678,0x1234]);
    expect(d.world.entry(4).entities.records[0].field14).toBe(99);
    expect(d.world.entry(4).entities.prefixValues[0]).toBe(0x12345678);
  });
  it('does not record a change for absent entity IDs',()=>{
    const d=draft();d.execute(0x15,[0x8000,0x8008,9,3]);expect(d.world.changedHeaders).toEqual([]);
  });
  it('rejects raw header writes and unsupported live memory offsets',()=>{
    const d=draft();expect(()=>d.execute(0x15,[0,0x270f,8,10])).toThrow();
    expect(()=>d.execute(0x15,[0x8000,0x4001,7,1])).toThrow();
  });
  it('preserves a source world when the script stops after a mutation',()=>{
    const w=world(),ch=chapter(words(0x15,0x8000,0x8008,7,3,0x76));
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,scene:{world:w,entryId:4,currentEntity:0}});
    expect(vm.run().kind).toBe('stopped');
    expect(vm.sceneSnapshot!.world.entry(4).entities.records[0].field08).toBe(3);
    expect(w.entry(4).entities.records[0].field08).toBe(16);
  });
});
describe('Animation, audio and wait',()=>{
  it('follows EFFF absolute loops and retains a finite frame sequence',()=>{
    const b=new Uint8Array(90),v=new DataView(b.buffer);
    v.setUint32(0,8,true);b.set([68,79,77,79],4);v.setUint32(8,12,true);v.setUint32(12,28,true);
    b.set([253,0,1,0,0,0,1,3,0,0,0,0,1,0,79,68,255,239,40,0,0,0],28);
    const s=new AnimationCatalog(b).sequence(1,0);
    expect(s.frames.map(f=>f.frameIndex)).toEqual([0,1]);
    expect(s.loopStart).toBe(1);expect(sequenceFrame(s,12).frameIndex).toBe(1);
  });
  it('preserves raw audio config and restores it, without fabricating playback',()=>{
    const ch=chapter(words(0x2a,1,2,3,4,5,6,7,8,9,10,0x2b,0x4040));
    const state=createScriptState();state.audio={current:Array(10).fill(11)};
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},state,{sceneChapter:1});
    expect(vm.run().kind).toBe('end');expect(vm.snapshot.audio!.current).toEqual(Array(10).fill(11));
  });
  it('suspends at wait and only runs following instructions when resumed',()=>{
    const ch=chapter(words(0x41,300,0x32,12,0x4040));
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1});
    expect(vm.run()).toEqual({kind:'wait',ticks:300});expect(vm.snapshot.money).toBe(0);
    expect(vm.advance().kind).toBe('end');expect(vm.snapshot.money).toBe(12);
  });
  it('requires an explicit scene for entity opcodes',()=>{
    const ch=chapter(words(0x1c,1,14,0x4040));
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1});
    expect(vm.run().kind).toBe('stopped');
  });
});

describe('Scene-transition VM subset',()=>{
  it('continues the old bytecode cursor after a plain scene transition',()=>{
    const w=world(),ch=chapter(words(0x27,12,0x15,0x8000,0x8008,7,3,0x32,10,0x4040));
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,scene:{world:w,entryId:4,currentEntity:1,previewPlayerId:1}});
    expect(vm.run().kind).toBe('end');
    const snap=vm.sceneSnapshot!;
    expect(snap.entryId).toBe(6);expect(snap.transitionCount).toBe(1);
    expect(snap.world.entry(6).entities.records[0].field08).toBe(3);
    expect(snap.world.entry(4).entities.records[0].field08).toBe(16);
    expect(vm.snapshot.money).toBe(10);expect(w.changedHeaders).toEqual([]);
  });
  it('GO resolves a scene-local script using the destination chapter',()=>{
    const ch1=chapter(words(0x27,12,0x474f,0,0x76));
    const ch2=chapter(words(0x32,25,0x4040));
    const vm=new ScriptVM(new Map([[1,ch1],[2,ch2]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,scene:{world:world(),entryId:4}});
    expect(vm.run().kind).toBe('end');expect(vm.snapshot.money).toBe(25);
    expect(vm.trace.map(t=>t.chapter)).toEqual([1,2,2]);
  });
  it('keeps original world isolated when a transition pauses and then stops',()=>{
    const w=world(),ch=chapter(words(0x27,12,0x41,10,0x15,0x8000,0x8008,7,3,0x76));
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,scene:{world:w,entryId:4}});
    expect(vm.run()).toEqual({kind:'wait',ticks:10});
    expect(vm.sceneSnapshot!.entryId).toBe(6);
    expect(vm.advance().kind).toBe('stopped');
    expect(w.entry(6).entities.records[0].field08).toBe(16);
  });
  it('rejects special suffixes, invalid destinations and unavailable maps before changing the draft',()=>{
    for(const body of [words(0x27,12,0x544d,1,2,3,0x4040),words(0x27,13,0x4040),words(0x27,20,0x4040)]){
      const ch=chapter(body);
      const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,scene:{world:world(),entryId:4}});
      expect(vm.run().kind).toBe('stopped');expect(vm.sceneSnapshot!.entryId).toBe(4);
    }
    const ch=chapter(words(0x27,12,0x4040));
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,scene:{world:world(),entryId:4,validateTransition:()=>{throw new Error('missing map');}}});
    expect(vm.run().kind).toBe('stopped');expect(vm.sceneSnapshot!.entryId).toBe(4);
  });
});

describe('Battle continuation preview boundary',()=>{
  function suspended(body:number[]){
    const w=world(),seed=createScriptState(1000),ch=chapter(words(...body));
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},seed,{sceneChapter:1,scene:{world:w,entryId:4,currentEntity:1}});
    const event=vm.run();if(event.kind!=='battle')throw new Error('Expected battle suspension');
    const receipt:BattleSettlement={sceneId:4,encounterId:1,outcome:2,actions:1,rngCursor:4,party:[],enemyReset:[],
      reward:{money:20,totalExperience:4,experiencePerSurvivor:2,creativePoints:3,survivors:2}};
    return {vm,event,receipt,w,seed};
  }
  it('resumes the exact suspended cursor and marks a completed victory branch as preview-only',()=>{
    const {vm,event,receipt,w,seed}=suspended([0x1f,1,0,0x32,20,0x15,0x8000,0x8008,7,3,0x4040]);
    const result=vm.resumeBattlePreview(event,receipt);
    expect(result.kind).toBe('end');if(result.kind==='end')expect(result.previewOnly).toBe(true);
    expect(vm.snapshot.money).toBe(1020);expect(seed.money).toBe(1000);
    expect(vm.sceneSnapshot!.world.entry(4).entities.records[0].field08).toBe(3);
    expect(w.changedHeaders).toEqual([]);
    expect(()=>vm.resumeBattlePreview(event,receipt)).toThrow();
  });
  it('jumps to the original defeat operand rather than the victory continuation',()=>{
    const {vm,event,receipt}=suspended([0x1f,1,3410,0x32,99,0x47,0x25,0x4040]);
    const r=vm.resumeBattlePreview(event,{...receipt,outcome:1,reward:undefined});
    expect(r.kind).toBe('stopped');expect(vm.snapshot.money).toBe(1000);
    expect(vm.trace.slice(-2).map(t=>t.opcode)).toEqual([0x47,0x25]);
  });
  it('previews reward addition only after preparation and stops at the unimplemented restore',()=>{
    const {vm,event,receipt,seed}=suspended([0x1f,1,0,0x46,0x48,0x32,99,0x4040]);
    const result=vm.resumeBattlePreview(event,receipt);
    expect(result.kind).toBe('stopped');expect(vm.snapshot.money).toBe(1020);
    expect(seed.money).toBe(1000);expect(vm.previewOnly).toBe(true);
  });
  it('rejects unmatched or stale battle results without consuming the suspended request',()=>{
    const {vm,event,receipt}=suspended([0x1f,1,0,0x4040]);
    expect(()=>vm.resumeBattlePreview({...event},receipt)).toThrow();
    expect(()=>vm.resumeBattlePreview(event,{...receipt,sceneId:6})).toThrow();
    expect(()=>vm.resumeBattlePreview(event,{...receipt,encounterId:99})).toThrow();
    expect(vm.run()).toBe(event);expect(vm.previewOnly).toBe(false);
  });
  it('refuses reward execution without a battle preview context',()=>{
    const vm=new ScriptVM(new Map([[1,chapter(words(0x46,0x48,0x4040))]]),{chapter:1,kind:'index',value:0},createScriptState(1000),{sceneChapter:1});
    expect(vm.run().kind).toBe('stopped');expect(vm.snapshot.money).toBe(1000);
  });
});

describe('CHNA explicit animation cursor',()=>{
  function animated(){
    const b=new Uint8Array(100),v=new DataView(b.buffer);v.setUint32(0,8,true);b.set([68,79,77,79],4);
    v.setUint32(8,12,true);
    for(let d=0;d<4;d++)v.setUint32(12+4*d,32,true);
    b.set([253,0,1,0,0,0,1,2,0,0,0,0,1,0,79,68,255,255],32);
    return new AnimationCatalog(b);
  }
  it('executes 1C first frame then 56 next frame and preserves explicit snapshot isolation',()=>{
    const w=world(),d=new SceneScriptDraft({world:w,entryId:4,currentEntity:1,previewPlayerId:1,playerDirection:2,animations:animated()});
    d.execute(0x1c,[7,1]);expect(d.snapshot().explicitFrames![0].cursor.steps).toBe(1);
    d.execute(0x56,[7]);const snap=d.snapshot();expect(snap.explicitFrames![0].cursor.frame.frameIndex).toBe(1);
    snap.explicitFrames![0].cursor.frame.frameIndex=999;expect(d.snapshot().explicitFrames![0].cursor.frame.frameIndex).toBe(1);
    expect(w.changedHeaders).toEqual([]);
  });
  it('refuses existing entities with unknown cursor and treats absent entity as lookup miss',()=>{
    const d=new SceneScriptDraft({world:world(),entryId:4,previewPlayerId:1,animations:animated()});
    expect(()=>d.execute(0x56,[7])).toThrow();
    expect(d.execute(0x56,[999])).toBe('Animation step: entity ID 999 absent (original lookup miss)');
  });
});

describe('Original entity caption commands',()=>{
  it('reads signed offsets and inline text through the exact raw $$ boundary',()=>{
    const body=Uint8Array.of(0x23,0,7,0,0xe8,0xff,0xdc,0xff,67,15,77,77,0xab,0xa2,36,36,0x24,0,7,0,0x40,0x40);
    const ch=chapter(body),decoded=inspectScript(ch,3400,3);
    const c=decoded[0];expect(c.kind).toBe('command');
    if(c.kind!=='command')throw new Error('caption not decoded');
    expect(c.caption?.dx).toBe(-24);expect(c.caption?.dy).toBe(-36);expect(c.caption?.text.text).toBe('哈');
    expect(c.nextOffset).toBe(3416);expect(decoded[1].kind).toBe('command');expect(decoded[2].kind).toBe('end');
  });
  it('sets all matching NPC captions, keeps party selector distinct, and clears the selected targets',()=>{
    const d=draft();d.caption(0x8007,1,-2,'哈');d.caption(1,2,3,'主角');
    const before=d.snapshot().captions!;
    expect(before.map(c=>c.target)).toEqual([0,1,'player']);
    before[0].text='edited';expect(d.snapshot().captions![0].text).toBe('哈');
    d.caption(7,0,0);expect(d.snapshot().captions!.map(c=>c.target)).toEqual([1,'player']);
    d.caption(0x8007,0,0);expect(d.snapshot().captions!.map(c=>c.target)).toEqual(['player']);
  });
  it('executes caption commands in the VM without storing pointer values or changing original records',()=>{
    const w=world(),ch=chapter(Uint8Array.of(0x23,0,7,0,0,0,0xee,0xff,0xab,0xa2,36,36,0x40,0x40));
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,scene:{world:w,entryId:4}});
    expect(vm.run().kind).toBe('end');expect(vm.sceneSnapshot!.captions![0].text).toBe('哈');
    expect(vm.sceneSnapshot!.world.changedHeaders).toEqual([]);expect(w.changedHeaders).toEqual([]);
  });
  it('rejects missing or malformed caption boundaries rather than skipping arbitrary bytes',()=>{
    const ch=chapter(Uint8Array.of(0x23,0,7,0,0,0,0,0,0xab,0xa2));
    expect(()=>inspectScript(ch,3400,1)).toThrow();
  });
});

describe('Cinematic frame preview',()=>{
  function context(){
    const w=world(),e=w.entry(4);w.editHeader(e.headerOffset).records[0].field08=2;
    const b=new Uint8Array(100),v=new DataView(b.buffer);v.setUint32(0,8,true);b.set([68,79,77,79],4);
    v.setUint32(8,12,true);for(let d=0;d<4;d++)v.setUint32(12+4*d,32,true);
    b.set([253,0,7,0,0,0,1,2,0,0,0,0,1,0,79,68,255,255],32);
    const animations=new AnimationCatalog(b);
    const first=animations.begin(1,2,{spriteId:7,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,
      tileOffsetX:0,tileOffsetY:0,footprintWidth:2,footprintHeight:1}).cursor;
    return {world:w,entryId:4,previewPlayerId:1,animations,cinematic:{camera:{x:3,y:4},bounds:{x:10,y:10},initialCursors:[{target:0,cursor:first,delayWord:0x102}]}};
  }
  it('distinguishes draw-only events from update and respects saved delay words',()=>{
    const d=new SceneScriptDraft(context());d.cinematicCommand(0x13,[6]);d.cinematicCommand(0x12,[3]);
    d.cinematicCommand(0x0f,[]);let s=d.snapshot();expect(s.presentationFrames).toBe(1);
    expect(s.cinematicCamera!.x).toBe(3);expect(s.animationDelays![0].word).toBe(0x102);
    d.cinematicCommand(0x1e,[]);s=d.snapshot();expect(s.cinematicCamera!.x).toBe(4);
    expect(s.animationDelays![0].word).toBe(2);expect(s.explicitFrames![0].cursor.steps).toBe(1);
    d.cinematicCommand(0x1e,[]);s=d.snapshot();
    expect(s.explicitFrames![0].cursor.frame.frameIndex).toBe(1);expect(s.animationDelays![0].word).toBe(0x202);
  });
  it('explicit 56 advances immediately without changing the auto-update countdown',()=>{
    const d=new SceneScriptDraft(context());d.execute(0x56,[7]);const s=d.snapshot();
    expect(s.explicitFrames![0].cursor.frame.frameIndex).toBe(1);expect(s.animationDelays![0].word).toBe(0x102);
  });
  it('retains ordered direct channel cues, rejects unsupported parameters, and isolates snapshots',()=>{
    const d=new SceneScriptDraft(context());d.cinematicCommand(0x2c,[]);d.cinematicCommand(0x2e,[3]);d.cinematicCommand(0x2d,[3,234,3,1]);
    expect(d.snapshot().audioCues).toEqual([{serial:0,kind:'music-release'},{serial:1,kind:'channel-stop',channel:3},{serial:2,kind:'channel-play',bank:3,id:234,channel:3,parameter:1}]);
    expect(()=>d.cinematicCommand(0x2e,[6])).toThrow();expect(()=>d.cinematicCommand(0x2d,[3,234,3,2])).toThrow();
    d.snapshot().audioCues!.length=0;expect(d.snapshot().audioCues!.length).toBe(3);
  });
  it('requires preview-only scope and yields each original frame before continuing',()=>{
    const ch=chapter(words(0x13,6,0x12,3,0x1e,0x0f,0x4040)),seed=createScriptState();
    const start={chapter:1,kind:'index' as const,value:0},chapters=new Map([[1,ch]]),scene=context();
    expect(()=>new ScriptVM(chapters,start,seed,{sceneChapter:1,scene})).toThrow();
    const vm=new ScriptVM(chapters,start,seed,{sceneChapter:1,scene,previewOnly:true});
    expect(vm.run()).toEqual({kind:'wait',ticks:0,frame:'update'});
    expect(vm.advance()).toEqual({kind:'wait',ticks:0,frame:'draw'});
    const end=vm.advance();expect(end.kind).toBe('end');if(end.kind==='end')expect(end.previewOnly).toBe(true);
    expect(scene.world.entry(4).entities.records[0].field08).toBe(2);
  });
});

describe('Script path instruction decoding',()=>{
  it('reads 52 three words, 53 one word, and 21 two words without crossing a branch boundary',()=>{
    const ch=chapter(words(0x52,435,0xffff,0xffec,0x53,435,0x21,435,3400,0x4040));
    const decoded=inspectScript(ch,3400);
    expect(decoded.map(i=>i.kind==='command'?i.operands:[])).toEqual([[435,65535,65516],[435],[435,3400]]);
    expect(decoded.map(i=>i.kind==='command'?i.nextOffset:0)).toEqual([3408,3412,3418]);
  });
  it('does not allow movement commands to execute in an ordinary unverified script',()=>{
    const ch=chapter(words(0x52,7,20,0,0x4040));
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,scene:{world:world(),entryId:4}});
    expect(vm.run().kind).toBe('stopped');
  });
});

describe('Recruitment notice and rehearsal scope',()=>{
  it('decodes a screen-positioned 35 notice through its original text boundary',()=>{
    const body=new Uint8Array([...words(0x35,155,80,10,1),0x43,0x4f,32,0xab,0xa2,36,36,...words(0x41,800,0x4040)]);
    const ch=chapter(body),ins=inspectScript(ch,3400,1)[0];
    expect(ins.kind).toBe('dialogue');if(ins.kind!=='dialogue')throw new Error('Missing notice');
    expect(ins.value.speaker).toBe('screen');expect(ins.value.screenPosition).toEqual({x:155,y:80});
    expect(ins.value.dialogue.text).toBe(' 哈');expect(ins.nextOffset).toBe(3417);
    const m=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1});
    expect(m.run().kind).toBe('dialogue');expect(m.advance()).toEqual({kind:'wait',ticks:800});expect(m.advance().kind).toBe('end');
  });
  it('rejects attempts to arm rehearsal as a formal state transaction or at an unrelated script',()=>{
    const ch=chapter(words(0x4040)),cs=new Map([[1,ch]]),start={chapter:1,kind:'index' as const,value:0},seed=createScriptState();
    expect(()=>new ScriptVM(cs,start,seed,{sceneChapter:1,verifiedVictoryRehearsal:true})).toThrow();
    expect(()=>new ScriptVM(cs,start,seed,{sceneChapter:1,verifiedVictoryRehearsal:true,previewOnly:true})).toThrow();
  });
});
