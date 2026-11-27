import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {CampaignScriptSession,type CampaignScriptResources} from './CampaignScriptSession.js';

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** Original first-open PDA tutorials 514/515; stage flags stay in draft until @@. */
export class CampaignPdaTutorial{
 readonly target:{kind:'pda';reference:514|515;name:string;slot:number;entityId:number;distance:number;supported:true};
 private readonly session:CampaignScriptSession;
 private readonly expected:ScriptState;
 constructor(private readonly base:SceneScriptSnapshot,state:ScriptState,grid:TileGrid,res:CampaignScriptResources,readonly flag:53|54){
   this.target={kind:'pda',reference:flag===53?514:515,name:flag===53?'開發教學':'製造教學',slot:4,entityId:1,distance:0,supported:true};
   if(state.flags.includes(flag))throw new Error('Original PDA tutorial already completed');
   this.expected=cloneScriptState(state);
   this.expected.flags.push(flag);this.expected.flags.sort((a,b)=>a-b);
   this.session=new CampaignScriptSession(base,this.expected,{kind:'pda',reference:this.target.reference,flag},grid,res);
 }
 get trace(){return this.session.trace;}
 get visible(){return this.session.visible;}
 get presentation(){return this.session.presentation;}
 advance(){
   const event=this.session.advance();
   if(event.kind==='end'){
     const end=this.session.rawSnapshot;
     if(!same(event.state,this.expected)||!same(end.world.exportEdits(),this.base.world.exportEdits()))
       throw new Error('Unexpected PDA tutorial mutation');
     return {event,result:{state:cloneScriptState(event.state),world:end.world.fork()}};
   }
   return {event};
 }
}
