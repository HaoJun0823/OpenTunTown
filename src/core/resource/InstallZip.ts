import {normalizedInstallPath,selectOriginalInstall,type OriginalInstallOptions} from './OriginalInstall.js';
const MiB=1024*1024;
const MAX_ARCHIVE=512*MiB,MAX_ENTRY=128*MiB,MAX_TOTAL=192*MiB;
interface ZipEntry{path:string;method:number;flags:number;crc:number;packed:number;size:number;local:number}
const view=(b:Uint8Array)=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const bytes=async(blob:Blob,start:number,end:number)=>new Uint8Array(await blob.slice(start,end).arrayBuffer());
const decoder=new TextDecoder('utf-8');
function check(ok:boolean,message:string):asserts ok{if(!ok)throw new Error('ZIP: '+message);}
const CRC_TABLE=Uint32Array.from({length:256},(_,i)=>{
  let c=i;for(let j=0;j<8;j++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);return c>>>0;
});
export function crc32(data:Uint8Array,seed=0):number{
  let c=(seed^0xffffffff)>>>0;for(const b of data)c=CRC_TABLE[(c^b)&255]^(c>>>8);
  return (c^0xffffffff)>>>0;
}
/** ZIP32 central directory only, no ZIP64, encryption or multi-volume.
 * Read a small tail and directory first; inflate only selected resources. */
async function directory(blob:Blob){
  check(blob.size>=22&&blob.size<=MAX_ARCHIVE,'archive exceeds supported size');
  const start=Math.max(0,blob.size-65557),tail=await bytes(blob,start,blob.size),v=view(tail);
  let end=-1;
  for(let p=tail.length-22;p>=0;p--)if(v.getUint32(p,true)===0x06054b50&&p+22+v.getUint16(p+20,true)===tail.length){end=p;break;}
  check(end>=0,'missing end directory');
  const count=v.getUint16(end+10,true),size=v.getUint32(end+12,true),offset=v.getUint32(end+16,true);
  check(v.getUint16(end+4,true)===0&&v.getUint16(end+6,true)===0&&v.getUint16(end+8,true)===count,'multi-disk archive unsupported');
  check(count>0&&count<=8192&&size<=8*MiB&&offset+size===start+end,'invalid/ZIP64 directory');
  const raw=await bytes(blob,offset,offset+size),d=view(raw),entries:ZipEntry[]=[];
  let p=0;
  for(let i=0;i<count;i++){
    check(p+46<=raw.length&&d.getUint32(p,true)===0x02014b50,'truncated central entry');
    const flags=d.getUint16(p+8,true),method=d.getUint16(p+10,true),crc=d.getUint32(p+16,true);
    const packed=d.getUint32(p+20,true),length=d.getUint32(p+24,true),nameLen=d.getUint16(p+28,true);
    const extra=d.getUint16(p+30,true),comment=d.getUint16(p+32,true),local=d.getUint32(p+42,true);
    const next=p+46+nameLen+extra+comment;
    check(next<=raw.length&&nameLen>0&&d.getUint16(p+34,true)===0&&local<offset,'invalid central entry bounds');
    const path=decoder.decode(raw.subarray(p+46,p+46+nameLen));
    if(!path.endsWith('/')){
      normalizedInstallPath(path);
      entries.push({path,method,flags,crc,packed,size:length,local});
    }
    p=next;
  }
  check(p===raw.length,'unexpected central directory trailer');
  return {entries,offset};
}
async function extract(blob:Blob,e:ZipEntry,limit:number):Promise<Blob>{
  check(!(e.flags&0x2041)&&(e.method===0||e.method===8),'unsupported compression/encryption for '+e.path);
  check(e.size<=MAX_ENTRY&&e.packed<=MAX_ARCHIVE&&e.local+30<=limit,'entry too large or out of bounds');
  const h=view(await bytes(blob,e.local,e.local+30));
  check(h.getUint32(0,true)===0x04034b50&&h.getUint16(6,true)===e.flags&&h.getUint16(8,true)===e.method,'local header mismatch');
  const nameLen=h.getUint16(26,true),extra=h.getUint16(28,true),data=e.local+30+nameLen+extra;
  check(data+e.packed<=limit,'truncated compressed entry');
  const localName=decoder.decode(await bytes(blob,e.local+30,e.local+30+nameLen));
  check(normalizedInstallPath(localName)===normalizedInstallPath(e.path),'local filename mismatch');
  if(!(e.flags&8))check(h.getUint32(14,true)===e.crc&&h.getUint32(18,true)===e.packed&&h.getUint32(22,true)===e.size,'local size/CRC mismatch');
  if(e.method===0)check(e.packed===e.size,'stored size mismatch');
  const compressed=blob.slice(data,data+e.packed);
  let stream=compressed.stream();
  if(e.method===8){
    check(typeof DecompressionStream!=='undefined','browser has no DEFLATE support; extract ZIP and choose folder instead');
    try{stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));}catch{throw new Error('ZIP: raw DEFLATE unsupported; extract ZIP and choose folder instead');}
  }
  const reader=stream.getReader(),chunks:BlobPart[]=[];
  let count=0,crc=0;
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;
      count+=value.length;check(count<=e.size&&count<=MAX_ENTRY,'expanded size exceeds declared size');
      crc=crc32(value,crc);chunks.push(new Uint8Array(value).buffer);
    }
  }catch(e){await reader.cancel().catch(()=>{});throw e;}
  finally{reader.releaseLock();}
  check(count===e.size&&crc===e.crc,'size or CRC verification failed for '+e.path);
  return new Blob(chunks);
}
/** Only selected original installation files become Blobs. No network,
 * persistence or extraction of unrelated archive content. */
export async function readInstallZip(blob:Blob,onProgress?:(done:number,total:number,name:string)=>void,options:OriginalInstallOptions={}){
  const {entries,offset}=await directory(blob);
  const selected=selectOriginalInstall(entries.map(e=>({path:e.path,value:e})),options);
  check(selected.files.reduce((n,f)=>n+f.value.size,0)<=MAX_TOTAL,'selected resources exceed memory budget');
  const files:{name:string;path:string;blob:Blob}[]=[];
  for(const f of selected.files){
    onProgress?.(files.length,selected.files.length,f.name);
    files.push({name:f.name,path:f.path,blob:await extract(blob,f.value,offset)});
  }
  onProgress?.(files.length,files.length,'');
  return {root:selected.root,files};
}
