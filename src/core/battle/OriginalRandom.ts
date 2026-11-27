/**
 * @21867 reads a dword from code @1C6B0 + 6D7C9 and returns DIV remainder.
 * These bytes must be reconstructed with LE fixups: raw disk bytes differ.
 * Supported layout is the supplied build's declared object bases
 * 10000h / 50000h (also the IDA export's flat layout). Actual DOS extender
 * runtime relocation bases have not been measured. No code is executed.
 */
export function readRandomStream(exe:Uint8Array):Uint8Array{
  const v=new DataView(exe.buffer,exe.byteOffset,exe.byteLength);
  const word=(p:number)=>v.getUint16(p,true),dword=(p:number)=>v.getUint32(p,true);
  const check=(ok:boolean,msg:string)=>{if(!ok)throw new Error('LE random stream: '+msg);};
  check(exe.length>=0x40&&word(0)===0x5a4d,'MZ header');
  const le=dword(0x3c);
  check(le+0x84<=exe.length&&word(le)===0x454c&&word(le+2)===0,'LE header');
  const size=dword(le+0x28),pages=dword(le+0x14),objectTable=le+dword(le+0x40);
  const pageTable=le+dword(le+0x48),fixPage=le+dword(le+0x68),fixRecord=le+dword(le+0x6c);
  const data=dword(le+0x80);
  check(size===4096&&pages===83&&dword(le+0x44)===2,'unsupported build layout');
  check(objectTable+48<=exe.length&&pageTable+pages*4<=exe.length&&fixPage+(pages+1)*4<=exe.length,'table bounds');
  const objects=Array.from({length:2},(_,i)=>{
    const p=objectTable+i*24;
    return {size:dword(p),base:dword(p+4),page:dword(p+12),count:dword(p+16)};
  });
  const code=objects[0];
  check(code.base===0x10000&&objects[1].base===0x50000&&code.size>=0xe6b0&&code.page===1&&code.count===51,'unsupported object layout');
  // Copy the three code pages intersecting 0xc6b0..0xe6af. Include a
  // whole neighboring page on either side for fixups spanning boundaries.
  const first=11,last=15,base=first*size,loaded=new Uint8Array((last-first+1)*size);
  const lv=new DataView(loaded.buffer);
  for(let i=first;i<=last;i++){
    const index=code.page-1+i,p=pageTable+4*index;
    const number=exe[p]*65536+exe[p+1]*256+exe[p+2];
    check(exe[p+3]===0&&number>=1&&number<=pages,'unsupported code page');
    const src=data+(number-1)*size;
    check(src+size<=exe.length,'truncated code page');
    loaded.set(exe.subarray(src,src+size),(i-first)*size);
  }
  // Only relevant fixup pages; they contain internal 32-bit offset records
  // (source type 07, target flags 00/10). No arbitrary LE loader is claimed.
  for(let i=12;i<=14;i++){
    const index=code.page-1+i;
    let p=fixRecord+dword(fixPage+index*4),end=fixRecord+dword(fixPage+(index+1)*4);
    check(p>=fixRecord&&p<=end&&end<=exe.length,'fixup bounds');
    while(p<end){
      check(p+7<=end,'truncated fixup');
      const type=exe[p],flags=exe[p+1],relative=v.getInt16(p+2,true),target=exe[p+4];
      check(type===7&&(flags===0||flags===16)&&target>=1&&target<=objects.length,'unsupported fixup type');
      const len=flags===16?9:7;
      check(p+len<=end,'truncated fixup target');
      const value=flags===16?dword(p+5):word(p+5),dest=i*size+relative-base;
      check(dest>=0&&dest+4<=loaded.length,'fixup source outside loaded range');
      lv.setUint32(dest,(objects[target-1].base+value)>>>0,true);
      p+=len;
    }
  }
  const start=0xc6b0-base,stream=loaded.slice(start,start+0x2000);
  check(stream.length===8192&&new DataView(stream.buffer).getUint32(0,true)===0xac950d8b&&
    new DataView(stream.buffer).getUint32(4,true)===0x00bb0005,'unexpected original code signature');
  return stream;
}

export interface RandomDraw{cursor:number;word:number;divisor:number;remainder:number;nextCursor:number}
export class OriginalRandom{
  private readonly stream:Uint8Array;
  private readonly view:DataView;
  private pos:number;
  constructor(stream:Uint8Array,cursor=0){
    if(stream.length!==0x2000)throw new Error('Original random stream must be 8192 bytes');
    if(!Number.isSafeInteger(cursor)||cursor<0||cursor>=0x2000||cursor%4)throw new Error('Invalid original random cursor');
    this.stream=stream.slice();this.view=new DataView(this.stream.buffer);this.pos=cursor;
  }
  get cursor(){return this.pos;}
  fork(cursor=this.pos){return new OriginalRandom(this.stream,cursor);}
  draw(divisor:number):RandomDraw{
    if(!Number.isSafeInteger(divisor)||divisor<=0||divisor>0xffffffff)throw new Error('Invalid random divisor');
    const cursor=this.pos,word=this.view.getUint32(cursor,true);
    this.pos+=4;if(this.pos>=0x2000)this.pos=0x1000;
    return {cursor,word,divisor,remainder:word%divisor,nextCursor:this.pos};
  }
}
