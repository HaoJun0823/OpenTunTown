/** Real original boot and normal input replay; no injected CHNA events.
 * Usage: node tools/verify-speech-anchor-276.mjs <TunTown> <report.json> [local-opening-checkpoint]
 * If requested, export a private, genuine field checkpoint before the first
 * ordinary update. Do not include this checkpoint in the source release. */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {projectSelectedSpeechAnchor} from '../.lsk-check/src/core/graphics/OriginalSpeechAnchor.js';
import {projectOriginalSpeechBubble} from '../.lsk-check/src/core/graphics/OriginalSpeechBubble.js';
import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {markInitialOccupancy} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {scanOriginalFieldContact,originalContactSlot} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
const [dir,out,checkpoint]=process.argv.slice(2);if(!dir||!out)throw Error('Original TunTown directory and report required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true});
const files=new Map(selected.files.filter(f=>!f.name.endsWith('.SAV')).map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const hash=b=>createHash('sha256').update(b).digest('hex'),exe=files.get('TUNTOWN.EXE')??new Uint8Array(fs.readFileSync(path.join(dir,'TunTown.EXE')));
const fingerprint=hash(exe);assert.equal(fingerprint,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const ranges=[[0x1fa1b,0x1fa94],[0x1f0ac,0x1f106],[0x1f974,0x1f9b1]].map(([a,b])=>({start:a.toString(16),endExclusive:b.toString(16),sha256:hash(exe.subarray(0x19e00+a-0x10000,0x19e00+b-0x10000))}));
const res=new OriginalGameResources(files),b=res.boot();
const witnesses=[],skipped=[];let selectedEvents=0,events=0;
function observe(){
 const e=b.event;if(e?.kind!=='dialogue'||e.instruction.opcode!==0x1d)return;
 selectedEvents++;const i=e.instruction,w=b.displayWorld,entry=w.world.entry(w.entryId),grid=res.loadMap(entry).grid;
 // Independent calculation from current positions and original register formula.
 // Include dormant first matches and the restored slot4 shadow in search order.
 const id=i.entitySelector,independent=id===(w.chnaTemporaryLead?0:w.chnaLead?.id);
 const slot=independent?-1:entry.entities.records.findIndex((r,n)=>(n===4&&!w.chnaTemporaryLead?w.chnaRestoredLead?.record??r:r).field00===id);
 const at=independent?-1:slot===-1?0:slot;
 const before=JSON.stringify([w.leader,w.chnaLead,w.chnaCamera,w.actors,entry.entities,w.chnaParty,b.displayScript]);
 const anchor=projectSelectedSpeechAnchor(i,w,grid);
 assert.equal(JSON.stringify([w.leader,w.chnaLead,w.chnaCamera,w.actors,entry.entities,w.chnaParty,b.displayScript]),before);
 const info={scene:w.entryId,chapter:w.activeChapter,offset:i.offset,selector:id,slot:at,miss:!independent&&slot===-1};
 if(!anchor){skipped.push({...info,reason:'no visible anchor'});return;}
 const offset=independent?w.leader.offset:entry.entities.prefixValues[at],f=independent?w.chnaLead.frame:w.actors[at].pose,delta=offset-grid.dataOffset,stride=grid.width*4;
 assert.deepEqual(anchor,{x:2*(delta%stride)-8*w.chnaCamera.x+f.offsetX+(independent?10:0),y:8*Math.floor(delta/stride)-8*w.chnaCamera.y+(independent?10:0),player:independent||entry.entities.records[at].field00===1});
 const q=projectOriginalSpeechBubble(i,anchor,{...w.chnaPresentation?.screenTextStyle??res.initialScreenTextStyle,ink:0,shadow:0,plain:true,outline:undefined});
 if(!q||!q.text.glyphs.every(g=>res.chainFont.glyph(g.code,false))||b.movieFrame||b.scrollFrame||w.chnaPresentation?.mapImageIndex!==undefined||i.dialogue.text!==e.text){skipped.push({...info,reason:'not a supported field bubble'});return;}
 witnesses.push({...info,anchor,rectangle:q.rectangle,glyphs:q.text.glyphs.length,borderTiles:q.glyphs.length,frame:b.frameCount,textHash:hash(Buffer.from(e.text))});
}
function advance(){observe();events++;const e=b.event;assert(e&&!['battle'].includes(e.kind),b.reason);b.advance(e.kind==='choice'?0:undefined);}
for(let n=0;b.phase==='boot'&&n<1000;n++)advance();assert.equal(b.phase,'menu',b.reason);b.selectTitle(0);
for(let n=0;b.phase==='boot'&&n<5000;n++)advance();assert.equal(b.phase,'field',b.reason);assert.equal(b.committedWorld.entryId,8);
assert.equal(b.completedScripts.length,4);
if(checkpoint&&b.checkpointAvailable)fs.writeFileSync(checkpoint,b.exportCheckpoint());
// Match the historical natural guide path through first pointer/keyboard talks.
b.tick();
if(checkpoint&&!fs.existsSync(checkpoint)&&b.checkpointAvailable)fs.writeFileSync(checkpoint,b.exportCheckpoint());
for(const [x,y,ref] of [[200,80,618],[270,90,617],[310,60,614]]){
 assert.equal(b.pointerTarget(x,y)?.reference,ref);b.interact(x,y);
 for(let n=0;b.phase==='script'&&n<100;n++)advance();assert.equal(b.phase,'field',b.reason);b.tick(6);
}
b.mouseMove(184,126);b.tick(4);for(const d of [6,6,6,6,0])b.tick(d);b.talk();b.tick();for(const d of [0,0])b.tick(d);b.talk();assert.equal(b.phase,'script',b.reason);advance();assert.equal(b.phase,'field',b.reason);b.tick();
for(const d of [2,2,2,4,4,4,4,undefined,6,6,4,4,0,0,2,2,undefined,6,6,4,4,0,0]){b.tick(d);assert.equal(b.phase,'field',b.reason);}
let guideSelected=false;
for(let n=0;n<420&&b.phase==='field';n++){
 const w=b.committedWorld,e=w.world.entry(w.entryId),g=res.loadMap(e).grid,p=offsetToTile(g,w.leader.offset),guide=offsetToTile(g,e.entities.prefixValues[6]);
 assert.equal(w.entryId,8);
 if(e.entities.records[6].field14===504&&Math.abs(p.x-guide.x)<=5&&Math.abs(p.y-guide.y)<=4){
  const hitGrid=markInitialOccupancy(g,e),hit=scanOriginalFieldContact(hitGrid,w.leader,w.chnaLead.direction,!!(w.chnaControls.control&8));
  const slot=hit?originalContactSlot(hitGrid,e.entities,hit.cell,j=>w.actors[j].contactWord??e.entities.records[j].field18):undefined;
  if(slot===6){b.talk();guideSelected=true;break;}
  const c=w.chnaCamera,f=w.actors[6].pose,size=res.frame(f.spriteId,f.frameIndex),x=Math.max(0,Math.min(319,(guide.x-c.x)*8+f.offsetX+Math.floor(size.width/2))),y=Math.max(0,Math.min(199,(guide.y-c.y)*8+f.offsetY+Math.floor(size.height/2)));
  if(b.pointerTarget(x,y)?.slot===6){b.interact(x,y);guideSelected=true;break;}
 }
 b.tick(p.y<29?2:p.y>29?0:p.x>guide.x+2?4:p.x<guide.x-2?6:undefined);
}
assert(guideSelected);assert.equal(b.committedWorld.pendingScript.reference,504);
for(let n=0;b.phase==='script'&&n<1500;n++)advance();assert.equal(b.phase,'field',b.reason);assert.equal(b.committedWorld.entryId,502);assert.equal(b.completedScripts.length,9);
assert(witnesses.length>0,'No actual selected-entity bubble on the natural route');
const report={scope:'Actual original boot and natural guide dialogue, through committed recruitment room502; anchor projection only (not browser or DOS equivalence).',originalExeSha256:fingerprint,ranges,events,selectedEvents,witnesses,skipped,final:{scene:b.committedWorld.entryId,frame:b.frameCount,completed:b.completedScripts.length}};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({events,selectedEvents,witnesses:witnesses.length,skipped:skipped.length,final:report.final,examples:witnesses.slice(0,3)},null,2));
