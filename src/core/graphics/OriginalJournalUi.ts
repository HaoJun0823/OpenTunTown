import {findDomo} from '../scene/SceneCatalog.js';
import {readDialogue} from '../script/ChapterScripts.js';
import {readOriginalLeData} from '../resource/OriginalLeData.js';
export interface OriginalRecord{id:number;offset:number;text:string;raw:number[]}
/** @1453D / @24134: MAPZ +0C dword directory, bounded by +10.
 * Original record rows are text, NOT item definitions. Keep the
 * actual zero-terminated owner order, including continuation lines. */
export class OriginalRecordCatalog{
 private readonly rows:OriginalRecord[]=[];
 constructor(exe:Uint8Array){
  const data=findDomo(exe,4),v=new DataView(data.buffer,data.byteOffset,data.byteLength);
  const start=v.getUint32(12,true),end=v.getUint32(16,true);
  if(start<20||start+4>end||end>data.length)throw Error('Invalid original record directory bounds');
  const first=v.getUint32(start,true);
  if(first<start+4||first>end||(first-start)%4||(first-start)/4>65535)throw Error('Invalid original record pointer directory');
  const unique=new Map<number,{text:string;raw:number[];end:number}>();
  for(let p=start;p<first;p+=4){
   const offset=v.getUint32(p,true);
   if(offset<first||offset>=end)throw Error('Record pointer outside text bank');
   let row=unique.get(offset);
   if(!row){
    const q=readDialogue(data.subarray(0,end),offset,40,'direct');
    if(q.nextOffset-offset>40||q.tokens.some(t=>t.kind!=='text'))throw Error('Unsupported original record text');
    row={text:q.text,raw:[...data.subarray(offset,q.nextOffset-2)],end:q.nextOffset};
    unique.set(offset,row);
   }
   this.rows.push({id:this.rows.length,offset,text:row.text,raw:row.raw});
  }
  // All distinct records must partition the bank exactly. Reject a
  // pointer into the middle of a string or trailing unreviewed data.
  let next=first;
  for(const [offset,row] of [...unique].sort((a,b)=>a[0]-b[0])){
   if(offset!==next)throw Error('Noncontiguous original record text bank');next=row.end;
  }
  if(next!==end)throw Error('Incomplete original record bank');
 }
 get count(){return this.rows.length;}
 record(id:number):OriginalRecord{
  if(!Number.isSafeInteger(id)||id<0||id>=this.rows.length)throw Error('Original record ID outside directory');
  const r=this.rows[id];return {...r,raw:r.raw.slice()};
 }
}
export function originalRecordWindow(ids:readonly number[],requested:number){
 const last=Math.max(0,ids.length-7),offset=Math.max(0,Math.min(last,Number.isInteger(requested)?requested:0));
 return {offset,last,rows:ids.slice(offset,offset+7).map((id,i)=>({id,index:offset+i,rect:{x:51,y:42+16*i,width:208,height:16}}))};
}
export interface OriginalMapRegion{index:number;left:number;right:number;top:number;bottom:number;itemId:number}
export interface OriginalPdaMapImage{width:number;height:number;indices:Uint8Array;palette6:Uint8Array}
/** @29470: original immutable C:DEMO\\MAP.PCX filename. */
export function originalPdaMapPath(exe:Uint8Array){
 const a=readOriginalLeData(exe,0x51e75,32),end=a.indexOf(0);
 if(end<0)throw Error('Original map path not terminated');
 const path=String.fromCharCode(...a.slice(0,end)).trimEnd().replace(/^C:/,'').replaceAll('\\','/').toUpperCase();
 if(path!=='DEMO/MAP.PCX')throw Error('Unsupported original map asset');
 return path;
}
/** @296A5..296EC: inclusive, first-matching rectangles. The item ID
 * is a display-name source, not a guessed scene ID. Travel uses
 * a separate destination table decoded below. */
export function readOriginalPdaMapRegions(exe:Uint8Array):OriginalMapRegion[]{
 const read=(a:number,n:number)=>{const v=new DataView(readOriginalLeData(exe,a,n*4).buffer);return Array.from({length:n},(_,i)=>v.getUint32(i*4,true));};
 const x=read(0x54e18,42),count=x.indexOf(65535);
 if(count!==41)throw Error('Unreviewed original map region table');
 const right=read(0x54ec0,count),top=read(0x54f64,count),bottom=read(0x55008,count),item=read(0x550ac,count);
 return Array.from({length:count},(_,i)=>{
  if(x[i]>right[i]||right[i]>=704||top[i]>bottom[i]||bottom[i]>=472||item[i]>65535)throw Error('Invalid original map rectangle');
  return {index:i,left:x[i],right:right[i],top:top[i],bottom:bottom[i],itemId:item[i]};
 });
}
/** @15D79..15EA7: original map is 704x472, 8-bit RLE,
 * zero origin, no padding; C0 is a literal. Validate complete rows. */
export function decodeOriginalPdaMap(bytes:Uint8Array):OriginalPdaMapImage{
 if(bytes.length<897)throw Error('Truncated original map PCX');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=(p:number)=>v.getUint16(p,true);
 const width=704,height=472,limit=bytes.length-769;
 if(bytes[0]!==10||bytes[1]!==5||bytes[2]!==1||bytes[3]!==8||w(4)||w(6)||w(8)!==width-1||w(10)!==height-1||bytes[65]!==1||w(66)!==width||bytes[limit]!==12)
  throw Error('Unsupported original map PCX shape');
 const indices=new Uint8Array(width*height);let p=128,d=0;
 for(let y=0;y<height;y++){
  const end=(y+1)*width;
  while(d<end){
   if(p>=limit)throw Error('Truncated original map pixels');
   let color=bytes[p++],n=1;
   if(color>192){n=color-192;if(p>=limit)throw Error('Truncated original map repeat');color=bytes[p++];}
   if(d+n>end)throw Error('Original map repeat crosses row');
   indices.fill(color,d,d+n);d+=n;
  }
 }
 if(p!==limit)throw Error('Original map palette boundary mismatch');
 return {width,height,indices,palette6:bytes.slice(limit+1).map(n=>n>>>2)};
}
export function originalPdaMapOffset(x:number,y:number){
 const clamp=(n:number,max:number)=>Math.max(0,Math.min(max,Number.isFinite(n)?Math.trunc(n):0));
 return {x:clamp(x,384),y:clamp(y,272)};
}
export function originalPdaMapCrop(map:OriginalPdaMapImage,x:number,y:number){
 if(map.width!==704||map.height!==472||map.indices.length!==704*472)throw Error('Invalid original map image');
 const p=originalPdaMapOffset(x,y),out=new Uint8Array(64000);
 for(let i=0;i<200;i++)out.set(map.indices.subarray((p.y+i)*704+p.x,(p.y+i)*704+p.x+320),i*320);
 return out;
}
export function originalPdaMapHit(regions:readonly OriginalMapRegion[],x:number,y:number){
 return regions.find(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom);
}

/** @14EFA reads the scene header +2 dword into AC2D.
 * @29794 indexes two 35-dword marker tables, not the hit regions. */
export interface OriginalMapAnchor{x:number;y:number}
export function readOriginalPdaMapAnchors(exe:Uint8Array):OriginalMapAnchor[]{
 const read=(a:number)=>{const v=new DataView(readOriginalLeData(exe,a,35*4).buffer);return Array.from({length:35},(_,i)=>v.getUint32(i*4,true));};
 const xs=read(0x55150),ys=read(0x551dc);
 return xs.map((x,i)=>{if(x>=704||ys[i]>=472)throw Error('Invalid original map marker anchor');return {x,y:ys[i]};});
}
export function originalPdaMapMarker(anchors:readonly OriginalMapAnchor[],selector:number,x:number,y:number){
 if(!Number.isInteger(selector)||selector<0||selector>=anchors.length)return undefined;
 const a=anchors[selector],p=originalPdaMapOffset(x,y);
 // Original frame201 origin, clipped by the caller to the map body.
 return {selector,anchor:{...a},x:a.x-p.x-17,y:a.y-p.y-15};
}
export function originalPdaMapCenter(anchor:OriginalMapAnchor){
 return originalPdaMapOffset(anchor.x-160,anchor.y-97);
}

/** @2977B uses a separate dword per hit-region. 1537A consumes
 * its low word as a word-addressed MAPA entry selector, NOT an
 * area marker, item ID, header offset or direct scene ID. */
export function readOriginalPdaMapDestinations(exe:Uint8Array,regionCount:number,validEntry:(id:number)=>boolean){
 if(!Number.isInteger(regionCount)||regionCount<1||regionCount>256)throw Error('Invalid original map destination count');
 const bytes=readOriginalLeData(exe,0x55268,regionCount*4);
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const rows=Array.from({length:regionCount},(_,i)=>v.getUint32(i*4,true)&65535);
 for(const raw of rows)if(raw<8||raw%2||!validEntry(raw/2))throw Error('Invalid original map travel destination');
 return Object.freeze(rows);
}
/** @296F7 tests the MSB-first flag bank, 0x40000000 = flag 1.
 * No per-region visit check occurs in the reviewed branch. */
export function originalMapTravelUnlocked(flags:readonly number[]){return flags.includes(1);}
export function originalMapTravelDestination(destinations:readonly number[],region:number){
 if(!Number.isInteger(region)||region<0||region>=destinations.length)return undefined;
 const raw=destinations[region];
 return Number.isInteger(raw)&&raw>=8&&raw<=65535&&raw%2===0?raw:undefined;
}
