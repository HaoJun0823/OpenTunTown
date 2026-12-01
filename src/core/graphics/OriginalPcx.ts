import {readOriginalLeData} from '../resource/OriginalLeData.js';
import type {IndexedMovieFrame} from './MovieArchive.js';

export interface OriginalDemoEntry{path:string;delayTicks:number}
/** 15683 formats the four decimal digits in the original MVE
 * filename. Only the verified four-digit range is admitted. */
export function originalPcxPath(id:number){
 if(!Number.isInteger(id)||id<0||id>9999)throw new Error('Original PCX number outside filename range');
 return 'MVE/S'+String(id).padStart(4,'0')+'.PCX';
}
/** 15CF9..15D6B consumes 21 records of 19 bytes at 51C95.
 * Read filenames/delays from the user's EXE, not bundled assets. */
export function readOriginalDemoImages(exe:Uint8Array):OriginalDemoEntry[]{
 const b=readOriginalLeData(exe,0x51c95,21*19),result:OriginalDemoEntry[]=[];
 for(let i=0;i<21;i++){
   const r=b.subarray(i*19,i*19+19),end=r.indexOf(0);
   if(end<0||end>=18)throw new Error('Original demo filename lacks terminator');
   const path=String.fromCharCode(...r.subarray(0,end)).trimEnd().replace(/^C:/,'').replaceAll('\\','/').toUpperCase();
   if(!/^DEMO\/[A-Z0-9_]{1,8}\.PCX$/.test(path)||!r[18])throw new Error('Unsupported original demo record');
   result.push({path,delayTicks:r[18]<<9});
 }
 return result;
}
/** 15D79/15E08: native reads xmax/ymax +1 and treats C0 as
 * a literal, >C0 as a repeat. 15EA8 scans the palette marker
 * then shifts RGB bytes right twice. The confirmed full-screen
 * subset has zero origin, no row padding, exactly 64000 indices.
 * Strict bounds reject malformed rows and unsupported PCX modes. */
export function decodeOriginalPcx(bytes:Uint8Array,index=0):IndexedMovieFrame{
 if(bytes.length<897)throw new Error('Truncated original PCX');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const w=(p:number)=>v.getUint16(p,true);
 if(bytes[0]!==10||bytes[1]!==5||bytes[2]!==1||bytes[3]!==8||w(4)||w(6)||w(8)!==319||w(10)!==199||bytes[65]!==1||w(66)!==320)
   throw new Error('Unsupported original full-screen PCX shape');
 const indices=new Uint8Array(64000),paletteAt=bytes.length-769;
 let p=128,d=0;
 for(let y=0;y<200;y++){
   const end=(y+1)*320;
   while(d<end){
     if(p>=paletteAt)throw new Error('Truncated original PCX pixels');
     let color=bytes[p++],n=1;
     if(color>0xc0){n=color-0xc0;if(p>=paletteAt)throw new Error('Truncated original PCX repeat');color=bytes[p++];}
     if(d+n>end)throw new Error('Original PCX repeat crosses row');
     indices.fill(color,d,d+n);d+=n;
   }
 }
 if(p!==paletteAt||bytes[p]!==12||bytes[p+1]||bytes[p+2]||bytes[p+3])
   throw new Error('Original PCX palette marker not at verified boundary');
 const palette6=bytes.slice(p+1).map(x=>x>>>2);
 return {index,indices,palette6,kind:'full',written:64000,skipped:0};
}
