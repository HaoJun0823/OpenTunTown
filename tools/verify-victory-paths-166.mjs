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


const reference=JSON.parse(fs.readFileSync(new URL('../docs/validation/chna-world-96.json',import.meta.url),'utf8'));
const selection=process.argv[4]?.split(',').map(Number)??[115,117,119,141,144,147,80,85,88,90];
const rows=reference.details.filter(r=>r.shared.result==='battle'&&selection.includes(r.shared.encounter));
const cases=[];
for(const row of rows){
 const {scene,slot,reference:ref}=row;
 const game=res.diagnosticRoom(scene,true);
 const {world,script}=res.seedRoom(scene);
 // Explicit test lead, not a reachable saved party. The high attack
 // exercises real winning result branches, no assigned outcome.
 const party=structuredClone(world.chnaParty);
 party.slots[4].hp=party.slots[4].maxHp=4000;
 party.slots[4].base[0]=1000;party.slots[4].calculated[0]=1001;
 game.state={...world,chnaParty:party,pendingScript:{scene,slot,reference:ref,cause:'proximity'}};
 game.script=script;
 const q={scene,slot,reference:ref,expectedEncounter:row.shared.encounter,actions:[],events:{},trace:[],resultDraws:[]};
 let combat;
 try{
   game.openScript();
   for(let i=0;i<3000&&game.phase==='script';i++){
     const e=game.event;assert(e);q.events[e.kind]=(q.events[e.kind]??0)+1;
     if(e.kind==='battle'&&!combat){
       q.encounter=e.encounterId;assert.equal(e.encounterId,row.shared.encounter);
       combat=game.beginBattle();combat.enableNativeFrames();
       for(let n=0;n<180&&!combat.snapshot.outcome;n++){
         const progressed=combat.advance(10000);
         let k=0;while((combat.battlePresentationEvent||combat.battleCallbackPending)&&k++<3000)game.advance();
         assert(k<3000);
         const v=combat.snapshot;assert(!v.blocked,v.blocked?.reason);if(v.outcome)break;
         let a;
         if(v.ready.party){
           const target=v.enemies.filter(x=>x.active&&x.hp>0&&x.entityType!==3&&!(x.flags&0x200004)).sort((a,b)=>a.hp-b.hp)[0];
           assert(target,'No attackable target');a=combat.scriptedAttack(target.key);
         }else if(v.ready.enemy){
           const turn=combat.scriptedEnemy(true,true);assert.equal(turn.kind,'action',turn.blocked?.reason);a=turn.action;
         }else if(progressed||k>0)continue;
         else throw Error('No ready actor');
         combat.complete();
         q.actions.push({source:a.source,target:a.target,amount:a.result.amount,kind:a.result.kind,phase:a.phase15?.phase});
       }
       const out=combat.result();q.outcome=out.outcome;q.ticks=combat.snapshot.ticks;q.reward=out.reward;
       game.resumeBattle();
     }else{
       assert.notEqual(e.kind,'battle','Unexpected second battle request');
       if(e.kind==='wait'&&combat?.snapshot.outcome&&game.resultBattleFrame){
         const bank=game.resultBattleFrame;
         const pixels=renderOriginalBattleFrame(res,game.displayWorld,bank,game.screenText);
         assert.equal(pixels.rgba.length,320*200*4);
         const before=combat.snapshot;
         q.resultDraws.push({actors:bank.actors.length,ticks:before.ticks,actions:before.actions,frameBytes:pixels.rgba.length});
         game.advance();assert.equal(combat.snapshot.ticks,before.ticks);
       }else game.advance(e.kind==='choice'?0:undefined);
     }
     game.drainAudio();
   }
   q.phase=game.phase;q.reason=game.reason;
   q.committed=game.phase==='field'&&q.outcome===2;
   q.flags=game.committedScript.flags;q.money=game.committedScript.money;
   q.trace=game.trace.slice(-20);
   if(row.shared.encounter===22&&q.committed)assert(q.resultDraws.length>0,'Result 0F was not visible before acknowledgement');
 }catch(err){q.committed=false;q.phase=game.phase;q.reason=String(err);q.trace=game.trace.slice(-20);if(combat){q.blocked=combat.snapshot.blocked;q.ticks=combat.snapshot.ticks;}}
 cases.push(q);
 console.log(JSON.stringify({scene,ref,enc:q.encounter,actions:q.actions.length,ticks:q.ticks,outcome:q.outcome,phase:q.phase,committed:q.committed,reason:q.reason,blocked:q.blocked?.reason,trace:q.trace.at(-1)}));
 fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Explicit original request fixtures, lead HP4000 attack1001, original numeric actions and actual outcome. No natural reachability/balance claim.',cases},null,2)+'\n');
}
