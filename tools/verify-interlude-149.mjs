import fs from 'node:fs';
import {createHash} from 'node:crypto';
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

import {ChnaBattleSession} from '../.lsk-check/src/core/scene/ChnaBattleSession.js';
import {resolveScriptId} from '../.lsk-check/src/core/script/ChapterScripts.js';
const seeds={loadPcx:id=>res.loadPcx(id),loadDemoImages:()=>res.loadDemoImages(),
 loadMovie:id=>res.loadMovie(id),loadMapImages:id=>res.loadMapImages(id),resetDisplayResources:()=>res.resetDisplayResources(),screenTextStyle:res.initialScreenTextStyle};
function make(scene,chapter,reference,extra={}){
 const {world,script}=res.seedRoom(scene);
 const state={...world,activeChapter:chapter,pendingScript:{scene:world.entryId,slot:0,reference,cause:'system'}};
 return {m:new ChnaWorldSession(res.runtime,state,res.chapters,script,{...seeds,...extra}),state,script};
}


import {OriginalInterludeSession} from '../.lsk-check/src/core/battle/OriginalInterludeSession.js';
import {originalCombatSlots} from '../.lsk-check/src/core/battle/OriginalCombatSlots.js';
import {stageOriginalInterludeFrame,interludeBattleView,stageOriginalInterludeCommand,originalInterludePathReached} from '../.lsk-check/src/core/scene/OriginalInterludeFrame.js';
import {battleMapLiveType} from '../.lsk-check/src/core/scene/MapwWorldRuntime.js';

import {originalPoolBusy} from '../.lsk-check/src/core/scene/OriginalPathPool.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
function verify(withItem){
 const {m,state,script}=make(274,1,40000);
 const initialRecords=state.world.entry(state.entryId).entities.records;
 const originalEdits=state.world.exportEdits();
 const request=m.run();assert.equal(request.kind,'battle');
 assert.deepEqual(request.interlude,{counter:600,reference:1013});
 assert.throws(()=>m.beginBattle(res.battleResources),/outer interlude owner not migrated/);
 const enc=res.battleResources.catalog.encounter(request.encounterId),random=res.runtime.scriptRandom(state);
 // A real entry seed, not a naturally reached 599th outer frame.
 const seedScript=structuredClone(script);
 if(withItem)seedScript.inventory=[{id:125,count:2}];
 const b=new ChnaBattleSession({...request,interlude:{...request.interlude,counter:0}},state,seedScript,random.stream,res.battleResources,res.runtime,res.chapters);
 b.enableNativeFrames();
 const snap=b.snapshot,actors=b.nativeFrameSnapshot.actors;
 const liveSlots=originalCombatSlots(initialRecords,[...snap.party,...snap.enemies],[]);
 for(const r of liveSlots)if(r.owner==='map')r.entryFlags=initialRecords[r.slot].field09;
 const reserved=liveSlots.filter(r=>r.owner!=='map').map(r=>r.slot);
 const mapSlot=liveSlots.find(r=>r.id===552).slot,enemySlot=liveSlots.find(r=>r.id===546).slot;
 assert.equal(mapSlot,45);assert.equal(enemySlot,28);
 let draft=res.runtime.beginBattleMapActors(state,reserved,enc.enemyDirection,true);
 const g=res.runtime.battleActionContext(draft.state,enc,res.battleResources.partyBattleAnimations,b.battleEntryGeometry?.camera);
 // Use the actual battle projection's camera, not the exploration camera.
 draft={...draft,state:{...draft.state,viewportX:g.screenOrigin.x*8,
   chnaCamera:{...g.screenOrigin,targetX:g.screenOrigin.x,targetY:g.screenOrigin.y,frame:0}}};
 // Inherited 8B2A/EBX values are explicit diagnostic seeds, not reconstructed DOS registers.
 const dispatchSlot=actors.find(a=>a.slot<5).slot;
 let combat={actors,liveSlots,currentSlot:2,dispatchSlot,targetSlot:0x4e4f4154,
   partyDirection:enc.partyDirection,enemyDirection:enc.enemyDirection,partyAnchor:enc.rawHeader[4],enemyAnchor:enc.rawHeader[5],
   screenOrigin:g.screenOrigin,pathPool:structuredClone(draft.state.pathPool??{}),palette:g.palette};
 const owner=new OriginalInterludeSession(request.interlude),commands=[],frames=[],dialogues=[];
 const command=(op,args)=>{
   const q=stageOriginalInterludeCommand(g.runtime,res.runtime,combat,draft,op,args);
   draft=q.draft;combat=q.combat;
   commands.push({op,slots:q.slots,draws:q.frames.length});
   if(op===0x15&&args[1]===0x8008&&args[3]===0x0305){
     assert.equal(battleMapLiveType(draft,mapSlot),0x0305);
     assert.equal(draft.state.world.entry(274).entities.records[mapSlot].field08,3);
   }
   return 'Original nested physical actor command';
 };
 const context={chapters:res.chapters,sceneChapter:1,activeChapter:1,script:seedScript,
   random:{stream:random.stream,cursor:snap.rngCursor},service:{sceneId:274,command,
   pathReached:id=>originalInterludePathReached(res.runtime,combat,draft,id),
   battleAction:()=> 'frame-required',
   resumeBattleAction:(req,s,rng)=>{
     const q=stageOriginalInterludeFrame(g.runtime,res.runtime,combat,draft,s,{stream:random.stream,cursor:rng});
     combat=q.combat;draft=q.draft;
     assert.equal(owner.state.counter,2);
     assert.equal(q.combat.frameUpdates,q.summary.tick);
     assert.equal(q.view.actors.find(a=>a.slot===mapSlot)?.type,0x0305);
     assert.deepEqual(q.combat.actors.map(a=>[a.slot,a.hp,a.maxHp]),actors.map(a=>[a.slot,a.hp,a.maxHp]));
     const data={tick:q.summary.tick,mapPosition:draft.state.world.entry(274).entities.prefixValues[mapSlot],
       enemyPosition:combat.actors.find(a=>a.slot===enemySlot).position,rawType:battleMapLiveType(draft,mapSlot),
       actors:q.view.actors.length,gf:q.frames.length,sweep:q.summary.dispatched};
     if(frames.length===0)data.rgbaHash=hash(renderOriginalBattleFrame(res,draft.state,q.view).rgba);
     frames.push(data);return q.resume;
   },frame:()=>{throw Error('not a field session')},cameraValue:axis=>g.screenOrigin[axis]}};
 const registers={modeByte:1,currentOffset:20,secondary:123};
 let frame={rows:liveSlots.map(r=>({slot:r.slot,flags:actors.find(a=>a.slot===r.slot)?.flags??r.entryFlags??0})),registers};
 let q;
 for(let i=0;i<599;i++){q=owner.outerBoundary(frame,0,context);frame={rows:q.rows,registers:q.registers};}
 assert.equal(q.kind,'script-required');assert.equal(frame.registers.currentOffset,8);
 combat.actors=combat.actors.map(a=>({...a,flags:frame.rows[a.slot].flags}));
 let e=owner.run(),i=0;
 while((e.kind==='battle-action'||e.kind==='dialogue')&&i++<1000){
   if(e.kind==='dialogue')dialogues.push(owner.trace.at(-1).offset);
   e=owner.advance();
 }
 assert.equal(e.kind,'end',JSON.stringify(e));assert.equal(owner.trace.at(-1).offset,4468);
 assert.equal(owner.state.counter,2);
 assert.equal(dialogues.length,4);
 assert.equal(frames.length,68);assert.equal(commands.length,123);
 assert.equal(battleMapLiveType(draft,mapSlot),3);
 assert.equal(combat.actors.find(a=>a.slot===enemySlot).type,3);
 assert.equal(draft.state.world.entry(274).entities.prefixValues[mapSlot],22200);
 assert.equal(combat.actors.find(a=>a.slot===enemySlot).position,22200);
 assert.equal(originalInterludePathReached(res.runtime,combat,draft,552),true);
 assert.equal(originalInterludePathReached(res.runtime,combat,draft,546),true);
 const liveRows=frame.rows.map(r=>({...r,flags:combat.actors.find(a=>a.slot===r.slot)?.flags??r.flags}));
 const final=owner.finish({rows:liveRows,registers:frame.registers});
 assert.deepEqual(final.registers,registers);assert.deepEqual(final.state,{counter:0,reference:1013});
 assert.equal(owner.suspended,false);
 assert(final.rows.every(r=>!(r.flags&0x80000000)||!(r.flags&0x04000000)));
 assert.deepEqual(final.script.inventory,withItem?[{id:125,count:1}]:[]);
 assert.deepEqual(seedScript.inventory,withItem?[{id:125,count:2}]:[]);
 assert.equal(b.snapshot.ticks,0);assert.equal(b.snapshot.actions,0);
 assert.deepEqual(state.world.exportEdits(),originalEdits);
 assert.equal(initialRecords[mapSlot].field08,3);
 const finalView=interludeBattleView(g.runtime,combat,draft);
 assert(!finalView.actors.some(a=>[mapSlot,enemySlot].includes(a.slot)));
 const out={withItem,commands:commands.length,frames:frames.length,dialogues,first:frames[0],last:frames.at(-1),
   finalRgbaHash:hash(renderOriginalBattleFrame(res,draft.state,finalView).rgba),
   finalTypes:[battleMapLiveType(draft,mapSlot),combat.actors.find(a=>a.slot===enemySlot).type],
   finalPositions:[draft.state.world.entry(274).entities.prefixValues[mapSlot],combat.actors.find(a=>a.slot===enemySlot).position],
   poolBusy:originalPoolBusy(draft.state.pathPool??{}),inventory:final.script.inventory,
   counter:final.state.counter,registers:final.registers,randomCursor:final.randomCursor,dispatchSlot,productionGuardRetained:true};
 return out;
}
const report={batch:149,scope:'Full original callback in a bounded diagnostic frozen combat bank, not natural positive-counter combat, not DOS timing or pixel equivalence.',
 cases:[verify(false),verify(true)]};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
