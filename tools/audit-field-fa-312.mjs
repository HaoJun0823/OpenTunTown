// Static original-byte audit and read-only audit of observed GF steps.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
const [exe,whiteReport,out]=process.argv.slice(2);
assert(exe&&whiteReport&&out,'Usage: node tools/audit-field-fa-312.mjs TunTown.EXE WHITE_REPORT OUTPUT');
assert(!fs.existsSync(out),'Output must be new');
const raw=fs.readFileSync(exe),exeSha256=sha256(raw);
assert.equal(exeSha256,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const windows=[
  {
    "address": 116916,
    "end": 116941,
    "bytes": "818bd9fd00000000002083c602838339ee000002e91bffffff"
  }
],offset=0x9e00;
for(const w of windows)assert.equal(raw.subarray(w.address+offset,w.end+offset).toString('hex'),w.bytes);
const at=0x1c8b4+offset;
assert.equal(raw.readUInt16LE(at),0x8b81);
assert.equal(raw.readUInt32LE(at+2),0xfdd9);
assert.equal(raw.readUInt32LE(at+6),0x20000000);
assert.equal(raw[0x1c8c8+offset],0xe9);
assert.equal(0x1c8cd+raw.readInt32LE(0x1c8c9+offset),0x1c7e8);
const reportBytes=fs.readFileSync(whiteReport),q=JSON.parse(reportBytes);
assert.equal(q.batch,312);assert.equal(q.stage,'white');assert.equal(q.phase,'white-complete');assert(!q.error);
assert.equal(q.final.point.scene,480);assert(q.final.party.some(p=>p.id===562));
assert(q.scripts.some(s=>s.scene===301&&s.reference===258&&s.cause==='region'));
const rows=q.faWitnesses;assert(rows.length);
for(const r of rows){
 assert(r.commands.includes(0xfa));assert.equal(r.flagsAfter,(r.flagsBefore|0x20000000)>>>0);
 assert.equal(r.after.tileOffsetX,0);assert.equal(r.after.tileOffsetY,0);
 assert.equal(r.after.footprintWidth,r.before.footprintWidth);assert.equal(r.after.footprintHeight,r.before.footprintHeight);
}
const a=rows.find(r=>r.id===1098&&r.direction===6&&r.flagsBefore===0);
assert(a);assert.deepEqual(a.commands,[250,253,32772]);assert.equal(a.before.spriteId,838);assert.equal(a.after.spriteId,838);
assert.equal(a.before.frameIndex,3);assert.equal(a.after.frameIndex,4);
const result={batch:312,scope:'Static original-byte evidence and read-only audit of actual observed AnimationCatalog.step calls in the natural region258 route; repeated calls are not asserted to be distinct DOS updates',exeSha256,offset,windows,whiteReportSha256:sha256(reportBytes),marker:{register:0xfdd9,mask:0x20000000,returnAddress:0x1c7e8},observedCalls:rows.length,firstMarkerTransitions:rows.filter(r=>!(r.flagsBefore&0x20000000)).length,witnesses:rows,final: q.final.point};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('Verified original FA bytes and observed field calls:',rows.length);
