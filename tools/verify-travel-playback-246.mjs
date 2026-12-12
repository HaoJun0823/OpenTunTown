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


import {readOriginalTravelTiming,createTravelPlayback,advanceTravelPlayback,fadeTravelRgba} from '../.lsk-check/src/core/graphics/OriginalTravelPlayback.js';
import {createHash} from 'node:crypto';
const exe=files.get('TUNTOWN.EXE'),code=(a,n)=>Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+n)).toString('hex');
for(const [a,hex] of [[0x29760,'be3d4d0000e8af72ffff'],[0x2976a,'e89b420000'],[0x2976f,'b8bc020000e8f1430000'],[0x2da5a,'a000760000'],[0x2da88,'2883ae690000'],[0x2db97,'a1f5750000'],[0x2c602,'ff05e9750000']])assert.equal(code(a,hex.length/2),hex);
const timing=readOriginalTravelTiming(exe);assert.deepEqual(timing,{fadeStep:5,fadeWaitTicks:10,blackWaitTicks:700});
const cue=res.mapTravelCue;assert.deepEqual(cue,{kind:'sample-play',id:510,loops:1});
assert.equal(res.waves.automaticRequestInfo(cue.id).kind,'pcm');
const text=fs.readFileSync(process.argv[3],'utf8'),hash=v=>createHash('sha256').update(v).digest('hex');
const rows=[];
for(const region of [0,23,25,40]){
 const a=res.restoreCheckpoint(text,true),b=res.restoreCheckpoint(text,true);
 a.drainAudio();b.drainAudio();
 a.openFieldItems('development');b.openFieldItems('development');
 const before=b.committedWorld,original=b.fieldMapTravelOffer(region);
 assert.equal(a.fieldMapTravelOffer(region).raw,original.raw);
 const q=a.travelFieldMap(region),r=b.travelFieldMap(region,false);
 assert.deepEqual(q,r);assert.equal(b.exportCheckpoint(),a.exportCheckpoint());
 const full=a.drainAudio(),rest=b.drainAudio();
 assert.deepEqual(full[0],cue);assert.deepEqual(full.slice(1),rest);
 assert.equal(before.entryId,519);assert.equal(a.frameCount,b.frameCount);
 rows.push({region,scene:q.entryId,sha256:hash(b.exportCheckpoint()),defaultAudio:full,afterEarlySample:rest,checkpointExact:true});
}
const input=new Uint8ClampedArray(256000);
for(let i=0;i<input.length;i+=4){for(let j=0;j<3;j++)input[i+j]=Math.round((((i>>2)+j)%64)*255/63);input[i+3]=255;}
let s=createTravelPlayback(),frames=[];
while(s.phase!=='done'){
 const q=advanceTravelPlayback(s,timing);
 const rgba=fadeTravelRgba(input,q.subtracted);
 if(q.phase!=='fade')for(let i=0;i<rgba.length;i+=4)assert.equal(rgba[i]|rgba[i+1]|rgba[i+2],0);
 frames.push({...q,rgbaSha256:hash(rgba)});s=q;
}
assert.equal(s.frames,37);assert.equal(frames.filter(f=>f.phase==='black').length,24);
const report={scope:'Actual local LE instructions, original initialized fade registers, original PCM510 and four real travel commits. Pure expanded-DAC framebuffer oracle and host frame schedule, not DOS differential.',timing,cue,rows,frames};
fs.writeFileSync(process.argv[4],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({timing,rows,frames:frames.length}));
