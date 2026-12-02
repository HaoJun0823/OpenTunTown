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



import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const scene=893,ref=Number(process.argv[4]??50205),out=process.argv[3],win=!process.argv.includes('--defeat');
const game=res.diagnosticRoom(scene,true),{world,script}=res.seedRoom(scene);
const party=structuredClone(world.chnaParty);
if(win){party.slots[4].hp=party.slots[4].maxHp=12000;party.slots[4].base[0]=4000;party.slots[4].calculated[0]=4001;}
game.state={...world,activeChapter:15,chnaParty:party,pendingScript:{scene,slot:0,reference:ref,cause:'system'}};
game.script=script;
const results=[],events={},frames=[],audio=[],steps=[],blockers=[];
let owner,ack=0,trace=[];
const resultOwners=[];
try{
 game.openScript();
 while(game.phase==='script'&&ack++<10000){
   const e=game.event;assert(e);events[e.kind]=(events[e.kind]??0)+1;
   if(e.kind==='battle'){
     const before=game.displayScript.audio;
     const row={request:e,actions:[],beforeAudio:before};results.push(row);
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
       b.complete();row.actions.push({source:a.source,target:a.target,amount:a.result.amount,kind:a.result.kind,phase:a.phase15?.phase});
     }
     const q=b.result();row.outcome=q.outcome;row.ticks=b.snapshot.ticks;row.reward=q.reward;
     console.log('outcome',JSON.stringify({enc:e.encounterId,outcome:q.outcome,ticks:row.ticks,actions:row.actions.length}));
     owner=game.chna;const eventStart=owner.events.length;resultOwners.push({row,owner,eventStart});game.resumeBattle();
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
     owner=game.chna;
     if(e.kind==='movie'&&e.nextFrame===e.start)frames.push({id:e.archive,start:e.start,count:e.count});
     if(e.kind==='dialogue'&&e.instruction.portraitWords.length&&game.movieFrame)renderOriginalGameFrame(res,game.displayWorld,game.movieFrame,game.screenText,true,undefined,e.instruction);
     game.advance(e.kind==='choice'?0:undefined);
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
const r={scope:'Original scene893 and explicit CHNA15 request offset; diagnostic lead (HP12000, attack4001 for victory only), no assigned result, no synthetic actors. Not natural campaign reachability.',scene,ref,win,phase:game.phase,reason:game.reason??blockers.join('; '),ack,results,events,frames,audio,trace:trace.length?trace:game.trace.slice(-20),completed:game.completedScripts};
fs.writeFileSync(out,JSON.stringify(r,null,2)+'\n');
console.log('final',JSON.stringify({...r,results:r.results.map(x=>({...x,actions:x.actions.length,trace:x.trace?.slice(-3)})),audio:undefined,frames:undefined}));
