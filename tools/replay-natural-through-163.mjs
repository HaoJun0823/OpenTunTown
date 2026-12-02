/** Rebuild the natural local checkpoint chain from user-owned resources.
 * Never include original game resources or generated saves in a source release.
 * Usage: npm run build:core
 * node tools/replay-natural-through-163.mjs <TunTown directory> <local report directory>
 */
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const [input,output]=process.argv.slice(2);
if(!input||!output)throw Error('Original TunTown directory and local report directory required');
const T=path.resolve(input),R=path.resolve(output),here=path.dirname(fileURLToPath(import.meta.url));
fs.mkdirSync(R,{recursive:true});
const report=n=>path.join(R,n+'.json'),cp=n=>report(n)+'.checkpoint';
const stageCp=(name,label)=>report(name)+'.'+label+'.checkpoint';
const chain=[
 ['verify-original-native-battle-123.mjs',T,report('opening'),'--continuous','--visual-134','--resumable','--checkpoint-145','--export-local-checkpoint'],
 ['verify-natural-base-154.mjs',T,cp('opening'),report('base'),'--export-local-checkpoint'],
 ['verify-field-items-155.mjs',T,cp('base'),report('items'),'--export-local-checkpoint'],
 ['verify-natural-supply-battle-155.mjs',T,cp('items'),report('supply'),'--export-local-checkpoint'],
 ['verify-natural-plot247-156.mjs',T,cp('supply'),report('street'),'--export-local-checkpoint'],
 ['verify-natural-plot247-156.mjs',T,cp('street'),report('plot'),'--plot247','--export-local-checkpoint'],
 ['verify-natural-road-160.mjs',T,cp('plot'),report('road')],
 ['verify-natural-lab-161.mjs',T,stageCp('road','radio'),report('lab'),'--stage=lab'],
 ['verify-natural-lab-161.mjs',T,stageCp('lab','equipped'),report('lab-return'),'--stage=return'],
 ['verify-natural-lab-161.mjs',T,stageCp('lab-return','scene202'),report('rematch'),'--stage=rematch'],
 ['verify-natural-training-162.mjs',T,stageCp('rematch','rematch-victory'),report('training'),'--stage=training'],
 ['verify-natural-training-162.mjs',T,stageCp('training','trained'),report('duel-road'),'--stage=road'],
 ['verify-natural-training-162.mjs',T,stageCp('duel-road','scene222'),report('duel-approach'),'--stage=approach'],
 ['verify-natural-training-162.mjs',T,stageCp('duel-approach','near-duel'),report('duel'),'--stage=duel'],
 ['verify-natural-training-162.mjs',T,stageCp('duel','duel-victory'),report('field-entry'),'--stage=field-entry'],
 ['verify-natural-field-163.mjs',T,stageCp('field-entry','scene300'),report('cats'),'--stage=cats'],
 ['verify-natural-field-163.mjs',T,stageCp('cats','cats-complete'),report('west'),'--stage=west']
];
for(const [script,...args] of chain){
 console.log('Natural verifier:',script);
 const q=spawnSync(process.execPath,[path.join(here,script),...args],{stdio:'inherit'});
 if(q.error)throw q.error;
 if(q.status!==0)throw Error('Natural verifier did not complete: '+script+' / '+q.status+' / '+q.signal);
}
