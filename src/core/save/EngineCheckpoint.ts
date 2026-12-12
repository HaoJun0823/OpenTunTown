import {validOriginalDaylight} from '../scene/OriginalDaylight.js';
import type {DevelopmentState} from '../item/PdaDevelopment.js';
import {SceneWorld} from '../scene/SceneWorld.js';
import {offsetToTile} from '../scene/SceneCatalog.js';
import {CinematicCamera} from '../scene/CinematicCamera.js';
import {validateChnaParty} from '../scene/ChnaParty.js';
import {validateOriginalInput} from '../scene/OriginalInputRegisters.js';
import type {AnimationFrame,AnimationCursor} from '../scene/Animation.js';
import type {MapwWorldState,MapwLiveActor} from '../scene/MapwWorldRuntime.js';
import type {OriginalGameResources} from '../scene/OriginalGame.js';
import {cloneScriptState,type ScriptState} from '../script/ScriptVM.js';
import {fingerprint} from './WebCheckpoint.js';
export const ENGINE_CHECKPOINT_FORMAT='OpenTunTown-engine-checkpoint';
export const ENGINE_CHECKPOINT_VERSION=1;
export const MAX_ENGINE_CHECKPOINT=16*1024*1024;
export interface EngineCheckpointState{
 mode:'boot'|'diagnostic';world:MapwWorldState;script:ScriptState;frames:number;
 completed:{scene:number;reference:number;cause:string}[];
 development?:DevelopmentState;
}
type SerializedWorld=Omit<MapwWorldState,'world'>;
interface EngineCheckpointPayload{
 mode:EngineCheckpointState['mode'];state:SerializedWorld;script:ScriptState;frames:number;
 completed:EngineCheckpointState['completed'];
 development?:DevelopmentState;
 edits:ReturnType<SceneWorld['exportEdits']>;
 music:ReturnType<SceneWorld['exportHuntMusic']>;
}
const uint=(n:unknown,max=0xffffffff):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=max;
const check=(ok:unknown,label:string)=>{if(!ok)throw new Error('Invalid engine checkpoint: '+label);};
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const jsonHash=(s:string)=>fingerprint(new TextEncoder().encode(s));
/** Full selected resource identity, not merely the current map.
 * CRC/FNV-style fingerprints detect accidental mismatches, not
 * malicious tampering; no authentication claim. */
export function engineResourceIdentity(files:ReadonlyMap<string,Uint8Array>){
 const rows=[...files].filter(([name])=>!name.toUpperCase().endsWith('.SAV'))
   .sort(([a],[b])=>a<b?-1:a>b?1:0).map(([name,bytes])=>[name,fingerprint(bytes)]);
 return JSON.stringify(rows);
}
function plainTree(value:unknown,depth=0,budget={left:1800000}):void{
 check(depth<=32&&--budget.left>=0,'data tree budget');
 if(value===null||typeof value==='boolean'||typeof value==='string')return;
 if(typeof value==='number'){check(Number.isSafeInteger(value),'integer data');return;}
 if(Array.isArray(value)){for(const item of value)plainTree(item,depth+1,budget);return;}
 check(obj(value),'plain data');
 for(const [k,v] of Object.entries(value as Record<string,unknown>)){
   check(!['__proto__','constructor','prototype'].includes(k),'reserved key');
   plainTree(v,depth+1,budget);
 }
}
export function encodeEngineCheckpoint(payload:unknown,source:string){
 const body=JSON.stringify(payload);
 check(typeof body==='string'&&body.length<=MAX_ENGINE_CHECKPOINT,'payload size');
 plainTree(JSON.parse(body));
 const text=JSON.stringify({format:ENGINE_CHECKPOINT_FORMAT,version:ENGINE_CHECKPOINT_VERSION,source,checksum:jsonHash(body),payload:JSON.parse(body)});
 check(text.length<=MAX_ENGINE_CHECKPOINT,'file size');
 return text;
}
export function decodeEngineCheckpoint(text:string,source:string):unknown{
 check(typeof text==='string'&&text.length<=MAX_ENGINE_CHECKPOINT,'file size');
 const e=JSON.parse(text);
 check(obj(e)&&e.format===ENGINE_CHECKPOINT_FORMAT&&e.version===ENGINE_CHECKPOINT_VERSION,'format/version');
 check(e.source===source,'resource fingerprint mismatch');
 check(obj(e.payload)&&typeof e.checksum==='string'&&e.checksum===jsonHash(JSON.stringify(e.payload)),'payload checksum');
 plainTree(e.payload);
 return e.payload;
}
const worldKeys=new Set(['entryId','globals','actors','detachedPathSlots','pathPool','lookupScratch','regionConversation','leader','randomCursor','viewportX','patches',
 'savedInteractionDirection','chnaInput','activeChapter','chnaLead','chnaCaptions','chnaLeadHidden','chnaRestoredLead','chnaCamera',
 'chnaSweepPhase','packedSweeps','chnaControls','elapsedSubtick','worldSubtick','chnaPalette','chnaTint','chnaParty','chnaAudio','chnaPresentation']);
function assertIdle(w:MapwWorldState){
 check(!w.pendingScript&&!w.fieldRegion&&!w.resumeProximity&&!w.interactionFacing&&!w.chnaLoads&&!w.chnaTemporaryLead,
   'suspended original owner');
 check(!w.chnaLeadHidden&&!!w.leader&&!!w.chnaLead,'ordinary visible field boundary');
 check(!w.chnaInput?.mouseButtons,'held mouse sample');
 check(w.chnaPresentation?.mapImageIndex===undefined,'active full-screen image');
}
/** Validate detached JSON and reconnect only immutable resources.
 * No script, GF step, MAPW sweep, random draw, scene spawn or
 * sound replay is executed by the restore path. */
export function restoreEngineCheckpoint(text:string,source:string,res:OriginalGameResources):EngineCheckpointState{
 const p=decodeEngineCheckpoint(text,source) as EngineCheckpointPayload;
 check(['boot','diagnostic'].includes(p.mode)&&uint(p.frames,Number.MAX_SAFE_INTEGER)&&Array.isArray(p.completed)&&p.completed.length<=100000,'host history');
 check(obj(p.state)&&Object.keys(p.state).every(k=>worldKeys.has(k)),'world fields');
 check(!p.script?.battle,'legacy battle journal');
 const script=cloneScriptState(p.script);
 if(p.development!==undefined){
   res.developmentCatalog.validate(p.development);
   check(script.flags.includes(52)&&script.flags.includes(53),'development tutorial ownership');
   check(!p.development.produced.length||script.flags.includes(54),'manufacturing tutorial ownership');
 }
 const world=SceneWorld.fromEdits(res.catalog,p.edits);
 check(Array.isArray(p.music)&&p.music.length<=res.catalog.ids.length,'header music edits');
 const music=new Set<number>();
 for(const row of p.music){
   check(obj(row)&&uint(row.header)&&uint(row.value,65535)&&!music.has(row.header),'header music edit');
   world.setFirstMusicWord(row.header,row.value);music.add(row.header);
 }
 const w:MapwWorldState={...p.state,world};
 assertIdle(w);
 check(uint(w.entryId,65535)&&uint(w.activeChapter,16)&&res.chapters.has(w.activeChapter!),'scene/chapter');
 const entry=world.entry(w.entryId),grid=res.loadMap(entry).grid;
 check(Array.isArray(w.actors)&&w.actors.length===entry.entities.records.length,'actor count');
 check(uint(w.randomCursor,8191)&&w.randomCursor!%4===0&&!!res.runtime.scriptRandom(w),'RNG cursor');
 check(w.packedSweeps===true&&uint(w.chnaSweepPhase,255)&&uint(w.elapsedSubtick,17)&&uint(w.worldSubtick,17),'world clock registers');
 const g=w.globals;
 check(obj(g)&&Array.isArray(g.flags)&&Array.isArray(g.variables)&&
   JSON.stringify(g.flags.slice().sort((a,b)=>a-b))===JSON.stringify(script.flags.slice().sort((a,b)=>a-b))&&
   JSON.stringify(g.variables)===JSON.stringify(script.variables),'shared script/global registers');
 check(uint(g.worldTime.hour)&&uint(g.worldTime.minute,59)&&uint(g.elapsedTime.hours)&&uint(g.elapsedTime.minutes,59)&&uint(g.mapFlags),'world time/flags');
 check(g.palette.base.length===3&&g.palette.target.length===3&&[...g.palette.base,...g.palette.target].every(v=>uint(v,65535))&&uint(g.palette.transition,255),'world tone registers');
 check(w.chnaTint===undefined||Array.isArray(w.chnaTint)&&w.chnaTint.length===6&&w.chnaTint.every(n=>uint(n,255)),'GF tint registers');
 const pal=w.chnaPalette!;
 check(obj(pal)&&[pal.current,pal.reference,pal.fadeBase,...(pal.saved?[pal.saved]:[])].every(a=>Array.isArray(a)&&a.length===768&&a.every(n=>uint(n,63)))&&uint(pal.renderControl,255),'VGA palette');
 check(!!w.chnaControls&&uint(w.chnaControls.control,255)&&
   [w.chnaControls.savedControl,w.chnaControls.hudX,w.chnaControls.hudY,w.chnaControls.dialogueTimer].every(v=>v===undefined||uint(v,65535)),'CHNA controls');
 check(!!w.chnaInput&&!!w.lookupScratch,'input/lookup registers');
 validateOriginalInput(w.chnaInput!);
 check(Object.values(w.lookupScratch!).every(n=>uint(n)),'lookup scratch');
 check(w.regionConversation===undefined||uint(w.regionConversation,0x7fff),'region conversation register');
 check(uint(w.savedInteractionDirection)&&!!w.chnaPresentation,'presentation registers');
 check(w.chnaPresentation!.daylight===undefined||validOriginalDaylight(w.chnaPresentation!.daylight),'daylight interpolation registers');
 validateChnaParty(w.chnaParty!);
 const lead=w.chnaLead!,anchor=w.leader!;
 check(lead.id===w.chnaParty!.slots[4].id&&uint(lead.animation,65535)&&lead.animation>0&&[0,2,4,6].includes(lead.direction),'leader identity');
 const pos=offsetToTile(grid,anchor.offset);
 check(uint(anchor.width,255)&&anchor.width>0&&uint(anchor.height,255)&&anchor.height>0&&pos.x+anchor.width<=grid.width&&pos.y+anchor.height<=grid.height,'leader footprint');
 check(w.chnaParty!.slots.slice(0,w.chnaParty!.count).every((s,i)=>entry.entities.records[i].field00===s.id),'party scene binding');
 check(!!w.chnaCamera,'camera');
 CinematicCamera.restore(w.chnaCamera!,{x:Math.max(0,grid.width-40),y:Math.max(0,grid.height-25)});
 check(w.viewportX===w.chnaCamera!.x*8,'viewport camera binding');
 const frame=(f:AnimationFrame)=>{
   check(obj(f)&&uint(f.spriteId,65535)&&f.spriteId>0&&uint(f.frameWord)&&uint(f.frameIndex,1023)&&typeof f.flipX==='boolean'&&
     [f.offsetX,f.offsetY,f.tileOffsetX,f.tileOffsetY].every(n=>Number.isSafeInteger(n)&&n>=-128&&n<=127)&&
     uint(f.footprintWidth,255)&&uint(f.footprintHeight,255),'animation pose');
   res.frame(f.spriteId,f.frameIndex);
 };
 const cursor=(c:AnimationCursor)=>{
   check(obj(c)&&uint(c.id,65535)&&c.id>0&&[0,2,4,6].includes(c.direction)&&typeof c.party==='boolean'&&
     uint(c.steps,Number.MAX_SAFE_INTEGER)&&uint(c.flags)&&typeof c.cycleEnd==='boolean','animation cursor');
   res.animations.validateCheckpointCursor(c);frame(c.frame);
 };
 frame(lead.frame);if(lead.cursor)cursor(lead.cursor);
 const actor=(a:MapwLiveActor)=>{
   check(obj(a)&&typeof a.prepared==='boolean'&&uint(a.remainingDelay,255),'live actor');
   check(a.renderFlags===undefined||a.renderFlags===0x20000&&!!a.pose,'GF render flags');
   check(a.variant===undefined||[0,2,4].includes(a.variant),'GF variant');
   check(a.battleMapPhase2===undefined||a.battleMapPhase2===true,'GF battle map variant');
   check([a.pathSlot,a.stalePathSlot].every(v=>v===undefined||uint(v,39))&&[a.target,a.contactWord].every(v=>v===undefined||uint(v)),'actor path/contact registers');
   if(a.pose)frame(a.pose);if(a.cursor)cursor(a.cursor);
   if(a.path){
     const q=a.path;
     check(uint(q.start)&&uint(q.target)&&Array.isArray(q.steps)&&q.steps.length<=500&&uint(q.index,q.steps.length),'actor path');
     for(const s of q.steps)check(uint(s.offset)&&[0,2,4,6].includes(s.direction)&&Array.isArray(s.cells)&&s.cells.length<=2&&s.cells.every(v=>uint(v)),'path step');
   }
 };
 for(const a of w.actors)actor(a);
 if(w.chnaRestoredLead){
   const r=w.chnaRestoredLead;
   check(uint(r.position),'restored temporary lead position');actor(r.actor);
   // Validate the retained hidden slot with the same packed record codec.
   validateCheckpointRecord(r.record,r.position);
 }
 check(obj(w.pathPool),'path buffer bank');
 for(const [k,b] of Object.entries(w.pathPool!)){
   check(String(Number(k))===k&&uint(Number(k),39),'path buffer index');
   validateCheckpointPathBuffer(b);
 }
 check(w.detachedPathSlots===undefined||Array.isArray(w.detachedPathSlots)&&w.detachedPathSlots.every(n=>uint(n,39)),'detached path descriptors');
 check(w.patches===undefined||Array.isArray(w.patches)&&w.patches.length<=65536,'MAPW patches');
 for(const q of w.patches??[])check(['MAPW','MAPWA'].includes(q.bank)&&uint(q.address)&&uint(q.target,65535),'MAPW operand patch');
 for(const q of p.completed)check(obj(q)&&uint(q.scene,65535)&&uint(q.reference,65535)&&['instruction','proximity','collision','system','interaction','region'].includes(q.cause),'script history record');
 // seedChna with no new inputs forks the current shared owner,
 // not seedRoom. No missing register is silently reinitialized.
 const state=res.runtime.seedChna(w,undefined,undefined);
 return {mode:p.mode,world:state,script,frames:p.frames,completed:structuredClone(p.completed),
   ...(p.development!==undefined?{development:structuredClone(p.development)}:{})};
}
import {writeEntitySection,type EntityRecord} from '../scene/EntityRecords.js';
function validateCheckpointRecord(record:EntityRecord,position:number){writeEntitySection({records:[record],prefixValues:[position]});}
export function saveEngineCheckpoint(s:EngineCheckpointState,source:string,res:OriginalGameResources){
 assertIdle(s.world);
 const {world,...state}=s.world;
 const payload:EngineCheckpointPayload={mode:s.mode,state,script:cloneScriptState(s.script),frames:s.frames,completed:structuredClone(s.completed),
   edits:world.exportEdits(),music:world.exportHuntMusic(),
   ...(s.development!==undefined?{development:structuredClone(s.development)}:{})};
 const text=encodeEngineCheckpoint(payload,source);
 // The writer must never issue a file its matching reader rejects.
 restoreEngineCheckpoint(text,source,res);
 return text;
}

/** A live native path cursor must still be able to reach FF. Released
 * buffers retain original residual bytes/cursor and are not normalized. */
export function validateCheckpointPathBuffer(value:unknown):void{
 check(obj(value)&&typeof value.busy==='boolean'&&uint(value.cursor,499),'path buffer');
 const b=value as {busy:boolean;cursor:number;bytes?:unknown};
 check(!b.busy||b.bytes!==undefined,'busy buffer payload');
 if(b.bytes!==undefined){
   check(Array.isArray(b.bytes)&&b.bytes.length===500&&b.bytes.includes(255)&&b.bytes.every(n=>[0,2,4,6,8,255].includes(n)),'path bytes');
   if(b.busy)check((b.bytes as number[]).indexOf(255,b.cursor)!==-1,'busy path cursor past terminator');
 }
}
