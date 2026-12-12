import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);


import {replayOriginalEvacuationReturn} from '../.lsk-check/src/core/battle/BattleEntryGeometry.js';
const exe=files.get('TUNTOWN.EXE'),code=(a,n)=>Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+n)).toString('hex');
const contracts=[
 [0x34117,'b103e8e082ffffe8ac97ffffe8ac000000','Wait and growth ordering'],
 [0x34183,'e82bbbffffe8fa030000','Actor return before actual restore'],
 [0x341c5,'b91400000051e8f1b9ffff59e2f7c3','Twenty original draw/update callbacks'],
 [0x2fcc2,'c705ed75000000000000e830000000','Reset return timer and path pool'],
 [0x2fcf1,'e81540000083c604e2eae844010000','Allocate return path and enter return loop'],
 [0x2fe7d,'e88dd2feff83bb79f4000000','Path step and release check'],
 [0x2fe8f,'c78339ee000000000000e8b8c8feff','Released actor GF draw'],
 [0x2fea4,'e818fdffff813ded750000b0040000770e','Native callback and hardware timeout'],
 [0x2fee0,'e81ecefeff5e8b83b9fa0000898339bc0000','Original final target write'],
 [0x2fbc1,'e861000000e87b000000c3','Compound update and draw, not twenty static copies'],
 [0x2fc27,'e8e11efeffe89bffffffe84e22feffe85e4e0000e889520000e86f540000','Native callbacks include live actor update']
];
for(const [a,hex] of contracts)assert.equal(code(a,hex.length/2),hex);
const witnesses=[];
for(const f of process.argv.slice(3,5)){
 const report=JSON.parse(fs.readFileSync(f,'utf8')),game=res.restoreCheckpoint(fs.readFileSync(f+'.continued.checkpoint','utf8'));
 for(const witness of report.restoreWitnesses){
   const r=witness.restore,ret=r.events.find(e=>e.kind==='battle-map-return');
   assert(ret);const g=ret.geometry;
   const grid=res.loadMap(game.committedWorld.world.entry(r.scene)).grid;
   const observed=r.returnSamples,first=observed[0];
   // Read-only reconstruction from actual captured initial path
   // anchors and saved destinations, not a fabricated combat result.
   const entry={evacuated:first.actors.map(a=>({slot:a.slot,id:a.id,position:a.position,from:a.target,direction:a.direction}))};
   const samples=[],plain=replayOriginalEvacuationReturn(grid,entry);
   const result=replayOriginalEvacuationReturn(grid,entry,s=>samples.push(s));
   assert.deepEqual(result,g);assert.deepEqual(result,plain);assert.deepEqual(samples,observed);
   witnesses.push({scene:r.scene,encounter:r.encounter,geometry:result,sampleCount:samples.length,exact:true});
 }
}
const out={scope:'Static local original EXE bytes and actual natural return path observations replayed on original grids. Not native GF animation, twenty live callbacks, or a DOS execution comparison.',nativePostRestoreCallbacks:20,implementedNativePostRestoreCallbacks:0,contracts:contracts.map(([a,_,meaning])=>({address:'0x'+a.toString(16),meaning})),witnesses};
fs.writeFileSync(process.argv[5],JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out));
