import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sha256} from './natural-continuation-305.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const stages=[["leave-school","scene522-ready"],["haunted-road","scene480-ready"],["consult26","consult26"],["consult10","consult10"],["music-box","record103"],["patrol202","scene202-ready"],["road344","scene344-ready"],["music-battle","victory45"],["school","scene421-ready"],["entrance","scene273-ready"],["rescue","record104"]];
const frozen=JSON.parse(fs.readFileSync(path.join(here,'../docs/validation/natural-current-continuation-322.json'),'utf8'));
const expected=frozen.checkpoints.find(c=>c.stage==='rescue/record102');
const hash=file=>sha256(fs.readFileSync(file));
export function indexMusic323(seed,dir){
 assert.equal(hash(seed),expected.checkpointSha256,'Not the frozen Batch322 natural seed');
 const out=path.resolve(dir);
 const index={batch:323,playerBuild:314,seedSha256:hash(seed),stages:[],checkpoints:[]};
 let input=seed;
 for(const [stage,label] of stages){
   const report=path.join(out,stage+'.json'),q=JSON.parse(fs.readFileSync(report,'utf8'));
   assert.equal(q.batch,323);assert.equal(q.stage,stage);assert.equal(q.phase,label);assert(!q.error);
   assert.equal(q.seedSha256,hash(input));assert(q.checkpoints.length>0);assert.equal(q.checkpoints.at(-1).label,label);
   assert.equal(new Set(q.checkpoints.map(c=>c.label)).size,q.checkpoints.length);
   for(const c of q.checkpoints){
     assert(/^[a-z0-9-]+$/.test(c.label)&&c.label!=='partial');
     const file=report+'.'+c.label+'.checkpoint',p=JSON.parse(fs.readFileSync(file,'utf8')).payload;
     assert.equal(hash(file),c.sha256);assert.equal(p.frames,c.point.frame);assert.equal(p.state.entryId,c.point.scene);assert.equal(p.script.money,c.money);
     index.checkpoints.push({stage:stage+'/'+c.label,filename:path.basename(file),scene:p.state.entryId,frame:p.frames,money:p.script.money,rng:p.state.randomCursor,checkpointSha256:c.sha256});
   }
   index.stages.push({stage,phase:label,seedSha256:hash(input),reportSha256:hash(report),checkpointCount:q.checkpoints.length,steps:q.steps,completed:q.completed,battles:q.battles.map(b=>({encounter:b.encounter,outcome:b.outcome,ticks:b.ticks,actions:b.actions,...(b.currentRestore===undefined?{}:{currentRestore:b.currentRestore})}))});
   input=report+'.'+label+'.checkpoint';
 }
 return index;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [game,output,seedArg,...extra]=process.argv.slice(2);
 assert(game&&output&&seedArg&&!extra.length,'Usage: node tools/replay-natural-current-323.mjs GAME_DIR OUTPUT_DIR BATCH322_CHECKPOINT');
 const out=path.resolve(output),gameDir=path.resolve(game),seed=path.resolve(seedArg);
 assert.equal(hash(seed),expected.checkpointSha256,'Not the frozen Batch322 natural seed');
 if(fs.existsSync(out))assert(fs.statSync(out).isDirectory()&&!fs.readdirSync(out).length,'Output directory must be empty');
 else fs.mkdirSync(out,{recursive:true});
 const savedSeed=path.join(out,'scene273-seed.checkpoint');fs.copyFileSync(seed,savedSeed,fs.constants.COPYFILE_EXCL);
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.toUpperCase().startsWith('OTT_')));
 let input=savedSeed;
 for(const [stage,label] of stages){
   const report=path.join(out,stage+'.json');
   const r=spawnSync(process.execPath,[path.join(here,'verify-natural-music-323.mjs'),gameDir,input,report,'--stage='+stage],{stdio:'inherit',env});
   if(r.error)throw r.error;assert.equal(r.status,0,`Stage failed: ${stage}`);
   const q=JSON.parse(fs.readFileSync(report,'utf8'));assert.equal(q.phase,label);assert(!q.error);
   input=report+'.'+label+'.checkpoint';console.log('Completed stage:',stage);
 }
 const index=indexMusic323(savedSeed,out);fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(index,null,2)+'\n',{flag:'wx'});
 console.log('Natural music continuation complete, not full campaign.');
}
