import {readOriginalLeData} from '../resource/OriginalLeData.js';
export type StockTab=0|1|2;
export const STOCK_MENU_ROWS=6,STOCK_MENU_CAPACITY=50;
export interface StockMenuEntry{
 id:number;name:string;rawName:number[];description:string;itemFlags:number;
 actionId:number;actionFlags:number;count?:number;mpCost:number;requiredMp?:number;itemDebit?:0|1;targets:string[];
 reason?:string;
}
export interface StockCursor{offsetBytes:number;row:number}
export interface StockMenuCache{tab:StockTab;cursors:[StockCursor,StockCursor,StockCursor]}
export interface OriginalStockMenuTables{tabs:number[];colors:number[];skillTab:StockTab;itemTab:StockTab}
export interface StockMenuView{
 owner:string;skill:boolean;tab:StockTab;cursor:StockCursor;rows:(StockMenuEntry|null)[];
 count:number;canUp:boolean;canDown:boolean;mp?:number;chosenId?:number;
}
export function readOriginalStockMenuTables(exe:Uint8Array):OriginalStockMenuTables{
 const b=readOriginalLeData(exe,0x58b34,12),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const tabs=Array.from({length:3},(_,i)=>v.getUint32(i*4,true));
 const colors=Array.from(readOriginalLeData(exe,0x592fb,3));
 const word=(address:number)=>new DataView(readOriginalLeData(exe,address,4).buffer).getUint32(0,true) as StockTab;
 const skillTab=word(0x592d3),itemTab=word(0x592e7);
 if(tabs.some(x=>x<1||x>=399)||![skillTab,itemTab].every(x=>x<=2))throw new Error('Invalid original stock menu tables');
 return {tabs,colors,skillTab,itemTab};
}
export function initialStockMenuCache(tab:StockTab):StockMenuCache{
 return {tab,cursors:[{offsetBytes:0,row:0},{offsetBytes:0,row:0},{offsetBytes:0,row:0}]};
}
/** 31386..31403: ordered category priority, before the excluded
 * flags. Source dword list terminates at zero. Six is the
 * original empty sentinel and never occupies a populated slot. */
export function originalStockTab(flags:number):StockTab|undefined{
 if(flags&0x80)return 0;if(flags&0x40)return 1;
 if(flags&0xa100)return undefined;return 2;
}
export function groupOriginalStockRows(entries:readonly StockMenuEntry[]){
 const groups:[StockMenuEntry[],StockMenuEntry[],StockMenuEntry[]]=[[],[],[]];
 for(const e of entries){
   if(!e.id)break;
   if(e.id===6)continue;
   const tab=originalStockTab(e.itemFlags);if(tab===undefined)continue;
   if(groups[tab].length>=STOCK_MENU_CAPACITY-1)
     throw new Error('Original stock category exceeds bounded sentinel capacity');
   groups[tab].push(e);
 }
 return groups;
}
/** 91C3 is a byte offset and 91C7 is a visible row. Native
 * six-row viewport scrolls by one DWORD at its edges.
 * Clamp stale cache when an item is removed; never read past
 * the original 50-DWORD category partition. Blank rows may
 * be focused, but confirmation is rejected. */
export function normalizeStockCache(cache:StockMenuCache,groups:readonly StockMenuEntry[][]):StockMenuCache{
 if(![0,1,2].includes(cache.tab)||cache.cursors.length!==3||groups.length!==3)throw new Error('Invalid original stock menu cache');
 const cursors=cache.cursors.map((c,i)=>{
   if(!Number.isInteger(c.offsetBytes)||c.offsetBytes<0||c.offsetBytes%4||!Number.isInteger(c.row)||c.row<0||c.row>5)
     throw new Error('Invalid original stock menu cursor');
   return {offsetBytes:Math.min(c.offsetBytes,Math.max(0,groups[i].length-6)*4),row:c.row};
 }) as StockMenuCache['cursors'];
 return {tab:cache.tab,cursors};
}
export type StockMenuInput={kind:'up'|'down'}|{kind:'tab';tab:StockTab}|{kind:'row';row:number};
export function advanceOriginalStockMenu(cache:StockMenuCache,groups:readonly StockMenuEntry[][],input:StockMenuInput){
 const s=normalizeStockCache(cache,groups),c=s.cursors[s.tab],n=groups[s.tab].length;
 if(input.kind==='tab'){
   if(![0,1,2].includes(input.tab))throw new Error('Invalid original stock tab');s.tab=input.tab;
 }else if(input.kind==='row'){
   if(!Number.isInteger(input.row)||input.row<0||input.row>5)throw new Error('Invalid original stock row');c.row=input.row;
 }else if(input.kind==='up'){
   if(c.row>0)c.row--;else if(c.offsetBytes>0)c.offsetBytes-=4;
 }else if(input.kind==='down'){
   if(c.row<5)c.row++;else if(c.offsetBytes/4+6<n)c.offsetBytes+=4;
 }else throw new Error('Invalid original stock menu input');
 return s;
}
export function projectOriginalStockMenu(owner:string,skill:boolean,cache:StockMenuCache,groups:readonly StockMenuEntry[][],mp?:number,chosenId?:number):StockMenuView{
 const q=normalizeStockCache(cache,groups),c=q.cursors[q.tab],group=groups[q.tab],start=c.offsetBytes/4;
 return {owner,skill,tab:q.tab,cursor:c,rows:Array.from({length:6},(_,i)=>group[start+i]??null),
   count:group.length,canUp:!!(c.row||c.offsetBytes),canDown:c.row<5||start+6<group.length,mp,chosenId};
}
/** 319F3..31A18 before phase14 clears the low action word. */
export function originalStockConfirmReason(flags:number,mp:number|undefined){
 if(!(flags&0x80000000))return 'battle-disabled' as const;
 if(mp===undefined||mp<(flags&65535))return 'mp-insufficient' as const;
 return undefined;
}
/** 32BEF..32C6E, EAX=0 means accepted. Source and target
 * equality is the actual physical slot identity. No HP>0
 * replacement: the original defeat bit selects revival. */
export function originalStockTargetEligible(sourceKey:string,target:{key:string;flags:number;entityType:number},actionFlags:number){
 if(!(target.flags&0x80000000)||target.flags&0x80000||target.entityType===3)return false;
 if(target.flags&4)return !!(actionFlags&0x100000);
 return target.key!==sourceKey||!!(actionFlags&0x20000000);
}
/** Original panel 2EC34: read the existing indexed background,
 * derive R+2G+B luminance in VGA 6-bit space, SUB in AL and
 * clamp unsigned wrap to the category's palette upper byte. */
export function originalPanelIndex(index:number,palette:Uint8Array,upper:number){
 const p=index*3,light=(palette[p]+2*palette[p+1]+palette[p+2])>>>5;
 return Math.min(upper,(upper-light)&255);
}
export interface StockMenuGlyph{frameIndex:number;x:number;y:number;foreground?:true}
export function originalStockMenuGlyphs(view:StockMenuView,t:OriginalStockMenuTables):StockMenuGlyph[]{
 const g:StockMenuGlyph[]=[];
 let foreground=false;
 const add=(frameIndex:number,x:number,y:number)=>g.push({frameIndex,x,y,...(foreground?{foreground:true as const}:{})});
 // 35812 border of 128x128 at (96,44), 8-pixel tiles.
 add(296,96,44);for(let i=1;i<15;i++)add(297,96+i*8,44);add(298,216,44);
 for(let i=1;i<15;i++){add(299,96,44+i*8);add(300,216,44+i*8);}
 add(301,96,164);for(let i=1;i<15;i++)add(302,96+i*8,164);add(303,216,164);
 for(let i=0;i<3;i++)add(t.tabs[i],104+i*24,48);
 const number=(value:number,right:number,y:number)=>{
   const digits=String(value);for(let i=0;i<digits.length;i++)add(52+Number(digits[i]),right-(digits.length-1-i)*8,y);
 };
 if(view.skill&&view.mp!==undefined)number(view.mp,184,48);
 for(let i=0;i<6;i++){
   const e=view.rows[i];if(e)number(view.skill?e.mpCost:e.count??0,192,68+i*16);
 }
 foreground=true;add(48,211,60);
 // 2384F track: floor-scaled start; length+end marker.
 const n=Math.max(0,view.count-6),scale=n>=69?Math.floor(n*10000/69):0,
   start=scale?Math.floor((view.cursor.offsetBytes/4)*10000/scale):view.cursor.offsetBytes/4,
   span=scale?Math.floor(n*10000/scale):n;
 add(49,211,68+start);for(let i=0;i<70-span;i++)add(50,211,83+start+i);add(51,211,153+start-span);
 add(47,96,63+view.cursor.row*16);
 return g;
}
/** 31AFE maps row click by y-68 /16. Pointer confirmation
 * itself is a separate host intent; do not consume anything. */
export function originalStockRowAt(x:number,y:number){
 return Number.isInteger(x)&&Number.isInteger(y)&&x>=104&&x<=208&&y>=68&&y<164?((y-68)>>>4):undefined;
}
