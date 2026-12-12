import fs from 'node:fs';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
const [exe,out]=process.argv.slice(2);assert(exe&&out,'Usage: node tools/audit-timed-native-314.mjs TunTown.EXE REPORT');assert(!fs.existsSync(out));
const raw=fs.readFileSync(exe),hash=sha256(raw),offset=0x9e00;
assert.equal(hash,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const windows=[
  {
    "address": 197253,
    "end": 197291,
    "bytes": "833d1b900000000f84e5000000ff0d1b900000833d1b900000010f85d2000000ff051b900000"
  },
  {
    "address": 197381,
    "end": 197440,
    "bytes": "800d8a89000002a11723000050a18476000050c70517230000080000008b3d1f900000e844ecfeff58a38476000058a31723000080258a890000fd"
  },
  {
    "address": 205369,
    "end": 205421,
    "bytes": "f783d9fd000008000000741d909090908b83392001008983191d010089835923010083a3d9fd0000f7c783793f010000000000c3"
  },
  {
    "address": 209105,
    "end": 209196,
    "bytes": "8bb399420100c1ee1083fe000f853e010000e8ae0100008bf0c1e0108b9399420100668bc28983994201008b83991001008bd00fb7d2899659f1000066b80000e86fedffffc78639ee0000000000008b83194f01008986194f0100"
  },
  {
    "address": 116586,
    "end": 116607,
    "bytes": "8bab59f1000081e5ff7f000083fd000f8449040000"
  },
  {
    "address": 117704,
    "end": 117705,
    "bytes": "c3"
  },
  {
    "address": 196220,
    "end": 196254,
    "bytes": "56e88dd2feff83bb79f4000000751390909090c78339ee000000000000e8b8c8feff"
  },
  {
    "address": 196343,
    "end": 196417,
    "bytes": "bb000000008b0d95ac0000b800000200e8791f0000c78379f400000000000051a19089000083fb14730990909090a18c8900008983f9b50000e8cecdfeffe81cc8feff5983c304e2c2c3"
  }
];
for(const w of windows)assert.equal(raw.subarray(w.address+offset,w.end+offset).toString('hex'),w.bytes);
const u32=a=>raw.readUInt32LE(a+offset),u16=a=>raw.readUInt16LE(a+offset);
assert.equal(u16(0x30292),0x0dff);assert.equal(u32(0x30294),0x901b);
assert.equal(u16(0x302a5),0x05ff);assert.equal(u32(0x302a7),0x901b);
assert.equal(u32(0x3031a),0x2317);assert.equal(u32(0x3031e),8);
assert.equal(u32(0x30324),0x901f);
assert.equal(u32(0x3224b),0x12039);assert.equal(u32(0x32251),0x11d19);assert.equal(u32(0x32257),0x12359);
assert.equal(raw[0x32261+offset],0xf7);
assert.equal(u32(0x1c772),0x7fff);
assert.equal(u16(0x1c779),0x840f);
assert.equal(0x1c77f+raw.readInt32LE(0x1c77b+offset),0x1cbc8);
assert.equal(raw[0x1cbc8+offset],0xc3);
fs.writeFileSync(out,JSON.stringify({batch:314,scope:'Original executable byte windows only; no DOS execution or complete register lifetime claim',exeSha256:hash,offset,windows,staticReturn:{selectorMask:0x7fff,zeroBranch:0x1c779,return:0x1cbc8},timer:{counter:0x901b,reference:0x901f,due:2,currentSlotByteOffset:8},hpCommit:{pending:0x12039,destinations:[0x11d19,0x12359],flag:8}},null,2)+'\n',{flag:'wx'});
console.log('Original timer, pending HP commit, phase11 byte windows verified:',windows.length);
