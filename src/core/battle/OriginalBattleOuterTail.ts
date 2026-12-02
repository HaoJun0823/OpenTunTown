import type {OriginalInterludeRow} from './OriginalInterludeSession.js';

/** @30153 MOV EAX,38h; @1F3CC converts the flag into
 * EBX=(index>>>5)*4 and EDX=80000000h >>> (index&31).
 * When flag56 is already set and the modal branch is not taken,
 * no instruction between 30163 and 302B6 changes EBX.
 * Thus the inherited flags at 302B6 are FDD9 physical slot 1.
 * This is not 8B2A (the last nonzero-phase dispatch offset).
 */
export function originalOuterFlagAddress(index:number){
 if(!Number.isInteger(index)||index<0||index>65535)throw new Error('Invalid native flag word');
 return {byteOffset:(index>>>5)*4,mask:0x80000000>>>(index&31)};
}
export function originalBattleOuterTail(rows:readonly OriginalInterludeRow[],flags:readonly number[],modal:boolean){
 if(typeof modal!=='boolean'||rows.length<5||rows.length>200||
    rows.some((r,i)=>r.slot!==i||!Number.isInteger(r.flags)||r.flags<0||r.flags>0xffffffff)||
    new Set(flags).size!==flags.length||flags.some(f=>!Number.isInteger(f)||f<0||f>=1600))
   throw new Error('Original outer tail requires complete physical flags bank');
 const {byteOffset,mask}=originalOuterFlagAddress(0x38);
 if(!flags.includes(0x38))
   return {kind:'tutorial-required' as const,reference:0x205,flag:0x38,byteOffset,mask};
 if(modal)return {kind:'modal-required' as const};
 return {kind:'interlude-boundary' as const,inheritedOffset:byteOffset,inheritedFlags:rows[byteOffset/4].flags};
}
