import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sha256} from './natural-continuation-305.mjs';
const [game,output,...flags]=process.argv.slice(2);
assert(game&&output,'Usage: node tools/replay-natural-current-310.mjs GAME_DIR OUTPUT_DIR [--current309=DIR]');
assert(flags.length<=1&&(!flags.length||flags[0].startsWith('--current309=')),'Unknown flag');
const here=path.dirname(fileURLToPath(import.meta.url)),out=path.resolve(output),gameDir=path.resolve(game);
const frozen=JSON.parse(fs.readFileSync(path.join(here,'../docs/validation/natural-current-continuation-309.json'),'utf8'));
const parent=frozen.checkpoints.find(c=>c.stage==='west/scene306'),fork=frozen.checkpoints.find(c=>c.stage==='grass/scene307');
assert(parent&&fork);
const hash=file=>sha256(fs.readFileSync(file));
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.toUpperCase().startsWith('OTT_')));
function invoke(script,args){
 const r=spawnSync(process.execPath,[path.join(here,script),...args],{stdio:'inherit',env});
 if(r.error)throw r.error;assert.equal(r.status,0,`Verifier did not complete: ${script} (${r.status}/${r.signal})`);
}
function verifyPrefix(dir){
 invoke('verify-natural-current-309.mjs',[dir]);
 assert.equal(hash(path.join(dir,parent.filename)),parent.checkpointSha256);
 assert.equal(hash(path.join(dir,fork.filename)),fork.checkpointSha256);
}
const existing=flags.length?path.resolve(flags[0].slice('--current309='.length)):undefined;
if(existing)verifyPrefix(existing);
if(fs.existsSync(out))assert(fs.statSync(out).isDirectory()&&!fs.readdirSync(out).length,'Output directory must be empty');
else fs.mkdirSync(out,{recursive:true});
const prefix=existing??path.join(out,'current309');
if(!existing){invoke('replay-natural-current-309.mjs',[gameDir,prefix]);verifyPrefix(prefix);}
const seed=path.join(out,'scene306-seed.checkpoint'),witnessSeed=path.join(out,'scene307-seed.checkpoint');
fs.copyFileSync(path.join(prefix,parent.filename),seed,fs.constants.COPYFILE_EXCL);
fs.copyFileSync(path.join(prefix,fork.filename),witnessSeed,fs.constants.COPYFILE_EXCL);
assert.equal(hash(seed),parent.checkpointSha256);assert.equal(hash(witnessSeed),fork.checkpointSha256);
const stages=[
 ['materials','quest-accepted','quest-accepted'],
 ['capture','captured','captured'],
 ['reward','rewarded','rewarded'],
 ['guess','guessed','guessed'],
 ['combine','combined','combined'],
 ['rematch','dogs-victory','dogs-victory']
];
const index={batch:310,playerBuild:307,seedSha256:hash(seed),forkSeedSha256:hash(witnessSeed),stages:[],checkpoints:[]};
let input=seed;
for(const [stage,label,phase] of stages){
 const report=path.join(out,stage+'.json');
 invoke('verify-natural-materials-310.mjs',[gameDir,input,report,'--stage='+stage]);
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
console.log('Current natural continuation completed the material quest and ORC5, not full campaign.');
