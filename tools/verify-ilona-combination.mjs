/** Reproduce batch61 with your own CHS and batch60 field-retreat-boundary V4.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-ilona-combination.mjs <CHS/TunTown> <retreat-boundary-60.json> [ready-61.json] [victory-61.json] [road-61.json]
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





















import {playIlona} from '../.lsk-check/src/compat/campaign/save/IlonaGuessQuest.js';
res.frameSize=res.validateFrame;
const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
const old=JSON.parse(fs.readFileSync(new URL('../docs/validation/batch-72.json',import.meta.url),'utf8')).realCampaign.final;
const json=x=>JSON.parse(JSON.stringify(x)),snap=s=>({...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()});
assert.deepEqual(run.exportCheckpoint,sample);assert.deepEqual(post.state,old.state);assert.deepEqual(json(post.status),old.status);
const rejected=[],portals=[],steps=[],menus=[],events=[];
function unchanged(fn){
 const cp=run.exportCheckpoint,st=post.state,q=post.status,s=snap(post.snapshot);
 const result=fn();assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);
 assert.deepEqual(post.status,q);assert.deepEqual(snap(post.snapshot),s);return result;
}
function reject(label,fn){unchanged(()=>assert.throws(fn));rejected.push(label);}
reject('old 72 grass road remains closed',()=>post.routePortal67(307));
reject('old Ilona menu remains closed',()=>post.playIlona73(192,152,[]));
assert(post.canStartEast73);post.startEast73();
reject('duplicate new stage',()=>post.startEast73());
reject('remote guess',()=>post.playIlona73(192,152,[]));
reject('missing original material for combination',()=>post.combine73());
const original=post.state;
function step(d){
 const before=post.status,from=before.sceneId,profile=post.snapshot.recruitedFollower.profile;
 post.move(d);const q=post.status,to=q.sceneId,e=post.snapshot.world.entry(to),hidden=post.residenceHidden66;
 assert.equal(e.entities.records[0].field00,435);assert.equal(e.entities.records[0].field08,hidden?3:17);
 assert.deepEqual(post.snapshot.recruitedFollower.profile,profile);
 assert.deepEqual(post.state.battle,original.battle);assert.equal(post.state.money,original.money);
 assert.equal(q.east65.sweeps,before.east65.sweeps);
 const item={from,to,d,player:q.player,hidden,followerType:e.entities.records[0].field08};steps.push(item);
 if(q.trace.length)events.push({from,to,trace:q.trace});
 if(from!==to){portals.push(item);assert.equal(post.snapshot.world.entry(from).entities.records[0].field00,0);}
}
function go(dest){
 for(let i=0;i<300&&post.status.sceneId!==dest;i++){const r=post.routePortal67(dest);assert(r.length);step(r[0]);}
 assert.equal(post.status.sceneId,dest);
}
function compare(i){assert.deepEqual(run.exportCheckpoint,JSON.parse(fs.readFileSync(process.argv[i],'utf8')));}
go(307);assert.deepEqual(post.status.player,{x:146,y:22,direction:4,animation:23});
go(340);reject('unreviewed Sam side room',()=>post.routePortal67(355));
go(353);
assert.equal(steps.length,82);
assert.deepEqual(post.ilonaBox73,{slot:7,x:188,y:139,width:32,height:48});
assert.equal(post.snapshot.explicitFrames.find(f=>f.target===7).cursor.frame.spriteId,93);
reject('pointer misses Ilona',()=>post.playIlona73(20,20,[]));
reject('invalid viewport',()=>post.playIlona73(320,150,[]));
reject('invalid original choice index',()=>post.playIlona73(192,152,[2]));
reject('invalid non-integer digit choice',()=>post.playIlona73(192,152,[0,2.5]));
const baseline=post.state,world=snap(post.snapshot),clock=post.status.east63;
const decline=unchanged(()=>playIlona(post.snapshot,post.state,loadGrid(post.snapshot.world.entry(353)),res,192,152,[1]));
assert.equal(decline.kind,'end');assert.equal(decline.won,false);assert.equal(decline.trace.at(-1).offset,0x9169);
assert.deepEqual(decline.state,{...baseline,flags:[...baseline.flags,299].sort((a,b)=>a-b)});
const duplicate=unchanged(()=>post.playIlona73(192,152,[0,0,0]));
assert.equal(duplicate.kind,'choice');assert.equal(duplicate.offset,0x9601);
assert(duplicate.lines.includes('數字不能一樣！'));
const declineAfterGuess=unchanged(()=>playIlona(post.snapshot,post.state,loadGrid(post.snapshot.world.entry(353)),res,192,152,[0,0,1,2,1]));
assert.equal(declineAfterGuess.kind,'end');assert.equal(declineAfterGuess.won,false);
assert.equal(declineAfterGuess.trace.at(-1).offset,0x981d);assert.deepEqual(declineAfterGuess.state.inventory,baseline.inventory);
assert.deepEqual(declineAfterGuess.state.variables.slice(0,5),[1,2,3,0,1]);
const choices=[0,0,1,2,0,3,7,0],expectedMenus=[0x9137,0x9567,0x9601,0x96a3,0x980d,0x9567,0x9601,0x96a3];
for(let i=0;i<choices.length;i++){
 const q=unchanged(()=>post.playIlona73(192,152,choices.slice(0,i)));
 assert.equal(q.kind,'choice');assert.equal(q.offset,expectedMenus[i]);
 if(i===4)assert(q.lines.some(l=>l.includes('你猜123')&&l.includes('0Ａ1Ｂ')));
 menus.push({offset:q.offset,options:q.options,latestLine:q.lines.at(-1)});
}
reject('trailing choice after reward',()=>post.playIlona73(192,152,[...choices,0]));
const result=post.playIlona73(192,152,choices);
assert.deepEqual(result,{kind:'end',won:true});
assert.deepEqual(post.status.east63,clock);assert.deepEqual(snap(post.snapshot),world);
const expected={...baseline,flags:[...baseline.flags,299,901].sort((a,b)=>a-b),
 inventory:[...baseline.inventory,{id:122,count:1}],variables:[4,8,1,3,0,...baseline.variables.slice(5)],
 audio:{current:[3,0,0,0,0,4095,0,0,0,0],saved:[69,0,0,0,0,4095,0,0,0,0]}};
assert.deepEqual(post.state,expected);
assert.equal(post.status.trace.at(-1).offset,0x9918);
assert.equal(post.status.guess73.lines.length,18);
assert.deepEqual(post.status.guess73.menus,expectedMenus);
assert.deepEqual(post.status.guess73.audioCues.map(c=>c.kind),['music-release','channel-stop','channel-stop','channel-stop','channel-play']);
reject('repeat original prize',()=>post.playIlona73(192,152,choices));
compare(4);const prize={operations:run.exportCheckpoint.operations.length,state:post.state,status:post.status};
const recipe=res.combination.match(122,123);
assert.deepEqual(recipe,{offset:329882,first:122,second:123,result:124,firstName:'消毒水',secondName:'阿摩尼亞',resultName:'消毒水炸彈',requiredLevel:5,selectable:true});
reject('recipe below original level threshold',()=>res.combination.combine(post.state.inventory,122,123,4));
const reversed=unchanged(()=>res.combination.combine(post.state.inventory,123,122,6));
const preCombine=post.state;
assert(post.canCombine73);post.combine73();
assert.deepEqual(post.state,{...preCombine,inventory:[{id:323,count:1},{id:331,count:9},{id:124,count:1}]});
assert.deepEqual(post.status.combination73,reversed);
assert.equal(post.status.combination73.creativePointsSpent,0);
assert.deepEqual(snap(post.snapshot),world);assert.deepEqual(post.status.east63,clock);
reject('repeat recipe after consumption',()=>post.combine73());
compare(5);const combined={operations:run.exportCheckpoint.operations.length,state:post.state,status:post.status};
go(354);go(341);compare(6);
assert.equal(steps.length,101);assert.equal(portals.length,5);
assert.deepEqual(portals.map(p=>[p.from,p.to]),[[328,307],[307,340],[340,353],[353,354],[354,341]]);
assert.equal(post.status.east63.calls,old.status.east63.calls+101);
assert.equal(post.status.sceneId,341);assert.deepEqual(post.status.player,{x:130,y:20,direction:2,animation:23});
assert.equal(post.residenceHidden66,false);
assert.deepEqual(post.state.battle,original.battle);assert.deepEqual(post.state.recordIds,[63]);
assert.deepEqual(post.state.flags,[...original.flags,299,901].sort((a,b)=>a-b));
assert.deepEqual(post.state.inventory,combined.state.inventory);
const saved=run.exportCheckpoint,state=post.state,status=post.status,finalWorld=snap(post.snapshot);
assert.equal(saved.operations.length,4924);
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(saved),res);
assert.deepEqual(restored.exportCheckpoint,saved);assert.deepEqual(restored.state,state);
assert.deepEqual(restored.postBattleTwo.status,status);assert.deepEqual(snap(restored.sceneSnapshot),finalWorld);
console.log(JSON.stringify({previousBaselineIdentical:true,rejected,steps,portals,events,menus,decline:{trace:decline.trace},duplicate:{offset:duplicate.offset,lines:duplicate.lines},declineAfterGuess:{trace:declineAfterGuess.trace},prize,combined,final:{operations:saved.operations.length,state,status,roundtrip:true}},null,2));
