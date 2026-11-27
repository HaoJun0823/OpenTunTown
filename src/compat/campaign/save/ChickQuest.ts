import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {CampaignResources} from './ContinuousCampaign.js';
import {entityPlacement} from '../../../core/scene/SceneCatalog.js';
import {pickOriginalActor,type ActorPointerBox} from '../../../core/scene/OriginalActorPointer.js';
import {CampaignScriptSession} from './CampaignScriptSession.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {exchangeInventory} from '../../../core/item/InventoryExchange.js';
import {chickActive} from '../scene/ChickRuntime.js';
import {museumBoxes} from './MuseumPointer.js';
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** Original visible actor rectangles: use explicit frame when present,
 * otherwise the stable packed template frame, matching the Web scene.
 * Hidden entities and noninteractive records are excluded. */
export function chickPointerBoxes(s:SceneScriptSnapshot,state:ScriptState,g:TileGrid,res:CampaignResources){
 if(!chickActive(s,state)||!res.frameSize||!s.cinematicCamera)throw new Error('No active original chick');
 const e=s.world.entry(s.entryId),camera=s.cinematicCamera,boxes:ActorPointerBox[]=[];
 for(let slot=0;slot<e.entities.records.length;slot++){
   const r=e.entities.records[slot];
   if(!r.field00||!r.field14||r.field08===3)continue;
   const p=entityPlacement(e,slot,g),f=s.explicitFrames?.find(f=>f.target===slot)?.cursor.frame;
   // With no original WSK resource the original slot is not selectable.
   // Explicit frame errors are never silently ignored.
   const seed=f??{spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&0x8000),
      offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255};
   let size:{width:number;height:number};
   try{size=res.frameSize(seed);}catch(error){if(f||slot===15)throw error;continue;}
   const x=(p.tileX+seed.tileOffsetX-camera.x)*8+seed.offsetX,y=(p.tileY+seed.tileOffsetY-camera.y)*8+seed.offsetY;
   boxes.push({slot,x,y,width:size.width,height:size.height});
 }
 return boxes;
}
export function captureChick(s:SceneScriptSnapshot,state:ScriptState,g:TileGrid,res:CampaignResources,x:number,y:number){
 const e=s.world.entry(s.entryId),r=e.entities.records[15];
 if(!chickActive(s,state)||!state.recordIds.includes(125)||state.recordIds.includes(126)||state.inventory.some(i=>i.id===120)||
    r.field00!==438||r.field08!==0||r.field14!==33082||r.field12!==500||
    res.chapters.get(2)?.entryOffset(314)!==0x902e||pickOriginalActor(chickPointerBoxes(s,state,g,res),x,y)!==15)
   throw new Error('Original chick pointer or quest precondition mismatch');
 const session=new CampaignScriptSession(s,state,{kind:'actor',reference:314,slot:15},g,res);
 const ev=session.advance(),expected=cloneScriptState(state),world=s.world.fork();
 expected.inventory=exchangeInventory(state.inventory,0,120)!;
 expected.flags=[...expected.flags,703].sort((a,b)=>a-b);
 expected.recordIds=expected.recordIds.filter(id=>id!==125);expected.recordIds.push(126);
 world.editHeader(117892).records[15].field08=3;
 const actual=session.rawSnapshot;
 if(ev.kind!=='end'||session.trace.at(-1)?.chapter!==2||session.trace.at(-1)?.offset!==0x9071||
    !same(ev.state,expected)||!same(actual.world.exportEdits(),world.exportEdits())||!same(actual.world.exportHuntMusic(),s.world.exportHuntMusic()))
   throw new Error('Original capture outcome mismatch');
 return {state:ev.state,snapshot:{...s,world:actual.world,explicitFrames:(s.explicitFrames??[]).filter(f=>f.target!==15)},trace:session.trace};
}
/** Original return 313, flag703 true; one item120 is consumed, item123
 * granted, and records126/123/124 removed exactly by the actual VM. */
export function returnChick(s:SceneScriptSnapshot,state:ScriptState,g:TileGrid,res:CampaignResources,x:number,y:number){
 if(s.entryId!==329||!state.flags.includes(703)||!state.flags.includes(713)||!state.recordIds.includes(126)||
    !state.inventory.some(i=>i.id===120&&i.count===1)||state.inventory.some(i=>i.id===123)||
    pickOriginalActor(museumBoxes(s,g,res),x,y)!==10)throw new Error('Original chick delivery precondition mismatch');
 const session=new CampaignScriptSession(s,state,{kind:'actor',reference:313,slot:10},g,res);
 const lines:string[]=[];let ev=session.advance();
 while(ev.kind==='dialogue'||ev.kind==='wait'){if(ev.kind==='dialogue')lines.push(ev.text);ev=session.advance();}
 const expected=cloneScriptState(state);
 expected.inventory=exchangeInventory(exchangeInventory(state.inventory,120,0)!,0,123)!;
 expected.recordIds=expected.recordIds.filter(id=>![126,123,124].includes(id));
 if(!expected.audio?.saved)throw new Error('Original reward audio baseline absent');
 expected.audio.current=expected.audio.saved.slice();
 const actual=session.rawSnapshot;
 if(ev.kind!=='end'||lines.length!==3||session.trace.at(-1)?.chapter!==2||session.trace.at(-1)?.offset!==0xd48||
   !same(ev.state,expected)||!same(actual.world.exportEdits(),s.world.exportEdits())||!same(actual.world.exportHuntMusic(),s.world.exportHuntMusic()))
   throw new Error('Original delivery outcome mismatch: '+JSON.stringify({end:session.trace.at(-1),lines,stateMatches:same(ev.kind==='end'?ev.state:null,expected),worldMatches:same(actual.world.exportEdits(),s.world.exportEdits()),musicMatches:same(actual.world.exportHuntMusic(),s.world.exportHuntMusic())}));
 return {state:ev.state,trace:session.trace,lines,audioCues:actual.audioCues??[]};
}
