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


import {heldFieldMovement,vitalBarPixels} from '../.lsk-check/src/core/scene/FieldSystemSettings.js';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const raw=fs.readFileSync(process.argv[3],'utf8'),initial=JSON.parse(raw).payload,out=process.argv[4],s=res.restoreCheckpoint(raw,true);
const exe=files.get('TUNTOWN.EXE'),code=(a,n)=>Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+n)).toString('hex');
for(const [address,hex] of [[0x29ff2,'803522ca010002'],[0x29fbd,'803522ca010080'],[0x1183e,'f60522ca010002'],[0x1184e,'803522ca010001'],[0x22767,'c70581ab000016000000'],[0x34d25,'f60522ca010080'],[0x34d8a,'b91e000000'],[0x29fa4,'833589df010001']])assert.equal(code(address,hex.length/2),hex);
assert.equal(initial.state.chnaControls.control,52);
assert.throws(()=>s.setFieldSystemSetting('running',true));
s.openFieldItems('development');assert.deepEqual(s.fieldSystemSettings,{running:false,vitalNumbers:true});
assert.deepEqual(s.setFieldSystemSetting('running',true),{running:true,vitalNumbers:true});
assert.deepEqual(s.setFieldSystemSetting('vitalNumbers',false),{running:true,vitalNumbers:false});
assert.throws(()=>s.setFieldSystemSetting('unknown',true));
s.closeFieldItems();const changed=s.exportCheckpoint(),payload=JSON.parse(changed).payload,expected=structuredClone(initial);
expected.state.chnaControls.control=182;assert.deepEqual(payload,expected);
const restored=res.restoreCheckpoint(changed,true);assert.equal(restored.exportCheckpoint(),changed);
restored.openFieldItems('development');
restored.setFieldSystemSetting('running',false);restored.setFieldSystemSetting('vitalNumbers',true);
restored.closeFieldItems();assert.equal(restored.exportCheckpoint(),raw.trimEnd());
const steps=[];
for(const dir of [0,2,4,6]){
 const walk=res.restoreCheckpoint(raw),run=res.restoreCheckpoint(changed);
 const q=res.runtime.playerStep(walk.committedWorld,dir,true),r=res.runtime.playerStep(run.committedWorld,dir,true);
 if(q.kind!=='advanced'||r.kind!=='advanced'||q.state.entryId!==initial.state.entryId||r.state.entryId!==initial.state.entryId)continue;
 if(q.state.leader.offset===initial.state.leader.offset||q.state.leader.offset!==r.state.leader.offset)continue;
 assert.equal(q.state.chnaLead.animation,1);assert.equal(r.state.chnaLead.animation,22);
 steps.push({dir,from:initial.state.leader.offset,to:q.state.leader.offset,walkAnimation:q.state.chnaLead.animation,runAnimation:r.state.chnaLead.animation,walkSprite:q.state.chnaLead.frame.spriteId,runSprite:r.state.chnaLead.frame.spriteId});
}
assert(steps.length>0);
const cadence={walking:Array.from({length:20},(_,i)=>i).filter(i=>heldFieldMovement(52,1,i)).length,running:Array.from({length:20},(_,i)=>i).filter(i=>heldFieldMovement(54,22,i)).length};
assert.deepEqual(cadence,{walking:10,running:20});
const bars=initial.state.chnaParty.slots.filter((a,i)=>i===4||i<initial.state.chnaParty.count).map(a=>({id:a.id,hp:a.hp,maxHp:a.maxHp,pixels:vitalBarPixels(a.hp,a.maxHp)}));
const report={scope:'Actual native control byte settings, original movement GF selection on real scene, host held cadence and 30-unit read-only vital bar. No native clock-phase or daylight parity.',inputSha256:hash(raw),outputSha256:hash(changed),scene:initial.state.entryId,controlBefore:52,controlAfter:182,otherPayloadExact:true,restoreExact:true,reversibleExact:true,steps,cadence,bars,daylightSeparateContract:true};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
if(process.argv.includes('--export-local-checkpoint'))fs.writeFileSync(out+'.checkpoint',changed);
console.log(JSON.stringify(report));
