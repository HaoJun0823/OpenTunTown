/** CHAIN.DSK is a bitmap font, not a dialogue file.
 * @0x2DD40 reads count, then searches count u16 character codes, followed
 * by count glyphs of 30 bytes. Each glyph is 15 rows of 16 bits.
 */
export class ChainFont{
  readonly count:number;
  private readonly codes=new Map<number,number>();
  private readonly pixelsOffset:number;
  constructor(private readonly bytes:Uint8Array){
    if(bytes.length<2)throw new Error('Truncated font');
    const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    this.count=v.getUint16(0,true);
    this.pixelsOffset=2+this.count*2;
    if(!this.count||this.pixelsOffset+this.count*30!==bytes.length)throw new Error('Invalid CHAIN font size');
    for(let i=0;i<this.count;i++){
      const code=v.getUint16(2+2*i,false);
      if(!this.codes.has(code))this.codes.set(code,i);
    }
  }
  /** 2DEAF..2DEC3: the outline's second pass rewinds 32 bytes
   * after consuming 30, so its first WORD precedes the glyph.
   * Index zero reads the final code-table WORD, not invented zeros. */
  nativeWords(code:number,firstRow:number,count:number):Uint16Array{
    const index=this.codes.get(code)??0,p=this.pixelsOffset+index*30+firstRow*2;
    if(!Number.isInteger(firstRow)||!Number.isInteger(count)||count<1||count>16||p<0||p+count*2>this.bytes.length)
      throw new RangeError('Native CHAIN word read outside supplied font');
    const v=new DataView(this.bytes.buffer,this.bytes.byteOffset,this.bytes.byteLength);
    return Uint16Array.from({length:count},(_,i)=>v.getUint16(p+i*2,false));
  }
  glyph(code:number,fallback=true):Uint8Array|undefined{
    const index=this.codes.get(code)??(fallback?0:undefined);
    if(index===undefined)return undefined;
    const out=new Uint8Array(16*15),p=this.pixelsOffset+index*30;
    for(let y=0;y<15;y++)for(let x=0;x<16;x++)
      out[y*16+x]=(this.bytes[p+y*2+(x>>3)]>>(7-(x&7)))&1;
    return out;
  }
}
