import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {CampaignScriptSession,type CampaignScriptResources} from './CampaignScriptSession.js';
import {projectEquipmentExchange} from '../../../core/item/EquipmentExchange.js';
import type {ItemCatalog} from '../../../core/item/ItemCatalog.js';
import type {RecruitmentNumericSeed} from '../../../core/battle/RecruitmentSeed.js';

export const EQUIPMENT_VERSION=1 as const;
export const EQUIPMENT_TUTORIAL_FLAG=46;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** Original @24A91..24AC1 sets flag46 before invoking script510
 * on the first menu selection. In the Web transaction it remains
 * in a draft until the original tutorial reaches @@. */
export class CampaignEquipmentTutorial{
 readonly target={kind:'equipment' as const,reference:510,name:'裝備教學',slot:0,entityId:435,distance:0,supported:true as const};
 private readonly session:CampaignScriptSession;
 private readonly expected:ScriptState;
 constructor(private readonly base:SceneScriptSnapshot,state:ScriptState,grid:TileGrid,res:CampaignScriptResources){
   if(state.flags.includes(EQUIPMENT_TUTORIAL_FLAG))throw new Error('Original equipment tutorial already completed');
   this.expected=cloneScriptState(state);
   this.expected.flags.push(EQUIPMENT_TUTORIAL_FLAG);this.expected.flags.sort((a,b)=>a-b);
   this.session=new CampaignScriptSession(base,this.expected,{kind:'equipment',reference:510},grid,res);
 }
 get trace(){return this.session.trace;}
 get visible(){return this.session.visible;}
 get presentation(){return this.session.presentation;}
 advance(){
   const event=this.session.advance();
   if(event.kind==='end'){
     const end=this.session.rawSnapshot;
     if(!same(event.state,this.expected)||!same(end.world.exportEdits(),this.base.world.exportEdits()))
       throw new Error('Unexpected equipment tutorial mutation');
     return {event,result:{state:cloneScriptState(event.state),world:end.world.fork()}};
   }
   return {event};
 }
}
/** Current campaign policy: real Rice slot0/weapon, collected ID152
 * only. Other party members/categories require wider progression
 * validation. The pure inventory+stat primitive above is reusable. */
export function previewRiceEquipment(items:ItemCatalog,state:ScriptState,profile:RecruitmentNumericSeed,slot:number,id:number){
 if(profile.entityId!==435||profile.field6D8AD!==2||slot!==0||![6,152].includes(id)||
   ![6,152].includes(profile.equipment[0])||profile.equipment.slice(1).some(n=>n!==6)||
   items.definition(152).name!=='鐵刷子')throw new Error('Unsupported campaign equipment scope');
 const result=projectEquipmentExchange(items,state.inventory,profile.base,profile.equipment,profile.field6D8AD,slot,id);
 return {slot,id,changed:result.changed,inventory:result.inventory,before:result.before,after:result.after,
   profile:{...structuredClone(profile),equipment:result.equipment,calculated:result.after.stats,
     effectMask:result.after.effectMask,actionId:result.after.actionId}};
}
