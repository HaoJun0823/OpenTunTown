/** Batch307: bounded original path exit and screen facing; isolated real-resource diagnostics. */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {SceneCatalog,originalMapByteAnchor} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {MapwArchive} from '../.lsk-check/src/core/scene/MapwArchive.js';
import {MapwVM} from '../.lsk-check/src/core/scene/MapwVM.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {MapwWorldRuntime} from '../.lsk-check/src/core/scene/MapwWorldRuntime.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
const [root,out]=process.argv.slice(2);assert(root&&out,'Original directory and report required');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n))),hash=b=>createHash('sha256').update(b).digest('hex');
const exe=read('TunTown.EXE'),fingerprint=hash(exe),pos=a=>0x19e00+a-0x10000;
assert.equal(fingerprint,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const contracts=[[0x1d10f,'8b8379f4000080fc00745c'],[0x1d161,'3cff751c90909090c1ed02c68509c9010000909090c78379f4000000000000c3'],[0x1d847,'8b83d9e4000050c6055e230000009090908b9339bc000089155f230000e8a6f8ffff'],[0x1d8a1,'83bb79f4000000741d'],[0x1d8c7,'5883bb79f400000074079090909083e8028983d9e40000c3'],[0x1d904,'8b8359bf00003b0501aa0000771390909090c783f9b5000006000000eb0d909090c783f9b5000004000000e822eeffffc3'],[0x2f8bf,'a141bc0000a3c1a80000a161bf0000a301aa0000'],[0x28372,'a1c1a800002b053aac00008b0d71ac0000ba00000000f7f1c1e003d1e28b0d79ac0000c1e1032bd18b0d7dac0000c1e1032bc1891501aa0000'],[0x1d98a,'850775149090'],[0x1d9a2,'8bbbf9e70000891d17230000e8b41500008b1d17230000c3']];
for(const [a,h] of contracts)assert.equal(Buffer.from(exe.subarray(pos(a),pos(a)+h.length/2)).toString('hex'),h,a.toString(16));
const calls=[[0x1d864,0x1d10f],[0x1d92f,0x1c756],[0x1d9ae,0x1ef67]];
for(const [a,t] of calls){assert.equal(exe[pos(a)],0xe8);assert.equal(a+5+new DataView(exe.buffer,exe.byteOffset,exe.byteLength).getInt32(pos(a)+1,true),t);}
const catalog=new SceneCatalog(read('MAPA.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const archive=new MapwArchive(read('MAPW.EXE')),vm=new MapwVM(archive,new MapwArchive(read('MAPWA.EXE'),'MAPWA')),animations=new AnimationCatalog(read('MAPZ.EXE'));
const cache=new Map(),loadGrid=e=>{if(!cache.has(e.headerOffset))cache.set(e.headerOffset,loadSceneMap(maps,e).grid);return cache.get(e.headerOffset);};
const sprites=new Map(),validateFrame=f=>{if(!sprites.has(f.spriteId))sprites.set(f.spriteId,new SpriteArchive(wsk.decode(f.spriteId)));return sprites.get(f.spriteId).frame(f.frameIndex);};
const resources={loadGrid,animations,validateFrame,randomStream:readRandomStream(exe)};
const rt=new MapwWorldRuntime(vm,resources);
const globals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};
const packed=s=>{const {world,...rest}=s;return structuredClone({...rest,edits:world.exportEdits(),music:world.exportHuntMusic()});};
import {writeOriginalPathBuffer} from '../.lsk-check/src/core/scene/OriginalPathPool.js';
// Static observations are not dynamic reachability. Inventory both banks
// and only count distinct original header references, not entry aliases.
const banks=[archive,vm.archive(5001)],locs=new Map(),refs=[],seen=new Set();
for(const bank of banks)for(const id of bank.ids)for(const i of bank.scan(id).instructions)
 if([28,30,31].includes(i.opcode)){
  const key=bank.bank+':'+i.address;const row=locs.get(key)??{bank:bank.bank,address:i.address,opcode:i.opcode,programs:[]};row.programs.push(id);locs.set(key,row);
 }
for(const id of catalog.ids){const e=catalog.entry(id);if(seen.has(e.headerOffset))continue;seen.add(e.headerOffset);
 for(const [slot,r] of e.entities.records.entries())if(slot>=5&&r.field12){
  for(const i of vm.archive(r.field12).scan(r.field12).instructions)if([28,30,31].includes(i.opcode))refs.push({scene:id,slot,id:r.field00,mask:r.field09,program:r.field12,opcode:i.opcode,address:i.address});
 }}
const count=op=>[...locs.values()].filter(r=>r.opcode===op).length;
assert.deepEqual([28,30,31].map(count),[104,1,1]);assert.equal(refs.length,12);assert(refs.every(r=>!(r.mask&2)));
const ins28=archive.instruction(1,archive.start(1)+6),ins30=archive.instruction(9,archive.start(9)+4),ins31=archive.instruction(9,archive.start(9)+6);
assert.deepEqual([ins28.address,ins28.opcode,ins30.address,ins30.opcode,ins31.address,ins31.opcode],[1414,28,2182,30,2184,31]);
const e=catalog.entry(300),fixtures=e.entities.records.flatMap((r,slot)=>slot>=5&&(r.field09&2)&&r.field12?[{slot,id:r.field00,gf:r.field16,program:r.field12}]:[]);
assert.equal(fixtures.length,14);const rows=[];
function base(w,program,pc,leader=false){
 const s=rt.create(new SceneWorld(catalog),300,globals,leader?{offset:e.spawnOffset,width:1,height:1}:undefined,{randomCursor:5052,...(leader?{viewportX:0}:{})});
 const records=s.world.editHeader(e.headerOffset).records;
 for(const [slot,r] of records.entries())if(slot!==w.slot)r.field09&=~2;
 Object.assign(records[w.slot],{field12:program,field20:pc,field11:255});
 return s;
}
for(const w of fixtures){
 const f=rt.beginBattleMapActors(base(w,1,6),[],4,true),before=packed(f.state),position=f.state.world.entry(300).entities.prefixValues[w.slot];
 let q=rt.battleMapSweep(f,5052);assert.deepEqual(q.summary.opcodes,{'28':1});assert.deepEqual(q.summary.events,[]);assert.equal(q.draft.state.world.entry(300).entities.records[w.slot].field20,8);assert.deepEqual(q.draft.state.actors[w.slot],{...f.state.actors[w.slot],remainingDelay:255});assert.deepEqual(packed(f.state),before);
 const t=rt.beginBattleMapActors(base(w,1,6),[],4,true);t.state.actors[w.slot].pathSlot=0;t.state.actors[w.slot].target=position;writeOriginalPathBuffer(t.state.pathPool,0,[255]);const prior=packed(t.state);
 q=rt.battleMapSweep(t,5052);assert.deepEqual(q.summary.events,[]);assert.equal(q.draft.state.pathPool[0].busy,false);assert.equal(q.draft.state.pathPool[0].cursor,0);assert.equal(q.draft.state.actors[w.slot].pathSlot,undefined);assert.equal(q.draft.state.actors[w.slot].target,position);assert.deepEqual(packed(t.state),prior);
 const m=rt.beginBattleMapActors(base(w,1,6),[],4,true);m.state.actors[w.slot].pathSlot=0;writeOriginalPathBuffer(m.state.pathPool,0,[6,255]);const mb=packed(m.state);assert.throws(()=>rt.battleMapSweep(m,5052),/exclusive terminal descriptor/);assert.deepEqual(packed(m.state),mb);
 const facing=rt.beginBattleMapActors(base(w,9,4),[],4,true),fb=packed(facing.state);assert.throws(()=>rt.battleMapSweep(facing,5052),/explicit BF59\/AA01/);
 const faces=[];
 for(const [actor,lead,dir] of [[0,0,6],[0xfffffff8,8,4],[8,0xfffffff8,6]]){
  const z=rt.battleMapSweep(facing,5052,false,{leaderScreenX:lead,actorScreenX:{[w.slot]:actor}}),r=z.draft.state.world.entry(300).entities.records[w.slot];
  assert.equal(r.field10,dir);assert.equal(r.field20,6);assert.deepEqual(z.summary.events.map(e=>e.kind),['frame']);assert.equal(z.summary.rngAfter,5052);assert.equal(z.draft.state.world.entry(300).entities.prefixValues[w.slot],position);
  const expected=animations.step(dir===4?{...facing.state.actors[w.slot].cursor,frame:{...facing.state.actors[w.slot].pose}}:animations.startBattleMapCursor(w.gf,dir,facing.state.actors[w.slot].pose));
  assert.deepEqual(z.draft.state.actors[w.slot].pose,expected.cursor.frame);validateFrame(expected.cursor.frame);faces.push({actor,lead,dir,frame:hash(JSON.stringify(expected.cursor.frame))});
 }
 assert.deepEqual(packed(facing.state),fb);
 const prox=rt.beginBattleMapActors(base(w,9,6),[],4,true);const pb=packed(prox.state);assert.throws(()=>rt.battleMapSweep(prox,5052),/side effect not migrated: 31/);assert.deepEqual(packed(prox.state),pb);
 // Use the ordinary map context, not the diagnostic mode-1 registers,
 // for the first of twenty actual restored-map updates. 255 delay
 // keeps the original successor outside the test window.
 let s=base(w,9,4,true),prep=rt.prepare(s,w.slot);assert.equal(prep.kind,'prepared',prep.reason);s=prep.state;s.actors[w.slot].remainingDelay=0;
 s.pendingScript={scene:300,slot:5,reference:42,cause:'interaction'};s.chnaCamera={x:0,y:0,targetX:0,targetY:0,frame:0};
 const sb=packed(s),frames=rt.projectPostRestoreUpdates(s);assert.equal(frames.length,20);assert.deepEqual(frames[0].summary.opcodes,{'30':1});
 const expectedDir=originalMapByteAnchor(loadGrid(e),position).pixelX>originalMapByteAnchor(loadGrid(e),e.spawnOffset).pixelX?4:6;
 assert.equal(frames[0].state.world.entry(300).entities.records[w.slot].field10,expectedDir);assert.equal(frames[19].state.world.entry(300).entities.records[w.slot].field20,6);assert.deepEqual(packed(s),sb);
 rows.push({...w,emptyExit:true,terminalExit:true,movingRejected:true,explicitFacing:faces,missingFacingRejected:true,proximityRejected:true,restoredMapFrames:20,restoredMapDirection:expectedDir,sourceUnchanged:true});
}
const report={scope:'Native byte evidence and static inventory; actual resource isolated program bindings and supplied diagnostic BF59/AA01 registers. No natural battle hit or full active accelerated path/CHNA nesting.',fingerprint,contracts:contracts.map(([a,h])=>({address:'0x'+a.toString(16),hex:h})),calls,static:{distinctInstructions:[28,30,31].map(op=>({opcode:op,count:count(op)})),refs,preservedReferences:0},instructions:[ins28,ins30,ins31],rows};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({rows:rows.length,counts:report.static.distinctInstructions,refs:refs.length}));
