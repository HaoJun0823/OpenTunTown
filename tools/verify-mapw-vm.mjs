/** Exhaustive original-resource instruction probes for Batch75.
 * Does not execute world services or claim all programs run end-to-end.
 * Usage: npm run build:core && node tools/verify-mapw-vm.mjs <TunTown> [report.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {MapwArchive,MAPW_HANDLERS,MAPW_LAYOUTS} from '../.lsk-check/src/core/scene/MapwArchive.js';
import {MapwVM,MAPW_EXECUTABLE_CONTROL_OPS,MAPW_SERVICES} from '../.lsk-check/src/core/scene/MapwVM.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const root=process.argv[2];if(!root)throw new Error('Usage: verify-mapw-vm.mjs <TunTown> [report.json]');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const a=new MapwArchive(read('MAPW.EXE')),b=new MapwArchive(read('MAPWA.EXE'),'MAPWA'),vm=new MapwVM(a,b);
const exe=read('TunTown.EXE'),v=new DataView(exe.buffer,exe.byteOffset,exe.byteLength);
assert.deepEqual(MAPW_HANDLERS,Array.from({length:33},(_,i)=>0x10000+v.getUint32(0x4f2b8+4*i,true)));
assert.equal(Object.keys(MAPW_LAYOUTS).length,33);
const clone=structuredClone;
function seed(id,pc=0){return {actor:{programId:id,pc,delay:3,remainingDelay:0},
 globals:{flags:[],variables:Array(15).fill(0),worldTime:{hour:0,minute:0},elapsedTime:{hours:0,minutes:0},
 mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}}};}
const controls={},services={},programs=new Set(),banks={},anomalies=[],bothBranches={};
const inc=(o,k)=>o[k]=(o[k]??0)+1;
let executed=0,blockedServices=0;
for(const archive of [a,b]){
 const stat=banks[archive.bank]={programs:archive.count,controlProbes:0,serviceProbes:0,completeScans:0};
 for(const id of archive.ids){
   const scan=archive.scan(id),start=scan.start;
   if(scan.complete)stat.completeScans++;else anomalies.push({bank:archive.bank,id,issues:scan.issues});
   for(const i of scan.instructions){
     const pc=(i.address-start)&65535,st=seed(id,pc),before=clone(st);
     if(!MAPW_EXECUTABLE_CONTROL_OPS.includes(i.opcode)){
       const q=vm.step(st);
       assert.equal(q.kind,'service-required',archive.bank+'/'+id+'/'+i.address);
       assert.equal(q.service,MAPW_SERVICES[i.opcode]);assert.deepEqual(q.state,st);
       assert.deepEqual(q.detail,{bank:archive.bank,programId:id,address:i.address,opcode:i.opcode,handler:MAPW_HANDLERS[i.opcode],operands:i.operands});
       assert.deepEqual(st,before);inc(services,i.opcode);stat.serviceProbes++;blockedServices++;continue;
     }
     const variants=[false,true];
     for(const yes of variants){
       const s=seed(id,pc),[x,y,z,w]=i.operands,g=s.globals;
       // Explicit independent before/equal seeds for both branch outcomes.
       // The tests are isolated probes, not writes to the live campaign.
       if(i.opcode===6||i.opcode===9)g.worldTime=yes?{hour:x,minute:y}:{hour:0,minute:0};
       if(i.opcode===24||i.opcode===25)g.elapsedTime=yes?{hours:x,minutes:y}:{hours:0,minutes:0};
       if(i.opcode===15&&yes)g.flags=[x];
       if(i.opcode===14)g.flags=yes?[x]:[];
       if(i.opcode===23)g.variables[x/4]=yes?y:(y+1)>>>0;
       if(i.opcode===20||i.opcode===21)g.variables[x/4]=yes?0xffffffff:0;
       if(i.opcode===5&&yes)g.mapFlags=0x4000;
       const expected=clone(s),e=expected.globals;let target=i.next,kind='advanced';
       if(i.opcode===0)target=start;
       else if(i.opcode===1){expected.actor.programId=0;target=start;kind='stopped';}
       else if(i.opcode===5){e.palette.base=[x,y,z];e.palette.transition=w%256;if(!yes)e.palette.target=[x,y,z];}
       else if(i.opcode===6||i.opcode===24){if(yes||x===0&&y===0)target=z;}
       else if(i.opcode===8)target=x;
       else if(i.opcode===9||i.opcode===25){if(!yes&&(x!==0||y!==0)){target=i.address;kind='waiting';}}
       else if(i.opcode===14){e.flags=y?[x]:[];}
       else if(i.opcode===15){if(yes)target=y;}
       else if(i.opcode===20)e.variables[x/4]=(g.variables[x/4]+1)>>>0;
       else if(i.opcode===21)e.variables[x/4]=(g.variables[x/4]-1)>>>0;
       else if(i.opcode===22)e.variables[x/4]=y;
       else if(i.opcode===23){if(yes)target=z;}
       expected.actor.pc=(target-start)&65535;
       const preserved=clone(s),q=vm.step(s);
       assert.equal(q.kind,kind,archive.bank+'/'+id+'/'+i.address+' opcode '+i.opcode+' '+JSON.stringify(q));
       assert.deepEqual(q.state,expected);assert.deepEqual(s,preserved);
       assert.deepEqual(q.instruction,i);inc(controls,i.opcode);executed++;stat.controlProbes++;
       programs.add(id);
       if([6,9,15,23,24,25].includes(i.opcode))inc(bothBranches,i.opcode+':'+(target===i.next?'fallthrough':target===i.address?'repeat':'jump'));
     }
   }
 }
}
// Verify actual ordinary palette/time program #2 from entry and across
// time thresholds. This program uses no unimplemented world services.
let s=seed(2),timeline=[];
function one(hour,minute,kind,op){
 s.globals.worldTime={hour,minute};const q=vm.step(s);
 assert.equal(q.kind,kind);assert.equal(q.instruction.opcode,op);s=q.state;
 timeline.push({hour,minute,opcode:op,kind,pc:s.actor.pc,flags:s.globals.flags.slice(),palette:clone(s.globals.palette)});
}
one(5,59,'advanced',6);one(5,59,'waiting',9);
one(6,0,'advanced',9);one(6,0,'advanced',5);
assert.deepEqual(s.globals.palette,{base:[97,92,162],target:[97,92,162],transition:55});
one(6,59,'waiting',9);one(7,0,'advanced',9);one(7,0,'advanced',5);one(7,0,'advanced',14);
assert.deepEqual(s.globals.flags,[300]);assert.deepEqual(s.globals.palette.base,[128,128,128]);
one(18,59,'waiting',9);one(19,0,'advanced',9);one(19,0,'advanced',5);one(19,0,'advanced',14);
assert.deepEqual(s.globals.flags,[]);assert.deepEqual(s.globals.palette.base,[148,109,21]);
one(20,59,'waiting',9);one(21,0,'advanced',9);one(21,0,'advanced',5);one(21,0,'advanced',0);
assert.equal(s.actor.pc,0);assert.deepEqual(s.globals.palette.base,[15,26,71]);
one(21,0,'advanced',6);assert.equal(s.actor.pc,0);
// Original MAPWA program uses the same interpreter, not an NPC-specific path.
const alt=seed(5002),alt0=vm.step(alt);
assert.equal(alt0.kind,'waiting');assert.equal(alt0.instruction.opcode,9);
alt.globals.worldTime={hour:8,minute:36};
const alt1=vm.step(alt);assert.equal(alt1.kind,'advanced');assert.equal(vm.step(alt1.state).kind,'service-required');
// Validate the two anomalous directory entries are not used by original MAPA.
const catalog=new SceneCatalog(read('MAPA.EXE')),headers=new Set(),refs=new Set();
for(const id of catalog.ids){const e=catalog.entry(id);if(headers.has(e.headerOffset))continue;headers.add(e.headerOffset);for(const r of e.entities.records)if(r.field00&&r.field12)refs.add(r.field12);}
assert.equal(refs.size,383);assert(!refs.has(200));assert(!refs.has(401));
for(const id of refs)assert(vm.archive(id).scan(id).complete);
assert.equal(vm.step(seed(200)).kind,'blocked');
const bad=a.scan(401).issues[0];assert.equal(bad.opcode,440);
assert.equal(vm.step(seed(401,(bad.address-a.start(401))&65535)).kind,'blocked');
const report={scope:'Independent isolated original instruction probes, not integrated world runtime or DOS differential',
 dispatchTableMatches:true,actualReferencedPrograms:refs.size,allReferencedScannable:true,
 banks,executedControlProbes:executed,programsWithControlProbes:programs.size,executedByOpcode:controls,
 serviceRequestsVerified:blockedServices,servicesByOpcode:services,branchOutcomes:bothBranches,
 originalProgram2:timeline,originalMapwa5002:{before:alt0.kind,after:alt1.kind,next:vm.step(alt1.state).service},anomalies};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,originalProgram2:undefined},null,2));
