/**
 * Phase15 battle action script and GF diagnostic probes.
 * Usage: npm run build:core && node tools/verify-battle-actions-117.mjs <CHS-or-TunTown> <local-report.json>
 * Test diagnostics only: no natural campaign or branch coverage claim.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const [root,output]=process.argv.slice(2);
if(!root||!output)throw Error('Usage: verify-battle-actions-117.mjs <resource directory> <local-report.json>');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);}
const selected=selectOriginalInstall(walk(root).map(p=>({path:path.relative(root,p),value:p})),{allMovies:true});
const files=new Map(selected.files.filter(f=>!f.name.endsWith('.SAV')).map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));

import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {originalActionScript,OriginalBattleActionRuntime} from '../.lsk-check/src/core/battle/OriginalBattleAction.js';
import {BattleActionScriptSession} from '../.lsk-check/src/core/battle/BattleActionScriptSession.js';
import {createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
const res=new OriginalGameResources(files),catalog=res.battleResources.catalog;
const witnesses=JSON.parse(fs.readFileSync(process.argv[4],'utf8'));
assert.equal(witnesses.length,341);
const maps=new Map(),actors=new Map();
for(const id of res.catalog.ids){
 const e=res.catalog.entry(id);if(maps.has(e.headerOffset))continue;maps.set(e.headerOffset,e);
 for(const r of e.entities.records.slice(5))if(r.field00&&(r.field16&0x7fff)&&r.field08!==3&&!actors.has(r.field00))actors.set(r.field00,r);
}
const e=[...maps.values()].find(e=>{const g=res.loadMap(e).grid;return g.width>=64&&g.height>=20;});
assert(e,'Need an original decoded map with wide diagnostic anchors');
const grid=res.loadMap(e).grid,at=(x,y)=>grid.dataOffset+4*(y*grid.width+x);
const x=Math.floor(grid.width/2),y=Math.floor(grid.height/2);
const hero=res.seedRoom(200).world.chnaLead;
assert(hero);
const validate=f=>res.frame(f.spriteId,f.frameIndex);
const rt=new OriginalBattleActionRuntime(res.animations,grid,validate);
function actor(slot,id,position,gf){
 const r=actors.get(id);
 const f=id===hero.id?structuredClone(hero.frame):r?{spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&0x8000),
  offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255}:structuredClone(hero.frame);
 return {slot,id,type:0,position,target:position,home:position,direction:slot<5?6:4,
  animation:gf??(id===hero.id?22:r?.field16??22),variant:0,phaseWord:15<<16,movementWord:1,flags:0x80000000,hp:20,maxHp:20,
  frame:f,actionKind:0,actionBits:0,actionWord:0};
}
function seed(id=hero.id,gf=22,actionWord=0){
 const a=actor(2,id,at(x-4,y),gf),b=actor(6,id===26?1:26,at(x+6,y),22);
 a.target=b.position;a.actionWord=actionWord;
 return {actors:[a,b],currentSlot:2,targetSlot:6,partyDirection:6,enemyDirection:4,partyAnchor:at(x-6,y),enemyAnchor:at(x+8,y)};
}
const group={},operandProbes=[];
for(const w of witnesses){
 const i=inspectScript(res.chapters.get(w.chapter),w.offset,1)[0];
 assert.equal(i.opcode,w.opcode);assert.deepEqual(i.operands,w.args);
 if(w.opcode===0x70)continue;
 const s=seed(hero.id,w.opcode===0x5b?1235:22);
 if(w.opcode===0x5d)s.actors[0].target=s.actors[0].home;
 const before=JSON.stringify(s),q=rt.step(s,w.opcode,i.operands);
 assert.equal(JSON.stringify(s),before);
 if(q.kind==='blocked')assert.equal(q.state,s);
 if(w.opcode===0x6d){assert.equal(q.kind,'advanced');assert(q.state.actors[0].flags&0x20000000);}
 if(w.opcode===0x5c)assert.equal(q.kind,'frame-required');
 if(w.opcode===0x63&&q.kind==='advanced')assert.equal(q.state.actors[0].target,s.actors[1].position);
 const g=group[w.opcode]??={};g[q.kind]=(g[q.kind]??0)+1;
 operandProbes.push({chapter:w.chapter,offset:w.offset,opcode:w.opcode,result:q.kind,
   ...(q.kind==='blocked'?{reason:q.reason}:{frames:q.frames.length})});
}
const phase15=[],resultCounts={};
for(let id=0;id<catalog.actionCount;id++){
 const a=catalog.action(id),ref=originalActionScript(a,e.headerByte14,e.headerByte14);
 if(!ref)continue;
 const ch=res.chapters.get(ref.chapter);assert(ch,'Missing original action script chapter');
 const offset=ref.kind==='index'?ch.entryOffset(ref.value):ref.value;
 const instructions=inspectScript(ch,offset,80);
 assert(instructions.length);
 // Explicit diagnostic actor choice from the original operand, not
 // a claim that this source owns the action in every encounter.
 const selector=instructions.find(i=>i.opcode===0x1c&&i.operands?.[0]!==65535)?.operands[0]??hero.id;
 const r=actors.get(selector),initialGF=selector===hero.id?22:r?.field16??22;
 const s=seed(selector,initialGF,a.field06),before=JSON.stringify(s);
 const m=new BattleActionScriptSession(rt,a,res.chapters,s,createScriptState(),e.id,e.headerByte14,e.headerByte14);
 const q=m.run();assert.equal(JSON.stringify(s),before);
 if(q.kind==='battle-action'){
   const old=m.snapshot;assert.throws(()=>m.advance(),/owner required/);
   assert.deepEqual(m.snapshot,old);assert.equal(m.run(),q);
 }
 const result=q.kind==='battle-action'?q.request:q.kind;
 resultCounts[result]=(resultCounts[result]??0)+1;
 phase15.push({action:id,chapter:ref.chapter,offset,selector,initialGF,result,
   executed:m.trace.length,frames:m.presentation.frames.length,...(q.kind==='stopped'?{reason:q.reason}:{})});
}
assert.equal(phase15.length,72);
// Replay a real attack GF until the actual FA marker, never acknowledge
// a hit. Here the frame continuation is an explicit isolated callback
// fixture: other actors and DOS display/audio are not processed.
const actual=seed(hero.id,1235);
let hit=rt.step(actual,0x5b,[]),frames=0,commands=0;
while(hit.kind==='frame-required'&&commands++<256){frames+=hit.frames.length;hit=rt.step(hit.state,0x5b,[],hit.continuation);}
assert.equal(hit.kind,'hit-required',hit.reason);
assert(hit.state.actors[0].flags&0x20000000);
const report={scope:'Actual ORC phase15 references, original CHNA words and GF/WSK frames. Explicit diagnostic actor bank and anchors in one original decoded grid. No full battle, no native global frame/hit owner, no DOS differential.',
 map:e.id,dimensions:[grid.width,grid.height],witnessCount:witnesses.length,operandProbeCount:operandProbes.length,
 operandGroups:group,phase15Count:phase15.length,phase15Results:resultCounts,hitMarkerProbe:{gf:1235,result:hit.kind,frameRequests:commands,frames:frames+hit.frames.length},phase15,operandProbes};
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({map:report.map,dimensions:report.dimensions,operandProbeCount:report.operandProbeCount,operandGroups:group,phase15Count:72,phase15Results:resultCounts,hitMarkerProbe:report.hitMarkerProbe},null,2));
