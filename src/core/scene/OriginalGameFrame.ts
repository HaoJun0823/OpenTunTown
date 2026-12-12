import type {OriginalResultPage} from '../graphics/OriginalResultUi.js';
import {orderOriginalFieldActors,ghostHallRailMask,behindGhostHallRail,type FieldDepthMode} from './OriginalFieldDepth.js';
import type {OriginalGameResources} from './OriginalGame.js';
import {isOriginalFieldMarker,originalFieldMarkerCursor,originalFieldMarkerAnchor,isOriginalMarkerPlaceholder,paintModernFieldMarker} from './OriginalFieldMarker.js';
import type {MapwWorldState} from './MapwWorldRuntime.js';
import {originalSpriteMode,blitOriginalSprite} from '../graphics/OriginalSpriteRaster.js';
import {originalPanelIndex,originalStockMenuGlyphs} from '../battle/OriginalStockMenu.js';
import {readDialogue,type DialogueInstruction} from '../script/ChapterScripts.js';
import {originalHitBarGlyphs,originalStatusGlyphs} from '../battle/OriginalBattleHud.js';
import {originalHitGlyphs} from '../battle/OriginalHitNumbers.js';
import {orderBattleVisualActors,originalBattleSpriteOrigin,type OriginalBattleVisualFrame} from '../battle/OriginalBattleView.js';
import type {AnimationCursor,AnimationFrame} from './Animation.js';
import type {IndexedMovieFrame} from '../graphics/MovieArchive.js';
import {projectMoviePortrait,paintIndexedScreenText,projectActorCaption,blitActorCaption,type ScreenTextLayer} from '../graphics/ScreenText.js';
import {movieRgba} from '../graphics/MovieArchive.js';
import type {OriginalScrollFrame} from '../graphics/OriginalIndexedScroll.js';
import {blitIndexedFrame,type NativeFieldDrawRejection} from '../graphics/SpriteArchive.js';
import {originalFieldOffsetDiagnosticValues,paintOriginalFieldOffsetDiagnostic} from '../graphics/OriginalDiagnosticDigits.js';
import {planOriginalDrawDiagnostic} from '../graphics/OriginalDrawDiagnostic.js';
import {originalMapByteAnchor} from './SceneCatalog.js';
import {composeScene} from './SceneGraphics.js';

/** Indexed preview from the live shared world, not a second world
 * simulation. Only validated, prepared GF poses are drawn. */
export function renderOriginalGameFrame(resources:OriginalGameResources,s:MapwWorldState,movie?:IndexedMovieFrame,layers:readonly ScreenTextLayer[]=[],fieldOverlays=true,scroll?:OriginalScrollFrame,movieDialogue?:DialogueInstruction,materialMarkers:'native'|'subtle'='native',depth:FieldDepthMode='legacy'){
  const entry=s.world.entry(s.entryId),map=resources.loadMap(entry);
  const palette=Uint8Array.from(s.chnaPalette?.current??map.tiles.palette6);
  const screenTextPartial:string[]=[];
  const rgba=(indices:Uint8Array)=>{
    if(!layers.length)return movieRgba(indices,palette);
    if(!resources.chainFont)throw new Error('Original CHAIN.DSK required for screen text');
    // Never alter owned movie/scroll/map-image delta buffers.
    const pixels=indices.slice();
    const q=paintIndexedScreenText(pixels,palette,resources.chainFont,layers,resources.menuSprites,map.lookup);
    screenTextPartial.push(...q.partial);
    return movieRgba(pixels,palette);
  };
  if(scroll)return {rgba:rgba(scroll.indices),screenTextPartial,mode:'scroll' as const,drawn:0,unprepared:0,unknownPixels:scroll.unknownIndices.length};
  if(movie){
    let indices=movie.indices;
    if(movieDialogue?.opcode===0x4f&&movieDialogue.portraitWords.length){
      const p=projectMoviePortrait(movieDialogue);
      // @20BCD saves the original movie framebuffer before drawing
      // the transient dialogue; never feed the portrait into deltas.
      indices=indices.slice();
      blitOriginalSprite(indices,320,200,resources.frame(p.spriteId,p.frameIndex),p.x,p.y,
        {kind:'normal',flipX:p.flipX},map.lookup,palette);
    }
    return {rgba:rgba(indices),screenTextPartial,mode:'movie' as const,drawn:0,unprepared:0};
  }
  const p=s.chnaPresentation;
  if(p?.mapImageArchive!==undefined&&p.mapImageIndex!==undefined)
    return {rgba:rgba(resources.loadMapImages(p.mapImageArchive).frame(p.mapImageIndex)),screenTextPartial,mode:'map-image' as const,drawn:0,unprepared:0};
  const field=composeOriginalFieldFrame(resources,s,fieldOverlays,materialMarkers,depth);
  return {rgba:rgba(field.indexed),screenTextPartial,mode:'map' as const,drawn:field.drawn,unprepared:field.unprepared,overlays:field.overlays,rejectedFrames:field.rejectedFrames,fieldDepth:field.depth,railRestored:field.railRestored,fieldRasterPartial:field.fieldRasterPartial};
}

/** Same indexed field compositor used by the host and the scroll
 * owner. The snapshot is taken at a real shared frame boundary. */
export function composeOriginalFieldFrame(resources:OriginalGameResources,s:MapwWorldState,fieldOverlays=true,materialMarkers:'native'|'subtle'='native',depth:FieldDepthMode='legacy'){
  const entry=s.world.entry(s.entryId),map=resources.loadMap(entry);
  const v={x:(s.chnaCamera?.x??0)*8,y:(s.chnaCamera?.y??0)*8,width:320,height:200};
  const actors:{slot:number;offset:number;type:number;frame:AnimationFrame;cursor?:AnimationCursor;renderFlags?:number}[]=[];let unprepared=0,overlays=0;
  for(const [slot,r] of entry.entities.records.entries()){
    const marker=isOriginalFieldMarker(r);
    if((!r.field00&&!marker)||[3,8,9,10,11,13,14].includes(r.field08)||slot<5&&slot>=(s.chnaParty?.count??0)&&!(slot===4&&s.chnaTemporaryLead))continue;
    const markerCursor=marker&&!s.actors[slot]?.pose?originalFieldMarkerCursor(r,resources.animations):undefined;
    const f=s.actors[slot]?.pose??markerCursor?.frame;
    if(!f){unprepared++;continue;}
    actors.push({slot,type:marker?0:r.field08,offset:entry.entities.prefixValues[slot],frame:f,cursor:s.actors[slot]?.cursor??markerCursor,renderFlags:s.actors[slot]?.renderFlags});
  }
  if(s.leader&&s.chnaLead&&!s.chnaLeadHidden&&!s.chnaTemporaryLead)
    actors.push({slot:-1,type:0,offset:s.leader.offset,frame:s.chnaLead.frame,cursor:s.chnaLead.cursor});
  const ordered=depth==='legacy'?actors.sort((a,b)=>a.offset-b.offset||a.slot-b.slot):orderOriginalFieldActors(actors,map.grid,v);
  const rail=depth==='enhanced'?ghostHallRailMask(entry.mapBlock,map.grid,v):[];
  let railRestored=0;const fieldRasterPartial:string[]=[];
  const palette=Uint8Array.from(s.chnaPalette?.current??map.tiles.palette6);
  const rejectedFrames:({slot:number;spriteId:number;frameIndex:number;numericDiagnostic:boolean;diagnostic:ReturnType<typeof planOriginalDrawDiagnostic>}&NativeFieldDrawRejection)[]=[];
  const reject=(pixels:Uint8Array,slot:number,spriteId:number,frameIndex:number,q:NativeFieldDrawRejection)=>{
    const r=entry.entities.records[slot],numericDiagnostic=q.entry===0x21541&&slot>=5&&!!r;
    if(numericDiagnostic)paintOriginalFieldOffsetDiagnostic(pixels,resources.diagnosticDigits,originalFieldOffsetDiagnosticValues(r.field00,r.field16,slot));
    const diagnostic=planOriginalDrawDiagnostic(resources.drawDiagnostic,q.entry);
    rejectedFrames.push({slot,spriteId,frameIndex,...q,numericDiagnostic,diagnostic});
  };
  let drawn=0;
  const indexed=composeScene(map,v,pixels=>{
    for(const a of ordered){
      const marker=a.slot>=5&&isOriginalFieldMarker(entry.entities.records[a.slot]);
      const p=(marker?originalFieldMarkerAnchor:originalMapByteAnchor)(map.grid,a.offset),f=a.frame;
      const masked=rail.length&&behindGhostHallRail(p.pixelX,p.pixelY,f.footprintWidth)?Uint8Array.from(rail,i=>pixels[i]):undefined;
      const image=resources.fieldSprite(f.spriteId,f.frameIndex);
      if(image.kind==='rejected'){
        reject(pixels,a.slot,f.spriteId,f.frameIndex,image);
       }else if(materialMarkers==='subtle'&&marker&&isOriginalMarkerPlaceholder(entry.entities.records[a.slot],f,image.frame)){
        paintModernFieldMarker(pixels,v.width,v.height,p.pixelX+f.offsetX-v.x,p.pixelY+f.offsetY-v.y,map.tiles.palette6);
        drawn++;
      }else if(a.renderFlags||(depth!=='legacy'&&(f.frameWord&0x1fc00)!==0)){
        const screenX=p.pixelX-v.x,screenY=p.pixelY-v.y;
        const mode=originalSpriteMode({screenX,screenY,footprintWidth:f.footprintWidth,frameWord:f.frameWord,renderFlags:a.renderFlags??0},map.grid,{x:v.x/8,y:v.y/8});
        const q=blitOriginalSprite(pixels,v.width,v.height,image.frame,
          screenX+f.offsetX-(f.frameWord&0x800?128:0),screenY+f.offsetY-(f.frameWord&0x1000?128:0),
          mode,map.lookup,palette,s.chnaTint??resources.initialBattleTint);
        if(q.partial){if(depth==='legacy')throw new Error(q.partial);if(!fieldRasterPartial.includes(q.partial))fieldRasterPartial.push(q.partial);}
        drawn++;
      }else{
        blitIndexedFrame(pixels,v.width,v.height,image.frame,
          p.pixelX+f.offsetX-v.x,p.pixelY+f.offsetY-v.y,
          map.lookup.length>=256?map.lookup.subarray(0,256):undefined,f.flipX);
        drawn++;
      }
      // Original 13670 renders trailing FE records after the base
      // sprite, with independent offsets from the same screen base.
      if(fieldOverlays&&a.cursor)for(const o of resources.animations.fieldOverlays(a.cursor)){
        const overlay=resources.fieldSprite(f.spriteId,o.frameIndex);
        if(overlay.kind==='rejected'){
          reject(pixels,a.slot,f.spriteId,o.frameIndex,overlay);
          continue;
        }
        blitIndexedFrame(pixels,v.width,v.height,overlay.frame,
          p.pixelX+o.offsetX-v.x,p.pixelY+o.offsetY-v.y,
          map.lookup.length>=256?map.lookup.subarray(0,256):undefined,o.flipX);
        overlays++;
      }
      if(masked)for(let i=0;i<rail.length;i++){const j=rail[i];if(pixels[j]!==masked[i])railRestored++;pixels[j]=masked[i];}
      const caption=s.chnaCaptions?.[a.slot],r=entry.entities.records[a.slot];
      if(caption&&(a.slot===-1||r&&![7,12,17].includes(r.field08))){
        if(!resources.chainFont)throw new Error('Original CHAIN.DSK required for actor caption');
        const glyphs=projectActorCaption(caption,p.pixelX+f.offsetX-v.x,p.pixelY+f.offsetY-v.y,
          s.chnaPresentation?.screenTextStyle??resources.initialScreenTextStyle,a.slot===-1?'independent':'map');
        blitActorCaption(pixels,v.width,v.height,resources.chainFont,glyphs);
      }
    }
  });
  return {indexed,drawn,unprepared,overlays,rejectedFrames,depth,railRestored,fieldRasterPartial};
}

/** Draw a committed/staged visual snapshot, not exploration poses
 * substituted for combat. Background map and palette are still the
 * original installation. This is an indexed presentation preview;
 * native tint/remap/blend modes are consumed; exact row interleave remains partial. */
export function renderOriginalBattleFrame(resources:OriginalGameResources,s:MapwWorldState,view:OriginalBattleVisualFrame,layers:readonly ScreenTextLayer[]=[],resultPage?:OriginalResultPage){
  const entry=s.world.entry(s.entryId),map=resources.loadMap(entry);
  const v={x:view.camera.x*8,y:view.camera.y*8,width:320,height:200};
  const palette=Uint8Array.from(view.palette?.current??s.chnaPalette?.current??map.tiles.palette6);
  const rasterModes:Record<string,number>={},partial:string[]=[];
  let mappedPixels=0,hitGlyphs=0,barGlyphs=0,statusGlyphs=0,commandGlyphs=0,stockGlyphs=0,stockNames=0,targetGlyphs=0,rowPhase=view.rowPhase;
  const menu=resources.menuSprites;
  const missing=(reason:string)=>{if(!partial.includes(reason))partial.push(reason);};
  const menuGlyph=(pixels:Uint8Array,g:{frameIndex:number;x:number;y:number;right?:number})=>{
    if(!menu){missing('Original MENU.WSK missing');return false;}
    if(g.frameIndex>=menu.count){missing('Original status glyph outside MENU.WSK directory');return false;}
    blitIndexedFrame(pixels,320,200,menu.frame(g.frameIndex),g.x,g.y,map.lookup.subarray(0,256),false,g.right??320);return true;
  };
  const indexed=composeScene(map,v,pixels=>{
    for(const a of orderBattleVisualActors(view.actors)){
      const origin=originalBattleSpriteOrigin(a),f=a.frame;
      const mode=originalSpriteMode({screenX:a.screenX,screenY:a.screenY,footprintWidth:f.footprintWidth,
        frameWord:f.frameWord,renderFlags:a.renderFlags},map.grid,view.camera);
      const q=blitOriginalSprite(pixels,320,200,resources.frame(f.spriteId,f.frameIndex),origin.x,origin.y,
        mode,map.lookup,palette,view.tint??resources.initialBattleTint,resources.rowDisplacement,rowPhase);
      rowPhase=q.nextRowPhase??rowPhase;
      rasterModes[mode.kind]=(rasterModes[mode.kind]??0)+1;mappedPixels+=q.lookupPixels;
      if(q.partial)missing(q.partial);
      // 12B34: only ordinary actor scan emits status icons.
      const bits=view.statusIcons?.find(p=>p.slot===a.slot)?.bits??0;
      if(bits&&![12,17,20,21].includes(a.type))
        for(const g of originalStatusGlyphs(bits,a.screenX+f.offsetX,a.screenY+f.offsetY))
          if(menuGlyph(pixels,g))statusGlyphs++;
    }
  });
  // 12F27 is a later global presentation pass, after map/actor
  // composition. The pre-increment projection owns the glyph list.
  // The actual 12203 pass visits physical slots in order; its
  // two exclusive display branches cannot draw on the same slot.
  for(const row of [...(view.hitBars??[]).map(bar=>({slot:bar.slot,bar})),...(view.hitNumbers??[]).map(number=>({slot:number.slot,number}))].sort((a,b)=>a.slot-b.slot)){
    if('bar' in row){for(const g of originalHitBarGlyphs(row.bar))if(menuGlyph(indexed,g))barGlyphs++;continue;}
    const n=row.number;
    if(!resources.menuSprites||!resources.hitNumberOffsets){if(!partial.includes('Original MENU.WSK/number table missing'))partial.push('Original MENU.WSK/number table missing');continue;}
    if(n.amount>999){if(!partial.includes('Original hit number above bounded three-digit subset'))partial.push('Original hit number above bounded three-digit subset');continue;}
    for(const glyph of originalHitGlyphs(n,resources.hitNumberOffsets)){
      blitIndexedFrame(indexed,320,200,resources.menuSprites.frame(glyph.frameIndex),glyph.x,glyph.y,map.lookup.subarray(0,256));
      if(glyph.frameIndex!==0x23)hitGlyphs++;
    }
  }
  // 34EC9 draws the command bank after world composition. All
  // sprite indices and offsets come from the user installation.
  for(const g of view.commandMenu??[]){
    if(!menu||g.frameIndex>=menu.count){missing('Original command menu glyph unavailable');continue;}
    const f=menu.frame(g.frameIndex);
    blitIndexedFrame(indexed,320,200,f,g.x,g.y,map.lookup.subarray(0,256),!!g.flipX&&f.format==='MT');
    commandGlyphs++;
  }
  if(view.stockMenu){
    const {view:stock,tables}=view.stockMenu;
    const upper=tables.colors[stock.tab];
    for(let y=44;y<172;y++)for(let x=96;x<224;x++){
      const i=y*320+x;indexed[i]=originalPanelIndex(indexed[i],palette,upper);
    }
    const glyphs=originalStockMenuGlyphs(stock,tables);
    for(const g of glyphs)if(!g.foreground&&menuGlyph(indexed,g))stockGlyphs++;
    for(let i=0;i<stock.rows.length;i++){
      const row=stock.rows[i];if(!row||!row.rawName.length)continue;
      if(!resources.chainFont){missing('Original stock menu CHAIN.DSK missing');break;}
      const name=readDialogue(Uint8Array.from([...row.rawName,36,36]),0);
      const color=row.reason==='mp-insufficient'?[67,70]:!(row.actionFlags&0x80000000)?[23,21]:[49,129];
      // 3178C names at x104 / y68+16i. Native number draw
      // remains in the menu bank; host-only unsupported actions
      // are explained in the accessible list, not fake DOS flags.
      const glyphs=projectActorCaption({dx:0,dy:0,text:name},104,68+i*16,{ink:color[0],shadow:color[1],plain:false});
      blitActorCaption(indexed,320,200,resources.chainFont,glyphs);stockNames++;
    }
    for(const g of glyphs)if(g.foreground&&menuGlyph(indexed,g))stockGlyphs++;
  }
  // 350B4 draws the target corner sprites after the menu pass.
  for(const g of view.targetMarkers??[])if(menuGlyph(indexed,g))targetGlyphs++;
  if(layers.length){
    if(!resources.chainFont)throw new Error('Original battle screen text CHAIN.DSK missing');
    const q=paintIndexedScreenText(indexed,palette,resources.chainFont,layers,menu,map.lookup);
    for(const reason of q.partial)missing(reason);
  }
  let resultPanel:{kind:OriginalResultPage['kind'];borderTiles:number;expectedBorderTiles:number;textGlyphs:number;digitSprites:number;partial:string[]}|undefined;
  if(resultPage&&!layers.length){
    const font=resources.chainFont;
    if(!font||!menu)throw Error('Original result panel resources missing');
    const q=paintIndexedScreenText(indexed,palette,font,resultPage.textLayers,menu,map.lookup);
    let digitSprites=0;
    for(const glyph of resultPage.sprites)if(menuGlyph(indexed,glyph))digitSprites++;
    for(const reason of q.partial)missing(reason);
    resultPanel={kind:resultPage.kind,borderTiles:q.borderTiles,expectedBorderTiles:q.expectedBorderTiles,
      textGlyphs:resultPage.textLayers.reduce((n,l)=>n+l.glyphs.length,0),digitSprites,partial:q.partial};
  }
  const rgba=movieRgba(indexed,palette);
  return {rgba,resultPanel,mode:'battle' as const,drawn:view.actors.length,unprepared:0,rasterModes,mappedPixels,hitGlyphs,barGlyphs,statusGlyphs,commandGlyphs,stockGlyphs,stockNames,targetGlyphs,rowPhaseAfter:rowPhase,partial};
}
