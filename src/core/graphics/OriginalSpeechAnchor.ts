import type {DialogueInstruction} from '../script/ChapterScripts.js';
import type {MapwWorldState} from '../scene/MapwWorldRuntime.js';
import {lookupOriginalPartyFirst} from '../scene/OriginalEntityLookup.js';
import {originalMapByteAnchor} from '../scene/SceneCatalog.js';
import type {TileGrid} from './MapGraphics.js';

/** Screen anchor before @1F106. offsetY is the optional signed GF
 * drawing offset, not the image height and not part of the Y anchor. */
export interface OriginalSpeechAnchor{x:number;y:number;player:boolean;offsetY?:number}

/** Read-only projection of CHNA 1D (@1FA68). It shares the existing
 * independent-lead / live-map lookup order, not the resident roster.
 * Only project actors with a usable visible field pose. Native lookup
 * diagnostics and actor flag writes are not implemented here. */
export function projectSelectedSpeechAnchor(i:DialogueInstruction,w:MapwWorldState,grid:TileGrid){
 if(i.opcode!==0x1d||i.speaker!=='selected-entity'||i.entitySelector===undefined||!w.chnaCamera||!w.chnaLead)return undefined;
 const entry=w.world.entry(w.entryId),sec=entry.entities;
 const q=lookupOriginalPartyFirst([w.chnaTemporaryLead?0:w.chnaLead.id],sec.records,i.entitySelector,
  w.chnaTemporaryLead?undefined:w.chnaRestoredLead?.record);
 const anchor=(offset:number,offsetX:number,offsetY:number,player:boolean,independent:boolean):OriginalSpeechAnchor|undefined=>{
  try{
   const p=originalMapByteAnchor(grid,offset),cam=w.chnaCamera!,extra=independent?10:0;
   const x=p.pixelX-cam.x*8+offsetX+extra,y=p.pixelY-cam.y*8+extra;
   return Number.isSafeInteger(x)&&Number.isSafeInteger(y)?{x,y,player,offsetY}:undefined;
  }catch{return undefined;}
 };
 // @1FA72 -> @1F974: same coordinate formulas as independent lead.
 if(q.bank==='independent'){
  if(!w.leader||w.chnaLeadHidden||w.chnaTemporaryLead)return undefined;
  return anchor(w.leader.offset,w.chnaLead.frame.offsetX,w.chnaLead.frame.offsetY,true,true);
 }
 // @1FA7E..1FA8F explicitly replaces the miss index with map slot0,
 // NOT the independent lead. A dormant slot0 has no visible projection.
 const slot=q.miss?0:q.slot,r=sec.records[slot],f=w.actors[slot]?.pose;
 // The field compositor excludes these types and unused follower slots.
 // Do not seek another matching ID if the original first match is hidden.
 if(!r?.field00||!f||[3,8,9,10,11,13,14].includes(r.field08)||
  slot<5&&slot>=(w.chnaParty?.count??0)&&!(slot===4&&w.chnaTemporaryLead)||
  slot===4&&!w.chnaTemporaryLead&&w.chnaRestoredLead)return undefined;
 // @1F0AC..1F106: screen X + GF X offset; screen Y without GF Y;
 // only map actor ID1 uses the independent-lead skin (base frame 0).
 return anchor(sec.prefixValues[slot],f.offsetX,f.offsetY,r.field00===1,false);
}
