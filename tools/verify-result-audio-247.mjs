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


import {originalVictoryRewardCue,originalGrowthMusicCue,originalMusicPlaylist} from '../.lsk-check/src/core/scene/OriginalAudio.js';
import {projectXmiNotes} from '../.lsk-check/src/core/resource/XmiArchive.js';
import {createResultPlayback,advanceResultPlayback,enteredGrowthPage,skipResultPlayback} from '../.lsk-check/src/core/graphics/OriginalResultPlayback.js';
const exe=files.get('TUNTOWN.EXE'),code=(a,n)=>Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+n)).toString('hex');
for(const [a,hex] of [[0x20a02,'e8fd330100'],[0x33e04,'be6e890000e8d6c3feff'],[0x34267,'be76890000e808bffeff'],[0x20183,'bfe9650000b905000000'],[0x2019a,'bffd650000b905000000'],[0x20a0a,'e81c320100'],[0x1ff63,'e845db0000']])assert.equal(code(a,hex.length/2),hex);
const victory=originalVictoryRewardCue(exe),growth=originalGrowthMusicCue(exe);
assert.deepEqual(victory,{kind:'sample-play',buffer:3,id:221,channel:3,loops:1});
assert.deepEqual(growth,{kind:'configure',words:[48,0,0,0,0,1,0,0,0,0]});
const wave=res.waves.sample(victory.id).info;
const sequence=res.music.sequence(growth.words[0]),notes=projectXmiNotes(sequence);
assert(notes.length>0);assert(sequence.duration>0);
assert.deepEqual(originalMusicPlaylist(growth.words),[{id:48,repeats:1}]);
const cases=[];
for(const pages of [1,2,3,64]){
 let state=createResultPlayback(557,10,pages),entries=[],events=[],steps=0;
 while(state.phase!=='done'){
   const next=advanceResultPlayback(state);
   if(enteredGrowthPage(state,next.state))entries.push(next.state.page);
   events.push(...next.events);state=next.state;steps++;
 }
 assert.deepEqual(entries,Array.from({length:pages-1},(_,i)=>i+1));
 assert.deepEqual(events,['creative-start','creative-stop']);
 assert.equal(state.counted,10);
 assert(!enteredGrowthPage(state,skipResultPlayback(state).state));
 cases.push({pages,entries,steps,events});
}
const report={scope:'Original executable callsites, four-word PCM and ten-word XMI bank, actual locally decoded resources; pure host page entry contract. Defeat 47/25 evidence only, not a new retreat animation.',victory,growth,wave,music:{id:48,ticks:sequence.ticks,duration:sequence.duration,eventCount:sequence.events.length,noteCount:notes.length},cases,defeat:{prepare:'20A09 -> 33C2B',restore:'1FF62 -> 2DAAD -> 34587',animationMigrated:false}};
fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
