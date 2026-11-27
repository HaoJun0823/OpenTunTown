import type {TileGrid} from '../graphics/MapGraphics.js';
import {offsetToTile} from '../scene/SceneCatalog.js';
import type {AnimationCatalog,AnimationCursor} from '../scene/Animation.js';

export interface EntityFootprint{slot:number;type:number;positionOffset:number;width:number;height:number}
function indices(grid:TileGrid,f:EntityFootprint){
 if(!Number.isSafeInteger(f.width)||!Number.isSafeInteger(f.height)||f.width<1||f.height<1||f.width>255||f.height>255)
   throw new Error('Invalid entity footprint');
 const p=offsetToTile(grid,f.positionOffset);
 if(p.x+f.width>grid.width||p.y+f.height>grid.height)throw new Error('Entity footprint outside map');
 const out:number[]=[];
 for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++)out.push((p.y+y)*grid.width+p.x+x);
 return out;
}
/** @1CD03 only clears 0x0A000000, and skips party slots. @1CD4C
 * excludes types 3,8,9,13,14; types16/19/22 mark bit27, type23
 * additionally sets bit31. Type10/11/13 event marking is a SEPARATE
 * @1CE19 operation; this helper does not reinitialize those events. */
export function projectNpcOccupancy(grid:TileGrid,previous:readonly EntityFootprint[],next:readonly EntityFootprint[]){
 const cells=grid.cells.slice(),cleared=new Set<number>(),marked=new Set<number>();
 for(const f of previous){
   if(f.slot<5||!f.positionOffset||(!f.width&&!f.height))continue;
   for(const i of indices(grid,f)){cells[i]=(cells[i]&0xf5ffffff)>>>0;cleared.add(i);}
 }
 for(const f of next){
   if(f.slot<5||[3,8,9,13,14].includes(f.type)||(!f.width&&!f.height))continue;
   const mask=[16,19,22].includes(f.type)?0x08000000:f.type===23?0x82000000:0x02000000;
   for(const i of indices(grid,f)){cells[i]=(cells[i]|mask)>>>0;marked.add(i);}
 }
 return {grid:{...grid,cells},cleared:[...cleared],marked:[...marked]};
}
/** @1C6BB..1C724 followed by @1CA47..1CB1A. The position supplied
 * to 1C6B0 is the base anchor. Screen coordinates derive from that
 * anchor BEFORE the old tile displacement is added. 1C756 then
 * replaces the old displacement with the new animation geometry.
 * This subset is for known ordinary direct cursors, no pending action
 * or linked position controls. Never dispatch reconstructed sounds. */
export function projectRestoredEntity(grid:TileGrid,anchorOffset:number,camera:{x:number;y:number},
 cursor:AnimationCursor,animations:AnimationCatalog,slot:number,type:number){
 if(cursor.party||!Number.isSafeInteger(slot)||slot<0||slot>=200||
    !Number.isSafeInteger(type)||type<0||type>255||
    ![camera.x,camera.y].every(n=>Number.isSafeInteger(n)&&n>=0))throw new Error('Invalid NPC rebuild input');
 const anchor=offsetToTile(grid,anchorOffset),old=cursor.frame;
 // 1C6FC zero-extends the old low y word; restrict the verified
 // nonnegative y-displacement subset, rather than sign-extend it.
 if(!Number.isSafeInteger(old.tileOffsetY)||old.tileOffsetY<0||old.tileOffsetY>127||
    !Number.isSafeInteger(old.tileOffsetX)||Math.abs(old.tileOffsetX)>128)throw new Error('Unsupported prior NPC displacement');
 const oldDisplacement=4*(old.tileOffsetY*grid.width+old.tileOffsetX);
 offsetToTile(grid,anchorOffset+oldDisplacement);
 const step=animations.step(cursor),f=step.cursor.frame;
 if(step.sounds.length||step.skippedBattleWords.length)throw new Error('Unresolved restore animation side effects');
 const displacement=4*(f.tileOffsetY*grid.width+f.tileOffsetX),positionOffset=anchorOffset+displacement;
 const tile=offsetToTile(grid,positionOffset);
 if(tile.x!==anchor.x+f.tileOffsetX||tile.y!==anchor.y+f.tileOffsetY)throw new Error('NPC restore displacement crosses row');
 const footprint={slot,type,positionOffset,width:f.footprintWidth,height:f.footprintHeight};
 if(f.footprintWidth||f.footprintHeight)indices(grid,footprint);
 return {anchorOffset,oldDisplacement,displacement,positionOffset,tile,screen:{x:(anchor.x-camera.x)*8,y:(anchor.y-camera.y)*8},
   cursor:step.cursor,footprint,complete:false as const};
}
