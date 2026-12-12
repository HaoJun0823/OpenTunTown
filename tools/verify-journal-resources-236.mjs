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


import {OriginalRecordCatalog,originalPdaMapCrop,originalPdaMapHit,originalRecordWindow,originalPdaMapOffset} from '../.lsk-check/src/core/graphics/OriginalJournalUi.js';
import {createHash} from 'node:crypto';
import {readOriginalLeData} from '../.lsk-check/src/core/resource/OriginalLeData.js';
const hash=a=>createHash('sha256').update(a).digest('hex');
const raw=files.get('MAPZ.EXE'),base=raw.findIndex((v,i)=>v===68&&raw[i+1]===79&&raw[i+2]===77&&raw[i+3]===79)-4;
const d=raw.subarray(base),v=new DataView(d.buffer,d.byteOffset,d.byteLength),start=v.getUint32(12,true),end=v.getUint32(16,true),first=v.getUint32(start,true);
const records=res.recordCatalog,offsets=new Set();
assert.equal(records.count,250);assert.equal((first-start)/4,records.count);
for(let i=0;i<records.count;i++){
 const offset=v.getUint32(start+i*4,true);let e=offset;
 while(e<end&&!(d[e]===36&&d[e+1]===36))e++;
 const row=records.record(i);assert.equal(row.offset,offset);
 assert.deepEqual(row.raw,[...d.subarray(offset,e)]);offsets.add(offset);
}
const {image,regions}=res.pdaMap;assert.equal(regions.length,41);
const pcx=files.get('DEMO/MAP.PCX'),decoded=[];
for(let i=128;i<pcx.length-769;i++){
 const b=pcx[i];if(b>192){const c=pcx[++i];for(let j=0;j<b-192;j++)decoded.push(c);}else decoded.push(b);
}
assert.deepEqual(image.indices,Uint8Array.from(decoded));
const crops=[];
for(const [x,y] of [[0,0],[384,0],[0,272],[384,272],[123,97]]){
 const crop=originalPdaMapCrop(image,x,y),expected=[];
 for(let i=0;i<200;i++)for(let j=0;j<320;j++)expected.push(decoded[(y+i)*704+x+j]);
 assert.deepEqual(crop,Uint8Array.from(expected));crops.push({x,y,sha256:hash(crop)});
}
assert.deepEqual(originalPdaMapOffset(999,-2),{x:384,y:0});
const hits=regions.map(r=>{
 const x=r.left,y=r.top,match=regions.find(q=>q.left<=x&&x<=q.right&&q.top<=y&&y<=q.bottom);
 assert.equal(originalPdaMapHit(regions,x,y)?.index,match.index);
 const def=res.battleResources.items.definition(r.itemId);assert(def.description.trim()&&!def.name.trim());
 return {index:r.index,itemId:r.itemId,firstMatch:match.index};
});
const dispatchRaw=readOriginalLeData(files.get('TUNTOWN.EXE'),0x54cc5,32),dv=new DataView(dispatchRaw.buffer);
const pdaDispatch=Array.from({length:8},(_,i)=>dv.getUint32(4*i,true)+0x10000);
assert.deepEqual(pdaDispatch,[0x22d6f,0x25c28,0x241c0,0x26573,0x250a7,0x23fa2,0x29442,0x2982f]);
const report={pdaDispatch,scope:'Original MAPZ record bank and native PCX crops, first-match rectangles. No original fast travel, current location marker, tutorial or state writes.',records:records.count,uniqueRecordPointers:offsets.size,recordDirectory:{start,first,end},map:{width:image.width,height:image.height,indicesSha256:hash(image.indices),regions:regions.length,crops,hits}};
fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
