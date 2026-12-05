import {LskArchive} from './LskArchive.js';
export interface WaveInfo{channels:number;sampleRate:number;bitsPerSample:number;dataOffset:number;dataBytes:number;duration:number;riffBytes:number}
const four=(b:Uint8Array,p:number)=>String.fromCharCode(...b.subarray(p,p+4));
/** Bounded RIFF/WAVE PCM reader. Odd chunk data is padded to a word.
 * Original source bytes are never rewritten; trailing archive padding is excluded. */
export function inspectWave(b:Uint8Array):WaveInfo{
  if(b.length<44||four(b,0)!=='RIFF'||four(b,8)!=='WAVE')throw new Error('Not a RIFF/WAVE sample');
  const v=new DataView(b.buffer,b.byteOffset,b.byteLength),limit=v.getUint32(4,true)+8;
  if(limit<44||limit>b.length)throw new Error('Invalid RIFF size');
  let format:{channels:number;sampleRate:number;bitsPerSample:number;align:number}|undefined,dataOffset=-1,dataBytes=0;
  for(let p=12;p<limit;){
    if(p+8>limit)throw new Error('Truncated WAVE chunk');
    const tag=four(b,p),n=v.getUint32(p+4,true),start=p+8,end=start+n;
    if(end>limit||end+(n&1)>limit)throw new Error('WAVE chunk outside RIFF');
    if(tag==='fmt '){
      if(format||n<16||v.getUint16(start,true)!==1)throw new Error('Unsupported WAVE format');
      const channels=v.getUint16(start+2,true),sampleRate=v.getUint32(start+4,true),align=v.getUint16(start+12,true),bitsPerSample=v.getUint16(start+14,true);
      if(![1,2].includes(channels)||![8,16].includes(bitsPerSample)||sampleRate<1000||sampleRate>192000||
        align!==channels*bitsPerSample/8||v.getUint32(start+8,true)!==sampleRate*align)throw new Error('Invalid PCM parameters');
      format={channels,sampleRate,bitsPerSample,align};
    }else if(tag==='data'){
      if(dataOffset>=0)throw new Error('Multiple WAVE data chunks');
      dataOffset=start;dataBytes=n;
    }
    p=end+(n&1);
  }
  if(!format||dataOffset<0||!dataBytes||dataBytes%format.align)throw new Error('Missing or unaligned PCM data');
  return {channels:format.channels,sampleRate:format.sampleRate,bitsPerSample:format.bitsPerSample,dataOffset,dataBytes,
    duration:dataBytes/(format.sampleRate*format.align),riffBytes:limit};
}
export type AutomaticSampleRequestInfo=
  |{kind:'pcm';info:WaveInfo}
  |{kind:'native-unrecognized';archiveBytes:number};
export class WaveArchive{
  private readonly archive:LskArchive;
  constructor(bytes:Uint8Array){this.archive=new LskArchive(bytes);}
  get count(){return this.archive.count;}
  /** @20A19 uses a 0x8000-byte channel buffer. 39743 tests
   * Creative (VOC) and WAVE; 39780..39798 returns null for an
   * unrecognized type. 38EA0/38EB0 guard null handles. Preserve
   * this request without inventing a PCM header, rate or samples.
   * Other file formats, malformed WAVE, archive errors and unsafe
   * buffer sizes remain explicit failures. */
  automaticRequestInfo(id:number):AutomaticSampleRequestInfo{
    if(!Number.isSafeInteger(id)||id<1||id>this.count)throw new RangeError('Sound ID outside original WAV archive');
    const bytes=this.archive.decode(id-1);
    if(four(bytes,0)==='RIFF'||four(bytes,8)==='WAVE')return {kind:'pcm',info:inspectWave(bytes)};
    if(bytes.length<12||bytes.length>0x8000)throw new Error('Invalid unrecognized automatic sample buffer size');
    if(four(bytes,0)==='Crea'&&four(bytes,4)==='tive')throw new Error('Original VOC playback not migrated');
    return {kind:'native-unrecognized',archiveBytes:bytes.length};
  }
  /** @20A7D..20A89 maps the original one-based ID to LSK index ID-1. */
  sample(id:number){
    if(!Number.isSafeInteger(id)||id<1||id>this.count)throw new RangeError('Sound ID outside original WAV archive');
    const bytes=this.archive.decode(id-1),info=inspectWave(bytes);
    return {id,info,bytes:bytes.slice(0,info.riffBytes)};
  }
}
