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


import {fieldRecoveryDefinition,fieldAreaRecoveryDefinition} from '../.lsk-check/src/core/item/FieldRecovery.js';
import {encodeEngineCheckpoint} from '../.lsk-check/src/core/save/EngineCheckpoint.js';
import {OriginalRandom,readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const out=process.argv[6],items=res.battleResources.items,catalog=res.battleResources.catalog;
const stream=readRandomStream(files.get('TUNTOWN.EXE'));
const exe=files.get('TUNTOWN.EXE');
const bytes=(address,n)=>Buffer.from(exe.subarray(0x19e00+address-0x10000,0x19e00+address-0x10000+n));
for(const [address,hex] of [
 [0x23c48,'bb000000008b359d4a0000e832e70000'],
 [0x23c68,'b905000000bb0000000052e88d0000005a83c304e2f4'],
 [0x23d05,'bd00000000'],
 [0x23c8e,'83fd000f849afdffff']
])assert.equal(bytes(address,hex.length/2).toString('hex'),hex);
const singles=[],areas=[];
for(let id=1;id<items.count;id++){
 const single=fieldRecoveryDefinition(items,catalog,id),area=fieldAreaRecoveryDefinition(items,catalog,id);
 if(single)singles.push(single.id);if(area)areas.push(area);
}
assert.equal(singles.length,31);assert.deepEqual(areas.map(a=>[a.id,a.actionId,a.basePower]),[[244,27,40],[262,139,100]]);
const cases=[];
function exercise(label,inputPath,sequence){
 const raw=fs.readFileSync(inputPath,'utf8'),base=JSON.parse(raw);
 assert.equal(res.restoreCheckpoint(raw).exportCheckpoint(),raw.trimEnd());
 const initial=structuredClone(base.payload);
 assert(!initial.script.inventory.some(x=>x.id===244||x.id===262));
 const stock=[{id:244,count:2},{id:262,count:1}];
 initial.script.inventory.push(...stock);
 const input=encodeEngineCheckpoint(initial,base.source),s=res.restoreCheckpoint(input);
 const before=()=>({party:s.committedWorld.chnaParty,script:s.committedScript,rng:s.committedWorld.randomCursor,frames:s.frameCount,completed:s.completedScripts});
 const baseline=before();
 s.openFieldItems('development');assert.equal(s.phase,'field');
 const first=sequence[0];s.beginFieldRecovery(first.id);
 const tutorial=[];
 while(s.fieldItemTutorialActive){assert.equal(s.event.kind,'wait');tutorial.push(s.event.ticks);assert(tutorial.length<40);s.advance();}
 assert.equal(s.phase,'field');assert(s.committedScript.flags.includes(44));
 assert.deepEqual(before().party,baseline.party);assert.deepEqual(before().script.inventory,baseline.script.inventory);
 assert.equal(before().rng,baseline.rng);
 const opened=before();s.cancelFieldRecovery();assert.deepEqual(before(),opened);
 const transactions=[];
 for(const {id,slot} of sequence){
  const a=before(),def=areas.find(x=>x.id===id),r=new OriginalRandom(stream,a.rng);
  assert(a.party.slots[slot].effectMask===0);
  // Independent oracle directly follows the native physical loop
  // and final EBP. It never invokes the new quote/projection helper.
  const draw=r.draw(((a.party.slots[0].level&65535)>>>1)+2),amount=def.basePower+draw.remainder+1;
  const rows=a.party.slots.map((x,i)=>({slot:i,actorId:x.id,active:i===4||i<a.party.count,before:x.hp,max:x.maxHp,after:Math.min(x.maxHp,x.hp+amount)}));
  const activeChanged=rows.filter(x=>x.active&&x.after>x.before).length,dormantChanged=rows.filter(x=>!x.active&&x.after>x.before).length;
  assert(activeChanged>0);
  const stockConsumed=Number(rows[4].after>rows[4].before);
  const stockBefore=a.script.inventory.find(x=>x.id===id).count;
  s.beginFieldRecovery(id);assert.deepEqual(before(),a);
  assert.throws(()=>s.useFieldRecovery(5));assert.deepEqual(before(),a);
  assert.throws(()=>s.selectFieldItemMode('equipment'));assert.deepEqual(before(),a);
  const quote=s.fieldItemMenu.recovery.targets.find(x=>x.slot===slot);
  assert.equal(quote.amount,amount);assert.deepEqual(quote.area,{rows,activeChanged,dormantChanged,stockConsumed});
  const applied=s.useFieldRecovery(slot),b=before();assert.deepEqual(applied,quote);
  const expectedParty=structuredClone(a.party);for(const row of rows)expectedParty.slots[row.slot].hp=row.after;
  const expectedScript=structuredClone(a.script);
  if(stockConsumed){const i=expectedScript.inventory.findIndex(x=>x.id===id);if(--expectedScript.inventory[i].count===0)expectedScript.inventory.splice(i,1);}
  assert.deepEqual(b.party,expectedParty);assert.deepEqual(b.script,expectedScript);
  assert.equal(b.rng,r.cursor);assert.equal(b.frames,a.frames);assert.deepEqual(b.completed,a.completed);
  transactions.push({id,slot,amount,stockBefore,stockAfter:stockBefore-stockConsumed,draw,area:quote.area});
 }
 // Once all active actors are full, no-benefit confirmations must
 // not advance RNG or spend stock, even if dormant registers differ.
 const finalBefore=before();assert(finalBefore.party.slots.filter((x,i)=>i===4||i<finalBefore.party.count).every(x=>x.hp===x.maxHp));
 s.beginFieldRecovery(244);
 assert(s.fieldItemMenu.recovery.targets.every(x=>x.kind==='full'));
 assert.throws(()=>s.useFieldRecovery(4));assert.deepEqual(before(),finalBefore);
 s.cancelFieldRecovery();s.closeFieldItems();
 const end=s.exportCheckpoint();assert.equal(res.restoreCheckpoint(end).exportCheckpoint(),end);
 const final=JSON.parse(end).payload,expected=structuredClone(initial);
 expected.state.chnaParty=final.state.chnaParty;expected.state.randomCursor=final.state.randomCursor;
 expected.script=final.script;expected.state.globals.flags=final.state.globals.flags;expected.completed=final.completed;
 if(expected.state.chnaPresentation)expected.state.chnaPresentation.screenTextStyle=final.state.chnaPresentation.screenTextStyle;
 assert.deepEqual(final,expected);
 // All derived inputs retain the original identity and all nonstock
 // bytes of the decoded payload; no claim of natural acquisition.
 cases.push({label,baseSha256:hash(raw),scene:initial.state.entryId,diagnosticStockAdded:stock,inputSha256:hash(input),
  transactions,tutorial,cancelNoChange:true,fullRejected:true,outputSha256:hash(end),roundtrip:true});
 if(process.argv.includes('--export-local-checkpoint')){fs.writeFileSync(out+'.'+label+'.input.checkpoint',input);fs.writeFileSync(out+'.'+label+'.output.checkpoint',end);}
}
exercise('leader-full',process.argv[3],[{id:244,slot:4}]);
exercise('leader-injured',process.argv[4],[{id:244,slot:0},{id:262,slot:4}]);
exercise('dormant-slot',process.argv[5],[{id:262,slot:4}]);
// Skill135 is an actual learned area healing skill but has no field
// entry bit30, unlike the two observed consumables.
const holy=items.definition(135),skill=catalog.action(holy.fields[4]);
assert.equal(skill.flags>>>0,0xb2080014);assert.equal(skill.flags&0x40000000,0);
assert(!fieldRecoveryDefinition(items,catalog,135));assert(!fieldAreaRecoveryDefinition(items,catalog,135));
const report={scope:'Explicit diagnostic stock added to three real natural checkpoints; original HP, MP, levels, flags, scene and random cursor unchanged. Actual group recovery owner and native physical-slot/last-EBP oracle, not natural acquisition or DOS execution.',singles:singles.length,areas:areas.map(({name,...q})=>q),cases,learnedSkill135:{action:skill.id,flags:skill.flags>>>0,fieldBit:false}};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({areas:report.areas,cases:cases.map(q=>({label:q.label,scene:q.scene,tutorial:q.tutorial,transactions:q.transactions.map(x=>({id:x.id,amount:x.amount,stockBefore:x.stockBefore,stockAfter:x.stockAfter,activeChanged:x.area.activeChanged,dormantChanged:x.area.dormantChanged,rows:x.area.rows.map(r=>[r.slot,r.before,r.after])})),outputSha256:q.outputSha256})),learnedSkill135:report.learnedSkill135}));
