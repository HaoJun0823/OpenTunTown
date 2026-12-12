import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);


const exe=files.get('TUNTOWN.EXE'),code=(a,n)=>Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+n)).toString('hex');
const contracts=[
 [0x341de,'f783d9fd000004000000','Experience eligibility flag 4'],
 [0x341ee,'f783d9fd000000002000','Experience eligibility flag 200000'],
 [0x341fe,'83bbf9ce000003','Experience type 3 exclusion'],
 [0x3420b,'8b83797101000fb7c00305fd8f0000898379710100','Award experience in first physical-slot pass'],
 [0x34225,'b905000000c7052a8b000000000000','Restart at slot zero for growth pass'],
 [0x3423b,'e8ec020000','Growth directory lookup'],
 [0x34253,'663b46100f820c020000','Compare next original experience threshold'],
 [0x34330,'ff83194f0100','Increment level once'],
 [0x34394,'8b2d01900000668b7d1e0fb7ff83ff06740790909090897efc','Insert growth skill unless item 6'],
 [0x343ec,'0183992901008b83992901008983191d0100','HP maximum increment and restore'],
 [0x34409,'0183d92f01008b83d92f01008983b92c0100','MP maximum increment and restore'],
 [0x34464,'e9ccfdffff','Repeat growth lookup for same slot']
];
for(const [a,hex] of contracts)assert.equal(code(a,hex.length/2),hex);
const natural=JSON.parse(fs.readFileSync(process.argv[3],'utf8')),w=natural.rewardApplicationWitnesses[0].growthStages;
const rows=res.battleResources.catalog.growth();
assert(w.completed.complete&&w.steps.length>0);
const verified=w.steps.map(s=>{
 const a=rows.rows(s.id)[s.from-1],b=rows.rows(s.id)[s.to-1],xp=w.experience.find(r=>r.slot===s.slot);
 assert.equal(s.from+1,s.to);assert((xp.after&65535)>=b.experience);
 assert.equal(s.learned,b.learnItem===6?undefined:b.learnItem);
 return {slot:s.slot,id:s.id,from:s.from,to:s.to,threshold:b.experience,
   delta:[b.hp-a.hp,b.mp-a.mp,b.attack-a.attack,b.defense-a.defense,b.rate-a.rate].map(x=>x&65535)};
});
const report={scope:'Actual local EXE instruction contracts and adjacent ORC growth rows checked against the measured natural replay. Static code evidence, not DOS execution.',contracts:contracts.map(([a,_,meaning])=>({address:'0x'+a.toString(16),meaning})),verified};
fs.writeFileSync(process.argv[4],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
