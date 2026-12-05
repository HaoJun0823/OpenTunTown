import {describe,it,expect} from 'vitest';
import {inspectWave,WaveArchive} from '../src/core/resource/WaveArchive.js';
const tag=(b:Uint8Array,p:number,s:string)=>b.set([...s].map(c=>c.charCodeAt(0)),p);
function wave(bits=8){
  const data=bits===8?3:4,b=new Uint8Array(44+data+(data&1)),v=new DataView(b.buffer);
  tag(b,0,'RIFF');v.setUint32(4,b.length-8,true);tag(b,8,'WAVE');tag(b,12,'fmt ');v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,11025,true);
  v.setUint32(28,11025*bits/8,true);v.setUint16(32,bits/8,true);v.setUint16(34,bits,true);
  tag(b,36,'data');v.setUint32(40,data,true);b.fill(128,44,44+data);return b;
}
function archive(...samples:Uint8Array[]){
  const b=new Uint8Array((samples.length+1)*4+samples.reduce((n,s)=>n+s.length,0)),v=new DataView(b.buffer);
  let p=(samples.length+1)*4;for(const [i,s] of samples.entries()){v.setUint32(i*4,p,true);b.set(s,p);p+=s.length;}v.setUint32(samples.length*4,p,true);return b;
}
describe('Original WAV PCM samples',()=>{
  it('reads odd-sized 8-bit data with RIFF padding and preserves actual data bytes',()=>{
    const b=wave(),i=inspectWave(b);
    expect(i.dataBytes).toBe(3);expect(i.riffBytes).toBe(48);expect(i.duration).toBe(3/11025);
  });
  it('reads 16-bit PCM with correct sample alignment and excludes trailing archive padding',()=>{
    const b=wave(16),padded=new Uint8Array(b.length+4);padded.set(b);
    expect(inspectWave(padded).duration).toBe(2/11025);expect(inspectWave(padded).riffBytes).toBe(b.length);
  });
  it('uses one-based sound IDs and refuses invalid/non-RIFF blocks',()=>{
    const a=new WaveArchive(archive(wave(),wave(16),Uint8Array.of(1,2,3)));
    expect(a.count).toBe(3);expect(a.sample(2).info.bitsPerSample).toBe(16);
    expect(()=>a.sample(0)).toThrow();expect(()=>a.sample(4)).toThrow();expect(()=>a.sample(3)).toThrow();
  });
  it('preserves bounded unrecognized native automatic requests without pretending they are PCM',()=>{
    const unknown=new Uint8Array(4776).fill(126),bad=wave();new DataView(bad.buffer).setUint32(4,65535,true);
    const voc=new Uint8Array(32);tag(voc,0,'Creative');
    const long=new Uint8Array(44+40000);long.set(wave().subarray(0,44));
    const lv=new DataView(long.buffer);lv.setUint32(4,long.length-8,true);lv.setUint32(40,40000,true);
    const a=new WaveArchive(archive(wave(),unknown,bad,voc,new Uint8Array(32769),Uint8Array.of(1),long));
    expect(a.automaticRequestInfo(1)).toEqual({kind:'pcm',info:inspectWave(wave())});
    expect(a.automaticRequestInfo(2)).toEqual({kind:'native-unrecognized',archiveBytes:4776});
    expect(()=>a.sample(2)).toThrow();
    expect(a.automaticRequestInfo(7)).toEqual({kind:'pcm',info:inspectWave(long)});
    for(const id of [0,3,4,5,6,8])expect(()=>a.automaticRequestInfo(id)).toThrow();
  });
  it('rejects truncated RIFF, invalid rate, compressed format and missing data',()=>{
    expect(()=>inspectWave(wave().slice(0,45))).toThrow();
    const a=wave();new DataView(a.buffer).setUint32(24,0,true);expect(()=>inspectWave(a)).toThrow();
    const b=wave();new DataView(b.buffer).setUint16(20,17,true);expect(()=>inspectWave(b)).toThrow();
    const c=wave();new DataView(c.buffer).setUint32(40,0,true);expect(()=>inspectWave(c)).toThrow();
  });
});
