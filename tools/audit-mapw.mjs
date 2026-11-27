/** Read-only original MAPW + MAPWA inventory.
 * Usage: npm run build:core && node tools/audit-mapw.mjs <TunTown> [report.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import {MapwArchive,MAPW_LAYOUTS,MAPW_HANDLERS} from '../.lsk-check/src/core/scene/MapwArchive.js';
import {MAPW_EXECUTABLE_CONTROL_OPS,MAPW_SERVICES} from '../.lsk-check/src/core/scene/MapwVM.js';
import {MAPW_WORLD_SERVICE_OPS} from '../.lsk-check/src/core/scene/MapwWorldRuntime.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const root=process.argv[2];if(!root)throw new Error('Usage: audit-mapw.mjs <TunTown> [report.json]');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const archives=['MAPW','MAPWA'].map(bank=>new MapwArchive(read(bank+'.EXE'),bank));
const catalog=new SceneCatalog(read('MAPA.EXE')),headers=new Set(),used=new Map();
for(const id of catalog.ids){
 const e=catalog.entry(id);if(headers.has(e.headerOffset))continue;headers.add(e.headerOffset);
 for(const r of e.entities.records)if(r.field00&&r.field12)used.set(r.field12,(used.get(r.field12)??0)+1);
}
const allIds=new Set(archives.flatMap(a=>a.ids));
const sorted=m=>[...m].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).map(([id,count])=>({id,count}));
const banks=archives.map(archive=>{
 const scans=archive.ids.map(id=>archive.scan(id)),unknown=new Map(),issues={},decoded=new Map();
 for(const s of scans){
   for(const i of s.instructions)decoded.set(i.opcode,(decoded.get(i.opcode)??0)+1);
   for(const i of s.issues){
     issues[i.reason]=(issues[i.reason]??0)+1;
     if(i.reason==='unknown-layout')unknown.set(i.opcode,(unknown.get(i.opcode)??0)+1);
   }
 }
 const entries=scans.map(s=>({id:s.id,start:s.start,complete:s.complete,instructions:s.instructions.length,
   referencedRecords:used.get(s.id)??0,issues:s.issues,
   // All decoded ops have native layouts; distinguish direct executable
   // control-only programs from programs requiring world services.
   controlOnly:s.complete&&s.instructions.every(i=>MAPW_EXECUTABLE_CONTROL_OPS.includes(i.opcode))}));
 const refs=entries.filter(s=>s.referencedRecords);
 return {bank:archive.bank,directory:{entries:archive.count,distinctStarts:new Set(scans.map(s=>s.start)).size,codeStart:archive.codeStart,codeEnd:archive.codeEnd},
   scans:{complete:scans.filter(s=>s.complete).length,incomplete:scans.filter(s=>!s.complete).length,issues},
   referenced:{ids:refs.length,complete:refs.filter(s=>s.complete).length,records:refs.reduce((a,s)=>a+s.referencedRecords,0),
      controlOnly:refs.filter(s=>s.controlOnly).length},
   controlOnly:entries.filter(s=>s.controlOnly).length,
   unknownLayouts:sorted(unknown),decodedOpcodes:sorted(decoded),entries};
});
const report={scope:'Static decode of both original banks, both branches. No dynamic execution or timing proof; self-modifying opcode18 requires a runtime service.',
 headers:headers.size,banks,referenced:{ids:used.size,complete:banks.reduce((n,b)=>n+b.referenced.complete,0),outsideBanks:sorted(new Map([...used].filter(([id])=>!allIds.has(id))))},
 dispatch:MAPW_HANDLERS.map((handler,opcode)=>({opcode,handler,layout:MAPW_LAYOUTS[opcode],
    runtime:MAPW_EXECUTABLE_CONTROL_OPS.includes(opcode)?'control':MAPW_SERVICES[opcode],
    worldService:MAPW_WORLD_SERVICE_OPS.includes(opcode)?'bounded-execution':MAPW_EXECUTABLE_CONTROL_OPS.includes(opcode)?'not-required':'pending'}))};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,banks:banks.map(b=>({...b,entries:undefined}))},null,2));
