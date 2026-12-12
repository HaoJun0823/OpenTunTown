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


import {fieldRecoveryDefinition} from '../.lsk-check/src/core/item/FieldRecovery.js';
import {OriginalRandom,readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {createHash} from 'node:crypto';
const input=fs.readFileSync(process.argv[3],'utf8'),out=process.argv[4],s=res.restoreCheckpoint(input);
const hash=b=>createHash('sha256').update(b).digest('hex');
const initial=JSON.parse(input).payload;
assert.equal(initial.state.entryId,523);
assert.equal(initial.state.chnaParty.count,4);
const items=res.battleResources.items,c=res.battleResources.catalog,defs=[];
for(let id=1;id<items.count;id++){
 const def=fieldRecoveryDefinition(items,c,id);
 if(def)defs.push(def);
}
assert.equal(defs.length,31);
assert(!fieldRecoveryDefinition(items,c,244)); // original area HP is deliberately pending
assert(!fieldRecoveryDefinition(items,c,135)); // learned skill is not a bag transaction
const before=()=>({party:s.committedWorld.chnaParty,script:s.committedScript,rng:s.committedWorld.randomCursor,frames:s.frameCount,completed:s.completedScripts});
const snap=before(),tutorial=[];
s.openFieldItems('development');assert.equal(s.phase,'field');assert(s.fieldItemMenu);
assert.equal(s.fieldRecoveryOffer(331).resource,'hp');
assert.equal(s.fieldRecoveryOffer(21).resource,'mp');
assert.equal(s.fieldRecoveryOffer(161),undefined);
assert.throws(()=>s.beginFieldRecovery(161));assert.deepEqual(before(),snap);
s.beginFieldRecovery(331);
assert.equal(s.phase,'script');
assert(!s.committedScript.flags.includes(44),'Help flag must not publish before @@');
while(s.fieldItemTutorialActive){
 assert.equal(s.event.kind,'wait');
 tutorial.push({ticks:s.event.ticks,input:s.event.inputRequired??false,glyphs:s.screenText.reduce((n,l)=>n+l.glyphs.length,0)});
 assert(tutorial.length<40);s.advance();
}
assert.equal(s.phase,'field',s.reason);
assert(s.committedScript.flags.includes(44));
assert.deepEqual(s.committedWorld.chnaParty,snap.party);
assert.deepEqual(s.committedScript.inventory,snap.script.inventory);
assert.equal(s.committedWorld.randomCursor,snap.rng);
assert.equal(s.completedScripts.at(-1).reference,508);
const opened=before();
const offer=s.fieldItemMenu.recovery;
assert.equal(offer.id,331);
assert(offer.targets.find(x=>x.slot===4).kind==='full');
assert.throws(()=>s.useFieldRecovery(4));
assert.throws(()=>s.useFieldRecovery(5));
assert.throws(()=>s.allocateDevelopment(0,1));
assert.throws(()=>s.selectFieldItemMode('equipment'));
assert.deepEqual(before(),opened);
s.cancelFieldRecovery();assert.deepEqual(before(),opened);
const tx=[];
const stream=readRandomStream(files.get('TUNTOWN.EXE'));
function use(id,slot,resource){
 const a=before(),def=defs.find(x=>x.id===id),old=a.party.slots[slot],
       rng=new OriginalRandom(stream,a.rng);
 assert.equal(old.effectMask,0);
 const draw=rng.draw(((a.party.slots[0].level&65535)>>>1)+2);
 const amount=def.basePower+draw.remainder+1;
 const max=resource==='hp'?old.maxHp:old.maxMp,expected=Math.min(max,old[resource]+amount);
 const oldStock=a.script.inventory.find(x=>x.id===id).count;
 s.beginFieldRecovery(id);assert.equal(s.phase,'field');
 const quote=s.fieldItemMenu.recovery.targets.find(x=>x.slot===slot);
 assert.equal(quote.amount,amount);assert.equal(quote.after,expected);
 assert.deepEqual(before(),a);
 const r=s.useFieldRecovery(slot),b=before();
 assert.equal(r.after,expected);assert.equal(b.rng,rng.cursor);
 assert.equal(b.script.inventory.find(x=>x.id===id)?.count??0,oldStock-1);
 const p=structuredClone(a.party);p.slots[slot][resource]=expected;
 assert.deepEqual(b.party,p);
 assert.equal(b.script.money,a.script.money);assert.deepEqual(b.script.flags,a.script.flags);
 assert.equal(b.frames,a.frames);assert.deepEqual(b.completed,a.completed);
 tx.push({id,slot,actor:old.id,resource,before:old[resource],after:expected,max,amount,stockBefore:oldStock,stockAfter:oldStock-1,draw});
}
use(331,1,'hp');use(21,4,'mp');
s.closeFieldItems();
const end=s.exportCheckpoint(),restored=res.restoreCheckpoint(end);
assert.equal(restored.exportCheckpoint(),end);
const payload=JSON.parse(end).payload;
const expected=structuredClone(initial);
expected.state.chnaParty=payload.state.chnaParty;
expected.state.randomCursor=payload.state.randomCursor;
expected.script.inventory=payload.script.inventory;
expected.script.flags=payload.script.flags;
expected.state.globals.flags=payload.state.globals.flags;
expected.completed=payload.completed;
// Original tutorial can change the screen text style. No other state.
if(expected.state.chnaPresentation)expected.state.chnaPresentation.screenTextStyle=payload.state.chnaPresentation.screenTextStyle;
assert.deepEqual(payload,expected);
const report={scope:'Actual natural ORC165-victory checkpoint, original 508 presentation tutorial, bounded single-target field consumable recovery. Modern no-benefit guards; no native animation/DOS differential claim.',
 inputSha256:hash(input),catalog:defs,tutorial,committedReference:508,cancelNoRecoveryChange:true,rejectedNoChange:true,transactions:tx,checkpointSha256:hash(end),roundtrip:true};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
if(process.argv.includes('--export-local-checkpoint'))fs.writeFileSync(out+'.checkpoint',end);
console.log(JSON.stringify({catalog:defs.length,tutorial,transactions:tx,checkpointSha256:report.checkpointSha256}));
