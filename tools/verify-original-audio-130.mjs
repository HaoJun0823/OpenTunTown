import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);}
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true});
const files=new Map(selected.files.filter(f=>!f.name.endsWith('.SAV')).map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files),initial=res.initialRegisters();

import {alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {createHash} from 'node:crypto';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(initial.script.money,500);assert.equal(initial.party.count,0);
assert.deepEqual(initial.script.flags,[]);assert.deepEqual(initial.script.inventory,[]);
assert.equal(initial.randomCursor,0);assert.equal(initial.clock.hour,5);

import {XmiArchive,projectXmiNotes} from '../.lsk-check/src/core/resource/XmiArchive.js';
import {WaveArchive} from '../.lsk-check/src/core/resource/WaveArchive.js';
assert(res.music&&res.waves);
const sequences=[];
for(let id=1;id<=res.music.count;id++){
 const seq=res.music.sequence(id),notes=projectXmiNotes(seq);
 assert(notes.every(n=>n.end>n.tick&&n.note>=0&&n.note<=127));
 sequences.push({id,events:seq.events.length,notes:notes.length,duration:seq.duration});
}
const b=res.boot(true),boot=[],opening=[];
const collect=dest=>{
 dest.push(...b.drainAudio());
 assert.deepEqual(b.drainAudio(),[],'Audio requests must be consumed exactly once');
};
collect(boot);
for(let n=0;n<1000&&b.phase==='boot';n++){b.advance();collect(boot);}
assert.equal(b.phase,'menu',b.reason);
assert(boot.some(c=>c.kind==='sample-play'&&c.id===572&&c.loops===1));
assert.deepEqual(boot.filter(c=>c.kind==='configure').map(c=>c.words[0]),[0,8]);
b.selectTitle(0);collect(opening);
let steps=0;
for(;b.phase==='boot'&&steps<5000;steps++){
 b.advance(b.event?.kind==='choice'?0:undefined);collect(opening);
}
assert.equal(b.phase,'field',b.reason);assert.equal(b.committedWorld.entryId,8);assert.equal(steps,3159);
const music=opening.filter(c=>c.kind==='configure');
assert.deepEqual(music.map(c=>c.words[0]),[28,20,34,35,29,23,30,41,2]);
const plays=opening.filter(c=>c.kind==='sample-play');
assert(plays.some(c=>c.id===124&&c.loops===20));
assert(plays.some(c=>c.id===253&&c.channel===3&&c.buffer===3&&c.loops===1));
const samples=[...new Set(boot.concat(opening).filter(c=>c.kind==='sample-play').map(c=>c.id))].sort((a,b)=>a-b).map(id=>({id,info:res.waves.sample(id).info}));
assert(samples.every(s=>s.info.dataBytes>0));
assert.deepEqual(b.completedScripts.map(q=>q.reference),[4,2,1,500]);
const d=res.diagnosticRoom(202,true);
assert.equal(d.drainAudio()[0].words[0],4);
assert.deepEqual(d.drainAudio(),[]);
const report={scope:'All 99 actual XMIDI sequences and natural boot/new-game presentation requests, no synthesized notes or samples in the release.',sequences,
 notes:sequences.reduce((n,s)=>n+s.notes,0),events:sequences.reduce((n,s)=>n+s.events,0),
 boot,opening,openingSteps:steps,samples,openingPlays:plays.length,openingReleases:opening.filter(c=>c.kind==='sample-release').length,
 openingMusicReleases:opening.filter(c=>c.kind==='music-release').length,
 scene:b.committedWorld.entryId,completed:b.completedScripts};
fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({sequences:sequences.length,notes:report.notes,events:report.events,boot:boot.length,opening:opening.length,plays:plays.length,uniqueSamples:samples.length,music:music.map(c=>c.words[0])}));
