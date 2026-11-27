import {SM_BASE,SM_LENGTH} from '../../../core/save/DosSave.js';
import {projectBattleRestoreTransfer} from '../../../core/save/BattleRestoreTransfer.js';

/** Only directly evidenced writes from ordinary defeat 47/25.
 * The five 589DC anchor words are outside SM; @33CD9 sets all
 * five to the ORC retreat anchor, @347C7..347EA restores four
 * follower slots, deliberately skipping the third anchor word.
 * This is NOT a DOS save, does not execute helper calls, and
 * cannot be substituted for a complete scene restoration. */
export const DEFEAT_FOLLOWER_ANCHOR_LANES=[0,1,3,4] as const;
export const DEFEAT_CLEARED_SLOT_FIELDS=[0x5f479,0x5ee39,0x5e4d9,0x5fdd9,0x632f9,0x5eb19] as const;
export const DEFEAT_LOW_WORD_FIELDS=[0x64f19,0x67179] as const;
const off=(a:number)=>a-SM_BASE;
const uint32=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff;
export function describeDefeatCleanup(retreatOffset:number){
 if(!uint32(retreatOffset)||retreatOffset%4)throw new Error('Invalid retreat anchor');
 return {
   preparedAnchors:Array<number>(5).fill(retreatOffset),
   followerPositions:DEFEAT_FOLLOWER_ANCHOR_LANES.map((anchorLane,slot)=>({slot,anchorLane,positionOffset:retreatOffset})),
   leadAnimation:23,leadPositionKnown:false as const,
   clearedSlotFields:[...DEFEAT_CLEARED_SLOT_FIELDS],lowWordFields:[...DEFEAT_LOW_WORD_FIELDS],
   defeatSkipsEnemyType3:true as const,
   complete:false as const,
   unresolved:['lead path and camera','MA/occupancy and animation helpers','effect cleanup and equipment recalculation','original runtime control restoration']
 };
}
/** @34761..348F1 direct stores only, on an isolated transfer result.
 * The caller supplies the five 5904F words captured by @2FA7A before
 * 47 (outside the SM range). Never infer them from post-47 flags.
 * 0x5A72C is a different control byte from 0x6CA22.
 * Keep all input buffers untouched. */
export function projectDefeatCleanup(baseline:Uint8Array,post:Uint8Array,retreatOffset:number,capturedFlags:readonly number[]){
 const plan=describeDefeatCleanup(retreatOffset);
 if(capturedFlags.length!==5||capturedFlags.some(n=>!uint32(n)))throw new Error('Expected five captured original party flag words');
 const transfer=projectBattleRestoreTransfer(baseline,post);
 const bytes=transfer.bytes,v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length!==SM_LENGTH)throw new Error('Invalid projected SM length');
 const get=(a:number)=>v.getUint32(off(a),true),set=(a:number,n:number)=>v.setUint32(off(a),n>>>0,true);
 const followers=get(0x6d7cd);
 // This scope covers four follower slots and a separate controllable lead.
 if(followers>4)throw new Error('Unsupported follower count for ordinary defeat projection');
 // 47 has set all five post-battle runtime types to 3 before 25.
 const pv=new DataView(post.buffer,post.byteOffset,post.byteLength);
 for(let slot=0;slot<5;slot++)if(pv.getUint32(off(0x5cef9+4*slot),true)!==3)
   throw new Error('Expected post-47 party type 3');
 // @34761..3477F direct stores; helpers before/after are not simulated.
 set(0x5ab81,23);set(0x5ab41,0);set(0x5aca9,0);set(0x5cf09,3);
 for(const row of plan.followerPositions)set(0x5bc39+4*row.slot,row.positionOffset);
 for(let slot=0;slot<5;slot++){
   const o=slot*4;
   for(const addr of DEFEAT_CLEARED_SLOT_FIELDS)set(addr+o,0);
   for(const addr of DEFEAT_LOW_WORD_FIELDS)set(addr+o,get(addr+o)&65535);
   set(0x6d899+o,capturedFlags[slot]&0x01000000);
 }
 for(let slot=0;slot<followers;slot++)set(0x5cef9+4*slot,17);
 v.setUint8(off(0x5a72c),v.getUint8(off(0x5a72c))&0xfc);
 return {bytes,report:{...plan,transfer:transfer.report,followers,partyTypes:Array.from({length:5},(_,i)=>get(0x5cef9+4*i)),
   retainedPersistentFlags:capturedFlags.map(n=>n&0x01000000)}};
}
