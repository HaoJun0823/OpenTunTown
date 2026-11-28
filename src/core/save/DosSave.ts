import {SceneCatalog} from '../scene/SceneCatalog.js';
import {cloneScriptState,type ScriptState} from '../script/ScriptVM.js';
export const SM_BASE=0x5a71c;
export const SM_LENGTH=0x13a2d;
const MAGIC_ADDRESS=0x6e141;
const integer=(v:number,min:number,max:number,label:string)=>{
  if(!Number.isSafeInteger(v)||v<min||v>max)throw new Error(`Invalid ${label}: ${v}`);
  return v;
};
export interface SavedPartySlot{
  id:number;positionOffset:number;direction:number;animation:number;
  spriteId:number;frameWord:number;offsetX:number;offsetY:number;footprint:number;
}
export interface SavedFollower{
  rosterIndex:number;entityId:number;animation:number;conversation:number;
  field18:number;field11:number;field12:number;type:number;
}
export interface SavedRuntimeEntity{
  index:number;id:number;positionOffset:number;animation:number;direction:number;
  type:number;conversation:number;frameWord:number;resourceWord:number;
  offsetX?:number;offsetY?:number;footprint?:number;
  animationCursor?:number;previousDirection?:number;animationFlags?:number;pendingAnimation?:number;animationDelay?:number;animationMovement?:number;
}
export interface SavedCombatProfile{
  slot:number;hp:number;maxHp:number;shownHp:number;gauge:number;gaugeCap:number;
  mp?:number;maxMp?:number;
  actionParameter:number;evadeWord:number;runtimeFlags:number;persistentFlags:number;effectMarker:number;
}
export interface SavedEquipmentSlot{
      slot:number;equipment:number[];base:[number,number,number];
      calculated:[number,number,number];actionId:number;effectMask:number;
    }
    export interface DosSave{
  creativePoints?:number;
  sceneId:number;sceneName:string;camera:{x:number;y:number};state:ScriptState;
  party:SavedPartySlot[];followers:SavedFollower[];entities:SavedRuntimeEntity[];
  inventorySlots:number;recordSlots:number;equipmentSlots:SavedEquipmentSlot[];rngCursor:number;combatProfiles:SavedCombatProfile[];
}
/** The same initialized numeric register span is present in the
 * executable before any SM/MA save exists. No pointers are followed. */
export function readOriginalScriptRegisters(bytes:Uint8Array){
  if(bytes.length!==SM_LENGTH)throw new Error('Invalid original register span');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const word=(address:number)=>v.getUint32(address-SM_BASE,true);
  if(word(MAGIC_ADDRESS)!==0x24242424)throw new Error('Original register terminator missing');
  const flags:number[]=[];
  // @1F3CC uses the most significant bit first within each dword.
  for(let i=0;i<1600;i++)if(word(0x6d38d+4*(i>>>5))&(0x80000000>>>(i&31)))flags.push(i);
  const list=(address:number,capacity:number)=>{
    const out:number[]=[];let sentinel=-1,empty=false;
    for(let i=0;i<=capacity;i++){
      const id=word(address+i*4);
      if(id===65535){sentinel=i;break;}
      if(id===0)empty=true;
      else{
        if(empty)throw new Error('Non-contiguous original list');
        out.push(integer(id,1,65534,'list ID'));
      }
    }
    if(sentinel<0)throw new Error('Original list sentinel missing');
    return {out,sentinel};
  };
  const inventory=list(0x6ca55,293),records=list(0x6d491,204);
  const state=cloneScriptState({
    money:word(0x6ca1e),flags,recordIds:records.out,
    inventory:inventory.out.map((id,i)=>({id,count:word(0x6ceed+4*i)})),
    variables:Array.from({length:15},(_,i)=>word(0x6d455+4*i)),
  });
  return {state,inventorySlots:inventory.sentinel,recordSlots:records.sentinel};
}
/** @28C68 writes [5A71C, 6E141+8), exactly 80429 bytes in this version.
 * Read only the documented fields; no serialized runtime pointers are dereferenced.
 */
export function readDosState(bytes:Uint8Array):DosSave{
  if(bytes.length!==SM_LENGTH)throw new Error('SM save length does not match this DOS build');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const word=(address:number)=>v.getUint32(address-SM_BASE,true);
  const signed=(address:number)=>v.getInt32(address-SM_BASE,true);
  if(word(MAGIC_ADDRESS)!==0x24242424)throw new Error('SM save terminator missing');
  const directoryOffset=word(0x5ac11);
  if(directoryOffset%4)throw new Error('Unaligned saved scene index');
  const sceneId=integer(directoryOffset/4,4,65535,'scene ID');
  const sceneName=new TextDecoder('big5').decode(bytes.subarray(0x5ac15-SM_BASE,0x5ac15-SM_BASE+14)).replace(/^[\s$]+|[\s$\0]+$/g,'');
  const {state,inventorySlots,recordSlots}=readOriginalScriptRegisters(bytes);
  const partyCount=integer(word(0x5a73d),0,16,'party count');
  const party=Array.from({length:partyCount},(_,i)=>{
    const o=4*i;
    return {id:word(0x5a741+o),positionOffset:word(0x5a8c1+o),
      direction:word(0x5a801+o),animation:word(0x5ab81+o),
      spriteId:word(0x5a9c1+o)>>>16,frameWord:word(0x5a7c1+o),
      offsetX:signed(0x5aa81+o),offsetY:signed(0x5aac1+o),footprint:word(0x5ab01+o)};
  });
  const count=integer(word(0x6d7cd),0,5,'follower count');
  const followers=Array.from({length:count},(_,i)=>{
    const index=word(0x6d7d1+i*4);
    if(index%4||index>16)throw new Error('Invalid follower roster offset');
    return {rosterIndex:index/4,entityId:word(0x6d80d+index),animation:word(0x6d821+index),
      conversation:word(0x6d7e5+index),field18:word(0x6d7f9+index),field11:word(0x6d835+index),
      field12:word(0x6d85d+index),type:word(0x6d849+index)};
  });
  const entityCount=integer(word(0x5ac95),0,200,'runtime entity count');
  const entities=Array.from({length:entityCount},(_,i)=>{
    const o=4*i;
    return {index:i,id:word(0x5ac99+o),positionOffset:word(0x5bc39+o),
      animation:word(0x5f159+o),direction:word(0x5b5f9+o),type:word(0x5cef9+o),
      conversation:word(0x5e7f9+o),frameWord:word(0x5b2d9+o),resourceWord:word(0x5db79+o),
      offsetX:signed(0x5c599+o),offsetY:signed(0x5c8b9+o),footprint:word(0x5cbd9+o),
      animationCursor:word(0x5ee39+o),previousDirection:word(0x5b919+o),animationFlags:word(0x5fdd9+o),pendingAnimation:word(0x60a59+o),animationDelay:word(0x5d539+o),animationMovement:word(0x5d219+o)};
  });
  const equipmentSlots=Array.from({length:5},(_,slot):SavedEquipmentSlot=>{
      const o=slot*4;
      return {slot,equipment:Array.from({length:4},(_,j)=>word(0x6d94d+20*j+o)),
        base:[word(0x6d8d5+o),word(0x6d8e9+o),word(0x6d8fd+o)],
        calculated:[word(0x6d911+o),word(0x6d925+o),word(0x6d939+o)],
        actionId:word(0x6d885+o),effectMask:word(0x65559+o)};
    });
    const combatProfiles=Array.from({length:5},(_,slot):SavedCombatProfile=>{
      const o=slot*4;return {slot,hp:word(0x61d19+o),maxHp:word(0x62999+o),shownHp:word(0x62039+o),
        mp:word(0x62cb9+o),maxMp:word(0x62fd9+o),gauge:word(0x632f9+o),gaugeCap:word(0x63619+o),actionParameter:word(0x64f19+o),evadeWord:word(0x65879+o),runtimeFlags:word(0x5fdd9+o),persistentFlags:word(0x6d899+o),effectMarker:word(0x67179+o)};
    });
    return {creativePoints:word(0x6ca1a),equipmentSlots,combatProfiles,rngCursor:word(0x6d7c9),sceneId,sceneName,camera:{x:word(0x5ac79),y:word(0x5ac7d)},state,party,followers,entities,inventorySlots,recordSlots};
}
/** MA save writes exactly the first dword's byte count, excluding the
 * sentinel dword present in MAPA.EXE. Add it only in a private parser copy.
 */
export function readDosMap(bytes:Uint8Array,original:SceneCatalog):SceneCatalog{
  if(bytes.length<20||bytes.length>16*1024*1024)throw new Error('Invalid MA save length');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(v.getUint32(0,true)!==bytes.length||v.getUint32(12,true)!==0x4f4d4f44)
    throw new Error('MA save DOMO or declared length mismatch');
  const copy=new Uint8Array(bytes.length+4);copy.set(bytes);
  new DataView(copy.buffer).setUint32(bytes.length,65535,true);
  const result=new SceneCatalog(copy);
  if(result.ids.length!==original.ids.length||result.ids.some((id,i)=>id!==original.ids[i]))throw new Error('MA save scene directory differs from loaded version');
  for(const id of result.ids){
    const a=original.entry(id),b=result.entry(id);
    if(a.entryOffset!==b.entryOffset||a.headerOffset!==b.headerOffset||a.mapBlock!==b.mapBlock||a.gridIndex!==b.gridIndex||a.entities.records.length!==b.entities.records.length)
      throw new Error(`MA save incompatible scene ${id}`);
  }
  return result;
}
export function readDosPair(sm:Uint8Array,ma:Uint8Array,original:SceneCatalog){
  const state=readDosState(sm),catalog=readDosMap(ma,original),entry=catalog.entry(state.sceneId);
  if(state.sceneName!==entry.name||state.entities.length!==entry.entities.records.length)
    throw new Error('SM and MA save scene metadata disagree');
  return {save:state,catalog};
}
