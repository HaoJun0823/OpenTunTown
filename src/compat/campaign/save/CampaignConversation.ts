import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import {offsetToTile,type SceneEntry} from '../../../core/scene/SceneCatalog.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {CampaignScriptSession,type CampaignScriptResources} from './CampaignScriptSession.js';

export const NPC_VERSION=1 as const;
export const NPC_FLAGS=[730,841,842,843] as const;
interface ActorRule{header:number;slot:number;entityId:number;refs:readonly number[];name:string}
const rules:readonly ActorRule[]=[
 {header:61322,slot:7,entityId:157,refs:[227,228],name:'安婆婆'},
 {header:61322,slot:8,entityId:432,refs:[487],name:'平平'},
 {header:58358,slot:20,entityId:413,refs:[234],name:'呱呱鴨老爺'},
 {header:47538,slot:44,entityId:26,refs:[401],name:'阿康'},
];
export interface NearbyNpc{slot:number;entityId:number;reference:number;distance:number;name:string;supported:boolean}
const ruleFor=(e:SceneEntry,slot:number)=>rules.find(r=>r.header===e.headerOffset&&r.slot===slot);
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** Shared discovery for committed exploration. The radius matches the
 * existing Web inspection policy, not a claim of DOS interaction parity.
 * Invisible/event-only actors and high-bit automatic references are
 * excluded. Selection is always recomputed from the current map. */
export function nearbyCampaignNpcs(entry:SceneEntry,grid:TileGrid,lead:{x:number;y:number}):NearbyNpc[]{
 const out:NearbyNpc[]=[];
 entry.entities.records.forEach((r,slot)=>{
   if(slot<5||r.field00===0||r.field08!==0||!r.field14||(r.field14&0x8000)||!r.field06)return;
   const p=offsetToTile(grid,entry.entities.prefixValues[slot]);
   const dx=Math.max(p.x-lead.x,0,lead.x-(p.x+(r.field06>>>8)-1));
   const dy=Math.max(p.y-lead.y,0,lead.y-(p.y+(r.field06&255)-1));
   const distance=dx+dy;if(distance>5)return;
   const rule=ruleFor(entry,slot),supported=!!rule&&r.field00===rule.entityId&&rule.refs.includes(r.field14);
   out.push({slot,entityId:r.field00,reference:r.field14,distance,name:supported?rule!.name:`NPC ${r.field00}`,supported});
 });
 return out.sort((a,b)=>a.distance-b.distance||a.slot-b.slot);
}
/** Check the actual expected original branch delta. No story flags are
 * injected into the VM; this is a postcondition on its observed result.
 * Ann's mutable field14 is the only supported persistent actor write. */
export function verifyNpcEnd(before:SceneScriptSnapshot,state:ScriptState,target:NearbyNpc,
 after:SceneScriptSnapshot,end:ScriptState){
 const entry=before.world.entry(before.entryId),rule=ruleFor(entry,target.slot);
 if(!rule||!target.supported||rule.entityId!==target.entityId||!rule.refs.includes(target.reference)||
   entry.entities.records[target.slot].field14!==target.reference)
   throw new Error('Unverified NPC transaction');
 const expected=cloneScriptState(state),world=before.world.fork(),flags=new Set(expected.flags);
 if(rule.entityId===157){
   if(target.reference===227)world.editHeader(entry.headerOffset).records[target.slot].field14=228;
   else if(!flags.has(842))flags.add(842);
   else if(flags.has(843))flags.delete(843);
   else flags.add(843);
 }else if(rule.entityId===432)flags.add(841);
 else if(rule.entityId===413)flags.add(730);
 expected.flags=[...flags].sort((a,b)=>a-b);
 if(!same(expected,end)||after.entryId!==before.entryId||after.transitionCount!==0||after.cinematicPaths?.length||
   !same(world.exportEdits(),after.world.exportEdits()))
   throw new Error('Unexpected NPC story/world mutation; transaction rolled back');
 return {state:cloneScriptState(end),world:after.world.fork()};
}
export type ConversationResources=CampaignScriptResources;
/** NPC policy over the shared original event runner. */
export class CampaignConversation{
 private readonly session:CampaignScriptSession;
 constructor(private readonly base:SceneScriptSnapshot,private readonly state:ScriptState,
   readonly target:NearbyNpc,grid:TileGrid,res:ConversationResources){
   const e=base.world.entry(base.entryId);
   const actual=nearbyCampaignNpcs(e,grid,base.previewPlayerTile!).find(n=>n.slot===target.slot);
   if(!actual?.supported||!same(actual,target))throw new Error('NPC not available in the current interaction range');
   this.session=new CampaignScriptSession(base,state,{kind:'actor',reference:actual.reference,slot:actual.slot},grid,res);
 }
 get trace(){return this.session.trace;}
 get visible(){return this.session.visible;}
 get presentation(){return this.session.presentation;}
 advance(){
   const ev=this.session.advance(),s=this.presentation;
   if(ev.kind==='end')return {event:ev,result:verifyNpcEnd(this.base,this.state,this.target,s,ev.state)};
   return {event:ev};
 }
}
