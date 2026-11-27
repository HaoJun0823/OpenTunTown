import type {ActionDefinition} from './BattleCatalog.js';
const u32=(n:number,label:string)=>{
  if(!Number.isSafeInteger(n)||n<0||n>0xffffffff)throw new RangeError('Invalid '+label);
  return n;
};
/** @31055 / @310A2 / @356C5. The caller supplies the already-resolved
 * doubling branch; its original counter, RNG and party conditions are not guessed. */
export function normalAttackPower(action:ActionDefinition,attack:number,doubled=false):number{
  const low=u32(attack,'attack')&65535;
  return (action.basePower+low*(doubled?2:1))>>>0;
}
/** @323AA..323BC: subtract defense, clamp the original signed-negative result. */
export function physicalDefenseStage(power:number,defense:number):number{
  const result=(u32(power,'power')-u32(defense,'defense'))>>>0;
  return result&0x80000000?0:result;
}
/** @325C5: original six-bit precedence, not a guessed elemental system.
 * `heal` means this helper sets bit0 of byte_58FF4. The caller decides
 * the final effect; no damage application or RNG is performed here.
 */
export function resistanceStage(power:number,mask:number,firstBit:number){
  let amount=u32(power,'power');u32(mask,'effect mask');u32(firstBit,'first effect bit');
  if(firstBit<32||(firstBit&(firstBit-1))!==0)throw new Error('Invalid effect bit group');
  if(mask&firstBit)return {amount:0,heal:false,suppressRandom:true};
  if(mask&(firstBit>>>1))return {amount:amount>>>1,heal:false,suppressRandom:false};
  if(mask&(firstBit>>>2))return {amount:(amount*3)>>>0,heal:false,suppressRandom:false};
  if(mask&(firstBit>>>3))return {amount:(amount+(amount>>>1))>>>0,heal:false,suppressRandom:false};
  if(mask&(firstBit>>>4))return {amount,heal:true,suppressRandom:false};
  if(mask&(firstBit>>>5))return {amount:amount>>>1,heal:true,suppressRandom:false};
  return {amount,heal:false,suppressRandom:false};
}
/** @2FB82 initial gauge. Remainder is supplied explicitly, not Math.random:
 * @21867 uses an original code-data stream not yet restored.
 */
export function initialGauge(cap:number,remainder:number,entityId:number):number{
  u32(cap,'gauge cap');u32(remainder,'remainder');
  if(entityId===0x182)return 0;
  const half=cap>>>1;
  if(half===0||remainder>=half)throw new Error('Invalid original RNG remainder for gauge cap');
  return Math.min(cap,half+remainder);
}
/** @31D7C..31DFD, eligible idle actor only.
 * Caller handles busy/dead/type/status eligibility, animation and UI.
 */
export function advanceGauge(current:number,cap:number,rate:number):number{
  u32(current,'gauge');u32(cap,'gauge cap');u32(rate,'gauge rate');
  if(current>=cap)return current;
  return Math.min(cap,(current+(rate>>>2))>>>0);
}
