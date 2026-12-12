/** Bounded shared GF register service, from actual native bytes and MAPW9.
 * All six MAPW9 actors are hidden/non-preserved in the original map.
 * A controlled mask2 fixture exercises the new battle callback; this is
 * not a natural combat witness, complete GF remap, or DOS differential. */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {MapwArchive} from '../.lsk-check/src/core/scene/MapwArchive.js';
import {MapwVM} from '../.lsk-check/src/core/scene/MapwVM.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {MapwWorldRuntime} from '../.lsk-check/src/core/scene/MapwWorldRuntime.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
const [root,out,oldRuntime]=process.argv.slice(2);assert(root&&out,'Original directory and report required');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n))),hash=b=>createHash('sha256').update(b).digest('hex');
const exe=read('TunTown.EXE'),fingerprint=hash(exe),pos=a=>0x19e00+a-0x10000;
assert.equal(fingerprint,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const contracts=[[0x1d8df,'668b06c1e0108b9359f1000066ba00003bd07409'],[0x1d8f7,'e889450100'],[0x1d8fc,'8383d9e4000002c3'],[0x31e85,'505281a359f10000ffff0000098359f10000c78339ee0000000000008b8339d50000b400898339d500005a58c3'],[0x1cbf2,'663d47460f85f6000000'],[0x1ccf2,'8bf1c3']];
for(const [a,h] of contracts)assert.equal(Buffer.from(exe.subarray(pos(a),pos(a)+h.length/2)).toString('hex'),h,a.toString(16));
assert.equal(0x1d8f7+5+new DataView(exe.buffer,exe.byteOffset,exe.byteLength).getInt32(pos(0x1d8f7)+1,true),0x31e85);
const catalog=new SceneCatalog(read('MAPA.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const archive=new MapwArchive(read('MAPW.EXE')),vm=new MapwVM(archive,new MapwArchive(read('MAPWA.EXE'),'MAPWA')),animations=new AnimationCatalog(read('MAPZ.EXE'));
const cache=new Map(),loadGrid=e=>{if(!cache.has(e.headerOffset))cache.set(e.headerOffset,loadSceneMap(maps,e).grid);return cache.get(e.headerOffset);};
const sprites=new Map(),validateFrame=f=>{if(!sprites.has(f.spriteId))sprites.set(f.spriteId,new SpriteArchive(wsk.decode(f.spriteId)));return sprites.get(f.spriteId).frame(f.frameIndex);};
const resources={loadGrid,animations,validateFrame,randomStream:readRandomStream(exe)};
const rt=new MapwWorldRuntime(vm,resources),Old=oldRuntime?(await import(path.resolve(oldRuntime))).MapwWorldRuntime:undefined,old=Old?new Old(vm,resources):undefined;
const globals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};
const packed=s=>{const {world,...rest}=s;return structuredClone({...rest,edits:world.exportEdits(),music:world.exportHuntMusic()});};
const witnesses=[],headers=new Set();
for(const id of catalog.ids){const e=catalog.entry(id);if(headers.has(e.headerOffset))continue;headers.add(e.headerOffset);
 for(const [slot,r] of e.entities.records.entries())if(slot>=5&&r.field12===9){witnesses.push({scene:id,slot,entity:r.field00,gf:r.field16,mask:r.field09,delay:r.field11,program:r.field12});}}
assert.equal(witnesses.length,6);assert(witnesses.every(w=>!(w.mask&2)));
const ins=archive.instruction(9,archive.start(9));assert.deepEqual([ins.address,ins.opcode,ins.operands,ins.next],[2178,29,[2],2182]);
const rows=[],initialization=[];
for(const w of witnesses){
 const s=rt.create(new SceneWorld(catalog),w.scene,globals,undefined,{randomCursor:5052,viewportX:0});
 const records=s.world.editHeader(catalog.entry(w.scene).headerOffset).records;
 for(const [i,r] of records.entries())if(i!==w.slot)r.field09&=~2;
 records[w.slot].field09|=2;
 try{rt.beginBattleMapActors(s,[],4,true);initialization.push({...w,initialized:true});}
 catch(error){initialization.push({...w,initialized:false,reason:String(error)});}
}
// Actual preserved actors in scene300 have known phase2 entry poses.
// In isolated copies bind the real program9 (no bytecode edits). This
// tests the exact same instruction on an initialized owner, not a natural
// program9 actor or a workaround in production.
const e=catalog.entry(300),fixtures=e.entities.records.flatMap((r,slot)=>slot>=5&&(r.field09&2)&&r.field12?[{scene:300,slot,entity:r.field00,gf:r.field16,mask:r.field09,delay:r.field11,originalProgram:r.field12,diagnosticProgram:9}]:[]);
for(const w of fixtures){
 const s=rt.create(new SceneWorld(catalog),w.scene,globals,undefined,{randomCursor:5052,viewportX:0});
 const records=s.world.editHeader(e.headerOffset).records;
 for(const [i,r] of records.entries())if(i!==w.slot)r.field09&=~2;
 records[w.slot].field12=9;records[w.slot].field20=0;
 const fixture=rt.beginBattleMapActors(s,[],4,true);
 const before=packed(fixture.state),prior=structuredClone(fixture.state.actors[w.slot]);
 const q=rt.battleMapSweep(fixture,5052),actor=q.draft.state.actors[w.slot],r=q.draft.state.world.entry(w.scene).entities.records[w.slot];
 assert.deepEqual(q.summary.opcodes,{'29':1});assert.equal(q.summary.events.length,0);assert.equal(r.field20,4);assert.deepEqual(actor,{...prior,remainingDelay:w.delay});assert.deepEqual(packed(fixture.state),before);
 // Exercise the changed branch with actual MAPW9 bytes. The previous
 // explicit variant 0 is a diagnostic register seed, not original input.
 const changed=structuredClone(prior);delete changed.battleMapPhase2;changed.variant=0;
 const other={...fixture,state:{...fixture.state,actors:fixture.state.actors.map((x,i)=>i===w.slot?changed:x)}};
 const beforeChange=packed(other.state),z=rt.battleMapSweep(other,5052),after=z.draft.state.actors[w.slot];
 assert.equal(z.draft.state.world.entry(w.scene).entities.records[w.slot].field20,4);
 assert.equal(after.battleMapPhase2,true);assert.equal(after.variant,undefined);assert.equal(after.cursor,undefined);assert.equal(after.remainingDelay,0);assert.deepEqual(after.pose,prior.pose);assert.equal(z.summary.events.length,0);assert.deepEqual(packed(other.state),beforeChange);
 let baselineRejected=false;
 if(old){try{old.battleMapSweep(fixture,5052);}catch(e){baselineRejected=String(e).includes('Original battle MAPW side effect not migrated: 29');}assert(baselineRejected);}
 // Original next opcode30 is still guarded without explicit screen registers; after
 // the scheduler's delay, it must reject atomically, not skip the PC.
 let next=q.draft;for(let i=0;i<w.delay;i++)next=rt.battleMapSweep(next,5052).draft;
 const held=packed(next.state);assert.throws(()=>rt.battleMapSweep(next,5052),/side effect not migrated: 30|explicit BF59\/AA01 registers/);assert.deepEqual(packed(next.state),held);
 assert(!animations.isBattleRemap(w.gf));
 const direct=[0,2,4].map(variant=>animations.step(animations.startMapVariantCursor(w.gf,4,prior.pose,variant)));
 assert.deepEqual(direct[1],direct[0]);assert.deepEqual(direct[2],direct[0]);validateFrame(direct[0].cursor.frame);
 rows.push({...w,unchangedCursor:hash(JSON.stringify(actor.cursor)),reloadedDelay:actor.remainingDelay,changedClearsCursor:after.cursor===undefined,changedDelay:after.remainingDelay,pcAfter:r.field20,draws:q.summary.events.length+z.summary.events.length,directVariantFramesEqual:true,oldRejected:old?baselineRejected:null,lateUnsupportedRejected:true,sourceUnchanged:true});
}
const report={scope:'Actual MAPW9 bytes, six hidden actor initialization probes, and isolated bindings to real initialized preserved actors; same and changed branches. Not natural battle or full GF/HP closure.',fingerprint,contracts:contracts.map(([a,h])=>({address:'0x'+a.toString(16),hex:h})),nativeCall:{from:0x1d8f7,to:0x31e85},instruction:ins,witnesses,initialization,rows};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
