// Exact-byte evidence from original LE code; no DOS execution or new semantic claim.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
const [exe,output]=process.argv.slice(2);
assert(exe&&output,'Usage: node tools/audit-native-stock-310.mjs TunTown.EXE REPORT');
assert(!fs.existsSync(output),'Output report must be new');
const raw=fs.readFileSync(exe),hash=sha256(raw);
assert.equal(hash,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const windows=[
  {
    "address": 201099,
    "end": 201119,
    "bytes": "66adc1e0108b93194f0100668bc28983194f0100",
    "scope": "impact selector loaded from original action word"
  },
  {
    "address": 204829,
    "end": 204913,
    "bytes": "81a3d9fd0000ffffffdff78379710100000000107431909090908b83194f0100b941040000c1e110668bc8898b194f010081a379710100ffffffef60bef98f0000e8b6e9feff6183bbd9160100000f84bd010000",
    "scope": "zero effective power jumps before numeric hit callback"
  },
  {
    "address": 209196,
    "end": 209329,
    "bytes": "c1e8103daf0500007546909090908b8b3907010081b999ac000030020000753090909090b80000008083f0ff218159550100c781f964010000000000c781191d010005000000c78199290100050000003d4f050000752e909090908b8b3907010081b999ac00006c010000751890909090c781191d010005000000c7819929010005000000",
    "scope": "GF1455/560 and GF1359/364 conditional current/max HP reset"
  },
  {
    "address": 205369,
    "end": 205421,
    "bytes": "f783d9fd000008000000741d909090908b83392001008983191d010089835923010083a3d9fd0000f7c783793f010000000000c3",
    "scope": "pending HP commit and display timer cleanup"
  }
];
const offset=0x9e00;
for(const w of windows){
 const bytes=raw.subarray(w.address+offset,w.end+offset);
 assert.equal(bytes.length,w.end-w.address);
 assert.equal(bytes.toString('hex'),w.bytes,`Original byte mismatch at ${w.address.toString(16)}`);
}
const zero=0x3206b+offset;
assert.equal(raw.readUInt16LE(zero),0x840f);
assert.equal(0x3206b+6+raw.readInt32LE(zero+2),0x3222e);
const report={batch:310,scope:'Exact original executable windows and rel32 zero-power branch; static evidence only',exeSha256:hash,codeFileOffset:offset,windows,zeroPowerBranch:{from:0x3206b,to:0x3222e}};
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log('Verified original native stock windows:',windows.length);
