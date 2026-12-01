import {describe,expect,it} from 'vitest';
import {REQUIRED_INSTALL_PATHS,selectOriginalInstall,normalizedInstallPath} from '../src/core/resource/OriginalInstall.js';
import {crc32,readInstallZip} from '../src/core/resource/InstallZip.js';
const entries=(root:string)=>REQUIRED_INSTALL_PATHS.map((name,i)=>({path:root+name,value:i}));
/** Minimal synthetic ZIP32 stored entries. Real DEFLATE and CRC are
 * verified separately on the original CHS.zip. */
function archive(input:{path:string;data:number[];method?:number;flags?:number}[]){
  const locals:Uint8Array[]=[],central:Uint8Array[]=[];
  let offset=0;
  for(const f of input){
    const name=new TextEncoder().encode(f.path),data=Uint8Array.from(f.data),crc=crc32(data);
    const local=new Uint8Array(30+name.length+data.length),l=new DataView(local.buffer);
    l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,f.flags??0,true);l.setUint16(8,f.method??0,true);
    l.setUint32(14,crc,true);l.setUint32(18,data.length,true);l.setUint32(22,data.length,true);l.setUint16(26,name.length,true);
    local.set(name,30);local.set(data,30+name.length);
    const c=new Uint8Array(46+name.length),v=new DataView(c.buffer);
    v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,f.flags??0,true);v.setUint16(10,f.method??0,true);
    v.setUint32(16,crc,true);v.setUint32(20,data.length,true);v.setUint32(24,data.length,true);v.setUint16(28,name.length,true);v.setUint32(42,offset,true);c.set(name,46);
    locals.push(local);central.push(c);offset+=local.length;
  }
  const size=central.reduce((n,c)=>n+c.length,0),end=new Uint8Array(22),v=new DataView(end.buffer);
  v.setUint32(0,0x06054b50,true);v.setUint16(8,input.length,true);v.setUint16(10,input.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);
  const out=new Uint8Array(offset+size+22);let p=0;
  for(const b of [...locals,...central,end]){out.set(b,p);p+=b.length;}
  return out;
}
const zipEntries=()=>entries('CHS/TunTown/').map(e=>({path:e.path,data:[e.value,1,2,3]}));
const blob=(b:Uint8Array)=>new Blob([new Uint8Array(b).buffer]);
async function rejects(fn:()=>Promise<unknown>){
  let rejected=false;try{await fn();}catch{rejected=true;}
  expect(rejected).toBe(true);
}
describe('Original installation root isolation',()=>{
  it('selects one complete root including correctly located optional files only',()=>{
    const es=[...entries('chs/TunTown/'),{path:'chs/TunTown/save/SM0.sav',value:4},
      {path:'chs/TunTown/CHNA1.exe',value:5},{path:'other/ORC.EXE',value:6},
      {path:'chs/TunTown/DEMO/WSK.LSK',value:7}];
    const r=selectOriginalInstall(es);expect(r.root).toBe('CHS/TUNTOWN/');
    expect(r.files.map(x=>x.name).sort()).toEqual(['CHNA1.EXE','MAPA.EXE','MAPZ.EXE','SM0.SAV','SMMAP.LSK','WSK.LSK']);
  });
  it('selects the optional original MENU.WSK from the correct root only',()=>{
    const r=selectOriginalInstall([...entries('a/'),{path:'a/wsk/menu.wsk',value:8},{path:'other/wsk/menu.wsk',value:9}]);
    expect(r.files.filter(f=>f.name==='MENU.WSK').map(f=>f.value)).toEqual([8]);
  });
  it('selects numbered PCX and demo paths without mixing other roots',()=>{
    const r=selectOriginalInstall([...entries('a/'),{path:'a/mve/s0012.pcx',value:1},
      {path:'a/demo/h01.pcx',value:2},{path:'other/mve/s0001.pcx',value:3},{path:'a/mve/wrong.pcx',value:4}]);
    expect(r.files.filter(f=>f.name.endsWith('.PCX')).map(f=>f.name)).toEqual(['DEMO/H01.PCX','MVE/S0012.PCX']);
  });
  it('accepts a rootless archive and normalizes case and separators',()=>{
    expect(selectOriginalInstall(entries('')).root).toBe('');
    expect(normalizedInstallPath('chs\\map\\smmap.lsk')).toBe('CHS/MAP/SMMAP.LSK');
  });
  it('rejects split installations and multiple complete roots',()=>{
    expect(()=>selectOriginalInstall([...entries('a/').slice(0,2),...entries('b/').slice(2)])).toThrow();
    expect(()=>selectOriginalInstall([...entries('a/'),...entries('b/')])).toThrow();
  });
  it('rejects case-folded duplicate resources and path traversal',()=>{
    expect(()=>selectOriginalInstall([...entries('a/'),{path:'a/mapa.exe',value:99}])).toThrow();
    expect(()=>normalizedInstallPath('../MAPA.EXE')).toThrow();
    expect(()=>normalizedInstallPath('/MAPA.EXE')).toThrow();
    expect(()=>normalizedInstallPath('C:\\MAPA.EXE')).toThrow();
  });
});
describe('Bounded local ZIP32 loader',()=>{
  it('computes standard CRC32 and supports incremental updates',()=>{
    const data=new TextEncoder().encode('123456789');
    expect(crc32(data)).toBe(0xcbf43926);
    expect(crc32(data.subarray(4),crc32(data.subarray(0,4)))).toBe(0xcbf43926);
  });
  it('reads exactly the selected files and reports progress without inflating unrelated entries',async()=>{
    const zip=archive([...zipEntries(),{path:'CHS/TunTown/other.bin',data:[77],method:99}]);
    const progress:number[]=[],r=await readInstallZip(blob(zip),(n)=>progress.push(n));
    expect(r.files.length).toBe(4);expect(progress).toEqual([0,1,2,3,4]);
    const f=r.files.find(f=>f.name==='MAPA.EXE')!;
    expect(Array.from(new Uint8Array(await f.blob.arrayBuffer()))).toEqual([0,1,2,3]);
  });
  it('rejects invalid ZIP and missing or ambiguous game roots',async()=>{
    await rejects(()=>readInstallZip(blob(new Uint8Array(20))));
    await rejects(()=>readInstallZip(blob(archive(zipEntries().slice(0,3)))));
    await rejects(()=>readInstallZip(blob(archive([...zipEntries(),...zipEntries().map(f=>({...f,path:'another/'+f.path}))]))));
  });
  it('rejects altered data CRC and mismatched local header',async()=>{
    const bad=archive(zipEntries());bad[30+new TextEncoder().encode(zipEntries()[0].path).length]^=1;
    await rejects(()=>readInstallZip(blob(bad)));
    const header=archive(zipEntries());header[8]=8;
    await rejects(()=>readInstallZip(blob(header)));
  });
  it('rejects encryption and unsupported compression for selected game entries',async()=>{
    const encrypted=zipEntries().map((e,i)=>({...e,flags:i===0?1:0}));
    await rejects(()=>readInstallZip(blob(archive(encrypted))));
    const unsupported=zipEntries().map((e,i)=>({...e,method:i===0?99:0}));
    await rejects(()=>readInstallZip(blob(archive(unsupported))));
  });
});

it('selects MAPWA and opts into the original full movie directory only for the new host',()=>{
 const files=[...entries('game/'),{path:'game/MAPWA.EXE',value:8},{path:'game/MVE/V0056.LSK',value:9}];
 expect(selectOriginalInstall(files).files.map(f=>f.name).includes('MAPWA.EXE')).toBe(true);
 expect(selectOriginalInstall(files).files.map(f=>f.name).includes('V0056.LSK')).toBe(false);
 expect(selectOriginalInstall(files,{allMovies:true}).files.map(f=>f.name).includes('V0056.LSK')).toBe(true);
});

it('full engine ZIP selects all numbered movies but never inflates original saves',async()=>{
 const data=archive([...zipEntries(),{path:'CHS/TunTown/MVE/V0056.LSK',data:[56]},
   {path:'CHS/TunTown/SAVE/SM0.SAV',data:[99],method:99}]);
 const options={allMovies:true,excludeSaves:true};
 const loaded=await readInstallZip(blob(data),undefined,options);
 expect(loaded.files.map(f=>f.name)).toEqual(['MAPA.EXE','MAPZ.EXE','SMMAP.LSK','V0056.LSK','WSK.LSK']);
 expect(Array.from(new Uint8Array(await loaded.files[3].blob.arrayBuffer()))).toEqual([56]);
 await rejects(()=>readInstallZip(blob(data))); // Legacy still selects saves.
});
