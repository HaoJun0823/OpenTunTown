import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {ChapterScripts,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {projectActorCaption} from '../.lsk-check/src/core/graphics/ScreenText.js';
const root=process.argv[2],output=process.argv[3];
if(!root||!output)throw Error('Original TunTown directory and local report required');
const chapter=new ChapterScripts(new Uint8Array(fs.readFileSync(path.join(root,'CHNA2.EXE'))));
const style={ink:170,shadow:161,plain:false},rows=[];
// Actual progressively extended caption records in original ref250.
// These are evidence locations for a test, not production selectors.
for(const offset of [27827,27891,27957,28025,28095,28167,28241]){
 const q=inspectScript(chapter,offset,1)[0];
 assert(q.kind==='command'&&q.opcode===0x23);
 assert.deepEqual(q.operands,[1]);
 const c=q.caption,raw=chapter.data.subarray(offset+4,q.nextOffset);
 assert.equal(raw.at(-2),36);assert.equal(raw.at(-1),36);
 const term=raw.length-2;
 const expected=Array.from({length:Math.min(60,raw.length-1)},(_,i)=>i).some(i=>raw[i]===36&&raw[i+1]===36);
 const glyphs=projectActorCaption(c,100,100,style,'independent');
 const map=projectActorCaption(c,100,100,style,'map');
 assert(glyphs.length>0);
 assert.equal(map.length,expected?glyphs.length:0);
 rows.push({offset,selector:q.operands[0],terminatorOffset:term,independentGlyphs:glyphs.length,mapGlyphs:map.length,dx:c.dx,dy:c.dy});
}
assert(rows.some(r=>r.terminatorOffset>=60&&r.independentGlyphs>0&&r.mapGlyphs===0));
fs.writeFileSync(output,JSON.stringify({scope:'Original CHNA2 caption bytes, same caption projected through each native draw owner. No DOS screen comparison.',rows},null,2)+'\n');
console.log(JSON.stringify(rows));
