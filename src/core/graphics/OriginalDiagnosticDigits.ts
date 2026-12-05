import {readOriginalLeData} from '../resource/OriginalLeData.js';
export interface OriginalDiagnosticDigits{
 rows:Uint8Array;
 /** 11681/1168B initialize opaque mode and background 0.
  * Ink comes from the initialized executable; the debug flag screen
  * 29078/2908E can change it later (not tracked in this projection). */
 ink:number;background:number;
}
export function readOriginalDiagnosticDigits(exe:Uint8Array):OriginalDiagnosticDigits{
 return {rows:readOriginalLeData(exe,0x55c1a,110),ink:readOriginalLeData(exe,0x55bb5,1)[0],background:0};
}
export function originalFieldOffsetDiagnosticValues(actorId:number,gf:number,slot:number):[number,number,number,number]{
 if(![actorId,gf,slot].every(Number.isSafeInteger)||actorId<0||actorId>0xffffffff||
    gf<0||gf>0xffffffff||slot<0||slot>=190)throw new Error('Invalid original field diagnostic registers');
 const ebx=slot*4;
 // 135FA / 13605 / 13610 / 1361C:
 // the last TWO stores are EBX, not the values read into EAX!
 return [actorId,gf&0x7fff,ebx>>>16,ebx];
}
/** 21541 -> 2B1C0 -> 2AF84 -> 2AE8C: ten zero-padded decimal
 * digits, eight pixels wide, eleven rows, MSB first. Paint the four
 * numeric rows at their actual positions with startup ink/background.
 * The last row extends to y=200; clip to the host framebuffer rather
 * than emulate an unrelated offscreen memory write. The conditional
 * message / input wait at 215F0 is intentionally NOT emulated. */
export function paintOriginalFieldOffsetDiagnostic(pixels:Uint8Array,digits:OriginalDiagnosticDigits,values:readonly number[]){
 if(pixels.length!==320*200||digits.rows.length!==110||
    ![digits.ink,digits.background].every(n=>Number.isInteger(n)&&n>=0&&n<=255)||
    values.length!==4||values.some(n=>!Number.isSafeInteger(n)||n<0||n>0xffffffff))
   throw new Error('Invalid original numeric diagnostic framebuffer');
 const ys=[150,160,180,190];
 for(let i=0;i<4;i++){
   const text=String(values[i]).padStart(10,'0');
   for(let d=0;d<10;d++)for(let y=0;y<11&&ys[i]+y<200;y++){
     const bits=digits.rows[Number(text[d])*11+y];
     for(let x=0;x<8;x++)pixels[(ys[i]+y)*320+100+d*8+x]=(bits&(0x80>>>x))?digits.ink:digits.background;
   }
 }
}
