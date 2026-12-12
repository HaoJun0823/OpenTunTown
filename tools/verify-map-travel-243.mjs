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


import {readOriginalLeData} from '../.lsk-check/src/core/resource/OriginalLeData.js';
import {readDialogue} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const [earlyPath,prePath,unlockPath,latePath,out]=process.argv.slice(3,8);
const exe=files.get('TUNTOWN.EXE'),code=(a,n)=>Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+n)).toString('hex');
for(const [a,hex] of [[0x296f7,'f7058dd3010000000040'],[0x29734,'803d0664000001'],[0x2977b,'8bbb68520000'],[0x29781,'e8f4bbfeff'],[0x2ad62,'8883e2630000'],[0x1537a,'81e7ffff0000d1e7']])assert.equal(code(a,hex.length/2),hex);
const prompt=readDialogue(readOriginalLeData(exe,0x52f01,24),0,24,'direct').text;assert.equal(prompt,'按下Ｊ鍵傳送');
const d=readOriginalLeData(exe,0x55268,41*4),v=new DataView(d.buffer,d.byteOffset,d.byteLength);
const raws=Array.from({length:41},(_,i)=>v.getUint32(i*4,true)&65535);
assert.deepEqual(res.pdaMap.destinations,raws);assert.equal(new Set(raws).size,33);
const sample=res.mapTravelCue;assert.deepEqual(sample,{kind:'sample-play',id:510,loops:1});
assert.equal(res.waves.automaticRequestInfo(sample.id).kind,'pcm');
const locked=[];
for(const filename of [earlyPath,prePath]){
 const text=fs.readFileSync(filename,'utf8'),s=res.restoreCheckpoint(text,true);
 const before=s.exportCheckpoint();assert.equal(before,text.trimEnd());
 assert.equal(s.fieldMapTravelUnlocked,false);
 s.drainAudio();s.openFieldItems('development');
 assert.equal(s.fieldMapTravelOffer(0),undefined);
 assert.throws(()=>s.travelFieldMap(0));
 assert.deepEqual(s.drainAudio(),[]);
 assert.equal(s.fieldItemMenuOpen,true);
 s.closeFieldItems();assert.equal(s.exportCheckpoint(),before);
 const w=s.committedWorld,q=res.runtime.pdaMapTravel(w,0);
 assert.equal(q.kind,'blocked');assert.equal(q.state,w);assert.deepEqual(q.events,[]);
 locked.push({inputSha256:hash(text),scene:w.entryId,flag1:false,unchanged:true});
}
const raw=fs.readFileSync(latePath,'utf8'),src=JSON.parse(raw).payload,unlocked=fs.readFileSync(unlockPath,'utf8');
const ready=res.restoreCheckpoint(unlocked);
assert(ready.fieldMapTravelUnlocked);
assert.equal(ready.exportCheckpoint(),unlocked.trimEnd());
const results=[],saved={};
const source=res.restoreCheckpoint(raw),before=source.committedWorld;
assert(source.fieldMapTravelUnlocked);
function withoutAudio(x){const a=structuredClone(x);delete a.audio;return a;}
function checkTravel(s,index,saveLabel){
 const start=s.exportCheckpoint(),initial=JSON.parse(start).payload,w=s.committedWorld,raw=raws[index],entry=w.world.entry(raw/2);
 const sourceEntry=w.world.entry(w.entryId),expectedMusic=[...entry.musicIds,...entry.musicParameters];
 assert(s.fieldMapTravelUnlocked);
 s.drainAudio();assert.equal(s.fieldMapTravelOffer(index),undefined);assert.throws(()=>s.travelFieldMap(index));
 s.openFieldItems('development');
 for(const x of [-1,41,raw,NaN,1.5]){
   if(x===index||Number.isInteger(x)&&x>=0&&x<41)continue;
   assert.equal(s.fieldMapTravelOffer(x),undefined);assert.throws(()=>s.travelFieldMap(x));
 }
 assert.deepEqual(s.drainAudio(),[]);
 const offer=s.fieldMapTravelOffer(index);
 assert.equal(offer.raw,raw);assert.equal(offer.entryId,entry.id);
 assert.equal(offer.name,res.battleResources.items.definition(res.pdaMap.regions[index].itemId).description);
 const actual=s.travelFieldMap(index);assert.deepEqual(actual,offer);
 assert.equal(s.phase,'field');assert.equal(s.fieldItemMenuOpen,false);assert(s.checkpointAvailable);
 const result=s.exportCheckpoint(),end=JSON.parse(result).payload,next=s.committedWorld;
 assert.equal(end.frames,initial.frames);assert.deepEqual(end.completed,initial.completed);
 assert.deepEqual(end.development,initial.development);assert.deepEqual(end.music,initial.music);
 assert.deepEqual(withoutAudio(end.script),withoutAudio(initial.script));
 assert.deepEqual(end.script.audio,{current:expectedMusic,saved:expectedMusic});
 assert.deepEqual(next.chnaAudio,end.script.audio);
 assert.deepEqual(next.chnaParty,w.chnaParty);
 assert.deepEqual(next.globals.worldTime,w.globals.worldTime);
 assert.deepEqual(next.globals.elapsedTime,w.globals.elapsedTime);
 for(const k of ['randomCursor','worldSubtick','elapsedSubtick','chnaControls','chnaSweepPhase','activeChapter','savedInteractionDirection','chnaInput','patches','lookupScratch','regionConversation'])
   assert.deepEqual(next[k],w[k],k);
 assert.equal(next.entryId,entry.id);assert.equal(next.globals.mapFlags,entry.flags);assert.equal(next.leader.offset,entry.spawnOffset);
 assert.equal(next.chnaLead.direction,entry.direction);assert.equal(next.chnaLead.animation,23);
 const ev=s.events.filter(x=>x.kind==='scene-load');
 assert.equal(ev.length,1);assert.equal(ev[0].raw,raw);assert.equal(ev[0].from,w.entryId);assert.equal(ev[0].to,entry.id);
 assert.equal(ev[0].sourceHeader,sourceEntry.headerOffset);assert.equal(ev[0].destinationHeader,entry.headerOffset);
 assert.equal(ev[0].sceneChapter,entry.headerByte14);
 const nextEntry=next.world.entry(entry.id);
 assert.deepEqual(nextEntry.entities.records.slice(0,w.chnaParty.count).map(r=>r.field00),w.chnaParty.followers.map(r=>r.id));
 // Packed source target and contact rows must survive a departure.
 if(sourceEntry.headerOffset!==entry.headerOffset){
  const packed=next.world.entry(w.entryId).entities;
  for(let j=0;j<4;j++){assert.equal(packed.records[j].field00,0);assert.equal(packed.records[j].field08,3);}
  for(let j=5;j<w.actors.length;j++){
   const a=w.actors[j];if(a.target)assert.equal(packed.prefixValues[j],a.target);
   if(a.contactWord!==undefined)assert.equal(packed.records[j].field18,a.contactWord&65535);
  }
 }
 const audio=s.drainAudio();assert.deepEqual(audio[0],sample);
 assert.deepEqual(audio.filter(x=>x.kind==='configure'),[{kind:'configure',words:expectedMusic}]);
 assert.equal(res.restoreCheckpoint(result).exportCheckpoint(),result);
 const frame=renderOriginalGameFrame(res,s.displayWorld,undefined,[],true,undefined,undefined,'subtle','enhanced');
 assert.equal(frame.mode,'map');assert.equal(frame.rgba.length,256000);
 const row={index,name:offer.name,from:w.entryId,raw,scene:entry.id,sceneName:entry.name,header:entry.headerOffset,spawn:entry.spawnOffset,direction:entry.direction,
  area:entry.parameter,chapter:entry.headerByte14,packedTargets:ev[0].packedTargets,releasedPaths:ev[0].releasedPaths,partyCount:w.chnaParty.count+1,
  audio,unchangedNumericState:true,checkpointSha256:hash(result),rgbaSha256:hash(frame.rgba),roundtrip:true};
 if(saveLabel){saved[saveLabel]=row;if(process.argv.includes('--export-local-checkpoint'))fs.writeFileSync(out+'.'+saveLabel+'.checkpoint',result);}
 return row;
}
for(let i=0;i<raws.length;i++){
 const s=res.restoreCheckpoint(raw,true),label=i===0?'ghost':i===25?'church':i===40?'square':undefined;
 results.push(checkTravel(s,i,label));
}
const first=checkTravel(res.restoreCheckpoint(unlocked,true),0,'first-unlock');
const chain=res.restoreCheckpoint(raw,true),leg1=checkTravel(chain,0),leg2=checkTravel(chain,25,'chain-church'),leg3=checkTravel(chain,40,'chain-square');
assert.equal(leg2.from,leg1.scene);assert.equal(leg3.from,leg2.scene);
const report={scope:'Original global flag1 gate and 41 original region selectors; 41 independent actual PDA travel commits from natural task161, first unlocked historical checkpoint, three consecutive trips. No forced flag or scene input. Original sample request and map pack/load semantics; native fade/wait and DOS comparison not included.',originalPrompt:prompt,permissionFlag:1,regions:41,uniqueDestinations:33,locked,unlockInputSha256:hash(unlocked),lateInputSha256:hash(raw),results,first,chain:[leg1,leg2,leg3],saved,allRoundtrip:true};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({regions:results.length,unique:33,locked,first,chain:report.chain,saved:Object.keys(saved)}));
