import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const [game,dir,out]=process.argv.slice(2);
assert(game&&dir&&out&&!fs.existsSync(out));
const ledger=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));
assert.equal(ledger.batch,317);
const row=ledger.checkpoints.find(x=>x.stage==='clue/clue435');
const seedFile=path.join(dir,row.filename),text=fs.readFileSync(seedFile,'utf8');
assert.equal(sha256(text),row.checkpointSha256);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(game).map(p=>({path:path.relative(game,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files),b=res.restoreCheckpoint(text);
assert.equal(b.exportCheckpoint(),text);
const before=JSON.parse(text).payload;
b.openFieldItems('manufacture');
assert.equal(b.phase,'field');
const offer=b.fieldRecoveryOffer(351);
assert(offer,'Original first aid has no supported field offer');
const target=offer.targets.find(x=>x.slot===4);
assert.equal(target.kind,'ready');assert.equal(target.actorId,1);assert.equal(target.before,46);
b.beginFieldRecovery(351);
const tutorial=[];
while(b.phase==='script'){
 assert(tutorial.length<500);
 const e=b.event;assert(e);tutorial.push(e.kind);
 assert(!b.checkpointAvailable);
 b.advance(e.kind==='choice'?0:undefined);
}
assert.equal(b.phase,'field',b.reason);
const confirmed=b.fieldRecoveryOffer(351).targets.find(x=>x.slot===4);
assert.deepEqual(confirmed,target);
const receipt=b.useFieldRecovery(4);
assert.deepEqual(receipt,confirmed);
b.closeFieldItems();
const afterText=b.exportCheckpoint(),after=JSON.parse(afterText).payload;
assert.equal(before.frames,after.frames);assert.equal(before.script.money,after.script.money);
assert.deepEqual(before.development,after.development);
assert.equal(after.state.chnaParty.creativePoints,before.state.chnaParty.creativePoints);
assert.equal(after.state.randomCursor,receipt.draw.nextCursor);
assert.equal(after.state.chnaParty.slots[4].hp,receipt.after);
assert.equal(before.script.inventory.find(x=>x.id===351).count,10);
assert.equal(after.script.inventory.find(x=>x.id===351).count,10-(receipt.area?.stockConsumed??1));
assert.equal(res.restoreCheckpoint(afterText).exportCheckpoint(),afterText);
assert.equal(fs.readFileSync(seedFile,'utf8'),text);
fs.writeFileSync(out,JSON.stringify({batch:317,scope:'Detached real field menu item351 transaction, not canonical progression or battle usage',
 canonicalSha256:sha256(text),branchSha256:sha256(afterText),canonicalUnchanged:true,frame:after.frames,
 offer:{id:offer.id,actionId:offer.actionId,flags:offer.flags,basePower:offer.basePower,area:offer.area??false},tutorial,receipt,
 beforeCount:10,afterCount:after.script.inventory.find(x=>x.id===351).count,
 beforeRng:before.state.randomCursor,afterRng:after.state.randomCursor,
 beforeHP:before.state.chnaParty.slots[4].hp,afterHP:after.state.chnaParty.slots[4].hp,roundtrip:true},null,2)+'\n',{flag:'wx'});
console.log('Detached first aid use:',receipt.before,'->',receipt.after);
