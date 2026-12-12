import { execFileSync } from 'node:child_process';
import { readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync } from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const temp=mkdtempSync(path.join(tmpdir(),'tuntown-viewer-'));
try {
  const file=path.join(temp,'scene.js');
  const localCompiler=path.join(root,'node_modules/typescript/bin/tsc');
  const command=existsSync(localCompiler)?process.execPath:process.env.TSC||'tsc';
  const args=existsSync(localCompiler)?[localCompiler]:[];
  execFileSync(command,[...args,
    '--strict','--skipLibCheck','--target','ES2022','--module','System','--outFile',file,
    '--rootDir',path.join(root,'src'),'--lib','ES2022,DOM,DOM.Iterable',
    path.join(root,'src/player/main.ts')],{stdio:'inherit',cwd:root});
  const loader = "\nconst System = (() => {\n  const registry = new Map();\n  return {\n    register(id, deps, declare) { registry.set(id,{deps,declare,exports:{},state:0}); },\n    import(id) {\n      const m=registry.get(id);\n      if(!m) throw new Error('Missing module '+id);\n      if(m.state===2)return m.exports;\n      if(m.state===1)throw new Error('Circular module '+id);\n      m.state=1;\n      const instance=m.declare((key,value)=>{\n        if(typeof key==='object')Object.assign(m.exports,key);else m.exports[key]=value;\n        return value;\n      },{id});\n      m.deps.forEach((dep,i)=>instance.setters[i]?.(System.import(dep)));\n      instance.execute();m.state=2;return m.exports;\n    }\n  };\n})();\n";
  const template=readFileSync(path.join(root,'engine-player.html'),'utf8');
  const manifest=JSON.parse(readFileSync(path.join(root,'tools/local-validation/manifest.json'),'utf8'));
  const batch=manifest.playerBuild??manifest.baselineBatch;
  if(!Number.isSafeInteger(batch)||!template.includes(`id="build-version" data-build="${batch}"`)||
      !template.includes(`BUILD ${batch}</div>`))throw new Error('Player/manifest build identity mismatch');
  const marker='<script type="module" src="/src/player/main.ts"></script>';
  if(!template.includes(marker))throw new Error('Missing viewer template marker');
  const code=readFileSync(file,'utf8').replaceAll('</script','<\\/script');
  const html=template.replace(marker,()=>'<script>\n'+loader+'\n'+code+'\nSystem.import("player/main");\n</script>');
  const output=process.argv[2]||path.join(root,'OpenTunTown-engine-player.html');
  writeFileSync(output,html);
  console.log('Wrote '+output);
} finally {rmSync(temp,{recursive:true,force:true});}
