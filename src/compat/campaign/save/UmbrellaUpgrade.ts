import type {CampaignResources} from './ContinuousCampaign.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {ScriptVM,cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {exchangeInventory} from '../../../core/item/InventoryExchange.js';
import {removeEquippedUmbrella} from '../../../core/item/ScriptEquipment.js';
import {labTalkApproach} from './LabRoute.js';
import {elapsedTaskAtLeast,type ElapsedTaskClock} from '../../../core/time/ElapsedTaskClock.js';
import {tickWorldRecovery,type WorldRecoveryClock} from '../../../core/time/WorldRecoveryClock.js';

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export const umbrellaElapsed=(c:WorldRecoveryClock):ElapsedTaskClock=>({hours:c.elapsedHours,minutes:c.elapsedMinutes,subtick:c.elapsedSubtick});
export const umbrellaReady=(c:WorldRecoveryClock)=>elapsedTaskAtLeast(umbrellaElapsed(c),1,0);
export const newUmbrellaClock=():WorldRecoveryClock=>({hour:8,minute:0,subtick:0,elapsedHours:0,elapsedMinutes:0,elapsedSubtick:0,control:4});
export function advanceUmbrellaClock(state:ScriptState,clock:WorldRecoveryClock,calls:number){
 if(!state.flags.includes(514)||state.flags.includes(516)||!state.battle||!state.recordIds.includes(67)||
   !Number.isSafeInteger(calls)||calls<1||calls>3600||umbrellaReady(clock))
   throw new Error('Invalid original umbrella task clock update');
 let c={...clock},count=0;const out=cloneScriptState(state),slots=out.battle!.slots;
 while(count<calls&&!umbrellaReady(c)){
   const r=tickWorldRecovery(c,slots,slots[4].level);c=r.clock;count++;
   for(let i=0;i<5;i++){slots[i].hp=r.party[i].hp;slots[i].mp=r.party[i].mp;}
 }
 return {state:out,clock:c,calls:count};
}
/** Execute original first delivery, early report, or reward branch.
 * All state/equipment/world edits are private drafts until original @@.
 * The prior V4 journal proves the wire was obtained, not just a flag. */
export function runUmbrellaUpgrade(s:SceneScriptSnapshot,state:ScriptState,equipment:readonly (readonly number[])[],clock:WorldRecoveryClock|undefined,res:CampaignResources){
 const started=state.flags.includes(514),finished=state.flags.includes(516),p=s.previewPlayerTile!,ch=res.chapters.get(1);
 if(!labTalkApproach(s)||!state.battle||!state.flags.includes(524)||finished||ch?.entryOffset(199)!==0x2b32||
   !same(state.recordIds,started?[68,67]:[64,68])||started!==!!clock)
   throw new Error('Original umbrella quest entry state mismatch');
 if(!started&&(!state.inventory.some(i=>i.id===92&&i.count>0)||
   !state.inventory.some(i=>i.id===151&&i.count>0)&&equipment[4]?.[0]!==151))
   throw new Error('Bring the actual wire and ordinary umbrella');
 const elapsed=umbrellaElapsed(clock??newUmbrellaClock()),ready=started&&elapsedTaskAtLeast(elapsed,1,0),g=res.loadGrid!(s.world.entry(493)),
   follower=s.explicitFrames!.find(f=>f.target===0)!;
 const vm=new ScriptVM(res.chapters,{chapter:1,kind:'index',value:199},state,{
   sceneChapter:1,previewOnly:true,instructionLimit:2048,elapsedTaskClock:elapsed,labEquipment:equipment,scene:{
     world:s.world,entryId:493,currentEntity:7,previewPlayerId:1,previewPlayerTile:p,playerAnimation:23,playerDirection:s.playerDirection,
     playerFrame:s.explicitFrames!.find(f=>f.target==='player')!.cursor.frame,animations:res.animations,validateFrame:res.validateFrame,labUpgrade:true,
     cinematic:{camera:s.cinematicCamera!,bounds:{x:g.width-40,y:g.height-25},initialCursors:[{...follower,delayWord:s.recruitedFollower!.delayWord}],
       movement:{grid:g,leadOffset:g.dataOffset+4*(p.y*g.width+p.x)}}
   }});
 const lines:string[]=[];let ev=vm.run(),events=0;
 for(;events<150&&ev.kind!=='end';events++){
   if(ev.kind==='dialogue'){lines.push(ev.text);ev=vm.advance();}
   else if(ev.kind==='wait')ev=vm.advance();
   else throw new Error('Original umbrella script stopped: '+JSON.stringify(ev)+' '+JSON.stringify(vm.trace.slice(-5)));
 }
 const end=!started?0x2d1c:ready?0x30ef:0x2db8;
 if(ev.kind!=='end'||vm.trace.at(-1)?.offset!==end)throw new Error('Original umbrella branch did not reach verified @@');
 const expected=cloneScriptState(state),w=s.world.fork(),road=w.editHeader(67828),street=w.editHeader(58358);
 const edits=vm.sceneSnapshot!,nextEq=vm.labEquipmentSnapshot!,oldEq=equipment.map(row=>row.slice());
 let expectedEq=oldEq;
 if(!started){
   expected.inventory=exchangeInventory(expected.inventory,92,0)!;
   const fromBag=exchangeInventory(expected.inventory,151,0);
   if(fromBag)expected.inventory=fromBag;
   else expectedEq=removeEquippedUmbrella(oldEq).equipment;
   expected.recordIds=[68,67];expected.flags.push(514);expected.flags.sort((a,b)=>a-b);
   const r=road.records[36];Object.assign(r,{field16:358,field08:0,field12:456,field20:0});
   if(!same(vm.elapsedTaskClock,{hours:0,minutes:0,subtick:0}))throw new Error('Original upgrade elapsed clock was not reset');
 }else if(ready){
   if((expected.inventory.find(i=>i.id===155)?.count??0)>=99)throw new Error('No space for original umbrella reward');
   expected.inventory=exchangeInventory(expected.inventory,0,155)!;
   expected.recordIds=[68];expected.flags.push(516);expected.flags.sort((a,b)=>a-b);
   expected.audio={current:[21,0,0,0,0,255,0,0,0,0],saved:[15,0,0,0,0,1,0,0,0,0]};
   Object.assign(road.records[36],{field08:2,field12:0,field20:0,field14:0});road.prefixValues[36]=32532;
   Object.assign(street.records[52],{field08:2,field16:1009});street.prefixValues[52]=21712;
   Object.assign(street.records[53],{field14:0,field08:2,field16:358,field10:6});street.prefixValues[53]=24520;
 }
 if(!same(ev.state,expected)||!same(nextEq,expectedEq))
   throw new Error('Unexpected umbrella transaction state: '+JSON.stringify({actual:ev.state,expected,nextEq,expectedEq}));
 // Exact remote records and all other non-lab headers must match original
 // expected patches. Local actor frames are produced by original MAPZ.
 const remote=(q:SceneScriptSnapshot['world'])=>q.exportEdits().filter(e=>e.header!==270052);
 // Avoid creating empty changes to unrelated headers in the oracle.
 const expectedRemote=w.exportEdits().filter(e=>e.header!==270052);
 if(!same(remote(edits.world),expectedRemote)||!same(edits.world.exportHuntMusic(),s.world.exportHuntMusic()))
   throw new Error('Unexpected original umbrella remote mutation');
 const local=edits.world.entry(493),r=local.entities.records[0],npc=local.entities.records[7],
   lead=edits.explicitFrames?.find(f=>f.target==='player'),rice=edits.explicitFrames?.find(f=>f.target===0);
 if(edits.transitionCount||!lead||!rice||edits.playerAnimation!==23||r.field00!==435||r.field08!==17||r.field12!==381||
   npc.field00!==10||npc.field14!==199||npc.field08!==2||local.entities.prefixValues[0]!==s.recruitedFollower!.positionOffset||
   local.entities.prefixValues[7]!==s.world.entry(493).entities.prefixValues[7]||npc.field16!==34147)
   throw new Error('Unexpected original lab terminal actor geometry');
 // Keep stable original 381 follower pose after the dialogue. This is
 // the Web carried-follower projection used by the earlier plot runners.
 const world=edits.world.fork(),record=world.editHeader(270052).records[0],f=res.animations.begin(242,record.field10,rice.cursor.frame).cursor;
 res.validateFrame(f.frame);
 if(f.frame.tileOffsetX||f.frame.tileOffsetY)throw new Error('Unsupported lab idle footprint');
 Object.assign(record,{field16:242,field02:f.frame.frameWord,signed04:f.frame.offsetY,signed05:f.frame.offsetX,
   field06:f.frame.footprintWidth*256+f.frame.footprintHeight});
 return {state:ev.state,equipment:nextEq,clock:ready?undefined:clock??newUmbrellaClock(),
   snapshot:{...s,world,playerAnimation:23,playerDirection:edits.playerDirection,explicitFrames:[...edits.explicitFrames!.filter(f=>f.target!==0),{target:0,cursor:f}],
     recruitedFollower:{...s.recruitedFollower!,animation:242},sounds:[],audioCues:[],captions:[]} as SceneScriptSnapshot,
   trace:vm.trace,dialogues:lines,events,outcome:ready?'completed' as const:started?'waiting' as const:'started' as const};
}
