import {ordinaryCampaignParty} from './OrdinaryCampaignParty.js';
import type {CampaignResources} from './ContinuousCampaign.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {ScriptVM,cloneScriptState,type ScriptState,type VMEvent} from '../../../core/script/ScriptVM.js';
import {calculateEquipment} from '../../../core/item/ItemCatalog.js';
import {BattleRuntime,type BattlePartyInput} from '../../../core/battle/BattleRuntime.js';
import {matchEncounter} from '../../../core/battle/BattleCatalog.js';
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** Run the exact post-516 first-duel branch of original CHNA2/250.
 * Request encounter4 without assuming the result or setting 521. */
export function beginBaiMeiDuel(s:SceneScriptSnapshot,state:ScriptState,res:CampaignResources){
 const p=s.previewPlayerTile,e=s.world.entry(222),g=res.loadGrid?.(e);
 if(s.entryId!==222||!g||p?.x!==67||p.y!==26||e.headerOffset!==67828||
   ![510,516,517,524].every(f=>state.flags.includes(f))||[0,521].some(f=>state.flags.includes(f))||
   state.recordIds.join(',')!=='68'||state.battle?.completed.join(',')!=='202/1,202/2,202/2@517'||
   !s.recruitedFollower?.skillSlots.includes(8)||res.chapters.get(2)?.entryOffset(250)!==0x5e12||
   !same(e.entities.records.slice(34,37).map(r=>r.field00),[562,558,545])||
   e.entities.records[36].field08!==2||e.entities.prefixValues[36]!==32532)
   throw new Error('Original Bai Mei duel requires trained party at actual road region');
 const retry=state.flags.includes(522);
 const follower=s.explicitFrames!.find(f=>f.target===0)!;
 const vm=new ScriptVM(res.chapters,{chapter:2,kind:'index',value:250},state,{
   sceneChapter:2,previewOnly:true,instructionLimit:2048,scene:{
   world:s.world,entryId:222,previewPlayerId:1,previewPlayerTile:p,playerDirection:s.playerDirection,playerAnimation:23,
   playerFrame:s.explicitFrames!.find(f=>f.target==='player')!.cursor.frame,
   animations:res.animations,validateFrame:res.validateFrame,roadPlot:{reference:250,follower:s.recruitedFollower,duel:true},
   cinematic:{camera:s.cinematicCamera!,bounds:{x:g.width-40,y:g.height-25},
     initialCursors:[{...follower,delayWord:s.recruitedFollower.delayWord}],
     movement:{grid:g,leadOffset:g.dataOffset+4*(p.y*g.width+p.x)}}
 }});
 let ev=vm.run(),events=0;const dialogues:string[]=[];
 for(;events<512&&(ev.kind==='dialogue'||ev.kind==='wait');events++){
   if(ev.kind==='dialogue')dialogues.push(ev.text);ev=vm.advance();
 }
 const expected=cloneScriptState(state);
 expected.audio={current:[43,0,0,0,0,4095,0,0,0,0],saved:state.audio!.current.slice()};
 if(retry&&(!vm.trace.some(t=>t.offset===0x75d8)||!dialogues.some(t=>t.includes('還不死心'))||
   dialogues.some(t=>t.includes('差不多可以決鬥'))))throw new Error('Original 522 retry branch not reached');
 if(ev.kind!=='battle'||ev.sceneId!==222||ev.encounterId!==4||ev.returnScript!==0x7886||ev.special||
    vm.trace.at(-1)?.offset!==0x767a||!same(vm.snapshot,expected))
   throw new Error('Original Bai Mei battle boundary failed: '+JSON.stringify(ev)+' '+JSON.stringify(vm.trace.slice(-6)));
 const out=vm.sceneSnapshot!,next=out.world.entry(222);
 if(out.transitionCount||out.temporaryLead||!out.recruitedFollower||out.playerDirection!==4||
    !same(next.entities.records.slice(34,37).map(r=>r.field00),[562,558,545]))
   throw new Error('Unexpected duel staging geometry');
 const enc=res.battleCatalog?.encounter(4),matches=enc&&matchEncounter(enc,next);
 if(!matches||!same(matches.map(m=>m.index),[34,35,36])||matches.some(m=>m.binding.flags!==0))
   throw new Error('Original duel encounter bindings mismatch');
 return {request:ev as Extract<VMEvent,{kind:'battle'}>,snapshot:out,state:vm.snapshot,trace:vm.trace,dialogues,events,origin:s,originState:cloneScriptState(state),vm};
}
export type BaiMeiDuel=ReturnType<typeof beginBaiMeiDuel>;
/** Actual V4 numeric battle seed, including real learned skill slots
 * and MP. No levels or equipment are granted for the sake of a preview. */
export function duelParty(r:BaiMeiDuel,equipment:readonly (readonly number[])[],skills:readonly (readonly number[])[],res:CampaignResources):BattlePartyInput{
 const p=r.state.battle!;
 if(r.request.sceneId!==222||r.request.encounterId!==4||p.completed.join(',')!=='202/1,202/2,202/2@517'||
   equipment[4]?.[0]!==155||skills[0]?.includes(8)!==true||p.slots.some((s,i)=>s.active!==(i===0||i===4)||s.entityId!==[435,0,0,0,1][i]))
   throw new Error('Actual trained duel party required');
 return ordinaryCampaignParty(r.state,equipment,skills,res);
}
export function createDuelPreview(r:BaiMeiDuel,equipment:readonly (readonly number[])[],skills:readonly (readonly number[])[],res:CampaignResources,practice=false){
 if(!res.battleCatalog||!res.randomStream)throw new Error('Missing original duel resources');
 const seed=duelParty(r,equipment,skills,res);
 if(practice){
   const row=res.growth.rows(435)?.[4];
   if(!row||row.level!==5||row.mp!==10||row.experience!==32)throw new Error('Original Rice level5 growth signature mismatch');
   const base:[number,number,number]=[row.attack,row.defense,row.rate],calc=calculateEquipment(res.items,base,equipment[0]);
   Object.assign(seed.combatProfiles[0],{hp:row.hp,maxHp:row.hp,shownHp:row.hp,mp:row.mp,maxMp:row.mp,actionParameter:row.level,effectMarker:row.experience});
   Object.assign(seed.equipmentSlots[0],{base,calculated:calc.stats,actionId:calc.actionId,effectMask:calc.effectMask});
 }
 return new BattleRuntime(res.battleCatalog,res.battleCatalog.encounter(4),r.snapshot.world.entry(222),seed,res.randomStream);
}
