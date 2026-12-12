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


import {bagSortGroup,fieldDiscardOffer} from '../.lsk-check/src/core/item/FieldBag.js';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const raw=fs.readFileSync(process.argv[3],'utf8'),out=process.argv[4],s=res.restoreCheckpoint(raw,true);
const initial=JSON.parse(raw).payload,items=res.battleResources.items,exe=files.get('TUNTOWN.EXE');
const code=(a,n)=>Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+n)).toString('hex');
assert.equal(code(0x23071,10),'f7053348000020000000');
assert.equal(code(0x23224,10),'e841ceffffe838000000');
const masks=[128,64,4096,2048,1024,512,32768,256],addresses=[0x2327f,0x2329d,0x232bb,0x232c5,0x232cf,0x232d9,0x232f7,0x23321];
for(let i=0;i<masks.length;i++){const b=Buffer.alloc(5);b[0]=0xba;b.writeUInt32LE(masks[i],1);assert.equal(code(addresses[i],5),b.toString('hex'));}
const original=initial.script.inventory;
const sort=bag=>{
 const left=bag.map(x=>({...x})),result=[];
 for(const mask of masks)for(let i=0;i<left.length;){
  if(items.definition(left[i].id).fields[3]&mask)result.push(...left.splice(i,1));else i++;
 }
 return result.concat(left);
};
assert.throws(()=>s.organizeFieldInventory());assert.throws(()=>s.discardFieldItem(155));
s.drainAudio();s.openFieldItems('development');
const before=s.committedScript;assert.deepEqual(before,initial.script);
let checked=0,protectedIds=[];
for(let id=0;id<items.count;id++){
 const d=items.definition(id),expected=id>0&&id!==6&&d.kind==='definition'&&!(d.fields[3]&0x2020);
 assert.equal(!!fieldDiscardOffer(items,[{id,count:1}],id),!!expected);
 if(d.fields[3]&32)protectedIds.push(id);
 checked++;
}
assert.equal(protectedIds.length,37);
const organized=sort(original);
assert.notDeepEqual(original,organized);
assert.deepEqual(s.organizeFieldInventory(),organized);
assert.deepEqual(s.organizeFieldInventory(),organized);
const snapshot=()=>({script:s.committedScript,world:s.committedWorld,frame:s.frameCount,done:s.completedScripts});
const a=snapshot();
for(const id of [124,305,95,6,0,65535]){assert.equal(s.fieldDiscardOffer(id),undefined);assert.throws(()=>s.discardFieldItem(id));assert.deepEqual(snapshot(),a);}
const expected=structuredClone(organized),tx=[];
for(const id of [155,155,329]){
 const i=expected.findIndex(x=>x.id===id),before=expected[i].count;
 if(before===1)expected.splice(i,1);else expected[i].count--;
 const q=s.discardFieldItem(id);
 assert.deepEqual(q,{id,before,after:before-1,inventory:sort(expected)});
 tx.push({id,before,after:before-1});
}
assert.deepEqual(s.drainAudio(),[]);
assert.deepEqual(s.committedScript.inventory,sort(expected));
s.closeFieldItems();const end=s.exportCheckpoint(),payload=JSON.parse(end).payload;
const oracle=structuredClone(initial);oracle.script.inventory=sort(expected);
assert.deepEqual(payload,oracle);
assert.equal(res.restoreCheckpoint(end).exportCheckpoint(),end);
const report={scope:'Actual natural task161 inventory, stable original mask passes with structural category headers omitted, exact one-unit discard; modern guard and confirmation policy. No DOS runtime comparison.',scene:initial.state.entryId,inputSha256:hash(raw),outputSha256:hash(end),catalogChecked:checked,protectedCount:protectedIds.length,protectedIds,original,organized,transactions:tx,finalInventory:payload.script.inventory,protectedRejection:true,idempotent:true,nonInventoryPayloadExact:true,roundtrip:true};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
if(process.argv.includes('--export-local-checkpoint'))fs.writeFileSync(out+'.checkpoint',end);
console.log(JSON.stringify(report));
