import {readEntitySection,type EntitySection} from './EntityRecords.js';
import type {TileGrid} from '../graphics/MapGraphics.js';

/** MAPA.EXE is a DOS executable with an embedded DOMO data region.
 * @0x143F0 scans for DOMO and copies from marker-12.
 * @0x147ED uses a 4-byte directory index and reads a 26-byte entry.
 */
export interface SceneEntry {
  id:number; name:string; entryOffset:number; headerOffset:number;
  spawnOffset:number; direction:number; flags:number; parameter:number;
  mapBlock:number; gridIndex:number; backgroundMode:number; headerByte14:number;
  musicIds:number[]; musicParameters:number[];
  entities:EntitySection;
}
const big5=new TextDecoder('big5');
export function findDomo(bytes:Uint8Array,before:number):Uint8Array{
  for(let i=before;i+4<=bytes.length;i++)
    if(bytes[i]===68&&bytes[i+1]===79&&bytes[i+2]===77&&bytes[i+3]===79)
      return bytes.subarray(i-before);
  throw new Error('DOMO data marker not found');
}
export class SceneCatalog {
  private readonly data:Uint8Array;
  private readonly view:DataView;
  private readonly offsets=new Map<number,number>();
  private packedHeaders?:number[];
  private readonly packedCache=new Map<number,EntitySection>();
  constructor(exe:Uint8Array){
    this.data=findDomo(exe,12);
    this.view=new DataView(this.data.buffer,this.data.byteOffset,this.data.byteLength);
    const sentinel=this.view.getUint32(0,true);
    if(sentinel>this.data.length-4||this.view.getUint32(sentinel,true)!==0xffff)throw new Error('Invalid MAPA sentinel');
    // Reserved indices 0..3: end sentinel, area table, another table, DOMO marker.
    // Find the smallest entry offset while traversing the directory; entry order is not physical order.
    let limit=sentinel;
    for(let p=16;p+4<=limit;p+=4){
      const off=this.view.getUint32(p,true);
      if(off===sentinel)continue;
      if(off<p+4||off+26>sentinel)throw new Error(`Invalid MAPA directory entry ${p/4}`);
      limit=Math.min(limit,off);
      this.offsets.set(p/4,off);
    }
    if(limit%4!==0)throw new Error('Unaligned MAPA directory');
  }
  get ids():number[]{return [...this.offsets.keys()];}
  /** @1F5F2: scene-header selectors are word offsets into the third MAPA table. */
  headerForSelector(selector:number):number{
    if(!Number.isSafeInteger(selector)||selector<0||selector>0xffff)throw new RangeError('Invalid header selector');
    const table=this.view.getUint32(8,true);
    const header=this.view.getUint32(table+2*selector,true);
    if(header+38>this.data.length)throw new Error('Header selector outside scene data');
    return header;
  }
  /** @1E80A walks the third MAPA table as dwords until FFFF.
   * Preserve repeated headers and order; this is not the entry table. */
  headerDirectory():number[]{
    if(!this.packedHeaders){
      const start=this.view.getUint32(8,true),rows:number[]=[];
      for(let p=start,i=0;i<4096;i++,p+=4){
        if(p+4>this.data.length)throw new Error('Truncated MAPA packed header directory');
        const h=this.view.getUint32(p,true);
        if(h===65535){this.packedHeaders=rows;break;}
        if(h+38>this.data.length)throw new Error('Invalid MAPA packed header directory pointer');
        rows.push(h);
      }
      if(!this.packedHeaders)throw new Error('Missing MAPA packed header sentinel');
    }
    return this.packedHeaders.slice();
  }
  /** Includes the original packed header that has no entrance ID.
   * Never expose or mutate the cached original bytes. */
  packedSection(header:number):EntitySection{
    let e=this.packedCache.get(header);
    if(!e){
      if(!this.headerDirectory().includes(header))throw new Error('Unknown original packed header '+header);
      e=readEntitySection(this.data,header+38,this.view.getUint16(header+36,true));
      this.packedCache.set(header,e);
    }
    return {prefixValues:e.prefixValues.slice(),records:e.records.map(r=>({...r})),nextOffset:e.nextOffset};
  }
  entryForHeader(header:number):SceneEntry{
    for(const [id,p] of this.offsets)if(this.view.getUint32(p+22,true)===header)return this.entry(id);
    throw new Error(`Header 0x${header.toString(16)} is not linked from a known scene entry`);
  }
  /** @0x1488B and @0x1525C: the low 12 scene bits index a word-addressed
   * directory of dword pointers; the region list consists of three dwords.
   * The low word F000 in the next record terminates the list. */
  regionWords(entry:SceneEntry):{startOffset:number;endOffset:number;word:number}[]{
    const v=this.view;
    const table=v.getUint32(4,true);
    const index=entry.flags&0xfff;
    let p=v.getUint32(table+index*2,true);
    const rows:{startOffset:number;endOffset:number;word:number}[]=[];
    for(let i=0;i<4096;i++,p+=12){
      if(p+2>v.byteLength)throw new Error('Missing region terminator');
      if(v.getUint16(p,true)===0xf000)return rows;
      if(p+12>v.byteLength)throw new Error('Truncated region record');
      rows.push({startOffset:v.getUint32(p,true),endOffset:v.getUint32(p+4,true),word:v.getUint32(p+8,true)});
    }
    throw new Error('Region list exceeds safety limit');
  }
  entry(id:number):SceneEntry{
    const p=this.offsets.get(id);
    if(p===undefined)throw new Error(`Scene entry ${id} not found`);
    const v=this.view,q=v.getUint32(p+22,true);
    if(q+38>this.data.length)throw new Error('Truncated scene header');
    // @0x14EFA reads ten u16 music fields at +16, then lodsw count at +36.
    const count=v.getUint16(q+36,true);
    const words=(off:number)=>Array.from({length:5},(_,i)=>v.getUint16(q+off+2*i,true));
    return {id,name:big5.decode(this.data.subarray(p+8,p+22)).replace(/^[\s$]+|[\s$\0]+$/g,''),
      entryOffset:p,headerOffset:q,spawnOffset:v.getUint32(p,true),direction:v.getUint32(p+4,true),
      flags:v.getUint16(q,true),parameter:v.getUint32(q+2,true),
      mapBlock:v.getUint16(q+8,true),gridIndex:v.getUint16(q+10,true),
      backgroundMode:v.getUint16(q+12,true),headerByte14:this.data[q+14],
      musicIds:words(16),musicParameters:words(26),entities:readEntitySection(this.data,q+38,count)};
  }
}
/** @0x1C6B0: stored positions are byte offsets into the decoded map grid, not pixel XY. */
export function originalMapByteAnchor(grid:TileGrid,offset:number){
  const delta=offset-grid.dataOffset,stride=grid.width*4;
  if(!Number.isSafeInteger(delta)||delta<0||delta>=grid.cells.length*4||!stride)
    throw new Error(`Invalid original map byte anchor ${offset}`);
  const byteX=delta%stride,y=Math.floor(delta/stride);
  // 1C6D3: unsigned division by row byte stride; remainder * 2
  // and quotient * 8, NOT rounded tile X.
  return {byteX,y,pixelX:byteX*2,pixelY:y*8};
}
/** Original x86 little-endian DWORD read (1DC30/1D98A).
 * Bound the read to decoded cells; unknown headers and trailing DOS
 * allocation bytes are not emulated. Optional projected aligned cell
 * reader supplies the existing runtime occupancy overlay. */
export function readOriginalMapDword(grid:TileGrid,offset:number,cell:(index:number)=>number=i=>grid.cells[i]):number{
  const delta=offset-grid.dataOffset;
  if(!Number.isSafeInteger(delta)||delta<0||delta+4>grid.cells.length*4)
    throw new Error(`Original map DWORD outside decoded cells ${offset}`);
  const index=Math.floor(delta/4),shift=(delta%4)*8;
  const lo=cell(index)>>>0;
  return shift?((lo>>>shift)|(cell(index+1)<<(32-shift)))>>>0:lo;
}
export function offsetToTile(grid:TileGrid,offset:number):{x:number;y:number}{
  const i=(offset-grid.dataOffset)/4;
  if(!Number.isSafeInteger(i)||i<0||i>=grid.cells.length)throw new Error(`Invalid grid cell offset ${offset}`);
  return {x:i%grid.width,y:Math.floor(i/grid.width)};
}
export function entityPlacement(entry:SceneEntry,index:number,grid:TileGrid){
  const r=entry.entities.records[index];
  if(!r)throw new RangeError('Entity index out of range');
  const cell=offsetToTile(grid,entry.entities.prefixValues[index]);
  return {spriteId:r.field00,frameWord:r.field02,type:r.field08,flags:r.field09,
    animationId:r.field16,direction:r.field10,
    tileX:cell.x,tileY:cell.y,
    x:cell.x*8+r.signed05,y:cell.y*8+r.signed04,
    footprintWidth:r.field06>>>8,footprintHeight:r.field06&255};
}
