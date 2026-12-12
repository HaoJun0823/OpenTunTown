import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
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
import {MapwArchive} from '../.lsk-check/src/core/scene/MapwArchive.js';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const [evening,morning,inside,out]=process.argv.slice(3,7);
const exe=files.get('TUNTOWN.EXE');
const v=new DataView(readOriginalLeData(exe,0x6df89,4).buffer);assert.equal(v.getUint32(0,true),1);
const code=(a,n)=>Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+n)).toString('hex');
for(const [addr,hex] of [[0x29fa4,'833589df010001'],[0x2191b,'fe053bca0100'],[0x21932,'c6053bca010000'],[0x218f4,'f7e3c1e807'],[0x219fd,'6640c3'],[0x21a00,'6648c3'],[0x1d0a4,'f70529ac000000400000']])assert.equal(code(addr,hex.length/2),hex);
const mapw=new MapwArchive(files.get('MAPW.EXE')),program=mapw.scan(2);
assert(program.complete);
const rows=program.instructions.filter(x=>x.opcode===5).map(x=>({address:x.address,words:x.operands}));
assert.deepEqual(rows.map(x=>x.words),[[97,92,162,55],[128,128,128,25],[148,109,21,50],[15,26,71,60]]);
const states={},runs=[];
function normalized(raw){
 const p=JSON.parse(raw).payload;delete p.state.chnaPresentation.daylight;return p;
}
function witness(label,s){
 const save=s.exportCheckpoint(),state=s.committedWorld,display=s.displayWorld;
 const args=[undefined,[],true,undefined,undefined,'subtle','enhanced'];
 const rgba=renderOriginalGameFrame(res,display,...args).rgba,rawRgba=renderOriginalGameFrame(res,state,...args).rgba;
 const record={label,scene:state.entryId,frame:s.frameCount,time:state.globals.worldTime,daylight:s.fieldDaylight,
  sha256:hash(save),rgbaSha256:hash(rgba),rawRgbaSha256:hash(rawRgba),
  paletteSha256:hash(Uint8Array.from(display.chnaPalette.current)),rawPaletteSha256:hash(Uint8Array.from(state.chnaPalette.current))};
 states[label]=record;
 if(process.argv.includes('--export-local-checkpoint'))fs.writeFileSync(out+'.'+label+'.checkpoint',save);
 assert.equal(res.restoreCheckpoint(save).exportCheckpoint(),save);
 return record;
}
function exercise(label,filename,max,goals){
 const raw=fs.readFileSync(filename,'utf8'),s=res.restoreCheckpoint(raw),control=res.restoreCheckpoint(raw);
 assert.equal(s.exportCheckpoint(),raw.trimEnd());
 assert(!s.fieldDaylight.enabled);assert.throws(()=>s.setFieldDaylight(true));
 s.openFieldItems('development');s.setFieldDaylight(true);assert(!s.fieldDaylight.applied);s.closeFieldItems();
 const enabled=s.exportCheckpoint();assert.deepEqual(normalized(enabled),JSON.parse(raw).payload);
 if(label==='evening')witness('enabled',s);
 let prev={current:[128,128,128],counter:0},changes=[],last='',done=new Set();
 for(let i=0;i<=max;i++){
  assert.equal(s.phase,'field',s.reason);assert.equal(control.phase,'field',control.reason);
  const w=s.committedWorld,info=s.fieldDaylight,key=JSON.stringify([w.globals.palette.target,w.globals.palette.transition]);
  if(key!==last){changes.push({i,frame:s.frameCount,time:w.globals.worldTime,target:info.target,interval:info.interval});last=key;}
  // Independently reproduce counter progression after the actual live
  // MAPW sweep. This oracle does not call the new interpolation helper.
  if(i&&!info.block){
   for(let n=0;n<30;n++){
    prev.counter=(prev.counter+1)%256;
    if(prev.counter>=info.interval){prev.counter=0;prev.current=prev.current.map((v,j)=>v<info.target[j]?v+1:v>info.target[j]?v-1:v);}
   }
  }
  assert.deepEqual(info.current,prev.current);assert.equal(info.counter,prev.counter);
  const rendered=s.displayWorld.chnaPalette.current;
  if(info.applied){
    assert.deepEqual(rendered,w.chnaPalette.fadeBase.map((v,j)=>Math.min(63,Math.floor(v*prev.current[j%3]/128))));
  }else assert.deepEqual(rendered,w.chnaPalette.current);
  for(const goal of goals){
   if(done.has(goal.label)||!goal.test(info,w,i))continue;
   assert.deepEqual(normalized(s.exportCheckpoint()),JSON.parse(control.exportCheckpoint()).payload);
   witness(goal.label,s);done.add(goal.label);
   console.log('Witness',goal.label,i,JSON.stringify(info),JSON.stringify(w.globals.worldTime));
  }
  if(done.size===goals.length)break;
  assert(i<max,'Natural daylight witness did not reach all goals: '+label);
  s.tick();control.tick();
 }
 const final=s.exportCheckpoint(),before=s.frameCount;
 assert.deepEqual(normalized(final),JSON.parse(control.exportCheckpoint()).payload);
 s.openFieldItems('development');s.setFieldDaylight(false);s.closeFieldItems();
 assert.equal(s.exportCheckpoint(),control.exportCheckpoint());assert.equal(s.frameCount,before);
 runs.push({label,inputSha256:hash(raw),frames:before-JSON.parse(raw).payload.frames,changes,rawPayloadExact:true,disabledByteExact:true});
}
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
exercise('evening',evening,1900,[
 {label:'dusk-start',test:(q,w,i)=>i>0&&eq(q.target,[148,109,21])},
 {label:'dusk',test:q=>eq(q.target,[148,109,21])&&eq(q.current,q.target)},
 {label:'night',test:q=>eq(q.target,[15,26,71])&&eq(q.current,q.target)}
]);
exercise('morning',morning,1250,[
 {label:'dawn',test:q=>eq(q.target,[97,92,162])&&eq(q.current,q.target)},
 {label:'day',test:(q,w)=>w.globals.worldTime.hour>=7&&eq(q.target,[128,128,128])&&eq(q.current,q.target)}
]);
exercise('indoor',inside,5,[{label:'indoor',test:(q,w,i)=>i===5&&q.block==='map-4000'&&!q.applied}]);
assert(states.dusk.paletteSha256!==states.dusk.rawPaletteSha256);
assert(states.night.rgbaSha256!==states.night.rawRgbaSha256);
assert(states.day.rgbaSha256===states.day.rawRgbaSha256);
assert(states.indoor.rgbaSha256===states.indoor.rawRgbaSha256);
const report={scope:'Actual MAPW 2 targets from natural saves, opt-in ordinary field palette projection, exact integer native callback logic with a nominal 30-callback host step; not full DOS timer or cinematic palette equivalence.',originalDefaultDisabled:true,program:2,rows,runs,states,allRawPayloadsExact:true};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
