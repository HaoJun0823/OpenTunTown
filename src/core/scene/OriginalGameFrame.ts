import type {OriginalGameResources} from './OriginalGame.js';
import type {MapwWorldState} from './MapwWorldRuntime.js';
import type {AnimationFrame} from './Animation.js';
import type {IndexedMovieFrame} from '../graphics/MovieArchive.js';
import {paintScreenText,projectActorCaption,blitActorCaption,type ScreenTextLayer} from '../graphics/ScreenText.js';
import {movieRgba} from '../graphics/MovieArchive.js';
import {blitIndexedFrame} from '../graphics/SpriteArchive.js';
import {offsetToTile} from './SceneCatalog.js';
import {composeScene} from './SceneGraphics.js';

/** Indexed preview from the live shared world, not a second world
 * simulation. Only validated, prepared GF poses are drawn. */
export function renderOriginalGameFrame(resources:OriginalGameResources,s:MapwWorldState,movie?:IndexedMovieFrame,layers:readonly ScreenTextLayer[]=[]){
  const entry=s.world.entry(s.entryId),map=resources.loadMap(entry);
  const palette=Uint8Array.from(s.chnaPalette?.current??map.tiles.palette6);
  const rgba=(indices:Uint8Array)=>{
    const pixels=movieRgba(indices,palette);
    if(layers.length){
      if(!resources.chainFont)throw new Error('Original CHAIN.DSK required for screen text');
      paintScreenText(pixels,palette,resources.chainFont,layers);
    }
    return pixels;
  };
  if(movie)return {rgba:rgba(movie.indices),mode:'movie' as const,drawn:0,unprepared:0};
  const p=s.chnaPresentation;
  if(p?.mapImageArchive!==undefined&&p.mapImageIndex!==undefined)
    return {rgba:rgba(resources.loadMapImages(p.mapImageArchive).frame(p.mapImageIndex)),mode:'map-image' as const,drawn:0,unprepared:0};
  const v={x:(s.chnaCamera?.x??0)*8,y:(s.chnaCamera?.y??0)*8,width:320,height:200};
  const actors:{slot:number;offset:number;frame:AnimationFrame}[]=[];let unprepared=0;
  for(const [slot,r] of entry.entities.records.entries()){
    if(!r.field00||[3,8,9,10,11,13,14].includes(r.field08)||slot<5&&slot>=(s.chnaParty?.count??0)&&!(slot===4&&s.chnaTemporaryLead))continue;
    const f=s.actors[slot]?.pose;
    if(!f){unprepared++;continue;}
    actors.push({slot,offset:entry.entities.prefixValues[slot],frame:f});
  }
  if(s.leader&&s.chnaLead&&!s.chnaLeadHidden&&!s.chnaTemporaryLead)
    actors.push({slot:-1,offset:s.leader.offset,frame:s.chnaLead.frame});
  actors.sort((a,b)=>a.offset-b.offset||a.slot-b.slot);
  const indexed=composeScene(map,v,pixels=>{
    for(const a of actors){
      const p=offsetToTile(map.grid,a.offset),f=a.frame;
      blitIndexedFrame(pixels,v.width,v.height,resources.frame(f.spriteId,f.frameIndex),
        p.x*8+f.offsetX-v.x,p.y*8+f.offsetY-v.y,
        map.lookup.length>=256?map.lookup.subarray(0,256):undefined,f.flipX);
      const caption=s.chnaCaptions?.[a.slot],r=entry.entities.records[a.slot];
      if(caption&&(a.slot===-1||r&&![7,12,17].includes(r.field08))){
        if(!resources.chainFont)throw new Error('Original CHAIN.DSK required for actor caption');
        const glyphs=projectActorCaption(caption,p.x*8+f.offsetX-v.x,p.y*8+f.offsetY-v.y,
          s.chnaPresentation?.screenTextStyle??resources.initialScreenTextStyle);
        blitActorCaption(pixels,v.width,v.height,resources.chainFont,glyphs);
      }
    }
  });
  return {rgba:rgba(indexed),mode:'map' as const,drawn:actors.length,unprepared};
}
