/**
 * Phase15 original action bodies with bounded real numeric and GF owners.
 * Usage: npm run build:core && node tools/verify-battle-actions-120.mjs <CHS-or-TunTown> <local-report.json>
 * Test diagnostics only: no natural campaign or branch coverage claim.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const [root,output]=process.argv.slice(2);
if(!root||!output)throw Error('Usage: verify-battle-actions-120.mjs <resource directory> <local-report.json>');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);}
const selected=selectOriginalInstall(walk(root).map(p=>({path:path.relative(root,p),value:p})),{allMovies:true});
const files=new Map(selected.files.filter(f=>!f.name.endsWith('.SAV')).map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));

import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {originalActionScript,OriginalBattleActionRuntime} from '../.lsk-check/src/core/battle/OriginalBattleAction.js';
import {BattleActionScriptSession} from '../.lsk-check/src/core/battle/BattleActionScriptSession.js';
import {createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
const res=new OriginalGameResources(files),catalog=res.battleResources.catalog;

import {OriginalBattleActionOwner} from '../.lsk-check/src/core/battle/OriginalBattleActionOwner.js';
import {BATTLE_TARGET_ENEMIES,BATTLE_TARGET_PARTY} from '../.lsk-check/src/core/battle/OriginalBattleAction.js';
import {newHitActor} from '../.lsk-check/src/core/battle/PhysicalHit.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {WaveArchive} from '../.lsk-check/src/core/resource/WaveArchive.js';
import {createChnaPalette} from '../.lsk-check/src/core/scene/ChnaPalette.js';
const waves=new WaveArchive(files.get('WAV.LSK'));
const stream=readRandomStream(files.get('TUNTOWN.EXE'));
const maps=new Map(),records=new Map();
for(const id of res.catalog.ids){
 const e=res.catalog.entry(id);if(maps.has(e.headerOffset))continue;maps.set(e.headerOffset,e);
 for(const r of e.entities.records.slice(5))if(r.field00&&(r.field16&0x7fff)&&r.field08!==3&&!records.has(r.field00))records.set(r.field00,r);
}
const e=[...maps.values()].find(e=>{const g=res.loadMap(e).grid;return g.width>=64&&g.height>=20;});
assert(e);
const grid=res.loadMap(e).grid,at=(x,y)=>grid.dataOffset+4*(y*grid.width+x);
const x=Math.floor(grid.width/2),y=Math.floor(grid.height/2),original=res.seedRoom(200).world;
const hero=original.chnaLead,party=original.chnaParty.slots[4];
const sample=catalog.encounter(1).bindings[0].definition;
const rt=new OriginalBattleActionRuntime(res.animations,grid,f=>res.frame(f.spriteId,f.frameIndex));
const origin={x:x-20,y:y-12},palette=createChnaPalette(Array.from(res.loadMap(e).tiles.palette6));
function actor(slot,id,position,gf,profile){
 const r=records.get(id);
 const frame=id===hero.id?structuredClone(hero.frame):r?{spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&0x8000),offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255}:structuredClone(hero.frame);
 return {slot,id,type:0,position,target:position,home:position,direction:slot<5?6:4,animation:gf,variant:0,phaseWord:0,movementWord:1,flags:0x80000000,hp:profile.hp,maxHp:profile.maxHp,frame,actionKind:0,actionBits:0,actionWord:0,targetLocks:0,
   screenX:(((position-grid.dataOffset)/4)%grid.width-origin.x)*8,screenY:(Math.floor((position-grid.dataOffset)/4/grid.width)-origin.y)*8};
}
function makeProfile(id,a){
 // The actor bank and anchors are explicit diagnostic seeds. Numeric
 // stats come from actual SM lead and ORC encounter data, not arbitrary
 // damage. They do not establish natural ownership of every action ID.
 const lead=id===hero.id;
 return newHitActor({name:lead?'SM lead':'ORC sample',hp:lead?party.hp:sample.hp,maxHp:lead?party.maxHp:sample.maxHp,
   attack:lead?party.calculated[0]:sample.attack,defense:lead?party.calculated[1]:sample.defense,
   actionId:a.id,actionParameter:lead?party.level:sample.actionParameter,effectMask:lead?party.effectMask:sample.effectMask,evadeWord:0,gauge:800});
}
const results=[],counts={},hitCounts={};
for(let id=0;id<catalog.actionCount;id++){
 const a=catalog.action(id),ref=originalActionScript(a,e.headerByte14,e.headerByte14);
 if(!ref)continue;
 const ch=res.chapters.get(ref.chapter);assert(ch);
 const offset=ref.kind==='index'?ch.entryOffset(ref.value):ref.value,instructions=inspectScript(ch,offset,100);
 const selector=instructions.find(i=>i.opcode===0x1c&&i.operands?.[0]!==65535)?.operands[0]??hero.id;
 const side=selector===hero.id?0:1,currentSlot=side?6:2,targetSlot=side?2:6;
 const caster=makeProfile(selector,a),otherId=side?hero.id:catalog.encounter(1).bindings[0].entityId,
   other=makeProfile(otherId,a);
 const source=actor(currentSlot,selector,at(x+(side?6:-4),y),selector===hero.id?405:records.get(selector)?.field16??22,caster);
 source.phaseWord=15<<16;source.actionWord=a.field06;source.variant=2;
 const target=actor(targetSlot,otherId,at(x+(side?-4:6),y),otherId===hero.id?405:sample.animation,other);
 target.variant=2;target.targetLocks=1;
 source.target=target.position;
 const actors=[source,target].sort((a,b)=>a.slot-b.slot),area=!!(a.flags&0x10000000);
 const s={actors,currentSlot,targetSlot:area?(side?BATTLE_TARGET_PARTY:BATTLE_TARGET_ENEMIES):targetSlot,
  partyDirection:6,enemyDirection:4,partyAnchor:at(x-6,y),enemyAnchor:at(x+8,y),enemySlots:[6],
  screenOrigin:origin,palette:structuredClone(palette),
  numeric:{rngCursor:original.randomCursor,counters:{evadeCounter:0,criticalCounter:0,suppressRandom:false},hits:[],
    effectPool:{effects:[],events:[],tick:0},
    profiles:[{slot:currentSlot,actor:caster},{slot:targetSlot,actor:other}].map(p=>{
      const isLead=p.actor.name==='SM lead',gaugeRate=isLead?party.calculated[2]:sample.gaugeRate;
      return {...p,gaugeRate,effectBase:{gaugeRate,attack:p.actor.attack,evadeWord:p.actor.evadeWord}};
    }).sort((a,b)=>a.slot-b.slot)}};
 const before=JSON.stringify(s),owner=new OriginalBattleActionOwner(rt,a,stream);
 const m=new BattleActionScriptSession(rt,a,res.chapters,s,createScriptState(),e.id,e.headerByte14,e.headerByte14,
   {...owner.owners(),sampleInfo:id=>waves.sample(id).info});
 let q=m.run(),result=q.kind,reason,callbacks=0;
 try{
   while((q.kind==='battle-action'||q.kind==='wait'&&!q.requiresWorldUpdate)&&callbacks<2048){callbacks++;q=m.advance();}
   result=q.kind==='battle-action'||q.kind==='wait'?'budget':q.kind;if(q.kind==='stopped')reason=q.reason;
 }catch(error){result='blocked';reason=String(error);}
 const done=m.snapshot;
 assert.equal(JSON.stringify(s),before);
 assert(done.numeric.hits.every(h=>h.result.random.length===0||h.result.nextCursor%4===0));
 if(result==='end'){assert.equal(q.returnMode,undefined);assert.equal(q.previewOnly,true);}
 counts[result]=(counts[result]??0)+1;
 const nh=done.numeric.hits.length;if(nh)hitCounts[result]=(hitCounts[result]??0)+1;
 results.push({action:id,chapter:ref.chapter,offset,selector,side,area,result,reason,callbacks,frameUpdates:done.frameUpdates??0,
   frames:m.presentation.frames.length,hits:done.numeric.hits.map(h=>({source:h.source,target:h.target,kind:h.result.kind,amount:h.result.amount,cursor:h.result.nextCursor,shownHp:h.result.target.shownHp,gauge:h.result.target.gauge,status:h.result.status})),
   effectSlots:done.numeric.effectPool.effects.length,timerTicks:done.timerTicks??0,initialRng:s.numeric.rngCursor,finalRng:done.numeric.rngCursor,trace:m.trace.map(t=>({opcode:t.opcode,offset:t.offset})),
   tint:done.tint,sounds:m.presentation.sounds.length,position:done.actors.find(a=>a.slot===currentSlot).position,home:source.home});
}
assert.equal(results.length,72);
const totals={bodies:72,counts,hitCounts,callbacks:results.reduce((n,r)=>n+r.callbacks,0),
 frames:results.reduce((n,r)=>n+r.frames,0),hits:results.reduce((n,r)=>n+r.hits.length,0)};
fs.writeFileSync(output,JSON.stringify({scope:'Actual ORC/CHNA/GF/WSK action bodies, explicit isolated two-slot bank and original numeric profiles. 2FC56 sweep and bounded stock-hit/lock/effect owner, explicit gauge 800; NOT full 2FBC1, native outer phase15 return, natural battle or DOS differential.',map:e.id,totals,results},null,2)+'\n');
console.log(JSON.stringify(totals,null,2));
for(const r of results.filter(x=>x.result!=='end'))console.log(r.action,r.result,r.reason,r.callbacks);
