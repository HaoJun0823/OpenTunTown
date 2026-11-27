/** Reproduce batch61 with your own CHS and batch60 field-retreat-boundary V4.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-museum-chick-quest.mjs <CHS/TunTown> <retreat-boundary-60.json> [ready-61.json] [victory-61.json] [road-61.json]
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



















import {museumInteraction} from '../.lsk-check/src/compat/campaign/save/MuseumPointer.js';
res.frameSize=res.validateFrame;
const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
const old=JSON.parse(fs.readFileSync(new URL('../docs/validation/batch-70.json',import.meta.url),'utf8')).realCampaign.final;
const json=x=>JSON.parse(JSON.stringify(x)),snap=s=>({...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()});
assert.deepEqual(run.exportCheckpoint,sample);assert.deepEqual(post.state,old.state);assert.deepEqual(json(post.status),old.status);
const rejected=[],portals=[],steps=[],talks=[],menus=[];
function unchanged(fn){
 const cp=run.exportCheckpoint,st=post.state,q=post.status,s=snap(post.snapshot);
 const result=fn();
 assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);
 assert.deepEqual(post.status,q);assert.deepEqual(snap(post.snapshot),s);return result;
}
function reject(label,fn){unchanged(()=>assert.throws(fn));rejected.push(label);}
reject('old museum portal remains closed',()=>post.routePortal67(329));
reject('old museum pointer remains closed',()=>post.clickMuseum71(239,135));
assert(post.canStartEast71);post.startEast71();
reject('duplicate activation',()=>post.startEast71());
reject('remote museum pointer',()=>post.clickMuseum71(175,145,0));
const original=post.state;
function step(d){
 const before=post.status,from=before.sceneId,profile=post.snapshot.recruitedFollower.profile;
 post.move(d);const q=post.status,to=q.sceneId,e=post.snapshot.world.entry(to),hidden=post.residenceHidden66;
 assert.equal(e.entities.records[0].field00,435);assert.equal(e.entities.records[0].field08,hidden?3:17);
 assert.deepEqual(post.snapshot.recruitedFollower.profile,profile);assert.deepEqual(post.state.battle,original.battle);
 assert.deepEqual(post.state.inventory,original.inventory);assert.equal(post.state.money,original.money);
 if(before.sceneId!==328&&hidden)assert.equal(q.east65.sweeps,before.east65.sweeps);
 const item={from,to,d,player:q.player,hidden,followerType:e.entities.records[0].field08};steps.push(item);
 if(from!==to){portals.push(item);assert.equal(post.snapshot.world.entry(from).entities.records[0].field00,0);}
}
function go(dest){
 for(let i=0;i<300&&post.status.sceneId!==dest;i++){const r=post.routePortal67(dest);assert(r.length);step(r[0]);}
 assert.equal(post.status.sceneId,dest);
}
function compare(i){assert.deepEqual(run.exportCheckpoint,JSON.parse(fs.readFileSync(process.argv[i],'utf8')));}
go(330);go(332);go(329);
const boxes=post.museumBoxes71;
assert.deepEqual(boxes,[{slot:6,x:214,y:115,width:40,height:64},{slot:7,x:196,y:115,width:32,height:64},{slot:10,x:178,y:130,width:32,height:48}]);
assert.deepEqual(post.snapshot.explicitFrames.filter(f=>[6,7,10].includes(f.target)).map(f=>[f.target,f.cursor.frame.spriteId]),[[6,370],[7,1039],[10,65]]);
reject('pointer misses all original actors',()=>post.clickMuseum71(20,20));
reject('invalid native coordinate',()=>post.clickMuseum71(320,135));
reject('president has no choice',()=>post.clickMuseum71(239,135,0));
function talk(x,y,c,slot,chapter,end,count,flags,records=[]){
 const before=post.state,p=post.status.player,world=post.snapshot.world.fork(),clock=post.status.east63;
 const expected={...before,flags:[...before.flags,...flags].sort((a,b)=>a-b),recordIds:[...before.recordIds,...records]};
 if(records.includes(125))world.editHeader(117892).records[15].field08=0;
 const q=post.clickMuseum71(x,y,c);assert.equal(q.kind,'end');
 assert.deepEqual(post.status.player,p);assert.deepEqual(post.status.east63,clock);assert.deepEqual(post.state,expected);
 assert.deepEqual(post.snapshot.world.exportEdits(),world.exportEdits());
 assert.equal(post.status.trace.at(-1).chapter,chapter);assert.equal(post.status.trace.at(-1).offset,end);
 const record=post.status.museum71Talks.at(-1);assert.equal(record.slot,slot);assert.equal(record.lines.length,count);
 talks.push({record,trace:post.status.trace});
}
function menu(x,y,slot,targets){
 const q=unchanged(()=>post.clickMuseum71(x,y));assert.equal(q.kind,'choice');assert.equal(q.slot,slot);
 assert.deepEqual(q.options.map(o=>o.target),targets);menus.push(q);
}
talk(239,135,undefined,6,4,0x57f8,3,[813]);
reject('president next branch not yet reviewed',()=>post.clickMuseum71(239,135));
menu(195,122,7,[0x5a92,0x5aea]);
reject('unreviewed purchase price',()=>post.clickMuseum71(195,122,0));
talk(195,122,1,7,4,0x5aea,2,[]);
menu(175,145,10,[0x8ec1,0x8ebf]);
reject('invalid quest choice',()=>post.clickMuseum71(175,145,2));
const decline=unchanged(()=>museumInteraction(post.snapshot,post.state,loadGrid(catalog.entry(329)),res,175,145,1));
assert.equal(decline.kind,'end');assert.equal(decline.trace.at(-1).offset,0x8ebf);
assert.deepEqual(decline.state,post.state);assert.deepEqual(decline.world.exportEdits(),post.snapshot.world.exportEdits());
const chickBefore=post.snapshot.world.entry(306).entities.records[15];
assert.equal(chickBefore.field08,3);
talk(175,145,0,10,2,0x8ed9,4,[713],[125]);
const chickAfter=post.snapshot.world.entry(306).entities.records[15];
assert.deepEqual(chickAfter,{...chickBefore,field08:0});assert.equal(chickAfter.field00,438);
assert.equal(chickAfter.field12,500);assert.equal(chickAfter.field14,33082);
reject('unreviewed lost chick followup',()=>post.clickMuseum71(175,145,0));
compare(4);const quest={operations:run.exportCheckpoint.operations.length,status:post.status,state:post.state,chickBefore,chickAfter};
go(331);go(263);
reject('unreviewed rear-room shortcut',()=>post.routePortal67(328));
go(264);compare(5);
const rooms={operations:run.exportCheckpoint.operations.length,status:post.status,state:post.state};
go(328);compare(6);
assert.equal(steps.length,68);assert.equal(portals.length,7);
assert.deepEqual(portals.map(p=>[p.from,p.to]),[[305,330],[330,332],[332,329],[329,331],[331,263],[263,264],[264,328]]);
assert.equal(post.status.east63.calls,old.status.east63.calls+68);
assert.deepEqual(post.status.player,{x:39,y:17,direction:2,animation:23});assert.equal(post.status.sceneId,328);
assert(!post.residenceHidden66);
assert.deepEqual(post.state,{...original,flags:[...original.flags,713,813].sort((a,b)=>a-b),recordIds:[63,125]});
const saved=run.exportCheckpoint,state=post.state,status=post.status,world=snap(post.snapshot);
assert.equal(saved.operations.length,4689);
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(saved),res);
assert.deepEqual(restored.exportCheckpoint,saved);assert.deepEqual(restored.state,state);
assert.deepEqual(restored.postBattleTwo.status,status);assert.deepEqual(snap(restored.sceneSnapshot),world);
console.log(JSON.stringify({previousBaselineIdentical:true,rejected,boxes,steps,portals,menus,talks,decline:{trace:decline.trace,stateUnchanged:true},quest,rooms,final:{operations:saved.operations.length,status,state,roundtrip:true}},null,2));
