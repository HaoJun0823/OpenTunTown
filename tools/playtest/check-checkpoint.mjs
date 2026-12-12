import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalGameFrame} from '../../.lsk-check/src/core/scene/OriginalGameFrame.js';
const [game,checkpoint,out]=process.argv.slice(2);
assert(game&&checkpoint&&out&&!fs.existsSync(out));
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(game).map(p=>({path:path.relative(game,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files),text=fs.readFileSync(checkpoint,'utf8'),hash=x=>createHash('sha256').update(x).digest('hex');
const b=res.restoreCheckpoint(text);assert(b.checkpointAvailable&&b.phase==='field');
assert.equal(b.exportCheckpoint(),text.trimEnd());
const w=b.committedWorld,s=b.committedScript,p=w.chnaParty;
assert(Number.isSafeInteger(s.money)&&s.money>=0);
assert(Number.isSafeInteger(p.creativePoints)&&p.creativePoints>=0);
assert(Number.isInteger(p.count)&&p.count>=0&&p.count<=4);
const members=p.slots.filter((a,i)=>i<p.count||i===4);
assert(members.every(a=>a.id>0));assert.equal(new Set(members.map(a=>a.id)).size,members.length);
for(const a of members){
 for(const key of ['hp','maxHp','mp','maxMp','level'])assert(Number.isSafeInteger(a[key]),key);
 assert(a.hp>=0&&a.hp<=a.maxHp&&a.mp>=0&&a.mp<=a.maxMp&&a.level>=1);
}
assert.equal(new Set(s.inventory.map(x=>x.id)).size,s.inventory.length);
assert(s.inventory.every(x=>Number.isInteger(x.id)&&x.id>0&&Number.isInteger(x.count)&&x.count>0));
assert.equal(new Set(s.recordIds).size,s.recordIds.length);
const image=renderOriginalGameFrame(res,w,undefined,[],true);
assert.equal(image.rgba.length,320*200*4);
const other=res.restoreCheckpoint(text),image2=renderOriginalGameFrame(res,other.committedWorld,undefined,[],true);
assert.equal(hash(image.rgba),hash(image2.rgba),'Same checkpoint rendered inconsistently');
const result={checkpointSha256:hash(text),scene:w.entryId,frame:b.frameCount,records:s.recordIds,money:s.money,cp:p.creativePoints,party:members.map(a=>({id:a.id,hp:a.hp,maxHp:a.maxHp,mp:a.mp,maxMp:a.maxMp,level:a.level})),inventory:s.inventory,
 roundtrip:true,rgbaSha256:hash(image.rgba),partial:image.partial??null,completed:b.completedScripts.slice(-10)};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('Stable checkpoint',JSON.stringify({scene:result.scene,frame:result.frame,records:result.records,roundtrip:true}));
