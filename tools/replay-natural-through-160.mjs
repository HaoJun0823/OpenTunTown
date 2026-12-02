/** Rebuild the natural local checkpoint chain from user-owned resources.
 * Never include original game resources or generated saves in a source release.
 * Usage: npm run build:core
 * node tools/replay-natural-through-160.mjs <TunTown directory> <local report directory>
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
const chain=[
 ['verify-original-native-battle-123.mjs',T,report('opening'),'--continuous','--visual-134','--resumable','--checkpoint-145','--export-local-checkpoint'],
 ['verify-natural-base-154.mjs',T,cp('opening'),report('base'),'--export-local-checkpoint'],
 ['verify-field-items-155.mjs',T,cp('base'),report('items'),'--export-local-checkpoint'],
 ['verify-natural-supply-battle-155.mjs',T,cp('items'),report('supply'),'--export-local-checkpoint'],
 ['verify-natural-plot247-156.mjs',T,cp('supply'),report('street'),'--export-local-checkpoint'],
 ['verify-natural-plot247-156.mjs',T,cp('street'),report('plot'),'--plot247','--export-local-checkpoint'],
 ['verify-natural-road-160.mjs',T,cp('plot'),report('road')]
];
for(const [script,...args] of chain){
 console.log('Natural verifier:',script);
 const q=spawnSync(process.execPath,[path.join(here,script),...args],{stdio:'inherit'});
 if(q.error)throw q.error;
 if(q.status!==0)throw Error('Natural verifier did not complete: '+script+' / '+q.status+' / '+q.signal);
}
