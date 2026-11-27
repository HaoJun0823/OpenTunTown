import type {BattleTwoVictory} from './BattleTwoVictory.js';
import type {BattleCatalog} from '../../../core/battle/BattleCatalog.js';
import {ScriptVM,type ScriptState} from '../../../core/script/ScriptVM.js';
import {inspectScript,type ChapterScripts} from '../../../core/script/ChapterScripts.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import type {RecoveryWalkResources} from './DefeatRecoveryWalk.js';

const eq=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** Native isolated map reconstruction at @34141, ORC 589E4 (third
 * formation lane) and @347C7 follower lane0, followed by actual
 * CHNA2 4C6B..4F8F. Direction, follower 242 and static world reload
 * are explicitly the known Web presentation subset, not DOS memory. */
export function beginBattleTwoVictoryStory(chapters:ReadonlyMap<number,ChapterScripts>,before:ScriptState,
 baseline:SceneScriptSnapshot,victory:BattleTwoVictory,battle:BattleCatalog,res:RecoveryWalkResources){
 const c=chapters.get(2),enc=battle.encounter(2),g=res.grid,f=baseline.recruitedFollower;
 if(!c||baseline.entryId!==202||baseline.preludePhase!=='plot-247'||baseline.temporaryLead||!f||
    f.entityId!==435||victory.slots[0].entityId!==435||victory.slots[4].entityId!==1||
    enc.rawHeader.slice(0,16).join(',')!=='4,6,23456,23728,23728,23456,6,26,5,37,5,18960,20832,22708,24576,26448')
   throw new Error('Unsupported battle2 victory restoration geometry');
 for(const [offset,opcode,args] of [[0x4c67,0x46,[]],[0x4c69,0x48,[]],[0x4c6b,0x52,[435,22672,0]],
    [0x4f63,0xb,[506,1]],[0x4f75,0xb,[507,0]]] as [number,number,number[]][]){
   const q=inspectScript(c,offset,1)[0];if(q.kind!=='command'||q.opcode!==opcode||!eq(q.operands,args))
     throw new Error('Original battle2 victory signature mismatch');
 }
 if(inspectScript(c,0x4f8f,1)[0].kind!=='end')throw new Error('Original battle2 victory terminator mismatch');
 const world=baseline.world.fork(),entry=world.entry(202),edit=world.editHeader(entry.headerOffset);
 for(const e of victory.enemyReset){
   if(!e.type3OnVictory||edit.records[e.sceneEntityIndex!]?.field00!==e.entityId)throw new Error('Missing victory enemy binding');
   edit.records[e.sceneEntityIndex!].field08=3;
 }
 const heroOffset=enc.partyPositions[2],riceOffset=enc.partyPositions[0],player=offsetToTile(g,heroOffset),rice=offsetToTile(g,riceOffset),
    direction=enc.partyDirection,pose=baseline.explicitFrames?.find(x=>x.target===0)?.cursor.frame;
 if(!pose||edit.records[0].field00!==435)throw new Error('Missing victory follower pose');
 const cursor=res.animations.begin(242,direction,pose).cursor,rf=cursor.frame;
 res.validateFrame(rf);
 if(rf.spriteId!==435||rf.tileOffsetX||rf.tileOffsetY)throw new Error('Unsupported victory follower idle geometry');
 const q=victory.slots[0],follower=structuredClone(f);
 Object.assign(follower,{positionOffset:riceOffset,animation:242,delayWord:3,skillSlots:q.skillSlots});
 Object.assign(follower.profile,{hp:q.hp,maxHp:q.maxHp,mp:q.mp,maxMp:q.maxMp,level:q.level,experience:q.experience,
   base:q.base,calculated:q.stats,equipment:q.equipment,actionId:q.actionId,effectMask:q.effectMask});
 const r=edit.records[0];
 Object.assign(r,{field08:17,field10:direction,field11:3,field16:242,field12:381,
   field02:rf.frameWord,signed04:rf.offsetY,signed05:rf.offsetX,field06:rf.footprintWidth*256+rf.footprintHeight});
 edit.prefixValues[0]=riceOffset;
 const occ=markInitialOccupancy(g,world.entry(202));
 if(!probeFootprint(occ,player.x,player.y,3,1).allowed||!probeFootprint(occ,rice.x,rice.y,rf.footprintWidth,rf.footprintHeight).allowed)
   throw new Error('Victory formation footprint blocked');
 // Script VM only carries script/economy fields; grown battle roster is
 // separately represented by BattleTwoVictory (including zero HP).
 const state:ScriptState={money:victory.money,inventory:structuredClone(victory.inventory),flags:before.flags.slice(),
   recordIds:before.recordIds.slice(),variables:before.variables.slice(),audio:structuredClone(before.audio)};
 const vm=new ScriptVM(chapters,{chapter:2,kind:'offset',value:0x4c6b},state,{sceneChapter:2,previewOnly:true,scene:{
   world,entryId:202,previewPlayerId:1,previewPlayerTile:player,playerAnimation:23,playerDirection:direction,
   plot247:follower,plot247AfterVictory:true,animations:res.animations,validateFrame:res.validateFrame,
   cinematic:{camera:{x:enc.rawHeader[9],y:enc.rawHeader[10]},bounds:{x:g.width-40,y:g.height-25},
     initialCursors:[{target:0,cursor,delayWord:3}],movement:{grid:g,leadOffset:heroOffset}}
 }});
 return vm;
}
