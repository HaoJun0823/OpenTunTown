/** Replay the current natural prefix (ORC1 -> base -> ORC14/13/2).
 * Default: generate opening from original title. Optional --opening-report
 * accepts ONLY the exact already-verified current opening report + .checkpoint.
 * All generated files are private and local. Do not overwrite an existing run.
 * --verify-existing checks files against frozen evidence only, not execution.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const [game,output,...flags]=process.argv.slice(2);
assert(game&&output,'Usage: node tools/replay-natural-current-302.mjs GAME_DIR OUTPUT_DIR [--opening-report=FILE|--verify-existing]');
const here=path.dirname(fileURLToPath(import.meta.url)),T=path.resolve(game),R=path.resolve(output);
const baseline=JSON.parse(fs.readFileSync(path.join(here,'../docs/validation/natural-current-prefix-302.json'),'utf8'));
const hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const stageNames=['opening','base','items','supply','street','plot'];
assert.deepEqual(baseline.stages.map(s=>s.stage),stageNames);
const report=n=>path.join(R,n+'.json'),cp=n=>report(n)+'.checkpoint';
const verify=(n,reportPath=report(n))=>{
 const expected=baseline.stages.find(s=>s.stage===n),checkpoint=reportPath+'.checkpoint';
 assert.equal(hash(reportPath),expected.reportSha256,'Report differs: '+n);
 assert.equal(hash(checkpoint),expected.checkpointSha256,'Checkpoint differs: '+n);
 const p=JSON.parse(fs.readFileSync(checkpoint,'utf8')).payload;
 assert.equal(p.frames,expected.frame);assert.equal(p.state.entryId,expected.scene);
 assert.equal(p.state.randomCursor,expected.rng);assert.equal(p.script.money,expected.money);
 console.log('Verified bytes:',n,expected.checkpointSha256);
};
if(flags.includes('--verify-existing')){
 assert.equal(flags.length,1);for(const n of stageNames)verify(n);
 console.log('Existing files match the baseline; no execution performed.');process.exit(0);
}
const seed=flags.find(f=>f.startsWith('--opening-report='));assert(flags.length===(seed?1:0));
if(fs.existsSync(R))assert(fs.statSync(R).isDirectory()&&fs.readdirSync(R).length===0,'Output directory must be empty');
else fs.mkdirSync(R,{recursive:true});
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.toUpperCase().startsWith('OTT_')));
function run(n,script,args){
 console.log('Natural current stage:',n,script);
 const q=spawnSync(process.execPath,[path.join(here,script),T,...args],{stdio:'inherit',env});
 if(q.error)throw q.error;
 assert.equal(q.status,0,`Stage ${n} did not finish (${q.status}/${q.signal})`);
 verify(n);
}
if(seed){
 const source=path.resolve(seed.slice('--opening-report='.length));verify('opening',source);
 fs.copyFileSync(source,report('opening'));fs.copyFileSync(source+'.checkpoint',cp('opening'));verify('opening');
 console.log('Reused exact verified opening; not a fresh cold start.');
}else run('opening','verify-original-native-battle-123.mjs',[report('opening'),'--continuous','--visual-134','--resumable','--checkpoint-145','--export-local-checkpoint','--post-restore-289']);
run('base','verify-natural-base-154.mjs',[cp('opening'),report('base'),'--export-local-checkpoint']);
run('items','verify-local-field-items.mjs',[cp('base'),report('items'),'--export-local-checkpoint']);
run('supply','verify-natural-supply-battle-155.mjs',[cp('items'),report('supply'),'--export-local-checkpoint','--current-restore-302']);
run('street','verify-natural-plot247-156.mjs',[cp('supply'),report('street'),'--export-local-checkpoint','--current-restore-302']);
run('plot','verify-natural-plot247-156.mjs',[cp('street'),report('plot'),'--plot247','--export-local-checkpoint','--current-restore-302']);
console.log('All six prefix checkpoints match. This is not the full campaign.');
