import {prepareIlona,ilonaBox,playIlona} from './IlonaGuessQuest.js';
import {initialChickRun,chickActive,advanceChick,type ChickRun} from '../scene/ChickRuntime.js';
import {chickPointerBoxes,captureChick,returnChick} from './ChickQuest.js';
import {prepareMuseumPointer,museumBoxes,museumInteraction} from './MuseumPointer.js';
import {prepareShedPointer,shedPointerBoxes,clickShedPointer} from './PigShedPointer.js';
import {initializeHansen,advanceHansen,type HansenRun} from '../scene/HansenResidentRuntime.js';
import {tickWorldRecovery} from '../../../core/time/WorldRecoveryClock.js';
import {REVIEWED_RESIDENTS,HANSEN_RESIDENTS,residentAllowed,residentAdjacent,planResidentApproach,runReviewedResident,type ResidentRule} from './ReviewedResident.js';
import {initializeDucks,advanceDucks,nearbyDucks,type DuckRun} from '../scene/AmbientDuckRuntime.js';
import {previewBalloonSkill} from './BalloonSkillPreview.js';
import {advanceCampaignWorldTime,type CampaignWorldTime} from './CampaignWorldTime.js';
import {finishFieldVictory,guideFieldVictory,guideEastVictory} from './FieldVictory.js';
import {replayOrdinaryPrefix} from '../../../core/battle/OrdinaryBattleJournal.js';
import {FIELD_CONTACT_BINDINGS,EAST_CONTACT_BINDINGS,fieldContactResources,beginFieldEncounter,createFieldBattle,guideFieldRoll,type FieldEncounter} from './FieldEncounter.js';
import {initializeContactActors,advanceContactActors,contactBump,reconcileContactBehavior,type ContactRun} from '../scene/ContactActorRuntime.js';
import {FIELD_ROAD_POLICIES,FIELD_WEST_POLICIES,FIELD_FAR_WEST_POLICIES,FIELD_EXIT_POLICIES,EAST_ROAD_POLICIES,EAST_CONTACT_ROAD_POLICIES,EAST_AMBIENT_ROAD_POLICIES,EAST_RESIDENCE_POLICIES,EAST_NEIGHBOR_POLICIES,EAST_HANSEN_POLICIES,EAST_RESIDENT_RUNTIME_POLICIES,EAST_POINTER_POLICIES,MUSEUM_POLICIES,CHICK_POLICIES,GUESS_POLICIES,roadPosition,roadPolicy} from './ReviewedRoad.js';
import {moveReviewedRoad,planReviewedRoad} from './ReviewedRoad.js';
import {guideBaiMeiVictory,finishBaiMeiVictory} from './BaiMeiVictory.js';
import {prepareBaiMeiDefeat,guideBaiMeiDefeat,recoverBaiMeiPulse,type BaiMeiDefeat} from './BaiMeiDefeat.js';
import {beginBaiMeiDuel,createDuelPreview} from './BaiMeiDuel.js';
import {prepareRiceTraining,finishRiceTraining,trainingArchiveIdentity} from './RiceTraining.js';
import type {MoviePlayback} from '../../../core/graphics/MoviePlayback.js';
import type {BattleReplayCommand} from '../../../core/battle/BattleSettlement.js';
import {beginUmbrellaRematch,guideUmbrellaRematch,finishUmbrellaRematch} from './UmbrellaRematch.js';
import {advanceUmbrellaClock,umbrellaElapsed,umbrellaReady,runUmbrellaUpgrade} from './UmbrellaUpgrade.js';
import {advanceToRecoveryPulse,type WorldRecoveryClock} from '../../../core/time/WorldRecoveryClock.js';
import {labPosition,labEntered,labHitAllowed,labDoorDirection,openLabDoor,runLabRegion,planLabRoute,labTalkApproach,trainingApproach,planTrainingRoute,planDuelReturnRoute} from './LabRoute.js';
import {runRoadPlot} from './RoadPlot.js';
import {beginPigHuntRun,advancePigHunt,pigBump,capturePig,huntElapsed,huntExpired,huntPigLocations,type PigHuntRun} from './PigHuntRuntime.js';
import {canReportPigHunt,reportPigHunt} from './PigHuntReturn.js';
import {transferCampaignParty} from './CampaignExploration.js';
import {pigHuntApproach,runPigHuntStart} from './PigHuntStart.js';
import type {ElapsedTaskClock} from '../../../core/time/ElapsedTaskClock.js';
import {POST_BATTLE_TWO_SOURCE,cloneBattleProgress,type ProgressSlot} from '../../../core/battle/WebBattleProgress.js';
import type {BattleTwoVictory} from './BattleTwoVictory.js';
import type {BattleTwoVictoryCheckpoint} from './RecoveryBranchCheckpoint.js';
import type {CampaignResources} from './ContinuousCampaign.js';
import type {DevelopmentState} from '../../../core/item/PdaDevelopment.js';
import type {PathDirection} from '../../../core/scene/CinematicPath.js';
import {RiceBehaviorRehearsal} from '../scene/RiceBehaviorRehearsal.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {readSceneTriggers,enteredTriggers} from '../../../core/scene/SceneTriggers.js';
import {inspectSimpleDiscovery} from '../../../core/item/DiscoveryProgram.js';
import {CampaignScriptSession} from './CampaignScriptSession.js';
import {ScriptVM,cloneScriptState,type ScriptState,type ScriptTrace} from '../../../core/script/ScriptVM.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {exchangeInventory} from '../../../core/item/InventoryExchange.js';
import {restoreCameraAt} from '../../../core/save/BattleRestoreMap.js';
import {calculateEquipment} from '../../../core/item/ItemCatalog.js';
import {equipmentCandidates,projectEquipmentExchange} from '../../../core/item/EquipmentExchange.js';

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const copy=(s:SceneScriptSnapshot):SceneScriptSnapshot=>({...structuredClone({...s,world:undefined}),world:s.world.fork()});
const directions={0:[0,-1],2:[0,1],4:[-1,0],6:[1,0]} as const;
const within=(p:{x:number;y:number},scene=202)=>scene===222?p.x>=280&&p.x<=291&&p.y>=25&&p.y<=28:p.x>=1&&p.x<=110&&p.y>=20&&p.y<=28;
const apple={header:58358,slot:73,reference:876,itemId:323,x:43,y:25} as const;
export const V4_OPERATION_LIMIT=8192;
export type PostBattleTwoOperation={kind:'move';direction:PathDirection}|{kind:'search';slot:73}|
 {kind:'allocate';group:number;amount:number}|{kind:'manufacture';row:number;quantity:number}|
 {kind:'equip';actor:0|4;slot:number;id:number}|{kind:'hunt';choice:0|1}|{kind:'road';east:boolean}|{kind:'hunt51-start'}|{kind:'hunt51-wait';calls:number}|{kind:'hunt51-report'}|{kind:'road52-start'}|{kind:'lab53-start'}|{kind:'lab53-door'}|{kind:'lab53-talk'}|{kind:'lab53-wait';calls:number}|{kind:'return54-start'}|{kind:'rematch54-victory';commands:BattleReplayCommand[]}|{kind:'training55-start'}|{kind:'training55-complete';archive:string}|{kind:'duel56-start'}|{kind:'duel57-defeat';commands:BattleReplayCommand[]}|{kind:'duel57-pulse'}|{kind:'duel57-recover'}|{kind:'duel58-start'}|{kind:'duel58-victory';commands:BattleReplayCommand[]}|{kind:'field59-start'}|{kind:'field60-start'}|{kind:'field60-wait';calls:number}|{kind:'field60-actions';commands:BattleReplayCommand[]}|{kind:'field61-start'}|{kind:'field61-victory'}|{kind:'field62-start'}|{kind:'field62-victory'}|{kind:'field62-west'}|{kind:'east63-start'}|{kind:'east63-wait';calls:number}|{kind:'east64-start'}|{kind:'east64-victory'}|{kind:'east65-start'}|{kind:'east65-talk';slot:number}|{kind:'east66-start'}|{kind:'east66-hermit'}|{kind:'east67-start'}|{kind:'east67-resident';key:ResidentRule['key']}|{kind:'east68-start'}|{kind:'east69-start'}|{kind:'east70-start'}|{kind:'east70-click';x:number;y:number}|{kind:'east71-start'}|{kind:'east71-click';x:number;y:number;choice?:number}|{kind:'east72-start'}|{kind:'east72-capture';x:number;y:number}|{kind:'east72-return';x:number;y:number}|{kind:'east73-start'}|{kind:'east73-guess';x:number;y:number;choices:number[]}|{kind:'east73-combine'};
export interface PostBattleTwoCheckpoint{
 format:'OpenTunTown-checkpoint';version:4;stage:'after-battle-2';source:string;
 victory:BattleTwoVictoryCheckpoint;operations:PostBattleTwoOperation[];
}
/** A committed Web campaign derived from a replay-verified first victory
 * at 202/2. V4 deliberately stores operations rather than trusted terminal
 * money, stats or MAPA edits. Only the dual-survivor scope is opened. */
export class PostBattleTwoCampaign{
 private current:SceneScriptSnapshot;
 private scriptState:ScriptState;
 private development?:DevelopmentState;
 private operations:PostBattleTwoOperation[]=[];
 private trace:ScriptTrace[]=[];
 private walked=0;
 private transfers=0;
 private ticks=0;
 private note='第二战胜利已提交。';
 private huntClock?:ElapsedTaskClock;
 private huntLines:string[]=[];
 private huntRun?:PigHuntRun;
 private huntResult?:'success'|'expired';
 private road52=false;
 private lab53=false;
 private return54=false;
 private training55=false;
 private duel56=false;
 private duelReady?:ReturnType<typeof beginBaiMeiDuel>;
 private duelLoss?:BaiMeiDefeat;
 private duelRecovered=false;
 private duel58=false;
 private field59=false;
 private fieldActors?:ContactRun;
 private fieldEncounter?:FieldEncounter;
 private fieldBattleCommands:BattleReplayCommand[]=[];
 private field61=false;
 private lastRecoveryClock?:WorldRecoveryClock;
 private east63?:CampaignWorldTime;
 private east64=false;
 private east65?:DuckRun;
 private east65Lines:string[]=[];
 private east66=false;
 private east67=false;
 private east68=false;
 private east69?:HansenRun;
 private east70=false;
 private east71=false;
 private east73=false;
 private guess73?:{won:boolean;lines:string[];choices:number[];menus:number[];audioCues:unknown[]};
 private combination73?:ReturnType<NonNullable<CampaignResources['combination']>['combine']>;
 private east72?:ChickRun;
 private east72Reward?:{lines:string[];audioCues:unknown[]};
 private museum71Talks:{slot:number;x:number;y:number;choice?:number;lines:string[]}[]=[];
 private pig70Talks:{slot:number;x:number;y:number;lines:string[]}[]=[];
 private east67Talks:{key:ResidentRule['key'];lines:string[]}[]=[];
 private hermit66Lines:string[]=[];
 private east64Won?:NonNullable<PostBattleTwoCampaign['field61Won']>;
 private field62=false;
 private field62West=false;
 private field62Wins:NonNullable<PostBattleTwoCampaign['field61Won']>[]=[];
 private field61Won?:{settlement:ReturnType<typeof finishFieldVictory>['settlement'];withdrawals:unknown[];consumedBandages:number};

 private duelWon?:{actions:number;consumedBandages:number;dialogues:string[];events:number};
 private trainingDone?:{frames:number;events:number;dialogues:string[]};
 private rematch54?:ReturnType<typeof beginUmbrellaRematch>;
 private rematchDone?:{lines:string[];events:number;actions:number;consumedBandages:number};
 private umbrellaClock?:WorldRecoveryClock;
 private umbrellaCalls=0;
 private labLines:string[]=[];
 private labEvents=0;
 private labOutcome?:'started'|'waiting'|'completed';
 private roadLines:string[]=[];
 private roadEvents=0;
 private readonly skills:number[][];
 private readonly equipment:number[][];
 constructor(private readonly proof:BattleTwoVictoryCheckpoint,report:BattleTwoVictory,
   end:ScriptState,scene:SceneScriptSnapshot,private readonly res:CampaignResources){
   if(proof.baseline.source!==res.source||report.completed.join(',')!=='202/1,202/2'||
     report.slots.some(s=>s.active&&!s.hp)||!end.flags.includes(506)||[507,516,517,525,315].some(n=>end.flags.includes(n))||
     end.money!==report.money||!same(end.inventory,report.inventory)||scene.entryId!==202||
     !same(scene.previewPlayerTile,{x:56,y:24})||scene.cinematicPaths?.length||
     scene.world.entry(202).entities.records.slice(52,54).some(r=>r.field08!==3))
     throw new Error('V4 requires verified dual-survivor second victory and original aftermath');
   const slots:ProgressSlot[]=report.slots.map(({slot,entityId,active,hp,maxHp,mp,maxMp,level,experience,base})=>
     ({slot,entityId,active,hp,maxHp,mp,maxMp,level,experience,base:[...base]}));
   this.scriptState=cloneScriptState({...end,battle:cloneBattleProgress({source:POST_BATTLE_TWO_SOURCE,completed:report.completed,
     slots,rngCursor:report.rngCursor,creativePoints:report.creativePoints})});
   this.current=copy(scene);this.current.preludePhase='campaign';
   this.current.captions=[];this.current.sounds=[];this.current.audioCues=[];
   this.skills=report.slots.map(s=>s.skillSlots.slice());this.equipment=report.slots.map(s=>s.equipment.slice());
   this.development=structuredClone(proof.baseline.pda);
 }
 get state(){return cloneScriptState(this.scriptState);}
 get snapshot(){return copy(this.current);}
 get saved():PostBattleTwoCheckpoint{return {format:'OpenTunTown-checkpoint',version:4,stage:'after-battle-2',
   source:this.res.source,victory:structuredClone(this.proof),operations:structuredClone(this.operations)};}
 get status(){return {sceneId:this.current.entryId,transfers:this.transfers,player:{...this.current.previewPlayerTile!,direction:this.current.playerDirection!,animation:23 as const},
   walked:this.walked,updates:this.ticks,note:this.note,followerOffset:this.current.recruitedFollower!.positionOffset,
   trace:structuredClone(this.trace),huntClock:structuredClone(this.huntClock),
   ...(this.huntRun?{huntRun:structuredClone(this.huntRun)}:{}),...(this.huntResult?{huntResult:this.huntResult}:{}),huntLines:this.huntLines.slice(),...(this.road52?{road52:true,roadLines:this.roadLines.slice(),roadEvents:this.roadEvents}:{}),...(this.field59?{field59:true}:{}),...(this.east73?{east73:true,...(this.guess73?{guess73:structuredClone(this.guess73)}:{}),...(this.combination73?{combination73:structuredClone(this.combination73)}:{})}:{}),...(this.east72?{east72:structuredClone(this.east72),...(this.east72Reward?{east72Reward:structuredClone(this.east72Reward)}:{})}:{}),...(this.east71?{east71:true,museum71Talks:structuredClone(this.museum71Talks)}:{}),...(this.east70?{east70:true,pig70Talks:structuredClone(this.pig70Talks)}:{}),...(this.east69?{east69:structuredClone(this.east69)}:{}),...(this.east68?{east68:true}:{}),...(this.east67?{east67:true,east67Talks:structuredClone(this.east67Talks)}:{}),...(this.east66?{east66:true,hermit66Lines:this.hermit66Lines.slice()}:{}),...(this.east65?{east65:structuredClone(this.east65),east65Lines:this.east65Lines.slice()}:{}),...(this.east64?{east64:true,...(this.east64Won?{east64Won:structuredClone(this.east64Won)}:{})}:{}),...(this.east63?{east63:structuredClone(this.east63)}:{}),...(this.field62?{field62:true,field62Wins:structuredClone(this.field62Wins),...(this.field62West?{field62West:true}:{})}:{}),...(this.field61?{field61:true,...(this.field61Won?{field61Won:structuredClone(this.field61Won)}:{})}:{}),...(this.fieldActors?{field60:{actors:structuredClone(this.fieldActors),encounter:this.fieldEncounter?.request,commands:structuredClone(this.fieldBattleCommands)}}:{}),...(this.duel58?{duel58:true,...(this.duelWon?{duelWon:structuredClone(this.duelWon)}:{})}:{}),...(this.duel56?{duel56:true,...(this.duelReady?{duelReady:true,duelLines:this.duelReady.dialogues.slice(),duelEvents:this.duelReady.events}: {}),...(this.duelLoss?{duelLoss:{recovered:this.duelRecovered,actions:this.duelLoss.actual.settlement.actions,consumedBandages:this.duelLoss.consumedBandages,dialogues:this.duelLoss.dialogues.slice(),slots:structuredClone(this.duelLoss.slots),clock:{...this.duelLoss.clock},clockCalls:this.duelLoss.clockCalls,pulses:structuredClone(this.duelLoss.pulses),retreatTile:{...this.duelLoss.plan.retreatTile},leadTile:{...this.duelLoss.plan.geometry!.leadCandidate.lead},pathSweeps:this.duelLoss.plan.retreatReplay!.sweeps,flags:this.duelLoss.state.flags.slice(),inventory:structuredClone(this.duelLoss.inventory)}}:{})}:{}),...(this.training55?{training55:true,...(this.trainingDone?{trainingDone:structuredClone(this.trainingDone)}:{})}:{}),...(this.return54?{return54:true,...(this.rematch54?{rematchReady:true,rematchLines:this.rematch54.dialogues.slice(),rematchEvents:this.rematch54.events}:{}),...(this.rematchDone?{rematchDone:structuredClone(this.rematchDone)}:{})}:{}),...(this.lab53?{lab53:true,labLines:this.labLines.slice(),labEvents:this.labEvents,
     ...(this.labOutcome?{labOutcome:this.labOutcome}:{}),...(this.umbrellaClock?{umbrellaClock:umbrellaElapsed(this.umbrellaClock),umbrellaReady:umbrellaReady(this.umbrellaClock),umbrellaCalls:this.umbrellaCalls}:{})}:{}),skillSlots:structuredClone(this.skills),equipment:structuredClone(this.equipment)};}
 get skillList(){return this.scriptState.battle!.slots.filter(s=>s.active).map(s=>({entityId:s.entityId,
   skills:this.skills[s.slot].filter(id=>id!==0&&id!==6).map(id=>({id,name:this.res.items.definition(id).name,
     description:this.res.items.definition(id).description,actionId:this.res.items.definition(id).fields[4],
     flags:this.res.battleCatalog?.action(this.res.items.definition(id).fields[4]).flags}))}));}
 get pda(){
   const d=this.development,c=this.res.development;if(!d||!c)return undefined;
   return {state:structuredClone(d),thresholds:c.thresholds(),allProducts:c.products(),products:c.unlocked(d).map(p=>c.quote(d,p.row)),
     points:this.state.battle!.creativePoints};
 }
 get equipmentOverview(){
   return ([0,4] as const).map(actor=>{
     const p=this.scriptState.battle!.slots[actor],ids=this.equipment[actor];
     return {actor,entityId:p.entityId,ids:ids.slice(),stats:calculateEquipment(this.res.items,p.base,ids).stats,
       candidates:ids.map((id,slot)=>equipmentCandidates(this.res.items,this.scriptState.inventory,actor===0?2:1,slot)
         .filter(v=>v!==id).map(v=>({id:v,name:v===6?'無':this.res.items.definition(v).name})))};
   });
 }
 get currentDiscovery(){
   const s=this.current,e=s.world.entry(202),p=s.previewPlayerTile!;
   if(![202,223].includes(s.entryId)||p.x!==apple.x||p.y!==apple.y||e.headerOffset!==apple.header)return undefined;
   const d=inspectSimpleDiscovery(e,apple.slot,this.res.chapters,this.res.items);
   if(!d||d.reference!==apple.reference||d.itemId!==apple.itemId)return undefined;
   return d;
 }
 private budget(rematch=false,duel=false,retryWalk=false,reviewedWalk=false){
   if(this.fieldEncounter)throw new Error('Complete the suspended original field battle first');
   if(this.duelWon&&!(this.field59&&reviewedWalk||this.fieldActors&&retryWalk))throw new Error('Original victory completed; next quest not yet migrated');
   if(this.operations.length>=V4_OPERATION_LIMIT)throw new Error('V4 operation journal limit');
   if((this.duelReady||this.duelRecovered&&!(this.duel58&&retryWalk))&&!duel)throw new Error('Original duel or recovery boundary requires the scoped continuation');
   if(this.rematch54&&!rematch)throw new Error('Complete the suspended original rematch first');
 }
 private allowedHit(h:ReturnType<typeof enteredTriggers>[number]){
   return h.action.kind==='script'&&[200,201,230,232,238,239,247,...(this.huntRun||this.road52?[216,217]:[]),...(this.road52?[248,...(this.scriptState.flags.includes(510)&&!this.duel56?[]:[250])]:[])].includes(h.action.scriptId);
 }
 private inside(p:{x:number;y:number},scene:number){
   // Active hunt road: stay east of the still-unmigrated 248 region.
   if(this.road52&&scene===222)return p.x>=67&&p.x<=291&&p.y>=18&&p.y<=28;
   return this.huntRun&&scene===222?p.x>=159&&p.x<=291&&p.y>=21&&p.y<=28:within(p,scene);
 }
 get canStartLab53(){return !this.lab53&&this.road52&&[202,223].includes(this.current.entryId)&&
   this.scriptState.flags.includes(524)&&this.scriptState.flags.includes(510)&&this.scriptState.flags.includes(511)&&
   same(this.scriptState.recordIds,[64,68])&&this.scriptState.inventory.some(i=>i.id===92&&i.count>0);}
 startLab53(){
   this.budget();if(!this.canStartLab53)throw new Error('Return to original street after radio story');
   this.lab53=true;this.operations.push({kind:'lab53-start'});this.note='已开启原地图返回实验室路线。';
 }
 get canStartReturn54(){return this.lab53&&!this.return54&&this.current.entryId===493&&this.scriptState.flags.includes(516)&&
   !this.scriptState.flags.includes(517)&&same(this.scriptState.recordIds,[68])&&this.equipment[4][0]===155;}
 startReturn54(){
   this.budget();if(!this.canStartReturn54)throw new Error('Complete original umbrella upgrade first');
   this.return54=true;this.operations.push({kind:'return54-start'});this.note='已开启实验室原返程路线。';
 }
 get canStartTraining55(){return !this.training55&&!!this.rematchDone&&this.current.entryId===202&&this.scriptState.flags.includes(517)&&
   this.scriptState.battle!.completed.join(',')==='202/1,202/2,202/2@517'&&this.equipment[4][0]===155&&!this.skills[0].includes(8);}
 startTraining55(){
   this.budget();if(!this.canStartTraining55)throw new Error('Complete the verified original rematch first');
   this.training55=true;this.operations.push({kind:'training55-start'});this.note='已开启原阿吉训练路线。';
 }
 get canTalkTraining(){return this.training55&&trainingApproach(this.current)&&!this.skills[0].includes(8);}
 get routeToTraining(){return this.training55&&!this.trainingDone?planTrainingRoute(this.current,this.gridFor(this.current.entryId)):[];}
 get trainingMovieAvailable(){return !!this.res.trainingMovie;}
 prepareTraining55(){
   if(!this.canTalkTraining)throw new Error('Reach A-Ji at the original bridge approach');
   return prepareRiceTraining(this.snapshot,this.state,this.res).plan;
 }
 completeTraining55(movie?:MoviePlayback,archive?:string){
   this.budget();if(!this.canTalkTraining||this.equipment[4][0]!==155)throw new Error('Reach original A-Ji with reinforced umbrella equipped');
   if(!this.res.trainingMovie)throw new Error('Original V0004 archive missing');
   const identity=trainingArchiveIdentity(this.res.trainingMovie);
   if(archive!==undefined&&archive!==identity)throw new Error('Training movie resource fingerprint mismatch');
   const r=finishRiceTraining(this.snapshot,this.state,this.skills[0],this.res,movie);
   this.current=r.snapshot;this.scriptState=cloneScriptState(r.state);this.skills[0]=r.skills.slice();
   this.trainingDone={frames:r.frames,events:r.events,dialogues:r.dialogues};this.trace=r.trace;
   this.transfers++;this.ticks+=r.ticks;
   this.operations.push({kind:'training55-complete',archive:identity});this.note='原训练196全部完成；大米已學會大米滾蛋（8），实际返回中庭481。';
 }
 get canStartDuel56(){return !!this.trainingDone&&!this.duel56&&this.current.entryId===481&&
   this.skills[0].includes(8)&&this.scriptState.flags.includes(517)&&!this.scriptState.flags.includes(521)&&!this.scriptState.flags.includes(522);}
 startDuel56(){
   this.budget();if(!this.canStartDuel56)throw new Error('Complete actual original Rice training first');
   this.duel56=true;this.operations.push({kind:'duel56-start'});this.note='已开启原白眉挑战返程。';
 }
 get routeToDuel56(){
   if(!this.duel56||this.duelWon||this.duelReady||this.duelRecovered&&!this.duel58)return [];
   if(this.current.entryId===222)return this.routeTo({x:67,y:26});
   return planDuelReturnRoute(this.current,this.gridFor(this.current.entryId));
 }
 get canPreviewDuel56(){return !!this.duelReady&&!this.duelLoss;}
 previewDuel56(practice=false){
   if(!this.canPreviewDuel56||!this.duelReady)throw new Error('Reach the actual original duel request first');
   return createDuelPreview(this.duelReady,this.equipment,this.skills,this.res,practice);
 }
 get canDefeatDuel57(){return !!this.duelReady&&!this.duelLoss;}
 guideDuel57(){
   if(!this.canDefeatDuel57)throw new Error('Original duel is not awaiting a result');
   const r=guideBaiMeiDefeat(this.previewDuel56(),this.res);this.finishDuelDefeat57(r.commands);
 }
 finishDuelDefeat57(commands:readonly BattleReplayCommand[]){
   this.budget(false,true);
   if(!this.canDefeatDuel57||!this.duelReady)throw new Error('No fresh original duel to replay');
   const d=prepareBaiMeiDefeat(this.duelReady,this.equipment,this.skills,commands,this.res);
   this.duelLoss=d;this.trace=d.trace;
   this.operations.push({kind:'duel57-defeat',commands:structuredClone([...commands])});
   this.note='原白眉战斗败战已重放；47/25原恢复边界及522后缀已验证为独立草稿。';
 }
 get duelRecoveryScene(){return this.duelLoss&&!this.duelRecovered?copy(this.duelLoss.snapshot):undefined;}
 get canPulseDuel57(){return !!this.duelLoss&&!this.duelRecovered&&this.duelLoss.slots.some(s=>s.active&&(s.hp<s.maxHp||s.mp<s.maxMp));}
 pulseDuel57(){
   this.budget(false,true);if(!this.canPulseDuel57||!this.duelLoss)throw new Error('No active duel recovery draft');
   const d=recoverBaiMeiPulse(this.duelLoss);
   if(d.clockCalls>30000||d.pulses.length>120)throw new Error('Duel recovery budget exceeded');
   this.duelLoss=d;this.operations.push({kind:'duel57-pulse'});this.note='已执行原世界时钟恢复脉冲（明确08:00 Web数值场景）。';
 }
 get canRecoverDuel57(){return !!this.duelLoss&&!this.duelRecovered&&this.duelLoss.slots.filter(s=>s.active).every(s=>s.hp===s.maxHp&&s.mp===s.maxMp);}
 recoverDuel57(){
   this.budget(false,true);
   if(!this.canRecoverDuel57||!this.duelLoss||!this.duelReady)throw new Error('Complete explicit original recovery pulses first');
   const d=this.duelLoss,before=this.scriptState.battle!;
   const state=cloneScriptState({...d.state,battle:cloneBattleProgress({...before,rngCursor:d.actual.settlement.rngCursor,slots:d.slots})});
   if(!state.flags.includes(522)||state.flags.includes(521)||!same(state.battle!.completed,before.completed)||
     state.money!==this.scriptState.money||state.battle!.creativePoints!==before.creativePoints)throw new Error('Invalid original defeat recovery projection');
   this.current=copy(d.snapshot);this.scriptState=state;this.duelRecovered=true;this.duelReady=undefined;this.lastRecoveryClock={...d.clock};
   this.operations.push({kind:'duel57-recover'});this.note='Web败战恢复重建已提交；原522=1，未设置521，等待原再次决斗分支。';
 }
 get canWinRetry58(){return this.duel58&&!!this.duelReady&&!this.duelLoss&&!this.duelWon&&this.scriptState.flags.includes(522);}
 guideRetryVictory58(){
   if(!this.canWinRetry58)throw new Error('Reach the actual original retry battle');
   const r=guideBaiMeiVictory(this.previewDuel56(),this.res);this.finishRetryVictory58(r.commands);
 }
 finishRetryVictory58(commands:readonly BattleReplayCommand[]){
   this.budget(false,true);if(!this.canWinRetry58||!this.duelReady)throw new Error('No fresh original retry battle');
   const r=finishBaiMeiVictory(this.duelReady,this.equipment,this.skills,commands,this.res);
   this.current=copy(r.snapshot);this.scriptState=cloneScriptState(r.state);this.trace=r.trace;
   for(let i=0;i<5;i++)this.skills[i]=r.skills[i].slice();
   this.duelWon={actions:r.actual.settlement.actions,consumedBandages:r.consumedBandages,dialogues:r.dialogues,events:r.events};
   this.duelReady=undefined;this.operations.push({kind:'duel58-victory',commands:structuredClone([...commands])});
   this.note='原第四战胜利及521后缀已完成；任务63开启。';
 }
 get canStartField59(){return !!this.duelWon&&!this.field59&&this.current.entryId===222&&this.scriptState.flags.includes(521)&&
   this.scriptState.recordIds.join(',')==='63'&&this.scriptState.battle?.completed.join(',')==='202/1,202/2,202/2@517,222/4';}
 startField59(){
   if(!this.canStartField59||this.operations.length>=V4_OPERATION_LIMIT)throw new Error('Complete original duel victory first');
   this.field59=true;this.operations.push({kind:'field59-start'});this.note='已开启原田野路复用探索策略。';
 }
 get routeToField59(){
   if(!this.field59)return [];
   if(this.current.entryId===300)return planReviewedRoad(this.current,this.gridFor(300),{x:178,y:20});
   return planReviewedRoad(this.current,this.gridFor(this.current.entryId));
 }
 get canStartField60(){return this.field59&&!this.fieldActors&&this.current.entryId===300&&this.current.previewPlayerTile?.x===178&&this.current.previewPlayerTile.y===20&&this.scriptState.flags.includes(521);}
 startField60(){
   this.budget(false,false,false,true);if(!this.canStartField60)throw new Error('Reach original field contact boundary');
   const r=initializeContactActors(this.snapshot,this.gridFor(300),FIELD_CONTACT_BINDINGS,fieldContactResources(this.res));
   this.current=r.snapshot;this.fieldActors=r.run;this.operations.push({kind:'field60-start'});this.note='已恢复四个原type22野貓初始动画及足迹；Web调度由此明确开始。';
 }
 private stageFieldContact(s:SceneScriptSnapshot,st:ScriptState,actors:ContactRun){
   if(actors.contact&&(actors.contact.reference===910?!this.east64:actors.contact.reference!==905&&!this.field62))throw new Error('Next original field encounter requires reviewed west progression');
   const staged=actors.contact?beginFieldEncounter(s,st,actors,this.res):undefined;
   this.current=s;this.scriptState=staged?staged.state:st;this.fieldActors=actors;this.fieldEncounter=staged;
   if(staged){this.trace=staged.trace;this.note=staged.request.encounterId===15?'原野貓近身/碰撞检测实际触发905与ORC15；尚未写入战斗结果。':`原野貓接触实际触发${staged.contact.reference}与ORC${staged.request.encounterId}；尚未结算。`;}
 }
 waitField60(calls:number){
   this.budget(false,false,false,true);if(!this.fieldActors||!this.fieldActors.actors.length||this.fieldEncounter||this.current.entryId!==300)throw new Error('No active field NPC scheduler');
   const r=advanceContactActors(this.snapshot,this.gridFor(300),this.fieldActors,FIELD_CONTACT_BINDINGS,fieldContactResources(this.res),calls);
   this.stageFieldContact(r.snapshot,this.state,r.run);this.operations.push({kind:'field60-wait',calls});
   if(!this.fieldEncounter)this.note='已推进原野貓行为调度。';
 }
 get canStartField61(){return !!this.fieldEncounter&&!this.field61;}
 startField61(){
   if(!this.canStartField61||this.operations.length>=V4_OPERATION_LIMIT)throw new Error('Original field battle required for withdrawal migration');
   this.field61=true;this.operations.push({kind:'field61-start'});this.note='已启用原ORC15退却、延时及奖励字段处理；此前行动不变。';
 }
 guideWinField61(){
   if(!this.field61||!this.fieldEncounter)throw new Error('Activate original field withdrawal states first');
   const rt=createFieldBattle(this.fieldEncounter,this.equipment,this.skills,this.res,true);
   replayOrdinaryPrefix(rt,this.fieldBattleCommands,this.res.items);
   this.appendFieldActions60(this.fieldEncounter.request.encounterId===18?guideEastVictory(rt,this.res):guideFieldVictory(rt,this.res));
 }
 commitField61(){
   if(!this.field61||!this.fieldEncounter||!this.fieldActors||this.field61Won||this.operations.length>=V4_OPERATION_LIMIT)
     throw new Error('No fresh original ORC15 victory');
   const r=finishFieldVictory(this.fieldEncounter,this.fieldActors,this.equipment,this.skills,this.fieldBattleCommands,this.res);
   this.current=copy(r.snapshot);this.scriptState=cloneScriptState(r.state);this.trace=r.trace;this.fieldActors=r.actors;
   for(let i=0;i<5;i++)this.skills[i]=r.skills[i].slice();
   this.field61Won={settlement:r.settlement,withdrawals:r.actions.flatMap(a=>a.withdrawal?[a.withdrawal]:[]),consumedBandages:r.consumedBandages};
   this.fieldEncounter=undefined;this.fieldBattleCommands=[];
   this.operations.push({kind:'field61-victory'});this.note='原905的46/48及@@已验证；野貓退却奖励排除，实际HP/MP、成长和地图恢复已提交。';
 }
 get canStartField62(){return !!this.field61Won&&!this.field62&&!this.fieldEncounter&&this.current.entryId===300&&this.current.previewPlayerTile?.x===150&&this.current.previewPlayerTile.y===20;}
 startField62(){
   this.budget(false,false,false,true);if(!this.canStartField62)throw new Error('Reach original west field boundary');
   this.field62=true;this.operations.push({kind:'field62-start'});this.note='已开放原419无剧情分支及田野路西段906接触。';
 }
 get canAdvanceField62West(){return this.field62&&this.field62Wins.length===1&&!this.field62West&&!this.fieldEncounter&&this.current.previewPlayerTile?.x===53&&this.current.previewPlayerTile.y===20;}
 advanceField62West(){
   this.budget(false,false,false,true);if(!this.canAdvanceField62West)throw new Error('Reach original 322 boundary after ORC16 victory');
   this.field62West=true;this.operations.push({kind:'field62-west'});this.note='开放原322与908/909行为切换区域。';
 }
 get routeField62(){
   if(!this.field62||this.fieldEncounter||this.current.entryId!==300||this.field62Wins.length===2)return [];
   const goal=this.field62West?{x:19,y:20}:this.field62Wins.length?{x:53,y:20}:{x:94,y:19};
   return planReviewedRoad(this.current,this.gridFor(300),goal,this.field62West?FIELD_FAR_WEST_POLICIES:FIELD_WEST_POLICIES);
 }
 get routeExitField62(){
   if(!this.field62West||this.field62Wins.length!==2||this.fieldEncounter||this.current.entryId!==300)return [];
   return planReviewedRoad(this.current,this.gridFor(300),undefined,FIELD_EXIT_POLICIES);
 }
 commitField62(){
   if(!this.field62||this.field62Wins.length>=2||!this.fieldEncounter||this.fieldEncounter.request.sceneId!==300||!this.fieldActors||this.fieldEncounter.request.encounterId!==16+this.field62Wins.length||
      this.operations.length>=V4_OPERATION_LIMIT)throw new Error('No fresh reviewed west field victory');
   const r=finishFieldVictory(this.fieldEncounter,this.fieldActors,this.equipment,this.skills,this.fieldBattleCommands,this.res);
   this.current=copy(r.snapshot);this.scriptState=cloneScriptState(r.state);this.trace=r.trace;this.fieldActors=r.actors;
   for(let i=0;i<5;i++)this.skills[i]=r.skills[i].slice();
   this.field62Wins.push({settlement:r.settlement,withdrawals:r.actions.flatMap(a=>a.withdrawal?[a.withdrawal]:[]),consumedBandages:r.consumedBandages});
   this.fieldEncounter=undefined;this.fieldBattleCommands=[];this.operations.push({kind:'field62-victory'});this.note='原西侧野貓战斗胜利与46/48及@@已提交。';
 }
 get routeAfterField61(){
   if(!this.field61Won||this.fieldEncounter||this.current.entryId!==300)return [];
   const policy=FIELD_ROAD_POLICIES.map(q=>q.scene===300?{...q,bounds:{...q.bounds,left:150,top:15}}:q);
   return planReviewedRoad(this.current,this.gridFor(300),{x:150,y:20},policy);
 }
 get fieldBattle60(){
   if(!this.fieldEncounter)return undefined;
   const rt=createFieldBattle(this.fieldEncounter,this.equipment,this.skills,this.res,this.field61);
   const q=replayOrdinaryPrefix(rt,this.fieldBattleCommands,this.res.items);
   const status=q.runtime.snapshot;
   if(!status.outcome)q.runtime.advance(10000);
   return {status,actions:q.actions,initialization:q.runtime.initialization,next:q.runtime.snapshot};
 }
 actField60(kind:'party'|'bandage'|'skill'|'enemy',target?:string,skillId?:8|9|10|11){
   if(!this.fieldEncounter)throw new Error('Actual field battle is not suspended');
   const rt=createFieldBattle(this.fieldEncounter,this.equipment,this.skills,this.res,this.field61);
   replayOrdinaryPrefix(rt,this.fieldBattleCommands,this.res.items);
   rt.advance(10000);const q=rt.snapshot.ready;
   if(kind==='enemy'){
     if(q.party||!q.enemy)throw new Error('Original enemy is not ready');
     const a=rt.actEnemy(this.res.items);if(a.kind!=='action')throw new Error(a.blocked.reason);
     this.appendFieldActions60([{kind,source:a.action.source,target:a.action.target}]);return;
   }
   if(!q.party||!target)throw new Error('Original party actor is not ready');
   if(kind==='skill'){
     if(!skillId)throw new Error('Missing learned skill');
     this.appendFieldActions60([{kind,source:q.party,target,skillId}]);
   }else if(kind==='party'||kind==='bandage')this.appendFieldActions60([{kind,source:q.party,target}]);
   else throw new Error('Unreviewed ordinary battle command');
 }
 get canRollField60(){return !!this.fieldEncounter&&this.fieldBattleCommands.length===0;}
 guideRollField60(){
   if(!this.canRollField60||!this.fieldEncounter)throw new Error('Reach actual field battle with learned Rice roll');
   const rt=createFieldBattle(this.fieldEncounter,this.equipment,this.skills,this.res,this.field61);
   replayOrdinaryPrefix(rt,this.fieldBattleCommands,this.res.items);
   this.appendFieldActions60(guideFieldRoll(rt,this.res));
 }
 appendFieldActions60(commands:readonly BattleReplayCommand[]){
   if(!this.fieldEncounter||this.operations.length>=V4_OPERATION_LIMIT||!Array.isArray(commands)||!commands.length||commands.length>128)
     throw new Error('No active ordinary field battle');
   const next=[...this.fieldBattleCommands,...structuredClone(commands)];
   const r=replayOrdinaryPrefix(createFieldBattle(this.fieldEncounter,this.equipment,this.skills,this.res,this.field61),next,this.res.items);
   this.fieldBattleCommands=next;this.operations.push({kind:'field60-actions',commands:structuredClone([...commands])});
   this.note='原真实队伍行动已重放验证并保存为战斗草稿；未提交正式属性或胜败。';
 }
 get canStartEast63(){return this.current.entryId===306&&this.field62Wins.length===2&&!this.east63&&!!this.lastRecoveryClock&&!this.fieldEncounter;}
 startEast63(){
   this.budget(false,false,false,true);
   if(!this.canStartEast63)throw new Error('Actual east-road arrival and recorded recovery clock required');
   // Resume the last explicit Web clock, not an inferred DOS absolute
   // time. Historical travel/battle elapsed time was not recorded.
   this.east63={clock:{...this.lastRecoveryClock!},calls:0,pulses:[]};
   this.operations.push({kind:'east63-start'});this.note='以先前已验证的Web恢复时钟10:10为明确基准，开启日间数值时钟及东侧步道。';
 }
 waitEast63(calls:number){
   this.budget(false,false,false,true);
   if(!this.east63||this.current.entryId!==306&&!this.east66)throw new Error('No active ordinary east road clock');
   if(this.east69){
     const r=advanceCampaignWorldTime(this.snapshot,this.state,this.east63,calls);
     const clocks:WorldRecoveryClock[]=[];let c=this.east63.clock;
     for(let i=0;i<calls;i++){c=tickWorldRecovery(c,this.state.battle!.slots,this.state.battle!.slots[4].level).clock;clocks.push(c);}
     let next:SceneScriptSnapshot=r.snapshot,ducks=this.east65!;
     if([306,318,317,313,316].includes(next.entryId)){
       const a=advanceDucks(next,this.gridFor(next.entryId),ducks,fieldContactResources(this.res),calls);
       next=a.snapshot;ducks=a.run;
     }
     const a=advanceHansen(next,this.gridFor(next.entryId),this.east69,this.res,clocks);
     let snapshot=a.snapshot,chick=this.east72;
     if(chick&&chickActive(snapshot,r.state)){
       const q=advanceChick(snapshot,r.state,this.gridFor(snapshot.entryId),chick,this.res,calls);
       snapshot=q.snapshot;chick=q.run;
     }
     this.current=copy(this.east70&&snapshot.entryId===310?prepareShedPointer(snapshot,this.gridFor(310),this.res):snapshot);
     this.scriptState=r.state;this.east63=r.run;this.east65=ducks;this.east69=a.run;this.east72=chick;
   }else if(this.east66&&this.residenceHidden66){
     const r=advanceCampaignWorldTime(this.snapshot,this.state,this.east63,calls);
     this.current=copy(r.snapshot);this.scriptState=r.state;this.east63=r.run;
   }else if(this.east65){
     const a=advanceDucks(this.snapshot,this.gridFor(this.current.entryId),this.east65,fieldContactResources(this.res),calls);
     const r=advanceCampaignWorldTime(a.snapshot,this.state,this.east63,calls);
     this.current=copy(r.snapshot);this.scriptState=r.state;this.east63=r.run;this.east65=a.run;
   }else if(this.east64&&!this.east64Won){
     if(!Number.isSafeInteger(calls)||calls<1||calls>3600)throw new Error('Invalid world wait budget');
     const a=advanceContactActors(this.snapshot,this.gridFor(306),this.fieldActors!,EAST_CONTACT_BINDINGS,fieldContactResources(this.res),calls);
     const r=advanceCampaignWorldTime(a.snapshot,this.state,this.east63,a.run.sweeps-this.fieldActors!.sweeps);
     this.stageFieldContact(r.snapshot,r.state,a.run);this.east63=r.run;
   }else{
     const r=advanceCampaignWorldTime(this.snapshot,this.state,this.east63,calls);
     this.current=copy(r.snapshot);this.scriptState=r.state;this.east63=r.run;
   }
   this.operations.push({kind:'east63-wait',calls});
   if(!this.fieldEncounter){this.trace=[];this.note='原世界计数器已推进；HP/MP按原恢复/消耗规则更新。未调度未迁移居民。';}
 }
 get canRecoverEast63(){return !!this.east63&&(!this.east64||!!this.east64Won)&&!this.fieldEncounter&&this.current.entryId===306&&!!(this.east63.clock.control&4)&&this.state.battle!.slots.some(s=>s.active&&(s.hp<s.maxHp||s.mp<s.maxMp));}
 guideRecoverEast63(){
   if(!this.canRecoverEast63||!this.east63)throw new Error('No supported daytime recovery required');
   let clock={...this.east63.clock},slots=this.state.battle!.slots,calls=0;
   while(slots.some(s=>s.active&&(s.hp<s.maxHp||s.mp<s.maxMp))){
     const r=advanceToRecoveryPulse(clock,slots,slots[4].level);
     if(r.pulse.kind!=='day-recovery'||calls+r.calls>3600)throw new Error('Recovery would cross unreviewed time/defeat boundary');
     clock=r.clock;slots=slots.map((s,i)=>({...s,hp:r.party[i].hp,mp:r.party[i].mp}));calls+=r.calls;
   }
   this.waitEast63(calls);
 }
 get canSupplyEast63(){
   const quote=this.pda?.products.find(q=>q.product.row===2);
   return !!this.east63&&!this.fieldEncounter&&this.current.entryId===306&&!!quote?.repeated&&quote.price===0&&quote.product.id===331&&
     (this.state.inventory.find(x=>x.id===331)?.count??0)<=87;
 }
 supplyEast63(){
   if(!this.canSupplyEast63)throw new Error('Original repeated bandage quote/capacity not available');
   this.manufacture(2,12);
 }
 get routeEast63(){
   if(!this.east63||this.east64||this.current.entryId!==306)return [];
   return planReviewedRoad(this.current,this.gridFor(306),{x:128,y:20},EAST_ROAD_POLICIES);
 }
 get canStartEast64(){return !!this.east63&&!this.east64&&!this.fieldEncounter&&this.current.entryId===306&&this.current.previewPlayerTile?.x===128&&this.current.previewPlayerTile.y===20;}
 startEast64(){
   this.budget(false,false,false,true);if(!this.canStartEast64)throw new Error('Reach verified east-road boundary');
   const e=this.current.world.entry(306);
   if(e.entities.records[36].field08!==22||!this.scriptState.flags.includes(521)||this.scriptState.battle!.completed.at(-1)!=='300/17')
     throw new Error('Original white-brow remote activation required');
   const r=initializeContactActors(this.snapshot,this.gridFor(306),EAST_CONTACT_BINDINGS,fieldContactResources(this.res));
   this.current=r.snapshot;this.fieldActors=r.run;this.east64=true;this.operations.push({kind:'east64-start'});
   this.note='恢复原白眉胜利时激活的6001实体和MAPW20巡逻。';
 }
 get routeEast64(){
   if(!this.east64||this.fieldEncounter||this.east64Won)return [];
   return planReviewedRoad(this.current,this.gridFor(306),{x:31,y:20},EAST_CONTACT_ROAD_POLICIES);
 }
 commitEast64(){
   if(!this.east64||this.east64Won||!this.fieldEncounter||this.fieldEncounter.request.encounterId!==18||!this.fieldActors||this.operations.length>=V4_OPERATION_LIMIT)
     throw new Error('No fresh original east encounter victory');
   const r=finishFieldVictory(this.fieldEncounter,this.fieldActors,this.equipment,this.skills,this.fieldBattleCommands,this.res);
   this.current=copy(r.snapshot);this.scriptState=cloneScriptState(r.state);this.trace=r.trace;this.fieldActors=r.actors;
   for(let i=0;i<5;i++)this.skills[i]=r.skills[i].slice();
   this.east64Won={settlement:r.settlement,withdrawals:r.actions.flatMap(a=>a.withdrawal?[a.withdrawal]:[]),consumedBandages:r.consumedBandages};
   this.fieldEncounter=undefined;this.fieldBattleCommands=[];this.operations.push({kind:'east64-victory'});
   this.note='原910/ORC18胜利与46/48恢复已提交。';
 }
 get canStartEast65(){return !!this.east64Won&&!this.east65&&!!this.east63&&!this.fieldEncounter&&this.current.entryId===306&&this.scriptState.battle!.completed.at(-1)==='306/18';}
 startEast65(){
   this.budget(false,false,false,true);
   if(!this.canStartEast65)throw new Error('Actual original ORC18 victory required');
   const r=initializeDucks(this.snapshot,this.gridFor(306),fieldContactResources(this.res));
   this.current=copy(r.snapshot);this.east65=r.run;this.trace=[];
   this.operations.push({kind:'east65-start'});this.note='恢复原東部公路八只GF217鸭子的MAPW3/7巡逻；开放西侧已审核步道。';
 }
 get balloonPreview65(){
   if(!this.east65||!this.east64Won||this.current.entryId!==306)return undefined;
   return previewBalloonSkill(this.snapshot,this.state,this.equipment,this.skills,this.res);
 }
 get nearbyDucks65(){
   return this.east65&&[306,318].includes(this.current.entryId)&&(this.east66?!this.scriptState.flags.includes(805):!this.scriptState.flags.includes(803)&&!this.scriptState.flags.includes(804)&&!this.scriptState.flags.includes(805))?nearbyDucks(this.snapshot,this.gridFor(306)):[];
 }
 talkDuck65(slot:number){
   this.budget(false,false,false,true);
   if(!this.east65||!Number.isSafeInteger(slot)||!this.nearbyDucks65.some(x=>x===slot))
     throw new Error('Reach an adjacent reviewed original duck');
   const st=this.state,s=this.snapshot,flag=[802,803,804,805].find(f=>!st.flags.includes(f))!;
   if(flag>=804&&!this.east66||!flag)throw new Error('Unreviewed duck dialogue branch');
   const session=new CampaignScriptSession(s,st,{kind:'actor',reference:459,slot},this.gridFor(s.entryId),this.res);
   const lines:string[]=[];let ev=session.advance();
   while(ev.kind==='dialogue'){lines.push(ev.text);ev=session.advance();}
   const expected=cloneScriptState(st);expected.flags.push(flag);expected.flags.sort((a,b)=>a-b);
   if(ev.kind!=='end'||lines.length!==1||session.trace.at(-1)?.offset!==[0x4b5a,0x4b96,0x4bca,0x4bf0][flag-802]||
      !same(ev.state,expected)||!same(session.rawSnapshot.world.exportEdits(),s.world.exportEdits()))
     throw new Error('Original duck dialogue branch not reviewed');
   this.scriptState=ev.state;this.trace=session.trace;this.east65Lines.push(...lines);
   this.operations.push({kind:'east65-talk',slot});this.note='原CHNA4/459邻接对话已完成，实际事件旗标已提交。';
 }
 get routeEast65(){
   if(!this.east65||this.current.entryId!==306)return [];
   // The next tile is checked against the *current* moving NPC
   // occupancy. A distant endpoint can be temporarily occupied.
   const p=this.current.previewPlayerTile!;
   if(p.y===21&&p.x>=4&&p.x<=34){
     if(p.x===4)return [];
     return planReviewedRoad(this.current,this.gridFor(306),{x:p.x-1,y:p.y},EAST_AMBIENT_ROAD_POLICIES);
   }
   return planReviewedRoad(this.current,this.gridFor(306),{x:4,y:21},EAST_AMBIENT_ROAD_POLICIES);
 }
 get canStartEast66(){return !!this.east65&&!this.east66&&this.current.entryId===306&&this.scriptState.flags.includes(803)&&this.current.previewPlayerTile?.x===4&&this.current.previewPlayerTile.y===21;}
 startEast66(){
   this.budget(false,false,false,true);if(!this.canStartEast66)throw new Error('Reach original west road checkpoint');
   this.east66=true;this.trace=[];this.operations.push({kind:'east66-start'});
   this.note='开放原孤僻老人住宅门户与隐藏随行规则。';
 }
 get residenceHidden66(){return !!this.east66&&!!(this.current.world.entry(this.current.entryId).flags&0x8000);}
 get routeResidence66(){
   if(!this.east66)return [];
   const s=this.current,g=this.gridFor(s.entryId);
   if(s.entryId===320)return this.canTalkHermit66?[]:planReviewedRoad(s,g,{x:27,y:21},EAST_RESIDENCE_POLICIES);
   const dest=[306,318].includes(s.entryId)?312:[312,321,322].includes(s.entryId)?320:s.entryId===319?321:undefined;
   if(dest===undefined)throw new Error('Unsupported residence route');
   return planReviewedRoad(s,g,undefined,EAST_RESIDENCE_POLICIES,dest);
 }
 get routeResidenceExit66(){
   if(!this.east66||!this.residenceHidden66)return [];
   const s=this.current,dest=s.entryId===320?322:s.entryId===319?321:318;
   return planReviewedRoad(s,this.gridFor(s.entryId),undefined,EAST_RESIDENCE_POLICIES,dest);
 }
 get canTalkHermit66(){
   if(!this.east66||this.current.entryId!==320||this.scriptState.flags.includes(913))return false;
   const e=this.current.world.entry(320),r=e.entities.records[6],g=this.gridFor(320),p=this.current.previewPlayerTile!,q=offsetToTile(g,e.entities.prefixValues[6]);
   return e.headerOffset===122920&&r.field00===534&&r.field08===0&&r.field14===469&&r.field06===0x101&&
     Math.max(0,q.x-(p.x+2),p.x-q.x)+Math.abs(q.y-p.y)===1;
 }
 talkHermit66(){
   this.budget(false,false,false,true);
   if(!this.canTalkHermit66)throw new Error('Reach original hermit actor before first conversation');
   const s=this.snapshot,st=this.state,session=new CampaignScriptSession(s,st,{kind:'actor',reference:469,slot:6},this.gridFor(320),this.res);
   const lines:string[]=[];let ev=session.advance();
   while(ev.kind==='dialogue'||ev.kind==='wait'){if(ev.kind==='dialogue')lines.push(ev.text);ev=session.advance();}
   const expected=cloneScriptState(st);expected.flags.push(913);expected.flags.sort((a,b)=>a-b);
   if(ev.kind!=='end'||session.trace.at(-1)?.offset!==0x60b3||!lines.length||!same(ev.state,expected)||
      !same(session.rawSnapshot.world.exportEdits(),s.world.exportEdits()))throw new Error('Original hermit first dialogue branch mismatch');
   this.scriptState=ev.state;this.trace=session.trace;this.hermit66Lines=lines;this.operations.push({kind:'east66-hermit'});
   this.note='原CHNA4/469初次居民对话已完成，旗标913实际提交。';
 }
 get canStartEast67(){return !!this.east66&&!this.east67&&this.current.entryId===318&&this.scriptState.flags.includes(913)&&this.current.previewPlayerTile?.x===26&&this.current.previewPlayerTile.y===19;}
 startEast67(){
   this.budget(false,false,false,true);if(!this.canStartEast67)throw new Error('Reach verified return from hermit house');
   this.east67=true;this.trace=[];this.operations.push({kind:'east67-start'});this.note='开放原住宅支路、老人后续分支与瑞得住宅。';
 }
 get canStartEast68(){return !!this.east67&&!this.east68&&this.current.entryId===317&&this.scriptState.flags.includes(948)&&this.scriptState.flags.includes(298)&&this.current.previewPlayerTile?.x===132&&this.current.previewPlayerTile.y===19;}
 startEast68(){
   this.budget(false,false,false,true);if(!this.canStartEast68)throw new Error('Reach verified farmer return checkpoint');
   this.east68=true;this.trace=[];this.operations.push({kind:'east68-start'});this.note='开放原瑞得住宅支路与漢森住宅各房间。';
 }
 get canStartEast69(){return !!this.east68&&!this.east69&&this.current.entryId===313&&this.scriptState.flags.includes(907)&&this.scriptState.flags.includes(911)&&this.current.previewPlayerTile?.x===96&&this.current.previewPlayerTile.y===19;}
 startEast69(){
   this.budget(false,false,false,true);if(!this.canStartEast69)throw new Error('Reach verified Hansen return checkpoint');
   this.east69=initializeHansen(this.snapshot,this.res);this.trace=[];this.operations.push({kind:'east69-start'});
   this.note='开放原豬舍及漢森夫妇真实MAPW542/543调度。';
 }
 get canStartEast70(){return !!this.east69&&!this.east70&&this.current.entryId===313&&this.current.previewPlayerTile?.x===96&&this.current.previewPlayerTile.y===19&&this.east69.transfers.length>=2&&!this.state.flags.includes(800)&&!this.state.flags.includes(801);}
 startEast70(){
   this.budget(false,false,false,true);if(!this.canStartEast70||!this.res.frameSize)throw new Error('Reach verified resident return and load original WSK');
   this.east70=true;this.trace=[];this.operations.push({kind:'east70-start'});
   this.note='开放原豬舍鼠标选人分支；点击场景中原猪精灵。';
 }
 get shedPointer70(){return this.east70&&this.current.entryId===310&&!this.state.flags.includes(801);}
 get shedBoxes70(){return this.shedPointer70?shedPointerBoxes(this.snapshot,this.gridFor(310),this.res):[];}
 clickShed70(x:number,y:number){
   this.budget(false,false,false,true);if(!this.shedPointer70)throw new Error('No reviewed pig pointer interaction');
   const q=clickShedPointer(this.snapshot,this.state,this.gridFor(310),this.res,x,y);
   this.scriptState=q.state;this.trace=q.trace;this.pig70Talks.push({slot:q.slot,x,y,lines:q.lines});
   this.operations.push({kind:'east70-click',x,y});this.note='按原鼠标选人规则执行458，真实旗标已提交。';
 }
 get canStartEast71(){return !!this.east70&&!this.east71&&this.current.entryId===305&&this.current.previewPlayerTile?.x===33&&this.current.previewPlayerTile.y===20&&this.state.flags.includes(801);}
 startEast71(){
   this.budget(false,false,false,true);if(!this.canStartEast71||!this.res.frameSize)throw new Error('Reach verified museum entrance');
   this.east71=true;this.trace=[];this.operations.push({kind:'east71-start'});
   this.note='开放原南瓜博物館展室及黛咪寻找多多的原剧情。';
 }
 get museumPointer71(){return this.east71&&this.current.entryId===329;}
 get museumBoxes71(){return this.museumPointer71?museumBoxes(this.snapshot,this.gridFor(329),this.res):[];}
 clickMuseum71(x:number,y:number,choice?:number){
   this.budget(false,false,false,true);if(!this.museumPointer71)throw new Error('No reviewed museum pointer interaction');
   const q=museumInteraction(this.snapshot,this.state,this.gridFor(329),this.res,x,y,choice);
   if(this.museum71Talks.some(t=>t.slot===q.slot&&(q.slot!==10||t.choice===0||choice===1)))
     throw new Error('Reviewed museum conversation already committed');
   if(q.kind==='choice')return q;
   this.current=copy({...this.snapshot,world:q.world});this.scriptState=q.state;this.trace=q.trace;
   const op={kind:'east71-click' as const,x,y,...(choice===undefined?{}:{choice})};
   this.museum71Talks.push({slot:q.slot,x,y,...(choice===undefined?{}:{choice}),lines:q.lines});this.operations.push(op);
   this.note='原博物館点击及选择已完成，核对原世界和正式状态。';return {kind:'end' as const};
 }
 get canStartEast72(){
   return !!this.east71&&!this.east72&&this.current.entryId===328&&this.current.previewPlayerTile?.x===39&&this.current.previewPlayerTile.y===17&&
     this.state.flags.includes(713)&&!this.state.flags.includes(703)&&this.state.recordIds.includes(125);
 }
 startEast72(){
   this.budget(false,false,false,true);
   if(!this.canStartEast72||!this.res.frameSize||this.current.world.entry(306).entities.records[15].field08!==0)
     throw new Error('Reach verified museum return with original chick active');
   this.res.program.chick().instruction(0);this.east72=initialChickRun();
   this.trace=[];this.operations.push({kind:'east72-start'});this.note='开启原小鸡MAPW500与寻找多多的实际任务。';
 }
 get chickPointer72(){return !!this.east72&&chickActive(this.current,this.scriptState);}
 get chickBoxes72(){return this.chickPointer72?chickPointerBoxes(this.snapshot,this.state,this.gridFor(this.current.entryId),this.res):[];}
 clickChick72(x:number,y:number){
   this.budget(false,false,false,true);
   if(!this.chickPointer72)throw new Error('No active reviewed chick');
   const q=captureChick(this.snapshot,this.state,this.gridFor(this.current.entryId),this.res,x,y);
   this.current=copy(q.snapshot);this.scriptState=q.state;this.trace=q.trace;
   delete this.east72!.cursor;delete this.east72!.path;
   this.operations.push({kind:'east72-capture',x,y});this.note='原314捕获多多，实际道具120、旗标703、记录126已提交。';
 }
 get deliveryPointer72(){
   return !!this.east72&&!this.east72Reward&&this.current.entryId===329&&this.scriptState.flags.includes(703)&&this.scriptState.recordIds.includes(126);
 }
 deliverChick72(x:number,y:number){
   this.budget(false,false,false,true);if(!this.deliveryPointer72)throw new Error('No reviewed chick delivery');
   const q=returnChick(this.snapshot,this.state,this.gridFor(329),this.res,x,y);
   this.scriptState=q.state;this.trace=q.trace;this.east72Reward={lines:q.lines,audioCues:q.audioCues};
   this.operations.push({kind:'east72-return',x,y});this.note='原313奖励分支执行完成。';
 }
 get canStartEast73(){
   return !!this.east72Reward&&!this.east73&&this.current.entryId===328&&this.current.previewPlayerTile?.x===39&&this.current.previewPlayerTile.y===17&&
     this.scriptState.flags.includes(703)&&this.scriptState.inventory.some(i=>i.id===123)&&!this.scriptState.flags.includes(901);
 }
 startEast73(){
   this.budget(false,false,false,true);
   if(!this.canStartEast73||!this.res.frameSize||!this.res.combination)throw new Error('Reach verified chick reward and load original recipe catalog');
   const r=this.res.combination.match(122,123);
   if(!r||r.result!==124||!r.selectable||r.requiredLevel!==5)throw new Error('Original combination recipe mismatch');
   this.east73=true;this.trace=[];this.operations.push({kind:'east73-start'});
   this.note='开启青草公路、山姆家与伊羅娜的原猜数字任务。';
 }
 get ilonaPointer73(){return this.east73&&this.current.entryId===353&&!this.scriptState.flags.includes(901);}
 get ilonaBox73(){return this.ilonaPointer73?ilonaBox(this.snapshot,this.gridFor(353),this.res):undefined;}
 playIlona73(x:number,y:number,choices:readonly number[]){
   this.budget(false,false,false,true);
   if(!this.ilonaPointer73)throw new Error('No reviewed Ilona interaction');
   const q=playIlona(this.snapshot,this.state,this.gridFor(353),this.res,x,y,choices);
   if(q.kind==='choice')return q;
   this.scriptState=q.state;this.trace=q.trace;this.guess73={won:q.won,lines:q.lines,choices:[...choices],menus:q.menus,audioCues:q.audioCues};
   this.operations.push({kind:'east73-guess',x,y,choices:[...choices]});
   this.note=q.won?'原猜数字奖励：消毒水一瓶。':'原猜数字菜单已结束。';return {kind:'end' as const,won:q.won};
 }
 get canCombine73(){
   return !!this.guess73?.won&&!this.combination73&&!!this.res.combination&&this.scriptState.flags.includes(54)&&
      this.scriptState.inventory.some(i=>i.id===122&&i.count>0)&&this.scriptState.inventory.some(i=>i.id===123&&i.count>0)&&
      (this.scriptState.battle?.slots[4].level??0)>=5;
 }
 combine73(){
   this.budget(false,false,false,true);if(!this.canCombine73)throw new Error('Original materials or PDA combination unavailable');
   const q=this.res.combination!.combine(this.state.inventory,122,123,this.state.battle!.slots[4].level);
   if(q.recipe.result!==124||q.recipe.requiredLevel!==5||q.atCap)throw new Error('Original combination outcome mismatch');
   this.scriptState={...this.scriptState,inventory:q.inventory};this.combination73=structuredClone(q);
   this.trace=[];this.operations.push({kind:'east73-combine'});this.note='PDA原MAPZ配方122+123→124，原等级门槛5，不扣创意点。';
 }
 get routeObservation69(){
   if(!this.east69||this.current.entryId!==361)return [];
   return planReviewedRoad(this.current,this.gridFor(361),{x:26,y:20},this.residencePolicies);
 }
 private get residencePolicies(){return this.east73?GUESS_POLICIES:this.east72?CHICK_POLICIES:this.east71?MUSEUM_POLICIES:this.east70&&this.state.flags.includes(801)?EAST_POINTER_POLICIES:this.east69?EAST_RESIDENT_RUNTIME_POLICIES:this.east68?EAST_HANSEN_POLICIES:this.east67?EAST_NEIGHBOR_POLICIES:EAST_RESIDENCE_POLICIES;}
 private get residentRules(){return this.east68?[...REVIEWED_RESIDENTS,...HANSEN_RESIDENTS]:REVIEWED_RESIDENTS;}
 private residentRule67(key:ResidentRule['key']){
   if(!this.east67||this.east67Talks.some(t=>t.key===key))throw new Error('Resident branch not available');
   const r=this.residentRules.find(q=>q.key===key);
   if(!r||!residentAllowed(this.current,this.scriptState,r))throw new Error('Original resident branch conditions not met');
   return r;
 }
 canTalkResident67(key:ResidentRule['key']){
   try{const r=this.residentRule67(key);return residentAdjacent(this.current,this.gridFor(r.scene),r);}catch{return false;}
 }
 talkResident67(key:ResidentRule['key']){
   this.budget(false,false,false,true);const r=this.residentRule67(key);
   const q=runReviewedResident(this.snapshot,this.state,this.gridFor(r.scene),this.res,r);
   this.scriptState=q.state;this.trace=q.trace;this.east67Talks.push({key,lines:q.lines});this.operations.push({kind:'east67-resident',key});
   this.note='原居民对话'+r.reference+'完成，实际原旗标及原终止边界核验通过。';
 }
 get residencePortals67(){
   return this.east67?roadPolicy(this.current,this.residencePolicies).portals.map(p=>p.destination):[];
 }
 get residentChoices67(){
   return this.east67?this.residentRules.filter(r=>!this.east67Talks.some(t=>t.key===r.key)&&residentAllowed(this.current,this.scriptState,r)).map(r=>r.key):[];
 }
 routePortal67(destination:number){
   if(!this.residencePortals67.includes(destination))throw new Error('Unreviewed residence destination');
   return planReviewedRoad(this.current,this.gridFor(this.current.entryId),undefined,this.residencePolicies,destination);
 }
 guidePortal67(destination:number){
   if(!this.residencePortals67.includes(destination))throw new Error('Unreviewed residence destination');
   for(let steps=0,waits=0;steps<300&&this.current.entryId!==destination;){
     let route:PathDirection[];
     try{route=this.routePortal67(destination);}
     catch(e){
       if(this.residenceHidden66||!(e instanceof Error)||e.message!=='No route within reviewed original road policies'||waits>=60)throw e;
       this.waitEast63(4);waits++;continue;
     }
     if(!route.length)throw new Error('No actual original portal step');
     this.move(route[0]);steps++;
   }
   if(this.current.entryId!==destination)throw new Error('Reviewed residence route budget exceeded');
 }
 routeResident67(key:ResidentRule['key']){
   const r=this.residentRule67(key);return planResidentApproach(this.current,this.gridFor(r.scene),r,this.residencePolicies);
 }
 guideResident67(key:ResidentRule['key']){
   for(let i=0;i<100&&!this.canTalkResident67(key);i++){
     const route=this.routeResident67(key);if(!route.length)throw new Error('No original adjacent resident step');
     this.move(route[0]);
   }
   if(!this.canTalkResident67(key))throw new Error('Resident route budget exceeded');
 }
 private moveResidence66(direction:PathDirection){
   this.budget(false,false,false,true);if(!this.east66||!this.east63||!this.east65)throw new Error('Residence not opened');
   const q=moveReviewedRoad(this.snapshot,this.state,direction,this.res,this.residencePolicies);
   const r=advanceCampaignWorldTime(q.snapshot,q.state,this.east63,1);
   let next:SceneScriptSnapshot=r.snapshot,ducks=this.east65;
   if([306,318,317,313,316].includes(next.entryId)){
     const a=advanceDucks(next,this.gridFor(next.entryId),ducks,fieldContactResources(this.res),4);
     next=a.snapshot;ducks=a.run;
   }
   let residents=this.east69;
   if(residents){
     const a=advanceHansen(next,this.gridFor(next.entryId),residents,this.res,Array.from({length:4},()=>r.run.clock));
     next=a.snapshot;residents=a.run;
   }
   if(this.east70&&next.entryId===310)next=prepareShedPointer(next,this.gridFor(310),this.res);
   if(this.east71&&next.entryId===329)next=prepareMuseumPointer(next,this.gridFor(329),this.res);
   if(this.east73&&next.entryId===353)next=prepareIlona(next,this.gridFor(353),this.res);
   let chick=this.east72;
   if(chick&&chickActive(next,r.state)){
     const a=advanceChick(next,r.state,this.gridFor(next.entryId),chick,this.res,4);
     next=a.snapshot;chick=a.run;
   }
   this.current=copy(next);this.scriptState=r.state;this.east63=r.run;this.east65=ducks;this.east69=residents;this.east72=chick;this.trace=q.trace;
   this.ticks+=q.ticks;this.walked++;this.transfers+=q.transfers;this.operations.push({kind:'move',direction});
   this.note=q.transfers?'原门户抵达'+next.entryId+(this.residenceHidden66?'；原随行槽type3隐藏。':'；原随行槽type17恢复。'):'逐格原住宅/公路移动，保留随行资料。';
 }
 private moveEast63(direction:PathDirection){
   this.budget(false,false,false,true);if(!this.east63||this.current.entryId!==306)throw new Error('East road not activated');
   if(this.east64Won&&!this.east65)throw new Error('Post ORC18 map route not reviewed');
   const s=this.snapshot,st=this.state,g=this.gridFor(306),policy=this.east65?EAST_AMBIENT_ROAD_POLICIES:this.east64?EAST_CONTACT_ROAD_POLICIES:EAST_ROAD_POLICIES;
   if(this.east64&&!this.east64Won){
     if(!Object.hasOwn(directions,direction))throw new Error('Invalid original walk direction');
     const p=s.previewPlayerTile!,[dx,dy]=directions[direction],n={x:p.x+dx,y:p.y+dy};
     if(!roadPosition(roadPolicy(s,policy),g,n))throw new Error('Outside reviewed east contact road');
     const bump=contactBump(s,g,this.fieldActors!,EAST_CONTACT_BINDINGS,n);
     if(bump){this.stageFieldContact(s,st,{...structuredClone(this.fieldActors!),contact:bump});this.operations.push({kind:'move',direction});return;}
   }
   const q=moveReviewedRoad(s,st,direction,this.res,policy);
   if(q.transfers||q.snapshot.entryId!==306)throw new Error('Unreviewed east road transfer');
   const r=advanceCampaignWorldTime(q.snapshot,q.state,this.east63,1);
   if(this.east65){
     const a=advanceDucks(r.snapshot,g,this.east65,fieldContactResources(this.res),4);
     this.current=copy(a.snapshot);this.scriptState=r.state;this.east65=a.run;
   }else if(this.east64&&!this.east64Won){
     const a=advanceContactActors(r.snapshot,g,this.fieldActors!,EAST_CONTACT_BINDINGS,fieldContactResources(this.res),4);
     this.stageFieldContact(a.snapshot,r.state,a.run);
   }else{this.current=copy(r.snapshot);this.scriptState=r.state;}
   this.east63=r.run;
   this.walked++;this.ticks+=q.ticks;this.operations.push({kind:'move',direction});
   if(!this.fieldEncounter){this.trace=q.trace;this.note='实际原步道逐格移动、随行与区域事件；Web每步一个原时间计数器更新。';}
 }
 private moveField59(direction:PathDirection){
   this.budget(false,false,false,true);
   if(this.fieldActors){
     if(this.current.entryId!==300)throw new Error('Next scene exploration is not reviewed');
     if(!Object.hasOwn(directions,direction))throw new Error('Invalid original walk direction');
     const s=this.snapshot,st=this.state,g=this.gridFor(300),p=s.previewPlayerTile!,[dx,dy]=directions[direction],n={x:p.x+dx,y:p.y+dy};
     const policy=this.field62Wins.length===2?FIELD_EXIT_POLICIES:this.field62West?FIELD_FAR_WEST_POLICIES:this.field62?FIELD_WEST_POLICIES:FIELD_ROAD_POLICIES.map(q=>q.scene===300?{...q,bounds:{...q.bounds,left:150,top:15}}:q);
     if(!roadPosition(roadPolicy(s,policy),g,n))throw new Error('Outside reviewed active contact road');
     const bump=contactBump(s,g,this.fieldActors,FIELD_CONTACT_BINDINGS,n);
     if(bump){
       this.stageFieldContact(s,st,{...structuredClone(this.fieldActors),contact:bump});
       this.operations.push({kind:'move',direction});return;
     }
     const q=moveReviewedRoad(s,st,direction,this.res,policy);
     if(q.snapshot.entryId!==300){
       if(!this.field62West||this.field62Wins.length!==2||q.snapshot.entryId!==306||this.fieldActors.actors.length||q.transfers!==1)
         throw new Error('Unsupported next field scene transfer');
       this.current=copy(q.snapshot);this.scriptState=cloneScriptState(q.state);this.trace=q.trace;this.walked++;
       this.ticks+=q.ticks;this.transfers+=q.transfers;
       this.operations.push({kind:'move',direction});this.note='原田野路region9门户已进入東部公路306；下一场景探索尚未开放。';return;
     }
     const seed=this.field62West?reconcileContactBehavior(s,q.snapshot,this.fieldActors):this.fieldActors;
     const r=advanceContactActors(q.snapshot,g,seed,FIELD_CONTACT_BINDINGS,fieldContactResources(this.res),4);
     this.stageFieldContact(r.snapshot,q.state,r.run);this.ticks+=q.ticks;this.transfers+=q.transfers;this.walked++;
     if(!this.fieldEncounter){this.trace=q.trace;this.note='实际逐格移动及四次原野貓调度。';}
   }else{
     const q=moveReviewedRoad(this.snapshot,this.state,direction,this.res);
     this.current=q.snapshot;this.scriptState=q.state;this.trace=q.trace;this.ticks+=q.ticks;this.transfers+=q.transfers;this.walked++;
     this.note=q.transfers?'已执行原门户进入田野路300。':q.hits.length?'已执行原区域事件并验证效果。':'已完成通用道路逐格移动与随行。';
   }
   this.operations.push({kind:'move',direction});
 }
 get canStartRetry58(){return this.duelRecovered&&!this.duel58&&this.current.entryId===222&&this.scriptState.flags.includes(522)&&!this.scriptState.flags.includes(521);}
 startRetry58(){
   this.budget(false,true);if(!this.canStartRetry58)throw new Error('Recover the actual first duel defeat before retrying');
   this.duel58=true;this.operations.push({kind:'duel58-start'});this.note='原522重试路线开启；可使用现有PDA补充物资。';
 }
 get canCrossDuelRoad(){return this.duel56&&this.current.entryId===202&&this.current.previewPlayerTile?.x===1&&this.current.previewPlayerTile.y===25;}
 get routeToLab(){return this.lab53&&!this.rematch54&&!this.rematchDone?planLabRoute(this.current,this.gridFor(this.current.entryId),this.return54):[];}
 get canOpenLabDoor(){return this.lab53&&this.current.entryId===484&&labDoorDirection(this.current,this.gridFor(484))!==undefined;}
 openLabDoor(){
   this.budget();if(!this.canOpenLabDoor)throw new Error('Approach original locked laboratory door');
   const s=this.snapshot,g=this.gridFor(484),direction=labDoorDirection(s,g)!;
   const r=openLabDoor(s,this.state,g,this.res),lead=s.explicitFrames!.find(f=>f.target==='player')!,idle=this.res.animations.begin(23,direction,lead.cursor.frame,true).cursor;
   this.res.validateFrame(idle.frame);r.snapshot.playerDirection=direction;
   r.snapshot.explicitFrames=r.snapshot.explicitFrames!.map(f=>f.target==='player'?{target:'player',cursor:idle}:f);
   this.current=r.snapshot;this.scriptState=r.state;this.trace=r.trace;
   this.operations.push({kind:'lab53-door'});this.note='原调查脚本119：实验室门已打开。';
 }
 get canTalkLab(){return this.lab53&&!this.scriptState.flags.includes(516)&&labTalkApproach(this.current);}
 talkLab(){
   this.budget();if(!this.canTalkLab)throw new Error('Reach actual A-Ji before reporting');
   const r=runUmbrellaUpgrade(this.snapshot,this.state,this.equipment,this.umbrellaClock,this.res);
   this.current=r.snapshot;this.scriptState=cloneScriptState(r.state);
   for(let i=0;i<5;i++)this.equipment[i]=r.equipment[i].slice();
   this.umbrellaClock=r.clock;this.labOutcome=r.outcome;this.labLines=r.dialogues;this.labEvents=r.events;this.trace=r.trace;
   this.operations.push({kind:'lab53-talk'});
   this.note=r.outcome==='completed'?'原版強化傘155已取得，旗标516正式生效。':
     r.outcome==='waiting'?'原版阿吉提示：还未到一小时。':'原版铁丝和雨傘已交付；改装计时器清零。';
 }
 waitUmbrella(calls:number){
   this.budget();if(!this.lab53||this.current.entryId!==493||!this.umbrellaClock)throw new Error('No active laboratory upgrade clock');
   const r=advanceUmbrellaClock(this.state,this.umbrellaClock,calls);
   this.scriptState=r.state;this.umbrellaClock=r.clock;this.umbrellaCalls+=r.calls;this.trace=[];
   this.operations.push({kind:'lab53-wait',calls});this.note=umbrellaReady(r.clock)?'原计时阈值已达到一小时，请与阿吉交谈。':'已推进原数值改装计时器。';
 }
 get canFightRematch54(){return !!this.rematch54;}
 guideRematch54(){
   if(!this.rematch54)throw new Error('Reach the real rematch battle request');
   const g=guideUmbrellaRematch(this.rematch54,this.equipment,this.res);
   this.finishRematch54(g.commands);
 }
 finishRematch54(commands:readonly BattleReplayCommand[]){
   this.budget(true);if(!this.rematch54)throw new Error('No suspended original rematch');
   const r=finishUmbrellaRematch(this.rematch54,this.equipment,this.skills,commands,this.res);
   this.current=r.snapshot;this.scriptState=cloneScriptState(r.state);
   for(const slot of r.report.slots)this.skills[slot.slot]=slot.skillSlots.slice();
   this.trace=r.trace;this.rematchDone={lines:[...this.rematch54.dialogues,...r.dialogues],events:this.rematch54.events+r.events,
     actions:r.settlement.actions,consumedBandages:r.report.consumedBandages};
   this.rematch54=undefined;
   this.operations.push({kind:'rematch54-victory',commands:structuredClone([...commands])});
   this.note='原强化傘再战胜利；原阿吉无线电剧情正常@@，517已生效。';
 }
 private moveLab53(direction:PathDirection){
   this.budget();if(this.trainingDone&&!this.duel56||this.rematchDone&&!this.training55)throw new Error('Next original road progression not migrated');if(!Object.hasOwn(directions,direction))throw new Error('Invalid laboratory walk direction');
   let s=this.snapshot,state=this.state;const e=s.world.entry(s.entryId),g=this.gridFor(e.id),p=s.previewPlayerTile!,[dx,dy]=directions[direction];
   const n={x:p.x+dx,y:p.y+dy,direction};
   if(!labPosition(e.id,g,n,(this.return54&&!this.training55||this.duel56)))throw new Error('Outside verified laboratory route');
   const occ=markInitialOccupancy(g,e),lead=s.explicitFrames!.find(f=>f.target==='player')!,walk=this.res.animations.begin(1,direction,lead.cursor.frame,true).cursor;
   this.res.validateFrame(walk.frame);
   const f=walk.frame;
   if(f.tileOffsetX||f.tileOffsetY)throw new Error('Unsupported lab lead frame offset');
   if(!probeFootprint(occ,n.x,n.y,f.footprintWidth,f.footprintHeight).allowed)throw new Error('Original lab walk footprint blocked; interact with the door when adjacent');
   const hits=labEntered(occ,readSceneTriggers(this.res.catalog,e,g),p,n,f.footprintWidth,f.footprintHeight);
   if(hits.some(h=>!labHitAllowed(e.id,h,(this.return54&&!this.training55||this.duel56))||this.training55&&!this.duel56&&h.action.kind==='portal'&&!(e.id===202&&h.action.entryId===201||e.id===201&&h.action.entryId===476))||hits.filter(h=>h.action.kind==='portal').length>1)throw new Error('Unmigrated laboratory route event');
   const portal=hits.find(h=>h.action.kind==='portal'),trace:ScriptTrace[]=[];
   let stagedRematch:ReturnType<typeof beginUmbrellaRematch>|undefined;
   const gate=(this.return54&&!this.training55||this.duel56)&&e.id===481&&hits.some(h=>h.action.kind==='script'&&h.action.scriptId===110);
   if(gate&&(n.x!==0||n.y!==21))throw new Error('Original courtyard gate approach required');
   const rematch=this.return54&&!this.training55&&!this.duel56&&e.id===202&&hits.some(h=>h.action.kind==='script'&&h.action.scriptId===247);
   if(rematch&&(n.x!==57||n.y!==26))throw new Error('Reach original rematch approach (57,26)');
   const loop=new RiceBehaviorRehearsal(s,state,this.res.program,g,this.res.animations,this.res.validateFrame,true,true,true);
   loop.exploreCell(n);
   if(!portal&&!gate){
     loop.advanceToCycle(1,12000);
     if(loop.status.cycles!==1||loop.status.pc!==0||loop.status.path)throw new Error('Laboratory follower cycle incomplete');
   }
   s=loop.sceneSnapshot;let ticks=loop.status.tick,transfers=0;
   const c=restoreCameraAt(g,g.dataOffset+4*(n.y*g.width+n.x)).camera;
   s.cinematicCamera={x:c.x,y:c.y,targetX:c.x,targetY:c.y,frame:s.cinematicCamera!.frame};
   for(const h of hits){
     if(h.action.kind!=='script')continue;
     if(gate&&h.action.scriptId===110){
       const vm=new ScriptVM(this.res.chapters,{chapter:1,kind:'index',value:110},state,{sceneChapter:1,previewOnly:true,scene:{
         world:s.world,entryId:481,previewPlayerId:1,previewPlayerTile:{x:n.x,y:n.y},playerAnimation:1,playerDirection:direction,
         animations:this.res.animations,validateFrame:this.res.validateFrame,riceExitGate:true,postBaseExitGate:true,errandMap:this.res.loadGrid,
         cinematic:{camera:s.cinematicCamera!,bounds:{x:g.width-40,y:g.height-25},initialCursors:[],
           movement:{grid:g,leadOffset:g.dataOffset+4*(n.y*g.width+n.x)}}}});
       const result=vm.run(),q=vm.sceneSnapshot;
       if(result.kind!=='end'||q?.entryId!==479||q.transitionCount!==1||vm.trace.at(-1)?.offset!==0x6a87||
          !same({...result.state,audio:state.audio},state))throw new Error('Original courtyard gate did not reach @@');
       state=result.state;trace.push(...vm.trace);
     }else if(rematch&&h.action.scriptId===247){
       const r=beginUmbrellaRematch(s,state,this.res);stagedRematch=r;s=r.snapshot;state=r.state;trace.push(...r.trace);
     }else{
       const r=runLabRegion(s,state,h.action.scriptId,g,this.res);s=r.snapshot;state=r.state;trace.push(...r.trace);
     }
   }
   if(gate||portal?.action.kind==='portal'){
     const dest=s.world.entry(gate?479:(portal!.action as {kind:'portal';entryId:number}).entryId),ng=this.gridFor(dest.id);
     s=transferCampaignParty(s,dest,ng,this.res.animations,this.res.validateFrame,false,true,(this.return54&&!this.training55||this.duel56));
     if(!gate)state=cloneScriptState({...state,audio:{current:[...dest.musicIds,...dest.musicParameters],saved:state.audio?.saved?.slice()}});
     const f=this.res.animations.begin(23,s.playerDirection!,walk.frame,true).cursor;this.res.validateFrame(f.frame);
     s.explicitFrames!.push({target:'player',cursor:f});
     const following=new RiceBehaviorRehearsal(s,state,this.res.program,ng,this.res.animations,this.res.validateFrame,true,true,true);
     following.advanceToCycle(1,12000);
     if(following.status.cycles!==1||following.status.pc!==0||following.status.path)throw new Error('Laboratory destination follower cycle incomplete');
     s=following.sceneSnapshot;ticks+=following.status.tick;transfers=1;
   }
   const idle=this.res.animations.begin(23,s.playerDirection!,s.explicitFrames!.find(f=>f.target==='player')!.cursor.frame,true).cursor;
   this.res.validateFrame(idle.frame);s.playerAnimation=23;s.explicitFrames=s.explicitFrames!.map(f=>f.target==='player'?{target:'player',cursor:idle}:f);
   if(this.umbrellaClock&&!umbrellaReady(this.umbrellaClock)){
     const r=advanceUmbrellaClock(state,this.umbrellaClock,1);state=r.state;this.umbrellaClock=r.clock;this.umbrellaCalls+=r.calls;
   }
   this.current=s;this.scriptState=cloneScriptState(state);this.rematch54=stagedRematch;this.trace=trace;this.transfers+=transfers;this.walked++;this.ticks+=ticks;
   this.operations.push({kind:'move',direction});this.note=this.rematch54?'原247/516剧情已抵达真实第三次战斗请求。':portal||gate?'已经由原足迹事件格进入场景'+s.entryId+'。':'已完成原地形逐格移动与随行。';
 }
 get canStartRoad52(){return !this.road52&&this.huntResult==='success'&&this.scriptState.flags.includes(511);}
 startRoad52(){
   this.budget();if(!this.canStartRoad52)throw new Error('Finish the actual wire quest first');
   this.road52=true;this.operations.push({kind:'road52-start'});this.note='已开放大兵路后续原区域248/250。';
 }
 get routeToRoadPlot(){
   if(!this.road52||this.current.entryId!==222||this.scriptState.flags.includes(524))return [];
   return this.routeTo({x:this.scriptState.flags.includes(509)?67:158,y:26});
 }
 get huntPigs(){return this.huntRun&&this.current.entryId===222?huntPigLocations(this.current,this.gridFor(222)):[];}
 get canReportHunt(){return !!this.huntRun&&canReportPigHunt(this.current,this.scriptState);}
 get canActivateHunt(){return this.current.entryId===222&&!!this.huntClock&&!this.huntRun&&!this.huntResult&&this.scriptState.recordIds.includes(65);}
 startHuntPatrol(){
   this.budget();if(!this.canActivateHunt)throw new Error('Reach hunt road before enabling patrol');
   const run=beginPigHuntRun(this.snapshot,this.state,this.res);
   this.huntRun=run;this.huntClock=huntElapsed(run);this.operations.push({kind:'hunt51-start'});this.note='原版小猪巡回已开启。Web计时场景08:00，逐步推进原数值时钟。';
 }
 private advanceHunt(out:SceneScriptSnapshot,state:ScriptState,run:PigHuntRun,calls:number,patrol=true){
   return advancePigHunt(out,state,run,this.res,calls,patrol);
 }
 waitHunt(calls:number){
   this.budget();if(!this.huntRun||huntExpired(this.huntRun))throw new Error('No active hunt timer');
   const r=this.advanceHunt(this.snapshot,this.state,this.huntRun,calls);
   this.current=r.snapshot;this.scriptState=cloneScriptState(r.state);this.huntRun=r.run;this.huntClock=huntElapsed(r.run);
   this.operations.push({kind:'hunt51-wait',calls});this.trace=[];this.note=huntExpired(r.run)?'原任务计时达到三小时；请返回小琴处。':'已推进原小猪行为和任务时钟。';
 }
 reportHunt(){
   this.budget();if(!this.huntRun||!this.canReportHunt)throw new Error('Reach original Xiao Qin report actor');
   const r=reportPigHunt(this.snapshot,this.state,this.huntRun,this.res);
   this.current=r.snapshot;this.scriptState=cloneScriptState(r.state);this.trace=r.trace;this.huntLines=r.dialogues;
   this.operations.push({kind:'hunt51-report'});
   if(r.outcome!=='incomplete'){this.huntResult=r.outcome;this.huntRun=undefined;this.huntClock=undefined;}
   this.note=r.outcome==='success'?'原版任务交付成功：取得鐵絲92。':r.outcome==='expired'?'原版超时分支：任务已结束，未取得鐵絲。':'原版提示：还有小猪未捕捉。';
 }
 /** Optional Web direction guide to a currently reachable blocked pig
  * footprint. Every subsequent actual step is validated again. */
 huntGuide(){
   if(!this.huntRun||huntExpired(this.huntRun)||this.current.entryId!==222)return undefined;
   const s=this.current,g=this.gridFor(222),e=s.world.entry(222),p=s.previewPlayerTile!,occ=markInitialOccupancy(g,e),regions=readSceneTriggers(this.res.catalog,e,g);
   const nodes=[{...p,parent:-1,direction:4 as PathDirection}],seen=new Set([p.y*g.width+p.x]);
   for(let i=0;i<nodes.length;i++){
     const q=nodes[i];
     for(const direction of [4,2,0,6] as const){
       const [dx,dy]=directions[direction],n={x:q.x+dx,y:q.y+dy,parent:i,direction};
       if(!this.inside(n,222)||enteredTriggers(regions,q,n).some(h=>!this.allowedHit(h)))continue;
       const k=n.y*g.width+n.x;
       const pass=probeFootprint(occ,n.x,n.y,3,1).allowed;
       const slot=pass?undefined:pigBump(s,g,n,3,1,occ);
       if(slot!==undefined){
         let first=direction;for(let j=i;j>0;j=nodes[j].parent)first=nodes[j].direction;
         return {direction:first,slot,distance:(()=>{let count=1;for(let j=i;j>0;j=nodes[j].parent)count++;return count;})()};
       }
       if(seen.has(k)||!pass)continue;
       seen.add(k);nodes.push(n);
     }
   }
 }
 
 get canStartHunt(){return !this.huntResult&&pigHuntApproach(this.current,this.scriptState,this.res);}
 get huntOffer(){return this.canStartHunt?runPigHuntStart(this.snapshot,this.state,1,this.res).dialogues:[];}
 get routeToHunt(){
   if(this.current.entryId===222||this.scriptState.recordIds.includes(65)&&!this.huntRun||this.huntResult)return [];
   return this.routeTo({x:99,y:23});
 }
 get routeToApple(){
   if(this.current.entryId===222||this.current.world.entry(202).entities.records[apple.slot].field08===3)return [];
   return this.routeTo(apple);
 }
 get routeToRoad(){
   if(this.current.entryId===222)return [];
   return this.routeTo({x:1,y:25});
 }
 get routeToRoadReturn(){return this.current.entryId===222?this.routeTo({x:291,y:26}):[];}
 private gridFor(id:number){
   if([202,223].includes(id))return this.res.grid;
   if((this.east73&&[307,333,340,341,353,354].includes(id)||this.east71&&[329,330,331,332,263,264,328].includes(id)||this.east70&&[308,305].includes(id)||this.east69&&[310,316].includes(id)||this.east68&&[359,360,311,314,315,361,362,313].includes(id)||this.east67&&[309,317].includes(id)||this.east66&&[312,318,319,320,321,322].includes(id)||id===222||this.field59&&(id===300||this.field62Wins.length===2&&id===306)||this.lab53&&[201,476,478,480,484,493,495,485,481,479,477].includes(id))&&this.res.loadGrid)return this.res.loadGrid(this.current.world.entry(id));
   throw new Error('Missing original road map');
 }
 private routeTo(goal:{x:number;y:number}){
   const p=this.current.previewPlayerTile!,e=this.current.world.entry(this.current.entryId),g=this.gridFor(e.id),occ=markInitialOccupancy(g,e),regions=readSceneTriggers(this.res.catalog,e,g);
   const nodes=[{...p,parent:-1,direction:4 as PathDirection}],seen=new Set([p.y*g.width+p.x]);
   for(let i=0;i<nodes.length;i++){
     const q=nodes[i];if(q.x===goal.x&&q.y===goal.y){
       const route:PathDirection[]=[];for(let j=i;j>0;j=nodes[j].parent)route.push(nodes[j].direction);return route.reverse();
     }
     for(const direction of [4,2,0,6] as const){
       const [dx,dy]=directions[direction],n={x:q.x+dx,y:q.y+dy,parent:i,direction},k=n.y*g.width+n.x;
       if(this.road52&&e.id===222&&n.x===67&&(n.x!==goal.x||n.y!==goal.y))continue;
       if(!this.inside(n,e.id)||seen.has(k)||!probeFootprint(occ,n.x,n.y,3,1).allowed||
         enteredTriggers(regions,q,n).some(h=>!this.allowedHit(h)))continue;
       nodes.push(n);seen.add(k);
     }
   }
   throw new Error('No supported lead route to original target');
 }
 move(direction:PathDirection){
   if(this.east66){this.moveResidence66(direction);return;}
   if(this.east63&&this.current.entryId===306){this.moveEast63(direction);return;}
   if(this.field59){this.moveField59(direction);return;}
   if(this.lab53&&!(this.duel56&&this.current.entryId===222)){this.moveLab53(direction);return;}
   this.budget(false,false,true);
   if(this.duel58&&this.duelRecovered&&this.current.entryId!==222)throw new Error('Retry exploration confined to road222');
   if(!Object.hasOwn(directions,direction))throw new Error('Invalid V4 direction');
   const s=this.snapshot,state=this.state,g=this.gridFor(s.entryId),e=s.world.entry(s.entryId),p=s.previewPlayerTile!,[dx,dy]=directions[direction],n={x:p.x+dx,y:p.y+dy,direction};
   if(!this.inside(n,e.id))throw new Error('Outside current verified post-victory walking boundary');
   const hits=enteredTriggers(readSceneTriggers(this.res.catalog,e,g),p,n);
   if(hits.some(h=>!this.allowedHit(h))||hits.length>1)throw new Error('Unmigrated post-victory region');
   if(!probeFootprint(markInitialOccupancy(g,e),n.x,n.y,3,1).allowed){
     const run=this.huntRun,slot=run&&!huntExpired(run)?pigBump(s,g,n,3,1):undefined;
     if(run&&slot!==undefined){
       const hit=capturePig(s,state,run,slot,this.res);
       const lead=hit.snapshot.explicitFrames!.find(f=>f.target==='player')!;
       lead.cursor=this.res.animations.begin(23,direction,lead.cursor.frame,true).cursor;this.res.validateFrame(lead.cursor.frame);
       hit.snapshot.playerDirection=direction;
       const r=this.advanceHunt(hit.snapshot,hit.state,hit.run,1);
       this.current=r.snapshot;this.scriptState=cloneScriptState(r.state);this.huntRun=r.run;this.huntClock=huntElapsed(r.run);
       this.trace=hit.trace;this.operations.push({kind:'move',direction});this.note=`原碰撞脚本：捕获小豬 ${r.run.captured.length}/7。`;return;
     }
     throw new Error('Original walk footprint blocked');
   }
   const loop=new RiceBehaviorRehearsal(s,state,this.res.program,g,this.res.animations,this.res.validateFrame,true,true,this.duel56);
   loop.exploreCell(n);
   loop.advanceToCycle(1,12000);
   if(loop.status.cycles!==1||loop.status.pc!==0||loop.status.path||(!this.road52&&loop.status.failedPaths))throw new Error('Post-victory follower cycle incomplete');
   let out=loop.sceneSnapshot;
   const lead=out.explicitFrames!.find(f=>f.target==='player')!;
   lead.cursor=this.res.animations.begin(23,direction,lead.cursor.frame,true).cursor;this.res.validateFrame(lead.cursor.frame);
   if(lead.cursor.frame.tileOffsetX||lead.cursor.frame.tileOffsetY)throw new Error('Unsupported post-victory lead idle');
   out.playerAnimation=23;out.playerDirection=direction;
   const c=restoreCameraAt(g,g.dataOffset+4*(n.y*g.width+n.x)).camera;
   out.cinematicCamera={x:c.x,y:c.y,targetX:c.x,targetY:c.y,frame:out.cinematicCamera!.frame};
   let trace:ScriptTrace[]=[],nextState=state,stagedDuel:ReturnType<typeof beginBaiMeiDuel>|undefined;
   if(this.road52&&hits.length&&hits[0].action.kind==='script'&&[248,250].includes(hits[0].action.scriptId)){
     const id=hits[0].action.scriptId as 248|250;
     if(this.duel56&&id===250){
       const r=beginBaiMeiDuel(out,state,this.res);stagedDuel=r;out=r.snapshot;nextState=r.state;trace=r.trace;
     }else if(!state.flags.includes(id===248?509:510)){
       const r=runRoadPlot(out,state,id,this.res);out=r.snapshot;nextState=r.state;trace=r.trace;
       this.roadLines=r.dialogues;this.roadEvents=r.events;
     }else{
       const r=new CampaignScriptSession(out,state,{kind:'region',reference:id},g,this.res).finishInstant();
       if(!same(r.state,state)||!same(r.snapshot.world.exportEdits(),out.world.exportEdits()))throw new Error('Unexpected road repeat mutation');
       trace=r.trace;
     }
   }
   else if(hits.length&&hits[0].action.kind==='script'&&hits[0].action.scriptId===247){
     // Original 4789 -> 4FCF -> 4FD5 -> 550A; flag516 unset.
     const session=new CampaignScriptSession(out,state,{kind:'region',reference:247},g,this.res);
     const r=session.finishInstant();trace=r.trace;
     if(!same(r.state,state)||!same(r.snapshot.world.exportEdits(),out.world.exportEdits())||
       !same(trace.map(t=>[t.offset,t.opcode]),[[0x477d,12],[0x4783,12],[0x4789,12],[0x4fcf,12],[0x4fd5,0x10],[0x550a,0x4040]]))
       throw new Error('Original post-506 branch did not terminate unchanged');
   }
   else if(hits.length&&hits[0].action.kind==='script'){
     const id=hits[0].action.scriptId,session=new CampaignScriptSession(out,state,{kind:'region',reference:id},g,this.res);
     const r=id===230?session.finishSignUpdateForHuntRoad():session.finishInstant();trace=r.trace;
     const expected=cloneScriptState(state),w=out.world.fork();
     if(id===230&&!state.flags.includes(301)){expected.flags.push(301);expected.flags.sort((a,b)=>a-b);w.editHeader(58358).records[16].field08=5;}
     if(id===232){expected.flags=expected.flags.filter(f=>f!==301);w.editHeader(58358).records[16].field08=3;}
     if(!same(r.state,expected)||!same(r.snapshot.world.exportEdits(),w.exportEdits())||
       !same(r.snapshot.world.exportHuntMusic(),out.world.exportHuntMusic()))throw new Error('Unexpected original expanded street region mutation');
     out.world=r.snapshot.world;nextState=r.state;
     if(id===230)out.captions=r.snapshot.captions;else if(id===232)out.captions=[];
     if([200,201,216,217].includes(id))out.cinematicCamera={...out.cinematicCamera!,targetY:r.snapshot.cinematicCamera!.targetY};
   }
   if(this.huntRun){const r=this.advanceHunt(out,nextState,this.huntRun,1);out=r.snapshot;nextState=r.state;this.huntRun=r.run;this.huntClock=huntElapsed(r.run);}
   this.current=out;this.scriptState=cloneScriptState(nextState);this.duelReady=stagedDuel;if(stagedDuel&&this.duel58){this.duelRecovered=false;this.duelLoss=undefined;}this.trace=trace;this.walked++;this.ticks+=loop.status.tick;this.operations.push({kind:'move',direction});
   this.note=stagedDuel?'原250/516剧情抵达白眉决斗请求（4）；未提交胜利。':hits.length&&hits[0].action.kind==='script'?hits[0].action.scriptId===247?'原247：506已设置、516未设置，原脚本正常@@，不再开战。':`原区域 ${hits[0].action.scriptId} 正常@@。`:'已完成实际逐格移动与MAPW381随行。';
 }
 /** Atomic edge walk + original portal. At the far edge of the
  * 311-wide road only visible in-bounds lead cells are tested, exactly
  * as in the previous verified east-boundary Web projection. */
 crossRoad(east:boolean){
   this.budget();if(this.lab53&&!(this.canCrossDuelRoad&&!east)||typeof east!=='boolean'||!this.res.loadGrid)throw new Error('Missing original road portal');
   let s=this.snapshot,state=this.state;const p=s.previewPlayerTile!,g=this.gridFor(s.entryId),entry=s.world.entry(s.entryId);
   if((!this.huntClock&&!this.road52)||(!east?(![202,223].includes(s.entryId)||p.x!==1||p.y!==25):(s.entryId!==222||p.x!==291||p.y!==26)))
     throw new Error('Reach the original hunt road portal approach');
   const target=east?223:222,dir=east?6:4;
   let trace:ScriptTrace[]=[],steps=0,ticks=0;
   // Move lead through checked edge cells, dispatch all original sign
   // scripts in order. No stable intermediate follower state at x306
   // (original MAPW relative target equality would cross a row).
   const edge=(source:SceneScriptSnapshot,grid:typeof g,toX:number,d:4|6,portal?:number)=>{
     let q=source,frame=q.explicitFrames!.find(f=>f.target==='player')!.cursor;
     const e=q.world.entry(q.entryId),regions=readSceneTriggers(this.res.catalog,e,grid),occ=markInitialOccupancy(grid,e);
     const y=q.previewPlayerTile!.y,dx=d===6?1:-1;
     for(let x=q.previewPlayerTile!.x+dx;dx>0?x<=toX:x>=toX;x+=dx){
       const n={x,y},hits=enteredTriggers(regions,q.previewPlayerTile!,n);
       frame=this.res.animations.begin(1,d,frame.frame,true).cursor;this.res.validateFrame(frame.frame);
       if(frame.frame.tileOffsetX||frame.frame.tileOffsetY||!probeFootprint(occ,x,y,Math.min(frame.frame.footprintWidth,grid.width-x),frame.frame.footprintHeight).allowed)
         throw new Error('Original road edge footprint blocked');
       const camera=restoreCameraAt(grid,grid.dataOffset+4*(y*grid.width+x)).camera;
       q={...q,previewPlayerTile:n,playerDirection:d,playerAnimation:1,
         explicitFrames:[...q.explicitFrames!.filter(f=>f.target!=='player'),{target:'player',cursor:frame}],
         cinematicCamera:{...q.cinematicCamera!,x:camera.x,targetX:camera.x}};
       steps++;
       const expectedPortal=portal!==undefined&&x===toX;
       if(expectedPortal){
         if(hits.length!==2||hits[0].action.kind!=='script'||hits[0].action.scriptId!==(portal===222?233:261)||
            hits[1].action.kind!=='portal'||hits[1].action.entryId!==portal)throw new Error('Original road portal signature mismatch');
       }else if(hits.length>1||hits.some(h=>h.action.kind!=='script'||e.id!==222||![259,260].includes(h.action.scriptId)))
         throw new Error('Unmigrated road threshold event');
       for(const h of hits){
         if(h.action.kind==='portal')continue;
         if(h.action.kind!=='script')throw new Error('Unexpected road threshold action');
         const id=h.action.scriptId,session=new CampaignScriptSession(q,state,{kind:'region',reference:id},grid,this.res),
           r=id===259?session.finishSignUpdateForHuntRoad():session.finishInstant();
         const expected=cloneScriptState(state),world=q.world.fork(),header=e.headerOffset;
         const show=id===259&&!state.flags.includes(301);
         const hide=[233,260,261].includes(id);
         if(show){expected.flags.push(301);expected.flags.sort((a,b)=>a-b);}
         if(id===260)expected.flags=expected.flags.filter(f=>f!==301);
         if(show||hide){
           const rec=world.editHeader(header).records.find(r=>r.field00===(id===233?315:316));
           if(!rec)throw new Error('Original sign missing');rec.field08=show?5:3;
         }
         if(!same(r.state,expected)||!same(r.snapshot.world.exportEdits(),world.exportEdits())||
           !same(r.snapshot.world.exportHuntMusic(),q.world.exportHuntMusic()))throw new Error('Unexpected road sign mutation');
         trace.push(...r.trace);state=r.state;q={...q,world:r.snapshot.world,captions:show?r.snapshot.captions:hide?[]:q.captions};
       }
     }
     return q;
   };
   s=edge(s,g,east?310:0,dir,target);
   const dest=s.world.entry(target),grid=this.res.loadGrid(dest);
   let next=transferCampaignParty(s,dest,grid,this.res.animations,this.res.validateFrame,true);
   const initial={spriteId:1,frameIndex:0,frameWord:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
   const lead=this.res.animations.begin(23,next.playerDirection!,initial,true).cursor;this.res.validateFrame(lead.frame);
   next.explicitFrames!.push({target:'player',cursor:lead});
   state=cloneScriptState({...state,audio:{current:[...dest.musicIds,...dest.musicParameters],saved:state.audio?.saved?.slice()}});
   if(!east)next=edge(next,grid,291,4);
   const loop=new RiceBehaviorRehearsal(next,state,this.res.program,grid,this.res.animations,this.res.validateFrame,true,true,this.duel56);
   loop.advanceToCycle(1,12000);
   if(loop.status.cycles!==1||loop.status.pc!==0||loop.status.path||loop.status.failedPaths)throw new Error('Road destination follower cycle incomplete');
   next=loop.sceneSnapshot;ticks=loop.status.tick;
   const idle=this.res.animations.begin(23,next.playerDirection!,next.explicitFrames!.find(f=>f.target==='player')!.cursor.frame,true).cursor;
   this.res.validateFrame(idle.frame);next.explicitFrames=next.explicitFrames!.map(f=>f.target==='player'?{target:'player',cursor:idle}:f);next.playerAnimation=23;
   if(this.huntRun){const r=this.advanceHunt(next,state,this.huntRun,Math.max(1,steps));next=r.snapshot;state=r.state;this.huntRun=r.run;this.huntClock=huntElapsed(r.run);}
   this.current=next;this.scriptState=cloneScriptState(state);this.trace=trace;this.transfers++;this.walked+=steps;this.ticks+=ticks;
   this.operations.push({kind:'road',east});this.note=east?'已由原大兵路东出口返回街道。':this.road52?'已由真实西出口进入大兵路，继续後续剧情。':'已进入原大兵路；七只小猪实体已激活。捕捉调度待迁移。';
 }
 startHunt(choice:0|1){
   this.budget();if(this.huntResult)throw new Error('Repeated hunt after a terminal result is not migrated');const r=runPigHuntStart(this.snapshot,this.state,choice,this.res);
   this.current=r.snapshot;this.scriptState=cloneScriptState(r.state);this.trace=r.trace;this.huntLines=r.dialogues;
   this.huntClock=r.clock;this.operations.push({kind:'hunt',choice});
   this.note=choice===0?'已接受小琴原委托：七只小猪、三小时；原计时器清零。捕捉与时间推进尚未开放。':'已拒绝小琴委托；原剧情正常结束。';
 }
 search(){
   this.budget();const d=this.currentDiscovery;if(!d)throw new Error('No original apple discovery at this tile');
   const state=this.state,s=this.snapshot;
   if((state.inventory.find(x=>x.id===d.itemId)?.count??0)>=99)throw new Error('Apple inventory full');
   const expected=exchangeInventory(state.inventory,0,d.itemId);if(!expected)throw new Error('Apple inventory unavailable');
   const session=new CampaignScriptSession(s,state,{kind:'actor',slot:d.slot,reference:d.reference},this.res.grid,this.res);
   const lines:string[]=[];let ev=session.advance(),count=0;
   while(ev.kind==='dialogue'||ev.kind==='wait'){if(ev.kind==='dialogue')lines.push(ev.text);if(++count>8)throw new Error('Unexpected apple event');ev=session.advance();}
   const world=s.world.fork();world.editHeader(apple.header).records[apple.slot].field08=3;
   if(ev.kind!=='end'||!same(ev.state,{...state,inventory:expected})||
     !same(world.exportEdits(),session.rawSnapshot.world.exportEdits())||!same(lines,['發現'+d.name]))
     throw new Error('Unexpected original apple discovery mutation');
   this.current={...s,world};this.scriptState=cloneScriptState(ev.state);this.trace=session.trace;
   this.operations.push({kind:'search',slot:73});this.note=lines.join(' / ')+'；原实体隐藏，已提交。';
 }
 allocate(group:number,amount:number){
   this.budget(false,false,true);const dev=this.res.development;if(!dev||!this.development)throw new Error('Missing PDA state');
   const state=this.state,r=dev.allocate(this.development,state.battle!.creativePoints,group,amount);
   state.battle!.creativePoints=r.creativePoints;
   this.scriptState=cloneScriptState(state);this.development=r.development;this.operations.push({kind:'allocate',group,amount});
   this.trace=[];this.note='已分配原版创意点。';
 }
 manufacture(row:number,quantity:number){
   this.budget(false,false,true);const dev=this.res.development;if(!dev||!this.development||!this.state.flags.includes(54))throw new Error('Missing manufacturing tutorial');
   const state=this.state,r=dev.manufacture(this.development,state.inventory,state.money,row,quantity);
   this.scriptState=cloneScriptState({...state,money:r.money,inventory:r.inventory});this.development=r.development;
   this.operations.push({kind:'manufacture',row,quantity});this.trace=[];this.note='已制造 '+r.product.name+' ×'+r.quantity+'，扣费 '+r.totalPrice;
 }
 equip(actor:0|4,slot:number,id:number){
   this.budget(false,false,true);if(actor!==0&&actor!==4)throw new Error('Unsupported V4 equipment actor');
   if(this.return54&&(!this.rematchDone||this.training55)&&actor===4&&slot===0&&id!==155)throw new Error('Keep the upgraded weapon equipped for the verified rematch scope');
   const state=this.state,ids=this.equipment[actor],old=ids[slot];
   if(old!==6&&(state.inventory.find(x=>x.id===old)?.count??0)>=99)throw new Error('No inventory space for old equipment');
   const r=projectEquipmentExchange(this.res.items,state.inventory,state.battle!.slots[actor].base,ids,actor===0?2:1,slot,id);
   if(!r.changed)throw new Error('Equipment unchanged');
   const next=cloneScriptState({...state,inventory:r.inventory}),scene=this.snapshot;
   if(actor===0)Object.assign(scene.recruitedFollower!.profile,{equipment:r.equipment.slice(),calculated:r.after.stats.slice(),
     actionId:r.after.actionId,effectMask:r.after.effectMask});
   this.scriptState=next;this.current=scene;this.equipment[actor]=r.equipment;
   this.operations.push({kind:'equip',actor,slot,id});this.trace=[];this.note='装备已按原版兼容掩码与属性公式提交。';
 }
 replay(op:PostBattleTwoOperation){
   if(!op||typeof op!=='object')throw new Error('Invalid V4 operation');
   switch(op.kind){
     case 'move':this.move(op.direction);break;
     case 'search':if(op.slot!==73)throw new Error('Unsupported discovery slot');this.search();break;
     case 'allocate':this.allocate(op.group,op.amount);break;
     case 'manufacture':this.manufacture(op.row,op.quantity);break;
     case 'equip':this.equip(op.actor,op.slot,op.id);break;
     case 'hunt':this.startHunt(op.choice);break;
     case 'road':this.crossRoad(op.east);break;
     case 'hunt51-start':this.startHuntPatrol();break;
     case 'hunt51-wait':this.waitHunt(op.calls);break;
     case 'hunt51-report':this.reportHunt();break;
     case 'road52-start':this.startRoad52();break;
     case 'lab53-start':this.startLab53();break;
     case 'lab53-door':this.openLabDoor();break;
     case 'lab53-talk':this.talkLab();break;
     case 'lab53-wait':this.waitUmbrella(op.calls);break;
     case 'return54-start':this.startReturn54();break;
     case 'rematch54-victory':this.finishRematch54(op.commands);break;
     case 'training55-start':this.startTraining55();break;
     case 'duel56-start':this.startDuel56();break;
     case 'duel57-defeat':this.finishDuelDefeat57(op.commands);break;
     case 'duel57-pulse':this.pulseDuel57();break;
     case 'duel57-recover':this.recoverDuel57();break;
     case 'duel58-start':this.startRetry58();break;
     case 'field59-start':this.startField59();break;
     case 'field60-start':this.startField60();break;
     case 'field60-wait':this.waitField60(op.calls);break;
     case 'field60-actions':this.appendFieldActions60(op.commands);break;
     case 'field61-start':this.startField61();break;
     case 'field61-victory':this.commitField61();break;
     case 'field62-start':this.startField62();break;
     case 'field62-victory':this.commitField62();break;
     case 'field62-west':this.advanceField62West();break;
     case 'east63-start':this.startEast63();break;
     case 'east63-wait':this.waitEast63(op.calls);break;
     case 'east64-start':this.startEast64();break;
     case 'east64-victory':this.commitEast64();break;
     case 'east65-start':this.startEast65();break;
     case 'east65-talk':this.talkDuck65(op.slot);break;
     case 'east66-start':this.startEast66();break;
     case 'east66-hermit':this.talkHermit66();break;
     case 'east67-start':this.startEast67();break;
     case 'east68-start':this.startEast68();break;
     case 'east69-start':this.startEast69();break;
     case 'east70-start':this.startEast70();break;
     case 'east70-click':this.clickShed70(op.x,op.y);break;
     case 'east71-start':this.startEast71();break;
     case 'east72-start':this.startEast72();break;
     case 'east72-capture':this.clickChick72(op.x,op.y);break;
     case 'east72-return':this.deliverChick72(op.x,op.y);break;
     case 'east73-start':this.startEast73();break;
     case 'east73-guess':if(this.playIlona73(op.x,op.y,op.choices).kind!=='end')throw new Error('Checkpoint contains unfinished guess menu');break;
     case 'east73-combine':this.combine73();break;
     case 'east71-click':if(this.clickMuseum71(op.x,op.y,op.choice).kind!=='end')throw new Error('Checkpoint contains unfinished museum menu');break;
     case 'east67-resident':this.talkResident67(op.key);break;
     case 'duel58-victory':this.finishRetryVictory58(op.commands);break;
     case 'training55-complete':if(typeof op.archive!=='string')throw new Error('Missing training archive identity');this.completeTraining55(undefined,op.archive);break;
     default:throw new Error('Unknown V4 operation');
   }
 }
}
