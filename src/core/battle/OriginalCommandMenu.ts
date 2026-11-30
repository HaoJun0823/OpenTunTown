import {readOriginalLeData} from '../resource/OriginalLeData.js';
export type OriginalCommand='attack'|'skill'|'item'|'stance';
export const ORIGINAL_COMMANDS:readonly OriginalCommand[]=['attack','skill','item','stance'];
export interface OriginalCommandMenuTables{
 frames:number[];opening:number[][];jitter:number[];
}
export interface OriginalCommandMenuState{
 owner:string; x:number;y:number;frame:number;highlight:number;
}
export interface OriginalCommandMenuGlyph{
 frameIndex:number;x:number;y:number;flipX?:boolean;command?:OriginalCommand;
}
/** 34F7B/34FC5 read three 40-byte opening records:
 * five X deltas followed by five Y deltas. 34FA6/34FF0
 * use the separately stored ten-dword jitter record. */
export function readOriginalCommandMenuTables(exe:Uint8Array):OriginalCommandMenuTables{
 const signed=(address:number,n:number)=>{
   const b=readOriginalLeData(exe,address,n*4),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
   return Array.from({length:n},(_,i)=>v.getInt32(i*4,true));
 };
 const frames=signed(0x59187,5),opening=Array.from({length:3},(_,i)=>signed(0x59107+i*40,10)),jitter=signed(0x590df,10);
 if(frames.some(x=>x<0||x>=399)||[...opening.flat(),...jitter].some(x=>Math.abs(x)>64))
   throw new Error('Invalid original command menu tables');
 return {frames,opening,jitter};
}
/** 3079F..3083F clamps the anchor, not the four icons
 * independently. Right/bottom limits are 294-26, 179-16. */
export function openOriginalCommandMenu(owner:string,x:number,y:number):OriginalCommandMenuState{
 if(!owner||![x,y].every(Number.isInteger)||x<0||x>319||y<0||y>199)throw new Error('Invalid original command menu anchor');
 return {owner,x:Math.min(268,Math.max(24,x)),y:Math.min(163,Math.max(16,y)),frame:0,highlight:-1};
}
function bases(s:OriginalCommandMenuState){
 return [{x:s.x,y:s.y-16},{x:s.x-24,y:s.y},{x:s.x+24,y:s.y},{x:s.x,y:s.y+16},{x:s.x,y:s.y}];
}
/** 35096 increments once per menu paint callback, 12 wraps
 * to 6. Browser repaint itself is read-only. */
export function advanceOriginalCommandMenu(s:OriginalCommandMenuState):OriginalCommandMenuState{
 return {...s,frame:s.frame===11?6:s.frame+1};
}
/** 30885..308C1 inclusive 24x24 hit bounds in fixed slot
 * order. 34F63..34F77 suppresses command clicks during opening. */
export function originalCommandMenuHit(s:OriginalCommandMenuState,x:number,y:number):number{
 if(s.frame<=5||![x,y].every(Number.isInteger))return -1;
 return bases(s).slice(0,4).findIndex(p=>x>=p.x&&x<=p.x+24&&y>=p.y&&y<=p.y+24);
}
/** Project the original menu bank. First the selected portrait,
 * then five icon rows in original order, selected row again on top.
 * The portrait frame comes from the party source-slot register. */
export function originalCommandMenuGlyphs(s:OriginalCommandMenuState,t:OriginalCommandMenuTables,portrait:number,partyDirection:number):OriginalCommandMenuGlyph[]{
 const deltas=s.frame<=5?t.opening[s.frame>>>1]:s.frame>=9?t.jitter:undefined;
 if(!Number.isInteger(s.frame)||s.frame<0||s.frame>11||s.highlight< -1||s.highlight>3||!Number.isInteger(portrait)||portrait<0)
   throw new Error('Invalid original command menu projection');
 const rows=bases(s).map((p,i)=>({frameIndex:t.frames[i]+Number(s.highlight===i),
   x:p.x+(deltas?.[i]??0),y:p.y+(deltas?.[i+5]??0),
   ...(i<4?{command:ORIGINAL_COMMANDS[i]}:{})}));
 return [{frameIndex:portrait,x:s.x-(partyDirection===4?6:1),y:s.y,flipX:partyDirection!==4},
   ...rows,...(s.highlight>=0?[{...rows[s.highlight]}]:[])];
}
/** 329A2..32A38: the original 28363 helper clamps -21..-1,
 * then the 800/1000h origin adjustment uses an unsigned screen
 * check. Native cursor coordinates are top-left +12 at selection.
 * The caller supplies the host pointer CENTER, and the currently
 * supported action's qualified roster. No alpha-hit substitution. */
export interface OriginalTargetBox{
 key:string;slot:number;screenX:number;screenY:number;offsetX:number;offsetY:number;frameWord:number;width:number;height:number;
}
export function originalTargetBoxOrigin(a:OriginalTargetBox){
 const coord=(p:number,delta:number,flag:number,bound:number)=>{
   let n=(p+delta)>>>0;
   if(n>=0xffffffeb)n=0;
   if(a.frameWord&flag){n=(n-128)>>>0;if(n>=bound)n=0;}
   return n;
 };
 return {x:coord(a.screenX,a.offsetX,0x800,320),y:coord(a.screenY,a.offsetY,0x1000,200)};
}
export function originalTargetAt(boxes:readonly OriginalTargetBox[],x:number,y:number){
 if(![x,y].every(Number.isInteger)||x<0||x>319||y<0||y>199)return undefined;
 for(const a of [...boxes].sort((a,b)=>a.slot-b.slot)){
   const p=originalTargetBoxOrigin(a);
   if(x>=p.x&&x<=p.x+a.width&&y>=p.y&&y<=p.y+a.height)return a.key;
 }
 return undefined;
}
