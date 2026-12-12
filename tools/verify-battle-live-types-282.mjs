/** Diagnostic PC/CHNA seed on real MAPA, MAPW and GF/WSK; no claim of natural CHNA reaching the seed. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {MapwArchive} from '../.lsk-check/src/core/scene/MapwArchive.js';
import {MapwVM} from '../.lsk-check/src/core/scene/MapwVM.js';
import * as current from '../.lsk-check/src/core/scene/MapwWorldRuntime.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
const [T,output,baselineDir]=process.argv.slice(2);assert(T&&output);
const read=n=>new Uint8Array(fs.readFileSync(path.join(T,n))),exe=read('TunTown.EXE');
const exeSha=createHash('sha256').update(exe).digest('hex');assert.equal(exeSha,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const signatures=[[0x1d3a6,'0fb7c08983f9ce0000e815f8ffff'],[0x1d3b5,'5653e827220000'],[0x1f81c,'8983f9ce0000eb90'],[0x2fbc1,'e861000000e87b000000c3'],[0x2fc2c,'e89bffffff'],[0x2fc03,'fecc898339d50000'],[0x2fc10,'8ae0898339d500005153e896d3feff']];
for(const [addr,hex] of signatures)assert.equal(Buffer.from(exe.subarray(0x19e00+addr-0x10000,0x19e00+addr-0x10000+hex.length/2)).toString('hex'),hex);
const c=new SceneCatalog(read('MAPA.EXE')),a=new MapwArchive(read('MAPW.EXE')),b=new MapwArchive(read('MAPWA.EXE'),'MAPWA'),vm=new MapwVM(a,b);
const animations=new AnimationCatalog(read('MAPZ.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const seen=new Set(),programs=new Map(),rows=[];let owners=0,issues=0,allTypeInstructions=0;
for(const id of c.ids){
 const e=c.entry(id);if(seen.has(e.headerOffset))continue;seen.add(e.headerOffset);
 for(const [slot,r] of e.entities.records.entries()){
  if(slot<5||!(r.field09&2)||!r.field12)continue;owners++;
  let q=programs.get(r.field12);if(!q){q=vm.archive(r.field12).scan(r.field12);programs.set(r.field12,q);issues+=q.issues.length;}
  for(const i of q.instructions){
   if(![10,11].includes(i.opcode))continue;allTypeInstructions++;
   const x=i.operands,targets=i.opcode===10?[x[0]&0x8000?x[0]&0x7fff:slot]:e.entities.records.flatMap((rr,j)=>rr.field00===(x[2]&0x7fff)?[j]:[]).slice(0,x[2]&0x8000?undefined:1);
   const type=i.opcode===10?x[x[0]&0x8000?1:0]:x[3];
   if(targets.length&&targets.every(t=>t>=5&&(e.entities.records[t]?.field09&2)&&e.entities.records[t]?.field12)&&(i.opcode===10||x[1]===0x8008&&(x[0]===0x8000||c.headerForSelector(x[0])===e.headerOffset)))rows.push({scene:id,slot,id:r.field00,program:r.field12,pc:(i.address-q.start)&65535,opcode:i.opcode,operands:x,type,targets,packed:r.field08});
  }
 }
}
assert.equal(issues,0);assert.equal(rows.length,2);assert(rows.every(r=>r.targets.length===1&&r.targets[0]===r.slot));
const mapCache=new Map(),spriteCache=new Map(),validated=new Set();
const loadGrid=e=>{if(!mapCache.has(e.headerOffset))mapCache.set(e.headerOffset,loadSceneMap(maps,e));return mapCache.get(e.headerOffset).grid;};
const validateFrame=f=>{if(!spriteCache.has(f.spriteId))spriteCache.set(f.spriteId,new SpriteArchive(wsk.decode(f.spriteId)));spriteCache.get(f.spriteId).frame(f.frameIndex);validated.add(`${f.spriteId}:${f.frameIndex}`);};
const globals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};
const compare=baselineDir?await import(pathToFileURL(path.resolve(baselineDir,'src/core/scene/MapwWorldRuntime.js')).href):undefined;
const readRow=(mod,rt,d,slot)=>({live:mod.battleMapLiveType(d,slot),packed:d.state.world.entry(d.state.entryId).entities.records[slot].field08,restoredByte:rt.battleMapOverlays(d).find(o=>o.slot===slot).record.field08,pc:d.state.world.entry(d.state.entryId).entities.records[slot].field20,pose:d.state.actors[slot].pose,ticks:d.ticks});
function replay(mod,w,seed){
 const rt=new mod.MapwWorldRuntime(vm,{loadGrid,animations,validateFrame,randomStream:readRandomStream(exe)});
 const e=c.entry(w.scene),s=rt.create(new SceneWorld(c),e.id,globals,undefined,{randomCursor:5052});
 const base=rt.beginBattleMapActors(s,[],4);assert(base); // all original mask2 actors, not a fabricated MAPW program
 // In the isolated witness only this original instruction is scheduled; all other physical slots remain unchanged.
 const fork=base.state.world.fork(),sec=fork.editHeader(e.headerOffset);sec.records[w.slot].field20=w.pc;sec.records[w.slot].field11=0;
 const d={...base,state:{...base.state,world:fork,actors:structuredClone(base.state.actors)},slots:[w.slot]};d.state.actors[w.slot].remainingDelay=0;
 const initial=seed===null?d:rt.battleInterludeMapCommand(d,[],0x15,[0x8000,0x8008,w.id,seed],w.slot).draft;
 const before=readRow(mod,rt,initial,w.slot),q=rt.battleMapSweep(initial,5052),after=readRow(mod,rt,q.draft,w.slot);
 assert.deepEqual(readRow(mod,rt,initial,w.slot),before);
 assert.equal(q.summary.dispatched,1);assert.deepEqual(q.summary.opcodes,{[w.opcode]:1});assert.equal(q.summary.rngAfter,5052);assert.equal(q.summary.events.filter(x=>x.kind==='frame').length,1);assert.equal(after.ticks,1);
 assert.equal(after.pc,(w.pc+2+2*w.operands.length)&65535);
 return {before,after,frames:1,rng:q.summary.rngAfter,immutable:true};
}
const witnesses=rows.map(w=>{
 const ordinary=replay(current,w,null),candidate=replay(current,w,0x0305),baseline=compare?replay(compare,w,0x0305):undefined;
 assert.equal(ordinary.after.live,w.type);assert.equal(ordinary.after.packed,w.type);
 assert.equal(candidate.before.live,0x0305);assert.equal(candidate.after.live,w.type);assert.equal(candidate.after.packed,w.packed);assert.equal(candidate.after.restoredByte,w.type);
 if(baseline){assert.equal(baseline.after.live,0x0305);assert.equal(baseline.after.restoredByte,5);assert.equal(baseline.after.packed,w.type);assert.deepEqual(baseline.after.pose,candidate.after.pose);}
 return {...w,ordinary,candidate,baseline};
});
const report={scope:'Unique linked MAPA headers, original preserved owners and static program graph; isolated PC and explicit CHNA type seeds, not naturally reached CHNA nor DOS execution.',exeSha,signatures:signatures.map(([address,hex])=>({address,hex})),headers:seen.size,owners,programs:programs.size,issues,allTypeInstructions,eligible:rows.length,wideOriginalInstructions:rows.filter(w=>w.type>255).length,validatedFrames:validated.size,witnesses};
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({headers:report.headers,owners,programs:report.programs,witnesses:witnesses.map(w=>({scene:w.scene,pc:w.pc,original:w.type,prior:w.baseline?.after.live,now:w.candidate.after.live})),validatedFrames:validated.size}));
