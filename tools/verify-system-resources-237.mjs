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
import {decodeOriginalMenuSprites} from '../.lsk-check/src/core/graphics/OriginalMenuSprites.js';
import {originalPdaMapMarker,originalPdaMapCenter} from '../.lsk-check/src/core/graphics/OriginalJournalUi.js';
import {originalSystemLayout} from '../.lsk-check/src/core/graphics/OriginalSystemUi.js';
import {readOriginalEquipmentUiTables} from '../.lsk-check/src/core/graphics/OriginalEquipmentUi.js';
const exe=files.get('TUNTOWN.EXE'),map=res.pdaMap;
const x=new DataView(readOriginalLeData(exe,0x55150,140).buffer),y=new DataView(readOriginalLeData(exe,0x551dc,140).buffer);
assert.equal(map.anchors.length,35);
const counts=Array(35).fill(0);
for(const id of res.catalog.ids){
 const e=res.catalog.entry(id),i=e.parameter;
 assert(Number.isInteger(i)&&i>=0&&i<35);
 const a={x:x.getUint32(i*4,true),y:y.getUint32(i*4,true)};
 assert.deepEqual(map.anchors[i],a);
 const o=originalPdaMapCenter(a),m=originalPdaMapMarker(map.anchors,i,o.x,o.y);
 assert.deepEqual(m.anchor,a);assert.equal(m.x,a.x-o.x-17);assert.equal(m.y,a.y-o.y-15);
 assert(m.x>=34&&m.x+31<=283&&m.y>=36&&m.y+25<=159);
 counts[i]++;
}
assert.equal(counts.reduce((a,b)=>a+b,0),1495);assert(counts.every(n=>n>0));
const menu2=decodeOriginalMenuSprites(fs.readFileSync(path.join(process.argv[2],'WSK','MENU2.WSK')));
const frames=[25,26,27,28,29,30,31,32,33,34,35,36,37,38,45].map(i=>{const f=menu2.frame(i);return {frame:i,width:f.width,height:f.height};});
const marker=res.menuSprites.frame(201);assert.equal(marker.width,31);assert.equal(marker.height,25);
const tables=readOriginalEquipmentUiTables(exe);
const plans=[];
for(const effectsEnabled of [false,true])for(const musicEnabled of [false,true]){
 const p=originalSystemLayout(tables,1234,{effectsEnabled,musicEnabled,settings:false});
 const ids=p.glyphs.slice(-6).map(g=>g.frame);
 assert.deepEqual(ids,[25,effectsEnabled?29:31,musicEnabled?32:34,27,35,37]);
 for(const g of p.glyphs.slice(-6)){const f=menu2.frame(g.frame);assert(g.x>=0&&g.x+f.width<=320&&g.y+f.height<=200);}
 plans.push({effectsEnabled,musicEnabled,frames:ids});
}
const report={scope:'Native scene parameter and 35 original marker anchor pairs; all 1495 scene entries; native MENU2 system icon variants and host projection. No original disk I/O, teleport, or tutorial execution.',entries:res.catalog.ids.length,anchorCount:map.anchors.length,counts,marker:{frame:201,width:marker.width,height:marker.height},frames,plans};
fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
