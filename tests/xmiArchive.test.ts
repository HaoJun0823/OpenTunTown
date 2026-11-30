import {describe,it,expect} from 'vitest';
import {decodeXmi,projectXmiNotes,XmiArchive} from '../src/core/resource/XmiArchive.js';
import {originalAudioCue,originalMusicPlaylist} from '../src/core/scene/OriginalAudio.js';
import {selectOriginalInstall} from '../src/core/resource/OriginalInstall.js';
function chunk(tag:string,bytes:Uint8Array){
 const b=new Uint8Array(8+bytes.length+(bytes.length&1)),v=new DataView(b.buffer);
 b.set(Array.from(tag).map(x=>x.charCodeAt(0)));v.setUint32(4,bytes.length,false);b.set(bytes,8);return b;
}
function form(events:number[]){
 return chunk('FORM',Uint8Array.of(88,77,73,68,...chunk('EVNT',Uint8Array.from(events))));
}
const end=[0xff,0x2f,0];
describe('Original XMIDI IFF/event reader',()=>{
 it('sums delay bytes but concatenates note duration VLQ and keeps exact tick times',()=>{
  const s=decodeXmi(form([0xc0,48,0xb0,7,90,100,60,0x90,60,100,0x81,0x02,30,...end]));
  expect(s.events).toEqual([{tick:0,kind:'program',channel:0,program:48},{tick:0,kind:'control',channel:0,controller:7,value:90},
   {tick:160,kind:'note',channel:0,note:60,velocity:100,duration:130}]);
  expect(s.ticks).toBe(290);expect(s.duration).toBe(290/120);
  expect(projectXmiNotes(s)[0]).toEqual({tick:160,end:290,channel:0,note:60,velocity:100,program:48,volume:90,expression:127,pan:64,bend:0});
 });
 it('projects sustain release, program, pan and pitch bend without changing original ticks',()=>{
  const s=decodeXmi(form([0xc2,73,0xb2,10,20,0xb2,64,127,0xe2,0,96,0x92,70,90,20,40,0xb2,64,0,...end]));
  const n=projectXmiNotes(s)[0];
  expect(n.end).toBe(40);expect(n.program).toBe(73);expect(n.pan).toBe(20);expect(n.bend).toBe(1);
  expect(s.events.find(e=>e.kind==='note')).toEqual({tick:0,kind:'note',channel:2,note:70,velocity:90,duration:20});
 });
 it('validates one-based archive lookup and rejects unknown branch controllers and truncated forms',()=>{
  const m=form([0x90,60,90,4,...end]),b=new Uint8Array(8+m.length),v=new DataView(b.buffer);
  v.setUint32(0,8,true);v.setUint32(4,b.length,true);b.set(m,8);
  const a=new XmiArchive(b);expect(a.count).toBe(1);expect(a.sequence(1).events.length).toBe(1);
  expect(()=>a.sequence(0)).toThrow();expect(()=>decodeXmi(m.slice(0,-1))).toThrow();
  expect(()=>decodeXmi(form([0xb0,116,0,...end]))).toThrow();
  expect(()=>decodeXmi(form([0x90,60,90]))).toThrow();
 });
});
describe('Original presentation audio cues',()=>{
 it('retains source IDs, loop counts and explicit channel/buffer operands',()=>{
  expect(originalAudioCue({kind:'presentation-request',service:'sample-play',opcode:0x49,words:[124,20]}))
   .toEqual({kind:'sample-play',id:124,loops:20});
  expect(originalAudioCue({kind:'presentation-request',service:'sample-play',opcode:0x2d,words:[3,253,3,1]}))
   .toEqual({kind:'sample-play',id:253,loops:1,channel:3,buffer:3});
  expect(originalAudioCue({kind:'presentation-request',service:'sample-release',opcode:0x2e,words:[3]}))
   .toEqual({kind:'sample-release',channel:3});
  expect(originalAudioCue({kind:'sound',slot:7,sound:{kind:'stop',id:119}})).toEqual({kind:'sample-release',id:119});
 });
 it('keeps playlist order and repeat counts through the first zero, not arbitrary scene music',()=>{
  expect(originalMusicPlaylist([30,95,0,8,0,1,3,0,4,0])).toEqual([{id:30,repeats:1},{id:95,repeats:3}]);
  expect(originalMusicPlaylist([0,1,0,0,0,0,0,0,0,0])).toEqual([]);
  expect(()=>originalMusicPlaylist([1])).toThrow();
 });
 it('selects original XMI archive from the same installation root',()=>{
  const names=['MAPA.EXE','MAPZ.EXE','MAP/SMMAP.LSK','WSK/WSK.LSK','WAV/WAV.LSK','XMI/XMI.LSK'];
  const q=selectOriginalInstall(names.map(path=>({path:'CHS/TunTown/'+path,value:path})));
  expect(q.files.map(x=>x.name).includes('XMI.LSK')).toBe(true);
 });
});
