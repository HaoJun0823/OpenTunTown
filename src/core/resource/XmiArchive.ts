import {LskArchive} from './LskArchive.js';
/** XMIDI EVNT uses additive 7-bit delay bytes and 120 intervals/s.
 * Note-on durations and meta lengths use ordinary concatenated VLQ.
 * Evidence: docs/formats/XMI_AUDIO.md, original 99 XMI.LSK blocks.
 * No soundfont, DOS driver or external data dependency. */
export type XmiEvent=
 |{tick:number;kind:'note';channel:number;note:number;velocity:number;duration:number}
 |{tick:number;kind:'control';channel:number;controller:number;value:number}
 |{tick:number;kind:'program';channel:number;program:number}
 |{tick:number;kind:'bend';channel:number;value:number}
 |{tick:number;kind:'off';channel:number;note:number}
 |{tick:number;kind:'pressure';channel:number;value:number;note?:number};
export interface XmiSequence{events:XmiEvent[];ticks:number;duration:number;meta:number;system:number;}
export function decodeXmi(bytes:Uint8Array):XmiSequence{
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),tag=(p:number)=>String.fromCharCode(...bytes.subarray(p,p+4));
 const streams:Uint8Array[]=[];
 function walk(start:number,end:number,depth:number,inSequence=false){
  if(depth>8)throw new Error('XMIDI IFF nesting limit');
  let p=start;
  while(p<end){
   if(p+8>end)throw new Error('Truncated XMIDI chunk');
   const name=tag(p),n=v.getUint32(p+4,false),a=p+8,b=a+n;
   if(b>end||b+(n&1)>end)throw new Error('XMIDI chunk outside container');
   if(name==='FORM'||name==='CAT '){
    if(n<4)throw new Error('Short XMIDI container');
    const type=tag(a);
    if(!['XDIR','XMID'].includes(type))throw new Error('Unsupported XMIDI form '+type);
    walk(a+4,b,depth+1,name==='FORM'&&type==='XMID');
   }else if(name==='EVNT'){
    if(!inSequence)throw new Error('EVNT outside FORM XMID');
    streams.push(bytes.subarray(a,b));
   }
   p=b+(n&1);
  }
 }
 if(bytes.length>2*1024*1024||bytes.length<12)throw new Error('Invalid XMIDI size');
 walk(0,bytes.length,0);
 if(streams.length!==1)throw new Error('Expected one XMIDI sequence');
 const b=streams[0];let p=0,tick=0,last=0,meta=0,system=0,ended=false;
 const events:XmiEvent[]=[];
 const get=()=>{if(p>=b.length)throw new Error('Truncated XMIDI event');return b[p++];};
 const data=()=>{const n=get();if(n>=128)throw new Error('Invalid XMIDI data byte');return n;};
 const vlq=()=>{let n=0;for(let i=0;i<4;i++){const x=get();n=n*128+(x&127);if(x<128)return n;}throw new Error('XMIDI VLQ overflow');};
 const skip=(n:number)=>{if(p+n>b.length)throw new Error('Truncated XMIDI payload');p+=n;};
 while(p<b.length){
  while(p<b.length&&b[p]<128)tick+=get();
  if(tick>120*3600||events.length>=200000)throw new Error('XMIDI timeline budget exceeded');
  if(p>=b.length)break;
  const status=get(),type=status>>>4,channel=status&15;
  if(status===255){
   const m=get(),n=vlq();skip(n);meta++;
   if(m===47){if(n!==0)throw new Error('Invalid XMIDI end');ended=true;break;}
  }else if(status===240||status===247){skip(vlq());system++;}
  else if(type===9){
   const note=data(),velocity=data(),duration=vlq();
   if(duration>120*600||tick+duration>120*3600)throw new Error('XMIDI note duration limit');
   if(velocity){events.push({tick,kind:'note',channel,note,velocity,duration});last=Math.max(last,tick+duration);}
   else events.push({tick,kind:'off',channel,note});
  }else if(type===8){const note=data();data();events.push({tick,kind:'off',channel,note});}
  else if(type===10){const note=data(),value=data();events.push({tick,kind:'pressure',channel,note,value});}
  else if(type===11){
   const controller=data(),value=data();
   // Native XMIDI branching and internal loops are not ordinary CCs.
   if(controller>=110&&controller<=120)throw new Error('XMIDI extended branch controller '+controller+' not migrated');
   events.push({tick,kind:'control',channel,controller,value});
  }else if(type===12)events.push({tick,kind:'program',channel,program:data()});
  else if(type===13)events.push({tick,kind:'pressure',channel,value:data()});
  else if(type===14){const lo=data(),hi=data();events.push({tick,kind:'bend',channel,value:(hi<<7)|lo});}
  else throw new Error('Unsupported XMIDI status '+status);
 }
 if(!ended)throw new Error('XMIDI end-of-track missing');
 // IFF padding belongs to the container, not the EVNT stream.
 if(p!==b.length&&b.subarray(p).some(n=>n!==0))throw new Error('Unexpected XMIDI trailing events');
 const ticks=Math.max(1,tick,last);
 return {events,ticks,duration:ticks/120,meta,system};
}
export class XmiArchive{
 private readonly archive:LskArchive;
 constructor(bytes:Uint8Array){this.archive=new LskArchive(bytes);}
 get count(){return this.archive.count;}
 /** 2CC18 decrements the unflagged original music ID before loading. */
 sequence(id:number){
  if(!Number.isInteger(id)||id<1||id>this.count)throw new Error('Original XMI ID outside archive: '+id);
  return decodeXmi(this.archive.decode(id-1,{maxRawSize:2*1024*1024}));
 }
}
export interface XmiNote{tick:number;end:number;channel:number;note:number;velocity:number;program:number;volume:number;expression:number;pan:number;bend:number;}
/** Preview timbre projection. Preserve note timing, program, note-on
 * mixer values and sustain pedal; dynamic controllers/pitch bend
 * during an already sounding note are not full AIL emulation. */
export function projectXmiNotes(sequence:XmiSequence):XmiNote[]{
 const states=Array.from({length:16},()=>({program:0,volume:100,expression:127,pan:64,bend:8192,range:2,rpnHi:127,rpnLo:127}));
 const pedal=Array.from({length:16},()=>[] as {tick:number;down:boolean}[]);
 const notes:XmiNote[]=[];
 const active=new Map<string,XmiNote[]>();
 for(const e of sequence.events){
  const s=states[e.channel];
  if(e.kind==='program')s.program=e.program;
  else if(e.kind==='bend')s.bend=e.value;
  else if(e.kind==='control'){
   const n=e.value;
   switch(e.controller){
    case 7:s.volume=n;break;case 11:s.expression=n;break;case 10:s.pan=n;break;
    case 64:pedal[e.channel].push({tick:e.tick,down:n>=64});break;
    case 101:s.rpnHi=n;break;case 100:s.rpnLo=n;break;
    case 6:if(s.rpnHi===0&&s.rpnLo===0)s.range=n;break;
   }
  }else if(e.kind==='note'){
   const note:XmiNote={tick:e.tick,end:e.tick+Math.max(1,e.duration),channel:e.channel,note:e.note,
    velocity:e.velocity,program:s.program,volume:s.volume,expression:s.expression,pan:s.pan,bend:(s.bend-8192)/8192*s.range};
   notes.push(note);const key=e.channel+':'+e.note,list=active.get(key)??[];list.push(note);active.set(key,list);
  }else if(e.kind==='off'){
   const list=active.get(e.channel+':'+e.note);
   const note=list?.find(x=>x.end>e.tick);if(note)note.end=Math.max(note.tick+1,e.tick);
  }
 }
 for(const n of notes){
  if(n.channel===9)continue;
  const controls=pedal[n.channel];let down=false;
  for(const c of controls){if(c.tick>n.end)break;down=c.down;}
  if(down)n.end=controls.find(c=>c.tick>n.end&&!c.down)?.tick??sequence.ticks;
  n.end=Math.max(n.tick+1,n.end);
 }
 return notes;
}
