import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);}
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true});
const files=new Map(selected.files.filter(f=>!f.name.endsWith('.SAV')).map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files),initial=res.initialRegisters();

import {alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {renderOriginalGameFrame,renderOriginalBattleFrame,composeOriginalFieldFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {createHash} from 'node:crypto';
import {isOriginalFieldMarker,originalFieldMarkerAnchor,originalFieldMarkerCursor} from '../.lsk-check/src/core/scene/OriginalFieldMarker.js';
// Reconstruct the previous marker-omitting projection on a read-only
// test fork. Never edit the actual campaign or exported checkpoint.
function legacyField(w){
 const world=w.world.fork(),e=world.entry(w.entryId),sec=world.editHeader(e.headerOffset);
 const markers=[];
 for(const [slot,r] of sec.records.entries())if(isOriginalFieldMarker(r)){
   const g=res.loadMap(e).grid,f=originalFieldMarkerCursor(r,res.animations).frame,p=originalFieldMarkerAnchor(g,sec.prefixValues[slot]),img=res.frame(f.spriteId,f.frameIndex);
   markers.push({slot,ref:r.field14,gf:r.field16,x:p.pixelX+f.offsetX-(w.chnaCamera?.x??0)*8,y:p.pixelY+f.offsetY-(w.chnaCamera?.y??0)*8,width:img.width,height:img.height});r.field08=3;
 }
 return {w:{...w,world},markers};
}
const markerFieldEvidence=[],guideMarkerEvidence=[];
const expectedMarkerFields={
 'exit to John road':['fdf1fe7d35305df2bb296f15e911db922d3f8ef9882980612c74697c21161a36',355,[40,152,288,172]],
 'street sign':['03564e5a792d7c297a0f2753d449bc8d37607d5dd8ba3fb2d47c8f406248c3fb',546,[56,64,319,84]],
 'rice task':['350c1c0d66232d95462ca98dbb8dfad8712a57c6126ec200e1f717d5e98a895f',0,null],
 'laboratory return':['b09f82dd2c40a903cc3231d0e185be20020b6403662fa50bb1343e57b93053d1',117,[0,152,8,164]],
 'recruitment':['72de6440faa9800acffce5be26004c2bcc819a469856ab741085d769b1a5e7ff',0,null],
 'idle-only postbattle':['48f828d39b2e876fdb42ff5f71f4e6707aac3db742efdedb4ab3ae4af66ca798',146,[112,96,232,164]]
};
function markerDelta(current,legacy,markers){
 let pixels=0,outside=0,minX=320,minY=200,maxX=-1,maxY=-1;
 for(let i=0;i<64000;i++)if(current.slice(4*i,4*i+4).some((v,k)=>v!==legacy[4*i+k])){
   const x=i%320,y=Math.floor(i/320);pixels++;minX=Math.min(x,minX);minY=Math.min(y,minY);maxX=Math.max(x,maxX);maxY=Math.max(y,maxY);
   if(!markers.some(m=>x>=m.x&&x<m.x+m.width&&y>=m.y&&y<m.y+m.height))outside++;
 }
 assert.equal(outside,0,'Pixels outside native marker rectangles');
 return {pixels,outside,bounds:pixels?[minX,minY,maxX,maxY]:null};
}
function verifyFieldMarkerDifference(label,w,expected,overlays=true){
 const lw=legacyField(w);
 const current=renderOriginalGameFrame(res,w,undefined,[],overlays).rgba;
 const legacy=renderOriginalGameFrame(res,lw.w,undefined,[],overlays).rgba;
 const historical=hash(legacy),actual=hash(current);
 assert.equal(historical,expected,label+' historical marker-omitting reference');
 const d=markerDelta(current,legacy,lw.markers);
 assert.deepEqual([actual,d.pixels,d.bounds],expectedMarkerFields[label],label+' exact marker delta');
 const witness={label,scene:w.entryId,actual,historical,...d,markers:lw.markers};
 markerFieldEvidence.push(witness);console.log('field-marker-difference',JSON.stringify(witness));
 return witness;
}
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
// Batch200: compare the real natural 6C frame against a separate
// indexed renderer. Preserve nonvisual historical assertions.
function verifyNativePanelFrame(game,layer,legacy=false){
 const w=legacy?legacyField(game.displayWorld).w:game.displayWorld,map=res.loadMap(w.world.entry(w.entryId)),p=w.chnaPresentation;
 const src=game.scrollFrame?.indices??game.movieFrame?.indices??
   (p?.mapImageArchive!==undefined&&p.mapImageIndex!==undefined?res.loadMapImages(p.mapImageArchive).frame(p.mapImageIndex):composeOriginalFieldFrame(res,w).indexed);
 const dst=src.slice(),palette=Uint8Array.from(w.chnaPalette?.current??map.tiles.palette6);
 const {x,y,width,height}=layer.panel;
 for(let yy=y;yy<y+height;yy++)for(let xx=x;xx<x+width;xx++){
   const at=yy*320+xx,k=dst[at]*3;
   dst[at]=127-Math.floor((palette[k]+2*palette[k+1]+palette[k+2])/32);
 }
 const tile=(id,xx,yy)=>{
   const f=res.menuSprites.frame(id);
   for(let row=0;row<f.height;row++)for(let col=0;col<f.width;col++){
     const at=(yy+row)*320+xx+col,k=row*f.width+col;
     if(f.kinds[k]===1)dst[at]=f.indices[k];else if(f.kinds[k]===2)dst[at]=map.lookup[dst[at]];
   }
 };
 const cols=width>>>3,rows=height>>>3;
 if(width>=24&&height>=24){
   tile(296,x,y);for(let i=1;i<cols-1;i++)tile(297,x+8*i,y);tile(298,x+8*(cols-1),y);
   for(let i=1;i<rows-1;i++)tile(300,x+8*(cols-1),y+8*i);
   tile(303,x+8*(cols-1),y+8*(rows-1));
   for(let i=1;i<rows-1;i++)tile(299,x,y+8*i);
   tile(301,x,y+8*(rows-1));for(let i=1;i<cols-1;i++)tile(302,x+8*i,y+8*(rows-1));
 }
 const raw=files.get('CHAIN.DSK'),v=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),count=v.getUint16(0,true);
 for(const g of layer.glyphs){
   assert(!g.outline);
   let index=0;for(let i=0;i<count;i++)if(v.getUint16(2+i*2,false)===g.code){index=i;break;}
   for(let row=0;row<Math.min(15,199-g.y);row++){
     const word=v.getUint16(2+count*2+30*index+row*2,false);
     for(let col=0;col<Math.min(16,319-g.x);col++)if(word&(0x8000>>>col)){
       const at=(g.y+row)*320+g.x+col;dst[at]=g.ink;
       if(!g.plain){dst[at+1]=g.shadow;dst[at+320]=g.shadow;dst[at+321]=g.shadow;}
     }
   }
 }
 const expected=new Uint8ClampedArray(256000);
 for(let i=0;i<64000;i++){
   const k=dst[i]*3;for(let c=0;c<3;c++)expected[4*i+c]=Math.round(palette[k+c]*255/63);
   expected[4*i+3]=255;
 }
 const actual=renderOriginalGameFrame(res,w,game.movieFrame,[layer],true,game.scrollFrame);
 assert.deepEqual(actual.screenTextPartial,[]);assert.deepEqual(actual.rgba,expected);
 return hash(expected);
}
// Both images pass the independent panel rasterizer. Preserve the
// original hash as well as the corrected frame and exact pixel delta.
function verifyGuideMarkerDifference(game,layer){
 const w=game.displayWorld,lw=legacyField(w);
 assert.equal(w.entryId,502);
 const current=renderOriginalGameFrame(res,w,undefined,[layer],true).rgba;
 const old=renderOriginalGameFrame(res,lw.w,undefined,[layer],true).rgba;
 const currentHash=verifyNativePanelFrame(game,layer),legacyHash=verifyNativePanelFrame(game,layer,true);
 assert.equal(hash(current),currentHash);assert.equal(hash(old),legacyHash);
 const witness={scene:w.entryId,glyphs:layer.glyphs.length,current:currentHash,legacy:legacyHash,...markerDelta(current,old,lw.markers),markers:lw.markers};
 assert.deepEqual(witness,{scene:502,glyphs:85,
   current:'db2f3f8cad6975266f146bd62e850b1864f966b2baa8fe48f5f6ebcf9fdd1995',
   legacy:'51edbb1c88ddc36054614a9e885a5c1443a624292fb4e11381979cbfc1f87b4f',
   pixels:279,outside:0,bounds:[104,64,208,92],
   markers:[{slot:19,ref:33629,gf:1256,x:104,y:80,width:17,height:13},
     {slot:20,ref:33620,gf:1256,x:192,y:64,width:17,height:13},
     {slot:21,ref:33628,gf:1256,x:112,y:40,width:17,height:13},
     {slot:22,ref:33627,gf:1256,x:360,y:72,width:17,height:13}]});
 guideMarkerEvidence.push(witness);console.log('guide-marker-difference',JSON.stringify(witness));
 return witness;
}
// A bounded reference for the observed, unobscured, single-caption
// witnesses. Do not replace a legacy oracle with a newly observed hash.
// Reconstruct its historical diagonal-only shadow on the SAME state.
function verifyNaturalSignFrame(w,slot,fieldOverlays=true){
 const e=w.world.entry(w.entryId),m=res.loadMap(e),pose=w.actors[slot].pose,c=w.chnaCaptions[slot];
 assert.deepEqual(Object.keys(w.chnaCaptions),[String(slot)]);
 const offset=e.entities.prefixValues[slot]-m.grid.dataOffset,stride=m.grid.width*4;
 let x=(offset%stride)*2+pose.offsetX-w.chnaCamera.x*8+c.dx,
   y=Math.floor(offset/stride)*8+pose.offsetY-w.chnaCamera.y*8+c.dy;
 const left=x,style={...(w.chnaPresentation?.screenTextStyle??res.initialScreenTextStyle)};
 const raw=files.get('CHAIN.DSK'),v=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),count=v.getUint16(0,true);
 const a=composeOriginalFieldFrame(res,{...w,chnaCaptions:undefined},fieldOverlays).indexed;
 const legacy=a.slice();
 const put=(target,xx,yy,color)=>{if(xx>=0&&xx<320&&yy>=0&&yy<200)target[yy*320+xx]=color;};
 for(const t of c.text.tokens){
   if(t.kind==='newline'){x=left;y+=16;continue;}
   if(t.kind==='format'){if(t.raw[0]===67)style.ink=t.raw[1];else if(t.raw[0]===77)style.shadow=t.raw[1];else throw Error('Unexpected sign format');continue;}
   if(t.value===' '&&!t.raw){x+=8;continue;}
   assert.equal(t.kind,'text');assert(t.raw?.length===2);assert(!style.outline);
   const code=t.raw[0]*256+t.raw[1];let index=0;
   for(let i=0;i<count;i++)if(v.getUint16(2+i*2,false)===code){index=i;break;}
   const bits=[];
   for(let row=0;row<15;row++){
     const word=v.getUint16(2+count*2+30*index+2*row,false);
     for(let col=0;col<16;col++)if(word&(0x8000>>>col))bits.push([x+col,y+row]);
   }
   for(const [xx,yy] of bits){
     put(a,xx,yy,style.ink);
     if(!style.plain){put(a,xx+1,yy,style.shadow);put(a,xx,yy+1,style.shadow);put(a,xx+1,yy+1,style.shadow);}
   }
   if(!style.plain)for(const [xx,yy] of bits)put(legacy,xx+1,yy+1,style.shadow);
   for(const [xx,yy] of bits)put(legacy,xx,yy,style.ink);
   x+=16;
 }
 assert.deepEqual(composeOriginalFieldFrame(res,w,fieldOverlays).indexed,a,'Natural sign raster reference');
 const palette=Uint8Array.from(w.chnaPalette?.current??m.tiles.palette6);
 const rgba=indices=>{
   const result=new Uint8ClampedArray(256000);
   for(let i=0;i<64000;i++){
     const k=indices[i]*3;for(let j=0;j<3;j++)result[4*i+j]=Math.round(palette[k+j]*255/63);
     result[4*i+3]=255;
   }return result;
 };
 const nativeRgba=rgba(a),legacyRgba=rgba(legacy);
 assert.deepEqual(renderOriginalGameFrame(res,w,undefined,[],fieldOverlays).rgba,nativeRgba);
 let changedPixels=0,minX=320,minY=200,maxX=-1,maxY=-1;
 for(let k=0;k<64000;k++){
   if([0,1,2].some(j=>nativeRgba[k*4+j]!==legacyRgba[k*4+j])){
     changedPixels++;const xx=k%320,yy=Math.floor(k/320);
     minX=Math.min(minX,xx);minY=Math.min(minY,yy);maxX=Math.max(maxX,xx);maxY=Math.max(maxY,yy);
   }
 }
 return {slot,nativeHash:hash(nativeRgba),legacyHash:hash(legacyRgba),changedPixels,
   bounds:changedPixels?[minX,minY,maxX,maxY]:null};
}
const visual134=process.argv.includes('--visual-134'),resumable=process.argv.includes('--resumable'),visualEvidence={opening:[],field:[],battle:[]},streamEvidence=[];
function overlayEvidence(list){
 if(!visual134)return;
 const w=b.displayWorld;
 if(b.movieFrame||w.chnaPresentation?.mapImageArchive!==undefined&&w.chnaPresentation?.mapImageIndex!==undefined)return;
 const v=renderOriginalGameFrame(res,w,b.movieFrame,b.screenText);
 if(v.overlays){
   const old=renderOriginalGameFrame(res,w,b.movieFrame,b.screenText,false);
   list.push({scene:w.entryId,reference:b.completedScripts.at(-1)?.reference,overlays:v.overlays,changed:hash(v.rgba)!==hash(old.rgba),
     current:hash(v.rgba),historical:hash(old.rgba)});
 }
}
assert.equal(initial.script.money,500);assert.equal(initial.party.count,0);
assert.deepEqual(initial.script.flags,[]);assert.deepEqual(initial.script.inventory,[]);
assert.equal(initial.randomCursor,0);assert.equal(initial.clock.hour,5);
let b=res.boot(resumable);const frames=[],movieRanges=[];let advances=0;
const checkpoint145=process.argv.includes('--checkpoint-145'),checkpointEvidence=[];
function roundtrip145(label,replace=true){
 if(!checkpoint145)return;
 assert(b.checkpointAvailable,'Natural checkpoint requires complete field frame: '+label);
 const before=b.committedWorld,text=b.exportCheckpoint(),digest=hash(renderOriginalGameFrame(res,b.displayWorld).rgba);
 const loaded=res.restoreCheckpoint(text,resumable);
 assert.equal(loaded.exportCheckpoint(),text);
 assert.equal(loaded.mode,'boot');assert.equal(loaded.phase,'field');
 assert.equal(hash(renderOriginalGameFrame(res,loaded.displayWorld).rgba),digest);
 const audio=loaded.drainAudio();assert(audio.length<=1&&audio.every(a=>a.kind==='configure'));
 checkpointEvidence.push({label,scene:before.entryId,frames:b.frameCount,completed:b.completedScripts.length,bytes:text.length,
   rng:before.randomCursor,party:before.chnaParty.count,edits:before.world.changedHeaders.length,
   activePaths:Object.values(before.pathPool??{}).filter(x=>x.busy).length,digest,identical:true,replaced:replace});
 if(replace){b.drainAudio();b=loaded;}
}
for(;b.phase==='boot'&&advances<1000;advances++){
 const e=b.event;assert(e&&['movie','map-image','wait','dialogue','choice'].includes(e.kind));
 if(e.kind==='movie'){
   if(e.nextFrame===e.start)movieRanges.push({archive:e.archive,start:e.start,count:e.count});
   const i=e.nextFrame;b.advance();const f=b.movieFrame;
   assert.equal(f?.index,i);
   frames.push({index:i,digest:hash(f.indices)});
   if(i===0||i===94){const render=renderOriginalGameFrame(res,b.displayWorld,f);assert.equal(render.rgba.length,256000);}
 }else if(e.kind==='map-image'){
   assert.deepEqual(e,{kind:'map-image',archive:704,start:0,count:1,nextFrame:0,remaining:1});
   b.advance();
   assert.equal(b.displayWorld.chnaPresentation.mapImageNext,1);
   assert.equal(b.displayWorld.chnaPresentation.mapImageIndex,0);
   const image=renderOriginalGameFrame(res,b.displayWorld,b.movieFrame);
   assert.equal(image.mode,'map-image');assert.equal(image.rgba.length,256000);
   assert(image.rgba.every((v,i)=>i%4===3?v===255:v<=Math.round(2*255/63))); // draw then first fade step before next wait
 }else b.advance(e.kind==='choice'?0:undefined);
}
assert.equal(b.phase,'menu',b.reason);
assert.deepEqual(b.titleMenu,{labels:['冒險展開','繼續旅程'],position:{x:145,y:120}});
assert.equal(b.displayWorld.chnaPalette.renderControl&3,3);
assert.equal(b.displayWorld.chnaPresentation.mapImageReleased,true);
assert.equal(b.displayScript.variables[0],32);
assert.deepEqual(b.displayWorld.chnaPalette.current,Array.from(res.loadMapImages(704).palette6));
const titleFrame=renderOriginalGameFrame(res,b.displayWorld,b.movieFrame);
assert.equal(titleFrame.mode,'map-image');
assert.equal(hash(titleFrame.rgba),'164b5c241d6e2358ff9ee04c072636f1994eb91e54ef525bbf93d1b85ec63362');
const title={archive:704,index:0,digest:hash(titleFrame.rgba),menu:b.titleMenu};
const banks=[696,700,704,708].map(id=>{
 const a=res.loadMapImages(id);return {id,count:a.count,first:hash(a.frame(0)),last:hash(a.frame(a.count-1))};
});
assert.deepEqual(banks.map(x=>x.count),[127,91,1,51]);
assert.throws(()=>res.loadMapImages(704).frame(1));
assert.throws(()=>b.selectTitle(1));assert.equal(b.phase,'menu');
assert.deepEqual(b.completedScripts.map(q=>q.reference),[4,2]);
assert.deepEqual(movieRanges,[{archive:56,start:0,count:1},{archive:56,start:1,count:94}]);
assert.deepEqual(frames.map(f=>f.index),Array.from({length:95},(_,i)=>i));
const boot={phase:b.phase,reason:b.reason,completed:b.completedScripts,movieRanges,frames,advances,title,banks,trace:b.trace,events:b.events,
 world:{scene:b.committedWorld.entryId,leader:b.committedWorld.leader,camera:b.committedWorld.chnaCamera},script:b.committedScript};
b.selectTitle(0);assert.throws(()=>b.selectTitle(0));
assert.deepEqual(b.completedScripts.map(q=>q.reference),[4,2,1]);
const newMovies={},newImages={},newRanges=[],movieDigests=[],dialogues=[],kinds={};
let newSteps=0,clockAtMovie,panel,confirmation;
while(b.phase==='boot'&&newSteps<5000){
 const e=b.event;assert(e);kinds[e.kind]=(kinds[e.kind]??0)+1;newSteps++;
 if(e.kind==='movie'){
   if(!clockAtMovie)clockAtMovie={...b.displayWorld.globals.worldTime};
   if(e.nextFrame===e.start)newRanges.push([e.archive,e.start,e.count]);
   newMovies[e.archive]=(newMovies[e.archive]??0)+1;
   b.advance();
   if(b.movieFrame?.index===e.nextFrame)movieDigests.push([e.archive,e.nextFrame,hash(b.movieFrame.indices)]);
   continue;
 }
 if(visual134)overlayEvidence(visualEvidence.opening);
 if(e.kind==='map-image')newImages[e.archive]=(newImages[e.archive]??0)+1;
 if(e.kind==='dialogue'){
   dialogues.push({opcode:e.instruction.opcode,offset:e.instruction.offset});
   if(e.instruction.opcode===0x4f)assert(b.movieFrame);
 }
 if(b.screenText.length){
   assert.equal(b.screenText.length,1);const layer=b.screenText[0];
   assert.equal(layer.opcode,0x6c);assert.deepEqual(layer.panel,{x:16,y:10,width:288,height:176});
   assert.equal(layer.glyphs.length,117);
   assert(layer.glyphs.every(g=>res.chainFont.glyph(g.code,false)));
   const digest=verifyNativePanelFrame(b,layer);
   assert.equal(b.committedWorld.entryId,5); // not yet committed
   if(!panel){assert.deepEqual(e,{kind:'wait',ticks:600});panel={rectangle:layer.panel,glyphs:layer.glyphs.length,digest};}
   else{assert.deepEqual(e,{kind:'wait',ticks:55555,inputInterruptible:true});assert.equal(digest,panel.digest);confirmation=e.ticks;}
 }
 b.advance(e.kind==='choice'?0:undefined);
}
assert.equal(b.phase,'field',b.reason);assert(panel&&confirmation===55555);assert.equal(b.screenText.length,0);
assert.deepEqual(clockAtMovie,{hour:10,minute:31});
assert.deepEqual(b.completedScripts.map(q=>q.reference),[4,2,1,500]);
assert.deepEqual(Object.keys(newMovies).sort(),['15','5','6','7']);
assert(newRanges.some(([id,start,count])=>id===7&&start===398&&count===1));
assert.equal(newMovies[15],1125);
assert(dialogues.some(d=>d.opcode===0x4f));
assert.equal(b.event,undefined);
assert.equal(res.chapters.get(5).word(0x2b23),0x6c);
assert.equal(newSteps,3159);assert.deepEqual(newMovies,{5:359,6:446,7:450,15:1125});
assert.deepEqual(newImages,{864:2,868:1});
assert.equal(dialogues.length,59);assert.equal(dialogues.filter(d=>d.opcode===0x4f).length,48);
assert.equal(movieDigests.length,2380);
assert.equal(b.displayWorld.entryId,8);assert.equal(b.committedWorld.entryId,8);
assert.deepEqual(b.committedWorld.globals.worldTime,{hour:10,minute:31});
assert.equal(b.committedWorld.chnaControls.control,52);
const newGame={phase:b.phase,reason:b.reason,steps:newSteps,kinds,newMovies,newImages,dialogues:dialogues.length,
 movieDialogues:dialogues.filter(d=>d.opcode===0x4f).length,newRanges,clockAtMovie,scene:b.displayWorld.entryId,
 committedScene:b.committedWorld.entryId,committedClock:b.committedWorld.globals.worldTime,
 completed:b.completedScripts,finalClock:b.displayWorld.globals.worldTime,movieDigests,panel,confirmation};
roundtrip145('opening complete');
// Native pointer input directly after the original ref500 commit.
const interactionTests=[];
const beforeMiss=b.committedWorld.leader.offset,frameBeforeMiss=b.frameCount;
assert.equal(b.pointerTarget(20,100),undefined);b.interact(20,100);
assert.equal(b.phase,'field');assert.equal(b.frameCount,frameBeforeMiss);
assert.equal(b.committedWorld.leader.offset,beforeMiss);
assert.equal(b.completedScripts.length,4);
b.tick(); // first ordinary update, prepares/advances the live actor poses
for(let i=0;i<1;i++)overlayEvidence(visualEvidence.field);
for(const [x,y,slot,id,reference,lineCount] of [[200,80,35,69,618,1],[270,90,37,89,617,2],[310,60,32,168,614,2]]){
 const old=b.committedWorld,oldFrame=b.frameCount,oldScript=b.committedScript;
 const target=b.pointerTarget(x,y);assert.deepEqual(target,{slot,id,type:0,reference});
 const direction=old.world.entry(8).entities.records[slot].field10;
 b.interact(x,y);assert.equal(b.phase,'script',b.reason);
 assert.deepEqual(b.committedWorld.pendingScript,{scene:8,slot,reference,cause:'interaction'});
 assert.equal(b.committedWorld.leader.offset,old.leader.offset);
 assert.throws(()=>b.interact(x,y));
 assert.throws(()=>b.tick(6));
 const dialogueOffsets=[];
 for(let n=0;n<100&&b.phase==='script';n++){
   const e=b.event;assert(e);
   if(e.kind==='dialogue')dialogueOffsets.push(e.instruction.offset);
   else assert.equal(e.kind,'wait');
   b.advance();
 }
 assert.equal(b.phase,'field',b.reason);assert.equal(dialogueOffsets.length,lineCount);
 assert.deepEqual(b.completedScripts.at(-1),{scene:8,reference,cause:'interaction'});
 assert.equal(b.committedWorld.world.entry(8).entities.records[slot].field10,direction);
 assert.equal(b.committedWorld.leader.offset,old.leader.offset);
 assert.equal(b.committedWorld.interactionFacing,undefined);
 assert.deepEqual(b.committedScript,oldScript);
 assert.equal(b.frameCount,oldFrame);
 assert(b.events.some(e=>e.kind==='pointer-contact'&&e.slot===slot));
 assert.equal(b.pointerTarget(x,y),undefined); // pending remainder of the field sweep
 b.tick(6);assert.equal(b.phase,'field',b.reason);assert.equal(b.frameCount,oldFrame+1);
 assert.equal(b.committedWorld.leader.offset,old.leader.offset); // input not repeated
 assert.equal(b.events.filter(e=>e.kind==='clock'&&e.source==='main-frame').length,1);
 interactionTests.push({x,y,slot,id,reference,dialogueOffsets,restoredDirection:direction,frame:b.frameCount});
}
const mouseBefore=b.committedWorld.leader.offset,mouseFrames=b.frameCount;
b.mouseMove(184,126);assert.equal(b.phase,'field',b.reason);
assert.equal(b.committedWorld.leader.offset,mouseBefore+4);assert.equal(b.frameCount,mouseFrames+1);
b.tick(4);assert.equal(b.phase,'field',b.reason);assert.equal(b.committedWorld.leader.offset,mouseBefore);
let fieldBase=b.frameCount;
console.log('natural NPC',JSON.stringify({interactionTests,mouseBefore,mouseAfter:mouseBefore+4,fieldBase}));
// Native keyboard contact: actual actor has moved since its mouse conversation.
for(const d of [6,6,6,6,0]){b.tick(d);assert.equal(b.phase,'field',b.reason);}
const missed=b.frameCount; b.talk();assert.equal(b.phase,'field');assert.equal(b.frameCount,missed);
b.tick();for(const d of [0,0]){b.tick(d);assert.equal(b.phase,'field',b.reason);}
const beforeTalk=b.committedWorld,frameBeforeTalk=b.frameCount;
b.talk();assert.equal(b.phase,'script',b.reason);
assert.deepEqual(b.committedWorld.pendingScript,{scene:8,slot:35,reference:618,cause:'interaction'});
assert.equal(b.event.kind,'dialogue');assert.throws(()=>b.talk());
b.advance();assert.equal(b.phase,'field',b.reason);
assert.equal(b.committedWorld.leader.offset,beforeTalk.leader.offset);
assert.equal(b.frameCount,frameBeforeTalk);
const keyboard=b.events.find(e=>e.kind==='field-contact');
assert.deepEqual(keyboard,{kind:'field-contact',scene:8,slot:35,reference:618,cell:32764,flags:33554432,step:4,side:undefined,input:'keyboard'});
b.tick();assert.equal(b.phase,'field',b.reason);assert.equal(b.frameCount,frameBeforeTalk+1);
for(const d of [2,2,2,4,4,4,4]){b.tick(d);assert.equal(b.phase,'field',b.reason);}
assert.equal(b.committedWorld.leader.offset,42880);fieldBase=b.frameCount;
console.log('natural keyboard:',JSON.stringify(keyboard));
const firstField={scene:b.committedWorld.entryId,spawn:b.committedWorld.leader.offset,control:b.committedWorld.chnaControls.control,
 renderDigest:hash(renderOriginalGameFrame(res,b.displayWorld).rgba),frames:[]};
assert.equal(firstField.spawn,42880);
const dirs=[undefined,6,6,4,4,0,0,2,2,undefined,6,6,4,4,0,0],
 expected=[42880,42884,42888,42884,42880,41432,39984,41432,42880,42880,42884,42888,42884,42880,41432,39984];
for(const [i,d] of dirs.entries()){
 b.tick(d);assert.equal(b.phase,'field',b.reason);assert.equal(b.frameCount,fieldBase+i+1);
 assert.equal(b.committedWorld.leader.offset,expected[i]);
 assert.equal(b.events.filter(e=>e.kind==='clock'&&e.source==='main-frame').length,1);
 assert(b.committedWorld.chnaControls.control&0x10);
 firstField.frames.push({direction:d,offset:b.committedWorld.leader.offset,frame:b.frameCount,
   clock:b.committedWorld.globals.worldTime,renderDigest:hash(renderOriginalGameFrame(res,b.displayWorld).rgba)});
}
assert.equal(b.completedScripts.length,8);
console.log('natural field:',JSON.stringify({scene:firstField.scene,spawn:firstField.spawn,frames:firstField.frames.length,final:firstField.frames.at(-1).offset,panel}));
console.log('natural new game:',JSON.stringify({...newGame,newRanges:newRanges.length,movieDigests:movieDigests.length}));
import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {markInitialOccupancy} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {scanOriginalFieldContact,originalContactSlot} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
const guideStart=b.frameCount,guideProgress=[];
let guideSelected=false,guideEventCount=0,guidePanel;const guideKinds={};
for(let i=0;i<420&&b.phase==='field';i++){
 const w=b.committedWorld,e=w.world.entry(w.entryId),grid=res.loadMap(e).grid;
 assert.equal(w.entryId,8);
 const p=offsetToTile(grid,w.leader.offset),guide=offsetToTile(grid,e.entities.prefixValues[6]),ref=e.entities.records[6].field14;
 if(i%40===0||ref===504)guideProgress.push({i,p,guide,ref});
 if(ref===504&&Math.abs(p.x-guide.x)<=5&&Math.abs(p.y-guide.y)<=4){
  const g=markInitialOccupancy(grid,e),hit=scanOriginalFieldContact(g,w.leader,w.chnaLead.direction,!!(w.chnaControls.control&8));
  const slot=hit?originalContactSlot(g,e.entities,hit.cell,j=>w.actors[j].contactWord??e.entities.records[j].field18):undefined;
  if(slot===6){b.talk();guideSelected=true;break;}
  const c=w.chnaCamera,f=w.actors[6].pose,size=res.frame(f.spriteId,f.frameIndex),
    x=Math.max(0,Math.min(319,(guide.x-c.x)*8+f.offsetX+Math.floor(size.width/2))),
    y=Math.max(0,Math.min(199,(guide.y-c.y)*8+f.offsetY+Math.floor(size.height/2)));
  if(b.pointerTarget(x,y)?.slot===6){b.interact(x,y);guideSelected=true;break;}
 }
 const d=p.y<29?2:p.y>29?0:p.x>guide.x+2?4:p.x<guide.x-2?6:undefined;
 b.tick(d);
}
const guideRequest=b.committedWorld.pendingScript;
console.log('guide arrival:',JSON.stringify({guideSelected,guideRequest,phase:b.phase,reason:b.reason,frames:b.frameCount-guideStart,progress:guideProgress}));
if(guideSelected){
 assert.deepEqual(guideRequest,{scene:8,slot:6,reference:504,cause:'interaction'});
 while(b.phase==='script'&&guideEventCount<1500){
   const ev=b.event;if(ev.kind==='battle'||ev.kind==='choice')break;
   guideEventCount++;guideKinds[ev.kind]=(guideKinds[ev.kind]??0)+1;
   if(b.screenText.length){
     assert.equal(b.screenText.length,1);const layer=b.screenText[0];
     assert.equal(layer.opcode,0x6c);assert.deepEqual(layer.panel,{x:16,y:16,width:288,height:128});
     assert(layer.glyphs.every(g=>res.chainFont.glyph(g.code,false)));
     const digest=verifyNativePanelFrame(b,layer);
     assert.equal(verifyGuideMarkerDifference(b,layer).current,digest);
     assert.equal(b.committedWorld.entryId,8);
     if(!guidePanel){assert.deepEqual(ev,{kind:'wait',ticks:600});guidePanel={rectangle:layer.panel,glyphs:layer.glyphs.length,digest};}
     else{assert.deepEqual(ev,{kind:'wait',ticks:55555,inputInterruptible:true});assert.equal(digest,guidePanel.digest);}
   }
   b.advance();
 }
}
const guideResult={selected:guideSelected,request:guideRequest,phase:b.phase,reason:b.reason,events:guideEventCount,
 frames:b.frameCount-guideStart,progress:guideProgress,scene:b.displayWorld.entryId,committedScene:b.committedWorld.entryId,
 completed:b.completedScripts,trace:b.trace.slice(-3),eventKind:b.event?.kind,kinds:guideKinds,panel:guidePanel};
assert.equal(guideSelected,true);assert.equal(guideResult.frames,301);
assert.equal(guideEventCount,1131);assert.equal(guideResult.phase,'field',b.reason);
assert.equal(guideResult.scene,502);assert.equal(guideResult.committedScene,502);
assert.equal(guideResult.completed.length,9);assert.deepEqual(b.completedScripts.at(-1),{scene:8,reference:504,cause:'interaction'});
assert.deepEqual(guideKinds,{wait:260,dialogue:121,movie:750});
assert.deepEqual(guidePanel,{rectangle:{x:16,y:16,width:288,height:128},glyphs:85,digest:'db2f3f8cad6975266f146bd62e850b1864f966b2baa8fe48f5f6ebcf9fdd1995'});
assert.equal(b.screenText.length,0);assert.equal(b.event,undefined);
const recruited=b.committedWorld,entry=recruited.world.entry(502),party=recruited.chnaParty;
assert.equal(recruited.chnaTemporaryLead,undefined);assert.equal(recruited.pendingScript,undefined);
assert.equal(recruited.leader.offset,18616);assert.equal(recruited.chnaLead.animation,23);
assert.equal(recruited.chnaControls.control,52);
assert.equal(party.count,1);assert.equal(party.slots[0].id,395);
assert.deepEqual([party.slots[0].hp,party.slots[0].mp,party.slots[0].level],[99,99,1]);
assert.deepEqual(party.followers,[{id:395,animation:33344,behavior:445,conversation:0,contactWord:0,delayWord:260}]);
assert.equal(entry.entities.records[0].field00,395);assert.equal(entry.entities.records[0].field08,17);
assert.equal(entry.entities.records[0].field06,0);assert.equal(entry.entities.records[11].field08,3);
assert(b.committedScript.flags.includes(40)&&b.committedScript.flags.includes(144));
const firstRecruit={scene:502,offset:recruited.leader.offset,clock:recruited.globals.worldTime,party:party.slots[0],
 follower:party.followers[0],record:entry.entities.records[0],renderDigest:hash(renderOriginalGameFrame(res,b.displayWorld).rgba),frames:[]};
const postBase=b.frameCount,postDirs=[undefined,6,6,4,4,0,0,2,2,undefined,undefined,undefined],
 postLeads=[18616,18620,18624,18620,18616,18392,18168,18392,18616,18616,18616,18616],
 postFollower=[18432,18432,18432,18432,18432,18432,18652,18652,18652,18652,18652,18648];
for(const [i,d] of postDirs.entries()){
 b.tick(d);assert.equal(b.phase,'field',b.reason);
 const w=b.committedWorld;assert.equal(w.entryId,502);assert.equal(b.frameCount,postBase+i+1);
 assert.equal(w.leader.offset,postLeads[i]);assert.equal(w.world.entry(502).entities.prefixValues[0],postFollower[i]);
 assert.equal(w.chnaParty.count,1);assert.equal(w.chnaParty.slots[0].id,395);
 assert.equal(b.events.filter(e=>e.kind==='clock'&&e.source==='main-frame').length,1);
 firstRecruit.frames.push({direction:d,lead:w.leader.offset,follower:postFollower[i],frame:b.frameCount,
   clock:w.globals.worldTime,renderDigest:hash(renderOriginalGameFrame(res,b.displayWorld).rgba)});
}
assert.equal(b.completedScripts.length,9);
console.log('guide result:',JSON.stringify(guideResult));
console.log('recruited follower:',JSON.stringify(firstRecruit));
// Follow actual marked hall regions using public field input only.
const hallSteps=[],hallImages=[],hallLoads=[];
const hallBase=b.frameCount,scriptBase=b.completedScripts.length;
const hallAudio=structuredClone(b.committedScript.audio),sourceHeader=b.committedWorld.world.entry(502).headerOffset;
assert(!b.committedScript.flags.includes(142)&&!b.committedScript.flags.includes(145));
function move(d){
 const from=b.committedWorld.leader.offset,count=b.completedScripts.length;
 const source=b.committedWorld.entryId;
 b.tick(d);
 const requests=[];let events=0;
 while(b.phase==='script'&&events<1200){
  const ev=b.event,req=b.committedWorld.pendingScript;
  if(req&&!requests.includes(req.reference))requests.push(req.reference);
  if(ev.kind==='battle'||ev.kind==='choice')break;
  if(ev.kind==='map-image'){
    assert.equal(ev.archive,712);assert.equal(ev.nextFrame,0);
    b.advance();events++;
    assert.equal(b.event.kind,'wait');assert.equal(b.event.ticks,4800);
    const w=b.displayWorld,p=w.chnaPresentation;
    assert.equal(p.mapImageArchive,712);assert.equal(p.mapImageIndex,0);
    assert.equal(p.mapImageReleased,false);assert.equal(b.committedWorld.entryId,502);
    const frame=renderOriginalGameFrame(res,w,b.movieFrame,b.screenText);
    assert.equal(frame.mode,'map-image');
    hallImages.push({archive:712,index:0,digest:hash(frame.rgba),wait:b.event.ticks});continue;
  }
  b.advance();events++;
 }
 const w=b.committedWorld,g=res.loadMap(w.world.entry(w.entryId)).grid;
 for(const ev of b.events.filter(e=>e.kind==='scene-load'))hallLoads.push(ev);
 if(source!==w.entryId)assert.equal(w.chnaPresentation?.mapImageIndex,undefined);
 const q={d,from,to:w.leader.offset,p:offsetToTile(g,w.leader.offset),scene:w.entryId,phase:b.phase,reason:b.reason,
   requests,events,completed:b.completedScripts.slice(count),pending:w.pendingScript,trace:b.trace.slice(-3)};
 hallSteps.push(q);
 assert.equal(b.phase,'field',b.reason);
 return q;
}
for(let i=0;i<80&&b.phase==='field';i++){
 const q=move(6);if(b.committedScript.flags.includes(142)||b.committedWorld.entryId!==502)break;
}
if(b.phase==='field'&&b.committedScript.flags.includes(142)){
 for(let i=0;i<80&&b.phase==='field';i++){const q=move(4);if(b.committedScript.flags.includes(145)||b.committedWorld.entryId!==502)break;}
}

assert.equal(hallSteps.length,52);assert.equal(b.frameCount,hallBase+38);
assert.equal(b.committedWorld.entryId,504);
assert.equal(b.committedWorld.world.entry(504).headerOffset,sourceHeader);
assert.equal(b.committedWorld.leader.offset,17824);
assert.equal(b.committedWorld.chnaParty.count,1);assert.equal(b.committedWorld.chnaParty.slots[0].id,395);
assert.equal(b.committedWorld.chnaTemporaryLead,undefined);
assert.equal(b.committedWorld.chnaPresentation.mapImageIndex,undefined);
assert.equal(b.committedWorld.chnaPresentation.mapImageReleased,undefined);
assert.deepEqual(b.completedScripts.at(-1),{scene:502,reference:111,cause:'region'});
assert.equal(hallSteps.filter(q=>q.requests.includes(108)).length,1);
assert.equal(hallSteps.find(q=>q.requests.includes(108)).events,28);
assert.equal(hallSteps.find(q=>q.requests.includes(111)).events,27);
assert([142,145,146,147].every(n=>b.committedScript.flags.includes(n)));
assert(b.committedScript.recordIds.includes(60));
assert.equal(hallImages.length,1);
assert.equal(hallLoads.length,1);assert.equal(hallLoads[0].from,502);assert.equal(hallLoads[0].to,504);
assert.equal(hallLoads[0].mode,'TS');assert.equal(hallLoads[0].music,'preserve');
assert.deepEqual(b.committedScript.audio,hallAudio);
const afterHall=b.committedWorld,finalFrame=renderOriginalGameFrame(res,b.displayWorld,b.movieFrame,b.screenText);
assert.equal(finalFrame.mode,'map');
const hallResult={steps:hallSteps.slice(),images:hallImages.slice(),loads:hallLoads.slice(),scene:afterHall.entryId,offset:afterHall.leader.offset,
 completed:b.completedScripts.slice(scriptBase),frames:b.frameCount-hallBase,clock:afterHall.globals.worldTime,
 flags:[142,145,146,147],record:60,party:afterHall.chnaParty.followers,renderDigest:hash(finalFrame.rgba)};
console.log('hall result',JSON.stringify({...hallResult,steps:hallSteps.length}));

const exitStart=b.frameCount,exitScriptBase=b.completedScripts.length,exitLoadBase=hallLoads.length,exitSteps=[];
for(const d of [undefined,2,2,2]){
 const q=move(d);exitSteps.push(q);
}
for(let i=0;i<100&&b.phase==='field'&&b.committedWorld.entryId===504;i++)exitSteps.push(move(4));
const out=b.committedWorld;
const courtyard={phase:b.phase,reason:b.reason,entry:out.entryId,offset:out.leader.offset,frames:b.frameCount-exitStart,steps:exitSteps,
 completed:b.completedScripts.slice(exitScriptBase),loads:hallLoads.slice(exitLoadBase),clock:out.globals.worldTime,party:out.chnaParty.followers,trace:b.trace.slice(-3)};
assert.equal(courtyard.phase,'field',courtyard.reason);assert.equal(courtyard.entry,481);
assert.equal(courtyard.offset,5356);assert.equal(courtyard.frames,40);assert.equal(exitSteps.length,50);
assert.deepEqual(courtyard.clock,{hour:10,minute:55});
assert.equal(out.chnaParty.count,1);assert.equal(out.chnaParty.slots[0].id,395);
assert.equal(out.world.entry(481).entities.records[0].field08,17);
assert.deepEqual(courtyard.completed.at(-1),{scene:504,reference:758,cause:'region'});
assert.equal(courtyard.loads.length,1);assert.equal(courtyard.loads[0].from,504);assert.equal(courtyard.loads[0].to,481);
assert.equal(courtyard.loads[0].mode,'ordinary');
console.log('courtyard result',JSON.stringify({...courtyard,steps:exitSteps.length}));
const courtyardSteps=[],switches=[];const yardBase=b.frameCount,yardScriptBase=b.completedScripts.length;
function stepCourtyard(d){
 const w0=b.committedWorld,count=b.completedScripts.length;
 b.tick(d);let n=0,req=b.committedWorld.pendingScript,kinds={};
 while(b.phase==='script'&&n<2000){const ev=b.event;kinds[ev.kind]=(kinds[ev.kind]??0)+1;
 if(ev.kind==='choice'||ev.kind==='battle')break;
 b.advance();n++;}
 const w=b.committedWorld,g=res.loadMap(w.world.entry(w.entryId)).grid;
 const q={d,from:w0.leader.offset,to:w.leader.offset,p:offsetToTile(g,w.leader.offset),entry:w.entryId,phase:b.phase,reason:b.reason,req,kinds,n,completed:b.completedScripts.slice(count),flags:b.committedScript.flags.filter(f=>f>=140&&f<=155),trace:b.trace.slice(-4)};
 courtyardSteps.push(q);
 if(q.completed.length||b.phase!=='field'||n)console.log('yard',JSON.stringify(q));
 return q;
}

if(process.argv.includes('--courtyard-interaction-225')){
 // Different legal input sequence from the ordinary acceptance route.
 // The GF14 hold after region113 is real; do not inject animation.
 for(const d of [undefined,4,undefined,undefined,undefined,undefined])stepCourtyard(d);
 const w=b.committedWorld;
 assert.equal(b.phase,'field');assert(b.fieldInputReady);
 assert.equal(w.entryId,481);assert.equal(w.leader.offset,5352);
 assert.equal(w.chnaLead.animation,14);assert.equal(w.chnaLead.cursor.cycleEnd,true);
 assert.deepEqual(b.completedScripts.at(-1),{scene:481,reference:113,cause:'region'});
 const before={scene:w.entryId,leader:w.leader.offset,animation:w.chnaLead.animation,frame:b.frameCount,request:b.completedScripts.at(-1),camera:w.chnaCamera};
 const snapshot=b.exportCheckpoint();
 if(process.argv.includes('--export-local-checkpoint'))fs.writeFileSync(process.argv[3]+'.checkpoint',snapshot);
 assert.equal(b.pointerTarget(121,126),undefined);
 b.interact(121,126);
 assert.equal(b.phase,'field',b.reason);
 assert.equal(b.exportCheckpoint(),snapshot,'Click miss must not change the game state');
 const miss=b.exportCheckpoint();
 // Exercise keyboard input from the same legal GF14 state.
 const keyboard=res.restoreCheckpoint(snapshot,true);
 keyboard.talk();assert.notEqual(keyboard.phase,'stopped',keyboard.reason);
 const keyboardResult={phase:keyboard.phase,request:keyboard.committedWorld.pendingScript??null};
 // Select a real visible switch via the existing pointer oracle.
 let target;
 const e=w.world.entry(w.entryId),g=res.loadMap(e).grid,f=w.actors[11].pose,
   anchor=originalFieldMarkerAnchor(g,e.entities.prefixValues[11]),size=res.frame(f.spriteId,f.frameIndex);
 const left=anchor.pixelX-w.chnaCamera.x*8+f.offsetX,top=anchor.pixelY-w.chnaCamera.y*8+f.offsetY;
 for(const y of [top+1,top+Math.floor(size.height/2),top+size.height-1])
   for(const x of [left+1,left+Math.floor(size.width/2),left+size.width-1]){
     if(x<0||x>=320||y<0||y>=200)continue;
     const hit=b.pointerTarget(x,y);
     if(hit?.slot===11){target={x,y,...hit};break;}
   }
 assert(target,'Original switch11 must have a real visible rectangle');
 assert.equal(target.reference,114);
 b.interact(target.x,target.y);assert.equal(b.phase,'script',b.reason);
 assert.deepEqual(b.committedWorld.pendingScript,{scene:481,slot:11,reference:114,cause:'interaction'});
 let events=0;
 while(b.phase==='script'&&events<300){
   assert(!['battle','choice'].includes(b.event.kind));b.advance();events++;
 }
 assert.equal(b.phase,'field',b.reason);
 assert.equal(b.completedScripts.at(-1).reference,114);
 const result={scope:'Natural boot alternate input, reported GF14 empty click and actual original switch contact. Keyboard input tested from exact saved state; no state injection.',
   before,emptyClick:{x:121,y:126,phase:'field',unchanged:miss===snapshot},keyboard:keyboardResult,
   switch:{target,events,committed:b.completedScripts.at(-1)},final:{scene:b.committedWorld.entryId,phase:b.phase,frame:b.frameCount}};
 fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');
 console.log('COURTYARD-225',JSON.stringify(result));process.exit(0);
}
for(const d of [undefined,2,2,2,2,2]){stepCourtyard(d);if(b.phase!=='field')break;}
function interactSwitch(slot,keyboard=false){
 const w=b.committedWorld,e=w.world.entry(w.entryId),g=res.loadMap(e).grid,r=e.entities.records[slot],f=w.actors[slot].pose;
 console.log('switch before',JSON.stringify({slot,id:r.field00,ref:r.field14,lead:w.leader,leadGF:w.chnaLead.animation,leadDir:w.chnaLead.direction,actor:r,pose:f,cam:w.chnaCamera,p:offsetToTile(g,e.entities.prefixValues[slot])}));
 const count=b.completedScripts.length;let n=0,req,kinds={};
 const hit=keyboard?undefined:[77,111];
 if(keyboard)b.talk();else{
   assert.equal(b.pointerTarget(...hit)?.slot,slot);b.interact(...hit);
 }
 req=b.committedWorld.pendingScript;
 assert.equal(b.phase,'script',b.reason);
 assert.deepEqual(req,{scene:481,slot,reference:slot===11?114:115,cause:'interaction'});
 assert.deepEqual(b.committedWorld.world.entry(481).entities.records[slot],r);
 assert.deepEqual(b.committedWorld.actors[slot],w.actors[slot]);
 assert.equal(b.committedWorld.leader.offset,w.leader.offset);
 const contact=b.events.find(e=>e.kind=== (keyboard?'field-contact':'pointer-contact'));
 assert.equal(contact.slot,slot);assert.equal(contact.reference,req.reference);
 while(b.phase==='script'&&n<1600){const ev=b.event;kinds[ev.kind]=(kinds[ev.kind]??0)+1;
 if(ev.kind==='choice'||ev.kind==='battle')break;
 b.advance();n++;}
 assert.equal(b.phase,'field',b.reason);assert.equal(n,slot===11?26:25);
 assert.deepEqual(b.completedScripts.slice(count),[{scene:481,reference:req.reference,cause:'interaction'}]);
 const result={slot,id:r.field00,input:keyboard?'keyboard':'pointer',hit,contact,req,n,kinds,frame:b.frameCount,
  flags:b.committedScript.flags.filter(f=>f>=140&&f<=160),
  renderDigest:hash(renderOriginalGameFrame(res,b.displayWorld).rgba)};
 switches.push(result);console.log('switch result',JSON.stringify(result));
 if(b.phase==='field'&&b.completedScripts.length>count)stepCourtyard(undefined);
}
if(b.phase==='field')interactSwitch(11,true);
if(b.phase==='field')interactSwitch(12);

assert.equal(switches.length,2);assert.equal(b.frameCount,yardBase+7);
assert([148,149,150,151].every(f=>b.committedScript.flags.includes(f)));
assert.deepEqual(b.completedScripts.slice(yardScriptBase).map(q=>q.reference),[113,114,115]);
const afterSwitches=b.committedWorld,actor337=afterSwitches.world.entry(481).entities.records[13];
assert.equal(actor337.field00,337);assert.equal(actor337.field12,370);assert.equal(actor337.field08,0);
console.log('mapw370 activated',JSON.stringify({record:actor337,actor:afterSwitches.actors[13]}));
const autoStart=b.frameCount,autoCount=b.completedScripts.length,autoFrames=[];
for(let i=0;i<45&&b.phase==='field'&&b.committedWorld.entryId===481&&!b.committedScript.flags.includes(156);i++){
 const q=stepCourtyard(undefined);autoFrames.push(q);
}
assert.equal(b.phase,'field',b.reason);assert.equal(b.committedWorld.entryId,507);
assert.equal(b.frameCount,447);assert.equal(autoFrames.length,12);
assert.deepEqual(b.completedScripts.at(-1),{scene:481,reference:116,cause:'instruction'});
assert.equal(autoFrames.at(-1).n,81);assert.deepEqual(autoFrames.at(-1).kinds,{wait:16,'map-image':61,dialogue:4});
assert(b.committedScript.flags.includes(156));
const loadedYard=b.committedWorld,loads=b.events.filter(e=>e.kind==='scene-load');
assert.equal(loads.length,1);assert.equal(loads[0].from,481);assert.equal(loads[0].to,507);
assert.equal(loads[0].sourceHeader,loads[0].destinationHeader);assert.equal(loads[0].mode,'TS');
assert.equal(loadedYard.chnaParty.count,1);assert.equal(loadedYard.chnaParty.slots[0].id,395);
assert.equal(loadedYard.chnaPresentation.mapImageIndex,undefined);
assert.equal(loadedYard.leader.offset,5952);
assert.equal(loadedYard.pendingScript,undefined);
const postReload=[];
for(const d of [6,undefined,2,0,4,6]){
 const before=b.committedWorld,frames=b.frameCount,count=b.completedScripts.length;
 b.tick(d);assert.equal(b.phase,'field',b.reason);
 const w=b.committedWorld;
 assert.equal(b.frameCount,frames+1);assert.equal(w.entryId,507);assert.equal(b.completedScripts.length,count);
 assert.equal(b.events.filter(e=>e.kind==='clock'&&e.source==='main-frame').length,1);
 if(!postReload.length)assert.equal(w.leader.offset,before.leader.offset);
 postReload.push({d,from:before.leader.offset,to:w.leader.offset,frame:b.frameCount,clock:w.globals.worldTime,
  follower:w.world.entry(507).entities.prefixValues[0],renderDigest:hash(renderOriginalGameFrame(res,b.displayWorld).rgba)});
}
const yardResult={steps:courtyardSteps,switches,autoFrames,loads,postReload,phase:b.phase,reason:b.reason,scene:b.committedWorld.entryId,display:b.displayWorld.entryId,
 clock:b.committedWorld.globals.worldTime,frames:b.frameCount-yardBase,totalFrames:b.frameCount,completed:b.completedScripts.slice(yardScriptBase),
 flags:b.committedScript.flags,recordIds:b.committedScript.recordIds,trace:b.trace.slice(-6),pending:b.committedWorld.pendingScript,
 eventKind:b.event?.kind,actor337};
console.log('yard final',JSON.stringify({...yardResult,steps:yardResult.steps.length,autoFrames:yardResult.autoFrames.length}));
// New key/door continuation, all input through the public session.
const keyStart=b.frameCount,scriptStart=b.completedScripts.length,keySteps=[],streetCaptions=[],leadCaptionEvidence=[];
function current(){
 const w=b.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e);
 return {w,e,g,p:offsetToTile(g,w.leader.offset)};
}
function point(){
 const {w,e,g,p}=current();
 return {scene:w.entryId,p,offset:w.leader.offset,dir:w.chnaLead.direction,frame:b.frameCount,phase:b.phase,reason:b.reason};
}
function action(d,talk=false){
 const before=point(),n0=b.completedScripts.length;
 if(talk)b.talk();else b.tick(d);
 const req=b.committedWorld.pendingScript,kinds={};let n=0;
 while(b.phase==='script'&&n<3200){
  const ev=b.event;kinds[ev.kind]=(kinds[ev.kind]??0)+1;
  if(req?.scene===202&&req.reference===238&&b.committedScript.flags.includes(310)){
    const w=b.displayWorld,caption=w.chnaCaptions?.[-1];
    if(caption&&leadCaptionEvidence.at(-1)?.nextOffset!==caption.text.nextOffset){
      const rgba=renderOriginalGameFrame(res,w,b.movieFrame,b.screenText).rgba;
      const plain=renderOriginalGameFrame(res,{...w,chnaCaptions:undefined},b.movieFrame,b.screenText).rgba;
      leadCaptionEvidence.push({nextOffset:caption.text.nextOffset,dx:caption.dx,dy:caption.dy,
        glyphs:caption.text.tokens.filter(t=>t.kind==='text'&&t.raw).length,
        digest:hash(rgba),without:hash(plain)});
    }
  }
  if(ev.kind==='battle'||ev.kind==='choice')break;
  b.advance();n++;
 }
 const q={d,talk,before,after:point(),req,kinds,n,completed:b.completedScripts.slice(n0),
  flags:b.committedScript.flags.filter(f=>f>=139&&f<=160),trace:b.trace.slice(-6)};
 keySteps.push(q);
 if(before.scene===477&&q.completed.some(e=>e.reference===138)){
   const w=b.committedWorld,events=b.events.filter(e=>e.kind==='caption-set');
   if(events.length){
     const evidence={point:point(),captions:w.chnaCaptions,events,camera:w.chnaCamera,
       digest:hash(renderOriginalGameFrame(res,b.displayWorld).rgba),
       without:hash(renderOriginalGameFrame(res,{...b.displayWorld,chnaCaptions:undefined}).rgba)};
     // This natural sign has no later occluding sprite in its text area.
     // Independent comparison must succeed before accepting its revised
     // native shadow raster digest.
     verifyNaturalSignFrame(w,16);
     evidence.markerDifference=verifyFieldMarkerDifference('street sign',w,'7b73021bbd886d11b9fb80f41c284c3b82b786490dad6aefa340861198358427');
     streetCaptions.push(evidence);
     console.log('native caption evidence',JSON.stringify(evidence));
   }
 }
 if(req||b.phase!=='field'||q.completed.length||keySteps.length%20===0)console.log('action',JSON.stringify(q));
 if(checkpoint145&&b.checkpointAvailable){
   if(b.frameCount>=1446&&!checkpointEvidence.some(x=>x.label==='recruited party'))roundtrip145('recruited party');
   else if(b.frameCount>=700&&!checkpointEvidence.some(x=>x.label==='cross-map field'))roundtrip145('cross-map field');
 }
 return q;
}
function hit(slot,dir){
 const {w,e,g}=current(),q=scanOriginalFieldContact(g,w.leader,dir,!!(w.chnaControls.control&8));
 return q&&originalContactSlot(g,e.entities,q.cell,i=>w.actors[i].contactWord??e.entities.records[i].field18)===slot;
}
import {probeOriginalField} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers} from '../.lsk-check/src/core/scene/SceneTriggers.js';
// BFS merely chooses test input, never writes to game state.
function route(goal){
 const {w,e,g,p}=current(),queue=[{...p,dir:w.chnaLead.direction,dirs:[]}],seen=new Set([p.x+','+p.y+','+w.chnaLead.direction]);
 for(let i=0;i<queue.length;i++){
  const q=queue[i];
  if(goal(q,g,e,w))return q.dirs;
  for(const [d,dx,dy] of [[4,-1,0],[6,1,0],[0,0,-1],[2,0,1]]){
   const x=q.x+dx,y=q.y+dy,cell=probeOriginalField(g,x,y,w.leader.width,w.leader.height,!!(w.chnaControls.control&8));
   if(!cell.allowed)continue;
   const k=x+','+y+','+d;if(seen.has(k))continue;seen.add(k);queue.push({x,y,dir:d,dirs:[...q.dirs,d]});
  }
 }
}
function contactGoal(slot){
 return (p,g,e,w)=>{
  const q=scanOriginalFieldContact(g,{...w.leader,offset:g.dataOffset+4*(p.y*g.width+p.x)},p.dir,!!(w.chnaControls.control&8));
  return q&&originalContactSlot(g,e.entities,q.cell,i=>w.actors[i].contactWord??e.entities.records[i].field18)===slot;
 };
}
function follow(dirs,scene){
 if(!dirs){console.log('NO ROUTE',JSON.stringify(point()));return false;}
 console.log('route',JSON.stringify({from:point(),length:dirs.length,dirs}));
 for(const d of dirs){
  for(let i=0;i<4;i++){
   const q=action(d);if(b.phase!=='field'||b.committedWorld.entryId!==scene)return false;
   if(q.after.offset!==q.before.offset)break;
   if(i===3){console.log('no move',JSON.stringify(q));return false;}
  }
 }
 return true;
}
console.log('key start',JSON.stringify(point()));
const live=current();console.log('live contacts',JSON.stringify(live.e.entities.records.flatMap((r,i)=>r.field00&&r.field08!==3&&r.field14?[{slot:i,id:r.field00,type:r.field08,ref:r.field14,gf:r.field16,pos:live.e.entities.prefixValues[i],fp:r.field06}]:[])));
assert(follow(route(contactGoal(15)),507));{
 console.log('key target',JSON.stringify(point()),'hit',hit(15,current().w.chnaLead.direction));
 assert(hit(15,current().w.chnaLead.direction));
 const key=action(undefined,true);
 assert.equal(b.phase,'field',b.reason);assert.deepEqual(key.req,{scene:507,slot:15,reference:120,cause:'interaction'});
 assert.deepEqual(key.kinds,{dialogue:2,wait:2});assert.equal(key.n,4);
 assert.deepEqual(key.completed,[{scene:507,reference:120,cause:'interaction'}]);
 assert(b.committedScript.flags.includes(143)&&b.committedScript.flags.includes(144));
 assert.equal(b.committedWorld.world.entry(507).entities.records[15].field14,0);
 assert.deepEqual(b.events.filter(e=>e.kind==='caption-clear'),[{kind:'caption-clear',selector:1,targets:[-1]}]);
 assert.equal(b.committedWorld.chnaParty.slots[0].id,395);
}
if(b.phase==='field'&&b.committedScript.flags.includes(143)){
 action(undefined);
 const portalGoal=(p,g,e,w)=>{const r=readSceneTriggers(res.catalog,e,g).find(r=>r.action.kind==='portal'&&r.action.entryId===480);
  // The first marked cell of the footprint wins; do not target
  // a second overlapping rectangle before the preceding one.
  for(let y=p.y;y<p.y+w.leader.height;y++)for(let x=p.x;x<p.x+w.leader.width;x++)
    if(g.cells[y*g.width+x]&0x10000000)return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
  return false;};
 follow(route(portalGoal),507);
 assert.equal(b.phase,'field',b.reason);assert.equal(b.committedWorld.entryId,480);
 console.log('after portal',JSON.stringify(point()));
 if(b.phase==='field'&&b.committedWorld.entryId===480){
  action(undefined);
  const w=current();console.log('hall contact',JSON.stringify(w.e.entities.records.flatMap((r,i)=>r.field00&&r.field08!==3&&r.field14?[{slot:i,id:r.field00,type:r.field08,ref:r.field14,gf:r.field16,pos:w.e.entities.prefixValues[i],fp:r.field06}]:[])));
  assert(follow(route(contactGoal(14)),480));{
    action(undefined);
    assert(hit(14,current().w.chnaLead.direction));
    const door=action(undefined,true);
    assert.deepEqual(door.req,{scene:480,slot:14,reference:109,cause:'interaction'});
  }
 }
}
const keyResult={point:point(),steps:keySteps.slice(),frames:b.frameCount-keyStart,completed:b.completedScripts.slice(scriptStart),flags:b.committedScript.flags,recordIds:b.committedScript.recordIds,pending:b.committedWorld.pendingScript,event:b.event?.kind,trace:b.trace.slice(-6),displayScene:b.displayWorld.entryId,clock:b.committedWorld.globals.worldTime,party:b.committedWorld.chnaParty.followers};
console.log('door endpoint',JSON.stringify({...keyResult,steps:keySteps.length}));
const doorResult={point:point(),display:b.displayWorld.entryId,clock:b.committedWorld.globals.worldTime,
  flags:b.committedScript.flags.slice(),records:b.committedScript.recordIds.slice(),
  completed:b.completedScripts.length,party:b.committedWorld.chnaParty.count,
  followers:b.committedWorld.chnaParty.followers,
  renderDigest:hash(renderOriginalGameFrame(res,b.displayWorld,b.movieFrame,b.screenText).rgba),
  trace:b.trace.slice(-6)};
const exitRoute=[],outsideBase=b.frameCount,outsideScriptBase=b.completedScripts.length;
function portalRegionGoal(kind,target){
 return (p,g,e,w)=>{
   const r=readSceneTriggers(res.catalog,e,g).find(r=>r.action.kind===kind&&
     (kind==='portal'?r.action.entryId:r.action.scriptId)===target);
   if(!r)return false;
   for(let y=p.y;y<p.y+w.leader.height;y++)for(let x=p.x;x<p.x+w.leader.width;x++)
     if(g.cells[y*g.width+x]&0x10000000)return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
   return false;
 };
}
function goToRegion(kind,target){
 const start=point(),dirs=route(portalRegionGoal(kind,target));
 follow(dirs,start.scene);
 const end=point();exitRoute.push({start,target,kind,dirs,end});
}
if(b.phase==='field'&&b.committedWorld.entryId===509){
 assert(!b.committedScript.flags.includes(144));
 assert.equal(b.committedWorld.chnaParty.count,0);
 assert.equal(b.committedWorld.chnaTemporaryLead,undefined);
 // Batch115 deliberately retains the hidden original slot and
 // its path allocation until overwrite/load, unlike batch112.
 const hidden=b.committedWorld.chnaRestoredLead;
 assert(hidden);assert.equal(hidden.record.field00,1);assert.equal(hidden.record.field08,3);
 assert.equal(hidden.position,b.committedWorld.leader.offset);
 assert.equal(hidden.actor.target,hidden.position);
 assert.deepEqual(b.completedScripts.at(-1),{scene:480,reference:109,cause:'interaction'});
 action(undefined);
 goToRegion('portal',481);
 if(b.phase==='field'&&b.committedWorld.entryId===481){
   action(undefined);
   goToRegion('script',110);
 }
 if(b.phase==='field'&&b.committedWorld.entryId===479){
   action(undefined);
   goToRegion('portal',477);
 }
}
const exitResult={routes:exitRoute,point:point(),clock:b.committedWorld.globals.worldTime,
 completed:b.completedScripts.slice(outsideScriptBase),frames:b.frameCount-outsideBase,flags:b.committedScript.flags,
 party:b.committedWorld.chnaParty.followers,pending:b.committedWorld.pendingScript,trace:b.trace.slice(-6),display:b.displayWorld.entryId,
 renderDigest:hash(renderOriginalGameFrame(res,b.displayWorld,b.movieFrame,b.screenText).rgba)};
assert.equal(doorResult.point.phase,'field');
assert.equal(doorResult.point.scene,509);assert.equal(doorResult.point.offset,18180);
assert.equal(doorResult.point.frame,523);assert.equal(doorResult.party,0);
assert.equal(doorResult.completed,59);assert.deepEqual(doorResult.records,[61]);
assert(!doorResult.flags.includes(144));assert([51,143,159].every(f=>doorResult.flags.includes(f)));
assert.equal(keyResult.steps.at(-1).n,171);
assert.deepEqual(keyResult.steps.at(-1).kinds,{dialogue:49,'map-image':31,wait:91});
assert.deepEqual(exitResult.routes.map(r=>[r.start.scene,r.end.scene]),[[509,481],[481,479],[479,477]]);
assert.equal(exitResult.point.phase,'field');assert.equal(exitResult.point.scene,477);
assert.equal(exitResult.point.offset,10960);assert.equal(exitResult.point.frame,660);
assert.deepEqual(exitResult.clock,{hour:11,minute:8});
assert.equal(exitResult.frames,137);assert.equal(exitResult.completed.length,10);
assert.equal(b.completedScripts.length,69);assert.equal(b.committedWorld.chnaParty.count,0);
assert.equal(b.committedWorld.pendingScript,undefined);assert.equal(b.committedWorld.chnaRestoredLead,undefined);
assert.equal(exitResult.renderDigest,verifyFieldMarkerDifference('exit to John road',b.displayWorld,'50e49d2dfc33073ea9b6585e820db9a7cdddbee171b44a95a6dda050497bddec').actual);
console.log('exit result',JSON.stringify(exitResult));

const streetStart=b.frameCount,streetScriptStart=b.completedScripts.length,streetStepStart=keySteps.length;
action(undefined);
goToRegion('portal',202);
const streetResult={point:point(),clock:b.committedWorld.globals.worldTime,display:b.displayWorld.entryId,
 flags:b.committedScript.flags,recordIds:b.committedScript.recordIds,
 pending:b.committedWorld.pendingScript,trace:b.trace.slice(-10),completed:b.completedScripts.slice(streetScriptStart),
 frames:b.frameCount-streetStart,steps:keySteps.slice(streetStepStart),captionEvidence:streetCaptions,
 renderDigest:hash(renderOriginalGameFrame(res,b.displayWorld).rgba)};
assert.equal(streetResult.point.scene,202);assert.equal(streetResult.point.phase,'field');
assert.equal(streetResult.point.offset,25276);assert.equal(streetResult.point.frame,757);
assert.equal(streetResult.frames,97);assert.equal(streetResult.completed.length,21);
assert.deepEqual(streetResult.clock,{hour:11,minute:13});
assert.equal(streetResult.captionEvidence.length,1);
const sign=streetResult.captionEvidence[0];
assert.equal(sign.point.frame,741);assert.equal(sign.captions[16].dx,56);assert.equal(sign.captions[16].dy,14);
assert.equal(sign.events[0].selector,315);assert.deepEqual(sign.events[0].targets,[16]);
assert.equal(sign.captions[16].text.tokens.length,6);
assert.equal(sign.digest,sign.markerDifference.actual);
assert.notEqual(sign.digest,sign.without);assert.equal(b.committedWorld.chnaCaptions,undefined);
console.log('street result',JSON.stringify({...streetResult,steps:streetResult.steps.length}));

// Natural continuation from the portal arrival, not a diagnostic seed.
// The original task is triggered by reaching region15 via public input.
const riceStart=b.frameCount,riceScriptStart=b.completedScripts.length,riceStepStart=keySteps.length;
action(undefined);
goToRegion('script',238);
const riceWorld=b.committedWorld,riceEntry=riceWorld.world.entry(riceWorld.entryId),
 riceSlot=riceEntry.entities.records.findIndex(r=>r.field00===435);
const riceResult={point:point(),clock:riceWorld.globals.worldTime,records:b.committedScript.recordIds,
 flags:b.committedScript.flags,completed:b.completedScripts.slice(riceScriptStart),totalCompleted:b.completedScripts.length,
 totalFrames:b.frameCount,frames:b.frameCount-riceStart,party:riceWorld.chnaParty.count,
 rice:{slot:riceSlot,record:riceEntry.entities.records[riceSlot],offset:riceEntry.entities.prefixValues[riceSlot],actor:riceWorld.actors[riceSlot]},
 camera:riceWorld.chnaCamera,renderDigest:hash(renderOriginalGameFrame(res,b.displayWorld).rgba),
 steps:keySteps.slice(riceStepStart),trace:b.trace.slice(-10)};
assert.equal(riceResult.point.phase,'field');assert.equal(riceResult.point.scene,202);
assert.equal(riceResult.point.offset,23828);assert.equal(riceResult.totalFrames,886);
assert.equal(riceResult.frames,129);assert.deepEqual(riceResult.clock,{hour:11,minute:20});
assert.equal(riceResult.totalCompleted,112);assert.equal(riceResult.completed.length,22);
assert.deepEqual(riceResult.completed.at(-1),{scene:202,reference:238,cause:'region'});
assert.deepEqual(riceResult.records,[71]);assert(riceResult.flags.includes(309));
assert(!riceResult.flags.includes(310)&&!riceResult.flags.includes(315));assert.equal(riceResult.party,0);
assert.equal(riceResult.rice.slot,26);assert.equal(riceResult.rice.record.field12,438);
assert.equal(riceResult.rice.offset,20948);assert.equal(riceResult.steps.at(-1).n,76);
assert.deepEqual(riceResult.steps.at(-1).kinds,{wait:51,dialogue:25});
assert.equal(riceResult.renderDigest,verifyFieldMarkerDifference('rice task',b.displayWorld,'350c1c0d66232d95462ca98dbb8dfad8712a57c6126ec200e1f717d5e98a895f').actual);
console.log('rice result',JSON.stringify({...riceResult,steps:riceResult.steps.length}));
const errandStart=b.frameCount,errandScriptStart=b.completedScripts.length,errandStepStart=keySteps.length;
action(undefined);
goToRegion('script',239);
console.log('errand endpoint',JSON.stringify({point:point(),display:b.displayWorld.entryId,clock:b.committedWorld.globals.worldTime,flags:b.committedScript.flags,records:b.committedScript.recordIds,completed:b.completedScripts.slice(errandScriptStart),trace:b.trace.slice(-10),pending:b.committedWorld.pendingScript,steps:keySteps.length-errandStepStart}));

const errandEvents=b.events;
const labEndpoint={point:point(),display:b.displayWorld.entryId,clock:b.committedWorld.globals.worldTime,
 flags:b.committedScript.flags,records:b.committedScript.recordIds,completed:b.completedScripts.slice(errandScriptStart),
 trace:b.trace.slice(-10),pending:b.committedWorld.pendingScript,steps:keySteps.slice(errandStepStart),
 digest:hash(renderOriginalGameFrame(res,b.displayWorld).rgba),totalCompleted:b.completedScripts.length,
 loads:errandEvents.filter(e=>e.kind==='scene-load'),
 temporaryLead:errandEvents.filter(e=>e.kind==='temporary-lead'),
 paletteEdits:errandEvents.filter(e=>e.kind==='palette'),
 positionEdits:errandEvents.filter(e=>e.kind==='edit'&&e.field===65535),
 party:b.committedWorld.chnaParty.followers};
assert.equal(labEndpoint.point.phase,'field');assert.equal(labEndpoint.point.scene,506);
assert.equal(labEndpoint.point.offset,3304);assert.equal(labEndpoint.point.frame,902);
assert.deepEqual(labEndpoint.clock,{hour:11,minute:21});
assert.equal(labEndpoint.totalCompleted,115);
assert.deepEqual(labEndpoint.completed.at(-1),{scene:202,reference:239,cause:'region'});
assert.deepEqual(labEndpoint.steps.at(-1).kinds,{dialogue:23,wait:217});assert.equal(labEndpoint.steps.at(-1).n,240);
assert.deepEqual(labEndpoint.records,[71]);assert([50,154,309,310].every(f=>labEndpoint.flags.includes(f)));
assert(!labEndpoint.flags.includes(315));assert.deepEqual(labEndpoint.party,[]);
assert.deepEqual(labEndpoint.loads.map(e=>[e.from,e.to,e.mode]),[[202,505,'GO'],[505,506,'ordinary']]);
assert.equal(labEndpoint.temporaryLead.length,2);
assert.equal(labEndpoint.paletteEdits.filter(e=>e.opcode===2).length,22);
const labRoutes=[];
function checkpoint(label,start,count,stepStart){
 const w=b.committedWorld;
 const result={label,point:point(),display:b.displayWorld.entryId,clock:w.globals.worldTime,flags:b.committedScript.flags,
 records:b.committedScript.recordIds,completed:b.completedScripts.slice(count),totalCompleted:b.completedScripts.length,
 frames:b.frameCount-start,steps:keySteps.slice(stepStart),pending:w.pendingScript,trace:b.trace.slice(-10),
 digest:hash(renderOriginalGameFrame(res,b.displayWorld).rgba),party:w.chnaParty.followers};
 labRoutes.push(result);console.log('checkpoint',JSON.stringify({...result,steps:result.steps.length}));return result;
}
function proceed(kind,target,label){
 const f=b.frameCount,c=b.completedScripts.length,st=keySteps.length;
 action(undefined);goToRegion(kind,target);
 return checkpoint(label,f,c,st);
}
if(b.phase==='field'&&b.committedWorld.entryId===506){
 proceed('portal',495,'leave laboratory');
 if(b.phase==='field'&&b.committedWorld.entryId===495)proceed('script',107,'corridor event');
 if(b.phase==='field'&&b.committedWorld.entryId===495)proceed('portal',485,'corridor exit');
 if(b.phase==='field'&&b.committedWorld.entryId===485)proceed('portal',481,'hall exit');
 if(b.phase==='field'&&b.committedWorld.entryId===481)proceed('script',110,'courtyard exit');
 if(b.phase==='field'&&b.committedWorld.entryId===479)proceed('portal',477,'bridge exit');
 if(b.phase==='field'&&b.committedWorld.entryId===477)proceed('portal',202,'street return');
}
assert.deepEqual(labRoutes.map(r=>[r.label,r.point.scene,r.point.frame,r.totalCompleted]),[
 ['leave laboratory',495,924,115],['corridor event',495,930,116],['corridor exit',485,1039,118],
 ['hall exit',481,1098,123],['courtyard exit',479,1158,128],['bridge exit',477,1220,129],
 ['street return',202,1317,150]]);
assert(labRoutes.every(r=>r.point.phase==='field'));
assert.deepEqual(labRoutes[1].completed,[{scene:495,reference:107,cause:'region'}]);
assert(labRoutes[1].flags.includes(141));
assert.deepEqual(labRoutes.at(-1).records,[71]);assert.deepEqual(labRoutes.at(-1).clock,{hour:11,minute:44});
assert.equal(labRoutes.at(-1).point.offset,25276);assert.equal(labRoutes.at(-1).digest,verifyFieldMarkerDifference('laboratory return',b.displayWorld,'ea1adb598587c3e0ede77827b210dbed44bd8b0fba4c6ef2989f88e1365b9a43').actual);
console.log('lab route end',JSON.stringify(point()));


// Natural return to the recruitment region from the committed
// lab/ghost corridor and road state, not the old isolated preview.
const labReturnCount=labRoutes.length;
const recruitCheckpoint=proceed('script',238,'recruitment');labRoutes.splice(labReturnCount);
const recruitWorld=b.committedWorld;
const recruitResult={...recruitCheckpoint,leadCaptions:leadCaptionEvidence,
 partyState:recruitWorld.chnaParty,captionState:recruitWorld.chnaCaptions,
 draftParty:b.displayWorld.chnaParty};

// Real recruitment is now committed, rather than stopped at 43.
assert.equal(recruitResult.point.phase,'field');
assert.equal(recruitResult.point.scene,202);assert.equal(recruitResult.point.offset,23828);
assert.equal(recruitResult.point.frame,1446);assert.equal(recruitResult.totalCompleted,172);
assert.deepEqual(recruitResult.records,[62]);
assert([311,315].every(f=>recruitResult.flags.includes(f)));
assert.equal(recruitResult.partyState.count,1);
assert.deepEqual(recruitResult.partyState.followers,[{id:435,animation:247,behavior:381,conversation:0,contactWord:0,delayWord:2}]);
const recruitedParty=recruitResult.partyState.slots[0];
assert.deepEqual([recruitedParty.id,recruitedParty.hp,recruitedParty.maxHp,recruitedParty.mp,recruitedParty.maxMp,recruitedParty.level,recruitedParty.experience],[435,19,19,5,5,1,0]);
assert.equal(recruitResult.steps.at(-1).n,80);
assert.deepEqual(recruitResult.steps.at(-1).kinds,{wait:58,dialogue:22});
assert.equal(recruitResult.leadCaptions.length,14);
assert(recruitResult.leadCaptions.every(c=>c.digest!==c.without));
assert.equal(recruitResult.captionState,undefined);
const recruitEntry=recruitWorld.world.entry(recruitWorld.entryId);
const sourceIndex=recruitEntry.entities.records.findIndex((r,i)=>i>=5&&r.field00===435);
const sourceLease={slot:sourceIndex,record:recruitEntry.entities.records[sourceIndex],position:recruitEntry.entities.prefixValues[sourceIndex],actor:recruitWorld.actors[sourceIndex]};
assert.equal(sourceIndex,26);assert.equal(sourceLease.record.field08,3);
assert.equal(sourceLease.position,23788);assert.equal(sourceLease.actor.target,23788);
assert.equal(sourceLease.actor.pathSlot,2);
assert.equal(sourceLease.actor.path.index,9);assert.equal(sourceLease.actor.path.steps.length,9);
assert.equal(recruitWorld.actors[0].path,undefined);assert.equal(recruitWorld.actors[0].pathSlot,undefined);
assert.equal(recruitWorld.actors[0].target,undefined);
assert.equal(recruitResult.digest,verifyFieldMarkerDifference('recruitment',b.displayWorld,'72de6440faa9800acffce5be26004c2bcc819a469856ab741085d769b1a5e7ff').actual);
console.log('recruit result',JSON.stringify({...recruitResult,steps:recruitResult.steps.length,sourceLease}));

// Real field input to the first natural combat region, using the just
// committed party and the same CHNA transaction. No diagnostic seed.
const approachCount=labRoutes.length;
const battleApproach=proceed('script',242,'battle approach');
labRoutes.splice(approachCount);
assert.equal(battleApproach.point.phase,'script');assert.equal(battleApproach.point.frame,1529);
assert.equal(battleApproach.point.offset,24160);assert.equal(battleApproach.totalCompleted,184);
assert.equal(battleApproach.steps.at(-1).n,52);
assert.deepEqual(battleApproach.steps.at(-1).kinds,{wait:39,dialogue:13,battle:1});
const naturalRequest=b.event;
if(checkpoint145){assert(!b.checkpointAvailable);assert.throws(()=>b.exportCheckpoint());}
assert.deepEqual(naturalRequest,{kind:'battle',encounterId:1,returnScript:14420,special:false,sceneId:202});
assert.deepEqual(b.committedWorld.pendingScript,{scene:202,slot:0,reference:242,cause:'region'});
assert.equal(b.trace.at(-1).offset,0x384a);
const battleBefore={point:point(),money:b.committedScript.money,flags:b.committedScript.flags,party:b.committedWorld.chnaParty};
const numericDiagnostic=process.argv.includes('--numeric-diagnostic'),continuous=process.argv.includes('--continuous');
assert(!(numericDiagnostic&&continuous));
const frameEvidence=w=>{
 const e=w.world.entry(w.entryId);
 return {scene:w.entryId,leader:w.leader,chnaLead:w.chnaLead,camera:w.chnaCamera,palette:w.chnaPalette,
  records:e.entities.records.map((r,i)=>({slot:i,position:e.entities.prefixValues[i],record:r,actor:w.actors[i]}))};
};
const entryWorld=b.displayWorld,entryEvidence=frameEvidence(entryWorld);
const rewardAssist=process.argv.includes('--reward-assist-223');
if(rewardAssist)res.battleResources.rewardOptions={experience:3,money:2,creative:5};
const naturalCombat=b.beginBattle(),naturalInitial=naturalCombat.snapshot,naturalActions=[],nativeJournals=[];
if(continuous)naturalCombat.enableNativeFrames(visual134);
if(visual134){
 const v=naturalCombat.battleVisualFrame;
 assert(v&&v.actors.some(a=>a.slot===2)&&v.actors.some(a=>a.slot===0));
 visualEvidence.entry={actors:v.actors.length,camera:v.camera,hash:hash(renderOriginalBattleFrame(res,b.displayWorld,v).rgba)};
}
assert.equal(naturalInitial.initialCursor,0);
assert.deepEqual(naturalInitial.party.filter(alive).filter(p=>p.active).map(p=>p.entityId),[435,1]);
assert.deepEqual(naturalInitial.enemies.map(e=>e.entityId),[465,466]);
let terminalDisplayUpdates=0;
const battleTutorial=[];
for(let i=0;i<500&&!naturalCombat.snapshot.outcome&&!naturalCombat.snapshot.blocked;i++){
 const prior=naturalCombat.snapshot;
 const draining=continuous&&!prior.enemies.some(alive);
 const remaining=draining?Math.max(0,...prior.party.concat(prior.enemies).filter(a=>a.active&&(a.flags&8)).map(a=>30-(a.hpDisplayWord>>>16))):0;
 const count=naturalCombat.advance(10000);
 if(naturalCombat.battlePresentationEvent){
   assert.equal(naturalCombat.snapshot.ticks,1);
   const held=naturalCombat.snapshot;
   while(naturalCombat.battlePresentationEvent){
     const q=b.event;
     assert.equal(q.kind,'wait');
     const layers=b.screenText;
     battleTutorial.push({ticks:q.ticks,frame:q.frame,inputInterruptible:!!q.inputInterruptible,panels:layers.map(l=>({panel:l.panel,glyphs:l.glyphs.length}))});
     b.advance();assert.deepEqual(naturalCombat.snapshot,held);
   }
   assert.equal(battleTutorial.length,4);assert(naturalCombat.mapActorGlobals().flags.includes(56));
   continue;
 }
 if(draining){assert.equal(count,remaining);terminalDisplayUpdates+=count;}
 const v=naturalCombat.snapshot;if(v.outcome||v.blocked)break;let a,streamViews;
 if(resumable){
   assert(continuous&&visual134);
   b.drainAudio();
   const intent=v.ready.party?{kind:'attack',target:v.enemies.filter(alive).sort((a,b)=>a.hp-b.hp)[0].key}:{kind:'enemy'};
   b.beginNativeBattleAction(intent);streamViews=[];
   const boundaries=[],audio=[];
   for(let k=0;k<4098;k++){
     const q=b.stepNativeBattleAction();streamViews.push(...q.views);audio.push(...b.drainAudio());
     if(q.kind==='finished'){assert.equal(q.turn.kind,'action',q.turn.blocked?.reason);a=q.turn.action;break;}
     assert.equal(q.boundary.callback,k+1);boundaries.push(q.boundary);
     assert.deepEqual(naturalCombat.snapshot,v);
   }
   assert(a);assert.equal(boundaries.length,a.phase15.callbacks);
   const {animationAudioCue}=await import('../.lsk-check/src/core/scene/OriginalAudio.js');
   assert.deepEqual(audio,a.phase15.sounds.map(animationAudioCue));
   assert.deepEqual(b.drainAudio(),[]);assert.deepEqual(naturalCombat.drainBattleVisuals(),[]);
   streamEvidence.push({callbacks:boundaries.length,views:streamViews.length,sounds:audio.length});
 }else if(v.ready.party){const e=v.enemies.filter(alive).sort((a,b)=>a.hp-b.hp)[0];assert(e);a=numericDiagnostic?naturalCombat.attack(e.key):naturalCombat.scriptedAttack(e.key);}
 else if(v.ready.enemy){const r=numericDiagnostic?naturalCombat.enemy():naturalCombat.scriptedEnemy(true,true);assert.equal(r.kind,'action');a=r.action;}
 else throw Error('No ready actor');
 if(!numericDiagnostic)assert(a.phase15,'Natural combat action did not use original phase1/11/15');
 if(a.phase15)nativeJournals.push({phase:a.phase15.phase,callbacks:a.phase15.callbacks,frames:a.phase15.frames.length,
  physical:a.phase15.physical,hits:a.phase15.state.numeric.hits.length});
 if(visual134){
   const frames=streamViews??naturalCombat.drainBattleVisuals();
   assert(frames.length>1);
   assert.deepEqual(frames.flatMap(v=>v.sounds),a.phase15.sounds);
   const hashes=new Set(),effects=new Set(),modes={};let moved=false,visibleEffects=0,mappedPixels=0,hitGlyphs=0,hitFrames=0,barGlyphs=0,statusGlyphs=0;const partial=new Set();
   const first=frames[0].actors.find(x=>x.slot===a.phase15.state.currentSlot);
   for(const v of frames){
     assert.equal(new Set(v.actors.map(a=>a.slot)).size,v.actors.length);
     for(const x of v.actors)if(x.type===20){effects.add(x.frame.spriteId);visibleEffects++;}
     const current=v.actors.find(x=>x.slot===first?.slot);
     if(current&&current.position!==first.position)moved=true;
     const rendered=renderOriginalBattleFrame(res,b.displayWorld,v);
     hashes.add(hash(rendered.rgba));mappedPixels+=rendered.mappedPixels;hitGlyphs+=rendered.hitGlyphs;barGlyphs+=rendered.barGlyphs;statusGlyphs+=rendered.statusGlyphs;
     if(rendered.hitGlyphs)hitFrames++;
     for(const [mode,n] of Object.entries(rendered.rasterModes))modes[mode]=(modes[mode]??0)+n;
     rendered.partial.forEach(x=>partial.add(x));
   }
   assert(hashes.size>1,'Native battle raster must change during a real action');
   visualEvidence.battle.push({source:a.source,target:a.target,frames:frames.length,distinctRgba:hashes.size,
     moved,visibleEffectRows:visibleEffects,effectSpriteIds:[...effects],sounds:frames.flatMap(v=>v.sounds).length,modes,mappedPixels,hitGlyphs,hitFrames,barGlyphs,statusGlyphs,partial:[...partial]});
 }
 naturalCombat.complete();naturalActions.push({source:a.source,target:a.target,kind:a.result.kind,amount:a.result.amount});
}
if(continuous){
 assert.equal(battleTutorial.length,4);
 assert(naturalCombat.battleTutorialStatus.completed);
}
const naturalSettlement=naturalCombat.result();
assert.equal(naturalSettlement.outcome,2);assert.equal(naturalSettlement.actions,10);assert.equal(naturalSettlement.rngCursor,164);
assert.deepEqual(naturalSettlement.reward,rewardAssist?{money:40,totalExperience:12,experiencePerSurvivor:6,creativePoints:15,survivors:2}:{money:20,totalExperience:4,experiencePerSurvivor:2,creativePoints:3,survivors:2});
assert.deepEqual(naturalActions,[{"source":"P0","target":"E1","kind":"damage","amount":5},{"source":"E1","target":"P2","kind":"damage","amount":2},{"source":"P2","target":"E1","kind":"damage","amount":8},{"source":"E0","target":"P0","kind":"damage","amount":4},{"source":"P0","target":"E1","kind":"damage","amount":5},{"source":"P2","target":"E0","kind":"damage","amount":7},{"source":"P2","target":"E0","kind":"damage","amount":7},{"source":"P0","target":"E0","kind":"damage","amount":4},{"source":"E0","target":"P0","kind":"damage","amount":3},{"source":"P2","target":"E0","kind":"damage","amount":7}]);
assert.equal(b.committedScript.money,battleBefore.money);
const journal=naturalCombat.mapActorSweeps,clock=naturalCombat.nativeFrameSnapshot;
if(continuous){
 assert.equal(clock.idleUpdates,naturalCombat.snapshot.ticks);
 assert.equal(clock.actionUpdates,nativeJournals.reduce((n,a)=>n+a.callbacks,0));
}
assert.equal(journal.filter(s=>s.clock==='idle').length,558+terminalDisplayUpdates);
if(continuous)assert(terminalDisplayUpdates>0);
assert.equal(journal.filter(s=>s.clock==='action').length,nativeJournals.reduce((n,a)=>n+a.callbacks,0));
const enc=res.battleResources.catalog.encounter(naturalRequest.encounterId);
const combatSlots=[...naturalInitial.party.filter(a=>a.active).map(a=>a.sourceSlot),...naturalInitial.enemies.map(a=>a.sceneEntityIndex)];
let oracle=res.runtime.beginBattleMapActors(entryWorld,combatSlots,enc.enemyDirection,true),idleOnly=oracle,legacyIdle=oracle,idleCount=0;
for(const {clock:kind,...summary} of journal){
 assert.equal(summary.rngBefore,summary.rngAfter); // observed first-battle MAPW has no draws
 const q=res.runtime.battleMapSweep(oracle,summary.rngBefore);
 assert.deepEqual(q.summary,summary);oracle=q.draft;
 if(kind==='idle'){
   idleCount++;
   idleOnly=res.runtime.battleMapSweep(idleOnly,summary.rngBefore).draft;
   if(idleCount<=558)legacyIdle=idleOnly;
 }
}
assert.deepEqual(res.runtime.battleMapOverlays(oracle),naturalCombat.mapActorOverlays());
const counterfactual=res.runtime.battleMapOverlays(legacyIdle);
const preRestoreEvidence={sweeps:journal.length,
 overlays:naturalCombat.mapActorOverlays(),frames:naturalCombat.mapPresentationRestores()};
const postRestore289=process.argv.includes('--post-restore-289');
const postRestore288=postRestore289||process.argv.includes('--post-restore-288');
b.resumeBattle(false,false,false,postRestore288);
let postRestoreEvidence,playback289;
const naturalAfterKinds={};let naturalAfterCount=0;
while(b.phase==='script'&&naturalAfterCount<400){
 const e=b.event;naturalAfterKinds[e.kind]=(naturalAfterKinds[e.kind]??0)+1;
 if(postRestore288&&e.kind==='wait'&&e.resultMapRestored){
   assert.equal(postRestoreEvidence,undefined);
   const before=b.displayWorld,projected=res.runtime.projectPostRestoreUpdates(before),final=projected.at(-1).state;
   postRestoreEvidence={scene:before.entryId,cameraBefore:before.chnaCamera.frame,cameraProjected:final.chnaCamera.frame,
     rngBefore:before.randomCursor,rngProjected:final.randomCursor,visited:projected.reduce((a,f)=>a+f.summary.visited,0),
     dispatched:projected.reduce((a,f)=>a+f.summary.dispatched,0),moves:projected.flatMap(f=>f.summary.events).filter(e=>e.kind==='move').length};
 }
 assert(!['choice','battle'].includes(e.kind));
 if(postRestore289&&e.kind==='wait'&&e.resultMapRestored){
   const priorCues=b.drainAudio();
   const q=b.beginPostRestorePlayback();assert.equal(q.kind,'playback',q.reason);assert.equal(q.frames.length,20);assert.equal(b.event,e);assert(!b.checkpointAvailable);
   assert.deepEqual(b.drainAudio().filter(x=>x.kind==='sample-play'||x.kind==='sample-release'),[]);
   playback289={frames:q.frames.length,distinctRgba:new Set(q.frames.map(f=>hash(f.rgba))).size,cues:q.frames.flatMap(f=>f.cues),priorCues,sameWait:true};
 }
 b.advance();naturalAfterCount++;
}
assert.equal(b.phase,'field',b.reason);assert.equal(b.frameCount,1529);
if(postRestore288){
 assert(postRestoreEvidence);assert.equal(b.postRestoreUpdateResult?.kind,'applied');
 assert.equal(b.committedScript.money,520);assert.equal(b.committedWorld.randomCursor,164);
 assert.equal(b.events.filter(e=>e.kind==='post-restore-map-sweep').length,20);
 assert.deepEqual(b.completedScripts.at(-1),{scene:202,reference:242,cause:'region'});
 // The new camera/GF state is allowed to change historical display hashes.
 // Preserve the actual commit evidence before advancing ordinary field input.
 const world=b.committedWorld;
 const committed={money:b.committedScript.money,rng:world.randomCursor,camera:world.chnaCamera.frame,point:point(),
   party:world.chnaParty.count,completed:b.completedScripts.at(-1),sweeps:20};
 for(const d of [undefined,6,6,4,undefined])action(d);
 assert(b.checkpointAvailable);const text=b.exportCheckpoint(),loaded=res.restoreCheckpoint(text,resumable);
 assert.equal(loaded.exportCheckpoint(),text);assert.equal(loaded.committedScript.money,520);
 const report={scope:'Natural title to ORC1 victory, using the new direct restored-map acknowledgment; not browser/DOS full campaign',actions:naturalCombat.snapshot.actions,
  frames:nativeJournals.reduce((n,r)=>n+r.frames,0),callbacks:nativeJournals.reduce((n,r)=>n+r.callbacks,0),postRestoreEvidence,committed,
  result:b.postRestoreUpdateResult,kinds:naturalAfterKinds,checkpointSha256:hash(text),roundtrip:true,...(postRestore289?{playback289}: {})};
 if(process.argv.includes('--export-local-checkpoint'))fs.writeFileSync(process.argv[3]+'.checkpoint',text);
 fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');console.log('NATURAL RESTORE 288',JSON.stringify(report));process.exit(0);
}
assert.equal(b.committedWorld.leader.offset,24156);
assert.deepEqual(b.completedScripts.at(-1),{scene:202,reference:242,cause:'region'});
assert.deepEqual(naturalAfterKinds,{dialogue:3});assert.equal(naturalAfterCount,3);
if(rewardAssist){
 assert.equal(b.committedScript.money,540);assert.deepEqual(b.committedScript.recordIds,[62]);
 const w=b.committedWorld,party=w.chnaParty;
 assert.equal(party.creativePoints,15);
 for(const i of [0,4]){
   const a=party.slots[i],g=naturalSettlement.party[i].growth;
   assert.equal(a.experience,g.experienceAfter);assert.equal(a.experience,6);assert.equal(a.level,g.levelAfter);
 }
 assert.equal(w.randomCursor,164);
 const settled={scope:'Actual natural first battle with explicit modern reward assist, not native 1x baseline',options:res.battleResources.rewardOptions,
    actions:naturalActions.length,ticks:naturalCombat.snapshot.ticks,rng:164,reward:naturalSettlement.reward,
    money:b.committedScript.money,creativePoints:party.creativePoints,party:[0,4].map(i=>({id:party.slots[i].id,experience:party.slots[i].experience,level:party.slots[i].level})),records:b.committedScript.recordIds};
 // Save only after the actual ordinary field boundary.
 for(const d of [undefined,6,6,4,undefined])action(d);
 assert(b.checkpointAvailable);
 const save=b.exportCheckpoint(),loaded=res.restoreCheckpoint(save,resumable);
 assert.equal(loaded.exportCheckpoint(),save);
 assert.equal(loaded.committedScript.money,540);assert.equal(loaded.committedWorld.chnaParty.creativePoints,15);
 settled.checkpointRoundtrip=true;
 fs.writeFileSync(process.argv[3],JSON.stringify(settled,null,2)+'\n');console.log('reward-assist',JSON.stringify(settled));process.exit(0);
}
assert.equal(b.committedScript.money,520);assert.deepEqual(b.committedScript.recordIds,[62]);
assert(b.committedScript.flags.includes(525));assert(!b.committedScript.flags.includes(315));if(continuous)assert(b.committedScript.flags.includes(56));
const winWorld=b.committedWorld;
assert.equal(winWorld.chnaParty.count,1);assert.equal(winWorld.randomCursor,164);
assert.equal(winWorld.chnaParty.creativePoints,3);
assert.deepEqual([0,4].map(i=>[winWorld.chnaParty.slots[i].id,winWorld.chnaParty.slots[i].hp,winWorld.chnaParty.slots[i].experience]),[[435,12,2],[1,19,2]]);
const nativeBattleEvents=b.events.filter(e=>e.kind==='battle-result');
assert.deepEqual(nativeBattleEvents.map(e=>e.phase),['resolved','prepared','restored']);
const naturalBattle={battleTutorial,...(resumable?{streamEvidence}:{}),request:naturalRequest,approach:battleApproach,before:battleBefore,
 initial:naturalInitial,actions:naturalActions,settlement:naturalSettlement,
 after:{point:point(),kinds:naturalAfterKinds,money:b.committedScript.money,flags:b.committedScript.flags,
 records:b.committedScript.recordIds,party:winWorld.chnaParty,clock:winWorld.globals.worldTime,events:nativeBattleEvents,
 digest:hash(renderOriginalGameFrame(res,b.displayWorld).rgba)}};
const renderChecks=[{stage:'post-victory',actual:naturalBattle.after.digest,
 expected:'227089b824434b85fc2a77aab7989a04be478dcde297a4b826f17e7b848e47a2'}];
console.log('natural logical victory',JSON.stringify({actions:nativeJournals.length,
 frames:nativeJournals.reduce((n,r)=>n+r.frames,0),callbacks:nativeJournals.reduce((n,r)=>n+r.callbacks,0),
 money:b.committedScript.money,random:winWorld.randomCursor,render:renderChecks[0]}));
// Keep running the logical continuation to collect independent
// evidence. Strict render comparison still fails at the end.

const victoryEvidence=frameEvidence(b.committedWorld);
assert.equal(preRestoreEvidence.frames.length,0);
for(const a of preRestoreEvidence.overlays){
 assert(a.actor.pathSlot===undefined&&a.actor.stalePathSlot===undefined);
 const actual=victoryEvidence.records[a.slot];
 assert.deepEqual({position:actual.position,record:actual.record,actor:actual.actor},
  {position:a.position,record:a.record,actor:a.actor});
}
// Test-only counterfactual: on an isolated fork, substitute the
// replayed idle-only preserved actors. No production state changes.
const fork=res.runtime.seedChna(winWorld,undefined,undefined);
const section=fork.world.editHeader(fork.world.entry(fork.entryId).headerOffset);
for(const a of counterfactual){section.records[a.slot]=structuredClone(a.record);section.prefixValues[a.slot]=a.position;fork.actors[a.slot]=structuredClone(a.actor);}
const idleOnlyDigest=hash(renderOriginalGameFrame(res,fork,undefined,[],false).rgba);
// Batch201: state replay is unchanged; the caption raster was revised
// at Batch198. Both the native full framebuffer and the historical
// idle-only framebuffer must match independently, using the same fork.
const idleCaptionEvidence=verifyNaturalSignFrame(fork,87,false);
const oldIdle=legacyField(fork).w,oldIdleCaption=verifyNaturalSignFrame(oldIdle,87,false);
verifyFieldMarkerDifference('idle-only postbattle',fork,'3028845798037b2bed535d0305ce643113ae2dc898d3c60506785166a81798ee',false);
assert.equal(idleCaptionEvidence.nativeHash,idleOnlyDigest);
assert.equal(oldIdleCaption.legacyHash,renderChecks[0].expected);
assert.equal(idleCaptionEvidence.changedPixels,56);
assert.deepEqual(idleCaptionEvidence.bounds,[196,111,241,125]);
console.log('idle-only native/legacy caption comparison',JSON.stringify(idleCaptionEvidence));
const continued=[];
for(const d of [undefined,6,6,4,undefined]){
 const q=action(d),w=b.committedWorld,e=w.world.entry(w.entryId);
 assert.equal(b.phase,'field',b.reason);
 const row={d,point:point(),request:q.req,party:w.chnaParty.count,
 follower:{id:e.entities.records[0].field00,type:e.entities.records[0].field08,offset:e.entities.prefixValues[0],behavior:e.entities.records[0].field12},
 enemies:[48,49].map(i=>({slot:i,id:e.entities.records[i].field00,type:e.entities.records[i].field08})),
 money:b.committedScript.money,clock:w.globals.worldTime,completed:b.completedScripts.length,random:w.randomCursor};
 assert.equal(row.party,1);assert.equal(row.money,520);assert.equal(row.random,164);
 assert.deepEqual(row.enemies.map(e=>e.type),[3,3]);continued.push(row);
}
assert.deepEqual(continued.map(r=>r.point.frame),[1530,1530,1531,1531,1532]);
assert.equal(b.completedScripts.length,187);
assert.equal(b.committedWorld.leader.offset,24156);
renderChecks.push({stage:'continued-field',actual:hash(renderOriginalGameFrame(res,b.displayWorld).rgba),
 expected:'6de39ace2685062a2b51a61a68ee4093a1ae4e090372668e1023b3a337beea1c'});
naturalBattle.continued=continued;
if(checkpoint145){
 roundtrip145('victory continued field');
 // Replay additional ordinary callbacks against the saved state;
 // historical baseline frame/settlement assertions are above.
 const text=b.exportCheckpoint(),r=res.restoreCheckpoint(text,resumable);
 b.drainAudio();r.drainAudio();let compared=0;
 for(const d of [undefined,undefined,undefined,undefined]){
   if(!b.checkpointAvailable||!r.checkpointAvailable)break;
   b.tick(d);r.tick(d);
   assert.equal(b.phase,r.phase);assert.deepEqual(b.drainAudio(),r.drainAudio());
   if(b.checkpointAvailable&&r.checkpointAvailable){assert.equal(b.exportCheckpoint(),r.exportCheckpoint());compared++;}
 }
 assert(compared>=1);
 assert.deepEqual(checkpointEvidence.map(x=>x.label),['opening complete','cross-map field','recruited party','victory continued field']);
 naturalBattle.checkpoint145={checkpoints:checkpointEvidence,additionalReplay:compared,battleSaveRejected:true};
 b=res.restoreCheckpoint(text,resumable);b.drainAudio();
}
naturalBattle.nativeJournals=nativeJournals;
naturalBattle.frameClock={idleSweeps:journal.filter(s=>s.clock==='idle').length,actionSweeps:journal.filter(s=>s.clock==='action').length,
 preservedSlots:counterfactual.map(a=>a.slot),exactReplay:true,restoreMatches:true,idleOnlyDigest,idleCaptionEvidence,terminalDisplayUpdates,
 legacyIdleReferenceSweeps:558,
 ...(clock?{continuous:{idleUpdates:clock.idleUpdates,idleDraws:clock.idleDraws,actionUpdates:clock.actionUpdates,actionDraws:clock.actionDraws,sounds:clock.sounds.length}}:{})};
if(process.argv.includes('--local-frame-evidence'))fs.writeFileSync(process.argv[3]+'.local.json',
 JSON.stringify({entry:entryEvidence,preRestore:preRestoreEvidence,victory:victoryEvidence,continued:frameEvidence(b.committedWorld)}));
if(visual134){
  overlayEvidence(visualEvidence.field);
  naturalBattle.visual134=visualEvidence;
  assert(visualEvidence.battle.some(x=>x.visibleEffectRows>0));
  assert(visualEvidence.battle.some(x=>x.moved));
  assert(visualEvidence.battle.some(x=>x.hitGlyphs>0));
  assert(visualEvidence.battle.some(x=>x.modes.tint>0));
}
naturalBattle.markerFieldEvidence=markerFieldEvidence;
naturalBattle.guideMarkerEvidence=guideMarkerEvidence;
naturalBattle.renderChecks=renderChecks.map(r=>({...r,matched:r.actual===r.expected}));
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Natural pristine boot to first victory and subsequent field frames; native serial combat action route. Existing 112 exact outcome/field digest assertions retained with explicit terminal HP display drain and 558-scan historical counterfactual; not DOS differential.',naturalBattle},null,2)+'\n');
console.log(JSON.stringify({actions:nativeJournals.length,frames:nativeJournals.reduce((n,r)=>n+r.frames,0),callbacks:nativeJournals.reduce((n,r)=>n+r.callbacks,0),settlement:naturalSettlement,continued:continued.at(-1)}));

// A diagnostic report is retained even if the old render digest differs.
// Do not relabel an unmatched legacy reference as a passing oracle.
if(numericDiagnostic||process.argv.includes('--require-legacy-render'))
 assert(naturalBattle.renderChecks.every(r=>r.matched),'Natural postbattle render differs from Batch112 reference');
// Native mode has additional actor updates; the independent replay,
// exact restore, and independent native + historical idle-only
// caption raster counterfactuals above must pass. The two legacy hash comparisons remain reported, not
// relabeled as matches or used as an invented DOS oracle.

// Optional local handoff for the next natural route. Not a fixture
// shipped with the repository; only available after all assertions.
if(process.argv.includes('--export-local-checkpoint')){
 assert(checkpoint145&&b.checkpointAvailable);
 fs.writeFileSync(process.argv[3]+'.checkpoint',b.exportCheckpoint());
}
