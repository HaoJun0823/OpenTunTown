import {describe,it,expect} from 'vitest';
import {encodeEngineCheckpoint,decodeEngineCheckpoint,engineResourceIdentity,ENGINE_CHECKPOINT_FORMAT} from '../src/core/save/EngineCheckpoint.js';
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
