import type {TileGrid} from '../graphics/MapGraphics.js';
import type {Viewport} from './SceneGraphics.js';
export type FieldDepthMode='legacy'|'native'|'enhanced';
export interface FieldDepthActor{slot:number;offset:number;type:number}
/** @12934..12C73: row windows, then slot order. The independent
 * lead is the slot4 owner in the native party table. Type17 is
 * consumed by the first post-row scan; type20 is consumed on its
 * first eligible row; type12 is the final post scan. This is a
 * bounded read-only projection, not a mutation of live actor types. */
export function orderOriginalFieldActors<T extends FieldDepthActor>(actors:readonly T[],grid:TileGrid,v:Viewport){
 const slots=[...actors].filter(a=>a.type!==7).sort((a,b)=>(a.slot<0?4:a.slot)-(b.slot<0?4:b.slot));
 const stride=grid.width*4,span=Math.min(stride,320),start=grid.dataOffset+Math.floor(v.y/8)*stride+Math.floor(v.x/8)*4-20*stride-(stride>320?80:0);
 const out:T[]=[],consumed=new Set<T>();
 for(let row=0;row<70;row++){
  const lo=(start+row*stride)>>>0,hi=(lo+span)>>>0,post:T[]=[];
  for(const a of slots){
   if(a.type===12||a.type===17||a.offset<lo||a.offset>hi)continue;
   if(a.type===20){if(!consumed.has(a))post.push(a);}
   else out.push(a);
  }
  for(const a of slots)if(a.type===17&&!consumed.has(a)||post.includes(a)){
   out.push(a);consumed.add(a);
  }
 }
 out.push(...slots.filter(a=>a.type===12));
 return out;
}
// Modern visual repair for the inspected CHS ghost-hall artwork.
// Coordinates identify two narrow wooden rail bands, not original
// resource pixels. The entrance post is deliberately not masked. The source raster is sampled
// at runtime. Do not infer generic terrain occlusion from bit31.
const rails:readonly (readonly [number,number][])[]=[
 [[181,99],[195,96],[207,98],[222,94],[242,89],[263,80],[287,65],[310,58],[331,53],[354,43],[373,35],[376,38],[372,43],[352,50],[332,59],[310,64],[289,72],[264,87],[244,96],[224,102],[207,109],[198,110],[188,105]],
 [[200,133],[217,125],[242,112],[265,102],[286,90],[308,77],[329,66],[345,60],[344,65],[330,72],[309,85],[287,98],[265,110],[242,122],[220,134],[204,140]]
];
function inside(x:number,y:number,p:readonly [number,number][]){
 let hit=false;
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const [a,b]=p[i],[c,d]=p[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;
 }
 return hit;
}
export function ghostHallRailMask(block:number,grid:TileGrid,v:Viewport){
 if(block!==244||grid.dataOffset!==13640||grid.width!==56||grid.height!==25)return [];
 if(!([[860,2147486316],[921,2713],[649,2526],[432,3100],[214,3059],[1142,2870]] as const).every(([i,word])=>grid.cells[i]===word))return [];
 const result:number[]=[];
 for(let y=Math.max(0,34-v.y);y<Math.min(v.height,163-v.y);y++)
  for(let x=Math.max(0,176-v.x);x<Math.min(v.width,377-v.x);x++)
   if(rails.some(p=>inside(x+v.x+.5,y+v.y+.5,p)))result.push(y*v.width+x);
 return result;
}
/** Only actors behind the rail receive this visual clipping.
 * Actors below the front rail stay in front. The slope follows
 * the measured artwork, not the walkable/blocked map flags. */
export function behindGhostHallRail(x:number,y:number,footprintWidth:number){
 const center=x+Math.max(1,footprintWidth)*4;
 return center>=208&&center<=377&&y<=120&&y<=158-(center-190)*.48;
}
