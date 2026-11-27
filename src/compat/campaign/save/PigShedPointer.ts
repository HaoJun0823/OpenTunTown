import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {CampaignResources} from './ContinuousCampaign.js';
import type {AnimationFrame} from '../../../core/scene/Animation.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {pickOriginalActor,type ActorPointerBox} from '../../../core/scene/OriginalActorPointer.js';
import {CampaignScriptSession} from './CampaignScriptSession.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function originalPigFrames(s:SceneScriptSnapshot,g:TileGrid,res:CampaignResources){
 const e=s.world.entry(s.entryId);
 if(e.id!==310||e.headerOffset!==121506||g.width!==40||g.height!==25||!res.frameSize)
   throw new Error('Original pig shed pointer scope mismatch');
 // Original renderer initializes these two type2 sprites. Pin actual
 // validated first-frame geometry for the reviewed stable preview.
 return [9,10].map(slot=>{
   const r=e.entities.records[slot];
   if(r.field00!==442||r.field08!==2||r.field14!==458||r.field16!==233||r.field06!==0||r.field12!==0)
     throw new Error('Original pig actor record mismatch');
   const initial:AnimationFrame={spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&0x8000),
    offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,footprintWidth:0,footprintHeight:0};
   const q=res.animations.begin(233,r.field10,initial),f=q.cursor.frame;
   if(q.sounds.length||q.skippedBattleWords.length||f.spriteId!==442||f.footprintWidth!==6||f.footprintHeight!==1||
      f.tileOffsetX||f.tileOffsetY)throw new Error('Unreviewed original pig frame');
   res.validateFrame(f);const size=res.frameSize!(f),p=offsetToTile(g,e.entities.prefixValues[slot]);
   const box:ActorPointerBox={slot,x:p.x*8+f.offsetX,y:p.y*8+f.offsetY,width:size.width,height:size.height};
   return {slot,cursor:q.cursor,box};
 });
}
export function prepareShedPointer(s:SceneScriptSnapshot,g:TileGrid,res:CampaignResources){
 const frames=originalPigFrames(s,g,res);
 return {...s,explicitFrames:[...(s.explicitFrames??[]).filter(f=>f.target!==9&&f.target!==10),
    ...frames.map(f=>({target:f.slot,cursor:f.cursor}))]};
}
export function shedPointerBoxes(s:SceneScriptSnapshot,g:TileGrid,res:CampaignResources){
 return originalPigFrames(s,g,res).map(f=>f.box);
}
/** @21C21..21CE2 and @1EDD0..1EF67: clicked actor's ref
 * is dispatched without a lead walk or adjacency condition.
 * Only the first two original flag-changing branches are enabled. */
export function clickShedPointer(s:SceneScriptSnapshot,state:ScriptState,g:TileGrid,res:CampaignResources,x:number,y:number){
 const slot=pickOriginalActor(shedPointerBoxes(s,g,res),x,y);
 if(slot===undefined||state.flags.includes(801)||res.chapters.get(4)?.entryOffset(58)!==0x48c4)
   throw new Error('Pointer missed reviewed pig or dialogue already completed');
 const second=state.flags.includes(800),session=new CampaignScriptSession(s,state,{kind:'actor',reference:458,slot},g,res);
 const lines:string[]=[];let ev=session.advance();
 while(ev.kind==='dialogue'||ev.kind==='wait'){if(ev.kind==='dialogue')lines.push(ev.text);ev=session.advance();}
 const expected=cloneScriptState(state);expected.flags=[...expected.flags,second?801:800].sort((a,b)=>a-b);
 if(ev.kind!=='end'||lines.length!==(second?5:2)||session.trace.at(-1)?.chapter!==4||
   session.trace.at(-1)?.offset!==(second?0x49bc:0x490a)||!same(ev.state,expected)||
   !same(session.rawSnapshot.world.exportEdits(),s.world.exportEdits())||
   !same(session.rawSnapshot.world.exportHuntMusic(),s.world.exportHuntMusic()))
   throw new Error('Original pig dialogue state differs from reviewed branch');
 return {slot,state:ev.state,trace:session.trace,lines};
}
