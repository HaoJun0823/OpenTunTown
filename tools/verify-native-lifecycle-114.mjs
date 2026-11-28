/**
 * Original lifecycle cluster, explicit diagnostic seeds.
 * Usage: npm run build:core && node tools/verify-native-lifecycle-114.mjs <CHS-or-TunTown> <local-report.json>
 * Test diagnostics only: no natural campaign or branch coverage claim.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const [root,output]=process.argv.slice(2);
if(!root||!output)throw Error('Usage: audit-formal-world.mjs <resource directory> <local-report.json>');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);}
const selected=selectOriginalInstall(walk(root).map(p=>({path:path.relative(root,p),value:p})),{allMovies:true});
const files=new Map(selected.files.filter(f=>!f.name.endsWith('.SAV')).map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));

import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {originalBusyPathSlots} from '../.lsk-check/src/core/scene/OriginalPathLeases.js';
const res=new OriginalGameResources(files),rt=res.runtime;
const op=(chapter,offset,opcode)=>{
 const i=inspectScript(res.chapters.get(chapter),offset,1)[0];assert.equal(i.opcode,opcode);return i.operands;
};
const advanced=q=>{assert.equal(q.kind,'advanced',q.reason);return q.state;};
const entry=s=>s.world.entry(s.entryId);
const busy=s=>[...originalBusyPathSlots(s.actors,s.detachedPathSlots)].sort((a,b)=>a-b);
const snapshot=s=>JSON.stringify({actors:s.actors,detached:s.detachedPathSlots,party:s.chnaParty,scratch:s.lookupScratch,edits:s.world.exportEdits()});
function prepareMoving(s,id){
 const e=entry(s),g=res.loadMap(e).grid,slot=e.entities.records.findIndex(r=>r.field00===id);
 assert(slot>=0);
 const p=offsetToTile(g,e.entities.prefixValues[slot]);
 // Use real geometry and ordinary opcode52 path search; target is a
 // diagnostic nearby cell, not a claim of natural story choreography.
 for(const [dx,dy] of [[3,0],[-3,0],[0,3],[0,-3],[1,0],[-1,0],[0,1],[0,-1]]){
   const x=p.x+dx,y=p.y+dy;if(x<1||y<1||x>=g.width||y>=g.height)continue;
   const target=g.dataOffset+4*(y*g.width+x),q=rt.chnaCommand(s,slot,0x52,[id,target&65535,target>>>16]);
   if(q.kind==='advanced'&&q.state.actors[slot].path?.steps.length&&q.state.actors[slot].path.index===0)
     return {state:q.state,slot,target};
 }
 throw Error('No valid diagnostic moving path: '+s.entryId+'/'+id);
}
const cases=[];
for(const [scene,chapter,offset,dismissChapter,dismissOffset] of [
 [552,7,54881,11,36659],[552,7,54887,11,53580],[552,7,54893,11,52314],[552,7,54899,11,53576],[200,5,28802,6,16137]
]){
 const start=res.seedRoom(scene).world, args=op(chapter,offset,0x43),id=args[0];
 assert.equal(op(dismissChapter,dismissOffset,0x54)[0],id);
 const m=prepareMoving(start,id),source=m.state.actors[m.slot],before=snapshot(m.state);
 const recruited=advanced(rt.chnaCommand(m.state,m.slot,0x43,args));
 assert.equal(snapshot(m.state),before);
 assert.equal(entry(recruited).entities.records[m.slot].field08,3);
 assert.deepEqual(recruited.actors[m.slot],source);
 assert.equal(recruited.actors[0].pathSlot,undefined);
 assert.equal(entry(recruited).entities.prefixValues[0],entry(m.state).entities.prefixValues[m.slot]);
 const f=prepareMoving(recruited,id);
 assert.equal(f.slot,0);
 assert.notEqual(f.state.actors[0].pathSlot,source.pathSlot);
 const follower=structuredClone(f.state.actors[0]),prior=snapshot(f.state);
 const q=rt.chnaDismiss(f.state,id,[]),dismissed=advanced(q.result);
 assert.equal(snapshot(f.state),prior);
 assert.equal(dismissed.chnaParty.count,0);
 assert.deepEqual(dismissed.actors[3],follower);
 assert.equal(entry(dismissed).entities.records[3].field08,3);
 assert.deepEqual(busy(dismissed),busy(f.state));
 cases.push({scene,id,recruit:{chapter,offset,sourceSlot:m.slot,sourceLease:source.pathSlot,sourceSteps:source.path.steps.length},dismiss:{chapter:dismissChapter,offset:dismissOffset,dormantSlot:3,lease:follower.pathSlot,steps:follower.path.steps.length},busy:busy(dismissed)});
}
assert.equal(cases.length,5);
const scratch=[];
for(const scene of [200,552,680]){
 const s=res.seedRoom(scene).world;
 assert.deepEqual(Object.values(s.lookupScratch),Array(7).fill(0));
 const ids=new Set(entry(s).entities.records.map(r=>r.field00));let missing=65534;while(ids.has(missing))missing--;
 assert.equal(rt.chnaPathReached(s,missing),true);
 const q=advanced(rt.chnaCommand(s,5,0x55,[missing,1]));
 assert.equal(q.actors.length,s.actors.length);assert.equal(q.lookupScratch.previousDirection,0);
 assert.equal(s.lookupScratch.direction,0);
 scratch.push({scene,arrival:true,direction:q.lookupScratch.direction,actorCount:q.actors.length});
}
const report={scope:'Actual CHS executable seed, original map/GF/ORC and 5 original recruit and dismiss operand pairs; explicitly generated diagnostic paths, not natural plot or DOS differential.',cases,scratch};
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
