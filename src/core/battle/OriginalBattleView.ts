import type {OriginalTargetMarkerGlyph} from './OriginalTargetPreview.js';
import type {StockMenuView,OriginalStockMenuTables} from './OriginalStockMenu.js';
import type {OriginalCommandMenuGlyph} from './OriginalCommandMenu.js';
import {originalStatusInputs,type OriginalHitBarInput,type OriginalStatusInput} from './OriginalBattleHud.js';
import type {OriginalHitNumberInput} from './OriginalHitNumbers.js';
import type {BattleActionActor,BattleActionState} from './OriginalBattleAction.js';
import type {AnimationFrame,AnimationSound,BattleTintRegisters} from '../scene/Animation.js';
import {planOriginalRowDisplacement,type OriginalRowDisplacement,type RowRasterExtent} from '../graphics/OriginalRowDisplacement.js';
import type {ChnaPaletteState} from '../scene/ChnaPalette.js';

export interface OriginalBattleVisualActor{
 slot:number;type:number;position:number;screenX:number;screenY:number;
 frame:AnimationFrame;renderFlags:number;
}
export interface OriginalBattleVisualFrame{
 actors:OriginalBattleVisualActor[];
 camera:{x:number;y:number};
 palette?:ChnaPaletteState;
 tint?:BattleTintRegisters;
 fills:{slot:number;index:number;bytes:number}[];
 sounds:AnimationSound[];
 hitNumbers?:OriginalHitNumberInput[];
 hitBars?:OriginalHitBarInput[];
 statusIcons?:OriginalStatusInput[];
 /** Start of this preview's shared row-displacement cursor. */
 rowPhase?:number;
 commandMenu?:OriginalCommandMenuGlyph[];
 targetMarkers?:OriginalTargetMarkerGlyph[];
 stockMenu?:{view:StockMenuView;tables:OriginalStockMenuTables};
}
/** 12A86/12C37 draws ordinary rows first, and defers the
 * type12/20/17 rows. Type7, type3/8/9/13 are not sprite rows.
 * The bounded view retains map-offset order for ordinary rows
 * and physical slot order within the deferred passes. */
export function orderBattleVisualActors(actors:readonly OriginalBattleVisualActor[]){
 const visible=actors.filter(a=>![3,7,8,9,13].includes(a.type));
 const ordinary=visible.filter(a=>![12,17,20].includes(a.type)).sort((a,b)=>a.position-b.position||a.slot-b.slot);
 const front=visible.filter(a=>[12,17].includes(a.type)).sort((a,b)=>a.slot-b.slot);
 const effects=visible.filter(a=>a.type===20).sort((a,b)=>a.slot-b.slot);
 return [...ordinary,...front,...effects];
}
function visual(a:Pick<BattleActionActor,'slot'|'type'|'position'|'screenX'|'screenY'|'frame'|'renderFlags'>):OriginalBattleVisualActor{
 if(a.screenX===undefined||a.screenY===undefined)throw new Error('Original battle view requires screen bases');
 return {slot:a.slot,type:a.type,position:a.position,screenX:a.screenX|0,screenY:a.screenY|0,frame:{...a.frame},renderFlags:a.renderFlags??0};
}
/** Snapshot only the already-owned callback state. Does not run
 * any GF commands, RNG or another copy of the combat simulation.
 * Type7 GF is intentionally excluded by the original draw scan. */
export function captureOriginalBattleView(state:BattleActionState,afterFill=0,sounds:readonly AnimationSound[]=[]):OriginalBattleVisualFrame{
 if(!state.screenOrigin)throw new Error('Original battle view camera missing');
 const actors=state.actors.filter(a=>a.type!==3&&a.frame.spriteId!==0).map(visual);
 for(const a of state.impacts??[])actors.push(visual(a));
 return {actors,camera:{...state.screenOrigin},palette:structuredClone(state.palette),tint:structuredClone(state.tint),
   fills:(state.videoFills??[]).slice(afterFill).map(x=>({...x})),sounds:structuredClone([...sounds]),
   hitNumbers:structuredClone(state.hitNumberInputs??[]),hitBars:structuredClone(state.hitBarInputs??[]),
   statusIcons:originalStatusInputs(state.numeric?.profiles??[])};
}
/** 13577/13588 uses BF59/C279 plus the signed GF pixel
 * offsets. 12D29/12D3F apply the packed frame-word -128 bits.
 * This is distinct from the map pointer used for ordering. */
export function originalBattleSpriteOrigin(a:OriginalBattleVisualActor){
 const f=a.frame;return {x:(a.screenX|0)+f.offsetX-(f.frameWord&0x800?128:0),
   y:(a.screenY|0)+f.offsetY-(f.frameWord&0x1000?128:0)};
}

export interface OriginalBattleRowRaster{
 wave:OriginalRowDisplacement;
 frameInfo:(frame:AnimationFrame)=>RowRasterExtent;
}
/** Plan the row cursor at the existing staged global display
 * boundary. Same bounded draw order as renderOriginalBattleFrame.
 * Does not allocate pixels or mutate any gameplay state. */
export function advanceBattleRowPhase(view:OriginalBattleVisualFrame,raster:OriginalBattleRowRaster,phase:number){
 for(const a of orderBattleVisualActors(view.actors)){
   const word=a.frame.frameWord|a.renderFlags;
   if(word&0x400||!(word&0x4000))continue;
   const f=raster.frameInfo(a.frame),origin=originalBattleSpriteOrigin(a);
   phase=planOriginalRowDisplacement(f,origin.x,origin.y,320,200,raster.wave,phase).nextPhase;
 }
 return phase;
}
