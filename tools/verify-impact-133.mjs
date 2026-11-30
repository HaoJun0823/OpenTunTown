import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {OriginalBattleActionRuntime} from '../.lsk-check/src/core/battle/OriginalBattleAction.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {WaveArchive} from '../.lsk-check/src/core/resource/WaveArchive.js';
const read=n=>new Uint8Array(fs.readFileSync(path.join(process.argv[2],n)));
const b=new BattleCatalog(read('ORC.EXE')),c=new AnimationCatalog(read('MAPZ.EXE'));
const wsk=new LskArchive(read('WSK/WSK.LSK')),waves=new WaveArchive(read('WAV/WAV.LSK'));
const sprites=new Map(),validated=new Set();
const validateFrame=f=>{
 const key=f.spriteId+':'+f.frameIndex;if(validated.has(key))return;
 if(!sprites.has(f.spriteId))sprites.set(f.spriteId,new SpriteArchive(wsk.decode(f.spriteId)));
 sprites.get(f.spriteId).frame(f.frameIndex);validated.add(key);
};
const grid={width:24,height:16,dataOffset:20,cells:new Uint32Array(384)},rt=new OriginalBattleActionRuntime(c,grid,validateFrame);
const selectors=new Map([[0x441,[]]]);
let zeroSelectors=0;
for(let id=0;id<b.actionCount;id++){
 const a=b.action(id);if(![1,11,15].includes(a.animation))continue;
 if(!a.field0e){zeroSelectors++;continue;}
 if(!selectors.has(a.field0e))selectors.set(a.field0e,[]);
 selectors.get(a.field0e).push(id);
}
const results=[],samples=new Set();
function checkSound(sound){assert(sound.id>0);assert(waves.sample(sound.id).info.dataBytes>0);samples.add(sound.id);}
for(const [animation,actionIds] of selectors)for(const direction of [0,2,4,6]){
 const target={slot:6,position:20+4*(4*24+8),direction,screenX:64,screenY:32};
 let q=rt.seedImpact(8,0,animation,target),a=q.impact,tint=q.tint;
 assert.equal(a.position,target.position);assert.equal(a.direction,direction);
 assert.equal(a.screenX,target.screenX);assert.equal(a.screenY,target.screenY);
 assert.equal(a.draws,1);assert.equal(a.updates,0);assert.equal(a.phaseWord>>>16,18);
 let frames=q.frames.length,sounds=q.sounds.length,gated=0,tintWrites=0,updates=0;
 q.sounds.forEach(checkSound);const events=[...q.events];
 for(;a&&updates<4096;updates++){
   const prior=structuredClone(a),remaining=(a.phaseWord>>>8)&255;
   q=rt.advanceImpact(a,tint);
   assert.deepEqual(a,prior);assert.equal(q.frames.length,remaining?0:1);
   if(remaining){gated++;assert(q.impact);assert.equal(q.impact.phaseWord,(prior.phaseWord-0x100)>>>0);assert.equal(q.impact.flags&0x40000000,0);}
   else{assert(q.events.some(e=>e.kind==='draw'));assert.equal(q.events.at(-1).draws,prior.draws+1);}
   if(!q.impact){assert.equal(q.events.at(-1).kind,'release');assert.equal(q.events.at(-1).phaseWord,0);assert(q.events.at(-1).flags&0x40000000);}
   if(JSON.stringify(tint)!==JSON.stringify(q.tint))tintWrites++;
   tint=q.tint;frames+=q.frames.length;sounds+=q.sounds.length;q.sounds.forEach(checkSound);events.push(...q.events);a=q.impact;
 }
 assert(!a);assert.equal(events.filter(e=>e.kind==='allocate').length,1);
 assert.equal(events.filter(e=>e.kind==='release').length,1);
 assert.equal(updates,frames-1+gated);
 results.push({animation,actionIds,direction,updates,frames,gated,sounds,tintWrites,events});
}
const totals={selectors:selectors.size,zeroSelectors,cases:results.length,released:results.length,
 frames:results.reduce((n,r)=>n+r.frames,0),updates:results.reduce((n,r)=>n+r.updates,0),
 gated:results.reduce((n,r)=>n+r.gated,0),sounds:results.reduce((n,r)=>n+r.sounds,0),uniqueValidatedFrames:validated.size,uniqueSamples:samples.size};
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'All actual ORC phase1/11/15 field0e selectors plus GF441 critical. Synthetic anchor only, original MAPZ/WSK/WAV data, no DOS pixel differential.',totals,results},null,2)+'\n');
console.log(JSON.stringify(totals));
