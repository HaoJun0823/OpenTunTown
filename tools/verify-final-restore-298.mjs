import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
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



import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const scene=893,ref=Number(process.argv[4]??50205),out=process.argv[3],win=!process.argv.includes('--defeat');
const sustained=process.argv.includes('--sustained');
import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
const fullParty=process.argv.includes('--party');
const game=res.diagnosticRoom(scene,true);
let {world,script}=res.seedRoom(scene);
const recruits=[];
if(fullParty){
 // Explicit integration fixture: use the four original resident records in
 // scene291 and their original 43 commands. No fabricated actor identity,
 // behavior, GF, stats or skills. The transition is a diagnostic load,
 // not a naturally traversed portal or proof of quest reachability.
 ({world,script}=res.seedRoom(291));
 for(const [ch,off] of [[6,26966],[14,58728],[14,58722],[14,58716]]){
   const ins=inspectScript(res.chapters.get(ch),off,1)[0];assert.equal(ins.opcode,0x43);
   const slot=world.world.entry(291).entities.records.findIndex(r=>r.field00===ins.operands[0]);
   assert(slot>=5);
   const q=res.runtime.chnaCommand(world,slot,0x43,ins.operands);
   assert.equal(q.kind,'advanced',q.reason);world=q.state;recruits.push({chapter:ch,offset:off,operands:ins.operands,slot});
 }
 world.pendingScript={scene:291,slot:0,reference:ref,cause:'system'};
 const q=res.runtime.chnaTransition(world,[scene*2]);
 assert.equal(q.kind,'advanced',q.reason);world=q.state;
 delete world.pendingScript;delete world.chnaLoads;
 script={...script,audio:structuredClone(world.chnaAudio)};
 assert.equal(world.chnaParty.count,4);
}
const party=structuredClone(world.chnaParty);
if(win){party.slots[4].hp=party.slots[4].maxHp=12000;party.slots[4].base[0]=sustained?170:4000;party.slots[4].calculated[0]=party.slots[4].base[0]+1;}
game.state={...world,activeChapter:15,chnaParty:party,pendingScript:{scene,slot:0,reference:ref,cause:'system'}};
game.script=script;
const results=[],events={},frames=[],audio=[],pictures=[],portraits=[],blockers=[];
const pictureKeys=new Set(),scriptOwners=new Set(),screenTextKeys=new Set(),screenTextFrames=[];
let owner,ack=0,trace=[];
const resultOwners=[];
try{
 game.openScript();
 while(game.phase==='script'&&ack++<10000){
   const e=game.event;assert(e);events[e.kind]=(events[e.kind]??0)+1;
   if(e.kind==='battle'){
     const before=game.displayScript.audio;
     const row={request:e,actions:[],beforeAudio:before}; 
     const field=game.displayWorld;
     const tintSlots=field.actors.flatMap((a,i)=>a.renderFlags?[i]:[]);
     if(tintSlots.length){
       const a=renderOriginalGameFrame(res,field);
       // Repaint a diagnostic view at the actual ORC camera; not a
       // movement input or mutation of the script owner. Compare F6
       // with another tint bank, keeping sprite and F5 mode unchanged.
       const enc=res.battleResources.catalog.encounter(e.encounterId);
       const view={...field,chnaCamera:{...field.chnaCamera,x:enc.rawHeader[7],y:enc.rawHeader[8]}};
       const real=renderOriginalGameFrame(res,view),other=renderOriginalGameFrame(res,{...view,chnaTint:[32,32,32,128,128,128]});
       let changed=0;
       for(let i=0;i<real.rgba.length;i+=4)if(real.rgba[i]!==other.rgba[i]||real.rgba[i+1]!==other.rgba[i+1]||real.rgba[i+2]!==other.rgba[i+2])changed++;
       row.fieldTint={slots:tintSlots,tint:field.chnaTint,renderedBytes:a.rgba.length,diagnosticViewChangedPixels:changed,
         hash:createHash('sha256').update(real.rgba).digest('hex')};
     }results.push(row);
     console.log('battle',JSON.stringify({enc:e.encounterId,special:e.special,ref}));
     const b=game.beginBattle();b.enableNativeFrames();
     for(let n=0;n<200&&!b.snapshot.outcome;n++){
       const progressed=b.advance(10000);
       let k=0;while((b.battlePresentationEvent||b.battleCallbackPending)&&k++<3000)game.advance();
       assert(k<3000);const v=b.snapshot;if(v.blocked)throw Error(v.blocked.reason);if(v.outcome)break;
       let a;
       if(v.ready.party){
         const target=v.enemies.filter(x=>x.active&&x.hp>0&&x.entityType!==3&&!(x.flags&0x200004)).sort((x,y)=>x.hp-y.hp)[0];assert(target,'No attackable target');
         a=b.scriptedAttack(target.key);
       }else if(v.ready.enemy){
         const t=b.scriptedEnemy(true,true);assert.equal(t.kind,'action',t.blocked?.reason);a=t.action;
       }else if(progressed||k)continue;else throw Error('No ready actor');
       b.complete();row.actions.push({source:a.source,target:a.target,amount:a.result.amount,kind:a.result.kind,phase:a.phase15?.phase,actionId:a.phase15?.actionId,decision:a.decision?.kind,power:a.result.power,callbacks:a.phase15?.callbacks});
     }
     const q=b.result();row.outcome=q.outcome;row.ticks=b.snapshot.ticks;row.reward=q.reward;
     console.log('outcome',JSON.stringify({enc:e.encounterId,outcome:q.outcome,ticks:row.ticks,actions:row.actions.length}));
     owner=game.chna;scriptOwners.add(owner);const eventStart=owner.events.length;resultOwners.push({row,owner,eventStart});game.resumeBattle(false,false,false,true);
     row.afterAudio=owner.scriptDraft.audio;
     row.growth=q.party?.filter(x=>x.eligible).map(x=>({slot:x.sourceSlot,growth:x.growth}));
     row.restoredMoney=owner.scriptDraft.money;
     row.restoredParty=owner.worldDraft.chnaParty.slots.map(x=>({id:x.id,level:x.level,experience:x.experience,skills:x.skills}));
     row.afterPhase=game.phase;
     row.restored=owner.events.some(x=>x.kind==='battle-result'&&x.phase==='restored'&&x.encounter===e.encounterId);
     row.trace=owner.trace.slice(-12);
     row.afterEnemy=owner.worldDraft.world.entry(scene).entities.records.find(x=>x.field00===6000);
     row.returnEvents=owner.events.slice(eventStart).filter(x=>x.kind==='battle-result'||x.kind==='presentation-request'&&[0x48,0x25].includes(x.opcode));
     if(row.restored&&e.special)assert(!row.returnEvents.some(x=>x.kind==='presentation-request'&&x.service==='music-configure'));
     console.log('return',JSON.stringify({restored:row.restored,phase:game.phase,reason:game.reason,trace:row.trace.slice(-3)}));
   }else{
     owner=game.chna;if(owner)scriptOwners.add(owner);
     const layers=game.screenText,layerKey=JSON.stringify(layers);
     if(layers.length&&!screenTextKeys.has(layerKey)){
       const movie=game.movieFrame,original=movie?.indices.slice();
       const frame=renderOriginalGameFrame(res,game.displayWorld,movie,layers,true,game.scrollFrame);
       assert.deepEqual(frame.screenTextPartial,[]);
       if(movie)assert.deepEqual(movie.indices,original);
       screenTextKeys.add(layerKey);
       screenTextFrames.push({mode:frame.mode,layers:layers.length,panels:layers.filter(l=>l.panel).length,
         glyphs:layers.reduce((n,l)=>n+l.glyphs.length,0),sha256:createHash('sha256').update(frame.rgba).digest('hex')});
     }
     if(e.kind==='movie'&&e.nextFrame===e.start)frames.push({id:e.archive,start:e.start,count:e.count});
     if(e.kind==='dialogue'&&e.instruction.portraitWords.length&&game.movieFrame){
       const frame=game.movieFrame,original=frame.indices.slice();
       const plain=renderOriginalGameFrame(res,game.displayWorld,frame,game.screenText);
       const drawn=renderOriginalGameFrame(res,game.displayWorld,frame,game.screenText,true,undefined,e.instruction);
       assert.deepEqual(frame.indices,original);
       let changed=0;for(let i=0;i<plain.rgba.length;i+=4)if(plain.rgba[i]!==drawn.rgba[i]||plain.rgba[i+1]!==drawn.rgba[i+1]||plain.rgba[i+2]!==drawn.rgba[i+2])changed++;
       assert(changed>0);portraits.push({offset:e.instruction.offset,changed});
     }
     if(e.kind==='wait'&&game.trace.at(-1)?.opcode===0x41&&game.movieFrame){
       const last=game.trace.slice(-8).findLast(x=>x.opcode===0x72);
       if(last&&!pictureKeys.has(last.offset)){pictureKeys.add(last.offset);pictures.push({offset:last.offset,hash:createHash('sha256').update(game.movieFrame.indices).digest('hex')});}
     }
     if(e.kind==='wait'&&e.resultMapRestored){
       const r=results.at(-1);assert(r);const q=game.beginPostRestorePlayback('subtle','enhanced',true);
       r.formalRestore={kind:q.kind,frames:q.kind==='playback'?q.frames.length:0,selection:game.postRestoreUpdateResult};
       if(q.kind==='playback')game.advance();
     }else game.advance(e.kind==='choice'?0:undefined);
     if(owner&&game.phase==='field')trace=owner.trace.slice(-12);
   }
   const cues=game.drainAudio();for(const a of cues)if(a.kind==='configure')audio.push(a);
   if(ack%200===0)console.log('progress',JSON.stringify({ack,phase:game.phase,last:game.trace.at(-1)}));
 }
}catch(err){blockers.push(String(err));}
for(const {row,owner,eventStart} of resultOwners){
 row.finalReturnEvents=owner.events.slice(eventStart).filter(x=>x.kind==='battle-result'||x.kind==='presentation-request'&&[0x48,0x25].includes(x.opcode));
 row.restored=row.finalReturnEvents.some(x=>x.kind==='battle-result'&&x.phase==='restored'&&x.encounter===row.request.encounterId);
 if(row.restored&&row.request.special)assert(!row.finalReturnEvents.some(x=>x.kind==='presentation-request'&&x.service==='music-configure'));
}
let final;
if(game.phase==='field'){
 final={checkpoint:game.checkpointAvailable,money:game.committedScript.money,party:game.committedWorld.chnaParty.slots.map(p=>({id:p.id,level:p.level,hp:p.hp,mp:p.mp}))};
 if(final.checkpoint){
   const text=game.exportCheckpoint(),restored=res.restoreCheckpoint(text);
   assert.equal(restored.exportCheckpoint(),text);
   final.roundtrip=true;final.bytes=text.length;final.checkpointSha256=createHash('sha256').update(text).digest('hex');
   if(process.env.OTT_FINAL_CHECKPOINT)fs.writeFileSync(process.env.OTT_FINAL_CHECKPOINT,text);
 }
}
const rawScratchProjections=[...scriptOwners].flatMap(o=>o.events.filter(e=>e.kind==='path-search'&&e.proof));
const r={rawScratchProjections,screenTextFrames,scope:'Original scene893 and explicit CHNA15 request offset with formal restoration; diagnostic lead (HP12000 and attack4001/171 for victory only), no assigned result, no synthetic actors. Not natural campaign reachability.',sustained,fullParty,recruits,scene,ref,win,phase:game.phase,reason:game.reason??blockers.join('; '),ack,results,events,frames,audio,pictures,portraits,final,trace:trace.length?trace:game.trace.slice(-20),completed:game.completedScripts};
fs.writeFileSync(out,JSON.stringify(r,null,2)+'\n');
console.log('final',JSON.stringify({...r,results:r.results.map(x=>({...x,actions:x.actions.length,trace:x.trace?.slice(-3)})),audio:undefined,frames:undefined}));

if(fullParty&&[48291,50205].includes(ref)&&win){
 assert.equal(r.phase,'field',r.reason);
 assert.deepEqual(results.map(b=>[b.request.encounterId,b.outcome,b.restored]),[[62,2,true],[63,2,true]]);
 assert.equal(events.movie,3535);assert.equal(pictures.length,12);assert.equal(portraits.length,1);
 assert.equal(events.dialogue,ref===48291?73:49);assert(results.every(b=>b.restored));
 assert(results[0].fieldTint?.diagnosticViewChangedPixels>0);
 assert.equal(r.trace.at(-1)?.opcode,0x6e);assert(r.final?.roundtrip);
}
if(sustained&&ref===50205&&win){
 assert(results.some(b=>b.request.encounterId===62&&b.restored&&b.actions.some(a=>a.actionId===62&&a.decision==='normal'&&a.power>0)));
 assert.equal(r.phase,'field',r.reason);
 assert.deepEqual(results.map(b=>[b.request.encounterId,b.outcome,b.restored]),[[62,2,true],[63,2,true]]);
 assert.equal(events.movie,3535);assert.equal(events.dialogue,49);
 assert.equal(pictures.length,12);assert.equal(portraits.length,1);
 assert.equal(r.trace.at(-1)?.opcode,0x6e);assert(r.final?.roundtrip);
 assert(results.every(b=>b.restored));
}
