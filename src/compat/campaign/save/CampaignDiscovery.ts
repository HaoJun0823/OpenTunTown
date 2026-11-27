import {inspectSimpleDiscovery} from '../../../core/item/DiscoveryProgram.js';
import type {ItemCatalog} from '../../../core/item/ItemCatalog.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import {offsetToTile,type SceneEntry} from '../../../core/scene/SceneCatalog.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {CampaignScriptSession,type CampaignScriptResources} from './CampaignScriptSession.js';

export const DISCOVERY_VERSION=1 as const;
export const BRUSH={header:58358,slot:75,rawRef:33640,itemId:152,name:'鐵刷子'} as const;
export interface DiscoveryTarget{
 kind:'discovery';slot:number;entityId:0;reference:number;distance:0;name:string;supported:true;itemId:number;
}
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** Original invisible type-7 actor, high-bit script reference.
 * The explicit Web "search this tile" action is a conservative testable
 * activation policy, NOT a transcription of the DOS search input path.
 * Require the exact original anchor, never proximity through a wall.
 */
export function discoveryAt(entry:SceneEntry,grid:TileGrid,lead:{x:number;y:number}):DiscoveryTarget|undefined{
 if(entry.headerOffset!==BRUSH.header)return;
 const r=entry.entities.records[BRUSH.slot];
 if(!r||r.field00!==0||r.field08!==7||r.field06!==0||r.field14!==BRUSH.rawRef||r.field16!==1256)return;
 const p=offsetToTile(grid,entry.entities.prefixValues[BRUSH.slot]);
 if(p.x!==lead.x||p.y!==lead.y)return;
 return {kind:'discovery',slot:BRUSH.slot,entityId:0,reference:r.field14&0x7fff,distance:0,name:BRUSH.name,supported:true,itemId:BRUSH.itemId};
}
/** The original 33 inventory transfer and actor hide must both occur
 * in the same successful script. Do not substitute a direct grant. */
export function verifyDiscoveryEnd(before:SceneScriptSnapshot,state:ScriptState,target:DiscoveryTarget,
 after:SceneScriptSnapshot,end:ScriptState){
 const entry=before.world.entry(before.entryId),r=entry.entities.records[BRUSH.slot];
 if(entry.headerOffset!==BRUSH.header||target.slot!==BRUSH.slot||target.itemId!==BRUSH.itemId||
   target.reference!==(BRUSH.rawRef&0x7fff)||r.field08!==7||r.field14!==BRUSH.rawRef||
   state.inventory.some(x=>x.id===BRUSH.itemId))
   throw new Error('Unverified or repeated discovery');
 const expected=cloneScriptState(state);expected.inventory.push({id:BRUSH.itemId,count:1});
 const world=before.world.fork();world.editHeader(BRUSH.header).records[BRUSH.slot].field08=3;
 if(!same(expected,end)||after.entryId!==before.entryId||after.transitionCount||after.cinematicPaths?.length||
   !same(world.exportEdits(),after.world.exportEdits()))
   throw new Error('Unexpected discovery mutation; transaction rolled back');
 return {state:cloneScriptState(end),world:after.world.fork()};
}
export class CampaignDiscovery{
 private readonly session:CampaignScriptSession;
 constructor(private readonly base:SceneScriptSnapshot,private readonly state:ScriptState,
   readonly target:DiscoveryTarget,grid:TileGrid,res:CampaignScriptResources&{items:ItemCatalog}){
   const actual=discoveryAt(base.world.entry(base.entryId),grid,base.previewPlayerTile!);
   if(!actual||!same(actual,target))throw new Error('No supported discovery at the current tile');
   const program=inspectSimpleDiscovery(base.world.entry(base.entryId),target.slot,res.chapters,res.items);
   if(!program||program.reference!==target.reference||program.itemId!==target.itemId||program.name!==target.name)
     throw new Error('Original discovery program does not match the supported transaction');
   this.session=new CampaignScriptSession(base,state,{kind:'actor',reference:target.reference,slot:target.slot},grid,res);
 }
 get trace(){return this.session.trace;}
 get visible(){return this.session.visible;}
 get presentation(){return this.session.presentation;}
 advance(){
   const event=this.session.advance(),s=this.presentation;
   if(event.kind==='end')return {event,result:verifyDiscoveryEnd(this.base,this.state,this.target,s,event.state)};
   return {event};
 }
}
