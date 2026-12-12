/** Batch308 continuation; never modifies supplied checkpoints or original resources. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sha256} from './natural-continuation-305.mjs';
const [game,output,...flags]=process.argv.slice(2);
assert(game&&output,'Usage: node tools/replay-natural-current-308.mjs GAME_DIR OUTPUT_DIR [--rematch-checkpoint=FILE]');
assert(flags.length<=1&&(!flags.length||flags[0].startsWith('--rematch-checkpoint=')),'Unknown flag');
const here=path.dirname(fileURLToPath(import.meta.url)),out=path.resolve(output),gameDir=path.resolve(game);
const frozen=JSON.parse(fs.readFileSync(path.join(here,'../docs/validation/natural-current-continuation-305.json'),'utf8'));
const expected=frozen.checkpoints.find(c=>c.stage==='rematch/rematch-victory');
const hash=file=>sha256(fs.readFileSync(file));
const inputSeed=flags.length?path.resolve(flags[0].slice('--rematch-checkpoint='.length)):undefined;
if(inputSeed)assert.equal(hash(inputSeed),expected.checkpointSha256,'Not the frozen Batch305 rematch seed');
if(fs.existsSync(out))assert(fs.statSync(out).isDirectory()&&!fs.readdirSync(out).length,'Output directory must be empty');
else fs.mkdirSync(out,{recursive:true});
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.toUpperCase().startsWith('OTT_')));
function run(script,args){
 const r=spawnSync(process.execPath,[path.join(here,script),gameDir,...args],{stdio:'inherit',env});
 if(r.error)throw r.error;
 assert.equal(r.status,0,`Verifier did not complete: ${script} (${r.status}/${r.signal})`);
}
const seed=path.join(out,'rematch-seed.checkpoint');
if(inputSeed)fs.copyFileSync(inputSeed,seed);
else{
 const prefix=path.join(out,'current305');
 run('replay-natural-current-305.mjs',[prefix]);
 fs.copyFileSync(path.join(prefix,expected.filename),seed);
}
assert.equal(hash(seed),expected.checkpointSha256);
const stages=[
 ['training','training','trained','training-complete'],
 ['duel-road','road','scene222','road-complete'],
 ['duel-approach','approach','near-duel','approach-complete'],
 ['duel','duel','duel-victory','duel-victory'],
 ['field-entry','field-entry','scene300','field-entry-complete']
];
const index={batch:308,playerBuild:307,seedSha256:hash(seed),stages:[],checkpoints:[]};
let input=seed;
for(const [name,stage,label,phase] of stages){
 const report=path.join(out,name+'.json');
 run('verify-natural-training-308.mjs',[input,report,'--stage='+stage]);
 const q=JSON.parse(fs.readFileSync(report,'utf8'));
 assert.equal(q.stage,stage);assert.equal(q.phase,phase);assert(!q.error);assert.equal(q.seedSha256,hash(input));
 assert(q.checkpoints.length>0);assert.equal(q.checkpoints.at(-1).label,label);
 assert.equal(new Set(q.checkpoints.map(c=>c.label)).size,q.checkpoints.length);
 for(const c of q.checkpoints){
   assert(/^[a-z0-9-]+$/.test(c.label)&&c.label!=='partial');
   const file=report+'.'+c.label+'.checkpoint',p=JSON.parse(fs.readFileSync(file,'utf8')).payload;
   assert.equal(hash(file),c.sha256);assert.equal(p.frames,c.point.frame);
   assert.equal(p.state.entryId,c.point.scene);assert.equal(p.script.money,c.money);
   index.checkpoints.push({stage:name+'/'+c.label,filename:path.basename(file),scene:p.state.entryId,frame:p.frames,money:p.script.money,rng:p.state.randomCursor,checkpointSha256:c.sha256});
 }
 index.stages.push({stage:name,phase,seedSha256:hash(input),reportSha256:hash(report),checkpointCount:q.checkpoints.length,steps:q.steps,completed:q.completed,battles:q.battles.map(b=>({encounter:b.encounter,outcome:b.outcome,ticks:b.ticks,actions:b.actions.length??b.actions,currentRestore:b.currentRestore}))});
 input=report+'.'+label+'.checkpoint';
 fs.writeFileSync(path.join(out,'progress.json'),JSON.stringify(index,null,2)+'\n');
 console.log('Completed stage:',name);
}
fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(index,null,2)+'\n');
console.log('Current natural continuation reached scene300, not full campaign.');
