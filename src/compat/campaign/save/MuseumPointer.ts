import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {CampaignResources} from './ContinuousCampaign.js';
import type {AnimationFrame} from '../../../core/scene/Animation.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {pickOriginalActor,type ActorPointerBox} from '../../../core/scene/OriginalActorPointer.js';
import {CampaignScriptSession} from './CampaignScriptSession.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export const MUSEUM_ACTORS=[
 {slot:6,id:370,ref:463,behavior:533,animation:78,packed:257,sprite:370,chapter:4,entry:0x5752},
 {slot:7,id:1039,ref:464,behavior:532,animation:1285,packed:257,sprite:1039,chapter:4,entry:0x5a26},
 {slot:10,id:7114,ref:313,behavior:0,animation:2267,packed:0,sprite:65,chapter:2,entry:0x8de7}
] as const;
function frames(s:SceneScriptSnapshot,g:TileGrid,res:CampaignResources){
 const e=s.world.entry(s.entryId);
 if(e.id!==329||e.headerOffset!==124956||g.width!==40||g.height!==25||!res.frameSize)throw new Error('Original museum scope mismatch');
 const eligible=e.entities.records.flatMap((r,slot)=>r.field00&&r.field14&&r.field08!==3?[slot]:[]);
 if(!same(eligible,MUSEUM_ACTORS.map(r=>r.slot)))throw new Error('Unexpected competing original pointer target');
 return MUSEUM_ACTORS.map(a=>{
   const r=e.entities.records[a.slot];
   if(r.field00!==a.id||r.field08!==0||r.field14!==a.ref||r.field12!==a.behavior||r.field16!==a.animation||r.field06!==a.packed)
     throw new Error('Original museum actor mismatch');
   const seed:AnimationFrame={spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&0x8000),
    offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255};
   const q=res.animations.begin(a.animation,r.field10,seed),f=q.cursor.frame;
   if(q.sounds.length||q.skippedBattleWords.length||f.spriteId!==a.sprite||f.footprintWidth!==3||f.footprintHeight!==1||f.tileOffsetX||f.tileOffsetY)
     throw new Error('Original museum GF frame mismatch');
   res.validateFrame(f);const size=res.frameSize!(f),p=offsetToTile(g,e.entities.prefixValues[a.slot]);
   const box:ActorPointerBox={slot:a.slot,x:p.x*8+f.offsetX,y:p.y*8+f.offsetY,width:size.width,height:size.height};
   return {a,cursor:q.cursor,box};
 });
}
export function prepareMuseumPointer(s:SceneScriptSnapshot,g:TileGrid,res:CampaignResources){
 const f=frames(s,g,res);
 return {...s,explicitFrames:[...(s.explicitFrames??[]).filter(p=>!MUSEUM_ACTORS.some(a=>a.slot===p.target)),...f.map(p=>({target:p.a.slot,cursor:p.cursor}))]};
}
export function museumBoxes(s:SceneScriptSnapshot,g:TileGrid,res:CampaignResources){return frames(s,g,res).map(f=>f.box);}
export function museumInteraction(s:SceneScriptSnapshot,state:ScriptState,g:TileGrid,res:CampaignResources,x:number,y:number,choice?:number){
 const slot=pickOriginalActor(museumBoxes(s,g,res),x,y),a=MUSEUM_ACTORS.find(a=>a.slot===slot);
 if(!a)throw new Error('Pointer missed original museum actor');
 const forbidden=slot===6?[23,17,813,814]:slot===7?[23]:[703,713];
 if(forbidden.some(f=>state.flags.includes(f))||res.chapters.get(a.chapter)?.entryOffset(a.chapter===4?a.ref-400:a.ref)!==a.entry)
   throw new Error('Unreviewed museum dialogue branch');
 const session=new CampaignScriptSession(s,state,{kind:'actor',reference:a.ref,slot:a.slot},g,res,true);
 const lines:string[]=[];let ev=session.advance(),chosen=false;
 while(ev.kind!=='end'){
   if(ev.kind==='dialogue'){lines.push(ev.text);ev=session.advance();}
   else if(ev.kind==='wait')ev=session.advance();
   else if(ev.kind==='choice'){
     const targets=slot===7?[0x5a92,0x5aea]:slot===10?[0x8ec1,0x8ebf]:[];
     if(chosen||!same(ev.options.map(o=>o.target),targets))throw new Error('Unreviewed original museum menu');
     if(choice===undefined)return {kind:'choice' as const,slot:a.slot,lines,options:ev.options};
     // The purchase economy is deliberately withheld. Both actual
     // choices of the lost-chick quest are independently reviewed.
     if(slot===7&&choice!==1||slot===10&&![0,1].includes(choice))throw new Error('Unreviewed museum choice');
     chosen=true;ev=session.choose(choice);
   }else throw new Error('Unreviewed museum event');
 }
 const expected=cloneScriptState(state),world=s.world.fork();
 let end=0x57f8,count=3;
 if(slot===6){if(choice!==undefined)throw new Error('No menu for museum president');expected.flags.push(813);}
 else if(slot===7){end=0x5aea;count=2;if(!chosen)throw new Error('Original shop choice missing');}
 else{
   count=4;end=choice===0?0x8ed9:0x8ebf;
   if(!chosen)throw new Error('Original quest choice missing');
   if(choice===0){
     const e=world.entry(306),indices=e.entities.records.flatMap((r,i)=>r.field00===438?[i]:[]);
     if(e.headerOffset!==117892||!same(indices,[15])||e.entities.records[15].field08!==3||e.entities.records[15].field12!==500||
        e.entities.records[15].field14!==33082||expected.recordIds.includes(125))throw new Error('Original hidden chick binding mismatch');
     world.editHeader(e.headerOffset).records[15].field08=0;
     expected.flags.push(713);expected.recordIds.push(125);
   }
 }
 expected.flags.sort((a,b)=>a-b);
 const actual=session.rawSnapshot;
 if(lines.length!==count||session.trace.at(-1)?.chapter!==a.chapter||session.trace.at(-1)?.offset!==end||
   !same(ev.state,expected)||!same(actual.world.exportEdits(),world.exportEdits())||
   !same(actual.world.exportHuntMusic(),s.world.exportHuntMusic()))throw new Error('Original museum outcome mismatch');
 return {kind:'end' as const,slot:a.slot,lines,state:ev.state,world:actual.world,trace:session.trace};
}
