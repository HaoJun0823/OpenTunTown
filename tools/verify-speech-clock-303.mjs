/** Original dialogue branch contracts and deterministic host-clock checks.
 * The executable mapping is the same LE code segment used by verifier 280.
 * This does not execute DOS or measure its hardware timer. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalSpeechReveal} from '../.lsk-check/src/core/graphics/OriginalSpeechPlayback.js';
const [root,out]=process.argv.slice(2);
assert(root&&out,'Original directory and report required');
const exe=fs.readFileSync(path.join(root,'TunTown.EXE'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const fingerprint=hash(exe);
assert.equal(fingerprint,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const pos=a=>0x19e00+a-0x10000;
const byte=(a,hex)=>assert.equal(exe.subarray(pos(a),pos(a)+hex.length/2).toString('hex'),hex,a.toString(16));
const jne=(a,dest,condition)=>{byte(a,condition);assert.equal(a+6+exe.readInt32LE(pos(a)+2),dest);};
// A71C default, 815F override flag, 8160 override value, 815B active delay.
byte(0x2e286,'a11ca70000');byte(0x2e28b,'803d5f81000000');
byte(0x2e298,'a160810000');byte(0x2e29d,'a35b810000');
// Fast global mode skips the wait; otherwise compare against 75E9.
byte(0x2e46a,'833de575000001');byte(0x2e471,'7411');
byte(0x2e47c,'3905e975000072f8');byte(0x2e484,'c705e975000000000000');
// Explicit override returns to drawing, bypassing input-to-fast-draw.
byte(0x2e48e,'803d5f81000000');jne(0x2e495,0x2e2c0,'0f85');
byte(0x2e4de,'c7055b81000000000000');
// 8151 mode flag bypasses final confirmation.
byte(0x2e74e,'803d5181000001');jne(0x2e755,0x2e826,'0f84');
const cases=[];
for(const timer of [1,60,61,62,120,123,65535]){
 const r=new OriginalSpeechReveal([1,2,4],{timer,skipPause:true});
 const cadence=Math.max(1,Math.ceil(timer*500/(512*60)));
 assert.equal(r.ticksPerGroup,cadence);
 assert.equal(r.visible,1);assert(!r.autoContinue);
 for(let i=1;i<=cadence*2;i++){
  assert(r.confirm()); // input consumed without drawing or acknowledging
  assert.equal(r.tick(),i%cadence===0);
  assert.equal(r.visible,i<cadence?1:i<cadence*2?2:4);
  assert.equal(r.autoContinue,i===cadence*2);
 }
 assert(!r.confirm());assert(!r.tick());assert.equal(r.visible,4);
 cases.push({timer,cadence,totalTicks:cadence*2,finalVisible:r.visible});
}
const ordinary=new OriginalSpeechReveal([1,2,4]);assert(ordinary.confirm());assert(ordinary.complete);assert(!ordinary.confirm());assert(!ordinary.autoContinue);
const fast=new OriginalSpeechReveal([1,2,4],{timer:65535});assert(fast.tick(true));assert(fast.complete);assert(!fast.tick());assert(!fast.autoContinue);
const ranges=[[0x2e286,0x2e2c0],[0x2e46a,0x2e4ed],[0x2e748,0x2e826]].map(([a,b])=>({start:a.toString(16),endExclusive:b.toString(16),sha256:hash(exe.subarray(pos(a),pos(b)))}));
const report={scope:'Native branch byte contracts and host nominal cadence. No DOS execution, real-time measurement or full dialogue semantics.',fingerprint,ranges,explicitOverrideBypassesInputAcceleration:true,skipPauseBypassesFinalConfirmation:true,nominalHostTickMs:60,nominalUnitsPer500ms:512,cases,ordinaryFirstConfirmReveals:true,fastRevealNoRewind:true};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
