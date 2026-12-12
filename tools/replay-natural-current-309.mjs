/** Actual Batch309 continuation. All generated saves remain local. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sha256} from './natural-continuation-305.mjs';
const [game,output,...flags]=process.argv.slice(2);
assert(game&&output,'Usage: node tools/replay-natural-current-309.mjs GAME_DIR OUTPUT_DIR [--scene300-checkpoint=FILE]');
assert(flags.length<=1&&(!flags.length||flags[0].startsWith('--scene300-checkpoint=')),'Unknown flag');
const here=path.dirname(fileURLToPath(import.meta.url)),out=path.resolve(output),gameDir=path.resolve(game);
const frozen=JSON.parse(fs.readFileSync(path.join(here,'../docs/validation/natural-current-continuation-308.json'),'utf8'));
const expected=frozen.checkpoints.find(c=>c.stage==='field-entry/scene300');
assert(expected);
const hash=file=>sha256(fs.readFileSync(file));
const inputSeed=flags.length?path.resolve(flags[0].slice('--scene300-checkpoint='.length)):undefined;
if(inputSeed)assert.equal(hash(inputSeed),expected.checkpointSha256,'Not the frozen Batch308 scene300 seed');
if(fs.existsSync(out))assert(fs.statSync(out).isDirectory()&&!fs.readdirSync(out).length,'Output directory must be empty');
else fs.mkdirSync(out,{recursive:true});
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.toUpperCase().startsWith('OTT_')));
function run(script,args){
 const r=spawnSync(process.execPath,[path.join(here,script),gameDir,...args],{stdio:'inherit',env});
 if(r.error)throw r.error;
 assert.equal(r.status,0,`Verifier did not complete: ${script} (${r.status}/${r.signal})`);
}
const seed=path.join(out,'scene300-seed.checkpoint');
if(inputSeed)fs.copyFileSync(inputSeed,seed);
else{
 const prefix=path.join(out,'current308');
 run('replay-natural-current-308.mjs',[prefix]);
 // Actual execution plus comparison to frozen 308 bytes are separate checks.
 const r=spawnSync(process.execPath,[path.join(here,'verify-natural-current-308.mjs'),prefix],{stdio:'inherit',env});
 if(r.error)throw r.error;
 assert.equal(r.status,0,'Batch308 frozen artifact comparison failed');
 fs.copyFileSync(path.join(prefix,expected.filename),seed);
}
assert.equal(hash(seed),expected.checkpointSha256);
const stages=[['cats','cats-complete','cats-complete'],['west','scene306','highway-entry'],['grass','scene307','grass-road-complete']];
const index={batch:309,playerBuild:307,seedSha256:hash(seed),stages:[],checkpoints:[]};
let input=seed;
for(const [stage,label,phase] of stages){
 const report=path.join(out,stage+'.json');
 run('verify-natural-field-309.mjs',[input,report,'--stage='+stage]);
 const q=JSON.parse(fs.readFileSync(report,'utf8'));
 assert.equal(q.stage,stage);assert.equal(q.phase,phase);assert(!q.error);assert.equal(q.seedSha256,hash(input));
 assert(q.checkpoints.length>0);assert.equal(q.checkpoints.at(-1).label,label);
 assert.equal(new Set(q.checkpoints.map(c=>c.label)).size,q.checkpoints.length);
 for(const c of q.checkpoints){
   assert(/^[a-z0-9-]+$/.test(c.label)&&c.label!=='partial');
   const file=report+'.'+c.label+'.checkpoint',p=JSON.parse(fs.readFileSync(file,'utf8')).payload;
   assert.equal(hash(file),c.sha256);assert.equal(p.frames,c.point.frame);
   assert.equal(p.state.entryId,c.point.scene);assert.equal(p.script.money,c.money);
   index.checkpoints.push({stage:stage+'/'+c.label,filename:path.basename(file),scene:p.state.entryId,frame:p.frames,money:p.script.money,rng:p.state.randomCursor,checkpointSha256:c.sha256});
 }
 index.stages.push({stage,phase,seedSha256:hash(input),reportSha256:hash(report),checkpointCount:q.checkpoints.length,steps:q.steps,completed:q.completed,battles:q.battles.map(b=>({encounter:b.encounter,outcome:b.outcome,ticks:b.ticks,actions:b.actions,currentRestore:b.currentRestore}))});
 input=report+'.'+label+'.checkpoint';
 fs.writeFileSync(path.join(out,'progress.json'),JSON.stringify(index,null,2)+'\n');
 console.log('Completed stage:',stage);
}
fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(index,null,2)+'\n');
console.log('Current natural continuation reached scene307, not full campaign.');
