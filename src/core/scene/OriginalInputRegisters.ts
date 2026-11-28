import {readOriginalLeData} from '../resource/OriginalLeData.js';
/** Four native globals, distinct from CHNA control byte 6CA22.
 * 575FD and 57699 are the branch inputs to 69; 75FE bit1 and
 * 7616 control the original input/cursor mode. The host supplies
 * mouse samples separately; no synthetic click is generated. */
export interface OriginalInputRegisters{
 menuLatch:number;mouseButtons:number;modeBits:number;cursorMode:number;
}
export function validateOriginalInput(s:OriginalInputRegisters){
 const byte=(v:number)=>Number.isInteger(v)&&v>=0&&v<=255;
 if(!byte(s.menuLatch)||!byte(s.modeBits)||!byte(s.cursorMode)||
    !Number.isInteger(s.mouseButtons)||s.mouseButtons<0||s.mouseButtons>0xffffffff)
   throw new Error('Invalid original input registers');
}
export function readOriginalInputRegisters(exe:Uint8Array):OriginalInputRegisters{
 const byte=(a:number)=>readOriginalLeData(exe,a,1)[0];
 const dword=(a:number)=>new DataView(readOriginalLeData(exe,a,4).buffer).getUint32(0,true);
 return {menuLatch:byte(0x575fd),mouseButtons:dword(0x57699),modeBits:byte(0x575fe),cursorMode:byte(0x57616)};
}
export function originalInputBranch(s:OriginalInputRegisters){
 validateOriginalInput(s);return s.menuLatch!==0||s.mouseButtons!==0;
}
export function setOriginalInputMode(s:OriginalInputRegisters,enabled:boolean){
 validateOriginalInput(s);
 return {...s,modeBits:enabled?s.modeBits|2:s.modeBits&0xfd,cursorMode:enabled?1:0};
}
