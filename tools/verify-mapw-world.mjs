import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {SceneCatalog,offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {MapwArchive} from '../.lsk-check/src/core/scene/MapwArchive.js';
import {MapwVM} from '../.lsk-check/src/core/scene/MapwVM.js';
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
const rt=new MapwWorldRuntime(vm,{loadGrid,animations,validateFrame});
const globals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};

const headers=new Set(),rows=[],errors={},crossScene=[],executed={},eventCounts={};
const add=(obj,k,n=1)=>obj[k]=(obj[k]??0)+n;
const packed=s=>({entryId:s.entryId,globals:s.globals,actors:s.actors,edits:s.world.exportEdits(),music:s.world.exportHuntMusic()});
const field=(state,header)=>state.world.entry(catalog.entryForHeader(header).id).entities;
let atomicChecks=0,transitionChecks=0,moveChecks=0,reloadChecks=0;
for(const id of catalog.ids){
 const e=catalog.entry(id);if(headers.has(e.headerOffset))continue;headers.add(e.headerOffset);
 for(let slot=5;slot<e.entities.records.length;slot++){
  const r=e.entities.records[slot];if(!r.field00||!r.field12||[3,8,9,13,14].includes(r.field08))continue;
  const ops=[...new Set(vm.archive(r.field12).scan(r.field12).instructions.map(i=>i.opcode))];
  if(!ops.some(o=>[2,3,7,10,11,12,13,27].includes(o)))continue;
  let state,steps=0,moves=0,opsRun={},counts={},blocker=null;
  try{state=rt.create(new SceneWorld(catalog),id,globals);}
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
            let resumed=rt.create(q.state.world,targetId,q.state.globals),calls=0,dispatches=0,reason=null;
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
const report={scope:'Original resource bounded isolated NPC execution, 120 actor ticks at 10:00, no player contact; no DOS differential or full game integration',
 headers:headers.size,actors:rows.length,programs:new Set(rows.map(r=>r.program)).size,
 movedActors:rows.filter(r=>r.moves>0).length,movedHeaders:new Set(rows.filter(r=>r.moves>0).map(r=>r.header)).size,
 withoutBlocker:rows.filter(r=>!r.blocker).length,blocked:rows.filter(r=>r.blocker).length,
 ticks:rows.reduce((n,r)=>n+r.steps,0),executed,eventCounts,atomicChecks,moveChecks,transitionChecks,reloadChecks,
 crossScene,group:{scene:306,slots:duckSlots,sweeps,moves:groupMoves,final:duckSlots.map(slot=>({slot,position:ss.world.entry(306).entities.prefixValues[slot],pc:ss.world.entry(306).entities.records[slot].field20}))},
 errors,rows};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,rows:undefined},null,2));
