import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);

const seeds={loadPcx:id=>res.loadPcx(id),loadDemoImages:()=>res.loadDemoImages(),
 loadMovie:id=>res.loadMovie(id),loadMapImages:id=>res.loadMapImages(id),resetDisplayResources:()=>res.resetDisplayResources(),screenTextStyle:res.initialScreenTextStyle};


import {createHash} from 'node:crypto';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const presentationStyle=res.initialScreenTextStyle;
function advanceScript(m,e,max=500){
 for(let i=0;i<max&&['dialogue','choice','wait'].includes(e.kind);i++)
   e=e.kind==='choice'?m.choose(0):e.kind==='wait'&&e.requiresWorldUpdate?m.advanceWorldFrame():m.advance();
 return e;
}
function enter(scene,slot,reference,flags=[]){
 const {world,script}=res.seedRoom(scene);
 script.flags=flags.slice();
 const state={...world,globals:{...world.globals,flags:flags.slice()},pendingScript:{scene,slot,reference,cause:'proximity'}};
 const original=state.world.exportEdits();
 const m=new ChnaWorldSession(res.runtime,state,res.chapters,script,seeds);
 const request=advanceScript(m,m.run());assert.equal(request.kind,'battle');
 const b=m.beginBattle(res.battleResources,undefined,presentationStyle);
 b.enableNativeFrames();
 return {state,original,m,b,request};
}
function tutorial(scene,slot,reference){
 const {state,original,m,b,request}=enter(scene,slot,reference);
 const originalScript=m.scriptDraft;
 assert(!originalScript.flags.includes(56));
 assert.equal(b.advance(10000),1);assert.equal(b.snapshot.ticks,1);
 const held=b.snapshot,bank=b.nativeFrameSnapshot,pool=b.nativePathPoolSnapshot,sweeps=b.mapActorSweeps;
 assert.equal(b.battlePresentationEvent.kind,'wait');assert.equal(b.battlePresentationEvent.ticks,600);
 const first=b.battleScreenText;
 assert.equal(first.length,1);assert.deepEqual(first[0].panel,{x:16,y:12,width:288,height:176});assert.equal(first[0].glyphs.length,105);
 const plain=renderOriginalBattleFrame(res,m.worldDraft,b.battleVisualFrame).rgba;
 const shown=renderOriginalBattleFrame(res,m.worldDraft,b.battleVisualFrame,first).rgba;
 assert.notEqual(hash(plain),hash(shown));
 assert.deepEqual(shown.slice(0,320*12*4),plain.slice(0,320*12*4));
 assert.deepEqual(shown.slice(320*188*4),plain.slice(320*188*4));
 for(const f of [()=>b.advance(1),()=>b.advanceWhileSelecting(1),()=>b.beginNativeAction({kind:'enemy'}),
  ()=>b.chooseStance('rest'),()=>b.result(),()=>m.resumeBattle()])assert.throws(f,/presentation still owns/);
 assert(!b.commandMenuAvailable);
 const events=[],pages=[];
 while(b.battlePresentationEvent){
   const e=b.battlePresentationEvent,layers=b.battleScreenText;
   events.push({kind:e.kind,ticks:e.ticks,frame:e.frame,inputInterruptible:!!e.inputInterruptible});
   if(e.inputInterruptible)pages.push({panel:layers[0].panel,glyphs:layers[0].glyphs.length,
     rgbaHash:hash(renderOriginalBattleFrame(res,m.worldDraft,b.battleVisualFrame,layers).rgba)});
   assert.deepEqual(b.snapshot,held);assert.deepEqual(b.nativeFrameSnapshot,bank);
   assert.deepEqual(b.nativePathPoolSnapshot,pool);assert.deepEqual(b.mapActorSweeps,sweeps);
   assert.deepEqual(m.scriptDraft,originalScript);assert(!b.mapActorGlobals().flags.includes(56));
   b.advanceBattlePresentation();
   assert.deepEqual(b.snapshot,held);assert.deepEqual(b.nativeFrameSnapshot,bank);
 }
 assert.deepEqual(events,[
   {kind:'wait',ticks:600,frame:undefined,inputInterruptible:false},
   {kind:'wait',ticks:55555,frame:undefined,inputInterruptible:true},
   {kind:'wait',ticks:0,frame:'draw',inputInterruptible:false},
   {kind:'wait',ticks:55555,frame:undefined,inputInterruptible:true}]);
 assert.equal(pages.length,2);assert.equal(pages[0].glyphs,105);assert.equal(pages[1].glyphs,52);
 assert.deepEqual(pages[1].panel,{x:16,y:32,width:288,height:128});
 assert.notEqual(pages[0].rgbaHash,pages[1].rgbaHash);
 assert.equal(b.battleTutorialStatus.redraws,1);assert(b.battleTutorialStatus.completed);
 assert(b.mapActorGlobals().flags.includes(56));assert.deepEqual(b.battleScreenText,[]);
 assert.deepEqual(m.scriptDraft,originalScript);
 assert.equal(b.advance(1),1);assert.equal(b.snapshot.ticks,2);assert.equal(b.battlePresentationEvent,undefined);
 let rounds=0;
 while(!b.snapshot.outcome&&rounds++<500){
   b.advance(10000);const s=b.snapshot;if(s.outcome)break;
   if(s.ready.party){
     const target=s.enemies.find(a=>a.active&&a.entityType!==3&&!(a.flags&0x200004));
     assert(target);b.scriptedAttack(target.key);
   }else if(s.ready.enemy){const q=b.scriptedEnemy(true,true);assert.equal(q.kind,'action',JSON.stringify(q));}
   else throw Error('No eligible action');
   b.complete();
 }
 assert(b.snapshot.outcome);assert(!b.snapshot.blocked);
 const result=b.result(),e=advanceScript(m,m.resumeBattle());assert.equal(e.kind,'end',JSON.stringify(e));
 const q=m.finish();assert.notEqual(q.world.kind,'blocked');assert(q.script.flags.includes(56));
 assert.deepEqual(state.world.exportEdits(),original);
 return {scene,encounter:request.encounterId,events,pages,redraws:1,
   snapshotUnchanged:true,continuedTicks:2,outcome:result.outcome,actions:result.actions,
   committed:true,flag56:q.script.flags.includes(56),sourceUnchanged:true};
}
function repeat(){
 const {b,request}=enter(56,50,915,[56]);
 assert(b.advance(10000)>1);assert.equal(b.battlePresentationEvent,undefined);
 assert(!b.battleTutorialStatus.completed);assert.deepEqual(b.battleScreenText,[]);
 return {scene:request.sceneId,encounter:request.encounterId,priorFlag56:true,ticks:b.snapshot.ticks,skipped:true};
}
const report={batch:152,scope:'Original ordinary battle first-time tutorial in the shared live battle owner. Real CHNA5/17 panel, timer/input and draw-only events; two fixed original encounters; Web timer/panel projection not DOS differential.',
 cases:[tutorial(56,50,915),tutorial(78,43,919)],repeat:repeat()};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
