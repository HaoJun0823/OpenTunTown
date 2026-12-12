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
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const [early,late,areaReport,singleReport,out]=process.argv.slice(3,8);
const exe=files.get('TUNTOWN.EXE'),cue=res.fieldRecoveryCue;
assert.deepEqual(cue,{kind:'sample-play',id:106,loops:1});
assert.deepEqual([...readOriginalLeData(exe,0x54d29,4)],[106,0,1,0]);
const wave=res.waves.sample(cue.id);assert.equal(wave.info.dataBytes,24374);
const code=(a,n)=>Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+n)).toString('hex');
assert.equal(code(0x23c8e,20),'83fd000f849afdffff60be294d0000e877cdffff');
const pages=[['bag',43,507,0x22db1,0x22dcd],['status',48,512,0x25c32,0x25c4e],['records',47,511,0x23fc5,0x23fe1],['map',1596,531,0x2948b,0x294a7],['system',62,522,0x29839,0x29855]];
for(const [page,flag,ref,flagAddr,refAddr] of pages){
 const a=Buffer.alloc(5),b=Buffer.alloc(5);a[0]=0xb8;a.writeUInt32LE(flag,1);b[0]=0xbf;b.writeUInt32LE(ref,1);
 assert.equal(code(flagAddr,5),a.toString('hex'));assert.equal(code(refAddr,5),b.toString('hex'));
}
const input=fs.readFileSync(early,'utf8'),s=res.restoreCheckpoint(input,true);
const initial=JSON.parse(input).payload,help=[];
s.drainAudio();s.openFieldItems('development');
for(const [page,flag,reference] of pages){
 const a=s.committedScript,before=s.frameCount;
 assert(!a.flags.includes(flag));
 assert.equal(s.openFieldPageHelp(page),true);
 assert.equal(s.phase,'script');assert(!s.checkpointAvailable);
 assert(!s.committedScript.flags.includes(flag));assert.throws(()=>s.exportCheckpoint());
 assert.throws(()=>s.closeFieldItems());assert.throws(()=>s.openFieldPageHelp(page));
 const waits=[];
 while(s.fieldItemTutorialActive){
  assert.equal(s.event.kind,'wait');
  waits.push({ticks:s.event.ticks,glyphs:s.screenText.reduce((n,l)=>n+l.glyphs.length,0)});
  assert(waits.length<10);s.advance();
 }
 assert.deepEqual(waits.map(x=>x.ticks),[600,55555]);assert(waits.every(x=>x.glyphs>0));
 assert.equal(s.phase,'field');assert(s.committedScript.flags.includes(flag));
 assert.deepEqual(s.committedScript,{...a,flags:[...a.flags,flag].sort((a,b)=>a-b)});
 assert.equal(s.completedScripts.at(-1).reference,reference);
 assert.equal(s.frameCount,before);assert.deepEqual(s.drainAudio(),[]);
 assert.equal(s.openFieldPageHelp(page),false);
 help.push({page,flag,reference,waits});
}
s.closeFieldItems();const helpOutput=s.exportCheckpoint(),payload=JSON.parse(helpOutput).payload;
const expected=structuredClone(initial);
expected.script.flags=payload.script.flags;expected.state.globals.flags=payload.state.globals.flags;
expected.completed=payload.completed;expected.state.chnaPresentation.screenTextStyle=payload.state.chnaPresentation.screenTextStyle;
assert.deepEqual(payload,expected);
assert.equal(res.restoreCheckpoint(helpOutput).exportCheckpoint(),helpOutput);
const r=res.restoreCheckpoint(helpOutput);r.openFieldItems('development');
for(const [page] of pages)assert.equal(r.openFieldPageHelp(page),false);
r.closeFieldItems();assert.equal(r.exportCheckpoint(),helpOutput);
const audio=[];
function recovery(label,path,transactions,expectedFile){
 const raw=fs.readFileSync(path,'utf8'),a=res.restoreCheckpoint(raw,true);
 a.drainAudio();a.openFieldItems('development');
 for(const tx of transactions){
  const {id,slot}=tx;
  a.beginFieldRecovery(id);
  while(a.fieldItemTutorialActive)a.advance();
  assert.deepEqual(a.drainAudio(),[]);
  a.cancelFieldRecovery();assert.deepEqual(a.drainAudio(),[]);
  a.beginFieldRecovery(id);
  assert.throws(()=>a.useFieldRecovery(5));assert.deepEqual(a.drainAudio(),[]);
  const quote=a.useFieldRecovery(slot),expectedCue=quote.area?.stockConsumed===0?[]:[cue];
  const actual=a.drainAudio();assert.deepEqual(actual,expectedCue);assert.deepEqual(a.drainAudio(),[]);
  audio.push({label,id,slot,cues:actual,stockConsumed:quote.area?.stockConsumed??1});
 }
 a.closeFieldItems();assert.equal(a.exportCheckpoint(),fs.readFileSync(expectedFile,'utf8'));
 // A noncapturing session must remain silent and numerically identical.
 const b=res.restoreCheckpoint(raw,false);b.openFieldItems('development');
 for(const {id,slot} of transactions){b.beginFieldRecovery(id);while(b.fieldItemTutorialActive)b.advance();b.useFieldRecovery(slot);assert.deepEqual(b.drainAudio(),[]);}
 b.closeFieldItems();assert.equal(b.exportCheckpoint(),a.exportCheckpoint());
}
const single=JSON.parse(fs.readFileSync(singleReport,'utf8'));
recovery('natural-single',late,single.transactions,singleReport+'.checkpoint');
const area=JSON.parse(fs.readFileSync(areaReport,'utf8'));
for(const c of area.cases)recovery('diagnostic-'+c.label,areaReport+'.'+c.label+'.input.checkpoint',c.transactions,areaReport+'.'+c.label+'.output.checkpoint');
assert.equal(audio.reduce((n,a)=>n+a.cues.length,0),5);
const report={scope:'Original five first-open presentation owners and native WAV106/1 field recovery cue. Actual natural tutorial/save and single recovery; area witnesses retain explicit diagnostic stock provenance. No DOS hardware timing parity.',cue,wave:{id:cue.id,info:wave.info,sha256:hash(wave.bytes)},help,audio,helpInputSha256:hash(input),helpOutputSha256:hash(helpOutput),helpReloadExact:true,checkpointOutputsUnchanged:true};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
if(process.argv.includes('--export-local-checkpoint'))fs.writeFileSync(out+'.checkpoint',helpOutput);
console.log(JSON.stringify({cue,help,audio,helpOutputSha256:report.helpOutputSha256}));
