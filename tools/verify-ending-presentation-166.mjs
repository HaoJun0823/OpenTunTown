import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);


const scene=Number(process.argv[4]??734),entry=Number(process.argv[5]??50989);
const game=res.diagnosticRoom(scene,true),{world,script}=res.seedRoom(scene);
game.state={...world,activeChapter:15,pendingScript:{scene,slot:0,reference:entry,cause:'system'}};
game.script=script;game.openScript();
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {createHash} from 'node:crypto';
import {projectMoviePortrait} from '../.lsk-check/src/core/graphics/ScreenText.js';
const events={},ranges=[],pictures=[],waits={},audio={},last=[],portraits=[],budget=12000;
let frames=0,previous,ack=0,terminalTrace=[];const pictureKeys=new Set();
try{
 while(game.phase==='script'&&ack<budget){
   const e=game.event;assert(e);events[e.kind]=(events[e.kind]??0)+1;ack++;
   if(e.kind==='movie'){
     const k=e.archive+'/'+e.start+'/'+e.count;
     if(e.nextFrame===e.start){ranges.push({id:e.archive,start:e.start,count:e.count});console.log('movie',JSON.stringify(ranges.at(-1)));}
     frames++;
   }else if(e.kind==='dialogue'&&e.instruction.opcode===0x4f&&e.instruction.portraitWords.length){
     const frame=game.movieFrame,pose=projectMoviePortrait(e.instruction);assert(frame);
     const original=frame.indices.slice();
     const plain=renderOriginalGameFrame(res,game.displayWorld,frame,game.screenText);
     const drawn=renderOriginalGameFrame(res,game.displayWorld,frame,game.screenText,true,undefined,e.instruction);
     assert.deepEqual(frame.indices,original);
     let changed=0;for(let j=0;j<64000;j++)if(plain.rgba.slice(4*j,4*j+3).some((v,k)=>v!==drawn.rgba[4*j+k]))changed++;
     assert(changed>0,'Movie portrait must visibly paint original resource');
     portraits.push({offset:e.instruction.offset,pose,changed});console.log('portrait',JSON.stringify(portraits.at(-1)));
   }else if(e.kind==='wait'){
     waits[e.ticks]=(waits[e.ticks]??0)+1;
   }else if(e.kind==='battle')throw Error('Ending presentation unexpectedly requested battle');
   else if(e.kind==='choice')throw Error('Ending presentation unexpectedly requested choice');
   if(e.kind==='wait'&&game.trace.at(-1)?.opcode===0x41&&game.movieFrame){
     const last=game.trace.slice(-8).findLast(x=>x.opcode===0x72);
     if(last&&!pictureKeys.has(last.offset)){
       const frame=game.movieFrame;
       pictures.push({offset:last.offset,indices:frame.indices.length,hash:createHash('sha256').update(frame.indices).digest('hex')});
       pictureKeys.add(last.offset);
     }
   }
   const owner=game.chna;game.advance();
   if(game.phase==='field'&&owner)terminalTrace=owner.trace.slice(-10);
   for(const q of game.drainAudio())audio[q.kind]=(audio[q.kind]??0)+1;
   if(game.event?.kind==='dialogue'&&game.event!==previous)previous=game.event;

   if(ack%500===0)console.log('progress',JSON.stringify({ack,frames,phase:game.phase,trace:game.trace.at(-1)}));
 }
}catch(err){last.push(String(err));}
const result={scene,chapter:15,entry,scope:'Explicit original presentation suffix on diagnostic room geometry, not final-boss or natural campaign verification.',
 phase:game.phase,reason:game.reason??last.join('; '),ack,frames,events,ranges,waits,audio,portraits,pictures,terminalTrace,
 trace:game.trace.slice(-25),completed:game.completedScripts,final:game.phase==='field'?{flags:game.committedScript.flags,money:game.committedScript.money,checkpoint:game.checkpointAvailable}:undefined};
fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');
console.log('result',JSON.stringify({...result,ranges:undefined,trace:result.trace.slice(-5)}));
if(entry===50989){
 assert.equal(result.phase,'field',result.reason);
 assert.equal(result.frames,3535);
 assert.equal(result.pictures.length,12);
 assert.equal(result.portraits.length,1);
 assert.equal(result.terminalTrace.at(-1)?.opcode,0x6e);
 assert(result.final.checkpoint);
}
