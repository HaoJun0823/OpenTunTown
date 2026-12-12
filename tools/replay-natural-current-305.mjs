/** Rebuild the actual current-policy continuation through second ORC2.
 * All saves are generated locally from user-owned resources. The frozen
 * index authenticates the exact 302 plot seed, stage reports and saves.
 * --verify-existing validates bytes only; it never claims execution.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sha256} from './natural-continuation-305.mjs';
const [game,output,...flags]=process.argv.slice(2);
assert(game&&output,'Usage: node tools/replay-natural-current-305.mjs GAME_DIR OUTPUT_DIR [--plot-checkpoint=FILE|--opening-report=FILE|--verify-existing]');
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(output),gameDir=path.resolve(game);
const ledger=JSON.parse(fs.readFileSync(path.join(here,'../docs/validation/natural-current-continuation-305.json'),'utf8'));
const prefix=JSON.parse(fs.readFileSync(path.join(here,'../docs/validation/natural-current-prefix-302.json'),'utf8'));
const expected=prefix.stages.find(s=>s.stage==='plot');
assert.equal(ledger.plotSeedSha256,expected.checkpointSha256);
assert.deepEqual(ledger.stages.map(s=>s.stage),['road','lab','lab-return','rematch']);
const hash=p=>sha256(fs.readFileSync(p)),report=n=>path.join(root,n+'.json'),checkpoint=(n,label)=>report(n)+'.'+label+'.checkpoint';
const seed=path.join(root,'plot-seed.checkpoint');
function verifySeed(file){
 assert.equal(hash(file),ledger.plotSeedSha256,'Not the frozen 302 current-policy plot checkpoint');
 const p=JSON.parse(fs.readFileSync(file,'utf8')).payload;
 assert.equal(p.state.entryId,expected.scene);assert.equal(p.frames,expected.frame);assert.equal(p.state.randomCursor,expected.rng);assert.equal(p.script.money,expected.money);
}
function verify(n,input){
 const row=ledger.stages.find(e=>e.stage===n);assert(row);assert.equal(hash(input),row.seedSha256,'Stage seed mismatch: '+n);
 assert.equal(hash(report(n)),row.reportSha256,'Report mismatch: '+n);
 const q=JSON.parse(fs.readFileSync(report(n),'utf8'));assert.equal(q.currentPolicy,305);assert.equal(q.seedSha256,row.seedSha256);assert.equal(q.phase,row.phase);assert(!q.error);
 const cases=ledger.checkpoints.filter(c=>c.stage.startsWith(n+'/'));
 assert.deepEqual(q.checkpoints.map(c=>c.label),cases.map(c=>c.stage.split('/')[1]));
 for(const c of cases){
   assert.equal(path.basename(c.filename),c.filename);
   assert.equal(c.filename,n+'.json.'+c.stage.split('/')[1]+'.checkpoint');
   const file=path.join(root,c.filename);assert.equal(hash(file),c.checkpointSha256,'Checkpoint mismatch: '+c.stage);
   const p=JSON.parse(fs.readFileSync(file,'utf8')).payload;
   assert.equal(p.frames,c.frame);assert.equal(p.state.entryId,c.scene);assert.equal(p.state.randomCursor,c.rng);assert.equal(p.script.money,c.money);
 }
 console.log('Verified natural stage:',n,cases.length,'checkpoints');
}
const chain=[
 ['road','verify-natural-road-160.mjs',seed,[]],
 ['lab','verify-natural-lab-161.mjs',checkpoint('road','radio'),['--stage=lab']],
 ['lab-return','verify-natural-lab-161.mjs',checkpoint('lab','equipped'),['--stage=return']],
 ['rematch','verify-natural-lab-161.mjs',checkpoint('lab-return','scene202'),['--stage=rematch']]
];
assert(flags.length<=1);
if(flags[0]==='--verify-existing'){
 verifySeed(seed);for(const [n,,input] of chain)verify(n,input);
 console.log('Existing bytes match all four stages. No game execution performed.');process.exit(0);
}
const reusePlot=flags[0]?.startsWith('--plot-checkpoint=')?path.resolve(flags[0].slice('--plot-checkpoint='.length)):undefined;
const reuseOpening=flags[0]?.startsWith('--opening-report=')?path.resolve(flags[0].slice('--opening-report='.length)):undefined;
assert(!flags.length||reusePlot||reuseOpening,'Unknown flag');
if(fs.existsSync(root))assert(fs.statSync(root).isDirectory()&&fs.readdirSync(root).length===0,'Output directory must be empty');
else fs.mkdirSync(root,{recursive:true});
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.toUpperCase().startsWith('OTT_')));
function run(script,args){
 const r=spawnSync(process.execPath,[path.join(here,script),gameDir,...args],{stdio:'inherit',env});
 if(r.error)throw r.error;assert.equal(r.status,0,`Verifier did not complete: ${script} (${r.status}/${r.signal})`);
}
if(reusePlot){verifySeed(reusePlot);fs.copyFileSync(reusePlot,seed);console.log('Reused exact 302 plot checkpoint, not a cold start.');}
else{
 const p=path.join(root,'prefix');run('replay-natural-current-302.mjs',[p,...(reuseOpening?['--opening-report='+reuseOpening]:[])]);
 fs.copyFileSync(path.join(p,'plot.json.checkpoint'),seed);
}
verifySeed(seed);
for(const [n,script,input,args] of chain){run(script,[input,report(n),...args,'--current-restore-305']);verify(n,input);}
console.log('Natural continuation matches the frozen baseline through second ORC2, not full campaign.');
