import type {OriginalHitDisplayMode} from './OriginalHitDisplay.js';
import type {HitActor} from './PhysicalHit.js';
import type {BattleActionActor} from './OriginalBattleAction.js';

export interface OriginalHitNumberInput{
 slot:number;screenX:number;screenY:number;offsetX:number;timer:number;amount:number;marker:number;
}
export interface OriginalHitGlyph{slot:number;frameIndex:number;x:number;y:number}
/** Read the same pre-increment values that 12F27 consumes. The
 * number renderer never commits HP, advances its timer or draws RNG. */
export function originalHitNumberInputs(actors:readonly BattleActionActor[],profiles:readonly {slot:number;actor:HitActor}[],mode:OriginalHitDisplayMode):OriginalHitNumberInput[]{
 const out:OriginalHitNumberInput[]=[];
 for(const {slot,actor:a} of profiles){
   if(!(a.flags&8)||mode==='bars'&&!(a.flags&16)||a.hpDisplayWord===undefined||a.hitDisplayAmount===undefined)continue;
   const p=actors.find(x=>x.slot===slot);
   if(!p||p.screenX===undefined||p.screenY===undefined||p.type===3)continue;
   out.push({slot,screenX:p.screenX|0,screenY:p.screenY|0,offsetX:p.frame.offsetX,
     timer:a.hpDisplayWord,amount:a.hitDisplayAmount,marker:a.effectMarker});
 }
 return out.sort((a,b)=>a.slot-b.slot);
}
/** 12F68..13116 + 132EA: MENU.WSK's three digit banks,
 * miss glyph, leading blanks, eight-pixel spacing, original
 * staggered height table. The 15 entries come from the EXE. */
export function originalHitGlyphs(input:OriginalHitNumberInput,offsets:readonly number[]):OriginalHitGlyph[]{
 const {slot,screenX,screenY,offsetX,timer,amount,marker}=input;
 if(offsets.length!==15||offsets.some(n=>!Number.isInteger(n)||n< -32768||n>32767)||
   ![slot,screenX,screenY,offsetX,timer,amount,marker].every(Number.isInteger)||amount<0||amount>999||
   timer<0||timer>0xffffffff||marker<0||marker>0xffffffff)throw new Error('Original hit-number projection outside three-digit register subset');
 const age=timer>>>17;if(age>=15)return [];
 let x=screenX+offsetX,ids:number[];
 if(marker&0x20000000)ids=[0x125,0x23,0x23];
 else{
   const base=marker&0x80000000?0x10e:marker&0x40000000?0x118:0x104;
   const hundreds=Math.floor(amount/100),tens=Math.floor(amount/10)%10;
   ids=[base+hundreds,base+tens,base+amount%10];
   if(!hundreds){ids[0]=0x23;x-=8;if(!tens){ids[1]=0x23;x-=8;}}
 }
 const out:OriginalHitGlyph[]=[];
 for(let i=0;i<=Math.min(2,age);i++)
   out.push({slot,frameIndex:ids[i],x:x+30+8*i,y:screenY+offsets[age-i]});
 return out;
}
