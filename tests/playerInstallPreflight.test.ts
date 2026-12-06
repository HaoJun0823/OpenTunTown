import {describe,it,expect} from 'vitest';
import {checkPlayerInstall} from '../src/player/PlayerInstallPreflight.js';
const files=()=>['TUNTOWN.EXE','MAPA.EXE','MAPZ.EXE','MAPW.EXE','MAPWA.EXE','ORC.EXE','SMMAP.LSK','WSK.LSK','CHNA1.EXE','CHNA2.EXE'].map(name=>({name,blob:{size:1}}));
describe('Player resource selection preflight',()=>{
 it('accepts complete core resource names without requiring nonexistent CHNA3',()=>{
   expect(checkPlayerInstall(files())).toBe(undefined);
 });
 it('identifies missing chapter and duplicated resources before allocating bytes',()=>{
   const a=files();a.pop();expect(()=>checkPlayerInstall(a)).toThrow('CHNA2.EXE');
   const b=files();b.push(b[0]);expect(()=>checkPlayerInstall(b)).toThrow('重复');
 });
 it('rejects oversized and invalid individual/total file lengths',()=>{
   const a=files();a[0].blob.size=128*1024*1024+1;expect(()=>checkPlayerInstall(a)).toThrow('128 MiB');
   a[0].blob.size=100*1024*1024;a[1].blob.size=100*1024*1024;expect(()=>checkPlayerInstall(a)).toThrow('192 MiB');
   a[0].blob.size=-1;expect(()=>checkPlayerInstall(a)).toThrow();
 });
});
