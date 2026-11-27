/** Reproduce batch61 with your own CHS and batch60 field-retreat-boundary V4.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-east-recovery.mjs <CHS/TunTown> <retreat-boundary-60.json> [ready-61.json] [victory-61.json] [road-61.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {ContinuousCampaign} from '../.lsk-check/src/compat/campaign/save/ContinuousCampaign.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {RiceBehaviorProgram} from '../.lsk-check/src/compat/campaign/scene/MapBehavior.js';
import {ChapterScripts} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {PdaDevelopmentCatalog} from '../.lsk-check/src/core/item/PdaDevelopment.js';
import {PdaCombinationCatalog} from '../.lsk-check/src/core/item/PdaCombination.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const sample=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const catalog=new SceneCatalog(read('MAPA.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const cache=new Map(),loadGrid=e=>{if(!cache.has(e.headerOffset))cache.set(e.headerOffset,loadSceneMap(maps,e).grid);return cache.get(e.headerOffset);};
const animations=new AnimationCatalog(read('MAPZ.EXE')),items=new ItemCatalog(read('MAPZ.EXE')),battleCatalog=new BattleCatalog(read('ORC.EXE'));
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
const checkedFrames=new Map(),groups=new Map();
const res={source:sample.source,catalog,grid:loadGrid(catalog.entry(202)),loadGrid,wideExploration:true,baseApproach:true,baseReturn:true,baseExit:true,plot247:true,
 npcInteraction:true,discoveryInteraction:true,equipmentInteraction:true,animations,items,battleCatalog,growth:battleCatalog.growth(),chapters,program:new RiceBehaviorProgram(read('MAPW.EXE')),
 randomStream:readRandomStream(read('TunTown.EXE')),development:new PdaDevelopmentCatalog(read('TunTown.EXE'),items),combination:new PdaCombinationCatalog(read('MAPZ.EXE'),items),
 trainingMovie:read('MVE/V0004.LSK'),validateFrame:f=>{const k=f.spriteId+':'+f.frameIndex;if(!checkedFrames.has(k)){if(!groups.has(f.spriteId))groups.set(f.spriteId,new SpriteArchive(wsk.decode(f.spriteId)));checkedFrames.set(k,groups.get(f.spriteId).frame(f.frameIndex));}return checkedFrames.get(k);}};











const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
const old=JSON.parse(fs.readFileSync(new URL('../docs/validation/batch-62.json',import.meta.url),'utf8')).realCampaign.final;
const json=x=>JSON.parse(JSON.stringify(x)),snap=s=>({...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()});
assert.deepEqual(run.exportCheckpoint,sample);assert.deepEqual(post.state,old.state);assert.deepEqual(json(post.status),old.status);
const rejected=[],hits=[];
function reject(label,fn){
 const cp=run.exportCheckpoint,st=post.state,q=post.status,s=snap(post.snapshot);
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);assert.deepEqual(post.status,q);
 assert.deepEqual(snap(post.snapshot),s);rejected.push(label);
}
reject('old east boundary remains closed',()=>post.move(4));
reject('clock not activated',()=>post.waitEast63(180));
assert(post.canStartEast63);post.startEast63();
assert.deepEqual(post.status.east63.clock,{hour:10,minute:10,subtick:0,elapsedHours:2,elapsedMinutes:22,elapsedSubtick:0,control:4});
reject('duplicate clock activation',()=>post.startEast63());
reject('invalid wait count',()=>post.waitEast63(0));
reject('too many counter updates',()=>post.waitEast63(3601));
const original=post.state,position=post.status.player;
post.guideRecoverEast63();
assert.deepEqual(post.status.player,position);
const recovered=post.status.east63;
assert.equal(recovered.calls,1620);assert.equal(recovered.pulses.length,9);assert.equal(recovered.clock.hour,11);assert.equal(recovered.clock.minute,40);
assert(recovered.pulses.every(p=>p.kind==='day-recovery'&&p.amount===3));
assert.deepEqual(post.state.battle.slots.filter(s=>s.active).map(s=>[s.hp,s.mp,s.experience]),[[28,10,48],[31,15,48]]);
assert.deepEqual(post.state,{...original,battle:{...original.battle,slots:post.state.battle.slots}});
assert(!post.canRecoverEast63);reject('cannot guide recovery when full',()=>post.guideRecoverEast63());
const route=post.routeEast63;
assert.equal(route.length,18);
for(const d of route){post.move(d);if(post.status.trace.length)hits.push({player:post.status.player,trace:post.status.trace});}
assert.deepEqual(post.status.player,{x:128,y:20,direction:4,animation:23});
assert.equal(post.status.east63.calls,1638);assert.equal(post.status.east63.clock.minute,41);
assert(post.state.flags.includes(702));assert(!post.state.flags.includes(701));
assert(hits.some(h=>h.trace.at(-1).offset===0x8ddd));assert(hits.some(h=>h.trace.at(-1).offset===0x8d5d));assert(hits.some(h=>h.trace.at(-1).offset===0x8d6f));
assert.deepEqual(run.exportCheckpoint,JSON.parse(fs.readFileSync(process.argv[4],'utf8')));
reject('unreviewed west boundary',()=>post.move(4));
const preSupply=post.state,quote=post.pda.products.find(q=>q.product.row===2);
assert.equal(quote.price,0);assert(quote.repeated);assert.equal(quote.product.id,331);
post.supplyEast63();
assert.equal(post.state.money,239);assert.deepEqual(post.state.battle,preSupply.battle);
assert.equal(post.state.inventory.find(q=>q.id===331).count,12);
const saved=run.exportCheckpoint,status=post.status,state=post.state,world=snap(post.snapshot);
assert.equal(saved.operations.length,3718);
if(process.argv[5])fs.writeFileSync(process.argv[5],JSON.stringify(saved,null,2));
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(saved),res),p=restored.postBattleTwo;
assert.deepEqual(restored.exportCheckpoint,saved);assert.deepEqual(restored.state,state);assert.deepEqual(p.status,status);assert.deepEqual(snap(restored.sceneSnapshot),world);
const reverse=[];
for(let i=0;i<9;i++){
 p.move(6);if(p.status.trace.length)reverse.push({player:p.status.player,trace:p.status.trace,captions:p.snapshot.captions});
}
assert(reverse.some(h=>h.trace.some(t=>t.opcode===35)&&h.trace.at(-1).offset===0x8d5d));
assert(p.state.flags.includes(701));
for(let i=0;i<9;i++)p.move(4);
assert(!p.state.flags.includes(701));assert(!p.snapshot.captions.some(c=>c.entityId===316));
console.log(JSON.stringify({previousBaselineIdentical:true,rejected,hits,reverse,original,recovered,quote,final:{operations:saved.operations.length,status,state,roundtrip:true}},null,2));
