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


import {createResultPlayback,advanceResultPlayback,skipResultPlayback,creativeResultGlyphs} from '../.lsk-check/src/core/graphics/OriginalResultPlayback.js';
import {originalCreativeRewardCue} from '../.lsk-check/src/core/scene/OriginalAudio.js';
import {readOriginalLeData} from '../.lsk-check/src/core/resource/OriginalLeData.js';
const exe=files.get('TUNTOWN.EXE');
const code=(a,n)=>Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+n)).toString('hex');
for(const [a,hex] of [[0x34077,'b102'],[0x34095,'a109900000c1e80266a314900000'],[0x340be,'ff051aca0100'],[0x340c9,'b832000000'],[0x34117,'b103'],[0x34458,'b104'],[0x124a8,'c705cb5b000047010000'],[0x124d3,'c705cb5b000048010000']])assert.equal(code(a,hex.length/2),hex);
const cueBytes=readOriginalLeData(exe,0x59012,4);
assert.deepEqual([...cueBytes],[247,0,1,0]);
const position=res.creativeRewardPosition;assert.deepEqual(position,{x:274,y:0});
const sample=res.waves.automaticRequestInfo(247);assert.equal(sample.kind,'pcm');
const cases=[];
for(const award of [0,1,3,4,10,127,9999]){
 const initial=createResultPlayback(557,award,3);
 let s=initial,events=[],points=[],phases=[s.phase],calls=0;
 for(;s.phase!=='done';){
   const q=advanceResultPlayback(s);calls++;
   if(s.counted!==q.state.counted){
     assert.equal(q.state.counted,s.counted+1);
     const value=q.state.base+q.state.counted,glyphs=creativeResultGlyphs(q.state,position);
     assert.equal(glyphs[0].frameIndex,value%2?328:327);
     assert.deepEqual(glyphs.slice(1).map(g=>g.frameIndex-306),[...String(value)].map(Number));
     for(const g of glyphs){const f=res.menuSprites.frame(g.frameIndex);assert(g.x>=0&&g.y>=0&&g.y+f.height<=200);
       if([327,328].includes(g.frameIndex))assert.equal(g.x+f.width,322);
       else assert(g.x+f.width<=320);}
     points.push(value);
   }
   if(s.phase!==q.state.phase)phases.push(q.state.phase);
   events.push(...q.events);s=q.state;
   assert(calls<11000);
 }
 assert.equal(calls,34+award+50+2*67);
 assert.deepEqual(points,Array.from({length:award},(_,i)=>558+i));
 assert.deepEqual(events,award?['creative-start','creative-stop']:[]);
 assert.equal(s.counted,award);
 assert.deepEqual(skipResultPlayback(s).events,[]);
 assert.deepEqual(initial,createResultPlayback(557,award,3));
 const sound=award?originalCreativeRewardCue(exe,award):undefined;
 if(sound)assert.deepEqual(sound,{kind:'sample-play',id:247,loops:Math.floor(award/4)});
 let skip=initial;for(let i=0;i<34;i++)skip=advanceResultPlayback(skip).state;
 const stopped=skipResultPlayback(skip);
 assert.deepEqual(stopped.events,award?['creative-stop']:[]);
 assert.equal(stopped.state.counted,award);
 assert.deepEqual(skipResultPlayback(stopped.state).events,[]);
 cases.push({award,steps:calls,phases,events,sound,pointCount:points.length,first:points[0],last:points.at(-1),skipEvents:stopped.events});
}
assert.throws(()=>originalCreativeRewardCue(exe,0));
const report={scope:'Real original LE operands, PCM resource and MENU glyph extents, deterministic synthetic preview states. Host steps approximate native RTC/timer cadence; not actual new battles.',position,sample,hudNativeRightClip:2,cases};
fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
