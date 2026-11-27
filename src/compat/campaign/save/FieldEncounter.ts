import {FIELD_ENCOUNTERS,fieldScope,isReviewedFieldEncounter} from '../../../core/battle/FieldEncounterScope.js';
import {projectRetreatPath} from '../../../core/battle/EnemyWithdrawal.js';
import type {CampaignResources} from './ContinuousCampaign.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {ScriptVM,cloneScriptState,type ScriptState,type VMEvent} from '../../../core/script/ScriptVM.js';
import type {ContactBinding,ContactEvent,ContactRun} from '../scene/ContactActorRuntime.js';
import {originalContactProximity,rectanglesIntersect} from '../scene/ContactActorRuntime.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {BattleRuntime,alive} from '../../../core/battle/BattleRuntime.js';
import type {BattleReplayCommand} from '../../../core/battle/BattleSettlement.js';
import {matchEncounter} from '../../../core/battle/BattleCatalog.js';
import {ordinaryCampaignParty} from './OrdinaryCampaignParty.js';

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export const FIELD_CONTACT_BINDINGS:readonly ContactBinding[]=[
 {slot:57,id:6001,behavior:17,animation:414,reference:905},
 {slot:59,id:6003,behavior:9,animation:432,reference:906},
 {slot:60,id:6004,behavior:9,animation:433,reference:906},
 {slot:63,id:6007,behavior:10,animation:433,reference:907}
];
export const EAST_CONTACT_BINDINGS:readonly ContactBinding[]=[
 {slot:36,id:6001,behavior:20,animation:434,reference:910}
];
export function contactBindings(scene:number){if(scene===300)return FIELD_CONTACT_BINDINGS;if(scene===306)return EAST_CONTACT_BINDINGS;throw new Error('Unreviewed contact scene');}
export function fieldContactResources(res:CampaignResources){return {animations:res.animations,validateFrame:res.validateFrame,program:res.program.contacts()};}
export function beginFieldEncounter(s:SceneScriptSnapshot,state:ScriptState,run:ContactRun,res:CampaignResources){
 const event=run.contact,p=s.previewPlayerTile,e=s.world.entry(s.entryId),g=res.loadGrid?.(e);
 const scope=FIELD_ENCOUNTERS.find(x=>event?.reference===x.reference),binding=contactBindings(s.entryId).find(x=>x.slot===event?.slot);
 if(!event||!scope||!binding||!scope.contactSlots.includes(event.slot)||binding.reference!==scope.reference||s.entryId!==scope.scene||e.headerOffset!==scope.header||!g||!p||
   !state.flags.includes(521)||state.flags.includes(1590)||state.flags.includes(1591)||
   state.recordIds.join(',')!=='63'||state.battle?.completed.join(',')!==scope.prior||
   !same(event.lead,p)||event.sweep!==run.sweeps||res.chapters.get(9)?.entryOffset(scope.reference-900)!==scope.entry)
   throw new Error('Original field encounter not eligible');
 const r=e.entities.records[event.slot],xy=offsetToTile(g,e.entities.prefixValues[event.slot]),body={...xy,width:r.field06>>>8,height:r.field06&255},lead={...p,width:3,height:1};
 if(r.field00!==binding.id||r.field08!==22||r.field14!==scope.reference||r.field18!==(scope.reference|0x8000)||!r.field06||
    (event.kind==='proximity'?!same(event.candidate,xy)||!originalContactProximity(body,lead):
      event.kind==='lead-bump'?(Math.abs(event.candidate.x-p.x)+Math.abs(event.candidate.y-p.y)!==1||
        !rectanglesIntersect(body,{...event.candidate,width:3,height:1})):
      !rectanglesIntersect({...event.candidate,width:body.width,height:body.height},lead)))
   throw new Error('Contact event is not grounded in the original geometry');
 const enc=res.battleCatalog?.encounter(scope.id),matches=enc&&matchEncounter(enc,e);
 if(!enc||!isReviewedFieldEncounter(e.id,enc,e.headerOffset)||!matches||
    !same(matches.map(m=>[m.index,m.binding.entityId,m.binding.flags]),scope.slots.map((slot,i)=>[slot,scope.ids[i],scope.flags[i]]))||
    !scope.slots.every(slot=>e.entities.records[slot].field08===(scope.contactSlots.includes(slot)?22:3)))
   throw new Error('Original ORC field binding and formation mismatch');
 const vm=new ScriptVM(res.chapters,{chapter:9,kind:'index',value:scope.reference-900},state,{sceneChapter:2,previewOnly:true,
   scene:{world:s.world,entryId:scope.scene,currentEntity:event.slot,previewPlayerId:1,playerDirection:s.playerDirection,animations:res.animations,validateFrame:res.validateFrame,
     cinematic:{camera:s.cinematicCamera!,bounds:{x:g.width-40,y:g.height-25},initialCursors:[]}}});
 const request=vm.run(),expected=cloneScriptState(state);
 expected.audio={current:[42,0,0,0,0,65535,0,0,0,0],saved:state.audio!.current.slice()};
 if(request.kind!=='battle'||request.sceneId!==scope.scene||request.encounterId!==scope.id||request.returnScript!==scope.failure||request.special||
    vm.trace.at(-1)?.offset!==scope.request||!same(vm.snapshot,expected)||!same(vm.sceneSnapshot!.world.exportEdits(),s.world.exportEdits()))
   throw new Error('Actual original field request failed: '+JSON.stringify(request));
 return {request:request as Extract<VMEvent,{kind:'battle'}>,snapshot:s,state:vm.snapshot,originState:cloneScriptState(state),contact:structuredClone(event),vm,trace:vm.trace};
}
export type FieldEncounter=ReturnType<typeof beginFieldEncounter>;
export function createFieldBattle(r:FieldEncounter,equipment:readonly (readonly number[])[],skills:readonly (readonly number[])[],res:CampaignResources,withdrawals=false){
 const scope=fieldScope(r.request.encounterId);
 if(!res.battleCatalog||!res.randomStream||!scope||r.request.sceneId!==scope.scene)throw new Error('Actual reviewed ORC resources required');
 const enc=res.battleCatalog.encounter(r.request.encounterId),scene=r.snapshot.world.entry(scope.scene),g=res.loadGrid!(scene),seed=ordinaryCampaignParty(r.state,equipment,skills,res);
 return new BattleRuntime(res.battleCatalog,enc,scene,seed,res.randomStream,seed.rngCursor,withdrawals?actor=>{
   const b=enc.bindings[actor.slot],a=scene.entities.records[actor.sceneEntityIndex!];
   if(!b||b.entityId!==actor.entityId||a.field00!==actor.entityId)throw new Error('Unverified retreat actor binding');
   const initial={spriteId:a.field00,frameIndex:a.field02&1023,frameWord:a.field02,flipX:!!(a.field02&0x8000),offsetX:a.signed05,offsetY:a.signed04,
      footprintWidth:a.field06>>>8,footprintHeight:a.field06&255,tileOffsetX:0,tileOffsetY:0};
   const f=res.animations.step(res.animations.startContactCursor(b.definition.animation,enc.enemyDirection,initial,4));
   if(f.sounds.length||f.cursor.flags||f.cursor.frame.tileOffsetX||f.cursor.frame.tileOffsetY||
      f.cursor.frame.footprintWidth!==3||f.cursor.frame.footprintHeight!==1||
      f.skippedBattleWords.join(',')!=='251,3,252,0')throw new Error('Unverified original retreat frame');
   res.validateFrame(f.cursor.frame);
   return projectRetreatPath(g,actor.positionOffset,enc.rawHeader[5],f.cursor.frame.footprintWidth,f.cursor.frame.footprintHeight);
 }:undefined);
}
export function guideFieldRoll(rt:BattleRuntime,res:CampaignResources){
 const commands:BattleReplayCommand[]=[];
 for(let i=0;i<16&&!rt.snapshot.outcome;i++){
   rt.advance(10000);const s=rt.snapshot,target=s.enemies.find(alive);
   if(!target)throw new Error('No living original enemy');
   if(s.ready.party==='P0'){
     const a=rt.useRiceRoll(res.items,target.key);rt.complete();
     commands.push({kind:'skill',source:a.source,target:a.target,skillId:8});
     return commands;
   }
   if(s.ready.party){const a=rt.attackParty(target.key);rt.complete();commands.push({kind:'party',source:a.source,target:a.target});}
   else if(s.ready.enemy){const q=rt.actEnemy(res.items);if(q.kind!=='action')throw new Error(q.blocked.reason);rt.complete();commands.push({kind:'enemy',source:q.action.source,target:q.action.target});}
   else throw new Error('No original ready actor');
 }
 throw new Error('Actual Rice skill action was not reached');
}
