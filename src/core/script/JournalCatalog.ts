import {findDomo} from '../scene/SceneCatalog.js';
/** @0x14538–0x1454C selects MAPZ header +12; @0x24134–0x24155
 * reads an ID from dword_6D491 and uses its text offset in this table.
 * This is a journal/record table, not the ordinary stackable inventory.
 */
export class JournalCatalog {
  private readonly data:Uint8Array;
  private readonly view:DataView;
  private readonly table:number;
  private readonly end:number;
  readonly count:number;
  constructor(exe:Uint8Array){
    this.data=findDomo(exe,4);
    this.view=new DataView(this.data.buffer,this.data.byteOffset,this.data.byteLength);
    this.table=this.view.getUint32(12,true);
    this.end=this.view.getUint32(16,true);
    const first=this.view.getUint32(this.table,true);
    if(this.table<20||first<=this.table||(first-this.table)%4!==0||this.end<=first||this.end>this.data.length)
      throw new Error('Invalid MAPZ journal directory');
    this.count=(first-this.table)/4;
    for(let i=0;i<this.count;i++)this.text(i);
  }
  text(id:number):string{
    if(!Number.isSafeInteger(id)||id<0||id>=this.count)throw new RangeError('Unknown journal ID');
    const p=this.view.getUint32(this.table+4*id,true);
    if(p<this.table+4*this.count||p>=this.end)throw new Error('Invalid journal text offset');
    for(let end=p;end+1<this.end;end++){
      if(this.data[end]===36&&this.data[end+1]===36)
        return new TextDecoder('big5').decode(this.data.subarray(p,end)).trim();
    }
    throw new Error('Missing journal text terminator');
  }
}
