import {readOriginalLeData} from '../resource/OriginalLeData.js';
import type {OriginalLookupScratch} from './OriginalEntityLookup.js';
/** Original selector scratch dwords (slot190, EBX=2F8).
 * Each read is from the initialized executable, never a saved story.
 */
export function readOriginalLookupScratch(exe:Uint8Array):OriginalLookupScratch{
 const u=(address:number)=>new DataView(readOriginalLeData(exe,address+0x2f8,4).buffer).getUint32(0,true);
 return {position:u(0x5bc39),target:u(0x5fab9),screenX:u(0x5bf59),offsetX:u(0x5c599),
   direction:u(0x5b5f9),previousDirection:u(0x5b919),animation:u(0x5f159)};
}
