import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);

import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {markInitialOccupancy} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {probeOriginalField} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers,firstRegionCell,containsTile} from '../.lsk-check/src/core/scene/SceneTriggers.js';


import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
const rt=res.runtime,out=process.argv[3],paths=process.argv.slice(4);
const optimize=rt.frameSweep.bind(rt);
const reference=(state,slots)=>{
 const q=rt.sweep(state,slots);
 return q.kind==='blocked'?{kind:q.kind,state,events:[],blocker:q.blocker}:
   {kind:q.kind,state:q.state,events:q.results.flatMap(r=>r.events)};
};
const plain=s=>{const {world,...rest}=s;return {...rest,world:{edits:world.exportEdits(),music:world.exportHuntMusic()}};};
const result=q=>({...q,state:plain(q.state)});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const cases=[];
function compare(label,seed,mode,limit){
 let a=seed,b=seed,oldMs=0,newMs=0,n=0,events=0,packed=0,kind='',blocker='';
 const originalHash=hash(plain(seed));
 for(;n<limit;n++){
   const call=(s)=>mode==='field'?rt.fieldFrame(s):rt.chnaFrame(s,true);
   rt.frameSweep=reference;
   let t=performance.now(),old=call(a);oldMs+=performance.now()-t;
   rt.frameSweep=optimize;
   t=performance.now();let next=call(b);newMs+=performance.now()-t;
   assert.deepEqual(result(next),result(old),label+' frame '+n);
   a=old.state;b=next.state;kind=next.kind;events+=next.events.length;
   packed+=next.events.filter(e=>e.kind==='packed-sweep').length;
   if(kind!=='advanced'){blocker=next.reason??'';n++;break;}
 }
 assert.equal(hash(plain(seed)),originalHash);
 const row={label,mode,frames:n,kind,blocker,events,packed,referenceMs:Math.round(oldMs),optimizedMs:Math.round(newMs),same:true,digest:hash(plain(b))};
 cases.push(row);console.log(JSON.stringify(row));
}
for(const scene of [200,202,222,300,306,307,329,340,353,291,893]){
 const seed=res.seedRoom(scene).world;
 compare('room-'+scene,seed,'field',26);
 // Exercise native CHNA frame path, not a script execution claim.
 const scripted={...seed,pendingScript:{scene,slot:0,reference:0,cause:'system'}};
 compare('room-'+scene,scripted,'chna',26);
}
for(const f of paths){
 const game=res.restoreCheckpoint(fs.readFileSync(f,'utf8'));
 const seed=game.committedWorld;
 compare(path.basename(f),seed,'field',26);
 compare(path.basename(f),{...seed,pendingScript:{scene:seed.entryId,slot:0,reference:0,cause:'system'}},'chna',26);
}
rt.frameSweep=optimize;
const totals=cases.reduce((s,c)=>({frames:s.frames+c.frames,referenceMs:s.referenceMs+c.referenceMs,optimizedMs:s.optimizedMs+c.optimizedMs,events:s.events+c.events,packed:s.packed+c.packed}),{frames:0,referenceMs:0,optimizedMs:0,events:0,packed:0});
fs.writeFileSync(out,JSON.stringify({scope:'Exact ordered public-sweep reference vs private single-draft field and CHNA frame owners; original resources, independent rooms and actual replay checkpoints. Not DOS differential.',cases,totals},null,2)+'\n');
console.log(JSON.stringify(totals));
