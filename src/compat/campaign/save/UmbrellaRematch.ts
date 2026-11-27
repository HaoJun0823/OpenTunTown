import type {CampaignResources} from './ContinuousCampaign.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {ScriptVM,type ScriptState,type VMEvent} from '../../../core/script/ScriptVM.js';
import {calculateEquipment} from '../../../core/item/ItemCatalog.js';
import {BattleRuntime,type BattlePartyInput} from '../../../core/battle/BattleRuntime.js';
import {stepBattleTwoTactics} from '../battle/BattleTwoTactics.js';
import {replayBattleTwoCommands} from './RecoveryBranchCheckpoint.js';
import {projectBattleTwoVictory} from './BattleTwoVictory.js';
import {cloneBattleProgress,POST_BATTLE_TWO_SOURCE} from '../../../core/battle/WebBattleProgress.js';
import type {BattleReplayCommand} from '../../../core/battle/BattleSettlement.js';
import {cloneScriptState} from '../../../core/script/ScriptVM.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import {inspectScript} from '../../../core/script/ChapterScripts.js';

type BattleRequest=Extract<VMEvent,{kind:'battle'}>;
/** Original 247/516 branch: the same encounter2 is requested again.
 * No flag517, reward, enemy removal or battle outcome is inferred. */
export function beginUmbrellaRematch(s:SceneScriptSnapshot,state:ScriptState,res:CampaignResources){
 const p=s.previewPlayerTile!,e=s.world.entry(202),g=res.grid,ch=res.chapters.get(2);
 if(s.entryId!==202||p.x!==57||p.y!==26||!state.flags.includes(516)||state.flags.includes(517)||
    e.entities.records[52].field00!==562||e.entities.records[53].field00!==545||
    e.entities.records[52].field08!==2||e.entities.records[53].field08!==2||
    e.entities.prefixValues[52]!==21712||e.entities.prefixValues[53]!==24520||
    ch?.entryOffset(247)!==0x477d)throw new Error('Original rematch actor/region signature mismatch');
 const follower=s.explicitFrames!.find(f=>f.target===0)!;
 const vm=new ScriptVM(res.chapters,{chapter:2,kind:'index',value:247},state,{sceneChapter:2,previewOnly:true,instructionLimit:4096,scene:{
   world:s.world,entryId:202,previewPlayerId:1,previewPlayerTile:p,playerAnimation:23,playerDirection:s.playerDirection,
   playerFrame:s.explicitFrames!.find(f=>f.target==='player')!.cursor.frame,plot247:s.recruitedFollower!,plot247Rematch:true,
   animations:res.animations,validateFrame:res.validateFrame,
   cinematic:{camera:s.cinematicCamera!,bounds:{x:g.width-40,y:g.height-25},initialCursors:[{...follower,delayWord:s.recruitedFollower!.delayWord}],
     movement:{grid:g,leadOffset:g.dataOffset+4*(p.y*g.width+p.x)}}}});
 let ev=vm.run(),events=0;const dialogues:string[]=[];
 for(;events<512&&(ev.kind==='dialogue'||ev.kind==='wait');events++){
   if(ev.kind==='dialogue')dialogues.push(ev.text);ev=vm.advance();
 }
 if(ev.kind!=='battle'||ev.sceneId!==202||ev.encounterId!==2||ev.returnScript!==0x550c||ev.special||vm.trace.at(-1)?.offset!==0x5225)
   throw new Error('Original umbrella rematch did not reach battle: '+JSON.stringify(ev)+' '+JSON.stringify(vm.trace.slice(-5)));
 const out=vm.sceneSnapshot!,next=out.world.entry(202);
 if(out.transitionCount||out.temporaryLead||next.entities.prefixValues[53]!==23560||
    next.entities.records[52].field08!==4||next.entities.records[53].field08!==2||
    vm.snapshot.flags.includes(517))throw new Error('Unexpected original rematch suspension geometry');
 return {vm,request:ev as BattleRequest,snapshot:out,state:vm.snapshot,trace:vm.trace,dialogues,events,origin:s,originState:cloneScriptState(state)};
}

export type UmbrellaRematch=ReturnType<typeof beginUmbrellaRematch>;
export function rematchParty(r:UmbrellaRematch,equipment:readonly (readonly number[])[],res:CampaignResources):BattlePartyInput{
 const p=r.state.battle!,e=r.snapshot.world.entry(202);
 if(p.source!==POST_BATTLE_TWO_SOURCE||p.completed.join(',')!=='202/1,202/2'||!r.state.flags.includes(516)||r.state.flags.includes(517)||
    r.request.encounterId!==2||r.request.returnScript!==0x550c||r.snapshot.entryId!==202||
    e.entities.records[52].field00!==562||e.entities.records[53].field00!==545||
    e.entities.records[52].field08!==4||e.entities.records[53].field08!==2||
    equipment.length!==5||equipment[4][0]!==155||p.slots.some((s,i)=>s.active!==(i===0||i===4)||s.entityId!==[435,0,0,0,1][i]))
   throw new Error('Original rematch requires the upgraded weapon equipped and actual suspended party');
 const input:BattlePartyInput={party:[{id:1}],followers:[{entityId:435}],
   entities:[{id:435,type:2},...Array.from({length:4},()=>({id:0,type:3}))],combatProfiles:[],equipmentSlots:[],rngCursor:p.rngCursor,
   inventory:r.state.inventory.map(i=>({...i}))};
 for(const s of p.slots){
   const eq=equipment[s.slot],calc=calculateEquipment(res.items,s.base,eq);
   input.combatProfiles.push({slot:s.slot,hp:s.hp,maxHp:s.maxHp,shownHp:s.hp,mp:s.mp,maxMp:s.maxMp,gauge:0,gaugeCap:999,
     actionParameter:s.level,evadeWord:0,runtimeFlags:0,persistentFlags:0,effectMarker:s.experience});
   input.equipmentSlots.push({slot:s.slot,equipment:[...eq],base:[...s.base],calculated:calc.stats,actionId:calc.actionId,effectMask:calc.effectMask});
 }
 return input;
}
export function guideUmbrellaRematch(r:UmbrellaRematch,equipment:readonly (readonly number[])[],res:CampaignResources){
 const battle=res.battleCatalog,stream=res.randomStream;
 if(!battle||!stream)throw new Error('Missing original encounter resources');
 const seed=rematchParty(r,equipment,res),run=new BattleRuntime(battle,battle.encounter(2),r.snapshot.world.entry(202),seed,stream);
 const actions=[];
 for(let i=0;i<128&&!run.snapshot.outcome;i++)actions.push(stepBattleTwoTactics(run,res.items));
 const status=run.snapshot;
 if(status.outcome!==2||status.party.filter(a=>a.active).some(a=>a.hp===0||a.entityType===3))
   throw new Error('Rematch guide did not achieve supported dual-survivor victory; no outcome committed: '+JSON.stringify({outcome:status.outcome,actions:status.actions,hp:status.party.map(a=>a.hp),bag:status.inventory}));
 const result=run.settlement();
 if(!result.replayCommands)throw new Error('Original action journal unavailable');
 return {commands:result.replayCommands,actions,status};
}
/** Re-execute the action journal, verify the original 46/48 boundary,
 * reconstruct the same encounter formation, then run the actual suffix
 * 522F..550A. Only commit after the genuine 517 instruction and @@. */
export function finishUmbrellaRematch(r:UmbrellaRematch,equipment:readonly (readonly number[])[],skills:readonly (readonly number[])[],
 commands:readonly BattleReplayCommand[],res:CampaignResources){
 const battle=res.battleCatalog,stream=res.randomStream;
 if(!battle||!stream)throw new Error('Missing original rematch resources');
 const seed=rematchParty(r,equipment,res),actual=replayBattleTwoCommands(commands,battle,r.snapshot.world.entry(202),seed,stream,res.items,2);
 const report=projectBattleTwoVictory(r.state,actual,battle,res.items,equipment,skills,true);
 if(report.slots.some(s=>s.active&&!s.hp)||report.reward.survivors!==2)throw new Error('Mixed-survivor rematch victory not supported');
 const c=res.chapters.get(2)!;
 for(const [offset,opcode,args] of [[0x5225,0x1f,[2,0x550c]],[0x522b,0x46,[]],[0x522d,0x48,[]],[0x522f,0x2a,[4,0,0,0,0,4095,0,0,0,0]],
    [0x54f0,0x15,[400,12,435,381]],[0x54fa,0x15,[162,32776,10,16]],[0x5504,0x0b,[517,1]]] as [number,number,number[]][]){
   const q=inspectScript(c,offset,1)[0];if(q.kind!=='command'||q.opcode!==opcode||JSON.stringify(q.operands)!==JSON.stringify(args))
     throw new Error('Original rematch victory signature mismatch at '+offset.toString(16));
 }
 if(inspectScript(c,0x550a,1)[0].kind!=='end')throw new Error('Original rematch terminator missing');
 // Resume a fresh isolated actual prelude (never consume the held VM
 // on failure). 46/48 currently stop at numeric preview; use the same
 // verified Web reconstruction as batch48, not raw DOS memory.
 const verification=beginUmbrellaRematch(r.origin,r.originState,res),preview=verification.vm;
 // All validation above occurs before the held request is consumed.
 // Use original opcode execution on a separate reconstruction below.
 const enc=battle.encounter(2),g=res.grid,world=r.snapshot.world.fork(),edit=world.editHeader(58358);
 if(enc.rawHeader.slice(0,16).join(',')!=='4,6,23456,23728,23728,23456,6,26,5,37,5,18960,20832,22708,24576,26448')
   throw new Error('Original rematch restoration formation mismatch');
 for(const e of report.enemyReset){
   if(!e.type3OnVictory||edit.records[e.sceneEntityIndex!]?.field00!==e.entityId)throw new Error('Rematch enemy binding mismatch');
   edit.records[e.sceneEntityIndex!].field08=3;
 }
 const heroOffset=enc.partyPositions[2],riceOffset=enc.partyPositions[0],player=offsetToTile(g,heroOffset),rice=offsetToTile(g,riceOffset),direction=enc.partyDirection;
 const old=r.snapshot.explicitFrames!.find(f=>f.target===0)!.cursor.frame,cursor=res.animations.begin(242,direction,old).cursor,rf=cursor.frame;
 res.validateFrame(rf);
 if(rf.spriteId!==435||rf.tileOffsetX||rf.tileOffsetY)throw new Error('Unsupported rematch follower pose');
 const f=structuredClone(r.snapshot.recruitedFollower!),q=report.slots[0];
 Object.assign(f,{positionOffset:riceOffset,animation:242,delayWord:3,skillSlots:q.skillSlots});
 Object.assign(f.profile,{hp:q.hp,maxHp:q.maxHp,mp:q.mp,maxMp:q.maxMp,level:q.level,experience:q.experience,base:q.base,
   equipment:q.equipment,calculated:q.stats,actionId:q.actionId,effectMask:q.effectMask});
 Object.assign(edit.records[0],{field08:17,field10:direction,field11:3,field16:242,field12:381,
   field02:rf.frameWord,signed04:rf.offsetY,signed05:rf.offsetX,field06:rf.footprintWidth*256+rf.footprintHeight});
 edit.prefixValues[0]=riceOffset;
 const occ=markInitialOccupancy(g,world.entry(202));
 if(!probeFootprint(occ,player.x,player.y,3,1).allowed||!probeFootprint(occ,rice.x,rice.y,rf.footprintWidth,rf.footprintHeight).allowed)
   throw new Error('Rematch formation blocked');
 const state=cloneScriptState({...r.state,money:report.money,inventory:report.inventory,battle:cloneBattleProgress({
   source:POST_BATTLE_TWO_SOURCE,completed:report.completed,rngCursor:report.rngCursor,creativePoints:report.creativePoints,slots:report.slots})});
 const vm=new ScriptVM(res.chapters,{chapter:2,kind:'offset',value:0x522f},state,{sceneChapter:2,previewOnly:true,instructionLimit:4096,scene:{
   world,entryId:202,previewPlayerId:1,previewPlayerTile:player,playerAnimation:23,playerDirection:direction,
   plot247:f,plot247Rematch:true,plot247AfterVictory:true,plot247RematchAfterVictory:true,animations:res.animations,validateFrame:res.validateFrame,
   cinematic:{camera:{x:enc.rawHeader[9],y:enc.rawHeader[10]},bounds:{x:g.width-40,y:g.height-25},
      initialCursors:[{target:0,cursor,delayWord:3}],movement:{grid:g,leadOffset:heroOffset}}
 }});
 let ev=vm.run(),events=0;const dialogues:string[]=[];
 for(;events<512&&(ev.kind==='dialogue'||ev.kind==='wait');events++){
   if(ev.kind==='dialogue')dialogues.push(ev.text);ev=vm.advance();
 }
 if(ev.kind!=='end'||vm.trace.at(-1)?.offset!==0x550a)throw new Error('Original rematch suffix stopped: '+JSON.stringify(ev)+' '+JSON.stringify(vm.trace.slice(-5)));
 const out=vm.sceneSnapshot!,expected=cloneScriptState(state);
 expected.flags.push(517);expected.flags.sort((a,b)=>a-b);expected.audio={current:[4,0,0,0,0,4095,0,0,0,0],saved:state.audio!.current.slice()};
 const end=out.world.entry(202),remote=out.world.entry(out.world.catalog.entryForHeader(out.world.catalog.headerForSelector(162)).id);
 if(JSON.stringify(ev.state)!==JSON.stringify(expected)||end.entities.prefixValues[0]!==22672||
    end.entities.records[0].field12!==381||end.entities.records[0].field16!==242||end.entities.records.slice(52,54).some(x=>x.field08!==3)||
    !remote.entities.records.some(x=>x.field00===10&&x.field08===16)||out.playerAnimation!==23||out.transitionCount||out.temporaryLead)
   throw new Error('Original rematch suffix terminal state mismatch');
 // At this point the actual outcome and original suffix have both been
 // verified; execute 46/48 in the original suspended VM for trace.
 const boundary=preview.resumeBattlePreview(verification.request,actual);
 if(boundary.kind!=='stopped'||preview.trace.at(-1)?.offset!==0x522d||!boundary.reason.includes('0x48'))
   throw new Error('Original rematch reward boundary mismatch');
 const final={...out,preludePhase:'campaign' as const,captions:[],sounds:[],audioCues:[],cinematicPaths:[]};
 return {state:ev.state,snapshot:final,trace:[...preview.trace,...vm.trace],dialogues,events,report,settlement:actual};
}
