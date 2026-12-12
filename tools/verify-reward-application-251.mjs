import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const dir=process.argv[2],file=fs.readdirSync(dir).find(n=>n.toUpperCase()==='TUNTOWN.EXE');
assert(file);
const exe=fs.readFileSync(path.join(dir,file)),code=(a,n)=>Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+n)).toString('hex');
const contracts=[
 [0x33f74,'a1fd8f00008b0d05900000ba00000000f7f1a3fd8f0000','Experience divided before reward display'],
 [0x33f8b,'a10190000001051eca0100','Money added before reward drawing'],
 [0x340be,'ff051aca0100e8dfe3fdff','One CP increment before HUD drawing'],
 [0x340e1,'49010d1aca0100','Interrupted count adds remainder'],
 [0x34117,'b103e8e082ffffe8ac97ffffe8ac000000','Wait, screen release, then experience/growth owner'],
 [0x34183,'e82bbbffffe8fa030000','Actor return before map restore']
];
for(const [addr,hex] of contracts)assert.equal(code(addr,hex.length/2),hex);
const report={scope:'Actual local original EXE instruction bytes, not DOS hardware execution; ordering evidence for 48 money, CP and later growth/restore.',contracts:contracts.map(([a,_,meaning])=>({address:'0x'+a.toString(16),meaning}))};
fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
