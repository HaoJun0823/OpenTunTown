import {describe,it,expect} from 'vitest';
import {encodeEngineCheckpoint,decodeEngineCheckpoint,engineResourceIdentity,validateCheckpointPathBuffer,ENGINE_CHECKPOINT_FORMAT} from '../src/core/save/EngineCheckpoint.js';
describe('Formal engine checkpoint envelope',()=>{
 it('round-trips plain state without aliasing',()=>{
   const payload={state:{counter:32,flags:[1,2]},list:[{x:8,y:-3}]};
   const text=encodeEngineCheckpoint(payload,'source');
   expect(JSON.parse(text).format).toBe(ENGINE_CHECKPOINT_FORMAT);
   expect(decodeEngineCheckpoint(text,'source')).toEqual(payload);
   payload.state.counter=99;
   expect((decodeEngineCheckpoint(text,'source') as {state:{counter:number}}).state.counter).toBe(32);
 });
 it('checks the resource identity, version and payload checksum',()=>{
   const text=encodeEngineCheckpoint({counter:1},'source');
   expect(()=>decodeEngineCheckpoint(text,'other')).toThrow(/fingerprint/);
   expect(()=>decodeEngineCheckpoint(text.replace('"counter":1','"counter":2'),'source')).toThrow(/checksum/);
   expect(()=>decodeEngineCheckpoint(text.replace('"version":1','"version":2'),'source')).toThrow(/version/);
 });
 it('rejects noninteger numbers, reserved keys and deep data',()=>{
   expect(()=>encodeEngineCheckpoint({v:1.5},'source')).toThrow(/integer/);
   expect(()=>encodeEngineCheckpoint(JSON.parse('{"__proto__":{"polluted":true}}'),'source')).toThrow(/reserved/);
   let q:unknown={};for(let i=0;i<40;i++)q={q};
   expect(()=>encodeEngineCheckpoint(q,'source')).toThrow(/budget/);
 });
 it('binds every selected non-save resource regardless of input ordering',()=>{
   const a=new Map([['A.EXE',Uint8Array.of(1)],['B.LSK',Uint8Array.of(2)]]);
   const b=new Map([...a].reverse());b.set('SM0.SAV',Uint8Array.of(4));
   expect(engineResourceIdentity(a)).toBe(engineResourceIdentity(b));
   b.set('B.LSK',Uint8Array.of(3));expect(engineResourceIdentity(a)).not.toBe(engineResourceIdentity(b));
 });
});

const pathBytes=(...prefix:number[])=>Array.from({length:500},(_,i)=>prefix[i]??0);
describe('Native path buffer checkpoint boundary',()=>{
 it('accepts the live cursor at or before FF, without changing residual bytes',()=>{
   const b={busy:true,cursor:2,bytes:pathBytes(6,8,255)};
   const before=structuredClone(b);validateCheckpointPathBuffer(b);expect(b).toEqual(before);
   validateCheckpointPathBuffer({...b,cursor:0});
 });
 it('rejects a busy cursor beyond the last terminator',()=>{
   expect(()=>validateCheckpointPathBuffer({busy:true,cursor:3,bytes:pathBytes(6,8,255)})).toThrow(/past terminator/);
   expect(()=>validateCheckpointPathBuffer({busy:true,cursor:499,bytes:pathBytes(255)})).toThrow(/past terminator/);
 });
 it('preserves released slots and rejects malformed byte payloads even when not busy',()=>{
   validateCheckpointPathBuffer({busy:false,cursor:499,bytes:pathBytes(255)});
   validateCheckpointPathBuffer({busy:false,cursor:0});
   expect(()=>validateCheckpointPathBuffer({busy:true,cursor:0})).toThrow(/busy buffer payload/);
   expect(()=>validateCheckpointPathBuffer({busy:false,cursor:0,bytes:null})).toThrow(/path bytes/);
   expect(()=>validateCheckpointPathBuffer({busy:false,cursor:0,bytes:[]})).toThrow(/path bytes/);
 });
});
