import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {CampaignResources} from './ContinuousCampaign.js';
import type {AnimationFrame} from '../../../core/scene/Animation.js';
import {entityPlacement} from '../../../core/scene/SceneCatalog.js';
import {pickOriginalActor,type ActorPointerBox} from '../../../core/scene/OriginalActorPointer.js';
import {CampaignScriptSession} from './CampaignScriptSession.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {exchangeInventory} from '../../../core/item/InventoryExchange.js';
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function frame(s:SceneScriptSnapshot,g:TileGrid,res:CampaignResources){
 const e=s.world.entry(s.entryId),r=e.entities.records[7];
 if(e.id!==353||e.headerOffset!==129356||g.width!==40||g.height!==25||!res.frameSize||
    r.field00!==93||r.field08!==0||r.field12!==550||r.field14!==315||r.field16!==1283||r.field06!==257||
    !same(e.entities.records.flatMap((r,i)=>r.field00&&r.field14&&r.field08!==3?[i]:[]),[7]))
   throw new Error('Original Ilona binding mismatch');
 const seed:AnimationFrame={spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&0x8000),
   offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,footprintWidth:1,footprintHeight:1};
 const q=res.animations.begin(1283,r.field10,seed),f=q.cursor.frame;
 if(q.sounds.length||q.skippedBattleWords.length||f.spriteId!==93||f.footprintWidth!==3||f.footprintHeight!==1||f.tileOffsetX||f.tileOffsetY)
   throw new Error('Original Ilona frame mismatch');
 res.validateFrame(f);const size=res.frameSize(f),p=entityPlacement(e,7,g);
 const box:ActorPointerBox={slot:7,x:p.tileX*8+f.offsetX,y:p.tileY*8+f.offsetY,width:size.width,height:size.height};
 return {cursor:q.cursor,box};
}
export function prepareIlona(s:SceneScriptSnapshot,g:TileGrid,res:CampaignResources){
 const f=frame(s,g,res);return {...s,explicitFrames:[...(s.explicitFrames??[]).filter(q=>q.target!==7),{target:7,cursor:f.cursor}]};
}
export function ilonaBox(s:SceneScriptSnapshot,g:TileGrid,res:CampaignResources){return frame(s,g,res).box;}
/** 原315菜单跳转表：仅用于验证原脚本菜单，不负责计算猜谜结果。 */
export function ilonaMenuTargets(offset:number):number[]{
 const digits:Record<number,number>={0x9567:0x957d,0x9601:0x9617,0x96a3:0x96b9};
 if(offset===0x9137)return [0x913f,0x9163];
 if(offset===0x980d)return [0x953b,0x9815];
 return Object.hasOwn(digits,offset)?Array.from({length:9},(_,j)=>digits[offset]+10*j):[];
}
/** 原315逐次执行原菜单和变量运算；不在Web重写谜底或A/B算法。
 * choices是明确的原菜单零基索引，草稿每次从稳定状态重放。
 * 首次对话、拒绝与猜中结局分别审核。 */
export function playIlona(s:SceneScriptSnapshot,state:ScriptState,g:TileGrid,res:CampaignResources,x:number,y:number,choices:readonly number[]){
 if(!Array.isArray(choices)||choices.length>32||choices.some(v=>!Number.isSafeInteger(v)||v<0||v>8)||
   [23,39,171,900,901,930].some(f=>state.flags.includes(f))||state.inventory.some(i=>i.id===122)||
   res.chapters.get(2)?.entryOffset(315)!==0x9073||pickOriginalActor([ilonaBox(s,g,res)],x,y)!==7)
   throw new Error('Original guess interaction not reviewed');
 const session=new CampaignScriptSession(s,state,{kind:'actor',reference:315,slot:7},g,res,true),lines:string[]=[];
 let ev=session.advance(),i=0,menus:number[]=[];
 while(ev.kind!=='end'){
   if(ev.kind==='dialogue'){lines.push(ev.text);ev=session.advance();}
   else if(ev.kind==='wait')ev=session.advance();
   else if(ev.kind==='choice'){
     const offset=session.trace.at(-1)?.offset??-1;
     const target=ilonaMenuTargets(offset);
     if(!target.length||!same(ev.options.map(o=>o.target),target))throw new Error('Unreviewed original guess menu');
     menus.push(offset);
     if(i===choices.length)return {kind:'choice' as const,lines,offset,options:ev.options.map((o,j)=>({...o,label:target.length===9?String(j+1):o.label}))};
     ev=session.choose(choices[i++]);
   }else throw new Error('Unreviewed guess event');
 }
 if(i!==choices.length)throw new Error('Trailing guess choices');
 const expected=cloneScriptState(state),actual=session.rawSnapshot;
 const end=session.trace.at(-1)?.offset,won=end===0x9918;
 if(!won&&end!==0x9169&&end!==0x981d)throw new Error('Unreviewed guess conclusion');
 // Variable results come from the original interpreter. Independently
 // validate permitted scope and exact winning values (three A, zero B).
 const result=ev.state.variables;
 if(result.slice(5).some((v,j)=>v!==state.variables[j+5]))throw new Error('Unexpected guess variable mutation');
 expected.variables=result.slice();
 expected.flags=[...new Set([...expected.flags,299,...(won?[901]:[])])].sort((a,b)=>a-b);
 if(won){
   if(!same(result.slice(0,5),[4,8,1,3,0]))throw new Error('Unexpected original winning digits');
   expected.inventory=exchangeInventory(state.inventory,0,122)!;expected.recordIds=expected.recordIds.filter(id=>id!==80&&id!==81);
   expected.audio={current:[3,0,0,0,0,4095,0,0,0,0],saved:[69,0,0,0,0,4095,0,0,0,0]};
 }else if(end===0x981d){
   if(!state.audio)throw new Error('Missing guess audio baseline');
   expected.audio={current:state.audio.current.slice(),saved:state.audio.current.slice()};
 }
 if(!same(ev.state,expected)||!same(actual.world.exportEdits(),s.world.exportEdits())||!same(actual.world.exportHuntMusic(),s.world.exportHuntMusic()))
   throw new Error('Original guess outcome mismatch: '+JSON.stringify({end,actual:ev.state,expected}));
 return {kind:'end' as const,won,lines,menus,trace:session.trace,state:ev.state,audioCues:actual.audioCues??[]};
}
