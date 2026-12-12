import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);


const later=fs.readFileSync(process.argv[3],'utf8'),earlier=fs.readFileSync(process.argv[4],'utf8');
const digest=s=>createHash('sha256').update(s).digest('hex');
const source=res.restoreCheckpoint(earlier);
assert(source.checkpointAvailable);assert.equal(source.phase,'field');
const fileEnding=s=>s.endsWith('\n')?'\n':'';
const reexport=source.exportCheckpoint()+fileEnding(earlier);
assert.equal(digest(reexport),digest(earlier),'Earlier checkpoint re-export mismatch');
const before=source.frameCount;
source.tick(undefined,true);
assert(source.checkpointAvailable);
const advanced=source.exportCheckpoint()+fileEnding(later);
assert.equal(source.frameCount,before+1);
assert.equal(digest(advanced),digest(later),'Actual one-frame replay does not equal later checkpoint');
const report={scope:'One actual ordinary field frame reproduces all historical browser save bytes; preserve only original file newline on export.',laterSha256:digest(later),earlierSha256:digest(earlier),advancedSha256:digest(advanced),beforeFrame:before,afterFrame:source.frameCount,byteExact:advanced===later};
assert(report.byteExact);
fs.writeFileSync(process.argv[5],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
