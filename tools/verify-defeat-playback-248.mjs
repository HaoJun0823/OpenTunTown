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


import {replayOriginalBattleRetreat} from '../.lsk-check/src/core/battle/RetreatPathRuntime.js';
import {advanceDefeatFade,fadeTravelRgba} from '../.lsk-check/src/core/graphics/OriginalTravelPlayback.js';
const exe=files.get('TUNTOWN.EXE'),code=(a,n)=>Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+n)).toString('hex');
for(const [a,hex] of [[0x20a0a,'e81c320100'],[0x33c51,'b800000400e82ae2ffff51'],[0x33ccf,'e8edbeffffe855000000'],[0x33d6f,'e89b93feff'],[0x33d81,'b800000200e8fae0ffff'],[0x33da1,'e81bbeffff813ded7500005802000077'],[0x33dee,'898339bc0000'],[0x33cf4,'b905000000f3abe8c1beffff'],[0x1ff63,'e845db0000'],[0x2daad,'e858ffffffe8abd4ffffe8c74cfeff'],[0x2da5a,'a000760000'],[0x2da88,'2883ae690000']])assert.equal(code(a,hex.length/2),hex);
const timing=res.mapTravelTiming;assert.equal(timing.fadeStep,5);
const game=res.restoreCheckpoint(fs.readFileSync(process.argv[3],'utf8'));
const witness=JSON.parse(fs.readFileSync(process.argv[4],'utf8')),p=witness.defeatPlayback.projection;
assert.equal(witness.summary.outcome,1);assert.equal(game.committedWorld.entryId,witness.finalScene);
const grid=res.loadMap(game.committedWorld.world.entry(witness.finalScene)).grid;
const initial=p.samples[0];
const geometry=initial.actors.map(a=>({sourceSlot:a.sourceSlot,entityId:a.entityId,entityType:2,flags:4,positionOffset:a.position,direction:a.direction}));
const samples=[],q=replayOriginalBattleRetreat(grid,geometry,p.plan.anchor,s=>samples.push(s));
assert.deepEqual(q,p.plan);assert.deepEqual(samples,p.samples);
assert.deepEqual(q,replayOriginalBattleRetreat(grid,geometry,p.plan.anchor));
const pixels=Uint8ClampedArray.from({length:256000},(_,i)=>i%4===3?255:Math.round((i%64)*255/63));
const fades=[];let amount=0;
while(amount<63){
 amount=advanceDefeatFade(amount,timing);const out=fadeTravelRgba(pixels,amount);
 for(let i=0;i<out.length;i+=4){
  for(let j=0;j<3;j++)assert.equal(out[i+j],Math.round(Math.max(0,Math.round(pixels[i+j]*63/255)-amount)*255/63));
  assert.equal(out[i+3],255);
 }
 fades.push({amount,sha256:createHash('sha256').update(out).digest('hex')});
}
assert.equal(fades.length,13);
const report={scope:'Local native code bytes; deterministic path reprojection on the actual scene grid from the observed browser defeat geometry; synthetic six-bit channel fade vectors. Does not install a battle result, or establish DOS hardware/GF parity.',scene:witness.finalScene,plan:q,sampleCount:samples.length,fades,nativeFadeStep:timing.fadeStep};
fs.writeFileSync(process.argv[5],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
