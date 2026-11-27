import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {SceneCatalog,offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {MapwArchive} from '../.lsk-check/src/core/scene/MapwArchive.js';
import {MapwVM} from '../.lsk-check/src/core/scene/MapwVM.js';
import {readRandomStream,OriginalRandom} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {MapwWorldRuntime} from '../.lsk-check/src/core/scene/MapwWorldRuntime.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
const read=n=>new Uint8Array(fs.readFileSync(path.join(process.argv[2],n)));
const catalog=new SceneCatalog(read('MAPA.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const a=new MapwArchive(read('MAPW.EXE')),b=new MapwArchive(read('MAPWA.EXE'),'MAPWA'),vm=new MapwVM(a,b),animations=new AnimationCatalog(read('MAPZ.EXE'));
const cache=new Map(),loadGrid=e=>{if(!cache.has(e.headerOffset))cache.set(e.headerOffset,loadSceneMap(maps,e).grid);return cache.get(e.headerOffset);};
const sprites=new Map(),frames=new Map(),validateFrame=f=>{const k=f.spriteId+':'+f.frameIndex;if(!frames.has(k)){if(!sprites.has(f.spriteId))sprites.set(f.spriteId,new SpriteArchive(wsk.decode(f.spriteId)));frames.set(k,sprites.get(f.spriteId).frame(f.frameIndex));}return frames.get(k);};
const randomStream=readRandomStream(read('TunTown.EXE'));
const rt=new MapwWorldRuntime(vm,{loadGrid,animations,validateFrame,randomStream});
const globals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};

const headers=new Set(),rows=[],errors={},crossScene=[],executed={},eventCounts={};
const add=(obj,k,n=1)=>obj[k]=(obj[k]??0)+n;
const packed=s=>({entryId:s.entryId,globals:s.globals,actors:s.actors,randomCursor:s.randomCursor,viewportX:s.viewportX,edits:s.world.exportEdits(),music:s.world.exportHuntMusic()});
const field=(state,header)=>state.world.entry(catalog.entryForHeader(header).id).entities;
let atomicChecks=0,transitionChecks=0,moveChecks=0,reloadChecks=0;
for(const id of catalog.ids){
 const e=catalog.entry(id);if(headers.has(e.headerOffset))continue;headers.add(e.headerOffset);
 for(let slot=5;slot<e.entities.records.length;slot++){
  const r=e.entities.records[slot];if(!r.field00||!r.field12||[3,8,9,13,14].includes(r.field08))continue;
  const ops=[...new Set(vm.archive(r.field12).scan(r.field12).instructions.map(i=>i.opcode))];
  if(!ops.some(o=>[2,3,7,10,11,12,13,27].includes(o)))continue;
  let state,steps=0,moves=0,opsRun={},counts={},blocker=null;
  try{state=rt.create(new SceneWorld(catalog),id,globals,undefined,{randomCursor:5052});}
  catch(error){blocker={reason:String(error)};}
  if(state)for(let i=0;i<120;i++){
    const before=packed(state),sec=state.world.entry(id).entities;
    const q=rt.tick(state,slot);
    assert.deepEqual(packed(state),before,'input state mutated');atomicChecks++;
    if(q.kind==='blocked'){
      assert.equal(q.state,state);assert.deepEqual(q.events,[]);
      blocker={op:q.opcode,reason:q.reason};break;
    }
    steps++;
    if(q.opcode!==undefined){add(opsRun,q.opcode);add(executed,q.opcode);}
    const after=q.state.world.entry(id).entities;
    const randomEvents=q.events.filter(ev=>ev.kind==='random');
    if(randomEvents.length){
      assert.equal(q.opcode,16);assert.equal(randomEvents.length,2);
      const rng=new OriginalRandom(randomStream,state.randomCursor);
      assert.deepEqual(randomEvents.map(ev=>ev.draw),[rng.draw(loadGrid(e).height),rng.draw(loadGrid(e).width)]);
      assert.equal(q.state.randomCursor,rng.cursor);
      const search=q.events.find(ev=>ev.kind==='path-search');
      if(search)assert.equal(search.target,loadGrid(e).dataOffset+4*(randomEvents[0].draw.remainder*loadGrid(e).width+randomEvents[1].draw.remainder));
      assert.equal(q.state.actors[slot].target,undefined);
    }else assert.equal(q.state.randomCursor,state.randomCursor);
    let last=sec.prefixValues[slot];
    for(const ev of q.events){
      add(counts,ev.kind);add(eventCounts,ev.kind);
      if(ev.kind==='move'){
        assert.equal(ev.from,last);
        const p=offsetToTile(loadGrid(e),ev.from),t=offsetToTile(loadGrid(e),ev.to);
        assert(Math.abs(p.x-t.x)+Math.abs(p.y-t.y)<=2);
        assert([0,2,4,6].includes(ev.direction));
        last=ev.to;moves++;moveChecks++;
      }
      if(ev.kind==='transfer'){
        const src=field(q.state,ev.from);assert.equal(src.records[ev.sourceSlot].field08,3);
        if(ev.destinationSlot>=0&&ev.from!==ev.to){
          const dst=field(q.state,ev.to),prior=field(state,ev.to);
          assert.equal(dst.prefixValues[ev.destinationSlot],prior.prefixValues[ev.destinationSlot]);
          assert.equal(dst.records[ev.destinationSlot].field00,prior.records[ev.destinationSlot].field00);
          transitionChecks++;
          // Follow the actual stored program into a different original
          // header. Use unpack/reload rather than editing its cursor.
          if(crossScene.length<8&&ev.to!==e.headerOffset&&ev.from===e.headerOffset){
            const targetId=catalog.entryForHeader(ev.to).id;
            let resumed=rt.create(q.state.world,targetId,q.state.globals,undefined,{randomCursor:q.state.randomCursor}),calls=0,dispatches=0,reason=null;
            const firstPc=dst.records[ev.destinationSlot].field20;
            for(let j=0;j<60;j++){
              const old=packed(resumed),rr=rt.tick(resumed,ev.destinationSlot);
              assert.deepEqual(packed(resumed),old);atomicChecks++;
              if(rr.kind==='blocked'){reason=rr.reason;break;}
              resumed=rr.state;calls++;
              if(rr.opcode!==undefined){dispatches++;reloadChecks++;}
              if(rr.kind==='stopped'||rr.kind==='inactive'||dispatches>=3)break;
            }
            crossScene.push({from:id,to:targetId,sourceSlot:slot,destinationSlot:ev.destinationSlot,
              program:dst.records[ev.destinationSlot].field12,initialPc:firstPc,dispatches,calls,reason});
          }
        }
      }
    }
    if(moves&&q.events.some(ev=>ev.kind==='move')&&!q.events.some(ev=>ev.kind==='edit'&&ev.slots.includes(slot)&&ev.field===65535))
      assert.equal(after.prefixValues[slot],last);
    state=q.state;
    if(q.kind==='stopped'||q.kind==='inactive')break;
  }
  if(blocker)add(errors,blocker.reason);
  rows.push({scene:id,header:e.headerOffset,slot,entity:r.field00,program:r.field12,steps,moves,opsRun,eventCounts:counts,blocker,
    final:state&&{pos:state.world.entry(id).entities.prefixValues[slot],pc:state.world.entry(id).entities.records[slot].field20}});
 }
}
// Real slot-ordered simultaneous update of eight original walking ducks.
// No entity-specific branches in the runtime; choose records by their
// original program layout (only 0/3/7) and nonzero footprint.
const road=catalog.entry(306),duckSlots=road.entities.records.flatMap((r,i)=>{
 if(i<5||!r.field00||!r.field12||r.field08!==0||!r.field06)return [];
 const ops=vm.archive(r.field12).scan(r.field12).instructions.map(i=>i.opcode);
 return ops.includes(3)&&ops.every(o=>[0,3,7].includes(o))?[i]:[];
});
assert.equal(duckSlots.length,8);
let ss=rt.create(new SceneWorld(catalog),306,globals),sweeps=0,groupMoves=0;
for(let i=0;i<120;i++){
 const q=rt.sweep(ss,duckSlots);assert.equal(q.kind,'advanced',JSON.stringify(q.blocker?.reason));
 for(const r of q.results)groupMoves+=r.events.filter(ev=>ev.kind==='move').length;
 ss=q.state;sweeps++;
 const ids=ss.actors.flatMap(a=>a.pathSlot===undefined?[]:[a.pathSlot]);
 assert.equal(new Set(ids).size,ids.length);assert(ids.every(i=>i>=0&&i<40));
}
assert(groupMoves>500);assert(moveChecks>4000);
assert(crossScene.some(r=>r.dispatches>0));assert(reloadChecks>0);
assert([2,3,7,10,11,12,13].every(o=>executed[o]>0));
// Same comparison set, then one shared RNG stream across all original
// random-path records in the field. The 5052 seed is a test fixture.
const fieldEntry=catalog.entry(300),randomSlots=fieldEntry.entities.records.flatMap((r,i)=>{
 if(i<5||!r.field00||!r.field12||[3,8,9,13,14].includes(r.field08))return [];
 return vm.archive(r.field12).scan(r.field12).instructions.some(ins=>ins.opcode===16)?[i]:[];
});
assert.equal(randomSlots.length,12);
let fieldState=rt.create(new SceneWorld(catalog),300,globals,undefined,{randomCursor:5052});
const fieldRng=new OriginalRandom(randomStream,5052),fieldRandom=[],fieldMoves={};
for(let i=0;i<120;i++){
 const q=rt.sweep(fieldState,randomSlots);assert.equal(q.kind,'advanced',q.blocker?.reason);
 for(const r of q.results)for(const ev of r.events){
   if(ev.kind==='random'){assert.deepEqual(ev.draw,fieldRng.draw(ev.draw.divisor));fieldRandom.push({sweep:i,slot:ev.slot,...ev.draw});}
   if(ev.kind==='move')add(fieldMoves,ev.slot);
 }
 assert.equal(q.state.randomCursor,fieldRng.cursor);fieldState=q.state;
}
assert.equal(Object.keys(fieldMoves).length,12);
assert(fieldRandom.length>=24);
const fieldGroup={scene:300,slots:randomSlots,sweeps:120,moves:Object.values(fieldMoves).reduce((a,b)=>a+b,0),
 draws:fieldRandom,seed:5052,finalCursor:fieldRng.cursor};

// Program1 has no static MAPA binding in this build.
// Bind its unchanged original bytes to a TEST COPY of a real record,
// at a clear corridor selected from the actual grid. No game edits.
const g=loadGrid(road),at=(x,y)=>g.dataOffset+4*(y*g.width+x);let corridor;
for(let y=1;y<g.height-1&&!corridor;y++)for(let x=55;x<g.width-15;x++)
 if(Array.from({length:14},(_,j)=>g.cells[y*g.width+x+j]).every(v=>!(v&0x80000000))){corridor={x,y};break;}
assert(corridor);
const {x,y}=corridor,leader={offset:at(x,y),width:3,height:1},actorSlot=duckSlots[0],origin=at(x+9,y),goal=at(x+3,y);
const relative=[];
for(const viewportX of [8*x,0]){
 const w=new SceneWorld(catalog),sec=w.editHeader(road.headerOffset);
 sec.records[actorSlot].field12=1;sec.prefixValues[actorSlot]=origin;
 const state=rt.create(w,306,globals,leader,{viewportX,randomCursor:5052});
 const before=packed(state),q=rt.tick(state,actorSlot);assert.deepEqual(packed(state),before);
 assert.equal(q.kind,'advanced');assert.equal(q.opcode,19);
 assert.equal(q.state.actors[actorSlot].target,undefined);
 assert.equal(q.state.actors[actorSlot].path.target,goal);
 const z=rt.tick(q.state,actorSlot),onScreen=viewportX!==0;
 assert.equal(z.opcode,28);assert.equal(z.kind,onScreen?'waiting':'advanced');
 const dst=z.state.world.entry(306).entities;
 assert.equal(dst.prefixValues[actorSlot],onScreen?origin-4:goal);
 assert.equal(dst.records[actorSlot].field20,onScreen?6:8);
 assert.equal(z.events.filter(ev=>ev.kind==='move').length,onScreen?1:6);
 if(!onScreen){const loop=rt.tick(z.state,actorSlot);assert.equal(loop.opcode,0);assert.equal(loop.state.world.entry(306).entities.records[actorSlot].field20,0);}
 relative.push({scene:306,program:1,testBinding:true,slot:actorSlot,viewportX,origin,target:goal,moves:z.events.filter(ev=>ev.kind==='move').length,pc:dst.records[actorSlot].field20});
}

// Program9 is present in hidden original entity templates. Explicitly
// activate ONLY in isolated test worlds, to exercise the original GF
// variant and face-leader instructions up to the unimplemented contact.
const variants=[],seen=new Set();
for(const id of catalog.ids){
 const e=catalog.entry(id);if(seen.has(e.headerOffset))continue;seen.add(e.headerOffset);
 for(let slot=5;slot<e.entities.records.length;slot++){
   const original=e.entities.records[slot];if(original.field12!==9||original.field08!==3)continue;
   const w=new SceneWorld(catalog);w.editHeader(e.headerOffset).records[slot].field08=0;
   let s=rt.create(w,id,globals,{offset:e.spawnOffset,width:3,height:1},{viewportX:0,randomCursor:5052});
   const prepared=rt.prepare(s,slot);assert.equal(prepared.kind,'prepared');s=prepared.state;
   const trace=[];let blocker;
   for(let i=0;i<30;i++){
     const before=packed(s),q=rt.tick(s,slot);assert.deepEqual(packed(s),before);
     if(q.kind==='blocked'){assert.equal(q.state,s);assert.equal(q.opcode,31);blocker=q.reason;break;}
     if(q.opcode!==undefined){
       trace.push(q.opcode);
       assert.equal(q.state.actors[slot].variant,2);
       if(q.opcode===30){
         const sx=offsetToTile(loadGrid(e),s.world.entry(id).entities.prefixValues[slot]).x,px=offsetToTile(loadGrid(e),e.spawnOffset).x;
         assert.equal(q.state.world.entry(id).entities.records[slot].field10,sx>px?4:6);
         assert(q.events.some(ev=>ev.kind==='frame'));
       }
     }
     s=q.state;
   }
   assert.deepEqual(trace,[29,30]);assert(blocker);
   variants.push({scene:id,slot,entity:original.field00,program:9,testActivation:true,trace,blocker});
 }
}
assert.equal(variants.length,6);
const comparison=JSON.parse(fs.readFileSync(new URL('../docs/validation/mapw-world-76.json',import.meta.url),'utf8'));
assert.deepEqual(rows.map(r=>[r.scene,r.slot,r.program]),comparison.rows.map(r=>[r.scene,r.slot,r.program]));
const resolved=rows.filter((r,i)=>comparison.rows[i].blocker&&!r.blocker&&r.moves>0);
assert.equal(resolved.length,25);assert(rows.every(r=>!r.blocker));
const report={scope:'Original resource bounded NPC comparison, same 257 records as Batch76, 120 actor ticks at 10:00, RNG cursor 5052 per probe, no leader; no DOS differential',
 headers:headers.size,actors:rows.length,programs:new Set(rows.map(r=>r.program)).size,
 movedActors:rows.filter(r=>r.moves>0).length,movedHeaders:new Set(rows.filter(r=>r.moves>0).map(r=>r.header)).size,
 withoutBlocker:rows.filter(r=>!r.blocker).length,blocked:rows.filter(r=>r.blocker).length,
 ticks:rows.reduce((n,r)=>n+r.steps,0),executed,eventCounts,atomicChecks,moveChecks,transitionChecks,reloadChecks,
 crossScene,group:{scene:306,slots:duckSlots,sweeps,moves:groupMoves,final:duckSlots.map(slot=>({slot,position:ss.world.entry(306).entities.prefixValues[slot],pc:ss.world.entry(306).entities.records[slot].field20}))},
 comparison:{sameRecords:true,resolved:resolved.length,previousMoved:comparison.movedActors,previousBlocked:comparison.blocked},fieldGroup,relative,variants,errors,rows};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,rows:undefined,fieldGroup:{...fieldGroup,draws:fieldGroup.draws.length}},null,2));
