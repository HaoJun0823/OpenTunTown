/**
 * Original 212F5/21348/21360 and 2F194. The two CD modes
 * are independent of modern save/load. No host TOC is fabricated.
 * Undefined probe means the caller has not bound the native
 * service; no-drive and a successfully read TOC are distinct.
 */
export type OriginalCdProbe={kind:'no-drive'}|{kind:'toc';trackCount:number};
export interface OriginalMediaState{
 mode:number;currentCode:number;acceptedCode:number;
}
export type OriginalCdCheck={state:OriginalMediaState;accepted:boolean;fallback?:number};
const uint=(v:number,max=0xffffffff)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
export function validateOriginalMediaState(s:Readonly<OriginalMediaState>){
 if(!uint(s.mode,255)||!uint(s.currentCode)||!uint(s.acceptedCode))throw new Error('Invalid original media registers');
}
/** A completed TOC query updates the first dword of 8268 even
 * when the expected track count mismatches. A drive-index miss
 * at 2F19E returns zero without changing that dword. Partial
 * hardware failures after IOCTL writes are not this contract. */
export function checkOriginalCd(s:Readonly<OriginalMediaState>,expected:number,fallback:number,probe:OriginalCdProbe):OriginalCdCheck{
 validateOriginalMediaState(s);
 if(!uint(expected,65535)||!uint(fallback,65535))throw new Error('Invalid original CD condition operands');
 if(probe.kind==='no-drive')return {state:{...s},accepted:false,fallback};
 if(probe.kind!=='toc'||!uint(probe.trackCount,255)||!probe.trackCount)throw new Error('Invalid completed original CD TOC');
 const state={...s,currentCode:probe.trackCount};
 if(probe.trackCount!==expected)return {state,accepted:false,fallback};
 return {state:{...state,acceptedCode:expected},accepted:true};
}
/** 21348/21360; 37h is the original first-disc identity, not a
 * new game or save-slot selector. */
export function originalMediaBranch(s:Readonly<OriginalMediaState>,op:0x75|0x76,args:readonly number[]):number|undefined{
 validateOriginalMediaState(s);
 if(args.length!==(op===0x75?1:2)||args.some(v=>!uint(v,65535)))throw new Error('Invalid original media condition operands');
 if(op===0x75)return s.mode!==1?args[0]:undefined;
 return s.mode===1&&s.currentCode!==s.acceptedCode?(s.acceptedCode===0x37?args[0]:args[1]):undefined;
}
