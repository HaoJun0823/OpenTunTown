import {SM_BASE,SM_LENGTH} from './DosSave.js';
const COUNT=0x5ac95,ARRAY_BASE=0x5ac99,ARRAY_COUNT=0x42,STRIDE=0x320;
const FLAGS=0x5fdd9,TAIL=0x6ca1a,MAGIC=0x6e141;
export const RESTORE_SCALAR_WORDS=[
  [0x5a8c1,0x5a8c1],[0x5ac36,0x5ac36],[0x5ac79,0x5ac79],
  [0x5ac7d,0x5ac7d],[0x5b609,0x5a801],[0x6d7c9,0x6d7c9]
] as const;
export const RESTORE_CONTROL_BYTE=0x6ca22;
const offset=(address:number)=>address-SM_BASE;
const check=(bytes:Uint8Array)=>{
  if(bytes.length!==SM_LENGTH)throw new Error('Battle restore requires the documented SM memory span');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(v.getUint32(offset(MAGIC),true)!==0x24242424)throw new Error('SM terminator missing');
  const count=v.getUint32(offset(COUNT),true);
  if(count<5||count>200)throw new Error('Invalid post-battle entity count');
  return {v,count};
};
function tailEnd(v:DataView):number{
  // @34637..34640 / @3471E..3472B: first aligned word 2424h,
  // including that word. Reject early accidental sentinel for this model.
  for(let p=offset(TAIL);p+2<=v.byteLength;p+=2){
    if(v.getUint16(p,true)===0x2424){
      if(p<offset(MAGIC)||p>offset(MAGIC)+2)throw new Error('Unexpected early restore tail sentinel');
      return p+2;
    }
  }
  throw new Error('Restore tail sentinel absent');
}
function retained(v:DataView,count:number){
  return Array.from({length:count},(_,i)=>i).filter(i=>!!(v.getUint32(offset(FLAGS)+4*i,true)&2));
}
export interface BattleRestoreTransfer{
  bytes:Uint8Array;
  report:{entityCount:number;retainedSlots:number[];arrayCount:number;partySlots:number[];tailBytes:number;tailEndAddress:number;scalarWords:{from:number;to:number}[];controlByte:number};
}
/** Isolated transfer experiment for @34587..34752. The caller provides
 * the battle-entry reload baseline and the post-battle runtime image.
 * No DOS program execution, pointer dereference, MA mutation or save IO.
 * We require identical marker sets/counts rather than guessing how to
 * match a differently shaped reload image.
 * Does not execute @34757 onward or @346BA effect cleanup.
 * Returned bytes are intermediate research data, NOT a runnable save. */
export function projectBattleRestoreTransfer(baseline:Uint8Array,post:Uint8Array):BattleRestoreTransfer{
  const a=check(baseline),b=check(post);
  const indices=retained(b.v,b.count),before=retained(a.v,a.count);
  if(a.count!==b.count||indices.join(',')!==before.join(','))throw new Error('Battle restore marked-slot layout mismatch');
  const end=tailEnd(b.v);
  if(tailEnd(a.v)!==end)throw new Error('Battle restore tail layout mismatch');
  const bytes=baseline.slice(),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const copySlot=(i:number)=>{
    for(let j=0;j<ARRAY_COUNT;j++){
      const p=offset(ARRAY_BASE)+j*STRIDE+4*i;
      v.setUint32(p,b.v.getUint32(p,true),true);
    }
  };
  for(const i of indices)copySlot(i);
  const partySlots=[0,1,2,3,4];for(const i of partySlots)copySlot(i);
  bytes.set(post.subarray(offset(TAIL),end),offset(TAIL));
  for(const [from,to] of RESTORE_SCALAR_WORDS)v.setUint32(offset(to),b.v.getUint32(offset(from),true),true);
  v.setUint8(offset(RESTORE_CONTROL_BYTE),b.v.getUint8(offset(RESTORE_CONTROL_BYTE)));
  return {bytes,report:{entityCount:b.count,retainedSlots:indices,arrayCount:ARRAY_COUNT,partySlots,
    tailBytes:end-offset(TAIL),tailEndAddress:SM_BASE+end,scalarWords:RESTORE_SCALAR_WORDS.map(([from,to])=>({from,to})),controlByte:RESTORE_CONTROL_BYTE}};
}
